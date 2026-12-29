/* The widget kit's part without a page — run with: node txt/core/widget-kit.test.js
 * Repeatable chance, days and streaks, words and numbers, equal content, records of two devices. */
'use strict';
const assert = require('assert');
const K = require('./widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

test('chance: the same for the same seed, even, and a fair shuffle', () => {
  const a = K.rng('x'), b = K.rng('x'), c = K.rng('y');
  const l = Array.from({ length: 50 }, () => a()); assert.deepEqual(l, Array.from({ length: 50 }, () => b())); assert.notDeepEqual(l, Array.from({ length: 50 }, () => c()));
  const r = K.rng(7), hits = Array(10).fill(0); for (let i = 0; i < 20000; i++) hits[r.int(10)]++; hits.forEach(h => assert(h > 1800 && h < 2200, String(hits)));
  const first = Array(5).fill(0); for (let i = 0; i < 10000; i++) first[r.shuffle([0, 1, 2, 3, 4])[0]]++; first.forEach(h => assert(h > 1800 && h < 2200, String(first)));
  // seeds that differ in one letter have nothing in common
  const near = Array.from({ length: 400 }, (x, i) => K.rng('level:' + i)()); const mean = near.reduce((s, v) => s + v, 0) / 400; assert(mean > 0.44 && mean < 0.56);
  assert(/^[a-z0-9]{9}$/.test(K.uid())); assert.notEqual(K.uid(), K.uid());
});
test('days and streaks', () => {
  assert.equal(K.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  ['2026-02-28', '2024-02-29', '2026-12-31', '1999-01-01'].forEach(k => assert.equal(K.dayOf(K.dayNo(k)), k));
  assert.equal(K.dayNo('2027-01-01') - K.dayNo('2026-12-31'), 1);
  const d = l => Object.fromEntries(l.map(k => [k, 1]));
  assert.deepEqual(K.streak(d(['2026-12-27', '2026-12-28', '2026-12-29']), '2026-12-29'), { cur: 3, best: 3 });
  assert.deepEqual(K.streak(d(['2026-12-27', '2026-12-28']), '2026-12-29'), { cur: 2, best: 2 });          // today can still be done
  assert.deepEqual(K.streak(d(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-27']), '2026-12-29'), { cur: 0, best: 3 });
  assert.deepEqual(K.streak({}, '2026-12-29'), { cur: 0, best: 0 }); assert.deepEqual(K.streak(null), { cur: 0, best: 0 });
});
test('clocks, numbers, words', () => {
  assert.deepEqual([0, 5000, 65000, 3599999, 3605000, -5].map(x => K.clock(x)), ['0:00', '0:05', '1:05', '59:59', '1:00:05', '0:00']);
  assert.equal(K.clock(65040, true), '1:05.0'); assert.equal(K.clock(9990, true), '0:09.9'); assert.equal(K.clock(59999, true), '0:59.9');
  assert.equal(K.num(1234.5), '1,234.5'); assert.equal(K.num(2, 2), '2.00'); assert.equal(K.num(null), '–'); assert.equal(K.num(NaN), '–');
  assert.equal(K.plural(1, 'move'), '1 move'); assert.equal(K.plural(3, 'match', 'matches'), '3 matches');
  const t = 1.767e12; assert.deepEqual([5e3, 3e5, 7.2e6, 9e7, 3e8].map(x => K.ago(t - x, t)), ['just now', '5 min ago', '2 h ago', '1 day ago', '3 days ago']);
  assert.equal(K.clamp(5, 0, 3), 3); assert.equal(K.clamp(-5, 0, 3), 0); assert.equal(K.fit(100, 50, 10, 4), 10); assert.equal(K.fit(400, 500, 4, 4, 60), 60);
});
test('equal content', () => {
  assert(K.same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })); assert(K.same({ a: 1, x: undefined }, { a: 1 }));
  assert(!K.same({ a: 1 }, { a: 2 })); assert(!K.same([1, 2], [2, 1])); assert(!K.same({ a: 1 }, { a: 1, b: null })); assert(!K.same([], {})); assert(!K.same(null, {}));
});
test('records of two devices: newest wins, deleted stays deleted, the same both ways, nothing gained by doing it twice', () => {
  const r = K.rng('merge');
  for (let k = 0; k < 400; k++) {
    const make = () => { const rows = [], gone = {}; for (let i = 0; i < 8; i++) { const x = r(); if (x < 0.55) rows.push({ id: 'r' + i, u: r.int(5), o: r.int(3), v: r.int(3) }); else if (x < 0.75) gone['r' + i] = r.int(5) + 1; } return K.mergeRows(rows, [], gone, {}); };
    const a = make(), b = make(), c = make(), m = K.mergeRows(a.rows, b.rows, a.gone, b.gone);
    assert.deepEqual(m, K.mergeRows(b.rows, a.rows, b.gone, a.gone)); assert.deepEqual(m, K.mergeRows(m.rows, a.rows, m.gone, a.gone));
    const x = K.mergeRows(m.rows, c.rows, m.gone, c.gone), bc = K.mergeRows(b.rows, c.rows, b.gone, c.gone); assert.deepEqual(x, K.mergeRows(a.rows, bc.rows, a.gone, bc.gone));
  }
  assert.deepEqual(K.mergeRows([{ id: 'a', u: 5 }], [{ id: 'b', u: 1 }], {}, { a: 9 }), { rows: [{ id: 'b', u: 1 }], gone: { a: 9 } });
  assert.deepEqual(K.mergeRows([{ id: 'a', u: 9 }], [], {}, { a: 5 }), { rows: [{ id: 'a', u: 9 }], gone: {} });      // edited again after it was deleted elsewhere
  assert.equal(Object.keys(K.mergeRows([], [], Object.fromEntries(Array.from({ length: 400 }, (x, i) => ['g' + i, i + 1])), {}).gone).length, 300);
});
console.log(n + ' right');
