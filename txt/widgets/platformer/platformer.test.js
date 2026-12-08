/* Tildewood (platformer) — node tests for the pure engine: physics, creatures,
 * parser, share codes, the reachability check, every shipped level's recorded
 * route, determinism and the progress merge.  Run: node platformer.test.js */
'use strict';
const E = require('./platformer.js');
const D = require('./platformer-levels.js');
const { IN, K, T, EV, PW, PH, TPS } = E;

let checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function near(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + ' (got ' + a + ', want ' + b + ' ± ' + tol + ')'); }
function lv(rows, flags) { const L = E.parseLevel({ rows, flags: flags || '' }); if (L.err) throw new Error(L.err); return L; }
function run(G, bits, n) { for (let i = 0; i < n; i++) E.step(G, bits); return G; }
function feet(G) { return G.p.y + PH; }

// a wide flat floor with room above
const FLAT = lv([
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '..S.....................................',
  '########################################'
]);

// ---------- running ----------
{
  const G = E.newGame(FLAT);
  run(G, 0, 3);
  ok(G.p.ground, 'starts on the ground');
  let t = 0; while (G.p.vx < K.run - 1e-6 && t < 200) { E.step(G, IN.R); t++; }
  near(G.p.vx, K.run, 1e-6, 'run speed tops out at K.run');
  ok(t > 6 && t < 20, 'reaches full speed in a short ramp (' + t + ' ticks)');
  let s = 0; while (G.p.vx > 0 && s < 200) { E.step(G, 0); s++; }
  ok(s > 4 && s < 20, 'friction stops a run quickly (' + s + ' ticks)');
  eq(G.p.vx, 0, 'stops exactly');
}

// ---------- jump height: variable with the hold ----------
function jumpRise(hold, L) {
  const G = E.newGame(L || FLAT);
  run(G, 0, 2);
  const y0 = feet(G); let top = y0, air = 0;
  for (let t = 0; t < 400; t++) {
    E.step(G, t < hold ? IN.J : 0);
    top = Math.min(top, feet(G));
    if (!G.p.ground) air++;
    if (G.p.ground && t > 2) break;
  }
  return { rise: y0 - top, air };
}
{
  const full = jumpRise(400), tap = jumpRise(1), mid = jumpRise(10);
  ok(full.rise > 3.0 && full.rise < 3.7, 'full jump rises 3–3.7 tiles (' + full.rise.toFixed(3) + ')');
  ok(tap.rise > 0.5 && tap.rise < 1.6, 'a tap is a short hop (' + tap.rise.toFixed(3) + ')');
  ok(tap.rise < mid.rise && mid.rise < full.rise, 'height grows with the hold');
  let prev = 0, mono = true;
  for (const h of [1, 3, 6, 10, 14, 18, 24, 40]) { const r = jumpRise(h).rise; if (r < prev - 1e-9) mono = false; prev = r; }
  ok(mono, 'jump height is monotonic in hold time');
  ok(full.air > 40 && full.air < 90, 'full jump air time ' + full.air + ' ticks');
  const LG = lv(FLAT.rows, 'g');
  const moon = jumpRise(400, LG);
  ok(moon.rise > 5 && moon.rise < 6.2, 'low gravity jump rises 5–6.2 tiles (' + moon.rise.toFixed(3) + ')');
}

// ---------- jump distance with a run-up ----------
{
  const G = E.newGame(FLAT);
  run(G, 0, 2);
  run(G, IN.R, 30);
  const x0 = G.p.x;
  E.step(G, IN.R | IN.J);
  let t = 0; while (t < 300) { E.step(G, IN.R | IN.J); t++; if (G.p.ground) break; }
  const dist = G.p.x - x0;
  ok(dist > 5 && dist < 7, 'running full jump covers 5–7 tiles (' + dist.toFixed(2) + ')');
}

