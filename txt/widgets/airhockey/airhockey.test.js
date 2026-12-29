/* Air Hockey without a page — run with: node txt/widgets/airhockey/airhockey.test.js
 * The swept touch, paddles of any speed against the puck (it never passes through), the rail and its
 * round corners, goals and posts, the nudge out of a corner, long random play against the invariants,
 * the same match from the same seed, the computer's ladder in fast matches, and what is kept. */
'use strict';
const assert = require('assert');
const G = require('./airhockey.js');
const K = require('../../core/widget-kit.js');
const { W, H, PR, MR, R, DT, VMAX } = G;
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const len = (x, y) => Math.hypot(x, y);
const run = (S, steps, fn) => { const ev = []; for (let i = 0; i < steps; i++) { if (fn) fn(i); ev.push(...G.step(S)); } return ev; };
// the puck alone: paddles parked in their corners, far away
const alone = () => { const S = G.game(); S.m[0].x = S.m[0].tx = MR + 1; S.m[0].y = S.m[0].ty = H - MR - 30; S.m[1].x = S.m[1].tx = W - MR - 1; S.m[1].y = S.m[1].ty = MR + 30; return S; };

test('the swept touch: when a moving puck meets a paddle', () => {
  assert.equal(G.touch(0, 100, 0, -100), (100 - R) / 100);            // head on
  assert.equal(G.touch(0, 100, 0, 100), -1);                          // going away
  assert.equal(G.touch(100, 100, 0, -300), -1);                       // passing by
  assert.equal(G.touch(0, R - 1, 5, 5), 0);                           // already touching
  assert.equal(G.touch(0, 500, 0, -100), -1);                         // too far for one step
  const t = G.touch(30, 80, -40, -90); assert(t > 0 && t < 1); assert(Math.abs(len(30 - 40 * t, 80 - 90 * t) - R) < 1e-9);
});

test('a paddle of any speed never passes through the puck', () => {
  const r = K.rng('fast');
  let hits = 0;
  for (let k = 0; k < 600; k++) {
    const S = alone(), m = S.m[0], fast = [G.MALLET, 6000, 40000][k % 3];
    S.p.x = 60 + r() * 180; S.p.y = H / 2 + 90 + r() * 120; S.p.vx = (r() - 0.5) * 400; S.p.vy = (r() - 0.5) * 400;
    const a = r() * Math.PI * 2, d = R + 20 + r() * 90;
    const st = G.region(0, S.p.x + Math.cos(a) * d, S.p.y + Math.sin(a) * d); m.x = st[0]; m.y = st[1];
    const ux = S.p.x - m.x, uy = S.p.y - m.y, u = len(ux, uy);
    m.tx = m.x + ux / u * 400; m.ty = m.y + uy / u * 400; m.max = fast;
    let hit = false;
    for (let i = 0; i < 40; i++) {
      const ev = G.step(S);
      if (ev.some(e => e.k === 'hit')) hit = true;
      if (!S.p.out) assert(len(S.p.x - m.x, S.p.y - m.y) > R - 0.6, 'overlap at ' + fast + ' u/s: ' + len(S.p.x - m.x, S.p.y - m.y));
      assert(len(S.p.vx, S.p.vy) <= VMAX + 1e-6);
    }
    if (hit) hits++;
  }
  assert(hits > 500, 'hit ' + hits + ' of 600');
});

test('the paddle’s speed goes into the puck, never above the top speed', () => {
  for (const v of [300, 900, 2000, 9000]) {
    const S = alone(), m = S.m[0];
    S.p.x = W / 2; S.p.y = H * 0.62; m.x = W / 2; m.y = H * 0.62 + R + 30; m.tx = W / 2; m.ty = H / 2; m.max = v;
    run(S, 30);
    const sp = len(S.p.vx, S.p.vy);
    assert(S.p.vy < 0 && Math.abs(S.p.vx) < 1e-6, 'straight up');
    assert(sp > Math.min(VMAX * 0.95, v * 1.5) && sp <= VMAX + 1e-6, v + ' → ' + sp);
  }
});

