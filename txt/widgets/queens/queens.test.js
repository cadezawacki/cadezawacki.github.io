// node txt/widgets/queens/queens.test.js — the rules, the logic, the maker and the kept data of Queens
const assert = require('assert');
const Q = require('./queens.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

// An independent solver: every arrangement of one queen a row and column that touch nowhere,
// with regions checked only at the end (the maker's counter checks them on the way, with bits)
function brute(P) {
  const N = P.n, out = [], cols = [];
  const ok = () => {
    const q = cols.map((c, r) => r * N + c), regs = new Set(q.map(i => P.reg[i]));
    if (regs.size !== N) return false;
    for (let r = 1; r < N; r++) if (Math.abs(cols[r] - cols[r - 1]) < 2) return false;
    return true;
  };
  (function go(used) {
    if (out.length > 1) return;
    if (cols.length === N) { if (ok()) out.push(cols.map((c, r) => r * N + c)); return; }
    for (let c = 0; c < N; c++) if (!(used & (1 << c)) && !(cols.length && Math.abs(c - cols[cols.length - 1]) < 2)) { cols.push(c); go(used | (1 << c)); cols.pop(); }
  })(0);
  return out;
}
const pieces = P => {                                             // every region in one piece
  const N = P.n;
  for (let g = 0; g < N; g++) {
    const cells = P.reg.map((v, i) => (v === g ? i : -1)).filter(i => i >= 0);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), todo = [cells[0]];
    while (todo.length) { const c = todo.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x = c % N + dx, y = ((c / N) | 0) + dy, d = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && P.reg[d] === g && !seen.has(d)) { seen.add(d); todo.push(d); } }); }
    if (seen.size !== cells.length) return false;
  }
  return true;
};

test('who sees whom: rows, columns, regions, and touching corners', () => {
  const P = { n: 6, reg: Array.from({ length: 36 }, (x, i) => ((i % 6) < 3 ? 0 : 1) + ((i / 6 | 0) < 3 ? 0 : 2)) };
  assert(Q.sees(P, 0, 5)); assert(Q.sees(P, 0, 30)); assert(Q.sees(P, 0, 14)); assert(Q.sees(P, 0, 7));
  assert(!Q.sees(P, 0, 0)); assert(!Q.sees(P, 2, 15)); assert(Q.sees(P, 2, 9));
});

test('the counting solver agrees with trying every arrangement', () => {
  for (let t = 0; t < 300; t++) {
    const r = K.rng('c' + t), N = 5 + (t % 3), sol = Q.queensFor(N, r);
    const P = { n: N, reg: Q.grow(N, sol, r) }, a = Q.count(P, 2), b = brute(P);
    assert.strictEqual(Math.min(a.count, 2), b.length, 'case ' + t);
    if (a.count) assert.deepStrictEqual(a.first, b[0]);
  }
});

let made = [];
test('levels 1–100: one solution each (proved by the other solver), regions in one piece', () => {
  const t0 = Date.now();
  for (let no = 1; no <= 100; no++) {
    const N = Q.sizeOf(no), p = Q.make(N, Q.levelSeed(no), Q.hardOf(no));
    assert.strictEqual(p.n, N); assert.strictEqual(p.reg.length, N * N);
    const b = brute(p);
    assert.strictEqual(b.length, 1, 'level ' + no + ' has ' + b.length + ' solutions');
    assert.deepStrictEqual(b[0], p.sol);
    assert(pieces(p), 'level ' + no + ': a region in pieces');
    made.push([no, p]);
  }
  console.log('     ' + ((Date.now() - t0) / 100).toFixed(0) + ' ms a level on average');
});

test('logic alone solves every level, and the steps get harder', () => {
  const lv = {};
  made.forEach(([no, p]) => {
    const L = Q.reason(p);
    assert(L.solved, 'level ' + no);
    assert.deepStrictEqual(L.queens, p.sol);
    assert.strictEqual(L.level, p.level);
    const [lo, hi] = Q.hardOf(no); assert(L.level <= hi, 'level ' + no + ' too hard');
    lv[L.level] = (lv[L.level] || 0) + 1;
  });
  assert(made.slice(0, 3).every(([, p]) => p.level <= 2));
  assert(made.filter(([no]) => no > 10).filter(([, p]) => p.level >= 3).length > 70);
  console.log('     steps needed: ' + Object.keys(lv).map(k => 'level ' + k + ' ×' + lv[k]).join(', '));
});

test('sizes climb from 6 to 10; regions vary in size', () => {
  assert.deepStrictEqual([1, 6, 16, 36, 61, 500].map(Q.sizeOf), [6, 7, 8, 9, 10, 10]);
  let small = 0, big = 0;
  made.forEach(([, p]) => { const c = Array(p.n).fill(0); p.reg.forEach(g => c[g]++); small += Math.min(...c) <= 3; big += Math.max(...c) >= p.n + 3; });
  assert(small > made.length * 0.6 && big > made.length * 0.6, small + ' ' + big);
});

