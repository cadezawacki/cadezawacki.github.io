// node txt/widgets/blockfit/blockfit.test.js — the rules, dealing, points and kept data of Block Fit
const assert = require('assert');
const B = require('./blockfit.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const { PIECES, MODES } = B;
const board = (rows) => rows.join('').split('').map(c => (c === '#' ? 1 : 0));

test('the pieces: all different, each in one piece, 1 to 9 cells', () => {
  const seen = new Set();
  PIECES.forEach(p => {
    const key = p.cells.map(c => c.join(',')).sort().join(';'); assert(!seen.has(key), 'twice: ' + p.id); seen.add(key);
    assert(p.cells.length >= 1 && p.cells.length <= 9);
    const all = new Set(p.cells.map(c => c.join(','))), got = new Set([p.cells[0].join(',')]), todo = [p.cells[0]];
    while (todo.length) { const [x, y] = todo.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const k = (x + dx) + ',' + (y + dy); if (all.has(k) && !got.has(k)) { got.add(k); todo.push([x + dx, y + dy]); } }); }
    assert.strictEqual(got.size, all.size, 'in pieces: ' + p.id);
    assert(p.cells.some(c => c[0] === 0) && p.cells.some(c => c[1] === 0) && p.cells.every(c => c[0] < p.w && c[1] < p.h));
  });
  assert(PIECES.length >= 30);
});

test('full rows, columns, and boxes on Squares only', () => {
  const n8 = 8, b = Array(64).fill(0);
  for (let x = 0; x < 7; x++) b[3 * 8 + x] = 1;
  for (let y = 0; y < 8; y++) if (y !== 3) b[y * 8 + 7] = 1;
  const r = B.put(b, n8, false, PIECES[0], 7, 3);
  assert.deepStrictEqual(r.lines.map(l => l.kind + l.i).sort(), ['col7', 'row3']);
  assert.strictEqual(r.gone.length, 15); assert(r.b.every(v => v === 0));
  assert(!B.fits(b, n8, PIECES[0], 0, 3)); assert(B.fits(b, n8, PIECES[0], 0, 0)); assert(!B.fits(b, n8, PIECES[3], 6, 0));
  const q = Array(81).fill(0); [0, 1, 2, 9, 10, 11, 18, 19].forEach(c => { q[c] = 1; });
  const s = B.put(q, 9, true, PIECES[0], 2, 2); assert.deepStrictEqual(s.lines.map(l => l.kind + l.i), ['box0']);
  const l = B.put(q.slice(0, 64), 8, false, PIECES[0], 2, 2); assert.strictEqual(l.lines.length, 0);
});

// an independent search: every order, every place, no budget
function brute(b, nn, boxes, ps) {
  if (!ps.length) return true;
  for (let k = 0; k < ps.length; k++) for (let y = 0; y < nn; y++) for (let x = 0; x < nn; x++) {
    if (!B.fits(b, nn, ps[k], x, y)) continue;
    if (brute(B.put(b, nn, boxes, ps[k], x, y).b, nn, boxes, ps.filter((p, i) => i !== k))) return true;
  }
  return false;
}
test('can all three go: the search agrees with trying everything, and its moves are real', () => {
  let yes = 0;
  for (let t = 0; t < 400; t++) {
    const r = K.rng('pa' + t), boxes = t % 2 === 1, nn = boxes ? 9 : 8, fill = 0.45 + r() * 0.35;
    const b = Array.from({ length: nn * nn }, () => (r() < fill ? 1 : 0)), ps = [r.pick(PIECES), r.pick(PIECES), r.pick(PIECES)];
    const w = B.placeAll(b, nn, boxes, ps, 1e7), x = brute(b, nn, boxes, ps);
    assert.strictEqual(!!w, x, 'case ' + t);
    if (w) { yes++; let bb = b; const left = ps.map(p => p.id); w.forEach(([id, px, py]) => { assert(B.fits(bb, nn, PIECES[id], px, py)); bb = B.put(bb, nn, boxes, PIECES[id], px, py).b; left.splice(left.indexOf(id), 1); }); assert.strictEqual(left.length, 0); }
  }
  assert(yes > 60 && yes < 380, yes);
});

