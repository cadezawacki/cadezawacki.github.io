/* Queens — one queen in every row, column and color region, and no two touching, not even
 * corner to corner. Levels from 6×6 to 10×10 made from their number, and a daily. Every puzzle
 * has exactly one solution and is solved by named steps of logic, which also give the hints.
 * Rules, solver and maker need no page: node txt/widgets/queens/queens.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const EMPTY = 0, CROSS = 1, QUEEN = 2;

  // =========================================================================
  // A puzzle: { n, reg: region of each cell } and what follows from it
  // =========================================================================
  const near = (n, a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;
  // do two cells see each other: same row, column or region, or touching
  const sees = (P, a, b) => a !== b && ((a / P.n | 0) === (b / P.n | 0) || a % P.n === b % P.n || P.reg[a] === P.reg[b] || near(P.n, a, b));
  // rows, columns and regions as lists of cells: groups[0 … n-1] rows, [n … 2n-1] columns, [2n … 3n-1] regions
  function groups(P) {
    if (P.g) return P.g;
    const n = P.n, g = Array.from({ length: 3 * n }, () => []);
    for (let i = 0; i < n * n; i++) { g[(i / n) | 0].push(i); g[n + (i % n)].push(i); g[2 * n + P.reg[i]].push(i); }
    Object.defineProperty(P, 'g', { value: g, enumerable: false });
    return g;
  }
  const NAMES = ['row', 'column', 'region'];
  const kind = (P, gi) => NAMES[Math.floor(gi / P.n)];

  // How many solutions (up to cap), and the first two: row by row, with columns and regions as bits
  function count(P, cap) {
    const n = P.n, reg = P.reg, sols = [];
    let found = 0;
    const at = new Int8Array(n);
    (function go(r, cols, regs, prev) {
      if (found >= cap) return;
      if (r === n) { if (found < 2) sols.push(Array.from(at, (c, i) => i * n + c)); found++; return; }
      for (let c = 0; c < n; c++) {
        const g = reg[r * n + c];
        if (cols & (1 << c) || regs & (1 << g) || (r && Math.abs(c - prev) <= 1)) continue;
        at[r] = c; go(r + 1, cols | (1 << c), regs | (1 << g), c);
        if (found >= cap) return;
      }
    })(0, 0, 0, -9);
    return { count: found, first: sols[0] || null, sols };
  }

  // =========================================================================
  // Logic, one named step at a time. A state: cand (1: a queen may still go there), queens (placed).
  // =========================================================================
  function start(P) { return { cand: new Uint8Array(P.n * P.n).fill(1), queens: [] }; }
  function place(P, S, c) {
    S.queens.push(c);
    for (let i = 0; i < P.n * P.n; i++) if (sees(P, c, i)) S.cand[i] = 0;
    S.cand[c] = 1;
  }
  const done = (S, gr) => gr.some(c => S.queens.includes(c));
  const left = (S, gr) => gr.filter(c => S.cand[c] && !S.queens.includes(c));
  // The next step: { level, why, queen | out: [cells no queen can take], focus: [cells it follows from], say }
  // Levels: 1 only one place left; 2 a region in one line (or a line in one region);
  // 3 a queen here would leave a row, column or region without a place; 4 two or three regions in as many lines.
  function next(P, S) {
    const n = P.n, G = groups(P), open = G.map((gr, i) => i).filter(i => !done(S, G[i]));
    for (const gi of open) {                                     // 1
      const l = left(S, G[gi]);
      if (!l.length) return { level: 0, why: 'stuck', focus: G[gi], say: 'This ' + kind(P, gi) + ' has no place left' };
      if (l.length === 1) return { level: 1, why: 'single', queen: l[0], focus: G[gi], say: 'Only one place is left in this ' + kind(P, gi) };
    }
    for (const gi of open) {                                     // 2
      const l = left(S, G[gi]), isReg = gi >= 2 * n;
      const lines = isReg ? [[(c => (c / n) | 0), 0], [(c => c % n), n]] : [[(c => P.reg[c]), 2 * n]];
      for (const [key, base] of lines) {
        const k = key(l[0]);
        if (!l.every(c => key(c) === k)) continue;
        const other = G[base + k], out = left(S, other).filter(c => !G[gi].includes(c));
        if (out.length) return { level: 2, why: 'line', out, focus: l, say: isReg ? 'This region lies in one ' + (base ? 'column' : 'row') + ', so the rest of it is out' : 'This ' + kind(P, gi) + ' has places in one region only, so the rest of that region is out' };
      }
    }
    for (let x = 0; x < n * n; x++) {                            // 3
      if (!S.cand[x] || S.queens.includes(x)) continue;
      for (const gi of open) {
        if (G[gi].includes(x)) continue;
        const l = left(S, G[gi]);
        if (l.length && l.every(c => sees(P, x, c))) return { level: 3, why: 'touch', out: [x], focus: l, say: 'Every place left in this ' + kind(P, gi) + ' sees this cell' };
      }
    }
    const regs = open.filter(gi => gi >= 2 * n), lines = open.filter(gi => gi < 2 * n);
    for (let k = 2; k <= 3; k++) {                               // 4
      for (const set of combos(regs, k)) {
        const cells = [].concat(...set.map(gi => left(S, G[gi])));
        for (const [key, base] of [[c => (c / n) | 0, 0], [c => c % n, n]]) {
          const ls = new Set(cells.map(key));
          if (ls.size !== k) continue;
          const out = [].concat(...[...ls].map(v => left(S, G[base + v]))).filter(c => !set.some(gi => P.reg[c] === gi - 2 * n));
          if (out.length) return { level: 4, why: 'regions', out, focus: cells, say: (k === 2 ? 'These two regions fill two ' : 'These three regions fill three ') + (base ? 'columns' : 'rows') + ', so nothing else goes there' };
        }
      }
      for (const set of combos(lines, k)) {
        if (!set.every(gi => (gi < n) === (set[0] < n))) continue;
        const cells = [].concat(...set.map(gi => left(S, G[gi]))), rs = new Set(cells.map(c => P.reg[c]));
        if (rs.size !== k) continue;
        const out = [].concat(...[...rs].map(v => left(S, G[2 * n + v]))).filter(c => !cells.includes(c));
        if (out.length) return { level: 4, why: 'lines', out, focus: cells, say: (k === 2 ? 'These two ' : 'These three ') + (set[0] < n ? 'rows' : 'columns') + ' only have places in ' + (k === 2 ? 'two' : 'three') + ' regions, so the rest of those regions is out' };
      }
    }
    return null;
  }
  function combos(list, k) {
    const out = [];
    (function go(i, pick) { if (pick.length === k) { out.push(pick.slice()); return; } for (let j = i; j < list.length; j++) { pick.push(list[j]); go(j + 1, pick); pick.pop(); } })(0, []);
    return out;
  }
  function apply(P, S, st) { if (st.queen != null) place(P, S, st.queen); else st.out.forEach(c => { S.cand[c] = 0; }); }
  // All the way, with logic only. → { solved, level: the hardest step needed, steps, queens }
  function reason(P, S) {
    S = S || start(P);
    let level = 0, steps = 0;
    for (;;) {
      if (S.queens.length === P.n) return { solved: true, level, steps, queens: S.queens.slice().sort((a, b) => a - b) };
      const st = next(P, S);
      if (!st || !st.level) return { solved: false, level, steps, queens: S.queens.slice() };
      apply(P, S, st); level = Math.max(level, st.level); steps++;
    }
  }

  // =========================================================================
  // Making a puzzle: queens first, regions grown around them, then cells moved between regions
  // until only one solution is left. A generator: it gives way often.
  // =========================================================================
  function queensFor(n, r) {
    const at = [];
    (function go(row) {
      if (row === n) return true;
      for (const c of r.shuffle(Array.from({ length: n }, (x, i) => i))) {
        if (at.includes(c) || (row && Math.abs(c - at[row - 1]) <= 1)) continue;
        at.push(c); if (go(row + 1)) return true; at.pop();
      }
      return false;
    })(0);
    return at.map((c, row) => row * n + c);
  }
  const STEPS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const around = (n, c) => STEPS4.map(([dx, dy]) => [c % n + dx, ((c / n) | 0) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n).map(([x, y]) => y * n + x);
  function grow(n, seeds, r) {
    const reg = new Int8Array(n * n).fill(-1), want = seeds.map(() => 0.35 + r() * 1.6);
    seeds.forEach((c, i) => { reg[c] = i; });
    let left = n * n - seeds.length;
    while (left) {
      // a region by its appetite, a cell beside it that has most of that region around it
      const opts = [];
      for (let c = 0; c < n * n; c++) {
        if (reg[c] >= 0) continue;
        const by = {}; around(n, c).forEach(d => { if (reg[d] >= 0) by[reg[d]] = (by[reg[d]] || 0) + 1; });
        Object.keys(by).forEach(g => opts.push([c, +g, want[g] * (by[g] * by[g])]));
      }
      let sum = opts.reduce((s, o) => s + o[2], 0), pick = r() * sum, o = opts[0];
      for (const x of opts) { pick -= x[2]; if (pick <= 0) { o = x; break; } }
      reg[o[0]] = o[1]; left--;
    }
    return reg;
  }
  function joined(n, reg, g, without) {                       // is region g one piece without that cell
    const cells = []; for (let c = 0; c < n * n; c++) if (reg[c] === g && c !== without) cells.push(c);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), todo = [cells[0]];
    while (todo.length) around(n, todo.pop()).forEach(d => { if (d !== without && reg[d] === g && !seen.has(d)) { seen.add(d); todo.push(d); } });
    return seen.size === cells.length;
  }
  // { n, seed, hard: [lowest, highest] level of logic wanted } → { n, reg, sol, level }
  function* maker(n, seed, hard) {
    const [lo, hi] = hard || [1, 4];
    let best = null;
    for (let t = 0; t < 600; t++) {
      const r = K.rng(seed + ':' + t), sol = queensFor(n, r), reg = grow(n, sol, r), P = { n, reg };
      yield;
      const mine = new Set(sol);
      let res = count(P, 30), c = res.count;
      for (let it = 0; c > 1 && it < 120; it++) {
        // another solution is broken: one of its queens' cells goes to a region beside it (which then
        // holds two of its queens), as long as that leaves no more solutions than before
        const alt = res.sols.find(q => q.some(x => !mine.has(x))), tries = r.shuffle(alt.filter(x => !mine.has(x)));
        let moved = false;
        for (const x of tries) {
          const from = reg[x], to = r.shuffle(around(n, x).map(d => reg[d]).filter(g => g !== from));
          if (!to.length || !joined(n, reg, from, x)) continue;
          reg[x] = to[0];
          const r2 = count(P, 30);
          if (r2.count <= c) { res = r2; c = r2.count; moved = true; break; }
          reg[x] = from;
        }
        if (!moved) {                                            // stuck: any cell on an edge moves
          const x = r.int(n * n), from = reg[x], to = around(n, x).map(d => reg[d]).filter(g => g !== from);
          if (!mine.has(x) && to.length && joined(n, reg, from, x)) { reg[x] = r.pick(to); res = count(P, 30); c = res.count; }
        }
        if (it % 4 === 3) yield;
      }
      if (c !== 1) continue;
      const L = reason({ n, reg });
      yield;
      if (!L.solved || L.level > hi) continue;
      const out = { n, reg: Array.from(reg), sol: sol.slice().sort((a, b) => a - b), level: L.level, tries: t + 1 };
      if (L.level >= lo) return out;
      if (!best || L.level > best.level) best = out;
      if (t > 40 && best) return best;
    }
    if (best) return best;
    throw new Error('no puzzle for ' + seed);
  }
  function make(n, seed, hard) { const it = maker(n, seed, hard); for (;;) { const s = it.next(); if (s.done) return s.value; } }
  // Level number → size and strength of logic; the same number is the same puzzle everywhere
  const sizeOf = no => (no <= 5 ? 6 : no <= 15 ? 7 : no <= 35 ? 8 : no <= 60 ? 9 : 10);
  const hardOf = no => (no <= 3 ? [1, 2] : no <= 10 ? [2, 3] : no % 4 === 0 ? [4, 4] : [3, 4]);
  const levelSeed = no => 'queens:' + no;
  const dailySize = day => ([0, 6].includes(new Date(day + 'T12:00').getDay()) ? 9 : 8);
  const dailySeed = day => 'queens:day:' + day;

  // =========================================================================
  // The player's board: 0 empty, 1 ×, 2 queen. Queens that break a rule, as pairs.
  // =========================================================================
  function clashes(P, cells) {
    const q = []; cells.forEach((v, i) => { if (v === QUEEN) q.push(i); });
    const bad = new Set(), pairs = [];
    for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) if (sees(P, q[a], q[b])) { bad.add(q[a]); bad.add(q[b]); pairs.push([q[a], q[b]]); }
    return { bad, pairs };
  }
  const solved = (P, cells) => { let k = 0; cells.forEach(v => { if (v === QUEEN) k++; }); return k === P.n && !clashes(P, cells).pairs.length; };
  // cells a queen of the player rules out (for the automatic ×)
  function seen(P, cells) {
    const out = new Uint8Array(P.n * P.n);
    cells.forEach((v, q) => { if (v === QUEEN) for (let i = 0; i < out.length; i++) if (sees(P, q, i)) out[i] = 1; });
    return out;
  }
  // A hint from what the player has: mistakes first, then the next step of logic from what is right.
  function hint(P, sol, cells) {
    const S = start(P), isQ = new Set(sol), c = clashes(P, cells);
    if (c.pairs.length) { const [a, b] = c.pairs[0]; return { why: 'clash', focus: [a, b], say: near(P.n, a, b) ? 'These two queens touch' : 'These two queens share a ' + (((a / P.n) | 0) === ((b / P.n) | 0) ? 'row' : a % P.n === b % P.n ? 'column' : 'region') }; }
    const wrongQ = cells.findIndex((v, i) => v === QUEEN && !isQ.has(i));
    if (wrongQ >= 0) return { why: 'wrong', focus: [wrongQ], say: 'This queen is not in the solution' };
    const wrongX = cells.findIndex((v, i) => v === CROSS && isQ.has(i));
    if (wrongX >= 0) return { why: 'wrong', focus: [wrongX], say: 'A queen belongs under this ×' };
    cells.forEach((v, i) => { if (v === QUEEN) place(P, S, i); });
    cells.forEach((v, i) => { if (v === CROSS) S.cand[i] = 0; });
    const st = next(P, S);
    if (!st || !st.level) return null;
    // what the step tells, but the player already knew: say it as a placement or what is still open
    if (st.out) { const fresh = st.out.filter(i => cells[i] === EMPTY); st.out = fresh; }
    return st;
  }

  // =========================================================================
  // What is kept: the level reached, best times { level: ms }, dailies { day: ms }
  // =========================================================================
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const ms = v => (v > 0 && v < 864e5 * 30 ? Math.round(v) : 0);
  function clean(raw) {
    const o = { at: Math.max(1, Math.min(1e6, Math.floor(raw.at) || 1)), b: {}, d: {} };
    Object.keys(obj(raw.b)).forEach(k => { if (/^\d{1,7}$/.test(k) && ms(raw.b[k])) o.b[k] = ms(raw.b[k]); });
    Object.keys(obj(raw.d)).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && ms(raw.d[k])) o.d[k] = ms(raw.d[k]); });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), b: Object.assign({}, a.b), d: Object.assign({}, a.d) };
    Object.keys(b.b).forEach(k => { o.b[k] = Math.min(o.b[k] || 1e15, b.b[k]); });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.min(o.d[k] || 1e15, b.d[k]); });
    return o;
  }

  const Game = { EMPTY, CROSS, QUEEN, sees, groups, count, start, place, next, apply, reason, queensFor, grow, maker, make, sizeOf, hardOf, levelSeed, dailySize, dailySeed, clashes, solved, seen, hint, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('queens.css');
  const ID = 'queens';
  const made = new Map();                                    // puzzles made in this visit, by seed
  // region colors: K.hues coral, blue, amber, green, purple, pink, sky, lime, orange, teal; how far toward the paper
  const PAL = [1, 3, 2, 4, 5, 6, 8, 9, 7, 0], SOFT = [0.52, 0.55, 0.5, 0.58, 0.55, 0.6, 0.66, 0.5, 0.42, 0.62];

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '👑 Queens', game: true, sound: true, size: [440, 680],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Level</span><b class="ck-v" data-v="what"></b></div>
          <div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v" data-v="time">0:00</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="best">Best</span><b class="ck-v" data-v="best"></b></div>
        </div>
        <p class="qu-why" aria-hidden="true"></p>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="redo">${K.icon('redo')}Redo</button>
          <button class="ck-tool" data-act="clear">${K.icon('trash')}Clear</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }, { id: 'daily', icon: 'calendar', title: 'Daily puzzle', run: () => begin('d:' + today) }],
      more: () => [
        G && G.k[0] === 'd' ? { label: 'Back to level ' + D.state.at, icon: 'left', run: () => begin('l:' + D.state.at) } : null,
        { label: 'Put × automatically', icon: 'x', on: !!P.auto, run: () => { P.set('auto', P.auto ? 0 : 1); draw(); } }],
      help: `<p>Put one queen in every row, every column and every color region.</p>
        <p>Two queens may never touch, not even at a corner.</p>
        <p>Tap a cell once for an ×, twice for a queen, a third time to empty it. Drag to put ×es on many cells, or to take them away.</p>
        <p><b>Hint</b> says what follows and shows the cells it follows from.</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move &nbsp; <kbd>Space</kbd> × / queen &nbsp; <kbd>Q</kbd> queen &nbsp; <kbd>Z</kbd> undo</p>`,
      layout, save, pause: () => tick(false), resume: () => tick(true),
      back: () => { if (!cur) return false; cur = null; draw(); return true; },   // Escape: first the keyboard's place goes
      keys(k) {
        if (!G) return false;
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], n = G.P.n;
        if (mv) { if (!cur) cur = { x: 0, y: 0 }; else { cur.x = K.clamp(cur.x + mv[0], 0, n - 1); cur.y = K.clamp(cur.y + mv[1], 0, n - 1); } draw(); return true; }
        if (G.over && (k === ' ' || k === 'Enter')) { result(); return true; }
        const at = cur ? cur.y * n + cur.x : -1;
        if (k === ' ' || k === 'Enter') { if (!cur) { cur = { x: 0, y: 0 }; draw(); } else set([at], cycle(at)); return true; }
        if (k === 'x' && at >= 0) { set([at], G.c[at] === CROSS ? EMPTY : CROSS); return true; }
        if (k === 'q' && at >= 0) { set([at], G.c[at] === QUEEN ? EMPTY : QUEEN); return true; }
        if ((k === 'Backspace' || k === 'Delete') && at >= 0) { set([at], EMPTY); return true; }
        const act = { z: 'undo', undo: 'undo', y: 'redo', redo: 'redo', h: 'hint' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { auto: 1, game: '', saved: {} });
    if (!P.saved || typeof P.saved !== 'object' || Array.isArray(P.saved)) P.set('saved', {});
    const C = F.canvas(F.q('canvas'));
    let G = null;            // { k, P, sol, c: cells, t, u, r, over }
    let job = null, cur = null, Z = null, t0 = 0, running = false, tip = null, glow = 0, press = null, beating = false;

    // ---- a game
    function specOf(k) {
      const m = /^(l|d):(.+)$/.exec(k || '');
      if (!m) return null;
      if (m[1] === 'd') return /^\d{4}-\d\d-\d\d$/.test(m[2]) ? { n: dailySize(m[2]), seed: dailySeed(m[2]), hard: [3, 4] } : null;
      const no = parseInt(m[2], 10);
      return no > 0 && no <= D.state.at ? { n: sizeOf(no), seed: levelSeed(no), hard: hardOf(no) } : null;
    }
    function begin(k, was) {
      if (!specOf(k)) k = 'l:' + D.state.at;
      const q = specOf(k);
      if (was === undefined) was = P.saved[k];
      if (job) job.off = true;
      tick(false); F.unsheet(); tip = null; press = null;
      if (made.has(q.seed)) return ready(k, made.get(q.seed), was);
      G = null; Z = null; layout();
      job = slices(maker(q.n, q.seed, q.hard), p => { made.set(q.seed, p); ready(k, p, was); });
    }
    // a generator, a few milliseconds at a time, so that the page never waits
    function slices(it, done) {
      const me = { off: false };
      const step = () => { if (me.off || !F.open) return; const end = performance.now() + 8; let s; do { s = it.next(); } while (!s.done && performance.now() < end); if (s.done) { if (!me.off) done(s.value); } else F.later(step, 0); };
      F.later(step, 0);
      return me;
    }
    const okCells = (s, n) => typeof s === 'string' && s.length === n * n && /^[012]*$/.test(s);
    function ready(k, p, was) {
      const n = p.n, ok = !!was && okCells(was.c, n);
      G = { k, P: { n, reg: p.reg }, sol: p.sol, c: ok ? Array.from(was.c, Number) : Array(n * n).fill(EMPTY), t: ok ? Math.max(0, +was.t || 0) : 0,
        u: ok && Array.isArray(was.u) ? was.u.filter(s => okCells(s, n)).slice(-200) : [], r: ok && Array.isArray(was.r) ? was.r.filter(s => okCells(s, n)).slice(-200) : [], over: false };
      if (cur) { cur.x = Math.min(cur.x, n - 1); cur.y = Math.min(cur.y, n - 1); }
      G.over = solved(G.P, G.c); glow = G.over ? 1 : 0;
      layout(); hud(); save();
      if (!G.over) { tick(true); if (k === 'l:1') F.coach('One queen in each row, column and color'); }
    }
    // each puzzle keeps its board (the last few played), so that the daily and a level can be switched
    function save() {
      if (!G) return;
      const all = {}, keep = Object.keys(P.saved).filter(k => k !== G.k).slice(-5);
      keep.forEach(k => { all[k] = P.saved[k]; });
      all[G.k] = { c: G.c.join(''), t: Math.round(elapsed()), u: G.u, r: G.r };
      P.set('saved', all); P.set('game', G.k);
    }
    const elapsed = () => (G ? G.t + (running ? performance.now() - t0 : 0) : 0);
    function tick(on) {
      on = !!(on && G && !G.over && F.open && !F.paused);
      if (on === running) return;
      if (running) G.t += performance.now() - t0;
      running = on; t0 = performance.now();
    }
    F.every(() => { if (running) F.q('[data-v="time"]').textContent = K.clock(elapsed()); }, 1000);
    const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    // ---- what the player does
    const auto = () => (P.auto ? seen(G.P, G.c) : null);
    // a tap: empty → × → queen → empty (an automatic × counts as an ×)
    function cycle(i) { const a = auto(), v = G.c[i] === EMPTY && a && a[i] ? CROSS : G.c[i]; return v === EMPTY ? CROSS : v === CROSS ? QUEEN : EMPTY; }
    function set(cells, v) {
      if (!G || G.over) return;
      const was = G.c.join('');
      cells.forEach(i => { G.c[i] = v; });
      commit(was);
    }
    function commit(was) {
      if (G.c.join('') === was) { draw(); return; }
      const before = clashes(G.P, Array.from(was, Number)).pairs.length, queens = G.c.filter(v => v === QUEEN).length;
      G.u.push(was); if (G.u.length > 200) G.u.shift(); G.r = [];
      tip = null; F.coach.done();
      const bad = clashes(G.P, G.c).pairs.length;
      if (bad > before) { F.play('bad'); F.buzz(12); F.say('Two queens clash'); } else if (queens > Array.from(was).filter(v => v === '2').length) { F.play('put'); F.buzz(6); F.say(K.plural(queens, 'queen') + ' of ' + G.P.n); } else F.play('tap');
      after();
    }
    function after() { if (solved(G.P, G.c)) { won(); return; } hud(); draw(); save(); }
    const acts = {
      undo() { if (!G || G.over || !G.u.length) return; G.r.push(G.c.join('')); G.c = Array.from(G.u.pop(), Number); tip = null; F.play('slide'); after(); },
      redo() { if (!G || G.over || !G.r.length) return; G.u.push(G.c.join('')); G.c = Array.from(G.r.pop(), Number); tip = null; F.play('slide'); after(); },
      clear() {
        if (!G || G.over || G.c.every(v => !v)) return;
        const was = G.c.join(''); G.u.push(was); G.r = []; G.c.fill(EMPTY); tip = null; F.play('slide'); after();
        F.snack('Board cleared', 'Undo', acts.undo, 4000);
      },
      hint() {
        if (!G || G.over) return;
        const h = hint(G.P, G.sol, G.c);
        if (!h) return;
        F.coach.done();
        tip = { focus: new Set(h.focus || []), out: new Set(h.out || []), queen: h.queen, t: performance.now(), say: h.say };
        // the reason stands above the board where there is room, else beside it, else over the half of the board that it isn't about
        if (Z && Z.oy >= 48 || F.q('.qu-why').offsetHeight) F.say(h.say);
        else { const st = F.q('.ck-stage'), on = [...tip.focus, ...tip.out], y = on.reduce((a, i) => a + ((i / G.P.n) | 0) + 0.5, 0) / (on.length || 1) / G.P.n; F.flash(h.say, 2600, (st.offsetTop + Z.oy + G.P.n * Z.s * (y > 0.5 ? 0.14 : 0.86)) / st.parentNode.clientHeight); }
        F.play('tap');
        if (h.queen != null || (h.out && h.out.length)) {           // what follows is put on the board, as one step to undo
          const was = G.c.join('');
          if (h.queen != null) G.c[h.queen] = QUEEN; else h.out.forEach(i => { if (G.c[i] === EMPTY) G.c[i] = CROSS; });
          G.u.push(was); G.r = [];
          if (solved(G.P, G.c)) { won(); return; }
          hud(); save();
        }
        draw();                                                    // it stays until the next move
      }
    };
    F.acts(acts);

    // ---- fingers: a tap cycles a cell; a drag puts ×es on the empty cells it passes, or takes them away
    const cellAt = (x, y) => { if (!Z) return -1; const cx = Math.floor((x - Z.ox) / Z.s), cy = Math.floor((y - Z.oy) / Z.s); return cx < 0 || cy < 0 || cx >= G.P.n || cy >= G.P.n ? -1 : cy * G.P.n + cx; };
    F.off(K.drag(C.el, {
      down(p) {
        if (!G) return false;
        if (G.over) { result(); return false; }
        const i = cellAt(p.x, p.y); if (i < 0) return false;
        cur = null;
        const a = auto(), shown = G.c[i] === EMPTY && a && a[i] ? CROSS : G.c[i];
        press = { i, was: G.c.join(''), add: shown === EMPTY, q: shown === QUEEN, last: [p.x, p.y], hit: new Set([i]) };
        draw(); return true;
      },
      move(p) {
        if (!press || !p.moved || press.q) return;
        // every cell on the way, so that a quick stroke misses none
        const [x0, y0] = press.last, steps = Math.ceil(Math.hypot(p.x - x0, p.y - y0) / (Z.s / 3)) || 1;
        for (let k = 0; k <= steps; k++) { const i = cellAt(x0 + (p.x - x0) * k / steps, y0 + (p.y - y0) * k / steps); if (i >= 0) press.hit.add(i); }
        press.last = [p.x, p.y];
        const base = Array.from(press.was, Number);
        G.c = base.slice();
        press.hit.forEach(i => { if (press.add ? base[i] === EMPTY : base[i] === CROSS) G.c[i] = press.add ? CROSS : EMPTY; });
        draw();
      },
      up(p) {
        if (!press) return;
        const pr = press; press = null;
        if (!p.moved) { G.c = Array.from(pr.was, Number); G.c[pr.i] = cycle(pr.i); }
        commit(pr.was);
      },
      cancel() { if (press) { G.c = Array.from(press.was, Number); press = null; draw(); } }
    }));

    // ---- solved
    function won() {
      G.over = true; tick(false);
      const t = Math.round(G.t), k = G.k;
      let best = 0;
      if (k[0] === 'l') { const no = +k.slice(2); best = D.state.b[no]; if (!best || t < best) D.state.b[no] = t; if (no >= D.state.at) D.state.at = no + 1; }
      else { const d = k.slice(2); best = D.state.d[d]; if (!best || t < best) D.state.d[d] = t; K.daily(ID, K.clock(D.state.d[d]), { day: d }); }
      G.better = !!best && t < best;
      D.save(); save(); hud();
      F.play('win'); F.buzz(20); F.say('Solved');
      F.tween(700, x => { glow = x; draw(); }, () => F.later(() => { if (G && G.over && G.k === k) result(true); }, 300));
    }
    function result(party) {
      if (!G || !G.over || F.busy) return;
      const k = G.k, rows = [['Time', K.clock(G.t), G.better]];
      if (k[0] === 'l') rows.push(['Best', K.clock(D.state.b[k.slice(2)])]);
      else rows.push(['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]);
      const go = k[0] === 'l' ? { label: 'Next', icon: 'next', go: true, run: () => begin('l:' + (+k.slice(2) + 1)) } : { label: 'Levels', go: true, run: () => begin('l:' + D.state.at) };
      const other = k[0] === 'l' ? { label: 'Levels', icon: 'grid', run: () => { levels(); return false; } } : { label: 'Share', icon: 'share', run: () => { K.share({ text: 'Queens ' + k.slice(2) + ': ' + K.clock(G.t) }); return false; } };
      F.result({ title: k[0] === 'l' ? 'Level ' + k.slice(2) + ' solved' : 'Daily solved', rows, party: party && !K.still(), buttons: [other, go] });
    }

    // ---- levels
    function levels() {
      F.unsheet();
      const at = D.state.at, end = Math.max(30, Math.ceil((at + 10) / 5) * 5), now = G && G.k[0] === 'l' ? +G.k.slice(2) : 0;
      const s = F.sheet({ title: 'Levels', html: '<div class="ck-cells">' + Array.from({ length: end }, (x, i) => i + 1).map(n => {
        const b = D.state.b[n], locked = n > at, size = sizeOf(n);
        return `<button class="ck-cell${b ? ' done' : ''}" data-n="${n}"${n === now ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${n}, ${size}×${size}${b ? ', best ' + K.clock(b) : ''}">${n}<small>${locked ? K.icon('lock') : b ? K.clock(b) : size + '×' + size}</small></button>`;
      }).join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { s.close(); begin('l:' + b.dataset.n); } });
      const here = s.q('[aria-current]') || s.q('[data-n="' + at + '"]');
      if (here) here.scrollIntoView({ block: 'center' });
    }

    function hud() {
      if (!G) { F.q('[data-v="what"]').textContent = '…'; return; }
      const k = G.k, lvl = k[0] === 'l', n = G.P.n;
      F.q('[data-k="what"]').textContent = lvl ? 'Level ' + k.slice(2) : 'Daily';
      F.q('[data-v="what"]').textContent = lvl ? n + '×' + n : day(k.slice(2));
      F.q('[data-v="time"]').textContent = K.clock(elapsed());
      const best = lvl ? D.state.b[k.slice(2)] : D.state.d[k.slice(2)];
      F.q('[data-k="best"]').textContent = lvl ? 'Best' : 'Streak';
      F.q('[data-v="best"]').textContent = lvl ? (best ? K.clock(best) : '–') : K.plural(K.streak(D.state.d, today).cur, 'day');
      F.q('[data-act="undo"]').disabled = !G.u.length || G.over;
      F.q('[data-act="redo"]').disabled = !G.r.length || G.over;
      F.q('[data-act="clear"]').disabled = G.over || G.c.every(v => !v);
      F.q('[data-act="hint"]').disabled = G.over;
      F.head.daily.setAttribute('aria-pressed', k[0] === 'd');
      const q = G.c.filter(v => v === QUEEN).length;
      C.el.setAttribute('aria-label', n + ' by ' + n + ' board, ' + K.plural(q, 'queen') + ' placed of ' + n);
    }

    // ---- the board: as large as there is room, a little low (nearer the thumb)
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      if (!G) { Z = null; draw(); return; }
      const n = G.P.n, s = Math.floor(Math.min((w - 12) / n, (h - 8) / n, 66));
      Z = { s, ox: Math.round((w - n * s) / 2), oy: Math.round((h - n * s) * 0.6) };
      draw();
    }
    function crown(g, x, y, s, c) {                             // a queen: a crown with three points
      const w = s * 0.56, h = s * 0.42, l = x - w / 2, b = y + h * 0.5, t = y - h * 0.5;
      g.fillStyle = c; g.beginPath();
      g.moveTo(l, b); g.lineTo(l - w * 0.04, t + h * 0.12); g.lineTo(l + w * 0.27, t + h * 0.55); g.lineTo(x, t - h * 0.08); g.lineTo(l + w * 0.73, t + h * 0.55); g.lineTo(l + w * 1.04, t + h * 0.12); g.lineTo(l + w, b); g.closePath(); g.fill();
      g.fillRect(l, b + h * 0.12, w, h * 0.2);
      [[l - w * 0.04, t + h * 0.08], [x, t - h * 0.14], [l + w * 1.04, t + h * 0.08]].forEach(([a, bb]) => { g.beginPath(); g.arc(a, bb, s * 0.05, 0, 7); g.fill(); });
    }
    function draw() {
      const g = C.clear(), col = K.colors();
      if (!G || !Z) { g.fillStyle = col.muted; g.font = '600 14px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Making a puzzle…', C.w / 2, C.h / 2); return; }
      const { s, ox, oy } = Z, n = G.P.n, reg = G.P.reg, a = auto(), bad = clashes(G.P, G.c).bad, now = performance.now();
      const why = F.q('.qu-why'), say = tip && oy < 48 ? tip.say : '';
      if (why.textContent !== say) why.textContent = say;
      // pastel regions in both themes, of different lightness too; queens and ×es in dark ink on them
      const fill = gi => K.mix(K.hues[PAL[gi % 10]], col.dark ? col.text : col.surface, col.dark ? SOFT[gi % 10] - 0.12 : SOFT[gi % 10]);
      const ink = col.dark ? col.bg : col.text;
      for (let i = 0; i < n * n; i++) {
        const x = ox + (i % n) * s, y = oy + ((i / n) | 0) * s;
        g.fillStyle = fill(reg[i]); g.fillRect(x, y, s, s);
        if (bad.has(i)) {                                         // a clash: red stripes, not only a red queen
          g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.strokeStyle = K.alpha(col.error, 0.35); g.lineWidth = 2;
          for (let k = -s; k < s; k += 7) { g.beginPath(); g.moveTo(x + k, y + s); g.lineTo(x + k + s, y); g.stroke(); }
          g.restore();
        }
      }
      // thin lines inside a region, thick ones between regions
      g.strokeStyle = K.alpha(ink, 0.13); g.lineWidth = 1; g.beginPath();
      for (let k = 1; k < n; k++) { g.moveTo(ox + k * s + 0.5, oy); g.lineTo(ox + k * s + 0.5, oy + n * s); g.moveTo(ox, oy + k * s + 0.5); g.lineTo(ox + n * s, oy + k * s + 0.5); }
      g.stroke();
      g.strokeStyle = ink; g.lineWidth = Math.max(2.5, s * 0.07); g.lineCap = 'round'; g.beginPath();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x;
        if (x < n - 1 && reg[i] !== reg[i + 1]) { g.moveTo(ox + (x + 1) * s, oy + y * s); g.lineTo(ox + (x + 1) * s, oy + (y + 1) * s); }
        if (y < n - 1 && reg[i] !== reg[i + n]) { g.moveTo(ox + x * s, oy + (y + 1) * s); g.lineTo(ox + (x + 1) * s, oy + (y + 1) * s); }
      }
      g.stroke();
      g.lineWidth = Math.max(2.5, s * 0.07); K.rr(g, ox, oy, n * s, n * s, 4); g.stroke();
      // the hint: the cells it follows from, and what follows
      if (tip) {
        const beat = K.still() ? 1 : 0.6 + 0.4 * Math.sin((now - tip.t) / 150);
        g.lineWidth = 2.5; g.strokeStyle = col.accent; g.setLineDash([4, 3]);
        tip.focus.forEach(i => g.strokeRect(ox + (i % n) * s + 3, oy + ((i / n) | 0) * s + 3, s - 6, s - 6));
        g.setLineDash([]);
        if (Z.oy >= 48) {                                        // the reason, above the board
          let f = 16; g.font = '600 ' + f + 'px ' + col.font;
          while (f > 12 && g.measureText(tip.say).width > n * s) { f--; g.font = '600 ' + f + 'px ' + col.font; }
          const words = tip.say.split(' '), lines = [''];
          words.forEach(w => { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > n * s && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
          g.fillStyle = col.text; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          lines.forEach((l, k) => g.fillText(l, ox + n * s / 2, oy - 14 - (lines.length - 1 - k) * (f + 4)));
        }
        // what follows: a solid ring that beats
        g.lineWidth = 3.5; g.strokeStyle = K.alpha(col.accent, 0.45 + 0.55 * beat);
        const ring = i => { K.rr(g, ox + (i % n) * s + 4, oy + ((i / n) | 0) * s + 4, s - 8, s - 8, 6); g.stroke(); };
        tip.out.forEach(ring); if (tip.queen != null) ring(tip.queen);
        if (!K.still() && now - tip.t < 2600 && !beating) { beating = true; requestAnimationFrame(() => { beating = false; if (tip && F.open) draw(); }); }   // one beat at a time, however often it is drawn
      }
      // ×es and queens
      for (let i = 0; i < n * n; i++) {
        const cx = ox + (i % n + 0.5) * s, cy = oy + (((i / n) | 0) + 0.5) * s, v = G.c[i];
        if (v === QUEEN) {
          const k = glow ? K.clamp(glow * 2 - ((i / n) | 0) / n, 0, 1) : 0, lift = Math.sin(k * Math.PI) * s * 0.08;
          crown(g, cx, cy - lift, s, bad.has(i) ? col.error : k > 0 ? K.mix(ink, col.accent, k) : ink);
          if (bad.has(i)) {                                       // and a sign
            const r = s * 0.15, bx = ox + (i % n + 1) * s - r - 3, by = oy + ((i / n) | 0) * s + r + 3;
            g.fillStyle = col.error; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
            g.fillStyle = '#fff'; g.font = '800 ' + Math.round(r * 1.6) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', bx, by + 0.5);
          }
        } else if (v === CROSS || (a && a[i])) {
          const r = s * 0.13; g.strokeStyle = K.alpha(ink, v === CROSS ? 0.7 : 0.3); g.lineWidth = Math.max(1.5, s * 0.05); g.lineCap = 'round';
          g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke();
        }
      }
      if (press && !press.q) { g.strokeStyle = K.alpha(ink, 0.5); g.lineWidth = 2; g.strokeRect(ox + (press.i % n) * s + 1.5, oy + ((press.i / n) | 0) * s + 1.5, s - 3, s - 3); }
      if (cur) { g.strokeStyle = ink; g.lineWidth = 2.5; g.setLineDash([4, 3]); g.strokeRect(ox + cur.x * s + 2, oy + cur.y * s + 2, s - 4, s - 4); g.setLineDash([]); }
    }
    F.onTheme(() => draw());

    F.peek = () => ({ k: G && G.k, c: G ? G.c.slice() : null, sol: G && G.sol, n: G && G.P.n, reg: G && G.P.reg, over: G && G.over, u: G && G.u.length, tip: tip && { focus: [...tip.focus], out: [...tip.out], queen: tip.queen, say: tip.say }, auto: G && P.auto ? Array.from(seen(G.P, G.c)) : null, t: elapsed(), s: Z && Z.s,
      at: i => { const r = C.el.getBoundingClientRect(); return [r.left + Z.ox + (i % G.P.n + 0.5) * Z.s, r.top + Z.oy + (((i / G.P.n) | 0) + 0.5) * Z.s]; } });   // for tests

    begin(P.game);
  }

  Cade.registerWidget({
    name: 'Queens',
    description: 'One queen in every row, column and color region, none touching — levels from 6×6 to 10×10 and a daily',
    icon: '👑',
    tags: 'game,puzzle,queens,star battle,logic,regions,colors,brain,daily,levels',
    open
  });
})();