// ---------- coyote time and jump buffering ----------
const LEDGE = lv([
  '..................',
  '..................',
  '..................',
  '..................',
  '..................',
  '..S...............',
  '#######...........',
  '#######...........',
  '#######...........',
  '#######...........',
  '##################'
]);
function walkOff() {
  const G = E.newGame(LEDGE);
  run(G, 0, 2);
  let t = 0; while (G.p.ground && t < 200) { E.step(G, IN.R); t++; }
  return G;            // first tick in the air
}
{
  const late = K.coyote - 2;
  const G = walkOff(); run(G, IN.R, late); E.step(G, IN.R | IN.J);
  ok(G.p.vy < -10, 'jump ' + late + ' ticks after leaving the ledge still works (coyote)');
  const H = walkOff(); run(H, IN.R, K.coyote + 3); E.step(H, IN.R | IN.J);
  ok(H.p.vy > 0, 'jump well after the coyote window does nothing');
  // jumping on a ledge also spends coyote (no double jump)
  const C = E.newGame(FLAT); run(C, 0, 2); E.step(C, IN.J); E.step(C, 0); E.step(C, IN.J);
  ok(C.p.vy > -K.jumpV + 1, 'no second jump from coyote time after a jump');
}
function fallThenPress(before) {
  const G = E.newGame(LEDGE); run(G, 0, 2);
  // hop up and come down; press jump `before` ticks ahead of landing
  E.step(G, IN.J); let n = 0;
  const trace = [];
  const H = E.cloneGame(G);
  while (n < 400) { E.step(H, IN.J); n++; if (H.p.ground) break; }
  const land = n;
  let jumped = false;
  for (let t = 0; t < land + 30; t++) {
    const press = t >= land - before && t < land - before + 3;
    E.step(G, press || (t < land - 20) ? IN.J : 0);
    trace.push(G.p.vy);
    if (t > land - before && G.p.vy < -10 && t >= land - 2) { jumped = true; break; }
  }
  return jumped;
}
{
  ok(fallThenPress(K.buffer - 3), 'a jump pressed ' + (K.buffer - 3) + ' ticks before landing is buffered');
  ok(!fallThenPress(K.buffer + 8), 'a jump pressed long before landing is dropped');
}

// ---------- walls, ceilings, corners, one-way ledges ----------
{
  const L = lv([
    '..........',
    '..........',
    '.S....#...',
    '##########'
  ]);
  const G = E.newGame(L); run(G, IN.R, 120);
  near(G.p.x + PW, 6, 1e-9, 'running into a wall stops flush against it');
}
{
  const L = lv([
    '..........',
    '..........',
    '..######..',
    '..........',
    '..........',
    '....S.....',
    '##########'
  ]);
  const G = E.newGame(L); run(G, 0, 2); let top = 99;
  for (let t = 0; t < 60; t++) { E.step(G, IN.J); top = Math.min(top, G.p.y); }
  near(top, 3, 1e-9, 'head stops at the ceiling');
}
{
  // corner correction: a jump that clips a ceiling corner by a little slides around it
  const L = lv([
    '..........',
    '..........',
    '..........',
    '...#......',
    '..........',
    '..........',
    '..........',
    '..........',
    '##########'
  ]);
  const G = E.newGame(L);
  G.p.x = 4 - 0.2; G.p.y = 8 - PH; G.p.px = G.p.x; G.p.py = G.p.y; G.p.ground = true;
  let top = 99; for (let t = 0; t < 60; t++) { E.step(G, IN.J); top = Math.min(top, G.p.y); }
  ok(top < 3.9, 'corner correction lets the jump pass a clipped corner (top ' + top.toFixed(2) + ')');
  ok(G.p.x >= 4 - 1e-6, 'nudged clear of the corner');
  const H = E.newGame(L);
  H.p.x = 4 - 0.5; H.p.y = 8 - PH; H.p.px = H.p.x; H.p.py = H.p.y; H.p.ground = true;
  let top2 = 99; for (let t = 0; t < 60; t++) { E.step(H, IN.J); top2 = Math.min(top2, H.p.y); }
  near(top2, 4, 1e-9, 'a big overlap still bonks');
}
{
  const L = lv([
    '..........',
    '..........',
    '..........',
    '..........',
    '...====...',
    '..........',
    '....S.....',
    '##########'
  ]);
  const G = E.newGame(L); run(G, 0, 2);
  let t = 0, through = false;
  for (; t < 120; t++) { E.step(G, IN.J); if (G.p.y + PH < 4 - 0.01) through = true; if (through && G.p.ground) break; }
  ok(through, 'jumps up through a one-way ledge');
  ok(G.p.ground && Math.abs(G.p.y + PH - 4) < 1e-9, 'lands on top of the ledge');
  run(G, 0, 10);
  E.step(G, IN.D | IN.J); run(G, IN.D, 90);
  ok(G.p.y + PH > 4, 'down + jump drops through the ledge');
  ok(G.p.ground && Math.abs(G.p.y + PH - 7) < 1e-9, 'and lands on the floor below');
}

