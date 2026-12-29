/* FreeCell & More — four games of patience in one: FreeCell, TriPeaks, Pyramid and Golf.
 * Each keeps its own game going. Every deal is checked by a solver before it is dealt (in slices,
 * so that the page goes on), which also gives the hints. FreeCell deals carry the classic numbers.
 * Rules, deals and solvers need no page: node txt/widgets/patience/patience.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Cards: 0–51, suit = id / 13 (0 ♠, 1 ♥, 2 ♣, 3 ♦: the odd ones are red), rank = id % 13 + 1
  // =========================================================================
  const suit = c => (c / 13) | 0, rank = c => (c % 13) + 1, red = c => suit(c) & 1;
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
  const cardName = c => ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'][rank(c)] + ' of ' + SUITS[suit(c)];
  const shuffled = seed => K.rng(seed).shuffle(Array.from({ length: 52 }, (x, i) => i));
  // A generator run to its end at once (node, tests)
  const finish = g => { let s; do s = g.next(); while (!s.done); return s.value; };

  // =========================================================================
  // FreeCell. cols: 8 lists, bottom first; cells: 4 (-1 empty); home: the rank on each suit's pile.
  // A move is [from, to, n]: places 0–7 columns, 8–11 cells, 12 home.
  // =========================================================================
  const HOME = 12;
  // The classic numbered deals (1 – 32000): the same cards as everywhere else.
  function fcDeal(n) {
    let seed = n >>> 0;
    const rnd = () => { seed = (seed * 214013 + 2531011) % 2147483648; return seed >> 16; };
    const deck = Array.from({ length: 52 }, (x, i) => i), cols = [[], [], [], [], [], [], [], []];
    const ms = c => [2, 3, 1, 0][c & 3] * 13 + (c >> 2);          // that order is clubs, diamonds, hearts, spades
    for (let i = 0; i < 52; i++) { const left = 52 - i, j = rnd() % left, t = deck[j]; deck[j] = deck[left - 1]; deck[left - 1] = t; cols[i % 8].push(ms(t)); }
    return { cols, cells: [-1, -1, -1, -1], home: [0, 0, 0, 0] };
  }
  const fcCopy = s => ({ cols: s.cols.map(c => c.slice()), cells: s.cells.slice(), home: s.home.slice() });
  const fits = (a, b) => rank(a) === rank(b) - 1 && red(a) !== red(b);
  const runLen = col => { let n = col.length ? 1 : 0; while (n < col.length && fits(col[col.length - n], col[col.length - n - 1])) n++; return n; };
  const toHome = (s, c) => c >= 0 && s.home[suit(c)] === rank(c) - 1;
  // how many cards may move at once into a column (empty: the target itself doesn't count)
  const room = (s, toEmpty) => (s.cells.filter(x => x < 0).length + 1) * Math.pow(2, s.cols.filter(c => !c.length).length - (toEmpty ? 1 : 0));
  function fcLegal(s, m) {
    const [f, t, n] = m;
    if (f === t || f < 0 || f > 11 || t < 0 || t > 12 || !(n >= 1)) return false;
    const src = f < 8 ? s.cols[f] : null, card = f < 8 ? src[src.length - n] : s.cells[f - 8];
    if (card == null || card < 0 || (f >= 8 && n !== 1) || (f < 8 && (n > src.length || n > runLen(src)))) return false;
    if (t === HOME) return n === 1 && toHome(s, card);
    if (t >= 8) return n === 1 && s.cells[t - 8] < 0;
    const dst = s.cols[t];
    if (dst.length && !fits(card, dst[dst.length - 1])) return false;
    return n <= room(s, !dst.length);
  }
  function fcApply(s, m) {                         // changes s; the move must be legal
    const [f, t, n] = m, cards = f < 8 ? s.cols[f].splice(s.cols[f].length - n, n) : [s.cells[f - 8]];
    if (f >= 8) s.cells[f - 8] = -1;
    if (t === HOME) s.home[suit(cards[0])]++; else if (t >= 8) s.cells[t - 8] = cards[0]; else s.cols[t].push(...cards);
    return s;
  }
  const fcWon = s => s.home.every(h => h === 13);
  // Cards that may go home without any risk: low ones, or when both piles of the other color are close behind
  function fcSafe(s, c) { const r = rank(c), o = red(c) ? [0, 2] : [1, 3]; return toHome(s, c) && (r <= 2 || (s.home[o[0]] >= r - 1 && s.home[o[1]] >= r - 1)); }
  function fcAuto(s) {                             // → the moves home that are safe, made on s
    const out = [];
    for (let go = true; go;) {
      go = false;
      for (let i = 0; i < 12; i++) {
        const c = i < 8 ? s.cols[i][s.cols[i].length - 1] : s.cells[i - 8];
        if (c != null && c >= 0 && fcSafe(s, c)) { const m = [i, HOME, 1]; fcApply(s, m); out.push(m); go = true; }
      }
    }
    return out;
  }
  // Won anyway: every column runs downward, so all can go home in turn
  const fcSorted = s => s.cols.every(c => c.every((x, i) => !i || rank(x) < rank(c[i - 1])));
  function fcFinish(s) { const t = fcCopy(s), out = []; for (let k = 0; k < 60 && !fcWon(t); k++) for (let i = 0; i < 12; i++) { const c = i < 8 ? t.cols[i][t.cols[i].length - 1] : t.cells[i - 8]; if (c != null && c >= 0 && toHome(t, c)) { const m = [i, HOME, 1]; fcApply(t, m); out.push(m); } } return out; }
  // Every move that makes sense (the solver's choice; the page's tap uses fcBest)
  function fcMoves(s) {
    const out = [], free = s.cells.indexOf(-1), emptyTo = s.cols.findIndex(c => !c.length);
    for (let i = 0; i < 12; i++) { const c = i < 8 ? s.cols[i][s.cols[i].length - 1] : s.cells[i - 8]; if (c != null && c >= 0 && toHome(s, c)) out.push([i, HOME, 1]); }
    for (let f = 0; f < 8; f++) {
      const src = s.cols[f]; if (!src.length) continue;
      const run = runLen(src);
      for (let t = 0; t < 8; t++) {
        if (t === f || !s.cols[t].length) continue;
        const top = s.cols[t][s.cols[t].length - 1];
        for (let n = 1; n <= run; n++) if (fits(src[src.length - n], top)) { if (n <= room(s, false)) out.push([f, t, n]); break; }
      }
      if (emptyTo >= 0 && run < src.length) { const n = Math.min(run, room(s, true)); out.push([f, emptyTo, n]); if (n > 1) out.push([f, emptyTo, 1]); }
    }
    for (let i = 0; i < 4; i++) {
      const c = s.cells[i]; if (c < 0) continue;
      for (let t = 0; t < 8; t++) { const d = s.cols[t]; if (d.length && fits(c, d[d.length - 1])) out.push([8 + i, t, 1]); }
      if (emptyTo >= 0) out.push([8 + i, emptyTo, 1]);
    }
    if (free >= 0) for (let f = 0; f < 8; f++) if (s.cols[f].length) out.push([f, 8 + free, 1]);
    return out;
  }
  const fcKey = s => s.cols.map(c => String.fromCharCode(...c.map(x => x + 40))).sort().join('|') + '#' + s.cells.filter(x => x >= 0).sort((a, b) => a - b).join(',');
  // How far from home: cards not home, how deep the next cards of each suit lie, columns out of
  // order, free room. W: the weights (the solver tries a few sets in turn).
  function fcScore(s, W) {
    let h = 0, deep = 0, broken = 0;
    for (let k = 0; k < 4; k++) h += 13 - s.home[k];
    s.cols.forEach(c => {
      for (let i = 1; i < c.length; i++) if (!fits(c[i], c[i - 1])) broken++;
      for (let i = 0; i < c.length; i++) { const need = rank(c[i]) - s.home[suit(c[i])]; if (need <= W.l) deep += (c.length - 1 - i) * (W.l + 1 - need); }
    });
    return h * 3 + deep * W.d + broken * 2 + s.cells.filter(x => x >= 0).length * W.c - s.cols.filter(c => !c.length).length * W.e;
  }
  const FC_W = [{ d: 2, c: 2, e: 3, g: 0.25, l: 1 }, { d: 1, c: 1.5, e: 2, g: 0.2, l: 3 }, { d: 1, c: 1, e: 2, g: 0.25, l: 2 }];
  // Best first, with the safe moves home made along the way. → { way: [move …] } | { way: null }
  function* fcSearch(start, budget, W) {
    const heap = [], seen = new Set(), first = fcCopy(start), auto0 = fcAuto(first);
    const push = x => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= x.f) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
    const path = x => { const out = []; for (let y = x; y; y = y.up) if (y.ms) out.unshift(...y.ms); return out; };
    push({ s: first, f: 0, g: 0, ms: auto0, up: null }); seen.add(fcKey(first));
    let n = 0;
    while (heap.length) {
      const x = pop();
      if (fcWon(x.s)) return { way: path(x) };
      if (fcSorted(x.s)) return { way: path(x).concat(fcFinish(x.s)) };
      if (++n > budget) return { way: null };
      if (n % 250 === 0) yield n;
      for (const m of fcMoves(x.s)) {
        const s = fcApply(fcCopy(x.s), m), ms = [m].concat(fcAuto(s)), k = fcKey(s);
        if (seen.has(k)) continue;
        seen.add(k);
        push({ s, f: fcScore(s, W) + (x.g + 1) * W.g, g: x.g + 1, ms, up: x });
      }
    }
    return { way: null, sure: true };
  }
  function* fcSolver(start, budget) {
    for (const W of FC_W) { const r = yield* fcSearch(start, budget, W); if (r.way || r.sure) return r; }
    return { way: null };
  }
  const FC_BAD = [11982];                          // the one deal of the 32000 that can't be won

  // =========================================================================
  // TriPeaks, Pyramid, Golf: a tableau of places, a stock and a waste.
  // s: { deck, gone: [place taken], stock: next card to draw (index), waste: [cards], … }
  // =========================================================================
  const near = (a, b, wrap) => { const d = Math.abs(rank(a) - rank(b)); return d === 1 || (wrap && d === 12); };

  // TriPeaks: 28 places in rows of 3, 6, 9, 10. cover[i]: the places that lie on place i.
  const TP_COVER = (() => {
    const cov = [];
    for (let p = 0; p < 3; p++) cov[p] = [3 + 2 * p, 4 + 2 * p];
    for (let j = 0; j < 6; j++) { const p = j >> 1, b = 9 + 3 * p + (j & 1); cov[3 + j] = [b, b + 1]; }
    for (let j = 0; j < 9; j++) cov[9 + j] = [18 + j, 19 + j];
    for (let j = 0; j < 10; j++) cov[18 + j] = [];
    return cov;
  })();
  // Golf: 7 columns of 5; place = col * 5 + row (row 4 on top at the start).
  // Pyramid: 28 places in rows of 1 … 7; place of (row r, i) = r * (r + 1) / 2 + i.
  const PY_COVER = (() => { const c = []; for (let r = 0; r < 7; r++) for (let i = 0; i <= r; i++) c.push(r < 6 ? [(r + 1) * (r + 2) / 2 + i, (r + 1) * (r + 2) / 2 + i + 1] : []); return c; })();
  const isOpen = (cov, gone, i) => !gone[i] && cov[i].every(j => gone[j]);

  const GAMES = {};
  GAMES.tripeaks = {
    places: 28, stockN: 23,
    deal(seed) { const deck = shuffled('tripeaks:' + seed); return { deck, gone: Array(28).fill(0), stock: 29, waste: [deck[28]], run: 0, score: 0 }; },
    // moves: a place 0–27, or 'd' (draw)
    legal(s, m) { if (m === 'd') return s.stock < 52; return m >= 0 && m < 28 && isOpen(TP_COVER, s.gone, m) && near(s.deck[m], s.waste[s.waste.length - 1], true); },
    apply(s, m) {
      if (m === 'd') { s.waste.push(s.deck[s.stock++]); s.run = 0; return s; }
      s.gone[m] = 1; s.waste.push(s.deck[m]); s.run++; s.score += s.run;
      if (m < 3) s.score += 15;                    // a peak cleared
      if (this.won(s)) s.score += 30 + (52 - s.stock) * 5;
      return s;
    },
    moves(s) { const o = []; for (let i = 27; i >= 0; i--) if (this.legal(s, i)) o.push(i); if (s.stock < 52) o.push('d'); return o; },
    won: s => s.gone.slice(0, 3).every(Boolean) && s.gone.every(Boolean),
    key: s => s.gone.reduce((k, g, i) => k + (g ? Math.pow(2, i) : 0), 0) * 4096 + s.stock * 64 + rank(s.waste[s.waste.length - 1]),   // only the rank on the waste matters
    copy: s => ({ deck: s.deck, gone: s.gone.slice(), stock: s.stock, waste: s.waste.slice(), run: s.run, score: s.score }),
    open: (s, i) => isOpen(TP_COVER, s.gone, i),
    left: s => s.gone.filter(g => !g).length
  };
  GAMES.golf = {
    places: 35, stockN: 16,
    // Made with a way to win: the plays and draws first (runs up and down by one), then the plays
    // are dealt into the columns in that order, the first of each on top. → { s, way }
    make(seed) {
      const r = K.rng('golf:' + seed), go = 0.62 + r() * 0.18;
      for (;;) {
        const left = r.shuffle(Array.from({ length: 52 }, (x, i) => i)), take = c => left.splice(left.indexOf(c), 1)[0];
        const w0 = left.pop(), plays = [], draws = [], way = [];
        let cur = rank(w0);
        while (plays.length < 35) {
          const can = left.filter(c => Math.abs(rank(c) - cur) === 1);
          if (can.length && (r() < go || draws.length === 16)) { const c = take(r.pick(can)); plays.push(c); way.push(-1); cur = rank(c); }
          else if (draws.length < 16) { const c = left.pop(); draws.push(c); way.push('d'); cur = rank(c); }
          else break;
        }
        if (plays.length < 35) continue;
        const cols = r.shuffle([0, 1, 2, 3, 4, 5, 6].flatMap(c => [c, c, c, c, c])), deck = Array(52), h = [0, 0, 0, 0, 0, 0, 0];
        let k = 0;
        way.forEach((m, i) => { if (m === 'd') return; const c = cols[k], p = plays[k++]; deck[c * 5 + 4 - h[c]++] = p; way[i] = c; });
        deck[35] = w0; draws.concat(r.shuffle(left)).forEach((c, i) => { deck[36 + i] = c; });
        return { s: { deck, gone: Array(35).fill(0), stock: 36, waste: [w0], run: 0, score: 0 }, way };
      }
    },
    deal(seed) { return this.make(seed).s; },
    top: (s, c) => { for (let r = 4; r >= 0; r--) if (!s.gone[c * 5 + r]) return c * 5 + r; return -1; },
    // moves: a column 0–6, or 'd'. No turning the corner from king to ace.
    legal(s, m) { if (m === 'd') return s.stock < 52; const p = m >= 0 && m < 7 ? this.top(s, m) : -1; return p >= 0 && near(s.deck[p], s.waste[s.waste.length - 1], false); },
    apply(s, m) {
      if (m === 'd') { s.waste.push(s.deck[s.stock++]); s.run = 0; return s; }
      const p = this.top(s, m); s.gone[p] = 1; s.waste.push(s.deck[p]); s.run++; s.score += s.run;
      if (this.won(s)) s.score += 30 + (52 - s.stock) * 5;
      return s;
    },
    moves(s) { const o = []; for (let c = 0; c < 7; c++) if (this.legal(s, c)) o.push(c); if (s.stock < 52) o.push('d'); return o; },
    won: s => s.gone.every(Boolean),
    key: s => { let k = 0; for (let c = 0; c < 7; c++) { let h = 0; while (h < 5 && !s.gone[c * 5 + h]) h++; k = k * 6 + h; } return (k * 32 + s.stock - 35) * 16 + rank(s.waste[s.waste.length - 1]); },
    copy: s => ({ deck: s.deck, gone: s.gone.slice(), stock: s.stock, waste: s.waste.slice(), run: s.run, score: s.score }),
    open(s, i) { return !s.gone[i] && this.top(s, (i / 5) | 0) === i; },
    left: s => s.gone.filter(g => !g).length
  };
  // Pyramid: take away two open cards that make 13 (a king alone). The top of the waste counts as
  // open. The stock goes through three times. stock: what is still to be drawn (indexes into deck)
  GAMES.pyramid = {
    places: 28, stockN: 24, passes: 3,
    deal(seed) { const deck = shuffled('pyramid:' + seed); return { deck, gone: Array(28).fill(0), stock: Array.from({ length: 24 }, (x, i) => 28 + i), waste: [], pass: 1, score: 0 }; },
    // moves: [a] (a king) or [a, b] with places 0–27 or 'w' (the top of the waste); 'd' draw; 'r' the waste back to the stock
    card(s, p) { return p === 'w' ? (s.waste.length ? s.deck[s.waste[s.waste.length - 1]] : -1) : s.deck[p]; },
    can(s, p) { return p === 'w' ? s.waste.length > 0 : p >= 0 && p < 28 && isOpen(PY_COVER, s.gone, p); },
    legal(s, m) {
      if (m === 'd') return s.stock.length > 0;
      if (m === 'r') return !s.stock.length && s.waste.length > 0 && s.pass < this.passes;
      if (!Array.isArray(m) || !m.length || m.length > 2 || !m.every(p => this.can(s, p)) || (m.length === 2 && m[0] === m[1])) return false;
      return m.reduce((t, p) => t + rank(this.card(s, p)), 0) === 13;
    },
    apply(s, m) {
      if (m === 'd') { s.waste.push(s.stock.shift()); return s; }
      if (m === 'r') { s.stock = s.waste; s.waste = []; s.pass++; return s; }
      m.forEach(p => { if (p === 'w') s.waste.pop(); else s.gone[p] = 1; });
      s.score += 5 * m.length;
      if (this.won(s)) s.score += 50 + (this.passes - s.pass) * 25;
      return s;
    },
    moves(s) {
      const av = []; for (let i = 0; i < 28; i++) if (isOpen(PY_COVER, s.gone, i)) av.push(i); if (s.waste.length) av.push('w');
      const o = [];
      av.forEach((a, x) => { if (rank(this.card(s, a)) === 13) o.push([a]); av.slice(x + 1).forEach(b => { if (rank(this.card(s, a)) + rank(this.card(s, b)) === 13) o.push([a, b]); }); });
      if (s.stock.length) o.push('d'); else if (this.legal(s, 'r')) o.push('r');
      return o;
    },
    won: s => s.gone.every(Boolean),
    key: s => s.gone.join('') + String.fromCharCode(...s.stock.map(i => 64 + rank(s.deck[i]))) + '|' + String.fromCharCode(...s.waste.map(i => 64 + rank(s.deck[i]))) + s.pass,
    copy: s => ({ deck: s.deck, gone: s.gone.slice(), stock: s.stock.slice(), waste: s.waste.slice(), pass: s.pass, score: s.score }),
    open: (s, i) => isOpen(PY_COVER, s.gone, i),
    left: s => s.gone.filter(g => !g).length
  };
  // Depth first through every way, each position once. → { way } | { way: null, sure }
  function* tabSolver(G, start, budget) {
    const seen = new Set(), way = [];
    let n = 0, cut = false;
    function* go(s) {
      if (G.won(s)) return true;
      const k = G.key(s);
      if (seen.has(k)) return false;
      seen.add(k);
      if (++n > budget) { cut = true; return false; }
      if (n % 400 === 0) yield n;
      for (const m of G.moves(s)) {
        way.push(m);
        if (yield* go(G.apply(G.copy(s), m))) return true;
        way.pop();
        if (cut) return false;
      }
      return false;
    }
    const ok = yield* go(G.copy(start));
    return ok ? { way: way.slice() } : { way: null, sure: !cut };
  }

  // =========================================================================
  // All four behind one face: deal(n), legal, apply, solver …
  // =========================================================================
  const FC = {
    deal: n => fcDeal(n), legal: fcLegal, apply: fcApply, won: fcWon, copy: fcCopy,
    solver: (s, budget) => fcSolver(s, budget || 20000)
  };
  ['tripeaks', 'golf', 'pyramid'].forEach(id => { const G = GAMES[id]; G.solver = (s, budget) => tabSolver(G, s, budget || 20000); });
  GAMES.freecell = FC;
  const IDS = ['freecell', 'tripeaks', 'pyramid', 'golf'];
  const MAXDEAL = { freecell: 32000, tripeaks: 1e6, pyramid: 1e6, golf: 1e6 };
  // the first deal from n on that can be won (as far as the solver can tell, in slices) → { n, way }
  function* winnable(id, n, budget) {
    const G = GAMES[id];
    for (let k = 0; k < 400; k++, n = n % MAXDEAL[id] + 1) {
      if (id === 'freecell' && FC_BAD.includes(n)) continue;
      if (G.make) return { n, way: G.make(n).way };
      const r = yield* G.solver(G.deal(n), budget);
      if (r.way) return { n, way: r.way };
    }
    return { n, way: null };
  }
  const dailyNo = (id, day) => 1 + K.hash('patience-day:' + id + ':' + day) % (MAXDEAL[id] - 1);
  // a game played back: the deal, then the moves, each checked → { s, moves (those that were legal) }
  function replay(id, n, moves) {
    const G = GAMES[id], s = G.deal(n), ok = [];
    for (const m of moves || []) { if (!G.legal(s, m)) break; G.apply(s, m); ok.push(m); }
    return { s, moves: ok };
  }

  // =========================================================================
  // What is kept: for each game { p: played, w: won, c: wins in a row, s: best run, b: best }
  // (FreeCell, Pyramid: best time in ms, lower is better; TriPeaks, Golf: best score), dailies { game: { day: result } }
  // =========================================================================
  const LOWER = { freecell: 1, pyramid: 1, tripeaks: 0, golf: 0 };
  function clean(raw) {
    const o = { g: {}, d: {} }, num = x => (isFinite(x) && x > 0 ? Math.round(x) : 0);
    IDS.forEach(id => {
      const x = raw.g && raw.g[id];
      if (x && typeof x === 'object') o.g[id] = { p: num(x.p), w: num(x.w), c: num(x.c), s: Math.max(num(x.s), num(x.c)), b: num(x.b), u: num(x.u) };
      const d = raw.d && raw.d[id];
      if (d && typeof d === 'object') { o.d[id] = {}; Object.keys(d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && num(d[k])) o.d[id][k] = num(d[k]); }); }
    });
    return o;
  }
  // played and won: the larger; the run of wins: the one written last (u: when); best: the better
  function merge(a, b) {
    const o = { g: {}, d: {} };
    IDS.forEach(id => {
      const x = a.g[id], y = b.g[id];
      if (x || y) {
        const X = x || { p: 0, w: 0, c: 0, s: 0, b: 0, u: 0 }, Y = y || { p: 0, w: 0, c: 0, s: 0, b: 0, u: 0 }, late = X.u > Y.u || (X.u === Y.u && X.c >= Y.c) ? X : Y;
        o.g[id] = { p: Math.max(X.p, Y.p), w: Math.max(X.w, Y.w), c: late.c, s: Math.max(X.s, Y.s, X.c, Y.c), b: !X.b || !Y.b ? X.b || Y.b : LOWER[id] ? Math.min(X.b, Y.b) : Math.max(X.b, Y.b), u: Math.max(X.u, Y.u) };
      }
      const dx = a.d[id], dy = b.d[id];
      if (dx || dy) { o.d[id] = {}; [...new Set(Object.keys(dx || {}).concat(Object.keys(dy || {})))].sort().forEach(k => { const v = (dx || {})[k], w = (dy || {})[k]; o.d[id][k] = !v || !w ? v || w : LOWER[id] ? Math.min(v, w) : Math.max(v, w); }); }
    });
    return o;
  }
  // a game at hand, kept on this device: { n, day, m: moves, r: undone moves, t: ms, u: undo marks }
  function cleanGame(id, g) {
    if (!g || typeof g !== 'object' || !(g.n >= 1 && g.n <= MAXDEAL[id])) return null;
    const ok = m => (id === 'freecell' ? Array.isArray(m) && m.length === 3 && m.every(Number.isInteger) : id === 'pyramid' ? m === 'd' || m === 'r' || (Array.isArray(m) && m.length >= 1 && m.length <= 2 && m.every(p => p === 'w' || Number.isInteger(p))) : m === 'd' || Number.isInteger(m));
    const list = Array.isArray(g.m) ? g.m.filter(ok) : [], r = replay(id, g.n | 0, list);
    const marks = (Array.isArray(g.u) ? g.u : []).filter(k => Number.isInteger(k) && k >= 0 && k < r.moves.length);
    return { n: g.n | 0, day: /^\d{4}-\d\d-\d\d$/.test(g.day) ? g.day : '', m: r.moves, r: Array.isArray(g.r) ? g.r.filter(x => Array.isArray(x) && x.length && x.length < 60 && x.every(ok)).slice(-60) : [], t: K.clamp(+g.t || 0, 0, 864e5), u: [...new Set(marks)].sort((x, y) => x - y) };
  }

  const Game = { suit, rank, red, RANKS, cardName, finish, HOME, fcDeal, fcLegal, fcApply, fcWon, fcAuto, fcSafe, fcSorted, fcFinish, fcMoves, fits, runLen, room, toHome, fcCopy, FC_BAD, GAMES, IDS, MAXDEAL, TP_COVER, PY_COVER, winnable, dailyNo, replay, clean, merge, cleanGame, LOWER };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Cards, drawn (no font for the suits: they look the same everywhere)
  // =========================================================================
  function suitShape(g, s, x, y, z) {                // a suit of height z, centered on x, y
    g.save(); g.translate(x, y); g.scale(z / 100, z / 100); g.beginPath();
    if (s === 1) { g.moveTo(0, 44); g.bezierCurveTo(-30, 18, -50, 0, -50, -22); g.bezierCurveTo(-50, -42, -34, -50, -24, -50); g.bezierCurveTo(-12, -50, -3, -42, 0, -30); g.bezierCurveTo(3, -42, 12, -50, 24, -50); g.bezierCurveTo(34, -50, 50, -42, 50, -22); g.bezierCurveTo(50, 0, 30, 18, 0, 44); }
    else if (s === 3) { g.moveTo(0, -50); g.quadraticCurveTo(18, -22, 40, 0); g.quadraticCurveTo(18, 22, 0, 50); g.quadraticCurveTo(-18, 22, -40, 0); g.quadraticCurveTo(-18, -22, 0, -50); }
    else if (s === 0) { g.moveTo(0, -50); g.bezierCurveTo(-24, -24, -48, -10, -48, 10); g.bezierCurveTo(-48, 28, -30, 36, -16, 30); g.bezierCurveTo(-10, 27, -5, 22, -4, 18); g.quadraticCurveTo(-6, 36, -18, 48); g.lineTo(18, 48); g.quadraticCurveTo(6, 36, 4, 18); g.bezierCurveTo(5, 22, 10, 27, 16, 30); g.bezierCurveTo(30, 36, 48, 28, 48, 10); g.bezierCurveTo(48, -10, 24, -24, 0, -50); }
    else { g.arc(0, -24, 22, 0, 7); g.moveTo(-22, 12); g.arc(-24, 10, 22, 0, 7); g.moveTo(46, 10); g.arc(24, 10, 22, 0, 7); g.moveTo(-6, 4); g.lineTo(6, 4); g.quadraticCurveTo(5, 34, 18, 48); g.lineTo(-18, 48); g.quadraticCurveTo(-5, 34, -6, 4); }
    g.fill(); g.restore();
  }
  // a court card's figure: a crown (king), a tiara (queen), a cap with a feather (jack)
  function court(g, r, ink, gold, w, h) {
    const cx = w / 2, u = w / 100;
    g.save(); g.translate(cx, h * 0.6); g.scale(u, u);
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (r === 13) {
      g.fillStyle = gold; g.beginPath(); g.moveTo(-32, 10); g.lineTo(-38, -28); g.lineTo(-17, -8); g.lineTo(0, -38); g.lineTo(17, -8); g.lineTo(38, -28); g.lineTo(32, 10); g.closePath(); g.fill();
      g.fillStyle = ink; g.fillRect(-34, 10, 68, 11);
      [-38, 0, 38].forEach((x, i) => { g.beginPath(); g.arc(x, i === 1 ? -38 : -28, 5.5, 0, 7); g.fill(); });
    } else if (r === 12) {
      g.fillStyle = gold; g.beginPath(); g.moveTo(-34, 14); g.quadraticCurveTo(-36, -14, -22, -22); g.quadraticCurveTo(-12, -4, 0, -30); g.quadraticCurveTo(12, -4, 22, -22); g.quadraticCurveTo(36, -14, 34, 14); g.closePath(); g.fill();
      g.fillStyle = ink; g.beginPath(); g.arc(0, -36, 7, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 4, 8, 10, 0, 0, 7); g.fill(); g.fillRect(-34, 14, 68, 8);
    } else {
      g.fillStyle = ink; g.beginPath(); g.moveTo(-36, 14); g.quadraticCurveTo(-34, -24, 4, -26); g.quadraticCurveTo(30, -26, 36, 14); g.closePath(); g.fill();
      g.fillStyle = gold; g.fillRect(-38, 12, 76, 10);
      g.strokeStyle = gold; g.lineWidth = 6; g.beginPath(); g.moveTo(8, -24); g.quadraticCurveTo(30, -56, 46, -44); g.stroke();
      g.fillStyle = gold; g.beginPath(); g.arc(-4, -6, 6, 0, 7); g.fill();
    }
    g.restore();
  }

  Cade.loadCSS('patience.css');
  const ID = 'patience', NAMES = { freecell: 'FreeCell', tripeaks: 'TriPeaks', pyramid: 'Pyramid', golf: 'Golf' };
  const BEST = { freecell: 'Best time', pyramid: 'Best time', tripeaks: 'Best score', golf: 'Best score' };

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '♦️ FreeCell & More', game: true, sound: true, size: [520, 760],
      html: `
        <div class="pt-tabs"></div>
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="redo">${K.icon('redo')}Redo</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}<span>Hint</span></button>
          <button class="ck-tool" data-act="fresh">${K.icon('refresh')}New deal</button>
        </div>`,
      head: [{ id: 'stats', icon: 'chart', title: 'Statistics', run: () => stats() }],
      more: () => [
        S && S.day ? { label: 'Back to my game', icon: 'left', run: () => resume() } : { label: D.state.d[mode] && D.state.d[mode][today] ? 'Daily deal: done' : 'Daily deal', icon: 'calendar', run: () => startDeal(dailyNo(mode, today), today) },
        { label: 'Same deal again', icon: 'restart', off: !S || !S.m.length, run: () => acts.again() },
        { label: 'Deal number…', icon: 'grid', run: () => askDeal() },
        '-',
        mode === 'freecell' ? { label: 'Cards go up by themselves', icon: 'up', on: !!P.auto, run: () => { P.set('auto', P.auto ? 0 : 1); if (P.auto) autoUp(); } } : null,
        { label: 'Four-color suits', icon: 'palette', on: !!P.four, run: () => { P.set('four', P.four ? 0 : 1); cache.clear(); draw(); } },
        { label: 'Left-handed', icon: 'swap', on: !!P.lefty, run: () => { P.set('lefty', P.lefty ? 0 : 1); place(true); } }],
      help: `<p><b>FreeCell</b>: build the four suits up from the ace on the piles at the top. In the columns, put a card on one a rank higher of the other color. A free cell holds any one card. Tap a card to send it where it fits best, or drag it.</p>
        <p><b>TriPeaks</b>: take an open card one rank above or below the card on the pile (king and ace meet). Tap the stock when stuck. Long runs score more; clear all three peaks to win.</p>
        <p><b>Pyramid</b>: take away two open cards that add up to 13 (jack 11, queen 12, king alone). The top of the pile counts. The stock goes round three times.</p>
        <p><b>Golf</b>: take the top card of a column if it is one rank above or below the pile (no turning the corner at the king). Runs score more; clear all seven columns to win.</p>
        <p>Every deal can be won. <b>Hint</b> shows a move on the way to a win.</p>`,
      layout: () => place(false), save, pause: () => clockStop(), resume: () => clockGo(),
      back: () => (pick ? (pick = null, draw(), true) : false),
      keys(k) {
        const act = { z: 'undo', u: 'undo', undo: 'undo', y: 'redo', redo: 'redo', h: 'hint', n: 'fresh' }[k];
        if (act) { acts[act](); return true; }
        if (/^Arrow/.test(k)) { moveCursor(k); return true; }
        if (k === 'Enter' || k === ' ') { if (cursor) tapItem(cursor); else moveCursor('ArrowDown'); return true; }
        if (k === 'd' && mode !== 'freecell') { tapItem({ stock: 1 }); return true; }
        const i = '1234'.indexOf(k); if (i >= 0) { setMode(IDS[i]); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { mode: 'freecell', auto: 1, four: 0, lefty: 0, games: {} });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false), cache = new Map();
    let mode = IDS.includes(P.mode) ? P.mode : 'freecell', S = null, view = null, pick = null, cursor = null, hint = null, drag = null, busy = null, running = null, finishing = null;
    const spr = new Map();                          // card → { x, y, z, up, fx, fy, t, d, wait, flip }
    const tabs = K.seg({ cls: 'tabs', label: 'Game', options: IDS.map(id => [id, NAMES[id]]), value: mode, onChange: v => setMode(v) });
    F.q('.pt-tabs').replaceWith(tabs);

    // ---- the game at hand: { n, day, m: moves, u: where each turn began, r: turns undone, t, s: state, way }
    const G = () => GAMES[mode];
    function load(id) {
      const g = cleanGame(id, (P.games || {})[id]);
      return g && (!g.day || g.day === today) ? g : null;
    }
    function setUp(g, deal) {
      stopWork(); clockStop();
      S = Object.assign({ way: null, counted: !!g.m.length }, g, { s: replay(mode, g.n, g.m).s });
      S.over = G().won(S.s) ? 'won' : dead() ? 'lost' : '';
      pick = null; hint = null; drag = null; cursor = null;
      F.unsheet(); place(!deal); if (deal) dealIn(); hud();
      if (!(D.state.g[mode] && D.state.g[mode].p)) F.coach(mode === 'freecell' ? 'Tap a card to move it, or drag it' : mode === 'pyramid' ? 'Tap two cards that add up to 13' : 'Tap a card one higher or lower than the pile', mode); else F.coach.done();
    }
    function save() {
      if (!S) return;
      const games = Object.assign({}, P.games);
      games[mode] = S.over === 'won' ? null : { n: S.n, day: S.day, m: S.m, u: S.u, r: S.r.slice(-60), t: elapsed() };
      P.set('games', games); P.set('mode', mode);
    }
    function setMode(id) {
      if (id === mode && S) return;
      if (S) { clockStop(); save(); }
      S = null; view = null; spr.clear(); pick = null; hint = null; drag = null; cursor = null; C.clear();   // that game is put away: not abandoned, not played on under the other's rules
      mode = id; tabs.set(id); P.set('mode', id);
      const g = load(id);
      if (g) setUp(g); else startDeal(1 + Math.floor(Math.random() * MAXDEAL[id]));
    }
    // a deal that can be won, from n on (searched in slices; FreeCell's numbers are all known to be won but one)
    function startDeal(n, day) {
      stopWork();
      if (S && day && !S.day && S.over !== 'won') home({ n: S.n, m: S.m, u: S.u, r: [], t: elapsed() });   // kept for "Back to my game"
      else if (S && S.m.length && S.over !== 'won') abandon();
      if (!day && (P.games || {})[mode + ':home']) home(null);      // a new deal of its own: no way back to an old game
      const id = mode;
      if (id === 'freecell') { if (FC_BAD.includes(n)) n++; go({ n, way: null }); return; }
      const gen = winnable(id, n);
      busy = F.every(() => { const until = performance.now() + 9; let r; do r = gen.next(); while (!r.done && performance.now() < until); if (r.done) { stopWork(); go(r.value); } }, 16);
      function go(r) { if (mode !== id) return; setUp({ n: r.n, day: day || '', m: [], u: [], r: [], t: 0 }, true); S.way = r.way; save(); }
    }
    function resume() { const g = (P.games || {})[mode + ':home']; home(null); if (g && cleanGame(mode, g)) { setUp(cleanGame(mode, g)); save(); } else startDeal(1 + Math.floor(Math.random() * MAXDEAL[mode])); }
    function home(g) { const games = Object.assign({}, P.games); if (g) games[mode + ':home'] = g; else delete games[mode + ':home']; P.set('games', games); }
    function stopWork() { if (busy) { F.stop(busy); busy = null; } if (finishing) { F.stop(finishing); finishing = null; } }
    // a game left unfinished ends the run of wins
    function abandon() { const st = stat(); if (S.counted && st.c) { st.c = 0; st.u = Date.now(); D.save(); } }
    const stat = () => D.state.g[mode] || (D.state.g[mode] = { p: 0, w: 0, c: 0, s: 0, b: 0, u: 0 });

    // ---- the clock
    const elapsed = () => (S ? S.t + (running ? performance.now() - running : 0) : 0);
    function clockGo() { if (!running && S && !S.over && S.m.length && !F.paused && !F.busy) running = performance.now(); }
    function clockStop() { if (running) { S.t = elapsed(); running = null; } }
    F.every(() => { if (running) hud(); }, 1000);

    // ---- moves: a turn is one or more moves (FreeCell's cards that go up by themselves belong to it)
    function turn(ms, quiet) {
      const g = G();
      if (!ms.length || !ms.every(m => g.legal(S.s, m) && (g.apply(S.s, m), true))) return false;
      S.u.push(S.m.length); S.m.push(...ms); S.r = []; hint = null; pick = null;
      if (!S.counted) { S.counted = true; const st = stat(); st.p++; st.u = Date.now(); D.save(); }
      if (mode === 'freecell' && P.auto) { const up = fcAuto(S.s); S.m.push(...up); }
      if (!quiet) F.play(ms[0] === 'd' || ms[0] === 'r' ? 'flip' : 'card');
      F.coach.done(); clockGo(); after();
      return true;
    }
    function after() {
      if (G().won(S.s)) { S.over = 'won'; clockStop(); F.later(won, K.still() ? 100 : 650); }
      else if (dead()) { S.over = 'lost'; clockStop(); F.later(lost, 500); }
      place(true); hud(); save();
      say();
    }
    function dead() {
      if (mode === 'freecell') return !fcMoves(S.s).length;
      return !G().moves(S.s).length;
    }
    function autoUp() { if (mode !== 'freecell' || S.over) return; const up = fcAuto(S.s); if (up.length) { S.m.push(...up); if (!S.u.length) S.u.push(0); after(); } }
    const acts = {
      undo() {
        if (!S || !S.u.length || finishing) return;
        if (S.over === 'won') return;
        const k = S.u.pop(), back = S.m.splice(k);
        S.r.push(back); S.s = replay(mode, S.n, S.m).s; S.over = ''; pick = null; hint = null;
        F.play('slide'); place(true); hud(); save();
      },
      redo() {
        if (!S || !S.r.length || S.over) return;
        const ms = S.r.pop(), g = G(), keep = S.r;
        if (!ms.every(m => g.legal(S.s, m) && (g.apply(S.s, m), true))) { S.s = replay(mode, S.n, S.m).s; S.r = []; hud(); return; }
        S.u.push(S.m.length); S.m.push(...ms); S.r = keep; F.play('card'); after();
      },
      hint() {
        if (!S || S.over || finishing) return;
        if (mode === 'freecell' && fcSorted(S.s)) { finishUp(); return; }
        stopWork();
        // on the known way still? its next move. Else look ahead from here.
        if (S.way && S.way.length > S.m.length && S.way.slice(0, S.m.length).every((m, i) => JSON.stringify(m) === JSON.stringify(S.m[i]))) { showHint(S.way[S.m.length]); return; }
        const gen = G().solver(G().copy(S.s), mode === 'freecell' ? 20000 : 60000), t0 = performance.now(), from = S, at = S.m.length;
        busy = F.every(() => {
          if (S !== from || S.m.length !== at) { stopWork(); return; }   // a move or Undo meanwhile: this answer is for another position
          const until = performance.now() + 9; let r;
          do r = gen.next(); while (!r.done && performance.now() < until);
          if (!r.done && performance.now() - t0 < 4000) return;
          stopWork();
          const way = r.done && r.value.way;
          if (way && way.length) { S.way = S.m.concat(way); showHint(way[0]); }
          else F.flash(r.done && r.value.sure ? 'No way to win from here — try Undo' : 'No sure way found — try Undo');
        }, 16);
      },
      fresh() { startDeal(1 + Math.floor(Math.random() * MAXDEAL[mode])); },
      again() {
        if (!S || !S.m.length) return;
        const was = { n: S.n, day: S.day, m: S.m.slice(), u: S.u.slice(), r: [], t: elapsed() }, again = S.over !== 'won';
        setUp({ n: S.n, day: S.day, m: [], u: [], r: [], t: 0 }, true); S.counted = again; save();   // a won deal played again is a new game
        F.snack('Dealt again', 'Undo', () => { setUp(was); save(); });
      }
    };
    F.acts(acts);
    function showHint(m) { hint = { m, t: 0 }; F.play('tap'); F.say('Hint: ' + hintWords(m)); L.start(); }
    function hintWords(m) {
      if (m === 'd') return 'draw from the stock'; if (m === 'r') return 'turn the pile over';
      if (mode === 'freecell') { const c = m[0] < 8 ? S.s.cols[m[0]][S.s.cols[m[0]].length - m[2]] : S.s.cells[m[0] - 8]; return cardName(c) + (m[1] === HOME ? ' home' : m[1] >= 8 ? ' to a free cell' : ' to column ' + (m[1] + 1)); }
      if (mode === 'pyramid') return m.map(p => cardName(GAMES.pyramid.card(S.s, p))).join(' and ');
      return cardName(mode === 'golf' ? S.s.deck[GAMES.golf.top(S.s, m)] : S.s.deck[m]);
    }
    function finishUp() {                          // FreeCell, won anyway: everything goes home in turn
      const ms = fcFinish(S.s);
      if (!ms.length) return;
      S.u.push(S.m.length);
      let k = 0;
      finishing = F.every(() => {
        if (k >= ms.length) { F.stop(finishing); finishing = null; after(); return; }
        fcApply(S.s, ms[k]); S.m.push(ms[k++]); F.play('card', { up: Math.min(12, k / 4) }); place(true);
      }, K.still() ? 1 : 55);
    }

    function won() {
      if (!S || S.over !== 'won') return;
      const st = stat(), t = S.t, score = S.s.score || 0, val = LOWER[mode] ? t : score, better = !st.b || (LOWER[mode] ? val < st.b : val > st.b);
      st.w++; st.c++; st.s = Math.max(st.s, st.c); st.u = Date.now(); if (val > 0 && better) st.b = val;
      const rows = mode === 'freecell' ? [['Time', K.clock(t), better && st.w > 1], ['Moves', S.u.length]] : mode === 'pyramid' ? [['Time', K.clock(t), better && st.w > 1], ['Score', score]] : [['Score', score, better && st.w > 1], ['Time', K.clock(t)]];
      rows.push(['Wins in a row', st.c]);
      if (S.day) { const d = D.state.d[mode] || (D.state.d[mode] = {}); d[S.day] = !d[S.day] ? val || 1 : LOWER[mode] ? Math.min(d[S.day], val) : Math.max(d[S.day], val); K.daily(ID, NAMES[mode] + ' ' + (LOWER[mode] ? K.clock(t) : score)); }
      D.save(); save(); F.play('win');
      F.result({ title: (S.day ? 'Daily ' : '') + NAMES[mode] + ' won', rows, party: true, buttons: [{ label: 'Statistics', icon: 'chart', run: () => { F.later(stats, 30); } }, { label: 'New deal', go: true, icon: 'refresh', run: () => acts.fresh() }] });
    }
    function lost() {
      if (!S || S.over !== 'lost') return;
      F.play('lose');
      F.result({ title: 'No more moves', rows: [[mode === 'pyramid' ? 'Cards left' : 'Cards left', G().left(S.s)], ['Score', S.s.score || 0]], buttons: [{ label: 'Undo', icon: 'undo', run: () => acts.undo() }, { label: 'New deal', go: true, icon: 'refresh', run: () => acts.fresh() }] });
    }

    // ---- sheets
    function stats() {
      const rows = IDS.map(id => { const x = D.state.g[id] || {}; const b = x.b ? (LOWER[id] ? K.clock(x.b) : K.num(x.b)) : '–'; return `<div class="pt-st"><b>${NAMES[id]}</b><div class="ck-stats"><div class="ck-stat"><span class="ck-k">Played</span><b class="ck-v">${x.p || 0}</b></div><div class="ck-stat"><span class="ck-k">Won</span><b class="ck-v">${x.w || 0}${x.p ? '<em>' + Math.round(100 * (x.w || 0) / x.p) + '%</em>' : ''}</b></div><div class="ck-stat"><span class="ck-k">Streak</span><b class="ck-v">${x.c || 0}<em>best ${x.s || 0}</em></b></div><div class="ck-stat"><span class="ck-k">${BEST[id]}</span><b class="ck-v">${b}</b></div></div></div>`; }).join('');
      F.sheet({ title: 'Statistics', html: '<div class="pt-stats">' + rows + '</div>' });
    }
    function askDeal() {
      const s = F.sheet({ title: NAMES[mode] + ' deal', html: `<label class="ck-field"><span class="ck-k">Deal number (1 – ${K.num(MAXDEAL[mode])})</span><input class="ck-in" type="text" inputmode="numeric" maxlength="7" value="${S ? S.n : ''}"></label><p class="ck-p pt-err" hidden></p>`,
        buttons: [{ label: 'Cancel' }, { label: 'Deal', go: true, run: sh => {
          const v = sh.q('input').value.trim(), n = /^\d{1,7}$/.test(v) ? +v : 0;
          if (!(n >= 1 && n <= MAXDEAL[mode])) { const e = sh.q('.pt-err'); e.hidden = false; e.textContent = 'Type a number from 1 to ' + K.num(MAXDEAL[mode]) + '.'; return false; }
          startDeal(n);
        } }] });
      const i = s.q('input'); if (!F.touch) { i.focus(); i.select(); }
    }

    function hud() {
      if (!S) return;
      const s = S.s, set = (k, label, v) => { F.q('[data-k="' + k + '"]').textContent = label; F.q('[data-v="' + k + '"]').innerHTML = v; };
      const deal = (S.day ? 'Daily' : '#' + S.n);
      if (mode === 'freecell') { set('a', 'Deal', deal); set('b', 'Moves', S.u.length); set('c', 'Time', K.clock(elapsed())); }
      else if (mode === 'pyramid') { set('a', 'Score', s.score + '<em>' + deal + '</em>'); set('b', 'Cards left', G().left(s)); set('c', 'Stock', s.stock.length + '<em>' + (GAMES.pyramid.passes - s.pass) + ' turns</em>'); }
      else { set('a', 'Score', s.score + '<em>' + deal + '</em>'); set('b', 'Run', s.run); set('c', 'Stock', 52 - s.stock); }
      F.q('[data-act="undo"]').disabled = !S.u.length || S.over === 'won';
      F.q('[data-act="redo"]').disabled = !S.r.length || !!S.over;
      const fin = mode === 'freecell' && !S.over && fcSorted(S.s), hb = F.q('[data-act="hint"]');
      hb.classList.toggle('go', fin); hb.querySelector('span').textContent = fin ? 'Finish' : 'Hint'; hb.disabled = !!S.over;
      C.el.setAttribute('aria-label', NAMES[mode] + ', ' + (mode === 'freecell' ? s.home.reduce((a, b) => a + b, 0) + ' cards home' : G().left(s) + ' cards left'));
    }
    function say() {
      if (!S) return;
      const m = S.m[S.m.length - 1];
      if (S.over === 'won') F.say(NAMES[mode] + ' won'); else if (m != null) F.say(mode === 'freecell' ? 'Moved' : m === 'd' ? 'Drew ' + cardName(mode === 'pyramid' ? S.s.deck[S.s.waste[S.s.waste.length - 1]] : S.s.waste[S.s.waste.length - 1]) : 'Played');
    }

    // =========================================================================
    // Where everything lies: view = { cw, ch, cards: [{ c, x, y, up, dim, at }], slots: [{ x, y, kind, at }] }
    // at: what a tap there means — { col, n } { cell } { home } { place } { stock } { waste }
    // =========================================================================
    function measure() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h || !S) return null;
      C.size(w, h);
      const s = S.s, cards = [], slots = [], flip = P.lefty ? x => w - x : x => x;
      const card = (c, x, y, up, at, dim) => cards.push({ c, x, y, up, at, dim: !!dim });
      let cw, ch;
      if (mode === 'freecell') {
        // free cells and suits on a row above the columns, or (on a wide, low table) two by two at the sides
        // as large as the width allows, and small enough that the longest column shows every index (0.4 of the width each)
        const L = Math.max(8, ...s.cols.map(c => c.length)) - 1;
        const topW = Math.min((w - 4 - 7 * 3) / 8, 96, (h - 24) / (2.8 + 0.4 * L)), sideW = Math.min((w - 8 - 11 * 5) / 12, 96, (h - 8) / (1.4 + 0.4 * L));
        const side = w > h * 1.6 ? sideW >= topW * 0.9 : sideW > topW * 1.1;
        cw = Math.floor(side ? sideW : topW); ch = Math.round(cw * 1.4);
        let X, y1, room2;
        const put = (i, x, y) => {
          slots.push({ x, y, kind: 'cell', at: { cell: i } });
          if (s.cells[i] >= 0) card(s.cells[i], x, y, 1, { cell: i });
        }, putHome = (i, x, y) => {
          slots.push({ x, y, kind: 'home', suit: i, at: { home: i } });
          for (let r = 0; r < s.home[i]; r++) card(i * 13 + r, x, y, 1, { home: i });
        };
        if (side) {
          const gap = Math.max(5, Math.min(14, Math.floor((w - 8 - 12 * cw) / 13))), x0 = Math.round((w - (12 * cw + 11 * gap) - 2 * gap) / 2), sx = i => x0 + i * (cw + gap) + (i >= 2 ? gap : 0) + (i >= 10 ? gap : 0);
          X = i => sx(2 + i); y1 = 4; room2 = h - 8;
          for (let i = 0; i < 4; i++) {
            const a = sx(i % 2), b = sx(10 + (i % 2)), y = 4 + (i >> 1) * (ch + gap);
            put(i, P.lefty ? b : a, y); putHome(i, P.lefty ? a : b, y);
          }
        } else {
          const gap = Math.max(3, Math.min(14, Math.floor((w - 4 - 8 * cw) / 7))), x0 = Math.round((w - (8 * cw + 7 * gap)) / 2);
          X = i => x0 + i * (cw + gap); y1 = 4 + ch + Math.max(10, ch * 0.18); room2 = h - y1 - 6;
          // the top row: free cells, then the four suits (the other way round when left-handed)
          for (let i = 0; i < 4; i++) { put(i, X(P.lefty ? 4 + i : i), 4); putHome(i, X(P.lefty ? i : 4 + i), 4); }
        }
        s.cols.forEach((col, i) => {
          slots.push({ x: X(i), y: y1, kind: 'col', at: { col: i, n: 0 } });
          const fan = col.length > 1 ? Math.min(ch * 0.4, (room2 - ch) / (col.length - 1)) : 0;
          col.forEach((c, k) => card(c, X(i), y1 + k * fan, 1, { col: i, n: col.length - k }));
        });
      } else {
        // the tableau (tw × th card sizes) with the stock and the pile under it, or beside it on a wide, low table
        const T = { tripeaks: [9.1, 2.5], golf: [7 + 6 * 0.14, 1 + 4 * 0.36], pyramid: [7 + 6 * 0.05, 4] }[mode], R = 1.4;
        const under = Math.min((w - 8) / T[0], (h - 8 - 28) / R / (T[1] + 1)), beside = Math.min((w - 8 - 24) / (T[0] + 1), (h - 8) / R / Math.max(T[1], 2.15));
        const side = beside > under * 1.08;
        cw = Math.floor(Math.min(side ? beside : under, 92)); ch = Math.round(cw * R);
        const tabW = T[0] * cw, tabH = T[1] * ch, all = side ? [tabW + 24 + cw, Math.max(tabH, 2.15 * ch)] : [tabW, tabH + 28 + ch];
        let x0 = (w - all[0]) / 2, y0 = Math.max(4, (h - all[1]) / 2);
        const sideX = P.lefty ? x0 : x0 + tabW + 24;
        if (side && P.lefty) x0 += cw + 24;
        if (mode === 'tripeaks') {
          const pitch = cw * 0.9, v = ch * 0.5, pos = [];
          for (let p = 0; p < 3; p++) pos[p] = [3 * p + 1.5, 0];
          for (let j = 0; j < 6; j++) pos[3 + j] = [3 * (j >> 1) + (j & 1) + 1, 1];
          for (let j = 0; j < 9; j++) pos[9 + j] = [j + 0.5, 2];
          for (let j = 0; j < 10; j++) pos[18 + j] = [j, 3];
          pos.forEach((q, i) => { if (!s.gone[i]) card(s.deck[i], x0 + q[0] * pitch, y0 + q[1] * v, GAMES.tripeaks.open(s, i) ? 1 : 0, { place: i }); });
        } else if (mode === 'golf') {
          const gap = cw * 0.14, fan = ch * 0.36;
          for (let c = 0; c < 7; c++) {
            slots.push({ x: x0 + c * (cw + gap), y: y0, kind: 'col', at: { col: c } });
            for (let r = 0; r < 5; r++) { const p = c * 5 + r; if (!s.gone[p]) card(s.deck[p], x0 + c * (cw + gap), y0 + r * fan, 1, { place: p, col: c }, !GAMES.golf.open(s, p)); }
          }
        } else {
          const pitch = cw * 1.05, v = ch * 0.5, mid = x0 + tabW / 2 - cw / 2;
          for (let r = 0, p = 0; r < 7; r++) for (let i = 0; i <= r; i++, p++) if (!s.gone[p]) card(s.deck[p], mid + (i - r / 2) * pitch, y0 + r * v, 1, { place: p }, !GAMES.pyramid.open(s, p));
        }
        if (side) { const top = (h - (2 * ch + 0.15 * ch)) / 2; lowRow(s, sideX, top + 1.15 * ch, sideX, top, card, slots); }
        else { const y = y0 + tabH + 28, c = x0 + tabW / 2; lowRow(s, Math.round(flip(c - cw * 1.45) - (P.lefty ? cw : 0)), y, Math.round(flip(c + cw * 0.45) - (P.lefty ? cw : 0)), y, card, slots); }
      }
      return { w, h, cw, ch, cards, slots };
    }
    // the stock and the pile, at sx, sy and wx, wy
    function lowRow(s, sx, sy, wx, wy, card, slots) {
      sx = Math.round(sx); sy = Math.round(sy); wx = Math.round(wx); wy = Math.round(wy);
      slots.push({ x: sx, y: sy, kind: 'stock', at: { stock: 1 } }, { x: wx, y: wy, kind: 'waste', at: { waste: 1 } });
      const stock = mode === 'pyramid' ? s.stock.map(i => s.deck[i]) : s.deck.slice(s.stock), waste = mode === 'pyramid' ? s.waste.map(i => s.deck[i]) : s.waste;
      // the stock face down, a little thicker the more is left; the next to be drawn on top
      for (let k = stock.length - 1; k >= 0; k--) { const d = Math.min(Math.floor(k / 4), 3) * 1.5; card(stock[k], sx - d, sy - d, 0, { stock: 1 }); }
      waste.forEach(c => card(c, wx, wy, 1, { waste: 1 }));
    }

    // ---- moving the cards to where they belong now (gliding, or at once)
    function place(glide) {
      const v = measure();
      if (!v) return;
      if (!view || view.cw !== v.cw) cache.clear();
      view = v;
      const now = performance.now(), seen = new Set();
      v.cards.forEach((q, z) => {
        seen.add(q.c);
        let o = spr.get(q.c);
        if (!o) { o = { x: q.x, y: q.y, up: q.up }; spr.set(q.c, o); }
        o.z = z; o.dim = q.dim; o.at = q.at; o.tx = q.x; o.ty = q.y;
        if (o.up !== q.up) { o.flip = glide && !K.still() ? now : 0; o.up = q.up; }
        if (glide && !K.still() && (Math.abs(o.x - q.x) > 0.5 || Math.abs(o.y - q.y) > 0.5)) { o.fx = o.x; o.fy = o.y; o.t0 = now; o.d = 190 + Math.min(120, Math.hypot(o.x - q.x, o.y - q.y) * 0.25); o.wait = 0; }
        else if (!o.t0 || !glide) { o.x = q.x; o.y = q.y; o.t0 = 0; }
      });
      [...spr.keys()].forEach(c => { if (!seen.has(c)) spr.delete(c); });
      L.start(); draw();
    }
    // a new deal flies out from the stock, card after card, in well under a second
    function dealIn() {
      if (K.still() || !view) return;
      const from = view.slots.find(s => s.kind === 'stock') || { x: view.w / 2 - view.cw / 2, y: view.h - view.ch - 4 }, now = performance.now(), n = view.cards.length;
      view.cards.forEach((q, k) => { const o = spr.get(q.c); o.fx = from.x; o.fy = from.y; o.x = from.x; o.y = from.y; o.t0 = now; o.wait = (k / n) * 420; o.d = 230; o.flip = 0; });
      F.play('slide'); L.start();
    }
    const ease = k => 1 - Math.pow(1 - k, 3);
    function step() {
      const now = performance.now();
      let moving = false;
      spr.forEach(o => {
        if (o.t0) { const k = (now - o.t0 - (o.wait || 0)) / o.d; if (k >= 1) { o.x = o.tx; o.y = o.ty; o.t0 = 0; } else { const e = ease(Math.max(0, k)); o.x = o.fx + (o.tx - o.fx) * e; o.y = o.fy + (o.ty - o.fy) * e; moving = true; } }
        if (o.flip) { if (now - o.flip > 200) o.flip = 0; else moving = true; }
      });
      Object.keys(shakes).forEach(c => { if (now - shakes[c] > 260) delete shakes[c]; else moving = true; });
      if (hint) { hint.t = now; if (!hint.t0) hint.t0 = now; if (now - hint.t0 > 3500) hint = null; else moving = true; }
      draw();
      if (!moving && !drag) L.stop();
    }
    const shakes = {};
    function shake(c) { F.play('bad'); F.buzz(4); if (!K.still()) { shakes[c] = performance.now(); L.start(); } }
    F.onTheme(() => { cache.clear(); draw(); });

    // ---- drawing
    function inks(col) {
      const dark = col.dark;
      return { face: dark ? K.mix(col.surface, col.text, 0.13) : '#ffffff', edge: dark ? K.mix(col.surface, col.text, 0.3) : K.mix('#ffffff', col.text, 0.22), ink: dark ? col.text : '#1d2126',
        red: dark ? '#f47a80' : '#c62f39', green: dark ? '#5fc48d' : '#1d7a45', blue: dark ? '#78a9ff' : '#2463c4', gold: dark ? '#d8b25c' : '#c08a1e',
        felt: dark ? K.mix(col.bg, col.accent, 0.15) : K.mix(col.surface2 || col.surface, col.accent, 0.13), back: K.mix(col.accent, '#000000', dark ? 0.45 : 0.18) };
    }
    const suitInk = (I, s) => (P.four ? [I.ink, I.red, I.green, I.blue][s] : s & 1 ? I.red : I.ink);
    function face(c, up) {
      const col = K.colors(), cw = view.cw, ch = view.ch, key = (up ? c : 'back') + ':' + cw + ':' + col.dark + ':' + P.four + ':' + col.accent;
      let cv = cache.get(key);
      if (cv) return cv;
      const k = Math.min(3, window.devicePixelRatio || 1), I = inks(col), r = Math.max(3, cw * 0.09);
      cv = document.createElement('canvas'); cv.width = Math.ceil((cw + 2) * k); cv.height = Math.ceil((ch + 2) * k);
      const g = cv.getContext('2d'); g.scale(k, k);
      g.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.45 : 0.16) + ')'; K.rr(g, 0.5, 1.5, cw, ch, r); g.fill();
      if (!up) {
        g.fillStyle = I.back; K.rr(g, 0, 0, cw, ch, r); g.fill();
        g.save(); K.rr(g, 3, 3, cw - 6, ch - 6, r * 0.7); g.clip();
        g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 1.2; const st = Math.max(6, cw / 6);
        for (let x = -ch; x < cw + ch; x += st) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + ch, ch); g.moveTo(x + ch, 0); g.lineTo(x, ch); g.stroke(); }
        g.restore();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; K.rr(g, 3.5, 3.5, cw - 7, ch - 7, r * 0.7); g.stroke();
        cache.set(key, cv); return cv;
      }
      const s = suit(c), rk = rank(c), ink = suitInk(I, s);
      g.fillStyle = I.face; K.rr(g, 0, 0, cw, ch, r); g.fill();
      g.strokeStyle = I.edge; g.lineWidth = 1; K.rr(g, 0.5, 0.5, cw - 1, ch - 1, r); g.stroke();
      // the index: the rank at the top left, the suit at the top right: both can be read on a covered card
      const z = Math.round(cw * 0.36), font = K.colors().font;
      g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      g.font = '700 ' + z + 'px ' + font;
      if (rk === 10) { g.save(); g.translate(cw * 0.05, 0); g.scale(0.84, 1); g.fillText('10', 0, z * 0.95); g.restore(); } else g.fillText(RANKS[rk], cw * 0.08, z * 0.95);
      suitShape(g, s, cw - cw * 0.2, z * 0.58, cw * 0.27);
      if (rk > 10) {                                 // the court: a frame and a figure
        const fx = cw * 0.14, fy = Math.max(z * 1.25, ch * 0.52), fw = cw - fx * 2, fh = ch - fy - cw * 0.12;
        g.fillStyle = K.alpha(ink, col.dark ? 0.14 : 0.08); K.rr(g, fx, fy, fw, fh, r * 0.6); g.fill();
        g.strokeStyle = K.alpha(ink, 0.55); g.lineWidth = Math.max(1, cw * 0.025); K.rr(g, fx, fy, fw, fh, r * 0.6); g.stroke();
        g.save(); g.translate(fx, fy); court(g, rk, ink, I.gold, fw, fh * 0.92); g.restore();
      } else if (rk === 1) {
        suitShape(g, s, cw / 2, ch * 0.6, cw * 0.62);
      } else suitShape(g, s, cw / 2, ch * 0.62, cw * 0.46);
      cache.set(key, cv);
      return cv;
    }
    function draw() {
      if (!view) return;
      const g = C.clear(), col = K.colors(), I = inks(col), v = view, now = performance.now(), r = Math.max(3, v.cw * 0.09);
      g.fillStyle = I.felt; K.rr(g, 0, 0, v.w, v.h, 12); g.fill();
      // empty places
      v.slots.forEach(s => {
        if (s.kind === 'col' && mode === 'golf') return;
        g.strokeStyle = K.alpha(col.text, col.dark ? 0.22 : 0.2); g.lineWidth = 1.5; g.setLineDash([4, 3]); K.rr(g, s.x + 1, s.y + 1, v.cw - 2, v.ch - 2, r); g.stroke(); g.setLineDash([]);
        g.fillStyle = K.alpha(col.text, col.dark ? 0.16 : 0.13);
        if (s.kind === 'home') { if (P.four) g.fillStyle = K.alpha(suitInk(I, s.suit), 0.35); suitShape(g, s.suit, s.x + v.cw / 2, s.y + v.ch / 2, v.cw * 0.42); }
        if (s.kind === 'stock' && (mode === 'pyramid' ? !S.s.stock.length && S.s.pass < GAMES.pyramid.passes && S.s.waste.length : false)) { g.save(); g.translate(s.x + v.cw / 2 - 12, s.y + v.ch / 2 - 12); g.strokeStyle = K.alpha(col.text, 0.5); g.lineWidth = 2; g.stroke(new Path2D('M20 5v5h-5M19.3 10A8 8 0 1 0 20 13')); g.restore(); }
      });
      const list = [...spr.entries()].sort((a, b) => (a[1].t0 ? 1000 : 0) + a[1].z - ((b[1].t0 ? 1000 : 0) + b[1].z) || 0);
      const lifted = drag ? new Set(drag.cards) : null;
      const late = [];
      list.forEach(([c, o]) => { if (lifted && lifted.has(c)) late.push([c, o]); else card(g, c, o, now, I, r, col); });
      late.forEach(([c, o]) => card(g, c, o, now, I, r, col));
      // what the hint means: where it goes
      if (hint) {
        const k = 0.55 + 0.45 * Math.sin(now / 150), tgt = hintTarget(hint.m);
        if (tgt) { g.strokeStyle = K.alpha(col.accent, k); g.lineWidth = 3; g.setLineDash([6, 4]); K.rr(g, tgt.x + 1.5, tgt.y + 1.5, v.cw - 3, v.ch - 3, r); g.stroke(); g.setLineDash([]); }
      }
      // the stock: how many are left
      const st = v.slots.find(s => s.kind === 'stock');
      if (st) { const n = mode === 'pyramid' ? S.s.stock.length : 52 - S.s.stock; if (n) { const t = String(n); g.font = '700 12px ' + col.font; const tw2 = g.measureText(t).width + 10; g.fillStyle = col.text; K.rr(g, st.x + v.cw - tw2 + 4, st.y - 7, tw2, 18, 9); g.fill(); g.fillStyle = col.bg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, st.x + v.cw - tw2 / 2 + 4, st.y + 2); } }
    }
    function card(g, c, o, now, I, r, col) {
      let x = o.x, y = o.y, sx = 1;
      if (shakes[c]) x += Math.sin((now - shakes[c]) / 18) * 3;
      if (drag && drag.cards.includes(c)) { x += drag.dx; y += drag.dy; }
      const sel = pick && pick.cards && pick.cards.includes(c), hinted = hint && hintCards(hint.m).includes(c), cur = cursor && cursor.c === c;
      if (sel) y -= view.ch * 0.08;
      if (o.flip) { const k = (now - o.flip) / 200; sx = Math.abs(Math.cos(Math.min(1, k) * Math.PI)); }
      const up = o.flip && (now - o.flip) < 100 ? !o.up : o.up;
      g.save();
      if (sx !== 1) { g.translate(x + view.cw / 2, 0); g.scale(Math.max(0.02, sx), 1); g.translate(-(x + view.cw / 2), 0); }
      g.drawImage(face(c, up), x, y, view.cw + 2, view.ch + 2);
      if (o.dim && up) { g.fillStyle = col.dark ? 'rgba(0,0,0,.42)' : 'rgba(40,50,60,.22)'; K.rr(g, x, y, view.cw, view.ch, r); g.fill(); }
      if (sel || hinted || cur) {
        const k = hinted && !K.still() ? 0.55 + 0.45 * Math.sin(now / 150) : 1;
        if (sel || hinted) { g.fillStyle = K.alpha(col.accent, sel ? 0.14 : 0.18 * k); K.rr(g, x, y, view.cw, view.ch, r); g.fill(); }
        g.strokeStyle = K.alpha(col.accent, k); g.lineWidth = cur && !sel && !hinted ? 2 : 3; g.setLineDash(cur && !sel && !hinted ? [5, 3] : []);
        K.rr(g, x + 1.5, y + 1.5, view.cw - 3, view.ch - 3, r); g.stroke(); g.setLineDash([]);
      }
      g.restore();
    }
    // the cards a hint is about, and the place it points to
    function hintCards(m) {
      const s = S.s;
      if (m === 'd' || m === 'r') return [];
      if (mode === 'freecell') return m[0] < 8 ? s.cols[m[0]].slice(-m[2]) : [s.cells[m[0] - 8]];
      if (mode === 'pyramid') return m.map(p => GAMES.pyramid.card(s, p));
      if (mode === 'golf') { const p = GAMES.golf.top(s, m); return p >= 0 ? [s.deck[p]] : []; }
      return [s.deck[m]];
    }
    function hintTarget(m) {
      const sl = k => view.slots.find(k);
      if (m === 'd' || m === 'r') return sl(s => s.kind === 'stock');
      if (mode === 'freecell') {
        if (m[1] === HOME) { const c = hintCards(m)[0]; return sl(s => s.kind === 'home' && s.suit === suit(c)); }
        if (m[1] >= 8) return sl(s => s.kind === 'cell' && s.at.cell === m[1] - 8);
        const col = S.s.cols[m[1]], top = col[col.length - 1];
        return top != null ? { x: spr.get(top).tx, y: spr.get(top).ty } : sl(s => s.kind === 'col' && s.at.col === m[1]);
      }
      if (mode === 'pyramid') return null;
      return sl(s => s.kind === 'waste');
    }

    // =========================================================================
    // Fingers and the mouse
    // =========================================================================
    function hit(x, y) {
      const v = view; if (!v) return null;
      let best = null;
      spr.forEach((o, c) => { if (x >= o.tx && x < o.tx + v.cw && y >= o.ty && y < o.ty + v.ch && (!best || o.z > best.o.z)) best = { c, o }; });
      if (best) return Object.assign({ c: best.c }, best.o.at);
      const s = v.slots.find(q => x >= q.x && x < q.x + v.cw && y >= q.y && y < q.y + v.ch);
      return s ? Object.assign({}, s.at, { slot: true }) : null;
    }
    // FreeCell: the best place for a card (or the run it heads) → a move, or null
    function fcBest(a) {
      const s = S.s;
      if (a.home != null) return null;
      const from = a.cell != null ? 8 + a.cell : a.col, n = a.cell != null ? 1 : a.n;
      if (from == null || !n) return null;
      const c = from < 8 ? s.cols[from][s.cols[from].length - n] : s.cells[from - 8];
      if (n === 1 && toHome(s, c)) return [from, HOME, 1];
      let best = null, bs = -1;
      for (let t = 0; t < 8; t++) {
        if (t === from || !s.cols[t].length) continue;
        const m = [from, t, n];
        if (fcLegal(s, m)) { const sc = runLen(s.cols[t]) + s.cols[t].length * 0.01; if (sc > bs) { bs = sc; best = m; } }
      }
      if (best) return best;
      const empty = s.cols.findIndex(col => !col.length);
      if (empty >= 0 && !(from < 8 && n === s.cols[from].length) && fcLegal(s, [from, empty, n])) return [from, empty, n];
      const cell = s.cells.indexOf(-1);
      if (n === 1 && from < 8 && cell >= 0) return [from, 8 + cell, 1];
      return null;
    }
    // a tap on something
    function tapItem(a) {
      if (!S || S.over || finishing || !a) return;
      cursor = cursor && a.c === cursor.c ? cursor : null;
      if (mode === 'freecell') {
        if (a.slot || a.home != null) return;
        if (a.col != null && a.n > runLen(S.s.cols[a.col])) { shake(a.c); return; }
        const m = fcBest(a);
        if (!m || !turn([m])) shake(a.c);
        return;
      }
      if (a.stock) { const m = mode === 'pyramid' && !S.s.stock.length ? 'r' : 'd'; if (!turn([m])) F.play('bad'); return; }
      if (mode === 'pyramid') {
        const p = a.waste ? 'w' : a.place;
        if (p == null || !GAMES.pyramid.can(S.s, p)) { if (a.c != null) shake(a.c); return; }
        if (rank(GAMES.pyramid.card(S.s, p)) === 13) { turn([[p]]); return; }
        if (pick && pick.p === p) { pick = null; draw(); return; }
        if (pick && turn([[pick.p, p]])) return;
        if (pick) F.play('bad');
        pick = { p, cards: [GAMES.pyramid.card(S.s, p)] }; F.play('pick'); F.buzz(5); L.start(); draw();
        return;
      }
      if (a.waste) return;
      const m = mode === 'golf' ? a.col : a.place;
      if (m == null || !turn([m])) { if (a.c != null) shake(a.c); }
    }
    F.off(K.drag(C.el, {
      down(p) {
        if (!F.touch && document.activeElement !== F.root) F.root.focus({ preventScroll: true });
        p.a = hit(p.x, p.y); cursor = null;
        if (!p.a || !S || S.over || finishing) return true;
        // what may be lifted: FreeCell a card with the run on it; Pyramid an open card; else a playable top card
        const s = S.s, a = p.a;
        if (mode === 'freecell' && a.c != null && a.home == null) { const run = a.cell != null ? [s.cells[a.cell]] : a.n <= runLen(s.cols[a.col]) ? s.cols[a.col].slice(-a.n) : null; if (run) p.cards = run; }
        else if (mode === 'pyramid' && a.c != null && (a.waste ? 'w' : a.place) != null && GAMES.pyramid.can(s, a.waste ? 'w' : a.place)) p.cards = [a.c];
        return true;
      },
      move(p) {
        if (!p.moved || !p.cards) return;
        if (!drag) { drag = { cards: p.cards, dx: 0, dy: 0 }; F.play('pick'); }
        drag.dx = p.dx; drag.dy = p.dy - (p.type === 'touch' ? view.ch * 0.3 : 0);   // above the finger
        L.start(); draw();
      },
      up(p) {
        const d = drag; drag = null;
        if (!p.moved) { tapItem(p.a); draw(); return; }
        if (!d) { draw(); return; }
        const o = spr.get(d.cards[0]), cx = o.tx + d.dx + view.cw / 2, cy = o.ty + d.dy + view.ch * 0.35;
        // a glide back from where it was let go, if nothing comes of it
        d.cards.forEach(c => { const q = spr.get(c); q.x += d.dx; q.y += d.dy; });
        let done = false;
        const t = dropAt(cx, cy, d.cards[0]);
        if (t) {
          if (mode === 'freecell') { const a = p.a, from = a.cell != null ? 8 + a.cell : a.col, n = a.cell != null ? 1 : a.n; done = turn([[from, t.to, n]]); }
          else if (mode === 'pyramid') { const from = p.a.waste ? 'w' : p.a.place; done = t.p != null && t.p !== from && turn([[from, t.p]]); }
        }
        if (!done) { F.play('bad'); place(true); }
      },
      cancel() { drag = null; place(true); }
    }));
    // where dropped cards would go: FreeCell → { to }, Pyramid → { p }
    function dropAt(x, y, c) {
      const v = view;
      if (mode === 'freecell') {
        let best = null, bd = 1e9;
        v.slots.forEach(s => {
          const target = s.kind === 'home' ? HOME : s.kind === 'cell' ? 8 + s.at.cell : s.kind === 'col' ? s.at.col : null;
          if (target == null) return;
          let y2 = s.y; if (s.kind === 'col') { const col = S.s.cols[s.at.col]; if (col.length) y2 = spr.get(col[col.length - 1]).ty; }
          const dx = Math.abs(x - (s.x + v.cw / 2)), dy = y - y2;
          if (dx > v.cw * 0.9 || dy < -v.ch * 0.6 || dy > v.ch * 1.4) return;
          const dd = dx + Math.abs(dy - v.ch / 2) * 0.5; if (dd < bd) { bd = dd; best = { to: target }; }
        });
        return best;
      }
      let best = null;
      spr.forEach((o, cc) => { if (cc === c || o.dim) return; if (x >= o.tx && x < o.tx + v.cw && y >= o.ty - v.ch * 0.2 && y < o.ty + v.ch && (!best || o.z > best.z)) best = { z: o.z, p: o.at.waste ? 'w' : o.at.place }; });
      return best;
    }
    // the keyboard: a cursor that walks over what can be tapped
    function items() {
      const out = [];
      spr.forEach((o, c) => {
        const a = o.at; if (!a || o.dim) return;
        if (mode === 'freecell') { if (a.home == null && (a.cell != null || a.n === 1 || a.n <= runLen(S.s.cols[a.col]))) out.push({ c, x: o.tx, y: o.ty, a }); return; }
        if (a.stock) { if (!out.some(q => q.a.stock)) out.push({ c, x: o.tx, y: o.ty, a }); return; }
        if (a.waste && mode !== 'pyramid') return;
        if (a.waste && S.s.waste[S.s.waste.length - 1] !== (mode === 'pyramid' ? S.s.deck.indexOf(c) : c)) return;
        if (o.up) out.push({ c, x: o.tx, y: o.ty, a });
      });
      if (mode !== 'freecell' && !out.some(q => q.a.stock)) { const s = view.slots.find(q => q.kind === 'stock'); if (s) out.push({ c: -1, x: s.x, y: s.y, a: { stock: 1 } }); }
      return out;
    }
    function moveCursor(k) {
      if (!S || !view) return;
      const list = items(); if (!list.length) return;
      const now = cursor && list.find(q => q.c === cursor.c);
      if (!now) { cursor = list.sort((a, b) => b.y - a.y || a.x - b.x)[0]; cursor = Object.assign({ c: cursor.c }, cursor.a); draw(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      let best = null, bd = 1e9;
      list.forEach(q => { if (q.c === now.c) return; const dx = q.x - now.x, dy = q.y - now.y, along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0]); if (along <= 2) return; const sc = along + across * 2; if (sc < bd) { bd = sc; best = q; } });
      if (best) cursor = Object.assign({ c: best.c }, best.a);
      draw();
    }

    F.peek = () => ({ mode, S, move: ms => turn(ms), view: view && { cw: view.cw, ch: view.ch }, pick, hint: hint && hint.m, busy: !!busy || !!finishing,
      at: c => { const o = spr.get(c), r = C.el.getBoundingClientRect(); return o ? [r.left + o.tx + view.cw / 2, r.top + o.ty + Math.min(view.ch / 2, view.ch * 0.18)] : null; },
      slot: (kind, i) => { const s = view.slots.find(q => q.kind === kind && (i == null || (q.at.col === i || q.at.cell === i || q.suit === i))), r = C.el.getBoundingClientRect(); return s ? [r.left + s.x + view.cw / 2, r.top + s.y + view.ch / 2] : null; } });   // for tests

    // ---- go on where it was left
    const g0 = load(mode);
    if (g0) setUp(g0); else setMode(mode);
  }

  Cade.registerWidget({
    name: 'FreeCell & More',
    description: 'FreeCell, TriPeaks, Pyramid and Golf — every deal can be won, with hints, undo and a daily deal',
    icon: '♦️',
    tags: 'game,cards,solitaire,freecell,tripeaks,pyramid,golf,patience,daily',
    open
  });
})();
