/* Secret Exchange — the wrapping: five papers drawn in code, and the present that is unwrapped with
 * the finger (the ribbon is pulled off, the paper tears along the finger, the scraps fly, the card shows).
 * window.__sxPaper in the page; in node only the names and colors. */
(function () {
  'use strict';
  // base, a second base, inks, ribbon (light, middle, dark), the paper's back, the card and its ink
  const PAT = {
    winter: { label: 'Winter', base: '#1f3d63', base2: '#28507c', ink: ['#ffffff', '#bfe3f2', '#e9f4fb'], rib: ['#f08a8f', '#d1404f', '#8e2331'], back: '#eee9df', card: '#fbf6ec', cardInk: '#22303f', accent: '#c63a4a' },
    birthday: { label: 'Birthday', base: '#fff1dc', base2: '#ffe6c4', ink: ['#ef5b6b', '#f4b33e', '#2fa89a', '#6c74dc', '#f18cb6'], rib: ['#6fd0c4', '#22968a', '#145f58'], back: '#fbf7ef', card: '#fffaf1', cardInk: '#3a2a24', accent: '#1f8a7f' },
    office: { label: 'Office', base: '#c49b6c', base2: '#b88d5e', ink: ['#24406e', '#a3352d', '#5b3d22'], rib: ['#f4ead2', '#d9c7a0', '#9b8257'], back: '#e9dcc6', card: '#fbf6ec', cardInk: '#2b2520', accent: '#24406e' },
    eggs: { label: 'Eggs', base: '#d9f0e4', base2: '#c8e8d8', ink: ['#f3b6c8', '#f8dc8a', '#c4b3ee', '#a3d6ef', '#ffffff'], rib: ['#ffe07a', '#f1bd2c', '#b0841a'], back: '#f7f5ee', card: '#fffdf6', cardInk: '#2e3a33', accent: '#3c8f6a' },
    plain: { label: 'Plain', base: '#74202c', base2: '#86283a', ink: ['#e2c36b', '#5e1822'], rib: ['#f3dc8e', '#d2ab45', '#8c6a1d'], back: '#f1ebe0', card: '#fbf6ec', cardInk: '#2e2226', accent: '#8c2a39' }
  };
  const NAMES = Object.keys(PAT);
  const api = { PAT, NAMES };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  // ---- chance that is the same every time (the paper must not change between pictures)
  function rng(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- a tile of paper, S css pixels, drawn sharp at k: every figure is drawn nine times, so that it goes on across the seams
  const S = 132;
  function paint(g, name) {
    const P = PAT[name], r = rng('sx-' + name);
    const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, P.base); gr.addColorStop(1, P.base2);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const nine = fn => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
    const put = (n, fn) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, a = r() * Math.PI * 2, s = r(), c = r(); nine(() => { g.save(); g.translate(x, y); g.rotate(a); fn(s, c); g.restore(); }); } };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (name === 'winter') {
      put(16, (s) => { g.fillStyle = 'rgba(255,255,255,' + (0.25 + s * 0.35) + ')'; g.beginPath(); g.arc(0, 0, 0.8 + s * 1.3, 0, 7); g.fill(); });
      const flake = (s, c) => {
        const R = 6 + s * 9; g.strokeStyle = c < 0.6 ? P.ink[0] : P.ink[1]; g.globalAlpha = 0.92; g.lineWidth = R > 11 ? 1.6 : 1.3;
        for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.moveTo(0, -R * 0.55); g.lineTo(-R * 0.24, -R * 0.78); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.24, -R * 0.78); if (R > 10) { g.moveTo(0, -R * 0.3); g.lineTo(-R * 0.16, -R * 0.42); g.moveTo(0, -R * 0.3); g.lineTo(R * 0.16, -R * 0.42); } g.stroke(); g.restore(); }
        g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(0, 0, 1.4, 0, 7); g.fill(); g.globalAlpha = 1;
      };
      // flakes on a loose grid so that they never clump
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = (i + 0.2 + r() * 0.6) * S / 3, y = (j + 0.2 + r() * 0.6) * S / 3, a = r(), s = r(), c = r(); nine(() => { g.save(); g.translate(x, y); g.rotate(a); flake(s, c); g.restore(); }); }
    } else if (name === 'birthday') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = (i + 0.15 + r() * 0.7) * S / 4, y = (j + 0.15 + r() * 0.7) * S / 4, a = r() * 7, kind = Math.floor(r() * 4), col = P.ink[Math.floor(r() * P.ink.length)];
        nine(() => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2.2;
          if (kind === 0) g.fillRect(-4.5, -2, 9, 4);
          else if (kind === 1) { g.beginPath(); g.arc(0, 0, 2.8, 0, 7); g.fill(); }
          else if (kind === 2) { g.beginPath(); g.moveTo(-7, 0); g.bezierCurveTo(-4, -5, -2, 5, 1, 0); g.bezierCurveTo(3, -4, 5, 3, 7, 0); g.stroke(); }
          else { g.beginPath(); g.moveTo(0, -4); g.lineTo(4, 3); g.lineTo(-4, 3); g.closePath(); g.fill(); }
          g.restore(); });
      }
    } else if (name === 'office') {
      put(140, (s, c) => { g.strokeStyle = c < 0.5 ? 'rgba(80,50,20,.10)' : 'rgba(255,240,210,.12)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3 - s * 4, 0); g.lineTo(3 + s * 4, 0); g.stroke(); });
      // a postmark: two rings, a star, wavy cancel lines
      const pm = (x, y, a) => nine(() => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = 'rgba(36,64,110,.52)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 10.5, 0, 7); g.stroke();
        g.fillStyle = 'rgba(36,64,110,.52)'; g.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 2.4 : 5.4, t = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); } g.fill();
        for (let l = -1; l <= 1; l++) { g.beginPath(); for (let t = 0; t <= 34; t += 2) g.lineTo(18 + t, l * 6 + Math.sin(t / 3.4) * 2); g.stroke(); }
        g.restore(); });
      pm(S * 0.28, S * 0.3, -0.25); pm(S * 0.7, S * 0.78, 0.35);
      // a small stamp with a perforated edge
      const st = (x, y, a, col) => nine(() => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#f7efdc'; g.beginPath(); const w = 22, h = 26; g.rect(-w / 2, -h / 2, w, h); g.fill();
        g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out'; for (let i = -w / 2; i <= w / 2; i += 4) { g.beginPath(); g.arc(i, -h / 2, 1.4, 0, 7); g.arc(i, h / 2, 1.4, 0, 7); g.fill(); } for (let j = -h / 2; j <= h / 2; j += 4) { g.beginPath(); g.arc(-w / 2, j, 1.4, 0, 7); g.arc(w / 2, j, 1.4, 0, 7); g.fill(); }
        g.globalCompositeOperation = 'source-over'; g.fillStyle = col; g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); g.fillStyle = '#f7efdc'; g.beginPath(); g.moveTo(-5, 6); g.lineTo(0, -6); g.lineTo(5, 6); g.closePath(); g.fill(); g.restore(); });
      st(S * 0.78, S * 0.24, 0.12, P.ink[1]); st(S * 0.2, S * 0.76, -0.1, P.ink[0]);
    } else if (name === 'eggs') {
      put(10, (s) => { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(0, 0, 1.2 + s, 0, 7); g.fill(); });
      const egg = (s, c) => {
        const h = 13 + s * 4, w = h * 0.74, col = P.ink[Math.floor(c * 4)];
        g.beginPath(); g.moveTo(0, -h); g.bezierCurveTo(w, -h, w, h * 0.75, 0, h * 0.75); g.bezierCurveTo(-w, h * 0.75, -w, -h, 0, -h); g.closePath();
        g.fillStyle = col; g.fill(); g.save(); g.clip();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); for (let x = -w; x <= w; x += 4) g.lineTo(x, -h * 0.12 + ((x / 4) % 2 ? -2.5 : 2.5)); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.85)'; [-w * 0.45, 0, w * 0.45].forEach(x => { g.beginPath(); g.arc(x, h * 0.35, 1.6, 0, 7); g.fill(); });
        g.fillStyle = 'rgba(0,0,0,.07)'; g.beginPath(); g.ellipse(w * 0.45, h * 0.2, w * 0.4, h * 0.7, 0, 0, 7); g.fill();
        g.restore();
      };
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = (i + 0.25 + r() * 0.5) * S / 3, y = (j + 0.25 + r() * 0.5) * S / 3, a = (r() - 0.5) * 1.2, s = r(), c = ((i + j * 2) % 4 + 0.5) / 4; nine(() => { g.save(); g.translate(x, y); g.rotate(a); egg(s, c); g.restore(); }); }
    } else {
      g.strokeStyle = 'rgba(226,195,107,.16)'; g.lineWidth = 1.2;
      for (let x = -S; x < S * 2; x += 11) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + S, S); g.stroke(); }
      g.fillStyle = 'rgba(226,195,107,.5)';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + 0.5) * S / 4 + (j % 2) * S / 8, y = (j + 0.5) * S / 4; nine(() => { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 2.2, y); g.lineTo(x, y + 3); g.lineTo(x - 2.2, y); g.closePath(); g.fill(); }); }
    }
  }
  const tiles = {};
  function tile(name, k) {
    k = Math.min(3, Math.max(1, Math.round((k || 1) * 2) / 2)); const key = name + '@' + k;
    if (tiles[key]) return tiles[key];
    const c = document.createElement('canvas'); c.width = c.height = Math.round(S * k);
    const g = c.getContext('2d'); g.scale(k, k); paint(g, PAT[name] ? name : 'plain');
    return (tiles[key] = c);
  }
  const urls = {};
  const url = name => urls[name] || (urls[name] = tile(name, 2).toDataURL('image/png'));
  // the pattern for a canvas, in css pixels
  function pattern(g, name, k) {
    const p = g.createPattern(tile(name, k), 'repeat');
    if (p && p.setTransform && typeof DOMMatrix === 'function') try { p.setTransform(new DOMMatrix().scale(1 / Math.min(3, Math.max(1, Math.round((k || 1) * 2) / 2)))); } catch (e) {}
    return p;
  }

  // =========================================================================
  // The present. o: { name (the pattern), seed, label ('For Ben'), still, sound(kind), done() }
  // =========================================================================
  function Unwrap(o) {
    const P = PAT[o.name] || PAT.plain, rand = rng(String(o.seed || 'x'));
    const U = { phase: 'ribbon', busy: false, rect: null, pull: 0 };
    let g = null, k = 1, W = 0, H = 0, cols = 0, rows = 0, cell = 0, vx = null, vy = null, alive = null, left = 0, total = 0, fill = null;
    let bow = { x: 0, y: 0, dx: 0, dy: 0 }, ribbon = null, scraps = [], last = null, lastSound = 0, spark = [];
    // the paper is a grid with jittered corners (shared by neighbors, so it stays one sheet) and
    // jittered points along each side (also shared): the edges of a tear are ragged, never straight
    U.size = function (ctx, kk, w, h, rect) {
      g = ctx; k = kk; W = w; H = h; U.rect = rect;
      fill = pattern(g, o.name, k);
      const was = alive && alive.length;
      cell = Math.max(22, Math.min(40, Math.round(Math.min(rect.w, rect.h) / 9)));
      const c = Math.max(4, Math.round(rect.w / cell)), r = Math.max(4, Math.round(rect.h / cell));
      if (!was || c !== cols || r !== rows) {
        cols = c; rows = r; alive = new Uint8Array(cols * rows).fill(1); total = left = cols * rows;
        vx = new Float32Array((cols + 1) * (rows + 1)); vy = new Float32Array((cols + 1) * (rows + 1));
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const inner = i > 0 && i < cols && j > 0 && j < rows; vx[j * (cols + 1) + i] = i + (inner ? (rand() - 0.5) * 0.5 : 0); vy[j * (cols + 1) + i] = j + (inner ? (rand() - 0.5) * 0.5 : 0); }
        U.jag = new Float32Array((cols + 1) * (rows + 1) * 2 * 2);
        for (let i = 0; i < U.jag.length; i++) U.jag[i] = (rand() - 0.5) * 0.36;
      }
      bow.x = rect.x + rect.w / 2; bow.y = rect.y + rect.h * 0.42;
    };
    const px = (i, j) => U.rect.x + vx[j * (cols + 1) + i] * U.rect.w / cols, py = (i, j) => U.rect.y + vy[j * (cols + 1) + i] * U.rect.h / rows;
    // the side from corner (i, j) going right (d = 0) or down (d = 1), as points; rev: the other way round
    function side(i, j, d, rev, pts) {
      const x0 = px(i, j), y0 = py(i, j), x1 = d ? px(i, j + 1) : px(i + 1, j), y1 = d ? py(i, j + 1) : py(i + 1, j);
      const outer = d ? i === 0 || i === cols : j === 0 || j === rows, base = ((j * (cols + 1) + i) * 2 + d) * 2;
      const nx = -(y1 - y0), ny = x1 - x0, mid = [];
      if (!outer) for (let s = 1; s <= 2; s++) { const t = s / 3, a = U.jag[base + s - 1]; mid.push([x0 + (x1 - x0) * t + nx * a, y0 + (y1 - y0) * t + ny * a]); }
      const list = [[x0, y0]].concat(mid, [[x1, y1]]);
      if (rev) list.reverse();
      for (let q = pts.length ? 1 : 0; q < list.length; q++) pts.push(list[q]);
      return pts;
    }
    function cellPath(i, j) {
      const pts = [];
      side(i, j, 0, false, pts); side(i + 1, j, 1, false, pts); side(i, j + 1, 0, true, pts); side(i, j, 1, true, pts);
      g.moveTo(pts[0][0], pts[0][1]); for (let q = 1; q < pts.length; q++) g.lineTo(pts[q][0], pts[q][1]); g.closePath();
    }
    const center = c => { const i = c % cols, j = (c / cols) | 0; return [(px(i, j) + px(i + 1, j + 1)) / 2, (py(i, j) + py(i + 1, j + 1)) / 2]; };

    // ---- drawing
    U.draw = function (t) {
      if (!g) return;
      g.clearRect(0, 0, W, H);
      const R = U.rect;
      if (left > 0) {
        // the shadow under the present
        g.save(); g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(R.x + R.w / 2, R.y + R.h + 6, R.w * 0.48, 9, 0, 0, 7); g.fill(); g.restore();
        g.beginPath(); for (let c = 0; c < total; c++) if (alive[c]) cellPath(c % cols, (c / cols) | 0);
        g.fillStyle = fill; g.fill();
        // light from above left, darker toward the edges: it has a body
        const sh = g.createLinearGradient(R.x, R.y, R.x + R.w, R.y + R.h); sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.16)');
        g.fillStyle = sh; g.fill();
        torn();
      }
      if (ribbon !== false) drawRibbon(t);
      scraps.forEach(drawScrap);
      spark.forEach(s => { g.fillStyle = 'rgba(255,255,255,' + Math.max(0, 1 - s.t * 2.5) + ')'; g.beginPath(); g.arc(s.x, s.y, 1.6, 0, 7); g.fill(); });
    };
    // where the paper is torn: a shadow on the card, then the white fibers of the paper's inside
    function torn() {
      const edges = [];
      for (let c = 0; c < total; c++) {
        if (!alive[c]) continue;
        const i = c % cols, j = (c / cols) | 0;
        if (j > 0 && !alive[c - cols]) edges.push([i, j, 0]); if (j < rows - 1 && !alive[c + cols]) edges.push([i, j + 1, 0]);
        if (i > 0 && !alive[c - 1]) edges.push([i, j, 1]); if (i < cols - 1 && !alive[c + 1]) edges.push([i + 1, j, 1]);
      }
      if (!edges.length) return;
      const path = () => { g.beginPath(); edges.forEach(e => { const pts = side(e[0], e[1], e[2], false, []); g.moveTo(pts[0][0], pts[0][1]); for (let q = 1; q < pts.length; q++) g.lineTo(pts[q][0], pts[q][1]); }); };
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.translate(1.5, 2.5); path(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 6; g.stroke();
      g.translate(-1.5, -2.5); path(); g.strokeStyle = P.back; g.lineWidth = 3.2; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 1; g.stroke();
      g.restore();
    }
    function drawRibbon(t) {
      const R = U.rect, rw = Math.max(14, R.w * 0.1), bx = bow.x + bow.dx, by = bow.y + bow.dy, f = ribbon && ribbon.t || 0;
      g.save();
      if (ribbon) { g.globalAlpha = Math.max(0, 1 - f * 1.6); g.translate(ribbon.vx * f, ribbon.vy * f + 900 * f * f); }
      const band = (x0, y0, x1, y1, wide) => {
        const gr = wide ? g.createLinearGradient(0, y0 - rw / 2, 0, y0 + rw / 2) : g.createLinearGradient(x0 - rw / 2, 0, x0 + rw / 2, 0);
        gr.addColorStop(0, P.rib[2]); gr.addColorStop(0.18, P.rib[1]); gr.addColorStop(0.5, P.rib[0]); gr.addColorStop(0.82, P.rib[1]); gr.addColorStop(1, P.rib[2]);
        g.strokeStyle = gr; g.lineWidth = rw; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(bx, by, x1, y1); g.stroke();
      };
      g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip();
      if (o.name === 'office') { g.setLineDash([3, 3]); }
      band(R.x + R.w / 2, R.y - 2, R.x + R.w / 2, R.y + R.h + 2, false);
      band(R.x - 2, R.y + R.h * 0.42, R.x + R.w + 2, R.y + R.h * 0.42, true);
      g.setLineDash([]); g.restore();
      // the bow: two loops, two tails, a knot
      const s = Math.max(0.75, Math.min(1.35, R.w / 300)), sway = o.still ? 0 : Math.sin((t || 0) / 700) * 0.04;
      g.translate(bx, by); g.rotate(sway); g.scale(s, s);
      const loop = dir => { g.save(); g.scale(dir, 1); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(18, -34, 62, -30, 54, -6); g.bezierCurveTo(50, 8, 20, 6, 0, 0); g.closePath();
        const gr = g.createLinearGradient(0, -30, 0, 10); gr.addColorStop(0, P.rib[0]); gr.addColorStop(1, P.rib[1]); g.fillStyle = gr; g.fill(); g.strokeStyle = P.rib[2]; g.lineWidth = 1.5; g.stroke();
        g.beginPath(); g.moveTo(6, -2); g.bezierCurveTo(20, -20, 42, -20, 44, -8); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.stroke(); g.restore(); };
      const tail = dir => { g.save(); g.scale(dir, 1); g.beginPath(); g.moveTo(-3, 4); g.bezierCurveTo(6, 22, 16, 34, 24, 50); g.lineTo(14, 46); g.lineTo(8, 56); g.bezierCurveTo(2, 38, -4, 24, -10, 8); g.closePath(); g.fillStyle = P.rib[1]; g.fill(); g.strokeStyle = P.rib[2]; g.lineWidth = 1.2; g.stroke(); g.restore(); };
      tail(1); tail(-1); loop(1); loop(-1);
      g.fillStyle = P.rib[1]; K_rr(g, -9, -8, 18, 16, 5); g.fill(); g.strokeStyle = P.rib[2]; g.lineWidth = 1.5; g.stroke();
      g.restore();
      // the tag on its string
      if (o.label && !ribbon) {
        const tx = bx + R.w * 0.26, ty = by + 28;
        g.save(); g.strokeStyle = 'rgba(60,40,20,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx + 6, by + 4); g.quadraticCurveTo(tx - 20, ty + 30, tx - 2, ty + 8); g.stroke();
        g.translate(tx, ty); g.rotate(0.12 + sway);
        g.font = '600 15px Georgia, "Times New Roman", serif'; const tw = Math.max(64, g.measureText(o.label).width + 34);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(14, -14); g.lineTo(tw, -14); g.lineTo(tw, 14); g.lineTo(14, 14); g.closePath();
        g.fillStyle = '#fbf3e1'; g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = 'rgba(120,90,50,.45)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(9, 0, 2.6, 0, 7); g.fill();
        g.fillStyle = '#3a2a1c'; g.textBaseline = 'middle'; g.fillText(o.label, 20, 1);
        g.restore();
      }
    }
    function K_rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function drawScrap(s) {
      const flip = Math.cos(s.f);
      g.save(); g.globalAlpha = Math.max(0, Math.min(1, 1.8 - s.t * 1.1));
      g.translate(s.x, s.y); g.rotate(s.a); g.scale(flip, 1); g.translate(-s.cx, -s.cy);
      g.beginPath(); s.cells.forEach(c => cellPath(c % cols, (c / cols) | 0));
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
      g.fillStyle = flip >= 0 ? fill : P.back; g.fill(); g.shadowColor = 'transparent';
      if (flip < 0) { g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 1; g.stroke(); } else { g.fillStyle = 'rgba(0,0,0,' + (0.18 * (1 - flip)) + ')'; g.fill(); }
      g.restore();
    }

    // ---- moving: returns true while something still moves
    U.step = function (dt) {
      let moving = false;
      if (ribbon) { ribbon.t += dt; if (ribbon.t > 0.75) { ribbon = false; U.phase = 'paper'; if (o.ribbonOff) o.ribbonOff(); } else moving = true; }
      else if (ribbon == null && !U.busy && (bow.dx || bow.dy)) { bow.dx *= Math.pow(0.0005, dt); bow.dy *= Math.pow(0.0005, dt); if (Math.hypot(bow.dx, bow.dy) < 0.4) bow.dx = bow.dy = 0; moving = true; }
      scraps = scraps.filter(s => { s.t += dt; s.vy += 1500 * dt; s.vx *= Math.pow(0.5, dt); s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; s.f += s.vf * dt; return s.y < H + 260 && s.t < 2.4; });
      spark = spark.filter(s => { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; return s.t < 0.4; });
      if (U.phase === 'open' && !scraps.length && !U.over) { U.over = true; if (o.gone) o.gone(); }
      return moving || scraps.length > 0 || spark.length > 0 || (ribbon == null && U.phase === 'ribbon' && !o.still);
    };
    const inside = (x, y) => { const R = U.rect; return x >= R.x - 10 && x <= R.x + R.w + 10 && y >= R.y - 10 && y <= R.y + R.h + 10; };
    const nearBow = (x, y) => Math.hypot(x - bow.x - bow.dx, y - bow.y - bow.dy) < Math.max(70, U.rect.w * 0.22);
    function untie(vx, vy) {
      if (ribbon) return;
      ribbon = { t: 0, vx: K_clamp(vx * 0.25, -500, 500), vy: K_clamp(vy * 0.25 - 220, -700, 100) };
      if (o.sound) o.sound('ribbon');
      if (o.still) { ribbon = false; U.phase = 'paper'; if (o.ribbonOff) o.ribbonOff(); }
    }
    const K_clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    // a strip of paper comes off where the finger went: the cells on the way, as one scrap that flies on with the finger
    function rip(x0, y0, x1, y1, vx2, vy2) {
      const reach = cell * 0.78, got = [], len = Math.hypot(x1 - x0, y1 - y0);
      for (let c = 0; c < total; c++) {
        if (!alive[c]) continue;
        const [cx, cy] = center(c), t = len ? Math.max(0, Math.min(1, ((cx - x0) * (x1 - x0) + (cy - y0) * (y1 - y0)) / (len * len))) : 0;
        if (Math.hypot(cx - (x0 + (x1 - x0) * t), cy - (y0 + (y1 - y0) * t)) < reach) got.push(c);
      }
      if (!got.length) return;
      got.forEach(c => { alive[c] = 0; }); left -= got.length;
      let mx = 0, my = 0; got.forEach(c => { const p = center(c); mx += p[0]; my += p[1]; }); mx /= got.length; my /= got.length;
      if (!o.still) {
        scraps.push({ cells: got, cx: mx, cy: my, x: mx, y: my, vx: vx2 * 0.55 + (Math.random() - 0.5) * 120, vy: vy2 * 0.55 - 160 - Math.random() * 120, a: 0, va: (Math.random() - 0.5) * 9, f: 0, vf: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5), t: 0 });
        for (let i = 0; i < 3; i++) spark.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 220, t: 0 });
      }
      const now = Date.now(); if (o.sound && now - lastSound > 70) { lastSound = now; o.sound('tear', got.length); }
      if (left / total < 0.45) fallAway();
    }
    function fallAway() {
      if (U.phase === 'open') return;
      U.phase = 'open';
      // what is left falls off in a few pieces, each to its own side
      const parts = {};
      for (let c = 0; c < total; c++) if (alive[c]) { const i = c % cols, j = (c / cols) | 0, key = (i < cols / 2 ? 0 : 1) + (j < rows / 3 ? 0 : j < rows * 2 / 3 ? 2 : 4); (parts[key] = parts[key] || []).push(c); alive[c] = 0; }
      left = 0;
      if (!o.still) Object.keys(parts).forEach(key => { const cells = parts[key]; let mx = 0, my = 0; cells.forEach(c => { const p = center(c); mx += p[0]; my += p[1]; }); mx /= cells.length; my /= cells.length; const side2 = mx < U.rect.x + U.rect.w / 2 ? -1 : 1; scraps.push({ cells, cx: mx, cy: my, x: mx, y: my, vx: side2 * (160 + Math.random() * 220), vy: -260 - Math.random() * 260, a: 0, va: side2 * (1 + Math.random() * 2.5), f: 0, vf: side2 * (2 + Math.random() * 2), t: 0 }); });
      if (o.done) o.done();
    }

    // ---- the finger
    U.down = function (p) {
      if (U.phase === 'open') return false;
      last = { x: p.x, y: p.y };
      if (U.phase === 'ribbon') { if (!nearBow(p.x, p.y) && !inside(p.x, p.y)) return false; U.busy = true; return true; }
      if (!inside(p.x, p.y)) return false;
      U.busy = true; return true;
    };
    U.move = function (p) {
      if (!U.busy) return;
      if (U.phase === 'ribbon') {
        bow.dx = K_clamp(p.dx, -150, 150); bow.dy = K_clamp(p.dy, -150, 150);
        if (Math.hypot(p.dx, p.dy) > Math.max(90, U.rect.w * 0.28)) { U.busy = false; untie(p.vx, p.vy); }
        return;
      }
      if (U.phase === 'paper') { rip(last.x, last.y, p.x, p.y, p.vx, p.vy); last = { x: p.x, y: p.y }; }
    };
    U.up = function (p) {
      const was = U.busy; U.busy = false;
      if (U.phase === 'ribbon') { if (!p.moved || Math.hypot(p.vx, p.vy) > 600) untie(p.vx || 120, p.vy || -300); return was; }
      if (U.phase === 'paper' && !p.moved) U.poke(p.x, p.y);
      return was;
    };
    // a tap (or a key): a piece comes off there
    U.poke = function (x, y) {
      if (U.phase === 'ribbon') { untie(160, -300); return; }
      if (U.phase !== 'paper') return;
      const R = U.rect;
      if (x == null) { const c = []; for (let q = 0; q < total; q++) if (alive[q]) c.push(q); if (!c.length) return; const p = center(c[(Math.random() * c.length) | 0]); x = p[0]; y = p[1]; }
      const a = Math.random() * Math.PI * 2, d = cell * 1.6;
      rip(K_clamp(x - Math.cos(a) * d, R.x, R.x + R.w), K_clamp(y - Math.sin(a) * d, R.y, R.y + R.h), K_clamp(x + Math.cos(a) * d, R.x, R.x + R.w), K_clamp(y + Math.sin(a) * d, R.y, R.y + R.h), Math.cos(a) * 500, Math.sin(a) * 500);
    };
    U.open = () => { if (U.phase === 'ribbon') { ribbon = false; U.phase = 'paper'; } fallAway(); };
    U.left = () => (total ? left / total : 1);
    return U;
  }
  api.tile = tile; api.url = url; api.pattern = pattern; api.Unwrap = Unwrap;
  window.__sxPaper = api;
})();
