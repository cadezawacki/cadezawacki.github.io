// The Night Grid: the rules, every night won by the robot through the real rules, careless play losing, kept data.
// node txt/widgets/nightgrid/nightgrid.test.js
'use strict';
const assert = require('assert');
const G = require('./nightgrid.js');
const K = require('../../core/widget-kit.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const run = (S, sec, each) => { const end = S.t + sec; while (!S.over && S.t < end - 1e-9) { if (each) each(S); G.step(S); } return S; };
const careless = spec => { const S = G.newNight(spec, {}); Object.keys(S.units).forEach(id => G.act(S, { k: 'tap', u: id })); if (S.batt) G.act(S, { k: 'hold', on: true }); return run(S, 999); };
const flat = (v, o) => Object.assign({ n: 0, name: 'test', len: 40, dem: [[0, v], [40, v]], plants: ['coal', 'gas', 'dam', 'batt'], coins: 50, lake: 10, ev: [] }, o || {});

// ---------------------------------------------------------------- rules
test('thirty nights, the first five short, none over a minute and a quarter', () => {
  assert.strictEqual(G.COUNT, 30);
  G.LEVELS.slice(0, 5).forEach(l => assert.ok(l.len <= 32, l.name + ' ' + l.len));
  G.LEVELS.forEach(l => assert.ok(l.len >= 20 && l.len <= 75, l.name));
});

test('coal needs ten seconds before it gives anything, then it is strong', () => {
  const S = G.newNight(flat(2), {});
  G.act(S, { k: 'tap', u: 'coal' });
  run(S, 9.5); assert.strictEqual(S.units.coal.p, 0);
  run(S, 2.5); assert.strictEqual(S.units.coal.st, 'on'); assert.ok(S.units.coal.p > 39);
});

test('gas is quick and costs coins; the dam is instant and drains its lake', () => {
  const S = G.newNight(flat(3), {});
  G.act(S, { k: 'tap', u: 'gas' }); run(S, 2.6);
  assert.ok(S.units.gas.p > 19); assert.ok(S.coins < 48, 'coins ' + S.coins);
  const T = G.newNight(flat(20, { lake: 3 }), {});
  G.act(T, { k: 'tap', u: 'dam' }); run(T, 0.4); assert.ok(T.units.dam.p > 20);
  run(T, 3); assert.strictEqual(T.units.dam.st, 'off'); assert.ok(T.lake <= 0.001);
  assert.ok(!G.act(T, { k: 'tap', u: 'dam' }), 'an empty lake will not start');
});

test('the battery pours out while held and fills from what is too much', () => {
  const S = G.newNight(flat(52, { start: { coal: 1 }, batt0: 0.5 }), {});
  run(S, 1); assert.ok(S.strain > 0, 'short without it');
  G.act(S, { k: 'hold', on: true }); const e0 = S.batt.e; run(S, 1);
  assert.ok(S.batt.e < e0 - 20 && S.S >= S.D && S.strain < 0.2, 'it covers the gap');
  G.act(S, { k: 'hold', on: false }); const e1 = S.batt.e; run(S, 0.5); assert.strictEqual(S.batt.e, e1, 'let go, it keeps the rest');
  const T = G.newNight(flat(25, { start: { coal: 1 }, batt0: 0.2 }), {}); const f0 = T.batt.e; run(T, 2);
  assert.ok(T.batt.e > f0 + 20, 'charged from coal ' + f0 + ' → ' + T.batt.e);
});

test('short of power, districts go dark one by one; with room to spare they come back', () => {
  const S = G.newNight(flat(60, { start: { coal: 1 } }), {});
  run(S, 3); const dark = S.dist.filter(d => !d.lit).length;
  assert.ok(dark >= 1 && dark < 6, dark + ' dark');
  G.act(S, { k: 'tap', u: 'gas' }); run(S, 8);
  assert.ok(S.dist.every(d => d.lit), 'all lit again');
});

test('far too much burns coins, a steady line earns them', () => {
  const S = G.newNight(flat(10, { start: { coal: 1 }, plants: ['coal'] }), {}); run(S, 5);
  assert.ok(S.waste > 2 && S.wasting > 0);
  const T = G.newNight(flat(38, { start: { coal: 1 }, plants: ['coal'] }), {}); run(T, 9);
  assert.ok(T.combo >= 2 && T.bonus >= 3, 'combo ' + T.combo);
});

test('lightning trips a plant: a tap in time resets it, too late and the coal is cold', () => {
  const spec = flat(36, { start: { coal: 1 }, ev: [{ t: 5, k: 'bolt', u: 'coal' }] });
  const S = G.newNight(spec, {}); run(S, 3.6);
  assert.ok(S.ev[0].aim === 'coal', 'warned before');
  run(S, 1.5); assert.strictEqual(S.units.coal.st, 'trip');
  G.act(S, { k: 'tap', u: 'coal' }); assert.strictEqual(S.units.coal.st, 'on');
  const T = G.newNight(spec, {}); run(T, 9);
  assert.strictEqual(T.units.coal.st, 'off');
});

test('a fallen line darkens its district until the ends are joined', () => {
  const S = G.newNight(flat(30, { start: { coal: 1 }, ev: [{ t: 2, k: 'line', d: 3 }] }), {});
  run(S, 5); assert.ok(S.dist[3].broken && !S.dist[3].lit);
  G.act(S, { k: 'fix', d: 3 }); run(S, 1.5); assert.ok(S.dist[3].lit);
});

test('black start: nothing but the diesel starts in the dark', () => {
  const S = G.newNight(G.LEVELS.find(l => l.name === 'Black start'), {});
  assert.ok(S.dist.every(d => !d.lit));
  assert.ok(!G.act(S, { k: 'tap', u: 'coal' }));
  assert.ok(G.act(S, { k: 'tap', u: 'diesel' })); run(S, 0.5);
  assert.ok(G.act(S, { k: 'tap', u: 'coal' }));
});

test('out of coins, the gas stops', () => {
  const S = G.newNight(flat(20, { coins: 3, plants: ['gas'] }), {});
  G.act(S, { k: 'tap', u: 'gas' }); run(S, 5);
  assert.strictEqual(S.units.gas.st, 'off'); assert.strictEqual(S.coins, 0);
});

test('the same touches make the same night', () => {
  const a = G.autoplay(G.LEVELS[16], {}), b = G.autoplay(G.LEVELS[16], {});
  assert.strictEqual(a.served, b.served); assert.strictEqual(a.coins, b.coins);
});

// ---------------------------------------------------------------- every night
const won = G.LEVELS.map(l => G.autoplay(l, {}));
test('every night is won by the robot through the real rules', () => {
  won.forEach((S, i) => assert.ok(S.over === 'dawn' && G.stars(S, G.gold(G.LEVELS[i])) >= 1, G.LEVELS[i].name + ' ' + S.over + ' ' + G.lit(S)));
});
test('the gold coins for a third star are four fifths of what the robot keeps; it gets three stars on most nights', () => {
  won.forEach((S, i) => assert.strictEqual(G.GOLDS[i], G.goldOf(S), G.LEVELS[i].name));
  assert.ok(won.filter((S, i) => G.stars(S, G.GOLDS[i]) === 3).length >= 24, won.filter((S, i) => G.stars(S, G.GOLDS[i]) === 3).length + ' of 30');
});
test('doing nothing loses every night', () => {
  G.LEVELS.forEach(l => { const S = run(G.newNight(l, {}), 999); assert.strictEqual(S.over, 'dark', l.name); });
});
test('switching everything on and walking away loses from night 11 on', () => {
  G.LEVELS.slice(10).forEach(l => { const S = careless(l); assert.strictEqual(G.stars(S, G.gold(l)), 0, l.name + ' ' + G.lit(S).toFixed(3)); });
});
test('a late night ends quickly when it can no longer be saved', () => {
  const S = run(G.newNight(G.LEVELS[25], {}), 999);
  assert.ok(S.t < 25, 'over at ' + S.t);
});

// ---------------------------------------------------------------- the endless storm and the daily
test('the endless storm grows, and its improvements count', () => {
  assert.ok(G.endless('s', 8).dem.reduce((m, k) => Math.max(m, k[1]), 0) > G.endless('s', 0).dem.reduce((m, k) => Math.max(m, k[1]), 0) + 30);
  const ups = { batt: 1, gas2: 1, boiler: 1, lake: 1 }, S = G.newNight(G.endless('s', 3, ups), { ups });
  assert.ok(S.units.gas2 && S.batt.cap > 150 && S.lakeCap > 15 && G.warmOf(S, 'coal') < 8);
  const plain = G.autoplay(G.endless('s', 9, {}), {}), strong = G.autoplay(G.endless('s', 9, ups), { ups });
  assert.ok(G.lit(strong) > G.lit(plain), G.lit(plain) + ' < ' + G.lit(strong));
});
test('sixty dailies in a row: each the same for everybody, each won by the robot', () => {
  assert.deepStrictEqual(G.daily('2027-01-05'), G.daily('2027-01-05'));
  for (let i = 0; i < 60; i++) { const d = K.dayOf(K.dayNo('2027-01-01') + i), S = G.autoplay(G.daily(d), {}); assert.ok(G.stars(S, 0) >= 1, d + ' ' + G.lit(S)); }
});

// ---------------------------------------------------------------- kept data
test('nothing, rubbish and broken data make a sound state', () => {
  [undefined, null, 7, 'x', [], {}, { at: 'x', st: 5, d: [1] }, { at: 1e9, st: { 1: 'a', 2: 9, '-3': 2 } }].forEach(raw => {
    const o = G.clean(raw);
    assert.ok(o.at >= 1 && o.at <= G.COUNT && typeof o.st === 'object' && typeof o.d === 'object' && o.v === 2);
    Object.keys(o.st).forEach(k => assert.ok(o.st[k] >= 1 && o.st[k] <= 3));
  });
});
test('the old forty nights: stars of nights that remain stay, the rest falls away', () => {
  const old = { at: 17, st: { 1: 3, 2: 2, 12: 1, 35: 3 }, best: { 1: 80000 }, town: { up: { batt2: 1 }, fund: 4000 }, seen: { a: 1 }, end: 'lamp', ex: 4, eb: 7, d: { '2026-12-28': [2, 50000] } };
  const o = G.clean(old);
  assert.deepStrictEqual(o.st, { 1: 3, 2: 2, 12: 1 });
  assert.strictEqual(o.at, 17); assert.deepStrictEqual(o.best, {}); assert.strictEqual(o.eb, 0); assert.deepStrictEqual(o.d, {});
  assert.ok(!o.town && !o.seen);
  assert.deepStrictEqual(G.clean(JSON.parse(JSON.stringify(o))), o);
});
test('two devices merge to the better of both, the same either way', () => {
  const a = G.clean({ v: 2, at: 5, st: { 1: 3, 2: 1 }, best: { 1: 20 }, eb: 3, d: { '2027-01-01': [2, 30] } });
  const b = G.clean({ v: 2, at: 8, st: { 2: 3, 7: 2 }, best: { 1: 25 }, eb: 1, d: { '2027-01-01': [2, 40] } });
  const m = G.merge(a, b);
  assert.deepStrictEqual(m, G.merge(b, a));
  assert.strictEqual(m.at, 8); assert.deepStrictEqual(m.st, { 1: 3, 2: 3, 7: 2 }); assert.strictEqual(m.best[1], 25); assert.strictEqual(m.eb, 3); assert.deepStrictEqual(m.d['2027-01-01'], [2, 40]);
});

console.log(n + ' right');
