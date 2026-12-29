/* Sheepdog without a page — run with: node txt/widgets/sheepdog/sheepdog.test.js
 * Every field is played to the end by the robot dog through the real rules; a careless dog that runs straight
 * at the flock does not win the later ones; dailies and Rush run; kept data, old or broken, comes out sound. */
'use strict';
const assert = require('assert');
const G = require('./sheepdog.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t0 = Date.now(); fn(); n++; console.log('ok   ' + name + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'); };
// the robot is a dog, not a solver: when a run goes wrong it gets another morning (another seed for the flock's moods)
const SEEDS = ['', '1', '2', '3'];
function win(def, o) {
  for (const seed of SEEDS) { const W = G.play(def, Object.assign({ seed, max: 150 }, o)); if (W.done) return { W, seed }; }
  return null;
}
const at = (W, k) => W.ev.filter(e => e.k === k);

test('41 fields, each a sound field: sheep on grass, gates in the hedge, three painted sheep or more', () => {
  assert(G.FIELDS.length >= 40);
  G.FIELDS.forEach((f, i) => {
    assert.equal(f.id, String(i + 1).padStart(2, '0'));
    const L = G.compile(f), W = G.create(L, {});
    assert(W.need >= 3, f.id + ' needs ' + W.need);
    assert(L.gates.length >= 1, f.id);
    L.gates.forEach(g => assert((g.side === 'n' || g.side === 's') ? g.ax > 0.5 && g.bx < G.FW - 0.5 : g.ay > 0.5 && g.by < G.FH - 0.5, f.id + ' gate'));
    L.sheep.forEach(s => {
      assert(s.x > 0 && s.x < G.FW && s.y > 0 && s.y < G.FH, f.id + ' sheep outside');
      assert(!L.ponds.some(p => Math.hypot(p.x - s.x, p.y - s.y) < p.r), f.id + ' sheep in a pond');
      assert(!L.stream || Math.abs(s.y - L.stream.y) > L.stream.w / 2, f.id + ' sheep in the water');
    });
    if (L.gates.some(g => g.mark)) W.sheep.filter(a => a.mark).forEach(a => assert(L.gates.some(g => g.mark === a.mark), f.id + ' a mark without a gate'));
  });
});

test('every field can be won, played to the end by the robot dog through the real rules', () => {
  const late = [], times = [];
  G.FIELDS.forEach(f => {
    const r = win(f);
    assert(r, 'field ' + f.id + ' ' + f.n + ' not won');
    if (r.seed) late.push(f.id);
    times.push(f.id + ' ' + r.W.clock.toFixed(0));
  });
  if (late.length) console.log('     won on another morning: ' + late.join(', '));
});

test('fields 1 to 5 are quick: the robot wins each in under 30 s', () => {
  G.FIELDS.slice(0, 5).forEach(f => { const W = G.play(f, { max: 60 }); assert(W.done && W.clock < 30, f.id + ' ' + W.clock.toFixed(1)); });
});

test('a careless dog, straight at them at a run, wins few of the later fields and never cleanly', () => {
  let won = 0; const late = G.FIELDS.slice(9);
  late.forEach(f => { const W = G.play(f, { bot: G.rusher, max: 90 }); if (W.done) { won++; assert(W.scatter > 0 || G.stars(W) < 7, f.id + ' three stars for rushing'); } });
  assert(won <= late.length * 0.2, won + ' of ' + late.length + ' won by rushing');
});

test('rushing in scatters them; walking up behind them does not', () => {
  const f = { id: 't', par: 30, gates: [['n', 10, 5]], flock: [[10, 12, 1.5, [1, 1, 1], 3]], dog: [10, 28] };
  let W = G.create(G.compile(f), {});
  for (let i = 0; i < 180; i++) G.step(W, { go: { x: 10, y: 10 } });
  assert(W.scatter >= 2, 'rushed: ' + W.scatter);
  W = G.create(G.compile(f), {});
  for (let i = 0; i < 600; i++) { const d = W.dog; G.step(W, { go: { x: 10, y: Math.max(16.5, d.y - 0.4) } }); }
  assert.equal(W.scatter, 0, 'walked');
  const cy = W.sheep.reduce((s, a) => s + a.y, 0) / W.sheep.length;
  assert(cy < 12, 'the flock moved ahead: ' + cy.toFixed(1));
});

