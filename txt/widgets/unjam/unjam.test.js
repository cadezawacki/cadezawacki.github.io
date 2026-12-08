/* Unjam engine tests — run with: node txt/widgets/unjam/unjam.test.js
 * Covers move generation, the breadth-first solver (against hand-solved lots
 * and an independent brute force), the state-graph analysis, generator
 * determinism and grading, the daily seed, the level code, stars, the
 * progress merge and the shipped packs (every level solved at its par, no
 * duplicates or near-duplicates). */
'use strict';
var fs = require('fs'), path = require('path');
var U = require('./unjam.js');

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function deq(a, b, msg) { eq(JSON.stringify(a), JSON.stringify(b), msg); }

// Lots drawn as text: '@' the hero, letters other vehicles (shape from the
// letters), '#' a block, '.' empty.
function lot(rows) {
  var n = rows.length, P = { n: n, walls: [], cars: [] }, seen = {}, r, c;
  for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
    var ch = rows[r].charAt(c);
    if (ch === '#') P.walls.push(r * n + c);
    else if (ch !== '.' && !seen[ch]) {
      seen[ch] = 1;
      var h = rows[r].charAt(c + 1) === ch ? 1 : 0, len = 1;
      while (h ? rows[r].charAt(c + len) === ch : (rows[r + len] || '').charAt(c) === ch) len++;
      var car = { h: h, len: len, r: r, c: c };
      if (ch === '@') P.cars.unshift(car); else P.cars.push(car);
    }
  }
  return P;
}

// ---------- shapes and moves ----------
(function () {
  eq(U.exitRow(6), 2, 'exit row 6×6');
  eq(U.exitRow(7), 3, 'exit row 7×7');
  eq(U.exitRow(8), 3, 'exit row 8×8');
  var P = lot([
    '..A...',
    '..A...',
    '@@A...',
    '......',
    'BBB...',
    '.....#'
  ]);
  eq(U.checkPuzzle(P), '', 'well-formed lot');
  var L = U.compile(P), mv = U.moves(L, L.start), list = [];
  for (var i = 0; i < mv.length; i += 2) list.push(mv[i] + ':' + mv[i + 1]);
  list.sort();
  // hero blocked both ways; A (vertical, rows 0-2) can go down to 1; B (row 4) right to 1,2,3
  deq(list, ['1:1', '2:1', '2:2', '2:3'], 'move list');
  deq(U.slideRange(L, L.start, 2, U.fillGrid(L, L.start, new Uint8Array(L.N))), [0, 3], 'slide range');
  ok(U.canMove(L, L.start, 1, 1), 'A can slide down one');
  ok(!U.canMove(L, L.start, 1, 2), 'A cannot pass B');
  ok(!U.canMove(L, L.start, 0, 1), 'hero blocked by A');
  ok(!U.canMove(L, L.start, 0, 0), 'no-op is not a move');
  ok(!U.isGoal(L, L.start), 'not at the exit');
  // blocks stop vehicles
  var Q = lot(['......', '......', '@@..#.', '......', '......', '......']), LQ = U.compile(Q);
  eq(U.solve(LQ, LQ.start).status, 'unsolvable', 'a block on the exit row past the hero: no way out');
  // malformed lots
  ok(U.checkPuzzle({ n: 6, walls: [], cars: [{ h: 0, len: 2, r: 2, c: 0 }] }) !== '', 'hero must be across');
  ok(U.checkPuzzle({ n: 6, walls: [], cars: [{ h: 1, len: 2, r: 1, c: 0 }] }) !== '', 'hero must be on the exit row');
  ok(U.checkPuzzle({ n: 6, walls: [12], cars: [{ h: 1, len: 2, r: 2, c: 0 }] }) !== '', 'overlap with a block');
  ok(U.checkPuzzle({ n: 6, walls: [], cars: [{ h: 1, len: 2, r: 2, c: 0 }, { h: 1, len: 3, r: 0, c: 4 }] }) !== '', 'sticking out');
  ok(U.checkPuzzle({ n: 9, walls: [], cars: [{ h: 1, len: 2, r: 4, c: 0 }] }) !== '', 'too big');
})();