// ---------- wall slide and wall jump ----------
const SHAFT = [
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#S......#',
  '#########'
];
{
  const G = E.newGame(lv(SHAFT, 'w'));
  G.p.x = 7.5 - PW; G.p.y = 1; G.p.px = G.p.x; G.p.py = G.p.y; G.p.ground = false;
  run(G, IN.R, 50);
  ok(G.p.slide, 'holding into a wall slides');
  ok(G.p.vy < 7 && G.p.vy >= K.slideMax, 'slide speed settles well under a free fall (' + G.p.vy.toFixed(2) + ')');
  E.step(G, IN.R | IN.J);
  ok(G.p.vx < -5 && G.p.vy < -10, 'wall jump kicks away and up');
  const H = E.newGame(lv(SHAFT, ''));
  H.p.x = 7.5 - PW; H.p.y = 1; H.p.px = H.p.x; H.p.py = H.p.y; H.p.ground = false;
  run(H, IN.R, 50); E.step(H, IN.R | IN.J);
  ok(H.p.vy > 0, 'no wall jump without the wall-jump flag');
  ok(!H.p.slide, 'no wall slide without the flag');
}

// ---------- dash ----------
{
  const L = lv(FLAT.rows, 'd');
  const G = E.newGame(L); run(G, 0, 2);
  E.step(G, IN.J); run(G, IN.J, 6);
  E.step(G, IN.X | IN.R);
  near(G.p.vx, K.dashV, 1e-9, 'dash sets dash speed');
  run(G, 0, K.dashT + 1);
  ok(Math.abs(G.p.vx) <= K.run * 1.15 + 1e-9, 'speed eases back after the dash');
  E.step(G, IN.X | IN.R); E.step(G, IN.R);
  ok(G.p.dashT === 0, 'only one dash per jump');
  run(G, 0, 120);
  ok(G.p.ground && G.p.dashOk, 'landing recharges the dash');
  const N = E.newGame(FLAT); run(N, 0, 2); E.step(N, IN.X | IN.R);
  ok(N.p.dashT === 0, 'no dash without the dash flag');
  const U = E.newGame(L); run(U, 0, 2); E.step(U, IN.X | IN.U);
  near(U.p.vy, -K.dashV, 1e-9, 'dash aims up');
}

