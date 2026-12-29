/* Museum Traffic without a page — run with: node txt/widgets/museumtraffic/museumtraffic.test.js
 * Every room is played through the real rules: as it opens (it must not be won) and with its stored
 * arrangement (it must be won). Plus: rooms that fit together, careless arrangements of the later rooms,
 * the same day every time, the daily, one's own museum, and kept data surviving garbage and the old version. */
'use strict';
const assert = require('assert');
const G = require('./museumtraffic.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

test('at least twenty rooms, ids unique, a coach of at most eight words', () => {
  assert(G.ROOMS.length >= 20, G.ROOMS.length + ' rooms');
  const ids = new Set();
  G.ROOMS.forEach(l => { assert(!ids.has(l.id), 'twice: ' + l.id); ids.add(l.id); if (l.coach) assert(l.coach.split(' ').length <= 8, l.id + ' coach'); });
});

test('every room: two doors, pieces where they may stand, a way from door to door', () => {
  G.ROOMS.forEach(l => {
    const g = G.room(l);
    assert(g.E && g.X, l.id + ' doors');
    const a = G.startArr(l), b = G.applySol(l, l.sol);
    a.forEach((q, i) => { assert(G.KINDS[q.k], l.id + ' kind ' + q.k); assert.equal(G.fits(l, a, i, q.x, q.y, q.r), '', l.id + ' start piece ' + i); });
    b.forEach((q, i) => assert.equal(G.fits(l, b, i, q.x, q.y, q.r), '', l.id + ' solution piece ' + i));
    (l.sol || []).forEach(s => assert(!l.pieces[s[0]].fix, l.id + ' moves a fixed piece'));
    const W = G.world(l, a); assert(W.exit[g.E.y * g.W + g.E.x] < Infinity, l.id + ' no way through');
    assert(W.quiet.length >= 1, l.id + ' a heart');
  });
});

const res = {};
test('every room is won with its stored arrangement', () => {
  G.ROOMS.forEach(l => { const o = G.run(l, G.applySol(l, l.sol)); res[l.id] = o; assert(o.won, l.id + ' ' + JSON.stringify(o)); });
});

test('no room is won as it opens', () => {
  G.ROOMS.forEach(l => { const o = G.run(l, G.startArr(l)); assert(!o.won, l.id + ' won untouched'); });
});

test('careless arrangements rarely win the later rooms', () => {
  const r = K.rng('careless'); let tries = 0, wins = 0;
  G.ROOMS.slice(12).forEach(l => {
    for (let k = 0; k < 2; k++) {
      const a = G.startArr(l), g = G.room(l);
      a.forEach((q, i) => { if (q.fix) return; for (let t = 0; t < 80; t++) { const x = r.int(g.W), y = r.int(g.H), rr = G.KINDS[q.k].rot ? r.int(2) : 0; if (!G.fits(l, a, i, x, y, rr)) { q.x = x; q.y = y; q.r = rr; break; } } });
      tries++; if (G.run(l, a).won) wins++;
    }
  });
  assert(wins <= tries * 0.25, wins + ' of ' + tries + ' careless tries won');
});

test('the same day every time', () => {
  const l = G.ROOMS[6], a = G.run(l, G.applySol(l, l.sol)), b = G.run(l, G.applySol(l, l.sol));
  assert.deepStrictEqual(a, b);
});

test('the daily: the same room all day, winnable, different on other days', () => {
  const d1 = G.dailyOf(G.ROOMS, '2026-12-29'), d2 = G.dailyOf(G.ROOMS, '2026-12-29');
  assert.deepStrictEqual(d1.pieces, d2.pieces);
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const day = K.dayOf(K.dayNo('2026-12-29') + i), d = G.dailyOf(G.ROOMS, day);
    seen.add(d.base + JSON.stringify(d.pieces));
    const a = G.startArr(d); a.forEach((q, j) => assert.equal(G.fits(d, a, j, q.x, q.y, q.r), '', day + ' piece ' + j));
    assert(G.run(d, G.applySol(d, d.sol)).won, day + ' (' + d.base + ') not winnable');
  }
  assert(seen.size >= 4, 'dailies repeat');
});

