/* Color Pour without a page — run with: node txt/widgets/colorpour/colorpour.test.js
 * The pour rule, the solver (every way it finds is played to the end; its length is compared with the
 * shortest there is on small puzzles), levels and dailies (the same every time, always solvable, never
 * started finished), stars, and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const G = require('./colorpour.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

const play = (tubes, moves) => { const t = tubes.map(x => x.slice()); moves.forEach(([i, j]) => { const k = G.flow(t[i], t[j]); assert(k > 0, 'move ' + i + ' → ' + j); for (let q = 0; q < k; q++) t[j].push(t[i].pop()); }); return t; };
// the fewest moves, by looking at everything (small puzzles only)
function shortest(tubes) {
  const key = t => t.map(x => x.join(',')).sort().join('|');
  let now = [tubes], seen = new Set([key(tubes)]), d = 0;
  while (now.length) {
    if (now.some(G.solved)) return d;
    const next = [];
    now.forEach(t => t.forEach((a, i) => t.forEach((b, j) => { if (i === j) return; const k = G.flow(a, b); if (!k) return; const u = t.slice(); u[i] = a.slice(0, a.length - k); u[j] = b.concat(a.slice(a.length - k)); const id = key(u); if (!seen.has(id)) { seen.add(id); next.push(u); } })));
    now = next; d++;
  }
  return -1;
}

test('what may be poured, and how much', () => {
  assert.equal(G.flow([1, 2, 2], []), 2);
  assert.equal(G.flow([1, 2, 2], [2, 2, 2]), 1);                // only as much as fits
  assert.equal(G.flow([1, 2], [1]), 0);
  assert.equal(G.flow([], [1]), 0);
  assert.equal(G.flow([2], [1, 1, 1, 2]), 0);                   // full
  assert(G.done([3, 3, 3, 3]) && !G.done([3, 3, 3]) && !G.done([3, 3, 3, 1]));
  assert(G.solved([[1, 1, 1, 1], [], [2, 2, 2, 2]]) && !G.solved([[1, 1], [1, 1]]));
});

test('levels 1 to 260: solvable, not finished at the start, the same every time', () => {
  for (let i = 1; i <= 260; i++) {
    const l = G.level(i), all = {};
    l.tubes.forEach(t => { assert(t.length === 0 || t.length === 4); t.forEach(c => { all[c] = (all[c] || 0) + 1; }); });
    assert.equal(Object.keys(all).length, l.colors); assert(Object.values(all).every(x => x === 4)); assert(!l.tubes.some(G.done));
    const s = G.solve(l.tubes, 6000);
    assert.equal(s.moves.length, l.par); assert(G.solved(play(l.tubes, s.moves)), 'level ' + i);
    if (i % 20 === 0) assert.deepEqual(G.level(i), l);
  }
  assert.deepEqual([1, 2, 4, 7, 12, 19, 121].map(G.colorsOf), [2, 3, 4, 5, 6, 7, 12]);
  assert(G.level(18).veiled && G.level(24).veiled && !G.level(19).veiled && !G.level(6).veiled);
});

test('the goal is close to the shortest way', () => {
  let over = 0, count = 0;
  for (let i = 1; i <= 11; i++) { const l = G.level(i), best = shortest(l.tubes); assert(best > 0); assert(l.par >= best); over += l.par - best; count++; assert(l.par <= Math.ceil(best * 1.25) + 1, 'level ' + i + ': ' + l.par + ' for ' + best); }
  console.log('     on average ' + (over / count).toFixed(2) + ' moves more than the shortest');
});

test('no way out is known for sure', () => {
  const s = G.solve([[1, 2, 1, 2], [2, 1, 2, 1]], 5000);
  assert.equal(s.moves, null); assert.equal(s.sure, true);
  assert.deepEqual(G.solve([[1, 1, 1, 1], []]).moves, []);
});

test('a hint from the middle of a game leads to the end', () => {
  const l = G.level(40), s = G.solve(l.tubes), half = play(l.tubes, s.moves.slice(0, 6)), on = G.solve(half, 20000);
  assert(on.moves && G.solved(play(half, on.moves)));
});

test('dailies: one for everybody, 8 to 10 colors', () => {
  const a = G.daily('2026-12-29'), b = G.daily('2026-12-29'), c = G.daily('2026-12-30');
  assert.deepEqual(a, b); assert.notDeepEqual(a.tubes, c.tubes);
  for (let d = 1; d <= 28; d++) { const x = G.daily('2027-02-' + String(d).padStart(2, '0')); assert(x.colors >= 8 && x.colors <= 10); assert(G.solved(play(x.tubes, G.solve(x.tubes, 6000).moves))); }
});

test('stars', () => {
  assert.equal(G.stars(20, 20, 0), 3); assert.equal(G.stars(G.goal(20), 20, 0), 3); assert.equal(G.stars(G.goal(20) + 1, 20, 0), 2); assert.equal(G.stars(20, 20, 1), 2); assert.equal(G.stars(60, 20, 0), 1);
});

test('two devices: the best of both, whoever is first; nonsense is thrown out', () => {
  const a = G.clean({ at: 5, st: { 1: 3, 2: 1, x: 9 }, mv: { 1: 9, 2: 20 }, d: { '2026-12-28': 30, bad: 1 } }), b = G.clean({ at: 4, st: { 2: 2, 3: 7 }, mv: { 1: 11, 2: 15 }, d: { '2026-12-28': 28, '2026-12-29': 40 } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, a));
  assert.deepEqual(m, { at: 5, st: { 1: 3, 2: 2, 3: 3 }, mv: { 1: 9, 2: 15 }, d: { '2026-12-28': 28, '2026-12-29': 40 } });
  assert.deepEqual(G.clean({}), { at: 1, st: {}, mv: {}, d: {} });
});

console.log(n + ' right');
