/* Tilt Maze without a page — run with: node txt/widgets/tiltmaze/tiltmaze.test.js
 * Levels (the same every time, closed all around, every cell reachable, holes never where the ball
 * must go, each door a true gate with its button before it), a simple controller that rolls through
 * every level from 1 to 60 without a fall, no tunneling at top speed, holes and checkpoints, doors,
 * and what is kept. */
'use strict';
const assert = require('assert');
const G = require('./tiltmaze.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const key = p => p[0] + ',' + p[1];
// cells reachable from the start, with doors shut (all, or those given) or open
function reach(L, shut, avoid) {
  const c = L.cols, seen = new Set([key(L.start)]), q = [L.start];
  const wall = (k, i) => (k === 'h' ? L.hw : L.vw)[i] || (shut && L.doors.some((d, j) => shut[j] && d.e === k && d.i === i));
  for (let h = 0; h < q.length; h++) {
    const [x, y] = q[h];
    [[x - 1, y, 'v', y * (c + 1) + x], [x + 1, y, 'v', y * (c + 1) + x + 1], [x, y - 1, 'h', y * c + x], [x, y + 1, 'h', (y + 1) * c + x]].forEach(([a, b, k, i]) => {
      if (a < 0 || b < 0 || a >= c || b >= L.rows || wall(k, i) || seen.has(a + ',' + b) || (avoid && avoid.has(a + ',' + b))) return;
      seen.add(a + ',' + b); q.push([a, b]);
    });
  }
  return seen;
}

test('levels 1 to 60: the same every time, closed around, all reachable, growing', () => {
  for (let i = 1; i <= 60; i++) {
    const L = G.level(i), c = L.cols;
    if (i % 10 === 0) assert.deepEqual(G.level(i), L);
    for (let x = 0; x < c; x++) assert(L.hw[x] && L.hw[L.rows * c + x], 'closed above and below');
    for (let y = 0; y < L.rows; y++) assert(L.vw[y * (c + 1)] && L.vw[y * (c + 1) + c], 'closed left and right');
    assert.equal(reach(L).size, c * L.rows, 'level ' + i + ': every cell can be reached');
    assert(L.route.length >= 4 && key(L.route[0]) === key(L.start) && key(L.route[L.route.length - 1]) === key(L.goal));
    if (i <= 3) assert(!L.holes.length && !L.doors.length, 'the first ones without holes');
    if (i >= 6) assert(L.holes.length > 0, 'holes from level 6 at the latest');
    if (i >= 9) assert(L.doors.length > 0, 'doors from level 9');
  }
  const a = G.level(1), b = G.level(30); assert(a.cols * a.rows <= 24 && b.cols * b.rows >= 250);
});

test('holes lie beside the way, never on it, never on the way to a button', () => {
  let beside = 0, all = 0;
  for (let i = 4; i <= 60; i++) {
    const L = G.level(i), route = new Set(L.route.map(key)), buttons = new Set(L.doors.map(d => key(d.b)));
    L.holes.forEach(h => { all++; assert(!route.has(key(h)) && !buttons.has(key(h)) && key(h) !== key(L.start) && key(h) !== key(L.goal), 'level ' + i);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => route.has((h[0] + d[0]) + ',' + (h[1] + d[1])))) beside++; });
    // with the holes as walls, the goal and every button can still be reached
    const ok = reach(L, null, new Set(L.holes.map(key)));
    assert(ok.has(key(L.goal)) && L.doors.every(d => ok.has(key(d.b))), 'level ' + i + ': goal and buttons reachable around the holes');
  }
  assert(beside / all > 0.6, Math.round(beside / all * 100) + '% of the holes are next to the way');
});

test('each door is a true gate, its button before it', () => {
  for (let i = 9; i <= 60; i++) {
    const L = G.level(i), shut = L.doors.map(() => true);
    assert(!reach(L, shut).has(key(L.goal)), 'level ' + i + ': no way around the doors');
    // the buttons, one after the other: each reachable with the later doors still shut
    L.doors.forEach((d, j) => { const s = L.doors.map((x, k) => k >= j); assert(reach(L, s).has(key(d.b)), 'level ' + i + ': button ' + (j + 1) + ' before its door'); });
  }
});

test('a simple controller rolls through levels 1 to 60 without a fall, within the goal time', () => {
  let sum = 0, par = 0;
  for (let i = 1; i <= 60; i++) {
    const L = G.level(i), W = G.autoplay(L, 300);
    assert.equal(W.mode, 'won', 'level ' + i + ' not reached');
    assert.equal(W.falls, 0, 'level ' + i + ': ' + W.falls + ' falls');
    assert(W.t < L.par, 'level ' + i + ': ' + W.t.toFixed(1) + ' s for a goal of ' + L.par);
    assert(W.open.every(Boolean));
    sum += W.t; par += L.par;
  }
  console.log('     the controller needs ' + Math.round(sum / par * 100) + '% of the goal time');
});

test('no tunneling: shaken at top speed, the ball never enters a wall or leaves the maze', () => {
  const r = K.rng('shake');
  for (const lv of [1, 7, 15, 33]) {
    const L = G.level(lv), W = G.world(L); L.holes.length = 0; L.doors.length = 0; W.open = [];
    let ax = 1, ay = 0, fast = 0;
    for (let i = 0; i < 240 * 40; i++) {
      if (i % 50 === 0) { ax = r() * 2 - 1; ay = r() * 2 - 1; }
      G.step(W, ax, ay);
      if (Math.hypot(W.vx, W.vy) > G.VMAX * 0.6) fast++;
      for (const b of G.walls(W, W.x, W.y)) assert(Math.hypot(W.x - K.clamp(W.x, b[0], b[2]), W.y - K.clamp(W.y, b[1], b[3])) > G.BALL - 1e-3, 'in a wall');
      assert(W.x > 0 && W.y > 0 && W.x < L.cols && W.y < L.rows);
      assert(Math.hypot(W.vx, W.vy) <= G.VMAX + 1e-9);
    }
    assert(fast > 20, 'it went fast now and then');
  }
  // one step at top speed is far shorter than ball and wall together
  assert(G.VMAX * G.DT < G.BALL + G.THICK);
});