// ---------- the solver on hand-solved lots ----------
(function () {
  function dist(rows) { return U.solvePuzzle(lot(rows)).dist; }
  eq(dist(['......', '......', '@@....', '......', '......', '......']), 1, 'empty lot: one slide out');
  eq(dist(['......', '......', '....@@', '......', '......', '......']), 0, 'already out');
  eq(dist(['......', '......', '@@.A..', '...A..', '......', '......']), 2, 'one car in the way');
  eq(dist(['.....A', '.....A', '@@...A', '......', '......', '......']), 2, 'a truck slides all the way down in one move');
  eq(dist(['......', '.CC...', '@@A...', '..A...', '..B...', '..B...']), 3, 'a chain: C, then A, then out');
  eq(dist(['A.....', 'A.B...', '@@B.C.', '....C.', '..DDD.', '......']), 3, 'two blockers, one shuffle each');
  // a block forces the long way round
  eq(dist(['..#...', '..A...', '@@A...', '.BB...', '......', '......']), 3, 'block above: B aside, A down, out');
  eq(U.solvePuzzle(lot(['..#...', '..A...', '@@A...', '..B...', '..B...', '......'])).status, 'unsolvable', 'boxed in: no way out');
  // the path is real: replay it move by move
  var P = lot(['..#...', '..A...', '@@A...', '.BB...', '......', '......']), L = U.compile(P), r = U.solve(L, L.start), pos = new Uint8Array(L.start);
  r.path.forEach(function (m, i) { ok(U.canMove(L, pos, m[0], m[1]), 'path move ' + i + ' is legal'); pos[m[0]] = m[1]; });
  ok(U.isGoal(L, pos), 'path ends at the exit');
  eq(r.path[r.path.length - 1][0], 0, 'the last move is the hero');
  // time-sliced runs agree with one run
  var s = new U.Solver(L, L.start), st, guard = 0;
  while ((st = s.run(1)) === 'running' && guard++ < 1000) {}
  eq(st, 'solved', 'sliced solver finishes');
  eq(s.dist, 3, 'sliced solver distance');
  // node limit
  eq(U.solve(L, L.start, { limit: 1 }).status, 'limit', 'node limit reported');
})();

// ---------- an independent brute force agrees on random lots ----------
(function () {
  function brute(P) {             // plain BFS over JSON states with a grid rebuilt from scratch
    var n = P.n, start = P.cars.map(function (c) { return [c.r, c.c]; });
    function grid(st) {
      var g = [], i, j;
      for (i = 0; i < n * n; i++) g.push(0);
      P.walls.forEach(function (w) { g[w] = 1; });
      st.forEach(function (rc, k) { for (j = 0; j < P.cars[k].len; j++) g[P.cars[k].h ? rc[0] * n + rc[1] + j : (rc[0] + j) * n + rc[1]] = 1; });
      return g;
    }
    var seen = {}, q = [[start, 0]];
    seen[JSON.stringify(start)] = 1;
    for (var qi = 0; qi < q.length; qi++) {
      var st = q[qi][0], d = q[qi][1];
      if (st[0][1] === n - 2) return d;
      var g = grid(st);
      for (var k = 0; k < st.length; k++) {
        var c = P.cars[k];
        [-1, 1].forEach(function (s) {
          for (var step = 1; step < n; step++) {
            var nr = st[k][0] + (c.h ? 0 : s * step), nc = st[k][1] + (c.h ? s * step : 0);
            var lead = s < 0 ? (c.h ? nr * n + nc : nr * n + nc) : (c.h ? nr * n + nc + c.len - 1 : (nr + c.len - 1) * n + nc);
            if (nr < 0 || nc < 0 || (c.h ? nc + c.len > n : nr + c.len > n) || g[lead]) break;
            var ns = st.slice(); ns[k] = [nr, nc];
            var key = JSON.stringify(ns);
            if (!seen[key]) { seen[key] = 1; q.push([ns, d + 1]); }
          }
        });
      }
    }
    return -1;
  }
  var r = U.rng('brute'), agree = 0;
  for (var t = 0; t < 40; t++) {
    var P = U.randomLot(r, { n: 6, cars: [5, 9], trucks: 0.3, walls: t % 3 ? [0, 0] : [1, 2] });
    var h = U.hardest(P, 20000);
    if (!h || h.states > 4000) continue;
    var b = brute(h.P), s = U.solvePuzzle(h.P);
    eq(s.dist, b, 'solver vs brute force, lot ' + t);
    eq(s.dist, h.moves, 'analysis vs solver, lot ' + t);
    agree++;
  }
  ok(agree >= 10, 'enough brute-force comparisons (' + agree + ')');
})();

