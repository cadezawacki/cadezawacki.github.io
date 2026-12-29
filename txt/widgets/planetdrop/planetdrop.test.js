/* Planet Drop without a page — run with: node txt/widgets/planetdrop/planetdrop.test.js
 * The physics against what must always hold over thousands of drops (nothing leaves the box, no overlap
 * to see, piles come to rest, two alike never stay touching), the same game from the same seed and drops,
 * merges, Suns, the end, Shake, what is kept of a game and what two devices keep. */
'use strict';
const assert = require('assert');
const P = require('./planetdrop.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 800 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const energy = G => G.bodies.reduce((s, b) => s + b.r * b.r * (b.vx * b.vx + b.vy * b.vy), 0);
const inside = (G, label) => G.bodies.forEach(b => { assert(b.x >= b.r - 1e-9 && b.x <= P.W - b.r + 1e-9 && b.y <= P.H - b.r + 1e-9, label + ': outside the box'); assert(isFinite(b.x) && isFinite(b.y)); });
function overlap(G) { let m = 0, same = 0; const bs = G.bodies; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j], o = a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y); if (o > m) m = o; if (a.k === b.k && o > 0.002) same++; } return { m, same }; }
const put = (G, k, x) => { G.cur = k; return P.drop(G, x); };

test('eleven bodies, each larger than the one before, up to the Sun', () => {
  assert.deepEqual(P.BODIES, ['Pluto', 'Moon', 'Mercury', 'Mars', 'Venus', 'Earth', 'Neptune', 'Uranus', 'Saturn', 'Jupiter', 'Sun']);
  for (let k = 1; k < 11; k++) assert(P.R[k] > P.R[k - 1]);
  assert(P.R[P.SUN] * 2 < P.W * 0.6 && P.R[P.SUN] * 2 > P.W * 0.5);
  assert.deepEqual([0, 1, 9].map(P.POINTS), [1, 3, 55]);
  const G = P.start('x'); for (let i = 0; i < 300; i++) { const k = G.cur; assert(k >= 0 && k <= 4); P.drop(G, 5); G.bodies = []; }
});

test('a drop falls, lands on the floor, and comes to rest without bouncing away', () => {
  const G = P.start('one'), b = put(G, 2, 5);
  assert(b.y < P.LINE); let top = 0, landed = -1;
  for (let s = 0; s < 1500 && !P.resting(G); s++) { P.step(G); if (landed < 0 && b.y >= P.H - b.r - 1e-6) landed = s; if (landed >= 0) top = Math.max(top, P.H - b.r - b.y); }
  assert(P.resting(G)); assert(Math.abs(b.y - (P.H - b.r)) < 0.005); assert(top < 0.05, 'no bounce: ' + top);
  assert(landed > 30 && landed < 160, 'falls in a fraction of a second: ' + landed);
});

test('two alike that touch become the next one, at once', () => {
  const G = P.start('two');
  put(G, 0, 5); P.settle(G); put(G, 0, 5.1); let s = 0;
  while (G.bodies.length > 1 && s++ < 400) P.step(G);
  assert.equal(G.bodies.length, 1); assert.equal(G.bodies[0].k, 1); assert.equal(G.score, 3); assert.equal(G.top, 1);
  P.settle(G); assert.equal(G.bodies[0].r, P.R[1]);
  // a chain: Moon onto Moon by the wall → Mercury, which meets the Mercury next to it
  const H = P.start('chain'); put(H, 1, 0); P.settle(H); put(H, 2, 1.95); P.settle(H); put(H, 1, 0); P.settle(H);
  assert.equal(H.bodies.length, 1); assert.equal(H.bodies[0].k, 3); assert.equal(H.score, 6 + Math.round(10 * 1.5));
});

