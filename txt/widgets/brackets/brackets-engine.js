/* Brackets — the tournament engine. Pure: no DOM, no Cade, no network.
 * UMD: window.__BracketsEngine in the page (loaded on demand by brackets.js),
 * module.exports in node (brackets.test.js).
 *
 * ─── Formats ─────────────────────────────────────────────────────────────────────
 *   se  single elimination: a power-of-two draw with byes at standard seeding
 *       (1 v lowest, 2 v next lowest, halves/quarters balanced: 1 and 2 can only
 *       meet in the final). Optional third-place match.
 *   de  double elimination: the same winners bracket, a losers bracket of
 *       2·(log2 S − 1) rounds, a grand final and an optional reset. Losers of
 *       winners round 1 pair off in order; the losers of every later round drop in
 *       crossed (reverse / half shift / reverse half shift / pair flip), the
 *       ordering chosen per drop round to keep each dropping player away from the
 *       part of the draw they could already have met (see dropOrders()).
 *   rr  round robin, circle method, one or two legs, optional groups (snake
 *       seeded) with an optional single-elimination playoff of the top K per
 *       group (crossed: group winners meet runners-up of other groups).
 *   sw  Swiss: N rounds, Dutch-style pairing by score group (top half v bottom
 *       half), no rematches when possible (backtracking, then a constrained exact
 *       search, then a swap repair), byes to the lowest-ranked player without one.
 *
 * Structures are derived, never stored: a bracket is rebuilt from the seeding and
 * the results in a few milliseconds even at 512 entrants. A result records WHO
 * played (a, b), so when an earlier edit changes who reaches a match, the old
 * result no longer fits and is reported as stale (see impact()).
 *
 * ─── Stored tournament (T) ───────────────────────────────────────────────────────
 *   { v: 1, id, c: created ms, u: newest stamp,
 *     m:  { t: title, g: game, d: 'YYYY-MM-DD', f: fmt, o: options, a: archived 0|1, rep: reports 0|1, u },
 *     p:  { <pid>: [name, rating|null, team|'', u] | [u] (deleted) },
 *     po: { l: [pid…] seeding order, u },
 *     w:  { <pid>: [1 withdrawn | 0, u] },
 *     r:  { <match id>: [a, b, sa|null, sb|null, w, u] | [u] (cleared) }   w: 0 a won, 1 b won, 2 draw,
 *                                                                           3 a won by forfeit, 4 b won by forfeit
 *     s:  { <match id>: [time 'HH:MM'|'', court '', live 0|1, u] | [u] },
 *     sw: { <round>: [[a, b, a, b, …], bye pid | -1, u] | [u] } }          Swiss pairings, as made
 *
 * ─── Merging (Cade.syncedBlob is whole-blob last-write-wins) ─────────────────────
 * Every entry above carries its own stamp u from a hybrid logical clock (Lamport
 * time above the wall clock: max(now, last seen + 1)), so two devices' edits merge
 * entry by entry — per participant, per result, per schedule slot, per Swiss round,
 * the seeding order and the settings — newest stamp winning (ties: the larger JSON,
 * so every device picks the same). Clearing a result or deleting a participant
 * writes a stamped tombstone ([u]), and deleting a tournament leaves a stamp in the
 * blob's g map that beats every older edit of it (kept 180 days). Undo and redo
 * are new stamped writes of the old values, so they merge like any edit.
 *
 * Match ids: W<r>-<j> L<r>-<j> GF1 GF2 3P (elimination; playoff: P<r>-<j>, P3P),
 * G<g>-<r>-<j> (round robin), S<r>-<j> (Swiss). r 1-based, j 0-based.
 */