// ---------- tiles ----------
{
  const L = lv([
    '..............',
    '..............',
    '.S.o..........',
    '##############'
  ]);
  const G = E.newGame(L); let sprung = false;
  for (let t = 0; t < 60; t++) { E.step(G, IN.R); if (G.ev.some(e => e.e === EV.SPRING)) sprung = true; }
  ok(sprung, 'walking onto a spring bounces');
}
{
  const L = lv([
    '..............',
    '.S............',
    '}}}}}}}}}}}}}}',
  ]);
  const G = E.newGame(L); run(G, 0, 2); const x0 = G.p.x; run(G, 0, 60);
  ok(G.p.x - x0 > 1.5, 'a belt carries Tibb along');
  const M = E.newGame(L); run(M, 0, 2); const m0 = M.p.x; run(M, IN.L, 60);
  ok(M.p.x < m0 && m0 - M.p.x < K.run * 0.5 * 0.7, 'running against a belt is slow going (' + (m0 - M.p.x).toFixed(2) + ')');
}
{
  const L = lv([
    '..........',
    '..S.......',
    '..%.......',
    '..........',
    '##########'
  ]);
  const G = E.newGame(L); run(G, 0, 2);
  ok(E.crumbleV(G, 2 * 10 + 2) > 0, 'standing on a crumble starts it');
  run(G, 0, E.CR_FALL + 2);
  ok(!E.solid(G, 2, 2), 'a crumble falls away');
  run(G, 0, E.CR_BACK);
  ok(E.solid(G, 2, 2), 'and comes back');
}
{
  const L = lv([
    '..........',
    '..........',
    '.S.!..A..B',
    '##########'
  ]);
  const G = E.newGame(L);
  ok(E.solid(G, 6, 2) && !E.solid(G, 9, 2), 'gate A starts shut, B open');
  run(G, IN.R, 40);
  eq(G.gate, 1, 'touching the switch flips the gates');
  ok(!E.solid(G, 6, 2), 'A opens');
  run(G, IN.R, 60);
  ok(G.p.x + PW <= 9 + 1e-9, 'B is now shut');
}
{
  const L = lv([
    '>>>>>>>>>>>>>>>>>>>>',
    '>>>>>>>>>>>>>>>>>>>>',
    '>S>>>>>>>>>>>>>>>>>>',
    '####################'
  ]);
  const G = E.newGame(L); G.p.x = 4.2; G.p.px = 4.2; run(G, 0, 2); const x0 = G.p.x; run(G, 0, 120);
  ok(G.p.x - x0 > 1, 'a tailwind pushes a standing Tibb (' + (G.p.x - x0).toFixed(2) + ')');
  const A = E.newGame(L); A.p.x = 14.2; A.p.px = 14.2; run(A, 0, 2); const a0 = A.p.x; run(A, IN.L, 60);
  const N = E.newGame(FLAT); run(N, 0, 2); const n0 = N.p.x; run(N, IN.R, 60);
  ok(a0 - A.p.x < n0 - N.p.x - 0.5, 'a headwind slows a run (' + (a0 - A.p.x).toFixed(2) + ' vs ' + (n0 - N.p.x).toFixed(2) + ')');
  const U = lv([
    '..........',
    '..uuu.....',
    '..uuu.....',
    '..uuu.....',
    '..uuu.....',
    '..uSu.....',
    '##########'
  ]);
  const H = E.newGame(U); H.p.x = 2.2; H.p.px = 2.2; run(H, 0, 40);
  ok(H.p.y < 4, 'an updraft lifts Tibb (' + H.p.y.toFixed(2) + ')');
}
{
  const L = lv([
    '............',
    '.S..C.......',
    '#########^^#'
  ]);
  const G = E.newGame(L); let died = false, ckpt = false;
  for (let t = 0; t < 200 && !died; t++) { E.step(G, IN.R); if (G.ev.some(e => e.e === EV.CHECK)) ckpt = true; if (G.p.dead) died = true; }
  ok(ckpt, 'passing a flag sets a checkpoint');
  ok(died, 'spikes kill');
  run(G, 0, K.respawn + 1);
  ok(!G.p.dead && Math.abs(G.p.x - (4 + (1 - PW) / 2)) < 1e-9, 'respawns at the checkpoint');
  eq(G.deaths, 1, 'counts the fall');
}
{
  // a plank that wakes when you land and carries you along its rail
  const L = lv([
    '............',
    '............',
    '.S..........',
    '###MM-------'
  ]);
  const G = E.newGame(L);
  run(G, 0, 30);
  eq(G.plat[0].wake, -1, 'a plank sleeps until someone lands');
  for (let t = 0; t < 120 && G.p.plat !== 0; t++) E.step(G, IN.R);
  run(G, 0, 10);
  ok(G.p.plat === 0 && G.plat[0].wake >= 0, 'stepping onto a plank wakes it');
  const x0 = G.p.x; run(G, 0, 120);
  ok(G.p.x - x0 > 2, 'the plank carries Tibb (' + (G.p.x - x0).toFixed(2) + ')');
  ok(G.p.ground && G.p.plat === 0, 'still riding');
}

