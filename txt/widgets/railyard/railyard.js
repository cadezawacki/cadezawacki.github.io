/* Rail Yard — a track-laying puzzle for Cade.txt.
 * Trains roll out of tunnels on a timetable; lay track so each one reaches the
 * station of its color. Press Run and a deterministic tick simulation moves
 * every train one cell per tick. Two trains in one cell (a crossing too), two
 * trains swapping cells head-on, a train running off the end of the track or
 * into the wrong station: the run fails and the replay shows where. A run
 * is solved when every train is home and every station got at least one.
 *
 * Pieces: straight, curve, crossing, points (one stem, a straight branch and a
 * curved branch: trains leaving through the stem take the straight branch,
 * then the curve, then straight… — they alternate; trains coming in from a
 * branch always leave through the stem and don't flip them) and signals (a
 * straight with a lamp: a train on it waits until the track ahead, up to the
 * next signal or station, is empty and nobody else is entering it). Fixed
 * pieces: tunnels with a timetable, stations, rocks, houses, trees, locked
 * track and paint sheds (locked track that recolors trains rolling through).
 * Later chapters add platforms that keep a train for a few ticks (one at a time).
 *
 * 49 original levels in five chapters (railyard-levels.js, loaded on demand),
 * each with a reference solution checked in railyard.test.js; the solver
 * below (lays track only where a train actually goes) proves most pars are
 * the fewest pieces possible. Stars: delivered; at or under par; the level's
 * bonus goal. A workshop mode is a sandbox (unlimited track, place your own
 * tunnels, stations, rocks and sheds) and a level editor (budget, allowed
 * pieces, bonus, verify with your own solution, share as a code).
 *
 * Saves: best result per level and your own levels in Cade.syncedBlob('railyard')
 * (merged: stars are OR-ed, fewest pieces kept, newest edit per custom level,
 * tombstones for deletions) with a local shadow copy; track in progress per
 * level, the sandbox and small preferences in Cade.store (cade-railyard-*).
 *
 * The engine below is DOM-free and exported for node (railyard.test.js). */
