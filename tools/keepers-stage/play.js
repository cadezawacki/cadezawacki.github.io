/* Playing the Keepers on a phone, with fingers: the built-in keys, where the page stands, and the way out.
 * Run with Playwright and Chromium installed:
 *
 *   node tools/keepers-stage/play.js              all of it
 *   node tools/keepers-stage/play.js page keys    only these: page, keys, feel, leave, frame, again, desk
 *
 * Set CHROMIUM to use an existing Chromium binary.
 *   page   what comes of a command is in sight, from its first line on; "read on" turns whole pages; what one has
 *          scrolled to stays, whatever arrives meanwhile, and one's own next command goes on from the end
 *   keys   every letter of quick and of overlapping touches, in order; a wrong one put right by sliding; delete, by
 *          letters and by words; the caret, by a tap and by the space bar; and no key moves anything on the page
 *   feel   on Android every key gives a pulse long enough to be felt, as strong as chosen in the settings, or none
 *   leave  no single touch leaves a story, nor two quick ones; the phone's own "back" asks as well
 *   frame  a window that an iPhone has left too low is filled all the same
 *   again  a story that was open when the phone put the app away is open again
 *   desk   with a keyboard of keys, what is typed goes into the story's line, never into the note behind it */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..'), only = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, b) => err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(b));
});
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); }, eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };

async function phone(browser, o) {
  o = o || {};
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, userAgent: o.android ? ANDROID : IPHONE });
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(15000);
  await page.addInitScript(([speed, home]) => {
    if (!localStorage.getItem('cade-keepers-prefs')) localStorage.setItem('cade-keepers-prefs', JSON.stringify({ speed, music: 0, sfx: 0, full: 'off', practice: 'skip' }));
    if (home) Object.defineProperty(navigator, 'standalone', { value: true });
  }, [o.speed || 'normal', !!o.home]);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } });
  const go = async () => {
    await page.goto('http://127.0.0.1:' + server.address().port + '/txt.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof _keepersModule === 'function' && window.Cade);
  };
  const story = async id => {
    await page.evaluate(async x => { (await _keepersModule()).openLink('local:' + x); }, id);
    await page.waitForFunction(() => window.__cadeKeepers && __cadeKeepers._current() && __cadeKeepers._current()._game); await page.waitForTimeout(500);
  };
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] || i + 1 })) });
  const at = sel => page.evaluate(s => {
    const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); if (!e) return null;
    const r = e.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
  }, sel);
  const tap = async (sel, ms) => { const p = typeof sel === 'string' ? await at(sel) : sel; assert.ok(p, 'not there: ' + sel); await T('touchStart', [p]); await page.waitForTimeout(ms || 30); await T('touchEnd', []); };
  const key = async k => { const p = await at('.kpk-layer [data-k="' + (k === ' ' ? 'space' : k) + '"]'); assert.ok(p, 'no such key: ' + k); return p; };
  const type = async (t, ms) => { for (const c of t) { await tap(await key(c), ms || 16); await page.waitForTimeout(ms || 16); } };
  const swipe = async (from, dy) => { await T('touchStart', [from]); for (let i = 1; i <= 8; i++) { await T('touchMove', [[from[0], from[1] + dy * i / 8]]); await page.waitForTimeout(16); } await T('touchEnd', []); };
  const line = () => page.evaluate(() => document.querySelector('input.kp-in').value);
  // where the page stands: how far down, how far it goes, and where the last command's line is in what is seen
  const log = () => page.evaluate(() => {
    const l = document.querySelector('.kp-log'), r = l.getBoundingClientRect(), e = [...l.querySelectorAll('.kp-echo')].pop(), q = e && e.getBoundingClientRect(), last = l.lastElementChild.getBoundingClientRect();
    return { top: Math.round(l.scrollTop), max: l.scrollHeight - l.clientHeight, h: l.clientHeight, echo: q ? Math.round(q.top - r.top) : null, said: e ? e.textContent.replace('›', '').trim() : '', end: Math.round(last.bottom - r.top), held: l.querySelectorAll('.kp-hold').length };
  });
  const still = async () => { let a = '', b = null; for (let i = 0; i < 60; i++) { b = await log(); const t = JSON.stringify(b); if (t === a && !b.held) return b; a = t; await page.waitForTimeout(120); } return b; };
  // what has its place on the screen and must keep it
  const places = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.kp, .kp-top, .kp-canvas, .kp-log, .kp-chipbar, .kp-line, .kp-send, .kp-kbd')].map(e => { const r = e.getBoundingClientRect(); return [e.className.split(' ')[0], Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }).concat([['page', scrollX, scrollY]])));
  return { page, context, errors, go, story, T, at, tap, key, type, swipe, line, log, still, places, end: async what => { eq(errors, [], what + ': no errors in the page'); await context.close(); } };
}