// ---------- creatures ----------
{
  const L = lv([
    '............',
    '.....w......',
    '....####....',
    '............',
    'S...........',
    '############'
  ]);
  const G = E.newGame(L); const f = G.en[0]; let lo = 99, hi = -99;
  for (let t = 0; t < 1200; t++) { E.step(G, 0); lo = Math.min(lo, f.x); hi = Math.max(hi, f.x + f.w); }
  ok(lo >= 4 - 0.05 && hi <= 8 + 0.05, 'a walker turns at ledge edges (' + lo.toFixed(2) + '…' + hi.toFixed(2) + ')');
  ok(hi - lo > 3, 'and patrols the whole ledge');
}
{
  const L = lv([
    '..........',
    '..........',
    '..........',
    '..........',
    '..S.w.....',
    '##########'
  ]);
  const G = E.newGame(L); let dead = false;
  for (let t = 0; t < 300 && !dead; t++) { E.step(G, IN.R); dead = G.p.dead; }
  ok(dead, 'walking into a walker hurts');
  const H = E.newGame(L); H.en[0].x = 5.1; H.p.x = 5.15; H.p.y = 1; H.p.px = H.p.x; H.p.py = H.p.y; H.p.ground = false;
  let stomp = false;
  for (let t = 0; t < 80 && !stomp; t++) { E.step(H, 0); if (H.ev.some(e => e.e === EV.STOMP)) stomp = true; }
  ok(stomp && !H.en[0].alive && !H.p.dead, 'landing on a walker bops it');
  ok(H.p.vy < 0, 'and bounces Tibb');
}
{
  const L = lv([
    '..........',
    '..........',
    '..........',
    '..........',
    'S...h.....',
    '##########'
  ]);
  const G = E.newGame(L); const f = G.en[0]; let hops = 0, wasG = true;
  for (let t = 0; t < 600; t++) { E.step(G, 0); if (wasG && !f.ground) hops++; wasG = f.ground; }
  ok(hops >= 3 && hops <= 5, 'a hopper rests 96 ticks between hops (' + hops + ' in 600)');
}
{
  const L = lv([
    '..........',
    '....f.....',
    '..........',
    'S.........',
    '##########'
  ]);
  const G = E.newGame(L); const f = G.en[0]; let lo = 99, hi = -99, ylo = 99, yhi = -99;
  for (let t = 0; t < 1000; t++) { E.step(G, 0); lo = Math.min(lo, f.x); hi = Math.max(hi, f.x); ylo = Math.min(ylo, f.y); yhi = Math.max(yhi, f.y); }
  ok(lo < 2 && hi > 6, 'a flyer sweeps side to side (' + lo.toFixed(2) + '…' + hi.toFixed(2) + ')');
  ok(yhi - ylo < 0.5, 'and only bobs a little');
}
{
  const L = lv([
    '..............',
    '..............',
    '..S.......t...',
    '##############'
  ]);
  const G = E.newGame(L); let shot = false, hit = false;
  for (let t = 0; t < 400 && !hit; t++) { E.step(G, 0); if (G.ev.some(e => e.e === EV.SHOOT)) shot = true; if (G.p.dead) hit = true; }
  ok(shot, 'a turret fires at Tibb in range');
  ok(hit, 'its spark hurts');
}
{
  // the warden: three bops, and the lantern stays dark until then
  const L = lv([
    '#..............#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#.S......X...E.#',
    '################'
  ]);
  const G = E.newGame(L);
  ok(!G.bossDown, 'the warden starts awake');
  const b = G.en[L.boss];
  for (let hit = 0; hit < 3; hit++) {
    b.st = 0; b.t = 0; b.inv = 0; b.vx = 0; b.vy = 0; b.y = 6 - b.h; b.x = 8;
    G.p.dead = false; G.p.x = b.x + 0.5; G.p.y = b.y - PH - 0.6; G.p.px = G.p.x; G.p.py = G.p.y; G.p.vy = 2; G.p.ground = false;
    let got = false;
    for (let t = 0; t < 30 && !got; t++) { E.step(G, 0); if (G.ev.some(e => e.e === EV.BOSSHIT || e.e === EV.BOSSDOWN)) got = true; }
    ok(got, 'bop ' + (hit + 1) + ' lands');
  }
  ok(G.bossDown && !b.alive, 'three bops and the warden is down');
  const H = E.newGame(L); H.en[L.boss].alive = false;
  H.p.x = 13.2; H.p.y = 6 - PH; H.p.px = H.p.x; H.p.py = H.p.y;
  E.step(H, 0);
  ok(!H.done, 'the lantern won’t light while the warden is awake');
  ok(H.ev.some(e => e.e === EV.LOCKED), 'and says so');
}