// a player who follows the plan of the dealer, or plays at random among the moves that keep the hand placeable
function playOut(mode, seed, limit) {
  const G = B.newGame(mode, seed), { n: nn, boxes } = MODES[mode], r = K.rng('p' + seed);
  let worst = 0, deals = 1, guaranteed = 0;
  while (!G.over && G.mv < limit) {
    const hand = G.hand.map((id, slot) => ({ id, slot })).filter(h => h.id >= 0);
    const plan = B.placeAll(G.b, nn, boxes, hand.map(h => PIECES[h.id]), 1e6);
    assert(plan, mode + ' ' + seed + ': the hand cannot all be placed (move ' + G.mv + ')');
    // of the moves that keep the rest placeable, a random one (the plan's first move is always among them)
    const opts = [];
    hand.forEach(h => B.spots(G.b, nn, PIECES[h.id]).forEach(([x, y]) => opts.push([h.slot, x, y])));
    let mv = null;
    for (const o of r.shuffle(opts).slice(0, 12)) { const g2 = JSON.parse(JSON.stringify(G)); B.move(g2, o[0], o[1], o[2]); const rest = g2.hand.filter(id => id >= 0).map(id => PIECES[id]); if (!rest.length || B.placeAll(g2.b, nn, boxes, rest, 1e5)) { mv = o; break; } }
    if (!mv) { const [id, x, y] = plan[0]; mv = [hand.find(h => h.id === id).slot, x, y]; }
    assert(B.move(G, mv[0], mv[1], mv[2]).ok);
    if (G.hand.every(h => h < 0)) {
      const it = B.dealer(G); let s;
      do { const a = performance.now(); s = it.next(); worst = Math.max(worst, performance.now() - a); } while (!s.done);
      B.refill(G, s.value); deals++;
      const possible = brute(G.b, nn, boxes, [PIECES[0], PIECES[0], PIECES[0]]);
      if (possible) { guaranteed++; assert(B.placeAll(G.b, nn, boxes, G.hand.map(id => PIECES[id]), 1e7), mode + ' ' + seed + ': a deal that cannot all go'); }
      else G.over = !B.canMove(G);
    }
  }
  return { G, worst, deals, guaranteed };
}
test('dealing: the three can always all be placed (when anything can), quickly', () => {
  let worst = 0, deals = 0, moves = 0, scores = [];
  for (const mode of ['lines', 'squares']) for (let g = 0; g < 10; g++) {
    const r = playOut(mode, mode + g, 240); worst = Math.max(worst, r.worst); deals += r.deals; moves += r.G.mv; scores.push(r.G.sc);
  }
  console.log('     ' + deals + ' deals, ' + moves + ' moves; scores ' + Math.min(...scores) + '–' + Math.max(...scores) + '; the longest step ' + worst.toFixed(1) + ' ms');
  assert(worst < 40, worst);
});

test('harder as the score grows: bigger pieces more often', () => {
  const avg = sc => { const G = { mode: 'lines', seed: 'h', k: 0, b: Array(64).fill(0), sc }; let s = 0; for (let k = 0; k < 400; k++) { G.k = k; s += B.deal(G).reduce((a, id) => a + PIECES[id].cells.length, 0); } return s / 1200; };
  const lo = avg(0), hi = avg(5000);
  console.log('     cells a piece: ' + lo.toFixed(2) + ' at the start, ' + hi.toFixed(2) + ' at 5,000 points');
  assert(hi > lo + 0.6);
});

test('seeded: the same seed and moves give the same deals; a kept game goes on the same', () => {
  const a = B.newGame('squares', 'same'), b = B.newGame('squares', 'same');
  assert.deepStrictEqual(a.hand, b.hand);
  for (let k = 0; k < 30 && !a.over; k++) {
    const slot = a.hand.findIndex(id => id >= 0), sp = B.spots(a.b, 9, PIECES[a.hand[slot]]);
    if (!sp.length) break;
    B.move(a, slot, sp[0][0], sp[0][1]); B.move(b, slot, sp[0][0], sp[0][1]);
    if (a.hand.every(h => h < 0)) {
      const c = B.cleanGame(JSON.parse(JSON.stringify(b)), 'squares');
      B.refill(a, B.deal(a)); B.refill(b, B.deal(b));
      assert.deepStrictEqual(c.hand, b.hand, 'kept and dealt again: the same');
    }
    assert.deepStrictEqual(a, b);
  }
  assert.notDeepStrictEqual(B.newGame('lines', B.dailySeed('2026-12-28')).hand.concat(B.newGame('lines', B.dailySeed('2026-12-29')).hand).length, 0);
  assert.deepStrictEqual(B.newGame('lines', B.dailySeed('2026-12-29')).hand, B.newGame('lines', B.dailySeed('2026-12-29')).hand);
});

test('points: cells, lines at once, and a streak of clearing moves', () => {
  assert.deepStrictEqual([1, 2, 3, 4].map(B.linePoints), [10, 30, 60, 100]);
  assert.strictEqual(B.score(4, 0, 1), 4); assert.strictEqual(B.score(3, 1, 1), 13); assert.strictEqual(B.score(3, 2, 3), 63);
  const G = B.newGame('lines', 'pts'); G.b = board(['#######.', '#######.', '........', '........', '........', '........', '........', '........']); G.hand = [2, 0, 0];
  let r = B.move(G, 0, 7, 0); assert.strictEqual(r.lines.length, 2); assert.strictEqual(r.pts, 32); assert.strictEqual(G.st, 1); assert.strictEqual(G.ln, 2);
  G.b = board(['#######.', '........', '........', '........', '........', '........', '........', '........']);
  r = B.move(G, 1, 7, 0); assert.strictEqual(G.st, 2); assert.strictEqual(r.pts, 1 + 15); assert.strictEqual(G.top, 2);
  B.move(G, 2, 3, 4); assert.strictEqual(G.st, 2); assert.strictEqual(G.miss, 1);   // one move without a clear: the streak holds
  G.hand = [0, 0, 0]; B.move(G, 0, 0, 7); B.move(G, 1, 1, 7); assert.strictEqual(G.miss, 0); assert.strictEqual(G.st, 0);   // the third: gone
  assert(!B.move(G, 0, 0, 0).ok, 'an empty slot');
});

