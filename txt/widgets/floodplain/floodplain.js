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
  // What is kept on all devices: medals, fewest shovelfuls, choices, what was read, dailies
  // =========================================================================
  const VID = /^v[1-7]-(10|[1-9])$/, DAY = /^\d{4}-\d\d-\d\d$/;
  function clean(o) {
    o = o && typeof o === 'object' ? o : {};
    const s = { v: {}, u: {}, f: {}, s: [], d: {}, at: 0 }, num = (x, a, b) => (typeof x === 'number' && isFinite(x) ? K.clamp(Math.round(x), a, b) : null);
    if (o.v && typeof o.v === 'object') Object.keys(o.v).forEach(k => { const v = num(o.v[k], 0, 3); if (VID.test(k) && v) s.v[k] = v; });
    if (o.u && typeof o.u === 'object') Object.keys(o.u).forEach(k => { const v = num(o.u[k], 0, 8); if (VID.test(k) && v != null) s.u[k] = v; });
    if (o.f && typeof o.f === 'object') Object.keys(o.f).forEach(k => { if (/^c[1-7]$/.test(k) && (o.f[k] === 'a' || o.f[k] === 'b')) s.f[k] = o.f[k]; });
    if (Array.isArray(o.s)) { const seen = new Set(); o.s.forEach(k => { if (typeof k === 'string' && k.length < 16 && /^[a-z0-9-]+$/.test(k)) seen.add(k); }); s.s = [...seen].sort().slice(0, 400); }
    if (o.d && typeof o.d === 'object') Object.keys(o.d).filter(k => DAY.test(k)).sort().slice(-400).forEach(k => { const v = num(o.d[k], 0, 3); if (v != null) s.d[k] = v; });
    s.at = num(o.at, 0, 69) || 0;
    return s;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const o = clean(a);
    Object.keys(b.v).forEach(k => { o.v[k] = Math.max(o.v[k] || 0, b.v[k]); });
    Object.keys(b.u).forEach(k => { o.u[k] = o.u[k] == null ? b.u[k] : Math.min(o.u[k], b.u[k]); });
    Object.keys(b.f).forEach(k => { o.f[k] = o.f[k] && o.f[k] < b.f[k] ? o.f[k] : b.f[k]; });
    o.s = [...new Set(a.s.concat(b.s))].sort();
    Object.keys(b.d).forEach(k => { o.d[k] = Math.max(o.d[k] == null ? -1 : o.d[k], b.d[k]); });
    o.at = Math.max(a.at, b.at);
    return clean(o);
  }
  // A valley from a word (or a day): one of the catalogue's kinds of valley, on ground of its own
  function freeRecipe(list, word) {
    // from the deeper valleys (no lessons, no choices): par 3 to 5, honestly looked at
    const deep = list.filter(x => x.st >= 2 && !x.ch && !(x.m || []).some(m => m[1] && m[1].any)), from = deep.length ? deep : list;
    const r = rnd('fp-free:' + word), base = from[r.int(from.length)], R = {};
    Object.keys(base).forEach(k => { if (k !== 'P' && k !== 'name' && k !== 'ch' && k !== 'when' && k !== 'id') R[k] = base[k]; });
    R.id = 'free'; R.seed = 'free:' + word; R.spare = 1; R.lo = 3; R.hi = 5; R.honest = 40;
    return R;
  }
  // A story text: a string, { f, a, b } by an earlier choice, or a list of those
  function told(x, flags) { if (!x) return ''; if (Array.isArray(x)) return x.map(y => told(y, flags)).join(''); if (typeof x === 'object') return flags[x.f] === 'b' ? x.b : flags[x.f] === 'a' ? x.a : ''; return String(x); }
  // The sea: by how many of Fenn's hooks were kept
  function ending(flags) { const a = Object.keys(flags).filter(k => flags[k] === 'a').length; return a >= 5 ? 'commons' : a <= 2 ? 'board' : 'two'; }
  // The way a drop of water runs from a place: down to the lowest neighbor, until none is lower → cells
  function dropPath(g, w0, i) {
    const out = [i], seen = new Set([i]);
    for (let n = 0; n < 200; n++) {
      const x = i % W, y = (i / W) | 0, e = 10 * g[i] + (w0 ? w0[i] : 0);
      let best = -1, be = e;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy || !inside(x + dx, y + dy)) continue; const j = ix(x + dx, y + dy), f = 10 * g[j] + (w0 ? w0[j] : 0), d = (e - f) / (dx && dy ? 1.41 : 1); if (d > 0 && f < be + 1e-9 && (best < 0 || d > (e - be) / 1)) { best = j; be = f; } }
      if (best < 0 || seen.has(best)) break;
      out.push(best); seen.add(best); i = best;
      if (y + 0 === H - 1) break;
    }
    return out;
  }

  const Game = { sideOf, honest, clean, merge, freeRecipe, told, ending, dropPath, prepare, place, pack, unpack, fillLakes, get why() { return why; }, get last() { return last; }, W, H, N, STEPS, WET, DAMP, LOAM, ROCK, SAND, CLAY, STAMP, ix, rnd, seedOf, shovel, shovelNo, ground, newSim, step, run, judge, medals, tide, making, make, land, STYLE };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget: a survey sheet of the valley, a spade, and the rain
  // =========================================================================
  Cade.loadCSS('floodplain.css');
  const ID = 'floodplain', DIR = './txt/widgets/floodplain/';
  let VAL = null, STORY = null;
  const loadAll = () => (VAL && STORY ? Promise.resolve() : Promise.all([K.load(DIR + 'floodplain-valleys.js'), K.load(DIR + 'floodplain-story.js')]).then(() => { VAL = window.__floodplainValleys; STORY = window.__floodplainStory; }));
  const SPEEDS = [1, 2, 5], CIS = [5, 10, 20], DROPS = [99, 3, 1];
  const svg = d => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    spade: svg('<path d="M14.5 3.5l6 6M17.5 6.5 10 14"/><path d="M10 14l-4.5-.5-2 2 .5 4.5 4.5.5 2-2z"/>'),
    section: svg('<path d="M3 17l5-6 4 3 4-7 5 6"/><path d="M3 20h18" stroke-dasharray="2 3"/>'),
    drop: svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
    rain: svg('<path d="M7 14a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 18 7.5 3.5 3.5 0 0 1 17.5 14z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>')
  };

  function open() {
    const F = K.panel({
      id: ID, title: '🌊 Floodplain', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Valley</span><b class="ck-v" data-v="what">…</b></div>
          <div class="ck-stat"><span class="ck-k">Shovelfuls</span><b class="ck-v" data-v="left"></b></div>
          <div class="ck-stat"><span class="ck-k">Medals</span><b class="ck-v" data-v="medals"></b></div>
        </div>
        <div class="ck-stage fp-stage"><canvas class="ck-hold" role="img" aria-label="Contour map of the valley"></canvas>
          <div class="fp-slip" hidden><p></p><button type="button" class="ck-x" aria-label="Close">${K.icon('x')}</button></div>
          <div class="fp-wait" hidden><span>Surveying…</span></div>
        </div>
        <div class="fp-after" hidden role="status"><p></p><button type="button" class="ck-btn" data-act="again">Try again</button></div>
        <div class="fp-legend" aria-hidden="true"></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="dig" aria-pressed="true">${ICON.spade}<span>Shovel</span></button>
          <button class="ck-tool" data-act="cut" aria-pressed="false">${ICON.section}<span>Section</span></button>
          <button class="ck-tool" data-act="drop" aria-pressed="false">${ICON.drop}<span data-l="drop">Drop</span></button>
          <button class="ck-tool" data-act="undo">${K.icon('undo')}<span data-l="undo">Undo</span></button>
          <button class="ck-tool fp-go" data-act="rain">${ICON.rain}<span data-l="rain">Rain</span></button>
        </div>`,
      head: [{ id: 'journey', icon: 'route', title: 'River journey', run: () => journey() }, { id: 'settings', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: VAL && D.state.d[K.dayKey()] != null ? 'Daily valley: done' : 'Daily valley', icon: 'calendar', run: () => startDaily() },
        { label: 'Free play from a word', icon: 'edit', run: () => askWord() },
        { label: 'Field book', icon: 'book', run: () => book() },
        cur && cur.mode !== 'v' ? { label: 'Back to the river', icon: 'left', run: () => startValley(D.state.at) } : null,
        { label: 'Clear this valley', icon: 'restart', off: !cur || !cur.moves.length, run: () => clearMoves() }],
      help: `<p>Brown lines join places of the same height. Water runs across them, downhill.</p>
        <p><b>Shovel</b>: drag from where to dig to where to pile. Each drag is one shovelful.</p>
        <p><b>Rain</b> shows where the water goes. Keep houses dry; give fields enough water but not too much.</p>
        <p><b>Section</b> draws the ground along a line. <b>Drop</b> shows the way one drop runs.</p>
        <p>Tap a sluice while it rains to open it, once.</p>
        <p>Medals: the valley kept, no more shovelfuls than needed, nobody even damp.</p>`,
      layout: () => layout(), save: () => save(), back,
      keys
    });
    if (!F) return;
    F.head.settings.innerHTML = ICON.gear;

    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { game: null, diff: 1, speed: 1, ci: 1, help: 0, amb: 1 });
    const C = F.canvas(F.q('canvas')), LP = F.loop(tick, false), stage = F.q('.ck-stage'), slip = F.q('.fp-slip'), wait = F.q('.fp-wait');
    // cur: { mode 'v' | 'd' | 'f', idx, id, day, word, R, L, moves, drops }
    let cur = null, gr = null, disp = null, S = null, phase = 'plan', tool = 'dig', paused = false, prev = null, prevJob = null, making2 = null;
    let M = { x: 0, y: 0, cs: 10, rot: false }, base = null, wcan = null, wimg = null, drag = null, cut = null, path = null, cursor = null, marks = null, hint = -1, rainT = 0, drops = [];
    let theme = null, sound = null, keyA = -1;

    // ---- the valleys
    loadAll().then(() => {
      if (!F.open) return;
      const g = P.game;
      if (g && g.mode === 'd' && g.day === K.dayKey()) startDaily(g.moves);
      else if (g && g.mode === 'f' && typeof g.word === 'string') startFree(g.word, g.moves);
      else startValley(g && g.mode === 'v' && typeof g.idx === 'number' ? K.clamp(g.idx, 0, D.state.at) : D.state.at, g && g.mode === 'v' ? g.moves : null);
    }, () => { if (F.open) F.flash('The valleys didn’t load. Try again later.', 4000); });

    function valley(idx) { const R = VAL.list[idx]; return unpack(R, R.P); }
    function setUp(o, L, moves) {
      cur = Object.assign({ moves: [], drops: 0 }, o, { L });
      (Array.isArray(moves) ? moves : []).forEach(m => { if (Array.isArray(m) && m.length === 4 && m.every(v => Number.isInteger(v)) && cur.moves.length < L.shovels) { const g0 = ground(L, cur.moves); if (!shovelNo(L, g0.g, g0.mat, m)) cur.moves.push(m); } });
      S = null; phase = 'plan'; paused = false; cut = null; path = null; drag = null; marks = null; hint = -1; prev = null;
      F.q('.fp-after').hidden = true; F.unsheet(); regrade(); hud(); tools(); save(); legend();
      C.el.setAttribute('aria-label', 'Contour map of ' + (o.name || 'the valley'));
    }
    function startValley(idx, moves) {
      idx = K.clamp(idx | 0, 0, VAL.list.length - 1);
      const R = VAL.list[idx];
      setUp({ mode: 'v', idx, id: R.id, R, name: R.name }, valley(idx), moves);
      tell();
      teach(0);
    }
    function startDaily(moves) { const day = K.dayKey(); survey({ mode: 'd', day, name: 'Daily valley' }, 'day:' + day, moves); }
    function startFree(word, moves) { survey({ mode: 'f', word, name: word }, 'word:' + word.toLowerCase(), moves); }
    // a valley made here and now, in slices between pictures
    function survey(o, word, moves) {
      if (making2) making2.stop = true;
      const job = making2 = { stop: false }, list = VAL.list.filter(R => !R.when);
      wait.hidden = false; F.unsheet();
      let k = 0, R = freeRecipe(list, word), it = making(R, 0);
      const slice = () => {
        if (job.stop || !F.open) return;
        const t0 = performance.now();
        while (performance.now() - t0 < 9) {
          const v = it.next();
          if (!v.done) continue;
          if (v.value) { making2 = null; wait.hidden = true; setUp(Object.assign(o, { R }), v.value, moves); slipText(STORY.back[seedOf(word) % STORY.back.length]); return; }
          k++;
          if (k % 6 === 0) R = freeRecipe(list, word + '#' + k);
          it = making(R, k);
          if (k > 60) { making2 = null; wait.hidden = true; F.flash('No valley in that word. Try another.'); if (!cur) startValley(D.state.at); return; }
        }
        F.later(slice, 0);
      };
      slice();
    }
    function save() { if (cur) P.set('game', { mode: cur.mode, idx: cur.idx, day: cur.day, word: cur.word, moves: cur.moves.map(m => m.slice()) }); }

    // the ground as the shovelfuls left it; what is drawn is the same a little smoothed
    function regrade(extra) {
      const L = cur.L, mv = extra ? cur.moves.concat([extra]) : cur.moves;
      gr = ground(L, mv);
      disp = new Float32Array(N);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!inside(x + dx, y + dy)) continue; const k = dx || dy ? (dx && dy ? 1 : 2) : 4; s += k * gr.g[ix(x + dx, y + dy)]; n += k; }
        disp[ix(x, y)] = s / n;
      }
      base = null;
      if (!extra) preview();
      draw();
    }
    // Relaxed: where the water would stand, worked out in slices
    function preview() {
      if (prevJob) prevJob.stop = true; prev = null;
      if (P.diff !== 0 || !cur) return;
      const job = prevJob = { stop: false }, Sx = newSim(cur.L, { moves: cur.moves.slice(), open: cur.L.gates.map(() => (cur.L.sol && cur.L.sol.open ? null : null)) });
      const go = () => { if (job.stop || !F.open) return; const t0 = performance.now(); while (Sx.t < STEPS && performance.now() - t0 < 8) step(Sx); if (Sx.t < STEPS) F.later(go, 16); else { prev = Sx.mx; prevJob = null; draw(); } };
      F.later(go, 30);
    }

    // ---- the story: one slip at a time, kept in the field book
    function seen(k) { if (!D.state.s.includes(k)) { D.state.s.push(k); D.state.s.sort(); D.save(); } }
    let queue = [], carry = '';
    function slipText(t) { queue = t ? [t] : []; showSlip(); }
    let coachWait = null;
    function showSlip() { const t = queue.shift(); if (!t) { slip.hidden = true; if (coachWait != null) { const n = coachWait; coachWait = null; teach(n); } return; } slip.querySelector('p').textContent = t; slip.hidden = false; F.say(t); }
    F.on(slip, 'click', () => showSlip());
    function tell() {
      const id = cur.id, r = cur.R.st - 1, first = cur.idx % 10 === 0;
      const q = [];
      if (carry) { q.push(carry); carry = ''; }
      if (cur.idx === 0 && !D.state.s.includes('start')) { q.push(STORY.start); seen('start'); }
      if (first && !D.state.s.includes('r' + (r + 1))) { q.push(told(STORY.regions[r].intro, D.state.f)); seen('r' + (r + 1)); }
      if (!D.state.s.includes(id)) { q.push(STORY.notes[id]); seen(id); }
      queue = q; showSlip();
    }
    function teach(n) {
      if (!cur || cur.mode !== 'v' || cur.idx !== 0) return;
      const line = ['Drag from a high spot to a low one: one shovelful', 'Tap Rain to see where the water goes', 'Keep the houses dry. Undo takes a shovelful back'][n];
      if (!line || (n && D.state.v['v1-1'])) return;
      // the coach waits until the story slip is put away: on a small phone the two would cover the map
      if (!slip.hidden) { coachWait = n; return; }
      F.coach(line, n ? String(n) : '');
    }

    // ---- the legend, on a wide panel: only what this sheet shows
    const SIGN = {
      contour: ['Contour, every ' + '…', '<path d="M2 15c4-6 8 2 12-4s6-2 8-3" stroke="#a4743f"/>'],
      stream: ['Where water runs', '<path d="M3 5c5 3 2 8 8 9s7 5 10 6" stroke="#2a6cb4" stroke-width="2"/>'],
      house: ['House: keep it dry', '<path d="M5 13l7-7 7 7h-2v6H7v-6z" fill="currentColor" stroke="none"/>'],
      field: ['Rice field: wet, not drowned', '<rect x="3" y="6" width="18" height="12" stroke="#5f8a2a"/><path d="M6 14l1.5-3 1.5 3M11 14l1.5-3 1.5 3M16 14l1.5-3 1.5 3" stroke="#5f8a2a"/>'],
      mill: ['Mill: needs water past it', '<circle cx="12" cy="12" r="7"/><path d="M12 5v14M5 12h14M7 7l10 10M17 7 7 17"/>'],
      road: ['Road: keep it above water', '<path d="M2 9h20M2 15h20M6 9v-2M12 9v-2M18 9v-2"/>'],
      culvert: ['Culvert under the road', '<path d="M5 16a7 7 0 0 1 14 0M3 16h18"/>'],
      sluice: ['Sluice: tap while it rains', '<rect x="4" y="9" width="16" height="6" fill="currentColor" stroke="none"/>'],
      barrow: ['Burial mound: no water, no spade', '<circle cx="12" cy="12" r="8"/><path d="M12 9v6M10 12h4"/>'],
      pond: ['Frog pond: full at the end', '<ellipse cx="12" cy="12" rx="8" ry="5" stroke="#2a6cb4" stroke-dasharray="2 2"/>'],
      spring: ['Spring', '<circle cx="10" cy="10" r="4" stroke="#2a6cb4"/><path d="M13 12c3 2 3 5 1 7" stroke="#2a6cb4"/>'],
      crack: ['Crack in the dike', '<path d="M5 5l6 6-3 2 10 6"/>'],
      down: ['Village downstream: send it water', '<path d="M12 4v14M7 13l5 5 5-5"/>']
    };
    function legend() {
      const el = F.q('.fp-legend'), have = new Set(['contour', 'stream']); cur.L.objs.forEach(o => have.add(o.t));
      if (cur.L.objs.some(o => o.t === 'spring' && o.salt)) have.add('salt');
      SIGN.contour[0] = 'Contour every ' + [0.5, 1, 2][P.ci] + ' m';
      el.innerHTML = Object.keys(SIGN).filter(k => have.has(k)).map(k => '<div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' + SIGN[k][1] + '</svg><span>' + K.esc(SIGN[k][0]) + '</span></div>').join('');
      placeLegend();
    }

    // ---- what the bar shows
    function hud() {
      if (!cur) return;
      const L = cur.L, left = L.shovels - cur.moves.length - (drag && drag.ok ? 1 : 0);
      F.q('[data-k="what"]').textContent = cur.mode === 'd' ? 'Daily' : cur.mode === 'f' ? 'Free' : VAL.regions[cur.R.st - 1];
      F.q('[data-v="what"]').textContent = cur.mode === 'v' ? (cur.idx % 10 + 1) + ' · ' + cur.R.name : cur.mode === 'd' ? new Date(cur.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : cur.word;
      F.q('[data-v="left"]').textContent = left + ' of ' + L.shovels;
      const best = cur.mode === 'v' ? D.state.v[cur.id] || 0 : cur.mode === 'd' ? D.state.d[cur.day] || 0 : 0;
      F.q('[data-v="medals"]').innerHTML = K.stars(best);
    }
    function tools() {
      const run = phase === 'run';
      ['dig', 'cut', 'drop'].forEach(t => { const b = F.q('[data-act="' + t + '"]'); b.setAttribute('aria-pressed', String(tool === t)); b.disabled = run && t !== 'cut'; });
      const dl = DROPS[P.diff] - (cur ? cur.drops : 0);
      F.q('[data-l="drop"]').textContent = P.diff === 0 ? 'Drop' : 'Drop ' + Math.max(0, dl);
      F.q('[data-l="undo"]').textContent = run ? 'Stop' : 'Undo';
      F.q('[data-act="undo"]').disabled = !run && phase !== 'done' && !(cur && cur.moves.length);
      F.q('[data-l="rain"]').textContent = run ? (paused ? 'Go on' : 'Pause') : 'Rain';
    }
    F.acts({
      dig: () => pick('dig'), cut: () => pick('cut'), drop: () => pick('drop'),
      undo: () => undo(), rain: () => rain(), again: () => backToPlan()
    });
    function pick(t) { tool = t; cut = t === 'cut' ? cut : null; path = null; cursor = null; F.play('tap'); tools(); draw(); }
    function undo() {
      if (!cur) return;
      if (phase === 'run') { stopRain(); return; }
      if (phase === 'done') { backToPlan(); return; }
      if (!cur.moves.length) return;
      cur.moves.pop(); F.play('slide'); backToPlan(); regrade(); hud(); tools(); save();
    }
    function clearMoves() { if (!cur) return; const was = cur.moves.slice(); cur.moves = []; backToPlan(); regrade(); hud(); tools(); save(); F.snack('Valley cleared', 'Undo', () => { cur.moves = was; regrade(); hud(); tools(); save(); }); }
    function backToPlan() { if (phase === 'run') stopRain(); S = null; phase = 'plan'; marks = null; F.q('.fp-after').hidden = true; tools(); draw(); }

    // ---- the rain
    function rain() {
      if (!cur || making2) return;
      if (phase === 'run') { paused = !paused; tools(); if (!paused) LP.start(); ambience(); return; }
      slip.hidden = true; F.coach.done(); cut = null; path = null;
      S = newSim(cur.L, { moves: cur.moves.slice(), open: cur.L.gates.map(() => null) });
      phase = 'run'; paused = false; marks = null; drops = []; rainT = 0;
      F.play('go'); tools(); LP.start(); ambience();
    }
    function stopRain() { phase = 'plan'; S = null; paused = false; LP.stop(); ambience(); tools(); draw(); }
    function tick(dt) {
      let busy = false;
      if (drag && drag.dirty) { drag.dirty = false; regrade(drag.ok ? drag.m : null); hud(); }
      if (phase === 'run' && !paused && S) {
        const n = K.still() ? 6 : SPEEDS[P.speed];
        for (let q = 0; q < n && S.t < STEPS; q++) step(S);
        if (S.t >= STEPS) finish(); else busy = true;
        ambience();
      }
      if (phase === 'run' && !K.still()) { rainT += dt; busy = busy || !paused; }
      if (path && path.k < 1) { path.k = Math.min(1, path.k + dt / 0.3); busy = true; }
      draw();
      if (!busy) LP.stop();
    }
    function raining() { if (!S) return 0; let a = 0; S.L.rain.forEach(r => { if (S.t >= r.t0 && S.t < r.t1) a += r.cm; }); return a; }
    function finish() {
      phase = 'done'; LP.stop(); ambience();
      const L = cur.L, j = judge(L, S), used = cur.moves.length, md = medals(j, used, L);
      cur.j = j;
      marks = j.items;
      tools(); draw();
      if (!j.win) {
        F.play('lose'); F.buzz(20);
        const bad = {}; j.items.forEach(r => { if (!r.ok) bad[r.why] = (bad[r.why] || 0) + 1; });
        const words = { wet: ['house wet', 'houses wet'], over: ['road under water', 'roads under water'], dry: ['field dry', 'fields dry'], drowned: ['field drowned', 'fields drowned'], salt: ['field salted', 'fields salted'], still: ['mill still', 'mills still'], short: ['too little downstream', 'too little downstream'], flood: ['too much downstream', 'too much downstream'] };
        const t = Object.keys(bad).map(k => bad[k] + ' ' + (words[k] ? words[k][bad[k] > 1 ? 1 : 0] : k)).join(', ');
        const msg = t.charAt(0).toUpperCase() + t.slice(1);
        // on a wide panel the word sits in the side column, not over the map
        if (F.root.classList.contains('ck-wide')) { const a = F.q('.fp-after'); a.querySelector('p').textContent = msg; a.hidden = false; F.say(msg); }
        else F.snack(msg, 'Try again', () => backToPlan(), 7000);
        if (P.help && L.sol && L.sol.moves.length) { const m = L.sol.moves[0]; hint = ix(m[0], m[1]); draw(); }
        teach(2);
        return;
      }
      F.play('win'); F.buzz(12); hint = -1;
      if (cur.mode === 'v') {
        const was = D.state.v[cur.id] || 0, wasU = D.state.u[cur.id];
        D.state.v[cur.id] = Math.max(was, md);
        D.state.u[cur.id] = wasU == null ? used : Math.min(wasU, used);
        if (cur.idx + 1 > D.state.at) D.state.at = Math.min(VAL.list.length - 1, cur.idx + 1);
        D.save(); hud();
        const line = STORY.wins[cur.id], last = cur.idx === VAL.list.length - 1;
        F.result({ title: cur.R.name + ' kept', stars: md, party: md === 3, html: line ? '<p class="ck-p fp-line">' + K.esc(line) + '</p>' : '',
          rows: [['Shovelfuls', used + (used <= L.par ? ' (fewest)' : ' (' + L.par + ' would do)'), wasU != null && used < wasU], ['Nobody wet', j.damp ? 'Some damp' : 'Yes']],
          buttons: [{ label: 'Again', icon: 'restart', run: () => { backToPlan(); } }, { label: last ? 'The sea' : 'Next', go: true, run: () => { F.later(onward, 0); } }] });
      } else if (cur.mode === 'd') {
        const was = D.state.d[cur.day]; D.state.d[cur.day] = Math.max(was == null ? 0 : was, md); D.save(); hud();
        K.daily(ID, '★'.repeat(md) + ' ' + used + ' shovelful' + (used === 1 ? '' : 's'), { day: cur.day });
        const st = K.streak(Object.keys(D.state.d).reduce((o, k) => { o[k] = 1; return o; }, {}), K.dayKey());
        F.result({ title: 'Daily valley kept', stars: md, party: md === 3, rows: [['Shovelfuls', used + ' of ' + L.shovels], ['Streak', K.plural(st.cur, 'day')]],
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Floodplain ' + cur.day + ': ' + '★'.repeat(md) + '☆'.repeat(3 - md) + ' in ' + used }); return false; } }, { label: 'The river', go: true, run: () => { F.later(() => startValley(D.state.at), 0); } }] });
      } else {
        F.result({ title: '“' + cur.word + '” kept', stars: md, rows: [['Shovelfuls', used + ' of ' + L.shovels]],
          buttons: [{ label: 'Another word', icon: 'edit', run: () => { F.later(askWord, 0); } }, { label: 'The river', go: true, run: () => { F.later(() => startValley(D.state.at), 0); } }] });
      }
    }
    // after a valley: the region's question, its farewell, the sea, then on down the river
    function onward() {
      const id = cur.id, r = cur.R.st - 1, ch = STORY.choices[id], endOfRegion = cur.idx % 10 === 9, next = cur.idx + 1;
      const steps = [];
      // a choice valley: what the river did decides it, the first time it is won
      if (ch && !D.state.f[ch.f] && cur.j) {
        const side = sideOf(cur.L, cur.j) || 'a', c = ch[side];
        D.state.f[ch.f] = side; seen('k' + ch.f.slice(1)); D.save(); carry = c.book;
        steps.push(done2 => F.sheet({ title: 'Who got the water', html: '<p class="ck-p fp-line">' + K.esc(c.line) + '</p>', buttons: [{ label: 'On', go: true }], closed: () => F.later(done2, 0) }));
      }
      if (endOfRegion) steps.push(done2 => { seen('e' + (r + 1)); F.sheet({ title: VAL.regions[r], html: '<p class="ck-p fp-line">' + K.esc(told(STORY.regions[r].end, D.state.f)) + '</p>', buttons: [{ label: next < VAL.list.length ? 'On down the river' : 'To Amity', go: true }], closed: () => F.later(done2, 0) }); });
      if (next >= VAL.list.length) steps.push(() => { seen('end'); if (carry) { slipText(carry); carry = ''; } theEnd(); });
      else steps.push(() => { startValley(next); });
      const go = () => { const s = steps.shift(); if (s) s(go); };
      go();
    }
    function theEnd() {
      const e = STORY.endings, k = ending(D.state.f), dry = VAL.list.every(R => D.state.v[R.id] >= 3);
      const t = e[k].text + (dry ? e.dry : e.wet) + (D.state.f.c6 === 'a' ? e.stade : '');
      F.sheet({ title: e[k].title, html: '<p class="ck-p fp-line">' + K.esc(t) + '</p>', buttons: [{ label: 'Field book', icon: 'book', run: () => { F.later(book, 0); } }, { label: 'Daily valley', go: true, run: () => { F.later(startDaily, 0); } }] });
    }

    // ---- where the map lies on the stage: upright, or turned (the river from left to right) when that is larger
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const up = Math.min(w / W, h / H), side = Math.min(w / H, h / W), rot = side > up * 1.12;
      const cs = rot ? side : up;
      M = { cs, rot, x: Math.round((w - (rot ? H : W) * cs) / 2), y: Math.min(Math.round((h - (rot ? W : H) * cs) / 2), 2), w: (rot ? H : W) * cs, h: (rot ? W : H) * cs };
      base = null; draw(); placeLegend();
    }
    // the legend goes beside the map on a wide panel, under it where a phone has room
    function placeLegend() {
      const el = F.q('.fp-legend'), wide = F.root.classList.contains('ck-wide');
      if (wide) { if (el.parentNode !== F.root) F.root.insertBefore(el, F.q(':scope > .ck-bar')); el.classList.remove('fp-under'); el.hidden = false; return; }
      if (el.parentNode !== stage) stage.append(el);
      el.classList.add('fp-under'); el.hidden = false;
      el.hidden = stage.clientHeight - (M.y + M.h) < el.offsetHeight + 6;
    }
    // cell space (x across, y down the river) ↔ the canvas
    const toS = (x, y) => (M.rot ? [M.x + y * M.cs, M.y + (W - x) * M.cs] : [M.x + x * M.cs, M.y + y * M.cs]);
    const toC = (sx, sy) => (M.rot ? [W - (sy - M.y) / M.cs, (sx - M.x) / M.cs] : [(sx - M.x) / M.cs, (sy - M.y) / M.cs]);
    const cellAt = (sx, sy) => { const [x, y] = toC(sx, sy), cx = Math.floor(x), cy = Math.floor(y); return inside(cx, cy) ? ix(cx, cy) : -1; };
    function inMap(g) { if (M.rot) g.setTransform(C.k * M.cs * 0, -C.k * M.cs, C.k * M.cs, 0, C.k * M.x, C.k * (M.y + W * M.cs)); else g.setTransform(C.k * M.cs, 0, 0, C.k * M.cs, C.k * M.x, C.k * M.y); }

    // ---- the look: a survey sheet, drawn in code
    function look() {
      const col = K.colors(), dark = !!col.dark;
      return theme = dark
        ? { dark, paper: '#2b2722', paper2: '#25211d', lo: '#2f3329', hi: '#3a3028', line: '#b48a5e', index: '#d6a26c', ink: '#eadfca', soft: 'rgba(234,223,202,.55)', water: [96, 160, 232], wash: '#5fa2e8', red: '#ff8a7a', field: '#a7c46a', font: col.font || 'system-ui', paperRGB: [43, 39, 34] }
        : { dark, paper: '#f3ead6', paper2: '#e9dec5', lo: '#e8ead2', hi: '#eadcc0', line: '#a4743f', index: '#7c5128', ink: '#3a2e22', soft: 'rgba(58,46,34,.55)', water: [38, 104, 178], wash: '#2a6cb4', red: '#b8322a', field: '#5f8a2a', font: col.font || 'system-ui', paperRGB: [243, 234, 214] };
    }
    F.onTheme(() => { theme = null; base = null; draw(); });
    const hsh = (i, s) => { let h = Math.imul(i + 1, 2654435761) ^ Math.imul(s + 7, 40503); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

    // everything that only changes with the ground: paper, shading, contours, symbols
    function drawBase() {
      const T = theme || look(), L = cur.L, k = C.k, cv = base || document.createElement('canvas');
      cv.width = C.el.width; cv.height = C.el.height;
      const g = cv.getContext('2d');
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, C.w, C.h);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(M.x + 3, M.y + 4, M.w, M.h);
      // the sheet
      g.fillStyle = T.paper; g.fillRect(M.x, M.y, M.w, M.h);
      inMap(g);
      // shade: low ground greener, high ground warmer, slopes to the light lighter
      const sh = document.createElement('canvas'); sh.width = W; sh.height = H;
      const sg = sh.getContext('2d'), im = sg.createImageData(W, H);
      let lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { lo = Math.min(lo, disp[i]); hi = Math.max(hi, disp[i]); }
      const A = T.dark ? [60, 66, 48] : [214, 222, 186], B = T.dark ? [72, 58, 44] : [226, 204, 168];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = ix(x, y), t = (disp[i] - lo) / Math.max(1, hi - lo), gx = disp[ix(Math.min(W - 1, x + 1), y)] - disp[ix(Math.max(0, x - 1), y)], gy = disp[ix(x, Math.min(H - 1, y + 1))] - disp[ix(x, Math.max(0, y - 1))];
        const lit = K.clamp(0.5 + (gx + gy) * (M.rot ? -0.04 : -0.04), 0, 1), q = i * 4;
        for (let c = 0; c < 3; c++) im.data[q + c] = A[c] + (B[c] - A[c]) * t + (lit - 0.5) * (T.dark ? 30 : 46);
        im.data[q + 3] = 150;
      }
      sg.putImageData(im, 0, 0);
      g.imageSmoothingEnabled = true; g.drawImage(sh, 0, 0, W, H);
      // what the ground is made of
      for (let i = 0; i < N; i++) {
        const x = i % W, y = (i / W) | 0, m = gr.mat[i];
        if (m === ROCK) { g.fillStyle = T.soft; for (let q = 0; q < 2; q++) { const a = x + 0.2 + hsh(i, q) * 0.6, b = y + 0.2 + hsh(i, q + 5) * 0.6; g.beginPath(); g.moveTo(a, b - 0.16); g.lineTo(a + 0.15, b + 0.1); g.lineTo(a - 0.15, b + 0.1); g.closePath(); g.fill(); } }
        else if (m === SAND) { g.fillStyle = T.soft; for (let q = 0; q < 3; q++) g.fillRect(x + hsh(i, q) * 0.9, y + hsh(i, q + 9) * 0.9, 0.08, 0.08); }
        else if (m === CLAY) { g.strokeStyle = T.soft; g.lineWidth = 0.05; g.beginPath(); const a = y + 0.3 + hsh(i, 2) * 0.4; g.moveTo(x + 0.2, a); g.lineTo(x + 0.55, a); g.stroke(); }
      }
      // hachures where it is steep
      g.strokeStyle = T.line; g.lineWidth = 0.06; g.globalAlpha = 0.55; g.beginPath();
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = ix(x, y), gx = (disp[i + 1] - disp[i - 1]) / 2, gy = (disp[i + W] - disp[i - W]) / 2, s = Math.hypot(gx, gy);
        if (s < 5.5 || (x + y) % 2) continue;
        const ux = -gx / s, uy = -gy / s, l = Math.min(0.8, s / 14);
        g.moveTo(x + 0.5, y + 0.5); g.lineTo(x + 0.5 + ux * l, y + 0.5 + uy * l);
      }
      g.stroke(); g.globalAlpha = 1;
      contours(g, T);
      streams(g, T, L);
      symbols(g, T, L);
      // folds of the paper, and its edge
      g.setTransform(k, 0, 0, k, 0, 0);
      g.strokeStyle = T.dark ? 'rgba(0,0,0,.35)' : 'rgba(120,90,50,.16)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(M.x + M.w / 2, M.y); g.lineTo(M.x + M.w / 2, M.y + M.h); g.moveTo(M.x, M.y + M.h / 3); g.lineTo(M.x + M.w, M.y + M.h / 3); g.moveTo(M.x, M.y + M.h * 2 / 3); g.lineTo(M.x + M.w, M.y + M.h * 2 / 3); g.stroke();
      g.strokeStyle = T.dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.55)';
      g.beginPath(); g.moveTo(M.x + M.w / 2 + 1, M.y); g.lineTo(M.x + M.w / 2 + 1, M.y + M.h); g.moveTo(M.x, M.y + M.h / 3 + 1); g.lineTo(M.x + M.w, M.y + M.h / 3 + 1); g.stroke();
      g.strokeStyle = T.ink; g.lineWidth = 1.2; g.strokeRect(M.x + 0.5, M.y + 0.5, M.w - 1, M.h - 1);
      g.lineWidth = 0.6; g.strokeRect(M.x + 3.5, M.y + 3.5, M.w - 7, M.h - 7);
      cartouche(g, T);
      base = cv;
    }
    // marching squares on the smoothed ground; every fifth line heavier, with its height
    function contours(g, T) {
      const ci = CIS[P.ci], idx = ci * 5, f = disp;
      let lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { lo = Math.min(lo, f[i]); hi = Math.max(hi, f[i]); }
      const labels = [];
      for (let v = Math.ceil(lo / ci) * ci; v <= hi; v += ci) {
        const heavy = v % idx === 0, segs = [];
        for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
          const a = f[ix(x, y)], b = f[ix(x + 1, y)], c = f[ix(x + 1, y + 1)], d = f[ix(x, y + 1)];
          const s = (a >= v ? 8 : 0) | (b >= v ? 4 : 0) | (c >= v ? 2 : 0) | (d >= v ? 1 : 0);
          if (!s || s === 15) continue;
          const T0 = [x + 0.5 + (v - a) / (b - a), y + 0.5], R0 = [x + 1.5, y + 0.5 + (v - b) / (c - b)], B0 = [x + 0.5 + (v - d) / (c - d), y + 1.5], L0 = [x + 0.5, y + 0.5 + (v - a) / (d - a)];
          const add = (p, q) => segs.push(p[0], p[1], q[0], q[1]);
          switch (s) {
            case 1: case 14: add(L0, B0); break; case 2: case 13: add(B0, R0); break; case 3: case 12: add(L0, R0); break; case 4: case 11: add(T0, R0); break;
            case 6: case 9: add(T0, B0); break; case 7: case 8: add(L0, T0); break;
            case 5: add(L0, T0); add(B0, R0); break; case 10: add(T0, R0); add(L0, B0); break;
          }
        }
        g.strokeStyle = heavy ? T.index : T.line; g.lineWidth = heavy ? 0.13 : 0.065; g.globalAlpha = heavy ? 0.95 : 0.8;
        g.beginPath(); for (let q = 0; q < segs.length; q += 4) { g.moveTo(segs[q], segs[q + 1]); g.lineTo(segs[q + 2], segs[q + 3]); } g.stroke();
        if (heavy && P.diff < 2) for (let q = 0; q < segs.length; q += 4 * 7) { const mx = (segs[q] + segs[q + 2]) / 2, my = (segs[q + 1] + segs[q + 3]) / 2; if (mx < 3 || mx > W - 3 || my < 3 || my > H - 3 || labels.some(l => Math.abs(l[0] - mx) + Math.abs(l[1] - my) < 9)) continue; labels.push([mx, my, v, Math.atan2(segs[q + 3] - segs[q + 1], segs[q + 2] - segs[q])]); }
      }
      g.globalAlpha = 1;
      if (M.cs * 1.4 < 9) return;
      labels.slice(0, 9).forEach(([x, y, v, a]) => {
        const [sx, sy] = toS(x, y), px = Math.max(12, Math.round(M.cs * 1.25));
        g.save(); g.setTransform(C.k, 0, 0, C.k, 0, 0); g.translate(sx, sy); let r = a + (M.rot ? -Math.PI / 2 : 0); if (r > Math.PI / 2) r -= Math.PI; if (r < -Math.PI / 2) r += Math.PI; g.rotate(r);
        g.font = '600 ' + px + 'px ' + T.font; const t = String(v / 10), tw = g.measureText(t).width;
        g.fillStyle = T.paper; g.fillRect(-tw / 2 - 2, -px / 2, tw + 4, px); g.fillStyle = T.index; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 1); g.restore();
      });
    }
    // where water would run if it ran: each cell drains to its lowest neighbor; the more above it, the bolder the blue line
    function streams(g, T, L) {
      const e = new Float64Array(N), acc = new Float32Array(N).fill(1), to = new Int32Array(N).fill(-1), ord = [];
      for (let i = 0; i < N; i++) { e[i] = 10 * gr.g[i]; ord.push(i); }
      if (L.w0) for (let q = 0; q < L.w0.length; q += 2) e[L.w0[q]] += L.w0[q + 1];
      L.ins.forEach(f => f.c.forEach(i => { acc[i] += 120; }));
      L.springs.forEach(f => f.c.forEach(i => { acc[i] += 40; }));
      ord.sort((a, b) => e[b] - e[a] || a - b);
      ord.forEach(i => { const x = i % W, y = (i / W) | 0; let best = -1, be = e[i]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dy) || !inside(x + dx, y + dy)) continue; const j = ix(x + dx, y + dy); if (e[j] < be) { be = e[j]; best = j; } } if (best >= 0) { to[i] = best; acc[best] += acc[i]; } });
      const up = new Int32Array(N).fill(-1), TH = 45;
      for (let i = 0; i < N; i++) { const j = to[i]; if (j >= 0 && acc[i] >= TH && (up[j] < 0 || acc[i] > acc[up[j]])) up[j] = i; }
      const cx = i => i % W + 0.5, cy = i => ((i / W) | 0) + 0.5;
      g.strokeStyle = T.wash; g.globalAlpha = 0.75; g.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const j = to[i]; if (acc[i] < TH || j < 0) continue;
        g.lineWidth = Math.min(0.38, 0.05 + Math.log(acc[i] / TH + 1) * 0.06);
        const u = up[i], ax = u >= 0 ? (cx(u) + cx(i)) / 2 : cx(i), ay = u >= 0 ? (cy(u) + cy(i)) / 2 : cy(i);
        g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(cx(i), cy(i), (cx(i) + cx(j)) / 2, (cy(i) + cy(j)) / 2); g.stroke();
      }
      g.globalAlpha = 1;
    }
    function text(g, T, x, y, t, px, colr, bold) {
      const [sx, sy] = toS(x, y); g.save(); g.setTransform(C.k, 0, 0, C.k, 0, 0); g.font = (bold ? '700 ' : '600 ') + px + 'px ' + T.font; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(t).width; g.fillStyle = K.alpha(T.paper, 0.82); g.fillRect(sx - tw / 2 - 2, sy - px / 2 - 1, tw + 4, px + 2); g.fillStyle = colr || T.ink; g.fillText(t, sx, sy + 0.5); g.restore();
    }
    // the things on the sheet, each its own sign
    function symbols(g, T, L) {
      const k = 1 / M.cs;
      g.lineCap = 'round'; g.lineJoin = 'round';
      // trees
      L.trees.forEach(i => { const x = i % W + 0.5 + (hsh(i, 1) - 0.5) * 0.4, y = ((i / W) | 0) + 0.5 + (hsh(i, 2) - 0.5) * 0.4; g.strokeStyle = T.field; g.lineWidth = 0.07; g.beginPath(); g.arc(x, y - 0.12, 0.26, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x, y + 0.14); g.lineTo(x, y + 0.36); g.stroke(); });
      L.objs.forEach(o => {
        const c0 = o.c[0], x0 = c0 % W, y0 = (c0 / W) | 0;
        if (o.t === 'field') {
          let a = W, b = H, c = 0, d = 0; o.c.forEach(i => { a = Math.min(a, i % W); c = Math.max(c, i % W); b = Math.min(b, (i / W) | 0); d = Math.max(d, (i / W) | 0); });
          g.fillStyle = K.alpha(T.field, T.dark ? 0.18 : 0.14); g.fillRect(a + 0.1, b + 0.1, c - a + 0.8, d - b + 0.8);
          g.strokeStyle = T.field; g.lineWidth = 0.08; g.strokeRect(a + 0.1, b + 0.1, c - a + 0.8, d - b + 0.8);
          g.lineWidth = 0.05; g.beginPath(); for (let yy = b + 0.35; yy < d + 0.9; yy += 0.3) for (let xx = a + 0.3; xx < c + 0.9; xx += 0.42) { g.moveTo(xx - 0.08, yy + 0.08); g.lineTo(xx, yy - 0.06); g.lineTo(xx + 0.08, yy + 0.08); } g.stroke();
        } else if (o.t === 'road') {
          g.strokeStyle = T.ink; g.lineWidth = 0.07; const ys = o.c.map(i => (i / W) | 0), xs = o.c.map(i => i % W), y = ys[0];
          g.beginPath(); g.moveTo(0, y + 0.3); g.lineTo(W, y + 0.3); g.moveTo(0, y + 0.7); g.lineTo(W, y + 0.7); g.stroke();
          g.lineWidth = 0.05; g.beginPath(); xs.forEach(x => { g.moveTo(x + 0.5, y + 0.05); g.lineTo(x + 0.5, y + 0.3); }); g.stroke();
        } else if (o.t === 'culvert') {
          g.fillStyle = T.paper; g.fillRect(x0 + 0.1, y0 + 0.2, 0.8, 0.6); g.strokeStyle = T.ink; g.lineWidth = 0.07; g.beginPath(); g.arc(x0 + 0.5, y0 + 0.75, 0.3, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(x0 + 0.1, y0 + 0.75); g.lineTo(x0 + 0.9, y0 + 0.75); g.stroke();
        } else if (o.t === 'house') {
          g.save(); g.translate(x0 + 0.5, y0 + 0.5); if (M.rot) g.rotate(Math.PI / 2); g.scale(1.45, 1.45);
          g.fillStyle = T.ink; g.strokeStyle = T.paper; g.lineWidth = 0.07;
          g.beginPath(); g.moveTo(-0.4, 0); g.lineTo(0, -0.42); g.lineTo(0.4, 0); g.lineTo(0.3, 0); g.lineTo(0.3, 0.4); g.lineTo(-0.3, 0.4); g.lineTo(-0.3, 0); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = T.paper; g.fillRect(-0.08, 0.14, 0.16, 0.26); g.restore();
        } else if (o.t === 'mill') {
          g.strokeStyle = T.ink; g.lineWidth = 0.08; g.beginPath(); g.arc(x0 + 0.5, y0 + 0.5, 0.42, 0, 7); g.stroke();
          g.lineWidth = 0.05; g.beginPath(); for (let a = 0; a < 8; a++) { const u = a * Math.PI / 4; g.moveTo(x0 + 0.5, y0 + 0.5); g.lineTo(x0 + 0.5 + Math.cos(u) * 0.42, y0 + 0.5 + Math.sin(u) * 0.42); } g.stroke();
        } else if (o.t === 'barrow') {
          const cx = x0 + 1.5, cy = y0 + 1.5; g.strokeStyle = T.ink; g.lineWidth = 0.08; g.beginPath(); g.arc(cx, cy, 1.25, 0, 7); g.stroke();
          g.lineWidth = 0.05; g.beginPath(); for (let a = 0; a < 20; a++) { const u = a * Math.PI / 10; g.moveTo(cx + Math.cos(u) * 1.25, cy + Math.sin(u) * 1.25); g.lineTo(cx + Math.cos(u) * 0.8, cy + Math.sin(u) * 0.8); } g.stroke();
          g.beginPath(); g.moveTo(cx - 0.25, cy); g.lineTo(cx + 0.25, cy); g.moveTo(cx, cy - 0.3); g.lineTo(cx, cy + 0.35); g.stroke();
        } else if (o.t === 'pond') {
          let a = W, b = H, c = 0, d = 0; o.c.forEach(i => { a = Math.min(a, i % W); c = Math.max(c, i % W); b = Math.min(b, (i / W) | 0); d = Math.max(d, (i / W) | 0); });
          g.strokeStyle = T.wash; g.lineWidth = 0.08; g.setLineDash([0.18, 0.14]); g.beginPath(); g.ellipse((a + c + 1) / 2, (b + d + 1) / 2, (c - a + 1) / 2, (d - b + 1) / 2, 0, 0, 7); g.stroke(); g.setLineDash([]);
          g.strokeStyle = T.field; g.lineWidth = 0.05; g.beginPath(); [[a - 0.1, d + 0.9], [c + 1.1, b + 0.2]].forEach(([x, y]) => { for (let q = -1; q <= 1; q++) { g.moveTo(x + q * 0.15, y); g.lineTo(x + q * 0.22, y - 0.45); } }); g.stroke();
        } else if (o.t === 'spring') {
          g.strokeStyle = o.salt ? T.ink : T.wash; g.lineWidth = 0.08; g.beginPath(); g.arc(x0 + 0.5, y0 + 0.5, 0.28, 0, 7); g.stroke();
          g.beginPath(); g.moveTo(x0 + 0.75, y0 + 0.6); g.quadraticCurveTo(x0 + 1.1, y0 + 0.9, x0 + 0.9, y0 + 1.2); g.stroke();
          if (o.salt) { g.fillStyle = T.ink; g.fillRect(x0 + 0.38, y0 + 0.38, 0.24, 0.24); }
        } else if (o.t === 'crack') {
          g.strokeStyle = T.ink; g.lineWidth = 0.08; g.beginPath(); o.c.forEach((i, q) => { const x = i % W, y = (i / W) | 0; g.moveTo(x + 0.15, y + 0.2); g.lineTo(x + 0.45, y + 0.5); g.lineTo(x + 0.3, y + 0.62); g.lineTo(x + 0.85, y + 0.85); }); g.stroke();
        } else if (o.t === 'sluice') {
          g.fillStyle = T.ink; g.fillRect(x0 - 0.1, y0 + 0.32, 1.2, 0.36); g.fillStyle = T.paper; g.fillRect(x0 + 0.2, y0 + 0.42, 0.6, 0.16);
        }
      });
      // spot heights
      if (P.diff < 2) L.marks.forEach(m => { const x = m.i % W, y = (m.i / W) | 0; g.fillStyle = T.ink; g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.11, 0, 7); g.fill(); if (M.cs >= 8) text(g, T, x + 0.5, y - 0.35, String((gr.g[m.i] / 10).toFixed(1)), 12, T.ink); });
    }
    function cartouche(g, T) {
      const px = 12, pad = 8, nm = cur.R && cur.R.name ? cur.R.name : cur.name || '';
      g.font = '700 ' + px + 'px ' + T.font;
      const s = M.cs * 5, tw = Math.max(g.measureText(nm.toUpperCase()).width, 70, s + 5 + g.measureText('50 m').width), bw = tw + pad * 2, bh = px * 2 + pad * 2, x = M.x + M.w - bw - 8, y = M.y + M.h - bh - 8;
      if (M.w < 200) return;
      g.fillStyle = K.alpha(T.paper, 0.9); g.fillRect(x, y, bw, bh); g.strokeStyle = T.ink; g.lineWidth = 0.8; g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
      g.fillStyle = T.ink; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(nm.toUpperCase(), x + pad, y + pad);
      // a scale bar: 10 cells (a cell is taken as 10 m) and the north arrow along the river
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + pad, y + pad + px * 1.6); g.lineTo(x + pad + s, y + pad + px * 1.6); g.stroke();
      g.fillStyle = T.ink; g.fillRect(x + pad, y + pad + px * 1.3, 1.5, px * 0.6); g.fillRect(x + pad + s - 1.5, y + pad + px * 1.3, 1.5, px * 0.6);
      g.font = '600 ' + px + 'px ' + T.font; g.textBaseline = 'middle'; g.fillText('50 m', x + pad + s + 5, y + pad + px * 1.6);
    }

    // the water: an ink wash, one pixel a cell, spread smooth
    function drawWater(g, T) {
      const Q = 4, WW = W * Q, HH = H * Q;
      if (!wcan) { wcan = document.createElement('canvas'); wcan.width = WW; wcan.height = HH; wimg = wcan.getContext('2d').createImageData(WW, HH); }
      const L = cur.L, d = wimg.data, [r, gg, b] = T.water, w = S ? S.w : null, mx = phase === 'done' && S ? S.mx : null;
      const v = new Float32Array(N), ghost = new Float32Array(N);
      if (w) for (let i = 0; i < N; i++) v[i] = w[i];
      else if (L.w0) for (let q = 0; q < L.w0.length; q += 2) v[L.w0[q]] = L.w0[q + 1];
      if (mx) for (let i = 0; i < N; i++) ghost[i] = mx[i];
      else if (!S && prev) for (let i = 0; i < N; i++) ghost[i] = prev[i];
      const at = (A, fx, fy) => { const x0 = Math.max(0, Math.min(W - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(H - 1, Math.floor(fy))), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), tx = K.clamp(fx - x0, 0, 1), ty = K.clamp(fy - y0, 0, 1); return (A[ix(x0, y0)] * (1 - tx) + A[ix(x1, y0)] * tx) * (1 - ty) + (A[ix(x0, y1)] * (1 - tx) + A[ix(x1, y1)] * tx) * ty; };
      const gA = mx ? 0.16 : 0.24;
      for (let py = 0; py < HH; py++) for (let px = 0; px < WW; px++) {
        const fx = (px + 0.5) / Q - 0.5, fy = (py + 0.5) / Q - 0.5, dv = at(v, fx, fy), o = (py * WW + px) * 4;
        let a = dv > 1.5 ? Math.min(0.86, 0.22 + Math.sqrt(dv) * 0.07) * K.clamp((dv - 1.5) / 2.5, 0, 1) : 0;
        const hv = ghost === null ? 0 : at(ghost, fx, fy); if (hv > 3) a = Math.max(a, gA * K.clamp((hv - 3) / 3, 0, 1));
        d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a * 255;
      }
      // a dry house stands on dry ground, however close the water comes
      L.objs.forEach(o => {
        if (o.t !== 'house' || (mx || v)[o.c[0]] >= DAMP) return;
        const cx = (o.c[0] % W + 0.5) * Q, cy = (((o.c[0] / W) | 0) + 0.5) * Q, R = Math.ceil(1.3 * Q);
        for (let py = Math.max(0, Math.floor(cy - R)); py < Math.min(HH, cy + R); py++) for (let px = Math.max(0, Math.floor(cx - R)); px < Math.min(WW, cx + R); px++) d[(py * WW + px) * 4 + 3] *= K.clamp((Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / Q - 0.75) / 0.5, 0, 1);
      });
      wcan.getContext('2d').putImageData(wimg, 0, 0);
      inMap(g); g.imageSmoothingEnabled = true; g.drawImage(wcan, 0, 0, W, H);
      // the edge of standing water, in ink
      if (S && !K.still()) {
        g.strokeStyle = K.alpha(T.wash, 0.55); g.lineWidth = 0.05; g.beginPath();
        for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0, vx = S.vx[i], vy = S.vy[i]; if (!w[i] || (vx * vx + vy * vy) < 9 || (x + y + (S.t >> 2)) % 3) continue; const s = Math.hypot(vx, vy), l = Math.min(0.7, s / 40); g.moveTo(x + 0.5 - vx / s * l / 2, y + 0.5 - vy / s * l / 2); g.lineTo(x + 0.5 + vx / s * l / 2, y + 0.5 + vy / s * l / 2); }
        g.stroke();
      }
    }
    function draw() {
      if (!cur || !M.cs || !C.w) return;
      const T = theme || look();
      if (!base || base.width !== C.el.width || base.height !== C.el.height) drawBase();
      const g = C.g;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, C.el.width, C.el.height); g.drawImage(base, 0, 0);
      drawWater(g, T);
      inMap(g);
      const L = cur.L;
      // a sluice open, or waiting for a tap
      L.gates.forEach((gt, k2) => { const open2 = S && S.open[k2] >= 0, x = gt.x, y = gt.y; g.strokeStyle = T.ink; g.lineWidth = 0.1; if (open2) { g.beginPath(); g.moveTo(x - 0.1, y + 0.5); g.lineTo(x + 0.25, y - 0.2); g.moveTo(x + 1.1, y + 0.5); g.lineTo(x + 0.75, y - 0.2); g.stroke(); } else if (phase === 'run') { g.setLineDash([0.2, 0.15]); g.beginPath(); g.arc(x + 0.5, y + 0.5, 1.1, 0, 7); g.stroke(); g.setLineDash([]); } });
      // the planned shovelfuls: a hollow where it was dug, a mound where it went
      const mv = cur.moves.concat(drag && drag.ok ? [drag.m] : []);
      mv.forEach((m, q) => {
        g.strokeStyle = T.ink; g.lineWidth = 0.07; g.setLineDash([0.15, 0.15]); g.beginPath(); g.moveTo(m[0] + 0.5, m[1] + 0.5); g.lineTo(m[2] + 0.5, m[3] + 0.5); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(m[0] + 0.5, m[1] + 0.5, 0.42, 0, 7); g.stroke(); g.beginPath(); g.moveTo(m[0] + 0.2, m[1] + 0.5); g.lineTo(m[0] + 0.8, m[1] + 0.5); g.stroke();
        g.fillStyle = T.ink; g.beginPath(); g.moveTo(m[2] + 0.5, m[3] + 0.05); g.lineTo(m[2] + 0.95, m[3] + 0.85); g.lineTo(m[2] + 0.05, m[3] + 0.85); g.closePath(); g.fill();
      });
      if (drag && !drag.ok && drag.a >= 0) { g.strokeStyle = T.red; g.lineWidth = 0.1; const x = drag.a % W, y = (drag.a / W) | 0; g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.5, 0, 7); g.stroke(); }
      if (hint >= 0) { const x = hint % W, y = (hint / W) | 0; g.strokeStyle = T.ink; g.lineWidth = 0.08; g.setLineDash([0.25, 0.2]); g.beginPath(); g.arc(x + 0.5, y + 0.5, 1.6, 0, 7); g.stroke(); g.setLineDash([]); }
      // what the rain did, each with its own sign
      if (marks) marks.forEach(r => {
        const o = L.objs[r.k]; if (!o || !o.c.length || r.ok) return;
        let a = 0, b = 0; o.c.forEach(i => { a += i % W; b += (i / W) | 0; }); a = a / o.c.length + 0.5; b = b / o.c.length + 0.5;
        g.strokeStyle = T.red; g.lineWidth = 0.12; g.beginPath(); g.arc(a, b, o.t === 'house' ? 0.85 : 1.3, 0, 7); g.stroke();
        text(g, T, a, b + (o.t === 'house' ? 1.45 : 1.9), { wet: 'wet', over: 'flooded', dry: 'dry', drowned: 'drowned', salt: 'salty', still: 'still' }[r.why] || r.why, 12, T.red, true);
      });
      // a drop's way
      if (path) { const n = Math.max(2, Math.round(path.c.length * path.k)); g.strokeStyle = T.wash; g.lineWidth = 0.14; g.setLineDash([0.05, 0.22]); g.beginPath(); path.c.slice(0, n).forEach((i, q) => { const x = i % W + 0.5, y = ((i / W) | 0) + 0.5; if (q) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); const e = path.c[n - 1]; g.fillStyle = T.wash; g.beginPath(); g.arc(e % W + 0.5, ((e / W) | 0) + 0.5, 0.28, 0, 7); g.fill(); }
      // a section line
      if (cut) { g.strokeStyle = T.ink; g.lineWidth = 0.09; g.beginPath(); g.moveTo(cut.a[0], cut.a[1]); g.lineTo(cut.b[0], cut.b[1]); g.stroke(); [cut.a, cut.b].forEach((p, q) => { g.fillStyle = T.ink; g.beginPath(); g.arc(p[0], p[1], 0.2, 0, 7); g.fill(); }); }
      if (cursor != null && cursor >= 0) { const x = cursor % W, y = (cursor / W) | 0; g.strokeStyle = T.ink; g.lineWidth = 0.08; g.strokeRect(x + 0.05, y + 0.05, 0.9, 0.9); if (keyA >= 0) { g.beginPath(); g.arc(keyA % W + 0.5, ((keyA / W) | 0) + 0.5, 0.45, 0, 7); g.stroke(); } }
      g.setTransform(C.k, 0, 0, C.k, 0, 0);
      // rain over the sheet
      if (phase === 'run' && !K.still() && raining() > 0 && !paused) {
        g.strokeStyle = K.alpha(T.wash, 0.35); g.lineWidth = 1; g.beginPath();
        const n = Math.min(90, 20 + raining() * 14), sp = 900;
        for (let q = 0; q < n; q++) { const x = M.x + ((q * 97.13 + rainT * 60) % M.w), y = M.y + ((q * 61.7 + rainT * sp) % M.h); g.moveTo(x, y); g.lineTo(x - 3, y + 9); }
        g.stroke();
      }
      if (phase === 'run' && S) { const k2 = S.t / STEPS; g.fillStyle = K.alpha(T.wash, 0.8); g.fillRect(M.x, M.y + M.h - 3, M.w * k2, 3); }
      if (cut && cut.done) profile(g, T);
      if (drag && drag.sx != null) loupe(g, T);
    }
    // the ground along the section line, and the water on it
    function profile(g, T) {
      const n = 60, gg = S ? S.g : gr.g, pts = [];
      for (let q = 0; q <= n; q++) { const x = cut.a[0] + (cut.b[0] - cut.a[0]) * q / n, y = cut.a[1] + (cut.b[1] - cut.a[1]) * q / n, i = ix(K.clamp(Math.floor(x), 0, W - 1), K.clamp(Math.floor(y), 0, H - 1)); pts.push([gg[i], S ? (phase === 'done' ? Math.max(S.w[i], 0) : S.w[i]) : prev ? prev[i] : 0]); }
      let lo = 1e9, hi = -1e9; pts.forEach(p => { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0] + p[1] / 10); }); hi = Math.max(hi, lo + 4);
      const bw = Math.min(M.w - 16, 340), bh = Math.min(110, M.h * 0.24), x0 = M.x + (M.w - bw) / 2, top = cut.b[1] > H / 2 !== M.rot ? M.y + 10 : M.y + M.h - bh - 10;
      g.fillStyle = K.alpha(T.paper, 0.94); g.fillRect(x0, top, bw, bh); g.strokeStyle = T.ink; g.lineWidth = 1; g.strokeRect(x0 + 0.5, top + 0.5, bw - 1, bh - 1);
      const px = q => x0 + 8 + (bw - 16) * q / n, py = v => top + bh - 18 - (bh - 30) * (v - lo) / (hi - lo);
      g.beginPath(); g.moveTo(px(0), top + bh - 4); pts.forEach((p, q) => g.lineTo(px(q), py(p[0]))); g.lineTo(px(n), top + bh - 4); g.closePath();
      g.fillStyle = K.alpha(T.line, 0.32); g.fill(); g.strokeStyle = T.index; g.lineWidth = 1.5; g.beginPath(); pts.forEach((p, q) => (q ? g.lineTo(px(q), py(p[0])) : g.moveTo(px(q), py(p[0])))); g.stroke();
      g.fillStyle = K.alpha(T.wash, 0.6); pts.forEach((p, q) => { if (p[1] > 1 && q < n) g.fillRect(px(q), py(p[0] + p[1] / 10), (bw - 16) / n + 0.5, py(p[0]) - py(p[0] + p[1] / 10)); });
      g.font = '600 12px ' + T.font; g.fillStyle = T.ink; g.textBaseline = 'top';
      if (P.diff < 2) { g.textAlign = 'left'; g.fillText((pts[0][0] / 10).toFixed(1) + ' m', x0 + 6, top + 4); g.textAlign = 'right'; g.fillText((pts[n][0] / 10).toFixed(1) + ' m', x0 + bw - 6, top + 4); }
      g.textAlign = 'center'; g.fillText('section', x0 + bw / 2, top + 4);
    }
    // what is under the finger, larger and above it
    function loupe(g, T) {
      const r = Math.min(48, M.w / 5), sx = drag.sx, sy = drag.sy, ly = sy - r - 34 < 4 ? sy + r + 34 : sy - r - 34, lx = K.clamp(sx, r + 4, C.w - r - 4), z = 2.6;
      g.save(); g.beginPath(); g.arc(lx, ly, r, 0, 7); g.clip();
      g.fillStyle = T.paper; g.fillRect(lx - r, ly - r, r * 2, r * 2);
      g.drawImage(C.el, (sx - r / z) * C.k, (sy - r / z) * C.k, (2 * r / z) * C.k, (2 * r / z) * C.k, lx - r, ly - r, 2 * r, 2 * r);
      g.restore();
      g.strokeStyle = T.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, r, 0, 7); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(lx - 6, ly); g.lineTo(lx + 6, ly); g.moveTo(lx, ly - 6); g.lineTo(lx, ly + 6); g.stroke();
      const i = cellAt(sx, sy);
      if (i >= 0 && P.diff < 2) { g.font = '700 12px ' + T.font; g.textAlign = 'center'; g.textBaseline = 'top'; const t = (gr.g[i] / 10).toFixed(1) + ' m'; const tw = g.measureText(t).width; g.fillStyle = K.alpha(T.paper, 0.9); g.fillRect(lx - tw / 2 - 3, ly + r - 18, tw + 6, 15); g.fillStyle = T.ink; g.fillText(t, lx, ly + r - 16); }
    }

    // ---- the finger (or the mouse) on the map
    const why = { edge: 'Not at the edge of the sheet', lock: 'That can’t be dug or covered', rock: 'Rock: the spade won’t go in', near: 'Carry it farther' };
    F.off(K.drag(C.el, {
      down(p) {
        if (!cur || making2) return false;
        slip.hidden = true;
        if (phase === 'run') { tapGate(p.x, p.y); return false; }
        const i = cellAt(p.x, p.y);
        if (i < 0) return false;
        if (phase === 'done' && tool !== 'cut') backToPlan();
        if (tool === 'dig') {
          const x = i % W, y = (i / W) | 0, no = cur.moves.length >= cur.L.shovels ? 'none' : (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? 'edge' : cur.L.lock[i] ? 'lock' : gr.mat[i] === ROCK ? 'rock' : '';
          drag = { a: i, b: i, ok: false, m: null, no, sx: p.x, sy: p.y };
          F.play('pick'); F.buzz(5);
        } else if (tool === 'cut') { const [x, y] = toC(p.x, p.y); cut = { a: [x, y], b: [x, y], done: false }; drag = { sx: p.x, sy: p.y, cut: true }; }
        else if (tool === 'drop') { drag = { sx: p.x, sy: p.y, drop: true }; }
        draw();
      },
      move(p) {
        if (!drag) return;
        drag.sx = p.x; drag.sy = p.y;
        if (drag.cut) { const [x, y] = toC(p.x, p.y); cut.b = [K.clamp(x, 0, W), K.clamp(y, 0, H)]; LP.start(); return; }
        if (drag.drop) { LP.start(); return; }
        const i = cellAt(p.x, p.y);
        if (i >= 0 && i !== drag.b) {
          drag.b = i;
          const m = [drag.a % W, (drag.a / W) | 0, i % W, (i / W) | 0];
          const ok = !drag.no && !shovelNo(cur.L, gr.g, gr.mat, m);
          if (ok !== drag.ok || ok) { drag.ok = ok; drag.m = m; drag.dirty = true; }
        }
        LP.start();
      },
      up(p) {
        const d = drag; drag = null;
        if (!d) return;
        if (d.cut) { if (Math.hypot(cut.b[0] - cut.a[0], cut.b[1] - cut.a[1]) < 2) { cut = null; F.flash('Drag a line across the land'); } else { cut.done = true; F.play('slide'); } draw(); return; }
        if (d.drop) { dropAt(cellAt(p.x, p.y)); return; }
        if (p.lost || !p.moved) { regrade(); if (!p.lost) spotAt(d.a); return; }
        if (d.no === 'none') { F.flash('No shovelfuls left. Undo one first'); F.play('bad'); regrade(); return; }
        if (!d.ok) { const m = [d.a % W, (d.a / W) | 0, d.b % W, (d.b / W) | 0]; F.flash(why[d.no || shovelNo(cur.L, gr.g, gr.mat, m)] || 'Not there'); F.play('bad'); regrade(); hud(); return; }
        cur.moves.push(d.m); F.play('thud'); F.buzz(10); regrade(); hud(); tools(); save();
        F.coach.done(); teach(1);
      },
      cancel() { if (drag && !drag.cut && !drag.drop) regrade(); drag = null; draw(); }
    }));
    function spotAt(i) { if (i < 0) return; if (P.diff === 2) { F.flash('No numbers on Hard'); return; } F.play('tap'); F.flash((gr.g[i] / 10).toFixed(1) + ' m' + (gr.mat[i] === ROCK ? ', rock' : gr.mat[i] === SAND ? ', sand' : gr.mat[i] === CLAY ? ', clay' : ''), 1100, 0.12); draw(); }
    function dropAt(i) {
      if (i < 0) return;
      if (cur.drops >= DROPS[P.diff]) { F.flash('No drops left in this valley'); F.play('bad'); return; }
      cur.drops++;
      const w0 = new Int32Array(N); if (cur.L.w0) for (let q = 0; q < cur.L.w0.length; q += 2) w0[cur.L.w0[q]] = cur.L.w0[q + 1];
      path = { c: dropPath(gr.g, w0, i), k: K.still() ? 1 : 0 };
      F.play('pour'); tools(); LP.start();
    }
    function tapGate(sx, sy) {
      const [x, y] = toC(sx, sy);
      cur.L.gates.forEach((gt, k2) => { if (Math.abs(x - gt.x - 0.5) < 2.2 && Math.abs(y - gt.y - 0.5) < 2.2 && S.open[k2] < 0) { S.plan.open[k2] = S.t; F.play('roll'); F.buzz(12); F.say('Sluice open'); } });
    }

    // ---- keys: arrows move a square; Enter digs there, then piles where the next Enter is
    function keys(k) {
      if (!cur) return false;
      if (k === 'r') { rain(); return true; }
      if (k === 'undo' || k === 'u' || k === 'Backspace') { undo(); return true; }
      if (k === '1') { pick('dig'); return true; } if (k === '2') { pick('cut'); return true; } if (k === '3') { pick('drop'); return true; }
      if (k === 'p' && phase === 'run') { rain(); return true; }
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (mv) {
        if (cursor == null || cursor < 0) cursor = ix(W >> 1, H >> 1);
        let [dx, dy] = mv; if (M.rot) [dx, dy] = [-dy, dx];
        const x = K.clamp(cursor % W + dx, 0, W - 1), y = K.clamp(((cursor / W) | 0) + dy, 0, H - 1); cursor = ix(x, y); draw(); return true;
      }
      if ((k === 'Enter' || k === ' ') && cursor != null && cursor >= 0) {
        if (phase === 'run') { const [sx, sy] = toS(cursor % W + 0.5, ((cursor / W) | 0) + 0.5); tapGate(sx, sy); return true; }
        if (phase === 'done') backToPlan();
        if (tool === 'drop') { dropAt(cursor); return true; }
        if (tool === 'cut') { const p = [cursor % W + 0.5, ((cursor / W) | 0) + 0.5]; if (!cut || cut.done) cut = { a: p, b: p, done: false }; else { cut.b = p; cut.done = true; } draw(); return true; }
        if (keyA < 0) { keyA = cursor; F.play('pick'); draw(); return true; }
        const m = [keyA % W, (keyA / W) | 0, cursor % W, (cursor / W) | 0], no = cur.moves.length >= cur.L.shovels ? 'none' : shovelNo(cur.L, gr.g, gr.mat, m);
        keyA = -1;
        if (no) { F.flash(no === 'none' ? 'No shovelfuls left. Undo one first' : why[no]); F.play('bad'); draw(); return true; }
        cur.moves.push(m); F.play('thud'); regrade(); hud(); tools(); save(); teach(1); return true;
      }
      return false;
    }
    function back() {
      if (keyA >= 0) { keyA = -1; draw(); return true; }
      if (cut || path) { cut = null; path = null; draw(); return true; }
      if (phase === 'run') { stopRain(); return true; }
      if (!slip.hidden) { slip.hidden = true; return true; }
      return false;
    }

    // ---- sheets
    function journey() {
      if (!VAL) return;
      const at = D.state.at;
      let html = '';
      VAL.regions.forEach((name, r) => {
        html += '<h3 class="ck-h fp-region"><span>' + (r + 1) + '</span>' + K.esc(name) + '</h3><div class="ck-cells fp-cells">';
        for (let j = 0; j < 10; j++) { const q = r * 10 + j, R = VAL.list[q], m = D.state.v[R.id] || 0, locked = q > at; html += '<button class="ck-cell' + (m ? ' done' : '') + '" data-q="' + q + '"' + (cur && cur.mode === 'v' && cur.idx === q ? ' aria-current="true"' : '') + (locked ? ' disabled' : '') + ' aria-label="' + K.esc(R.name) + '"><span class="fp-n">' + (j + 1) + '</span>' + (locked ? K.icon('lock') : m ? K.stars(m) : '') + '</button>'; }
        html += '</div>';
      });
      const won = Object.keys(D.state.v).length, stars = Object.values(D.state.v).reduce((a, b) => a + b, 0);
      const s = F.sheet({ title: 'River journey', full: true, html: '<p class="ck-p fp-sum">' + won + ' of ' + VAL.list.length + ' valleys · ' + stars + ' medals</p>' + html });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b && !b.disabled) { s.close(); slip.hidden = true; startValley(+b.dataset.q); } });
      const here = s.q('[aria-current]') || s.q('[data-q="' + at + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function book() {
      if (!STORY) return;
      const f = D.state.f, has = k => D.state.s.includes(k), parts = [];
      if (has('start')) parts.push(['Before', STORY.start]);
      VAL.regions.forEach((name, r) => {
        if (has('r' + (r + 1))) parts.push([name, told(STORY.regions[r].intro, f), STORY.regions[r].people]);
        for (let j = 0; j < 10; j++) { const R = VAL.list[r * 10 + j]; if (has(R.id)) parts.push([R.name, STORY.notes[R.id]]); const ch = STORY.choices[R.id]; if (ch && f[ch.f]) parts.push(['For the new sheet', ch[f[ch.f]].book]); }
        if (has('e' + (r + 1))) parts.push([name + ', leaving', told(STORY.regions[r].end, f)]);
      });
      if (has('end')) { const e = STORY.endings[ending(f)]; parts.push([e.title, e.text]); }
      const s = F.sheet({ title: 'Field book', full: true, html: parts.length ? parts.map(p => '<div class="fp-entry"><b>' + K.esc(p[0]) + '</b><p>' + K.esc(p[1]) + '</p>' + (p[2] ? '<p class="fp-who">' + K.esc(p[2]) + '</p>' : '') + '</div>').join('') : '<p class="ck-p">Nothing written yet.</p>' });
      const last = s.qa('.fp-entry').pop(); if (last) last.scrollIntoView({ block: 'end' });
    }
    function askWord() {
      const s = F.sheet({ title: 'Free play', html: '<p class="ck-p">Any word makes its own valley.</p><input class="ck-in fp-word" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="A word" value="' + K.esc(cur && cur.mode === 'f' ? cur.word : '') + '">',
        buttons: [{ label: 'Cancel' }, { label: 'Survey it', go: true, run: () => { const w = s.q('input').value.trim().slice(0, 24); if (!w) { s.q('input').focus(); return false; } F.later(() => startFree(w), 0); } }] });
      const inp = s.q('input'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); s.go.click(); } });
      if (!F.touch) inp.focus();
    }
    function settings() {
      const box = document.createElement('div'); box.className = 'fp-set';
      const row = (label, node) => { const r = document.createElement('div'); r.className = 'fp-row'; if (label) { const b = document.createElement('span'); b.className = 'ck-k'; b.textContent = label; r.append(b); } r.append(node); box.append(r); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); ambience(); } }));
      box.append(K.toggle({ label: 'Rain and river', value: !!P.amb, onChange: on => { P.set('amb', on ? 1 : 0); ambience(); } }));
      row('Difficulty', K.seg({ label: 'Difficulty', value: P.diff, options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], onChange: v => { P.set('diff', v); base = null; preview(); tools(); draw(); } }));
      row('Rain speed', K.seg({ label: 'Rain speed', value: P.speed, options: [[0, 'Slow'], [1, 'Normal'], [2, 'Fast']], onChange: v => P.set('speed', v) }));
      row('Contour interval', K.seg({ label: 'Contour interval', value: P.ci, options: [[0, '0.5 m'], [1, '1 m'], [2, '2 m']], onChange: v => { P.set('ci', v); base = null; draw(); legend(); } }));
      box.append(K.toggle({ label: 'Extra help after a failed rain', value: !!P.help, onChange: on => { P.set('help', on ? 1 : 0); if (!on) { hint = -1; draw(); } } }));
      const p = document.createElement('p'); p.className = 'fp-note'; p.textContent = 'Relaxed shows where water would stand and gives free drops. Hard hides the numbers and gives one drop.'; box.append(p);
      const over = document.createElement('button'); over.type = 'button'; over.className = 'ck-b no fp-over'; over.textContent = 'Start over'; box.append(over);
      const s = F.sheet({ title: 'Settings', node: box });
      over.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'All medals, choices and the field book are cleared on every device.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; s.close(); D.state = clean({}); D.save(); P.set('game', null); slip.hidden = true; startValley(0); }); });
    }

    // ---- rain and river, made of noise
    function ambience() {
      const want = F.soundOn && P.amb && phase === 'run' && !paused && F.open;
      if (!want) { if (sound) { const s = sound; sound = null; const t = s.ac.currentTime; s.out.gain.setTargetAtTime(0, t, 0.15); F.later(() => { try { s.src.stop(); s.src.disconnect(); s.out.disconnect(); } catch (e) {} }, 700); } return; }
      if (!sound) {
        const ac = K.audio(); if (!ac) return;
        const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
        let seed = 12345; for (let i = 0; i < len; i++) { seed = (Math.imul(seed, 1103515245) + 12345) | 0; d[i] = ((seed >>> 16) & 0x7fff) / 16384 - 1; }
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        const hiF = ac.createBiquadFilter(); hiF.type = 'bandpass'; hiF.frequency.value = 3200; hiF.Q.value = 0.6;
        const loF = ac.createBiquadFilter(); loF.type = 'lowpass'; loF.frequency.value = 380;
        const rainG = ac.createGain(), riverG = ac.createGain(), out = ac.createGain();
        rainG.gain.value = 0; riverG.gain.value = 0; out.gain.value = 0;
        src.connect(hiF); hiF.connect(rainG); src.connect(loF); loF.connect(riverG); rainG.connect(out); riverG.connect(out); out.connect(ac.destination);
        src.start(); out.gain.setTargetAtTime(1, ac.currentTime, 0.2);
        sound = { ac, src, rainG, riverG, out };
      }
      const t = sound.ac.currentTime, r = raining(), flow = S ? Math.min(1, S.out / 4000 + 0.2) : 0;
      sound.rainG.gain.setTargetAtTime(Math.min(0.09, r * 0.022), t, 0.25);
      sound.riverG.gain.setTargetAtTime(0.05 + flow * 0.12, t, 0.4);
    }
    F.off(() => { if (sound) try { sound.src.stop(); sound.src.disconnect(); sound.out.disconnect(); } catch (e) {} sound = null; if (making2) making2.stop = true; if (prevJob) prevJob.stop = true; });
    layout();
    F.peek = () => ({ cur, phase, S, tool, slip: !slip.hidden, making: !!making2, at: (x, y) => { const r = C.el.getBoundingClientRect(), p = toS(x + 0.5, y + 0.5); return [r.left + p[0], r.top + p[1]]; }, fast: () => { if (S) while (S.t < STEPS - 1) step(S); }, upTo: t => { if (S) while (S.t < t) step(S); }, put: mv => { cur.moves = mv.map(m => m.slice()); regrade(); hud(); tools(); save(); }, time: () => { const a = performance.now(); base = null; draw(); const b = performance.now(); draw(); const c = performance.now(); regrade(); const d = performance.now(); const it = making(VAL.list[40], 0); const e = performance.now(); it.next(); const f = performance.now(); let mx = 0; for (let q = 0; q < 40; q++) { const t = performance.now(); if (it.next().done) break; mx = Math.max(mx, performance.now() - t); } return { full: b - a, frame: c - b, regrade: d - c, first: f - e, slice: mx }; } });   // for tests
  }

  Cade.registerWidget({
    name: 'Floodplain',
    description: 'Read a contour map, move a few shovelfuls of earth, then let it rain: keep the village dry and the rice fields wet — 70 valleys down one river, a daily valley and a story',
    icon: '🌊',
    tags: 'game,puzzle,map,water,terrain,simulation,story,daily,contour,topography,river,flood,rice,shovel,dam,levels',
    open
  });
})();
