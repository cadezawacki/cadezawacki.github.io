/* Headless checks for the Crate Pusher engine and its levels.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/crates/crates.test.js
 * Covers the push rules, undo/redo, win detection, deadlock detection, the
 * solver (checked against a plain exhaustive search on small random rooms),
 * every shipped level (solvable, par = fewest pushes then fewest moves,
 * format round-trips), editor validation, share codes and the synced-data merge.
 * FAST=1 skips the exact par proof for the slowest levels. */
'use strict';
var assert = require('assert');
var E = require('./crates.js');
var PACK = require('./crates-levels.js');

var passed = 0, failed = 0, checks = 0;
var realOk = assert.ok, realEq = assert.strictEqual, realDeep = assert.deepStrictEqual;
assert.ok = function () { checks++; return realOk.apply(null, arguments); };
assert.strictEqual = function () { checks++; return realEq.apply(null, arguments); };
assert.deepStrictEqual = function () { checks++; return realDeep.apply(null, arguments); };
function test(name, fn) {
  try { fn(); passed++; if (process.env.VERBOSE) console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); }
}
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function at(L, x, y) { return E.cellAt(L, x, y); }
function gameFrom(rows) { var L = E.parseLevel(rows); assert.ok(!L.err, L.err); return E.newGame(L); }
function play(G, str) { var n = E.replay(G, str); assert.strictEqual(n, str.length, 'replay stopped at ' + n + ' of “' + str + '”'); return G; }
function boxOf(L, cells) { var b = new Uint8Array(L.n); cells.forEach(function (c) { b[c] = 1; }); return b; }

// A plain exhaustive search (no heuristic, no pruning): fewest pushes, then fewest moves.
function bruteForce(L) {
  var start = L.crates.slice().sort(function (a, b) { return a - b; }), k = start.length;
  function key(cr, p) { return cr.join(',') + '@' + p; }
  var best = new Map(), heap = new E.Heap(), nodes = [];
  function push(cr, p, g, m) {
    var kk = key(cr, p), pr = g * 1e6 + m;
    if (best.has(kk) && best.get(kk) <= pr) return;
    best.set(kk, pr); nodes.push([cr, p, g, m]); heap.push(pr, nodes.length - 1);
  }
  push(start, L.player, 0, 0);
  var done = new Set();
  while (heap.size()) {
    var nd = nodes[heap.pop()], kk = key(nd[0], nd[1]);
    if (done.has(kk)) continue;
    done.add(kk);
    var cr = nd[0], all = true, i;
    for (i = 0; i < k; i++) if (!L.goal[cr[i]]) all = false;
    if (all) return { pushes: nd[2], moves: nd[3], states: done.size };
    for (var d = 0; d < 4; d++) {
      var t = nd[1] + L.off[d];
      if (L.solid[t]) continue;
      var j = cr.indexOf(t);
      if (j < 0) { push(cr, t, nd[2], nd[3] + 1); continue; }
      var b = t + L.off[d];
      if (L.solid[b] || cr.indexOf(b) >= 0) continue;
      var nc = cr.slice(); nc[j] = b; nc.sort(function (x, y) { return x - y; });
      push(nc, t, nd[2] + 1, nd[3] + 1);
    }
  }
  return null;
}
// Small random rooms (border walls, a few inner walls, two or three crates).
function randomRoom(R, w, h, k) {
  var g = [], x, y, free = [];
  for (y = 0; y < h; y++) {
    var r = [];
    for (x = 0; x < w; x++) {
      var edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      r.push(edge || R() < 0.18 ? '#' : ' ');
      if (r[x] === ' ') free.push([x, y]);
    }
    g.push(r);
  }
  if (free.length < 2 * k + 1) return null;
  for (var i = free.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = free[i]; free[i] = free[j]; free[j] = t; }
  for (i = 0; i < k; i++) { var a = free[i], b = free[k + i]; g[a[1]][a[0]] = '$'; g[b[1]][b[0]] = g[b[1]][b[0]] === '$' ? '*' : '.'; }
  var p = free[2 * k]; g[p[1]][p[0]] = '@';
  return g.map(function (r) { return r.join(''); });
}

// Solvable random rooms: crates start on the docks, then the player walks about
// pulling them (the reverse of pushing), so the result can always be solved.
function pulledRoom(R, w, h, k, steps) {
  var rows = randomRoom(R, w, h, k);
  if (!rows) return null;
  var L = E.parseLevel(rows);
  if (L.err || L.open || L.crates.some(function (c, i) { return !L.inside[c] || !L.inside[L.goals[i]]; })) return null;
  var box = new Uint8Array(L.n), p = L.player;
  L.goals.forEach(function (g) { box[g] = 1; });
  if (box[p]) return null;
  for (var i = 0; i < steps; i++) {
    var d = Math.floor(R() * 4), o = L.off[d], t = p + o;
    if (L.solid[t] || box[t]) continue;
    if (box[p - o] && R() < 0.6) { box[p - o] = 0; box[p] = 1; }
    p = t;
  }
  return E.levelText(L, Array.prototype.filter.call(Object.keys(box), function (k) { return box[k]; }).map(Number), p);
}