(function (root) {
  'use strict';

  var BYE = -1;
  var FMTS = ['se', 'de', 'rr', 'sw'];
  var FMT_NAMES = { se: 'Single elimination', de: 'Double elimination', rr: 'Round robin', sw: 'Swiss' };
  var MAX_P = 1024, MAX_ELIM = 512, MAX_GROUP = 64, MAX_NAME = 40, MAX_TEAM = 32;
  var GONE_KEEP = 180 * 86400000;
  var hasOwn = Object.prototype.hasOwnProperty;
  function own(o, k) { return o != null && hasOwn.call(o, k); }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function num(x, d) { x = +x; return isFinite(x) ? x : d; }
  function clampInt(x, a, b, d) { x = Math.round(+x); return isFinite(x) ? Math.max(a, Math.min(b, x)) : d; }
  function cleanStr(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function jstr(o) { return JSON.stringify(o); }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

  // ---------------------------------------------------------------- clock
  var lastStamp = 0;
  function stamp(now) {
    var t = Math.max(Math.floor(now != null ? +now : Date.now()), lastStamp + 1);
    lastStamp = t;
    return t;
  }
  function see(u) { u = +u; if (isFinite(u) && u > lastStamp && u < Date.now() + 365 * 86400000) lastStamp = u; }

  // ---------------------------------------------------------------- seeding
  function nextPow2(n) { var s = 2; while (s < n) s *= 2; return s; }
  function log2(n) { return Math.round(Math.log(n) / Math.LN2); }
  // Slot order of a power-of-two draw: seedOrder(8) = [1, 8, 4, 5, 2, 7, 3, 6].
  var seedCache = {};
  function seedOrder(S) {
    if (seedCache[S]) return seedCache[S];
    var a = [1];
    while (a.length < S) {
      var m = a.length * 2 + 1, b = [];
      for (var i = 0; i < a.length; i++) b.push(a[i], m - a[i]);
      a = b;
    }
    seedCache[S] = a;
    return a;
  }

  // The crossing of losers dropping into the losers bracket. For each winners round
  // r ≥ 2 its losers fill one slot of each match of losers round 2(r−1); the other
  // slot holds a survivor of the losers bracket. A dropping player has only met
  // players from their own winners sub-bracket, so we pick, among a few standard
  // orderings, the one whose survivors come from the most distant part of the draw
  // (least overlap of origins). Deterministic, computed once per size.
  var ORDERS = {
    reverse: function (j, M) { return M - 1 - j; },
    natural: function (j) { return j; },
    half: function (j, M) { return M < 2 ? j : (j + M / 2) % M; },
    revhalf: function (j, M) { return M < 2 ? j : (M - 1 - j + M / 2) % M; },
    pairflip: function (j, M) { return M < 2 ? j : j ^ 1; }
  };
  var ORDER_NAMES = ['reverse', 'natural', 'half', 'revhalf', 'pairflip'];
  var dropCache = {};
  function dropOrders(S) {
    if (dropCache[S]) return dropCache[S];
    var k = log2(S), out = { names: [], maps: [], overlap: [] };
    // origin sets as bit arrays of first-round matches (S/2 of them)
    var H = S / 2;
    function wbSet(r, i) { var s = new Uint8Array(H), w = Math.pow(2, r - 1); for (var x = i * w; x < (i + 1) * w; x++) s[x] = 1; return s; }
    function union(a, b) { var s = new Uint8Array(H); for (var x = 0; x < H; x++) s[x] = a[x] | b[x]; return s; }
    function inter(a, b) { var n = 0; for (var x = 0; x < H; x++) if (a[x] && b[x]) n++; return n; }
    var lb = [];
    for (var j = 0; j < S / 4; j++) lb.push(union(wbSet(1, 2 * j), wbSet(1, 2 * j + 1)));
    for (var r = 2; r <= k; r++) {
      var M = S / Math.pow(2, r), best = null, bestN = Infinity;
      for (var o = 0; o < ORDER_NAMES.length; o++) {
        var f = ORDERS[ORDER_NAMES[o]], n = 0;
        for (j = 0; j < M; j++) n += inter(lb[j], wbSet(r, f(j, M)));
        if (n < bestN) { bestN = n; best = ORDER_NAMES[o]; }
      }
      var map = [];
      for (j = 0; j < M; j++) map.push(ORDERS[best](j, M));
      out.names.push(best); out.maps.push(map); out.overlap.push(bestN);
      var nxt = [];
      for (j = 0; j < M; j++) nxt.push(union(lb[j], wbSet(r, map[j])));
      lb = [];
      if (nxt.length === 1) lb = nxt;
      else for (j = 0; j < nxt.length / 2; j++) lb.push(union(nxt[2 * j], nxt[2 * j + 1]));
    }
    dropCache[S] = out;
    return out;
  }

  // ---------------------------------------------------------------- options
  function defaultsFor(f) {
    if (f === 'se') return { third: false };
    if (f === 'de') return { reset: true };
    if (f === 'rr') return { legs: 1, groups: 1, adv: 0, third: false, pts: [3, 1, 0] };
    return { rounds: 5, pts: [1, 0.5, 0] };
  }
  function cleanPts(p, d) {
    if (!Array.isArray(p) || p.length !== 3) return d.slice();
    var o = p.map(function (x, i) { x = Math.round(num(x, d[i]) * 100) / 100; return Math.max(-99, Math.min(99, x)); });
    return o;
  }
  function cleanOpts(f, o) {
    var d = defaultsFor(f), c = {};
    o = isObj(o) ? o : {};
    if (f === 'se') c.third = !!(o.third != null ? o.third : d.third);
    else if (f === 'de') c.reset = o.reset != null ? !!o.reset : d.reset;
    else if (f === 'rr') {
      c.legs = +o.legs === 2 ? 2 : 1;
      c.groups = clampInt(o.groups, 1, 32, 1);
      c.adv = clampInt(o.adv, 0, 16, 0);
      c.third = !!o.third;
      c.pts = cleanPts(o.pts, d.pts);
    } else {
      c.rounds = clampInt(o.rounds, 1, 30, d.rounds);
      c.pts = cleanPts(o.pts, d.pts);
    }
    return c;
  }
  function suggestRounds(n) { return Math.max(1, Math.ceil(Math.log(Math.max(2, n)) / Math.LN2)); }

  // ---------------------------------------------------------------- tournaments
  function newId() {
    var s = Date.now().toString(36), a = '';
    for (var i = 0; i < 6; i++) a += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36));
    return 't' + s + a;
  }
  function today(now) {
    var d = new Date(now || Date.now());
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function validDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function create(o) {
    o = o || {};
    var f = FMTS.indexOf(o.fmt) >= 0 ? o.fmt : 'se';
    var u = stamp(o.now);
    var T = { v: 1, id: o.id || newId(), c: u, u: u,
      m: { t: cleanStr(o.title, 80) || 'Tournament', g: cleanStr(o.game, 60), d: validDate(o.date) ? o.date : today(o.now), f: f, o: cleanOpts(f, o.opts), a: 0, rep: o.rep ? 1 : 0, u: u },
      p: {}, po: { l: [], u: u }, w: {}, r: {}, s: {}, sw: {} };
    (o.names || []).slice(0, MAX_P).forEach(function (x, i) {
      var e = typeof x === 'string' ? { n: x } : x || {};
      var n = cleanStr(e.n, MAX_NAME);
      if (!n) return;
      T.p[i] = [n, e.r == null || !isFinite(+e.r) ? null : +e.r, cleanStr(e.t, MAX_TEAM), u];
      T.po.l.push(i);
    });
    return T;
  }
  // A list pasted one per line: "Name", "Name, 1500", "Name\t1500", "Name (1500)",
  // "Name [Team]", "3. Name" (numbering dropped). Blank lines and # comments skipped.
  function parseList(text) {
    var out = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var s = line.trim();
      if (!s || s.charAt(0) === '#') return;
      s = s.replace(/^\s*(?:\d{1,4}[.)]|[-*•])\s+/, '');
      var r = null, t = '', m;
      // a team in [brackets], before or after the rating
      m = s.match(/\s*\[([^\]]*)\]/);
      if (m) { t = cleanStr(m[1], MAX_TEAM); s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim(); }
      m = s.match(/^(.*?)[\s]*[,;\t|][\s]*(-?\d{1,5}(?:\.\d+)?)\s*$/);
      if (m) { s = m[1]; r = +m[2]; }
      else if ((m = s.match(/^(.*?)\s*\((-?\d{1,5}(?:\.\d+)?)\)\s*$/))) { s = m[1]; r = +m[2]; }
      var n = cleanStr(s, MAX_NAME);
      if (!n) return;
      var k = n.toLowerCase(), base = n, c = 2;
      while (seen[k]) { n = base + ' (' + c++ + ')'; k = n.toLowerCase(); }
      seen[k] = 1;
      out.push({ n: n, r: r, t: t });
    });
    return out.slice(0, MAX_P);
  }

  function stampOf(e) {
    if (Array.isArray(e)) return +e[e.length - 1] || 0;
    return e && typeof e === 'object' ? +e.u || 0 : 0;
  }
  function alive(e) { return Array.isArray(e) && e.length > 1; }
  // Participants in seeding order: [{ i, n, r, t, seed, out }]
  function plist(T) {
    var ids = [], seen = {};
    ((T.po && T.po.l) || []).forEach(function (i) { if (alive(T.p[i]) && !seen[i]) { seen[i] = 1; ids.push(+i); } });
    Object.keys(T.p).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) { if (alive(T.p[i]) && !seen[i]) { seen[i] = 1; ids.push(i); } });
    return ids.map(function (i, k) {
      var e = T.p[i], w = T.w[i];
      return { i: i, n: e[0], r: e[1], t: e[2] || '', seed: k + 1, out: !!(alive(w) && w[0] === 1) };
    });
  }
  function nextPid(T) { var m = -1; Object.keys(T.p).forEach(function (k) { if (+k > m) m = +k; }); return m + 1; }
  function started(T) {
    for (var k in T.r) if (own(T.r, k) && alive(T.r[k])) return true;
    for (k in T.sw) if (own(T.sw, k) && alive(T.sw[k])) return true;
    return false;
  }

  // ---------------------------------------------------------------- building
  function mk(B, id, sec, r, j, sa, sb, extra) {
    var M = { id: id, sec: sec, r: r, j: j, sa: sa, sb: sb, a: null, b: null, st: 'wait', res: null, win: null, lose: null,
      ord: 0, code: id, rt: '', time: '', court: '', live: false, sbye: false, g: -1 };
    if (extra) for (var k in extra) M[k] = extra[k];
    B.ms.push(M);
    B.mi[id] = M;
    return M;
  }
  // Single-elimination tree (also the winners bracket and the playoff).
  function elimTree(B, pre, S, title, third) {
    var k = log2(S), rounds = [];
    for (var r = 1; r <= k; r++) {
      var M = S / Math.pow(2, r), ids = [];
      for (var j = 0; j < M; j++) {
        var id = pre + r + '-' + j, sa, sb;
        if (r === 1) { var so = seedOrder(S); sa = { s: so[2 * j] - 1 }; sb = { s: so[2 * j + 1] - 1 }; }
        else { sa = { m: pre + (r - 1) + '-' + (2 * j), t: 'w' }; sb = { m: pre + (r - 1) + '-' + (2 * j + 1), t: 'w' }; }
        mk(B, id, pre, r, j, sa, sb);
        ids.push(id);
      }
      rounds.push({ r: r, title: roundTitle(r, k, pre === 'W' && B.f === 'de'), ids: ids });
    }
    var sec = { k: pre, title: title, rounds: rounds };
    if (third && k >= 2) {
      var tid = pre === 'P' ? 'P3P' : '3P';
      mk(B, tid, pre === 'P' ? 'P3' : '3', k, 1, { m: pre + (k - 1) + '-0', t: 'l' }, { m: pre + (k - 1) + '-1', t: 'l' });
      sec.third = tid;
    }
    return sec;
  }
  function roundTitle(r, k, wb) {
    var left = k - r;
    if (wb) return left === 0 ? 'WB final' : left === 1 ? 'WB semifinals' : 'WB round ' + r;
    return left === 0 ? 'Final' : left === 1 ? 'Semifinals' : left === 2 ? 'Quarterfinals' : 'Round ' + r;
  }
  function losersBracket(B, S) {
    var k = log2(S), D = dropOrders(S), rounds = [], LR = 2 * (k - 1);
    for (var l = 1; l <= LR; l++) {
      var ids = [], M, j;
      if (l === 1) {
        M = S / 4;
        for (j = 0; j < M; j++) { mk(B, 'L1-' + j, 'L', 1, j, { m: 'W1-' + (2 * j), t: 'l' }, { m: 'W1-' + (2 * j + 1), t: 'l' }); ids.push('L1-' + j); }
      } else if (l % 2 === 0) {
        var wr = l / 2 + 1, map = D.maps[wr - 2];
        M = S / Math.pow(2, wr);
        for (j = 0; j < M; j++) { mk(B, 'L' + l + '-' + j, 'L', l, j, { m: 'L' + (l - 1) + '-' + j, t: 'w' }, { m: 'W' + wr + '-' + map[j], t: 'l' }); ids.push('L' + l + '-' + j); }
      } else {
        M = S / Math.pow(2, (l + 1) / 2 + 1);
        for (j = 0; j < M; j++) { mk(B, 'L' + l + '-' + j, 'L', l, j, { m: 'L' + (l - 1) + '-' + (2 * j), t: 'w' }, { m: 'L' + (l - 1) + '-' + (2 * j + 1), t: 'w' }); ids.push('L' + l + '-' + j); }
      }
      rounds.push({ r: l, title: l === LR ? 'LB final' : 'LB round ' + l, ids: ids });
    }
    return { k: 'L', title: 'Losers bracket', rounds: rounds };
  }

  // Resolution: who plays each match, given the results so far.
  function srcVal(B, src) {
    if (src.p != null) return src.p;
    if (src.s != null) return B.seedVal(src.s);
    if (src.q != null) return B.qualVal(src.q);
    var M = B.mi[src.m];
    resolve(B, M);
    return src.t === 'w' ? M.win : M.lose;
  }
  function resolve(B, M) {
    if (M._r) return;
    M._r = 1;
    if (M.id === 'GF2') {
      var G = B.mi.GF1;
      resolve(B, G);
      if (G.st !== 'done') { M.a = M.b = null; M.st = 'wait'; staleCheck(B, M); return; }
      if (G.win === G.a) { M.a = M.b = null; M.st = 'skip'; staleCheck(B, M); return; }
      M.a = G.a; M.b = G.b;
    } else {
      M.a = srcVal(B, M.sa);
      M.b = srcVal(B, M.sb);
    }
    decide(B, M);
  }
  function staleCheck(B, M) { var r = B.T.r[M.id]; if (alive(r) && r[4] != null) B.stale.push(M.id); }
  function setRes(M, side, res) {
    M.res = res;
    M.st = 'done';
    if (side === 2) { M.win = M.lose = null; return; }
    M.win = side === 0 ? M.a : M.b;
    M.lose = side === 0 ? M.b : M.a;
  }
  function decide(B, M) {
    var a = M.a, b = M.b, T = B.T, r = T.r[M.id], sc = T.s[M.id];
    if (alive(sc)) { M.time = sc[0] || ''; M.court = sc[1] || ''; M.live = !!sc[2]; }
    var stored = alive(r) && r[4] != null ? r : null;
    if (a == null || b == null) { M.st = 'wait'; if (stored) B.stale.push(M.id); return; }
    if (a === BYE || b === BYE) {
      M.st = 'bye';
      M.win = a === BYE ? b : a;
      M.lose = BYE;
      if (stored) B.stale.push(M.id);
      return;
    }
    if (stored) {
      var ra = stored[0], rb = stored[1], w = stored[4];
      var fits = (ra === a && rb === b) || (ra === b && rb === a);
      if (fits && w === 2 && M.elim) fits = false;              // no draws in a knockout
      if (fits) {
        var flip = ra !== a, side = w === 2 ? 2 : (w === 0 || w === 3) ? 0 : 1;
        if (flip && side < 2) side = 1 - side;
        setRes(M, side, { sa: flip ? stored[3] : stored[2], sb: flip ? stored[2] : stored[3], w: side, ff: w >= 3 ? 1 : 0, wo: 0 });
        return;
      }
      B.stale.push(M.id);
    }
    var oa = !!B.out[a], ob = !!B.out[b];
    if (oa || ob) { setRes(M, oa && !ob ? 1 : 0, { sa: null, sb: null, w: oa && !ob ? 1 : 0, ff: 1, wo: 1 }); return; }
    M.st = M.live ? 'live' : 'ready';
  }
  // Which matches have a bye from the seeding alone (static: they are hidden in the
  // bracket and their player is drawn straight into the next round).
  function markByes(B) {
    var memo = {};
    function val(src) {
      if (src.p != null) return 1;
      if (src.s != null) return B.seedVal(src.s) === BYE ? 0 : 1;
      if (src.q != null) return src.q >= B.qualN ? 0 : 1;
      var x = node(src.m);
      return src.t === 'w' ? x.w : x.l;
    }
    function node(id) {
      if (memo[id]) return memo[id];
      var M = B.mi[id], a, b;
      if (id === 'GF2') { a = b = 1; } else { a = val(M.sa); b = val(M.sb); }
      var o = { w: a || b ? 1 : 0, l: a && b ? 1 : 0 };
      M.sbye = !(a && b);
      memo[id] = o;
      return o;
    }
    B.ms.forEach(function (M) { node(M.id); });
  }

  function build(T) {
    var f = T.m.f, o = cleanOpts(f, T.m.o), ps = plist(T);
    var B = { T: T, f: f, o: o, ps: ps, pi: {}, out: {}, ms: [], mi: {}, secs: [], stale: [], champ: null, places: [],
      groups: null, swiss: null, N: ps.length, S: 0, done: false, seedVal: null, qualVal: null, qualN: 0 };
    ps.forEach(function (p) { B.pi[p.i] = p; if (p.out) B.out[p.i] = 1; });
    if (f === 'se' || f === 'de') buildElim(B);
    else if (f === 'rr') buildRR(B);
    else buildSwiss(B);
    B.ms.forEach(function (M) { delete M._r; });
    B.ms.sort(function (x, y) { return x.ord - y.ord; });
    B.order = {};
    B.ms.forEach(function (M, i) { B.order[M.id] = i; });
    return B;
  }
  function buildElim(B) {
    var N = B.N, S = B.S = nextPow2(Math.max(2, N)), k = log2(S);
    B.seedVal = function (s) { return s < N ? B.ps[s].i : BYE; };
    var W = elimTree(B, 'W', S, B.f === 'de' ? 'Winners bracket' : 'Bracket', B.f === 'se' && B.o.third);
    B.secs.push(W);
    if (B.f === 'de') {
      var L = k >= 2 ? losersBracket(B, S) : null;
      if (L) B.secs.push(L);
      mk(B, 'GF1', 'F', 1, 0, { m: 'W' + k + '-0', t: 'w' }, k >= 2 ? { m: 'L' + (2 * k - 2) + '-0', t: 'w' } : { m: 'W1-0', t: 'l' });
      var F = { k: 'F', title: 'Grand final', rounds: [{ r: 1, title: 'Grand final', ids: ['GF1'] }] };
      if (B.o.reset) { mk(B, 'GF2', 'F', 2, 0, null, null); F.rounds.push({ r: 2, title: 'Reset', ids: ['GF2'] }); }
      B.secs.push(F);
    }
    B.ms.forEach(function (M) { M.elim = true; });
    markByes(B);
    B.ms.forEach(function (M) { resolve(B, M); });
    // order, codes, titles
    var LR = 2 * (k - 1);
    B.ms.forEach(function (M) {
      var lv;
      if (M.sec === 'W') lv = B.f === 'de' ? (M.r === 1 ? 1 : 2 * M.r - 2) : M.r;
      else if (M.sec === 'L') lv = M.r + 1;
      else if (M.sec === '3') lv = k + 0.5;
      else lv = (B.f === 'de' ? Math.max(LR + 1, 2 * k - 2) : k) + M.r;
      M.ord = lv * 100000 + (M.sec === 'L' ? 50000 : 0) + M.j;
    });
    codesElim(B, k);
    // champion and places
    if (B.f === 'se') {
      var fin = B.mi['W' + k + '-0'];
      if (fin.st === 'done' || fin.st === 'bye') {
        B.champ = fin.win;
        B.places = [[fin.win], fin.lose !== BYE && fin.lose != null ? [fin.lose] : []];
        if (k >= 2) {
          var tp = B.mi['3P'];
          if (tp) { if (tp.st === 'done' || tp.st === 'bye') B.places.push([tp.win]); }
          else B.places.push(['W' + (k - 1) + '-0', 'W' + (k - 1) + '-1'].map(function (id) { return B.mi[id].lose; }).filter(function (x) { return x != null && x !== BYE; }));
        }
      }
      B.done = (B.champ != null && B.champ !== BYE) && (!B.mi['3P'] || B.mi['3P'].st === 'done' || B.mi['3P'].st === 'bye');
    } else {
      var g1 = B.mi.GF1, g2 = B.mi.GF2;
      if (g1.st === 'done') {
        if (g1.win === g1.a || !g2) { B.champ = g1.win; B.places = [[g1.win], [g1.lose]]; }
        else if (g2.st === 'done') { B.champ = g2.win; B.places = [[g2.win], [g2.lose]]; }
        if (B.champ != null && k >= 2) { var lf = B.mi['L' + LR + '-0']; if (lf.lose != null && lf.lose !== BYE) B.places.push([lf.lose]); }
      }
      B.done = B.champ != null;
    }
  }
  function codesElim(B, k) {
    B.ms.forEach(function (M) {
      var n = M.j + 1;
      if (M.sec === 'W' || M.sec === 'P') {
        var left = k - M.r, pre = M.sec === 'P' ? 'P·' : B.f === 'de' ? 'W' : '';
        if (B.f === 'de' && M.sec === 'W') { M.code = left === 0 ? 'WF' : 'W' + M.r + '-' + n; M.rt = roundTitle(M.r, k, true); }
        else { M.code = pre + (left === 0 ? 'F' : left === 1 ? 'SF' + n : left === 2 ? 'QF' + n : 'R' + M.r + '-' + n); M.rt = roundTitle(M.r, k, false); }
      } else if (M.sec === 'L') { var LR = 2 * (k - 1); M.code = M.r === LR ? 'LF' : 'L' + M.r + '-' + n; M.rt = M.r === LR ? 'LB final' : 'LB round ' + M.r; }
      else if (M.sec === '3' || M.sec === 'P3') { M.code = M.sec === 'P3' ? 'P·3rd' : '3rd'; M.rt = 'Third place'; }
      else if (M.id === 'GF1') { M.code = 'GF'; M.rt = 'Grand final'; }
      else if (M.id === 'GF2') { M.code = 'GF2'; M.rt = 'Grand final reset'; }
    });
  }

  // ---- round robin
  // Circle method: player 0 fixed, the others rotate; home/away alternates.
  function circle(n) {
    var m = n % 2 ? n + 1 : n, arr = [], rounds = [];
    for (var i = 0; i < m; i++) arr.push(i);
    for (var r = 0; r < m - 1; r++) {
      var pairs = [];
      for (i = 0; i < m / 2; i++) {
        var x = arr[i], y = arr[m - 1 - i];
        if (i === 0 && r % 2 === 1) { var t = x; x = y; y = t; }
        else if (i > 0 && i % 2 === 1) { t = x; x = y; y = t; }
        pairs.push([x >= n ? -1 : x, y >= n ? -1 : y]);
      }
      rounds.push(pairs);
      arr.splice(1, 0, arr.pop());
    }
    return rounds;
  }
  function snake(ids, g) {
    var out = [];
    for (var i = 0; i < g; i++) out.push([]);
    ids.forEach(function (id, k) { var row = Math.floor(k / g), col = k % g; out[row % 2 ? g - 1 - col : col].push(id); });
    return out;
  }
  var GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function groupName(g) { return g < 26 ? GL.charAt(g) : 'G' + (g + 1); }
  function buildRR(B) {
    var o = B.o, gN = Math.max(1, Math.min(o.groups, Math.max(1, Math.floor(B.N / 2)))), groups = snake(B.ps.map(function (p) { return p.i; }), gN);
    B.groups = [];
    groups.forEach(function (ids, g) {
      var sched = circle(ids.length), rounds = [], byes = {};
      for (var leg = 0; leg < o.legs; leg++) {
        sched.forEach(function (pairs, ri) {
          var r = leg * sched.length + ri + 1, list = [];
          pairs.forEach(function (pr, j) {
            var x = pr[0], y = pr[1];
            if (x < 0 || y < 0) { byes[r] = ids[x < 0 ? y : x]; return; }
            if (leg === 1) { var t = x; x = y; y = t; }
            var id = 'G' + g + '-' + r + '-' + j;
            var M = mk(B, id, 'G', r, j, { p: ids[x] }, { p: ids[y] }, { g: g });
            M.ord = r * 100000 + g * 1000 + j;
            M.code = (gN > 1 ? groupName(g) : 'R') + r + '-' + (list.length + 1);
            M.rt = (gN > 1 ? 'Group ' + groupName(g) + ' · ' : '') + 'Round ' + r;
            list.push(id);
          });
          rounds.push({ r: r, title: 'Round ' + r, ids: list, bye: byes[r] != null ? byes[r] : null });
        });
      }
      B.groups.push({ g: g, name: groupName(g), ids: ids, rounds: rounds, rows: null, done: false });
    });
    B.ms.forEach(function (M) { resolve(B, M); });
    B.groups.forEach(function (G) {
      var mids = [];
      G.rounds.forEach(function (R) { mids = mids.concat(R.ids); });
      G.mids = mids;
      G.rows = standings(B, G.ids, mids, o.pts, 'rr');
      G.done = mids.every(function (id) { return B.mi[id].st === 'done'; });
    });
    var gdone = B.groups.every(function (G) { return G.done; });
    if (o.adv > 0 && B.N >= 2) {
      // qualifiers: tier by tier (all group winners, then runners-up …)
      var tiers = [], q = [];
      for (var t = 0; t < o.adv; t++) {
        var tier = [];
        B.groups.forEach(function (G, gi) { if (t < G.ids.length) tier.push({ g: gi, t: t }); });
        if (tier.length) tiers.push(tier);
      }
      tiers.forEach(function (tier) { tier.forEach(function (x) { q.push(x); }); });
      if (q.length >= 2) {
        var S = nextPow2(q.length);
        q = crossGroups(q, S);
        B.qualN = q.length;
        B.qual = q;
        B.qualVal = function (s) {
          if (s >= q.length) return BYE;
          if (!gdone) return null;
          var x = q[s];
          return B.groups[x.g].rows[x.t].i;
        };
        B.S = S;
        var P = elimTree(B, 'P', S, 'Playoff', o.third);
        B.ms.forEach(function (M) { if (M.sec === 'P' || M.sec === 'P3') { M.elim = true; if (M.sa.s != null) { M.sa = { q: M.sa.s }; M.sb = { q: M.sb.s }; } } });
        markByes(B);
        var k = log2(S), base = (Math.max.apply(null, B.groups.map(function (G) { return G.rounds.length; })) + 1) * 100000;
        B.ms.forEach(function (M) { if (M.sec === 'P' || M.sec === 'P3') { M.ord = base + (M.sec === 'P3' ? k + 0.5 : M.r) * 1000 + M.j; resolve(B, M); } });
        codesElim(B, k);
        B.secs.push(P);
        var fin = B.mi['P' + k + '-0'];
        if (fin.st === 'done' || fin.st === 'bye') {
          B.champ = fin.win;
          B.places = [[fin.win], fin.lose != null && fin.lose !== BYE ? [fin.lose] : []];
          var tp = B.mi.P3P;
          if (tp && (tp.st === 'done' || tp.st === 'bye')) B.places.push([tp.win]);
        }
        B.done = (B.champ != null && B.champ !== BYE) && (!B.mi.P3P || B.mi.P3P.st === 'done' || B.mi.P3P.st === 'bye');
        return;
      }
    }
    if (gdone && B.groups.length === 1 && B.groups[0].rows.length) {
      B.champ = B.groups[0].rows[0].i;
      B.places = B.groups[0].rows.slice(0, 3).map(function (r) { return [r.i]; });
    }
    B.done = gdone;
  }
  // Order the qualifiers so that, in the playoff draw, a group's own players don't
  // meet in round one when that can be avoided (swap with the next of the same tier).
  function crossGroups(q, S) {
    var so = seedOrder(S), pos = {};
    so.forEach(function (s, slot) { pos[s - 1] = slot; });
    function clash(list) {
      for (var j = 0; j < S / 2; j++) {
        var a = so[2 * j] - 1, b = so[2 * j + 1] - 1;
        if (a < list.length && b < list.length && list[a].g === list[b].g) return b;
      }
      return -1;
    }
    var list = q.slice();
    for (var guard = 0; guard < 64; guard++) {
      var b = clash(list);
      if (b < 0) break;
      var swapped = false;
      for (var c = b + 1; c < list.length && !swapped; c++) {
        if (list[c].t !== list[b].t) continue;
        var tryL = list.slice(), t = tryL[b]; tryL[b] = tryL[c]; tryL[c] = t;
        if (clash(tryL) !== b) { list = tryL; swapped = true; }
      }
      for (c = b - 1; c >= 0 && !swapped; c--) {
        if (list[c].t !== list[b].t) continue;
        tryL = list.slice(); t = tryL[b]; tryL[b] = tryL[c]; tryL[c] = t;
        if (clash(tryL) !== b) { list = tryL; swapped = true; }
      }
      if (!swapped) break;
    }
    return list;
  }

  // ---- standings (round robin and Swiss)
  function standings(B, ids, mids, pts, kind, byes) {
    var rows = {}, list = [];
    ids.forEach(function (i) {
      var p = B.pi[i];
      var row = { i: i, n: p ? p.n : '?', seed: p ? p.seed : 9999, out: p ? p.out : false, p: 0, w: 0, d: 0, l: 0, sf: 0, sa: 0, sd: 0, pts: 0, vs: {}, opp: [], byes: 0, bh: 0, sb: 0, rank: 0, tie: false };
      rows[i] = row; list.push(row);
    });
    function add(row, other, res, mine) {   // mine: 1 win, 0.5 draw, 0 loss
      row.p++;
      if (mine === 1) { row.w++; row.pts += pts[0]; } else if (mine === 0) { row.l++; row.pts += pts[2]; } else { row.d++; row.pts += pts[1]; }
      var got = mine === 1 ? pts[0] : mine === 0 ? pts[2] : pts[1];
      row.vs[other] = (row.vs[other] || 0) + got;
      row.opp.push([other, mine]);
    }
    mids.forEach(function (id) {
      var M = B.mi[id];
      if (M.st !== 'done' || !M.res || !rows[M.a] || !rows[M.b]) return;
      var A = rows[M.a], Bb = rows[M.b], w = M.res.w;
      add(A, M.b, M.res, w === 2 ? 0.5 : w === 0 ? 1 : 0);
      add(Bb, M.a, M.res, w === 2 ? 0.5 : w === 1 ? 1 : 0);
      if (M.res.sa != null && M.res.sb != null && !M.res.wo) {
        A.sf += +M.res.sa; A.sa += +M.res.sb; Bb.sf += +M.res.sb; Bb.sa += +M.res.sa;
      }
    });
    (byes || []).forEach(function (i) { if (rows[i]) { rows[i].byes++; rows[i].pts += pts[0]; } });
    list.forEach(function (r) { r.sd = r.sf - r.sa; r.pts = Math.round(r.pts * 1000) / 1000; });
    if (kind === 'sw') {
      list.forEach(function (r) {
        var bh = 0, sb = 0;
        r.opp.forEach(function (o) { var op = rows[o[0]]; if (!op) return; bh += op.pts; sb += op.pts * o[1]; });
        r.bh = Math.round(bh * 1000) / 1000; r.sb = Math.round(sb * 1000) / 1000;
      });
    }
    return rank(list, kind === 'sw' ? ['pts', 'bh', 'sb', 'w'] : ['pts', 'h2h', 'sd', 'sf', 'w']);
  }
  function rank(list, chain) {
    function key(c, set) {
      if (c === 'h2h') {
        var ids = set.map(function (r) { return r.i; });
        return function (r) { var s = 0; ids.forEach(function (i) { if (i !== r.i && r.vs[i]) s += r.vs[i]; }); return Math.round(s * 1000); };
      }
      return function (r) { return Math.round(r[c] * 1000); };
    }
    function sortTies(set) {
      if (set.length <= 1) return [set];
      for (var c = 0; c < chain.length; c++) {
        var kf = key(chain[c], set), by = {}, keys = [];
        set.forEach(function (r) { var k = kf(r); if (!by[k]) { by[k] = []; keys.push(k); } by[k].push(r); });
        if (keys.length > 1) {
          keys.sort(function (a, b) { return b - a; });
          var out = [];
          keys.forEach(function (k) { out = out.concat(sortTies(by[k])); });
          return out;
        }
      }
      return [set];
    }
    var parts = sortTies(list.slice()), out = [];
    parts.forEach(function (set) {
      set.sort(function (a, b) { return a.seed - b.seed; });
      set.forEach(function (r) { r.tie = set.length > 1; out.push(r); });
    });
    out.forEach(function (r, i) { r.rank = i + 1; });
    for (var i = 1; i < out.length; i++) if (out[i].tie && out[i - 1].tie && samePart(parts, out[i], out[i - 1])) out[i].rank = out[i - 1].rank;
    return out;
  }
  function samePart(parts, a, b) { for (var i = 0; i < parts.length; i++) if (parts[i].indexOf(a) >= 0) return parts[i].indexOf(b) >= 0; return false; }

  // ---- Swiss
  function swRound(T, r) {
    var e = T.sw[r];
    if (!alive(e) || !Array.isArray(e[0])) return null;
    return { p: e[0], bye: typeof e[1] === 'number' ? e[1] : -1 };
  }
  function buildSwiss(B) {
    var T = B.T, R = B.o.rounds, rounds = [], byes = [], ids = B.ps.map(function (p) { return p.i; });
    for (var r = 1; r <= 64; r++) {
      var sr = swRound(T, r);
      if (!sr) break;                          // rounds are contiguous: an unpaired (undone) round ends the list
      var list = [];
      for (var j = 0; 2 * j + 1 < sr.p.length; j++) {
        var a = sr.p[2 * j], b = sr.p[2 * j + 1];
        if (!B.pi[a] || !B.pi[b]) continue;
        var id = 'S' + r + '-' + j;
        var M = mk(B, id, 'S', r, j, { p: a }, { p: b });
        M.ord = r * 100000 + j;
        M.code = 'R' + r + '-' + (j + 1);
        M.rt = 'Round ' + r;
        list.push(id);
      }
      if (sr.bye >= 0 && B.pi[sr.bye]) byes.push(sr.bye);
      rounds.push({ r: r, title: 'Round ' + r, ids: list, bye: sr.bye >= 0 && B.pi[sr.bye] ? sr.bye : null });
    }
    B.ms.forEach(function (M) { resolve(B, M); });
    var mids = B.ms.map(function (M) { return M.id; });
    var rows = standings(B, ids, mids, B.o.pts, 'sw', byes);
    var last = rounds.length ? rounds[rounds.length - 1] : null;
    var lastDone = !last || last.ids.every(function (id) { return B.mi[id].st === 'done'; });
    var played = rounds.length;
    B.swiss = { rounds: rounds, rows: rows, next: played + 1, R: R, canPair: lastDone && played < R && B.ps.filter(function (p) { return !p.out; }).length >= 2, complete: lastDone && played >= R };
    B.done = B.swiss.complete && played > 0;
    if (B.done && rows.length) { B.champ = rows[0].i; B.places = rows.slice(0, 3).map(function (x) { return [x.i]; }); }
  }
  // Pair the next Swiss round. → { r, pairs: [[a, b]…], bye, rematches } or { error }
  function pairSwiss(T, opts) {
    var B = build(T);
    if (B.f !== 'sw') return { error: 'not swiss' };
    if (!B.swiss.canPair) return { error: B.swiss.complete ? 'complete' : 'unfinished' };
    var rows = B.swiss.rows.filter(function (r) { return !r.out; });
    rows.sort(function (a, b) { return (b.pts - a.pts) || (a.seed - b.seed); });
    var played = {}, byeN = {};
    B.ms.forEach(function (M) { if (M.sec === 'S') { played[M.a + ',' + M.b] = played[M.b + ',' + M.a] = 1; } });
    B.swiss.rounds.forEach(function (R) { if (R.bye != null) byeN[R.bye] = (byeN[R.bye] || 0) + 1; });
    var res = pairPlayers(rows.map(function (r) { return { i: r.i, pts: r.pts, byes: byeN[r.i] || 0 }; }), function (a, b) { return !!played[a + ',' + b]; }, opts);
    res.r = B.swiss.next;
    return res;
  }
  // The pairing core, on players in rank order [{ i, pts, byes }]. Exposed for tests.
  function pairPlayers(list, played, opts) {
    opts = opts || {};
    var n = list.length;
    if (n < 2) return { pairs: [], bye: n === 1 ? list[0].i : -1, rematches: 0 };
    var budget = opts.budget || 40000;
    if (n % 2 === 0) { var r0 = matchAll(list, played, budget); return { pairs: r0.pairs, bye: -1, rematches: r0.rem }; }
    // the bye: the lowest-ranked player without one (then the fewest byes), unless the rest can't be paired
    var cands = list.map(function (p, k) { return { p: p, k: k }; });
    cands.sort(function (a, b) { return (a.p.byes - b.p.byes) || (b.k - a.k); });
    var tries = n <= 24 ? cands.length : Math.min(cands.length, 6), best = null;
    for (var c = 0; c < tries; c++) {
      var rest = list.filter(function (x, k) { return k !== cands[c].k; });
      var res = matchAll(rest, played, budget, !best);
      if (!best || res.rem < best.rem) best = { pairs: res.pairs, bye: cands[c].p.i, rem: res.rem };
      if (!res.rem) break;
    }
    return { pairs: best.pairs, bye: best.bye, rematches: best.rem };
  }
  var BUDGET = {};
  function matchAll(list, played, budget, allowGreedy) {
    var n = list.length, ids = list.map(function (p) { return p.i; }), pts = list.map(function (p) { return p.pts; });
    var P = function (x, y) { return played(ids[x], ids[y]); };
    var r = dutch(n, pts, P, budget);
    if (!r && n <= 64) r = exact(n, P, Math.max(2000, Math.floor(budget * 40 / n)));
    var rem = 0;
    if (!r) { r = greedyRepair(n, pts, P); r.forEach(function (pr) { if (P(pr[0], pr[1])) rem++; }); }
    r.sort(function (x, y) { return Math.min(x[0], x[1]) - Math.min(y[0], y[1]); });
    return { pairs: r.map(function (pr) { var a = Math.min(pr[0], pr[1]), b = Math.max(pr[0], pr[1]); return [ids[a], ids[b]]; }), rem: rem };
  }
  // Depth-first, Dutch preference: the top unpaired player of a score group meets the
  // player half a group below, then the rest of the group, then the next groups.
  function dutch(n, pts, P, budget) {
    var used = new Uint8Array(n), out = [], steps = 0;
    function rec() {
      var p = -1, i;
      for (i = 0; i < n; i++) if (!used[i]) { p = i; break; }
      if (p < 0) return true;
      if (++steps > budget) throw BUDGET;
      used[p] = 1;
      var sg = [], others = [];
      for (i = p + 1; i < n; i++) if (!used[i]) (pts[i] === pts[p] ? sg : others).push(i);
      var m = sg.length + 1, h = Math.max(0, Math.floor(m / 2) - 1), order = sg.slice(h);
      for (i = h - 1; i >= 0; i--) order.push(sg[i]);
      order = order.concat(others);
      for (i = 0; i < order.length; i++) {
        var q = order[i];
        if (P(p, q)) continue;
        used[q] = 1; out.push([p, q]);
        if (rec()) return true;
        out.pop(); used[q] = 0;
      }
      used[p] = 0;
      return false;
    }
    try { return rec() ? out : null; } catch (e) { if (e === BUDGET) return null; throw e; }
  }
  // Exact search: most constrained player first, with forward checking.
  function exact(n, P, budget) {
    var used = new Uint8Array(n), out = [], steps = 0, adj = [];
    for (var i = 0; i < n; i++) { adj.push([]); for (var j = 0; j < n; j++) if (i !== j && !P(i, j)) adj[i].push(j); }
    function free(i) { var c = 0, a = adj[i]; for (var k = 0; k < a.length; k++) if (!used[a[k]]) c++; return c; }
    function rec(left) {
      if (!left) return true;
      if (++steps > budget) throw BUDGET;
      var p = -1, best = Infinity;
      for (var i = 0; i < n; i++) if (!used[i]) { var f = free(i); if (f === 0) return false; if (f < best) { best = f; p = i; } }
      used[p] = 1;
      var cands = adj[p].filter(function (q) { return !used[q]; });
      cands.sort(function (x, y) { return Math.abs(x - p) - Math.abs(y - p); });
      for (var c = 0; c < cands.length; c++) {
        used[cands[c]] = 1; out.push([p, cands[c]]);
        if (rec(left - 2)) return true;
        out.pop(); used[cands[c]] = 0;
      }
      used[p] = 0;
      return false;
    }
    try { return rec(n) ? out : null; } catch (e) { if (e === BUDGET) return null; throw e; }
  }
  // Last resort: greedy in rank order, then swap pairs to remove rematches.
  function greedyRepair(n, pts, P) {
    var used = new Uint8Array(n), out = [];
    for (var p = 0; p < n; p++) {
      if (used[p]) continue;
      used[p] = 1;
      var q = -1;
      for (var i = p + 1; i < n; i++) if (!used[i] && !P(p, i)) { q = i; break; }
      if (q < 0) for (i = p + 1; i < n; i++) if (!used[i]) { q = i; break; }
      if (q < 0) break;
      used[q] = 1; out.push([p, q]);
    }
    for (var round = 0; round < 4; round++) {
      var changed = false;
      for (var x = 0; x < out.length; x++) {
        var a = out[x][0], b = out[x][1];
        if (!P(a, b)) continue;
        for (var y = 0; y < out.length; y++) {
          if (y === x) continue;
          var c = out[y][0], d = out[y][1], bad = P(c, d) ? 1 : 0;
          if (!P(a, c) && !P(b, d)) { out[x] = [a, c]; out[y] = [b, d]; changed = true; break; }
          if (!P(a, d) && !P(b, c)) { out[x] = [a, d]; out[y] = [b, c]; changed = true; break; }
          if (bad) continue;
        }
      }
      if (!changed) break;
    }
    return out;
  }

  // ---------------------------------------------------------------- edits (patches)
  // A patch: { m: meta | undefined, po: [ids], p: { pid: [n, r, t] | null }, w: { pid: 0|1 },
  //            r: { mid: [a, b, sa, sb, w] | null }, s: { mid: [time, court, live] | null },
  //            sw: { round: [pairs, bye] | null } }   — values without stamps.
  var MAPS = ['p', 'w', 'r', 's', 'sw'];
  function capture(T, patch) {
    var b = {};
    if (patch.m !== undefined) { b.m = {}; for (var k in T.m) if (k !== 'u') b.m[k] = clone(T.m[k]); }
    if (patch.po !== undefined) b.po = T.po.l.slice();
    MAPS.forEach(function (mp) {
      if (!patch[mp]) return;
      b[mp] = {};
      Object.keys(patch[mp]).forEach(function (key) {
        var e = T[mp][key];
        b[mp][key] = alive(e) ? clone(e.slice(0, e.length - 1)) : null;
      });
    });
    return b;
  }
  function apply(T, patch, u) {
    u = u || stamp();
    if (patch.m !== undefined && patch.m) {
      var m = {};
      for (var k in T.m) m[k] = T.m[k];
      for (k in patch.m) m[k] = clone(patch.m[k]);
      m.o = cleanOpts(m.f, m.o);
      m.u = u;
      T.m = m;
    }
    if (patch.po !== undefined) T.po = { l: (patch.po || []).slice(), u: u };
    MAPS.forEach(function (mp) {
      if (!patch[mp]) return;
      Object.keys(patch[mp]).forEach(function (key) {
        var v = patch[mp][key];
        T[mp][key] = v == null ? [u] : (Array.isArray(v) ? clone(v) : [v]).concat([u]);
      });
    });
    T.u = Math.max(T.u || 0, u);
    return T;
  }
  // A result for match mid from the user's side: { w: 'a'|'b'|'d', sa, sb, ff } or null (clear).
  function resultPatch(B, mid, x) {
    var M = B.mi[mid];
    if (!M) return null;
    var p = { r: {} };
    if (!x) { p.r[mid] = null; return p; }
    if (M.a == null || M.b == null || M.a === BYE || M.b === BYE) return null;
    var w = x.w === 'a' ? 0 : x.w === 'b' ? 1 : 2;
    if (w === 2 && M.elim) return null;
    if (x.ff && w < 2) w += 3;
    var sa = x.sa == null || x.sa === '' || !isFinite(+x.sa) ? null : +x.sa, sb = x.sb == null || x.sb === '' || !isFinite(+x.sb) ? null : +x.sb;
    if (sa == null || sb == null) sa = sb = null;
    // scores that contradict the winner are dropped (a winner may tie on score: shoot-outs)
    var ww = w % 3;
    if (sa != null && ((ww === 0 && sa < sb) || (ww === 1 && sb < sa) || (ww === 2 && sa !== sb))) sa = sb = null;
    p.r[mid] = [M.a, M.b, sa, sb, w];
    return p;
  }
  // Which results an edit would make stale (later matches whose players change).
  function impact(T, patch) {
    var B0 = build(T), was = {};
    B0.stale.forEach(function (id) { was[id] = 1; });
    var T1 = clone(T);
    apply(T1, patch, (T.u || 0) + 1);
    var B1 = build(T1);
    var touched = patch.r || {};
    return B1.stale.filter(function (id) { return !was[id] && !own(touched, id); });
  }
  function clearPatch(ids, into) {
    into = into || {};
    into.r = into.r || {};
    ids.forEach(function (id) { into.r[id] = null; });
    return into;
  }
  function seedPatch(T, how, rng) {
    var ps = plist(T), ids = ps.map(function (p) { return p.i; });
    if (how === 'random') {
      rng = rng || Math.random;
      for (var i = ids.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    } else if (how === 'rating') {
      var pos = {};
      ps.forEach(function (p, k) { pos[p.i] = k; });
      ids.sort(function (a, b) {
        var ra = T.p[a][1], rb = T.p[b][1];
        if (ra == null && rb == null) return pos[a] - pos[b];
        if (ra == null) return 1;
        if (rb == null) return -1;
        return (rb - ra) || (pos[a] - pos[b]);
      });
    }
    return { po: ids };
  }

  // ---------------------------------------------------------------- normalize & merge
  function normEntry(e, kind) {
    if (!Array.isArray(e) || !e.length) return null;
    var u = +e[e.length - 1];
    if (!isFinite(u) || u < 0) return null;
    if (e.length === 1) return [u];
    if (kind === 'p') {
      var n = cleanStr(e[0], MAX_NAME);
      if (!n) return [u];
      return [n, e[1] == null || !isFinite(+e[1]) ? null : +e[1], cleanStr(e[2], MAX_TEAM), u];
    }
    if (kind === 'w') return [e[0] === 1 ? 1 : 0, u];
    if (kind === 'r') {
      if (e.length < 6) return null;
      var w = e[4];
      if (w == null) return [u];
      if ([0, 1, 2, 3, 4].indexOf(w) < 0 || typeof e[0] !== 'number' || typeof e[1] !== 'number') return null;
      var sa = e[2] == null || !isFinite(+e[2]) ? null : +e[2], sb = e[3] == null || !isFinite(+e[3]) ? null : +e[3];
      return [e[0], e[1], sa, sb, w, u];
    }
    if (kind === 's') return [cleanStr(e[0], 16), cleanStr(e[1], 24), e[2] ? 1 : 0, u];
    if (kind === 'sw') {
      if (!Array.isArray(e[0])) return null;
      var pr = e[0].filter(function (x) { return typeof x === 'number' && isFinite(x); });
      if (pr.length % 2) pr.pop();
      return [pr, typeof e[1] === 'number' ? e[1] : -1, u];
    }
    return null;
  }
  function normT(T) {
    if (!isObj(T) || typeof T.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(T.id) || !isObj(T.m)) return null;
    var f = FMTS.indexOf(T.m.f) >= 0 ? T.m.f : null;
    if (!f) return null;
    var o = { v: 1, id: T.id, c: num(T.c, 0), u: 0,
      m: { t: cleanStr(T.m.t, 80) || 'Tournament', g: cleanStr(T.m.g, 60), d: validDate(T.m.d) ? T.m.d : '', f: f, o: cleanOpts(f, T.m.o), a: T.m.a ? 1 : 0, rep: T.m.rep ? 1 : 0, u: num(T.m.u, 0) },
      po: { l: isObj(T.po) && Array.isArray(T.po.l) ? T.po.l.filter(function (x) { return typeof x === 'number' && x >= 0 && x === Math.floor(x); }) : [], u: isObj(T.po) ? num(T.po.u, 0) : 0 },
      p: {}, w: {}, r: {}, s: {}, sw: {} };
    MAPS.forEach(function (mp) {
      var src = isObj(T[mp]) ? T[mp] : {};
      Object.keys(src).forEach(function (k) {
        if (mp === 'p' || mp === 'w' || mp === 'sw') { if (!/^\d{1,5}$/.test(k)) return; }
        else if (!/^[A-Za-z0-9-]{1,16}$/.test(k)) return;
        var e = normEntry(src[k], mp);
        if (e) o[mp][k] = e;
      });
    });
    o.u = newest(o);
    return o;
  }
  function newest(T) {
    var u = Math.max(T.c || 0, T.m.u || 0, T.po.u || 0);
    MAPS.forEach(function (mp) { for (var k in T[mp]) if (own(T[mp], k)) u = Math.max(u, stampOf(T[mp][k])); });
    return u;
  }
  function pick(x, y) {
    if (x == null) return y;
    if (y == null) return x;
    var ux = stampOf(x), uy = stampOf(y);
    if (ux !== uy) return ux > uy ? x : y;
    return jstr(x) >= jstr(y) ? x : y;
  }
  function mergeT(a, b) {
    if (!a) return clone(b);
    if (!b) return clone(a);
    var o = { v: 1, id: a.id, c: Math.min(a.c || 0, b.c || 0) || a.c || b.c, u: 0, m: clone(pick(a.m, b.m)), po: clone(pick(a.po, b.po)), p: {}, w: {}, r: {}, s: {}, sw: {} };
    MAPS.forEach(function (mp) {
      var keys = {};
      Object.keys(a[mp] || {}).forEach(function (k) { keys[k] = 1; });
      Object.keys(b[mp] || {}).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).sort().forEach(function (k) { o[mp][k] = clone(pick((a[mp] || {})[k], (b[mp] || {})[k])); });
    });
    o.u = newest(o);
    see(o.u);
    return o;
  }
  function emptyBlob() { return { v: 1, t: {}, g: {} }; }
  function normBlob(x, now) {
    var o = emptyBlob();
    if (!isObj(x)) return o;
    var cut = (now || Date.now()) - GONE_KEEP;
    if (isObj(x.g)) Object.keys(x.g).forEach(function (k) { var u = +x.g[k]; if (isFinite(u) && u > cut && /^[A-Za-z0-9_-]{1,40}$/.test(k)) o.g[k] = u; });
    if (isObj(x.t)) Object.keys(x.t).forEach(function (k) {
      var T = normT(x.t[k]);
      if (T && T.id === k && !(o.g[k] >= T.u)) o.t[k] = T;
    });
    return o;
  }
  function mergeBlob(a, b) {
    var o = emptyBlob(), ids = {};
    [a.g, b.g].forEach(function (g) { for (var k in g) if (own(g, k) && !(o.g[k] >= g[k])) o.g[k] = g[k]; });
    Object.keys(a.t).forEach(function (k) { ids[k] = 1; });
    Object.keys(b.t).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).sort().forEach(function (k) {
      var T = mergeT(a.t[k], b.t[k]);
      if (o.g[k] >= T.u) return;
      o.t[k] = T;
    });
    return o;
  }
  function removeT(blob, id, u) { delete blob.t[id]; blob.g[id] = u || stamp(); return blob; }
  function sameBlob(a, b) { return jstr(a) === jstr(b); }
  // Rough size of the encrypted blob the core pushes (base64 of the JSON + envelope).
  function blobSize(blob) { var n = jstr({ ts: Date.now(), data: blob, by: 'xxxxxxxx' }).length; return Math.ceil(n * 4 / 3) + 120; }
  var BLOB_CAP = 256 * 1024;

  // ---------------------------------------------------------------- public view
  // What spectators get: names, teams, seeding, results, schedule — no ratings, no
  // edit stamps, no other tournaments, no score reports, no archive or device state.
  function publicView(T) {
    var ps = plist(T), r = {}, s = {}, sw = {};
    Object.keys(T.r).forEach(function (k) { var e = T.r[k]; if (alive(e) && e[4] != null) r[k] = e.slice(0, 5); });
    Object.keys(T.s).forEach(function (k) { var e = T.s[k]; if (alive(e) && (e[0] || e[1] || e[2])) s[k] = e.slice(0, 3); });
    Object.keys(T.sw).forEach(function (k) { var e = T.sw[k]; if (alive(e)) sw[k] = e.slice(0, 2); });
    var o = cleanOpts(T.m.f, T.m.o);
    return { v: 1, id: T.id, t: T.m.t, g: T.m.g, d: T.m.d, f: T.m.f, o: o, rep: T.m.rep ? 1 : 0,
      p: ps.map(function (p) { return p.t ? [p.i, p.n, p.t] : [p.i, p.n]; }),
      w: ps.filter(function (p) { return p.out; }).map(function (p) { return p.i; }),
      r: r, s: s, sw: sw };
  }
  function fromView(V) {
    if (!isObj(V) || V.v !== 1 || FMTS.indexOf(V.f) < 0 || !Array.isArray(V.p)) return null;
    var T = { v: 1, id: typeof V.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(V.id) ? V.id : 'view', c: 0, u: 0,
      m: { t: cleanStr(V.t, 80) || 'Tournament', g: cleanStr(V.g, 60), d: validDate(V.d) ? V.d : '', f: V.f, o: cleanOpts(V.f, V.o), a: 0, rep: V.rep ? 1 : 0, u: 0 },
      p: {}, po: { l: [], u: 0 }, w: {}, r: {}, s: {}, sw: {} };
    V.p.slice(0, MAX_P).forEach(function (e) {
      if (!Array.isArray(e) || typeof e[0] !== 'number' || e[0] < 0) return;
      var n = cleanStr(e[1], MAX_NAME);
      if (!n || T.p[e[0]]) return;
      T.p[e[0]] = [n, null, cleanStr(e[2], MAX_TEAM), 0];
      T.po.l.push(e[0]);
    });
    (Array.isArray(V.w) ? V.w : []).forEach(function (i) { if (T.p[i]) T.w[i] = [1, 0]; });
    [['r', V.r], ['s', V.s], ['sw', V.sw]].forEach(function (x) {
      if (!isObj(x[1])) return;
      Object.keys(x[1]).forEach(function (k) {
        if (!Array.isArray(x[1][k])) return;
        var e = normEntry(x[1][k].concat([0]), x[0]);
        if (e && e.length > 1 && (x[0] === 'sw' ? /^\d{1,3}$/.test(k) : /^[A-Za-z0-9-]{1,16}$/.test(k))) T[x[0]][k] = e;
      });
    });
    return T;
  }

  // ---------------------------------------------------------------- share codes
  function b64u(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var b = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'), out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function pipe(bytes, Stream) {
    var cs = new Stream('deflate-raw'), w = cs.writable.getWriter();
    w.write(bytes).catch(function () { /* reported by the read below */ });
    w.close().catch(function () { /* ditto */ });
    return new Response(cs.readable).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }
  var CAN_Z = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && typeof Response === 'function';
  // 'bk1z' + base64url(deflate(json)) — or 'bk1j' + base64url(json) where streams are missing.
  function encodeShare(view) {
    var bytes = new TextEncoder().encode(jstr(view));
    if (!CAN_Z) return Promise.resolve('bk1j' + b64u(bytes));
    return pipe(bytes, CompressionStream).then(function (z) { return 'bk1z' + b64u(z); }, function () { return 'bk1j' + b64u(bytes); });
  }
  function shareFromText(str) {
    var m = String(str || '').match(/(?:[#&]bk=)?(bk1[zj][A-Za-z0-9_-]{8,})/);
    return m ? m[1] : null;
  }
  function decodeShare(str) {
    var code = shareFromText(str);
    if (!code) return Promise.resolve(null);
    var kind = code.charAt(3), bytes;
    try { bytes = unb64u(code.slice(4)); } catch (e) { return Promise.resolve(null); }
    var p = kind === 'z' ? (CAN_Z ? pipe(bytes, DecompressionStream) : Promise.reject(new Error('no streams'))) : Promise.resolve(bytes);
    return p.then(function (b) {
      var V = JSON.parse(new TextDecoder().decode(b));
      return fromView(V) ? V : null;
    }).catch(function () { return null; });
  }

  // ---------------------------------------------------------------- reading helpers
  function nameOf(B, i) { return i === BYE ? 'bye' : i == null ? 'TBD' : B.pi[i] ? B.pi[i].n : '?'; }
  function srcLabel(B, src, depth) {
    if (!src) return 'TBD';
    if (src.m) {
      var M = B.mi[src.m];
      // the winner of a match against a bye is whoever reaches it: name that source instead
      if (M && src.t === 'w' && (depth || 0) < 8 && (M.a === BYE) !== (M.b === BYE)) {
        var other = M.a === BYE ? 1 : 0, v = other ? M.b : M.a;
        return v != null ? nameOf(B, v) : srcLabel(B, other ? M.sb : M.sa, (depth || 0) + 1);
      }
      return (src.t === 'w' ? 'Winner ' : 'Loser ') + (M ? M.code : src.m);
    }
    if (src.q != null && B.qual && B.qual[src.q]) { var q = B.qual[src.q]; return groupName(q.g) + (q.t + 1); }
    return 'TBD';
  }
  function sideLabel(B, M, side) {
    var v = side === 0 ? M.a : M.b;
    if (v != null) return nameOf(B, v);
    if (M.id === 'GF2') return side === 0 ? 'Winner GF' : 'Loser GF';
    return srcLabel(B, side === 0 ? M.sa : M.sb);
  }
  function scoreText(M) {
    var r = M.res;
    if (!r) return '';
    if (r.wo) return 'w/o';
    if (r.sa != null && r.sb != null) return r.sa + '–' + r.sb + (r.ff ? ' ff' : '');
    return r.w === 2 ? 'draw' : r.ff ? 'ff' : 'won';
  }
  function pathOf(B, pid) { return B.ms.filter(function (M) { return M.a === pid || M.b === pid; }).map(function (M) { return M.id; }); }
  function nextFor(B, pid) {
    var list = B.ms.filter(function (M) { return (M.a === pid || M.b === pid) && (M.st === 'ready' || M.st === 'live' || M.st === 'wait'); });
    return list.length ? list[0] : null;
  }
  // Matches to play now: live first, then ready by time and order.
  function upNow(B) {
    var list = B.ms.filter(function (M) { return M.st === 'live' || M.st === 'ready'; });
    list.sort(function (x, y) {
      if (x.st !== y.st) return x.st === 'live' ? -1 : 1;
      var tx = x.time || '99:99', ty = y.time || '99:99';
      return tx < ty ? -1 : tx > ty ? 1 : x.ord - y.ord;
    });
    return list;
  }
  function placeOf(B, pid) {
    for (var i = 0; i < B.places.length; i++) if (B.places[i].indexOf(pid) >= 0) return i + 1;
    return 0;
  }
  function progress(B) {
    var tot = 0, done = 0;
    B.ms.forEach(function (M) { if (M.st === 'bye' || M.st === 'skip') return; tot++; if (M.st === 'done') done++; });
    if (B.f === 'sw') { var R = B.o.rounds, pr = B.swiss.rounds.length; var per = Math.floor(B.ps.filter(function (p) { return !p.out; }).length / 2) || 1; tot = Math.max(tot, R * per); }
    return { done: done, total: tot };
  }

  // ---------------------------------------------------------------- exports
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function mdEsc(s) { return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
  function matchLine(B, M) {
    var a = sideLabel(B, M, 0), b = sideLabel(B, M, 1);
    if (M.st === 'done') {
      var r = M.res, A = r.w === 0 ? '**' + a + '**' : a, Bn = r.w === 1 ? '**' + b + '**' : b;
      if (r.sa != null && r.sb != null && !r.wo) return A + ' ' + r.sa + '–' + r.sb + ' ' + Bn + (r.ff ? ' (forfeit)' : '');
      if (r.w === 2) return a + ' drew ' + b;
      return (r.w === 0 ? a + ' def. ' + b : b + ' def. ' + a) + (r.wo ? ' (walkover)' : r.ff ? ' (forfeit)' : '');
    }
    return a + ' vs ' + b;
  }
  function plainLine(B, M) { return matchLine(B, M).replace(/\*\*/g, ''); }
  // The bracket as a tree rooted at the final; WB drop-ins show as leaves.
  function asciiTree(B, rootId, sec) {
    var lines = [];
    function rec(id, pre, last, top) {
      var M = B.mi[id];
      var children = [];
      [M.sa, M.sb].forEach(function (s) { if (s && s.m && B.mi[s.m] && B.mi[s.m].sec === M.sec && s.t === 'w' && !B.mi[s.m].sbye) children.push(s.m); });
      lines.push((top ? '' : pre + (last ? '└─ ' : '├─ ')) + M.code + ': ' + (M.sbye ? nameOf(B, M.win) + ' (bye)' : plainLine(B, M)));
      var np = top ? '' : pre + (last ? '   ' : '│  ');
      children.forEach(function (c, i) { rec(c, np, i === children.length - 1, false); });
    }
    rec(rootId, '', true, true);
    return lines;
  }
  function finalOf(B, sec) {
    var S = B.secs.filter(function (s) { return s.k === sec; })[0];
    if (!S) return null;
    var R = S.rounds[S.rounds.length - 1];
    return R && R.ids.length ? R.ids[0] : null;
  }
  function standingsMd(B, rows, kind, title) {
    var out = [];
    if (title) out.push('**' + title + '**', '');
    if (kind === 'sw') {
      out.push('| # | Player | Pts | W | D | L | Buchholz | S-B |', '|--:|---|--:|--:|--:|--:|--:|--:|');
      rows.forEach(function (r) { out.push('| ' + r.rank + (r.tie ? '=' : '') + ' | ' + mdEsc(r.n) + (r.out ? ' (withdrew)' : '') + ' | ' + fmtNum(r.pts) + ' | ' + r.w + ' | ' + r.d + ' | ' + r.l + ' | ' + fmtNum(r.bh) + ' | ' + fmtNum(r.sb) + ' |'); });
    } else {
      out.push('| # | Player | P | W | D | L | +/− | Pts |', '|--:|---|--:|--:|--:|--:|--:|--:|');
      rows.forEach(function (r) { out.push('| ' + r.rank + (r.tie ? '=' : '') + ' | ' + mdEsc(r.n) + (r.out ? ' (withdrew)' : '') + ' | ' + r.p + ' | ' + r.w + ' | ' + r.d + ' | ' + r.l + ' | ' + (r.sd > 0 ? '+' : r.sd < 0 ? '−' : '') + Math.abs(r.sd) + ' | ' + fmtNum(r.pts) + ' |'); });
    }
    return out;
  }
  function fmtNum(x) { x = Math.round(x * 100) / 100; return String(x).replace(/\.5$/, '½').replace(/^0½$/, '½'); }
  function resultsTable(B, ids) {
    var out = ['| Match | Round | Player A | Score | Player B |', '|---|---|---|:-:|---|'];
    ids.forEach(function (id) {
      var M = B.mi[id];
      if (M.sbye || M.st === 'skip') return;
      var a = sideLabel(B, M, 0), b = sideLabel(B, M, 1), sc = M.st === 'done' ? scoreText(M) : '–';
      if (M.st === 'done' && M.res.w === 0) a = '**' + a + '**';
      if (M.st === 'done' && M.res.w === 1) b = '**' + b + '**';
      out.push('| ' + M.code + ' | ' + mdEsc(M.rt) + ' | ' + mdEsc(a) + ' | ' + sc + ' | ' + mdEsc(b) + ' |');
    });
    return out;
  }
  function markdown(T, B, o) {
    o = o || {};
    B = B || build(T);
    var out = ['## ' + T.m.t, ''], bits = [FMT_NAMES[B.f]];
    if (T.m.g) bits.unshift(T.m.g);
    if (T.m.d) bits.push(T.m.d);
    bits.push(B.N + ' ' + (B.N === 1 ? 'entrant' : 'entrants'));
    out.push(bits.join(' · '), '');
    if (B.champ != null) {
      out.push('🏆 **' + nameOf(B, B.champ) + '**' + (B.places[1] && B.places[1].length ? ' · 2nd ' + B.places[1].map(function (i) { return nameOf(B, i); }).join(', ') : '') +
        (B.places[2] && B.places[2].length ? ' · 3rd ' + B.places[2].map(function (i) { return nameOf(B, i); }).join(', ') : ''), '');
    }
    var tree = o.bracket !== 'table';
    B.secs.forEach(function (S) {
      if (S.k === 'F') return;
      out.push('### ' + S.title, '');
      if (tree) {
        var fid = finalOf(B, S.k);
        if (fid) { out.push('```text'); out = out.concat(asciiTree(B, fid, S.k)); if (S.third) out.push('', B.mi[S.third].code + ': ' + plainLine(B, B.mi[S.third])); out.push('```', ''); }
      } else {
        var ids = [];
        S.rounds.forEach(function (R) { ids = ids.concat(R.ids); });
        if (S.third) ids.push(S.third);
        out = out.concat(resultsTable(B, ids), ['']);
      }
    });
    var F = B.secs.filter(function (s) { return s.k === 'F'; })[0];
    if (F) {
      out.push('### Grand final', '');
      F.rounds.forEach(function (R) { R.ids.forEach(function (id) { var M = B.mi[id]; if (M.st !== 'skip') out.push('- ' + M.rt + ': ' + matchLine(B, M)); }); });
      out.push('');
    }
    if (B.f === 'rr' && o.standings !== false) {
      B.groups.forEach(function (G) { out = out.concat(standingsMd(B, G.rows, 'rr', B.groups.length > 1 ? 'Group ' + G.name : 'Standings'), ['']); });
      if (!B.secs.length || o.results) {
        var all = [];
        B.groups.forEach(function (G) { all = all.concat(G.mids); });
        out.push('### Results', '');
        out = out.concat(resultsTable(B, all.filter(function (id) { return B.mi[id].st === 'done'; })), ['']);
      }
    }
    if (B.f === 'sw') {
      if (o.standings !== false) out = out.concat(standingsMd(B, B.swiss.rows, 'sw', 'Standings'), ['']);
      B.swiss.rounds.forEach(function (R) {
        out.push('**Round ' + R.r + '**', '');
        R.ids.forEach(function (id) { out.push('- ' + matchLine(B, B.mi[id])); });
        if (R.bye != null) out.push('- ' + nameOf(B, R.bye) + ': bye');
        out.push('');
      });
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }
  function csvCell(s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csv(B) {
    var rows = [['match', 'round', 'player_a', 'player_b', 'score_a', 'score_b', 'winner', 'status', 'time', 'court']];
    B.ms.forEach(function (M) {
      if (M.sbye || M.st === 'skip') return;
      var r = M.res || {};
      rows.push([M.code, M.rt, sideLabel(B, M, 0), sideLabel(B, M, 1), r.sa == null ? '' : r.sa, r.sb == null ? '' : r.sb,
        M.st === 'done' ? (r.w === 2 ? 'draw' : nameOf(B, M.win)) : '', M.st === 'done' ? (r.wo ? 'walkover' : r.ff ? 'forfeit' : 'done') : M.st, M.time, M.court]);
    });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n') + '\n';
  }

  var E = {
    BYE: BYE, FMTS: FMTS, FMT_NAMES: FMT_NAMES, MAX_P: MAX_P, MAX_ELIM: MAX_ELIM, MAX_GROUP: MAX_GROUP, BLOB_CAP: BLOB_CAP,
    stamp: stamp, see: see, nextPow2: nextPow2, seedOrder: seedOrder, dropOrders: dropOrders, circle: circle, snake: snake, groupName: groupName,
    defaultsFor: defaultsFor, cleanOpts: cleanOpts, suggestRounds: suggestRounds, create: create, parseList: parseList, plist: plist, nextPid: nextPid,
    started: started, today: today, alive: alive, build: build, standings: standings, rank: rank, pairSwiss: pairSwiss, pairPlayers: pairPlayers,
    capture: capture, apply: apply, resultPatch: resultPatch, impact: impact, clearPatch: clearPatch, seedPatch: seedPatch,
    normT: normT, mergeT: mergeT, emptyBlob: emptyBlob, normBlob: normBlob, mergeBlob: mergeBlob, removeT: removeT, sameBlob: sameBlob, blobSize: blobSize,
    publicView: publicView, fromView: fromView, encodeShare: encodeShare, decodeShare: decodeShare, shareFromText: shareFromText,
    nameOf: nameOf, sideLabel: sideLabel, srcLabel: srcLabel, scoreText: scoreText, pathOf: pathOf, nextFor: nextFor, upNow: upNow, placeOf: placeOf, progress: progress,
    markdown: markdown, csv: csv, asciiTree: asciiTree, fmtNum: fmtNum, clone: clone
  };
  root.__BracketsEngine = E;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
