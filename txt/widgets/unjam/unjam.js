/* Unjam — sliding-block parking-lot puzzles for Cade.txt.
 * Slide the cars and trucks along their own axis to clear a lane, then drive
 * the bold hero car out through the gap in the right-hand wall. 6×6 lots,
 * with 7×7 and 8×8 lots and fixed concrete blocks in the later packs.
 *
 * Every level is made by the generator below (random lots, then the position
 * farthest from any exit in the lot's whole state graph, with a hill climb for
 * the hard ones), and its par is the exact optimum from a breadth-first search
 * where one slide of any distance counts as one move. Five packs of 40 ship in
 * unjam-levels.js (built by unjam-build.js in this folder); a daily lot is
 * generated from the date, and endless lots on demand at a chosen difficulty.
 *
 * Play: drag a vehicle (touch or mouse); it slides as far as the lot lets it
 * and snaps to the nearest square. Keyboard: Tab / Shift+Tab or the arrows
 * pick a vehicle, arrows slide it one square (Shift: all the way), Z undo,
 * Y redo, R restart, H hint. Stars: 3 at par, 2 within 1.5× par, 1 solved.
 * The editor builds a lot, solves it (par) and shares it as a short code.
 *
 * Saves: Cade.syncedBlob('unjam') (merged: best per level, dailies, saved
 * lots with tombstones) with a local shadow copy; the level in progress and
 * small preferences in Cade.store (cade-unjam-*). Finished dailies are logged
 * to Cade.store 'cade-daily-log' for the Daily Hub.
 *
 * The engine below is DOM-free and exported for node (unjam.test.js). */
