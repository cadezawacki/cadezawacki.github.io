/* Run with Playwright and Chromium installed: node tools/keepers-offline/test.js
 * Set CHROMIUM to use an existing Chromium binary.
 * Serve this checkout under a subpath. Use the real app, service worker, pictures
 * and recordings, and make only the requested files fail. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const base = '/site/txt/widgets/keepers/';
const story = 'keepers-story-likeness.js', art = 'keepers-art-likeness.js', world = 'keepers-world-likeness.js';
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const faults = new Map();
let mediaRequests = 0;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (!url.startsWith('/site/') || url.includes('/.')) return res.writeHead(404).end();
  const file = path.join(root, url.slice('/site/'.length));
  fs.readFile(file, (err, bytes) => {
    if (err) return res.writeHead(404).end();
    if (/\.(mp3|webp)$/.test(url)) mediaRequests++;
    const fault = faults.get(url);
    if (fault) return fault(res, bytes);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(bytes);
  });
});

async function test(browser) {
  const context = await browser.newContext();
  const url = 'http://127.0.0.1:' + server.address().port + '/site/txt.html';
  const page = await context.newPage();
  const errors = [];
  context.on('weberror', e => errors.push(e.error().message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async () => {
    window.messages = [];
    Cade.showToast = (msg, type) => messages.push({ msg, type });
    (await _keepersModule()).open();
  });
  await page.waitForSelector('.kp-cover[data-key="likeness"]');
  const row = page.locator('.kp-off-row[data-s="likeness"]');
  const get = row.locator('[data-a="off-get"]'), stop = row.locator('[data-a="off-stop"]');
  const here = page.locator('.kp-off-row.is-here[data-s="likeness"]');
  const takeMessages = () => page.evaluate(() => window.messages.splice(0));
  async function openList() {
    if (await row.count()) {
      await page.click('.kp-sheet [data-a="x"]:visible');
      await row.waitFor({ state: 'detached' });
    }
    await page.click('.kp-join [data-a="downloads"]');
    await row.waitFor();
    await page.waitForFunction(() => !document.querySelector('.kp-off-row.is-look'));
  }
  async function remove(...files) {
    await page.evaluate(async urls => {
      const cache = await caches.open((await caches.keys()).find(n => /^cade-v\d+$/.test(n)));
      await Promise.all(urls.map(u => cache.delete(u)));
    }, files.map(f => base + f));
  }
  async function fail(file, fault) {
    if (fault) faults.set(base + file, fault);
    await get.click();
    await page.waitForFunction(() => window.messages.length, null, { timeout: 90000 });  // the first time it is the whole story, thousands of files
    faults.clear();
    assert.deepEqual((await takeMessages()).map(m => m.type), ['error'], file);
    await get.waitFor();
    assert.match(await get.innerText(), /Finish/);
    assert.equal(await here.count(), 0);
  }
  async function finish() {
    await get.click();
    await here.waitFor();
    assert.match(await row.innerText(), /On this device/);
    assert.deepEqual(await takeMessages(), []);  // it can be seen: no message covers it
  }

  // A previous worker may already have cached the story.
  await remove(story, art, world);
  await openList();
  await fail(story, res => res.writeHead(503).end());
  const media = mediaRequests;
  const counts = await page.evaluate(async () => {
    const paths = await Promise.all((await caches.keys()).map(async n =>
      (await (await caches.open(n)).keys()).map(k => new URL(k.url).pathname)));
    return ['img', 'vo'].map(dir => paths.flat().filter(p => p.includes('/' + dir + '/likeness/') && !p.endsWith('.json')).length);
  });
  const assets = path.join(root, 'txt/widgets/keepers');
  const images = Object.keys(require(path.join(assets, 'img/index.json')).files).filter(k => k.startsWith('likeness/'));
  const clips = new Set(Object.values(require(path.join(assets, 'vo/likeness/index.json')).clips));
  assert.deepEqual(counts, [images.length, clips.size]);
  assert.match(await row.innerText(), /Story files missing/);
  await openList();
  assert.match(await get.innerText(), /Finish/);
  await fail(story, res => res.destroy());
  // A 200 response whose body is cut off after headers must also fail.
  await fail(story, (res, bytes) => {
    res.writeHead(200, { 'Content-Length': bytes.length, Connection: 'close' });
    res.end(bytes.subarray(0, 128));
  });
  console.log('ok - HTTP, network and interrupted script failures leave Finish available');

  // With all media present, Stop must still work while just the script is pending.
  faults.set(base + story, () => {});  // leave the request open until Stop cancels it
  await Promise.all([page.waitForRequest('**/' + story), get.click()]);
  await openList();
  assert.equal(await stop.count(), 1);
  await stop.click();
  await get.waitFor();
  faults.clear();
  assert.deepEqual(await takeMessages(), []);
  await finish();
  console.log('ok - Stop survives reopening the list and a retry succeeds');

  await remove(art, world, 'keepers-engine.js');
  await openList();
  await fail(art, res => res.writeHead(404).end());
  await remove(world);
  await fail(world, res => res.writeHead(500).end());
  await page.evaluate(() => {
    const put = Cache.prototype.put;
    Cache.prototype.put = function (url, value) {
      if (String(url).endsWith('keepers-world-likeness.js')) {
        Cache.prototype.put = put;
        return Promise.reject(new DOMException('Full', 'QuotaExceededError'));
      }
      return put.call(this, url, value);
    };
  });
  await fail(world);
  await finish();
  assert.equal(mediaRequests, media, 'retries reuse the pictures and recordings');
  console.log('ok - missing art, world, shared library and failed cache write');

  // Lose one recording, then evict the story script while that recording is being repaired.
  const clip = 'vo/likeness/' + clips.values().next().value + '.mp3';
  await page.evaluate(async u => {
    const cache = await caches.open('cade-keepers-vo-v1');
    if (!await cache.delete(u)) throw new Error('missing clip');
  }, base + clip);
  await openList();
  await fail(clip, res => res.destroy());
  await fail(clip, async (res, bytes) => {
    await remove(story);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(bytes);
  });
  await finish();
  console.log('ok - media interruption and script eviction during retry');

  // A recording that is never answered: Stop lets go of it, and the next download doesn't wait for it.
  await page.evaluate(async u => { await (await caches.open('cade-keepers-vo-v1')).delete(u); }, base + clip);
  await openList();
  await Promise.all([new Promise(asked => faults.set(base + clip, () => asked())), get.click()]);
  await stop.click();
  await get.waitFor();
  faults.clear();
  assert.deepEqual(await takeMessages(), []);
  await finish();
  console.log('ok - a lost request holds up neither Stop nor the next download');

  // A new page has no loaded libraries, story or remembered script promises.
  assert.equal(await page.evaluate(() => !!window.__KeepersStories?.likeness), false);
  await page.close();
  const cold = await context.newPage();
  // Also stop serving files so the worker itself cannot reach the network.
  server.close();
  server.closeAllConnections();
  await context.setOffline(true);
  const navigation = await cold.goto(url, { waitUntil: 'domcontentloaded' });
  assert.ok(navigation.fromServiceWorker());
  assert.equal(await cold.evaluate(() => fetch('./txt.html', { cache: 'no-store' }).then(() => true, () => false)), false);
  await cold.waitForFunction(() => typeof _keepersModule === 'function' && !!window.Cade);
  await cold.evaluate(async () => {
    const keepers = await _keepersModule();
    Cade.store.remove('cade-keepers-here');  // what the last look found: it is looked at anew
    keepers.open();
  });
  await cold.waitForSelector('.kp-ondev[data-ondev="likeness"]:not([hidden])');
  await cold.click('.kp-join [data-a="downloads"]');
  await cold.waitForSelector('.kp-off-row.is-here[data-s="likeness"]');
  assert.equal(await cold.locator('.kp-off-row.is-here').count(), 1);
  await cold.click('.kp-sheet [data-a="x"]:visible');
  await cold.click('.kp-cover[data-key="likeness"]');
  await cold.waitForSelector('.kp-dl.is-here');
  await cold.click('.kp-story-go [data-a="go"]');
  await cold.waitForFunction(() => !!window.__cadeKeepers._current());
  assert.deepEqual(await cold.evaluate(() => {
    const game = window.__cadeKeepers._current()._game;
    return [game.story.id, game.state.p.A.room,
      window.__KeepersArt.sets().includes('likeness'), !!window.__KeepersWorlds?.likeness];
  }), ['likeness', 'cloakroom', true, true]);
  assert.deepEqual(errors, []);
  console.log('ok - cold offline startup in the cloakroom with art and world');
}