test('lively walls and round corners: the puck comes back, a little slower', () => {
  const S = alone(); S.p.x = W / 2; S.p.y = H * 0.4; S.p.vx = -900; S.p.vy = 0;
  const ev = run(S, 120);
  assert(ev.some(e => e.k === 'wall') && S.p.vx > 0 && S.p.vx < 900 && S.p.vx > 700);
  // into a corner at 45°: out of it again, and inside the rounded rail all the time
  const T = alone(); T.p.x = 120; T.p.y = 120; T.p.vx = -800; T.p.vy = -800;
  let out = null;
  run(T, 240, () => { const c = G.corner(T.p.x, T.p.y, PR); assert(len(c[0] - T.p.x, c[1] - T.p.y) < 1e-6, 'inside the corner'); if (!out && T.ev.some(e => e.k === 'wall')) out = [T.p.vx, T.p.vy]; });
  assert(out && out[0] > 0 && out[1] > 0, 'straight back out of the corner');
});

test('goals go in the mouth; the posts and the rail beside it bounce', () => {
  const S = alone(); S.p.x = W / 2 + 20; S.p.y = H / 2 - 40; S.p.vy = -1000;
  let ev = run(S, 200); const g = ev.find(e => e.k === 'goal'); assert(g && g.i === 0, 'goal for the bottom player');
  const T = alone(); T.p.x = W / 2; T.p.y = H / 2 + 40; T.p.vy = 1100;
  ev = run(T, 200); assert(ev.find(e => e.k === 'goal').i === 1, 'goal for the top player');
  const U = alone(); U.p.x = W / 2 - G.GOAL / 2 - PR - 3; U.p.y = H / 2; U.p.vy = -1000;
  ev = run(U, 200); assert(!ev.some(e => e.k === 'goal') && U.p.vy > 0, 'beside the mouth it bounces');
  const V = alone(); V.p.x = W / 2 - G.GOAL / 2 + 4; V.p.y = H / 2; V.p.vy = -1000;
  ev = run(V, 200); assert(!ev.some(e => e.k === 'goal') && V.p.vy > 0 && ev.some(e => e.k === 'wall'), 'on the post it bounces');
});

test('a puck resting in a corner is nudged free', () => {
  const S = alone(); const c = G.corner(2, 2, PR); S.p.x = c[0]; S.p.y = c[1];
  let t = 0; while (t < 4 / DT && len(S.p.vx, S.p.vy) < 50) { G.step(S); t++; }
  assert(t * DT > 2 && t * DT < 3, 'after ' + (t * DT).toFixed(2) + ' s');
  assert(S.p.vx > 0 && S.p.vy > 0, 'toward the middle');
});

test('long random play: inside the table, under the top speed, paddles in their halves, no overlap', () => {
  const r = K.rng('chaos'), S = G.game(); G.serve(S, 0, 0);
  let goals = 0, hits = 0;
  for (let i = 0; i < 240 * 300; i++) {
    if (i % 30 === 0) S.m.forEach((m, k) => { m.tx = r() * W; m.ty = k ? r() * H * 0.6 : H * 0.4 + r() * H * 0.6; m.max = r() < 0.2 ? 9000 : G.MALLET; });
    if (i % 2 === 0) S.m.forEach(m => { m.tx += (S.p.x - m.tx) * 0.05; m.ty += (S.p.y - m.ty) * 0.05; });
    const ev = G.step(S);
    for (const e of ev) { if (e.k === 'goal') { goals++; G.serve(S, 1 - e.i, 0); } if (e.k === 'hit') hits++; }
    const p = S.p;
    assert(isFinite(p.x) && isFinite(p.y) && isFinite(p.vx) && isFinite(p.vy));
    assert(len(p.vx, p.vy) <= VMAX + 1e-6);
    assert(p.x >= PR - 1e-6 && p.x <= W - PR + 1e-6, 'x ' + p.x);
    if (Math.abs(p.x - W / 2) > G.GOAL / 2) assert(p.y >= PR - 1e-6 && p.y <= H - PR + 1e-6, 'y ' + p.y);
    assert(S.m[0].y >= H / 2 + MR - 1e-6 && S.m[1].y <= H / 2 - MR + 1e-6, 'never over the middle');
    if (!p.out) S.m.forEach(m => assert(len(p.x - m.x, p.y - m.y) > R - 0.6, 'overlap'));
  }
  assert(goals > 5 && hits > 300, goals + ' goals, ' + hits + ' hits');
});

