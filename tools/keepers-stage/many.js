/* A Keepers story for three or four, played on as many phones at once.
 * Run with Playwright and Chromium installed:
 *
 *   node tools/keepers-stage/many.js               every such story, all of it
 *   node tools/keepers-stage/many.js knell night   only this story, only these parts: night, lone
 *
 * Set CHROMIUM to use an existing Chromium binary.
 *   night  one phone begins and the others come in by its link; then the whole night of the story's own test, with
 *          some of the puzzles done by finger. All of them end in the same place, without an error, and nobody's page
 *          fills up with what the others are doing. Half way one shows the others a card: each of them comes to it by
 *          a tap, and nobody is taken there without one
 *   lone   one person plays every part on one phone, and turns from one to the next */
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..'), args = process.argv.slice(2);
const STORIES = ['knell', 'quartet'].filter((s, i, all) => !args.some(a => all.includes(a)) || args.includes(s)), PARTS = ['night', 'lone'].filter((p, i, all) => !args.some(a => all.includes(a)) || args.includes(p));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url.includes('/.')) return res.writeHead(404).end();
  fs.readFile(path.join(root, url), (err, b) => err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': types[path.extname(url)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(b));
});
const NAMES = ['Ann', 'Ben', 'Cleo', 'Dan'];
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); }, eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };

// A phone with a memory of its own: the pages share one browser, so that the stand-in for the server reaches them all.
async function phone(context, id) {
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(me => {
    const P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem, k = x => /cade-blob:keepers|keepers-prefs|keepers-open/.test(x) ? me + '~' + x : x;
    P.getItem = function (x) { return g.call(this, k(x)); }; P.setItem = function (x, v) { return s.call(this, k(x), v); }; P.removeItem = function (x) { return r.call(this, k(x)); };
    if (!localStorage.getItem('cade-keepers-prefs')) localStorage.setItem('cade-keepers-prefs', JSON.stringify({ speed: 'instant', music: 0, sfx: 0, full: 'off', practice: 'skip' }));
  }, id);
  await page.goto('http://127.0.0.1:' + server.address().port + '/txt.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof _keepersModule === 'function' && window.Cade);
  await page.evaluate(() => { Cade.store.set('cade-keepers-local', '1'); });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i + 1 })) });
  const tap = async p => { await T('touchStart', [p]); await page.waitForTimeout(25); await T('touchEnd', []); };
  // what is in the puzzle's sheet, by what it says or is called
  const at = (sel, text) => page.evaluate(([s, t]) => {
    const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && (t == null || x.textContent.trim().startsWith(t))); if (!e) return null;
    const mid = () => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    e.scrollIntoView({ block: 'nearest' });
    const u = document.elementFromPoint(...mid()); if (!u || !(e === u || e.contains(u) || u.contains(e))) e.scrollIntoView({ block: 'center' });   // behind the row of buttons at the foot
    return mid();
  }, [sel, text]);
  const press = async (sel, text) => { const p = await at(sel, text); assert.ok(p, 'not there: ' + sel + (text ? ' “' + text + '”' : '')); await tap(p); await page.waitForTimeout(30); };
  // (the finger rests before it lifts: after a flick, Chromium takes the next tap for the one that stops the fling)
  const drag = async (a, b) => { await T('touchStart', [a]); for (let i = 1; i <= 5; i++) await T('touchMove', [[a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5]]); await page.waitForTimeout(120); await T('touchMove', [b]); await T('touchEnd', []); await page.waitForTimeout(30); };
  const closeUp = () => page.evaluate(() => { const s = __cadeKeepers._sheet(); if (s) __cadeKeepers._closeSheet(s); });
  return { page, errors, at, press, drag, closeUp, count: () => page.evaluate(() => __cadeKeepers._current()._game.events.length) };
}

