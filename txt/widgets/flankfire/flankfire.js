/* Flank & Fire — a two-player WWII-style wargame for Cade.txt.
 * 8x8 board, 18 pieces a side: an HQ, 8 infantry, 3 armored infantry, 1
 * airborne infantry, 3 artillery, 1 armored artillery and 1 heavy artillery.
 * Five start on the board (HQ in the corner, an artillery beside it, three
 * infantry in front); the rest wait in reserve and come in on your back row.
 * A turn: captures resolve first (your artillery destroys every enemy still in
 * its fire, and your free infantry finish any capture still set up), then up
 * to three actions: move a piece, bring one in from reserve, or turn an
 * artillery. Each piece acts once a turn. Every piece steps one square any
 * way; armored pieces go up to two in a straight line; airborne on its own
 * back row can drop onto any empty square. Nothing moves into enemy fire.
 * Artillery fires 2 squares (heavy 3) the way it faces, through pieces.
 * Infantry (orthogonally) next to an enemy infantry are engaged: a standoff.
 * A second infantry arriving next to an engaged enemy captures it; one free
 * infantry captures an artillery from any side but its front. An infantry next
 * to an enemy infantry can't move to another square next to one (zone of
 * control). Capture the enemy HQ — two free infantry beside it, or fire it
 * can't escape — to win.
 * Play vs the computer (four levels: a beam search over whole turns with a
 * look at the reply, run in a Web Worker built from this very file) or two
 * players on one device with a hand-off screen between turns. Fire and
 * engagement overlays, danger markers, undo, hints, a turn log you can step
 * through, autosave / resume and records. Saves live in Cade.store under
 * cade-flankfire-*. Offline module, no assets. */