// ---------- parser ----------
{
  ok(E.parseLevel({ rows: ['S.?', '###'] }).err, 'unknown characters are refused');
  ok(E.parseLevel({ rows: ['S.S', '###'] }).err, 'two starts are refused');
  ok(E.parseLevel({ rows: ['X..X', 'S..E', '####'] }).err, 'two wardens are refused');
  ok(E.parseLevel({ rows: ['.'.repeat(E.MAX_W + 1), 'S'] }).err, 'too wide is refused');
  ok(E.parseLevel({ rows: [] }).err, 'empty is refused');
  eq(E.basicCheck(E.parseLevel({ rows: ['...', '###'] })), 'Put a start (S) somewhere.', 'start required');
  eq(E.basicCheck(E.parseLevel({ rows: ['S..', '###'] })), 'Put an exit lantern (E) somewhere.', 'exit required');
  const L = E.parseLevel({ rows: ['S..E', '####'], flags: 'gdw' });
  ok(L.wj && L.dash && L.lowg, 'flags parse');
  eq(E.cleanFlags('gzwdw'), 'wdg', 'flags normalize');
  const P = E.parseLevel({ rows: ['..:...', '..MM-----', 'S.......E', '#########'] });
  eq(P.plats.length, 1, 'one plank');
  eq(P.plats[0].axis, 1, 'side rails make it slide');
  eq(P.plats[0].b, 7, 'slide range ends where the rail ends');
  const V = E.parseLevel({ rows: ['..:..', '..:..', '..M..', 'S...E', '#####'] });
  eq(V.plats[0].axis, 2, 'rails above make it lift');
  eq(V.plats[0].a, 0, 'lift range top');
  const R = E.parseLevel({ rows: ['  S  E', '######'] });
  ok(!R.err && R.rows[0] === '..S..E', 'spaces read as air');
  eq(E.parseLevel({ rows: ['S..E', '####'] }).gems.length, 0, 'no gems');
}

// ---------- share codes ----------
{
  const src = { rows: ['..........*.', '..S.....w..E', '####^^######'], flags: 'wd', name: 'Tiny “test” — ok' };
  const code = E.encodeCode(src);
  ok(/^TW1:[A-Za-z0-9_-]+$/.test(code), 'code looks like TW1:… (' + code + ')');
  const back = E.decodeCode(code);
  ok(!back.err && back.rows.join('|') === src.rows.join('|'), 'code round-trips the map');
  eq(back.flags, 'wd', 'code keeps flags');
  eq(back.name, 'Tiny “test” — ok', 'code keeps the name (UTF-8)');
  ok(!E.decodeCode('Try this one: ' + code + ' — fun!').err, 'a code inside a sentence is found');
  ok(!E.decodeCode(code.slice(0, 20) + '\n' + code.slice(20)).err, 'a code wrapped over lines still reads');
  const bad = code.slice(0, -3) + (code.slice(-3, -2) === 'A' ? 'B' : 'A') + code.slice(-2);
  ok(E.decodeCode(bad).err, 'a changed character is caught by the checksum');
  ok(E.decodeCode(code.slice(0, -4)).err, 'a cut code is refused');
  ok(E.decodeCode('hello').err, 'nonsense is refused');
  const txt = E.decodeCode('S....E\n######');
  ok(!txt.err && txt.rows.length === 2, 'a pasted text map is accepted');
  // random maps
  let rt = true;
  for (let i = 0; i < 60; i++) {
    const w = 8 + (i * 7) % 90, h = 4 + (i * 5) % 30, rows = [];
    let seed = i * 977 + 1;
    for (let y = 0; y < h; y++) { let r = ''; for (let x = 0; x < w; x++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const c = '.#=^v%{}AB<>u-:o!ECt"MwhfF'.charAt(seed % 26); r += (seed >> 8) % 3 ? '.' : c; } rows.push(r); }
    const c2 = E.encodeCode({ rows, flags: '', name: 'r' + i }), d2 = E.decodeCode(c2);
    if (d2.err || d2.rows.join('|') !== rows.join('|')) rt = false;
  }
  ok(rt, 'random maps round-trip through codes');
  const big = E.encodeCode({ rows: Array(64).fill('#'.repeat(240)), flags: '', name: '' });
  ok(big.length < 200, 'long runs compress (' + big.length + ' chars for 240×64 ground)');
}

