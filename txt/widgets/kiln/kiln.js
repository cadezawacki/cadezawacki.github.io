/* Kiln — shape wet clay on a turning wheel to match the drawing. Then fire it: the pot shrinks and sags,
   so the next one is thrown a little bigger and stiffer than the drawing.
   The rules run in node too (kiln.test.js); the page starts further down. */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The clay: N slices from the foot up, each with its own amount of clay (v, mm³), an outer radius ro and a
  // hollow ri (0: solid). A slice's height follows from both, so squeezing a slice in makes it taller and
  // everything above it rises; nothing is ever lost or made.
  // =========================================================================
  const N = 40, HOLE = 2.5, HAND = 12, FLOOR = 6, REACH = 4;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const isO = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  // s: how much it shrinks in the fire; soft: how easily it bends and settles; tmin: the thinnest wall it takes
  const CLAYS = {
    red: { name: 'Red', s: 0.05, soft: 0.8, tmin: 3, wet: '#7c4430', fired: '#b65c37', speck: 0 },
    buff: { name: 'Buff', s: 0.10, soft: 1, tmin: 3, wet: '#8b7a66', fired: '#d5bd97', speck: 0.25 },
    white: { name: 'Porcelain', s: 0.15, soft: 1.25, tmin: 2.2, wet: '#bdb7ad', fired: '#f3f0e9', speck: 0 },
    black: { name: 'Black', s: 0.07, soft: 1.9, tmin: 3, wet: '#3e3733', fired: '#34302e', speck: 0.15 }
  };
  // glazes: col (where it is thin and on the edges), col2 (where it pools), brk (on the rim), run: how far it drips
  const GLAZES = {
    none: { name: 'No glaze' },
    clear: { name: 'Clear', clear: 1, gloss: 0.9 },
    white: { name: 'Milk white', col: '#ece6d9', col2: '#f8f4ec', brk: '#b8976d', gloss: 0.6 },
    honey: { name: 'Honey', col: '#c98a33', col2: '#7a4316', brk: '#e9c983', gloss: 0.92, run: 3 },
    celadon: { name: 'Celadon', col: '#a9c9b3', col2: '#6e9c86', brk: '#d9e8dc', gloss: 0.86 },
    blue: { name: 'Blue', col: '#2f5a86', col2: '#8bb3d1', brk: '#cdb991', gloss: 0.86, run: 5 },
    red: { name: 'Copper red', col: '#9a2129', col2: '#5a0e15', brk: '#efe5d8', gloss: 0.9, run: 2 },
    black: { name: 'Tenmoku', col: '#2b1a10', col2: '#120b07', brk: '#a85b20', gloss: 0.95, run: 1 }
  };
  const GLAZE_KEYS = Object.keys(GLAZES);

  function lump(V, clay, r) {
    const p = { c: clay, ro: [], ri: [], v: [], rd: new Array(N).fill(0), wob: 0 };
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; p.ro.push(r * (1 - 0.16 * u * u * u)); p.ri.push(0); }
    const w = p.ro.map(x => x * x), sw = w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < N; i++) p.v.push(V * w[i] / sw);        // equal heights at the start
    return p;
  }
  const lumpR = V => cl(Math.cbrt(V / (1.15 * Math.PI)), 8, 95);
  const area = (p, i) => Math.PI * Math.max(1, p.ro[i] * p.ro[i] - p.ri[i] * p.ri[i]);
  function tops(p) { const y = [0]; for (let i = 0; i < N; i++) y.push(y[i] + p.v[i] / area(p, i)); return y; }
  const volume = p => p.v.reduce((a, b) => a + b, 0);
  const floorAt = p => { let k = 0; while (k < N && !(p.ri[k] > 0)) k++; return k; };    // the first hollow slice; N: not opened
  const copyPot = p => ({ c: p.c, ro: p.ro.slice(), ri: p.ri.slice(), v: p.v.slice(), rd: p.rd.slice(), wob: p.wob });
  // equal heights again, with the same clay at each height
  function resample(p) {
    const y = tops(p), H = y[N], V = volume(p), kf = floorAt(p), yf = y[kf];
    const mid = i => (y[i] + y[i + 1]) / 2;
    const at = (arr, yy, lo) => {
      let i = lo; while (i < N - 1 && mid(i) < yy) i++;
      const j = Math.max(lo, i - 1), a = mid(j), b = mid(i);
      if (i === j || yy <= a) return arr[j]; if (yy >= b) return arr[i];
      return arr[j] + (arr[i] - arr[j]) * (yy - a) / (b - a);
    };
    const ro = [], ri = [], rd = [];
    for (let i = 0; i < N; i++) {
      const yc = (i + 0.5) / N * H;
      ro.push(at(p.ro, yc, 0)); rd.push(at(p.rd, yc, 0));
      ri.push(kf < N && yc > yf ? at(p.ri, yc, kf) : 0);
    }
    for (let i = 0; i < N; i++) if (ri[i] > 0) ri[i] = cl(ri[i], HOLE, ro[i] - 1);
    const dh = H / N, v = []; let s = 0;
    for (let i = 0; i < N; i++) { v.push(Math.PI * Math.max(1, ro[i] * ro[i] - ri[i] * ri[i]) * dh); s += v[i]; }
    for (let i = 0; i < N; i++) v[i] *= V / s;
    p.ro = ro; p.ri = ri; p.v = v; p.rd = rd;
  }
  function uneven(p) { let a = 1e9, b = 0; for (let i = 0; i < N; i++) { const h = p.v[i] / area(p, i); if (h < a) a = h; if (h > b) b = h; } return b / a; }

  // Where a touch starts says what it does: 'open' (pressing down into the middle), 'in' (from inside the hollow),
  // 'top' (down on the rim), 'out' (from outside).
  function sideOf(p, fx, fy) {
    const y = tops(p), H = y[N], kf = floorAt(p), t = N - 1;
    if (fy > H - 5) {
      if (kf === N) return fx < p.ro[t] * 0.75 ? 'open' : 'out';
      if (fx < p.ri[t] - 1) return 'in';
      if (fx <= p.ro[t] + REACH) return 'top';
      return 'out';
    }
    let i = 0; while (i < N - 1 && y[i + 1] < fy) i++;
    if (p.ri[i] > 0 && fx < (p.ri[i] + p.ro[i]) / 2) return fy < y[kf] + 8 ? 'open' : 'in';
    if (kf < N && i < kf && fx < p.ro[i] * 0.6) return 'open';
    if (kf === N && fx < p.ro[i] * 0.4) return 'open';
    return 'out';
  }
  // can a hand get down to this height from the top? A narrow neck stops it.
  function reach(p, fy) { const y = tops(p); let m = 1e9; for (let i = 0; i < N; i++) if ((y[i] + y[i + 1]) / 2 > fy + 4 && p.ri[i] > 0) m = Math.min(m, p.ri[i]); return m >= HAND; }

  // One frame of the finger: f = { x, y (mm from the axis, from the wheel), dy (moved up this frame, mm), side, fresh (this touch
  // began on a lump that was not open), ph (the turn, for a wobbling wheel) } → how firmly it touched the clay; -1: no hand fits
  const PUSH = 14, PULL = 0.02, PRESS = 0.014;
  function work(p, f, dt) {
    const y = tops(p), H = y[N], C = CLAYS[p.c] || CLAYS.buff, kf = floorAt(p), sig = Math.max(5, H * 0.075);
    if ((f.side === 'in' || (f.side === 'open' && !f.fresh)) && !reach(p, f.y)) return -1;
    const fx = f.x + (p.wob ? p.wob * Math.sin(f.ph || 0) : 0);
    let touched = 0;
    for (let i = 0; i < N; i++) {
      const yc = (y[i] + y[i + 1]) / 2, w = Math.exp(-Math.pow((yc - f.y) / sig, 2));
      const ro = p.ro[i], ri = p.ri[i], hol = ri > 0, t = ro - ri;
      let hit = 0;
      if (f.side === 'out') {
        if (w < 0.02 || fx > ro + REACH) continue;
        hit = w;
        if (fx < ro) { const k = Math.min(1, PUSH * dt * w), nro = Math.max(fx, hol ? HOLE + C.tmin : 3); p.ro[i] = ro + (nro - ro) * k; if (hol) p.ri[i] = Math.max(HOLE, Math.min(ri, p.ro[i] - t)); }
        if (f.dy > 0) pull(p, i, f.dy * w, C); else if (f.dy < 0) press(p, i, -f.dy * w);
      } else if (f.side === 'top') {
        const wt = Math.exp(-Math.pow((H - yc) / sig, 2));
        if (wt < 0.02 || fx > ro + REACH) continue;
        hit = wt; if (f.dy < 0) press(p, i, -f.dy * wt * 1.4);
      } else {
        if (f.side === 'open' && yc > f.y && y[i] >= FLOOR && (!hol || f.fresh)) {
          const want = Math.max(fx, ro * 0.55);
          if (ri < want) { p.ri[i] = Math.max(HOLE, ri + (want - ri) * Math.min(1, 9 * dt)); hit = 1; }
          if (!hol) { if (hit) touched = 1; continue; }
        }
        if (!hol || w < 0.02 || fx < ri - REACH) { if (hit) touched = Math.max(touched, hit); continue; }
        hit = Math.max(hit, w);
        if (fx > ri) { const k = Math.min(1, PUSH * dt * w), nri = Math.min(ri + (fx - ri) * k, 140); p.ri[i] = nri; p.ro[i] = nri + t; }
        if (f.dy > 0) pull(p, i, f.dy * w, C); else if (f.dy < 0) press(p, i, -f.dy * w);
      }
      if (hit) { touched = Math.max(touched, hit); p.rd[i] = Math.min(1, p.rd[i] + (Math.abs(f.dy || 0) * 0.08 + dt * 0.5) * hit); }
    }
    // the clay evens out a little as it turns
    for (let i = 1; i < N - 1; i++) { const a = (p.ro[i - 1] + p.ro[i + 1]) / 2 - p.ro[i]; p.ro[i] += a * Math.min(1, 2.5 * dt); if (p.ri[i] > 0) p.ri[i] = Math.max(HOLE, Math.min(p.ri[i], p.ro[i] - C.tmin * 0.9)); }
    if (p.wob && touched) p.wob = p.wob * Math.exp(-dt * 1.2 * touched);
    if (uneven(p) > 2.2) resample(p);
    return touched;
  }
  function pull(p, i, d, C) {
    const ro = p.ro[i], ri = p.ri[i];
    if (ri > 0) { const t = ro - ri, m = (ro + ri) / 2, nt = Math.max(C.tmin, t * (1 - PULL * d)); p.ro[i] = m + nt / 2; p.ri[i] = Math.max(HOLE, m - nt / 2); }
    else p.ro[i] = Math.max(6, ro * (1 - PULL * 0.5 * d));
  }
  function press(p, i, d) {
    const ro = p.ro[i], ri = p.ri[i];
    if (ri > 0) { const t = ro - ri, m = (ro + ri) / 2, nt = Math.min(m * 1.2, t * (1 + PRESS * d)); p.ri[i] = Math.max(HOLE, m - nt / 2); p.ro[i] = p.ri[i] + nt; }
    else p.ro[i] = Math.min(140, ro * (1 + PRESS * 0.5 * d));
  }
  // a pot made at once (the solver, the tests): outer radius r(y) up to H, wall t, floor f
  function build(r, H, t, f, clay) {
    const p = { c: clay, ro: [], ri: [], v: [], rd: new Array(N).fill(0), wob: 0 }, dh = H / N;
    for (let i = 0; i < N; i++) { const yc = (i + 0.5) * dh, ro = Math.max(3, r(yc)); p.ro.push(ro); p.ri.push(yc > f ? cl(ro - t, HOLE, ro - 1) : 0); p.v.push(Math.PI * (ro * ro - p.ri[i] * p.ri[i]) * dh); }
    return p;
  }

  // The shape to draw and to judge, at the N + 1 boundaries from the foot up: { y, ro, ri, sw (sideways), fl, H, open }
  function shapeOf(p) {
    const y = tops(p), ro = [], ri = [], sw = [], kf = floorAt(p);
    for (let j = 0; j <= N; j++) {
      ro.push(j === 0 ? p.ro[0] : j === N ? p.ro[N - 1] : (p.ro[j - 1] + p.ro[j]) / 2);
      ri.push(j < kf ? 0 : j === kf ? (j < N ? p.ri[j] : 0) : j === N ? p.ri[N - 1] : (p.ri[j - 1] + p.ri[j]) / 2);
      sw.push(0);
    }
    return { y, ro, ri, sw, fl: y[kf], H: y[N], open: kf < N };
  }
  // How it would give way: for each slice the clay above that hangs out beyond it, over the wall's strength (a bend), and the
  // weight above over the wall times how slender it is. → { s: the worst (1: it falls on the wheel), at, ang[], ax[], lean }
  function strain(p) {
    const y = tops(p), kf = floorAt(p), C = CLAYS[p.c] || CLAYS.buff, ang = new Array(N).fill(0), ax = new Array(N).fill(0);
    let worst = 0, at = -1, lean = 0, leanAt = -1;
    if (kf >= N) return { s: 0, at, ang, ax, lean, leanAt };
    for (let i = kf; i < N; i++) {
      const m = (p.ro[i] + p.ri[i]) / 2, t = Math.max(0.5, p.ro[i] - p.ri[i]), L = y[N] - y[i + 1];
      let M = 0, W = 0;
      for (let j = i + 1; j < N; j++) { M += p.v[j] * ((p.ro[j] + p.ri[j]) / 2 - m); W += p.v[j]; }
      ang[i] = M / (2 * Math.PI * m * t * t) / 1000 * C.soft;
      ax[i] = W / (2 * Math.PI * m * t) / 1000 * C.soft;
      const s = Math.max(ang[i] / 0.75, ax[i] * 1000 * L / t / 14000);
      if (s > worst) { worst = s; at = i; }
      const l = W * L / (m * m * m * t * t) * 6 * C.soft;
      if (l > lean) { lean = l; leanAt = i; }
    }
    return { s: worst, at, ang, ax, lean, leanAt };
  }
  // The fire: walls bend out where clay hangs beyond them and settle under their weight (soft clay more), a slender pot
  // leans, and then all of it shrinks.
  const BEND = 0.16, SETTLE = 0.5, LEAN = 0.0003;
  function fire(p, flop) {
    const C = CLAYS[p.c] || CLAYS.buff, st = strain(p), sh = shapeOf(p), kf = floorAt(p), k = flop ? 1 : 1 - C.s, bend = flop ? BEND * 9 : BEND;
    const y = sh.y, m = [], t = [];
    for (let j = 0; j <= N; j++) { m.push((sh.ro[j] + sh.ri[j]) / 2); t.push(sh.ro[j] - sh.ri[j]); }
    const out = { y: [], ro: [], ri: [], sw: [], fl: sh.fl * k, H: 0, open: sh.open };
    const phi = flop ? 0 : Math.min(0.25, LEAN * Math.max(0, st.lean - 100)), yl = st.leanAt >= 0 ? y[st.leanAt + 1] : 0;
    let th = 0, X = m[Math.min(kf, N)], Y = y[Math.min(kf, N)];
    for (let j = 0; j <= N; j++) {
      if (j <= kf || !sh.open) { out.y.push(y[j] * k); out.ro.push(sh.ro[j] * k); out.ri.push(sh.ri[j] * k); out.sw.push(0); continue; }
      const i = j - 1, a = st.ang[i] + (flop ? 0.12 : 0);
      th = cl(th + bend * (a > 0 ? Math.max(0, a - 0.04) : 0.12 * Math.min(0, a + 0.04)), -0.5, flop ? 2.4 : 1.4);
      const dm = m[j] - m[j - 1], dy = (y[j] - y[j - 1]) * (1 - Math.min(0.4, st.ax[i] * (flop ? 3 : SETTLE))), c = Math.cos(th), s = Math.sin(th);
      X += dm * c + dy * s; Y += dy * c - dm * s;
      out.y.push(Math.max(0, Y) * k); out.ro.push(Math.max(1, X + t[j] / 2) * k); out.ri.push(Math.max(0, X - t[j] / 2) * k); out.sw.push(Y > yl ? phi * (Y - yl) * k : 0);
    }
    out.H = Math.max.apply(null, out.y);
    return out;
  }
  // what it holds (ml): the hollow from the floor up to where the rim is lowest
  function capacity(sh) {
    let j0 = 0; while (j0 < N && !(sh.ri[j0] > 0)) j0++;
    let top = 1e9; for (let j = j0; j <= N; j++) if (j === N || sh.y[j + 1] < sh.y[j]) { top = Math.min(top, sh.y[j]); if (sh.y[j + 1] < sh.y[j]) break; }
    let v = 0;
    for (let j = j0; j < N; j++) { const a = sh.y[j], b = Math.min(sh.y[j + 1], top); if (b <= a) continue; const r = (sh.ri[j] + sh.ri[j + 1]) / 2; v += Math.PI * r * r * (b - a); }
    return v / 1000;
  }

  // ---- the drawing to match: [[u, r], …] from the foot (u = 0) to the rim (u = 1), and a height, all in mm, as fired
  function profile(o) {
    const P = o.p, H = o.h;
    const at = u => {
      let i = 0; while (i < P.length - 2 && P[i + 1][0] < u) i++;
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], s = cl((u - b[0]) / (c[0] - b[0] || 1), 0, 1);
      const m1 = (c[1] - a[1]) / 2, m2 = (d[1] - b[1]) / 2, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * b[1] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * c[1] + (s3 - s2) * m2;
    };
    return { H, r: y => (y < 0 || y > H ? 0 : Math.max(1, at(y / H))) };
  }
  // the widest the shape reaches at a height (a bent rim can pass a height twice), and its sway there
  function outerAt(sh, yy) {
    let r = 0, s = 0;
    for (let j = 0; j < N; j++) { const a = sh.y[j], b = sh.y[j + 1]; if ((yy >= a && yy <= b) || (yy >= b && yy <= a)) { const q = b !== a ? (yy - a) / (b - a) : 0, x = sh.ro[j] + (sh.ro[j + 1] - sh.ro[j]) * q; if (x > r) { r = x; s = sh.sw[j] + (sh.sw[j + 1] - sh.sw[j]) * q; } } }
    return [r, s];
  }
  // how well the two outlines lie on each other: their overlap over both together, 0 … 100
  function match(sh, T) {
    const top = Math.max(T.H, sh.H) + 1, dy = 0.5;
    let I = 0, U = 0;
    for (let yy = dy / 2; yy < top; yy += dy) {
      const rt = T.r(yy), q = outerAt(sh, yy), a1 = q[1] - q[0], a2 = q[1] + q[0];
      const both = Math.max(0, Math.min(rt, a2) - Math.max(-rt, a1));
      I += both; U += 2 * rt + (a2 - a1) - both;
    }
    return U > 0 ? 100 * I / U : 0;
  }

  // ---- the orders: name, clay, height and outline (fired, mm), the wall a good potter leaves (t), and what is special:
  // g: a glaze wished for · x: 'twin' (copy the pot beside it), 'fade' (the drawing goes after a moment), 'lid' (the lid has to fit),
  // 'water' (it has to hold just that much), 'wob' (the wheel wobbles until a finger steadies it)
  const LEVELS = [
    { id: 'cup', n: 'Cup', c: 'red', h: 62, p: [[0, 33], [1, 34]], t: 9 },
    { id: 'tumbler', n: 'Tumbler', c: 'red', h: 92, p: [[0, 28], [0.5, 29], [1, 31]], t: 7 },
    { id: 'planter', n: 'Planter', c: 'red', h: 66, p: [[0, 31], [1, 46]], t: 8 },
    { id: 'bowl', n: 'Bowl', c: 'red', h: 50, p: [[0, 27], [0.5, 47], [1, 56]], t: 8 },
    { id: 'vase', n: 'Vase', c: 'red', h: 88, p: [[0, 36], [0.55, 35], [1, 21]], t: 7 },
    { id: 'mug', n: 'Mug', c: 'buff', h: 80, p: [[0, 35], [1, 36]], t: 7 },
    { id: 'jar', n: 'Blue jar', c: 'buff', h: 88, p: [[0, 30], [0.45, 45], [0.85, 32], [1, 31]], t: 7, g: 'blue' },
    { id: 'bottle', n: 'Bottle', c: 'buff', h: 118, p: [[0, 32], [0.33, 45], [0.58, 31], [0.74, 14], [1, 13]], t: 6 },
    { id: 'teabowl', n: 'Tea bowl', c: 'white', h: 58, p: [[0, 27], [0.5, 39], [1, 43]], t: 5, g: 'celadon' },
    { id: 'widebowl', n: 'Wide bowl', c: 'buff', h: 48, p: [[0, 30], [0.5, 56], [1, 68]], t: 8 },
    { id: 'tallvase', n: 'Tall vase', c: 'black', h: 135, p: [[0, 31], [0.5, 29], [1, 33]], t: 11 },
    { id: 'hourglass', n: 'Hourglass', c: 'buff', h: 98, p: [[0, 39], [0.5, 22], [1, 39]], t: 7 },
    { id: 'twinjar', n: 'Twin jar', c: 'buff', h: 84, p: [[0, 28], [0.4, 39], [0.8, 30], [1, 31]], t: 7, x: 'twin', g: 'honey' },
    { id: 'memory', n: 'Memory', c: 'red', h: 76, p: [[0, 37], [0.6, 36], [1, 25]], t: 7, x: 'fade' },
    { id: 'lidjar', n: 'Lidded jar', c: 'buff', h: 78, p: [[0, 33], [0.5, 41], [1, 30]], t: 7, x: 'lid', g: 'black' },
    { id: 'pitcher', n: 'Pitcher', c: 'buff', h: 92, p: [[0, 35], [0.5, 37], [1, 34]], t: 6, x: 'water' },
    { id: 'wobble', n: 'Wobble', c: 'buff', h: 86, p: [[0, 32], [1, 33]], t: 7, x: 'wob' },
    { id: 'porcbottle', n: 'Porcelain bottle', c: 'white', h: 128, p: [[0, 29], [0.3, 39], [0.55, 29], [0.7, 11], [1, 12]], t: 5.5 },
    { id: 'giant', n: 'Giant', c: 'buff', h: 200, p: [[0, 78], [0.6, 90], [1, 94]], t: 18 },
    { id: 'thimble', n: 'Thimble', c: 'white', h: 22, p: [[0, 9], [1, 9]], t: 2.5 },
    { id: 'blackbowl', n: 'Black bowl', c: 'black', h: 50, p: [[0, 30], [0.5, 50], [1, 60]], t: 9 },
    { id: 'onion', n: 'Onion', c: 'white', h: 110, p: [[0, 26], [0.3, 45], [0.6, 30], [0.8, 12], [1, 18]], t: 5, g: 'red' },
    { id: 'gourd', n: 'Gourd', c: 'buff', h: 128, p: [[0, 30], [0.25, 43], [0.5, 26], [0.72, 32], [0.9, 14], [1, 14]], t: 6 },
    { id: 'twinglass', n: 'Twin hourglass', c: 'white', h: 92, p: [[0, 34], [0.5, 19], [1, 36]], t: 6, x: 'twin', g: 'blue' },
    { id: 'blacklid', n: 'Black lidded jar', c: 'black', h: 84, p: [[0, 30], [0.5, 42], [1, 27]], t: 7, x: 'lid' },
    { id: 'waterbowl', n: 'Water bowl', c: 'white', h: 56, p: [[0, 26], [0.5, 40], [1, 46]], t: 5, x: 'water' },
    { id: 'fadebottle', n: 'Faded bottle', c: 'buff', h: 112, p: [[0, 31], [0.35, 44], [0.6, 29], [0.75, 13], [1, 15]], t: 6, x: 'fade' },
    { id: 'wobblebowl', n: 'Wobbly bowl', c: 'red', h: 52, p: [[0, 28], [0.5, 46], [1, 55]], t: 8, x: 'wob' },
    { id: 'blackbottle', n: 'Black bottle', c: 'black', h: 120, p: [[0, 33], [0.35, 44], [0.6, 30], [0.75, 13], [1, 13]], t: 6 },
    { id: 'trumpet', n: 'Trumpet', c: 'buff', h: 100, p: [[0, 36], [0.45, 23], [1, 40]], t: 8 },
    { id: 'moonjar', n: 'Moon jar', c: 'white', h: 160, p: [[0, 40], [0.5, 80], [0.88, 42], [1, 40]], t: 9, g: 'white' },
    { id: 'deepdish', n: 'Deep dish', c: 'white', h: 40, p: [[0, 40], [0.5, 70], [1, 86]], t: 8 },
    { id: 'twinbottle', n: 'Twin bottle', c: 'black', h: 116, p: [[0, 31], [0.35, 42], [0.62, 28], [0.76, 12], [1, 14]], t: 6, x: 'twin' },
    { id: 'blackwater', n: 'Black pitcher', c: 'black', h: 100, p: [[0, 34], [0.4, 42], [1, 32]], t: 7, x: 'water' },
    { id: 'fadegourd', n: 'Faded gourd', c: 'white', h: 120, p: [[0, 28], [0.25, 40], [0.5, 24], [0.72, 30], [0.9, 13], [1, 13]], t: 5, x: 'fade' },
    { id: 'blackmoon', n: 'Black moon', c: 'black', h: 150, p: [[0, 42], [0.5, 76], [0.88, 40], [1, 38]], t: 9 }
  ];
  const LEVEL_IDS = LEVELS.map(o => o.id);

  // The pot a good potter throws for an order: the drawing made bigger and steadier, until the fire brings it to the drawing.
  function ideal(o, t) {
    const C = CLAYS[o.c], k = 1 - C.s, T = profile(o), M = 40, adj = new Array(M + 1).fill(0), f = FLOOR + 2;
    t = t || o.t;
    let H = T.H / k;
    const rAt = u => { const x = cl(u, 0, 1) * M, i = Math.min(M - 1, Math.floor(x)), s = x - i; return T.r(cl(u, 0, 1) * T.H) / k + adj[i] + (adj[i + 1] - adj[i]) * s; };
    let best = null, bm = -1;
    for (let it = 0; it < 24; it++) {
      const p = build(y => rAt(y / H), H, t, f, o.c), s = fire(p), m = match(s, T);
      if (m > bm) { bm = m; best = p; }
      if (m > 99.5) break;
      for (let i = 0; i <= M; i++) { const yy = i / M * T.H * 0.999; const r = outerAt(s, Math.min(yy, s.H))[0]; adj[i] += (T.r(yy) - r) / k * 0.5; }
      H += (T.H - s.H) / k * 0.5;
    }
    const p = best;
    return p;
  }
  // everything about an order that follows from its drawing: the clay it gets, what the good pot holds, the lid
  function prep(o) {
    if (o.V) return o;
    const p = ideal(o), s = fire(p);
    o.V = volume(p); o.T = profile(o); o.cap = capacity(s); o.lidR = s.ro[N]; o.best = match(s, o.T); o.wet = shapeOf(p); o.fs = s;
    return o;
  }
  const STARS = [[68, 80, 90], [75, 86, 94], [80, 90, 96]];
  // the result of a fired pot: the outline's match, and with a lid, water or a wished glaze, that too → 0 … 100
  function judge(o, s, glaze) {
    prep(o);
    const m = match(s, o.T); let pct = m, cap = null, fit = null;
    if (o.x === 'water') { cap = capacity(s); pct = 0.5 * m + 0.5 * cl(100 - Math.abs(cap - o.cap) / o.cap * 250, 0, 100); }
    if (o.x === 'lid') { fit = s.ro[N] - o.lidR; pct = 0.6 * m + 0.4 * cl(100 - Math.abs(fit) * 12, 0, 100); }
    const glz = !o.g || glaze === o.g;
    if (!glz) pct -= 8;
    if (!s.open) pct = Math.min(pct, 20);
    return { m, pct: cl(Math.round(pct), 0, 100), cap, fit, glz };
  }
  const starsOf = (pct, diff) => STARS[cl(diff | 0, 0, 2)].filter(x => pct >= x).length;

  // ---- an order of the day, and the quick ones of market day
  const FAMILIES = [
    r => ({ n: 'Cup', h: 60 + r() * 30, p: [[0, 30 + r() * 6], [1, 30 + r() * 8]] }),
    r => ({ n: 'Bowl', h: 42 + r() * 14, p: [[0, 26 + r() * 4], [0.5, 42 + r() * 8], [1, 50 + r() * 10]] }),
    r => ({ n: 'Vase', h: 90 + r() * 30, p: [[0, 34 + r() * 6], [0.5, 34 + r() * 6], [1, 18 + r() * 8]] }),
    r => ({ n: 'Jar', h: 80 + r() * 20, p: [[0, 28 + r() * 4], [0.45, 40 + r() * 8], [0.85, 30], [1, 30 + r() * 3]] }),
    r => ({ n: 'Bottle', h: 105 + r() * 20, p: [[0, 30 + r() * 4], [0.35, 42 + r() * 5], [0.6, 29], [0.75, 13], [1, 13 + r() * 3]] }),
    r => ({ n: 'Hourglass', h: 90 + r() * 15, p: [[0, 36 + r() * 6], [0.5, 20 + r() * 4], [1, 36 + r() * 6]] }),
    r => ({ n: 'Planter', h: 60 + r() * 20, p: [[0, 30 + r() * 4], [1, 42 + r() * 8]] })
  ];
  function daily(day) {
    const r = K.rng('kiln' + day), o = FAMILIES[1 + r.int(FAMILIES.length - 1)](r), c = r.pick(['buff', 'white', 'black', 'red']);
    return Object.assign(o, { id: 'day', c, t: c === 'white' ? 5 : 7, g: r() < 0.5 ? r.pick(GLAZE_KEYS.slice(2)) : undefined, x: r() < 0.4 ? r.pick(['fade', 'lid', 'water', 'wob']) : undefined });
  }
  function quick(r) { const o = FAMILIES[r.int(4)](r); return Object.assign(o, { id: 'q', c: 'buff', t: 7 }); }

  // ---- kept: stars and best match of the orders there are, the dailies, the shelf of fired pots, the best market day
  const pk = v => Math.round(v * 10).toString(36);
  function pack(s) { const a = []; for (let j = 0; j <= N; j++) a.push(pk(s.y[j]), pk(s.ro[j]), pk(s.ri[j]), pk(s.sw[j] + 50)); return a.join(',') + ';' + pk(s.fl) + ';' + (s.open ? 1 : 0); }
  function unpack(str) {
    if (typeof str !== 'string' || str.length > 2400) return null;
    const [a, fl, op] = str.split(';'), v = (a || '').split(',').map(x => parseInt(x, 36) / 10);
    if (v.length !== (N + 1) * 4 || v.some(x => !isFinite(x))) return null;
    const s = { y: [], ro: [], ri: [], sw: [], fl: parseInt(fl, 36) / 10 || 0, open: op === '1', H: 0 };
    for (let j = 0; j <= N; j++) { s.y.push(v[j * 4]); s.ro.push(v[j * 4 + 1]); s.ri.push(v[j * 4 + 2]); s.sw.push(v[j * 4 + 3] - 50); }
    s.H = Math.max.apply(null, s.y);
    return s.H > 0 ? s : null;
  }
  function clean(raw) {
    raw = isO(raw) ? raw : {};
    const o = { v: 2, done: {}, best: {}, d: {}, shelf: [], mk: 0 };
    if (isO(raw.done)) Object.keys(raw.done).forEach(k => { if (LEVEL_IDS.includes(k)) o.done[k] = cl(Math.round(num(raw.done[k], 0)), 0, 3); });
    if (isO(raw.best)) Object.keys(raw.best).forEach(k => { if (LEVEL_IDS.includes(k)) o.best[k] = cl(Math.round(num(raw.best[k], 0)), 0, 100); });
    if (isO(raw.d)) Object.keys(raw.d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) o.d[k] = cl(Math.round(num(raw.d[k], 0)), 0, 3); });
    if (Array.isArray(raw.shelf)) raw.shelf.forEach(q => {
      if (!isO(q) || !unpack(q.s)) return;
      o.shelf.push({ id: typeof q.id === 'string' ? q.id.slice(0, 16) : K.uid(), s: q.s, c: CLAYS[q.c] ? q.c : 'buff', g: GLAZES[q.g] ? q.g : 'none', n: typeof q.n === 'string' ? q.n.slice(0, 30) : '', m: cl(Math.round(num(q.m, 0)), 0, 100), t: Math.max(0, Math.floor(num(q.t, 0))) });
    });
    o.shelf = o.shelf.slice(-40);
    o.mk = cl(Math.round(num(raw.mk, 0)), 0, 99999);
    return o;
  }
  function merge(a, b) {
    const o = clean(a), x = clean(b);
    ['done', 'best', 'd'].forEach(f => Object.keys(x[f]).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, x[f][k]); }));
    const by = {}; o.shelf.concat(x.shelf).forEach(q => { by[q.id] = q; });
    o.shelf = Object.values(by).sort((p, q) => p.t - q.t || (p.id < q.id ? -1 : 1)).slice(-40);
    o.mk = Math.max(o.mk, x.mk);
    return o;
  }
  // which levels are open: the first, and each after one with a star
  const openUpTo = st => { let n = 0; while (n < LEVELS.length - 1 && (st.done[LEVELS[n].id] || 0) >= 1) n++; return n; };

  const Rules = { N, CLAYS, GLAZES, LEVELS, STARS, HAND, lump, lumpR, tops, volume, floorAt, resample, sideOf, reach, work, build, shapeOf, strain, fire, capacity,
    profile, outerAt, match, ideal, prep, judge, starsOf, daily, quick, pack, unpack, clean, merge, openUpTo, copyPot };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__kilnRules = Rules;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('kiln.css');
  const ID = 'kiln';
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (a, f, al) => (al == null ? 'rgb(' : 'rgba(') + a.map(v => cl(Math.round(v * (f == null ? 1 : f)), 0, 255)).join(',') + (al == null ? ')' : ',' + al + ')');
  const WHITE = [255, 255, 255], EMBER = [255, 128, 48];
  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const lerpShape = (a, b, t) => ({ y: a.y.map((v, j) => v + (b.y[j] - v) * t), ro: a.ro.map((v, j) => v + (b.ro[j] - v) * t), ri: a.ri.map((v, j) => v + (b.ri[j] - v) * t), sw: a.sw.map((v, j) => v + (b.sw[j] - v) * t), fl: a.fl + (b.fl - a.fl) * t, H: a.H + (b.H - a.H) * t, open: b.open });

  // ---- a pot: bands between the boundaries, each lit from the left; the front halves of their circles, seen a little from above.
  // o: { x, y (the foot on screen), k (px a mm), e, ph (the turn), clay, glaze, dip (0 … 1 how far down the glaze reaches), fired (0 … 1),
  //      glow (0 … 1), rd (finger ridges a slice), wet (0 … 1), seed, alpha }
  function drawPot(g, s, o) {
    const C = CLAYS[o.clay] || CLAYS.buff, k = o.k, e = o.e == null ? 0.2 : o.e, fd = o.fired || 0, Gz = GLAZES[o.glaze || 'none'];
    const body = mixA(hex(C.wet), hex(C.fired), fd);
    let gz = null;
    if (Gz && o.glaze !== 'none' && (o.dip || 0) > 0) {
      const c1 = Gz.clear ? mixA(hex(C.fired), [58, 40, 30], 0.14) : hex(Gz.col), c2 = Gz.clear ? mixA(hex(C.fired), [40, 26, 16], 0.32) : hex(Gz.col2), cb = Gz.clear ? mixA(hex(C.fired), WHITE, 0.15) : hex(Gz.brk);
      const raw = Gz.clear ? [226, 222, 214] : mixA(c1, [233, 228, 220], 0.55);
      gz = { c1: mixA(raw, c1, fd), c2: mixA(raw, c2, fd), cb: mixA(raw, cb, fd), gloss: 0.05 + (Gz.gloss - 0.05) * fd, run: (Gz.run || 0) * fd };
    }
    const glow = o.glow || 0, Y = j => o.y - s.y[j] * k, X = j => o.x + (s.sw[j] || 0) * k, H = s.H || 1;
    const gloss = gz ? gz.gloss : 0.06 + 0.5 * (o.wet == null ? 0.6 : o.wet) * (1 - fd);
    const glazedFrom = H * (1 - (o.dip || 0));
    g.save(); if (o.alpha != null) g.globalAlpha = o.alpha;
    for (let j = 0; j < N; j++) {
      const a = s.ro[j] * k, b = s.ro[j + 1] * k, y0 = Y(j) + 0.8, y1 = Y(j + 1), x0 = X(j), x1 = X(j + 1);
      const dh = s.y[j + 1] - s.y[j], sl = Math.abs(dh) > 0.01 ? (s.ro[j + 1] - s.ro[j]) / dh : 0, lit = cl(1 - 0.25 * sl, 0.62, 1.22), u = (j + 0.5) / N;
      let c = body;
      if (gz && s.y[j + 1] >= glazedFrom && s.y[j] >= 3) {
        const cv = j > 0 && j < N - 1 ? (s.ro[j + 1] - 2 * s.ro[j] + s.ro[j - 1]) / Math.max(0.5, Math.abs(dh)) : 0;
        c = mixA(gz.c1, gz.c2, cl(0.3 + cv * 2 + gz.run * (1 - u) / 12 - u * 0.2, 0, 1));
        if (j >= N - 2) c = mixA(c, gz.cb, 0.65);
      }
      if (glow) c = mixA(c, EMBER, glow * 0.75);
      const rid = o.rd ? (o.rd[Math.min(N - 1, j)] || 0) * 0.1 * Math.sin(s.y[j] / 3.4 * 6.283) : 0;
      const f = lit * (1 + rid) * (1 + glow * 0.35), R = Math.max(a, b) + 0.5, gx = Math.min(x0, x1), hi = mixA(c, WHITE, cl(gloss * 0.6, 0, 0.65));
      const gr = g.createLinearGradient(gx - R, 0, gx + R, 0);
      gr.addColorStop(0, rgb(c, 0.42 * f)); gr.addColorStop(0.14, rgb(c, 0.74 * f)); gr.addColorStop(0.3, rgb(c, 1.02 * f));
      gr.addColorStop(0.37, rgb(hi, f)); gr.addColorStop(0.46, rgb(c, 0.98 * f)); gr.addColorStop(0.74, rgb(c, 0.68 * f)); gr.addColorStop(1, rgb(c, 0.36 * f));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x0 - a, y0); g.ellipse(x0, y0, Math.max(0.1, a), Math.max(0.1, a * e), 0, Math.PI, 0, true); g.lineTo(x1 + b, y1); g.ellipse(x1, y1, Math.max(0.1, b), Math.max(0.1, b * e), 0, 0, Math.PI, false); g.closePath(); g.fill();
    }
    // specks and drips that turn with the wheel
    const rr = K.rng('pot' + (o.seed || 0)), ph = o.ph || 0, spk = C.speck;
    if (spk > 0) for (let i = 0; i < 40; i++) {
      const u = rr(), th = rr() * 6.283 + ph, cs = Math.cos(th), j = Math.min(N - 1, Math.floor(u * N)), sz = 0.6 + rr() * 1.2;
      if (cs < 0.15 || (gz && s.y[j] >= glazedFrom && fd > 0.5 && !GLAZES[o.glaze].clear)) continue;
      g.fillStyle = 'rgba(30,20,12,' + (0.5 * cs * spk * 2) + ')'; g.beginPath(); g.arc(X(j) + s.ro[j] * k * Math.sin(th) * 0.97, Y(j) + s.ro[j] * k * e * cs * 0.97, sz * Math.max(0.7, k * 0.45), 0, 6.3); g.fill();
    }
    if (gz && gz.run > 0.4) {
      for (let i = 0; i < 9 + gz.run * 2; i++) {
        const th = rr() * 6.283 + ph, cs = Math.cos(th); if (cs < 0.2) { rr(); rr(); continue; }
        const top = N - 2 - Math.floor(rr() * 5), len = gz.run * (0.7 + rr() * 0.9) * k * 1.6, r = s.ro[top] * k, x = X(top) + r * Math.sin(th), y = Y(top) + r * e * cs, w = Math.max(1.4, k * 1.3) * cs;
        g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * 0.8 * cs; g.fillStyle = rgb(mixA(gz.c2, [0, 0, 0], 0.15));
        g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.8, y + len * 0.7, x, y + len); g.quadraticCurveTo(x + w * 0.8, y + len * 0.7, x + w, y); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - w * 0.25, y + len * 0.8, Math.max(0.8, w * 0.3), 0, 6.3); g.fill();
      }
      g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    }
    // the top: a lip round the hollow, or the crown of the lump
    const a = Math.max(0.6, s.ro[N] * k), yT = Y(N), xT = X(N);
    let inC = gz && fd > 0.5 && !GLAZES[o.glaze].clear ? gz.c2 : body;
    if (glow) inC = mixA(inC, EMBER, glow * 0.75);
    if (s.open) {
      const ai = Math.max(0.6, s.ri[N] * k), lip = mixA(gz ? gz.cb : body, WHITE, 0.12);
      g.fillStyle = rgb(glow ? mixA(lip, EMBER, glow * 0.7) : lip, 1.02 + glow * 0.3); g.beginPath(); g.ellipse(xT, yT, a, a * e, 0, 0, 6.3); g.fill();
      g.save(); g.beginPath(); g.ellipse(xT, yT, ai, ai * e, 0, 0, 6.3); g.clip();
      const gi = g.createLinearGradient(0, yT - ai * e, 0, yT + ai * e); gi.addColorStop(0, rgb(inC, 0.95)); gi.addColorStop(0.55, rgb(inC, 0.5)); gi.addColorStop(1, rgb(inC, 0.28));
      g.fillStyle = gi; g.fillRect(xT - ai - 2, yT - ai * e - 2, ai * 2 + 4, ai * e * 2 + 4);
      let jf = 0; while (jf < N && !(s.ri[jf] > 0)) jf++;
      const rf = (s.ri[Math.min(N, jf)] || 0) * k, yf = o.y - s.fl * k;
      if (rf > 1) { const gf = g.createRadialGradient(xT - rf * 0.3, yf - rf * e * 0.4, rf * 0.1, xT, yf, rf * 1.1); gf.addColorStop(0, rgb(inC, 0.92)); gf.addColorStop(1, rgb(inC, 0.5)); g.fillStyle = gf; g.beginPath(); g.ellipse(xT, yf, rf, rf * e, 0, 0, 6.3); g.fill(); }
      g.restore();
      g.strokeStyle = rgb(lip, 0.55); g.lineWidth = 1; g.beginPath(); g.ellipse(xT, yT, ai, ai * e, 0, 0, 6.3); g.stroke();
    } else {
      const gt = g.createRadialGradient(xT - a * 0.35, yT - a * e * 0.5, a * 0.05, xT, yT, a);
      gt.addColorStop(0, rgb(mixA(body, WHITE, gloss * 0.4), 1.12)); gt.addColorStop(1, rgb(body, 0.85));
      g.fillStyle = gt; g.beginPath(); g.ellipse(xT, yT, a, a * e, 0, 0, 6.3); g.fill();
    }
    g.restore();
  }
  // the outline of a drawing or a shape, both sides, as a path
  function outlinePath(g, pts, cx, y0, k) {
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(cx + q[0] * k + q[2] * k, y0 - q[1] * k) : g.moveTo(cx + q[0] * k + q[2] * k, y0 - q[1] * k)));
    for (let i = pts.length - 1; i >= 0; i--) g.lineTo(cx - pts[i][0] * k + pts[i][2] * k, y0 - pts[i][1] * k);
  }
  const targetPts = T => { const a = []; for (let i = 0; i <= 48; i++) { const y = i / 48 * T.H; a.push([T.r(Math.min(y, T.H - 0.01)), y, 0]); } return a; };
  const shapePts = s => s.y.map((y, j) => [s.ro[j], y, s.sw[j] || 0]);

  // a face, flat shapes; mood 2 delighted, 1 glad, 0 polite, -1 sorry
  function face(g, L, mood, x, y, s) {
    const u = s / 100, P = (a, b) => [x + a * u, y + b * u];
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = L.shirt; g.beginPath(); g.moveTo(...P(-46, 100)); g.quadraticCurveTo(...P(-44, 64), ...P(-14, 60)); g.lineTo(...P(14, 60)); g.quadraticCurveTo(...P(44, 64), ...P(46, 100)); g.closePath(); g.fill();
    g.fillStyle = L.skin; g.fillRect(x - 8 * u, y + 44 * u, 16 * u, 18 * u);
    g.fillStyle = L.hair;
    if (L.hs === 'long') { g.beginPath(); g.ellipse(x, y + 18 * u, 33 * u, 40 * u, 0, 0, 6.3); g.fill(); }
    if (L.hs === 'bun') { g.beginPath(); g.arc(x, y - 30 * u, 12 * u, 0, 6.3); g.fill(); }
    g.fillStyle = L.skin; g.beginPath(); g.ellipse(x - 27 * u, y + 6 * u, 6 * u, 8 * u, 0, 0, 6.3); g.ellipse(x + 27 * u, y + 6 * u, 6 * u, 8 * u, 0, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(x, y + 2 * u, 27 * u, 33 * u, 0, 0, 6.3); g.fill();
    g.fillStyle = L.hair; g.beginPath();
    if (L.hs === 'curly') { for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; g.moveTo(x + Math.cos(a) * 28 * u, y - 6 * u + Math.sin(a) * 30 * u); g.arc(x + Math.cos(a) * 28 * u, y - 6 * u + Math.sin(a) * 30 * u, 11 * u, 0, 6.3); } g.ellipse(x, y - 18 * u, 26 * u, 16 * u, 0, 0, 6.3); }
    else if (L.hs === 'bald') { g.ellipse(x - 24 * u, y - 4 * u, 5 * u, 10 * u, 0.2, 0, 6.3); g.ellipse(x + 24 * u, y - 4 * u, 5 * u, 10 * u, -0.2, 0, 6.3); }
    else { const lo = L.hs === 'long' || L.hs === 'bob' ? 14 : 0; g.moveTo(x - 29 * u, y + lo * u); g.quadraticCurveTo(x - 30 * u, y - 36 * u, x, y - 34 * u); g.quadraticCurveTo(x + 32 * u, y - 36 * u, x + 29 * u, y + lo * u); g.quadraticCurveTo(x + 20 * u, y - 18 * u, x + 4 * u, y - 20 * u); g.quadraticCurveTo(x - 18 * u, y - 18 * u, x - 29 * u, y + lo * u); }
    g.fill();
    const ink = '#2a1d16';
    if (mood >= 2) { g.strokeStyle = ink; g.lineWidth = 2.6 * u; g.beginPath(); g.arc(x - 10 * u, y + 3 * u, 4 * u, Math.PI * 1.1, Math.PI * 1.9); g.moveTo(x + 14 * u, y + 1 * u); g.arc(x + 10 * u, y + 3 * u, 4 * u, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else { g.fillStyle = ink; g.beginPath(); g.arc(x - 10 * u, y + 2 * u, 2.6 * u, 0, 6.3); g.arc(x + 10 * u, y + 2 * u, 2.6 * u, 0, 6.3); g.fill(); }
    g.strokeStyle = L.hair; g.lineWidth = 2.6 * u; const bt = mood < 0 ? 3 : mood >= 1 ? -2 : 0;
    g.beginPath(); g.moveTo(x - 16 * u, y - 7 * u + bt * u); g.lineTo(x - 5 * u, y - 8 * u - bt * u * 0.4); g.moveTo(x + 5 * u, y - 8 * u - bt * u * 0.4); g.lineTo(x + 16 * u, y - 7 * u + bt * u); g.stroke();
    if (mood >= 1) { g.fillStyle = 'rgba(225,110,100,.3)'; g.beginPath(); g.arc(x - 16 * u, y + 15 * u, 5 * u, 0, 6.3); g.arc(x + 16 * u, y + 15 * u, 5 * u, 0, 6.3); g.fill(); }
    g.strokeStyle = ink; g.lineWidth = 2.4 * u; g.beginPath(); const my = y + 23 * u;
    if (mood >= 2) { g.fillStyle = '#7a2b26'; g.moveTo(x - 11 * u, my - 3 * u); g.quadraticCurveTo(x, my + 12 * u, x + 11 * u, my - 3 * u); g.closePath(); g.fill(); g.stroke(); }
    else if (mood === 1) { g.moveTo(x - 9 * u, my - 2 * u); g.quadraticCurveTo(x, my + 7 * u, x + 9 * u, my - 2 * u); g.stroke(); }
    else if (mood < 0) { g.moveTo(x - 8 * u, my + 3 * u); g.quadraticCurveTo(x, my - 3 * u, x + 8 * u, my + 3 * u); g.stroke(); }
    else { g.moveTo(x - 7 * u, my + 1 * u); g.lineTo(x + 7 * u, my + 1 * u); g.stroke(); }
    if (L.glasses) { g.strokeStyle = '#2a2a2a'; g.lineWidth = 2 * u; g.beginPath(); g.arc(x - 10 * u, y + 2 * u, 8 * u, 0, 6.3); g.moveTo(x + 18 * u, y + 2 * u); g.arc(x + 10 * u, y + 2 * u, 8 * u, 0, 6.3); g.moveTo(x - 2 * u, y + 1 * u); g.lineTo(x + 2 * u, y + 1 * u); g.stroke(); }
    g.restore();
  }
  function lookOf(seed) {
    const r = K.rng('face' + seed);
    return { skin: r.pick(['#f1c9a5', '#d9a77f', '#b97f56', '#8d5a3b', '#5e3b28']), hair: r.pick(['#2a1d16', '#5a3a22', '#a8743a', '#d9c27a', '#9a9a9a', '#1a1a1a']), hs: r.pick(['short', 'long', 'bun', 'curly', 'bald', 'bob']), shirt: r.pick(['#4a6a8a', '#8a4a5a', '#5a7a4a', '#c08a3a', '#6a5a8a', '#3a6a6a']), glasses: r() < 0.3 };
  }

  // ---- the sound of the wheel: a motor that hums lower when the clay is wide, wet clay under the finger, the fire's roar
  function engine(F) {
    let ac = null, noise = null, hum = null, roar = null;
    const ctx = () => { if (!ac) ac = K.audio && K.audio(); return ac; };
    const buf = a => { if (noise) return noise; noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; } return noise; };
    function loop(f, q, type) { const a = ctx(); if (!a) return null; const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = buf(a); s.loop = true; fl.type = type || 'lowpass'; fl.frequency.value = f; fl.Q.value = q || 0.7; gn.gain.value = 0.0001; s.connect(fl); fl.connect(gn); gn.connect(a.destination); s.start(); return { s, fl, gn }; }
    function motor() { const a = ctx(); if (!a) return null; const o = a.createOscillator(), gn = a.createGain(), fl = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; fl.type = 'lowpass'; fl.frequency.value = 220; gn.gain.value = 0.0001; o.connect(fl); fl.connect(gn); gn.connect(a.destination); o.start(); return { o, gn, fl }; }
    const set = (n, v, tc) => { if (!n || !ac) return; try { n.gn.gain.setTargetAtTime(Math.max(0.0001, v), ac.currentTime, tc || 0.06); } catch (e) {} };
    return {
      wheel(spin, width, rub) {
        if (!F.soundOn || spin < 0.02) { if (hum) { set(hum.m, 0); set(hum.n, 0); } return; }
        if (!hum) { const m = motor(), n = loop(500, 1.2, 'bandpass'); if (!m) return; hum = { m, n }; }
        try { hum.m.o.frequency.setTargetAtTime(70 - Math.min(40, width * 0.4) + spin * 10, ac.currentTime, 0.12); hum.n.fl.frequency.setTargetAtTime(300 + 900 * rub, ac.currentTime, 0.05); } catch (e) {}
        set(hum.m, 0.018 * spin); set(hum.n, 0.06 * rub);
      },
      fire(v) { if (!F.soundOn || v <= 0) { if (roar) set(roar, 0); return; } if (!roar) roar = loop(320, 0.6); set(roar, 0.08 * v, 0.2); },
      hush() { if (hum) { set(hum.m, 0); set(hum.n, 0); } if (roar) set(roar, 0); },
      end() { [hum && hum.m, hum && hum.n, roar].forEach(n => { if (!n) return; try { (n.s || n.o).stop(); } catch (e) {} try { n.gn.disconnect(); } catch (e) {} }); hum = roar = null; }
    };
  }

  function openKiln() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🏺 Kiln', game: true, sound: true, size: [460, 720],
      html: `
        <div class="ck-stats kiln-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Order</span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b">Best</span><b class="ck-v" data-v="b"></b></div>
        </div>
        <div class="ck-stage kiln-stage">
          <canvas class="ck-hold" role="img" aria-label="The wheel"></canvas>
          <div class="kiln-glz" hidden></div>
        </div>
        <div class="ck-bar kiln-bar">
          <button class="ck-tool" data-act="again">${K.icon('restart')}<span>Again</span></button>
          <button class="ck-tool go" data-act="fire">${K.icon('flame')}<span>Fire</span></button>
          <button class="ck-tool go" data-act="next" hidden>${K.icon('next')}<span>Next</span></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        mode === 'daily' ? null : { label: D.state.d[today] ? 'Daily order: done' : 'Daily order', icon: 'calendar', run: () => start('daily') },
        mode === 'market' ? null : { label: 'Market day', icon: 'cart', run: () => start('market') },
        mode === 'free' ? null : { label: 'Free throwing', icon: 'hand', run: () => start('free') },
        { label: 'Shelf', icon: 'pot', run: () => shelf() },
        mode === 'lvl' ? null : { label: 'Back to the orders', icon: 'left', run: () => start('lvl', P.lvl) }
      ],
      help: `<p>Make the clay match the drawing, then tap <b>Fire</b>.</p>
        <p>Press down into the middle to open it. Drag up along a wall to raise it; push in from outside, out from inside.</p>
        <p>The fire <b>shrinks</b> every pot, and wide thin walls <b>droop</b>: throw it bigger and stiffer than the drawing.</p>
        <p>Thin walls fall on the wheel if you push them too far. A narrow neck keeps your hand out: shape the belly first.</p>`,
      layout: () => layout(), save: () => {}, back: () => false,
      pause: () => SND.hush(), close: () => { SND.end(); },
      keys(k) {
        if (k === 'Enter' || k === 'f') { if (phase === 'done') act('next'); else act('fire'); return true; }
        if (k === 'r') { act('again'); return true; }
        if (k === 'n' && phase === 'done') { act('next'); return true; }
        if (k === ' ' && phase === 'fire') { skip(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { diff: 1, lvl: 0 });
    P.lvl = cl(num(P.lvl, 0) | 0, 0, LEVELS.length - 1); P.diff = cl(num(P.diff, 1) | 0, 0, 2);
    const SND = engine(F), stage = F.q('.kiln-stage'), cv = F.q('canvas'), Cn = F.canvas(cv), bar = F.q('.kiln-bar'), glzBox = F.q('.kiln-glz');
    let mode = 'lvl', ord = null, pot = null, phase = 'throw', shapeNow = null, glaze = 'none', dip = 0, fired = null, anim = null, res = null;
    let spin = 0, ph = 0, idle = 0, touch = null, live = 0, liveT = 0, strainNow = 0, strainT = 0, opened = false, particles = [], shake = 0, ringPulse = 0, lastStars = 0;
    let pending = null, pulled = 0, coachKey = '', fadeT = 0, ghost = {}, sawBlock = 0, view = { k: 3, cx: 0, y0: 0, w: 0, h: 0 }, kWant = 3, market = null, flop = null, lidFall = 0, pour = 0, firstTouch = 0;
    let W = 0, H = 0;

    // ---- the glazes, a column of swatches at the right
    glzBox.innerHTML = GLAZE_KEYS.map(g => `<button class="kiln-sw" data-g="${g}" aria-label="${K.esc(GLAZES[g].name)}" title="${K.esc(GLAZES[g].name)}"><i style="--c:${swatchCol(g)}" class="kiln-sw-${g}"></i></button>`).join('');
    function swatchCol(g) { const G = GLAZES[g]; return g === 'none' ? 'transparent' : G.clear ? '#d9c9a8' : G.col; }
    F.on(glzBox, 'click', e => { const b = e.target.closest('[data-g]'); if (!b || phase !== 'throw') return; setGlaze(b.dataset.g); });
    function setGlaze(g) {
      if (g === glaze) g = 'none';
      glaze = g; dip = g === 'none' ? 0 : 0.001; F.play(g === 'none' ? 'tap' : 'pour'); markGlaze(); kick();
    }
    function markGlaze() { F.qa('.kiln-sw').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === glaze ? 'true' : 'false')); }
    const glazesOpen = () => mode !== 'lvl' || LEVEL_IDS.indexOf(ord.id) >= 5;

    // ---- the bar
    function act(a) {
      if (a === 'again') return again();
      if (a === 'fire') return fireNow();
      if (a === 'next') return next();
    }
    F.acts({ again: () => act('again'), fire: () => act('fire'), next: () => act('next') });
    function setBar() {
      const done = phase === 'done', firing = phase === 'fire';
      F.q('[data-act="fire"]').hidden = done; F.q('[data-act="next"]').hidden = !done;
      F.q('[data-act="fire"]').disabled = firing || phase === 'flop';
      F.q('[data-act="again"]').disabled = firing && mode === 'market';
      const nx = F.q('[data-act="next"] span'); nx.textContent = mode === 'free' ? 'Shelf' : mode === 'daily' ? 'Done' : 'Next';
      glzBox.hidden = !(glazesOpen() && phase === 'throw' && mode !== 'market');
    }
    function hud() {
      const ks = F.qa('.ck-k'), vs = F.qa('.ck-v');
      if (mode === 'market' && market) { ks[0].textContent = 'Time'; vs[0].textContent = K.clock(Math.max(0, market.left) * 1000); ks[1].textContent = 'Coins'; vs[1].textContent = String(market.coins); return; }
      if (mode === 'free') { ks[0].textContent = 'Free'; vs[0].textContent = CLAYS[ord.c].name; ks[1].textContent = 'Shelf'; vs[1].textContent = String(D.state.shelf.length); return; }
      ks[0].textContent = mode === 'daily' ? 'Daily' : 'Order';
      vs[0].textContent = mode === 'daily' ? ord.n : (LEVEL_IDS.indexOf(ord.id) + 1) + ' · ' + ord.n;
      ks[1].textContent = 'Best';
      const st = mode === 'daily' ? D.state.d[today] || 0 : D.state.done[ord.id] || 0, b = mode === 'daily' ? 0 : D.state.best[ord.id] || 0;
      vs[1].innerHTML = K.stars(st) + (b ? '<small>' + b + '%</small>' : '');
    }

    // ---- an order on the wheel
    function start(m, n) {
      F.unsheet();
      mode = m;
      if (m === 'lvl') { P.set('lvl', cl(n == null ? P.lvl : n, 0, LEVELS.length - 1)); ord = prep(LEVELS[P.lvl]); }
      else if (m === 'daily') ord = prep(daily(today));
      else if (m === 'free') ord = { id: 'free', n: 'Free', c: P.fclay && CLAYS[P.fclay] ? P.fclay : 'buff', V: 200000, free: true };
      else { market = { left: 90, coins: 0, served: 0, queue: 2, rng: K.rng('market' + Date.now()), started: false, next: 9 }; ord = prep(quick(market.rng)); }
      again(true);
      if (m === 'market') F.flash('Market day: 90 seconds', 1400, 0.3);
    }
    function again(fresh) {
      if (phase === 'fire' && mode === 'market') return;
      F.unsheet();
      pot = lump(ord.V, ord.c, lumpR(ord.V));
      if (ord.x === 'wob') pot.wob = 7;
      shapeNow = shapeOf(pot); phase = 'throw'; fired = null; anim = null; res = null; flop = null; opened = false; live = 0; lastStars = 0; strainNow = 0;
      glaze = 'none'; dip = 0; markGlaze(); fadeT = 0; firstTouch = 0; lidFall = 0; pour = 0; particles = [];
      if (fresh !== true && ghost[ord.id] == null) ghost[ord.id] = null;
      viewFor(); setBar(); hud(); coach(); spin = 0.6; kick();
      if (pending && fresh !== true) { F.coach(pending[0], pending[1], { at: 'top' }); coachKey = pending[1]; }
      pending = null;
    }
    function next() {
      if (mode === 'free') return shelf();
      if (mode === 'daily') return start('lvl', P.lvl);
      if (mode === 'market') return start('market');
      const i = LEVEL_IDS.indexOf(ord.id);
      if (i < LEVELS.length - 1 && (D.state.done[ord.id] || 0) >= 1) start('lvl', i + 1); else levels();
    }
    // how big it is drawn: the drawing, the clay and the room the good pot needs all fit, and stay put while one throws
    function viewFor() {
      if (!W || !H) return;
      const C = CLAYS[ord.c], s = 1 - C.s, r0 = lumpR(ord.V);
      let needR = r0 * 1.1, needH = r0 * 1.6;
      if (ord.T) { const w = ord.wet; needR = Math.max(needR, Math.max.apply(null, w.ro) * 1.12, Math.max.apply(null, targetPts(ord.T).map(q => q[0])) * 1.1); needH = Math.max(needH, w.H * 1.22, ord.T.H * 1.15); }
      else { needR = Math.max(needR, 75); needH = Math.max(needH, 150); }
      const twin = ord.x === 'twin', side = glazesOpen() && mode !== 'market' ? 46 : 10, top = W > H * 0.9 ? 20 : 70, foot = Math.max(54, H * 0.12);
      view.y0 = Math.max(60, H - foot);
      const kW = twin ? (W - side - 24) / (needR * 4.3) : (W / 2 - side - 8) / needR, kH = (view.y0 - top) / needH;
      kWant = view.k = Math.max(0.4, Math.min(kW, kH, 9));
      view.cx = twin ? W - side - 8 - needR * 1.1 * view.k : W / 2;
      view.tx = twin ? 12 + needR * 1.05 * view.k : 0;
      void s;
    }
    function layout() {
      const r = stage.getBoundingClientRect(); W = Math.max(10, Math.round(r.width)); H = Math.max(10, Math.round(r.height));
      Cn.size(W, H); if (ord) viewFor(); draw();
    }

    // ---- the finger
    const toMM = (x, y) => ({ x: Math.abs(x - view.cx) / view.k, y: (view.y0 - y) / view.k, sx: x, sy: y });
    K.drag(cv, {
      down(p) {
        SND.hush();
        if (phase === 'fire') { skip(); return false; }
        if (phase === 'flop') { again(); return false; }
        if (phase === 'done') return false;
        const m = toMM(p.x, p.y), sd = sideOf(pot, m.x, m.y);
        touch = { x: m.x, y: m.y, sx: p.x, sy: p.y, side: sd, fresh: floorAt(pot) >= N, dy: 0, last: m.y, hit: 0, blocked: 0 };
        if (!firstTouch) firstTouch = performance.now();
        if (mode === 'market' && !market.started) market.started = true;
        spin = Math.max(spin, 0.4); idle = 0; kick();
      },
      move(p) { if (!touch) return; const m = toMM(p.x, p.y); touch.dy += m.y - touch.last; touch.last = m.y; touch.x = m.x; touch.y = m.y; touch.sx = p.x; touch.sy = p.y; },
      up() { if (!touch) return; touch = null; if (pot && uneven(pot) > 1.3) resample(pot); kick(); }
    });

    // ---- the loop
    const L = F.loop(dt => { step(dt); draw(); });
    function kick() { L.start(); }
    function step(dt) {
      ph += spin * dt * 8;
      if (shake > 0) shake = Math.max(0, shake - dt * 3);
      if (ringPulse > 0) ringPulse = Math.max(0, ringPulse - dt * 2.5);
      if (mode === 'market' && market && market.started && phase !== 'over') {
        market.left -= dt; market.next -= dt; if (market.next <= 0) { market.queue = Math.min(7, market.queue + 1); market.next = 10; }
        if (market.left <= 0) { market.left = 0; endMarket(); }
        hudSoon(dt);
      }
      if (phase === 'throw') {
        if (touch) { spin = Math.min(1, spin + dt * 3); idle = 0; } else { idle += dt; if (idle > 2.5) spin = Math.max(0, spin - dt * 0.6); }
        if (dip > 0 && dip < 1) dip = Math.min(1, dip + dt * 3);
        let rub = 0, width = 30;
        if (touch) {
          const f = { x: touch.x, y: touch.y, dy: cl(touch.dy, -12, 12), side: touch.side, fresh: touch.fresh, ph };
          touch.dy = 0;
          const h = work(pot, f, dt);
          if (h < 0) { if (!touch.blocked) { touch.blocked = 1; shake = 0.4; F.play('bad'); if (sawBlock++ < 2) F.flash('Too narrow for your hand', 1300, 0.3); } }
          else {
            touch.hit = h; rub = h * spin;
            if (h > 0.2 && !K.still() && Math.random() < 0.5 * h) spray(touch.sx, touch.sy);
            if (touch.side === 'open' && !opened && floorAt(pot) < N) { opened = true; F.play('pop'); F.coach.done(); coachLater(); }
            else if (pulled < 2 && touch.side === 'out' && f.dy > 0.3 && h > 0.3 && (pulled += dt) > 0.5) { pulled = 2; if (coachKey === 'pull') F.coach.done(); }
          }
          const i = Math.min(N - 1, Math.max(0, Math.floor(touch.y / Math.max(1, tops(pot)[N]) * N))); width = pot.ro[i];
          if (ord.x === 'fade' && firstTouch && !fadeT) fadeT = performance.now();
        }
        SND.wheel(spin, width, rub);
        shapeNow = shapeOf(pot);
        // the view moves back only when the clay outgrows it
        const needK = (view.y0 - 60) / Math.max(1, shapeNow.H * 1.06); view.k = Math.max(0.3, view.k + (Math.min(kWant, needK) - view.k) * Math.min(1, dt * 4));
        liveT -= dt; if (liveT <= 0) { liveT = 0.12; measure(); }
        strainT -= dt; if (strainT <= 0) { strainT = 0.1; strainNow = strain(pot).s; if (strainNow >= 1 && touch) fall(); }
        if (ord.x === 'fade' && fadeT && performance.now() - fadeT > 3000) { /* the drawing goes */ }
      } else if (phase === 'fire') { stepFire(dt); } else if (phase === 'flop') { if (flop && flop.t < 1) flop.t = Math.min(1, flop.t + dt * 2.2); SND.wheel(spin = Math.max(0, spin - dt), 30, 0); }
      else { SND.wheel(0, 0, 0); }
      particles = particles.filter(q => (q.t -= dt) > 0); particles.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; });
      if (phase === 'throw' && !touch && spin <= 0 && !particles.length && !shake && !ringPulse && (dip === 0 || dip >= 1) && (!fadeT || performance.now() - fadeT > 3700)) L.stop();
      if (phase === 'done' && !particles.length && !shake && lidFall >= 1 && pour >= 1) L.stop();
      if (phase === 'flop' && flop && flop.t >= 1 && spin <= 0) L.stop();
    }
    let hudAcc = 0; function hudSoon(dt) { hudAcc += dt; if (hudAcc > 0.25) { hudAcc = 0; hud(); } }
    function spray(x, y) {
      const dir = x < view.cx ? -1 : 1;
      if (particles.length < 40) particles.push({ x, y, vx: dir * (120 + Math.random() * 160), vy: -80 - Math.random() * 120, t: 0.5 + Math.random() * 0.3, r: 1 + Math.random() * 2 });
    }
    // the live match against the drawing (in Easy: against the pot to throw), with a ping at each star
    function measure() {
      if (!ord.T) return;
      const m = Math.round(P.diff === 0 ? match(shapeNow, profileOf(ord.wet)) : match(shapeNow, ord.T));
      const th = STARS[P.diff], st = th.filter(x => m >= x).length;
      if (st > lastStars && opened) { F.play('star', { up: st * 3 }); ringPulse = 1; }
      lastStars = st; live = m;
    }
    const profCache = new WeakMap();
    function profileOf(sh) { if (profCache.has(sh)) return profCache.get(sh); const T = { H: sh.H, r: y => outerAt(sh, y)[0] }; profCache.set(sh, T); return T; }

    // ---- falling on the wheel: the walls fold over, a thud; a tap starts again
    function fall() {
      phase = 'flop'; touch = null; flop = { from: shapeOf(pot), to: fire(pot, true), t: 0 }; shake = 1; F.play('thud'); F.buzz(30);
      setBar(); F.flash('Too thin: it fell', 1200, 0.3); kick();
    }

    // ---- the fire: glow, the pot shrinks and sags before one's eyes, then the drawing over it and the match counts up
    function fireNow() {
      if (phase !== 'throw') return;
      if (floorAt(pot) >= N) { F.flash('Press the middle down first', 1400, 0.3); shake = 0.5; F.play('bad'); kick(); return; }
      touch = null; if (uneven(pot) > 1.1) resample(pot);
      const wet = shapeOf(pot), out = fire(pot), j = ord.T ? judge(ord, out, glaze) : null;
      if (dip > 0) dip = 1;
      const fast = mode === 'market';
      anim = { t: 0, dur: fast ? 1.5 : K.still() ? 0.6 : 3.1, from: wet, to: out, shown: 0, pings: 0 };
      fired = out; res = j; phase = 'fire'; spin = 0; SND.wheel(0, 0, 0); F.coach.done();
      setBar(); F.play('go'); kick();
    }
    function skip() { if (anim) anim.t = anim.dur; }
    function stepFire(dt) {
      anim.t += dt; const u = anim.t / anim.dur;
      SND.fire(u < 0.6 ? Math.min(1, u * 4) : Math.max(0, 1 - (u - 0.6) * 5));
      if (res) {
        const shown = u < 0.72 ? 0 : Math.min(res.pct, Math.round(res.pct * Math.min(1, (u - 0.72) / 0.22)));
        const th = STARS[P.diff], st = th.filter(x => shown >= x).length;
        while (anim.pings < st) { anim.pings++; F.play('star', { up: anim.pings * 3 }); ringPulse = 1; }
        anim.shown = shown;
      }
      if (u >= 1) finish();
    }
    function finish() {
      SND.fire(0); phase = 'done'; anim.t = anim.dur;
      const now = Date.now();
      if (mode === 'free') { addShelf(fired, 'Free', 0); F.play('win'); }
      else if (mode === 'market') {
        const c = res.pct >= 60 ? res.pct : Math.round(res.pct / 3); market.coins += c; market.served++; market.queue = Math.max(0, market.queue - 1);
        F.play(c >= 60 ? 'coin' : 'bad'); F.flash('+' + c, 700, 0.22);
        if (market.left > 0) F.later(() => { if (mode === 'market' && phase === 'done' && market.left > 0) { ord = prep(quick(market.rng)); again(); } }, 650);
      } else {
        const st = starsOf(res.pct, P.diff);
        if (mode === 'lvl') {
          const id = ord.id, nb = res.pct > (D.state.best[id] || 0);
          D.state.done[id] = Math.max(D.state.done[id] || 0, st); D.state.best[id] = Math.max(D.state.best[id] || 0, res.pct);
          if (st >= 1 && nb) addShelf(fired, ord.n, res.pct, true);
          D.save();
        } else if (mode === 'daily') { D.state.d[today] = Math.max(D.state.d[today] || 0, st); D.save(); K.daily(ID, res.pct + '%', st ? null : { failed: true }); }
        F.play(st >= 3 ? 'win' : st ? 'goal' : 'lose');
        if (st >= 3 && !K.still()) F.confetti();
        ghost[ord.id] = fired;
        if (ord.id === 'widebowl' && st < 3) pending = ['Wide thin walls droop: keep them thick', 'droop'];
        else if (CLAYS[ord.c].s >= 0.1 && st < 3) pending = ['It shrinks in the fire: throw it bigger', 'big'];
      }
      lidFall = ord.x === 'lid' ? 0 : 1; pour = ord.x === 'water' ? 0 : 1;
      void now; setBar(); hud(); kick();
    }
    function addShelf(s, name, m, replace) {
      const row = { id: K.uid(), s: pack(s), c: ord.c, g: glaze, n: name, m, t: Date.now() };
      if (replace) D.state.shelf = D.state.shelf.filter(q => q.n !== name);
      D.state.shelf.push(row); D.state.shelf = D.state.shelf.slice(-40); D.save();
    }
    function endMarket() {
      phase = 'over'; const best = market.coins > D.state.mk; if (best) { D.state.mk = market.coins; D.save(); }
      SND.hush(); F.play('win');
      F.result({ title: 'Market day', rows: [['Pots', String(market.served)], ['Coins', String(market.coins), best], ['Best', String(D.state.mk)]], party: best,
        buttons: [{ label: 'Close', run: () => { start('lvl', P.lvl); } }, { label: 'Again', go: true, run: () => { start('market'); } }] });
    }

    // ---- coaching: one line, at the top, only when it is needed
    function coach() {
      if (mode === 'lvl' && ord.id === 'cup' && floorAt(pot) >= N) F.coach('Press down into the middle of the clay', 'open', { at: 'top' });
      else if (mode === 'lvl' && ord.id === 'planter') F.coach('From inside, push the wall out', 'in', { at: 'top' });
      else if (mode === 'lvl' && ord.id === 'vase') F.coach('From outside, push the wall in', 'squeeze', { at: 'top' });
      else if (ord.x === 'wob') F.coach('Hold a finger on it to steady it', 'wob', { at: 'top' });
    }
    function coachLater() { if (mode === 'lvl' && ord.id === 'cup') F.later(() => { if (phase === 'throw' && pulled < 2) { coachKey = 'pull'; F.coach('Drag up along the wall to raise it', 'pull', { at: 'top' }); } }, 300); }

    // ---- drawing
    function draw() {
      if (!W || !ord) return;
      const g = Cn.clear(), k = view.k, cx = view.cx + (shake ? Math.sin(performance.now() / 18) * shake * 4 : 0), y0 = view.y0;
      const fu = phase === 'fire' ? anim.t / anim.dur : phase === 'done' ? 1 : 0;
      const glow = phase === 'fire' ? (fu < 0.12 ? fu / 0.12 : fu < 0.55 ? 1 : Math.max(0, 1 - (fu - 0.55) / 0.15)) : 0;
      backdrop(g, glow);
      wheel(g, cx, y0, Math.max(70, (shapeNow ? shapeNow.ro[0] : 30) * k * 1.35), ph, glow);
      // the twin, beside the wheel
      if (ord.x === 'twin' && ord.T) { drawPot(g, ord.fs, { x: view.tx, y: y0, k, e: 0.2, clay: ord.c, glaze: ord.g || 'clear', dip: 1, fired: 1, seed: 7 }); }
      // last time's fired pot, faint
      const gh = ghost[ord.id];
      if (gh && phase === 'throw' && P.diff < 2) { g.save(); outlinePath(g, shapePts(gh), cx, y0, k); g.closePath(); g.fillStyle = 'rgba(160,200,235,.13)'; g.fill(); g.setLineDash([3, 4]); g.strokeStyle = 'rgba(170,210,240,.7)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
      // the pot
      let s = shapeNow, fd = 0;
      if (phase === 'fire' || phase === 'done') { const m = phase === 'done' ? 1 : ease(cl((fu - 0.1) / 0.5, 0, 1)); s = lerpShape(anim.from, anim.to, m); fd = cl((fu - 0.45) / 0.25, 0, 1); }
      if (phase === 'flop') s = lerpShape(flop.from, flop.to, ease(flop.t));
      const wob = pot && pot.wob && phase === 'throw' ? pot.wob * Math.sin(ph) * k * 0.6 : 0;
      if (glow) { const R = Math.max(40, s.H * k); const gr = g.createRadialGradient(cx, y0 - s.H * k / 2, 4, cx, y0 - s.H * k / 2, R * 1.2); gr.addColorStop(0, 'rgba(255,140,50,' + 0.5 * glow + ')'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      drawPot(g, s, { x: cx + wob, y: y0, k, e: 0.2, ph, clay: ord.c, glaze, dip: phase === 'throw' ? dip : glaze !== 'none' ? 1 : 0, fired: fd, glow, rd: phase === 'throw' ? pot.rd : null, wet: 0.7, seed: 3 });
      if (phase === 'done' && ord.x === 'lid') drawLid(g, cx, y0, k, s);
      if (phase === 'done' && ord.x === 'water') drawWater(g, cx, y0, k, s);
      // the drawing
      if (ord.T && ord.x !== 'twin') {
        let a = 1;
        if (ord.x === 'fade' && phase === 'throw' && fadeT) a = cl(1 - (performance.now() - fadeT - 3000) / 600, 0, 1);
        if (phase === 'fire') a = cl((fu - 0.66) / 0.1, 0, 1);
        if (a > 0) sketch(g, ord.T, cx, y0, k, a, ord.g);
        if (P.diff === 0 && phase === 'throw') { g.save(); outlinePath(g, shapePts(ord.wet), cx, y0, k); g.setLineDash([2, 5]); g.strokeStyle = 'rgba(150,230,160,.85)'; g.lineWidth = 2; g.stroke(); g.restore(); }
      } else if (ord.x === 'twin' && phase !== 'throw' && phase !== 'flop' && fu > 0.66) sketch(g, ord.T, cx, y0, k, cl((fu - 0.66) / 0.1, 0, 1));
      // the finger
      if (touch && phase === 'throw') {
        const r = 14 + (touch.hit || 0) * 4;
        g.fillStyle = touch.blocked ? 'rgba(230,90,70,.35)' : 'rgba(255,250,240,' + (0.18 + 0.2 * (touch.hit || 0)) + ')'; g.strokeStyle = touch.blocked ? 'rgba(230,90,70,.9)' : 'rgba(255,250,240,.75)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(touch.sx, touch.sy, r * (1 + 0.15 * (touch.hit || 0)), r, 0, 0, 6.3); g.fill(); g.stroke();
      }
      particles.forEach(q => { g.fillStyle = 'rgba(110,80,55,' + Math.min(1, q.t * 2) + ')'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.3); g.fill(); });
      if (strainNow > 0.75 && phase === 'throw') { g.fillStyle = 'rgba(230,90,70,' + (0.12 + 0.1 * Math.sin(performance.now() / 70)) + ')'; g.fillRect(0, 0, W, 4); g.fillRect(0, H - 4, W, 4); }
      if (mode === 'market' && market) queue(g);
      if (ord.T) ring(g);
      if (phase === 'done' && res) verdict(g);
    }
    function backdrop(g, glow) {
      let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#4c4038'); gr.addColorStop(0.75, '#352d28'); gr.addColorStop(1, '#2a2420');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      gr = g.createRadialGradient(view.cx, H * 0.45, 10, view.cx, H * 0.45, Math.max(W, H) * 0.6); gr.addColorStop(0, 'rgba(255,236,205,.16)'); gr.addColorStop(1, 'rgba(255,236,205,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      if (glow) { g.fillStyle = 'rgba(40,8,0,' + 0.55 * glow + ')'; g.fillRect(0, 0, W, H); }
    }
    function wheel(g, x, y, R, a, glow) {
      const e = 0.2;
      g.save(); if (glow) g.globalAlpha = 1 - glow * 0.7;
      g.fillStyle = '#26211e'; g.beginPath(); g.ellipse(x, y + 16, R * 1.45, R * 1.45 * e + 14, 0, 0, 6.3); g.fill();
      g.fillStyle = '#5b4f44'; g.beginPath(); g.ellipse(x, y + 7, R * 1.32, R * 1.32 * e, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(140,110,85,.5)'; g.beginPath(); g.ellipse(x, y + 8, R * 1.24, R * 1.24 * e * 0.9, 0, 0, 6.3); g.fill();
      g.fillStyle = '#2f2b28'; g.beginPath(); g.ellipse(x, y + 5, R, R * e, 0, 0, 6.3); g.fill();
      const gr = g.createLinearGradient(x - R, 0, x + R, 0); gr.addColorStop(0, '#8a8580'); gr.addColorStop(0.35, '#d5d0c8'); gr.addColorStop(0.55, '#a6a19a'); gr.addColorStop(1, '#6e6a65');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, R, R * e, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(120,92,70,.45)'; g.beginPath(); g.ellipse(x, y, R * 0.95, R * e * 0.95, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const b = a + i * 1.256, rr = R * (0.55 + 0.1 * (i % 3)); g.beginPath(); g.ellipse(x, y, rr, rr * e, 0, b, b + 0.6); g.stroke(); }
      g.restore();
    }
    // the drawing: a pencil line on both sides, the rim and the foot, a wash of the wished glaze
    function sketch(g, T, cx, y0, k, a, gl) {
      const pts = targetPts(T), r = K.rng('sk' + ord.id);
      g.save(); g.globalAlpha = a; g.lineJoin = 'round'; g.lineCap = 'round';
      if (gl) { outlinePath(g, pts, cx, y0, k); g.closePath(); g.fillStyle = K.alpha ? K.alpha(swatchCol(gl), 0.22) : 'rgba(255,255,255,.1)'; g.fill(); }
      const jit = pts.map(q => [q[0] + (r() - 0.5) * 0.6, q[1], 0]);
      for (const [col, lw] of [['rgba(20,12,6,.55)', 4.5], ['#fff3da', 2]]) {
        g.strokeStyle = col; g.lineWidth = lw; outlinePath(g, jit, cx, y0, k); g.stroke();
        const rt = pts[pts.length - 1][0] * k; g.beginPath(); g.ellipse(cx, y0 - T.H * k, rt, rt * 0.2, 0, 0, 6.3); g.stroke();
      }
      g.restore();
    }
    function drawLid(g, cx, y0, k, s) {
      lidFall = Math.min(1, lidFall + 0.03);
      const R = ord.lidR * k, rimY = y0 - s.y[N] * k, fit = s.ro[N] - ord.lidR, inside = s.ri[N] * k > R - 2;
      const drop = inside ? Math.min(1, lidFall * 1.4) * Math.min(s.H * 0.6, 40) * k : 0, tilt = inside ? lidFall * 0.5 : fit < -3 ? 0.08 : 0;
      const y = rimY - 4 - (1 - Math.min(1, lidFall * 1.6)) * 40 + drop;
      g.save(); g.translate(cx, y); g.rotate(tilt);
      g.fillStyle = '#c9b493'; g.beginPath(); g.ellipse(0, 0, R, R * 0.2, 0, 0, 6.3); g.fill();
      g.fillStyle = '#e2cfae'; g.beginPath(); g.ellipse(0, -5, R * 0.92, R * 0.18, 0, Math.PI, 0); g.lineTo(R * 0.92, -2); g.ellipse(0, -2, R * 0.92, R * 0.18, 0, 0, Math.PI); g.fill();
      g.fillStyle = '#b39c78'; g.beginPath(); g.ellipse(0, -9, R * 0.18, R * 0.1, 0, 0, 6.3); g.fill();
      g.restore();
      if (lidFall < 1) kick(); else if (lidFall >= 1 && !drawLid.done) { drawLid.done = 1; }
    }
    function drawWater(g, cx, y0, k, s) {
      pour = Math.min(1, pour + 0.012);
      const want = ord.cap, have = res ? res.cap : 0, lvl = pour * want, over = have > 0 && lvl > have;
      // the water level for the poured amount
      let v = 0, yy = s.fl, j0 = 0; while (j0 < N && !(s.ri[j0] > 0)) j0++;
      for (let j = j0; j < N && v < lvl * 1000; j++) { const a = s.y[j], b = s.y[j + 1]; if (b <= a) break; const r = (s.ri[j] + s.ri[j + 1]) / 2, dv = Math.PI * r * r * (b - a); if (v + dv >= lvl * 1000) { yy = a + (lvl * 1000 - v) / (Math.PI * r * r); v = lvl * 1000; break; } v += dv; yy = b; }
      const rw = outerAt({ y: s.y, ro: s.ri, sw: s.sw }, Math.min(yy, s.H))[0] * k;
      g.fillStyle = 'rgba(90,160,220,.55)'; g.beginPath(); g.ellipse(cx, y0 - yy * k, Math.max(1, rw), Math.max(1, rw) * 0.2, 0, 0, 6.3); g.fill();
      if (pour < 1) { g.strokeStyle = 'rgba(120,180,230,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 6, 0); g.lineTo(cx - 6, y0 - yy * k); g.stroke(); kick(); }
      if (over) { g.fillStyle = 'rgba(90,160,220,.5)'; const ox = s.ro[N] * k; g.fillRect(cx - ox - 3, y0 - s.y[N] * k, 3, s.y[N] * k * pour); g.fillRect(cx + ox, y0 - s.y[N] * k, 3, s.y[N] * k * pour); }
    }
    // the ring: how well the clay lies on the drawing, with a mark at each star
    function ring(g) {
      const big = phase === 'done' || phase === 'fire', wide = W > H * 0.9, R = big ? 34 : 24, x = big && !wide ? W / 2 : 12 + R + (big ? 8 : 0), y = big ? (wide ? 122 + R : 14 + R + 34) : 12 + R + (wide ? 4 : 44);
      if (phase === 'fire' && anim.t / anim.dur < 0.7) return;
      const v = phase === 'throw' || phase === 'flop' ? live : anim ? anim.shown : 0, th = STARS[P.diff], st = th.filter(q => v >= q).length;
      const pr = R * (1 + ringPulse * 0.12);
      g.save();
      g.fillStyle = 'rgba(20,14,10,.55)'; g.beginPath(); g.arc(x, y, pr + 7, 0, 6.3); g.fill();
      g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(x, y, pr, 0, 6.3); g.stroke();
      g.strokeStyle = st >= 3 ? '#8fdc8a' : st >= 1 ? '#e8c35a' : '#d08a60'; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y, pr, -Math.PI / 2, -Math.PI / 2 + 6.283 * cl(v / 100, 0, 1)); g.stroke();
      th.forEach(q => { const a = -Math.PI / 2 + 6.283 * q / 100; g.fillStyle = v >= q ? '#fff6dc' : 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x + Math.cos(a) * pr, y + Math.sin(a) * pr, 2.6, 0, 6.3); g.fill(); });
      g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + (big ? 20 : 15) + 'px ' + (K.colors().font || 'system-ui');
      g.fillText(v + '%', x, y + 1);
      g.restore();
    }
    function star(g, x, y, r, on) {
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath();
      g.fillStyle = on ? '#f3c64a' : 'rgba(255,255,255,.16)'; g.fill(); g.strokeStyle = on ? '#9a6b12' : 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.stroke();
    }
    function verdict(g) {
      const st = mode === 'market' ? 0 : starsOf(res.pct, P.diff), wide = W > H * 0.9, x = wide ? 54 : W / 2, y = wide ? 84 : 14;
      if (mode !== 'market') for (let i = 0; i < 3; i++) star(g, x + (i - 1) * 30, y + 12, 12, i < st);
      const mood = st >= 3 ? 2 : st === 2 ? 1 : st === 1 ? 0 : -1;
      face(g, lookOf(ord.id + (mode === 'daily' ? today : '')), mood, 46, 24, 48);
      if (!res.glz) { const sx = W - 36, sy = 30; g.fillStyle = swatchCol(ord.g); g.beginPath(); g.arc(sx, sy, 12, 0, 6.3); g.fill(); g.strokeStyle = '#fff6dc'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffb3a0'; g.font = '700 14px system-ui'; g.textAlign = 'center'; g.fillText('−8', sx, sy + 28); }
    }
    function queue(g) {
      for (let i = 0; i < market.queue; i++) face(g, lookOf('q' + (market.served + i)), 0, W - 30 - i * 34, 22, 34);
    }

    // ---- sheets: levels (with the modes), settings, the shelf
    function levels() {
      const up = openUpTo(D.state), cur = mode === 'lvl' ? P.lvl : -1;
      const cells = LEVELS.map((o, i) => { const st = D.state.done[o.id] || 0, lock = i > up; return `<button class="ck-cell${st ? ' done' : ''}" data-n="${i}"${i === cur ? ' aria-current="true"' : ''}${lock ? ' disabled' : ''} aria-label="${i + 1} ${K.esc(o.n)}">${i + 1}${st ? K.stars(st) : lock ? K.icon('lock') : ''}</button>`; }).join('');
      const s = F.sheet({ title: 'Orders', html: `<div class="ck-btns kiln-modes"><button class="ck-b soft sm" data-m="daily">${K.icon('calendar')}<span>Daily${D.state.d[today] ? ' ✓' : ''}</span></button><button class="ck-b soft sm" data-m="market">${K.icon('cart')}<span>Market</span></button><button class="ck-b soft sm" data-m="free">${K.icon('hand')}<span>Free</span></button></div><div class="ck-cells">${cells}</div>` });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'), m = e.target.closest('[data-m]'); if (b && !b.disabled) start('lvl', +b.dataset.n); else if (m) start(m.dataset.m); });
    }
    function settings() {
      const box = K.el('div', { class: 'kiln-set' }), row = (label, node) => box.append(K.el('div', { class: 'kiln-row' }, [K.el('span', { class: 'ck-k' }, label), node]));
      row('Difficulty', K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); measure(); hud(); draw(); } }));
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); if (!v) SND.hush(); } }));
      if (mode === 'free') row('Clay', K.seg({ options: Object.keys(CLAYS).map(c => [c, CLAYS[c].name]), value: P.fclay || 'buff', onChange: v => { P.set('fclay', v); if (mode === 'free') start('free'); } }));
      box.append(K.el('button', { type: 'button', class: 'ck-b no', html: K.icon('trash') + '<span>Start over</span>', onclick: () => startOver() }));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Done', go: true }] });
    }
    async function startOver() {
      const yes = await F.confirm({ title: 'Start over?', text: 'Stars, the shelf and the market best go.', ok: 'Start over', no: true });
      if (!yes) return;
      D.state = clean({}); D.save(); ghost = {}; F.unsheet(); start('lvl', 0);
    }
    function shelf() {
      const list = D.state.shelf.slice().reverse();
      if (!list.length) { F.flash('Fired pots land here', 1300, 0.3); return; }
      const cols = 4, cw = 84, chh = 110, rows = Math.ceil(list.length / cols), c = document.createElement('canvas');
      const pr = Math.min(2, window.devicePixelRatio || 1); c.width = cols * cw * pr; c.height = rows * chh * pr; c.style.width = '100%'; c.style.maxWidth = cols * cw + 'px'; c.className = 'kiln-shelf';
      const g = c.getContext('2d'); g.scale(pr, pr);
      g.fillStyle = '#3a312b'; g.fillRect(0, 0, cols * cw, rows * chh);
      list.forEach((q, i) => {
        const s = unpack(q.s); if (!s) return;
        const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh - 22, mr = Math.max.apply(null, s.ro), k = Math.min(0.9, (chh - 34) / Math.max(1, s.H), (cw / 2 - 6) / Math.max(1, mr));
        g.fillStyle = '#6d5a47'; g.fillRect(x - cw / 2, y + 2, cw, 6);
        drawPot(g, s, { x, y, k, e: 0.2, clay: q.c, glaze: q.g, dip: q.g === 'none' ? 0 : 1, fired: 1, seed: i });
        g.fillStyle = '#efe3cf'; g.font = '600 12px system-ui'; g.textAlign = 'center'; g.fillText(q.m ? q.n.slice(0, 12) + ' ' + q.m + '%' : q.n.slice(0, 14), x, y + 20);
      });
      F.sheet({ title: 'Shelf', node: K.el('div', { class: 'kiln-shelfbox' }, [c]), buttons: [{ label: 'Share', icon: 'share', run: () => { c.toBlob(b => { if (!b) return; const f = new File([b], 'kiln-shelf.png', { type: 'image/png' }); K.share({ title: 'My pots', files: [f] }).catch(() => K.give(b, 'kiln-shelf.png')); }); return false; } }, { label: 'Done', go: true }] });
    }

    F.peek = () => ({ R: Rules, get pot() { return pot; }, setPot: p => { pot = p; shapeNow = shapeOf(p); opened = floorAt(p) < N; measure(); draw(); }, get phase() { return phase; }, get ord() { return ord; }, get mode() { return mode; }, get res() { return res; }, get live() { return live; }, get view() { return Object.assign({}, view); }, get strain() { return strainNow; }, get glaze() { return glaze; }, get market() { return market; }, toScreen: (x, y) => [view.cx + x * view.k, view.y0 - y * view.k], skip, start, P, D });

    start('lvl', P.lvl);
    if (!D.state.done.cup) F.later(() => coach(), 30);
  }

  Cade.registerWidget({
    name: 'Kiln',
    description: 'Shape clay on a turning wheel to match the drawing, then fire it and see it shrink and sag',
    icon: '🏺',
    tags: 'game,pottery,clay,craft,relaxing,wheel,ceramics,glaze,firing,sculpt',
    open: openKiln
  });
})();
