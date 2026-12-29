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
    p.w = Math.max(0, p.w - dt * 0.016 * how);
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
      const at = Math.max(y, p.fl + s * 0.6), low = y < p.fl + s * 1.5;      // along the floor the whole hollow above widens
      for (let i = 0; i < N; i++) {
        const yy = (i + 0.5) * dh, g = low && yy >= p.fl - dh ? 1 : Math.max(gauss(yy, at, s), yy < at ? 0.9 * gauss(yy, at, s * 2) : 0);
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
    const look = Object.assign({ gl: gz, th, col: fired(x), body: fired(x), atm: x.atm, col2: null, brk: null, gloss: 0, run: 0, crawl: 0, crackle: 0, oil: 0, ash, speck: clay.speck, under: 0 }, GLAZES[gz].look(x));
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
    if (o.step != null && order.join) { add('join', SC(o.step / 3)); if (o.step > 2) notes.unshift('The seam steps out ' + fmtMM(o.step, unit) + ' where the two parts meet.'); }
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

  // how much clay the wheel is given for a target: the wet size with fairly thick walls, and some to spare
  function lumpOf(t, clay) {
    const k0 = 1 - CLAYS[clay].s, wa = t.wall ? t.wall[0] : 4, wb = t.wall ? t.wall[1] : 7, fl = t.floor ? (t.floor[0] + t.floor[1]) / 2 : 7;
    const p = build(t.h / k0, u => curve(t.r)(u) / k0, () => (wa + (wb - wa) * 0.65) / k0, fl / k0, clay);
    return Math.ceil(grams(p) * 1.22 / 50) * 50 + 50;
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
      o.gal.push({ id: typeof g.id === 'string' ? g.id.slice(0, 16) : K.uid(), p: g.p.slice(0, 600), c: CLAYS[g.c] ? g.c : 'buff', gl: GLAZES[g.gl] ? g.gl : 'bare', th: cl(num(g.th, 1) | 0, 0, 2), col: /^#[0-9a-f]{6}$/i.test(g.col) ? g.col : '#c9b08c', col2: /^#[0-9a-f]{6}$/i.test(g.col2) ? g.col2 : '', brk: /^#[0-9a-f]{6}$/i.test(g.brk) ? g.brk : '', b: /^#[0-9a-f]{6}$/i.test(g.b) ? g.b : '',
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
    measure, capacity, outerAt, innerAt, wallAt, curve, build, join, hours, maturity, firePot, compare, needs, judge, partsOf, pieces, lidOf, tolOf, ideal, lumpOf, pack, unpack, clean, merge, fmtMM };
  if (NODE) { module.exports = Rules; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__kilnRules = Rules;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('kiln.css');
  const ID = 'kiln', STORY_URL = './txt/widgets/kiln/kiln-story.js';
  const SV = d => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  // the tools, drawn for the bar
  const TOOLS = {
    open: ['Open', SV('<path d="M5 15c0 3 3 5 7 5s7-2 7-5V9"/><path d="M5 9v6"/><ellipse cx="12" cy="9" rx="7" ry="2.6"/><path d="M12 3.5v6.5"/>')],
    pull: ['Pull', SV('<path d="M8 20V8M16 20V8"/><path d="M5.5 10.5 8 8l2.5 2.5M13.5 10.5 16 8l2.5 2.5"/><path d="M5 20h14"/>')],
    shape: ['Shape', SV('<path d="M8 4c-3 4 3 8 0 16M16 4c3 4-3 8 0 16"/><path d="M4 12h2.5M17.5 12H20"/>')],
    rib: ['Rib', SV('<path d="M6 5c6-1 12 2 13 8 .5 3-2 6-5 6-5 0-7-5-8-14z"/><circle cx="13.5" cy="13" r="1.6"/>')],
    sponge: ['Sponge', SV('<path d="M5 9c0-3 3-4 7-4s7 1 7 4v5c0 3-3 5-7 5s-7-2-7-5z"/><circle cx="9.5" cy="10" r=".9"/><circle cx="14" cy="9.5" r=".9"/><circle cx="12" cy="13.5" r=".9"/><circle cx="15.5" cy="14" r=".7"/>')],
    needle: ['Needle', SV('<path d="M5 19 18 6"/><path d="M18 6c1-1 2-.5 1.5.5L18.5 8"/><path d="M3 12h4M17 18h4" stroke-dasharray="1.5 2"/>')],
    wire: ['Wire', SV('<path d="M3 15h18"/><rect x="2" y="11" width="3" height="8" rx="1.2"/><rect x="19" y="11" width="3" height="8" rx="1.2"/><path d="M8 15c1-4 7-4 8 0" opacity=".5"/>')]
  };
  const TOOL_KEYS = ['open', 'pull', 'shape', 'rib', 'sponge', 'needle', 'wire'];
  const BASE = { tools: ['open', 'pull', 'shape', 'wire'], clays: ['buff'], glazes: ['bare', 'clear'], kilns: ['electric'] };
  const ALL = { tools: TOOL_KEYS.concat(['section', 'caliper', 'tiles']), clays: Object.keys(CLAYS), glazes: Object.keys(GLAZES).filter(g => g !== 'ferry'), kilns: Object.keys(KILNS) };
  const SEASONS = ['', 'Thaw', 'Mud season', 'Blossom', 'High summer', 'Dog days', 'Harvest', 'The great firing'];
  const hex2 = c => hex(c || '#888888'), rgb = (a, f) => 'rgb(' + a.map(v => cl(Math.round(v * (f == null ? 1 : f)), 0, 255)).join(',') + ')';
  const mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const WHITE = [255, 255, 255];

  // ---------------------------------------------------------------------------
  // Drawing a pot: bands between the rings, each lit from the window on the left, the front
  // halves of their circles seen a little from above. o: { x, y (foot), k (px per mm), e, ph (turn),
  // st: 'wet' | 'dry' | 'fired', look, sec (cut half away), sway, seed }
  // ---------------------------------------------------------------------------
  function drawPot(g, p, o) {
    const clay = CLAYS[p.clay] || CLAYS.buff, dh = p.H / N, k = o.k, e = o.e == null ? 0.2 : o.e, L = o.st === 'fired' ? o.look : null;
    const ys = [], ro = [], ri = [], sw = [];
    for (let j = 0; j <= N; j++) {
      ys[j] = j * dh;
      ro[j] = j === 0 ? p.ro[0] : j === N ? p.ro[N - 1] : (p.ro[j - 1] + p.ro[j]) / 2;
      ri[j] = j === 0 ? p.ri[0] : j === N ? p.ri[N - 1] : (p.ri[j - 1] + p.ri[j]) / 2;
      sw[j] = o.sway ? o.sway * Math.pow(ys[j] / p.H, 1.5) : 0;
    }
    const op = opened(p), Y = j => o.y - ys[j] * k, X = j => o.x + sw[j];
    const bare = hex2(o.st === 'wet' ? clay.wet : o.st === 'dry' ? clay.dry : (L && L.body) || clay.ox);
    const c1 = L && !L.bare ? hex2(L.col) : bare, c2 = L && L.col2 ? hex2(L.col2) : c1, cb = L && L.brk ? hex2(L.brk) : c1;
    const gloss = o.st === 'wet' ? 0.18 + 0.5 * (p.w == null ? 0.5 : p.w) : o.st === 'dry' ? 0.03 : L ? L.gloss : 0.05;
    const run = L ? L.run || 0 : 0, foot = L && !L.bare ? 3.5 : 0;
    g.save();
    if (o.sec) { g.beginPath(); g.rect(0, 0, o.x, 99999); g.clip(); }
    for (let j = 0; j < N; j++) {
      const a = ro[j] * k, b = ro[j + 1] * k, y0 = Y(j) + 0.7, y1 = Y(j + 1), x0 = X(j), x1 = X(j + 1);
      const sl = (ro[j + 1] - ro[j]) / dh, lit = cl(1 - 0.3 * sl, 0.62, 1.25), u = (j + 0.5) / N;
      let c = c1;
      if (L && !L.bare) {
        const cv = j > 0 && j < N - 1 ? (ro[j + 1] - 2 * ro[j] + ro[j - 1]) / dh : 0;
        let pf = cl(0.35 + cv * 2.5 + (run ? (1 - u) * run / 14 : 0) - u * 0.25, 0, 1);
        c = mixA(c1, c2, pf);
        if (j >= N - 2 || cv < -0.12) c = mixA(c, cb, j >= N - 2 ? 0.7 : 0.4);
        if (ys[j] < foot) c = bare;
      }
      const rid = p.rd[j] * 0.09 * Math.sin(ys[j] / 3.6 * 6.283 + 0.7);
      const f = lit * (1 + rid), R = Math.max(a, b) + 0.5, gx = Math.min(x0, x1);
      const gr = g.createLinearGradient(gx - R, 0, gx + R, 0), hi = mixA(c, WHITE, cl(gloss * 0.55, 0, 0.6));
      gr.addColorStop(0, rgb(c, 0.4 * f)); gr.addColorStop(0.13, rgb(c, 0.72 * f)); gr.addColorStop(0.3, rgb(c, 1.02 * f));
      gr.addColorStop(0.37, rgb(hi, f)); gr.addColorStop(0.45, rgb(c, 0.98 * f)); gr.addColorStop(0.72, rgb(c, 0.7 * f)); gr.addColorStop(1, rgb(c, 0.36 * f));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x0 - a, y0); g.ellipse(x0, y0, Math.max(0.1, a), Math.max(0.1, a * e), 0, Math.PI, 0, true); g.lineTo(x1 + b, y1); g.ellipse(x1, y1, Math.max(0.1, b), Math.max(0.1, b * e), 0, 0, Math.PI, false); g.closePath(); g.fill();
    }
    // marks that turn with the wheel: specks, drips, ash
    const rr = K.rng('pot' + (o.seed || 0)), ph = o.ph || 0, spk = o.st === 'wet' ? clay.speck * 0.6 : (L ? L.speck : clay.speck);
    const nS = Math.round(10 + spk * 50);
    for (let i = 0; i < nS; i++) {
      const u = rr(), a0 = rr() * 6.283, sz = 0.5 + rr() * 1.3, th = a0 + ph, cs = Math.cos(th);
      if (cs < 0.12 || spk <= 0) continue;
      const j = Math.min(N - 1, Math.floor(u * N)), r = p.ro[j] * k;
      g.fillStyle = 'rgba(40,26,16,' + (0.45 * cs * Math.min(1, spk * 2)) + ')';
      g.beginPath(); g.arc(X(j) + r * Math.sin(th) * 0.98, Y(j) + r * e * cs * 0.98, sz * Math.max(0.6, k * 0.5), 0, 6.3); g.fill();
    }
    if (L && !L.bare && run > 0.4) {
      const nd = 9 + Math.round(run);
      for (let i = 0; i < nd; i++) {
        const a0 = rr() * 6.283, th = a0 + ph, cs = Math.cos(th); if (cs < 0.2) continue;
        const len = (run * (0.6 + rr() * 0.8)) * k, top = N - 2 - Math.floor(rr() * 6), r = p.ro[top] * k, x = X(top) + r * Math.sin(th), y = Y(top) + r * e * cs;
        const w = Math.max(1.2, k * (1.2 + rr() * 1.6)) * cs;
        g.fillStyle = rgb(mixA(c2, [0, 0, 0], 0.15), 1); g.globalAlpha = 0.75 * cs;
        g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.8, y + len * 0.7, x, y + len); g.quadraticCurveTo(x + w * 0.8, y + len * 0.7, x + w, y); g.closePath(); g.fill();
        g.globalAlpha = 0.5 * cs; g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - w * 0.25, y + len * 0.82, Math.max(0.8, w * 0.35), 0, 6.3); g.fill(); g.globalAlpha = 1;
      }
    }
    if (L && L.ash > 0.05) {
      const na = Math.round(L.ash * 70);
      for (let i = 0; i < na; i++) {
        const u = 0.25 + rr() * 0.75, a0 = -1.2 + rr() * 2.0, th = a0 + ph, cs = Math.cos(th); if (cs < 0.15) continue;
        const j = Math.min(N - 1, Math.floor(u * N)), r = p.ro[j] * k;
        g.fillStyle = 'rgba(' + (120 + rr() * 40 | 0) + ',' + (130 + rr() * 30 | 0) + ',60,' + (0.55 * cs * L.ash) + ')';
        g.beginPath(); g.ellipse(X(j) + r * Math.sin(th), Y(j) + r * e * cs, (1 + rr() * 2.4) * Math.max(0.6, k * 0.6), (0.8 + rr() * 1.6) * Math.max(0.6, k * 0.6), 0, 0, 6.3); g.fill();
      }
    }
    // a glaze that crawled, crackled or grew oil spots: drawn over the outline only
    if (L && !L.bare && (L.crawl > 0.05 || L.crackle > 0.05 || L.oil > 0.05 || L.crack)) {
      g.save(); outline(g, o.x, ro, ys, k, e, Y); g.clip();
      if (L.crackle > 0.05) {
        g.strokeStyle = 'rgba(40,30,20,' + (0.18 + L.crackle * 0.3) + ')'; g.lineWidth = 0.7;
        const n = Math.round(30 + L.crackle * 90), top = Y(N), H = p.H * k, W = p.ro.reduce((a, b) => Math.max(a, b)) * k;
        g.beginPath();
        for (let i = 0; i < n; i++) { let x = o.x + (rr() - 0.5) * 2 * W, y = top + rr() * H; g.moveTo(x, y); for (let s = 0; s < 3; s++) { x += (rr() - 0.5) * 12 * Math.max(0.5, k); y += (rr() - 0.3) * 10 * Math.max(0.5, k); g.lineTo(x, y); } }
        g.stroke();
      }
      if (L.crawl > 0.05) {
        const n = Math.round(L.crawl * 26), top = Y(N), H = p.H * k, W = p.ro.reduce((a, b) => Math.max(a, b)) * k;
        for (let i = 0; i < n; i++) { const x = o.x + (rr() - 0.5) * 1.7 * W, y = top + rr() * H * 0.95, rx = (2 + rr() * 6) * Math.max(0.6, k * 0.7), ry = rx * (0.5 + rr() * 0.4);
          g.fillStyle = rgb(bare, 0.88); g.beginPath(); g.ellipse(x, y, rx, ry, rr(), 0, 6.3); g.fill(); g.strokeStyle = rgb(mixA(c1, WHITE, 0.3), 1); g.lineWidth = Math.max(0.8, k * 0.5); g.stroke(); }
      }
      if (L.oil > 0.05) {
        const n = Math.round(L.oil * 90), top = Y(N), H = p.H * k, W = p.ro.reduce((a, b) => Math.max(a, b)) * k;
        for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(200,205,215,' + (0.3 + rr() * 0.5) + ')'; g.beginPath(); g.arc(o.x + (rr() - 0.5) * 1.8 * W, top + rr() * H * 0.9, (0.5 + rr()) * Math.max(0.6, k * 0.6), 0, 6.3); g.fill(); }
      }
      if (L.crack) {
        g.strokeStyle = 'rgba(25,15,10,.85)'; g.lineWidth = Math.max(1, k * 0.7);
        let x = o.x + p.ro[0] * k * 0.2, y = Y(0) - 2; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 9; s++) { x += (rr() - 0.5) * 7 * Math.max(0.6, k); y -= p.H * k / 12; g.lineTo(x, y); }
        g.stroke();
      }
      g.restore();
    }
    // the top: the lip and the hollow, or the lump's crown
    const top = N, a = ro[top] * k, yT = Y(top), xT = X(top);
    if (op) {
      const ai = Math.max(0.5, ri[top] * k);
      const lipC = L && !L.bare ? mixA(cb, WHITE, 0.1) : mixA(bare, WHITE, 0.12);
      g.fillStyle = rgb(lipC, 1.02); g.beginPath(); g.ellipse(xT, yT, a, a * e, 0, 0, 6.3); g.fill();
      g.save(); g.beginPath(); g.ellipse(xT, yT, ai, ai * e, 0, 0, 6.3); g.clip();
      const inC = L && !L.bare ? c2 : bare, gi = g.createLinearGradient(0, yT - ai * e, 0, yT + ai * e);
      gi.addColorStop(0, rgb(inC, 0.92)); gi.addColorStop(0.55, rgb(inC, 0.52)); gi.addColorStop(1, rgb(inC, 0.3));
      g.fillStyle = gi; g.fillRect(xT - ai - 2, yT - ai * e - 2, ai * 2 + 4, ai * e * 2 + 4);
      const jf = Math.min(N - 1, Math.ceil(p.fl / dh)), rf = Math.max(0, (p.ri[jf] || 0)) * k, yf = o.y - p.fl * k;
      if (rf > 1) { const gf = g.createRadialGradient(xT - rf * 0.3, yf - rf * e * 0.4, rf * 0.1, xT, yf, rf * 1.1); gf.addColorStop(0, rgb(inC, 0.95)); gf.addColorStop(1, rgb(inC, 0.55)); g.fillStyle = gf; g.beginPath(); g.ellipse(xT, yf, rf, rf * e, 0, 0, 6.3); g.fill(); }
      if (o.st === 'wet' && p.pool > 0.15 && rf > 1) { g.fillStyle = 'rgba(150,120,95,' + Math.min(0.75, p.pool) + ')'; g.beginPath(); g.ellipse(xT, yf, rf * 0.8, rf * e * 0.8, 0, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,' + Math.min(0.35, p.pool * 0.5) + ')'; g.beginPath(); g.ellipse(xT - rf * 0.25, yf - rf * e * 0.2, rf * 0.25, rf * e * 0.15, 0, 0, 6.3); g.fill(); }
      g.restore();
      g.strokeStyle = rgb(lipC, 0.55); g.lineWidth = 1; g.beginPath(); g.ellipse(xT, yT, ai, ai * e, 0, 0, 6.3); g.stroke();
    } else {
      const gt = g.createRadialGradient(xT - a * 0.35, yT - a * e * 0.5, a * 0.05, xT, yT, a);
      gt.addColorStop(0, rgb(mixA(bare, WHITE, gloss * 0.4), 1.12)); gt.addColorStop(1, rgb(bare, 0.85));
      g.fillStyle = gt; g.beginPath(); g.ellipse(xT, yT, a, a * e, 0, 0, 6.3); g.fill();
    }
    g.restore();
    if (o.sec) section(g, p, o, ys, ro, ri, Y, bare);
  }
  // the outline of the pot (front view, both sides), for clipping
  function outline(g, x, ro, ys, k, e, Y) {
    g.beginPath(); g.moveTo(x - ro[0] * k, Y(0));
    g.ellipse(x, Y(0), ro[0] * k, ro[0] * k * e, 0, Math.PI, 0, true);
    for (let j = 1; j <= N; j++) g.lineTo(x + ro[j] * k, Y(j));
    g.ellipse(x, Y(N), ro[N] * k, ro[N] * k * e, 0, 0, Math.PI, true);
    for (let j = N - 1; j >= 0; j--) g.lineTo(x - ro[j] * k, Y(j));
    g.closePath();
  }
  // the right half cut away: the wall in section, the inside behind
  function section(g, p, o, ys, ro, ri, Y, bare) {
    const k = o.k, x = o.x, op = opened(p), dh = p.H / N, jf = op ? Math.min(N, Math.ceil(p.fl / dh)) : N, yF = o.y - p.fl * k;
    if (op) {
      const gi = g.createLinearGradient(x, 0, x + ro[jf] * k, 0); gi.addColorStop(0, rgb(bare, 0.42)); gi.addColorStop(1, rgb(bare, 0.7));
      g.fillStyle = gi; g.beginPath(); g.moveTo(x, yF);
      for (let j = jf; j <= N; j++) g.lineTo(x + ri[j] * k, Y(j));
      g.lineTo(x, Y(N)); g.closePath(); g.fill();
    }
    const cut = mixA(bare, [236, 222, 200], 0.38);
    g.fillStyle = rgb(cut, 1); g.strokeStyle = rgb(bare, 0.45); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, Y(0));
    for (let j = 0; j <= N; j++) g.lineTo(x + ro[j] * k, Y(j));
    if (op) { for (let j = N; j >= jf; j--) g.lineTo(x + ri[j] * k, Y(j)); g.lineTo(x + ri[jf] * k, yF); g.lineTo(x, yF); }
    else g.lineTo(x, Y(N));
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(60,40,25,.35)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, Y(0)); g.lineTo(x, Y(N) - 8); g.stroke(); g.setLineDash([]);
  }

  // ---------------------------------------------------------------------------
  // A face, flat shapes: look = { skin, hair, hs (style), shirt, glasses, beard, hat, ear, freckles, age }
  // mood: 1 glad, 0 even, -1 sorry
  // ---------------------------------------------------------------------------
  function face(g, L, mood, x, y, s) {
    if (!L) return;
    if (L.pair) { face(g, L.pair[0], mood, x - s * 0.22, y + s * 0.04, s * 0.78); face(g, L.pair[1], mood, x + s * 0.24, y + s * 0.06, s * 0.76); return; }
    const u = s / 100, skin = L.skin || '#d9a77f', hair = L.hair || '#3a2a20', P = (a, b) => [x + a * u, y + b * u];
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // shoulders
    g.fillStyle = L.shirt || '#4a5a6a'; g.beginPath(); g.moveTo(...P(-46, 100)); g.quadraticCurveTo(...P(-44, 64), ...P(-14, 60)); g.lineTo(...P(14, 60)); g.quadraticCurveTo(...P(44, 64), ...P(46, 100)); g.closePath(); g.fill();
    if (L.collar) { g.fillStyle = L.collar; g.beginPath(); g.moveTo(...P(-12, 60)); g.lineTo(...P(0, 76)); g.lineTo(...P(12, 60)); g.closePath(); g.fill(); }
    g.fillStyle = skin; g.fillRect(x - 8 * u, y + 44 * u, 16 * u, 18 * u);
    // hair behind
    g.fillStyle = hair;
    if (L.hs === 'long') { g.beginPath(); g.ellipse(x, y + 18 * u, 33 * u, 40 * u, 0, 0, 6.3); g.fill(); }
    if (L.hs === 'bun') { g.beginPath(); g.arc(x, y - 30 * u, 12 * u, 0, 6.3); g.fill(); }
    if (L.hs === 'pig') { g.beginPath(); g.ellipse(x - 30 * u, y + 14 * u, 8 * u, 15 * u, 0.3, 0, 6.3); g.ellipse(x + 30 * u, y + 14 * u, 8 * u, 15 * u, -0.3, 0, 6.3); g.fill(); }
    // head and ears
    g.fillStyle = skin; g.beginPath(); g.ellipse(x - 27 * u, y + 6 * u, 6 * u, 8 * u, 0, 0, 6.3); g.ellipse(x + 27 * u, y + 6 * u, 6 * u, 8 * u, 0, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(x, y + 2 * u, 27 * u, 33 * u, 0, 0, 6.3); g.fill();
    if (L.ear) { g.fillStyle = L.ear; g.beginPath(); g.arc(x - 27 * u, y + 15 * u, 2.4 * u, 0, 6.3); g.arc(x + 27 * u, y + 15 * u, 2.4 * u, 0, 6.3); g.fill(); }
    // hair in front
    g.fillStyle = hair; g.beginPath();
    if (L.hs === 'bald') { g.ellipse(x - 24 * u, y - 4 * u, 5 * u, 10 * u, 0.2, 0, 6.3); g.ellipse(x + 24 * u, y - 4 * u, 5 * u, 10 * u, -0.2, 0, 6.3); }
    else if (L.hs === 'buzz') { g.ellipse(x, y - 14 * u, 27 * u, 20 * u, 0, Math.PI, 0); }
    else if (L.hs === 'curly') { for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; g.moveTo(x + Math.cos(a) * 28 * u, y - 6 * u + Math.sin(a) * 30 * u); g.arc(x + Math.cos(a) * 28 * u, y - 6 * u + Math.sin(a) * 30 * u, 11 * u, 0, 6.3); } g.ellipse(x, y - 18 * u, 26 * u, 16 * u, 0, 0, 6.3); }
    else { g.moveTo(x - 29 * u, y + (L.hs === 'long' || L.hs === 'bob' || L.hs === 'pig' ? 14 : 0) * u); g.quadraticCurveTo(x - 30 * u, y - 36 * u, x, y - 34 * u); g.quadraticCurveTo(x + 32 * u, y - 36 * u, x + 29 * u, y + (L.hs === 'long' || L.hs === 'bob' ? 14 : -2) * u);
      g.quadraticCurveTo(x + 20 * u, y - 18 * u, x + (L.hs === 'side' ? -6 : 4) * u, y - 20 * u); g.quadraticCurveTo(x - 18 * u, y - 18 * u, x - 29 * u, y + (L.hs === 'long' || L.hs === 'bob' || L.hs === 'pig' ? 14 : 0) * u); }
    g.fill();
    if (L.hat) { g.fillStyle = L.hat; g.beginPath(); g.ellipse(x, y - 18 * u, 30 * u, 20 * u, 0, Math.PI, 0); g.fill(); g.fillRect(x - 31 * u, y - 20 * u, 62 * u, 7 * u); }
    // face
    const ink = '#2a1d16';
    g.fillStyle = ink; g.beginPath(); g.arc(x - 10 * u, y + 2 * u, 2.6 * u, 0, 6.3); g.arc(x + 10 * u, y + 2 * u, 2.6 * u, 0, 6.3); g.fill();
    g.strokeStyle = L.brow || hair; g.lineWidth = 2.6 * u;
    const bt = mood < 0 ? 3 : mood > 0 ? -1.5 : 0;
    g.beginPath(); g.moveTo(x - 16 * u, y - 7 * u + bt * u); g.lineTo(x - 5 * u, y - 8 * u - bt * u * 0.4); g.moveTo(x + 5 * u, y - 8 * u - bt * u * 0.4); g.lineTo(x + 16 * u, y - 7 * u + bt * u); g.stroke();
    g.strokeStyle = 'rgba(60,30,20,.45)'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(x + 1 * u, y + 6 * u); g.lineTo(x - 2 * u, y + 15 * u); g.lineTo(x + 2 * u, y + 16 * u); g.stroke();
    if (L.freckles) { g.fillStyle = 'rgba(150,80,40,.5)'; [[-14, 12], [-10, 14], [-17, 15], [14, 12], [10, 14], [17, 15]].forEach(q => { g.beginPath(); g.arc(x + q[0] * u, y + q[1] * u, 1.1 * u, 0, 6.3); g.fill(); }); }
    if (L.cheek) { g.fillStyle = 'rgba(220,110,100,.25)'; g.beginPath(); g.arc(x - 16 * u, y + 15 * u, 5 * u, 0, 6.3); g.arc(x + 16 * u, y + 15 * u, 5 * u, 0, 6.3); g.fill(); }
    if (L.beard) { g.fillStyle = L.beard; g.beginPath(); if (L.bs === 'full') { g.moveTo(x - 26 * u, y + 6 * u); g.quadraticCurveTo(x - 24 * u, y + 46 * u, x, y + 46 * u); g.quadraticCurveTo(x + 24 * u, y + 46 * u, x + 26 * u, y + 6 * u); g.quadraticCurveTo(x + 14 * u, y + 30 * u, x, y + 27 * u); g.quadraticCurveTo(x - 14 * u, y + 30 * u, x - 26 * u, y + 6 * u); } else { g.ellipse(x, y + 21 * u, 12 * u, 4 * u, 0, 0, 6.3); } g.fill(); }
    g.strokeStyle = ink; g.lineWidth = 2.4 * u; g.beginPath();
    const my = y + 24 * u;
    if (mood > 0) { g.moveTo(x - 9 * u, my - 2 * u); g.quadraticCurveTo(x, my + 7 * u, x + 9 * u, my - 2 * u); }
    else if (mood < 0) { g.moveTo(x - 8 * u, my + 3 * u); g.quadraticCurveTo(x, my - 3 * u, x + 8 * u, my + 3 * u); }
    else { g.moveTo(x - 7 * u, my + 1 * u); g.lineTo(x + 7 * u, my + 1 * u); }
    g.stroke();
    if (L.glasses) { g.strokeStyle = L.glasses; g.lineWidth = 2 * u; g.beginPath(); if (L.gs === 'sq') { g.rect(x - 18 * u, y - 4 * u, 14 * u, 11 * u); g.rect(x + 4 * u, y - 4 * u, 14 * u, 11 * u); } else { g.arc(x - 10 * u, y + 2 * u, 8 * u, 0, 6.3); g.moveTo(x + 18 * u, y + 2 * u); g.arc(x + 10 * u, y + 2 * u, 8 * u, 0, 6.3); } g.moveTo(x - 3 * u, y + 1 * u); g.lineTo(x + 3 * u, y + 1 * u); g.stroke(); }
    g.restore();
  }
  // ---------------------------------------------------------------------------
  // The customer's sketch: pencil on paper, with measures
  // ---------------------------------------------------------------------------
  const HAND = "'Segoe Print','Bradley Hand','Marker Felt','Noteworthy','Comic Sans MS',cursive";
  function drawSketch(g, w, h, o, opt) {
    opt = opt || {};
    const fmt = opt.unit || ((v) => Math.round(v) + ' mm'), big = w > 200, r = K.rng('sk' + (o.id || o.name || ''));
    g.fillStyle = '#f4ecd9'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,130,170,.16)'; g.lineWidth = 1;
    for (let y = 14; y < h; y += big ? 18 : 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(200,90,80,.22)'; g.beginPath(); g.moveTo(big ? 26 : 9, 0); g.lineTo(big ? 26 : 9, h); g.stroke();
    if (!o.t) return;
    const parts = opt.piece != null ? [pieces(o)[opt.piece]] : null, t = parts ? parts[0].t : o.t, lid = !parts && o.lid ? lidOf(o) : null;
    const R = curve(t.r), maxR = Math.max.apply(null, t.r.concat(lid ? lid.r : [])), nic = o.need && o.need.niche;
    const Ht = t.h + (lid ? lid.h * 0.75 + 6 : 0), nh = nic ? o.nicheH : 0;
    const nLines = big ? Math.min(3, sketchNotes(o, fmt).length) : 0;
    const padL = big ? 34 : 8, padR = big ? 64 : 10, padT = big ? 42 + nLines * 16 : 10, padB = big ? 58 : 10;
    const k = Math.min((w - padL - padR) / ((nic ? Math.max.apply(null, nic) + nh * 0.1 + 8 : maxR) * 2), (h - padT - padB) / Math.max(Ht, nh + 8));
    const cx = padL + (w - padL - padR) / 2, base = h - padB;
    const pen = (wd, a) => { g.strokeStyle = 'rgba(58,46,38,' + (a || 0.85) + ')'; g.lineWidth = wd; g.lineCap = 'round'; g.lineJoin = 'round'; };
    const line = (f, n, jit) => { for (let pass = 0; pass < 2; pass++) { g.beginPath(); for (let i = 0; i <= n; i++) { const q = f(i / n); g[i ? 'lineTo' : 'moveTo'](q[0] + (r() - 0.5) * jit, q[1] + (r() - 0.5) * jit); } g.stroke(); } };
    if (nic) {      // the crooked wall: bricks around an arched niche
      const E = curve(nic), lean = u => u * nh * 0.1, L = u => E(u) - lean(u), Rr = u => E(u) + lean(u);
      g.fillStyle = 'rgba(170,90,70,.18)'; g.fillRect(0, base - nh * k - 26, w, nh * k + 26);
      g.strokeStyle = 'rgba(150,80,60,.35)'; g.lineWidth = 1;
      for (let y = base, row = 0; y > base - nh * k - 26; y -= 10, row++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = row % 2 * 12; x < w; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 10); g.stroke(); } }
      g.fillStyle = '#f4ecd9'; g.beginPath(); g.moveTo(cx - L(0) * k, base);
      for (let i = 0; i <= 20; i++) g.lineTo(cx - L(i / 20) * k, base - i / 20 * nh * k);
      for (let i = 20; i >= 0; i--) g.lineTo(cx + Rr(i / 20) * k, base - i / 20 * nh * k);
      g.closePath(); g.fill(); pen(1.6, 0.6); g.stroke();
    }
    pen(big ? 1.6 : 1.1);
    const shard = t.shards || o.t.shards, vis = u => !shard || shard.some(s => u >= s[0] - 0.001 && u <= s[1] + 0.001);
    const side = sd => line(u => [cx + sd * R(u) * k, base - u * t.h * k], 40, 0.8);
    if (!shard) { side(-1); side(1); }
    else {
      shard.forEach(s => {
        for (const sd of [-1, 1]) {
          g.fillStyle = 'rgba(160,110,80,.35)'; g.beginPath();
          for (let i = 0; i <= 10; i++) { const u = s[0] + (s[1] - s[0]) * i / 10; g.lineTo(cx + sd * R(u) * k, base - u * t.h * k); }
          for (let i = 10; i >= 0; i--) { const u = s[0] + (s[1] - s[0]) * i / 10; g.lineTo(cx + sd * (R(u) - 6 - r() * 3) * k, base - u * t.h * k); }
          g.closePath(); g.fill(); pen(big ? 1.8 : 1.2); g.stroke();
        }
      });
      g.setLineDash([2, 5]); pen(1, 0.35); side(-1); side(1); g.setLineDash([]);
    }
    pen(big ? 1.4 : 1); g.beginPath(); g.moveTo(cx - R(0) * k, base); g.lineTo(cx + R(0) * k, base); g.stroke();
    g.beginPath(); g.ellipse(cx, base - t.h * k, R(1) * k, R(1) * k * 0.16, 0, 0, 6.3); if (vis(1)) g.stroke();
    if (lid) {     // the lid on top, turned over
      const Rl = curve(lid.r), y0 = base - t.h * k + 4;
      pen(big ? 1.4 : 1);
      line(u => { const a = -1 + 2 * u, rr2 = Rl(1 - Math.abs(a) * 0 ) ; return [cx + a * Rl(1) * k, y0 - (1 - Math.pow(Math.abs(a), 2.2)) * lid.h * 0.75 * k]; }, 30, 0.6);
      g.beginPath(); g.arc(cx, y0 - lid.h * 0.75 * k - 4, big ? 5 : 2.5, Math.PI, 0); g.stroke();
    }
    if (o.join && !parts) { g.setLineDash([5, 4]); pen(1, 0.55); const y = base - o.join * t.h * k; g.beginPath(); g.moveTo(cx - R(o.join) * k - 8, y); g.lineTo(cx + R(o.join) * k + 8, y); g.stroke(); g.setLineDash([]); }
    if (o.need && o.need.inner && !parts) {
      const [d, ih] = o.need.inner; g.setLineDash([3, 3]); pen(1, 0.6);
      g.strokeRect(cx - d / 2 * k * 0.9, base - (o.t.floor ? o.t.floor[0] : 6) * k - ih * k, d * k * 0.9, ih * k); g.setLineDash([]);
      g.beginPath(); g.arc(cx, base - (o.t.floor ? o.t.floor[0] : 6) * k - ih * k - 10, big ? 10 : 4, 0, 6.3); g.stroke();
    }
    if (!big) return;
    // measures
    g.font = '600 13px ' + HAND; g.fillStyle = '#3a2e26'; g.textBaseline = 'middle';
    const arrow = (x0, y0, x1, y1) => { pen(1, 0.6); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); [[x0, y0, a + Math.PI], [x1, y1, a]].forEach(q => { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] - Math.cos(q[2] - 0.4) * 6, q[1] - Math.sin(q[2] - 0.4) * 6); g.moveTo(q[0], q[1]); g.lineTo(q[0] - Math.cos(q[2] + 0.4) * 6, q[1] - Math.sin(q[2] + 0.4) * 6); g.stroke(); }); };
    const xr = cx + Math.max(maxR, nic ? 0 : 0) * k + 16;
    if (!nic) { arrow(xr, base, xr, base - t.h * k); g.textAlign = 'left'; g.fillText(fmt(t.h), xr + 6, base - t.h * k / 2); }
    else { const xn = cx + (Math.max.apply(null, nic) + nh * 0.1) * k + 10; arrow(xn, base, xn, base - nh * k); g.textAlign = 'left'; g.fillText(fmt(nh), xn + 5, base - nh * k / 2); }
    g.textAlign = 'center';
    if (!nic && vis(1)) { const yy = base - t.h * k - (lid ? lid.h * 0.75 * k + 22 : 16); arrow(cx - R(1) * k, yy, cx + R(1) * k, yy); g.fillText(fmt(R(1) * 2), cx, yy - 11); }
    let mu = 0, mr = 0; for (let u = 0; u <= 1; u += 0.02) if (R(u) > mr) { mr = R(u); mu = u; }
    if (!nic && mr - R(1) > 5 && mr - R(0) > 3 && vis(mu)) { const yy = base - mu * t.h * k; pen(1, 0.35); g.setLineDash([2, 3]); g.beginPath(); g.moveTo(cx - mr * k, yy); g.lineTo(cx + mr * k, yy); g.stroke(); g.setLineDash([]); g.fillText(fmt(mr * 2), cx, yy - 10); }
    if (!nic && vis(0)) { const yy = base + 14; arrow(cx - R(0) * k, yy, cx + R(0) * k, yy); g.fillText(fmt(R(0) * 2), cx, yy + 13); }
    // the wish, in a line
    const notes = sketchNotes(o, fmt);
    g.textAlign = 'left'; g.font = '600 13px ' + HAND; g.fillStyle = '#5a3a2a';
    g.font = '600 12px ' + HAND; notes.slice(0, 3).forEach((n, i) => { let t = n; while (t.length > 4 && g.measureText(t).width > w - 20) t = t.slice(0, -2); g.fillText(t === n ? n : t.slice(0, -1) + '…', 10, 12 + i * 16); });
  }
  function sketchNotes(o, fmt) {
    const q = o.need || {}, out = [];
    if ((o.n || 1) > 1) out.push('× ' + o.n + ', all alike');
    if (o.lid) out.push('with a lid that fits');
    if (o.join) out.push('thrown in two parts');
    if (q.cap) out.push('holds ' + K.num(q.cap[0] / 1000, 2) + ' l');
    if (q.inner) out.push('inside: ' + fmt(q.inner[0]) + ' wide, ' + fmt(q.inner[1]) + ' deep');
    if (q.glaze) out.push(q.glaze.map(x => GLAZES[x].name.toLowerCase()).join(' or ') + (q.tag === 'red' ? ', red' : q.tag === 'green' ? ', green' : ''));
    if (q.crackle) out.push('crackled');
    if (q.oil) out.push('with oil spots');
    if (q.run) out.push('drips, ' + fmt(q.run) + ' or so');
    if (q.ash) out.push('ash from the fire');
    if (q.bare) out.push('no glaze');
    if (q.trans) out.push('light shows through');
    if (o.parts && !o.join) out.push(o.parts.length + ' sizes');
    return out;
  }

  // ---------------------------------------------------------------------------
  // The workshop behind the wheel, kept in a picture until the size changes
  // ---------------------------------------------------------------------------
  function workshop(g, w, h, shelf) {
    const r = K.rng('shop');
    let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9c8aa'); gr.addColorStop(0.7, '#c8b291'); gr.addColorStop(1, '#a8916f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (r() < 0.6 ? '255,250,240' : '120,90,60') + ',' + (0.015 + r() * 0.025) + ')'; g.beginPath(); g.arc(r() * w, r() * h * 0.8, 1 + r() * 5, 0, 6.3); g.fill(); }
    // the north window
    const wx = w * 0.05, wy = h * 0.06, ww = Math.min(w * 0.3, 230), wh = Math.min(h * 0.34, 230);
    g.fillStyle = 'rgba(240,246,248,.13)'; g.beginPath(); g.moveTo(wx + ww * 0.2, wy + wh); g.lineTo(wx + ww, wy + wh); g.lineTo(wx + ww + w * 0.45, h); g.lineTo(wx + w * 0.12, h); g.closePath(); g.fill();
    g.fillStyle = '#6b563f'; g.fillRect(wx - 7, wy - 7, ww + 14, wh + 14);
    gr = g.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh); gr.addColorStop(0, '#eef4f5'); gr.addColorStop(1, '#a9c1cc');
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = 'rgba(120,140,120,.35)'; g.beginPath(); g.moveTo(wx, wy + wh * 0.78); for (let x = 0; x <= ww; x += 6) g.lineTo(wx + x, wy + wh * (0.72 + 0.06 * Math.sin(x * 0.05) + r() * 0.03)); g.lineTo(wx + ww, wy + wh); g.lineTo(wx, wy + wh); g.fill();
    g.fillStyle = '#7a644a'; g.fillRect(wx + ww / 2 - 2.5, wy, 5, wh); g.fillRect(wx, wy + wh / 2 - 2.5, ww, 5);
    g.fillStyle = '#8a7356'; g.fillRect(wx - 12, wy + wh + 7, ww + 24, 7);
    // shelves with pots drying and fired
    const sx = w * 0.62, sw2 = w * 0.36;
    [0.13, 0.3].forEach((fy, n) => {
      const y = h * fy + 40;
      g.fillStyle = '#7d6145'; g.fillRect(sx, y, sw2, 7); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(sx, y + 7, sw2, 4);
      g.fillStyle = '#5f4936'; g.fillRect(sx + 12, y + 7, 5, 14); g.fillRect(sx + sw2 - 17, y + 7, 5, 14);
      const list = shelf.slice(n * 5, n * 5 + 5);
      list.forEach((q, i) => { const k = Math.min(0.34, 36 / Math.max(30, q.p.H)); drawPot(g, q.p, { x: sx + 22 + i * (sw2 - 30) / 5, y: y, k, e: 0.18, st: q.st, look: q.look, seed: i + n * 7 }); });
    });
    // floor
    const fy = h * 0.8;
    gr = g.createLinearGradient(0, fy, 0, h); gr.addColorStop(0, '#8d8172'); gr.addColorStop(1, '#6f6457');
    g.fillStyle = gr; g.fillRect(0, fy, w, h - fy);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, fy, w, 3);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,120,95,' + (0.15 + r() * 0.2) + ')'; g.beginPath(); g.ellipse(r() * w, fy + r() * (h - fy), 2 + r() * 8, 1 + r() * 3, 0, 0, 6.3); g.fill(); }
  }
  // the wheel: frame, splash pan, the turning head with slip on it
  function wheel(g, x, y, R, ph, wet) {
    const e = 0.2;
    g.fillStyle = '#3a3633'; g.beginPath(); g.moveTo(x - R * 1.25, y + R * 0.3); g.lineTo(x + R * 1.25, y + R * 0.3); g.lineTo(x + R * 1.1, y + R * 1.2); g.lineTo(x - R * 1.1, y + R * 1.2); g.closePath(); g.fill();
    let gr = g.createLinearGradient(x - R * 1.4, 0, x + R * 1.4, 0); gr.addColorStop(0, '#5c5852'); gr.addColorStop(0.35, '#8c877e'); gr.addColorStop(1, '#4a4641');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + 10, R * 1.38, R * 1.38 * e + 10, 0, 0, 6.3); g.fill();
    g.fillStyle = '#5b4f44'; g.beginPath(); g.ellipse(x, y + 4, R * 1.28, R * 1.28 * e, 0, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(140,110,85,.55)'; g.beginPath(); g.ellipse(x, y + 5, R * 1.22, R * 1.22 * e * 0.9, 0, 0, 6.3); g.fill();
    g.fillStyle = '#2f2b28'; g.beginPath(); g.ellipse(x, y + 5, R, R * e, 0, 0, 6.3); g.fill();
    gr = g.createLinearGradient(x - R, 0, x + R, 0); gr.addColorStop(0, '#8a8580'); gr.addColorStop(0.35, '#d5d0c8'); gr.addColorStop(0.55, '#a6a19a'); gr.addColorStop(1, '#6e6a65');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, R, R * e, 0, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(120,92,70,' + (0.35 + wet * 0.3) + ')'; g.beginPath(); g.ellipse(x, y, R * 0.95, R * e * 0.95, 0, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const a = ph * 1 + i * 1.256, rr = R * (0.45 + 0.1 * (i % 3)); g.beginPath(); g.ellipse(x, y, rr, rr * e, 0, a, a + 0.6); g.stroke(); }
  }

  // ---------------------------------------------------------------------------
  // The kiln, open: shelves and places. → the places on screen [{ x, y, w, h }]
  // ---------------------------------------------------------------------------
  function kilnScene(g, w, h, kn, glow, door) {
    const kiln = KILNS[kn], n = kiln.spots.length, cols = 2, rows = n / cols;
    g.fillStyle = '#2d2622'; g.fillRect(0, 0, w, h);
    const r = K.rng('brick' + kn);
    for (let y = 0, row = 0; y < h; y += 18, row++) for (let x = (row % 2) * -20; x < w; x += 40) { const t = 0.75 + r() * 0.3; g.fillStyle = rgb([120, 62, 44], t * 0.55); g.fillRect(x + 1, y + 1, 38, 16); }
    const mw = Math.min(w * 0.88, h * 1.1), mh = Math.min(h * 0.84, mw * (rows > 3 ? 1.5 : 1.25)), mx = (w - mw) / 2, my = (h - mh) / 2 + 4;
    // body
    g.fillStyle = kn === 'electric' ? '#8d9196' : '#7a4632';
    if (kn === 'electric') K.rr(g, mx - 14, my - 14, mw + 28, mh + 28, 10); else { g.beginPath(); g.moveTo(mx - 16, my + mh + 14); g.lineTo(mx - 16, my + mh * 0.15); g.quadraticCurveTo(mx + mw / 2, my - mh * 0.22, mx + mw + 16, my + mh * 0.15); g.lineTo(mx + mw + 16, my + mh + 14); g.closePath(); }
    g.fill();
    // chamber
    const hot = cl(glow, 0, 1), gc = glow > 0.02 ? mixA([60, 40, 32], [255, 170, 70], hot) : [64, 50, 42];
    let gr = g.createRadialGradient(mx + mw / 2, my + mh * 0.55, 10, mx + mw / 2, my + mh / 2, mw * 0.7);
    gr.addColorStop(0, rgb(mixA(gc, WHITE, hot * 0.35), 1)); gr.addColorStop(1, rgb(gc, 0.55));
    g.fillStyle = gr;
    if (kn === 'electric') g.fillRect(mx, my, mw, mh); else { g.beginPath(); g.moveTo(mx, my + mh); g.lineTo(mx, my + mh * 0.18); g.quadraticCurveTo(mx + mw / 2, my - mh * 0.12, mx + mw, my + mh * 0.18); g.lineTo(mx + mw, my + mh); g.closePath(); g.fill(); }
    if (kn === 'electric') { g.strokeStyle = 'rgba(' + Math.round(150 + hot * 105) + ',' + Math.round(110 + hot * 60) + ',90,' + (0.3 + hot * 0.6) + ')'; g.lineWidth = 1.6; for (let y = my + mh / 8; y < my + mh; y += mh / 4) { g.beginPath(); for (let x = mx + 3; x <= mx + mw - 3; x += 2) g.lineTo(x, y + Math.sin(x * 0.9) * 1.6); g.stroke(); } }
    if (kn === 'wood') { g.fillStyle = 'rgba(255,140,40,' + (0.18 + hot * 0.5) + ')'; g.beginPath(); g.ellipse(mx + 8, my + mh * 0.7, 14, mh * 0.25, 0, 0, 6.3); g.fill(); }
    // shelves and posts
    const spots = [], top = my + mh * (kn === 'electric' ? 0.04 : 0.2), sh = (my + mh - top) / rows;
    for (let i = 0; i < rows; i++) {
      const y = top + sh * (i + 1) - 4;
      g.fillStyle = '#9a948c'; g.fillRect(mx + 6, y, mw - 12, 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(mx + 6, y + 6, mw - 12, 3);
      g.fillStyle = '#8a837a'; if (i) { g.fillRect(mx + 16, y - sh + 10, 7, sh - 10); g.fillRect(mx + mw - 23, y - sh + 10, 7, sh - 10); }
      for (let c = 0; c < cols; c++) spots.push({ x: mx + 14 + c * (mw - 28) / cols, y: y - sh + 10, w: (mw - 28) / cols, h: sh - 10, base: y });
    }
    if (door > 0) {        // the door, swung toward us
      const dw = (mw + 28) * door, dx = mx - 14, dy = my - 14, dh2 = mh + 28, gl = cl(glow, 0, 1), now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
      if (gl > 0.02 && door > 0.95) { g.strokeStyle = 'rgba(255,' + Math.round(120 + gl * 100) + ',40,' + (0.25 + gl * 0.6) + ')'; g.lineWidth = 3 + gl * 4; g.strokeRect(dx, dy, dw, dh2); }
      let gd = g.createLinearGradient(dx, 0, dx + dw, 0);
      if (kn === 'electric') { gd.addColorStop(0, '#9aa0a6'); gd.addColorStop(0.4, '#c3c7cb'); gd.addColorStop(1, '#7c8187'); } else { gd.addColorStop(0, '#6a3c2a'); gd.addColorStop(0.5, '#86503a'); gd.addColorStop(1, '#5a3022'); }
      g.fillStyle = gd; g.fillRect(dx, dy, dw, dh2);
      if (kn === 'electric') { g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 1; i < 4; i++) g.fillRect(dx + 8, dy + dh2 * i / 4, dw - 16, 3); g.fillStyle = '#5a5f66'; [[0.08, 0.2], [0.08, 0.8]].forEach(q => g.fillRect(dx + dw * q[0] - 4, dy + dh2 * q[1] - 14, 8, 28)); g.fillStyle = '#3a3f46'; g.fillRect(dx + dw - 22, dy + dh2 * 0.46, 10, 40); }
      else { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let y = dy + 16, row = 0; y < dy + dh2; y += 16, row++) { g.beginPath(); g.moveTo(dx, y); g.lineTo(dx + dw, y); g.stroke(); for (let x = dx + (row % 2) * 18; x < dx + dw; x += 36) { g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y); g.stroke(); } } }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(dx + dw - 6, dy, 6, dh2);
      if (door > 0.6) {
        const px = dx + dw * 0.5, py = my + mh * 0.45;
        g.fillStyle = '#222'; g.beginPath(); g.arc(px, py, 10, 0, 6.3); g.fill();
        if (gl > 0.02) { const rg = g.createRadialGradient(px, py, 1, px, py, 40 * gl + 8); rg.addColorStop(0, 'rgba(255,200,120,' + gl * 0.5 + ')'); rg.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = rg; g.beginPath(); g.arc(px, py, 40 * gl + 8, 0, 6.3); g.fill(); }
        g.fillStyle = rgb(mixA([60, 14, 0], [255, 230, 160], gl), 1); g.globalAlpha = 0.3 + gl * 0.7; g.beginPath(); g.arc(px, py, 7, 0, 6.3); g.fill(); g.globalAlpha = 1;
        if (kn !== 'electric' && gl > 0.02) {          // the flames under the door
          const n = kn === 'gas' ? 4 : 1;
          for (let i = 0; i < n; i++) {
            const fx = kn === 'gas' ? dx + dw * (0.2 + i * 0.2) : dx + dw * 0.5, fy = dy + dh2 + 4, fw = kn === 'gas' ? 9 : 34, fh = (kn === 'gas' ? 22 : 40) * (0.6 + gl * 0.6) * (1 + 0.15 * Math.sin(now * 9 + i * 2));
            const fg = g.createLinearGradient(0, fy, 0, fy - fh); fg.addColorStop(0, kn === 'gas' ? 'rgba(90,140,255,.95)' : 'rgba(255,190,80,.95)'); fg.addColorStop(0.5, 'rgba(255,150,50,.8)'); fg.addColorStop(1, 'rgba(255,90,20,0)');
            g.fillStyle = fg; g.beginPath(); g.moveTo(fx - fw, fy); g.quadraticCurveTo(fx - fw * 0.6, fy - fh * 0.6, fx + Math.sin(now * 7 + i) * fw * 0.3, fy - fh); g.quadraticCurveTo(fx + fw * 0.6, fy - fh * 0.6, fx + fw, fy); g.closePath(); g.fill();
          }
        }
      }
    }
    return spots;
  }
  // glow of hot clay by temperature (°C)
  const heat = T => (T < 550 ? [0, 0, 0, 0] : T < 800 ? [150, 20, 0, (T - 550) / 250 * 0.6] : T < 1000 ? [220, 70, 10, 0.6 + (T - 800) / 200 * 0.25] : [255, 150 + Math.min(80, (T - 1000) * 0.4), 60 + Math.min(120, (T - 1000) * 0.5), 0.85 + Math.min(0.15, (T - 1000) / 2000)]);
  // ---------------------------------------------------------------------------
  // Sound made here: the wheel's hum, wet clay, the fire. Off with the panel's sound.
  // ---------------------------------------------------------------------------
  function engine(F, P) {
    let ac = null, noise = null, hum = null, roar = null;
    const ok = () => F.soundOn && P.amb;
    const ctx = () => { if (!ac) ac = K.audio && K.audio(); return ac; };
    const buf = a => { if (noise) return noise; noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; } return noise; };
    function loop(f, q, type) { const a = ctx(); if (!a) return null; const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = buf(a); s.loop = true; fl.type = type || 'lowpass'; fl.frequency.value = f; fl.Q.value = q || 0.7; gn.gain.value = 0.0001; s.connect(fl); fl.connect(gn); gn.connect(a.destination); s.start(); return { s, fl, gn }; }
    function motor() { const a = ctx(); if (!a) return null; const o = a.createOscillator(), gn = a.createGain(), fl = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; fl.type = 'lowpass'; fl.frequency.value = 160; gn.gain.value = 0.0001; o.connect(fl); fl.connect(gn); gn.connect(a.destination); o.start(); return { o, gn, fl }; }
    const set = (n, v) => { if (!n || !ac) return; try { n.gn.gain.setTargetAtTime(Math.max(0.0001, v), ac.currentTime, 0.08); } catch (e) {} };
    const E = {
      wheel(spin) { if (!ok() || spin < 0.02) { if (hum) { set(hum.m, 0); set(hum.n, 0); } return; } if (!hum) { const m = motor(), n = loop(420, 0.9, 'bandpass'); if (!m) return; hum = { m, n }; } try { hum.m.o.frequency.setTargetAtTime(38 + 22 * spin * [0.8, 1, 1.25][P.speed], ac.currentTime, 0.2); } catch (e) {} set(hum.m, 0.02 * spin); set(hum.n, 0.008 * spin); },
      wet(v) { if (!ok() || !hum) return; set(hum.n, 0.008 + Math.min(0.05, v * 0.0009)); },
      fire(T) { if (!ok() || T <= 0) { if (roar) set(roar, 0); return; } if (!roar) roar = loop(380, 0.6); if (!roar) return; try { roar.fl.frequency.setTargetAtTime(200 + T * 0.4, ac.currentTime, 0.3); } catch (e) {} set(roar, Math.min(0.09, T / 1300 * 0.09)); if (Math.random() < T / 9000) K.sound('tick', { up: -14 + Math.random() * 8, loud: 0.4 }); },
      ping(n) { if (!F.soundOn) return; for (let i = 0; i < n; i++) K.sound('tick', { up: 14 + Math.random() * 10, loud: 0.35, after: 0.15 + Math.random() * 2.2 }); },
      hush() { if (hum) { set(hum.m, 0); set(hum.n, 0); } if (roar) set(roar, 0); },
      end() { [hum && hum.m, hum && hum.n, roar].forEach(n => { if (!n) return; try { (n.s || n.o).stop(); } catch (e) {} try { n.gn.disconnect(); } catch (e) {} }); hum = roar = null; }
    };
    return E;
  }

  function openKiln() {
    var ready = false;
    const today = K.dayKey();
    let S = window.__kilnStory || null;
    const tb = TOOL_KEYS.map(k => '<button class="ck-tool' + (k === 'wire' ? ' go' : '') + '" data-tool="' + k + '" title="' + TOOLS[k][0] + ' (' + (TOOL_KEYS.indexOf(k) + 1) + ')">' + TOOLS[k][1] + '<span>' + TOOLS[k][0] + '</span></button>').join('');
    const F = K.panel({
      id: ID, title: '🏺 Kiln', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats kiln-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="d"></span><b class="ck-v" data-v="d"></b></div>
        </div>
        <button class="kiln-brief" data-act="order" aria-label="The order"><canvas></canvas><span></span></button>
        <div class="ck-stage kiln-stage">
          <canvas class="ck-hold" role="img" aria-label="The wheel"></canvas>
          <button class="kiln-card" data-act="order" aria-label="The sketch"><canvas></canvas></button>
          <div class="kiln-side">
            <button class="kiln-sq" data-act="sec" title="Section (S)" aria-label="Section">${SV('<path d="M12 3v18"/><path d="M12 5c-5 0-6 3-6 7s1 7 6 7"/><path d="M12 5h4v14h-4" fill="currentColor" opacity=".35"/>')}</button>
            <button class="kiln-sq" data-act="cal" title="Caliper (C)" aria-label="Caliper">${SV('<path d="M4 6h16M6 6v10M18 6v10"/><path d="M6 16l2 3M18 16l-2 3"/><path d="M10 10h4"/>')}</button>
            <button class="kiln-sq" data-act="ol" title="Outline (O)" aria-label="Outline">${K.icon('eye')}</button>
          </div>
          <div class="kiln-low">
            <button class="kiln-sq" data-act="undo" title="Undo (Z)" aria-label="Undo">${K.icon('undo')}</button>
            <button class="kiln-sq" data-act="fresh" title="A fresh lump" aria-label="A fresh lump">${K.icon('restart')}</button>
            <button class="ck-b go sm kiln-wire" data-act="wire" aria-label="Wire">${TOOLS.wire[1]}<span>Wire</span></button>
            <button class="ck-b go sm kiln-tokiln" data-act="tokiln" hidden>${K.icon('flame')}<span>To the kiln</span></button>
          </div>
          <div class="kiln-story" hidden>
            <canvas class="kiln-face"></canvas>
            <div class="kiln-say"><b></b><p></p></div>
            <div class="kiln-story-btns"><button class="ck-b bare sm" data-act="skip">Skip</button><button class="ck-b go sm" data-act="next">${K.icon('next')}<span>Next</span></button></div>
          </div>
        </div>
        <div class="ck-bar kiln-tools">${tb}</div>
        <div class="ck-bar kiln-kbar" hidden>
          <button class="ck-tool" data-act="towheel">${K.icon('left')}<span>Wheel</span></button>
          <button class="ck-tool" data-act="glaze">${K.icon('palette')}<span>Glaze</span></button>
          <button class="ck-tool" data-act="tiles">${K.icon('grid')}<span>Tiles</span></button>
          <button class="ck-tool" data-act="firing">${K.icon('chart')}<span>Firing</span></button>
          <button class="ck-tool go" data-act="fire">${K.icon('flame')}<span>Fire</span></button>
        </div>
        <div class="ck-bar kiln-obar" hidden>
          <button class="ck-tool go" data-act="opendoor">${K.icon('unlock')}<span>Open the kiln</span></button>
        </div>`,
      head: [{ id: 'order', icon: 'file', title: 'The order', run: () => orderSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Orders', icon: 'list', run: () => ordersSheet() },
        { label: 'Notebook', icon: 'book', run: () => notebook() },
        { label: 'Journal', icon: 'note', run: () => journal() },
        { label: 'Gallery', icon: 'image', run: () => gallery() },
        '-',
        job && job.k !== 'order' ? { label: 'Back to the orders', icon: 'left', run: () => startOrder(curIdx()) } : { label: 'Free throwing', icon: 'hand', run: () => startFree() },
        job && job.k === 'daily' ? null : { label: D.state.d[today] ? 'Daily order: done' : 'Daily order', icon: 'calendar', run: () => startDaily() }
      ],
      help: `<p>Match the customer's sketch. Tap the sketch to see the measures.</p>
        <p><b>Open</b>: drag down the middle, then out along the floor. <b>Pull</b>: drag up the wall, it gets thinner and taller. <b>Shape</b>: the wall follows your finger in or out.</p>
        <p><b>Rib</b> smooths, <b>Sponge</b> wets your hands (or soaks up water from the floor), <b>Needle</b> cuts the rim level, <b>Wire</b> takes it off the wheel.</p>
        <p>Wet clay moves easily and sags sooner; worked clay tires. Watch the wobble.</p>
        <p>In the fire the clay <b>shrinks</b> and leaning or thin walls <b>sag</b>: throw larger and stiffer. The notebook keeps what your clays really did.</p>
        <p>Tiles ride along in any firing to try a glaze. Hot and cool places in the kiln matter.</p>`,
      layout: () => { if (ready) relay(); }, save: () => { if (ready) save(); }, back: () => (ready ? back() : false),
      keys(k) {
        if (story.on) { if (k === 'Enter' || k === ' ' || k === 'ArrowRight') { story.next(); return true; } if (k === 'Escape') return false; return false; }
        if (mode === 'wheel') {
          const n = '1234567'.indexOf(k); if (n >= 0) { const t = TOOL_KEYS[n]; if (can(t)) pickTool(t); return true; }
          const a = { z: 'undo', undo: 'undo', s: 'sec', c: 'cal', o: 'ol', w: 'wire' }[k]; if (a) { if (a === 'wire') { if (can('wire')) wire(); } else acts[a](); return true; }
        }
        if (mode === 'kiln' && k === 'f') { acts.fire(); return true; }
        if (mode === 'cool' && (k === 'Enter' || k === ' ')) { acts.opendoor(); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { diff: 1, speed: 1, outline: 'ask', hand: 'r', amb: 1, units: 'mm', tool: 'open', sec: 0, cal: 0, ol: 1, fclay: 'buff', fg: 900, glz: 'clear', job: null });
    const stage = F.q('.kiln-stage'), C = F.canvas(F.q('.kiln-stage > canvas')), CC = F.canvas(F.q('.kiln-card canvas')), CB = F.canvas(F.q('.kiln-brief canvas')), SF = F.canvas(F.q('.kiln-face'));
    const L = F.loop(step, false), SND = engine(F, P);
    F.off(() => SND.end());
    let job = null, pot = null, mode = 'wheel', V = { k: 2, x: 100, y: 100 }, bg = null, bgKey = '', kbg = null;
    let touch = null, spin = 0, coast = 0, phase = 0, undo = [], stress = 0, fellAt = 0, wiring = null, sel = -1, spots = [], anim = null, out = null, calY = 0.5, wobT = 0;
    const unit = (v, d) => (P.units === 'in' ? K.num(v / 25.4, 2) + ' in' : (d ? r1(v) : Math.round(v)) + ' mm');
    const ORD = () => (S ? S.orders : []);
    const byId = id => ORD().find(o => o.id === id) || null;
    const idxOf = id => ORD().findIndex(o => o.id === id);
    const curIdx = () => Math.max(0, Math.min(D.state.at, ORD().length - 1));
    const orderOf = j => (!j ? null : j.k === 'order' ? byId(j.id) : j.k === 'daily' ? dailyOrder(j.id) : null);
    const PCS = () => { const o = orderOf(job); return o ? pieces(o) : [{ name: 'Free throw', t: null }]; };
    const piece = () => (job ? PCS()[Math.min(job.i, PCS().length - 1)] : null);
    const clayOf = () => { const o = orderOf(job); return o ? o.clay || 'buff' : (job && job.free ? job.free.clay : 'buff'); };
    const person = id => (S && S.people[id]) || null;
    const seasonOf = o => (o && o.s) || 1;

    // what can be used by now
    function availAt(idx) {
      const a = { tools: new Set(BASE.tools), clays: new Set(BASE.clays), glazes: new Set(BASE.glazes), kilns: new Set(BASE.kilns) };
      ORD().slice(0, idx + 1).forEach(o => { const u = o.adds || {}; Object.keys(u).forEach(k => (u[k] || []).forEach(x => a[k] && a[k].add(x))); });
      return a;
    }
    function avail() {
      if (job && job.k === 'free') return { tools: new Set(ALL.tools), clays: new Set(ALL.clays), glazes: new Set(ALL.glazes), kilns: new Set(ALL.kilns) };
      return availAt(job && job.k === 'order' ? idxOf(job.id) : curIdx());
    }
    const can = t => avail().tools.has(t);
    function shrinkKnown(c) { const n = D.state.nb.clay[c]; if (n && n.n) return n.s / n.n; return P.diff === 0 ? CLAYS[c].s : null; }

    // ---- the daily order: made from the day, the same for everybody
    function dailyOrder(day) {
      const r = K.rng('kiln-daily:' + day), av = availAt(curIdx()), kind = r.int(4);
      const clays = [...av.clays].filter(c => c !== 'porc' || kind !== 2), clay = clays[r.int(clays.length)];
      let t;
      if (kind === 0) { const a = 34 + r.int(8); t = { h: 80 + r.int(30), r: [a, a + 1 + r.int(3), a + 2 + r.int(4), a + 3 + r.int(4)], wall: [4, 7.5], floor: [5, 10] }; }
      else if (kind === 1) { const a = 56 + r.int(22); t = { h: 58 + r.int(26), r: [a * 0.42, a * 0.7, a * 0.9, a], wall: [4, 7.5], floor: [5, 10] }; }
      else if (kind === 2) { const b = 40 + r.int(14); t = { h: 150 + r.int(70), r: [b * 0.8, b, b * 0.92, b * 0.6, b * 0.48, b * 0.52], wall: [4, 7.5], floor: [5, 10] }; }
      else { const a = 38 + r.int(6); t = { h: 85 + r.int(20), r: [a, a + 2, a + 3, a + 3], wall: [4, 7.5], floor: [5, 10] }; }
      const gl = [...av.glazes].filter(g => g !== 'bare' && g !== 'lichen' && (g !== 'copper' && g !== 'celadon' || av.kilns.has('gas'))), g = gl[r.int(gl.length)];
      const met = S ? Object.keys(S.people).filter(id => ORD().slice(0, curIdx() + 1).some(o => o.who === id)) : [];
      const who = met.length ? met[r.int(met.length)] : 'dov', names = ['A cup for the windowsill', 'A bowl for the table', 'A vase for Sunday', 'A mug for the porch'];
      return { id: 'daily-' + day, daily: true, s: 0, who, name: names[kind], clay, t, n: kind === 3 ? 2 : 1, need: { glaze: [g] }, intro: [[who, (S && S.daily && S.daily[r.int(S.daily.length)]) || 'One for today, if you have a minute.']], good: 'Just right.', ok: 'That will do nicely.', no: 'Not quite. Again tomorrow?' };
    }

    // ---- a job: an order, the daily or free throwing; the pieces thrown so far, the kiln
    function lumpFor(t, clay) { return t ? lumpOf(t, clay) : job && job.free ? job.free.g : 900; }
    function freshLump(keep) {
      const pc = piece();
      if (!keep) pot = lump(lumpFor(pc && pc.t, clayOf()), clayOf());
      undo = []; fellAt = 0; stress = 0; touch = null;
      setView(true); draw(); hud();
    }
    function newJob(k, id) {
      job = { k, id, i: 0, pcs: [], step: null, kiln: null, phase: 'wheel', free: k === 'free' ? { clay: CLAYS[P.fclay] ? P.fclay : 'buff', g: cl(P.fg | 0, 300, 9000) } : null };
      mode = 'wheel'; out = null; anim = null; sel = -1;
      freshLump(); keep();
    }
    function startOrder(idx, quiet) {
      if (!S) return;
      const o = ORD()[cl(idx, 0, ORD().length - 1)];
      F.unsheet(); newJob('order', o.id); showMode();
      if (!quiet) intro(o);
      coachFor();
    }
    function startDaily() { F.unsheet(); newJob('daily', today); showMode(); intro(orderOf(job)); }
    function startFree() { F.unsheet(); newJob('free', 'free'); showMode(); F.flash('Free throwing: everything is open', 1600, 0.3); }
    // what is kept of the job on this device
    function keep() {
      if (!job) return;
      const j = Object.assign({}, job, { wheel: pot && mode === 'wheel' ? packFull(pot) : null, mode: mode === 'kiln' ? 'kiln' : 'wheel' });
      P.set('job', j);
    }
    const packFull = p => ({ H: r1(p.H * 10) / 10, fl: r1(p.fl * 10) / 10, ro: p.ro.map(v => Math.round(v * 100) / 100), ri: p.ri.map(v => Math.round(v * 100) / 100), rd: p.rd.map(v => Math.round(v * 100) / 100), w: r1(p.w * 100) / 100, f: r1(p.f * 100) / 100, pool: r1(p.pool * 100) / 100, wob: r1(p.wob * 100) / 100, rim: r1(p.rim), clay: p.clay, fall: p.fall ? 1 : 0 });
    function unpackFull(o) {
      if (!isO(o) || !Array.isArray(o.ro) || o.ro.length !== N || !CLAYS[o.clay]) return null;
      const p = blank(); p.clay = o.clay; p.H = num(o.H, 0); p.fl = cl(num(o.fl, p.H), 0, p.H);
      if (!(p.H > 2)) return null;
      for (let i = 0; i < N; i++) { p.ro[i] = cl(num(o.ro[i], 10), 1, 600); p.ri[i] = cl(num((o.ri || [])[i], 0), 0, p.ro[i] - 0.5); p.rd[i] = cl(num((o.rd || [])[i], 0), 0, 1); }
      p.w = cl(num(o.w, 0.5), 0, 1); p.f = cl(num(o.f, 0), 0, 1); p.pool = cl(num(o.pool, 0), 0, 1); p.wob = cl(num(o.wob, 0), 0, 1); p.rim = cl(num(o.rim, 0), 0, 9); p.fall = o.fall ? 1 : 0;
      return p;
    }
    function resume() {
      const j = P.job;
      if (!isO(j) || !['order', 'daily', 'free'].includes(j.k)) return false;
      if (j.k === 'order' && (!byId(j.id) || idxOf(j.id) > D.state.at)) return false;
      if (j.k === 'daily' && j.id !== today) return false;
      job = { k: j.k, id: j.id, i: cl(num(j.i, 0) | 0, 0, 40), pcs: Array.isArray(j.pcs) ? j.pcs.filter(x => isO(x) && unpackFull(x.p)).slice(0, 12) : [], step: num(j.step, null), kiln: isO(j.kiln) ? j.kiln : null, free: j.k === 'free' ? { clay: CLAYS[(j.free || {}).clay] ? j.free.clay : 'buff', g: cl(num((j.free || {}).g, 900), 300, 9000) } : null };
      if (job.k !== 'free') job.i = Math.min(job.i, PCS().length - (job.pcs.length >= PCS().length ? 1 : 0));
      const w = unpackFull(j.wheel);
      mode = j.mode === 'kiln' && job.pcs.length ? 'kiln' : 'wheel';
      if (mode === 'kiln') { setupKiln(); } else { pot = w || lump(lumpFor(piece() && piece().t, clayOf()), clayOf()); if (w && w.clay !== clayOf()) pot = lump(lumpFor(piece() && piece().t, clayOf()), clayOf()); freshLump(true); }
      return true;
    }

    // ---- the story: lines one at a time over the board, always skippable, kept in the journal
    const story = { on: false, q: [], i: 0, done: null,
      play(lines, done) { if (!lines || !lines.length) { if (done) done(); return; } story.on = true; story.q = lines; story.i = 0; story.done = done; story.show(); },
      show() {
        const box = F.q('.kiln-story'), ln = story.q[story.i], who = person(ln[0]);
        box.hidden = false; F.q('.kiln-low').style.visibility = 'hidden'; box.classList.toggle('note', ln[0] === 'gran'); box.classList.toggle('you', ln[0] === 'you' || !who);
        F.q('.kiln-say b').textContent = who ? who.name : ln[0] === 'gran' ? 'Gran’s card' : '';
        F.q('.kiln-say p').textContent = ln[1];
        const s = who ? 64 : 0; SF.el.style.display = who ? '' : 'none';
        if (who) { SF.size(s, s); const g = SF.clear(); g.fillStyle = '#e8dcc6'; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 6.3); g.clip(); face(g, who.look, ln[2] == null ? 0 : ln[2], s / 2, s * 0.42, s * 0.62); g.restore(); }
        F.say((who ? who.name + ': ' : '') + ln[1]);
      },
      next() { story.i++; if (story.i >= story.q.length) story.end(); else story.show(); },
      end() { story.on = false; F.q('.kiln-story').hidden = true; F.q('.kiln-low').style.visibility = ''; const d = story.done; story.done = null; if (d) d(); }
    };
    function intro(o) {
      if (!o) return;
      const lines = [];
      const idx = idxOf(o.id), first = S && idx >= 0 && (idx === 0 || ORD()[idx - 1].s !== o.s);
      if (first && S.seasons && S.seasons[o.s] && !D.state.seen['season' + o.s]) { lines.push(['you', SEASONS[o.s] + ' · ' + S.seasons[o.s].month]); (S.seasons[o.s].intro || []).forEach(x => lines.push(x)); D.state.seen['season' + o.s] = 1; }
      if (!o.daily && D.state.seen[o.id]) return lines.length ? story.play(lines) : null;
      (o.intro || []).forEach(x => lines.push(x));
      if (!o.daily) D.state.seen[o.id] = 1;
      D.save();
      story.play(lines, () => coachFor());
    }

    // ---- what the bars and numbers say
    function hud() {
      if (!job) return;
      const o = orderOf(job), pc = piece(), set = (k, label, v) => { F.q('[data-k="' + k + '"]').textContent = label; const n = F.q('[data-v="' + k + '"]'); if (typeof v === 'string') n.textContent = v; else { n.textContent = ''; n.append(v); } };
      const meter = (v, warm) => { const m = document.createElement('i'); m.className = 'kiln-meter' + (warm ? ' warm' : ''); const b = document.createElement('i'); b.style.width = Math.round(cl(v, 0, 1) * 100) + '%'; m.append(b); return m; };
      const who = o ? person(o.who) : null, what = o ? (o.daily ? 'Daily' : who ? who.name.split(' ')[0] : 'Order') : 'Free';
      set('a', what, o ? (PCS().length > 1 ? (Math.min(job.i, PCS().length - 1) + 1) + ' of ' + PCS().length : short(o.name)) : K.plural(job.pcs.length, 'pot'));
      if (mode === 'wheel' && pot) {
        set('b', 'Water', meter(pot.w)); set('c', 'Tired', meter(pot.f, true));
        const m = measure(pot);
        set('d', 'Size', P.units === 'in' ? K.num(m.d / 25.4, 1) + '×' + K.num(m.h / 25.4, 1) + ' in' : Math.round(m.d) + '×' + Math.round(m.h) + ' mm');
      } else {
        const s = job.kiln && job.kiln.set;
        set('b', 'Kiln', s ? KILNS[s.kiln].name.split(' ')[0] : '—'); set('c', 'Cone', s ? CONES[s.cone] : '—'); set('d', 'Hours', s ? String(hours(s)) : '—');
      }
      TOOL_KEYS.forEach(t => { const b = F.q('[data-tool="' + t + '"]'); b.hidden = !can(t); b.setAttribute('aria-pressed', P.tool === t && t !== 'wire' ? 'true' : 'false'); });
      F.q('[data-act="undo"]').disabled = !undo.length;
      F.q('[data-act="sec"]').hidden = !can('section'); F.q('[data-act="sec"]').setAttribute('aria-pressed', P.sec ? 'true' : 'false');
      F.q('[data-act="cal"]').hidden = !can('caliper'); F.q('[data-act="cal"]').setAttribute('aria-pressed', P.cal ? 'true' : 'false');
      F.q('[data-act="ol"]').hidden = P.outline === 'always' || !(pc && pc.t); F.q('[data-act="ol"]').setAttribute('aria-pressed', P.ol ? 'true' : 'false');
      F.q('.kiln-tokiln').hidden = !(mode === 'wheel' && job.k === 'free' && job.pcs.length);
      F.q('.kiln-card').hidden = !(o && o.t) || mode !== 'wheel'; F.q('.kiln-brief').hidden = !(o && o.t);
      F.head.order.hidden = !o;
      C.el.setAttribute('aria-label', mode === 'wheel' && pot ? 'The wheel: ' + (opened(pot) ? 'a pot ' : 'a lump ') + Math.round(measure(pot).d) + ' wide, ' + Math.round(pot.H) + ' tall' : 'The kiln');
    }
    const short = s => (s.length > 16 ? s.slice(0, 15) + '…' : s);
    function showMode() {
      F.q('.kiln-tools').hidden = mode !== 'wheel'; F.q('.kiln-kbar').hidden = mode !== 'kiln'; F.q('.kiln-obar').hidden = !['cool', 'fire', 'open'].includes(mode);
      F.q('[data-act="opendoor"]').disabled = mode !== 'cool';
      F.q('.kiln-side').hidden = mode !== 'wheel'; F.q('.kiln-low').hidden = mode !== 'wheel';
      stage.classList.toggle('kiln-dark', mode !== 'wheel');
      if (mode === 'kiln' && job && job.k === 'free') F.q('[data-act="towheel"] span').textContent = 'Throw more';
      else F.q('[data-act="towheel"] span').textContent = 'Wheel';
      layout(); hud();
    }
    function coachFor() {
      if (story.on || !job) return;
      const o = orderOf(job), c = o && o.coach;
      if (mode === 'kiln') { coach('Tap a pot, then Glaze. Then Firing, then Fire.', 'kiln', 'fire'); return; }
      if (!opened(pot)) coach(P.tool === 'open' ? 'Drag down the middle of the clay to open it' : 'Pick Open, then drag down the middle', 'open', 'open');
      else if (c) coach(c[1], c[0], (/^[a-z]+/.exec(c[0]) || [''])[0].replace('sec', 'section').replace('gas', 'firing').replace('wood', 'place'));
      else if (P.tool === 'open' && pot.H < 80 && measure(pot).wmax > 12) coach('Pull: drag up along the wall, it rises and thins', 'pull', 'pull');
    }
    function pickTool(t) { if (t === 'wire') { wire(); return; } P.set('tool', t); hud(); if (t === 'needle') coach('Needle: drag to the height and let go to cut the rim', 'needle', 'needle'); }
    let coachAct = null;
    function coach(text, key, act) { if (story.on) return; coachAct = act; F.coach(text, key); }
    function did(act) { if (coachAct && coachAct === act) { coachAct = null; F.coach.done(); } }

    // ---- size and place
    function setView(reset) {
      if (!C.w || !pot) return;
      const pc = piece(), t = pc && pc.t, s = shrinkKnown(clayOf()) || CLAYS[clayOf()].s;
      const maxR = Math.max(Math.max.apply(null, pot.ro), t ? Math.max.apply(null, t.r) / (1 - s) : 0, 30) * 1.1 + 6;
      const maxH = Math.max(pot.H, t ? t.h / (1 - s) : 0, 50) * 1.08 + 8;
      const wide = F.root.classList.contains('ck-wide'), k = Math.min((C.w * (wide ? 0.4 : 0.4)) / maxR, (C.h * 0.56) / maxH, 4.5);
      if (reset || k < V.k * 0.97) V.k = k;
      V.x = C.w / 2; V.y = C.h * (wide ? 0.76 : 0.72);
    }
    function drawCard() {
      const o = orderOf(job); if (!o || !o.t) return;
      const pc = PCS().length > 1 ? Math.min(job.i, PCS().length - 1) : null;
      drawSketch(CC.clear(), CC.w, CC.h, o, { piece: pc });
      if (F.root.classList.contains('ck-wide')) {
        const w = Math.max(150, F.q('.kiln-brief').clientWidth - 4), h = Math.round(Math.min(w * 0.95, Math.max(120, F.h * 0.34)));
        CB.size(w, h); drawSketch(CB.clear(), w, h, o, { piece: pc, unit });
        F.q('.kiln-brief span').textContent = pc != null ? PCS()[pc].name + ' · ' + (pc + 1) + ' of ' + PCS().length : '';
      }
    }

    // ---- touching the clay
    const TOFF = 46;
    function contact(p) {
      const t = p.type === 'touch' || p.type === 'pen', lh = P.hand === 'l';
      const cx = p.x + (t ? (lh ? 16 : -16) : 0), cy = p.y - (t ? TOFF : 0);
      return { cx, cy, xm: Math.abs(cx - V.x) / V.k, ym: (V.y - cy) / V.k, side: cx < V.x ? -1 : 1 };
    }
    F.off(K.drag(C.el, {
      down(p) {
        if (story.on) { story.next(); return false; }
        if (mode === 'wheel') {
          if (!pot || wiring) return false;
          const q = contact(p);
          if (P.cal && Math.abs(p.y - calScreenY()) < 26 && (p.x < V.x - (Math.max.apply(null, pot.ro) * V.k) - 4 || p.x > C.w - 90)) { touch = { cal: true }; return true; }
          if (pot.fall) { F.flash('It fell. Undo, or a fresh lump', 1500, 0.25); return false; }
          undo.push(JSON.stringify(pot)); if (undo.length > 25) undo.shift();
          touch = Object.assign(q, { on: true, last: q.ym, t0: performance.now(), mv: 0 });
          coast = 1.6; L.start(); hud();
          if (P.tool === 'sponge') F.play('pour', { loud: 0.5 });
          return true;
        }
        if (mode === 'kiln') { kilnDown(p); return true; }
        if (mode === 'fire' || mode === 'open') { skipAnim(); return false; }
        if (mode === 'cool') { acts.opendoor(); return false; }
        return false;
      },
      move(p) {
        if (mode === 'kiln') { kilnMove(p); return; }
        if (!touch) return;
        if (touch.cal) { const y = p.y; calY = cl((V.y - y) / V.k / Math.max(10, pot.H), 0.02, 1); draw(); return; }
        const q = contact(p); touch.mv += Math.hypot(q.cx - touch.cx, q.cy - touch.cy); Object.assign(touch, q);
      },
      up(p) {
        if (mode === 'kiln') { kilnUp(p); return; }
        if (!touch) return;
        const t = touch; touch = null;
        if (t.cal) { did('caldrag'); draw(); return; }
        if (P.tool === 'needle') { if (needle(pot, t.ym)) { F.play('slide'); F.snack('Rim cut at ' + unit(t.ym), 'Undo', () => acts.undo()); } else undo.pop(); }
        else if (t.mv < 3 && performance.now() - t.t0 < 160 && P.tool !== 'sponge') undo.pop();      // a tap changes nothing
        if (t.mv > 6) did(P.tool === 'rib' ? 'section' : P.tool);
        coast = 1.4; L.start(); hud(); keep(); coachFor();
      },
      cancel() { touch = null; L.start(); }
    }));
    function applyTool(dt) {
      const t = touch, k = spin * [0.75, 1, 1.3][P.speed];
      if (!t || k < 0.05) return;
      const y = t.ym, x = t.xm;
      switch (P.tool) {
        case 'open': if (open(pot, y, x, dt, k) && !t.hit) { t.hit = 1; F.flash('That is the wheel head', 1200, 0.2); F.play('bad'); } if (opened(pot)) did('open'); break;
        case 'pull': { const dy = y - t.last; t.last = y; if (!opened(pot)) { if (!t.warn) { t.warn = 1; F.flash('Open it first', 1100, 0.2); } break; } pull(pot, y, x, dy, dt, k); if (dy > 0) SND.wet(dy / dt); break; }
        case 'shape': shape(pot, y, x, dt, k); break;
        case 'rib': rib(pot, y, x, dt, k); break;
        case 'sponge': if (sponge(pot, y, x, dt) === 'pool') t.pool = 1; break;
      }
    }

    // ---- the wire: off the wheel, onto the board
    function wire() {
      if (mode !== 'wheel' || !pot || wiring) return;
      if (pot.fall) { F.flash('It fell. Undo, or a fresh lump', 1500, 0.25); return; }
      if (!opened(pot)) { F.flash('Open it first', 1200, 0.25); F.play('bad'); return; }
      F.play('slide');
      const was = JSON.stringify(pot);
      wiring = { t: 0 };
      const end = () => {
        wiring = null;
        const pc = piece(), item = { p: packFull(pot), name: pc ? pc.name : 'Pot' };
        if (job.k === 'free') { job.pcs.push(item); if (job.pcs.length >= 6) { toKiln(); keep(); return; } freshLump(); F.snack('On the shelf: ' + K.plural(job.pcs.length, 'pot'), 'To the kiln', () => toKiln()); keep(); return; }
        job.pcs[job.i] = item;
        const all = PCS().length, nextI = PCS().findIndex((x, i) => !job.pcs[i]);
        if (pc && pc.upper && job.pcs[0]) {      // the two halves become one jar
          const a = unpackFull(job.pcs[0].p), b = unpackFull(item.p), J = join(a, b);
          job.step = J.step;
          if (J.step > 2) F.flash('The seam steps ' + unit(J.step) + ' where they meet', 1800, 0.25); else F.flash('Joined', 1000, 0.25);
        }
        if (nextI < 0) { toKiln(); return; }
        job.i = nextI; freshLump(); drawCard();
        F.flash(PCS()[nextI].name, 1100, 0.25);
        F.snack('On the board', 'Undo', () => { job.pcs[job.i === nextI ? nextI - 1 : job.i] = null; job.pcs = job.pcs.slice(0, nextI - 1).concat([]); job.i = Math.max(0, nextI - 1); pot = unpackFull(JSON.parse(was)) || pot; mode = 'wheel'; showMode(); drawCard(); keep(); });
        keep();
      };
      if (K.still()) end(); else { wiring.end = end; L.start(); }
    }
    function toKiln() {
      if (!job.pcs.length) return;
      mode = 'kiln'; F.unsheet(); setupKiln(); showMode(); keep(); coachFor();
    }
    // the kiln is set up for what is on the board: glazes, places, the firing
    function setupKiln() {
      const o = orderOf(job), av = avail(), list = kilnPots();
      const kinds = ['wood', 'gas', 'electric'].filter(k => av.kilns.has(k)), kn = o && o.kiln && av.kilns.has(o.kiln) ? o.kiln : kinds[0] || 'electric';
      let k = job.kiln;
      if (!isO(k) || !isO(k.set) || !KILNS[k.set.kiln]) {
        const kiln = KILNS[kn], c = CLAYS[list[0] ? list[0].clay : 'buff'], G = GLAZES[((o && o.need && o.need.glaze) || [])[0]], fits = kiln.cones.filter(x => !G || (x >= G.lo - 0.3 && x <= G.hi)), cone = (fits.length ? fits : kiln.cones).reduce((a, b) => (Math.abs(b - c.mat) < Math.abs(a - c.mat) ? b : a));
        k = { gl: [], sp: [], tiles: [], set: { kiln: kn, start: 'slow', cone, soak: 0, cool: 'slow', atm: kiln.atm[0] } };
      }
      k.gl = list.map((p, i) => (isO(k.gl[i]) && GLAZES[k.gl[i].g] && (av.glazes.has(k.gl[i].g) || k.gl[i].g === 'ferry') ? k.gl[i] : { g: av.glazes.has(P.glz) ? P.glz : 'clear', th: 1 }));
      const n = KILNS[k.set.kiln].spots.length, order = [2, 3, 4, 5, 0, 1, 6, 7].filter(i => i < n), used = new Set();
      k.sp = list.map((p, i) => { let s = k.sp[i]; if (!(s >= 0 && s < n) || used.has(s)) s = order.find(x => !used.has(x)); used.add(s); return s; });
      k.tiles = Array.isArray(k.tiles) ? k.tiles.filter(t => isO(t) && CLAYS[t.c] && GLAZES[t.g]).slice(0, 4) : [];
      job.kiln = k; sel = -1;
    }
    const kilnPots = () => {
      const o = orderOf(job);
      if (o && o.join && job.pcs[0] && job.pcs[1]) return [join(unpackFull(job.pcs[0].p), unpackFull(job.pcs[1].p)).pot];
      return job.pcs.filter(Boolean).map(x => unpackFull(x.p)).filter(Boolean);
    };

    // ---- in the kiln: tap a pot, then a place
    let kd = null;
    let kdTouch = false; const T2 = () => kdTouch;
    function kilnDown(p) { kdTouch = p.type !== 'mouse'; kd = { x: p.x, y: p.y, i: potAt(p.x, p.y), s: spotAt(p.x, p.y) }; }
    function kilnMove(p) { if (kd) { kd.mx = p.x; kd.my = p.y - (kdTouch ? 40 : 0); draw(); } }
    function kilnUp(p) {
      if (!kd) return;
      const s = spotAt(p.x, p.y - (kdTouch ? 40 : 0)), i = kd.i, moved = Math.hypot(p.x - kd.x, p.y - kd.y) > 10; kd = null;
      const K2 = job.kiln;
      if (moved && i >= 0 && s >= 0) { place(i, s); return; }
      if (i >= 0) { if (sel === i) { glazeSheet(); return; } sel = i; F.play('pick'); draw(); return; }
      if (sel >= 0 && s >= 0) { place(sel, s); return; }
      sel = -1; draw();
      void K2;
    }
    function place(i, s) {
      const K2 = job.kiln, other = K2.sp.indexOf(s);
      if (other >= 0 && other !== i) K2.sp[other] = K2.sp[i];
      K2.sp[i] = s; F.play('put'); sel = i; did('place'); keep(); draw();
      F.say(kilnPots()[i] ? 'Moved to ' + KILNS[K2.set.kiln].spots[s][0] : '');
    }
    const potAt = (x, y) => { const K2 = job.kiln; if (!K2) return -1; for (let i = 0; i < K2.sp.length; i++) { const r = spots[K2.sp[i]]; if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; } return -1; };
    const spotAt = (x, y) => spots.findIndex(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    // ---- the kiln's sheets: glaze, tiles, firing
    function swatch(g, th) { const x = (D.state.nb.glz[g] || []).filter(r => r.th === th).slice(-1)[0] || (D.state.nb.glz[g] || []).slice(-1)[0]; return x ? x.c : ({ bare: '#c9b08c', clear: '#d8c4a0', white: '#ebe5d8', tenmoku: '#2a1a10', celadon: '#aac7b0', blue: '#3a6488', copper: '#8e1c22', lichen: '#ddd4b4', ferry: '#c0703a' })[g]; }
    function glazeSheet() {
      const K2 = job.kiln, list = kilnPots(), av = avail(), o = orderOf(job), one = sel >= 0 ? sel : 0;
      const gl = ALL.glazes.concat(o && (o.need || {}).glaze && o.need.glaze.includes('ferry') ? ['ferry'] : []).filter(g => av.glazes.has(g) || g === 'ferry');
      let all = list.length > 1 && (sel < 0 || (o && (o.n || 1) > 1));
      const cur = K2.gl[one];
      const box = K.el('div', { class: 'kiln-gl' });
      const chips = K.el('div', { class: 'ck-chips kiln-chips' });
      gl.forEach(g => chips.append(K.el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': cur.g === g ? 'true' : 'false', 'data-g': g, html: '<i class="kiln-sw" style="background:' + swatch(g, cur.th) + '"></i><span>' + K.esc(GLAZES[g].name) + '</span>' })));
      const th = K.seg({ options: [[0, 'Thin'], [1, 'Even'], [2, 'Thick']], value: cur.th, onChange: v => { apply(null, v); } });
      const info = K.el('p', { class: 'ck-p kiln-ginfo' });
      box.append(chips, K.el('div', { class: 'kiln-row' }, [K.el('span', { class: 'ck-k' }, 'Coat'), th]), info);
      if (list.length > 1) box.append(K.toggle({ label: 'The same on every piece', value: all, onChange: v => { all = v; } }));
      const apply = (g, t) => {
        const ix = all ? list.map((x, i) => i) : [one];
        ix.forEach(i => { if (g) K2.gl[i].g = g; if (t != null) K2.gl[i].th = t; });
        if (g) P.set('glz', g);
        chips.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === K2.gl[one].g ? 'true' : 'false'));
        showInfo(); keep(); draw();
      };
      const showInfo = () => { const x = K2.gl[one], G = GLAZES[x.g], seen = D.state.nb.glz[x.g] || []; info.textContent = (x.g === 'bare' ? 'Bare clay.' : G.name + ': cone ' + CONES[Math.max(0, Math.ceil(G.lo))] + ' to ' + CONES[Math.min(8, Math.floor(G.hi))] + '.') + (seen.length ? ' Seen ' + K.plural(seen.length, 'time') + ': ' + seen.slice(-1)[0].w + '.' : ''); };
      chips.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) apply(b.dataset.g, null); });
      showInfo();
      F.sheet({ title: list.length > 1 && !all ? 'Glaze: ' + (job.pcs[one] ? job.pcs[one].name : 'piece ' + (one + 1)) : 'Glaze', node: box, buttons: [{ label: 'Done', go: true }] });
    }
    function tilesSheet() {
      const K2 = job.kiln, av = avail(), box = K.el('div', { class: 'kiln-tiles' });
      const render = () => {
        box.innerHTML = '';
        if (!K2.tiles.length) box.append(K.el('p', { class: 'ck-p' }, 'A tile is a strip of clay with a glaze on it. It rides along and tells the notebook what really happened.'));
        K2.tiles.forEach((t, i) => {
          const row = K.el('div', { class: 'kiln-tile' });
          row.append(K.seg({ options: [...av.clays].map(c => [c, CLAYS[c].name.split(' ')[0]]), value: t.c, onChange: v => { t.c = v; keep(); } }));
          const sel2 = K.el('select', { class: 'ck-in', 'aria-label': 'Glaze' }); [...av.glazes].forEach(g => sel2.append(K.el('option', { value: g, selected: t.g === g }, GLAZES[g].name))); sel2.addEventListener('change', () => { t.g = sel2.value; keep(); });
          row.append(sel2, K.seg({ options: [[0, 'Thin'], [1, 'Even'], [2, 'Thick']], value: t.th, onChange: v => { t.th = v; keep(); } }), K.el('button', { type: 'button', class: 'ck-b bare sq', 'aria-label': 'Remove', html: K.icon('trash'), onclick: () => { K2.tiles.splice(i, 1); render(); keep(); draw(); } }));
          box.append(row);
        });
        if (K2.tiles.length < 4) box.append(K.el('button', { type: 'button', class: 'ck-b soft', html: K.icon('plus') + '<span>Add a tile</span>', onclick: () => { K2.tiles.push({ c: clayOf(), g: K2.gl[0] ? K2.gl[0].g : 'clear', th: 1 }); render(); keep(); draw(); } }));
      };
      render();
      F.sheet({ title: 'Test tiles', node: box, buttons: [{ label: 'Done', go: true }], closed: () => draw() });
    }
    const tempTxt = c => (P.units === 'in' ? Math.round(TEMPS[c] * 9 / 5 + 32) + '°F' : TEMPS[c] + '°C');
    function curvePts(s) { const top = TEMPS[s.cone], a = s.start === 'fast' ? 2.5 : 6, b = (top - 600) / (s.start === 'fast' ? 190 : 150) + (s.atm === 'wood' ? 16 : 0), c = s.soak / 60, d = s.cool === 'fast' ? 7 : 12; return [[0, 20], [a, 600], [a + b, top], [a + b + c, top], [a + b + c + d, 60]]; }
    function curveSvg(s) {
      const pts = curvePts(s), T = pts[pts.length - 1][0], W = 300, H = 90, x = t => 8 + t / T * (W - 16), y = v => H - 10 - v / 1350 * (H - 20);
      return '<svg class="kiln-curve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Firing curve"><path d="M8 ' + (H - 10) + 'H' + (W - 8) + '" stroke="currentColor" opacity=".2"/><polyline fill="none" stroke="#e0782a" stroke-width="2.5" stroke-linejoin="round" points="' + pts.map(p => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ') + '"/><text x="' + (W - 8) + '" y="14" text-anchor="end" font-size="12" fill="currentColor">' + tempTxt(s.cone) + ' · ' + hours(s) + ' h</text></svg>';
    }
    function firingSheet() {
      did('firing');
      const K2 = job.kiln, av = avail(), s = K2.set, box = K.el('div', { class: 'kiln-fset' }), o = orderOf(job);
      const kinds = ['electric', 'gas', 'wood'].filter(k => av.kilns.has(k));
      const graph = K.el('div', { class: 'kiln-graph', html: curveSvg(s) }), due = K.el('p', { class: 'ck-p kiln-due' });
      const redo = () => { graph.innerHTML = curveSvg(s); due.textContent = o && o.due ? (hours(s) > o.due ? 'Wanted in ' + o.due + ' hours: this firing takes ' + hours(s) + '.' : 'Ready in ' + hours(s) + ' of the ' + o.due + ' hours.') : ''; hud(); keep(); };
      const row = (label, node) => box.append(K.el('div', { class: 'kiln-row' }, [K.el('span', { class: 'ck-k' }, label), node]));
      const build2 = () => {
        box.innerHTML = '';
        const kiln = KILNS[s.kiln];
        if (kinds.length > 1) row('Kiln', K.seg({ options: kinds.map(k => [k, KILNS[k].name.split(' ')[0]]), value: s.kiln, onChange: v => { s.kiln = v; const kk = KILNS[v]; if (!kk.cones.includes(s.cone)) s.cone = kk.cones.reduce((a, b) => (Math.abs(b - s.cone) < Math.abs(a - s.cone) ? b : a)); if (!kk.atm.includes(s.atm)) s.atm = kk.atm[0]; const n = kk.spots.length; K2.sp = K2.sp.map((x, i) => (x < n ? x : i % n)); spots = []; build2(); redo(); draw(); } }));
        if (kiln.atm.length > 1) row('Air', K.seg({ options: kiln.atm.map(a => [a, a === 'red' ? 'Reduction' : 'Clean']), value: s.atm, onChange: v => { s.atm = v; redo(); } }));
        row('Top', K.seg({ options: kiln.cones.map(c => [c, 'Cone ' + CONES[c]]), value: s.cone, onChange: v => { s.cone = v; redo(); } }));
        row('Start', K.seg({ options: [['slow', 'Slow'], ['fast', 'Fast']], value: s.start, onChange: v => { s.start = v; redo(); } }));
        row('Soak', K.seg({ options: [[0, 'None'], [15, '15 min'], [30, '30 min']], value: s.soak, onChange: v => { s.soak = v; redo(); } }));
        row('Cool', K.seg({ options: [['slow', 'Slow'], ['fast', 'Fast']], value: s.cool, onChange: v => { s.cool = v; redo(); } }));
        box.append(graph, due);
      };
      build2(); redo();
      F.sheet({ title: 'The firing', node: box, buttons: [{ label: 'Done', go: true }] });
    }

    // ---- fire: everything is decided now; the pictures follow
    function fire() {
      const K2 = job.kiln, list = kilnPots(), s = K2.set, o = orderOf(job);
      if (!list.length) return;
      const mix = o && o.wood ? woodMix(o.wood) : null;
      const res = list.map((p, i) => Object.assign(firePot(p, Object.assign({}, s, { spot: K2.sp[i], glaze: K2.gl[i].g, th: K2.gl[i].th, diff: P.diff, mix })), { clay: p.clay, spot: K2.sp[i], wet: p }));
      const n = KILNS[s.kiln].spots.length, tiles = K2.tiles.map((t, i) => { const p = build(60, () => 30, 6, 6, t.c); return Object.assign(firePot(p, Object.assign({}, s, { spot: (i * 3 + 1) % n, glaze: t.g, th: t.th, diff: P.diff })), { clay: t.c, spot: (i * 3 + 1) % n, tile: t }); });
      out = { res, tiles, set: Object.assign({}, s) };
      did('fire'); F.unsheet();
      mode = 'fire'; anim = { t: 0, dur: K.still() ? 0.6 : 5.2, pts: curvePts(s) };
      showMode(); L.start(); F.play('go');
    }
    function woodMix(w) { const list = (Array.isArray(w) ? w : [w]).filter(x => WOODS[x]); if (!list.length) return null; let c = hex(WOODS[list[0]]); list.slice(1).forEach((x, i) => { c = mixA(c, hex(WOODS[x]), 1 / (i + 2)); }); return '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
    function skipAnim() { if (anim) anim.t = anim.dur; }
    function tempAt(t) { const pts = anim.pts, T = t * pts[pts.length - 1][0]; for (let i = 1; i < pts.length; i++) if (T <= pts[i][0]) { const a = pts[i - 1], b = pts[i], k = (T - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return 60; }
    function reveal() {
      const o = orderOf(job), r = out, s = r.set;
      learn(r);
      SND.ping(6 + r.res.length * 2);
      if (!o) { r.res.forEach((f, i) => addGal(f, (job.pcs[i] && job.pcs[i].name) || 'Free throw', null, 0)); D.save(); showFree(r); return; }
      const j = judge(o, r.res, { diff: P.diff, unit, step: job.step });
      r.j = j;
      const pcs = pieces(o), names = o.join ? [o.name] : partsOf(o).map((p, i) => (pcs[i] ? pcs[i].name : p.name));
      r.res.forEach((f, i) => addGal(f, names[i] === 'Pot' ? o.name : (partsOf(o).length > 1 ? o.name + ' · ' + names[i] : o.name), o, j.stars));
      if (j.ok) {
        if (o.daily) { D.state.d[today] = Math.max(D.state.d[today] || 0, j.stars); K.daily(ID, j.stars + '★'); }
        else { D.state.done[o.id] = Math.max(D.state.done[o.id] || 0, j.stars); const ix = idxOf(o.id); if (ix + 1 > D.state.at) D.state.at = Math.min(ORD().length, ix + 1); if (o.mark) D.state.marks[o.mark] = 1; if (o.pick && !D.state.pick[o.pick.id]) {} }
      }
      D.save(); P.set('job', null);
      F.play(j.ok ? 'win' : 'lose');
      result(o, j);
    }
    function result(o, j) {
      const who = person(o.who), line = j.ok ? (j.stars >= 2 ? o.good : o.ok) : o.no;
      const html = '<div class="kiln-res"><canvas class="kiln-rface" width="10" height="10"></canvas><p class="kiln-quote">' + (who ? '<b>' + K.esc(who.name) + '</b>' : '') + '“' + K.esc(line || '') + '”</p></div>' + (j.notes.length ? '<ul class="kiln-notes">' + j.notes.map(n => '<li>' + K.esc(n) + '</li>').join('') + '</ul>' : '');
      const last = idxOf(o.id) === ORD().length - 1;
      const buttons = j.ok
        ? [{ label: 'Gallery', icon: 'image', run: () => { after(o); F.later(gallery, 80); } }, { label: o.daily ? 'Back to the orders' : last ? 'The end' : 'Next order', go: true, icon: 'next', run: () => { after(o); } }]
        : [{ label: 'Notebook', icon: 'book', run: () => { again(o); F.later(notebook, 80); } }, { label: 'Try again', go: true, icon: 'restart', run: () => { again(o); } }];
      const sh = F.result({ title: j.ok ? o.name : 'Not this time', stars: j.ok ? j.stars : null, rows: j.rows.slice(0, 3), html, party: j.ok && j.stars === 3, buttons, stay: true });
      const cv = sh.q('.kiln-rface');
      if (cv && who) { const c = F.canvas(cv); c.size(72, 72); const g = c.clear(); g.fillStyle = '#e8dcc6'; g.beginPath(); g.arc(36, 36, 36, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.arc(36, 36, 36, 0, 6.3); g.clip(); face(g, who.look, j.ok ? (j.stars >= 2 ? 1 : 0) : -1, 36, 30, 46); g.restore(); }
    }
    function again(o) { mode = 'wheel'; out = null; anim = null; const k = job.k, id = job.id, kk = job.kiln; newJob(k, id); job.kiln = kk ? { gl: kk.gl, sp: kk.sp, tiles: kk.tiles, set: kk.set } : null; showMode(); keep(); }
    function after(o) {
      mode = 'wheel'; out = null; anim = null;
      if (o.daily) { startOrder(curIdx(), true); return; }
      const lines = (o.after || []).slice();
      if (o.mark && S.marks[o.mark]) lines.push(['you', 'Under the foot: “' + S.marks[o.mark].text + '”. Into the journal.']);
      if (o.choice && !D.state.pick[o.choice.id]) { story.play(lines, () => choose(o)); return; }
      const ix = idxOf(o.id);
      if (ix === ORD().length - 1) { story.play(lines.concat(ending()), () => { startFree(); F.flash('Everything is open now', 1800, 0.3); D.state.free = 1; D.save(); }); return; }
      story.play(lines, () => startOrder(Math.min(D.state.at, ix + 1)));
    }
    function choose(o) {
      const c = o.choice;
      F.sheet({ title: c.q, stay: true, html: '<p class="ck-p">' + K.esc(c.text || '') + '</p>', buttons: c.opts.map(x => ({ label: x[1], go: x === c.opts[c.opts.length - 1], run: () => { D.state.pick[c.id] = x[0]; D.save(); F.later(() => story.play(x[2] || [], () => startOrder(Math.min(D.state.at, idxOf(o.id) + 1))), 60); } })) });
    }
    // how the story ends: who came to the great firing, and what was chosen
    function bonds() { const by = {}; ORD().forEach(o => { if (!o.who || !D.state.done[o.id]) return; (by[o.who] = by[o.who] || []).push(D.state.done[o.id]); }); return Object.keys(by).filter(w => by[w].reduce((a, b) => a + b, 0) / by[w].length >= 2 && S.people[w] && S.people[w].bond); }
    function ending() {
      const b = bonds(), E = S.endings, n = b.length, pick = D.state.pick.shed || 'keep';
      const lines = (n >= 7 ? E.all : n >= 4 ? E.most : E.few).slice();
      b.forEach(w => { if (E.came[w]) lines.push(E.came[w]); });
      return lines.concat(E[pick] || []);
    }
    function showFree(r) {
      const rows = r.res.map((f, i) => { const m = measure(f.pot); return [(job.pcs[i] && job.pcs[i].name) || 'Pot ' + (i + 1), unit(m.h) + ' · Ø ' + unit(m.d)]; });
      const notes = []; r.res.forEach(f => f.ev.forEach(e => notes.push(EVENTS[e[0]](e[1])))); r.res.forEach(f => notes.push(CLAYS[f.clay].name + ' shrank ' + Math.round(f.s * 100) + '%' + (f.drop > 1 ? ', the rim dropped ' + unit(f.drop) : '') + '.'));
      P.set('job', null);
      F.result({ title: 'Out of the kiln', rows: rows.slice(0, 4), html: '<ul class="kiln-notes">' + notes.filter((x, i, a) => a.indexOf(x) === i).slice(0, 5).map(n => '<li>' + K.esc(n) + '</li>').join('') + '</ul>', buttons: [{ label: 'Gallery', icon: 'image', run: () => { mode = 'wheel'; newJob('free', 'free'); showMode(); F.later(gallery, 80); } }, { label: 'Throw more', go: true, run: () => { mode = 'wheel'; newJob('free', 'free'); showMode(); } }], stay: true });
    }
    // the notebook learns from every pot and tile
    function learn(r) {
      const nb = D.state.nb, s = r.set, sp = KILNS[s.kiln].spots;
      r.res.concat(r.tiles).forEach(f => {
        const c = nb.clay[f.clay] || (nb.clay[f.clay] = { n: 0, s: 0, drop: 0, dropAt: '', lo: 0, hi: 0 });
        c.n = Math.min(9999, c.n + 1); c.s += f.s;
        if (f.drop > c.drop && !f.tile) { c.drop = r1(f.drop); c.dropAt = 'cone ' + CONES[s.cone] + ', ' + sp[f.spot][0].toLowerCase() + (s.soak ? ', ' + s.soak + ' min soak' : ''); }
        if (f.ev.some(e => e[0] === 'under')) c.lo = 1; if (f.ev.some(e => e[0] === 'bloat')) c.hi = 1;
        const L2 = f.look, words = [L2.gl === 'bare' ? 'bare' : ['thin', 'even', 'thick'][L2.th], 'cone ' + CONES[s.cone], s.atm === 'red' ? 'reduction' : s.atm === 'wood' ? 'wood' : 'clean air', s.cool + ' cool'];
        if (L2.run > 1) words.push('ran ' + Math.round(L2.run) + ' mm'); if (L2.crackle > 0.5) words.push('crackled'); if (L2.crawl > 0.4) words.push('crawled'); if (L2.oil > 0.4) words.push('oil spots'); if (L2.under) words.push('underfired'); if (L2.ash > 0.4) words.push('ash');
        (nb.glz[L2.gl] = nb.glz[L2.gl] || []).push({ c: /^#[0-9a-f]{6}$/i.test(L2.col) ? L2.col : '#999999', th: L2.th, cone: s.cone, a: s.atm, cool: s.cool, w: words.join(', ') });
        nb.glz[L2.gl] = nb.glz[L2.gl].slice(-8);
        nb.spot[s.kiln + ':' + f.spot] = 1;
      });
    }
    function addGal(f, name, o, st) {
      const L2 = f.look, now = Date.now();
      D.state.gal.push({ id: K.uid().slice(0, 16), p: pack(f.pot), c: f.pot.clay, gl: L2.gl, th: L2.th, col: L2.col, col2: L2.col2 || '', brk: L2.brk || '', b: L2.body || '', gloss: L2.gloss, run: L2.run, crawl: L2.crawl, crackle: L2.crackle, oil: L2.oil, ash: L2.ash, crack: L2.crack ? 1 : 0, name: String(name).slice(0, 40), o: o ? o.id : '', st: st || 0, t: now, u: now });
      if (D.state.gal.length > 180) D.state.gal = D.state.gal.slice(-180);
      bg = null;
    }
    const lookOf = q => ({ gl: q.gl, th: q.th, col: q.col, body: q.b || (q.gl === 'bare' ? q.col : CLAYS[q.c].ox), col2: q.col2 || null, brk: q.brk || null, gloss: q.gloss, run: q.run, crawl: q.crawl, crackle: q.crackle, oil: q.oil, ash: q.ash, crack: q.crack, bare: q.gl === 'bare', speck: CLAYS[q.c].speck });
    // ---- each frame
    let hudT = 0, warnT = 0;
    function step(dt) {
      if (mode === 'wheel' && pot) {
        const on = !!(touch && touch.on);
        if (on) spin = Math.min(1, spin + dt * 5); else { coast -= dt; if (coast <= 0) spin = Math.max(0, spin - dt * 1.6); }
        phase += dt * spin * [4, 5.5, 7][P.speed];
        if (on && !pot.fall) applyTool(dt);
        if (spin > 0.05 && !pot.fall) {
          stress = wheelSag(pot, dt * spin, P.diff);
          if (pot.fall) fell();
          else if (stress > 0.8 && performance.now() - warnT > 4000) { warnT = performance.now(); F.flash(stress > 1 ? 'The wall is sagging' : 'The wall is getting tired', 1300, 0.12); }
        }
        if (wiring) { wiring.t += dt; if (wiring.t >= 0.75 && wiring.end) { const e = wiring.end; wiring.end = null; e(); } }
        SND.wheel(spin);
        draw();
        hudT += dt; if (hudT > 0.2) { hudT = 0; hud(); if (!touch && (pot.H * V.k > C.h * 0.66 || Math.max.apply(null, pot.ro) * V.k > C.w * 0.46)) setView(false); }
        if (!touch && spin <= 0 && !wiring) { L.stop(); SND.wheel(0); hud(); keep(); }
        return;
      }
      if ((mode === 'fire' || mode === 'open') && anim) {
        anim.t += dt;
        if (mode === 'fire') SND.fire(tempAt(Math.min(1, anim.t / anim.dur)));
        draw();
        if (anim.t >= anim.dur) {
          if (mode === 'fire') { mode = 'cool'; anim = null; SND.fire(0); showMode(); draw(); L.stop(); coach('The kiln has cooled. Open it.', 'door', 'door'); }
          else { anim = null; L.stop(); draw(); reveal(); }
        }
        return;
      }
      L.stop();
    }
    function fell() {
      F.play('thud'); SND.wet(0); touch = null;
      F.snack('It fell', 'Undo', () => acts.undo(), 7000);
      fellAt = performance.now();
    }

    // ---- drawing
    function shopBg() {
      const key = C.w + 'x' + C.h + ':' + D.state.gal.length;
      if (bg && bgKey === key) return bg;
      bgKey = key;
      const c = document.createElement('canvas'), k = pxk(C.w, C.h); c.width = Math.round(C.w * k); c.height = Math.round(C.h * k);
      const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      const shelf = D.state.gal.slice(-10).map(q => ({ p: unpack(q.p, q.c), st: 'fired', look: lookOf(q) })).filter(q => q.p);
      granShelf().slice(0, Math.max(0, 10 - shelf.length)).forEach(q => shelf.push(q));
      workshop(g, C.w, C.h, shelf);
      bg = c; return c;
    }
    function draw() {
      if (!C.w) return;
      const g = C.clear();
      if (mode === 'wheel') drawWheel(g);
      else drawKiln(g);
    }
    function drawWheel(g) {
      g.drawImage(shopBg(), 0, 0, C.w, C.h);
      if (!pot) return;
      const k = V.k, maxR = Math.max.apply(null, pot.ro), big = job && (job.k === 'free' || seasonOf(orderOf(job)) >= 4 || (job.k === 'daily' && D.state.at > 32)), R = Math.max(maxR * k * 1.15, Math.min(C.w * (big ? 0.38 : 0.3), big ? 190 : 150));
      wheel(g, V.x, V.y, R, phase, pot.w);
      const sway = pot.fall ? 0 : pot.wob * 2.2 * Math.sin(phase * 1.0) * Math.min(1, spin * 2) * (1 + Math.max(0, stress - 0.7) * 4);
      let x = V.x, y = V.y;
      if (wiring) { const t = wiring.t / 0.75; g.strokeStyle = 'rgba(40,30,25,.8)'; g.lineWidth = 1.5; const wx = V.x - R + 2 * R * Math.min(1, t * 2); g.beginPath(); g.moveTo(V.x - R * 1.1, V.y + 1); g.lineTo(wx, V.y + 1); g.stroke(); if (t > 0.5) { x += (t - 0.5) * 2 * C.w * 0.7; y -= Math.sin((t - 0.5) * 2 * Math.PI) * 30; } }
      // the shadow
      g.fillStyle = 'rgba(30,20,15,.28)'; g.beginPath(); g.ellipse(x + 4, y + 2, pot.ro[0] * k * 1.05, pot.ro[0] * k * 0.22, 0, 0, 6.3); g.fill();
      drawPot(g, pot, { x, y, k, e: 0.2, ph: phase, st: 'wet', sec: !!P.sec && can('section'), sway, seed: 1 });
      // the sketch, laid over
      const pc = piece(), t = pc && pc.t;
      if (t && (P.outline === 'always' || P.ol)) outlineOf(g, t, pc);
      if (P.cal) caliper(g);
      if (touch && touch.on && !touch.cal) finger(g);
      board(g);
    }
    function outlineOf(g, t, pc) {
      const R = curve(t.r), k = V.k, s = shrinkKnown(clayOf()), n = 40, top = V.y - t.h * k;
      const side = (sd, kk, hh) => { g.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n; g[i ? 'lineTo' : 'moveTo'](V.x + sd * R(u) * kk, V.y - u * hh); } g.stroke(); };
      g.save(); g.lineCap = 'round';
      if (s) { const kk = k / (1 - s), hh = t.h * k / (1 - s); g.strokeStyle = 'rgba(255,248,230,.55)'; g.lineWidth = 1.2; g.setLineDash([2, 4]); side(-1, kk, hh); side(1, kk, hh); }
      g.strokeStyle = 'rgba(40,28,20,.7)'; g.lineWidth = 1.6; g.setLineDash([6, 4]);
      const sh = t.shards;
      if (sh) { sh.forEach(w => { [-1, 1].forEach(sd => { g.beginPath(); for (let i = 0; i <= 12; i++) { const u = w[0] + (w[1] - w[0]) * i / 12; g[i ? 'lineTo' : 'moveTo'](V.x + sd * R(u) * k, V.y - u * t.h * k); } g.stroke(); }); }); }
      else { side(-1, k, t.h * k); side(1, k, t.h * k); g.beginPath(); g.moveTo(V.x - R(1) * k - 6, top); g.lineTo(V.x - R(1) * k + 6, top); g.moveTo(V.x + R(1) * k - 6, top); g.lineTo(V.x + R(1) * k + 6, top); g.stroke(); }
      g.restore();
      void pc;
    }
    const calScreenY = () => V.y - calY * Math.max(10, pot.H) * V.k;
    function caliper(g) {
      const y = calScreenY(), ym = calY * pot.H, ro = outerAt(pot, ym), w = opened(pot) && ym > pot.fl ? wallAt(pot, ym) : null, k = V.k;
      g.save();
      g.strokeStyle = 'rgba(200,60,40,.85)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(V.x - ro * k - 14, y); g.lineTo(V.x + ro * k + 14, y); g.stroke();
      g.fillStyle = 'rgba(200,60,40,.95)'; [[V.x - ro * k, 1], [V.x + ro * k, -1]].forEach(q => { g.beginPath(); g.moveTo(q[0], y); g.lineTo(q[0] - q[1] * 8, y - 5); g.lineTo(q[0] - q[1] * 8, y + 5); g.fill(); });
      const s = shrinkKnown(clayOf()), lines = ['Ø ' + unit(ro * 2), 'h ' + unit(ym)].concat(w != null ? ['wall ' + unit(w, 1)] : []).concat(s ? ['fired ≈ Ø ' + unit(ro * 2 * (1 - s))] : []);
      g.font = '600 12px system-ui,sans-serif'; const tw = Math.max.apply(null, lines.map(l => g.measureText(l).width)) + 14, bx = Math.min(C.w - tw - 6, V.x + ro * k + 18), bh = lines.length * 15 + 8, up = Math.max(6, Math.min(y - bh, C.h - bh - 42)),
        by = bx + tw > C.w - 54 && up < 156 ? Math.max(156, Math.min(y + 12, C.h - bh - 42)) : up;   // not under the round buttons
      g.fillStyle = 'rgba(255,250,240,.92)'; K.rr(g, bx, by, tw, lines.length * 15 + 8, 6); g.fill();
      g.fillStyle = '#5a2418'; g.textBaseline = 'top'; lines.forEach((l, i) => g.fillText(l, bx + 7, by + 5 + i * 15));
      // the grip at the side, to drag the height
      g.fillStyle = 'rgba(200,60,40,.9)'; g.beginPath(); g.arc(V.x - ro * k - 22, y, 7, 0, 6.3); g.fill();
      g.restore();
    }
    function finger(g) {
      const t = touch; if (!t) return;
      const x = t.cx, y = t.cy;
      g.save(); g.globalAlpha = 0.85;
      if (P.tool === 'rib') { g.fillStyle = '#a3683a'; g.beginPath(); g.ellipse(x, y, 7, 16, 0.2 * t.side, 0, 6.3); g.fill(); }
      else if (P.tool === 'sponge') { g.fillStyle = '#e2c25c'; K.rr(g, x - 11, y - 8, 22, 16, 6); g.fill(); g.fillStyle = 'rgba(150,110,40,.6)'; [[-4, -2], [3, 2], [5, -3]].forEach(q => { g.beginPath(); g.arc(x + q[0], y + q[1], 1.6, 0, 6.3); g.fill(); }); }
      else if (P.tool === 'needle') { g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 22 * t.side, y - 10); g.lineTo(x, y); g.stroke(); g.strokeStyle = 'rgba(200,60,40,.8)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(V.x - Math.max.apply(null, pot.ro) * V.k - 10, y); g.lineTo(V.x + Math.max.apply(null, pot.ro) * V.k + 10, y); g.stroke(); g.setLineDash([]); }
      else { const sl = mixA([232, 190, 160], hex2(CLAYS[pot.clay].wet), cl(0.25 + pot.w * 0.5, 0, 0.8)); g.fillStyle = rgb(sl); g.globalAlpha = 0.8; g.strokeStyle = 'rgba(120,80,60,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 6.3); g.fill(); g.stroke(); if (P.tool === 'pull') { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x - 4, y - 9); g.moveTo(x, y - 14); g.lineTo(x + 4, y - 9); g.stroke(); } }
      g.restore();
    }
    // the ware board: what is already thrown for this order
    function board(g) {
      if (!job || !job.pcs.length) return;
      const list = job.pcs.map(x => (x ? unpackFull(x.p) : null)), n = PCS().length > 1 ? PCS().length : list.length;
      const bw = Math.min(C.w * 0.42, 40 + n * 34), bh = 46, bx = C.w - bw - 8, by = C.h - bh - 8;
      g.fillStyle = '#9b7a55'; K.rr(g, bx, by + bh - 9, bw, 9, 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(bx + 4, by + bh, bw - 8, 3);
      const maxH = Math.max(30, ...list.filter(Boolean).map(p => p.H)), maxR = Math.max(20, ...list.filter(Boolean).map(p => Math.max.apply(null, p.ro)));
      const k = Math.min((bh - 12) / maxH, (bw - 12) / n / (maxR * 2.2));
      for (let i = 0; i < n; i++) { const p = list[i], cx = bx + (i + 0.5) * bw / n; if (p) drawPot(g, p, { x: cx, y: by + bh - 9, k, e: 0.2, st: 'dry', seed: i }); else { g.strokeStyle = 'rgba(255,255,255,.45)'; g.setLineDash([2, 3]); g.strokeRect(cx - 8, by + bh - 30, 16, 20); g.setLineDash([]); } }
    }
    function drawKiln(g) {
      const kn = job.kiln ? job.kiln.set.kiln : 'electric';
      const T = mode === 'fire' && anim ? tempAt(Math.min(1, anim.t / anim.dur)) : 0, hot = heat(T);
      const glow = mode === 'fire' ? hot[3] : mode === 'open' && anim ? Math.max(0, 0.55 - anim.t / anim.dur * 0.6) : 0;
      const door = mode === 'fire' || mode === 'cool' ? 1 : mode === 'open' && anim ? Math.max(0, 1 - anim.t / (anim.dur * 0.45)) : 0;
      const area = { w: C.w, h: mode === 'fire' ? C.h * 0.72 : C.h };
      spots = kilnScene(g, area.w, area.h, kn, glow, door);
      const K2 = job.kiln;
      if (door < 1 && K2) {
        const showFired = mode === 'open' && out, list = showFired ? out.res.map(r => r.pot) : kilnPots(), tiles = showFired ? out.tiles : K2.tiles.map((t, i) => ({ tile: t, spot: (i * 3 + 1) % spots.length }));
        const maxH = Math.max(30, ...list.map(p => p.H)), maxR = Math.max(20, ...list.map(p => Math.max.apply(null, p.ro))), sp0 = spots[0] || { w: 100, h: 100 };
        const k = Math.min(sp0.h * 0.84 / maxH, sp0.w * 0.8 / (maxR * 2));
        tiles.forEach((t, i) => { const r = spots[t.spot]; if (!r) return; const tx = r.x + r.w - 16 - (i % 2) * 10, ty = r.base; const c = showFired ? t.look.col : swatch(t.tile.g, t.tile.th); g.fillStyle = showFired ? c : '#d8cdb8'; g.fillRect(tx - 5, ty - 22, 10, 22); if (!showFired) { g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(tx - 5, ty - 22, 10, 12); g.globalAlpha = 1; } });
        list.forEach((p, i) => {
          const r = spots[K2.sp[i]]; if (!r) return;
          const cx = r.x + r.w / 2, base = r.base;
          if (sel === i && !showFired) { g.strokeStyle = 'rgba(255,220,150,.95)'; g.lineWidth = 2.5; g.setLineDash([5, 4]); K.rr(g, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 8); g.stroke(); g.setLineDash([]); }
          g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx + 3, base, Math.max.apply(null, p.ro) * k, 4, 0, 0, 6.3); g.fill();
          if (showFired) drawPot(g, p, { x: cx, y: base, k, e: 0.18, st: 'fired', look: out.res[i].look, seed: i + 3 });
          else { drawPot(g, p, { x: cx, y: base, k, e: 0.18, st: 'dry', seed: i + 3 }); const gz = K2.gl[i]; if (gz && gz.g !== 'bare') { g.fillStyle = swatch(gz.g, gz.th); g.beginPath(); g.arc(cx + Math.max.apply(null, p.ro) * k + 8, base - 8, 6, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.stroke(); } }
        });
        if (!showFired && kd && kd.i >= 0 && kd.mx != null && Math.hypot(kd.mx - kd.x, kd.my - kd.y) > 10) {      // carried, above the finger
          const p = list[kd.i]; g.globalAlpha = 0.85; drawPot(g, p, { x: kd.mx, y: kd.my + 6, k, e: 0.18, st: 'dry', seed: kd.i + 3 }); g.globalAlpha = 1;
          const to = spotAt(kd.mx, kd.my); if (to >= 0) { const r = spots[to]; g.strokeStyle = 'rgba(255,220,150,.9)'; g.lineWidth = 2; K.rr(g, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 8); g.stroke(); }
        }
        if (!showFired) {
          g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
          spots.forEach((r, i) => { const known = D.state.nb.spot[kn + ':' + i], off = KILNS[kn].spots[i][1]; g.fillStyle = 'rgba(255,240,220,.72)'; g.fillText(KILNS[kn].spots[i][0] + (known ? (off > 0.3 ? ' · hot' : off < -0.3 ? ' · cool' : '') : ''), r.x + 6, r.y + 4); });
        }
        if (mode === 'open' && anim) { const a = Math.max(0, 0.7 - anim.t / anim.dur); g.fillStyle = 'rgba(255,180,90,' + a * 0.5 + ')'; g.fillRect(0, 0, C.w, C.h); }
      }
      if (mode === 'fire' && anim) fireChart(g, area.h, T);
      if (mode === 'cool') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, C.h - 34, C.w, 34); g.fillStyle = '#f3e6d4'; g.font = '600 13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Cool enough to open', C.w / 2, C.h - 17); }
    }
    function fireChart(g, top, T) {
      const pts = anim.pts, Tt = pts[pts.length - 1][0], x0 = 16, x1 = C.w - 16, y0 = top + 14, y1 = C.h - 22, X = t => x0 + t / Tt * (x1 - x0), Y = v => y1 - v / 1350 * (y1 - y0), k = Math.min(1, anim.t / anim.dur);
      g.fillStyle = '#1f1a17'; g.fillRect(0, top, C.w, C.h - top);
      g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(224,120,42,.35)'; g.lineWidth = 2; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.stroke();
      g.strokeStyle = '#ff9a3c'; g.lineWidth = 3; g.beginPath(); const n = 60; for (let i = 0; i <= n * k; i++) { const t = i / n; g[i ? 'lineTo' : 'moveTo'](X(t * Tt), Y(tempAt(t))); } g.stroke();
      const hot = heat(T); g.fillStyle = hot[3] ? rgb(hot.slice(0, 3)) : '#ccc'; g.beginPath(); g.arc(X(k * Tt), Y(T), 5, 0, 6.3); g.fill();
      g.fillStyle = '#f3e6d4'; g.font = '600 13px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('Hour ' + Math.round(k * Tt) + ' · ' + (P.units === 'in' ? Math.round(T * 9 / 5 + 32) + '°F' : Math.round(T) + '°C'), x0, top + 2);
      g.textAlign = 'right'; g.fillStyle = 'rgba(243,230,212,.6)'; g.fillText('Tap to skip', x1, top + 2);
    }

    // ---- the buttons
    const acts = {
      order: () => orderSheet(),
      sec: () => { P.set('sec', P.sec ? 0 : 1); did('section'); hud(); draw(); },
      cal: () => { P.set('cal', P.cal ? 0 : 1); did('cal'); if (P.cal) coach('Drag the red dot up and down to measure', 'cal', 'caldrag'); hud(); draw(); },
      ol: () => { P.set('ol', P.ol ? 0 : 1); hud(); draw(); },
      undo: () => { if (mode !== 'wheel') return; const u = undo.pop(); if (!u) return; try { const p = JSON.parse(u); pot = p; } catch (e) {} touch = null; F.play('tap'); hud(); draw(); keep(); },
      fresh: () => { if (mode !== 'wheel') return; undo.push(JSON.stringify(pot)); const u = undo.slice(-1); pot = lump(lumpFor(piece() && piece().t, clayOf()), clayOf()); undo = u; F.play('thud', { loud: 0.6 }); hud(); draw(); keep(); },
      tokiln: () => toKiln(),
      wire: () => wire(),
      towheel: () => { mode = 'wheel'; if (job.k !== 'free') { job.pcs = []; job.i = 0; job.step = null; } freshLump(); showMode(); keep(); },
      glaze: () => glazeSheet(), tiles: () => { if (!can('tiles')) { F.flash('Tiles come with the second season', 1500, 0.3); return; } tilesSheet(); }, firing: () => firingSheet(),
      fire: () => fire(),
      opendoor: () => { if (mode !== 'cool') return; did('door'); mode = 'open'; anim = { t: 0, dur: K.still() ? 0.3 : 2.4 }; showMode(); L.start(); F.play('slide'); },
      skip: () => { story.q = []; story.end(); },
      next: () => story.next()
    };
    F.acts(acts);
    F.on(F.q('.kiln-tools'), 'click', e => { const b = e.target.closest('[data-tool]'); if (b) pickTool(b.dataset.tool); });

    // ---- sheets
    function orderSheet() {
      const o = orderOf(job); if (!o || !o.t) return;
      const who = person(o.who), cv = document.createElement('canvas'), box = K.el('div', { class: 'kiln-order' });
      const multi = PCS().length > 1 ? Math.min(job.i, PCS().length - 1) : null;
      box.append(cv);
      const t = multi != null ? PCS()[multi].t : o.t, lines = [];
      if (multi != null) lines.push('This piece: ' + PCS()[multi].name + (PCS().length > 1 ? ' (' + (multi + 1) + ' of ' + PCS().length + ')' : ''));
      lines.push('Fired: ' + unit(t.h) + ' tall, Ø ' + unit(Math.max.apply(null, t.r) * 2) + (t.wall ? ', walls ' + unit(t.wall[0]) + '–' + unit(t.wall[1]) : ''));
      lines.push(CLAYS[o.clay || 'buff'].name + (shrinkKnown(o.clay || 'buff') ? ': shrinks about ' + Math.round(shrinkKnown(o.clay || 'buff') * 100) + '%' : ': shrink not yet measured'));
      box.append(K.el('div', { class: 'kiln-olines', html: lines.map(l => '<p>' + K.esc(l) + '</p>').join('') }));
      const lines2 = (o.intro || []).filter(x => x[0] === o.who).slice(-1);
      if (lines2.length) box.append(K.el('p', { class: 'kiln-quote' }, '“' + lines2[0][1] + '”'));
      const sh = F.sheet({ title: (who ? who.name + ': ' : '') + o.name, node: box, buttons: [{ label: 'Back to the wheel', go: true }] });
      F.later(() => { const w = Math.min(sh.body.clientWidth || 320, 460), h = Math.round(w * 0.78), c = mkCanvas(cv, w, h); drawSketch(c.g, w, h, o, { unit, piece: multi }); }, 0);
    }
    function mkCanvas(node, w, h) { const k = pxk(w, h); node.width = Math.round(w * k); node.height = Math.round(h * k); node.style.width = w + 'px'; node.style.height = h + 'px'; const g = node.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h }; }
    function ordersSheet() {
      if (!S) return;
      const box = K.el('div', { class: 'kiln-list' }), at = D.state.at;
      for (let s = 1; s <= 7; s++) {
        const list = ORD().map((o, i) => [o, i]).filter(x => x[0].s === s);
        if (!list.length || list[0][1] > at) continue;
        box.append(K.el('h3', {}, s + ' · ' + SEASONS[s]));
        list.forEach(([o, i]) => {
          if (i > at) return;
          const who = person(o.who), st = D.state.done[o.id] || 0;
          const b = K.el('button', { type: 'button', class: 'kiln-li' + (i === at ? ' now' : ''), html: '<span><b>' + K.esc(o.name) + '</b><small>' + K.esc(who ? who.name : '') + '</small></span>' + (st ? K.stars(st) : i === at ? '<em>now</em>' : '') });
          b.addEventListener('click', () => startOrder(i, i < at));
          box.append(b);
        });
      }
      F.sheet({ title: 'Orders · ' + Object.keys(D.state.done).length + ' of ' + ORD().length, node: box, full: true });
    }
    function notebook() {
      const nb = D.state.nb, box = K.el('div', { class: 'kiln-nb' });
      let h = '<h3>Clays</h3>';
      const cs = ALL.clays.filter(c => avail().clays.has(c) || nb.clay[c]);
      h += '<table class="kiln-t"><tr><th>Clay</th><th>Shrank</th><th>Worst drop</th></tr>' + cs.map(c => { const n = nb.clay[c]; return '<tr><td>' + K.esc(CLAYS[c].name) + '</td><td>' + (n && n.n ? Math.round(n.s / n.n * 1000) / 10 + '% <small>(' + n.n + ')</small>' : '—') + '</td><td>' + (n && n.drop ? K.esc(unit(n.drop, 1)) + ' <small>' + K.esc(n.dropAt) + '</small>' : '—') + '</td></tr>' + (n && (n.lo || n.hi) ? '<tr><td></td><td colspan="2"><small>' + (n.lo ? 'Too cool: stays porous. ' : '') + (n.hi ? 'Too hot: it bloats.' : '') + '</small></td></tr>' : ''); }).join('') + '</table>';
      h += '<h3>Glazes</h3><div class="kiln-sws">';
      const gs = Object.keys(nb.glz).filter(g => nb.glz[g].length);
      if (!gs.length) h += '<p class="ck-p">Nothing fired yet. Test tiles fill this in too.</p>';
      gs.forEach(g => { nb.glz[g].slice(-4).forEach(r => { h += '<div class="kiln-swr"><i style="background:' + r.c + '"></i><span><b>' + K.esc(GLAZES[g].name) + '</b><small>' + K.esc(r.w) + '</small></span></div>'; }); });
      h += '</div><h3>Kiln places</h3>';
      ['electric', 'gas', 'wood'].filter(k => avail().kilns.has(k)).forEach(kn => {
        h += '<p class="ck-p"><b>' + K.esc(KILNS[kn].name) + ':</b> ' + KILNS[kn].spots.map((sp, i) => nb.spot[kn + ':' + i] ? K.esc(sp[0]) + ' ' + (sp[1] > 0.3 ? 'hot' : sp[1] < -0.3 ? 'cool' : 'even') : null).filter(Boolean).join(', ') + (KILNS[kn].spots.some((x, i) => !nb.spot[kn + ':' + i]) ? (KILNS[kn].spots.some((x, i) => nb.spot[kn + ':' + i]) ? '; the rest not yet tried.' : 'not yet tried.') : '.') + '</p>';
      });
      box.innerHTML = h;
      F.sheet({ title: 'Notebook', node: box, full: true });
    }
    function journal() {
      if (!S) return;
      const box = K.el('div', { class: 'kiln-jr' }), at = D.state.at;
      let h = '';
      const card = S.recipe;
      if (D.state.done[card.seen]) {
        h += '<div class="kiln-recipe"><b>' + K.esc(card.title) + '</b><ol>' + card.lines.map((l, i) => '<li>' + K.esc(i === 6 ? (D.state.done[card.found] ? card.last : '') : l) + '</li>').join('') + '</ol>' + (D.state.done[card.found] ? '' : '<i class="kiln-torn"></i>') + '</div>';
      }
      const marks = Object.keys(S.marks).filter(m => D.state.marks[m]);
      h += '<h3>Under the feet · ' + marks.length + ' of ' + Object.keys(S.marks).length + '</h3>';
      h += marks.length ? '<ul class="kiln-marks">' + marks.map(m => '<li><b>' + K.esc(S.marks[m].text) + '</b><small>' + K.esc(S.marks[m].where) + '</small></li>').join('') + '</ul>' : '<p class="ck-p">Gran wrote something under every foot. Turn her pots over when you find them.</p>';
      h += '<h3>So far</h3>';
      ORD().forEach((o, i) => {
        if (i > at || !D.state.seen[o.id]) return;
        const all = (i === 0 || ORD()[i - 1].s !== o.s) && S.seasons[o.s] ? S.seasons[o.s].intro || [] : [];
        if (all.length) h += '<h4>' + K.esc(SEASONS[o.s]) + '</h4>' + all.map(l => line(l)).join('');
        h += (o.intro || []).map(l => line(l)).join('');
        if (D.state.done[o.id]) h += (o.after || []).map(l => line(l)).join('');
      });
      box.innerHTML = h;
      F.sheet({ title: 'Journal', node: box, full: true });
      function line(l) { const who = person(l[0]); return '<p class="kiln-jl' + (l[0] === 'you' ? ' you' : l[0] === 'gran' ? ' gran' : '') + '">' + (who ? '<b>' + K.esc(who.name.split(' ')[0]) + '</b> ' : '') + K.esc(l[1]) + '</p>'; }
    }
    function gallery() {
      const list = D.state.gal.slice().reverse(), box = K.el('div', { class: 'kiln-gal' });
      if (!list.length) box.append(K.el('p', { class: 'ck-p' }, 'Fired pots end up on these shelves.'));
      const w = 92, h = 104;
      list.forEach(q => {
        const p = unpack(q.p, q.c); if (!p) return;
        const b = K.el('button', { type: 'button', class: 'kiln-gi', 'aria-label': q.name || 'Pot' }), cv = document.createElement('canvas'), c = mkCanvas(cv, w, h);
        c.g.fillStyle = '#8a6a4a'; c.g.fillRect(0, h - 12, w, 12); c.g.fillStyle = 'rgba(0,0,0,.18)'; c.g.fillRect(0, h - 4, w, 4);
        const k = Math.min((h - 22) / p.H, (w - 14) / (Math.max.apply(null, p.ro) * 2));
        drawPot(c.g, p, { x: w / 2, y: h - 12, k, e: 0.18, st: 'fired', look: lookOf(q), seed: q.t % 97 });
        b.append(cv, K.el('span', {}, q.name || 'Pot'));
        if (q.st) b.insertAdjacentHTML('beforeend', K.stars(q.st));
        b.addEventListener('click', () => potSheet(q));
        box.append(b);
      });
      F.sheet({ title: 'Gallery · ' + K.plural(list.length, 'pot'), node: box, full: true });
    }
    function potSheet(q) {
      const p = unpack(q.p, q.c); if (!p) return;
      const box = K.el('div', { class: 'kiln-pot' }), cv = document.createElement('canvas'), m = measure(p);
      const name = K.el('input', { class: 'ck-in', type: 'text', maxlength: '40', value: q.name || '', 'aria-label': 'Name', placeholder: 'Name this pot' });
      box.append(cv, name, K.el('p', { class: 'ck-p' }, unit(m.h) + ' tall · Ø ' + unit(m.d) + ' · ' + CLAYS[q.c].name + ' · ' + GLAZES[q.gl].name));
      let ph = 0, spinL = null, c = null;
      const paint = () => { const g = c.g; g.clearRect(0, 0, c.w, c.h); const gr = g.createLinearGradient(0, 0, 0, c.h); gr.addColorStop(0, '#e9dcc6'); gr.addColorStop(1, '#c9b494'); g.fillStyle = gr; g.fillRect(0, 0, c.w, c.h); g.fillStyle = '#8a6a4a'; g.fillRect(0, c.h - 24, c.w, 24); const k = 0.8 * Math.min((c.h - 50) / p.H, (c.w - 40) / (Math.max.apply(null, p.ro) * 2)); drawPot(g, p, { x: c.w / 2, y: c.h - 24, k, e: 0.2, ph, st: 'fired', look: lookOf(q), seed: q.t % 97 }); };
      F.later(() => { const w = Math.min(box.clientWidth || 300, 420), h = Math.round(w * 0.9); c = mkCanvas(cv, w, h); paint(); if (!K.still()) { spinL = F.loop(dt => { ph += dt * 0.6; paint(); }); } }, 0);
      const done = () => { if (spinL) spinL.stop(); const v = name.value.trim().slice(0, 40), cur = D.state.gal.find(x => x.id === q.id) || q; if (v !== cur.name) { cur.name = q.name = v; cur.u = Date.now(); D.save(); } };
      F.sheet({ title: q.name || 'A pot', node: box, live: true, closed: done, buttons: [{ label: 'Share a picture', icon: 'share', run: () => { done(); snap(q, p); return false; } }, { label: 'Done', go: true }] });
    }
    function snap(q, p) {
      const c = document.createElement('canvas'); c.width = 900; c.height = 1100; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 1100); gr.addColorStop(0, '#efe4d0'); gr.addColorStop(1, '#c7b190'); g.fillStyle = gr; g.fillRect(0, 0, 900, 1100);
      g.fillStyle = '#7d6145'; g.fillRect(0, 900, 900, 200);
      const k = Math.min(700 / p.H, 640 / (Math.max.apply(null, p.ro) * 2));
      drawPot(g, p, { x: 450, y: 900, k, e: 0.2, st: 'fired', look: lookOf(q), seed: q.t % 97 });
      g.fillStyle = '#3a2a1e'; g.font = '600 44px Georgia,serif'; g.textAlign = 'center'; g.fillText(q.name || 'A pot', 450, 1000);
      g.font = '28px Georgia,serif'; g.fillStyle = '#f3e6d4'; g.fillText('Kiln', 450, 1060);
      c.toBlob(b => { if (b) K.give(b, (q.name || 'pot').replace(/[^\w-]+/g, '-').slice(0, 30) + '.png'); }, 'image/png');
    }
    function settings() {
      const box = K.el('div', { class: 'kiln-set' }), row = (label, node) => box.append(K.el('div', { class: 'kiln-row' }, [K.el('span', { class: 'ck-k' }, label), node]));
      row('Clay', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); } }));
      row('Wheel', K.seg({ options: [[0, 'Slow'], [1, 'Steady'], [2, 'Fast']], value: P.speed, onChange: v => P.set('speed', v) }));
      row('Outline', K.seg({ options: [['ask', 'When asked'], ['always', 'Always']], value: P.outline, onChange: v => { P.set('outline', v); hud(); draw(); } }));
      row('Hand', K.seg({ options: [['r', 'Right'], ['l', 'Left']], value: P.hand, onChange: v => { P.set('hand', v); F.root.classList.toggle('kiln-left', v === 'l'); } }));
      row('Units', K.seg({ options: [['mm', 'mm'], ['in', 'inches']], value: P.units, onChange: v => { P.set('units', v); hud(); draw(); drawCard(); } }));
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); if (!v) SND.hush(); } }));
      box.append(K.toggle({ label: 'Wheel and fire sounds', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); if (!v) SND.hush(); } }));
      if (job && job.k === 'free') {
        row('Free clay', K.seg({ options: ALL.clays.map(c => [c, CLAYS[c].name.split(' ')[0]]), value: job.free.clay, onChange: v => { job.free.clay = v; P.set('fclay', v); acts.fresh(); } }));
        row('Lump', K.stepper({ value: job.free.g, min: 300, max: 6000, step: 100, show: v => K.num(v / 1000, 1) + ' kg', onChange: v => { job.free.g = v; P.set('fg', v); } }));
      }
      box.append(K.el('button', { type: 'button', class: 'ck-b no', html: K.icon('trash') + '<span>Start over</span>', onclick: () => startOver() }));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Done', go: true }] });
    }
    async function startOver() {
      const yes = await F.confirm({ title: 'Start over?', text: 'All seasons, the notebook and the gallery go back to the beginning.', ok: 'Start over', no: true });
      if (!yes) return;
      D.state = clean({}); D.save(); P.set('job', null); bg = null;
      F.unsheet(); startOrder(0);
    }
    function lockedTools() { return TOOL_KEYS.filter(t => !can(t)); }
    void lockedTools;

    function layout() { relay(); }
    function relay() {
      F.root.classList.toggle('kiln-narrow', (F.w || 400) < 370);
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const k = pxk(w, h);
      C.el.width = Math.round(w * k); C.el.height = Math.round(h * k); C.el.style.width = w + 'px'; C.el.style.height = h + 'px'; C.w = w; C.h = h; C.k = k; C.g.setTransform(k, 0, 0, k, 0, 0);
      const small = w < 360, cw = small ? 64 : w > 600 ? 100 : 78, ch = Math.round(cw * 1.22);
      CC.size(cw, ch);
      if (job) drawCard();
      bg = null;
      if (pot) setView(true);
      draw();
    }
    function save() { keep(); }
    function back() { if (story.on) { acts.skip(); return true; } return false; }

    // ---- begin: the story file, then straight to the wheel
    F.root.classList.toggle('kiln-left', P.hand === 'l');
    const go = () => {
      S = window.__kilnStory;
      if (!resume()) { const i = curIdx(); if (D.state.at >= ORD().length) startFree(); else startOrder(i); }
      else { showMode(); if (mode === 'wheel') coachFor(); }
      relay();
    };
    ready = true;
    if (window.__kilnStory) go(); else K.load(STORY_URL).then(go, () => { F.flash('The orders could not be loaded', 3000, 0.4); newJob('free', 'free'); showMode(); relay(); });
    F.peek = () => ({ mode, job, pot, P, D, S, out, story, V, measure: pot ? measure(pot) : null, acts, Rules, tool: P.tool, spots, wiring, startOrder, fire, toKiln, setPot: p => { pot = p; hud(); draw(); } });
  }
  // what she left on the shelves: some fired, some never fired
  let granPots = null;
  function granShelf() {
    if (granPots) return granPots;
    const P2 = (h, rs, clay) => build(h, curve(rs), 5, 7, clay || 'buff'), Lk = (gl, col, col2, extra) => Object.assign({ gl, th: 1, col, col2, brk: null, gloss: gl === 'bare' ? 0.06 : 0.85, run: 0, crawl: 0, crackle: 0, oil: 0, ash: 0, bare: gl === 'bare', speck: 0.2, body: '#c8aa83' }, extra || {});
    granPots = [
      { p: P2(80, [34, 36, 37, 38]), st: 'fired', look: Lk('tenmoku', '#3b2111', '#1a110b', { brk: '#a3561f' }) },
      { p: P2(150, [36, 50, 52, 40, 24, 28]), st: 'fired', look: Lk('celadon', '#aac7b0', '#7ea791', { crackle: 0.4 }) },
      { p: P2(60, [30, 52, 64, 68]), st: 'dry' },
      { p: P2(120, [40, 48, 50, 46, 38], 'red'), st: 'fired', look: Lk('bare', '#b9572f', null, { body: '#b9572f' }) },
      { p: P2(170, [40, 48, 46, 30, 14, 14, 16]), st: 'fired', look: Lk('blue', '#2f577f', '#79a5c3', { run: 5, brk: '#c7b48c' }) },
      { p: P2(90, [38, 42, 44, 45]), st: 'dry' },
      { p: P2(110, [44, 54, 56, 52, 40]), st: 'fired', look: Lk('white', '#ebe5d8', '#f5f1e8') },
      { p: P2(70, [32, 34, 35, 36], 'porc'), st: 'dry' },
      { p: P2(130, [38, 46, 48, 44, 34, 30]), st: 'fired', look: Lk('copper', '#8e1c22', '#5a0f16', { brk: '#ece4d8' }) },
      { p: P2(100, [40, 48, 50, 48, 42]), st: 'fired', look: Lk('bare', '#9a8060', null, { ash: 0.6, body: '#9a8060', gloss: 0.2 }) }
    ];
    return granPots;
  }
  const pxk = (w, h) => Math.max(1, Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(4e6 / Math.max(1, w * h))));

  Cade.registerWidget({
    name: 'Kiln',
    description: "Throw pots on a turning wheel to match each customer's sketch, then fire them: the clay shrinks and sags, the glazes run — seven seasons in your grandmother's workshop",
    icon: '🏺',
    tags: 'game,simulation,pottery,clay,craft,relaxing,story,wheel,ceramics,glaze,firing,sculpt',
    open: openKiln
  });
})();