// ---------- position tables ----------
(function () {
  var T = new U.KeyTable(4), r = U.rng(7), keys = [];
  for (var i = 0; i < 5000; i++) { var k = Math.floor(r() * 9e15); keys.push(k); }
  var stored = 0;
  keys.forEach(function (k, i) { if (T.put(k, i) < 0) stored++; });
  eq(T.size, stored, 'table size');
  ok(keys.every(function (k) { return T.get(k) >= 0; }), 'every key found after growth');
  eq(T.get(123.5), -1, 'missing key');
  eq(T.put(keys[0], 99), 0, 'put returns the old index');
  // a lot too big for numeric keys still solves (string keys)
  var B = { n: 8, walls: [], cars: [{ h: 1, len: 2, r: 3, c: 0 }, { h: 0, len: 2, r: 2, c: 4 }] };
  for (var c = 0; c < 8; c++) { if (c !== 4) B.cars.push({ h: 0, len: 2, r: 0, c: c }); B.cars.push({ h: 0, len: 2, r: 5, c: c }); }
  [0, 2, 4, 6].forEach(function (c) { B.cars.push({ h: 1, len: 2, r: 7, c: c }); });
  eq(U.checkPuzzle(B), '', 'big lot well-formed');
  var LB = U.compile(B);
  ok(LB.big, 'big lot uses string keys');
  var sb = U.solve(LB, LB.start, { limit: 3e5 });
  ok(sb.status === 'solved' && sb.dist === 2, 'big lot solves in 2 (' + sb.status + ' ' + sb.dist + ')');
  var pk = U.keyOf(LB, LB.start);
  deq(Array.prototype.slice.call(U.posOf(LB, pk)), Array.prototype.slice.call(LB.start), 'string key round-trip');
  var L6 = U.compile(lot(['..A...', '..A...', '@@A...', '......', 'BBB...', '.....#']));
  deq(Array.prototype.slice.call(U.posOf(L6, U.keyOf(L6, L6.start))), Array.prototype.slice.call(L6.start), 'numeric key round-trip');
})();

