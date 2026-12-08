/* Crate Pusher — warehouse box-pushing puzzles for Cade.txt, drawn in ASCII.
 * Walk the floor (@), push crates ([#]) onto the marked docks (x). You can
 * push one crate at a time and never pull, so a crate shoved into a corner
 * stays there. 60 original levels in five chapters (crates-levels.js, loaded
 * on demand), each proven solvable by the solver below, with par = the fewest
 * pushes and, among those, the fewest moves. Stars: solve it, match par
 * pushes, match par moves.
 *
 * Play: arrows / WASD, Z or U undo, Y redo, R restart, H hint; swipe or the
 * on-screen pad on phones; tap a floor square to walk there; tap a crate,
 * then one of its marked destinations, to push it there. The hint runs the
 * solver from where you stand (time-sliced) and shows the next push, or says
 * the position can no longer be solved. A level editor paints, checks,
 * test-plays, solves and shares levels as a short text code.
 *
 * Saves: progress and your own levels in Cade.syncedBlob('crates') (merged:
 * best result per level, newest edit per custom level, tombstones for
 * deletions) with a local shadow copy; the level in progress and small
 * preferences in Cade.store (cade-crates-*).
 *
 * The engine below is DOM-free and exported for node (crates.test.js). Cells
 * are indexed on a grid padded by one solid cell on every side, so a
 * neighbor lookup never leaves the board. Level text is the common plain
 * notation: # wall, space/-/_ floor, . dock, $ crate, * crate on a dock,
 * @ player, + player on a dock; rows split by newlines or |, digits repeat
 * the next character (run-length). */