// The ways a hand does a puzzle: what it is, as the page has it, comes along.
const HANDS = {
  async sequence(p, s) { for (const k of s.answer) await p.press('.kpm-pad[data-id="' + k + '"]'); if (s.check === 'end') await p.press('.kpm button', s.checkLabel); },
  async keys(p, s) { for (const c of [].concat(s.answer)[0].toUpperCase()) await p.press('.kpm-ky-k', c); await p.press('.kpm button', s.checkLabel); },
  async walk(p, s, how) { for (const k of how.slice(1)) await p.press('.kpm-wk-c[data-k="' + k + '"]'); },
  async blocks(p, s, how) {
    for (const [i, dx, dy] of how) {
      const a = await p.at('.kpm-bl-p[data-i="' + i + '"]'), u = await p.page.evaluate(() => document.querySelector('.kpm-bl-in').getBoundingClientRect().width) / s.rows[0].length;
      await p.drag(a, [a[0] + dx * u, a[1] + dy * u]); await p.page.waitForTimeout(130);
    }
  },
  async answer(p, s) {
    if (s.type === 'number') for (const c of String(s.answer)) await p.press('.kpm-ans-k', c);
    else await p.press(s.type === 'spot' ? '.kpm-ans-spot[data-s="' + s.answer + '"]' : '.kpm-ans-b[data-o="' + s.answer + '"]');
    await p.press('.kpm button', s.checkLabel || 'That’s my answer');
  },
  async match(p, s) { for (const l of Object.keys(s.answer)) { await p.press('.kpm-mcard[data-side="l"][data-id="' + l + '"]'); await p.press('.kpm-mcard[data-side="r"][data-id="' + s.answer[l] + '"]'); } await p.press('.kpm button', 'Check'); },
  async deduce(p, s) { for (const b of Object.keys(s.blanks)) { await p.press('.kpm-ded-gap[data-b="' + b + '"]'); await p.press('.kpm-ded-chip[data-w="' + s.blanks[b].a + '"]'); } },
  async pick(p, s) { for (const id of s.answer) await p.press('.kpm-pcard[data-id="' + id + '"]'); await p.press('.kpm button', 'Check'); },
  async order(p, s) {   // a tap on two of them changes them over
    for (let i = 0; i < s.answer.length; i++) {
      const now = (await p.page.evaluate(() => [...document.querySelectorAll('.kpm-orow')].map(r => r.getAttribute('data-id'))))[i]; if (now === String(s.answer[i])) continue;
      for (const id of [now, s.answer[i]]) await p.press('.kpm-orow[data-id="' + id + '"] .kpm-otxt');
    }
    await p.press('.kpm button', 'Check');
  },
  async wave(p, s) {   // the sliders, as near as a finger gets in two goes
    for (let go = 0; go < 2; go++) for (let i = 0; i < s.knobs.length; i++) {
      const k = s.knobs[i], want = s.parts[k.part || 0][k.key], c = await p.at('.kpm-wave-knob:nth-child(' + (i + 1) + ') .kpm-range');
      const r = await p.page.evaluate(n => { const e = document.querySelectorAll('.kpm-range')[n], b = e.getBoundingClientRect(); return { x: b.left, w: b.width, v: +e.value }; }, i), px = v => r.x + 11 + (v - k.min) / (k.max - k.min) * (r.w - 22);
      await p.drag([px(r.v), c[1]], [px(want), c[1]]);
    }
  },
  async lens(p, s) {   // a finger holds the glass from a little below
    for (const f of s.finds) {
      await p.at('.kpm-lens .kpm-svg');
      const b = await p.page.evaluate(() => { const r = document.querySelector('.kpm-lens .kpm-svg').getBoundingClientRect(); return [r.left, r.top, r.width]; }), u = b[2] / s.w;
      await p.drag([b[0] + b[2] / 2, b[1] + s.h * u / 2], [b[0] + f.x * u, b[1] + (f.y + (s.r || 44) * 0.55) * u]); await p.press('.kpm button', s.markText || 'Mark this spot');
    }
  },
  async overlay(p, s) {
    for (let r = s.start.r || 0; Math.abs(r) > 3; r += r > 0 ? -5 : 5) await p.press('.kpm button[aria-label="Turn it ' + (r > 0 ? 'left' : 'right') + '"]');
    const c = await p.at('.kpm-over .kpm-svg'), u = await p.page.evaluate(() => document.querySelector('.kpm-over .kpm-svg').getBoundingClientRect().width) / s.w;
    await p.drag(c, [c[0] - s.start.x * u, c[1] - s.start.y * u]);
  }
};
const openHand = (p, pid) => p.page.evaluate(x => {
  const g = __cadeKeepers._current(), pl = g._sess.role, can = g._game.story.puzzles[x].can; if (can && !g._game.cond(pl, can)) return null;   // not theirs to do: the story’s own test tries that too
  g._puzzle(x);
  const s = g._game.puzzleSpec(pl, x), P = window.__KeepersMini && window.__KeepersMini._pure;
  return { kind: s.kind, spec: JSON.parse(JSON.stringify(s)), how: !P ? null : s.kind === 'walk' ? P.walkSolve(s)[0] : s.kind === 'blocks' ? P.blocksSolve(s).path : null };
}, pid);