test('my museum: a day pays, a bought piece joins, what no longer fits is put aside', () => {
  const my = G.cleanMy({}); assert.equal(my.coins, 15); assert.equal(my.items[0].k, 'cow');
  my.items.push({ k: 'vase', x: 2, y: 4, r: 0 }, { k: 'easel', x: 7, y: 6, r: 0 });
  const lv = G.myRoom(my), S = G.start(lv, G.startArr(lv));
  G.addPiece(S, { k: 'case', x: 4, y: 8, r: 0 });
  assert.equal(S.arr.length, 4); assert.equal(S.need.length, 4);
  while (!S.over) G.step(S);
  assert.equal(S.over, 'day'); assert(S.coins > 0, 'no coins');
  const m2 = G.cleanMy({ coins: 'x', day: -4, wing: 9, items: [{ k: 'vase', x: 2, y: 2 }, { k: 'cow', x: 99, y: 99 }, { k: 'nope' }, null], u: 5 });
  assert.equal(m2.items[0].k, 'cow'); assert.equal(m2.wing, 2); assert.equal(m2.day, 0); assert.equal(m2.coins, 0);
  const l2 = G.myRoom(m2), a2 = G.startArr(l2); a2.forEach((q, i) => assert.equal(G.fits(l2, a2, i, q.x, q.y, q.r), ''));
});

test('kept data: garbage, the old version, merging', () => {
  [null, undefined, 7, 'x', [], {}, { done: 5 }, { done: { r1: 'a' } }, { daily: { nope: 3 } }].forEach(x => { const c = G.clean(x); assert.deepStrictEqual(Object.keys(c).sort(), ['best', 'daily', 'done', 'my']); });
  // the old version kept { at, done: { 'c1-1': { m, c } }, read, daily: { day: points }, cat, ends }: its rooms are gone
  const old = G.clean({ at: 12, done: { 'c1-1': { m: 7, c: 2 } }, read: { a: 1 }, daily: { '2026-12-28': 4507 }, cat: { cow: 1 } });
  assert.deepStrictEqual(old.done, {}); assert.equal(old.daily['2026-12-28'], 999);
  const c = G.clean({ done: { r1: 3, r2: 9, zz: 2 }, best: { r1: 20, r3: 5 } });
  assert.deepStrictEqual(c.done, { r1: 3, r2: 3 }); assert.deepStrictEqual(c.best, { r1: 20 });
  const a = G.clean({ done: { r1: 1, r2: 3 }, my: { coins: 40, u: 2 } }), b = G.clean({ done: { r1: 3 }, my: { coins: 9, u: 1 } });
  const m1 = G.merge(a, b), m2 = G.merge(b, a);
  assert.deepStrictEqual(m1.done, { r1: 3, r2: 3 }); assert.deepStrictEqual(m1, m2); assert.equal(m1.my.coins, 40);
  assert.equal(G.reach({}), 2); assert.equal(G.reach({ r1: 1, r2: 1 }), 4);
  const l = G.ROOMS[2];
  assert.deepStrictEqual(G.cleanArr(l, 'junk'), G.startArr(l));
  assert.deepStrictEqual(G.cleanArr(l, [{ x: 999 }, { x: -5, y: 2 }]), G.startArr(l));
  const moved = G.applySol(l, l.sol); assert.deepStrictEqual(G.cleanArr(l, moved.map(q => ({ x: q.x, y: q.y, r: q.r }))), moved);
});

test('stars: hard but fair', () => {
  const three = G.ROOMS.filter(l => res[l.id].stars === 3).length;
  assert(three >= G.ROOMS.length * 0.6, 'the stored arrangements reach three stars in only ' + three);
});

console.log(n + ' right');