// ---------- generator: determinism and grading ----------
(function () {
  var spec = { n: 6, cars: [6, 10], trucks: 0.3, lo: 8, hi: 10, climb: 0, keep: 5 };
  var a = U.generate('det-1', spec), b = U.generate('det-1', spec), c = U.generate('det-2', spec);
  eq(U.encode(a.P), U.encode(b.P), 'same seed, same lot');
  ok(U.encode(a.P) !== U.encode(c.P), 'different seed, different lot');
  ok(a.moves >= 8 && a.moves <= 10, 'moves within the asked range (' + a.moves + ')');
  eq(U.solvePuzzle(a.P).dist, a.moves, 'generated par is the solver’s optimum');
  var hard = U.generate('det-hard', { n: 6, cars: [9, 13], trucks: 0.3, lo: 22, hi: 26, climb: 30, keep: 7 });
  ok(!hard.fail && hard.moves >= 22 && hard.moves <= 26, 'hill climb reaches 22–26 (' + hard.moves + ')');
  eq(U.solvePuzzle(hard.P).dist, hard.moves, 'climbed par is exact');
  var walled = U.generate('det-wall', { n: 7, cars: [9, 12], trucks: 0.35, walls: [1, 2], lo: 10, hi: 16, climb: 10, keep: 7 });
  ok(walled.P.n === 7 && walled.P.walls.length >= 1, '7×7 with blocks');
  eq(U.checkPuzzle(walled.P), '', 'generated lot well-formed');
  // pruning keeps par and drops idle vehicles
  var pr = U.prune(hard.P, hard.moves, U.rng(1), 0);
  eq(U.solvePuzzle(pr).dist, hard.moves, 'prune keeps par');
  ok(pr.cars.length <= hard.P.cars.length, 'prune never adds');
  // canonical order: hero first, then by cell
  var can = U.canonical(hard.P);
  ok(can.cars[0].h === 1 && can.cars[0].r === 2, 'hero first');
  for (var i = 2; i < can.cars.length; i++) ok(can.cars[i - 1].r * 6 + can.cars[i - 1].c < can.cars[i].r * 6 + can.cars[i].c, 'sorted by cell ' + i);
  // grading
  eq(U.tierOf(3), 0, 'grade 3'); eq(U.tierOf(10), 0, 'grade 10'); eq(U.tierOf(11), 1, 'grade 11');
  eq(U.tierOf(25), 2, 'grade 25'); eq(U.tierOf(26), 3, 'grade 26'); eq(U.tierOf(34), 3, 'grade 34'); eq(U.tierOf(35), 4, 'grade 35'); eq(U.tierOf(51), 4, 'grade 51');
  // analysis: a lot's hardest position really is the farthest
  var P = U.randomLot(U.rng(3), { n: 6, cars: [8, 10], trucks: 0.3 }), L = U.compile(P), an = U.analyze(L, L.start);
  if (an.max > 0) {
    var far = U.posOf(L, an.far[0]);
    eq(U.solve(L, far).dist, an.max, 'farthest position needs max moves');
    var mid = U.posOf(L, an.keys[Math.floor(an.keys.length / 2)]);
    eq(U.solve(L, mid).dist, an.dist[Math.floor(an.keys.length / 2)], 'analysis distance of a middle position');
  }
})();

// ---------- the daily ----------
(function () {
  var d1 = U.dailySpec('2026-12-08'), d2 = U.dailySpec('2026-12-08'), d3 = U.dailySpec('2026-12-09');
  deq(d1, d2, 'daily spec is stable');
  ok(d1.seed !== d3.seed, 'a new seed each day');
  eq(U.parseDay('2026-12-08').getDay(), 2, 'Dec 8 2026 is a Tuesday');
  eq(d1.label, 'Easy', 'Tuesday is easy');
  eq(U.dailySpec('2026-12-13').label, 'Hard', 'Sunday is hard');
  eq(U.dailySpec('2026-12-12').label, 'Hard', 'Saturday is hard');
  ['2026-12-07', '2026-12-10', '2026-12-12'].forEach(function (day) {
    var s = U.dailySpec(day), g1 = U.generate(s.seed, s), g2 = U.generate(s.seed, s);
    ok(!g1.fail, 'daily ' + day + ' generates');
    eq(U.encode(g1.P), U.encode(g2.P), 'daily ' + day + ' is deterministic');
    ok(g1.moves >= s.lo && g1.moves <= s.hi, 'daily ' + day + ' in range (' + g1.moves + ')');
  });
  eq(U.dateKey(new Date(2026, 0, 5)), '2026-01-05', 'date key');
  eq(U.addDays('2026-03-01', -1), '2026-02-28', 'add days across a month');
  eq(U.addDays('2026-12-31', 1), '2027-01-01', 'add days across a year');
  var days = { '2026-12-08': 1, '2026-12-07': 1, '2026-12-06': 1, '2026-12-04': 1 };
  eq(U.streak(days, '2026-12-08'), 3, 'streak through today');
  eq(U.streak(days, '2026-12-09'), 3, 'streak still alive the next morning');
  eq(U.streak(days, '2026-12-10'), 0, 'streak broken');
  eq(U.streak({}, '2026-12-10'), 0, 'no dailies');
  eq(U.dailyResult(14, 12, 0), '14 moves (opt 12)', 'daily result');
  eq(U.dailyResult(12, 12, 1), '12 moves (opt 12) · 1 hint', 'daily result with a hint');
  var e = U.endlessSpec(4, 'x');
  ok(e.lo >= 35 && e.seed === 'unjam-endless-4-x', 'endless expert spec');
  eq(U.endlessSpec(9, 'x').lo, U.ENDLESS[4].lo, 'endless tier clamps');
})();