const nights = {};
function night(story) {
  if (nights[story]) return nights[story];
  const f = path.join(os.tmpdir(), 'keepers-night-' + story + '.json');
  execFileSync(process.execPath, [path.join(root, 'txt/widgets/keepers/keepers-story-' + story + '.test.js'), '--dump', f], { stdio: ['ignore', 'ignore', 'inherit'] });
  return nights[story] = JSON.parse(fs.readFileSync(f, 'utf8')).filter(e => e.type !== 'hint' && e.type !== 'join');
}
const openLobby = async p => { await p.page.evaluate(async () => { (await _keepersModule()).open(); }); };
const playing = p => p.page.waitForFunction(() => __cadeKeepers._current() && __cadeKeepers._current()._game);

const TESTS = {
  async night(browser, story) {
    const seats = require(path.join(root, 'txt/widgets/keepers/keepers-story-' + story + '.js')).players, L = ['A', 'B', 'C', 'D'].slice(0, seats), P = {}, script = night(story);
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true });
    await Promise.all(L.map(async x => { P[x] = await phone(context, x.toLowerCase()); }));
    await openLobby(P.A); await P.A.page.click('.kp-cover[data-key="' + story + '"]'); await P.A.page.click('.kp-story-go [data-a="friend"]');
    // the others come in by the link, and only what is free is theirs to take
    const sit = async (p, i) => {
      await p.page.waitForSelector('.kp-pick input');
      if (i) await p.page.waitForFunction(k => document.querySelectorAll('.kp-pick-s').length && [...document.querySelectorAll('.kp-pick-s')].filter(b => b.disabled || b.classList.contains('is-taken') || b.getAttribute('aria-disabled') === 'true').length >= k, i);
      await p.page.fill('.kp-pick input', NAMES[i]); await p.page.click('.kp-pick-s:nth-child(' + (i + 1) + ')'); await p.page.click('.kp-pick .is-primary'); await playing(p);
    };
    await sit(P.A, 0);
    const link = await P.A.page.evaluate(() => { const e = __cadeKeepers._games()[0]; return __KeepersNet.encodeLink('x', { db: e.d, id: e.id, key: e.k, mode: e.m, story: e.s }).split('#')[1].replace(/^.*?=/, ''); });
    for (const x of L.slice(1)) { await P[x].page.evaluate(async l => { (await _keepersModule()).openLink(l); }, link); await sit(P[x], L.indexOf(x)); }
    const step = async k => { for (let i = 0; i < 400; i++) { if ((await Promise.all(L.map(x => P[x].count()))).every(v => v >= k)) return; await P.A.page.waitForTimeout(20); } throw new Error('the phones are not in step: ' + k + ' / ' + await Promise.all(L.map(x => P[x].count()))); };
    await step(seats);
    for (const x of L) { const t = await P[x].page.evaluate(() => document.querySelector('.kp-seats').innerText); ok(NAMES.slice(0, seats).every(m => t.includes(m)), story + ', ' + x + ': everybody is there: ' + t.replace(/\n/g, ' ')); }
    let done = await P.A.count(), by = {}, most = 0, half = false;
    const show = async () => {
      const at = p => p.page.evaluate(() => { const c = [...document.querySelectorAll('.kpb .is-shown')].find(x => x.getClientRects().length), B = c && c.closest('.kpb').getBoundingClientRect(), r = c && c.getBoundingClientRect(); return c ? [c.getAttribute('data-id'), r.left >= B.left && r.right <= B.right && r.top >= B.top && r.bottom <= B.bottom] : null; });
      const ids = await P.A.page.evaluate(() => Object.keys(__cadeKeepers._current()._game.state.clues)), id = ids[ids.length >> 1]; ok(id, story + ': there are cards');
      for (const x of L) { await P[x].closeUp(); await P[x].page.evaluate(() => { document.querySelector('.kp-nav [data-tab="story"]').click(); document.querySelectorAll('.kp-toast').forEach(t => t.remove()); }); }
      await P.A.page.evaluate(x => { __cadeKeepers._current()._sess.push({ type: 'ping', what: 'look', target: { t: 'clue', id: x } }); }, id); await step(++done);
      for (const x of L.slice(1)) {
        await P[x].page.waitForSelector('.kp-toast [data-do="card"]'); eq(await at(P[x]), null, story + ', ' + x + ': shown a card, they stay where they are');
        await P[x].press('.kp-toast [data-do="card"]'); await P[x].page.waitForTimeout(900); eq(await at(P[x]), [id, true], story + ', ' + x + ': the card itself, in sight and lit up');
        await P[x].page.evaluate(() => document.querySelector('.kp-nav [data-tab="story"]').click());
      }
    };
    for (let i = 0; i < script.length;) {
      if (!half && i > script.length / 2) { half = true; await show(); }
      const e = script[i], p = P[e.by], hand = e.type === 'solve' && !by[e.pid] ? await openHand(p, e.pid) : null;
      const sort = hand && hand.kind + (hand.spec.type || '');
      if (hand && HANDS[hand.kind] && (by[sort] = (by[sort] || 0) + 1) <= 2) {
        await p.page.waitForSelector('.kpm'); await HANDS[hand.kind](p, hand.spec, hand.how);
        await p.page.waitForFunction(x => !!__cadeKeepers._current()._game.state.solved[x], e.pid).then(() => ok(true), () => ok(false, story + ': “' + hand.spec.title + '” can’t be done by hand'));
        await p.closeUp(); i++; done++; await step(done); continue;
      }
      if (hand) await p.closeUp();
      // what one of them does in a row goes off at once
      const run = []; do { const { by: _, ...body } = script[i++]; run.push(body); } while (i < script.length && script[i].by === e.by && script[i].type === 'act' && e.type === 'act' && run.length < 8);
      await p.page.evaluate(r => r.forEach(x => __cadeKeepers._current()._sess.push(x)), run); done += run.length; await step(done);
      if (i % 12 < run.length) most = Math.max(most, ...await Promise.all(L.map(x => P[x].page.evaluate(() => [...document.querySelectorAll('.kp-banner, .kp-toast')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').length))));
    }
    const S = await Promise.all(L.map(x => P[x].page.evaluate(() => { const s = __cadeKeepers._current()._game.state; return { ended: !!s.ended, all: JSON.stringify(s), goings: [...document.querySelectorAll('.kp-log .kp-m')].filter(e => /^\s*(Ann|Ben|Cleo|Dan) (goes|comes|has gone|has come in)\b/.test(e.textContent)).length, tab: !!document.querySelector('.kp-nav [data-tab="chat"]'), odd: (document.querySelector('.kp').innerText.match(/\[object|undefined|NaN|\{[a-zA-Z]/) || [''])[0] }; })));
    S.forEach((s, i) => { ok(s.ended, story + ': over for ' + L[i]); eq(s.all === S[0].all, true, story + ': ' + L[i] + ' ended where the first did'); ok(s.goings <= 3, story + ', ' + L[i] + ': the page isn’t full of comings and goings (' + s.goings + ')'); ok(s.tab, 'somewhere to read again what was said'); eq(s.odd, '', 'nothing odd on the page of ' + L[i]); });
    ok(most <= 2, story + ': never more than two notices at a time (' + most + ')');
    // the pages beside the story, once each
    for (const x of L) for (const t of ['map', 'bag', 'board', 'notes', 'chat']) { await P[x].page.evaluate(k => { const b = document.querySelector('.kp-nav [data-tab="' + k + '"]'); if (b) b.click(); }, t); await P[x].page.waitForTimeout(120); eq(await P[x].page.evaluate(() => (document.querySelector('.kp').innerText.match(/\[object|undefined|NaN|\{[a-zA-Z]/) || [''])[0]), '', x + ', ' + t + ': nothing odd'); }
    for (const x of L) eq(P[x].errors, [], story + ': no errors in the page of ' + x);
    await context.close();
  },
  async lone(browser, story) {
    const seats = require(path.join(root, 'txt/widgets/keepers/keepers-story-' + story + '.js')).players, L = ['A', 'B', 'C', 'D'].slice(0, seats), script = night(story);
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true }), p = await phone(context, 'one');
    await openLobby(p); await p.page.click('.kp-cover[data-key="' + story + '"]'); await p.page.click('.kp-story-go [data-a="go"]'); await playing(p);
    const names = await p.page.evaluate(() => { const s = __cadeKeepers._current()._game.state; return Object.keys(s.p).map(x => [s.p[x].joined, !!s.p[x].name]); });
    eq(names, L.map(() => [true, true]), story + ': one person is all of them');
    const room = () => p.page.evaluate(() => document.querySelector('.kp-top').innerText);
    const seen = [];
    for (const x of L) { if (x !== 'A') { await p.page.click('.kp-seat[data-seat="' + x + '"]'); await playing(p); await p.page.waitForFunction(y => document.querySelector('.kp-seat.is-on') && document.querySelector('.kp-seat.is-on').getAttribute('data-seat') === y, x); } seen.push(await room()); ok(!await p.page.evaluate(() => !!document.querySelector('.kp-nav [data-tab="chat"]')), story + ': nobody to write to'); }
    // the same night, one after the other, on the one phone: votes are one person's, so the story's own test has the rest
    let k = 0; for (const e of script) { if (e.type === 'accuse' || e.type === 'choose') break; k++; }
    await p.page.evaluate(r => r.forEach(({ by, ...x }) => __cadeKeepers._current()._sess.push(x, by)), script.slice(0, k));
    const s = await p.page.evaluate(() => { const g = __cadeKeepers._current()._game.state; return { solved: Object.keys(g.solved).length, ch: g.ch }; });
    ok(s.solved > 10 && s.ch >= 2, story + ': and it goes on as it does for several: ' + JSON.stringify(s));
    eq(p.errors, [], story + ': no errors when one plays them all'); await context.close();
  }
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(Object.assign({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] }, process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})); let bad = 0;
  await Promise.all(STORIES.map(async s => { for (const t of PARTS) try { await TESTS[t](browser, s); } catch (e) { bad++; console.error('FAILED ' + s + ' ' + t + ': ' + String(e && e.message || e).split('\n').slice(0, 12).join('\n')); } }));
  await browser.close(); server.close();
  if (bad) process.exitCode = 1; else console.log('keepers, several phones at once: ok, ' + n + ' checks');
})();