(function () {
  'use strict';

  // =====================================================================
  // ENGINE (pure: no DOM — unit-checked in node by unjam.test.js)
  // =====================================================================
  var MIN_N = 6, MAX_N = 8, MAX_CARS = 24;
  var TWO53 = 9007199254740992;

  function exitRow(n) { return (n - 1) >> 1; }          // 6 → 2, 7 → 3, 8 → 3

  // ---------- seeded randomness ----------
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var a = (typeof seed === 'number' ? seed : hashStr(seed)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rint(r, n) { return Math.floor(r() * n); }

  // ---------- puzzles ----------
  // A puzzle P = { n, walls: [cell], cars: [{ h: 1|0, len: 2|3, r, c }] }: cars[0]
  // is the hero, horizontal, length 2, on the exit row; r/c is the top-left cell.
  // compile(P) → L, the solver's view: per-car axis (H), length, fixed line and
  // a start position along the axis (pos), plus mixed-radix place values so a
  // whole position packs into one number (or a string when the lot is huge).
  function compile(P) {
    var n = P.n, N = n * n, wall = new Uint8Array(N), k = P.cars.length, i;
    for (i = 0; i < P.walls.length; i++) wall[P.walls[i]] = 1;
    var L = {
      n: n, N: N, ex: exitRow(n), wall: wall, walls: P.walls.slice(), k: k,
      H: new Uint8Array(k), LEN: new Uint8Array(k), LINE: new Uint8Array(k), RAD: new Uint8Array(k),
      MUL: new Array(k), big: false, start: new Uint8Array(k), grid: new Uint8Array(N)
    };
    var mul = 1;
    for (i = 0; i < k; i++) {
      var c = P.cars[i];
      L.H[i] = c.h ? 1 : 0; L.LEN[i] = c.len;
      L.LINE[i] = c.h ? c.r : c.c;
      L.start[i] = c.h ? c.c : c.r;
      L.RAD[i] = n - c.len + 1;
      L.MUL[i] = mul;
      mul *= L.RAD[i];
    }
    L.big = mul >= TWO53;
    return L;
  }
  // The cars of P with their positions replaced by pos (a solver position).
  function withPos(P, L, pos) {
    return {
      n: P.n, walls: P.walls.slice(),
      cars: P.cars.map(function (c, i) {
        return { h: c.h ? 1 : 0, len: c.len, r: c.h ? c.r : pos[i], c: c.h ? pos[i] : c.c };
      })
    };
  }
  function cellsOf(n, car) {
    var out = [];
    for (var j = 0; j < car.len; j++) out.push(car.h ? car.r * n + car.c + j : (car.r + j) * n + car.c);
    return out;
  }

  // Check a puzzle's shape → '' when it is well-formed, else a reason.
  function checkPuzzle(P) {
    if (!P || typeof P !== 'object') return 'Not a lot.';
    var n = P.n;
    if (!(n >= MIN_N && n <= MAX_N) || n !== (n | 0)) return 'Lots are 6 to 8 squares wide.';
    if (!Array.isArray(P.cars) || !P.cars.length) return 'Place the hero car first.';
    if (P.cars.length > MAX_CARS) return 'Too many vehicles (at most ' + MAX_CARS + ').';
    var used = new Uint8Array(n * n), i, j;
    for (i = 0; i < (P.walls || []).length; i++) {
      var w = P.walls[i];
      if (!(w >= 0 && w < n * n) || used[w]) return 'A block is off the lot or doubled.';
      used[w] = 1;
    }
    for (i = 0; i < P.cars.length; i++) {
      var c = P.cars[i];
      if (!c || (c.len !== 2 && c.len !== 3)) return 'Vehicles are 2 or 3 squares long.';
      if (c.r < 0 || c.c < 0 || (c.h ? c.c + c.len > n || c.r >= n : c.r + c.len > n || c.c >= n)) return 'A vehicle sticks out of the lot.';
      var cs = cellsOf(n, c);
      for (j = 0; j < cs.length; j++) { if (used[cs[j]]) return 'Two pieces overlap.'; used[cs[j]] = 1; }
    }
    var hero = P.cars[0];
    if (!hero.h || hero.len !== 2 || hero.r !== exitRow(n)) return 'The hero car must sit across the exit row.';
    return '';
  }

  // ---------- positions ----------
  function keyOf(L, pos) {
    if (L.big) return String.fromCharCode.apply(null, pos);
    var key = 0;
    for (var i = 0; i < L.k; i++) key += pos[i] * L.MUL[i];
    return key;
  }
  function posOf(L, key, out) {
    out = out || new Uint8Array(L.k);
    if (L.big) { for (var j = 0; j < L.k; j++) out[j] = key.charCodeAt(j); return out; }
    for (var i = 0; i < L.k; i++) { var r = L.RAD[i], q = Math.floor(key / r); out[i] = key - q * r; key = q; }
    return out;
  }
  // Fill L.grid: 0 free, 255 wall, car index + 1.
  function fillGrid(L, pos, grid) {
    grid = grid || L.grid;
    var n = L.n, i, j;
    for (i = 0; i < L.N; i++) grid[i] = L.wall[i] ? 255 : 0;
    for (i = 0; i < L.k; i++) {
      var p = pos[i], len = L.LEN[i], line = L.LINE[i];
      if (L.H[i]) { var b = line * n + p; for (j = 0; j < len; j++) grid[b + j] = i + 1; }
      else for (j = 0; j < len; j++) grid[(p + j) * n + line] = i + 1;
    }
    return grid;
  }
  // The range car i can slide to: [lo, hi] (its own position included).
  function slideRange(L, pos, i, grid) {
    var n = L.n, p = pos[i], len = L.LEN[i], line = L.LINE[i], lo = p, hi = p;
    if (L.H[i]) {
      var row = line * n;
      while (lo > 0 && !grid[row + lo - 1]) lo--;
      while (hi + len < n && !grid[row + hi + len]) hi++;
    } else {
      while (lo > 0 && !grid[(lo - 1) * n + line]) lo--;
      while (hi + len < n && !grid[(hi + len) * n + line]) hi++;
    }
    return [lo, hi];
  }
  // Every legal move from pos: a flat list [car, to, car, to, …].
  function moves(L, pos, out) {
    out = out || [];
    out.length = 0;
    var grid = fillGrid(L, pos), n = L.n;
    for (var i = 0; i < L.k; i++) {
      var p = pos[i], len = L.LEN[i], line = L.LINE[i], q;
      if (L.H[i]) {
        var row = line * n;
        for (q = p - 1; q >= 0 && !grid[row + q]; q--) out.push(i, q);
        for (q = p + 1; q + len - 1 < n && !grid[row + q + len - 1]; q++) out.push(i, q);
      } else {
        for (q = p - 1; q >= 0 && !grid[q * n + line]; q--) out.push(i, q);
        for (q = p + 1; q + len - 1 < n && !grid[(q + len - 1) * n + line]; q++) out.push(i, q);
      }
    }
    return out;
  }
  function isGoal(L, pos) { return pos[0] === L.n - L.LEN[0]; }
  function canMove(L, pos, i, to) {
    if (!(i >= 0 && i < L.k) || to === pos[i]) return false;
    var rg = slideRange(L, pos, i, fillGrid(L, pos));
    return to >= rg[0] && to <= rg[1];
  }

  // ---------- position tables ----------
  // KeyTable: open addressing from a position key (an integer below 2^53) to
  // an index — much lighter than a Map for the hundreds of thousands of
  // positions a lot can have. StrTable is the same over a Map, for lots so big
  // their keys are strings.
  function hashKey(k) {
    var lo = k >>> 0, hi = (k / 4294967296) >>> 0;
    var h = Math.imul(lo ^ Math.imul(hi, 0x27d4eb2d), 0x9E3779B1);
    return h ^ (h >>> 15);
  }
  function KeyTable(cap) {
    var c = 1024;
    while (c < (cap || 0) * 2) c *= 2;
    this.cap = c; this.mask = c - 1; this.size = 0;
    this.keys = new Float64Array(c); this.vals = new Int32Array(c).fill(-1);
  }
  KeyTable.prototype.get = function (k) {
    var m = this.mask, i = hashKey(k) & m, vals = this.vals, keys = this.keys;
    while (vals[i] >= 0) { if (keys[i] === k) return vals[i]; i = (i + 1) & m; }
    return -1;
  };
  // put(k, v): the index already stored for k, else store v and return -1.
  KeyTable.prototype.put = function (k, v) {
    if (this.size * 2 >= this.cap) this.grow();
    var m = this.mask, i = hashKey(k) & m, vals = this.vals, keys = this.keys;
    while (vals[i] >= 0) { if (keys[i] === k) return vals[i]; i = (i + 1) & m; }
    keys[i] = k; vals[i] = v; this.size++;
    return -1;
  };
  KeyTable.prototype.grow = function () {
    var ok = this.keys, ov = this.vals, c = this.cap * 2, m = c - 1;
    this.cap = c; this.mask = m;
    this.keys = new Float64Array(c); this.vals = new Int32Array(c).fill(-1);
    for (var j = 0; j < ok.length; j++) {
      if (ov[j] < 0) continue;
      var i = hashKey(ok[j]) & m;
      while (this.vals[i] >= 0) i = (i + 1) & m;
      this.keys[i] = ok[j]; this.vals[i] = ov[j];
    }
  };
  function StrTable() { this.map = new Map(); this.size = 0; }
  StrTable.prototype.get = function (k) { var v = this.map.get(k); return v === undefined ? -1 : v; };
  StrTable.prototype.put = function (k, v) {
    var o = this.map.get(k);
    if (o !== undefined) return o;
    this.map.set(k, v); this.size++;
    return -1;
  };
  function newTable(L) { return L.big ? new StrTable() : new KeyTable(4096); }
  // The key after car i moves from pos[i] to `to` (pos itself is unchanged).
  function nextKey(L, key, pos, i, to) {
    if (!L.big) return key + (to - pos[i]) * L.MUL[i];
    var from = pos[i];
    pos[i] = to;
    var k = String.fromCharCode.apply(null, pos);
    pos[i] = from;
    return k;
  }
  function I32(n) { return new Int32Array(n); }
  function growI32(a, need) {
    if (need <= a.length) return a;
    var c = a.length * 2;
    while (c < need) c *= 2;
    var b = new Int32Array(c);
    b.set(a);
    return b;
  }

  // ---------- the solver: breadth-first, one slide of any distance = one move ----------
  // Solver(L, start): run(budget) expands up to `budget` positions and returns
  // 'solved' | 'unsolvable' | 'limit' | 'running'. Time-sliceable: call run()
  // again to go on. When solved, .path is [[car, to], …] and .dist its length.
  function Solver(L, start, opts) {
    opts = opts || {};
    this.L = L;
    this.limit = opts.limit || 4e6;
    this.table = newTable(L);
    this.keys = [];
    this.parent = I32(4096);
    this.mv = I32(4096);
    this.qi = 0;
    this.status = 'running';
    this.path = null; this.dist = -1;
    this.pos = new Uint8Array(L.k);
    this.list = [];
    var k0 = keyOf(L, start);
    this.table.put(k0, 0);
    this.keys.push(k0);
    this.parent[0] = -1;
    if (isGoal(L, start)) this.finish(0);
  }
  Solver.prototype.finish = function (at) {
    var path = [];
    while (this.parent[at] >= 0) { var m = this.mv[at]; path.push([m >> 4, m & 15]); at = this.parent[at]; }
    path.reverse();
    this.path = path;
    this.dist = path.length;
    this.status = 'solved';
  };
  Solver.prototype.run = function (budget) {
    if (this.status !== 'running') return this.status;
    var L = this.L, pos = this.pos, list = this.list, keys = this.keys, table = this.table;
    var end = budget ? this.qi + budget : Infinity, goal = L.n - L.LEN[0];
    while (this.qi < keys.length) {
      if (this.qi >= end) return 'running';
      var at = this.qi++, key = keys[at];
      posOf(L, key, pos);
      moves(L, pos, list);
      for (var m = 0; m < list.length; m += 2) {
        var i = list[m], to = list[m + 1], nk = nextKey(L, key, pos, i, to), id = keys.length;
        if (table.put(nk, id) >= 0) continue;
        keys.push(nk);
        if (id >= this.parent.length) { this.parent = growI32(this.parent, id + 1); this.mv = growI32(this.mv, id + 1); }
        this.parent[id] = at;
        this.mv[id] = (i << 4) | to;
        if (i === 0 && to === goal) { this.finish(id); return this.status; }
        if (id >= this.limit) { this.status = 'limit'; return this.status; }
      }
    }
    this.status = 'unsolvable';
    return this.status;
  };
  Solver.prototype.explored = function () { return this.keys.length; };
  // solve(L, start) → { status, dist, path, states }
  function solve(L, start, opts) {
    var s = new Solver(L, start, opts);
    s.run(0);
    return { status: s.status, dist: s.dist, path: s.path, states: s.keys.length };
  }
  function solvePuzzle(P, opts) {
    var L = compile(P);
    return solve(L, L.start, opts);
  }

  // ---------- the whole state graph of a lot ----------
  // analyze(L, start, limit) explores every position reachable from start
  // (keeping the edges), then measures each one's distance to the nearest exit
  // (moves undo, so the graph is undirected). → { count, goals, max, far:
  // [keys at max], startDist, keys, dist } or { count, over: true } past the limit.
  function analyze(L, start, limit) {
    limit = limit || 3e6;
    var table = newTable(L), keys = [], pos = new Uint8Array(L.k), list = [], i, m;
    var off = I32(4096), edges = I32(65536), ne = 0;
    var k0 = keyOf(L, start);
    table.put(k0, 0); keys.push(k0);
    for (var qi = 0; qi < keys.length; qi++) {
      var key = keys[qi];
      posOf(L, key, pos);
      moves(L, pos, list);
      if (qi + 1 >= off.length) off = growI32(off, qi + 2);
      if (ne + list.length >= edges.length) edges = growI32(edges, ne + list.length + 1);
      for (m = 0; m < list.length; m += 2) {
        var nk = nextKey(L, key, pos, list[m], list[m + 1]), id = keys.length, got = table.put(nk, id);
        if (got < 0) {
          keys.push(nk);
          if (keys.length > limit) return { count: keys.length, over: true };
          got = id;
        }
        edges[ne++] = got;
      }
      off[qi + 1] = ne;
    }
    var count = keys.length, dist = new Int32Array(count), q = new Int32Array(count), qn = 0, goal = L.n - L.LEN[0];
    for (i = 0; i < count; i++) {
      dist[i] = -1;
      posOf(L, keys[i], pos);
      if (pos[0] === goal) { dist[i] = 0; q[qn++] = i; }
    }
    var goals = qn, max = 0;
    for (var h = 0; h < qn; h++) {
      var at = q[h], d = dist[at] + 1;
      for (var e = off[at], ee = off[at + 1]; e < ee; e++) {
        var j = edges[e];
        if (dist[j] < 0) { dist[j] = d; if (d > max) max = d; q[qn++] = j; }
      }
    }
    var far = [];
    if (goals) for (i = 0; i < count; i++) if (dist[i] === max) far.push(keys[i]);
    return { count: count, goals: goals, max: goals ? max : -1, far: far, startDist: dist[0], keys: keys, dist: dist };
  }

  // ---------- generation ----------
  // Pack recipes: lot size, vehicle count, truck share, blocks, target moves.
  var TIERS = [
    { id: 'beginner', name: 'Beginner', lo: 3, hi: 10 },
    { id: 'easy', name: 'Easy', lo: 11, hi: 17 },
    { id: 'medium', name: 'Medium', lo: 18, hi: 25 },
    { id: 'hard', name: 'Hard', lo: 26, hi: 34 },
    { id: 'expert', name: 'Expert', lo: 35, hi: 99 }
  ];
  function tierOf(moves) {
    for (var i = TIERS.length - 1; i >= 0; i--) if (moves >= TIERS[i].lo) return i;
    return 0;
  }

  function freeCells(P) {
    var n = P.n, used = new Uint8Array(n * n), i;
    P.walls.forEach(function (w) { used[w] = 1; });
    P.cars.forEach(function (c) { cellsOf(n, c).forEach(function (x) { used[x] = 1; }); });
    return used;
  }
  // Try to drop one random vehicle (or block) onto P. → true if placed.
  function addRandom(P, r, opt) {
    var n = P.n, ex = exitRow(n), used = freeCells(P);
    for (var t = 0; t < 40; t++) {
      var len = r() < (opt.trucks == null ? 0.25 : opt.trucks) ? 3 : 2, h = r() < 0.5 ? 1 : 0, rr, cc;
      if (h) { rr = rint(r, n); cc = rint(r, n - len + 1); if (rr === ex) continue; }
      else { cc = rint(r, n); rr = rint(r, n - len + 1); }
      var car = { h: h, len: len, r: rr, c: cc }, cs = cellsOf(n, car), ok = true;
      for (var j = 0; j < cs.length; j++) if (used[cs[j]]) { ok = false; break; }
      if (!ok) continue;
      P.cars.push(car);
      return true;
    }
    return false;
  }
  function addWall(P, r) {
    var n = P.n, ex = exitRow(n), used = freeCells(P);
    for (var t = 0; t < 40; t++) {
      var cell = rint(r, n * n);
      if (used[cell] || ((cell / n) | 0) === ex) continue;
      P.walls.push(cell);
      return true;
    }
    return false;
  }
  function randomLot(r, opt) {
    var n = opt.n || 6, P = { n: n, walls: [], cars: [{ h: 1, len: 2, r: exitRow(n), c: rint(r, n - 2) }] };
    var nw = opt.walls ? opt.walls[0] + rint(r, opt.walls[1] - opt.walls[0] + 1) : 0;
    for (var w = 0; w < nw; w++) addWall(P, r);
    var nc = opt.cars[0] + rint(r, opt.cars[1] - opt.cars[0] + 1);
    for (var i = 0; i < nc * 3 && P.cars.length < nc + 1; i++) addRandom(P, r, opt);
    return P;
  }
  // The hardest position of P's lot: P with its cars moved to the position
  // farthest from any exit (ties: the hero farthest left, then the first).
  // → { P, moves, states } or null (no exit, or too big).
  function hardest(P, limit) {
    var L = compile(P), a = analyze(L, L.start, limit || 400000);
    if (a.over || a.max <= 0) return null;
    var best = null, bp = -1, pos = new Uint8Array(L.k);
    for (var i = 0; i < a.far.length; i++) {
      posOf(L, a.far[i], pos);
      if (best === null || pos[0] < bp) { best = a.far[i]; bp = pos[0]; }
    }
    return { P: withPos(P, L, posOf(L, best)), moves: a.max, states: a.count };
  }
  // Remove vehicles the solution doesn't need (the par stays the same).
  function prune(P, par, r, keep) {
    var order = [];
    for (var i = P.cars.length - 1; i >= 1; i--) order.push(i);
    if (r) for (var s = order.length - 1; s > 0; s--) { var j = rint(r, s + 1), t = order[s]; order[s] = order[j]; order[j] = t; }
    var cur = P;
    for (var o = 0; o < order.length; o++) {
      if (keep && cur.cars.length - 1 <= keep) break;
      var idx = order[o];
      if (idx >= cur.cars.length) continue;
      var Q = { n: cur.n, walls: cur.walls.slice(), cars: cur.cars.filter(function (c, k) { return k !== idx; }) };
      var res = solvePuzzle(Q, { limit: 600000 });
      if (res.status === 'solved' && res.dist === par) {
        cur = Q;
        // renumber the remaining indices
        for (var z = o + 1; z < order.length; z++) if (order[z] > idx) order[z]--;
      }
    }
    return cur;
  }
  // Mutate a lot for the hill climb: move, add or remove a vehicle, or a block.
  function mutate(P, r, opt) {
    var Q = { n: P.n, walls: P.walls.slice(), cars: P.cars.map(function (c) { return { h: c.h, len: c.len, r: c.r, c: c.c }; }) };
    var roll = r(), minC = opt.cars[0], maxC = opt.cars[1];
    if (opt.walls && opt.walls[1] > 0 && roll < 0.12) {
      if (Q.walls.length > opt.walls[0] && (Q.walls.length >= opt.walls[1] || r() < 0.5)) Q.walls.splice(rint(r, Q.walls.length), 1);
      else addWall(Q, r);
    } else if (roll < 0.45 && Q.cars.length - 1 > minC) {
      Q.cars.splice(1 + rint(r, Q.cars.length - 1), 1);
      if (r() < 0.6) addRandom(Q, r, opt);
    } else if (roll < 0.7 && Q.cars.length - 1 < maxC) {
      addRandom(Q, r, opt);
    } else {
      var i = rint(r, Q.cars.length);
      if (i === 0) Q.cars[0].c = rint(r, Q.n - 2);
      else { Q.cars.splice(i, 1); addRandom(Q, r, opt); }
    }
    if (checkPuzzle(Q)) return null;
    return Q;
  }
  // generate(seed, opt) → { P, moves, states, tries } with lo ≤ moves ≤ hi.
  // opt: { n, cars: [min, max], trucks, walls: [min, max], lo, hi, climb,
  // prune, budget }. Deterministic for a seed. With opt.step it returns a
  // stepper instead: call step() until it returns a result (time slicing).
  function generator(seed, opt) {
    var r = rng(seed), tries = 0, cur = null, curScore = -1, stale = 0;
    var climb = opt.climb || 0, budget = opt.budget || 20000, limit = opt.limit || (climb ? 40000 : 150000);
    function accept(h) {
      if (h.moves < opt.lo || h.moves > opt.hi) return null;
      var P = opt.prune === false ? h.P : prune(h.P, h.moves, r, opt.keep || 0);
      var chk = solvePuzzle(P);
      if (chk.status !== 'solved' || chk.dist !== h.moves) return null;
      return { P: canonical(P), moves: h.moves, states: h.states, tries: tries };
    }
    function step() {
      if (tries >= budget) return { fail: true, tries: tries };
      tries++;
      var h;
      if (!climb || !cur || stale >= climb) {           // a fresh random lot
        stale = 0;
        cur = randomLot(r, opt);
        h = hardest(cur, limit);
        curScore = h ? h.moves : -1;
        return h ? accept(h) : null;
      }
      var Q = mutate(cur, r, opt);                       // or a step of the climb
      h = Q ? hardest(Q, limit) : null;
      if (!h || h.moves > opt.hi) { stale++; return null; }
      stale = h.moves > curScore ? 0 : stale + 1;
      if (h.moves < curScore) return null;
      cur = Q; curScore = h.moves;
      return accept(h);
    }
    return step;
  }
  function generate(seed, opt) {
    var step = generator(seed, opt), res = null;
    while (!res) res = step();
    return res;
  }

  // Canonical order: hero first, then by top-left cell; walls sorted.
  function canonical(P) {
    var n = P.n, hero = P.cars[0];
    var rest = P.cars.slice(1).map(function (c) { return { h: c.h ? 1 : 0, len: c.len, r: c.r, c: c.c }; });
    rest.sort(function (a, b) { return (a.r * n + a.c) - (b.r * n + b.c); });
    return { n: n, walls: P.walls.slice().sort(function (a, b) { return a - b; }), cars: [{ h: 1, len: 2, r: hero.r, c: hero.c }].concat(rest) };
  }

  // ---------- the level code ----------
  // Bytes: [n | blocks << 4] [block cells…] [car: type << 6 | top-left cell]…
  // [check], type 0 = across 2, 1 = across 3, 2 = up 2, 3 = up 3; the hero
  // first. Base64url, so a 6×6 lot of a dozen cars is about 20 characters.
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64enc(bytes) {
    var out = '', i;
    for (i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      var v = (a << 16) | (b << 8) | c;
      out += B64.charAt((v >> 18) & 63) + B64.charAt((v >> 12) & 63);
      if (i + 1 < bytes.length) out += B64.charAt((v >> 6) & 63);
      if (i + 2 < bytes.length) out += B64.charAt(v & 63);
    }
    return out;
  }
  function b64dec(s) {
    var out = [], acc = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s.charAt(i));
      if (v < 0) return null;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
    }
    return out;
  }
  function checkByte(bytes) {
    var a = 7, b = 0;
    for (var i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 251; b = (b + a) % 251; }
    return (a ^ b * 7) & 255;
  }
  function encode(P) {
    var n = P.n, bytes = [n | (P.walls.length << 4)];
    P.walls.forEach(function (w) { bytes.push(w); });
    P.cars.forEach(function (c) { bytes.push((((c.h ? 0 : 2) + (c.len === 3 ? 1 : 0)) << 6) | (c.r * n + c.c)); });
    bytes.push(checkByte(bytes));
    return b64enc(bytes);
  }
  // decode(code) → P, or { err } when the code is damaged or not a lot.
  function decode(code) {
    var s = String(code == null ? '' : code).replace(/\s+/g, '');
    s = s.replace(/^unjam[:\-]?/i, '').replace(/^UJ[:\-]/, '');
    if (!s || s.length > 64) return { err: 'That isn’t a lot code.' };
    var bytes = b64dec(s);
    if (!bytes || bytes.length < 3) return { err: 'That isn’t a lot code.' };
    var chk = bytes.pop();
    if (checkByte(bytes) !== chk) return { err: 'The code looks damaged (a character is off).' };
    var n = bytes[0] & 15, nw = bytes[0] >> 4, P = { n: n, walls: [], cars: [] }, i;
    if (n < MIN_N || n > MAX_N || bytes.length < 2 + nw) return { err: 'That isn’t a lot code.' };
    for (i = 1; i <= nw; i++) P.walls.push(bytes[i]);
    for (; i < bytes.length; i++) {
      var t = bytes[i] >> 6, cell = bytes[i] & 63;
      P.cars.push({ h: t < 2 ? 1 : 0, len: t & 1 ? 3 : 2, r: (cell / n) | 0, c: cell % n });
    }
    var bad = checkPuzzle(P);
    return bad ? { err: bad } : P;
  }

  // ---------- scoring + progress ----------
  function stars(par, moves) {
    if (!(moves > 0)) return 0;
    if (!(par > 0)) return 1;
    return moves <= par ? 3 : moves <= par * 1.5 ? 2 : 1;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, k) { var d = parseDay(s); d.setDate(d.getDate() + k); return dateKey(d); }
  // The daily: a 6×6 lot whose difficulty climbs through the week.
  var DAILY = [                                   // Sun … Sat
    { lo: 24, hi: 30, label: 'Hard' }, { lo: 10, hi: 14, label: 'Easy' }, { lo: 13, hi: 17, label: 'Easy' },
    { lo: 16, hi: 20, label: 'Medium' }, { lo: 18, hi: 23, label: 'Medium' }, { lo: 21, hi: 26, label: 'Medium' },
    { lo: 26, hi: 33, label: 'Hard' }
  ];
  function dailySpec(day) {
    var d = DAILY[parseDay(day).getDay()];
    return { seed: 'unjam-daily-' + day, n: 6, cars: [9, 13], trucks: 0.3, walls: [0, 0], lo: d.lo, hi: d.hi, climb: 40, keep: 7, label: d.label };
  }
  // Endless: one recipe per difficulty.
  var ENDLESS = [
    { n: 6, cars: [6, 10], trucks: 0.25, lo: 4, hi: 10, climb: 0, keep: 5 },
    { n: 6, cars: [8, 12], trucks: 0.3, lo: 11, hi: 17, climb: 20, keep: 6 },
    { n: 6, cars: [9, 13], trucks: 0.3, walls: [0, 1], lo: 18, hi: 25, climb: 40, keep: 7 },
    { n: 6, cars: [10, 14], trucks: 0.3, walls: [0, 1], lo: 26, hi: 34, climb: 80, keep: 8 },
    { n: 6, cars: [10, 15], trucks: 0.3, walls: [0, 1], lo: 35, hi: 60, climb: 200, keep: 8 }
  ];
  function endlessSpec(tier, seed) {
    var e = ENDLESS[Math.max(0, Math.min(ENDLESS.length - 1, tier | 0))], o = {};
    for (var k in e) o[k] = e[k];
    o.seed = 'unjam-endless-' + tier + '-' + seed;
    return o;
  }
  // Consecutive days with a finished daily, ending today (or yesterday while
  // today's is still open).
  function streak(days, today) {
    var d = days && days[today] ? today : addDays(today, -1), n = 0;
    while (days && days[d]) { n++; d = addDays(d, -1); }
    return n;
  }

  function num(v, lo, hi) { v = +v; return isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null; }
  function isDay(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function isCode(k) { return /^[A-Za-z0-9_-]{3,64}$/.test(k); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  // A result: { m: moves, h: hints, s: stars, t: first solved (unix s) } (+ o: par for dailies).
  function normRes(b, withPar) {
    if (!b || typeof b !== 'object') return null;
    var m = num(b.m, 1, 1e6), s = num(b.s, 1, 3);
    if (m == null || !s) return null;
    var out = { m: m, h: num(b.h, 0, 1e6) || 0, s: s, t: num(b.t, 0, 1e11) || 0 };
    if (withPar) { var o = num(b.o, 1, 999); if (o) out.o = o; }
    return out;
  }
  function better(a, b) {               // the better of two results for one level
    if (!a) return b; if (!b) return a;
    var x = a.m < b.m || (a.m === b.m && a.h < b.h) ? a : b, y = x === a ? b : a;
    var out = { m: x.m, h: x.h, s: Math.max(a.s, b.s), t: a.t && b.t ? Math.min(a.t, b.t) : a.t || b.t };
    if (x.o || y.o) out.o = x.o || y.o;
    return out;
  }
  function normalizeData(d) {
    var out = { v: 1, best: {}, daily: {}, mine: {}, gone: {}, end: {} }, k;
    if (!d || typeof d !== 'object') return out;
    if (d.end && typeof d.end === 'object') for (k in d.end) if (own(d.end, k) && /^[0-4]$/.test(k)) { var e = num(d.end[k], 0, 1e7); if (e) out.end[k] = e; }
    if (d.best && typeof d.best === 'object') for (k in d.best) if (own(d.best, k) && /^[\w:-]{1,72}$/.test(k)) { var b = normRes(d.best[k]); if (b) out.best[k] = b; }
    if (d.daily && typeof d.daily === 'object') for (k in d.daily) if (own(d.daily, k) && isDay(k)) { var y = normRes(d.daily[k], true); if (y) out.daily[k] = y; }
    if (d.gone && typeof d.gone === 'object') for (k in d.gone) if (own(d.gone, k) && isCode(k)) { var g = num(d.gone[k], 0, 1e11); if (g != null) out.gone[k] = g; }
    if (d.mine && typeof d.mine === 'object') {
      var n = 0;
      for (k in d.mine) {
        if (!own(d.mine, k) || !isCode(k) || n >= 120) continue;
        var c = d.mine[k];
        if (!c || typeof c !== 'object') continue;
        var u = num(c.u, 0, 1e11), o = num(c.o, 1, 999);
        if (u == null || !o) continue;
        out.mine[k] = { o: o, u: u, name: typeof c.name === 'string' ? c.name.slice(0, 40) : '' };
        n++;
      }
    }
    return out;
  }
  // Merge two copies (order doesn't matter): the best result per level and per
  // daily, every saved lot, deletions win over older saves.
  function mergeData(a, b) {
    a = normalizeData(a); b = normalizeData(b);
    var out = { v: 1, best: {}, daily: {}, mine: {}, gone: {}, end: {} }, k;
    [a, b].forEach(function (src) {
      for (k in src.end) out.end[k] = Math.max(out.end[k] || 0, src.end[k]);
      for (k in src.best) out.best[k] = better(out.best[k], src.best[k]);
      for (k in src.daily) out.daily[k] = better(out.daily[k], src.daily[k]);
      for (k in src.gone) out.gone[k] = Math.max(out.gone[k] || 0, src.gone[k]);
    });
    [a, b].forEach(function (src) {
      for (k in src.mine) {
        var c = src.mine[k], o = out.mine[k];
        if (!o || c.u > o.u || (c.u === o.u && c.name > o.name)) out.mine[k] = { o: c.o, u: c.u, name: c.name };
      }
    });
    for (k in out.mine) if (out.gone[k] != null && out.gone[k] >= out.mine[k].u) delete out.mine[k];
    return out;
  }
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function sameData(a, b) { return canon(normalizeData(a)) === canon(normalizeData(b)); }
  // Record a finished level (or a daily, with day) → { stars, first, improved, best }.
  function recordWin(data, key, par, moves, hints, nowS, day) {
    var s = stars(par, moves), rec = { m: moves, h: hints || 0, s: s, t: nowS };
    if (day) rec.o = par;
    var table = day ? data.daily : data.best, id = day || key, old = table[id] || null, nb = better(old, rec);
    table[id] = nb;
    return { stars: s, first: !old, improved: !old || nb.m < old.m || nb.s > old.s || (nb.m === old.m && nb.h < old.h), best: nb };
  }
  function dailyResult(moves, par, hints) {
    return moves + ' moves (opt ' + par + ')' + (hints ? ' · ' + hints + (hints === 1 ? ' hint' : ' hints') : '');
  }

  // ---------- the shipped packs ----------
  // Pack data: { packs: [{ id, name, levels: ['code:par', …] }] }.
  function readPacks(D) {
    var out = [];
    (D && D.packs || []).forEach(function (pk, pi) {
      var p = { id: pk.id, name: pk.name, levels: [] };
      pk.levels.forEach(function (s, li) {
        var m = /^([A-Za-z0-9_-]+):(\d+)$/.exec(s);
        if (!m) return;
        p.levels.push({ id: pk.id + '-' + (li + 1), code: m[1], par: +m[2], pack: pi, idx: li });
      });
      out.push(p);
    });
    return out;
  }

  var api = {
    MIN_N: MIN_N, MAX_N: MAX_N, MAX_CARS: MAX_CARS, TIERS: TIERS, DAILY: DAILY, ENDLESS: ENDLESS,
    exitRow: exitRow, hashStr: hashStr, rng: rng,
    compile: compile, withPos: withPos, cellsOf: cellsOf, checkPuzzle: checkPuzzle,
    keyOf: keyOf, posOf: posOf, fillGrid: fillGrid, slideRange: slideRange, moves: moves, isGoal: isGoal, canMove: canMove,
    KeyTable: KeyTable, Solver: Solver, solve: solve, solvePuzzle: solvePuzzle, analyze: analyze,
    tierOf: tierOf, randomLot: randomLot, hardest: hardest, prune: prune, mutate: mutate, generator: generator, generate: generate, canonical: canonical,
    encode: encode, decode: decode, b64enc: b64enc, b64dec: b64dec,
    stars: stars, dateKey: dateKey, parseDay: parseDay, addDays: addDays, dailySpec: dailySpec, endlessSpec: endlessSpec, streak: streak,
    normalizeData: normalizeData, mergeData: mergeData, sameData: sameData, recordWin: recordWin, dailyResult: dailyResult, readPacks: readPacks
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
})();
