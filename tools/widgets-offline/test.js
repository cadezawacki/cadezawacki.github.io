/* Run with Playwright and Chromium installed: node tools/widgets-offline/test.js [all | <widget id>,<widget id>…]
 * Set CHROMIUM to use an existing Chromium binary.
 * "Keep all widgets" in Storage Insights, used by hand: every widget is saved, the summary and every row
 * say so, and with the server gone each one opens by its own link and asks for nothing that isn't here.
 * Before that: a device where "Save all widgets" was once used keeps them from now on, and a server that
 * is too busy is asked again.
 * Opens those of the list below without a connection; "all": every widget (some minutes). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const widgets = JSON.parse(fs.readFileSync(path.join(root, 'txt/manifest.json'), 'utf8')).modules.filter(m => m.type === 'widget');
const which = process.argv[2] || 'storage,library,keepers,dnd,genie,rhyme,crystals,birding,nightgrid,kiln,reminders,flashcards';
const ids = which === 'all' ? widgets.map(m => m.id) : which.split(',');

let gone = false, busy = 0;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (gone) return req.socket.destroy();
  if (url.includes('/.')) return res.writeHead(404).end();
  if (busy > 0 && url.startsWith('/txt/widgets/')) { busy--; return res.writeHead(429).end(); }
  fs.readFile(path.join(root, url), (err, bytes) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream' }).end(bytes);
  });
});

const scan = page => page.evaluate(async () => {
  const s = await Cade.offline.scan(), w = s.modules.filter(m => m.type === 'widget');
  return { all: s.all, n: w.length, full: w.filter(m => m.state === 'full').length, kept: w.filter(m => m.keep).length, not: w.filter(m => m.state !== 'full').map(m => m.id) };
});
async function start(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller && !!document.querySelector('.cm-content'), null, { timeout: 60000 });
}
async function openStorage(page) {
  await page.evaluate(() => { document.getElementById('storage-insights-panel') || Cade.runCommand('Storage Insights'); });
  await page.click('#storage-insights-panel [data-tab="widgets"]');
  await page.waitForSelector('#storage-insights-panel .si-all');
  await page.waitForSelector('#storage-insights-panel .si-w');
}
// (page.waitForFunction takes the promise of an async function for a yes)
async function until(page, fn, arg, o) {
  const end = Date.now() + ((o && o.timeout) || 30000);
  while (!await page.evaluate(fn, arg)) { if (Date.now() > end) throw new Error('waited in vain for ' + fn + ' ' + (arg || '')); await page.waitForTimeout(250); }
}
const line = page => page.locator('#storage-insights-panel .si-all-s').innerText();
const toggle = '#storage-insights-panel [data-act="keep-all"]';

async function keepAll(browser, url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await start(page, url);
  await openStorage(page);
  assert.match(await line(page), /^\d+ of \d+ are on this device$/);
  assert.equal(await page.isChecked(toggle), false);
  await page.click(toggle);
  await page.waitForSelector('.si-sheet [data-sheet="ok"]');
  assert.match(await page.innerText('.si-sheet'), /About [\d.]+ MB/);
  assert.equal(await page.isChecked(toggle), false, 'not on before it is confirmed');
  busy = 6;
  await page.click('.si-sheet [data-sheet="ok"]');
  await page.waitForFunction(() => /^All \d+ are on this device$/.test((document.querySelector('.si-all-s') || {}).textContent || ''), null, { timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector('.si-prog'));
  assert.equal(busy, 0);
  const pictures = widgets.filter(m => m.pictures).map(m => [m.pictures, Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'txt', m.pictures, 'list.json'), 'utf8')).files).length]);
  for (const [dir, n] of pictures) assert.equal(await page.evaluate(async d => (await (await caches.open('cade-pictures-v1')).keys()).filter(q => q.url.includes('/txt/' + d) && q.url.endsWith('.webp')).length, dir), n, dir);
  let s = await scan(page);
  assert.deepEqual(s, { all: true, n: widgets.length, full: widgets.length, kept: widgets.length, not: [] });
  // every row agrees
  if (await page.locator('[data-act="off-more"]').count()) await page.click('[data-act="off-more"]');
  const rows = await page.$$eval('#storage-insights-panel .si-w', l => l.map(r => ({ name: r.querySelector('.si-w-name').textContent, chip: [...r.querySelectorAll('.si-chip')].map(c => c.textContent.trim()).join('|'), on: !!(r.querySelector('[data-act="keep"]') || {}).checked })));
  assert.equal(rows.length, widgets.length);
  assert.deepEqual(rows.filter(r => r.chip !== 'Saved' || !r.on), []);
  // one of them not: it alone stays out
  const last = rows[rows.length - 1].name;
  await page.click('[aria-label="Keep ' + last + ' offline"]');
  await until(page, async () => (await Cade.offline.scan()).modules.filter(m => m.type === 'widget' && !m.keep).length === 1);
  await page.click('[aria-label="Keep ' + last + ' offline"]');
  await until(page, async () => (await Cade.offline.scan()).modules.filter(m => m.type === 'widget' && !m.keep).length === 0);
  // something got lost: the next start brings it back by itself
  const lost = widgets.find(m => m.id === 'kiln') || widgets[5], file = '/txt/' + lost.entry;
  await page.evaluate(async f => { for (const n of await caches.keys()) await (await caches.open(n)).delete(f); }, file);
  assert.deepEqual((await scan(page)).not, [lost.id]);
  // (and a picture, where the list says there is another version of it)
  const [dir] = pictures[0], pic = '/txt/' + dir + Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'txt', dir, 'list.json'), 'utf8')).files)[0];
  await page.evaluate(async ([p, d]) => {
    const c = await caches.open('cade-pictures-v1'), l = await (await c.match(d)).json();
    l.files[p.replace(/.*\//, '')] = 'other1'; await c.put(d, new Response(JSON.stringify(l))); await c.put(p, new Response('old'));
  }, [pic, '/txt/' + dir + 'list.json']);
  assert.deepEqual((await scan(page)).not.sort(), [lost.id, 'birding'].sort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await until(page, async f => !!await caches.match(f), file, { timeout: 60000 });
  await until(page, async p => (await (await caches.match(p)).clone().blob()).size > 100, pic, { timeout: 60000 });
  await until(page, async () => (await Cade.offline.scan()).modules.every(m => m.state === 'full'));
  await page.close();
  return context;
}

// "Save all widgets" as it was: all files here, no word that they are kept
async function usedBefore(context, url) {
  const page = await context.newPage();
  await start(page, url);
  await page.evaluate(() => { const k = 'cade-offline-meta', m = JSON.parse(localStorage.getItem(k)); delete m.all; localStorage.setItem(k, JSON.stringify(m)); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('cade-offline-meta')).all === true; } catch (e) { return false; } }, null, { timeout: 60000 });
  await until(page, async () => { const r = await caches.match('./__cade/offline.json'); return r && (await r.json()).all === true; }, null, { timeout: 20000 });
  // turned off by hand, it stays off
  await openStorage(page);
  await page.click(toggle);
  await until(page, async () => (await Cade.offline.scan()).all === false);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cade-offline-meta')).all), false);
  assert.deepEqual((await scan(page)).not, []);
  await openStorage(page);
  assert.match(await line(page), /^All \d+ are on this device for now$/);
  await page.click(toggle);
  await page.waitForFunction(() => /^All \d+ are on this device$/.test((document.querySelector('.si-all-s') || {}).textContent || ''), null, { timeout: 60000 });
  await page.close();
}

async function openOffline(context, url, id) {
  const page = await context.newPage(), errors = [], asked = [];
  // (the Keepers' story pictures have downloads of their own, in their settings: without them they are drawn)
  const own = u => u.startsWith(url.replace(/txt\.html$/, '')) && !u.endsWith('/keepers/img/index.json');
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('requestfailed', r => { if (own(r.url()) && !/ERR_ABORTED/.test((r.failure() || {}).errorText || '')) asked.push(r.url()); });
  page.on('response', r => { if (own(r.url()) && r.status() >= 400) asked.push(r.status() + ' ' + r.url()); });
  try {
    await page.goto(url + '?widget=' + id, { waitUntil: 'commit' });
    await page.waitForFunction(() => {
      const el = document.querySelector('.cade-solo-panel, .cade-solo-msg, body > [data-cade-full]:not([hidden])');
      return el ? el.offsetHeight > 60 : !document.documentElement.classList.contains('cade-solo') && !!document.querySelector('.cm-content');
    }, null, { timeout: 30000 });
    await page.waitForTimeout(700);
    const msg = await page.evaluate(() => (document.querySelector('.cade-solo-msg') || {}).innerText || '');
    if (msg) return id + ': ' + msg.replace(/\s+/g, ' ');
    if (errors.length) return id + ': ' + errors.join(' / ');
    if (asked.length) return id + ' asks for ' + [...new Set(asked)].slice(0, 6).join(', ');
    return null;
  } catch (e) { return id + ': ' + String(e.message || e).split('\n')[0]; } finally { await page.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/txt.html';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  try {
    const context = await keepAll(browser, url);
    console.log('ok - "Keep all widgets": all ' + widgets.length + ' are saved, and every row says so');
    await usedBefore(context, url);
    console.log('ok - saved with "Save all widgets" before: kept from now on, until it is turned off');
    gone = true; server.closeAllConnections();
    const todo = ids.slice(), bad = [];
    const lane = async () => { for (let id; (id = todo.shift());) { const e = await openOffline(context, url, id); if (e) { bad.push(id); console.error('not ok - ' + e); } } };
    await Promise.all([lane(), lane(), lane(), lane()]);
    console.log((bad.length ? 'not ok' : 'ok') + ' - ' + (ids.length - bad.length) + ' of ' + ids.length + ' widgets open without a connection and miss nothing');
    if (bad.length) process.exitCode = 1;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