// ---------------------------------------------------------------- parsing
test('parse: sizes, crates, docks, player and the play area', function () {
  var L = E.parseLevel(['#####', '#@$.#', '#####']);
  assert.strictEqual(L.w, 5); assert.strictEqual(L.h, 3);
  assert.deepStrictEqual(L.crates, [at(L, 2, 1)]);
  assert.deepStrictEqual(L.goals, [at(L, 3, 1)]);
  assert.strictEqual(L.player, at(L, 1, 1));
  assert.strictEqual(L.players, 1);
  assert.ok(!L.open);
  assert.ok(L.inside[at(L, 3, 1)] && !L.inside[at(L, 0, 0)]);
  assert.ok(L.solid[at(L, 0, 1)] && !L.solid[at(L, 2, 1)]);
});
test('parse: * and + mark crates and the player on docks; - and _ are floor', function () {
  var L = E.parseLevel('#####|#+*-#|#_$.#|#####');
  assert.strictEqual(L.goals.length, 3);
  assert.ok(L.goal[L.player]);
  assert.strictEqual(L.crates.length, 2);
  assert.ok(L.inside[at(L, 3, 1)] && L.inside[at(L, 1, 2)]);
});
test('parse: newlines, | rows, run-length digits, padding and trimming agree', function () {
  var a = E.parseLevel('\n\n   #####\n   #@$.#\n   #####\n\n');
  var b = E.parseLevel('5#|#@$.#|5#');
  var c = E.parseLevel(['#####', '#@$.#  ', '#####']);
  assert.strictEqual(E.levelText(a), '#####\n#@$.#\n#####');
  assert.strictEqual(E.levelText(b), E.levelText(a));
  assert.strictEqual(E.levelText(c), E.levelText(a));
  assert.strictEqual(E.levelText(E.parseLevel('2#3 #|#@$.4 #|7#')), '##   #\n#@$.    #\n#######'.replace('    #', '    #'));
});
test('parse: errors for empty, unknown characters and huge levels', function () {
  assert.ok(E.parseLevel('').err);
  assert.ok(E.parseLevel('   \n  ').err);
  assert.ok(/Unknown/.test(E.parseLevel('#####|#@$Q#|#####').err));
  var big = []; for (var i = 0; i < 45; i++) big.push('#'.repeat(10));
  assert.ok(/Too big/.test(E.parseLevel(big).err));
});
test('parse: an open edge is detected, a closed room is not', function () {
  assert.ok(E.parseLevel(['#####', '#@$. ', '#####']).open);
  assert.ok(E.parseLevel(['#####', '@ $.#', '#####']).open);
  assert.ok(!E.parseLevel(['#####', '#@$.#', '#####']).open);
});
test('level text round-trips (parse → text → parse)', function () {
  ['#######|#.@ # #|#$* $ #|#   $ #|# ..  #|#  *  #|#######', '  ####|###  ####|#     $ #|# #  #$ #|# . .#@ #|#########'].forEach(function (src) {
    var L = E.parseLevel(src), t = E.levelText(L), L2 = E.parseLevel(t);
    assert.strictEqual(E.levelText(L2), t);
    assert.deepStrictEqual(L2.crates, L.crates);
    assert.deepStrictEqual(L2.goals, L.goals);
    assert.strictEqual(L2.player, L.player);
    assert.strictEqual(E.levelText(L, null, null, '|'), t.split('\n').join('|'));
  });
});

