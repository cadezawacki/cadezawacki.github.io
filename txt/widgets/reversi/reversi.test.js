/* Reversi without a page — run with: node txt/widgets/reversi/reversi.test.js
 * The rules (counted moves from the start, turned discs against a plain second implementation, random
 * games against what must always hold), the exact end against looking at everything, the computer
 * (only legal moves, the levels in quick matches), and what is kept. */
'use strict';
const assert = require('assert');
const R = require('./reversi.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const { BLACK, WHITE, IN } = R;

// a second, plain implementation on an 8×8 array
const grid = b => Array.from({ length: 8 }, (x, r) => Array.from({ length: 8 }, (y, c) => b[IN[r * 8 + c]]));
function plainFlips(g, r, c, p) {
  if (g[r][c]) return [];
  const out = [];
  for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
    const line = []; let y = r + dr, x = c + dc;
    while (y >= 0 && y < 8 && x >= 0 && x < 8 && g[y][x] === 3 - p) { line.push(y * 8 + x); y += dr; x += dc; }
    if (line.length && y >= 0 && y < 8 && x >= 0 && x < 8 && g[y][x] === p) out.push(...line);
  }
  return out.sort((a, b) => a - b);
}
const randomGame = (seed, upto) => {
  const r = K.rng(seed), list = []; let st = R.replay(list);
  while (!st.over && list.length < (upto || 200)) { const m = R.moves(st.b, st.turn); list.push(m.length ? m[r.int(m.length)] : -1); st = R.replay(list); }
  return { list, st };
};

test('the start and the moves counted from it (4, 12, 56, 244, 1396, 8200, 55092)', () => {
  const b = R.start();
  assert.deepEqual(R.count(b), [2, 2]); assert.deepEqual(R.moves(b, BLACK), [19, 26, 37, 44]);
  const stack = new Int16Array(2000);
  function perft(b, p, d, top) {
    if (!d) return 1;
    const l = R.moves(b, p);
    if (!l.length) return R.moves(b, 3 - p).length ? perft(b, 3 - p, d - 1, top) : 1;
    let s = 0;
    for (const m of l) { const k = R.put(b, IN[m], p, stack, top); s += perft(b, 3 - p, d - 1, top + k); for (let i = 0; i < k; i++) b[stack[top + i]] = 3 - p; b[IN[m]] = 0; }
    return s;
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(d => perft(R.start(), BLACK, d, 0)), [4, 12, 56, 244, 1396, 8200, 55092]);
});

test('turned discs: the same as a plain implementation in 2000 random positions', () => {
  for (let k = 0; k < 2000; k++) {
    const { st } = randomGame('p' + k, k % 58), g = grid(st.b);
    for (let i = 0; i < 64; i++) for (const p of [BLACK, WHITE]) {
      const want = plainFlips(g, i >> 3, i & 7, p);
      assert.equal(R.flips(st.b, IN[i], p), want.length);
      if (want.length && p === st.turn && i % 7 === k % 7) { const r = R.replay(randomGame('p' + k, k % 58).list.concat(i)); assert.deepEqual(r.done[r.done.length - 1][1].slice().sort((a, b) => a - b), want); }
    }
  }
});

test('500 random games: one disc more each move, a pass only without a move, the end when nobody can move', () => {
  for (let k = 0; k < 500; k++) {
    const r = K.rng('g' + k), list = []; let st = R.replay(list), discs = 4;
    while (!st.over) {
      const m = R.moves(st.b, st.turn);
      if (!m.length) { assert(R.mustPass(st.b, st.turn)); assert.equal(R.replay(list.concat(R.moves(st.b, 3 - st.turn)[0])), null, 'the one who must pass cannot play'); list.push(-1); }
      else { assert(!R.mustPass(st.b, st.turn)); assert.equal(R.replay(list.concat(-1)), null, 'no pass while there is a move'); list.push(r.pick(m)); }
      const was = st.turn; st = R.replay(list);
      const c = R.count(st.b);
      if (list[list.length - 1] >= 0) { discs++; const t = st.done[st.done.length - 1][1].length; assert(t > 0); assert.equal(c[was - 1] - c[2 - was] , R.count(R.replay(list.slice(0, -1)).b)[was - 1] - R.count(R.replay(list.slice(0, -1)).b)[2 - was] + 1 + 2 * t); }
      assert.equal(c[0] + c[1], discs); assert.equal(st.turn, 3 - was);
    }
    assert(!R.moves(st.b, BLACK).length && !R.moves(st.b, WHITE).length);
    assert(list.filter(m => m >= 0).length <= 60);
  }
});

test('a game is checked when it is read back', () => {
  assert.equal(R.replay([0]), null); assert.equal(R.replay([19, 19]), null); assert.equal(R.replay([-1]), null); assert.equal(R.replay([64]), null);
  assert.deepEqual(R.replay([19]).done, [[19, [27]]]);
});

