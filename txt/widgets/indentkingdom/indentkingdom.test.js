/* Indent Kingdom without a page — run with: node txt/widgets/indentkingdom/indentkingdom.test.js
 * What a drop moves, who may not move or be moved under, the three laws, all 60 trees (won by their stored way through
 * the real rules, and proved to have no shorter one), a careless player, the rush and the daily, and what is kept. */
'use strict';
const assert = require('assert');
const G = require('./indentkingdom.js');
let n = 0;
const t0 = Date.now();
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
// a tree from lines 'Name/f/depth/flags'
const tree = (rows, em, tw) => G.unpack(['King/m/0/'].concat(rows).join(';') + '|' + (em || ['crown']).map(k => k + ':1').join(' ') + '|' + (tw || '') + '|1|');
const who = (L, d) => G.heirs(L, d || L.d).map(i => (i >= 0 ? L.rows[i].n : '-'));

test('a drop moves a row and everything under it; stepping out adopts the younger siblings', () => {
  const L = tree(['A/f/1', 'B/m/2', 'C/f/2', 'D/m/1']);
  assert.deepEqual(G.move(L, L.d, 1, 2), null);                        // the first one has nobody above to go under
  assert.deepEqual(G.move(L, L.d, 4, 2), [0, 1, 2, 2, 2]);             // D goes under A
  assert.deepEqual(G.move(L, L.d, 4, 3), [0, 1, 2, 2, 3]);             // or two steps at once, under C
  assert.deepEqual(G.move(L, L.d, 2, 1), [0, 1, 1, 2, 1]);             // B steps out, and C becomes B's child
  assert.deepEqual(G.shape([0, 1, 1, 2, 1]).par, [-1, 0, 0, 2, 0]);
  assert.deepEqual(G.move(L, [0, 1, 2, 3, 1], 2, 1), [0, 1, 1, 2, 1]); // B takes C along
  assert.equal(G.move(L, L.d, 0, 1), null);
  assert.equal(G.move(L, L.d, 3, 5), null);                            // no deeper than four
  assert.deepEqual(G.reach(L, L.d, 3), [1, 3]);
});

test('chains, nuns and twins', () => {
  const L = tree(['A/f/1', 'B/m/2/z', 'C/f/1', 'D/m/1']);
  const why = {};
  assert.equal(G.move(L, L.d, 2, 1, why), null); assert.equal(why.no, 'exile');   // chained
  const L2 = tree(['A/f/1', 'B/m/1', 'C/f/2/z', 'D/m/1']);
  assert.equal(G.move(L2, L2.d, 2, 2), null);                          // would carry the chained C along
  assert.notEqual(G.move(L2, L2.d, 4, 2), null);
  const N = tree(['A/f/1/u', 'B/m/1', 'C/f/1']), w2 = {};
  assert.equal(G.move(N, N.d, 2, 2, w2), null); assert.equal(w2.no, 'nun');       // nobody under a nun
  assert.deepEqual(G.move(N, N.d, 3, 2), [0, 1, 1, 2]);                 // but under her sister, yes
  const T = tree(['A/f/1', 'B/m/1', 'C/f/2', 'D/m/1'], ['crown'], '2-4');
  assert.deepEqual(G.move(T, T.d, 2, 2), [0, 1, 2, 3, 2]);              // twins move together, children too
  assert.deepEqual(G.move(T, T.d, 4, 2), [0, 1, 2, 3, 2]);
});

test('the three laws, and who they pass over', () => {
  const L = tree(['Ann/f/1/x', 'Abe/m/2', 'Bea/f/3', 'Cal/m/2', 'Dot/f/1', 'Dan/m/2'], ['crown', 'bag', 'bat']);
  // crown: top of generation 1 (Ann is a ghost) → Dot; bag: bottom of generation 1 → Dot; bat: top of generation 2 → Abe
  assert.deepEqual(who(L), ['Dot', 'Dot', 'Abe']);
  const d = G.move(L, L.d, 6, 1);                                       // Dan steps out: bottom of generation 1
  assert.deepEqual(who(L, d), ['Dot', 'Dan', 'Abe']);
  const d2 = G.move(L, L.d, 5, 2);                                      // Dot goes under Ann: generation 1 is only the ghost now
  assert.deepEqual(who(L, d2), ['Abe', 'Dot', 'Abe']);                   // so the crown and the bag look in generation 2, as the bat does
  const M = tree(['Ann/f/1/m', 'Abe/m/1/u', 'Cat/c/2/c', 'Bo/m/2'], ['crown', 'bag', 'bat']);
  assert.deepEqual(who(M), ['Cat', 'Ann', 'Bo']);                       // the masked gets the bag, not the crown; the nun nothing; a cat may be crowned, but the bat avoids it
  const E = tree(['Ann/f/1/x'], ['crown', 'bag', 'bat']);
  assert.deepEqual(who(E), ['-', '-', '-']);
});