// ---------------------------------------------------------------- moves and pushes
test('walking: floor yes, wall no; counters', function () {
  var G = gameFrom(['######', '#@ $.#', '# #  #', '######']);
  assert.strictEqual(E.canStep(G, 0), 0);          // wall above
  assert.strictEqual(E.canStep(G, 3), 0);          // wall left
  assert.strictEqual(E.canStep(G, 2), 1);          // floor below
  assert.strictEqual(E.doStep(G, 0), null);
  assert.strictEqual(G.moves, 0);
  var r = E.doStep(G, 1);
  assert.ok(r && !r.push);
  assert.strictEqual(G.moves, 1); assert.strictEqual(G.pushes, 0);
});
test('pushing: one crate at a time, never into a wall or another crate', function () {
  var G = gameFrom(['########', '#@$$ . #', '#  .   #', '########']);
  assert.strictEqual(E.canStep(G, 1), 0);          // two crates in a row
  G = gameFrom(['######', '#@$#.#', '# $  #', '######']);
  assert.strictEqual(E.canStep(G, 1), 0);          // crate against a wall
  G = gameFrom(['#######', '#@$ . #', '#######']);
  assert.strictEqual(E.canStep(G, 1), 2);
  var r = E.doStep(G, 1);
  assert.ok(r.push);
  assert.strictEqual(r.crate, at(G.L, 2, 1)); assert.strictEqual(r.crateTo, at(G.L, 3, 1));
  assert.strictEqual(G.player, at(G.L, 2, 1));
  assert.strictEqual(G.pushes, 1); assert.strictEqual(G.moves, 1);
  assert.ok(G.box[at(G.L, 3, 1)] && !G.box[at(G.L, 2, 1)]);
});
test('you can push but not pull', function () {
  var G = gameFrom(['#######', '# @$. #', '#######']);
  play(G, 'l');
  assert.ok(G.box[at(G.L, 3, 1)], 'crate stays when you walk away');
  assert.strictEqual(G.pushes, 0);
});
test('docks: onGoal counts crates on docks, pushing off a dock lowers it', function () {
  var G = gameFrom(['########', '#@*  . #', '########']);
  assert.strictEqual(G.onGoal, 1);
  play(G, 'R');
  assert.strictEqual(G.onGoal, 0);
  assert.ok(!E.isWon(G));
  play(G, 'RR');
  assert.strictEqual(G.onGoal, 1);
  assert.ok(E.isWon(G));
});
test('win detection: only when every crate is on a dock', function () {
  var G = gameFrom(['#######', '#@$ .$.', '#######'].map(function (r, i) { return i === 1 ? '#@$ .$.#' : r + '#'; }));
  assert.ok(!E.isWon(G));
  play(G, 'RR');
  assert.ok(!E.isWon(G), 'one of two docked');
  G = gameFrom(['#######', '#@$.  #', '#  $. #', '#######']);
  play(G, 'R');
  assert.ok(!E.isWon(G));
  play(G, 'dR');
  assert.ok(E.isWon(G));
});
test('undo and redo restore positions, crates and counters', function () {
  var G = gameFrom(['#######', '#@$ . #', '#     #', '#######']);
  var snap = function () { return [G.player, E.crateList(G).join(','), G.moves, G.pushes, G.onGoal].join('|'); };
  var s0 = snap();
  play(G, 'RR');
  var s2 = snap();
  assert.strictEqual(G.onGoal, 1);
  var u = E.undo(G);
  assert.ok(u.push && u.undo);
  assert.strictEqual(G.onGoal, 0);
  E.undo(G);
  assert.strictEqual(snap(), s0);
  assert.strictEqual(E.undo(G), null, 'nothing left to undo');
  E.redo(G); E.redo(G);
  assert.strictEqual(snap(), s2);
  assert.strictEqual(E.redo(G), null, 'nothing left to redo');
  E.undo(G);
  E.doStep(G, 2);                                     // a new move drops the redo list
  assert.strictEqual(E.redo(G), null);
  assert.strictEqual(E.lurd(G), 'Rd');
});
test('unlimited undo: a long random walk undoes back to the start', function () {
  var G = gameFrom(['#########', '#  . .  #', '# $  $  #', '#   @   #', '#  $  . #', '#########']), R = rng(5), start = E.levelText(G.L, E.crateList(G), G.player);
  for (var i = 0; i < 500; i++) E.doStep(G, Math.floor(R() * 4));
  var mid = E.levelText(G.L, E.crateList(G), G.player), n = G.hist.length;
  while (E.undo(G)) {}
  assert.strictEqual(E.levelText(G.L, E.crateList(G), G.player), start);
  assert.strictEqual(G.moves, 0); assert.strictEqual(G.pushes, 0);
  for (i = 0; i < n; i++) E.redo(G);
  assert.strictEqual(E.levelText(G.L, E.crateList(G), G.player), mid);
});
test('restart resets the level', function () {
  var G = gameFrom(['#######', '#@$ . #', '#######']);
  play(G, 'RR');
  E.restart(G);
  assert.strictEqual(G.moves, 0); assert.strictEqual(G.hist.length, 0); assert.strictEqual(G.fut.length, 0);
  assert.strictEqual(G.player, G.L.player);
  assert.deepStrictEqual(E.crateList(G), G.L.crates);
});
test('moves text (LURD): lower case walks, upper case pushes; replay is strict', function () {
  var G = gameFrom(['#######', '#@$ . #', '#     #', '#######']);
  play(G, 'RRdl');
  assert.strictEqual(E.lurd(G), 'RRdl');
  var H = E.newGame(G.L);
  assert.strictEqual(E.replay(H, 'rR'), 0, 'r would push');
  assert.strictEqual(E.replay(H, 'D'), 0, 'D would only walk');
  assert.strictEqual(E.replay(H, 'Rx'), 1, 'stops at junk');
  assert.strictEqual(E.dirOf('u'), 0); assert.strictEqual(E.dirOf('L'), 3); assert.strictEqual(E.dirOf('?'), -1);
});
test('walk paths are shortest and avoid crates', function () {
  var L = E.parseLevel(['#######', '#@  # #', '# $$  #', '#     #', '#######']);
  var box = boxOf(L, L.crates), to = at(L, 5, 1), path = E.walkPath(L, box, L.player, to), dist = E.reach(L, box, L.player);
  assert.ok(path);
  assert.strictEqual(path.length, dist[to]);
  var G = E.newGame(L), s = '';
  path.forEach(function (d) { s += E.DIR_CH.charAt(d); });
  play(G, s);
  assert.strictEqual(G.player, to);
  assert.strictEqual(G.pushes, 0);
  assert.strictEqual(E.walkPath(L, box, L.player, at(L, 2, 2)), null, 'onto a crate');
  assert.strictEqual(E.walkPath(L, box, L.player, at(L, 4, 1)), null, 'onto a wall');
  assert.deepStrictEqual(E.walkPath(L, box, L.player, L.player), []);
  var closed = E.parseLevel(['#######', '#@ #  #', '#  #. #', '# $#  #', '#######']);
  assert.strictEqual(E.walkPath(closed, boxOf(closed, closed.crates), closed.player, at(closed, 5, 1)), null, 'walled off');
});

