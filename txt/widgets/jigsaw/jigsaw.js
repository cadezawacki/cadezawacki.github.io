/* Jigsaw — a picture (your photo, or one of twelve painted here from a seed) cut into 12 to 150 real
 * jigsaw pieces. Pieces wait in a tray, are dragged onto the table, snap to their neighbors (groups)
 * and to their place. Puzzles under way are kept, several at once.
 * The cutting, snapping and keeping need no page: node txt/widgets/jigsaw/jigsaw.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Cutting. A puzzle of cols × rows cells of cw × ch picture pixels. Every inner edge is one curve
  // of three cubic pieces, worked out once: the two pieces beside it use the same points (one of
  // them backwards), so they fit exactly.
  // =========================================================================
  const COUNTS = [12, 24, 48, 80, 150];
  const GRIDS = { 12: [3, 4], 24: [4, 6], 48: [6, 8], 80: [8, 10], 150: [10, 15] };   // [short, long]
  function grid(n, wide) { const g = GRIDS[n] || GRIDS[24]; return wide ? [g[1], g[0]] : [g[0], g[1]]; }

  // one edge from a to b (absolute points), the knob to the side `s` (+1: to the left of a→b turned
  // clockwise, i.e. down for a left-to-right edge), sized by `m` (the smaller side of a cell)
  function edgeCurve(a, b, e, m) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy * e.s, ny = ux * e.s;
    const P = (u, v) => [a[0] + ux * u * len + nx * v * m, a[1] + uy * u * len + ny * v * m];
    const t = e.t, B = e.b, C = e.c, D = e.d;
    return [P(0, 0), P(0.2, e.a), P(0.5 + B + D, -t + C), P(0.5 - t + B, t + C), P(0.5 - 2 * t + B - D, 3 * t + C), P(0.5 + 2 * t + B - D, 3 * t + C), P(0.5 + t + B, t + C), P(0.5 + B + D, -t + C), P(0.8, e.e), P(1, 0)];
  }
  function cut(cols, rows, cw, ch, seed) {
    const r = K.rng('jigsaw-cut:' + seed), m = Math.min(cw, ch);
    const edge = () => { const j = () => (r() * 2 - 1) * 0.035; return { s: r() < 0.5 ? 1 : -1, t: 0.085 + r() * 0.025, a: j(), b: j(), c: j(), d: j(), e: j() }; };
    // h[y][x]: the edge on line y (1 … rows-1) from (x, y) to (x+1, y); v[y][x]: on line x (1 … cols-1) from (x, y) to (x, y+1)
    const h = [], v = [];
    for (let y = 0; y <= rows; y++) { h[y] = []; for (let x = 0; x < cols; x++) h[y][x] = y > 0 && y < rows ? edgeCurve([x * cw, y * ch], [(x + 1) * cw, y * ch], edge(), m) : null; }
    for (let y = 0; y < rows; y++) { v[y] = []; for (let x = 0; x <= cols; x++) v[y][x] = x > 0 && x < cols ? edgeCurve([x * cw, y * ch], [x * cw, (y + 1) * ch], edge(), m) : null; }
    const back = c => [c[9], c[8], c[7], c[6], c[5], c[4], c[3], c[2], c[1], c[0]];
    const line = (a, b) => [a, b];
    const pieces = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const x0 = x * cw, y0 = y * ch, x1 = x0 + cw, y1 = y0 + ch;
      // clockwise: top (left → right), right (down), bottom (right → left), left (up)
      const sides = [h[y][x] || line([x0, y0], [x1, y0]), v[y][x + 1] || line([x1, y0], [x1, y1]), h[y + 1][x] ? back(h[y + 1][x]) : line([x1, y1], [x0, y1]), v[y][x] ? back(v[y][x]) : line([x0, y1], [x0, y0])];
      pieces.push({ i: y * cols + x, cx: x, cy: y, x0, y0, sides, edge: x === 0 || y === 0 || x === cols - 1 || y === rows - 1 });
    }
    return { cols, rows, cw, ch, pad: Math.ceil(m * 0.42), pieces };
  }
  // a side as points (curves flattened), for hit tests and the tests
  function flat(side, k) {
    if (side.length === 2) return [side[0]];
    const o = [];
    for (let s = 0; s < 3; s++) { const p = side.slice(s * 3, s * 3 + 4); for (let i = 0; i < k; i++) { const t = i / k, u = 1 - t; o.push([u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0], u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]]); } }
    return o;
  }
  const outline = (pc, k) => [].concat(...pc.sides.map(s => flat(s, k || 10)));
  function inside(poly, x, y) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    return c;
  }

  // =========================================================================
  // A game. P[i] = { x, y: where the cell's corner lies on the table (as if not turned), r: quarter
  // turns, g: group (its smallest piece), at: 0 tray, 1 table, 2 in place }. The board is the
  // picture's rectangle at 0, 0.
  // =========================================================================
  function deal(o) {
    const [cols, rows] = o.grid || grid(o.n, o.wide), r = K.rng('jigsaw-deal:' + o.seed);
    const P = [];
    for (let i = 0; i < cols * rows; i++) P.push({ x: 0, y: 0, r: o.rot ? r.int(4) : 0, g: i, at: 0 });
    return { v: 1, id: o.id || String(o.seed), pic: o.pic, seed: o.seed, n: cols * rows, cols, rows, w: o.w, h: o.h, rot: !!o.rot, P, tray: r.shuffle(P.map((p, i) => i)), t: 0, made: o.made || 0, done: false };
  }
  const cellW = G => G.w / G.cols, cellH = G => G.h / G.rows;
  const members = (G, g) => { const o = []; G.P.forEach((p, i) => { if (p.g === g) o.push(i); }); return o; };
  // turn a vector by r quarter turns, clockwise on the screen
  const turn = (x, y, r) => { r = ((r % 4) + 4) % 4; return r === 0 ? [x, y] : r === 1 ? [-y, x] : r === 2 ? [-x, -y] : [y, -x]; };
  const center = (G, i) => [G.P[i].x + cellW(G) / 2, G.P[i].y + cellH(G) / 2];
  function moveGroup(G, g, dx, dy) { members(G, g).forEach(i => { G.P[i].x += dx; G.P[i].y += dy; }); }
  // a quarter turn of a group around the center of piece `about`
  function rotate(G, g, about) {
    const [ox, oy] = center(G, about), w = cellW(G), h = cellH(G);
    members(G, g).forEach(i => { const p = G.P[i], [cx, cy] = center(G, i), d = turn(cx - ox, cy - oy, 1); p.x = ox + d[0] - w / 2; p.y = oy + d[1] - h / 2; p.r = (p.r + 1) % 4; });
  }
  // After a group was put down: joins with neighbors that lie where they belong (and turned alike),
  // then the board if it is near its place and upright. → { joined, placed }
  function snap(G, g, tol) {
    const w = cellW(G), h = cellH(G); tol = tol == null ? Math.min(w, h) * 0.22 : tol;
    let joined = 0, more = true;
    while (more) {
      more = false;
      const mine = members(G, g);
      for (const a of mine) {
        const pa = G.P[a], ax = a % G.cols, ay = Math.floor(a / G.cols);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const bx = ax + dx, by = ay + dy; if (bx < 0 || by < 0 || bx >= G.cols || by >= G.rows) continue;
          const b = by * G.cols + bx, pb = G.P[b];
          if (pb.g === g || pb.at === 0 || pb.r !== pa.r) continue;
          const ca = center(G, a), cb = center(G, b), d = turn(dx * w, dy * h, pa.r), ex = ca[0] + d[0], ey = ca[1] + d[1];
          if (Math.hypot(cb[0] - ex, cb[1] - ey) > tol) continue;
          // the moved group comes to the one lying still
          moveGroup(G, g, cb[0] - ex, cb[1] - ey);
          const to = Math.min(g, pb.g), from = Math.max(g, pb.g), placed = pb.at === 2;
          G.P.forEach(p => { if (p.g === from) p.g = to; });
          if (placed) G.P.forEach(p => { if (p.g === to) p.at = 2; });
          g = to; joined++; more = true; break;
        }
        if (more) break;
      }
    }
    let placed = false;
    const mine = members(G, g);
    if (G.P[mine[0]].at !== 2 && G.P[mine[0]].r === 0) {
      const a = mine[0], hx = (a % G.cols) * w, hy = Math.floor(a / G.cols) * h;
      if (Math.hypot(G.P[a].x - hx, G.P[a].y - hy) <= tol) { moveGroup(G, g, hx - G.P[a].x, hy - G.P[a].y); mine.forEach(i => { G.P[i].at = 2; }); placed = true; }
    }
    if (G.P[mine[0]].at === 2) mine.forEach(i => { G.P[i].at = 2; });
    G.done = G.P.every(p => p.at === 2);
    return { joined, placed, g };
  }
  const progress = G => G.P.filter(p => p.at === 2).length;

  // A kept game, from anything: sound, or null
  function cleanGame(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.P)) return null;
    const cols = Math.floor(+raw.cols), rows = Math.floor(+raw.rows), w = +raw.w, h = +raw.h;
    if (!(cols >= 2 && rows >= 2 && cols * rows <= 400 && raw.P.length === cols * rows && w > 10 && h > 10 && w < 5000 && h < 5000)) return null;
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? K.clamp(v, -20000, 20000) : d);
    const G = { v: 1, id: String(raw.id || '').slice(0, 40) || 'x', pic: typeof raw.pic === 'string' ? raw.pic.slice(0, 40) : 'meadow', seed: String(raw.seed == null ? '1' : raw.seed).slice(0, 40), n: cols * rows, cols, rows, w, h, rot: !!raw.rot, t: Math.max(0, num(raw.t, 0)), made: num(raw.made, 0), done: false, P: [], tray: [] };
    G.P = raw.P.map((p, i) => { p = p || {}; return { x: num(p.x, 0), y: num(p.y, 0), r: [0, 1, 2, 3].includes(p.r) ? p.r : 0, g: Number.isInteger(p.g) && p.g >= 0 && p.g < G.n ? p.g : i, at: [0, 1, 2].includes(p.at) ? p.at : 0 }; });
    if (!G.rot) G.P.forEach(p => { p.r = 0; });
    // groups must hold together: every member where its neighbors say, otherwise they part
    const cw = w / cols, ch = h / rows;
    const groups = {}; G.P.forEach((p, i) => { (groups[p.g] = groups[p.g] || []).push(i); });
    Object.keys(groups).forEach(k => {
      const m = groups[k], a = m[0], pa = G.P[a];
      const ok = m.every(i => { const p = G.P[i]; if (p.r !== pa.r || p.at !== pa.at || pa.at === 0) return false; const d = turn((i % cols - a % cols) * cw, (Math.floor(i / cols) - Math.floor(a / cols)) * ch, pa.r); return Math.abs(p.x - pa.x - d[0]) < 1 && Math.abs(p.y - pa.y - d[1]) < 1; });
      m.forEach(i => { G.P[i].g = ok ? Math.min(...m) : i; });
    });
    // in place means in place
    G.P.forEach((p, i) => { if (p.at === 2 && (p.r || Math.abs(p.x - (i % cols) * cw) > 1 || Math.abs(p.y - Math.floor(i / cols) * ch) > 1)) p.at = 1; });
    const tray = Array.isArray(raw.tray) ? raw.tray.filter((i, k, a) => Number.isInteger(i) && i >= 0 && i < G.n && G.P[i].at === 0 && a.indexOf(i) === k) : [];
    G.P.forEach((p, i) => { if (p.at === 0) { p.g = i; if (tray.indexOf(i) < 0) tray.push(i); } });
    G.tray = tray;
    G.done = G.P.every(p => p.at === 2);
    return G;
  }
  // Across devices: how many done per size, and the best time per size
  function clean(raw) {
    const o = { done: {}, best: {} };
    COUNTS.forEach(n => { const d = Math.floor(+((raw.done || {})[n])); if (d > 0) o.done[n] = d; const b = Math.round(+((raw.best || {})[n])); if (b > 0) o.best[n] = b; });
    return o;
  }
  function merge(a, b) {
    const o = { done: {}, best: {} };
    COUNTS.forEach(n => { const d = Math.max(a.done[n] || 0, b.done[n] || 0); if (d) o.done[n] = d; const x = a.best[n], y = b.best[n]; if (x || y) o.best[n] = x && y ? Math.min(x, y) : x || y; });
    return o;
  }

  const Game = { COUNTS, grid, edgeCurve, cut, flat, outline, inside, deal, members, turn, center, moveGroup, rotate, snap, progress, cleanGame, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  Cade.loadCSS('jigsaw.css');

  // =========================================================================
  // Twelve pictures, painted from a seed: detail everywhere, so that no piece is plain
  // =========================================================================
  const PICS = [['lake', 'Mountain lake'], ['harbor', 'Harbor'], ['city', 'City at night'], ['balloons', 'Balloons'], ['garden', 'Flower field'], ['autumn', 'Autumn wood'],
    ['shapes', 'Shapes'], ['reef', 'Reef'], ['aurora', 'Northern lights'], ['desert', 'Desert'], ['quilt', 'Quilt'], ['island', 'Island']];
  function paint(kind, seed, W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), r = K.rng('jigsaw-pic:' + kind + ':' + seed), S = Math.max(W, H) / 1000;
    const rnd = (a, b) => a + r() * (b - a), hsl = (h, s, l, a) => 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a == null ? 1 : a) + ')';
    const lin = (y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); return gr; };
    const sky = (stops, y1) => { g.fillStyle = lin(0, y1, stops); g.fillRect(0, 0, W, y1 + 2); };
    const disc = (x, y, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
    const ridge = (y, amp, rough, col, base) => {     // a line of hills or mountains by halving
      let pts = [y + rnd(-amp, amp), y + rnd(-amp, amp)];
      for (let a = amp; pts.length < 260; a *= rough) { const n = [pts[0]]; for (let i = 1; i < pts.length; i++) { n.push((pts[i - 1] + pts[i]) / 2 + rnd(-a, a)); n.push(pts[i]); } pts = n; }
      g.fillStyle = col; g.beginPath(); g.moveTo(0, base == null ? H : base); pts.forEach((p, i) => g.lineTo(i / (pts.length - 1) * W, p)); g.lineTo(W, base == null ? H : base); g.fill();
      return x => pts[Math.min(pts.length - 1, Math.max(0, Math.round(x / W * (pts.length - 1))))];
    };
    const cloud = (x, y, s, col) => { for (let i = 0; i < 9; i++) disc(x + rnd(-1.6, 1.6) * s, y + rnd(-0.35, 0.35) * s, s * rnd(0.45, 0.9), col); };
    const clouds = (y0, y1, n, col) => { for (let i = 0; i < n; i++) cloud(rnd(0, W), rnd(y0, y1), rnd(18, 46) * S, col); };
    const stars = (y1, n) => { for (let i = 0; i < n; i++) disc(rnd(0, W), rnd(0, y1) * rnd(0.3, 1), rnd(0.6, 2.1) * S, hsl(rnd(40, 220), 60, 92, rnd(0.4, 1))); };
    const birds = (y0, y1, n, col) => { g.strokeStyle = col; g.lineWidth = 2 * S; for (let i = 0; i < n; i++) { const x = rnd(0, W), y = rnd(y0, y1), s = rnd(5, 11) * S; g.beginPath(); g.moveTo(x - s, y - s * 0.4); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.4); g.stroke(); } };
    const pine = (x, y, s, col) => { g.fillStyle = col; for (let k = 0; k < 4; k++) { const w = s * (0.55 - k * 0.1), yy = y - k * s * 0.32; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x + w, yy); g.lineTo(x, yy - s * 0.55); g.fill(); } g.fillRect(x - s * 0.05, y, s * 0.1, s * 0.15); };
    const tree = (x, y, s, h) => { g.fillStyle = hsl(25, 35, 22); g.fillRect(x - s * 0.06, y - s * 0.6, s * 0.12, s * 0.6); for (let i = 0; i < 14; i++) disc(x + rnd(-0.45, 0.45) * s, y - s * 0.75 + rnd(-0.4, 0.3) * s, s * rnd(0.16, 0.3), hsl(h + rnd(-14, 14), rnd(55, 85), rnd(35, 60))); };
    const water = (y0, y1, base, light) => {          // ripples over a body of water
      for (let y = y0; y < y1; y += rnd(2, 5) * S) { g.strokeStyle = rnd(0, 1) < 0.5 ? light : base; g.globalAlpha = rnd(0.15, 0.5); g.lineWidth = rnd(1, 2.4) * S; const x = rnd(-50, W); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(30, 160) * S * (1 + (y - y0) / (y1 - y0)), y); g.stroke(); }
      g.globalAlpha = 1;
    };
    const grain = () => { for (let i = 0; i < W * H / 240; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 2.5) * S, rnd(1, 2.5) * S); } };
    const hz = H * rnd(0.42, 0.52);
    const P = {
      lake() {
        sky([hsl(220, 60, 38), hsl(rnd(280, 320), 45, 60), hsl(rnd(20, 35), 90, 70)], hz);
        disc(W * rnd(0.2, 0.8), hz * 0.78, 46 * S, hsl(40, 100, 85, 0.95)); clouds(hz * 0.1, hz * 0.6, 9, hsl(330, 60, 82, 0.35)); birds(hz * 0.2, hz * 0.5, 7, 'rgba(40,20,60,.6)');
        ridge(hz - 150 * S, 120 * S, 0.55, hsl(250, 25, 42), hz); const snowy = ridge(hz - 90 * S, 70 * S, 0.55, hsl(230, 22, 30), hz); void snowy;
        g.save(); g.translate(0, hz * 2); g.scale(1, -1); g.globalAlpha = 0.45; g.drawImage(c, 0, 0, W, hz, 0, 0, W, hz); g.restore();
        g.fillStyle = lin(hz, H, [hsl(230, 40, 30, 0.4), hsl(200, 50, 18, 0.9)]); g.fillRect(0, hz, W, H - hz); water(hz, H, hsl(210, 50, 25), hsl(30, 90, 75)); water(hz, H, hsl(260, 40, 35), hsl(320, 60, 75));
        for (let i = 0; i < 90; i++) disc(rnd(0, W), H - rnd(0, 0.32) * (H - hz), rnd(4, 14) * S, hsl(rnd(20, 40), 15, rnd(30, 55)));
        for (let i = 0; i < 60; i++) { const x = rnd(0, W), y = H - rnd(0, 0.28) * (H - hz); pine(x, y, rnd(40, 110) * S * (y - hz) / (H - hz) + 20 * S, hsl(150, 35, rnd(9, 20))); }
      },
      harbor() {
        sky([hsl(205, 75, 62), hsl(195, 70, 82)], hz); clouds(hz * 0.05, hz * 0.7, 14, 'rgba(255,255,255,.75)'); birds(hz * 0.1, hz * 0.6, 9, 'rgba(30,40,60,.6)');
        ridge(hz - 30 * S, 30 * S, 0.5, hsl(140, 25, 45), hz);
        g.fillStyle = lin(hz, H, [hsl(200, 70, 45), hsl(215, 70, 24)]); g.fillRect(0, hz, W, H - hz); water(hz, H, hsl(210, 70, 22), hsl(190, 80, 85));
        const lx = W * rnd(0.72, 0.86); g.fillStyle = '#f2f2f2'; g.fillRect(lx - 12 * S, hz - 130 * S, 24 * S, 140 * S); g.fillStyle = hsl(0, 70, 48); for (let k = 0; k < 3; k++) g.fillRect(lx - 12 * S, hz - 120 * S + k * 42 * S, 24 * S, 16 * S); disc(lx, hz - 138 * S, 13 * S, hsl(50, 100, 70));
        for (let i = 0; i < 9; i++) { const x = rnd(0, W), y = hz + rnd(0.1, 0.9) * (H - hz), s = rnd(30, 70) * S * (0.5 + (y - hz) / (H - hz)), hue = K.hues ? rnd(0, 360) : 0;
          g.fillStyle = hsl(hue, 60, 45); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.lineTo(x + s * 0.7, y + s * 0.3); g.lineTo(x - s * 0.7, y + s * 0.3); g.fill();
          g.fillStyle = '#fbfaf5'; g.beginPath(); g.moveTo(x, y - s * 1.6); g.lineTo(x, y - s * 0.1); g.lineTo(x + s * 0.8, y - s * 0.1); g.fill(); g.fillStyle = hsl(hue + 40, 70, 60); g.beginPath(); g.moveTo(x - s * 0.08, y - s * 1.3); g.lineTo(x - s * 0.08, y - s * 0.1); g.lineTo(x - s * 0.7, y - s * 0.1); g.fill(); }
      },
      city() {
        sky([hsl(235, 55, 9), hsl(255, 45, 22), hsl(285, 40, 30)], H * 0.75); stars(H * 0.6, 260); disc(W * rnd(0.15, 0.85), H * 0.16, 34 * S, hsl(50, 60, 90));
        const base = H * 0.76;
        for (let layer = 0; layer < 3; layer++) for (let x = rnd(-20, 0); x < W; ) {
          const bw = rnd(30, 90) * S, bh = rnd(80, 380) * S * (1 - layer * 0.25), l = 10 + layer * 6;
          g.fillStyle = hsl(240, 25, l); g.fillRect(x, base - bh, bw, bh + 2);
          for (let wy = base - bh + 8 * S; wy < base - 6 * S; wy += 11 * S) for (let wx = x + 5 * S; wx < x + bw - 6 * S; wx += 9 * S) if (r() < 0.55) { g.fillStyle = hsl(rnd(35, 55), 100, rnd(60, 80), rnd(0.5, 1)); g.fillRect(wx, wy, 4.5 * S, 6 * S); }
          x += bw + rnd(2, 14) * S;
        }
        g.fillStyle = hsl(240, 45, 8); g.fillRect(0, base, W, H - base);
        g.save(); g.translate(0, base * 2); g.scale(1, -1); g.globalAlpha = 0.35; g.drawImage(c, 0, base - (H - base), W, H - base, 0, base - (H - base), W, H - base); g.restore();
        water(base, H, hsl(240, 40, 12), hsl(45, 100, 70));
      },
      balloons() {
        sky([hsl(200, 70, 68), hsl(40, 80, 88)], H); clouds(0, H * 0.6, 12, 'rgba(255,255,255,.7)');
        ridge(H * 0.68, 50 * S, 0.5, hsl(120, 30, 55)); ridge(H * 0.78, 40 * S, 0.5, hsl(100, 40, 42)); ridge(H * 0.9, 30 * S, 0.5, hsl(90, 45, 33));
        for (let i = 0; i < 70; i++) { const y = H * rnd(0.72, 1), k = (y - H * 0.7) / (H * 0.3), x = rnd(0, W); if (r() < 0.6) tree(x, y, (18 + 50 * k) * S, rnd(85, 130)); else { const s = (10 + 26 * k) * S; g.fillStyle = hsl(rnd(20, 50), 40, rnd(75, 90)); g.fillRect(x, y - s, s * 1.4, s); g.fillStyle = hsl(rnd(0, 20), 55, 45); g.beginPath(); g.moveTo(x - s * 0.15, y - s); g.lineTo(x + s * 0.7, y - s * 1.6); g.lineTo(x + s * 1.55, y - s); g.fill(); } }
        for (let i = 0; i < 26; i++) { g.strokeStyle = hsl(100, 40, 25, 0.5); g.lineWidth = 3 * S; const y = H * rnd(0.75, 1); g.beginPath(); g.moveTo(rnd(-50, W), y); g.quadraticCurveTo(rnd(0, W), y + rnd(-30, 30) * S, rnd(0, W + 50), y + rnd(-20, 20) * S); g.stroke(); }
        for (let i = 0; i < 16; i++) {
          const s = rnd(18, 70) * S, x = rnd(0, W), y = rnd(0.06, 0.7) * H, hue = rnd(0, 360);
          for (let k = 0; k < 6; k++) { g.fillStyle = hsl(hue + (k % 2) * rnd(30, 180), 75, k % 2 ? 62 : 52); g.beginPath(); g.ellipse(x, y, s * (1 - k / 6), s * 1.15, 0, 0, 7); g.fill(); }
          g.strokeStyle = 'rgba(60,40,30,.8)'; g.lineWidth = 1.2 * S; g.beginPath(); g.moveTo(x - s * 0.5, y + s); g.lineTo(x - s * 0.2, y + s * 1.6); g.moveTo(x + s * 0.5, y + s); g.lineTo(x + s * 0.2, y + s * 1.6); g.stroke();
          g.fillStyle = hsl(28, 50, 35); g.fillRect(x - s * 0.22, y + s * 1.55, s * 0.44, s * 0.3);
        }
      },
      garden() {
        sky([hsl(205, 70, 70), hsl(200, 60, 90)], H * 0.3); clouds(0, H * 0.25, 8, 'rgba(255,255,255,.8)'); ridge(H * 0.28, 25 * S, 0.5, hsl(130, 25, 50));
        g.fillStyle = lin(H * 0.28, H, [hsl(110, 45, 45), hsl(100, 50, 28)]); g.fillRect(0, H * 0.28, W, H);
        for (let i = 0; i < 2600; i++) { const y = H * 0.29 + Math.pow(r(), 0.8) * H * 0.72, k = (y - H * 0.28) / (H * 0.72), s = (2 + k * 13) * S, x = rnd(0, W);
          g.strokeStyle = hsl(110, 50, 25 + r() * 15); g.lineWidth = Math.max(1, s * 0.2); g.beginPath(); g.moveTo(x, y + s * 2); g.lineTo(x + rnd(-2, 2) * S, y); g.stroke();
          const hue = [0, 330, 50, 280, 20, 200][r() * 6 | 0]; for (let p = 0; p < 5; p++) { const a = p / 5 * 6.28; disc(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.42, hsl(hue, 80, rnd(55, 72))); } disc(x, y, s * 0.3, hsl(48, 95, 55)); }
      },
      autumn() {
        sky([hsl(40, 70, 80), hsl(25, 70, 70)], H); for (let i = 0; i < 9; i++) { g.fillStyle = hsl(30, 30, rnd(20, 35), 0.9); const x = rnd(0, W); g.fillRect(x, 0, rnd(8, 26) * S, H); }
        for (let i = 0; i < 46; i++) tree(rnd(-30, W + 30), rnd(0.4, 1.0) * H, rnd(90, 240) * S, [10, 25, 40, 50][r() * 4 | 0]);
        g.fillStyle = lin(H * 0.85, H, [hsl(25, 60, 40, 0.6), hsl(20, 70, 30)]); g.fillRect(0, H * 0.85, W, H * 0.15);
        for (let i = 0; i < 900; i++) { g.fillStyle = hsl(rnd(5, 50), 85, rnd(40, 62)); g.save(); g.translate(rnd(0, W), rnd(0, H)); g.rotate(rnd(0, 6)); g.beginPath(); g.ellipse(0, 0, 5 * S, 2.4 * S, 0, 0, 7); g.fill(); g.restore(); }
      },
      shapes() {
        const h0 = rnd(0, 360); g.fillStyle = hsl(h0, 40, 92); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 140; i++) { const s = rnd(20, 160) * S, x = rnd(-50, W + 50), y = rnd(-50, H + 50), col = hsl(h0 + [0, 40, 180, 210, 300][r() * 5 | 0], rnd(50, 80), rnd(40, 70), rnd(0.55, 0.9)); g.fillStyle = col; g.strokeStyle = col;
          const k = r() * 4 | 0; if (k === 0) disc(x, y, s / 2, col); else if (k === 1) { g.save(); g.translate(x, y); g.rotate(rnd(0, 6)); g.fillRect(-s / 2, -s / 2, s, s * rnd(0.3, 1)); g.restore(); } else if (k === 2) { g.beginPath(); g.moveTo(x, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.lineTo(x - s / 2, y + s / 2); g.fill(); } else { g.lineWidth = rnd(4, 12) * S; g.beginPath(); g.arc(x, y, s / 2, 0, rnd(2, 6)); g.stroke(); } }
        for (let i = 0; i < 300; i++) disc(rnd(0, W), rnd(0, H), rnd(1.5, 5) * S, 'rgba(30,30,40,.35)');
      },
      reef() {
        g.fillStyle = lin(0, H, [hsl(190, 80, 55), hsl(205, 80, 30), hsl(220, 70, 16)]); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,.07)'; const x = rnd(0, W); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 60 * S, 0); g.lineTo(x + rnd(-200, 200) * S, H); g.lineTo(x + rnd(-260, 140) * S, H); g.fill(); }
        for (let i = 0; i < 180; i++) disc(rnd(0, W), rnd(0, H), rnd(1, 5) * S, 'rgba(255,255,255,.25)');
        ridge(H * 0.8, 30 * S, 0.5, hsl(40, 40, 60));
        for (let i = 0; i < 260; i++) disc(rnd(0, W), rnd(H * 0.78, H), rnd(1.5, 6) * S, hsl(rnd(20, 50), rnd(20, 50), rnd(45, 85)));
        for (let i = 0; i < 40; i++) { const x = rnd(0, W), y = H * rnd(0.75, 1), hue = [0, 20, 320, 280, 40][r() * 5 | 0]; g.strokeStyle = hsl(hue, 70, 58); g.lineCap = 'round';
          const br = (x, y, a, l, d) => { if (d > 4) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = (6 - d) * 2 * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a - rnd(0.2, 0.6), l * 0.75, d + 1); br(x2, y2, a + rnd(0.2, 0.6), l * 0.75, d + 1); };
          br(x, y, -Math.PI / 2 + rnd(-0.3, 0.3), rnd(20, 50) * S, 0); }
        for (let i = 0; i < 46; i++) { const x = rnd(0, W), y = rnd(0.05, 0.75) * H, s = rnd(10, 30) * S, d = r() < 0.5 ? 1 : -1, hue = [30, 50, 190, 0, 280][r() * 5 | 0];
          g.fillStyle = hsl(hue, 90, 58); g.beginPath(); g.ellipse(x, y, s, s * 0.5, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - d * s * 0.8, y); g.lineTo(x - d * s * 1.5, y - s * 0.5); g.lineTo(x - d * s * 1.5, y + s * 0.5); g.fill();
          g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x - s * 0.15, y - s * 0.45, s * 0.18, s * 0.9); disc(x + d * s * 0.55, y - s * 0.1, s * 0.1, '#111'); }
      },
      aurora() {
        sky([hsl(230, 60, 7), hsl(215, 50, 16)], H); stars(H * 0.7, 380);
        for (let b = 0; b < 4; b++) { const hue = rnd(110, 170) + b * 25, y0 = H * rnd(0.12, 0.35); for (let x = 0; x < W; x += 3 * S) { const y = y0 + Math.sin(x / (W * 0.13) + b) * 40 * S + Math.sin(x / (W * 0.04)) * 10 * S; g.fillStyle = lin(y - 140 * S, y + 30 * S, [hsl(hue + 60, 80, 60, 0), hsl(hue, 90, 60, 0.18), hsl(hue, 90, 70, 0)]); g.fillRect(x, y - 140 * S, 3.5 * S, 170 * S); } }
        ridge(H * 0.66, 60 * S, 0.55, hsl(220, 25, 70)); ridge(H * 0.74, 40 * S, 0.5, hsl(215, 30, 82)); ridge(H * 0.86, 30 * S, 0.5, hsl(210, 35, 90));
        for (let i = 0; i < 50; i++) { const y = H * rnd(0.7, 1); pine(rnd(0, W), y, rnd(30, 80) * S * (y / H), hsl(200, 30, rnd(10, 22))); }
        for (let i = 0; i < 400; i++) disc(rnd(0, W), rnd(H * 0.7, H), rnd(0.8, 2) * S, 'rgba(255,255,255,.5)');
      },
      desert() {
        const hs = rnd(0, 30); for (let k = 0; k < 9; k++) { g.fillStyle = hsl(hs + k * 6, 85, 70 - k * 3); g.fillRect(0, k * hz / 9, W, hz / 9 + 2); }
        disc(W * rnd(0.3, 0.7), hz * 0.62, 90 * S, hsl(45, 100, 80)); for (let k = 0; k < 5; k++) { g.fillStyle = hsl(hs + 20, 80, 72 - k * 2); g.fillRect(0, hz * 0.62 + k * 14 * S, W, 5 * S); }
        // long thin clouds and birds all over the sky, so that no piece of it is plain
        for (let i = 0; i < 40; i++) { const y = rnd(0.04, 0.9) * hz, x = rnd(-100, W), l = rnd(60, 260) * S; g.fillStyle = hsl(hs + rnd(-10, 30), 90, rnd(78, 92), rnd(0.35, 0.7)); g.beginPath(); g.ellipse(x, y, l, rnd(2, 6) * S, 0, 0, 7); g.fill(); }
        for (let i = 0; i < 200; i++) disc(rnd(0, W), rnd(0, hz), rnd(0.8, 1.8) * S, 'rgba(255,240,200,.45)');
        birds(hz * 0.05, hz * 0.75, 16, 'rgba(80,30,20,.6)');
        for (let k = 0; k < 4; k++) ridge(hz + k * 55 * S, (40 + k * 10) * S, 0.5, hsl(28 + k * 3, 60, 58 - k * 7));
        for (let i = 0; i < 1400; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(120,60,20,.34)' : 'rgba(255,230,180,.3)'; g.lineWidth = 1.6 * S; const x = rnd(0, W), y = rnd(hz, H); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10 * S, y - 4 * S, x + 22 * S, y); g.stroke(); }
        for (let i = 0; i < 300; i++) disc(rnd(0, W), rnd(hz, H), rnd(1, 4) * S, hsl(rnd(15, 35), 35, rnd(30, 65)));
        for (let i = 0; i < 14; i++) { const x = rnd(0, W), y = rnd(hz + 60 * S, H), s = rnd(40, 110) * S * (y / H); g.fillStyle = hsl(110, 35, 30); K.rr(g, x - s * 0.12, y - s, s * 0.24, s, s * 0.12); g.fill(); K.rr(g, x - s * 0.45, y - s * 0.75, s * 0.18, s * 0.42, s * 0.09); g.fill(); g.fillRect(x - s * 0.45, y - s * 0.4, s * 0.4, s * 0.12); K.rr(g, x + s * 0.27, y - s * 0.85, s * 0.18, s * 0.38, s * 0.09); g.fill(); g.fillRect(x, y - s * 0.55, s * 0.42, s * 0.12); }
      },
      quilt() {
        const n = Math.round(rnd(9, 13)), cw = W / n, chh = H / Math.round(n * H / W), rowsQ = Math.round(n * H / W), h0 = rnd(0, 360);
        for (let y = 0; y < rowsQ; y++) for (let x = 0; x < n; x++) { const X = x * cw, Y = y * chh, a = hsl(h0 + [0, 30, 160, 200, 330][r() * 5 | 0], rnd(45, 75), rnd(45, 70)), b = hsl(h0 + rnd(0, 360), rnd(30, 60), rnd(80, 92)), k = r() * 5 | 0;
          g.fillStyle = b; g.fillRect(X, Y, cw, chh); g.fillStyle = a;
          if (k === 0) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + cw, Y); g.lineTo(X, Y + chh); g.fill(); } else if (k === 1) for (let i = 0; i < 4; i++) g.fillRect(X + (i % 2) * cw / 2, Y + (i >> 1) * chh / 2, cw / 2, chh / 2 * ((i + (i >> 1)) % 2)); else if (k === 2) disc(X + cw / 2, Y + chh / 2, Math.min(cw, chh) * 0.36, a); else if (k === 3) for (let i = 0; i < 4; i++) g.fillRect(X, Y + i * chh / 4, cw, chh / 8); else { g.beginPath(); g.moveTo(X + cw / 2, Y); g.lineTo(X + cw, Y + chh / 2); g.lineTo(X + cw / 2, Y + chh); g.lineTo(X, Y + chh / 2); g.fill(); }
          g.setLineDash([4 * S, 3 * S]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5 * S; g.strokeRect(X + 4 * S, Y + 4 * S, cw - 8 * S, chh - 8 * S); g.setLineDash([]);
          for (let i = 0; i < 8; i++) disc(X + rnd(0, cw), Y + rnd(0, chh), rnd(1.5, 3.5) * S, 'rgba(255,255,255,.5)'); }
      },
      island() {
        sky([hsl(200, 85, 55), hsl(185, 70, 80)], hz); clouds(0, hz * 0.7, 12, 'rgba(255,255,255,.85)'); birds(hz * 0.1, hz * 0.6, 6, 'rgba(30,40,60,.5)');
        g.fillStyle = lin(hz, H, [hsl(190, 80, 45), hsl(175, 70, 55), hsl(48, 60, 80)]); g.fillRect(0, hz, W, H - hz); water(hz, H * 0.85, hsl(195, 80, 35), hsl(180, 80, 90)); water(hz, H * 0.85, hsl(200, 70, 40), hsl(170, 70, 75));
        for (let i = 0; i < 40; i++) disc(rnd(0, W), rnd(hz + 40 * S, H * 0.84), rnd(2, 5) * S, 'rgba(255,255,255,.35)');
        const ix = W * rnd(0.3, 0.7); g.fillStyle = hsl(45, 60, 78); g.beginPath(); g.ellipse(ix, hz + 18 * S, 260 * S, 34 * S, 0, 0, 7); g.fill(); g.fillStyle = hsl(120, 40, 35); g.beginPath(); g.ellipse(ix, hz + 6 * S, 170 * S, 40 * S, 0, Math.PI, 0); g.fill();
        const palm = (x, y, s) => { g.strokeStyle = hsl(30, 40, 30); g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - s * 0.5, x + s * 0.1, y - s); g.stroke(); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5; g.strokeStyle = hsl(110, 55, 30 + k * 3); g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x + s * 0.1, y - s); g.quadraticCurveTo(x + s * 0.1 + Math.cos(a) * s * 0.4, y - s - s * 0.25, x + s * 0.1 + Math.cos(a) * s * 0.6, y - s + Math.sin(a + 1.6) * s * 0.2 + s * 0.15); g.stroke(); } };
        for (let i = 0; i < 6; i++) palm(ix + rnd(-150, 150) * S, hz + 14 * S, rnd(80, 150) * S);
        g.fillStyle = hsl(45, 55, 80); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.86); for (let x = 0; x <= W; x += 20 * S) g.lineTo(x, H * 0.86 + Math.sin(x / 60) * 8 * S); g.lineTo(W, H); g.fill();
        for (let i = 0; i < 400; i++) disc(rnd(0, W), rnd(H * 0.86, H), rnd(1, 3) * S, hsl(rnd(20, 45), 40, rnd(55, 85)));
        for (let i = 0; i < 6; i++) { const x = rnd(0, W), y = rnd(H * 0.88, H * 0.98); g.fillStyle = hsl([0, 20, 320][i % 3], 70, 65); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28, rr = (k % 2 ? 4 : 10) * S; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
        for (let i = 0; i < 260; i++) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.4 * S; const x = rnd(0, W), y = rnd(H * 0.8, H * 0.86); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(8, 30) * S, y); g.stroke(); }
      }
    };
    (P[kind] || P.lake)(); grain();
    return c;
  }

  // =========================================================================
  // The widget
  // =========================================================================
  const ID = 'jigsaw', IDX = 'cade-jigsaw-games', PIC = id => 'cade-jigsaw-pic-' + id, MOST = 12;
  function open() {
    const F = K.panel({
      id: ID, title: '🧩 Jigsaw', game: true, sound: true, size: [520, 760],
      html: `
        <div class="ck-stage jg-table ck-hold"><canvas role="img" aria-label="Puzzle table"></canvas>
          <div class="jg-side"><button class="ck-b sq soft" data-act="fit" aria-label="Fit the puzzle in view">${K.icon('expand')}</button><button class="ck-b sq soft ck-hold jg-peek" aria-label="Hold to see the picture">${K.icon('eye')}</button></div>
          <div class="jg-count" aria-hidden="true"></div></div>
        <div class="jg-tray" role="list" aria-label="Pieces to place"></div>`,
      head: [{ id: 'games', icon: 'layers', title: 'Puzzles', run: () => gallery() }],
      more: () => [{ label: 'New puzzle', icon: 'plus', run: () => newSheet() },
        { label: 'Undo', icon: 'undo', off: !undo.length, run: () => back1() },
        { label: 'Only edge pieces in the tray', on: !!P.edges, run: () => { P.set('edges', P.edges ? 0 : 1); fillTray(); } },
        { label: 'Faint picture on the board', on: !!P.ghost, run: () => { P.set('ghost', P.ghost ? 0 : 1); paintBoard(); draw(); } }],
      help: `<p>Drag a piece out of the tray onto the table.</p>
        <p>Pieces that belong together snap together; a piece near its place on the board snaps into it.</p>
        <p>Pinch or use two fingers to zoom and move the table; one finger on an empty spot moves it too.</p>
        <p>Hold ${K.icon('eye')} to see the picture; ${K.icon('expand')} brings the whole puzzle into view.</p>
        <p>With turned pieces, tap a piece to turn it.</p>
        <p>${K.icon('layers')} holds your puzzles under way. Mouse wheel zooms, <kbd>F</kbd> fits, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes.</p>`,
      keys, layout, save: () => store(), pause: () => { clock.on = false; }, resume: () => { clock.on = !!G && !G.done; },
      back: () => { if (lifted) { drop(true); return true; } return false; }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { cur: '', n: 24, rot: 0, ghost: 0, edges: 0 });
    const table = F.q('.jg-table'), C = F.canvas(F.q('.jg-table canvas')), trayEl = F.q('.jg-tray'), countEl = F.q('.jg-count'), L = F.loop(frame, false);
    let G = null, CUT = null, picture = null, caches = [], boardLayer = null, games = [], cam = { x: 0, y: 0, z: 1 }, undo = [];
    let lifted = null, fingers = new Map(), pinch = null, dirty = true, building = 0, glow = [], peeking = false, finishing = 0;
    const clock = { on: false, last: 0 };

    // ---- the kept games: a list in IndexedDB, the picture of a photo puzzle beside it
    const idb = Cade.idbStore;
    function store() {
      if (!G) return;
      const row = Object.assign({}, G, { P: G.P.map(p => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, r: p.r, g: p.g, at: p.at })) });
      const put = () => { const i = games.findIndex(x => x.id === row.id); if (i >= 0) games[i] = row; else games.unshift(row); };
      put();
      // another tab may have kept puzzles since: what is kept counts for all but this one; one write after the other
      writing = writing.then(() => idb.get(IDX).catch(() => null)).then(list => {
        if (Array.isArray(list)) { games = list.filter(g => !dropped.has(g && g.id) && cleanGame(g)); put(); }
        return idb.set(IDX, games);
      }).then(kept, () => kept(false));
      P.set('cur', G.id);
    }
    let writing = Promise.resolve(); const dropped = new Set();
    // idbStore.set → false: it went to a store that may not last (private mode, a full disk); said once
    let unkept = false; const kept = ok => { if (ok === false && !unkept) { unkept = true; F.snack('Puzzles can’t be kept on this device'); } };
    let saveT = 0; const saveSoon = () => { F.stop(saveT); saveT = F.later(store, 600); };

    // ---- a puzzle on the table: the picture, the cut, a small canvas per piece
    async function load(raw, photo) {
      const g = cleanGame(raw); if (!g) return false;
      let pic = null;
      if (g.pic === 'photo') { const url = photo || await idb.get(PIC(g.id)).catch(() => null); if (!url) return false; pic = await image(url).catch(() => null); if (!pic) return false; }
      else pic = paint(g.pic, g.seed, Math.round(g.w), Math.round(g.h));
      if (pic.width !== Math.round(g.w) || pic.height !== Math.round(g.h)) { const c = document.createElement('canvas'); c.width = Math.round(g.w); c.height = Math.round(g.h); c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height); pic = c; }
      G = g; picture = pic; CUT = cut(G.cols, G.rows, G.w / G.cols, G.h / G.rows, G.seed); caches = []; undo = []; glow = []; finishing = 0;
      F.unsheet(); buildCaches(); fit(true); paintBoard(); fillTray(); hud(); dirty = true; L.start();
      clock.on = !G.done; clock.last = performance.now();
      P.set('cur', G.id);
      F.say(G.n + ' pieces, ' + progress(G) + ' in place.');
      return true;
    }
    const image = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
    // each piece on its own canvas, with a light edge; made a few per frame so that nothing stalls
    function buildCaches() {
      const my = ++building, order = G.P.map((p, i) => i).sort((a, b) => (G.P[a].at === 0) - (G.P[b].at === 0));
      let k = 0, boardDone = false;
      const some = () => { if (my !== building) return; const t0 = performance.now(); while (k < order.length && performance.now() - t0 < 10) { caches[order[k]] = pieceCanvas(order[k]); k++; } dirty = true; L.start(); if (k < order.length) requestAnimationFrame(some); else { trayEl.dataset.list = ''; fillTray(); }
        if (k === order.length || G.P[order[k]].at === 0 && !boardDone) { boardDone = true; paintBoard(); } };
      some();
    }
    function piecePath(g, pc, ox, oy) {
      g.beginPath();
      pc.sides.forEach((s, k) => { if (!k) g.moveTo(s[0][0] - ox, s[0][1] - oy); if (s.length === 2) g.lineTo(s[1][0] - ox, s[1][1] - oy); else for (let j = 0; j < 3; j++) g.bezierCurveTo(s[j * 3 + 1][0] - ox, s[j * 3 + 1][1] - oy, s[j * 3 + 2][0] - ox, s[j * 3 + 2][1] - oy, s[j * 3 + 3][0] - ox, s[j * 3 + 3][1] - oy); });
      g.closePath();
    }
    function pieceCanvas(i) {
      const pc = CUT.pieces[i], pad = CUT.pad, w = CUT.cw + pad * 2, h = CUT.ch + pad * 2, c = document.createElement('canvas');
      c.width = Math.ceil(w); c.height = Math.ceil(h);
      const g = c.getContext('2d'), ox = pc.x0 - pad, oy = pc.y0 - pad, lw = Math.max(1.2, Math.min(CUT.cw, CUT.ch) * 0.025);
      piecePath(g, pc, ox, oy); g.save(); g.clip(); g.drawImage(picture, -ox, -oy);
      // light from the top left: a bright rim, a dark rim offset the other way
      g.translate(lw * 0.6, lw * 0.6); piecePath(g, pc, ox, oy); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = lw; g.stroke();
      g.translate(-lw * 1.2, -lw * 1.2); piecePath(g, pc, ox, oy); g.strokeStyle = 'rgba(0,0,0,.4)'; g.stroke();
      g.restore(); piecePath(g, pc, ox, oy); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 0.8; g.stroke();
      c.poly = outline(pc, 6).map(p => [p[0] - pc.x0, p[1] - pc.y0]);
      return c;
    }
    // the board: its frame, a faint picture if wanted, and every piece already in place (drawn once)
    function paintBoard() {
      if (!G) return;
      const pad = CUT.pad, c = boardLayer || document.createElement('canvas'); boardLayer = c;
      c.width = Math.ceil(G.w + pad * 2); c.height = Math.ceil(G.h + pad * 2);
      const g = c.getContext('2d'), col = K.colors();
      g.fillStyle = col.dark ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,.07)'; g.fillRect(pad, pad, G.w, G.h);
      g.strokeStyle = K.alpha(col.text, 0.25); g.lineWidth = Math.max(2, G.w / 400); g.strokeRect(pad - 1, pad - 1, G.w + 2, G.h + 2);
      if (P.ghost) { g.globalAlpha = 0.2; g.drawImage(picture, pad, pad); g.globalAlpha = 1; }
      if (G.done && finishing === 0) { g.drawImage(picture, pad, pad); return; }
      G.P.forEach((p, i) => { if (p.at === 2 && caches[i]) g.drawImage(caches[i], CUT.pieces[i].x0, CUT.pieces[i].y0); });
    }

    // ---- the tray: small pictures of the pieces still to place, scrolled sideways by the finger
    function fillTray() {
      if (!G) return;
      const list = G.tray.filter(i => G.P[i].at === 0 && (!P.edges || CUT.pieces[i].edge));
      const want = list.join(',');
      if (trayEl.dataset.list === want && trayEl.children.length === list.length) return;
      trayEl.dataset.list = want; trayEl.textContent = '';
      const S = 66, k = C.k || 1;
      list.forEach(i => {
        const b = K.el('canvas', { class: 'jg-tp', role: 'listitem', 'data-i': i, 'aria-label': 'Piece ' + (i + 1) });
        b.width = S * k; b.height = S * k; b.style.width = b.style.height = S + 'px';
        const c = caches[i]; if (c) { const g = b.getContext('2d'), sc = S * k / Math.max(c.width, c.height); g.translate(S * k / 2, S * k / 2); g.rotate(G.P[i].r * Math.PI / 2); g.drawImage(c, -c.width * sc / 2, -c.height * sc / 2, c.width * sc, c.height * sc); }
        trayEl.append(b);
      });
      if (!list.length) trayEl.append(K.el('div', { class: 'jg-empty' }, G.P.some(p => p.at === 0) ? 'Only the edge pieces are shown' : G.done ? 'Done' : 'All pieces are out'));
      hud();
    }
    // a piece is taken out of the tray when the finger moves up, or left from the column tray (along the tray scrolls it)
    let tdown = null;
    F.on(trayEl, 'pointerdown', e => { const t = e.target.closest('.jg-tp'); if (!t || lifted || !G || G.done) return; tdown = { i: +t.dataset.i, x: e.clientX, y: e.clientY, id: e.pointerId, el: t, mouse: e.pointerType === 'mouse' }; if (tdown.mouse) e.preventDefault(); });
    F.on(window, 'pointermove', e => {
      if (tdown && e.pointerId === tdown.id && !lifted) {
        const dx = e.clientX - tdown.x, dy = e.clientY - tdown.y;
        if ((tdown.mouse && Math.hypot(dx, dy) > 6) || (aside() ? dx < -10 && -dx > Math.abs(dy) * 1.1 : dy < -10 && -dy > Math.abs(dx) * 1.1)) liftFromTray(tdown, e);
      }
      if (lifted && lifted.src === 'tray' && e.pointerId === lifted.id) { const p = local(e); moveLifted(p[0], p[1]); }
    });
    F.on(window, 'pointerup pointercancel', e => {
      if (tdown && e.pointerId === tdown.id && !lifted) { tdown = null; return; }
      if (lifted && lifted.src === 'tray' && e.pointerId === lifted.id) { const p = local(e); moveLifted(p[0], p[1]); drop(e.type === 'pointercancel'); }
      tdown = null;
    });
    const local = e => { const r = table.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const LIFT = () => (F.touch ? 46 : 0);
    function liftFromTray(t, e) {
      const i = t.i; tdown = null; t.el.classList.add('out');
      const p = local(e), [tx, ty] = toTable(p[0], p[1] - LIFT());
      G.P[i].x = tx - CUT.cw / 2; G.P[i].y = ty - CUT.ch / 2;
      lifted = { g: i, src: 'tray', id: e.pointerId, from: null, gx: CUT.cw / 2, gy: CUT.ch / 2, lift: LIFT(), moved: true, ox: 0, oy: 0, members: [i] };
      F.play('pick', { loud: 0.5 }); F.buzz(6); F.coach.done(); dirty = true; L.start();
    }
    function moveLifted(sx, sy) {
      if (!lifted) return;
      const [tx, ty] = toTable(sx, sy - lifted.lift), a = lifted.members[0], ax = G.P[a].x, ay = G.P[a].y;
      moveGroup(G, lifted.g, tx - lifted.gx - ax, ty - lifted.gy - ay);
      lifted.sx = sx; lifted.sy = sy; dirty = true; L.start();
      // the tray lights up when a lone piece is over it, ready to go back
      trayEl.classList.toggle('jg-back', lifted.members.length === 1 && overTray(sx, sy - lifted.lift));
    }
    // over the tray: where the piece is seen, not the finger under it. Sideways on a phone the tray is a column beside the table
    const aside = () => F.root.classList.contains('ck-wide');
    const overTray = (sx, sy) => { const r = trayEl.getBoundingClientRect(), t = table.getBoundingClientRect(); return aside() ? sx + t.left > r.left - 4 : sy + t.top > r.top - 4; };
    function drop(cancel) {
      const l = lifted; lifted = null; trayEl.classList.remove('jg-back'); if (!l) return;
      const one = l.members.length === 1, i = l.members[0];
      if (one && (cancel && l.src === 'tray' || l.sy != null && overTray(l.sx, l.sy - l.lift))) {
        // back into the tray, where it was let go
        G.P[i].at = 0; G.P[i].g = i; G.tray = G.tray.filter(x => x !== i);
        const items = [...trayEl.querySelectorAll('.jg-tp:not(.out)')], tr = table.getBoundingClientRect(), x = (l.sx || 0) + tr.left, y = (l.sy || 0) - l.lift + tr.top;
        const before = items.find(b => { const q = b.getBoundingClientRect(); return aside() ? q.top > y || q.bottom > y && q.left + 29 > x : q.left + 29 > x; });
        G.tray.splice(before ? G.tray.indexOf(+before.dataset.i) : G.tray.length, 0, i);
        if (l.src !== 'tray') push({ k: 'out', i, x: l.from[0][1], y: l.from[0][2] });
        trayEl.dataset.list = ''; fillTray(); F.play('put', { loud: 0.3, up: -3 }); dirty = true; L.start(); saveSoon(); return;
      }
      if (l.src === 'tray') { G.P[i].at = 1; G.tray = G.tray.filter(x => x !== i); trayEl.dataset.list = ''; fillTray(); push({ k: 'in', i }); }
      else if (l.from) push({ k: 'move', list: l.from });
      const res = snap(G, l.g);
      if (res.joined || res.placed) {
        glow = members(G, res.g).map(j => [j, 1]);
        F.play(res.placed ? 'coin' : 'put', { loud: res.placed ? 0.5 : 0.8, up: res.placed ? 0 : 3 }); F.buzz(res.placed ? 14 : 8);
        if (G.P[res.g].at === 2) { paintBoard(); F.say(progress(G) + ' of ' + G.n + ' in place'); }
      } else F.play('put', { loud: 0.35 });
      hud(); dirty = true; L.start(); saveSoon();
      if (G.done) finish();
    }
    // undo: the last few moves
    function push(u) { undo.push(u); if (undo.length > 40) undo.shift(); }
    function back1() {
      const u = undo.pop(); if (!u || !G || G.done) return;
      if (u.k === 'in') { const p = G.P[u.i]; if (p.at !== 1 || members(G, p.g).length > 1) return back1(); p.at = 0; G.tray.unshift(u.i); }
      else if (u.k === 'out') { const p = G.P[u.i]; p.at = 1; p.x = u.x; p.y = u.y; G.tray = G.tray.filter(x => x !== u.i); }
      else if (u.k === 'move') { u.list.forEach(([i, x, y, r, g, at]) => Object.assign(G.P[i], { x, y, r, g, at })); }
      paintBoard(); trayEl.dataset.list = ''; fillTray(); hud(); dirty = true; L.start(); saveSoon(); F.play('slide', { loud: 0.4 });
    }

    // ---- the table: pieces taken and moved by a finger, the view moved by one finger on empty
    // table, zoomed by two; a tap turns a piece (with turned pieces)
    const toTable = (sx, sy) => [sx / cam.z + cam.x, sy / cam.z + cam.y];
    function hit(sx, sy) {
      const [x, y] = toTable(sx, sy), order = drawOrder();
      for (let k = order.length - 1; k >= 0; k--) {
        const i = order[k], p = G.P[i], c = caches[i]; if (!c || p.at === 2 || p.at === 0) continue;
        const cx = p.x + CUT.cw / 2, cy = p.y + CUT.ch / 2, d = turn(x - cx, y - cy, -p.r), lx = d[0] + CUT.cw / 2, ly = d[1] + CUT.ch / 2;
        if (inside(c.poly, lx, ly)) return i;
      }
      return -1;
    }
    let order = [];      // loose pieces from below to above
    function drawOrder() { const loose = G.P.map((p, i) => i).filter(i => G.P[i].at === 1); order = order.filter(i => loose.includes(i)); loose.forEach(i => { if (!order.includes(i)) order.push(i); }); return order; }
    function raise(g) { const m = members(G, g); order = order.filter(i => !m.includes(i)).concat(m); }
    F.off(K.drag(table, {
      many: true,
      down(p, e) {
        if (!G || e && e.target && e.target.closest && e.target.closest('.jg-side')) return false;
        fingers.set(p.id, { x: p.x, y: p.y });
        if (fingers.size === 2) {
          if (lifted && lifted.src === 'table') { drop(); }
          const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z: cam.z, cx: cam.x, cy: cam.y };
          return true;
        }
        if (fingers.size > 2 || lifted) return true;
        const i = G.done ? -1 : hit(p.x, p.y);
        if (i >= 0) {
          const g = G.P[i].g, m = members(G, g), [tx, ty] = toTable(p.x, p.y), a = m[0];
          lifted = { g, src: 'table', id: p.id, from: m.map(j => [j, G.P[j].x, G.P[j].y, G.P[j].r, G.P[j].g, G.P[j].at]), gx: tx - G.P[a].x, gy: ty - G.P[a].y, lift: 0, members: m, tap: i, x0: p.x, y0: p.y };
          raise(g); F.play('pick', { loud: 0.35 });
          if (F.touch && !K.still()) F.tween(140, k => { if (lifted && lifted.id === p.id) { lifted.lift = LIFT() * 0.55 * k; moveLifted(lifted.sx == null ? p.x : lifted.sx, lifted.sy == null ? p.y : lifted.sy); } });
          dirty = true; L.start();
        } else pinch = { pan: true, x: p.x, y: p.y, cx: cam.x, cy: cam.y };
        return true;
      },
      move(p) {
        const f = fingers.get(p.id); if (!f) return; f.x = p.x; f.y = p.y;
        if (pinch && !pinch.pan && fingers.size >= 2) {
          const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const z = K.clamp(pinch.z * d / pinch.d, zmin(), 6), wx = pinch.mx / pinch.z + pinch.cx, wy = pinch.my / pinch.z + pinch.cy;
          cam.z = z; cam.x = wx - mx / z; cam.y = wy - my / z; dirty = true; L.start(); return;
        }
        if (lifted && lifted.src === 'table' && lifted.id === p.id) { if (p.moved) lifted.moved = true; moveLifted(p.x, p.y); return; }
        if (pinch && pinch.pan) { cam.x = pinch.cx - (p.x - pinch.x) / cam.z; cam.y = pinch.cy - (p.y - pinch.y) / cam.z; dirty = true; L.start(); }
      },
      up(p) {
        fingers.delete(p.id);
        if (lifted && lifted.src === 'table' && lifted.id === p.id) {
          if (!p.moved && G.rot) { const l = lifted; lifted = null; push({ k: 'move', list: l.from }); rotate(G, l.g, l.tap); F.play('tick'); const res = snap(G, G.P[l.tap].g); if (res.joined || res.placed) { glow = members(G, res.g).map(j => [j, 1]); F.play('put'); if (G.P[res.g].at === 2) paintBoard(); } dirty = true; L.start(); hud(); saveSoon(); if (G.done) finish(); }
          else if (!p.moved) { const l = lifted; lifted = null; l.from.forEach(([i, x, y]) => { G.P[i].x = x; G.P[i].y = y; }); dirty = true; L.start(); }
          else drop();
        }
        if (!fingers.size) pinch = null; else if (pinch && !pinch.pan) { const q = [...fingers.values()][0]; pinch = { pan: true, x: q.x, y: q.y, cx: cam.x, cy: cam.y }; }
      },
      cancel(p) { fingers.delete(p.id); if (lifted && lifted.id === p.id) drop(); if (!fingers.size) pinch = null; }
    }));
    F.on(table, 'wheel', e => {
      if (!G) return; e.preventDefault();
      const r = table.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [wx, wy] = toTable(sx, sy);
      cam.z = K.clamp(cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), zmin(), 6); cam.x = wx - sx / cam.z; cam.y = wy - sy / cam.z; dirty = true; L.start();
    }, { passive: false });
    // the eye: the picture while held
    const peekBtn = F.q('.jg-peek');
    const peek = on => { if (peeking === on) return; peeking = on; peekBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); dirty = true; L.start(); };
    F.on(peekBtn, 'pointerdown', e => { e.preventDefault(); peek(true); });
    F.on(peekBtn, 'pointerup pointercancel pointerleave', () => peek(false));
    F.on(peekBtn, 'keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); peek(true); } });
    F.on(peekBtn, 'keyup blur', () => peek(false));
    F.on(window, 'keyup blur', e => { if (e.type === 'blur' || e.key === 'p') peek(false); });

    // ---- the view
    const zmin = () => (G ? Math.min(0.08, fitZ() * 0.5) : 0.1);
    function fitZ() { const W = C.w || table.clientWidth, H = C.h || table.clientHeight; return Math.min((W - 24) / (G.w + CUT.pad * 2), (H - 24) / (G.h + CUT.pad * 2)); }
    function fit(now) {
      if (!G || !table.clientWidth) return;
      // the board and every loose piece
      let x0 = -CUT.pad, y0 = -CUT.pad, x1 = G.w + CUT.pad, y1 = G.h + CUT.pad;
      G.P.forEach(p => { if (p.at === 1) { x0 = Math.min(x0, p.x - CUT.pad); y0 = Math.min(y0, p.y - CUT.pad); x1 = Math.max(x1, p.x + CUT.cw + CUT.pad); y1 = Math.max(y1, p.y + CUT.ch + CUT.pad); } });
      const W = table.clientWidth, H = table.clientHeight, z = Math.min((W - 20) / (x1 - x0), (H - 20) / (y1 - y0));
      const to = { z, x: (x0 + x1) / 2 - W / 2 / z, y: (y0 + y1) / 2 - H / 2 / z };
      if (now || K.still()) { cam = to; dirty = true; L.start(); return; }
      const from = Object.assign({}, cam); F.tween(260, k => { cam = { z: from.z + (to.z - from.z) * k, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; dirty = true; L.start(); });
    }
    let lastWH = '';
    function layout() {
      const W = table.clientWidth, H = table.clientHeight; if (!W || !H) return;
      C.size(W, H);
      if (G && lastWH !== W + 'x' + H) { if (lastWH) { /* keep the middle in the middle */ const [cx, cy] = [cam.x + (+lastWH.split('x')[0]) / 2 / cam.z, cam.y + (+lastWH.split('x')[1]) / 2 / cam.z]; cam.x = cx - W / 2 / cam.z; cam.y = cy - H / 2 / cam.z; } else fit(true); }
      lastWH = W + 'x' + H; dirty = true; L.start();
    }
    F.acts({ fit: () => { fit(); F.play('slide', { loud: 0.3 }); } });
    F.onTheme(() => { paintBoard(); dirty = true; L.start(); });

    // ---- drawing: the board layer, then the loose pieces, then whatever is held, with its shadow
    function frame(dt) {
      if (clock.on && G && !G.done) { const now = performance.now(); if (now - clock.last < 1500) G.t += now - clock.last; clock.last = now; }
      if (glow.length) { glow = glow.map(([i, a]) => [i, a - dt * 2.2]).filter(x => x[1] > 0); dirty = true; }
      if (finishing) { finishing = Math.max(0, finishing - dt * 1.2); paintBoard(); dirty = true; }
      if (dirty) { draw(); dirty = false; }
      if (!glow.length && !finishing && !lifted && !pinch) { L.stop(); }
    }
    function draw() {
      if (!C.w) return;
      const g = C.g, k = C.k, col = K.colors();
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, C.w, C.h);
      if (!G) return;
      g.save(); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
      g.imageSmoothingQuality = 'high';
      if (boardLayer) g.drawImage(boardLayer, -CUT.pad, -CUT.pad);
      if (G.done && finishing > 0) { g.globalAlpha = 1 - finishing; g.drawImage(picture, 0, 0); g.globalAlpha = 1; }
      const held = lifted ? new Set(lifted.members) : null, glowing = new Map(glow);
      const one = (i, up) => {
        const p = G.P[i], c = caches[i]; if (!c) return;
        g.save(); g.translate(p.x + CUT.cw / 2, p.y + CUT.ch / 2); if (p.r) g.rotate(p.r * Math.PI / 2);
        if (up) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14 / cam.z * k; g.shadowOffsetX = 4 * k; g.shadowOffsetY = 8 * k; }
        else { g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 3 * k; g.shadowOffsetX = 1 * k; g.shadowOffsetY = 1.5 * k; }
        g.drawImage(c, -CUT.cw / 2 - CUT.pad, -CUT.ch / 2 - CUT.pad);
        g.restore();
      };
      drawOrder().forEach(i => { if (!held || !held.has(i)) one(i, false); });
      if (held) lifted.members.forEach(i => one(i, true));
      // a soft light around pieces that just joined
      glowing.forEach((a, i) => { const p = G.P[i]; g.save(); g.translate(p.x + CUT.cw / 2, p.y + CUT.ch / 2); if (p.r) g.rotate(p.r * Math.PI / 2); g.globalAlpha = Math.min(1, a) * 0.8; g.strokeStyle = col.accent; g.lineWidth = 3 / cam.z; piecePath(g, CUT.pieces[i], CUT.pieces[i].x0 + CUT.cw / 2, CUT.pieces[i].y0 + CUT.ch / 2); g.stroke(); g.restore(); });
      if (peeking) { g.globalAlpha = 0.94; g.drawImage(picture, 0, 0); g.globalAlpha = 1; g.strokeStyle = col.accent; g.lineWidth = 2 / cam.z; g.strokeRect(0, 0, G.w, G.h); }
      g.restore();
    }
    function hud() {
      if (!G) { countEl.textContent = ''; return; }
      countEl.textContent = progress(G) + ' / ' + G.n;
      C.el.setAttribute('aria-label', 'Puzzle table: ' + progress(G) + ' of ' + G.n + ' pieces in place, ' + G.P.filter(p => p.at === 0).length + ' in the tray');
    }

    // ---- the end: the whole picture without lines, the time, the picture to keep
    function finish() {
      clock.on = false; G.done = true; finishing = 1; glow = []; trayEl.dataset.list = ''; fillTray(); fit(); store();
      const n = G.n, was = D.state.best[n], better = !was || G.t < was;
      D.state.done[n] = (D.state.done[n] || 0) + 1; if (better) D.state.best[n] = Math.round(G.t); D.save();
      F.play('win'); F.buzz(30); F.say('Done in ' + K.clock(G.t));
      F.later(() => F.result({ title: 'Done', rows: [['Time', K.clock(G.t), better && !!was], ['Pieces', n], ['Done so far', D.state.done[n]]], party: true,
        buttons: [{ label: 'Save picture', icon: 'download', run: () => { savePic(); return false; } }, { label: 'New puzzle', icon: 'plus', go: true, run: () => { F.later(newSheet, 50); } }] }), K.still() ? 300 : 1400);
    }
    function savePic() {
      const c = document.createElement('canvas'); c.width = picture.width; c.height = picture.height; c.getContext('2d').drawImage(picture, 0, 0);
      c.toBlob(b => { if (b) K.give(b, 'jigsaw-' + (G.pic === 'photo' ? 'photo' : G.pic) + '.png'); }, 'image/png');
    }

    // ---- new puzzles: a picture, a size, turned pieces or not
    function newSheet() {
      const s = F.sheet({ title: 'New puzzle', html: `<div class="jg-form">
        <div class="jg-pics">${PICS.map(([k, name]) => `<button class="jg-pic" data-pic="${k}" aria-label="${name}"><canvas></canvas><span>${name}</span></button>`).join('')}
          <button class="jg-pic jg-own" data-pic="photo" aria-label="Your photo">${K.icon('image')}<span>Your photo</span></button></div>
        <div class="ck-field"><span class="ck-k">Pieces</span><div class="jg-n"></div></div><div class="jg-rot"></div></div>` });
      const nseg = K.seg({ options: COUNTS.map(n => [n, String(n)]), value: P.n, onChange: v => P.set('n', +v) });
      s.q('.jg-n').append(nseg); s.q('.jg-rot').append(K.toggle({ label: 'Turned pieces (tap to turn)', value: !!P.rot, onChange: v => P.set('rot', v ? 1 : 0) }));
      // small pictures, painted a few at a time
      const cs = s.qa('.jg-pic canvas'); let k = 0;
      const next = () => { if (k >= cs.length || !s.body.isConnected) return; const c = cs[k], im = paint(PICS[k][0], 'thumb', 160, 120); c.width = 160; c.height = 120; c.getContext('2d').drawImage(im, 0, 0); k++; requestAnimationFrame(next); };
      requestAnimationFrame(next);
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-pic]'); if (!b) return; if (b.dataset.pic === 'photo') photo(); else start(b.dataset.pic); });
    }
    function wideNow() { return (table.clientWidth || 1) > (table.clientHeight || 1) * 1.05; }
    function start(pic, url, aspect) {
      const n = +P.n || 24, wide = aspect ? aspect > 1 : wideNow(), [cols, rows] = grid(n, wide), long = pic === 'photo' ? 1600 : 1200;
      const cell = long / Math.max(cols, rows), w = Math.round(cell * cols), h = Math.round(cell * rows), seed = String(Date.now() % 1e9), id = 'p' + seed;
      const g = deal({ id, seed, pic, n, grid: [cols, rows], w, h, rot: !!P.rot, made: Date.now() });
      const go = () => load(g, url).then(ok => { if (!ok) { F.snack('That picture could not be opened'); return; } prune(); store(); F.coach('Drag a piece out of the tray', 'tray'); F.play('shuffle'); });
      if (url) idb.set(PIC(id), url).then(ok => { kept(ok); go(); }, () => { kept(false); go(); }); else go();
    }
    // the photo: from the camera or the library, cut to the puzzle's shape, at most 1600 px
    function photo() {
      K.pick({ accept: 'image/*' }).then(files => {
        const f = files && files[0]; if (!f) return;
        const u = URL.createObjectURL(f);
        image(u).then(im => {
          URL.revokeObjectURL(u);
          const n = +P.n || 24, wide = im.width > im.height, [cols, rows] = grid(n, wide), want = cols / rows;
          let sw = im.width, sh = im.height; if (sw / sh > want) sw = sh * want; else sh = sw / want;
          const sc = Math.min(1, 1600 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
          c.getContext('2d').drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
          start('photo', c.toDataURL('image/jpeg', 0.88), want);
        }, () => { URL.revokeObjectURL(u); F.snack('That file is not a picture this browser can open'); });
      });
    }
    // no more than twelve kept: finished ones go first, then the oldest
    function prune() {
      while (games.length >= MOST) {
        const k = games.map((g, i) => [g.done ? 0 : 1, g.made || 0, i]).filter(x => games[x[2]].id !== (G && G.id)).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
        if (!k) break; const gone = games.splice(k[2], 1)[0]; dropped.add(gone.id); if (gone.pic === 'photo') idb.remove(PIC(gone.id));
      }
    }
    // the puzzles under way, with how far each is
    function gallery() {
      if (G) store();
      const rows = games.map(g => { const c = cleanGame(g); if (!c) return ''; const done = progress(c);
        return `<button class="ck-row jg-game" data-id="${K.esc(g.id)}"${G && g.id === G.id ? ' aria-current="true"' : ''}><canvas class="jg-th" data-id="${K.esc(g.id)}" width="96" height="72"></canvas><main>${c.n} pieces · ${c.pic === 'photo' ? 'Your photo' : (PICS.find(p => p[0] === c.pic) || ['', 'Picture'])[1]}<div class="sub">${c.done ? 'Done' : done + ' of ' + c.n + ' in place'} · ${K.clock(c.t)}</div><i class="jg-bar"><b style="width:${Math.round(done / c.n * 100)}%"></b></i></main></button>`; }).join('');
      const s = F.sheet({ title: 'Puzzles', html: (rows ? '<div class="ck-list">' + rows + '</div>' : '<p class="ck-empty">No puzzles yet</p>'), buttons: [{ label: 'New puzzle', icon: 'plus', go: true, run: () => { F.later(newSheet, 50); } }] });
      s.body.addEventListener('click', e => { const b = e.target.closest('.jg-game'); if (!b) return; const g = games.find(x => x.id === b.dataset.id); if (g && (!G || g.id !== G.id)) load(g).then(ok => { if (!ok) F.snack('That picture could not be opened'); }); else F.unsheet(); });
      // their small pictures
      s.qa('.jg-th').forEach(c => { const g = games.find(x => x.id === c.dataset.id); if (!g) return; const put = im => { const x = c.getContext('2d'), sc = Math.max(96 / im.width, 72 / im.height); x.drawImage(im, (96 - im.width * sc) / 2, (72 - im.height * sc) / 2, im.width * sc, im.height * sc); };
        if (g.pic === 'photo') idb.get(PIC(g.id)).then(u => u && image(u).then(put, () => {})).catch(() => {}); else requestAnimationFrame(() => put(paint(g.pic, g.seed, 96, Math.round(96 * g.h / g.w)))); });
    }

    function keys(k, e) {
      if (k === 'undo') { back1(); return true; }
      if (k === 'f') { fit(); return true; }
      if (k === 'p') { peek(true); return true; }
      if (k === '+' || k === '=' || k === '-') { const W = C.w / 2, H = C.h / 2, [wx, wy] = toTable(W, H); cam.z = K.clamp(cam.z * (k === '-' ? 0.8 : 1.25), zmin(), 6); cam.x = wx - W / cam.z; cam.y = wy - H / cam.z; dirty = true; L.start(); return true; }
      if (/^Arrow/.test(k)) { const d = 60 / cam.z; cam.x += k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0; cam.y += k === 'ArrowUp' ? -d : k === 'ArrowDown' ? d : 0; dirty = true; L.start(); return true; }
      if (k === 'n') { newSheet(); return true; }
      void e; return false;
    }

    F.peek = () => ({ G, CUT, cam, lifted, games, peeking, paint, PICS, toScreen: (x, y) => { const r = table.getBoundingClientRect(); return [r.left + (x - cam.x) * cam.z, r.top + (y - cam.y) * cam.z]; }, trayList: [...trayEl.querySelectorAll('.jg-tp')].map(b => +b.dataset.i) });

    // ---- go on with the puzzle at hand, or start one
    idb.get(IDX).then(list => {
      games = (Array.isArray(list) ? list : []).filter(g => cleanGame(g));
      const cur = games.find(g => g.id === P.cur) || games.find(g => !g.done);
      const fresh = () => { P.set('rot', P.rot || 0); start(PICS[K.rng('first:' + Date.now()).int(PICS.length)][0]); };
      if (cur) load(cur).then(ok => { if (!ok) fresh(); }); else fresh();
    }, () => start('lake'));
  }

  Cade.registerWidget({
    name: 'Jigsaw',
    description: 'Real jigsaw pieces from your photo or a painted picture — 12 to 150 pieces, several puzzles at once',
    icon: '🧩',
    tags: 'game,puzzle,jigsaw,photo,pieces,picture,relax,casual,camera,zen',
    open
  });
})();
