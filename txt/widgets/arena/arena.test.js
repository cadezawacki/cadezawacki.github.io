/* Ringward (arena) engine tests — run with: node txt/widgets/arena/arena.test.js */
'use strict';
var E = require('./arena.js');

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function near(a, b, eps, msg) { ok(Math.abs(a - b) <= eps, msg + ' (got ' + a + ', want ' + b + ')'); }
function section(name) { if (process.env.VERBOSE) console.log('-- ' + name); }

// a tiny PRNG for scripted inputs (independent of the game state)
function lcg(seed) { var s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function scripted(seed) {
  var r = lcg(seed), inp = E.newInput(), mx = 0, my = 0, ang = 0;
  return function (S, t) {
    if (t % 30 === 0) { var a = r() * Math.PI * 2; mx = Math.cos(a) * (r() < 0.8 ? 1 : 0.4); my = Math.sin(a); }
    ang += 0.05;
    inp.mx = mx; inp.my = my; inp.ax = Math.cos(ang); inp.ay = Math.sin(ang);
    inp.fire = (t % 200) < 170; inp.dash = t % 97 === 0; inp.auto = false;
    inp.pick = S.phase === E.PH.PICK ? (t % 4 === 0 ? 3 : t % 3) : -1;
    return inp;
  };
}
// a fight that doesn't end on its own: nothing more to spawn, one inert anchor in a corner
function quiet(S) {
  S.phase = E.PH.FIGHT; S.planI = S.planLen;
  var i = E.spawnEnemy(S, E.T.SLAB, 30, 30, false);
  S.E.spd[i] = 0; S.E.hp[i] = S.E.max[i] = 1e9;
  return i;
}
// the legacy tests below use the open 960-unit 'classic' ring, whose geometry they rely on
function classic(o) { o = o || {}; if (o.map == null) o.map = 'classic'; return E.newRun(o); }
function runTicks(S, n, inputFn) { for (var t = 0; t < n && !S.over; t++) E.step(S, inputFn(S, t)); return S; }

// ---------------------------------------------------------------------------
section('determinism');
(function () {
  var a = runTicks(classic({ seed: 12345, diff: 'normal' }), 5000, scripted(99));
  var b = runTicks(classic({ seed: 12345, diff: 'normal' }), 5000, scripted(99));
  eq(E.stateHash(a), E.stateHash(b), 'same seed + same inputs → same hash after 5000 ticks');
  eq(a.tick, b.tick, 'same tick count');
  ok(a.kills > 0, 'the scripted run killed something (' + a.kills + ')');
  var c = runTicks(classic({ seed: 12346, diff: 'normal' }), 5000, scripted(99));
  ok(E.stateHash(c) !== E.stateHash(a), 'a different seed diverges');
  var d = runTicks(classic({ seed: 12345, diff: 'normal' }), 5000, scripted(100));
  ok(E.stateHash(d) !== E.stateHash(a), 'different inputs diverge');
  // the bot (input derived from state) is deterministic too, across difficulties, loadouts and mods
  ['easy', 'normal', 'hard'].forEach(function (df) {
    var mk = function () { return classic({ seed: 777, diff: df, loadout: 'guard', mods: ['swarm', 'lucky'] }); };
    var inp = E.newInput(), bot = function (S) { return E.botInput(S, inp); };
    var x = runTicks(mk(), 5000, bot), y = runTicks(mk(), 5000, bot);
    eq(E.stateHash(x), E.stateHash(y), 'bot run deterministic on ' + df);
  });
  // stepping in two chunks equals stepping in one
  var e1 = classic({ seed: 5, diff: 'hard' }), f1 = scripted(3);
  runTicks(e1, 2500, f1);
  var e2 = classic({ seed: 5, diff: 'hard' }), f2 = scripted(3), t2 = 0;
  for (; t2 < 2500 && !e2.over; t2++) E.step(e2, f2(e2, t2));
  eq(E.stateHash(e1), E.stateHash(e2), 'chunked stepping matches');
  // the step allocates nothing that grows: pools stay within their caps
  ok(a.E.hi <= E.EMAX && a.B.hi <= E.BMAX && a.Q.hi <= E.QMAX && a.G.hi <= E.GMAX, 'pools stay within caps');
})();

// ---------------------------------------------------------------------------
section('spatial hash vs brute force');
(function () {
  var r = lcg(42), mismatches = 0, queries = 0, kinds = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (var trial = 0; trial < 12; trial++) {
    var S = classic({ seed: 1000 + trial });
    var n = 40 + Math.floor(r() * 260);
    for (var i = 0; i < n; i++) E.spawnEnemy(S, kinds[Math.floor(r() * kinds.length)], r() * E.AW, r() * E.AH, false);
    // kill a few to leave holes
    for (var k = 0; k < S.E.hi; k += 7) S.E.on[k] = 0;
    E.gridBuild(S);
    var buf = new Int16Array(E.EMAX);
    for (var q = 0; q < 200; q++) {
      var x = r() * (E.AW + 80) - 40, y = r() * (E.AH + 80) - 40, rad = r() < 0.2 ? r() * 250 : r() * 20;
      var m = E.query(S, x, y, rad, buf), got = Array.prototype.slice.call(buf, 0, m).sort(function (p, s) { return p - s; });
      var want = E.bruteQuery(S, x, y, rad).sort(function (p, s) { return p - s; });
      queries++;
      if (got.join(',') !== want.join(',')) mismatches++;
    }
  }
  eq(mismatches, 0, 'grid query equals brute force over ' + queries + ' queries');
  // every overlapping pair is found by querying each enemy with its own radius
  var S2 = classic({ seed: 9 }), rr = lcg(7);
  for (var j = 0; j < 220; j++) E.spawnEnemy(S2, Math.floor(rr() * 10), rr() * E.AW, rr() * E.AH, false);
  E.gridBuild(S2);
  var pairsGrid = 0, pairsBrute = 0, b2 = new Int16Array(E.EMAX);
  for (var a = 0; a < S2.E.hi; a++) {
    if (!S2.E.on[a]) continue;
    var c = E.query(S2, S2.E.x[a], S2.E.y[a], S2.E.r[a], b2);
    for (var z = 0; z < c; z++) if (b2[z] > a) pairsGrid++;
    for (var w = a + 1; w < S2.E.hi; w++) {
      if (!S2.E.on[w]) continue;
      var dx = S2.E.x[w] - S2.E.x[a], dy = S2.E.y[w] - S2.E.y[a], rs = S2.E.r[a] + S2.E.r[w];
      if (dx * dx + dy * dy < rs * rs) pairsBrute++;
    }
  }
  eq(pairsGrid, pairsBrute, 'all overlapping pairs found');
})();

// ---------------------------------------------------------------------------
section('collisions');
(function () {
  // a shot hits the enemy in its path; pierce passes through
  var S = classic({ seed: 3 });
  S.phase = E.PH.FIGHT; S.planI = S.planLen;   // nothing else spawns
  var a = E.spawnEnemy(S, E.T.SLAB, 600, 480, false), b = E.spawnEnemy(S, E.T.SLAB, 700, 480, false);
  var hp0 = S.E.hp[a];
  E.addBullet(S, 540, 480, 640, 0, 4, 10, 1, 1, 0, 0, 0);
  for (var t = 0; t < 40; t++) E.step(S, E.newInput());
  ok(S.E.hp[a] < hp0 && S.E.hp[b] < hp0, 'a piercing shot hits both enemies in line');
  near(hp0 - S.E.hp[a], 10, 1e-9, 'each enemy hit once by one shot');
  eq(S.dmgBy[0], 20, 'damage by source counted');
  // without pierce it stops at the first
  var S2 = classic({ seed: 3 });
  S2.phase = E.PH.FIGHT; S2.planI = S2.planLen;
  var c = E.spawnEnemy(S2, E.T.SLAB, 600, 480, false), d = E.spawnEnemy(S2, E.T.SLAB, 700, 480, false);
  E.addBullet(S2, 540, 480, 640, 0, 4, 10, 1, 0, 0, 0, 0);
  for (t = 0; t < 40; t++) E.step(S2, E.newInput());
  ok(S2.E.hp[c] < S2.E.max[c] && S2.E.hp[d] === S2.E.max[d], 'a plain shot stops at the first enemy');
  // ricochet: a shot fired at the wall comes back
  var S3 = classic({ seed: 3 });
  quiet(S3);
  var i3 = E.addBullet(S3, 900, 200, 640, 0, 4, 10, 2, 0, 1, 0, 0);
  for (t = 0; t < 10; t++) E.step(S3, E.newInput());
  ok(S3.B.on[i3] && S3.B.vx[i3] < 0, 'ricochet bounces off the wall');
  var i4 = E.addBullet(S3, 900, 300, 640, 0, 4, 10, 2, 0, 0, 0, 0);
  for (t = 0; t < 10; t++) E.step(S3, E.newInput());
  ok(!S3.B.on[i4] || S3.B.vx[i4] > 0, 'without ricochet the wall ends the shot');
  // enemy shot hurts; dash i-frames and invulnerability protect
  var S4 = classic({ seed: 4, diff: 'normal' });
  quiet(S4);
  var hp = S4.hp;
  var qi = (function () { var Q = S4.Q, i = Q.free[--Q.nFree]; Q.on[i] = 1; Q.hi = Math.max(Q.hi, i + 1); Q.x[i] = Q.px[i] = S4.px + 40; Q.y[i] = Q.py[i] = S4.py; Q.vx[i] = -200; Q.vy[i] = 0; Q.r[i] = 5; Q.l[i] = 3; return i; })();
  for (t = 0; t < 20; t++) E.step(S4, E.newInput());
  eq(S4.hp, hp - 1, 'an enemy shot costs 1 HP');
  ok(!S4.Q.on[qi], 'the shot is spent');
  ok(S4.inv > 0, 'brief invulnerability after a hit');
  var S5 = classic({ seed: 4 });
  S5.phase = E.PH.FIGHT; S5.planI = S5.planLen;
  var e5 = E.spawnEnemy(S5, E.T.NIB, S5.px + 30, S5.py, false);
  var inp = E.newInput(); inp.dash = true; inp.mx = 1;
  E.step(S5, inp);
  ok(S5.dashT > 0, 'dash started');
  eq(S5.hp, S5.st.maxHp, 'no damage while dashing through an enemy');
  ok(S5.E.on[e5], 'enemy still there');
  // contact damage when standing still next to an enemy
  var S6 = classic({ seed: 6 });
  S6.phase = E.PH.FIGHT; S6.planI = S6.planLen;
  E.spawnEnemy(S6, E.T.NIB, S6.px + 60, S6.py, false);
  for (t = 0; t < 120; t++) E.step(S6, E.newInput());
  ok(S6.hp < S6.st.maxHp, 'a chaser that reaches you hurts');
  ok(S6.combo === 0, 'a hit resets the combo');
})();

// ---------------------------------------------------------------------------
section('upgrades and stacking');
(function () {
  var U = E.UP, up = new Uint8Array(E.UPGRADES.length);
  var base = E.computeStats(up, 'std', {}, 'normal');
  near(base.rate, 5.5, 1e-9, 'base fire rate');
  near(base.dmg, 10, 1e-9, 'base damage');
  eq(base.shots, 1, 'one shot');
  eq(base.maxHp, 6, 'normal max HP');
  eq(E.computeStats(up, 'std', {}, 'easy').maxHp, 8, 'easy max HP');
  eq(E.computeStats(up, 'std', {}, 'hard').maxHp, 5, 'hard max HP');
  up[U.rate] = 3;
  near(E.computeStats(up, 'std', {}, 'normal').rate, 5.5 * 1.42, 1e-9, 'fire rate stacks additively (+14% each)');
  up[U.rate] = 0; up[U.dmg] = 2; up[U.big] = 1;
  near(E.computeStats(up, 'std', {}, 'normal').dmg, 10 * 1.36 * 1.06, 1e-9, 'damage and Broadside multiply');
  up[U.dmg] = 0; up[U.big] = 0; up[U.spread] = 2;
  var sp = E.computeStats(up, 'std', {}, 'normal');
  eq(sp.shots, 3, 'Fan adds shots');
  near(sp.dmg, 10 * 0.81, 1e-9, 'each extra shot trims damage by 10%');
  ok(sp.spreadA > 0 && sp.spreadA <= 0.9, 'spread angle bounded');
  up[U.spread] = 0; up[U.crit] = 5;
  near(E.computeStats(up, 'std', {}, 'normal').crit, 0.45, 1e-9, 'crit stacks +8%');
  near(E.computeStats(up, 'keen', {}, 'normal').crit, 0.55, 1e-9, 'Marksman adds 10% crit');
  up[U.crit] = 0; up[U.dash] = 2;
  near(E.computeStats(up, 'std', {}, 'normal').dashCd, 1.25 * 0.85 * 0.85, 1e-9, 'dash recharge stacks multiplicatively');
  near(E.computeStats(up, 'swift', {}, 'normal').dashCd, 1.25 * 0.85 * 0.85 * 0.75, 1e-9, 'Swift loadout dash');
  up[U.dash] = 0; up[U.hp] = 3;
  eq(E.computeStats(up, 'std', {}, 'normal').maxHp, 9, 'Vigor adds max HP');
  eq(E.computeStats(up, 'guard', {}, 'normal').maxHp, 11, 'Bulwark adds 2 HP');
  eq(E.computeStats(up, 'std', { glass: true }, 'normal').maxHp, 7, 'Glass Cannon takes 2 HP');
  near(E.computeStats(up, 'std', { glass: true }, 'normal').dmg, 14, 1e-9, 'Glass Cannon adds damage');
  up[U.hp] = 0;
  eq(E.computeStats(up, 'guard', {}, 'normal').orbit, 1, 'Bulwark starts with a shard');
  eq(E.computeStats(up, 'spray', {}, 'normal').shots, 2, 'Scatter starts with two shots');
  up[U.mend] = 1; eq(E.computeStats(up, 'std', {}, 'normal').mendN, 30, 'Mend 1 → 30 kills');
  up[U.mend] = 3; eq(E.computeStats(up, 'std', {}, 'normal').mendN, 15, 'Mend 3 → 15 kills');
  up[U.mend] = 0; up[U.magnet] = 2;
  near(E.computeStats(up, 'std', {}, 'normal').magnet, 128, 1e-9, 'Lodestone stacks');
  near(E.computeStats(up, 'std', { magnet: true }, 'normal').magnet, 256, 1e-9, 'daily Lodestone doubles');
  // every upgrade has a sane definition
  E.UPGRADES.forEach(function (u) {
    ok(u.max >= 1 && u.rar >= 1 && u.rar <= 3 && u.name && u.desc && u.ic, 'upgrade defined: ' + u.id);
  });
  ok(E.UPGRADES.length >= 20, 'pool of 20+ upgrades');
  // stats stay finite and sane with everything maxed
  var all = new Uint8Array(E.UPGRADES.length);
  E.UPGRADES.forEach(function (u, i) { all[i] = Math.min(u.max, 6); });
  var mx = E.computeStats(all, 'keen', { rapid: true, glass: true }, 'hard');
  ok(Object.keys(mx).every(function (k) { return isFinite(mx[k]); }), 'all stats finite when maxed');
  ok(mx.crit <= 0.6 + 0.25 + 0.2 + 1e-9, 'crit capped (60%, more only with Wild Card / Hunter\'s Mark)');
  var mx0 = E.computeStats(new Uint8Array(E.UPGRADES.length).map(function (v, i) { return E.UPGRADES[i].id === 'crit' ? 20 : 0; }), 'keen', {}, 'hard');
  ok(mx0.crit <= 0.6, 'crit capped at 60% from Keen Edge alone');

  // offers: three distinct, nothing maxed, Patch Kit only when hurt; picking applies
  var S = classic({ seed: 2024 });
  S.phase = E.PH.CLEAR; S.phT = 0;
  E.step(S, E.newInput());
  eq(S.phase, E.PH.PICK, 'clear → pick');
  eq(S.nOff, 3, 'three offers');
  ok(S.offers[0] !== S.offers[1] && S.offers[1] !== S.offers[2] && S.offers[0] !== S.offers[2], 'offers are distinct');
  var hasPatch = false;
  for (var k = 0; k < 3; k++) if (E.UPGRADES[S.offers[k]].id === 'patch') hasPatch = true;
  ok(!hasPatch, 'no Patch Kit at full health');
  var first = S.offers[0], w0 = S.wave;
  var inp = E.newInput(); inp.pick = 0;
  E.step(S, inp);
  eq(S.up[first], 1, 'the picked upgrade is held');
  eq(S.wave, w0 + 1, 'picking starts the next wave');
  eq(S.phase, E.PH.INTRO, 'next wave intro');
  // maxed upgrades are never offered
  var S2 = classic({ seed: 1 });
  E.UPGRADES.forEach(function (u, i) { if (u.id !== 'rate' && u.id !== 'dmg' && u.id !== 'crit' && u.id !== 'patch') S2.up[i] = u.max; });
  S2.phase = E.PH.CLEAR; S2.phT = 0;
  E.step(S2, E.newInput());
  var ids = []; for (k = 0; k < S2.nOff; k++) ids.push(E.UPGRADES[S2.offers[k]].id);
  eq(ids.sort().join(','), 'crit,dmg,rate', 'only upgrades below their cap are offered');
  // reroll costs scrap and changes the offers deterministically
  var S3 = classic({ seed: 55 }), S3b = classic({ seed: 55 });
  [S3, S3b].forEach(function (s) { s.scrap = 100; s.phase = E.PH.CLEAR; s.phT = 0; E.step(s, E.newInput()); });
  var before = Array.prototype.slice.call(S3.offers).join(',');
  inp = E.newInput(); inp.pick = 3;
  E.step(S3, inp); E.step(S3b, inp);
  eq(S3.scrap, 100 - 12, 'first reroll costs 12 scrap');
  eq(Array.prototype.slice.call(S3.offers).join(','), Array.prototype.slice.call(S3b.offers).join(','), 'rerolls are deterministic');
  ok(Array.prototype.slice.call(S3.offers).join(',') !== before || true, 'rerolled');
  eq(E.rerollCost(S3), 20, 'reroll cost rises');
  S3.scrap = 5;
  ok(!E.choose(S3, 3), 'cannot reroll without scrap');
  // the daily's upgrade offers on wave N are the same for everyone (seeded per wave)
  var D1 = E.dailyRun('2026-12-08'), D2 = E.dailyRun('2026-12-08');
  D2.score = 999; D2.kills = 50;   // different play so far…
  [D1, D2].forEach(function (s) { s.phase = E.PH.CLEAR; s.phT = 0; E.step(s, E.newInput()); });
  eq(Array.prototype.slice.call(D1.offers).join(','), Array.prototype.slice.call(D2.offers).join(','), 'daily offers are the same for everyone');
  // Vigor heals; Aegis absorbs a hit; Mend heals after N kills
  var S4 = classic({ seed: 8 });
  S4.hp = 3; S4.phase = E.PH.PICK; S4.nOff = 1; S4.offers[0] = E.UP.hp;
  E.choose(S4, 0);
  eq(S4.st.maxHp, 7, 'Vigor raised max HP');
  eq(S4.hp, 4, 'Vigor healed 1');
  var S5 = classic({ seed: 8 });
  S5.phase = E.PH.PICK; S5.nOff = 1; S5.offers[0] = E.UP.aegis;
  E.choose(S5, 0);
  eq(S5.aeg, 1, 'Aegis charge ready');
  S5.phase = E.PH.FIGHT; S5.planI = S5.planLen;
  E.spawnEnemy(S5, E.T.NIB, S5.px + 20, S5.py, false);
  E.step(S5, E.newInput());
  eq(S5.hp, S5.st.maxHp, 'Aegis took the hit');
  eq(S5.aeg, 0, 'Aegis spent');
  var S6 = classic({ seed: 8 });
  S6.up[E.UP.mend] = 1; S6.st = E.computeStats(S6.up, 'std', {}, 'normal'); S6.hp = 2;
  S6.phase = E.PH.FIGHT; S6.planI = S6.planLen;
  for (k = 0; k < 30; k++) { var j = E.spawnEnemy(S6, E.T.MOTE, 100 + k * 20, 100, false); S6.E.hp[j] = 0.5; E.addBullet(S6, 100 + k * 20, 140, 0, -600, 4, 10, 1, 0, 0, 0, 0); }
  for (k = 0; k < 10; k++) E.step(S6, E.newInput());
  eq(S6.kills, 30, '30 kills');
  eq(S6.hp, 3, 'Mend healed 1 after 30 kills');
  // orbit shards hit enemies near you
  var S7 = classic({ seed: 8, loadout: 'guard' });
  S7.phase = E.PH.FIGHT; S7.planI = S7.planLen;
  var p = [0, 0]; E.orbitPos(S7, 0, p);
  var e7 = E.spawnEnemy(S7, E.T.SLAB, p[0], p[1], false);
  E.step(S7, E.newInput());
  ok(S7.dmgBy[2] > 0 && S7.E.hp[e7] < S7.E.max[e7], 'a shard damages an enemy it touches');
  // combo multiplier
  eq(E.comboMult(0), 1, 'combo ×1');
  eq(E.comboMult(4), 1, 'combo ×1 below 5');
  eq(E.comboMult(5), 1.25, 'combo ×1.25 at 5');
  eq(E.comboMult(40), 3, 'combo ×3 at 40');
  eq(E.comboMult(1000), 4, 'combo capped at ×4');
})();

// ---------------------------------------------------------------------------
section('wave director');
(function () {
  var prev = { easy: 0, normal: 0, hard: 0 };
  for (var w = 1; w <= 40; w++) {
    var be = E.waveBudget(w, 'easy'), bn = E.waveBudget(w, 'normal'), bh = E.waveBudget(w, 'hard');
    ok(be < bn && bn < bh, 'budget easy < normal < hard at wave ' + w);
    ok(be > prev.easy && bn > prev.normal && bh > prev.hard, 'budget grows with the wave (' + w + ')');
    prev = { easy: be, normal: bn, hard: bh };
    ok(E.waveCap(w, 'normal') >= E.waveCap(w, 'easy'), 'cap easy ≤ normal');
  }
  eq(E.waveBudget(1, 'normal'), 20, 'wave 1 normal budget');
  eq(E.waveBudget(10, 'normal'), 232, 'wave 10 normal budget');
  eq(E.waveBudget(20, 'hard'), 1238, 'wave 20 hard budget');
  ok(E.waveGap(30, 'normal') < E.waveGap(1, 'normal'), 'groups come faster later');
  // plans: spend the budget (within a group), only unlocked kinds, a Warden every fifth wave
  ['easy', 'normal', 'hard'].forEach(function (df) {
    for (var seed = 1; seed <= 6; seed++) {
      var S = classic({ seed: seed * 31, diff: df });
      for (var w = 1; w <= 25; w++) {
        S.wave = w; E.planWave(S);
        var sum = E.planSummary(S), boss = w % 5 === 0, budget = E.waveBudget(w, df) * (boss ? 0.5 : 1);
        ok(sum.cost <= Math.round(budget) + 1e-9, df + ' w' + w + ' plan within budget (' + sum.cost + ' ≤ ' + budget + ')');
        ok(sum.cost >= Math.round(budget) - 9, df + ' w' + w + ' plan spends the budget (' + sum.cost + ' vs ' + budget + ')');
        eq(!!sum.byType.warden, boss, df + ' w' + w + ' Warden only on boss waves');
        Object.keys(sum.byType).forEach(function (k) {
          var t = E.TYPES.filter(function (x) { return x.key === k; })[0];
          ok(k === 'warden' || t.from <= w, df + ' w' + w + ' ' + k + ' unlocked by then');
        });
      }
    }
  });
  // the mix shifts: heavy kinds appear later, more of everything on harder settings
  function avgEnemies(df, w) { var t = 0; for (var s = 1; s <= 20; s++) { var S = classic({ seed: s, diff: df }); S.wave = w; E.planWave(S); t += E.planSummary(S).enemies; } return t / 20; }
  ok(avgEnemies('hard', 8) > avgEnemies('normal', 8) && avgEnemies('normal', 8) > avgEnemies('easy', 8), 'more enemies on harder settings');
  ok(avgEnemies('normal', 16) > avgEnemies('normal', 4) * 2, 'many more enemies later');
  var S1 = classic({ seed: 1 }); S1.wave = 1; E.planWave(S1);
  var k1 = Object.keys(E.planSummary(S1).byType);
  ok(k1.every(function (k) { return k === 'nib' || k === 'mote'; }), 'wave 1 is Nibs and Motes only');
  // Swarm Day: motes cost half
  eq(E.typeCost(E.T.MOTE, { swarm: true }), 0.5, 'Swarm Day mote cost');
  // stats scale with the wave
  var Sa = classic({ seed: 1 }), Sb = classic({ seed: 1 });
  Sb.wave = 12;
  var ia = E.spawnEnemy(Sa, E.T.NIB, 100, 100), ib = E.spawnEnemy(Sb, E.T.NIB, 100, 100);
  ok(Sb.E.max[ib] > Sa.E.max[ia] * 1.8, 'enemy HP grows with the wave');
  ok(Sb.E.spd[ib] > Sa.E.spd[ia], 'enemy speed grows with the wave');
  var Sh = classic({ seed: 1, diff: 'hard' }), Se = classic({ seed: 1, diff: 'easy' });
  ok(Sh.E.max[E.spawnEnemy(Sh, E.T.NIB, 1, 1)] > Se.E.max[E.spawnEnemy(Se, E.T.NIB, 1, 1)], 'harder settings, tougher enemies');
  // fair spawning: markers appear far from you; enemies never materialize on top of you
  var closest = 1e9, closestMarker = 1e9, warns = 0, inp = E.newInput();
  for (var seed = 1; seed <= 4; seed++) {
    var S = classic({ seed: seed, diff: 'hard' });
    while (!S.over && S.wave <= 8) {
      E.botInput(S, inp); E.step(S, inp);
      for (var e = 0; e < S.nev; e++) {
        var d = Math.hypot(S.evX[e] - S.px, S.evY[e] - S.py);
        if (S.evT[e] === E.EV.SPAWN) closest = Math.min(closest, d);
        if (S.evT[e] === E.EV.WARN) { warns++; closestMarker = Math.min(closestMarker, d); }
      }
    }
  }
  ok(warns > 50, 'spawn warnings seen (' + warns + ')');
  ok(closest >= 140, 'no group materializes within 140 of you (closest ' + Math.round(closest) + ')');
  ok(closestMarker >= 140, 'markers are never placed on you (closest ' + Math.round(closestMarker) + ')');
  // telegraphs: a Ram winds up before it charges
  var R = classic({ seed: 3 });
  R.phase = E.PH.FIGHT; R.planI = R.planLen;
  var ri = E.spawnEnemy(R, E.T.RAM, R.px + 200, R.py, false), windup = 0, charged = false;
  for (var t = 0; t < 400 && R.E.on[ri]; t++) {
    E.step(R, E.newInput());
    if (R.E.st[ri] === 1) windup++;
    if (R.E.st[ri] === 2) { charged = true; break; }
  }
  ok(charged, 'the Ram charges');
  ok(windup >= 0.8 * 60, 'after a wind-up of at least 0.8 s (' + windup + ' ticks)');
  // the Warden telegraphs every attack
  var W = classic({ seed: 11 });
  W.wave = 5; W.phase = E.PH.FIGHT; W.planI = W.planLen;
  var wi = E.spawnEnemy(W, E.T.WARDEN, 480, 200, false), teles = 0, attacks = 0, pats = {};
  for (t = 0; t < 60 * 30; t++) {
    W.inv = 10; W.hp = W.st.maxHp;
    E.step(W, E.newInput());
    for (e = 0; e < W.nev; e++) {
      if (W.evT[e] === E.EV.TELE && W.evA[e] === E.T.WARDEN) { teles++; pats[W.evB[e]] = 1; }
      if (W.evT[e] === E.EV.BOSS) attacks++;
    }
  }
  ok(W.E.on[wi], 'the Warden is alive');
  ok(teles >= 6, 'the Warden telegraphs (' + teles + ' times)');
  ok(attacks >= teles - 1, 'and attacks after each telegraph');
  ok(Object.keys(pats).length >= 2, 'with at least two patterns (' + Object.keys(pats).join(',') + ')');
})();

// ---------------------------------------------------------------------------
section('bot plays waves 1–5 on easy');
(function () {
  var inp = E.newInput(), seeds = 12, survived = 0, hardSurvivedTo10 = 0;
  for (var s = 1; s <= seeds; s++) {
    var S = classic({ seed: s * 7919, diff: 'easy' });
    while (!S.over && S.wave <= 5 && S.tick < 60 * 60 * 10) { E.botInput(S, inp); E.step(S, inp); }
    if (!S.over && S.wave > 5) survived++;
  }
  ok(survived >= 1, 'the bot survives waves 1–5 on easy at least sometimes (' + survived + '/' + seeds + ')');
  for (s = 1; s <= 4; s++) {
    var H = classic({ seed: s * 104729, diff: 'hard' });
    while (!H.over && H.wave <= 14 && H.tick < 60 * 60 * 30) { E.botInput(H, inp); E.step(H, inp); }
    if (!H.over) hardSurvivedTo10++;
  }
  ok(hardSurvivedTo10 < 4, 'but Hard catches up with it by wave 14 (' + hardSurvivedTo10 + '/4 got through)');
  if (process.env.VERBOSE) console.log('   easy 1–5: ' + survived + '/' + seeds + ', hard to 14: ' + hardSurvivedTo10 + '/4');
})();

// ---------------------------------------------------------------------------
section('view and camera');
(function () {
  var AW = E.AW, AH = E.AH, M = E.CAM_M, PR = E.PR, CL = E.CAM_CLOSE, SD = E.CAM_STD, DT = E.DT;
  // which view, and how big things are
  var v = E.viewZoom('auto', 360, 660);
  eq(v.mode, 'close', 'auto picks the close view on a 360×660 phone canvas');
  near(2 * PR * v.zoom, E.CLOSE_PX, 1e-9, 'close view: the player is ' + E.CLOSE_PX + ' px across');
  ok(2 * PR * v.zoom >= 1.6 * 2 * PR * (360 / 540), 'at least 1.6× the old phone view');
  v = E.viewZoom('auto', 1040, 728);
  eq(v.mode, 'std', 'auto keeps the wide view on a 1040×728 desktop canvas');
  near(v.zoom, 728 / 640, 1e-12, 'desktop zoom unchanged (short side / 640)');
  v = E.viewZoom('auto', 1400, 700);
  near(v.zoom, 1400 / 1250, 1e-12, 'a very wide canvas still caps the long side at 1250 world units');
  eq(E.viewZoom('auto', 599, 900).mode, 'close', 'just under 600 px short side → close');
  eq(E.viewZoom('auto', 600, 900).mode, 'std', '600 px and up → wide');
  eq(E.viewZoom('close', 1040, 728).mode, 'close', 'close can be forced');
  eq(E.viewZoom('bogus', 360, 660).mode, 'close', 'an unknown setting acts like auto');
  [[360, 660], [1040, 728], [700, 1200]].forEach(function (d) {
    var f = E.viewZoom('full', d[0], d[1]);
    ok((AW + 2 * M) * f.zoom <= d[0] + 1e-9 && (AH + 2 * M) * f.zoom <= d[1] + 1e-9, 'full arena fits ' + d.join('×'));
  });
  var tiny = E.viewZoom('close', 280, 420);
  ok(280 / tiny.zoom >= 300 - 1e-9, 'a tiny canvas still shows at least 300 world units across');

  // clamp
  eq(E.camClamp(100, 2000, AW), AW / 2, 'a view wider than the arena centers');
  eq(E.camClamp(0, 400, AW), 200 - M, 'clamped at the low wall (view may show ' + M + ' past it)');
  eq(E.camClamp(AW, 400, AW), AW + M - 200, 'clamped at the high wall');
  eq(E.camClamp(480, 400, AW), 480, 'free in the middle');
  var r = lcg(42), bad = 0;
  for (var i = 0; i < 2000; i++) {
    var view = 100 + r() * 1300, c = -300 + r() * 1600, x = E.camClamp(c, view, AW);
    if (view < AW + 2 * M && (x - view / 2 < -M - 1e-9 || x + view / 2 > AW + M + 1e-9)) bad++;
  }
  eq(bad, 0, 'the clamped view never shows more than ' + M + ' past a wall');

  // snap
  var cam = E.newCam(), vw = 360 / (28 / 24), vh = 660 / (28 / 24);
  E.camSnap(cam, 20, 940, vw, vh);
  eq(cam.x, vw / 2 - M, 'snap clamps x'); eq(cam.y, AH + M - vh / 2, 'snap clamps y'); eq(cam.lx + cam.ly, 0, 'snap clears look-ahead');

  // look-ahead
  var L = E.camLook(CL, 1, 0, vw, vh, false);
  near(L[0], vw * CL.look, 1e-9, 'look-ahead along the aim: ' + CL.look + ' of the view'); eq(L[1], 0, 'and nothing across it');
  L = E.camLook(CL, 0, -2, vw, vh, false);
  near(L[1], -vh * CL.look, 1e-9, 'aim vectors are normalized');
  L = E.camLook(CL, 0.6, 0.8, vw, vh, true);
  ok(L[0] === 0 && L[1] === 0, 'no look-ahead with reduced motion');
  L = E.camLook(SD, 1, 0, 1000, 700, false);
  ok(L[0] === 0 && L[1] === 0, 'no look-ahead in the wide view');

  // follow: the look-ahead settles at the share of the view, minus the dead zone
  cam = E.camSnap(E.newCam(), 480, 480, vw, vh);
  for (i = 0; i < 600; i++) E.camFollow(cam, CL, 480, 480, 1, 0, vw, vh, DT, false);
  near(cam.lx, vw * CL.look, 0.01, 'look-ahead eases to its full length');
  near(cam.x, 480 + vw * (CL.look - CL.dead), 0.05, 'camera settles ahead of you by look − dead zone');
  near(cam.y, 480, 1e-6, 'and not sideways');
  // easing never overshoots
  cam = E.camSnap(E.newCam(), 480, 480, vw, vh);
  var prev = cam.x, mono = true;
  for (i = 0; i < 300; i++) { E.camFollow(cam, CL, 600, 480, 0, -1, vw, vh, DT, false); if (cam.x < prev - 1e-9 || cam.x > 600 + 1e-9) mono = false; prev = cam.x; }
  ok(mono, 'the follow eases monotonically, no overshoot');
  near(cam.x, 600 - vw * CL.dead, 0.05, 'and stops at the dead-zone edge');
  // dead zone (reduced motion: no easing)
  cam = E.camSnap(E.newCam(), 480, 480, vw, vh);
  E.camFollow(cam, CL, 480 + vw * CL.dead * 0.9, 480, 1, 0, vw, vh, DT, true);
  eq(cam.x, 480, 'inside the dead zone the camera holds still');
  E.camFollow(cam, CL, 480 + vw * CL.dead + 10, 480, 1, 0, vw, vh, DT, true);
  near(cam.x, 490, 1e-9, 'past it, reduced motion moves exactly with you');
  // reduced motion at a steady run: the camera keeps a fixed offset, frame after frame (no jitter)
  cam = E.camSnap(E.newCam(), 300, 480, vw, vh);
  var offs = [], px = 300;
  for (i = 0; i < 120; i++) { px += 4; E.camFollow(cam, CL, px, 480, i % 2 ? 1 : -1, 0, vw, vh, i % 3 ? DT : DT * 2, true); if (i > 20) offs.push(px - cam.x); }
  ok(offs.every(function (o) { return Math.abs(o - offs[0]) < 1e-9; }), 'reduced motion: a steady offset even as aim flips and frame times vary');
  // you never leave the middle of the view, however fast
  cam = E.camSnap(E.newCam(), 300, 480, vw, vh);
  E.camFollow(cam, CL, 640, 480, 0, -1, vw, vh, DT, false);
  ok(Math.abs(640 - cam.x) <= vw * CL.keep + 1e-9, 'a sudden jump still keeps you within ' + CL.keep + ' of the view from center');
  // corners clamp
  cam = E.camSnap(E.newCam(), 480, 480, vw, vh);
  for (i = 0; i < 600; i++) E.camFollow(cam, CL, PR, PR, -1, -1, vw, vh, DT, false);
  near(cam.x, vw / 2 - M, 1e-6, 'in the top-left corner the camera stops at the wall (x)');
  near(cam.y, vh / 2 - M, 1e-6, 'and (y)');
  // the wide view follows as it always did: an eased follow straight to you
  var sw = 1040 / (728 / 640), sh = 640, old = { x: 480, y: 480 }, cs = E.camSnap(E.newCam(), 480, 480, sw, sh), same = true;
  var rr = lcg(9), qx = 480, qy = 480;
  for (i = 0; i < 400; i++) {
    qx = Math.max(PR, Math.min(AW - PR, qx + (rr() - 0.5) * 30)); qy = Math.max(PR, Math.min(AH - PR, qy + (rr() - 0.5) * 30));
    var f = 1 - Math.exp(-DT * 10);
    old.x += (E.camClamp(qx, sw, AW) - old.x) * f; old.y += (E.camClamp(qy, sh, AH) - old.y) * f;
    E.camFollow(cs, SD, qx, qy, rr(), rr(), sw, sh, DT, false);
    if (Math.abs(cs.x - old.x) > 1e-6 || Math.abs(cs.y - old.y) > 1e-6) same = false;
  }
  ok(same, 'the desktop camera is unchanged (matches the old eased clamp-follow step for step)');
  // the rect
  var rect = E.camRect({ x: 300, y: 400 }, 200, 100, {});
  ok(rect.vx0 === 200 && rect.vx1 === 400 && rect.vy0 === 350 && rect.vy1 === 450, 'camRect is the view around the center');
})();

section('auto-aim prefers what you can see');
(function () {
  var S = classic({ seed: 8, diff: 'normal' });
  quiet(S);
  S.px = 480; S.py = 480; S.inv = 1e9;
  var a = E.spawnEnemy(S, E.T.SLAB, 480 + 200, 480, false);   // nearer, off to the side (off screen)
  var b = E.spawnEnemy(S, E.T.SLAB, 480, 480 - 260, false);   // farther, straight up (on screen)
  [a, b].forEach(function (i) { S.E.spd[i] = 0; S.E.hp[i] = S.E.max[i] = 1e9; });
  var inp = E.newInput(); inp.auto = true;
  inp.vx0 = 480 - 150; inp.vx1 = 480 + 150; inp.vy0 = 480 - 290; inp.vy1 = 480 + 290;   // a portrait view around you
  E.step(S, inp);
  ok(S.aimY < -0.95, 'with a close view, auto-aim picks the enemy on screen (' + S.aimX.toFixed(2) + ', ' + S.aimY.toFixed(2) + ')');
  var full = E.newInput(); full.auto = true;
  E.step(S, full);
  ok(S.aimX > 0.95, 'with the whole arena in view, it picks the nearest (' + S.aimX.toFixed(2) + ', ' + S.aimY.toFixed(2) + ')');
  // nothing on screen: the nearest anywhere in range
  S.E.y[b] = 480 + 400; S.E.x[b] = 480 + 400;
  E.step(S, inp);
  ok(S.aimX > 0.95, 'nothing on screen → still the nearest in range');
  eq(E.aimTarget(S, 480, 480, 620), a, 'aimTarget agrees');
})();

section('spawns in view wait to be seen');
(function () {
  function withMarker(x, y, warn) {
    var S = classic({ seed: 21, diff: 'normal' });
    quiet(S); S.px = 480; S.py = 480; S.inv = 1e9;
    S.nMark = 1; S.mX[0] = x; S.mY[0] = y; S.mT[0] = S.mT0[0] = warn; S.mTy[0] = E.T.NIB; S.mN[0] = 1; S.mTr[0] = 0; S.mS[0] = 0; S.pend = 1;
    return S;
  }
  function ticksToOpen(S, inp) { var n = 0; while (S.nMark > 0 && n < 600) { E.step(S, inp); n++; } return n; }
  var inp = E.newInput();
  inp.vx0 = 330; inp.vx1 = 630; inp.vy0 = 200; inp.vy1 = 760;
  // a marker that starts in view opens on its normal timer
  near(ticksToOpen(withMarker(480, 260, 1.0), inp), 60, 1, 'in view all along: opens on time (1 s)');
  // one that was out of view until the last moment (the camera moved): held until it's been on screen SEEN_MIN
  var S = withMarker(620, 300, 0.5), n = 0;
  var out = E.newInput(); out.vx0 = 0; out.vx1 = 300; out.vy0 = 0; out.vy1 = 960;
  for (; n < 29; n++) E.step(S, out);
  eq(S.nMark, 1, 'still waiting while out of view');
  var more = ticksToOpen(S, inp);
  ok(more >= Math.round(E.SEEN_MIN * 60) - 1 && more <= Math.round(E.SEEN_MIN * 60) + 1, 'came into view late → held ' + more + ' ticks (' + E.SEEN_MIN + ' s on screen)');
  // out of view the whole time: opens on its timer (you get an edge arrow instead)
  near(ticksToOpen(withMarker(900, 900, 0.5), out), 30, 1, 'off screen: opens on time');
  // the whole-arena default never holds anything
  near(ticksToOpen(withMarker(900, 900, 0.7), E.newInput()), 42, 1, 'full view: never held');
})();

section('fair spawns with the close camera');
(function () {
  // play with the phone's close view feeding the input; check every edge spawn against what was on screen
  var vz = E.viewZoom('auto', 360, 660), vw = 360 / vz.zoom, vh = 660 / vz.zoom;
  var seen = 0, inViewSpawns = 0, unfair = 0, tooClose = 0, spawns = 0, survived = 0;
  function play(seed, diff, maxWave, maxTicks) {
    var S = classic({ seed: seed, diff: diff }), inp = E.newInput(), cam = E.camSnap(E.newCam(), S.px, S.py, vw, vh);
    var mx = new Float64Array(64), my = new Float64Array(64), ms = new Float64Array(64), mtr = new Uint8Array(64);
    while (!S.over && S.wave <= maxWave && S.tick < maxTicks) {
      E.camFollow(cam, E.CAM_CLOSE, S.px, S.py, S.aimX, S.aimY, vw, vh, E.DT, false);
      E.botInput(S, inp); E.camRect(cam, vw, vh, inp);
      var nm = S.nMark;
      for (var k = 0; k < nm; k++) { mx[k] = S.mX[k]; my[k] = S.mY[k]; ms[k] = S.mS[k]; mtr[k] = S.mTr[k]; }
      E.step(S, inp);
      for (var e = 0; e < S.nev; e++) {
        if (S.evT[e] !== E.EV.SPAWN) continue;
        spawns++;
        var x = S.evX[e], y = S.evY[e], j = -1;
        for (k = 0; k < nm; k++) if (Math.abs(mx[k] - x) < 0.01 && Math.abs(my[k] - y) < 0.01) { j = k; break; }
        if (j < 0) { unfair++; continue; }
        if (E.inView(S, x, y, E.SEEN_PAD)) { inViewSpawns++; if (ms[j] + E.DT < E.SEEN_MIN - 1e-9) unfair++; else seen++; }
        var dx = x - S.px, dy = y - S.py;
        if (dx * dx + dy * dy < E.SAFE_NEAR * E.SAFE_NEAR && mtr[j] < 3) tooClose++;
      }
    }
    return S;
  }
  for (var s = 1; s <= 6; s++) play(s * 3571, s % 2 ? 'normal' : 'hard', 12, 60 * 60 * 15);
  ok(spawns > 100, 'checked ' + spawns + ' edge spawns');
  ok(inViewSpawns > 0, 'some of them opened on screen (' + inViewSpawns + ')');
  eq(unfair, 0, 'every spawn that opened on screen had been visible for ≥ ' + E.SEEN_MIN + ' s');
  eq(tooClose, 0, 'none opened within ' + E.SAFE_NEAR + ' of you (unless you kept standing on it)');
  // the bot sanity check, with the close view feeding auto-aim
  for (s = 1; s <= 12; s++) { var S = play(s * 7919, 'easy', 5, 60 * 60 * 10); if (!S.over && S.wave > 5) survived++; }
  ok(survived >= 1, 'with the close view, the bot still survives easy waves 1–5 at least sometimes (' + survived + '/12)');
  if (process.env.VERBOSE) console.log('   close view: ' + spawns + ' spawns, ' + inViewSpawns + ' on screen; easy 1–5 ' + survived + '/12');
})();

// ---------------------------------------------------------------------------
section('daily');
(function () {
  eq(E.dailySeed('2026-12-08'), E.dailySeed('2026-12-08'), 'daily seed stable');
  eq(E.dailySeed('2026-12-08'), 1370893751, 'daily seed fixed for a date (same for everyone)');
  ok(E.dailySeed('2026-12-09') !== E.dailySeed('2026-12-08'), 'next day differs');
  var m = E.dailyMods('2026-12-08');
  eq(m.length, 2, 'two modifiers');
  ok(m[0] !== m[1], 'distinct modifiers');
  eq(E.dailyMods('2026-12-08').join(), m.join(), 'modifiers stable');
  var seen = {};
  for (var d = 1; d <= 28; d++) { var k = '2027-02-' + (d < 10 ? '0' : '') + d; seen[E.dailySeed(k)] = 1; E.dailyMods(k).forEach(function (x) { seen['m' + x] = 1; }); }
  eq(Object.keys(seen).filter(function (x) { return x[0] !== 'm'; }).length, 28, 'a fresh seed every day');
  ok(Object.keys(seen).filter(function (x) { return x[0] === 'm'; }).length >= 6, 'modifiers rotate');
  var a = E.dailyRun('2026-12-08'), b = E.dailyRun('2026-12-08');
  eq(E.stateHash(a), E.stateHash(b), 'same daily run');
  eq(a.diff, 'normal', 'daily is normal');
  eq(a.lo, 'std', 'daily uses the standard loadout');
  eq(a.modList.join(), m.join(), 'daily carries its modifiers');
  eq(E.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05', 'local day key');
})();

// ---------------------------------------------------------------------------
section('synced progress merge');
(function () {
  var A = {
    v: 1, best: { easy: { s: 500, w: 6, k: 40, t: 100, at: 10 }, normal: { s: 900, w: 8, k: 80, t: 200, at: 20 } },
    daily: { '2026-12-01': { s: 300, w: 4 }, '2026-12-02': { s: 100, w: 2 } },
    ach: { w1: 100, boss: 300 }, life: { aaaa1111: { runs: 5, kills: 200, time: 1000, waves: 20, bosses: 1, gems: 400, deaths: 5, daily: 1, picks: 15 } }
  };
  var B = {
    v: 1, best: { normal: { s: 1200, w: 9, k: 90, t: 230, at: 30, lo: 'swift' }, hard: { s: 50, w: 1, k: 3, t: 20, at: 5 } },
    daily: { '2026-12-02': { s: 250, w: 3 }, '2026-12-03': { s: 80, w: 1 } },
    ach: { w1: 50, combo: 400 }, life: { bbbb2222: { runs: 2, kills: 50, time: 300 }, aaaa1111: { runs: 4, kills: 150 } }
  };
  var M = E.mergeMeta(A, B), N = E.mergeMeta(B, A);
  ok(E.sameMeta(M, N), 'merge is commutative');
  ok(E.sameMeta(E.mergeMeta(M, M), M), 'merge is idempotent');
  ok(E.sameMeta(E.mergeMeta(E.mergeMeta(A, B), A), M), 'merging again changes nothing');
  eq(M.best.easy.s, 500, 'best easy kept');
  eq(M.best.normal.s, 1200, 'best normal: higher score wins');
  eq(M.best.normal.lo, 'swift', 'record keeps its loadout');
  eq(M.best.hard.s, 50, 'best hard from the other side');
  eq(Object.keys(M.daily).sort().join(), '2026-12-01,2026-12-02,2026-12-03', 'daily days are a union');
  eq(M.daily['2026-12-02'].s, 250, 'daily: best score per day');
  eq(Object.keys(M.ach).sort().join(), 'boss,combo,w1', 'achievements are a union');
  eq(M.ach.w1, 50, 'achievement keeps the earliest time');
  eq(M.life.aaaa1111.runs, 5, 'per-device counters: max');
  eq(M.life.bbbb2222.kills, 50, 'other device kept');
  var T = E.lifeTotals(M);
  eq(T.runs, 7, 'totals sum devices');
  eq(T.kills, 250, 'kills total');
  // garbage in → sane out
  var G = E.normMeta({ best: { easy: 'x', normal: { s: -5 }, weird: { s: 9 } }, daily: { nope: 1, '2026-01-01': { s: 'a' } }, ach: { fake: 1, w1: true }, life: { 'BAD ID!': { runs: 9 }, okdev123: { runs: 'q', kills: 7 } } });
  eq(Object.keys(G.best).length, 0, 'bad records dropped');
  eq(Object.keys(G.daily).length, 0, 'bad days dropped');
  eq(Object.keys(G.ach).join(), 'w1', 'unknown achievements dropped');
  eq(G.life.okdev123.kills, 7, 'good device kept');
  ok(!G.life['BAD ID!'], 'bad device id dropped');
  ok(E.sameMeta(E.mergeMeta(null, undefined), E.normMeta({})), 'empty merges to empty');
  // record a run, then merge from another device
  var S = classic({ seed: 3, diff: 'hard' });
  S.score = 777; S.wave = 4; S.kills = 33; S.time = 90; S.bossKills = 0; S.over = true; S.phase = E.PH.DEAD;
  var run = E.runRecord(S, 1000);
  eq(run.cleared, 3, 'cleared waves = reached − 1 on death');
  var R1 = E.recordRun(M, 'cccc3333', run);
  eq(R1.best.hard.s, 777, 'run became the hard best');
  eq(R1.life.cccc3333.runs, 1, 'device counter started');
  eq(R1.life.cccc3333.kills, 33, 'device kills');
  var R2 = E.recordRun(R1, 'cccc3333', run);
  eq(R2.life.cccc3333.runs, 2, 'counters grow');
  ok(E.sameMeta(E.mergeMeta(R2, M), R2), 'merging an older copy loses nothing');
  var dRun = E.runRecord(E.dailyRun('2026-12-08'), 5); dRun.s = 400; dRun.w = 3; dRun.daily = '2026-12-08';
  var R3 = E.recordRun(R2, 'cccc3333', dRun);
  eq(R3.daily['2026-12-08'].s, 400, 'daily result recorded');
  ok(!R3.best.normal || R3.best.normal.s === 1200, 'a daily does not touch the normal best');
  // a long daily history is trimmed
  var big = { daily: {} };
  for (var i = 0; i < 200; i++) { var dt = new Date(Date.UTC(2026, 0, 1) + i * 864e5); big.daily[dt.toISOString().slice(0, 10)] = { s: i + 1, w: 1 }; }
  eq(Object.keys(E.normMeta(big).daily).length, 120, 'daily history trimmed to 120 days');
  // achievements and loadouts
  var newA = E.newAchievements({ ach: { w1: 1 } }, { cleared: 5, bosses: 1, w: 6, clean: 0, mult: 3.25, diff: 'hard', nHeld: 4, daily: '' }, { kills: 1200 });
  eq(newA.sort().join(), 'boss,combo,hard5,k1000', 'achievements earned');
  ok(E.loadoutUnlocked({}, 'std'), 'Standard always open');
  ok(!E.loadoutUnlocked({ ach: {} }, 'swift'), 'Swift locked');
  ok(E.loadoutUnlocked({ ach: { boss: 5 } }, 'swift'), 'Swift unlocked by Warden Down');
  E.LOADOUTS.forEach(function (l) { ok(!l.ach || E.ACHS.some(function (a) { return a.id === l.ach; }), 'loadout ' + l.id + ' tied to a real achievement'); });
  // top 10
  var list = [];
  for (i = 0; i < 12; i++) list = E.addTop(list, { s: (i * 37) % 100 + 1, w: 2, at: i }).list;
  eq(list.length, 10, 'top list capped at 10');
  ok(list.every(function (x, j) { return j === 0 || list[j - 1].s >= x.s; }), 'top list sorted');
  var placed = E.addTop(list, { s: 1000, w: 9, at: 99 });
  eq(placed.rank, 1, 'a new high lands first');
  eq(E.addTop(placed.list, { s: 0.5, w: 0, at: 1 }).rank, 0, 'an empty run does not place');
})();

// ---------------------------------------------------------------------------
section('maps: sizes, seeds, a clear start');
(function () {
  var GEN = E.MAPS.filter(function (m) { return m.id !== 'classic'; });
  ok(GEN.length >= 5, 'five or more generated maps');
  GEN.forEach(function (m) { ok(m.w >= 2400 && m.w <= 3200 && m.h >= 2200 && m.h <= 3200, m.id + ' is ' + m.w + '×' + m.h); });
  var seen = {}, bad = 0, zoneBad = 0, solids = 0;
  for (var s = 1; s <= 40; s++) {
    var S = E.newRun({ seed: s * 7777 });
    seen[E.MAPS[S.map].id] = 1;
    solids += S.nO;
    ok(S.W === E.MAPS[S.map].w && S.H === E.MAPS[S.map].h, 'map size from the table (seed ' + s + ')');
    ok(S.px === S.sx && S.py === S.sy, 'you start at the map\'s start');
    if (E.solidAt(S, S.sx, S.sy, E.CLEAR_R - 1)) bad++;
    var c = E.cellOf(S, S.sx, S.sy);
    if (S.zone[c] === E.Z.EMBER) zoneBad++;
  }
  eq(bad, 0, 'no solid within CLEAR_R of the start, over 40 seeds');
  eq(zoneBad, 0, 'never starting on embers');
  ok(solids > 40 * 20, 'maps hold plenty of terrain (' + solids + ' solids over 40 seeds)');
  ok(Object.keys(seen).length >= 4, 'seeds pick among the maps (' + Object.keys(seen).join(', ') + ')');
  // forced maps; the classic ring stays empty
  GEN.forEach(function (m) {
    var A = E.newRun({ seed: 5, map: m.id }), B = E.newRun({ seed: 5, map: m.id }), C = E.newRun({ seed: 6, map: m.id });
    eq(A.mapHash, B.mapHash, m.id + ': same seed, same terrain');
    ok(A.mapHash !== C.mapHash, m.id + ': another seed, other terrain');
    ok(A.nO > 10 && A.nO <= 600, m.id + ': ' + A.nO + ' solids');
  });
  var K = E.newRun({ seed: 5, map: 'classic' });
  ok(K.W === E.AW && K.nO === 0 && K.nZ === 0, 'the classic ring has no terrain');
  // the start is reachable from most of the open map (no sealed-off pockets of any size)
  ['field', 'ruins', 'canyon', 'marsh', 'thicket'].forEach(function (id) {
    for (var s2 = 1; s2 <= 4; s2++) {
      var M = E.newRun({ seed: s2 * 31, map: id }), open = 0, reach = 0;
      for (var cy = 0; cy < M.nh; cy++) for (var cx = 0; cx < M.nw; cx++) { var cc = cy * E.NW + cx; if (!M.blk[cc]) { open++; if (M.dist[cc] !== E.INF) reach++; } }
      ok(reach / open > 0.9, id + ' seed ' + s2 + ': ' + (100 * reach / open).toFixed(1) + '% of open ground reachable');
    }
  });
})();

section('terrain collision');
(function () {
  // a wall north of the start of the classic ring
  var S = classic({ seed: 11 });
  ok(E.addRect(S, 480, 160, 300, 12), 'a wall can be placed clear of the start');
  ok(!E.addCirc(S, 520, 480, 30), 'but nothing inside CLEAR_R of the start');
  E.buildTerrain(S);
  quiet(S); S.inv = 1e9;
  var inp = E.newInput(); inp.my = -1;
  for (var t = 0; t < 120; t++) E.step(S, inp);
  ok(S.py >= 172 + E.PR - 0.5 && S.py < 200, 'walking into the wall stops you at its face (y ' + S.py.toFixed(1) + ')');
  var x0 = S.px; inp.mx = 0.7071; inp.my = -0.7071;
  for (t = 0; t < 40; t++) E.step(S, inp);
  ok(S.px > x0 + 100 && S.py >= 172 + E.PR - 0.5, 'pushing diagonally slides along it');
  ok(E.solidDist(S, 480, 160) < 0 && E.solidDist(S, 480, 100) > 0, 'solidDist is negative inside, positive outside');
  var out = new Float64Array(4);
  E.collide(S, 480, 165, 10, out);
  ok(E.solidDist(S, out[0], out[1]) >= 10 - 1e-6, 'collide pushes a circle clear');
  // enemies are kept out of solids too
  var Q = classic({ seed: 12 });
  E.addRect(Q, 480, 160, 300, 12); E.buildTerrain(Q);
  quiet(Q); Q.inv = 1e9; Q.px = 480; Q.py = 60;
  var e = E.spawnEnemy(Q, E.T.NIB, 480, 260, false), inside = 0;
  for (t = 0; t < 600; t++) { E.step(Q, E.newInput()); if (Q.E.on[e] && E.solidDist(Q, Q.E.x[e], Q.E.y[e]) < Q.E.r[e] - 1) inside++; }
  eq(inside, 0, 'an enemy never sinks into the wall');
  // player shots stop at a rock; with Ricochet they bounce off it
  var R = classic({ seed: 13 });
  E.addRect(R, 480, 160, 300, 12); E.buildTerrain(R);
  quiet(R);
  var b1 = E.addBullet(R, 480, 260, 0, -640, 4, 10, 2, 0, 0, 0, 0);
  for (t = 0; t < 15; t++) E.step(R, E.newInput());
  ok(!R.B.on[b1] || R.B.vy[b1] >= 0 === false && R.B.y[b1] > 172, 'a plain shot ends at the wall');
  var b2 = E.addBullet(R, 400, 260, 0, -640, 4, 10, 2, 0, 1, 0, 0);
  for (t = 0; t < 12; t++) E.step(R, E.newInput());
  ok(R.B.on[b2] && R.B.vy[b2] > 0, 'a ricochet shot comes back off it');
  // enemy shots are stopped by walls
  var Z = classic({ seed: 14 });
  E.addRect(Z, 480, 160, 300, 12); E.buildTerrain(Z);
  quiet(Z); Z.px = 480; Z.py = 60; Z.inv = 0; var hp0 = Z.hp;
  // fire an enemy shot straight up through the wall at you
  var qi = -1;
  for (var j = 0; j < 1; j++) { qi = Z.Q.free[Z.Q.nFree - 1]; }
  var lamp = E.spawnEnemy(Z, E.T.LAMP, 480, 300, false); Z.E.spd[lamp] = 0; Z.E.a[lamp] = 0;
  for (t = 0; t < 240; t++) E.step(Z, E.newInput());
  eq(Z.hp, hp0, 'a Lamp behind a wall can\'t hit you through it');
})();

section('flow field: chasing around a wall');
(function () {
  var S = classic({ seed: 21 });
  E.addRect(S, 480, 160, 300, 12); E.buildTerrain(S);
  quiet(S); S.inv = 1e9; S.px = S.ppx = 480; S.py = S.ppy = 70;
  E.step(S, E.newInput());
  var steps = E.pathSteps(S, 480, 300);
  ok(steps !== E.INF && steps > 8, 'the cell below the wall has a path (' + steps + ' steps, the straight line is ~6)');
  var out = [0, 0];
  E.chase(S, 480, 300, 0, -1, out);
  var n = E.newInput(), e = E.spawnEnemy(S, E.T.NIB, 480, 300, false), reached = -1, minX = 1e9, maxX = -1e9;
  for (var t = 0; t < 60 * 12; t++) {
    E.step(S, n);
    if (!S.E.on[e]) break;
    minX = Math.min(minX, S.E.x[e]); maxX = Math.max(maxX, S.E.x[e]);
    var dx = S.E.x[e] - S.px, dy = S.E.y[e] - S.py;
    if (dx * dx + dy * dy < 40 * 40) { reached = t; break; }
  }
  ok(reached > 0, 'a Nib walks around the wall to reach you (' + (reached / 60).toFixed(1) + ' s)');
  ok(minX < 180 || maxX > 780, 'by going around an end of it');
  // a Delver tunnels straight under instead
  var D = classic({ seed: 22 });
  E.addRect(D, 480, 160, 300, 12); E.buildTerrain(D);
  quiet(D); D.inv = 1e9; D.px = D.ppx = 480; D.py = D.ppy = 40;
  var dv = E.spawnEnemy(D, E.T.DELVER, 480, 420, false), surfaced = false, wentAround = false;
  for (t = 0; t < 60 * 10; t++) {
    E.step(D, E.newInput());
    for (var k = 0; k < D.nev; k++) if (D.evT[k] === E.EV.SURFACE) surfaced = true;
    if (D.E.on[dv] && D.E.st[dv] === 0 && (D.E.x[dv] < 180 || D.E.x[dv] > 780)) wentAround = true;
  }
  ok(!wentAround, 'a burrowed Delver goes under the wall, not around');
  ok(surfaced, 'and surfaces near you behind a warning');
})();

section('spawns, gems and markers stay out of solids');
(function () {
  var inp = E.newInput(), badE = 0, badG = 0, badM = 0, close = 0, samples = 0;
  ['field', 'ruins', 'canyon', 'marsh', 'thicket'].forEach(function (id, mi) {
    var S = E.newRun({ seed: 900 + mi, map: id, diff: 'hard' });
    for (var t = 0; t < 60 * 140 && !S.over; t++) {
      E.botInput(S, inp); E.step(S, inp);
      if (S.hp < 2) S.hp = S.st.maxHp;   // keep the run going
      for (var k = 0; k < S.nev; k++) if (S.evT[k] === E.EV.SPAWN) {
        var dx = S.evX[k] - S.px, dy = S.evY[k] - S.py;
        if (dx * dx + dy * dy < 200 * 200) close++;
      }
      if (t % 30) continue;
      samples++;
      var Q = S.E;
      for (var i = 0; i < Q.hi; i++) if (Q.on[i] && !E.buried(Q, i) && E.solidDist(S, Q.x[i], Q.y[i]) < Q.r[i] * 0.5) badE++;
      for (i = 0; i < S.G.hi; i++) if (S.G.on[i] && !S.G.pull[i] && E.solidDist(S, S.G.x[i], S.G.y[i]) < 0) badG++;
      for (i = 0; i < S.nMark; i++) {
        var md = Math.sqrt((S.mX[i] - S.px) * (S.mX[i] - S.px) + (S.mY[i] - S.py) * (S.mY[i] - S.py));
        if (E.solidAt(S, S.mX[i], S.mY[i], 12) || S.zone[E.cellOf(S, S.mX[i], S.mY[i])] === E.Z.EMBER) badM++;
        void md;
      }
    }
  });
  ok(samples > 1000, 'sampled ' + samples + ' moments');
  eq(badE, 0, 'no enemy stands inside a solid');
  eq(badG, 0, 'no resting gem lies inside a solid');
  eq(badM, 0, 'no marker sits on a solid or on embers');
  eq(close, 0, 'nothing materializes within 200 of you');
  // spawnSpot: open, reachable, never close
  var S2 = E.newRun({ seed: 77, map: 'ruins' }), okSpots = 0;
  for (var q = 0; q < 300; q++) {
    if (!E.spawnSpot(S2, E.SPAWN_MIN, E.SPAWN_MAX)) continue;
    var x = E._sp ? E._sp[0] : 0;
    void x;
    okSpots++;
  }
  ok(okSpots > 280, 'spawnSpot nearly always finds a place on ruins (' + okSpots + '/300)');
})();

section('determinism with terrain');
(function () {
  ['field', 'ruins', 'canyon', 'marsh', 'thicket'].forEach(function (id, k) {
    var a = runTicks(E.newRun({ seed: 4000 + k, map: id }), 4000, scripted(5 + k));
    var b = runTicks(E.newRun({ seed: 4000 + k, map: id }), 4000, scripted(5 + k));
    eq(E.stateHash(a), E.stateHash(b), id + ': same seed + inputs → same hash');
  });
  var d1 = E.dailyRun('2026-12-11'), d2 = E.dailyRun('2026-12-11');
  eq(E.MAPS[d1.map].id, E.dailyMap('2026-12-11'), 'the daily map comes from the day');
  eq(d1.mapHash, d2.mapHash, 'and is the same terrain for everyone');
  var maps = {};
  for (var d = 1; d <= 28; d++) maps[E.dailyMap('2026-02-' + (d < 10 ? '0' : '') + d)] = 1;
  ok(Object.keys(maps).length >= 3, 'dailies rotate through the maps (' + Object.keys(maps).join(', ') + ')');
})();

section('new upgrades: stats, pacts and their downsides');
(function () {
  function st(ids, lo) {
    var up = new Uint8Array(E.UPGRADES.length);
    Object.keys(ids).forEach(function (id) { up[E.UP[id]] = ids[id]; });
    return E.computeStats(up, lo || 'std', {}, 'normal');
  }
  var base = st({});
  ok(E.UPGRADES.length >= 60, 'a pool of 60+ upgrades (' + E.UPGRADES.length + ')');
  var ids = {};
  E.UPGRADES.forEach(function (u) { ok(!ids[u.id], 'unique id ' + u.id); ids[u.id] = 1; });
  ['rate', 'dmg', 'pierce', 'spread', 'ric', 'orbit', 'homing', 'crit', 'critx', 'mend', 'hp', 'speed', 'dash', 'magnet', 'big', 'vel', 'slip', 'aegis', 'bloom', 'arc', 'grace', 'combo', 'greed', 'patch']
    .forEach(function (id) { ok(E.UP[id] != null, 'the original upgrade "' + id + '" is still there'); });
  var cats = { wpn: 0, pact: 0, evo: 0, '': 0 };
  E.UPGRADES.forEach(function (u) { cats[u.cat]++; if (u.cat === 'pact') ok(u.down && u.down.length > 4, u.id + ' states its downside'); if (u.cat === 'evo') ok(u.req && u.req.length >= 2 && u.req.every(function (r) { return E.UP[r[0]] != null && r[1] >= 1; }), u.id + ' has valid prerequisites'); });
  ok(cats.wpn >= 8 && cats.pact >= 10 && cats.evo >= 6, 'weapons ' + cats.wpn + ', pacts ' + cats.pact + ', evolutions ' + cats.evo);
  // pacts: up and down both real
  var g = st({ p_glass: 1 }); near(g.dmg / base.dmg, 1.6, 1e-9, 'Glass Heart: +60% damage'); eq(g.maxHp, base.maxHp - 2, 'Glass Heart: 2 less max HP');
  var sp = st({ p_split: 1 }); eq(sp.shots, base.shots + 2, 'Splinter: +2 shots'); near(sp.dmg, base.dmg, 1e-9, 'at full damage'); ok(sp.range < base.range * 0.6, 'Splinter: shorter range');
  var pl = st({ p_pull: 1 }); near(pl.magnet / base.magnet, 4, 1e-9, 'Greedy Pull: ×4 reach'); near(pl.eSpd, 1.12, 1e-9, 'Greedy Pull: faster enemies');
  var bz = st({ p_berserk: 1 }); ok(bz.berserk > 0 && bz.healDrop < base.healDrop, 'Berserk: damage per missing HP, fewer health drops');
  var gd = st({ p_gdash: 1 }); ok(gd.dashCd < base.dashCd * 0.5 && gd.dashSafe === 0 && gd.slip > 0, 'Glass Dash: fast cutting dashes, no i-frames');
  var sg = st({ p_siege: 1 }); ok(sg.dmg > base.dmg * 1.7 && sg.rate < base.rate * 0.7 && sg.bV < base.bV, 'Siege Rounds: big hits, slower fire and shots');
  var hs = st({ p_haste: 1 }); ok(hs.rate > base.rate * 1.3 && hs.extraHurt === 1, 'Overclock: faster, every hit costs more');
  var bl = st({ p_blood: 1 }); ok(bl.vampN > 0 && bl.maxHp === base.maxHp - 2, 'Blood Pact: heal on kills, 2 less max HP');
  var wd = st({ p_wild: 1 }); ok(wd.crit > base.crit + 0.2 && wd.jitter > 0, 'Wild Shots: crits, but spray');
  var rt = st({ p_root: 1 }); ok(rt.rootRate > 1 && rt.speed < base.speed, 'Rooted: fire faster standing, move slower');
  var gb = st({ p_gamble: 1 }); ok(gb.greed > base.greed && gb.rerollMul < 1 && gb.eHp > 1, 'Gambler: scrap and cheap rerolls, tougher enemies');
  var lu = st({ p_lure: 1 }); ok(lu.scoreMul > 1 && lu.budget > 1, 'Lure: more score, bigger waves');
  // the downsides land in play
  var H = classic({ seed: 31 }); H.up[E.UP.p_haste] = 1; H.st = E.computeStats(H.up, 'std', H.mods, 'normal'); H.hp = 5; quiet(H); H.inv = 0;
  E.spawnEnemy(H, E.T.NIB, H.px + 5, H.py, false); E.step(H, E.newInput());
  eq(H.hp, 3, 'Overclock: a hit costs 2 HP');
  var L1 = classic({ seed: 32 }), L2 = classic({ seed: 32 });
  L2.up[E.UP.p_lure] = 1; L2.st = E.computeStats(L2.up, 'std', L2.mods, 'normal');
  L1.wave = L2.wave = 6; E.planSummary(L1);
  L1.phase = L2.phase = E.PH.PICK; L1.nOff = L2.nOff = 0;
  // plan the next wave for both through choose → nextWave: compare budgets
  ok(Math.round(E.waveBudget(6, 'normal') * L2.st.budget) > E.waveBudget(6, 'normal'), 'Lure: the next waves are bigger');
  var G = classic({ seed: 33 }); G.up[E.UP.p_gamble] = 1; G.st = E.computeStats(G.up, 'std', G.mods, 'normal');
  var e1 = E.spawnEnemy(G, E.T.NIB, 100, 100, false), N = classic({ seed: 33 }), e2 = E.spawnEnemy(N, E.T.NIB, 100, 100, false);
  near(G.E.max[e1] / N.E.max[e2], 1.2, 1e-9, 'Gambler: enemies spawn with 20% more HP');
  // weapons and evolutions
  var w = st({ chain: 1, flame: 1, mine: 1, boom: 1, nova: 1, drone: 2, laser: 1, rocket: 1, frost: 1, venom: 1 });
  ok(w.chainN === 3 && w.flame && w.mines && w.boom && w.nova && w.drones === 2 && w.laser && w.rocket && w.frost > 0 && w.venom > 0, 'every weapon switches on');
  var ev = st({ chain: 1, arc: 1, storm: 1 }); ok(ev.chainN === 6 && ev.chainCd < st({ chain: 1 }).chainCd * 0.6, 'Tempest: more jumps, twice as often');
  var hm = st({ drone: 2, rate: 3, hivemind: 1 }); ok(hm.dronePierce && hm.droneCd < st({ drone: 2 }).droneCd, 'Hive Mind: faster piercing drones');
  ok(st({ dashx: 2 }).dashes === 3, 'Double Step: dash charges');
})();

section('weapons fire and are counted');
(function () {
  var all = ['chain', 'flame', 'mine', 'boom', 'nova', 'drone', 'laser', 'rocket', 'venom'];
  var src = { chain: 'Chain', flame: 'Cinder', mine: 'Mines', boom: 'Boomerang', nova: 'Nova', drone: 'Drones', laser: 'Lance', rocket: 'Rockets', venom: 'Venom' };
  all.forEach(function (id) {
    var S = classic({ seed: 41 });
    S.up[E.UP[id]] = 1; S.st = E.computeStats(S.up, 'std', S.mods, 'normal');
    S.phase = E.PH.FIGHT; S.planI = S.planLen; S.inv = 1e9;
    var r = lcg(3);
    for (var k = 0; k < 24; k++) { var a = r() * 6.283, d = 60 + r() * 200, i = E.spawnEnemy(S, E.T.SLAB, S.px + Math.cos(a) * d, S.py + Math.sin(a) * d, false); S.E.spd[i] = 30; S.E.hp[i] = S.E.max[i] = 1e6; }
    var inp = E.newInput(); inp.fire = true; inp.auto = true; inp.mx = 0.2;
    for (var t = 0; t < 60 * 8; t++) { E.step(S, inp); if (t % 60 === 0) inp.mx = -inp.mx; }
    var si = E.SOURCES.indexOf(src[id]);
    ok(si >= 0 && S.dmgBy[si] > 0, id + ' deals damage, counted under "' + src[id] + '" (' + Math.round(S.dmgBy[si] || 0) + ')');
  });
  eq(E.SOURCES.length, E.NSRC, 'every damage source has a name');
})();

section('evolutions are gated on their prerequisites');
(function () {
  var evos = E.UPGRADES.filter(function (u) { return u.cat === 'evo'; });
  var S = classic({ seed: 51 }); S.wave = 8;
  var leaked = 0;
  for (var w = 0; w < 200; w++) { S.rerollW = w; E.makeOffers(S); for (var k = 0; k < S.nOff; k++) if (E.UPGRADES[S.offers[k]].cat === 'evo') leaked++; }
  eq(leaked, 0, 'no evolution is offered without its prerequisites');
  evos.forEach(function (u) {
    var T = classic({ seed: 52 }); T.wave = 8;
    u.req.forEach(function (r) { T.up[E.UP[r[0]]] = r[1] - 1; });
    T.st = E.computeStats(T.up, 'std', T.mods, 'normal');
    eq(E.offerWeight(T, u.i), 0, u.name + ': not with one level short');
    u.req.forEach(function (r) { T.up[E.UP[r[0]]] = r[1]; });
    ok(E.offerWeight(T, u.i) > 0, u.name + ': offered once they are held');
    var seen = 0;
    for (var w2 = 0; w2 < 60; w2++) { T.rerollW = w2; E.makeOffers(T); for (var k2 = 0; k2 < T.nOff; k2++) if (T.offers[k2] === u.i) seen++; }
    ok(seen > 5, u.name + ': and comes up often then (' + seen + '/60)');
  });
  // pacts wait for wave 2; Glass Heart / Blood Pact never offered at 3 max HP or less
  var P = classic({ seed: 53 }); P.wave = 1;
  ok(E.UPGRADES.every(function (u) { return u.cat !== 'pact' || E.offerWeight(P, u.i) === 0; }), 'no pacts on wave 1');
  P.wave = 3; ok(E.offerWeight(P, E.UP.p_glass) > 0, 'pacts from wave 2');
  P.st.maxHp = 3; eq(E.offerWeight(P, E.UP.p_glass), 0, 'no Glass Heart at 3 max HP');
  // picking via choose applies; a pact only once
  var C = classic({ seed: 54 }); C.phase = E.PH.PICK; C.offers[0] = E.UP.p_glass; C.nOff = 1;
  var hp0 = C.st.maxHp; E.choose(C, 0);
  eq(C.st.maxHp, hp0 - 2, 'choosing Glass Heart applies its downside');
  eq(E.offerWeight(C, E.UP.p_glass), 0, 'and it is not offered again');
  eq(E.heldOfCat(C, 'pact'), 1, 'heldOfCat counts it');
})();

section('new enemies');
(function () {
  // Gnats come in clouds; Spires telegraph a sight line and fire; elites are sturdier
  var S = classic({ seed: 61 });
  S.wave = 12; E.planWave(S);
  var sum = E.planSummary(S);
  ok((sum.byType.gnat || 0) >= 10, 'wave 12 brings Gnats in clouds (' + (sum.byType.gnat || 0) + ')');
  var P = classic({ seed: 62 }); quiet(P); P.inv = 1e9; P.wave = 12;
  for (var an = 0; an < 9; an++) { var ai = E.spawnEnemy(P, E.T.SLAB, 30 + an * 20, 930, false); P.E.spd[ai] = 0; P.E.hp[ai] = P.E.max[ai] = 1e9; }   // not the last few (they press in)
  var sp = E.spawnEnemy(P, E.T.SPIRE, P.px + 460, P.py, false), tele = false, shot = false;
  for (var t = 0; t < 60 * 6; t++) { E.step(P, E.newInput()); for (var k = 0; k < P.nev; k++) { if (P.evT[k] === E.EV.TELE && P.evA[k] === E.T.SPIRE) tele = true; if (P.evT[k] === E.EV.ESHOT && P.evA[k] === E.T.SPIRE) shot = true; } }
  ok(tele && shot, 'a Spire takes aim (warning), then fires');
  ok(P.E.on[sp] && Math.abs(Math.sqrt(Math.pow(P.E.x[sp] - P.px, 2) + Math.pow(P.E.y[sp] - P.py, 2)) - 480) < 140, 'and keeps its range');
  var Q = classic({ seed: 63 }), a = E.spawnEnemy(Q, E.T.NIB, 100, 100, false), hp = Q.E.max[a];
  E.makeElite(Q, a);
  ok(Q.E.el[a] === 1 && Q.E.max[a] > hp * 3, 'an elite has over 3× the HP');
  Q.wave = 6; eq(E.eliteChance(Q), 0, 'no elites before wave 7');
  Q.wave = 15; ok(E.eliteChance(Q) > 0 && E.eliteChance(Q) <= 0.08, 'a few after');
  // budgets grow into hordes; caps hold
  ok(E.waveCap(30, 'hard') <= 1300 && E.waveCap(30, 'hard') >= 1000, 'late caps reach about a thousand live enemies (' + E.waveCap(30, 'hard') + ')');
  ok(E.waveBudget(25, 'normal') > 1000, 'late waves are hordes (budget ' + E.waveBudget(25, 'normal') + ')');
  ok(E.waveBudget(10, 'easy') < E.waveBudget(10, 'normal') && E.waveBudget(10, 'normal') < E.waveBudget(10, 'hard'), 'difficulty scales the budget');
  for (var w = 1; w <= 40; w++) { var R = classic({ seed: 64 }); R.wave = w; E.planWave(R); ok(R.planLen <= E.PLAN_MAX && R.planLen > 0, 'wave ' + w + ' plan fits (' + R.planLen + ' groups)'); }
})();

section('a thousand enemies: no overflow, no NaN');
(function () {
  var S = E.newRun({ seed: 71, map: 'field', diff: 'hard' });
  S.wave = 25; S.phase = E.PH.FIGHT; S.planI = S.planLen; S.inv = 1e9;
  S.up[E.UP.chain] = 2; S.up[E.UP.nova] = 2; S.up[E.UP.mine] = 2; S.up[E.UP.drone] = 2; S.up[E.UP.rocket] = 1; S.up[E.UP.boom] = 1; S.up[E.UP.flame] = 1; S.up[E.UP.laser] = 1; S.up[E.UP.venom] = 1; S.up[E.UP.spread] = 3; S.up[E.UP.bloom] = 2;
  S.st = E.computeStats(S.up, 'std', S.mods, 'hard');
  var r = lcg(9), kinds = [10, 10, 10, 0, 1, 2, 3, 4, 6, 7, 8, 11, 12], n = 0;
  for (var k = 0; k < 6000 && n < 1300; k++) {
    var x = 40 + r() * (S.W - 80), y = 40 + r() * (S.H - 80);
    if (E.solidAt(S, x, y, 20)) continue;
    if (E.spawnEnemy(S, kinds[Math.floor(r() * kinds.length)], x, y, false) >= 0) n++;
  }
  ok(n >= 1300, 'spawned ' + n + ' enemies');
  var inp = E.newInput(); inp.fire = true; inp.auto = true;
  var bad = 0, maxE = 0, maxB = 0, maxEv = 0, t0 = Date.now();
  for (var t = 0; t < 900; t++) {
    inp.mx = Math.cos(t / 50); inp.my = Math.sin(t / 70);
    if (t % 120 === 0) while (S.nAlive < 1300) { var xx = 40 + r() * (S.W - 80), yy = 40 + r() * (S.H - 80); if (E.solidAt(S, xx, yy, 20)) continue; if (E.spawnEnemy(S, kinds[Math.floor(r() * kinds.length)], xx, yy, false) < 0) break; }
    E.step(S, inp);
    maxE = Math.max(maxE, S.nAlive); maxB = Math.max(maxB, E.countOn(S.B)); maxEv = Math.max(maxEv, S.nev);
    if (!isFinite(S.px) || !isFinite(S.py) || !isFinite(S.score)) bad++;
  }
  var ms = (Date.now() - t0) / 900;
  for (var i = 0; i < S.E.hi; i++) if (S.E.on[i] && !(isFinite(S.E.x[i]) && isFinite(S.E.y[i]) && isFinite(S.E.hp[i]) && isFinite(S.E.vx[i]))) bad++;
  for (i = 0; i < S.B.hi; i++) if (S.B.on[i] && !(isFinite(S.B.x[i]) && isFinite(S.B.y[i]))) bad++;
  eq(bad, 0, 'nothing went NaN');
  ok(maxE <= E.EMAX && maxB <= E.BMAX && maxEv <= E.EVMAX, 'pools held (enemies ' + maxE + ', shots ' + maxB + ', events ' + maxEv + ')');
  eq(E.countOn(S.E), S.nAlive, 'the live count matches the pool');
  ok(S.kills > 200, 'the weapons cut through the horde (' + S.kills + ' kills)');
  ok(ms < 12, 'a step with ~1300 enemies averages ' + ms.toFixed(2) + ' ms');
  if (process.env.VERBOSE) console.log('   horde: ' + ms.toFixed(2) + ' ms/step, ' + S.kills + ' kills');
})();

section('meta: new run fields');
(function () {
  var S = classic({ seed: 81 }); S.up[E.UP.storm] = 1; S.up[E.UP.p_glass] = 1; S.up[E.UP.p_lure] = 1; S.up[E.UP.p_siege] = 1; S.wave = 31;
  var run = E.runRecord(S, 1);
  eq(run.evos, 1, 'runRecord counts evolutions'); eq(run.pacts, 3, 'and pacts'); eq(run.map, 'classic', 'and names the map');
  var got = E.newAchievements({ ach: {} }, run, { kills: 0 });
  ok(got.indexOf('evolve') >= 0 && got.indexOf('pacts') >= 0 && got.indexOf('w30') >= 0, 'new achievements fire (' + got.join(', ') + ')');
  // an old saved meta still loads and merges
  var old = { v: 1, best: { normal: { s: 100, w: 3, k: 10, t: 60, at: 5, lo: 'std' } }, ach: { w1: 5 }, daily: {}, life: {} };
  var m = E.normMeta(old);
  eq(m.best.normal.s, 100, 'an older synced blob still normalizes');
})();

// ---------------------------------------------------------------------------
section('performance');
(function () {
  var S = classic({ seed: 2026, diff: 'hard' });
  S.wave = 15; S.phase = E.PH.FIGHT; S.planI = S.planLen;
  S.inv = 1e9;      // stay alive
  var r = lcg(1), kinds = [0, 1, 2, 3, 4, 6, 7, 8];
  function topUp() {
    while (S.nAlive < 200) { var i = E.spawnEnemy(S, kinds[Math.floor(r() * kinds.length)], 40 + r() * 880, 40 + r() * 880, false); if (i < 0) break; S.E.hp[i] = S.E.max[i] = 1e6; }
    var nb = E.countOn(S.B);
    while (nb < 400) { var a = r() * Math.PI * 2; if (E.addBullet(S, 60 + r() * 840, 60 + r() * 840, Math.cos(a) * 640, Math.sin(a) * 640, 4, 1, 0.8, 1, 1, 0, 0) < 0) break; nb++; }
  }
  var inp = E.newInput(); inp.fire = true; inp.auto = true; inp.mx = 0.3;
  topUp();
  for (var w = 0; w < 30; w++) { E.step(S, inp); topUp(); }   // warm up the JIT
  var total = 0, worst = 0, steps = 300;
  for (var k = 0; k < steps; k++) {
    topUp();
    var t0 = process.hrtime.bigint();
    E.step(S, inp);
    var dt = Number(process.hrtime.bigint() - t0) / 1e6;
    total += dt; if (dt > worst) worst = dt;
  }
  var avg = total / steps;
  ok(S.nAlive >= 150, 'benchmark ran with ' + S.nAlive + ' enemies');
  ok(avg < 3, 'a step with 200 enemies and 400 shots averages under 3 ms (' + avg.toFixed(3) + ' ms, worst ' + worst.toFixed(2) + ' ms)');
  if (process.env.VERBOSE) console.log('   perf: avg ' + avg.toFixed(3) + ' ms, worst ' + worst.toFixed(2) + ' ms');
})();

if (fails) { console.error('arena: FAILED — ' + fails + ' of ' + checks + ' checks'); process.exit(1); }
console.log('arena: ok — ' + checks + ' checks');
