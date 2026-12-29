/* Floodplain without a page — run with: node txt/widgets/floodplain/floodplain.test.js
 * The rain (whole numbers, the same every time), the shovel, the 45 valleys played (each made again from its recipe,
 * its stored solution played through the real rules, doing nothing fails, a careless player fails), the sluices,
 * the daily valley, and what is kept (broken data, data of the older version, two devices meeting). */
'use strict';
const assert = require('assert');
const G = require('./floodplain.js');
const VAL = require('./floodplain-valleys.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const byId = id => VAL.list.find(R => R.id === id);
const level = id => { const R = byId(id); return G.unpack(R, R.P); };
const plays = {};
const win = (L, plan) => G.judge(L, G.run(L, plan)).win;

test('a shovelful moves earth: what is dug is piled; it may not touch the edge, a house, rock, or land too close', () => {
  const L = level('v1-1'), m = L.sol.moves[0], a = G.ground(L, []), b = G.ground(L, [m]);
  let sa = 0, sb = 0; for (let i = 0; i < G.N; i++) { sa += a.g[i]; sb += b.g[i]; }
  assert(sa === sb || L.mat[G.ix(m[0], m[1])] !== G.ROCK, 'earth kept');
  assert(b.g[G.ix(m[0], m[1])] < a.g[G.ix(m[0], m[1])] && b.g[G.ix(m[2], m[3])] > a.g[G.ix(m[2], m[3])]);
  assert.equal(G.shovelNo(L, a.g, a.mat, [0, 5, 10, 5]), 'edge');
  assert.equal(G.shovelNo(L, a.g, a.mat, [m[0], m[1], m[0] + 1, m[1] + 1]), 'near');
  const h = L.objs.find(o => o.t === 'house').c[0];
  assert.equal(G.shovelNo(L, a.g, a.mat, [h % G.W, (h / G.W) | 0, 5, 5]), 'lock');
});

test('the rain is whole numbers: the same twice, never below zero', () => {
  const L = level('v2-2'), A = G.run(L, L.sol), B = G.run(L, L.sol);
  assert.deepStrictEqual(Array.from(A.w), Array.from(B.w)); assert.deepStrictEqual(Array.from(A.mx), Array.from(B.mx));
  for (let i = 0; i < G.N; i++) assert(A.w[i] >= 0 && Number.isInteger(A.w[i]));
});

test('45 valleys in order, all of the builder, no story choices; the first five quick (one or two shovelfuls), new things by level 13', () => {
  assert.equal(G.ORDER.length, 45); assert.equal(new Set(G.ORDER).size, 45);
  G.ORDER.forEach(id => { const R = byId(id); assert(R, id); assert(!R.ch, id + ' is a choice'); assert(R.name && R.name.length < 20); });
  assert.deepStrictEqual(G.ORDER.slice(0, 5).map(id => byId(id).P.par), [1, 1, 2, 2, 3].map((p, i) => Math.min(p, byId(G.ORDER[i]).P.par)));
  assert(G.ORDER.slice(0, 4).every(id => byId(id).P.par <= 2), 'first four: one or two shovelfuls');
  const first = kind => G.ORDER.findIndex(id => { const L = level(id); return kind(L); });
  const at = { sluice: first(L => L.gates.length > 0), wheel: first(L => L.objs.some(o => o.t === 'mill')), road: first(L => L.objs.some(o => o.t === 'road')), crack: first(L => L.objs.some(o => o.t === 'crack')), tide: first(L => !!L.sea), pond: first(L => L.objs.some(o => o.t === 'pond')) };
  Object.keys(at).forEach(k => assert(at[k] >= 0 && at[k] < 13, k + ' first at ' + (at[k] + 1)));
  console.log('     first: ' + Object.keys(at).map(k => k + ' ' + (at[k] + 1)).join(', ') + '; par: ' + G.ORDER.map(id => byId(id).P.par).join(''));
});

test('every valley can be won: its stored solution, shovelful by shovelful through the real rules; doing nothing fails', () => {
  G.ORDER.forEach(id => {
    const L = level(id), moves = [];
    L.sol.moves.forEach(m => { const now = G.ground(L, moves); assert.equal(G.shovelNo(L, now.g, now.mat, m), '', id + ' move ' + m); moves.push(m); });
    const j = G.judge(L, G.run(L, L.sol));
    assert(j.win, id + ' solution wins');
    assert(!win(L, { moves: [], open: L.gates.map(() => null) }), id + ' nothing done fails');
    assert(L.sol.moves.length <= G.allowed(L, 2), id + ' even hard allows the solution');
    plays[id] = G.stars(j, L.sol.moves.length, L);
    assert.equal(j.damp, G.WETFEET.has(id), id + ': the list of valleys where feet get wet anyway');
  });
  assert(Object.values(plays).every(s => s === 3), 'three stars can be had in every valley');
});

test('a careless player does not win: random shovelfuls (as many as allowed) lose every valley from 6 on', () => {
  const r = G.rnd('careless');
  G.ORDER.slice(5).forEach(id => {
    const L = level(id);
    for (let t = 0; t < 3; t++) {
      const mv = []; let g = G.ground(L, []), tries = 0;
      while (mv.length < G.allowed(L, 0) && tries++ < 300) { const m = [1 + r.int(38), 1 + r.int(50), 1 + r.int(38), 1 + r.int(50)]; if (G.shovelNo(L, g.g, g.mat, m)) continue; mv.push(m); g = G.ground(L, mv); }
      assert(!win(L, { moves: mv, open: L.sol.open }), id + ' won by chance');
    }
  });
});

test('a sluice: never opened fails, opened before the rain fails, opened in its window wins', () => {
  const ids = G.ORDER.filter(id => level(id).gates.length);
  assert(ids.length >= 3, 'sluice valleys: ' + ids.length);
  ids.forEach(id => {
    const L = level(id), w = L.window, moves = L.sol.moves;
    assert(w && w[1] - w[0] >= 50, id + ' window ' + w);
    assert(!win(L, { moves, open: L.gates.map(() => null) }), id + ' never opened');
    assert(!win(L, { moves, open: L.gates.map(() => 0) }), id + ' opened at once');
    assert(win(L, { moves, open: L.gates.map(() => Math.round((w[0] + w[1]) / 2)) }), id + ' opened in the middle of its window');
  });
});

test('stars: saved, no wet feet, no more shovelfuls than needed; shovelfuls allowed by difficulty', () => {
  const L = level('v1-3');
  assert.equal(G.stars({ win: false, damp: false }, 1, L), 0);
  assert.equal(G.stars({ win: true, damp: true }, L.par + 1, L), 1);
  assert.equal(G.stars({ win: true, damp: false }, L.par, L), 3);
  assert.equal(G.allowed(L, 0), L.shovels + 1); assert.equal(G.allowed(L, 1), L.shovels); assert.equal(G.allowed(L, 2), L.par);
  assert.equal(G.opened({ v: {} }), 1); assert.equal(G.opened({ v: { 'v1-1': 2 } }), 2); assert.equal(G.opened({ v: { 'v1-3': 1 } }), 4);
});

test('the daily valley: made for the day, the same every time, proved (nothing fails, its solution wins)', () => {
  const day = '2027-01-01', a = G.daily(VAL.list, day);
  assert(a && a.L, 'made');
  const L = G.unpack(a.R, a.L.pack);
  assert(win(L, L.sol), 'solution wins after keeping and unpacking');
  assert(!win(L, { moves: [], open: L.gates.map(() => null) }), 'nothing done fails');
  assert(L.par >= 3 && L.par <= 5);
  assert.deepStrictEqual(a.L.sol, G.daily(VAL.list, day).L.sol, 'the same on every device');
});

test('kept data: broken data and data of the older version become a sound state; two devices meet the same either way', () => {
  [null, 5, 'x', [], { v: 7 }, { v: { 'v1-1': 'x', 'v9-9': 3 }, u: null, d: { 'not a day': 2 } }].forEach(x => assert.deepStrictEqual(G.clean(x), { v: {}, u: {}, d: {} }));
  const old = { v: { 'v1-1': 3, 'v1-5': 2, 'v1-8': 1, 'v2-2': 9 }, u: { 'v1-1': 1, 'v1-5': 2 }, f: { c1: 'a' }, s: ['start', 'r1'], d: { '2026-12-28': 2 }, at: 12 };
  const c = G.clean(old);
  assert.deepStrictEqual(c, { v: { 'v1-1': 3, 'v2-2': 3 }, u: { 'v1-1': 1 }, d: { '2026-12-28': 2 } }, 'valleys no longer played fall away, the stars of the others stay');
  const a = { v: { 'v1-1': 1, 'v1-2': 3 }, u: { 'v1-1': 2 }, d: { '2026-12-28': 1 } }, b = { v: { 'v1-1': 3 }, u: { 'v1-1': 1, 'v1-2': 1 }, d: { '2026-12-28': 0, '2026-12-29': 2 } };
  assert.deepStrictEqual(G.merge(a, b), G.merge(b, a));
  assert.deepStrictEqual(G.merge(a, b), { v: { 'v1-1': 3, 'v1-2': 3 }, u: { 'v1-1': 1, 'v1-2': 1 }, d: { '2026-12-28': 1, '2026-12-29': 2 } });
});

console.log(n + ' right');