test('two Suns make room, and are counted', () => {
  const G = P.start('suns'); put(G, 0, 5); G.bodies[0].k = 10; G.bodies[0].r = P.R[10]; P.settle(G);
  put(G, 0, 5); const b = G.bodies[1]; b.k = 10; b.r = P.R[10]; b.y = 2;
  P.settle(G);
  assert.equal(G.bodies.length, 0); assert.equal(G.suns, 1); assert.equal(G.score, 100);
});

test('2400 drops in random games: always inside, no overlap to see, alike never touching, every pile comes to rest', () => {
  let drops = 0, games = 0, worst = 0, longest = 0, merges = 0, ends = 0, tops = [];
  while (drops < 2400) {
    const G = P.start('rand' + games), r = { r: games * 977 }; games++;
    for (let k = 0; k < 400 && !G.over; k++) {
      P.drop(G, P.rnd(r) * P.W); drops++;
      for (let s = 0; s < 50 && !G.over; s++) { P.step(G); if (s % 7 === 0) inside(G, 'game ' + games); }
      merges += G.events.splice(0).length;
      if (k % 6 === 5 && !G.over) {
        const e0 = energy(G), t = P.settle(G, 5000);
        if (G.over) break;
        assert(P.resting(G), 'came to rest (' + t + ' steps)'); longest = Math.max(longest, t);
        inside(G, 'game ' + games); const o = overlap(G); worst = Math.max(worst, o.m); assert.equal(o.same, 0, 'alike touching');
        assert.equal(energy(G), 0); assert(e0 >= 0);
      }
    }
    if (G.over) ends++; tops.push(G.top);
  }
  console.log('     ' + games + ' games, ' + merges + ' merges, deepest overlap at rest ' + worst.toFixed(4) + ', longest rest after ' + longest + ' steps, best body ' + P.BODIES[Math.max(...tops)]);
  assert(worst < 0.02, 'overlap at rest ' + worst); assert(longest < 3000); assert(ends >= games - 1);
});

test('energy dies down after a drop onto a pile', () => {
  const G = P.start('calm'); const r = { r: 5 };
  for (let k = 0; k < 30; k++) { P.drop(G, P.rnd(r) * P.W); P.settle(G); }
  P.drop(G, 5); const e = [];
  for (let s = 0; s < 1200 && !P.resting(G); s++) { P.step(G); if (s % 100 === 99) e.push(energy(G)); }
  assert(P.resting(G));
  for (let i = 2; i < e.length; i++) assert(e[i] <= e[i - 2] * 1.05 + 0.5, 'energy grew: ' + e.map(x => x.toFixed(1)).join(' '));
});

test('no tunneling: a heavy fast body does not pass through a small one', () => {
  const G = P.start('tunnel'); put(G, 0, 5); P.settle(G);
  put(G, 0, 5); const s = G.bodies[1]; s.k = 9; s.r = P.R[9]; s.vy = 60; s.y = 3;
  for (let i = 0; i < 400; i++) { P.step(G); inside(G, 'tunnel'); }
  const small = G.bodies.find(b => b.k === 0), big = G.bodies.find(b => b.k === 9);
  assert(small && big); assert(overlap(G).m < 0.05); assert(small.y > big.y - big.r || Math.abs(small.x - big.x) > big.r, 'the small one is not above the big one after it fell through');
});

test('the same seed and the same drops make exactly the same game', () => {
  const play = seed => { const G = P.start(seed); const r = { r: 42 }; for (let k = 0; k < 60 && !G.over; k++) { P.drop(G, P.rnd(r) * P.W); for (let s = 0; s < 45; s++) P.step(G); } return JSON.stringify(P.save(G)); };
  assert.equal(play('same'), play('same')); assert.notEqual(play('same'), play('other'));
});

