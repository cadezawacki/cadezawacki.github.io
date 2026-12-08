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
  // Remove vehicles the solution doesn't need (the par stays the same). A
  // Pruner does it one vehicle per step() so the browser can time-slice it.
  function Pruner(P, par, r, keep) {
    var order = [];
    for (var i = P.cars.length - 1; i >= 1; i--) order.push(i);
    if (r) for (var s = order.length - 1; s > 0; s--) { var j = rint(r, s + 1), t = order[s]; order[s] = order[j]; order[j] = t; }
    this.order = order; this.o = 0; this.cur = P; this.par = par; this.keep = keep || 0;
  }
  // → true when finished (the result is .cur)
  Pruner.prototype.step = function () {
    var cur = this.cur, order = this.order;
    if (this.o >= order.length || (this.keep && cur.cars.length - 1 <= this.keep)) return true;
    var o = this.o++, idx = order[o];
    if (idx >= cur.cars.length) return this.o >= order.length;
    var Q = { n: cur.n, walls: cur.walls.slice(), cars: cur.cars.filter(function (c, k) { return k !== idx; }) };
    var res = solvePuzzle(Q, { limit: 600000 });
    if (res.status === 'solved' && res.dist === this.par) {
      this.cur = Q;
      for (var z = o + 1; z < order.length; z++) if (order[z] > idx) order[z]--;   // renumber the rest
    }
    return this.o >= order.length;
  };
  function prune(P, par, r, keep) {
    var pr = new Pruner(P, par, r, keep);
    while (!pr.step()) {}
    return pr.cur;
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
    var r = rng(seed), tries = 0, cur = null, curScore = -1, stale = 0, job = null;
    var climb = opt.climb || 0, budget = opt.budget || 20000, limit = opt.limit || (climb ? 40000 : 150000);
    var starts = opt.starts && opt.starts.length ? opt.starts : null, walked = 0, need = opt.walk || 8;
    // Walk mode: start from a known lot in (or near) the band and take random
    // mutations that keep the hardest position inside it; after `walk` of
    // them the lot is a new one. Much faster than climbing from scratch.
    function walkStep() {
      if (!cur || stale >= 60) {
        var src = starts[rint(r, starts.length)];
        cur = { n: src.n, walls: src.walls.slice(), cars: src.cars.map(function (c) { return { h: c.h, len: c.len, r: c.r, c: c.c }; }) };
        stale = 0; walked = 0;
        return null;
      }
      var Q = mutate(cur, r, opt), h = Q ? hardest(Q, limit) : null;
      if (!h || h.moves < opt.lo - 3 || h.moves > opt.hi) { stale++; return null; }   // small dips let it wander
      cur = Q; stale = 0;
      if (++walked < need || h.moves < opt.lo) return null;
      walked = 0;
      return accept(h);
    }
    function finish(P, h) {
      var chk = solvePuzzle(P), C = canonical(P);
      if (chk.status !== 'solved' || chk.dist !== h.moves) return null;
      // Pruned back to a shipped lot: the walk only added spare vehicles.
      // Start again from another one rather than circling this one.
      if (opt.avoid && opt.avoid[encode(C)]) { if (starts) cur = null; return null; }
      return { P: C, moves: h.moves, states: h.states, tries: tries };
    }
    function accept(h) {
      if (h.moves < opt.lo || h.moves > opt.hi) return null;
      if (opt.prune === false) return finish(h.P, h);
      job = { h: h, pr: new Pruner(h.P, h.moves, r, opt.keep || 0) };
      return null;
    }
    function step() {
      if (job) {                                         // pruning a find, one vehicle a step
        if (!job.pr.step()) return null;
        var j = job;
        job = null;
        return finish(j.pr.cur, j.h);
      }
      if (tries >= budget) return { fail: true, tries: tries };
      tries++;
      var h;
      if (starts) return walkStep();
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
    return { seed: 'unjam-daily-' + day, n: 6, cars: [9, 13], trucks: 0.3, walls: [0, 0], lo: d.lo, hi: d.hi, climb: 40, keep: 7, limit: 30000, label: d.label };
  }
  // Endless: one recipe per difficulty.
  var ENDLESS = [
    { n: 6, cars: [6, 10], trucks: 0.25, lo: 4, hi: 10, climb: 0, keep: 5, limit: 30000 },
    { n: 6, cars: [8, 12], trucks: 0.3, lo: 11, hi: 17, climb: 20, keep: 6 },
    { n: 6, cars: [9, 13], trucks: 0.3, walls: [0, 1], lo: 18, hi: 25, climb: 40, keep: 7 },
    { n: 6, cars: [10, 14], trucks: 0.3, walls: [0, 1], lo: 26, hi: 34, climb: 80, keep: 8 },
    { n: 6, cars: [10, 15], trucks: 0.3, walls: [0, 1], lo: 35, hi: 60, climb: 200, keep: 8 }
  ];
  // starts: optional shipped 6×6 lots to walk from (used from Medium up).
  function endlessSpec(tier, seed, starts) {
    tier = Math.max(0, Math.min(ENDLESS.length - 1, tier | 0));
    var e = ENDLESS[tier], o = {};
    for (var k in e) o[k] = e[k];
    o.seed = 'unjam-endless-' + tier + '-' + seed;
    if (tier >= 2 && starts) {
      o.starts = starts.filter(function (s) { return s.P.n === 6 && s.par >= e.lo - 4 && s.par <= e.hi + 6; }).map(function (s) { return s.P; });
      o.avoid = {};
      starts.forEach(function (s) { o.avoid[encode(s.P)] = 1; });
      if (!o.starts.length) { delete o.starts; delete o.avoid; }
    }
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
    tierOf: tierOf, randomLot: randomLot, hardest: hardest, Pruner: Pruner, prune: prune, mutate: mutate, generator: generator, generate: generate, canonical: canonical,
    encode: encode, decode: decode, b64enc: b64enc, b64dec: b64dec,
    stars: stars, dateKey: dateKey, parseDay: parseDay, addDays: addDays, dailySpec: dailySpec, endlessSpec: endlessSpec, streak: streak,
    normalizeData: normalizeData, mergeData: mergeData, sameData: sameData, recordWin: recordWin, dailyResult: dailyResult, readPacks: readPacks
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // UI (browser only)
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('unjam.css');
  var DATA_URL = Cade.asset('unjam-levels.js');

  var PANEL_ID = 'unjam-panel', NAME = 'Unjam';
  var K_DATA = 'cade-unjam-data', K_CUR = 'cade-unjam-cur', K_PREF = 'cade-unjam-prefs', K_DRAFT = 'cade-unjam-draft', K_DAILY = 'cade-unjam-daily', K_SEEN = 'cade-unjam-seen';
  var COLORS = ['blue', 'amber', 'purple', 'green', 'pink', 'orange', 'neutral'];
  var COLOR_NAME = { blue: 'blue', amber: 'yellow', purple: 'purple', green: 'green', pink: 'pink', orange: 'orange', neutral: 'gray' };
  var DIR_NAME = ['up', 'right', 'down', 'left'];
  var HINT_SLICE = 20000, CHECK_LIMIT = 1500000, MAX_BLOCKS = 15;
  var TOOLS = [
    { id: 'h2', label: 'Car', sub: 'across', key: '1' }, { id: 'v2', label: 'Car', sub: 'up–down', key: '2' },
    { id: 'h3', label: 'Truck', sub: 'across', key: '3' }, { id: 'v3', label: 'Truck', sub: 'up–down', key: '4' },
    { id: 'wall', label: 'Block', sub: 'fixed', key: '5' }
  ];
  var S = null;                                   // the live session (one panel at a time)
  var PACKS = null, packLoading = null, data = null, blob = null;
  if (window.__CADE_UNIT__) window.__CADE_UNIT__.unjam = { live: function () { return S; }, api: api };

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function sdel(k) { try { Cade.store.remove(k); } catch (e) {} }
  function readJSON(k, d) { try { var v = sget(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function esc(t) { return Cade.escapeHtml ? Cade.escapeHtml(String(t)) : String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(msg, type) { if (Cade.showToast) Cade.showToast(msg, type || 'info', 2000); }
  function plural(n, w) { return n + ' ' + (n === 1 ? w : w + 's'); }
  function reduced() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function today() { return dateKey(new Date()); }
  function prettyDay(day) { try { return parseDay(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); } catch (e) { return day; } }
  function starHtml(n, of) {
    var h = '';
    for (var i = 0; i < (of || 3); i++) h += '<i class="' + (i < n ? 'on' : '') + '">★</i>';
    return '<span class="uj-stars" aria-label="' + n + ' of 3 stars">' + h + '</span>';
  }
  function svg(p, vb) { return '<svg viewBox="' + (vb || '0 0 24 24') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    bulb: svg('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>'),
    prev: svg('<path d="m15 18-6-6 6-6"/>'),
    next: svg('<path d="m9 18 6-6-6-6"/>'),
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    help: svg('<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.2a3 3 0 0 1 5.6 1c0 2-2.8 2.6-2.8 4.3"/><path d="M12 17.6h.01"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    play: svg('<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>'),
    back: svg('<path d="M10 19l-7-7 7-7"/><path d="M3 12h18"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
    share: svg('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    shuffle: svg('<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/>')
  };

  // ---------- packs: lazy-loaded data file ----------
  function loadScript(url, test) {
    return new Promise(function (res, rej) {
      if (test()) { res(); return; }
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { test() ? res() : rej(new Error('load ' + url)); };
      s.onerror = function () { rej(new Error('load ' + url)); };
      document.head.appendChild(s);
    });
  }
  function ensurePacks() {
    if (PACKS) return Promise.resolve(PACKS);
    if (!packLoading) {
      packLoading = loadScript(DATA_URL, function () { return !!window.__UnjamLevels; }).then(function () {
        PACKS = readPacks(window.__UnjamLevels);
        return PACKS;
      }, function (e) { packLoading = null; throw e; });
    }
    return packLoading;
  }
  // Every shipped lot, decoded once (endless walks start from these).
  var LOTS = null;
  function packLots() {
    if (!PACKS) return null;
    if (!LOTS) {
      LOTS = [];
      PACKS.forEach(function (pk) { pk.levels.forEach(function (l) { var P = decode(l.code); if (!P.err) LOTS.push({ P: P, par: l.par }); }); });
    }
    return LOTS;
  }

  // ---------- progress: synced blob + local shadow ----------
  function saveShadow() { try { sset(K_DATA, JSON.stringify(data)); } catch (e) {} }
  function persist() {
    data = normalizeData(data);
    saveShadow();
    if (blob) { try { blob.set(data); } catch (e) {} }
  }
  function onRemote(remote) {
    var merged = mergeData(data || readJSON(K_DATA, null), remote);
    data = merged;
    if (!sameData(merged, remote)) persist(); else saveShadow();
    if (S && S.ovlKind === 'levels') showOverlay('levels');
  }
  function loadData() {
    if (!blob && Cade.syncedBlob) { try { blob = Cade.syncedBlob('unjam', { onChange: onRemote }); } catch (e) { blob = null; } }
    var shadow = readJSON(K_DATA, null), remote = null;
    try { remote = blob ? blob.get() : null; } catch (e) { remote = null; }
    data = mergeData(shadow, remote);
    if (blob && !sameData(data, remote)) persist(); else saveShadow();
  }
  function bestOf(code) { return data && data.best[code] ? data.best[code] : null; }
  function prefs() { var p = readJSON(K_PREF, null); return p && typeof p === 'object' ? p : {}; }
  function setPref(k, v) { var p = prefs(); p[k] = v; sset(K_PREF, JSON.stringify(p)); }
  // Daily Hub: one line per finished daily in the shared log.
  function dailyLog(day, r) {
    try {
      var L = JSON.parse(sget('cade-daily-log') || '{}') || {};
      if (typeof L !== 'object') L = {};
      (L.unjam = L.unjam && typeof L.unjam === 'object' ? L.unjam : {})[day] = { r: r };
      sset('cade-daily-log', JSON.stringify(L));
    } catch (e) {}
  }

  // ---------- sound: a tiny WebAudio voice, made on a gesture, closed with the panel ----------
  function Snd(on) { this.on = !!on; this.ac = null; }
  Snd.prototype.ensure = function () {
    if (!this.on || this.ac) return;
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ac = new AC(); } catch (e) { this.ac = null; }
  };
  Snd.prototype.tone = function (f, dur, vol, delay, type) {
    if (!this.on) return;
    this.ensure();
    var ac = this.ac;
    if (!ac) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };

  // ---------- the lot (DOM: a handful of absolutely placed vehicles) ----------
  function colorOf(i) { return i === 0 ? 'hero' : COLORS[(i - 1) % COLORS.length]; }
  function carName(i) {
    if (i === 0) return 'your car';
    return 'the ' + COLOR_NAME[colorOf(i)] + ' ' + (S.L.LEN[i] === 3 ? 'truck' : 'car');
  }
  function availWH() {
    var vw = window.innerWidth || 800, vh = window.innerHeight || 700, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw < 600, p = S.panel;
    var w = phone ? vw - 24 - 18 : 404;
    if (p.classList.contains('cade-sized') || p.classList.contains('cade-popped') || p.__snap) {
      var body = p.querySelector('.cade-panel-body');
      if (body && body.clientWidth > 100) w = body.clientWidth - 20;
    }
    var head = p.querySelector('.cade-panel-head'), hh = head ? head.offsetHeight : 40, other = 0, nrow = 0;
    Array.prototype.forEach.call(S.root.children, function (el) {
      if (el === S.stage || el === S.ovl || el === S.live) return;
      if (getComputedStyle(el).display === 'none') return;
      other += el.offsetHeight; nrow++;
    });
    var top = phone ? 48 : 64, h = vh - top - hh - other - nrow * 8 - (phone ? 18 : 28);
    if (p.classList.contains('cade-sized') || p.classList.contains('cade-popped') || p.__snap) {
      var b2 = p.querySelector('.cade-panel-body');
      if (b2 && b2.clientHeight > 100) h = Math.min(h, b2.clientHeight - other - nrow * 8 - 16);
    }
    return [Math.max(220, w), Math.max(200, h)];
  }
  function layout() {
    if (!S) return;
    var n = S.L ? S.L.n : 6, wh = availWH();
    var F = wh[0] >= 380 ? 9 : 7;
    var cs = Math.floor(Math.min((wh[0] - 2 * F) / (n + 0.8), (wh[1] - 2 * F) / n));
    cs = Math.max(26, Math.min(cs, 64));
    var E = Math.round(cs * 0.4), lot = n * cs;
    S.cs = cs; S.F = F; S.E = E; S.gap = Math.max(2, Math.round(cs * 0.065));
    var sw = lot + 2 * F + 2 * E, sh = lot + 2 * F;
    S.root.style.width = Math.max(sw, Math.min(wh[0], 300)) + 'px';
    S.stage.style.width = sw + 'px'; S.stage.style.height = sh + 'px';
    S.curb.style.left = E + 'px'; S.curb.style.width = (lot + 2 * F) + 'px'; S.curb.style.height = sh + 'px';
    S.lotEl.style.left = (E + F) + 'px'; S.lotEl.style.top = F + 'px';
    S.lotEl.style.width = lot + 'px'; S.lotEl.style.height = lot + 'px';
    S.lotEl.style.setProperty('--cs', cs + 'px');
    S.stage.style.setProperty('--cs', cs + 'px');
    var ex = exitRow(n);
    S.gapEl.style.left = (E + F + lot - 1) + 'px'; S.gapEl.style.top = (F + ex * cs + S.gap) + 'px';
    S.gapEl.style.width = (F + 2) + 'px'; S.gapEl.style.height = (cs - 2 * S.gap) + 'px';
    S.apron.style.left = (E + 2 * F + lot) + 'px'; S.apron.style.top = (F + ex * cs) + 'px';
    S.apron.style.width = E + 'px'; S.apron.style.height = cs + 'px';
    placeAll();
  }
  function carXY(i, p) {
    var L = S.L, cs = S.cs, g = S.gap;
    return L.H[i] ? [p * cs + g, L.LINE[i] * cs + g] : [L.LINE[i] * cs + g, p * cs + g];
  }
  function slideMs(d) { return reduced() ? 0 : Math.round(Math.min(230, 95 + 38 * Math.abs(d))); }
  function placeCar(i, p, ms) {
    var el = S.carEls[i];
    if (!el) return;
    var xy = carXY(i, p);
    el.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.2,.75,.25,1)' : 'none';
    el.style.transform = 'translate3d(' + xy[0].toFixed(2) + 'px,' + xy[1].toFixed(2) + 'px,0)';
  }
  function placeAll() {
    if (!S.L) return;
    var cs = S.cs, g = S.gap, i;
    for (i = 0; i < S.carEls.length; i++) {
      var el = S.carEls[i], len = S.L.LEN[i];
      el.style.width = ((S.L.H[i] ? len * cs : cs) - 2 * g) + 'px';
      el.style.height = ((S.L.H[i] ? cs : len * cs) - 2 * g) + 'px';
      el.style.borderRadius = Math.round(cs * 0.2) + 'px';
      if (!(S.won && i === 0)) placeCar(i, S.pos[i], 0);
    }
    for (i = 0; i < S.wallEls.length; i++) {
      var w = S.wallEls[i], c = +w.getAttribute('data-c'), n = S.L.n;
      w.style.transform = 'translate3d(' + ((c % n) * cs + 1) + 'px,' + (((c / n) | 0) * cs + 1) + 'px,0)';
      w.style.width = w.style.height = (cs - 2) + 'px';
    }
    syncSel();
    drawHint();
  }
  // (Re)build the vehicles and blocks for S.P / S.L.
  function buildLot() {
    var lot = S.lotEl;
    S.carEls.forEach(function (el) { el.remove(); });
    S.wallEls.forEach(function (el) { el.remove(); });
    S.carEls = []; S.wallEls = [];
    if (!S.L) return;
    var frag = document.createDocumentFragment(), L = S.L, i;
    for (i = 0; i < L.walls.length; i++) {
      var w = document.createElement('div');
      w.className = 'uj-wall';
      w.setAttribute('data-c', L.walls[i]);
      frag.appendChild(w);
      S.wallEls.push(w);
    }
    for (i = 0; i < L.k; i++) {
      var el = document.createElement('div'), back = i > 0 && (i % 2 === 0);
      el.className = 'uj-car uj-' + (L.H[i] ? 'h' : 'v') + ' uj-l' + L.LEN[i] + ' uj-c-' + colorOf(i) + (back ? ' uj-back' : '');
      el.setAttribute('data-i', i);
      el.innerHTML = '<i></i>';
      frag.appendChild(el);
      S.carEls.push(el);
    }
    lot.insertBefore(frag, S.trackEl);
    S.stage.classList.remove('uj-won');
    layout();
  }

  // ---------- selection, the slide track, hints ----------
  function select(i, quiet) {
    if (!S) return;
    S.sel = i;
    syncSel();
    if (i >= 0 && !quiet) say('Selected ' + carName(i) + (S.L.H[i] ? ', slides left and right' : ', slides up and down'));
  }
  function syncSel() {
    if (!S || !S.L) return;
    for (var j = 0; j < S.carEls.length; j++) S.carEls[j].classList.toggle('uj-sel', j === S.sel);
    var t = S.trackEl, i = S.sel;
    if (i < 0 || i >= S.L.k || (S.won && S.mode === 'play')) { t.style.display = 'none'; return; }
    var rg = slideRange(S.L, S.pos, i, fillGrid(S.L, S.pos, new Uint8Array(S.L.N))), cs = S.cs, len = S.L.LEN[i];
    if (rg[0] === rg[1]) { t.style.display = 'none'; return; }
    var a = rg[0] * cs, b = (rg[1] + len) * cs, line = S.L.LINE[i] * cs;
    t.style.display = '';
    if (S.L.H[i]) { t.style.left = a + 'px'; t.style.top = line + 'px'; t.style.width = (b - a) + 'px'; t.style.height = cs + 'px'; }
    else { t.style.left = line + 'px'; t.style.top = a + 'px'; t.style.width = cs + 'px'; t.style.height = (b - a) + 'px'; }
  }
  function say(t) { if (S && S.live) S.live.textContent = t; }
  // Focus the lot from code (no auto-pick: that is for Tab-ing in).
  function focusLot() {
    if (!S || document.activeElement === S.lotEl) return;
    S.quietFocus = true;
    try { S.lotEl.focus({ preventScroll: true }); } catch (e) {}
    S.quietFocus = false;
  }

  function clearHintShow() {
    if (!S || !S.hintShow) return;
    S.hintShow = null;
    drawHint();
  }
  function cancelHint() {
    if (!S) return;
    clearTimeout(S.hintT);
    S.hintRun = null;
    S.hintShow = null;
    if (S.btn && S.btn.hint) S.btn.hint.classList.remove('uj-busy');
    drawHint();
  }
  function drawHint() {
    if (!S) return;
    var hs = S.hintShow, g = S.ghostEl, ar = S.arrowEl;
    S.carEls.forEach(function (el, j) { el.classList.toggle('uj-hinted', !!hs && j === hs.i); });
    if (!hs || !S.L) { g.style.display = 'none'; ar.style.display = 'none'; return; }
    var i = hs.i, to = carXY(i, hs.to), el = S.carEls[i];
    g.style.display = '';
    g.style.width = el.style.width; g.style.height = el.style.height; g.style.borderRadius = el.style.borderRadius;
    g.style.transform = 'translate3d(' + to[0] + 'px,' + to[1] + 'px,0)';
    // the arrow: from the vehicle's leading edge to where that edge ends up
    var L = S.L, cs = S.cs, len = L.LEN[i], fwd = hs.to > S.pos[i], gp = S.gap, lot = L.n * cs;
    var a0 = fwd ? (S.pos[i] + len) * cs - gp : S.pos[i] * cs + gp, a1 = fwd ? (hs.to + len) * cs - gp : hs.to * cs + gp;
    var sgn = fwd ? 1 : -1, mid = L.LINE[i] * cs + cs / 2, hd = Math.max(6, cs * 0.16);
    a0 += sgn * Math.max(3, cs * 0.06); a1 -= sgn * Math.max(4, cs * 0.1);
    var pt = function (a, c) { return L.H[i] ? (a.toFixed(1) + ' ' + c.toFixed(1)) : (c.toFixed(1) + ' ' + a.toFixed(1)); };
    var line = 'M' + pt(a0, mid) + 'L' + pt(a1, mid), head = 'M' + pt(a1 - sgn * hd, mid - hd * 0.8) + 'L' + pt(a1, mid) + 'L' + pt(a1 - sgn * hd, mid + hd * 0.8);
    ar.setAttribute('viewBox', '0 0 ' + lot + ' ' + lot);
    ar.style.width = ar.style.height = lot + 'px';
    ar.innerHTML = '<path class="uj-arhalo" d="' + line + head + '"/><path class="uj-arline" d="' + line + '"/><path class="uj-arhead" d="' + head + '"/>';
    ar.style.display = '';
  }
  function dirOfMove(i, from, to) { return S.L.H[i] ? (to > from ? 1 : 3) : (to > from ? 2 : 0); }
  function hintIndex(key) {
    var hp = S.hintPath;
    if (!hp) return -1;
    for (var j = 0; j < hp.path.length; j++) if (hp.keys[j] === key) return j;
    return -1;
  }
  function showHint(j) {
    var hp = S.hintPath, mv = hp.path[j], i = mv[0], to = mv[1], left = hp.path.length - j;
    S.hintShow = { key: hp.keys[j], i: i, to: to, left: left };
    S.hints++;
    syncHud();
    drawHint();
    var tap = S.coarse ? 'Tap the outline' : 'Press <b>H</b> again or click the outline';
    setMsg('Slide <b>' + esc(carName(i)) + '</b> ' + DIR_NAME[dirOfMove(i, S.pos[i], to)] + ' · ' + plural(left, 'move') + ' to go. ' + tap + ' to do it.', 'hint');
    say('Hint: slide ' + carName(i) + ' ' + DIR_NAME[dirOfMove(i, S.pos[i], to)] + ', ' + plural(left, 'move') + ' to go');
  }
  function hint() {
    if (!S || S.mode !== 'play' || S.won || S.gen || !S.L) return;
    var key = keyOf(S.L, S.pos);
    if (S.hintShow && S.hintShow.key === key) { applyHint(); return; }
    var j = hintIndex(key);
    if (j >= 0) { showHint(j); return; }
    if (S.hintRun) return;
    var start = new Uint8Array(S.pos), sol = new Solver(S.L, start, { limit: 4e6 });
    S.hintRun = sol;
    S.btn.hint.classList.add('uj-busy');
    setMsg('Looking for the way out…', 'hint');
    (function slice() {
      if (!S || S.hintRun !== sol) return;
      var st = sol.run(HINT_SLICE);
      if (st === 'running') { S.hintT = setTimeout(slice, 0); return; }
      S.hintRun = null;
      S.btn.hint.classList.remove('uj-busy');
      if (st !== 'solved' || !sol.path.length) { setMsg(st === 'limit' ? 'This lot is too big for a hint right now.' : 'No way out from here — try Undo.', 'warn'); return; }
      var keys = [keyOf(S.L, start)], p = new Uint8Array(start);
      sol.path.forEach(function (m) { p[m[0]] = m[1]; keys.push(keyOf(S.L, p)); });
      S.hintPath = { keys: keys, path: sol.path };
      if (keyOf(S.L, S.pos) === keys[0]) showHint(0); else baseMsg();
    })();
  }
  function applyHint() {
    var hs = S.hintShow;
    if (!hs) return;
    doMove(hs.i, hs.to);
  }

  // ---------- messages + HUD ----------
  function setMsg(html, kind) {
    S.msgEl.className = 'uj-msg' + (kind ? ' uj-m-' + kind : '');
    S.msgEl.innerHTML = html || '';
  }
  function baseMsg() {
    if (!S) return;
    if (S.mode === 'edit') return;
    var r = S.ref;
    if (!r) { setMsg(''); return; }
    if (S.won) { setMsg('Unjammed in ' + plural(S.hist.length, 'move') + '.', 'good'); return; }
    if (!S.hist.length) {
      var tip = r.kind === 'pack' && r.pack === 0 && r.idx < 3
        ? (S.coarse ? 'Drag a vehicle along its lane to clear the row, then drive <b>your car</b> out on the right.' : 'Drag a vehicle (or pick one with <b>Tab</b> and slide it with the arrows) to clear the row; drive <b>your car</b> out on the right.')
        : r.kind === 'daily' ? 'Today’s lot · par ' + r.par + '. Everyone gets the same one.'
          : r.kind === 'test' ? 'Testing your lot · par ' + r.par + '.'
            : 'Clear a lane for <b>your car</b> · par ' + r.par + '.';
      setMsg(tip, 'tip');
      return;
    }
    var over = S.hist.length - r.par;
    setMsg(over < 0 ? plural(-over, 'move') + ' under par so far.' : over === 0 ? 'At par — the exit had better be clear.' : plural(over, 'move') + ' over par.', '');
  }
  function refTitle(r) {
    if (!r) return ['', ''];
    var size = S.L && S.L.n !== 6 ? ' · ' + S.L.n + '×' + S.L.n : '';
    if (r.kind === 'pack') return [PACKS[r.pack].name + size, 'Lot ' + (r.idx + 1) + '<span class="uj-of">/' + PACKS[r.pack].levels.length + '</span>'];
    if (r.kind === 'daily') return ['Daily · ' + (dailySpec(r.day).label) + size, prettyDay(r.day)];
    if (r.kind === 'endless') return ['Endless' + size, TIERS[r.tier].name];
    if (r.kind === 'test') return ['Editor test' + size, 'Your lot'];
    return ['My lots' + size, esc(r.name || 'Untitled lot')];
  }
  function syncHud() {
    if (!S) return;
    var r = S.ref, t = refTitle(r), playing = S.mode === 'play';
    S.hudK.textContent = t[0];
    S.hudV.innerHTML = t[1] || '&nbsp;';
    S.hudMoves.textContent = r ? S.hist.length : '–';
    S.hudPar.textContent = r ? r.par : '–';
    S.hudHints.textContent = S.hints;
    S.hudHintsBox.style.display = S.hints ? '' : 'none';
    var over = r && S.hist.length > r.par;
    S.hudMoves.parentNode.classList.toggle('uj-over', !!over);
    var dis = function (b, off) { if (b) { b.disabled = !!off; } };
    var busy = !!S.gen || !S.L || !r;
    dis(S.btn.undo, busy || !playing || S.won || (!S.hist.length && !S.undoRestart));
    dis(S.btn.redo, busy || !playing || S.won || !S.fut.length);
    dis(S.btn.restart, busy || !playing || (!S.hist.length && !S.won));
    dis(S.btn.hint, busy || !playing || S.won);
    var pk = r && r.kind === 'pack';
    S.btn.prev.style.display = pk ? '' : 'none';
    S.btn.next.style.display = pk || (r && r.kind === 'endless') ? '' : 'none';
    S.btn.back.style.display = r && r.kind === 'test' ? '' : 'none';
    dis(S.btn.prev, !pk || r.idx === 0);
    dis(S.btn.next, pk && r.idx >= PACKS[r.pack].levels.length - 1);
    S.btn.next.title = r && r.kind === 'endless' ? 'New lot (N)' : 'Next lot (N)';
    S.btn.next.setAttribute('aria-label', S.btn.next.title);
  }

  // ---------- playing ----------
  function setPuzzle(P) {
    S.P = P;
    S.L = compile(P);
    S.pos = new Uint8Array(S.L.start);
  }
  function startLevel(ref, resume) {
    cancelHint(); cancelGen(); clearTimeout(S.winT);
    var P = decode(ref.code);
    if (P.err) { toast('That lot can’t be read: ' + P.err, 'error'); return false; }
    var leaveEdit = S.mode === 'edit';
    S.mode = 'play';
    S.ref = ref;
    setPuzzle(P);
    S.hist = []; S.fut = []; S.hints = 0; S.won = false; S.sel = -1; S.hintPath = null; S.undoRestart = null;
    if (resume && Array.isArray(resume.h)) {
      for (var j = 0; j < resume.h.length && j < 2000; j++) {
        var m = resume.h[j];
        if (!Array.isArray(m) || S.pos[m[0]] !== m[1] || !canMove(S.L, S.pos, m[0], m[2])) break;
        if (m[0] === 0 && m[2] === S.L.n - 2) break;
        S.pos[m[0]] = m[2]; S.hist.push([m[0], m[1], m[2]]);
      }
      S.hints = num(resume.n, 0, 1e4) || 0;
    }
    S.root.classList.toggle('uj-editing', false);
    S.root.classList.remove('uj-building');
    if (leaveEdit) syncMode();
    buildLot();
    syncHud();
    baseMsg();
    saveCur();
    if (!S.coarse) { focusLot(); }
    return true;
  }
  function saveCur() {
    clearTimeout(S.curT);
    var s = S;
    S.curT = setTimeout(function () { writeCur(s); }, 300);
  }
  function writeCur(s) {
    if (!s || !s.ref || s.ref.kind === 'test' || s.mode !== 'play') return;
    if (s.won) { sdel(K_CUR); return; }
    var r = s.ref, o = { kind: r.kind, code: r.code, par: r.par, h: s.hist, n: s.hints };
    if (r.kind === 'pack') { o.pack = r.pack; o.idx = r.idx; }
    if (r.kind === 'daily') o.day = r.day;
    if (r.kind === 'endless') o.tier = r.tier;
    if (r.kind === 'mine') o.name = r.name || '';
    try { sset(K_CUR, JSON.stringify(o)); } catch (e) {}
  }
  function doMove(i, to) {
    if (!S || S.won || !S.L) return false;
    var from = S.pos[i];
    if (!canMove(S.L, S.pos, i, to)) return false;
    placeCar(i, to, slideMs(to - from));
    commit(i, from, to);
    return true;
  }
  function commit(i, from, to) {
    S.pos[i] = to;
    if (S.mode === 'edit') { edSlid(); return; }
    S.undoRestart = null;
    var top = S.hist[S.hist.length - 1];
    if (top && top[0] === i) { top[2] = to; if (top[1] === to) S.hist.pop(); }   // one vehicle, one slide
    else S.hist.push([i, from, to]);
    S.fut = [];
    S.snd.tone(i === 0 ? 523 : 392, 0.06, 0.035);
    afterMove();
    if (i === 0 && to === S.L.n - 2) win();
  }
  function afterMove() {
    if (S.hintShow && keyOf(S.L, S.pos) !== S.hintShow.key) S.hintShow = null;
    drawHint();
    syncSel();
    syncHud();
    baseMsg();
    saveCur();
  }
  function doUndo() {
    if (!S || S.mode !== 'play' || S.won || S.gen) return;
    if (!S.hist.length) {
      var u = S.undoRestart;
      if (!u) return;
      S.undoRestart = null;
      S.hist = u.hist; S.fut = u.fut; S.pos = u.pos;
      for (var j = 0; j < S.L.k; j++) placeCar(j, S.pos[j], slideMs(2));
      afterMove();
      return;
    }
    var m = S.hist.pop();
    S.fut.push(m);
    S.pos[m[0]] = m[1];
    placeCar(m[0], m[1], slideMs(m[2] - m[1]));
    S.snd.tone(330, 0.05, 0.03);
    afterMove();
    say('Undo: ' + plural(S.hist.length, 'move'));
  }
  function doRedo() {
    if (!S || S.mode !== 'play' || S.won || !S.fut.length) return;
    var m = S.fut.pop();
    S.hist.push(m);
    S.pos[m[0]] = m[2];
    placeCar(m[0], m[2], slideMs(m[2] - m[1]));
    afterMove();
    if (m[0] === 0 && m[2] === S.L.n - 2) win();
  }
  function doRestart() {
    if (!S || S.mode !== 'play' || !S.ref || S.gen) return;
    if (S.won) { startLevel(S.ref); return; }
    if (!S.hist.length) return;
    S.undoRestart = { hist: S.hist, fut: S.fut, pos: new Uint8Array(S.pos) };
    S.hist = []; S.fut = [];
    S.pos = new Uint8Array(S.L.start);
    for (var j = 0; j < S.L.k; j++) placeCar(j, S.pos[j], slideMs(2));
    afterMove();
    setMsg('Back to the start. <b>Undo</b> brings your moves back.', 'tip');
  }
  function win() {
    S.won = true;
    S.sel = -1;
    S.hintShow = null;
    drawHint(); syncSel();
    var el = S.carEls[0], xy = carXY(0, S.L.n + 0.7), rm = reduced();
    el.classList.add('uj-out');
    S.stage.classList.add('uj-won');
    // let the snap land, then drive out through the gap
    setTimeout(function () {
      if (!S || !S.won || S.carEls[0] !== el) return;
      el.style.transition = rm ? 'opacity 160ms linear' : 'transform 520ms cubic-bezier(.55,0,.8,.4), opacity 300ms linear 300ms';
      el.style.transform = 'translate3d(' + xy[0] + 'px,' + xy[1] + 'px,0)';
      el.style.opacity = '0';
    }, rm ? 0 : 150);
    S.snd.tone(659, 0.12, 0.05); S.snd.tone(880, 0.18, 0.05, 0.12);
    var r = S.ref, moves = S.hist.length, rec = { moves: moves, par: r.par, hints: S.hints, stars: stars(r.par, moves) };
    if (r.kind === 'daily') {
      var res = recordWin(data, null, r.par, moves, S.hints, nowS(), r.day);
      rec.first = res.first; rec.improved = res.improved && !res.first; rec.streak = streak(data.daily, today());
      dailyLog(r.day, dailyResult(res.best.m, r.par, res.best.h));
      persist();
    } else if (r.kind === 'endless') {
      data.end[r.tier] = (data.end[r.tier] || 0) + 1;
      rec.count = data.end[r.tier];
      persist();
    } else if (r.kind === 'pack' || r.kind === 'mine') {
      var w = recordWin(data, r.code, r.par, moves, S.hints, nowS());
      rec.first = w.first; rec.improved = w.improved && !w.first; rec.best = w.best;
      persist();
    }
    sdel(K_CUR);
    syncHud(); baseMsg();
    say('Unjammed in ' + plural(moves, 'move') + ', par ' + r.par + ', ' + rec.stars + ' stars');
    clearTimeout(S.winT);
    S.winT = setTimeout(function () { if (S && S.won) showOverlay('win', rec); }, rm ? 220 : 760);
  }
  function goPack(pi, li) {
    if (!PACKS || !PACKS[pi] || li < 0 || li >= PACKS[pi].levels.length) return;
    var l = PACKS[pi].levels[li];
    showOverlay(null);
    startLevel({ kind: 'pack', pack: pi, idx: li, code: l.code, par: l.par });
  }
  function firstOpen() {
    for (var p = 0; p < PACKS.length; p++) for (var l = 0; l < PACKS[p].levels.length; l++) if (!bestOf(PACKS[p].levels[l].code)) return [p, l];
    return [0, 0];
  }
  function nextLevel() {
    var r = S.ref;
    if (!r) return;
    if (r.kind === 'pack') {
      if (r.idx + 1 < PACKS[r.pack].levels.length) goPack(r.pack, r.idx + 1);
      else if (r.pack + 1 < PACKS.length) goPack(r.pack + 1, 0);
      else showOverlay('levels');
    } else if (r.kind === 'endless') newEndless(r.tier);
    else if (r.kind === 'test') backToEditor();
    else showOverlay('levels');
  }

  // ---------- generated lots (daily, endless), time-sliced ----------
  function cancelGen() {
    if (!S) return;
    clearTimeout(S.genT);
    S.gen = null;
    S.root.classList.remove('uj-building');
  }
  function startGen(spec, label, done) {
    cancelHint(); cancelGen();
    showOverlay(null);
    var step = generator(spec.seed, spec), t0 = now(), tick;
    S.gen = tick = function () {
      if (!S || S.gen !== tick) return;
      if (isMin() || document.hidden) { S.genT = setTimeout(tick, 300); return; }
      var t = now(), res = null;
      while (!res && now() - t < 12) res = step();
      if (!res) {
        S.busyEl.innerHTML = '<span class="uj-spin" aria-hidden="true"></span><span>' + esc(label) + '</span><em>' + Math.round((now() - t0) / 100) / 10 + ' s</em>';
        S.genT = setTimeout(tick, 0);
        return;
      }
      S.gen = null;
      S.root.classList.remove('uj-building');
      done(res);
    };
    S.mode = 'play';
    S.root.classList.add('uj-building');
    S.busyEl.innerHTML = '<span class="uj-spin" aria-hidden="true"></span><span>' + esc(label) + '</span>';
    syncHud();
    setMsg('Every lot is built here and solved exactly, so par is the true minimum.', 'tip');
    S.genT = setTimeout(tick, 40);
  }
  function openDaily() {
    var day = today(), c = readJSON(K_DAILY, null);
    showOverlay(null);
    if (S.mode === 'edit') leaveEditor();
    var go = function (code, par) {
      var cur = readJSON(K_CUR, null);
      startLevel({ kind: 'daily', day: day, code: code, par: par }, cur && cur.kind === 'daily' && cur.day === day && cur.code === code ? cur : null);
    };
    if (c && c.day === day && typeof c.code === 'string' && !decode(c.code).err && c.par > 0) { go(c.code, c.par); return; }
    var spec = dailySpec(day);
    startGen(spec, 'Building today’s lot…', function (res) {
      if (res.fail) {                                  // never seen; a second seed keeps it deterministic
        spec.seed += '#2'; spec.budget = 60000;
        res = generate(spec.seed, spec);
      }
      var code = encode(res.P);
      sset(K_DAILY, JSON.stringify({ day: day, code: code, par: res.moves }));
      go(code, res.moves);
    });
  }
  function newEndless(tier) {
    tier = Math.max(0, Math.min(4, tier | 0));
    setPref('tier', tier);
    showOverlay(null);
    if (S.mode === 'edit') leaveEditor();
    var seed = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), spec = endlessSpec(tier, seed, packLots());
    startGen(spec, 'Building a' + (tier === 4 || tier === 1 ? 'n ' : ' ') + TIERS[tier].name + ' lot…', function (res) {
      if (res.fail) { toast('Couldn’t build a lot that hard this time — try again.', 'error'); syncHud(); baseMsg(); return; }
      startLevel({ kind: 'endless', tier: tier, code: encode(res.P), par: res.moves });
    });
  }

  // ---------- pointer: drag a vehicle, tap to select / tap a square to send it there ----------
  function rub(x) { return x / (1 + x * 5) * 0.6; }
  function lotXY(e) {
    var r = S.lotEl.getBoundingClientRect();
    return [(e.clientX - r.left) / S.cs, (e.clientY - r.top) / S.cs];
  }
  function onDown(e) {
    if (!S || !S.L || S.ovlKind || S.gen || (e.button && e.button !== 0)) return;
    if (S.ptr) return;
    var t = e.target, carEl = t.closest ? t.closest('.uj-car') : null, i = carEl ? +carEl.getAttribute('data-i') : -1;
    var d = { id: e.pointerId, sx: e.clientX, sy: e.clientY, car: i, moved: false, ghost: !!(t.closest && t.closest('.uj-ghost')), xy: lotXY(e) };
    if (S.mode === 'play' && S.won) return;
    if (i >= 0) {
      var rg = slideRange(S.L, S.pos, i, fillGrid(S.L, S.pos, new Uint8Array(S.L.N)));
      d.lo = rg[0]; d.hi = rg[1]; d.p0 = S.pos[i]; d.f = d.p0; d.v = 0; d.lt = e.timeStamp; d.lf = d.p0;
      d.exit = S.mode === 'play' && i === 0 && rg[1] === S.L.n - 2;
    }
    S.ptr = d;
    try { S.lotEl.setPointerCapture(e.pointerId); } catch (er) {}
    if (!S.coarse) { focusLot(); }
    S.snd.ensure();
    e.preventDefault();
  }
  function onMove(e) {
    var d = S && S.ptr;
    if (!d || d.id !== e.pointerId) return;
    var dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.abs(dx) + Math.abs(dy) < (e.pointerType === 'mouse' ? 4 : 7)) return;
      d.moved = true;
      if (d.car < 0) return;
      S.carEls[d.car].classList.add('uj-drag');
      if (S.sel !== d.car) select(d.car, true);
      if (S.hintShow && S.hintShow.i !== d.car) clearHintShow();
    }
    if (d.car < 0) return;
    var i = d.car, f = d.p0 + (S.L.H[i] ? dx : dy) / S.cs, hi = d.hi + (d.exit ? 0.6 : 0);
    if (f < d.lo) f = d.lo - rub(d.lo - f);
    else if (f > hi) f = hi + rub(f - hi);
    var dt = e.timeStamp - d.lt;
    if (dt > 0) { d.v = d.v * 0.6 + 0.4 * (f - d.lf) / dt; d.lt = e.timeStamp; d.lf = f; }
    d.f = f;
    if (!S.raf) S.raf = requestAnimationFrame(dragFrame);
  }
  function dragFrame() {
    if (!S) return;
    S.raf = 0;
    var d = S.ptr;
    if (d && d.moved && d.car >= 0) placeCar(d.car, d.f, 0);
  }
  function onUp(e) {
    var d = S && S.ptr;
    if (!d || d.id !== e.pointerId) return;
    S.ptr = null;
    try { S.lotEl.releasePointerCapture(e.pointerId); } catch (er) {}
    if (!d.moved) { if (e.type !== 'pointercancel') onTap(d); return; }
    if (d.car < 0) return;
    var i = d.car;
    S.carEls[i].classList.remove('uj-drag');
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (e.type === 'pointercancel') { placeCar(i, d.p0, slideMs(d.f - d.p0)); return; }
    if (e.timeStamp - d.lt > 80) d.v = 0;                  // held still before letting go
    var proj = d.f + Math.max(-1.2, Math.min(1.2, d.v * 70)), to = Math.round(Math.max(d.lo, Math.min(d.hi, proj)));
    if (d.exit && d.f > d.hi - 0.35) to = d.hi;          // a push toward the gap drives out
    placeCar(i, to, slideMs(to - d.f));
    if (to !== d.p0) commit(i, d.p0, to);
    else if (S.mode === 'play') syncSel();
  }
  function onTap(d) {
    if (S.mode === 'edit') { edTap(d); return; }
    if (S.won) return;
    if (d.ghost && S.hintShow) { applyHint(); return; }
    if (d.car >= 0) { select(S.sel === d.car ? -1 : d.car); return; }
    var i = S.sel;
    if (i < 0) return;
    // a tap on an empty square in the selected vehicle's lane sends it there
    var cx = Math.floor(d.xy[0]), cy = Math.floor(d.xy[1]), L = S.L, along = L.H[i] ? cx : cy, across = L.H[i] ? cy : cx;
    if (across === L.LINE[i]) {
      var rg = slideRange(L, S.pos, i, fillGrid(L, S.pos, new Uint8Array(L.N))), len = L.LEN[i];
      var to = along < S.pos[i] ? along : along - len + 1;
      if (to >= rg[0] && to <= rg[1] && to !== S.pos[i]) { doMove(i, to); return; }
    }
    select(-1);
  }

  // ---------- keyboard ----------
  function center(i) { var L = S.L, p = S.pos[i] + L.LEN[i] / 2, l = L.LINE[i] + 0.5; return L.H[i] ? [p, l] : [l, p]; }
  function selectToward(dir) {
    var c = center(S.sel), best = -1, bs = Infinity, ux = [0, 1, 0, -1][dir], uy = [-1, 0, 1, 0][dir];
    for (var j = 0; j < S.L.k; j++) {
      if (j === S.sel) continue;
      var o = center(j), dx = o[0] - c[0], dy = o[1] - c[1], along = dx * ux + dy * uy, perp = Math.abs(dx * uy - dy * ux);
      if (along <= 0.25) continue;
      var sc = along + perp * 1.6;
      if (sc < bs) { bs = sc; best = j; }
    }
    if (best >= 0) select(best);
  }
  function arrow(dir, shift) {
    if (!S.L || (S.mode === 'play' && S.won)) return;
    if (S.sel < 0 || S.sel >= S.L.k) { select(0); return; }
    var i = S.sel, h = S.L.H[i], along = h ? (dir === 1 || dir === 3) : (dir === 0 || dir === 2);
    if (!along) { selectToward(dir); return; }
    var sgn = dir === 1 || dir === 2 ? 1 : -1, rg = slideRange(S.L, S.pos, i, fillGrid(S.L, S.pos, new Uint8Array(S.L.N)));
    var to = shift ? (sgn > 0 ? rg[1] : rg[0]) : S.pos[i] + sgn;
    if (to < rg[0] || to > rg[1] || to === S.pos[i]) { bump(i, sgn); return; }
    S.snd.ensure();
    doMove(i, to);
  }
  function bump(i, sgn) {
    if (reduced()) return;
    var p = S.pos[i];
    placeCar(i, p + sgn * 0.08, 60);
    setTimeout(function () { if (S && S.carEls[i] && !S.ptr) placeCar(i, S.pos[i], 110); }, 70);
  }
  function tabCar(back) {
    var k = S.L.k, i = S.sel < 0 ? (back ? k : -1) : S.sel, j = i + (back ? -1 : 1);
    if (j < 0 || j >= k) return false;
    select(j);
    return true;
  }
  function onKey(e) {
    if (!S || isMin() || !S.panel.isConnected) return;
    var p = S.panel, tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
    if (typing && !p.contains(tg)) return;
    var ae = document.activeElement;
    if (ae && ae !== document.body && !p.contains(ae)) return;   // another panel or field has the keyboard
    var k = e.key;
    if (k === 'Escape') {
      if (typing) { try { tg.blur(); } catch (er) {} }
      e.preventDefault(); e.stopPropagation();
      escape();
      return;
    }
    if (typing) { if (k === 'Enter' && tg.classList.contains('uj-in')) { e.preventDefault(); doImport(false); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (S.mode === 'play' && !S.ovlKind && (k === 'z' || k === 'Z')) { e.preventDefault(); e.stopPropagation(); e.shiftKey ? doRedo() : doUndo(); }
      else if (S.mode === 'play' && !S.ovlKind && (k === 'y' || k === 'Y')) { e.preventDefault(); e.stopPropagation(); doRedo(); }
      return;
    }
    var lk = k.length === 1 ? k.toLowerCase() : k, handled = true;
    if (S.ovlKind) {
      if (S.ovlKind === 'win' && (k === 'Enter' || lk === 'n') && !(ae && ae.tagName === 'BUTTON' && S.ovl.contains(ae))) { var nb = S.ovl.querySelector('[data-w="next"]'); if (nb) nb.click(); }
      else if (lk === 'l') showOverlay(S.ovlKind === 'levels' ? null : 'levels');
      else if (lk === 'd' && S.ovlKind === 'levels') openDaily();
      else if (lk === 'e' && S.ovlKind === 'levels') openEditor(null);
      else if (lk === '?' && S.ovlKind === 'help') showOverlay(null);
      else if (S.ovlKind === 'win' && lk === 'r') { showOverlay(null); startLevel(S.ref); }
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (S.gen && lk !== 'l' && lk !== '?' && k !== 'Tab') return;
    if (k === 'Tab') {
      if (ae === S.lotEl && S.L && tabCar(e.shiftKey)) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (S.mode === 'edit') {
      var tool = null;
      TOOLS.forEach(function (t) { if (t.key === k) tool = t.id; });
      if (tool) { S.ed.tool = tool; edSyncTools(); }
      else if (k.indexOf('Arrow') === 0) arrow(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(k), e.shiftKey);
      else if ((k === 'Delete' || k === 'Backspace') && S.sel > 0) edRemoveCar(S.sel);
      else if (lk === 't') edTest();
      else if (lk === '?') showOverlay('help');
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    switch (lk) {
      case 'ArrowUp': arrow(0, e.shiftKey); break;
      case 'ArrowRight': arrow(1, e.shiftKey); break;
      case 'ArrowDown': arrow(2, e.shiftKey); break;
      case 'ArrowLeft': arrow(3, e.shiftKey); break;
      case 'z': case 'u': case 'Backspace': doUndo(); break;
      case 'y': doRedo(); break;
      case 'r': doRestart(); break;
      case 'h': hint(); break;
      case 'l': showOverlay('levels'); break;
      case 'e': openEditor(null); break;
      case 'd': openDaily(); break;
      case 'n': if (S.ref && (S.ref.kind === 'pack' || S.ref.kind === 'endless')) nextLevel(); break;
      case 'p': if (S.ref && S.ref.kind === 'pack') goPack(S.ref.pack, S.ref.idx - 1); break;
      case 'm': toggleSound(); break;
      case '?': showOverlay('help'); break;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  function escape() {
    if (S.ovlKind) { var was = S.ovlKind; showOverlay(null); if (was === 'win' && S.ref && S.ref.kind === 'test') backToEditor(); return; }
    if (S.hintShow) { clearHintShow(); baseMsg(); return; }
    if (S.sel >= 0) { select(-1); return; }
    if (S.mode === 'edit') { leaveEditor(); return; }
    if (S.ref && S.ref.kind === 'test') { backToEditor(); return; }
    closePanel();
  }

  // ---------- cards over the game ----------
  function showOverlay(kind, arg) {
    if (!S) return;
    S.ovlKind = kind || null;
    S.hdr.levels.setAttribute('aria-pressed', kind === 'levels' ? 'true' : 'false');
    S.hdr.help.setAttribute('aria-pressed', kind === 'help' ? 'true' : 'false');
    if (!kind) {
      S.ovl.style.display = 'none'; S.ovl.innerHTML = ''; S.root.classList.remove('uj-dim');
      if (!S.coarse && S.mode === 'play') { focusLot(); }
      return;
    }
    var h = kind === 'levels' ? levelsCard() : kind === 'win' ? winCard(arg) : kind === 'help' ? helpCard()
      : kind === 'share' ? shareCard(arg) : kind === 'import' ? importCard(arg) : '';
    S.ovl.innerHTML = h;
    S.ovl.style.display = '';
    S.ovl.scrollTop = 0;
    S.root.classList.add('uj-dim');
    var f = S.ovl.querySelector('[data-focus]');
    if (kind === 'import') { var inp = S.ovl.querySelector('.uj-in'); if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30); }
    else if (f && !S.coarse) { try { f.focus({ preventScroll: true }); } catch (e) {} }
    if (kind === 'levels' && !PACKS && S.packErr && Date.now() - (S.packTry || 0) > 5000) {      // try again (back online?)
      S.packTry = Date.now();
      ensurePacks().then(function () { if (S && S.ovlKind === 'levels') showOverlay('levels'); }, function () { if (S) { S.packErr = true; if (S.ovlKind === 'levels') showOverlay('levels'); } });
    }
    if (kind === 'levels') { var cur = S.ovl.querySelector('.uj-tile.cur'); if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ block: 'nearest' }); } catch (e) {} } }
  }
  function packStats(pk) {
    var solved = 0, st = 0;
    pk.levels.forEach(function (l) { var b = bestOf(l.code); if (b) { solved++; st += b.s; } });
    return { solved: solved, stars: st };
  }
  function levelsCard() {
    var day = today(), dr = data.daily[day], spec = dailySpec(day), stk = streak(data.daily, day), tier = prefs().tier;
    tier = tier >= 0 && tier <= 4 ? tier : 1;
    var openPack = S.openPack != null ? S.openPack : S.ref && S.ref.kind === 'pack' ? S.ref.pack : -1;
    var tot = 0, max = 0, h = '<div class="uj-card uj-levels" role="dialog" aria-label="Lots">';
    if (PACKS) PACKS.forEach(function (pk) { tot += packStats(pk).stars; max += pk.levels.length * 3; });
    h += '<div class="uj-lhead"><span class="uj-ctitle">Lots</span>' + (PACKS ? '<span class="uj-ltot" title="Stars in the packs">★ ' + tot + '<span class="uj-of">/' + max + '</span></span>' : '') +
      '<button type="button" class="uj-x" data-ovl="close" aria-label="Close (Esc)" title="Close (Esc)">×</button></div>';
    // today
    h += '<section class="uj-sec"><div class="uj-sech"><span class="uj-k">Today</span>' + (stk ? '<span class="uj-streak">' + plural(stk, 'day') + ' streak</span>' : '') + '</div>' +
      '<button type="button" class="uj-daily' + (dr ? ' done' : '') + '" data-go="daily" data-focus>' +
      '<span class="uj-dl"><b>Daily lot</b><span>' + esc(prettyDay(day)) + ' · ' + spec.label + '</span></span>' +
      (dr ? '<span class="uj-dr">' + starHtml(dr.s) + '<span>' + dr.m + ' moves · par ' + (dr.o || '–') + '</span></span>' : '<span class="uj-dgo">Play ' + IC.next + '</span>') +
      '</button></section>';
    // endless
    h += '<section class="uj-sec"><div class="uj-sech"><span class="uj-k">Endless</span><span class="uj-sub">' + (data.end[tier] ? plural(data.end[tier], 'lot') + ' cleared' : 'a fresh lot every time') + '</span></div>' +
      '<div class="uj-endless"><div class="uj-seg" role="radiogroup" aria-label="Difficulty">' + TIERS.map(function (t, i) {
        return '<button type="button" role="radio" aria-checked="' + (i === tier) + '" class="' + (i === tier ? 'on' : '') + '" data-tier="' + i + '" title="' + t.name + ' · ' + (i === 4 ? t.lo + '+' : t.lo + '–' + t.hi) + ' moves">' + t.name + '</button>';
      }).join('') + '</div><button type="button" class="uj-go2" data-go="endless">' + IC.shuffle + ' New</button></div></section>';
    // packs
    h += '<section class="uj-sec"><div class="uj-sech"><span class="uj-k">Packs</span><span class="uj-sub">par is the proven minimum</span></div>';
    if (!PACKS) h += '<p class="uj-note">' + (S.packErr ? 'The packs couldn’t load (offline?). The daily, endless lots and the editor work without them.' : 'Loading the packs…') + '</p>';
    else PACKS.forEach(function (pk, pi) {
      var st = packStats(pk), open = pi === openPack, pct = pk.levels.length ? Math.round(st.solved / pk.levels.length * 100) : 0, t = TIERS[pi];
      h += '<div class="uj-pack' + (open ? ' open' : '') + '"><button type="button" class="uj-phead" data-pack="' + pi + '" aria-expanded="' + open + '">' +
        '<span class="uj-pn"><b>' + esc(pk.name) + '</b><span>' + (pi === 4 ? t.lo + '+' : t.lo + '–' + t.hi) + ' moves</span></span>' +
        '<span class="uj-pbar" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<span class="uj-pc">' + st.solved + '<span class="uj-of">/' + pk.levels.length + '</span></span>' +
        '<span class="uj-ps">★ ' + st.stars + '</span></button>';
      if (open) {
        h += '<div class="uj-tiles">' + pk.levels.map(function (l, li) {
          var b = bestOf(l.code), cur = S.ref && S.ref.kind === 'pack' && S.ref.pack === pi && S.ref.idx === li, P = decode(l.code);
          var big = P.n !== 6 ? '<span class="uj-tsz">' + P.n + '×' + P.n + '</span>' : '', wl = P.walls && P.walls.length ? '<span class="uj-twl" title="Has blocks"></span>' : '';
          return '<button type="button" class="uj-tile' + (b ? ' done' : '') + (cur ? ' cur' : '') + '" data-lv="' + pi + ':' + li + '" title="Lot ' + (li + 1) + ' · par ' + l.par + (b ? ' · best ' + b.m : '') + '">' +
            big + wl + '<span class="uj-tn">' + (li + 1) + '</span>' + (b ? starHtml(b.s) : '<span class="uj-tpar">' + l.par + '</span>') + '</button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    });
    h += '</section>';
    // my lots
    var mine = Object.keys(data.mine).sort(function (a, b) { return data.mine[b].u - data.mine[a].u; });
    h += '<section class="uj-sec"><div class="uj-sech"><span class="uj-k">My lots</span><span class="uj-sub">' + (mine.length ? plural(mine.length, 'lot') : '') + '</span></div>';
    if (!mine.length) h += '<p class="uj-note">Build your own lot in the editor — it checks the lot can be solved and works out par — or paste a code a friend shared.</p>';
    else h += '<ul class="uj-mylist">' + mine.map(function (code) {
      var m = data.mine[code], b = bestOf(code), P = decode(code);
      return '<li><button type="button" class="uj-myplay" data-mine="' + code + '"><span class="uj-myname">' + esc(m.name || 'Untitled lot') + '</span>' +
        '<span class="uj-mymeta">' + (P.n || 6) + '×' + (P.n || 6) + ' · par ' + m.o + (b ? ' · best ' + b.m + ' ' + starHtml(b.s) : '') + '</span></button>' +
        '<button type="button" class="uj-mini" data-medit="' + code + '" title="Edit a copy" aria-label="Edit a copy">' + IC.edit + '</button>' +
        '<button type="button" class="uj-mini" data-mshare="' + code + '" title="Share" aria-label="Share">' + IC.share + '</button>' +
        '<button type="button" class="uj-mini" data-mdel="' + code + '" title="Delete" aria-label="Delete">' + IC.trash + '</button></li>';
    }).join('') + '</ul>';
    h += '<div class="uj-wbtns"><button type="button" class="uj-b2" data-go="editor">' + IC.plus + ' New lot</button><button type="button" class="uj-b2" data-go="import">Import code</button></div></section>';
    return h + '</div>';
  }
  function winCard(rec) {
    var r = S.ref, sub = '';
    if (rec.stars === 3) sub = rec.moves < rec.par ? 'Under par — that shouldn’t be possible!' : 'Perfect: the fewest moves there are.';
    else if (rec.stars === 2) sub = plural(rec.moves - rec.par, 'move') + ' over par. Par or better for three stars.';
    else sub = 'Out! Within ' + Math.floor(rec.par * 1.5) + ' moves earns two stars.';
    var h = '<div class="uj-card uj-win" role="dialog" aria-label="Solved">' +
      '<div class="uj-k uj-wk">' + (r.kind === 'daily' ? 'Daily lot cleared' : 'Unjammed') + '</div>' +
      '<div class="uj-wstars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < rec.stars ? 'on' : '') + '" style="animation-delay:' + (i * 0.11) + 's">★</span>'; }).join('') + '</div>' +
      '<div class="uj-wstats"><div><span class="uj-k">Moves</span><b>' + rec.moves + '</b></div><div><span class="uj-k">Par</span><b>' + rec.par + '</b></div><div><span class="uj-k">Hints</span><b>' + rec.hints + '</b></div></div>' +
      '<p class="uj-wsub">' + sub + '</p>';
    if (rec.improved) h += '<p class="uj-new">New best</p>';
    if (r.kind === 'daily') h += '<p class="uj-note">' + (rec.streak > 1 ? '<b>' + rec.streak + '-day streak.</b> ' : '') + 'A new lot tomorrow.</p>';
    if (r.kind === 'endless') h += '<p class="uj-note">' + plural(rec.count, TIERS[r.tier].name + ' lot') + ' cleared.</p>';
    h += '<div class="uj-wbtns">';
    if (r.kind === 'daily') h += '<button type="button" class="uj-b2" data-w="copy">Copy result</button><button type="button" class="uj-go2" data-w="levels" data-focus>More lots ' + IC.next + '</button>';
    else if (r.kind === 'test') h += '<button type="button" class="uj-b2" data-w="replay">Replay</button><button type="button" class="uj-go2" data-w="next" data-focus>' + IC.back + ' Editor</button>';
    else if (r.kind === 'endless') h += '<button type="button" class="uj-b2" data-w="replay">Replay</button><button type="button" class="uj-go2" data-w="next" data-focus>New lot ' + IC.next + '</button>';
    else if (r.kind === 'mine') h += '<button type="button" class="uj-b2" data-w="replay">Replay</button><button type="button" class="uj-go2" data-w="levels" data-focus>Lots ' + IC.next + '</button>';
    else h += '<button type="button" class="uj-b2" data-w="replay">Replay</button><button type="button" class="uj-go2" data-w="next" data-focus>Next lot ' + IC.next + '</button>';
    return h + '</div></div>';
  }
  function helpCard() {
    var touch = S.coarse;
    return '<div class="uj-card uj-help" role="dialog" aria-label="How to play">' +
      '<div class="uj-lhead"><span class="uj-ctitle">How to play</span><button type="button" class="uj-x" data-ovl="close" aria-label="Close (Esc)">×</button></div>' +
      '<p>Get <b class="uj-herotxt">your car</b> out through the gap on the right. Every vehicle slides only along its own lane — cars and trucks never turn, and grey blocks never move.</p>' +
      '<p><b>One slide of any distance is one move.</b> Par is the true minimum, found by a solver that tries every position. Three stars at par, two within 1.5× par, one for getting out.</p>' +
      '<div class="uj-keys">' + (touch
        ? '<span><b>Drag</b> a vehicle along its lane.</span><span><b>Tap</b> a vehicle, then a square in its lane, to send it there.</span><span><b>Hint</b> shows the solver’s next move; tap the outline to make it.</span>'
        : '<span><b>Drag</b> a vehicle, or pick one with <b>Tab</b> / the arrows and slide it with the arrows (<b>Shift</b>: all the way).</span>' +
          '<span><b>Z</b> undo · <b>Y</b> redo · <b>R</b> restart · <b>H</b> hint (twice: make it)</span><span><b>N</b>/<b>P</b> next/previous · <b>L</b> lots · <b>D</b> daily · <b>E</b> editor · <b>Esc</b> back</span>') + '</div>' +
      '<p class="uj-note">Packs: Beginner to Expert, 40 lots each, bigger 7×7 and 8×8 lots and blocks later on. The daily lot is the same for everyone and gets harder through the week.</p>' +
      '<div class="uj-wbtns"><button type="button" class="uj-b2" data-ovl="sound" aria-pressed="' + S.snd.on + '">Sound: ' + (S.snd.on ? 'on' : 'off') + '</button>' +
      '<button type="button" class="uj-go2" data-ovl="close" data-focus>Got it</button></div></div>';
  }
  function shareCard(arg) {
    return '<div class="uj-card" role="dialog" aria-label="Share">' +
      '<div class="uj-lhead"><span class="uj-ctitle">Share this lot</span><button type="button" class="uj-x" data-ovl="close" aria-label="Close (Esc)">×</button></div>' +
      '<p class="uj-note">' + (arg.par ? 'Par ' + arg.par + '. ' : '') + 'Anyone with Unjam can paste this code into <b>Import code</b>.</p>' +
      '<input class="uj-codebox" type="text" readonly value="' + esc(arg.code) + '" aria-label="Lot code" spellcheck="false">' +
      '<div class="uj-wbtns"><button type="button" class="uj-b2" data-ovl="close">Close</button><button type="button" class="uj-go2" data-share="copy" data-focus>Copy code</button></div></div>';
  }
  function importCard(val) {
    return '<div class="uj-card" role="dialog" aria-label="Import a lot">' +
      '<div class="uj-lhead"><span class="uj-ctitle">Import a lot</span><button type="button" class="uj-x" data-ovl="close" aria-label="Close (Esc)">×</button></div>' +
      '<p class="uj-note">Paste a lot code. It’s checked and solved before you play.</p>' +
      '<input class="uj-codebox uj-in" type="text" value="' + esc(val || '') + '" placeholder="Lot code" aria-label="Lot code" spellcheck="false" autocomplete="off" autocapitalize="off">' +
      '<div class="uj-err" aria-live="polite"></div>' +
      '<div class="uj-wbtns"><button type="button" class="uj-b2" data-imp="edit">Open in editor</button><button type="button" class="uj-go2" data-imp="play">Play</button></div></div>';
  }
  function onOverlayClick(e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || !S) {
      if (e.target === S.ovl) showOverlay(null);            // tap outside the card
      return;
    }
    S.snd.ensure();
    var a;
    if ((a = b.getAttribute('data-ovl'))) {
      if (a === 'close') { var was = S.ovlKind; showOverlay(null); if (was === 'win' && S.ref && S.ref.kind === 'test') backToEditor(); }
      else if (a === 'sound') { toggleSound(); showOverlay('help'); }
      return;
    }
    if ((a = b.getAttribute('data-go'))) {
      if (a === 'daily') openDaily();
      else if (a === 'endless') newEndless(prefs().tier >= 0 ? prefs().tier : 1);
      else if (a === 'editor') { showOverlay(null); openEditor(blankLot(6)); }
      else if (a === 'import') showOverlay('import');
      return;
    }
    if ((a = b.getAttribute('data-tier'))) { setPref('tier', +a); showOverlay('levels'); return; }
    if ((a = b.getAttribute('data-pack'))) {
      var pi = +a, cur = S.openPack != null ? S.openPack : S.ref && S.ref.kind === 'pack' ? S.ref.pack : -1;
      S.openPack = cur === pi ? -1 : pi;
      var top = S.ovl.scrollTop;
      showOverlay('levels');
      S.ovl.scrollTop = top;
      var hb = S.ovl.querySelector('[data-pack="' + pi + '"]');
      if (hb && !S.coarse) { try { hb.focus({ preventScroll: true }); } catch (er) {} }
      return;
    }
    if ((a = b.getAttribute('data-lv'))) { var pl = a.split(':'); goPack(+pl[0], +pl[1]); return; }
    if ((a = b.getAttribute('data-mine'))) { var m = data.mine[a]; if (m) { showOverlay(null); startLevel({ kind: 'mine', code: a, par: m.o, name: m.name }); } return; }
    if ((a = b.getAttribute('data-medit'))) { var P = decode(a); if (!P.err) { showOverlay(null); openEditor(P, data.mine[a] && data.mine[a].name); } return; }
    if ((a = b.getAttribute('data-mshare'))) { showOverlay('share', { code: a, par: data.mine[a] && data.mine[a].o }); return; }
    if ((a = b.getAttribute('data-mdel'))) { deleteMine(a); return; }
    if ((a = b.getAttribute('data-w'))) {
      if (a === 'next') { showOverlay(null); nextLevel(); }
      else if (a === 'replay') { showOverlay(null); startLevel(S.ref); }
      else if (a === 'levels') showOverlay('levels');
      else if (a === 'copy') copyText(dailyText(), 'Result copied');
      return;
    }
    if ((a = b.getAttribute('data-share'))) { var box = S.ovl.querySelector('.uj-codebox'); if (box) copyText(box.value, 'Code copied', box); return; }
    if ((a = b.getAttribute('data-imp'))) { doImport(a === 'edit'); return; }
  }
  function dailyText() {
    var day = today(), d = data.daily[day];
    if (!d) return '';
    return 'Unjam daily ' + day + ': ' + dailyResult(d.m, d.o || S.ref.par, d.h) + ' ' + '★★★'.slice(0, d.s) + '☆☆☆'.slice(0, 3 - d.s);
  }
  function copyText(txt, ok, box) {
    var done = function () { toast(ok, 'success'); };
    var fallback = function () {
      var ta = box || document.createElement('textarea');
      if (!box) { ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); }
      try { ta.select(); document.execCommand('copy'); done(); } catch (e) { toast('Couldn’t copy — select the text and copy it.', 'error'); }
      if (!box) ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback);
    else fallback();
  }
  function deleteMine(code) {
    var m = data.mine[code];
    if (!m) return;
    var go = function () {
      delete data.mine[code];
      data.gone[code] = nowS();
      persist();
      if (S && S.ovlKind === 'levels') { var top = S.ovl.scrollTop; showOverlay('levels'); S.ovl.scrollTop = top; }
      toast('Deleted “' + (m.name || 'Untitled lot') + '”', 'info');
    };
    if (window.CadeDialog && CadeDialog.confirm) {
      CadeDialog.confirm({ title: 'Delete this lot?', message: '“' + (m.name || 'Untitled lot') + '” leaves My lots on all your devices.', okLabel: 'Delete', danger: true })
        .then(function (ok) { if (ok) go(); }, function () {});
    } else go();
  }
  function doImport(toEditor) {
    var inp = S.ovl.querySelector('.uj-in'), err = S.ovl.querySelector('.uj-err');
    if (!inp) return;
    var P = decode(inp.value);
    if (P.err) { err.textContent = inp.value.trim() ? P.err : 'Paste a code first.'; return; }
    if (toEditor) { showOverlay(null); openEditor(P); return; }
    err.textContent = 'Solving…';
    var L = compile(P), sol = new Solver(L, L.start, { limit: CHECK_LIMIT }), code = encode(P);
    (function slice() {
      if (!S || S.ovlKind !== 'import') return;
      var st = sol.run(HINT_SLICE);
      if (st === 'running') { setTimeout(slice, 0); return; }
      if (st !== 'solved') { err.textContent = st === 'limit' ? 'That lot is too big to solve here.' : 'That lot has no way out.'; return; }
      if (sol.dist === 0) { err.textContent = 'The hero car is already at the exit.'; return; }
      if (!data.mine[code]) { data.mine[code] = { o: sol.dist, u: nowS(), name: 'Imported lot' }; delete data.gone[code]; persist(); }
      showOverlay(null);
      startLevel({ kind: 'mine', code: code, par: sol.dist, name: data.mine[code].name });
      toast('Saved to My lots · par ' + sol.dist, 'success');
    })();
  }
  function toggleSound() {
    S.snd.on = !S.snd.on;
    setPref('sound', S.snd.on ? 1 : 0);
    S.snd.ensure();
    S.snd.tone(660, 0.06, 0.04);
  }

  // ---------- the editor ----------
  function blankLot(n) { return { n: n, walls: [], cars: [{ h: 1, len: 2, r: exitRow(n), c: 0 }] }; }
  function clonePuzzle(P) { return { n: P.n, walls: P.walls.slice(), cars: P.cars.map(function (c) { return { h: c.h ? 1 : 0, len: c.len, r: c.r, c: c.c }; }) }; }
  function openEditor(P, name) {
    cancelHint(); cancelGen(); showOverlay(null);
    clearTimeout(S.winT);
    var draft = readJSON(K_DRAFT, null), src = P;
    if (!src && draft && typeof draft.code === 'string') { var d = decode(draft.code); if (!d.err) { src = d; if (name == null) name = draft.name; } }
    if (!src) src = blankLot(6);
    writeCur(S);
    S.mode = 'edit';
    S.ed = { P: clonePuzzle(src), tool: S.ed ? S.ed.tool : 'v2', name: name || '', check: null, sol: null };
    S.edName.value = S.ed.name;
    S.won = false; S.sel = -1; S.hintShow = null;
    S.root.classList.add('uj-editing');
    S.root.classList.remove('uj-building');
    syncMode();
    setPuzzle(S.ed.P);
    buildLot();
    edChanged();
  }
  function leaveEditor() {
    if (!S || S.mode !== 'edit') return;
    saveDraft();
    edCancelCheck();
    S.mode = 'play';
    S.root.classList.remove('uj-editing');
    syncMode();
    var cur = readJSON(K_CUR, null);
    if (cur && typeof cur.code === 'string') { startLevel(refFromCur(cur), cur); return; }
    var f = PACKS ? firstOpen() : null;
    if (f) goPack(f[0], f[1]);
  }
  function syncMode() {
    var ed = S.mode === 'edit';
    S.hdr.edit.setAttribute('aria-pressed', ed ? 'true' : 'false');
    S.panel.classList.toggle('uj-p-edit', ed);
    layout();
  }
  function saveDraft() {
    if (!S || !S.ed) return;
    try { sset(K_DRAFT, JSON.stringify({ code: encode(S.ed.P), name: S.ed.name })); } catch (e) {}
  }
  function edSyncTools() {
    TOOLS.forEach(function (t) { var b = S.edTools[t.id]; if (b) { b.classList.toggle('on', S.ed.tool === t.id); b.setAttribute('aria-pressed', S.ed.tool === t.id ? 'true' : 'false'); } });
    S.edSize.forEach(function (b) { var on = +b.getAttribute('data-n') === S.ed.P.n; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  // After any edit: rebuild, save the draft, re-solve (debounced).
  function edChanged() {
    S.ed.P = clonePuzzle(S.ed.P);
    setPuzzle(S.ed.P);
    if (S.sel >= S.L.k) S.sel = -1;
    buildLot();
    edSyncTools();
    clearTimeout(S.draftT);
    S.draftT = setTimeout(saveDraft, 300);
    edScheduleCheck();
  }
  // A slide in the editor only moves the piece (the lot keeps its shape).
  function edSlid() {
    var P = S.ed.P;
    for (var i = 0; i < P.cars.length; i++) { var c = P.cars[i]; if (c.h) c.c = S.pos[i]; else c.r = S.pos[i]; }
    S.L = compile(P); S.pos = new Uint8Array(S.L.start);
    syncSel();
    clearTimeout(S.draftT);
    S.draftT = setTimeout(saveDraft, 300);
    edScheduleCheck();
  }
  function edCancelCheck() { if (S && S.ed) { clearTimeout(S.edCheckT); S.ed.sol = null; } }
  function edScheduleCheck() {
    edCancelCheck();
    S.ed.check = { state: 'wait' };
    edStatus();
    S.edCheckT = setTimeout(edCheck, 220);
  }
  function edCheck() {
    if (!S || !S.ed) return;
    var L = compile(S.ed.P), sol = new Solver(L, L.start, { limit: CHECK_LIMIT }), code = encode(S.ed.P);
    S.ed.sol = sol;
    S.ed.check = { state: 'running', code: code };
    (function slice() {
      if (!S || !S.ed || S.ed.sol !== sol) return;
      var st = sol.run(HINT_SLICE);
      if (st === 'running') { S.ed.check.n = sol.explored(); edStatus(); S.edCheckT = setTimeout(slice, 0); return; }
      S.ed.sol = null;
      S.ed.check = { state: st === 'solved' ? (sol.dist ? 'ok' : 'zero') : st, par: sol.dist, code: code };
      edStatus();
    })();
  }
  function edStatus() {
    var P = S.ed.P, ck = S.ed.check || {}, nv = P.cars.length - 1, nb = P.walls.length;
    var head = '<span class="uj-k">' + P.n + '×' + P.n + '</span> ' + plural(nv, 'vehicle') + (nb ? ' · ' + plural(nb, 'block') : '') + ' — ';
    var tail;
    if (ck.state === 'ok') tail = '<b class="uj-good">Par ' + ck.par + '</b> · ' + TIERS[tierOf(ck.par)].name;
    else if (ck.state === 'zero') tail = '<span class="uj-bad">Your car is already at the exit — slide it left.</span>';
    else if (ck.state === 'unsolvable') tail = '<span class="uj-bad">No way out yet.</span> Clear a lane for your car.';
    else if (ck.state === 'limit') tail = '<span class="uj-bad">Too many positions to solve here.</span> Add blocks or vehicles.';
    else tail = '<span class="uj-dimt">Solving' + (ck.n ? ' · ' + ck.n.toLocaleString() + ' positions' : '…') + '</span>';
    S.edMsg.innerHTML = head + tail + '<br><span class="uj-dimt">' + (S.coarse ? 'Tap an empty square to place · tap a piece to remove it · drag to slide.' : 'Click an empty square to place (keys 1–5 pick) · click a piece to remove it · drag to slide.') + '</span>';
    var ok = ck.state === 'ok';
    S.edBtn.test.disabled = !ok; S.edBtn.save.disabled = !ok; S.edBtn.share.disabled = !ok;
  }
  function edOccupant(cell) {
    var P = S.ed.P, n = P.n, i, j;
    for (i = 0; i < P.walls.length; i++) if (P.walls[i] === cell) return { wall: i };
    for (i = 0; i < P.cars.length; i++) { var cs = cellsOf(n, P.cars[i]); for (j = 0; j < cs.length; j++) if (cs[j] === cell) return { car: i }; }
    return null;
  }
  function edRemoveCar(i) {
    if (i <= 0) return;
    S.ed.P.cars.splice(i, 1);
    S.sel = -1;
    edChanged();
  }
  function edTap(d) {
    var P = S.ed.P, n = P.n, cx = Math.floor(d.xy[0]), cy = Math.floor(d.xy[1]);
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
    var cell = cy * n + cx, occ = edOccupant(cell);
    if (occ) {
      if (occ.car === 0) { select(0); edMsgFlash('Drag your car along the exit row to set where it starts.'); return; }
      if (occ.car != null) { edRemoveCar(occ.car); return; }
      P.walls.splice(occ.wall, 1); edChanged(); return;
    }
    var tool = S.ed.tool, used = new Uint8Array(n * n);
    P.walls.forEach(function (w) { used[w] = 1; });
    P.cars.forEach(function (c) { cellsOf(n, c).forEach(function (x) { used[x] = 1; }); });
    if (tool === 'wall') {
      if (P.walls.length >= MAX_BLOCKS) { edMsgFlash('That’s the most blocks a lot can have.'); return; }
      P.walls.push(cell); edChanged(); return;
    }
    if (P.cars.length >= MAX_CARS) { edMsgFlash('That’s the most vehicles a lot can have.'); return; }
    var h = tool.charAt(0) === 'h', len = +tool.charAt(1);
    if (h && cy === exitRow(n)) { edMsgFlash('Only your car drives across the exit row.'); return; }
    for (var back = 0; back < len; back++) {
      var car = { h: h ? 1 : 0, len: len, r: h ? cy : cy - back, c: h ? cx - back : cx };
      if (car.r < 0 || car.c < 0 || (h ? car.c + len > n : car.r + len > n)) continue;
      var cs = cellsOf(n, car), ok = true;
      for (var j = 0; j < cs.length; j++) if (used[cs[j]]) { ok = false; break; }
      if (!ok) continue;
      P.cars.push(car);
      edChanged();
      return;
    }
    edMsgFlash('No room for a ' + (len === 3 ? 'truck' : 'car') + ' there.');
  }
  function edMsgFlash(t) {
    toast(t, 'info');
  }
  function edResize(n) {
    if (n === S.ed.P.n) return;
    var P = S.ed.P, ex = exitRow(n), Q = { n: n, walls: [], cars: [] }, used = new Uint8Array(n * n);
    var hero = { h: 1, len: 2, r: ex, c: Math.min(P.cars[0].c, n - 3) };
    Q.cars.push(hero);
    cellsOf(n, hero).forEach(function (x) { used[x] = 1; });
    P.walls.forEach(function (w) {
      var r = (w / P.n) | 0, c = w % P.n;
      if (r < n && c < n && !used[r * n + c]) { used[r * n + c] = 1; Q.walls.push(r * n + c); }
    });
    P.cars.slice(1).forEach(function (c) {
      if (c.h ? c.c + c.len > n || c.r >= n : c.r + c.len > n || c.c >= n) return;
      if (c.h && c.r === ex) return;
      var cs = cellsOf(n, c);
      for (var j = 0; j < cs.length; j++) if (used[cs[j]]) return;
      cs.forEach(function (x) { used[x] = 1; });
      Q.cars.push({ h: c.h, len: c.len, r: c.r, c: c.c });
    });
    S.ed.P = Q;
    S.sel = -1;
    edChanged();
  }
  function edClear() {
    S.ed.P = blankLot(S.ed.P.n);
    S.ed.name = ''; S.edName.value = '';
    S.sel = -1;
    edChanged();
  }
  function edReady() { var c = S.ed && S.ed.check; return c && c.state === 'ok' && c.code === encode(S.ed.P) ? c : null; }
  function edTest() {
    var c = edReady();
    if (!c) return;
    saveDraft();
    S.edReturn = { P: clonePuzzle(S.ed.P), name: S.ed.name, tool: S.ed.tool };
    S.root.classList.remove('uj-editing');
    startLevel({ kind: 'test', code: c.code, par: c.par });
    syncMode();
  }
  function backToEditor() {
    var r = S.edReturn;
    showOverlay(null);
    openEditor(r ? r.P : null, r ? r.name : null);
  }
  function edSave() {
    var c = edReady();
    if (!c) return;
    var name = (S.edName.value || '').trim().slice(0, 40);
    data.mine[c.code] = { o: c.par, u: nowS(), name: name || 'Untitled lot' };
    delete data.gone[c.code];
    persist();
    toast('Saved to My lots · par ' + c.par, 'success');
  }
  function edShare() { var c = edReady(); if (c) showOverlay('share', { code: c.code, par: c.par }); }
  function refFromCur(cur) {
    var r = { kind: cur.kind, code: cur.code, par: cur.par };
    if (cur.kind === 'pack') { r.pack = cur.pack; r.idx = cur.idx; }
    if (cur.kind === 'daily') r.day = cur.day;
    if (cur.kind === 'endless') r.tier = cur.tier;
    if (cur.kind === 'mine') r.name = cur.name;
    return r;
  }
  function curValid(cur) {
    if (!cur || typeof cur.code !== 'string' || !(cur.par > 0) || decode(cur.code).err) return false;
    if (cur.kind === 'pack') { var f = PACKS && PACKS[cur.pack] && PACKS[cur.pack].levels[cur.idx]; return !!f && f.code === cur.code; }
    if (cur.kind === 'daily') return cur.day === today();
    if (cur.kind === 'endless') return cur.tier >= 0 && cur.tier <= 4;
    return cur.kind === 'mine';
  }

  // ---------- open / close ----------
  function teardown() {
    if (!S) return;
    var s = S;
    try { if (s.mode === 'edit') saveDraft(); else writeCur(s); } catch (e) {}
    S = null;
    clearTimeout(s.curT); clearTimeout(s.winT); clearTimeout(s.genT); clearTimeout(s.hintT); clearTimeout(s.draftT); clearTimeout(s.edCheckT); clearTimeout(s.resizeT);
    if (s.raf) cancelAnimationFrame(s.raf);
    s.gen = null; s.hintRun = null;
    if (s.ed) s.ed.sol = null;
    document.removeEventListener('keydown', s.onKey, true);
    window.removeEventListener('resize', s.onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.ro) s.ro.disconnect();
    window.removeEventListener('pagehide', s.onHide);
    s.snd.close();
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
    try { if (!(window.matchMedia && matchMedia('(pointer: coarse)').matches)) Cade.editor.focus(); } catch (e) {}
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel(); return;
    }
    var mm = window.matchMedia, coarse = !!(mm && mm('(pointer: coarse)').matches);
    var tb = function (act, icon, title, cls) { return '<button type="button" class="uj-tb' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" title="' + title + '" aria-label="' + title.replace(/ \(.*\)$/, '') + '">' + icon + '</button>'; };
    var body = '<div class="uj">' +
      '<div class="uj-hud"><div class="uj-ttl"><span class="uj-k uj-hk"></span><b class="uj-hv"></b></div>' +
        '<div class="uj-reads"><div class="uj-rd"><span class="uj-k">Moves</span><b class="uj-hm">–</b></div><div class="uj-rd"><span class="uj-k">Par</span><b class="uj-hp">–</b></div>' +
        '<div class="uj-rd uj-rh" style="display:none"><span class="uj-k">Hints</span><b class="uj-hh">0</b></div></div></div>' +
      '<div class="uj-edtop"><div class="uj-seg uj-size" role="radiogroup" aria-label="Lot size">' + [6, 7, 8].map(function (n) { return '<button type="button" role="radio" data-n="' + n + '">' + n + '×' + n + '</button>'; }).join('') + '</div>' +
        '<input class="uj-name" type="text" maxlength="40" placeholder="Name your lot" aria-label="Lot name" spellcheck="false"></div>' +
      '<div class="uj-tools" role="toolbar" aria-label="Pieces">' + TOOLS.map(function (t) {
        return '<button type="button" class="uj-tool" data-tool="' + t.id + '" title="' + t.label + ' ' + t.sub + ' (' + t.key + ')" aria-pressed="false"><i class="uj-ti uj-ti-' + t.id + '"></i><span>' + t.label + '</span><em>' + t.sub + '</em></button>';
      }).join('') + '</div>' +
      '<div class="uj-stage"><div class="uj-curb"></div><div class="uj-gap" aria-hidden="true"></div>' +
        '<div class="uj-apron" aria-hidden="true">' + svg('<path d="M6 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/>') + '</div>' +
        '<div class="uj-lot" tabindex="0" role="application" aria-roledescription="parking lot" aria-label="Parking lot. Tab picks a vehicle, arrow keys slide it.">' +
          '<div class="uj-track" style="display:none"></div><div class="uj-ghost" style="display:none"></div><svg class="uj-arrow" style="display:none" aria-hidden="true"></svg></div>' +
        '<div class="uj-busytxt" role="status"></div></div>' +
      '<div class="uj-msg"></div>' +
      '<div class="uj-edmsg" aria-live="polite"></div>' +
      '<div class="uj-bar">' + tb('undo', IC.undo, 'Undo (Z)') + tb('redo', IC.redo, 'Redo (Y)') + tb('restart', IC.restart, 'Restart (R)') + tb('hint', IC.bulb, 'Hint (H)', 'uj-hintb') +
        '<span class="uj-sp"></span>' + tb('back', IC.back, 'Back to the editor (Esc)') + tb('prev', IC.prev, 'Previous lot (P)') + tb('next', IC.next, 'Next lot (N)') + '</div>' +
      '<div class="uj-edbar"><button type="button" class="uj-b2" data-ed="done" title="Back to playing (Esc)">' + IC.prev + ' Done</button>' +
        '<button type="button" class="uj-b2" data-ed="clear">Clear</button><span class="uj-sp"></span>' +
        '<button type="button" class="uj-b2" data-ed="share">Share</button><button type="button" class="uj-b2" data-ed="save">Save</button>' +
        '<button type="button" class="uj-go2" data-ed="test" title="Play it (T)">' + IC.play + ' Test</button></div>' +
      '<div class="uj-ovl" style="display:none"></div>' +
      '<div class="uj-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '🚙 Unjam', body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    if (coarse) p.classList.add('uj-coarse');
    var hb = document.createElement('span');
    hb.className = 'uj-hbtns';
    hb.innerHTML = '<button type="button" class="uj-hb" data-act="levels" title="Lots (L)" aria-label="Lots" aria-pressed="false">' + IC.grid + '</button>' +
      '<button type="button" class="uj-hb" data-act="edit" title="Editor (E)" aria-label="Editor" aria-pressed="false">' + IC.edit + '</button>' +
      '<button type="button" class="uj-hb" data-act="help" title="How to play (?)" aria-label="How to play" aria-pressed="false">' + IC.help + '</button>';
    var head = p.querySelector('.cade-panel-head');
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = p.querySelector('.uj'), q = function (s) { return p.querySelector(s); };
    var pf = prefs();
    S = {
      panel: p, root: root, stage: q('.uj-stage'), curb: q('.uj-curb'), gapEl: q('.uj-gap'), apron: q('.uj-apron'), lotEl: q('.uj-lot'),
      trackEl: q('.uj-track'), ghostEl: q('.uj-ghost'), arrowEl: q('.uj-arrow'), busyEl: q('.uj-busytxt'),
      ovl: q('.uj-ovl'), live: q('.uj-live'), msgEl: q('.uj-msg'), edMsg: q('.uj-edmsg'), edName: q('.uj-name'),
      hudK: q('.uj-hk'), hudV: q('.uj-hv'), hudMoves: q('.uj-hm'), hudPar: q('.uj-hp'), hudHints: q('.uj-hh'), hudHintsBox: q('.uj-rh'),
      btn: {}, edBtn: {}, edTools: {}, edSize: Array.prototype.slice.call(p.querySelectorAll('.uj-size button')),
      hdr: { levels: hb.querySelector('[data-act="levels"]'), edit: hb.querySelector('[data-act="edit"]'), help: hb.querySelector('[data-act="help"]') },
      snd: new Snd(pf.sound === 1), coarse: coarse, mode: 'play',
      ref: null, P: null, L: null, pos: null, hist: [], fut: [], hints: 0, won: false, sel: -1,
      carEls: [], wallEls: [], ptr: null, raf: 0, ovlKind: null, gen: null, hintRun: null, hintPath: null, hintShow: null,
      cs: 40, F: 8, E: 16, gap: 3, ed: null, openPack: null
    };
    ['undo', 'redo', 'restart', 'hint', 'prev', 'next', 'back'].forEach(function (a) { S.btn[a] = p.querySelector('.uj-bar [data-act="' + a + '"]'); });
    ['test', 'save', 'share'].forEach(function (a) { S.edBtn[a] = p.querySelector('[data-ed="' + a + '"]'); });
    TOOLS.forEach(function (t) { S.edTools[t.id] = p.querySelector('[data-tool="' + t.id + '"]'); });
    p._onClose = teardown;
    loadData();

    S.onKey = onKey;
    document.addEventListener('keydown', S.onKey, true);
    p.addEventListener('cade-panel-minimize', function () { if (S && S.panel === p) { writeCur(S); if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } } });
    p.addEventListener('cade-panel-restore', function () { if (S && S.panel === p) layout(); });
    S.onResize = function () { if (!S) return; clearTimeout(S.resizeT); S.resizeT = setTimeout(function () { if (S && !isMin()) layout(); }, 100); };
    window.addEventListener('resize', S.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);
    S.onHide = function () { if (S) { if (S.mode === 'edit') saveDraft(); else writeCur(S); } };
    window.addEventListener('pagehide', S.onHide);
    if (window.ResizeObserver) {
      var lastW = 0;
      S.ro = new ResizeObserver(function () {
        if (!S || !(p.classList.contains('cade-sized') || p.classList.contains('cade-popped') || p.__snap)) return;
        var w = p.clientWidth;
        if (Math.abs(w - lastW) < 2) return;
        lastW = w; S.onResize();
      });
      S.ro.observe(p);
    }

    var lot = S.lotEl;
    lot.addEventListener('pointerdown', onDown);
    lot.addEventListener('pointermove', onMove);
    lot.addEventListener('pointerup', onUp);
    lot.addEventListener('pointercancel', onUp);
    lot.addEventListener('lostpointercapture', function (e) { if (S && S.ptr && S.ptr.id === e.pointerId) onUp({ pointerId: e.pointerId, type: 'pointercancel', timeStamp: e.timeStamp }); });
    lot.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    lot.addEventListener('focus', function () { if (S && !S.quietFocus && S.mode === 'play' && S.sel < 0 && S.L && !S.won && !S.ptr && S.kbd) select(0); });
    S.ovl.addEventListener('click', onOverlayClick);
    root.addEventListener('keydown', function () { if (S) S.kbd = true; }, true);
    root.addEventListener('pointerdown', function () { if (S) S.kbd = false; }, true);
    p.querySelector('.uj-bar').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || b.disabled) return;
      S.snd.ensure();
      var a = b.getAttribute('data-act');
      if (a === 'undo') doUndo();
      else if (a === 'redo') doRedo();
      else if (a === 'restart') doRestart();
      else if (a === 'hint') hint();
      else if (a === 'prev' && S.ref && S.ref.kind === 'pack') goPack(S.ref.pack, S.ref.idx - 1);
      else if (a === 'next') nextLevel();
      else if (a === 'back') backToEditor();
      if (e.detail > 0) { try { b.blur(); } catch (er) {} }
    });
    p.querySelector('.uj-tools').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || !S.ed) return;
      S.ed.tool = b.getAttribute('data-tool');
      edSyncTools();
    });
    p.querySelector('.uj-size').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (b && S && S.ed) edResize(+b.getAttribute('data-n'));
    });
    p.querySelector('.uj-edbar').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || !S.ed || b.disabled) return;
      var a = b.getAttribute('data-ed');
      if (a === 'done') leaveEditor();
      else if (a === 'clear') edClear();
      else if (a === 'test') edTest();
      else if (a === 'save') edSave();
      else if (a === 'share') edShare();
    });
    S.edName.addEventListener('input', function () { if (S && S.ed) { S.ed.name = S.edName.value; clearTimeout(S.draftT); S.draftT = setTimeout(saveDraft, 400); } });
    S.edName.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); S.edName.blur(); } });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var a = b.getAttribute('data-act');
      if (a === 'levels') showOverlay(S.ovlKind === 'levels' ? null : 'levels');
      else if (a === 'help') showOverlay(S.ovlKind === 'help' ? null : 'help');
      else if (a === 'edit') { if (S.mode === 'edit') leaveEditor(); else openEditor(null); }
      try { b.blur(); } catch (er) {}
    });

    setMsg('Loading lots…', '');
    syncHud();
    layout();
    ensurePacks().then(function () {
      if (!S || S.panel !== p) return;
      var cur = readJSON(K_CUR, null);
      if (curValid(cur)) startLevel(refFromCur(cur), cur);
      else { var f = firstOpen(); goPack(f[0], f[1]); }
      if (!sget(K_SEEN)) { sset(K_SEEN, '1'); showOverlay('help'); }
    }, function () {
      if (!S || S.panel !== p) return;
      S.packErr = true;
      setMsg('The packs didn’t load (offline?). The daily, endless lots and the editor still work.', 'warn');
      syncHud();
      showOverlay('levels');
    });
    requestAnimationFrame(function () { if (S && S.panel === p) layout(); });
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Slide cars and trucks to clear a lane for yours — 200 solver-checked lots, a daily, endless and an editor',
    icon: '🚙',
    tags: 'game,puzzle,sliding block,slide,cars,traffic,parking,jam,unjam,logic,brain,daily,editor,levels',
    open: open
  });
})();
