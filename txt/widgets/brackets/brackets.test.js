/* Unit tests for the Brackets tournament engine (brackets-engine.js): seeding and byes,
 * single / double elimination, round robin with tiebreakers and groups, Swiss pairing and
 * tiebreakers, edits and invalidation, undo / redo, merging and tombstones, share codes,
 * Markdown / CSV, and the public (spectator) view.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/brackets/brackets.test.js */
'use strict';
var assert = require('assert');
var E = require('./brackets-engine.js');

var passed = 0, checks = 0, pending = [];
function ok(c, msg) { checks++; assert.ok(c, msg); }
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function test(name, fn) {
  try {
    var r = fn();
    if (r && typeof r.then === 'function') { pending.push(r.then(function () { passed++; }, function (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; })); return; }
    passed++;
  } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function rng(seed) {   // mulberry32
  return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function names(n) { var a = []; for (var i = 0; i < n; i++) a.push('P' + (i + 1)); return a; }
function mkT(fmt, n, opts, extra) { var o = { title: 'Test', fmt: fmt, names: names(n), opts: opts || {} }; for (var k in extra || {}) o[k] = extra[k]; return E.create(o); }
function result(T, mid, w, sa, sb, ff) {
  var B = E.build(T), p = E.resultPatch(B, mid, { w: w, sa: sa, sb: sb, ff: ff });
  assert.ok(p, 'result patch for ' + mid);
  E.apply(T, p);
  return E.build(T);
}
function byCode(B, code) { return B.ms.filter(function (M) { return M.code === code; })[0]; }
function winBy(T, mid, pid) { var B = E.build(T), M = B.mi[mid]; return result(T, mid, M.a === pid ? 'a' : 'b'); }
// play every playable match with random results until nothing is playable
function playOut(T, r, o) {
  o = o || {};
  var B;
  for (var guard = 0; guard < 20000; guard++) {
    B = E.build(T);
    var ready = B.ms.filter(function (M) { return M.st === 'ready' || M.st === 'live'; });
    if (!ready.length) return B;
    var M = ready[Math.floor(r() * ready.length)];
    var draw = o.draws && !M.elim && r() < 0.2;
    var sa = Math.floor(r() * 4), sb = Math.floor(r() * 4);
    var w = draw ? 'd' : r() < 0.5 ? 'a' : 'b';
    if (w === 'a' && sa <= sb) sa = sb + 1;
    if (w === 'b' && sb <= sa) sb = sa + 1;
    if (w === 'd') sb = sa;
    E.apply(T, E.resultPatch(B, M.id, { w: w, sa: o.scores === false ? null : sa, sb: o.scores === false ? null : sb }));
  }
  throw new Error('playOut did not finish');
}

// ---- seeding ------------------------------------------------------------------------------
test('seed order: standard placement tables', function () {
  eq(E.seedOrder(2), [1, 2]);
  eq(E.seedOrder(4), [1, 4, 2, 3]);
  eq(E.seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  eq(E.seedOrder(16), [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]);
  eq(E.nextPow2(2), 2); eq(E.nextPow2(3), 4); eq(E.nextPow2(17), 32); eq(E.nextPow2(64), 64); eq(E.nextPow2(65), 128);
});

test('seeding and byes for every N from 2 to 70', function () {
  for (var N = 2; N <= 70; N++) {
    var S = E.nextPow2(N), so = E.seedOrder(S), k = Math.round(Math.log(S) / Math.LN2);
    // a permutation of 1..S; first-round pairs add up to S + 1 (1 v S, 2 v S−1, …)
    eq(so.slice().sort(function (a, b) { return a - b; }), Array.apply(null, Array(S)).map(function (_, i) { return i + 1; }), 'perm ' + S);
    for (var j = 0; j < S / 2; j++) ok(so[2 * j] + so[2 * j + 1] === S + 1, 'pair sums N=' + N);
    // balanced: the top 2^m seeds sit in different blocks of S / 2^m slots
    for (var m = 0; m <= k; m++) {
      var blk = S / Math.pow(2, m), seen = {};
      for (var s = 0; s < S; s++) if (so[s] <= Math.pow(2, m)) { var b = Math.floor(s / blk); ok(!seen[b], 'top ' + Math.pow(2, m) + ' spread, N=' + N); seen[b] = 1; }
    }
    var T = mkT('se', N), B = E.build(T), byes = S - N;
    var r1 = B.ms.filter(function (M) { return M.sec === 'W' && M.r === 1; });
    eq(r1.length, S / 2, 'round one size N=' + N);
    var got = [];
    r1.forEach(function (M) {
      ok(!(M.a === E.BYE && M.b === E.BYE), 'no bye v bye, N=' + N);
      if (M.st === 'bye') { ok(M.sbye, 'static bye flag'); got.push(B.pi[M.win].seed); }
      else { ok(M.a !== E.BYE && M.b !== E.BYE && M.st === 'ready', 'a real first-round match N=' + N); ok(B.pi[M.a].seed + B.pi[M.b].seed === S + 1, '1 v lowest N=' + N); }
    });
    got.sort(function (a, b) { return a - b; });
    eq(got, Array.apply(null, Array(byes)).map(function (_, i) { return i + 1; }), 'byes go to the top ' + byes + ' seeds, N=' + N);
    // the bye recipients are already placed in round two
    B.ms.filter(function (M) { return M.sec === 'W' && M.r === 2; }).forEach(function (M) {
      [M.sa, M.sb].forEach(function (src, side) { var feeder = B.mi[src.m]; if (feeder.st === 'bye') eq(side ? M.b : M.a, feeder.win, 'bye advances N=' + N); });
    });
  }
});

// ---- single elimination ---------------------------------------------------------------------
test('single elimination: advance, propagation, champion and places', function () {
  var T = mkT('se', 8), B = E.build(T);
  eq(B.ms.length, 7);
  eq(byCode(B, 'QF1').st, 'ready');
  eq(byCode(B, 'SF1').st, 'wait');
  eq(E.sideLabel(B, byCode(B, 'SF1'), 0), 'Winner QF1');
  ['W1-0', 'W1-1', 'W1-2', 'W1-3'].forEach(function (id) { B = result(T, id, 'a', 2, 1); });   // the higher seed wins
  eq(B.mi['W2-0'].a, 0); eq(B.mi['W2-0'].b, 3); eq(B.mi['W2-0'].st, 'ready');               // 1 v 4
  eq(B.mi['W2-1'].a, 1); eq(B.mi['W2-1'].b, 2);                                               // 2 v 3
  B = result(T, 'W2-0', 'b', 0, 2);
  B = result(T, 'W2-1', 'a', 3, 0);
  eq(B.mi['W3-0'].a, 3); eq(B.mi['W3-0'].b, 1);
  ok(B.champ == null && !B.done);
  B = result(T, 'W3-0', 'a', 1, 0);
  eq(B.champ, 3); ok(B.done);
  eq(B.places[0], [3]); eq(B.places[1], [1]); eq(B.places[2].sort(), [0, 2]);
  eq(E.placeOf(B, 3), 1);
  eq(E.pathOf(B, 3), ['W1-1', 'W2-0', 'W3-0']);
  eq(E.nextFor(B, 3), null);
});

test('single elimination: editing a past result re-propagates and invalidates', function () {
  var T = mkT('se', 8), B;
  ['W1-0', 'W1-1', 'W1-2', 'W1-3'].forEach(function (id) { result(T, id, 'a', 2, 0); });
  result(T, 'W2-0', 'a', 2, 1);       // seed 1 beats seed 4
  result(T, 'W2-1', 'a', 2, 1);
  B = result(T, 'W3-0', 'a', 3, 2);   // seed 1 champion
  eq(B.champ, 0);
  // a score-only edit keeps the same winner: nothing downstream changes
  var p = E.resultPatch(B, 'W1-0', { w: 'a', sa: 5, sb: 4 });
  eq(E.impact(T, p), []);
  // flip quarterfinal 1: seed 8 now beat seed 1 → the semifinal and the final no longer fit
  p = E.resultPatch(B, 'W1-0', { w: 'b', sa: 0, sb: 2 });
  var inv = E.impact(T, p);
  eq(inv.sort(), ['W2-0', 'W3-0']);
  var before = E.capture(T, E.clearPatch(inv, E.clone(p)));
  E.apply(T, E.clearPatch(inv, p));
  B = E.build(T);
  eq(B.mi['W2-0'].a, 7); eq(B.mi['W2-0'].st, 'ready');
  eq(B.mi['W3-0'].st, 'wait');
  eq(B.champ, null); eq(B.stale, []);
  ok(!E.alive(T.r['W3-0']), 'the final result is cleared (tombstone)');
  ok(T.r['W3-0'].length === 1, 'tombstone keeps a stamp');
  // without clearing, a stale result is reported, never applied
  var T2 = mkT('se', 4);
  result(T2, 'W1-0', 'a'); result(T2, 'W1-1', 'a'); result(T2, 'W2-0', 'a');
  E.apply(T2, E.resultPatch(E.build(T2), 'W1-0', { w: 'b' }));
  var B2 = E.build(T2);
  eq(B2.stale, ['W2-0']); eq(B2.mi['W2-0'].st, 'ready'); eq(B2.champ, null);
  // undo restores everything in one step
  E.apply(T, before);
  B = E.build(T);
  eq(B.champ, 0); eq(B.mi['W1-0'].win, 0);
});

test('single elimination: third-place match', function () {
  var T = mkT('se', 6, { third: true }), B = E.build(T);
  ok(B.mi['3P'], 'there is a third-place match');
  eq(B.mi['3P'].st, 'wait');
  eq(E.sideLabel(B, B.mi['3P'], 0), 'Loser SF1');
  B = playOut(T, rng(3));
  ok(B.done && B.champ != null);
  eq(B.mi['3P'].st, 'done');
  var semis = [B.mi['W2-0'].lose, B.mi['W2-1'].lose].sort();
  eq([B.mi['3P'].a, B.mi['3P'].b].sort(), semis);
  eq(B.places[2], [B.mi['3P'].win]);
  // three entrants: one semifinal is a bye, so third place goes to the loser of the other
  var T3 = mkT('se', 3, { third: true });
  B = playOut(T3, rng(4));
  eq(B.mi['3P'].st, 'bye'); ok(B.done);
  eq(B.places[2], [B.mi['3P'].win]);
});

test('single elimination: no draws, forfeits and withdrawals (walkovers)', function () {
  var T = mkT('se', 4), B = E.build(T);
  eq(E.resultPatch(B, 'W1-0', { w: 'd', sa: 1, sb: 1 }), null);
  B = result(T, 'W1-0', 'b', null, null, true);
  eq(B.mi['W1-0'].res.ff, 1); eq(B.mi['W1-0'].win, 3);
  eq(E.scoreText(B.mi['W1-0']), 'ff');
  // seed 2 withdraws: their unplayed match is a walkover
  E.apply(T, { w: { 1: 1 } });
  B = E.build(T);
  eq(B.mi['W1-1'].st, 'done'); eq(B.mi['W1-1'].res.wo, 1); eq(B.mi['W1-1'].win, 2);
  eq(B.mi['W2-0'].st, 'ready');
  // reinstated: the match is playable again
  E.apply(T, { w: { 1: 0 } });
  eq(E.build(T).mi['W1-1'].st, 'ready');
});

// ---- double elimination ----------------------------------------------------------------------
function lbFeeds(B) {   // for every losers round: which winners match drops into each slot
  var out = {};
  B.ms.forEach(function (M) {
    if (M.sec !== 'L') return;
    [M.sa, M.sb].forEach(function (s) { if (s.t === 'l') (out[M.r] = out[M.r] || []).push([M.j, s.m]); });
  });
  return out;
}
test('double elimination: structure and drop-down mapping (4, 8, 16, 32)', function () {
  var B = E.build(mkT('de', 4)), f = lbFeeds(B);
  eq(f[1], [[0, 'W1-0'], [0, 'W1-1']]);
  eq(f[2], [[0, 'W2-0']]);
  eq(B.ms.length, 3 + 2 + 2);   // WB 3, LB 2, GF + reset
  B = E.build(mkT('de', 8)); f = lbFeeds(B);
  eq(f[1], [[0, 'W1-0'], [0, 'W1-1'], [1, 'W1-2'], [1, 'W1-3']]);
  eq(f[2], [[0, 'W2-1'], [1, 'W2-0']], 'crossed: losers of the top half drop into the bottom half');
  eq(f[4], [[0, 'W3-0']]);
  eq(B.ms.filter(function (M) { return M.sec === 'L'; }).length, 6);
  B = E.build(mkT('de', 16)); f = lbFeeds(B);
  eq(f[2].map(function (x) { return x[1]; }), ['W2-3', 'W2-2', 'W2-1', 'W2-0']);
  eq(f[4].map(function (x) { return x[1]; }), ['W3-1', 'W3-0']);
  eq(f[6], [[0, 'W4-0']]);
  [4, 8, 16, 32, 64].forEach(function (S) {
    var B = E.build(mkT('de', S)), k = Math.round(Math.log(S) / Math.LN2), f = lbFeeds(B);
    eq(B.ms.filter(function (M) { return M.sec === 'W'; }).length, S - 1);
    eq(B.ms.filter(function (M) { return M.sec === 'L'; }).length, S - 2);
    eq(Object.keys(f).length, k, 'one drop round per winners round, S=' + S);
    // every winners-bracket loser lands in exactly one losers slot
    var all = [];
    Object.keys(f).forEach(function (r) { f[r].forEach(function (x) { all.push(x[1]); }); });
    eq(all.slice().sort(), B.ms.filter(function (M) { return M.sec === 'W'; }).map(function (M) { return M.id; }).sort());
    // the first drop (winners round 2 losers) never meets a player from their own corner
    var D = E.dropOrders(S);
    if (S >= 8) eq(D.overlap[0], 0, 'first drop is clean, S=' + S);
    if (S >= 32) eq(D.overlap[1], 0, 'second drop is clean, S=' + S);
    if (S >= 8) eq(D.names[0], 'reverse');
    if (S >= 32) eq(D.names[1], 'half');
  });
});

test('double elimination: non-powers of two (byes through the losers bracket)', function () {
  [3, 5, 6, 7, 9, 11, 12, 13, 20, 27, 33, 45].forEach(function (N) {
    var T = mkT('de', N), B = E.build(T), S = E.nextPow2(N);
    var f = lbFeeds(B), all = [];
    Object.keys(f).forEach(function (r) { f[r].forEach(function (x) { all.push(x[1]); }); });
    eq(all.length, S - 1, 'drop slots N=' + N);
    // static byes: a losers match is a bye exactly when it can't get two real players
    B.ms.forEach(function (M) { if (M.st === 'bye') ok(M.sbye, 'bye matches are known up front, N=' + N); });
    B = playOut(T, rng(N));
    ok(B.done && B.champ != null, 'a champion, N=' + N);
  });
});

test('double elimination: grand final and its reset', function () {
  function toGF(reset) {
    var T = mkT('de', 4, { reset: reset });
    winBy(T, 'W1-0', 0); winBy(T, 'W1-1', 1);    // 1 beat 4, 2 beat 3
    winBy(T, 'W2-0', 0);                          // 1 wins the winners final
    winBy(T, 'L1-0', 2);                          // 3 beats 4
    winBy(T, 'L2-0', 1);                          // 2 beats 3 → LB champion
    return T;
  }
  var T = toGF(true), B = E.build(T);
  eq(B.mi.GF1.a, 0); eq(B.mi.GF1.b, 1); eq(B.mi.GF2.st, 'wait');
  B = winBy(T, 'GF1', 1);                         // the LB champion wins: a reset
  eq(B.mi.GF2.st, 'ready'); eq(B.mi.GF2.a, 0); eq(B.mi.GF2.b, 1); eq(B.champ, null);
  B = winBy(T, 'GF2', 1);
  eq(B.champ, 1); eq(B.places[1], [0]); eq(B.places[2], [2]); ok(B.done);
  // the WB champion wins the grand final: no reset needed
  T = toGF(true); B = winBy(T, 'GF1', 0);
  eq(B.mi.GF2.st, 'skip'); eq(B.champ, 0); ok(B.done);
  // reset off: one grand final decides it
  T = toGF(false); B = E.build(T);
  ok(!B.mi.GF2, 'no reset match');
  B = winBy(T, 'GF1', 1);
  eq(B.champ, 1); ok(B.done);
  // editing GF1 back to the WB champion makes the reset stale
  T = toGF(true); winBy(T, 'GF1', 1); winBy(T, 'GF2', 0);
  B = E.build(T);
  var p = E.resultPatch(B, 'GF1', { w: 'a' });
  eq(E.impact(T, p), ['GF2']);
  // two entrants: winner of the only match v its loser, with a reset
  T = mkT('de', 2); B = E.build(T);
  eq(B.ms.map(function (M) { return M.id; }).sort(), ['GF1', 'GF2', 'W1-0']);
  winBy(T, 'W1-0', 1); B = E.build(T);
  eq(B.mi.GF1.a, 1); eq(B.mi.GF1.b, 0);
});

test('double elimination: random playthroughs — at most two losses, one champion', function () {
  var sizes = [];
  for (var n = 2; n <= 40; n++) sizes.push(n);
  sizes.push(48, 63, 64, 65, 100, 128);
  sizes.forEach(function (N) {
    [true, false].forEach(function (reset) {
      var r = rng(N * 7 + (reset ? 1 : 0)), T = mkT('de', N, { reset: reset });
      if (N > 6 && r() < 0.3) E.apply(T, { w: (function () { var w = {}; w[Math.floor(r() * N)] = 1; return w; })() });   // someone withdraws
      var B = playOut(T, r), losses = {};
      ok(B.done && B.champ != null && B.champ !== E.BYE, 'champion N=' + N);
      B.ms.forEach(function (M) {
        ok(M.st === 'done' || M.st === 'bye' || M.st === 'skip', 'all matches settled N=' + N + ' ' + M.id + ' ' + M.st);
        if (M.st === 'done') losses[M.lose] = (losses[M.lose] || 0) + 1;
      });
      var alive = 0;
      B.ps.forEach(function (p) {
        var l = losses[p.i] || 0;
        ok(l <= 2, 'at most two losses N=' + N);
        if (l < 2) alive++;
      });
      ok((losses[B.champ] || 0) <= 1, 'the champion lost at most once');
      ok(alive <= 2, 'only the finalists can have fewer than two losses, N=' + N);
      eq(B.ms.filter(function (M) { return M.st === 'done' && (M.id === 'GF1' || M.id === 'GF2'); }).length >= 1, true);
    });
  });
});

// ---- round robin -----------------------------------------------------------------------------
test('round robin: every pair meets once (or twice), nobody plays twice in a round', function () {
  for (var n = 2; n <= 21; n++) {
    [1, 2].forEach(function (legs) {
      var B = E.build(mkT('rr', n, { legs: legs })), G = B.groups[0], met = {}, sides = {};
      eq(G.rounds.length, (n % 2 ? n : n - 1) * legs, 'rounds n=' + n);
      G.rounds.forEach(function (R) {
        var inRound = {};
        R.ids.forEach(function (id) {
          var M = B.mi[id];
          ok(!inRound[M.a] && !inRound[M.b], 'twice in a round, n=' + n);
          inRound[M.a] = inRound[M.b] = 1;
          var key = Math.min(M.a, M.b) + '-' + Math.max(M.a, M.b);
          met[key] = (met[key] || 0) + 1;
          (sides[key] = sides[key] || []).push(M.a);
        });
        eq(R.ids.length, Math.floor(n / 2));
        if (n % 2) { ok(R.bye != null && !inRound[R.bye], 'the odd one out has a bye'); }
      });
      eq(Object.keys(met).length, n * (n - 1) / 2, 'all pairs n=' + n);
      Object.keys(met).forEach(function (k) { eq(met[k], legs); if (legs === 2) ok(sides[k][0] !== sides[k][1], 'second leg swaps sides'); });
    });
  }
});

test('round robin: groups are snake-seeded and the playoff crosses groups', function () {
  eq(E.snake([1, 2, 3, 4, 5, 6, 7, 8], 2), [[1, 4, 5, 8], [2, 3, 6, 7]]);
  eq(E.snake([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [[1, 6, 7], [2, 5, 8], [3, 4, 9]]);
  var T = mkT('rr', 8, { groups: 2, adv: 2, third: true }), B = E.build(T);
  eq(B.groups.length, 2);
  eq(B.groups[0].ids, [0, 3, 4, 7]);
  ok(B.mi['P1-0'] && B.mi['P2-0'] && B.mi.P3P, 'a 4-team playoff with third place');
  eq(B.mi['P1-0'].st, 'wait');
  eq(E.sideLabel(B, B.mi['P1-0'], 0), 'A1'); eq(E.sideLabel(B, B.mi['P1-0'], 1), 'B2');
  eq(E.sideLabel(B, B.mi['P1-1'], 0), 'B1'); eq(E.sideLabel(B, B.mi['P1-1'], 1), 'A2');
  // play the groups: the higher seed always wins
  B.ms.filter(function (M) { return M.sec === 'G'; }).forEach(function (M) { var b = E.build(T), m = b.mi[M.id]; result(T, M.id, b.pi[m.a].seed < b.pi[m.b].seed ? 'a' : 'b', 2, 0); });
  B = E.build(T);
  ok(B.groups.every(function (G) { return G.done; }));
  eq(B.groups[0].rows.map(function (r) { return r.i; }), [0, 3, 4, 7]);
  eq(B.mi['P1-0'].a, 0); eq(B.mi['P1-0'].b, 2);   // A1 (seed 1) v B2 (seed 3)
  eq(B.mi['P1-1'].a, 1); eq(B.mi['P1-1'].b, 3);   // B1 (seed 2) v A2 (seed 4)
  B = playOut(T, rng(5));
  ok(B.done && B.champ != null);
  // an edit in the groups that changes the qualifiers invalidates the playoff
  var gm = B.groups[0].mids.filter(function (id) { var M = B.mi[id]; return (M.a === 0 && M.b === 3) || (M.a === 3 && M.b === 0); })[0];
  var M = B.mi[gm], p = E.resultPatch(B, gm, { w: M.a === 3 ? 'a' : 'b', sa: 9, sb: 0 });
  // seed 4 beating seed 1 ties them on points; head-to-head puts seed 4 first → A1 changes
  var inv = E.impact(T, p);
  ok(inv.indexOf('P1-0') >= 0 && inv.indexOf('P1-1') >= 0, 'playoff results invalidated: ' + inv);
});

function rrWith(n, list, pts) {   // list: [a, b, sa, sb] by seed index (0-based ids)
  var T = mkT('rr', n, { pts: pts || [3, 1, 0] }), B = E.build(T);
  list.forEach(function (x) {
    var id = B.ms.filter(function (M) { return (M.a === x[0] && M.b === x[1]) || (M.a === x[1] && M.b === x[0]); })[0].id;
    var M = E.build(T).mi[id], flip = M.a !== x[0], sa = flip ? x[3] : x[2], sb = flip ? x[2] : x[3];
    result(T, id, sa > sb ? 'a' : sa < sb ? 'b' : 'd', sa, sb);
  });
  return E.build(T).groups[0].rows;
}
test('round robin: standings and the tiebreak chain', function () {
  // head-to-head separates a two-way tie on points
  var rows = rrWith(3, [[0, 1, 2, 1], [1, 2, 3, 0], [2, 0, 1, 0]]);
  // each won once: 3 points apiece; h2h among all three is circular → score difference
  eq(rows.map(function (r) { return r.pts; }), [3, 3, 3]);
  // sd: P1 +1 −1 = 0, P2 −1 +3 = +2, P3 −3 +1 = −2
  eq(rows.map(function (r) { return r.i; }), [1, 0, 2]);
  eq(rows.map(function (r) { return r.sd; }), [2, 0, -2]);
  // four players: P1 and P2 tie on points, P2 beat P1 → P2 ahead despite worse difference
  rows = rrWith(4, [[0, 1, 0, 1], [0, 2, 9, 0], [0, 3, 9, 0], [1, 2, 0, 1], [1, 3, 1, 0], [2, 3, 0, 0]]);
  eq(rows[0].pts, 6); eq(rows[1].pts, 6);
  eq(rows[0].i, 1, 'head-to-head first'); eq(rows[1].i, 0);
  ok(rows[1].sd > rows[0].sd, 'even though P1 has the better difference');
  // three-way tie where head-to-head splits one off, then the remaining two by their own h2h
  // A beats B and C; B beats C; D beats A only… build: A,B,C,D,E
  rows = rrWith(5, [
    [0, 1, 1, 0], [0, 2, 1, 0], [0, 3, 0, 1], [0, 4, 0, 1],   // A: 2 wins
    [1, 2, 1, 0], [1, 3, 1, 0], [1, 4, 0, 1],                 // B: 2 wins
    [2, 3, 1, 0], [2, 4, 1, 0],                               // C: 2 wins
    [3, 4, 5, 0]]);                                            // D: 2 wins (A, E), E: 2 wins (A, B)
  // all five on 6 points? A 2, B 2, C 2, D 2 (beat A, E), E 2 (beat A, B) → a five-way tie
  eq(rows.map(function (r) { return r.pts; }), [6, 6, 6, 6, 6]);
  // mini-league among all five: everyone has 6 → h2h doesn't split; sd: D +5+… decides first
  eq(rows[0].i, 3, 'best difference first');
  // a cleaner three-way: A, B, C level on points, A beat both → A, then B v C by their game
  rows = rrWith(4, [[0, 1, 1, 0], [0, 2, 1, 0], [0, 3, 0, 1], [1, 2, 1, 0], [1, 3, 0, 1], [2, 3, 1, 0], [3, 3 + 0, 0, 0]].filter(function (x) { return x[0] !== x[1]; }));
  // A: beat B, C, lost D → 6; B: beat C, lost A, D → 3; C: beat D → 3; D: beat A, B → 6
  // D beat A head-to-head; B beat C head-to-head
  eq(rows.map(function (r) { return [r.i, r.pts]; }), [[3, 6], [0, 6], [1, 3], [2, 3]]);
  // A v D tie broken by D's h2h win? D beat A → D first
  rows = rrWith(4, [[0, 1, 2, 0], [0, 2, 2, 0], [3, 0, 1, 0], [1, 2, 1, 0], [3, 1, 1, 0], [2, 3, 1, 0]]);
  eq(rows[0].i, 3, 'D beat A head-to-head'); eq(rows[1].i, 0);
  // three-way h2h among tied players splits one off, the remaining pair goes by their own game
  // P1..P6; P1, P2, P3 all on 9 pts: P1 beat P2 and P3; P2 beat P3 (h2h mini-league 6/3/0 → order 1,2,3)
  var list = [[0, 1, 1, 0], [0, 2, 1, 0], [1, 2, 1, 0], [3, 0, 1, 0], [4, 0, 1, 0], [1, 3, 1, 0], [1, 4, 1, 0], [2, 3, 1, 0], [2, 4, 1, 0], [2, 5, 1, 0], [0, 5, 1, 0], [1, 5, 0, 1], [3, 4, 0, 0], [3, 5, 0, 0], [4, 5, 0, 0]];
  rows = rrWith(6, list);
  var top = rows.slice(0, 3).map(function (r) { return r.i; });
  eq(rows[0].pts, rows[1].pts); eq(rows[1].pts, rows[2].pts);
  eq(top, [0, 1, 2], 'mini-league among the three');
  // equal on points, h2h drawn, equal difference → score for, then wins
  rows = rrWith(3, [[0, 1, 2, 2], [0, 2, 3, 1], [1, 2, 4, 2]]);
  eq(rows[0].pts, 4); eq(rows[1].pts, 4);
  eq(rows[0].sd, 2); eq(rows[1].sd, 2);
  eq(rows[0].i, 1, 'more scored (6 v 5)');
  // wins decide when points, h2h, difference and goals are level (custom points: a draw = a win)
  rows = rrWith(3, [[0, 1, 1, 1], [0, 2, 2, 1], [1, 2, 1, 1]], [2, 2, 0]);
  // P1: draw + win = 4 pts, sd +1, sf 3, 1 win; P2: two draws = 4 pts, sd 0 → P1 first by sd
  eq(rows[0].i, 0);
  rows = rrWith(4, [[0, 1, 1, 1], [0, 2, 1, 0], [0, 3, 0, 1], [1, 2, 1, 1], [1, 3, 1, 1], [2, 3, 0, 0]], [2, 2, 0]);
  // P1: d, w, l = 4 pts sd 0 sf 2 wins 1; P2: d, d, d = 6 … unequal; just check ranks are consistent
  for (var i = 1; i < rows.length; i++) ok(rows[i - 1].pts >= rows[i].pts, 'sorted by points');
  // unresolved ties share a rank
  rows = rrWith(2, []);
  eq(rows.map(function (r) { return [r.rank, r.tie]; }), [[1, true], [1, true]]);
});

// ---- Swiss --------------------------------------------------------------------------------
function swissT(n, rounds, pts) { return mkT('sw', n, { rounds: rounds, pts: pts || [1, 0.5, 0] }); }
test('swiss: round one pairs top half v bottom half', function () {
  var T = swissT(8, 3), r = E.pairSwiss(T);
  eq(r.pairs, [[0, 4], [1, 5], [2, 6], [3, 7]]);
  eq(r.bye, -1);
  T = swissT(7, 3); r = E.pairSwiss(T);
  eq(r.bye, 6, 'the lowest seed sits out');
  eq(r.pairs, [[0, 3], [1, 4], [2, 5]]);
  eq(E.pairSwiss(T).r, 1);
});

test('swiss: Buchholz and Sonneborn–Berger match a hand-computed example', function () {
  var T = swissT(4, 3);
  E.apply(T, { sw: { 1: [[0, 1, 2, 3], -1], 2: [[0, 2, 1, 3], -1], 3: [[0, 3, 1, 2], -1] } });
  result(T, 'S1-0', 'a'); result(T, 'S1-1', 'd');
  result(T, 'S2-0', 'a'); result(T, 'S2-1', 'a');
  result(T, 'S3-0', 'd');
  var B = result(T, 'S3-1', 'b'), rows = B.swiss.rows, by = {};
  rows.forEach(function (r) { by[r.i] = r; });
  eq([by[0].pts, by[1].pts, by[2].pts, by[3].pts], [2.5, 1, 1.5, 1]);
  eq([by[0].bh, by[1].bh, by[2].bh, by[3].bh], [3.5, 5, 4.5, 5]);
  eq([by[0].sb, by[1].sb, by[2].sb, by[3].sb], [3, 1, 1.5, 2]);
  eq(rows.map(function (r) { return r.i; }), [0, 2, 3, 1], 'B and D level on points and Buchholz: Sonneborn–Berger');
  ok(B.done && B.swiss.complete);
  eq(B.champ, 0);
  // with a bye: it scores a win and adds nothing to Buchholz
  T = swissT(3, 2);
  E.apply(T, { sw: { 1: [[0, 1], 2], 2: [[2, 0], 1] } });
  result(T, 'S1-0', 'a'); B = result(T, 'S2-0', 'a');
  by = {}; B.swiss.rows.forEach(function (r) { by[r.i] = r; });
  eq([by[0].pts, by[1].pts, by[2].pts], [1, 1, 2]);
  eq([by[0].bh, by[1].bh, by[2].bh], [3, 1, 1]);   // P1 met P2 (1) and P3 (2); P2 met P1 (1); P3 met P1 (1)
  eq([by[0].sb, by[1].sb, by[2].sb], [1, 0, 1]);
  eq(B.swiss.rows[0].i, 2);
});

function canPair(ids, played) {   // brute force: is there a rematch-free perfect matching (any bye if odd)?
  function rec(left) {
    if (!left.length) return true;
    var p = left[0];
    for (var i = 1; i < left.length; i++) {
      if (played[p + ',' + left[i]]) continue;
      if (rec(left.slice(1, i).concat(left.slice(i + 1)))) return true;
    }
    return false;
  }
  if (ids.length % 2 === 0) return rec(ids);
  for (var b = 0; b < ids.length; b++) if (rec(ids.slice(0, b).concat(ids.slice(b + 1)))) return true;
  return false;
}
function canPairWithout(ids, played, bye) { var rest = ids.filter(function (x) { return x !== bye; }); return canPair(rest, played) && rest.length % 2 === 0; }
test('swiss: no rematches across 1,000 random simulations when possible; fair byes', function () {
  var r = rng(2026), rematchFree = 0, forced = 0, byeChecks = 0;
  for (var sim = 0; sim < 1000; sim++) {
    var n = 3 + Math.floor(r() * 12), R = 1 + Math.floor(r() * (n % 2 ? n : n - 1));
    var T = swissT(n, R);
    if (n > 5 && r() < 0.15) E.apply(T, { w: (function () { var w = {}; w[Math.floor(r() * n)] = 1; return w; })() });
    var byes = {};
    for (var round = 1; round <= R; round++) {
      var B = E.build(T);
      if (!B.swiss.canPair) break;
      var active = B.swiss.rows.filter(function (x) { return !x.out; }), ids = active.map(function (x) { return x.i; }), played = {};
      B.ms.forEach(function (M) { played[M.a + ',' + M.b] = played[M.b + ',' + M.a] = 1; });
      var res = E.pairSwiss(T), seen = {}, rem = 0;
      res.pairs.forEach(function (pr) {
        ok(!seen[pr[0]] && !seen[pr[1]] && pr[0] !== pr[1], 'each player once');
        seen[pr[0]] = seen[pr[1]] = 1;
        if (played[pr[0] + ',' + pr[1]]) rem++;
      });
      if (res.bye >= 0) seen[res.bye] = 1;
      eq(Object.keys(seen).length, ids.length, 'everyone paired or bye');
      eq(rem, res.rematches);
      if (canPair(ids, played)) { eq(rem, 0, 'rematch-free when possible (sim ' + sim + ', round ' + round + ')'); rematchFree++; }
      else forced++;
      if (res.bye >= 0) {
        // fair byes: the lowest-ranked player without a bye, unless that would force a rematch
        var order = active.slice().sort(function (a, b) { return (b.pts - a.pts) || (a.seed - b.seed); }).map(function (x) { return x.i; });
        var eligible = order.filter(function (i) { return !byes[i]; });
        if (!rem) {
          var want = null;
          for (var k = eligible.length - 1; k >= 0; k--) if (canPairWithout(ids, played, eligible[k])) { want = eligible[k]; break; }
          if (want != null) { eq(res.bye, want, 'bye to the lowest-ranked without one'); byeChecks++; }
        }
        byes[res.bye] = (byes[res.bye] || 0) + 1;
      }
      var sw = {}; sw[res.r] = [[].concat.apply([], res.pairs), res.bye];
      E.apply(T, { sw: sw });
      playOut(T, r, { draws: true });
    }
  }
  ok(rematchFree > 2000, 'plenty of rounds checked: ' + rematchFree + ' (forced ' + forced + ', byes ' + byeChecks + ')');
});

test('swiss: 500 players pair fast and without rematches', function () {
  var T = swissT(500, 9), r = rng(9), t0 = Date.now(), worst = 0;
  for (var round = 1; round <= 9; round++) {
    var t1 = Date.now(), res = E.pairSwiss(T);
    worst = Math.max(worst, Date.now() - t1);
    eq(res.rematches, 0);
    var sw = {}; sw[res.r] = [[].concat.apply([], res.pairs), res.bye];
    E.apply(T, { sw: sw });
    var B = E.build(T);
    var patch = { r: {} };
    B.ms.forEach(function (M) { if (M.st === 'ready') { var w = r(); patch.r[M.id] = [M.a, M.b, null, null, w < 0.45 ? 0 : w < 0.9 ? 1 : 2]; } });
    E.apply(T, patch);
  }
  B = E.build(T);
  ok(B.swiss.complete && B.done);
  eq(B.ms.length, 9 * 250);
  ok(worst < 1500, 'slowest pairing ' + worst + ' ms');
  ok(Date.now() - t0 < 15000, 'whole run ' + (Date.now() - t0) + ' ms');
});

test('swiss: pairing waits for the round, withdrawn players are skipped', function () {
  var T = swissT(6, 3), res = E.pairSwiss(T);
  E.apply(T, { sw: { 1: [[].concat.apply([], res.pairs), res.bye] } });
  eq(E.pairSwiss(T).error, 'unfinished');
  playOut(T, rng(1));
  E.apply(T, { w: { 5: 1 } });
  res = E.pairSwiss(T);
  eq(res.r, 2);
  ok(res.bye >= 0 && res.bye !== 5, 'five left: one bye, not the withdrawn player');
  res.pairs.forEach(function (pr) { ok(pr.indexOf(5) < 0); });
});

// ---- data: undo / redo, merge, tombstones ---------------------------------------------------------
test('undo and redo through captured patches', function () {
  var T = mkT('se', 4), hist = [], pos = 0;
  function edit(p) { var before = E.capture(T, p); E.apply(T, p); hist.length = pos; hist.push({ b: before, a: p }); pos++; }
  function undo() { pos--; E.apply(T, hist[pos].b); }
  function redo() { E.apply(T, hist[pos].a); pos++; }
  edit(E.resultPatch(E.build(T), 'W1-0', { w: 'a', sa: 2, sb: 0 }));
  edit(E.resultPatch(E.build(T), 'W1-1', { w: 'b', sa: 0, sb: 2 }));
  edit({ s: { 'W2-0': ['18:30', 'Court 2', 0] } });
  edit({ m: { t: 'Renamed' } });
  var B = E.build(T);
  eq(B.mi['W2-0'].b, 2); eq(B.mi['W2-0'].time, '18:30'); eq(T.m.t, 'Renamed');
  undo(); eq(T.m.t, 'Test');
  undo(); eq(E.build(T).mi['W2-0'].court, '');
  undo(); B = E.build(T); eq(B.mi['W2-0'].b, null); eq(B.mi['W1-1'].st, 'ready');
  redo(); B = E.build(T); eq(B.mi['W2-0'].b, 2);
  redo(); redo(); eq(T.m.t, 'Renamed');
  undo(); undo(); undo(); undo();
  B = E.build(T);
  ok(B.ms.every(function (M) { return M.st !== 'done'; }), 'back to the start');
  // seeding patches
  var S = mkT('se', 4);
  S.p[0][1] = 1200; S.p[1][1] = 1800; S.p[2][1] = null; S.p[3][1] = 1500;
  eq(E.seedPatch(S, 'rating').po, [1, 3, 0, 2]);
  var shuffled = E.seedPatch(S, 'random', rng(1)).po;
  eq(shuffled.slice().sort(), [0, 1, 2, 3]);
});

test('merge: per-entry newest stamp wins, commutative, tombstones', function () {
  var base = mkT('se', 8), t0 = base.u;
  var A = E.clone(base), Bc = E.clone(base);
  E.apply(A, E.resultPatch(E.build(A), 'W1-0', { w: 'a', sa: 2, sb: 1 }), t0 + 2000);
  E.apply(Bc, E.resultPatch(E.build(Bc), 'W1-1', { w: 'b', sa: 0, sb: 3 }), t0 + 2100);
  E.apply(A, { s: { 'W1-2': ['10:00', 'T1', 1] } }, t0 + 2200);
  E.apply(Bc, { s: { 'W1-2': ['10:15', 'T3', 0] } }, t0 + 2300);                 // later: wins
  E.apply(A, { p: { 3: ['Dana', 1500, 'Reds'] } }, t0 + 2400);                  // rename on A
  E.apply(Bc, { m: { t: 'Spring Cup', g: 'Table tennis' } }, t0 + 2500);
  var m1 = E.mergeT(A, Bc), m2 = E.mergeT(Bc, A);
  eq(JSON.stringify(m1), JSON.stringify(m2), 'commutative');
  var B = E.build(m1);
  eq(B.mi['W1-0'].win, 0); eq(B.mi['W1-1'].win, 4);
  eq(B.mi['W1-2'].time, '10:15'); eq(B.mi['W1-2'].court, 'T3');
  eq(B.pi[3].n, 'Dana'); eq(B.pi[3].t, 'Reds');
  eq(m1.m.t, 'Spring Cup');
  eq(m1.u, t0 + 2500);
  // a cleared result (tombstone) beats the older result on the other device
  var A2 = E.clone(m1), B2 = E.clone(m1);
  E.apply(A2, { r: { 'W1-0': null } }, t0 + 3000);
  var m3 = E.mergeT(B2, A2);
  ok(!E.alive(m3.r['W1-0'])); eq(E.build(m3).mi['W1-0'].st, 'ready');
  // a newer result beats an older tombstone
  E.apply(B2, E.resultPatch(E.build(B2), 'W1-0', { w: 'b' }), t0 + 3100);
  eq(E.build(E.mergeT(A2, B2)).mi['W1-0'].win, 7);
  // equal stamps: both sides pick the same
  var X = E.clone(base), Y = E.clone(base);
  E.apply(X, { s: { 'W1-3': ['09:00', '', 0] } }, t0 + 5000);
  E.apply(Y, { s: { 'W1-3': ['11:00', '', 0] } }, t0 + 5000);
  eq(JSON.stringify(E.mergeT(X, Y)), JSON.stringify(E.mergeT(Y, X)));
  // blobs: a deleted tournament stays deleted unless edited after the deletion
  var b1 = E.emptyBlob(), b2 = E.emptyBlob();
  b1.t[m1.id] = E.clone(m1); b2.t[m1.id] = E.clone(m1);
  var other = mkT('rr', 4);
  b2.t[other.id] = other;
  E.removeT(b1, m1.id, t0 + 6000);
  var mb = E.mergeBlob(b1, b2);
  ok(!mb.t[m1.id], 'deleted everywhere'); ok(mb.t[other.id], 'the other tournament arrives');
  eq(mb.g[m1.id], t0 + 6000);
  eq(JSON.stringify(E.mergeBlob(b2, b1)), JSON.stringify(mb), 'blob merge commutative');
  E.apply(b2.t[m1.id], { m: { t: 'Edited later' } }, t0 + 7000);
  ok(E.mergeBlob(b1, b2).t[m1.id], 'an edit after the deletion brings it back');
  // normalize: junk is dropped, old tombstones expire, a tombstoned tournament is not resurrected by stale data
  var nb = E.normBlob({ v: 1, t: { bad: { id: 'bad' }, x: 5, [other.id]: other }, g: { old: t0 - 200 * 86400000, [m1.id]: t0 + 6000 } }, t0 + 7000);
  ok(nb.t[other.id] && !nb.t.bad && !nb.t.x); ok(!nb.g.old); eq(nb.g[m1.id], t0 + 6000);
  ok(E.blobSize(nb) > 200 && E.blobSize(nb) < E.BLOB_CAP);
  var norm = E.normT(JSON.parse(JSON.stringify(m1)));
  eq(JSON.stringify(norm), JSON.stringify(m1), 'normalize keeps a good tournament as is');
});

test('participants: parsing a pasted list', function () {
  var list = E.parseList('1. Ada Lovelace, 2100\nBea\t1850\n\n# a comment\nCyd (1700)\n- Dan [Reds]\nEve [Blues], 1600\nbea\nTeam 7');
  eq(list.map(function (x) { return x.n; }), ['Ada Lovelace', 'Bea', 'Cyd', 'Dan', 'Eve', 'bea (2)', 'Team 7']);
  eq(list.map(function (x) { return x.r; }), [2100, 1850, 1700, null, 1600, null, null]);
  eq(list[3].t, 'Reds'); eq(list[4].t, 'Blues');
  var l2 = E.parseList('Zara, 1500 [Owls]\nYann [Kites] (1400)\nXi[ ]');
  eq(l2.map(function (x) { return [x.n, x.r, x.t]; }), [['Zara', 1500, 'Owls'], ['Yann', 1400, 'Kites'], ['Xi', null, '']]);
  var T = E.create({ fmt: 'se', names: list });
  eq(E.plist(T).map(function (p) { return p.seed; }), [1, 2, 3, 4, 5, 6, 7]);
  eq(E.nextPid(T), 7);
  ok(!E.started(T));
});

test('results: scores that contradict the winner are dropped', function () {
  var T = mkT('se', 4), B = E.build(T);
  eq(E.resultPatch(B, 'W1-0', { w: 'b', sa: 3, sb: 1 }).r['W1-0'].slice(2), [null, null, 1]);
  eq(E.resultPatch(B, 'W1-0', { w: 'b', sa: 2, sb: 2 }).r['W1-0'].slice(2), [2, 2, 1]);
  eq(E.resultPatch(B, 'W1-0', { w: 'a', sa: 5, sb: 1, ff: 1 }).r['W1-0'].slice(2), [5, 1, 3]);
  var R = mkT('rr', 4), BR = E.build(R), id = BR.ms[0].id;
  eq(E.resultPatch(BR, id, { w: 'd', sa: 2, sb: 1 }).r[id].slice(2), [null, null, 2]);
  eq(E.resultPatch(BR, id, { w: 'd', sa: 1, sb: 1 }).r[id].slice(2), [1, 1, 2]);
});

test('labels: a match against a bye names whoever reaches it', function () {
  var T = E.create({ fmt: 'de', names: ['Ada', 'Bea', 'Cyd', 'Dev', 'Eli'].map(function (n) { return { n: n }; }) });
  var md = E.markdown(T, E.build(T), { bracket: 'tree' });
  ok(md.indexOf('L2-1: Loser W1-2 vs Loser W2-2') >= 0, 'pass-through label');
  ok(!/Winner L1-/.test(md), 'no bye match is named');
});

// ---- sharing and exports --------------------------------------------------------------------
test('public view: nothing private, and it rebuilds the same bracket', function () {
  var T = mkT('de', 6);
  T.p[0][1] = 2222; T.p[1][1] = 1999;
  playOut(T, rng(8));
  E.apply(T, { s: { 'W1-1': ['14:00', 'Board 3', 0] } });
  var V = E.publicView(T), s = JSON.stringify(V);
  ok(s.indexOf('2222') < 0 && s.indexOf('1999') < 0, 'no ratings');
  ok(s.indexOf(String(T.u)) < 0 && s.indexOf(String(T.c)) < 0, 'no edit stamps');
  ok(!('u' in V) && !('c' in V) && !('a' in V) && !('po' in V), 'no stamps, archive flag or raw seeding map');
  eq(Object.keys(V).sort(), ['d', 'f', 'g', 'id', 'o', 'p', 'r', 'rep', 's', 'sw', 't', 'v', 'w']);
  V.p.forEach(function (e) { ok(e.length <= 3 && typeof e[1] === 'string'); });
  Object.keys(V.r).forEach(function (k) { eq(V.r[k].length, 5); });
  var B1 = E.build(T), B2 = E.build(E.fromView(V));
  eq(B2.champ, B1.champ);
  eq(B2.ms.map(function (M) { return M.id + M.st + M.a + M.b + M.win; }), B1.ms.map(function (M) { return M.id + M.st + M.a + M.b + M.win; }));
  eq(B2.mi['W1-1'].court, 'Board 3');
  ok(E.fromView({ v: 2 }) === null && E.fromView(null) === null);
});

test('share code: round trip (compressed) and junk', function () {
  var T = mkT('sw', 12, { rounds: 3 });
  for (var round = 0; round < 2; round++) { var res = E.pairSwiss(T), sw = {}; sw[res.r] = [[].concat.apply([], res.pairs), res.bye]; E.apply(T, { sw: sw }); playOut(T, rng(round + 1), { draws: true }); }
  var V = E.publicView(T);
  return E.encodeShare(V).then(function (code) {
    ok(/^bk1[zj][A-Za-z0-9_-]+$/.test(code), code.slice(0, 20));
    ok(code.length < JSON.stringify(V).length, 'smaller than the JSON (' + code.length + ')');
    return Promise.all([E.decodeShare(code), E.decodeShare('https://x.test/txt.html?widget=brackets#bk=' + code), E.decodeShare('bk1zAAAAAAAAAAAA'), E.decodeShare('hello')]);
  }).then(function (r) {
    eq(r[0], V); eq(r[1], V);
    eq(r[2], null); eq(r[3], null);
    var B1 = E.build(T), B2 = E.build(E.fromView(r[0]));
    eq(B2.swiss.rows.map(function (x) { return [x.i, x.pts, x.bh, x.sb]; }), B1.swiss.rows.map(function (x) { return [x.i, x.pts, x.bh, x.sb]; }));
  });
});

test('markdown and csv', function () {
  var T = E.create({ title: 'Office Ping-Pong', game: 'Table tennis', date: '2026-12-08', fmt: 'se', names: ['Ada', 'Bea', 'Cyd', 'Dan', 'Eve'] });
  var B = result(T, 'W1-1', 'b', 1, 3);   // 4 v 5: Eve beats Dan
  B = result(T, 'W2-0', 'a', 3, 0);        // Ada beats Eve
  var md = E.markdown(T, B);
  ok(/^## Office Ping-Pong\n\nTable tennis · Single elimination · 2026-12-08 · 5 entrants/.test(md), md.slice(0, 120));
  ok(md.indexOf('```text\nF: Ada vs Winner SF2\n├─ SF1: Ada 3–0 Eve\n│  └─ QF2: Dan 1–3 Eve\n└─ SF2: Bea vs Cyd\n```') >= 0, md);
  var tbl = E.markdown(T, B, { bracket: 'table' });
  ok(tbl.indexOf('| SF1 | Semifinals | **Ada** | 3–0 | Eve |') >= 0, tbl);
  ok(tbl.indexOf('| QF2 | Quarterfinals | Dan | 1–3 | **Eve** |') >= 0);
  ok(tbl.indexOf('QF1') < 0, 'bye matches are left out');
  B = playOut(T, rng(2));
  md = E.markdown(T, B);
  ok(md.indexOf('🏆 **' + E.nameOf(B, B.champ) + '**') >= 0);
  // round robin: standings table
  var R = E.create({ title: 'League', fmt: 'rr', names: ['A|1', 'B', 'C'] });
  B = playOut(R, rng(3), { draws: true });
  md = E.markdown(R, B);
  ok(md.indexOf('| # | Player | P | W | D | L | +/− | Pts |') >= 0 && md.indexOf('A\\|1') >= 0, md);
  ok(md.indexOf('### Results') >= 0);
  // Swiss: standings with Buchholz, rounds with byes
  var S = swissT(5, 2);
  for (var round = 0; round < 2; round++) { var res = E.pairSwiss(S), sw = {}; sw[res.r] = [[].concat.apply([], res.pairs), res.bye]; E.apply(S, { sw: sw }); playOut(S, rng(round + 9)); }
  md = E.markdown(S, E.build(S));
  ok(md.indexOf('| # | Player | Pts | W | D | L | Buchholz | S-B |') >= 0 && /: bye/.test(md), md);
  // csv
  var c = E.csv(E.build(T)).split('\n');
  eq(c[0], 'match,round,player_a,player_b,score_a,score_b,winner,status,time,court');
  ok(c.length >= 5);
  var Q = E.create({ title: 'q', fmt: 'se', names: ['Smith, J', 'Lee "Ace"'] });
  ok(E.csv(E.build(Q)).indexOf('"Smith, J","Lee ""Ace"""') >= 0);
});

test('a 256-player double elimination builds fast', function () {
  var T = mkT('de', 256), t0 = Date.now(), B = E.build(T);
  eq(B.ms.length, 255 + 254 + 2);
  ok(Date.now() - t0 < 300, 'build ' + (Date.now() - t0) + ' ms');
  B = playOut(mkT('se', 256), rng(1), { scores: false });
  ok(B.done);
  var up = E.upNow(E.build(T));
  eq(up.length, 128);
});

Promise.all(pending).then(function () {
  var summary = 'brackets: ' + (process.exitCode ? 'FAILED' : 'ok') + ' — ' + checks + ' checks in ' + passed + ' tests';
  console.log(summary);
});