test('the maker never blocks: each step between giving way is short; same number, same puzzle', () => {
  let worst = 0, tot = 0, cnt = 0;
  for (let k = 0; k < 40; k++) {
    const N = 8 + (k % 3), it = Q.maker(N, 'speed' + k, [3, 4]), t0 = Date.now();
    for (;;) { const a = performance.now(), s = it.next(); worst = Math.max(worst, performance.now() - a); if (s.done) break; }
    tot += Date.now() - t0; cnt++;
  }
  console.log('     ' + (tot / cnt).toFixed(0) + ' ms a puzzle of 8–10; the longest step ' + worst.toFixed(1) + ' ms');
  assert(worst < 40, 'a step of ' + worst + ' ms');
  assert.deepStrictEqual(Q.make(9, Q.levelSeed(44), Q.hardOf(44)).reg, made[43][1].reg);
});

test('dailies: 8×8 on weekdays, 9×9 on weekends, one solution', () => {
  assert.strictEqual(Q.dailySize('2026-12-28'), 8);                // a Monday
  assert.strictEqual(Q.dailySize('2026-12-26'), 9);                // a Saturday
  assert.strictEqual(Q.dailySize('2026-12-27'), 9);
  for (const d of ['2026-12-26', '2026-12-28', '2027-01-01', '2027-03-14']) {
    const p = Q.make(Q.dailySize(d), Q.dailySeed(d), [3, 4]);
    assert.strictEqual(brute(p).length, 1); assert(Q.reason(p).solved);
  }
});

test('the board: clashes, solved, automatic ×es', () => {
  const p = made[0][1], N = p.n, c = Array(N * N).fill(0);
  assert(!Q.solved(p, c));
  p.sol.forEach(i => { c[i] = Q.QUEEN; });
  assert(Q.solved(p, c)); assert.strictEqual(Q.clashes(p, c).pairs.length, 0);
  const c2 = Array(N * N).fill(0); c2[0] = Q.QUEEN; c2[N + 1] = Q.QUEEN;
  assert.strictEqual(Q.clashes(p, c2).pairs.length, 1); assert(Q.clashes(p, c2).bad.has(0));
  const c3 = Array(N * N).fill(0); c3[0] = Q.QUEEN;
  const s = Q.seen(p, c3); assert(s[1] && s[N] && s[N + 1] && s[N - 1] && !s[0] && !s[2 * N + 2] === (p.reg[2 * N + 2] !== p.reg[0]));
});

test('hints: mistakes first, otherwise a true step; hints alone finish every puzzle', () => {
  made.slice(0, 60).forEach(([no, p]) => {
    const N = p.n, c = Array(N * N).fill(0), isQ = new Set(p.sol);
    for (let k = 0; k < 400 && !Q.solved(p, c); k++) {
      const h = Q.hint(p, p.sol, c);
      assert(h && h.say && h.focus, 'level ' + no + ' stuck');
      assert(/^[A-Z][^.]*$/.test(h.say), h.say);
      if (h.queen != null) { assert(isQ.has(h.queen)); c[h.queen] = Q.QUEEN; }
      else { assert(h.out); h.out.forEach(i => { assert(!isQ.has(i), 'level ' + no + ': a wrong ×'); c[i] = Q.CROSS; }); }
    }
    assert(Q.solved(p, c), 'level ' + no);
  });
  const p = made[5][1], c = Array(p.n * p.n).fill(0);
  const wrong = c.findIndex((v, i) => !p.sol.includes(i)); c[wrong] = Q.QUEEN;
  assert.strictEqual(Q.hint(p, p.sol, c).why, 'wrong');
  c[p.sol[0]] = Q.CROSS; c[wrong] = 0; assert.strictEqual(Q.hint(p, p.sol, c).why, 'wrong');
});

test('two devices: the best of both, whichever comes first; nonsense is thrown out', () => {
  const a = Q.clean({ at: 12, b: { 1: 50000, 2: 61000, x: 3 }, d: { '2026-12-01': 90000, nope: 1 } });
  const b = Q.clean({ at: 9, b: { 1: 40000, 3: 70000 }, d: { '2026-12-01': 99000, '2026-12-02': 80000 } });
  assert.deepStrictEqual(a.b, { 1: 50000, 2: 61000 });
  const ab = Q.merge(a, b), ba = Q.merge(b, a);
  assert.deepStrictEqual(ab, ba);
  assert.deepStrictEqual(ab, { at: 12, b: { 1: 40000, 2: 61000, 3: 70000 }, d: { '2026-12-01': 90000, '2026-12-02': 80000 } });
  assert.deepStrictEqual(Q.clean(ab), ab);
  for (const junk of [{}, { at: 'x', b: [1, 2], d: 'no' }, { at: -5, b: { 1: -1, 2: 'a', 3: 1e20 } }, { at: 1e12 }])
    { const c = Q.clean(junk); assert(c.at >= 1 && c.at <= 1e6); assert.deepStrictEqual(Object.keys(c.b), []); }
});

console.log(n + ' right');
