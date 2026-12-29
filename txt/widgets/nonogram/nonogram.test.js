/* Picture Cross without a page — run with: node txt/widgets/nonogram/nonogram.test.js
 * The line logic (against trying every way on random lines), every picture of the album solved by
 * it alone and by hints alone, the numbers that fade, endless and daily puzzles (the same every
 * time, solvable, never long without giving way), and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const G = require('./nonogram.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 400 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const { FILL, MARK } = G;
const cellsOf = rows => Uint8Array.from(rows.join(''), c => (c === '#' ? 1 : 0));

// every way the runs can lie in a line, the slow way
function every(cl, n) {
  const out = [];
  (function go(i, j, line) {
    if (j === cl.length) { out.push(line.concat(Array(n - line.length).fill(MARK))); return; }
    for (let s = i; s + cl[j] <= n; s++) { const l = line.concat(Array(s - line.length).fill(MARK), Array(cl[j]).fill(FILL)); if (j < cl.length - 1) l.push(MARK); if (l.length <= n) go(l.length, j + 1, l); }
  })(0, 0, []);
  return out;
}
function slow(cl, line) {
  const ok = every(cl, line.length).filter(w => w.every((v, i) => !line[i] || line[i] === v));
  if (!ok.length) return null;
  return line.map((v, i) => (ok.every(w => w[i] === FILL) ? FILL : ok.every(w => w[i] === MARK) ? MARK : 0));
}

test('one line: known cases', () => {
  assert.deepEqual(G.settle([3], [0, 0, 0, 0, 0]), [0, 0, 1, 0, 0]);
  assert.deepEqual(G.settle([1, 1], [0, 0, 0]), [1, 2, 1]);
  assert.deepEqual(G.settle([], [0, 0, 0]), [2, 2, 2]);
  assert.deepEqual(G.settle([5], [0, 0, 0, 0, 0]), [1, 1, 1, 1, 1]);
  assert.deepEqual(G.settle([2], [0, 1, 0, 0, 0]), [0, 1, 0, 2, 2]);
  assert.equal(G.settle([4], [0, 0, 2, 0, 0]), null);
  assert.equal(G.settle([1], [1, 2, 1]), null);
  assert.deepEqual(G.runs([1, 1, 0, 1, 2, 1, 1, 1], 8, 0, 1), [2, 1, 3]);
});

test('one line: the same as trying every way, on 20,000 random lines', () => {
  const r = K.rng('lines');
  for (let t = 0; t < 20000; t++) {
    const len = 1 + r.int(12), sol = Array.from({ length: len }, () => (r() < 0.55 ? FILL : MARK)), cl = G.runs(sol, len, 0, 1);
    const line = sol.map(v => (r() < 0.3 ? v : 0));
    if (r() < 0.15) line[r.int(len)] = r() < 0.5 ? FILL : MARK;      // sometimes a wrong cell
    assert.deepEqual(G.settle(cl, line), slow(cl, line), cl + ' / ' + line);
  }
});

test('the album: at least 60 pictures in three sizes, two or three colors, names and ids once', () => {
  assert(G.ALBUM.length >= 60);
  const ids = new Set(G.ALBUM.map(p => p.id)), names = new Set(G.ALBUM.map(p => p.name));
  assert.equal(ids.size, G.ALBUM.length); assert.equal(names.size, G.ALBUM.length);
  G.SIZES.forEach(s => assert(G.bySize(s).length >= 15, s + ': ' + G.bySize(s).length));
  G.ALBUM.forEach(p => {
    assert(p.w === p.h && G.SIZES.includes(p.w), p.id);
    assert(/^[a-z0-9]{1,24}$/.test(p.id) && p.name.length > 2, p.id);
    p.pal.forEach(c => assert(c === 'k' || (/^\d+$/.test(c) && +c < 12), p.id + ' color ' + c));
    const used = new Set(Array.from(p.cells).filter(Boolean));
    used.forEach(v => assert(v === 11 || v <= p.pal.length, p.id + ' uses color ' + v));
    const fill = Array.from(p.cells).filter(Boolean).length / (p.w * p.h);
    assert(fill > 0.15 && fill < 0.9, p.id + ' fill ' + fill);
  });
});

test('every picture is solved by one line at a time, without guessing', () => {
  G.ALBUM.forEach(p => {
    const s = G.solve(G.clues(p.cells, p.w, p.h));
    assert(s.done && !s.bad, p.id + ' is not solved by line logic');
    s.g.forEach((v, i) => assert.equal(v === FILL, !!p.cells[i], p.id));
  });
});

test('hints alone lead to the end of every picture, and are never wrong', () => {
  G.ALBUM.forEach(p => {
    const P = G.clues(p.cells, p.w, p.h), g = new Uint8Array(p.w * p.h);
    for (let k = 0; k < p.w * p.h + 1 && !g.every(v => v); k++) {
      const h = G.hint(P, g); assert(h, p.id + ': no hint');
      const [i, v] = h.cells[0];
      assert.equal(v === FILL, !!p.cells[i], p.id + ': wrong hint');
      if (h.cells.some(c => c[1] === FILL)) assert.equal(v, FILL, 'filled cells first');
      g[i] = v;
    }
    assert(g.every(v => v), p.id);
  });
});

test('the numbers a player has certainly placed', () => {
  const pl = (cl, s) => G.placed(cl, Array.from(s, c => (c === '#' ? FILL : c === 'x' ? MARK : 0))).ok;
  assert.deepEqual(pl([2, 1], '##x#.'), [true, true]);
  assert.deepEqual(pl([2, 1], '##...'), [false, false]);          // the run may go on
  assert.deepEqual(pl([2, 1], '##x..'), [true, false]);
  assert.deepEqual(pl([2, 1], '...x#'), [false, true]);           // from the other edge
  assert.deepEqual(pl([2, 1], '....#'), [false, false]);          // it may still be longer
  assert.deepEqual(pl([1, 3], 'x#x..'), [true, false]);
  assert.deepEqual(pl([1, 3], '.#.###'), [true, true]);           // all runs there: the line is done
  assert(G.placed([1, 3], [0, 1, 0, 1, 1, 1]).full);
  assert(!G.placed([1, 3], [0, 1, 0, 1, 1, 0]).full);
  // on random lines: what is said to be placed is right whenever the line is right
  const r = K.rng('placed');
  for (let t = 0; t < 5000; t++) {
    const len = 2 + r.int(13), sol = Array.from({ length: len }, () => (r() < 0.5 ? FILL : MARK)), cl = G.runs(sol, len, 0, 1);
    const line = sol.map(v => (r() < 0.6 ? v : 0)), p = G.placed(cl, line);
    assert.equal(p.ok.length, cl.length);
    if (p.full) assert.deepEqual(G.runs(line, len, 0, 1), cl);
  }
});

test('endless puzzles: solvable, made from their number, look like a shape', () => {
  let tries = 0, count = 0, longest = 0;
  for (const size of [10, 15]) for (let no = 1; no <= (size === 10 ? 40 : 25); no++) {
    const it = G.maker(size, G.endlessSeed(size, no));
    let s, t = process.hrtime.bigint();
    do { s = it.next(); const now = process.hrtime.bigint(); longest = Math.max(longest, Number(now - t) / 1e6); t = now; } while (!s.done);
    const p = s.value, fill = Array.from(p.cells).filter(Boolean).length / (size * size);
    assert(p.w === size && p.h === size && fill >= 0.36 && fill <= 0.7, 'fill ' + fill);
    assert(G.solve(G.clues(p.cells, size, size)).done, 'solvable');
    p.pal.forEach(c => assert(+c < 12));
    tries += p.tries; count++;
  }
  assert.deepEqual(G.make(15, G.endlessSeed(15, 7)), G.make(15, G.endlessSeed(15, 7)));
  assert.notDeepEqual(G.make(10, G.endlessSeed(10, 1)).cells, G.make(10, G.endlessSeed(10, 2)).cells);
  console.log('     ' + (tries / count).toFixed(1) + ' tries a puzzle; the longest step without giving way ' + longest.toFixed(1) + ' ms');
  assert(longest < 40, 'a step took ' + longest + ' ms');
});

test('dailies: one for everybody, 10×10', () => {
  assert.deepEqual(G.make(10, G.dailySeed('2026-12-29')), G.make(10, G.dailySeed('2026-12-29')));
  for (let d = 1; d <= 20; d++) { const p = G.make(10, G.dailySeed('2027-01-' + String(d).padStart(2, '0'))); assert.equal(p.w, 10); assert(G.solve(G.clues(p.cells, 10, 10)).done); }
});

test('two devices: the best of both, whichever comes first; nonsense is thrown out', () => {
  const a = G.clean({ p: { heart: 9000, cat: 30000, 'bad id!': 4 }, e: { 10: 4, 15: 'x' }, d: { '2026-12-28': 61000, nope: 1 } });
  const b = G.clean({ p: { heart: 7000, star: -5, apple: 80000 }, e: { 10: 2, 15: 3 }, d: { '2026-12-28': 65000, '2026-12-29': 99000 } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, b)); assert.deepEqual(G.clean(m), m);
  assert.deepEqual(m, { p: { heart: 7000, cat: 30000, apple: 80000 }, e: { 10: 4, 15: 3 }, d: { '2026-12-28': 61000, '2026-12-29': 99000 } });
  assert.deepEqual(G.clean({}), { p: {}, e: { 10: 1, 15: 1 }, d: {} });
  assert.deepEqual(G.clean({ p: [1, 2], e: null, d: 'x' }), { p: {}, e: { 10: 1, 15: 1 }, d: {} });
});

test('a picture from its cells: the numbers', () => {
  const P = G.clues(cellsOf(['.#.#.', '#####', '#####', '.###.', '..#..']), 5, 5);
  assert.deepEqual(P.rows, [[1, 1], [5], [5], [3], [1]]); assert.deepEqual(P.cols, [[2], [4], [4], [4], [2]]);
  assert.deepEqual(G.clues(new Uint8Array(4), 2, 2).rows, [[], []]);
});

console.log(n + ' right');