test('a hole: the ball falls, counts, and is back at the checkpoint a moment later', () => {
  const L = G.level(8), W = G.world(L), h = L.holes[0];
  W.x = h[0] + 0.5 + 0.45; W.y = h[1] + 0.5; W.vx = -2; W.vy = 0;
  let ev = [], t = 0; while (W.mode !== 'fall' && t++ < 240) ev = G.step(W, -0.2, 0);
  assert.equal(W.mode, 'fall'); assert.equal(W.falls, 1); assert(ev.some(e => e.k === 'fall'));
  for (let i = 0; i < 0.5 / G.DT; i++) G.step(W, 0, 0);
  assert.equal(W.mode, 'roll'); assert.deepEqual([W.x, W.y], W.cp); assert.deepEqual(W.cp, [L.start[0] + 0.5, L.start[1] + 0.5]); assert.equal(W.vx, 0);
  // the rim draws a passing ball in a little
  const c = L.cols, free = [[1, 0, L.vw[h[1] * (c + 1) + h[0] + 1]], [-1, 0, L.vw[h[1] * (c + 1) + h[0]]], [0, 1, L.hw[(h[1] + 1) * c + h[0]]], [0, -1, L.hw[h[1] * c + h[0]]]].find(d => !d[2]);
  const V = G.world(L); V.x = h[0] + 0.5 + free[0] * 0.42; V.y = h[1] + 0.5 + free[1] * 0.42; G.step(V, 0, 0);
  assert(V.mode === 'roll' && V.vx * free[0] + V.vy * free[1] < 0, 'drawn toward the hole');
});

test('a button opens its door and becomes the checkpoint; a shut door holds the ball', () => {
  const L = G.level(12), d = L.doors[0], W = G.world(L);
  const x0 = d.e === 'h' ? d.i % L.cols : d.i % (L.cols + 1), y0 = d.e === 'h' ? Math.floor(d.i / L.cols) : Math.floor(d.i / (L.cols + 1));
  // just before the door, pushed into it for two seconds
  if (d.e === 'h') { W.x = x0 + 0.5; W.y = y0 - 0.4; } else { W.x = x0 - 0.4; W.y = y0 + 0.5; }
  const before = d.e === 'h' ? W.y : W.x;
  for (let i = 0; i < 480; i++) G.step(W, d.e === 'h' ? 0 : 1, d.e === 'h' ? 1 : 0);
  assert(Math.abs((d.e === 'h' ? W.y : W.x) - before) < 0.4 && (d.e === 'h' ? W.y : W.x) < (d.e === 'h' ? y0 : x0), 'held by the door');
  W.x = d.b[0] + 0.5; W.y = d.b[1] + 0.5; const ev = G.step(W, 0, 0);
  assert(ev.some(e => e.k === 'button') && W.open[0] && W.cp[0] === d.b[0] + 0.5);
  if (d.e === 'h') { W.x = x0 + 0.5; W.y = y0 - 0.4; } else { W.x = x0 - 0.4; W.y = y0 + 0.5; }
  W.vx = W.vy = 0;
  for (let i = 0; i < 240; i++) G.step(W, d.e === 'h' ? 0 : 1, d.e === 'h' ? 1 : 0);
  assert((d.e === 'h' ? W.y : W.x) > (d.e === 'h' ? y0 : x0) + 0.2, 'through the open door');
});

test('stars, and what is kept: two devices in either order, nonsense thrown out', () => {
  assert.equal(G.stars(10, 0, 12), 3); assert.equal(G.stars(13, 0, 12), 2); assert.equal(G.stars(10, 1, 12), 2); assert.equal(G.stars(10, 3, 12), 1); assert.equal(G.stars(30, 0, 12), 1);
  const a = G.clean({ at: 7, best: { 1: [9000, 0, 3], 2: [20000, 2, 1], x: [1, 1, 1], 3: 'no' } }), b = G.clean({ at: 5, best: { 2: [25000, 0, 2], 4: [8000, 1, 9] } });
  assert.deepEqual(G.merge(a, b), G.merge(b, a));
  assert.deepEqual(G.merge(a, b), { at: 7, best: { 1: [9000, 0, 3], 2: [20000, 0, 2], 4: [8000, 1, 3] } });
  assert.deepEqual(G.clean({}), { at: 1, best: {} });
  assert.equal(G.clean({ at: 1e12 }).at, 99999, 'a level number from damaged data stays small (the Levels sheet draws one cell for each)');
  const L = G.level(5);
  assert.equal(G.cleanRun(null, L), null); assert.equal(G.cleanRun({ n: 4 }, L), null);
  const W = G.cleanRun({ n: 5, x: 'a', y: 1e9, falls: -4, t: NaN, open: 'x', cp: [1e9, -1] }, L);
  assert(W.x === L.start[0] + 0.5 && W.y <= L.rows - G.BALL && W.falls === 0 && W.t === 0);
  const inWall = G.cleanRun({ n: 5, x: 0.1, y: 1.5 }, L); assert.deepEqual([inWall.x, inWall.y], inWall.cp, 'a ball in a wall goes back');
});

console.log(n + ' right');