test('a lifted finger lies the dog down; a tap barks there and they jump away', () => {
  const f = { id: 't', gates: [['n', 10, 5]], flock: [[10, 15, 1.2, [1, 1, 1]]], dog: [10, 26] };
  const W = G.create(G.compile(f), {});
  for (let i = 0; i < 60; i++) G.step(W, { go: { x: 10, y: 22 } });
  assert.equal(W.dog.lie, 0);
  for (let i = 0; i < 60; i++) G.step(W, {});
  assert.equal(W.dog.lie, 1);
  const before = W.sheep.map(a => a.x);
  G.step(W, { bark: { x: 8, y: 15 } });
  assert.equal(at(W, 'bark').length, 1);
  for (let i = 0; i < 30; i++) G.step(W, {});
  assert(W.sheep.every((a, i) => a.x >= before[i] - 0.05), 'they jumped away from the bark');
});

test('a painted sheep at the wrong gate is turned back; the right one counts', () => {
  const f = G.FIELDS.find(x => x.n === 'Red and Blue'), W = G.create(G.compile(f), {});
  const red = W.sheep.find(a => a.mark === 1), g2 = W.L.gates.find(g => g.mark === 2), g1 = W.L.gates.find(g => g.mark === 1);
  red.x = g2.x; red.y = 0.04; red.vy = -2;
  G.step(W, {});
  assert(at(W, 'nope').length === 1 && red.out < 0 && W.got === 0, 'turned back');
  red.x = g1.x; red.y = 0.04; red.vy = -2; red.nope = 0;
  G.step(W, {});
  assert(red.out >= 0 && W.got === 1, 'through');
});

test('the ewe will not go without her lamb; the wolf taking a painted one ends the field', () => {
  const f = G.FIELDS.find(x => x.n === 'Mother and Lamb'), W = G.create(G.compile(f), {});
  const ewe = W.sheep.find(a => a.lamb >= 0), lamb = W.sheep[ewe.lamb];
  lamb.x = 10; lamb.y = 25; ewe.x = 10; ewe.y = 0.04; ewe.vy = -2;
  G.step(W, {});
  assert(at(W, 'nope').some(e => e.why === 'lamb') && ewe.out < 0);
  const N = G.FIELDS.find(x => x.n === 'Night'), V = G.create(G.compile(N), {});
  let t = 0; while (!V.fail && t++ < 60 * 120) G.step(V, { go: { x: 10, y: 29 } });
  assert.equal(V.fail, 'wolf', 'a dog that keeps away lets the wolf in');
});

test('stars: all in, under par, nobody scattered', () => {
  const W = G.play(G.FIELDS[0], { max: 60 });
  assert(W.done && G.stars(W) === 7, 'field 1 cleanly: ' + G.stars(W));
  assert.equal(G.count(5), 2);
  const R = Object.assign({}, W, { clock: 999, scatter: 2 }); assert.equal(G.stars(R), 1);
});

test('the daily field is the same all day, new each day, and can be won', () => {
  assert.deepEqual(G.dailyDef('2026-12-29'), G.dailyDef('2026-12-29'));
  const seen = new Set();
  for (let i = 0; i < 14; i++) {
    const day = K.dayOf(K.dayNo('2026-12-29') + i), d = G.dailyDef(day);
    seen.add(JSON.stringify(d));
    assert(win(d), 'daily ' + day + ' not won');
  }
  assert(seen.size === 14);
});

test('Rush: skill counts. The robot keeps going for minutes and scores far above the rusher; an idle dog scores nothing', () => {
  const sc = { robot: [], rusher: [], idle: [] }, secs = [];
  ['a', 'b', 'c', 'd', 'e', 'f'].forEach(seed => ['robot', 'rusher', 'idle'].forEach(who => {
    const W = G.play(G.rushDef(seed), { max: 400, bot: who === 'robot' ? null : G[who] });
    assert(W.done && W.rush.left === 0, who + ' ' + seed + ' ends');
    sc[who].push(W.got);
    if (who === 'robot') secs.push(W.t);
  }));
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  assert.equal(mean(sc.idle), 0, 'idle scores nothing');
  assert(mean(sc.robot) >= 8 && mean(sc.robot) >= 5 * Math.max(1, mean(sc.rusher)), 'robot ' + sc.robot + ' rusher ' + sc.rusher);
  secs.forEach(t => assert(t >= 60 && t <= 180, 'a round lasts ' + t.toFixed(0) + ' s'));
});