(function () {
  'use strict';

  // =====================================================================
  // ENGINE (pure: no DOM)
  // =====================================================================
  // Edges / directions: 0 N, 1 E, 2 S, 3 W (clockwise). Bit d of a mask = edge d.
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  function opp(d) { return (d + 2) & 3; }

  // Tile = kind << 3 | orientation. 0 = no track.
  var STRAIGHT = 1, CURVE = 2, CROSS = 3, POINTS = 4, SIGNAL = 5;
  function T(k, o) { return (k << 3) | o; }
  function kindOf(t) { return t >> 3; }
  function orOf(t) { return t & 7; }
  // Points orientation o: stem = o >> 1; straight branch opposite the stem; the
  // curve goes to the right of a train leaving through the stem (o & 1 = 0) or
  // to its left (o & 1 = 1).
  function ptsStem(o) { return o >> 1; }
  function ptsCurve(o) { var s = o >> 1; return (o & 1) ? (s + 1) & 3 : (s + 3) & 3; }
  function tileMask(t) {
    var k = t >> 3, o = t & 7;
    if (k === STRAIGHT || k === SIGNAL) return o ? 10 : 5;
    if (k === CURVE) return (1 << o) | (1 << ((o + 1) & 3));
    if (k === CROSS) return 15;
    if (k === POINTS) { var s = o >> 1; return (1 << s) | (1 << opp(s)) | (1 << ptsCurve(o)); }
    return 0;
  }
  function validTile(t) {
    var k = t >> 3, o = t & 7;
    return (k === STRAIGHT || k === SIGNAL) ? o < 2 : k === CURVE ? o < 4 : k === CROSS ? o === 0 : k === POINTS;
  }
  // Where a train entering through edge e leaves; -1 if the tile has no such
  // entry. Points: state 0 = straight branch next, 1 = curve next.
  function exitOf(t, e, st) {
    var k = t >> 3, o = t & 7;
    if (!((tileMask(t) >> e) & 1)) return -1;
    if (k === STRAIGHT || k === SIGNAL || k === CROSS) return opp(e);
    if (k === CURVE) return e === o ? (o + 1) & 3 : o;
    if (k === POINTS) { var s = o >> 1; return e === s ? (st ? ptsCurve(o) : opp(s)) : s; }
    return -1;
  }
  function isFacing(t, e) { return (t >> 3) === POINTS && e === (t & 7) >> 1; }

  // Tile characters (shared by the level files, share codes and tests).
  var TCH = {
    '|': T(STRAIGHT, 0), '-': T(STRAIGHT, 1),
    'L': T(CURVE, 0), 'r': T(CURVE, 1), '7': T(CURVE, 2), 'J': T(CURVE, 3),
    '+': T(CROSS, 0),
    'N': T(POINTS, 0), 'n': T(POINTS, 1), 'E': T(POINTS, 2), 'e': T(POINTS, 3),
    'S': T(POINTS, 4), 's': T(POINTS, 5), 'W': T(POINTS, 6), 'w': T(POINTS, 7),
    '!': T(SIGNAL, 0), '=': T(SIGNAL, 1)
  };
  var CHT = {};
  Object.keys(TCH).forEach(function (c) { CHT[TCH[c]] = c; });

  // A straight or curve joining edges a and b.
  function segTile(a, b) {
    if (a === b || a < 0 || b < 0) return 0;
    if (a === opp(b)) return T(STRAIGHT, a & 1);
    var lo = Math.min(a, b), hi = Math.max(a, b);
    return T(CURVE, lo === 0 && hi === 3 ? 3 : lo);
  }
  // Can a train go a → b (either way) on tile t (any points state)?
  function hasRoute(t, a, b) {
    return exitOf(t, a, 0) === b || exitOf(t, a, 1) === b || exitOf(t, b, 0) === a || exitOf(t, b, 1) === a;
  }
  // A points tile whose two routes are a straight (s ↔ opp s) and a curve (s ↔ c).
  function pointsTile(s, c) {
    for (var o = 0; o < 8; o++) if ((o >> 1) === s && ptsCurve(o) === c) return T(POINTS, o);
    return 0;
  }
  // Drawing a route a–b through a cell that holds tile t: what the cell becomes.
  // Keeps t when it already has the route; turns two straights into a crossing
  // and a straight + curve sharing an edge into points (when allowed);
  // otherwise the new segment replaces t.
  function mergeTile(t, a, b, allow) {
    var seg = segTile(a, b);
    if (!seg) return t;
    if (!t) return seg;
    if (hasRoute(t, a, b)) return t;
    var k = t >> 3, sk = seg >> 3;
    allow = allow || {};
    if ((k === STRAIGHT || k === SIGNAL) && sk === STRAIGHT && allow.x) return T(CROSS, 0);
    if (allow.p && (k === STRAIGHT || k === CURVE) && k !== sk) {
      var st = k === STRAIGHT ? t : seg, cu = k === CURVE ? t : seg;
      var sm = tileMask(st), cm = tileMask(cu), shared = sm & cm;
      if (shared && (shared & (shared - 1)) === 0) {
        var s = shared === 1 ? 0 : shared === 2 ? 1 : shared === 4 ? 2 : 3;
        var c = cm & ~shared, cd = c === 1 ? 0 : c === 2 ? 1 : c === 4 ? 2 : 3;
        return pointsTile(s, cd);
      }
    }
    return seg;
  }
  // Next orientation of the same kind (tap to rotate).
  var CYCLE_PTS = [0, 2, 4, 6, 1, 3, 5, 7];
  function cycleTile(t) {
    var k = t >> 3, o = t & 7;
    if (k === STRAIGHT || k === SIGNAL) return T(k, o ^ 1);
    if (k === CURVE) return T(k, (o + 1) & 3);
    if (k === POINTS) { var i = CYCLE_PTS.indexOf(o); return T(k, CYCLE_PTS[(i + 1) & 7]); }
    return t;
  }
  // The best tile for a tap on an empty cell, given the edges (mask) where
  // neighbors point at this cell: covers as many as possible, fewest extras.
  function autoTile(want, allow, kind) {
    allow = allow || {};
    var cands = [];
    if (kind === SIGNAL) cands = [T(SIGNAL, 1), T(SIGNAL, 0)];
    else {
      cands = [T(STRAIGHT, 1), T(STRAIGHT, 0), T(CURVE, 0), T(CURVE, 1), T(CURVE, 2), T(CURVE, 3)];
      if (allow.p) for (var o = 0; o < 8; o++) cands.push(T(POINTS, o));
      if (allow.x) cands.push(T(CROSS, 0));
    }
    var best = cands[0], bs = -1e9;
    cands.forEach(function (t) {
      var m = tileMask(t), hit = bits(m & want), extra = bits(m & ~want);
      var k = t >> 3, sc = hit * 10 - extra * 3 - (k === POINTS || k === CROSS ? (hit >= 3 ? 0 : 20) : 0);
      if (sc > bs) { bs = sc; best = t; }
    });
    return best;
  }
  function bits(m) { var n = 0; while (m) { n += m & 1; m >>= 1; } return n; }

  // ---------- colors ----------
  var COLORS = ['b', 'g', 'r', 't', 'v'];
  var COLOR_NAMES = ['Blue', 'Gold', 'Rose', 'Teal', 'Violet'];
  var GLYPH_CH = ['●', '▲', '■', '◆', '✚'];
  function colorIdx(ch) { return COLORS.indexOf(ch); }

  // ---------- levels ----------
  // Cell kinds of the fixed layer.
  var EMPTY = 0, ROCK = 1, HOUSE = 2, TREE = 3, STATION = 4, PORTAL = 5, TRACK = 6;
  var PORTAL_CH = '^>v<';
  var MAX_W = 14, MAX_H = 14, MAX_SCHED = 40, MAX_CUSTOM = 40;

  // Schedules: one char per tick, a color letter or '.' for no train.
  function parseSched(str) {
    var out = [];
    str = String(str || '');
    for (var i = 0; i < str.length && i < MAX_SCHED; i++) {
      var c = colorIdx(str.charAt(i));
      if (c >= 0) out.push({ t: i, c: c });
    }
    return out;
  }
  function schedStr(list) {
    var s = '';
    list.forEach(function (x) { while (s.length < x.t) s += '.'; s += COLORS[x.c]; });
    return s;
  }

  // Rows: cells of two characters (spaces between cells optional).
  //   ..  open ground        #.  rock   #h house   #t tree
  //   @c  station of color c
  //   >k <k ^k vk  tunnel facing out that way, running timetable k (0-9)
  //   Xy  locked track tile X; y '.' plain, a color letter = paint shed,
  //       '*' = a player piece (the reference solution / sandbox track)
  function parseLevel(src) {
    if (!src || typeof src !== 'object') return { err: 'No level.' };
    var rows = (src.rows || []).map(function (r) { return String(r).replace(/\s+/g, ''); });
    while (rows.length && !rows[rows.length - 1]) rows.pop();
    var h = rows.length, w = 0, i, x, y;
    for (i = 0; i < h; i++) w = Math.max(w, rows[i].length >> 1);
    if (!h || !w) return { err: 'The yard is empty.' };
    if (w > MAX_W || h > MAX_H) return { err: 'Too big: at most ' + MAX_W + ' × ' + MAX_H + '.' };
    var n = w * h;
    var L = {
      name: String(src.name || '').slice(0, 48), tip: String(src.tip || ''), w: w, h: h, n: n,
      kind: new Uint8Array(n), tile: new Uint8Array(n), color: new Int8Array(n).fill(-1),
      pdir: new Int8Array(n).fill(-1), psch: new Int8Array(n).fill(-1),
      ref: new Uint8Array(n), sched: [], portals: [], stations: [],
      budget: src.budget > 0 ? Math.min(999, src.budget | 0) : 0,
      par: src.par > 0 ? src.par | 0 : 0,
      allow: parseAllow(src.allow), bonus: parseBonus(src.bonus), dwell: Math.max(0, Math.min(9, src.dwell | 0))
    };
    var sched = Array.isArray(src.sched) ? src.sched : [];
    for (i = 0; i < Math.min(sched.length, 10); i++) L.sched.push(parseSched(sched[i]));
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var k = y * w + x, a = rows[y].charAt(2 * x) || '.', b = rows[y].charAt(2 * x + 1) || '.';
        if (a === '.') continue;
        if (a === '#') { L.kind[k] = b === 'h' ? HOUSE : b === 't' ? TREE : ROCK; continue; }
        if (a === '@') {
          var sc = colorIdx(b);
          if (sc < 0) return { err: 'Station without a color at ' + (x + 1) + ',' + (y + 1) + '.' };
          L.kind[k] = STATION; L.color[k] = sc; L.stations.push(k); continue;
        }
        var pd = PORTAL_CH.indexOf(a);
        if (pd >= 0 && /[0-9]/.test(b)) {
          L.kind[k] = PORTAL; L.pdir[k] = pd; L.psch[k] = +b; L.portals.push(k);
          while (L.sched.length <= +b) L.sched.push([]);
          continue;
        }
        var t = TCH[a];
        if (t == null) return { err: 'Unknown piece “' + a + b + '” at ' + (x + 1) + ',' + (y + 1) + '.' };
        if (b === '*') { L.ref[k] = t; continue; }
        L.kind[k] = TRACK; L.tile[k] = t;
        if (b !== '.') { var pc = colorIdx(b); if (pc < 0) return { err: 'Unknown paint “' + b + '”.' }; L.color[k] = pc; }
      }
    }
    return L;
  }
  function parseAllow(a) {
    a = String(a == null ? 'xps' : a);
    return { x: a.indexOf('x') >= 0, p: a.indexOf('p') >= 0, s: a.indexOf('s') >= 0 };
  }
  function allowStr(al) { return (al.x ? 'x' : '') + (al.p ? 'p' : '') + (al.s ? 's' : ''); }
  // Bonus goals: nocross, nopoints, nosignal, fast:T (everyone in by tick T), max:N (at most N pieces)
  function parseBonus(b) {
    var m = /^(nocross|nopoints|nosignal|fast|max)(?::(\d{1,4}))?$/.exec(String(b || ''));
    if (!m) return null;
    if ((m[1] === 'fast' || m[1] === 'max') && !m[2]) return null;
    return { k: m[1], n: m[2] ? +m[2] : 0 };
  }
  function bonusStr(b) { return !b ? '' : b.k + (b.k === 'fast' || b.k === 'max' ? ':' + b.n : ''); }
  function bonusLabel(b) {
    if (!b) return '';
    if (b.k === 'nocross') return 'No crossings';
    if (b.k === 'nopoints') return 'No points';
    if (b.k === 'nosignal') return 'No signals';
    if (b.k === 'fast') return 'All in by tick ' + b.n;
    if (b.k === 'max') return 'At most ' + b.n + ' pieces';
    return '';
  }

  // Back to rows (with the given player track marked '*', if any).
  function levelRows(L, track, spaced) {
    var rows = [];
    for (var y = 0; y < L.h; y++) {
      var r = [];
      for (var x = 0; x < L.w; x++) {
        var k = y * L.w + x, kd = L.kind[k], s;
        if (kd === ROCK) s = '#.';
        else if (kd === HOUSE) s = '#h';
        else if (kd === TREE) s = '#t';
        else if (kd === STATION) s = '@' + COLORS[L.color[k]];
        else if (kd === PORTAL) s = PORTAL_CH.charAt(L.pdir[k]) + L.psch[k];
        else if (kd === TRACK) s = CHT[L.tile[k]] + (L.color[k] >= 0 ? COLORS[L.color[k]] : '.');
        else if (track && track[k]) s = CHT[track[k]] + '*';
        else s = '..';
        r.push(s);
      }
      rows.push(r.join(spaced ? ' ' : ''));
    }
    return rows;
  }
  function levelSrc(L, track) {
    var used = {};
    L.portals.forEach(function (k) { used[L.psch[k]] = 1; });
    var sched = L.sched.map(function (s, i) { return used[i] ? schedStr(s) : ''; });
    while (sched.length && !sched[sched.length - 1]) sched.pop();
    var o = { name: L.name, rows: levelRows(L, track, false), sched: sched };
    if (L.budget) o.budget = L.budget;
    if (L.par) o.par = L.par;
    o.allow = allowStr(L.allow);
    if (L.bonus) o.bonus = bonusStr(L.bonus);
    if (L.dwell) o.dwell = L.dwell;
    return o;
  }
  // What a level needs before it can run: tunnels with trains and stations.
  function checkLevel(L) {
    var trains = 0;
    L.portals.forEach(function (k) { trains += (L.sched[L.psch[k]] || []).length; });
    if (!L.portals.length) return 'Add a tunnel.';
    if (!trains) return 'Give a tunnel some trains (tap it with the tunnel tool).';
    if (!L.stations.length) return 'Add a station.';
    var need = {}, have = {};
    L.portals.forEach(function (k) { (L.sched[L.psch[k]] || []).forEach(function (s) { need[s.c] = 1; }); });
    L.stations.forEach(function (k) { have[L.color[k]] = 1; });
    var hasPaint = false;
    for (var i = 0; i < L.n; i++) if (L.kind[i] === TRACK && L.color[i] >= 0) hasPaint = true;
    if (!hasPaint) for (var c in need) if (!have[c]) return 'No ' + COLOR_NAMES[c] + ' station for the ' + COLOR_NAMES[c].toLowerCase() + ' trains.';
    return '';
  }
  function trainCount(L) {
    var n = 0;
    L.portals.forEach(function (k) { n += (L.sched[L.psch[k]] || []).length; });
    return n;
  }
  function countPieces(track) { var n = 0; for (var i = 0; i < track.length; i++) if (track[i]) n++; return n; }
  function countKind(track, kind) { var n = 0; for (var i = 0; i < track.length; i++) if (track[i] && (track[i] >> 3) === kind) n++; return n; }
  // Player track may only sit on open ground.
  function cleanTrack(L, track) {
    var out = new Uint8Array(L.n);
    if (!track) return out;
    for (var i = 0; i < L.n; i++) {
      var t = track[i] | 0;
      if (!t || L.kind[i] !== EMPTY || !validTile(t)) continue;
      var k = t >> 3;
      if ((k === CROSS && !L.allow.x) || (k === POINTS && !L.allow.p) || (k === SIGNAL && !L.allow.s)) continue;
      out[i] = t;
    }
    return out;
  }
  function trackStr(L, track) {
    var s = '';
    for (var i = 0; i < L.n; i++) s += track[i] ? CHT[track[i]] : '.';
    return s.replace(/\.+$/, '');
  }
  function trackFrom(L, str) {
    var t = new Uint8Array(L.n);
    str = String(str || '');
    for (var i = 0; i < L.n && i < str.length; i++) { var v = TCH[str.charAt(i)]; if (v != null) t[i] = v; }
    return cleanTrack(L, t);
  }

  // ---------- simulation ----------
  // Train states
  var RUN = 0, HOLD = 1, DWELL = 2;
  function newWorld(L, track) {
    var n = L.n, tiles = new Uint8Array(n), i;
    for (i = 0; i < n; i++) tiles[i] = L.kind[i] === TRACK ? L.tile[i] : L.kind[i] === EMPTY ? (track[i] | 0) : 0;
    var spawns = [];
    L.portals.forEach(function (k, pi) {
      (L.sched[L.psch[k]] || []).forEach(function (s) { spawns.push({ t: s.t, c: s.c, k: k, d: L.pdir[k], pi: pi }); });
    });
    spawns.sort(function (a, b) { return a.t - b.t || a.pi - b.pi; });
    return {
      L: L, tiles: tiles, pts: new Uint8Array(n), trains: [], t: 0, si: 0, nid: 0,
      spawns: spawns, total: spawns.length, done: 0, got: new Uint8Array(n), res: null, fx: null, seen: null,
      maxT: (spawns.length ? spawns[spawns.length - 1].t : 0) + 8 * n + 40, last: 0, hist: null, dec: null
    };
  }
  function cloneWorld(W) {
    return {
      L: W.L, tiles: W.tiles.slice(), pts: W.pts.slice(),
      trains: W.trains.map(function (tr) { return { id: tr.id, c: tr.c, k: tr.k, a: tr.a, b: tr.b, st: tr.st, left: tr.left }; }),
      t: W.t, si: W.si, nid: W.nid, spawns: W.spawns, total: W.total, done: W.done, got: W.got.slice(), res: W.res, fx: null, seen: null, maxT: W.maxT, last: W.last,
      hist: W.hist ? W.hist.slice() : null, dec: W.dec ? W.dec.slice() : null
    };
  }
  function nb(L, k, d) {
    var x = k % L.w + DX[d], y = (k / L.w | 0) + DY[d];
    return x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : y * L.w + x;
  }
  function unlaid(W, k) { return k >= 0 && W.L.kind[k] === EMPTY && !W.tiles[k]; }
  function spawnNow(W) {
    var fails = null;
    while (W.si < W.spawns.length && W.spawns[W.si].t === W.t) {
      var s = W.spawns[W.si++];
      for (var i = 0; i < W.trains.length; i++) if (W.trains[i].k === s.k) { (fails = fails || []).push({ kind: 'crash', k: s.k, ids: [W.trains[i].id, W.nid], at: 'center' }); }
      W.trains.push({ id: W.nid++, c: s.c, k: s.k, a: -1, b: s.d, st: RUN, left: 0 });
    }
    return fails;
  }
  function start(W) {
    var f = spawnNow(W);
    if (f) W.res = { ok: false, kind: 'crash', t: W.t, fails: f };
    return W;
  }
  // The cells a train on a signal needs empty: from the next cell along its
  // route up to and including the next signal, station or tunnel (or the end
  // of the track). Returns { cells } or, in solver mode, { need, edge } when
  // the route runs into open ground not decided yet.
  function blockAhead(W, tr, solver) {
    var L = W.L, cells = [], k = tr.k, d = tr.b, seen = {}, pts = {};
    for (var guard = 0; guard < 64; guard++) {
      var nk = nb(L, k, d);
      if (nk < 0) break;
      if (solver && unlaid(W, nk)) return { need: nk, edge: opp(d) };
      cells.push(nk);
      var kd = L.kind[nk];
      if (kd !== TRACK && kd !== EMPTY) break;
      var t = W.tiles[nk];
      if (!t || (t >> 3) === SIGNAL) break;
      var e = opp(d), key = nk * 4 + e;
      if (seen[key]) break;
      seen[key] = 1;
      var st = pts[nk] != null ? pts[nk] : W.pts[nk];
      var x = exitOf(t, e, st);
      if (solver && W.hist && kd === EMPTY) {
        // the solver may still turn this piece into points or a crossing, so
        // what the signal saw here is remembered and later upgrades must agree
        if (x < 0 && !sawNoWay(W, nk, e) && canGrow(W.L.allow, t)) return { need: nk, edge: e, up: true, look: true };
        noteSeen(W, nk, e, x);
      }
      if (x < 0) break;
      if (isFacing(t, e)) pts[nk] = st ^ 1;
      k = nk; d = x;
    }
    return { cells: cells };
  }
  var FX0 = { moved: [], arrive: [], paint: [], flip: [], hold: [], fails: null, push: null };
  // One tick. Returns { need, edge } (solver mode, nothing changed) or null.
  function phase(W, solver) {
    var L = W.L, trains = W.trains, i, j, tr;
    if (W.res) return null;
    // look ahead first (solver: decide the open cells before anything moves)
    var act = [];
    for (i = 0; i < trains.length; i++) {
      tr = trains[i];
      if (tr.st === DWELL) continue;
      tr.nk = nb(L, tr.k, tr.b);
      act.push(tr);
      if (solver) {
        if (unlaid(W, tr.nk)) return { need: tr.nk, edge: opp(tr.b) };
        if (W.dec && upgradable(W, tr.nk, opp(tr.b))) return { need: tr.nk, edge: opp(tr.b), up: true };
      }
    }
    var onSig = [];
    for (i = 0; i < act.length; i++) {
      tr = act[i];
      if ((W.tiles[tr.k] >> 3) === SIGNAL && L.kind[tr.k] !== PORTAL) {
        tr.blk = blockAhead(W, tr, solver);
        if (tr.blk.need != null) return tr.blk;
        onSig.push(tr);
      }
    }
    var fx = W.fx = solver ? FX0 : { moved: [], arrive: [], paint: [], flip: [], hold: [], fails: null };
    // platforms: trains that have waited long enough leave
    var keep = [];
    for (i = 0; i < trains.length; i++) {
      tr = trains[i];
      if (tr.st === DWELL) { if (tr.left <= 0) continue; tr.left--; }
      keep.push(tr);
    }
    W.trains = trains = keep;
    var occ = {};
    for (i = 0; i < trains.length; i++) occ[trains[i].k] = trains[i];
    // who moves: everyone not on a signal; then signals by train order
    var movers = [], target = {};
    for (i = 0; i < act.length; i++) {
      tr = act[i];
      if (tr.blk) continue;
      movers.push(tr); tr.st = RUN;
      if (tr.nk >= 0) target[tr.nk] = 1;
    }
    for (i = 0; i < onSig.length; i++) {
      tr = onSig[i];
      var clear = true, cs = tr.blk.cells;
      for (j = 0; j < cs.length; j++) if (occ[cs[j]] || target[cs[j]]) { clear = false; break; }
      tr.blk = null;
      if (clear) { movers.push(tr); tr.st = RUN; if (tr.nk >= 0) target[tr.nk] = 1; }
      else { tr.st = HOLD; if (!solver) fx.hold.push(tr.id); }
    }
    // failures: running off the track
    var fails = [], dead = {}, onEdge = {};
    for (i = 0; i < movers.length; i++) {
      tr = movers[i];
      var why = derailWhy(W, tr);
      if (why) { fails.push({ kind: 'derail', why: why, k: tr.k, d: tr.b, ids: [tr.id], at: 'edge' }); dead[tr.id] = onEdge[tr.id] = 1; }
    }
    // head-on: two trains swapping cells
    for (i = 0; i < movers.length; i++) {
      for (j = i + 1; j < movers.length; j++) {
        var p = movers[i], q = movers[j];
        if (dead[p.id] || dead[q.id]) continue;
        if (p.nk === q.k && q.nk === p.k) { fails.push({ kind: 'headon', k: p.k, d: p.b, ids: [p.id, q.id], at: 'edge' }); dead[p.id] = dead[q.id] = onEdge[p.id] = onEdge[q.id] = 1; }
      }
    }
    // two trains ending in one cell
    var end = {}, moving = {};
    for (i = 0; i < movers.length; i++) moving[movers[i].id] = 1;
    for (i = 0; i < trains.length; i++) {
      tr = trains[i];
      if (dead[tr.id]) continue;
      var ek = moving[tr.id] ? tr.nk : tr.k;
      (end[ek] = end[ek] || []).push(tr);
    }
    for (var ck in end) {
      var g = end[ck];
      if (g.length < 2) continue;
      var kk = +ck, why2 = L.kind[kk] === STATION ? 'platform' : (W.tiles[kk] >> 3) === CROSS ? 'crossing' : (W.tiles[kk] >> 3) === POINTS ? 'points' : '';
      var still = g.filter(function (x) { return !moving[x.id]; });
      if (still.length && !why2) why2 = still[0].st === HOLD ? 'waiting' : 'rear';
      fails.push({ kind: 'crash', why: why2, k: kk, ids: g.map(function (x) { return x.id; }), at: 'center' });
      g.forEach(function (x) { dead[x.id] = 1; });
    }
    // move
    for (i = 0; i < movers.length; i++) {
      tr = movers[i];
      if (onEdge[tr.id] || tr.nk < 0) continue;   // stays at the edge it crashed on
      tr.k = tr.nk; tr.a = opp(tr.b);
      if (!solver) fx.moved.push(tr.id);
      if (L.kind[tr.k] === STATION) {
        if (dead[tr.id]) { tr.b = opp(tr.a); continue; }
        if (L.color[tr.k] === tr.c) { tr.st = DWELL; tr.left = L.dwell; tr.b = opp(tr.a); W.done++; if (W.got[tr.k] < 255) W.got[tr.k]++; W.last = W.t + 1; if (!solver) fx.arrive.push(tr.id); }
        else { fails.push({ kind: 'wrong', k: tr.k, ids: [tr.id], at: 'center', c: tr.c, sc: L.color[tr.k] }); tr.b = opp(tr.a); dead[tr.id] = 1; }
        continue;
      }
      var t = W.tiles[tr.k];
      if (L.kind[tr.k] === TRACK && L.color[tr.k] >= 0 && tr.c !== L.color[tr.k]) { tr.c = L.color[tr.k]; if (!solver) fx.paint.push(tr.id); }
      var st = W.pts[tr.k], x = exitOf(t, tr.a, st);
      if (x < 0) x = opp(tr.a);
      if (!dead[tr.id] && isFacing(t, tr.a)) { W.pts[tr.k] = st ^ 1; if (!solver) fx.flip.push(tr.k); }
      if (W.hist && L.kind[tr.k] === EMPTY) W.hist[tr.k] = { v: tr.a * 4 + x, t: W.t, n: W.hist[tr.k] };
      tr.b = x;
    }
    W.t++;
    if (!fails.length) { var sf = spawnNow(W); if (sf) fails = sf; }
    if (fails.length) {
      if (!solver) fx.fails = fails;
      W.res = { ok: false, kind: fails[0].kind, t: W.t, fails: fails };
      return null;
    }
    if (W.si >= W.spawns.length && W.done === W.total) {
      // every station must have had at least one train
      for (i = 0; i < L.stations.length; i++) {
        if (!W.got[L.stations[i]]) { W.res = { ok: false, kind: 'unserved', t: W.t, fails: [{ kind: 'unserved', k: L.stations[i], ids: [], at: 'center', c: L.color[L.stations[i]] }] }; return null; }
      }
      W.res = { ok: true, t: W.last }; return null;
    }
    // gridlock / looping / too long
    if (W.si >= W.spawns.length) {
      var anyMove = movers.length > 0, dwelling = false;
      for (i = 0; i < trains.length; i++) if (trains[i].st === DWELL) dwelling = true;
      if (!anyMove && !dwelling && trains.length) {
        W.res = { ok: false, kind: 'gridlock', t: W.t, fails: [{ kind: 'gridlock', k: trains[0].k, ids: trains.map(function (x) { return x.id; }), at: 'center' }] };
        return null;
      }
      if (!dwelling) {
        var key = stateKey(W);
        W.seen = W.seen || {};
        if (W.seen[key]) {
          W.res = { ok: false, kind: 'loop', t: W.t, fails: [{ kind: 'loop', k: trains[0].k, ids: trains.map(function (x) { return x.id; }), at: 'center' }] };
          return null;
        }
        W.seen[key] = 1;
      }
    }
    if (W.t > W.maxT) W.res = { ok: false, kind: 'loop', t: W.t, fails: [{ kind: 'loop', k: trains.length ? trains[0].k : 0, ids: trains.map(function (x) { return x.id; }), at: 'center' }] };
    return null;
  }
  function derailWhy(W, tr) {
    var L = W.L, k = tr.nk;
    if (k < 0) return 'edge';
    var kd = L.kind[k];
    if (kd === ROCK || kd === HOUSE || kd === TREE) return 'rock';
    if (kd === PORTAL) return 'tunnel';
    if (kd === STATION) return '';
    var t = W.tiles[k];
    if (!t) return 'end';
    if (!((tileMask(t) >> opp(tr.b)) & 1)) return 'gap';
    return '';
  }
  function stateKey(W) {
    var s = '';
    for (var i = 0; i < W.trains.length; i++) { var t = W.trains[i]; s += t.k + ',' + t.b + ',' + t.c + ',' + t.st + ';'; }
    s += '|';
    for (var k = 0; k < W.L.n; k++) if ((W.tiles[k] >> 3) === POINTS) s += W.pts[k];
    return s;
  }
  function snapTrains(W) {
    return W.trains.map(function (t) { return { id: t.id, c: t.c, k: t.k, a: t.a, b: t.b, st: t.st, left: t.left }; });
  }
  // Run to the end. Returns { ok, res, frames: [{ t, trains, pts, fx }] }.
  function simulate(L, track, opts) {
    opts = opts || {};
    var W = start(newWorld(L, track)), frames = [];
    var rec = opts.frames !== false;
    if (rec) frames.push({ t: 0, trains: snapTrains(W), pts: W.pts.slice(), fx: W.res ? { fails: W.res.fails, moved: [], arrive: [], paint: [], flip: [], hold: [] } : null });
    var guard = 0;
    while (!W.res && guard++ < 100000) {
      phase(W, false);
      if (rec) frames.push({ t: W.t, trains: snapTrains(W), pts: W.pts.slice(), fx: W.fx });
    }
    return { ok: !!(W.res && W.res.ok), res: W.res, frames: frames, done: W.done, total: W.total, world: W };
  }

  // ---------- solver ----------
  // Depth-first search that simulates and, whenever a train is about to roll
  // onto open ground, tries every piece that train could enter. Only cells a
  // train actually visits get track, so the search covers every useful layout;
  // a 0-1 distance bound prunes branches that can't reach a station in time.
  // Solver: a laid straight or curve may still turn out to be a crossing or
  // points, decided when the next train rolls onto it.
  function upgradable(W, k, e) {
    if (k < 0 || W.L.kind[k] !== EMPTY || !W.tiles[k] || W.dec[k] === W.t + 1) return false;
    var t = W.tiles[k], kd = t >> 3, al = W.L.allow;
    if (kd === STRAIGHT) return al.p || (al.x && !((tileMask(t) >> e) & 1));
    return kd === CURVE && al.p;
  }
  function canGrow(al, t) { var kd = t >> 3; return kd === STRAIGHT ? (al.p || al.x) : kd === CURVE && al.p; }
  // A signal looking along its block through cell k (entering by edge a)
  // found exit x (-1: no way through). Kept once per tick.
  function noteSeen(W, k, a, x) {
    for (var h = W.hist[k]; h && h.t === W.t; h = h.n) if (h.o && h.a === a && h.x === x) return;
    W.hist[k] = { o: 1, a: a, x: x, t: W.t, n: W.hist[k] };
  }
  function sawNoWay(W, k, a) {
    for (var h = W.hist[k]; h && h.t === W.t; h = h.n) if (h.o && h.a === a && h.x < 0) return true;
    return false;
  }
  // Replays the passages (and signal look-aheads) through a cell on a points
  // tile: the state it would be in now, or -1 if they couldn't have gone that way.
  function replayPts(P, h) {
    var seq = [], st = 0, pm = tileMask(P);
    for (; h; h = h.n) seq.push(h);
    for (var i = seq.length - 1; i >= 0; i--) {
      var q = seq[i];
      if (q.o) {
        if (q.x < 0 ? (pm >> q.a) & 1 : exitOf(P, q.a, st) !== q.x) return -1;
        continue;
      }
      var a = q.v >> 2, x = q.v & 3;
      if (exitOf(P, a, st) !== x) return -1;
      if (isFacing(P, a)) st ^= 1;
    }
    return st;
  }
  // Would a crossing here contradict a signal that saw no way through?
  function crossSeen(h) {
    for (; h; h = h.n) if (h.o && h.x < 0) return true;   // a straight's only blind sides are the crossing's
    return false;
  }
  // The choices when a train rolls onto it: keep it, or an upgrade that sends
  // this train somewhere else (one that wouldn't is decided later, if ever).
  function upgrades(W, k, e) {
    var t = W.tiles[k], m = tileMask(t), al = W.L.allow, out = [];
    var keep = (m >> e) & 1 ? exitOf(t, e, W.pts[k]) : -1;
    if (keep >= 0) out.push([t, W.pts[k]]);
    if ((t >> 3) === STRAIGHT && al.x && keep < 0 && !crossSeen(W.hist[k])) out.push([T(CROSS, 0), 0]);
    if (al.p) {
      for (var o = 0; o < 8; o++) {
        var P = T(POINTS, o), pm = tileMask(P);
        if ((pm & m) !== m || !((pm >> e) & 1)) continue;
        var st = replayPts(P, W.hist[k]);
        if (st >= 0 && exitOf(P, e, st) !== keep) out.push([P, st]);
      }
    }
    return out;
  }
  function choicesFor(e, allow) {
    var out = [T(STRAIGHT, e & 1)], o;
    for (o = 0; o < 4; o++) { var ct = T(CURVE, o); if ((tileMask(ct) >> e) & 1) out.push(ct); }
    if (allow.s) out.push(T(SIGNAL, e & 1));
    return out;
  }
  // 0-1 BFS backwards from the given stations: dist[m] = fewest open cells a
  // train at m must still cover to reach one of them (direction ignored).
  function distMap(W, stations) {
    var L = W.L, n = L.n, i, k;
    var dist = new Int16Array(n).fill(9999), cur = [], nxt = [], lvl = 0;
    for (i = 0; i < stations.length; i++) { dist[stations[i]] = 0; cur.push(stations[i]); }
    while (cur.length && lvl < 400) {
      for (var h = 0; h < cur.length; h++) {
        k = cur[h];
        if (dist[k] !== lvl) continue;
        var c = (L.kind[k] === EMPTY && !W.tiles[k]) ? 1 : 0, nd = lvl + c;
        for (var d = 0; d < 4; d++) {
          var m = nb(L, k, d);
          if (m < 0 || nd >= dist[m]) continue;
          var kd = L.kind[m];
          if (kd === ROCK || kd === HOUSE || kd === TREE || kd === STATION) continue;
          dist[m] = nd;
          if (kd === PORTAL) continue;
          if (c) nxt.push(m); else cur.push(m);
        }
      }
      cur = nxt; nxt = []; lvl++;
    }
    return dist;
  }
  function hasPaint(L) {
    if (L._paint == null) { L._paint = false; for (var i = 0; i < L.n; i++) if (L.kind[i] === TRACK && L.color[i] >= 0) L._paint = true; }
    return L._paint;
  }
  // Pieces a train leaving cell k through edge b (color c) still needs: it
  // follows the track that can't change any more (locked, crossings,
  // signals) for free; open ground costs 1 a cell. Infinity when it's doomed
  // (off the end, into a rock or the wrong station, round a closed loop).
  var INF = 9999;
  function trainLB(W, k, b, c, distFor) {
    var L = W.L, al = L.allow, seen = {};
    for (var g = 0; g < 4 * L.n + 4; g++) {
      var nk = nb(L, k, b);
      if (nk < 0) return INF;
      var kd = L.kind[nk];
      if (kd === ROCK || kd === HOUSE || kd === TREE || kd === PORTAL) return INF;
      if (kd === STATION) return L.color[nk] === c ? 0 : INF;
      var t = W.tiles[nk], e = opp(b);
      if (!t) return 1 + distFor(c)[nk];
      var tk = t >> 3, has = (tileMask(t) >> e) & 1;
      if (kd === EMPTY && (tk === STRAIGHT || tk === CURVE)) {
        if (al.p) return distFor(c)[nk];
        if (!has && !(tk === STRAIGHT && al.x)) return INF;
        if (!has) { k = nk; continue; }          // will become a crossing: straight on
      } else if (!has) return INF;
      if (tk === POINTS) return distFor(c)[nk];
      if (kd === TRACK && L.color[nk] >= 0) c = L.color[nk];
      var x = exitOf(t, e, 0), key = nk * 4 + x;
      if (seen[key]) return INF;
      seen[key] = 1;
      k = nk; b = x;
    }
    return INF;
  }
  // A lower bound on the pieces still needed: the worst single train, and
  // each station still waiting for its first train.
  function lowerBound(W) {
    var L = W.L, best = 0, i, j, paint = hasPaint(L), maps = {}, one = {};
    function distFor(c) {
      var key = paint ? 'a' : c;
      if (!maps[key]) maps[key] = distMap(W, paint ? L.stations : L.stations.filter(function (k) { return L.color[k] === c; }));
      return maps[key];
    }
    var rem = [];
    for (i = 0; i < W.trains.length; i++) { var tr = W.trains[i]; if (tr.st !== DWELL) rem.push([tr.k, tr.b, tr.c]); }
    for (i = W.si; i < W.spawns.length; i++) rem.push([W.spawns[i].k, W.spawns[i].d, W.spawns[i].c]);
    for (i = 0; i < rem.length; i++) {
      var lb = trainLB(W, rem[i][0], rem[i][1], rem[i][2], distFor);
      if (lb > best) best = lb;
      if (best >= INF) return INF;
    }
    var unserved = 0;
    for (j = 0; j < L.stations.length; j++) {
      var sk = L.stations[j];
      if (W.got[sk]) continue;
      unserved++;
      var dm = one[sk] || (one[sk] = distMap(W, [sk])), m = INF;
      for (i = 0; i < rem.length; i++) {
        if (!paint && rem[i][2] !== L.color[sk]) continue;
        var nk = nb(L, rem[i][0], rem[i][1]);
        if (nk < 0) continue;
        var v = nk === sk ? 0 : L.kind[nk] === STATION ? INF : ((L.kind[nk] === EMPTY && !W.tiles[nk]) ? 1 : 0) + dm[nk];
        if (v < m) m = v;
      }
      if (m > best) best = m;
      if (best >= INF) return INF;
    }
    if (unserved > rem.length) return INF;
    return best;
  }
  function solve(L, opts) {
    opts = opts || {};
    var max = opts.max != null ? opts.max : (L.budget || 99), limit = opts.nodes || 300000;
    var nodes = 0, aborted = false, allow = L.allow, found = null;
    var base = new Uint8Array(L.n);
    function rec(W, used) {
      for (var guard = 0; guard < 5000; guard++) {
        var r = phase(W, true);
        if (r && r.up) {
          var ups = upgrades(W, r.need, r.edge);
          if (r.look) ups.push(null);   // or leave it: the signal sees no way through
          for (var u = 0; u < ups.length; u++) {
            if (++nodes > limit) { aborted = true; return false; }
            var Wu = cloneWorld(W);
            if (!ups[u]) noteSeen(Wu, r.need, r.edge, -1);
            else { Wu.tiles[r.need] = ups[u][0]; Wu.pts[r.need] = ups[u][1]; Wu.dec[r.need] = W.t + 1; }
            if (used + lowerBound(Wu) > max) continue;
            if (rec(Wu, used)) return true;
            if (aborted) return false;
          }
          return false;
        }
        if (r && r.need != null) {
          if (used >= max) return false;
          var cs = choicesFor(r.edge, allow), kids = [];
          for (var i = 0; i < cs.length; i++) {
            var W2 = cloneWorld(W);
            W2.tiles[r.need] = cs[i]; W2.dec[r.need] = W.t + 1;   // fresh: no upgrade this same tick
            var lb2 = lowerBound(W2);
            if (used + 1 + lb2 <= max) kids.push([lb2, i, W2]);
          }
          kids.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });   // most promising first
          for (i = 0; i < kids.length; i++) {
            if (++nodes > limit) { aborted = true; return false; }
            if (rec(kids[i][2], used + 1)) return true;
            if (aborted) return false;
          }
          return false;
        }
        if (W.res) {
          if (!W.res.ok) return false;
          // check the layout with a plain run before trusting it
          var tr0 = new Uint8Array(L.n);
          for (var q = 0; q < L.n; q++) if (L.kind[q] === EMPTY) tr0[q] = W.tiles[q];
          var V = simulate(L, tr0, { frames: false });
          if (!V.ok) return false;
          if (opts.accept && !opts.accept(V.world)) return false;
          found = V.world; return true;
        }
      }
      return false;
    }
    var W0 = newWorld(L, base);
    W0.hist = new Array(L.n); W0.dec = new Int32Array(L.n).fill(-1);
    start(W0);
    if (W0.res) return { ok: false, nodes: 0 };
    if (lowerBound(W0) > max) return { ok: false, nodes: 0 };
    var ok = rec(W0, 0);
    if (!ok) return { ok: false, aborted: aborted, nodes: nodes };
    var track = new Uint8Array(L.n);
    for (var k = 0; k < L.n; k++) if (L.kind[k] === EMPTY && found.tiles[k]) track[k] = found.tiles[k];
    return { ok: true, track: track, pieces: countPieces(track), nodes: nodes, t: found.res.t };
  }
  // Fewest pieces: deepen the piece limit until a layout works.
  function minPieces(L, opts) {
    opts = opts || {};
    var hi = opts.max != null ? opts.max : (L.budget || 30), total = 0;
    var W0 = start(newWorld(L, new Uint8Array(L.n)));
    var lo = W0.res ? 0 : lowerBound(W0);
    for (var m = lo; m <= hi; m++) {
      var r = solve(L, { max: m, nodes: opts.nodes, accept: opts.accept });
      total += r.nodes;
      if (r.ok) { r.nodes = total; return r; }
      if (r.aborted) return { ok: false, aborted: true, at: m, nodes: total };
    }
    return { ok: false, nodes: total };
  }

  // ---------- scoring ----------
  function bonusMet(L, track, res) {
    var b = L.bonus;
    if (!b || !res || !res.ok) return false;
    if (b.k === 'nocross') return countKind(track, CROSS) === 0;
    if (b.k === 'nopoints') return countKind(track, POINTS) === 0;
    if (b.k === 'nosignal') return countKind(track, SIGNAL) === 0;
    if (b.k === 'fast') return res.t <= b.n;
    if (b.k === 'max') return countPieces(track) <= b.n;
    return false;
  }
  // Star bits: 1 delivered, 2 at or under par, 4 bonus goal.
  function starsFor(L, track, res) {
    if (!res || !res.ok) return 0;
    var s = 1, n = countPieces(track);
    if (!L.par || n <= L.par) s |= 2;
    if (bonusMet(L, track, res)) s |= 4;
    return s;
  }
  function starCount(bitsv) { return (bitsv & 1) + ((bitsv >> 1) & 1) + ((bitsv >> 2) & 1); }

  // ---------- share codes ----------
  function b64enc(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    var b = typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64dec(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    return Uint8Array.from(Buffer.from(s, 'utf8'));
  }
  function unutf8(b) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(b);
    return Buffer.from(b).toString('utf8');
  }
  function sum16(b, n) { var a = 1, c = 0; for (var i = 0; i < n; i++) { a = (a + b[i]) % 251; c = (c + a) % 251; } return [a, c]; }
  function cleanName(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 48); }
  // Compact text: key=value lines; rows without spaces joined by '/'.
  function srcToText(o) {
    var lines = ['RY1', 'n=' + cleanName(o.name), 'm=' + (o.rows || []).map(function (r) { return String(r).replace(/\s+/g, ''); }).join('/')];
    if (o.sched && o.sched.length) lines.push('s=' + o.sched.join(','));
    if (o.budget) lines.push('b=' + o.budget);
    if (o.par) lines.push('p=' + o.par);
    if (o.allow != null) lines.push('a=' + o.allow);
    if (o.bonus) lines.push('x=' + o.bonus);
    if (o.dwell) lines.push('d=' + o.dwell);
    return lines.join('\n');
  }
  function textToSrc(txt) {
    var lines = String(txt || '').split('\n');
    if (lines[0] !== 'RY1') return { err: 'Not a Rail Yard code.' };
    var o = { name: '', rows: [], sched: [] };
    for (var i = 1; i < lines.length; i++) {
      var m = /^([a-z])=(.*)$/.exec(lines[i]);
      if (!m) continue;
      var v = m[2];
      if (m[1] === 'n') o.name = cleanName(v);
      else if (m[1] === 'm') o.rows = v.split('/');
      else if (m[1] === 's') o.sched = v.split(',').map(function (x) { return x.replace(/[^bgrtv.]/g, '').slice(0, MAX_SCHED); });
      else if (m[1] === 'b') o.budget = Math.min(999, +v | 0);
      else if (m[1] === 'p') o.par = Math.min(999, +v | 0);
      else if (m[1] === 'a') o.allow = v.replace(/[^xps]/g, '');
      else if (m[1] === 'x') o.bonus = v;
      else if (m[1] === 'd') o.dwell = Math.min(9, +v | 0);
    }
    return o;
  }
  function encodeCode(o) {
    var b = utf8(srcToText(o)), out = new Uint8Array(b.length + 2), ck = sum16(b, b.length);
    out.set(b); out[b.length] = ck[0]; out[b.length + 1] = ck[1];
    return 'RY-' + b64enc(out);
  }
  function decodeCode(code) {
    var s = String(code || '').trim();
    var m = /RY-([A-Za-z0-9_-]{8,})/.exec(s);
    if (!m) return { err: 'That doesn’t look like a Rail Yard code.' };
    var b;
    try { b = b64dec(m[1]); } catch (e) { return { err: 'The code is damaged.' }; }
    if (b.length < 6) return { err: 'The code is too short.' };
    var ck = sum16(b, b.length - 2);
    if (ck[0] !== b[b.length - 2] || ck[1] !== b[b.length - 1]) return { err: 'The code is damaged (checksum).' };
    var o;
    try { o = textToSrc(unutf8(b.subarray(0, b.length - 2))); } catch (e) { return { err: 'The code is damaged.' }; }
    if (o.err) return o;
    var L = parseLevel(o);
    if (L.err) return { err: L.err };
    return o;
  }

  // ---------- progress (synced) ----------
  function num(v, lo, hi) { v = +v; return isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null; }
  function normalizeData(d) {
    var out = { v: 1, best: {}, custom: [], gone: {} }, k;
    if (!d || typeof d !== 'object') return out;
    if (d.best && typeof d.best === 'object') {
      for (k in d.best) {
        if (!Object.prototype.hasOwnProperty.call(d.best, k) || !/^[\w:-]{1,40}$/.test(k)) continue;
        var b = d.best[k];
        if (!b || typeof b !== 'object') continue;
        var s = num(b.s, 1, 7), n = num(b.n, 0, 999);
        if (!s || n == null) continue;
        out.best[k] = { s: s | 1, n: n, t: num(b.t, 0, 1e11) || 0 };
      }
    }
    if (d.gone && typeof d.gone === 'object') {
      for (k in d.gone) if (Object.prototype.hasOwnProperty.call(d.gone, k) && /^[\w-]{1,40}$/.test(k)) { var gt = num(d.gone[k], 0, 1e11); if (gt != null) out.gone[k] = gt; }
    }
    if (Array.isArray(d.custom)) {
      var ids = {};
      for (var i = 0; i < d.custom.length && i < 400; i++) {
        var c = d.custom[i];
        if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[\w-]{1,40}$/.test(c.id) || ids[c.id]) continue;
        if (typeof c.code !== 'string' || c.code.length > 1500 || c.code.indexOf('RY1') !== 0) continue;
        ids[c.id] = 1;
        out.custom.push({ id: c.id, code: c.code, u: num(c.u, 0, 1e11) || 0 });
      }
      if (out.custom.length > MAX_CUSTOM) out.custom = out.custom.slice(-MAX_CUSTOM);   // keep the newest
    }
    return out;
  }
  function mergeData(a, b) {
    a = normalizeData(a); b = normalizeData(b);
    var out = { v: 1, best: {}, custom: [], gone: {} }, k;
    [a, b].forEach(function (src) {
      for (k in src.best) {
        var x = src.best[k], y = out.best[k];
        out.best[k] = y ? { s: x.s | y.s, n: Math.min(x.n, y.n), t: x.t && y.t ? Math.min(x.t, y.t) : x.t || y.t } : { s: x.s, n: x.n, t: x.t };
      }
      for (k in src.gone) out.gone[k] = Math.max(out.gone[k] || 0, src.gone[k]);
    });
    var byId = {}, order = [];
    [a, b].forEach(function (src) {
      src.custom.forEach(function (c) {
        var o = byId[c.id];
        if (!o) { order.push(c.id); byId[c.id] = c; } else if (c.u > o.u || (c.u === o.u && c.code > o.code)) byId[c.id] = c;
      });
    });
    order.sort(function (x, y) { return (byId[x].u - byId[y].u) || (x < y ? -1 : x > y ? 1 : 0); });
    order.forEach(function (id) {
      var c = byId[id];
      if (out.gone[id] != null && out.gone[id] >= c.u) return;
      out.custom.push({ id: c.id, code: c.code, u: c.u });
    });
    return out;
  }
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function sameData(a, b) { return canon(normalizeData(a)) === canon(normalizeData(b)); }
  // Record a solved level. Returns { bits, improved, first, best }.
  function recordWin(data, id, bitsv, pieces, nowS) {
    var b = data.best[id];
    var nb2 = b ? { s: b.s | bitsv, n: Math.min(b.n, pieces), t: b.t || nowS } : { s: bitsv, n: pieces, t: nowS };
    var improved = !b || nb2.s !== b.s || nb2.n < b.n;
    data.best[id] = nb2;
    return { bits: bitsv, improved: improved, first: !b, best: nb2 };
  }

  var api = {
    DX: DX, DY: DY, opp: opp, T: T, kindOf: kindOf, orOf: orOf,
    STRAIGHT: STRAIGHT, CURVE: CURVE, CROSS: CROSS, POINTS: POINTS, SIGNAL: SIGNAL,
    EMPTY: EMPTY, ROCK: ROCK, HOUSE: HOUSE, TREE: TREE, STATION: STATION, PORTAL: PORTAL, TRACK: TRACK,
    RUN: RUN, HOLD: HOLD, DWELL: DWELL, MAX_W: MAX_W, MAX_H: MAX_H, MAX_SCHED: MAX_SCHED, MAX_CUSTOM: MAX_CUSTOM,
    TCH: TCH, CHT: CHT, COLORS: COLORS, COLOR_NAMES: COLOR_NAMES, GLYPH_CH: GLYPH_CH, PORTAL_CH: PORTAL_CH,
    tileMask: tileMask, exitOf: exitOf, isFacing: isFacing, validTile: validTile, ptsStem: ptsStem, ptsCurve: ptsCurve,
    segTile: segTile, hasRoute: hasRoute, mergeTile: mergeTile, cycleTile: cycleTile, autoTile: autoTile, pointsTile: pointsTile,
    parseSched: parseSched, schedStr: schedStr, parseLevel: parseLevel, levelRows: levelRows, levelSrc: levelSrc,
    parseAllow: parseAllow, allowStr: allowStr, parseBonus: parseBonus, bonusStr: bonusStr, bonusLabel: bonusLabel,
    checkLevel: checkLevel, trainCount: trainCount, countPieces: countPieces, countKind: countKind,
    cleanTrack: cleanTrack, trackStr: trackStr, trackFrom: trackFrom,
    newWorld: newWorld, cloneWorld: cloneWorld, start: start, phase: phase, simulate: simulate, blockAhead: blockAhead, nb: nb,
    solve: solve, minPieces: minPieces, lowerBound: lowerBound, choicesFor: choicesFor,
    bonusMet: bonusMet, starsFor: starsFor, starCount: starCount,
    srcToText: srcToText, textToSrc: textToSrc, encodeCode: encodeCode, decodeCode: decodeCode, cleanName: cleanName,
    normalizeData: normalizeData, mergeData: mergeData, sameData: sameData, recordWin: recordWin
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // UI (browser only)
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('railyard.css');
  var LEVELS_URL = Cade.asset('railyard-levels.js');

  var PANEL_ID = 'railyard-panel', NAME = 'Rail Yard';
  var K_DATA = 'cade-railyard-data', K_WORK = 'cade-railyard-work', K_CUR = 'cade-railyard-cur', K_SHOP = 'cade-railyard-shop', K_PREF = 'cade-railyard-prefs';
  var SKIP = 3;                       // unsolved levels you may skip past
  var TICK_MS = 560;                  // one tick at 1×
  var SPEEDS = [1, 2, 4];
  var SHOP_MIN = 4, SHOP_MAX = 12;
  var S = null;                       // the live session (one panel at a time)
  var PACK = null, packLoading = null;
  var blob = null, data = null;
  if (window.__CADE_UNIT__) window.__CADE_UNIT__.railyard = { live: function () { return S; }, api: api, play: function (i) { if (S && PACK) startLevel(refPack(i)); }, draw: function () { draw(); } };   // test-only peek

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function readJSON(k, d) { try { var v = sget(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function nowMs() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function esc(t) { return Cade.escapeHtml ? Cade.escapeHtml(String(t)) : String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(msg, type) { if (Cade.showToast) Cade.showToast(msg, type || 'info', 2200); }
  function plural(n, w) { return n + ' ' + (n === 1 ? w : w + 's'); }
  var rmq = null;   // live media query: read every frame, made once
  function reduced() { if (!rmq && window.matchMedia) { try { rmq = matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { rmq = { matches: false }; } } return !!(rmq && rmq.matches); }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function starStr(bitsv) { var n = starCount(bitsv || 0); return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  function glyphHtml(c) { return '<i class="ry-g ry-c' + c + '">' + GLYPH_CH[c] + '</i>'; }
  function portalLabel(i) { return 'ABCDEFGHIJ'.charAt(i); }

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
      packLoading = loadScript(LEVELS_URL, function () { return !!window.__RailyardLevels; }).then(function () {
        var D = window.__RailyardLevels, chs = D.chapters, lv = [];
        D.levels.forEach(function (l, i) {
          var ci = 0;
          for (var c = 0; c < chs.length; c++) if (l.id.charAt(0) === chs[c].id) ci = c;
          var n = 1;
          for (var j = 0; j < i; j++) if (D.levels[j].id.charAt(0) === l.id.charAt(0)) n++;
          lv.push({ id: l.id, src: l, ch: ci, n: n, idx: i, label: (ci + 1) + '-' + n, name: l.name });
        });
        PACK = { chapters: chs, levels: lv };
        return PACK;
      }, function (e) { packLoading = null; throw e; });
    }
    return packLoading;
  }
  function packIndex(id) { if (!PACK) return -1; for (var i = 0; i < PACK.levels.length; i++) if (PACK.levels[i].id === id) return i; return -1; }
  // A level to play: the reference solution is never shown.
  function playable(src) {
    var L = parseLevel(src);
    if (L.err) return L;
    L.ref = new Uint8Array(L.n);
    return L;
  }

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
    if (!blob && Cade.syncedBlob) { try { blob = Cade.syncedBlob('railyard', { onChange: onRemote }); } catch (e) { blob = null; } }
    var shadow = readJSON(K_DATA, null), remote = null;
    try { remote = blob ? blob.get() : null; } catch (e) { remote = null; }
    data = mergeData(shadow, remote);
    if (blob && !sameData(data, remote)) persist(); else saveShadow();
  }
  function bestOf(key) { return data && data.best[key] ? data.best[key] : null; }
  function refKey(ref) { return !ref ? '' : ref.kind === 'custom' ? 'u-' + ref.id : ref.kind === 'pack' ? ref.id : ''; }
  function unlocked(i) {
    var miss = 0;
    for (var j = 0; j < i; j++) if (!bestOf(PACK.levels[j].id)) miss++;
    return miss <= SKIP;
  }
  function starTotal(ch) {
    var n = 0;
    if (PACK) PACK.levels.forEach(function (l) { if (ch == null || l.ch === ch) { var b = bestOf(l.id); if (b) n += starCount(b.s); } });
    return n;
  }
  function customById(id) { if (!data) return null; for (var i = 0; i < data.custom.length; i++) if (data.custom[i].id === id) return data.custom[i]; return null; }

  // Track in progress, per level (device only), written a moment after the last change.
  var work = null, workT = 0;
  function loadWork() { if (!work) { work = readJSON(K_WORK, {}); if (!work || typeof work !== 'object') work = {}; } return work; }
  function saveWorkSoon() {
    clearTimeout(workT);
    workT = setTimeout(flushWork, 600);
  }
  function flushWork() {
    clearTimeout(workT); workT = 0;
    if (!S) return;
    var key = refKey(S.ref);
    if (S.mode === 'shop') { saveShop(); return; }
    if (!key) return;
    loadWork();
    var str = trackStr(S.L, S.track);
    if (str) work[key] = { t: str, u: nowS() }; else delete work[key];
    var keys = Object.keys(work);
    if (keys.length > 80) { keys.sort(function (a, b) { return (work[a].u || 0) - (work[b].u || 0); }); for (var i = 0; i < keys.length - 80; i++) delete work[keys[i]]; }
    sset(K_WORK, JSON.stringify(work));
  }
  function savePrefs() { sset(K_PREF, JSON.stringify({ speed: S.speed, snd: S.snd.on ? 1 : 0 })); }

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
      g.gain.exponentialRampToValueAtTime(vol || 0.035, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };

  // ---------- icons ----------
  function svg(path, w) {
    return '<svg viewBox="0 0 24 24" width="' + (w || 18) + '" height="' + (w || 18) + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC = {
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.9"/><path d="M12 17h.01"/>'),
    sndOn: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    sndOff: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    shop: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    play: svg('<path d="M7 4v16l13-8z" fill="currentColor"/>'),
    pause: svg('<path d="M8 5v14M16 5v14"/>'),
    step: svg('<path d="M5 5v14l10-7z"/><path d="M19 5v14"/>'),
    back: svg('<path d="m15 18-6-6 6-6"/>'),
    next: svg('<path d="m9 18 6-6-6-6"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    replay: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    track: svg('<path d="M7 3v18M17 3v18M4 7h16M4 12h16M4 17h16"/>'),
    erase: svg('<path d="m7 21-4-4 11-11 7 7-8 8z"/><path d="M11 21h10"/>'),
    signal: svg('<rect x="8" y="2" width="8" height="12" rx="4"/><circle cx="12" cy="6" r="1.4"/><circle cx="12" cy="10" r="1.4"/><path d="M12 14v8M8 22h8"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    menu: svg('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')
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
  var WS = ['blue', 'amber', 'pink', 'teal', 'purple'];
  var WS_D = [[2, 132, 199], [180, 83, 9], [190, 24, 93], [13, 148, 136], [124, 58, 237]];
  function readTheme() {
    var cs = getComputedStyle(S.panel);
    function v(n, d) { return parseCol(cs.getPropertyValue(n), d); }
    var bg = v('--surface', [255, 255, 255]), tx = v('--text', [28, 25, 23]), mu = v('--text-muted', [120, 113, 108]);
    var ac = v('--accent', [15, 149, 152]), er = v('--error', [220, 38, 38]), ok = v('--success', [22, 163, 74]);
    var dark = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 < 0.45;
    S.dark = dark;
    S.font = (cs.getPropertyValue('--font-mono') || '').trim() || 'ui-monospace, monospace';
    var ink = [], tint = [], body = [];
    for (var i = 0; i < 5; i++) {
      var f = v('--ws-' + WS[i] + '-fg', WS_D[i]);
      ink.push(rgb(f)); tint.push(rgb(mix(bg, f, dark ? 0.2 : 0.14))); body.push(rgb(mix(bg, f, dark ? 0.42 : 0.3)));
    }
    S.col = {
      bg: rgb(mix(bg, tx, dark ? 0.02 : 0.012)), text: rgb(tx), muted: rgb(mu),
      dot: rgb(mix(bg, tx, dark ? 0.22 : 0.18)), grid: rgb(mix(bg, tx, dark ? 0.06 : 0.045)),
      rail: rgb(mix(bg, tx, dark ? 0.86 : 0.8)), tie: rgb(mix(bg, tx, dark ? 0.32 : 0.26)),
      lockRail: rgb(mix(bg, tx, dark ? 0.5 : 0.48)), lockBed: rgb(mix(bg, tx, dark ? 0.08 : 0.06)), lockTie: rgb(mix(bg, tx, dark ? 0.2 : 0.17)),
      faint: rgb(mix(bg, tx, dark ? 0.3 : 0.25)),
      rock: rgb(mix(bg, tx, dark ? 0.2 : 0.14)), rockEdge: rgb(mix(bg, tx, dark ? 0.36 : 0.3)),
      house: rgb(mix(bg, [180, 83, 9], dark ? 0.2 : 0.12)), houseEdge: rgb(mix(bg, tx, dark ? 0.4 : 0.34)),
      tree: rgb(mix(bg, ok, dark ? 0.24 : 0.16)), treeEdge: rgb(mix(bg, ok, dark ? 0.55 : 0.5)),
      tunnel: rgb(mix(bg, tx, dark ? 0.14 : 0.1)), mouth: rgb(mix(bg, tx, dark ? 0.7 : 0.62)),
      accent: rgb(ac), accentSoft: rgb(ac, 0.16), hover: rgb(ac, 0.1),
      error: rgb(er), errorSoft: rgb(er, 0.18), ok: rgb(ok), okSoft: rgb(ok, 0.16),
      ink: ink, tint: tint, body: body, shade: rgb(bg, 0.55)
    };
  }

  // ---------- layout ----------
  function layout() {
    if (!S) return;
    var vw = window.innerWidth || 800, vh = window.innerHeight || 600, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw <= 600;
    var L = S.L, w = L ? L.w : 8, h = L ? L.h : 6;
    var sw = phone ? Math.max(260, vw - 42) : Math.max(320, Math.min(520, vw - 56));
    // height left for the board once the rest of the panel is laid out
    var head = S.panel.querySelector('.cade-panel-head'), other = head ? head.offsetHeight : 40;
    Array.prototype.forEach.call(S.root.children, function (el) {
      if (el === S.stage || el === S.ovl || el === S.live) return;
      if (getComputedStyle(el).display === 'none') return;
      other += el.offsetHeight + 6;
    });
    var top = phone ? 44 : 56, availH = vh - top - other - (phone ? 22 : 30);
    var cs = Math.floor(Math.min((sw - 12) / w, Math.max(150, availH) / h, 60));
    cs = Math.max(cs, 18);
    var sh = Math.min(cs * h + 12, Math.max(150, availH));
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    S.sw = sw; S.sh = sh; S.cs = cs; S.dpr = dpr;
    S.ox = Math.round((sw - cs * w) / 2); S.oy = Math.round((sh - cs * h) / 2);
    S.root.style.width = sw + 'px';
    S.stage.style.height = sh + 'px';
    S.cv.style.width = sw + 'px'; S.cv.style.height = sh + 'px';
    S.cv.width = Math.round(sw * dpr); S.cv.height = Math.round(sh * dpr);
  }
  function refit() {
    if (!S || isMin()) return;
    layout();
    draw();
  }


  // ---------- drawing ----------
  var EDGE = [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]];
  function cellXY(k) { return [k % S.L.w, (k / S.L.w) | 0]; }
  function cellPx(k) { var xy = cellXY(k); return [S.ox + xy[0] * S.cs, S.oy + xy[1] * S.cs]; }
  // A point along the route a → b inside cell k at s ∈ [0, 1] (0.5 = middle);
  // s beyond 1 runs on past the edge (a train going off the end).
  function pathPt(k, a, b, s) {
    if (a < 0 || a === b) a = opp(b);
    var p = cellPx(k), cs = S.cs, pa = EDGE[a], pb = EDGE[b], x, y, ang;
    if (a === opp(b) || s > 1) {
      if (a !== opp(b)) { var e = pathPt(k, a, b, 1); var dx = DX[b], dy = DY[b]; return { x: e.x + dx * (s - 1) * cs, y: e.y + dy * (s - 1) * cs, ang: Math.atan2(dy, dx) }; }
      x = pa[0] + (pb[0] - pa[0]) * s; y = pa[1] + (pb[1] - pa[1]) * s;
      ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
      return { x: p[0] + x * cs, y: p[1] + y * cs, ang: ang };
    }
    var cx = pa[0] + pb[0] - 0.5, cy = pa[1] + pb[1] - 0.5;
    var ta = Math.atan2(pa[1] - cy, pa[0] - cx), tb = Math.atan2(pb[1] - cy, pb[0] - cx);
    var d = tb - ta;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    var th = ta + d * s;
    x = cx + 0.5 * Math.cos(th); y = cy + 0.5 * Math.sin(th);
    ang = th + (d > 0 ? Math.PI / 2 : -Math.PI / 2);
    return { x: p[0] + x * cs, y: p[1] + y * cs, ang: ang };
  }
  function routesOf(t) {
    var k = t >> 3, o = t & 7;
    if (k === STRAIGHT || k === SIGNAL) return [o ? [3, 1] : [0, 2]];
    if (k === CURVE) return [[o, (o + 1) & 3]];
    if (k === CROSS) return [[0, 2], [3, 1]];
    if (k === POINTS) { var s = o >> 1; return [[s, opp(s)], [s, ptsCurve(o)]]; }
    return [];
  }
  // Rails and sleepers of one route through a cell.
  function drawRoute(c, k, a, b, rail, tie, alpha) {
    var p = cellPx(k), cs = S.cs, pa = EDGE[a], pb = EDGE[b], g = 0.12 * cs, tl = 0.24 * cs, i;
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.lineCap = 'butt';
    if (a === opp(b)) {
      var ux = pb[0] - pa[0], uy = pb[1] - pa[1], nx = -uy, ny = ux;
      c.strokeStyle = tie; c.lineWidth = Math.max(2, cs * 0.075);
      c.beginPath();
      for (i = 0; i < 3; i++) {
        var s = (i + 0.5) / 3, mx = p[0] + (pa[0] + ux * s) * cs, my = p[1] + (pa[1] + uy * s) * cs;
        c.moveTo(mx - nx * tl, my - ny * tl); c.lineTo(mx + nx * tl, my + ny * tl);
      }
      c.stroke();
      c.strokeStyle = rail; c.lineWidth = Math.max(1.3, cs * 0.045);
      c.beginPath();
      [-1, 1].forEach(function (sg) {
        c.moveTo(p[0] + pa[0] * cs + nx * g * sg, p[1] + pa[1] * cs + ny * g * sg);
        c.lineTo(p[0] + pb[0] * cs + nx * g * sg, p[1] + pb[1] * cs + ny * g * sg);
      });
      c.stroke();
    } else {
      var cx = p[0] + (pa[0] + pb[0] - 0.5) * cs, cy = p[1] + (pa[1] + pb[1] - 0.5) * cs;
      var ta = Math.atan2(p[1] + pa[1] * cs - cy, p[0] + pa[0] * cs - cx), tb = Math.atan2(p[1] + pb[1] * cs - cy, p[0] + pb[0] * cs - cx);
      var d = tb - ta;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      var R = 0.5 * cs;
      c.strokeStyle = tie; c.lineWidth = Math.max(2, cs * 0.075);
      c.beginPath();
      for (i = 0; i < 3; i++) {
        var th = ta + d * (i + 0.5) / 3, co = Math.cos(th), si = Math.sin(th);
        c.moveTo(cx + co * (R - tl), cy + si * (R - tl)); c.lineTo(cx + co * (R + tl), cy + si * (R + tl));
      }
      c.stroke();
      c.strokeStyle = rail; c.lineWidth = Math.max(1.3, cs * 0.045);
      [-1, 1].forEach(function (sg) {
        c.beginPath(); c.arc(cx, cy, R + g * sg, ta, tb, d < 0); c.stroke();
      });
    }
    c.globalAlpha = 1;
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  // The five train glyphs: circle, triangle, square, diamond, cross.
  function glyphPath(c, col, x, y, r) {
    c.beginPath();
    if (col === 0) c.arc(x, y, r * 0.9, 0, Math.PI * 2);
    else if (col === 1) { c.moveTo(x, y - r); c.lineTo(x + r * 0.95, y + r * 0.72); c.lineTo(x - r * 0.95, y + r * 0.72); c.closePath(); }
    else if (col === 2) { var q = r * 0.78; c.rect(x - q, y - q, 2 * q, 2 * q); }
    else if (col === 3) { c.moveTo(x, y - r * 1.05); c.lineTo(x + r * 0.85, y); c.lineTo(x, y + r * 1.05); c.lineTo(x - r * 0.85, y); c.closePath(); }
    else { var a = r * 0.36; c.moveTo(x - a, y - r); c.lineTo(x + a, y - r); c.lineTo(x + a, y - a); c.lineTo(x + r, y - a); c.lineTo(x + r, y + a); c.lineTo(x + a, y + a); c.lineTo(x + a, y + r); c.lineTo(x - a, y + r); c.lineTo(x - a, y + a); c.lineTo(x - r, y + a); c.lineTo(x - r, y - a); c.lineTo(x - a, y - a); c.closePath(); }
  }
  function hash(k) { var h = (k + 1) * 2654435761 >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
  function drawFixed(c, k, view) {
    var L = S.L, cs = S.cs, p = cellPx(k), x = p[0], y = p[1], kd = L.kind[k], col = S.col, i;
    if (kd === ROCK) {
      c.beginPath();
      for (i = 0; i < 7; i++) {
        var th = i / 7 * Math.PI * 2 + hash(k) * 2, rr = cs * (0.3 + 0.1 * hash(k * 7 + i));
        var px = x + cs / 2 + Math.cos(th) * rr, py = y + cs / 2 + 0.03 * cs + Math.sin(th) * rr * 0.85;
        if (i) c.lineTo(px, py); else c.moveTo(px, py);
      }
      c.closePath(); c.fillStyle = col.rock; c.fill(); c.strokeStyle = col.rockEdge; c.lineWidth = 1.2; c.stroke();
    } else if (kd === HOUSE) {
      var hw = cs * 0.46, hx = x + (cs - hw) / 2, hy = y + cs * 0.42;
      c.beginPath(); c.moveTo(hx - cs * 0.05, hy); c.lineTo(x + cs / 2, y + cs * 0.16); c.lineTo(hx + hw + cs * 0.05, hy); c.closePath();
      c.fillStyle = col.houseEdge; c.fill();
      c.fillStyle = col.house; c.fillRect(hx, hy, hw, cs * 0.38); c.strokeStyle = col.houseEdge; c.lineWidth = 1.2; c.strokeRect(hx, hy, hw, cs * 0.38);
      c.fillStyle = col.houseEdge; c.fillRect(x + cs / 2 - cs * 0.06, hy + cs * 0.18, cs * 0.12, cs * 0.2);
    } else if (kd === TREE) {
      c.fillStyle = col.houseEdge; c.fillRect(x + cs / 2 - cs * 0.03, y + cs * 0.55, cs * 0.06, cs * 0.25);
      c.beginPath(); c.arc(x + cs / 2, y + cs * 0.42, cs * 0.25, 0, Math.PI * 2);
      c.fillStyle = col.tree; c.fill(); c.strokeStyle = col.treeEdge; c.lineWidth = 1.2; c.stroke();
    } else if (kd === STATION) {
      var sc = L.color[k], m = cs * 0.09, served = view && view.served[k];
      rrect(c, x + m, y + m, cs - 2 * m, cs - 2 * m, cs * 0.14);
      c.fillStyle = col.tint[sc]; c.fill();
      c.strokeStyle = col.ink[sc]; c.lineWidth = Math.max(1.5, cs * 0.04); c.stroke();
      glyphPath(c, sc, x + cs / 2, y + cs / 2, cs * 0.17); c.fillStyle = col.ink[sc]; c.fill();
      if (L.dwell) {
        c.fillStyle = col.ink[sc];
        for (i = 0; i < L.dwell; i++) { c.beginPath(); c.arc(x + cs / 2 + (i - (L.dwell - 1) / 2) * cs * 0.12, y + cs - m - cs * 0.1, cs * 0.032, 0, Math.PI * 2); c.fill(); }
      }
      if (served) {
        var bx = x + cs - m - cs * 0.02, by = y + m + cs * 0.02, br = cs * 0.12;
        c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fillStyle = col.ok; c.fill();
        c.strokeStyle = col.bg; c.lineWidth = Math.max(1.4, cs * 0.04);
        c.beginPath(); c.moveTo(bx - br * 0.45, by); c.lineTo(bx - br * 0.1, by + br * 0.38); c.lineTo(bx + br * 0.5, by - br * 0.35); c.stroke();
      }
    } else if (kd === PORTAL) {
      var d = L.pdir[k], m2 = cs * 0.08;
      rrect(c, x + m2, y + m2, cs - 2 * m2, cs - 2 * m2, cs * 0.18);
      c.fillStyle = col.tunnel; c.fill();
      // the mouth on the side the trains come out of
      var e = EDGE[d], mx = x + e[0] * cs, my = y + e[1] * cs;
      c.save(); c.beginPath(); rrect(c, x + m2, y + m2, cs - 2 * m2, cs - 2 * m2, cs * 0.18); c.clip();
      c.beginPath(); c.arc(mx, my, cs * 0.3, 0, Math.PI * 2); c.fillStyle = col.mouth; c.fill();
      c.restore();
      // chevron pointing out
      c.save(); c.translate(x + cs / 2 - DX[d] * cs * 0.08, y + cs / 2 - DY[d] * cs * 0.08); c.rotate(Math.atan2(DY[d], DX[d]));
      c.beginPath(); c.moveTo(-cs * 0.08, -cs * 0.12); c.lineTo(cs * 0.05, 0); c.lineTo(-cs * 0.08, cs * 0.12);
      c.strokeStyle = col.muted; c.lineWidth = Math.max(1.6, cs * 0.05); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore();
      c.fillStyle = col.muted; c.font = '700 ' + Math.max(9, Math.round(cs * 0.2)) + 'px ' + S.font; c.textAlign = 'center'; c.textBaseline = 'middle';
      var lx = d === 3 ? x + cs * 0.72 : x + cs * 0.27, ly = d === 0 ? y + cs * 0.74 : y + cs * 0.27;
      c.fillText(portalLabel(L.portals.indexOf(k)), lx, ly);
    }
  }
  function tileAt(k) { var kd = S.L.kind[k]; return kd === TRACK ? S.L.tile[k] : kd === EMPTY ? S.track[k] : 0; }
  function drawTile(c, k, t, view) {
    var L = S.L, locked = L.kind[k] === TRACK, col = S.col, cs = S.cs, p = cellPx(k);
    var rail = locked ? col.lockRail : col.rail, tie = locked ? col.lockTie : col.tie;
    if (locked) {
      var paint = L.color[k];
      if (paint >= 0) {
        rrect(c, p[0] + 1, p[1] + 1, cs - 2, cs - 2, cs * 0.1);
        c.fillStyle = col.tint[paint]; c.fill();
        c.save(); c.clip();
        c.strokeStyle = col.ink[paint]; c.globalAlpha = 0.22; c.lineWidth = Math.max(1, cs * 0.03);
        c.beginPath();
        for (var i = -1; i < 5; i++) { c.moveTo(p[0] + i * cs / 4, p[1] + cs); c.lineTo(p[0] + i * cs / 4 + cs, p[1]); }
        c.stroke(); c.restore(); c.globalAlpha = 1;
        rrect(c, p[0] + 1, p[1] + 1, cs - 2, cs - 2, cs * 0.1);
        c.strokeStyle = col.ink[paint]; c.lineWidth = 1.2; c.stroke();
      } else {
        rrect(c, p[0] + cs * 0.05, p[1] + cs * 0.05, cs * 0.9, cs * 0.9, cs * 0.12);
        c.fillStyle = col.lockBed; c.fill();
      }
    }
    var kd = t >> 3, rs = routesOf(t);
    if (kd === POINTS) {
      var act = view ? view.ptsShow(k) : 0;
      drawRoute(c, k, rs[act ? 0 : 1][0], rs[act ? 0 : 1][1], rail, tie, 0.28);
      drawRoute(c, k, rs[act][0], rs[act][1], rail, tie, 1);
      // a dot on the stem side marks the points
      var st = EDGE[rs[0][0]];
      c.beginPath(); c.arc(p[0] + (0.5 + (st[0] - 0.5) * 0.62) * cs, p[1] + (0.5 + (st[1] - 0.5) * 0.62) * cs, Math.max(1.8, cs * 0.05), 0, Math.PI * 2);
      c.fillStyle = locked ? col.lockRail : col.accent; c.fill();
    } else {
      for (var r = 0; r < rs.length; r++) drawRoute(c, k, rs[r][0], rs[r][1], rail, tie, 1);
    }
    if (locked && L.color[k] >= 0) {
      glyphPath(c, L.color[k], p[0] + cs * 0.82, p[1] + cs * 0.18, cs * 0.075); c.fillStyle = col.ink[L.color[k]]; c.fill();
    }
    if (kd === SIGNAL) {
      var o = t & 7, lx = p[0] + cs * (o ? 0.5 : 0.84), ly = p[1] + cs * (o ? 0.16 : 0.5);
      var state = view ? view.sig(k) : 0;   // 0 idle, 1 clear, 2 hold
      c.beginPath(); c.arc(lx, ly, cs * 0.1, 0, Math.PI * 2);
      c.fillStyle = state === 2 ? col.error : state === 1 ? col.ok : col.bg; c.fill();
      c.strokeStyle = col.rail; c.lineWidth = Math.max(1.2, cs * 0.035); c.stroke();
    }
  }
  function drawTrain(c, tr) {
    var cs = S.cs, col = S.col, lh = cs * 0.29, wh = cs * 0.19;
    c.save();
    c.globalAlpha = tr.alpha == null ? 1 : tr.alpha;
    c.translate(tr.x, tr.y); c.rotate(tr.ang);
    rrect(c, -lh, -wh, 2 * lh, 2 * wh, wh * 0.75);
    c.fillStyle = col.body[tr.c]; c.fill();
    c.strokeStyle = tr.bad ? col.error : col.ink[tr.c]; c.lineWidth = tr.bad ? Math.max(2.2, cs * 0.06) : Math.max(1.4, cs * 0.04); c.stroke();
    // the cab end
    c.beginPath(); c.moveTo(lh - wh * 0.55, -wh * 0.6); c.lineTo(lh - wh * 0.55, wh * 0.6);
    c.strokeStyle = col.ink[tr.c]; c.lineWidth = Math.max(1.2, cs * 0.035); c.stroke();
    c.rotate(-tr.ang);
    glyphPath(c, tr.c, 0, 0, cs * 0.105); c.fillStyle = col.ink[tr.c]; c.fill();
    c.restore();
  }
  function drawCrash(c, f, tNow) {
    var cs = S.cs, col = S.col, pos;
    if (f.at === 'edge') {
      var p = cellPx(f.k);
      pos = { x: p[0] + EDGE[f.d][0] * cs, y: p[1] + EDGE[f.d][1] * cs };
    } else { var q = cellPx(f.k); pos = { x: q[0] + cs / 2, y: q[1] + cs / 2 }; }
    var pulse = reduced() ? 0.5 : 0.5 + 0.5 * Math.sin(tNow / 180);
    c.beginPath(); c.arc(pos.x, pos.y, cs * (0.36 + 0.08 * pulse), 0, Math.PI * 2);
    c.fillStyle = col.errorSoft; c.fill();
    c.strokeStyle = col.error; c.lineWidth = 2; c.stroke();
    if (f.kind !== 'unserved' && f.kind !== 'loop' && f.kind !== 'gridlock') {
      c.beginPath();
      for (var i = 0; i < 8; i++) {
        var th = i * Math.PI / 4 + 0.3, r1 = cs * 0.46, r2 = cs * (0.56 + 0.06 * pulse);
        c.moveTo(pos.x + Math.cos(th) * r1, pos.y + Math.sin(th) * r1); c.lineTo(pos.x + Math.cos(th) * r2, pos.y + Math.sin(th) * r2);
      }
      c.stroke();
    }
  }

  // What the board shows at run position p (a frame index plus a fraction).
  function runView(p) {
    var R = S.run, F = R.frames, last = F.length - 1, i, f;
    if (last <= 0) { i = 0; f = 0; } else { i = Math.min(Math.floor(p), last - 1); f = Math.max(0, Math.min(1, p - i)); }
    if (reduced() && last > 0) { if (f >= 0.5) { i = Math.min(last - 1, i); f = 1; } else f = 0; }
    var A = F[i], B = F[last > 0 ? i + 1 : 0], fails = B.fx && B.fx.fails, edge = {}, bad = {};
    if (fails && f > 0.98) fails.forEach(function (x) { x.ids.forEach(function (id) { bad[id] = 1; }); });
    if (fails) fails.forEach(function (x) { if (x.at === 'edge') x.ids.forEach(function (id) { edge[id] = x.kind === 'derail' ? 1.12 : 0.92; }); });
    var amap = {}, trains = [], inCell = {};
    A.trains.forEach(function (t) { amap[t.id] = t; });
    B.trains.forEach(function (t) {
      var a = amap[t.id], pt, color = t.c, alpha = 1;
      if (!a) { pt = pathPt(t.k, t.a, t.b, 0.5); alpha = reduced() ? 1 : Math.min(1, f * 1.6); inCell[t.k] = t; }
      else if (a.k !== t.k) {
        if (f < 0.5) { pt = pathPt(a.k, a.a, a.b, 0.5 + f); color = a.c; inCell[a.k] = a; }
        else { pt = pathPt(t.k, t.a, t.b, f - 0.5); inCell[t.k] = t; }
      } else if (edge[t.id]) { pt = pathPt(a.k, a.a, a.b, 0.5 + 0.5 * f * edge[t.id]); inCell[a.k] = a; }
      else { pt = pathPt(a.k, a.a, a.b, 0.5); inCell[a.k] = a; }
      delete amap[t.id];
      trains.push({ id: t.id, c: color, x: pt.x, y: pt.y, ang: pt.ang, alpha: alpha, bad: !!bad[t.id], st: t.st });
    });
    // leaving a platform
    for (var id in amap) { var o = amap[id], q = pathPt(o.k, o.a, o.b, 0.5); if (f < 1) trains.push({ id: +id, c: o.c, x: q.x, y: q.y, ang: q.ang, alpha: reduced() ? (f < 0.5 ? 1 : 0) : 1 - f }); }
    var pts = f < 0.5 ? A.pts : B.pts, tick = f < 0.5 ? A.t : B.t, fi = f < 0.5 ? i : i + (last > 0 ? 1 : 0);
    return {
      trains: trains, tick: tick, frame: fi, fails: f > 0.98 && fails ? fails : null,
      served: R.servedAt ? R.servedAt.map(function (x) { return x >= 0 && x <= fi; }) : [],
      ptsShow: function (k) {
        var tr = inCell[k], t = tileAt(k);
        if (tr && tr.b >= 0 && tr.a >= 0) {
          var o2 = t & 7, sst = o2 >> 1, cur = ptsCurve(o2);
          if (tr.a === sst) return tr.b === cur ? 1 : 0;
          return tr.a === cur ? 1 : 0;
        }
        return pts[k];
      },
      sig: function (k) {
        var on = null;
        B.trains.forEach(function (t) { if (t.k === k) on = t; });
        return on ? (on.st === HOLD ? 2 : 1) : 0;
      }
    };
  }

  function draw() {
    if (!S || !S.ctx || !S.L || isMin()) return;
    var c = S.ctx, cs = S.cs, L = S.L, col = S.col, k, x, y;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.clearRect(0, 0, S.sw, S.sh);
    var bw = cs * L.w, bh = cs * L.h;
    rrect(c, S.ox - 4, S.oy - 4, bw + 8, bh + 8, 8);
    c.fillStyle = col.bg; c.fill();
    c.strokeStyle = col.grid; c.lineWidth = 1; c.stroke();
    // corner dots on open ground
    c.fillStyle = col.dot;
    for (y = 0; y <= L.h; y++) for (x = 0; x <= L.w; x++) { c.beginPath(); c.arc(S.ox + x * cs, S.oy + y * cs, Math.max(0.8, cs * 0.022), 0, Math.PI * 2); c.fill(); }
    var view = S.run ? runView(S.run.p) : null;
    // hover / selection
    if (S.hover >= 0 && !S.run && !S.ovlKind) {
      var hp = cellPx(S.hover);
      c.fillStyle = S.tool === 'erase' ? col.errorSoft : col.hover;
      rrect(c, hp[0] + 1, hp[1] + 1, cs - 2, cs - 2, cs * 0.12); c.fill();
    }
    if (S.flash && S.flash.until > nowMs()) {
      var fp = cellPx(S.flash.k);
      c.strokeStyle = col.error; c.lineWidth = 2; rrect(c, fp[0] + 2, fp[1] + 2, cs - 4, cs - 4, cs * 0.12); c.stroke();
    }
    for (k = 0; k < L.n; k++) {
      var kd = L.kind[k];
      if (kd !== EMPTY && kd !== TRACK) drawFixed(c, k, view);
      var t = tileAt(k);
      if (t) drawTile(c, k, t, view);
    }
    if (view) {
      view.trains.forEach(function (tr) { drawTrain(c, tr); });
      if (view.fails) view.fails.forEach(function (fl) { drawCrash(c, fl, nowMs()); });
    }
  }
  var rafPending = 0;
  function requestDraw() {
    if (!S || rafPending) return;
    rafPending = requestAnimationFrame(function () { rafPending = 0; draw(); });
  }


  // ---------- HUD ----------
  function setMsg(html, kind) {
    if (!S) return;
    S.msgEl.className = 'ry-msg' + (kind ? ' ry-' + kind : '');
    S.msgEl.innerHTML = html || '';
  }
  function baseMsg() {
    if (!S) return;
    if (S.mode === 'shop') { setMsg(S.L.portals.length ? 'Workshop: build a yard, lay track and press Run. <b>⋯</b> makes it a puzzle.' : 'Workshop: pick <b>Tunnel</b> and tap the yard to add one, then a <b>Station</b>.', 'tip'); return; }
    var L = S.L, used = countPieces(S.track);
    if (S.ref && S.ref.tip && !used) setMsg(esc(S.ref.tip), 'tip');
    else if (L.bonus) setMsg('<span class="ry-k">bonus</span> ' + esc(bonusLabel(L.bonus)) + (L.par ? ' <span class="ry-dim">· par ' + L.par + '</span>' : ''), '');
    else setMsg(L.par ? '<span class="ry-k">par</span> ' + plural(L.par, 'piece') : '', '');
  }
  function syncHud() {
    if (!S || !S.L) return;
    var L = S.L, used = countPieces(S.track), running = !!S.run, shop = S.mode === 'shop';
    var lab = shop ? '<b>Workshop</b> ' + esc(S.shop.name || 'Untitled yard') : '<b>' + esc(S.ref ? S.ref.label : '') + '</b> ' + esc(S.ref ? S.ref.name : '');
    var key = refKey(S.ref), b = key ? bestOf(key) : null;
    if (!shop && key) lab += ' <span class="ry-stars" title="' + (b ? starCount(b.s) + ' of 3 stars' : 'Not solved yet') + '">' + starStr(b ? b.s : 0) + '</span>';
    S.hudLv.innerHTML = lab;
    var bud = shop ? 0 : L.budget;
    S.hudCnt.innerHTML = '<span class="ry-k">track</span><b' + (bud && used >= bud ? ' class="ry-full"' : '') + '>' + used + '</b>' + (bud ? '<span class="ry-dim">/' + bud + '</span>' : '');
    S.root.classList.toggle('ry-running', running);
    S.root.classList.toggle('ry-shopping', shop);
    S.hdr.shop.setAttribute('aria-pressed', shop ? 'true' : 'false');
    // tools
    var sigOk = shop || L.allow.s;
    S.btn.signal.style.display = sigOk ? '' : 'none';
    ['track', 'signal', 'erase'].forEach(function (t) { S.btn[t].setAttribute('aria-pressed', S.tool === t ? 'true' : 'false'); });
    S.btn.undo.disabled = running || !S.undo.length;
    S.btn.redo.disabled = running || !S.redo.length;
    S.btn.menu.style.display = shop ? '' : 'none';
    S.btn.prev.style.display = !shop && S.ref && S.ref.kind === 'pack' ? '' : 'none';
    S.btn.next.style.display = !shop && S.ref && S.ref.kind === 'pack' ? '' : 'none';
    if (S.ref && S.ref.kind === 'pack' && PACK) {
      S.btn.prev.disabled = S.ref.idx <= 0;
      S.btn.next.disabled = S.ref.idx >= PACK.levels.length - 1 || !unlocked(S.ref.idx + 1);
    }
    if (shop) Array.prototype.forEach.call(S.shopEl.querySelectorAll('[data-st]'), function (el) { el.setAttribute('aria-pressed', el.getAttribute('data-st') === S.tool ? 'true' : 'false'); });
    if (shop) { var sw = S.shopEl.querySelector('.ry-swatch'); sw.innerHTML = glyphHtml(S.shop.color); sw.title = 'Color for stations and sheds: ' + COLOR_NAMES[S.shop.color]; }
    syncRunBar();
  }
  function syncRunBar() {
    if (!S) return;
    var R = S.run;
    // only touch what changed: the run loop calls this every frame
    var failed = !!(R && R.ended && !R.ok), lab = R && R.playing ? 'Pause' : R ? (R.ended ? 'Replay' : 'Play') : 'Run';
    if (S.failLab !== failed) {
      S.failLab = failed;
      S.btn.reset.querySelector('span').textContent = failed ? 'Fix it' : 'Build';
      S.btn.reset.classList.toggle('ry-fix', failed);
    }
    if (S.runLab !== lab + failed) {
      S.runLab = lab + failed;
      S.btn.run.innerHTML = (lab === 'Pause' ? IC.pause : lab === 'Replay' ? IC.replay : IC.play) + '<span>' + lab + '</span>';
      S.btn.run.title = lab === 'Pause' ? 'Pause (Space)' : lab === 'Replay' ? (failed ? 'Replay the crash slowly (Space)' : 'Watch it again (Space)') : lab === 'Play' ? 'Play (Space)' : 'Run the trains (Space)';
    }
    var spd = S.speed + '×';
    if (S.btn.speed.textContent !== spd) S.btn.speed.textContent = spd;
    S.btn.step.disabled = !!(R && R.ended && R.p >= R.frames.length - 1);
    if (R) {
      var last = R.frames.length - 1, tk = R.frames[Math.min(last, Math.round(R.p))].t, mx = String(Math.max(1, last));
      if (S.scrub.max !== mx) S.scrub.max = mx;
      if (document.activeElement !== S.scrub || R.playing) S.scrub.value = String(R.p);
      if (S.tickN !== tk) { S.tickN = tk; S.tickEl.textContent = 't ' + tk; }
      syncTimetableTick(tk);
    } else syncTimetableTick(-1);
  }

  // ---------- timetable strip ----------
  function buildTimetable() {
    var L = S.L, rows = '';
    L.portals.forEach(function (k, i) {
      var sch = L.sched[L.psch[k]] || [], len = 0, slots = '';
      sch.forEach(function (s) { len = Math.max(len, s.t + 1); });
      var map = {};
      sch.forEach(function (s) { map[s.t] = s.c; });
      for (var t = 0; t < Math.max(len, 1); t++) slots += map[t] != null ? '<i class="ry-slot ry-c' + map[t] + '" data-t="' + t + '">' + GLYPH_CH[map[t]] + '</i>' : '<i class="ry-slot ry-gap" data-t="' + t + '">·</i>';
      rows += '<div class="ry-ttrow" data-pi="' + i + '"><span class="ry-ttk">' + portalLabel(i) + '</span><span class="ry-slots">' + slots + '</span>' +
        (S.mode === 'shop' ? '<span class="ry-ttedit">edit</span>' : '') + '</div>';
    });
    if (!L.portals.length) rows = '<div class="ry-ttempty">No tunnels yet.</div>';
    var need = {};
    L.stations.forEach(function (k) { need[L.color[k]] = (need[L.color[k]] || 0) + 1; });
    S.ttEl.innerHTML = '<div class="ry-tthead"><span class="ry-k">timetable</span><span class="ry-k ry-ttr">' + L.stations.length + ' station' + (L.stations.length === 1 ? '' : 's') + (L.dwell ? ' · stop ' + L.dwell : '') + '</span></div>' + rows;
    S.ttTick = -2;
  }
  function syncTimetableTick(tk) {
    if (!S || S.ttTick === tk) return;
    S.ttTick = tk;
    Array.prototype.forEach.call(S.ttEl.querySelectorAll('.ry-slot'), function (el) {
      var t = +el.getAttribute('data-t');
      el.classList.toggle('ry-now', t === tk);
      el.classList.toggle('ry-past', tk >= 0 && t < tk);
    });
  }

  // ---------- starting levels ----------
  function startLevel(ref) {
    if (workT) flushWork();             // the level being left keeps its last strokes
    stopRun(true);
    var L = ref.L || playable(ref.src);
    if (L.err) { toast(L.err, 'error'); return; }
    S.mode = 'play';
    S.ref = ref; S.L = L;
    var w = loadWork()[refKey(ref)];
    S.track = w ? trackFrom(L, w.t) : new Uint8Array(L.n);
    S.undo = []; S.redo = [];
    if (S.tool !== 'erase' && S.tool !== 'track' && !(S.tool === 'signal' && L.allow.s)) S.tool = 'track';
    if (S.tool === 'signal' && !L.allow.s) S.tool = 'track';
    S.hover = -1;
    if (ref.kind === 'pack') sset(K_CUR, ref.id);
    buildTimetable();
    syncHud(); baseMsg();
    layout(); draw();
    S.live.textContent = (ref.label ? 'Level ' + ref.label + ': ' : '') + ref.name;
  }
  function refPack(i) { var l = PACK.levels[i]; return { kind: 'pack', id: l.id, idx: i, name: l.name, label: l.label, tip: l.src.tip || '', src: l.src }; }
  function goLevel(i) {
    if (!PACK || i < 0 || i >= PACK.levels.length) return;
    if (!unlocked(i)) { toast('Solve a few more levels first.'); return; }
    showOverlay(null);
    startLevel(refPack(i));
  }
  function playCustom(c) {
    var o = textToSrc(c.code);
    if (o.err) { toast(o.err, 'error'); return; }
    showOverlay(null);
    startLevel({ kind: 'custom', id: c.id, name: o.name || 'Untitled', label: 'My', tip: '', src: o });
  }

  // ---------- editing track ----------
  function used() { return countPieces(S.track); }
  function full() { return S.mode !== 'shop' && S.L.budget && used() >= S.L.budget; }
  function outOfTrack(k) {
    if (S.flash && S.flash.until > nowMs()) return;
    S.flash = { k: k, until: nowMs() + 500 };
    setMsg('Out of track: all <b>' + S.L.budget + '</b> pieces are down. Erase some, or tap a piece to turn it.', 'warn');
    if (Cade.haptic) Cade.haptic(20);
    setTimeout(requestDraw, 520);
  }
  function setTile(k, t) {
    if (S.track[k] === t) return true;
    if (!S.track[k] && t && full()) { outOfTrack(k); return false; }
    S.track[k] = t;
    return true;
  }
  function canBuild(k) { return k >= 0 && S.L.kind[k] === EMPTY; }
  // Which edges of cell k have something pointing at it (track, a station, a tunnel mouth).
  function wantMask(k) {
    var m = 0, L = S.L;
    for (var d = 0; d < 4; d++) {
      var n = nb(L, k, d);
      if (n < 0) continue;
      var kd = L.kind[n], od = opp(d);
      if (kd === STATION) m |= 1 << d;
      else if (kd === PORTAL && L.pdir[n] === od) m |= 1 << d;
      else { var t = tileAt(n); if (t && ((tileMask(t) >> od) & 1)) m |= 1 << d; }
    }
    return m;
  }
  function startMerge(orig, b, k) {
    var al = S.mode === 'shop' ? { x: true, p: true, s: true } : S.L.allow, m = tileMask(orig);
    if ((m >> opp(b)) & 1) return mergeTile(orig, opp(b), b, al);
    if (al.p) {
      // the stem goes on the side the trains come from: the edge whose track leads back to a tunnel
      var want = wantMask(k), best = -1, up = -1, ups = 0;
      for (var d = 0; d < 4; d++) if (((m >> d) & 1) && d !== b && leadsToTunnel(k, d)) { up = d; ups++; }
      if (ups === 1) best = up;
      else for (d = 0; d < 4; d++) if ((m >> d) & 1) { if (best < 0 || ((want >> d) & 1)) { if (best < 0 || !((want >> best) & 1)) best = d; } }
      if (best >= 0) { var r = mergeTile(orig, best, b, al); if ((r >> 3) === POINTS) return r; }
    }
    var kd = orig >> 3;
    if (al.x && (kd === STRAIGHT || kd === SIGNAL)) return T(CROSS, 0);
    return T(STRAIGHT, b & 1);
  }
  // Follow the track out of cell k through edge d: does it reach a tunnel mouth?
  function leadsToTunnel(k, d) {
    var L = S.L, cur = k, out = d;
    for (var g = 0; g < L.n * 2; g++) {
      var nk = nb(L, cur, out);
      if (nk < 0) return false;
      if (L.kind[nk] === PORTAL) return L.pdir[nk] === opp(out);
      var t = tileAt(nk);
      if (!t || (L.kind[nk] !== EMPTY && L.kind[nk] !== TRACK)) return false;
      var x = exitOf(t, opp(out), 0);
      if (x < 0) return false;
      cur = nk; out = x;
    }
    return false;
  }
  function allowNow() { return S.mode === 'shop' ? { x: true, p: true, s: true } : S.L.allow; }
  // Lay the route a → b through cell k for the stroke in progress (b < 0: the
  // stroke ends here for now; a < 0: it starts here).
  function layAt(k, a, b) {
    var ptr = S.ptr;
    if (!canBuild(k)) return;
    var base = ptr.base[k] != null ? ptr.base[k] : S.track[k], nt, al = allowNow();
    if (a >= 0 && b >= 0) nt = mergeTile(base, a, b, al);
    else if (a >= 0) nt = (tileMask(base) >> a) & 1 ? base : mergeTile(base, a, opp(a), al);
    else nt = (tileMask(base) >> b) & 1 ? base : !base ? T(STRAIGHT, b & 1) : startMerge(base, b, k);
    if ((base >> 3) === SIGNAL && nt === T(STRAIGHT, base & 7)) nt = base;
    if (S.tool === 'signal' && (nt >> 3) === STRAIGHT && !base) nt = T(SIGNAL, nt & 7);
    setTile(k, nt);
  }
  function strokeStep(P, C, d) {
    var ptr = S.ptr;
    layAt(P, ptr.inEdge, d);
    ptr.base[P] = null;
    ptr.inEdge = opp(d);
    ptr.base[C] = canBuild(C) ? S.track[C] : null;
    layAt(C, opp(d), -1);
  }
  function eraseAt(k) {
    if (S.mode === 'shop') { shopErase(k); return; }
    if (canBuild(k) && S.track[k]) S.track[k] = 0;
  }
  function snapshot() { return S.mode === 'shop' ? shopSnap() : S.track.slice(); }
  function sameSnap(a, b) {
    if (typeof a === 'string') return a === b;
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function restore(s) {
    if (S.mode === 'shop') shopRestore(s); else S.track = s.slice();
  }
  function commit(before) {
    var now = snapshot();
    if (sameSnap(before, now)) return false;
    S.undo.push(before);
    if (S.undo.length > 200) S.undo.shift();
    S.redo = [];
    afterEdit();
    return true;
  }
  function afterEdit() {
    saveWorkSoon();
    if (S.mode === 'shop') { S.shop.verified = null; buildTimetable(); }
    syncHud();
    if (!(S.flash && S.flash.until > nowMs())) baseMsg();
    draw();
  }
  function doUndo() {
    if (!S || S.run || !S.undo.length) return;
    S.redo.push(snapshot()); restore(S.undo.pop()); afterEdit();
  }
  function doRedo() {
    if (!S || S.run || !S.redo.length) return;
    S.undo.push(snapshot()); restore(S.redo.pop()); afterEdit();
  }
  function clearTrack() {
    if (S.run) return;
    var before = snapshot();
    S.track = new Uint8Array(S.L.n);
    if (commit(before)) setMsg('Cleared. <b>Undo</b> brings it back.', 'tip');
  }
  function describeCell(k) {
    var L = S.L, kd = L.kind[k];
    if (kd === STATION) return '<b>' + esc(COLOR_NAMES[L.color[k]]) + '</b> ' + glyphHtml(L.color[k]) + ' station: ' + COLOR_NAMES[L.color[k]].toLowerCase() + ' trains only, from any side' + (L.dwell ? '; each stays ' + plural(L.dwell, 'more tick') : '') + '. Every station needs one.';
    if (kd === PORTAL) {
      var i = L.portals.indexOf(k), sch = L.sched[L.psch[k]] || [];
      return 'Tunnel <b>' + portalLabel(i) + '</b>: ' + (sch.length ? sch.map(function (s) { return glyphHtml(s.c) + '<span class="ry-dim">t' + s.t + '</span>'; }).join(' ') : 'no trains') + ', heading ' + ['north', 'east', 'south', 'west'][L.pdir[k]] + '.';
    }
    if (kd === ROCK || kd === HOUSE || kd === TREE) return 'No track can go here.';
    if (kd === TRACK) return L.color[k] >= 0 ? 'Paint shed: every train rolling through comes out <b>' + COLOR_NAMES[L.color[k]] + '</b> ' + glyphHtml(L.color[k]) + '.' : 'Locked track: join it, but it can’t be changed.';
    return '';
  }
  function tapCell(k) {
    if (S.mode === 'shop' && shopTap(k)) return;
    var L = S.L, al = allowNow();
    if (!canBuild(k)) { var d = describeCell(k); if (d) setMsg(d, ''); return; }
    var t = S.track[k];
    if (S.tool === 'erase') { S.track[k] = 0; return; }
    if (S.tool === 'signal') {
      if (!t) setTile(k, autoTile(wantMask(k), al, SIGNAL));
      else if ((t >> 3) === STRAIGHT) S.track[k] = T(SIGNAL, t & 7);
      else if ((t >> 3) === SIGNAL) S.track[k] = T(STRAIGHT, t & 7);
      else setMsg('Signals go on straight track.', 'warn');
      return;
    }
    if (!t) { setTile(k, autoTile(wantMask(k), al)); return; }
    if ((t >> 3) === CROSS) { setMsg('A crossing has only one shape. Erase it to take it out.', ''); return; }
    S.track[k] = cycleTile(t);
    void L;
  }

  // ---------- pointer input ----------
  function cellFromEvent(e) {
    var r = S.cv.getBoundingClientRect();
    var x = Math.floor((e.clientX - r.left - S.ox) / S.cs), y = Math.floor((e.clientY - r.top - S.oy) / S.cs);
    return x < 0 || y < 0 || x >= S.L.w || y >= S.L.h ? -1 : y * S.L.w + x;
  }
  function onDown(e) {
    if (!S || S.ovlKind) return;
    if (e.button > 2) return;
    S.snd.ensure();
    if (S.run) { if (e.button === 0) togglePlay(); return; }
    var k = cellFromEvent(e);
    if (k < 0) return;
    e.preventDefault();
    try { S.cv.setPointerCapture(e.pointerId); } catch (er) {}
    var erase = S.tool === 'erase' || e.button === 2;
    S.ptr = { id: e.pointerId, k0: k, last: k, moved: false, t0: nowMs(), erase: erase, before: snapshot(), inEdge: -1, base: {}, touch: e.pointerType !== 'mouse' };
    if (S.mode === 'shop' && isYardTool(S.tool)) { S.ptr.yard = true; return; }
    S.ptr.base[k] = canBuild(k) ? S.track[k] : null;
    if (erase && e.button === 2) { eraseAt(k); draw(); }
    // hold a finger on a piece to erase it
    if (S.ptr.touch && !erase && canBuild(k) && S.track[k]) {
      S.ptr.lp = setTimeout(function () {
        if (!S || !S.ptr || S.ptr.moved) return;
        S.ptr.held = true; eraseAt(k); if (Cade.haptic) Cade.haptic(15); draw();
      }, 480);
    }
  }
  function onMove(e) {
    if (!S || !S.L) return;
    if (!S.ptr) {
      if (e.pointerType === 'mouse' && !S.run) { var h = cellFromEvent(e); if (h !== S.hover) { S.hover = h; requestDraw(); } }
      return;
    }
    if (e.pointerId !== S.ptr.id || S.ptr.yard || S.ptr.held) return;
    var k = cellFromEvent(e), ptr = S.ptr;
    if (k < 0 || k === ptr.last) return;
    ptr.moved = true;
    clearTimeout(ptr.lp);
    var L = S.L, guard = 0;
    while (ptr.last !== k && guard++ < 40) {
      var a = ptr.last % L.w, b = (ptr.last / L.w) | 0, x = k % L.w, y = (k / L.w) | 0;
      var d = Math.abs(x - a) >= Math.abs(y - b) ? (x > a ? 1 : 3) : (y > b ? 2 : 0);
      var n = nb(L, ptr.last, d);
      if (n < 0) break;
      if (ptr.erase) eraseAt(n); else strokeStep(ptr.last, n, d);
      ptr.last = n;
    }
    if (S.mode !== 'shop') { syncHud(); }
    draw();
  }
  function onUp(e) {
    if (!S || !S.ptr || (e && e.pointerId !== S.ptr.id)) return;
    var ptr = S.ptr;
    clearTimeout(ptr.lp);
    S.ptr = null;
    if (e && e.type === 'pointercancel' && !ptr.moved) return;
    if (!ptr.moved && !ptr.held) {
      if (ptr.erase && !ptr.yard) eraseAt(ptr.k0);
      else tapCell(ptr.k0);
    }
    if (!commit(ptr.before)) { syncHud(); draw(); }
    if (S.hover >= 0 && ptr.touch) S.hover = -1;
  }

  // ---------- running ----------
  function startRun(paused) {
    if (!S || S.run) return;
    flushWork();
    var L = S.L, problem = checkLevel(L);
    if (problem) { setMsg(esc(problem), 'warn'); return; }
    var sim = simulate(L, S.track);
    var servedAt = [];
    for (var k = 0; k < L.n; k++) servedAt.push(-1);
    sim.frames.forEach(function (fr, i) {
      if (!fr.fx || !fr.fx.arrive.length) return;
      fr.fx.arrive.forEach(function (id) { fr.trains.forEach(function (t) { if (t.id === id && servedAt[t.k] < 0) servedAt[t.k] = i; }); });
    });
    S.run = { frames: sim.frames, res: sim.res, ok: sim.ok, p: 0, playing: !paused, ended: false, lastTs: 0, servedAt: servedAt, heard: 0, track: S.track.slice() };
    S.hover = -1;
    setMsg(sim.total ? 'Running: ' + plural(sim.total, 'train') + '. Tap the yard or press <b>Space</b> to pause.' : '', '');
    syncHud();
    loop();
  }
  function stopRun(quiet) {
    if (!S || !S.run) return;
    S.run = null;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (!quiet) { syncHud(); baseMsg(); draw(); }
  }
  function togglePlay() {
    if (!S) return;
    var R = S.run;
    if (!R) { startRun(false); return; }
    if (R.playing) { R.playing = false; syncRunBar(); return; }
    if (R.ended && !R.ok && R.p >= R.frames.length - 1) { replayFail(); return; }
    if (R.p >= R.frames.length - 1) { R.p = 0; R.ended = false; R.heard = 0; showOverlay(null); }
    R.playing = true; R.lastTs = 0;
    syncRunBar();
    loop();
  }
  function stepRun() {
    if (!S) return;
    if (!S.run) { startRun(true); }
    var R = S.run;
    if (!R) return;
    R.playing = false;
    var last = R.frames.length - 1;
    R.p = Math.min(last, Math.floor(R.p + 1e-6) + 1);
    sounds(R.p);
    if (R.p >= last && !R.ended) onRunEnd();
    syncRunBar(); draw();
  }
  function setSpeed(v) {
    S.speed = v || SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length];
    savePrefs(); syncRunBar();
  }
  function replayFail() {
    var R = S.run;
    if (!R) return;
    var last = R.frames.length - 1;
    R.p = Math.max(0, last - 4); R.ended = false; R.heard = Math.floor(R.p); R.playing = true; R.lastTs = 0; R.slow = true;
    syncRunBar(); loop();
  }
  function needsAnim() {
    var R = S && S.run;
    return !!(R && (R.playing || (R.ended && !R.ok && !reduced())));
  }
  function loop() {
    if (!S || S.raf) return;
    S.raf = requestAnimationFrame(frame);
  }
  function frame(ts) {
    if (!S) return;
    S.raf = 0;
    if (isMin() || document.hidden) return;
    var R = S.run;
    if (R && R.playing) {
      var dt = R.lastTs ? Math.min(200, ts - R.lastTs) : 0, last = R.frames.length - 1;
      R.lastTs = ts;
      var speed = R.slow ? 0.6 : S.speed;
      R.p = Math.min(last, R.p + dt / (TICK_MS / speed));
      sounds(R.p);
      if (R.p >= last) { R.p = last; R.playing = false; R.slow = false; if (!R.ended) onRunEnd(); }
      syncRunBar();
    }
    draw();
    if (needsAnim()) S.raf = requestAnimationFrame(frame);
  }
  function sounds(p) {
    var R = S.run, i = Math.floor(p + 1e-6);
    while (R.heard < i) {
      R.heard++;
      var fr = R.frames[R.heard];
      if (fr && fr.fx) {
        if (fr.fx.arrive.length) S.snd.tone(988, 0.14, 'sine', 0.03);
        if (fr.fx.flip.length) S.snd.tone(1600, 0.03, 'square', 0.008);
        if (fr.fx.fails) S.snd.tone(140, 0.35, 'sawtooth', 0.04, 60);
      }
    }
  }
  function trainName(id) {
    var F = S.run.frames;
    for (var i = F.length - 1; i >= 0; i--) for (var j = 0; j < F[i].trains.length; j++) if (F[i].trains[j].id === id) { var c = F[i].trains[j].c; return esc(COLOR_NAMES[c]) + ' ' + glyphHtml(c); }
    return 'A train';
  }
  function failText(res) {
    var f = res.fails[0], a = f.ids.length ? trainName(f.ids[0]) : '', b = f.ids.length > 1 ? trainName(f.ids[1]) : '';
    if (f.kind === 'derail') return a + (f.why === 'edge' ? ' ran off the edge of the yard.' : f.why === 'rock' ? ' ran into the scenery.' : f.why === 'tunnel' ? ' ran into a tunnel.' : f.why === 'gap' ? ' hit track that doesn’t join up.' : ' ran off the end of the track.');
    if (f.kind === 'headon') return a + ' and ' + b + ' met head-on.';
    if (f.kind === 'crash') {
      if (f.why === 'platform') return a + ' pulled in while ' + b + ' was still at the platform.';
      if (f.why === 'waiting') return b + ' ran into ' + a + ' waiting at a signal.';
      if (f.why === 'crossing') return a + ' and ' + b + ' collided on the crossing.';
      if (f.why === 'points') return a + ' and ' + b + ' collided at the points.';
      return a + ' and ' + b + ' collided.';
    }
    if (f.kind === 'wrong') return a + ' pulled into the ' + esc(COLOR_NAMES[f.sc]) + ' ' + glyphHtml(f.sc) + ' station.';
    if (f.kind === 'unserved') return 'Everyone is home, but the ' + esc(COLOR_NAMES[S.L.color[f.k]]) + ' ' + glyphHtml(S.L.color[f.k]) + ' station never got a train.';
    if (f.kind === 'gridlock') return 'Gridlock: every train left is waiting at a red signal.';
    return 'A train is going round in circles and will never arrive.';
  }
  function onRunEnd() {
    var R = S.run;
    R.ended = true;
    if (R.ok) {
      var L = S.L, bitsv = starsFor(L, R.track, R.res), n = countPieces(R.track), key = refKey(S.ref), rec = null;
      if (key) { rec = recordWin(data, key, bitsv, n, nowS()); persist(); }
      R.bits = bitsv; R.rec = rec;
      S.snd.tone(784, 0.12, 'sine', 0.03); S.snd.tone(988, 0.12, 'sine', 0.03, 0, 0.1); S.snd.tone(1319, 0.2, 'sine', 0.03, 0, 0.2);
      syncHud();
      setTimeout(function () { if (S && S.run === R) showOverlay('win'); }, reduced() ? 0 : 350);
      S.live.textContent = 'Solved with ' + starCount(bitsv) + ' stars.';
    } else {
      var t = R.res.fails && R.res.fails.length ? failText(R.res) : 'The run failed.';
      setMsg('<span class="ry-k ry-kerr">tick ' + R.res.t + '</span>' + t, 'warn');
      S.live.textContent = 'Failed at tick ' + R.res.t + '. ' + S.msgEl.textContent.replace(/^tick \d+/, '');
      if (Cade.haptic) Cade.haptic(30);
    }
    syncRunBar();
    loop();
  }


  // ---------- overlays (levels, help, win, workshop sheets) ----------
  function showOverlay(kind, arg) {
    if (!S) return;
    S.ovlKind = kind || null;
    S.ovlArg = arg;
    var o = S.ovl;
    if (!kind) { S.schedPad = null; o.style.display = 'none'; o.innerHTML = ''; S.hdr.levels.setAttribute('aria-pressed', 'false'); S.hdr.help.setAttribute('aria-pressed', 'false'); return; }
    var html = '';
    if (kind === 'levels') html = levelsHtml();
    else if (kind === 'help') html = helpHtml();
    else if (kind === 'win') html = winHtml();
    else if (kind === 'shopmenu') html = shopMenuHtml();
    else if (kind === 'sched') { if (!S.schedPad || S.schedPad.k !== arg) S.schedPad = null; html = schedHtml(arg); }
    else if (kind === 'code') html = codeHtml(arg);
    o.innerHTML = html;
    o.style.display = '';
    o.className = 'ry-ovl ry-ovl-' + kind;
    S.hdr.levels.setAttribute('aria-pressed', kind === 'levels' ? 'true' : 'false');
    S.hdr.help.setAttribute('aria-pressed', kind === 'help' ? 'true' : 'false');
    var cur = o.querySelector('.ry-lb.ry-cur') || o.querySelector('[autofocus]');
    if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ block: 'center' }); } catch (e) {} }
    if (kind === 'code') { var ta = o.querySelector('textarea'); if (ta && !arg) setTimeout(function () { try { ta.focus(); } catch (e) {} }, 30); }
  }
  function sheet(title, body, extraHead) {
    return '<div class="ry-sheet" role="dialog" aria-label="' + esc(title) + '"><div class="ry-sh"><span class="ry-k">' + esc(title) + '</span>' + (extraHead || '') +
      '<button type="button" class="ry-x" data-o="close" aria-label="Close" title="Close (Esc)">×</button></div><div class="ry-sb">' + body + '</div></div>';
  }
  function levelsHtml() {
    if (!PACK) return sheet('Levels', '<p class="ry-p">Loading…</p>');
    var total = PACK.levels.length * 3, out = '';
    PACK.chapters.forEach(function (ch, ci) {
      var lv = PACK.levels.filter(function (l) { return l.ch === ci; });
      out += '<section class="ry-ch"><div class="ry-chh"><b>' + (ci + 1) + '</b> ' + esc(ch.name) + '<span class="ry-chs">★ ' + starTotal(ci) + '/' + lv.length * 3 + '</span></div>' +
        '<div class="ry-chb">' + esc(ch.blurb) + '</div><div class="ry-lgrid">';
      lv.forEach(function (l) {
        var b = bestOf(l.id), open = unlocked(l.idx), cur = S.ref && S.ref.kind === 'pack' && S.ref.id === l.id;
        out += '<button type="button" class="ry-lb' + (cur ? ' ry-cur' : '') + (b ? ' ry-done' : '') + (open ? '' : ' ry-locked') + '" data-lv="' + l.idx + '"' + (open ? '' : ' aria-disabled="true"') +
          ' title="' + esc(l.label + ' · ' + l.name) + '"><span class="ry-lbn">' + l.label + '</span><span class="ry-lbs">' + (open ? starStr(b ? b.s : 0) : IC.lock) + '</span><span class="ry-lbt">' + esc(l.name) + '</span></button>';
      });
      out += '</div></section>';
    });
    var mine = data.custom.slice().reverse();
    out += '<section class="ry-ch"><div class="ry-chh"><b>✎</b> My levels<span class="ry-chs">' + mine.length + '</span></div>';
    if (!mine.length) out += '<div class="ry-chb">Build a yard in the workshop, solve it yourself, and save it as a puzzle to share.</div>';
    else {
      out += '<div class="ry-mine">';
      mine.forEach(function (c) {
        var o = textToSrc(c.code), b = bestOf('u-' + c.id);
        out += '<div class="ry-mrow"><button type="button" class="ry-mplay" data-my="' + c.id + '"><span class="ry-mname">' + esc(o.name || 'Untitled') + '</span><span class="ry-lbs">' + starStr(b ? b.s : 0) + '</span></button>' +
          '<button type="button" class="ry-mic" data-myedit="' + c.id + '" title="Open in the workshop" aria-label="Open in the workshop">' + IC.edit + '</button>' +
          '<button type="button" class="ry-mic" data-myshare="' + c.id + '" title="Share code" aria-label="Share code">' + IC.share + '</button>' +
          '<button type="button" class="ry-mic" data-mydel="' + c.id + '" title="Delete" aria-label="Delete">' + IC.trash + '</button></div>';
      });
      out += '</div>';
    }
    out += '<div class="ry-row2"><button type="button" class="ry-b2" data-o="shop">' + IC.shop + 'Workshop</button><button type="button" class="ry-b2" data-o="paste">Paste a code</button></div></section>';
    var all = 0;
    PACK.levels.forEach(function (l) { if (bestOf(l.id)) all++; });
    return sheet('Levels', out, '<span class="ry-k ry-tot">' + all + ' solved · ★ ' + starTotal() + '/' + total + '</span>');
  }
  function helpHtml() {
    var g = function (c) { return glyphHtml(c); };
    var b = '<p class="ry-p">Trains leave their tunnel on the <b>timetable</b>, one square per tick. Lay track so each one reaches a station of its own color and shape (' + g(0) + g(1) + g(2) + g(3) + g(4) + '). Every station needs at least one train.</p>' +
      '<p class="ry-p"><span class="ry-k">build</span> Drag across the yard to lay track; it bends where you turn. Tap a piece to turn it, hold a finger on it (or right-click) to erase. Gray track is locked.</p>' +
      '<p class="ry-p"><span class="ry-k">crossing</span> Draw straight over a straight. Two trains on one square at the same tick collide, and so do two trains swapping squares head-on.</p>' +
      '<p class="ry-p"><span class="ry-k">points</span> Drag a branch off your track. A train leaving through the stem goes straight, the next one round the curve, then straight… Trains coming in on a branch always leave by the stem and don’t flip them.</p>' +
      '<p class="ry-p"><span class="ry-k">sheds</span> A paint shed repaints every train that rolls through.</p>' +
      '<p class="ry-p"><span class="ry-k">signals</span> With the signal tool, tap a straight. A train on a signal waits until the track ahead, up to the next signal or station, is empty and nobody else is entering it.</p>' +
      '<p class="ry-p"><span class="ry-k">platforms</span> Some stations keep each train a few ticks (dots on the station). A train arriving meanwhile crashes into it.</p>' +
      '<p class="ry-p"><span class="ry-k">stars</span> Solve it · use no more than par pieces · meet the level’s bonus goal.</p>' +
      '<p class="ry-p"><span class="ry-k">workshop</span> The wrench opens a yard of your own with unlimited track: add tunnels, stations, sheds and rocks, run anything, then save it as a puzzle and share its code.</p>' +
      '<p class="ry-p ry-keys"><span class="ry-k">keys</span> <kbd>Space</kbd> run/pause · <kbd>.</kbd> step · <kbd>F</kbd> speed · <kbd>R</kbd> back to building · <kbd>E</kbd> erase · <kbd>G</kbd> signal · <kbd>Z</kbd>/<kbd>Y</kbd> undo/redo · <kbd>L</kbd> levels · <kbd>W</kbd> workshop · <kbd>Esc</kbd> close</p>';
    return sheet('How to play', b);
  }
  function winHtml() {
    var R = S.run, L = S.L;
    if (!R || !R.ok) return '';
    var bitsv = R.bits, n = countPieces(R.track), best = R.rec ? R.rec.best : null;
    var li = function (on, label, sub) { return '<li class="' + (on ? 'ry-on' : '') + '"><span class="ry-st">' + (on ? '★' : '☆') + '</span>' + label + (sub ? '<span class="ry-dim"> · ' + sub + '</span>' : '') + '</li>'; };
    var nextOk = S.ref && S.ref.kind === 'pack' && PACK && S.ref.idx < PACK.levels.length - 1;
    var body = '<div class="ry-wbig" aria-label="' + starCount(bitsv) + ' of 3 stars">' + starStr(bitsv) + '</div>' +
      '<ul class="ry-wl">' + li(bitsv & 1, 'Every train home', 'tick ' + R.res.t) +
      (L.par ? li(bitsv & 2, 'Par: ' + plural(L.par, 'piece'), 'you used ' + n) : '') +
      (L.bonus ? li(bitsv & 4, esc(bonusLabel(L.bonus)), L.bonus.k === 'fast' ? 'yours: tick ' + R.res.t : '') : '') + '</ul>' +
      (best && best.s !== bitsv ? '<p class="ry-p ry-dim">Your best here: ' + starStr(best.s) + '</p>' : '') +
      '<div class="ry-row2"><button type="button" class="ry-b2" data-o="edit">' + IC.edit + 'Keep building</button><button type="button" class="ry-b2" data-o="rewatch">' + IC.replay + 'Watch</button>' +
      (nextOk ? '<button type="button" class="ry-b2 ry-pri" data-o="next" autofocus>Next level' + IC.next + '</button>' : S.mode === 'shop' ? '' : '<button type="button" class="ry-b2 ry-pri" data-o="levels">Levels</button>') + '</div>';
    return sheet(S.mode === 'shop' ? 'All trains home' : 'Solved', body);
  }

  // ---------- workshop ----------
  IC.share = svg('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
  var YARD_TOOLS = [
    { id: 'rock', label: 'Rock', key: '' }, { id: 'station', label: 'Station', key: '' }, { id: 'portal', label: 'Tunnel', key: '' },
    { id: 'shed', label: 'Shed', key: '' }, { id: 'lock', label: 'Lock', key: '' }
  ];
  function isYardTool(t) { return t === 'rock' || t === 'station' || t === 'portal' || t === 'shed' || t === 'lock'; }
  function blankShop(w, h) {
    var rows = [];
    for (var y = 0; y < h; y++) { var r = ''; for (var x = 0; x < w; x++) r += '..'; rows.push(r); }
    rows[1] = '>0' + rows[1].slice(2);
    rows[h - 2] = rows[h - 2].slice(0, 2 * w - 2) + '@b';
    return { name: '', rows: rows, sched: ['b.b'], allow: 'xps' };
  }
  function shopSnap() { return srcToText(shopSrc(true)); }
  function shopSrc(withTrack) {
    var o = levelSrc(S.L, withTrack ? S.track : null);
    o.name = S.shop.name; o.allow = allowStr(S.shop.allow); o.dwell = S.shop.dwell;
    o.budget = S.shop.budget || 0; o.bonus = S.shop.bonus || '';
    delete o.par;
    return o;
  }
  function shopLoad(o) {
    var L = parseLevel(Object.assign({}, o, { allow: 'xps', budget: 0, bonus: '' }));
    if (L.err) return L.err;
    S.track = L.ref.slice(); L.ref = new Uint8Array(L.n);
    L.dwell = Math.max(0, Math.min(9, o.dwell | 0));
    S.L = L;
    S.shop.name = cleanName(o.name || '');
    S.shop.allow = parseAllow(o.allow == null ? 'xps' : o.allow);
    S.shop.dwell = L.dwell;
    S.shop.budget = o.budget > 0 ? o.budget | 0 : 0;
    S.shop.bonus = o.bonus || '';
    return '';
  }
  function shopRestore(s) { shopLoad(textToSrc(s)); buildTimetable(); layout(); }
  function saveShop() {
    if (!S || S.mode !== 'shop') return;
    sset(K_SHOP, JSON.stringify({ text: shopSnap(), id: S.shop.id || null }));
  }
  function openShop(src, id) {
    if (workT) flushWork();
    stopRun(true); showOverlay(null);
    if (S.mode !== 'shop') S.prevRef = S.ref;
    S.mode = 'shop';
    S.ref = { kind: 'shop', id: null, name: 'Workshop', label: '' };
    S.shop = { name: '', allow: { x: true, p: true, s: true }, dwell: 0, budget: 0, bonus: '', color: S.shop ? S.shop.color : 0, id: id || null, verified: null };
    var saved = !src ? readJSON(K_SHOP, null) : null;
    var o = src || (saved && saved.text ? textToSrc(saved.text) : null) || blankShop(8, 6);
    if (saved && !src) S.shop.id = saved.id || null;
    var err = shopLoad(o);
    if (err) { toast(err, 'error'); shopLoad(blankShop(8, 6)); }
    S.undo = []; S.redo = [];
    if (S.tool !== 'erase') S.tool = 'track';
    buildTimetable(); syncHud(); baseMsg(); layout(); draw();
  }
  function closeShop() {
    flushWork();
    var prev = S.prevRef;
    S.mode = 'play';
    if (prev && prev.kind === 'pack' && PACK) startLevel(refPack(prev.idx));
    else if (prev && (prev.kind === 'custom' || prev.kind === 'code')) startLevel(prev);
    else if (PACK) startLevel(refPack(firstOpen()));
  }
  function rebuildLists(L) {
    L.portals = []; L.stations = [];
    for (var k = 0; k < L.n; k++) { if (L.kind[k] === PORTAL) L.portals.push(k); else if (L.kind[k] === STATION) L.stations.push(k); }
    L._paint = null;
  }
  function freeSched(L) {
    var used = {};
    L.portals.forEach(function (k) { used[L.psch[k]] = 1; });
    for (var i = 0; i < 10; i++) if (!used[i]) return i;
    return -1;
  }
  function shopErase(k) {
    var L = S.L;
    if (L.kind[k] === EMPTY) { S.track[k] = 0; return; }
    L.kind[k] = EMPTY; L.tile[k] = 0; L.color[k] = -1; L.pdir[k] = -1; L.psch[k] = -1;
    rebuildLists(L);
  }
  // Yard tools: returns true when the tap was handled here.
  function shopTap(k) {
    var L = S.L, tool = S.tool, kd = L.kind[k], col = S.shop.color;
    if (kd === PORTAL && (tool === 'portal' || tool === 'track' || tool === 'signal')) { showOverlay('sched', k); return true; }
    if (!isYardTool(tool)) return false;
    if (tool === 'rock') {
      if (kd === EMPTY) { S.track[k] = 0; L.kind[k] = ROCK; }
      else if (kd === ROCK) L.kind[k] = HOUSE;
      else if (kd === HOUSE) L.kind[k] = TREE;
      else if (kd === TREE) L.kind[k] = EMPTY;
      else return true;
    } else if (tool === 'station') {
      if (kd === STATION) L.color[k] = (L.color[k] + 1) % 5;
      else if (kd === EMPTY || kd === ROCK || kd === HOUSE || kd === TREE) { S.track[k] = 0; L.kind[k] = STATION; L.color[k] = col; L.tile[k] = 0; }
      else return true;
    } else if (tool === 'portal') {
      if (kd !== EMPTY && kd !== ROCK && kd !== HOUSE && kd !== TREE) return true;
      var si = freeSched(L);
      if (si < 0) { toast('Ten tunnels is the most.'); return true; }
      // face the open side with the most room
      var bestD = 1, bestN = -1;
      for (var d = 0; d < 4; d++) {
        var n = nb(L, k, d), run = 0;
        while (n >= 0 && L.kind[n] === EMPTY && run < 20) { run++; n = nb(L, n, d); }
        if (run > bestN) { bestN = run; bestD = d; }
      }
      S.track[k] = 0; L.kind[k] = PORTAL; L.pdir[k] = bestD; L.psch[k] = si; L.color[k] = -1;
      while (L.sched.length <= si) L.sched.push([]);
      L.sched[si] = [{ t: 0, c: col }];
    } else if (tool === 'shed') {
      if (kd === TRACK) { L.color[k] = L.color[k] < 0 ? col : L.color[k] === col ? -1 : col; }
      else if (kd === EMPTY && S.track[k] && (S.track[k] >> 3) !== POINTS && (S.track[k] >> 3) !== SIGNAL) { L.kind[k] = TRACK; L.tile[k] = S.track[k]; L.color[k] = col; S.track[k] = 0; }
      else if (kd === EMPTY && !S.track[k]) { L.kind[k] = TRACK; L.tile[k] = autoTile(wantMask(k), { x: true, p: false }); L.color[k] = col; }
      else setMsg('Sheds go on straights, curves and crossings.', 'warn');
    } else if (tool === 'lock') {
      if (kd === TRACK) { S.track[k] = L.tile[k]; L.kind[k] = EMPTY; L.tile[k] = 0; L.color[k] = -1; }
      else if (kd === EMPTY && S.track[k]) { L.kind[k] = TRACK; L.tile[k] = S.track[k]; L.color[k] = -1; S.track[k] = 0; }
    }
    rebuildLists(L);
    return true;
  }
  function shopResize(dw, dh) {
    var L = S.L, w = Math.max(SHOP_MIN, Math.min(SHOP_MAX, L.w + dw)), h = Math.max(SHOP_MIN, Math.min(SHOP_MAX, L.h + dh));
    if (w === L.w && h === L.h) return;
    var before = snapshot();
    var o = shopSrc(true);
    o.rows = o.rows.map(function (r) { r = r.slice(0, 2 * w); while (r.length < 2 * w) r += '..'; return r; }).slice(0, h);
    while (o.rows.length < h) { var e = ''; for (var i = 0; i < w; i++) e += '..'; o.rows.push(e); }
    shopLoad(o);
    commit(before);
    buildTimetable(); layout(); draw();
    if (S.ovlKind === 'shopmenu') showOverlay('shopmenu');
  }
  function shopMenuHtml() {
    var sh = S.shop, L = S.L, v = sh.verified;
    var chk = function (key, label) { return '<label class="ry-chk"><input type="checkbox" data-allow="' + key + '"' + (sh.allow[key] ? ' checked' : '') + '>' + label + '</label>'; };
    var bonusOpts = [['', 'None'], ['nocross', 'No crossings'], ['nopoints', 'No points'], ['nosignal', 'No signals']];
    var body = '<div class="ry-form">' +
      '<label class="ry-fl"><span class="ry-k">name</span><input type="text" class="ry-in" data-f="name" maxlength="40" placeholder="Untitled yard" value="' + esc(sh.name) + '" spellcheck="false"></label>' +
      '<div class="ry-fl"><span class="ry-k">size</span><span class="ry-step"><button type="button" class="ry-sz" data-sz="w-" aria-label="Narrower">−</button><b>' + L.w + '</b><button type="button" class="ry-sz" data-sz="w+" aria-label="Wider">+</button><span class="ry-dim">×</span>' +
        '<button type="button" class="ry-sz" data-sz="h-" aria-label="Shorter">−</button><b>' + L.h + '</b><button type="button" class="ry-sz" data-sz="h+" aria-label="Taller">+</button></span></div>' +
      '<div class="ry-fl"><span class="ry-k">platform</span><span class="ry-step"><button type="button" class="ry-sz" data-sz="d-" aria-label="Shorter stop">−</button><b>' + sh.dwell + '</b><button type="button" class="ry-sz" data-sz="d+" aria-label="Longer stop">+</button><span class="ry-dim">extra ticks at stations</span></span></div>' +
      '<div class="ry-sep"><span class="ry-k">as a puzzle</span></div>' +
      '<div class="ry-fl"><span class="ry-k">pieces</span><span class="ry-chks">' + chk('x', 'Crossings') + chk('p', 'Points') + chk('s', 'Signals') + '</span></div>' +
      '<div class="ry-fl"><span class="ry-k">budget</span><span class="ry-step"><button type="button" class="ry-sz" data-sz="b-" aria-label="Less track">−</button><b>' + (sh.budget || 'auto') + '</b><button type="button" class="ry-sz" data-sz="b+" aria-label="More track">+</button><span class="ry-dim">your solution uses ' + countPieces(S.track) + '</span></span></div>' +
      '<label class="ry-fl"><span class="ry-k">bonus</span><select class="ry-in" data-f="bonus">' + bonusOpts.map(function (b) { return '<option value="' + b[0] + '"' + (sh.bonus === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; }).join('') + '</select></label>' +
      '<p class="ry-p ry-dim">Your track is the reference solution: run it, then save. Players get the yard without your track.</p>' +
      (v ? '<div class="ry-code"><span class="ry-k">share code</span><textarea class="ry-in ry-ta" readonly rows="3">' + esc(v.code) + '</textarea></div>' : '') +
      '<div class="ry-row2"><button type="button" class="ry-b2 ry-pri" data-o="verify">' + (v ? 'Saved to My levels ✓' : 'Verify & save puzzle') + '</button><button type="button" class="ry-b2" data-o="copysand">Copy yard code</button></div>' +
      '<div class="ry-row2"><button type="button" class="ry-b2" data-o="newyard">New yard</button><button type="button" class="ry-b2" data-o="paste">Paste a code</button><button type="button" class="ry-b2" data-o="leave">Leave workshop</button></div>' +
      '</div>';
    return sheet('Workshop', body);
  }
  function schedHtml(k) {
    var L = S.L;
    if (L.kind[k] !== PORTAL) return '';
    var i = L.portals.indexOf(k), sch = L.sched[L.psch[k]] || [], map = {}, len = 0;
    sch.forEach(function (s) { map[s.t] = s.c; len = Math.max(len, s.t + 1); });
    if (S.schedPad && S.schedPad.k === k) len = Math.max(len, S.schedPad.len);
    len = Math.max(len, 1);
    var slots = '';
    for (var t = 0; t < len; t++) slots += '<button type="button" class="ry-sl' + (map[t] != null ? ' ry-c' + map[t] : '') + '" data-slot="' + t + '" aria-label="Tick ' + t + ': ' + (map[t] != null ? COLOR_NAMES[map[t]] : 'no train') + '"><span>' + (map[t] != null ? GLYPH_CH[map[t]] : '·') + '</span><small>' + t + '</small></button>';
    var dirs = ['↑', '→', '↓', '←'].map(function (a, d) { return '<button type="button" class="ry-sz' + (L.pdir[k] === d ? ' ry-on' : '') + '" data-pdir="' + d + '" aria-label="Face ' + ['north', 'east', 'south', 'west'][d] + '">' + a + '</button>'; }).join('');
    var body = '<p class="ry-p">Each square is one tick. Tap one to change its train: none → ' + COLORS.map(function (c, j) { return glyphHtml(j); }).join(' ') + ' → none. <b>+</b> adds a ' + esc(COLOR_NAMES[S.shop.color].toLowerCase()) + ' train at the end.</p>' +
      '<div class="ry-slots2">' + slots + '<button type="button" class="ry-sl ry-add" data-slot="add" aria-label="Add a tick">+</button>' + (len > 1 ? '<button type="button" class="ry-sl ry-add" data-slot="del" aria-label="Remove the last tick">−</button>' : '') + '</div>' +
      '<div class="ry-fl"><span class="ry-k">facing</span><span class="ry-step">' + dirs + '</span></div>' +
      '<div class="ry-row2"><button type="button" class="ry-b2" data-o="delportal">' + IC.trash + 'Remove tunnel</button><button type="button" class="ry-b2 ry-pri" data-o="close">Done</button></div>';
    return sheet('Tunnel ' + portalLabel(i), body);
  }
  function codeHtml(code) {
    var body = code ? '<p class="ry-p">Anyone with Rail Yard can open this code.</p><textarea class="ry-in ry-ta" readonly rows="4">' + esc(code) + '</textarea><div class="ry-row2"><button type="button" class="ry-b2 ry-pri" data-o="copycode">Copy</button></div>'
      : '<p class="ry-p">Paste a Rail Yard code (it starts with <b>RY-</b>). Puzzles open to play; yards open in the workshop.</p><textarea class="ry-in ry-ta" rows="4" placeholder="RY-…" spellcheck="false"></textarea><p class="ry-p ry-err" aria-live="polite"></p><div class="ry-row2"><button type="button" class="ry-b2 ry-pri" data-o="import">Open</button></div>';
    return sheet(code ? 'Share code' : 'Paste a code', body);
  }
  function stripRef(o) {
    var c = Object.assign({}, o);
    c.rows = (o.rows || []).map(function (r) { return String(r).replace(/\s+/g, '').replace(/(..)/g, function (m) { return m.charAt(1) === '*' ? '..' : m; }); });
    return c;
  }
  function copyText(txt, ta) {
    var done = function () { toast('Code copied.', 'success'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(ta); });
    else fallbackCopy(ta);
  }
  function fallbackCopy(ta) {
    if (!ta) return;
    try { ta.focus(); ta.select(); document.execCommand('copy'); toast('Code copied.', 'success'); } catch (e) { toast('Select the code and copy it.'); }
  }
  function verifyShop() {
    var L = S.L, problem = checkLevel(L);
    if (problem) { toast(problem, 'error'); return; }
    var n = countPieces(S.track);
    if (!n) { toast('Lay your solution first: players have to be able to solve it.', 'error'); return; }
    var sim = simulate(L, S.track, { frames: false });
    if (!sim.ok) { toast('Your track doesn’t solve it yet. Run it to see why.', 'error'); return; }
    var o = shopSrc(true);
    o.budget = S.shop.budget ? Math.max(S.shop.budget, n) : n + 2;
    o.par = n;
    if (o.bonus) {
      var Lb = parseLevel(o);
      if (!bonusMet(Lb, S.track, sim.res)) { o.bonus = ''; toast('Your solution doesn’t meet the bonus, so the puzzle has none.'); }
    }
    o.name = o.name || 'Untitled yard';
    // My levels keep your solution (so the workshop can reopen it); the share code doesn’t.
    var code = srcToText(o), id = S.shop.id && customById(S.shop.id) ? S.shop.id : 'y' + Date.now().toString(36);
    var c = customById(id);
    if (!c && data.custom.length >= MAX_CUSTOM) { toast('My levels is full (' + MAX_CUSTOM + '). Delete one first.', 'error'); return; }
    if (c) { c.code = code; c.u = nowS(); } else data.custom.push({ id: id, code: code, u: nowS() });
    S.shop.id = id;
    persist();
    S.shop.verified = { code: encodeCode(stripRef(o)) };
    saveShop();
    toast('Saved to My levels.', 'success');
    showOverlay('shopmenu');
  }
  function importCode(txt) {
    var o = decodeCode(txt);
    if (o.err) return o.err;
    if (o.budget > 0) {
      // puzzles join My levels, so stars are kept
      var text = srcToText(o), c = null;
      data.custom.forEach(function (x) { if (x.code === text || srcToText(stripRef(textToSrc(x.code))) === text) c = x; });
      var known = !!c;
      if (!c && data.custom.length >= MAX_CUSTOM) return 'My levels is full (' + MAX_CUSTOM + '). Delete one first.';
      if (!c) { c = { id: 'y' + Date.now().toString(36), code: text, u: nowS() }; data.custom.push(c); persist(); }
      showOverlay(null);
      if (S.mode === 'shop') { flushWork(); S.mode = 'play'; }
      playCustom(c);
      if (!known) toast('Added to My levels.', 'success');
    } else openShop(o, null);
    return '';
  }

  // ---------- overlay clicks ----------
  function onOverlayClick(e) {
    var t = e.target;
    if (t === S.ovl && S.ovlKind !== 'win') { showOverlay(null); return; }
    var b = t.closest ? t.closest('button') : null;
    if (!b) return;
    var o = b.getAttribute('data-o');
    if (b.hasAttribute('data-lv')) { if (b.getAttribute('aria-disabled') === 'true') { toast('Solve a few more levels to open this one.'); return; } goLevel(+b.getAttribute('data-lv')); return; }
    if (b.hasAttribute('data-my')) { var c = customById(b.getAttribute('data-my')); if (c) { if (S.mode === 'shop') { flushWork(); S.mode = 'play'; } playCustom(c); } return; }
    if (b.hasAttribute('data-myedit')) { var c2 = customById(b.getAttribute('data-myedit')); if (c2) openShop(textToSrc(c2.code), c2.id); return; }
    if (b.hasAttribute('data-myshare')) { var c3 = customById(b.getAttribute('data-myshare')); if (c3) showOverlay('code', encodeCode(stripRef(textToSrc(c3.code)))); return; }
    if (b.hasAttribute('data-mydel')) {
      var id = b.getAttribute('data-mydel');
      if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.classList.add('ry-sure'); b.title = 'Tap again to delete'; return; }
      data.custom = data.custom.filter(function (x) { return x.id !== id; });
      data.gone[id] = nowS();
      persist(); showOverlay('levels'); return;
    }
    if (b.hasAttribute('data-slot')) { schedSlot(b.getAttribute('data-slot')); return; }
    if (b.hasAttribute('data-pdir')) { var before = snapshot(); S.L.pdir[S.ovlArg] = +b.getAttribute('data-pdir'); commit(before); showOverlay('sched', S.ovlArg); return; }
    if (b.hasAttribute('data-sz')) { shopSize(b.getAttribute('data-sz')); return; }
    if (o === 'close') { var was = S.ovlKind; showOverlay(null); if (was === 'win') backToBuild(); return; }
    if (o === 'next') { if (S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1); return; }
    if (o === 'levels') { openLevels(); return; }
    if (o === 'edit') { showOverlay(null); backToBuild(); return; }
    if (o === 'rewatch') { showOverlay(null); var R = S.run; if (R) { R.p = 0; R.heard = 0; R.ended = true; R.playing = true; R.lastTs = 0; syncRunBar(); loop(); } return; }
    if (o === 'shop') { openShop(null, null); return; }
    if (o === 'paste') { showOverlay('code', null); return; }
    if (o === 'import') { var ta = S.ovl.querySelector('textarea'), err = importCode(ta ? ta.value : ''); if (err) S.ovl.querySelector('.ry-err').textContent = err; return; }
    if (o === 'copycode') { var ta2 = S.ovl.querySelector('textarea'); copyText(ta2.value, ta2); return; }
    if (o === 'verify') { verifyShop(); return; }
    if (o === 'copysand') { var code = encodeCode(shopSrc(true)); showOverlay('code', code); return; }
    if (o === 'newyard') { var bf = snapshot(); shopLoad(blankShop(8, 6)); S.shop.id = null; S.shop.verified = null; commit(bf); buildTimetable(); layout(); draw(); showOverlay(null); setMsg('A fresh yard. <b>Undo</b> brings the old one back.', 'tip'); return; }
    if (o === 'leave') { showOverlay(null); closeShop(); return; }
    if (o === 'delportal') { var bf2 = snapshot(); shopErase(S.ovlArg); commit(bf2); showOverlay(null); return; }
  }
  function onOverlayInput(e) {
    var t = e.target;
    if (!S || S.mode !== 'shop') return;
    var f = t.getAttribute('data-f');
    if (f === 'name') { S.shop.name = cleanName(t.value, 40); S.shop.verified = null; saveWorkSoon(); syncHud(); }
    else if (f === 'bonus') { S.shop.bonus = t.value; S.shop.verified = null; saveWorkSoon(); }
    else if (t.hasAttribute('data-allow')) { S.shop.allow[t.getAttribute('data-allow')] = t.checked; S.shop.verified = null; saveWorkSoon(); }
  }
  function shopSize(a) {
    var sh = S.shop;
    if (a === 'w-') shopResize(-1, 0); else if (a === 'w+') shopResize(1, 0);
    else if (a === 'h-') shopResize(0, -1); else if (a === 'h+') shopResize(0, 1);
    else {
      if (a === 'd-') sh.dwell = Math.max(0, sh.dwell - 1);
      else if (a === 'd+') sh.dwell = Math.min(9, sh.dwell + 1);
      else if (a === 'b-') sh.budget = sh.budget <= 1 ? 0 : sh.budget - 1;
      else if (a === 'b+') sh.budget = Math.min(99, Math.max(sh.budget, countPieces(S.track) - 1) + 1);
      S.L.dwell = sh.dwell; sh.verified = null;
      saveWorkSoon(); buildTimetable(); draw();
      showOverlay('shopmenu');
    }
  }
  function schedSlot(a) {
    var k = S.ovlArg, L = S.L, si = L.psch[k], sch = L.sched[si] || [], map = {}, len = 0, before = snapshot();
    sch.forEach(function (s) { map[s.t] = s.c; len = Math.max(len, s.t + 1); });
    if (S.schedPad && S.schedPad.k === k) len = Math.max(len, S.schedPad.len);
    len = Math.max(len, 1);
    if (a === 'add') { if (len >= MAX_SCHED) return; map[len] = S.shop.color; len++; }
    else if (a === 'del') { len = Math.max(1, len - 1); delete map[len]; }
    else { var t = +a, c = map[t]; if (c == null) map[t] = 0; else if (c >= 4) delete map[t]; else map[t] = c + 1; }
    var out = [];
    for (var t2 = 0; t2 < len; t2++) if (map[t2] != null) out.push({ t: t2, c: map[t2] });
    L.sched[si] = out;
    // empty ticks at the end stay on screen while the sheet is open
    S.schedPad = { k: k, len: len };
    commit(before);
    showOverlay('sched', k);
  }

  // ---------- keyboard ----------
  function backToBuild() {
    if (!S) return;
    showOverlay(null);
    stopRun();
  }
  function openLevels() {
    if (S.ovlKind === 'levels') { showOverlay(null); return; }
    showOverlay('levels');
    if (!PACK) ensurePack().then(function () { if (S && S.ovlKind === 'levels') showOverlay('levels'); }, function () { toast('Couldn’t load the levels.', 'error'); });
  }
  function onKey(e) {
    if (!S) return;
    if (isMin()) return;
    var p = S.panel;
    if (!p.isConnected) return;
    var tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
    if (typing && !p.contains(tg)) return;
    var k = e.key;
    if (k === 'Escape') {
      if (typing) { try { tg.blur(); } catch (er) {} }
      e.preventDefault(); e.stopPropagation();
      if (S.ovlKind) { var was = S.ovlKind; showOverlay(null); if (was === 'win') backToBuild(); return; }
      if (S.run) { backToBuild(); return; }
      if (S.ptr) { S.ptr = null; return; }
      if (S.tool !== 'track') { S.tool = 'track'; syncHud(); baseMsg(); return; }
      if (S.mode === 'shop') { closeShop(); return; }
      closePanel();
      return;
    }
    if (typing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if ((k === 'z' || k === 'Z') && !S.ovlKind) { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) doRedo(); else doUndo(); }
      else if ((k === 'y' || k === 'Y') && !S.ovlKind) { e.preventDefault(); e.stopPropagation(); doRedo(); }
      return;
    }
    var lk = k.length === 1 ? k.toLowerCase() : k, handled = true;
    if (S.ovlKind) {
      if (S.ovlKind === 'win' && (k === 'Enter' || lk === 'n')) { var nb2 = S.ovl.querySelector('[data-o="next"]'); if (nb2) nb2.click(); else handled = false; }
      else if (lk === 'l') openLevels();
      else if (lk === '?' && S.ovlKind === 'help') showOverlay(null);
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    S.snd.ensure();
    switch (lk) {
      case ' ': case 'Enter': togglePlay(); break;
      case '.': case 's': stepRun(); break;
      case 'f': setSpeed(); break;
      case 'r': case 'Backspace': if (S.run) backToBuild(); else handled = false; break;
      case 'z': doUndo(); break;
      case 'y': doRedo(); break;
      case 'e': if (!S.run) { S.tool = S.tool === 'erase' ? 'track' : 'erase'; syncHud(); } break;
      case 't': if (!S.run) { S.tool = 'track'; syncHud(); } break;
      case 'g': if (!S.run && (S.mode === 'shop' || S.L.allow.s)) { S.tool = S.tool === 'signal' ? 'track' : 'signal'; syncHud(); } break;
      case 'l': openLevels(); break;
      case 'w': if (S.mode === 'shop') closeShop(); else openShop(null, null); break;
      case 'n': if (S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1); break;
      case 'p': if (S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx - 1); break;
      case 'm': toggleSound(); break;
      case '?': case 'h': showOverlay('help'); break;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  function toggleSound() {
    S.snd.on = !S.snd.on;
    savePrefs();
    S.snd.ensure();
    S.snd.tone(880, 0.06, 'sine', 0.03);
    syncSound();
  }
  function syncSound() {
    var b = S.hdr.snd;
    b.innerHTML = S.snd.on ? IC.sndOn : IC.sndOff;
    b.title = S.snd.on ? 'Sound on (M)' : 'Sound off (M)';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', S.snd.on ? 'true' : 'false');
  }
  function firstOpen() {
    if (!PACK) return 0;
    for (var i = 0; i < PACK.levels.length; i++) if (!bestOf(PACK.levels[i].id) && unlocked(i)) return i;
    return 0;
  }

  // ---------- open / close ----------
  function teardown() {
    if (!S) return;
    var s = S;
    try { flushWork(); } catch (e) {}
    S = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (rafPending) { cancelAnimationFrame(rafPending); rafPending = 0; }
    clearTimeout(s.resizeT); clearTimeout(workT);
    document.removeEventListener('keydown', s.onKey, true);
    document.removeEventListener('visibilitychange', s.onVis);
    window.removeEventListener('resize', s.onResize);
    window.removeEventListener('pagehide', s.onHide);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.themeObs) s.themeObs.disconnect();
    if (s.ro) s.ro.disconnect();
    s.snd.close();
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel(); return;
    }
    var tb = function (act, icon, label, cls, title) { return '<button type="button" class="ry-tb' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" title="' + (title || label) + '" aria-label="' + label + '">' + icon + '<span>' + label + '</span></button>'; };
    var body = '<div class="ry">' +
      '<div class="ry-hud"><span class="ry-lv"></span><span class="ry-cnt"></span></div>' +
      '<div class="ry-msg"></div>' +
      '<div class="ry-shop" role="toolbar" aria-label="Yard pieces">' +
        YARD_TOOLS.map(function (t) { return '<button type="button" class="ry-yt" data-st="' + t.id + '">' + t.label + '</button>'; }).join('') +
        '<button type="button" class="ry-yt ry-swatch" data-st="color" aria-label="Color"></button></div>' +
      '<div class="ry-stage"><canvas class="ry-cv" aria-label="Rail yard board"></canvas></div>' +
      '<div class="ry-tt"></div>' +
      '<div class="ry-bar ry-build" role="toolbar" aria-label="Build">' +
        tb('track', IC.track, 'Track', 'ry-tool', 'Lay track (T)') + tb('signal', IC.signal, 'Signal', 'ry-tool', 'Signals (G)') + tb('erase', IC.erase, 'Erase', 'ry-tool', 'Erase (E)') +
        '<span class="ry-div"></span>' + tb('undo', IC.undo, 'Undo', 'ry-ic', 'Undo (Z)') + tb('redo', IC.redo, 'Redo', 'ry-ic', 'Redo (Y)') + tb('clear', IC.trash, 'Clear', 'ry-ic', 'Clear all your track') + tb('menu', IC.menu, 'Workshop menu', 'ry-ic') +
        '<span class="ry-tick">t 0</span><input type="range" class="ry-scrub" min="0" max="1" step="0.01" value="0" aria-label="Tick"></div>' +
      '<div class="ry-bar ry-runbar" role="toolbar" aria-label="Run">' +
        tb('reset', IC.edit, 'Build', 'ry-tool2', 'Back to building (R)') + tb('prev', IC.back, 'Previous level', 'ry-ic', 'Previous level (P)') + tb('next', IC.next, 'Next level', 'ry-ic', 'Next level (N)') +
        '<span class="ry-sp"></span>' + tb('step', IC.step, 'Step', 'ry-ic', 'One tick (.)') + '<button type="button" class="ry-tb ry-ic ry-speed" data-act="speed" title="Speed (F)" aria-label="Speed">1×</button>' +
        '<button type="button" class="ry-tb ry-go" data-act="run"></button></div>' +
      '<div class="ry-ovl" style="display:none"></div>' +
      '<div class="ry-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '🚂 Rail Yard', body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    var hb = document.createElement('span');
    hb.className = 'ry-hbtns';
    hb.innerHTML = '<button type="button" class="ry-hb" data-act="levels" title="Levels (L)" aria-label="Levels">' + IC.grid + '</button>' +
      '<button type="button" class="ry-hb" data-act="shop" title="Workshop (W)" aria-label="Workshop">' + IC.shop + '</button>' +
      '<button type="button" class="ry-hb" data-act="help" title="How to play (?)" aria-label="How to play">' + IC.help + '</button>' +
      '<button type="button" class="ry-hb" data-act="sound"></button>';
    var head = p.querySelector('.cade-panel-head');
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = p.querySelector('.ry'), prefs = readJSON(K_PREF, {}) || {};
    S = {
      panel: p, root: root, stage: p.querySelector('.ry-stage'), cv: p.querySelector('.ry-cv'), ovl: p.querySelector('.ry-ovl'), live: p.querySelector('.ry-live'),
      hudLv: p.querySelector('.ry-lv'), hudCnt: p.querySelector('.ry-cnt'), msgEl: p.querySelector('.ry-msg'), ttEl: p.querySelector('.ry-tt'),
      shopEl: p.querySelector('.ry-shop'), scrub: p.querySelector('.ry-scrub'), tickEl: p.querySelector('.ry-tick'),
      btn: {}, hdr: { levels: hb.querySelector('[data-act="levels"]'), help: hb.querySelector('[data-act="help"]'), shop: hb.querySelector('[data-act="shop"]'), snd: hb.querySelector('[data-act="sound"]') },
      snd: new Snd(prefs.snd === 1), speed: SPEEDS.indexOf(prefs.speed) >= 0 ? prefs.speed : 1,
      mode: 'play', ref: null, L: null, track: null, undo: [], redo: [], tool: 'track', hover: -1, ptr: null, run: null, ovlKind: null,
      raf: 0, sw: 300, sh: 300, cs: 30, ox: 0, oy: 0, dpr: 1, shop: null, ttTick: -2
    };
    ['track', 'signal', 'erase', 'undo', 'redo', 'clear', 'menu', 'prev', 'next', 'reset', 'step', 'speed', 'run'].forEach(function (a) { S.btn[a] = p.querySelector('[data-act="' + a + '"]'); });
    S.ctx = S.cv.getContext('2d');
    p._onClose = teardown;
    loadData();
    readTheme();
    syncSound();

    S.onKey = onKey;
    document.addEventListener('keydown', S.onKey, true);
    p.addEventListener('cade-panel-minimize', function () {
      if (!S || S.panel !== p) return;
      flushWork();
      if (S.run) S.run.playing = false;
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    });
    p.addEventListener('cade-panel-restore', function () { if (S && S.panel === p) { refit(); syncRunBar(); } });
    S.onResize = function () { if (!S) return; clearTimeout(S.resizeT); S.resizeT = setTimeout(refit, 120); };
    S.onVis = function () { if (!S) return; if (document.hidden) { flushWork(); if (S.run && S.run.playing) { S.run.playing = false; syncRunBar(); } } else if (needsAnim()) loop(); };
    S.onHide = function () { flushWork(); };
    window.addEventListener('resize', S.onResize);
    window.addEventListener('pagehide', S.onHide);
    document.addEventListener('visibilitychange', S.onVis);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);
    try {
      S.themeObs = new MutationObserver(function () { if (S) { readTheme(); draw(); } });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}

    S.cv.addEventListener('pointerdown', onDown);
    S.cv.addEventListener('pointermove', onMove);
    S.cv.addEventListener('pointerup', onUp);
    S.cv.addEventListener('pointercancel', onUp);
    S.cv.addEventListener('pointerleave', function () { if (S && !S.ptr && S.hover >= 0) { S.hover = -1; requestDraw(); } });
    S.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    S.ovl.addEventListener('click', onOverlayClick);
    S.ovl.addEventListener('input', onOverlayInput);
    S.ovl.addEventListener('change', onOverlayInput);
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var a = b.getAttribute('data-act');
      if (a === 'levels') openLevels();
      else if (a === 'help') showOverlay(S.ovlKind === 'help' ? null : 'help');
      else if (a === 'shop') { if (S.mode === 'shop') closeShop(); else openShop(null, null); }
      else if (a === 'sound') toggleSound();
    });
    S.shopEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || S.run) return;
      var t = b.getAttribute('data-st');
      if (t === 'color') { S.shop.color = (S.shop.color + 1) % 5; syncHud(); return; }
      S.tool = S.tool === t ? 'track' : t;
      syncHud();
      var tips = { rock: 'Tap the yard: rock → house → tree → open ground.', station: 'Tap to add a station in the color on the right; tap one to change its color.', portal: 'Tap to add a tunnel; tap a tunnel to set its timetable and direction.', shed: 'Tap track to make it a paint shed in the chosen color.', lock: 'Tap track to lock it (players can’t change it) or unlock it.' };
      if (tips[S.tool]) setMsg(tips[S.tool], 'tip'); else baseMsg();
    });
    S.ttEl.addEventListener('click', function (e) {
      if (!S || S.mode !== 'shop' || S.run) return;
      var r = e.target.closest ? e.target.closest('.ry-ttrow') : null;
      if (r) showOverlay('sched', S.L.portals[+r.getAttribute('data-pi')]);
    });
    root.querySelector('.ry-build').addEventListener('click', onBarClick);
    root.querySelector('.ry-runbar').addEventListener('click', onBarClick);
    S.scrub.addEventListener('input', function () {
      if (!S || !S.run) return;
      var R = S.run;
      R.playing = false;
      R.p = Math.max(0, Math.min(R.frames.length - 1, +S.scrub.value));
      R.heard = Math.floor(R.p);
      if (R.p >= R.frames.length - 1 && !R.ended) onRunEnd();
      syncRunBar(); draw();
    });
    p.classList.toggle('ry-coarse', !!(window.matchMedia && matchMedia('(pointer: coarse)').matches));
    if (window.ResizeObserver) { try { S.ro = new ResizeObserver(function () { if (S) S.onResize(); }); S.ro.observe(document.documentElement); } catch (e) {} }

    // a placeholder board while the levels load
    S.L = parseLevel({ rows: ['........', '........', '........', '........', '........', '........'] });
    S.track = new Uint8Array(S.L.n);
    S.ref = { kind: 'none', name: 'Loading…', label: '' };
    syncHud(); setMsg('Loading levels…', ''); layout(); draw();
    ensurePack().then(function () {
      if (!S) return;
      var cur = sget(K_CUR), i = packIndex(cur);
      if (i < 0 || !unlocked(i)) i = firstOpen();
      startLevel(refPack(i));
      if (!countPieces(S.track) && !data.best[PACK.levels[0].id] && i === 0) S.live.textContent = 'Rail Yard. Drag to lay track from the tunnel to the station, then press Run.';
    }, function () {
      if (!S) return;
      setMsg('Couldn’t load the levels. The <b>workshop</b> still works offline.', 'warn');
    });
  }
  function onBarClick(e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || !S || b.disabled) return;
    S.snd.ensure();
    var a = b.getAttribute('data-act');
    if (a === 'track' || a === 'signal' || a === 'erase') { if (!S.run) { S.tool = S.tool === a && a !== 'track' ? 'track' : a; syncHud(); if (a === 'signal') setMsg('Tap a straight to put a signal on it, or drag to lay signal track.', 'tip'); else if (a === 'erase') setMsg('Tap or drag over track to erase it.', 'tip'); else baseMsg(); } }
    else if (a === 'undo') doUndo();
    else if (a === 'redo') doRedo();
    else if (a === 'clear') clearTrack();
    else if (a === 'menu') showOverlay(S.ovlKind === 'shopmenu' ? null : 'shopmenu');
    else if (a === 'prev' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx - 1);
    else if (a === 'next' && S.ref && S.ref.kind === 'pack') goLevel(S.ref.idx + 1);
    else if (a === 'run') togglePlay();
    else if (a === 'step') stepRun();
    else if (a === 'speed') setSpeed();
    else if (a === 'reset') backToBuild();
    if (e.detail > 0) { try { b.blur(); } catch (er) {} }
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Lay track so every train reaches its station: points, paint sheds, signals, 49 levels and a workshop',
    icon: '🚂',
    tags: 'game,puzzle,train,railway,track,logic,levels,sandbox,editor',
    open: open
  });
})();
