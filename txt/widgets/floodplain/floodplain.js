/* Floodplain — read a contour map, move a few shovelfuls of earth, then let it rain.
 * Ground in decimeters, water in centimeters, both whole numbers: the rain falls the same on every device.
 * Valleys are made from a recipe (floodplain-valleys.js) by the generator below; the generator also
 * proves them (doing nothing fails, its own fix wins). Story: floodplain-story.js.
 * Rules without a page: node txt/widgets/floodplain/floodplain.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The land and the water
  // =========================================================================
  const W = 40, H = 52, N = W * H, STEPS = 420, WET = 6, DAMP = 2, ROADWET = 4;
  const LOAM = 0, ROCK = 1, SAND = 2, CLAY = 3;
  const NB = new Int32Array(N * 4);                    // neighbors: north, east, south, west (-1: the edge)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; NB[i * 4] = y ? i - W : -1; NB[i * 4 + 1] = x < W - 1 ? i + 1 : -1; NB[i * 4 + 2] = y < H - 1 ? i + W : -1; NB[i * 4 + 3] = x ? i - 1 : -1; }
  const ix = (x, y) => y * W + x, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  // Chance that is the same everywhere: integer hashing only (no Math.sin and friends)
  function seedOf(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed) {
    let a = seedOf(seed);
    const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = n => Math.floor(r() * n); r.pick = l => l[Math.floor(r() * l.length)]; r.pm = a => (r() * 2 - 1) * a;
    return r;
  }
  function h2(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  const smooth = t => t * t * (3 - 2 * t);
  function vnoise(x, y, s) { const i = Math.floor(x), j = Math.floor(y), fx = smooth(x - i), fy = smooth(y - j), a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }

  // A shovelful: this much comes out of the pit (dm) and goes onto the mound, in the same shape
  const STAMP = [[0, 0, 6], [1, 0, 4], [-1, 0, 4], [0, 1, 4], [0, -1, 4], [1, 1, 2], [1, -1, 2], [-1, 1, 2], [-1, -1, 2], [2, 0, 1], [-2, 0, 1], [0, 2, 1], [0, -2, 1]];
  // Why a shovelful may not go: → '' when it may
  function shovelNo(L, g, mat, m) {
    const [dx, dy, px, py] = m;
    if (!inside(dx, dy) || !inside(px, py)) return 'edge';
    if (L.lock[ix(dx, dy)]) return 'lock';
    if (L.lock[ix(px, py)]) return 'lock';
    if (mat[ix(dx, dy)] === ROCK) return 'rock';
    if (Math.abs(dx - px) + Math.abs(dy - py) < 3) return 'near';
    return '';
  }
  // Applies one shovelful to the ground g (and its kinds of earth): what is dug from sand makes a sand mound, loose and seeping
  function shovel(L, g, mat, soft, m) {
    if (shovelNo(L, g, mat, m)) return false;
    const [dx, dy, px, py] = m, kind = mat[ix(dx, dy)];
    STAMP.forEach(([ox, oy, a]) => { const x = dx + ox, y = dy + oy; if (!inside(x, y)) return; const i = ix(x, y); if (L.lock[i] || mat[i] === ROCK) return; g[i] -= a; });
    STAMP.forEach(([ox, oy, a]) => { const x = px + ox, y = py + oy; if (!inside(x, y)) return; const i = ix(x, y); if (L.lock[i]) return; g[i] += a; if (a >= 2) { mat[i] = kind === CLAY ? CLAY : kind === SAND ? SAND : (mat[i] === ROCK ? LOAM : mat[i] === CLAY ? CLAY : LOAM); soft[i] = kind === SAND ? 1 : 0; } });
    return true;
  }
  function ground(L, moves) {
    const g = Int16Array.from(L.h), mat = Uint8Array.from(L.mat), soft = Uint8Array.from(L.soft);
    (moves || []).forEach(m => shovel(L, g, mat, soft, m));
    return { g, mat, soft };
  }

  // ---- the sea, rising and falling in a straight-sided wave (no sine: the same on every device)
  function tide(L, t) {
    const s = L.sea; if (!s) return 0;
    const p = (t + (s.ph || 0)) % s.per, v = p < s.per / 2 ? 4 * p / s.per - 1 : 3 - 4 * p / s.per;
    return s.mean + Math.round(s.amp * v);
  }

  // The rain: plan = { moves, open: [step at which each sluice opens, or null] }
  function newSim(L, plan) {
    plan = plan || {};
    const G = ground(L, plan.moves), S = { L, plan, t: 0, g: G.g, mat: G.mat, soft: G.soft, E: new Int32Array(N), w: new Int32Array(N), dw: new Int32Array(N),
      mx: new Int32Array(N), fx: new Int32Array(N), er: new Int32Array(N), vx: new Int16Array(N), vy: new Int16Array(N),
      salt: L.salty ? new Int32Array(N) : null, ds: L.salty ? new Int32Array(N) : null, open: L.gates.map(() => -1), acc: [], out: 0, sea: 0, rain: 0 };
    for (let i = 0; i < N; i++) S.E[i] = 10 * (S.g[i] + (L.gate[i] >= 0 ? L.gates[L.gate[i]].up : 0));
    if (L.w0) for (let q = 0; q < L.w0.length; q += 2) { const i = L.w0[q]; S.w[i] = L.w0[q + 1]; S.mx[i] = 0; }
    S.rainA = L.rain.map(r => { const A = new Int32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) A[ix(x, y)] = r.cm * side(r.side, x, y); return A; });
    return S;
  }
  // how much of a rain falls here, in percent
  function side(s, x, y) {
    if (s === 'w') return 100 - Math.floor(85 * x / (W - 1));
    if (s === 'e') return 15 + Math.floor(85 * x / (W - 1));
    if (s === 'n') return 100 - Math.floor(80 * y / (H - 1));
    return 100;
  }
  function openGate(S, k) {
    const L = S.L; if (S.open[k] >= 0) return;
    S.open[k] = S.t;
    L.gates[k].c.forEach(i => { S.E[i] -= 10 * L.gates[k].up; });
  }
  const F5 = new Int32Array(5);
  function step(S) {
    const L = S.L, t = S.t, w = S.w, dw = S.dw, E = S.E, g = S.g, salt = S.salt, ds = S.ds, plan = S.plan;
    if (plan.open) for (let k = 0; k < L.gates.length; k++) if (S.open[k] < 0 && plan.open[k] != null && t >= plan.open[k]) openGate(S, k);
    // water in: rain, rivers coming in at the edge, springs
    for (let r = 0; r < L.rain.length; r++) {
      const R = L.rain[r]; if (t < R.t0 || t >= R.t1) continue;
      const A = S.rainA[r], D = 100 * (R.t1 - R.t0), a = t - R.t0;
      for (let i = 0; i < N; i++) { if (!A[i]) continue; const o = (i * 7919) % D, add = Math.floor((A[i] * (a + 1) + o) / D) - Math.floor((A[i] * a + o) / D); if (add) { w[i] += add; S.rain += add; } }
    }
    const feeds = L.ins.concat(L.springs);
    for (let k = 0; k < feeds.length; k++) {
      const f = feeds[k], t0 = f.t0 || 0, t1 = f.t1 || STEPS; if (t < t0 || t >= t1) continue;
      const T = t1 - t0, a = t - t0;
      let rate = f.r * 100;                                // thousandths of a cm per step
      if (f.shape === 'rise') rate = Math.floor(f.r * 200 * a / T);
      else if (f.shape === 'hump') rate = Math.floor(f.r * 200 * (a < T / 2 ? a : T - a) * 2 / T);
      S.acc[k] = (S.acc[k] || 0) + rate;
      let n = Math.floor(S.acc[k] / 1000); if (!n) continue;
      S.acc[k] -= n * 1000;
      const c = f.c, base = Math.floor(n / c.length); let rest = n - base * c.length;
      for (let q = 0; q < c.length; q++) { const i = c[(q + t) % c.length], add = base + (rest > 0 ? 1 : 0); rest--; if (!add) continue; w[i] += add; if (salt && f.salt) salt[i] += add * f.salt; }
    }
    // water out: to every lower neighbor a fifth of the difference, at least a drop to the lowest one
    const sea = L.sea, so = sea ? tide(L, t) : 0, bottom = (H - 1) * W, cap = L.cap;
    for (let i = 0; i < N; i++) {
      const wi = w[i];
      if (wi <= 0) { if (sea && i >= bottom) { const d = so - E[i]; if (d >= 5) { const f = (d / 5) | 0; dw[i] += f; S.sea += f; } } S.vx[i] = 0; S.vy[i] = 0; continue; }
      const si = E[i] + wi; let sum = 0, best = 0, bk = -1;
      F5[0] = F5[1] = F5[2] = F5[3] = F5[4] = 0;
      for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j < 0) continue; const d = si - E[j] - w[j]; if (d > 0) { const f = (d / 5) | 0; F5[k] = f; sum += f; if (d > best) { best = d; bk = k; } } }
      if (i >= bottom) {
        const o = sea ? so : E[i] - 30, d = si - o;
        if (d > 0) { const f = (d / 5) | 0; F5[4] = f; sum += f; if (d > best) { best = d; bk = 4; } }
        else if (d <= -5) { const f = (-d / 5) | 0; dw[i] += f; S.sea += f; }
      }
      if (!sum) { if (best < 2) { S.vx[i] = 0; S.vy[i] = 0; continue; } F5[bk] = 1; sum = 1; }
      const lim = wi > 2 ? ((wi * 2 + 4) / 5) | 0 : wi, most = cap[i] && cap[i] < lim ? cap[i] : lim;
      if (sum > most) { let s2 = 0; for (let k = 0; k < 5; k++) { F5[k] = Math.floor(F5[k] * most / sum); s2 += F5[k]; } sum = s2; if (!sum) { F5[bk] = 1; sum = 1; } }
      dw[i] -= sum; S.fx[i] += sum;
      let sl = 0; const sa = salt ? salt[i] : 0;
      for (let k = 0; k < 4; k++) { const f = F5[k]; if (!f) continue; const j = NB[i * 4 + k]; dw[j] += f; if (sa) { const m = Math.floor(sa * f / wi); ds[j] += m; sl += m; } }
      if (F5[4]) { S.out += F5[4]; if (sa) sl += Math.floor(sa * F5[4] / wi); }
      if (sl) ds[i] -= sl;
      S.vx[i] = F5[1] - F5[3]; S.vy[i] = F5[2] - F5[0] + F5[4];
      if (S.soft[i] && sum >= 2 && g[i] > L.floor[i]) S.er[i] += sum;
    }
    for (let i = 0; i < N; i++) {
      if (dw[i]) { w[i] += dw[i]; dw[i] = 0; }
      if (salt && ds[i]) { salt[i] += ds[i]; ds[i] = 0; if (salt[i] < 0) salt[i] = 0; }
      if (w[i] > 0 && S.mat[i] === SAND && ((t + i) & 3) === 0) w[i]--;
      if (w[i] > S.mx[i]) S.mx[i] = w[i];
      if (S.er[i] >= 24) { S.er[i] -= 24; if (g[i] > L.floor[i]) { g[i]--; E[i] -= 10; } }
    }
    S.t++;
  }
  function run(L, plan, until) { const S = newSim(L, plan), end = until || STEPS; while (S.t < end) step(S); return S; }

  // =========================================================================
  // What got wet, and what got enough
  // =========================================================================
  function judge(L, S) {
    const out = [];
    let win = true, damp = false;
    const mx = c => c.reduce((m, i) => Math.max(m, S.mx[i]), 0), avg = c => Math.floor(c.reduce((s, i) => s + S.w[i], 0) / c.length);
    L.objs.forEach((o, k) => {
      let ok = true, v = 0, why = '';
      if (o.t === 'house' || o.t === 'barrow') { v = mx(o.c); ok = v < WET; if (v >= DAMP) damp = true; why = ok ? '' : 'wet'; }
      else if (o.t === 'road') { v = mx(o.c); ok = v < ROADWET; why = ok ? '' : 'over'; }
      else if (o.t === 'field' || o.t === 'pond') {
        v = avg(o.c); const top = mx(o.c);
        if (v < o.need) { ok = false; why = 'dry'; }
        if (o.drown && top > o.drown) { ok = false; why = 'drowned'; }
        if (S.salt && o.t === 'field') { const s = o.c.reduce((a, i) => a + S.salt[i], 0); if (s > (o.salt || 40)) { ok = false; why = 'salt'; } }
      } else if (o.t === 'mill') { v = S.fx[o.c[0]]; ok = v >= o.need; why = ok ? '' : 'still'; }
      else if (o.t === 'down') { v = S.out; ok = v >= o.need && (!o.most || v <= o.most); why = ok ? '' : v < o.need ? 'short' : 'flood'; }
      else return;
      if (!ok && !o.any) win = false;
      out.push({ k, t: o.t, ok, v, why, any: o.any || '' });
    });
    // of a group ("any"), one is enough
    const groups = {}; out.forEach(r => { if (r.any) (groups[r.any] = groups[r.any] || []).push(r); });
    Object.keys(groups).forEach(gk => { if (!groups[gk].some(r => r.ok)) win = false; });
    return { win, damp, items: out };
  }
  // ★ won, ★ in fewer shovelfuls than allowed, ★ nobody even damp
  const medals = (j, used, L) => (j.win ? 1 + (used <= L.par ? 1 : 0) + (j.damp ? 0 : 1) : 0);

  // =========================================================================
  // Making a valley: terrain from a recipe, then its puzzle, proved by two rains
  // =========================================================================
  // Regions, from the headwaters to the sea: floor at the top and bottom (dm), how steep the sides, how much it winds
  const STYLE = [null,
    { top: 360, bot: 250, wall: 4.2, wind: 5, rough: 12, rock: 0.3, sand: 0 },
    { top: 300, bot: 190, wall: 5.0, wind: 6, rough: 8, rock: 0.12, sand: 0, steps: 6 },
    { top: 240, bot: 150, wall: 6.0, wind: 4, rough: 8, rock: 0.2, sand: 0.35, clay: 0.25 },
    { top: 190, bot: 120, wall: 3.6, wind: 6, rough: 7, rock: 0.05, sand: 0.15, clay: 0.15 },
    { top: 130, bot: 85, wall: 2.6, wind: 10, rough: 5, rock: 0, sand: 0.2, clay: 0.2 },
    { top: 90, bot: 55, wall: 2.0, wind: 8, rough: 4, rock: 0, sand: 0.15, clay: 0.3 },
    { top: 60, bot: 22, wall: 1.6, wind: 9, rough: 3, rock: 0, sand: 0.3, clay: 0.15 }];

  function blank() {
    return { h: new Int16Array(N), mat: new Uint8Array(N), soft: new Uint8Array(N), floor: new Int16Array(N), lock: new Uint8Array(N), gate: new Int8Array(N).fill(-1), cap: new Int16Array(N),
      gates: [], objs: [], rain: [], ins: [], springs: [], sea: null, lakes: [], w0: null, salty: false, marks: [], trees: [], shovels: 5, par: 5 };
  }

  // The shape of the land before anything is placed on it. → G, the work bench of the generator
  function land(R, k) {
    const st = STYLE[R.st], r = rnd('fp:' + R.seed + ':' + k), s = seedOf(R.seed + ':' + k) & 0xffff;
    const G = { R, st, r, s, hf: new Float64Array(N), L: blank(), fix: { dig: [], pile: [] }, zones: {}, slope: new Float64Array(H).fill(1), wallm: new Float64Array(H).fill(1), bands: [], flip: r() < 0.5 ? 1 : -1 };
    // where the river runs: a few points, joined smoothly
    const pts = [0, 10, 20, 31, 41, 51].map((y, i) => [y, K.clamp(20 + (i ? r.pm(st.wind) : r.pm(st.wind * 0.4)), 8, 31)]);
    if (R.cx) R.cx.forEach((x, i) => { if (x != null) pts[i][1] = x; });
    G.c = y => { let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++; const a = pts[Math.max(0, i - 1)][1], b = pts[i][1], c = pts[i + 1][1], d = pts[Math.min(pts.length - 1, i + 2)][1], t = (y - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    // bands: one per motif, top to bottom
    const ms = R.m || [], top = 3, bot = 49, each = (bot - top) / Math.max(1, ms.length);
    ms.forEach((m, i) => { const b = { y0: Math.round(top + each * i), y1: Math.round(top + each * (i + 1)), m, side: m[1] && m[1].side ? m[1].side : (i % 2 ? -G.flip : G.flip) }; G.bands.push(b); const pre = PRE[m[0]]; if (pre) pre(G, b, m[1] || {}); });
    // the floor of the valley, falling downstream (some bands flatter: there water stands)
    const fl = new Float64Array(H), drop = (st.top - st.bot) / (H - 1);
    fl[0] = st.top; for (let y = 1; y < H; y++) fl[y] = fl[y - 1] - drop * (G.slope[y - 1] + G.slope[y]) / 2;
    G.fl = y => fl[K.clamp(Math.round(y), 0, H - 1)];
    for (let y = 0; y < H; y++) {
      const c = G.c(y);
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x - c), i = ix(x, y), wall = st.wall * G.wallm[y];
        let v = fl[y] + wall * d * d / (d + 4);
        if (d < 1.6) v -= (1.6 - d) * 3;
        const rough = Math.min(1, d / 5);
        v += rough * (st.rough * (vnoise(x / 9, y / 9, s) - 0.5) * 2 + 3 * (vnoise(x / 3.5, y / 3.5, s + 7) - 0.5) * 2);
        if (st.steps && d > 3) { const q = st.steps * 10 / 10; v = Math.floor(v / q) * q + Math.min(q, (v % q) * 0.25); }
        G.hf[i] = v;
        if (st.rock && d > 7 && vnoise(x / 6, y / 6, s + 3) > 1 - st.rock) G.L.mat[i] = ROCK;
        else if (st.sand && d < 6 && vnoise(x / 5, y / 5, s + 11) < st.sand) G.L.mat[i] = SAND;
        else if (st.clay && vnoise(x / 5, y / 5, s + 13) < st.clay) G.L.mat[i] = CLAY;
      }
    }
    drain(G.hf, 0.4);
    G.bands.forEach(b => { const f = CUT[b.m[0]]; if (f) f(G, b, b.m[1] || {}); });
    return G;
  }

  // Fills every hollow the noise made, so that all water finds the bottom edge (a priority flood from there)
  function drain(hf, rise) {
    const heap = [], seen = new Uint8Array(N);
    const push = i => { heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (hf[heap[p]] <= hf[heap[k]]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && hf[heap[a]] < hf[heap[m]]) m = a; if (b < heap.length && hf[heap[b]] < hf[heap[m]]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (let x = 0; x < W; x++) { const i = ix(x, H - 1); seen[i] = 1; push(i); }
    while (heap.length) { const i = pop(); for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j < 0 || seen[j]) continue; seen[j] = 1; if (hf[j] < hf[i] + rise) hf[j] = hf[i] + rise; push(j); } }
  }
  // Lakes that are there before the storm: from a seed, fill up to where it would spill. → [cell, cm, …]
  function fillLakes(L) {
    if (!L.lakes.length) return null;
    const E = new Float64Array(N); for (let i = 0; i < N; i++) E[i] = 10 * L.h[i] + (L.gate[i] >= 0 ? 10 * L.gates[L.gate[i]].up : 0);
    const F = Float64Array.from(E); drain(F, 0);
    const out = [], have = new Set();
    L.lakes.forEach(seed => {
      if (F[seed] <= E[seed] || have.has(seed)) return;
      const lv = F[seed], todo = [seed]; have.add(seed);
      while (todo.length) { const i = todo.pop(); const d = lv - 2 - E[i]; if (d > 0 && !L.lock[i]) out.push(i, d); for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j >= 0 && !have.has(j) && F[j] === lv && F[j] > E[j]) { have.add(j); todo.push(j); } } }
    });
    return out.length ? out : null;
  }
  // ---- helpers for carving
  const bump = (d, r) => (d >= r ? 0 : (1 - d * d / (r * r)) * (1 - d * d / (r * r)));
  function each(G, x0, y0, x1, y1, fn) { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) fn(x, y, ix(x, y)); }
  const cl = x => K.clamp(Math.round(x), 1, W - 2);
  function plot(G, x, y, w, h, who, o) {                 // a rice field: flat, with a low bund all round
    const c = [], ring = [];
    x = K.clamp(Math.round(x), 1, W - 1 - w); y = K.clamp(Math.round(y), 1, H - 1 - h);
    let lo = 1e9; each(G, x, y, x + w - 1, y + h - 1, (a, b, i) => { lo = Math.min(lo, G.hf[i]); });
    each(G, x, y, x + w - 1, y + h - 1, (a, b, i) => { G.hf[i] = lo; c.push(i); G.L.lock[i] = 1; if (G.L.mat[i] === ROCK) G.L.mat[i] = LOAM; });
    each(G, x - 1, y - 1, x + w, y + h, (a, b, i) => { if (c.includes(i)) return; ring.push(i); if (G.hf[i] < lo + 1.2) G.hf[i] = lo + 1.2; });
    const f = Object.assign({ t: 'field', c, ring, who: who || '', need: 0, drown: 0 }, o || {});
    G.L.objs.push(f);
    return f;
  }
  // A shallow dip that holds `deep` dm below the lowest point of its rim
  function dip(G, x, y, r, deep, notch) {
    const c = G.hf[ix(cl(x), K.clamp(Math.round(y), 0, H - 1))], lf = c - deep * 0.5;
    let low = -1, lv = 1e9;
    each(G, x - r - 1.3, y - r - 1.3, x + r + 1.3, y + r + 1.3, (a, b, i) => {
      const d = Math.sqrt((a - x) * (a - x) + (b - y) * (b - y));
      const tx = x + Math.sign(G.c(y) - x) * r * 0.7, ty = y + r * 0.7, td = (a - tx) * (a - tx) + (b - ty) * (b - ty);
      if (d < r) G.hf[i] = lf + d * 0.25; else if (d < r + 1.3) { if (td < lv && d < r + 0.8) { lv = td; low = i; } G.hf[i] = Math.max(G.hf[i], lf + deep); }
    });
    if (low >= 0 && notch != null) G.hf[low] = lf + notch;
    return low;
  }
  function zone(G, name, x0, y0, x1, y1) { const z = G.zones[name] = G.zones[name] || []; each(G, x0, y0, x1, y1, (x, y, i) => { if (!z.includes(i)) z.push(i); }); return z; }
  function spot(G, x, y, why) { G.L.marks.push({ i: ix(cl(x), K.clamp(Math.round(y), 0, H - 1)), why: why || '' }); }

  // ---- motifs. PRE: before the floor is made (flatter, broader). CUT: carving, fields, the fix.
  const PRE = {
    tarn(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.wallm[y] = 0.35; } for (let y = b.y0; y < b.y0 + (b.y1 - b.y0) * 0.5; y++) G.slope[y] = 0.4; },
    levee(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.25; G.wallm[y] = 0.55; } },
    bowl(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.75; },
    notch(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.8; },
    sluice(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.5; for (let y = b.y0; y < b.y0 + (b.y1 - b.y0) * 0.5; y++) G.slope[y] = 0.3; },
    polder(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.3; G.wallm[y] = 0.4; } },
    road(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.5; G.wallm[y] = 0.6; } }
  };
  const CUT = {
    // A tarn behind a ridge with two saddles: water goes over the lower one. Village below that one, fields below the other.
    tarn(G, b, o) {
      const yr = Math.round(b.y0 + (b.y1 - b.y0) * (o.at || 0.5)), cx = G.c(yr), s = b.side, off = o.off || 6;
      const xa = cl(cx + s * off), xb = cl(cx - s * off), base = G.fl(yr), crest = base + (o.crest || 18), sa = o.sa || 9, sb = sa - (o.gap || 4);
      const ridge = x => crest - sa * bump(Math.abs(x - xa), 2.8) - sb * bump(Math.abs(x - xb), 2.8);
      const sad = [[xa, crest - sa], [xb, crest - sb]];
      // the tarn itself
      each(G, cx - 9, yr - 10, cx + 9, yr - 1, (x, y, i) => { const d = Math.sqrt((x - cx) * (x - cx) * 0.5 + (y - yr + 4) * (y - yr + 4)); G.hf[i] = Math.min(G.hf[i], base + 4 + d * 1.2 - (o.deep || 6) * bump(d, 6)); });
      each(G, 0, yr - 4, W - 1, yr + 4, (x, y, i) => {
        const dy = y - yr, v = ridge(x) - 3.2 * dy * dy;
        if (dy === 0 && Math.abs(x - cx) <= off + 4) G.hf[i] = v; else G.hf[i] = Math.max(G.hf[i], v);
        if (dy < 0) sad.forEach(([xs, h]) => { const e = Math.abs(x - xs); if (e < 2.6) G.hf[i] = Math.min(G.hf[i], h + e * 0.8 - 1.2 * -dy); });
      });
      G.L.lakes.push(ix(cl(cx), yr - 4));
      // gullies from the saddles down to the river
      [[xa, 1], [xb, 0]].forEach(([xs]) => { for (let k = 1; k <= 8; k++) { const y = yr + 1 + k, x = xs + (G.c(y) - xs) * k / 10; each(G, x - 2, y, x + 2, y, (a, bb, i) => { const d = Math.abs(a - x); G.hf[i] = Math.min(G.hf[i], crest - sb - 3 - k * 2.6 + d * 1.6); }); } });
      if (o.rock === 'b') each(G, xb - 1, yr - 1, xb + 1, yr + 1, (x, y, i) => { G.L.mat[i] = ROCK; });
      if (o.rock === 'a') each(G, xa - 1, yr - 1, xa + 1, yr + 1, (x, y, i) => { G.L.mat[i] = ROCK; });
      spot(G, xa, yr, 'saddle'); spot(G, xb, yr, 'saddle');
      const vx = xa + (G.c(yr + 5) - xa) * 0.3, vy = yr + 5;
      dip(G, vx, vy, o.vr || 3.2, o.vd || 3, o.notch == null ? 0.2 : o.notch);
      zone(G, 'village', vx - 3, vy - 3, vx + 3, vy + 3);
      const fy = yr + 3 + (o.fy || 0), fx = xb + (G.c(fy) - xb) * 0.25;
      if (!o.nofield) plot(G, fx - 1, fy, o.fw || 3, o.fh || 2, o.who);
      const n = o.n || 1, dig = o.rock === 'b' ? [] : [[xb, yr]], pile = [[xa, yr]];
      for (let q = 1; q < n; q++) { dig.push([xb, yr]); pile.push([xa + (q % 2 ? 1 : -1), yr]); }
      if (o.rock === 'b') pile.push([xa, yr]);
      G.fix.dig.push(...dig); G.fix.pile.push(...pile);
    },
    // A river that backs up behind narrows and spills through a gap in its bank onto a low flat
    levee(G, b, o) {
      const s = b.side, y1 = b.y1, yg = Math.round(b.y0 + (b.y1 - b.y0) * 0.45), gw = o.gw || 1;
      for (let y = b.y0; y < y1; y++) {
        const c = G.c(y), base = G.fl(y);
        for (let x = 0; x < W; x++) {
          const e = s * (x - c), i = ix(x, y);
          if (e >= 3 && e <= 10) G.hf[i] = Math.min(G.hf[i], base + 3 + (e - 3) * 0.5);
          if (e > 1.4 && e < 3) { const gap = Math.abs(y - yg) <= gw - 1 + 0.01; G.hf[i] = Math.max(G.hf[i], base + (gap ? (o.low || 2) : 13)); }
        }
      }
      // the narrows
      const cy = G.c(y1), base = G.fl(y1);
      each(G, 0, y1 - 1, W - 1, y1 + 1, (x, y, i) => { const d = Math.abs(x - cy), v = base + 14 - (d < 1.2 ? (o.choke || 9) : 0) - Math.abs(y - y1) * 3; if (d < 9) G.hf[i] = Math.max(G.hf[i], v); });
      spot(G, G.c(yg) + s * 2, yg, 'gap'); spot(G, cy, y1, 'narrows');
      zone(G, 'village', Math.min(G.c(yg) + s * 4, G.c(yg) + s * 9), b.y0 + 1, Math.max(G.c(yg) + s * 4, G.c(yg) + s * 9), y1 - 2);
      const pile = [[cl(G.c(yg) + s * 2), yg]];
      for (let q = 1; q < (o.n || 1); q++) pile.push([cl(G.c(yg + q) + s * 2), yg + q]);
      G.fix.pile.push(...pile);
      if (o.field) plot(G, G.c(b.y0 + 2) - s * 6 - 1, b.y0 + 2, 3, 2, o.who);
    },
    // A hollow on a bench with houses in it: rain gathers there. Cut its rim on the low side.
    bowl(G, b, o) {
      const s = b.side, ym = Math.round((b.y0 + b.y1) / 2), cx = G.c(ym) + s * (o.off || 9), r = o.r || 3.4;
      let lb = 0, n = 0; each(G, cx - r, ym - r, cx + r, ym + r, (x, y, i) => { lb += G.hf[i]; n++; }); lb /= n;
      each(G, cx - r - 2, ym - r - 2, cx + r + 2, ym + r + 2, (x, y, i) => {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - ym) * (y - ym));
        if (d < r) G.hf[i] = lb - (o.deep || 5) * (1 - d * d / (r * r)) + 1;
        else if (d < r + 1.6) G.hf[i] = Math.max(G.hf[i], lb + 3);
      });
      zone(G, 'village', cx - r + 0.5, ym - r + 0.5, cx + r - 0.5, ym + r - 0.5);
      // the rim, where it is closest to the river and lower down: there it is cut
      const rx = cl(cx - s * (r + 0.8)), ry = K.clamp(Math.round(ym + r * 0.5), 0, H - 1);
      spot(G, rx, ry, 'rim');
      for (let q = 0; q < (o.n || 1); q++) G.fix.dig.push([rx, ry]);
      if (o.field) plot(G, G.c(b.y1 - 2) - s * 6 - 1, b.y1 - 3, 3, 2, o.who);
    },
    // Fields on a bench; behind a low ridge, a gully that carries the hillside's water past them.
    notch(G, b, o) {
      const s = b.side, yA = b.y0 + 1, yB = b.y1 - 1, off = o.off || 6;
      for (let y = yA; y <= yB; y++) {
        const c = G.c(y), bench = G.fl(y) + 9;
        for (let x = 0; x < W; x++) {
          const e = s * (x - c), i = ix(x, y);
          if (e >= off - 2 && e <= off + 3) G.hf[i] = bench - (e - off) * 0.3;               // the bench
          if (e > off + 3 && e < off + 5) G.hf[i] = Math.max(G.hf[i], bench + 7 + (o.rise || 0)); // the ridge
          if (e >= off + 5 && e <= off + 8) G.hf[i] = Math.min(G.hf[i], bench + 3 + Math.abs(e - off - 6.5) * 1.2 + (yB - y) * 0.4); // the gully
        }
      }
      // where the gully ends: back to the river below the bench
      each(G, 0, yB + 1, W - 1, yB + 3, (x, y, i) => { const c = G.c(y), e = s * (x - c); if (e > 1 && e < off + 8) G.hf[i] = Math.min(G.hf[i], G.fl(y) + 2 + e * 0.6); });
      if (o.soft) each(G, 0, yA, W - 1, yB, (x, y, i) => { const e = s * (x - G.c(y)); if (e > off + 3 && e < off + 5) { G.L.soft[i] = 1; G.L.mat[i] = SAND; } });
      const ym = Math.round((yA + yB) / 2), nx = cl(G.c(ym) + s * (off + 4));
      spot(G, nx, ym, 'ridge');
      for (let q = 0; q < (o.n || 1); q++) G.fix.dig.push([nx, ym + (q ? (q % 2 ? 1 : -1) * Math.ceil(q / 2) : 0)]);
      if (o.spring) G.L.springs.push({ c: [ix(cl(G.c(yA) + s * (off + 6)), yA)], r: o.spring, salt: o.salt ? 1 : 0 });
      plot(G, G.c(ym) + s * off - 1, ym - 1, 3, 2, o.who);
      if (o.two) plot(G, G.c(ym + 3) + s * off - 1, ym + 2, 3, 2, o.who2 || o.who);
      zone(G, 'village', G.c(yB + 2) + s * (off + 4) - 2, yB + 1, G.c(yB + 2) + s * (off + 4) + 2, yB + 3);
    },
    // A pond behind a dam with a sluice: open it once, at the right time
    sluice(G, b, o) {
      const yd = Math.round(b.y0 + (b.y1 - b.y0) * 0.45), cx = G.c(yd), base = G.fl(yd), crest = base + (o.crest || 16);
      each(G, 0, yd - 2, W - 1, yd + 2, (x, y, i) => { const v = crest - 4 * (y - yd) * (y - yd); if (Math.abs(x - cx) < 12) G.hf[i] = y === yd ? Math.max(v, G.hf[i] > v + 8 ? G.hf[i] : v) : Math.max(G.hf[i], v); });
      const g = { c: [ix(cl(cx), yd)], up: 0, x: cl(cx), y: yd }, low = base - 2;
      G.hf[g.c[0]] = low; g.up = Math.round(crest - low + 2);
      G.L.gates.push(g); G.L.gate[g.c[0]] = G.L.gates.length - 1; G.L.lock[g.c[0]] = 1;
      G.L.objs.push({ t: 'sluice', c: g.c, k: G.L.gates.length - 1 });
      plot(G, cx + b.side * 3 - 1, yd + 4, 3, 2, o.who);
      if (o.two) plot(G, cx - b.side * 4 - 1, yd + 6, 3, 2, o.who2 || o.who);
      zone(G, 'village', cx - 6, yd + 3, cx + 6, Math.min(b.y1 + 2, H - 2));
      G.fix.open = G.fix.open || []; G.fix.open[G.L.gates.length - 1] = o.when == null ? 'auto' : o.when;
    },
    // Low land behind an old dike along the river, with a crack in it
    polder(G, b, o) {
      const s = b.side, yc = Math.round((b.y0 + b.y1) / 2);
      for (let y = b.y0; y <= b.y1; y++) {
        const c = G.c(y), base = G.fl(y);
        for (let x = 0; x < W; x++) {
          const e = s * (x - c), i = ix(x, y);
          if (e >= 4 && e <= 13) G.hf[i] = Math.min(G.hf[i], base - 2 + (e - 4) * 0.25);
          if (e > 2 && e < 4) { G.hf[i] = Math.max(G.hf[i], base + 12); G.L.soft[i] = 0; }
        }
      }
      const cx = cl(G.c(yc) + s * 3), ci = ix(cx, yc);
      G.hf[ci] = G.fl(yc) + (o.crack || 5); G.L.soft[ci] = 1; G.L.floor[ci] = Math.round(G.fl(yc) - 4);
      G.L.objs.push({ t: 'crack', c: [ci] });
      const dike = []; for (let y = b.y0; y <= b.y1; y++) { const x = cl(G.c(y) + s * 3); dike.push(ix(x, y)); }
      G.L.objs.push({ t: 'dike', c: dike });
      // the narrows below, which make the river rise
      const y1 = Math.min(H - 2, b.y1 + 1), cy = G.c(y1);
      each(G, 0, y1, W - 1, y1 + 1, (x, y, i) => { const d = Math.abs(x - cy); if (d < 14) G.hf[i] = Math.max(G.hf[i], G.fl(y1) + 13 - (d < 1.5 ? (o.choke || 8) : 0)); });
      zone(G, 'village', G.c(yc) + s * 6 - 3, b.y0 + 1, G.c(yc) + s * 6 + 3, b.y1 - 1);
      G.fix.pile.push([cx, yc]);
      if (o.field) plot(G, G.c(yc) + s * 10 - 1, yc + 2, 3, 2, o.who);
    },
    // A road on a bank across the valley; the river goes under it through a culvert that is too small
    road(G, b, o) {
      const yr = Math.round(b.y0 + (b.y1 - b.y0) * 0.7), c = [], cx = cl(G.c(yr));
      let top = -1e9; for (let x = 0; x < W; x++) { const i = ix(x, yr); if (Math.abs(x - cx) < 14) top = Math.max(top, Math.min(G.hf[i], G.fl(yr) + 20)); }
      for (let x = 0; x < W; x++) { const i = ix(x, yr); G.hf[i] = Math.max(G.hf[i], Math.min(top + 2, G.fl(yr) + (o.bank || 10))); c.push(i); G.L.lock[i] = 1; }
      const cv = ix(cx, yr); G.hf[cv] = G.fl(yr) - 2; G.L.cap[cv] = o.cap || 6;
      G.L.objs.push({ t: 'road', c: c.filter(i => i !== cv) }, { t: 'culvert', c: [cv] });
      // a meadow beside the river above the road, closed but for one mouth: dam the mouth and it holds the water back
      const s = b.side, ym = Math.round((b.y0 + yr) / 2);
      for (let y = b.y0 + 1; y < yr - 2; y++) { const cc = G.c(y); for (let x = 0; x < W; x++) { const e = s * (x - cc), i = ix(x, y); if (e >= 3 && e <= 10) G.hf[i] = Math.min(G.hf[i], G.fl(ym) + 1 + (e - 3) * 0.4); } }
      const mx = cl(G.c(yr - 3) + s * 5);
      each(G, 0, yr - 3, W - 1, yr - 2, (x, y, i) => { const e = s * (x - G.c(y)); if (e >= 2 && e <= 11) G.hf[i] = Math.max(G.hf[i], G.fl(ym) + 9 - (Math.abs(x - mx) < 1.5 ? 8 : 0)); });
      spot(G, mx, yr - 3, 'mouth');
      if (o.field) plot(G, G.c(ym) + s * 7 - 1, ym, 3, 2, o.who);
      G.fix.pile.push([mx, yr - 3]);
    },
    // A low saddle of the river toward the village: pile it up (and nothing else to do; earth comes from anywhere)
    bank(G, b, o) {
      const s = b.side, ym = Math.round((b.y0 + b.y1) / 2);
      for (let y = b.y0; y <= b.y1; y++) { const c = G.c(y); for (let x = 0; x < W; x++) { const e = s * (x - c), i = ix(x, y); if (e > 1.5 && e < 3.2) G.hf[i] = Math.max(G.hf[i], G.fl(y) + (Math.abs(y - ym) < 1 ? 3 : 11)); if (e >= 3.2 && e < 9) G.hf[i] = Math.min(G.hf[i], G.fl(y) + 2 + (e - 3) * 0.6); } }
      zone(G, 'village', G.c(ym) + s * 4 - 2, b.y0, G.c(ym) + s * 8 + 2, b.y1);
      G.fix.pile.push([cl(G.c(ym) + s * 2), ym]);
    }
  };

  // Places to dig without harm, or to dump: high and dry, far from anything that matters
  function spare(G, S0, want, near) {
    const L = G.L, used = new Set(); let best = null, bd = -1e9;
    const busy = new Set(); L.objs.forEach(o => o.c.forEach(i => busy.add(i)));
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = ix(x, y); if (L.lock[i] || L.mat[i] === ROCK || S0.mx[i] > 0 || used.has(i)) continue;
      let ok = true; for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3; dx++) { if (!inside(x + dx, y + dy)) continue; const j = ix(x + dx, y + dy); if (busy.has(j) || S0.mx[j] > 0) { ok = false; break; } }
      if (!ok) continue;
      const d = near ? Math.abs(x - near[0]) + Math.abs(y - near[1]) : 0, sc = -d + (want === 'dig' ? G.hf[i] * 0.02 : 0) + h2(x, y, G.s) * 2;
      if (sc > bd) { bd = sc; best = [x, y]; }
    }
    return best;
  }

  // The whole making of a valley, in slices (a generator: yields while it rains). → level or null
  let why = 0, last = null; const no = n => { why = n; return null; };
  function* making(R, k) {
    const G = land(R, k), L = G.L, st = G.st;
    for (let i = 0; i < N; i++) { L.h[i] = Math.round(G.hf[i]); if (!L.floor[i]) L.floor[i] = L.h[i] - 8; }
    L.st = R.st; L.name = R.name || ''; L.id = R.id || ''; L.k = k;
    // weather: rain over the land, the river coming in at the top
    const wet = R.rain || 10;
    L.rain = R.rains ? R.rains.map(x => ({ t0: x[0], t1: x[1], cm: x[2], side: x[3] || 'all' })) : [{ t0: 0, t1: 220, cm: wet, side: 'all' }];
    const c0 = cl(G.c(0)), inflow = R.inflow == null ? 14 : R.inflow;
    if (inflow) L.ins.push({ c: [c0 - 1, c0, c0 + 1].map(x => ix(x, 0)), r: inflow * 10, t0: 0, t1: R.melt ? 420 : 300, shape: R.melt ? 'rise' : 'hump' });
    if (R.sea) L.sea = { mean: Math.round(10 * (st.bot + R.sea[0])), amp: R.sea[1] * 10, per: R.sea[2] || 200, ph: R.sea[3] || 0 };
    L.salty = L.springs.some(f => f.salt) || !!R.salt;
    if (R.salt) { const y = R.salt[1], x = cl(G.c(y) + R.salt[0]); L.springs.push({ c: [ix(x, y)], r: R.salt[2] || 8, salt: 1 }); L.objs.push({ t: 'spring', c: [ix(x, y)], salt: 1 }); L.salty = true; }
    L.springs.forEach(f => { if (!L.objs.some(o => o.t === 'spring' && o.c[0] === f.c[0])) L.objs.push({ t: 'spring', c: f.c.slice(), salt: f.salt || 0 }); });
    if (R.barrow) { const [dx, y] = R.barrow, x = cl(G.c(y) + dx), c = []; each(G, x - 1, y - 1, x + 1, y + 1, (a, b, i) => { c.push(i); L.lock[i] = 1; L.h[i] = Math.max(L.h[i], Math.round(G.hf[ix(x, y)]) + 4 - (a !== x || b !== y ? 2 : 0)); }); L.objs.push({ t: 'barrow', c }); }
    if (R.pond) { const [dx, y] = R.pond, x = cl(G.c(y) + dx), c = []; let lo = 1e9; each(G, x - 1, y - 1, x + 1, y, (a, b, i) => { lo = Math.min(lo, L.h[i]); }); each(G, x - 1, y - 1, x + 1, y, (a, b, i) => { c.push(i); L.lock[i] = 1; L.h[i] = lo - 3; }); each(G, x - 2, y - 2, x + 2, y + 1, (a, b, i) => { if (!c.includes(i)) L.h[i] = Math.max(L.h[i], lo + 1); }); L.objs.push({ t: 'pond', c, need: 0 }); }
    L.w0 = fillLakes(L);
    yield 0;
    // two rains: with nothing done, and with the fix
    const B = newSim(L, {}); while (B.t < STEPS) { step(B); if (B.t % 140 === 0) yield 1; }
    const fix = { dig: G.fix.dig.slice(), pile: G.fix.pile.slice() };
    while (fix.dig.length < fix.pile.length) { const p = spare(G, B, 'dig', fix.pile[fix.dig.length]); if (!p) return no(1); fix.dig.push(p); }
    while (fix.pile.length < fix.dig.length) { const p = spare(G, B, 'pile', fix.dig[fix.pile.length]); if (!p) return no(2); fix.pile.push(p); }
    const moves = fix.dig.map((d, q) => [d[0], d[1], fix.pile[q][0], fix.pile[q][1]]);
    let open = null;
    if (G.fix.open) open = G.fix.open.map(w => (w === 'auto' ? 230 : w));
    const plan = { moves, open };
    if (moves.some(m => shovelNo(L, L.h, L.mat, m))) return no(3);
    const X = newSim(L, plan); while (X.t < STEPS) { step(X); if (X.t % 140 === 0) yield 1; }
    last = { L, B, X, plan };
    const fg = ground(L, moves).g, touched = new Set(); moves.forEach(m => STAMP.forEach(([ox, oy]) => { [[m[0], m[1]], [m[2], m[3]]].forEach(([a, b]) => { if (inside(a + ox, b + oy)) touched.add(ix(a + ox, b + oy)); }); }));
    // houses: where the plain rain floods and the fixed one leaves dry
    const free = i => !L.lock[i] && !touched.has(i) && L.mat[i] !== ROCK && L.gate[i] < 0;
    const vz = (G.zones.village || []).filter(i => free(i) && B.mx[i] >= 12 && X.mx[i] <= 1);
    const houses = [], want = R.houses || 3;
    const far = i => houses.every(j => Math.abs(i % W - j % W) + Math.abs(((i / W) | 0) - ((j / W) | 0)) >= 3);
    vz.sort((a, b) => B.mx[b] - B.mx[a] || a - b).forEach(i => { if (houses.length < want && far(i)) houses.push(i); });
    if (G.zones.village && houses.length < Math.min(want, R.minHouses || 1)) return no(4);
    // and a few that are dry either way, close to the water: careless digging floods them
    const dryNear = []; for (let i = 0; i < N; i++) { if (!free(i) || B.mx[i] || X.mx[i] || !far(i)) continue; const y = (i / W) | 0, x = i % W; let wetBy = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (inside(x + dx, y + dy) && X.mx[ix(x + dx, y + dy)] > 20) wetBy++; if (wetBy >= 3 && x > 1 && x < W - 2 && y > 1 && y < H - 2) dryNear.push(i); }
    const rr = rnd('fp-h:' + R.seed + ':' + k), extra = R.dryHouses == null ? 2 : R.dryHouses;
    for (let q = 0; q < extra && dryNear.length; q++) { const i = dryNear.splice(rr.int(dryNear.length), 1)[0]; if (far(i)) houses.push(i); }
    houses.forEach(i => { L.objs.push({ t: 'house', c: [i] }); L.lock[i] = 1; });
    // fields: what they need lies between what each rain gives them
    for (const o of L.objs) {
      if (o.t !== 'field' && o.t !== 'pond') continue;
      const avg = S => Math.floor(o.c.reduce((s, i) => s + S.w[i], 0) / o.c.length), top = S => o.c.reduce((m, i) => Math.max(m, S.mx[i]), 0);
      const b = avg(B), x = avg(X);
      if (o.t === 'pond') { if (x < 12) return no(5); o.need = Math.max(6, Math.floor(x * 0.6)); continue; }
      if (o.any) { o.need = Math.max(8, Math.floor(Math.max(b, 0) + (x - b) * 0.45)); }
      else { if (x - b < 10) return no(6); o.need = Math.floor(b + (x - b) * 0.5); }
      o.drown = Math.max(top(X) + 25, 60);
      if (X.salt) { const sx = o.c.reduce((a, i) => a + X.salt[i], 0); o.salt = Math.max(40, sx * 3); }
    }
    // a mill where the fix sends more water past it, the village downstream that gets what you send
    if (R.mill) {
      let best = -1, bi = -1; for (let i = 0; i < N; i++) { if (!free(i) || houses.includes(i) || L.objs.some(o => o.c.includes(i))) continue; const g = X.fx[i] - B.fx[i]; if (X.fx[i] > 300 && g > best) { best = g; bi = i; } }
      if (bi < 0 || best < 150) return no(7);
      L.objs.push({ t: 'mill', c: [bi], need: Math.floor((B.fx[bi] + X.fx[bi]) / 2) }); L.lock[bi] = 1;
    }
    if (R.down) { if (X.out - B.out < 200) return no(8); L.objs.push({ t: 'down', c: [], need: Math.floor((B.out + X.out) / 2) }); }
    // a few heights written on the sheet; trees where it stays dry
    const tr = rnd('fp-t:' + R.seed + ':' + k);
    for (let q = 0; q < 70; q++) { const x = 1 + tr.int(W - 2), y = 1 + tr.int(H - 2), i = ix(x, y); if (!L.lock[i] && !X.mx[i] && !B.mx[i] && L.mat[i] !== ROCK && !touched.has(i)) L.trees.push(i); }
    for (let q = 0; q < 4; q++) { const x = 3 + tr.int(W - 6), y = 3 + tr.int(H - 6); if (!L.lock[ix(x, y)]) L.marks.push({ i: ix(x, y), why: '' }); }
    // proof: nothing done fails, the fix wins (houses now placed)
    const jB = judge(L, B), jX = judge(L, X);
    if (jB.win || !jX.win) return no(9);
    if (!L.objs.some(o => o.t === 'house' || o.t === 'field' || o.t === 'mill' || o.t === 'down')) return no(10);
    L.sol = plan; L.fix = moves.length;
    return L;
  }
  // without slices (node, tests, the builder)
  function make(R, k) { const it = making(R, k); let v; do { v = it.next(); } while (!v.done); return v.value; }

  const Game = { fillLakes, get why() { return why; }, get last() { return last; }, W, H, N, STEPS, WET, DAMP, LOAM, ROCK, SAND, CLAY, STAMP, ix, rnd, seedOf, shovel, shovelNo, ground, newSim, step, run, judge, medals, tide, making, make, land, STYLE };
  if (NODE) { module.exports = Game; return; }
})();
