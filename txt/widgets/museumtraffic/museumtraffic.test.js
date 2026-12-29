/* Museum Traffic without a page — run with: node txt/widgets/museumtraffic/museumtraffic.test.js
 * Every exhibition is played through the real rules twice: as it opens (it must fail) and with its stored
 * arrangement (it must win). Plus: the plans themselves, the story and catalog references, the day being the
 * same every time, share codes, dailies, and what is kept surviving garbage. */
'use strict';
const assert = require('assert');
const G = require('./museumtraffic.js');
const LV = require('./museumtraffic-levels.js');
const ST = require('./museumtraffic-story.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const t0 = Date.now();

test('seven chapters, at least fifty exhibitions, each in its chapter', () => {
  assert.equal(LV.chapters.length, 7);
  assert(LV.levels.length >= 50, LV.levels.length + ' exhibitions');
  const ids = new Set();
  LV.levels.forEach(l => { assert(!ids.has(l.id), 'twice: ' + l.id); ids.add(l.id); assert(LV.chapters.some(c => c.n === l.ch), l.id); assert(l.name && l.goals.length, l.id); });
  LV.chapters.forEach(c => assert(LV.levels.filter(l => l.ch === c.n).length >= 6, 'chapter ' + c.n));
});

test('every plan: doors, a way through, pieces where they may stand', () => {
  LV.levels.concat(LV.free.map((f, i) => Object.assign({ id: 'free' + i, pieces: [] }, f))).forEach(l => {
    const g = G.grid(l);
    assert(g.ins.length && g.outs.length, l.id + ' doors');
    const a = G.startArr(l);
    assert(G.through(l, a), l.id + ' way through');
    a.forEach((q, i) => { assert(G.KINDS[q.k], l.id + ' kind ' + q.k); if (q.x >= 0) assert.equal(G.fits(l, a, i, q.x, q.y, q.r), '', l.id + ' ' + q.id); });
    assert(g.W * g.H <= 16 * 16, l.id + ' size');
  });
});

let wins = 0, fails = 0;
test('every exhibition: the opening arrangement fails, the stored one wins', () => {
  LV.levels.forEach(l => {
    assert(Array.isArray(l.sol), l.id + ' has a stored arrangement');
    const s = G.runDay(l, G.startArr(l), {}).j;
    assert(!s.won, l.id + ' is already won as it opens');
    fails++;
    const arr = G.applySol(l, l.sol);
    arr.forEach((q, i) => { if (q.x >= 0) assert.equal(G.fits(l, arr, i, q.x, q.y, q.r), '', l.id + ' stored ' + q.id); });
    l.sol.forEach(m => assert(!l.pieces.find(p => p.id === m[0]).fixed, l.id + ' moves a fixed piece'));
    const w = G.runDay(l, arr, {}).j;
    assert(w.won, l.id + ' stored arrangement: ' + w.goals.filter(x => !x.ok).map(x => x.label + ' ' + x.value).join(', '));
    assert.equal(G.changes(l, arr) <= l.par, true, l.id + ' par');
    wins++;
  });
  console.log('     ' + fails + ' fail as they open, ' + wins + ' won with the stored arrangement');
});

test('the same arrangement gives the same day', () => {
  ['c1-1', 'c3-4', 'c6-4'].forEach(id => {
    const l = LV.levels.find(x => x.id === id), a = G.runDay(l, G.applySol(l, l.sol), {}), b = G.runDay(l, G.applySol(l, l.sol), {});
    assert.equal(a.S.tick, b.S.tick); assert.equal(a.S.m.crowd, b.S.m.crowd); assert.equal(a.S.m.look, b.S.m.look);
    assert.deepEqual(Array.from(a.S.heat), Array.from(b.S.heat));
  });
});

test('difficulty changes the day', () => {
  const l = LV.levels[0], arr = G.applySol(l, l.sol);
  const r = G.runDay(l, arr, { diff: 'relaxed' }).j, h = G.runDay(l, arr, { diff: 'hard' }).j;
  assert(r.goals[0].label !== h.goals[0].label);
  assert(G.arrivals(l, 'hard').length > G.arrivals(l, 'normal').length);
});

test('story, catalog and goals point at things that exist', () => {
  LV.levels.forEach(l => {
    if (l.intro) assert(ST.beats[l.intro], l.id + ' intro');
    if (l.outro) assert(ST.beats[l.outro], l.id + ' outro');
    l.goals.forEach(gl => { if (gl.p) assert(l.pieces.some(p => p.id === gl.p), l.id + ' goal ' + gl.p); });
    ['prize', 'tuesdayPiece'].forEach(k => { if (l[k]) assert(l.pieces.some(p => p.id === l[k]), l.id + ' ' + k); });
    if (l.goals.some(x => x.t === 'tuesday')) assert(l.visitors.tuesday && l.tuesdayPiece, l.id + ' tuesday');
    if (l.goals.some(x => x.t === 'thief')) assert(l.visitors.thief && l.prize, l.id + ' thief');
    if (l.goals.some(x => x.t === 'cafe')) assert(G.grid(l).cafe.length, l.id + ' café');
    l.pieces.forEach(p => { if (G.KINDS[p.k].cat !== 'fur') assert(ST.captions[p.id], 'no caption for ' + p.id); });
  });
  ST.order.forEach(id => assert(ST.beats[id], 'order ' + id));
  Object.keys(ST.beats).forEach(id => { const b = ST.beats[id]; assert(b.title && b.cards.length, id); b.cards.forEach(c => { assert(c.text.split(/\s+/).length <= 60, id + ': a card over 60 words'); if (c.who) assert(ST.people[c.who], id + ' who ' + c.who); }); });
  ['end-name', 'end-loan', 'end-tuesday'].forEach(id => assert(ST.beats[id], id));
  Object.keys(ST.guest).forEach(k => assert(ST.guest[k].length));
  const words = Object.values(ST.beats).reduce((s, b) => s + b.cards.reduce((t, c) => t + c.text.split(/\s+/).length, 0), 0);
  console.log('     ' + Object.keys(ST.beats).length + ' story beats, ' + words + ' words; ' + Object.keys(ST.captions).length + ' catalog captions');
});

test('share codes go there and back; nonsense is refused', () => {
  const l = LV.levels[6], arr = G.applySol(l, l.sol), code = G.encode(2, arr), d = G.decode(code);
  assert.equal(d.plan, 2);
  assert.deepEqual(d.arr.map(q => [q.k, q.x, q.y, q.r]), arr.filter(q => q.x >= 0).map(q => [q.k, q.x, q.y, q.r]));
  ['', 'MT1.', 'MT1.$$', 'hello', 'MT1.AAA', null, 42].forEach(c => assert.equal(G.decode(c), null, String(c)));
});

test('the daily is the same all day and starts somewhere that fits', () => {
  ['2026-12-29', '2027-01-01', '2027-03-15'].forEach(day => {
    const a = G.dailyOf(LV.levels, day), b = G.dailyOf(LV.levels, day);
    assert.deepEqual(a, b);
    const arr = G.startArr(a);
    arr.forEach((q, i) => { if (q.x >= 0) assert.equal(G.fits(a, arr, i, q.x, q.y, q.r), '', day + ' ' + q.id); });
    assert(G.score(G.runDay(a, arr, {}).S) >= 0);
  });
  assert.notDeepEqual(G.dailyOf(LV.levels, '2027-01-01').visitors, G.dailyOf(LV.levels, '2027-01-02').visitors);
});

test('kept data: garbage becomes something safe, two devices merge', () => {
  [{}, { at: 'x', done: 5 }, { done: { 'c1-1': { m: 99, c: -4 }, '<b>': { m: 1 } }, read: [1, 2], daily: { nope: 3, '2026-12-29': 1e12 }, cat: null, ends: { name: 1, 'BAD!': 1 } }, JSON.parse('{"__proto__":{"x":1},"at":3}')].forEach(raw => {
    const c = G.clean(raw);
    assert(c.at >= 1 && c.at <= 999);
    Object.values(c.done).forEach(d => assert(d.m >= 0 && d.m <= 7 && d.c >= 0));
    assert.equal(JSON.stringify(G.clean(c)), JSON.stringify(c));
  });
  const a = G.clean({ at: 3, done: { 'c1-1': { m: 1, c: 2 } }, daily: { '2026-12-29': 50 } }), b = G.clean({ at: 5, done: { 'c1-1': { m: 2, c: 1 }, 'c1-2': { m: 4, c: 3 } }, daily: { '2026-12-29': 80 } });
  const m = G.merge(a, b);
  assert.equal(m.at, 5); assert.deepEqual(m.done['c1-1'], { m: 3, c: 1 }); assert.equal(m.daily['2026-12-29'], 80); assert(m.done['c1-2']);
  assert(JSON.stringify(G.clean({ done: Object.fromEntries(LV.levels.map(l => [l.id, { m: 7, c: 9 }])), read: Object.fromEntries(Object.keys(ST.beats).map(k => [k, 1])), cat: Object.fromEntries(Object.keys(ST.captions).map(k => [k, 1])) })).length < 190000);
});

test('a kept arrangement that no longer fits goes back to the start', () => {
  const l = LV.levels[0], s = G.startArr(l);
  assert.deepEqual(G.cleanArr(l, null), s);
  assert.deepEqual(G.cleanArr(l, [{ id: 'x' }]), s);
  const bad = s.map(q => Object.assign({}, q, { x: 0, y: 0 }));
  const c = G.cleanArr(l, bad);
  c.forEach((q, i) => { if (q.x >= 0) assert.equal(G.fits(l, c, i, q.x, q.y, q.r), ''); });
  const sol = G.applySol(l, l.sol);
  assert.deepEqual(G.cleanArr(l, JSON.parse(JSON.stringify(sol))), sol);
});

test('a crowd of 120 runs a day quickly', () => {
  const l = Object.assign({}, LV.free[2], { id: 'big', pieces: [] });
  l.visitors = Object.assign({}, l.visitors, { n: 120 });
  const t = Date.now(), r = G.runDay(l, [], {});
  assert(r.S.m.came >= 100, 'came ' + r.S.m.came);
  const ms = Date.now() - t;
  console.log('     120 visitors: ' + r.S.tick + ' steps in ' + ms + ' ms (' + (ms / r.S.tick).toFixed(2) + ' ms a step)');
  assert(ms / r.S.tick < 6);
});

console.log(n + ' right (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