(function () {
  'use strict';

  // =====================================================================
  // ENGINE (pure: no DOM — unit-checked in node by crates.test.js)
  // =====================================================================
  var DIR_CH = 'urdl', PUSH_CH = 'URDL';
  var DXS = [0, 1, 0, -1], DYS = [-1, 0, 1, 0];
  var MAX_W = 40, MAX_H = 40;
  var INF = 1e9;

  function dirOf(ch) {
    var i = DIR_CH.indexOf(ch);
    return i >= 0 ? i : PUSH_CH.indexOf(ch);
  }

  // Expand run-length counts ("4#" → "####") in one row.
  function expandRle(row) {
    if (!/\d/.test(row)) return row;
    var out = '', n = '';
    for (var i = 0; i < row.length; i++) {
      var c = row.charAt(i);
      if (c >= '0' && c <= '9') { n += c; continue; }
      var k = n ? Math.min(parseInt(n, 10), 200) : 1;
      for (var j = 0; j < k; j++) out += c;
      n = '';
    }
    return out;
  }

  // ---------- levels ----------
  // parseLevel(text | rows[]) → level object, or { err } for text it can't read.
  function parseLevel(src) {
    var rows = Array.isArray(src) ? src.slice() : String(src == null ? '' : src).replace(/\r/g, '').split(/\n|\|/);
    rows = rows.map(function (r) { return expandRle(String(r).replace(/\t/g, ' ')); });
    while (rows.length && !/\S/.test(rows[0])) rows.shift();
    while (rows.length && !/\S/.test(rows[rows.length - 1])) rows.pop();
    if (!rows.length) return { err: 'The level is empty.' };
    // drop common leading blank columns
    var lead = INF, i, x, y;
    for (i = 0; i < rows.length; i++) {
      rows[i] = rows[i].replace(/\s+$/, '');
      if (/\S/.test(rows[i])) lead = Math.min(lead, rows[i].search(/\S/));
    }
    if (lead > 0 && lead < INF) rows = rows.map(function (r) { return r.slice(lead); });
    var w = 0;
    for (i = 0; i < rows.length; i++) w = Math.max(w, rows[i].length);
    var h = rows.length;
    if (w > MAX_W || h > MAX_H) return { err: 'Too big: at most ' + MAX_W + ' × ' + MAX_H + '.' };
    var W = w + 2, H = h + 2, n = W * H;
    var L = {
      w: w, h: h, W: W, H: H, n: n,
      wall: new Uint8Array(n), goal: new Uint8Array(n), solid: new Uint8Array(n), inside: new Uint8Array(n),
      crates: [], goals: [], player: -1, players: 0, open: false, off: [-W, 1, W, -1]
    };
    for (y = 0; y < h; y++) {
      var r = rows[y];
      for (x = 0; x < w; x++) {
        var c = x < r.length ? r.charAt(x) : ' ', k = (y + 1) * W + x + 1;
        switch (c) {
          case '#': L.wall[k] = 1; break;
          case ' ': case '-': case '_': break;
          case '.': L.goal[k] = 1; break;
          case '$': L.crates.push(k); break;
          case '*': L.goal[k] = 1; L.crates.push(k); break;
          case '@': L.player = k; L.players++; break;
          case '+': L.goal[k] = 1; L.player = k; L.players++; break;
          default: return { err: 'Unknown character “' + c + '” in row ' + (y + 1) + '.' };
        }
      }
    }
    for (k = 0; k < n; k++) if (L.goal[k]) L.goals.push(k);
    // The play area: everything the player can walk to (crates aside).
    if (L.player >= 0) {
      var q = [L.player];
      L.inside[L.player] = 1;
      while (q.length) {
        var p = q.pop(), px = p % W, py = (p / W) | 0;
        if (px <= 1 || py <= 1 || px >= W - 2 || py >= H - 2) L.open = true;
        for (var d = 0; d < 4; d++) {
          var t = p + L.off[d], tx = t % W, ty = (t / W) | 0;
          if (tx < 1 || ty < 1 || tx > w || ty > h) continue;
          if (!L.wall[t] && !L.inside[t]) { L.inside[t] = 1; q.push(t); }
        }
      }
    }
    for (k = 0; k < n; k++) L.solid[k] = L.inside[k] ? 0 : 1;
    L.crates.sort(function (a, b) { return a - b; });
    return L;
  }
  function cellXY(L, k) { return [k % L.W - 1, ((k / L.W) | 0) - 1]; }
  function cellAt(L, x, y) { return x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : (y + 1) * L.W + x + 1; }

  // Level text for a position (crates / player default to the start).
  function levelText(L, crates, player, sep) {
    crates = crates || L.crates;
    player = player == null ? L.player : player;
    var box = new Uint8Array(L.n), out = [], x, y;
    for (var i = 0; i < crates.length; i++) box[crates[i]] = 1;
    for (y = 0; y < L.h; y++) {
      var row = '';
      for (x = 0; x < L.w; x++) {
        var k = (y + 1) * L.W + x + 1, g = L.goal[k];
        row += L.wall[k] ? '#' : box[k] ? (g ? '*' : '$') : k === player ? (g ? '+' : '@') : g ? '.' : ' ';
      }
      out.push(row.replace(/\s+$/, ''));
    }
    return out.join(sep == null ? '\n' : sep);
  }

  // Push distance from every cell to its nearest dock, ignoring other crates
  // (pull crates back out of the docks). Unreachable = a dead square: a crate
  // there can never be delivered. Cached on the level.
  function analyze(L) {
    if (L.dist) return L;
    var n = L.n, dist = new Int32Array(n), q = new Int32Array(n), qh = 0, qt = 0, i, d;
    for (i = 0; i < n; i++) dist[i] = INF;
    for (i = 0; i < L.goals.length; i++) if (!L.solid[L.goals[i]]) { dist[L.goals[i]] = 0; q[qt++] = L.goals[i]; }
    while (qh < qt) {
      var c = q[qh++];
      for (d = 0; d < 4; d++) {
        var a = c + L.off[d], b = a + L.off[d];
        if (L.solid[a] || L.solid[b] || dist[a] <= dist[c] + 1) continue;
        dist[a] = dist[c] + 1;
        q[qt++] = a;
      }
    }
    var dead = new Uint8Array(n);
    for (i = 0; i < n; i++) dead[i] = !L.solid[i] && dist[i] >= INF ? 1 : 0;
    L.dist = dist; L.dead = dead; L.mark = new Uint8Array(n);
    return L;
  }

  // Freeze deadlock: is the crate at c stuck for good (blocked on both axes by
  // walls, dead squares or other stuck crates) with some stuck crate off a dock?
  // box: Uint8Array, 1 where a crate stands.
  function freezeDeadlock(L, box, c) {
    analyze(L);
    var mark = L.mark, stack = [], frozen = [], solid = L.solid, dead = L.dead, W = L.W;
    function frozenAt(k) {
      var top = stack.length, ftop = frozen.length;
      mark[k] = 1; stack.push(k);
      if (blocked(k, 1) && blocked(k, W)) { frozen.push(k); return true; }
      while (stack.length > top) mark[stack.pop()] = 0;
      frozen.length = ftop;
      return false;
    }
    function blocked(k, o) {
      var a = k - o, b = k + o;
      if (solid[a] || solid[b] || mark[a] || mark[b]) return true;
      if (dead[a] && dead[b]) return true;
      if (box[a] && frozenAt(a)) return true;
      if (box[b] && frozenAt(b)) return true;
      return false;
    }
    var res = frozenAt(c), i;
    for (i = 0; i < stack.length; i++) mark[stack[i]] = 0;
    if (!res) return false;
    for (i = 0; i < frozen.length; i++) if (!L.goal[frozen[i]]) return true;
    return false;
  }

  // Crates that can no longer be delivered (dead square or frozen off a dock).
  function deadlocks(L, box, crates) {
    analyze(L);
    var out = [];
    for (var i = 0; i < crates.length; i++) {
      var c = crates[i];
      if (L.goal[c]) continue;
      if (L.dead[c] || freezeDeadlock(L, box, c)) out.push(c);
    }
    return out;
  }

  // BFS over free floor from `from`: Int32Array of step counts (-1 = can't reach).
  function reach(L, box, from) {
    var n = L.n, dist = new Int32Array(n), q = new Int32Array(n), qh = 0, qt = 0;
    for (var i = 0; i < n; i++) dist[i] = -1;
    if (from < 0 || L.solid[from]) return dist;
    dist[from] = 0; q[qt++] = from;
    while (qh < qt) {
      var c = q[qh++];
      for (var d = 0; d < 4; d++) {
        var t = c + L.off[d];
        if (dist[t] >= 0 || L.solid[t] || box[t]) continue;
        dist[t] = dist[c] + 1;
        q[qt++] = t;
      }
    }
    return dist;
  }
  // Shortest walk (array of directions) from `from` to `to`, or null.
  function walkPath(L, box, from, to) {
    if (from === to) return [];
    if (to < 0 || L.solid[to] || box[to]) return null;
    var dist = reach(L, box, from);
    if (dist[to] < 0) return null;
    var path = [], c = to;
    while (c !== from) {
      for (var d = 0; d < 4; d++) {
        var p = c - L.off[d];
        if (dist[p] === dist[c] - 1 && !L.solid[p] && (p === from || !box[p])) { path.push(d); c = p; break; }
      }
    }
    return path.reverse();
  }

  // ---------- a game in play ----------
  function newGame(L) {
    var G = { L: L, box: new Uint8Array(L.n), crates: null, player: L.player, moves: 0, pushes: 0, onGoal: 0, hist: [], fut: [] };
    for (var i = 0; i < L.crates.length; i++) { G.box[L.crates[i]] = 1; if (L.goal[L.crates[i]]) G.onGoal++; }
    return G;
  }
  function crateList(G) {
    var out = [];
    for (var k = 0; k < G.L.n; k++) if (G.box[k]) out.push(k);
    return out;
  }
  // What a step in direction d would do: 0 blocked, 1 walk, 2 push.
  function canStep(G, d) {
    var L = G.L, t = G.player + L.off[d];
    if (L.solid[t]) return 0;
    if (!G.box[t]) return 1;
    var b = t + L.off[d];
    return L.solid[b] || G.box[b] ? 0 : 2;
  }
  // Apply one step; returns { d, push, from, to, crate, crateTo } or null if blocked.
  function doStep(G, d, keepFuture) {
    var k = canStep(G, d);
    if (!k) return null;
    var L = G.L, from = G.player, to = from + L.off[d], r = { d: d, push: k === 2, from: from, to: to, crate: -1, crateTo: -1 };
    if (k === 2) {
      var b = to + L.off[d];
      G.box[to] = 0; G.box[b] = 1;
      G.onGoal += L.goal[b] - L.goal[to];
      G.pushes++;
      r.crate = to; r.crateTo = b;
    }
    G.player = to;
    G.moves++;
    G.hist.push(d | (k === 2 ? 4 : 0));
    if (!keepFuture) G.fut.length = 0;
    return r;
  }
  function undo(G) {
    if (!G.hist.length) return null;
    var e = G.hist.pop(), d = e & 3, push = !!(e & 4), L = G.L, o = L.off[d];
    var to = G.player, from = to - o, r = { d: d, push: push, from: to, to: from, crate: -1, crateTo: -1, undo: true };
    if (push) {
      var b = to + o;
      G.box[b] = 0; G.box[to] = 1;
      G.onGoal += L.goal[to] - L.goal[b];
      G.pushes--;
      r.crate = b; r.crateTo = to;
    }
    G.player = from;
    G.moves--;
    G.fut.push(e);
    return r;
  }
  function redo(G) {
    if (!G.fut.length) return null;
    var e = G.fut.pop(), r = doStep(G, e & 3, true);
    if (!r) { G.fut.length = 0; return null; }
    return r;
  }
  function restart(G) {
    var g = newGame(G.L);
    G.box = g.box; G.player = g.player; G.moves = 0; G.pushes = 0; G.onGoal = g.onGoal; G.hist = []; G.fut = [];
  }
  function isWon(G) { return G.L.crates.length > 0 && G.onGoal === G.L.crates.length; }
  // Moves as text: u r d l walk, U R D L push.
  function lurd(G) {
    var s = '';
    for (var i = 0; i < G.hist.length; i++) s += (G.hist[i] & 4 ? PUSH_CH : DIR_CH).charAt(G.hist[i] & 3);
    return s;
  }
  // Replay moves from the current position; stops at the first one that can't
  // be played or whose case is wrong (U R D L must push, u r d l must not).
  // Returns how many were applied.
  function replay(G, str) {
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i), d = dirOf(ch), k = d < 0 ? 0 : canStep(G, d);
      if (!k || (PUSH_CH.indexOf(ch) >= 0) !== (k === 2)) return i;
      doStep(G, d);
    }
    return str.length;
  }

  // ---------- solver ----------
  // Min-heap of node ids keyed by a number.
  function Heap() { this.k = []; this.v = []; }
  Heap.prototype.push = function (key, val) {
    var k = this.k, v = this.v, i = k.length;
    k.push(key); v.push(val);
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  };
  Heap.prototype.pop = function () {
    var k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i, mk = lk;
        if (l < n && k[l] < mk) { m = l; mk = k[l]; }
        if (r < n && k[r] < mk) { m = r; mk = k[r]; }
        if (m === i) break;
        k[i] = k[m]; v[i] = v[m]; i = m;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  };
  Heap.prototype.size = function () { return this.k.length; };

  // A* over pushes. Nodes are crate sets + player; the default search treats
  // every square the player can walk to as one position and finds the fewest
  // pushes. With { exact: true } it keeps the player's exact square and finds
  // the fewest pushes, then the fewest moves among those (that is par).
  // Pruned: dead squares and freeze deadlocks. Time-sliced: call run(budget)
  // until state isn't 'running'. state: 'running' | 'solved' | 'none' | 'limit'.
  function Solver(L, crates, player, opts) {
    opts = opts || {};
    analyze(L);
    this.L = L; this.exact = !!opts.exact; this.maxNodes = opts.maxNodes || 400000;
    this.start = crates.slice().sort(function (a, b) { return a - b; });
    this.player = player;
    this.k = this.start.length;
    this.state = 'running'; this.nodes = 0; this.expanded = 0;
    this.keys = []; this.par = []; this.mv = []; this.g = []; this.gm = []; this.h = [];
    this.seen = new Map(); this.closed = new Map();
    this.heap = new Heap();
    this.box = new Uint8Array(L.n);
    this.result = null;
    var h0 = 0, i;
    for (i = 0; i < this.k; i++) {
      if (L.dead[this.start[i]] && !L.goal[this.start[i]]) { this.state = 'none'; return; }
      h0 += L.dist[this.start[i]];
    }
    if (h0 >= INF || this.k === 0 || this.k > L.goals.length) { this.state = 'none'; return; }
    for (i = 0; i < this.k; i++) this.box[this.start[i]] = 1;
    for (i = 0; i < this.k; i++) {
      if (!L.goal[this.start[i]] && freezeDeadlock(L, this.box, this.start[i])) { this.state = 'none'; break; }
    }
    for (i = 0; i < this.k; i++) this.box[this.start[i]] = 0;
    if (this.state !== 'running') return;
    this.add(this.start, player, -1, -1, 0, 0, h0);
  }
  Solver.prototype.keyOf = function (crates, player) {
    return String.fromCharCode.apply(null, crates) + String.fromCharCode(player);
  };
  Solver.prototype.prio = function (g, gm, h) {
    // exact: lexicographic (pushes + h, then moves); else f, deeper first on ties
    return this.exact ? (g + h) * 1048576 + gm : (g + h) * 4096 + (4095 - Math.min(g, 4095));
  };
  Solver.prototype.add = function (crates, player, parent, move, g, gm, h) {
    var key = this.keyOf(crates, player), p = this.prio(g, gm, h), old = this.seen.get(key);
    if (old !== undefined && old <= p) return;
    this.seen.set(key, p);
    var id = this.keys.length;
    this.keys.push(key); this.par.push(parent); this.mv.push(move); this.g.push(g); this.gm.push(gm); this.h.push(h);
    this.heap.push(p, id);
    this.nodes++;
  };
  Solver.prototype.run = function (budget) {
    if (this.state !== 'running') return this.state;
    var L = this.L, off = L.off, solid = L.solid, dead = L.dead, dist = L.dist, goal = L.goal, box = this.box, k = this.k;
    var n = L.n, pd = this.pd || (this.pd = new Int32Array(n)), q = this.q || (this.q = new Int32Array(n));
    var crates = new Array(k), next = new Array(k);
    budget = budget || 1e9;
    while (budget-- > 0) {
      if (!this.heap.size()) { this.state = 'none'; return this.state; }
      if (this.nodes > this.maxNodes) { this.state = 'limit'; return this.state; }
      var id = this.heap.pop(), key = this.keys[id], i, d;
      var pr = this.prio(this.g[id], this.gm[id], this.h[id]);
      if (this.seen.get(key) < pr) continue;                       // a better copy was queued later
      for (i = 0; i < k; i++) crates[i] = key.charCodeAt(i);
      var player = key.charCodeAt(k);
      for (i = 0; i < k; i++) box[crates[i]] = 1;
      // where the player can walk (and how far, for move counts)
      for (i = 0; i < n; i++) pd[i] = -1;
      var qh = 0, qt = 0, norm = player;
      pd[player] = 0; q[qt++] = player;
      while (qh < qt) {
        var c = q[qh++];
        if (c < norm) norm = c;
        for (d = 0; d < 4; d++) {
          var t = c + off[d];
          if (pd[t] >= 0 || solid[t] || box[t]) continue;
          pd[t] = pd[c] + 1; q[qt++] = t;
        }
      }
      var ckey = this.exact ? key : key.slice(0, k) + String.fromCharCode(norm);
      if (this.closed.has(ckey)) { for (i = 0; i < k; i++) box[crates[i]] = 0; continue; }
      this.closed.set(ckey, id);
      this.expanded++;
      if (this.h[id] === 0) {
        var all = true;
        for (i = 0; i < k; i++) if (!goal[crates[i]]) { all = false; break; }
        if (all) { for (i = 0; i < k; i++) box[crates[i]] = 0; this.finish(id); return this.state; }
      }
      var g = this.g[id], gm = this.gm[id], h = this.h[id];
      for (i = 0; i < k; i++) {
        var cr = crates[i];
        for (d = 0; d < 4; d++) {
          var o = off[d], to = cr + o, from = cr - o;
          if (pd[from] < 0 || solid[to] || box[to] || dead[to]) continue;
          box[cr] = 0; box[to] = 1;
          var stuck = freezeDeadlock(L, box, to);     // also catches a docked crate freezing a neighbor off its dock
          box[to] = 0; box[cr] = 1;
          if (stuck) continue;
          // new sorted crate list
          var j = 0, m = 0, placed = false;
          for (j = 0; j < k; j++) {
            var v = crates[j];
            if (v === cr) continue;
            if (!placed && to < v) { next[m++] = to; placed = true; }
            next[m++] = v;
          }
          if (!placed) next[m++] = to;
          this.add(next, cr, id, cr * 4 + d, g + 1, gm + pd[from] + 1, h - dist[cr] + dist[to]);
        }
      }
      for (i = 0; i < k; i++) box[crates[i]] = 0;
    }
    return this.state;
  };
  Solver.prototype.finish = function (id) {
    var pushes = [];
    while (id >= 0 && this.mv[id] >= 0) { pushes.push([this.mv[id] >> 2, this.mv[id] & 3]); id = this.par[id]; }
    pushes.reverse();
    this.state = 'solved';
    this.result = { pushes: pushes, lurd: pushesToLurd(this.L, this.start, this.player, pushes) };
    this.result.moves = this.result.lurd ? this.result.lurd.length : 0;
  };
  // Turn a list of pushes [crateCell, dir] into full moves (shortest walks between).
  function pushesToLurd(L, crates, player, pushes) {
    var box = new Uint8Array(L.n), s = '', i, j;
    for (i = 0; i < crates.length; i++) box[crates[i]] = 1;
    for (i = 0; i < pushes.length; i++) {
      var c = pushes[i][0], d = pushes[i][1], stand = c - L.off[d];
      var path = walkPath(L, box, player, stand);
      if (!path || !box[c]) return null;
      for (j = 0; j < path.length; j++) s += DIR_CH.charAt(path[j]);
      s += PUSH_CH.charAt(d);
      box[c] = 0; box[c + L.off[d]] = 1;
      player = c;
    }
    return s;
  }
  // Run a solver to the end (or its node limit).
  function solve(L, crates, player, opts) {
    var S = new Solver(L, crates || L.crates, player == null ? L.player : player, opts);
    S.run();
    return { state: S.state, result: S.result, nodes: S.nodes, expanded: S.expanded };
  }

  // ---------- moving one crate somewhere (tap a crate, then a square) ----------
  // Fewest pushes (then moves) to bring the crate at `from` to `to`, other
  // crates staying put. Returns the moves as text, or null. With to < 0,
  // returns a Uint8Array of every square the crate can be brought to.
  function cratePlan(L, box, player, from, to) {
    var n = L.n, off = L.off, solid = L.solid;
    var bx = new Uint8Array(box); bx[from] = 0;
    var best = new Map(), heap = new Heap(), nodes = [], reachMap = to < 0 ? new Uint8Array(n) : null;
    function push(c, p, parent, d, g, gm) {
      var key = c * n + p, pr = g * 1048576 + gm, old = best.get(key);
      if (old !== undefined && old <= pr) return;
      best.set(key, pr);
      nodes.push([c, p, parent, d, g, gm]);
      heap.push(pr, nodes.length - 1);
    }
    push(from, player, -1, -1, 0, 0);
    var done = new Set(), found = -1, cnt = 0;
    while (heap.size()) {
      var id = heap.pop(), nd = nodes[id], c = nd[0], p = nd[1], key = c * n + p;
      if (done.has(key)) continue;
      done.add(key);
      if (reachMap) reachMap[c] = 1;
      if (c === to) { found = id; break; }
      if (++cnt > 20000) break;
      bx[c] = 1;
      var dist = reach(L, bx, p);
      bx[c] = 0;
      for (var d = 0; d < 4; d++) {
        var t = c + off[d], s = c - off[d];
        if (dist[s] < 0 || solid[t] || bx[t]) continue;
        push(t, c, id, d, nd[4] + 1, nd[5] + dist[s] + 1);
      }
    }
    if (reachMap) { reachMap[from] = 0; return reachMap; }
    if (found < 0) return null;
    var steps = [];
    for (var i = found; nodes[i][2] >= 0; i = nodes[i][2]) steps.push([nodes[nodes[i][2]][0], nodes[i][3]]);
    steps.reverse();
    var crates = [];
    for (var k = 0; k < n; k++) if (box[k]) crates.push(k);
    return pushesToLurd(L, crates, player, steps);
  }

  // ---------- checking a level (editor) ----------
  // { ok, errors: [..], L, crates, docks } — errors are short sentences.
  function validate(src) {
    var L = parseLevel(src), errs = [];
    if (L.err) return { ok: false, errors: [L.err], L: null };
    if (L.players === 0) errs.push('Place the player (@).');
    else if (L.players > 1) errs.push('Only one player, please (' + L.players + ' placed).');
    var nc = L.crates.length, ng = L.goals.length;
    if (!nc) errs.push('Add at least one crate.');
    if (!ng) errs.push('Add at least one dock.');
    if (nc && ng && nc !== ng) errs.push(nc + ' crate' + (nc === 1 ? '' : 's') + ' but ' + ng + ' dock' + (ng === 1 ? '' : 's') + ': the counts must match.');
    if (L.players === 1) {
      if (L.open) errs.push('The floor reaches the edge: close it in with walls.');
      var outC = 0, outG = 0, i;
      for (i = 0; i < L.crates.length; i++) if (!L.inside[L.crates[i]]) outC++;
      for (i = 0; i < L.goals.length; i++) if (!L.inside[L.goals[i]]) outG++;
      if (outC) errs.push(outC + ' crate' + (outC === 1 ? ' is' : 's are') + ' walled off from the player.');
      if (outG) errs.push(outG + ' dock' + (outG === 1 ? ' is' : 's are') + ' walled off from the player.');
      if (!errs.length) {
        var G = newGame(L);
        if (isWon(G)) errs.push('Every crate already sits on a dock.');
        else {
          analyze(L);
          var dl = deadlocks(L, G.box, L.crates);
          if (dl.length) errs.push(dl.length === 1 ? 'One crate can never reach a dock (stuck in a corner or against a wall).' : dl.length + ' crates can never reach a dock.');
        }
      }
    }
    return { ok: !errs.length, errors: errs, L: L, crates: nc, docks: ng };
  }

  // ---------- share codes ----------
  // "CP1:" + base64url( w, h, 3-bit cells…, name length, name UTF-8…, Fletcher-16 )
  var CODE_PREFIX = 'CP1:', CELL_CH = ' #.$*@+';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64enc(bytes) {
    var s = '', i;
    for (i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0, v = (a << 16) | (b << 8) | c;
      s += B64.charAt((v >> 18) & 63) + B64.charAt((v >> 12) & 63);
      if (i + 1 < bytes.length) s += B64.charAt((v >> 6) & 63);
      if (i + 2 < bytes.length) s += B64.charAt(v & 63);
    }
    return s;
  }
  function b64dec(s) {
    var out = [], bits = 0, acc = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s.charAt(i));
      if (v < 0) return null;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
    }
    return out;
  }
  function utf8(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function unutf8(b) {
    var s = '', i = 0;
    while (i < b.length) {
      var c = b[i++];
      if (c >= 0xf0) c = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xe0) c = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xc0) c = ((c & 31) << 6) | (b[i++] & 63);
      if (c >= 0x10000) { c -= 0x10000; s += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 1023)); } else s += String.fromCharCode(c);
    }
    return s;
  }
  function fletcher(b, n) {
    var s1 = 0, s2 = 0;
    for (var i = 0; i < n; i++) { s1 = (s1 + b[i]) % 255; s2 = (s2 + s1) % 255; }
    return [s1, s2];
  }
  function cleanName(s, max) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    var b = utf8(s);
    while (b.length > (max || 48)) { s = s.slice(0, -1); b = utf8(s); }
    return s;
  }
  // Level text (any form parseLevel reads) + name → share code.
  function encodeCode(text, name) {
    var L = parseLevel(text);
    if (L.err) return null;
    var rows = levelText(L).split('\n'), w = L.w, h = L.h, bytes = [w, h], acc = 0, bits = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var v = CELL_CH.indexOf(rows[y].charAt(x) || ' ');
        acc = (acc << 3) | (v < 0 ? 0 : v); bits += 3;
        while (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
      }
    }
    if (bits) bytes.push((acc << (8 - bits)) & 255);
    var nb = utf8(cleanName(name));
    bytes.push(nb.length);
    bytes = bytes.concat(nb);
    var ck = fletcher(bytes, bytes.length);
    bytes.push(ck[0], ck[1]);
    return CODE_PREFIX + b64enc(bytes);
  }
  // Share code (or plain level text) → { text, name } or { err }. A code may be
  // wrapped over lines and have other words before or after it.
  function decodeCode(code) {
    var s = String(code == null ? '' : code).trim();
    var m = /CP1:\s*([A-Za-z0-9_\-]+(?:\s+[A-Za-z0-9_\-]+)*)/.exec(s);
    if (!m) {
      if (/[#]/.test(s) && /[@+]/.test(s)) {               // plain level text pasted
        var P = parseLevel(s);
        return P.err ? { err: P.err } : { text: levelText(P), name: '' };
      }
      return { err: 'That doesn’t look like a level code (it starts with CP1:).' };
    }
    var parts = m[1].split(/\s+/), first = null;
    for (var n = parts.length; n >= 1; n--) {              // drop trailing words until it checks out
      var r = decodeBytes(b64dec(parts.slice(0, n).join('')));
      if (!r.err) return r;
      if (!first) first = r;
    }
    return first;
  }
  function decodeBytes(b) {
    if (!b || b.length < 5) return { err: 'The code is cut short.' };
    var ck = fletcher(b, b.length - 2);
    if (ck[0] !== b[b.length - 2] || ck[1] !== b[b.length - 1]) return { err: 'The code is damaged (a character is missing or changed).' };
    var w = b[0], h = b[1], cells = w * h, need = 2 + Math.ceil(cells * 3 / 8);
    if (!w || !h || w > MAX_W || h > MAX_H || b.length < need + 3) return { err: 'The code is damaged.' };
    var rows = [], acc = 0, bits = 0, p = 2, row = '';
    for (var i = 0; i < cells; i++) {
      while (bits < 3) { acc = (acc << 8) | b[p++]; bits += 8; }
      bits -= 3;
      var v = (acc >> bits) & 7;
      acc &= (1 << bits) - 1;
      if (v >= CELL_CH.length) return { err: 'The code is damaged.' };
      row += CELL_CH.charAt(v);
      if (row.length === w) { rows.push(row.replace(/\s+$/, '')); row = ''; }
    }
    var nl = b[need];
    if (need + 1 + nl + 2 !== b.length) return { err: 'The code is damaged.' };
    return { text: rows.join('\n'), name: cleanName(unutf8(b.slice(need + 1, need + 1 + nl))) };
  }

  // ---------- progress + custom levels (synced blob) ----------
  // { v:1, best: { <levelId>: { s: stars, p: fewest pushes, m: fewest moves, t: first solved (s) } },
  //   custom: [ { id, name, map, u: edited (s), par: [p, m] | null } ], gone: { <customId>: deleted (s) } }
  function stars(par, pushes, moves) {
    if (!par) return 1;
    return 1 + (pushes <= par[0] ? 1 : 0) + (moves <= par[1] ? 1 : 0);
  }
  function num(v, lo, hi) { v = +v; return isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null; }
  function normalizeData(d) {
    var out = { v: 1, best: {}, custom: [], gone: {} }, k;
    if (!d || typeof d !== 'object') return out;
    if (d.best && typeof d.best === 'object') {
      for (k in d.best) {
        if (!Object.prototype.hasOwnProperty.call(d.best, k) || !/^[\w:-]{1,40}$/.test(k)) continue;
        var b = d.best[k];
        if (!b || typeof b !== 'object') continue;
        var s = num(b.s, 1, 3), p = num(b.p, 0, 1e6), m = num(b.m, 0, 1e7);
        if (!s || p == null || m == null) continue;
        out.best[k] = { s: s, p: p, m: m, t: num(b.t, 0, 1e11) || 0 };
      }
    }
    if (d.gone && typeof d.gone === 'object') {
      for (k in d.gone) if (Object.prototype.hasOwnProperty.call(d.gone, k) && /^[\w-]{1,40}$/.test(k)) { var t = num(d.gone[k], 0, 1e11); if (t != null) out.gone[k] = t; }
    }
    if (Array.isArray(d.custom)) {
      var ids = {};
      for (var i = 0; i < d.custom.length && out.custom.length < 200; i++) {
        var c = d.custom[i];
        if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[\w-]{1,40}$/.test(c.id) || ids[c.id]) continue;
        if (typeof c.map !== 'string' || c.map.length > 4000) continue;
        var par = Array.isArray(c.par) && num(c.par[0], 1, 1e6) != null && num(c.par[1], 1, 1e7) != null ? [num(c.par[0], 1, 1e6), num(c.par[1], 1, 1e7)] : null;
        ids[c.id] = 1;
        out.custom.push({ id: c.id, name: cleanName(c.name, 48) || 'Untitled', map: c.map, u: num(c.u, 0, 1e11) || 0, par: par });
      }
    }
    return out;
  }
  // Merge two copies (order doesn't matter): best result per level, newest edit per custom level, deletions win over older edits.
  function mergeData(a, b) {
    a = normalizeData(a); b = normalizeData(b);
    var out = { v: 1, best: {}, custom: [], gone: {} }, k;
    [a, b].forEach(function (src) {
      for (k in src.best) {
        var x = src.best[k], y = out.best[k];
        out.best[k] = y ? { s: Math.max(x.s, y.s), p: Math.min(x.p, y.p), m: Math.min(x.m, y.m), t: x.t && y.t ? Math.min(x.t, y.t) : x.t || y.t } : { s: x.s, p: x.p, m: x.m, t: x.t };
      }
      for (k in src.gone) out.gone[k] = Math.max(out.gone[k] || 0, src.gone[k]);
    });
    var byId = {}, order = [];
    [a, b].forEach(function (src) {
      src.custom.forEach(function (c) {
        var o = byId[c.id];
        if (!o) { order.push(c.id); byId[c.id] = c; } else if (c.u > o.u || (c.u === o.u && (c.map + c.name) > (o.map + o.name))) byId[c.id] = c;
      });
    });
    order.sort(function (x, y) { return (byId[x].u - byId[y].u) || (x < y ? -1 : x > y ? 1 : 0); });
    order.forEach(function (id) {
      var c = byId[id];
      if (out.gone[id] != null && out.gone[id] >= c.u) return;
      out.custom.push({ id: c.id, name: c.name, map: c.map, u: c.u, par: c.par ? c.par.slice() : null });
    });
    for (k in out.gone) if (out.gone[k] < Date.now() / 1000 - 400 * 86400) delete out.gone[k];   // old tombstones expire
    return out;
  }
  // Key order doesn't matter: compare a canonical form.
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function sameData(a, b) { return canon(normalizeData(a)) === canon(normalizeData(b)); }
  // Record a finished level; returns { stars, improved, best }.
  function recordWin(data, id, par, pushes, moves, nowS) {
    var s = stars(par, pushes, moves), b = data.best[id];
    var nb = b ? { s: Math.max(b.s, s), p: Math.min(b.p, pushes), m: Math.min(b.m, moves), t: b.t || nowS } : { s: s, p: pushes, m: moves, t: nowS };
    var improved = !b || nb.s > b.s || nb.p < b.p || nb.m < b.m;
    data.best[id] = nb;
    return { stars: s, improved: improved, first: !b, best: nb };
  }

  var api = {
    DIR_CH: DIR_CH, PUSH_CH: PUSH_CH, DXS: DXS, DYS: DYS, MAX_W: MAX_W, MAX_H: MAX_H,
    parseLevel: parseLevel, levelText: levelText, cellXY: cellXY, cellAt: cellAt, analyze: analyze,
    freezeDeadlock: freezeDeadlock, deadlocks: deadlocks, reach: reach, walkPath: walkPath,
    newGame: newGame, crateList: crateList, canStep: canStep, doStep: doStep, undo: undo, redo: redo, restart: restart,
    isWon: isWon, lurd: lurd, replay: replay, dirOf: dirOf,
    Solver: Solver, solve: solve, pushesToLurd: pushesToLurd, cratePlan: cratePlan, Heap: Heap,
    validate: validate, encodeCode: encodeCode, decodeCode: decodeCode, cleanName: cleanName,
    stars: stars, normalizeData: normalizeData, mergeData: mergeData, sameData: sameData, recordWin: recordWin
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // UI (browser only)
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('crates.css');
  var DATA_URL = Cade.asset('crates-levels.js');

  var PANEL_ID = 'crates-panel', NAME = 'Crate Pusher';
  var K_DATA = 'cade-crates-data', K_CUR = 'cade-crates-cur', K_SOUND = 'cade-crates-sound', K_SEEN = 'cade-crates-seen', K_DRAFT = 'cade-crates-draft';
  var SKIP = 3;                                    // unsolved levels you may skip past
  var STEP_MS = 105, WALK_MS = 62, QUEUE_MAX = 3;
  var HINT_NODES = 300000, CHECK_NODES = 500000;
  var ED_MIN = 3, ED_MAX = 20;
  var S = null;                                    // the live session (one panel at a time)
  if (window.__CADE_UNIT__) window.__CADE_UNIT__.crates = { live: function () { return S; }, api: api };
  var PACK = null, packLoading = null;             // { chapters, levels: [{ id, name, map, par, tip, ch, n, L }] }
  var blob = null, data = null;                    // synced progress + custom levels

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function sdel(k) { try { Cade.store.remove(k); } catch (e) {} }
  function readJSON(k, d) { try { var v = sget(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function esc(t) { return Cade.escapeHtml ? Cade.escapeHtml(String(t)) : String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(msg, type) { if (Cade.showToast) Cade.showToast(msg, type || 'info', 1900); }
  function plural(n, w) { return n + ' ' + (n === 1 ? w : /(s|sh|ch|x)$/.test(w) ? w + 'es' : w + 's'); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  function reduced() { try { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function undoWord() { return S && S.coarse ? 'Undo (↶)' : 'Undo (<b>Z</b>)'; }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }

  // ---------- levels ----------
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
  function ensurePack() {
    if (PACK) return Promise.resolve(PACK);
    if (!packLoading) {
      packLoading = loadScript(DATA_URL, function () { return !!window.__CratesLevels; }).then(function () {
        var D = window.__CratesLevels, chs = D.chapters, lv = [];
        D.levels.forEach(function (l, i) {
          var ci = 0;
          for (var c = 0; c < chs.length; c++) if (l.id.charAt(0) === chs[c].id) ci = c;
          var n = 1;
          for (var j = 0; j < i; j++) if (D.levels[j].id.charAt(0) === l.id.charAt(0)) n++;
          lv.push({ id: l.id, name: l.name, map: l.map, par: l.par, tip: l.tip || '', ch: ci, n: n, idx: i, label: (ci + 1) + '-' + n });
        });
        PACK = { chapters: chs, levels: lv };
        return PACK;
      }, function (e) { packLoading = null; throw e; });
    }
    return packLoading;
  }
  function levelL(ref) {
    if (!ref.L) ref.L = parseLevel(ref.map);
    return ref.L;
  }
  function packIndex(id) { if (!PACK) return -1; for (var i = 0; i < PACK.levels.length; i++) if (PACK.levels[i].id === id) return i; return -1; }

  // ---------- progress + custom levels: synced blob, local shadow ----------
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
    if (S) syncHud();
  }
  function loadData() {
    if (!blob && Cade.syncedBlob) { try { blob = Cade.syncedBlob('crates', { onChange: onRemote }); } catch (e) { blob = null; } }
    var shadow = readJSON(K_DATA, null), remote = null;
    try { remote = blob ? blob.get() : null; } catch (e) { remote = null; }
    data = mergeData(shadow, remote);
    if (blob && !sameData(data, remote)) persist(); else saveShadow();
  }
  function bestOf(key) { return data && data.best[key] ? data.best[key] : null; }
  function bestKey(ref) { return ref.kind === 'custom' ? 'u-' + ref.id : ref.id; }
  function unlocked(i) {
    var miss = 0;
    for (var j = 0; j < i; j++) if (!bestOf(PACK.levels[j].id)) miss++;
    return miss <= SKIP;
  }
  function starTotal() {
    var n = 0;
    if (PACK) for (var i = 0; i < PACK.levels.length; i++) { var b = bestOf(PACK.levels[i].id); if (b) n += b.s; }
    return n;
  }
  function customById(id) { if (!data) return null; for (var i = 0; i < data.custom.length; i++) if (data.custom[i].id === id) return data.custom[i]; return null; }

  // ---------- sound: a tiny WebAudio voice, made on a gesture, closed with the panel ----------
  function Snd(on) { this.on = !!on; this.ac = null; }
  Snd.prototype.ensure = function () {
    if (!this.on) return;
    if (!this.ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ac = new AC(); } catch (e) { this.ac = null; return; }
    }
    if (this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) {} }
  };
  Snd.prototype.tone = function (f, dur, type, vol, slide, delay) {
    var ac = this.ac;
    if (!this.on || !ac || ac.state === 'closed') return;
    try {
      var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.04, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };

  // ---------- icons ----------
  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC = {
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.9"/><path d="M12 17h.01"/>'),
    sndOn: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    sndOff: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    restart: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    prev: svg('<path d="m15 18-6-6 6-6"/>'),
    next: svg('<path d="m9 18 6-6-6-6"/>'),
    up: svg('<path d="m6 15 6-6 6 6"/>'),
    down: svg('<path d="m6 9 6 6 6-6"/>'),
    left: svg('<path d="m15 18-6-6 6-6"/>'),
    right: svg('<path d="m9 18 6-6-6-6"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    play: svg('<path d="M7 4v16l13-8z"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>')
  };

  // ---------- theme colors (from the app's CSS variables) ----------
  function parseCol(str, d) {
    str = (str || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(str);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(str);
    return m ? [+m[1], +m[2], +m[3]] : d;
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) {
    var r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function readTheme() {
    var cs = getComputedStyle(S.panel);
    function v(n, d) { return parseCol(cs.getPropertyValue(n), d); }
    var bg = v('--bg', [250, 250, 249]), tx = v('--text', [28, 25, 23]), ac = v('--accent', [15, 149, 152]);
    var er = v('--error', [220, 38, 38]), ok = v('--success', [22, 163, 74]), am = v('--ws-amber-fg', [180, 83, 9]);
    var dark = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 < 0.45;
    S.dark = dark;
    S.font = (cs.getPropertyValue('--font-mono') || '').trim() || 'ui-monospace, monospace';
    S.col = {
      bg: rgb(bg), text: rgb(tx),
      floor: rgb(mix(bg, tx, dark ? 0.05 : 0.035)), dot: rgb(mix(bg, tx, dark ? 0.24 : 0.2)),
      grid: rgb(mix(bg, tx, dark ? 0.1 : 0.08)),
      wall: rgb(mix(bg, tx, dark ? 0.13 : 0.085)), wallInk: rgb(mix(bg, tx, dark ? 0.3 : 0.25)),
      dock: rgb(ac), dockFill: rgb(mix(bg, ac, dark ? 0.16 : 0.1)),
      crate: rgb(mix(bg, am, dark ? 0.2 : 0.13)), crateEdge: rgb(mix(bg, am, dark ? 0.75 : 0.7)), crateInk: rgb(mix(bg, am, dark ? 0.85 : 0.85)),
      home: rgb(mix(bg, ok, dark ? 0.22 : 0.15)), homeEdge: rgb(mix(bg, ok, dark ? 0.8 : 0.75)), homeInk: rgb(ok),
      stuck: rgb(mix(bg, er, dark ? 0.2 : 0.12)), stuckEdge: rgb(er), stuckInk: rgb(er),
      player: rgb(tx), playerBg: rgb(mix(bg, ac, dark ? 0.3 : 0.18)),
      accent: rgb(ac), accentSoft: rgb(ac, 0.35), shade: rgb(bg, 0.6)
    };
  }

  // ---------- layout ----------
  function availH(vh) {
    var head = S.panel.querySelector('.cade-panel-head'), hh = head ? head.offsetHeight : 40, other = 0, n = 0;
    Array.prototype.forEach.call(S.root.children, function (el) {
      if (el === S.stage || el === S.ovl || el === S.live) return;
      if (el.offsetParent === null && getComputedStyle(el).display === 'none') return;
      other += el.offsetHeight; n++;
    });
    var phone = (window.innerWidth || 800) <= 560;
    var top = phone ? 42 : 48 + 8;
    return vh - top - hh - other - n * 6 - (phone ? 20 : 24);
  }
  function layout() {
    var vw = window.innerWidth || 800, vh = window.innerHeight || 600, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw <= 560;
    var sw = phone ? Math.max(240, vw - 42) : Math.max(300, Math.min(470, vw - 56));
    var sh = Math.max(180, Math.min(availH(vh), Math.round(sw * (phone ? 1.08 : 0.96))));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    S.sw = sw; S.sh = sh;
    S.cv.style.width = sw + 'px'; S.cv.style.height = sh + 'px';
    S.stage.style.width = sw + 'px'; S.stage.style.height = sh + 'px';
    S.root.style.width = sw + 'px';
    S.cv.width = Math.round(sw * dpr); S.cv.height = Math.round(sh * dpr);
    S.dpr = dpr;
    fitBoard();
  }
  // Cell size and origin for the board in view (play or editor).
  function fitBoard() {
    var w, h;
    if (S.mode === 'edit' && S.ed) { w = S.ed.w; h = S.ed.h; } else if (S.G) { w = S.G.L.w; h = S.G.L.h; } else { w = 8; h = 8; }
    var pad = 8, cs = Math.floor(Math.min((S.sw - pad * 2) / w, (S.sh - pad * 2) / h, S.mode === 'edit' ? 44 : 54));
    cs = Math.max(cs, 10);
    S.cs = cs;
    S.ox = Math.round((S.sw - cs * w) / 2);
    S.oy = Math.round((S.sh - cs * h) / 2);
  }
  function refit() {
    if (!S || isMin()) return;
    layout();
    draw();
  }

  // ---------- drawing ----------
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function glyph(c, ch, x, y, size, col, weight) {
    c.font = (weight || 700) + ' ' + size.toFixed(1) + 'px ' + S.font;
    c.fillStyle = col;
    c.fillText(ch, x, y);
  }
  function drawWall(c, x, y, s) {
    c.fillStyle = S.col.wall;
    c.fillRect(x, y, s + 0.5, s + 0.5);
    glyph(c, '#', x + s / 2, y + s / 2 + s * 0.03, s * 0.5, S.col.wallInk, 500);
  }
  function drawFloor(c, x, y, s) {
    c.fillStyle = S.col.floor;
    c.fillRect(x, y, s + 0.5, s + 0.5);
    glyph(c, '·', x + s / 2, y + s / 2, s * 0.5, S.col.dot, 400);
  }
  function drawDock(c, x, y, s) {
    var k = S.col, m = s * 0.17;
    c.fillStyle = k.dockFill;
    rrect(c, x + m, y + m, s - 2 * m, s - 2 * m, s * 0.12); c.fill();
    c.save();
    c.setLineDash([s * 0.09, s * 0.07]);
    c.lineWidth = Math.max(1, s * 0.045); c.strokeStyle = k.dock;
    rrect(c, x + m, y + m, s - 2 * m, s - 2 * m, s * 0.12); c.stroke();
    c.restore();
    glyph(c, 'x', x + s / 2, y + s / 2 - s * 0.02, s * 0.46, k.dock, 700);
  }
  // state: 0 loose, 1 home (on a dock), 2 stuck
  function drawCrate(c, x, y, s, state, glow) {
    var k = S.col, m = s * 0.09, f = state === 1 ? k.home : state === 2 ? k.stuck : k.crate;
    var e = state === 1 ? k.homeEdge : state === 2 ? k.stuckEdge : k.crateEdge, ink = state === 1 ? k.homeInk : state === 2 ? k.stuckInk : k.crateInk;
    c.fillStyle = f;
    rrect(c, x + m, y + m, s - 2 * m, s - 2 * m, s * 0.1); c.fill();
    c.lineWidth = Math.max(1.2, s * 0.05); c.strokeStyle = e; c.stroke();
    // slats: [ X ] in glyphs, sized to the cell
    glyph(c, '[', x + s * 0.27, y + s / 2, s * 0.5, ink, 600);
    glyph(c, ']', x + s * 0.73, y + s / 2, s * 0.5, ink, 600);
    glyph(c, state === 2 ? '!' : 'X', x + s / 2, y + s / 2 + s * 0.01, s * 0.46, ink, 800);
    if (glow) {
      c.lineWidth = Math.max(2, s * 0.07); c.strokeStyle = k.accent;
      rrect(c, x + m * 0.2, y + m * 0.2, s - m * 0.4, s - m * 0.4, s * 0.14); c.stroke();
    }
  }
  function drawPlayer(c, x, y, s, ghost) {
    var k = S.col;
    c.save();
    if (ghost) c.globalAlpha = 0.45;
    c.fillStyle = k.playerBg;
    c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.36, 0, Math.PI * 2); c.fill();
    glyph(c, '@', x + s / 2, y + s / 2 + s * 0.02, s * 0.62, ghost ? k.accent : k.player, 800);
    c.restore();
  }
  function ease(t) { return 1 - (1 - t) * (1 - t); }
  function cellPos(L, k) { var xy = cellXY(L, k); return [S.ox + xy[0] * S.cs, S.oy + xy[1] * S.cs]; }

  function draw() {
    if (!S || !S.col) return;
    var c = S.ctx, dpr = S.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, S.sw, S.sh);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (S.mode === 'edit') { drawEditor(c); return; }
    if (!S.G) {
      glyph(c, S.loadErr ? 'couldn’t load the levels' : 'loading…', S.sw / 2, S.sh / 2, 14, S.col.dot, 600);
      return;
    }
    var G = S.G, L = G.L, s = S.cs, x, y, k, p;
    // static: floor, walls, docks
    for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) {
      k = cellAt(L, x, y);
      var px = S.ox + x * s, py = S.oy + y * s;
      if (L.wall[k]) drawWall(c, px, py, s);
      else if (L.inside[k]) { drawFloor(c, px, py, s); if (L.goal[k]) drawDock(c, px, py, s); }
    }
    // tap targets for a selected crate
    if (S.sel >= 0 && S.selMap) {
      c.fillStyle = S.col.accent; c.strokeStyle = S.col.accent; c.lineWidth = Math.max(1.5, s * 0.05);
      for (k = 0; k < L.n; k++) if (S.selMap[k]) {
        p = cellPos(L, k);
        c.beginPath();
        if (L.goal[k]) { c.arc(p[0] + s / 2, p[1] + s / 2, s * 0.3, 0, Math.PI * 2); c.stroke(); }
        else { c.arc(p[0] + s / 2, p[1] + s / 2, Math.max(2.5, s * 0.09), 0, Math.PI * 2); c.fill(); }
      }
    }
    // the hint: arrow on the square the crate goes to
    var hint = S.hintShow;
    if (hint && !S.anim) {
      p = cellPos(L, hint.to);
      c.save();
      c.globalAlpha = 0.85;
      glyph(c, '↑→↓←'.charAt(hint.d), p[0] + s / 2, p[1] + s / 2, s * 0.62, S.col.accent, 800);
      c.restore();
      p = cellPos(L, hint.stand);
      if (hint.stand !== G.player) drawPlayer(c, p[0], p[1], s, true);
    }
    // crates (the one being pushed is drawn moving)
    var A = S.anim, t = A ? ease(Math.min(1, (now() - A.t0) / A.dur)) : 1;
    var stuck = S.stuck || [], win = S.winT ? now() - S.winT : -1;
    for (k = 0; k < L.n; k++) {
      if (!G.box[k]) continue;
      p = cellPos(L, k);
      if (A && A.crateTo === k && A.crate >= 0) {
        var q = cellPos(L, A.crate);
        p = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t];
      }
      var st = L.goal[k] ? 1 : stuck.indexOf(k) >= 0 ? 2 : 0;
      if (A && A.crateTo === k && t < 1) st = L.goal[A.crate] && !L.goal[k] ? 0 : st;
      var gl = (S.sel === k) || (hint && hint.crate === k && !A);
      if (win >= 0 && win < 900) {
        c.save();
        var ph = Math.sin(Math.min(1, win / 900) * Math.PI);
        c.translate(p[0] + s / 2, p[1] + s / 2); c.scale(1 + ph * 0.08, 1 + ph * 0.08); c.translate(-p[0] - s / 2, -p[1] - s / 2);
        drawCrate(c, p[0], p[1], s, st, gl);
        c.restore();
      } else drawCrate(c, p[0], p[1], s, st, gl);
    }
    // player
    p = cellPos(L, G.player);
    if (A) {
      var f = cellPos(L, A.from);
      p = [f[0] + (p[0] - f[0]) * t, f[1] + (p[1] - f[1]) * t];
    }
    drawPlayer(c, p[0], p[1], s, false);
  }

  // rAF loop: runs only while something moves
  function requestDraw() {
    if (!S || S.raf || isMin()) return;
    S.raf = requestAnimationFrame(frame);
  }
  function frame() {
    if (!S) return;
    S.raf = 0;
    if (!S.panel.isConnected) return;
    var A = S.anim, more = false;
    if (A && now() - A.t0 >= A.dur) { S.anim = null; afterStep(A); }
    draw();
    if (S.anim) more = true;
    if (S.winT && now() - S.winT < 900) more = true;
    if (more) requestDraw();
  }

  // ---------- play ----------
  function setMsg(html, kind) {
    S.msgEl.innerHTML = html || '';
    S.msgEl.className = 'crt-msg' + (kind ? ' crt-' + kind : '');
  }
  function baseMsg() {
    var ref = S.ref;
    if (!ref) return setMsg('');
    if (ref.kind === 'test') return setMsg('Testing your level — ' + (S.coarse ? '✎' : '<b>Esc</b> or ✎') + ' goes back to the editor.', 'note');
    if (ref.tip) return setMsg(esc(ref.tip), 'tip');
    setMsg('');
  }
  function startLevel(ref, resume) {
    cancelHint();
    S.ref = ref;
    S.queue = []; S.anim = null; S.sel = -1; S.selMap = null; S.stuck = []; S.winT = 0; S.won = false; S.hintShow = null; S.hintPlan = null;
    var L = levelL(ref);
    S.G = newGame(L);
    if (resume) replay(S.G, resume);
    S.won = isWon(S.G);
    S.mode = 'play';
    syncMode();
    if (ref.kind === 'pack') sset(K_CUR, JSON.stringify({ id: ref.id, m: lurd(S.G) }));
    else if (ref.kind === 'custom') sset(K_CUR, JSON.stringify({ id: 'u-' + ref.id, m: lurd(S.G) }));
    baseMsg();
    checkStuck(true);
    layout();
    syncHud();
    draw();
  }
  function refPack(i) { var l = PACK.levels[i]; return { kind: 'pack', id: l.id, idx: i, name: l.name, label: l.label, par: l.par, tip: l.tip, map: l.map, L: levelL(l) }; }
  function refCustom(c) { return { kind: 'custom', id: c.id, name: c.name, label: 'MY', par: c.par, tip: '', map: c.map }; }
  function resumeMoves(ref) {
    var cur = readJSON(K_CUR, null);
    return cur && typeof cur.m === 'string' && cur.id === bestKey(ref) ? cur.m : null;
  }
  function saveCur() {
    if (!S || !S.ref || S.ref.kind === 'test') return;
    clearTimeout(S.curT);
    S.curT = setTimeout(function () {
      if (!S || !S.G) return;
      sset(K_CUR, JSON.stringify({ id: S.ref.kind === 'custom' ? 'u-' + S.ref.id : S.ref.id, m: S.won ? '' : lurd(S.G) }));
    }, 250);
  }

  function enqueue(d, fromKey) {
    if (!S || !S.G || S.won || S.mode !== 'play' || S.ovlKind) return;
    if (fromKey && S.queue.length >= QUEUE_MAX) return;
    if (fromKey && S.walking) { S.queue = []; S.walking = false; }
    S.queue.push(d);
    pump();
  }
  function pump() {
    if (!S || S.anim || !S.queue.length) return;
    var d = S.queue.shift(), r = doStep(S.G, d);
    if (!r) { S.queue = []; S.walking = false; bump(); return; }
    clearSel();
    var dur = reduced() ? 0 : (S.walking ? WALK_MS : STEP_MS) * (r.push && !S.walking ? 1.1 : 1);
    S.anim = { t0: now(), dur: dur, from: r.from, to: r.to, crate: r.crate, crateTo: r.crateTo };
    if (r.push) S.snd.tone(S.G.L.goal[r.crateTo] ? 660 : 180, 0.07, 'triangle', 0.05);
    else if (!S.walking) S.snd.tone(1200, 0.012, 'square', 0.012);
    changed(r.push);
    if (dur <= 0) { S.anim = null; afterStep(r); draw(); return; }
    requestDraw();
  }
  function afterStep(A) {
    if (!S) return;
    if (A && A.crate >= 0 && !A.undo) {
      if (S.G.L.goal[A.crateTo]) S.snd.tone(990, 0.09, 'sine', 0.04, 1320);
    }
    if (!S.won && isWon(S.G)) { win(); return; }
    if (S.queue.length) pump();
    else { S.walking = false; draw(); }
  }
  function bump() {
    S.snd.tone(90, 0.06, 'sine', 0.04);
    if (Cade.haptic) Cade.haptic(8);
  }
  // After any change of position: counters, hint, stuck crates, save.
  function changed(pushed) {
    if (S.hintRun) { cancelHint(); baseMsg(); }
    if (S.hintShow) { S.hintShow = null; baseMsg(); }
    if (pushed) checkStuck(); else syncHud();
    saveCur();
  }
  function checkStuck(quiet) {
    var G = S.G, before = (S.stuck || []).length;
    S.stuck = deadlocks(G.L, G.box, crateList(G));
    if (S.stuck.length && !before && !quiet) {
      setMsg('That crate can’t reach a dock any more. ' + undoWord() + ' takes the push back.', 'warn');
      if (Cade.haptic) Cade.haptic(14);
    } else if (!S.stuck.length && before) baseMsg();
    syncHud();
  }
  // Finish any step in motion at once (the move itself has already happened).
  function snap() {
    S.anim = null; S.queue = []; S.walking = false;
    if (S.G && !S.won && isWon(S.G)) win();
  }
  function doUndo() {
    if (!S || !S.G || S.mode !== 'play') return;
    snap();
    if (S.won) { S.won = false; S.winT = 0; }
    var r = undo(S.G);
    if (!r) return;
    clearSel();
    var dur = reduced() ? 0 : STEP_MS * 0.8;
    S.anim = dur ? { t0: now(), dur: dur, from: r.from, to: r.to, crate: r.crate, crateTo: r.crateTo, undo: true } : null;
    changed(false);
    if (r.push) checkStuck(true);
    requestDraw(); draw();
  }
  function doRedo() {
    if (!S || !S.G || S.mode !== 'play' || S.won) return;
    snap();
    var r = redo(S.G);
    if (!r) return;
    clearSel();
    var dur = reduced() ? 0 : STEP_MS * 0.8;
    S.anim = dur ? { t0: now(), dur: dur, from: r.from, to: r.to, crate: r.crate, crateTo: r.crateTo } : null;
    changed(r.push);
    if (!dur) afterStep(r);
    requestDraw(); draw();
  }
  // Restart = undo everything (so Y can bring it all back).
  function doRestart() {
    if (!S || !S.G || S.mode !== 'play') return;
    snap();
    if (!S.G.hist.length) return;
    while (undo(S.G)) {}
    S.won = false; S.winT = 0;
    clearSel(); cancelHint(); S.hintPlan = null; S.hintShow = null;
    S.stuck = [];
    baseMsg();
    changed(false);
    checkStuck(true);
    draw();
  }

  function win() {
    S.won = true;
    S.queue = []; S.walking = false;
    S.winT = now();
    var G = S.G, ref = S.ref, rec = null;
    S.snd.tone(523, 0.12, 'triangle', 0.05); S.snd.tone(659, 0.12, 'triangle', 0.05, 0, 0.1); S.snd.tone(784, 0.22, 'triangle', 0.05, 0, 0.2);
    if (Cade.haptic) Cade.haptic(20);
    if (ref.kind !== 'test') {
      rec = recordWin(data, bestKey(ref), ref.par, G.pushes, G.moves, nowS());
      persist();
      sset(K_CUR, JSON.stringify({ id: bestKey(ref), m: '' }));
    } else if (S.ed) {
      S.ed.tested = { p: G.pushes, m: G.moves };
    }
    S.live.textContent = 'Solved in ' + plural(G.pushes, 'push') + ' and ' + plural(G.moves, 'move') + '.';
    syncHud();
    requestDraw();
    clearTimeout(S.winCardT);
    S.winCardT = setTimeout(function () { if (S && S.won) showOverlay('win', rec); }, reduced() ? 150 : 650);
  }

  // ---------- tap and swipe on the board ----------
  function cellFromEvent(e) {
    var r = S.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var cx = Math.floor((x - S.ox) / S.cs), cy = Math.floor((y - S.oy) / S.cs);
    return [cx, cy];
  }
  function clearSel() { S.sel = -1; S.selMap = null; }
  function tapCell(cx, cy) {
    var G = S.G, L = G.L, k = cellAt(L, cx, cy);
    if (k < 0 || S.won) { clearSel(); draw(); return; }
    if (S.anim || S.queue.length) { snap(); }
    if (G.box[k]) {
      if (S.sel === k) { clearSel(); draw(); return; }
      var m = cratePlan(L, G.box, G.player, k, -1), any = false;
      analyze(L);
      for (var i = 0; i < m.length; i++) { if (L.dead[i]) m[i] = 0; if (m[i]) any = true; }   // never offer a dead square
      if (!any) { clearSel(); setMsg('That crate can’t be moved from here.', 'note'); bump(); draw(); return; }
      S.sel = k; S.selMap = m;
      draw();
      return;
    }
    if (S.sel >= 0 && S.selMap && S.selMap[k]) {
      var plan = cratePlan(L, G.box, G.player, S.sel, k);
      clearSel();
      if (plan) runMoves(plan);
      draw();
      return;
    }
    clearSel();
    if (L.solid[k] || k === G.player) { draw(); return; }
    var path = walkPath(L, G.box, G.player, k);
    if (!path) { bump(); draw(); return; }
    S.walking = true;
    S.queue = path.slice();
    pump();
  }
  function runMoves(str) {
    var dirs = [];
    for (var i = 0; i < str.length; i++) dirs.push(dirOf(str.charAt(i)));
    S.walking = true;
    S.queue = dirs;
    pump();
  }
  function onDown(e) {
    if (!S || S.ovlKind) return;
    S.snd.ensure();
    if (S.mode === 'edit') { edDown(e); return; }
    S.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now(), done: false };
    try { S.cv.setPointerCapture(e.pointerId); } catch (er) {}
    e.preventDefault();
  }
  function swipeDir(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
  function onMove(e) {
    if (!S) return;
    if (S.mode === 'edit') { edMove(e); return; }
    var P = S.ptr;
    if (!P || P.id !== e.pointerId) return;
    var dx = e.clientX - P.x, dy = e.clientY - P.y, th = Math.max(18, S.cs * 0.55);
    if (Math.abs(dx) > th || Math.abs(dy) > th) {
      // a swipe: one step, then each further cell-length of drag in the same direction is another
      enqueue(swipeDir(dx, dy), false);
      P.x = e.clientX; P.y = e.clientY; P.done = true;
    }
  }
  function onUp(e) {
    if (!S) return;
    if (S.mode === 'edit') { edUp(e); return; }
    var P = S.ptr;
    S.ptr = null;
    if (!P || P.id !== e.pointerId || P.done || e.type === 'pointercancel') return;
    var dx = e.clientX - P.x, dy = e.clientY - P.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { enqueue(swipeDir(dx, dy), false); return; }
    var c = cellFromEvent(e);
    if (S.G) tapCell(c[0], c[1]);
  }

  // ---------- hint (solver from here, time-sliced) ----------
  // Crates + the area the player can walk in (where exactly doesn't matter to a plan of pushes).
  function keyFor(L, box, player) {
    var d = reach(L, box, player), m = player, list = [];
    for (var k = 0; k < L.n; k++) { if (d[k] >= 0 && k < m) m = k; if (box[k]) list.push(k); }
    return list.join(',') + '@' + m;
  }
  function posKey(G) { return keyFor(G.L, G.box, G.player); }
  function cancelHint() {
    if (!S) return;
    if (S.hintRun) { S.hintRun.cancelled = true; S.hintRun = null; }
    if (S.btn && S.btn.hint) S.btn.hint.classList.remove('crt-busy');
    if (S.pad && S.pad.hint) S.pad.hint.classList.remove('crt-busy');
  }
  function showNextPush(plan) {
    var G = S.G, L = G.L, step = plan.pushes[plan.i];
    var c = step[0], d = step[1];
    S.hintShow = { crate: c, d: d, to: c + L.off[d], stand: c - L.off[d] };
    var left = plan.pushes.length - plan.i;
    setMsg('Next: push the ringed crate ' + ['up', 'right', 'down', 'left'][d] + ' — ' + plural(left, 'push') + ' to go. ' + (S.coarse ? 'Tap the bulb again to do it.' : '<b>H</b> again does it.'), 'hint');
    draw();
  }
  function hint() {
    if (!S || !S.G || S.won || S.mode !== 'play') return;
    snap();
    var G = S.G;
    // Second press on a shown hint: walk there and push.
    if (S.hintShow && S.hintPlan && S.hintPlan.pos === posKey(G)) {
      var h = S.hintShow, path = walkPath(G.L, G.box, G.player, h.stand);
      if (path) {
        var str = '';
        for (var i = 0; i < path.length; i++) str += DIR_CH.charAt(path[i]);
        str += PUSH_CH.charAt(h.d);
        var plan = S.hintPlan;
        plan.i++;
        S.hintShow = null;
        plan.pos = predictPos(G, h);                  // the position after this push is the plan's next step
        if (plan.i >= plan.pushes.length) S.hintPlan = null;
        baseMsg();
        runMoves(str);
        return;
      }
    }
    if (S.stuck && S.stuck.length) {
      setMsg('A crate is stuck (marked !), so this can’t be finished from here. ' + undoWord() + ' back past that push.', 'warn');
      return;
    }
    if (S.hintPlan && S.hintPlan.pos === posKey(G) && S.hintPlan.i < S.hintPlan.pushes.length) { showNextPush(S.hintPlan); return; }
    if (S.hintRun) return;
    var solver = new Solver(G.L, crateList(G), G.player, { maxNodes: HINT_NODES });
    var run = { cancelled: false, pos: posKey(G), t0: now() };
    S.hintRun = run;
    S.btn.hint.classList.add('crt-busy'); if (S.pad.hint) S.pad.hint.classList.add('crt-busy');
    setMsg('Thinking…', 'hint');
    (function slice() {
      if (run.cancelled || !S || S.hintRun !== run) return;
      var t = now(), st;
      do { st = solver.run(400); } while (st === 'running' && now() - t < 14);
      if (st === 'running') { setTimeout(slice, 0); return; }
      S.hintRun = null;
      S.btn.hint.classList.remove('crt-busy'); if (S.pad.hint) S.pad.hint.classList.remove('crt-busy');
      if (st === 'solved') {
        S.hintPlan = { pos: run.pos, pushes: solver.result.pushes, i: 0 };
        if (!S.hintPlan.pushes.length) { setMsg('', ''); return; }
        showNextPush(S.hintPlan);
      } else if (st === 'none') {
        setMsg('There’s no way to finish from here. ' + undoWord() + ' a few moves and try another way.', 'warn');
      } else {
        setMsg('Couldn’t work it out quickly from here. Try undoing a few moves, then ask again.', 'note');
      }
    })();
  }
  // Position key after doing hint h from G (walk to h.stand, push h.d).
  function predictPos(G, h) {
    var box = new Uint8Array(G.box);
    box[h.crate] = 0; box[h.to] = 1;
    return keyFor(G.L, box, h.crate);
  }

  // ---------- HUD / mode ----------
  function syncHud() {
    if (!S) return;
    var ref = S.ref, G = S.G;
    if (S.mode === 'edit') return;
    if (!ref || !G) { S.hudLv.innerHTML = '<span class="crt-dim2">Crate Pusher</span>'; S.hudCnt.innerHTML = ''; return; }
    var b = ref.kind !== 'test' ? bestOf(bestKey(ref)) : null;
    S.hudLv.innerHTML = '<b>' + esc(ref.kind === 'test' ? 'TEST' : ref.label) + '</b> ' + esc(ref.name) +
      (b ? ' <span class="crt-stars" title="Best: ' + b.s + ' of 3 stars">' + starStr(b.s) + '</span>' : '');
    var par = ref.par, pp = par ? '<span class="crt-par' + (G.pushes <= par[0] ? '' : ' over') + '">/' + par[0] + '</span>' : '';
    var pm = par ? '<span class="crt-par' + (G.moves <= par[1] ? '' : ' over') + '">/' + par[1] + '</span>' : '';
    S.hudCnt.innerHTML = '<span class="crt-k">moves</span><b>' + G.moves + '</b>' + pm + ' <span class="crt-k">pushes</span><b>' + G.pushes + '</b>' + pp;
    S.hudCnt.title = par ? 'Par: ' + plural(par[0], 'push') + ', ' + plural(par[1], 'move') : '';
    var canU = G.hist.length > 0, canR = G.fut.length > 0 && !S.won;
    [S.btn, S.pad].forEach(function (set) {
      if (!set || !set.undo) return;
      set.undo.disabled = !canU; set.redo.disabled = !canR; set.restart.disabled = !canU;
      set.hint.disabled = S.won;
    });
    var isPack = ref.kind === 'pack';
    [S.btn, S.pad].forEach(function (set) {
      set.prev.style.display = set.next.style.display = isPack ? '' : 'none';
      set.back.style.display = ref.kind === 'test' ? '' : 'none';
      if (isPack) {
        set.prev.disabled = ref.idx <= 0;
        set.next.disabled = ref.idx >= PACK.levels.length - 1 || !unlocked(ref.idx + 1);
      }
    });
  }
  function syncMode() {
    var ed = S.mode === 'edit';
    S.root.classList.toggle('crt-editing', ed);
    S.panel.classList.toggle('crt-coarse', S.coarse);
  }
  function syncSound() {
    S.hdr.snd.innerHTML = S.snd.on ? IC.sndOn : IC.sndOff;
    S.hdr.snd.title = S.snd.on ? 'Sound on (M)' : 'Sound off (M)';
    S.hdr.snd.setAttribute('aria-label', S.hdr.snd.title);
    S.hdr.snd.setAttribute('aria-pressed', S.snd.on ? 'true' : 'false');
  }

  // ---------- overlays: levels, win, help, share, import ----------
  function showOverlay(kind, arg) {
    if (!S) return;
    S.ovlKind = kind || null;
    if (!kind) { S.ovl.style.display = 'none'; S.ovl.innerHTML = ''; S.root.classList.remove('crt-dim'); S.hdr.levels.setAttribute('aria-pressed', 'false'); return; }
    S.queue = [];
    var h = '';
    if (kind === 'levels') h = levelsCard();
    else if (kind === 'win') h = winCard(arg);
    else if (kind === 'help') h = helpCard();
    else if (kind === 'share') h = shareCard(arg);
    else if (kind === 'import') h = importCard();
    S.ovl.innerHTML = h;
    S.ovl.style.display = '';
    S.ovl.scrollTop = 0;
    S.root.classList.add('crt-dim');
    S.hdr.levels.setAttribute('aria-pressed', kind === 'levels' ? 'true' : 'false');
    var f = S.ovl.querySelector('[data-focus]');
    if (kind === 'import') { var ta = S.ovl.querySelector('textarea'); if (ta) setTimeout(function () { try { ta.focus(); } catch (e) {} }, 30); }
    else if (f && !S.coarse) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function bar(n, of, w) {
    var k = of ? Math.round(n / of * w) : 0;
    return '[' + '#'.repeat(k) + '-'.repeat(w - k) + ']';
  }
  function levelsCard() {
    if (!PACK) return '<div class="crt-card"><p class="crt-note">Loading levels…</p></div>';
    var tot = starTotal(), solvedAll = 0, i;
    var h = '<div class="crt-card crt-levels" role="dialog" aria-label="Levels"><div class="crt-lhead"><span class="crt-ctitle">LEVELS</span>' +
      '<span class="crt-ltot">★ ' + tot + '<span class="crt-dim2">/' + PACK.levels.length * 3 + '</span></span>' +
      '<button type="button" class="crt-x" data-act="close" aria-label="Close" title="Close (Esc)">×</button></div>';
    PACK.chapters.forEach(function (ch, ci) {
      var lv = PACK.levels.filter(function (l) { return l.ch === ci; }), solved = 0, st = 0;
      lv.forEach(function (l) { var b = bestOf(l.id); if (b) { solved++; st += b.s; } });
      solvedAll += solved;
      h += '<div class="crt-ch"><div class="crt-chname"><b>' + (ci + 1) + '</b> ' + esc(ch.name) + ' <span class="crt-dim2">· ' + esc(ch.blurb) + '</span></div>' +
        '<div class="crt-chprog"><span class="crt-meter">' + bar(solved, lv.length, 12) + '</span> ' + solved + '/' + lv.length + ' <span class="crt-stars">★ ' + st + '/' + lv.length * 3 + '</span></div>' +
        '<div class="crt-grid">';
      lv.forEach(function (l) {
        var b = bestOf(l.id), open = unlocked(l.idx), cur = S.ref && S.ref.kind === 'pack' && S.ref.id === l.id;
        h += '<button type="button" class="crt-tile' + (b ? ' done' : '') + (cur ? ' cur' : '') + '" data-lv="' + l.idx + '"' + (open ? '' : ' disabled') +
          ' title="' + esc(l.label + ' ' + l.name + (b ? ' — best ' + b.p + ' pushes, ' + b.m + ' moves' : '') + (open ? '' : ' (locked: solve earlier levels)')) + '"' + (cur ? ' data-focus' : '') + '>' +
          '<span class="crt-tn">' + l.n + '</span><span class="crt-ts">' + (open ? (b ? starStr(b.s) : '···') : IC.lock) + '</span></button>';
      });
      h += '</div></div>';
    });
    h += '<p class="crt-note">You can skip up to ' + SKIP + ' levels you haven’t solved. ' + solvedAll + ' of ' + PACK.levels.length + ' solved.</p>';
    // my levels
    var my = data ? data.custom : [];
    h += '<div class="crt-ch crt-my"><div class="crt-chname"><b>✎</b> My levels <span class="crt-dim2">· ' + (my.length ? my.length : 'none yet') + '</span></div>';
    if (my.length) {
      h += '<ul class="crt-mylist">';
      my.forEach(function (c) {
        var b = bestOf('u-' + c.id), v = validate(c.map);
        h += '<li><button type="button" class="crt-myplay" data-my="' + esc(c.id) + '"' + (v.ok ? '' : ' disabled') + ' title="' + (v.ok ? 'Play' : esc(v.errors[0])) + '">' +
          '<span class="crt-myname">' + esc(c.name) + '</span><span class="crt-mymeta">' + (v.ok ? (c.par ? 'par ' + c.par[0] + '/' + c.par[1] : 'unchecked') : 'draft') + (b ? ' · ' + starStr(b.s) : '') + '</span></button>' +
          '<button type="button" class="crt-mini" data-myedit="' + esc(c.id) + '" title="Edit" aria-label="Edit ' + esc(c.name) + '">' + IC.edit + '</button>' +
          '<button type="button" class="crt-mini" data-mydel="' + esc(c.id) + '" title="Delete" aria-label="Delete ' + esc(c.name) + '">' + IC.trash + '</button></li>';
      });
      h += '</ul>';
    }
    h += '<div class="crt-wbtns"><button type="button" class="crt-b2" data-act="new">+ New level</button><button type="button" class="crt-b2" data-act="import">Import code</button></div></div>';
    h += '</div>';
    return h;
  }
  function winCard(rec) {
    var G = S.G, ref = S.ref, par = ref.par, s = stars(par, G.pushes, G.moves);
    var h = '<div class="crt-card crt-win" role="dialog" aria-label="Solved"><div class="crt-wtitle">SOLVED</div>';
    if (par) {
      h += '<div class="crt-wstars">';
      for (var i = 0; i < 3; i++) h += '<span class="' + (i < s ? 'on' : '') + '" style="animation-delay:' + (i * 0.12) + 's">★</span>';
      h += '</div><ul class="crt-checks">' +
        '<li class="ok"><span>✓</span>Every crate docked</li>' +
        '<li class="' + (G.pushes <= par[0] ? 'ok' : 'no') + '"><span>' + (G.pushes <= par[0] ? '✓' : '·') + '</span>' + plural(G.pushes, 'push') + ' <em>par ' + par[0] + '</em></li>' +
        '<li class="' + (G.moves <= par[1] ? 'ok' : 'no') + '"><span>' + (G.moves <= par[1] ? '✓' : '·') + '</span>' + plural(G.moves, 'move') + ' <em>par ' + par[1] + '</em></li></ul>';
    } else {
      h += '<p class="crt-note">' + plural(G.pushes, 'push') + ' · ' + plural(G.moves, 'move') + '</p>';
    }
    if (rec && rec.best && !rec.first && rec.improved) h += '<div class="crt-new">NEW BEST</div>';
    if (rec && rec.best && !rec.first) h += '<p class="crt-note">Best: ' + plural(rec.best.p, 'push') + ', ' + plural(rec.best.m, 'move') + '</p>';
    if (ref.kind === 'test') {
      h += '<div class="crt-wbtns"><button type="button" class="crt-b2" data-act="replay">Play again</button><button type="button" class="crt-go2" data-act="backedit" data-focus>✎ Editor</button></div>';
    } else {
      var nxt = ref.kind === 'pack' && ref.idx < PACK.levels.length - 1;
      h += '<div class="crt-wbtns"><button type="button" class="crt-b2" data-act="replay">Replay</button>' +
        (nxt ? '<button type="button" class="crt-go2" data-act="next" data-focus>Next ›</button>' : '<button type="button" class="crt-go2" data-act="levels" data-focus>Levels</button>') + '</div>';
      if (ref.kind === 'pack' && ref.idx === PACK.levels.length - 1) h += '<p class="crt-note">That was the last one. Try the editor for more!</p>';
    }
    h += '</div>';
    return h;
  }
  function helpCard() {
    var touch = '<div><b>tap</b> a square to walk there · <b>swipe</b> or the pad to step</div>' +
      '<div><b>tap a crate</b>, then a dot, to push it there</div>' +
      '<div><b>↶ ↷</b> undo / redo · <b>⟲</b> restart · <b>bulb</b> hint (tap twice: do it)</div>';
    var keys = '<div><b>arrows / WASD</b> walk &amp; push</div>' +
      '<div><b>Z</b> / <b>U</b> undo · <b>Y</b> redo · <b>R</b> restart</div>' +
      '<div><b>H</b> hint (twice: do it) · <b>L</b> levels · <b>E</b> editor</div>' +
      '<div><b>click</b> a square to walk · <b>click a crate</b>, then a dot, to push it there</div>';
    return '<div class="crt-card crt-help" role="dialog" aria-label="How to play"><div class="crt-wtitle">CRATE PUSHER</div>' +
      '<p>Push every crate onto a dock. You can push one crate at a time, and never pull.</p>' +
      '<div class="crt-legend"><span><i class="g-p">@</i> you</span><span><i class="g-c">[X]</i> crate</span><span><i class="g-d">x</i> dock</span><span><i class="g-w">#</i> wall</span><span><i class="g-h">[X]</i> docked</span><span><i class="g-s">[!]</i> stuck</span></div>' +
      '<div class="crt-keys">' + (S.coarse ? touch : keys) + '</div>' +
      '<p class="crt-note"><b class="crt-stars">★★★</b> solve it · match par pushes · match par moves. Par is the fewest pushes, then the fewest moves for that many. Restart can be undone.</p>' +
      '<div class="crt-wbtns"><button type="button" class="crt-go2" data-act="close" data-focus>Got it</button></div></div>';
  }
  function shareCard(code) {
    return '<div class="crt-card" role="dialog" aria-label="Share level"><div class="crt-wtitle">SHARE</div>' +
      '<p class="crt-note">Anyone with Crate Pusher can paste this code under Levels › Import code.</p>' +
      '<textarea class="crt-code" readonly rows="3" aria-label="Level code">' + esc(code) + '</textarea>' +
      '<div class="crt-wbtns"><button type="button" class="crt-b2" data-act="close">Close</button><button type="button" class="crt-go2" data-act="copy" data-focus>Copy</button></div></div>';
  }
  function importCard() {
    return '<div class="crt-card" role="dialog" aria-label="Import a level"><div class="crt-wtitle">IMPORT</div>' +
      '<p class="crt-note">Paste a level code (CP1:…) or a level drawn in text (# $ . @).</p>' +
      '<textarea class="crt-code crt-in" rows="4" aria-label="Level code" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>' +
      '<p class="crt-err" aria-live="polite"></p>' +
      '<div class="crt-wbtns"><button type="button" class="crt-b2" data-act="close">Cancel</button><button type="button" class="crt-go2" data-act="doimport">Open in editor</button></div></div>';
  }
  function onOverlayClick(e) {
    var t = e.target;
    if (t === S.ovl) { if (S.ovlKind !== 'win') showOverlay(null); return; }
    var b = t.closest ? t.closest('button') : null;
    if (!b || !S) return;
    S.snd.ensure();
    var a = b.getAttribute('data-act');
    if (b.hasAttribute('data-lv')) { var i = +b.getAttribute('data-lv'); showOverlay(null); startLevel(refPack(i)); return; }
    if (b.hasAttribute('data-my')) { var c = customById(b.getAttribute('data-my')); if (c) { showOverlay(null); startLevel(refCustom(c)); } return; }
    if (b.hasAttribute('data-myedit')) { var c2 = customById(b.getAttribute('data-myedit')); if (c2) { showOverlay(null); openEditor({ id: c2.id, name: c2.name, map: c2.map, par: c2.par }); } return; }
    if (b.hasAttribute('data-mydel')) { deleteCustom(b.getAttribute('data-mydel')); return; }
    if (a === 'close') { showOverlay(null); return; }
    if (a === 'replay') { showOverlay(null); startLevel(S.ref); return; }
    if (a === 'next') { showOverlay(null); goLevel(S.ref.idx + 1); return; }
    if (a === 'levels') { showOverlay('levels'); return; }
    if (a === 'backedit') { showOverlay(null); backToEditor(); return; }
    if (a === 'new') { showOverlay(null); openEditor(null); return; }
    if (a === 'import') { showOverlay('import'); return; }
    if (a === 'copy') { copyCode(); return; }
    if (a === 'doimport') { doImport(); return; }
  }
  function goLevel(i) {
    if (!PACK || i < 0 || i >= PACK.levels.length) return;
    if (!unlocked(i)) { toast('Solve a few more levels to open that one'); return; }
    startLevel(refPack(i));
  }
  function copyCode() {
    var ta = S.ovl.querySelector('textarea');
    if (!ta) return;
    var txt = ta.value;
    var done = function () { toast('Level code copied', 'success'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} });
    } else { ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
  }
  function doImport() {
    var ta = S.ovl.querySelector('textarea'), er = S.ovl.querySelector('.crt-err');
    var r = decodeCode(ta ? ta.value : '');
    if (r.err) { if (er) er.textContent = r.err; return; }
    var L = parseLevel(r.text);
    if (L.err || L.w > ED_MAX || L.h > ED_MAX) { if (er) er.textContent = L.err || ('Too big for the editor (at most ' + ED_MAX + ' × ' + ED_MAX + ').'); return; }
    showOverlay(null);
    openEditor({ id: null, name: r.name || 'Imported level', map: r.text, par: null });
    toast('Level imported — test it, then save');
  }
  function deleteCustom(id) {
    var c = customById(id);
    if (!c) return;
    var go = function () {
      data.custom = data.custom.filter(function (x) { return x.id !== id; });
      data.gone[id] = Math.max(nowS(), (c.u || 0) + 1);
      delete data.best['u-' + id];
      persist();
      if (S && S.ref && S.ref.kind === 'custom' && S.ref.id === id && PACK) startLevel(refPack(0));
      if (S && S.ovlKind === 'levels') showOverlay('levels');
      toast('Deleted “' + c.name + '”');
    };
    if (window.CadeDialog && CadeDialog.confirm) {
      Promise.resolve(CadeDialog.confirm({ title: 'Delete level?', message: '“' + c.name + '” will be deleted on all your devices.', buttons: [{ label: 'Cancel', value: false }, { label: 'Delete', value: true, danger: true }] }))
        .then(function (ok) { if (ok) go(); }, function () {});
    } else if (window.confirm('Delete “' + c.name + '”?')) go();
  }

  // ---------- editor ----------
  var TOOLS = [
    { id: 'wall', ch: '#', label: 'Wall', key: '1' },
    { id: 'floor', ch: '·', label: 'Erase', key: '2' },
    { id: 'crate', ch: 'X', label: 'Crate', key: '3' },
    { id: 'dock', ch: 'x', label: 'Dock', key: '4' },
    { id: 'player', ch: '@', label: 'You', key: '5' }
  ];
  function blankGrid(w, h) {
    var g = [];
    for (var y = 0; y < h; y++) {
      var r = [];
      for (var x = 0; x < w; x++) r.push(y === 0 || y === h - 1 || x === 0 || x === w - 1 ? '#' : ' ');
      g.push(r);
    }
    g[1][1] = '@';
    return g;
  }
  function gridFromMap(map) {
    var L = parseLevel(map), rows = L.err ? [] : levelText(L).split('\n'), g = [];
    var w = Math.max(ED_MIN, L.err ? 0 : L.w), h = Math.max(ED_MIN, rows.length);
    for (var y = 0; y < h; y++) {
      var r = [];
      for (var x = 0; x < w; x++) r.push((rows[y] || '').charAt(x) || ' ');
      g.push(r);
    }
    return g;
  }
  function edMap() { return S.ed.g.map(function (r) { return r.join('').replace(/\s+$/, ''); }).join('\n'); }
  function openEditor(src) {
    cancelHint(); snap();
    var draft = !src ? readJSON(K_DRAFT, null) : null;
    if (!src && draft && draft.map) src = { id: draft.id || null, name: draft.name || '', map: draft.map, par: null };
    var g = src && src.map ? gridFromMap(src.map) : blankGrid(9, 8);
    var prev = S.mode === 'play' && S.ref && S.ref.kind !== 'test' ? S.ref : (S.ed && S.ed.prevRef);
    S.ed = { id: src ? src.id : null, name: src ? src.name : '', g: g, w: g[0].length, h: g.length, tool: S.ed ? S.ed.tool : 'wall', par: src ? src.par : null, check: null, dirty: false, prevRef: prev };
    S.mode = 'edit';
    S.edName.value = S.ed.name;
    syncMode();
    edChanged(true);
    layout();
    draw();
  }
  function closeEditor() {
    if (!S.ed) return;
    edCancelCheck();
    saveDraft();
    var prev = S.ed.prevRef;
    S.mode = 'play';
    syncMode();
    if (prev && prev.kind !== 'test') startLevel(prev, resumeMoves(prev));
    else if (PACK) startLevel(refPack(0));
    layout(); draw();
  }
  function saveDraft() {
    if (!S.ed) return;
    sset(K_DRAFT, JSON.stringify({ id: S.ed.id, name: S.ed.name, map: edMap() }));
  }
  function edChanged(fresh) {
    var ed = S.ed;
    if (!fresh) { ed.dirty = true; ed.par = null; ed.tested = null; ed.solvable = false; edCancelCheck(); }
    ed.v = validate(edMap());
    ed.L = ed.v.L;
    S.edW.textContent = ed.w; S.edH.textContent = ed.h;
    TOOLS.forEach(function (t) { var b = S.edTools[t.id]; b.classList.toggle('on', ed.tool === t.id); b.setAttribute('aria-pressed', ed.tool === t.id ? 'true' : 'false'); });
    edStatus();
    if (!fresh) { clearTimeout(S.draftT); S.draftT = setTimeout(saveDraft, 400); }
  }
  function edStatus() {
    var ed = S.ed, v = ed.v, h;
    if (ed.check && ed.check.state === 'running') h = '<span class="crt-k">checking</span> solving… <button type="button" class="crt-link" data-ed="stop">stop</button>';
    else if (!v.ok) h = '<span class="crt-bad">' + esc(v.errors[0]) + '</span>' + (v.errors.length > 1 ? ' <span class="crt-dim2">(+' + (v.errors.length - 1) + ' more)</span>' : '');
    else if (ed.par) h = '<span class="crt-good">✓ Solvable</span> in ' + plural(ed.par[0], 'push') + ', ' + plural(ed.par[1], 'move') + ' (par)';
    else if (ed.check && ed.check.state === 'none') h = '<span class="crt-bad">No solution</span> — it can’t be finished.';
    else if (ed.check && ed.check.state === 'limit') h = ed.solvable ? '<span class="crt-good">✓ Solvable</span> — too big to work out par here.' : '<span class="crt-dim2">Too big to check here.</span>' + (ed.tested ? ' You solved it in ' + plural(ed.tested.p, 'push') + '.' : '');
    else h = '<span class="crt-k">' + plural(v.crates, 'crate') + ' · ' + plural(v.docks, 'dock') + '</span> looks ready — <b>Check</b> it or <b>Test</b> it.';
    S.edMsg.innerHTML = h;
    var ok = v.ok;
    S.edBtn.test.disabled = !ok; S.edBtn.check.disabled = !ok || (ed.check && ed.check.state === 'running');
    S.edBtn.share.disabled = !ok;
  }
  function edCancelCheck() { if (S.ed && S.ed.check && S.ed.check.state === 'running') { S.ed.check.cancelled = true; S.ed.check = null; } }
  function edCheck() {
    var ed = S.ed;
    if (!ed.v.ok) return;
    edCancelCheck();
    var L = ed.v.L, run = { state: 'running', cancelled: false }, exact = new Solver(L, L.crates, L.player, { exact: true, maxNodes: CHECK_NODES }), quick = null;
    ed.check = run;
    edStatus();
    (function slice() {
      if (run.cancelled || !S || !S.ed || S.ed.check !== run) return;
      var t = now(), st, sol = quick || exact;
      do { st = sol.run(400); } while (st === 'running' && now() - t < 14);
      if (st === 'running') { setTimeout(slice, 0); return; }
      if (st === 'limit' && !quick) {                    // too big for par: is it solvable at all?
        quick = new Solver(L, L.crates, L.player, { maxNodes: CHECK_NODES });
        setTimeout(slice, 0); return;
      }
      if (st === 'solved' && !quick) { ed.par = [exact.result.pushes.length, exact.result.moves]; run.state = 'solved'; }
      else if (st === 'solved') { run.state = 'limit'; ed.solvable = true; }
      else run.state = st;
      edStatus();
    })();
  }
  function edCell(e) {
    var c = cellFromEvent(e);
    if (c[0] < 0 || c[1] < 0 || c[0] >= S.ed.w || c[1] >= S.ed.h) return null;
    return c;
  }
  function edApply(x, y, mode) {
    var g = S.ed.g, ch = g[y][x], dock = ch === '.' || ch === '*' || ch === '+', out = ch;
    switch (S.ed.tool) {
      case 'wall': out = mode ? '#' : ' '; break;
      case 'floor': out = ' '; break;
      case 'crate': out = mode ? (dock ? '*' : '$') : (dock ? '.' : ' '); break;
      case 'dock':
        if (mode) out = ch === '$' || ch === '*' ? '*' : ch === '@' || ch === '+' ? '+' : '.';
        else out = ch === '*' ? '$' : ch === '+' ? '@' : ch === '.' ? ' ' : ch;
        break;
      case 'player':
        for (var yy = 0; yy < S.ed.h; yy++) for (var xx = 0; xx < S.ed.w; xx++) {
          if (g[yy][xx] === '@') g[yy][xx] = ' ';
          else if (g[yy][xx] === '+') g[yy][xx] = '.';
        }
        out = dock || ch === '.' ? '+' : '@';
        break;
    }
    if (out === ch && S.ed.tool !== 'player') return false;
    g[y][x] = out;
    return true;
  }
  function edDown(e) {
    var c = edCell(e);
    if (!c) return;
    e.preventDefault();
    try { S.cv.setPointerCapture(e.pointerId); } catch (er) {}
    var ch = S.ed.g[c[1]][c[0]], t = S.ed.tool, mode = true;
    if (t === 'wall') mode = ch !== '#';
    else if (t === 'crate') mode = !(ch === '$' || ch === '*');
    else if (t === 'dock') mode = !(ch === '.' || ch === '*' || ch === '+');
    S.edPtr = { id: e.pointerId, mode: mode, last: c[0] + ',' + c[1] };
    if (edApply(c[0], c[1], mode)) { edChanged(); draw(); }
  }
  function edMove(e) {
    var P = S.edPtr;
    if (!P || P.id !== e.pointerId) return;
    var c = edCell(e);
    if (!c || c[0] + ',' + c[1] === P.last) return;
    P.last = c[0] + ',' + c[1];
    if (S.ed.tool === 'player') return;
    if (edApply(c[0], c[1], P.mode)) { edChanged(); draw(); }
  }
  function edUp() { S.edPtr = null; }
  function edResize(dw, dh) {
    var ed = S.ed, w = Math.max(ED_MIN, Math.min(ED_MAX, ed.w + dw)), h = Math.max(ED_MIN, Math.min(ED_MAX, ed.h + dh));
    if (w === ed.w && h === ed.h) return;
    var g = [];
    for (var y = 0; y < h; y++) {
      var r = [];
      for (var x = 0; x < w; x++) r.push(y < ed.h && x < ed.w ? ed.g[y][x] : ' ');
      g.push(r);
    }
    ed.g = g; ed.w = w; ed.h = h;
    edChanged();
    fitBoard(); draw();
  }
  function edTest() {
    var ed = S.ed;
    if (!ed.v.ok) return;
    saveDraft();
    var ref = { kind: 'test', id: 'test', name: (ed.name || 'Untitled'), label: 'TEST', par: ed.par, tip: '', map: edMap() };
    S.mode = 'play';
    startLevel(ref);
  }
  function backToEditor() {
    if (!S.ed) return;
    cancelHint(); snap();
    S.mode = 'edit';
    syncMode();
    edStatus();
    layout(); draw();
  }
  function edSave() {
    var ed = S.ed, map = edMap(), name = cleanName(S.edName.value, 48) || 'Untitled';
    ed.name = name; S.edName.value = name;
    var c = ed.id ? customById(ed.id) : null;
    if (!c) {
      ed.id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      c = { id: ed.id };
      data.custom.push(c);
    }
    if (c.map !== map) delete data.best['u-' + c.id];          // a changed level starts a fresh record
    c.name = name; c.map = map; c.u = Math.max(nowS(), (c.u || 0) + 1); c.par = ed.par || null;
    persist();
    ed.dirty = false;
    saveDraft();
    toast('Saved “' + name + '” to My levels', 'success');
  }
  function edShare() {
    var ed = S.ed;
    if (!ed.v.ok) return;
    var code = encodeCode(edMap(), cleanName(S.edName.value, 48));
    if (code) showOverlay('share', code);
  }
  function edClear() {
    var ed = S.ed;
    var g = blankGrid(ed.w, ed.h);
    ed.g = g;
    edChanged(); draw();
  }
  // Squares the player can walk to, on the editor grid (the parsed level may be cropped).
  function edInside() {
    var ed = S.ed, w = ed.w, h = ed.h, inn = new Uint8Array(w * h), st = [], x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (ed.g[y][x] === '@' || ed.g[y][x] === '+') { inn[y * w + x] = 1; st.push(y * w + x); }
    while (st.length) {
      var k = st.pop(), kx = k % w, ky = (k / w) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = kx + d[0], ny = ky + d[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || ed.g[ny][nx] === '#' || inn[ny * w + nx]) return;
        inn[ny * w + nx] = 1; st.push(ny * w + nx);
      });
    }
    return inn;
  }
  function drawEditor(c) {
    var ed = S.ed, s = S.cs, x, y, inside = edInside();
    for (y = 0; y < ed.h; y++) for (x = 0; x < ed.w; x++) {
      var px = S.ox + x * s, py = S.oy + y * s, ch = ed.g[y][x];
      var inn = inside[y * ed.w + x];
      c.strokeStyle = S.col.grid; c.lineWidth = 1;
      c.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
      if (ch === '#') { drawWall(c, px, py, s); continue; }
      if (inn) drawFloor(c, px, py, s);
      if (ch === '.' || ch === '*' || ch === '+') drawDock(c, px, py, s);
      if (ch === '$' || ch === '*') drawCrate(c, px, py, s, ch === '*' ? 1 : 0, false);
      if (ch === '@' || ch === '+') drawPlayer(c, px, py, s, false);
    }
  }

  // ---------- keys ----------
  function onKey(e) {
    if (!S) return;
    if (isMin()) return;
    var p = S.panel;
    if (!p.isConnected) return;
    var tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable);
    if (typing && !p.contains(tg)) return;               // typing somewhere else in the app
    var k = e.key;
    if (k === 'Escape') {
      if (typing) { try { tg.blur(); } catch (er) {} }
      e.preventDefault(); e.stopPropagation();
      if (S.ovlKind) { var was = S.ovlKind; showOverlay(null); if (was === 'win' && S.ref && S.ref.kind === 'test') backToEditor(); return; }
      if (S.sel >= 0 || S.hintShow) { clearSel(); S.hintShow = null; baseMsg(); draw(); return; }
      if (S.mode === 'edit') { closeEditor(); return; }
      if (S.ref && S.ref.kind === 'test') { backToEditor(); return; }
      closePanel();
      return;
    }
    if (typing) { if (k === 'Enter' && tg.classList.contains('crt-in')) { e.preventDefault(); doImport(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if ((k === 'z' || k === 'Z') && S.mode === 'play' && !S.ovlKind) { e.preventDefault(); e.stopPropagation(); e.shiftKey ? doRedo() : doUndo(); }
      else if ((k === 'y' || k === 'Y') && S.mode === 'play' && !S.ovlKind) { e.preventDefault(); e.stopPropagation(); doRedo(); }
      return;
    }
    var lk = k.length === 1 ? k.toLowerCase() : k, handled = true;
    if (S.ovlKind) {
      if (S.ovlKind === 'win' && (k === 'Enter' || k === ' ' || lk === 'n')) { var nb = S.ovl.querySelector('.crt-go2'); if (nb) nb.click(); }
      else if (lk === 'l') showOverlay(S.ovlKind === 'levels' ? null : 'levels');
      else if (lk === 'r' && S.ovlKind === 'win') { showOverlay(null); startLevel(S.ref); }
      else if (k === 'Enter' || k === ' ') handled = false;
      else if (k.indexOf('Arrow') === 0 || k === 'Tab') handled = false;
      else handled = lk === '?';
      if (lk === '?' || lk === 'h' && S.ovlKind === 'help') showOverlay(null);
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (S.mode === 'edit') {
      var t = null;
      TOOLS.forEach(function (x) { if (x.key === k) t = x.id; });
      if (t) { S.ed.tool = t; edChanged(true); }
      else if (lk === 't') edTest();
      else if (lk === 'c') edCheck();
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    S.snd.ensure();
    switch (lk) {
      case 'ArrowUp': case 'w': enqueue(0, true); break;
      case 'ArrowRight': case 'd': enqueue(1, true); break;
      case 'ArrowDown': case 's': enqueue(2, true); break;
      case 'ArrowLeft': case 'a': enqueue(3, true); break;
      case 'z': case 'u': case 'Backspace': doUndo(); break;
      case 'y': doRedo(); break;
      case 'r': doRestart(); break;
      case 'h': hint(); break;
      case 'l': showOverlay('levels'); break;
      case 'e': openEditor(null); break;
      case 'n': if (S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1); break;
      case 'p': if (S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx - 1); break;
      case 'm': toggleSound(); break;
      case '?': showOverlay('help'); break;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  function toggleSound() {
    S.snd.on = !S.snd.on;
    sset(K_SOUND, S.snd.on ? '1' : '0');
    S.snd.ensure();
    S.snd.tone(880, 0.06, 'sine', 0.04);
    syncSound();
  }

  // ---------- open / close ----------
  function teardown() {
    if (!S) return;
    var s = S;
    try { if (s.mode === 'edit') saveDraft(); } catch (e) {}
    if (s.G && s.ref && s.ref.kind !== 'test' && !s.won) { try { sset(K_CUR, JSON.stringify({ id: bestKey(s.ref), m: lurd(s.G) })); } catch (e) {} }
    cancelHint();
    if (s.ed) edCancelCheck();
    S = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    clearTimeout(s.resizeT); clearTimeout(s.curT); clearTimeout(s.winCardT); clearTimeout(s.draftT);
    clearInterval(s.padRep);
    document.removeEventListener('keydown', s.onKey, true);
    window.removeEventListener('resize', s.onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.themeObs) s.themeObs.disconnect();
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
    var tb = function (act, icon, title, cls) { return '<button type="button" class="crt-tb' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" title="' + title + '" aria-label="' + title + '">' + icon + '</button>'; };
    var pb = function (act, icon, title, cls) { return '<button type="button" class="crt-pb' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" title="' + title + '" aria-label="' + title + '">' + icon + '</button>'; };
    var body = '<div class="crt">' +
      '<div class="crt-hud"><span class="crt-lv"></span><span class="crt-cnt"></span></div>' +
      '<div class="crt-msg"></div>' +
      '<div class="crt-edtop"><input class="crt-name" type="text" maxlength="48" placeholder="Untitled level" aria-label="Level name" spellcheck="false">' +
        '<span class="crt-size"><span class="crt-k">w</span><button type="button" class="crt-sz" data-ed="w-" aria-label="Narrower">−</button><b class="crt-edw"></b><button type="button" class="crt-sz" data-ed="w+" aria-label="Wider">+</button>' +
        '<span class="crt-k">h</span><button type="button" class="crt-sz" data-ed="h-" aria-label="Shorter">−</button><b class="crt-edh"></b><button type="button" class="crt-sz" data-ed="h+" aria-label="Taller">+</button></span></div>' +
      '<div class="crt-stage"><canvas class="crt-cv" aria-label="Crate Pusher board"></canvas></div>' +
      '<div class="crt-tools" role="toolbar" aria-label="Paint">' + TOOLS.map(function (t) {
        return '<button type="button" class="crt-tool" data-tool="' + t.id + '" title="' + t.label + ' (' + t.key + ')"><i class="g-' + t.id + '">' + t.ch + '</i><span>' + t.label + '</span></button>';
      }).join('') + '</div>' +
      '<div class="crt-edmsg" aria-live="polite"></div>' +
      '<div class="crt-edbar"><button type="button" class="crt-b2" data-ed="done" title="Back to the game (Esc)">‹ Done</button><span class="crt-sp"></span>' +
        '<button type="button" class="crt-b2" data-ed="clear" title="Start over">Clear</button>' +
        '<button type="button" class="crt-b2" data-ed="check" title="Solve it and work out par (C)">Check</button>' +
        '<button type="button" class="crt-b2" data-ed="share">Share</button>' +
        '<button type="button" class="crt-b2" data-ed="save">Save</button>' +
        '<button type="button" class="crt-go2" data-ed="test" title="Play it (T)">' + IC.play + ' Test</button></div>' +
      '<div class="crt-bar">' + tb('undo', IC.undo, 'Undo (Z)') + tb('redo', IC.redo, 'Redo (Y)') + tb('restart', IC.restart, 'Restart (R)') + tb('hint', IC.bulb, 'Hint (H)') +
        '<span class="crt-sp"></span>' + tb('back', IC.edit, 'Back to the editor (Esc)', 'crt-backed') + tb('prev', IC.prev, 'Previous level (P)') + tb('next', IC.next, 'Next level (N)') + '</div>' +
      '<div class="crt-pad">' +
        '<div class="crt-padl">' + pb('undo', IC.undo, 'Undo') + pb('redo', IC.redo, 'Redo') + pb('prev', IC.prev, 'Previous level') + pb('back', IC.edit, 'Back to the editor', 'crt-backed') +
          pb('restart', IC.restart, 'Restart') + pb('hint', IC.bulb, 'Hint') + pb('next', IC.next, 'Next level') + '</div>' +
        '<div class="crt-padr">' + pb('d0', IC.up, 'Up', 'crt-up') + pb('d3', IC.left, 'Left', 'crt-left') + pb('d2', IC.down, 'Down', 'crt-down') + pb('d1', IC.right, 'Right', 'crt-right') + '</div>' +
      '</div>' +
      '<div class="crt-ovl" style="display:none"></div>' +
      '<div class="crt-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '📦 Crate Pusher', body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    var hb = document.createElement('span');
    hb.className = 'crt-hbtns';
    hb.innerHTML = '<button type="button" class="crt-hb" data-act="levels" title="Levels (L)" aria-label="Levels">' + IC.grid + '</button>' +
      '<button type="button" class="crt-hb" data-act="help" title="How to play (?)" aria-label="How to play">' + IC.help + '</button>' +
      '<button type="button" class="crt-hb" data-act="sound"></button>';
    var head = p.querySelector('.cade-panel-head');
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = p.querySelector('.crt');
    S = {
      panel: p, root: root, stage: p.querySelector('.crt-stage'), cv: p.querySelector('.crt-cv'), ovl: p.querySelector('.crt-ovl'), live: p.querySelector('.crt-live'),
      hudLv: p.querySelector('.crt-lv'), hudCnt: p.querySelector('.crt-cnt'), msgEl: p.querySelector('.crt-msg'),
      btn: {}, pad: {}, hdr: { levels: hb.querySelector('[data-act="levels"]'), help: hb.querySelector('[data-act="help"]'), snd: hb.querySelector('[data-act="sound"]') },
      edName: p.querySelector('.crt-name'), edW: p.querySelector('.crt-edw'), edH: p.querySelector('.crt-edh'), edMsg: p.querySelector('.crt-edmsg'), edTools: {}, edBtn: {},
      snd: new Snd(sget(K_SOUND) === '1'), coarse: coarse, mode: 'play',
      ref: null, G: null, queue: [], anim: null, walking: false, sel: -1, selMap: null, stuck: [], won: false, winT: 0,
      hintRun: null, hintShow: null, hintPlan: null, ovlKind: null, raf: 0, ptr: null, ed: null, sw: 300, sh: 300, cs: 30, ox: 0, oy: 0, dpr: 1
    };
    ['undo', 'redo', 'restart', 'hint', 'prev', 'next', 'back'].forEach(function (a) { S.btn[a] = p.querySelector('.crt-bar [data-act="' + a + '"]'); });
    ['undo', 'redo', 'restart', 'hint', 'prev', 'next', 'back'].forEach(function (a) { S.pad[a] = p.querySelector('.crt-pad [data-act="' + a + '"]'); });
    TOOLS.forEach(function (t) { S.edTools[t.id] = p.querySelector('[data-tool="' + t.id + '"]'); });
    ['test', 'check', 'share', 'save'].forEach(function (a) { S.edBtn[a] = p.querySelector('[data-ed="' + a + '"]'); });
    S.ctx = S.cv.getContext('2d');
    p._onClose = teardown;
    loadData();

    S.onKey = onKey;
    document.addEventListener('keydown', S.onKey, true);
    p.addEventListener('cade-panel-minimize', function () {
      if (!S || S.panel !== p) return;
      snap();
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    });
    p.addEventListener('cade-panel-restore', function () { if (S && S.panel === p) refit(); });
    S.onResize = function () {
      if (!S) return;
      clearTimeout(S.resizeT);
      S.resizeT = setTimeout(refit, 120);
    };
    window.addEventListener('resize', S.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);
    try {
      S.themeObs = new MutationObserver(function () { if (S) { readTheme(); draw(); } });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}

    S.cv.addEventListener('pointerdown', onDown);
    S.cv.addEventListener('pointermove', onMove);
    S.cv.addEventListener('pointerup', onUp);
    S.cv.addEventListener('pointercancel', onUp);
    S.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    S.ovl.addEventListener('click', onOverlayClick);
    p.querySelector('.crt-bar').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || b.disabled) return;
      S.snd.ensure();
      var a = b.getAttribute('data-act');
      if (a === 'undo') doUndo();
      else if (a === 'redo') doRedo();
      else if (a === 'restart') doRestart();
      else if (a === 'hint') hint();
      else if (a === 'prev' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx - 1);
      else if (a === 'next' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1);
      else if (a === 'back') backToEditor();
      if (e.detail > 0) { try { b.blur(); } catch (er) {} }
    });
    // the phone pad: arrows repeat while held
    var padEl = p.querySelector('.crt-pad');
    function padStop() { clearTimeout(S && S.padDelay); clearInterval(S && S.padRep); if (S) { S.padRep = 0; S.padDelay = 0; } }
    padEl.addEventListener('pointerdown', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || b.disabled) return;
      e.preventDefault();
      S.snd.ensure();
      var a = b.getAttribute('data-act');
      if (a.charAt(0) === 'd') {
        var d = +a.charAt(1);
        padStop();
        enqueue(d, true);
        S.padDelay = setTimeout(function () { if (S) S.padRep = setInterval(function () { if (S && !S.anim) enqueue(d, true); }, 70); }, 300);
        try { b.setPointerCapture(e.pointerId); } catch (er) {}
      } else if (a === 'undo') doUndo();
      else if (a === 'redo') doRedo();
      else if (a === 'restart') doRestart();
      else if (a === 'hint') hint();
      else if (a === 'prev' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx - 1);
      else if (a === 'next' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1);
      else if (a === 'back') backToEditor();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { padEl.addEventListener(t, padStop); });
    padEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // editor controls
    p.querySelector('.crt-tools').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || !S.ed) return;
      S.ed.tool = b.getAttribute('data-tool');
      edChanged(true);
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-ed]') : null;
      if (!b || !S || !S.ed || b.disabled) return;
      var a = b.getAttribute('data-ed');
      if (a === 'w-') edResize(-1, 0); else if (a === 'w+') edResize(1, 0);
      else if (a === 'h-') edResize(0, -1); else if (a === 'h+') edResize(0, 1);
      else if (a === 'done') closeEditor();
      else if (a === 'clear') edClear();
      else if (a === 'check') edCheck();
      else if (a === 'stop') { edCancelCheck(); edStatus(); }
      else if (a === 'share') edShare();
      else if (a === 'save') edSave();
      else if (a === 'test') edTest();
    });
    S.edName.addEventListener('input', function () { if (S && S.ed) { S.ed.name = S.edName.value; clearTimeout(S.draftT); S.draftT = setTimeout(saveDraft, 400); } });
    S.edName.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); S.edName.blur(); } });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var a = b.getAttribute('data-act');
      if (a === 'levels') { if (S.mode === 'edit') closeEditor(); showOverlay(S.ovlKind === 'levels' ? null : 'levels'); }
      else if (a === 'help') showOverlay(S.ovlKind === 'help' ? null : 'help');
      else if (a === 'sound') toggleSound();
      try { b.blur(); } catch (er) {}
    });

    syncSound();
    syncMode();
    readTheme();
    layout();
    syncHud();
    draw();
    ensurePack().then(function () {
      if (!S || S.panel !== p) return;
      var cur = readJSON(K_CUR, null), ref = null;
      if (cur && typeof cur.id === 'string') {
        if (cur.id.indexOf('u-') === 0) { var c = customById(cur.id.slice(2)); if (c && validate(c.map).ok) ref = refCustom(c); }
        else { var i = packIndex(cur.id); if (i >= 0 && unlocked(i)) ref = refPack(i); }
      }
      if (!ref) {                                        // first unsolved level
        var j = 0;
        while (j < PACK.levels.length - 1 && bestOf(PACK.levels[j].id)) j++;
        ref = refPack(j);
      }
      startLevel(ref, resumeMoves(ref));
      if (!sget(K_SEEN)) { sset(K_SEEN, '1'); showOverlay('help'); }
    }, function () {
      if (!S || S.panel !== p) return;
      S.loadErr = true;
      draw();
    });
    try {
      if (document.fonts && document.fonts.load) document.fonts.load('700 16px ' + S.font).then(function () { if (S && S.panel === p) draw(); }, function () {});
    } catch (e) {}
    requestAnimationFrame(function () { if (S && S.panel === p) refit(); });
    S.resizeT = setTimeout(function () { if (S && S.panel === p) refit(); }, 300);
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Push crates onto the docks — 60 ASCII warehouse puzzles, hints, and a level editor',
    icon: '📦',
    tags: 'game,puzzle,crates,boxes,push,warehouse,box pushing,logic,brain,editor,levels',
    open: open
  });
})();