const LV = G.levels();
test('60 trees, each won by its stored way through the real rules', () => {
  assert.equal(LV.length, 60);
  LV.forEach(L => {
    assert(G.sound(L, L.d), L.id + ' sound');
    const p = G.play(L, L.sol);
    assert(p.ok && G.same(p.heirs, G.goalOf(L)), L.id + ' wins');
    assert.equal(L.sol.length, L.min, L.id + ' min');
    assert(!G.same(G.heirs(L, L.d), G.goalOf(L)), L.id + ' not won at the start');
    assert(L.em.every(e => e.to > 0 && G.ok(e.k, L.rows[e.to])), L.id + ' goals can hold their things');
    assert(L.rows.every((r, i) => !i || (r.n && r.n.length <= 8)), L.id + ' names');
  });
});

test('and none has a shorter way', () => {
  LV.forEach(L => { assert.equal(G.search(L, { ink: L.min - 1 }), null, L.id); });
});

test('first trees are quick, later ones longer; the ink always leaves the fewest way open', () => {
  LV.slice(0, 5).forEach(L => assert(L.min <= 2 && L.rows.length <= 5, L.id));
  assert(LV.slice(40).every(L => L.min >= 4), 'late ones take four or five');
  LV.forEach(L => [0, 1, 2].forEach(df => assert(G.inkFor(L.min, df, L.no) >= L.min)));
  assert.equal(G.inkFor(3, 1, 20), 4); assert.equal(G.inkFor(3, 2, 20), 3); assert.equal(G.inkFor(3, 0, 20), 5);
});

test('a careless player (random drops until the ink is gone) seldom wins a later tree', () => {
  const K = require('../../core/widget-kit.js'), r = K.rng('careless');
  let tries = 0, wins = 0;
  LV.slice(20).forEach(L => {
    for (let t = 0; t < 30; t++) {
      let d = L.d.slice(); tries++;
      for (let q = 0; q < L.min + 1; q++) {
        const opts = []; for (let i = 1; i < d.length; i++) G.reach(L, d, i).forEach(v => opts.push([i, v]));
        if (!opts.length) break;
        const m = r.pick(opts); d = G.move(L, d, m[0], m[1]);
        if (G.same(G.heirs(L, d), G.goalOf(L))) { wins++; break; }
      }
    }
  });
  console.log('     careless wins ' + wins + ' of ' + tries);
  assert(wins / tries < 0.06, 'too easy by chance: ' + wins + '/' + tries);
});

test('pack and unpack keep a tree', () => {
  LV.forEach(L => { const B = G.unpack(G.pack(L)); assert.deepEqual(B.d, L.d); assert.deepEqual(B.em, L.em); assert.deepEqual(B.tw, L.tw); assert.deepEqual(B.sol, L.sol); });
});

test('the rush makes small trees fast, each one winnable', () => {
  const t = Date.now();
  for (let i = 0; i < 24; i++) {
    const L0 = G.run(G.rushGen('test', i)); assert(L0, 'rush ' + i);
    const L = G.unpack(G.pack(L0)), p = G.play(L, L.sol);
    assert(p.ok && G.same(p.heirs, G.goalOf(L)) && L.min >= 1 && L.min <= 2, 'rush ' + i + ' wins');
  }
  assert(Date.now() - t < 2000, 'rush too slow: ' + (Date.now() - t));
});

test('a daily tree for each day, the same for everybody', () => {
  ['2026-12-29', '2027-01-01', '2027-02-14', '2027-07-04'].forEach(day => {
    const t = Date.now(), L = G.run(G.dailyGen(day)), L2 = G.run(G.dailyGen(day));
    assert(L && G.pack(L) === G.pack(L2), day);
    const p = G.play(L, L.sol); assert(p.ok && G.same(p.heirs, G.goalOf(L)) && L.min === 3, day + ' wins in 3');
    assert(Date.now() - t < 1500, day + ' slow');
  });
});

test('kept data: nonsense, the old version, two devices', () => {
  assert.deepEqual(G.clean(null), { at: 1, s: {}, d: {}, r: 0, e: 0 });
  assert.deepEqual(G.clean('x'), G.clean({}));
  const old = { at: 111, s: { quill1: 7, margin13: 3, k5: 3, k99: 1, k7: 'no' }, b: { quill1: 2 }, c: { quill1: 'a' }, end: 'pim', d: { '2026-12-28': 4, nope: 3 }, e: 5 };
  const c = G.clean(old);
  assert.deepEqual(c, { at: 60, s: { k5: 3 }, d: { '2026-12-28': 4 }, r: 0, e: 5 });
  assert.deepEqual(G.clean({ at: -4, s: { k1: 9 }, r: 'lots' }), { at: 1, s: {}, d: {}, r: 0, e: 0 });
  const a = G.clean({ at: 5, s: { k1: 1, k2: 7 }, d: { '2026-12-01': 5 }, r: 4 }), b = G.clean({ at: 9, s: { k1: 6 }, d: { '2026-12-01': 3, '2026-12-02': 4 }, r: 2 });
  assert.deepEqual(G.merge(a, b), G.merge(b, a));
  assert.deepEqual(G.merge(a, b), { at: 9, s: { k1: 7, k2: 7 }, d: { '2026-12-01': 3, '2026-12-02': 4 }, r: 4, e: 0 });
  assert.equal(G.starsOf(7), 3); assert.equal(G.starsOf(1), 1);
});

console.log(n + ' right (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