test('over the line for 1.5 s ends the game, not a moment before; the faint line knows where a drop lands', () => {
  const G = P.start('full'), seq = [10, 8, 6, 4, 2, 9, 7, 5, 3, 1, 0]; let first = -1, k = 0;
  for (; k < 80 && !G.over; k++) { put(G, seq[k % seq.length], [5, 2, 8][k % 3]); for (let s = 0; s < 900 && !G.over; s++) { P.step(G); if (G.danger > 0 && first < 0) first = G.t; if (!G.danger) first = -1; } }
  assert(G.over, 'the box is full'); assert(G.t - first >= 178 && G.t - first <= 182, 'over after ' + (G.t - first) + ' steps over the line');
  const t = G.t; P.step(G); assert.equal(G.t, t, 'nothing moves after the end'); assert.equal(P.drop(G, 5), null);
  const H = P.start('aim'); put(H, 6, 5); P.settle(H);
  const want = P.lands(H, 2, 5.3); put(H, 2, 5.3); const b = H.bodies[1];
  let hit = null; for (let s = 0; s < 300 && hit == null; s++) { P.step(H); if (Math.hypot(b.x - H.bodies[0].x, b.y - H.bodies[0].y) < b.r + H.bodies[0].r + 0.01) hit = b.y; }
  assert(Math.abs(hit - want) < 0.25, 'lands near ' + want.toFixed(2) + ', hit at ' + hit.toFixed(2));
});

test('Shake: once a game; everything wakes and jumps', () => {
  const G = P.start('shake'); for (let k = 0; k < 10; k++) { P.drop(G, 1 + k * 0.8); P.settle(G); }
  const y = G.bodies.map(b => b.y);
  assert(P.shake(G)); assert(!P.shake(G)); assert.equal(G.shake, 0);
  for (let s = 0; s < 10; s++) P.step(G);
  assert(G.bodies.some((b, i) => b.y < y[i] - 0.1)); P.settle(G); assert(P.resting(G)); inside(G, 'after the shake');
});

test('a game is kept and comes back; broken ones do not', () => {
  const G = P.start('keep'); for (let k = 0; k < 20; k++) { P.drop(G, (k * 3.7) % 10); for (let s = 0; s < 40; s++) P.step(G); }
  const back = P.revive(JSON.parse(JSON.stringify(P.save(G))));
  assert.equal(back.bodies.length, G.bodies.length); assert.equal(back.score, G.score); assert.equal(back.cur, G.cur); assert.equal(back.next, G.next); assert.equal(back.r, G.r);
  back.bodies.forEach((b, i) => { assert.equal(b.k, G.bodies[i].k); assert(Math.abs(b.x - G.bodies[i].x) < 1e-9); });
  P.settle(back); inside(back, 'revived'); assert(P.resting(back));
  [null, {}, { bodies: 'x' }, Object.assign(P.save(G), { cur: 9 }), Object.assign(P.save(G), { score: 'lots' }), Object.assign(P.save(G), { over: true })].forEach(x => assert.equal(P.revive(x), null));
  const odd = P.save(G); odd.bodies.push({ k: 99, x: 1, y: 1 }, { k: 2, x: 'a', y: 3 }, null, { k: 3, x: -50, y: 900 });
  const fixed = P.revive(odd); assert.equal(fixed.bodies.length, G.bodies.length + 1); inside(fixed, 'odd bodies');
});

test('two devices: the best of both, whoever is first; nonsense is thrown out', () => {
  const a = P.clean({ best: 5000, top: 8, suns: 1, games: 12 }), b = P.clean({ best: 7000, top: 6, suns: 3, games: 4 });
  const m = P.merge(a, b);
  assert.deepEqual(m, P.merge(b, a)); assert.deepEqual(m, P.merge(m, a));
  assert.deepEqual(m, { best: 7000, top: 8, suns: 3, games: 12 });
  assert.deepEqual(P.clean({}), { best: 0, top: 0, suns: 0, games: 0 });
  assert.deepEqual(P.clean({ best: 'x', top: 99, suns: -3, games: null }), { best: 0, top: 10, suns: 0, games: 0 });
});

console.log(n + ' right');