// ---------- the level code ----------
(function () {
  var r = U.rng('codec'), n6 = 0;
  for (var t = 0; t < 60; t++) {
    var n = 6 + (t % 3), P = U.randomLot(r, { n: n, cars: [4, 14], trucks: 0.4, walls: [0, 4] });
    P = U.canonical(P);
    var code = U.encode(P), Q = U.decode(code);
    ok(!Q.err, 'decodes ' + t + (Q.err ? ' ' + Q.err : ''));
    deq(Q, P, 'round-trip ' + t);
    ok(/^[A-Za-z0-9_-]+$/.test(code), 'url-safe ' + code);
    if (n === 6) n6 = Math.max(n6, code.length);
    eq(U.decode('  ' + code + '\n').cars.length, P.cars.length, 'whitespace ignored');
  }
  ok(n6 <= 28, '6×6 codes stay short (' + n6 + ')');
  var good = U.encode(lot(['......', '......', '@@.A..', '...A..', '......', '......']));
  ok(U.decode(good.slice(0, -1) + (good.slice(-1) === 'A' ? 'B' : 'A')).err, 'a changed character is caught');
  ok(U.decode('').err, 'empty code');
  ok(U.decode('hello world!').err, 'junk code');
  ok(U.decode('x'.repeat(80)).err, 'too long');
  eq(U.decode('UJ-' + good).cars.length, 2, 'prefix tolerated');
})();

// ---------- stars ----------
(function () {
  eq(U.stars(12, 12), 3, 'par: 3 stars');
  eq(U.stars(12, 11), 3, 'under par: 3');
  eq(U.stars(12, 13), 2, 'just over par: 2');
  eq(U.stars(12, 18), 2, '1.5× par: 2');
  eq(U.stars(12, 19), 1, 'beyond 1.5×: 1');
  eq(U.stars(5, 7), 2, '7 ≤ 7.5: 2');
  eq(U.stars(5, 8), 1, '8 > 7.5: 1');
  eq(U.stars(1, 1), 3, 'par 1');
  eq(U.stars(1, 2), 1, 'par 1, 2 moves: 1');
  eq(U.stars(12, 0), 0, 'not solved');
  eq(U.stars(0, 9), 1, 'unknown par: 1');
})();

