/* Run with Playwright and Chromium installed: node tools/widget-links/test.js [all | <widget id>,<widget id>…]
 * Set CHROMIUM to use an existing Chromium binary.
 * Opens widgets by their own link (txt.html?widget=<id>) on a phone, as somebody would who was sent one, and
 * checks that the widget is on the page: big enough to use, and still there a moment later and with the phone turned.
 * Without arguments: those that once opened a blank page, and one of each kind. "all": every widget. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
const modules = JSON.parse(fs.readFileSync(path.join(root, 'txt/manifest.json'), 'utf8')).modules.filter(m => m.type === 'widget');
const which = process.argv[2] || 'keepers,bigtext,burn,teleprompter,arg,origami,danger,photoedit,outline,chessclock,scorekeeper,pixel,timer,units,kanban,library';
const ids = which === 'all' ? modules.map(m => m.id) : which.split(',');

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url === '/sw.js' || url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, bytes) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream' }).end(bytes);
  });
});

// what somebody sees: the widget's panel, the element it fills the page with, or the app itself
function seen() {
  const solo = document.documentElement.classList.contains('cade-solo');
  const el = document.querySelector('.cade-solo-panel, body > [data-cade-full]:not([hidden])'), msg = document.querySelector('.cade-solo-msg');
  if (msg && msg.offsetHeight) return { kind: 'message', text: msg.innerText.replace(/\s+/g, ' ') };
  if (!solo) return { kind: 'app', w: innerWidth, h: document.querySelector('.cm-content') ? innerHeight : 0 };
  if (!el || !el.offsetHeight) return { kind: 'nothing' };
  const body = el.querySelector(':scope > .cade-panel-body');
  return { kind: el.matches('.cade-solo-panel') ? 'panel' : 'full', w: el.offsetWidth, h: el.offsetHeight, body: body ? body.offsetHeight : el.offsetHeight, tall: el.classList.contains('cade-solo-tall') };
}

async function open(context, url, id) {
  const mod = modules.find(m => m.id === id);
  assert.ok(mod, id + ' is not in the manifest');
  const page = await context.newPage(), errors = [], at = id + ': ';
  page.on('pageerror', e => errors.push(String(e.message || e)));
  try {
    await page.goto(url + '?widget=' + id, { waitUntil: 'commit' });
    await page.waitForFunction(() => {
      const el = document.querySelector('.cade-solo-panel, .cade-solo-msg, body > [data-cade-full]:not([hidden])');
      return el ? el.offsetHeight > 60 : !document.documentElement.classList.contains('cade-solo') && !!document.querySelector('.cm-content');
    }, null, { timeout: 20000 });
    await page.waitForTimeout(1100);  // (the app brings back what was open last after 600 ms)
    const check = async (w, h, when) => {
      const s = await page.evaluate(seen), told = at + when + ' ' + JSON.stringify(s);
      assert.equal(s.kind === 'app', mod.solo === false, told);
      assert.ok(['app', 'panel', 'full'].includes(s.kind), told);
      assert.equal(s.w, w, told);
      if (s.kind === 'full' || s.tall) assert.ok(s.h === h && s.body > h / 2, told);
      else assert.ok(s.h >= 80, told);
    };
    await check(390, 844, 'opened');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    await check(844, 390, 'turned');
    assert.deepEqual(errors, [], at + 'errors');
    return null;
  } catch (e) {
    const text = String(e.message || e).split('\n')[0];
    return text.startsWith(at) ? text : at + text + ' ' + JSON.stringify(await page.evaluate(seen).catch(() => null)) + ' ' + errors.join(' / ');
  } finally { await page.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/txt.html';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  // somebody who had these open in the app when they last closed it
  await context.addInitScript(() => { try { ['cade-outline-open', 'cade-origami-on', 'cade-timer-open'].forEach(k => localStorage.setItem(k, '1')); } catch (e) { /* a frame without storage */ } });
  const todo = ids.slice(), bad = [];
  const lane = async () => { for (let id; (id = todo.shift());) { const e = await open(context, url, id); if (e) { bad.push(id); console.error('not ok - ' + e); } } };
  try { await Promise.all([lane(), lane(), lane(), lane()]); } finally { await browser.close(); }
  console.log((bad.length ? 'not ok' : 'ok') + ' - ' + (ids.length - bad.length) + ' of ' + ids.length + ' widgets open by their own link');
  if (bad.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
