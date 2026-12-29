/* Kiln — throw pots on a turning wheel to match each customer's sketch, then dry, glaze and fire them.
 * The clay is 60 rings, each with an outer and an inner radius (no inner one below the floor), all the
 * same height. Every tool moves clay without making or losing any: a wall pushed out gets thinner, a
 * pulled wall gets taller. Thin or leaning walls sag on the wheel, and again, slower, in the kiln, where
 * the clay also shrinks by its body and how hot it went. The story and the orders are in kiln-story.js.
 * Rules, firing and judging need no page: node txt/widgets/kiln/kiln.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const N = 60, RHO = 1.8, RHOF = 2.05;              // rings; wet and fired clay, g/cm³
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const r1 = v => Math.round(v * 10) / 10;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  // =========================================================================
  // What there is: clays, cones, kilns, glazes
  // =========================================================================
  // mat: the cone (index in CONES) where the body is mature; lo / hi: under that it stays porous, over it bloats.
  // k: wet strength, kf: strength at the top of a firing, s: total shrinkage when mature.
  const CLAYS = {
    buff: { name: 'Buff stoneware', s: 0.11, mat: 5, lo: 4.2, hi: 7.2, k: 1, kf: 1, tmin: 2.5, wet: '#857462', dry: '#d3c4ac', ox: '#d2b994', re: '#ad9e8b', speck: 0.18 },
    red: { name: 'Red earthenware', s: 0.08, mat: 1, lo: 0.4, hi: 2.4, k: 0.95, kf: 1.05, tmin: 2.5, wet: '#7a3f2d', dry: '#c47d5e', ox: '#b9572f', re: '#7c3b29', speck: 0 },
    porc: { name: 'Porcelain', s: 0.14, mat: 7, lo: 6.2, hi: 8.4, k: 0.72, kf: 0.62, tmin: 2, wet: '#c3bdb2', dry: '#f1ede5', ox: '#f3f0e8', re: '#e9eff1', speck: 0 },
    river: { name: 'River clay', s: 0.124, mat: 5, lo: 4.3, hi: 6.7, k: 0.9, kf: 0.85, tmin: 2.5, wet: '#5e4b3b', dry: '#b69d81', ox: '#9b6b46', re: '#6f5546', speck: 0.7 },
    grog: { name: 'Grogged stoneware', s: 0.09, mat: 6, lo: 4.5, hi: 7.9, k: 1.5, kf: 1.45, tmin: 3, wet: '#8d7e69', dry: '#d7c8ae', ox: '#c8aa83', re: '#9c8b77', speck: 0.45 }
  };
  const CONES = ['06', '04', '02', '2', '4', '6', '8', '10', '11'], TEMPS = [999, 1063, 1101, 1162, 1186, 1222, 1263, 1305, 1315];
  // off: how much hotter than the dial (in cones); ash: how much wood ash falls there
  const KILNS = {
    electric: { name: 'Electric kiln', atm: ['ox'], cones: [1, 3, 5], cols: 2,
      spots: [['Top left', 0.6], ['Top right', 0.45], ['Middle left', 0], ['Middle right', 0.1], ['Bottom left', -0.5], ['Bottom right', -0.35]] },
    gas: { name: 'Gas kiln', atm: ['red', 'ox'], cones: [1, 5, 6, 7], cols: 2,
      spots: [['Top back', 0.7], ['Top front', 0.5], ['Upper back', 0.25], ['Upper front', 0], ['Lower back', 0.05], ['Lower front', -0.2], ['Floor back', -0.4], ['Floor front', -0.6]] },
    wood: { name: 'Wood kiln', atm: ['wood'], cones: [5, 6, 7], cols: 2,
      spots: [['By the firebox', 0.9, 0.95], ['Firebox, high', 0.75, 0.8], ['Middle, low', 0.25, 0.5], ['Middle, high', 0.35, 0.55], ['Back, low', -0.45, 0.2], ['Back, high', -0.3, 0.25], ['Chimney', -0.8, 0.1], ['Chimney, high', -0.65, 0.12]] }
  };
  const THICK = [0.2, 0.35, 0.6];                         // glaze, mm a side: thin, even, thick
  const WOODS = { oak: '#a8642a', pear: '#b49a78', apple: '#d08a5c', cherry: '#b85a52', pine: '#9a8a50', pallet: '#8a7a40', maple: '#c49a5a', hickory: '#8a5a3a', willow: '#a9a27a', sticks: '#9c8a62' };

  // A glaze: lo / hi in cones; look(x) → colors and behavior for x = { th, eff, atm, cool, soak, clay, ash, mix }
  const GLAZES = {
    bare: { name: 'No glaze', lo: -9, hi: 99, look: x => ({ col: fired(x), gloss: x.atm === 'wood' ? 0.2 : 0.05, bare: 1 }) },
    clear: { name: 'Clear', lo: 0.6, hi: 7.6, look: x => ({ col: mix(fired(x), '#3a2a20', 0.12), col2: mix(fired(x), '#2a1a10', 0.3), gloss: 0.92, crackle: x.clay === 'red' && x.cool === 'fast' ? 0.35 : 0, run: x.th === 2 && x.eff > 6.4 ? 2 : 0 }) },
    white: { name: 'Milk white', lo: 4.4, hi: 6.9, look: x => ({ col: '#ebe5d8', col2: '#f5f1e8', brk: mix(fired(x), '#ebe5d8', 0.35), gloss: x.cool === 'slow' ? 0.3 : 0.55, crawl: x.th === 2 ? 0.25 : 0, run: x.eff > 6.4 ? 3 : 0, tag: 'white' }) },
    tenmoku: { name: 'Tenmoku', lo: 4.4, hi: 8.1, look: x => ({ col: ['#7c3f18', '#3b2111', '#1b130d'][x.th], col2: ['#55290f', '#1a110b', '#120c08'][x.th], brk: '#a3561f', gloss: 0.95, oil: x.cool === 'slow' && x.eff >= 6.4 && x.th ? 0.8 : 0, run: x.th === 2 && (x.soak >= 15 || x.eff > 7.4) ? 4 : 0, tag: 'black' }) },
    celadon: { name: 'Celadon', lo: 5.8, hi: 8.2, look: x => (x.atm === 'ox' ? { col: '#d2caa5', col2: '#bbb088', gloss: 0.8, crackle: x.cool === 'fast' ? 0.7 : 0.2, tag: 'straw' }
      : { col: '#aac7b0', col2: '#7ea791', brk: '#cfe0d2', gloss: 0.88, crackle: x.cool === 'fast' ? 0.85 : 0.25, tag: 'green' }) },
    blue: { name: 'River blue', lo: 4.4, hi: 6.9, look: x => ({ col: '#2f577f', col2: '#79a5c3', brk: '#c7b48c', gloss: 0.82, run: [0, 3, 6][x.th] + x.soak / 15 * 2.5 + Math.max(0, x.eff - 5) * 4, tag: 'blue' }) },
    copper: { name: 'Copper red', lo: 6, hi: 8.2, look: x => (x.atm === 'ox' ? { col: '#4f8a63', col2: '#2f6a48', gloss: 0.88, tag: 'green-copper' }
      : { col: x.th ? '#8e1c22' : '#b85b5b', col2: '#5a0f16', brk: '#ece4d8', gloss: 0.92, run: x.th === 2 ? 2 : 0, tag: 'red' }) },
    lichen: { name: 'Lichen crawl', lo: 4.4, hi: 6.9, look: x => ({ col: '#ddd4b4', col2: '#c4ba92', gloss: 0.2, crawl: [0.25, 0.5, 0.82][x.th] }) },
    ferry: { name: 'Ferry Ash', lo: 5, hi: 8, look: x => { const c = x.mix || '#b07a4a'; return { col: mix(c, '#c8642c', 0.35), col2: mix(c, '#4a5a6a', 0.45), brk: mix(c, '#f0d0a0', 0.4), gloss: 0.75, run: x.th === 2 ? 3 : 0, tag: 'ferry' }; } }
  };
  let KCREEP = 0.0009;
  const fired = x => (x.atm === 'ox' ? CLAYS[x.clay].ox : CLAYS[x.clay].re);

  // =========================================================================
  // The clay: rings. ro / ri in mm (ri: the hollow, also kept below the floor, where it is not used),
  // H: height, fl: height of the floor's top (H: not opened). rd: throwing lines, st: strain.
  // =========================================================================
  function blank() { return { H: 0, fl: 0, ro: new Array(N).fill(0), ri: new Array(N).fill(0), rd: new Array(N).fill(0), st: new Array(N).fill(0), w: 0.55, f: 0, pool: 0, wob: 0, rim: 0, clay: 'buff', fall: 0 }; }
  const opened = p => p.fl < p.H - 0.01;
  const sfOf = (p, i, dh) => cl((p.fl - i * dh) / dh, 0, 1);      // how much of ring i is floor
  const areaOf = (p, i, sf) => p.ro[i] * p.ro[i] - p.ri[i] * p.ri[i] * (1 - sf);
  function mass(p) { const dh = p.H / N; let m = 0; for (let i = 0; i < N; i++) m += areaOf(p, i, sfOf(p, i, dh)) * dh; return m; }
  const grams = (p, rho) => mass(p) * Math.PI / 1000 * (rho || RHO);

  // a lump of this many grams, a dome on the wheel
  function lump(g, clay) {
    const p = blank(), V = g / RHO * 1000 / Math.PI, R0 = Math.cbrt(V / (1.1 * 0.79));
    p.clay = clay || 'buff'; p.H = 1.1 * R0; p.fl = p.H;
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; p.ro[i] = R0 * (1 - 0.36 * u * u) * (1 - 0.1 * Math.pow(u, 8)); p.ri[i] = 0; }
    fixMass(p, V);
    return p;
  }
  function fixMass(p, V) { const m = mass(p); if (m > 0) { const k = V / m; p.H *= k; p.fl = Math.min(p.fl * k, p.H); } }

  // Rings got their own heights (mass kept); put them back to N equal ones.
  const lerpAt = (ys, vs, y, a, b) => { a = a || 0; b = b == null ? ys.length - 1 : b; if (y <= ys[a]) return vs[a]; if (y >= ys[b]) return vs[b]; let lo = a, hi = b; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ys[m] <= y) lo = m; else hi = m; } const k = (y - ys[lo]) / (ys[hi] - ys[lo] || 1); return vs[lo] + (vs[hi] - vs[lo]) * k; };
  function rebuild(p, dhs) {
    const dh0 = p.H / N, ys = new Array(N);
    let H = 0, fl = 0, m0 = 0;
    for (let i = 0; i < N; i++) { const sf = sfOf(p, i, dh0); ys[i] = H + dhs[i] / 2; H += dhs[i]; fl += sf * dhs[i]; m0 += areaOf(p, i, sf) * dhs[i]; }
    if (!(H > 0.5)) return;
    const dh = H / N, ro = new Array(N), ri = new Array(N), rd = new Array(N), st = new Array(N);
    for (let j = 0; j < N; j++) { const y = (j + 0.5) * dh; ro[j] = lerpAt(ys, p.ro, y); ri[j] = Math.min(lerpAt(ys, p.ri, y), ro[j] - 1); rd[j] = lerpAt(ys, p.rd, y); st[j] = lerpAt(ys, p.st, y); }
    const wasOpen = opened(p);
    p.ro = ro; p.ri = ri; p.rd = rd; p.st = st; p.H = H; p.fl = wasOpen ? Math.min(fl, H - 0.5) : H;
    fixMass(p, m0);
  }
  // per ring heights that keep each ring's mass after its section changed: old areas a0
  function settle(p, a0) {
    const dh = p.H / N, dhs = new Array(N);
    let same = true;
    for (let i = 0; i < N; i++) { const a = Math.max(1, areaOf(p, i, sfOf(p, i, dh))); dhs[i] = dh * a0[i] / a; if (Math.abs(dhs[i] - dh) > 1e-6) same = false; }
    if (!same) rebuild(p, dhs);
  }
  const areas = p => { const dh = p.H / N, a = new Array(N); for (let i = 0; i < N; i++) a[i] = Math.max(1, areaOf(p, i, sfOf(p, i, dh))); return a; };
  const gauss = (y, at, s) => Math.exp(-((y - at) * (y - at)) / (s * s));
  const reach = p => Math.max(5, Math.min(14, p.H * 0.07));         // how much height a finger covers
  // What water and work do: wetter is softer (moves sooner and sags sooner), worked clay tires.
  const soft = p => 0.45 + 1.1 * p.w;
  function work(p, dt, how) {
    p.f = Math.min(1, p.f + dt * (0.006 + 0.012 * p.w) * how);
    p.w = Math.max(0, p.w - dt * 0.035 * how);
    if (opened(p)) p.pool = Math.min(1, p.pool + dt * 0.03 * p.w * how);
    if (p.w < 0.15) { p.wob = Math.min(1, p.wob + dt * 0.25 * how); p.rim = Math.min(8, p.rim + dt * 0.5); }
  }

  // ---- the tools. y, x: where the finger touches, mm (x from the axis); dt seconds; k: wheel speed.
  // Shape: the wall at that height follows the finger, in or out. Going out it gets thinner, going in thicker;
  // the solid lump coned in gets taller, pressed from above lower and wider.
  function shape(p, y, x, dt, k, rib) {
    if (p.fall) return;
    const dh = p.H / N, s = reach(p), a = 1 - Math.exp(-dt * 6 * k * soft(p) * (rib ? 0.4 : 1)), a0 = areas(p), op = opened(p);
    if (!op && y > p.H * 0.82 && x < p.ro[N - 1] + 12) {          // pressing the top of the lump down
      const want = Math.max(p.H * 0.55, y), H2 = p.H + (want - p.H) * a;
      if (H2 < p.H) { for (let i = 0; i < N; i++) p.ro[i] *= Math.sqrt(p.H / H2); p.H = H2; p.fl = H2; }
      work(p, dt, 0.7); return;
    }
    let firstWall = -1;
    for (let i = 0; i < N; i++) if (sfOf(p, i, dh) < 0.5) { firstWall = i; break; }
    for (let i = 0; i < N; i++) {
      const g = gauss((i + 0.5) * dh, y, s); if (g < 0.02) continue;
      const sf = sfOf(p, i, dh);
      if (sf >= 0.5) {
        let T = x;
        if (T > p.ro[i]) { if (!op || firstWall < 0) continue; T = Math.min(T, p.ro[firstWall] + 2); }
        p.ro[i] += cl((T - p.ro[i]) * a * g, -80 * dt, 80 * dt);
        if (p.ro[i] - p.ri[i] < 2) p.ri[i] = p.ro[i] - 2;
      } else {
        const ro = p.ro[i], ri = p.ri[i], c = (ro + ri) / 2, A = ro * ro - ri * ri;
        let c2 = c + cl((x - c) * a * g, -80 * dt, 80 * dt);
        c2 = Math.max(c2, 3);
        let t2 = A / (2 * c2), i2 = c2 - t2 / 2;
        if (i2 < 1.5) { i2 = 1.5; p.ri[i] = i2; p.ro[i] = Math.sqrt(A + i2 * i2); }
        else { p.ri[i] = i2; p.ro[i] = c2 + t2 / 2; }
      }
      p.rd[i] = Math.min(1, p.rd[i] + g * dt * (rib ? -3 : 0.5) * (rib ? p.rd[i] : 1));
      if (rib) p.rd[i] = Math.max(0, p.rd[i]);
    }
    settle(p, a0);
    work(p, dt, rib ? 0.5 : 1);
  }
  // Pull: thinner where the finger goes up past; the clay goes up. dy: mm moved up in this step.
  function pull(p, y, x, dy, dt, k) {
    if (p.fall || dy <= 0 || !opened(p)) return;
    const dh = p.H / N, s = reach(p), tmin = CLAYS[p.clay].tmin, a0 = areas(p), kp = 0.035 * soft(p) * k, guide = 1 - Math.exp(-dt * 2.5 * k);
    for (let i = 0; i < N; i++) {
      const g = gauss((i + 0.5) * dh, y, s); if (g < 0.02 || sfOf(p, i, dh) >= 0.5) continue;
      const ro = p.ro[i], ri = p.ri[i], c = (ro + ri) / 2, t = ro - ri;
      const t2 = Math.max(Math.min(t, tmin), t * (1 - cl(g * kp * dy, 0, 0.5))), c2 = Math.max(t2 / 2 + 1.5, c + (x - c) * g * guide * 0.5);
      p.ro[i] = c2 + t2 / 2; p.ri[i] = c2 - t2 / 2;
      p.rd[i] = Math.min(1, p.rd[i] + g * dy * 0.03);
    }
    settle(p, a0);
    work(p, dt, 1.6);
  }
  // Open: a finger down the middle makes the hollow (and the floor's depth); along the floor it widens it.
  function open(p, y, x, dt, k) {
    if (p.fall) return;
    const dh = p.H / N, a = 1 - Math.exp(-dt * 5 * k * soft(p)), a0 = areas(p), op = opened(p), s = reach(p);
    let hit = false;
    if (!op) {
      if (y > p.H - 2 || x > Math.max(8, p.ro[N - 1] * 0.75)) return;
      p.fl = p.H - Math.max(1, (p.H - y) * a);
      const hole = cl(Math.max(5, x), 5, p.ro[N - 1] * 0.6);
      for (let i = 0; i < N; i++) p.ri[i] = Math.min(hole, p.ro[i] - 4);
    } else {
      if (y < p.fl) { const want = Math.max(3, y); if (y < 3) hit = true; p.fl += (want - p.fl) * a; }
      const at = Math.max(y, p.fl + s * 0.6);
      for (let i = 0; i < N; i++) {
        const yy = (i + 0.5) * dh, g = Math.max(gauss(yy, at, s), yy < at ? 0.9 * gauss(yy, at, s * 2) : 0);
        if (g < 0.02 || x <= p.ri[i]) continue;
        const lim = p.ro[i] - CLAYS[p.clay].tmin;
        p.ri[i] = Math.min(Math.max(p.ri[i], lim), p.ri[i] + (x - p.ri[i]) * a * g);
      }
    }
    // the clay pushed out of the hollow goes outward: each ring keeps its area
    const dh2 = p.H / N;
    for (let i = 0; i < N; i++) { const sf = sfOf(p, i, dh2), need = a0[i] + p.ri[i] * p.ri[i] * (1 - sf); p.ro[i] = Math.sqrt(Math.max(need, p.ri[i] * p.ri[i] + 4)); }
    settle(p, a0);
    work(p, dt, 0.8);
    return hit;
  }
  // Rib: smooths the wall and the throwing lines away, and shapes a little
  function rib(p, y, x, dt, k) {
    if (p.fall) return;
    const dh = p.H / N, s = reach(p) * 1.6, a = 1 - Math.exp(-dt * 7 * k), a0 = areas(p), c = [], t = [];
    for (let i = 0; i < N; i++) { c[i] = (p.ro[i] + p.ri[i]) / 2; t[i] = p.ro[i] - p.ri[i]; }
    for (let i = 1; i < N - 1; i++) {
      const g = gauss((i + 0.5) * dh, y, s); if (g < 0.02 || sfOf(p, i, dh) >= 0.5 || sfOf(p, i - 1, dh) >= 0.5) continue;
      const cc = c[i] + ((c[i - 1] + c[i + 1]) / 2 - c[i]) * a * g, tt = t[i] + ((t[i - 1] + t[i + 1]) / 2 - t[i]) * a * g;
      p.ro[i] = cc + tt / 2; p.ri[i] = cc - tt / 2;
    }
    if (y > p.H - s) p.rim *= Math.exp(-dt * 3);
    p.wob *= Math.exp(-dt * 0.4);
    settle(p, a0);
    shape(p, y, x, dt, k, true);
    p.w = Math.max(0, p.w - dt * 0.04);
  }
  // Sponge: water on the hands, or the puddle out of the bottom
  function sponge(p, y, x, dt) {
    if (p.fall) return;
    if (opened(p) && y < p.fl + 18 && x < p.ri[Math.min(N - 1, Math.ceil(p.fl / (p.H / N)))] + 4) { p.pool = Math.max(0, p.pool - dt * 1.4); return 'pool'; }
    p.w = Math.min(1, p.w + dt * 0.9); return 'wet';
  }
  // Needle: cut the rim off at height y (clay leaves the pot)
  function needle(p, y) {
    if (p.fall || y >= p.H - 0.5 || y < (opened(p) ? p.fl + 4 : 8)) return false;
    const dh = p.H / N, ys = [], ro = [], ri = [], rd = [], st = [];
    for (let i = 0; i < N; i++) ys[i] = (i + 0.5) * dh;
    const d2 = y / N;
    for (let j = 0; j < N; j++) { const yy = (j + 0.5) * d2; ro[j] = lerpAt(ys, p.ro, yy); ri[j] = lerpAt(ys, p.ri, yy); rd[j] = lerpAt(ys, p.rd, yy); st[j] = lerpAt(ys, p.st, yy); }
    const op = opened(p);
    p.ro = ro; p.ri = ri; p.rd = rd; p.st = st; p.H = y; if (!op) p.fl = y;
    p.rim = 0;
    return true;
  }

  // ---- sag. For every ring of wall: the weight above it, how far that weight leans out past it, over
  // the wall's thickness squared. Over the yield Y the wall above turns outward about the ring (inward
  // for a collar, which the hoop holds better); a straight wall squashes instead. Shared by wheel and kiln.
  // → the worst ratio of stress to yield
  function sag(p, dt, Y, rate, creep) {
    if (p.fall) return 0;
    const dh = p.H / N, c = [], t = [], m = [], wall = [];
    for (let i = 0; i < N; i++) {
      const sf = sfOf(p, i, dh); wall[i] = sf < 0.5;
      c[i] = wall[i] ? (p.ro[i] + p.ri[i]) / 2 : p.ro[i] / 2; t[i] = wall[i] ? p.ro[i] - p.ri[i] : p.ro[i];
      m[i] = areaOf(p, i, sf) * dh;
    }
    let M = 0, MX = 0, worst = 0, any = false;
    const rot = new Array(N).fill(0), sq = new Array(N).fill(0);
    for (let i = N - 1; i >= 0; i--) {
      if (wall[i] && M > 0) {
        const up = (N - 1 - i) * dh, e0 = 1.6 + p.wob * 5 + 0.0006 * up * up / Math.max(1, t[i]);   // slender walls buckle
        const X = MX / M, d = X - c[i], i0 = wall[Math.max(0, i - 1)] ? Math.max(0, i - 1) : i, i1 = Math.min(N - 1, i + 1), lean = (c[i1] - c[i0]) / ((i1 - i0) * dh || 1), tt = t[i] / Math.sqrt(1 + lean * lean);
        const S = M * (Math.abs(d) * (d < 0 ? 0.25 : 1) + e0) / (c[i] * tt * tt * (1 + 0.5 * lean * lean)), r = S / Y;   // a leaning wall is held by its hoop
        if (r > worst) worst = r;
        if (r > 1 || creep) { any = true; const ex = (creep ? r : r - 1) * rate * dt, wr = Math.abs(d) / (Math.abs(d) + e0 * 2); rot[i] = Math.min(0.2, ex * wr) * (d < 0 ? -0.5 : 1); sq[i] = Math.min(0.2, ex * (1 - wr) * (creep ? 0.12 : 0.4)); }
      }
      M += m[i]; MX += m[i] * c[i];
    }
    if (!any) return worst;
    let f = 0; while (f < N && !wall[f]) f++;
    if (f >= N - 1) return worst;
    // turn the segments above each turning ring
    const px = [], py = [];
    for (let i = 0; i < N; i++) { px[i] = c[i]; py[i] = (i + 0.5) * dh; }
    const nx = px.slice(), ny = py.slice();
    let th = 0;
    for (let j = f; j < N - 1; j++) {
      th += rot[j];
      let vx = px[j + 1] - px[j], vy = (py[j + 1] - py[j]) * (1 - sq[j + 1]);
      const cs = Math.cos(th), sn = Math.sin(th);
      nx[j + 1] = nx[j] + vx * cs + vy * sn; ny[j + 1] = ny[j] - vx * sn + vy * cs;
      p.st[j] += Math.abs(rot[j]) + sq[j];
    }
    const dhs = new Array(N);
    for (let i = 0; i < N; i++) {
      if (i < f) { dhs[i] = dh; continue; }
      const lo = i === f ? ny[i] - dh / 2 : (ny[i - 1] + ny[i]) / 2, hi = i === N - 1 ? ny[i] + (ny[i] - ny[i - 1]) / 2 : (ny[i] + ny[i + 1]) / 2;
      dhs[i] = hi - lo;
      if (dhs[i] < dh * 0.22 || p.st[i] > 0.6) { collapse(p, i); return 9; }
      const A2 = m[i] / dhs[i], c2 = Math.max(2, nx[i]), t2 = A2 / (2 * c2);
      p.ro[i] = c2 + t2 / 2; p.ri[i] = Math.max(1, c2 - t2 / 2);
    }
    rebuild(p, dhs);
    return worst;
  }
  // It fell: the wall above ring i folds down and out
  function collapse(p, i) {
    const dh = p.H / N, a0 = areas(p), r = K.rng('fall' + Math.round(p.H * 10)), dhs = new Array(N);
    for (let j = 0; j < N; j++) {
      if (j <= i) { dhs[j] = dh; continue; }
      const k = (j - i) / (N - i), wob = 1 + (r() - 0.5) * 0.25;
      p.ro[j] = p.ro[j] * (1 + 0.35 * Math.sin(k * 3.1) * wob) + 4 * k; p.ri[j] = Math.max(1, p.ro[j] - (p.ro[j] - p.ri[j]) * (1.3 + k));
      dhs[j] = dh * (0.35 + 0.3 * (1 - k));
    }
    for (let j = 0; j < N; j++) { const sf = sfOf(p, j, dh), a = Math.max(1, areaOf(p, j, sf)); dhs[j] *= a0[j] / a; }
    rebuild(p, dhs);
    p.fall = 1; p.rim = 9;
  }
  // the wet yield: clay body, water, how tired it is, difficulty (0 relaxed, 1 normal, 2 hard)
  const yieldWet = (p, diff) => 1300 * CLAYS[p.clay].k * (1.25 - 0.5 * p.w) * (1 - 0.5 * p.f) * [1.4, 1, 0.78][diff == null ? 1 : diff];
  const wheelSag = (p, dt, diff) => sag(p, dt, yieldWet(p, diff), 0.3);

  // =========================================================================
  // Measuring
  // =========================================================================
  const ysOf = p => { const dh = p.H / N, ys = []; for (let i = 0; i < N; i++) ys[i] = (i + 0.5) * dh; return ys; };
  const outerAt = (p, y) => lerpAt(ysOf(p), p.ro, y);
  const innerAt = (p, y) => (y < p.fl ? 0 : lerpAt(ysOf(p), p.ri, y));
  // the true thickness of the wall at y (square to the wall, not across)
  function wallAt(p, y) {
    const dh = p.H / N, y2 = cl(y, p.fl + dh, p.H - dh / 2), o = outerAt(p, y2), i = innerAt(p, y2);
    const c1 = (outerAt(p, y2 + dh) + innerAt(p, y2 + dh)) / 2, c0 = (outerAt(p, y2 - dh) + innerAt(p, y2 - dh)) / 2, lean = (c1 - c0) / (2 * dh);
    return (o - i) / Math.sqrt(1 + lean * lean);
  }
  function measure(p) {
    let maxR = 0, at = 0;
    for (let i = 0; i < N; i++) if (p.ro[i] > maxR) { maxR = p.ro[i]; at = (i + 0.5) / N; }
    const op = opened(p), walls = [];
    if (op) for (let u = 0.15; u < 0.96; u += 0.1) { const y = p.fl + (p.H - p.fl) * u; walls.push(wallAt(p, y)); }
    return { h: p.H, d: maxR * 2, at, rim: p.ro[N - 1] * 2, rimIn: op ? p.ri[N - 1] * 2 : 0, foot: p.ro[0] * 2, floor: op ? p.fl : p.H,
      wmin: walls.length ? Math.min.apply(null, walls) : 0, wmax: walls.length ? Math.max.apply(null, walls) : 0, open: op };
  }
  // what it holds up to a finger's width under the rim, ml
  function capacity(p, gap) {
    if (!opened(p)) return 0;
    const dh = p.H / N, top = p.H - (gap == null ? 10 : gap);
    let v = 0;
    for (let i = 0; i < N; i++) { const y0 = i * dh, y1 = Math.min(top, (i + 1) * dh), lo = Math.max(y0, p.fl); if (y1 > lo) v += p.ri[i] * p.ri[i] * (y1 - lo); }
    return v * Math.PI / 1000;
  }

  // =========================================================================
  // The sketch: a fired outline. t = { h, r: [radii from foot to rim, evenly up], wall: [a, b], floor: [a, b] }
  // =========================================================================
  // a smooth curve through evenly spaced radii that never overshoots (Fritsch–Carlson)
  function curve(rs) {
    const n = rs.length, d = [], m = [];
    if (n === 1) return () => rs[0];
    for (let i = 0; i < n - 1; i++) d[i] = rs[i + 1] - rs[i];
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
    return u => {
      const x = cl(u, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(x)), k = x - i, k2 = k * k, k3 = k2 * k;
      return (2 * k3 - 3 * k2 + 1) * rs[i] + (k3 - 2 * k2 + k) * m[i] + (-2 * k3 + 3 * k2) * rs[i + 1] + (k3 - k2) * m[i + 1];
    };
  }
  // the thrown pot for an outline: R(u) outer radius by height fraction, H, wall t (true), floor
  function build(H, R, t, floor, clay) {
    const p = blank(); p.clay = clay || 'buff'; p.H = H; p.fl = floor; p.w = 0.45;
    const dh = H / N;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, ro = R(u), lean = (R(u + 0.01) - R(u - 0.01)) / (0.02 * H), th = (typeof t === 'function' ? t(u) : t) * Math.sqrt(1 + lean * lean);
      p.ro[i] = ro; p.ri[i] = Math.max(1.5, ro - th);
    }
    return p;
  }
  // combine two parts thrown apart: the lower one's rim takes the upper one without its floor
  function join(a, b) {
    const p = blank(); p.clay = a.clay; p.w = Math.min(a.w, b.w); p.f = Math.max(a.f, b.f); p.wob = Math.max(a.wob, b.wob);
    const Hb = b.H - b.fl, H = a.H + Hb, dh = H / N;
    p.H = H; p.fl = a.fl;
    for (let i = 0; i < N; i++) {
      const y = (i + 0.5) * dh;
      if (y < a.H) { p.ro[i] = outerAt(a, y); p.ri[i] = innerAt(a, y) || a.ri[0]; p.rd[i] = lerpAt(ysOf(a), a.rd, y); }
      else { const y2 = b.fl + (y - a.H); p.ro[i] = outerAt(b, y2); p.ri[i] = innerAt(b, Math.max(y2, b.fl + 0.01)); p.rd[i] = lerpAt(ysOf(b), b.rd, y2); }
    }
    p.rim = b.rim; p.pool = a.pool;
    return { pot: p, step: Math.abs(a.ro[N - 1] - outerAt(b, b.fl + 1)) };
  }

  // =========================================================================
  // Firing. setup = { start: 'slow'|'fast', cone (index), soak: 0|15|30, cool: 'slow'|'fast', atm: 'ox'|'red'|'wood', kiln }
  // =========================================================================
  function hours(s) {
    const top = TEMPS[s.cone] || 1222;
    return Math.round((s.start === 'fast' ? 2.5 : 6) + (top - 600) / (s.start === 'fast' ? 190 : 150) + s.soak / 60 + (s.cool === 'fast' ? 7 : 12) + (s.atm === 'wood' ? 16 : 0));
  }
  // how far the clay matured: shrinkage grows with heat
  const maturity = (clay, eff) => cl(0.62 + 0.38 * (eff - (CLAYS[clay].mat - 3)) / 3, 0.62, 1.05);
  // one pot through one firing → { pot, look, s, eff, drop, ev: [events], th }
  function firePot(p0, o) {
    const clay = CLAYS[p0.clay], kiln = KILNS[o.kiln || 'electric'], spot = kiln.spots[o.spot || 0] || kiln.spots[0];
    const p = JSON.parse(JSON.stringify(p0)), ev = [], m0 = measure(p0);
    const eff = o.cone + spot[1] + o.soak / 15 * 0.22;
    // before the heat: water and thickness
    let thick = m0.floor; for (let u = 0.1; u < 1; u += 0.1) thick = Math.max(thick, wallAt(p, p.fl + (p.H - p.fl) * u));
    if (o.start === 'fast' && thick > 10.5) ev.push(['blow', r1(thick)]);
    if (p.pool > 0.45 && m0.open) ev.push(['scrack', r1(p.pool)]);
    if (o.cool === 'fast' && m0.open && m0.wmin > 0 && Math.max(m0.wmax, m0.floor) / m0.wmin > 3.1) ev.push(['dunt', r1(Math.max(m0.wmax, m0.floor) / m0.wmin)]);
    if (eff < clay.lo - 0.05) ev.push(['under', r1(clay.lo - eff)]);
    // shrinking: everything smaller by s
    const s = clay.s * maturity(p.clay, eff), k = 1 - s;
    p.H *= k; p.fl *= k; for (let i = 0; i < N; i++) { p.ro[i] *= k; p.ri[i] *= k; }
    const Hs = p.H;
    // soft in the heat: the same sag, much stiffer, softer near and past maturity, with a soak, in a hot place
    const over = eff - clay.mat, pyro = Math.exp(0.7 * over) * (1 + o.soak / 30 * 0.4) * [0.7, 1, 1.35][o.diff == null ? 1 : o.diff];
    const Yk = 2400 * clay.kf / pyro;
    p.w = 0; p.f = 0; p.wob = Math.min(p.wob, 0.5);
    for (let i = 0; i < N; i++) p.st[i] = 0;
    for (let n = 0; n < 24 && !p.fall; n++) sag(p, 1, Yk, KCREEP, true);
    if (eff > clay.hi) { ev.push(['bloat', r1(eff - clay.hi)]); bloat(p, eff - clay.hi); }
    if (p.fall) ev.push(['slump', 0]);
    const drop = Math.max(0, Hs - p.H);
    // glaze
    const gz = GLAZES[o.glaze] ? o.glaze : 'bare', th = cl(o.th == null ? 1 : o.th, 0, 2);
    const ash = o.atm === 'wood' ? (spot[2] || 0.3) : 0;
    const x = { th, eff, atm: o.atm || 'ox', cool: o.cool, soak: o.soak, clay: p0.clay, ash, mix: o.mix };
    const look = Object.assign({ gl: gz, th, col: fired(x), col2: null, brk: null, gloss: 0, run: 0, crawl: 0, crackle: 0, oil: 0, ash, speck: clay.speck, under: 0 }, GLAZES[gz].look(x));
    if (gz !== 'bare') {
      if (eff < GLAZES[gz].lo - 0.1) { look.under = cl((GLAZES[gz].lo - eff) / 1.5, 0.3, 1); look.gloss *= 0.3; ev.push(['gunder', r1(GLAZES[gz].lo - eff)]); }
      if (eff > GLAZES[gz].hi + 0.1) { look.run += (eff - GLAZES[gz].hi) * 6; }
      const g = THICK[th];
      for (let i = 0; i < N; i++) { p.ro[i] += g; if (p.ri[i] > 1) p.ri[i] = Math.max(1, p.ri[i] - g); }
    }
    if (ash > 0.7 && !p.fall) look.run = Math.max(look.run, (ash - 0.6) * 8);
    look.run = r1(look.run);
    if (look.run > 0 && look.run >= Math.min(9, p.H * 0.5)) ev.push(['shelf', look.run]);
    if (look.crawl > 0.4 && gz !== 'lichen') ev.push(['crawl', look.crawl]);
    if (look.crawl > 0 && gz === 'lichen' && th === 0) look.crawl = 0.25;
    if (ev.some(e => e[0] === 'blow' || e[0] === 'scrack' || e[0] === 'dunt')) look.crack = 1;
    return { pot: p, look, s, eff, drop, ev, th: THICK[th] };
  }
  // past its top the body swells and slumps
  function bloat(p, by) {
    const a0 = areas(p), dh = p.H / N, dhs = [];
    for (let i = 0; i < N; i++) { const k = (i + 0.5) / N; p.ro[i] *= 1 + 0.06 * by * (1 + k); p.ri[i] *= 1 + 0.05 * by * (1 + k); }
    for (let i = 0; i < N; i++) dhs[i] = dh * (1 - Math.min(0.5, 0.18 * by * (i / N))) * a0[i] / Math.max(1, areaOf(p, i, sfOf(p, i, dh)));
    rebuild(p, dhs);
    p.rim += by * 3;
  }

  // =========================================================================
  // Judging. An order: { t: target, n: pots alike, parts: [...], need: {...}, tol } (see kiln-story.js)
  // =========================================================================
  const SC = x => 1 / (1 + Math.pow(Math.max(0, x) / 1.4, 2.2));         // 0 → 1, 1 → .68, 2 → .31
  const tolOf = (o, diff) => (o.tol || Math.max(3, 0.034 * Math.max(o.t.h, 2 * Math.max.apply(null, o.t.r)))) * [1.55, 1, 0.68][diff == null ? 1 : diff];
  const region = u => (u < 0.18 ? 'foot' : u < 0.62 ? 'belly' : u < 0.88 ? 'shoulder' : 'lip');
  // The fired outline against a target: → { s: { name: score }, notes: [text], m }
  function compare(f, t, tol, unit, opt) {
    opt = opt || {};
    const p = f.pot, m = measure(p), R = curve(t.r), notes = [], s = {}, fmt = unit || (v => Math.round(v) + ' mm');
    // height
    const dH = m.h - t.h;
    s.height = SC(Math.abs(dH) / (tol * 1.25));
    if (Math.abs(dH) > tol * 0.6) {
      let why = '';
      if (dH < 0 && f.drop > 1.5) { const below = thinUnder(p); why = ': the rim dropped ' + fmt(f.drop) + ' in the fire' + (below ? ', the wall under it was only ' + fmt1(below) : ''); }
      else if (dH < 0) why = ': the clay shrank ' + Math.round(f.s * 100) + '%';
      notes.push('It came out ' + fmt(Math.abs(dH)) + (dH < 0 ? ' short' : ' too tall') + why + '.');
    }
    // shape, by height fraction; shards: only where there are pieces
    let sum = 0, cnt = 0, worst = 0, wu = 0;
    const win = t.shards;
    for (let u = 0.05; u < 1; u += 0.05) {
      if (win && !win.some(w => u >= w[0] - 0.001 && u <= w[1] + 0.001)) continue;
      const e = outerAt(p, u * m.h) - R(u); sum += e * e; cnt++;
      if (Math.abs(e) > Math.abs(worst)) { worst = e; wu = u; }
    }
    const rms = cnt ? Math.sqrt(sum / cnt) : 0;
    s.shape = SC(rms / tol);
    if (Math.abs(worst) * 2 > tol * 1.1) notes.push('The ' + region(wu) + ' came out ' + fmt(Math.abs(worst) * 2) + (worst > 0 ? ' too wide' : ' too narrow') + (worst > 0 && f.drop > 1.5 && wu > 0.6 ? ': it spread as it sagged' : '') + '.');
    // rim
    const dr = (m.rim - 2 * R(1)) / 2;
    s.rim = SC(Math.abs(dr) / (tol * 0.8));
    if (Math.abs(dr) * 2 > tol * 1.2 && Math.abs(worst - dr) > 0.01 && region(wu) !== 'lip') notes.push('The rim is ' + fmt(Math.abs(dr) * 2) + (dr > 0 ? ' wider' : ' narrower') + ' than the sketch.');
    // walls and floor
    if (m.open && t.wall) {
      const [a, b] = t.wall, over = Math.max(0, m.wmax - b), under = Math.max(0, a - m.wmin);
      s.wall = SC(Math.max(over, under * 1.4) / 1.6);
      if (under > 0.4) notes.push('The wall is down to ' + fmt1(m.wmin) + ' in places; ' + fmt1(a) + ' at least was asked.');
      else if (over > 0.5) notes.push('The walls are ' + fmt1(m.wmax) + ' where ' + fmt1(b) + ' would do: it weighs ' + Math.round(grams(p, RHOF)) + ' g.');
    }
    if (t.floor) {
      const [a, b] = t.floor, fl = m.open ? m.floor : m.h, e = Math.max(0, fl - b, (a - fl) * 1.3);
      s.floor = SC(e / 2.2);
      if (!m.open) notes.push('It was never opened: there is no inside.');
      else if (e > 0.8) notes.push('The floor is ' + fmt1(fl) + (fl > b ? ' thick: heavy, and slow to dry' : ': thin enough to crack') + '.');
    }
    // finish
    let rid = 0; for (let i = 0; i < N; i++) rid += p.rd[i]; rid /= N;
    const fin = rid / 0.45 + p.rim / 2.4 + (opt.lines ? -rid / 0.45 : 0);
    s.finish = SC(fin);
    if (!opt.lines && rid > 0.4) notes.push('Throwing lines still show: a rib would have smoothed them.');
    if (p.rim > 1.4) notes.push('The rim wobbles by ' + fmt1(p.rim) + '.');
    return { s, notes, m, rid };
    function fmt1(v) { return unit ? unit(v, 1) : r1(v) + ' mm'; }
  }
  function thinUnder(p) { let t = 99; for (let u = 0.55; u < 0.95; u += 0.05) t = Math.min(t, wallAt(p, p.fl + (p.H - p.fl) * u)); return t < 99 ? t : 0; }

  // What the order asks of the glaze and the firing → { score, notes }
  const EVENTS = {
    blow: v => 'It cracked open in the first hours: a ' + v + ' mm thick part and a fast start. Steam needs a slow start.',
    scrack: () => 'An S-crack opened in the floor, where water stood. Sponge out the bottom before the wire.',
    dunt: v => 'A crack ran up the side as it cooled: walls ' + v + ' times thicker in one place than another, and a fast cool.',
    under: () => 'Underfired: the body stayed soft and porous.',
    bloat: () => 'Overfired: the body bloated and slumped. This clay wants it cooler.',
    slump: () => 'It slumped in the fire and folded.',
    shelf: v => 'The glaze ran ' + v + ' mm, down past the foot and onto the shelf.',
    crawl: () => 'The glaze crawled into beads and left bare clay.',
    gunder: () => 'The glaze never melted: dry and rough. It needed more heat.'
  };
  function needs(order, f, part) {
    const q = Object.assign({}, order.need || {}, (part && part.need) || {}), L = f.look, ev = f.ev.map(e => e[0]), notes = [];
    let s = 1;
    const bad = (k, text) => { s = Math.min(s, k); if (text) notes.push(text); };
    f.ev.forEach(e => { const k = { blow: 0, scrack: 0.1, dunt: 0.1, slump: 0, bloat: 0.05, shelf: 0.15, crawl: q.crawl ? 1 : 0.45, under: 0.35, gunder: 0.3 }[e[0]]; if (k != null && k < 1) bad(k, EVENTS[e[0]](e[1])); });
    if (q.glaze && !q.glaze.includes(L.gl)) bad(0.3, 'It was meant to be ' + q.glaze.map(g => GLAZES[g].name.toLowerCase()).join(' or ') + '.');
    if (q.bare && L.gl !== 'bare') bad(0.35, 'A glaze seals it: this one was wanted bare, to breathe.');
    if (q.tag && L.tag !== q.tag) {
      const why = q.tag === 'red' && L.gl === 'copper' ? 'Copper turns red only in reduction; in clean air it stays green.' : q.tag === 'green' && L.gl === 'celadon' ? 'Celadon goes green only in reduction.' : 'The color is not what was asked.';
      bad(0.3, why);
    }
    if (q.crackle && L.crackle < 0.6) bad(0.4, 'No crackle to speak of: the glaze crazes when it cools fast.');
    if (q.oil && L.oil < 0.5) bad(0.45, 'No oil spots: they grow at the top of the heat and need a slow cool.');
    if (q.run && (L.run < q.run || ev.includes('shelf'))) { if (!ev.includes('shelf')) bad(0.45, 'It ran ' + r1(L.run) + ' mm; ' + q.run + ' mm of drips was the wish. A thicker coat or a soak runs more.'); }
    if (q.crawl && L.crawl < 0.5) bad(0.45, 'It hardly crawled: a thick coat crawls most.');
    if (q.ash && L.ash < q.ash) bad(0.45, 'Hardly any ash fell on it: closer to the firebox there is more.');
    if (q.water) { if (ev.includes('under') || (L.gl === 'bare' && !(f.eff >= CLAYS[f.pot.clay].mat - 0.6))) bad(0.25, 'It weeps water: the body is still porous. Glaze it, or fire it until it matures.'); }
    if (q.trans && !(f.pot.clay === 'porc' && f.eff >= 6.8 && measure(f.pot).wmax <= 3.6)) bad(0.5, 'No light comes through: porcelain needs walls under 3.5 mm and full heat.');
    return { s, notes };
  }

  // The whole order: results = list of fired pots in the order's part order → { ok, stars, score, s, notes, rows }
  function judge(order, results, o) {
    o = o || {};
    const diff = o.diff == null ? 1 : o.diff, unit = o.unit, notes = [], cats = {}, rows = [];
    const parts = partsOf(order), add = (k, v) => { cats[k] = Math.min(cats[k] == null ? 1 : cats[k], v); };
    if (results.length < parts.length) return { ok: false, stars: 0, score: 0, s: {}, notes: ['Not every piece came out of the kiln.'], rows };
    const ms = [];
    parts.forEach((part, i) => {
      const f = results[i], t = part.t, tol = tolOf({ t, tol: part.tol || order.tol }, diff);
      const c = compare(f, t, tol * (part.loose || 1), unit, { lines: (order.need || {}).lines });
      ms.push(c.m);
      Object.keys(c.s).forEach(k => add(k, c.s[k]));
      const n = needs(order, f, part); add('glaze', n.s);
      const pre = parts.length > 1 ? part.name + ': ' : '';
      c.notes.concat(n.notes).forEach(x => notes.push(pre + x));
    });
    // what holds the pieces together
    const q = order.need || {};
    if (q.cap) {
      const v = capacity(results[0].pot), [a, b] = q.cap, e = v < a ? (a - v) / a : v > b ? (v - b) / b : 0;
      add('volume', SC(e / 0.04));
      rows.push(['Holds', K.num(v / 1000, 2) + ' l']);
      if (e > 0.01) notes.unshift('It holds ' + K.num(v / 1000, 2) + ' l: ' + Math.round(Math.abs(v < a ? a - v : v - b)) + ' ml ' + (v < a ? 'short' : 'over') + '. Volume shrinks three ways at once.');
    }
    if (order.lid) {
      const jar = results[0].pot, lid = results[1].pot, gap = lid.ri[N - 1] * 2 - jar.ro[N - 1] * 2;
      add('fit', SC((gap < 1 ? 1 - gap : gap > 4 ? gap - 4 : 0) / 1.2));
      rows.push(['Lid gap', fmtMM(gap, unit)]);
      if (gap < 1) notes.unshift(gap < 0 ? 'The lid will not go on: it is ' + fmtMM(-gap, unit) + ' too tight.' : 'The lid sticks: ' + fmtMM(gap, unit) + ' of room, and glaze needs more.');
      else if (gap > 4) notes.unshift('The lid rattles: ' + fmtMM(gap, unit) + ' of room all round.');
    }
    if ((order.n || 1) > 1 && !order.parts) {
      const hs = ms.map(m => m.h), ds = ms.map(m => m.rim), sp = Math.max(Math.max.apply(null, hs) - Math.min.apply(null, hs), Math.max.apply(null, ds) - Math.min.apply(null, ds));
      add('alike', SC(sp / (tolOf(order, diff) * 1.1)));
      rows.push(['Alike within', fmtMM(sp, unit)]);
      if (sp > tolOf(order, diff) * 0.8) notes.unshift('They are not alike: ' + fmtMM(sp, unit) + ' apart. A caliper set once keeps a set together.');
    }
    if (q.niche) {
      const p = results[0].pot, env = curve(q.niche.map((r, i) => r)), h = order.nicheH;
      let out = 0, fill = 0, all = 0;
      for (let u = 0; u <= 1.0001; u += 0.05) { const y = u * h, e = env(u); all += e; if (y <= p.H) { const r = outerAt(p, y); out = Math.max(out, r - e); fill += Math.min(r, e); } }
      if (p.H > h) out = Math.max(out, p.H - h);
      const fr = fill / all;
      add('fit', SC(Math.max(out / 2, (0.72 - fr) / 0.08)));
      rows.push(['Fills the niche', Math.round(fr * 100) + '%']);
      if (out > 1) notes.unshift('It sticks out of the niche by ' + fmtMM(out, unit) + ': the wall would scrape it.');
      else if (fr < 0.68) notes.unshift('It sits lost in the niche: it fills only ' + Math.round(fr * 100) + '% of it.');
    }
    if (q.inner) {
      const p = results[0].pot, [dMin, hMin] = q.inner;
      let narrow = 99; for (let y = p.fl + 2; y < p.H; y += 2) narrow = Math.min(narrow, innerAt(p, y) * 2);
      const deep = p.H - p.fl, e = Math.max(dMin - narrow, (hMin - deep) * 0.5, 0);
      add('fit', SC(e / 1.5));
      rows.push(['Inside', fmtMM(narrow, unit) + ' × ' + fmtMM(deep, unit)]);
      if (narrow < dMin) notes.unshift('The lamp will not go in: the neck is ' + fmtMM(narrow, unit) + ' inside; it needs ' + fmtMM(dMin, unit) + '.');
      else if (deep < hMin) notes.unshift('The lamp rod is ' + fmtMM(hMin, unit) + ': the inside is ' + fmtMM(deep, unit) + ' deep.');
    }
    if (o.step != null && order.parts && order.join) { add('join', SC(o.step / 3)); if (o.step > 2) notes.unshift('The seam steps out ' + fmtMM(o.step, unit) + ' where the two parts meet.'); }
    const keys = Object.keys(cats), mean = keys.reduce((a, k) => a + cats[k], 0) / keys.length, low = Math.min.apply(null, keys.map(k => cats[k]));
    const ok = low >= 0.4 && mean >= 0.62, stars = !ok ? 0 : mean >= 0.9 && low >= 0.7 ? 3 : mean >= 0.77 ? 2 : 1;
    const m = ms[0];
    rows.unshift(['Height', fmtMM(m.h, unit)], [m.open ? 'Rim' : 'Width', fmtMM(m.open ? m.rim : m.d, unit)], ['Wall', m.open ? fmtMM(m.wmin, unit, 1) + '–' + fmtMM(m.wmax, unit, 1) : '—']);
    return { ok, stars, score: Math.round(mean * 100), s: cats, notes: notes.filter((x, i, a) => a.indexOf(x) === i).slice(0, 5), rows };
  }
  function fmtMM(v, unit, dec) { return unit ? unit(v, dec) : (dec ? r1(v) : Math.round(v)) + ' mm'; }
  // the pieces an order is made of: [{ name, t, need }]
  // a cap lid for a jar: thrown like a shallow bowl, turned over, its inside rim 2.5 mm wider than the jar's outside
  function lidOf(o) {
    const R = curve(o.t.r)(1), h = typeof o.lid === 'number' ? o.lid : 24, Rl = R + 1.25 + 4.6;
    return { h, r: [Rl * 0.42, Rl * 0.8, Rl * 0.96, Rl], wall: [3.5, 6.5], floor: [4, 9] };
  }
  function partsOf(o) {
    if (o.join) return [{ name: 'Jar', t: o.t }];
    if (o.parts) return o.parts;
    if (o.lid) return [{ name: 'Jar', t: o.t }, { name: 'Lid', t: lidOf(o), loose: 1.6 }];
    return Array.from({ length: o.n || 1 }, (x, i) => ({ name: (o.n || 1) > 1 ? 'Piece ' + (i + 1) : 'Pot', t: o.t }));
  }
  // what is thrown for a part (a part of a jar in two: the outline between from and to)
  // what is thrown, one after the other: the parts, or the two halves of a jar thrown in two
  function pieces(o) {
    if (o.join) {
      const j = o.join, R = curve(o.t.r), sub = (a, b) => ({ h: o.t.h * (b - a), r: Array.from({ length: 7 }, (x, i) => R(a + (b - a) * i / 6)), wall: o.t.wall, floor: a ? null : o.t.floor });
      return [{ name: 'Lower part', t: sub(0, j) }, { name: 'Upper part', t: sub(j, 1), upper: true }];
    }
    return partsOf(o).map(p => ({ name: p.name === 'Pot' ? o.name : p.name, t: p.t, lid: p.name === 'Lid' }));
  }

  // =========================================================================
  // An ideal pot for a target: the outline made larger by the shrinkage, then corrected against the real
  // fire until it comes out right. The test throws these through the rules of the kiln.
  // =========================================================================
  function ideal(t, clay, setup, glazeTh) {
    const k0 = 1 - CLAYS[clay].s * maturity(clay, setup.cone), R0 = curve(t.r), g = glazeTh == null ? THICK[setup.th == null ? 1 : setup.th] : glazeTh;
    const wa = t.wall ? t.wall[0] : 4, wb = t.wall ? t.wall[1] : 6, tw = u => (wa + (wb - wa) * (0.85 - 0.6 * u)) / k0, fl = t.floor ? (t.floor[0] + t.floor[1]) / 2 : (wa + wb) / 2;
    let H = t.h / k0;
    const grid = 24, adj = new Array(grid + 1).fill(0);
    const Rw = u => { u = cl(u, 0, 1); const x = u * grid, i = Math.min(grid - 1, Math.floor(x)), k = x - i; return (R0(u) - g + adj[i] * (1 - k) + adj[i + 1] * k) / k0; };
    let p = null;
    for (let it = 0; it < 7; it++) {
      p = build(H, Rw, tw, fl / k0, clay);
      const f = firePot(p, setup), q = f.pot;
      H += cl((t.h - q.H) / k0, -t.h * 0.1, t.h * 0.1);
      for (let i = 0; i <= grid; i++) { const u = i / grid; adj[i] += cl((R0(u) - outerAt(q, u * q.H)) * 0.9, -8, 8); }
    }
    return build(H, Rw, tw, fl / k0, clay);
  }

  // =========================================================================
  // What is kept on every device: progress, notebook, gallery, journal, dailies
  // =========================================================================
  const isO = x => x && typeof x === 'object' && !Array.isArray(x);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  // a pot in few characters: radii and inner radii at 30 heights, base 36 tenths of a mm
  function pack(p) {
    const ys = ysOf(p), out = [];
    for (let j = 0; j < 30; j++) { const y = (j + 0.5) / 30 * p.H; out.push(Math.round(lerpAt(ys, p.ro, y) * 10).toString(36), Math.round((y < p.fl ? 0 : lerpAt(ys, p.ri, y)) * 10).toString(36)); }
    return Math.round(p.H * 10).toString(36) + ':' + Math.round(p.fl * 10).toString(36) + ':' + out.join(',');
  }
  function unpack(s, clay) {
    const p = blank(); p.clay = CLAYS[clay] ? clay : 'buff';
    const [h, f, rest] = String(s || '').split(':'), v = (rest || '').split(',').map(x => parseInt(x, 36) / 10);
    p.H = parseInt(h, 36) / 10 || 0; p.fl = parseInt(f, 36) / 10 || 0;
    if (!(p.H > 1) || v.length !== 60 || v.some(x => !isFinite(x))) return null;
    const ys = [], ro = [], ri = [];
    for (let j = 0; j < 30; j++) { ys.push((j + 0.5) / 30 * p.H); ro.push(v[j * 2]); ri.push(v[j * 2 + 1]); }
    const rr = ri.filter(x => x > 0), ri0 = rr.length ? rr[0] : 0;
    for (let i = 0; i < N; i++) { const y = (i + 0.5) / N * p.H; p.ro[i] = lerpAt(ys, ro, y); p.ri[i] = Math.max(ri0 ? 1 : 0, lerpAt(ys, ri.map(x => x || ri0), y)); }
    p.fl = Math.min(p.fl, p.H);
    return p;
  }
  function clean(raw) {
    raw = isO(raw) ? raw : {};
    const o = { at: Math.max(0, Math.floor(num(raw.at, 0))), done: {}, seen: {}, marks: {}, pick: {}, d: {}, nb: { clay: {}, glz: {}, spot: {} }, gal: [], free: 0 };
    if (isO(raw.done)) Object.keys(raw.done).forEach(k => { if (/^[\w-]{1,24}$/.test(k)) o.done[k] = cl(Math.round(num(raw.done[k], 1)), 1, 3); });
    ['seen', 'marks'].forEach(f => { if (isO(raw[f])) Object.keys(raw[f]).forEach(k => { if (/^[\w-]{1,24}$/.test(k)) o[f][k] = 1; }); });
    if (isO(raw.pick)) Object.keys(raw.pick).forEach(k => { if (/^[\w-]{1,24}$/.test(k) && typeof raw.pick[k] === 'string') o.pick[k] = raw.pick[k].slice(0, 24); });
    if (isO(raw.d)) Object.keys(raw.d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) o.d[k] = cl(Math.round(num(raw.d[k], 1)), 1, 3); });
    const nb = isO(raw.nb) ? raw.nb : {};
    if (isO(nb.clay)) Object.keys(nb.clay).forEach(k => { const c = nb.clay[k]; if (CLAYS[k] && isO(c)) o.nb.clay[k] = { n: cl(Math.round(num(c.n, 0)), 0, 9999), s: cl(num(c.s, 0), 0, 99999), drop: cl(num(c.drop, 0), 0, 99), dropAt: typeof c.dropAt === 'string' ? c.dropAt.slice(0, 80) : '', lo: num(c.lo, 0) ? 1 : 0, hi: num(c.hi, 0) ? 1 : 0 }; });
    if (isO(nb.glz)) Object.keys(nb.glz).forEach(k => { if (GLAZES[k] && Array.isArray(nb.glz[k])) o.nb.glz[k] = nb.glz[k].filter(x => isO(x) && typeof x.c === 'string' && /^#[0-9a-f]{6}$/i.test(x.c)).slice(-8).map(x => ({ c: x.c, th: cl(num(x.th, 1) | 0, 0, 2), cone: cl(num(x.cone, 5), 0, 8), a: ['ox', 'red', 'wood'].includes(x.a) ? x.a : 'ox', cool: x.cool === 'fast' ? 'fast' : 'slow', w: typeof x.w === 'string' ? x.w.slice(0, 60) : '' })); });
    if (isO(nb.spot)) Object.keys(nb.spot).forEach(k => { const m = /^(electric|gas|wood):(\d)$/.exec(k); if (m && KILNS[m[1]].spots[+m[2]]) o.nb.spot[k] = 1; });
    if (Array.isArray(raw.gal)) raw.gal.forEach(g => {
      if (!isO(g) || typeof g.p !== 'string' || !unpack(g.p, g.c)) return;
      o.gal.push({ id: typeof g.id === 'string' ? g.id.slice(0, 16) : K.uid(), p: g.p.slice(0, 600), c: CLAYS[g.c] ? g.c : 'buff', gl: GLAZES[g.gl] ? g.gl : 'bare', th: cl(num(g.th, 1) | 0, 0, 2), col: /^#[0-9a-f]{6}$/i.test(g.col) ? g.col : '#c9b08c', col2: /^#[0-9a-f]{6}$/i.test(g.col2) ? g.col2 : '', brk: /^#[0-9a-f]{6}$/i.test(g.brk) ? g.brk : '',
        gloss: cl(num(g.gloss, 0), 0, 1), run: cl(num(g.run, 0), 0, 30), crawl: cl(num(g.crawl, 0), 0, 1), crackle: cl(num(g.crackle, 0), 0, 1), oil: cl(num(g.oil, 0), 0, 1), ash: cl(num(g.ash, 0), 0, 1), crack: num(g.crack, 0) ? 1 : 0,
        name: typeof g.name === 'string' ? g.name.slice(0, 40) : '', o: typeof g.o === 'string' ? g.o.slice(0, 24) : '', st: cl(Math.round(num(g.st, 0)), 0, 3), t: Math.max(0, Math.floor(num(g.t, 0))), u: Math.max(0, Math.floor(num(g.u, 0))) });
    });
    o.gal = o.gal.slice(-180);
    o.free = num(raw.free, 0) ? 1 : 0;
    return o;
  }
  function merge(a, b) {
    const o = clean(a), x = clean(b);
    o.at = Math.max(o.at, x.at); o.free = o.free || x.free;
    Object.keys(x.done).forEach(k => { o.done[k] = Math.max(o.done[k] || 0, x.done[k]); });
    ['seen', 'marks'].forEach(f => Object.assign(o[f], x[f]));
    Object.keys(x.pick).forEach(k => { if (!o.pick[k] || x.pick[k] < o.pick[k]) o.pick[k] = x.pick[k]; });
    Object.keys(x.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, x.d[k]); });
    Object.keys(x.nb.clay).forEach(k => { const p = o.nb.clay[k], q = x.nb.clay[k]; o.nb.clay[k] = !p || q.n > p.n || (q.n === p.n && q.s > p.s) ? Object.assign({}, q, { lo: (p && p.lo) || q.lo, hi: (p && p.hi) || q.hi }) : Object.assign({}, p, { lo: p.lo || q.lo, hi: p.hi || q.hi }); });
    Object.keys(x.nb.glz).forEach(k => { const all = (o.nb.glz[k] || []).concat(x.nb.glz[k]), seen = {}; o.nb.glz[k] = all.filter(r => { const id = JSON.stringify(r); if (seen[id]) return false; seen[id] = 1; return true; }).slice(-8); });
    Object.assign(o.nb.spot, x.nb.spot);
    const g = {}; o.gal.concat(x.gal).forEach(p => { if (!g[p.id] || p.u > g[p.id].u) g[p.id] = p; });
    o.gal = Object.values(g).sort((p, q) => p.t - q.t || (p.id < q.id ? -1 : 1)).slice(-180);
    return o;
  }

  const Rules = { setCreep: v => { KCREEP = v; }, N, CLAYS, CONES, TEMPS, KILNS, GLAZES, THICK, WOODS, blank, lump, mass, grams, opened, shape, pull, open, rib, sponge, needle, sag, wheelSag, yieldWet, collapse,
    measure, capacity, outerAt, innerAt, wallAt, curve, build, join, hours, maturity, firePot, compare, needs, judge, partsOf, pieces, lidOf, tolOf, ideal, pack, unpack, clean, merge, fmtMM };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__kilnRules = Rules;
})();