// ---------- replays ----------
{
  const bits = [0, 0, 2, 2, 2, 18, 18, 0, 32, 32, 1, 63];
  eq(E.decodeRoute(E.encodeRoute(bits)).join(','), bits.join(','), 'route codec round-trips');
  eq(E.encodeRoute([2, 2, 2]), 'C3', 'route codec run-length');
  eq(E.decodeRoute('"A'), null, 'bad route chars are refused');
}

// ---------- reachability ----------
{
  const L = lv(['......', '.S..E.', '######']);
  ok(E.reach(L).ok, 'flat walk is reachable');
  const gap = lv(['..........................', '.S......................E.', '###....................###']);
  ok(!E.reach(gap).ok, 'a 20-tile gap is not');
  const step3 = lv(['........', '........', '........', '.....E..', '.....###', '.S...###', '########']);
  ok(E.reach(step3).ok, 'a 2-tile step up is reachable');
  const wall = lv(['......E.', '.....###', '.....###', '.....###', '.....###', '.....###', '.S...###', '########']);
  ok(!E.reach(wall).ok, 'a 6-tile wall is not, without wall jumps');
  const shaft = lv(['#....E..#', '#...####.', '#...#....', '#...#....', '#...#....', '#...#....', '#...#....', '#S..#....', '#########'], 'w');
  ok(E.reach(shaft).ok, 'wall jumps climb a shaft');
  const gems = lv(['....*....', '.........', '.........', '.........', '.........', '.S.....E.', '#########']);
  const R = E.reach(gems, { full: true });
  eq(R.gems, 0, 'a gem 5 tiles up is out of reach');
  const gems2 = lv(['.........', '.........', '.........', '....*....', '.........', '.S.....E.', '#########']);
  eq(E.reach(gems2, { full: true }).gems, 1, 'a gem 2 tiles up is in reach');
  const sp = lv(['............', '............', '............', '............', '............', '.......E....', '.......#....', '.......#....', '.......#....', '.S..o..#....', '############']);
  ok(E.reach(sp).ok, 'a spring reaches a high ledge');
  const gate = lv(['.........', '.S.!.A.E.', '#########']);
  ok(E.reach(gate).ok, 'a switch opens the way');
  const gate2 = lv(['...A.....', '...A.....', '...A.....', '.S.A.!.E.', '#########']);
  ok(!E.reach(gate2).ok, 'a switch behind its own gate does not');
}

// ---------- the shipped levels ----------
{
  eq(D.worlds.length, 4, 'four worlds');
  eq(D.levels.length, 32, 'thirty-two levels');
  const ids = {};
  let routes = 0;
  const t0 = Date.now();
  D.levels.forEach((l, i) => {
    ok(!ids[l.id], l.id + ' id is unique'); ids[l.id] = 1;
    eq(l.id, Math.floor(i / 8) + 1 + '-' + (i % 8 + 1), 'level order ' + l.id);
    const L = E.parseLevel({ rows: l.rows, flags: l.flags });
    ok(!L.err, l.id + ' parses');
    if (L.err) return;
    eq(E.basicCheck(L), '', l.id + ' has a start and an exit');
    eq(L.gems.length, 3, l.id + ' has three gems');
    ok(l.name && l.tip, l.id + ' has a name and a tip');
    const w = Math.floor(i / 8);
    if (w >= 1) ok(L.wj, l.id + ' has wall jumps (world 2 on)');
    if (w === 3) ok(L.lowg, l.id + ' has low gravity');
    if (i % 8 === 7 && (w === 1 || w === 3)) ok(L.boss >= 0 && l.boss, l.id + ' ends the world with a warden');
    const R = E.reach(L, { full: true });
    ok(R.ok, l.id + ' exit is reachable (jump-arc search)');
    eq(R.gems, 7, l.id + ' all three gems are reachable');
    ok(typeof l.route === 'string' && l.route.length > 10, l.id + ' ships a route');
    if (!l.route) return;
    const r = E.runRoute(L, l.route);
    ok(r.done, l.id + ' route replay finishes the level');
    eq(r.ticks, l.par, l.id + ' route time matches its par');
    if (r.done) routes++;
  });
  eq(routes, 32, 'every level finished by its recorded route');
  ok(Date.now() - t0 < 120000, 'level checks run in reasonable time');
}

