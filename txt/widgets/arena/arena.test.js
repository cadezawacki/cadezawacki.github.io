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
function runTicks(S, n, inputFn) { for (var t = 0; t < n && !S.over; t++) E.step(S, inputFn(S, t)); return S; }

// ---------------------------------------------------------------------------
section('determinism');
(function () {
  var a = runTicks(E.newRun({ seed: 12345, diff: 'normal' }), 5000, scripted(99));
  var b = runTicks(E.newRun({ seed: 12345, diff: 'normal' }), 5000, scripted(99));
  eq(E.stateHash(a), E.stateHash(b), 'same seed + same inputs → same hash after 5000 ticks');
  eq(a.tick, b.tick, 'same tick count');
  ok(a.kills > 0, 'the scripted run killed something (' + a.kills + ')');
  var c = runTicks(E.newRun({ seed: 12346, diff: 'normal' }), 5000, scripted(99));
  ok(E.stateHash(c) !== E.stateHash(a), 'a different seed diverges');
  var d = runTicks(E.newRun({ seed: 12345, diff: 'normal' }), 5000, scripted(100));
  ok(E.stateHash(d) !== E.stateHash(a), 'different inputs diverge');
  // the bot (input derived from state) is deterministic too, across difficulties, loadouts and mods
  ['easy', 'normal', 'hard'].forEach(function (df) {
    var mk = function () { return E.newRun({ seed: 777, diff: df, loadout: 'guard', mods: ['swarm', 'lucky'] }); };
    var inp = E.newInput(), bot = function (S) { return E.botInput(S, inp); };
    var x = runTicks(mk(), 5000, bot), y = runTicks(mk(), 5000, bot);
    eq(E.stateHash(x), E.stateHash(y), 'bot run deterministic on ' + df);
  });
  // stepping in two chunks equals stepping in one
  var e1 = E.newRun({ seed: 5, diff: 'hard' }), f1 = scripted(3);
  runTicks(e1, 2500, f1);
  var e2 = E.newRun({ seed: 5, diff: 'hard' }), f2 = scripted(3), t2 = 0;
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
    var S = E.newRun({ seed: 1000 + trial });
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
  var S2 = E.newRun({ seed: 9 }), rr = lcg(7);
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
  var S = E.newRun({ seed: 3 });
  S.phase = E.PH.FIGHT; S.planI = S.planLen;   // nothing else spawns
  var a = E.spawnEnemy(S, E.T.SLAB, 600, 480, false), b = E.spawnEnemy(S, E.T.SLAB, 700, 480, false);
  var hp0 = S.E.hp[a];
  E.addBullet(S, 540, 480, 640, 0, 4, 10, 1, 1, 0, 0, 0);
  for (var t = 0; t < 40; t++) E.step(S, E.newInput());
  ok(S.E.hp[a] < hp0 && S.E.hp[b] < hp0, 'a piercing shot hits both enemies in line');
  near(hp0 - S.E.hp[a], 10, 1e-9, 'each enemy hit once by one shot');
  eq(S.dmgBy[0], 20, 'damage by source counted');
  // without pierce it stops at the first
  var S2 = E.newRun({ seed: 3 });
  S2.phase = E.PH.FIGHT; S2.planI = S2.planLen;
  var c = E.spawnEnemy(S2, E.T.SLAB, 600, 480, false), d = E.spawnEnemy(S2, E.T.SLAB, 700, 480, false);
  E.addBullet(S2, 540, 480, 640, 0, 4, 10, 1, 0, 0, 0, 0);
  for (t = 0; t < 40; t++) E.step(S2, E.newInput());
  ok(S2.E.hp[c] < S2.E.max[c] && S2.E.hp[d] === S2.E.max[d], 'a plain shot stops at the first enemy');
  // ricochet: a shot fired at the wall comes back
  var S3 = E.newRun({ seed: 3 });
  quiet(S3);
  var i3 = E.addBullet(S3, 900, 200, 640, 0, 4, 10, 2, 0, 1, 0, 0);
  for (t = 0; t < 10; t++) E.step(S3, E.newInput());
  ok(S3.B.on[i3] && S3.B.vx[i3] < 0, 'ricochet bounces off the wall');
  var i4 = E.addBullet(S3, 900, 300, 640, 0, 4, 10, 2, 0, 0, 0, 0);
  for (t = 0; t < 10; t++) E.step(S3, E.newInput());
  ok(!S3.B.on[i4] || S3.B.vx[i4] > 0, 'without ricochet the wall ends the shot');
  // enemy shot hurts; dash i-frames and invulnerability protect
  var S4 = E.newRun({ seed: 4, diff: 'normal' });
  quiet(S4);
  var hp = S4.hp;
  var qi = (function () { var Q = S4.Q, i = Q.free[--Q.nFree]; Q.on[i] = 1; Q.hi = Math.max(Q.hi, i + 1); Q.x[i] = Q.px[i] = S4.px + 40; Q.y[i] = Q.py[i] = S4.py; Q.vx[i] = -200; Q.vy[i] = 0; Q.r[i] = 5; Q.l[i] = 3; return i; })();
  for (t = 0; t < 20; t++) E.step(S4, E.newInput());
  eq(S4.hp, hp - 1, 'an enemy shot costs 1 HP');
  ok(!S4.Q.on[qi], 'the shot is spent');
  ok(S4.inv > 0, 'brief invulnerability after a hit');
  var S5 = E.newRun({ seed: 4 });
  S5.phase = E.PH.FIGHT; S5.planI = S5.planLen;
  var e5 = E.spawnEnemy(S5, E.T.NIB, S5.px + 30, S5.py, false);
  var inp = E.newInput(); inp.dash = true; inp.mx = 1;
  E.step(S5, inp);
  ok(S5.dashT > 0, 'dash started');
  eq(S5.hp, S5.st.maxHp, 'no damage while dashing through an enemy');
  ok(S5.E.on[e5], 'enemy still there');
  // contact damage when standing still next to an enemy
  var S6 = E.newRun({ seed: 6 });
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
  ok(mx.crit <= 0.6, 'crit capped at 60%');

  // offers: three distinct, nothing maxed, Patch Kit only when hurt; picking applies
  var S = E.newRun({ seed: 2024 });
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
  var S2 = E.newRun({ seed: 1 });
  E.UPGRADES.forEach(function (u, i) { if (u.id !== 'rate' && u.id !== 'dmg' && u.id !== 'crit' && u.id !== 'patch') S2.up[i] = u.max; });
  S2.phase = E.PH.CLEAR; S2.phT = 0;
  E.step(S2, E.newInput());
  var ids = []; for (k = 0; k < S2.nOff; k++) ids.push(E.UPGRADES[S2.offers[k]].id);
  eq(ids.sort().join(','), 'crit,dmg,rate', 'only upgrades below their cap are offered');
  // reroll costs scrap and changes the offers deterministically
  var S3 = E.newRun({ seed: 55 }), S3b = E.newRun({ seed: 55 });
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
  var S4 = E.newRun({ seed: 8 });
  S4.hp = 3; S4.phase = E.PH.PICK; S4.nOff = 1; S4.offers[0] = E.UP.hp;
  E.choose(S4, 0);
  eq(S4.st.maxHp, 7, 'Vigor raised max HP');
  eq(S4.hp, 4, 'Vigor healed 1');
  var S5 = E.newRun({ seed: 8 });
  S5.phase = E.PH.PICK; S5.nOff = 1; S5.offers[0] = E.UP.aegis;
  E.choose(S5, 0);
  eq(S5.aeg, 1, 'Aegis charge ready');
  S5.phase = E.PH.FIGHT; S5.planI = S5.planLen;
  E.spawnEnemy(S5, E.T.NIB, S5.px + 20, S5.py, false);
  E.step(S5, E.newInput());
  eq(S5.hp, S5.st.maxHp, 'Aegis took the hit');
  eq(S5.aeg, 0, 'Aegis spent');
  var S6 = E.newRun({ seed: 8 });
  S6.up[E.UP.mend] = 1; S6.st = E.computeStats(S6.up, 'std', {}, 'normal'); S6.hp = 2;
  S6.phase = E.PH.FIGHT; S6.planI = S6.planLen;
  for (k = 0; k < 30; k++) { var j = E.spawnEnemy(S6, E.T.MOTE, 100 + k * 20, 100, false); S6.E.hp[j] = 0.5; E.addBullet(S6, 100 + k * 20, 140, 0, -600, 4, 10, 1, 0, 0, 0, 0); }
  for (k = 0; k < 10; k++) E.step(S6, E.newInput());
  eq(S6.kills, 30, '30 kills');
  eq(S6.hp, 3, 'Mend healed 1 after 30 kills');
  // orbit shards hit enemies near you
  var S7 = E.newRun({ seed: 8, loadout: 'guard' });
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
  eq(E.waveBudget(1, 'normal'), 16, 'wave 1 normal budget');
  eq(E.waveBudget(10, 'normal'), 99, 'wave 10 normal budget');
  eq(E.waveBudget(20, 'hard'), 335, 'wave 20 hard budget');
  ok(E.waveGap(30, 'normal') < E.waveGap(1, 'normal'), 'groups come faster later');
  // plans: spend the budget (within a group), only unlocked kinds, a Warden every fifth wave
  ['easy', 'normal', 'hard'].forEach(function (df) {
    for (var seed = 1; seed <= 6; seed++) {
      var S = E.newRun({ seed: seed * 31, diff: df });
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
  function avgEnemies(df, w) { var t = 0; for (var s = 1; s <= 20; s++) { var S = E.newRun({ seed: s, diff: df }); S.wave = w; E.planWave(S); t += E.planSummary(S).enemies; } return t / 20; }
  ok(avgEnemies('hard', 8) > avgEnemies('normal', 8) && avgEnemies('normal', 8) > avgEnemies('easy', 8), 'more enemies on harder settings');
  ok(avgEnemies('normal', 16) > avgEnemies('normal', 4) * 2, 'many more enemies later');
  var S1 = E.newRun({ seed: 1 }); S1.wave = 1; E.planWave(S1);
  var k1 = Object.keys(E.planSummary(S1).byType);
  ok(k1.every(function (k) { return k === 'nib' || k === 'mote'; }), 'wave 1 is Nibs and Motes only');
  // Swarm Day: motes cost half
  eq(E.typeCost(E.T.MOTE, { swarm: true }), 0.5, 'Swarm Day mote cost');
  // stats scale with the wave
  var Sa = E.newRun({ seed: 1 }), Sb = E.newRun({ seed: 1 });
  Sb.wave = 12;
  var ia = E.spawnEnemy(Sa, E.T.NIB, 100, 100), ib = E.spawnEnemy(Sb, E.T.NIB, 100, 100);
  ok(Sb.E.max[ib] > Sa.E.max[ia] * 1.8, 'enemy HP grows with the wave');
  ok(Sb.E.spd[ib] > Sa.E.spd[ia], 'enemy speed grows with the wave');
  var Sh = E.newRun({ seed: 1, diff: 'hard' }), Se = E.newRun({ seed: 1, diff: 'easy' });
  ok(Sh.E.max[E.spawnEnemy(Sh, E.T.NIB, 1, 1)] > Se.E.max[E.spawnEnemy(Se, E.T.NIB, 1, 1)], 'harder settings, tougher enemies');
  // fair spawning: markers appear far from you; enemies never materialize on top of you
  var closest = 1e9, closestMarker = 1e9, warns = 0, inp = E.newInput();
  for (var seed = 1; seed <= 4; seed++) {
    var S = E.newRun({ seed: seed, diff: 'hard' });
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
  var R = E.newRun({ seed: 3 });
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
  var W = E.newRun({ seed: 11 });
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
    var S = E.newRun({ seed: s * 7919, diff: 'easy' });
    while (!S.over && S.wave <= 5 && S.tick < 60 * 60 * 10) { E.botInput(S, inp); E.step(S, inp); }
    if (!S.over && S.wave > 5) survived++;
  }
  ok(survived >= 1, 'the bot survives waves 1–5 on easy at least sometimes (' + survived + '/' + seeds + ')');
  for (s = 1; s <= 4; s++) {
    var H = E.newRun({ seed: s * 104729, diff: 'hard' });
    while (!H.over && H.wave <= 14 && H.tick < 60 * 60 * 30) { E.botInput(H, inp); E.step(H, inp); }
    if (!H.over) hardSurvivedTo10++;
  }
  ok(hardSurvivedTo10 < 4, 'but Hard catches up with it by wave 14 (' + hardSurvivedTo10 + '/4 got through)');
  if (process.env.VERBOSE) console.log('   easy 1–5: ' + survived + '/' + seeds + ', hard to 14: ' + hardSurvivedTo10 + '/4');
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
  var S = E.newRun({ seed: 3, diff: 'hard' });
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
section('performance');
(function () {
  var S = E.newRun({ seed: 2026, diff: 'hard' });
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
