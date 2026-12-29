/* Block Fit — three pieces at a time go onto the board; full lines vanish; it ends when nothing fits.
 * Lines: 8×8, rows and columns. Squares: 9×9, rows, columns and the nine 3×3 boxes. A daily on Lines.
 * The three pieces dealt can always all be placed, in some order, whenever that is possible at all.
 * Rules, dealing and scoring need no page: node txt/widgets/blockfit/blockfit.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The pieces: rows of 1 and 0, how hard they are (0 small … 2 large), and a color by family
  // =========================================================================
  const SHAPES = [
    ['1', 0, 9], ['11', 0, 9], ['1/1', 0, 9], ['111', 0, 4], ['1/1/1', 0, 4], ['11/11', 0, 2],
    ['11/10', 0, 8], ['11/01', 0, 8], ['10/11', 0, 8], ['01/11', 0, 8],
    ['1111', 1, 5], ['1/1/1/1', 1, 5],
    ['100/111', 1, 6], ['001/111', 1, 6], ['111/100', 1, 6], ['111/001', 1, 6],
    ['10/10/11', 1, 6], ['01/01/11', 1, 6], ['11/10/10', 1, 6], ['11/01/01', 1, 6],
    ['111/010', 1, 7], ['010/111', 1, 7], ['10/11/10', 1, 7], ['01/11/01', 1, 7],
    ['110/011', 1, 3], ['011/110', 1, 3], ['10/11/01', 1, 3], ['01/11/10', 1, 3],
    ['111/111', 1, 2], ['11/11/11', 1, 2],
    ['11111', 2, 5], ['1/1/1/1/1', 2, 5], ['111/111/111', 2, 1],
    ['111/100/100', 2, 0], ['111/001/001', 2, 0], ['100/100/111', 2, 0], ['001/001/111', 2, 0]
  ];
  const WEIGHT = [3, 3, 3, 3, 3, 1.2, 2, 2, 2, 2, 2.2, 2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.9, 0.9, 0.9, 1.4, 1.4, 1.6, 1.6, 1.8, 0.8, 0.8, 0.8, 0.8];
  const PIECES = SHAPES.map(([s, tier, hue], id) => {
    const rows = s.split('/'), cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') cells.push([x, y]); }));
    return { id, cells, w: rows[0].length, h: rows.length, tier, hue };
  });
  const MODES = { lines: { n: 8, boxes: false }, squares: { n: 9, boxes: true } };

  // =========================================================================
  // The board: an array of n·n, 0 empty, otherwise 1 + the hue of the piece that filled it
  // =========================================================================
  function fits(b, n, p, x, y) {
    if (x < 0 || y < 0 || x + p.w > n || y + p.h > n) return false;
    for (const [cx, cy] of p.cells) if (b[(y + cy) * n + x + cx]) return false;
    return true;
  }
  function spots(b, n, p) {
    const out = [];
    for (let y = 0; y + p.h <= n; y++) for (let x = 0; x + p.w <= n; x++) if (fits(b, n, p, x, y)) out.push([x, y]);
    return out;
  }
  const fitsAny = (b, n, p) => { for (let y = 0; y + p.h <= n; y++) for (let x = 0; x + p.w <= n; x++) if (fits(b, n, p, x, y)) return true; return false; };
  // full lines (and boxes) after the cells are filled: [{ kind: 'row'|'col'|'box', i, cells }]
  function full(b, n, boxes) {
    const out = [];
    for (let y = 0; y < n; y++) { let ok = true; for (let x = 0; x < n && ok; x++) ok = !!b[y * n + x]; if (ok) out.push({ kind: 'row', i: y, cells: Array.from({ length: n }, (v, x) => y * n + x) }); }
    for (let x = 0; x < n; x++) { let ok = true; for (let y = 0; y < n && ok; y++) ok = !!b[y * n + x]; if (ok) out.push({ kind: 'col', i: x, cells: Array.from({ length: n }, (v, y) => y * n + x) }); }
    if (boxes) for (let q = 0; q < 9; q++) {
      const cells = []; for (let k = 0; k < 9; k++) cells.push(((q / 3 | 0) * 3 + (k / 3 | 0)) * n + (q % 3) * 3 + (k % 3));
      if (cells.every(c => b[c])) out.push({ kind: 'box', i: q, cells });
    }
    return out;
  }
  // Put a piece: → { b (new), lines, gone: cells emptied, placed: cells filled }
  function put(b, n, boxes, p, x, y) {
    const nb = b.slice(), placed = p.cells.map(([cx, cy]) => (y + cy) * n + x + cx);
    placed.forEach(c => { nb[c] = 1 + p.hue; });
    const lines = full(nb, n, boxes), gone = new Set();
    lines.forEach(l => l.cells.forEach(c => gone.add(c)));
    gone.forEach(c => { nb[c] = 0; });
    return { b: nb, lines, gone: [...gone], placed };
  }

  // Can all these pieces be placed, in some order? (lines clear between them) → the moves, or null.
  // A budget of tries keeps it short; running out counts as no.
  function placeAll(b, n, boxes, pieces, budget) {
    const B = { left: budget || 60000 };
    const go = (b, rest) => {
      if (!rest.length) return [];
      const tried = new Set();
      for (let k = 0; k < rest.length; k++) {
        const p = rest[k]; if (tried.has(p.id)) continue; tried.add(p.id);
        const others = rest.slice(0, k).concat(rest.slice(k + 1));
        for (const [x, y] of spots(b, n, p)) {
          if (--B.left < 0) return null;
          if (!others.length) return [[p.id, x, y]];
          const r = put(b, n, boxes, p, x, y), w = go(r.b, others);
          if (w) return [[p.id, x, y]].concat(w);
          if (B.left < 0) return null;
        }
      }
      return null;
    };
    return go(b, pieces);
  }

  // =========================================================================
  // Points: a cell a point; lines 10, 30, 60, 100 … at once; more for a streak of clearing moves.
  // A streak lasts while no more than two moves in a row clear nothing.
  // =========================================================================
  const linePoints = L => 10 * L * (L + 1) / 2;
  function score(cells, L, streak) { return cells + (L ? Math.round(linePoints(L) * (1 + 0.5 * (streak - 1))) : 0); }

  // =========================================================================
  // A game: { mode, seed, k (deals so far), b, hand [id|-1 ×3], sc, ln, st (streak), miss, top (longest), mv, over, undo, snaps }
  // =========================================================================
  const level = sc => Math.min(1, sc / 4000);                       // harder as the score grows
  function weightOf(p, d) { return WEIGHT[p.id] * (p.tier === 0 ? 1.5 - 0.9 * d : p.tier === 1 ? 1 : 0.35 + 1.1 * d); }
  function pick3(r, d) {
    const w = PIECES.map(p => weightOf(p, d)), sum = w.reduce((a, b) => a + b, 0), out = [];
    while (out.length < 3) { let x = r() * sum, i = 0; while (x > w[i]) { x -= w[i]; i++; } out.push(PIECES[Math.min(i, PIECES.length - 1)]); }
    return out;
  }
  // The next three, from the seed and the deal number: the first of a fixed list of tries that can all go
  // on the board. A generator that gives way after each try (the page runs it in slices).
  function* dealer(G) {
    const n = MODES[G.mode].n, boxes = MODES[G.mode].boxes, d = level(G.sc);
    let budget = 40000;
    for (let t = 0; t < 30; t++) {
      const r = K.rng(G.seed + ':' + G.k + ':' + t), three = pick3(r, d);
      if (placeAll(G.b, n, boxes, three, budget)) return three.map(p => p.id);
      budget = 12000;
      yield;
    }
    // nothing found by chance: the smallest pieces, if they go
    for (const ids of [[1, 2, 0], [0, 1, 0], [0, 0, 2], [0, 0, 0]]) { if (placeAll(G.b, n, boxes, ids.map(i => PIECES[i]), 60000)) return ids; yield; }
    const r = K.rng(G.seed + ':' + G.k + ':last');
    return pick3(r, d).map(p => p.id);                              // nothing goes: the game ends
  }
  function deal(G) { const it = dealer(G); for (;;) { const s = it.next(); if (s.done) return s.value; } }
  function newGame(mode, seed) {
    const n = MODES[mode].n, G = { mode, seed, k: 0, b: Array(n * n).fill(0), hand: [-1, -1, -1], sc: 0, ln: 0, st: 0, miss: 0, top: 0, mv: 0, over: false, undo: 3, snaps: [] };
    G.hand = deal(G); G.k = 1;
    return G;
  }
  const canMove = G => G.hand.some(id => id >= 0 && fitsAny(G.b, MODES[G.mode].n, PIECES[id]));
  const snap = G => JSON.stringify({ k: G.k, b: G.b, hand: G.hand, sc: G.sc, ln: G.ln, st: G.st, miss: G.miss, top: G.top, mv: G.mv });
  // A move: hand slot, place. → { ok, lines, gone, placed, pts, streak } (G changes; a new deal is left to the caller: G.hand all -1)
  function move(G, slot, x, y) {
    const id = G.hand[slot], { n, boxes } = MODES[G.mode];
    if (G.over || id == null || id < 0 || !fits(G.b, n, PIECES[id], x, y)) return { ok: false };
    G.snaps.push(snap(G)); if (G.snaps.length > 3) G.snaps.shift();
    const p = PIECES[id], r = put(G.b, n, boxes, p, x, y), L = r.lines.length;
    if (L) { G.st = G.miss <= 2 && G.st ? G.st + 1 : 1; G.miss = 0; } else if (G.st) { G.miss++; if (G.miss > 2) { G.st = 0; G.miss = 0; } }
    const pts = score(p.cells.length, L, G.st || 1);
    G.b = r.b; G.hand = G.hand.slice(); G.hand[slot] = -1; G.sc += pts; G.ln += L; G.mv++; G.top = Math.max(G.top, L ? G.st : 0);
    return { ok: true, lines: r.lines, gone: r.gone, placed: r.placed, pts, streak: L ? G.st : 0 };
  }
  function refill(G, ids) { G.hand = ids.slice(); G.k++; }
  function undo(G) {
    if (!G.undo || !G.snaps.length) return false;
    Object.assign(G, JSON.parse(G.snaps.pop())); G.undo--; G.over = false;
    return true;
  }

  // =========================================================================
  // Kept games (in prefs) and kept bests (data): both checked on the way in
  // =========================================================================
  const int = (v, lo, hi, d) => (Number.isFinite(+v) && v !== '' && v !== null ? Math.max(lo, Math.min(hi, Math.floor(+v))) : d);
  function cleanGame(raw, mode) {
    if (!raw || typeof raw !== 'object' || !MODES[mode] || typeof raw.seed !== 'string' || raw.seed.length > 80) return null;
    const n = MODES[mode].n;
    if (!Array.isArray(raw.b) || raw.b.length !== n * n || !Array.isArray(raw.hand) || raw.hand.length !== 3) return null;
    const G = { mode, seed: raw.seed, k: int(raw.k, 1, 1e7, 1), b: raw.b.map(v => int(v, 0, 11, 0)), hand: raw.hand.map(v => int(v, -1, PIECES.length - 1, -1)),
      sc: int(raw.sc, 0, 1e9, 0), ln: int(raw.ln, 0, 1e7, 0), st: int(raw.st, 0, 1e5, 0), miss: int(raw.miss, 0, 3, 0), top: int(raw.top, 0, 1e5, 0), mv: int(raw.mv, 0, 1e7, 0),
      over: !!raw.over, undo: int(raw.undo, 0, 3, 0), snaps: Array.isArray(raw.snaps) ? raw.snaps.filter(s => typeof s === 'string' && s.length < 4000).slice(-3) : [] };
    // each step back is checked like the game itself, so that an Undo can't bring damage back
    G.snaps = G.snaps.map(s => { try { const o = JSON.parse(s); if (!Array.isArray(o.b) || o.b.length !== n * n || !Array.isArray(o.hand) || o.hand.length !== 3) return null; const c = cleanGame(Object.assign({}, o, { seed: G.seed, snaps: [] }), mode); return c && snap(c); } catch (e) { return null; } }).filter(Boolean);
    if (G.hand.every(v => v < 0)) refill(G, deal(G));             // kept while the next three were being dealt: they come now
    return G;
  }
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  function clean(raw) {
    const o = { b: { lines: int(obj(raw.b).lines, 0, 1e9, 0), squares: int(obj(raw.b).squares, 0, 1e9, 0) }, d: {}, g: int(raw.g, 0, 1e7, 0) };
    Object.keys(obj(raw.d)).forEach(k => { const v = int(raw.d[k], 0, 1e9, -1); if (/^\d{4}-\d\d-\d\d$/.test(k) && v >= 0) o.d[k] = v; });
    return o;
  }
  function merge(a, b) {
    const o = { b: { lines: Math.max(a.b.lines, b.b.lines), squares: Math.max(a.b.squares, b.b.squares) }, d: Object.assign({}, a.d), g: Math.max(a.g, b.g) };
    Object.keys(b.d).forEach(k => { o.d[k] = Math.max(o.d[k] == null ? -1 : o.d[k], b.d[k]); });
    return o;
  }
  const dailySeed = day => 'blockfit:day:' + day;

  const Game = { PIECES, MODES, fits, spots, fitsAny, full, put, placeAll, linePoints, score, level, dealer, deal, newGame, canMove, move, refill, undo, cleanGame, clean, merge, dailySeed };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('blockfit.css');
  const ID = 'blockfit';
  const NAMES = { lines: 'Lines', squares: 'Squares', daily: 'Daily' };

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🟧 Block Fit', game: true, sound: true, size: [440, 720],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k">Score</span><b class="ck-v" data-v="score">0</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="mid">Streak</span><b class="ck-v" data-v="mid">–</b></div>
          <div class="ck-stat"><span class="ck-k">Best</span><b class="ck-v" data-v="best">0</b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar">
          <div class="bf-modes" role="group" aria-label="Board">
            <button class="ck-tool" data-mode="lines" aria-label="Lines, 8 by 8">${grid(4)}Lines</button>
            <button class="ck-tool" data-mode="squares" aria-label="Squares, 9 by 9 with boxes">${grid(3)}Squares</button>
          </div>
          <button class="ck-tool" data-act="undo">${K.icon('undo')}<span data-v="undo">Undo</span></button>
        </div>`,
      head: [{ id: 'daily', icon: 'calendar', title: 'Daily game', run: () => switchTo('daily') }, { id: 'again', icon: 'restart', title: 'New game', run: () => fresh() }],
      help: `<p>Drag a piece onto the board. Fill a whole row or column and it disappears.</p>
        <p><b>Squares</b> is 9×9 and clears full 3×3 boxes too.</p>
        <p>Clearing several lines at once, or move after move, earns far more points.</p>
        <p>New pieces come when all three are placed. The game ends when none of them fits. You can undo three times a game.</p>
        <p>You can also tap a piece, then tap where it goes.</p>
        <p><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> pick &nbsp; <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move &nbsp; <kbd>Enter</kbd> place &nbsp; <kbd>Z</kbd> undo</p>`,
      layout, save, pause: () => {}, resume: () => draw(),
      back: () => { if (sel != null) { unpick(); return true; } return false; },
      keys(k) {
        if (!G || busy()) return false;
        if (G.over && (k === 'Enter' || k === ' ')) { ended(); return true; }
        if (/^[123]$/.test(k)) { const i = +k - 1; if (G.hand[i] >= 0) { if (sel === i) unpick(); else choose(i, true); } return true; }
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (mv) {
          if (sel == null) { const i = G.hand.findIndex(id => id >= 0 && fitsAny(G.b, Z.n, PIECES[id])); if (i >= 0) choose(i, true); return true; }
          if (!aim) { choose(sel, true); return true; }                      // picked with a finger or the mouse: the keys begin where it fits
          const p = PIECES[G.hand[sel]]; aim = { x: K.clamp(aim.x + mv[0], 0, Z.n - p.w), y: K.clamp(aim.y + mv[1], 0, Z.n - p.h) }; ghost = fits(G.b, Z.n, p, aim.x, aim.y) ? aim : null; draw(); return true;
        }
        if ((k === 'Enter' || k === ' ') && sel != null) { if (ghost) drop(sel, ghost.x, ghost.y, null); else nope(); return true; }
        if (k === 'z' || k === 'undo') { acts.undo(); return true; }
        return false;
      }
    });
    if (!F) return;
    function grid(k) { const c = 18 / k, r = []; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) r.push(`<rect x="${3 + x * c + 0.6}" y="${3 + y * c + 0.6}" width="${c - 1.2}" height="${c - 1.2}" rx="1"/>`); return `<svg class="ck-i" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">${r.join('')}</svg>`; }

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { at: 'lines', games: {} });
    if (!P.games || typeof P.games !== 'object' || Array.isArray(P.games)) P.set('games', {});
    const C = F.canvas(F.q('canvas'));
    let G = null, at = 'lines', Z = null, job = null;
    let sel = null, aim = null, ghost = null, hold = null, fly = [], fx = [], pops = [], shake = null;
    const busyUntil = { t: 0 };
    const busy = () => performance.now() < busyUntil.t;

    // ---- games: Lines and Squares go on where they were; the daily is one for the day
    const modeOf = a => (a === 'daily' ? 'lines' : a);
    function load(a) {
      const raw = P.games[a];
      if (a === 'daily' && (!raw || raw.day !== today)) return null;
      return cleanGame(raw, modeOf(a));
    }
    function switchTo(a, quiet) {
      if (!MODES[modeOf(a)] && a !== 'daily') a = 'lines';
      save(); unpick(); fx = []; pops = []; fly = [];
      F.unsheet();
      at = a; G = load(a);
      if (!G) { G = newGame(modeOf(a), a === 'daily' ? dailySeed(today) : 'blockfit:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); if (a !== 'daily') D.state.g++, D.save(); }
      P.set('at', at); save(); layout(); hud();
      if (!quiet && a === 'daily') F.flash('Daily game · the same pieces for everybody', 2200);
      if (G.over) F.later(() => ended(), 200);
      else if (G.hand.some(h => h >= 0) && !canMove(G)) after();      // kept with nothing that fits
    }
    function fresh() {
      if (at === 'daily') { F.snack('One daily game a day', null, null, 2500); return; }
      if (!G || G.mv === 0) return;
      const was = JSON.stringify(G);
      if (!G.over) record();                                      // a record counts in a game that is left, too
      G = newGame(G.mode, 'blockfit:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); D.state.g++; D.save();
      unpick(); fx = []; pops = []; save(); hud(); draw(); F.unsheet();
      F.snack('New game', 'Undo', () => { G = cleanGame(JSON.parse(was), modeOf(at)); save(); hud(); draw(); });
    }
    function save() {
      if (!G) return;
      const all = Object.assign({}, P.games), o = JSON.parse(JSON.stringify(G));
      if (at === 'daily') o.day = today;
      all[at] = o; P.set('games', all); P.set('at', at);
    }

    // ---- moves
    function choose(i, keyed) {
      if (!G || G.over || G.hand[i] < 0) return;
      sel = i; F.play('pick'); F.coach.done();
      const p = PIECES[G.hand[i]], s = spots(G.b, Z.n, p);
      if (keyed) { aim = s.length ? { x: s[0][0], y: s[0][1] } : { x: 0, y: 0 }; ghost = s.length ? aim : null; } else { aim = null; ghost = null; }
      draw();
    }
    function unpick() { sel = null; aim = null; ghost = null; hold = null; draw(); }
    function nope() { F.play('bad'); F.buzz(15); shake = { slot: sel, t: performance.now() }; run(); }
    // the piece goes to x, y; from: where it is drawn now (client), so it flies the last bit
    function drop(slot, x, y, from) {
      const id = G.hand[slot], p = PIECES[id], before = G.b.slice(), r = move(G, slot, x, y);
      if (!r.ok) { nope(); return; }
      unpick();
      const now = performance.now();
      if (from) fly.push({ id, x0: from[0], y0: from[1], x1: Z.ox + x * Z.s, y1: Z.oy + y * Z.s, t: now, ms: 90 });
      F.play('put'); F.buzz(8);
      // the cleared cells vanish in a wave from the piece's middle
      if (r.gone.length) {
        const cx = x + p.w / 2 - 0.5, cy = y + p.h / 2 - 0.5;
        const filled = before.slice(); r.placed.forEach(c => { filled[c] = 1 + p.hue; });
        r.gone.forEach(c => { const d = Math.hypot(c % Z.n - cx, (c / Z.n | 0) - cy); fx.push({ c, v: filled[c], t: now + (from ? 90 : 0) + d * 32, ms: 230 }); });
        const L = r.lines.length, big = L > 1 || r.streak > 1;
        pops.push({ x: Z.ox + (x + p.w / 2) * Z.s, y: Z.oy + y * Z.s, text: '+' + r.pts, sub: L > 1 ? L + ' lines' : r.streak > 1 ? 'Streak ×' + r.streak : '', big, t: now + 60 });
        F.later(() => F.play(big ? 'combo' : 'clear'), from ? 90 : 0);
        if (big) F.buzz([10, 40, 14]);
        F.say((L === 1 ? 'A line' : L + ' lines') + ' cleared, ' + r.pts + ' points' + (r.streak > 1 ? ', streak ' + r.streak : ''));
        busyUntil.t = now + 120;
      } else pops.push({ x: Z.ox + (x + p.w / 2) * Z.s, y: Z.oy + y * Z.s, text: '+' + r.pts, sub: '', big: false, t: now + 60, small: true });
      if (G.hand.every(h => h < 0)) dealNext(); else after();
      run();
    }
    function dealNext() {
      if (job) job.off = true;
      const me = { off: false }, it = dealer(G), g0 = G;
      job = me;
      const step = () => { if (me.off || !F.open || G !== g0) return; const end = performance.now() + 8; let s; do { s = it.next(); } while (!s.done && performance.now() < end); if (s.done) { refill(G, s.value); dealt = performance.now(); after(); } else F.later(step, 0); };
      step();
    }
    let dealt = 0;
    function after() {
      if (G.hand.some(h => h >= 0) && !canMove(G)) {
        G.over = true; const better = record(), g0 = G; save(); hud();   // kept at once: closing in the next moment must not lose it
        F.later(() => { if (G === g0 && G.over) { F.play('lose'); ended(better); } }, K.still() ? 100 : 900);
        return;
      }
      save(); hud(); draw();
    }
    // the end of a game: the best and the daily → true when it is a new best
    function record() {
      const key = G.mode, daily = at === 'daily', was = daily ? D.state.d[today] : D.state.b[key];
      if (daily) { if (was == null || G.sc > was) D.state.d[today] = G.sc; K.daily(ID, K.num(G.sc) + ' points', { day: today }); }
      else if (G.sc > (was || 0)) D.state.b[key] = G.sc;
      D.save();
      return G.sc > (was || 0) && G.sc > 0;
    }
    function ended(better) {
      if (!G || !G.over || F.busy) return;
      const key = G.mode, daily = at === 'daily';
      better = better === true;
      const rows = [['Score', K.num(G.sc)], ...(better ? [] : [['Best', K.num(daily ? D.state.d[today] : D.state.b[key])]]), ['Lines', K.num(G.ln)], ['Longest streak', G.top ? '×' + G.top : '–']];
      const buttons = [];
      if (G.undo && G.snaps.length) buttons.push({ label: 'Undo', icon: 'undo', run: () => { acts.undo(); } });
      if (daily) buttons.push({ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Block Fit daily ' + today + ': ' + K.num(G.sc) + ' points, ' + K.plural(G.ln, 'line') }); return false; } });
      buttons.push(daily ? { label: 'Lines', icon: 'play', go: true, run: () => switchTo('lines') } : { label: 'New game', icon: 'play', go: true, run: () => fresh() });
      F.result({ title: better ? 'New best' : 'No more room', rows, party: better && !K.still(), buttons });
    }
    const acts = {
      undo() {
        if (!G || !undo(G)) { if (G && !G.undo) F.snack('No undos left in this game', null, null, 2000); return; }
        F.unsheet(); unpick(); fx = []; pops = []; fly = []; F.play('slide'); save(); hud(); draw();
      }
    };
    F.acts(acts);
    F.on(F.q('.bf-modes'), 'click', e => { const b = e.target.closest('[data-mode]'); if (b && b.dataset.mode !== at) switchTo(b.dataset.mode); });

    // ---- fingers. Down on a piece lifts it; it rides above the finger at full size; let go over the board.
    const slotAt = (x, y) => (Z && y >= Z.ty - 6 ? K.clamp(Math.floor((x - Z.tx) / Z.tw), 0, 2) : -1);
    const cellAt = (x, y) => { const cx = Math.floor((x - Z.ox) / Z.s), cy = Math.floor((y - Z.oy) / Z.s); return cx < 0 || cy < 0 || cx >= Z.n || cy >= Z.n ? null : [cx, cy]; };
    // where a held piece would land: the nearest place it fits, within most of a cell (a near miss snaps)
    function landing(p, left, top) {
      const fx2 = (left - Z.ox) / Z.s, fy2 = (top - Z.oy) / Z.s, rx = Math.round(fx2), ry = Math.round(fy2);
      if (fx2 < -0.8 || fy2 < -0.8 || fx2 > Z.n - p.w + 0.8 || fy2 > Z.n - p.h + 0.8) return null;
      let best = null, bd = 0.85;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = rx + dx, y = ry + dy, d = Math.hypot(x - fx2, y - fy2);
        if (d < bd && fits(G.b, Z.n, p, x, y)) { bd = d; best = { x, y }; }
      }
      return best;
    }
    function holdAt(px, py, touch) {
      const p = PIECES[G.hand[hold.slot]], s = Z.s;
      hold.px = px; hold.py = py;
      hold.left = px - p.w * s / 2; hold.top = py - p.h * s - (touch ? Math.max(48, s * 0.9) : s * 0.35);
      ghost = landing(p, hold.left, hold.top);
    }
    F.off(K.drag(C.el, {
      down(pt) {
        if (!G || !Z) return false;
        if (G.over) { ended(); return false; }
        const slot = slotAt(pt.x, pt.y);
        if (slot >= 0 && G.hand[slot] >= 0) {
          hold = { slot, t: performance.now(), touch: pt.type !== 'mouse', start: [pt.x, pt.y], wasSel: sel === slot };
          sel = slot; holdAt(pt.x, pt.y, hold.touch); F.play('pick'); F.coach.done(); run(); return true;
        }
        if (sel != null) { const c = cellAt(pt.x, pt.y); hold = null; tapAt = c; return true; }
        return false;
      },
      move(pt) { if (hold) { holdAt(pt.x, pt.y, hold.touch); draw(); } },
      up(pt) {
        if (hold) {
          const h = hold, p = PIECES[G.hand[h.slot]], still2 = !pt.moved;
          if (still2) { hold = null; ghost = null; if (h.wasSel) unpick(); else { sel = h.slot; aim = null; draw(); } return; }     // a tap picks (or puts back)
          if (ghost) { const g = ghost; hold = null; drop(h.slot, g.x, g.y, [h.left, h.top]); return; }
          // let go outside: it glides back to its place
          const back = slotBox(h.slot, p); fly.push({ id: G.hand[h.slot], x0: h.left, y0: h.top, x1: back.x, y1: back.y, t: performance.now(), ms: 200, scale0: 1, scale1: back.k, home: h.slot });
          hold = null; ghost = null; sel = null; run(); return;
        }
        if (tapAt !== undefined && sel != null) {
          const c = tapAt; tapAt = undefined;
          if (!c) { unpick(); return; }
          const p = PIECES[G.hand[sel]], spot = landing(p, Z.ox + (c[0] - (p.w - 1) / 2) * Z.s, Z.oy + (c[1] - (p.h - 1) / 2) * Z.s);
          if (spot) drop(sel, spot.x, spot.y, null); else nope();
        }
      },
      cancel() { hold = null; ghost = null; tapAt = undefined; draw(); }
    }));
    let tapAt;

    // ---- one loop while anything moves; it stops by itself
    const L = F.loop(() => { if (!draw()) L.stop(); }, false);
    function run() { L.start(); }

    function hud() {
      if (!G) return;
      const daily = at === 'daily', best = daily ? D.state.d[today] : D.state.b[G.mode];
      F.q('[data-v="score"]').textContent = K.num(G.sc);
      F.q('[data-k="mid"]').textContent = daily ? 'Daily' : 'Streak';
      F.q('[data-v="mid"]').textContent = daily ? new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : G.st > 1 ? '×' + G.st : '–';
      F.q('[data-v="best"]').textContent = K.num(Math.max(best || 0, daily ? 0 : G.sc));
      F.q('[data-v="undo"]').textContent = 'Undo ' + G.undo;
      F.q('[data-act="undo"]').disabled = !G.undo || !G.snaps.length;
      F.q('[data-act="undo"]').setAttribute('aria-label', 'Undo, ' + G.undo + ' left');
      F.qa('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === at));
      F.head.daily.setAttribute('aria-pressed', daily);
      F.head.again.disabled = daily;
      C.el.setAttribute('aria-label', (daily ? 'Daily game' : NAMES[at]) + ', ' + K.num(G.sc) + ' points; pieces: ' + G.hand.map((id, i) => (id < 0 ? '' : (i + 1) + ' (' + PIECES[id].cells.length + ' cells' + (fitsAny(G.b, Z ? Z.n : 8, PIECES[id]) ? '' : ', fits nowhere') + ')')).filter(Boolean).join(', '));
    }

    // ---- the board on top, the three pieces under it, near the thumb
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h || !G) return;
      C.size(w, h);
      const n = MODES[G.mode].n, side = w > h * 1.25;
      let s, ox, oy, tx, ty, tw, th;
      if (side) {                                                // sideways: the pieces beside the board
        s = Math.floor(Math.min((h - 12) / n, (w * 0.62) / n, 56)); ox = Math.round((w * 0.62 - n * s) / 2); oy = Math.round((h - n * s) / 2);
        tx = ox + n * s + 12; tw = Math.floor((w - tx - 4) / 3); ty = oy; th = n * s;
      } else {
        th = Math.max(96, Math.min(150, h * 0.24));
        s = Math.floor(Math.min((w - 16) / n, (h - th - 18) / n, 58)); ox = Math.round((w - n * s) / 2);
        // the tray sits at the bottom, by the thumb; the board above it, a little nearer it than the top
        const free = h - th - n * s - 8; oy = Math.round(Math.max(6, free * 0.62)); tx = 4; tw = Math.floor((w - 8) / 3); ty = h - th;
      }
      const ts = Math.max(9, Math.floor(Math.min(s * 0.62, (th - 14) / 3)));   // a 4- or 5-long piece is made smaller (tsOf)
      Z = { n, s, ox, oy, tx, ty, tw, th, ts, side };
      draw();
    }
    const tsOf = p => Math.min(Z.ts, Math.floor((Z.tw - 14) / p.w), Math.floor((Z.th - 14) / p.h));
    function slotBox(slot, p) {                                  // where a piece rests in the tray: its top-left and scale
      const ts = tsOf(p);
      return { x: Z.tx + slot * Z.tw + (Z.tw - p.w * ts) / 2, y: Z.ty + (Z.th - p.h * ts) / 2, k: ts / Z.s };
    }
    function cell(g, x, y, s, v, col, a) {                       // a block: rounded, with a light top and a dark foot
      const c = K.hues[(v - 1) % K.hues.length], r = Math.max(2, s * 0.16), m = Math.max(1, s * 0.05);
      g.globalAlpha = a == null ? 1 : a;
      g.fillStyle = K.mix(c, '#000', col.dark ? 0.18 : 0.12); K.rr(g, x + m, y + m, s - 2 * m, s - 2 * m, r); g.fill();
      g.fillStyle = c; K.rr(g, x + m, y + m, s - 2 * m, s - 2 * m - Math.max(1.5, s * 0.08), r); g.fill();
      g.fillStyle = K.alpha('#fff', col.dark ? 0.2 : 0.28); K.rr(g, x + m + s * 0.14, y + m + s * 0.1, s - 2 * m - s * 0.28, Math.max(1.5, s * 0.12), r / 2); g.fill();
      g.globalAlpha = 1;
    }
    function piece(g, id, x, y, s, col, a) { const p = PIECES[id]; p.cells.forEach(([cx, cy]) => cell(g, x + cx * s, y + cy * s, s, 1 + p.hue, col, a)); }
    // draws everything; → true while something still moves
    function draw() {
      const g = C.clear(), col = K.colors(), now = performance.now();
      if (!G || !Z) return false;
      const { n, s, ox, oy } = Z;
      let moving = false;
      // the board: a well with soft cells; Squares shades every other box
      g.fillStyle = K.mix(col.bg, col.text, col.dark ? 0.06 : 0.05); K.rr(g, ox - 5, oy - 5, n * s + 10, n * s + 10, 10); g.fill();
      for (let i = 0; i < n * n; i++) {
        const x = i % n, y = i / n | 0, box = G.mode === 'squares' && ((x / 3 | 0) + (y / 3 | 0)) % 2 === 1;
        g.fillStyle = K.mix(col.bg, col.text, box ? (col.dark ? 0.13 : 0.11) : (col.dark ? 0.09 : 0.075));
        K.rr(g, ox + x * s + 1.5, oy + y * s + 1.5, s - 3, s - 3, Math.max(2, s * 0.14)); g.fill();
      }
      // what would clear if the held piece went to the ghost: lit
      let lit = null;
      const showing = sel != null && G.hand[sel] >= 0 ? sel : null;
      if (showing != null && ghost) { const p = PIECES[G.hand[showing]], r = put(G.b, n, MODES[G.mode].boxes, p, ghost.x, ghost.y); lit = new Set(r.gone); lit.hue = p.hue; }
      for (let i = 0; i < n * n; i++) if (G.b[i]) cell(g, ox + (i % n) * s, oy + (i / n | 0) * s, s, lit && lit.has(i) ? 1 + lit.hue : G.b[i], col);
      if (ghost && showing != null) {
        const p = PIECES[G.hand[showing]];
        p.cells.forEach(([cx, cy]) => { const c = (ghost.y + cy) * n + ghost.x + cx; if (lit && lit.has(c)) cell(g, ox + (ghost.x + cx) * s, oy + (ghost.y + cy) * s, s, 1 + p.hue, col); else cell(g, ox + (ghost.x + cx) * s, oy + (ghost.y + cy) * s, s, 1 + p.hue, col, 0.38); });
        if (lit && lit.size) {                                   // the lines about to go: a bright edge
          g.strokeStyle = K.alpha(col.text, 0.65); g.lineWidth = 2;
          lit.forEach(c => { g.strokeRect(ox + (c % n) * s + 2, oy + (c / n | 0) * s + 2, s - 4, s - 4); });
        }
      }
      if (G.mode === 'squares') {                                // the 3×3 boxes: lines between them, over everything
        g.strokeStyle = K.alpha(col.text, col.dark ? 0.32 : 0.26); g.lineWidth = 2; g.lineCap = 'round'; g.beginPath();
        for (const k of [3, 6]) { g.moveTo(ox + k * s, oy + 2); g.lineTo(ox + k * s, oy + n * s - 2); g.moveTo(ox + 2, oy + k * s); g.lineTo(ox + n * s - 2, oy + k * s); }
        g.stroke();
      }
      // cleared cells: shrink and fade, one after another
      fx = fx.filter(f => now < f.t + f.ms);
      fx.forEach(f => { moving = true; const k = K.clamp((now - f.t) / f.ms, 0, 1), sc = 1 - k * k, x = ox + (f.c % n) * s, y = oy + (f.c / n | 0) * s, z = s * sc; if (sc > 0.02) cell(g, x + (s - z) / 2, y + (s - z) / 2, z, f.v, col, k < 0 ? 1 : 1 - k * 0.6); });
      // the tray
      for (let slot = 0; slot < 3; slot++) {
        const id = G.hand[slot]; if (id < 0) continue;
        if (hold && hold.slot === slot) continue;
        if (fly.some(f => f.home === slot)) continue;
        const p = PIECES[id], b = slotBox(slot, p), ok = fitsAny(G.b, n, p);
        let dx = 0;
        if (shake && shake.slot === slot) { const k = (now - shake.t) / 320; if (k < 1) { dx = Math.sin(k * 26) * 6 * (1 - k); moving = true; } else shake = null; }
        if (sel === slot) { g.fillStyle = K.alpha(col.accent, 0.14); K.rr(g, Z.tx + slot * Z.tw + 4, Z.ty + 2, Z.tw - 8, Z.th - 4, 12); g.fill(); g.strokeStyle = col.accent; g.lineWidth = 2; g.stroke(); }
        const age = dealt ? (now - dealt) / 260 - slot * 0.25 : 1, pop = K.still() ? 1 : K.clamp(age, 0, 1);
        if (pop < 1) moving = true;
        const t0 = tsOf(p), ts = t0 * (0.6 + 0.4 * pop);
        piece(g, id, b.x + dx + (p.w * t0 - p.w * ts) / 2, b.y + (p.h * t0 - p.h * ts) / 2, ts, col, (ok ? 1 : 0.28) * pop);
      }
      // pieces in flight (dropped onto the board, or back to the tray)
      fly = fly.filter(f => now < f.t + f.ms);
      fly.forEach(f => { moving = true; const k = K.clamp((now - f.t) / f.ms, 0, 1), e = 1 - Math.pow(1 - k, 3), sc = (f.scale0 || 1) + ((f.scale1 || 1) - (f.scale0 || 1)) * e; piece(g, f.id, f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e, s * sc, col); });
      // the held piece, at full size above the finger (it grows there in a moment)
      if (hold && G.hand[hold.slot] >= 0) {
        const p = PIECES[G.hand[hold.slot]], k = K.still() ? 1 : K.clamp((now - hold.t) / 110, 0, 1), b = slotBox(hold.slot, p);
        if (k < 1) moving = true;
        const sc = b.k + (1 - b.k) * k, x = b.x + (hold.left - b.x) * k, y = b.y + (hold.top - b.y) * k;
        g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 14; g.shadowOffsetY = 6; piece(g, G.hand[hold.slot], x, y, s * sc, col, ghost ? 0.96 : 0.8); g.restore();
      }
      // points rising
      pops = pops.filter(q => now < q.t + 900);
      pops.forEach(q => {
        moving = true; const k = K.clamp((now - q.t) / 900, 0, 1); if (now < q.t) return;
        const f = q.big ? Math.round(s * 0.62) : q.small ? Math.round(s * 0.36) : Math.round(s * 0.48), y = q.y - 10 - k * s * 1.1;
        g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 ' + f + 'px ' + col.font; g.lineWidth = 4; g.strokeStyle = col.bg; g.strokeText(q.text, q.x, y); g.fillStyle = q.small ? col.muted : col.text; g.fillText(q.text, q.x, y);
        if (q.sub) { g.font = '700 ' + Math.max(12, Math.round(f * 0.45)) + 'px ' + col.font; g.strokeText(q.sub, q.x, y + f * 0.75); g.fillStyle = col.accent; g.fillText(q.sub, q.x, y + f * 0.75); }
        g.globalAlpha = 1;
      });
      // the place of the keyboard
      if (aim && sel != null && !hold) { const p = PIECES[G.hand[sel]]; g.strokeStyle = col.text; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(ox + aim.x * s + 1, oy + aim.y * s + 1, p.w * s - 2, p.h * s - 2); g.setLineDash([]); if (!ghost) p.cells.forEach(([cx, cy]) => { g.fillStyle = K.alpha(col.error, 0.25); g.fillRect(ox + (aim.x + cx) * s + 3, oy + (aim.y + cy) * s + 3, s - 6, s - 6); }); }
      if (G.over && !fx.length) { g.fillStyle = K.alpha(col.bg, 0.45); K.rr(g, ox - 5, oy - 5, n * s + 10, n * s + 10, 10); g.fill(); }
      return moving || !!hold;
    }
    F.onTheme(() => draw());

    F.peek = () => ({ at, G: G && JSON.parse(JSON.stringify(G)), sel, ghost, hold: !!hold, n: Z && Z.n, s: Z && Z.s, fits: G ? G.hand.map(id => id >= 0 && fitsAny(G.b, Z.n, PIECES[id])) : [],
      cell: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + Z.ox + (x + 0.5) * Z.s, r.top + Z.oy + (y + 0.5) * Z.s]; },
      slot: i => { const r = C.el.getBoundingClientRect(), p = PIECES[G.hand[i]] || PIECES[0], b = slotBox(i, p); return [r.left + b.x + p.w * tsOf(p) / 2, r.top + b.y + p.h * tsOf(p) / 2]; },
      // where to let go of piece i so that it lands at x, y (touch lifts it above the finger)
      grip: (i, x, y, touch) => { const r = C.el.getBoundingClientRect(), p = PIECES[G.hand[i]]; return [r.left + Z.ox + x * Z.s + p.w * Z.s / 2, r.top + Z.oy + y * Z.s + p.h * Z.s + (touch ? Math.max(48, Z.s * 0.9) : Z.s * 0.35)]; } });   // for tests

    switchTo(MODES[P.at] || P.at === 'daily' ? P.at : 'lines', true);
    if (G && G.mv === 0 && D.state.g <= 1) F.coach('Drag a piece onto the board');
  }

  Cade.registerWidget({
    name: 'Block Fit',
    description: 'Drag blocks onto the board and clear full lines — an 8×8, a 9×9 with boxes, and a daily',
    icon: '🟧',
    tags: 'game,puzzle,blocks,block blast,lines,tetris,casual,score,daily',
    open
  });
})();