// A server that takes its time, or doesn't answer at all, hides nothing: every story can be downloaded from the
// start. And the button on a story's own sheet, which goes on when the sheet and the mysteries are closed.
async function testButtons(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage(), errors = [], waiting = [];
  context.on('weberror', e => errors.push(e.error().message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/site/txt.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const lists = ['img/index.json'].concat(fs.readdirSync(path.join(root, 'txt/widgets/keepers/vo')).map(d => 'vo/' + d + '/index.json'));
  lists.forEach(f => faults.set(base + f, (res, bytes) => waiting.push(() => res.writeHead(200, { 'Content-Type': 'application/json' }).end(bytes))));
  await page.evaluate(async () => {
    window.messages = [];
    Cade.showToast = (msg, type) => messages.push({ msg, type });
    (await _keepersModule()).open();
  });
  await page.tap('.kp-join [data-a="downloads"]');
  const rows = page.locator('.kp-off-row'), get = page.locator('.kp-off-row [data-a="off-get"]');
  await rows.first().waitFor();
  const stories = await page.locator('.kp-cover[data-key]').evaluateAll(ns => new Set(ns.map(n => n.dataset.key)).size);
  assert.ok(stories > 10);
  assert.deepEqual([await rows.count(), await get.count()], [stories, stories]);
  assert.ok(waiting.length > 0, 'the lists were asked for, and not answered');
  // tapped now, it begins as soon as the server answers; it can be stopped before
  const beacon = page.locator('.kp-off-row[data-s="beacon"]');
  await beacon.locator('[data-a="off-get"]').tap();
  await beacon.locator('[data-a="off-stop"]').tap();
  await beacon.locator('[data-a="off-get"]').waitFor();
  await beacon.locator('[data-a="off-get"]').tap();
  await page.waitForSelector('.kp-off-row.is-run[data-s="beacon"]');
  faults.clear();
  waiting.splice(0).forEach(answer => answer());
  await page.waitForSelector('.kp-off-row.is-here[data-s="beacon"]', { timeout: 60000 });
  assert.match(await beacon.innerText(), /On this device · \d+\.\d MB/);
  assert.deepEqual(await page.evaluate(() => messages), []);
  await page.tap('.kp-sheet [data-a="x"]:visible');
  assert.ok(await page.locator('.kp-ondev[data-ondev="beacon"]').first().isVisible());
  console.log('ok - every story can be downloaded though the server has not answered');

  // removed, and fetched again from the story's own sheet, with the mysteries closed meanwhile
  const sheet = async () => { await page.locator('.kp-cover[data-key="beacon"]').first().tap(); await page.waitForSelector('.kp-dl'); };
  await sheet();
  await page.waitForSelector('.kp-dl.is-here');
  await page.tap('.kp-dl');
  await page.tap('.kp-sheet-wrap.is-in .is-danger');
  await page.waitForSelector('.kp-dl.is-get');
  assert.match(await page.locator('.kp-dl').innerText(), /Download for offline · \d+\.\d MB/);
  assert.equal(await page.locator('.kp-ondev[data-ondev="beacon"]').first().isVisible(), false);
  await page.tap('.kp-dl');
  await page.waitForSelector('.kp-dl.is-run');
  await page.evaluate(() => window.__cadeKeepers.close());
  await page.waitForFunction(() => window.messages.length, null, { timeout: 60000 });
  assert.deepEqual(await page.evaluate(() => messages.splice(0).map(m => m.type + ' ' + m.msg)), ['success The Lamp Still Turning is ready to play offline.']);
  await page.evaluate(async () => (await _keepersModule()).open());
  await page.waitForSelector('.kp-ondev[data-ondev="beacon"]:not([hidden])');
  assert.deepEqual(errors, []);
  await context.close();
  console.log('ok - the button on a story sheet: removed, and fetched again with the mysteries closed');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  try { await testButtons(browser); await test(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { if (server.listening) server.close(); });
