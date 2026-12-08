/* Rail Yard — a track-laying puzzle for Cade.txt.
 * Trains roll out of tunnels on a timetable; lay track so each one reaches the
 * station of its color. Press Run and a deterministic tick simulation moves
 * every train one cell per tick. Two trains in one cell (a crossing too), two
 * trains swapping cells head-on, a train running off the end of the track or
 * into the wrong station: the run fails and the replay shows where.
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
 * 50 original levels in five chapters (railyard-levels.js, loaded on demand),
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
  var MAX_W = 14, MAX_H = 14, MAX_SCHED = 40;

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
    var s = '', last = -1;
    list.forEach(function (x) { while (s.length < x.t) s += '.'; s += COLORS[x.c]; last = x.t; });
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
      if (W.hist && L.kind[tr.k] === EMPTY) W.hist[tr.k] = { v: tr.a * 4 + x, n: W.hist[tr.k] };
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
  // Replays the passages through a cell on a points tile: the state it would
  // be in now, or -1 if those trains couldn't have gone that way.
  function replayPts(P, h) {
    var seq = [], st = 0;
    for (; h; h = h.n) seq.push(h.v);
    for (var i = seq.length - 1; i >= 0; i--) {
      var a = seq[i] >> 2, x = seq[i] & 3;
      if (exitOf(P, a, st) !== x) return -1;
      if (isFacing(P, a)) st ^= 1;
    }
    return st;
  }
  // The choices when a train rolls onto it: keep it, or an upgrade that sends
  // this train somewhere else (one that wouldn't is decided later, if ever).
  function upgrades(W, k, e) {
    var t = W.tiles[k], m = tileMask(t), al = W.L.allow, out = [];
    var keep = (m >> e) & 1 ? exitOf(t, e, W.pts[k]) : -1;
    if (keep >= 0) out.push([t, W.pts[k]]);
    if ((t >> 3) === STRAIGHT && al.x && keep < 0) out.push([T(CROSS, 0), 0]);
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
          for (var u = 0; u < ups.length; u++) {
            if (++nodes > limit) { aborted = true; return false; }
            var Wu = cloneWorld(W);
            Wu.tiles[r.need] = ups[u][0]; Wu.pts[r.need] = ups[u][1]; Wu.dec[r.need] = W.t + 1;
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
            W2.tiles[r.need] = cs[i];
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
          if (opts.accept && !opts.accept(W)) return false;
          found = W; return true;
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
      for (var i = 0; i < d.custom.length && out.custom.length < 100; i++) {
        var c = d.custom[i];
        if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[\w-]{1,40}$/.test(c.id) || ids[c.id]) continue;
        if (typeof c.code !== 'string' || c.code.length > 3000 || c.code.indexOf('RY1') !== 0) continue;
        ids[c.id] = 1;
        out.custom.push({ id: c.id, code: c.code, u: num(c.u, 0, 1e11) || 0 });
      }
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
    RUN: RUN, HOLD: HOLD, DWELL: DWELL, MAX_W: MAX_W, MAX_H: MAX_H, MAX_SCHED: MAX_SCHED,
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
  //@@UI@@
})();