// ---------------------------------------------------------------- deadlocks
test('dead squares: corners and walls with no dock are dead, dock walls are live', function () {
  var L = E.analyze(E.parseLevel(['########', '#      #', '# $    #', '#    . #', '#@     #', '########']));
  assert.ok(L.dead[at(L, 1, 1)], 'corner');
  assert.ok(L.dead[at(L, 3, 1)], 'top wall, no dock on it');
  assert.ok(L.dead[at(L, 1, 3)], 'left wall');
  assert.ok(!L.dead[at(L, 3, 2)], 'open floor');
  assert.ok(!L.dead[at(L, 5, 3)], 'the dock');
  var L2 = E.analyze(E.parseLevel(['#######', '#.    #', '#  $  #', '#@    #', '#######']));
  assert.ok(!L2.dead[at(L2, 4, 1)], 'a wall with a dock in its row is live');
  assert.ok(L2.dead[at(L2, 5, 1)], 'but its corner is not');
  assert.strictEqual(L.dist[at(L, 5, 3)], 0);
  assert.ok(L.dist[at(L, 3, 2)] > 0 && L.dist[at(L, 3, 2)] < 1e9);
});
test('freeze deadlocks: 2×2 blocks, crate pairs on a wall, crates on docks', function () {
  var L = E.parseLevel(['########', '#      #', '# $$   #', '# $$ ..#', '#@  ..#', '########'].map(function (r) { return r.length < 8 ? r + '#' : r; }));
  var box = boxOf(L, L.crates);
  assert.ok(E.freezeDeadlock(L, box, at(L, 2, 2)), 'a 2×2 block of crates is frozen');
  L = E.parseLevel(['########', '#  $$  #', '#   .. #', '#@     #', '########']);
  box = boxOf(L, L.crates);
  assert.ok(E.freezeDeadlock(L, box, at(L, 3, 1)), 'two crates side by side on a wall');
  L = E.parseLevel(['########', '#  **  #', '#      #', '#@     #', '########']);
  box = boxOf(L, L.crates);
  assert.ok(!E.freezeDeadlock(L, box, at(L, 3, 1)), 'frozen but both on docks: fine');
  L = E.parseLevel(['########', '#  *$  #', '#    . #', '#@     #', '########']);
  box = boxOf(L, L.crates);
  assert.ok(E.freezeDeadlock(L, box, at(L, 3, 1)), 'a docked crate freezes its neighbor off a dock');
  L = E.parseLevel(['########', '#      #', '#  $$  #', '#  ..  #', '#@     #', '########']);
  box = boxOf(L, L.crates);
  assert.ok(!E.freezeDeadlock(L, box, at(L, 3, 2)), 'two crates side by side in the open can still move');
  assert.deepStrictEqual(E.deadlocks(L, box, L.crates), []);
});
test('deadlocks(): lists stuck crates for the UI', function () {
  var G = gameFrom(['########', '#      #', '# $ #. #', '#      #', '#  @   #', '########']);
  assert.deepStrictEqual(E.deadlocks(G.L, G.box, E.crateList(G)), []);
  play(G, 'luU');                                         // shove it against the top wall
  assert.deepStrictEqual(E.deadlocks(G.L, G.box, E.crateList(G)), [at(G.L, 2, 1)]);
  E.undo(G);
  assert.deepStrictEqual(E.deadlocks(G.L, G.box, E.crateList(G)), []);
});