test('undo: three a game, exactly as it was', () => {
  const G = B.newGame('lines', 'undo'), first = JSON.stringify({ b: G.b, hand: G.hand, sc: G.sc });
  const play = () => { const slot = G.hand.findIndex(id => id >= 0), sp = B.spots(G.b, 8, PIECES[G.hand[slot]]); B.move(G, slot, sp[0][0], sp[0][1]); if (G.hand.every(h => h < 0)) B.refill(G, B.deal(G)); };
  play(); assert(B.undo(G)); assert.strictEqual(JSON.stringify({ b: G.b, hand: G.hand, sc: G.sc }), first); assert.strictEqual(G.undo, 2);
  for (let k = 0; k < 5; k++) play();
  assert(B.undo(G)); assert(B.undo(G)); assert.strictEqual(G.undo, 0); assert(!B.undo(G), 'no more');
  G.over = true; assert(!B.undo(G));
});

test('kept things: games and bests checked on the way in; two devices merge either way', () => {
  const G = B.newGame('squares', 'keep'); G.sc = 120;
  assert.deepStrictEqual(B.cleanGame(JSON.parse(JSON.stringify(G)), 'squares'), JSON.parse(JSON.stringify(G)));
  for (const junk of [null, 5, {}, { seed: 'x', b: [1, 2], hand: [0, 0, 0] }, { seed: 7, b: Array(81).fill(0), hand: [0, 0, 0] }, Object.assign({}, G, { hand: [0, 0] })]) assert.strictEqual(B.cleanGame(junk, 'squares'), null);
  const odd = B.cleanGame(Object.assign(JSON.parse(JSON.stringify(G)), { b: G.b.map(() => 'z'), hand: [99, -5, 'a'], sc: -3, undo: 9, snaps: ['{', 4] }), 'squares');
  assert(odd.b.every(v => v === 0) && odd.sc === 0 && odd.undo === 3 && odd.snaps.length === 0 && odd.hand.every(v => v >= -1 && v < PIECES.length));
  const a = B.clean({ b: { lines: 900, squares: 'x' }, d: { '2026-12-01': 300, bad: 5 }, g: 4 }), b = B.clean({ b: { lines: 400, squares: 1200 }, d: { '2026-12-01': 500, '2026-12-02': 0 }, g: 9 });
  assert.deepStrictEqual(a, { b: { lines: 900, squares: 0 }, d: { '2026-12-01': 300 }, g: 4 });
  assert.deepStrictEqual(B.merge(a, b), B.merge(b, a));
  assert.deepStrictEqual(B.merge(a, b), { b: { lines: 900, squares: 1200 }, d: { '2026-12-01': 500, '2026-12-02': 0 }, g: 9 });
  assert.deepStrictEqual(B.clean(B.merge(a, b)), B.merge(a, b));
  for (const junk of [{}, { b: [], d: [], g: 'x' }, { b: { lines: -4 }, d: { '2026-01-01': 'a' } }]) { const c = B.clean(junk); assert.strictEqual(c.b.lines, 0); assert.deepStrictEqual(c.d, {}); }
});

test('a kept game: damaged steps of Undo are mended too; kept while dealing, the next three come and count', () => {
  const G = B.newGame('lines', 'mend'), raw = JSON.parse(JSON.stringify(G));
  raw.snaps = [JSON.stringify({ k: 'a', b: Array(64).fill('zz'), hand: [99, 'q', null], sc: 'NaN' })];
  const c = B.cleanGame(raw, 'lines');
  assert(B.undo(c));
  assert(c.b.every(v => v === 0) && c.hand.every(id => id >= -1 && id < PIECES.length) && c.sc === 0 && c.k >= 1);
  assert.doesNotThrow(() => B.canMove(c));
  // all three placed, closed before the next three were dealt: they come on opening, as they would have
  const A = B.newGame('lines', 'blockfit:day:2026-12-29');
  for (let s = 0; s < 3; s++) { const sp = B.spots(A.b, 8, PIECES[A.hand[s]])[0]; B.move(A, s, sp[0], sp[1]); }
  const kept = B.cleanGame(JSON.parse(JSON.stringify(A)), 'lines');
  B.refill(A, B.deal(A));
  assert.deepStrictEqual([kept.k, kept.hand], [A.k, A.hand]);
});

console.log(n + ' right');