// ---------- determinism ----------
{
  const l = D.levels.find(x => x.id === '2-6'), L = E.parseLevel({ rows: l.rows, flags: l.flags });
  const a = E.runRoute(L, l.route), b = E.runRoute(L, l.route);
  eq(E.stateHash(a.G), E.stateHash(b.G), 'same route, same end state');
  const bits = E.decodeRoute(l.route), G = E.newGame(L, { quiet: true });
  for (let i = 0; i < 400; i++) E.step(G, bits[i]);
  const C = E.cloneGame(G);
  for (let i = 400; i < bits.length && !G.done; i++) { E.step(G, bits[i]); E.step(C, bits[i]); }
  eq(E.stateHash(G), E.stateHash(C), 'a cloned game plays out identically');
  ok(G.done, 'and finishes');
  // events don't change the simulation
  const Q = E.newGame(L), P = E.newGame(L, { quiet: true });
  for (let i = 0; i < bits.length && !Q.done; i++) { E.step(Q, bits[i]); E.step(P, bits[i]); }
  eq(E.stateHash(Q), E.stateHash(P), 'events on or off, same result');
}

// ---------- progress merge ----------
{
  const a = { v: 1, best: { '1-1': { t: 2000, g: 1, n: 2, d: 100 }, '1-2': { t: 1500, g: 0, n: 1, d: 300 } } };
  const b = { v: 1, best: { '1-1': { t: 1800, g: 4, n: 1, d: 200 }, '2-1': { t: 900, g: 7, n: 3, d: 50 } } };
  const m = E.mergeData(a, b);
  eq(m.best['1-1'].t, 1800, 'merge keeps the best time');
  eq(m.best['1-1'].g, 5, 'merge unions gems');
  eq(m.best['1-1'].n, 2, 'merge keeps the most clears');
  eq(m.best['1-1'].d, 100, 'merge keeps the first clear date');
  ok(m.best['1-2'] && m.best['2-1'], 'merge keeps levels from both sides');
  ok(E.sameData(E.mergeData(a, b), E.mergeData(b, a)), 'merge is commutative');
  ok(E.sameData(E.mergeData(m, m), m), 'merge is idempotent');
  ok(E.sameData(E.mergeData(E.mergeData(a, b), a), m), 'merging again changes nothing');
  const junk = E.normalizeData({ best: { '1-1': { t: 'x' }, 'bad key!': { t: 5 }, '1-3': { t: 50, g: -4 }, '1-4': null } });
  eq(Object.keys(junk.best).join(','), '1-3', 'normalize drops junk');
  eq(junk.best['1-3'].g, 0, 'normalize clamps gems');
  ok(E.sameData(E.normalizeData(null), { v: 1, best: {} }), 'null normalizes to empty');
  const d = E.normalizeData(null);
  const r1 = E.recordClear(d, '1-1', 2000, 1, 10);
  ok(r1.first && r1.newBest && r1.newGems === 1, 'first clear');
  const r2 = E.recordClear(d, '1-1', 2100, 6, 20);
  ok(!r2.first && !r2.newBest && r2.newGems === 6, 'slower run with new gems');
  eq(d.best['1-1'].t, 2000, 'best time kept');
  eq(d.best['1-1'].g, 7, 'gems unioned');
  eq(d.best['1-1'].n, 2, 'clears counted');
  const r3 = E.recordClear(d, '1-1', 1500, 0, 30);
  ok(r3.newBest && d.best['1-1'].t === 1500, 'faster run is a new best');
  eq(E.popcount(7), 3, 'popcount');
}

// ---------- time format ----------
{
  eq(E.fmtTime(0), '0.00', 'zero');
  eq(E.fmtTime(TPS * 12.34 + 0.5 | 0), '12.34', 'seconds');
  eq(E.fmtTime(TPS * 75.5), '1:15.50', 'minutes');
  eq(E.fmtTime(TPS * 75.55, true), '1:15.5', 'short');
}

if (fails) { console.error('platformer: FAILED — ' + fails + ' of ' + checks + ' checks'); process.exit(1); }
console.log('platformer: ok — ' + checks + ' checks');
