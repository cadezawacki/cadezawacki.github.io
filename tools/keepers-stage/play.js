/* Playing the Keepers on a phone, with fingers: the built-in keys, where the page stands, and the way out.
 * Run with Playwright and Chromium installed:
 *
 *   node tools/keepers-stage/play.js              all of it
 *   node tools/keepers-stage/play.js page keys    only these: page, keys, paste, phone, copy, talk, board, feel, leave, frame, again, desk
 *
 * Set CHROMIUM to use an existing Chromium binary.
 *   page   what comes of a command is in sight, from its first line on; "read on" turns whole pages; what one has
 *          scrolled to stays, whatever arrives meanwhile, and one's own next command goes on from the end
 *   keys   every letter of quick and of overlapping touches, in order; a wrong one put right by sliding; delete, by
 *          letters and by words; the caret, by a tap and by the space bar; and no key moves anything on the page
 *   paste  the built-in line, held: a small menu that pastes, copies and clears
 *   phone  the phone's own keyboard, which an Android phone begins with: a box with all that keyboard can do. With it up,
 *          the line and the last thing said are in sight, and what one might mean is looked up in a pause, not at every letter
 *   copy   a finger held on the story's words moves nothing and says nothing; the page stays while some of them are selected
 *   talk   whom one talks to is at the top, photographed; what there is to ask keeps its place; at the foot nothing is cut off
 *   board  with a friend: a card shown to them, one's own note as well, is the one they come to, lit up; what is said to
 *          them has a way to answer, and two things said are one notice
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
  const context = o.context || await browser.newContext({ serviceWorkers: 'block', viewport: o.size ? { width: o.size[0], height: o.size[1] } : { width: 402, height: 874 }, isMobile: true, hasTouch: true, userAgent: o.android ? ANDROID : IPHONE, permissions: o.may || [] });
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(15000);
  await page.addInitScript(([speed, home, keys, me]) => {
    if (me) {   // several phones in one browser, so that the stand-in for the server reaches them all: each with a memory of its own
      const P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem, k = x => /cade-blob:keepers|keepers-prefs|keepers-open/.test(x) ? me + '~' + x : x;
      P.getItem = function (x) { return g.call(this, k(x)); }; P.setItem = function (x, v) { return s.call(this, k(x), v); }; P.removeItem = function (x) { return r.call(this, k(x)); };
    }
    if (!localStorage.getItem('cade-keepers-prefs')) localStorage.setItem('cade-keepers-prefs', JSON.stringify(Object.assign({ speed, music: 0, sfx: 0, full: 'off', practice: 'skip' }, keys && { keys })));
    if (home) Object.defineProperty(navigator, 'standalone', { value: true });
  }, [o.speed || 'normal', !!o.home, o.keys || '', o.me || '']);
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
  const say = t => page.evaluate(x => __cadeKeepers._current()._submit(x), t);
  // what there is of these, in full: on the screen from edge to edge, with nothing over it, and its words not cut short
  const whole = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => {
    const r = e.getBoundingClientRect(), u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return [e.textContent.trim() || e.getAttribute('aria-label') || '', r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && !!u && (u === e || e.contains(u)) && [e, ...e.querySelectorAll('span')].every(x => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).overflowX === 'visible')];
  }), sel);
  return { page, context, cdp, errors, go, story, T, at, tap, key, type, swipe, line, log, still, places, say, whole, end: async what => { eq(errors, [], what + ': no errors in the page'); await context.close(); } };
}

const TESTS = {
  async page(browser) {
    for (const speed of ['normal', 'instant']) {
      const p = await phone(browser, { speed }); await p.go(); await p.story('meridian');
      await p.tap('.kp-cmd .kp-line'); await p.page.waitForTimeout(200);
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
    await p.tap('.kp-cmd .kp-line'); await p.page.waitForTimeout(300);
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
  async paste(browser) {
    const p = await phone(browser, { speed: 'instant', may: ['clipboard-read', 'clipboard-write'] }); await p.go(); await p.story('meridian');
    const menu = () => p.page.evaluate(() => { const m = document.querySelector('.kp-line-menu'), r = m && m.getBoundingClientRect(); return !m ? '' : r.left < 0 || r.right > innerWidth || r.top < 0 ? 'off the screen' : [...m.children].map(x => x.textContent).join(' '); });
    const pick = async t => { await p.tap(await p.page.evaluate(x => { const r = [...document.querySelectorAll('.kp-line-menu button')].find(b => b.textContent === x).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, t)); await p.page.waitForTimeout(150); };
    const kept = () => p.page.evaluate(() => navigator.clipboard.readText()), line = '.kp-cmd .kp-line';
    await p.page.evaluate(() => navigator.clipboard.writeText('examine  the\nclock '));
    await p.tap(line); await p.page.waitForTimeout(300); ok(!await menu() && await p.at('.kpk-layer [data-k="q"]'), 'tapped: the keys, and no menu');
    await p.tap(line, 600); eq(await menu(), 'Paste', 'held: what can be done with an empty line');
    await pick('Paste'); eq([await p.line(), await menu()], ['examine the clock', ''], 'what was copied is in the line, as one line');
    await p.tap(line, 600); eq(await menu(), 'Paste Copy Clear', 'and with something in it');
    await p.type('s'); eq([await p.line(), await menu()], ['examine the clocks', ''], 'who types has no need of it');
    await p.tap(line, 600); await pick('Copy'); eq([await kept(), await p.line()], ['examine the clocks', 'examine the clocks'], 'copied');
    await p.tap(line, 600); await pick('Clear'); eq(await p.line(), '', 'cleared');
    await p.tap(line, 600); await p.tap('.kp-log'); await p.page.waitForTimeout(150); eq(await menu(), '', 'a tap elsewhere closes it');
    await p.end('paste');
  },
  async phone(browser) {
    const i = await phone(browser, { speed: 'instant' }); await i.go(); await i.story('meridian'); ok(await i.at('.kp-cmd .kp-line'), 'an iPhone begins with the built-in keys'); await i.end('phone, an iPhone');
    const p = await phone(browser, { android: true, speed: 'instant', size: [412, 785] }); await p.go(); await p.page.evaluate(() => document.querySelector('.cm-content').focus()); await p.story('meridian');
    ok(await p.page.evaluate(() => !document.activeElement.closest('.cm-editor')), 'the note behind it lets go of the keyboard');
    ok(!await p.at('.kp-cmd .kp-line') && await p.at('.kp-cmd input.kp-in'), 'an Android phone with its own');
    eq(await p.page.evaluate(() => { const i = document.querySelector('input.kp-in'); return ['autocomplete', 'autocorrect', 'spellcheck'].map(k => i.getAttribute(k)).concat(i.form.getAttribute('autocomplete')); }), [null, 'on', null, null], 'which may correct, suggest and write by sliding');
    await p.say('talk to abel finch'); await p.page.waitForTimeout(500);
    // the keyboard comes: as much less of the window as it is high
    await p.tap('input.kp-in'); await p.page.setViewportSize({ width: 412, height: 450 }); await p.page.waitForTimeout(500);
    const s = await p.page.evaluate(() => { const b = e => document.querySelector(e).getBoundingClientRect(), l = document.querySelector('.kp-log'); return { focus: document.activeElement.className, line: b('input.kp-in').bottom <= innerHeight && b('input.kp-in').top > 0, rest: l.scrollHeight - l.clientHeight - l.scrollTop, log: l.clientHeight, foot: innerHeight - b('.kp-logwrap').bottom }; });
    ok(/kp-in/.test(s.focus) && s.line && s.rest <= 26 && s.log >= 240 && s.foot <= 105, 'the line, one row over it, and the last thing said: ' + JSON.stringify(s));
    await p.page.evaluate(() => { const g = __cadeKeepers._current()._game, f = g.suggest; window.__asked = 0; g.suggest = function () { window.__asked++; return f.apply(this, arguments); }; });
    await p.page.keyboard.type('what about the clock key', { delay: 35 }); eq([await p.line(), await p.page.evaluate(() => window.__asked)], ['what about the clock key', 0], 'every letter, and nothing looked up between them');
    await p.page.waitForFunction(() => document.querySelectorAll('.kp-sugg .kp-sg').length); ok(await p.page.evaluate(() => window.__asked) <= 2, 'and once at the end');
    await p.page.keyboard.press('Enter'); await p.page.waitForTimeout(500);
    const a = await p.page.evaluate(() => { const e = __cadeKeepers._current()._game.events.slice(-1)[0]; return [e.v, e.o && e.o.id, e.text, document.querySelector('input.kp-in').value, document.activeElement.className.includes('kp-in')]; });
    eq(a, ['ask', 'abel', 'what about the clock key', '', true], 'asked of the one that is talked to, and the keyboard stays for the next question');
    await p.end('phone');
  },
  async copy(browser) {
    const p = await phone(browser, { android: true, size: [412, 785] }); await p.go(); await p.story('meridian'); await p.still();
    await p.say('look'); await p.still(); await p.say('examine desk'); await p.still();
    eq(await p.page.evaluate(() => [...document.querySelectorAll('.kp-log .kp-m, .kp-log .kp-m p, .kp-log .kp-w')].filter(e => getComputedStyle(e).userSelect === 'none' && !e.closest('button')).length), 0, 'every word can be selected');
    // a place with words, in sight
    const words = () => p.page.evaluate(() => { const l = document.querySelector('.kp-log').getBoundingClientRect(), e = [...document.querySelectorAll('.kp-log .kp-narr')].find(x => { const b = x.getBoundingClientRect(); return Math.min(b.bottom, l.bottom - 40) - Math.max(b.top, l.top) > 40; }), b = e.getBoundingClientRect(); e.id = 'here'; return [Math.round(b.left + 50), Math.round(Math.max(b.top, l.top) + 14)]; });
    const count = () => p.page.evaluate(() => [__cadeKeepers._current()._game.events.length, window.__clicks]);
    await p.page.evaluate(() => { window.__clicks = 0; document.addEventListener('click', () => window.__clicks++, true); });
    await p.swipe(await p.at('.kp-log'), 160); await p.page.waitForTimeout(700);
    const was = await p.log(), had = await count(), at = await words();
    await p.cdp.send('Input.synthesizeTapGesture', { x: at[0], y: at[1], duration: 800, tapCount: 1, gestureSourceType: 'touch' }); await p.page.waitForTimeout(600);
    eq([(await p.log()).top, await count()], [was.top, had], 'held, and let go: nothing has moved, and nothing was done');
    // with some of it selected, whatever comes
    await p.page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#here')); getSelection().removeAllRanges(); getSelection().addRange(r); }); await p.page.waitForTimeout(100);
    await p.page.evaluate(() => { document.querySelector('.kp-log').appendChild(Object.assign(document.createElement('div'), { className: 'kp-m kp-narr', textContent: 'Somewhere a door closes. '.repeat(8) })); document.querySelector('.kp-stage').style.marginBottom = '9px'; });
    await p.page.waitForTimeout(700); eq([(await p.log()).top, await p.page.evaluate(() => String(getSelection()).length > 10)], [was.top, true], 'selected: the page stays, and so does the selection');
    await p.page.evaluate(() => getSelection().removeAllRanges()); await p.page.waitForTimeout(600); eq((await p.log()).top, was.top, 'let go of: still there');
    await p.say('look'); await p.page.waitForTimeout(900); const s = await p.still(); ok(s.said === 'look' && s.echo >= -2 && s.echo < s.h - 60, 'and the story goes on: ' + JSON.stringify(s));
    await p.end('copy');
  },
  async talk(browser) {
    for (const size of [[412, 785], [360, 640], [785, 360]]) {
      const p = await phone(browser, { android: true, speed: 'instant', size }), at = size.join(' by ') + ': ', up = size[1] > size[0]; await p.go(); await p.story('meridian'); await p.say('talk to abel finch'); await p.page.waitForTimeout(700);
      const head = await p.page.evaluate(u => { const h = document.querySelector(u ? '.kp-sv-talk' : '.kp-sv-c.is-who.is-on'), i = h.querySelector('img'); return { name: h.querySelector(u ? 'b' : '.kp-sv-n').textContent, pic: i && i.getAttribute('src').replace(/^.*\/img\/|\..*$/g, ''), near: !!i && i.classList.contains('is-near') }; }, up);
      eq(head, { name: 'Abel Finch', pic: 'meridian/people/abel', near: up }, at + 'who it is, as a photo, and where it is small taken close');
      eq((await p.whole(up ? '.kp-sv-talk .kp-dk-mood' : '.kp-sv-md button')).concat(await p.whole('.kp-dock button')), [[up ? 'What do they make of you?' : '', true], ['Watch', true], ['Show…', true], ['Give…', true], ['Hint', true], ['Goodbye', true]], at + 'all there is to do, in full');
      const tops = () => p.page.evaluate(() => [...document.querySelectorAll('.kp-chips .kp-chip[data-k]')].map(b => b.textContent.trim())), before = await tops(), more = () => p.page.evaluate(() => { const c = document.querySelector('.kp-chips'); return c.scrollHeight - c.clientHeight > 6 === c.classList.contains('is-more'); });
      ok(before.length >= 5 && await more(), at + 'what there is to ask, and a sign when there is more of it: ' + before.join(', '));
      for (const q of ['ask about the clock key', 'ask about tonight’s log']) { await p.say(q); await p.page.waitForTimeout(400); }
      const after = await tops(); eq(after.slice(0, before.length), before, at + 'asked about, a topic stays where it was'); ok(await more(), at + 'with a sign for the rest');
      if (up && size[1] > 700) for (const [v, pic] of [['drawn', 'meridian/avatars/abel-graphic'], ['photo', 'meridian/people/abel']]) {   // whoever likes the drawn faces better
        await p.page.evaluate(() => document.querySelector('.kp-top [data-a="menu"], .kp-top [data-a="more"]').click()); await p.page.waitForTimeout(250);
        await p.page.evaluate(() => [...document.querySelectorAll('.kp-sheet button, .kp-menu button, .kp-pop button')].find(x => /^Settings/.test(x.textContent.trim())).click()); await p.page.waitForSelector('.kp-settings [data-k="faces"]');
        await p.page.evaluate(x => { document.querySelector('.kp-settings [data-k="faces"] [data-v="' + x + '"]').click(); __cadeKeepers._closeSheet(); }, v); await p.page.waitForTimeout(400);
        eq(await p.page.evaluate(() => [...new Set([...document.querySelectorAll('.kp-sv-talk img, .kp-log .kp-face[data-npc] img')].map(i => i.getAttribute('src').replace(/^.*\/img\/|\..*$/g, '')))]), [pic], at + v + ', wherever the face is');
      }
      await p.tap('.kp-dock [data-dk="bye"]'); await p.page.waitForTimeout(500); ok(!await p.at('.kp-sv-talk, .kp-sv-c.is-who.is-on') && !await p.page.evaluate(() => __cadeKeepers._current()._game.state.p.A.talking), at + 'goodbye, and the room is back');
      await p.end('talk, ' + size);
    }
  },
  async board(browser) {
    const a = await phone(browser, { android: true, speed: 'instant', size: [412, 785], me: 'a' }), b = await phone(browser, { context: a.context, android: true, speed: 'instant', me: 'b' }), P = { a, b }; await a.go(); await b.go();
    for (const p of [a, b]) await p.page.evaluate(() => { Cade.store.set('cade-keepers-local', '1'); });
    const playing = p => p.page.waitForFunction(() => window.__cadeKeepers && __cadeKeepers._current() && __cadeKeepers._current()._game), count = p => p.page.evaluate(() => __cadeKeepers._current()._game.events.length);
    const step = async () => { for (let i = 0; i < 200; i++) { const [x, y] = [await count(a), await count(b)]; if (x === y) return; await a.page.waitForTimeout(25); } assert.fail('the phones are not in step'); };
    // one begins, the other comes in by the link
    await a.page.evaluate(async () => { (await _keepersModule()).open(); }); await a.page.click('.kp-cover[data-key="ambry"]'); await a.page.click('.kp-story-go [data-a="friend"]'); await a.page.fill('.kp-sheet .kp-field input', 'Ann'); await a.page.click('.kp-sheet [data-a="create"]');
    await a.page.waitForTimeout(600); ok(await a.page.evaluate(() => { const i = document.querySelector('.kp-sheet .kp-link-box input'); return !!i && i.getClientRects().length > 0 && /#/.test(i.value); }), 'the link to send stays where it can be copied'); await a.page.click('.kp-sheet [data-b="play"]'); await playing(a);
    const link = await a.page.evaluate(() => { const e = __cadeKeepers._games()[0]; return __KeepersNet.encodeLink('x', { db: e.d, id: e.id, key: e.k, mode: e.m, story: e.s }).split('#')[1].replace(/^.*?=/, ''); });
    await b.page.evaluate(async l => { (await _keepersModule()).openLink(l); }, link); await b.page.fill('[data-a="myname"]', 'Ben'); await b.page.click('[data-a="join"]'); await playing(b); await step();
    // the way in, as in keepers-engine.test.js, to the first cards
    for (const l of ['a read letter', 'b x letter', 'a n', 'a n', 'b ring bell', 'b !ferrybell', 'b n', 'b step on stones', 'b !stones', 'b n', 'a turn rings', 'a !milestone', 'a n', 'a !birches', 'a n', 'a touch west stone', 'b touch east stone', 'a d', 'a e', 'b d', 'b e', 'a talk to beatrix', 'a ask about the law', 'a bye']) {
      const p = P[l[0]], c = l.slice(2); if (c[0] === '!') await p.page.evaluate(x => { __cadeKeepers._current()._sess.push({ type: 'solve', pid: x }); }, c.slice(1)); else await p.say(c);
      await step(); await p.page.evaluate(() => { const s = __cadeKeepers._sheet(); if (s) __cadeKeepers._closeSheet(s); });
    }
    await a.page.evaluate(() => { __cadeKeepers._current()._sess.push({ type: 'board', op: 'note', id: 'nx1', x: 1400, y: 1100, text: 'Ten to four. Why?' }); }); await step();
    // from a's board, by finger: the card's own menu; what b sees of it
    const shown = () => b.page.evaluate(() => { const B = document.querySelector('.kpb'), c = B && B.querySelector('.is-shown'); if (!c || !c.getClientRects().length) return null; const r = c.getBoundingClientRect(), q = B.getBoundingClientRect(); return [c.getAttribute('data-id'), r.left >= q.left && r.right <= q.right && r.top >= q.top && r.bottom <= q.bottom]; });
    await a.page.waitForTimeout(250); await a.tap('.kp-nav [data-tab="board"]'); await a.page.waitForTimeout(500);   // (a sheet that closes takes no tap, and lets none through)
    const cards = await a.page.evaluate(() => [...document.querySelectorAll('.kpb [data-id]')].map(c => c.getAttribute('data-id'))), ids = [cards.find(x => !/^n:/.test(x)), cards.find(x => /^n:/.test(x))]; ok(ids[0] && ids[1], 'cards on the board: ' + cards.join(' '));
    for (const id of ids) {
      await b.tap('.kp-nav [data-tab="story"]'); await b.page.waitForTimeout(300);
      await a.page.evaluate(x => { const e = document.querySelector('.kpb [data-id="' + x + '"]'); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.getBoundingClientRect().left + 20, clientY: e.getBoundingClientRect().top + 20 })); }, id); await a.page.waitForTimeout(250);
      await a.page.evaluate(() => { [...document.querySelectorAll('.kpb-menu button, .kpb-pop button, [role="menu"] button, [role="menuitem"]')].find(x => x.textContent.trim() === 'Show Ben').click(); }); await step(); await b.page.waitForTimeout(350);
      ok(!await shown(), id + ': shown, it does not take the other out of the story'); await b.tap('.kp-toast [data-do="card"]'); await b.page.waitForTimeout(900);
      eq(await shown(), [id, true], id + ': the very card, in sight and lit up');
    }
    await b.page.waitForTimeout(5300); eq(await shown(), null, 'after a while it is a card like the others');
    await a.page.evaluate(x => { __cadeKeepers._current()._sess.push({ type: 'ping', what: 'look', target: { t: 'clue', id: x } }); }, ids[0]); await step(); await b.page.waitForTimeout(900); eq(await shown(), [ids[0], true], 'with the board open already it comes to the card by itself');
    // what is said
    await b.tap('.kp-nav [data-tab="story"]'); await b.page.waitForTimeout(3500);
    for (const t of ['hello', 'are you there?']) { await a.page.evaluate(x => { __cadeKeepers._current()._sess.push({ type: 'chat', text: x }); }, t); await a.page.waitForTimeout(200); } await step(); await b.page.waitForTimeout(400);
    eq(await b.page.evaluate(() => [document.querySelectorAll('.kp-toast').length, [...document.querySelectorAll('.kp-toast .kp-saidmsg')].map(x => x.innerText.replace(/\s+/g, ' ').trim())]), [1, ['Ann hello', 'Ann are you there? Reply']], 'two things said, one notice, with a way to answer');
    await b.tap('.kp-toast .kp-saidmsg:last-child .kp-reply'); await b.page.waitForTimeout(400);
    eq(await b.page.evaluate(() => [document.activeElement.matches('.kp-pane input'), document.activeElement.getAttribute('autocapitalize'), [...document.querySelectorAll('.kp-chat-list .kp-chat')].map(x => x.classList.contains('is-run'))]), [true, 'sentences', [false, true]], 'the chat, ready to type in, and the name there once');
    await b.page.keyboard.type('on my way'); await b.page.keyboard.press('Enter'); await step(); ok(await a.page.evaluate(() => __cadeKeepers._current()._game.events.slice(-1)[0].text) === 'on my way', 'and it is said');
    // something said at the same moment as one's own words, and a little earlier, comes in late: both are there, once, in their order
    await b.page.evaluate(() => { const g = __cadeKeepers._current()._game, e = g.events.slice(-1)[0]; g.add([{ by: 'A', n: 900, t: e.t - 1, type: 'chat', text: 'wait for me' }]); document.querySelector('.kp-nav [data-tab="map"]').click(); document.querySelector('.kp-nav [data-tab="chat"]').click(); });
    await b.page.waitForTimeout(300); eq(await b.page.evaluate(() => [...document.querySelectorAll('.kp-chat-list .kp-bubble')].map(x => x.textContent)), ['hello', 'are you there?', 'wait for me', 'on my way'], 'two at once');
    eq(b.errors, [], 'board: no errors in the other page'); await a.end('board');
  },
  async feel(browser) {
    const p = await phone(browser, { android: true, speed: 'instant', keys: 'own' });
    // what the phone is asked for; as in Chrome, nothing before the first touch has ended
    await p.page.addInitScript(() => {
      let may = false; window.__felt = []; addEventListener('pointerup', () => { may = true; }, true);
      navigator.vibrate = n => { if (may) window.__felt.push(n); return may; };
    });
    const felt = async () => { await p.page.waitForTimeout(60); return p.page.evaluate(() => window.__felt.splice(0)); };
    await p.go(); await p.story('meridian');
    await p.page.evaluate(() => document.querySelector('.kp-cmd .kp-line').click()); await p.page.waitForTimeout(300);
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
      if (!await p.at('.kpk-layer [data-k="a"]')) { await p.page.evaluate(() => document.querySelector('.kp-cmd .kp-line').click()); await p.page.waitForTimeout(300); } await felt();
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
      // a menu on its way out takes no tap any more, not where "Back to your stories" was either
      await p.tap('.kp-top [data-a="menu"]'); await p.page.waitForTimeout(400); const last = await p.at('.kp-sheet [data-m="lobby"]'); await p.page.evaluate(() => { __cadeKeepers._closeSheet(); }); await p.tap(last, 10); await p.page.waitForTimeout(500);
      ok(last && await inStory() && !await asked(), 'a tap on a menu that closes: still in the story');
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
    await p.tap('.kp-nav [data-tab="story"]'); await p.page.waitForTimeout(400); await p.tap('.kp-cmd .kp-line'); await p.page.waitForTimeout(400); await low('.kp-kbd', 'the keys');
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