// ---------- progress: record + merge ----------
(function () {
  var A = U.normalizeData(null);
  var w1 = U.recordWin(A, 'codeX', 10, 14, 1, 1000);
  ok(w1.first && w1.stars === 2, 'first win');
  var w2 = U.recordWin(A, 'codeX', 10, 10, 0, 2000);
  ok(w2.improved && A.best.codeX.m === 10 && A.best.codeX.s === 3 && A.best.codeX.t === 1000, 'better win kept, first time kept');
  var w3 = U.recordWin(A, 'codeX', 10, 20, 3, 3000);
  ok(!w3.improved && A.best.codeX.m === 10, 'worse win ignored');
  U.recordWin(A, null, 12, 14, 0, 4000, '2026-12-08');
  eq(A.daily['2026-12-08'].o, 12, 'daily keeps par');
  A.end = { 2: 3 };
  A.mine = { abcDEF: { o: 9, u: 100, name: 'Mine' } };
  var B = U.normalizeData({ best: { codeX: { m: 12, h: 0, s: 2, t: 500 }, codeY: { m: 7, h: 2, s: 1, t: 600 } }, daily: { '2026-12-08': { m: 12, h: 1, s: 3, t: 4100, o: 12 }, '2026-12-07': { m: 20, h: 0, s: 2, t: 10, o: 15 } }, end: { 2: 5, 4: 1 }, mine: { abcDEF: { o: 9, u: 300, name: 'Renamed' }, zzzTOP: { o: 4, u: 50, name: 'Other' } }, gone: { zzzTOP: 60 } });
  var M1 = U.mergeData(A, B), M2 = U.mergeData(B, A);
  ok(U.sameData(M1, M2), 'merge is commutative');
  ok(U.sameData(U.mergeData(M1, M1), M1), 'merge is idempotent');
  ok(U.sameData(U.mergeData(M1, A), M1), 'merging an older copy changes nothing');
  eq(M1.best.codeX.m, 10, 'fewest moves wins');
  eq(M1.best.codeX.t, 500, 'earliest first-solve kept');
  eq(M1.best.codeY.m, 7, 'a level from one side only');
  eq(M1.daily['2026-12-08'].m, 12, 'daily: fewer moves wins');
  eq(M1.daily['2026-12-08'].h, 1, 'daily: hints of the better run');
  ok(!!M1.daily['2026-12-07'], 'daily from one side');
  eq(M1.end[2], 5, 'endless count: the larger');
  eq(M1.end[4], 1, 'endless count from one side');
  eq(M1.mine.abcDEF.name, 'Renamed', 'newer save of a lot wins');
  ok(!M1.mine.zzzTOP, 'a deletion beats an older save');
  var C = U.mergeData(M1, { mine: { zzzTOP: { o: 4, u: 70, name: 'Again' } } });
  ok(!!C.mine.zzzTOP, 'a save after the deletion comes back');
  // ties: fewer hints wins at equal moves
  var T1 = U.mergeData({ best: { q: { m: 9, h: 2, s: 3, t: 5 } } }, { best: { q: { m: 9, h: 0, s: 3, t: 9 } } });
  eq(T1.best.q.h, 0, 'equal moves: fewer hints');
  // junk from another device is dropped
  var J = U.normalizeData({ best: { ok1: { m: 'x' }, ok2: { m: 3, s: 9 }, 'bad key!': { m: 3, s: 2 }, ok3: { m: 4, s: 2 } }, daily: { 'not-a-day': { m: 1, s: 1 } }, mine: { 'x': { o: 1, u: 1 } }, end: { 7: 3, 1: -2 } });
  deq(Object.keys(J.best), ['ok3'], 'only valid results survive');
  deq(J.daily, {}, 'bad daily keys dropped');
  deq(J.mine, {}, 'bad lot codes dropped');
  deq(J.end, {}, 'bad endless counts dropped');
  ok(U.sameData(U.normalizeData('garbage'), U.normalizeData(null)), 'non-object normalizes empty');
})();