// ---------------------------------------------------------------- solver
test('solver: small known cases', function () {
  var r = E.solve(E.parseLevel('#######|#@ $ .#|#######'), null, null, { exact: true });
  assert.strictEqual(r.state, 'solved');
  assert.strictEqual(r.result.pushes.length, 2);
  assert.strictEqual(r.result.lurd, 'rRR');
  r = E.solve(E.parseLevel(['#######', '#.    #', '#  $  #', '#@    #', '#######']), null, null, { exact: true });
  assert.strictEqual(r.result.pushes.length, 3);
  assert.strictEqual(r.result.moves, 7);
  // corridor: the first crate has to go all the way in
  r = E.solve(E.parseLevel(['#########', '#..   $ #', '##### $ #', '    #  @#', '    #####']), null, null, { exact: true });
  assert.strictEqual(r.result.pushes.length, 10);
  var G = gameFrom(['#########', '#..   $ #', '##### $ #', '    #  @#', '    #####']);
  play(G, r.result.lurd);
  assert.ok(E.isWon(G));
});
test('solver: unsolvable positions come back as none', function () {
  assert.strictEqual(E.solve(E.parseLevel(['######', '#$  .#', '#  @ #', '######'])).state, 'none', 'crate in a corner');
  assert.strictEqual(E.solve(E.parseLevel(['#######', '#@ $$ #', '#  ## #', '#.  . #', '#######'])).state, 'none', 'two crates frozen on a wall');
  assert.strictEqual(E.solve(E.parseLevel(['  #####', '###  .#', '#@ $$ #', '#  #. #', '#######'])).state, 'none');
  assert.strictEqual(E.solve(E.parseLevel(['#####', '#@$.#', '#####']), [], null).state, 'none', 'no crates');
});
test('solver: time-sliced runs reach the same answer as one long run', function () {
  var L = E.parseLevel(PACK.levels[36].map), one = E.solve(L, null, null, { exact: true });
  var S = new E.Solver(L, L.crates, L.player, { exact: true }), slices = 0;
  while (S.run(7) === 'running') slices++;
  assert.ok(slices > 3);
  assert.strictEqual(S.state, 'solved');
  assert.strictEqual(S.result.lurd, one.result.lurd);
});
test('solver: node limit gives up with limit', function () {
  var L = E.parseLevel(PACK.levels[59].map), S = new E.Solver(L, L.crates, L.player, { maxNodes: 50 });
  S.run();
  assert.strictEqual(S.state, 'limit');
});
test('solver: matches a plain exhaustive search on 150 random rooms', function () {
  var R = rng(2024), tried = 0, solvable = 0;
  while (tried < 150) {
    var rows = randomRoom(R, 5 + Math.floor(R() * 3), 5 + Math.floor(R() * 2), R() < 0.6 ? 2 : 3);
    if (!rows) continue;
    var L = E.parseLevel(rows);
    if (L.err || L.open) continue;
    var ok = true;
    for (var i = 0; i < L.crates.length; i++) if (!L.inside[L.crates[i]] || !L.inside[L.goals[i]]) ok = false;
    if (!ok) continue;
    tried++;
    var bf = bruteForce(L), ex = E.solve(L, null, null, { exact: true }), nm = E.solve(L);
    if (!bf) {
      assert.strictEqual(ex.state, 'none', 'exact found a solution the brute force did not: ' + rows.join('|'));
      assert.strictEqual(nm.state, 'none', rows.join('|'));
      continue;
    }
    solvable++;
    assert.strictEqual(ex.state, 'solved', 'pruning lost a solution: ' + rows.join('|'));
    assert.strictEqual(ex.result.pushes.length, bf.pushes, 'pushes ' + rows.join('|'));
    assert.strictEqual(ex.result.moves, bf.moves, 'moves ' + rows.join('|'));
    assert.strictEqual(nm.result.pushes.length, bf.pushes, 'plain mode pushes ' + rows.join('|'));
    var G = E.newGame(L);
    play(G, nm.result.lurd);
    assert.ok(E.isWon(G));
  }
  assert.ok(tried === 150);
});
test('solver: matches a plain exhaustive search on 120 solvable pulled rooms', function () {
  var R = rng(77), tried = 0, multi = 0;
  while (tried < 120) {
    var text = pulledRoom(R, 6 + Math.floor(R() * 3), 5 + Math.floor(R() * 3), R() < 0.5 ? 2 : 3, 60 + Math.floor(R() * 80));
    if (!text) continue;
    var L = E.parseLevel(text);
    if (E.isWon(E.newGame(L))) continue;
    tried++;
    var bf = bruteForce(L), ex = E.solve(L, null, null, { exact: true }), nm = E.solve(L);
    assert.ok(bf, 'pulled rooms are solvable: ' + text);
    assert.strictEqual(ex.state, 'solved', 'pruning lost a solution: ' + text);
    assert.deepStrictEqual([ex.result.pushes.length, ex.result.moves], [bf.pushes, bf.moves], text);
    assert.strictEqual(nm.result.pushes.length, bf.pushes, text);
    if (bf.pushes >= 3) multi++;
  }
  assert.ok(multi > 25, 'enough rooms needing 3+ pushes (' + multi + ')');
});
test('pushing a chosen crate to a chosen square (tap a crate, then a square)', function () {
  var L = E.parseLevel(['########', '#@     #', '# $  # #', '#    . #', '########']), box = boxOf(L, L.crates);
  var crate = at(L, 2, 2), dest = at(L, 5, 3);
  var plan = E.cratePlan(L, box, L.player, crate, dest);
  assert.ok(plan);
  var G = E.newGame(L);
  play(G, plan);
  assert.ok(G.box[dest]);
  assert.ok(E.isWon(G));
  var map = E.cratePlan(L, box, L.player, crate, -1);
  assert.ok(map[dest] && map[at(L, 3, 2)]);
  assert.ok(!map[crate], 'not its own square');
  assert.ok(!map[at(L, 5, 2)], 'not a wall');
  assert.strictEqual(E.cratePlan(L, box, L.player, crate, at(L, 6, 2)), null, 'behind a wall, no way to push it there');
  assert.ok(!map[at(L, 6, 2)]);
  // other crates stay put and block
  var L2 = E.parseLevel(['#######', '#@$$ .#', '#   . #', '#######']), b2 = boxOf(L2, L2.crates);
  assert.strictEqual(E.cratePlan(L2, b2, L2.player, at(L2, 2, 1), at(L2, 4, 1)), null);
});

