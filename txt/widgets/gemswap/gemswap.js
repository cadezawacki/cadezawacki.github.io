/* Gem Swap — swap two neighbors to line up three or more alike; what is above falls down.
 * Four in a line make a line gem, an L or T a bomb, five a prism; two specials swapped do more.
 * Levels without end (points, gems to collect, ice, crates to bring down), Relax and a 90 s Rush.
 * Rules, levels and the computer player need no page: node txt/widgets/gemswap/gemswap.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The game without its looks. A board is flat lists, row by row from the top:
  // c: color 0…5, CRATE, PRISMC or EMPTY; s: special; ice: layers left; hole: not part of the board.
  // =========================================================================
  const EMPTY = -1, CRATE = 6, PRISMC = 7, ROW = 1, COL = 2, BOMB = 3, PRISM = 4;
  const NAMES = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  const live = (G, i) => i >= 0 && i < G.c.length && !G.hole[i];
  const tint = (G, i) => (G.c[i] >= 0 && G.c[i] < 6 ? G.c[i] : -1);     // what can be matched
  const near = (G, a, b) => { const ax = a % G.w, bx = b % G.w; return (Math.abs(a - b) === G.w) || (Math.abs(a - b) === 1 && Math.abs(ax - bx) === 1); };

  // repeatable chance that can be kept: the state is one number
  function rnd(G) {
    let t = (G.r = (G.r + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Lines of three or more → [{ cells, h }]
  function runs(G) {
    const out = [], { w, h } = G;
    for (let y = 0; y < h; y++) for (let x = 0; x < w;) { const c = tint(G, y * w + x); let e = x + 1; if (c >= 0 && !G.hole[y * w + x]) while (e < w && tint(G, y * w + e) === c && !G.hole[y * w + e]) e++; if (c >= 0 && e - x >= 3) out.push({ cells: Array.from({ length: e - x }, (z, k) => y * w + x + k), h: true }); x = e; }
    for (let x = 0; x < w; x++) for (let y = 0; y < h;) { const c = tint(G, y * w + x); let e = y + 1; if (c >= 0 && !G.hole[y * w + x]) while (e < h && tint(G, e * w + x) === c && !G.hole[e * w + x]) e++; if (c >= 0 && e - y >= 3) out.push({ cells: Array.from({ length: e - y }, (z, k) => (y + k) * w + x), h: false }); y = e; }
    return out;
  }
  // Runs that share a cell are one shape; each shape may leave a special behind.
  function shapes(G, list, swapped) {
    const gs = [];
    list.forEach(r => {
      const hit = gs.filter(g => r.cells.some(i => g.set.has(i)));
      const g = { set: new Set(r.cells), runs: [r] };
      hit.forEach(o => { o.set.forEach(i => g.set.add(i)); g.runs.push(...o.runs); gs.splice(gs.indexOf(o), 1); });
      gs.push(g);
    });
    return gs.map(g => {
      const long = Math.max(...g.runs.map(r => r.cells.length)), hv = g.runs.some(r => r.h) && g.runs.some(r => !r.h);
      const kind = long >= 5 ? PRISM : hv ? BOMB : long === 4 ? 0.5 : 0;            // 0.5: a line, its way is decided below
      let at = -1;
      if (kind) {
        if (swapped) at = swapped.find(i => g.set.has(i));
        if (at == null || at < 0) {
          if (hv) { const hs = new Set(); g.runs.filter(r => r.h).forEach(r => r.cells.forEach(i => hs.add(i))); at = g.runs.filter(r => !r.h).reduce((m, r) => m >= 0 ? m : r.cells.find(i => hs.has(i)) ?? -1, -1); }
          if (at < 0) { const r = g.runs.find(x => x.cells.length === long); at = r.cells[r.cells.length >> 1]; }
        }
      }
      let s = kind;
      if (kind === 0.5) { const r = g.runs.find(x => x.cells.length === 4); s = swapped && swapped.dir ? (swapped.dir === 'h' ? ROW : COL) : (r.h ? COL : ROW); }
      const c = tint(G, g.runs[0].cells[0]);
      return { cells: [...g.set], s, at, c: s === PRISM ? PRISMC : c };
    });
  }

  // What a special takes with it
  function blast(G, i, kind) {
    const { w, h } = G, x = i % w, y = (i / w) | 0, out = [];
    const add = (cx, cy) => { if (cx >= 0 && cy >= 0 && cx < w && cy < h) out.push(cy * w + cx); };
    if (kind === ROW) for (let k = 0; k < w; k++) add(k, y);
    else if (kind === COL) for (let k = 0; k < h; k++) add(x, k);
    else if (kind === BOMB) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) add(x + dx, y + dy);
    else if (kind === PRISM) { const n = [0, 0, 0, 0, 0, 0]; G.c.forEach((c, j) => { if (c >= 0 && c < 6 && !G.hole[j]) n[c]++; }); const most = n.indexOf(Math.max(...n)); G.c.forEach((c, j) => { if (c === most) out.push(j); }); }
    return out;
  }
  // Everything that goes, with the specials it sets off. done: specials that must not go off again.
  function spread(G, seeds, done) {
    const set = new Set(), q = [], fired = [];
    const put = i => { if (live(G, i) && G.c[i] !== EMPTY && G.c[i] !== CRATE && !set.has(i)) { set.add(i); q.push(i); } };
    seeds.forEach(put);
    while (q.length) { const i = q.shift(); if (G.s[i] && !done.has(i)) { done.add(i); fired.push([i, G.s[i]]); blast(G, i, G.s[i]).forEach(put); } }
    return { set, fired };
  }
  // The lowest cell of each column catches the crates
  function floorOf(G, x) { for (let y = G.h - 1; y >= 0; y--) if (!G.hole[y * G.w + x]) return y * G.w + x; return -1; }

  // Take what goes, put down what was made, let the rest fall and fill from above → one phase
  function settle(G, set, made, fired, chain) {
    const ph = { clear: [], made, hit: [], out: [], fall: [], add: [], fired, pts: 0, chain };
    set.forEach(i => {
      const c = G.c[i];
      if (c >= 0 && c < 6) G.got[c] = (G.got[c] || 0) + 1;
      if (G.ice[i] > 0) { G.ice[i]--; ph.hit.push(i); G.got.ice = (G.got.ice || 0) + 1; }
      ph.clear.push({ i, c, s: G.s[i] });
      G.c[i] = EMPTY; G.s[i] = 0;
    });
    made.forEach(m => { G.c[m.i] = m.c; G.s[m.i] = m.s; });
    ph.pts = set.size * 10 * chain + made.reduce((p, m) => p + [0, 50, 50, 80, 150][m.s], 0);
    for (let x = 0; x < G.w; x++) { const f = floorOf(G, x); if (f >= 0 && G.c[f] === CRATE) { G.c[f] = EMPTY; ph.out.push(f); G.got.crate = (G.got.crate || 0) + 1; ph.pts += 100; } }
    G.score += ph.pts;
    drop(G, ph);
    return ph;
  }
  function drop(G, ph) {
    const { w, h } = G;
    let crates = G.c.filter(c => c === CRATE).length;
    for (let x = 0; x < w; x++) {
      const col = []; for (let y = h - 1; y >= 0; y--) if (!G.hole[y * w + x]) col.push(y * w + x);
      let put = 0;
      for (let k = 0; k < col.length; k++) { const i = col[k]; if (G.c[i] === EMPTY) continue; if (k !== put) { const t = col[put]; G.c[t] = G.c[i]; G.s[t] = G.s[i]; G.c[i] = EMPTY; G.s[i] = 0; ph.fall.push({ f: i, t }); } put++; }
      const top = col.length ? (col[col.length - 1] / w) | 0 : 0;
      for (let k = put; k < col.length; k++) {
        const t = col[k];
        let c = (rnd(G) * G.colors) | 0;
        if (G.crates > 0 && crates < 2 && rnd(G) < 0.12) { c = CRATE; G.crates--; crates++; }
        G.c[t] = c; G.s[t] = 0; ph.add.push({ t, c, y: top - 1 - (k - put) });
      }
    }
  }
  const cratesDown = G => { for (let x = 0; x < G.w; x++) { const f = floorOf(G, x); if (f >= 0 && G.c[f] === CRATE) return true; } return false; };

  // One swap → null (not allowed) | { ok: false } (glides back) | { ok: true, phases: [...], shuffle }
  function swap(G, a, b, dir) {
    if (G.over || !live(G, a) || !live(G, b) || !near(G, a, b)) return null;
    if (G.c[a] === EMPTY || G.c[b] === EMPTY) return null;
    const sa = G.s[a], sb = G.s[b];
    const sw = () => { [G.c[a], G.c[b]] = [G.c[b], G.c[a]]; [G.s[a], G.s[b]] = [G.s[b], G.s[a]]; };
    sw();
    const phases = [], done = new Set();
    let first = null;
    // two specials, or a prism with anything that is not a crate
    if ((sa === PRISM || sb === PRISM) && G.c[a] !== CRATE && G.c[b] !== CRATE) {
      const p = sa === PRISM ? b : a, o = p === a ? b : a, ok = G.s[o], oc = G.c[o];  // p: where the prism is now
      let seeds;
      if (ok === PRISM) { seeds = G.c.map((c, i) => i); done.add(o); }
      else {
        const all = []; G.c.forEach((c, i) => { if (c === oc && i !== o && i !== p) all.push(i); });
        if (ok) all.forEach((i, k) => { G.s[i] = ok === BOMB ? BOMB : k % 2 ? ROW : COL; });
        seeds = all.concat([p, o]); done.add(p); if (!ok) done.add(o);
      }
      done.add(p);
      first = spread(G, seeds, done);
      first.fired.unshift([p, PRISM]);
    } else if (sa && sb && sa !== PRISM && sb !== PRISM) {
      const x = b % G.w, y = (b / G.w) | 0, seeds = [a, b];
      const line = k => k === ROW || k === COL;
      const rows = [], cols = [];
      if (line(sa) && line(sb)) { rows.push(y); cols.push(x); }
      else if (sa === BOMB && sb === BOMB) { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (x + dx >= 0 && x + dx < G.w && y + dy >= 0 && y + dy < G.h) seeds.push((y + dy) * G.w + x + dx); }
      else { for (let d = -1; d <= 1; d++) { rows.push(y + d); cols.push(x + d); } }
      rows.forEach(r => { if (r >= 0 && r < G.h) for (let k = 0; k < G.w; k++) seeds.push(r * G.w + k); });
      cols.forEach(c => { if (c >= 0 && c < G.w) for (let k = 0; k < G.h; k++) seeds.push(k * G.w + c); });
      done.add(a); done.add(b);
      first = spread(G, seeds, done);
      first.fired.unshift([b, sa === BOMB && sb === BOMB ? BOMB : sa === BOMB || sb === BOMB ? 9 : 8]);   // 8: a cross, 9: a wide cross
    }
    let made = [];
    if (!first) {
      const list = runs(G);
      if (!list.length) { sw(); return { ok: false }; }
      const sh = shapes(G, list, Object.assign([b, a], { dir }));
      made = sh.filter(x => x.s).map(x => ({ i: x.at, c: x.c, s: x.s }));
      first = spread(G, [].concat(...sh.map(x => x.cells)), done);
    }
    G.moves++; G.combo = 0;
    phases.push(settle(G, first.set, made, first.fired, 1));
    // the chain: what fell may match again, crates that reached the floor go
    for (let chain = 2; chain < 60; chain++) {
      const list = runs(G);
      if (!list.length && !cratesDown(G)) break;
      const sh = shapes(G, list, null), mk = sh.filter(x => x.s).map(x => ({ i: x.at, c: x.c, s: x.s }));
      const sp = spread(G, [].concat(...sh.map(x => x.cells)), new Set());
      phases.push(settle(G, sp.set, mk, sp.fired, chain));
    }
    G.combo = phases.length;
    const res = { ok: true, phases, shuffle: null };
    if (!findMove(G)) res.shuffle = shuffle(G);
    check(G);
    return res;
  }

  // A swap that does something → [a, b] | null
  function makesLine(G, i) {
    const c = tint(G, i); if (c < 0) return false;
    const { w } = G, x = i % w, y = (i / w) | 0, same = (cx, cy) => cx >= 0 && cy >= 0 && cx < w && cy < G.h && !G.hole[cy * w + cx] && tint(G, cy * w + cx) === c;
    let n = 1; for (let k = x - 1; same(k, y); k--) n++; for (let k = x + 1; same(k, y); k++) n++; if (n >= 3) return true;
    n = 1; for (let k = y - 1; same(x, k); k--) n++; for (let k = y + 1; same(x, k); k++) n++; return n >= 3;
  }
  function works(G, a, b) {
    if (!live(G, a) || !live(G, b) || G.c[a] === EMPTY || G.c[b] === EMPTY) return false;
    if (G.c[a] === CRATE && G.c[b] === CRATE) return false;
    if ((G.s[a] === PRISM && G.c[b] !== CRATE) || (G.s[b] === PRISM && G.c[a] !== CRATE)) return true;
    if (G.s[a] && G.s[b]) return true;
    const t = G.c[a], u = G.s[a]; G.c[a] = G.c[b]; G.s[a] = G.s[b]; G.c[b] = t; G.s[b] = u;
    const ok = makesLine(G, a) || makesLine(G, b);
    G.c[b] = G.c[a]; G.s[b] = G.s[a]; G.c[a] = t; G.s[a] = u;
    return ok;
  }
  function moves(G) {
    const out = [];
    for (let i = 0; i < G.c.length; i++) { if ((i % G.w) < G.w - 1 && works(G, i, i + 1)) out.push([i, i + 1]); if (i + G.w < G.c.length && works(G, i, i + G.w)) out.push([i, i + G.w]); }
    return out;
  }
  function findMove(G) {
    for (let i = 0; i < G.c.length; i++) { if ((i % G.w) < G.w - 1 && works(G, i, i + 1)) return [i, i + 1]; if (i + G.w < G.c.length && works(G, i, i + G.w)) return [i, i + G.w]; }
    return null;
  }
  // No move left: the gems trade places until there is one → [{ f, t }]
  function shuffle(G) {
    const cells = []; G.c.forEach((c, i) => { if (live(G, i) && c !== CRATE && c !== EMPTY) cells.push(i); });
    const was = cells.map(i => [G.c[i], G.s[i]]);
    for (let tries = 0; tries < 200; tries++) {
      const order = cells.map((x, k) => k);
      for (let k = order.length - 1; k > 0; k--) { const j = (rnd(G) * (k + 1)) | 0; [order[k], order[j]] = [order[j], order[k]]; }
      cells.forEach((i, k) => { G.c[i] = was[order[k]][0]; G.s[i] = was[order[k]][1]; });
      if (tries > 150) cells.forEach(i => { if (!G.s[i]) G.c[i] = (rnd(G) * G.colors) | 0; });
      if (!runs(G).length && findMove(G)) return cells.map((i, k) => ({ f: cells[order[k]], t: i }));
    }
    return [];
  }

  // =========================================================================
  // Levels from their number: a goal, a number of moves, a board. Hard and easy ones take
  // turns; each new thing first comes on an easy one.
  // =========================================================================
  const SHAPES = [
    '', '',
    'x......x/......../......../......../......../......../......../x......x',
    '......../......../......../...xx.../...xx.../......../......../........',
    'xx....xx/x......x/......../......../......../......../x......x/xx....xx',
    '......../......../.x....x./......../......../.x....x./......../........',
    '7', '7',
    '...xx.../......../......../x......x/x......x/......../......../...xx...'
  ];
  function board(w, h, shape) {
    const hole = Array(w * h).fill(0);
    if (shape && shape.length > 1) shape.split('/').forEach((r, y) => r.split('').forEach((ch, x) => { if (ch === 'x' && x < w) hole[y * w + x] = 1; }));
    return hole;
  }
  function level(n) {
    n = Math.max(1, n | 0);
    const r = K.rng('gemswap:' + n), easy = n % 2 === 1 || n < 4;
    let type = n <= 3 ? 'score' : n <= 5 ? 'collect' : n <= 9 ? (n === 7 || n === 9 ? 'ice' : n === 6 ? 'score' : 'collect') : n <= 13 ? (n === 11 || n === 13 ? 'crates' : r.pick(['ice', 'collect'])) : r.pick(['score', 'collect', 'ice', 'ice', 'crates', 'crates']);
    let shape = n < 10 ? '' : r.pick(easy ? SHAPES.slice(0, 6) : SHAPES);
    if (n === 10) shape = SHAPES[2];
    const w = shape === '7' ? 7 : 8, h = 8, hole = board(w, h, shape);
    const colors = n <= 3 || (easy && n < 30) ? 5 : 6;
    const deep = Math.min(1, n / 60);                         // a little harder as it goes on
    const L = { n, w, h, hole, colors, ice: Array(w * h).fill(0), crates: 0, goal: null, moves: 0, easy };
    const cells = hole.reduce((s, x) => s + (x ? 0 : 1), 0);
    const slack = easy ? 1.3 : 0.86;
    if (type === 'score') { const m = 18 + r.int(5); L.goal = { t: 'score', n: Math.round((m * (colors === 5 ? 170 : 105) * (1 + deep * 0.3)) / 100) * 100 }; L.moves = Math.round(m * slack); }
    else if (type === 'collect') {
      const k = n < 8 ? 1 : 1 + r.int(2), pick = r.shuffle([0, 1, 2, 3, 4, 5].slice(0, colors)).slice(0, k), each = Math.round(((colors === 5 ? 24 : 18) + deep * 6) / k * (k === 2 ? 1.3 : 1));
      L.goal = { t: 'collect', c: pick.map(c => [c, each]) }; L.moves = Math.round((16 + r.int(5)) * slack);
    } else if (type === 'ice') {
      const two = n >= 15 && r() < 0.5 + deep * 0.3, mirror = r() < 0.5;
      const want = Math.round(cells * (0.22 + r() * 0.16 + deep * 0.1));
      let put = 0;
      for (let tries = 0; put < want && tries < 500; tries++) {
        const x = r.int(Math.ceil(w / 2)), y = r.int(h), a = y * w + x, b = y * w + (w - 1 - x);
        [a, b].forEach(i => { if (!hole[i] && !L.ice[i] && put < want) { L.ice[i] = two && (mirror ? y % 2 : r() < 0.5) ? 2 : 1; put++; } });
      }
      const layers = L.ice.reduce((s, x) => s + x, 0);
      L.goal = { t: 'ice', n: layers }; L.moves = Math.round((11 + layers * 0.66) * slack);
    } else {
      const k = 2 + r.int(2) + (deep > 0.5 ? 1 : 0); L.crates = k; L.goal = { t: 'crates', n: k }; L.moves = Math.round((12 + k * 7.5) * slack);
    }
    return L;
  }

  // A game from a level, or Relax / Rush → G (what is kept while playing, all of it plain data)
  function start(mode, n, seed) {
    const L = mode === 'level' ? level(n) : { n: 0, w: 8, h: 8, hole: Array(64).fill(0), colors: 6, ice: Array(64).fill(0), crates: 0, goal: null, moves: 0 };
    const G = { mode, n: L.n, w: L.w, h: L.h, colors: L.colors, hole: L.hole.slice(), ice: L.ice.slice(), c: [], s: [], r: K.hash(String(seed == null ? 'gemswap:' + mode + ':' + n : seed)) | 0,
      crates: L.crates, goal: L.goal, left: L.moves, moves: 0, score: 0, got: {}, over: 0, combo: 0, best: 0 };
    for (let tries = 0; ; tries++) {
      G.c = G.hole.map(() => EMPTY); G.s = G.hole.map(() => 0);
      for (let i = 0; i < G.c.length; i++) {
        if (G.hole[i]) continue;
        let c;
        do { c = (rnd(G) * G.colors) | 0; } while ((i % G.w >= 2 && G.c[i - 1] === c && G.c[i - 2] === c) || (i >= 2 * G.w && G.c[i - G.w] === c && G.c[i - 2 * G.w] === c));
        G.c[i] = c;
      }
      if (G.crates) { const xs = Array.from({ length: G.w }, (x, i) => i).filter(x => !G.hole[x]); for (let k = 0; k < Math.min(2, G.crates); k++) { const x = xs.splice((rnd(G) * xs.length) | 0, 1)[0]; G.c[x] = CRATE; } G.crates -= Math.min(2, G.crates); }
      if (!runs(G).length && findMove(G)) break;
    }
    return G;
  }
  // What is still needed → [{ k: 'score' | 0…5 | 'ice' | 'crate', need, have }]
  function needs(G) {
    const g = G.goal; if (!g) return [];
    if (g.t === 'score') return [{ k: 'score', need: g.n, have: G.score }];
    if (g.t === 'collect') return g.c.map(([c, n]) => ({ k: c, need: n, have: G.got[c] || 0 }));
    if (g.t === 'ice') return [{ k: 'ice', need: g.n, have: g.n - G.ice.reduce((s, x) => s + x, 0) }];
    return [{ k: 'crate', need: g.n, have: G.got.crate || 0 }];
  }
  const reached = G => G.goal && needs(G).every(x => x.have >= x.need);
  function check(G) {
    if (G.mode !== 'level' || G.over) return;
    if (reached(G)) G.over = 1; else if (G.moves >= G.left) G.over = -1;
  }
  // Stars from the moves left over
  const stars = G => { const f = (G.left - G.moves) / G.left; return f >= 0.25 ? 3 : f >= 0.1 ? 2 : 1; };

  // The computer player: the swap that helps the goal most right now
  function worth(G, H, ph) {
    let v = H.score - G.score;
    const g = G.goal;
    if (g && g.t === 'collect') v = v * 0.1 + g.c.reduce((s, [c, n]) => s + Math.min(n, H.got[c] || 0) - Math.min(n, G.got[c] || 0), 0) * 100;
    if (g && g.t === 'ice') v = v * 0.1 + (G.ice.reduce((s, x) => s + x, 0) - H.ice.reduce((s, x) => s + x, 0)) * 100;
    if (g && g.t === 'crate' || g && g.t === 'crates') { v = v * 0.1 + ((H.got.crate || 0) - (G.got.crate || 0)) * 600; H.c.forEach((c, i) => { if (c === CRATE) v += ((i / H.w) | 0) * 25; }); G.c.forEach((c, i) => { if (c === CRATE) v -= ((i / G.w) | 0) * 25; }); }
    return v + ph.reduce((s, p) => s + p.made.length * 40, 0);
  }
  const copy = G => Object.assign({}, G, { c: G.c.slice(), s: G.s.slice(), ice: G.ice.slice(), hole: G.hole, got: Object.assign({}, G.got) });
  function best(G) {
    let top = null, v = -1e9;
    moves(G).forEach(m => { const H = copy(G); H.r = (G.r ^ 0x5bd1e995) + m[0] * 31 + m[1]; const res = swap(H, m[0], m[1], m[1] - m[0] === 1 ? 'h' : 'v'); if (!res || !res.ok) return; const x = worth(G, H, res.phases) + (H.over === 1 ? 1e6 : 0); if (x > v) { v = x; top = m; } });
    return top;
  }

  // What is kept: the level reached, stars and best points of each, the best Rush
  function clean(raw) {
    const o = { at: Math.max(1, Math.floor(raw.at) || 1), st: {}, pt: {}, rush: Math.max(0, Math.floor(raw.rush) || 0) };
    Object.keys(raw.st || {}).forEach(n => { if (/^\d+$/.test(n) && +n > 0) o.st[n] = K.clamp(raw.st[n] | 0, 1, 3); });
    Object.keys(raw.pt || {}).forEach(n => { if (/^\d+$/.test(n) && raw.pt[n] > 0) o.pt[n] = Math.floor(raw.pt[n]); });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), st: Object.assign({}, a.st), pt: Object.assign({}, a.pt), rush: Math.max(a.rush, b.rush) };
    Object.keys(b.st).forEach(n => { o.st[n] = Math.max(o.st[n] || 0, b.st[n]); });
    Object.keys(b.pt).forEach(n => { o.pt[n] = Math.max(o.pt[n] || 0, b.pt[n]); });
    return o;
  }
  // A game that was kept: anything broken → null (a fresh one is started)
  function revive(g) {
    try {
      if (!g || !/^(level|relax|rush)$/.test(g.mode)) return null;
      const n = g.w * g.h, ok = a => Array.isArray(a) && a.length === n && a.every(x => Number.isInteger(x));
      if (!(g.w >= 5 && g.w <= 10 && g.h >= 5 && g.h <= 10) || !ok(g.c) || !ok(g.s) || !ok(g.ice) || !ok(g.hole)) return null;
      if (g.c.some((c, i) => c < EMPTY || c > PRISMC || (!g.hole[i] && c === EMPTY)) || g.s.some(s => s < 0 || s > PRISM)) return null;
      const G = Object.assign(start(g.mode, g.n || 1, 1), { c: g.c, s: g.s, ice: g.ice.map(x => K.clamp(x, 0, 2)), hole: g.hole, w: g.w, h: g.h, r: g.r | 0, score: Math.max(0, g.score | 0), moves: Math.max(0, g.moves | 0), crates: Math.max(0, g.crates | 0), got: typeof g.got === 'object' && g.got ? g.got : {}, over: g.over | 0, colors: K.clamp(g.colors | 0, 3, 6) });
      if (g.mode === 'level') G.left = g.left > 0 ? g.left | 0 : G.left;          // the goal comes from the level's number, the same every time
      if (g.mode === 'rush') { G.t = typeof g.t === 'number' && isFinite(g.t) ? K.clamp(g.t, 0, 90000) : 90000; G.go = g.go ? 1 : 0; }      // the clock of a Rush
      if (!findMove(G)) shuffle(G);
      return G;
    } catch (e) { return null; }
  }

  const Game = { EMPTY, CRATE, PRISMC, ROW, COL, BOMB, PRISM, NAMES, rnd, runs, shapes, blast, swap, works, moves, findMove, shuffle, level, start, needs, reached, stars, best, copy, clean, merge, revive };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The looks: six gems that differ by shape and color, drawn once per size
  // =========================================================================
  const HUES = ['#ee5b4f', '#f08c3a', '#f0bd3c', '#4fb35a', '#4a86ea', '#9064e0'];
  const SIDES = [4, 6, 3, 4, 12, 5];
  function outline(c, r) {                                // corners of a gem of radius r
    const n = SIDES[c], pts = [];
    for (let k = 0; k < n; k++) {
      let a = -Math.PI / 2 + k * 2 * Math.PI / n;
      if (c === 0) a += Math.PI / 4;
      if (c === 1) a += Math.PI / 6;
      if (c === 5) a += Math.PI;
      let x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (c === 0) { x *= 0.98; y *= 0.98; }
      if (c === 2) { y = y * 1.08 + r * 0.14; x *= 1.12; }
      if (c === 3) { x *= 0.86; y *= 1.06; }
      if (c === 5) { y = y * 1.02 - r * 0.04; }
      pts.push([x, y]);
    }
    return pts;
  }
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  function gem(g, c, r, col) {
    const base = HUES[c], P = outline(c, r), Q = P.map(p => [p[0] * 0.5 - r * 0.04, p[1] * 0.5 - r * 0.06]);
    path(g, P); g.fillStyle = base; g.fill();
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = (-0.6 * mx - 0.8 * my) / (Math.hypot(mx, my) || 1);   // light from the upper left
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(Q[(k + 1) % P.length][0], Q[(k + 1) % P.length][1]); g.lineTo(Q[k][0], Q[k][1]); g.closePath();
      g.fillStyle = d > 0 ? K.mix(base, '#ffffff', 0.12 + d * 0.38) : K.mix(base, '#000000', 0.04 - d * 0.32);
      g.fill();
    }
    path(g, Q); const tg = g.createLinearGradient(-r * 0.4, -r * 0.5, r * 0.3, r * 0.4); tg.addColorStop(0, K.mix(base, '#ffffff', 0.42)); tg.addColorStop(1, K.mix(base, '#ffffff', 0.08)); g.fillStyle = tg; g.fill();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1, r * 0.06); path(g, P); g.strokeStyle = K.mix(base, '#000000', col.dark ? 0.45 : 0.3); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(Q[0][0] * 0.2 - r * 0.2, -r * 0.3, r * 0.13, r * 0.07, -0.6, 0, 7); g.fill();
    return P;
  }
  function paint(c, s, px, col) {
    const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(px);
    const g = cv.getContext('2d'), r = px * 0.4;
    g.translate(px / 2, px / 2);
    if (c === CRATE) {
      const h = r * 0.9, wood = col.dark ? '#a8774f' : '#b9855a';
      K.rr(g, -h, -h, h * 2, h * 2, r * 0.18); g.fillStyle = wood; g.fill(); g.lineWidth = Math.max(1.2, r * 0.08); g.strokeStyle = '#6b4526'; g.stroke();
      g.strokeStyle = 'rgba(80,45,20,.5)'; g.lineWidth = Math.max(1, r * 0.05); [-0.33, 0.33].forEach(x => { g.beginPath(); g.moveTo(x * h, -h * 0.72); g.lineTo(x * h, h * 0.72); g.stroke(); });
      K.rr(g, -h * 0.72, -h * 0.72, h * 1.44, h * 1.44, r * 0.08); g.lineWidth = Math.max(1.2, r * 0.07); g.strokeStyle = '#6b4526'; g.stroke();
      g.fillStyle = '#fff4e2'; g.strokeStyle = '#6b4526'; g.lineWidth = Math.max(1, r * 0.05);
      g.beginPath(); g.moveTo(-r * 0.1, -r * 0.4); g.lineTo(r * 0.1, -r * 0.4); g.lineTo(r * 0.1, -r * 0.02); g.lineTo(r * 0.32, -r * 0.02); g.lineTo(0, r * 0.4); g.lineTo(-r * 0.32, -r * 0.02); g.lineTo(-r * 0.1, -r * 0.02); g.closePath(); g.fill(); g.stroke();
      return cv;
    }
    if (s === PRISM) {
      const n = 12, P = [];
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + k * Math.PI / 6, q = k % 2 ? r * 0.7 : r * 1.04; P.push([Math.cos(a) * q, Math.sin(a) * q]); }
      for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n]; g.beginPath(); g.moveTo(0, 0); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.closePath(); g.fillStyle = K.mix(HUES[(k >> 1) % 6], '#ffffff', k % 2 ? 0.05 : 0.3); g.fill(); }
      const cg = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.55); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = cg; g.beginPath(); g.arc(0, 0, r * 0.55, 0, 7); g.fill();
      path(g, P); g.lineWidth = Math.max(1, r * 0.06); g.lineJoin = 'round'; g.strokeStyle = col.dark ? 'rgba(255,255,255,.75)' : 'rgba(40,40,60,.55)'; g.stroke();
      return cv;
    }
    const P = gem(g, c, s === BOMB ? r * 0.92 : r, col);
    if (s === ROW || s === COL) {
      g.save(); path(g, P); g.clip(); g.fillStyle = 'rgba(255,255,255,.82)';
      for (let k = -1; k <= 1; k += 2) { if (s === ROW) g.fillRect(-r * 1.2, k * r * 0.26 - r * 0.07, r * 2.4, r * 0.14); else g.fillRect(k * r * 0.26 - r * 0.07, -r * 1.2, r * 0.14, r * 2.4); }
      g.restore();
      g.fillStyle = '#ffffff'; g.strokeStyle = K.mix(HUES[c], '#000000', 0.45); g.lineWidth = Math.max(1, r * 0.05);
      [-1, 1].forEach(k => { g.save(); if (s === COL) g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(k * r * 1.2, 0); g.lineTo(k * r * 0.86, -r * 0.2); g.lineTo(k * r * 0.86, r * 0.2); g.closePath(); g.fill(); g.stroke(); g.restore(); });
    }
    if (s === BOMB) {
      const cg = g.createRadialGradient(0, -r * 0.05, 0, 0, -r * 0.05, r * 0.5); cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.45, 'rgba(255,255,255,.9)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = cg; g.beginPath(); g.arc(0, -r * 0.05, r * 0.5, 0, 7); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, r * 0.09); g.beginPath(); g.arc(0, 0, r * 1.06, 0, 7); g.stroke();
      g.strokeStyle = K.mix(HUES[c], '#000000', 0.35); g.lineWidth = Math.max(1, r * 0.04); g.beginPath(); g.arc(0, 0, r * 1.13, 0, 7); g.stroke();
    }
    return cv;
  }

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('gemswap.css');
  const ID = 'gemswap', RUSH = 90;

  function open() {
    const F = K.panel({
      id: ID, title: '🔷 Gem Swap', game: true, sound: true, size: [440, 660],
      html: `
        <div class="ck-stats gs-top">
          <div class="ck-stat"><span class="ck-k" data-k="what">Level</span><b class="ck-v" data-v="what"></b></div>
          <div class="ck-stat gs-goal"><span class="ck-k" data-k="goal">Goal</span><b class="ck-v" data-v="goal"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="left">Moves</span><b class="ck-v" data-v="left"></b></div>
          <div class="ck-stat"><span class="ck-k">Score</span><b class="ck-v" data-v="score"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img" tabindex="0"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}<span>Restart</span></button>
          <button class="ck-tool" data-act="modes">${K.icon('grid')}Play</button>
        </div>`,
      more: () => [
        { label: 'Levels', icon: 'grid', run: () => modes() },
        { label: 'Relax', icon: 'heart', on: G.mode === 'relax', run: () => to('relax') },
        { label: 'Rush (90 seconds)', icon: 'timer', on: G.mode === 'rush', run: () => to('rush') }],
      help: `<p><b>Swipe</b> a gem onto its neighbor, or tap two, to line up three or more alike.</p>
        <p>Four in a line make a <b>line gem</b> that clears its row or column, an L or T a <b>bomb</b>, five a <b>prism</b> that takes all of one color. Swap two specials for something bigger.</p>
        <p>Levels have a goal and a number of moves: points, gems to collect, <b>ice</b> to break under the gems, or <b>crates</b> to bring down to the bottom.</p>
        <p><b>Relax</b> has no end, <b>Rush</b> gives you 90 seconds.</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move, <kbd>Space</kbd> picks a gem, then an arrow swaps it. <kbd>H</kbd> hint.</p>`,
      layout, save, pause: () => { paused = true; }, resume: () => { paused = false; last = performance.now(); quiet(); },
      back: () => (sel >= 0 ? (sel = -1, draw(), true) : false),
      keys(k) {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (d) {
          if (cur < 0) cur = sel >= 0 ? sel : (G.h >> 1) * G.w + (G.w >> 1);
          const x = (cur % G.w) + d[0], y = ((cur / G.w) | 0) + d[1];
          if (x < 0 || y < 0 || x >= G.w || y >= G.h) return true;
          const j = y * G.w + x;
          if (sel >= 0) { const a = sel; sel = -1; cur = j; ask(a, j); } else { cur = j; tell(j); }
          draw(); return true;
        }
        if (k === ' ' || k === 'Enter') { if (cur < 0) { cur = (G.h >> 1) * G.w + (G.w >> 1); draw(); return true; } tap(cur); return true; }
        if (k === 'h') { acts.hint(); return true; }
        if (k === 'undo' || k === 'z') { if (G.mode === 'relax') acts.again(); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { mode: 'level', level: null, relax: null, rush: null });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    let G = null, past = [];                               // past: Relax only, for undo
    let spr = [], dying = [], fx = [], queue = [], ph = null, gap = 0, swapping = null, pending = null, fast = 1;
    let cell = 40, ox = 0, oy = 0, cache = {}, bg = null, sel = -1, cur = -1, hint = null, nudge = 0, idle = 0, paused = false, last = 0, ending = false, prior = null, nagged = false;
    const busy = () => !!(swapping || ph || queue.length || spr.some(s => s && (s.go || s.vy || s.y !== ((s.at / G.w) | 0))));

    // ---- a game
    function begin(g, fresh) {
      G = g; prior = { rush: D.state.rush, pt: G.mode === 'level' ? D.state.pt[G.n] || 0 : 0 }; past = []; sel = -1; cur = -1; hint = null; queue = []; ph = null; swapping = null; pending = null; dying = []; fx = []; ending = false;
      P.set('mode', G.mode);
      F.unsheet(); layout(); sprites(fresh); hud(); quiet(); save();
      if (G.mode === 'level' && G.n === 1 && !G.moves) F.coach('Swipe a gem to swap it with its neighbor'); else F.coach.done();
      F.say((G.mode === 'level' ? 'Level ' + G.n + '. ' + goalText() : G.mode === 'relax' ? 'Relax' : 'Rush: 90 seconds') + '.');
    }
    function to(mode, n) {
      if (mode === 'level') begin(n ? start('level', n, 'gemswap:' + n + ':' + Date.now()) : (revive(P.level) || start('level', D.state.at, 'gemswap:' + D.state.at + ':' + Date.now())), true);
      else begin(revive(P[mode]) || fresh(mode), true);
    }
    const fresh = mode => { const g = start(mode, 0, mode + ':' + Date.now()); if (mode === 'rush') g.t = RUSH * 1000; return g; };
    function save() { if (!G) return; const o = Object.assign({}, G), out = G.mode === 'rush' && G.go && G.t <= 0; delete o.best; keepEnd(); P.set(G.mode, (G.over && G.mode !== 'relax') || out ? null : o); }
    // a level won or a Rush run out is kept at once, even when the panel closes before its result shows
    function keepEnd() {
      if (G.mode === 'rush' && G.go && G.t <= 0 && G.score > D.state.rush) { D.state.rush = G.score; D.save(); }
      if (G.mode === 'level' && G.over === 1) {
        const n = G.n, st = stars(G);
        if ((D.state.st[n] || 0) >= st && (D.state.pt[n] || 0) >= G.score && D.state.at > n) return;
        D.state.st[n] = Math.max(D.state.st[n] || 0, st); D.state.pt[n] = Math.max(D.state.pt[n] || 0, G.score); if (n + 1 > D.state.at) D.state.at = n + 1; D.save();
      }
    }
    function goalText() { return needs(G).map(x => (x.k === 'score' ? K.num(x.need) + ' points' : x.k === 'ice' ? 'break all ice' : x.k === 'crate' ? 'bring ' + x.need + ' crates down' : x.need + ' ' + NAMES[x.k])).join(', '); }

    // ---- sprites follow the board; each knows the cell it is going to
    function sprites(pop) {
      spr = G.c.map((c, i) => (c === EMPTY ? null : { c, s: G.s[i], at: i, x: i % G.w, y: pop && !K.still() ? ((i / G.w) | 0) - G.h - 1 + (G.h - ((i / G.w) | 0)) * 0.15 : (i / G.w) | 0, vy: 0, sc: 1, sq: 0 }));
      if (pop && !K.still()) L.start();
      draw();
    }
    const home = (s, i) => { s.at = i; };

    // ---- what the player does
    function tap(i) {
      idle = 0; hint = null; nagged = false;
      if (!G || G.over || i < 0 || G.hole[i]) { sel = -1; draw(); return; }
      if (sel < 0) { sel = i; F.play('tap'); F.buzz(5); tell(i); draw(); return; }
      if (sel === i) { sel = -1; draw(); return; }
      if (near(G, sel, i)) { const a = sel; sel = -1; ask(a, i); return; }
      sel = i; F.play('tap'); tell(i); draw();
    }
    function tell(i) { const c = G.c[i], s = G.s[i]; F.say('Row ' + (((i / G.w) | 0) + 1) + ', column ' + (i % G.w + 1) + ': ' + (G.hole[i] ? 'no cell' : c === CRATE ? 'crate' : s === PRISM ? 'prism' : NAMES[c] + (s === BOMB ? ' bomb' : s ? ' line gem' : '')) + (G.ice[i] ? ', on ice' : '')); }
    // a swap now, or as soon as what moves is at rest
    function ask(a, b) {
      idle = 0; hint = null; nagged = false; F.coach.done();
      if (G.over || (G.mode === 'rush' && G.t <= 0)) return;
      if (busy()) { pending = [a, b]; fast = 2.6; L.start(); return; }
      go(a, b);
    }
    function go(a, b) {
      const before = G.mode === 'relax' ? JSON.stringify(G) : null, res = swap(G, a, b, Math.abs(a - b) === 1 ? 'h' : 'v');
      if (!res) return;
      const A = spr[a], B = spr[b];
      if (!res.ok) { swapping = { a, b, t: 0, back: true }; F.play('bad'); F.buzz(4); L.start(); return; }
      if (before) { past.push(before); if (past.length > 30) past.shift(); }
      if (G.mode === 'rush' && !G.go) G.go = 1;
      swapping = { a, b, t: 0, back: false, res };
      spr[a] = B; spr[b] = A; if (B) home(B, a); if (A) home(A, b);
      F.play('slide');
      save(); L.start();
    }
    const acts = {
      hint() {
        if (!G || G.over || busy()) return;
        hint = best(G) || findMove(G); nudge = 0;
        if (hint) { sel = -1; F.say('Swap row ' + (((hint[0] / G.w) | 0) + 1) + ' column ' + (hint[0] % G.w + 1) + ' with its neighbor ' + (hint[1] - hint[0] === 1 ? 'to the right' : 'below')); L.start(); }
      },
      again() {
        if (!G) return;
        if (G.mode === 'relax') { if (!past.length || busy()) return; const was = JSON.parse(past.pop()); G = revive(was) || G; G.got = was.got || {}; sprites(false); hud(); save(); F.play('slide'); return; }
        if (!G.moves && G.mode === 'level') return;
        const was = JSON.stringify(G), keep = G.mode;
        begin(keep === 'level' ? start('level', G.n, 'gemswap:' + G.n + ':' + Date.now()) : fresh(keep), true);
        F.snack('Started again', 'Undo', () => { begin(revive(JSON.parse(was)), false); });
      },
      modes
    };
    F.acts(acts);
    let swipe = null;
    F.off(K.drag(C.el, {
      down(p) { const i = cellAt(p.x, p.y); swipe = { i, done: false }; return true; },
      move(p) {
        if (!swipe || swipe.done || swipe.i < 0) return;
        const d = Math.max(Math.abs(p.dx), Math.abs(p.dy));
        if (d < cell * 0.32) return;
        const x = swipe.i % G.w + (Math.abs(p.dx) > Math.abs(p.dy) ? Math.sign(p.dx) : 0), y = ((swipe.i / G.w) | 0) + (Math.abs(p.dy) >= Math.abs(p.dx) ? Math.sign(p.dy) : 0);
        swipe.done = true; sel = -1;
        if (x >= 0 && y >= 0 && x < G.w && y < G.h) ask(swipe.i, y * G.w + x);
      },
      up(p) { if (swipe && !swipe.done && !p.moved) tap(swipe.i); swipe = null; cur = -1; },
      cancel() { swipe = null; }
    }));
    const cellAt = (x, y) => { const cx = Math.floor((x - ox) / cell), cy = Math.floor((y - oy) / cell); return cx >= 0 && cy >= 0 && cx < G.w && cy < G.h && !G.hole[cy * G.w + cx] ? cy * G.w + cx : -1; };

    // ---- the chain, phase by phase
    function next() {
      ph = queue.shift() || null;
      if (!ph) { done(); return; }
      ph.t = 0;
      if (ph.shuffle) { F.flash('No moves left: shuffle'); F.play('roll'); const old = spr.slice(); ph.shuffle.forEach(m => { const s = old[m.f]; spr[m.t] = s; if (s) { s.go = { x0: s.x, y0: s.y, t: 0, d: 0.5 }; home(s, m.t); } }); return; }
      const sum = [0, 0];
      ph.clear.forEach(x => { const s = spr[x.i]; sum[0] += x.i % G.w; sum[1] += (x.i / G.w) | 0; if (s) { dying.push({ s, x: s.x, y: s.y, t: 0 }); sparks(s.x, s.y, s.c); } spr[x.i] = null; });
      ph.out.forEach(i => { const s = spr[i]; if (s) dying.push({ s, x: s.x, y: s.y, t: 0, out: 1 }); spr[i] = null; F.play('coin'); });
      ph.made.forEach(m => { spr[m.i] = { c: m.c, s: m.s, at: m.i, x: m.i % G.w, y: (m.i / G.w) | 0, vy: 0, sc: 0.3, sq: 0 }; });
      ph.fired.forEach(([i, k]) => fx.push({ k, x: i % G.w, y: (i / G.w) | 0, t: 0 }));
      ph.hit.forEach(i => fx.push({ k: 'ice', x: i % G.w, y: (i / G.w) | 0, t: 0 }));
      const n = ph.clear.length || 1;
      if (ph.pts) fx.push({ k: 'pts', x: sum[0] / n, y: sum[1] / n, t: 0, text: '+' + ph.pts, big: ph.chain >= 3 });
      if (ph.clear.length) { F.play(ph.chain >= 3 ? 'combo' : ph.fired.length ? 'hit' : 'pop', { up: Math.min(12, (ph.chain - 1) * 2) }); if (ph.fired.length || ph.chain > 2) F.buzz(10); }
      if (ph.chain === 3) F.flash('Chain ×3', 900); else if (ph.chain >= 5) F.flash('Chain ×' + ph.chain, 900);
      ph.wait = ph.clear.length || ph.out.length ? 0.11 : 0;
    }
    function fall() {                                       // what was cleared is gone: everything drops
      ph.fall.forEach(m => { const s = spr[m.f]; spr[m.t] = s; spr[m.f] = null; if (s) home(s, m.t); });
      ph.add.forEach(a => { spr[a.t] = { c: a.c, s: 0, at: a.t, x: a.t % G.w, y: a.y, vy: 0, sc: 1, sq: 0 }; });
      ph.fell = true;
    }
    function done() {
      fast = 1; hud();
      if (G.moves && !swapping) F.say('Score ' + G.score + (G.mode === 'level' ? ', ' + K.plural(Math.max(0, G.left - G.moves), 'move') + ' left' : ''));
      if (pending) { const [a, b] = pending; pending = null; if (!G.over && works(G, a, b)) { go(a, b); return; } }
      if (G.over || (G.mode === 'rush' && G.t <= 0)) finish();
      quiet();
    }
    function quiet() { idle = 0; }

    // ---- moving pictures
    const ease = k => 1 - Math.pow(1 - k, 3);
    function step(dt) {
      if (!G) return;
      const k = dt * fast;
      if (swapping) {
        const w = swapping; w.t += k / 0.15;
        const A = w.back ? spr[w.a] : spr[w.b], B = w.back ? spr[w.b] : spr[w.a];     // A moves from a to b
        const ax = w.a % G.w, ay = (w.a / G.w) | 0, bx = w.b % G.w, by = (w.b / G.w) | 0, e = ease(Math.min(1, w.t)), out = w.back ? Math.sin(Math.min(1, w.t) * Math.PI) : e;
        const mid = w.back ? out * 0.55 : out;
        if (A) { A.x = ax + (bx - ax) * mid; A.y = ay + (by - ay) * mid; }
        if (B) { B.x = bx + (ax - bx) * mid; B.y = by + (ay - by) * mid; }
        if (w.t >= 1) { swapping = null; if (A) { A.x = w.back ? ax : bx; A.y = w.back ? ay : by; } if (B) { B.x = w.back ? bx : ax; B.y = w.back ? by : ay; } if (!w.back) { queue = w.res.phases.slice(); if (w.res.shuffle && w.res.shuffle.length) queue.push({ shuffle: w.res.shuffle }); next(); } else done(); }
      } else if (ph) {
        ph.t += k;
        if (ph.shuffle) { if (!spr.some(s => s && s.go)) next(); }
        else if (!ph.fell && ph.t >= ph.wait) fall();
        else if (ph.fell && !spr.some(s => s && (s.go || s.vy || s.y < ((s.at / G.w) | 0) - 0.001))) { gap += k; if (gap > 0.04) { gap = 0; next(); } }
      }
      let moving = !!(swapping || ph || queue.length);
      spr.forEach(s => {
        if (!s) return;
        if (s.go) { s.go.t += k / s.go.d; const e = ease(Math.min(1, s.go.t)), tx = s.at % G.w, ty = (s.at / G.w) | 0; s.x = s.go.x0 + (tx - s.go.x0) * e; s.y = s.go.y0 + (ty - s.go.y0) * e; if (s.go.t >= 1) { s.go = null; s.x = tx; s.y = ty; } moving = true; }
        else if (!swapping || (s !== spr[swapping.a] && s !== spr[swapping.b])) {
          const ty = (s.at / G.w) | 0;
          s.x = s.at % G.w;
          if (s.y < ty || s.vy) {
            s.vy += 64 * k; s.y += s.vy * k;
            if (s.y >= ty) { if (s.vy > 6) { s.vy = -s.vy * 0.16; s.sq = 1; } else s.vy = 0; s.y = ty; if (!s.vy && s.sq < 0.2) s.sq = 0.6; }
            moving = true;
          }
        }
        if (s.sc < 1) { s.sc = Math.min(1, s.sc + k * 5); moving = true; }
        if (s.sq > 0) { s.sq = Math.max(0, s.sq - k * 7); moving = true; }
      });
      dying = dying.filter(d => (d.t += k) < 0.22);
      fx = fx.filter(f => (f.t += dt) < (f.k === 'pts' ? 0.8 : f.k === 'spark' ? 0.45 : 0.32));
      fx.forEach(f => { if (f.k === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 14 * dt; } });
      if (hint) { nudge += dt; if (nudge > 1.6) { hint = null; nudge = 0; } }
      draw();
      if (!moving && !dying.length && !fx.length && !hint) L.stop();
    }
    function sparks(x, y, c) { if (K.still() || c > 5) return; for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 3; fx.push({ k: 'spark', x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: Math.random() * 0.1, c }); } }

    // a hint after six quiet seconds; Rush counts down
    F.every(() => {
      const now = performance.now(), dt = now - (last || now); last = now;
      if (!G || paused || F.busy || F.min || document.hidden) return;
      if (G.mode === 'rush' && G.go && !G.over && G.t > 0) { G.t = Math.max(0, G.t - dt); hudTime(); if (G.t <= 0 && !busy()) finish(); }
      if (G.over || busy() || hint) { idle = 0; return; }
      idle += dt;
      if (idle > 6000 && sel < 0 && !nagged) { nagged = true; hint = findMove(G); nudge = 0; if (hint) L.start(); }      // once, until the player acts again: an idle board draws nothing
    }, 200);

    // ---- the end of a level or a Rush
    function finish() {
      if (ending) return; ending = true;
      save();
      F.later(() => {
        if (G.mode === 'rush') {
          const better = G.score > prior.rush;
          G.over = 1; P.set('rush', null);
          F.result({ title: 'Time’s up', rows: [['Score', K.num(G.score), better && G.score > 0], ['Best', K.num(D.state.rush)]], party: better && G.score > 0, buttons: [{ label: 'Relax', run: () => to('relax') }, { label: 'Again', go: true, icon: 'restart', run: () => begin(fresh('rush'), true) }] });
          F.play(better ? 'win' : 'goal'); return;
        }
        if (G.over === 1) {
          const st = stars(G), n = G.n, was = prior.pt;
          P.set('level', null);
          F.result({ title: 'Level ' + n + ' done', stars: st, rows: [['Score', K.num(G.score), G.score > was && was > 0], ['Moves left', G.left - G.moves]], party: st === 3, buttons: [{ label: 'Again', icon: 'restart', run: () => to('level', n) }, { label: 'Next', icon: 'next', go: true, run: () => to('level', n + 1) }] });
          F.play('win');
        } else {
          const n = G.n; P.set('level', null);
          F.result({ title: 'Out of moves', html: '<p class="ck-p gs-miss">' + K.esc(needs(G).filter(x => x.have < x.need).map(x => (x.k === 'score' ? K.num(x.need - x.have) + ' points' : x.k === 'ice' ? (x.need - x.have) + ' ice' : x.k === 'crate' ? K.plural(x.need - x.have, 'crate') : (x.need - x.have) + ' ' + NAMES[x.k])).join(', ')) + ' to go</p>', buttons: [{ label: 'Levels', run: () => modes() }, { label: 'Try again', icon: 'restart', go: true, run: () => to('level', n) }] });
          F.play('lose');
        }
      }, 450);
    }

    function modes() {
      const at = D.state.at, end = Math.max(30, Math.ceil((at + 10) / 5) * 5);
      const s = F.sheet({ title: 'Play', html: `<div class="gs-modes">
          <button class="ck-b${G.mode === 'relax' ? ' soft' : ''}" data-m="relax">${K.icon('heart')}<span>Relax<small>no end</small></span></button>
          <button class="ck-b${G.mode === 'rush' ? ' soft' : ''}" data-m="rush">${K.icon('timer')}<span>Rush<small>${D.state.rush ? 'best ' + K.num(D.state.rush) : '90 seconds'}</small></span></button></div>
        <span class="ck-k">Levels</span>
        <div class="ck-cells">${Array.from({ length: end }, (x, i) => i + 1).map(n => { const st = D.state.st[n], locked = n > at; return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${G.mode === 'level' && n === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${n}">${n}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`; }).join('')}</div>` });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n],[data-m]'); if (!b) return; if (b.dataset.m) to(b.dataset.m); else if (G.mode === 'level' && +b.dataset.n === G.n && !G.over) s.close(); else to('level', +b.dataset.n); });
      const here = s.q('[aria-current]') || s.q('[data-n="' + at + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }

    // ---- the numbers above the board
    function hud() {
      if (!G) return;
      const lv = G.mode === 'level';
      F.q('[data-k="what"]').textContent = lv ? 'Level' : 'Mode';
      F.q('[data-v="what"]').textContent = lv ? G.n : G.mode === 'relax' ? 'Relax' : 'Rush';
      const goal = F.q('.gs-goal');
      goal.hidden = !lv;
      if (lv) F.q('[data-v="goal"]').innerHTML = needs(G).map(x => { const left = Math.max(0, x.need - x.have); return `<span class="gs-need${left ? '' : ' done'}">${icon(x.k)}${x.k === 'score' ? K.num(G.score) + '<small>/' + K.num(x.need) + '</small>' : left ? left : K.icon('check')}</span>`; }).join('');
      F.q('[data-k="left"]').textContent = lv ? 'Moves' : G.mode === 'rush' ? 'Time' : 'Best';
      if (G.mode === 'rush') hudTime(); else F.q('[data-v="left"]').textContent = lv ? Math.max(0, G.left - G.moves) : K.num(Math.max(G.score, P.relaxBest || 0));
      F.q('[data-v="left"]').classList.toggle('gs-low', lv && G.left - G.moves <= 3 && !G.over);
      F.q('[data-v="score"]').textContent = K.num(G.score);
      const again = F.q('[data-act="again"]');
      again.lastElementChild.textContent = G.mode === 'relax' ? 'Undo' : 'Restart';
      again.firstElementChild.outerHTML = K.icon(G.mode === 'relax' ? 'undo' : 'restart');
      again.disabled = G.mode === 'relax' ? !past.length : G.mode === 'level' && !G.moves;
      if (G.mode === 'relax' && G.score > (P.relaxBest || 0)) P.set('relaxBest', G.score);
      C.el.setAttribute('aria-label', (lv ? 'Level ' + G.n + ', ' + goalText() + ', ' + (G.left - G.moves) + ' moves left' : G.mode) + '. Score ' + G.score);
    }
    function hudTime() { const v = F.q('[data-v="left"]'); v.textContent = K.clock(Math.ceil(G.t / 1000) * 1000); v.classList.toggle('gs-low', G.t < 10000 && G.t > 0); }
    // small pictures of what a goal wants
    const icons = {};
    function icon(k) {
      if (k === 'score') return '';
      if (!icons[k]) { const px = 36, col = K.colors(); icons[k] = (k === 'ice' ? (() => { const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d'); K.rr(g, 3, 3, px - 6, px - 6, 7); g.fillStyle = '#bfe6ff'; g.fill(); g.strokeStyle = '#6fb7e6'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, 24); g.lineTo(18, 14); g.lineTo(23, 19); g.lineTo(28, 10); g.stroke(); return cv; })() : paint(k === 'crate' ? CRATE : k, 0, px, col)).toDataURL(); }
      return `<img src="${icons[k]}" alt="${k === 'ice' ? 'ice' : k === 'crate' ? 'crates' : NAMES[k]}">`;
    }

    // ---- where the board is
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const was = cell;
      cell = Math.max(16, Math.floor(Math.min(w / G.w, h / G.h, 72)));
      ox = Math.round((w - cell * G.w) / 2); oy = Math.round((h - cell * G.h) * 0.62);          // a little low: nearer the thumb
      if (was !== cell) cache = {};
      bg = null; draw();
    }
    F.onTheme(() => { cache = {}; bg = null; for (const k in icons) delete icons[k]; hud(); draw(); });
    function sprite(c, s) { const key = c + ':' + s; return cache[key] || (cache[key] = paint(c, s, cell * C.k, K.colors())); }
    function board() {                                        // the cells, drawn once per size
      const cv = document.createElement('canvas'), col = K.colors(); cv.width = C.w * C.k; cv.height = C.h * C.k;
      const g = cv.getContext('2d'); g.scale(C.k, C.k);
      const a = K.mix(col.surface, col.text, col.dark ? 0.06 : 0.05), b = K.mix(col.surface, col.text, col.dark ? 0.1 : 0.09), pad = Math.max(1, cell * 0.04);
      for (let i = 0; i < G.c.length; i++) { if (G.hole[i]) continue; const x = i % G.w, y = (i / G.w) | 0; K.rr(g, ox + x * cell + pad, oy + y * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.16); g.fillStyle = (x + y) % 2 ? a : b; g.fill(); }
      return cv;
    }
    function draw() {
      if (!G || !cell) return;
      const g = C.clear(), col = K.colors();
      if (!bg) bg = board();
      g.drawImage(bg, 0, 0, C.w, C.h);
      // ice under the gems
      const pad = Math.max(1, cell * 0.04);
      for (let i = 0; i < G.ice.length; i++) {
        const n = G.ice[i]; if (!n || G.hole[i]) continue;
        const x = ox + (i % G.w) * cell + pad, y = oy + ((i / G.w) | 0) * cell + pad, s = cell - pad * 2;
        K.rr(g, x, y, s, s, cell * 0.16); g.fillStyle = n > 1 ? (col.dark ? 'rgba(150,205,255,.55)' : 'rgba(120,190,245,.62)') : (col.dark ? 'rgba(150,205,255,.28)' : 'rgba(120,190,245,.34)'); g.fill();
        g.strokeStyle = n > 1 ? 'rgba(235,248,255,.95)' : 'rgba(225,244,255,.7)'; g.lineWidth = n > 1 ? 2 : 1.2; g.stroke();
        if (n > 1) { K.rr(g, x + 4, y + 4, s - 8, s - 8, cell * 0.12); g.lineWidth = 1; g.stroke(); }
        g.beginPath(); g.moveTo(x + s * 0.08, y + s * 0.3); g.lineTo(x + s * 0.3, y + s * 0.08); g.moveTo(x + s * 0.7, y + s * 0.92); g.lineTo(x + s * 0.92, y + s * 0.7); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
      }
      const at = (x, y) => [ox + x * cell, oy + y * cell];
      // the hint: the two gems lean toward each other
      const lean = {};
      if (hint && !K.still()) { const e = Math.sin(nudge * Math.PI * 2.5) * Math.max(0, 1 - nudge / 1.6) * 0.14, ax = hint[0] % G.w, bx = hint[1] % G.w, ay = (hint[0] / G.w) | 0, by = (hint[1] / G.w) | 0; lean[hint[0]] = [(bx - ax) * e, (by - ay) * e]; lean[hint[1]] = [(ax - bx) * e, (ay - by) * e]; }
      g.save(); g.beginPath(); g.rect(ox - cell, oy, cell * (G.w + 2), cell * G.h + cell); g.clip();          // gems come in from above the board
      spr.forEach((s, i) => {
        if (!s) return;
        const l = lean[i] || [0, 0], [x, y] = at(s.x + l[0], s.y + l[1]), q = s.sc * (i === sel ? 1.1 : 1), sq = s.sq * 0.1;
        const w = cell * q * (1 + sq), h = cell * q * (1 - sq);
        g.drawImage(sprite(s.c, s.s), x + (cell - w) / 2, y + (cell + cell * q) / 2 - h, w, h);          // squashed from the bottom up
      });
      g.restore();
      dying.forEach(d => { const k = d.t / 0.22, q = d.out ? 1 - k * 0.3 : 1 - ease(k), [x, y] = at(d.x, d.y + (d.out ? k * 0.8 : 0)); g.globalAlpha = d.out ? 1 - k : Math.min(1, 1.4 - k); g.drawImage(sprite(d.s.c, d.s.s), x + cell * (1 - q) / 2, y + cell * (1 - q) / 2, cell * q, cell * q); });
      g.globalAlpha = 1;
      // what goes off
      fx.forEach(f => {
        const [x, y] = at(f.x, f.y), k = f.t / 0.32;
        if (f.k === 'spark') { g.globalAlpha = Math.max(0, 1 - f.t / 0.45); g.fillStyle = K.mix(HUES[f.c], '#ffffff', 0.35); const r = cell * 0.06, sx = ox + f.x * cell, sy = oy + f.y * cell; g.beginPath(); g.moveTo(sx, sy - r * 1.6); g.lineTo(sx + r, sy); g.lineTo(sx, sy + r * 1.6); g.lineTo(sx - r, sy); g.closePath(); g.fill(); }
        else if (f.k === ROW || f.k === COL || f.k === 8 || f.k === 9) {
          g.globalAlpha = (1 - k) * 0.55; g.fillStyle = '#ffffff'; const th = cell * (f.k === 9 ? 3 : 1) * (0.18 + (1 - k) * 0.4), off = (cell - th) / 2;
          if (f.k !== COL) g.fillRect(ox, y + off, cell * G.w, th);
          if (f.k !== ROW) g.fillRect(x + off, oy, th, cell * G.h);
        } else if (f.k === BOMB || f.k === PRISM) {
          g.globalAlpha = 1 - k; g.strokeStyle = '#ffffff'; g.lineWidth = cell * 0.3 * (1 - k) + 1; g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * (0.5 + k * (f.k === BOMB ? 1.2 : 3)), 0, 7); g.stroke();
        } else if (f.k === 'ice') { g.globalAlpha = 1 - k; g.strokeStyle = '#e8f6ff'; g.lineWidth = 2; K.rr(g, x - k * 6, y - k * 6, cell + k * 12, cell + k * 12, cell * 0.2); g.stroke(); }
        else if (f.k === 'pts') {
          const e = f.t / 0.8; g.globalAlpha = Math.min(1, (1 - e) * 2.5); g.font = '800 ' + Math.round(cell * (f.big ? 0.56 : 0.42)) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 3; g.strokeStyle = col.dark ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.85)'; g.strokeText(f.text, x + cell / 2, y + cell / 2 - e * cell * 0.9); g.fillStyle = f.big ? col.accent : col.text; g.fillText(f.text, x + cell / 2, y + cell / 2 - e * cell * 0.9);
        }
      });
      g.globalAlpha = 1;
      // picked and the keyboard's place
      [[sel, col.text, 2.5], [cur, col.accent, 2]].forEach(([i, c, lw]) => { if (i < 0) return; const [x, y] = at(i % G.w, (i / G.w) | 0); K.rr(g, x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); });
      if (G.mode === 'rush' && !G.go && !G.over) { g.font = '600 13px ' + col.font; g.fillStyle = col.muted; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('The clock starts with your first swap', C.w / 2, oy + cell * G.h + 6); }
    }

    F.peek = () => ({ G, busy: busy(), pending, hint, sel, spr: spr.map(s => s && [s.x, s.y]), at: i => { const r = C.el.getBoundingClientRect(); return [r.left + ox + (i % G.w + 0.5) * cell, r.top + oy + (((i / G.w) | 0) + 0.5) * cell]; } });   // for tests

    // ---- go on where it was left
    const mode = /^(level|relax|rush)$/.test(P.mode) ? P.mode : 'level';
    to(mode);
  }

  Cade.registerWidget({
    name: 'Gem Swap',
    description: 'Swap neighboring gems to line up three or more — levels without end, Relax and a 90 second Rush',
    icon: '🔷',
    tags: 'game,puzzle,match 3,gems,jewels,swap,candy,bejeweled,combo,levels,relax,rush',
    open
  });
})();