// ---------- the shipped packs ----------
(function () {
  var file = path.join(__dirname, 'unjam-levels.js');
  if (!fs.existsSync(file)) { ok(false, 'unjam-levels.js exists'); return; }
  var win = {};
  new Function('window', fs.readFileSync(file, 'utf8'))(win);
  var D = win.__UnjamLevels, packs = U.readPacks(D);
  eq(packs.length, 5, 'five packs');
  deq(packs.map(function (p) { return p.id; }), ['beginner', 'easy', 'medium', 'hard', 'expert'], 'pack order');
  var codes = {}, sizes = {}, walls = 0, t0 = Date.now();
  packs.forEach(function (pk, pi) {
    ok(pk.levels.length >= 36 && pk.levels.length <= 44, pk.id + ' has about 40 levels (' + pk.levels.length + ')');
    var tier = U.TIERS[pi];
    pk.levels.forEach(function (l, li) {
      var where = pk.id + ' #' + (li + 1);
      ok(!codes[l.code], where + ' is not a duplicate' + (codes[l.code] ? ' of ' + codes[l.code] : ''));
      codes[l.code] = where;
      var P = U.decode(l.code);
      if (P.err) { ok(false, where + ' decodes: ' + P.err); return; }
      eq(U.encode(U.canonical(P)), l.code, where + ' is stored canonically');
      sizes[P.n] = (sizes[P.n] || 0) + 1;
      if (P.walls.length) walls++;
      ok(l.par >= tier.lo && l.par <= tier.hi, where + ' par ' + l.par + ' fits ' + tier.name);
      var s = U.solvePuzzle(P);
      ok(s.status === 'solved' && s.dist === l.par, where + ' solves in exactly ' + l.par + ' (' + s.status + ' ' + s.dist + ')');
    });
  });
  ok(packs[0].levels.every(function (l) { return l.par <= 10; }), 'Beginner ≤ 10 moves');
  ok(packs[4].levels.every(function (l) { return l.par >= 35; }), 'Expert ≥ 35 moves');
  ok(sizes[7] > 0 && sizes[8] > 0, '7×7 and 8×8 lots ship (' + JSON.stringify(sizes) + ')');
  ok(walls > 0, 'some lots have blocks (' + walls + ')');
  ok(packs[0].levels.every(function (l) { return !U.decode(l.code).walls.length && U.decode(l.code).n === 6; }), 'Beginner: plain 6×6');
  // no two lots are nearly the same (one vehicle moved, added or taken away)
  var B = require('./unjam-build.js'), all = [], nearPairs = [];
  packs.forEach(function (pk) { pk.levels.forEach(function (l) { all.push({ id: l.id, p: B.pieces(l.code) }); }); });
  for (var i = 0; i < all.length; i++) for (var j = i + 1; j < all.length; j++) if (B.near(all[i].p, all[j].p)) nearPairs.push(all[i].id + ' ~ ' + all[j].id);
  ok(!nearPairs.length, 'no near-identical lots' + (nearPairs.length ? ': ' + nearPairs.join(', ') : ''));
  // endless walks from the shipped lots: in its band, new, the same for a seed
  var starts = [];
  packs.forEach(function (pk) { pk.levels.forEach(function (l) { starts.push({ P: U.decode(l.code), par: l.par }); }); });
  [2, 3, 4].forEach(function (tier) {
    var sp = U.endlessSpec(tier, 'node-test', starts), r1 = U.generate(sp.seed, sp), r2 = U.generate(sp.seed, U.endlessSpec(tier, 'node-test', starts));
    ok(sp.starts && sp.starts.length > 5, U.TIERS[tier].name + ' endless walks from shipped lots (' + (sp.starts || []).length + ')');
    ok(!r1.fail && r1.moves >= sp.lo && r1.moves <= sp.hi, U.TIERS[tier].name + ' endless lot in band (' + r1.moves + ')');
    ok(!sp.avoid[U.encode(r1.P)], U.TIERS[tier].name + ' endless lot is not a shipped one');
    eq(U.encode(r2.P), U.encode(r1.P), U.TIERS[tier].name + ' endless walk is deterministic');
    eq(U.solvePuzzle(r1.P).dist, r1.moves, U.TIERS[tier].name + ' endless par is exact');
  });
  console.log('  shipped packs solved in ' + Math.round((Date.now() - t0) / 100) / 10 + ' s');
})();

console.log('unjam: ' + (fails ? fails + ' FAILED of ' : 'ok — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