(function () {
  'use strict';

  // ================= engine (pure: no DOM — unit-checked in node) =================
  // Squares 0..63, row 0 at the top (Red's back row), row 7 at the bottom
  // (Blue's back row). Blue moves first. A piece is a signed small int:
  // Blue > 0, Red < 0; |v| & 7 is the type, |v| >> 3 the facing (artillery).
  var BLUE = 1, RED = -1, WIN = 1000000, QUIET = 60;
  var HQ = 1, INF = 2, ARM = 3, AIR = 4, ART = 5, AART = 6, HART = 7;
  var TYPES = [null,
    { id: HQ, key: 'hq', name: 'HQ', short: 'HQ', mob: 1, range: 0 },
    { id: INF, key: 'inf', name: 'Infantry', short: 'Infantry', mob: 1, range: 0 },
    { id: ARM, key: 'arm', name: 'Armored Infantry', short: 'Armored', mob: 2, range: 0 },
    { id: AIR, key: 'air', name: 'Airborne Infantry', short: 'Airborne', mob: 1, range: 0 },
    { id: ART, key: 'art', name: 'Artillery', short: 'Artillery', mob: 1, range: 2 },
    { id: AART, key: 'aart', name: 'Armored Artillery', short: 'Arm. Artillery', mob: 2, range: 2 },
    { id: HART, key: 'hart', name: 'Heavy Artillery', short: 'Heavy Artillery', mob: 1, range: 3 }
  ];
  var RESERVE0 = [0, 0, 5, 3, 1, 2, 1, 1];
  // directions: N NE E SE S SW W NW (N = up the board, toward Red)
  var DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1];
  var ARROW = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  var FILES = 'abcdefgh';
  var STEP = [], ORTH = [], NB8 = [], FIRE = [];
  (function () {
    for (var sq = 0; sq < 64; sq++) {
      var r = sq >> 3, c = sq & 7;
      ORTH[sq] = []; NB8[sq] = [];
      for (var d = 0; d < 8; d++) {
        var rr = r + DR[d], cc = c + DC[d], n = (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) ? rr * 8 + cc : -1;
        STEP[sq * 8 + d] = n;
        if (n >= 0) { NB8[sq].push(n); if (!(d & 1)) ORTH[sq].push(n); }
        var ray = [];
        for (var k = 1; k <= 3; k++) {
          var r2 = r + DR[d] * k, c2 = c + DC[d] * k;
          if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) break;
          ray.push(r2 * 8 + c2);
        }
        FIRE[sq * 8 + d] = ray;
      }
    }
  })();

  function pt(v) { return (v < 0 ? -v : v) & 7; }
  function pdir(v) { return (v < 0 ? -v : v) >> 3; }
  function mk(side, t, d) { return side * (t | ((d || 0) << 3)); }
  function isInf(t) { return t === INF || t === ARM || t === AIR; }
  function isArt(t) { return t >= ART; }
  function backRow(side) { return side === BLUE ? 7 : 0; }
  function fwd(side) { return side === BLUE ? 0 : 4; }
  function ri(side, t) { return (side === BLUE ? 0 : 8) + t; }
  function sqName(sq) { return FILES[sq & 7] + (8 - (sq >> 3)); }
  function cheb(a, b) { return Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7))); }
  // the squares an artillery piece at sq fires on
  function fireOf(sq, v) {
    var f = FIRE[sq * 8 + pdir(v)], r = TYPES[pt(v)].range;
    return f.length > r ? f.slice(0, r) : f.slice();
  }

  // ---- positions ----
  // { b: Int8Array(64), res: Int8Array(16) (Blue 0..7, Red 8..15 by type), side,
  //   acts: actions taken this turn, used: squares of the pieces that acted, result }
  function initPos() {
    var b = new Int8Array(64), res = new Int8Array(16);
    function put(r, c, side, t, d) { b[r * 8 + c] = mk(side, t, d); }
    put(7, 7, BLUE, HQ); put(7, 6, BLUE, ART, 0); put(6, 5, BLUE, INF); put(6, 6, BLUE, INF); put(6, 7, BLUE, INF);
    put(0, 0, RED, HQ); put(0, 1, RED, ART, 4); put(1, 0, RED, INF); put(1, 1, RED, INF); put(1, 2, RED, INF);
    for (var t = INF; t <= HART; t++) { res[ri(BLUE, t)] = RESERVE0[t]; res[ri(RED, t)] = RESERVE0[t]; }
    return { b: b, res: res, side: BLUE, acts: 0, used: [], result: null, cap: 0 };
  }
  function posKey(pos) {
    var s = '', i;
    for (i = 0; i < 64; i++) s += String.fromCharCode(72 + pos.b[i]);
    for (i = 0; i < 16; i++) s += String.fromCharCode(72 + pos.res[i]);
    return s + (pos.side > 0 ? 'b' : 'r');
  }

  // Squares under fire from `side`'s artillery.
  function bombMask(b, side, out) {
    out = out || new Uint8Array(64);
    out.fill(0);
    for (var sq = 0; sq < 64; sq++) {
      var v = b[sq];
      if (v * side <= 0) continue;
      var t = pt(v);
      if (t < ART) continue;
      var f = FIRE[sq * 8 + pdir(v)], r = TYPES[t].range;
      for (var k = 0; k < f.length && k < r; k++) out[f[k]] = 1;
    }
    return out;
  }
  // Squares orthogonally next to an infantry of the other side (zone of control for `side`).
  function zocMask(b, side, out) {
    out = out || new Uint8Array(64);
    out.fill(0);
    for (var sq = 0; sq < 64; sq++) {
      var v = b[sq];
      if (v * side < 0 && isInf(pt(v))) { var o = ORTH[sq]; for (var k = 0; k < o.length; k++) out[o[k]] = 1; }
    }
    return out;
  }

  // ---- engagements: a maximum matching between orthogonally adjacent infantry ----
  // MATE[sq] is the square of the enemy infantry the piece on sq is engaged with,
  // or -1. `side`'s infantry are matched in square order, `last` (if any) last:
  // the piece just moved engages someone only if the rest can't do without it.
  var MATE = new Int8Array(64), VIS = new Int32Array(64), STAMP = 1, LBUF = new Int8Array(64);
  function aug(b, u, side) {
    var o = ORTH[u];
    for (var k = 0; k < o.length; k++) {
      var n = o[k], v = b[n];
      if (v * side < 0 && isInf(pt(v)) && VIS[n] !== STAMP) {
        VIS[n] = STAMP;
        if (MATE[n] < 0 || aug(b, MATE[n], side)) { MATE[n] = u; MATE[u] = n; return true; }
      }
    }
    return false;
  }
  function match(b, side, last) {
    MATE.fill(-1);
    if (STAMP > 1e9) { VIS.fill(0); STAMP = 1; }
    var L = 0, sq, v;
    for (sq = 0; sq < 64; sq++) { v = b[sq]; if (sq !== last && v * side > 0 && isInf(pt(v))) LBUF[L++] = sq; }
    if (last >= 0) LBUF[L++] = last;
    for (var i = 0; i < L; i++) { STAMP++; aug(b, LBUF[i], side); }
    return MATE;
  }
  // Engaged pairs [blueSq, redSq] (for drawing).
  function engagements(b) {
    match(b, BLUE, -1);
    var out = [];
    for (var sq = 0; sq < 64; sq++) if (b[sq] > 0 && MATE[sq] >= 0) out.push([sq, MATE[sq]]);
    return out;
  }

  // What a FREE (unengaged) infantry of `side` on sq can capture, with MATE
  // already computed for this board: any adjacent enemy infantry (it is engaged
  // with one of ours, or we would have engaged it), an adjacent artillery unless
  // sq is the square it faces, and the HQ when two free infantry stand beside it.
  function candsFree(b, sq, side, out) {
    var o = ORTH[sq];
    for (var k = 0; k < o.length; k++) {
      var n = o[k], v = b[n];
      if (v * side >= 0) continue;
      var t = pt(v);
      if (isInf(t)) out.push(n);
      else if (t >= ART) { if (STEP[n * 8 + pdir(v)] !== sq) out.push(n); }
      else {
        var cnt = 0, o2 = ORTH[n];
        for (var j = 0; j < o2.length; j++) { var m = o2[j], w = b[m]; if (w * side > 0 && isInf(pt(w)) && MATE[m] < 0) cnt++; }
        if (cnt >= 2) out.push(n);
      }
    }
    return out;
  }
  // Captures available to the infantry that has just arrived on sq (b already
  // shows it there). None if it ends up engaged (it must take on a free enemy).
  function capCands(b, sq, side, out) {
    out = out || [];
    match(b, side, sq);
    if (MATE[sq] >= 0) return out;
    return candsFree(b, sq, side, out);
  }

  function valOf(v) { var t = pt(v); return t === HQ ? WIN : VAL[t]; }
  // Start of `side`'s turn: its artillery destroys every enemy in its fire, then
  // each of its free infantry finishes one capture still set up (the most
  // valuable). Mutates b; returns [{ sq, v, by: 'fire' | 'inf', from }].
  var BM_A = new Uint8Array(64);
  function startCaptures(b, side, out) {
    out = out || [];
    var bm = bombMask(b, side, BM_A), i, sq, v, n0 = out.length;
    for (sq = 0; sq < 64; sq++) { v = b[sq]; if (v * side < 0 && bm[sq]) out.push({ sq: sq, v: v, by: 'fire', from: -1 }); }
    for (i = n0; i < out.length; i++) b[out[i].sq] = 0;
    match(b, side, -1);
    var n1 = out.length, tmp = [];
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (v * side <= 0 || !isInf(pt(v)) || MATE[sq] >= 0) continue;
      tmp.length = 0;
      candsFree(b, sq, side, tmp);
      var best = -1, bv = -1;
      for (i = 0; i < tmp.length; i++) {
        var c = tmp[i], dup = false;
        for (var j = n1; j < out.length; j++) if (out[j].sq === c) { dup = true; break; }
        if (dup) continue;
        var cv = valOf(b[c]);
        if (cv > bv) { bv = cv; best = c; }
      }
      if (best >= 0) out.push({ sq: best, v: b[best], by: 'inf', from: sq });
    }
    for (i = n1; i < out.length; i++) b[out[i].sq] = 0;
    return out;
  }

  // ---- actions ----
  // { k: 0 move | 1 turn in place | 2 bring in from reserve, f: from (-1 for reserve),
  //   t: to, d: facing after (artillery) or -1, x: square captured or -1, ty: piece type }
  var BM_B = new Uint8Array(64), ZM = new Uint8Array(64);
  function genActions(pos, out) {
    out = out || [];
    if (pos.result || pos.acts >= 3) return out;
    var S = pos.side, b = pos.b, E = bombMask(b, -S, BM_B), Z = zocMask(b, S, ZM), used = pos.used, sq, v, t, d, n1, n2;
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (v * S <= 0 || used.indexOf(sq) >= 0) continue;
      t = pt(v);
      if (t === AIR && (sq >> 3) === backRow(S)) {          // paradrop: any empty square out of enemy fire
        for (n1 = 0; n1 < 64; n1++) if (!b[n1] && !E[n1]) infMove(out, b, S, sq, n1);
        continue;
      }
      var mob = TYPES[t].mob, inf = isInf(t);
      for (d = 0; d < 8; d++) {
        n1 = STEP[sq * 8 + d];
        if (n1 < 0 || b[n1] || E[n1]) continue;
        if (inf && Z[sq] && Z[n1]) continue;                // zone of control (the first square counts)
        addMove(out, b, S, sq, n1, t);
        if (mob === 2) { n2 = STEP[n1 * 8 + d]; if (n2 >= 0 && !b[n2] && !E[n2]) addMove(out, b, S, sq, n2, t); }
      }
      if (t >= ART) {
        var cd = pdir(v);
        for (d = 0; d < 8; d++) if (d !== cd && FIRE[sq * 8 + d].length) out.push({ k: 1, f: sq, t: sq, d: d, x: -1, ty: t });
      }
    }
    var br = backRow(S) * 8;
    for (t = INF; t <= HART; t++) {
      if (pos.res[ri(S, t)] <= 0) continue;
      for (var c = 0; c < 8; c++) {
        n1 = br + c;
        if (b[n1] || E[n1]) continue;
        if (isInf(t)) {
          b[n1] = mk(S, t);
          var cs = capCands(b, n1, S, []);
          b[n1] = 0;
          if (!cs.length) out.push({ k: 2, f: -1, t: n1, d: -1, x: -1, ty: t });
          else for (var i = 0; i < cs.length; i++) out.push({ k: 2, f: -1, t: n1, d: -1, x: cs[i], ty: t });
        } else out.push({ k: 2, f: -1, t: n1, d: fwd(S), x: -1, ty: t });
      }
    }
    return out;
  }
  function addMove(out, b, S, from, to, t) {
    if (t >= ART) { for (var d = 0; d < 8; d++) if (FIRE[to * 8 + d].length) out.push({ k: 0, f: from, t: to, d: d, x: -1, ty: t }); return; }
    if (t === HQ) { out.push({ k: 0, f: from, t: to, d: -1, x: -1, ty: t }); return; }
    infMove(out, b, S, from, to);
  }
  function infMove(out, b, S, from, to) {
    var v = b[from], t = pt(v);
    b[from] = 0; b[to] = v;
    var cs = capCands(b, to, S, []);
    b[to] = 0; b[from] = v;
    if (!cs.length) out.push({ k: 0, f: from, t: to, d: -1, x: -1, ty: t });
    else for (var i = 0; i < cs.length; i++) out.push({ k: 0, f: from, t: to, d: -1, x: cs[i], ty: t });
  }
  function applyAction(pos, a) {
    var b = pos.b.slice(), res = pos.res.slice(), S = pos.side, used = pos.used.slice(), v;
    if (a.k === 0) { v = b[a.f]; b[a.f] = 0; if (a.d >= 0) v = mk(S, pt(v), a.d); b[a.t] = v; }
    else if (a.k === 1) b[a.f] = mk(S, pt(b[a.f]), a.d);
    else { res[ri(S, a.ty)]--; b[a.t] = mk(S, a.ty, a.ty >= ART ? (a.d >= 0 ? a.d : fwd(S)) : 0); }
    var cap = 0, result = null;
    if (a.x >= 0) { cap = b[a.x]; b[a.x] = 0; if (pt(cap) === HQ) result = { winner: S, reason: 'hq' }; }
    used.push(a.t);
    return { b: b, res: res, side: S, acts: pos.acts + 1, used: used, result: result, cap: cap };
  }
  // Hand the turn over: the other side's start-of-turn captures happen now.
  function passTurn(pos, caps) {
    var b = pos.b.slice(), S = -pos.side;
    caps = startCaptures(b, S, caps || []);
    var result = null;
    for (var i = 0; i < caps.length; i++) if (pt(caps[i].v) === HQ) result = { winner: S, reason: caps[i].by === 'fire' ? 'shelled' : 'hq' };
    return { b: b, res: pos.res.slice(), side: S, acts: 0, used: [], result: result, cap: 0 };
  }
  function encode(a) { return a.k === 0 ? [0, a.f, a.t, a.d, a.x] : a.k === 1 ? [1, a.f, a.d] : [2, a.ty, a.t, a.x]; }
  function sameAct(a, c) {
    if (!a || !c || c[0] !== a.k) return false;
    if (a.k === 0) return a.f === c[1] && a.t === c[2] && a.d === c[3] && a.x === c[4];
    if (a.k === 1) return a.f === c[1] && a.d === c[2];
    return a.ty === c[1] && a.t === c[2] && a.x === c[3];
  }
  function findAct(list, code) { for (var i = 0; i < list.length; i++) if (sameAct(list[i], code)) return list[i]; return null; }
  function actText(a) {
    var nm = TYPES[a.ty].short;
    if (a.k === 2) return nm + ' in at ' + sqName(a.t) + (a.x >= 0 ? ' ×' + sqName(a.x) : '');
    if (a.k === 1) return nm + ' ' + sqName(a.f) + ' turns ' + ARROW[a.d];
    return nm + ' ' + sqName(a.f) + (cheb(a.f, a.t) > 2 ? '⇢' : '–') + sqName(a.t) + (a.d >= 0 ? ' ' + ARROW[a.d] : '') + (a.x >= 0 ? ' ×' + sqName(a.x) : '');
  }

  // ---- a game: the position, the turns so far, a flat replayable log ----
  function newGame() {
    var pos = initPos(), g = { pos: pos, turns: [{ side: pos.side, caps: [], acts: [], pre: pos, post: null, early: false }], log: [], sides: [], result: null, reps: {}, quiet: 0 };
    g.reps[posKey(pos)] = 1;
    return g;
  }
  function legal(g) { return g.result ? [] : genActions(g.pos); }
  function play(g, code) {
    if (g.result) return null;
    var a = findAct(genActions(g.pos), code);
    if (!a) return null;
    var np = applyAction(g.pos, a), turn = g.turns[g.turns.length - 1];
    turn.acts.push({ a: a, cap: np.cap });
    g.log.push(encode(a)); g.sides.push(g.pos.side);
    g.pos = np;
    var out = { a: a, cap: np.cap, ended: false, caps: null };
    if (np.result) { g.result = np.result; turn.post = np; return out; }
    if (np.acts >= 3) { out.ended = true; out.caps = closeTurn(g); }
    return out;
  }
  function endTurn(g) {
    if (g.result || g.pos.acts < 1) return null;
    g.log.push([3]); g.sides.push(g.pos.side);
    g.turns[g.turns.length - 1].early = true;
    return { ended: true, caps: closeTurn(g) };
  }
  function closeTurn(g) {
    var turn = g.turns[g.turns.length - 1], prev = g.pos, caps = [];
    turn.post = prev;
    var np = passTurn(prev, caps), had = caps.length > 0;
    for (var i = 0; i < turn.acts.length; i++) if (turn.acts[i].cap) had = true;
    g.quiet = had ? 0 : g.quiet + 1;
    g.pos = np;
    g.turns.push({ side: np.side, caps: caps, acts: [], pre: np, post: null, early: false });
    if (np.result) { g.result = np.result; return caps; }
    var k = posKey(np);
    g.reps[k] = (g.reps[k] || 0) + 1;
    if (g.reps[k] >= 3) g.result = { winner: 0, reason: 'repetition' };
    else if (g.quiet >= QUIET) g.result = { winner: 0, reason: 'quiet' };
    else if (!genActions(np).length) g.result = { winner: 0, reason: 'stalemate' };
    return caps;
  }
  function endGame(g, winner, reason) { if (!g.result) g.result = { winner: winner, reason: reason }; return g.result; }
  function replay(log) {
    var g = newGame();
    if (!Array.isArray(log)) return g;
    for (var i = 0; i < log.length; i++) {
      var c = log[i];
      if (!Array.isArray(c) || !c.length) return null;
      c = c.map(function (x) { return x | 0; });
      if (!(c[0] === 3 ? endTurn(g) : play(g, c))) return null;
    }
    return g;
  }
  // Squares captured by the start of the other side's turn if `pos`'s side stopped now.
  function pendingLoss(pos) { var b = pos.b.slice(); return startCaptures(b, -pos.side, []); }
  function pendingGain(pos) {
    // ... and what this side takes at the start of its own next turn if nothing changes.
    var b = pos.b.slice(), first = startCaptures(b, -pos.side, []);
    var hq = false;
    for (var i = 0; i < first.length; i++) if (pt(first[i].v) === HQ) hq = true;
    return hq ? [] : startCaptures(b, pos.side, []);
  }

  // ================= the computer player =================
  var VAL = [0, 0, 100, 210, 230, 220, 290, 300], RESV = 0.85;
  function material(b, res, S) {
    var m = 0, sq, v;
    for (sq = 0; sq < 64; sq++) { v = b[sq]; if (v * S > 0) m += VAL[pt(v)]; }
    var o = S === BLUE ? 0 : 8;
    for (var t = INF; t <= HART; t++) m += res[o + t] * VAL[t] * RESV;
    return m;
  }

  // What side X can capture with ONE action from here (each of its unused
  // infantry, every reachable square beside an enemy, plus bringing infantry in),
  // whether that includes the enemy HQ, and whether two free infantry can reach
  // two different squares beside the enemy HQ (a two-action HQ capture).
  // DM2[sq * 4 + k]: which of X's infantry (a bit each) can reach the k-th
  // orthogonal neighbor of the enemy infantry on sq in one action.
  var AM = new Uint8Array(64), TB = new Uint8Array(64), TZ = new Uint8Array(64), DM2 = new Int32Array(256), TMP = [];
  var TS = { b: null, X: 0, hqE: -1, hqN: null, hit: null, hq: false, dm: null, ai: 0 };
  function probe(from, to, t) {
    var b = TS.b, X = TS.X, v0 = from >= 0 ? b[from] : 0, i;
    if (from >= 0) b[from] = 0;
    b[to] = from >= 0 ? v0 : mk(X, t);
    TMP.length = 0;
    capCands(b, to, X, TMP);
    var free = MATE[to] < 0;
    b[to] = 0;
    if (from >= 0) b[from] = v0;
    for (i = 0; i < TMP.length; i++) {
      if (TS.hit.indexOf(TMP[i]) < 0) TS.hit.push(TMP[i]);
      if (TMP[i] === TS.hqE) TS.hq = true;
    }
    if (TS.ai >= 31) return;
    var bit = 1 << TS.ai;
    if (free && TS.hqE >= 0) { var j = TS.hqN.indexOf(to); if (j >= 0) TS.dm[j] |= bit; }
    var o = ORTH[to];
    for (i = 0; i < o.length; i++) {
      var m = o[i], w = b[m];
      if (w * X < 0 && isInf(pt(w))) DM2[m * 4 + ORTH[m].indexOf(to)] |= bit;
    }
  }
  function bits(m) { var n = 0; while (m) { m &= m - 1; n++; } return n; }
  function threatScan(b, X, used, res) {
    var E = bombMask(b, -X, TB), Z = zocMask(b, X, TZ), sq, v, k, o, t;
    AM.fill(0); DM2.fill(0);
    TS.b = b; TS.X = X; TS.hqE = -1; TS.hit = []; TS.hq = false; TS.dm = [0, 0, 0, 0]; TS.ai = 0;
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (v * X < 0) { if (pt(v) === HQ) TS.hqE = sq; o = ORTH[sq]; for (k = 0; k < o.length; k++) AM[o[k]] = 1; }
    }
    TS.hqN = TS.hqE >= 0 ? ORTH[TS.hqE] : [];
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (v * X <= 0) continue;
      t = pt(v);
      if (!isInf(t) || (used && used.indexOf(sq) >= 0)) continue;
      TS.ai++;
      if (t === AIR && (sq >> 3) === backRow(X)) {
        for (var n = 0; n < 64; n++) if (AM[n] && !b[n] && !E[n]) probe(sq, n, t);
        continue;
      }
      for (var d = 0; d < 8; d++) {
        var n1 = STEP[sq * 8 + d];
        if (n1 < 0 || b[n1] || E[n1] || (Z[sq] && Z[n1])) continue;
        if (AM[n1]) probe(sq, n1, t);
        if (t === ARM) { var n2 = STEP[n1 * 8 + d]; if (n2 >= 0 && !b[n2] && !E[n2] && AM[n2]) probe(sq, n2, t); }
      }
    }
    if (res && (res[ri(X, INF)] || res[ri(X, ARM)] || res[ri(X, AIR)])) {
      var br = backRow(X) * 8;
      TS.ai++;
      for (var c = 0; c < 8; c++) { var q = br + c; if (AM[q] && !b[q] && !E[q]) probe(-1, q, INF); }
    }
    var hq2 = pair2(TS.dm, 0);
    // enemy infantry two of ours can reach from two sides: engage, then flank
    var soft = [];
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (v * X < 0 && isInf(pt(v)) && TS.hit.indexOf(sq) < 0 && pair2(DM2, sq * 4)) soft.push(VAL[pt(v)]);
    }
    soft.sort(function (x, y) { return y - x; });
    var vals = TS.hit.map(function (s) { return valOf(b[s]); }).sort(function (x, y) { return y - x; });
    TS.b = null;
    return { hit: TS.hit, vals: vals, hq: TS.hq, hq2: hq2, soft: soft };
  }
  // Can two different pieces take two different slots? (masks m[o..o+3])
  function pair2(m, o) {
    for (var i = 0; i < 4; i++) {
      var a = m[o + i];
      if (!a) continue;
      for (var j = i + 1; j < 4; j++) { var c = m[o + j]; if (c && bits(a | c) >= 2) return true; }
    }
    return false;
  }

  var PB1 = new Uint8Array(64), PB2 = new Uint8Array(64);
  function positional(b, X, bmX, bmO) {
    var p = 0, hq = -1, ehq = -1, br = backRow(X), sq, v, t, r, adv, k;
    for (sq = 0; sq < 64; sq++) {
      v = b[sq];
      if (!v) continue;
      t = pt(v);
      if (v * X < 0) { if (t === HQ) ehq = sq; continue; }
      r = sq >> 3; adv = X === BLUE ? 7 - r : r;
      if (t === HQ) { hq = sq; continue; }
      if (t === INF) p += 4 * Math.min(adv, 5) + (((sq & 7) >= 2 && (sq & 7) <= 5) ? 3 : 0);
      else if (t === ARM) p += 3 * Math.min(adv, 6) + 6;
      else if (t === AIR) p += r === br ? 24 : 2 * adv;
      else {
        var f = FIRE[sq * 8 + pdir(v)], cov = Math.min(f.length, TYPES[t].range);
        p += 5 * cov;
        for (k = 0; k < cov; k++) { var fr = f[k] >> 3; if ((X === BLUE ? 7 - fr : fr) >= 4) p += 3; }
        var o = ORTH[sq], gd = 0;
        for (k = 0; k < o.length; k++) { var w = b[o[k]]; if (w * X > 0 && isInf(pt(w))) gd++; }
        p += Math.min(gd, 2) * 7;
      }
    }
    if (hq >= 0) {
      var nb = NB8[hq], fr2 = 0, esc = 0;
      for (k = 0; k < nb.length; k++) { var u = b[nb[k]]; if (u * X > 0) fr2++; else if (!u && !bmO[nb[k]]) esc++; }
      p += Math.min(fr2, 3) * 7;
      if (esc === 0) p -= 45; else if (esc === 1) p -= 18;
      for (sq = 0; sq < 64; sq++) {
        v = b[sq];
        if (v * X < 0 && isInf(pt(v))) { var dd = cheb(sq, hq); if (dd === 1) p -= 28; else if (dd === 2) p -= 14; }
      }
    }
    if (ehq >= 0) {
      var nb2 = NB8[ehq];
      for (k = 0; k < nb2.length; k++) if (bmX[nb2[k]]) p += 12;
      if (bmX[ehq]) p += 30;
    }
    return p;
  }

  // How many of side O's artillery could bring fire onto square h with one
  // action (turn in place, or move and face): stand on a line with h within range.
  function fireRisk(b, h, O, bmS) {
    var n = 0, hr = h >> 3, hc = h & 7;
    for (var sq = 0; sq < 64; sq++) {
      var v = b[sq];
      if (v * O <= 0 || pt(v) < ART) continue;
      var t = pt(v), rg = TYPES[t].range, hit = false;
      var spots = [sq], d, n1, n2;
      for (d = 0; d < 8; d++) {
        n1 = STEP[sq * 8 + d];
        if (n1 < 0 || b[n1] || bmS[n1]) continue;
        spots.push(n1);
        if (TYPES[t].mob === 2) { n2 = STEP[n1 * 8 + d]; if (n2 >= 0 && !b[n2] && !bmS[n2]) spots.push(n2); }
      }
      for (var i = 0; i < spots.length && !hit; i++) {
        var q = spots[i], dr = hr - (q >> 3), dc = hc - (q & 7), ad = Math.max(Math.abs(dr), Math.abs(dc));
        if (ad > 0 && ad <= rg && (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) hit = true;
      }
      if (hit) n++;
    }
    return n;
  }
  function escapes(b, h, bmFoe) {
    var nb = NB8[h], e = 0;
    for (var k = 0; k < nb.length; k++) if (!b[nb[k]] && !bmFoe[nb[k]]) e++;
    return e;
  }

  // Value of `pos` for the side that has just acted, as its turn ends here: the
  // other side's start-of-turn captures happen, then we weigh material (reserve
  // a little under par), what the other side can take next turn, what we will
  // take at the start of ours if they let us, HQ safety and piece placement.
  function evalEnd(pos) {
    var S = pos.side, O = -S, b = pos.b.slice(), caps = startCaptures(b, O, []), i;
    for (i = 0; i < caps.length; i++) if (pt(caps[i].v) === HQ) return -WIN;
    var sc = material(b, pos.res, S) - material(b, pos.res, O);
    var th = threatScan(b, O, null, pos.res), vs = th.vals;
    if (th.hq) sc -= WIN / 4;
    else {
      sc -= (vs[0] || 0) * 0.7 + (vs[1] || 0) * 0.3 + (vs[2] || 0) * 0.12 + (th.soft[0] || 0) * 0.28 + (th.soft[1] || 0) * 0.08;
      if (th.hq2) sc -= 3000;
    }
    var bmS = bombMask(b, S, PB1), bmO = bombMask(b, O, PB2), hS = -1, hO = -1;
    for (i = 0; i < 64; i++) { var w = b[i]; if (w && pt(w) === HQ) { if (w * S > 0) hS = i; else hO = i; } }
    var b2 = b.slice(), pc = startCaptures(b2, S, []), pv = 0;
    for (i = 0; i < pc.length; i++) {
      if (pt(pc[i].v) !== HQ) { pv += VAL[pt(pc[i].v)] * 0.3; continue; }
      // their HQ is set to fall at the start of our turn: can it step out?
      var es = pc[i].by === 'fire' && hO >= 0 ? escapes(b, hO, bmS) : 1;
      pv += es ? 1200 : 6000;
    }
    sc += pv;
    // they could turn artillery onto our HQ: dangerous when it has nowhere to go
    if (hS >= 0 && fireRisk(b, hS, O, bmS)) {
      var ex = escapes(b, hS, bmO);
      sc -= ex === 0 ? 2500 : ex === 1 ? 700 : ex === 2 ? 150 : 0;
    }
    sc += positional(b, S, bmS, bmO) - positional(b, O, bmO, bmS);
    return sc;
  }
  // Extra pull toward positions where the side still to act can capture something.
  function oppBonus(pos) {
    var left = 3 - pos.acts;
    if (left <= 0) return 0;
    var th = threatScan(pos.b, pos.side, pos.used, pos.res), vs = th.vals;
    if (th.hq) return WIN / 2;
    return (vs[0] || 0) * 0.85 + (left >= 2 ? (vs[1] || 0) * 0.35 + (th.soft[0] || 0) * 0.3 + (th.hq2 ? 2500 : 0) : 0);
  }
  function turnKey(pos) {
    var s = '', i;
    for (i = 0; i < 64; i++) s += String.fromCharCode(72 + pos.b[i]);
    for (i = 0; i < 16; i++) s += String.fromCharCode(72 + pos.res[i]);
    return s + pos.used.slice().sort(function (x, y) { return x - y; }).join(',');
  }

  var LEVELS = [
    { id: 1, name: 'Recruit', beam: 2, noise: 170, keep: 3, reply: 0, time: 500 },
    { id: 2, name: 'Sergeant', beam: 5, noise: 35, keep: 5, reply: 0, time: 1500 },
    { id: 3, name: 'Colonel', beam: 10, noise: 10, keep: 6, reply: 7, rbeam: 5, time: 3500 },
    { id: 4, name: 'General', beam: 18, noise: 3, keep: 9, reply: 14, rbeam: 9, time: 6000 }
  ];
  function levelOf(n) { n = Math.round(+n); if (!isFinite(n)) n = 2; return LEVELS[Math.max(1, Math.min(4, n)) - 1]; }
  function byE(x, y) { return y.e - x.e; }
  function byR(x, y) { return y.r - x.r; }
  // Beam search over the rest of this turn's actions. Returns { seq, e, nodes }:
  // the actions to take (possibly fewer than are left: stopping early is legal
  // once one action is done) and the value of the turn's end for this side.
  function plan(pos, L, rnd, now, deadline, allowStop) {
    var S = pos.side, front = [{ pos: pos, seq: [] }], cands = [], seen = {}, nodes = 0, d, i, j;
    if (allowStop && pos.acts > 0) cands.push({ pos: pos, seq: [], e: evalEnd(pos) });
    for (d = pos.acts; d < 3; d++) {
      var kids = [];
      for (i = 0; i < front.length; i++) {
        var node = front[i], acts = genActions(node.pos);
        for (j = 0; j < acts.length; j++) {
          var a = acts[j], np = applyAction(node.pos, a), seq = node.seq.concat([a]);
          nodes++;
          if (np.result && np.result.winner === S) return { seq: seq, e: WIN, nodes: nodes };
          var key = turnKey(np);
          if (seen[key]) continue;
          seen[key] = 1;
          var e = evalEnd(np) + (L.noise ? (rnd() * 2 - 1) * L.noise : 0);
          kids.push({ pos: np, seq: seq, e: e, r: e + oppBonus(np) });
        }
        if (i > 0 && now() > deadline) break;
      }
      if (!kids.length) break;
      kids.sort(byE);
      for (j = 0; j < kids.length && j < L.keep; j++) cands.push(kids[j]);
      kids.sort(byR);
      front = kids.slice(0, L.beam);
      if (now() > deadline) break;
    }
    if (!cands.length) return { seq: [], e: evalEnd(pos), nodes: nodes };
    cands.sort(byE);
    var best = cands[0];
    if (L.reply && cands.length > 1) {
      var n = Math.min(L.reply, cands.length), share = Math.max(30, (deadline - now()) / n), bestV = -Infinity;
      for (i = 0; i < n; i++) {
        var cd = cands[i], dl = Math.min(deadline, now() + share), v;
        var nx = passTurn(cd.pos);
        if (nx.result) v = nx.result.winner === S ? WIN : -WIN;
        else v = -plan(nx, { beam: L.rbeam, noise: 0, keep: 4, reply: 0 }, rnd, now, dl, false).e;
        v += cd.e * 0.05;                                   // tie-break toward our own read
        if (v > bestV) { bestV = v; best = cd; }
        if (now() > deadline) break;
      }
    }
    return { seq: best.seq, e: best.e, nodes: nodes };
  }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clock() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  // Worker / local request: { id, log, level, seed, hint, time } → { id, seq: [codes], e, nodes, time }
  function handle(msg) {
    var g = replay(msg.log || []);
    if (!g) return { id: msg.id, error: 'bad log' };
    if (g.result) return { id: msg.id, seq: [], e: 0, nodes: 0, time: 0 };
    var L = levelOf(msg.hint ? 3 : msg.level), t0 = clock();
    var r = plan(g.pos, L, rng((msg.seed >>> 0) || 1), clock, t0 + (+msg.time > 0 ? +msg.time : L.time), !!msg.hint);
    return { id: msg.id, seq: r.seq.map(encode), e: r.e, nodes: r.nodes, time: Math.round(clock() - t0) };
  }
  // A quick read of who is better, for draw offers: + means `side` is ahead.
  function standing(pos, side) {
    var p = { b: pos.b, res: pos.res, side: side, acts: 3, used: [], result: null };
    return evalEnd(p);
  }

  // ---- records ----
  function nn(x) { x = Math.floor(+x); return isFinite(x) && x > 0 ? x : 0; }
  function newStats() {
    var lv = {};
    LEVELS.forEach(function (L) { lv[L.id] = { w: 0, l: 0, d: 0, fast: 0 }; });
    return { games: 0, streak: 0, bestStreak: 0, lv: lv, pvp: { n: 0, b: 0, r: 0, d: 0 } };
  }
  function normStats(o) {
    var s = newStats();
    if (!o || typeof o !== 'object') return s;
    s.games = nn(o.games); s.streak = nn(o.streak); s.bestStreak = Math.max(nn(o.bestStreak), s.streak);
    LEVELS.forEach(function (L) {
      var l = o.lv && o.lv[L.id];
      if (l && typeof l === 'object') s.lv[L.id] = { w: nn(l.w), l: nn(l.l), d: nn(l.d), fast: nn(l.fast) };
    });
    if (o.pvp && typeof o.pvp === 'object') s.pvp = { n: nn(o.pvp.n), b: nn(o.pvp.b), r: nn(o.pvp.r), d: nn(o.pvp.d) };
    return s;
  }
  // Count a finished game once. info: { mode, level, human }. Returns { won, fast, newStreak }.
  function recordResult(st, g, info) {
    var r = g.result, out = { won: false, fast: false, newStreak: false };
    if (!r) return out;
    st.games++;
    var turns = Math.ceil(g.turns.length / 2);
    if (info.mode === 'pvp') {
      st.pvp.n++;
      if (r.winner === BLUE) st.pvp.b++; else if (r.winner === RED) st.pvp.r++; else st.pvp.d++;
      return out;
    }
    var l = st.lv[levelOf(info.level).id];
    if (r.winner === info.human) {
      l.w++; out.won = true;
      if (!l.fast || turns < l.fast) { out.fast = l.fast > 0; l.fast = turns; }
      st.streak++;
      if (st.streak > st.bestStreak) { st.bestStreak = st.streak; out.newStreak = st.streak > 1; }
    } else if (r.winner) { l.l++; st.streak = 0; } else l.d++;
    return out;
  }
  var MODES = { cpu: 1, pvp: 1 };
  // Two players on one device: pass it each turn (the board turns to face the mover), sit face to face over it
  // (Red's controls upside down, facing Red), or side by side (Blue at the bottom, nothing turns).
  var SEATS = { pass: 1, face: 1, side: 1 };
  function seatOf(o) { return SEATS[o.seat] ? o.seat : o.autoFlip === false ? 'side' : 'pass'; }
  function normPrefs(o) {
    o = o && typeof o === 'object' ? o : {};
    return {
      mode: MODES[o.mode] ? o.mode : 'cpu',
      level: levelOf(o.level).id,
      color: o.color === 'r' || o.color === 'x' ? o.color : 'b',
      seat: seatOf(o)
    };
  }
  function gameSave(g) {
    return {
      v: 1, mode: g.mode, level: g.level, human: g.human, log: g.log.slice(), id: g.id, t: g.t, undos: g.undos, hints: g.hints,
      seat: g.seat, recorded: !!g.recorded,
      result: g.result && (g.result.reason === 'resign' || g.result.reason === 'agreed') ? g.result : undefined
    };
  }
  function normGame(o) {
    if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.log)) return null;
    var g = replay(o.log.slice(0, 3000));
    if (!g) return null;
    g.mode = MODES[o.mode] ? o.mode : 'cpu';
    g.level = levelOf(o.level).id;
    g.human = o.human === RED ? RED : BLUE;
    g.id = nn(o.id) || 1; g.t = nn(o.t); g.undos = nn(o.undos); g.hints = nn(o.hints);
    g.seat = seatOf(o);
    g.recorded = !!o.recorded;
    if (!g.result && o.result && typeof o.result === 'object' && (o.result.reason === 'resign' || o.result.reason === 'agreed')) {
      g.result = { winner: o.result.winner === BLUE ? BLUE : o.result.winner === RED ? RED : 0, reason: o.result.reason };
    }
    return g;
  }

  var ENGINE = {
    BLUE: BLUE, RED: RED, WIN: WIN, QUIET: QUIET, HQ: HQ, INF: INF, ARM: ARM, AIR: AIR, ART: ART, AART: AART, HART: HART,
    TYPES: TYPES, RESERVE0: RESERVE0, ARROW: ARROW, STEP: STEP, ORTH: ORTH, FIRE: FIRE, LEVELS: LEVELS, VAL: VAL,
    pt: pt, pdir: pdir, mk: mk, isInf: isInf, isArt: isArt, backRow: backRow, fwd: fwd, ri: ri, sqName: sqName, cheb: cheb, fireOf: fireOf,
    initPos: initPos, posKey: posKey, bombMask: bombMask, zocMask: zocMask, match: match, engagements: engagements, capCands: capCands,
    startCaptures: startCaptures, genActions: genActions, applyAction: applyAction, passTurn: passTurn, encode: encode, sameAct: sameAct,
    findAct: findAct, actText: actText, newGame: newGame, legal: legal, play: play, endTurn: endTurn, endGame: endGame, replay: replay,
    pendingLoss: pendingLoss, pendingGain: pendingGain, threatScan: threatScan, evalEnd: evalEnd, plan: plan, levelOf: levelOf, rng: rng,
    handle: handle, standing: standing, newStats: newStats, normStats: normStats, recordResult: recordResult, normPrefs: normPrefs,
    gameSave: gameSave, normGame: normGame, SEATS: SEATS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  // Loaded as a Web Worker (new Worker('flankfire.js')): answer search requests.
  if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof importScripts === 'function') {
    self.onmessage = function (e) {
      var out;
      try { out = handle(e.data || {}); } catch (err) { out = { id: (e.data || {}).id, error: String(err && err.message || err) }; }
      self.postMessage(out);
    };
    return;
  }

  // ================= UI =================
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('flankfire.css');
  var WORKER_URL = Cade.asset('flankfire.js');

  var PANEL_ID = 'flankfire-panel', NAME = 'Flank & Fire';
  var KEY = 'cade-flankfire-', GAME_KEY = KEY + 'game', STATS_KEY = KEY + 'stats', PREFS_KEY = KEY + 'prefs', SOUND_KEY = KEY + 'sound';
  var S = null;
  if (window.__CADE_UNIT__) {
    window.__CADE_UNIT__.flankfire = {       // test-only peek: the live session, and a way to start from a log
      live: function () { return S; },
      load: function (log, o) {
        if (!S) return false;
        o = o || {};
        var g = replay(log || []);
        if (!g) return false;
        cancelThink();
        g.mode = o.mode || 'pvp'; g.level = levelOf(o.level || 1).id; g.human = o.human === RED ? RED : BLUE;
        g.id = (S.game ? S.game.id : 0) + 1; g.t = 0; g.undos = 0; g.hints = 0; g.seat = SEATS[o.seat] ? o.seat : 'pass';
        S.game = g; S.view = null; clearSel(); showCard(null); maybeThink();
        return true;
      }
    };
  }

  // Settings live in Cade.prefs('flankfire') (Widget preferences); the same fields are in the manifest entry.
  var PREF_FIELDS = [
    { key: 'warn', type: 'toggle', label: 'Warn when a piece is under fire', default: true },
    { key: 'prey', type: 'toggle', label: 'Mark pieces you are set to capture', default: true },
    { key: 'fire', type: 'toggle', label: 'Shade squares under fire', default: true },
    { key: 'fast', type: 'toggle', label: 'Quicker moves', default: false }
  ];
  var prefFallback = null;
  function prefsApi() {
    if (Cade.prefs) { try { return Cade.prefs('flankfire'); } catch (e) {} }
    if (prefFallback) return prefFallback;
    var d = {}, ls = [];
    PREF_FIELDS.forEach(function (f) { d[f.key] = f.default; });
    return (prefFallback = {
      get: function (k) { return d[k]; },
      set: function (k, v) { d[k] = v; ls.slice().forEach(function (fn) { try { fn(k, v); } catch (e) {} }); return true; },
      on: function (fn) { ls.push(fn); return function () { var i = ls.indexOf(fn); if (i >= 0) ls.splice(i, 1); }; }
    });
  }
  function opt(k) {
    var v;
    try { v = prefsApi().get(k); } catch (e) {}
    if (typeof v === 'boolean') return v;
    for (var i = 0; i < PREF_FIELDS.length; i++) if (PREF_FIELDS[i].key === k) return PREF_FIELDS[i].default;
    return false;
  }
  function openPrefs() {
    if (Cade.prefs && Cade.prefs.open) { try { Cade.prefs.open('flankfire'); return; } catch (e) {} }
    toast('Settings aren’t available here yet');
  }

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, String(v)); } catch (e) {} }
  function sjson(k) { var r = sget(k); if (!r) return null; try { return JSON.parse(r); } catch (e) { return null; } }
  function esc(s) { return Cade.escapeHtml ? Cade.escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  function toast(msg, ms) { if (Cade.showToast) Cade.showToast(msg, 'info', ms || 1800); }

  // ---- sound: a tiny WebAudio voice, created on a user gesture (iOS), closed with the panel ----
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
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  };
  // a short filtered noise burst: the guns
  Snd.prototype.boom = function (vol, delay) {
    var ac = this.ac;
    if (!this.on || !ac || ac.state === 'closed') return;
    try {
      var t = ac.currentTime + (delay || 0), len = Math.floor(ac.sampleRate * 0.45), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.4);
      g.gain.setValueAtTime(vol || 0.22, t);
      src.connect(f); f.connect(g); g.connect(ac.destination);
      src.start(t);
      this.tone(70, 0.35, 'sine', 0.08, 40, delay);
    } catch (e) {}
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };
  function sfx(k, n) {
    if (!S || !S.snd.on) return;
    var s = S.snd;
    if (k === 'move') s.tone(300, 0.05, 'triangle', 0.05, 210);
    else if (k === 'drop') { s.tone(520, 0.12, 'sine', 0.04, 260); s.tone(180, 0.08, 'triangle', 0.05, 0, 0.1); }
    else if (k === 'in') { s.tone(196, 0.07, 'square', 0.025); s.tone(262, 0.09, 'square', 0.022, 0, 0.06); }
    else if (k === 'turn') { s.tone(620, 0.03, 'square', 0.02); s.tone(700, 0.03, 'square', 0.02, 0, 0.05); }
    else if (k === 'cap') s.tone(560 + 40 * (n || 0), 0.1, 'square', 0.03, 240);
    else if (k === 'boom') s.boom(0.2);
    else if (k === 'sel') s.tone(740, 0.035, 'sine', 0.03);
    else if (k === 'bad') s.tone(150, 0.12, 'sawtooth', 0.03, 110);
    else if (k === 'click') s.tone(880, 0.05, 'sine', 0.035);
    else if (k === 'hand') { s.tone(523, 0.08, 'triangle', 0.04); s.tone(784, 0.12, 'triangle', 0.04, 0, 0.09); }
    else if (k === 'win') [392, 523, 659, 784, 1047].forEach(function (f, i) { s.tone(f, 0.18, 'triangle', 0.05, 0, i * 0.11); });
    else if (k === 'lose') [392, 330, 262, 196].forEach(function (f, i) { s.tone(f, 0.24, 'triangle', 0.045, 0, i * 0.15); });
    else if (k === 'draw') { s.tone(440, 0.14, 'triangle', 0.045); s.tone(440, 0.2, 'triangle', 0.04, 0, 0.16); }
    else if (k === 'hint') { s.tone(988, 0.06, 'sine', 0.035); s.tone(1319, 0.08, 'sine', 0.03, 0, 0.06); }
  }

  function svg(path, fill) {
    return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="' + (fill ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC_SND_ON = svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>');
  var IC_SND_OFF = svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>');
  var IC_HELP = svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>');
  var IC_MENU = svg('<path d="M4 6h16M4 12h16M4 18h16"/>');
  var IC_GEAR = svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>');
  var IC_UNDO = svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>');
  var IC_HINT = svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>');
  var IC_FLIP = svg('<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>');
  var IC_FLAG = svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>');
  var IC_DONE = svg('<path d="M5 12h12M13 6l6 6-6 6"/>');
  var IC_FIRST = svg('<path d="M18 6l-6 6 6 6M7 6v12"/>');
  var IC_PREV = svg('<path d="M15 6l-6 6 6 6"/>');
  var IC_NEXT = svg('<path d="M9 6l6 6-6 6"/>');
  var IC_LAST = svg('<path d="M6 6l6 6-6 6M17 6v12"/>');

  // ---- piece art ----
  // Infantry are triangles pointing at the enemy; artillery are squares with an arrow for where they fire.
  // Dots on a piece: how many squares it moves. Stars: how far its guns reach. Airborne: a parachute over a triangle.
  // A piece is drawn as its own side sees it (Red's turned round), then turned with the board.
  function starPath(cx, cy, R, r, cls) {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i & 1 ? r : R;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ' ' + (cy + Math.sin(a) * rr).toFixed(2);
    }
    return '<path class="' + (cls || 'sf') + '" d="' + d + 'z"/>';
  }
  function row(n, y, gap, mk1) { var h = ''; for (var i = 0; i < n; i++) h += mk1(20 + (i - (n - 1) / 2) * gap, y); return h; }
  function dot(x, y, r) { return '<circle class="sf" cx="' + x + '" cy="' + y + '" r="' + (r || 2.5) + '"/>'; }
  function glyph(t) {
    var mob = TYPES[t].mob;
    if (t === INF || t === ARM) {
      return '<path class="fr" d="M20 5 35.5 33.5H4.5z"/>' + row(mob, 25, 8.5, function (x, y) { return dot(x, y, 2.7); });
    }
    if (t === AIR) {
      return '<path class="fr" d="M5.5 15.5A14.5 11.5 0 0 1 34.5 15.5Q30.9 13.4 27.25 15.5Q23.6 13.4 20 15.5Q16.4 13.4 12.75 15.5Q9.1 13.4 5.5 15.5z"/>' +
        '<path class="sk" d="M6.5 16 20 22.5 33.5 16M20 16v6.5"/>' +
        '<path class="fr" d="M20 21.5 28.5 36.5H11.5z"/>' + dot(20, 31.5, 2.2);
    }
    if (t === HQ) {
      // a big five-point star, centered on its own height so it sits level with the other pieces
      return starPath(20, 21.8, 18.6, 9.4, 'fr') + dot(20, 21.8, 2.7);
    }
    return '<rect class="fr" x="8.5" y="8.5" width="23" height="23" rx="2.6"/>' +
      row(TYPES[t].range, 16.2, t === HART ? 7.2 : 8.6, function (x, y) { return starPath(x, y, 3.8, 1.6); }) +
      row(mob, 25.6, 7.5, function (x, y) { return dot(x, y, 2.4); });
  }
  // rot: the board's turn (180 when flipped)
  function pieceSvg(v, rot) {
    var t = pt(v), turn = ((v > 0 ? 0 : 180) + (rot || 0)) % 360;
    var h = '<svg viewBox="0 0 40 40" aria-hidden="true"><g' + (turn ? ' transform="rotate(' + turn + ' 20 20)"' : '') + '>' + glyph(t) + '</g>';
    if (t >= ART) h += '<g class="ff-ptr" style="transform:rotate(' + ((pdir(v) * 45 + (rot || 0)) % 360) + 'deg)"><path d="M15.2 7.4 20 1.3l4.8 6.1z"/></g>';
    return h + '</svg>';
  }
  function iconHtml(side, t, rot) { return '<i class="ff-ic ' + (side > 0 ? 'b' : 'r') + '">' + pieceSvg(mk(side, t, side > 0 ? 0 : 4), rot || 0) + '</i>'; }

  var SIDE_NAME = { 1: 'Blue', '-1': 'Red' };
  function sname(side) { return SIDE_NAME[side]; }
  function g0() { return S && S.game; }
  function live() { return S && S.view == null; }
  function humanTurn() { var g = S.game; return !!g && !g.result && (g.mode === 'pvp' || g.pos.side === g.human); }
  function canAct() { return S && S.game && !S.game.result && live() && humanTurn() && !S.anim && !S.thinking && !S.card && !S.cpuQ; }
  function clearSel() { if (S) { S.sel = null; S.pick = null; } }

  // ---- persistence ----
  function persist() { if (S && S.game) sset(GAME_KEY, JSON.stringify(gameSave(S.game))); }
  function persistStats() { if (S) sset(STATS_KEY, JSON.stringify(S.stats)); }
  function persistPrefs() { if (S) sset(PREFS_KEY, JSON.stringify(S.prefs)); }

  // ---- orientation ----
  // Two players: 'pass' turns the board to face the mover; 'face' keeps it put with Red's controls upside down;
  // 'side' keeps it put.
  function seatMode() { var g = S.game; return g && g.mode === 'pvp' ? (SEATS[g.seat] ? g.seat : 'pass') : ''; }
  function bottomSide() {
    var g = S.game, b;
    if (!g) b = BLUE;
    else if (g.mode === 'cpu') b = g.human;
    else if (seatMode() === 'pass') b = g.result ? (g.sides.length ? g.sides[g.sides.length - 1] : BLUE) : g.pos.side;
    else b = BLUE;
    return S.flip ? -b : b;
  }
  function seatFor(side) { return side === bottomSide() ? S.seats.bot : S.seats.top; }
  function cellOf(sq) { var r = sq >> 3, c = sq & 7; return S.flipped ? [7 - r, 7 - c] : [r, c]; }
  function sqOfCell(r, c) { return S.flipped ? (7 - r) * 8 + (7 - c) : r * 8 + c; }
  function cellEl(sq) { var rc = cellOf(sq); return S.cells[rc[0] * 8 + rc[1]]; }
  function pieceEl(sq) { return S.pcsEl.querySelector('[data-sq="' + sq + '"]'); }
  function rotView() { return S.flipped ? 180 : 0; }

  // ---- what is shown: the live game or a reviewed turn ----
  function doneTurns() { var g = S.game, n = 0; for (var i = 0; i < g.turns.length; i++) if (g.turns[i].post) n++; return n; }
  function curView() { return S.view == null ? (S.game ? doneTurns() : 0) : S.view; }
  function shownPos() {
    var g = S.game;
    if (!g) return initPos();
    if (S.view == null) return g.pos;
    return g.turns[S.view] ? g.turns[S.view].pre : g.turns[S.view - 1].post;
  }

  // ---- the board ----
  function buildBoard() {
    var h = '';
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) h += '<div class="ff-sq"><span class="ff-cf"></span><span class="ff-cr"></span></div>';
    S.boardEl.innerHTML = h;
    S.cells = S.boardEl.children;
  }
  function selActs() {
    if (!S.sel) return [];
    return S.legal.filter(function (a) { return S.sel.res ? a.k === 2 && a.ty === S.sel.res : a.k === 0 && a.f === S.sel.sq; });
  }
  function renderBoard() {
    var g = S.game, pos = shownPos(), b = pos.b, i, k, sq, nf = bottomSide() === RED;
    var spin = S.shown && nf !== S.flipped && !S.rm && !!S.stage.animate;
    S.flipped = nf; S.shown = true;
    var shade = opt('fire'), fb = shade ? bombMask(b, BLUE) : null, fr = shade ? bombMask(b, RED) : null;
    var lv = live() && g && !g.result;
    for (k = 0; k < 64; k++) {
      var el = S.cells[k], r = k >> 3, c = k & 7;
      sq = sqOfCell(r, c);
      var cls = 'ff-sq ' + (((r + c) & 1) ? 'd' : 'l') + ((sq >> 3) === 7 ? ' bkb' : (sq >> 3) === 0 ? ' bkr' : '');
      if (fb && fb[sq]) cls += ' fb';
      if (fr && fr[sq]) cls += ' fr';
      el.className = cls;
      el.firstChild.textContent = r === 7 ? FILES[sq & 7] : '';
      el.lastChild.textContent = c === 0 ? String(8 - (sq >> 3)) : '';
    }
    function add(s, c2) { if (s >= 0) cellEl(s).classList.add(c2); }
    // the most recent turn (or the reviewed one): where things went, what fell
    var ti = S.view == null ? (g ? g.turns.length - 2 : -1) : S.view - 1, cur = g && S.view == null ? g.turns[g.turns.length - 1] : null;
    if (g && ti >= 0) {
      var tn = g.turns[ti];
      tn.acts.forEach(function (x) { if (x.a.f >= 0 && x.a.f !== x.a.t) add(x.a.f, 'lf'); add(x.a.t, 'lt'); if (x.a.x >= 0) add(x.a.x, 'gone'); });
      var nxt = g.turns[ti + 1];
      if (nxt) nxt.caps.forEach(function (c) { add(c.sq, 'gone'); });
    }
    if (cur) cur.acts.forEach(function (x) { add(x.a.t, 'now'); if (x.a.x >= 0) add(x.a.x, 'gone'); });
    // selection, targets, picks
    var act = lv && humanTurn() && !S.anim && !S.cpuQ;
    if (act && S.sel) {
      if (S.sel.sq != null) add(S.sel.sq, 'sel');
      selActs().forEach(function (a) { add(a.t, a.x >= 0 ? 'tgx' : 'tgt'); });
    }
    if (act && S.pick) add(S.pick.at, 'pk');
    if (act && S.hint && S.hint.n === g.log.length && S.hint.a) { var ha = S.hint.a; if (ha.f >= 0) add(ha.f, 'hint'); add(ha.t, 'hint'); }
    if (S.cursor != null && S.kbd) { var ce = S.cells[S.cursor]; if (ce) ce.classList.add('cur'); }
    // danger: lost if the turn ended now / taken at the start of our next turn
    var doom = {}, prey = {};
    if (act && !S.card) {
      if (opt('warn')) pendingLoss(pos).forEach(function (c) { doom[c.sq] = 1; });
      if (opt('prey')) pendingGain(pos).forEach(function (c) { prey[c.sq] = 1; });
    }
    var picks = {};
    if (act && S.pick && S.pick.kind === 'cap') S.pick.opts.forEach(function (a) { picks[a.x] = 1; });
    // pieces
    var h = '', rot = rotView(), side = pos.side;
    for (sq = 0; sq < 64; sq++) {
      var v = b[sq];
      if (!v) continue;
      var rc = cellOf(sq), t = pt(v), pc = 'ff-pc ' + (v > 0 ? 'b' : 'r') + ' t' + t;
      if (lv && v * side > 0 && pos.used.indexOf(sq) >= 0) pc += ' used';
      if (doom[sq]) pc += ' doom';
      if (prey[sq]) pc += ' prey';
      if (picks[sq]) pc += ' pick';
      if (S.enter === sq) pc += ' enter';
      h += '<div class="' + pc + '" data-sq="' + sq + '" style="left:' + (rc[1] * 12.5) + '%;top:' + (rc[0] * 12.5) + '%">' + pieceSvg(v, rot) + '</div>';
    }
    S.enter = -1;
    S.pcsEl.innerHTML = h;
    // engagement links
    var lk = '';
    engagements(b).forEach(function (pr) {
      var a = cellOf(pr[0]), z = cellOf(pr[1]), x = (a[1] + z[1]) / 2 + 0.5, y = (a[0] + z[0]) / 2 + 0.5;
      lk += '<i class="ff-link ' + (a[0] === z[0] ? 'h' : 'v') + '" style="left:' + (x * 12.5) + '%;top:' + (y * 12.5) + '%"></i>';
    });
    S.linksEl.innerHTML = lk;
    // whose move: a ring round the board in their color
    var mv = g && !g.result && S.view == null ? pos.side : 0;
    S.stage.classList.toggle('tb', mv === BLUE);
    S.stage.classList.toggle('tr', mv === RED);
    renderFacing();
    if (spin) {
      // the board turns to face the new mover: start from where it was (this layout, half a turn round)
      S.spinUntil = Date.now() + 560;
      try { S.stage.animate([{ transform: 'rotate(180deg)' }, { transform: 'rotate(0deg)' }], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' }); } catch (e) {}
    }
  }
  // the facing picker: eight arrows round the square the artillery will stand on
  function renderFacing() {
    var old = S.fxEl.querySelector('.ff-facing');
    if (old) old.remove();
    if (!S.pick || S.pick.kind !== 'face' || !live()) return;
    var at = S.pick.at, rc = cellOf(at), h = '', ds = {};
    S.pick.opts.forEach(function (a) { ds[a.d] = a; });
    for (var d = 0; d < 8; d++) {
      if (!ds[d]) continue;
      var vd = S.flipped ? (d + 4) % 8 : d, x = rc[1] + 0.5 + DC[vd] * 0.8, y = rc[0] + 0.5 + DR[vd] * 0.8;
      h += '<button type="button" class="ff-face" data-face="' + d + '" style="left:' + (x * 12.5) + '%;top:' + (y * 12.5) + '%" aria-label="Face ' +
        ['up', 'up-right', 'right', 'down-right', 'down', 'down-left', 'left', 'up-left'][vd] + '">' + ARROW[vd] + '</button>';
    }
    var wrap = document.createElement('div');
    wrap.className = 'ff-facing';
    wrap.innerHTML = h;
    S.fxEl.appendChild(wrap);
  }
  function preview(d) {
    for (var k = 0; k < 64; k++) S.cells[k].classList.remove('pv');
    if (d == null || !S.pick || S.pick.kind !== 'face') return;
    var g = S.game, a = S.pick.opts.filter(function (x) { return x.d === d; })[0];
    if (!a) return;
    fireOf(a.t, mk(g.pos.side, a.ty, d)).forEach(function (s) { cellEl(s).classList.add('pv'); });
  }

  function renderBars() {
    var g = S.game, bs = bottomSide(), pos = shownPos();
    [[S.barBot, bs], [S.barTop, -bs]].forEach(function (pr) {
      var el = pr[0], side = pr[1], who;
      if (!g) who = sname(side);
      else if (g.mode === 'cpu') who = side === g.human ? 'You' : 'CPU · ' + levelOf(g.level).name;
      else who = sname(side);
      var turn = g && !g.result && pos.side === side && S.view == null;
      var think = turn && (S.thinking || S.cpuQ) && g.mode === 'cpu' && side !== g.human;
      var won = g && g.result && g.result.winner === side;
      var on = 0, chips = '', o = side > 0 ? 0 : 8;
      var ht = g && S.view == null && S.hint && S.hint.n === g.log.length && S.hint.a && S.hint.a.k === 2 && pos.side === side ? S.hint.a.ty : 0;
      for (var i = 0; i < 64; i++) if (pos.b[i] * side > 0) on++;
      var mine = turn && canAct();
      for (var t = INF; t <= HART; t++) {
        var n = pos.res[o + t], sel = mine && S.sel && S.sel.res === t;
        chips += '<button type="button" class="ff-chip' + (sel ? ' on' : '') + (ht === t ? ' hint' : '') + (n ? '' : ' none') + '" data-res="' + t + '" data-side="' + side + '"' + (mine && n ? '' : ' tabindex="-1"') +
          ' title="' + esc(TYPES[t].name) + ' in reserve: ' + n + (mine && n ? ' — tap, then a square on your back row' : '') + '">' + iconHtml(side, t, (rotView() + (S.face && side !== bs ? 180 : 0)) % 360) + '<b>' + n + '</b></button>';
      }
      var tag = turn && !think ? (g.mode === 'cpu' ? 'your turn' : 'to move') : '';
      el.className = 'ff-bar ' + (side > 0 ? 'b' : 'r') + (mine ? ' live' : '');
      el.innerHTML = '<span class="ff-who ' + (side > 0 ? 'b' : 'r') + (turn ? ' on' : '') + (tag ? ' tagged' : '') + '" title="' + on + ' on the board"><span class="ff-dot"></span><span class="ff-nm">' + esc(who) + '</span>' +
        (tag ? '<span class="ff-tag">' + tag + '</span>' : '') +
        (think ? '<span class="ff-think"><b>.</b><b>.</b><b>.</b></span>' : '') + (won ? '<span class="ff-crown"> ★ wins</span>' : '') + '</span>' +
        '<span class="ff-res" role="group" aria-label="' + sname(side) + ' reserve">' + chips + '</span>';
    });
  }
  var REASONS = { hq: 'HQ captured', shelled: 'HQ shelled', stalemate: 'no legal action', repetition: 'threefold repetition', quiet: '30 turns each without a capture', resign: 'resignation', agreed: 'agreement' };
  function resultText(g) {
    var r = g.result;
    if (!r) return '';
    if (!r.winner) return 'Draw — ' + REASONS[r.reason];
    var who = g.mode === 'cpu' ? (r.winner === g.human ? 'You win' : 'CPU wins') : sname(r.winner) + ' wins';
    if (r.reason === 'resign') return who + ' — ' + (g.mode === 'cpu' && r.winner !== g.human ? 'you resigned' : sname(-r.winner) + ' resigned');
    return who + ' — ' + REASONS[r.reason];
  }
  function pips(n) { var h = ''; for (var i = 0; i < 3; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return '<span class="ff-pips" aria-label="' + n + ' of 3 actions used">' + h + '</span>'; }
  function capsLine(g, me) {
    // what was taken as this turn began
    var tn = g.turns[g.turns.length - 1], took = [], lost = [];
    tn.caps.forEach(function (c) { (c.v * me > 0 ? lost : took).push(c); });
    function names(cs) { return cs.map(function (c) { return esc(TYPES[pt(c.v)].short) + ' ' + sqName(c.sq); }).join(', '); }
    var parts = [];
    var shelled = took.filter(function (c) { return c.by === 'fire'; }), taken = took.filter(function (c) { return c.by !== 'fire'; });
    if (shelled.length) parts.push('<span class="ff-acc">✸ Shelled ' + names(shelled) + '</span>');
    if (taken.length) parts.push('<span class="ff-acc">✸ Took ' + names(taken) + '</span>');
    if (lost.length) parts.push('<span class="ff-warn">Lost ' + names(lost) + '</span>');
    return parts.join(' · ');
  }
  // me: the player this text is for (face to face), else null (the player to move, or vs the CPU)
  function statusHtml(me) {
    var g = S.game, h;
    if (!g) return 'Pick a game.';
    if (S.view != null) return '<b>Reviewing</b> ' + (S.view ? 'turn ' + S.view : 'the start') + '. <span class="ff-dim">' +
      (me != null ? 'Tap the board to return.' : S.phone || S.coarse ? 'Tap the board to return.' : 'Click the board, or End, to return.') + '</span>';
    if (g.result) {
      if (me == null) return '<b>' + esc(resultText(g)) + '</b>';
      var r = g.result, why = r.reason === 'resign' ? sname(-r.winner) + ' resigned' : REASONS[r.reason];
      return (r.winner ? '<b>' + (r.winner === me ? 'You win' : sname(r.winner) + ' wins') + '</b>' : '<b>Draw</b>') + ' — ' + esc(why);
    }
    if (g.mode === 'cpu' && g.pos.side !== g.human) return 'CPU is ' + (S.cpuQ ? 'moving' : 'thinking') + '<span class="ff-think"><b>.</b><b>.</b><b>.</b></span> ' + pips(g.pos.acts);
    var pos = g.pos;
    if (me != null && me !== pos.side) {
      return '<span class="ff-dim">' + sname(pos.side) + ' is playing</span> ' + pips(pos.acts) +
        (canUndoSide(me) ? ' <span class="ff-dim">Undo takes back your last action.</span>' : '');
    }
    // each seat's line is narrow, so face to face the hint runs on after the title instead of under it
    h = '<b>' + (g.mode === 'cpu' || me != null ? 'Your turn' : sname(pos.side) + '’s turn') + '</b> ' + pips(pos.acts) + (me != null ? ' ' : '<br>');
    var caps = !pos.acts ? capsLine(g, pos.side) : '';
    if (S.hintBusy) h += 'Finding a hint<span class="ff-think"><b>.</b><b>.</b><b>.</b></span>';
    else if (S.hint && S.hint.n === g.log.length) h += 'Hint: <b class="ff-acc">' + esc(S.hint.a ? actText(S.hint.a) : 'end your turn') + '</b>';
    else if (S.pick && S.pick.kind === 'face') h += '<span class="ff-acc">Pick a facing</span> — tap an arrow' + (S.coarse || me != null ? '.' : ' (or Q W E A D Z X C).');
    else if (S.pick && S.pick.kind === 'cap') h += '<span class="ff-acc">Capture which?</span> Tap a marked piece.';
    else if (S.sel && S.sel.res) h += 'Bring in ' + esc(TYPES[S.sel.res].name) + ': <span class="ff-dim">tap a marked square on your back row.</span>';
    else if (S.sel) {
      var sp = pos.b[S.sel.sq], st = pt(sp), n = selActs().length;
      h += esc(TYPES[st].name) + (st === AIR && (S.sel.sq >> 3) === backRow(pos.side) ? ' — can drop anywhere marked.' : n ? ' — tap where it goes.' : ' — no move.');
      if (st >= ART) h += ' <span class="ff-dim">Tap it again to turn it.</span>';
    } else if (!S.legal.length) h += '<span class="ff-acc">No actions left</span> — end your turn.';
    else {
      var lose = opt('warn') ? pendingLoss(pos) : [], val = 0, hq = false;
      lose.forEach(function (c) { if (pt(c.v) === HQ) hq = true; val++; });
      if (caps) h += caps + '<br>';
      if (hq) h += '<span class="ff-warn">Your HQ falls if you end the turn now!</span>';
      else if (val) h += '<span class="ff-warn">' + val + ' piece' + (val > 1 ? 's' : '') + ' (!) lost if you end now.</span>';
      else if (!caps) h += '<span class="ff-dim">' + (pos.acts ? 'Act again, or end your turn.' : 'Tap a piece, or a reserve unit to bring it in.') + '</span>';
    }
    if (g.quiet >= QUIET - 10) h += '<br><span class="ff-dim">' + Math.ceil((QUIET - g.quiet) / 2) + ' turns each to a no-capture draw.</span>';
    return h;
  }
  function renderStatus() {
    S.status.innerHTML = statusHtml(null);
    var fc = S.face;
    [S.seats.top, S.seats.bot].forEach(function (st) {
      var me = +st.el.getAttribute('data-side');
      st.msg.innerHTML = fc ? statusHtml(me) : '';
      st.el.classList.toggle('turn', fc && !!S.game && !S.game.result && S.view == null && S.game.pos.side === me);
    });
  }
  function renderLog() {
    var g = S.game, h = '', cv = curView();
    if (!g || (g.turns.length === 1 && !g.turns[0].acts.length)) h = '<div class="ff-empty">No turns yet. Blue goes first.</div>';
    else {
      g.turns.forEach(function (tn, i) {
        if (!tn.acts.length && !tn.caps.length && !tn.post) return;
        var on = tn.post && cv === i + 1, rows = '';
        tn.caps.forEach(function (c) {
          rows += '<span class="ff-la x">✸ ' + (c.by === 'fire' ? 'shelled ' : 'took ') + iconHtml(c.v > 0 ? BLUE : RED, pt(c.v)) + sqName(c.sq) + '</span>';
        });
        tn.acts.forEach(function (x) { rows += '<span class="ff-la' + (x.cap ? ' c' : '') + '">' + iconHtml(tn.side, x.a.ty) + esc(actText(x.a).replace(TYPES[x.a.ty].short + ' ', '')) + '</span>'; });
        if (tn.early) rows += '<span class="ff-la e">ended</span>';
        if (!tn.post && !g.result) rows += '<span class="ff-la e">…</span>';
        h += '<button type="button" class="ff-tl' + (on ? ' on' : '') + '"' + (tn.post ? ' data-v="' + (i + 1) + '"' : ' disabled') + '><span class="ff-tn">' + (i + 1) + '</span><span class="ff-dot ' + (tn.side > 0 ? 'b' : 'r') + '"></span><span class="ff-ta">' + rows + '</span></button>';
      });
      if (g.result) h += '<div class="ff-rs">' + esc(g.result.winner === BLUE ? 'Blue wins' : g.result.winner === RED ? 'Red wins' : 'Draw') + ' · ' + esc(REASONS[g.result.reason]) + '</div>';
    }
    S.logEl.innerHTML = h;
    var L = S.logEl, o = S.view != null ? L.querySelector('.ff-tl.on') : null;
    if (S.phone) {
      // a strip: keep the reviewed turn, or the newest, in sight
      if (o) { if (o.offsetLeft + o.offsetWidth > L.scrollLeft + L.clientWidth || o.offsetLeft < L.scrollLeft) L.scrollLeft = o.offsetLeft - 8; }
      else L.scrollLeft = L.scrollWidth;
    } else if (o) { if (o.offsetTop + o.offsetHeight > L.scrollTop + L.clientHeight || o.offsetTop < L.scrollTop) L.scrollTop = o.offsetTop - L.clientHeight / 2; }
    else if (S.view == null) L.scrollTop = L.scrollHeight;
  }
  function canUndo() {
    var g = S.game;
    if (!g || g.result || !live() || S.anim || !g.log.length) return false;
    return g.mode === 'pvp' || g.sides.indexOf(g.human) >= 0;
  }
  // Face to face, each player takes back only their own last action (the other's Undo waits until they act).
  function canUndoSide(side) { var g = S.game; return canUndo() && g.sides[g.sides.length - 1] === side; }
  var PAD_SPECS = {
    one: [['undo', 'IC_UNDO', 'Undo', 'Undo (U)'], ['hint', 'IC_HINT', 'Hint', 'Hint (H)'], ['end', 'IC_DONE', 'End turn', 'End your turn (E)'],
      ['flip', 'IC_FLIP', 'Flip', 'Flip the board (F)'], ['resign', 'IC_FLAG', 'Quit', 'Resign or offer a draw']],
    face: [['undo', 'IC_UNDO', 'Undo', 'Undo your last action'], ['hint', 'IC_HINT', 'Hint', 'Hint'], ['end', 'IC_DONE', 'End turn', 'End your turn'],
      ['resign', 'IC_FLAG', 'Quit', 'Resign or agree a draw']],
    review: [['first', 'IC_FIRST', 'Start', 'Start of the game'], ['prev', 'IC_PREV', 'Back', 'Back a turn'], ['next', 'IC_NEXT', 'Next', 'Forward a turn'],
      ['live', 'IC_LAST', 'Game', 'Back to the game']]
  };
  var ICONS = null;
  function renderPads() {
    var g = S.game, l = live(), fc = S.face, kind = fc ? (l ? 'face' : 'review') : 'one';
    if (!ICONS) ICONS = { IC_UNDO: IC_UNDO, IC_HINT: IC_HINT, IC_DONE: IC_DONE, IC_FLIP: IC_FLIP, IC_FLAG: IC_FLAG, IC_FIRST: IC_FIRST, IC_PREV: IC_PREV, IC_NEXT: IC_NEXT, IC_LAST: IC_LAST };
    [S.seats.top, S.seats.bot].forEach(function (st) {
      var pad = st.pad, me = +st.el.getAttribute('data-side');
      if (pad.getAttribute('data-kind') !== kind) {
        pad.setAttribute('data-kind', kind);
        pad.innerHTML = PAD_SPECS[kind].map(function (x) {
          return '<button type="button" data-act="' + x[0] + '"' + (x[0] === 'end' ? ' class="end"' : '') + ' title="' + x[3] + '">' + ICONS[x[1]] + '<span>' + x[2] + '</span></button>';
        }).join('');
      }
      function dis(a, d) { var b = pad.querySelector('[data-act="' + a + '"]'); if (b) b.disabled = !!d; return b; }
      var cur = curView();
      if (kind === 'review') {
        dis('first', !g || cur <= 0); dis('prev', !g || cur <= 0); dis('next', !g || l); dis('live', !g || l);
        return;
      }
      var mine = !fc || (g && g.pos.side === me);
      dis('undo', fc ? !canUndoSide(me) : !canUndo());
      dis('hint', !(mine && canAct() && !S.hintBusy));
      var et = dis('end', !(mine && canAct() && g.pos.acts > 0));
      if (et) et.classList.toggle('go', !et.disabled && !S.legal.length);
      dis('resign', !(g && !g.result));
    });
    var navs = S.nav.querySelectorAll('button'), c2 = curView();
    navs[0].disabled = navs[1].disabled = !g || c2 <= 0;
    navs[2].disabled = navs[3].disabled = !g || l;
  }
  function syncHead() {
    var b = S.head.querySelector('[data-h="sound"]');
    b.innerHTML = S.snd.on ? IC_SND_ON : IC_SND_OFF;
    b.classList.toggle('on', S.snd.on);
    b.title = S.snd.on ? 'Sound on' : 'Sound off';
    b.setAttribute('aria-label', b.title);
  }
  // Seats: the bottom one is the player at the bottom of the board; face to face, the top one is turned round.
  function placeSeats() {
    var bs = bottomSide(), fc = seatMode() === 'face';
    S.seats.bot.el.setAttribute('data-side', bs);
    S.seats.top.el.setAttribute('data-side', -bs);
    if (fc !== S.face) { S.face = fc; S.root.classList.toggle('face', fc); layout(); }
  }
  function renderAll() {
    if (!S) return;
    S.legal = S.game && live() && !S.game.result ? legal(S.game) : [];
    placeSeats();
    renderBoard(); renderBars(); renderStatus(); renderLog(); renderPads();
  }
  function say(t) { if (S && S.liveEl) S.liveEl.textContent = t; }

  // ---- effects ----
  function ghost(sq, v, kind) {
    if (!S || S.rm) return;
    var rc = cellOf(sq), el = document.createElement('div');
    el.className = 'ff-ghost ' + (v > 0 ? 'b' : 'r') + ' ' + (kind || '');
    el.style.left = (rc[1] * 12.5) + '%'; el.style.top = (rc[0] * 12.5) + '%';
    var sp = '', gl = kind === 'fire' ? '*#*+*#' : 'x+x+';
    for (var i = 0; i < gl.length; i++) {
      var a = (i / gl.length) * Math.PI * 2 + Math.random() * 0.6, d = 16 + Math.random() * 20;
      sp += '<b style="--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d) + 'px">' + gl[i] + '</b>';
    }
    el.innerHTML = '<div class="ff-pc">' + pieceSvg(v, rotView()) + '</div>' + sp;
    S.fxEl.appendChild(el);
    setTimeout(function () { el.remove(); }, 900);
  }
  function burst() {
    if (!S || S.rm) return;
    var wrap = document.createElement('div'), h = '', gl = '*+x#@%&o';
    wrap.className = 'ff-burst';
    for (var i = 0; i < 26; i++) {
      var a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 110;
      h += '<i class="c' + (i % 4) + '" style="--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d) + 'px;animation-delay:' + Math.round(Math.random() * 250) + 'ms">' + gl[i % gl.length] + '</i>';
    }
    wrap.innerHTML = h;
    S.fxEl.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 1700);
  }
  function shakeStatus() {
    var el = S.face && S.game ? seatFor(S.game.pos.side).msg : S.status;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }
  // the new mover's bar flashes in their color (no click needed)
  function pulseTurn() {
    if (!S || !S.game || S.game.result || S.rm) return;
    var st = seatFor(S.game.pos.side);
    st.el.classList.remove('pulse'); void st.el.offsetWidth; st.el.classList.add('pulse');
    clearTimeout(S.pulseT);
    S.pulseT = setTimeout(function () { if (S) { S.seats.top.el.classList.remove('pulse'); S.seats.bot.el.classList.remove('pulse'); } }, 1300);
  }

  // Slide / drop / turn the acting piece, then call done.
  function animateAction(a, done) {
    var step = opt('fast') ? 110 : 200;
    if (S.rm || a.k === 2) { if (a.k === 2) S.enter = a.t; done(); return; }
    var el = pieceEl(a.f);
    if (!el || !el.animate) { done(); return; }
    S.anim = true;
    var fin = false;
    function end() { if (fin) return; fin = true; if (S) S.anim = false; done(); }
    try {
      var ptr = el.querySelector('.ff-ptr');
      if (a.k === 1 || (a.d >= 0 && ptr)) {
        var from = (pdir(S.game.pos.b[a.f]) * 45 + rotView()) % 360, to = (a.d * 45 + rotView()) % 360, diff = ((to - from + 540) % 360) - 180;
        ptr.animate([{ transform: 'rotate(' + from + 'deg)' }, { transform: 'rotate(' + (from + diff) + 'deg)' }], { duration: step, fill: 'forwards', easing: 'ease-in-out' });
      }
      if (a.k === 1) { setTimeout(end, step + 20); return; }
      var r0 = cellOf(a.f), r1 = cellOf(a.t), drop = cheb(a.f, a.t) > 2 || (a.ty === AIR && (a.f >> 3) === backRow(S.game.pos.side) && cheb(a.f, a.t) > 1);
      var p0 = { left: (r0[1] * 12.5) + '%', top: (r0[0] * 12.5) + '%' }, p1 = { left: (r1[1] * 12.5) + '%', top: (r1[0] * 12.5) + '%' };
      el.classList.add('moving');
      var frames = drop ? [Object.assign({ transform: 'scale(1)' }, p0), Object.assign({ transform: 'scale(1.45)', offset: 0.5 }, { left: ((r0[1] + r1[1]) / 2 * 12.5) + '%', top: ((r0[0] + r1[0]) / 2 * 12.5 - 4) + '%' }), Object.assign({ transform: 'scale(1)' }, p1)] : [p0, p1];
      var an = el.animate(frames, { duration: drop ? step * 2.6 : step * (cheb(a.f, a.t) > 1 ? 1.4 : 1), easing: 'ease-in-out', fill: 'forwards' });
      an.onfinish = end;
      setTimeout(end, (drop ? step * 2.6 : step * 1.4) + 120);
    } catch (e) { end(); }
  }

  // ---- playing ----
  function commit(a) {
    var g = S.game, side = g.pos.side;
    clearSel(); S.hint = null;
    S.anim = true;
    renderBoard();
    S.anim = false;
    animateAction(a, function () {
      if (!S || S.game !== g) return;
      var r = play(g, encode(a));
      if (!r) { renderAll(); return; }
      persist();
      afterAction(a, r, side);
    });
  }
  function afterAction(a, r, side) {
    var g = S.game;
    renderAll();
    if (r.cap) { ghost(a.x, r.cap, 'inf'); sfx('cap'); if (Cade.haptic) Cade.haptic(8); }
    else sfx(a.k === 2 ? 'in' : a.k === 1 ? 'turn' : a.ty === AIR && cheb(a.f, a.t) > 1 ? 'drop' : 'move');
    say(sname(side) + ': ' + actText(a));
    if (g.result) { finish(); return; }
    if (r.ended) afterTurn(r.caps);
  }
  function afterTurn(caps) {
    var g = S.game;
    clearSel(); S.hint = null;
    renderAll();
    if (caps && caps.length) {
      caps.forEach(function (c, i) { setTimeout(function () { if (S && S.game === g) ghost(c.sq, c.v, c.by); }, i * 90); });
      sfx(caps.some(function (c) { return c.by === 'fire'; }) ? 'boom' : 'cap');
      if (Cade.haptic) Cade.haptic(12);
      say(caps.length + ' piece' + (caps.length > 1 ? 's' : '') + ' captured as the turn begins');
    }
    if (g.result) { setTimeout(function () { if (S && S.game === g) finish(); }, caps && caps.length ? 450 : 0); return; }
    pulseTurn();
    if (g.mode === 'pvp') { if (!(caps && caps.length)) sfx('hand'); }
    else maybeThink();
  }
  function finish() {
    var g = S.game;
    if (!g.recorded) {
      var info = recordResult(S.stats, g, { mode: g.mode, level: g.level, human: g.human });
      g.recorded = true; g.last = info;
      persistStats(); persist();
    }
    var r = g.result, mine = g.mode === 'cpu' ? (r.winner === g.human ? 'w' : r.winner ? 'l' : 'd') : r.winner ? 'w' : 'd';
    setTimeout(function () { if (S && S.game === g) { sfx(mine === 'w' ? 'win' : mine === 'l' ? 'lose' : 'draw'); if (mine === 'w') burst(); } }, 150);
    say(resultText(g));
    renderAll();
    S.resT = setTimeout(function () { if (S && S.game === g && g.result && !S.card) showCard('result'); }, 900);
  }
  function endTurnNow() {
    if (!canAct() || S.game.pos.acts < 1) { shakeStatus(); return; }
    var r = endTurn(S.game);
    if (!r) return;
    persist();
    sfx('click');
    afterTurn(r.caps);
  }

  function tapSquare(sq) {
    if (!S || !S.game) return;
    var g = S.game;
    if (S.view != null) { navTo(null); return; }
    if (g.result || S.anim || Date.now() < S.spinUntil) return;
    if (!humanTurn() || S.thinking || S.cpuQ) { shakeStatus(); return; }
    S.snd.ensure();
    var pos = g.pos, v = pos.b[sq], own = v * pos.side > 0, a;
    if (S.pick) {
      if (S.pick.kind === 'cap') {
        a = S.pick.opts.filter(function (x) { return x.x === sq; })[0];
        if (a) { commit(a); return; }
      }
      var turning = S.pick.kind === 'face' && S.pick.opts[0].k === 1;
      S.pick = null;
      if (turning && S.sel && S.sel.sq === sq) { S.sel = null; renderAll(); return; }
      if (!own && !(S.sel && selActs().some(function (x) { return x.t === sq; }))) { S.sel = null; renderAll(); return; }
    }
    if (own && S.sel && S.sel.sq === sq) {
      if (pt(v) >= ART) {
        var rots = S.legal.filter(function (x) { return x.k === 1 && x.f === sq; });
        if (rots.length) { S.pick = { kind: 'face', at: sq, opts: rots }; sfx('sel'); renderAll(); return; }
      }
      S.sel = null; renderAll(); return;
    }
    if (own && pos.used.indexOf(sq) < 0) {
      S.sel = { sq: sq }; S.pick = null;
      sfx('sel');
      renderAll();
      if (!selActs().length && !S.legal.some(function (x) { return x.k === 1 && x.f === sq; })) shakeStatus();
      return;
    }
    if (own) { toast('That piece has already acted this turn'); S.sel = null; renderAll(); return; }
    if (S.sel) {
      var opts = selActs().filter(function (x) { return x.t === sq; });
      if (!opts.length) { S.sel = null; sfx('bad'); renderAll(); return; }
      if (opts[0].k === 0 && opts[0].ty >= ART) { S.pick = { kind: 'face', at: sq, opts: opts }; sfx('sel'); renderAll(); return; }
      if (opts.length === 1) { commit(opts[0]); return; }
      S.pick = { kind: 'cap', at: sq, opts: opts };
      sfx('sel'); renderAll();
      return;
    }
    sfx('bad'); shakeStatus();
  }
  function pickFacing(d) {
    if (!S.pick || S.pick.kind !== 'face') return;
    var a = S.pick.opts.filter(function (x) { return x.d === d; })[0];
    if (a) commit(a);
  }
  function pickReserve(t) {
    if (!canAct()) { shakeStatus(); return; }
    var pos = S.game.pos;
    if (!pos.res[ri(pos.side, t)]) return;
    if (S.sel && S.sel.res === t) { clearSel(); renderAll(); return; }
    S.sel = { res: t }; S.pick = null;
    if (!selActs().length) { toast('No free square on your back row'); S.sel = null; }
    sfx('sel');
    renderAll();
  }

  // ---- the computer: a Worker built from this file (search off the main thread) ----
  function makeWorker() {
    if (S.worker || S.noWorker) return S.worker;
    try {
      S.worker = new Worker(WORKER_URL);
      S.worker.onmessage = function (e) { onEngine(e.data || {}); };
      S.worker.onerror = function () { killWorker(); S.noWorker = true; var p = S.pending; S.pending = {}; for (var k in p) runLocal(p[k]); };
    } catch (e) { S.worker = null; S.noWorker = true; }
    return S.worker;
  }
  function killWorker() { if (S && S.worker) { try { S.worker.terminate(); } catch (e) {} S.worker = null; } }
  function ask(msg, cb) {
    var id = ++S.reqId;
    msg.id = id; msg.log = S.game.log.slice();
    S.pending[id] = { msg: msg, cb: cb, gid: S.game.id, n: S.game.log.length };
    var w = makeWorker();
    if (w) { try { w.postMessage(msg); return; } catch (e) { S.noWorker = true; } }
    runLocal(S.pending[id]);
  }
  function runLocal(p) {
    // no Worker: a shorter search on the page, after the board has painted
    setTimeout(function () {
      if (!S || !S.pending[p.msg.id]) return;
      var m = Object.assign({}, p.msg, { time: Math.min(900, levelOf(p.msg.level).time) });
      var r;
      try { r = handle(m); } catch (e) { r = { id: m.id, error: String(e) }; }
      onEngine(r);
    }, 30);
  }
  function onEngine(r) {
    if (!S) return;
    var p = S.pending[r.id];
    if (!p) return;
    delete S.pending[r.id];
    if (!S.game || S.game.id !== p.gid || S.game.log.length !== p.n) return;
    p.cb(r);
  }
  function cancelThink() {
    if (!S) return;
    var busy = Object.keys(S.pending).length > 0;
    S.pending = {}; S.thinking = false; S.hintBusy = false; S.heldReply = null; S.cpuQ = null;
    clearTimeout(S.cpuT);
    if (busy) killWorker();
  }
  function maybeThink() {
    if (!S || !S.game || S.thinking || S.anim || S.card || S.view != null) return;
    var g = S.game;
    if (g.result || g.mode !== 'cpu' || g.pos.side === g.human) return;
    if (S.cpuQ) { cpuStep(); return; }
    S.thinking = true;
    renderBars(); renderStatus(); renderPads();
    ask({ level: g.level, seed: (g.id * 7919 + g.log.length * 104729 + (Date.now() & 0xffff)) >>> 0 }, function (r) {
      if (!S) return;
      if (Cade.isMinimized && Cade.isMinimized(S.panel)) { S.heldReply = r; return; }
      startCpu(r);
    });
  }
  function startCpu(r) {
    var g = S.game;
    S.thinking = false;
    var seq = r && !r.error && Array.isArray(r.seq) ? r.seq : null;
    if (!seq || !seq.length) { var l = legal(g); seq = l.length ? [encode(l[0])] : []; }
    S.cpuQ = seq.slice();
    renderAll();
    S.cpuT = setTimeout(cpuStep, opt('fast') ? 120 : 260);
  }
  function cpuStep() {
    if (!S || !S.cpuQ) return;
    var g = S.game;
    if (S.card || S.view != null) return;            // resumes from closeCard / navTo
    if (Cade.isMinimized && Cade.isMinimized(S.panel)) return;
    if (g.result || g.pos.side === g.human) { S.cpuQ = null; renderAll(); return; }
    if (!S.cpuQ.length) {
      S.cpuQ = null;
      if (g.pos.acts > 0) { var e = endTurn(g); persist(); afterTurn(e.caps); }
      else renderAll();
      return;
    }
    var code = S.cpuQ.shift(), a = findAct(legal(g), code), side = g.pos.side;
    if (!a) { S.cpuQ = []; cpuStep(); return; }
    animateAction(a, function () {
      if (!S || S.game !== g) return;
      var r = play(g, code);
      if (!r) { S.cpuQ = []; cpuStep(); return; }
      persist();
      if (r.ended || g.result) S.cpuQ = null;
      afterAction(a, r, side);
      if (S && S.cpuQ) { renderAll(); S.cpuT = setTimeout(cpuStep, opt('fast') ? 260 : 560); }
    });
  }
  function hint() {
    if (!canAct() || S.hintBusy) return;
    var g = S.game;
    if (S.hint && S.hint.n === g.log.length) return;
    S.hintBusy = true;
    clearSel();
    renderStatus(); renderPads();
    ask({ hint: true, time: 1500, seed: 7 }, function (r) {
      S.hintBusy = false;
      var a = r && r.seq && r.seq.length ? findAct(legal(g), r.seq[0]) : null;
      S.hint = { n: g.log.length, a: a };
      g.hints++; persist();
      sfx('hint');
      renderAll();
    });
  }
  function undoMove() {
    var g = S.game;
    if (!canUndo()) return;
    cancelThink();
    var log = g.log.slice(), sides = g.sides.slice();
    if (g.mode === 'pvp') { log.pop(); sides.pop(); }
    else {
      while (sides.length && sides[sides.length - 1] !== g.human) { log.pop(); sides.pop(); }
      log.pop(); sides.pop();
    }
    var ng = replay(log);
    if (!ng) return;
    ['mode', 'level', 'human', 'id', 't', 'hints', 'seat'].forEach(function (k) { ng[k] = g[k]; });
    ng.undos = (g.undos || 0) + 1;
    var turned = ng.pos.side !== g.pos.side;
    S.game = ng; S.view = null; clearSel(); S.hint = null;
    persist(); sfx('click');
    renderAll();
    if (turned) pulseTurn();
    maybeThink();
  }
  function navTo(v) {
    var g = S.game;
    if (!g) return;
    var n = doneTurns();
    if (v != null) v = Math.max(0, Math.min(n, v));
    if (v === n && !g.result) v = null;
    if (v != null && v === n && g.result) v = n;
    S.view = v;
    clearSel();
    renderAll();
    if (v == null) maybeThink();
  }
  function flip() { S.flip = !S.flip; clearSel(); renderAll(); sfx('click'); }

  function startGame(o) {
    cancelThink();
    clearTimeout(S.resT);
    var g = newGame();
    g.mode = o.mode === 'pvp' ? 'pvp' : 'cpu';
    g.level = levelOf(o.level).id;
    g.human = o.color === 'r' ? RED : o.color === 'x' ? (Math.random() < 0.5 ? BLUE : RED) : BLUE;
    g.id = (S.game ? S.game.id || 0 : 0) + 1;
    g.t = 0; g.undos = 0; g.hints = 0; g.seat = SEATS[o.seat] ? o.seat : 'pass'; g.recorded = false;
    S.game = g; S.view = null; S.flip = false; clearSel(); S.hint = null;
    var p = S.prefs;
    p.mode = g.mode; if (g.mode === 'cpu') { p.level = g.level; p.color = o.color; } else p.seat = g.seat;
    persistPrefs(); persist();
    showCard(null);
    sfx('click');
    maybeThink();
  }
  function rematch() {
    var g = S.game;
    startGame({ mode: g.mode, level: g.level, color: g.mode === 'cpu' ? (g.human === BLUE ? 'r' : 'b') : 'b', seat: g.seat });
  }
  function resign() {
    var g = S.game;
    if (!g || g.result) return;
    cancelThink();
    var who = g.mode === 'cpu' ? g.human : S.cardSide != null ? S.cardSide : g.pos.side;
    endGame(g, -who, 'resign');
    persist(); showCard(null); finish();
  }
  function offerDraw() {
    var g = S.game;
    if (!g || g.result) return;
    if (g.mode === 'cpu') {
      var ok = g.turns.length >= 16 && standing(g.pos, -g.human) <= 60;
      if (!ok) { toast(g.turns.length < 16 ? 'CPU: too early for a draw — play on!' : 'CPU declines the draw', 2000); showCard(null); return; }
    }
    cancelThink();
    endGame(g, 0, 'agreed');
    persist(); showCard(null); finish();
  }

  // ---- cards ----
  function chip(attr, val, on, label, extra) {
    return '<button type="button" class="ff-cp' + (on ? ' on' : '') + '" data-' + attr + '="' + val + '">' + label + (extra || '') + '</button>';
  }
  function levelRec(i) { var l = S.stats.lv[i]; return l.w + l.l + l.d ? ' <i>' + l.w + '-' + l.l + (l.d ? '-' + l.d : '') + '</i>' : ''; }
  function legend() {
    var h = '<div class="ff-legend">';
    [[HQ, 'HQ — capture it to win'], [INF, 'Infantry — points at the enemy'], [ARM, 'Armored infantry — moves 2'], [AIR, 'Airborne — drops in from the back row'],
      [ART, 'Artillery — the arrow shows where it fires'], [AART, 'Armored artillery — moves 2'], [HART, 'Heavy artillery — fires 3']].forEach(function (x) {
      h += '<span>' + iconHtml(BLUE, x[0]) + esc(x[1]) + '</span>';
    });
    return h + '<span class="ff-lg2"><b>●</b> dots: squares it moves · <b>★</b> stars: how far it fires</span></div>';
  }
  var SEAT_TIPS = {
    pass: 'Hand the device over each turn. The board turns to face whoever is playing.',
    face: 'Lay the device flat between you. Red’s half of the screen is upside down, facing Red, and each of you has your own Undo, Hint and End turn.',
    side: 'Blue plays from the bottom, Red from the top, and nothing turns.'
  };
  function cardHtml(kind) {
    var g = S.game, m = S.menu, h = '';
    if (kind === 'menu') {
      var resume = g && !g.result && S.cardBack;
      h = '<div class="ff-title">FLANK &amp; FIRE</div>' +
        '<div class="ff-tagline">' + iconHtml(BLUE, INF) + iconHtml(BLUE, ART) + iconHtml(BLUE, HQ) + '<span>flank their infantry · shell their lines · take their HQ</span></div>' +
        '<div class="ff-sec"><div class="ff-h">Opponent</div><div class="ff-cps">' +
        chip('mode', 'cpu', m.mode === 'cpu', 'vs CPU') + chip('mode', 'pvp', m.mode === 'pvp', '2 players · one device') + '</div></div>';
      if (m.mode === 'cpu') {
        h += '<div class="ff-sec"><div class="ff-h">Level</div><div class="ff-cps">';
        LEVELS.forEach(function (L) { h += chip('level', L.id, m.level === L.id, L.id + ' ' + L.name, levelRec(L.id)); });
        h += '</div></div><div class="ff-sec"><div class="ff-h">You play</div><div class="ff-cps">' +
          chip('color', 'b', m.color === 'b', '<span class="ff-sw b"></span>Blue · first') + chip('color', 'r', m.color === 'r', '<span class="ff-sw r"></span>Red') +
          chip('color', 'x', m.color === 'x', '? Random') + '</div></div>';
      } else {
        h += '<div class="ff-sec"><div class="ff-h">How you sit</div><div class="ff-cps">' +
          chip('seat', 'pass', m.seat === 'pass', 'Pass the device') + chip('seat', 'face', m.seat === 'face', 'Face to face') +
          chip('seat', 'side', m.seat === 'side', 'Side by side') + '</div>' +
          '<p class="ff-tip">' + SEAT_TIPS[m.seat] + '</p></div>';
      }
      h += '<div class="ff-btns">' + (resume ? '<button type="button" class="ff-go alt" data-act="close">Resume</button>' : g ? '<button type="button" class="ff-go alt" data-act="close">See board</button>' : '') +
        '<button type="button" class="ff-go" data-act="start">' + (resume ? 'New game' : 'Play') + '</button></div>' +
        '<div class="ff-foot"><button type="button" class="ff-lnk" data-act="stats">Records</button>' +
        '<button type="button" class="ff-lnk" data-act="help">How to play</button>' +
        '<button type="button" class="ff-lnk" data-act="prefs">Settings</button>' +
        (resume ? '<button type="button" class="ff-lnk" data-act="confirm">Resign / draw…</button>' : '') + '</div>';
    } else if (kind === 'help') {
      h = '<div class="ff-title">HOW TO PLAY</div>' +
        '<p><b>Goal:</b> capture the enemy HQ.</p>' +
        '<p><b>Your turn.</b> First, captures you set up happen by themselves: your artillery destroys every enemy still in its fire, and free infantry finish any capture left in place. Then take up to <b>3 actions</b>: move a piece, bring one in from reserve onto an empty square of your back row, or turn an artillery. Each piece acts once. <b>End turn</b> stops early.</p>' +
        '<p><b>Moving.</b> Every piece steps one square any way. Armored pieces (two dots) may go two in a straight line. Nothing moves into or through enemy fire (hatched squares), or over another piece. <b>Airborne</b> standing on your back row may drop onto any empty square.</p>' +
        '<p><b>Artillery</b> (squares) fires the way its arrow points, as many squares as it has stars, straight through pieces. It may face any way after moving; turning in place costs an action.</p>' +
        '<p><b>Infantry</b> side by side with an enemy infantry (not diagonally) are <b>engaged</b>: a standoff, shown by a link. A second infantry arriving beside an engaged enemy <b>captures</b> it. One free infantry beside an artillery captures it, unless it stands right in front of it. An infantry that arrives beside a free enemy infantry must engage it instead of capturing. One capture per move.</p>' +
        '<p><b>Zone of control:</b> an infantry beside an enemy infantry can’t step to another square beside one.</p>' +
        '<p><b>The HQ</b> falls to two free infantry beside it, or to fire it can’t step out of. HQs never capture.</p>' +
        '<p><b>Draw:</b> no legal action, the same position three times, 30 turns each with no capture, or agreement.</p>' +
        legend() +
        '<div class="ff-keys"><span><b>Tap</b> a piece, then a marked square. Artillery: then tap an arrow to face. Tap a selected artillery again to turn it.</span>' +
        '<span><b>Tap a reserve chip</b>, then a square on your back row.</span>' +
        '<span>Marks: <b>!</b> lost if you end now · <b>◎</b> yours to take next turn (either can be turned off in Settings).</span>' +
        '<span><b>Arrows</b> + <b>Enter</b> play · <b>E</b> end turn · <b>U</b> undo · <b>H</b> hint · <b>F</b> flip · <b>N</b> menu · <b>1–6</b> reserves · <b>Q W E A D Z X C</b> face</span></div>' +
        '<div class="ff-btns"><button type="button" class="ff-go" data-act="close">Got it</button></div>';
    } else if (kind === 'result') {
      var r = g.result, info = g.last || {}, title, sub = resultText(g).replace(/^[^—]*— /, ''), turns = Math.ceil(g.turns.length / 2);
      if (g.mode === 'cpu') title = r.winner === g.human ? 'VICTORY' : r.winner ? 'DEFEAT' : 'DRAW';
      else title = r.winner ? sname(r.winner).toUpperCase() + ' WINS' : 'DRAW';
      h = '<div class="ff-title">' + title + '</div><div class="ff-sub">' + esc(sub) + '</div>' +
        '<div class="ff-big">' + turns + ' <small>turn' + (turns === 1 ? '' : 's') + ' each</small></div>';
      var notes = [];
      if (g.mode === 'cpu') {
        var l = S.stats.lv[g.level];
        notes.push(levelOf(g.level).name + ': ' + l.w + ' won · ' + l.l + ' lost · ' + l.d + ' drawn');
        if (g.undos || g.hints) notes.push(g.undos + ' undo' + (g.undos === 1 ? '' : 's') + ' · ' + g.hints + ' hint' + (g.hints === 1 ? '' : 's'));
      } else notes.push('Blue ' + S.stats.pvp.b + ' · Red ' + S.stats.pvp.r + ' · drawn ' + S.stats.pvp.d);
      h += notes.map(function (t) { return '<div class="ff-note">' + esc(t) + '</div>'; }).join('');
      if (info.newStreak) h += '<div class="ff-new">NEW BEST STREAK · ' + S.stats.bestStreak + ' WINS IN A ROW</div>';
      else if (info.fast) h += '<div class="ff-new">FASTEST WIN AT THIS LEVEL</div>';
      var next = g.mode === 'cpu' && info.won && g.level < 4;
      h += '<div class="ff-btns"><button type="button" class="ff-go alt" data-act="review">Review</button>' +
        (next ? '<button type="button" class="ff-go alt" data-act="next">Next level</button>' : '') +
        '<button type="button" class="ff-go" data-act="rematch">Rematch</button></div>' +
        '<div class="ff-foot"><button type="button" class="ff-lnk" data-act="menu">New game…</button><button type="button" class="ff-lnk" data-act="stats">Records</button></div>';
    } else if (kind === 'stats') {
      var st = S.stats, rows = '<b>level        won lost drawn  fastest</b>\n';
      LEVELS.forEach(function (L) {
        var lv = st.lv[L.id], line = pad(L.id + ' ' + L.name, 12) + lpad(lv.w, 4) + lpad(lv.l, 5) + lpad(lv.d, 6) + lpad(lv.fast ? lv.fast + ' tn' : '-', 9);
        rows += (lv.w ? '<span class="g">' + line + '</span>' : lv.w + lv.l + lv.d ? line : '<i>' + line + '</i>') + '\n';
      });
      h = '<div class="ff-title">RECORDS</div><pre class="ff-tab">' + rows + '</pre>' +
        '<div class="ff-note">win streak ' + st.streak + ' · best ' + st.bestStreak + ' · games ' + st.games + '</div>' +
        '<div class="ff-note">2 players: ' + st.pvp.n + ' games · Blue ' + st.pvp.b + ' · Red ' + st.pvp.r + ' · drawn ' + st.pvp.d + '</div>' +
        '<div class="ff-btns"><button type="button" class="ff-go" data-act="back">Back</button></div>' +
        '<div class="ff-foot">' + (S.resetArm ? '<span class="ff-ask">Erase all records?</span><span><button type="button" class="ff-lnk danger" data-act="reset-yes">Erase</button> <button type="button" class="ff-lnk" data-act="reset-no">Keep</button></span>'
          : '<span></span><button type="button" class="ff-lnk" data-act="reset">Reset records</button>') + '</div>';
    } else if (kind === 'confirm') {
      var quitter = S.cardSide != null ? S.cardSide : g.pos.side;
      h = '<div class="ff-title">' + (g.mode === 'pvp' && S.cardSide != null ? sname(quitter).toUpperCase() + ': END GAME?' : 'END GAME?') + '</div>' +
        '<p class="ff-sub">' + (g.mode === 'cpu' ? 'Resigning counts as a loss. The CPU agrees to a draw only when it is not ahead.' : 'Resigning hands the game to ' + sname(-quitter) + '. A draw ends it level.') + '</p>' +
        '<div class="ff-btns"><button type="button" class="ff-go alt" data-act="draw">' + (g.mode === 'cpu' ? 'Offer draw' : 'Agree a draw') + '</button>' +
        '<button type="button" class="ff-go danger" data-act="resign-yes">Resign</button></div>' +
        '<div class="ff-btns"><button type="button" class="ff-go alt" data-act="back">Keep playing</button></div>';
    }
    return '<div class="ff-card ff-k-' + kind + '" role="dialog" aria-label="' + kind + '">' + h + '</div>';
  }
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function lpad(s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; }
  function showCard(kind, back) {
    if (!S) return;
    if (kind && kind !== S.card && kind !== 'stats' && kind !== 'help' && kind !== 'confirm') S.cardFrom = null;
    if (kind === 'menu') {
      if (!S.card || S.card !== 'menu') {
        var p = S.prefs;
        S.menu = { mode: p.mode, level: p.level, color: p.color, seat: p.seat };
      }
      S.cardBack = back !== false && !!(S.game && !S.game.result);
    }
    S.card = kind || null;
    S.root.classList.toggle('dim', !!kind);
    if (kind !== 'confirm') S.cardSide = null;
    // face to face, a card one player opened from their own pad faces them
    S.ovl.classList.toggle('up', !!(kind && S.face && S.cardSide != null && S.cardSide !== bottomSide()));
    if (!kind) { S.cardFrom = null; S.ovl.style.display = 'none'; S.ovl.innerHTML = ''; renderAll(); return; }
    S.ovl.innerHTML = cardHtml(kind);
    S.ovl.style.display = '';
    S.ovl.scrollTop = 0;
    renderAll();
    if (!S.coarse) { var f = S.ovl.querySelector('.ff-go:last-of-type') || S.ovl.querySelector('.ff-go'); if (f && kind !== 'menu') { try { f.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function closeCard() {
    if (!S) return;
    var from = S.cardFrom;
    S.cardFrom = null;
    if (from) { showCard(from, S.cardBack); return; }
    if (S.card === 'menu' && !S.game) return;   // nothing to go back to
    showCard(null);
    maybeThink();
  }

  // ---- keys ----
  var FACE_KEYS = { w: 0, e: 1, d: 2, c: 3, x: 4, z: 5, a: 6, q: 7 };
  function onKey(e) {
    if (!S) return;
    if (!S.panel.isConnected) { teardown(); return; }
    if (Cade.isMinimized && Cade.isMinimized(S.panel)) return;
    var t = e.target;
    if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (t && t.isContentEditable && !S.panel.contains(t)) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z')) { if (!S.card) { e.preventDefault(); undoMove(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key, kl = k.length === 1 ? k.toLowerCase() : k, onBtn = t && t.tagName === 'BUTTON' && S.panel.contains(t);
    if (k === 'Escape') {
      e.preventDefault();
      if (S.card) { if (S.card === 'result') showCard(null); else closeCard(); if (!S.card) maybeThink(); }
      else if (S.pick || S.sel) { clearSel(); renderAll(); }
      else if (S.view != null) navTo(null);
      else closePanel();
      return;
    }
    if (S.card) {
      if ((k === 'Enter' || k === ' ') && !onBtn) {
        if (S.card === 'menu') { e.preventDefault(); startFromMenu(); }
      }
      return;
    }
    var handled = true;
    if (S.pick && S.pick.kind === 'face' && FACE_KEYS.hasOwnProperty(kl)) {
      var vd = FACE_KEYS[kl], d = S.flipped ? (vd + 4) % 8 : vd;
      if (S.pick.opts.some(function (x) { return x.d === d; })) pickFacing(d); else sfx('bad');
    } else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      if (S.cursor == null) { var at = S.sel && S.sel.sq != null ? S.sel.sq : -1; if (at < 0) { for (var q = 0; q < 64; q++) if (S.game && S.game.pos.b[q] * S.game.pos.side > 0) { at = q; break; } } var rc = at >= 0 ? cellOf(at) : [7, 0]; S.cursor = rc[0] * 8 + rc[1]; }
      else {
        var r = S.cursor >> 3, c = S.cursor & 7;
        if (k === 'ArrowLeft') c = Math.max(0, c - 1); else if (k === 'ArrowRight') c = Math.min(7, c + 1);
        else if (k === 'ArrowUp') r = Math.max(0, r - 1); else r = Math.min(7, r + 1);
        S.cursor = r * 8 + c;
      }
      S.kbd = true; renderBoard();
    } else if ((k === 'Enter' || k === ' ') && !onBtn) {
      if (S.cursor == null) { S.kbd = true; S.cursor = 56; renderBoard(); }
      else tapSquare(sqOfCell(S.cursor >> 3, S.cursor & 7));
    }
    else if (kl === 'e') endTurnNow();
    else if (kl === 'u' || k === 'Backspace') undoMove();
    else if (kl === 'h' || k === '?') hint();
    else if (kl === 'f') flip();
    else if (kl === 'n' || kl === 'm') showCard('menu');
    else if (k >= '1' && k <= '6') pickReserve(+k + 1);
    else if (k === ',' || k === '<' || k === 'PageUp') navTo(curView() - 1);
    else if (k === '.' || k === '>' || k === 'PageDown') navTo(curView() + 1);
    else if (k === 'Home') navTo(0);
    else if (k === 'End') navTo(null);
    else handled = false;
    if (handled) e.preventDefault();
  }
  function startFromMenu() {
    var m = S.menu;
    startGame({ mode: m.mode, level: m.level, color: m.color, seat: m.seat });
  }

  // ---- layout ----
  function layout() {
    if (!S) return;
    var vw = window.innerWidth || 800, vh = window.innerHeight || 600, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw <= 640, solo = S.panel.classList.contains('cade-solo-panel');
    S.phone = phone;
    S.root.classList.toggle('phone', phone);
    S.coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    var r = S.panel.getBoundingClientRect(), top = Math.min(Math.max(0, r.top || 50), 120), sz, padH = S.coarse ? 58 : 48;
    if (S.face) {
      // two seats: bar, message and pad each side of the board
      var seats = 2 * (34 + 50 + padH) + 16;
      sz = Math.min(phone ? vw - 34 : solo ? 620 : 480, vh - top - seats - 50, phone ? 9999 : vw - 300);
    } else if (phone) sz = Math.min(vw - 34, vh - top - (40 + 2 * 36 + 92 + (S.coarse ? 60 : 50) + 40));
    else sz = Math.min(solo ? 620 : 480, vh - top - (40 + 2 * 38 + 56 + 40), vw - 300);
    sz = Math.max(240, Math.floor(sz / 8) * 8);
    S.root.style.setProperty('--ff-sz', sz + 'px');
  }

  // ---- open / close ----
  function teardown() {
    if (!S) return;
    var s = S;
    S = null;
    clearTimeout(s.cpuT); clearTimeout(s.resizeT); clearTimeout(s.resT); clearTimeout(s.pulseT);
    if (s.offPrefs) { try { s.offPrefs(); } catch (e) {} }
    if (s.worker) { try { s.worker.terminate(); } catch (e) {} }
    document.removeEventListener('keydown', s.onKey, true);
    window.removeEventListener('resize', s.onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    s.snd.close();
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
    try { if (!(window.matchMedia && matchMedia('(pointer: coarse)').matches)) Cade.editor.focus(); } catch (e) {}
  }

  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    var seat = function (w) { return '<div class="ff-seat ' + w + '"><div class="ff-bar"></div><div class="ff-msg"></div><div class="ff-pad"></div></div>'; };
    var body = '<div class="ff">' +
      '<div class="ff-main">' + seat('top') +
      '<div class="ff-stage"><div class="ff-board"></div><div class="ff-links"></div><div class="ff-pcs"></div><div class="ff-fx"></div></div>' +
      seat('bot') + '</div>' +
      '<div class="ff-side"><div class="ff-status" aria-live="polite"></div><div class="ff-log"></div>' +
      '<div class="ff-nav"><button type="button" data-nav="first" title="Start (Home)" aria-label="Start of the game">' + IC_FIRST + '</button>' +
      '<button type="button" data-nav="prev" title="Back a turn (,)" aria-label="Previous turn">' + IC_PREV + '</button>' +
      '<button type="button" data-nav="next" title="Forward a turn (.)" aria-label="Next turn">' + IC_NEXT + '</button>' +
      '<button type="button" data-nav="last" title="Back to the game (End)" aria-label="Back to the game">' + IC_LAST + '</button></div></div>' +
      '<div class="ff-ovl" style="display:none"></div><div class="ff-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '⚑ ' + NAME, body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'ff-hb';
    hb.innerHTML = '<button type="button" data-h="menu" title="New game (N)" aria-label="New game">' + IC_MENU + '</button>' +
      '<button type="button" data-h="help" title="How to play" aria-label="How to play">' + IC_HELP + '</button>' +
      '<button type="button" data-h="prefs" title="Settings" aria-label="Settings">' + IC_GEAR + '</button>' +
      '<button type="button" data-h="sound"></button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var root = p.querySelector('.ff'), mm = window.matchMedia;
    function seatEls(w) { var el = root.querySelector('.ff-seat.' + w); return { el: el, bar: el.querySelector('.ff-bar'), msg: el.querySelector('.ff-msg'), pad: el.querySelector('.ff-pad') }; }
    var seats = { top: seatEls('top'), bot: seatEls('bot') };
    S = {
      panel: p, root: root, head: hb, stage: root.querySelector('.ff-stage'), boardEl: root.querySelector('.ff-board'), pcsEl: root.querySelector('.ff-pcs'),
      linksEl: root.querySelector('.ff-links'), fxEl: root.querySelector('.ff-fx'), ovl: root.querySelector('.ff-ovl'),
      seats: seats, barTop: seats.top.bar, barBot: seats.bot.bar, face: false, shown: false, spinUntil: 0, cardSide: null,
      status: root.querySelector('.ff-status'), logEl: root.querySelector('.ff-log'), nav: root.querySelector('.ff-nav'),
      liveEl: root.querySelector('.ff-live'),
      snd: new Snd(sget(SOUND_KEY) === '1'), prefs: normPrefs(sjson(PREFS_KEY)), stats: normStats(sjson(STATS_KEY)),
      rm: !!(mm && mm('(prefers-reduced-motion: reduce)').matches), coarse: !!(mm && mm('(pointer: coarse)').matches), phone: false,
      game: null, legal: [], view: null, sel: null, pick: null, hint: null, flip: false, flipped: false, cursor: null, kbd: false, enter: -1,
      thinking: false, hintBusy: false, anim: false, worker: null, noWorker: false, pending: {}, reqId: 0, cpuT: 0, cpuQ: null, heldReply: null,
      card: null, cardBack: true, cardFrom: null, menu: null, resetArm: false
    };
    buildBoard();
    p._onClose = teardown;
    layout();

    var saved = normGame(sjson(GAME_KEY));
    if (saved) S.game = saved;
    try { S.offPrefs = prefsApi().on(function () { if (S && S.panel === p) renderAll(); }); } catch (e) {}

    S.onKey = onKey;
    document.addEventListener('keydown', S.onKey, true);
    p.addEventListener('cade-panel-minimize', function () { if (S && S.panel === p) clearSel(); });
    p.addEventListener('cade-panel-restore', function () {
      if (!S || S.panel !== p) return;
      requestAnimationFrame(function () {
        if (!S || S.panel !== p) return;
        layout(); renderAll();
        if (S.heldReply) { var r = S.heldReply; S.heldReply = null; startCpu(r); }
        else if (S.cpuQ) cpuStep();
      });
    });
    S.onResize = function () {
      if (!S) return;
      clearTimeout(S.resizeT);
      S.resizeT = setTimeout(function () { if (S && !(Cade.isMinimized && Cade.isMinimized(S.panel))) { layout(); renderAll(); } }, 120);
    };
    window.addEventListener('resize', S.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);

    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var h = b.getAttribute('data-h');
      if (h === 'sound') {
        S.snd.on = !S.snd.on; sset(SOUND_KEY, S.snd.on ? '1' : '0');
        S.snd.ensure(); sfx('click'); syncHead();
      } else if (h === 'prefs') {
        openPrefs();
      } else if (h === 'help') {
        if (S.card === 'help') closeCard();
        else { S.cardFrom = S.card && S.card !== 'result' ? S.card : null; showCard('help', S.cardBack); }
      } else if (h === 'menu') {
        if (S.card === 'menu' && S.game) closeCard(); else showCard('menu');
      }
      try { b.blur(); } catch (er) {}
    });

    // Fast taps must never zoom, select, magnify or open a callout.
    function noTouch(e) { if (e.cancelable) e.preventDefault(); }
    ['gesturestart', 'gesturechange', 'dblclick'].forEach(function (t) { p.addEventListener(t, noTouch, { passive: false }); });
    S.stage.addEventListener('touchstart', function (e) { if (!(e.target.closest && e.target.closest('.ff-face'))) noTouch(e); }, { passive: false });
    S.stage.addEventListener('touchmove', noTouch, { passive: false });
    S.stage.addEventListener('contextmenu', noTouch);

    function sqFromPoint(x, y) {
      var rr = S.boardEl.getBoundingClientRect();
      if (!rr.width) return -1;
      var c = Math.floor((x - rr.left) / rr.width * 8), r = Math.floor((y - rr.top) / rr.height * 8);
      if (r < 0 || r > 7 || c < 0 || c > 7) return -1;
      return sqOfCell(r, c);
    }
    S.stage.addEventListener('pointerdown', function (e) {
      if (!S || e.button > 0) return;
      if (e.target.closest && e.target.closest('.ff-face')) return;
      e.preventDefault();
      S.snd.ensure();
      S.kbd = false;
      var sq = sqFromPoint(e.clientX, e.clientY);
      if (sq >= 0) tapSquare(sq);
    });
    S.fxEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ff-face') : null;
      if (!b || !S) return;
      e.stopPropagation();
      pickFacing(+b.getAttribute('data-face'));
    });
    S.fxEl.addEventListener('pointerover', function (e) { var b = e.target.closest ? e.target.closest('.ff-face') : null; if (b && S) preview(+b.getAttribute('data-face')); });
    S.fxEl.addEventListener('pointerout', function (e) { var b = e.target.closest ? e.target.closest('.ff-face') : null; if (b && S) preview(null); });
    S.fxEl.addEventListener('focusin', function (e) { var b = e.target.closest ? e.target.closest('.ff-face') : null; if (b && S) preview(+b.getAttribute('data-face')); });

    root.querySelector('.ff-main').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ff-chip') : null;
      if (!b || !S) return;
      S.snd.ensure();
      var side = +b.getAttribute('data-side');
      if (!S.game || S.game.pos.side !== side || !canAct()) { if (S.game && !S.game.result && !S.card) shakeStatus(); return; }
      pickReserve(+b.getAttribute('data-res'));
    });
    root.querySelector('.ff-main').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ff-pad button') : null;
      if (!b || !S || b.disabled) return;
      S.snd.ensure();
      var a = b.getAttribute('data-act'), me = +b.closest('.ff-seat').getAttribute('data-side');
      if (S.card && S.card !== 'result') { if (S.card === 'menu' && !S.game) return; showCard(null); }
      else if (S.card === 'result') showCard(null);
      if (a === 'undo') { if (!S.face || canUndoSide(me)) undoMove(); }
      else if (a === 'hint') hint();
      else if (a === 'end') endTurnNow();
      else if (a === 'flip') flip();
      else if (a === 'resign') { S.cardSide = S.face ? me : null; showCard('confirm'); }
      else if (a === 'first') navTo(0);
      else if (a === 'prev') navTo(curView() - 1);
      else if (a === 'next') navTo(curView() + 1);
      else if (a === 'live') navTo(null);
    });
    S.nav.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || !S.game) return;
      var n = b.getAttribute('data-nav');
      if (S.card === 'result') showCard(null);
      navTo(n === 'first' ? 0 : n === 'prev' ? curView() - 1 : n === 'next' ? curView() + 1 : null);
    });
    S.logEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-v]') : null;
      if (!b || !S) return;
      if (S.card === 'result') showCard(null);
      var v = +b.getAttribute('data-v');
      navTo(S.view === v ? null : v);
    });
    S.ovl.addEventListener('click', function (e) {
      if (!S) return;
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      S.snd.ensure();
      var m = S.menu, a = b.getAttribute('data-act'), redo = false;
      if (b.hasAttribute('data-mode')) { m.mode = b.getAttribute('data-mode'); redo = true; }
      else if (b.hasAttribute('data-level')) { m.level = +b.getAttribute('data-level'); redo = true; }
      else if (b.hasAttribute('data-color')) { m.color = b.getAttribute('data-color'); redo = true; }
      else if (b.hasAttribute('data-seat')) { m.seat = b.getAttribute('data-seat'); redo = true; }
      else if (a === 'start') startFromMenu();
      else if (a === 'close') closeCard();
      else if (a === 'prefs') openPrefs();
      else if (a === 'help') { S.cardFrom = S.card; showCard('help', S.cardBack); }
      else if (a === 'stats') { S.resetArm = false; var fr = S.card; showCard('stats', S.cardBack); S.cardFrom = fr; }
      else if (a === 'back') closeCard();
      else if (a === 'confirm') { var fr2 = S.card; showCard('confirm', S.cardBack); S.cardFrom = fr2; }
      else if (a === 'reset') { S.resetArm = true; showCard('stats', S.cardBack); }
      else if (a === 'reset-no') { S.resetArm = false; showCard('stats', S.cardBack); }
      else if (a === 'reset-yes') { S.stats = newStats(); persistStats(); S.resetArm = false; toast('Records reset'); showCard('stats', S.cardBack); }
      else if (a === 'rematch') rematch();
      else if (a === 'next') { var g = S.game; startGame({ mode: 'cpu', level: g.level + 1, color: g.human === BLUE ? 'b' : 'r' }); }
      else if (a === 'review') { showCard(null); navTo(0); }
      else if (a === 'menu') showCard('menu', false);
      else if (a === 'resign-yes') resign();
      else if (a === 'draw') offerDraw();
      if (redo) { sfx('click'); var keep = S.cardFrom; showCard('menu', S.cardBack); S.cardFrom = keep; }
      if (b.isConnected) return;
      var sel = ['data-mode', 'data-level', 'data-color', 'data-seat'].filter(function (x) { return b.hasAttribute(x); })[0];
      if (sel && e.detail === 0) { var nb = S.ovl.querySelector('[' + sel + '="' + b.getAttribute(sel) + '"]'); if (nb) { try { nb.focus({ preventScroll: true }); } catch (er) {} } }
    });

    syncHead();
    if (S.game && !S.game.result) {
      renderAll();
      maybeThink();
    } else {
      renderAll();
      if (!sget(PREFS_KEY) && !sget(STATS_KEY)) { S.cardFrom = 'menu'; S.menu = { mode: S.prefs.mode, level: S.prefs.level, color: S.prefs.color, seat: S.prefs.seat }; showCard('help', false); S.cardBack = false; }
      else showCard('menu', false);
    }
    requestAnimationFrame(function () { if (S && S.panel === p) { layout(); renderAll(); } });
  }

  Cade.registerWidget({
    name: NAME,
    description: 'WWII wargame: flank with infantry, shell with artillery, take the HQ — vs CPU or pass-and-play',
    icon: '⚑',
    tags: 'game,board,wargame,war,strategy,military,artillery,infantry,headquarters,tactics,2 player,cpu,pass and play',
    open: open,
    _engine: ENGINE
  });
})();
