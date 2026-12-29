/* Reversi — 8×8: place a disc so that it closes a line of the other color, and those turn over.
 * Five levels of computer from greedy to an alpha-beta search with corners, edges, mobility and
 * stable discs that plays the end exactly; it runs in a worker made from this very file.
 * Rules and computer need no page: node txt/widgets/reversi/reversi.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const WORKER = !NODE && typeof window === 'undefined' && typeof importScripts === 'function';
  const K = NODE ? require('../../core/widget-kit.js') : WORKER ? null : window.CadeKit;

  // =========================================================================
  // The rules. A board is an Int8Array(100) with a frame: square r,c (0…7) is (r+1)*10+c+1;
  // 0 empty, 1 black, 2 white, 3 the frame. Outside, squares are 0…63 (r*8+c).
  // =========================================================================
  const BLACK = 1, WHITE = 2, EDGE = 3, DIRS = [-11, -10, -9, -1, 1, 9, 10, 11];
  const IN = Array.from({ length: 64 }, (x, i) => ((i >> 3) + 1) * 10 + (i & 7) + 1), OUT = new Int8Array(100).fill(-1);
  IN.forEach((s, i) => { OUT[s] = i; });
  function start() {
    const b = new Int8Array(100).fill(EDGE);
    IN.forEach(s => { b[s] = 0; });
    b[IN[27]] = WHITE; b[IN[36]] = WHITE; b[IN[28]] = BLACK; b[IN[35]] = BLACK;
    return b;
  }
  // Discs that turn if p plays s (0 when it is no move)
  function flips(b, s, p) {
    if (b[s]) return 0;
    const o = 3 - p; let n = 0;
    for (let d = 0; d < 8; d++) { const k = DIRS[d]; let t = s + k, m = 0; while (b[t] === o) { t += k; m++; } if (m && b[t] === p) n += m; }
    return n;
  }
  const legal = (b, s, p) => flips(b, s, p) > 0;
  // Squares (0…63) p can play
  function moves(b, p) { const out = []; for (let i = 0; i < 64; i++) if (flips(b, IN[i], p)) out.push(i); return out; }
  function mobility(b, p) { let n = 0; for (let i = 0; i < 64; i++) if (!b[IN[i]] && flips(b, IN[i], p)) n++; return n; }
  // Plays s (inner index) for p; the turned squares go onto stack from top, → how many
  function put(b, s, p, stack, top) {
    const o = 3 - p; let n = 0;
    for (let d = 0; d < 8; d++) {
      const k = DIRS[d]; let t = s + k, m = 0;
      while (b[t] === o) { t += k; m++; }
      if (m && b[t] === p) for (t = s + k; b[t] === o; t += k) { b[t] = p; stack[top + n++] = t; }
    }
    if (n) b[s] = p;
    return n;
  }
  function undoPut(b, s, p, stack, top, n) { const o = 3 - p; for (let i = 0; i < n; i++) b[stack[top + i]] = o; b[s] = 0; }
  function count(b) { let x = 0, y = 0; for (let i = 0; i < 64; i++) { const v = b[IN[i]]; if (v === BLACK) x++; else if (v === WHITE) y++; } return [x, y]; }

  // A game is its list of moves: a square 0…63, or -1 for a pass. → { b, turn, over, list of [square, flipped squares] }
  function replay(list) {
    const b = start(), done = [], st = new Int16Array(64);
    let p = BLACK;
    for (const m of list) {
      if (m === -1) { if (mobility(b, p)) return null; done.push([-1, []]); p = 3 - p; continue; }
      if (!(m >= 0 && m < 64) || !legal(b, IN[m], p)) return null;
      const n = put(b, IN[m], p, st, 0); done.push([m, Array.from(st.slice(0, n), x => OUT[x])]); p = 3 - p;
    }
    return { b, turn: p, over: !mobility(b, p) && !mobility(b, 3 - p), done };
  }
  // Must the side to move pass?
  const mustPass = (b, p) => !mobility(b, p) && mobility(b, 3 - p) > 0;

  // =========================================================================
  // The computer. Scores are from the side to move.
  // =========================================================================
  const CORNERS = [11, 18, 81, 88];
  // X and C squares next to each corner: risky while the corner is empty
  const NEAR = { 11: [22, 12, 21], 18: [27, 17, 28], 81: [72, 82, 71], 88: [77, 87, 78] };
  const WT = [
    20, -3, 11, 8, 8, 11, -3, 20,
    -3, -7, -4, 1, 1, -4, -7, -3,
    11, -4, 2, 2, 2, 2, -4, 11,
    8, 1, 2, -3, -3, 2, 1, 8,
    8, 1, 2, -3, -3, 2, 1, 8,
    11, -4, 2, 2, 2, 2, -4, 11,
    -3, -7, -4, 1, 1, -4, -7, -3,
    20, -3, 11, 8, 8, 11, -3, 20];
  const W = new Int8Array(100); IN.forEach((s, i) => { W[s] = WT[i]; });
  // Discs that can never turn again, grown from the corners along the edges and inward
  const ST = new Uint8Array(100);
  function stable(b, p) {
    const st = ST; st.fill(0); let n = 0;
    for (const c of CORNERS) {
      if (b[c] !== p) continue;
      const dr = c < 50 ? 10 : -10, dc = c % 10 === 1 ? 1 : -1;
      // a staircase: each row from the corner is stable as far as the row before it was
      let lim = 8;
      for (let r = 0, row = c; r < 8 && lim > 0; r++, row += dr) {
        let k = 0; while (k < lim && b[row + k * dc] === p) { if (!st[row + k * dc]) { st[row + k * dc] = 1; n++; } k++; }
        lim = k;
      }
      lim = 8;
      for (let r = 0, col = c; r < 8 && lim > 0; r++, col += dc) {
        let k = 0; while (k < lim && b[col + k * dr] === p) { if (!st[col + k * dr]) { st[col + k * dr] = 1; n++; } k++; }
        lim = k;
      }
    }
    return n;
  }
  // One pass: position, frontier discs (next to an empty square) and the moves of both sides
  const MARK = new Int32Array(100); let stamp = 0;
  function evaluate(b, p) {
    const o = 3 - p; let pos = 0, mine = 0, theirs = 0, fm = 0, fo = 0, empty = 0, mp = 0, mo = 0;
    stamp = (stamp + 1) | 0;
    for (let i = 0; i < 64; i++) {
      const s = IN[i], v = b[s];
      if (v === p) { mine++; pos += W[s]; continue; }
      if (v === o) { theirs++; pos -= W[s]; continue; }
      empty++;
      let lp = false, lo = false;
      for (let d = 0; d < 8; d++) {
        const k = DIRS[d], c = b[s + k];
        if (c !== 1 && c !== 2) continue;
        if (MARK[s + k] !== stamp) { MARK[s + k] = stamp; if (c === p) fm++; else fo++; }
        if (c === p ? lo : lp) continue;
        let t = s + k + k; while (b[t] === c) t += k;
        if (b[t] === 3 - c) { if (c === p) lo = true; else lp = true; }
      }
      if (lp) mp++; if (lo) mo++;
    }
    if (!mp && !mo) return mine > theirs ? 10000 + (mine - theirs) : mine < theirs ? -10000 - (theirs - mine) : 0;
    // the squares next to a taken corner lose their danger
    for (const c of CORNERS) if (b[c]) for (const s of NEAR[c]) { const v = b[s]; if (v === p) pos -= W[s] - 4; else if (v === o) pos += W[s] - 4; }
    let cor = 0; for (const c of CORNERS) cor += b[c] === p ? 1 : b[c] === o ? -1 : 0;
    const mob = Math.round(100 * (mp - mo) / (mp + mo + 2)), fr = Math.round(100 * (fo - fm) / (fo + fm + 1));
    const stb = b[11] || b[18] || b[81] || b[88] ? stable(b, p) - stable(b, o) : 0, late = empty < 14;
    return pos * 4 + cor * 160 + mob * (late ? 4 : 8) + fr * (late ? 2 : 4) + stb * 30 + (empty < 8 ? (mine - theirs) * 6 : 0);
  }

  // Random keys for the table of positions (the same every time)
  const Z1 = [], Z2 = [];
  (function () { let a = 0x9e3779b9; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) | 0; }; for (let c = 0; c < 3; c++) { Z1.push(Int32Array.from({ length: 100 }, r)); Z2.push(Int32Array.from({ length: 100 }, r)); } })();
  const TBITS = 18, TMASK = (1 << TBITS) - 1, TK = new Int32Array(1 << TBITS), TD = new Int8Array(1 << TBITS), TF = new Int8Array(1 << TBITS), TV = new Int32Array(1 << TBITS), TM = new Int8Array(1 << TBITS);
  // Alpha-beta, iterative deepening, exact play at the end. o: { depth, exact, nodes, ms, noise, seed }
  function search(b0, p, o) {
    const b = Int8Array.from(b0), stack = new Int16Array(4096), t0 = Date.now();
    TK.fill(0); TD.fill(-1);
    let nodes = 0, out = false, deadline = o.ms ? t0 + o.ms : Infinity, budget = o.nodes || Infinity;
    const empties = () => { let e = 0; for (let i = 0; i < 64; i++) if (!b[IN[i]]) e++; return e; };
    const gen = q => { const l = []; for (let i = 0; i < 64; i++) { const s = IN[i]; if (!b[s] && flips(b, s, q)) l.push(s); } return l; };
    // every so often: is time up?
    const tick = () => { if (++nodes >= budget || ((nodes & 1023) === 0 && Date.now() > deadline)) out = true; };
    // a table of what was seen: the best move found there comes first next time
    let h1 = 0, h2 = 0;
    for (let i = 0; i < 64; i++) { const v = b[IN[i]]; if (v) { h1 ^= Z1[v][IN[i]]; h2 ^= Z2[v][IN[i]]; } }
    function mk(s, q, top) { const n = put(b, s, q, stack, top), o2 = 3 - q; h1 ^= Z1[q][s]; h2 ^= Z2[q][s]; for (let i = 0; i < n; i++) { const t = stack[top + i]; h1 ^= Z1[o2][t] ^ Z1[q][t]; h2 ^= Z2[o2][t] ^ Z2[q][t]; } return n; }
    function un(s, q, top, n) { const o2 = 3 - q; for (let i = 0; i < n; i++) { const t = stack[top + i]; h1 ^= Z1[o2][t] ^ Z1[q][t]; h2 ^= Z2[o2][t] ^ Z2[q][t]; } h1 ^= Z1[q][s]; h2 ^= Z2[q][s]; undoPut(b, s, q, stack, top, n); }
    function negamax(q, depth, alpha, beta, top, passed) {
      tick(); if (out) return 0;
      if (depth <= 0) return evaluate(b, q);
      const k1 = q === WHITE ? h1 ^ 0x5bd1e995 : h1, k2 = q === WHITE ? h2 ^ 0x27d4eb2f : h2, slot = k1 & TMASK, a0 = alpha;
      let first = 0;
      if (TK[slot] === k2) {
        first = TM[slot];
        if (TD[slot] >= depth) { const v = TV[slot], f = TF[slot]; if (f === 0) return v; if (f === 1 && v >= beta) return v; if (f === 2 && v <= alpha) return v; }
      }
      const list = gen(q);
      if (!list.length) {
        if (passed) { const c = count(b), d = q === BLACK ? c[0] - c[1] : c[1] - c[0]; return d > 0 ? 10000 + d : d < 0 ? -10000 + d : 0; }
        return -negamax(3 - q, depth, -beta, -alpha, top, true);
      }
      if (list.length > 1) list.sort((x, y) => (y === first) - (x === first) || W[y] - W[x]);
      let best = -1e9, bm = list[0];
      for (let i = 0; i < list.length; i++) {
        const s = list[i], n = mk(s, q, top);
        let v;
        if (i === 0) v = -negamax(3 - q, depth - 1, -beta, -alpha, top + n, false);
        else { v = -negamax(3 - q, depth - 1, -alpha - 1, -alpha, top + n, false); if (v > alpha && v < beta && !out) v = -negamax(3 - q, depth - 1, -beta, -alpha, top + n, false); }
        un(s, q, top, n);
        if (out) return 0;
        if (v > best) { best = v; bm = s; }
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      TK[slot] = k2; TD[slot] = depth; TV[slot] = best; TM[slot] = bm; TF[slot] = best >= beta ? 1 : best <= a0 ? 2 : 0;
      return best;
    }
    // exact: the final disc difference; the moves that leave the other side least choice first
    function solve(q, alpha, beta, top, passed, e) {
      tick(); if (out) return 0;
      const list = gen(q);
      if (!list.length) {
        if (passed) { const c = count(b), d = q === BLACK ? c[0] - c[1] : c[1] - c[0]; return d > 0 ? d + e : d < 0 ? d - e : 0; }   // empty squares go to the winner
        return -solve(3 - q, -beta, -alpha, top, true, e);
      }
      if (e > 6 && list.length > 1) { const sc = new Map(); for (const s of list) { const n = put(b, s, q, stack, top); sc.set(s, mobility(b, 3 - q) * 16 - W[s]); undoPut(b, s, q, stack, top, n); } list.sort((x, y) => sc.get(x) - sc.get(y)); }
      let best = -1e9;
      for (const s of list) {
        const n = put(b, s, q, stack, top), v = -solve(3 - q, -beta, -alpha, top + n, false, e - 1);
        undoPut(b, s, q, stack, top, n);
        if (out) return 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    const root = gen(p);
    if (!root.length) return { move: -1, score: 0, depth: 0, nodes };
    if (root.length === 1) return { move: OUT[root[0]], score: 0, depth: 0, nodes };
    const e = empties(), r = o.seed != null && K ? K.rng(o.seed) : Math.random;
    let order = root.slice().sort((x, y) => W[y] - W[x]), best = order[0], bestScore = 0, done = 0, exact = false;
    const rootRun = (fn) => {
      let alpha = -1e9, bm = order[0]; const sc = new Map();
      for (const s of order) {
        const n = mk(s, p, 0), v = -fn(s, n, o.noise ? -1e9 : alpha); un(s, p, 0, n);   // with noise every move needs its true score
        if (out) return null;
        sc.set(s, v); if (v > alpha) { alpha = v; bm = s; }
      }
      return { bm, alpha, sc };
    };
    if (e <= (o.exact || 0)) {
      // the exact answer gets half of the time; when that is not enough, the usual search gets the rest
      const all = budget, end = deadline; budget = all / 2; deadline = o.ms ? t0 + o.ms / 2 : Infinity;
      const res = rootRun((s, n, a) => solve(3 - p, -1e9, -a, n, false, e - 1));
      if (res) return { move: OUT[res.bm], score: res.alpha, depth: e, exact: true, nodes };
      out = false; budget = all; deadline = end;
    }
    for (let d = 1; d <= (o.depth || 1); d++) {
      const res = rootRun((s, n, a) => negamax(3 - p, d - 1, -1e9, -a, n, false));
      if (!res) break;
      done = d; best = res.bm; bestScore = res.alpha;
      // a little chance for the lower levels: one of the moves close to the best
      if (o.noise && d === o.depth) {
        const near = order.filter(s => res.sc.get(s) >= res.alpha - o.noise);
        best = near[Math.floor(r() * near.length)];
      }
      order.sort((x, y) => res.sc.get(y) - res.sc.get(x));
      if (Math.abs(bestScore) >= 10000) break;
    }
    return { move: OUT[best], score: bestScore, depth: done, exact, nodes };
  }

  // Five levels. 1: turns over the most it can, often not even that; 2: likes good squares, one move ahead;
  // 3: two moves ahead; 4: three ahead, exact from 10 left; 5: at least five ahead and exact from 12 left,
  // then deeper (exact from 15) as far as 1.6 s allow.
  const LEVELS = [
    { name: 'Beginner' }, { name: 'Casual', depth: 1, noise: 40 }, { name: 'Club', depth: 2, noise: 10, exact: 6 },
    { name: 'Strong', depth: 3, exact: 10 }, { name: 'Expert', depth: 14, exact: 15, nodes: 2500000, ms: 1600, least: { depth: 6, exact: 12 } }];
  // scale: a part of the level's time (tests); clock false: only the count of positions decides, the same on every machine
  function think(b, p, level, seed, scale, clock) {
    const L = LEVELS[Math.max(0, Math.min(4, level - 1))], r = seed != null && K ? K.rng(seed) : Math.random;
    const list = moves(b, p);
    if (!list.length) return { move: -1 };
    if (!L.depth) {                                         // greedy, but now and then any move at all
      if (r() < 0.35) return { move: list[Math.floor(r() * list.length)] };
      let most = 0; const fl = list.map(m => { const f = flips(b, IN[m], p); most = Math.max(most, f); return f; });
      const top = list.filter((m, i) => fl[i] === most);
      return { move: top[Math.floor(r() * top.length)] };
    }
    // without a clock the top level does what it always does at least (the same on every machine: tests)
    if (clock === false && L.least) return search(b, p, { depth: L.least.depth, exact: L.least.exact, seed });
    if (L.least) {
      // what it always does first; then more with the time it has
      const k = scale || 1, t = Date.now(), first = search(b, p, { depth: L.least.depth, exact: L.least.exact, seed });
      const left = L.ms * k - (Date.now() - t);
      if (first.exact || left < 60) return first;
      const more = search(b, p, { depth: L.depth, exact: L.exact, nodes: L.nodes * k, ms: left, seed });
      return more.exact || more.depth > L.least.depth ? more : first;
    }
    return search(b, p, { depth: L.depth, exact: L.exact, noise: L.noise, seed });
  }
  // What the worker is asked: { id, moves, level, hint } → { id, move }
  function handle(q) {
    const g = replay(q.moves || []);
    if (!g) return { id: q.id, move: -1, error: 'bad game' };
    const r = q.hint ? search(g.b, g.turn, { depth: 10, exact: 16, nodes: 400000, ms: q.ms || 900 }) : think(g.b, g.turn, q.level, q.seed, q.scale);
    return { id: q.id, move: r.move };
  }

  // =========================================================================
  // What is kept: games per level, counted per device so that two devices add up
  // { n: { device: { level: [won, lost, drawn, best margin] } } }
  // =========================================================================
  function clean(raw) {
    const o = { n: {} };
    Object.keys(raw.n || {}).forEach(dev => {
      const d = raw.n[dev]; if (!/^[\w-]{1,40}$/.test(dev) || !d || typeof d !== 'object') return;
      Object.keys(d).forEach(l => { const v = d[l]; if (!/^[1-5]$/.test(l) || !Array.isArray(v)) return; (o.n[dev] = o.n[dev] || {})[l] = [0, 1, 2, 3].map(i => Math.max(0, Math.min(1e6, Math.floor(+v[i]) || 0))).map((x, i) => (i === 3 ? Math.min(64, x) : x)); });
    });
    return o;
  }
  function merge(a, b) {
    const o = { n: {} };
    new Set(Object.keys(a.n).concat(Object.keys(b.n))).forEach(dev => {
      const x = a.n[dev] || {}, y = b.n[dev] || {}; o.n[dev] = {};
      new Set(Object.keys(x).concat(Object.keys(y))).forEach(l => { const p = x[l] || [0, 0, 0, 0], q = y[l] || [0, 0, 0, 0]; o.n[dev][l] = p.map((v, i) => Math.max(v, q[i])); });
    });
    return o;
  }
  // All devices together → { level: { won, lost, drawn, best } }
  function totals(s) {
    const t = {};
    for (let l = 1; l <= 5; l++) t[l] = { won: 0, lost: 0, drawn: 0, best: 0 };
    Object.values(s.n).forEach(d => Object.keys(d).forEach(l => { const v = d[l], x = t[l]; x.won += v[0]; x.lost += v[1]; x.drawn += v[2]; x.best = Math.max(x.best, v[3]); }));
    return t;
  }
  // The game at hand → a sound one or null
  function cleanGame(g) {
    if (!g || typeof g !== 'object' || !Array.isArray(g.moves)) return null;
    const moves2 = g.moves.slice(0, 130).map(m => (m === -1 ? -1 : m | 0));
    if (!replay(moves2)) return null;
    return { moves: moves2, mode: g.mode === 'two' ? 'two' : 'cpu', level: Math.max(1, Math.min(5, g.level | 0 || 2)), you: g.you === WHITE ? WHITE : BLACK };
  }

  const Game = { BLACK, WHITE, IN, OUT, start, flips, legal, moves, mobility, put, count, replay, mustPass, evaluate, stable, search, think, handle, LEVELS, clean, merge, totals, cleanGame };
  if (NODE) { module.exports = Game; return; }
  if (WORKER) {
    self.onmessage = e => { let r; try { r = handle(e.data || {}); } catch (err) { r = { id: (e.data || {}).id, move: -1, error: String(err) }; } self.postMessage(r); };
    return;
  }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('reversi.css');
  const ID = 'reversi', WORKER_URL = Cade.asset('reversi.js');
  const sqName = i => 'abcdefgh'[i & 7] + ((i >> 3) + 1);
  const colorName = c => (c === BLACK ? 'Black' : 'White');

  function open() {
    const F = K.panel({
      id: ID, title: '⚫ Reversi', game: true, sound: true, size: [440, 640],
      html: `
        <div class="ck-stage"><div class="rv-col">
          <div class="rv-row" data-row="top"><i class="rv-disc"></i><span class="rv-who"><span class="ck-k"></span><b class="ck-v"></b></span><span class="rv-say"></span></div>
          <canvas class="ck-hold" role="img"></canvas>
          <div class="rv-row" data-row="bottom"><i class="rv-disc"></i><span class="rv-who"><span class="ck-k"></span><b class="ck-v"></b></span><span class="rv-say"></span></div>
        </div></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo" aria-label="Undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="hint" aria-label="Hint">${K.icon('hint')}Hint</button>
          <button class="ck-tool" data-act="fresh" aria-label="New game">${K.icon('plus')}New game</button>
        </div>`,
      head: [{ id: 'stats', icon: 'chart', title: 'Statistics', run: () => stats() }],
      more: () => [{ label: 'Show possible moves', icon: 'eye', on: !!P.dots, run: () => { P.set('dots', P.dots ? 0 : 1); draw(); } }],
      help: `<p>Place a disc so that it closes in a line of the other color: straight or diagonal, any length. Those discs turn to your color.</p>
        <p>Dots show where you can play. If there is no move for you, you pass.</p>
        <p>When nobody can move, the one with more discs wins.</p>
        <p>Corners can never be turned over again: they are worth a lot.</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> choose a square, <kbd>Enter</kbd> place, <kbd>U</kbd> undo, <kbd>H</kbd> hint, <kbd>N</kbd> new game</p>`,
      layout, save,
      back: () => (cursor >= 0 ? (cursor = -1, draw(), true) : false),
      keys(k) {
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[k];
        if (d) { if (cursor < 0) cursor = G.last >= 0 ? G.last : 19; else { const c = (cursor & 7) + (d === 1 ? 1 : d === -1 ? -1 : 0), r = (cursor >> 3) + (d === 8 ? 1 : d === -8 ? -1 : 0); if (c >= 0 && c < 8 && r >= 0 && r < 8) cursor = r * 8 + c; } F.say(sqName(cursor) + (G.st.b[IN[cursor]] ? ', ' + colorName(G.st.b[IN[cursor]]) : yours() && legal(G.st.b, IN[cursor], G.st.turn) ? ', possible move' : '')); draw(); return true; }
        if (k === 'Enter' || k === ' ') { if (cursor < 0) cursor = 19; tap(cursor); return true; }
        const act = { u: 'undo', undo: 'undo', h: 'hint', n: 'fresh' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { dots: 1, game: null, mode: 'cpu', level: 2, color: 'b', alt: BLACK, dev: '' });
    if (!P.dev) P.set('dev', K.uid().replace(/[^\w-]/g, '').slice(0, 16) || 'dev');
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    let G = null;                     // { moves, mode, level, you, st, last, over, id }
    let cursor = -1, hint = -1, anim = [], drop = null, think = null, waitPass = 0, games = 0, S = 0;

    // ---- a game
    const cpu = () => G.mode === 'cpu';
    const yours = () => !G.over && !think && !waitPass && (!cpu() || G.st.turn === G.you);
    function setUp(g) {
      stopThinking(); F.stop(waitPass); waitPass = 0;
      let list = g.moves.slice(), st = replay(list);
      if (!st) { list = []; st = replay(list); }
      G = { moves: list, mode: g.mode, level: g.level, you: g.you, st, last: -1, over: st.over, id: ++games };
      for (let i = G.moves.length - 1; i >= 0; i--) if (G.moves[i] >= 0) { G.last = G.moves[i]; break; }
      anim = []; drop = null; hint = -1;
      F.unsheet(); hud(); layout();
      if (G.over) F.later(finish, 300); else F.later(next, 260);
      if (!G.moves.length) F.coach('Tap a dot: the discs you close in turn your color'); else F.coach.done();
    }
    function fresh(o) {
      o = Object.assign({ mode: P.mode, level: P.level, color: P.color }, o || {});
      P.set('mode', o.mode); P.set('level', o.level); P.set('color', o.color);
      let you = o.color === 'w' ? WHITE : BLACK;
      if (o.color === 'a') { you = P.alt === WHITE ? WHITE : BLACK; P.set('alt', 3 - you); }
      setUp({ moves: [], mode: o.mode, level: o.level, you });
      save();
    }
    function save() { if (G) P.set('game', G.over ? null : { moves: G.moves.slice(), mode: G.mode, level: G.level, you: G.you }); }

    // the move m (or -1, a pass) for the side to move
    function apply(m) {
      const was = G.st, p = was.turn;
      G.moves.push(m);
      G.st = replay(G.moves);
      hint = -1; cursor = cursor >= 0 ? m : -1;
      if (m >= 0) {
        G.last = m;
        const turned = G.st.done[G.st.done.length - 1][1], now = performance.now();
        if (!K.still()) {
          drop = { s: m, t0: now, c: p };
          // one after the other, outward from the placed disc
          anim = anim.filter(a => now - a.t0 < a.dur).concat(turned.map(s => ({ s, from: 3 - p, to: p, t0: now + 70 + 55 * (Math.max(Math.abs((s >> 3) - (m >> 3)), Math.abs((s & 7) - (m & 7))) - 1), dur: 210 })));
          L.start();
        }
        F.play('put', { up: p === BLACK ? 0 : 3 }); F.buzz(8);
        F.later(() => F.play('flip'), 120);
        F.say((cpu() ? (p === G.you ? 'You' : 'Computer') : colorName(p)) + ' played ' + sqName(m) + ', ' + K.plural(turned.length, 'disc') + ' turned. ' + count(G.st.b).join(' to '));
      }
      G.over = G.st.over;
      hud(); draw(); save();
      F.later(next, m >= 0 && !K.still() ? 380 + 55 * 6 : 60);
    }
    // what comes now: the end, a pass, the computer, or the player
    function next() {
      if (!G || think) return;
      if (G.over) { finish(); return; }
      const st = G.st, p = st.turn;
      if (mustPass(st.b, p)) {
        if (waitPass) return;
        F.flash(cpu() ? (p === G.you ? 'No move for you: pass' : 'The computer passes') : 'No move for ' + colorName(p) + ': pass', 1300);
        F.play('bad');
        waitPass = F.later(() => { waitPass = 0; apply(-1); }, 1200);
        hud();
        return;
      }
      if (cpu() && p !== G.you) ask();
      else hud();
    }
    function tap(i) {
      if (!G || i < 0 || i > 63) return;
      if (G.over) { finish(); return; }
      if (!yours()) return;
      if (!legal(G.st.b, IN[i], G.st.turn)) { F.play('bad'); if (!G.st.b[IN[i]]) F.flash(P.dots ? 'Only on a dot' : 'That closes in nothing', 900); return; }
      F.coach.done();
      apply(i);
    }

    // ---- the computer, in a worker
    let worker = null, noWorker = false, asks = 0;
    function makeWorker() {
      if (worker || noWorker) return worker;
      try {
        worker = new Worker(WORKER_URL);
        worker.onmessage = e => answer(e.data || {});
        worker.onerror = e => { if (e && e.preventDefault) e.preventDefault(); kill(); noWorker = true; if (think) local(think.q); };
      } catch (e) { worker = null; noWorker = true; }
      return worker;
    }
    function kill() { if (worker) { try { worker.terminate(); } catch (e) {} worker = null; } }
    F.off(kill);
    function send(q) { const w = makeWorker(); if (w) { try { w.postMessage(q); return; } catch (e) { noWorker = true; } } local(q); }
    // without a worker: a shorter search on the page, after a picture
    function local(q) { F.later(() => answer(handle(Object.assign({}, q, { scale: 0.05, ms: 120 }))), 30); }
    function ask() {
      const q = { id: ++asks, moves: G.moves.slice(), level: G.level };
      think = { q, t0: performance.now(), game: G.id, ply: G.moves.length };
      hud(); send(q);
    }
    function askHint() {
      const q = { id: ++asks, moves: G.moves.slice(), hint: true, ms: 700 };
      think = { q, t0: performance.now(), game: G.id, ply: G.moves.length, hint: true };
      hud(); send(q);
    }
    function answer(r) {
      if (!think || r.id !== think.q.id) return;
      const t = think, wait = Math.max(0, (t.hint ? 150 : 450) - (performance.now() - t.t0));
      F.later(() => {
        if (think !== t || !G || G.id !== t.game || G.moves.length !== t.ply) return;
        think = null;
        if (t.hint) { hint = r.move; hud(); L.start(); F.say('Try ' + sqName(hint)); return; }
        if (r.move >= 0 && legal(G.st.b, IN[r.move], G.st.turn)) apply(r.move);
        else { const l = moves(G.st.b, G.st.turn); apply(l.length ? l[0] : -1); }
      }, wait);
    }
    function stopThinking() { if (think) { think = null; kill(); } }

    // ---- the buttons
    const acts = {
      undo() {
        if (!G || !G.moves.length) return;
        stopThinking(); F.stop(waitPass); waitPass = 0;
        const list = G.moves.slice();
        if (cpu()) {
          // back to before the last move of the player (and what came after it)
          let st = replay(list), cut = -1;
          for (let i = list.length - 1; i >= 0; i--) { const b4 = replay(list.slice(0, i)); if (list[i] >= 0 && b4.turn === G.you) { cut = i; break; } }
          if (cut < 0) return;
          st = list.slice(0, cut);
          setUp({ moves: st, mode: G.mode, level: G.level, you: G.you });
        } else {
          while (list.length && list[list.length - 1] === -1) list.pop();
          list.pop();
          setUp({ moves: list, mode: G.mode, level: G.level, you: G.you });
        }
        F.play('slide'); save();
      },
      hint() { if (!G || !yours()) return; askHint(); },
      fresh() { choose(); }
    };
    F.acts(acts);
    F.off(K.drag(C.el, {
      down(p) { p.i = at(p.x, p.y); return true; },
      up(p) { const i = at(p.x, p.y); if (i >= 0 && (i === p.i || !p.moved)) { cursor = -1; tap(i); } }
    }));

    function choose() {
      let mode = P.mode, level = P.level, color = P.color;
      const node = K.el('div', { class: 'rv-new' });
      const m = K.seg({ options: [['cpu', 'Computer', 'robot'], ['two', 'Two players', 'users']], value: mode, onChange: v => { mode = v; show(); } });
      const lv = K.seg({ options: LEVELS.map((l, i) => [i + 1, String(i + 1)]), value: level, onChange: v => { level = +v; show(); } });
      const co = K.seg({ options: [['b', 'Black'], ['w', 'White'], ['a', 'Take turns']], value: color, onChange: v => { color = v; } });
      const name = K.el('div', { class: 'ck-k rv-lvname' });
      const part = (k, n) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, k), n]);
      const cpuPart = K.el('div', { class: 'rv-cpu' }, [part('Level', lv), name, part('You play', co)]);
      node.append(part('Against', m), cpuPart);
      function show() { cpuPart.hidden = mode !== 'cpu'; name.textContent = LEVELS[level - 1].name + (level === 1 ? ' · just learned' : level === 5 ? ' · thinks longest' : ''); }
      show();
      F.sheet({ title: 'New game', node, buttons: [{ label: 'Start', go: true, run: () => { fresh({ mode, level, color }); } }] });
    }

    function stats() {
      const t = totals(D.state);
      const rows = LEVELS.map((l, i) => { const x = t[i + 1], n = x.won + x.lost + x.drawn; return `<tr${G && cpu() && G.level === i + 1 ? ' class="on"' : ''}><th>${i + 1}<small>${l.name}</small></th><td>${x.won}</td><td>${x.lost}</td><td>${x.drawn}</td><td>${n ? Math.round(x.won / n * 100) + '%' : '–'}</td><td>${x.best ? '+' + x.best : '–'}</td></tr>`; }).join('');
      F.sheet({ title: 'Statistics', html: `<table class="rv-stats"><thead><tr><th class="ck-k">Level</th><th class="ck-k">Won</th><th class="ck-k">Lost</th><th class="ck-k">Drawn</th><th class="ck-k">Rate</th><th class="ck-k">Best</th></tr></thead><tbody>${rows}</tbody></table>` });
    }

    function finish() {
      if (!G || !G.over || G.shown) return;
      G.shown = true;
      const [nb, nw] = count(G.st.b), d = nb - nw;
      let title, won = false;
      if (cpu()) {
        const mine = G.you === BLACK ? d : -d;
        won = mine > 0;
        title = mine > 0 ? 'You win' : mine < 0 ? 'The computer wins' : 'A draw';
        const rec = ((D.state.n[P.dev] = D.state.n[P.dev] || {})[G.level] = D.state.n[P.dev][G.level] || [0, 0, 0, 0]);
        rec[mine > 0 ? 0 : mine < 0 ? 1 : 2]++;
        const better = mine > 0 && mine > totals(D.state)[G.level].best;
        if (mine > 0) rec[3] = Math.max(rec[3], mine);
        D.save();
        const t = totals(D.state)[G.level];
        F.result({ title, html: score(nb, nw), rows: [['Level', LEVELS[G.level - 1].name], ['Margin', (mine > 0 ? '+' : '') + mine, better], ['Record', t.won + '–' + t.lost + (t.drawn ? '–' + t.drawn : '')]], party: won, buttons: [{ label: 'New game', go: true, run: () => { fresh(); } }] });
        F.play(won ? 'win' : mine < 0 ? 'lose' : 'star');
      } else {
        title = d > 0 ? 'Black wins' : d < 0 ? 'White wins' : 'A draw';
        F.result({ title, html: score(nb, nw), party: d !== 0, buttons: [{ label: 'New game', go: true, run: () => { fresh(); } }] });
        F.play('win');
      }
      P.set('game', null);
      hud();
    }
    const score = (nb, nw) => `<div class="rv-score"><i class="rv-disc b"></i><b>${nb}</b><span>–</span><b>${nw}</b><i class="rv-disc w"></i></div>`;

    // the one below is the player (in two-player games black), the computer above
    const rowOf = c => ((cpu() ? G.you : BLACK) === c ? 'bottom' : 'top');
    function hud() {
      if (!G) return;
      const n = count(G.st.b), turn = G.st.turn;
      let state = '';
      [BLACK, WHITE].forEach(c => {
        const row = F.q('[data-row="' + rowOf(c) + '"]'), mine = !G.over && turn === c;
        row.querySelector('.rv-disc').className = 'rv-disc ' + (c === BLACK ? 'b' : 'w');
        row.querySelector('.ck-k').textContent = cpu() ? (c === G.you ? 'You' : 'Computer · ' + LEVELS[G.level - 1].name) : colorName(c);
        row.querySelector('.ck-v').textContent = n[c - 1];
        const say = G.over ? (n[c - 1] > n[2 - c] ? 'Wins' : n[0] === n[1] ? 'Draw' : '') : !mine ? '' : waitPass ? 'Passes' : think && !think.hint ? 'Thinking…' : cpu() ? (c === G.you ? 'Your move' : '') : 'To move';
        row.querySelector('.rv-say').textContent = say;
        row.classList.toggle('on', mine || (G.over && say === 'Wins'));
        row.classList.toggle('busy', mine && !!think && !think.hint);
        if (mine || (G.over && say)) state = (cpu() ? (c === G.you ? 'you' : 'computer') : colorName(c)) + ': ' + say;
      });
      F.q('[data-act="undo"]').disabled = !G.moves.some((m, i) => m >= 0 && (!cpu() || replay(G.moves.slice(0, i)).turn === G.you));
      F.q('[data-act="hint"]').disabled = !yours();
      C.el.setAttribute('aria-label', 'Reversi board. Black ' + n[0] + ', white ' + n[1] + '. ' + state);
    }

    // ---- the board
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight, row = F.q('.rv-row'), wide = F.root.classList.contains('ck-wide');
      if (!w || !h) return;
      // the rows above and below the board, or (sideways) beside it
      S = Math.floor(Math.max(120, wide ? Math.min(h, w - Math.max(120, row.offsetWidth) - 12) : Math.min(w, h - 2 * row.offsetHeight - 12)));
      S = Math.min(S, 640);
      C.size(S, S);
      F.q('.rv-col').style.width = wide ? '' : S + 'px';
      draw();
    }
    const PAD = () => Math.max(6, Math.round(S * 0.025));
    const cell = () => (S - 2 * PAD()) / 8;
    function at(x, y) { const c = Math.floor((x - PAD()) / cell()), r = Math.floor((y - PAD()) / cell()); return c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : -1; }
    function step() {
      const now = performance.now();
      anim = anim.filter(a => now < a.t0 + a.dur);
      if (drop && now > drop.t0 + 180) drop = null;
      draw();
      if (!anim.length && !drop && hint < 0) L.stop();
    }
    F.onTheme(() => draw());

    function felt(col) { return col.dark ? ['#1f4f47', '#173d37', 'rgba(0,0,0,.42)'] : ['#3f8676', '#357263', 'rgba(0,0,0,.3)']; }
    function disc(g, x, y, r, c, sx, lift) {
      g.save(); g.translate(x, y);
      // shadow
      g.fillStyle = 'rgba(0,0,0,' + (0.32 + lift * 0.1) + ')'; g.beginPath(); g.ellipse(r * 0.08, r * (0.14 + lift * 0.2), r * Math.max(0.2, sx), r * 0.98, 0, 0, 7); g.fill();
      g.translate(0, -lift * r * 0.12);
      g.scale(Math.max(0.04, sx), 1);
      const gr = g.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.08, 0, 0, r * 1.05);
      if (c === BLACK) { gr.addColorStop(0, '#6a6a68'); gr.addColorStop(0.35, '#2a2a29'); gr.addColorStop(1, '#0c0c0c'); }
      else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#f1f0ec'); gr.addColorStop(1, '#c6c5bd'); }
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      g.lineWidth = Math.max(1, r * 0.06); g.strokeStyle = c === BLACK ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.18)'; g.stroke();
      g.restore();
    }
    function draw() {
      if (!G || !S) return;
      const g = C.clear(), col = K.colors(), pad = PAD(), z = cell(), b = G.st.b, now = performance.now(), fc = felt(col);
      K.rr(g, 0, 0, S, S, Math.max(6, S * 0.02)); g.fillStyle = fc[1]; g.fill();
      const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, fc[0]); bg.addColorStop(1, fc[1]);
      g.fillStyle = bg; g.fillRect(pad, pad, z * 8, z * 8);
      g.strokeStyle = fc[2]; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 8; i++) { const v = Math.round(pad + i * z) + 0.5; g.moveTo(pad, v); g.lineTo(pad + z * 8, v); g.moveTo(v, pad); g.lineTo(v, pad + z * 8); }
      g.stroke();
      g.fillStyle = fc[2]; [[2, 2], [2, 6], [6, 2], [6, 6]].forEach(([r, c]) => { g.beginPath(); g.arc(pad + c * z, pad + r * z, Math.max(2, z * 0.06), 0, 7); g.fill(); });
      const R = z * 0.41, mid = i => [pad + ((i & 7) + 0.5) * z, pad + ((i >> 3) + 0.5) * z];
      const turning = {}; anim.forEach(a => { turning[a.s] = a; });
      for (let i = 0; i < 64; i++) {
        let v = b[IN[i]]; if (!v) continue;
        const [x, y] = mid(i); let sx = 1, lift = 0, r = R;
        const a = turning[i];
        if (a) { const k = K.clamp((now - a.t0) / a.dur, 0, 1); v = k < 0.5 ? a.from : a.to; sx = Math.abs(Math.cos(Math.PI * k)); lift = Math.sin(Math.PI * k); }
        if (drop && drop.s === i) { const k = K.clamp((now - drop.t0) / 180, 0, 1); r = R * (1.18 - 0.18 * k); lift = 1 - k; }
        disc(g, x, y, r, v, sx, lift);
      }
      // the last move: a small mark on its disc
      if (G.last >= 0 && b[IN[G.last]]) { const [x, y] = mid(G.last); g.fillStyle = b[IN[G.last]] === BLACK ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(x, y, Math.max(2.5, z * 0.07), 0, 7); g.fill(); }
      // where the player may go
      if (yours() && (P.dots || hint >= 0)) {
        const p = G.st.turn;
        for (let i = 0; i < 64; i++) if (!b[IN[i]] && legal(b, IN[i], p)) { if (!P.dots && i !== hint) continue; const [x, y] = mid(i); g.fillStyle = p === BLACK ? 'rgba(0,0,0,.36)' : 'rgba(255,255,255,.46)'; g.beginPath(); g.arc(x, y, Math.max(3, z * 0.1), 0, 7); g.fill(); }
      }
      if (hint >= 0) { const [x, y] = mid(hint), k = K.still() ? 1 : 0.55 + 0.45 * Math.sin(now / 170); g.strokeStyle = K.alpha('#ffd56b', 0.5 + 0.5 * k); g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * (0.8 + 0.12 * k), 0, 7); g.stroke(); }
      if (cursor >= 0) { const x = pad + (cursor & 7) * z, y = pad + (cursor >> 3) * z; g.strokeStyle = col.accent; g.lineWidth = 3; K.rr(g, x + 2, y + 2, z - 4, z - 4, 4); g.stroke(); }
    }

    F.peek = () => ({ G, think: !!think, hint, at: i => { const r = C.el.getBoundingClientRect(), z = cell(); return [r.left + PAD() + ((i & 7) + 0.5) * z, r.top + PAD() + ((i >> 3) + 0.5) * z]; } });   // for tests

    // ---- go on where it was left
    const was = cleanGame(P.game);
    if (was) setUp(was); else fresh();
  }

  Cade.registerWidget({
    name: 'Reversi',
    description: 'Turn the other color over by closing it in — five computer levels or two players',
    icon: '⚫',
    tags: 'game,board,reversi,strategy,cpu,2 player,discs,flip,classic,pass and play',
    open
  });
})();