const TESTS = {
  async page(browser) {
    for (const speed of ['normal', 'instant']) {
      const p = await phone(browser, { speed }); await p.go(); await p.story('meridian');
      await p.tap('.kp-dk-type'); await p.page.waitForTimeout(200);
      for (const c of ['look', 'examine desk', 'examine chandelier', 'inventory', 'look']) {
        await p.type(c); await p.tap(await p.key('enter')); await p.page.waitForTimeout(speed === 'instant' ? 500 : 900);
        const s = await p.still();
        eq(s.said, c, 'the last line said is this one');
        ok(s.echo >= -2 && s.echo <= Math.max(40, s.h - 60), speed + ', ' + c + ': its line is in sight: ' + JSON.stringify(s));
        ok(s.end <= s.h || s.echo < 40, speed + ', ' + c + ': all of what came of it is, or it starts at the top: ' + JSON.stringify(s));
      }
      // whole pages, and never past the end
      for (let i = 0, was = (await p.log()).top; i < 12 && await p.at('.kp-below'); i++) {
        await p.tap('.kp-below'); await p.page.waitForTimeout(700);
        const s = await p.still(); ok(s.top > was && s.top - was <= s.h - 40, 'a page further, with a line or two kept: ' + was + ' to ' + s.top + ' of ' + s.h); was = s.top;
      }
      let s = await p.still(); ok(s.top >= s.max - 8, 'to the end: ' + JSON.stringify(s));
      // reading back, while something comes in: the page stays
      const mid = await p.at('.kp-log'); await p.swipe(mid, 220); await p.page.waitForTimeout(700);
      const back = await p.still(); ok(back.top < s.top - 100, 'scrolled back');
      await p.page.evaluate(() => { document.querySelector('.kp-log').appendChild(Object.assign(document.createElement('div'), { className: 'kp-m kp-narr', textContent: 'Somewhere a door closes. '.repeat(8) })); });
      await p.page.waitForTimeout(500); eq((await p.log()).top, back.top, 'what comes meanwhile moves nothing');
      await p.type('look'); await p.tap(await p.key('enter')); await p.page.waitForTimeout(900);
      s = await p.still(); ok(s.echo >= -2 && s.echo < 40, 'one’s own next command goes on from the end: ' + JSON.stringify(s));
      await p.end('page, ' + speed);
    }
  },
  async keys(browser) {
    const p = await phone(browser); await p.go(); await p.story('meridian');
    await p.tap('.kp-dk-type'); await p.page.waitForTimeout(300);
    const rest = await p.places();
    await p.type('examine the lamp', 9); await p.page.waitForTimeout(150);
    eq(await p.line(), 'examine the lamp', 'quick touches'); eq(await p.places(), rest, 'and nothing has moved');
    // the next finger is down before the last one is up
    const clear = async () => { for (let i = 0; i < 4 && await p.line(); i++) { const b = await p.key('bksp'); await p.T('touchStart', [b]); await p.page.waitForTimeout(1800); await p.T('touchEnd', []); } eq(await p.line(), '', 'held, delete takes all of it'); };
    await clear();
    const word = 'topographer'; let down = [];
    for (let i = 0; i < word.length; i++) { const k = [...await p.key(word[i]), i + 1]; down.push(k); await p.T('touchStart', down); await p.page.waitForTimeout(12); if (down.length > 1) { await p.T('touchEnd', [down.shift()]); await p.page.waitForTimeout(8); } }
    await p.T('touchEnd', []); await p.page.waitForTimeout(100);
    eq(await p.line(), word, 'overlapping touches, in the order they began');
    await clear();
    // sliding to the right one
    const a = await p.key('g'), b = await p.key('h'); await p.T('touchStart', [a]); await p.T('touchMove', [[(a[0] + b[0]) / 2, a[1]]]); await p.T('touchMove', [b]); await p.T('touchEnd', []); await p.type('at'); eq(await p.line(), 'hat', 'the key the finger leaves is the one');
    // the caret: a tap in the line, and the space bar
    await p.type(' rack'); const l = await p.page.evaluate(() => { const v = document.querySelector('.kp-line-v span').getBoundingClientRect(); return [v.left, v.top + v.height / 2, v.width]; });
    await p.tap([l[0] + 1, l[1]]); await p.type('w'); eq(await p.line(), 'what rack', 'a tap in the line puts the caret there');
    const sp = await p.key(' '); await p.T('touchStart', [sp]); await p.page.waitForTimeout(450); for (let i = 1; i <= 12; i++) { await p.T('touchMove', [[sp[0] + i * 12, sp[1]]]); await p.page.waitForTimeout(10); } await p.T('touchEnd', []);
    await p.type('s'); eq(await p.line(), 'what racks', 'the space bar, held, leads it');
    await p.tap(await p.key('bksp')); eq(await p.line(), 'what rack', 'delete takes one');
    eq(await p.places(), rest, 'nothing has moved in all that');
    // a tap on the story with nothing more to read puts the keys away
    await p.tap(await p.key('hide')); await p.page.waitForTimeout(200); ok(!await p.at('.kpk-layer [data-k="q"]') && await p.at('.kp-line') && await p.at('.kp-nav [data-tab="map"]'), 'put away, the line stays as long as something is in it');
    await p.end('keys');
  },
  async feel(browser) {
    const p = await phone(browser, { android: true, speed: 'instant' });
    // what the phone is asked for; as in Chrome, nothing before the first touch has ended
    await p.page.addInitScript(() => {
      let may = false; window.__felt = []; addEventListener('pointerup', () => { may = true; }, true);
      navigator.vibrate = n => { if (may) window.__felt.push(n); return may; };
    });
    const felt = async () => { await p.page.waitForTimeout(60); return p.page.evaluate(() => window.__felt.splice(0)); };
    await p.go(); await p.story('meridian');
    await p.page.evaluate(() => document.querySelector('.kp-dk-type').click()); await p.page.waitForTimeout(300);
    const l = await p.key('l'); await p.T('touchStart', [l]); eq(await felt(), [], 'the very first touch: not yet'); await p.T('touchEnd', []); eq(await felt(), [40], 'but as it ends');
    await p.T('touchStart', [await p.key('o')]); eq(await felt(), [40], 'from then on as the finger comes down'); await p.T('touchEnd', []); eq(await felt(), [], 'and only once');
    await p.type('ok', 16); eq(await felt(), [40, 40], 'every key'); eq(await p.line(), 'look', 'and every letter is there');
    const [a, b] = [await p.key('a'), await p.key('p')]; await p.T('touchStart', [[...a, 1]]); await p.T('touchStart', [[...a, 1], [...b, 2]]); await p.T('touchEnd', []); eq(await felt(), [40, 40], 'two thumbs at once: both');
    await p.tap(await p.key('bksp')); await p.tap(await p.key('space')); eq(await felt(), [40, 40], 'and the other keys');
    const set = async v => {
      await p.page.evaluate(() => document.querySelector('.kp-top [data-a="menu"], .kp-top [data-a="more"]').click()); await p.page.waitForTimeout(250);
      await p.page.evaluate(() => [...document.querySelectorAll('.kp-sheet button, .kp-menu button, .kp-pop button')].find(x => /^Settings/.test(x.textContent.trim())).click()); await p.page.waitForSelector('.kp-settings [data-k="feel"]');
      const all = await p.page.evaluate(() => [...document.querySelectorAll('.kp-settings [data-k="feel"] button')].map(x => x.textContent + (x.className === 'is-on' ? '*' : ''))); await felt();
      await p.page.evaluate(x => document.querySelector('.kp-settings [data-k="feel"] [data-v="' + x + '"]').click(), v); const now = await felt();
      await p.page.evaluate(() => __cadeKeepers._closeSheet()); await p.page.waitForTimeout(300);
      if (!await p.at('.kpk-layer [data-k="a"]')) { await p.page.evaluate(() => document.querySelector('.kp-dk-type').click()); await p.page.waitForTimeout(300); } await felt();
      await p.tap(await p.key('a')); return [all.join(' '), now, await felt()];
    };
    eq(await set('light'), ['Off Light Medium* Strong', [20], [20]], 'light: felt as it is chosen, and at every key');
    eq(await set('strong'), ['Off Light* Medium Strong', [65], [65]], 'strong');
    eq(await set('off'), ['Off Light Medium Strong*', [], []], 'off');
    eq(await set('on'), ['Off* Light Medium Strong', [40], [40]], 'and on again');
    // the whole app's pulse: none too short to be felt, and the ticks of a dial apart
    eq(await p.page.evaluate(() => { Cade.haptic(8); Cade.haptic(4); Cade.haptic(4); Cade.haptic(30); Cade.haptic([10, 40, 14]); Cade.haptic(); return window.__felt.splice(0); }), [22, 44, [24, 40, 28], 26], 'in every widget');
    await p.end('feel');
  },
  async leave(browser) {
    for (const home of [false, true]) {
      const p = await phone(browser, { home, speed: 'instant' }); await p.go(); await p.story('meridian');
      const inStory = () => p.page.evaluate(() => !!(__cadeKeepers._current() && document.querySelector('.kp-game'))), asked = () => p.page.evaluate(() => !!document.querySelector('.kp-sheet.is-ask, .is-ask .kp-sheet, .kp-sheet .is-ask, .is-ask'));
      await p.tap('.kp-top [data-a="lobby"]'); await p.page.waitForTimeout(60); await p.tap('.kp-top [data-a="lobby"]').catch(() => {}); await p.page.waitForTimeout(500);
      ok(await inStory(), 'two quick taps on the way out: still in the story'); ok(await asked(), 'and asked');
      const keep = () => p.page.evaluate(() => { const b = [...document.querySelectorAll('.kp-sheet button')].find(x => /Keep playing/.test(x.textContent)); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.tap(await keep()); await p.page.waitForTimeout(400); ok(await inStory() && !await asked(), 'keep playing');
      // the same on a slow phone, which gets to the second tap long after the finger has gone
      await p.page.evaluate(() => document.querySelector('.kp-top [data-a="lobby"]').addEventListener('click', () => { const t = performance.now(); setTimeout(() => { while (performance.now() - t < 700); }); }, { once: true }));
      const out = await p.at('.kp-top [data-a="lobby"]'); await p.T('touchStart', [out]); await p.T('touchEnd', []); p.T('touchStart', [out]).catch(() => {}); await p.T('touchEnd', []); await p.page.waitForTimeout(900);
      ok(await inStory() && await asked(), 'two quick taps on a slow phone: still asked'); await p.tap(await keep()); await p.page.waitForTimeout(400); ok(await inStory() && !await asked(), 'and on with the story');
      // the phone's own way back
      if (!home) for (let i = 0; i < 3; i++) { await p.page.evaluate(() => window.history.back()); await p.page.waitForTimeout(450); ok(await inStory(), 'back, ' + (i + 1) + ' times: still in the story'); }
      if (!home && await asked()) { await p.tap(await keep()); await p.page.waitForTimeout(400); }
      // from a page over the story, the way back is the story
      await p.tap('.kp-nav [data-tab="bag"]'); await p.page.waitForTimeout(250);
      if (!home) { await p.page.evaluate(() => window.history.back()); await p.page.waitForTimeout(450); ok(await inStory() && !await asked() && await p.at('.kp-log'), 'from the bag: back to the story'); }
      await p.tap('.kp-top [data-a="lobby"]'); await p.page.waitForTimeout(600);
      const leave = await p.page.evaluate(() => { const b = [...document.querySelectorAll('.kp-sheet button')].find(x => x.textContent.trim() === 'Leave'); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.tap(leave); await p.page.waitForTimeout(700); ok(!await inStory() && await p.at('.kp-cover'), 'leave: the stories');
      await p.end('leave');
    }
  },
  async frame(browser) {
    const p = await phone(browser, { home: true, speed: 'instant' }); await p.go(); await p.story('meridian');
    const tall = () => p.page.evaluate(() => { const r = document.querySelector('.kp').getBoundingClientRect(), b = document.querySelector('.kp-nav').getBoundingClientRect(); return [innerHeight, Math.round(r.top), Math.round(r.height), Math.round(b.bottom)]; });
    // what stands at the lower edge, how far up its words end, and the color of the page below the window, where nothing else can be drawn
    const foot = sel => p.page.evaluate(s => {
      const c = e => getComputedStyle(e).backgroundColor, e = [...document.querySelectorAll(s)].filter(x => x.offsetHeight).pop(), words = [...e.querySelectorAll('button, p, input')].filter(x => x.offsetHeight).pop();
      return { end: Math.round(innerHeight - e.getBoundingClientRect().bottom), words: words ? Math.round(innerHeight - words.getBoundingClientRect().bottom) : null, same: [document.documentElement, document.body].every(x => c(x) === c(e)), low: document.documentElement.classList.contains('kp-low') };
    }, sel);
    const size = async h => { await p.page.setViewportSize({ width: 402, height: h }); await p.page.waitForTimeout(1900); };
    eq(await tall(), [874, 0, 874, 874], 'the whole window');
    eq(await foot('.kp-nav'), { end: 0, words: 36, same: false, low: false }, 'the tabs over the line of the phone');
    await size(812);
    eq(await tall(), [812, 0, 812, 812], 'and no more than the window, when the phone says that less is there');
    const low = async (sel, what) => { const f = await foot(sel); ok(f.end === 0 && f.same && f.low, what + ': ' + JSON.stringify(f)); return f; };
    eq((await low('.kp-nav', 'the tabs')).words, 12, 'the tabs, just over the edge');
    for (const tab of ['map', 'bag', 'board', 'notes', 'tools']) { await p.tap('.kp-nav [data-tab="' + tab + '"]'); await p.page.waitForTimeout(450); await low('.kp-nav', tab); }
    await p.tap('.kp-nav [data-tab="story"]'); await p.page.waitForTimeout(400); await p.tap('.kp-dk-type'); await p.page.waitForTimeout(400); await low('.kp-kbd', 'the keys');
    await p.tap(await p.key('hide')); await p.page.waitForTimeout(300); await p.tap('.kp-top [data-a="lobby"]'); await p.page.waitForTimeout(700); await low('.kp-sheet', 'a sheet');
    await p.page.evaluate(() => [...document.querySelectorAll('.kp-sheet button')].find(x => x.textContent.trim() === 'Leave').click()); await p.page.waitForTimeout(700);
    const lobby = await p.page.evaluate(() => { const c = e => getComputedStyle(e).backgroundColor; let a = document.elementFromPoint(201, 810); while (/, 0\)$/.test(c(a))) a = a.parentElement; return [c(a) === c(document.body), Math.round(document.querySelector('.kp').getBoundingClientRect().bottom)]; });
    eq(lobby, [true, 812], 'the stories go on in the same color');
    await p.story('meridian'); await size(874); eq(await tall(), [874, 0, 874, 874], 'and again');
    eq(await foot('.kp-nav'), { end: 0, words: 36, same: false, low: false }, 'the page has its own color again');
    await p.page.setViewportSize({ width: 874, height: 402 }); await p.page.waitForTimeout(1200); eq((await tall()).slice(0, 3), [402, 0, 402], 'on its side');
    await p.end('frame');
  },
  async again(browser) {
    const p = await phone(browser, { home: true, speed: 'instant' }); await p.go(); await p.story('meridian');
    // put away by the phone: what a page keeps for its visit is gone, and the app starts anew
    const away = async f => { await p.page.goto('http://127.0.0.1:' + server.address().port + '/txt/manifest.json'); await p.page.evaluate(f); await p.go(); };
    await away(() => sessionStorage.clear());
    await p.page.waitForFunction(() => window.__cadeKeepers && __cadeKeepers._current() && __cadeKeepers._current()._game); ok(true, 'open again');
    await away(() => { sessionStorage.clear(); const k = JSON.parse(localStorage.getItem('cade-keepers-open')); k.t -= 3600e3; localStorage.setItem('cade-keepers-open', JSON.stringify(k)); }); await p.page.waitForTimeout(1500);
    ok(!await p.page.evaluate(() => !!document.querySelector('.kp-game')), 'after an hour the note comes first');
    await p.end('again');
  },
  async desk(browser) {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } }), page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('cade-keepers-prefs', JSON.stringify({ speed: 'instant', music: 0, sfx: 0, full: 'off', practice: 'skip' })));
    await page.goto('http://127.0.0.1:' + server.address().port + '/txt.html', { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => typeof _keepersModule === 'function' && window.Cade);
    await page.evaluate(async () => { (await _keepersModule()).openLink('local:meridian'); }); await page.waitForFunction(() => window.__cadeKeepers && __cadeKeepers._current() && __cadeKeepers._current()._game); await page.waitForTimeout(500);
    const now = () => page.evaluate(() => [document.querySelector('input.kp-in').value, document.querySelector('.cm-content').textContent.trim()]);
    await page.evaluate(() => document.querySelector('.cm-content').focus()); await page.keyboard.type('look'); eq(await now(), ['look', ''], 'into the line, not into the note');
    await page.mouse.click(300, 600); await page.keyboard.type(' at desk'); eq(await now(), ['look at desk', ''], 'also after a click on the text');
    await page.keyboard.press('Enter'); await page.waitForTimeout(400); ok(/look at desk/.test(await page.evaluate(() => [...document.querySelectorAll('.kp-echo')].pop().textContent)), 'and Enter says it');
    await page.click('.kp-tabs [data-tab="bag"]'); const f = await page.$('.kp-pane input'); if (f) { await f.click(); await page.keyboard.type('wa'); eq((await now())[0], '', 'what goes into another box stays there'); }
    eq(errors, [], 'desk: no errors in the page'); await context.close();
  }
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const list = Object.keys(TESTS).filter(t => !only.length || only.includes(t)); let bad = 0;
  await Promise.all([0, 1, 2].map(async () => { while (list.length) { const t = list.shift(); try { await TESTS[t](browser); } catch (e) { bad++; console.error('FAILED ' + t + ': ' + String(e.message).split('\n').slice(0, 14).join('\n')); } } }));
  await browser.close(); server.close();
  if (bad) process.exitCode = 1; else console.log('keepers, played on a phone: ok, ' + n + ' checks');
})();