// ---------------------------------------------------------------- the shipped levels
var FAST = !!process.env.FAST;
test('levels: 60 in five chapters of twelve, unique ids and names', function () {
  assert.strictEqual(PACK.chapters.length, 5);
  assert.strictEqual(PACK.levels.length, 60);
  var ids = {}, names = {};
  PACK.chapters.forEach(function (ch) {
    var n = PACK.levels.filter(function (l) { return l.id.charAt(0) === ch.id; }).length;
    assert.strictEqual(n, 12, ch.name);
    assert.ok(ch.name && ch.blurb);
  });
  PACK.levels.forEach(function (l) {
    assert.ok(!ids[l.id], 'duplicate id ' + l.id); ids[l.id] = 1;
    assert.ok(!names[l.name], 'duplicate name ' + l.name); names[l.name] = 1;
    assert.ok(/^[a-e]\d{1,2}$/.test(l.id));
    assert.ok(Array.isArray(l.par) && l.par.length === 2 && l.par[0] > 0 && l.par[1] >= l.par[0]);
    if (l.tip) assert.ok(!/'/.test(l.tip), 'curly apostrophes in tips: ' + l.id);
  });
});
test('levels: each one is valid, fits a phone, and its text round-trips', function () {
  PACK.levels.forEach(function (l) {
    var v = E.validate(l.map);
    assert.ok(v.ok, l.id + ': ' + v.errors.join(' '));
    var L = v.L;
    assert.ok(L.w <= 11 && L.h <= 11, l.id + ' is ' + L.w + '×' + L.h);
    assert.strictEqual(E.levelText(L, null, null, '|'), l.map, l.id + ' is stored in normal form');
    var code = E.encodeCode(l.map, l.name), back = E.decodeCode(code);
    assert.strictEqual(back.text.split('\n').join('|'), l.map);
    assert.strictEqual(back.name, l.name);
  });
});
test('levels: the difficulty climbs (more crates, more pushes chapter by chapter)', function () {
  var avg = [];
  PACK.chapters.forEach(function (ch) {
    var lv = PACK.levels.filter(function (l) { return l.id.charAt(0) === ch.id; }), p = 0, k = 0;
    lv.forEach(function (l) { p += l.par[0]; k += E.parseLevel(l.map).crates.length; });
    avg.push([p / lv.length, k / lv.length]);
  });
  for (var i = 1; i < avg.length; i++) {
    assert.ok(avg[i][0] > avg[i - 1][0], 'pushes climb at chapter ' + (i + 1));
    assert.ok(avg[i][1] >= avg[i - 1][1], 'crates climb at chapter ' + (i + 1));
  }
  assert.strictEqual(E.parseLevel(PACK.levels[0].map).crates.length, 1, 'starts with a single crate');
});
var parTimes = [];
test('levels: every one is solvable and par is exact (fewest pushes, then fewest moves)', function () {
  PACK.levels.forEach(function (l) {
    var L = E.parseLevel(l.map), t0 = Date.now();
    var quick = E.solve(L, null, null, { maxNodes: 3000000 });
    assert.strictEqual(quick.state, 'solved', l.id + ' ' + quick.state);
    assert.strictEqual(quick.result.pushes.length, l.par[0], l.id + ': fewest pushes');
    var G = E.newGame(L);
    play(G, quick.result.lurd);
    assert.ok(E.isWon(G), l.id + ' solution wins');
    if (FAST && quick.expanded > 3000) { parTimes.push([l.id, Date.now() - t0]); return; }
    var ex = E.solve(L, null, null, { exact: true, maxNodes: 3000000 });
    assert.strictEqual(ex.state, 'solved', l.id);
    assert.deepStrictEqual([ex.result.pushes.length, ex.result.moves], l.par, l.id + ': par');
    G = E.newGame(L);
    play(G, ex.result.lurd);
    assert.ok(E.isWon(G));
    assert.strictEqual(G.pushes, l.par[0]); assert.strictEqual(G.moves, l.par[1]);
    assert.strictEqual(E.stars(l.par, G.pushes, G.moves), 3, 'three stars are possible at once');
    parTimes.push([l.id, Date.now() - t0]);
  });
});
test('levels: no start has a crate already stuck, and none starts solved', function () {
  PACK.levels.forEach(function (l) {
    var G = E.newGame(E.parseLevel(l.map));
    assert.ok(!E.isWon(G), l.id);
    assert.deepStrictEqual(E.deadlocks(G.L, G.box, E.crateList(G)), [], l.id);
  });
});

// ---------------------------------------------------------------- editor validation
test('editor validation: the usual mistakes', function () {
  function errs(rows) { return E.validate(rows).errors.join(' '); }
  assert.ok(E.validate(['#####', '#@$.#', '#####']).ok);
  assert.ok(/player/.test(errs(['#####', '# $.#', '#####'])));
  assert.ok(/one player/.test(errs(['######', '#@$.@#', '######'])));
  assert.ok(/at least one crate/.test(errs(['#####', '#@ .#', '#####'])));
  assert.ok(/at least one dock/.test(errs(['#####', '#@$ #', '#####'])));
  assert.ok(/counts must match/.test(errs(['######', '#@$$.#', '######'])));
  assert.ok(/edge/.test(errs(['#####', '#@$. ', '#####'])));
  assert.ok(/walled off/.test(errs(['#######', '#@$.#$#', '#   #.#', '#######'])));
  assert.ok(/already/.test(errs(['#####', '#@*.#', '#####'].map(function (r, i) { return i === 1 ? '#@* #' : r; }))));
  assert.ok(/never reach/.test(errs(['######', '#$  .#', '#  @ #', '######'])));
  assert.ok(/Unknown/.test(errs(['#####', '#@$?#', '#####'])));
  var v = E.validate(['######', '#@$ .#', '#  $.#', '######']);
  assert.ok(v.ok); assert.strictEqual(v.crates, 2); assert.strictEqual(v.docks, 2);
});

// ---------------------------------------------------------------- share codes
test('share codes round-trip levels and names', function () {
  var src = ['  #####', '###   #', '#.@$  #', '### $.#', '#.##$ #', '# # . ##', '#$ *$$.#', '#   .  #', '########'];
  var code = E.encodeCode(src, 'Loading Bay ✦ No. 2');
  assert.ok(/^CP1:[A-Za-z0-9_-]+$/.test(code), code);
  var back = E.decodeCode(code);
  assert.strictEqual(back.name, 'Loading Bay ✦ No. 2');
  assert.strictEqual(back.text, E.levelText(E.parseLevel(src)));
  assert.ok(code.length < 80, 'compact: ' + code.length);
  // whitespace, line breaks and surrounding text are fine
  var spaced = 'Try this: ' + code.slice(0, 20) + '\n  ' + code.slice(20) + '  thanks!';
  assert.strictEqual(E.decodeCode(spaced).text, back.text);
  // no name
  assert.strictEqual(E.decodeCode(E.encodeCode('#####|#@$.#|#####', '')).name, '');
  // names are cleaned and kept short
  var long = E.decodeCode(E.encodeCode('#####|#@$.#|#####', '  a\tb\n' + 'x'.repeat(200)));
  assert.ok(long.name.indexOf('a b') === 0 && long.name.length <= 48);
});
test('share codes: damaged or foreign codes are refused', function () {
  var code = E.encodeCode('#######|#@$ . #|#######', 'Short');
  var i = 10, ch = code.charAt(i), bad = code.slice(0, i) + (ch === 'A' ? 'B' : 'A') + code.slice(i + 1);
  assert.ok(E.decodeCode(bad).err);
  assert.ok(E.decodeCode(code.slice(0, code.length - 3)).err, 'cut short');
  assert.ok(E.decodeCode('CP1:').err);
  assert.ok(E.decodeCode('hello there').err);
  assert.ok(E.decodeCode('CP1:!!!!').err);
  assert.strictEqual(E.encodeCode('#####|#@Q.#|#####', 'x'), null);
});
test('import also takes a level drawn as text', function () {
  var r = E.decodeCode('#####\n#@$.#\n#####');
  assert.strictEqual(r.text, '#####\n#@$.#\n#####');
  assert.strictEqual(r.name, '');
});

// ---------------------------------------------------------------- stars, progress, merge
test('stars: solve, par pushes, par moves', function () {
  assert.strictEqual(E.stars([10, 30], 10, 30), 3);
  assert.strictEqual(E.stars([10, 30], 9, 30), 3);
  assert.strictEqual(E.stars([10, 30], 10, 31), 2);
  assert.strictEqual(E.stars([10, 30], 11, 29), 2);
  assert.strictEqual(E.stars([10, 30], 11, 31), 1);
  assert.strictEqual(E.stars(null, 50, 50), 1);
});
test('recordWin keeps the best of each figure', function () {
  var d = E.normalizeData(null);
  var r = E.recordWin(d, 'a1', [3, 4], 4, 9, 1000);
  assert.ok(r.first && r.improved); assert.strictEqual(r.stars, 1);
  r = E.recordWin(d, 'a1', [3, 4], 3, 12, 2000);
  assert.ok(r.improved && !r.first);
  assert.deepStrictEqual(d.best.a1, { s: 2, p: 3, m: 9, t: 1000 });
  r = E.recordWin(d, 'a1', [3, 4], 5, 20, 3000);
  assert.ok(!r.improved);
  r = E.recordWin(d, 'a1', [3, 4], 3, 4, 4000);
  assert.deepStrictEqual(d.best.a1, { s: 3, p: 3, m: 4, t: 1000 });
});
test('normalizeData drops junk', function () {
  var d = E.normalizeData({
    best: { a1: { s: 3, p: 3, m: 4, t: 5 }, 'bad key!': { s: 1, p: 1, m: 1 }, a2: { s: 9, p: 1, m: 1 }, a3: 'x', a4: { s: 2, p: -1, m: 3 } },
    custom: [{ id: 'c1', name: ' Mine ', map: '#####|#@$.#|#####', u: 10, par: [1, 1] }, { id: 'c1', name: 'dup', map: 'x', u: 11 }, { id: 'bad id', map: '' }, { id: 'c2', map: 5 }, null],
    gone: { c9: 12, 'no!': 3 }
  });
  assert.deepStrictEqual(Object.keys(d.best), ['a1']);
  assert.strictEqual(d.custom.length, 1);
  assert.strictEqual(d.custom[0].name, 'Mine');
  assert.deepStrictEqual(d.custom[0].par, [1, 1]);
  assert.deepStrictEqual(d.gone, { c9: 12 });
  assert.deepStrictEqual(E.normalizeData('nope'), { v: 1, best: {}, custom: [], gone: {} });
});
test('mergeData: best results win per level, any order, idempotent', function () {
  var a = { best: { a1: { s: 2, p: 3, m: 9, t: 100 }, a2: { s: 1, p: 9, m: 40, t: 200 } } };
  var b = { best: { a1: { s: 3, p: 4, m: 4, t: 50 }, b1: { s: 1, p: 12, m: 30, t: 300 } } };
  var m = E.mergeData(a, b);
  assert.deepStrictEqual(m.best.a1, { s: 3, p: 3, m: 4, t: 50 });
  assert.ok(m.best.a2 && m.best.b1);
  assert.ok(E.sameData(m, E.mergeData(b, a)), 'commutative');
  assert.ok(E.sameData(m, E.mergeData(m, m)), 'idempotent');
  assert.ok(E.sameData(m, E.mergeData(m, a)), 'absorbs an older copy');
  assert.ok(E.sameData(E.mergeData(null, a), E.mergeData(a, undefined)));
});
test('mergeData: custom levels — newest edit wins, deletions stick, newer edits beat older deletions', function () {
  var now = Math.floor(Date.now() / 1000);
  var a = { custom: [{ id: 'k1', name: 'Old', map: '#####|#@$.#|#####', u: now - 100 }, { id: 'k2', name: 'Two', map: '#####|#@$.#|#####', u: now - 90 }] };
  var b = { custom: [{ id: 'k1', name: 'New', map: '######|#@$ .#|######', u: now - 50 }], gone: { k2: now - 80 } };
  var m = E.mergeData(a, b);
  assert.strictEqual(m.custom.length, 1);
  assert.strictEqual(m.custom[0].name, 'New');
  assert.ok(m.gone.k2);
  assert.ok(E.sameData(m, E.mergeData(b, a)));
  var c = { custom: [{ id: 'k2', name: 'Two again', map: '#####|#@$.#|#####', u: now - 10 }] };
  var m2 = E.mergeData(m, c);
  assert.ok(m2.custom.some(function (x) { return x.id === 'k2' && x.name === 'Two again'; }), 'edited after the delete: it comes back');
  var old = E.mergeData({ gone: { z: 5 } }, {});
  assert.ok(!old.gone.z, 'ancient tombstones expire');
});

if (process.env.VERBOSE) console.log('slowest par proofs: ' + parTimes.sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5).map(function (x) { return x[0] + ' ' + x[1] + 'ms'; }).join(', '));
console.log('crates: ' + (failed ? failed + ' FAILED, ' : 'ok — ') + passed + ' tests, ' + checks + ' checks');
if (failed) process.exitCode = 1;