test('the same seed plays the same match', () => {
  assert.deepEqual(G.duel(1, 2, 3, 'same', 300), G.duel(1, 2, 3, 'same', 300));
  assert.notDeepEqual(G.duel(1, 2, 3, 'same', 300), G.duel(1, 2, 3, 'other', 300));
});

test('the computer’s ladder: each level beats the one below in fast matches to 5 (sides swapped)', () => {
  const ladder = [];
  for (let a = 1; a <= 3; a++) {
    let won = 0, ga = 0, gb = 0;
    for (let s = 0; s < 12; s++) { const flip = s % 2, r = flip ? G.duel(a - 1, a, 5, 'lad' + s, 300) : G.duel(a, a - 1, 5, 'lad' + s, 300), me = flip ? 1 : 0; if (r.win === me) won++; ga += r.s[me]; gb += r.s[1 - me]; }
    ladder.push(G.LEVELS[a].name + ' ' + won + '/12 (' + ga + ':' + gb + ')');
    assert(won >= 9, G.LEVELS[a].name + ' won ' + won + ' of 12 against ' + G.LEVELS[a - 1].name);
  }
  console.log('     ' + ladder.join(', '));
  // and it scores at all: easy against easy ends
  const e = G.duel(0, 0, 3, 'ends', 300); assert(e.win >= 0 && e.s[e.win] === 3);
});

test('the computer’s paddle glides: no jitter', () => {
  for (const lv of [0, 3]) {
    const S = G.game(), B = G.brain(lv, 'calm'), A = G.brain(1, 'other'); G.serve(S, 1, 0);
    let small = 0, turns = 0, last = null, dir = 0, run = 0;
    for (let i = 0; i < 240 * 60; i++) {
      if (i % 4 === 0) {
        G.think(A, S, 0, DT * 4); G.think(B, S, 1, DT * 4);
        const x = S.m[1].x;
        if (last != null) { const d = Math.sign(x - last); if (Math.abs(x - last) > 0.05 && d) { if (dir && d !== dir) { turns++; if (run < 2) small++; run = 0; } dir = d; run += Math.abs(x - last); } }
        last = x;
      }
      for (const e of G.step(S)) if (e.k === 'goal') G.serve(S, 1 - e.i, 0);
    }
    // a turn after less than 2 units of movement is a shiver
    if (lv === 3) console.log('     ' + small + ' shivers in ' + turns + ' turns'); assert(small < turns * 0.15 + 3, G.LEVELS[lv].name + ': ' + small + ' shivers in ' + turns + ' turns');
  }
});

test('kept data: wins and losses of two devices, in either order; nonsense is thrown out', () => {
  const a = G.clean({ w: [3, 1, 0, 0], l: [0, 2, 5, 'x'], two: 4 }), b = G.clean({ w: [1, 4], l: [1, 1, 6, 1], two: 2, extra: 1 });
  assert.deepEqual(G.merge(a, b), G.merge(b, a));
  assert.deepEqual(G.merge(a, b), { w: [3, 4, 0, 0], l: [1, 2, 6, 1], two: 4 });
  assert.deepEqual(G.clean({}), { w: [0, 0, 0, 0], l: [0, 0, 0, 0], two: 0 });
  assert.deepEqual(G.clean({ w: 'x', l: null, two: -3 }), G.clean({}));
  const m = G.cleanMatch({ two: 1, lvl: 9, to: 6, s: [99, -2], p: { x: 'a', y: 1e9, vx: 1e9 }, m: [{ x: 150, y: 10 }, null] });
  assert.equal(m.lvl, 3); assert.equal(m.to, 7); assert.deepEqual(m.s, [6, 0]); assert.equal(m.p.vx, VMAX); assert.equal(m.p.y, H - PR);
  assert(m.m[0].y >= H / 2 + MR, 'a paddle put back into its half');
  assert.equal(G.cleanMatch(null), null); assert.equal(G.cleanMatch('x'), null);
});

console.log(n + ' right');
