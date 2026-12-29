// The Night Grid: rules, every night with a careful operator, the story's references, kept data.
// node txt/widgets/nightgrid/nightgrid.test.js
'use strict';
const assert = require('assert');
const G = require('./nightgrid.js');
const ST = require('./nightgrid-story.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const fresh = () => ({ up: {}, flags: {}, fund: 20000, ax: {} });
const sample = ST.nights[0];

// ---------------------------------------------------------------- rules
test('a night runs from 17:00 to 07:00 in one-minute steps', () => {
  assert.strictEqual(G.LEN, 840);
  assert.strictEqual(G.clockOf(0), '17:00');
  assert.strictEqual(G.clockOf(G.LEN), '07:00');
  const S = G.newNight(sample, { town: fresh() });
  let k = 0; while (!S.over) { G.step(S); k++; }
  assert.strictEqual(k, G.LEN);
  assert.ok(S.result && typeof S.result.ok === 'boolean');
});

test('demand has an evening peak and a night trough', () => {
  const S = G.newNight(sample, { town: fresh() });
  const at = h => G.trueTotal(S, G.H(h < 17 ? h + 24 : h));
  assert.ok(at(18.5) > at(3) * 1.3, 'evening ' + at(18.5) + ' vs night ' + at(3));
  assert.ok(at(6.5) > at(3), 'the morning rises again');
});

test('the forecast band holds the truth and narrows as the hour comes near', () => {
  const S = G.newNight(sample, { town: fresh() });
  const t = G.H(19), far = G.forecast(S, t, 0), near = G.forecast(S, t, t - 10), truth = G.trueTotal(S, t);
  assert.ok(far.hi - far.lo > near.hi - near.lo, 'narrows');
  assert.ok(truth >= far.lo - 0.01 && truth <= far.hi + 0.01, 'truth inside');
});

test('the same night with the same orders comes out the same', () => {
  const a = G.autoplay(ST.nights[7], { town: fresh() }), b = G.autoplay(ST.nights[7], { town: fresh() });
  assert.deepStrictEqual(a.result, b.result);
});

test('a saved order log replays to the very same night', () => {
  const live = G.autoplay(ST.nights[12], { town: fresh() });
  const again = G.replay(ST.nights[12], { town: fresh() }, live.log);
  assert.deepStrictEqual(again.result, live.result);
  const half = G.replay(ST.nights[12], { town: fresh() }, live.log, 400);
  assert.strictEqual(half.t, 400);
  assert.ok(!half.over);
});

test('losing a big unit drops the frequency and relays shed districts', () => {
  const S = G.newNight(ST.nights[4], { town: fresh() });
  G.order(S, { k: 'plan', u: 'coal', bars: [[0, G.LEN]] });
  while (S.t < G.H(18.5)) G.step(S);
  const before = Object.keys(S.dist).filter(k => S.dist[k].on).length;
  S.units.coal.p = 0; S.units.coal.st = 'off'; S.units.coal.tripped = true; S.units.coal.bars = [];
  let low = 60; for (let i = 0; i < 6; i++) { G.step(S); low = Math.min(low, S.f); }
  const after = Object.keys(S.dist).filter(k => S.dist[k].on).length;
  assert.ok(low < 59.9 || after < before, 'frequency ' + low + ', districts ' + before + '→' + after);
});

test('coal cannot come on before it is warm; gas comes in minutes', () => {
  const S = G.newNight(sample, { town: fresh() });
  G.order(S, { k: 'plan', u: 'coal', bars: [[0, G.LEN]] });
  G.order(S, { k: 'plan', u: 'gasA', bars: [[0, G.LEN]] });
  for (let i = 0; i < 30; i++) G.step(S);
  assert.notStrictEqual(S.units.coal.st, 'on');
  assert.strictEqual(S.units.gasA.st, 'on');
});

test('broken orders are refused without harm', () => {
  const S = G.newNight(sample, { town: fresh() });
  [null, 3, 'x', {}, { k: 'plan' }, { k: 'plan', u: 'nope', bars: [] }, { k: 'plan', u: 'gasA', bars: 'x' }, { k: 'switch', d: 'nowhere' },
    { k: 'tie', id: 'ZZ' }, { k: 'crew', line: 'Q' }, { k: 'floor', v: 'deep' }, { k: 'batt', mode: 'explode' }, { k: 'shed', order: [1, 2] }]
    .forEach(o => { try { G.order(S, o); } catch (e) { assert.fail('order threw on ' + JSON.stringify(o) + ': ' + e.message); } });
  while (!S.over) G.step(S);
  assert.ok(S.result);
});

// ------------------------------------------------- every night of the story
// The careful operator plays the forty nights in order through the real rules, the town changing as it goes:
// the fund pays upgrades in a fixed order, talks take their first answer.
const town = fresh(), robotRes = {};
for (const def of ST.nights) {
  test('night ' + def.id + ' "' + def.title + '" is carried on Normal; doing nothing loses it', () => {
    const S = G.autoplay(def, { town, diff: 'normal' }), r = S.result;
    robotRes[def.id] = r;
    assert.ok(r.ok, 'the operator lost night ' + def.id + ': ' + r.fail + ' share ' + r.share.toFixed(3));
    assert.ok(!S.critMax || S.critMax <= (def.backup || G.DIFF.normal.backup), 'hospital or water dark too long');
    const Z = G.autoplay(def, { town, diff: 'normal' }, true);
    assert.ok(!Z.result.ok, 'doing nothing survived night ' + def.id);
    town.fund += 3000 + Math.max(-8000, Math.round((r.budget - r.cost) * 0.4));
    (def.gives || []).forEach(f => { town.flags[f] = 1; });
    if (def.talk) { const a = def.talk.a[0]; Object.keys(a.fx || {}).forEach(k => { if (G.AXES.includes(k)) town.ax[k] = (town.ax[k] || 0) + a.fx[k]; else if (k === 'fund') town.fund += a.fx[k]; else town.flags[k] = a.fx[k]; }); }
    const nx = G.ROBOT_BUYS.find(id => !town.up[id]); if (nx && town.fund >= G.UPG[nx].price) { town.fund -= G.UPG[nx].price; town.up[nx] = 1; }
  });
}

test('the careful operator earns at least two stars on most nights', () => {
  const two = Object.keys(robotRes).filter(k => robotRes[k].stars >= 2).length;
  assert.ok(two >= 25, two + ' nights with two stars or more');
});

test('Relaxed is kinder than Hard', () => {
  let relaxed = 0, hard = 0;
  [2, 9, 13, 26, 35].forEach(id => { const d = ST.nights[id - 1];
    relaxed += G.autoplay(d, { town: fresh(), diff: 'relaxed' }).result.share;
    hard += G.autoplay(d, { town: fresh(), diff: 'hard' }).result.share; });
  assert.ok(relaxed < hard, relaxed + ' < ' + hard);
});

// ------------------------------------------------- made nights
test('endless nights can all be carried, and doing nothing loses them', () => {
  for (let i = 1; i <= 12; i++) {
    const d = G.endless(i);
    assert.ok(G.autoplay(d, { town: G.DAILY_TOWN }).result.ok, 'endless ' + i);
    assert.ok(!G.autoplay(d, { town: G.DAILY_TOWN }, true).result.ok, 'endless ' + i + ' without anyone');
  }
});

test('the daily storm is the same for everyone on a day and differs by day', () => {
  const a = G.daily('2026-12-29'), b = G.daily('2026-12-29'), c = G.daily('2026-12-30');
  assert.deepStrictEqual(a, b);
  assert.notDeepStrictEqual(a.weather, c.weather);
  assert.ok(G.autoplay(a, { town: G.DAILY_TOWN }).result.ok);
});

// ------------------------------------------------- the story's references
const people = ST.people, dists = new Set(G.DISTRICTS.map(d => d.id)), lines = new Set(Object.keys(G.LINES)), units = new Set(Object.keys(G.UNITS));
const said = [];
ST.nights.forEach(d => {
  ['intro', 'win', 'lose'].forEach(k => (d[k] || []).forEach(x => said.push([d.id + ' ' + k, x[0], x[1]])));
  (d.calls || []).forEach(x => said.push([d.id + ' call', x[1], x[2], x[0]]));
  if (d.talk) { said.push([d.id + ' talk', d.talk.who, d.talk.q]); d.talk.a.forEach(a => (a.say || []).forEach(x => said.push([d.id + ' answer', x[0], x[1]]))); }
});

test('forty nights in five seasons, numbered in order', () => {
  assert.strictEqual(ST.nights.length, 40);
  assert.strictEqual(ST.seasons.length, 5);
  ST.nights.forEach((d, i) => { assert.strictEqual(d.id, i + 1); assert.ok(d.season >= 1 && d.season <= 5); assert.ok(d.title && d.date); });
  for (let s = 1; s <= 5; s++) assert.ok(ST.nights.filter(d => d.season === s).length >= 6, 'season ' + s);
});

test('everyone who speaks exists, and says something', () => {
  said.forEach(x => { assert.ok(people[x[1]], x[0] + ': nobody called ' + x[1]); assert.ok(typeof x[2] === 'string' && x[2].length > 1, x[0]); });
  Object.keys(people).forEach(id => assert.ok(people[id].name && people[id].role, id));
});

test('calls come at clock times inside the night', () => {
  ST.nights.forEach(d => (d.calls || []).forEach(c => {
    assert.ok(/^\d\d:\d\d$/.test(c[0]), d.id + ' ' + c[0]);
    const m = G.minOf(c[0]); assert.ok(m >= 0 && m < G.LEN, d.id + ' ' + c[0]);
  }));
});

test('goals, loads and events name districts, lines and units that exist', () => {
  ST.nights.forEach(d => {
    const g = d.goal;
    if (g) { assert.ok(G.goalText(g), d.id + ' goal text'); if (g.d) assert.ok(dists.has(g.d), d.id + ' goal ' + g.d); }
    (d.loads || []).forEach(l => assert.ok(dists.has(l.d), d.id + ' load ' + l.d));
    (d.events || []).forEach(e => {
      if (e.k === 'trip') assert.ok(units.has(e.u), d.id + ' trip ' + e.u);
      if (e.k === 'fault') assert.ok(lines.has(e.line), d.id + ' fault ' + e.line);
      assert.ok(e.t >= 0 && e.t < G.LEN, d.id + ' event time');
    });
    ((d.start || {}).faults || []).forEach(l => assert.ok(lines.has(l), d.id + ' start fault ' + l));
  });
});

test('talks have answers, and their effects are things the town has', () => {
  const known = new Set(G.AXES.concat(['fund', 'cannery', 'gallery', 'diesel', 'north', 'flags9']));
  ST.nights.filter(d => d.talk).forEach(d => {
    assert.ok(d.talk.a.length >= 2, d.id + ' answers');
    d.talk.a.forEach(a => { assert.ok(a.l, d.id + ' answer label'); Object.keys(a.fx || {}).forEach(k => assert.ok(known.has(k), d.id + ' effect ' + k)); });
  });
});

test('notebook pages and windows belong to nights and districts', () => {
  assert.ok(ST.notebook.length >= 12);
  ST.notebook.forEach(p => { assert.ok(p.night >= 1 && p.night <= 40 && p.title && p.text); });
  ST.houses.forEach(h => { assert.ok(dists.has(h.d), h.d); assert.ok(h.night >= 1 && h.night <= 40 && h.title && h.text); });
});

test('every ending and coda the town can reach is written', () => {
  ['calder', 'lake', 'lamp', 'iron', 'steady'].forEach(id => { assert.ok(ST.endings[id] && ST.endings[id].title && ST.endings[id].text, id); });
  ['keep', 'report', 'cut'].forEach(id => assert.ok(ST.coda[id], id));
  const tries = [fresh(), town, { up: {}, flags: {}, ax: { green: 9 } }, { up: { cal2: 1 }, flags: {}, ax: { calder: 9 } }, { up: {}, flags: {}, ax: { lake: 9 } }, { up: {}, flags: {}, ax: { fossil: 9 } }];
  tries.forEach(t => assert.ok(ST.endings[G.ending(t, {})], 'ending for ' + JSON.stringify(t.ax)));
});

test('radio lines exist for every kind of news the rules send', () => {
  ['fault', 'fixed', 'crew', 'trip', 'over', 'cutout', 'calder', 'price', 'overload', 'blackout', 'appeal', 'lake']
    .forEach(k => assert.ok(Array.isArray(ST.radio[k]) && ST.radio[k].length, k));
});

// ------------------------------------------------- kept data
test('kept data survives being broken', () => {
  [null, undefined, 7, 'x', [], { at: 'far' }, { at: -5, st: { 3: 9, x: 2, 99: 1 }, town: { up: { bogus: 1, gasB: 1 }, fund: 'lots', flags: { '<b>': 1, gallery: 'keep' }, ax: { green: 1e9 } }, d: { bad: 1, '2026-12-29': [5, -1] } }]
    .forEach(raw => {
      const o = G.clean(raw);
      assert.ok(o.at >= 1 && o.at <= 41);
      assert.ok(typeof o.town.fund === 'number');
      Object.keys(o.town.up).forEach(k => assert.ok(G.UPG[k]));
      Object.keys(o.st).forEach(k => assert.ok(o.st[k] >= 1 && o.st[k] <= 3));
      assert.deepStrictEqual(G.clean(o), o, 'clean twice changes nothing');
    });
});

test('two devices merge to the further town with the best stars', () => {
  const a = G.clean({ at: 12, st: { 1: 3, 2: 1 }, town: { up: { gasB: 1 }, fund: 5000 } });
  const b = G.clean({ at: 7, st: { 2: 3, 5: 2 }, town: { up: {}, fund: 90000 } });
  const m = G.merge(a, b);
  assert.strictEqual(m.at, 12); assert.ok(m.town.up.gasB);
  assert.strictEqual(m.st[1], 3); assert.strictEqual(m.st[2], 3); assert.strictEqual(m.st[5], 2);
});

test('kept data stays small', () => {
  const big = G.clean({ at: 41, st: Object.fromEntries(ST.nights.map(d => [d.id, 3])), best: Object.fromEntries(ST.nights.map(d => [d.id, 40000])), town, seen: Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['n' + i, 1])) });
  assert.ok(JSON.stringify(big).length < 190 * 1024);
});

console.log(n + ' right');
