/* Floodplain — a valley in relief: drag earth from one place to another, then let it rain.
 * Keep the houses dry, give the fields their water, turn the wheels.
 * Ground in decimeters, water in centimeters, both whole numbers: the rain falls the same on every device.
 * The valleys are made from a recipe (floodplain-valleys.js) by the generator below, which also proves them
 * (doing nothing fails, its own fix wins); the daily valley is made and proved the same way.
 * Rules without a page: node txt/widgets/floodplain/floodplain.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;


  // =========================================================================
  // The land and the water
  // =========================================================================
  const W = 40, H = 52, N = W * H, STEPS = 420, WET = 8, DAMP = 4, ROADWET = 6;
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
    const rim = (x, y) => x < 1 || y < 1 || x > W - 2 || y > H - 2;
    if (rim(dx, dy) || rim(px, py)) return 'edge';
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
      mx: new Int32Array(N), fx: new Int32Array(N), soak: new Int32Array(N), er: new Int32Array(N), vx: new Int16Array(N), vy: new Int16Array(N),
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
      for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j < 0) continue; const d = si - E[j] - w[j]; if (d > 0) { const f = (d / 3) | 0; F5[k] = f; sum += f; if (d > best) { best = d; bk = k; } } }
      if (i >= bottom) {
        const o = sea ? so : E[i] - 30, d = si - o;
        if (d > 0) { const f = (d / 3) | 0; F5[4] = f; sum += f; if (d > best) { best = d; bk = 4; } }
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
      if (S.soft[i] && g[i] > L.floor[i]) S.er[i] += sum;
    }
    for (let i = 0; i < N; i++) {
      if (dw[i]) { w[i] += dw[i]; dw[i] = 0; }
      if (salt && ds[i]) { salt[i] += ds[i]; ds[i] = 0; if (salt[i] < 0) salt[i] = 0; }
      if (w[i] > 0 && S.mat[i] === SAND && ((t + i) & 3) === 0) w[i]--;
      if (w[i] > S.mx[i]) S.mx[i] = w[i];
      S.soak[i] += w[i];
      if (S.er[i] >= 14) { S.er[i] -= 14; if (g[i] > L.floor[i]) { g[i]--; E[i] -= 10; } }
    }
    S.t++;
  }
  function run(L, plan, until) { const S = newSim(L, plan), end = until || STEPS; while (S.t < end) step(S); return S; }

  // =========================================================================
  // What got wet, and what got enough
  // =========================================================================
  const soakOf = (S, o) => Math.floor(o.c.reduce((s, i) => s + S.soak[i], 0) / o.c.length / 100);   // cm-days of water, a day being 100 steps
  function judge(L, S) {
    const out = [];
    let win = true, damp = false;
    const mx = c => c.reduce((m, i) => Math.max(m, S.mx[i]), 0), avg = c => Math.floor(c.reduce((s, i) => s + S.w[i], 0) / c.length);
    L.objs.forEach((o, k) => {
      let ok = true, v = 0, why = '';
      if (o.t === 'house' || o.t === 'barrow') { v = mx(o.c); ok = v < WET; if (v >= DAMP) damp = true; why = ok ? '' : 'wet'; }
      else if (o.t === 'road') { v = mx(o.c); ok = v < ROADWET; why = ok ? '' : 'over'; }
      else if (o.t === 'field' || o.t === 'pond') {
        v = o.t === 'field' ? soakOf(S, o) : avg(o.c); const top = mx(o.c);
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
    const LONG = { intake: 14, tarn: 22, levee: 16, notch: 18, bowl: 14, sluice: 18, polder: 16, road: 16, bank: 12 };
    ms.forEach((m, i) => {
      let y0 = Math.round(top + each * i), y1 = Math.round(top + each * (i + 1));
      const most = (m[1] && m[1].len) || LONG[m[0]] || 18;
      if (y1 - y0 > most) { const room = y1 - y0 - most, at = m[1] && m[1].at != null ? m[1].at : r(); y0 += Math.round(room * at); y1 = y0 + most; }
      const b = { y0, y1, m, side: m[1] && m[1].side ? m[1].side : (i % 2 ? -G.flip : G.flip) }; G.bands.push(b); const pre = PRE[m[0]]; if (pre) pre(G, b, m[1] || {});
    });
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
    G.fix.dd = []; G.fix.pd = []; G.fix.dw = []; G.fix.pw = [];
    G.bands.forEach(b => { const f = CUT[b.m[0]], o = b.m[1] || {}; if (f) f(G, b, o); const d = o.deep || R.deep || 1, w = o.any === 'ch' ? o.who : '';
      while (G.fix.dd.length < G.fix.dig.length) { G.fix.dd.push(d); G.fix.dw.push(w); } while (G.fix.pd.length < G.fix.pile.length) { G.fix.pd.push(d); G.fix.pw.push(w); } });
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
      while (todo.length) { const i = todo.pop(); const d = lv - E[i]; if (d > 0 && !L.lock[i]) out.push(i, d); for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j >= 0 && !have.has(j) && F[j] === lv && F[j] > E[j]) { have.add(j); todo.push(j); } } }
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
    // the way out: toward the lowest ground just beyond the rim (not back toward where water comes from)
    let best = 1e9, ang = null;
    for (let q = 0; q < 16; q++) { const ax = [1, 0.92, 0.71, 0.38, 0, -0.38, -0.71, -0.92, -1, -0.92, -0.71, -0.38, 0, 0.38, 0.71, 0.92][q], ay = [0, 0.38, 0.71, 0.92, 1, 0.92, 0.71, 0.38, 0, -0.38, -0.71, -0.92, -1, -0.92, -0.71, -0.38][q]; if (ay < -0.1) continue; const px = Math.round(x + ax * (r + 2.2)), py = Math.round(y + ay * (r + 2.2)); if (!inside(px, py)) continue; const v = G.hf[ix(px, py)]; if (v < best) { best = v; ang = [ax, ay]; } }
    each(G, x - r - 1.3, y - r - 1.3, x + r + 1.3, y + r + 1.3, (a, b, i) => {
      const d = Math.sqrt((a - x) * (a - x) + (b - y) * (b - y));
      const up = ang ? (r - ((a - x) * ang[0] + (b - y) * ang[1])) / (2 * r) : d / r;
      if (d < r) G.hf[i] = lf + up * deep * 0.45; else if (d < r + 1.3) G.hf[i] = Math.max(G.hf[i], lf + deep);
    });
    if (ang && notch != null) { let lx = null, ly = null; for (let t = r - 1; t <= r + 2.2; t += 0.5) { const px = Math.round(x + ang[0] * t), py = Math.round(y + ang[1] * t), v = lf + notch - Math.max(0, t - r) * 0.8; [[px, py], lx != null && lx !== px && ly !== py ? [px, ly] : null].forEach(p => { if (p && inside(p[0], p[1])) { const i = ix(p[0], p[1]); G.hf[i] = Math.min(G.hf[i], v); } }); lx = px; ly = py; } }
    return ang;
  }
  // Where a drop would run from here: steepest way down, n steps → [[x, y] …]
  function runoff(G, x, y, n) {
    const out = []; let i = ix(cl(x), K.clamp(Math.round(y), 0, H - 1));
    for (let q = 0; q < n; q++) { let b = -1, bv = G.hf[i]; for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j >= 0 && G.hf[j] < bv) { bv = G.hf[j]; b = j; } } if (b < 0) break; i = b; out.push([i % W, (i / W) | 0]); }
    return out;
  }
  // Somewhere here a field will go, where the fix brings water and the plain rain does not
  function fieldZone(G, x0, y0, x1, y1, o) { const z = []; each(G, x0, y0, x1, y1, (x, y, i) => z.push(i)); (G.zones.fields = G.zones.fields || []).push({ z, who: (o && o.who) || '', any: (o && o.any) || '', alt: (o && (o.alt || (o.who === 'b' && o.any === 'ch'))) ? 1 : 0, terrace: (o && o.terrace) || 0, w: (o && o.fw) || 3, h: (o && o.fh) || 2 }); }
  function zone(G, name, x0, y0, x1, y1) { const z = G.zones[name] = G.zones[name] || [], own = []; each(G, x0, y0, x1, y1, (x, y, i) => { own.push(i); if (!z.includes(i)) z.push(i); }); if (name === 'village') (G.zl = G.zl || []).push(own); return z; }
  function spot(G, x, y, why) { G.L.marks.push({ i: ix(cl(x), K.clamp(Math.round(y), 0, H - 1)), why: why || '' }); }

  // ---- motifs. PRE: before the floor is made (flatter, broader). CUT: carving, fields, the fix.
  const PRE = {
    tarn(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.wallm[y] = 0.35; } for (let y = b.y0; y < b.y0 + (b.y1 - b.y0) * 0.5; y++) G.slope[y] = 0.4; },
    levee(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.25; G.wallm[y] = 0.55; } },
    bowl(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.75; },
    notch(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.8; },
    sluice(G, b) { for (let y = b.y0; y <= b.y1; y++) G.wallm[y] = 0.5; for (let y = b.y0; y < b.y0 + (b.y1 - b.y0) * 0.5; y++) G.slope[y] = 0.3; },
    polder(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.3; G.wallm[y] = 0.4; } },
    road(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.5; G.wallm[y] = 0.6; } },
    intake(G, b) { for (let y = b.y0; y <= b.y1; y++) { G.slope[y] = 0.35; G.wallm[y] = 0.5; } }
  };
  const CUT = {
    // A walled basin beside the river with a sluice in the bank: rice at its low end, a house at its high end.
    // Open it while the river crests and the basin fills to the house; never, and the rice stays dry.
    intake(G, b, o) {
      const s = b.side, yi = Math.round((b.y0 + b.y1) / 2), c = G.c(yi), fl = G.fl(yi), bank = fl + (o.bank || 15);
      const e0 = 2, e1 = o.reach || 14, hy = o.hy || 5, gc = [];
      for (let y = yi - hy - 1; y <= yi + hy + 1; y++) for (let x = 0; x < W; x++) {
        const e = s * (x - G.c(y)), i = ix(x, y); if (e < e0 - 0.6 || e > e1 + 1.4) continue;
        const rim = y === yi - hy - 1 || y === yi + hy + 1 || e > e1 + 0.4, wall = e < e0 + 1.4;
        if (wall && (y === yi || y === yi + 1)) gc.push(i);
        if (rim || wall) G.hf[i] = Math.max(G.hf[i], bank - (rim && !wall ? 2 : 0));
        else G.hf[i] = fl + (o.sill || 2) + (e - e0) * (o.rise || 0.55) + Math.abs(y - yi) * 0.15;
      }
      const gx = cl(c + s * (e0 + 0.5)), g = { c: gc, up: 0, x: gx, y: yi }, low = fl + (o.low || 1);
      g.c.forEach(i => { G.hf[i] = low; }); g.up = Math.round(bank - low + 2);
      G.L.gates.push(g); g.c.forEach(i => { G.L.gate[i] = G.L.gates.length - 1; G.L.lock[i] = 1; });
      G.L.objs.push({ t: 'sluice', c: g.c, k: G.L.gates.length - 1 });
      // a ditch from the river to the gate, so the gate sees the river
      each(G, Math.min(gx, cl(c)), yi, Math.max(gx, cl(c)), yi + 1, (x, y, i) => { if (!G.L.lock[i]) G.hf[i] = Math.min(G.hf[i], low); });
      const near = s > 0 ? [c + e0 + 1, c + e0 + 6] : [c - e0 - 6, c - e0 - 1];
      fieldZone(G, Math.round(near[0]), yi - hy, Math.round(near[1]), yi + hy, o);
      G.fix.open = G.fix.open || []; G.fix.open[G.L.gates.length - 1] = 'late';
      G.want = Math.max(G.want || 0, o.want || 30);
    },
    // A tarn behind a ridge with two saddles: water goes over the lower one. Village below that one, fields below the other.
    tarn(G, b, o) {
      const yr = Math.round(b.y0 + (b.y1 - b.y0) * (o.ridge || 0.5)), cx = G.c(yr), s = b.side, off = o.off || 6; if (o.fork) o.gap = 0;
      const xa = cl(cx + s * off), xb = cl(cx - s * off), base = G.fl(yr), crest = base + (o.crest || 18), sa = o.sa || 9, sb = sa - (o.gap == null ? 4 : o.gap);
      const ridge = x => crest - sa * bump(Math.abs(x - xa), o.sw || 3.6) - sb * bump(Math.abs(x - xb), o.sw || 3.6);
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
      const pa = runoff(G, xa, yr, 12), pb = runoff(G, xb, yr, 12), at = (p, n) => p[Math.min(p.length - 1, n)] || [xa, yr + n];
      if (o.fork) {
        // a choice: two saddles alike, the tarn split between two farms; block one and the other gets it all
        fieldZone(G, xb - 4, yr + 2, xb + 4, yr + 9, { who: 'a', any: 'ch' });
        fieldZone(G, xa - 4, yr + 2, xa + 4, yr + 9, { who: 'b', any: 'ch', alt: 1 });
        G.fix.pile.push([xa, yr]); G.fork = { from: [xa, yr], to: [xb, yr] }; G.want = Math.max(G.want || 0, o.want || 36);
        return;
      }
      const va = at(pa, o.vat || 5), vx = va[0], vy = Math.max(va[1], yr + 4);
      dip(G, vx, vy, o.vr || 3.2, o.vd || 3, o.notch == null ? 0.2 : o.notch);
      zone(G, 'village', vx - 3, vy - 3, vx + 3, vy + 3);
      if (!o.nofield) fieldZone(G, xb - 4, yr + 2, xb + 4, yr + 9, o);
      const n = o.n || 1, dig = o.rock === 'b' ? [] : [[xb, yr]], pile = [[xa, yr]];
      for (let q = 1; q < n; q++) { dig.push([xb, yr]); pile.push([xa + (q % 2 ? 1 : -1), yr]); }
      if (o.rock === 'b') pile.push([xa, yr]);
      G.fix.dig.push(...dig); G.fix.pile.push(...pile);
    },
    // A river that backs up behind narrows and spills through a gap in its bank onto a low flat
    levee(G, b, o) {
      const s = b.side, y1 = b.y1, yg = Math.round(b.y0 + (b.y1 - b.y0) * 0.35), gw = o.gw || 1;
      for (let y = b.y0; y <= Math.min(H - 1, y1 + 5); y++) {
        const c = G.c(y), base = G.fl(Math.min(y, y1)) - Math.max(0, y - y1) * 2;
        for (let x = 0; x < W; x++) {
          const e = s * (x - c), i = ix(x, y);
          if (e >= 3 && e <= 10) G.hf[i] = Math.min(G.hf[i], base + 4 + (e - 3) * 0.6 - (y - b.y0) * 0.5);
          if (e > 1.4 && e < 3 && y <= y1 + 1) { const gap = Math.abs(y - yg) <= gw - 1 + 0.01; G.hf[i] = Math.max(G.hf[i], G.fl(Math.min(y, y1)) + (gap ? (o.low || 3) : 14)); }
        }
      }
      // the narrows: across the river and the far side, not the flat
      const cy = G.c(y1), base = G.fl(y1);
      each(G, 0, y1, W - 1, y1 + 1, (x, y, i) => { const e = s * (x - cy); if (e > -10 && e < 2.5) G.hf[i] = Math.max(G.hf[i], base + 14 - (Math.abs(e) < 1.2 ? (o.choke || 9) : 0)); });
      spot(G, G.c(yg) + s * 2, yg, 'gap'); spot(G, cy, y1, 'narrows');
      const dx = G.c(yg + 4) + s * 6, dy = yg + 4;
      if (o.dip) dip(G, dx, dy, 2.8, 3, 0.2);
      zone(G, 'village', dx - 4, dy - 4, dx + 4, dy + 6);
      const pile = [[cl(G.c(yg) + s * 2), yg]];
      for (let q = 1; q < (o.n || 1); q++) pile.push([cl(G.c(yg + q) + s * 2), yg + q]);
      G.fix.pile.push(...pile);
      if (o.field) fieldZone(G, G.c(y1) - s * 9, b.y0, G.c(y1) - s * 3, y1, o);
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
      if (o.spring !== 0) { const sx = cl(cx + s * 2), sy = Math.max(1, Math.round(ym - r - 3)); G.L.springs.push({ c: [ix(sx, sy)], r: o.spring || 40 }); }
      // the rim, where it is closest to the river and lower down: there it is cut
      const rx = cl(cx - s * (r + 0.8)), ry = K.clamp(Math.round(ym + r * 0.5), 0, H - 1);
      spot(G, rx, ry, 'rim');
      for (let q = 0; q < (o.n || 1); q++) G.fix.dig.push([rx, ry]);
      if (o.field) plot(G, G.c(b.y1 - 2) - s * 6 - 1, b.y1 - 3, 3, 2, o.who);
    },
    // Fields on a bench; behind a low ridge, a gully that carries the hillside's water past them.
    notch(G, b, o) {
      const s = b.side, mid = (b.y0 + b.y1) / 2, yA = Math.round(Math.max(b.y0 + 1, mid - 8)), yB = Math.round(Math.min(b.y1 - 1, mid + 8)), off = o.off || 6;
      for (let y = yA; y <= yB; y++) {
        const c = G.c(y), bench = G.fl(y) + 9;
        for (let x = 0; x < W; x++) {
          const e = s * (x - c), i = ix(x, y);
          if (e >= off - 2 && e <= off + 3) G.hf[i] = bench - (e - off) * 0.3;               // the bench
          if (e > off + 3 && e < off + 5) G.hf[i] = bench + 6 + (o.rise || 0); // the ridge
          if (e >= off + 5 && e <= off + 8) G.hf[i] = Math.min(G.hf[i], bench + 2.5 + Math.abs(e - off - 6.5) * 1.2); // the gully
        }
      }
      // where the gully ends: back to the river below the bench
      each(G, 0, yB + 1, W - 1, yB + 3, (x, y, i) => { const c = G.c(y), e = s * (x - c); if (e > 1 && e < off + 8) G.hf[i] = Math.min(G.hf[i], G.fl(y) + 2 + e * 0.6); });
      if (o.soft) each(G, 0, yA, W - 1, yB, (x, y, i) => { const e = s * (x - G.c(y)); if (e > off + 3 && e < off + 5) { G.L.soft[i] = 1; G.L.mat[i] = SAND; } });
      const ym = Math.round((yA + yB) / 2), nx = cl(G.c(ym) + s * (off + 4));
      spot(G, nx, ym, 'ridge');
      for (let q = 0; q < (o.n || 1); q++) G.fix.dig.push([nx, ym + (q ? (q % 2 ? 1 : -1) * Math.ceil(q / 2) : 0)]);
      if (!o.soft) G.fix.pile.push([cl(G.c(ym + 2) + s * (off + 6.5)), ym + 2]);
      G.L.springs.push({ c: [ix(cl(G.c(yA) + s * (off + 6.5)), yA)], r: o.spring || 60, salt: o.salt ? 1 : 0 });
      fieldZone(G, Math.min(G.c(ym) + s * (off - 3), G.c(ym) + s * (off + 3)), yA, Math.max(G.c(ym) + s * (off - 3), G.c(ym) + s * (off + 3)), yB + 2, o);
      if (o.two) fieldZone(G, Math.min(G.c(ym) + s * (off - 3), G.c(ym) + s * (off + 3)), yA, Math.max(G.c(ym) + s * (off - 3), G.c(ym) + s * (off + 3)), yB + 2, { who: o.who2 || o.who, any: o.any });
      if (o.any !== 'ch') zone(G, 'hamlet', G.c(yB + 2) + s * (off + 4) - 2, yB + 1, G.c(yB + 2) + s * (off + 4) + 2, yB + 3);
    },
    // A pond behind a dam with a sluice: open it once, at the right time
    sluice(G, b, o) {
      const yd = Math.round(b.y0 + (b.y1 - b.y0) * 0.5), cx = G.c(yd), base = G.fl(yd), crest = base + (o.crest || 16), s = b.side, sx = cl(cx + s * 6);
      // the dam, with a spillway on one side
      each(G, 0, yd - 2, W - 1, yd + 2, (x, y, i) => {
        const dy = y - yd, sp = (o.spill || 5) * bump(Math.abs(x - sx), 2.4), v = crest - sp - 4 * dy * dy;
        if (Math.abs(x - cx) < 11) G.hf[i] = dy === 0 ? v : Math.max(G.hf[i], v); else G.hf[i] = Math.max(G.hf[i], v);
        if (dy < 0 && Math.abs(x - sx) < 2.4) G.hf[i] = Math.min(G.hf[i], crest - sp + dy * 1.5);
      });
      // the reservoir behind it
      each(G, cx - 9, yd - 9, cx + 9, yd - 1, (x, y, i) => { const d = Math.sqrt((x - cx) * (x - cx) * 0.5 + (y - yd + 4) * (y - yd + 4)); G.hf[i] = Math.min(G.hf[i], base + 4 + d * 1.3 - 6 * bump(d, 6)); });
      if (!o.empty) G.L.lakes.push(ix(cl(cx), yd - 4));
      const gw = o.empty ? 1 : 0, g = { c: [], up: 0, x: cl(cx), y: yd }, low = base - 3;
      for (let d = -gw; d <= gw; d++) g.c.push(ix(cl(cx + d), yd));
      g.c.forEach(i => { G.hf[i] = low; }); g.up = Math.round(crest - low + 3);
      if (o.empty) each(G, cx - 1, yd - 4, cx + 1, yd - 1, (x, y, i) => { G.hf[i] = Math.min(G.hf[i], low + 1); });
      each(G, cx - 1, yd + 1, cx + 1, yd + 3, (x, y, i) => { G.hf[i] = Math.min(G.hf[i], low - (y - yd) * 1.5 - Math.abs(x - cx)); });
      G.L.gates.push(g); g.c.forEach(i => { G.L.gate[i] = G.L.gates.length - 1; G.L.lock[i] = 1; });
      // an empty lake: terraces on its shore want it to rise, the village below the spillway doesn't
      if (o.empty) fieldZone(G, cx - 9, yd - 9, cx + 9, yd - 2, { terrace: 1, fw: 2, fh: 2 });
      G.L.objs.push({ t: 'sluice', c: g.c, k: G.L.gates.length - 1 });
      // the spillway runs down to a hollow with the village in it
      const pa = runoff(G, sx, yd + 1, 8), va = pa[Math.min(pa.length - 1, 3)] || [sx, yd + 4];
      dip(G, va[0], Math.max(va[1], yd + 4), 2.8, 3, 0.2);
      zone(G, 'village', va[0] - 3, va[1] - 2, va[0] + 3, va[1] + 4);
      fieldZone(G, cx - s * 8, yd + 3, cx + s * 1, Math.min(H - 2, yd + 12), o);
      spot(G, sx, yd, 'spillway');
      G.fix.open = G.fix.open || []; G.fix.open[G.L.gates.length - 1] = 'auto';
      G.want = Math.max(G.want || 0, 22);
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
      const cx = cl(G.c(yc) + s * 3.5);
      const cc = []; for (let x = 0; x < W; x++) { const e = s * (x - G.c(yc)); if (e > 2 && e < 4) cc.push(ix(x, yc)); }
      cc.forEach(i => { G.hf[i] = G.fl(yc) + (o.crack || 2); G.L.soft[i] = 1; });
      G.L.objs.push({ t: 'crack', c: cc });
      const dike = []; for (let y = b.y0; y <= b.y1; y++) { const x = cl(G.c(y) + s * 3); dike.push(ix(x, y)); }
      G.L.objs.push({ t: 'dike', c: dike });
      // the narrows below, which make the river rise
      const y1 = Math.min(H - 2, b.y1 + 1), cy = G.c(y1);
      each(G, 0, y1, W - 1, y1 + 1, (x, y, i) => { const d = Math.abs(x - cy); if (d < 14) G.hf[i] = Math.max(G.hf[i], G.fl(y1) + 14 - (d < 1.5 ? (o.choke || 6) : 0)); });
      // the polder's own drain: a small culvert through the narrows (it keeps up with rain, not with the river)
      let dx = -1, dv = 1e9; for (let x = 0; x < W; x++) { const e = s * (x - G.c(y1 - 1)); if (e >= 5 && e <= 11) { const v = G.hf[ix(x, y1 - 1)]; if (v < dv) { dv = v; dx = x; } } }
      if (dx >= 0) {
        [ix(dx, y1), ix(dx, y1 + 1)].forEach(i => { G.hf[i] = dv - 1; G.L.lock[i] = 1; }); G.L.cap[ix(dx, y1)] = o.drain || 4; G.L.objs.push({ t: 'culvert', c: [ix(dx, y1)] });
        // and a ditch from it down to the river
        let x = dx, v = dv - 1.5; for (let y = y1 + 2; y < Math.min(H, y1 + 9); y++) { const tx = G.c(y); v -= 0.4; G.hf[ix(x, y)] = Math.min(G.hf[ix(x, y)], v); for (let q = 0; q < 3 && Math.abs(x - tx) > 1; q++) { x += Math.sign(tx - x); v -= 0.6; G.hf[ix(x, y)] = Math.min(G.hf[ix(x, y)], v); } v -= 0.6; G.hf[ix(x, y)] = Math.min(G.hf[ix(x, y)], v); }
      }
      zone(G, 'village', G.c(yc) + s * 6 - 3, b.y0 + 1, G.c(yc) + s * 6 + 3, b.y1 - 1);
      G.fix.pile.push([cx, yc]);
      if (o.field) plot(G, G.c(yc) + s * 10 - 1, yc + 2, 3, 2, o.who);
    },
    // A road on a bank across the valley; the river goes under it through a culvert that is too small
    road(G, b, o) {
      const yr = Math.round(b.y0 + (b.y1 - b.y0) * 0.72), c = [], cx = cl(G.c(yr)), s = b.side, crest = G.fl(yr) + (o.bank || 5);
      G.want = Math.max(G.want || 0, o.flow || 34);
      // a swale beside the river, behind a low ridge, leading to a second culvert
      const sx = cl(G.c(yr) + s * 8);
      for (let y = yr - 7; y < yr; y++) { const cc = G.c(y); for (let x = 0; x < W; x++) { const e = s * (x - cc), i = ix(x, y); if (e >= 6 && e <= 10) G.hf[i] = Math.min(G.hf[i], G.fl(yr) - 1 + Math.abs(e - 8) * 0.8 + (yr - y) * 0.5); if (e > 3 && e < 6) G.hf[i] = crest + (o.ridge || 3); } }
      for (let x = 0; x < W; x++) { const i = ix(x, yr); G.hf[i] = Math.max(G.hf[i], crest); c.push(i); G.L.lock[i] = 1; }
      const cv = ix(cx, yr), cv2 = ix(sx, yr); G.hf[cv] = G.fl(yr) - 3; G.L.cap[cv] = o.cap || 6; G.hf[cv2] = G.fl(yr) - 2; G.L.cap[cv2] = o.cap2 || 30;
      // below the road both run back to the river
      for (let y = yr + 1; y < Math.min(H, yr + 7); y++) { const t = (y - yr - 1) / 5, x = cl(sx + (G.c(y) - sx) * t); G.hf[ix(x, y)] = Math.min(G.hf[ix(x, y)], G.fl(yr) - 2 - (y - yr) * 1.2); if (x !== sx) G.hf[ix(x + Math.sign(sx - x), y)] = Math.min(G.hf[ix(x + Math.sign(sx - x), y)], G.fl(yr) - 2 - (y - yr) * 1.2); G.hf[ix(cl(G.c(y)), y)] = Math.min(G.hf[ix(cl(G.c(y)), y)], G.fl(yr) - 3 - (y - yr) * 1.4); }
      G.L.objs.push({ t: 'road', c: c.filter(i => i !== cv && i !== cv2) }, { t: 'culvert', c: [cv] }, { t: 'culvert', c: [cv2] });
      const ny = yr - 4, nx = cl(G.c(ny) + s * 4.5);
      spot(G, nx, ny, 'ridge');
      G.fix.dig.push([nx, ny]);
      if (o.field) fieldZone(G, G.c(yr - 6) - s * 9, yr - 9, G.c(yr - 6) - s * 3, yr - 2, o);
      zone(G, 'hamlet', G.c(yr - 3) - s * 7, yr - 5, G.c(yr - 3) - s * 3, yr - 1);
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
    const busy = new Set(); L.objs.forEach(o => o.c.forEach(i => busy.add(i))); (G.zones.village || []).concat(G.zones.hamlet || []).forEach(i => busy.add(i));
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = ix(x, y); if (L.lock[i] || L.mat[i] === ROCK || S0.mx[i] > 6 || used.has(i)) continue;
      let ok = true; for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3; dx++) { if (!inside(x + dx, y + dy)) continue; const j = ix(x + dx, y + dy); if (busy.has(j) || S0.mx[j] > 6) { ok = false; break; } }
      if (!ok) continue;
      const d = near ? Math.abs(x - near[0]) + Math.abs(y - near[1]) : 0, sc = -d + (want === 'dig' ? G.hf[i] * 0.02 : 0) + h2(x, y, G.s) * 2;
      if (sc > bd) { bd = sc; best = [x, y]; }
    }
    return best;
  }

  // The whole making of a valley, in slices (a generator: yields while it rains). → level or null
  let why = 0, last = null; const no = n => { why = n; return null; };
  // Everything before the first rain: the land, its weather, what stands on it by the recipe
  function prepare(R, k) {
    const G = land(R, k), L = G.L, st = G.st;
    // a deeper valley: what must be dug is higher, what must be filled is lower, by whole shovelfuls
    const deep = Math.max(R.deep || 1, ...(G.fix.dd || []), ...(G.fix.pd || []));
    if (deep > 1) {
      const put = (x, y, n) => STAMP.forEach(([ox, oy, v]) => { if (inside(x + ox, y + oy)) G.hf[ix(x + ox, y + oy)] += n * v; });
      const key = p => p[0] + ',' + p[1], up = new Map(), down = new Map(), sets = [G.fix].concat(G.alt ? [G.alt] : []);
      const dOf = (f, a, q) => (f === G.fix ? (a === 'dig' ? G.fix.dd : G.fix.pd)[q] : null) || R.deep || 1;
      sets.forEach(f => f.dig.forEach((p, q) => { const k2 = key(p); up.set(k2, [p, Math.max((up.get(k2) || [0, 0])[1], dOf(f, 'dig', q))]); }));
      sets.forEach(f => f.pile.forEach((p, q) => { const k2 = key(p); if (!up.has(k2)) down.set(k2, [p, Math.max((down.get(k2) || [0, 0])[1], dOf(f, 'pile', q))]); }));
      if (G.fork && down.has(key(G.fork.from))) down.set(key(G.fork.to), [G.fork.to, down.get(key(G.fork.from))[1]]);
      up.forEach(([[x, y], d]) => put(x, y, d - 1)); down.forEach(([[x, y], d]) => put(x, y, -(d - 1)));
      const rep = (f, a) => { const o = []; f[a].forEach((p, q) => { const d = dOf(f, a, q); for (let r2 = 0; r2 < d; r2++) o.push(p); }); return o; };
      const repW = (a, w) => { const o = []; G.fix[a].forEach((p, q) => { const d = dOf(G.fix, a, q); for (let r2 = 0; r2 < d; r2++) o.push(G.fix[w][q]); }); return o; };
      const dw = repW('dig', 'dw'), pw = repW('pile', 'pw');
      sets.forEach(f => { const d2 = rep(f, 'dig'), p2 = rep(f, 'pile'); f.dig = d2; f.pile = p2; });
      G.fix.dw = dw; G.fix.pw = pw;
    }
    for (let i = 0; i < N; i++) { L.h[i] = Math.round(G.hf[i]); if (!L.floor[i]) L.floor[i] = L.h[i] - 8; }
    L.st = R.st; L.name = R.name || ''; L.id = R.id || ''; L.k = k; L.R = R;
    // weather: rain over the land, the river coming in at the top
    L.rain = R.rains ? R.rains.map(x => ({ t0: x[0], t1: x[1], cm: x[2], side: x[3] || 'all' })) : [{ t0: 0, t1: 220, cm: R.rain || 3, side: 'all' }];
    const c0 = cl(G.c(0)), inflow = R.inflow == null ? Math.max(16, G.want || 0) : R.inflow;
    if (inflow) L.ins.push({ c: [c0 - 1, c0, c0 + 1].map(x => ix(x, 0)), r: inflow * 10, t0: R.pulse ? R.pulse[0] : R.melt ? 120 : 0, t1: R.pulse ? R.pulse[1] : R.melt ? 420 : 300, shape: R.melt && !R.pulse ? 'rise' : 'hump' });
    if (R.melt && inflow) L.ins.push({ c: [c0 - 1, c0, c0 + 1].map(x => ix(x, 0)), r: 40, t0: 0, t1: 300, shape: 'hump' });
    if (R.sea) L.sea = { mean: Math.round(10 * (st.bot + R.sea[0])), amp: R.sea[1] * 10, per: R.sea[2] || 210, ph: R.sea[3] || 0 };
    if (R.salt) { const y = R.salt[1], x = cl(G.c(y) + R.salt[0]); L.springs.push({ c: [ix(x, y)], r: R.salt[2] || 60, salt: 1 }); }
    L.salty = L.springs.some(f => f.salt);
    L.springs.forEach(f => { if (!L.objs.some(o => o.t === 'spring' && o.c[0] === f.c[0])) L.objs.push({ t: 'spring', c: f.c.slice(), salt: f.salt || 0 }); });
    if (R.barrow) { const [dx, y] = R.barrow, x = cl(G.c(y) + dx), c = [], top = Math.round(G.hf[ix(x, y)]); each(G, x - 1, y - 1, x + 1, y + 1, (a, b, i) => { c.push(i); L.lock[i] = 1; L.h[i] = Math.max(L.h[i], top + (a !== x || b !== y ? 3 : 6)); }); L.objs.push({ t: 'barrow', c }); }
    if (R.pond) { const [dx, y] = R.pond, x = cl(G.c(y) + dx), c = []; let lo = 1e9; each(G, x - 1, y - 1, x + 1, y, (a, b, i) => { lo = Math.min(lo, L.h[i]); }); each(G, x - 1, y - 1, x + 1, y, (a, b, i) => { c.push(i); L.lock[i] = 1; L.h[i] = lo - 3; }); each(G, x - 2, y - 2, x + 2, y + 1, (a, b, i) => { if (!c.includes(i)) L.h[i] = Math.max(L.h[i], lo + 1); }); L.objs.push({ t: 'pond', c, need: 0 }); L.lakes.push(c[0]); }
    L.w0 = fillLakes(L);
    return { G, L };
  }
  function* sim(L, plan) { const S = newSim(L, plan); while (S.t < STEPS) { step(S); if (S.t % 105 === 0) yield 1; } return S; }

  // The whole making of a valley, in slices (a generator: yields while it rains). → level or null
  function* making(R, k) {
    const { G, L } = prepare(R, k);
    yield 0;
    const B = yield* sim(L, {});
    // the fix, and for a choice the other fix
    const pairUp = f => {
      const d = f.dig.slice(), p = f.pile.slice();
      while (d.length < p.length) { const q = spare(G, B, 'dig', p[d.length]); if (!q) return null; d.push(q); }
      while (p.length < d.length) { const q = spare(G, B, 'pile', d[p.length]); if (!q) return null; p.push(q); }
      return d.map((x, q) => [x[0], x[1], p[q][0], p[q][1]]);
    };
    // a choice by the ground: two farms, each with its own fix; the budget serves only one
    let split = null;
    if (G.fix.dw.includes('b') || G.fix.pw.includes('b')) {
      const side = (w, notw) => ({ dig: G.fix.dig.filter((p, q) => G.fix.dw[q] !== notw), pile: G.fix.pile.filter((p, q) => G.fix.pw[q] !== notw) });
      split = { a: pairUp(side('a', 'b')), b: pairUp(side('b', 'a')) };
      if (!split.a || !split.b) return no(1);
    }
    const moves = split ? split.a : pairUp(G.fix); if (!moves) return no(1);
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const alt = split ? split.b : G.fork ? moves.map(m => same([m[2], m[3]], G.fork.from) ? [m[0], m[1], G.fork.to[0], G.fork.to[1]] : m) : G.alt ? pairUp(G.alt) : null;
    if (moves.concat(alt || []).some(m => shovelNo(L, L.h, L.mat, m))) return no(3);
    const times = G.fix.open ? (R.when != null ? [R.when] : G.fix.open.includes('late') ? [290, 260, 320, 240] : [150, 125, 175, 100]) : [null];
    const base = { objs: L.objs.length, lock: Uint8Array.from(L.lock), marks: L.marks.length };
    for (const when of times) {
      L.objs.length = base.objs; L.lock.set(base.lock); L.marks.length = base.marks; L.trees = [];
      const plan = { moves, open: when == null ? null : G.fix.open.map(() => when) };
      const X = yield* sim(L, plan), X2 = alt ? yield* sim(L, { moves: alt, open: plan.open }) : null;
      // a sluice: what never opening does, and what opening before the rain does
      const Xn = when ? yield* sim(L, { moves, open: null }) : null, X0 = when ? yield* sim(L, { moves, open: plan.open.map(() => 0) }) : null;
      last = { L, B, X, X2, Xn, X0, plan };
      const ok = place(G, L, R, k, B, X, X2, plan, alt, Xn, X0);
      if (!ok) continue;
      // proof: nothing done fails, the fix wins
      const jB = judge(L, B), jX = judge(L, X);
      if (jB.win || !jX.win) { why = 9; continue; }
      if (!L.objs.some(o => o.t === 'house' || o.t === 'field' || o.t === 'mill' || o.t === 'down')) { why = 10; continue; }
      // a choice: each way wins, and each serves only its own side
      if (alt) {
        const jA = judge(L, X2);
        if (!jA.win) { why = 12; continue; }
        if (sideOf(L, jX) !== 'a' || sideOf(L, jA) !== 'b') { why = 14; continue; }
      }
      // a sluice: shut fails, opened before the rain fails, and there is a window
      if (when) {
        if (judge(L, Xn).win || judge(L, X0).win) { why = 13; continue; }
        let lo = when, hi = when;
        for (let t = when - 25; t > 0; t -= 25) { if (judge(L, yield* sim(L, { moves, open: plan.open.map(() => t) })).win) lo = t; else break; }
        for (let t = when + 25; t < STEPS; t += 25) { if (judge(L, yield* sim(L, { moves, open: plan.open.map(() => t) })).win) hi = t; else break; }
        if (hi - lo < 50) { why = 15; continue; }
        L.window = [lo, hi];
      }
      // par: leave out what isn't needed, then look harder for a win with fewer
      let best = moves.slice();
      for (let q = best.length - 1; q >= 0 && best.length > 1; q--) { const less = best.filter((m, j) => j !== q), S = yield* sim(L, { moves: less, open: plan.open }); if (judge(L, S).win && (!alt || sideOf(L, judge(L, S)) === 'a')) best = less; }
      if (R.lo && best.length < R.lo) { why = 16; continue; }
      if (R.hi && best.length > R.hi) { why = 17; continue; }
      best = yield* honest(L, best, plan.open, R.honest == null ? 0 : R.honest, 'fp-p:' + R.seed + ':' + k, alt ? 'a' : '');
      if (R.lo && best.length < R.lo) { why = 16; continue; }
      L.par = best.length; L.sol = { moves: best, open: plan.open }; if (alt) L.alt = { moves: alt, open: plan.open };
      L.shovels = R.shovels || K.clamp(L.par + (R.spare == null ? 1 : R.spare), 1, 8);
      L.pack = pack(L, base.objs);
      return L;
    }
    return null;
  }
  // which side of a choice got its water: 'a', 'b', or '' (neither or both)
  function sideOf(L, j) {
    const ok = { a: false, b: false };
    j.items.forEach(r => { const o = L.objs[r.k]; if (o && o.any && (o.who === 'a' || o.who === 'b') && r.ok) ok[o.who] = true; });
    return ok.a && !ok.b ? 'a' : ok.b && !ok.a ? 'b' : '';
  }
  // Is there a win with one shovelful less? Drops, two moves joined into one, ends moved by up to 3 cells. → the shortest found
  function* honest(L, moves, open, budget, seed, want) {
    if (!budget) return moves;
    const r = rnd(seed); let best = moves.slice(), left = budget;
    const valid = mv => { let g = ground(L, []); for (const m of mv) { if (shovelNo(L, g.g, g.mat, m)) return false; shovel(L, g.g, g.mat, g.soft, m); } return true; };
    const wins = function* (mv) { left--; const S = yield* sim(L, { moves: mv, open }), j = judge(L, S); return j.win && (!want || sideOf(L, j) === want); };
    let found = true;
    while (found && best.length > 1 && left > 0) {
      found = false;
      const p = best.length, cand = [];
      for (let i = 0; i < p; i++) cand.push(best.filter((m, q) => q !== i));
      for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) if (i !== j) { const rest = best.filter((m, q) => q !== i && q !== j); cand.push(rest.concat([[best[i][0], best[i][1], best[j][2], best[j][3]]])); }
      while (cand.length < 2 * p + p * (p - 1) + left) {
        const drop = r.int(p), mv = best.filter((m, q) => q !== drop).map(m => m.slice());
        mv.forEach(m => { if (r() < 0.6) { const e = r() < 0.5 ? 0 : 2; m[e] += r.int(7) - 3; m[e + 1] += r.int(7) - 3; } });
        cand.push(mv);
      }
      for (const mv of cand) { if (left <= 0) break; if (!valid(mv)) continue; if (yield* wins(mv)) { best = mv; found = true; break; } }
    }
    return best;
  }
  // Houses, fields, mill: placed by what the two rains did. → false if the valley doesn't make a puzzle
  function place(G, L, R, k, B, X, X2, plan, alt, Xn, X0) {
    const touched = new Set(); plan.moves.concat(alt || []).forEach(m => STAMP.forEach(([ox, oy]) => { [[m[0], m[1]], [m[2], m[3]]].forEach(([a, b]) => { if (inside(a + ox, b + oy)) touched.add(ix(a + ox, b + oy)); }); }));
    const dryX = i => X.mx[i] <= 3 && (!X2 || X2.mx[i] <= 3);
    const free = i => !L.lock[i] && !touched.has(i) && L.mat[i] !== ROCK && L.gate[i] < 0;
    const houses = [], want = Math.max(R.houses || 3, (G.zl || []).length + (Xn ? 2 : 0));
    const far = i => houses.every(j => Math.abs(i % W - j % W) + Math.abs(((i / W) | 0) - ((j / W) | 0)) >= 3);
    const wetB = i => B.mx[i] >= 12 || (Xn && Xn.mx[i] >= 12);
    // every motif's own village has a house its fix keeps dry
    for (const z of (G.zl || [])) { const c = z.filter(i => free(i) && wetB(i) && dryX(i) && far(i)).sort((a, b) => B.mx[b] - B.mx[a] || a - b); if (c.length) houses.push(c[0]); }
    // a sluice: a house that opening before the rain floods
    if (Xn) { const c = []; for (let i = 0; i < N; i++) if (free(i) && Xn.mx[i] >= 12 && B.mx[i] >= 12 && dryX(i) && far(i) && i % W > 1 && i % W < W - 2 && ((i / W) | 0) > 1) c.push(i); if (c.length) { c.sort((a, b) => Xn.mx[b] - Xn.mx[a] || a - b); houses.push(c[0]); } }
    if (X0) { const c = []; for (let i = 0; i < N; i++) if (free(i) && X0.mx[i] >= 12 && dryX(i) && far(i) && i % W > 1 && i % W < W - 2) c.push(i); if (c.length) { c.sort((a, b) => X0.mx[b] - X0.mx[a] || a - b); houses.push(c[0]); } }
    const vz = (G.zones.village || []).concat(G.zones.hamlet || []).filter(i => free(i) && wetB(i) && dryX(i));
    vz.sort((a, b) => B.mx[b] - B.mx[a] || a - b).forEach(i => { if (houses.length < want && far(i)) houses.push(i); });
    if (G.zones.village && !houses.length) return !!no(4);
    // and a few that are dry either way, close to the water: careless digging floods them
    const dryNear = []; for (let i = 0; i < N; i++) { if (!free(i) || B.mx[i] > 2 || !dryX(i) || X.mx[i] > 1 || !far(i)) continue; const y = (i / W) | 0, x = i % W; let wetBy = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (inside(x + dx, y + dy) && X.mx[ix(x + dx, y + dy)] > 20) wetBy++; if (wetBy >= 3 && x > 1 && x < W - 2 && y > 1 && y < H - 2) dryNear.push(i); }
    const rr = rnd('fp-h:' + R.seed + ':' + k), extra = R.dryHouses == null ? 2 : R.dryHouses;
    for (let q = 0; q < extra && dryNear.length; q++) { const i = dryNear.splice(rr.int(dryNear.length), 1)[0]; if (far(i)) houses.push(i); }
    houses.forEach(i => { L.objs.push({ t: 'house', c: [i] }); L.lock[i] = 1; });
    // fields in their zones: the patch where the fix brings the most water that the plain rain doesn't
    for (const fz of (G.zones.fields || [])) {
      const XX = fz.alt && X2 ? X2 : X, BB = fz.terrace && X0 ? X0 : B;
      let best = -1, at = null;
      const inz = new Set(fz.z), taken = new Set(); L.objs.forEach(o => o.c.forEach(i => taken.add(i)));
      for (const [fw, fh] of [[fz.w, fz.h], [fz.h, fz.w], [2, 2]]) for (const i0 of fz.z) {
        const x0 = i0 % W, y0 = (i0 / W) | 0, c = [];
        let ok = x0 + fw <= W - 1 && y0 + fh <= H - 1, sum = 0;
        for (let y = y0; ok && y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) { const i = ix(x, y); if (!inz.has(i) || !free(i) || taken.has(i) || (G.zones.village || []).includes(i)) { ok = false; break; } c.push(i); sum += XX.soak[i] - (fz.any ? 1 : 2) * BB.soak[i]; }
        const v = ok ? sum / c.length * (c.length >= 6 ? 1.15 : 1) : -1;
        if (ok && v > best) { best = v; at = c; }
      }
      if (!at || best < 2000) return !!no(11);
      at.forEach(i => { L.lock[i] = 1; });
      L.objs.push({ t: 'field', c: at, who: fz.who, any: fz.any, alt: fz.alt ? 1 : 0, need: 0, drown: 0, terrace: fz.terrace && X0 ? 1 : 0 });
    }
    // what fields and ponds need lies between what each rain gives them
    for (const o of L.objs) {
      if (o.t !== 'field' && o.t !== 'pond') continue;
      const XX = o.alt && X2 ? X2 : X;
      const avg = S => Math.floor(o.c.reduce((s, i) => s + S.w[i], 0) / o.c.length), top = S => o.c.reduce((m, i) => Math.max(m, S.mx[i]), 0);
      if (o.t === 'pond') { const x = Math.min(avg(X), X2 ? avg(X2) : 1e9); if (x < 12) return !!no(5); o.need = Math.max(6, Math.floor(x * 0.6)); continue; }
      const b = soakOf(o.terrace ? X0 : B, o), x = soakOf(XX, o);
      if (x < b * 1.5 + 20) return !!no(6);
      o.need = Math.floor(b + (x - b) * 0.5);
      o.drown = Math.max(top(XX) + 25, 60);
      if (X0 && !o.alt) { const t0 = top(X0); if (t0 >= top(XX) + 16) o.drown = top(XX) + ((t0 - top(XX)) >> 1); }
      if (XX.salt) { const sx = o.c.reduce((a, i) => a + XX.salt[i], 0); o.salt = Math.max(40, sx * 3); }
    }
    // a mill where the fix sends more water past it; the village downstream gets what you send
    if (R.mill) {
      let best = -1, bi = -1; for (let i = 0; i < N; i++) { if (!free(i) || L.lock[i]) continue; const g = X.fx[i] - B.fx[i]; if (X.fx[i] > 300 && g > best) { best = g; bi = i; } }
      if (bi < 0 || best < 150) return !!no(7);
      L.objs.push({ t: 'mill', c: [bi], need: Math.floor((B.fx[bi] + X.fx[bi]) / 2) }); L.lock[bi] = 1;
    }
    if (R.down) { if (X.out - B.out < 150) return !!no(8); L.objs.push({ t: 'down', c: [], need: Math.floor((B.out + X.out) / 2) }); }
    // a few heights written on the sheet; trees where it stays dry
    const tr = rnd('fp-t:' + R.seed + ':' + k);
    for (let q = 0; q < 80; q++) { const x = 1 + tr.int(W - 2), y = 1 + tr.int(H - 2), i = ix(x, y); if (!L.lock[i] && X.mx[i] <= 2 && B.mx[i] <= 2 && L.mat[i] !== ROCK && !touched.has(i) && !L.trees.includes(i)) L.trees.push(i); }
    for (let q = 0; q < 4; q++) { const x = 3 + tr.int(W - 6), y = 3 + tr.int(H - 6); if (!L.lock[ix(x, y)]) L.marks.push({ i: ix(x, y), why: '' }); }
    return true;
  }
  // What the making found, small enough to keep in a file: the rest comes from the recipe again
  function pack(L, from) {
    return { k: L.k, o: L.objs.slice(from).map(o => [o.t, o.c, o.need || 0, o.drown || 0, o.salt || 0, o.who || '', o.any || '', o.alt || 0]),
      n: L.objs.slice(0, from).map(o => o.need || 0), m: L.marks.slice(L.marks.length - 4).map(m => m.i), tr: L.trees, s: L.sol, a: L.alt || null, par: L.par, sh: L.shovels, wn: L.window || null };
  }
  // A valley from its recipe and what its making found: no rain needed
  function unpack(R, P) {
    const { L } = prepare(R, P.k);
    P.n.forEach((v, q) => { if (L.objs[q]) L.objs[q].need = v; });
    P.o.forEach(o => { const ob = { t: o[0], c: o[1], need: o[2], drown: o[3], salt: o[4], who: o[5], any: o[6], alt: o[7] }; L.objs.push(ob); if (o[0] !== 'down') ob.c.forEach(i => { L.lock[i] = 1; }); });
    P.m.forEach(i => L.marks.push({ i, why: '' }));
    L.trees = P.tr.slice(); L.sol = P.s; L.alt = P.a; L.par = P.par; L.shovels = P.sh; L.window = P.wn || null;
    return L;
  }
  // without slices (node, tests, the builder)
  function make(R, k) { const it = making(R, k); let v; do { v = it.next(); } while (!v.done); return v.value; }


  // =========================================================================
  // The valleys played, in this order (ids of the builder's seventy: stars are kept by id)
  // =========================================================================
  const ORDER = ['v1-1', 'v1-2', 'v1-3', 'v1-4', 'v1-7', 'v2-2', 'v3-4', 'v2-3', 'v6-1', 'v4-1', 'v7-1', 'v3-1', 'v5-1', 'v4-2', 'v2-1',
    'v3-2', 'v4-3', 'v6-2', 'v2-4', 'v5-5', 'v1-6', 'v3-7', 'v2-8', 'v4-4', 'v7-2', 'v5-9', 'v6-4', 'v3-3', 'v2-9', 'v6-5',
    'v7-3', 'v1-9', 'v5-2', 'v4-5', 'v6-8', 'v3-8', 'v7-4', 'v5-3', 'v2-6', 'v4-8', 'v5-8', 'v6-10', 'v7-8', 'v4-10', 'v7-10'];
  const DAY = /^\d{4}-\d\d-\d\d$/, KEPT = new Set(ORDER);
  // valleys where even the best known way wets somebody's feet: there the star for dry feet is not asked
  const WETFEET = new Set(['v2-3', 'v6-1', 'v7-1', 'v5-1', 'v3-2', 'v4-3', 'v3-7', 'v6-4', 'v7-3', 'v3-8']);

  // What is kept on all devices: stars and fewest shovelfuls per valley, stars per daily valley.
  // Older data (medals of valleys no longer played, story choices, pages read) falls away.
  function clean(o) {
    o = o && typeof o === 'object' ? o : {};
    const s = { v: {}, u: {}, d: {} }, num = (x, a, b) => (typeof x === 'number' && isFinite(x) ? K.clamp(Math.round(x), a, b) : null);
    if (o.v && typeof o.v === 'object') Object.keys(o.v).forEach(k => { const v = num(o.v[k], 0, 3); if (KEPT.has(k) && v) s.v[k] = v; });
    if (o.u && typeof o.u === 'object') Object.keys(o.u).forEach(k => { const v = num(o.u[k], 1, 9); if (KEPT.has(k) && v != null) s.u[k] = v; });
    if (o.d && typeof o.d === 'object') Object.keys(o.d).filter(k => DAY.test(k)).sort().slice(-400).forEach(k => { const v = num(o.d[k], 0, 3); if (v != null) s.d[k] = v; });
    return s;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const o = clean(a);
    Object.keys(b.v).forEach(k => { o.v[k] = Math.max(o.v[k] || 0, b.v[k]); });
    Object.keys(b.u).forEach(k => { o.u[k] = o.u[k] == null ? b.u[k] : Math.min(o.u[k], b.u[k]); });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.max(o.d[k] == null ? -1 : o.d[k], b.d[k]); });
    return clean(o);
  }
  // ★ saved, ★ nobody even got wet feet (where that can be done), ★ no more shovelfuls than needed
  const stars = (j, used, L) => (j.win ? 1 + (j.damp && !L.wetOk && !WETFEET.has(L.id) ? 0 : 1) + (used <= L.par ? 1 : 0) : 0);
  // shovelfuls one may use: easy one more, hard only as many as needed
  const allowed = (L, diff) => (diff === 0 ? L.shovels + 1 : diff === 2 ? L.par : L.shovels);
  // how many valleys are open: the first, and the one after any that was saved
  function opened(st) { let n = 1; ORDER.forEach((id, i) => { if (st.v[id]) n = Math.max(n, i + 2); }); return Math.min(n, ORDER.length); }

  // A valley from a word (or a day): one of the catalog's deeper kinds, on ground of its own
  function freeRecipe(list, word) {
    const deep = list.filter(x => x.st >= 2 && !x.ch && !(x.m || []).some(m => m[1] && m[1].any)), from = deep.length ? deep : list;
    const r = rnd('fp-free:' + word), base = from[r.int(from.length)], R = {};
    Object.keys(base).forEach(k => { if (k !== 'P' && k !== 'name' && k !== 'ch' && k !== 'when' && k !== 'id') R[k] = base[k]; });
    R.id = 'free'; R.seed = 'free:' + word; R.spare = 1; R.lo = 3; R.hi = 5; R.honest = 40;
    return R;
  }
  // The daily valley, made and proved here, in slices (a generator). → { R, k, L } or null
  function* dailyMaking(list, day) {
    const pool = list.filter(R => !R.when && !R.ch);
    let k = 0, R = freeRecipe(pool, 'day:' + day);
    while (k <= 40) {
      const L = yield* making(R, k);
      if (L) return { R, k, L };
      k++; if (k % 6 === 0) R = freeRecipe(pool, 'day:' + day + '#' + k);
    }
    return null;
  }
  function daily(list, day) { const it = dailyMaking(list, day); let v; do { v = it.next(); } while (!v.done); return v.value; }

  const Game = { ORDER, WETFEET, clean, merge, stars, allowed, opened, freeRecipe, dailyMaking, daily, sideOf, honest, prepare, place, pack, unpack, fillLakes, soakOf,
    W, H, N, STEPS, WET, DAMP, ROADWET, LOAM, ROCK, SAND, CLAY, STAMP, ix, rnd, seedOf, shovel, shovelNo, ground, newSim, step, run, judge, tide, making, make, land, STYLE };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget: the valley in relief, a shovel in the finger, and the rain
  // =========================================================================
  Cade.loadCSS('floodplain.css');
  const ID = 'floodplain', DIR = './txt/widgets/floodplain/';
  let VAL = null;
  const loadVal = () => (VAL ? Promise.resolve() : K.load(DIR + 'floodplain-valleys.js').then(() => { VAL = window.__floodplainValleys; if (!VAL) throw new Error('no valleys'); }));
  const svg = d => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    spade: '<svg class="fp-spade" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.5l6 6M17.5 6.5 10 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10 14l-4.5-.5-2 2 .5 4.5 4.5.5 2-2z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    rain: svg('<path d="M7 14a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 18 7.5 3.5 3.5 0 0 1 17.5 14z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>'),
    skip: svg('<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/>'),
    stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>'),
    land: svg('<path d="M3 18l5-7 4 4 3-3 6 6z"/><circle cx="16.5" cy="7" r="2"/>'),
    box: svg('<path d="M3 17l4-5 3 3 4-6 7 8"/><path d="M3 20h18"/><path d="M14 3.5v3M12.5 5h3"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>')
  };
  const SPEED = 105, SLOW = 58, LS = 6, LW = W * LS, LH = H * LS, WS = 3, WW = W * WS, WH = H * WS;
  const WAVE = new Float32Array(256); for (let q = 0; q < 256; q++) WAVE[q] = 0.5 + 0.5 * Math.sin(q / 256 * 6.2832);
  // colors of the land, low to high: meadow, grass, dry grass, ocher, brown, pale rock, snow
  const RAMP = [[0, 78, 128, 66], [0.18, 108, 152, 76], [0.36, 158, 176, 96], [0.54, 206, 178, 112], [0.72, 186, 152, 116], [0.88, 218, 208, 192], [1, 248, 246, 240]];
  function ramp(t, o) {
    t = t < 0 ? 0 : t > 1 ? 1 : t; let k = 1; while (k < RAMP.length - 1 && RAMP[k][0] < t) k++;
    const a = RAMP[k - 1], b = RAMP[k], f = (t - a[0]) / (b[0] - a[0] || 1);
    o[0] = a[1] + (b[1] - a[1]) * f; o[1] = a[2] + (b[2] - a[2]) * f; o[2] = a[3] + (b[3] - a[3]) * f; return o;
  }
  // per pixel of a picture s pixels to the cell: the cells it lies between, and how far
  function grid(s) {
    const w = W * s, h = H * s, o = { x0: new Int32Array(w), x1: new Int32Array(w), tx: new Float32Array(w), y0: new Int32Array(h), y1: new Int32Array(h), ty: new Float32Array(h) };
    for (let p = 0; p < w; p++) { const f = (p + 0.5) / s - 0.5, a = K.clamp(Math.floor(f), 0, W - 1); o.x0[p] = a; o.x1[p] = Math.min(W - 1, a + 1); o.tx[p] = K.clamp(f - a, 0, 1); }
    for (let p = 0; p < h; p++) { const f = (p + 0.5) / s - 0.5, a = K.clamp(Math.floor(f), 0, H - 1); o.y0[p] = a; o.y1[p] = Math.min(H - 1, a + 1); o.ty[p] = K.clamp(f - a, 0, 1); }
    return o;
  }
  const GL = grid(LS), GW = grid(WS);
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function open() {
    const F = K.panel({
      id: ID, title: '🌊 Floodplain', game: true, sound: true, size: [520, 800],
      html: `
        <div class="ck-stats">
          <div class="ck-stat fp-what"><span class="ck-k" data-k="what">Level</span><b class="ck-v" data-v="what">…</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="left">Shovelfuls</span><b class="ck-v fp-pips" data-v="left"></b></div>
          <div class="ck-stat"><span class="ck-k">Best</span><b class="ck-v" data-v="best"></b></div>
        </div>
        <div class="ck-stage fp-stage"><canvas class="ck-hold" role="img" aria-label="Map of the valley"></canvas>
          <div class="fp-end" hidden role="status"><div class="fp-got"></div><button type="button" class="ck-b soft" data-act="again">${K.icon('restart')}Again</button><button type="button" class="ck-b go" data-act="next">Next</button></div>
          <div class="fp-wait" hidden><span></span></div>
        </div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}<span>Undo</span></button>
          <button class="ck-tool fp-go" data-act="rain"><i class="fp-ic">${ICON.rain}</i><span data-l="rain">Rain</span></button>
          <button class="ck-tool" data-act="third"><i class="fp-ic">${K.icon('restart')}</i><span data-l="third">Reset</span></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: VAL && D.state.d[K.dayKey()] != null ? 'Daily valley: done' : 'Daily valley', icon: 'calendar', run: () => startDaily() },
        { label: 'Sandbox', icon: 'plus', run: () => startSandbox() },
        cur && cur.mode !== 'v' ? { label: 'Back to the levels', icon: 'left', run: () => startLevel(lastLevel()) } : null],
      help: `<p>Drag on the map: earth comes out where you start and lands where you let go.</p>
        <p>The blue drops show where water runs right now.</p>
        <p><b>Rain</b>: keep the houses dry, fill the fields' gauges, turn the wheels.</p>
        <p>Tap a sluice while it rains to open it.</p>
        <p>Stars: saved · no wet feet · few shovelfuls.</p>`,
      layout: () => layout(), save: () => save(), back, keys,
      pause: () => { quiet(); }, resume: () => { wake(); }
    });
    if (!F) return;
    F.head.settings.innerHTML = ICON.gear;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { game: null, diff: 1, lines: 1, day: null });
    const stage = F.q('.ck-stage'), C = F.canvas(F.q('canvas')), LP = F.loop(tick, false), endBar = F.q('.fp-end'), waitEl = F.q('.fp-wait');
    const LC = document.createElement('canvas'), LG = LC.getContext('2d');           // the contour lines, at the size of the screen
    const TC = document.createElement('canvas'); TC.width = LW; TC.height = LH; const TG = TC.getContext('2d'), IMG = TG.createImageData(LW, LH);   // the land
    const WC = document.createElement('canvas'); WC.width = WW; WC.height = WH; const WG = WC.getContext('2d'), WIMG = WG.createImageData(WW, WH);   // the water
    let wet = false;                                                                 // is there water to draw
    const still = K.still();
    // cur: { mode 'v' | 'd' | 's', idx, id, day, name, L, moves, allow }
    let cur = null, gr = null, show = null, disp = new Float32Array(N), moving = false, lo = 0, hi = 1, S = null, phase = 'plan', res = null, stain = null;
    let V = { rot: false, cs: 8, ox: 0, oy: 0 }, downDirty = false, linesDirty = true, landDirty = true, waterDirty = true;
    let drag = null, cursor = null, pick = null, drops = [], dust = [], clods = [], shake = 0, lastTouch = 0, acc = 0, spawnAcc = 0, streak = 0, ghostT = 0;
    let dn = new Int32Array(N), seen = null, lit = new Uint8Array(0), rainOn = false, sandL = null, idleSteps = 0, job = null, sound = null, made = null;
    let hold = 0, rise = [], flooded = new Uint8Array(0), filled = new Uint8Array(0), lastIdx = 0, qs = [0, 1], acc8 = new Float32Array(N), LUT = new Float32Array(3), lutLo = 0;

    // ---- the valleys
    loadVal().then(() => {
      if (!F.open) return;
      const g = P.game;
      if (g && g.mode === 'd' && g.day === K.dayKey() && P.day && P.day.day === g.day) startDaily(g.moves);
      else if (g && g.mode === 's' && typeof g.idx === 'number') startSandbox(g.idx, g.moves);
      else {
        const top = opened(D.state);
        let idx = g && g.mode === 'v' ? ORDER.indexOf(g.id) : -1;
        if (idx < 0 || idx >= top) idx = Math.min(top - 1, firstUnsaved());
        startLevel(idx, g && g.mode === 'v' && g.id === ORDER[idx] ? g.moves : null);
      }
      F.later(() => prepareDaily(), 1500);
    }, () => { if (F.open) F.flash('The valleys didn’t load. Try again later.', 4000); });

    const byId = id => VAL.list.find(R => R.id === id);
    function firstUnsaved() { const i = ORDER.findIndex(id => !D.state.v[id]); return i < 0 ? ORDER.length - 1 : i; }
    function lastLevel() { return K.clamp(lastIdx, 0, opened(D.state) - 1); }
    function setUp(o, L, moves) {
      cur = Object.assign({ moves: [] }, o, { L });
      cur.allow = cur.mode === 's' ? 99 : allowed(L, P.diff);
      (Array.isArray(moves) ? moves : []).forEach(m => { if (Array.isArray(m) && m.length === 4 && m.every(v => Number.isInteger(v)) && cur.moves.length < cur.allow) { const g0 = ground(L, cur.moves); if (!shovelNo(L, g0.g, g0.mat, m)) cur.moves.push(m); } });
      // colors by rank: as much meadow as rock on every map, so valley and ridge always differ
      const hs = Array.from(L.h).sort((x, y) => x - y); lo = hs[0]; hi = Math.max(lo + 20, hs[N - 1]);
      qs = []; for (let q = 0; q <= 16; q++) qs.push(hs[Math.min(N - 1, Math.round(q / 16 * (N - 1)))]);
      // the color of every height, a quarter of a decimeter apart, from well below the lowest to well above the highest
      lutLo = lo - 40; const n = Math.ceil((hi + 60 - lutLo) * 4), c = [0, 0, 0]; LUT = new Float32Array(n * 3);
      for (let q = 0; q < n; q++) { const h = lutLo + q / 4, band = Math.floor(h / 10) * 10 + 5; ramp(rank(band * 0.75 + h * 0.25), c); LUT[q * 3] = c[0]; LUT[q * 3 + 1] = c[1]; LUT[q * 3 + 2] = c[2]; }
      S = null; phase = 'plan'; res = null; stain = null; drag = null; pick = null; drops = []; dust = []; clods = []; rainOn = false; sandL = null; idleSteps = 0;
      flooded = new Uint8Array(L.objs.length); filled = new Uint8Array(L.objs.length); seen = null;
      regrade(true); waterDirty = true;
      endBar.hidden = true; waitEl.hidden = true; F.unsheet();
      if (cur.mode === 's') { sandL = sandbox(L); S = newSim(sandL, { moves: cur.moves, open: L.gates.map(() => null) }); }
      hud(); save(); layout();
      C.el.setAttribute('aria-label', 'Map of ' + (o.name || 'the valley'));
      teach();
      wake();
    }
    function startLevel(idx, moves) {
      idx = K.clamp(idx | 0, 0, ORDER.length - 1); lastIdx = idx;
      const R = byId(ORDER[idx]);
      setUp({ mode: 'v', idx, id: R.id, name: R.name }, unpack(R, R.P), moves);
    }
    function startSandbox(idx, moves) {
      idx = K.clamp(idx == null ? (cur && cur.mode === 'v' ? cur.idx : lastLevel()) : idx, 0, ORDER.length - 1);
      const R = byId(ORDER[idx]);
      setUp({ mode: 's', idx, id: R.id, name: R.name }, unpack(R, R.P), moves);
    }
    // the daily valley: made in slices soon after the panel opens, kept for the day
    function prepareDaily(then) {
      const day = K.dayKey();
      if (P.day && P.day.day === day && P.day.P) { if (then) then(); return; }
      if (job) { job.then = then || job.then; return; }
      const it = dailyMaking(VAL.list, day), me = job = { then };
      const slice = () => {
        if (job !== me || !F.open) return;
        const t0 = performance.now();
        while (performance.now() - t0 < 8) {
          const v = it.next(); if (!v.done) continue;
          job = null;
          if (!v.value) { if (me.then) { waitEl.hidden = true; F.flash('No daily valley today. Try the sandbox.'); } return; }
          const L = v.value.L; P.set('day', { day, R: v.value.R, P: L.pack, wet: judge(L, run(L, L.sol)).damp ? 1 : 0 });
          if (me.then) me.then();
          return;
        }
        F.later(slice, me.then ? 0 : 30);
      };
      F.later(slice, 0);
    }
    function startDaily(moves) {
      const day = K.dayKey();
      if (!(P.day && P.day.day === day && P.day.P)) { waitEl.hidden = false; waitEl.firstChild.textContent = 'Drawing today’s valley…'; prepareDaily(() => { waitEl.hidden = true; startDaily(moves); }); return; }
      let L = null; try { L = unpack(P.day.R, P.day.P); } catch (e) { L = null; }
      if (!L) { P.set('day', null); return startDaily(moves); }
      L.wetOk = !!P.day.wet;
      setUp({ mode: 'd', day, name: 'Daily valley' }, L, moves);
    }
    function save() { if (cur) P.set('game', { mode: cur.mode, id: cur.id, idx: cur.idx, day: cur.day, moves: cur.moves.map(m => m.slice()) }); }

    // ---- the ground as the shovelfuls left it (and as the finger would leave it)
    function regrade(jump) {
      gr = ground(cur.L, cur.moves); setShow(gr.g, jump);
    }
    function setShow(g, jump) {
      show = g; if (jump) disp = Float32Array.from(g); moving = true; landDirty = true; linesDirty = true;
      if (jump || !LP.on) downhill(); else downDirty = true;
      wake();
    }
    // where a drop goes from every cell: down the steepest of its eight neighbors; across flat ground toward where it
    // can leave (a flood from the bottom edge finds that way); nowhere, at the bottom of a real hollow
    function downhill() {
      const L = cur.L, s = new Float32Array(N), w0 = L.w0, sea = !!L.sea;
      for (let i = 0; i < N; i++) s[i] = 10 * (show[i] + (L.gate[i] >= 0 && !(S && S.open[L.gate[i]] >= 0) ? L.gates[L.gate[i]].up : 0));
      if (w0 && phase === 'plan' && !S) for (let q = 0; q < w0.length; q += 2) s[w0[q]] += w0[q + 1];
      // the flood: from the bottom row up, each cell reached from the lowest way out
      const F = new Float32Array(N).fill(Infinity), via = new Int32Array(N).fill(-2), heap = [];
      const push = i => { heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (F[heap[p]] <= F[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
      const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && F[heap[a]] < F[heap[m]]) m = a; if (b < heap.length && F[heap[b]] < F[heap[m]]) m = b; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
      for (let x = 0; x < W; x++) { const i = ix(x, H - 1); F[i] = s[i]; push(i); }
      const order = new Int32Array(N); let no = 0;
      while (heap.length) { const i = pop(); order[no++] = i; for (let k = 0; k < 4; k++) { const j = NB[i * 4 + k]; if (j < 0 || F[j] !== Infinity) continue; F[j] = Math.max(s[j], F[i] + 0.01); via[j] = i; push(j); } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = ix(x, y); let best = -1, bd = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy || !inside(x + dx, y + dy)) continue;
          const j = ix(x + dx, y + dy), d = (s[i] - s[j]) / (dx && dy ? 1.414 : 1);
          if (d > bd) { bd = d; best = j; }
        }
        if (best < 0) best = F[i] - s[i] >= 15 ? -1 : via[i];
        dn[i] = y === H - 1 && !sea && bd < 6 ? -2 : best;
      }
      // how much water passes each cell: a little rain on every cell, the springs and the river on theirs, all sent downhill
      // (the flood met the cells from low to high: taken the other way round, every cell comes before the one it drains to)
      acc8.fill(1); sources().forEach(([i, n]) => { acc8[i] += n * 30; });
      for (let q = no - 1; q >= 0; q--) { const i = order[q], j = dn[i]; if (j >= 0) acc8[j] += acc8[i]; }
    }

    // ---- where the map lies on the screen: upright, or turned so the river runs left to right on a wide screen
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      C.size(w, h);
      const rot = w > h * 1.08, cw = rot ? H : W, ch = rot ? W : H, cs = Math.max(2, Math.min((w - 2) / cw, (h - 2) / ch));
      V = { rot, cs, ox: Math.round((w - cw * cs) / 2), oy: Math.round(Math.min((h - ch * cs) / 2, 4)), bw: cw * cs, bh: ch * cs };
      const k = C.k; LC.width = Math.round(w * k); LC.height = Math.round(h * k);
      landDirty = true; linesDirty = true; draw();
    }
    const toS = (x, y) => (V.rot ? [V.ox + y * V.cs, V.oy + (W - x) * V.cs] : [V.ox + x * V.cs, V.oy + y * V.cs]);
    const toC = (X, Y) => (V.rot ? [W - (Y - V.oy) / V.cs, (X - V.ox) / V.cs] : [(X - V.ox) / V.cs, (Y - V.oy) / V.cs]);
    const cellXY = i => toS(i % W + 0.5, ((i / W) | 0) + 0.5);
    function inCells(g) { const k = C.k, c = V.cs; if (V.rot) g.setTransform(0, -c * k, c * k, 0, V.ox * k, (V.oy + W * c) * k); else g.setTransform(c * k, 0, 0, c * k, V.ox * k, V.oy * k); }

    // ---- the land in relief: colored by height in bands of a meter, lit from the upper left of the screen
    function paintLand() {
      landDirty = false;
      const sh = new Float32Array(N), ta = new Float32Array(N), tr = new Float32Array(N), tg = new Float32Array(N), tb = new Float32Array(N);
      // fresh earth: dark where it was dug, brown where it was piled
      const dug = new Float32Array(N), piled = new Float32Array(N), ms = cur.moves.concat(drag && drag.ok ? [drag.m] : []);
      ms.forEach(m => STAMP.forEach(([ox, oy, v]) => { if (inside(m[0] + ox, m[1] + oy)) dug[ix(m[0] + ox, m[1] + oy)] += v; if (inside(m[2] + ox, m[3] + oy)) piled[ix(m[2] + ox, m[3] + oy)] += v; }));
      const lx = V.rot ? 0.5 : -0.5, ly = -0.5, lz = 0.71, Z = 0.16;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = ix(x, y);
        const gx = (disp[ix(Math.min(W - 1, x + 1), y)] - disp[ix(Math.max(0, x - 1), y)]) / (x && x < W - 1 ? 2 : 1);
        const gy = (disp[ix(x, Math.min(H - 1, y + 1))] - disp[ix(x, Math.max(0, y - 1))]) / (y && y < H - 1 ? 2 : 1);
        const nx = -gx * Z, ny = -gy * Z, nl = Math.sqrt(nx * nx + ny * ny + 1);
        sh[i] = K.clamp(1 + 1.25 * ((nx * lx + ny * ly + lz) / nl - lz), 0.5, 1.35);
        // kinds of earth, and where the last rain stood: a tint toward a color
        const m = gr.mat[i]; let a = 0, r = 0, g = 0, b = 0;
        if (m === ROCK) { a = 0.3; r = 150; g = 146; b = 138; } else if (m === SAND) { a = 0.22; r = 232; g = 214; b = 152; } else if (m === CLAY) { a = 0.12; r = 176; g = 116; b = 84; }
        if (dug[i] || piled[i]) { const f = Math.min(0.55, (dug[i] + piled[i]) * 0.09), dr = dug[i] > piled[i]; const R2 = dr ? 84 : 150, G2 = dr ? 60 : 112, B2 = dr ? 40 : 72; r = (r * a + R2 * f) / (a + f); g = (g * a + G2 * f) / (a + f); b = (b * a + B2 * f) / (a + f); a = a + f - a * f; }
        if (stain && stain[i]) { const s2 = 0.4 * stain[i] / 255; r = (r * a + 64 * s2) / (a + s2); g = (g * a + 70 * s2) / (a + s2); b = (b * a + 72 * s2) / (a + s2); a = a + s2 - a * s2; }
        ta[i] = a; tr[i] = r * a; tg[i] = g * a; tb[i] = b * a;
      }
      const d = IMG.data, X0 = GL.x0, X1 = GL.x1, TX = GL.tx, top = LUT.length / 3 - 1;
      let p = 0;
      for (let py = 0; py < LH; py++) {
        const y0 = GL.y0[py] * W, y1 = GL.y1[py] * W, ty = GL.ty[py];
        for (let px = 0; px < LW; px++, p += 4) {
          const tx = TX[px], A = y0 + X0[px], B = y0 + X1[px], Cc = y1 + X0[px], E = y1 + X1[px];
          const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
          const h = disp[A] * w00 + disp[B] * w10 + disp[Cc] * w01 + disp[E] * w11;
          let q = ((h - lutLo) * 4) | 0; q = q < 0 ? 0 : q > top ? top : q; q *= 3;
          const s = sh[A] * w00 + sh[B] * w10 + sh[Cc] * w01 + sh[E] * w11, a = ta[A] * w00 + ta[B] * w10 + ta[Cc] * w01 + ta[E] * w11;
          let r = LUT[q], g = LUT[q + 1], b = LUT[q + 2];
          if (a > 0.01) { r = r * (1 - a) + tr[A] * w00 + tr[B] * w10 + tr[Cc] * w01 + tr[E] * w11; g = g * (1 - a) + tg[A] * w00 + tg[B] * w10 + tg[Cc] * w01 + tg[E] * w11; b = b * (1 - a) + tb[A] * w00 + tb[B] * w10 + tb[Cc] * w01 + tb[E] * w11; }
          d[p] = r * s; d[p + 1] = g * s; d[p + 2] = b * s; d[p + 3] = 255;
        }
      }
      TG.putImageData(IMG, 0, 0);
    }
    // where a height stands among all the map's heights, 0 to 1 (and a little beyond, for earth piled above the top)
    function rank(h) {
      if (h <= qs[0]) return 0; const n = qs.length - 1; if (h >= qs[n]) return 1;
      let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (qs[m] <= h) a = m; else b = m; }
      return (a + (h - qs[a]) / ((qs[b] - qs[a]) || 1)) / n;
    }
    // the water over it: depth between the cells, deeper is darker; where it runs fast, it shines
    function paintWater(t) {
      waterDirty = false;
      const L = cur.L, d = WIMG.data, wd = new Float32Array(N), sp = new Float32Array(N);
      let any = false;
      if (S) for (let i = 0; i < N; i++) { wd[i] = S.w[i]; if (S.w[i] > 1) any = true; sp[i] = Math.min(1, (Math.abs(S.vx[i]) + Math.abs(S.vy[i])) / 14); }
      else if (L.w0) { any = true; for (let q = 0; q < L.w0.length; q += 2) wd[L.w0[q]] = L.w0[q + 1]; }
      wet = any; if (!any) return;
      const ph = (t || 0) / 260, X0 = GW.x0, X1 = GW.x1, TX = GW.tx;
      let p = 0;
      for (let py = 0; py < WH; py++) {
        const y0 = GW.y0[py] * W, y1 = GW.y1[py] * W, ty = GW.ty[py];
        for (let px = 0; px < WW; px++, p += 4) {
          const tx = TX[px], a = y0 + X0[px], b = y0 + X1[px], c = y1 + X0[px], e = y1 + X1[px];
          const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
          const dep = wd[a] * w00 + wd[b] * w10 + wd[c] * w01 + wd[e] * w11;
          if (dep <= 1.2) { d[p + 3] = 0; continue; }
          const al = Math.min(0.88, (dep - 1.2) / 6 * 0.7 + 0.16), k = Math.min(1, dep / 70);
          let wr = 110 - 84 * k, wg = 182 - 84 * k, wb = 236 - 56 * k;
          const s = sp[a] * w00 + sp[b] * w10 + sp[c] * w01 + sp[e] * w11;
          if (s > 0.05) { const hl = s * WAVE[((px * 0.9 + py * 0.6 - ph * (2 + 6 * s)) * 40.7) & 255] * 45; wr += hl; wg += hl; wb += hl * 0.5; }
          d[p] = wr; d[p + 1] = wg; d[p + 2] = wb; d[p + 3] = al * 255;
        }
      }
      WG.putImageData(WIMG, 0, 0);
    }
    // contour lines every meter, a darker one every five: marching squares over the cells' centers
    function paintLines() {
      linesDirty = false;
      const g = LG; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, LC.width, LC.height);
      if (!P.lines) return;
      inCells(g);
      const minor = new Path2D(), major = new Path2D();
      const seg = (path, ax, ay, bx, by) => { path.moveTo(ax, ay); path.lineTo(bx, by); };
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const a = disp[ix(x, y)], b = disp[ix(x + 1, y)], c = disp[ix(x + 1, y + 1)], d = disp[ix(x, y + 1)];
        const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d);
        for (let lv = Math.ceil(mn / 10) * 10; lv < mx; lv += 10) {
          if (lv === mn) continue;
          const pts = [], cx = x + 0.5, cy = y + 0.5;
          const e = (p, q, px, py, qx, qy) => { if ((p < lv) !== (q < lv)) { const t = (lv - p) / (q - p); pts.push(px + (qx - px) * t, py + (qy - py) * t); } };
          e(a, b, cx, cy, cx + 1, cy); e(b, c, cx + 1, cy, cx + 1, cy + 1); e(c, d, cx + 1, cy + 1, cx, cy + 1); e(d, a, cx, cy + 1, cx, cy);
          const path = lv % 50 === 0 ? major : minor;
          if (pts.length === 4) seg(path, pts[0], pts[1], pts[2], pts[3]);
          else if (pts.length === 8) { seg(path, pts[0], pts[1], pts[2], pts[3]); seg(path, pts[4], pts[5], pts[6], pts[7]); }
        }
      }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(60,40,20,0.30)'; g.lineWidth = 0.9 / V.cs; g.stroke(minor);
      g.strokeStyle = 'rgba(60,38,18,0.55)'; g.lineWidth = 1.5 / V.cs; g.stroke(major);
    }

    // ---- the picture
    function draw(t, keep) {
      if (!cur || !C.w) return;
      t = t || performance.now();
      if (landDirty && !keep) paintLand();
      if (waterDirty) paintWater(t);
      if (linesDirty) paintLines();
      const g = C.clear(), k = C.k, sx = shake > 0 && !still ? (Math.random() - 0.5) * 6 * shake : 0, sy = shake > 0 && !still ? (Math.random() - 0.5) * 6 * shake : 0;
      g.save(); g.translate(sx, sy);
      // a frame, a shadow
      g.fillStyle = 'rgba(0,0,0,0.18)'; K.rr(g, V.ox - 1, V.oy + 2, V.bw + 2, V.bh + 1, 6); g.fill();
      g.save(); K.rr(g, V.ox, V.oy, V.bw, V.bh, 5); g.clip();
      g.save(); inCells(g); g.imageSmoothingEnabled = true; g.drawImage(TC, 0, 0, W, H); if (wet) g.drawImage(WC, 0, 0, W, H); g.restore();
      g.setTransform(k, 0, 0, k, sx * k, sy * k);
      g.drawImage(LC, 0, 0, LC.width / k, LC.height / k);
      if (phase === 'plan' && !(cur.mode === 's' && rainOn)) drawStreams(g);
      drawThings(g, t);
      drawDrops(g, t);
      if (S && phase === 'rain' || (cur.mode === 's' && rainOn)) drawRain(g, t);
      g.restore();
      drawHand(g, t);
      drawDust(g);
      g.restore();
    }

    // ---- what stands on the land
    const isDone = () => phase === 'done' && res;
    function objState(o, k) {
      // → { p: 0..1 how far a goal is, bad: lost, ok: met, wet: feet wet }
      const L = cur.L;
      if (!S) return { p: 0 };
      const mx = c => c.reduce((m, i) => Math.max(m, cur.mode === 's' ? S.w[i] : S.mx[i]), 0);
      if (o.t === 'house' || o.t === 'barrow') { const v = mx(o.c); return { bad: v >= WET, wet: v >= DAMP && v < WET }; }
      if (o.t === 'road') return { bad: mx(o.c) >= ROADWET };
      if (o.t === 'field') { const v = soakOf(S, o), top = mx(o.c); return { p: o.need ? Math.min(1.2, v / o.need) : 1, drown: !!(o.drown && top > o.drown), ok: v >= o.need }; }
      if (o.t === 'pond') { const v = Math.floor(o.c.reduce((s, i) => s + S.w[i], 0) / o.c.length); return { p: o.need ? Math.min(1.2, v / o.need) : 1, ok: v >= o.need }; }
      if (o.t === 'mill') { const v = S.fx[o.c[0]]; return { p: Math.min(1.2, v / (o.need || 1)), ok: v >= o.need }; }
      if (o.t === 'down') { const v = S.out; return { p: Math.min(1.2, v / (o.need || 1)), ok: v >= o.need && (!o.most || v <= o.most) }; }
      return {};
    }
    function drawThings(g, t) {
      const L = cur.L, cs = V.cs, k = C.k, judged = isDone() ? res.items : null;
      const verdict = q => { if (!judged) return null; const r = judged.find(x => x.k === q); return r ? r.ok : null; };
      // trees where it stays dry
      g.fillStyle = 'rgba(38,78,40,0.85)';
      for (const i of L.trees) { if (S && S.w[i] > 6) continue; const [x, y] = cellXY(i), j = hash(i, 3); g.beginPath(); g.arc(x + (j - 0.5) * cs * 0.5, y + (hash(i, 5) - 0.5) * cs * 0.5, cs * (0.26 + j * 0.14), 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(120,170,90,0.55)';
      for (const i of L.trees) { if (S && S.w[i] > 6) continue; const [x, y] = cellXY(i), j = hash(i, 3); g.beginPath(); g.arc(x + (j - 0.5) * cs * 0.5 - cs * 0.08, y + (hash(i, 5) - 0.5) * cs * 0.5 - cs * 0.08, cs * 0.12, 0, 6.283); g.fill(); }
      // rock: gray speckles that can't be dug
      g.fillStyle = 'rgba(70,66,60,0.55)';
      for (let i = 0; i < N; i++) { if (gr.mat[i] !== ROCK) continue; const [x, y] = cellXY(i); for (let n = 0; n < 3; n++) g.fillRect(x + (hash(i, n) - 0.5) * V.cs * 0.9, y + (hash(i, n + 7) - 0.5) * V.cs * 0.9, 1.6, 1.6); }
      // roads and dikes under everything else
      L.objs.forEach((o, q) => {
        if (o.t === 'road') {
          g.save(); inCells(g); g.fillStyle = 'rgba(120,112,100,0.9)'; o.c.forEach(i => g.fillRect(i % W, (i / W) | 0, 1, 1));
          g.strokeStyle = 'rgba(245,240,220,0.8)'; g.lineWidth = 1.2 / cs; g.setLineDash([0.6, 0.6]); g.beginPath(); const y = ((o.c[0] / W) | 0) + 0.5; g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.restore();
          const st = objState(o, q); if (st.bad) { g.save(); inCells(g); g.fillStyle = 'rgba(70,140,210,0.55)'; o.c.forEach(i => { if (S.mx[i] >= ROADWET) g.fillRect(i % W, (i / W) | 0, 1, 1); }); g.restore(); }
        } else if (o.t === 'dike') {
          g.save(); inCells(g); g.strokeStyle = 'rgba(92,70,44,0.85)'; g.lineWidth = 0.55; g.lineCap = 'round'; g.beginPath(); o.c.forEach((i, n) => { const x = i % W + 0.5, y = ((i / W) | 0) + 0.5; n ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
        }
      });
      L.objs.forEach((o, q) => {
        const st = objState(o, q), vd = verdict(q);
        if (o.t === 'house') house(g, o.c[0], st, vd, t, q);
        else if (o.t === 'barrow') barrow(g, o, st, vd);
        else if (o.t === 'field' || o.t === 'pond') field(g, o, st, vd, t);
        else if (o.t === 'mill') mill(g, o, st, vd, t);
        else if (o.t === 'spring') spring(g, o, t);
        else if (o.t === 'culvert') { const [x, y] = cellXY(o.c[0]); g.fillStyle = '#2b2620'; g.beginPath(); g.arc(x, y + cs * 0.15, cs * 0.42, Math.PI, 0); g.closePath(); g.fill(); }
        else if (o.t === 'crack') { g.save(); inCells(g); g.strokeStyle = '#3a2a1a'; g.lineWidth = 0.16; g.beginPath(); o.c.forEach(i => { const x = i % W, y = (i / W) | 0; g.moveTo(x + 0.15, y + 0.2); g.lineTo(x + 0.45, y + 0.55); g.lineTo(x + 0.3, y + 0.7); g.lineTo(x + 0.8, y + 0.9); }); g.stroke(); g.restore(); }
        else if (o.t === 'sluice') sluice(g, o, t);
        else if (o.t === 'down') town(g, o, st, vd);
      });
      // where the river comes in
      L.ins.forEach(f => { const [x, y] = toS(f.c[1] % W + 0.5, 0); chevron(g, x, y, t); });
      if (L.sea) sea(g, t);
      // the finger's shovelful: a ring where it digs, a ring where it piles
      if (pick) ring(g, pick[0], pick[1], 'rgba(255,255,255,0.9)', t);
      if (drag && drag.to) ring(g, drag.to[0], drag.to[1], drag.ok ? 'rgba(255,240,200,0.95)' : 'rgba(255,120,100,0.95)', t);
      if (cursor && !drag) { const [x, y] = toS(cursor[0] + 0.5, cursor[1] + 0.5); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.strokeRect(x - cs * 0.7, y - cs * 0.7, cs * 1.4, cs * 1.4); }
    }
    function ring(g, x, y, color, t) { const [X, Y] = toS(x + 0.5, y + 0.5), r = Math.max(26, V.cs * 2.2) + (still ? 0 : 2 * Math.sin(t / 140)); g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.arc(X, Y, r, 0, 6.283); g.stroke(); g.setLineDash([]); }
    function mark(g, x, y, ok, r) {
      g.lineWidth = Math.max(2, r * 0.28); g.lineCap = 'round';
      g.fillStyle = ok ? 'rgba(46,140,74,0.95)' : 'rgba(200,58,48,0.95)'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.strokeStyle = '#fff'; g.beginPath();
      if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.35); }
      else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
      g.stroke();
    }
    function house(g, i, st, vd, t, q) {
      const [x, y] = cellXY(i), s = Math.max(10, V.cs * 1.6), bob = st.bad && !still ? Math.sin(t / 180 + q) * 0.8 : 0;
      if (st.wet || st.bad) { g.strokeStyle = 'rgba(220,240,255,0.85)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y + s * 0.42, s * (0.7 + 0.1 * Math.sin(t / 200 + q)), s * 0.22, 0, 0, 6.283); g.stroke(); }
      // walls, roof, door
      g.fillStyle = '#f1e7d4'; g.fillRect(x - s * 0.42, y - s * 0.1, s * 0.84, s * 0.5);
      g.fillStyle = st.bad ? '#8f3d2e' : '#b4523a'; g.beginPath(); g.moveTo(x - s * 0.56, y - s * 0.08); g.lineTo(x, y - s * 0.58); g.lineTo(x + s * 0.56, y - s * 0.08); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(40,24,16,0.7)'; g.lineWidth = 1; g.stroke(); g.strokeRect(x - s * 0.42, y - s * 0.1, s * 0.84, s * 0.5);
      g.fillStyle = '#5b3a26'; g.fillRect(x - s * 0.1, y + s * 0.12, s * 0.2, s * 0.28);
      if (st.bad) {
        // water to the windows, and somebody on the roof, waving
        g.fillStyle = 'rgba(70,140,210,0.75)'; g.fillRect(x - s * 0.5, y + s * 0.12, s, s * 0.3);
        const hx = x + s * 0.05, hy = y - s * 0.62 + bob, wave = still ? 0 : Math.sin(t / 110 + q) * 0.5;
        g.strokeStyle = '#2b2b2b'; g.lineWidth = Math.max(1.2, s * 0.09); g.lineCap = 'round'; g.beginPath();
        g.moveTo(hx, hy); g.lineTo(hx, hy - s * 0.32);
        g.moveTo(hx, hy - s * 0.24); g.lineTo(hx - s * 0.22, hy - s * (0.5 + wave * 0.3));
        g.moveTo(hx, hy - s * 0.24); g.lineTo(hx + s * 0.22, hy - s * (0.5 - wave * 0.3)); g.stroke();
        g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(hx, hy - s * 0.42, s * 0.11, 0, 6.283); g.fill(); g.stroke();
        // a dog that swims round the first house that floods
        if (q === firstFlooded()) { const a = still ? 0 : t / 900, dx = x + Math.cos(a) * s * 1.2, dy = y + s * 0.5 + Math.sin(a) * s * 0.5; g.fillStyle = '#7a5434'; g.beginPath(); g.arc(dx, dy, s * 0.16, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(dx - s * 0.13, dy - s * 0.06, s * 0.06, s * 0.11, 0.5, 0, 6.283); g.ellipse(dx + s * 0.13, dy - s * 0.06, s * 0.06, s * 0.11, -0.5, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(230,245,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.arc(dx, dy + s * 0.05, s * 0.26, 0.3, 2.8); g.stroke(); }
      }
      if (vd != null && (vd === false || phase === 'done')) mark(g, x + s * 0.5, y - s * 0.5, vd, Math.max(6, s * 0.3));
    }
    function firstFlooded() { for (let q = 0; q < cur.L.objs.length; q++) if (flooded[q]) return q; return -1; }
    function barrow(g, o, st, vd) {
      const [x, y] = cellXY(o.c[4] != null ? o.c[4] : o.c[0]), s = V.cs;
      g.fillStyle = st.bad ? '#5f7f4c' : '#7d9a5a'; g.beginPath(); g.ellipse(x, y, s * 1.4, s * 1.1, 0, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(40,50,30,0.6)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#d6d1c4'; [[-0.6, 0.1], [0, -0.35], [0.6, 0.1]].forEach(([a, b]) => { g.fillRect(x + a * s - s * 0.15, y + b * s - s * 0.35, s * 0.3, s * 0.6); });
      if (st.bad) { g.fillStyle = 'rgba(70,140,210,0.6)'; g.beginPath(); g.ellipse(x, y + s * 0.4, s * 1.4, s * 0.5, 0, 0, 6.283); g.fill(); }
      if (vd != null && (vd === false || phase === 'done')) mark(g, x + s, y - s, vd, Math.max(6, s * 0.4));
    }
    function box(o) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; o.c.forEach(i => { const x = i % W, y = (i / W) | 0; [[x, y], [x + 1, y + 1]].forEach(([p, q]) => { const [X, Y] = toS(p, q); a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y); }); }); return [a, b, c - a, d - b]; }
    function field(g, o, st, vd, t) {
      const [x, y, w, h] = box(o), p = Math.min(1, st.p || 0), pond = o.t === 'pond';
      const dry = pond ? [150, 140, 110] : [196, 176, 118], wet = pond ? [70, 140, 200] : [92, 170, 70];
      g.fillStyle = 'rgb(' + dry.map((v, n) => Math.round(v + (wet[n] - v) * p)).join(',') + ')';
      g.fillRect(x, y, w, h);
      if (st.drown) { g.fillStyle = 'rgba(110,80,50,0.7)'; g.fillRect(x, y, w, h); }
      // rows of rice (reeds round a pond)
      g.strokeStyle = pond ? 'rgba(40,80,40,0.6)' : 'rgba(40,70,30,' + (0.25 + 0.5 * p) + ')'; g.lineWidth = 1; g.beginPath();
      const along = w >= h, n = Math.max(2, Math.floor((along ? h : w) / 5));
      for (let r = 1; r < n; r++) { if (along) { const yy = y + h * r / n; for (let xx = x + 2; xx < x + w - 1; xx += 4) { g.moveTo(xx, yy + 1); g.lineTo(xx + 1, yy - 2 - p * 2); } } else { const xx = x + w * r / n; for (let yy = y + 3; yy < y + h - 1; yy += 4) { g.moveTo(xx - 1, yy); g.lineTo(xx + 2 + p * 2, yy - 1); } } }
      g.stroke();
      g.strokeStyle = 'rgba(90,64,34,0.9)'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      // the gauge: how much it has drunk of what it needs
      const gh = Math.max(4, Math.min(7, V.cs * 0.55)), gy = y + h + 2, gw = Math.max(w, 22), gx = x + (w - gw) / 2;
      g.fillStyle = 'rgba(20,24,30,0.65)'; K.rr(g, gx - 1, gy - 1, gw + 2, gh + 2, 3); g.fill();
      g.fillStyle = st.drown ? '#a0663a' : p >= 1 ? '#5ad07a' : '#58a8f0'; K.rr(g, gx, gy, Math.max(2, gw * p), gh, 2); g.fill();
      if (vd != null && (vd === false || phase === 'done')) mark(g, x + w, y, vd, Math.max(6, V.cs * 0.55));
      else if (p >= 1 && !still) { g.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.3 * Math.sin(t / 120)) + ')'; g.beginPath(); g.arc(x + w - 3, y + 3, 2.2, 0, 6.283); g.fill(); }
    }
    function mill(g, o, st, vd, t) {
      const [x, y] = cellXY(o.c[0]), r = Math.max(8, V.cs * 1.1), a = S ? (o.spin = (o.spin || 0) + Math.min(0.4, (Math.abs(S.vx[o.c[0]]) + Math.abs(S.vy[o.c[0]])) * 0.02)) : 0;
      g.fillStyle = 'rgba(20,24,30,0.55)'; g.beginPath(); g.arc(x, y, r + 3, 0, 6.283); g.fill();
      g.strokeStyle = st.ok ? '#5ad07a' : '#58a8f0'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 1.5, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, st.p || 0)); g.stroke();
      g.strokeStyle = '#d9b98a'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r * 0.75, 0, 6.283);
      for (let s = 0; s < 6; s++) { const b = a + s * Math.PI / 3; g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r * 0.95, y + Math.sin(b) * r * 0.95); }
      g.stroke();
      if (vd != null && (vd === false || phase === 'done')) mark(g, x + r, y - r, vd, Math.max(6, V.cs * 0.5));
    }
    function spring(g, o, t) {
      const [x, y] = cellXY(o.c[0]), r = V.cs * 0.45;
      g.fillStyle = o.salt ? '#f4f4f0' : '#4aa6e8'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.strokeStyle = o.salt ? 'rgba(255,255,255,0.8)' : 'rgba(120,200,255,0.8)'; g.lineWidth = 1.2;
      if (!still) { const f = (t / 1200) % 1; g.globalAlpha = 1 - f; g.beginPath(); g.arc(x, y, r + f * V.cs, 0, 6.283); g.stroke(); g.globalAlpha = 1; }
      if (o.salt) { g.strokeStyle = '#8a8a80'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - r * 0.6, y); g.lineTo(x + r * 0.6, y); g.moveTo(x, y - r * 0.6); g.lineTo(x, y + r * 0.6); g.stroke(); }
    }
    function sluice(g, o, t) {
      const L = cur.L, gt = L.gates[o.k], [x, y] = toS(gt.x + 0.5, gt.y + 1), s = Math.max(10, V.cs * 1.2), open = S && S.open[o.k] >= 0;
      if (phase === 'rain' && !open && !still) { g.strokeStyle = 'rgba(255,230,120,' + (0.5 + 0.4 * Math.sin(t / 150)) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, s * 1.3, 0, 6.283); g.stroke(); }
      g.fillStyle = '#4a3a2a'; g.fillRect(x - s * 0.62, y - s * 0.55, s * 0.2, s * 1.1); g.fillRect(x + s * 0.42, y - s * 0.55, s * 0.2, s * 1.1);
      g.fillStyle = open ? 'rgba(160,120,70,0.9)' : '#9a6a3a'; const lift = open ? s * 0.55 : 0; g.fillRect(x - s * 0.44, y - s * 0.35 - lift, s * 0.88, s * 0.6);
      g.strokeStyle = 'rgba(40,24,10,0.8)'; g.lineWidth = 1; g.strokeRect(x - s * 0.44, y - s * 0.35 - lift, s * 0.88, s * 0.6);
      g.fillStyle = '#4a3a2a'; g.fillRect(x - s * 0.62, y - s * 0.7, s * 1.24, s * 0.16);
    }
    function town(g, o, st, vd) {
      // the town downstream that wants the river: at the bottom edge where the river leaves
      let bx = 0, bv = 1e9; for (let x = 0; x < W; x++) { const v = show[ix(x, H - 1)]; if (v < bv) { bv = v; bx = x; } }
      const [x, y] = toS(bx + 0.5, H - 1.4), s = Math.max(9, V.cs);
      g.fillStyle = 'rgba(20,24,30,0.6)'; K.rr(g, x - s * 1.6, y - s * 0.9, s * 3.2, s * 1.5, 4); g.fill();
      [[-0.8, 0], [0, -0.15], [0.8, 0]].forEach(([a, b]) => { g.fillStyle = '#f1e7d4'; g.fillRect(x + a * s - s * 0.3, y + b * s - s * 0.1, s * 0.6, s * 0.4); g.fillStyle = '#b4523a'; g.beginPath(); g.moveTo(x + a * s - s * 0.38, y + b * s - s * 0.1); g.lineTo(x + a * s, y + b * s - s * 0.45); g.lineTo(x + a * s + s * 0.38, y + b * s - s * 0.1); g.fill(); });
      const p = Math.min(1, st.p || 0); g.fillStyle = p >= 1 ? '#5ad07a' : '#58a8f0'; g.fillRect(x - s * 1.4, y + s * 0.38, s * 2.8 * p, 3);
      if (vd != null && (vd === false || phase === 'done')) mark(g, x + s * 1.6, y - s * 0.9, vd, Math.max(6, s * 0.4));
    }
    function chevron(g, x, y, t) {
      const s = Math.max(7, V.cs * 0.9), o = still ? 0 : ((t / 400) % 1) * s * 0.5;
      g.strokeStyle = 'rgba(40,120,210,0.95)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath();
      for (let n = 0; n < 2; n++) { const d = n * s * 0.5 + o; if (V.rot) { g.moveTo(x + d - s * 0.3, y - s * 0.5); g.lineTo(x + d + s * 0.1, y); g.lineTo(x + d - s * 0.3, y + s * 0.5); } else { g.moveTo(x - s * 0.5, y + d - s * 0.3 + 3); g.lineTo(x, y + d + s * 0.1 + 3); g.lineTo(x + s * 0.5, y + d - s * 0.3 + 3); } }
      g.stroke();
    }
    function sea(g, t) {
      const L = cur.L, lvl = S ? tide(L, S.t) : L.sea.mean, k = K.clamp((lvl - (L.sea.mean - L.sea.amp)) / (2 * L.sea.amp || 1), 0, 1);
      const [ax, ay] = toS(0, H), [bx, by] = toS(W, H), deep = V.cs * (0.4 + 0.6 * k);
      g.fillStyle = 'rgba(40,110,190,0.8)';
      if (V.rot) g.fillRect(ax - deep, Math.min(ay, by), deep, Math.abs(by - ay)); else g.fillRect(ax, ay - deep, bx - ax, deep);
      g.strokeStyle = 'rgba(220,240,255,0.8)'; g.lineWidth = 1; g.beginPath();
      for (let s = 0; s < 1; s += 0.05) { const [x, y] = toS(s * W, H), o = still ? 0 : Math.sin(t / 300 + s * 20) * 1.5; if (V.rot) { g.moveTo(x - deep + o, y); g.lineTo(x - deep + o, y + 4); } else { g.moveTo(x, y - deep + o); g.lineTo(x + 4, y - deep + o); } }
      g.stroke();
    }
    function drawRain(g, t) {
      const L = sandL || cur.L; let on = false, side = 'all';
      if (S) for (const r of L.rain) if (S.t >= r.t0 && S.t < r.t1) { on = true; side = r.side; }
      if (!on || still) return;
      g.strokeStyle = 'rgba(225,238,255,0.7)'; g.lineWidth = 1.3; g.beginPath();
      for (let n = 0; n < 110; n++) {
        const a = hash(n, 1), b = hash(n, 2), sp = 0.9 + a * 0.4, ph = (t / 700 * sp + b) % 1;
        let X = V.ox + a * V.bw, Y = V.oy + ph * V.bh;
        const e = V.rot ? (Y - V.oy) / V.bh : (X - V.ox) / V.bw; if (side === 'w' && hash(n, 4) < e * 0.8) continue; if (side === 'e' && hash(n, 4) < (1 - e) * 0.8) continue;
        if (V.rot && (side === 'w' || side === 'e')) { X = V.ox + ph * V.bw; Y = V.oy + a * V.bh; }
        g.moveTo(X, Y); g.lineTo(X - 3, Y + 11);
      }
      g.stroke();
    }

    // ---- the drops that show where water runs now
    function sources() {
      const L = cur.L, out = [];
      L.springs.forEach(f => out.push([f.c[0], 5]));
      L.ins.forEach(f => f.c.forEach(i => out.push([i, 4])));
      return out;
    }
    function moveDrops(dt) {
      if (phase !== 'plan' || (cur.mode === 's' && rainOn) || still) { drops.length = 0; return; }
      spawnAcc += dt;
      const src = sources(), rr = Math.random;
      while (spawnAcc > 0.016) {
        spawnAcc -= 0.016;
        if (drops.length > 420) break;
        src.forEach(([i, n]) => { if (rr() < n * 0.016 * 1.4) drops.push(newDrop(i)); });
        if (rr() < 0.35) { const i = ix(1 + ((rr() * (W - 2)) | 0), 1 + ((rr() * (H - 2)) | 0)); if (!cur.L.lock[i] && acc8[i] < 6) drops.push(newDrop(i)); }
      }
      for (let n = drops.length - 1; n >= 0; n--) {
        const d = drops[n]; d.age += dt;
        if (d.to === -2) { d.y += dt * 6; if (d.y > H + 0.5) drops.splice(n, 1); continue; }
        if (d.to < 0) { d.rest += dt; if (d.rest > 3.2) drops.splice(n, 1); else { const nx = dn[d.i]; if (nx !== -1) { d.to = nx; d.rest = 0; } } continue; }
        const tx = d.to % W + 0.5, ty = ((d.to / W) | 0) + 0.5, dx = tx - d.x, dy = ty - d.y, len = Math.hypot(dx, dy), step = dt * d.v;
        d.px = d.x; d.py = d.y;
        if (len <= step) { d.x = tx; d.y = ty; d.i = d.to; d.to = dn[d.i]; d.hops++; if (d.hops > 160) drops.splice(n, 1); }
        else { d.x += dx / len * step; d.y += dy / len * step; }
      }
    }
    function newDrop(i) { return { i, x: i % W + 0.3 + Math.random() * 0.4, y: ((i / W) | 0) + 0.3 + Math.random() * 0.4, px: 0, py: 0, to: dn[i], v: 5 + Math.random() * 3, age: 0, rest: 0, hops: 0 }; }
    function drawDrops(g, t) {
      if (!drops.length) return;
      g.save(); inCells(g);
      const r = Math.max(0.16, 1.5 / V.cs);
      g.fillStyle = 'rgba(30,90,170,0.55)'; g.beginPath();
      for (const d of drops) { const a = d.rest > 2 ? 1 - (d.rest - 2) / 1.2 : 1; if (a <= 0) continue; g.moveTo(d.x + r * 1.5, d.y + 0.1); g.arc(d.x, d.y + 0.1, r * 1.5, 0, 6.283); }
      g.fill();
      g.fillStyle = 'rgba(200,236,255,0.95)'; g.beginPath();
      for (const d of drops) { const a = d.rest > 2 ? 1 - (d.rest - 2) / 1.2 : 1; if (a <= 0.3) continue; g.moveTo(d.x + r, d.y); g.arc(d.x, d.y, r, 0, 6.283); }
      g.fill();
      g.restore();
    }
    // the ways the water takes now: thin where little runs, wide where a stream gathers; a pool where it can't go on
    function drawStreams(g) {
      g.save(); inCells(g); g.lineCap = 'round'; g.lineJoin = 'round';
      const wide = [new Path2D(), new Path2D(), new Path2D()], pools = new Path2D(), lake = new Uint8Array(N), w0 = cur.L.w0;
      if (w0) for (let q = 0; q < w0.length; q += 2) if (w0[q + 1] > 4) lake[w0[q]] = 1;
      for (let i = 0; i < N; i++) {
        const a = acc8[i], j = dn[i]; if (a < (j === -1 ? 10 : 26) || lake[i]) continue;
        const x = i % W + 0.5, y = ((i / W) | 0) + 0.5;
        if (j === -1) { const r = Math.min(2.4, 0.35 + Math.sqrt(a) * 0.09); pools.moveTo(x + r, y); pools.arc(x, y, r, 0, 6.283); continue; }
        const k = a < 60 ? 0 : a < 200 ? 1 : 2, p = wide[k];
        if (j === -2) { p.moveTo(x, y); p.lineTo(x, y + 0.6); continue; }
        p.moveTo(x, y); p.lineTo(j % W + 0.5, ((j / W) | 0) + 0.5);
      }
      g.strokeStyle = 'rgba(46,124,214,0.38)'; g.lineWidth = 0.14; g.stroke(wide[0]);
      g.strokeStyle = 'rgba(40,118,210,0.65)'; g.lineWidth = 0.3; g.stroke(wide[1]);
      g.strokeStyle = 'rgba(34,110,204,0.8)'; g.lineWidth = 0.5; g.stroke(wide[2]);
      g.fillStyle = 'rgba(50,130,220,0.4)'; g.fill(pools);
      g.restore();
    }
    // ---- dust, clods, the ghost of a finger
    function puff(i, n, color) { if (still) return; const [x, y] = cellXY(i); for (let q = 0; q < n; q++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 60; dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + Math.random() * 0.3, t: 0, c: color }); } }
    function moveDust(dt) {
      for (let n = dust.length - 1; n >= 0; n--) { const d = dust[n]; d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 140 * dt; d.vx *= 0.92; if (d.t > d.life) dust.splice(n, 1); }
      for (let n = clods.length - 1; n >= 0; n--) { const c = clods[n]; c.t += dt / 0.24; if (c.t >= 1) { clods.splice(n, 1); puff(c.to, 10, 'rgba(120,90,60,'); F.play('thud', { up: Math.min(12, streak * 2) }); shake = Math.max(shake, 0.35); } }
      if (shake > 0) shake = Math.max(0, shake - dt * 3);
    }
    function drawDust(g) {
      for (const d of dust) { g.fillStyle = d.c + (1 - d.t / d.life) * 0.8 + ')'; g.fillRect(d.x - 1.5, d.y - 1.5, 3, 3); }
      for (const c of clods) { const [ax, ay] = cellXY(c.from), [bx, by] = cellXY(c.to), x = ax + (bx - ax) * c.t, y = ay + (by - ay) * c.t - Math.sin(c.t * Math.PI) * 30; g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(x, y, V.cs * 0.55, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(40,24,10,0.7)'; g.lineWidth = 1; g.stroke(); }
    }
    // the first valley shows the gesture once: a finger that digs and carries
    function drawHand(g, t) {
      if (!showHand()) return;
      const m = cur.L.sol.moves[0], k = ((t - ghostT) / 2400) % 1, f = k < 0.15 ? 0 : k > 0.75 ? 1 : (k - 0.15) / 0.6, e = f * f * (3 - 2 * f);
      const [ax, ay] = toS(m[0] + 0.5, m[1] + 0.5), [bx, by] = toS(m[2] + 0.5, m[3] + 0.5), x = ax + (bx - ax) * e, y = ay + (by - ay) * e;
      const a = k < 0.05 ? k / 0.05 : k > 0.9 ? (1 - k) / 0.1 : 1;
      g.globalAlpha = a * 0.9;
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x, y, 16 + (k < 0.15 ? (0.15 - k) * 40 : 0), 0, 6.283); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 12, 0, 6.283); g.stroke();
      g.globalAlpha = 1;
    }
    const showHand = () => cur && cur.mode === 'v' && cur.idx === 0 && !cur.moves.length && phase === 'plan' && !drag && !D.state.v[ORDER[0]] && !still;

    // ---- the loop: the ground settles, drops run, the rain falls
    function tick(dt, t) {
      if (!cur) return;
      // the ways of the water first, the picture of the land the frame after: never both in one frame
      if (downDirty) { downDirty = false; downhill(); moveDrops(dt); moveDust(dt); draw(t, true); return; }
      if (moving) {
        let most = 0; const k = Math.min(1, dt * 22);
        for (let i = 0; i < N; i++) { const d = show[i] - disp[i]; if (d) { if (Math.abs(d) < 0.05) disp[i] = show[i]; else disp[i] += d * k; most = Math.max(most, Math.abs(d)); } }
        landDirty = linesDirty = true; if (most < 0.05) moving = false;
      }
      if (phase === 'rain') rainSteps(dt);
      else if (cur.mode === 's') sandSteps(dt);
      moveDrops(dt); moveDust(dt);
      draw(t);
      if (cur.mode === 's' && rainOn) ambience();
      // nothing moves: stand still
      const busy = moving || phase === 'rain' || dust.length || clods.length || shake > 0 || (phase === 'plan' && performance.now() - lastTouch < 25000) || (cur.mode === 's' && (rainOn || idleSteps < 200));
      if (!busy) { LP.stop(); quietSound(); }
    }
    function wake() { lastTouch = performance.now(); if (F.open && !F.min) { LP.start(); if (!ghostT) ghostT = lastTouch; } }
    function quiet() { quietSound(); }

    // ---- the rain
    function rain() {
      if (!cur) return;
      if (cur.mode === 's') { rainOn = !rainOn; if (rainOn) sandRain(true); else sandRain(false); F.play(rainOn ? 'pour' : 'tap'); hud(); wake(); ambience(); return; }
      if (phase === 'rain') { while (S.t < STEPS) { step(S); watch(true); } finish(); return; }
      if (phase === 'done') dry();
      F.coach.done();
      S = newSim(cur.L, { moves: cur.moves.map(m => m.slice()), open: cur.L.gates.map(() => null) });
      phase = 'rain'; acc = 0; hold = 0; rise = []; res = null; waterDirty = true; streak = 0; drops = []; flooded.fill(0); filled.fill(0);
      endBar.hidden = true; downhill();
      F.play('pour'); hud(); wake(); ambience();
      if (cur.L.gates.length) F.coach('Tap the sluice while it rains', 'gate', { at: 'top' });
    }
    function speed() {
      const L = cur.L;
      if (L.gates.length && S.open.some(o => o < 0) && S.t < 345) return P.diff === 0 ? SLOW * 0.75 : SLOW;
      return SPEED;
    }
    function rainSteps(dt) {
      if (hold > 0) { hold -= dt; return; }                                        // a house went under: a breath
      acc += speed() * (close() ? 0.4 : 1) * dt; let n = Math.min(8, Math.floor(acc)); acc -= n;
      if (n) waterDirty = true;
      while (n-- > 0 && S.t < STEPS) { step(S); watch(false); }
      if (S.t >= STEPS) finish();
      ambience();
    }
    // a close call: water at a door, and rising: the rain slows down to watch
    function close() {
      let c = false;
      cur.L.objs.forEach((o, q) => { if (o.t !== 'house' || flooded[q]) return; const v = S.w[o.c[0]], was = rise[q] || 0; rise[q] = v; if (v >= DAMP && v < WET && v > was) c = true; });
      return c;
    }
    // a house goes under, a field has drunk its fill: told at once
    function watch(quick) {
      const L = cur.L;
      L.objs.forEach((o, q) => {
        if ((o.t === 'house' || o.t === 'barrow') && !flooded[q] && o.c.some(i => S.mx[i] >= WET)) { flooded[q] = 1; if (!quick) { F.play('bad'); shake = 1; hold = 0.06; } }
        else if (o.t === 'field' && !filled[q] && o.need && soakOf(S, o) >= o.need) { filled[q] = 1; if (!quick) { streak++; F.play('coin', { up: streak * 2 }); puff(o.c[0], 8, 'rgba(140,230,140,'); } }
        else if (o.t === 'mill' && !filled[q] && S.fx[o.c[0]] >= o.need) { filled[q] = 1; if (!quick) { streak++; F.play('ring', { up: streak * 2 }); } }
      });
    }
    function finish() {
      const L = cur.L, j = judge(L, S), used = cur.moves.length, s = stars(j, used, L);
      phase = 'done'; res = j; waterDirty = true; ambience();
      if (cur.mode === 'v') {
        const id = cur.id, was = D.state.v[id] || 0;
        if (s) { D.state.v[id] = Math.max(was, s); D.state.u[id] = Math.min(D.state.u[id] || 99, used); D.save(); }
      } else if (cur.mode === 'd') {
        const was = D.state.d[cur.day]; D.state.d[cur.day] = Math.max(was == null ? -1 : was, s); D.save();
        if (s) K.daily(ID, '★'.repeat(s) + '☆'.repeat(3 - s) + ' ' + K.plural(used, 'shovelful'), { day: cur.day });
      }
      hud();
      if (s) {
        F.play('win'); endBar.hidden = false;
        const best = cur.mode === 'v' ? D.state.u[cur.id] : null;
        F.q('.fp-got').innerHTML = K.stars(s) + '<span>' + K.plural(used, 'shovelful') + (cur.mode === 'v' && used > L.par ? ' · ' + L.par + ' can do it' : '') + '</span>';
        const nb = F.q('[data-act="next"]'); nb.hidden = cur.mode === 'd'; nb.textContent = cur.mode === 'v' && cur.idx === ORDER.length - 1 ? 'Sandbox' : 'Next';
        F.q('[data-act="again"]').classList.toggle('go', cur.mode === 'd'); F.q('[data-act="again"]').classList.toggle('soft', cur.mode !== 'd');
        if (s === 3) F.confetti();
        F.say(K.plural(s, 'star') + ', ' + K.plural(used, 'shovelful'));
        if (!still) (cur.mode === 'v' ? nb : F.q('[data-act="again"]')).focus({ preventScroll: true });
      } else {
        F.play('lose'); shake = Math.max(shake, 0.6);
        const bad = j.items.filter(x => !x.ok && !x.any).length;
        F.say(K.plural(bad, 'thing') + ' went wrong. Move earth and rain again.');
        F.coach('Move some earth, rain again', 'again', { at: 'top' });
      }
      save();
    }
    // the water goes; where it stood, the ground stays dark
    function dry() {
      if (!S) return;
      stain = new Uint8Array(N); for (let i = 0; i < N; i++) if (S.mx[i] > 5) stain[i] = Math.min(255, 60 + S.mx[i] * 4);
      S = null; phase = 'plan'; res = null; endBar.hidden = true; landDirty = true; waterDirty = true; downhill(); hud(); wake();
    }

    // ---- the sandbox: endless rain when you like, earth that moves while it rains
    function sandbox(L) { const s = Object.assign({}, L); s.rain0 = [{ t0: 0, t1: 200, cm: 3, side: 'all' }]; s.ins0 = L.ins.map(f => Object.assign({}, f, { t0: 0, t1: 300, shape: 'hump' })); s.spr0 = L.springs; s.rain = []; s.ins = []; s.springs = []; return s; }
    function sandRain(on) {
      const s = sandL; s.rain = on ? s.rain0 : []; s.ins = on ? s.ins0 : []; s.springs = on ? s.spr0 : [];
      if (on) { const old = S; S = newSim(s, { moves: cur.moves, open: old.open.map(o => (o >= 0 ? 0 : null)) }); S.w.set(old.w); S.mx.set(old.w); S.open = old.open.slice(); syncE(); }
      idleSteps = 0;
    }
    function syncE() { const L = cur.L; for (let i = 0; i < N; i++) S.E[i] = 10 * (S.g[i] + (L.gate[i] >= 0 && S.open[L.gate[i]] < 0 ? L.gates[L.gate[i]].up : 0)); }
    function sandSteps(dt) {
      if (!S) return;
      acc += SPEED * dt; let n = Math.min(6, Math.floor(acc)); acc -= n;
      while (n-- > 0) {
        if (rainOn && S.t >= 300) S.t = 0;
        let before = 0; for (let i = 0; i < N; i += 7) before += S.w[i];
        step(S); S.mx.set(S.w);
        let after = 0; for (let i = 0; i < N; i += 7) after += S.w[i];
        idleSteps = rainOn || Math.abs(after - before) > 2 ? 0 : idleSteps + 1;
        waterDirty = true;
      }
    }

    // ---- the shovel in the finger
    function cellAt(X, Y) { const [x, y] = toC(X, Y); return [Math.floor(x), Math.floor(y)]; }
    function why(L, g, m) { return shovelNo(L, g.g, g.mat, m); }
    function startDig(c) {
      if (!cur || !inside(c[0], c[1])) return false;
      const L = cur.L;
      if (phase === 'rain') return false;
      if (phase === 'done') dry();
      if (cur.moves.length >= cur.allow) { F.play('bad'); bump(); F.flash('No shovelfuls left. Undo one.', 1400, 0.12); return false; }
      const i = ix(c[0], c[1]);
      if (L.lock[i]) { F.play('tap'); return false; }
      if (gr.mat[i] === ROCK) { F.play('hit'); shake = 0.4; puff(i, 6, 'rgba(160,160,160,'); F.flash('Rock: dig somewhere else', 1200, 0.12); return false; }
      if (c[0] < 1 || c[1] < 1 || c[0] > W - 2 || c[1] > H - 2) return false;
      pick = c.slice(); F.play('pick'); F.coach.done();
      return true;
    }
    function aim(c) {
      if (!pick) return;
      c = [K.clamp(c[0], 1, W - 2), K.clamp(c[1], 1, H - 2)];
      if (drag && drag.to && drag.to[0] === c[0] && drag.to[1] === c[1]) return;
      const m = [pick[0], pick[1], c[0], c[1]], ok = !why(cur.L, gr, m);
      drag = { to: c, ok, m };
      if (ok) { const g = ground(cur.L, cur.moves.concat([m])); setShow(g.g); } else setShow(gr.g);
    }
    function drop() {
      if (!pick) return;
      const d = drag; pick = null; drag = null;
      if (!d || !d.ok) { regrade(); if (d && d.m && Math.abs(d.m[0] - d.m[2]) + Math.abs(d.m[1] - d.m[3]) < 3) { F.play('tap'); } return; }
      commit(d.m);
    }
    function commit(m) {
      cur.moves.push(m); streak++;
      gr = ground(cur.L, cur.moves); setShow(gr.g);
      if (cur.mode === 's' && S) { S.g.set(gr.g); S.mat.set(gr.mat); S.soft.set(gr.soft); syncE(); idleSteps = 0; }
      puff(ix(m[0], m[1]), 12, 'rgba(110,80,50,');
      clods.push({ from: ix(m[0], m[1]), to: ix(m[2], m[3]), t: still ? 1 : 0 });
      F.play('slide', { up: Math.min(10, streak * 2) });
      hud(); save(); wake();
    }
    function undo() {
      if (!cur || phase === 'rain') return;
      if (phase === 'done') dry();
      if (!cur.moves.length) return;
      const m = cur.moves.pop(); streak = 0;
      gr = ground(cur.L, cur.moves); setShow(gr.g);
      if (cur.mode === 's' && S) { S.g.set(gr.g); S.mat.set(gr.mat); S.soft.set(gr.soft); syncE(); idleSteps = 0; }
      puff(ix(m[2], m[3]), 6, 'rgba(110,80,50,'); F.play('move', { up: -2 });
      hud(); save();
    }
    function reset() {
      if (!cur || phase === 'rain') return;
      if (cur.mode === 's') { const n = (cur.idx + 1) % opened(D.state); startSandbox(n); F.play('flip'); return; }
      if (phase === 'done') dry();
      if (!cur.moves.length && !stain) return;
      const was = cur.moves.slice(); cur.moves = []; stain = null; streak = 0; regrade(); hud(); save(); F.play('slide', { up: -4 });
      if (was.length) F.snack('Land put back', 'Undo', () => { if (!cur || phase === 'rain') return; cur.moves = was; regrade(); hud(); save(); });
    }
    function bump() { const el = F.q('.fp-pips'); if (!el || still) return; el.classList.remove('fp-bump'); void el.offsetWidth; el.classList.add('fp-bump'); }
    // a tap on a sluice while it rains opens it
    function tapAt(X, Y) {
      if (phase !== 'rain' && !(cur.mode === 's' && S)) return false;
      const [x, y] = toC(X, Y), L = cur.L;
      for (let k = 0; k < L.gates.length; k++) {
        const gt = L.gates[k]; if (S.open[k] >= 0) continue;
        if (Math.hypot(gt.x + 0.5 - x, gt.y + 1 - y) * V.cs < Math.max(30, V.cs * 3)) { if (S.plan.open) S.plan.open[k] = S.t; openGate(S, k); F.play('go'); puff(gt.c[0], 10, 'rgba(120,180,240,'); shake = 0.3; F.coach.done(); return true; }
      }
      return false;
    }

    F.off(K.drag(C.el, {
      down(p) {
        lastTouch = performance.now(); wake();
        if (tapAt(p.x, p.y)) return false;
        if (!cur || phase === 'rain') return false;
        const c = cellAt(p.x, p.y); cursor = null;
        if (!startDig(c)) return false;
      },
      move(p) { if (!pick) return; aim(cellAt(p.x, p.y)); },
      up(p) { if (!pick) return; aim(cellAt(p.x, p.y)); drop(); },
      cancel() { pick = null; drag = null; if (cur) regrade(); }
    }));
    F.acts({
      undo: () => undo(), rain: () => rain(), third: () => reset(),
      next: () => next(), again: () => { if (phase === 'done') { dry(); rain(); } }
    });
    function next() {
      if (!cur) return;
      if (cur.mode === 'v') { if (cur.idx >= ORDER.length - 1) startSandbox(cur.idx); else startLevel(cur.idx + 1); F.play('go'); }
      else startLevel(lastLevel());
    }
    function back() { if (pick) { pick = null; drag = null; regrade(); return true; } if (cursor) { cursor = null; draw(); return true; } return false; }
    function keys(k) {
      if (!cur) return false;
      const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (go) {
        // the arrows move over the map as it is seen
        const d = V.rot ? [-go[1], go[0]] : go;
        cursor = cursor || [W >> 1, H >> 1]; cursor = [K.clamp(cursor[0] + d[0], 0, W - 1), K.clamp(cursor[1] + d[1], 0, H - 1)];
        if (pick) aim(cursor); wake(); draw(); return true;
      }
      if (k === 'Enter' || k === ' ') {
        if (phase === 'done' && !endBar.hidden && !cursor) { next(); return true; }
        if (!cursor) { cursor = [W >> 1, H >> 1]; draw(); return true; }
        if (!pick) startDig(cursor); else { aim(cursor); drop(); }
        wake(); return true;
      }
      if (k === 'undo' || k === 'u') { undo(); return true; }
      if (k === 'r') { rain(); return true; }
      if (k === 'n' && phase === 'done' && !endBar.hidden) { next(); return true; }
      return false;
    }

    // ---- the bar on top, the buttons below
    function hud() {
      if (!cur) return;
      const L = cur.L, v = cur.mode === 'v';
      F.q('[data-k="what"]').textContent = v ? 'Level ' + (cur.idx + 1) : cur.mode === 'd' ? 'Daily' : 'Sandbox';
      F.q('[data-v="what"]').textContent = v ? L.name || ORDER[cur.idx] : cur.mode === 'd' ? new Date(cur.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : L.name || '';
      const left = F.q('[data-v="left"]');
      if (cur.mode === 's') { left.textContent = '∞'; F.q('[data-k="left"]').textContent = 'Earth'; }
      else {
        F.q('[data-k="left"]').textContent = 'Shovelfuls';
        left.innerHTML = Array.from({ length: cur.allow }, (x, n) => '<i class="' + (n < cur.moves.length ? 'used' : n >= L.par ? 'spare' : '') + '">' + ICON.spade + '</i>').join('');
        left.setAttribute('aria-label', (cur.allow - cur.moves.length) + ' of ' + cur.allow + ' left');
      }
      const best = v ? D.state.v[cur.id] || 0 : cur.mode === 'd' ? Math.max(0, D.state.d[cur.day] || 0) : 0;
      F.q('[data-v="best"]').innerHTML = cur.mode === 's' ? '–' : K.stars(best);
      const rb = F.q('[data-act="rain"]'), rl = F.q('[data-l="rain"]'), ic = rb.querySelector('.fp-ic');
      const lab = cur.mode === 's' ? (rainOn ? 'Stop' : 'Rain') : phase === 'rain' ? 'Skip' : 'Rain';
      if (rl.textContent !== lab) { rl.textContent = lab; ic.innerHTML = lab === 'Skip' ? ICON.skip : lab === 'Stop' ? ICON.stop : ICON.rain; }
      F.q('[data-act="undo"]').disabled = !cur.moves.length || phase === 'rain';
      const th = F.q('[data-act="third"]');
      F.q('[data-l="third"]').textContent = cur.mode === 's' ? 'New land' : 'Reset';
      th.querySelector('.fp-ic').innerHTML = cur.mode === 's' ? ICON.land : K.icon('restart');
      th.disabled = cur.mode !== 's' && (phase === 'rain' || (!cur.moves.length && !stain));
    }
    function teach() {
      if (cur.mode === 's') F.coach('Dig anywhere. Rain as long as you like', 'sand', { at: 'top' });
      else F.coach('Drag to move earth, then tap Rain', 'dig', { at: 'top' });
    }

    // ---- sheets
    function levels() {
      if (!VAL) return;
      const top = opened(D.state), day = K.dayKey(), dd = D.state.d[day];
      const s = F.sheet({ title: 'Levels', html: `<div class="ck-btns fp-modes"><button type="button" class="ck-b soft" data-m="d">${K.icon('calendar')}Daily valley${dd != null && dd > 0 ? ' ' + K.stars(dd) : ''}</button><button type="button" class="ck-b soft" data-m="s">${ICON.box}Sandbox</button></div><div class="ck-cells fp-cells">` + ORDER.map((id, n) => {
        const st = D.state.v[id], locked = n >= top;
        return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${cur && cur.mode === 'v' && cur.idx === n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${n + 1}">${n + 1}${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
      }).join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'), m = e.target.closest('[data-m]'); if (b) startLevel(+b.dataset.n); else if (m) { if (m.dataset.m === 'd') startDaily(); else startSandbox(); } });
      const here = s.q('[aria-current]') || s.q('[data-n="' + (top - 1) + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="fp-set"></div>' }), box = s.q('.fp-set');
      const row = (label, node) => { const d = document.createElement('div'); d.className = 'ck-field'; if (label) { const l = document.createElement('span'); l.className = 'ck-k'; l.textContent = label; d.append(l); } d.append(node); box.append(d); return d; };
      row('', K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); if (!on) quietSound(); } }));
      const df = row('Difficulty', K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (cur && cur.mode !== 's') { cur.allow = allowed(cur.L, +v); while (cur.moves.length > cur.allow) cur.moves.pop(); regrade(); hud(); save(); } } }));
      row('', K.toggle({ label: 'Contour lines', value: !!P.lines, onChange: on => { P.set('lines', on ? 1 : 0); linesDirty = true; draw(); } }));
      const over = document.createElement('button'); over.type = 'button'; over.className = 'ck-b no fp-over'; over.textContent = 'Start over'; box.append(over);
      over.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'All stars are cleared on every device.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; s.close(); D.state = clean({}); D.save(); P.set('game', null); startLevel(0); }); });
    }

    // ---- rain and river, made of noise
    function ambience() {
      const want = F.soundOn && F.open && !F.min && ((phase === 'rain' && S) || (cur && cur.mode === 's' && rainOn));
      if (!want) { quietSound(); return; }
      if (!sound) {
        const ac = K.audio && K.audio(); if (!ac) return;
        const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
        let seed = 12345; for (let i = 0; i < len; i++) { seed = (Math.imul(seed, 1103515245) + 12345) | 0; d[i] = ((seed >>> 16) & 0x7fff) / 16384 - 1; }
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        const hiF = ac.createBiquadFilter(); hiF.type = 'bandpass'; hiF.frequency.value = 3200; hiF.Q.value = 0.6;
        const loF = ac.createBiquadFilter(); loF.type = 'lowpass'; loF.frequency.value = 380;
        const rainG = ac.createGain(), riverG = ac.createGain(), out = ac.createGain();
        rainG.gain.value = 0; riverG.gain.value = 0; out.gain.value = 0;
        src.connect(hiF); hiF.connect(rainG); src.connect(loF); loF.connect(riverG); rainG.connect(out); riverG.connect(out); out.connect(ac.destination);
        src.start(); out.gain.setTargetAtTime(1, ac.currentTime, 0.15);
        sound = { ac, src, rainG, riverG, out };
      }
      const L = sandL || cur.L; let r = 0; if (S) for (const x of L.rain) if (S.t >= x.t0 && S.t < x.t1) r += x.cm;
      const t = sound.ac.currentTime, flow = S ? Math.min(1, S.out / 4000 + 0.2) : 0;
      sound.rainG.gain.setTargetAtTime(Math.min(0.1, r * 0.025), t, 0.2);
      sound.riverG.gain.setTargetAtTime(0.05 + flow * 0.12, t, 0.3);
    }
    function quietSound() { if (!sound) return; const s = sound; sound = null; try { s.out.gain.setTargetAtTime(0, s.ac.currentTime, 0.12); } catch (e) {} F.later(() => { try { s.src.stop(); s.src.disconnect(); s.out.disconnect(); } catch (e) {} }, 600); }
    F.off(() => { quietSound(); job = null; });

    layout();
    F.peek = () => ({
      cur, phase, S, res, pick, drops: drops.length, V, moving, loop: LP.on, still, ready: !!(P.day && P.day.day === K.dayKey()),
      at: (x, y) => { const r = C.el.getBoundingClientRect(), p = toS(x + 0.5, y + 0.5); return [r.left + p[0], r.top + p[1]]; },
      fast: () => { if (S && phase === 'rain') { while (S.t < STEPS) { step(S); watch(true); } finish(); } },
      upTo: t => { if (S) while (S.t < t) step(S); },
      level: i => startLevel(i), sandbox: i => startSandbox(i), daily: () => startDaily(),
      cost: () => { const t = [performance.now()]; paintLand(); t.push(performance.now()); paintLines(); t.push(performance.now()); downhill(); t.push(performance.now()); const S2 = newSim(cur.L, cur.L.sol); for (let q = 0; q < 10; q++) step(S2); t.push(performance.now()); const S3 = S; S = S2; paintWater(0); S = S3; t.push(performance.now()); return { land: t[1] - t[0], lines: t[2] - t[1], downhill: t[3] - t[2], step: (t[4] - t[3]) / 10, water: t[5] - t[4] }; }
    });
  }

  Cade.registerWidget({
    name: 'Floodplain',
    description: 'Drag earth across a valley in relief, then let it rain: keep the village dry and the rice fields full — 45 valleys, a daily valley and a sandbox',
    icon: '🌊',
    tags: 'game,puzzle,map,water,terrain,simulation,daily,sandbox,contour,relief,river,flood,rice,shovel,dam,levels',
    open
  });
})();