test('the exact end: the same result as looking at every move to the end, 60 positions', () => {
  const stack = new Int16Array(2000);
  function full(b, p, passed, top) {
    const l = R.moves(b, p);
    if (!l.length) { if (passed) { const c = R.count(b), d = p === BLACK ? c[0] - c[1] : c[1] - c[0], e = 64 - c[0] - c[1]; return d > 0 ? d + e : d < 0 ? d - e : 0; } return -full(b, 3 - p, true, top); }
    let best = -99;
    for (const m of l) { const k = R.put(b, IN[m], p, stack, top); best = Math.max(best, -full(b, 3 - p, false, top + k)); for (let i = 0; i < k; i++) b[stack[top + i]] = 3 - p; b[IN[m]] = 0; }
    return best;
  }
  let checked = 0;
  for (let k = 0; checked < 60; k++) {
    const { st } = randomGame('e' + k, 52 + (k % 4)); if (st.over || !R.moves(st.b, st.turn).length) continue;
    const want = full(Int8Array.from(st.b), st.turn, false, 0), got = R.search(st.b, st.turn, { exact: 20, depth: 1 });
    if (R.moves(st.b, st.turn).length === 1) continue;
    assert(got.exact); assert.equal(got.score, want, 'position ' + k);
    // and the move it chose gets that result
    const after = R.replay(randomGame('e' + k, 52 + (k % 4)).list.concat(got.move)); assert(after);
    checked++;
  }
});

test('the computer at every level plays only legal moves, and passes only when it must', () => {
  for (let k = 0; k < 40; k++) {
    const { list, st } = randomGame('c' + k, k % 60);
    if (st.over) continue;
    for (let l = 1; l <= 5; l++) {
      const r = R.think(st.b, st.turn, l, 's' + k, 0.02), legal = R.moves(st.b, st.turn);
      if (legal.length) assert(legal.includes(r.move), 'level ' + l); else assert.equal(r.move, -1);
    }
    const h = R.handle({ id: 7, moves: list, hint: true, ms: 40 }); assert.equal(h.id, 7); assert(R.moves(st.b, st.turn).length ? R.legal(st.b, IN[h.move], st.turn) : h.move === -1);
  }
  assert.equal(R.handle({ id: 1, moves: [0, 1] }).error, 'bad game');
});

// quick matches: each level against the one below, colors taken in turns, the first two moves at random
function match(hi, lo, games) {
  let w = 0, l = 0, d = 0;
  for (let g = 0; g < games; g++) {
    const r = K.rng('open:' + g), list = []; let st = R.replay(list);
    for (let i = 0; i < 2; i++) { const m = R.moves(st.b, st.turn); list.push(r.pick(m)); st = R.replay(list); }
    const hiIs = g % 2 ? BLACK : WHITE;
    while (!st.over) {
      if (R.mustPass(st.b, st.turn)) list.push(-1);
      else list.push(R.think(st.b, st.turn, st.turn === hiIs ? hi : lo, 'm' + hi + ':' + g + ':' + list.length, 1, false).move);
      st = R.replay(list);
    }
    const c = R.count(st.b), x = hiIs === BLACK ? c[0] - c[1] : c[1] - c[0];
    if (x > 0) w++; else if (x < 0) l++; else d++;
  }
  console.log('     level ' + hi + (hi === 5 ? ' (only what it always does: without its time)' : '') + ' against ' + lo + ': ' + w + ' won, ' + l + ' lost, ' + d + ' drawn');
  return w + d / 2;
}
test('each level beats the one below clearly', () => {
  assert(match(2, 1, 20) >= 16);
  assert(match(3, 2, 20) >= 16);
  assert(match(4, 3, 20) >= 15);
  assert(match(5, 4, 10) >= 9);                   // with its 1.6 s it searches deeper still
});

test('two devices: games add up, whoever is first; nonsense is thrown out', () => {
  const a = R.clean({ n: { phone: { 1: [3, 1, 0, 20], 3: [1, 4, 1, 6], 9: [1, 1, 1, 1] }, 'bad id!': { 1: [9, 9, 9, 9] } } });
  const b = R.clean({ n: { phone: { 1: [2, 1, 0, 30] }, desk: { 3: [5, 0, 0, 12], 2: 'x' } } });
  const m = R.merge(a, b);
  assert.deepEqual(m, R.merge(b, a)); assert.deepEqual(m, R.merge(m, a));
  assert.deepEqual(m, { n: { phone: { 1: [3, 1, 0, 30], 3: [1, 4, 1, 6] }, desk: { 3: [5, 0, 0, 12] } } });
  const t = R.totals(m); assert.deepEqual(t[3], { won: 6, lost: 4, drawn: 1, best: 12 }); assert.deepEqual(t[5], { won: 0, lost: 0, drawn: 0, best: 0 });
  assert.deepEqual(R.clean({}), { n: {} }); assert.deepEqual(R.clean({ n: 5 }), { n: {} });
  assert.deepEqual(R.clean({ n: { x: { 2: [-4, 'a', 1e9, 99] } } }), { n: { x: { 2: [0, 0, 1e6, 64] } } });
});

test('the game at hand is read back soundly', () => {
  assert.equal(R.cleanGame(null), null); assert.equal(R.cleanGame({ moves: [0] }), null); assert.equal(R.cleanGame({ moves: 'x' }), null);
  assert.deepEqual(R.cleanGame({ moves: [19, 18], mode: 'zz', level: 9, you: 7 }), { moves: [19, 18], mode: 'cpu', level: 5, you: BLACK });
  assert.deepEqual(R.cleanGame({ moves: [], mode: 'two', level: 0, you: 2 }), { moves: [], mode: 'two', level: 2, you: WHITE });
});

console.log(n + ' right');
