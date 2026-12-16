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
  await page.waitForFunction(() => window.__KeepersArt?.sets().includes('likeness'));
  const row = page.locator('.kp-off-row[data-s="likeness"]');
  const get = row.locator('[data-a="off-get"]'), stop = row.locator('[data-a="off-stop"]');
  const takeMessages = () => page.evaluate(() => window.messages.splice(0));
  async function settings() {
    if (await row.count()) {
      await page.click('.kp-sheet [data-a="x"]');
      await row.waitFor({ state: 'detached' });
    }
    await page.click('.kp [data-a="settings"]');
    await row.waitFor();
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
    await page.waitForFunction(() => window.messages.length);
    faults.clear();
    assert.deepEqual((await takeMessages()).map(m => m.type), ['error'], file);
    await get.waitFor();
    assert.match(await get.innerText(), /Finish/);
    assert.equal(await row.locator('.kp-off-ok').count(), 0);
  }
  async function finish() {
    await get.click();
    await row.locator('.kp-off-ok').waitFor();
    assert.deepEqual((await takeMessages()).map(m => m.msg), ['Ready to play offline.']);
  }

  // The lobby loads art, and a previous worker may already have cached the story.
  await remove(story, art, world);
  await settings();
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
  await settings();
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
  await settings();
  assert.equal(await stop.count(), 1);
  await stop.click();
  await get.waitFor();
  faults.clear();
  assert.deepEqual(await takeMessages(), []);
  await finish();
  console.log('ok - Stop survives reopening Settings and a retry succeeds');

  await remove(art, world, 'keepers-engine.js');
  await settings();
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
  await settings();
  await fail(clip, res => res.destroy());
  await fail(clip, async (res, bytes) => {
    await remove(story);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(bytes);
  });
  await finish();
  console.log('ok - media interruption and script eviction during retry');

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
  await cold.evaluate(async () => (await _keepersModule()).open());
  await cold.click('.kp [data-a="settings"]');
  await cold.waitForSelector('.kp-off-row[data-s="likeness"] .kp-off-ok');
  await cold.click('.kp-sheet [data-a="x"]');
  await cold.click('[data-a="lib-play"][data-story="likeness"]');
  await cold.waitForFunction(() => !!window.__cadeKeepers._current());
  assert.deepEqual(await cold.evaluate(() => {
    const game = window.__cadeKeepers._current()._game;
    return [game.story.id, game.state.p.A.room,
      window.__KeepersArt.sets().includes('likeness'), !!window.__KeepersWorlds?.likeness];
  }), ['likeness', 'cloakroom', true, true]);
  assert.deepEqual(errors, []);
  console.log('ok - cold offline startup in the cloakroom with art and world');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  try { await test(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { if (server.listening) server.close(); });