test('Rush: a painted one buys seconds, a run buys more, fewer later; blue comes with the third group; the gates move', () => {
  const W = G.play(G.rushDef('g'), { max: 400 });
  assert(W.rush.grp >= 3 && W.rush.era >= 1, 'groups ' + W.rush.grp);
  const L = W.L;
  assert.equal(L.gates.length, 2); assert.deepEqual(L.gates.map(g => g.mark).sort(), [1, 2]);
  assert.notEqual(L.gates[0].side, L.gates[1].side);
  // the seconds given: 5 at first, more in a run, less the more are in, never under 1.5
  const T = { got: 1, chain: 0 }; assert.equal(G.rushGive(T), 5);
  T.chain = 2; assert.equal(G.rushGive(T), 7);
  T.got = 80; T.chain = 0; assert.equal(G.rushGive(T), 1.5);
  // the clock waits while the gates move, and the gates shut then open
  const V = G.create(G.compile(G.rushDef('h')), {}), M = {};
  let shut = false, waited = true;
  for (let n = 0; n < 200 * 60 && !V.done && V.rush.grp < 3; n++) {
    const before = V.rush.left, was = V.rush.shift > 0;
    G.step(V, G.robot(V, M));
    if (was && V.rush.left < before) waited = false;
    if (V.rush.shift > 0 && V.gateO.every(o => o === 0)) shut = true;
  }
  assert(V.rush.grp >= 3 && shut && waited);
});

test('kept data: old medals become stars, fields that are gone fall away, broken data is taken', () => {
  const old = { at: '17', read: { a: 1 }, end: { home: 1 }, choice: 'home', f: { '01': { m: 7, t: 41.2, p: 0 }, '02': { m: 1, t: 50 }, '03': { m: 2, t: 33 }, '60': { m: 7, t: 10 }, zz: { m: 7 } }, d: { '2026-12-28': { t: 61.4, m: 3 }, bad: { t: 1 } }, gather: 6, rush: 12 };
  const c = G.clean(old);
  assert.deepEqual(Object.keys(c.f).sort(), ['01', '02', '03']);
  assert.equal(c.f['01'].m, 7); assert.equal(c.f['02'].m, 5); assert.equal(c.f['03'].m, 3);
  assert.equal(c.f['01'].t, 41.2); assert.equal(c.rush, 12); assert(!('gather' in c)); assert.deepEqual(Object.keys(c.d), ['2026-12-28']);
  assert(!('read' in c) && !('at' in c));
  assert.deepEqual(G.clean(c), c, 'clean twice is the same');
  [null, undefined, 5, 'x', [], { f: [] }, { f: { '01': null, '02': 'x', '03': { m: 'a', t: -3 } } }, { d: { '2026-01-01': { t: 'x' } } }, { rush: 'lots' }, { v: 2, f: { '01': { m: 99, t: 1e9 } } }].forEach(x => {
    const s = G.clean(x);
    assert(s && s.v === 2 && typeof s.f === 'object' && typeof s.d === 'object' && s.rush >= 0, JSON.stringify(x));
    Object.values(s.f).forEach(v => assert(v.m >= 1 && v.m <= 7 && v.t >= 0 && v.t < 36000));
  });
});

test('two devices meeting keep the best of both, the same either way round', () => {
  const a = { v: 2, f: { '01': { m: 3, t: 20 }, '02': { m: 1, t: 30 } }, d: { '2026-12-29': { t: 40, m: 1 } }, rush: 4 };
  const b = { v: 2, f: { '01': { m: 5, t: 25 }, '03': { m: 7, t: 15 } }, d: { '2026-12-29': { t: 35, m: 4 } }, rush: 9 };
  const x = G.merge(a, b), y = G.merge(b, a);
  assert.deepEqual(x, y);
  assert.deepEqual(x.f['01'], { m: 7, t: 20 }); assert.equal(Object.keys(x.f).length, 3);
  assert.deepEqual(x.d['2026-12-29'], { t: 35, m: 5 }); assert.equal(x.rush, 9);
});

console.log(n + ' right');
