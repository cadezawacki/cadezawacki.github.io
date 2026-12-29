/* Estate Sale: the drawings, all made in code. Things as catalog plates (ink line, faded color, hatching on the
 * shadow side), heads with faces that react, and the rooms of the houses. Every thing is drawn into a box of
 * 100 × 100 units; draw(g, item, x, y, size). */
(function () {
  'use strict';
  const INK = '#3a2a1f', PAPER = '#efe6d0', PAPER2 = '#e4d6b8';
  const BASE = { blue: '#6585a3', red: '#b45a43', green: '#74935e', yellow: '#d8b257', white: '#f1ebdc', black: '#46403c', brown: '#8d6748', gold: '#c99f4a', silver: '#b0b5b6' };
  const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, t) => mix(c, INK, t), light = (c, t) => mix(c, '#fffaf0', t);
  const alpha = (c, a) => { const x = hex(c); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')'; };
  const cc = x => BASE[x] || x;
  const WOOD = '#9a6e47', BRASS = '#c99f4a', GLASSC = '#cfe0dc', IRON = '#4e4844', CREAM = '#f3ead6';

  let g = null, LW = 1.6, seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  // ---- the pen
  // every stroke of the pen goes to the canvas and to a kept path, so that shading inside a shape can't lose its outline
  let cur = null;
  const P = () => { g.beginPath(); cur = typeof Path2D === 'function' ? new Path2D() : null; };
  const both = (k, a) => { g[k].apply(g, a); if (cur) cur[k].apply(cur, a); };
  const m = (x, y) => both('moveTo', [x, y]), l = (x, y) => both('lineTo', [x, y]), q = (a, b, x, y) => both('quadraticCurveTo', [a, b, x, y]), cb = (a, b, c, d, x, y) => both('bezierCurveTo', [a, b, c, d, x, y]), z = () => both('closePath', []);
  const E = (x, y, rx, ry, a0, a1) => both('ellipse', [x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, a0 || 0, a1 == null ? Math.PI * 2 : a1]);
  function R(x, y, w, h, r) { r = Math.min(r || 0, w / 2, h / 2); m(x + r, y); l(x + w - r, y); q(x + w, y, x + w, y + r); l(x + w, y + h - r); q(x + w, y + h, x + w - r, y + h); l(x + r, y + h); q(x, y + h, x, y + h - r); l(x, y + r); q(x, y, x + r, y); z(); }
  // fill, then light from the left and hatching on the right, then the line
  function ink(fill, o) {
    o = o || {};
    const path = cur;
    if (fill) { g.fillStyle = fill; if (path) g.fill(path); else g.fill(); }
    if (fill && o.vol !== false && path) {
      g.save(); g.clip(path);
      const x0 = o.x0 == null ? 18 : o.x0, x1 = o.x1 == null ? 86 : o.x1, gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(255,250,236,.22)'); gr.addColorStop(0.42, 'rgba(255,250,236,0)'); gr.addColorStop(0.62, 'rgba(40,24,10,0)'); gr.addColorStop(1, 'rgba(40,24,10,.3)');
      g.fillStyle = gr; g.fillRect(-20, -20, 140, 140);
      if (o.hatch !== false) { g.strokeStyle = 'rgba(40,24,10,.2)'; g.lineWidth = LW * 0.5; g.beginPath(); const hx = x0 + (x1 - x0) * 0.68; for (let x = hx; x < 130; x += 3) { g.moveTo(x, -10); g.lineTo(x - 40, 110); } g.stroke(); }
      if (o.pat) pattern(o.pat, o.pc || dark(fill, 0.28));
      g.restore();
    }
    if (o.line !== false) { g.strokeStyle = INK; g.lineWidth = LW * (o.w || 1); g.lineJoin = 'round'; g.lineCap = 'round'; if (path) g.stroke(path); else g.stroke(); }
    cur = path;
  }
  function stroke(w, c) { g.strokeStyle = c || INK; g.lineWidth = LW * (w || 1); g.lineJoin = 'round'; g.lineCap = 'round'; if (cur) g.stroke(cur); else g.stroke(); }
  function line(x1, y1, x2, y2, w, c) { P(); m(x1, y1); l(x2, y2); stroke(w, c); }
  // a bent tube (handles, wires): the path is drawn thick in ink, then thinner in its color
  function tube(path, w, fill) { P(); path(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + LW * 2; g.stroke(); g.strokeStyle = fill; g.lineWidth = w; g.stroke(); }
  // a body turned on a lathe: [half width, y] from the top down; a third value 1 makes a corner
  function lathe(pts, cx) {
    cx = cx == null ? 50 : cx;
    const side = pts.map(p => [cx - p[0], p[1], p[2]]), other = pts.slice().reverse().map(p => [cx + p[0], p[1], p[2]]), all = side.concat(other);
    P(); m(all[0][0], all[0][1]);
    for (let i = 1; i < all.length; i++) {
      const p = all[i], n = all[i + 1];
      if (p[2] || !n || i === side.length - 1 || i === side.length) l(p[0], p[1]);
      else q(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
    }
    z();
  }
  function shine(x, y, w, h, a) { P(); E(x, y, w, h); g.fillStyle = 'rgba(255,255,250,' + (a || 0.55) + ')'; g.fill(); }
  function shadow(cx, y, rx) { P(); E(cx, y, rx, rx * 0.14); g.fillStyle = 'rgba(60,40,20,.16)'; g.fill(); }
  function pattern(kind, c) {
    g.fillStyle = c; g.strokeStyle = c;
    if (kind === 'stripe') for (let x = 0; x < 100; x += 7) g.fillRect(x, 0, 2.6, 100);
    else if (kind === 'dots') { for (let y = 2; y < 100; y += 6) for (let x = (y % 12 ? 0 : 3); x < 100; x += 6) { P(); E(x, y, 1.1, 1.1); g.fill(); } }
    else if (kind === 'check') { g.globalAlpha = 0.55; for (let x = 0; x < 100; x += 8) g.fillRect(x, 0, 4, 100); for (let y = 0; y < 100; y += 8) g.fillRect(0, y, 100, 4); g.globalAlpha = 1; }
    else if (kind === 'band') { g.fillRect(0, 30, 100, 3.5); g.fillRect(0, 36, 100, 1.5); g.fillRect(0, 72, 100, 1.5); g.fillRect(0, 75, 100, 3.5); }
    else if (kind === 'flower') { for (let y = 8; y < 100; y += 15) for (let x = (y % 30 < 15 ? 4 : 11); x < 100; x += 15) flower(x, y, 3.2, c); }
    else if (kind === 'gilt') { g.fillStyle = BRASS; g.fillRect(0, 24, 100, 2); g.fillRect(0, 80, 100, 2); }
  }
  function flower(x, y, r, c) {
    g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.2566; P(); E(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, r * 0.55); g.fill(); }
    P(); E(x, y, r * 0.35, r * 0.35); g.fillStyle = '#f2d28a'; g.fill();
  }
  function label(x, y, w, h, text, size) {
    P(); R(x, y, w, h, 1); ink(CREAM, { vol: false, w: 0.7 });
    if (text) { g.fillStyle = INK; g.font = '700 ' + (size || 5) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + h / 2 + 0.3); }
  }
  function txt(s, x, y, size, c, font) { g.fillStyle = c || INK; g.font = (font || '700 ') + size + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function dial(cx, cy, r, o) {
    o = o || {};
    P(); E(cx, cy, r, r); ink(o.face || CREAM, { vol: false });
    g.strokeStyle = INK; g.lineWidth = LW * 0.6;
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; P(); m(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); l(cx + Math.cos(a) * r * (k % 3 ? 0.88 : 0.68), cy + Math.sin(a) * r * (k % 3 ? 0.88 : 0.68)); g.stroke(); }
    const h = o.h == null ? 4 + 10 / 60 : o.h, mm = o.m == null ? 10 : o.m;          // 4:10, the town's hour
    const ah = (h / 12) * Math.PI * 2 - Math.PI / 2, am = (mm / 60) * Math.PI * 2 - Math.PI / 2;
    line(cx, cy, cx + Math.cos(ah) * r * 0.5, cy + Math.sin(ah) * r * 0.5, 1.3, o.hands || INK);
    line(cx, cy, cx + Math.cos(am) * r * 0.76, cy + Math.sin(am) * r * 0.76, 0.9, o.hands || INK);
    P(); E(cx, cy, r * 0.07 + 0.5, r * 0.07 + 0.5); g.fillStyle = INK; g.fill();
  }
  // ---- animals, for figurines and vanes: a side view in a few strokes
  function beast(kind, cx, by, s, fill) {
    g.save(); g.translate(cx, by); g.scale(s, s);
    if (kind === 'dog') {
      P(); m(-14, 0); l(-14, -14); q(-16, -22, -10, -26); q(-6, -36, 2, -34); q(9, -32, 8, -24); l(8, -16); q(14, -12, 14, 0); z(); ink(fill, { x0: -20, x1: 20 });
      P(); m(-6, -32); q(-13, -30, -12, -20); q(-8, -22, -6, -28); ink(dark(fill, 0.2), { vol: false });
      P(); E(-1, -27, 1.2, 1.4); g.fillStyle = INK; g.fill(); P(); E(7, -24, 1.6, 1.2); g.fill();
      P(); R(-11, -12, 22, 3, 1.5); ink(BRASS, { vol: false, w: 0.6 });
    } else if (kind === 'owl') {
      P(); m(-12, 0); q(-16, -20, -10, -30); l(-12, -38); l(-5, -33); q(0, -35, 5, -33); l(12, -38); l(10, -30); q(16, -20, 12, 0); z(); ink(fill, { x0: -20, x1: 20 });
      [-5, 5].forEach(x => { P(); E(x, -26, 4.4, 4.4); ink(CREAM, { vol: false, w: 0.7 }); P(); E(x, -26, 1.8, 1.8); g.fillStyle = INK; g.fill(); });
      P(); m(-1.5, -22); l(1.5, -22); l(0, -18); z(); ink(BRASS, { vol: false, w: 0.6 });
      g.strokeStyle = alpha(INK, 0.6); g.lineWidth = LW * 0.5; for (let y = -15; y < -2; y += 4) { P(); m(-5, y); q(0, y + 2.5, 5, y); g.stroke(); }
    } else if (kind === 'pig') {
      P(); E(0, -12, 17, 11); ink(fill, { x0: -20, x1: 20 });
      P(); E(15, -14, 4.2, 4.8); ink(light(fill, 0.25), { vol: false, w: 0.8 }); [14, 16.3].forEach(x => { P(); E(x, -14, 0.7, 1); g.fillStyle = INK; g.fill(); });
      P(); m(6, -21); l(9, -28); l(11, -20); ink(fill, { vol: false, w: 0.8 });
      P(); E(8, -17, 1, 1.2); g.fillStyle = INK; g.fill();
      [-10, -4, 4, 10].forEach(x => { P(); R(x - 2, -4, 4, 5, 1); ink(dark(fill, 0.1), { vol: false, w: 0.7 }); });
      line(-6, -22.5, 2, -22.5, 1.6, INK);
    } else if (kind === 'horse') {
      P(); m(-16, -14); q(-18, -22, -10, -24); l(6, -24); q(9, -30, 11, -36); l(14, -38); q(20, -36, 21, -31); l(18, -29); q(14, -28, 13, -22); q(14, -16, 10, -13); l(10, 0); l(7, 0); l(6, -12); l(-9, -12); l(-10, 0); l(-13, 0); l(-14, -12); q(-20, -10, -20, -3); q(-22, -12, -16, -14); z(); ink(fill, { x0: -22, x1: 22 });
      P(); m(9, -32); q(4, -27, 2, -23); stroke(1.2, dark(fill, 0.4)); P(); E(15, -33, 0.9, 0.9); g.fillStyle = INK; g.fill();
    } else if (kind === 'rooster') {
      P(); m(-14, -8); q(-22, -24, -14, -34); q(-10, -22, -6, -20); q(0, -18, 4, -22); l(6, -30); q(8, -36, 13, -34); l(16, -31); l(12, -29); q(12, -18, 8, -12); q(2, -6, -6, -8); z(); ink(fill, { x0: -22, x1: 18 });
      P(); m(7, -35); q(9, -40, 11, -37); q(13, -40, 14, -35); z(); ink(BASE.red, { vol: false, w: 0.7 });
      P(); E(10, -32, 0.9, 0.9); g.fillStyle = INK; g.fill(); line(-2, -8, -3, 0, 1.2); line(2, -9, 3, 0, 1.2);
    } else if (kind === 'fish') {
      P(); m(-20, -14); q(-6, -26, 10, -16); q(14, -13, 16, -14); l(20, -20); l(19, -8); l(16, -12); q(8, -4, -6, -7); q(-16, -9, -20, -14); z(); ink(fill, { x0: -22, x1: 22 });
      P(); E(-13, -15, 1.4, 1.4); g.fillStyle = INK; g.fill(); P(); m(-4, -20); q(-1, -16, -4, -10); stroke(0.7);
      for (let x = 0; x < 12; x += 4) { P(); E(x, -14, 1.8, 3); g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.5; g.stroke(); }
    } else if (kind === 'swan') {
      P(); m(-18, -8); q(-16, -2, 0, -2); q(16, -2, 16, -12); q(14, -16, 8, -14); q(6, -20, 4, -30); q(3, -38, -4, -36); q(-8, -34, -6, -32); q(-2, -32, -2, -26); q(-2, -16, -6, -14); q(-14, -16, -18, -8); z(); ink(fill, { x0: -20, x1: 20 });
      P(); m(-6, -34); l(-11, -32); l(-6, -31); z(); ink(BASE.gold, { vol: false, w: 0.6 });
    } else if (kind === 'snake') {
      line(0, 0, 0, -40, 2.4, BRASS);
      g.strokeStyle = INK; g.lineWidth = LW * 1.2;
      [-1, 1].forEach(sd => { P(); m(0, -6); q(9 * sd, -11, 0, -18); q(-9 * sd, -24, 0, -30); q(7 * sd, -34, 3 * sd, -38); stroke(2.6, INK); P(); m(0, -6); q(9 * sd, -11, 0, -18); q(-9 * sd, -24, 0, -30); q(7 * sd, -34, 3 * sd, -38); stroke(1.4, fill); });
      P(); m(-10, -42); q(0, -38, 10, -42); q(4, -36, 0, -38); q(-4, -36, -10, -42); ink(fill, { vol: false, w: 0.7 });
    } else if (kind === 'cat') {
      P(); m(-12, 0); q(-14, -14, -8, -20); l(-10, -30); l(-4, -25); l(4, -25); l(10, -30); l(8, -20); q(14, -14, 12, 0); z(); ink(fill, { x0: -20, x1: 20 });
    } else if (kind === 'bust') {
      P(); m(-16, 0); l(-14, -6); q(-18, -10, -10, -16); q(-12, -24, -10, -30); q(-8, -42, 2, -42); q(12, -42, 12, -30); q(13, -24, 9, -18); q(18, -12, 16, -6); l(16, 0); z(); ink(fill, { x0: -20, x1: 20 });
      P(); m(-10, -32); q(-6, -44, 6, -42); q(12, -40, 13, -32); q(6, -38, -10, -32); ink(dark(fill, 0.12), { vol: false, w: 0.6 });
      line(-4, -28, -1, -28.5, 0.8); line(3, -28.5, 6, -28, 0.8); P(); m(1, -27); l(0, -22); l(2, -22); stroke(0.6); line(-1, -19, 4, -19.5, 0.8);
      P(); R(-18, -2, 36, 4, 1); ink(dark(fill, 0.1), { vol: false, w: 0.7 });
    }
    g.restore();
  }

  // =========================================================================
  // The kinds
  // =========================================================================
  const D = {};
  D.lamp = (c, v, it, f) => {
    if (v === 1) { // banker's lamp
      shadow(50, 90, 26); P(); R(30, 82, 40, 8, 3); ink(BRASS); line(50, 82, 50, 56, 2.4, dark(BRASS, 0.3)); line(50, 82, 50, 56, 1.2, BRASS);
      P(); m(22, 56); q(50, 26, 78, 56); l(72, 58); q(50, 44, 28, 58); z(); ink(c, { pat: null }); shine(38, 46, 8, 2.2, 0.4);
      line(70, 60, 70, 68, 0.8); P(); E(70, 70, 1.6, 2.2); ink(BRASS, { vol: false, w: 0.6 });
    } else if (v === 2) { // gooseneck
      shadow(50, 90, 22); P(); E(42, 86, 18, 5); ink(c); tube(() => { m(42, 84); q(40, 50, 60, 40); q(72, 34, 70, 30); }, 2.4, dark(c, 0.1));
      P(); m(60, 30); l(80, 26); l(84, 42); q(74, 48, 64, 46); z(); ink(c);
      P(); E(75, 45, 7, 2.5); g.fillStyle = '#fff6cf'; g.fill();
    } else if (v === 3) { // lava lamp
      shadow(50, 91, 16); lathe([[6, 10, 1], [8, 18], [13, 56], [12, 62, 1], [14, 66, 1], [17, 90, 1]]); ink(dark(BASE.silver, 0.1));
      lathe([[7, 16, 1], [12.5, 58, 1]]); ink(alpha(c, 0.9), { hatch: false });
      [[48, 26, 3, 4], [53, 40, 4, 6], [47, 50, 5, 4]].forEach(b => { P(); E(b[0], b[1], b[2], b[3]); g.fillStyle = light(BASE.yellow, 0.2); g.fill(); });
      shine(43, 38, 1.5, 12, 0.5);
    } else if (v === 4) { // slag glass, panels
      shadow(50, 90, 18); lathe([[4, 52, 1], [3, 60], [4, 80], [13, 87, 1], [13, 90, 1]]); ink(dark(BRASS, 0.2));
      P(); m(18, 52); l(32, 18); l(68, 18); l(82, 52); z(); ink(c);
      g.strokeStyle = INK; g.lineWidth = LW; [38, 50, 62].forEach((x, i) => { P(); m(x - 2 + i * 2 - 2, 18); l(18 + (i + 1) * 16, 52); g.stroke(); });
      P(); R(15, 50, 70, 5, 1); ink(dark(BRASS, 0.2), { vol: false });
    } else if (v === 5) { // crystal shade
      shadow(50, 90, 16); lathe([[2, 50, 1], [3, 60], [9, 74], [5, 82], [12, 87, 1], [12, 90, 1]]); ink(BASE.silver);
      P(); m(28, 50); q(50, 14, 72, 50); z(); ink(light(GLASSC, 0.3));
      for (let x = 32; x <= 68; x += 6) { P(); E(x, 53, 1.6, 3.5); ink(light(GLASSC, 0.5), { vol: false, w: 0.5 }); }
    } else { // pleated shade on a turned base
      shadow(50, 90, 20); lathe([[4, 48, 1], [10, 58], [14, 70], [8, 80], [16, 86, 1], [16, 90, 1]]); ink(dark(BRASS, 0.05), { pat: null });
      P(); m(30, 18); l(70, 18); l(80, 48); l(20, 48); z(); ink(c, { pat: f.pat });
      g.strokeStyle = alpha(INK, 0.45); g.lineWidth = LW * 0.6; for (let k = 1; k < 10; k++) { P(); m(30 + k * 4, 18); l(20 + k * 6, 48); g.stroke(); }
    }
  };
  D.oillamp = (c, v, it, f) => {
    shadow(50, 90, 18);
    if (v === 3) { lathe([[8, 60, 1], [16, 68], [14, 80], [10, 84], [16, 88, 1], [16, 90, 1]]); ink(BRASS); tube(() => { m(66, 70); q(80, 72, 66, 82); }, 2.2, BRASS); }
    else { lathe([[7, 60, 1], [15, 64], [17, 72], [11, 78], [6, 82], [14, 87, 1], [14, 90, 1]]); ink(v === 2 ? alpha(c, 0.9) : v === 1 ? CREAM : BRASS, { pat: v === 1 ? 'flower' : null, pc: BASE.red }); }
    P(); R(42, 54, 16, 6, 1); ink(BRASS, { vol: false });
    if (v === 1) { lathe([[7, 20, 1], [10, 24], [20, 36], [10, 50], [8, 54, 1]]); ink(CREAM, { pat: 'flower', pc: BASE.red }); }
    else { lathe([[6, 14, 1], [6, 24], [13, 36], [12, 46], [8, 54, 1]]); ink('rgba(225,238,232,.5)', { hatch: false }); shine(44, 38, 2, 7, 0.6); P(); E(50, 46, 2, 5); g.fillStyle = '#f6c552'; g.fill(); }
  };
  D.lantern = (c, v) => {
    shadow(50, 90, 18);
    tube(() => { m(32, 26); q(50, -2, 68, 26); }, 1.4, BASE.silver);
    P(); R(34, 22, 32, 8, 2); ink(c);
    lathe([[11, 30, 1], [15, 44], [15, 62], [11, 74, 1]]); ink('rgba(225,238,232,.55)', { hatch: false });
    P(); E(50, 56, 3, 7); g.fillStyle = v === 0 ? '#e97b4f' : '#f6c552'; g.fill(); shine(43, 50, 2, 8, 0.5);
    g.strokeStyle = INK; g.lineWidth = LW * 1.2; [38, 50, 62].forEach(x => { P(); m(x, 30); l(x + (x - 50) * 0.3, 52); l(x, 74); g.stroke(); });
    P(); R(32, 74, 36, 14, 3); ink(c);
    if (v === 1) { tube(() => { m(30, 80); l(30, 34); }, 1.6, c); tube(() => { m(70, 80); l(70, 34); }, 1.6, c); }
  };
  D.candle = (c, v, it) => {
    const one = (cx, s) => {
      g.save(); g.translate(cx, 0);
      if (v === 1) { shadow(0, 90, 22); P(); E(0, 84, 22, 6); ink(c, { x0: -20, x1: 20 }); tube(() => { m(18, 82); q(30, 80, 24, 74); }, 2, c); lathe([[5, 54, 1], [5, 74], [8, 80, 1]], 0); ink(c, { x0: -10, x1: 10 }); }
      else { shadow(0, 90, 12 * s); lathe([[5 * s, 40, 1], [8 * s, 44], [4 * s, 50], [5 * s, 62], [3.5 * s, 72], [7 * s, 80], [12 * s, 88, 1], [12 * s, 90, 1]], 0); ink(v === 2 ? alpha(c, 0.85) : c, { x0: -12, x1: 12 }); if (v === 2) shine(-3, 60, 1.2, 8, 0.6); }
      const top = v === 1 ? 54 : 40;
      P(); R(-3.5, top - 22, 7, 22, 1); ink(CREAM, { x0: -4, x1: 4, hatch: false });
      P(); m(0, top - 30); q(4, top - 24, 0, top - 21); q(-4, top - 24, 0, top - 30); g.fillStyle = '#f2b540'; g.fill();
      g.restore();
    };
    if (it.t.pair) { one(33, 0.9); one(67, 0.9); } else one(50, 1);
  };
  D.candelabra = (c) => {
    shadow(50, 90, 18); lathe([[3, 50, 1], [5, 60], [3, 70], [9, 82], [15, 88, 1], [15, 90, 1]]); ink(light(GLASSC, 0.2));
    g.strokeStyle = INK; [[-30, 1], [-15, 0.6], [15, 0.6], [30, 1]].forEach(a => { tube(() => { m(50, 54); q(50 + a[0], 60 + 6 * a[1], 50 + a[0], 34 + 6 * (1 - a[1])); }, 2.2, light(GLASSC, 0.2)); });
    [[20, 40], [35, 37], [50, 30], [65, 37], [80, 40]].forEach(p => { P(); R(p[0] - 2.5, p[1] - 12, 5, 12, 1); ink(CREAM, { vol: false, w: 0.7 }); P(); m(p[0], p[1] - 19); q(p[0] + 3, p[1] - 15, p[0], p[1] - 12); q(p[0] - 3, p[1] - 15, p[0], p[1] - 19); g.fillStyle = '#f2b540'; g.fill(); P(); E(p[0], p[1] + 2, 1.5, 3); ink(light(GLASSC, 0.5), { vol: false, w: 0.5 }); });
  };
  D.jug = (c, v, it, f) => {
    shadow(50, 90, 22);
    if (v === 3) { // cow creamer
      P(); m(20, 72); q(18, 50, 34, 48); l(66, 48); q(80, 46, 82, 56); l(86, 62); q(88, 70, 80, 72); q(74, 74, 70, 70); l(70, 86); l(64, 86); l(62, 74); l(36, 74); l(34, 86); l(28, 86); l(27, 74); q(20, 76, 20, 72); z(); ink(c);
      [[40, 56, 6, 4], [55, 62, 5, 4]].forEach(s => { P(); E(s[0], s[1], s[2], s[3]); ink(BASE.brown, { vol: false, w: 0.5 }); });
      P(); E(78, 56, 1.2, 1.2); g.fillStyle = INK; g.fill(); P(); m(74, 48); l(72, 42); l(78, 47); stroke(1); tube(() => { m(22, 56); q(8, 58, 18, 70); }, 2.2, c);
      return;
    }
    if (v === 4) { // Toby jug
      lathe([[22, 34, 1], [26, 50], [24, 74], [18, 86, 1], [18, 90, 1]]); ink(c);
      P(); m(22, 34); l(30, 18); l(70, 18); l(78, 34); l(50, 28); z(); ink(BASE.black);
      P(); E(50, 46, 15, 13); ink('#e8bfa0', { vol: false, w: 0.8 });
      [44, 56].forEach(x => { P(); E(x, 44, 1.4, 1.4); g.fillStyle = INK; g.fill(); }); P(); E(50, 49, 3, 2.4); ink('#d98d77', { vol: false, w: 0.6 }); P(); m(43, 54); q(50, 59, 57, 54); stroke(0.8);
      tube(() => { m(74, 40); q(94, 50, 74, 74); }, 3, c); return;
    }
    if (v === 2) { lathe([[18, 30, 1], [14, 34], [22, 52], [24, 70], [18, 86, 1], [18, 90, 1]]); ink(c); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; [42, 50, 58, 66, 74].forEach(y => { P(); m(28, y); q(50, y + 3, 72, y); g.stroke(); }); P(); m(32, 30); l(26, 24); l(34, 28); stroke(1); tube(() => { m(70, 40); q(90, 48, 72, 72); }, 3, c); return; }
    if (v === 1) { lathe([[14, 30, 1], [24, 46], [26, 66], [20, 86, 1], [20, 90, 1]]); ink(c, { pat: f.pat, pc: dark(c, 0.35) }); P(); m(36, 32); l(24, 40); l(38, 38); ink(c, { vol: false }); tube(() => { m(36, 30); q(50, 8, 64, 30); }, 1.2, BASE.silver); P(); E(50, 30, 14, 3); ink(dark(c, 0.3), { vol: false }); return; }
    lathe([[8, 18, 1], [9, 24], [18, 40], [24, 60], [21, 80], [17, 88, 1], [17, 90, 1]]); ink(c, { pat: f.pat, pc: dark(c, 0.35) });
    P(); E(50, 18, 8, 2.2); ink(dark(c, 0.35), { vol: false });
    tube(() => { m(58, 24); q(76, 26, 70, 44); }, 3, c);
    if (it.t.words) txt('4', 50, 62, 12, dark(c, 0.5));
  };
  D.teapot = (c, v, it, f) => {
    const pot = (cx, s, col) => {
      g.save(); g.translate(cx, 90); g.scale(s, s); g.translate(-50, -90);
      shadow(50, 90, 26);
      tube(() => { m(30, 54); q(14, 50, 12, 36); }, 4, col);
      tube(() => { m(70, 52); q(92, 52, 84, 76); }, 3.2, col);
      lathe([[14, 40, 1], [26, 50], [30, 66], [24, 84], [18, 88, 1], [18, 90, 1]]); ink(col, { pat: f.pat === 'flower' ? 'flower' : null, pc: BASE.red });
      P(); E(50, 40, 14, 3.6); ink(dark(col, 0.1), { vol: false }); lathe([[12, 34, 1], [9, 38], [14, 40, 1]]); ink(col, { vol: false }); P(); E(50, 31, 3.4, 3); ink(col, { vol: false });
      if (it.m === 'silver') shine(36, 62, 3, 9, 0.6);
      g.restore();
    };
    if (v === 2) { pot(50, 0.78, c); g.save(); g.translate(18, 18); g.scale(0.36, 0.36); lathe([[16, 54, 1], [22, 70], [18, 88, 1]]); ink(c); g.restore(); g.save(); g.translate(64, 22); g.scale(0.36, 0.36); lathe([[16, 54, 1], [22, 70], [18, 88, 1]]); ink(c); g.restore(); }
    else pot(50, 1, c);
  };
  D.coffeepot = (c, v, it, f) => {
    shadow(50, 90, 22);
    if (v === 1) { lathe([[12, 18, 1], [14, 24], [20, 40], [22, 84], [20, 90, 1]]); ink(c); P(); E(50, 18, 5, 4); ink('rgba(215,232,228,.7)', { vol: false }); tube(() => { m(70, 34); q(86, 50, 70, 74); }, 4, IRON); P(); m(30, 46); l(18, 34); l(30, 54); ink(c, { vol: false }); shine(38, 58, 3, 14, 0.65); return; }
    if (v === 2) { lathe([[12, 26, 1], [16, 34], [24, 70], [26, 86, 1], [26, 90, 1]]); ink(c); P(); m(28, 66); q(14, 54, 16, 38); l(20, 40); q(22, 54, 32, 60); ink(c, { vol: false }); tube(() => { m(72, 40); q(90, 52, 74, 76); }, 3, WOOD); P(); E(50, 26, 12, 3); ink(dark(c, 0.15), { vol: false }); P(); E(50, 22, 3, 3); ink(WOOD, { vol: false }); return; }
    lathe([[11, 20, 1], [12, 26], [26, 84, 1], [26, 90, 1]]); ink(c, { pat: f.pat, pc: light(c, 0.6) });
    P(); E(50, 20, 11, 3); ink(dark(c, 0.2), { vol: false }); P(); E(50, 16, 3, 3); ink(c, { vol: false });
    P(); m(32, 50); l(18, 34); l(22, 32); l(34, 44); ink(c, { vol: false }); tube(() => { m(66, 30); q(86, 40, 74, 72); }, 3.2, c);
  };
  D.kettle = (c, v, it, f) => {
    shadow(50, 90, 26);
    if (v === 1) { tube(() => { m(30, 50); q(50, 6, 70, 50); }, 1.8, IRON); lathe([[18, 46, 1], [28, 56], [30, 72], [24, 86, 1], [24, 90, 1]]); ink(c); P(); m(24, 64); l(10, 54); l(12, 50); l(26, 58); ink(c, { vol: false }); P(); E(50, 46, 18, 4); ink(dark(c, 0.2), { vol: false }); return; }
    if (v === 2) { tube(() => { m(34, 40); q(50, 12, 66, 40); }, 2.4, dark(c, 0.15)); lathe([[16, 40, 1], [28, 56], [30, 78], [22, 88, 1], [22, 90, 1]]); ink(c); P(); m(24, 70); q(10, 64, 8, 46); l(12, 46); q(14, 60, 26, 62); ink(c, { vol: false }); shine(38, 64, 3, 10, 0.6); return; }
    tube(() => { m(32, 44); q(50, 16, 68, 44); }, 3.4, INK);
    lathe([[14, 42, 1], [28, 56], [30, 76], [26, 88, 1], [26, 90, 1]]); ink(c); P(); m(28, 58); l(12, 48); l(16, 44); l(30, 52); ink(c, { vol: false }); P(); R(10, 42, 5, 4, 1); ink(INK, { vol: false });
    shine(38, 66, 3, 9, 0.5);
  };
  D.cup = (c, v, it, f) => {
    if (v === 2) { [36, 64].forEach(x => { shadow(x, 90, 10); lathe([[12, 34, 1], [11, 46], [5, 60], [3, 74], [9, 86, 1], [9, 90, 1]], x); ink('rgba(220,234,230,.55)', { hatch: false, x0: x - 14, x1: x + 14 }); shine(x - 5, 46, 1.5, 6, 0.6); }); return; }
    if (v === 1) { shadow(50, 90, 30); P(); E(50, 84, 30, 6); ink(c, { pat: 'band', pc: dark(c, 0.3) }); tube(() => { m(64, 56); q(80, 60, 66, 74); }, 3, c); lathe([[20, 48, 1], [19, 64], [13, 80, 1]]); ink(c, { pat: f.pat === 'flower' ? 'flower' : 'band', pc: f.pat === 'flower' ? BASE.red : dark(c, 0.35) }); P(); E(50, 48, 20, 4); ink(dark(c, 0.15), { vol: false }); return; }
    shadow(50, 90, 20); tube(() => { m(66, 48); q(86, 54, 66, 76); }, 4, c);
    lathe([[17, 34, 1], [17, 84], [15, 89, 1]]); ink(c, { pat: f.pat }); P(); E(50, 34, 17, 4); ink(dark(c, 0.25), { vol: false });
    if (it.t.words) { txt('WORLD’S', 50, 54, 4.2); txt('BEST', 50, 61, 4.6); txt('GRANDPA', 50, 68, 4.2); }
  };
  D.vase = (c, v, it, f) => {
    shadow(50, 90, 16);
    if (v === 1) { lathe([[4, 34, 1], [3, 42], [12, 70], [8, 86, 1], [8, 90, 1]]); ink(c, { pat: 'flower', pc: BASE.red }); line(50, 34, 52, 14, 0.8, '#5c7a45'); flower(52, 12, 4, BASE.red); return; }
    if (v === 2) { lathe([[14, 14, 1], [8, 22], [9, 34], [22, 58], [18, 80], [12, 90, 1]]); ink(c); shine(40, 54, 2.5, 10, 0.55); return; }
    if (v === 3) { lathe([[12, 14, 1], [10, 20], [24, 44], [26, 60], [16, 82], [18, 88, 1], [18, 90, 1]]); ink(CREAM, { pat: 'flower', pc: c }); P(); E(50, 14, 12, 3); ink(dark(c, 0.2), { vol: false }); g.save(); lathe([[24, 44], [26, 60]]); g.restore(); return; }
    lathe([[9, 10, 1], [6, 18], [7, 30], [15, 60], [12, 86, 1], [12, 90, 1]]); ink(c, { pat: f.pat }); shine(44, 50, 2, 12, 0.55);
  };
  D.jar = (c, v, it, f) => {
    shadow(50, 90, 22);
    if (v === 1) { lathe([[14, 26, 1], [24, 40], [26, 60], [18, 86, 1], [18, 90, 1]]); ink(c, { pat: 'flower', pc: CREAM }); P(); m(36, 28); q(50, 10, 64, 28); z(); ink(c, { pat: 'flower', pc: CREAM }); P(); E(50, 16, 3, 2.5); ink(c, { vol: false }); return; }
    if (v === 2) { [[34, 26, 'FLOUR'], [66, 18, 'SUGAR']].forEach(j => { P(); R(j[0] - 15, 90 - j[1] * 2.2, 30, j[1] * 2.2, 2); ink(c, { x0: j[0] - 16, x1: j[0] + 16 }); P(); R(j[0] - 16, 86 - j[1] * 2.2, 32, 6, 2); ink(dark(c, 0.15), { vol: false }); txt(j[2], j[0], 90 - j[1] * 1.1, 6, CREAM); }); return; }
    if (v === 3) { lathe([[11, 22, 1], [22, 32], [24, 76], [20, 86, 1], [20, 90, 1]]); ink(c); P(); m(38, 22); q(50, 6, 62, 22); z(); ink(c); P(); R(34, 46, 32, 18, 2); ink(CREAM, { vol: false, w: 0.7 }); g.strokeStyle = BRASS; g.lineWidth = LW; g.strokeRect(36, 48, 28, 14); txt('SYR.', 50, 52, 4.6); txt('IPECAC', 50, 58, 4.6); return; }
    if (v === 4) { line(50, 6, 50, 36, 2.4, WOOD); lathe([[14, 32, 1], [17, 60], [20, 86, 1], [20, 90, 1]]); ink(c); [40, 64, 82].forEach(y => { line(31, y, 69, y, 2.2, IRON); }); P(); R(34, 28, 32, 6, 2); ink(dark(c, 0.15), { vol: false }); return; }
    if (v === 5) { lathe([[16, 40, 1], [24, 56], [24, 80], [18, 90, 1]]); ink(c); P(); m(36, 40); q(36, 18, 52, 18); l(62, 12); l(60, 22); q(66, 30, 64, 40); z(); ink(c); P(); m(50, 18); q(54, 8, 58, 14); q(60, 8, 62, 14); ink(BASE.red, { vol: false, w: 0.7 }); P(); E(58, 26, 1.3, 1.3); g.fillStyle = INK; g.fill(); P(); m(64, 26); l(70, 28); l(64, 30); ink(BASE.yellow, { vol: false, w: 0.6 }); return; }
    if (v === 6) { lathe([[18, 24, 1], [24, 30], [26, 84], [22, 90, 1]]); ink(c); P(); E(50, 24, 18, 4); ink(dark(c, 0.3), { vol: false }); g.fillStyle = BASE.blue; g.font = '700 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('5', 50, 66); return; }
    if (v === 7) { P(); R(28, 30, 44, 60, 2); ink(c); P(); E(50, 30, 22, 4); ink(dark(c, 0.3), { vol: false }); P(); R(32, 46, 36, 22, 1); ink(CREAM, { vol: false, w: 0.6 }); txt('FOLGERS', 50, 57, 6, BASE.red); return; }
    lathe([[14, 22, 1], [16, 28], [22, 36], [22, 84], [20, 90, 1]]); ink('rgba(150,190,200,.65)', { hatch: false }); P(); R(34, 16, 32, 8, 2); ink(BASE.silver, { vol: false });
    [50, 64].forEach(y => { P(); E(50, y, 15, 9); ink(y === 50 ? '#e6a24d' : '#d8873f', { vol: false, w: 0.5 }); }); shine(36, 52, 2, 14, 0.5); txt('MASON', 50, 40, 5.5, alpha(INK, 0.6));
  };
  D.bottle = (c, v, it, f) => {
    const glass = alpha(c, 0.82);
    if (v === 2) { [38, 62].forEach(x => { shadow(x, 90, 10); lathe([[3, 26, 1], [3, 44], [9, 54], [9, 88, 1], [9, 90, 1]], x); ink(glass, { x0: x - 10, x1: x + 10 }); P(); R(x - 3.5, 20, 7, 7, 1); ink(INK, { vol: false }); P(); R(x - 7, 62, 14, 12, 1); ink(CREAM, { vol: false, w: 0.5 }); }); return; }
    if (v === 3) { shadow(50, 90, 16); lathe([[15, 36, 1], [16, 84], [15, 90, 1]]); ink(glass); P(); m(40, 36); l(40, 20); l(66, 16); l(70, 22); l(60, 24); l(60, 36); z(); ink(BASE.silver); line(48, 20, 52, 12, 1.4); shine(40, 56, 2, 14); return; }
    if (v === 4) { line(50, 2, 50, 18, 0.8); P(); E(50, 20, 3, 3); stroke(0.8); lathe([[3, 22, 1], [3, 30], [24, 52], [18, 74], [6, 80], [6, 86, 1]]); ink(glass); shine(38, 46, 3, 8, 0.6); return; }
    if (v === 5) { shadow(46, 90, 14); lathe([[3, 40, 1], [14, 54], [14, 82], [12, 88, 1], [12, 90, 1]], 46); ink(glass, { pat: 'stripe', pc: alpha(INK, 0.1) }); tube(() => { m(46, 40); q(48, 30, 62, 30); }, 1.4, BRASS); P(); E(70, 32, 8, 6); ink(BASE.red, { vol: false }); return; }
    shadow(50, 90, 14); const w = v === 1 ? 12 : 13;
    lathe([[4, 14, 1], [4, 26], [w, 38], [w, 84], [w - 2, 90, 1]]); ink(glass, { pat: v === 1 ? 'stripe' : f.pat, pc: alpha(dark(c, 0.4), 0.6) }); P(); R(45, 10, 10, 6, 1); ink(v === 1 ? INK : '#b98a56', { vol: false });
    shine(42, 56, 1.5, 14, 0.55);
    if (it.t.words && v === 0) { P(); R(39, 54, 22, 14, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('BROMO', 50, 61, 4.4); }
    if (v === 1) txt('POISON', 50, 72, 4, CREAM);
  };
  D.decanter = (c, v) => {
    shadow(50, 90, 22);
    if (v === 1) lathe([[5, 22, 1], [6, 34], [12, 48], [30, 86, 1], [30, 90, 1]]); else lathe([[5, 26, 1], [6, 38], [20, 52], [20, 80], [16, 90, 1]]);
    ink('rgba(225,236,236,.55)', { hatch: false });
    g.strokeStyle = alpha(INK, 0.35); g.lineWidth = LW * 0.6; for (let x = 36; x <= 64; x += 7) { P(); m(x, 54); l(x + 3, 84); g.stroke(); }
    shine(40, 62, 2.5, 12, 0.6); P(); E(50, 18, 6, 7); ink('rgba(230,240,240,.7)', { hatch: false }); P(); R(46, 22, 8, 6, 1); ink('rgba(230,240,240,.7)', { vol: false });
    P(); E(50, 76, 12, 8); g.fillStyle = 'rgba(160,80,40,.35)'; g.fill();
  };
  D.bowl = (c, v, it, f) => {
    shadow(50, 90, 30);
    if (v === 1) { lathe([[8, 70, 1], [5, 78], [13, 88, 1], [13, 90, 1]]); ink(alpha(c, 0.85)); P(); m(18, 50); q(50, 84, 82, 50); z(); ink(alpha(c, 0.85)); P(); E(50, 50, 32, 7); ink(alpha(light(c, 0.3), 0.8), { vol: false }); for (let x = 26; x < 76; x += 8) { P(); E(x, 62, 2, 4); ink(alpha(c, 0.4), { vol: false, w: 0.4 }); } return; }
    if (v === 2) { P(); m(12, 46); for (let k = 0; k <= 10; k++) q(12 + k * 7.6 - 3.8, 40 + (k % 2) * 8, 12 + k * 7.6, 46); l(66, 78); l(34, 78); z(); ink('#9b6fa0'); g.save(); g.clip(cur); const gr = g.createLinearGradient(10, 40, 90, 80); ['#c98b4b', '#8b5c9c', '#5c8b8a', '#c9a04b'].forEach((x, i) => gr.addColorStop(i / 3, alpha(x, 0.6))); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); g.restore(); stroke(); lathe([[10, 78, 1], [14, 88, 1], [14, 90, 1]]); ink('#8b5c9c'); return; }
    P(); m(14, 46); q(18, 88, 50, 88); q(82, 88, 86, 46); z(); ink(c, { pat: f.pat, pc: CREAM }); P(); E(50, 46, 36, 8); ink(light(c, 0.15), { vol: false });
  };
  D.plate = (c, v, it, f) => {
    if (v === 0) { shadow(50, 88, 40); P(); E(50, 60, 42, 26); ink(CREAM, { vol: false }); P(); E(50, 60, 32, 18); ink(CREAM, { pat: 'flower', pc: c, hatch: false }); P(); E(50, 60, 42, 26); g.save(); g.clip(); g.lineWidth = 6; g.strokeStyle = c; g.stroke(); g.restore(); stroke();
      g.fillStyle = c; P(); m(38, 60); l(62, 60); l(60, 62); l(40, 62); g.fill(); [[42, 52], [58, 52]].forEach(b => beast('swan', b[0], b[1], 0.2, c)); return; }
    if (v === 2) { shadow(50, 88, 40); P(); E(50, 62, 42, 22); ink(c); P(); E(50, 62, 34, 16); ink(light(c, 0.2), { vol: false }); txt('TO HAROLD HUME', 50, 58, 5); txt('FOR HIS SERVICE', 50, 65, 4.4); return; }
    line(50, 86, 66, 90, 1.6, WOOD); P(); E(50, 50, 36, 36); ink(CREAM); P(); E(50, 50, 26, 26); ink(CREAM, { vol: false }); P(); E(50, 50, 36, 36); g.save(); g.clip(); g.strokeStyle = c; g.lineWidth = 5; P(); E(50, 50, 31, 31); g.stroke(); g.restore();
    txt('WALL DRUG', 50, 44, 6, c); txt('S. DAK.', 50, 54, 5);
  };
  D.milkcan = (c, v) => {
    shadow(50, 90, 22);
    if (v === 1) { P(); R(28, 30, 44, 60, 4); ink(c); P(); m(60, 30); l(70, 14); l(74, 16); l(66, 30); ink(c, { vol: false }); tube(() => { m(34, 30); q(46, 18, 56, 30); }, 2, IRON); txt('KEROSENE', 50, 62, 5.5, CREAM); return; }
    lathe([[11, 12, 1], [11, 26], [22, 40], [22, 88, 1], [22, 90, 1]]); ink(c); P(); R(36, 8, 28, 6, 2); ink(dark(c, 0.15), { vol: false });
    [30, 70].forEach(x => tube(() => { m(x, 42); q(x + (x < 50 ? -10 : 10), 46, x, 52); }, 2, c)); line(28, 60, 72, 60, 1.4, dark(c, 0.3)); txt('10', 50, 74, 9, dark(c, 0.5));
  };
  D.skillet = (c, v) => {
    shadow(44, 82, 40); P(); E(40, 66, 34, 15); ink(c); P(); E(40, 62, 28, 10); ink(dark(c, 0.25), { vol: false });
    P(); m(70, 58); l(96, 48); q(99, 50, 96, 54); l(73, 66); ink(c, { vol: false }); if (v === 1) txt('8', 84, 53, 6, CREAM);
  };
  D.thermos = (c, v, it, f) => {
    shadow(50, 90, 16); lathe([[13, 20, 1], [15, 30], [15, 88, 1], [15, 90, 1]]); ink(c, { pat: v === 0 ? 'check' : null, pc: dark(c, 0.35) });
    P(); R(34, 12, 32, 10, 3); ink(dark(c, 0.3), { vol: false }); tube(() => { m(65, 40); q(76, 52, 65, 66); }, 2.4, INK); P(); R(38, 46, 24, 14, 1); ink(CREAM, { vol: false, w: 0.5 });
  };
  D.lunchpail = (c, v) => {
    shadow(50, 90, 30);
    if (v === 1) { tube(() => { m(38, 36); q(50, 24, 62, 36); }, 2.4, INK); P(); R(18, 36, 64, 52, 4); ink(c); P(); R(26, 44, 48, 34, 2); ink('#e8c98a', { vol: false, w: 0.7 }); beast('horse', 50, 74, 0.7, BASE.brown); P(); m(44, 54); l(56, 54); l(52, 50); l(48, 50); z(); ink(BASE.black, { vol: false, w: 0.5 }); return; }
    tube(() => { m(30, 46); q(50, 20, 70, 46); }, 2, BASE.silver); P(); m(18, 50); q(50, 30, 82, 50); l(82, 88); l(18, 88); z(); ink(c); line(18, 54, 82, 54, 1); [[30, 70], [70, 70]].forEach(p => { P(); R(p[0] - 4, p[1], 8, 4, 1); ink(BASE.silver, { vol: false, w: 0.6 }); });
  };
  D.birdcage = (c, v) => {
    shadow(50, 92, 26);
    if (v === 2) { line(50, 92, 50, 70, 2.4, c); line(36, 92, 64, 92, 2.4, c); }
    const top = v === 2 ? 14 : 18, bot = v === 2 ? 64 : 84, w = 26;
    g.strokeStyle = INK; g.lineWidth = LW * 0.8;
    for (let k = 0; k <= 8; k++) { const x = 50 - w + k * (w * 2 / 8), bend = (x - 50) * 0.5; P(); m(x, bot); l(x, top + 18); q(x, top + 4 - Math.abs(bend) * 0.2, 50, top); g.stroke(); }
    tube(() => { m(50 - w, bot); l(50 + w, bot); }, 2.2, c); tube(() => { m(50 - w, top + 30); l(50 + w, top + 30); }, 1.4, c);
    P(); R(50 - w - 3, bot, w * 2 + 6, 6, 2); ink(c); tube(() => { m(46, top); q(50, top - 10, 54, top); }, 1.6, c);
    line(36, bot - 16, 64, bot - 18, 1.6, WOOD);
  };
  D.trophy = (c, v) => {
    shadow(50, 90, 18);
    if (v === 1) { tube(() => { m(32, 34); q(12, 36, 22, 56); }, 3, c); tube(() => { m(68, 34); q(88, 36, 78, 56); }, 3, c); lathe([[22, 22, 1], [20, 44], [10, 60], [4, 68], [12, 82], [16, 88, 1], [16, 90, 1]]); ink(c); shine(40, 40, 3, 10, 0.6); return; }
    P(); R(28, 78, 44, 12, 1); ink(WOOD); P(); R(38, 82, 24, 5, 0); ink(BRASS, { vol: false, w: 0.5 });
    lathe([[5, 64, 1], [3, 70], [10, 78, 1]]); ink(c);
    P(); E(50, 30, 4, 4); ink(c); P(); m(46, 34); l(54, 34); l(56, 50); l(58, 62); l(53, 62); l(50, 52); l(47, 62); l(42, 62); l(44, 50); z(); ink(c); tube(() => { m(54, 38); l(62, 48); }, 2, c); P(); E(64, 52, 5, 5); ink(INK, { vol: false });
  };
  D.typewriter = (c) => {
    shadow(50, 90, 40); P(); m(14, 88); l(20, 56); l(80, 56); l(86, 88); z(); ink(c); P(); R(16, 38, 68, 18, 6); ink(c); P(); R(10, 34, 80, 8, 4); ink(dark(c, 0.2)); P(); E(10, 38, 4, 5); ink(c); P(); E(90, 38, 4, 5); ink(c);
    P(); m(30, 34); l(32, 18); l(68, 18); l(70, 34); z(); ink(CREAM, { vol: false }); g.strokeStyle = alpha(INK, 0.3); g.lineWidth = LW * 0.5; [23, 27, 31].forEach(y => { P(); m(36, y); l(64, y); g.stroke(); });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9 - r; k++) { P(); E(26 + r * 3 + k * 6, 64 + r * 7, 2.4, 2.2); ink(CREAM, { vol: false, w: 0.5 }); }
    P(); R(34, 82, 32, 3, 1.5); ink(CREAM, { vol: false, w: 0.5 });
  };
  function frame(x, y, w, h, fc, inner) {
    shadow(50, y + h + 4, w * 0.5);
    P(); R(x, y, w, h, 1); ink(fc, { pat: 'gilt' }); P(); R(x + 5, y + 5, w - 10, h - 10, 0); g.fillStyle = inner || '#d9cfb5'; g.fill(); stroke(0.7);
  }
  D.painting = (c, v, it, f) => {
    const sub = f.subj || ['barn', 'ship', 'dog', 'sign', 'punched'][v] || 'barn';
    if (sub === 'sign') { P(); R(10, 22, 80, 54, 2); ink(c); txt('DeKALB', 50, 64, 11, INK); P(); m(40, 46); q(50, 26, 60, 46); q(50, 40, 40, 46); ink('#6a9a4a', { vol: false }); P(); E(50, 46, 4, 9); ink(BASE.yellow, { vol: false }); [[26, 30], [74, 30], [26, 70], [74, 70]].forEach(p => { P(); E(p[0], p[1], 1.2, 1.2); g.fillStyle = INK; g.fill(); }); return; }
    if (sub === 'punched') { P(); R(16, 14, 68, 76, 2); ink(c); g.fillStyle = INK; for (let y = 28; y < 80; y += 16) for (let x = 30; x < 76; x += 20) { for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; P(); E(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 0.9, 0.9); g.fill(); P(); E(x + Math.cos(a + 0.63) * 3, y + Math.sin(a + 0.63) * 3, 0.7, 0.7); g.fill(); } } return; }
    frame(12, 18, 76, 62, sub === 'dog' ? WOOD : BRASS);
    g.save(); P(); R(17, 23, 66, 52, 0); g.clip();
    if (sub === 'ship') { g.fillStyle = '#9aa7a4'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#5d7385'; P(); m(17, 54); for (let x = 17; x <= 84; x += 8) q(x + 4, 46, x + 8, 54); l(84, 76); l(17, 76); z(); g.fill(); P(); m(36, 52); l(62, 52); l(58, 58); l(40, 58); z(); ink(BASE.brown, { vol: false, w: 0.6 }); line(48, 52, 48, 28, 0.8); P(); m(49, 30); l(60, 48); l(49, 48); z(); ink(CREAM, { vol: false, w: 0.6 }); P(); m(47, 32); l(38, 48); l(47, 48); z(); ink(CREAM, { vol: false, w: 0.6 }); }
    else if (sub === 'dog') { g.fillStyle = '#5a6e4f'; g.fillRect(0, 0, 100, 100); P(); E(50, 70, 30, 10); g.fillStyle = '#3f6b45'; g.fill(); [[34, 64, '#b98d5e'], [50, 60, '#8a6a4a'], [66, 64, '#e2d3b8']].forEach(d => { P(); E(d[0], d[1] - 8, 6, 5); ink(d[2], { vol: false, w: 0.6 }); P(); E(d[0], d[1], 7, 6); ink(d[2], { vol: false, w: 0.6 }); P(); E(d[0] - 2, d[1] - 9, 0.8, 0.8); g.fillStyle = INK; g.fill(); P(); E(d[0] + 2, d[1] - 9, 0.8, 0.8); g.fill(); }); [[40, 70], [56, 72]].forEach(p => { P(); R(p[0], p[1], 5, 7, 0.5); ink(CREAM, { vol: false, w: 0.4 }); }); }
    else { g.fillStyle = '#c9d4cf'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#8fa66d'; P(); m(17, 58); q(40, 50, 84, 60); l(84, 76); l(17, 76); z(); g.fill(); P(); m(36, 58); l(36, 42); l(48, 32); l(60, 42); l(60, 58); z(); ink(c, { vol: false, w: 0.6 }); P(); R(44, 48, 8, 10, 0); ink(dark(c, 0.4), { vol: false, w: 0.4 }); P(); m(60, 58); l(60, 46); l(70, 46); l(70, 58); z(); ink(light(c, 0.1), { vol: false, w: 0.5 }); P(); E(72, 32, 5, 5); g.fillStyle = '#f0d58a'; g.fill(); }
    g.restore(); P(); R(17, 23, 66, 52, 0); stroke(0.7);
  };
  function bustIn(cx, cy, s, skin, coat, hair) {
    P(); m(cx - 18 * s, cy + 22 * s); q(cx - 16 * s, cy + 6 * s, cx, cy + 6 * s); q(cx + 16 * s, cy + 6 * s, cx + 18 * s, cy + 22 * s); z(); g.fillStyle = coat; g.fill();
    P(); E(cx, cy - 4 * s, 8 * s, 10 * s); g.fillStyle = skin; g.fill(); P(); E(cx, cy - 11 * s, 9 * s, 5 * s, Math.PI, Math.PI * 2); g.fillStyle = hair; g.fill();
  }
  D.portrait = (c, v) => {
    shadow(50, 92, 30); P(); E(50, 52, 34, 40); ink(v === 1 ? BRASS : dark(WOOD, 0.3), { pat: 'gilt' }); P(); E(50, 52, 28, 34); g.fillStyle = v === 1 ? '#5b4a3a' : '#4a4640'; g.fill(); stroke(0.7);
    g.save(); P(); E(50, 52, 28, 34); g.clip(); bustIn(50, 56, 1.5, '#d8b496', v === 1 ? '#2a2420' : '#3a3044', '#3a2a20'); if (v === 1) { P(); m(42, 64); l(50, 74); l(58, 64); g.fillStyle = CREAM; g.fill(); line(42, 52, 58, 52, 1.2, '#7a5a40'); } g.restore();
  };
  D.photo = (c, v, it, f) => {
    const sub = f.subj || ['baby', 'two', 'group'][v] || 'two';
    shadow(50, 90, 30); P(); R(18, 16, 64, 72, 2); ink(sub === 'group' ? CREAM : BASE.silver); P(); R(24, 22, 52, 52, 0); g.fillStyle = '#b8aa8e'; g.fill(); stroke(0.6);
    g.save(); P(); R(24, 22, 52, 52, 0); g.clip(); g.fillStyle = '#d6cbb2'; g.fillRect(24, 22, 52, 26);
    if (sub === 'baby') { bustIn(50, 58, 1.4, '#e8cbb0', '#f1ebe0', '#c8a87a'); P(); m(46, 54); q(50, 51, 54, 54); stroke(0.7); }
    else if (sub === 'group') { g.fillStyle = '#8a7f6b'; g.fillRect(24, 22, 52, 30); line(50, 22, 50, 32, 4, '#6f6553'); P(); E(50, 30, 5, 5); g.fillStyle = '#e8e0cc'; g.fill(); for (let k = 0; k < 6; k++) bustIn(29 + k * 8.4, 64 - (k % 2) * 3, 0.62, '#d8c3a6', ['#3c3a36', '#5c4c6a', '#4a4030', '#3a4a5a', '#2c2c2c', '#5a4a3a'][k], '#4a3a2a'); }
    else bustIn(41, 60, 1.05, '#d8c3a6', '#2c2a28', '#3a2a20'), bustIn(60, 62, 0.95, '#dcc8ac', '#e9e1d0', '#5a4030');
    g.restore(); txt(sub === 'group' ? 'June 1951' : '', 50, 81, 5, INK, 'italic ');
  };
  D.mirror = (c, v, it) => {
    if (v === 1 || v === 4) {
      shadow(50, 90, 30);
      const hm = (cx, a) => { g.save(); g.translate(cx, 52); g.rotate(a); P(); R(-3, 10, 6, 34, 2); ink(c, { x0: -6, x1: 6 }); P(); E(0, -6, 15, 18); ink(c, { x0: -16, x1: 16 }); P(); E(0, -6, 11, 14); ink(v === 4 ? dark(c, 0.15) : '#c9d6d8', { vol: false }); if (v === 4) { g.strokeStyle = alpha(INK, 0.5); for (let y = -16; y < 6; y += 3) for (let x = -8; x <= 8; x += 3) { P(); m(x, y); l(x, y - 2); stroke(0.4); } } g.restore(); };
      hm(v === 4 ? 40 : 50, -0.25); if (v === 4) { g.save(); g.translate(66, 30); g.rotate(0.3); P(); R(-4, 0, 8, 54, 1); ink(c, { x0: -5, x1: 5 }); g.strokeStyle = INK; for (let y = 10; y < 52; y += 2.4) { P(); m(-4, y); l(-8, y); stroke(0.5); } g.restore(); }
      return;
    }
    if (v === 2) { shadow(50, 90, 40); [[14, 30, 22, 50], [36, 20, 28, 64], [64, 30, 22, 50]].forEach(r => { P(); R(r[0], r[1], r[2], r[3], 6); ink(c); P(); R(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6, 4); ink('#c9d6d8', { vol: false }); shine(r[0] + 8, r[1] + 16, 1.5, 8, 0.6); }); P(); R(10, 84, 80, 6, 1); ink(WOOD); return; }
    if (v === 3) { shadow(50, 92, 22); P(); R(28, 6, 44, 86, 2); ink(c, { pat: 'gilt' }); P(); m(28, 10); q(50, -2, 72, 10); ink(c); P(); R(33, 14, 34, 72, 1); ink('#c3d1d4', { vol: false }); shine(42, 40, 2, 16, 0.6); return; }
    shadow(50, 92, 28); P(); E(50, 50, 30, 40); ink(c, { pat: 'gilt' }); P(); E(50, 50, 24, 33); ink('#c3d1d4', { vol: false }); shine(40, 40, 3, 14, 0.6); P(); E(50, 50, 24, 33); g.save(); g.clip(); g.fillStyle = 'rgba(60,50,40,.25)'; P(); E(50, 50, 24, 33); g.lineWidth = 5; g.strokeStyle = 'rgba(80,70,60,.35)'; g.stroke(); g.restore();
  };
  D.umbrella = (c, v, it, f) => {
    if (v === 1) { shadow(50, 92, 30); line(50, 30, 50, 92, 1.4, WOOD); P(); m(14, 42); for (let k = 0; k < 6; k++) q(14 + k * 12 + 6, 50, 14 + (k + 1) * 12, 42); q(50, 4, 14, 42); z(); ink(CREAM, { pat: 'flower', pc: alpha(c === 'white' ? BASE.red : c, 0.8) }); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; [26, 38, 50, 62, 74].forEach(x => { P(); m(50, 14); q(x, 24, x, 46); g.stroke(); }); return; }
    shadow(54, 92, 12);
    g.save(); g.translate(50, 50); g.rotate(0.16); g.translate(-50, -50);
    line(50, 4, 50, 18, 1.2, BRASS); P(); m(50, 14); q(40, 40, 46, 78); l(50, 84); l(54, 78); q(60, 40, 50, 14); z(); ink(c);
    g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.6; P(); m(50, 16); q(46, 44, 50, 82); g.stroke(); P(); R(46, 56, 8, 4, 1); ink(dark(c, 0.3), { vol: false, w: 0.5 });
    tube(() => { m(50, 84); l(50, 90); q(50, 98, 42, 98); q(36, 98, 36, 92); }, 3, v === 2 ? '#c8b070' : WOOD);
    g.restore();
  };
  D.clock = (c, v, it, f) => {
    const wood = it.m === 'wood' ? (c === 'brown' ? WOOD : cc(c)) : cc(c);
    if (v === 1) { shadow(50, 94, 20); P(); m(24, 30); l(24, 52); q(28, 60, 36, 62); l(36, 86); l(50, 94); l(64, 86); l(64, 62); q(72, 60, 76, 52); l(76, 30); q(50, 2, 24, 30); z(); ink(wood); dial(50, 36, 20); P(); R(42, 66, 16, 18, 1); ink('#d9cfb5', { vol: false, w: 0.6 }); txt('SCHOOL', 50, 75, 4, INK); return; }
    if (v === 2) { shadow(50, 94, 20); P(); m(30, 14); l(50, 4); l(70, 14); l(70, 92); l(30, 92); z(); ink(wood); dial(50, 28, 14); P(); R(36, 46, 28, 40, 1); ink('rgba(215,228,225,.5)', { vol: false, w: 0.7 }); line(50, 46, 50, 76, 0.8, INK); P(); E(50, 78, 5, 5); ink(BRASS, { vol: false }); return; }
    if (v === 3) { // Kit-Cat
      P(); m(32, 30); l(30, 8); l(40, 20); l(60, 20); l(70, 8); l(68, 30); q(74, 44, 64, 50); l(64, 76); q(64, 82, 50, 82); q(36, 82, 36, 76); l(36, 50); q(26, 44, 32, 30); z(); ink(c);
      [42, 58].forEach(x => { P(); E(x, 32, 5, 4); ink(CREAM, { vol: false, w: 0.6 }); P(); E(x + 2, 32, 1.8, 2.4); g.fillStyle = INK; g.fill(); });
      P(); m(42, 42); q(50, 47, 58, 42); stroke(1, CREAM); P(); m(50, 39); l(48, 37); l(52, 37); z(); g.fillStyle = BASE.red; g.fill();
      dial(50, 62, 9); P(); m(48, 82); q(40, 94, 46, 98); l(50, 98); q(54, 94, 52, 82); ink(c, { vol: false }); tube(() => { m(64, 70); q(80, 78, 74, 92); }, 2, c); return;
    }
    if (v === 4) { shadow(50, 90, 34); P(); R(18, 30, 64, 56, 2); ink(c); P(); R(14, 82, 72, 8, 1); ink(c); P(); R(14, 26, 72, 6, 1); ink(c); [22, 74].forEach(x => { P(); R(x, 36, 4, 46, 1); ink(BRASS, { vol: false, w: 0.6 }); }); dial(50, 54, 16, { face: CREAM }); return; }
    if (v === 5) { shadow(50, 92, 22); P(); m(26, 30); q(30, 10, 50, 8); q(70, 10, 74, 30); l(74, 90); l(26, 90); z(); ink(WOOD); g.strokeStyle = alpha(INK, 0.6); g.lineWidth = LW * 0.6; [[34, 16], [50, 12], [66, 16]].forEach(p => { P(); E(p[0], p[1] + 4, 3, 3); g.stroke(); }); dial(50, 40, 14); P(); R(36, 60, 28, 24, 1); ink('rgba(215,228,225,.5)', { vol: false, w: 0.7 }); flower(50, 72, 4, BRASS); return; }
    if (v === 6) { shadow(50, 92, 20); P(); R(28, 10, 44, 6, 1); ink(WOOD); P(); R(28, 84, 44, 6, 1); ink(WOOD); [32, 68].forEach(x => line(x, 16, x, 84, 2.4, WOOD)); P(); m(36, 16); q(36, 40, 48, 50); q(36, 60, 36, 84); l(64, 84); q(64, 60, 52, 50); q(64, 40, 64, 16); z(); ink('rgba(220,232,230,.5)', { hatch: false }); P(); m(40, 84); q(50, 66, 60, 84); z(); g.fillStyle = '#d9b77a'; g.fill(); P(); m(42, 30); l(58, 30); q(52, 42, 50, 48); q(48, 42, 42, 30); g.fillStyle = '#d9b77a'; g.fill(); line(50, 48, 50, 76, 0.6, '#b08a50'); return; }
    if (v === 7) { shadow(50, 90, 30); P(); R(26, 74, 48, 16, 2); ink(c, { pat: 'gilt' }); P(); E(50, 50, 20, 20); ink(c); dial(50, 50, 14); [[24, 56], [76, 56]].forEach(p => { P(); E(p[0], p[1], 6, 7); ink('#e8c29a', { vol: false }); P(); E(p[0], p[1] - 10, 5, 5); ink('#e8c29a', { vol: false }); P(); m(p[0] - 4, p[1] - 4); q(p[0] + (p[0] < 50 ? -8 : 8), p[1] - 14, p[0], p[1] - 22); ink(CREAM, { vol: false, w: 0.5 }); }); return; }
    // tambour (camelback)
    shadow(50, 90, 38); P(); m(10, 86); l(10, 70); q(12, 56, 26, 52); q(36, 26, 50, 26); q(64, 26, 74, 52); q(88, 56, 90, 70); l(90, 86); z(); ink(wood); P(); R(8, 84, 84, 6, 1); ink(dark(wood, 0.2)); P(); E(50, 58, 17, 17); ink(BRASS, { vol: false }); dial(50, 58, 14);
  };
  D.alarm = (c, v) => {
    shadow(50, 90, 26); line(34, 78, 26, 90, 2.4, INK); line(66, 78, 74, 90, 2.4, INK);
    if (v === 0) { [[30, 22], [70, 22]].forEach(b => { P(); m(b[0] - 10, b[1] + 6); q(b[0] - 10, b[1] - 8, b[0], b[1] - 8); q(b[0] + 10, b[1] - 8, b[0] + 10, b[1] + 6); z(); ink(c, { x0: b[0] - 12, x1: b[0] + 12 }); }); line(50, 18, 50, 28, 1.6); line(42, 16, 58, 16, 2); }
    P(); E(50, 56, 28, 28); ink(c); dial(50, 56, 22, { hands: v === 1 ? '#5aa25a' : INK, h: v === 1 ? 6.75 : null, m: v === 1 ? 45 : null });
    if (v === 1) { P(); E(50, 26, 5, 4); ink(c, { vol: false }); }
  };
  D.watch = (c, v, it) => {
    if (v === 2) { shadow(50, 90, 40); P(); R(14, 52, 72, 36, 2); ink(WOOD); P(); R(18, 56, 64, 28, 1); ink('#3a3026', { vol: false }); [[28, 66], [44, 62], [60, 68], [74, 62], [36, 76], [56, 78], [70, 78]].forEach((p, i) => { P(); E(p[0], p[1], 7, 7); ink(i % 2 ? BASE.gold : BASE.silver, { vol: false, w: 0.6 }); dial(p[0], p[1], 5, { h: i * 1.7, m: (i * 23) % 60 }); }); P(); m(14, 52); l(20, 30); l(80, 30); l(86, 52); z(); ink(dark(WOOD, 0.1)); return; }
    shadow(50, 92, 24); g.strokeStyle = INK;
    tube(() => { m(50, 22); q(82, 18, 86, 50); q(88, 74, 72, 86); }, 1.2, c === 'gold' ? BRASS : BASE.silver);
    P(); E(50, 18, 5, 5); ink(c === 'gold' ? BRASS : BASE.silver, { vol: false }); P(); R(46, 20, 8, 6, 1); ink(c === 'gold' ? BRASS : BASE.silver, { vol: false });
    P(); E(50, 54, 28, 28); ink(c === 'gold' ? BRASS : BASE.silver);
    if (v === 1) { P(); E(50, 54, 22, 22); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; g.stroke(); txt('H.O.', 50, 55, 10, dark(BRASS, 0.5), 'italic 700 '); shine(40, 44, 4, 6, 0.5); }
    else { dial(50, 54, 22); if (it.t.words) txt('RAILROAD', 50, 66, 3.6); }
  };
  D.cuckoo = (c) => {
    shadow(50, 94, 20); P(); m(20, 34); l(50, 10); l(80, 34); l(74, 36); l(74, 76); l(26, 76); l(26, 36); z(); ink(WOOD);
    P(); m(14, 36); l(50, 6); l(86, 36); l(80, 38); l(50, 14); l(20, 38); z(); ink(dark(WOOD, 0.35)); dial(50, 52, 13);
    P(); R(44, 22, 12, 10, 1); ink('#2c2218', { vol: false }); beast('rooster', 52, 32, 0.24, BASE.yellow);
    [[40, 92], [60, 86]].forEach(p => { line(p[0], 76, p[0], p[1] - 10, 0.6); P(); m(p[0] - 3, p[1] - 10); l(p[0] + 3, p[1] - 10); l(p[0] + 2, p[1]); l(p[0] - 2, p[1]); z(); ink(BRASS, { vol: false, w: 0.6 }); });
    [[30, 64], [70, 64]].forEach(p => { P(); m(p[0], p[1] + 8); q(p[0] - 6, p[1], p[0], p[1] - 6); q(p[0] + 6, p[1], p[0], p[1] + 8); ink('#6c8a4a', { vol: false, w: 0.6 }); });
  };
  D.metronome = (c) => {
    shadow(50, 92, 22); P(); m(38, 10); l(62, 10); l(76, 90); l(24, 90); z(); ink(WOOD); P(); m(42, 18); l(58, 18); l(64, 68); l(36, 68); z(); ink(CREAM, { vol: false, w: 0.6 });
    g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.5; for (let y = 22; y < 66; y += 4) { P(); m(47, y); l(53, y); g.stroke(); }
    g.save(); g.translate(50, 70); g.rotate(0.38); line(0, 0, 0, -58, 1.4, BASE.silver); P(); R(-4, -44, 8, 8, 1); ink(BRASS, { vol: false }); g.restore(); P(); R(30, 70, 40, 20, 1); ink(dark(WOOD, 0.15), { vol: false });
  };
  D.musicbox = (c, v) => {
    shadow(50, 90, 36);
    P(); m(14, 52); l(20, 20); l(80, 20); l(86, 52); z(); ink(v === 1 ? '#d9a0a8' : WOOD); if (v === 0) { P(); E(50, 36, 12, 6); ink(BRASS, { vol: false, w: 0.6 }); flower(50, 36, 3, '#e8d6a8'); }
    P(); R(14, 52, 72, 36, 2); ink(v === 1 ? '#d9a0a8' : WOOD);
    if (v === 1) { line(50, 20, 50, 4, 0.8); P(); E(50, 8, 4, 4); ink('#f2d0d4', { vol: false, w: 0.6 }); P(); E(50, 2, 2, 2); ink('#e8cbb0', { vol: false, w: 0.6 }); }
    else { P(); R(22, 58, 56, 14, 1); ink('#3a3026', { vol: false }); P(); R(26, 60, 34, 10, 4); ink(BRASS, { vol: false, w: 0.6 }); g.fillStyle = INK; for (let x = 29; x < 58; x += 3) { P(); E(x, 62 + (x % 7) * 0.8, 0.5, 0.5); g.fill(); } P(); R(62, 60, 12, 10, 0); ink(BASE.silver, { vol: false, w: 0.5 }); }
    P(); E(50, 80, 3, 2); ink(BRASS, { vol: false, w: 0.6 });
  };
  D.radio = (c, v, it) => {
    const col = it.m === 'wood' ? WOOD : cc(c);
    if (v === 0) { shadow(50, 90, 30); P(); m(20, 90); l(20, 44); q(22, 10, 50, 10); q(78, 10, 80, 44); l(80, 90); z(); ink(col); P(); m(30, 64); l(30, 44); q(32, 22, 50, 22); q(68, 22, 70, 44); l(70, 64); z(); ink('#c9b48a', { vol: false }); g.strokeStyle = dark(col, 0.2); g.lineWidth = LW * 1.4; [40, 50, 60].forEach(x => { P(); m(x, 26 + Math.abs(x - 50) * 0.3); l(x, 64); g.stroke(); }); P(); R(40, 70, 20, 8, 2); ink(CREAM, { vol: false, w: 0.6 }); [32, 68].forEach(x => { P(); E(x, 80, 4, 4); ink(dark(col, 0.3), { vol: false }); }); return; }
    if (v === 1) { shadow(50, 90, 22); P(); R(28, 22, 44, 66, 6); ink(col); P(); R(32, 28, 36, 30, 3); ink(BASE.silver, { vol: false }); g.fillStyle = INK; for (let y = 32; y < 56; y += 4) for (let x = 36; x < 66; x += 4) { P(); E(x, y, 0.8, 0.8); g.fill(); } P(); E(50, 72, 10, 10); ink(CREAM, { vol: false }); dial(50, 72, 7, { h: 1, m: 50 }); return; }
    if (v === 3) { shadow(50, 92, 30); P(); R(22, 8, 56, 84, 4); ink(col); P(); R(30, 40, 40, 34, 2); ink('#c9b48a', { vol: false }); g.strokeStyle = dark(col, 0.2); g.lineWidth = LW * 1.4; for (let x = 34; x < 68; x += 6) { P(); m(x, 40); l(x, 74); g.stroke(); } P(); E(50, 24, 12, 7, Math.PI, 0); ink(CREAM, { vol: false }); [34, 66].forEach(x => { P(); E(x, 32, 3, 3); ink(dark(col, 0.3), { vol: false }); }); line(26, 92, 26, 96, 3); line(74, 92, 74, 96, 3); return; }
    shadow(50, 90, 40); P(); R(10, 34, 80, 54, 3); ink(col); P(); R(16, 40, 40, 30, 2); ink(dark(col, 0.25), { vol: false }); g.strokeStyle = alpha(CREAM, 0.6); for (let y = 44; y < 68; y += 4) { P(); m(18, y); l(54, y); stroke(0.4, alpha(CREAM, 0.6)); } P(); R(60, 40, 24, 12, 1); ink(CREAM, { vol: false, w: 0.6 }); line(64, 46, 80, 46, 0.4); [64, 78].forEach(x => { P(); E(x, 64, 5, 5); ink(BASE.silver, { vol: false }); }); line(80, 34, 92, 10, 1.2, BASE.silver);
    if (it.t.words) txt(it.h === 1 ? 'SHORTWAVE' : 'ZENITH', 34, 78, 5, CREAM);
  };
  D.phone = (c, v) => {
    if (v === 1) { shadow(50, 92, 22); P(); R(28, 20, 44, 62, 6); ink(cc(c)); P(); E(50, 58, 14, 14); ink(CREAM, { vol: false }); for (let k = 0; k < 10; k++) { const a = -1 + k * 0.47; P(); E(50 + Math.cos(a) * 9.5, 58 + Math.sin(a) * 9.5, 2, 2); ink(cc(c), { vol: false, w: 0.5 }); } P(); m(26, 16); q(22, 34, 30, 40); l(36, 40); q(30, 30, 36, 16); z(); ink(cc(c)); g.strokeStyle = INK; P(); m(28, 40); for (let k = 0; k < 8; k++) q(20 + (k % 2) * 10, 46 + k * 5, 26, 48 + k * 5); stroke(0.8); return; }
    shadow(50, 92, 22); lathe([[5, 20, 1], [4, 30], [4, 76], [18, 86, 1], [18, 90, 1]]); ink(cc(c)); P(); E(50, 18, 10, 6); ink(BRASS); P(); E(50, 18, 6, 3); ink(INK, { vol: false });
    line(54, 40, 70, 40, 1.4, BRASS); tube(() => { m(70, 30); l(70, 54); }, 2.4, cc(c)); P(); E(70, 28, 5, 3); ink(cc(c), { vol: false }); P(); E(70, 58, 4, 5); ink(cc(c), { vol: false });
  };
  D.camera = (c, v) => {
    if (v === 1) { shadow(50, 90, 36); P(); R(14, 40, 26, 46, 2); ink(cc(c)); P(); m(40, 46); l(64, 38); l(64, 86); l(40, 80); z(); ink('#3a302a'); g.strokeStyle = alpha(CREAM, 0.4); for (let x = 44; x < 64; x += 4) { P(); m(x, 45 - (x - 40) * 0.3); l(x, 81 + (x - 40) * 0.2); stroke(0.4, alpha(CREAM, 0.4)); } P(); R(64, 40, 18, 44, 2); ink(BASE.silver); P(); E(73, 62, 6, 6); ink('#2a2a30', { vol: false }); shine(71, 60, 1.5, 1.5, 0.7); return; }
    shadow(50, 90, 30); P(); R(24, 30, 52, 58, 3); ink(cc(c)); P(); E(50, 60, 12, 12); ink(BASE.silver, { vol: false }); P(); E(50, 60, 7, 7); ink('#2a2a30', { vol: false }); shine(47, 57, 2, 2, 0.7); P(); R(30, 34, 10, 7, 1); ink('#9ab', { vol: false, w: 0.5 }); tube(() => { m(40, 30); q(50, 20, 60, 30); }, 2, INK);
  };
  D.globe = (c, v) => {
    shadow(50, 92, 22);
    if (v === 1) { line(30, 92, 44, 70, 3, WOOD); line(70, 92, 56, 70, 3, WOOD); line(50, 92, 50, 70, 3, WOOD); } else { P(); R(36, 84, 28, 6, 2); ink(WOOD); line(50, 84, 50, 74, 3, WOOD); }
    P(); E(50, 42, 30, 30); ink('#8fb0bb'); g.save(); P(); E(50, 42, 30, 30); g.clip(); g.fillStyle = '#c7b77d';
    [[38, 30, 10, 8], [58, 40, 8, 12], [44, 54, 9, 6], [68, 26, 6, 5], [30, 48, 5, 7]].forEach(b => { P(); E(b[0], b[1], b[2], b[3]); g.fill(); g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.4; g.stroke(); });
    g.strokeStyle = alpha(INK, 0.3); g.lineWidth = LW * 0.4; P(); E(50, 42, 12, 30); g.stroke(); P(); m(20, 42); l(80, 42); g.stroke(); g.restore();
    P(); E(50, 42, 34, 34, -2.6, 0.5); stroke(2.2, BRASS);
  };
  D.book = (c, v, it, f) => {
    const col = cc(c) || WOOD;
    if (v === 0 || v === 2 || v === 3) { // lying flat, seen at a slant
      shadow(50, 88, 40); P(); m(12, 60); l(56, 44); l(90, 56); l(46, 76); z(); ink(col); P(); m(12, 60); l(46, 76); l(46, 84); l(12, 68); z(); ink(dark(col, 0.2)); P(); m(46, 76); l(90, 56); l(90, 64); l(46, 84); z(); ink(CREAM, { vol: false });
      g.strokeStyle = alpha(INK, 0.3); g.lineWidth = LW * 0.4; for (let k = 1; k < 4; k++) { P(); m(46, 76 + k * 2); l(90, 56 + k * 2); g.stroke(); }
      if (v === 2) { P(); E(50, 58, 8, 5); g.fillStyle = BASE.red; g.fill(); } if (v === 0) { P(); E(52, 58, 9, 5); ink('#8fb0bb', { vol: false, w: 0.5 }); } if (v === 3) { P(); m(30, 58); l(52, 50); l(66, 56); l(44, 64); z(); ink('#d9cfb5', { vol: false, w: 0.5 }); }
      return;
    }
    // standing, a little turned
    shadow(50, 92, 30); P(); m(26, 14); l(70, 10); l(74, 86); l(30, 92); z(); ink(col); P(); m(26, 14); l(18, 18); l(22, 94); l(30, 92); z(); ink(dark(col, 0.25));
    g.strokeStyle = BRASS; g.lineWidth = LW * 0.8; [26, 80].forEach(y => { P(); m(19, y + 3); l(29, y); g.stroke(); });
    if (v === 1) { P(); R(66, 42, 10, 10, 1); ink(BRASS, { vol: false }); txt('HOLY', 50, 36, 7, BRASS); txt('BIBLE', 50, 46, 7, BRASS); }
    else if (v === 4) { P(); R(38, 26, 24, 14, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('LEDGER', 50, 33, 4.6); }
    else if (v === 5) { P(); R(36, 30, 28, 16, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('MINUTES', 50, 38, 4.4); }
    else if (v === 6) { flower(48, 44, 7, '#b7a0c8'); line(48, 50, 50, 70, 0.8, '#5c7a45'); }
    else if (v === 7) { P(); R(68, 44, 8, 12, 1); ink(BRASS, { vol: false }); txt('1952', 48, 34, 6, BRASS); }
    else if (v === 8) { P(); R(36, 26, 28, 14, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('TOWER', 50, 33, 4.4); }
  };
  D.sheet = (c, v, it) => {
    shadow(50, 90, 36);
    const page = (x, y, a, col) => { g.save(); g.translate(x, y); g.rotate(a); P(); R(-24, -32, 48, 64, 1); ink(col, { vol: false }); g.strokeStyle = alpha(INK, 0.45); g.lineWidth = LW * 0.35; for (let s = 0; s < 4; s++) for (let k = 0; k < 5; k++) { P(); m(-18, -18 + s * 12 + k * 1.6); l(18, -18 + s * 12 + k * 1.6); g.stroke(); } g.fillStyle = INK; for (let k = 0; k < 7; k++) { P(); E(-14 + k * 5, -16 + ((k * 3) % 5) * 1.6 + 12 * (k % 3), 1.2, 0.9); g.fill(); } g.restore(); };
    if (v === 1) { page(50, 56, -0.05, '#f3ecda'); txt('Ten Past Four', 50, 26, 5, INK, 'italic 700 '); return; }
    page(44, 60, -0.12, cc(c)); page(52, 56, 0.04, light(cc(c), 0.4)); txt('To a Wild Rose', 52, 30, 4.4, INK, 'italic 700 ');
  };
  D.letters = (c, v, it) => {
    shadow(50, 88, 36);
    const env = (x, y, a, col) => { g.save(); g.translate(x, y); g.rotate(a); P(); R(-26, -16, 52, 32, 1); ink(col, { vol: false }); P(); m(-26, -16); l(0, 2); l(26, -16); stroke(0.6); g.restore(); };
    if (v === 0 || v === 1) {
      if (v === 0) { env(48, 66, -0.08, '#eadfc8'); env(52, 58, 0.06, '#f1e6cf'); env(50, 50, -0.03, light(cc(c), 0.4)); line(50, 30, 50, 80, 2, BASE.red); P(); m(46, 34); q(38, 24, 50, 32); q(62, 24, 54, 34); stroke(1.4, BASE.red); return; }
      env(50, 60, -0.04, '#f1e6cf'); P(); R(66, 46, 9, 10, 0); ink(BASE.red, { vol: false, w: 0.5 }); g.strokeStyle = alpha(INK, 0.6); g.lineWidth = LW * 0.5; [56, 61, 66].forEach(y => { P(); m(36, y); l(60, y); g.stroke(); });
      if (it.story) { P(); E(50, 70, 4, 4); g.fillStyle = BASE.red; g.fill(); } return;
    }
    if (v === 2) { [[44, 60, -0.2], [52, 56, 0.1], [50, 52, 0]].forEach(p => { g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); P(); R(-24, -12, 48, 24, 1); ink(CREAM, { vol: false }); txt('MRS. HAROLD J. HUME', 0, 0, 3.6, INK, 'italic 700 '); g.restore(); }); return; }
    if (v === 5) { P(); m(22, 50); l(50, 34); l(80, 50); l(52, 68); z(); ink('#f6f2ea', { vol: false }); g.strokeStyle = alpha(BASE.blue, 0.5); P(); m(26, 50); l(50, 37); l(76, 50); l(52, 65); z(); stroke(0.6, alpha(BASE.blue, 0.6)); txt('L.P.', 52, 52, 7, BASE.blue, 'italic 700 '); return; }
    if (v === 6) { P(); R(16, 40, 60, 40, 1); ink('#4a6e9a', { vol: false }); g.strokeStyle = alpha('#fff', 0.7); P(); E(46, 58, 10, 10); stroke(0.6, alpha('#fff', 0.7)); P(); m(46, 48); l(46, 76); stroke(0.6, alpha('#fff', 0.7)); P(); R(26, 46, 40, 28, 0); stroke(0.4, alpha('#fff', 0.6)); P(); E(78, 60, 8, 20); ink('#3e5f88', { vol: false }); return; }
    if (v === 7) { P(); R(16, 24, 68, 64, 0); ink('#e8e0cc', { vol: false }); txt('HATCH BEND HERALD', 50, 31, 5.2); line(20, 35, 80, 35, 0.5); txt('CLOCK FUND MISSING', 50, 42, 5.6, INK); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.4; for (let y = 50; y < 84; y += 3) { P(); m(20, y); l(48, y); g.stroke(); P(); m(52, y); l(80, y); g.stroke(); } return; }
    // v3 a stack of papers with a band; v4 a program
    if (v === 8) { P(); R(16, 22, 68, 62, 1); ink('#efe3c0', { vol: false }); g.strokeStyle = BRASS; g.lineWidth = LW * 1.4; g.strokeRect(20, 26, 60, 54); txt('CERTIFICATE', 50, 34, 5.4); txt('OF BIRTH', 50, 41, 4.4); txt('Cora Ploog', 50, 52, 6, INK, 'italic 700 '); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.4; [60, 64, 68].forEach(y => { P(); m(28, y); l(72, y); g.stroke(); }); P(); E(68, 74, 6, 6); ink(BASE.red, { vol: false, w: 0.6 }); return; }
    if (v === 9) { env(50, 58, -0.05, '#f4ead4'); txt('For the', 46, 52, 5.4, INK, 'italic 700 '); txt('Dolan girl', 50, 60, 6, INK, 'italic 700 '); return; }
    if (v === 4) { P(); R(26, 20, 48, 66, 1); ink(cc(c), { vol: false }); txt('RECITAL', 50, 32, 6, CREAM); txt('June 1952', 50, 40, 4.4, CREAM, 'italic 700 '); g.strokeStyle = alpha(CREAM, 0.7); for (let y = 50; y < 80; y += 5) { P(); m(32, y); l(68, y); stroke(0.4, alpha(CREAM, 0.7)); } line(32, 60, 66, 60, 1.2, BASE.red); return; }
    [[46, 62, -0.1], [52, 58, 0.08], [50, 54, -0.02]].forEach(p => { g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); P(); R(-24, -18, 48, 36, 1); ink(light(cc(c), 0.5), { vol: false }); g.restore(); });
    g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.4; [46, 50, 54].forEach(y => { P(); m(32, y); l(66, y); g.stroke(); }); line(44, 36, 44, 72, 2.2, '#c9765a');
  };
  D.hat = (c, v, it, f) => {
    const col = cc(c);
    if (v === 5) { shadow(50, 92, 30); P(); m(30, 16); l(22, 30); l(18, 90); l(82, 90); l(78, 30); l(70, 16); l(58, 22); l(50, 40); l(42, 22); z(); ink(col); P(); m(42, 22); l(50, 40); l(58, 22); l(50, 18); z(); ink(CREAM, { vol: false }); [56, 66, 76].forEach(y => { P(); E(52, y, 1.4, 1.4); g.fillStyle = INK; g.fill(); }); P(); R(28, 58, 12, 3, 1); stroke(0.6); return; }
    shadow(50, 84, 36);
    if (v === 0) { P(); m(14, 76); q(50, 90, 86, 76); q(84, 70, 74, 72); q(76, 30, 50, 28); q(24, 30, 26, 72); q(16, 70, 14, 76); z(); ink(col); line(27, 66, 73, 66, 3, dark(col, 0.4)); return; }
    if (v === 1) { P(); m(12, 70); q(50, 84, 88, 70); q(80, 60, 72, 62); q(72, 34, 50, 34); q(28, 34, 28, 62); q(20, 60, 12, 70); z(); ink(col); line(29, 58, 71, 58, 3, BASE.blue); [36, 46, 58].forEach((x, i) => flower(x, 52 - i % 2 * 3, 4, ['#e28a8a', '#ffffff', '#b7a0c8'][i])); return; }
    if (v === 2) { lathe([[15, 34, 1], [20, 80, 1]]); ink(col); P(); E(50, 34, 15, 4); ink(dark(col, 0.2), { vol: false }); line(50, 32, 66, 40, 1.4, INK); P(); m(66, 40); l(62, 62); l(70, 62); z(); ink('#2c2a28', { vol: false }); txt('211', 50, 60, 9, BRASS); return; }
    if (v === 3) { P(); R(28, 40, 44, 26, 6); ink(col); line(30, 52, 70, 52, 2, dark(col, 0.3)); P(); E(50, 46, 22, 5); ink(light(col, 0.15), { vol: false }); g.strokeStyle = alpha(INK, 0.5); g.lineWidth = LW * 0.4; for (let x = 20; x < 82; x += 3) { P(); m(x, 60); l(x + 6, 84); g.stroke(); } P(); m(18, 60); q(50, 56, 82, 60); l(86, 86); q(50, 90, 14, 86); z(); g.fillStyle = alpha(INK, 0.06); g.fill(); return; }
    // cap
    P(); m(24, 66); q(24, 34, 50, 34); q(76, 34, 76, 66); z(); ink(col); P(); m(60, 62); q(84, 60, 92, 70); q(76, 74, 60, 70); z(); ink(dark(col, 0.25)); P(); R(36, 48, 28, 8, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('COUNTY', 50, 52.5, 4.4);
  };
  D.boots = (c, v) => {
    const col = cc(c);
    const boot = (x, s, tall) => { g.save(); g.translate(x, 0); P(); m(-10 * s, 90 - tall); l(-10 * s, 74); q(-12 * s, 86, -6 * s, 90); l(24 * s, 90); q(28 * s, 82, 16 * s, 78); l(6 * s, 72); l(8 * s, 90 - tall); z(); ink(col, { x0: -14, x1: 26 }); line(-10 * s, 90 - tall + 4, 8 * s, 90 - tall + 4, 1.4, dark(col, 0.35)); if (v === 0) { P(); m(-4, 90 - tall + 12); q(2, 90 - tall + 24, -4, 70); stroke(0.6); } g.restore(); };
    shadow(50, 91, 40); boot(26, 1, v === 0 ? 58 : v === 1 ? 40 : 36); boot(56, 1, v === 0 ? 54 : v === 1 ? 36 : 34);
  };
  D.gloves = (c, v) => {
    const col = cc(c), len = v === 1 ? 50 : 22;
    const glove = (x, a) => { g.save(); g.translate(x, 50); g.rotate(a); P(); m(-8, len * 0.5 + 10); l(-9, -6); q(-14, -10, -12, -16); l(-8, -12); l(-8, -30); q(-6, -34, -4, -30); l(-3, -14); l(-2, -34); q(0, -38, 2, -34); l(2, -14); l(4, -32); q(6, -35, 8, -31); l(7, -12); l(10, -24); q(12, -27, 13, -22); l(10, -4); l(9, len * 0.5 + 10); z(); ink(col, { x0: -14, x1: 14 }); g.restore(); };
    shadow(50, 90, 34); glove(38, -0.2); glove(62, 0.25);
  };
  D.doll = (c, v) => {
    shadow(50, 92, 22);
    if (v === 2) { line(50, 74, 50, 90, 2.4, WOOD); line(36, 92, 64, 92, 2.4, WOOD); lathe([[8, 12, 1], [16, 20], [20, 32], [14, 48], [20, 62], [22, 74, 1]]); ink(CREAM, { pat: 'stripe', pc: alpha(INK, 0.06) }); line(50, 4, 50, 12, 2, WOOD); return; }
    const skin = v === 0 ? '#f3e6da' : '#e8c9a0', dress = cc(c);
    P(); m(30, 88); l(38, 46); l(62, 46); l(70, 88); z(); ink(dress, { pat: v === 1 ? 'dots' : null, pc: CREAM });
    [[38, 50, 26, 62], [62, 50, 74, 62]].forEach(a => tube(() => { m(a[0], a[1]); l(a[2], a[3]); }, 4, skin));
    P(); E(50, 30, 14, 15); ink(skin, { x0: 34, x1: 66 });
    if (v === 0) { P(); m(36, 26); q(38, 12, 50, 14); q(62, 12, 64, 26); q(56, 20, 50, 20); q(42, 20, 36, 26); ink('#2e2620', { vol: false }); [44, 56].forEach(x => { P(); E(x, 30, 2, 2.2); g.fillStyle = '#4a6a8a'; g.fill(); }); P(); E(50, 37, 2, 1.2); g.fillStyle = BASE.red; g.fill(); [41, 59].forEach(x => { P(); E(x, 35, 2.4, 1.6); g.fillStyle = 'rgba(220,120,110,.35)'; g.fill(); }); }
    else { P(); m(34, 24); q(36, 10, 50, 12); q(64, 10, 66, 24); ink('#c9642e', { vol: false }); for (let k = 0; k < 6; k++) line(36 + k * 6, 20, 34 + k * 6.4, 30, 1.6, '#c9642e'); P(); E(44, 30, 2, 2); g.fillStyle = INK; g.fill(); P(); E(56, 30, 2, 2); g.fillStyle = BASE.blue; g.fill(); P(); m(45, 37); q(50, 40, 55, 37); stroke(0.8); }
  };
  D.bear = (c, v) => {
    const col = v === 1 ? BASE.blue : '#a8784a';
    shadow(50, 92, 26); P(); E(50, 66, 18, 20); ink(col); [[34, 88], [66, 88]].forEach(p => { P(); E(p[0], p[1] - 4, 8, 6); ink(col, { vol: false }); });
    [[30, 58], [70, 58]].forEach(p => { P(); E(p[0], p[1], 6, 10); ink(col, { vol: false }); });
    P(); E(50, 34, 16, 14); ink(col); P(); E(v === 0 ? 36 : 37, 22, 6, 6); ink(col, { vol: false }); if (v !== 0) { P(); E(63, 22, 6, 6); ink(col, { vol: false }); } else { P(); E(63, 23, 3, 4); ink(dark(col, 0.2), { vol: false }); }
    P(); E(50, 39, 7, 5); ink(light(col, 0.4), { vol: false }); P(); E(50, 37, 2.4, 1.6); g.fillStyle = INK; g.fill(); [44, 56].forEach(x => { P(); E(x, 31, 1.6, 1.6); g.fillStyle = INK; g.fill(); });
    if (v === 1) { g.strokeStyle = alpha(CREAM, 0.8); g.setLineDash([1.5, 1.5]); P(); m(50, 48); l(50, 84); stroke(0.5, alpha(CREAM, 0.8)); g.setLineDash([]); }
  };
  D.tintoy = (c, v) => {
    const col = cc(c);
    if (v === 1) { shadow(50, 86, 40); P(); m(10, 76); l(14, 60); l(30, 56); l(40, 42); l(66, 42); l(76, 56); l(90, 60); l(90, 76); z(); ink(col); P(); m(42, 46); l(50, 46); l(50, 56); l(34, 56); z(); ink('#c9d6d8', { vol: false, w: 0.6 }); P(); m(54, 46); l(64, 46); l(70, 56); l(54, 56); z(); ink('#c9d6d8', { vol: false, w: 0.6 }); [[28, 78], [72, 78]].forEach(p => { P(); E(p[0], p[1], 9, 9); ink(INK, { vol: false }); P(); E(p[0], p[1], 4, 4); ink(BASE.silver, { vol: false }); }); P(); E(90, 66, 2, 3); g.fillStyle = '#f6d36a'; g.fill(); return; }
    if (v === 2) { shadow(50, 88, 24); P(); m(50, 88); q(16, 62, 24, 44); q(50, 34, 76, 44); q(84, 62, 50, 88); ink(col, { pat: 'stripe', pc: BASE.red }); line(50, 40, 50, 16, 2.4, WOOD); P(); E(50, 44, 26, 6); ink(light(col, 0.2), { vol: false }); return; }
    shadow(50, 92, 24); P(); R(34, 40, 32, 34, 2); ink(col); P(); R(38, 14, 24, 22, 2); ink(col); line(50, 14, 50, 6, 1); P(); E(50, 5, 2, 2); ink(BASE.red, { vol: false });
    P(); R(41, 20, 18, 8, 1); ink('#2a2a30', { vol: false }); [45, 55].forEach(x => { P(); E(x, 24, 2, 2); g.fillStyle = '#f6d36a'; g.fill(); }); for (let x = 42; x < 60; x += 3) line(x, 31, x, 34, 0.6);
    [[28, 44, 22, 64], [72, 44, 78, 64]].forEach(a => tube(() => { m(a[0], a[1]); l(a[2], a[3]); }, 5, col)); [[40, 74], [60, 74]].forEach(p => { P(); R(p[0] - 5, p[1], 10, 16, 1); ink(dark(col, 0.1)); });
    [[44, 48], [52, 48], [44, 56]].forEach((p, i) => { P(); E(p[0], p[1], 2, 2); g.fillStyle = [BASE.red, BASE.yellow, BASE.blue][i]; g.fill(); });
  };
  D.figurine = (c, v, it, f) => {
    const sp = f.subj || 'dog', col = cc(c);
    if (sp === 'horse' && v === 0 && it.t.toy) { // rocking horse
      shadow(50, 90, 36); P(); m(12, 82); q(50, 98, 88, 82); q(50, 92, 12, 82); ink(dark(WOOD, 0.1)); line(32, 70, 30, 86, 2.2, WOOD); line(68, 70, 70, 86, 2.2, WOOD); beast('horse', 50, 74, 1.5, col); return;
    }
    if (sp === 'horse' && v === 1 && it.m === 'wood') { // Dala horse
      shadow(50, 90, 28); P(); m(26, 90); l(26, 60); l(22, 52); q(24, 46, 34, 46); l(60, 46); l(62, 30); l(56, 24); l(60, 18); l(72, 22); l(80, 30); l(76, 34); l(70, 34); l(70, 46); q(78, 50, 76, 60); l(76, 90); l(68, 90); l(66, 64); l(36, 64); l(34, 90); z(); ink(col);
      g.strokeStyle = CREAM; g.lineWidth = LW * 0.8; P(); m(34, 52); q(44, 58, 54, 52); stroke(0.8, CREAM); P(); m(58, 50); q(64, 44, 62, 36); stroke(0.8, CREAM); [38, 46, 54].forEach(x => { P(); E(x, 56, 1.4, 1.4); g.fillStyle = BASE.yellow; g.fill(); }); P(); R(28, 46, 36, 4, 1); ink(BASE.blue, { vol: false, w: 0.5 }); return;
    }
    if (sp === 'bust') { shadow(50, 92, 24); beast('bust', 50, 92, 2, col); return; }
    if (sp === 'snake') { shadow(50, 92, 20); P(); E(50, 86, 16, 5); ink(alpha(GLASSC, 0.8)); beast('snake', 50, 84, 1.6, BASE.silver); return; }
    if (it.t.pair) { shadow(50, 92, 40); [[30, -1], [70, 1]].forEach(p => { g.save(); g.translate(p[0], 0); g.scale(-p[1], 1); g.translate(-p[0], 0); P(); R(p[0] - 14, 86, 28, 6, 1); ink(sp === 'owl' ? dark(WOOD, 0.2) : light(col, 0.3)); beast(sp, p[0], 86, 1.2, col); g.restore(); }); return; }
    shadow(50, 92, 28); P(); R(30, 86, 40, 6, 1); ink(sp === 'fish' ? WOOD : light(col, 0.2)); beast(sp, 50, sp === 'fish' ? 72 : 86, sp === 'swan' ? 1.4 : 1.9, col); if (sp === 'fish') { line(50, 86, 50, 72, 1); }
  };
  D.chair = (c, v, it) => {
    const col = it.m === 'wood' ? (c === 'brown' ? WOOD : cc(c)) : cc(c);
    if (v === 6) { P(); R(24, 4, 52, 88, 1); ink(WOOD); [[30, 10], [30, 50]].forEach(p => { P(); R(p[0], p[1], 40, 34, 1); ink(dark(WOOD, 0.1), { vol: false }); }); P(); E(68, 48, 3, 3); ink(BRASS, { vol: false }); txt('H.O. B.K. L.P.', 50, 30, 4.4, dark(WOOD, 0.5)); txt('R.V. C.H. A.L.', 50, 37, 4.4, dark(WOOD, 0.5)); return; }
    shadow(50, 92, 30);
    if (v === 3) { P(); E(50, 34, 22, 6); ink(col); lathe([[20, 34, 1], [20, 40, 1]]); ink(col); line(50, 40, 50, 66, 3, BASE.silver); [[34, 90], [50, 92], [66, 90]].forEach(p => tube(() => { m(50, 64); q(p[0], 66, p[0], p[1]); }, 2.6, col)); return; }
    if (v === 5) { P(); m(20, 90); l(20, 50); q(18, 26, 40, 28); q(60, 30, 56, 50); l(80, 50); l(80, 90); z(); ink(col); P(); m(20, 52); q(40, 40, 56, 52); stroke(0.6); txt('', 0, 0, 1); return; }
    if (v === 4) { [34, 66].forEach(x => line(x, 30, x - 2, 76, 2, col)); P(); m(26, 84); q(50, 96, 82, 84); stroke(2.6, col); P(); m(26, 84); q(50, 96, 82, 84); stroke(0.6); for (let y = 30; y < 54; y += 6) line(34, y, 66, y, 1.4, col); P(); m(28, 58); l(72, 58); l(76, 66); l(24, 66); z(); ink(col); [28, 72].forEach(x => line(x, 66, x, 86, 2, col)); return; }
    if (v === 2) { P(); R(24, 40, 40, 6, 1); ink(WOOD); P(); R(28, 14, 34, 20, 2); ink(WOOD); tube(() => { m(30, 46); l(26, 90); }, 2, IRON); tube(() => { m(60, 46); l(64, 90); }, 2, IRON); tube(() => { m(62, 34); q(70, 40, 62, 46); }, 2, IRON); P(); R(58, 38, 34, 6, 1); ink(WOOD); P(); E(84, 40, 2.4, 1.4); g.fillStyle = INK; g.fill(); return; }
    if (v === 1) { P(); m(30, 50); q(30, 10, 50, 10); q(70, 10, 70, 50); stroke(3, col); P(); m(30, 50); q(30, 10, 50, 10); q(70, 10, 70, 50); stroke(0.6); for (let x = 36; x < 66; x += 6) line(x, 50, x, 16 + Math.abs(x - 50) * 0.3, 1.2, col); P(); E(50, 54, 26, 7); ink(col); [[30, 90], [42, 92], [58, 92], [70, 90]].forEach(p => line(50 + (p[0] - 50) * 0.7, 58, p[0], p[1], 2.2, col)); return; }
    [36, 64].forEach(x => line(x, 10, x, 88, 2.4, col)); for (let y = 16; y < 44; y += 8) { P(); m(36, y); q(50, y + 3, 64, y); stroke(3, col); }
    P(); m(30, 52); l(70, 52); l(74, 58); l(26, 58); z(); ink(c === 'brown' ? '#c9a86a' : col, { pat: 'check', pc: alpha(INK, 0.15) }); [[30, 90], [70, 90]].forEach(p => line(p[0] + (p[0] < 50 ? 4 : -4), 58, p[0], p[1], 2.4, col)); line(32, 76, 68, 76, 1.6, col);
  };
  D.bell = (c, v, it) => {
    const col = cc(c);
    shadow(50, 90, 22);
    if (v === 1) { P(); m(34, 26); l(66, 26); l(72, 80); l(28, 80); z(); ink(col); tube(() => { m(40, 26); q(50, 10, 60, 26); }, 2, IRON); P(); E(50, 84, 4, 4); ink(IRON, { vol: false }); return; }
    if (v === 2) { line(18, 92, 30, 26, 2.4, WOOD); line(82, 92, 70, 26, 2.4, WOOD); line(26, 30, 74, 30, 2.4, IRON); P(); m(50, 30); q(32, 34, 32, 60); l(28, 70); l(72, 70); l(68, 60); q(68, 34, 50, 30); ink(col); P(); E(50, 72, 4, 4); ink(col, { vol: false }); return; }
    const s = v === 3 ? 0.7 : 1;
    g.save(); g.translate(50, 90); g.scale(s, s); g.translate(-50, -90);
    P(); m(50, 44); q(30, 46, 30, 70); l(24, 84); l(76, 84); l(70, 70); q(70, 46, 50, 44); ink(col); P(); E(50, 84, 26, 4); ink(dark(col, 0.2), { vol: false }); P(); E(50, 88, 4, 4); ink(dark(col, 0.3), { vol: false });
    lathe([[4, 14, 1], [6, 18], [3, 30], [5, 44, 1]]); ink(v === 3 ? col : WOOD); shine(38, 64, 2.5, 9, 0.55);
    g.restore();
  };
  D.key = (c, v) => {
    const col = cc(c) === BASE.black ? IRON : cc(c);
    if (v === 2) { P(); E(50, 34, 16, 16); stroke(2, BASE.silver); for (let k = 0; k < 7; k++) { const a = 0.6 + k * 0.32; g.save(); g.translate(50 + Math.cos(a) * 16, 34 + Math.sin(a) * 16); g.rotate(a - 1.57); P(); E(0, 3, 3, 3); ink(k % 2 ? BRASS : BASE.silver, { vol: false, w: 0.6 }); line(0, 6, 0, 26, 1.6, k % 2 ? BRASS : BASE.silver); line(0, 22, 3, 22, 1.2, k % 2 ? BRASS : BASE.silver); g.restore(); } return; }
    if (v === 1) { shadow(50, 86, 36); line(20, 70, 76, 34, 3.4, col); P(); m(76, 34); l(84, 30); l(90, 40); l(82, 44); z(); ink(col); P(); R(12, 66, 12, 18, 3); ink(WOOD); line(18, 66, 22, 62, 2, col); P(); R(84, 32, 6, 6, 0); ink(dark(col, 0.3), { vol: false }); return; }
    shadow(50, 80, 30); P(); E(28, 50, 12, 12); ink(col); P(); E(28, 50, 6, 6); g.fillStyle = PAPER; g.fill(); stroke(0.7); line(40, 50, 84, 50, 3, col); P(); m(74, 50); l(74, 60); l(78, 60); l(78, 56); l(84, 56); l(84, 50); ink(col, { vol: false });
  };
  D.scale = (c, v) => {
    const col = cc(c);
    if (v === 1) { shadow(50, 90, 36); P(); R(26, 82, 48, 8, 1); ink(WOOD); line(50, 82, 50, 26, 2.4, col); line(16, 30, 84, 30, 2, col); [20, 80].forEach(x => { line(x, 30, x - 10, 56, 0.6); line(x, 30, x + 10, 56, 0.6); P(); m(x - 14, 56); q(x, 66, x + 14, 56); z(); ink(col); }); P(); m(46, 26); l(50, 16); l(54, 26); z(); ink(col, { vol: false }); return; }
    if (v === 2) { shadow(50, 90, 32); P(); R(24, 80, 52, 10, 1); ink(col); line(36, 80, 50, 40, 2, col); P(); E(50, 40, 18, 10, Math.PI, 0); ink(CREAM, { vol: false }); txt('EGGS', 50, 36, 4); P(); m(24, 42); l(50, 40); stroke(1); P(); m(60, 48); q(76, 42, 80, 52); l(64, 58); z(); ink(col); return; }
    shadow(50, 90, 30); P(); m(24, 90); l(28, 40); l(72, 40); l(76, 90); z(); ink(col); P(); E(50, 60, 16, 16); ink(CREAM, { vol: false }); line(50, 60, 58, 50, 1, BASE.red); P(); R(22, 30, 56, 10, 2); ink(BASE.silver);
  };
  D.iron = (c) => { shadow(50, 88, 36); P(); m(14, 84); q(16, 60, 50, 58); q(80, 58, 88, 84); z(); ink(IRON); tube(() => { m(30, 60); q(30, 30, 50, 30); q(70, 30, 70, 60); }, 4, IRON); };
  D.sewing = (c, v) => {
    if (v === 1) { line(26, 64, 22, 92, 2.4, IRON); line(74, 64, 78, 92, 2.4, IRON); for (let x = 30; x < 72; x += 8) line(x, 70, x + 4, 86, 1, IRON); P(); R(18, 60, 64, 6, 1); ink(WOOD); g.save(); g.translate(50, 34); g.scale(0.62, 0.62); g.translate(-50, -60); D.sewing(c, 0); g.restore(); return; }
    shadow(50, 90, 40); P(); R(12, 80, 76, 10, 1); ink(WOOD); P(); m(20, 80); l(20, 40); q(20, 30, 32, 30); l(74, 30); q(82, 30, 82, 40); l(82, 56); l(74, 56); l(74, 46); l(30, 46); l(30, 80); z(); ink(IRON, { pat: 'gilt' });
    g.strokeStyle = BRASS; P(); m(40, 36); q(50, 32, 60, 36); stroke(0.8, BRASS); flower(36, 38, 2.2, BRASS); flower(64, 38, 2.2, BRASS); line(78, 56, 78, 68, 1.2, BASE.silver); P(); E(16, 50, 8, 8); ink(BASE.silver);
  };
  D.grinder = (c, v) => {
    if (v === 1) { shadow(50, 90, 30); P(); R(28, 46, 44, 44, 2); ink(WOOD); P(); R(42, 72, 16, 8, 1); ink(dark(WOOD, 0.2), { vol: false }); lathe([[14, 38, 1], [16, 46, 1]]); ink(IRON); tube(() => { m(50, 38); l(50, 26); l(72, 22); }, 1.6, IRON); P(); E(74, 22, 3, 3); ink(WOOD, { vol: false }); return; }
    shadow(50, 92, 22); P(); R(30, 8, 40, 30, 2); ink(cc(c)); P(); R(36, 38, 28, 30, 1); ink('rgba(220,232,230,.55)', { hatch: false }); P(); R(36, 54, 28, 14, 0); g.fillStyle = '#6b4a30'; g.fill(); txt('COFFEE', 50, 22, 5, CREAM); tube(() => { m(70, 24); l(86, 24); l(86, 14); }, 1.6, IRON); P(); E(86, 12, 3, 3); ink(WOOD, { vol: false }); P(); R(36, 68, 28, 8, 1); ink(cc(c));
  };
  D.binoculars = (c, v) => {
    const col = cc(c);
    if (v === 1) { shadow(50, 86, 30); [36, 64].forEach(x => { lathe([[9, 36, 1], [8, 50], [11, 70, 1]], x); ink(CREAM, { x0: x - 12, x1: x + 12, pat: 'stripe', pc: alpha(BASE.blue, 0.25) }); P(); E(x, 36, 9, 3); ink(BRASS, { vol: false }); }); line(44, 46, 56, 46, 2.4, BRASS); tube(() => { m(64, 70); l(84, 90); }, 2, BRASS); return; }
    shadow(50, 88, 32); [34, 66].forEach(x => { lathe([[10, 30, 1], [10, 44], [13, 50], [13, 80, 1]], x); ink(col, { x0: x - 14, x1: x + 14 }); P(); E(x, 80, 13, 4); ink('#2a2a30', { vol: false }); shine(x - 4, 82, 2, 1.4, 0.6); }); P(); R(44, 40, 12, 10, 2); ink(BASE.silver);
  };
  D.spectacles = (c, v) => {
    const col = cc(c) === BASE.black ? INK : cc(c);
    if (v === 1) { shadow(50, 88, 30); tube(() => { m(58, 58); l(86, 86); }, 5, WOOD); P(); E(42, 44, 22, 22); ink('rgba(220,232,230,.4)', { hatch: false }); P(); E(42, 44, 22, 22); stroke(3, col); shine(34, 36, 4, 6, 0.6); return; }
    if (v === 2) { shadow(50, 86, 24); lathe([[16, 40, 1], [12, 56], [10, 74, 1]]); ink(INK); P(); E(50, 74, 10, 3); ink('#9ab', { vol: false }); P(); E(50, 40, 16, 4); ink('#2a2a30', { vol: false }); return; }
    shadow(50, 70, 36); [32, 68].forEach(x => { P(); E(x, 54, 14, 12); g.fillStyle = 'rgba(220,232,230,.35)'; g.fill(); stroke(1.6, col); shine(x - 5, 50, 3, 3, 0.5); });
    P(); m(46, 52); q(50, 46, 54, 52); stroke(1.4, col); line(18, 50, 8, 40, 1.2, col); line(82, 50, 92, 40, 1.2, col);
  };
  D.record = (c, v) => {
    if (v === 1) { shadow(50, 90, 36); P(); R(16, 20, 64, 66, 1); ink('#c9b48a'); P(); E(58, 50, 30, 30); ink('#1e1c1c', { vol: false }); P(); E(58, 50, 9, 9); ink(BASE.red, { vol: false }); P(); R(16, 20, 40, 66, 1); ink('#c9b48a'); txt('Clair de Lune', 36, 50, 4.6, INK, 'italic 700 '); return; }
    shadow(50, 90, 36); [[22, 64, -0.1], [30, 58, 0.02], [38, 54, 0.12]].forEach((p, i) => { g.save(); g.translate(p[0] + 20, p[1]); g.rotate(p[2]); P(); R(-30, -30, 60, 60, 1); ink(['#a28b66', '#8a7454', '#c9b48a'][i], { vol: false }); P(); E(0, 0, 10, 10); ink(PAPER2, { vol: false }); P(); E(0, 0, 8, 8); ink('#1e1c1c', { vol: false }); g.restore(); });
  };
  D.basket = (c, v, it, f) => {
    if (v === 1) { shadow(50, 90, 38); P(); R(14, 44, 72, 46, 2); ink('#b98d5e'); g.strokeStyle = alpha(INK, 0.3); for (let y = 50; y < 88; y += 5) { P(); m(14, y); l(86, y); stroke(0.5, alpha(INK, 0.35)); } P(); R(12, 38, 76, 10, 2); ink('#b98d5e'); P(); R(20, 42, 60, 4, 0); ink(BASE.red, { vol: false, pat: 'check', pc: CREAM }); tube(() => { m(38, 38); q(50, 24, 62, 38); }, 2, WOOD); return; }
    shadow(50, 90, 34); tube(() => { m(22, 54); q(50, -6, 78, 54); }, 3, '#b98d5e'); P(); m(18, 54); q(20, 92, 50, 90); q(80, 92, 82, 54); z(); ink('#b98d5e');
    g.save(); P(); m(18, 54); q(20, 92, 50, 90); q(80, 92, 82, 54); z(); g.clip(); g.strokeStyle = alpha(INK, 0.35); g.lineWidth = LW * 0.5; for (let y = 58; y < 92; y += 5) { P(); m(10, y); q(50, y + 8, 90, y); g.stroke(); } for (let x = 20; x < 82; x += 6) { P(); m(x, 54); q(x + (50 - x) * 0.3, 80, 50 + (x - 50) * 0.5, 92); g.stroke(); } g.restore();
    [[38, 52], [50, 49], [62, 52]].forEach(p => { P(); E(p[0], p[1], 6, 7.5); ink(p[0] === 50 ? '#c79a6b' : CREAM, { vol: false, w: 0.7 }); });
  };
  D.fan = (c, v, it, f) => {
    if (v === 1) { shadow(50, 92, 26); P(); R(32, 82, 36, 8, 3); ink(cc(c)); line(50, 82, 50, 62, 3, cc(c)); P(); E(50, 40, 26, 26); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill(); for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.3; P(); E(50 + Math.cos(a) * 12, 40 + Math.sin(a) * 12, 10, 6); ink(BASE.silver, { vol: false, w: 0.6 }); } g.strokeStyle = INK; for (let k = 0; k < 10; k++) { const a = k * 0.628; line(50, 40, 50 + Math.cos(a) * 26, 40 + Math.sin(a) * 26, 0.4); } P(); E(50, 40, 26, 26); stroke(1.4); P(); E(50, 40, 5, 5); ink(cc(c), { vol: false }); return; }
    const feathers = v === 2;
    shadow(50, 88, 36);
    for (let k = 0; k < 9; k++) { const a = -2.6 + k * 0.17; g.save(); g.translate(50, 84); g.rotate(a + 1.57); P(); if (feathers) { m(0, 0); q(-10, -40, 0, -64); q(10, -40, 0, 0); ink(k % 2 ? CREAM : '#f6f0e4', { vol: false, w: 0.6 }); } else { m(-1.5, 0); l(-8, -60); l(8, -60); l(1.5, 0); z(); ink(k % 2 ? cc(c) : light(cc(c), 0.2), { vol: false, w: 0.6 }); } g.restore(); }
    if (!feathers) { g.save(); P(); E(50, 84, 60, 60, Math.PI * 1.08, Math.PI * 1.92); l(50, 84); z(); g.clip(); flower(36, 46, 5, CREAM); flower(58, 38, 6, CREAM); flower(70, 56, 4, CREAM); g.restore(); }
    P(); E(50, 84, 4, 4); ink(BRASS, { vol: false });
  };
  D.box = (c, v, it, f) => {
    const col = cc(c);
    const crate = (x, y, w, h, top, fill, o) => { P(); R(x, y, w, h, 1.5); ink(fill, o); P(); m(x, y); l(x + top, y - top * 0.6); l(x + w + top, y - top * 0.6); l(x + w, y); z(); ink(light(fill, 0.15), { vol: false }); P(); m(x + w, y); l(x + w + top, y - top * 0.6); l(x + w + top, y + h - top * 0.6); l(x + w, y + h); z(); ink(dark(fill, 0.25), { vol: false }); };
    shadow(52, 90, 38);
    switch (v) {
      case 0: crate(12, 44, 66, 44, 12, col); [24, 50, 66].forEach(x => line(x, 44, x, 88, 1.4, BRASS)); [[30, 58, 'HAMBURG'], [56, 70, 'N.Y.']].forEach(t => { P(); R(t[0] - 10, t[1] - 5, 20, 10, 1); ink(CREAM, { vol: false, w: 0.5 }); txt(t[2], t[0], t[1], 3.4); }); tube(() => { m(36, 64); l(44, 64); }, 2, BRASS); return;
      case 1: crate(16, 56, 62, 30, 8, col); P(); m(16, 56); l(28, 26); l(90, 26); l(78, 56); z(); ink(light(col, 0.1)); P(); R(36, 34, 30, 12, 1); ink(BASE.red, { vol: false, w: 0.5 }); txt('LA PALINA', 51, 40, 3.8, CREAM); for (let k = 0; k < 10; k++) { P(); E(24 + (k * 13) % 50, 64 + (k * 7) % 16, 3, 3); ink(['#f1ebdc', '#d8b257', '#6585a3', '#b45a43'][k % 4], { vol: false, w: 0.5 }); } return;
      case 2: case 12: { crate(14, 56, 70, 28, 8, v === 12 ? col : WOOD); P(); m(14, 56); l(22, 51); l(92, 51); l(84, 56); z(); g.save(); g.clip(); g.restore(); g.save(); g.translate(14, 34); for (let r = 0; r < 4; r++) for (let k = 0; k < 8; k++) { g.fillStyle = (r + k) % 2 ? (v === 12 ? BASE.red : INK) : CREAM; P(); m(k * 8.6 + r * 2, 22 - r * 1.2 + 0); l(k * 8.6 + 8.6 + r * 2, 22 - r * 1.2); l(k * 8.6 + 8.6 + r * 2 + 2, 22 - (r + 1) * 1.2 - 4); l(k * 8.6 + r * 2 + 2, 22 - (r + 1) * 1.2 - 4); z(); g.fill(); } g.restore();
        if (v === 2) { [[34, 40], [58, 36]].forEach(p => { lathe([[3, p[1] - 14, 1], [5, p[1] - 6], [3, p[1] - 3], [6, p[1], 1]], p[0]); ink(p[0] > 50 ? INK : CREAM, { x0: p[0] - 6, x1: p[0] + 6 }); }); P(); R(70, 30, 6, 8, 1); ink('#e8d6a8', { vol: false, w: 0.5 }); }
        else { g.fillStyle = INK; [74, 78, 82].forEach(x => { line(x, 62, x, 76, 0.6); }); txt('H.O.  A.L.', 44, 70, 5, CREAM); } return; }
      case 3: [[26, 40, -0.1], [50, 46, 0.06], [70, 42, -0.04]].forEach(p => { g.save(); g.translate(p[0], p[1] + 10); g.rotate(p[2]); P(); R(-14, -22, 28, 44, 1); ink(CREAM, { vol: false }); for (let k = 0; k < 6; k++) { P(); E(-6 + (k % 2) * 12, -14 + Math.floor(k / 2) * 13, 4, 4); ink('#f6f2ea', { vol: false, w: 0.5 }); [-1, 1].forEach(dx => [-1, 1].forEach(dy => { P(); E(-6 + (k % 2) * 12 + dx, -14 + Math.floor(k / 2) * 13 + dy, 0.5, 0.5); g.fillStyle = INK; g.fill(); })); } g.restore(); }); return;
      case 4: P(); E(50, 54, 34, 10); ink(col); P(); m(16, 54); l(16, 76); q(50, 92, 84, 76); l(84, 54); ink(col); P(); E(50, 54, 34, 10); ink(light(col, 0.15), { vol: false }); if (it.t.words) { txt('BUTTER', 50, 52, 6, CREAM); txt('COOKIES', 50, 58, 4.4, CREAM); flower(30, 54, 3, CREAM); flower(70, 54, 3, CREAM); } if (it.id === 'thimO') { [[36, 50], [50, 46], [64, 50], [44, 58], [58, 58]].forEach(p => { lathe([[3, p[1] - 6, 1], [4.6, p[1], 1]], p[0]); ink(BASE.silver, { x0: p[0] - 5, x1: p[0] + 5 }); }); } return;
      case 5: P(); m(30, 40); q(20, 88, 50, 90); q(80, 88, 70, 40); q(50, 30, 30, 40); ink('#c9b48a'); line(32, 42, 68, 42, 1.4, BASE.red); [[30, 80], [42, 86], [60, 84], [72, 76]].forEach((p, i) => { P(); E(p[0], p[1], 5, 5); ink(['#6585a3', '#b45a43', BASE.silver, '#74935e'][i], { vol: false }); shine(p[0] - 1.6, p[1] - 1.6, 1.2, 1.2, 0.7); }); return;
      case 6: crate(14, 50, 70, 38, 8, CREAM); P(); R(20, 56, 58, 26, 1); ink('#d9cfb5', { vol: false }); [[32, 64, BASE.red], [52, 64, BASE.silver], [70, 64, BASE.blue], [42, 76, BASE.green], [62, 76, BASE.yellow]].forEach(b => { P(); m(b[0] - 7, b[1] - 4); l(b[0], b[1]); l(b[0] - 7, b[1] + 4); z(); m(b[0] + 7, b[1] - 4); l(b[0], b[1]); l(b[0] + 7, b[1] + 4); z(); ink(b[2], { vol: false, w: 0.6 }); }); return;
      case 7: P(); E(50, 46, 32, 9); ink(light(col, 0.1)); P(); m(18, 46); l(18, 80); q(50, 94, 82, 80); l(82, 46); ink(col, { pat: 'stripe', pc: alpha(CREAM, 0.35) }); txt('Marshall Field', 50, 66, 5.4, CREAM, 'italic 700 '); return;
      case 8: P(); R(20, 20, 60, 70, 2); ink(WOOD); for (let k = 0; k < 12; k++) { const x = 28 + (k % 6) * 9, y = 32 + Math.floor(k / 6) * 30; line(x, y, x, y + 20, 1.4, BASE.silver); P(); E(x, y, 2.4, 3.4); ink(BASE.silver, { vol: false, w: 0.5 }); } return;
      case 9: crate(14, 66, 70, 22, 6, WOOD); [[24, 'RECEIVED'], [42, 'FILED'], [60, 'VOID'], [76, '']].forEach((s, i) => { lathe([[4, 34, 1], [5, 44], [3, 52], [6, 66, 1]], s[0]); ink(i % 2 ? '#2c2a28' : WOOD, { x0: s[0] - 6, x1: s[0] + 6 }); }); P(); R(18, 70, 50, 10, 1); ink(CREAM, { vol: false, w: 0.5 }); txt('RECEIVED  FILED  VOID', 43, 75, 3.4, BASE.red); return;
      case 10: line(50, 64, 50, 92, 2.4, WOOD); P(); m(24, 64); l(24, 36); l(76, 36); l(76, 64); z(); ink(CREAM); P(); m(18, 38); l(50, 14); l(82, 38); z(); ink(BASE.red); P(); E(50, 50, 5, 5); g.fillStyle = INK; g.fill(); for (let x = 30; x < 74; x += 8) line(x, 40, x, 62, 1, alpha(INK, 0.5)); P(); E(50, 30, 4, 4); ink(CREAM, { vol: false }); dial(50, 30, 3.4); return;
      case 11: crate(14, 46, 66, 40, 8, BASE.silver); tube(() => { m(36, 46); q(47, 34, 58, 46); }, 2, IRON); P(); R(42, 60, 12, 12, 2); ink(BRASS, { vol: false }); P(); E(48, 65, 1.4, 1.4); g.fillStyle = INK; g.fill(); line(48, 65, 48, 69, 0.8); return;
      case 13: crate(16, 34, 62, 54, 8, WOOD); P(); R(22, 42, 50, 18, 1); ink(dark(WOOD, 0.1), { vol: false }); P(); R(40, 48, 14, 6, 2); ink(BRASS, { vol: false }); P(); R(30, 44, 14, 6, 0); ink(CREAM, { vol: false, w: 0.5 }); txt('K', 37, 47, 4); P(); R(22, 64, 50, 18, 1); ink(dark(WOOD, 0.1), { vol: false }); return;
      case 14: P(); m(14, 60); q(20, 28, 54, 30); l(86, 44); l(86, 70); q(50, 86, 14, 76); z(); ink(col); P(); R(24, 42, 44, 22, 8); ink('#7a2c32', { vol: false }); [36, 46, 56].forEach(y => line(28, y + 6, 62, y + 2, 1, CREAM)); tube(() => { m(46, 36); q(54, 26, 62, 36); }, 2, INK); return;
      case 16: crate(14, 62, 66, 26, 8, col); [[30, 62, BASE.red], [46, 60, '#2c2a28'], [62, 62, BASE.red], [38, 50, '#2c2a28']].forEach((p, i) => { for (let k = 0; k < 4 - (i % 2); k++) { P(); E(p[0], p[1] - k * 3.2, 8, 3); ink(p[2], { vol: false, w: 0.7 }); } }); return;
      case 15: P(); R(14, 64, 72, 22, 2); ink(dark(WOOD, 0.2)); P(); R(22, 54, 56, 10, 1); ink('#6c8a4a', { vol: false }); lathe([[6, 44, 1], [8, 54, 1]], 34); ink(BRASS); lathe([[6, 44, 1], [8, 54, 1]], 66); ink(BRASS); line(34, 44, 22, 16, 1.6, INK); line(66, 44, 78, 18, 1.6, INK); P(); R(42, 72, 16, 6, 1); ink(BRASS, { vol: false }); return;
    }
    crate(14, 50, 66, 38, 10, col);
  };
  D.weathervane = (c, v, it, f) => {
    line(50, 92, 50, 40, 2, IRON); line(32, 66, 68, 66, 1.2, IRON); line(50, 52, 50, 80, 0.1);
    [['N', 50, 46], ['S', 50, 86], ['W', 28, 66], ['E', 72, 66]].forEach(t => txt(t[0], t[1], t[2], 6, INK));
    line(20, 40, 84, 40, 1.4, IRON); P(); m(84, 40); l(76, 36); l(76, 44); z(); ink(IRON, { vol: false }); P(); m(20, 40); l(14, 34); l(18, 40); l(14, 46); z(); ink(IRON, { vol: false });
    beast(f.subj || 'rooster', 50, 40, f.subj === 'horse' ? 1.1 : 1, cc(c) === BASE.black ? '#3e3a36' : cc(c));
  };
  D.tool = (c, v, it) => {
    const col = cc(c);
    shadow(50, 90, 36);
    switch (v) {
      case 3: P(); R(20, 70, 50, 20, 2); ink(IRON); P(); R(20, 34, 18, 36, 1); ink(IRON); P(); R(52, 34, 18, 36, 1); ink(IRON); line(38, 52, 52, 52, 2, BASE.silver); line(70, 46, 92, 46, 2.4, BASE.silver); line(92, 38, 92, 54, 2, BASE.silver); return;
      case 4: g.save(); g.translate(50, 50); g.rotate(-0.5); P(); m(-4, 0); l(-38, -4); l(-38, 2); l(-4, 4); z(); ink(BASE.silver); P(); m(-4, 2); l(-38, 8); l(-36, 12); l(-2, 6); z(); ink(BASE.silver); [[10, -4], [14, 10]].forEach(p => { P(); E(p[0], p[1], 10, 7); ink(INK); P(); E(p[0], p[1], 6, 3.6); g.fillStyle = PAPER; g.fill(); }); P(); E(-2, 3, 2, 2); ink(BRASS, { vol: false }); g.restore(); return;
      case 5: P(); E(42, 66, 18, 18); ink(col); line(54, 54, 84, 22, 2, col); P(); E(42, 66, 18, 18); g.save(); g.clip(); g.restore(); tube(() => { m(26, 66); q(14, 66, 18, 50); }, 2.4, col); P(); E(42, 66, 10, 10); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; g.stroke(); return;
      case 6: if (it.id === 'washR') { P(); m(20, 50); l(80, 50); l(74, 88); l(26, 88); z(); ink(col); P(); E(50, 50, 30, 6); ink(dark(col, 0.25), { vol: false }); line(62, 18, 56, 52, 2, WOOD); P(); E(62, 16, 8, 5); ink(dark(col, 0.1)); return; }
        P(); R(26, 10, 48, 84, 2); ink(WOOD); P(); R(30, 26, 40, 54, 1); ink(BASE.silver, { vol: false }); g.strokeStyle = INK; for (let y = 30; y < 78; y += 4) { P(); m(30, y); q(50, y + 2, 70, y); stroke(0.6); } return;
      case 7: [[34, 1], [66, 1]].forEach(p => { P(); R(p[0] - 5, 20, 10, 18, 3); ink(col, { x0: p[0] - 6, x1: p[0] + 6 }); P(); R(p[0] - 5, 70, 10, 18, 3); ink(col, { x0: p[0] - 6, x1: p[0] + 6 }); }); g.strokeStyle = INK; [34, 66].forEach(x => { P(); m(x, 38); for (let k = 0; k < 10; k++) l(x + (k % 2 ? 3 : -3), 40 + k * 3); l(x, 70); stroke(1, BASE.silver); }); return;
      case 8: line(50, 96, 50, 36, 2.4, WOOD); P(); m(36, 36); l(64, 36); stroke(2.2, IRON); [36, 64].forEach(x => { P(); m(x, 36); l(x, 14); stroke(1.6, IRON); }); P(); m(50, 36); l(50, 26); stroke(1.6, IRON); return;
      case 9: P(); E(50, 54, 22, 22); ink(col); P(); E(50, 54, 12, 12); ink(dark(col, 0.2), { vol: false }); line(50, 54, 74, 40, 2, col); P(); E(76, 38, 4, 3); ink(WOOD, { vol: false }); P(); R(30, 76, 40, 6, 2); ink(col); line(50, 54, 50, 34, 0.5, INK); return;
      case 10: line(26, 16, 54, 66, 2.4, WOOD); P(); m(36, 66); l(84, 62); l(88, 74); l(32, 80); z(); ink(dark(WOOD, 0.15)); g.strokeStyle = INK; for (let x = 36; x < 86; x += 3) line(x, 78 - (x - 36) * 0.1, x + 1, 88 - (x - 36) * 0.06, 0.5); return;
      case 11: for (let k = 0; k < 4; k++) { P(); E(50, 70 - k * 6, 30 - k * 3, 12 - k); stroke(3.4, '#b08a5a'); P(); E(50, 70 - k * 6, 30 - k * 3, 12 - k); stroke(0.5); } line(74, 64, 86, 84, 2, '#b08a5a'); return;
    }
    // hammer, the fallback
    line(30, 86, 62, 30, 3, WOOD); P(); m(50, 22); l(78, 36); l(74, 44); l(46, 30); z(); ink(IRON);
  };
  D.snowglobe = (c, v) => {
    shadow(50, 92, 26); P(); m(26, 92); l(30, 72); l(70, 72); l(74, 92); z(); ink(v === 1 ? BASE.blue : '#3a3026'); txt(v === 1 ? 'DULUTH' : 'CHICAGO', 50, 83, 5, CREAM);
    P(); E(50, 46, 28, 28); ink('rgba(210,228,232,.55)', { hatch: false });
    g.save(); P(); E(50, 46, 27, 27); g.clip(); g.fillStyle = '#7d8a93'; if (v === 1) { P(); m(24, 64); l(40, 44); l(52, 56); l(64, 40); l(78, 64); z(); g.fill(); } else { g.fillRect(36, 30, 10, 40); g.fillRect(50, 22, 12, 48); g.fillRect(64, 40, 8, 30); } g.fillStyle = '#fff'; for (let k = 0; k < 30; k++) { P(); E(26 + (k * 37) % 50, 24 + (k * 53) % 44, 0.9, 0.9); g.fill(); } P(); E(50, 70, 30, 6); g.fill(); g.restore();
    shine(38, 34, 4, 7, 0.6);
  };
  D.barometer = (c) => {
    shadow(50, 94, 18); P(); m(38, 12); q(50, 2, 62, 12); l(62, 34); q(78, 40, 78, 60); q(78, 84, 50, 92); q(22, 84, 22, 60); q(22, 40, 38, 34); z(); ink(WOOD);
    P(); E(50, 62, 22, 22); ink(CREAM, { vol: false }); txt('RAIN', 36, 70, 4.4); txt('FAIR', 64, 70, 4.4); txt('CHANGE', 50, 50, 4.6); line(50, 62, 38, 54, 1, INK); P(); E(50, 22, 5, 5); ink(CREAM, { vol: false }); line(50, 17, 50, 27, 0.6, BASE.red);
  };
  D.mortar = (c) => { shadow(50, 90, 26); lathe([[24, 50, 1], [22, 66], [14, 82], [16, 88, 1], [16, 90, 1]]); ink(CREAM); P(); E(50, 50, 24, 5); ink(dark(CREAM, 0.15), { vol: false }); tube(() => { m(56, 52); l(72, 14); }, 5, CREAM); P(); E(55, 52, 4, 3); ink(CREAM, { vol: false }); };
  D.gear = (c) => {
    shadow(50, 90, 30); const teeth = 18;
    P(); for (let k = 0; k <= teeth * 2; k++) { const a = k * Math.PI / teeth, r = k % 2 ? 30 : 36; const x = 50 + Math.cos(a) * r, y = 48 + Math.sin(a) * r; if (!k) m(x, y); else l(x, y); } z(); ink(BRASS);
    P(); E(50, 48, 20, 20); g.fillStyle = PAPER; g.fill(); stroke(0.8); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; line(50, 48, 50 + Math.cos(a) * 21, 48 + Math.sin(a) * 21, 2.4, BRASS); }
    P(); E(50, 48, 5, 5); ink(BRASS, { vol: false }); P(); m(20, 18); q(50, 8, 80, 18); l(76, 24); q(50, 14, 24, 24); z(); ink(dark(BRASS, 0.2));
  };
  D.pendulum = (c) => { line(50, 4, 50, 56, 2.6, dark(BRASS, 0.3)); line(50, 4, 50, 56, 1.4, BRASS); P(); E(50, 68, 24, 24); ink(BRASS); P(); E(50, 68, 16, 16); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; g.stroke(); shine(42, 60, 5, 7, 0.55); };
  D.ticket = (c, v, it) => {
    shadow(50, 88, 36);
    if (v === 1) { P(); R(12, 30, 76, 46, 1); ink('#c9a97a', { vol: false }); g.strokeStyle = INK; g.strokeRect(16, 34, 68, 38); txt('HOFFMEYER & SONS', 50, 42, 5); txt('PHILADELPHIA', 50, 50, 4.4); txt('FRAGILE — KEEP DRY', 50, 60, 4.2, BASE.red); txt('L. PRUITT, HATCH BEND', 50, 67, 3.8); return; }
    if (v === 2) { line(50, 10, 50, 20, 2.6, IRON); for (let k = 0; k < 6; k++) { g.save(); g.translate(50, 18); g.rotate(-0.5 + k * 0.2); line(0, 0, 0, 30, 0.4); P(); R(-6, 30, 12, 20, 1); ink(k === 5 ? '#e8c4b0' : CREAM, { vol: false, w: 0.5 }); P(); E(0, 33, 1, 1); g.fillStyle = INK; g.fill(); g.restore(); } return; }
    for (let k = 0; k < 5; k++) { g.save(); g.translate(50 + (k - 2) * 4, 56 + (k % 2) * 3); g.rotate(-0.2 + k * 0.1); P(); R(-26, -12, 52, 24, 1); ink(k % 2 ? BASE.red : light(BASE.red, 0.2), { vol: false, w: 0.6 }); g.setLineDash([1.5, 1.5]); line(12, -12, 12, 12, 0.5, CREAM); g.setLineDash([]); txt('CLOCK FUND', -6, -2, 4.6, CREAM); txt('No. ' + (412 + k), -6, 5, 3.6, CREAM); g.restore(); }
  };
  D.jewel = (c, v, it) => {
    shadow(50, 86, 30);
    if (v === 1) { P(); E(50, 52, 30, 26); stroke(0.1); for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; P(); E(50 + Math.cos(a) * 30, 52 + Math.sin(a) * 26, 3, 3); ink('#f2ede2', { vol: false, w: 0.5 }); } P(); R(46, 76, 8, 6, 1); ink(BRASS, { vol: false }); return; }
    if (v === 2) { P(); E(50, 50, 22, 18); ink(BRASS); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; P(); E(50 + Math.cos(a) * 13, 50 + Math.sin(a) * 10, 4, 4); ink('#8a2a2a', { vol: false, w: 0.5 }); shine(49 + Math.cos(a) * 13, 49 + Math.sin(a) * 10, 1, 1, 0.7); } P(); E(50, 50, 5, 5); ink('#8a2a2a', { vol: false }); return; }
    P(); E(50, 50, 26, 32); ink(BRASS); P(); E(50, 50, 20, 26); ink(it.c === 'brown' ? '#a8705a' : '#c98a7a', { vol: false }); g.save(); P(); E(50, 50, 20, 26); g.clip(); P(); m(58, 76); q(56, 58, 54, 52); l(58, 46); l(55, 44); q(58, 30, 48, 28); q(38, 28, 40, 40); q(36, 46, 42, 50); q(44, 62, 38, 76); z(); g.fillStyle = '#f3ece0'; g.fill(); g.restore();
  };
  D.pipe = (c) => { shadow(50, 80, 34); P(); m(20, 60); l(56, 52); q(62, 50, 62, 56); l(64, 66); q(66, 80, 78, 80); q(90, 80, 90, 64); l(90, 40); l(66, 40); l(64, 46); l(20, 54); z(); ink(WOOD); P(); E(78, 40, 12, 3); ink('#2a2018', { vol: false }); P(); R(14, 53, 10, 8, 2); ink(INK, { vol: false }); };
  D.compass = (c) => { shadow(50, 86, 30); P(); E(50, 50, 32, 32); ink(BASE.silver); P(); E(50, 50, 26, 26); ink(CREAM, { vol: false }); ['N', 'E', 'S', 'W'].forEach((d, k) => txt(d, 50 + Math.sin(k * 1.57) * 20, 50 - Math.cos(k * 1.57) * 20, 6)); P(); m(50, 34); l(54, 50); l(46, 50); z(); ink(BASE.red, { vol: false, w: 0.5 }); P(); m(50, 66); l(54, 50); l(46, 50); z(); ink(BASE.silver, { vol: false, w: 0.5 }); P(); E(50, 16, 5, 4); ink(BASE.silver, { vol: false }); };
  D.quilt = (c, v, it) => {
    const col = cc(c);
    if (v === 4) { shadow(50, 84, 34); P(); m(14, 78); l(86, 78); l(50, 22); z(); ink(BASE.blue); g.fillStyle = CREAM; for (let k = 0; k < 6; k++) { const x = 40 + (k % 3) * 10, y = 56 + Math.floor(k / 3) * 10; for (let j = 0; j < 5; j++) { const a = j * 1.2566 - 1.57; P(); E(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 0.9, 0.9); g.fill(); } } return; }
    if (v === 5) { P(); R(14, 16, 72, 72, 1); ink(light(col, 0.15)); g.save(); P(); R(14, 16, 72, 72, 1); g.clip(); for (let x = 14; x < 86; x += 12) for (let y = 16; y < 88; y += 12) { g.fillStyle = ((x + y) / 12) % 2 ? alpha(CREAM, 0.6) : alpha(dark(col, 0.2), 0.5); g.fillRect(x, y, 12, 12); } g.restore(); P(); E(50, 52, 20, 20); ink(CREAM, { vol: false }); g.strokeStyle = INK; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; P(); m(50 + Math.cos(a) * 15, 52 + Math.sin(a) * 15); l(50 + Math.cos(a) * 18, 52 + Math.sin(a) * 18); stroke(0.6); } g.setLineDash([1.5, 1.5]); P(); R(14, 16, 72, 72, 1); stroke(0.4); g.setLineDash([]); return; }
    // folded on a heap: three layers seen from the side and the top square
    shadow(50, 90, 40);
    for (let k = 0; k < 3; k++) { P(); R(14, 70 - k * 8, 72, 10, 3); ink(k % 2 ? light(col, 0.3) : col, { vol: false }); }
    P(); m(14, 50); l(28, 30); l(98, 30); l(86, 50); z(); ink(col, { vol: false });
    g.save(); P(); m(14, 50); l(28, 30); l(98, 30); l(86, 50); z(); g.clip();
    const cell = (x, y, f) => { g.fillStyle = f; P(); m(x, y); l(x + 5, y - 6.6); l(x + 17, y - 6.6); l(x + 12, y); z(); g.fill(); };
    for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { const x = 14 + k * 12 + r * 5, y = 50 - r * 6.6; let f;
      if (v === 0) f = (k + r) % 3 === 1 ? BASE.red : (k + r) % 2 ? light(BASE.yellow, 0.4) : light(BASE.brown, 0.3);
      else if (v === 1) f = (k + r) % 2 ? light(col, 0.5) : CREAM;
      else if (v === 3) f = [light(BASE.yellow, 0.2), CREAM, light(BASE.blue, 0.4), light(BASE.red, 0.4)][(k + r * 2) % 4];
      else f = [BASE.green, BASE.red, BASE.gold, BASE.blue, '#7d5a7a'][(k * 3 + r) % 5];
      cell(x, y, f); }
    if (v === 1) { g.strokeStyle = BASE.blue; g.lineWidth = LW * 1.2; [[34, 40], [58, 40], [80, 40]].forEach(p => { P(); E(p[0], p[1], 10, 6); g.stroke(); }); }
    g.restore(); P(); m(14, 50); l(28, 30); l(98, 30); l(86, 50); z(); stroke(); for (let k = 0; k < 3; k++) { P(); R(14, 70 - k * 8, 72, 10, 3); stroke(0.7); }
  };
  D.horn = (c, v) => {
    if (v === 1) { shadow(50, 80, 36); P(); R(14, 46, 72, 18, 3); ink(BASE.silver); P(); R(16, 54, 68, 6, 0); ink(dark(WOOD, 0.2), { vol: false }); g.fillStyle = INK; for (let x = 19; x < 84; x += 5) g.fillRect(x, 55.5, 2.6, 3); txt('HOHNER', 50, 50.5, 4); return; }
    if (v === 2) { shadow(50, 90, 40); P(); R(12, 30, 22, 52, 2); ink(cc(c)); P(); R(66, 30, 22, 52, 2); ink(cc(c)); for (let k = 0; k < 7; k++) { P(); m(34 + k * 4.6, 30); l(38.6 + k * 4.6, 30); l(38.6 + k * 4.6, 82); l(34 + k * 4.6, 82); z(); ink(k % 2 ? '#d9cfb5' : '#b9ad92', { vol: false, w: 0.5 }); } [[20, 42], [26, 52], [20, 62], [26, 72], [74, 44], [80, 56], [74, 68]].forEach(p => { P(); E(p[0], p[1], 2.4, 2.4); ink(CREAM, { vol: false, w: 0.5 }); }); return; }
    shadow(50, 84, 38); tube(() => { m(18, 52); l(56, 52); q(70, 52, 70, 62); q(70, 72, 56, 72); l(34, 72); q(24, 72, 24, 64); }, 4, BRASS);
    P(); m(56, 52); l(78, 46); q(90, 30, 92, 52); q(90, 74, 78, 58); z(); ink(BRASS); P(); E(91, 52, 3, 11); ink(dark(BRASS, 0.3), { vol: false });
    [40, 46, 52].forEach(x => { P(); R(x - 2, 40, 4, 12, 1); ink(BRASS, { vol: false, w: 0.6 }); P(); E(x, 39, 3, 1.4); ink(BRASS, { vol: false, w: 0.6 }); }); P(); E(16, 52, 2, 3); ink(BRASS, { vol: false });
    P(); m(62, 60); q(64, 64, 60, 66); stroke(0.8);
  };
  D.dish = D.bowl;

  // The parameters of a drawing: 'v2 stripe tall horse'
  const parsed = {};
  function params(p) {
    if (parsed[p] != null) return parsed[p];
    const o = { v: 0, pat: null, subj: null };
    String(p || '').split(' ').forEach(w => { if (/^v\d+$/.test(w)) o.v = +w.slice(1); else if (['stripe', 'dots', 'flower', 'band', 'check', 'gilt'].includes(w)) o.pat = w; else if (w) o.subj = w; });
    return (parsed[p] = o);
  }
  // A thing, at x, y in a square of `size` pixels
  function draw(ctx, it, x, y, size, o) {
    if (!it) return;
    g = ctx; seed = (it.id.length * 7919 + it.id.charCodeAt(0) * 131) % 2147483647 || 1;
    const s = size / 100; LW = Math.max(1, size * 0.012) / s;
    g.save(); g.translate(x, y); g.scale(s, s);
    const f = params(it.p), fn = D[it.k] || D.box;
    try { fn(BASE[it.c] || BASE.brown, f.v, it, f); } catch (e) { if (typeof console !== 'undefined') console.error(it.id, e); }
    g.restore();
  }
  // What is under a cloth, or in a box with a question mark
  function cloth(ctx, x, y, size) {
    g = ctx; const s = size / 100; LW = Math.max(1, size * 0.012) / s;
    g.save(); g.translate(x, y); g.scale(s, s); shadow(50, 90, 36);
    P(); m(14, 90); q(18, 50, 30, 36); q(40, 18, 52, 20); q(66, 22, 72, 40); q(84, 56, 86, 90); q(70, 84, 60, 90); q(50, 84, 40, 90); q(28, 84, 14, 90); ink('#d8cdb4', { x0: 10, x1: 90 });
    g.strokeStyle = alpha(INK, 0.4); g.lineWidth = LW * 0.6; [[40, 30, 34, 86], [56, 26, 60, 86], [66, 44, 74, 86]].forEach(a => { P(); m(a[0], a[1]); q(a[0] - 2, (a[1] + a[3]) / 2, a[2], a[3]); g.stroke(); });
    g.restore();
  }
  function mystery(ctx, x, y, size) {
    g = ctx; const s = size / 100; LW = Math.max(1, size * 0.012) / s;
    g.save(); g.translate(x, y); g.scale(s, s); shadow(52, 90, 38);
    P(); R(16, 40, 60, 48, 1.5); ink('#b48a5c'); P(); m(16, 40); l(28, 32); l(88, 32); l(76, 40); z(); ink('#c9a070', { vol: false }); P(); m(76, 40); l(88, 32); l(88, 80); l(76, 88); z(); ink('#8a6644', { vol: false });
    g.strokeStyle = alpha(INK, 0.5); [52, 64, 76].forEach(y => line(16, y, 76, y, 0.5, alpha(INK, 0.4)));
    txt('?', 46, 66, 30, alpha(INK, 0.75)); g.restore();
  }
  function notebook(ctx, x, y, size) {
    g = ctx; const s = size / 100; LW = Math.max(1, size * 0.012) / s;
    g.save(); g.translate(x, y); g.scale(s, s); shadow(50, 88, 40);
    P(); m(10, 30); q(30, 24, 50, 32); q(70, 24, 90, 30); l(90, 82); q(70, 76, 50, 84); q(30, 76, 10, 82); z(); ink('#f3ecda', { vol: false });
    line(50, 32, 50, 84, 0.8); g.strokeStyle = alpha(BASE.blue, 0.5); for (let k = 0; k < 6; k++) { P(); m(14, 40 + k * 7); q(30, 36 + k * 7, 46, 42 + k * 7); stroke(0.4, alpha(BASE.blue, 0.6)); P(); m(54, 42 + k * 7); q(70, 36 + k * 7, 86, 40 + k * 7); stroke(0.4, alpha(BASE.blue, 0.6)); }
    txt('?', 30, 52, 16, BASE.red, 'italic 700 '); line(60, 20, 84, 70, 2.6, BASE.yellow); P(); m(84, 70); l(86, 76); l(81, 72); z(); ink(INK, { vol: false });
    g.restore();
  }

  // =========================================================================
  // Heads. look: { skin, hair, hc (hair color), shape, glasses, hat, beard, stache, age, ear, coat, collar, kid }
  // face: { brow (-1 cross … 1 worried), smile (-1 … 1), open (0 … 1), eyes (0.3 … 1.3), gaze [x, y], tilt, blush }
  // =========================================================================
  const FACES = {
    calm: { brow: 0, smile: 0.15, open: 0, eyes: 1 }, happy: { brow: 0.2, smile: 0.75, open: 0.15, eyes: 0.85 }, grin: { brow: 0.25, smile: 0.95, open: 0.45, eyes: 0.75 },
    smug: { brow: -0.2, smile: 0.45, open: 0, eyes: 0.6, ask: 1 }, cross: { brow: -0.85, smile: -0.45, open: 0, eyes: 0.9 }, sad: { brow: 0.75, smile: -0.5, open: 0, eyes: 0.8 },
    shock: { brow: 0.95, smile: 0, open: 0.85, eyes: 1.3 }, sly: { brow: -0.3, smile: 0.35, open: 0, eyes: 0.5, ask: 1, gaze: [0.8, 0] }, eager: { brow: 0.45, smile: 0.5, open: 0.3, eyes: 1.15 },
    bored: { brow: 0, smile: -0.05, open: 0, eyes: 0.45, gaze: [0, 0.4] }, think: { brow: 0.3, smile: 0, open: 0, eyes: 0.9, ask: 1, gaze: [0.6, -0.6] }, away: { brow: 0, smile: 0.05, open: 0, eyes: 0.8, gaze: [-1, 0.2] }
  };
  function head(ctx, look, cx, cy, size, face, t) {
    g = ctx; const s = size / 100; LW = Math.max(1, size * 0.014) / s;
    const F = Object.assign({}, FACES.calm, typeof face === 'string' ? FACES[face] || {} : face || {});
    const L = look || {}, skin = L.skin || '#e6c3a1', hc = L.hc || '#4a3426', coat = L.coat || '#5d6a74', kid = !!L.kid;
    const W = (L.w || 1) * (kid ? 0.92 : 1), H = (L.h || 1) * (kid ? 0.92 : 1), bob = t ? Math.sin(t * 2.2 + cx) * 0.6 : 0;
    g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-50, -50 + bob);
    // shoulders
    P(); m(14, 104); q(16, 80, 34, 76); l(66, 76); q(84, 80, 86, 104); z(); ink(coat, { x0: 14, x1: 86, hatch: false });
    if (L.collar === 'white') { P(); m(40, 76); l(50, 90); l(60, 76); z(); ink(CREAM, { vol: false, w: 0.7 }); }
    else if (L.collar === 'tie') { P(); m(42, 76); l(50, 84); l(58, 76); z(); ink(CREAM, { vol: false, w: 0.7 }); P(); m(48, 82); l(52, 82); l(54, 100); l(50, 104); l(46, 100); z(); ink(L.tie || BASE.red, { vol: false, w: 0.6 }); }
    else if (L.collar === 'bow') { P(); m(42, 76); l(50, 82); l(58, 76); z(); ink(CREAM, { vol: false, w: 0.7 }); P(); m(42, 78); l(50, 82); l(42, 86); z(); m(58, 78); l(50, 82); l(58, 86); z(); ink(L.tie || BASE.red, { vol: false, w: 0.6 }); }
    else if (L.collar === 'pearls') { for (let k = 0; k < 9; k++) { P(); E(38 + k * 3, 79 + Math.sin(k / 8 * Math.PI) * 4, 1.6, 1.6); ink('#f6f0e2', { vol: false, w: 0.4 }); } }
    else if (L.collar === 'overalls') { P(); R(36, 82, 28, 22, 2); ink('#5b7393', { vol: false, w: 0.7 }); line(38, 76, 40, 84, 2, '#5b7393'); line(62, 76, 60, 84, 2, '#5b7393'); }
    else if (L.collar === 'habit') { P(); m(30, 76); q(50, 92, 70, 76); l(66, 72); q(50, 82, 34, 72); z(); ink(CREAM, { vol: false, w: 0.7 }); }
    // neck
    P(); R(42, 64, 16, 14, 3); ink(dark(skin, 0.08), { vol: false, w: 0.8 });
    // hair behind
    const style = L.hair || 'short';
    if (style === 'long' || style === 'bob' || style === 'braids') { P(); m(24 - 4 * W, 40); q(22, 74, 34, style === 'long' ? 80 : 66); l(66, style === 'long' ? 80 : 66); q(78, 74, 76 + 4 * W, 40); z(); ink(hc, { vol: false }); }
    if (style === 'braids') [[26, 74], [74, 74]].forEach(p => { tube(() => { m(p[0], 50); q(p[0] + (p[0] < 50 ? -4 : 4), 62, p[0], p[1]); }, 6, hc); P(); E(p[0], p[1] + 2, 3, 2); ink(BASE.red, { vol: false, w: 0.5 }); });
    if (style === 'coif') { P(); m(18, 30); q(14, 70, 22, 90); l(78, 90); q(86, 70, 82, 30); q(50, 2, 18, 30); ink('#2c2a2a', { vol: false }); }
    // ears and head
    if (L.ear !== 0 && style !== 'coif') [[50 - 25 * W, 1], [50 + 25 * W, -1]].forEach(e => { P(); E(e[0], 48, 4.6, 7); ink(dark(skin, 0.06), { vol: false, w: 0.8 }); if (L.earring) { P(); E(e[0], 57, 1.8, 1.8); ink(L.earring, { vol: false, w: 0.4 }); } });
    P();
    if (L.shape === 'square') R(50 - 24 * W, 18, 48 * W, 50 * H, 14); else if (L.shape === 'long') E(50, 44, 22 * W, 29 * H); else if (L.shape === 'round') E(50, 46, 26 * W, 25 * H); else E(50, 44, 24 * W, 27 * H);
    ink(skin, { x0: 26, x1: 74, hatch: false });
    if (L.age > 1) { g.strokeStyle = alpha(INK, 0.35); g.lineWidth = LW * 0.5; [[40, 26, 60, 26], [42, 30, 58, 30]].slice(0, L.age > 2 ? 2 : 1).forEach(a => { P(); m(a[0], a[1]); q(50, a[1] - 2, a[2], a[3]); g.stroke(); }); }
    // hair on top
    const top = () => {
      g.fillStyle = hc;
      if (style === 'short' || style === 'crew' || style === 'kid') { P(); m(27, 40); q(24, 14, 50, 14); q(76, 14, 73, 40); q(70, 26, 60, 24); q(50, style === 'kid' ? 30 : 22, 40, 24); q(30, 26, 27, 40); ink(hc, { vol: false, w: 0.8 }); if (style === 'kid') { [[34, 17], [44, 13], [56, 14]].forEach(p => { P(); m(p[0], p[1] + 4); l(p[0] + 2, p[1] - 4); l(p[0] + 5, p[1] + 3); ink(hc, { vol: false, w: 0.6 }); }); } }
      else if (style === 'part') { P(); m(27, 42); q(22, 14, 46, 14); q(76, 12, 74, 40); q(70, 26, 62, 22); q(46, 20, 40, 18); q(32, 26, 27, 42); ink(hc, { vol: false, w: 0.8 }); line(40, 18, 44, 14, 0.5, light(hc, 0.4)); }
      else if (style === 'bald') { [[27, 44, 30, 32], [73, 44, 70, 32]].forEach(a => { P(); m(a[0], a[1]); q(a[0] + (a[0] < 50 ? -2 : 2), a[1] - 6, a[2], a[3]); q(a[0] + (a[0] < 50 ? 4 : -4), a[1] - 6, a[0] + (a[0] < 50 ? 3 : -3), a[1] + 2); ink(hc, { vol: false, w: 0.6 }); }); shine(42, 22, 5, 2.4, 0.4); }
      else if (style === 'bun') { P(); E(50, 12, 9, 7); ink(hc, { vol: false, w: 0.8 }); P(); m(26, 42); q(24, 16, 50, 16); q(76, 16, 74, 42); q(66, 24, 50, 24); q(34, 24, 26, 42); ink(hc, { vol: false, w: 0.8 }); }
      else if (style === 'curly' || style === 'beehive') { const hi = style === 'beehive' ? 14 : 0; for (let k = 0; k < 9; k++) { const a = Math.PI + k * Math.PI / 8; P(); E(50 + Math.cos(a) * 25, 36 + Math.sin(a) * (18 + hi) , 8, 8); ink(hc, { vol: false, w: 0.6 }); } if (hi) { P(); E(50, 10, 16, 14); ink(hc, { vol: false, w: 0.6 }); } }
      else if (style === 'bob' || style === 'long' || style === 'braids') { P(); m(25, 50); q(22, 14, 50, 14); q(78, 14, 75, 50); q(72, 28, 60, 26); q(50, 30, 38, 26); q(28, 30, 25, 50); ink(hc, { vol: false, w: 0.8 }); }
      else if (style === 'pomp') { P(); m(27, 40); q(22, 6, 54, 8); q(80, 12, 73, 40); q(70, 24, 58, 22); q(44, 24, 36, 26); q(30, 28, 27, 40); ink(hc, { vol: false, w: 0.8 }); }
      else if (style === 'coif') { P(); m(28, 26); q(50, 16, 72, 26); l(74, 34); q(50, 26, 26, 34); z(); ink(CREAM, { vol: false, w: 0.7 }); }
    };
    top();
    // hats
    const hat = L.hat;
    if (hat === 'fedora') { P(); m(16, 30); q(50, 40, 84, 30); q(80, 24, 70, 24); q(72, 4, 50, 6); q(28, 4, 30, 24); q(20, 24, 16, 30); ink(L.hatc || '#4a443e', { vol: false }); line(30, 22, 70, 22, 3, dark(L.hatc || '#4a443e', 0.4)); }
    else if (hat === 'cap') { P(); m(26, 28); q(28, 8, 50, 8); q(72, 8, 74, 28); z(); ink(L.hatc || BASE.red, { vol: false }); P(); m(52, 26); q(78, 24, 88, 32); q(70, 34, 52, 30); z(); ink(dark(L.hatc || BASE.red, 0.2), { vol: false }); }
    else if (hat === 'bonnet') { P(); m(20, 46); q(16, 6, 50, 6); q(84, 6, 80, 46); q(76, 22, 50, 20); q(24, 22, 20, 46); ink(L.hatc || BASE.blue, { vol: false }); flower(32, 16, 4, CREAM); }
    else if (hat === 'pillbox') { P(); R(32, 6, 36, 14, 4); ink(L.hatc || BASE.blue, { vol: false }); }
    else if (hat === 'beret') { P(); E(48, 16, 24, 9); ink(L.hatc || '#3a3a46', { vol: false }); }
    // eyebrows, eyes, nose, mouth
    const gz = F.gaze || [0, 0], ex = 11 * W, ey = 44;
    const brow = (x, side) => { const lift = F.brow * 3, inner = side * (F.brow) * 3; g.strokeStyle = dark(hc === '#e8e2d6' ? '#9a9088' : hc, 0.2); g.lineWidth = LW * 1.6; g.lineCap = 'round'; P(); m(x - 5 * side, ey - 8 - lift * 0.4 + (F.ask && side < 0 ? -2 : 0)); l(x + 5 * side, ey - 8 - inner - lift * 0.3 + (F.ask && side < 0 ? -2 : 0)); g.stroke(); };
    brow(50 - ex, -1); brow(50 + ex, 1);
    [50 - ex, 50 + ex].forEach(x => {
      const o = Math.max(0.15, F.eyes);
      if (o > 0.35) { P(); E(x, ey, 4.2, 3.6 * o); g.fillStyle = '#fbf7ee'; g.fill(); stroke(0.7); g.save(); P(); E(x, ey, 4.2, 3.6 * o); g.clip(); P(); E(x + gz[0] * 2, ey + gz[1] * 1.6, 2.2, 2.2); g.fillStyle = L.eye || '#3a2a20'; g.fill(); g.restore(); if (o < 0.85) { P(); m(x - 4.6, ey - 3.6 * o + 0.4); l(x + 4.6, ey - 3.6 * o + 0.4); stroke(1.1); } }
      else { P(); m(x - 4, ey); q(x, ey + 1.4, x + 4, ey); stroke(1.2); }
    });
    if (L.glasses) { g.strokeStyle = L.glassc || INK; g.lineWidth = LW * 1.1; if (L.glasses === 'round') [50 - ex, 50 + ex].forEach(x => { P(); E(x, ey, 7, 6.4); g.stroke(); }); else if (L.glasses === 'cat') [50 - ex, 50 + ex].forEach((x, i) => { P(); m(x - 7, ey - 4 + (i ? 0 : -2)); q(x, ey - 6, x + 7, ey - 4 - (i ? 2 : 0)); q(x + 6, ey + 6, x, ey + 6); q(x - 6, ey + 6, x - 7, ey - 4 + (i ? 0 : -2)); g.stroke(); }); else if (L.glasses === 'half') [50 - ex, 50 + ex].forEach(x => { P(); m(x - 7, ey + 1); l(x + 7, ey + 1); q(x + 6, ey + 6, x, ey + 6); q(x - 6, ey + 6, x - 7, ey + 1); g.stroke(); }); else [50 - ex, 50 + ex].forEach(x => { P(); R(x - 7, ey - 5, 14, 11, 2); g.stroke(); }); P(); m(50 - ex + 7, ey); q(50, ey - 3, 50 + ex - 7, ey); g.stroke(); }
    // nose
    g.strokeStyle = dark(skin, 0.45); g.lineWidth = LW;
    if (L.nose === 'long') { P(); m(49, 44); l(53, 58); q(50, 60, 47, 58); g.stroke(); }
    else if (L.nose === 'round') { P(); E(50, 56, 4.6, 3.8); g.fillStyle = dark(skin, 0.12); g.fill(); g.stroke(); }
    else if (L.nose === 'hook') { P(); m(50, 42); q(57, 52, 54, 58); q(51, 60, 48, 57); g.stroke(); }
    else { P(); m(48, 54); q(50, 58, 53, 55); g.stroke(); }
    if (F.blush || L.blush) [[50 - ex - 2, 56], [50 + ex + 2, 56]].forEach(p => { P(); E(p[0], p[1], 4.6, 2.6); g.fillStyle = 'rgba(214,110,96,' + (F.blush ? 0.35 : 0.2) + ')'; g.fill(); });
    // mustache, beard
    if (L.beard) { P(); m(28, 48); q(26, 74, 50, 80); q(74, 74, 72, 48); q(66, 64, 50, 66); q(34, 64, 28, 48); ink(L.bc || hc, { vol: false, w: 0.7 }); }
    // mouth
    const my = 64, wm = 8 + Math.abs(F.smile) * 2, curve = F.smile * 6;
    if (F.open > 0.1) { P(); m(50 - wm, my - curve * 0.3); q(50, my + curve + F.open * 8, 50 + wm, my - curve * 0.3); q(50, my - curve * 0.2 + F.open * 2, 50 - wm, my - curve * 0.3); g.fillStyle = '#7a3a32'; g.fill(); stroke(0.9); if (F.smile > 0.6) { P(); m(50 - wm * 0.7, my - curve * 0.15 + 0.6); l(50 + wm * 0.7, my - curve * 0.15 + 0.6); stroke(1.6, '#fbf7ee'); } }
    else { P(); m(50 - wm, my - curve * 0.25 + (F.ask ? -1 : 0)); q(50, my + curve, 50 + wm, my - curve * 0.25 + (F.ask ? 1.5 : 0)); stroke(1.1); }
    if (L.stache) { P(); m(40, 61); q(44, 56, 50, 58); q(56, 56, 60, 61); q(56, 62, 50, 60); q(44, 62, 40, 61); ink(L.bc || hc, { vol: false, w: 0.6 }); }
    if (L.lip) { P(); m(50 - wm * 0.8, my - curve * 0.2); q(50, my + curve * 0.9 + 1.4, 50 + wm * 0.8, my - curve * 0.2); stroke(1.6, alpha(L.lip, 0.85)); }
    if (F.sweat) { P(); m(74, 30); q(78, 38, 74, 40); q(70, 38, 74, 30); ink('#bcd8e8', { vol: false, w: 0.6 }); }
    g.restore();
  }

  // =========================================================================
  // A room of a house: wallpaper, the lighter places where pictures hung, light from a window, the floor
  // =========================================================================
  const WALLS = [
    ['#b9b39a', '#a9a287', 'stripe'], ['#a8b5a0', '#97a68e', 'damask'], ['#c7aea0', '#b89a8a', 'flower'], ['#b8ad8c', '#a89d7a', 'diamond'], ['#a9b3b9', '#97a2a9', 'stripe'], ['#bfa7a7', '#ad9393', 'damask'], ['#a6a497', '#959384', 'plain']
  ];
  function room(ctx, w, h, house, floorY, t) {
    g = ctx; LW = 1;
    const W = WALLS[house % WALLS.length], fy = floorY == null ? h * 0.78 : floorY;
    g.fillStyle = W[0]; g.fillRect(0, 0, w, fy);
    g.save(); g.beginPath(); g.rect(0, 0, w, fy); g.clip();
    g.fillStyle = W[1];
    if (W[2] === 'stripe') for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 8, fy);
    else if (W[2] === 'damask') { for (let y = 10; y < fy; y += 34) for (let x = (y % 68 < 34 ? 0 : 17); x < w + 20; x += 34) { g.beginPath(); g.ellipse(x, y, 5, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y, 10, 3, 0, 0, 7); g.fill(); } }
    else if (W[2] === 'flower') { for (let y = 14; y < fy; y += 30) for (let x = (y % 60 < 30 ? 6 : 21); x < w + 20; x += 30) { for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.beginPath(); g.ellipse(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.6, 2.6, 0, 0, 7); g.fill(); } } }
    else if (W[2] === 'diamond') { g.strokeStyle = W[1]; g.lineWidth = 2; for (let x = -fy; x < w; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + fy, fy); g.stroke(); g.beginPath(); g.moveTo(x + fy, 0); g.lineTo(x, fy); g.stroke(); } }
    // ghosts of pictures: lighter, with a nail above
    const r = n => (Math.sin(house * 91.7 + n * 13.3) * 0.5 + 0.5);
    for (let k = 0; k < 5; k++) {
      const gw = 30 + r(k) * 60, gh = 36 + r(k + 7) * 60, gx = (k + 0.3 + r(k + 3) * 0.4) * w / 5 - gw / 2, gy = 14 + r(k + 11) * Math.max(10, fy * 0.5 - gh);
      g.fillStyle = 'rgba(255,248,230,.22)'; if (k % 2) { g.beginPath(); g.ellipse(gx + gw / 2, gy + gh / 2, gw / 2, gh / 2, 0, 0, 7); g.fill(); } else g.fillRect(gx, gy, gw, gh);
      g.fillStyle = 'rgba(60,40,20,.5)'; g.beginPath(); g.arc(gx + gw / 2, gy - 6, 1.6, 0, 7); g.fill();
    }
    // window light
    const gr = g.createLinearGradient(0, 0, w, fy); gr.addColorStop(0, 'rgba(255,236,190,.38)'); gr.addColorStop(0.5, 'rgba(255,236,190,.08)'); gr.addColorStop(1, 'rgba(40,24,10,.18)');
    g.fillStyle = gr; g.fillRect(0, 0, w, fy);
    g.fillStyle = 'rgba(255,240,205,.14)'; g.beginPath(); g.moveTo(w * 0.05, 0); g.lineTo(w * 0.32, 0); g.lineTo(w * 0.62, fy); g.lineTo(w * 0.2, fy); g.closePath(); g.fill();
    g.restore();
    // wainscot rail and floor
    g.fillStyle = '#7a5a3e'; g.fillRect(0, fy - 6, w, 6); g.fillStyle = 'rgba(255,240,210,.25)'; g.fillRect(0, fy - 6, w, 1.5);
    g.fillStyle = '#8a6646'; g.fillRect(0, fy, w, h - fy);
    g.strokeStyle = 'rgba(40,24,10,.28)'; g.lineWidth = 1;
    for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(w / 2 + k * w * 0.06, fy); g.lineTo(w / 2 + k * w * 0.16, h); g.stroke(); }
    for (let y = fy + 8, d = 8; y < h; d *= 1.35, y += d) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const fl = g.createLinearGradient(0, fy, 0, h); fl.addColorStop(0, 'rgba(30,18,8,.25)'); fl.addColorStop(1, 'rgba(255,230,190,.1)'); g.fillStyle = fl; g.fillRect(0, fy, w, h - fy);
  }
  // a numbered paddle, raised or not
  function paddle(ctx, x, y, n, up, size, col) {
    g = ctx; const s = (size || 30) / 30; g.save(); g.translate(x, y); g.scale(s, s); g.rotate(up ? -0.12 : 0.1); LW = 1.2 / s;
    line(0, 0, 0, 16, 3, '#8a6646'); P(); R(-10, -22, 20, 22, 4); ink(col || CREAM, { vol: false }); txt(String(n), 0, -11, 12, INK);
    g.restore();
  }
  // the hammer and its block
  function gavel(ctx, x, y, size, a) {
    g = ctx; const s = size / 40; g.save(); g.translate(x, y); g.scale(s, s); LW = 1.2 / s;
    P(); E(0, 14, 16, 5); ink('#6a4a30', { vol: false }); g.rotate(a || 0);
    line(-2, 0, 24, -20, 3, '#8a6646'); g.save(); g.translate(-4, 2); g.rotate(-0.68); P(); R(-11, -5, 22, 10, 3); ink('#6a4a30', { vol: false }); g.restore();
    g.restore();
  }

  const ART = { draw, head, room, cloth, mystery, notebook, paddle, gavel, FACES, BASE, INK, PAPER, PAPER2, CREAM, mix, alpha, kinds: Object.keys(D) };
  (typeof module === 'object' && module.exports ? module.exports = ART : window.__estatesaleArt = ART);
})();
