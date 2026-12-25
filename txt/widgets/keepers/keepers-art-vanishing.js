/* Art for "The Vanishing Act" (story id 'vanishing').
 * Plain browser script, loaded after keepers-art.js and keepers-scene.js. Node-safe. It holds:
 *   __KeepersVanishing  the drawings the puzzles ask for when they open: the flip-book, the bill and
 *                       the bill under it, the load on the scales, the winch with its cover off
 *   __KeepersScene.add  the fourteen rooms of the Marigold, the cover, and the people in them
 *   __KeepersArt.add    portraits (64 grid, four moods) and things (32 grid)
 * The rooms are 360 x 200 and look north, east on the right. The stage is the exception: it looks out
 * at the house, so the back of the iron fills the arch until it goes up, and then nine hundred seats do. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  var Scene = root.__KeepersScene;
  if (!Scene && typeof require === 'function') { try { Scene = require('./keepers-scene.js'); } catch (e) { Scene = null; } }

  // ================================================================ PENCILS
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function R(x, y, w, h, c, rx, more) { return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(0, w)) + '" height="' + r1(Math.max(0, h)) + '" fill="' + c + '"' + (rx ? ' rx="' + r1(rx) + '"' : '') + (more ? ' ' + more : '') + '/>'; }
  function P(d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more ? ' ' + more : '') + '/>'; }
  function L(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '') + '/>'; }
  function C(x, y, r, c, more) { return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function E(x, y, rx, ry, c, more) { return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function T(x, y, size, c, s, o) { o = o || {}; return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" fill="' + c + '" text-anchor="' + (o.a || 'middle') + '" style="font-family:' + (o.f || 'Georgia,serif') + '"' + (o.b ? ' font-weight="700"' : '') + (o.ls ? ' letter-spacing="' + o.ls + '"' : '') + (o.more ? ' ' + o.more : '') + '>' + esc(s) + '</text>'; }
  function each(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i, n); return s; }
  function rnd(seed) { var t = seed || 1; return function () { t = (t * 16807) % 2147483647; return (t - 1) / 2147483646; }; }
  function op(k) { return 'opacity="' + k + '"'; }
  function at(x, y, s, more) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')' + (more || '') + '">' + s + '</g>'; }
  function sh(hex, k) { return Scene ? Scene.shade(hex, k) : hex; }
  // a piece of the scene kit, at the size it is wanted
  function pc(name, x, y, w, h, o) { return Scene && Scene.PIECES[name] ? at(x, y, Scene.PIECES[name](w, h, o || {}, { night: 0 })) : ''; }

  var BRASS = '#c8a04a', GILT = '#d2a94e', WOOD = '#8a6846', DARK = '#4f3a2b', PAPER = '#efe6d0', PLUSH = '#97323f', INK = '#2b2320', SMOKE = '#1d181b';
  var FLOWER = ['#d9791f', '#ee9c33', '#f7bd55', '#8a4a1c'], CREAM = '#ecdcb4';

  // ================================================================ THINGS MORE THAN ONE PICTURE HOLDS
  // a ring of petals
  function ring(x, y, r, n) {
    var s = '', i, a, k = 2 * r * Math.sin(Math.PI / n) * 0.58;
    for (i = 0; i <= n; i++) { a = i * 2 * Math.PI / n; s += (i ? 'A' + r1(k) + ' ' + r1(k) + ' 0 0 1 ' : 'M') + r1(x + Math.cos(a) * r) + ' ' + r1(y + Math.sin(a) * r); }
    return s + 'Z';
  }
  // the marigold, which is on everything in this building
  function bloom(x, y, r, c) { c = c || FLOWER; return P(ring(x, y, r * 0.88, 13), c[0]) + P(ring(x, y, r * 0.64, 11), c[1]) + P(ring(x, y, r * 0.38, 8), c[2]) + C(x, y, r * 0.16, c[3]); }
  function leaf(x, y, l, a, c) { return '<path d="M0 0Q' + r1(l * 0.5) + ' ' + r1(-l * 0.34) + ' ' + r1(l) + ' 0Q' + r1(l * 0.5) + ' ' + r1(l * 0.34) + ' 0 0Z" fill="' + (c || '#7f8f56') + '" transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + a + ')"/>'; }

  // the painted cloth: marigolds the size of cartwheels on cream, with a pipe sewn into the hem
  function cloth(w, h, o) {
    o = o || {};
    var r = o.r || h * 0.2, k = Math.max(3, Math.round(w / (r * 2.5))), rows = Math.max(1, Math.round(h / (r * 2.4))), dx = w / k, dy = h / rows, s = R(0, 0, w, h, o.c || CREAM);
    s += each(rows, function (j) { return each(k, function (i) { var x = (i + (j % 2 ? 0.5 : 0.5)) * dx + (j % 2 ? r * 0.3 : -r * 0.3), y = (j + 0.5) * dy; return leaf(x, y + r * 0.6, r * 1.3, 38) + leaf(x, y + r * 0.6, r * 1.3, 142) + bloom(x, y, r); }); });
    return s + R(0, 0, w, 2.4, sh(CREAM, -0.3)) + R(0, h - 3.4, w, 3.4, sh(CREAM, -0.18)) + L('M0 ' + r1(h - 0.6) + 'H' + r1(w), '#8a7a58', 1.4);
  }

  // the Cabinet: black lacquer, gilt lines, low casters. Shut, or open on two mirrors that meet in the middle
  function box(w, h, o) {
    o = o || {};
    var c = '#211d20', g = GILT, hi = '#3a3338', b = h - 5, s = '';
    s += E(w / 2, h, w * 0.62, 3, '#000', op(0.3)) + C(5, h - 2, 2.6, '#6a5a3a') + C(w - 5, h - 2, 2.6, '#6a5a3a');
    s += R(-3, -4, w + 6, 6, c, 1) + R(-3, 0.6, w + 6, 1.4, g) + R(0, 2, w, b - 2, c) + R(0, b - 4, w, 4, hi) + R(0, b - 4.4, w, 1, g);
    if (o.open) {
      s += R(3, 5, w - 6, b - 11, '#0f0c0f');
      // as the house sees it: an empty box, and a hair of light where there should be none
      if (o.empty) {
        var ix = w * 0.2, iy = b * 0.09, bk = '#8a6a48';
        s += P('M3 5H' + r1(w - 3) + 'L' + r1(w - ix) + ' ' + r1(5 + iy) + 'H' + r1(ix) + 'Z', sh(bk, -0.5)) + P('M3 5L' + r1(ix) + ' ' + r1(5 + iy) + 'V' + r1(b - 6 - iy) + 'L3 ' + r1(b - 6) + 'Z', sh(bk, -0.26)) + P('M' + r1(w - 3) + ' 5L' + r1(w - ix) + ' ' + r1(5 + iy) + 'V' + r1(b - 6 - iy) + 'L' + r1(w - 3) + ' ' + r1(b - 6) + 'Z', sh(bk, -0.36)) +
          R(ix, 5 + iy, w - 2 * ix, b - 11 - 2 * iy, bk) + P('M3 ' + r1(b - 6) + 'L' + r1(ix) + ' ' + r1(b - 6 - iy) + 'H' + r1(w - ix) + 'L' + r1(w - 3) + ' ' + r1(b - 6) + 'Z', sh(bk, -0.42)) + E(w / 2, b - 6 - iy * 0.4, w * 0.3, iy * 0.26, '#ffe9ae', op(0.3)) +
          L('M3.4 ' + r1(b * 0.2) + 'L' + r1(ix) + ' ' + r1(b * 0.235) + 'H' + r1(w - ix) + 'L' + r1(w - 3.4) + ' ' + r1(b * 0.2), g, 1.2) + L('M' + r1(w / 2) + ' ' + r1(5 + iy) + 'V' + r1(b - 6 - iy), '#fff8e2', 0.55, op(0.85));
        if (o.see) s += o.see;
      } else {
      s += P('M3 5L' + r1(w / 2) + ' 12V' + r1(b - 13) + 'L3 ' + r1(b - 6) + 'Z', '#8fa6ad') + P('M' + r1(w - 3) + ' 5L' + r1(w / 2) + ' 12V' + r1(b - 13) + 'L' + r1(w - 3) + ' ' + r1(b - 6) + 'Z', '#aec2c6');
      if (o.see) s += o.see;
      s += L('M3.4 ' + r1(b * 0.2) + 'L' + r1(w / 2) + ' ' + r1(b * 0.225) + 'L' + r1(w - 3.4) + ' ' + r1(b * 0.2), g, 1.2);
      s += P('M' + r1(w * 0.12) + ' ' + r1(b * 0.7) + 'L' + r1(w * 0.36) + ' ' + r1(b * 0.12) + 'H' + r1(w * 0.45) + 'L' + r1(w * 0.18) + ' ' + r1(b * 0.8) + 'Z', '#fff', op(0.3)) + P('M' + r1(w * 0.62) + ' ' + r1(b * 0.86) + 'L' + r1(w * 0.86) + ' ' + r1(b * 0.2) + 'H' + r1(w * 0.91) + 'L' + r1(w * 0.68) + ' ' + r1(b * 0.86) + 'Z', '#fff', op(0.24)) + L('M' + r1(w / 2) + ' 12V' + r1(b - 13), '#e9f3f4', 0.8);
      }
      // the doors, folded back toward you
      var d = w * 0.36;
      s += P('M0 3L' + r1(-d) + ' 8V' + r1(b + 3) + 'L0 ' + r1(b - 3) + 'Z', c) + L('M' + r1(-d + 3) + ' 11.4L-3 6.6V' + r1(b - 6) + 'L' + r1(-d + 3) + ' ' + r1(b - 1) + 'Z', g, 0.9);
      s += P('M' + r1(w) + ' 3L' + r1(w + d) + ' 8V' + r1(b + 3) + 'L' + r1(w) + ' ' + r1(b - 3) + 'Z', c) + L('M' + r1(w + d - 3) + ' 11.4L' + r1(w + 3) + ' 6.6V' + r1(b - 6) + 'L' + r1(w + d - 3) + ' ' + r1(b - 1) + 'Z', g, 0.9);
    } else {
      s += L('M' + r1(w / 2) + ' 3V' + r1(b - 5), '#000', 1.4) + each(2, function (i) { var x = i * w / 2 + 4, ww = w / 2 - 8; return L('M' + r1(x) + ' 9H' + r1(x + ww) + 'V' + r1(b - 11) + 'H' + r1(x) + 'Z', g, 0.9) + L('M' + r1(x + ww / 2) + ' ' + r1(b * 0.3) + 'l' + r1(ww * 0.34) + ' ' + r1(b * 0.16) + 'l' + r1(-ww * 0.34) + ' ' + r1(b * 0.16) + 'l' + r1(-ww * 0.34) + ' ' + r1(-b * 0.16) + 'z', g, 0.8); }) + C(w / 2 - 3, b * 0.52, 1.3, g) + C(w / 2 + 3, b * 0.52, 1.3, g);
    }
    return s;
  }

  // the iron: three tons of it. The house sees the lettering and backstage sees the ribs
  function iron(w, h, o) {
    o = o || {};
    var n = Math.round(w / 26), dx = w / n;
    if (o.back) {
      return R(0, 0, w, h, '#4f5659') + each(n + 1, function (i) { var x = Math.min(w - 4, i * dx); return R(x, 0, 4, h, '#666e71') + R(x, 0, 1.2, h, '#858d90'); }) +
        each(3, function (j) { var y = h * (0.2 + j * 0.27); return R(0, y, w, 6, '#646c6f') + R(0, y, w, 1.4, '#8a9295') + each(n * 2, function (i) { return C((i + 0.5) * dx / 2, y + 3.4, 0.9, '#3a4043'); }); }) +
        R(0, h - 8, w, 8, '#6f777a') + R(0, h - 8, w, 1.6, '#979fa2') + each(n * 2, function (i) { return C((i + 0.5) * dx / 2, h - 3.6, 0.9, '#3a4043'); });
    }
    return R(0, 0, w, h, '#868e90') + each(n - 1, function (i) { return R((i + 1) * dx - 1.4, 0, 2.8, h, '#7b8385') + R((i + 1) * dx - 1.4, 0, 0.8, h, '#979fa1'); }) +
      each(2, function (j) { return R(0, h * (0.27 + j * 0.42), w, 2.8, '#7b8385') + R(0, h * (0.27 + j * 0.42), w, 0.8, '#979fa1'); }) +
      each(n, function (i) { return each(7, function (j) { return C((i + 0.5) * dx, 4 + j * (h - 8) / 6, 0.8, '#6a7274'); }); }) +
      R(0, h - 5, w, 5, '#6c7476') + T(w / 2, h * 0.585, Math.min(19, w * 0.1), '#f6f4ea', 'SAFETY CURTAIN', { ls: 1.6, b: 1, f: 'Arial,sans-serif' }) +
      (o.ad === false ? '' : at(w - w * 0.27, h * 0.71, R(0, 0, w * 0.23, h * 0.18, '#e9dcb8', 0.6) + R(1, 1, w * 0.23 - 2, h * 0.18 - 2, 'none', 0, 'stroke="#a0413f" stroke-width=".7"') + T(w * 0.115, h * 0.085, w * 0.03, '#a0413f', 'LIVER SALTS', { b: 1 }) + T(w * 0.115, h * 0.142, w * 0.02, '#5a4a36', 'NIGHT AND MORNING', {})));
  }

  // the gilt frame round the stage. The hole in it is w by h; the frame stands outside
  function gilt(w, h) {
    var f = 11, o = '';
    o += P('M' + -f + ' ' + h + 'V-2Q' + -f + ' ' + -f + ' -2 ' + -f + 'H' + (w + 2) + 'Q' + (w + f) + ' ' + -f + ' ' + (w + f) + ' -2V' + h + 'H' + w + 'V5Q' + w + ' 0 ' + (w - 5) + ' 0H5Q0 0 0 5V' + h + 'Z', GILT);
    o += L('M' + (-f + 2) + ' ' + h + 'V-1Q' + (-f + 2) + ' ' + (-f + 2) + ' -1 ' + (-f + 2) + 'H' + (w + 1) + 'Q' + (w + f - 2) + ' ' + (-f + 2) + ' ' + (w + f - 2) + ' -1V' + h, sh(GILT, 0.35), 1.2);
    o += L('M-1.4 ' + h + 'V4Q-1.4 -1.4 4 -1.4H' + (w - 4) + 'Q' + (w + 1.4) + ' -1.4 ' + (w + 1.4) + ' 4V' + h, sh(GILT, -0.35), 1.6);
    o += each(Math.round(w / 17), function (i, n) { return C((i + 0.5) * w / n, -f / 2 - 0.6, 2.4, sh(GILT, -0.2)) + C((i + 0.5) * w / n, -f / 2 - 0.6, 1.2, sh(GILT, 0.4)); });
    o += each(Math.round(h / 17), function (i, n) { var y = (i + 0.6) * h / n; return C(-f / 2 - 0.6, y, 2.4, sh(GILT, -0.2)) + C(-f / 2 - 0.6, y, 1.2, sh(GILT, 0.4)) + C(w + f / 2 + 0.6, y, 2.4, sh(GILT, -0.2)) + C(w + f / 2 + 0.6, y, 1.2, sh(GILT, 0.4)); });
    return o;
  }

  // a box at the side of the arch, with nobody in it
  function opera(w, h, flip) {
    var s = R(0, 0, w, h * 0.72, '#2a1519', 2) + P('M0 0H' + w + 'Q' + r1(w * 0.86) + ' ' + r1(h * 0.34) + ' ' + w + ' ' + r1(h * 0.5) + 'V0Z', sh(PLUSH, -0.12)) + P('M0 0H' + r1(w * 0.42) + 'Q' + r1(w * 0.3) + ' ' + r1(h * 0.36) + ' 0 ' + r1(h * 0.52) + 'Z', PLUSH) + L('M' + r1(w * 0.05) + ' ' + r1(h * 0.45) + 'q3 3 7 .6', GILT, 1.4);
    s += P('M-4 ' + r1(h * 0.62) + 'H' + (w + 4) + 'Q' + (w + 7) + ' ' + r1(h * 0.84) + ' ' + r1(w * 0.8) + ' ' + h + 'H' + r1(w * 0.2) + 'Q-7 ' + r1(h * 0.84) + ' -4 ' + r1(h * 0.62) + 'Z', GILT) + R(-5, h * 0.6, w + 10, 4, sh(GILT, 0.25), 2) + each(4, function (i) { return P('M' + r1((i + 0.1) * w / 4) + ' ' + r1(h * 0.68) + 'q' + r1(w * 0.1) + ' ' + r1(h * 0.16) + ' ' + r1(w * 0.2) + ' 0', 'none', 'stroke="' + sh(GILT, -0.3) + '" stroke-width="1.2"'); });
    return flip ? '<g transform="translate(' + w + ' 0) scale(-1 1)">' + s + '</g>' : s;
  }

  // a gas bracket: a brass arm and a glass flower
  function gas(o) { o = o || {}; return L('M0 12Q8 14 8 5', BRASS, 2) + R(-2, 8, 4, 9, BRASS, 1.4) + P('M4.4 5Q2.6 -2 5 -6H11Q13.4 -2 11.6 5Z', o.off ? '#b9b6a8' : '#ffeab0') + (o.off ? '' : E(8, -2, 1.5, 3, '#fff8dc', 'class="kps-fire"')); }

  // a plush seat from behind, tipped up: what you see of a house when you stand at the back of it
  function seatback(x, y, w, h, c, n) { return R(x, y, w, h, sh(c, -0.16), w * 0.28) + R(x + w * 0.1, y + w * 0.1, w * 0.8, h - w * 0.2, c, w * 0.22) + R(x + w * 0.2, y + w * 0.16, w * 0.6, h * 0.16, sh(c, 0.14), w * 0.08) + (n ? R(x + w * 0.38, y + h * 0.32, w * 0.24, h * 0.1, GILT, 0.6) : ''); }

  // somebody at the theater, from behind: hair, or a hat, and shoulders
  function nape(x, y, k, r) {
    var hair = ['#2b2320', '#4a3424', '#6d4a2c', '#8f8578', '#33261e', '#a06a3a'][Math.floor(r() * 6)], coat = ['#23222a', '#2f2a3a', '#4a2a32', '#2c3a40', '#3a3226', '#52303e'][Math.floor(r() * 6)], t = r(), s;
    s = P('M' + r1(x - k * 0.92) + ' ' + r1(y + k * 2.3) + 'Q' + r1(x - k * 0.9) + ' ' + r1(y + k * 1.02) + ' ' + r1(x) + ' ' + r1(y + k * 0.96) + 'Q' + r1(x + k * 0.9) + ' ' + r1(y + k * 1.02) + ' ' + r1(x + k * 0.92) + ' ' + r1(y + k * 2.3) + 'Z', coat) + R(x - k * 0.2, y + k * 0.6, k * 0.4, k * 0.5, '#d9b08c');
    s += E(x, y + k * 0.2, k * 0.52, k * 0.62, hair);
    if (t < 0.24) s += E(x, y - k * 0.06, k * 1.02, k * 0.2, '#3a2630') + P('M' + r1(x - k * 0.52) + ' ' + r1(y - k * 0.08) + 'Q' + r1(x - k * 0.4) + ' ' + r1(y - k * 0.66) + ' ' + r1(x) + ' ' + r1(y - k * 0.6) + 'T' + r1(x + k * 0.52) + ' ' + r1(y - k * 0.08) + 'Z', '#4a2f3c') + C(x + k * 0.42, y - k * 0.24, k * 0.2, '#d98a3a');
    else if (t < 0.42) s += C(x, y - k * 0.5, k * 0.24, hair);
    else if (t < 0.56) s += E(x, y - k * 0.02, k * 0.76, k * 0.15, '#26232a') + P('M' + r1(x - k * 0.5) + ' ' + r1(y) + 'Q' + r1(x - k * 0.5) + ' ' + r1(y - k * 0.62) + ' ' + r1(x) + ' ' + r1(y - k * 0.62) + 'T' + r1(x + k * 0.5) + ' ' + r1(y) + 'Z', '#2f2b33');
    return s;
  }
  function people(y, w, gapL, gapR, from, to, seed) { var r = rnd(seed), s = '', x; for (x = gapL - w; x > from; x -= w) s += r() > 0.07 ? nape(x + w / 2, y + r() * w * 0.12, w * 0.42, r) : ''; for (x = gapR; x < to; x += w) s += r() > 0.07 ? nape(x + w / 2, y + r() * w * 0.12, w * 0.42, r) : ''; return s; }

  // the front of the house from the stage: gallery, circle, and row after row of the stalls.
  // o.full: with people in it, which is to say dots; o.lit: the big light on
  function house(w, h, o) {
    o = o || {};
    var r = rnd(7), cx = w / 2, lit = o.lit, s = R(0, 0, w, h, lit ? '#5a2a30' : '#2c171c');
    var arc = function (y, sag, x) { var t = (x - cx) / cx; return y + sag * (1 - t * t); };
    var row = function (y, sag, sz, c) { var n = Math.floor(w / (sz * 1.16)); return each(n, function (i) { var x = (i + 0.5) * w / n, yy = arc(y, sag, x); if (Math.abs(x - cx) < sz * 1.1 && sz > 5) return ''; return R(x - sz / 2, yy, sz, sz * 1.1, sh(c, i % 2 ? -0.05 : 0.04), sz * 0.3) + (o.full ? (r() > 0.12 ? C(x + (r() - 0.5) * sz * 0.3, yy - sz * 0.1, sz * 0.34, sh('#4a3a3a', (r() - 0.6) * 0.3)) : '') : R(x - sz * 0.42, yy + sz * 0.62, sz * 0.84, sz * 0.5, sh(c, -0.22), sz * 0.16)); }); };
    var front = function (y, sag, t) { return P('M0 ' + y + 'Q' + cx + ' ' + (y + sag * 2) + ' ' + w + ' ' + y + 'V' + (y + t) + 'Q' + cx + ' ' + (y + t + sag * 2) + ' 0 ' + (y + t) + 'Z', lit ? GILT : sh(GILT, -0.42)) + each(9, function (i) { var x = (i + 0.5) * w / 9; return C(x, arc(y, sag, x) + t * 0.5, t * 0.24, lit ? '#ffe9ae' : '#7a5c38'); }); };
    var c = lit ? '#9d3a46' : '#5a2630';
    s += R(0, 0, w, h * 0.16, lit ? '#3e1f26' : '#1c0f13') + row(h * 0.08, h * 0.03, 3.4, sh(c, -0.25)) + row(h * 0.135, h * 0.035, 3.8, sh(c, -0.2)) + front(h * 0.19, h * 0.035, 5);
    s += R(0, h * 0.3, w, h * 0.12, lit ? '#45222a' : '#1f1216', 0, op(0.7)) + row(h * 0.3, h * 0.045, 4.4, sh(c, -0.12)) + row(h * 0.37, h * 0.05, 5, sh(c, -0.08)) + front(h * 0.44, h * 0.05, 7);
    s += row(h * 0.6, h * 0.03, 5.6, sh(c, -0.06)) + row(h * 0.68, h * 0.034, 6.6, c) + row(h * 0.77, h * 0.038, 7.8, sh(c, 0.04)) + row(h * 0.875, h * 0.04, 9.4, sh(c, 0.08));
    return s;
  }

  // forty-eight burners on four brass tiers. Seen from the circle it is most of the sky
  function lights(w, h, lit) {
    var cx = w / 2, c = lit ? BRASS : '#75623e', s = L('M' + cx + ' -80V' + r1(h * 0.1), sh(c, -0.2), 2.4) + P('M' + r1(cx - 4) + ' ' + r1(h * 0.06) + 'h8l3 ' + r1(h * 0.1) + 'h-14z', c);
    var tier = [[0.16, 0.24], [0.34, 0.56], [0.56, 0.84], [0.78, 0.98]];
    s += L('M' + cx + ' ' + r1(h * 0.1) + 'V' + r1(h * 0.94), c, 3);
    s += tier.map(function (t, j) {
      var y = h * t[0], hw = w * t[1] / 2, n = 6 + j * 2, q = E(cx, y + h * 0.05, hw, h * 0.045, 'none', 'stroke="' + c + '" stroke-width="2.4"') + L('M' + cx + ' ' + r1(y + h * 0.02) + 'L' + r1(cx - hw) + ' ' + r1(y + h * 0.05) + 'M' + cx + ' ' + r1(y + h * 0.02) + 'L' + r1(cx + hw) + ' ' + r1(y + h * 0.05), c, 1.2);
      // strings of drops from this ring to the middle
      q += each(5, function (i) { var x = cx - hw + (i + 0.5) * 2 * hw / 5; return L('M' + r1(x) + ' ' + r1(y + h * 0.08) + 'Q' + r1((x + cx) / 2) + ' ' + r1(y + h * 0.19) + ' ' + cx + ' ' + r1(y + h * 0.2), lit ? '#f6ecd0' : '#8d8a84', 0.7, op(0.75)); });
      return q + each(n, function (i) { var a = Math.PI * 2 * (i + 0.5) / n, x = cx + Math.cos(a) * hw, yy = y + h * 0.05 + Math.sin(a) * h * 0.045; return R(x - 1.2, yy - 6, 2.4, 6, lit ? '#fbf3dc' : '#b5ad9c') + (lit ? E(x, yy - 8.4, 1.8, 3.2, '#ffd66e', 'class="kps-fire"') : '') + P('M' + r1(x) + ' ' + r1(yy + 2) + 'l1.6 4-1.6 3.6-1.6-3.6z', lit ? '#fff6dc' : '#9fa5a6', op(0.9)); });
    }).join('');
    return s + C(cx, h * 0.96, 4.4, c) + P('M' + cx + ' ' + r1(h * 0.98) + 'l3 6-3 6-3-6z', lit ? '#fff6dc' : '#9fa5a6');
  }

  // the work lamp: a bulb in a cage on a pole, which is all the light a theater keeps for itself
  function worklamp(h, off) { return E(0, h, 11, 2.4, '#000', op(0.28)) + P('M-9 ' + h + 'L-1.4 ' + (h - 8) + 'H1.4L9 ' + h + 'Z', '#3b3a3c') + R(-1.1, 14, 2.2, h - 20, '#55565a') + C(0, 6, 6.6, off ? '#a8a598' : '#fff2c2') + (off ? '' : C(0, 6, 3, '#fffdf0', 'class="kps-fire"')) + L('M-6.6 6H6.6M0 -.6V12.6M-4.8 1.6Q0 4 4.8 1.6M-4.8 10.4Q0 8 4.8 10.4', '#6d6a62', 0.8) + R(-3, 11.6, 6, 4, '#3b3a3c', 1); }

  // the backs of scenery: canvas on a wooden frame, numbered in black
  function back(w, h, text) { var c = '#c9b58e'; return R(0, 0, w, h, sh(c, -0.12)) + R(4, 4, w - 8, h - 4, c) + L('M4 ' + r1(h * 0.34) + 'H' + r1(w - 4) + 'M4 ' + r1(h * 0.7) + 'H' + r1(w - 4), '#a17c4c', 3.4) + L('M4 ' + r1(h * 0.34) + 'L' + r1(w - 4) + ' 4', '#a17c4c', 2.6) + R(0, 0, 4, h, '#a17c4c') + R(w - 4, 0, 4, h, '#a17c4c') + (text ? T(w / 2, h * 0.55, Math.min(9, w * 0.2), '#5d4a30', text, { b: 1, f: 'Arial,sans-serif', ls: 0.6 }) : ''); }

  // a brass speaking tube with its whistle in
  function pipe(text, o) { o = o || {}; return R(-13, -17, 26, 8.4, '#e9dfc6', 1) + T(0, -10.6, 5.4, '#4a3b28', text, { b: 1, ls: 0.4 }) + R(-3.2, 6, 6.4, o.h || 60, BRASS, 2) + R(-1.8, 6, 1.4, o.h || 60, sh(BRASS, 0.35)) + P('M-9 -3H9L5 8H-5Z', sh(BRASS, 0.14)) + E(0, -3, 9, 2.6, '#3a2f22') + (o.open ? L('M9 -2Q14 4 12 14', BRASS, 0.9) + C(12, 16, 2.6, sh(BRASS, 0.2)) : R(-3, -8, 6, 6, '#7d3b2f', 1.4) + C(0, -9, 2, BRASS)); }

  // the cash railway: a wrist of brass, a shelf and a cord
  function railway(o) { o = o || {}; return L('M0 -80V-6', BRASS, 9) + L('M-2.6 -80V-6', sh(BRASS, 0.4), 1.6) + R(-7, -10, 14, 14, sh(BRASS, 0.08), 2) + R(-7, -10, 14, 3, sh(BRASS, -0.25)) + E(0, 5, 6.6, 3, '#2b2320') + R(-19, 22, 38, 4, WOOD, 1) + P('M-15 26V31H-11L-8 26ZM15 26V31H11L8 26Z', sh(WOOD, -0.2)) + L('M14 -40V12', '#a03e3e', 1.4) + C(14, 14, 2.4, '#a03e3e') + (o.gone ? '' : R(-8, 14.6, 16, 7.4, sh(BRASS, 0.12), 3) + R(-8, 17.4, 16, 1.6, '#7d3b2f') + C(8, 18.3, 1.4, '#efe6d0')); }

  // one of the Aerial Brambles, feet at x,y, eighteen high
  function tumbler(x, y, c) { return L('M' + (x - 2.4) + ' ' + y + 'L' + x + ' ' + (y - 7) + 'L' + (x + 2.4) + ' ' + y, c, 1.9) + L('M' + x + ' ' + (y - 7) + 'V' + (y - 12), c, 3.4) + L('M' + x + ' ' + (y - 11.6) + 'L' + (x - 4.4) + ' ' + (y - 15.4) + 'M' + x + ' ' + (y - 11.6) + 'L' + (x + 4.4) + ' ' + (y - 15.4), '#e4bd98', 1.5) + C(x, y - 15.6, 2.1, '#e4bd98') + P('M' + (x - 2.1) + ' ' + (y - 15.6) + 'q0 -2.5 2.1 -2.5t2.1 2.5z', '#4a3424'); }
  // somebody standing on a stage, seen from the seats
  function extra(x, y, c, hair) { return P('M' + (x - 3.4) + ' ' + y + 'L' + (x - 2.4) + ' ' + (y - 13) + 'Q' + x + ' ' + (y - 15.6) + ' ' + (x + 2.4) + ' ' + (y - 13) + 'L' + (x + 3.4) + ' ' + y + 'Z', c) + C(x, y - 17, 2.3, '#e4bd98') + P('M' + (x - 2.4) + ' ' + (y - 17) + 'q0 -2.7 2.4 -2.7t2.4 2.7z', hair || '#4a3424'); }

  // what there is in the arch, from the front, 192 by 78. 'turn': the tumblers; 'gone': an empty box and a girl with her
  // arm out; 'night': a bare stage and some people on it; 'again': the marigolds in and the box shut; 'after': the box open
  function arch(kind) {
    var legs = each(2, function (i) { return at(i * 170, 0, each(4, function (k) { return R(k * 5.5, 0, 5.8, 74, sh(PLUSH, k % 2 ? -0.14 : 0.04)); })); }), s;
    if (kind === 'night') {
      s = R(0, 0, 192, 68, '#6e4a3c') + each(7, function (j) { return each(13, function (i) { return R(i * 16 + (j % 2 ? -8 : 0), j * 9.6 + 0.8, 14.8, 8.2, sh('#7a5444', (i * 7 + j * 5) % 4 * 0.04 - 0.06)); }); }) + at(18, 5, cloth(156, 32, { r: 12 }), ' rotate(1.4)') + P('M0 64H192V78H0Z', '#a57a4e') + E(96, 70, 60, 6, '#ffe9b4', op(0.4));
      s += at(82, 21, box(28, 50, { open: true })) + at(150, 31, worklamp(38));
      s += extra(34, 74, '#4a2a32', '#a8502f') + extra(46, 73, '#8a8f96', '#4a3424') + extra(57, 75, '#6d4a86', '#2b2320') + extra(130, 75, '#26242a', '#2b2320') + extra(141, 74, '#4a5f78', '#a9a49a') + extra(165, 75, '#7a6a55', '#ece7dc');
      return s + legs;
    }
    s = R(0, 0, 192, 78, '#2b1a20') + at(16, 2, cloth(160, 62, { r: 13 })) + P('M0 64H192V78H0Z', '#a57a4e');
    if (kind === 'turn') return s + E(94, 72, 50, 5, '#fff6d6', op(0.55)) + tumbler(78, 74, '#b8433f') + tumbler(94, 74, '#e8dfc4') + tumbler(110, 74, '#b8433f') + tumbler(86, 58, '#e8dfc4') + tumbler(102, 58, '#b8433f') + tumbler(94, 42, '#e8dfc4') + legs;
    if (kind === 'gone') return s + at(82, 21, box(28, 50, { open: true, empty: true })) + extra(54, 75, '#c9a8dc', '#2b2320') + L('M56 63L68 59', '#e4bd98', 1.6) + legs;
    s += P('M78 0H114L140 74H52Z', '#fffbe6', op(0.36)) + E(96, 73, 50, 5.4, '#fff6d6', op(0.55)) + at(82, 21, box(28, 50, kind === 'after' ? { open: true, empty: true } : {}));
    return s + extra(36, 74, '#8a8f96', '#4a3424') + extra(152, 75, '#7a6a55', '#ece7dc') + legs;
  }


  // ================================================================ FACES (64) AND THINGS (32)
  (function () {
    var k = Art.kit;
    var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin;
    var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;
    // one accent a person: what you would know them by from the back of the gallery
    var COL = { dot: '#e8a0a6', cosmo: '#eec35a', barnaby: '#f0b27a', brill: '#a4b8cd', harriet: '#b9c7a6', marguerite: '#d4bce4', ignatius: '#9cc6ee', plum: '#e8c08c', a: '#efcf6e', b: '#ecc78e' };
    var OLD = '#ecd9ae', GOLD = '#efcf6e';

    var portraits = {
      // a pillbox cap, red hair scraped back under it, and a tunic made for somebody a foot taller
      dot: function (m) {
        var c = COL.dot;
        return [
          C(45.2, 25.6, 3.5), thin('M43.6 24.4Q45.4 23.2 47 24.8M43.4 27Q45.4 28.2 47.2 27', 0.9),
          P('M23.6 27.2C22.6 21.8 25.6 18.4 31.6 18.2C38 18 41.4 21.6 40.6 27.2'),
          thin('M25.6 24.6Q28.6 20.8 33 19.4M28.6 23.6Q32.2 21 37 20.4M39.4 23.4L42.2 24', 0.9),
          A('M23.2 17.4L24.2 9.4C28.6 7.2 36.4 7.8 41.6 10.8L40.8 18.8C35.2 15.8 28.6 15.4 23.2 17.4Z', c),
          P('M23.6 14.8C29 12.8 35.8 13.4 41 16.4', { sw: 1.1 }), D(33, 10.8, 0.9),
          P(jaw(32, 26.8, 41.4, 8.5)), ears(32, 8.5, 28.8),
          thin('M23.4 18C22 27 25 37 31 41.8M40.8 18.8C42.2 27.4 39.4 37 33 41.8', 0.8),
          face(m, { ey: 30.2, by: 26.8, my: 37.2, mw: 2.2, er: 1.35 }),
          D(26, 34, 0.35), D(27.4, 35.2, 0.35), D(28.4, 33.8, 0.35), D(38, 34, 0.35), D(36.6, 35.2, 0.35), D(35.6, 33.8, 0.35),
          neck(32, 2.4, 41.4, 46.4),
          // the collar would go round her twice
          A('M22.4 47.2C26 50.8 38 50.8 41.6 47.2L43 52.4C37.6 56.6 26.4 56.6 21 52.4Z', c),
          P('M7.6 64C8 58.4 12.6 54.2 21 52.4M56.4 64C56 58.4 51.4 54.2 43 52.4'),
          thin('M12.6 56.4L16.2 64M51.4 56.4L47.8 64', 0.9),
          D(29, 59, 1), D(35, 59, 1), D(29, 62.8, 1), D(35, 62.8, 1),
          P('M22.6 53L20.4 64M41.4 53L43.6 64', { sw: 1.2 })
        ].join('');
      },
      // handsome, heavy, oiled and waxed, with a marigold in the lapel and whiting on one sleeve
      cosmo: function (m) {
        var c = COL.cosmo;
        return [
          P('M21 26.4C19.4 16.4 24.4 11 32 11C40 11 44.6 16.4 43 26.4'),
          P('M21 26.4C21.8 21.4 23.8 18.8 27 17.6C33.4 20 39.8 19.6 43 26.4', { sw: 1.4 }),
          thin('M27 17.6C31.4 14 37.6 14 42 19M26.6 15.6C30.6 12.6 36 12.4 40.4 15.4M24.6 16.6C25.6 14.6 27 13.4 28.8 12.6', 1),
          thin('M22.6 22.6l1.6 2.2M22 24.8l1.4 1.8M41.4 22.8l-1.6 2M42 25l-1.4 1.6', 1),
          P(jaw(32, 26, 44, 10.6)), ears(32, 10.6, 28.4, 5.2),
          face(m, { ey: 29.8, by: 26, my: 40, mw: 2, browW: 2.5, nose: 'round' }),
          P('M32 36.2C29.8 34.8 27.2 35.6 25.8 37.2C24.6 38.4 22.6 37.8 22.8 35.8C23.4 36.8 24.4 36.6 25 35.6C26.8 33.2 30 33.4 32 35C34 33.4 37.200 33.2 39 35.6C39.6 36.6 40.6 36.8 41.2 35.8C41.4 37.8 39.4 38.4 38.200 37.2C36.8 35.6 34.200 34.8 32 36.200Z', { f: 'currentColor', sw: 0.6 }),
          thin('M27.6 45.6Q32 47.4 36.4 45.6', 0.9),
          P('M27 44V47.4M37 44V47.4'),
          P('M27 46.4L32 50.4L37 46.4L38.4 49.6L32 50.4L25.6 49.6Z', { sw: 1.1 }),
          P('M32 51.4L26.8 49.2V54L32 51.4L37.2 49.2V54Z', { f: 'currentColor', sw: 1.1 }),
          P('M5.6 64C6.4 54.8 13.2 50.6 25 47.8M58.4 64C57.6 54.8 50.8 50.6 39 47.8'),
          P('M25 47.8C21.2 52.4 23.6 58.6 29.4 64M39 47.8C42.8 52.4 40.4 58.6 34.6 64', { sw: 1.3 }),
          D(32, 58.4, 0.8), D(32, 62.2, 0.8),
          AC(45.4, 56.4, 1.6, c, { sw: 1 }), AC(48, 58.2, 1.6, c, { sw: 1 }), AC(47, 61.2, 1.6, c, { sw: 1 }), AC(43.8, 61.2, 1.6, c, { sw: 1 }), AC(42.8, 58.200, 1.6, c, { sw: 1 }), AC(45.4, 59.2, 1.5, c, { sw: 1 }),
          thin('M9.2 60.4l3-2.2M10 63l4.6-3.4M13.4 63.6l2.2-1.600', 1), D(8.4, 62.6, 0.5), D(16.4, 60.200, 0.5), D(12.6, 56.4, 0.45)
        ].join('');
      },
      // the manager: a bald crown, side whiskers, a waistcoat you can hear, and the key of the safe on his chain
      barnaby: function (m) {
        var c = COL.barnaby;
        return [
          P('M21.4 24.8C21.2 15.4 25.6 11 32 11C38.4 11 42.8 15.4 42.6 24.8'), thin('M26.4 17.2Q28.2 14.2 31.8 13.8', 1),
          P(jaw(32, 24.8, 43.8, 10.6)), ears(32, 10.6, 27, 5),
          P('M21.2 22.6C18.4 23 17.8 26 19.2 27.2M20.200 32.4C17.4 34 17.4 38.6 20.4 40.4C22.6 42.4 26.200 42.2 27.4 40C25.2 38.4 23.6 35.6 22.8 32.2', { sw: 1.4 }),
          P('M42.8 22.6C45.6 23 46.2 26 44.8 27.2M43.8 32.4C46.6 34 46.600 38.6 43.6 40.4C41.4 42.4 37.8 42.2 36.6 40C38.8 38.4 40.4 35.6 41.2 32.2', { sw: 1.4 }),
          thin('M20.200 35.6l2 1M20.8 38.4l2.4-.2M43.8 35.6l-2 1M43.2 38.4l-2.4-.2', 0.9),
          face(m, { ey: 29, by: 25.4, my: 37.2, mw: 3.6, eyes: 'lined', nose: 'round' }),
          thin('M27 35.2q-.6 1.6.2 2.8M37 35.2q.6 1.600-.2 2.800', 0.9),
          P('M27.2 43.4L26 47L32 50.4L38 47L36.8 43.4', { sw: 1.3 }),
          P('M32 50.4L29.8 52.2L32 57.4L34.2 52.2Z', { sw: 1.1 }),
          A('M25 48L32 59L39 48L46.4 64H17.6Z', c),
          thin('M22.4 53.2V64M27.2 51.4V64M36.8 51.4V64M41.6 53.2V64M21.6 55.200H29.6M34.4 55.2H42.4M19.4 59.8H44.6', 0.9),
          P('M5.4 64C6.200 54.6 13 50.4 25 47.4M58.6 64C57.8 54.6 51 50.4 39 47.4'),
          P('M25 47.4L18.8 53.8L22 57L17.6 64M39 47.4L45.2 53.8L42 57L46.4 64', { sw: 1.3 }),
          P('M22.6 60.200C25.6 64.4 30.4 64.200 32.600 60.6', { sw: 1.7, dash: '0.2 2' }),
          C(34.6, 59.6, 1.5, { sw: 1.2 }), P('M35.8 60.6L38.8 63.2M37.8 62.4L39 61.200', { sw: 1.2 })
        ].join('');
      },
      // compact, square and wet: the cape, the collar number, the helmet under one arm
      brill: function (m) {
        var c = COL.brill;
        return [
          P('M21.6 27.4C20 18 24.2 13.4 32 13.4C39.8 13.4 44 18 42.4 27.4'),
          P('M21.8 25.4L24 22.6L26.4 24.2L29 21.6L32 23.4L35 21.4L37.6 23.8L40.2 22.4L42.2 25.4', { sw: 1.3 }),
          thin('M25.4 18.2l1-2M29.4 16.4l.4-1.8M33.6 16.4l-.2-1.8M37.6 17.6l-.8-2', 1),
          P('M22.2 27V35.200C22.8 40 26.8 42.8 32 42.8C37.2 42.8 41.2 40 41.8 35.200V27'), ears(32, 9.8, 28.6, 5),
          face(m, { ey: 30.2, by: 26.8, my: 38.2, mw: 2.6, eyes: 'tired', browTilt: 0.4, browW: 2.2 }),
          thin('M26.6 36.4l-1 2.4M37.4 36.4l1 2.4', 0.9),
          P('M26 43.4V48.2L32 52.4L38 48.2V43.4', { sw: 1.4 }), P('M26 46L32 50L38 46', { sw: 1 }),
          P('M9 64C9.8 55.200 15.4 50.8 26 48.200M55 64C54.2 55.2 48.6 50.8 38 48.200'),
          P('M32 52.4V64', { sw: 1.1 }), D(29.4, 56.4, 0.9), D(29.4, 61, 0.9),
          thin('M20.600 51.6C18.8 55.4 18.2 59.4 18.2 64', 1),
          thin('M12.8 48.8l-.9 2.2M16.6 45.6l-.8 2M9 53.200l-.8 2M51.4 47.4l-.9 2.200M55 51.4l-.8 2', 1),
          // the helmet
          A('M34.8 64C35 57.200 38.8 51.6 45.200 51.6C51.6 51.6 55.4 57.2 55.6 64Z', c, { fo: '1' }),
          P('M43.8 51.8Q45.200 48.6 46.6 51.8', { sw: 1.2 }),
          thin('M45.200 55.4L46.2 58L48.8 58.200L46.8 59.8L47.5 62.4L45.200 61L42.900 62.4L43.6 59.8L41.6 58.2L44.2 58Z', 0.9)
        ].join('');
      },
      // hair pinned flat, a pencil behind the ear, a watch pinned to a man's cardigan
      harriet: function (m) {
        var c = COL.harriet;
        return [
          P('M23 27.6C21.6 18.8 25.4 14 32 14C38.6 14 42.4 18.8 41 27.6'),
          P('M23 27.6C23.4 23.6 27.8 21.6 32 14.2C36.2 21.6 40.6 23.6 41 27.6', { sw: 1.3 }),
          thin('M25.200 21.8Q28.4 19.4 30 15.4M38.8 21.8Q35.600 19.4 34 15.4', 0.9),
          thin('M37.2 17.8l3 1.4M38 20.200l3 .4M26.8 17.8l-3 1.4', 1.1),
          P(jaw(32, 27, 43.6, 8)), ears(32, 8, 29.2),
          face(m, { ey: 30.4, by: 27, my: 38.6, mw: 1.9, browTilt: 0.3 }),
          // the pencil
          P('M41.4 31.6L49 19.6L51 20.8L43.4 32.6Z', { sw: 1.2 }), P('M41.4 31.6L40.8 34L43.4 32.6', { sw: 1 }), thin('M47.6 21.8l2 1.2', 0.9),
          neck(32, 2.9, 43, 46), P('M28 45.4C30 47.4 34 47.4 36 45.4L37 49.4C34 51.8 30 51.8 27 49.4Z', { sw: 1.2 }), D(32, 54.4, 0.6), D(32, 58, 0.6), D(32, 61.6, 0.6),
          A('M11.6 64C12.4 55.4 17.4 51.4 26.8 48.8L30 64Z', c), A('M52.4 64C51.6 55.4 46.6 51.4 37.200 48.8L34 64Z', c),
          thin('M24.8 49.6L27 64M39.2 49.6L37 64', 0.9),
          // her watch, upside down to everybody but her
          P('M43.6 52.8V54.2', { sw: 1.1 }), D(43.6, 52.2, 0.8), C(43.6, 57.600, 3.4, { sw: 1.3, f: '#fffdf6', fo: '.9' }), thin('M43.6 57.600V55.4M43.6 57.600L45.200 58.4', 1)
        ].join('');
      },
      // the paint is off one half of her face, and the pins are giving up
      marguerite: function (m) {
        var c = COL.marguerite;
        return [
          P('M21.8 27.6C19.8 17.4 25 12 32.4 12C40.200 12 44.600 17.4 42.6 27.6'),
          P('M22.4 26C25.6 23.4 28.4 21.200 29.200 17C32.4 21.4 38.6 22.6 42 26', { sw: 1.3 }),
          thin('M25.4 19.6Q27.6 17.6 28.200 14M39.6 20.200Q37 17.8 36.4 14', 0.9),
          P('M21.8 27.6C19.800 33 21.8 37.4 19.4 42.600C18.8 44.200 19.4 45.8 20.6 46.4M22.6 31C21.6 35.600 23.800 39.4 22.200 44', { sw: 1.2 }),
          P('M42.8 27.6C45.4 30.4 43.8 34 46 36.6', { sw: 1.2 }),
          P('M39.4 13.8L43.8 9.4M42.2 16.8L47.2 14', { sw: 1.1 }), D(44.2, 9, 0.9), D(47.7, 13.7, 0.9),
          P(jaw(32, 27, 42, 8.2)),
          face(m, { ey: 30.4, by: 26.8, my: 37.8, mw: 1.9, er: 1.3 }),
          // the half that is still on the stage
          thin('M37.6 28.600l1.600-1.2M38.200 29.8l1.900-.6M34.600 28.4l-.4-1.4', 1), AC(37.200, 34.4, 1.8, c, { sw: 0 }), D(34.8, 39.6, 0.5),
          thin('M31.8 22.4C30.8 26.4 32.8 29.2 31.8 33', 0.7),
          neck(32, 2.6, 41.8, 47),
          A('M9.6 64C10.4 55.6 15.6 51.2 26 48C27.4 55 24.200 60 19 64Z', c), A('M54.4 64C53.6 55.6 48.4 51.2 38 48C36.6 55 39.8 60 45 64Z', c),
          thin('M13 60.600L16.6 64M15.6 56.6L20.4 61.6M20.200 53.200L23.4 57.4M51 60.600L47.4 64M48.4 56.6L43.6 61.6M43.8 53.200L40.6 57.4', 0.9),
          P('M25.4 57.6Q32 53.6 38.6 57.6', { sw: 1.3 }),
          D(28.6, 59.4, 0.6), D(32, 58.6, 0.6), D(35.4, 59.4, 0.6), D(30.2, 62, 0.6), D(33.8, 62, 0.6), D(26.6, 62.4, 0.6), D(37.4, 62.4, 0.6)
        ].join('');
      },
      // stooped, cropped, steel spectacles on his forehead, and a stub of blue chalk where another man would keep a pencil
      ignatius: function (m) {
        var c = COL.ignatius;
        return [
          P('M23 29.6C21.8 21.6 25.6 17.2 32 17.2C38.4 17.2 42.200 21.6 41 29.6'),
          thin('M24.4 21.6l-1.6-1.200M26.200 19.4l-1.200-1.6M28.8 17.8l-.7-1.8M32 17.2V15.200M35.200 17.8l.7-1.8M37.8 19.4l1.200-1.6M39.6 21.6l1.600-1.200', 1.1),
          C(28.2, 24.4, 2.9, { sw: 1.2 }), C(35.8, 24.4, 2.9, { sw: 1.2 }), P('M31 23.8Q32 23 33 23.8M25.3 24.2L22.8 26M38.7 24.2L41.2 26', { sw: 1.1 }),
          P('M23.2 28.4V33C23.4 37.6 26.8 41.2 28 44C29 46 35 46 36 44C37.200 41.200 40.6 37.6 40.8 33V28.4'), ears(32, 8.8, 31, 5.2),
          face(m, { ey: 32.6, by: 29.4, my: 41, mw: 2.1, eyes: 'lined' }),
          thin('M26.8 37.6l.6 3.200M37.200 37.6l-.6 3.2', 0.9),
          // the chalk
          A('M16.600 28.8L22.4 23.8L24 25.6L18.200 30.6Z', c, { sw: 1.3 }),
          neck(32, 3, 45.6, 49), P('M27.4 48.200C29.6 51.200 34.4 51.200 36.6 48.200L37.6 51.6C34.6 54.6 29.4 54.6 26.4 51.6Z', { sw: 1.2 }),
          P('M8 64C8.200 57 13 52.6 26.4 50.6M56 64C55.8 57 51 52.6 37.6 50.6'),
          P('M23.4 64V58.6H40.6V64', { sw: 1.4 }), P('M23.4 58.6L20.8 51.8M40.6 58.6L43.2 51.8', { sw: 1.3 }),
          A('M27.6 60.600Q30 59.4 31.4 60.8T35 61.4L33.6 63.4Q30 64 28 62.6Z', c, { sw: 0 })
        ].join('');
      },
      // seventy, small, round, in a flat cap, with Bellows
      plum: function (m) {
        var c = COL.plum;
        return [
          P('M20.200 21C19 12.8 24.8 8.6 32 8.6C39.8 8.6 45.4 12.6 44.2 20.4', {}), P('M20.200 21C26 17.4 38 17.200 44.2 20.4C46.4 21.4 47.6 22.8 47.8 24C41 24.6 28.6 24.2 20.200 21Z'),
          D(32, 8.4, 1), thin('M31.4 9.4C28 12 26.4 15 26 18.6M33 9.4C36.4 12 38.200 15 38.6 18.4', 0.9),
          P('M21.4 23C21 34.6 25.6 40.6 32 40.6C38.4 40.6 43 34.6 42.600 24'), ears(32, 10.8, 26.4, 4.8),
          P('M21 31C18 32.200 17.8 36.4 20.4 38C22.4 39.6 25.200 39 26 37C24.200 35.4 23 33.4 22.4 30.8M43 31C46 32.2 46.200 36.4 43.6 38C41.6 39.6 38.8 39 38 37C39.8 35.4 41 33.4 41.6 30.8', { sw: 1.4 }),
          thin('M20 34.4l2 .8M21.4 37l2-.4M44 34.4l-2 .8M42.6 37l-2-.4', 0.9),
          face(m, { ey: 28.4, by: 25.6, my: 35.4, mw: 2.3, eyes: 'lined', nose: 'round' }),
          P('M11 57C12.8 49 18.6 45.200 27 43.4L32 48L37 43.4C45.4 45.2 51.200 49 53 57'),
          D(32, 51, 0.8), thin('M27 43.4C26.6 47 27.200 49.6 28.4 51.6', 0.9), P('M27.4 51.200L29.4 50.6L30.6 55.4L29.4 56.6Z', { sw: 1 }),
          // the cat
          A('M10.6 64C9.4 60 11 56.8 13.8 56.4L13.200 51.8L17.200 54.6H21L25 51.8L24.4 56.6C33 53.4 50.8 53.200 54.4 64Z', c, { fo: '1' }),
          thin('M14.6 59.4q1.400 1.300 2.8 0M20.600 59.4q1.400 1.300 2.8 0M18.4 61.6h1.200M32 56l.6 3M36.600 55.6l.4 3M41.200 56v3M45.600 57.200l-.4 2.8M49.4 59.4l-.8 2.4', 1.1),
          thin('M11.4 61.4l-3.6-.6M11.4 62.800l-3.600.4M26.2 61.4l3.200-.6M26.200 62.8l3 .4', 0.8)
        ].join('');
      },
      // Alma: dark hair in a knot with one gray streak in it, a plain dark jacket with a brass M on the lapel
      you_a: function (m) {
        var c = COL.a;
        return [
          C(33.4, 9.4, 4.6), thin('M30.8 8.4Q33.4 6 36.200 8.2M30.6 10.8Q33.4 13 36.4 10.6', 1),
          P('M22.4 27.4C21 18.4 25.200 13.8 32 13.8C38.8 13.8 43 18.4 41.6 27.4'),
          P('M22.4 26C25 21.6 29 19.6 33.4 19.8C37.6 20 40.4 22.200 41.6 26', { sw: 1.3 }),
          // everything but the streak
          thin('M24.4 21.8Q26 16.8 30 14.200M26.4 20.8Q28 17 31 14.2M28.6 20.200Q30 17 32 14.2M38.8 21.4Q38.200 17 36 14.4M40.4 22.8Q40.200 18.6 38 15.4', 1),
          A('M31.4 19.8Q32.4 16.8 33 14L35 14.200Q35.6 17 35.200 20Z', '#e7e4dc', { sw: 0.9 }),
          P(jaw(32, 26.6, 42.4, 8.8)), ears(32, 8.8, 29),
          face(m, { ey: 30.2, by: 26.8, my: 37.8, mw: 2.3 }),
          thin('M27.200 36.200q-.4 1 .2 1.8M36.8 36.200q.4 1-.2 1.8', 0.8),
          neck(32, 3, 42, 46.4),
          P('M10 64C10.8 55 16.4 50.4 26.4 47.4M54 64C53.2 55 47.6 50.4 37.6 47.4'),
          P('M26.4 45.8L32 53.6L37.600 45.8', { sw: 1.2 }),
          P('M26.4 46.8L20.8 52.4L26.4 56L32 64L37.600 56L43.200 52.4L37.600 46.8', { sw: 1.4 }),
          AC(46.4, 58.4, 4, c, { sw: 1.2 }), P('M44.4 60.200V56.8L46.4 59L48.4 56.8V60.200', { sw: 1.1 }),
          // the keys
          C(19, 57.4, 2.7, { sw: 1.3 }), P('M17.8 59.8L15.8 63.600M20 60L21.400 63.8', { sw: 1.3 }), thin('M16.200 62.6l1.400.8M21 62.4l1.400-.6', 1)
        ].join('');
      },
      // Reuben: sandy hair, a long face, no collar to speak of, and a folding rule in the top pocket
      you_b: function (m) {
        var c = COL.b;
        return [
          P('M22.2 27C20.4 17.6 24.600 12.6 32.200 12.4C39.8 12.2 43.8 17.4 41.8 27'),
          P('M22.4 25.2C23.4 21.8 26 21.8 27.4 19.200C30.4 21.4 34.8 21.4 37 18.8C38.6 21 41 21.6 41.6 25.200', { sw: 1.3 }),
          P('M27.8 13.200C27.8 10.8 29.6 9.4 32 9.8M31.8 12.4C32.6 10 35 9 37.200 10M36.4 13.2C37.8 11.8 39.6 11.8 41 13', { sw: 1.2 }),
          thin('M27.4 19.200Q28.600 17 28.4 15.200M37 18.800Q36.6 16.6 35.4 15', 0.9),
          P(jaw(32, 26.2, 45.4, 8.6)), ears(32, 8.6, 29.2, 5.2),
          face(m, { ey: 30.6, by: 27, my: 39.8, mw: 2.4 }),
          thin('M27 37.4l-.4 2.6M37 37.4l.4 2.6', 0.8),
          neck(32, 3.4, 44.4, 48),
          P('M26.8 46.6L22.8 51.6L29.4 56L32 52.4L34.600 56L41.200 51.6L37.200 46.6', { sw: 1.4 }), P('M32 52.4V64', { sw: 1 }), D(32, 57.6, 0.6), D(32, 61.6, 0.6),
          P('M9 64C9.8 55.6 15 51 26 48.4M55 64C54.200 55.6 49 51 38 48.4'),
          thin('M20.4 51.200L21.800 64M43.6 51.200L42.200 64M23 50.200L24.6 64M41 50.200L39.4 64', 0.9),
          A('M42.6 58.2V50.4L45.200 49.6V58.200Z', c, { sw: 1.2, fo: '1' }), A('M45.200 58.200V51L47.8 51.8V58.200Z', c, { sw: 1.2, fo: '1' }), thin('M42.6 52.600h1.200M42.6 54.6h1.200M42.6 56.6h1.200M47.8 54h-1.200M47.8 56h-1.2', 0.8),
          P('M40.8 58.2H49.600V64M40.8 58.2V64', { sw: 1.3 })
        ].join('');
      }
    };

    function sheet(c, inner, d) { return A(d || 'M7 4H25V28H7Z', c) + inner; }
    // a silk hat, standing on its brim
    function silkHat(y, c, more) { return P('M9.4 ' + (y - 14.4) + 'L10.4 ' + y + 'M22.6 ' + (y - 14.4) + 'L21.6 ' + y) + A('M9.4 ' + (y - 14.4) + 'Q16 ' + (y - 17.4) + ' 22.6 ' + (y - 14.4) + 'Q16 ' + (y - 11.4) + ' 9.4 ' + (y - 14.4) + 'Z', c, { sw: 1.2 }) + P('M3.4 ' + (y - 1.4) + 'Q5.6 ' + (y + 1) + ' 10.4 ' + (y + 0.8) + 'H21.6Q26.4 ' + (y + 1) + ' 28.6 ' + (y - 1.4) + 'Q26.4 ' + (y + 3.8) + ' 16 ' + (y + 3.8) + 'T3.4 ' + (y - 1.4) + 'Z') + P('M10.1 ' + (y - 3.4) + 'Q16 ' + (y - 1.6) + ' 21.9 ' + (y - 3.4), { sw: 1.1 }) + (more || ''); }

    var items = {
      // folded once, a marigold at the top, the turns in two columns
      program: function () { return P('M16.6 5L25.4 3.8V26.6L16.6 28.2', { sw: 1.3 }) + A('M6.6 3.8L16.6 5V28.2L6.6 26.6Z', '#f4cf8a') + C(11.6, 9.8, 1.200, { sw: 1 }) + thin('M11.6 6.4v1.200M11.6 12v1.200M8.200 9.600h1.200M13.800 10h1.200M9.200 7.200l.8.8M14 7.600l-.8.8M9.200 12.200l.8-.8M14 12.600l-.8-.8', 1) + thin('M8.600 16.4l6 .6M8.600 19l6 .6M8.600 21.600l4 .4M18.6 9l5-.6M18.600 12l5-.6M18.600 15l5-.6M18.600 18l3.600-.4M18.600 21l5-.6', 0.9); },
      // the stalls, A to N, one seat inked over
      plan: function () { return A('M5 4.6H27V27.4H5Z', '#cfe0ea') + P('M9.6 4.6Q16 9.8 22.4 4.6', { sw: 1.2 }) + thin('M8 12.6Q16 15.6 24 12.6M8 15.8Q16 18.800 24 15.800M8 19Q16 22 24 19M8 22.200Q16 25.200 24 22.2', 1) + R(17.3, 12, 2.6, 2.6, 0.4, { f: 'currentColor', sw: 0.8 }) + thin('M6.600 12.600h.4M6.6 15.8h.4M6.600 19h.4M6.600 22.200h.4', 1.2); },
      // two blades, a bone handle, brass at both ends
      knife: function () { return A('M4.4 20.2L17.8 12.6C19.6 11.8 21.4 14.4 19.8 15.8L7.2 24.4C4.6 25.800 2.400 21.800 4.400 20.200Z', '#efe2c4') + P('M17.8 12.6L27.4 5.4C27.8 9.8 25.4 13 19.8 15.8Z') + P('M15.800 13.800L18 17M6.200 19.200L8.400 23.4', { sw: 1.1 }) + D(8.800, 21.4, 0.6) + D(14.200, 17.6, 0.6) + thin('M20.4 12.4L25.6 8.4', 0.9) + P('M10.8 16.6L12.600 9.2Q14.8 10.600 13.6 15', { sw: 1.2 }) + thin('M9.8 19.800l2.6-1.600', 0.8); },
      // nickel, a bull's-eye, a wire handle
      handlamp: function () { return P('M10 8.200Q10.200 3.400 15.400 3.400T20.800 8.2', { sw: 1.2 }) + P('M11.4 8.2H19.4L20.800 11.2H10Z') + P('M9.4 11.2H21.4V26H9.4Z') + P('M8 26H22.8V28.600H8Z', { sw: 1.2 }) + AC(15.4, 18.2, 4.4, '#f6dc8a') + C(15.4, 18.2, 2.3, { sw: 1 }) + thin('M13.6 16.6q.8-1.200 2-1.200', 0.9) + P('M21.400 14.4H24.200V21.6', { sw: 1.2 }) + thin('M25.4 15.8l3-1.4M25.8 18.4H29M25.4 21l3 1.400', 1) + thin('M10.8 13.200q.6 1.200 1.800 1', 0.9); },
      // on a clip: seven cues, one struck out by another hand
      cuesheet: function () { return A('M6.4 5.4H25.6V28.4H6.4Z', '#dfe5dc') + P('M12.200 7.200V4.400H14.400Q14.4 2.600 16 2.600T17.600 4.400H19.800V7.200Z', { sw: 1.2 }) + thin('M9 10.8h2.600M9 13.4h2.600M9 16h2.600M9 18.600h2.600M9 21.200h2.600M9 23.800h2.600M9 26.200h2.600M14.200 10.800h8.400M14.200 13.400h6M14.200 16h8.400M14.200 18.600h5M14.200 23.800h7M14.200 26.200h5', 0.9) + thin('M14.200 21.200h7.400', 0.9) + P('M13.200 20.200L23.200 22.400', { sw: 1.6 }); },
      // photographs, a staple, and red letters on cream
      flipbook: function () { return P('M8.400 26.6L27.4 24.4V9.6', { sw: 1 }) + P('M8.200 27.800L28.6 25.600V10.6', { sw: 1 }) + A('M5.4 7.200L25.8 5V21.4L5.4 25.200Z', '#f0b0a4') + thin('M7.400 9v3M7.400 19.600v3', 1.4) + P('M11.4 11.200L22.8 9.800M11.4 14.200L20.200 13.200', { sw: 1.4 }) + P('M14.6 16.800H18.400V21.800H14.600ZM13.400 22.4L19.800 21.200', { sw: 1.1 }) + thin('M27.4 12.4l1-.2M27.400 15.400l1-.2M27.4 18.4l1-.2M27.4 21.400l1-.200', 0.8); },
      // letterpress, red and black, from 1906
      oldbill: function () { return A('M7.400 3.600H24.800L25.200 9L24.6 14L25.400 20L24.6 28.200L19 27.600L14 28.400L7 27.800L7.600 20L6.800 13Z', OLD) + P('M10.200 8H21.8', { sw: 1.9 }) + thin('M11.4 11.200H20.600M13 13.400H19', 0.9) + P('M12 16.200H20V22.200H12ZM12 18H20', { sw: 1.1 }) + thin('M13.200 20.200q1-.8 2 0t2 0 1.600 0M10.6 25h10.800', 0.9); },
      // jet, steel, a little bent
      hatpin: function () { return P('M8.600 8.800C13 14.600 17 18.400 27.600 27', { sw: 1.4 }) + AC(7, 6.800, 3.1, '#b7a8c8') + thin('M5.800 6.200q.4-1.200 1.600-1.200', 0.9) + P('M13.600 15.200Q12.600 18.200 10 18.800', { sw: 0.9 }) + P('M9.800 17.600L11 22.600L7.200 27.400L3 26.200L4.600 20.400Z', { sw: 1.2 }) + thin('M5.800 22.400l3 .8M5 24.400l2.600.6', 0.8); },
      // twelve teeth, a square hole, a tag
      pinion: function () {
        var d = ''; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6, q = function (r, b) { return (13.4 + Math.cos(b) * r).toFixed(1) + ' ' + (13.4 + Math.sin(b) * r).toFixed(1); }; d += (i ? 'L' : 'M') + q(7.6, a - 0.2) + 'L' + q(10, a - 0.12) + 'L' + q(10, a + 0.12) + 'L' + q(7.6, a + 0.2); }
        return A(d + 'ZM11.4 11.400V15.400H15.400V11.400Z', GOLD, { fr: 'evenodd' }) + C(13.4, 13.4, 5.4, { sw: 0.9 }) + P('M15.200 15.200Q18.4 19 20.600 20', { sw: 0.9 }) + P('M20 18.600L25 19.200L28.600 23.400L26 28.600L20.400 27L19.200 22Z', { sw: 1.2 }) + D(21.800, 20.6, 0.5) + thin('M21.800 23.200l4.400.8M22 25.200l3.200.8', 0.8);
      },
      // out of the book by the stage door
      page: function () { return P('M6.4 5.200L8 3.800L9.4 5L11 3.800L12.6 5L14.200 3.800L15.800 5L17.400 3.800L19 5L20.600 3.800L22.200 5L23.800 3.800L25.600 5.200V28H6.400Z', { f: '#d6e3cc', fo: '.85' }) + P('M6.4 9H25.600M15.600 5V28M20.600 5V28', { sw: 1 }) + thin('M8.400 12h5.400M8.400 15h4M8.400 18h5.400M8.400 21h3.400M8.400 24h5M17 12h2M17 15h2M17 18h2M17 21h2M17 24h2M22 12h2M22 15h2M22 21h2M22 24h2', 0.9); },
      // sixteen bars cut in blue pencil
      bandpart: function () { return A('M5 4.400H27V27.600H5Z', '#f6ecd2') + thin('M7.4 8.400H24.6M7.4 9.800H24.6M7.400 11.200H24.6M7.4 15.400H24.6M7.4 16.800H24.6M7.4 18.200H24.6M7.4 22.400H24.6M7.400 23.800H24.6M7.400 25.200H24.6', 0.6) + D(10, 10.800, 1) + D(14, 9.400, 1) + D(18, 11, 1) + D(22, 8.800, 1) + thin('M11 10.800V7M15 9.400V6M19 11V7.200M23 8.800V5.800', 0.9) + D(10, 24.600, 1) + D(16, 23, 1) + thin('M11 24.600V21M17 23V20', 0.9) + P('M8.400 19.400L23.6 14M8.400 14L23.600 19.400', { sw: 1.9, s: '#4a7fc4' }); },
      // six weights, six times, in violet ink
      cards: function () { return P('M12.600 5.200L27.200 8.200L24.6 20.800L22.200 20.400', { sw: 1.2 }) + P('M8.600 6.400L23.400 7.400L22.400 20.200', { sw: 1.2 }) + A('M4.600 9.600H20.6V25.600H4.6Z', '#dccaf0') + thin('M7 12.600h7M7 14.800h4.600', 0.9) + P('M7.4 18.400h2.200M11 18.400h2.200M14.600 18.400h2.200M7.400 20.400h9.400', { sw: 1.3 }) + thin('M7 23.200h5.400', 0.9) + C(17.200, 13.200, 1.500, { sw: 1 }) + thin('M17.200 13.200V12.200', 0.8); },
      // number 13, buff
      ticket: function () { return A('M4 9.400H28V13.600A2.400 2.400 0 0 0 28 18.400V22.600H4V18.400A2.400 2.400 0 0 0 4 13.600Z', '#eecb94') + thin('M21 9.400V22.600', 0.9) + P('M9.400 13.400L11 12.200V19.600M9.600 19.600H12.4', { sw: 1.6 }) + P('M14.6 12.800Q16.800 11.400 17.600 13.200Q17.800 15.200 15.6 15.600Q18.200 15.800 17.800 18.200Q17 20.200 14.4 19', { sw: 1.6 }) + thin('M23 13h3M23 15.600h3M23 18.200h2', 0.9); },
      // for a big man, on a hanger, a velvet collar
      overcoat: function () { return P('M16 6.200V4.800Q16 3 17.600 3.200T18 5.400', { sw: 1.2 }) + P('M11.400 7.600L16 5.800L20.600 7.600L26 11L27.600 22.600L23.400 23.2L22.600 16.400L23.400 28.600H8.600L9.400 16.400L8.600 23.200L4.4 22.600L6 11Z') + A('M11.4 7.600Q16 9.600 20.600 7.600L22 11.400L16 16.600L10 11.400Z', '#a99bc0') + P('M16 16.6V28.600', { sw: 1.1 }) + D(13.600, 19.200, 0.7) + D(13.6, 22.200, 0.7) + D(13.600, 25.2, 0.7) + thin('M18.4 21.8h4', 1); },
      // number 41, the brim rubbed gray
      operahat: function () { return silkHat(24, '#cbd0d4', thin('M5 24.800l1.200-1M7.400 26.200l1.4-1.2M24.600 26.200l-1.400-1.200M27 24.800l-1.200-1M10 27.200l.8-1.200M22 27.200l-.8-1.2', 0.9) + P('M13.200 8.800V11.200M13.200 10.200H15.200M14.800 8.800V11.200M18 8.600V11.2', { sw: 1 })) + thin('M11 13.600l10 .2M11 16.600l10 .2', 0.7); },
      // brushed, on its block
      operahat2: function () { return silkHat(18.600, GOLD, thin('M12.400 6.600Q13 12 13 16M14.4 7Q14.600 11 14.6 14', 0.8)) + P('M12.4 22.400Q12.6 26.200 10 28.400H22Q19.4 26.200 19.600 22.400', { sw: 1.3 }); },
      // kid, right hand, a green silk mend
      whiteglove: function () { return P('M21.6 28.2L22.6 17.6C22.8 15.4 23.6 13 23 11.6C22.4 10.4 21 10.6 20.6 11.8L19.8 15L20 6.400C20 5 18 5 17.800 6.400L17.200 13.800L16.600 4.800C16.400 3.400 14.400 3.600 14.400 5L14.600 14L13.200 6.600C12.900 5.200 11 5.600 11.200 7L12.200 15.200L10.600 11.800C10 10.600 8.200 11.200 8.600 12.600L10.600 20.400C11.200 23 11.6 25.600 11.8 28.200Z', { f: '#fdfcf6', fo: '.9' }) + P('M11.600 25H21.800', { sw: 1.1 }) + thin('M14.800 17.200V21M17 17V21', 0.9) + P('M10.200 17.8l2 .4M10.6 19.4l2 .200M11 21l2 .2M11.200 22.600l2 .2', { sw: 1.4, s: '#3f9a63' }); },
      // brown wax, CUES
      cylinder: function () { return A('M7.400 9.400V23.400Q7.400 27 16 27T24.6 23.400V9.400', '#d6a878') + E(16, 9.400, 8.600, 3.600, { sw: 1.4 }) + E(16, 9.400, 4.400, 1.800, { sw: 1.1 }) + thin('M7.400 14Q7.400 17.600 16 17.600T24.600 14M7.400 16.4Q7.400 20 16 20T24.6 16.4M7.400 18.800Q7.400 22.400 16 22.400T24.6 18.8', 0.8); },
      // a child began it
      sampler: function () { return A('M6 5.400H26V26.600H6Z', '#f3ead4') + P('M8.800 8.200H23.200V23.800H8.800Z', { sw: 0.8, dash: '1.6 1.2' }) + P('M10.600 14.200L12.200 10.400L13.800 14.200M11.200 12.800H13.200M15.200 10.600V14.200H16.400Q17.800 14 17.400 12.600Q17.600 10.600 16.400 10.6ZM15.200 12.400H17M21.4 11.200Q19.200 9.800 19.200 12.400T21.4 13.800', { sw: 1.1, s: '#3f9a63' }) + P('M11 17.400H21', { sw: 1.1, s: '#3f9a63', dash: '1.2 1' }) + P('M11 20.600q1.600-2 3.200 0t3.200 0', { sw: 1.2, s: '#3f9a63' }) + P('M17.400 20.600Q22 18.400 27.4 24.600', { sw: 0.9, s: '#3f9a63' }) + P('M24.4 27.800L29 22', { sw: 1.3 }); },
      // the same book, six years before, and one line that nobody finished
      page2: function () { return A('M6.4 4H25.600V28H6.4Z', OLD) + thin('M6.4 12H25.6M6.4 20H25.600', 0.6) + P('M6.4 7.600H25.600M16 4V28M20.800 4V28', { sw: 1 }) + thin('M8.400 10h5.400M8.400 14.400h4.4M8.400 22.600h5M8.400 25.600h4M17.400 10h2M17.400 14.400h2M17.400 22.600h2M17.400 25.600h2M22 10h2M22 14.400h2M22 22.600h2M22 25.600h2', 0.9) + P('M8.400 17.600h5.600M17.400 17.600h2', { sw: 1.5 }) + R(21.6, 16, 3.200, 3, 0.4, { sw: 1.1 }); },
      // the tank, the lid, and the catch that should have worked
      drawing: function () { return A('M4.4 6H27.600V26H4.400Z', '#cfe3ee') + P('M8 12.6H17.4V22.4H8ZM8 14.600H17.4M7 12.600H18.400', { sw: 1.2 }) + thin('M8.800 16.600q1.200-1 2.400 0t2.400 0 2.600 0M8 24.200h9.400M8 23.600v1.200M17.400 23.600v1.200', 0.9) + C(22.600, 12, 2.800, { sw: 1.1 }) + thin('M20.800 11.400h2.200v1.8M17.600 12.800l2.200-.6', 0.9) + P('M20.600 23.200q1-1.400 1.800 0t2.4-.6', { sw: 1 }); },
      // brown, and pasted to a sheet of office paper
      cutting: function () { return P('M5 4.400H27V27.600H5Z', { sw: 1.1 }) + A('M8 7.200L23.6 6.600L24.200 13L23.800 19L24.200 24.800L8.4 25.200L7.800 18Z', OLD) + P('M10.200 10H21.800M10.200 12.200H18.600', { sw: 1.5 }) + thin('M10.200 15h4.800M10.200 17h4.800M10.200 19h4.800M10.200 21h4.800M10.200 23h3M17 15h4.800M17 17h4.800M17 19h4.800M17 21h3.4', 0.8); },
      // Monday's bill, corrected on Friday
      proof: function () { return A('M8 3.400H24V28.600H8Z', '#f7efdd') + P('M10.400 7.400H21.6M11.600 10.400H20.400', { sw: 1.600 }) + thin('M11 13.600H21M12.6 16H19.400M11 18.400H21M11 20.800H17', 0.9) + P('M10 9.400q6 2.800 12-.4M20.600 13.600l5.400-2.200M24.4 10.600l1.800.8-.8 1.800', { sw: 1.3, s: '#4a7fc4' }) + R(17.800, 21.600, 4.800, 4.200, 0.6, { sw: 1.1, t: 'rotate(-8 20 23.600)' }) + thin('M18.8 23.800l2.800-.4', 0.8); },
      // flimsy, pink, a carbon copy
      receipt: function () { return A('M7 4H25V26.400L23 28L21 26.400L19 28L17 26.400L15 28L13 26.400L11 28L9 26.400L7 28Z', '#f3b9c4') + P('M10 7.400H18', { sw: 1.5 }) + thin('M10 11.400h7M10 14.200h5.600M10 17h7M20 11.400h2.400M20 14.200h2.400M20 17h2.400M19 19.200h3.600', 0.9) + P('M10.400 23q1.400-2.600 2.800-.4t2.600-.8 2.400.6', { sw: 1.1 }); },
      // from above and in front, with question marks
      sketch: function () { return P('M4.4 6.400H14.800V26.400H4.4Z') + A('M14.800 6.400H27.6V26.400H14.8Z', '#dfe5dc') + thin('M4.4 9h-1.600M4.400 13h-1.600M4.4 17h-1.600M4.400 21h-1.600', 1.1) + P('M17.800 10H24.6V20.600H17.8ZM21.200 10V20.600', { sw: 1.2 }) + thin('M17.800 23.200h6.800M17.800 22.400v1.600M24.600 22.400v1.600', 0.9) + P('M6.800 10H12.400V15.600H6.800ZM6.800 10L9.600 13L12.4 10', { sw: 1.1 }) + P('M8.600 19q.200-1.600 1.500-1.400t.4 2.200l-.9.9', { sw: 1.1 }) + D(9.600, 22.6, 0.6); },
      // a ring in the top, 7 LB, one corner darkened
      weight: function () { return P('M12.800 9.400V7.400A3.200 3.200 0 1 1 19.200 7.400V9.4', { sw: 1.7 }) + A('M10 9.4H22L25.4 14V26.4Q25.400 28 23.800 28H8.200Q6.600 28 6.600 26.400V14Z', GOLD) + P('M6.600 14H25.4', { sw: 1.1 }) + P('M10.200 17.800H13.800L11.600 23.6M16.400 17.800V23.600H18.800M20.600 17.800V23.600Q23.200 23.800 23.200 22Q23 20.600 20.600 20.600Q22.800 20.400 22.600 19Q22.200 17.600 20.600 17.800Z', { sw: 1.4 }) + P('M7 24.2L10.4 27.800M7 26.200L8.600 27.800M7.200 22.200L12.600 27.8', { sw: 1.3 }); },
      // black silk, scarlet inside, a chain at the neck
      cloak: function () { return P('M9.400 6.400Q5 16 4 27.400Q10 24.800 16 27.4T28 27.400Q27 16 22.600 6.400') + A('M11.400 7.400L16 9.400L20.6 7.400Q23 16.400 21.400 25.800Q18.600 25.600 16 26.400Q13.400 25.600 10.600 25.800Q9 16.4 11.4 7.400Z', '#ef8f86') + P('M9.4 6.400Q9.200 3.600 12.200 3.800L16 9.400L19.800 3.800Q22.800 3.600 22.6 6.4', { sw: 1.3 }) + P('M11.800 7.400Q16 12.400 20.200 7.4', { sw: 1.3, dash: '1.2 1' }) + thin('M4.600 28.800q3-1.400 5.400-1M22.6 28q2.800-.2 5 .8', 0.9); },
      // half a face
      mask: function () { return P('M4 11.4C8 8.200 12.6 8.800 16 11C19.4 8.800 24 8.200 28 11.4C28.600 16.800 26 21.800 21.6 21.800C18.8 21.800 17.600 19 16 17.200C14.4 19 13.200 21.800 10.4 21.800C6 21.800 3.400 16.800 4 11.4ZM7.800 14.4C9.200 17.400 12 17.4 13.6 15.200C12 13 9.800 12.800 7.800 14.400ZM24.200 14.400C22.8 17.400 20 17.4 18.400 15.200C20 13 22.200 12.800 24.200 14.4Z', { f: '#b9a9cf', fo: '.85', fr: 'evenodd' }) + P('M4.2 12.800Q1.200 17.6 5.4 24.400M27.800 12.8Q30.800 17.6 26.6 24.4', { sw: 1 }); },
      // bent into a shallow curve, a cross over the king
      shilling: function () { return A('M8.4 6.600C15 3.400 23.4 7 25.6 14C27.8 21.400 23.600 27.400 17.4 27C10.600 26.600 5.200 21.600 4.800 15.600C4.600 11.6 5.800 8 8.400 6.600Z', '#cfd6da') + P('M10.400 9.400C15 7.200 20.800 9.800 22.6 14.800C24.200 20 21.4 24 17.200 23.800', { sw: 0.9 }) + P('M12.400 20.800Q14.6 20.600 14.400 18.800Q11.8 18 12.200 14.800Q13 11.8 16 12.200Q19 13 18.6 16.600Q18.200 18.8 19.600 21.200', { sw: 1.1 }) + P('M10.400 12L20.800 21.6M20 11.200L11.4 22.200', { sw: 1.6 }); },
      // folded and unfolded until it is nearly cloth
      cutting2: function () { return A('M5.600 6.4L16 5L26.4 6.400L26 16L26.600 26L16 27.400L5.400 26L6 16Z', OLD) + P('M16 5V27.4M6 16H26', { sw: 1.1, dash: '1.6 1' }) + P('M8.400 9.600H13.800M18.200 9.600H23.6', { sw: 1.500 }) + thin('M8.400 12.400h5.400M18.200 12.400h5.400M8.400 19h5.400M8.400 21.400h5.400M8.400 23.800h3.6M18.200 19h5.4M18.200 21.400h5.400M18.200 23.800h4', 0.8); },
      // mother-of-pearl and brass, one eyepiece chipped
      glasses: function () { return A('M4.600 13.200L8 6.800H13L14.200 13.200V23.400H4.600ZM17.800 13.200L19 6.800H24L27.400 13.200V23.4H17.800Z', '#eadcf0') + P('M4 23.400H14.800V26.400H4ZM17.200 23.400H28V26.4H17.200Z', { sw: 1.2 }) + P('M14.200 12.200H17.800M14.200 19.800H17.800', { sw: 1.3 }) + P('M16 10V22.400', { sw: 1.8 }) + P('M8 6.800V4.600H9.800L10.6 5.600L11.6 4.600H13V6.800M19 6.800V4.600H24V6.8', { sw: 1.2 }) + thin('M6.600 14.6q1.400 2.400.4 6M20 14.600q1.400 2.4.4 6', 0.9); },
      // white, thick, worn flat on one side
      chalk: function () { return P('M7 21.600L19.400 9.200Q21.4 7.400 23.4 9.400T23.600 13.400L11.200 25.800Z', { f: '#fdfcf6', fo: '.95' }) + E(9.100, 23.7, 2.100, 3, { sw: 1.2, t: 'rotate(45 9.100 23.700)', f: '#fdfcf6', fo: '.95' }) + thin('M12.4 17.800l2.600 2.600', 0.8) + thin('M4 28.600q2.4-1.400 4.600-.4t5.200-.2 5.800.2', 1.3) + D(17.600, 25.6, 0.5) + D(20.600, 26.800, 0.5) + D(6, 18.600, 0.45); },
      // two rows, outside a theater
      photo: function () { return A('M4 6H28V26H4Z', '#dcc4a2') + P('M6.800 8.600H25.200V22H6.8Z', { sw: 0.9 }) + [9.6, 13, 16.4, 19.8, 22.6].map(function (x) { return C(x, 12.2, 1.3, { sw: 0.9 }) + P('M' + (x - 1.7) + ' 16.2q1.700-2.600 3.400 0', { sw: 0.9 }); }).join('') + [8.4, 11.400, 14.600, 17.800, 21].map(function (x) { return C(x + 0.8, 17.400, 1.200, { sw: 0.9 }) + P('M' + (x - 0.8) + ' 21.600q1.600-2.800 3.200 0', { sw: 0.9 }); }).join('') + thin('M12 24.200h8', 0.9); },
      // blue lines, a penny stamp signed across
      billofsale: function () { return A('M5.400 5.200L16 4L26.6 5.200V26.800L16 28L5.4 26.800Z', '#cddcf0') + P('M16 4V28M5.4 16H26.6', { sw: 0.8, dash: '1.6 1.200' }) + P('M8.200 8.200H15', { sw: 1.5 }) + thin('M8.200 11h6M8.200 13.400h6M18 8.200h6M18 11h6M18 13.400h4M8.200 19h6M8.200 21.400h4', 0.9) + P('M18.6 18.2H24V24.600H18.600Z', { sw: 1.200, dash: '1 .8' }) + C(21.300, 21, 1.500, { sw: 1 }) + P('M16.400 24.200q2-3 3.600-1.400t2.800-1 3.200-.6', { sw: 1.1 }); },
      // one card, one weight, violet ink
      owncard: function () { return A('M6 8.200H26V23.800H6Z', '#dccaf0') + P('M8.200 10.400H23.800V21.600H8.200Z', { sw: 0.7 }) + C(12.4, 16, 3.200, { sw: 1.1 }) + thin('M12.4 16L13.8 14M12.4 13.400v.5M9.800 16h.5M14.500 16h.5', 0.9) + P('M17.600 13.600H22M17.600 16.200H22M17.600 18.600H20', { sw: 1.4 }); }
    };
    Art.add('vanishing', { portraits: portraits, items: items });
  })();

  // ================================================================ WHAT IS IN ITS PUZZLES
  // The souvenir flip-book: eight photographs out of Thursday's matinee, 340 by 210, with the man himself in them.
  var SEP = { paper: '#dcc9a6', wall: '#6d5338', back: '#a98a62', side: '#7d6143', black: '#1f1711', edge: '#5a442f', floor: '#8c6c49', white: '#f8f0dc', gold: '#f0cf82', skin: '#c9a67c' };
  function hinge(x, y, up) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(1 ' + (up ? 1 : -1) + ')">' + P('M2 -4H13Q19 -4 22 -9Q24 -1 17 3.4Q14 5 13 5H2Z', SEP.gold, 'stroke="#4a3622" stroke-width=".8"') + C(7, 0.4, 1.1, '#4a3622') + C(13, 0.2, 1.1, '#4a3622') + R(-3, -9, 5.6, 18, SEP.gold, 1.4, 'stroke="#4a3622" stroke-width=".8"') + L('M-3 -3H2.6M-3 3.4H2.6', '#4a3622', 0.8) + P('M-0.2 -20L2.4 -13Q2.6 -10 -0.2 -9Q-3 -10 -2.800 -13Z', SEP.gold, 'stroke="#4a3622" stroke-width=".8"') + '</g>';
  }
  function gloved(x, y, dir, ring) {   // a white glove held out flat, thumb up, little finger lowest
    var f = function (dy, l) { return L('M' + x + ' ' + (y + dy) + 'l' + dir * l + ' ' + dy * 0.24, SEP.white, 2.9); };
    return P('M' + (x - dir * 8) + ' ' + (y - 3.8) + 'L' + (x + dir) + ' ' + (y - 5) + 'V' + (y + 5.4) + 'L' + (x - dir * 8) + ' ' + (y + 3.8) + 'Z', SEP.white) + f(-3.6, 11) + f(-0.4, 13) + f(2.6, 12) + f(5, 9.4) + L('M' + (x - dir * 2) + ' ' + (y - 4) + 'l' + dir * 5 + ' -6.4', SEP.white, 3) +
      L('M' + (x + dir * 2) + ' ' + (y - 2) + 'l' + dir * 8 + ' -.4M' + (x + dir * 2) + ' ' + (y + 1.2) + 'l' + dir * 9 + ' .2M' + (x + dir * 2) + ' ' + (y + 4) + 'l' + dir * 7 + ' .5', '#b9a37e', 0.6) + L('M' + (x - dir * 7) + ' ' + (y - 3.8) + 'v7.600', '#b9a37e', 0.8) +
      (ring ? C(x + dir * 5, y + 6.4, 2.5, SEP.white) + L('M' + (x + dir * 3.2) + ' ' + (y + 8.2) + 'a2.5 2.5 0 0 0 ' + dir * 3.6 + ' 0', '#8a6f4a', 0.9) : '');
  }
  function zeph(pose) {   // hat crown on the gold line at 58, feet on 172
    var cl = SEP.black, x = 170, s = E(x, 172, 34, 4, '#000', op(0.3)), hx = [22, 42, 54][pose], hy = [138, 122, 104][pose];
    if (pose) s += P('M' + (x - 11) + ' 101L' + (x - hx + 6) + ' ' + (hy - 3.4) + 'L' + (x - hx + 4) + ' ' + (hy + 5) + 'Q' + (x - hx * 0.86) + ' 146 ' + (x - 26) + ' 170H' + (x + 26) + 'Q' + (x + hx * 0.86) + ' 146 ' + (x + hx - 4) + ' ' + (hy + 5) + 'L' + (x + hx - 6) + ' ' + (hy - 3.4) + 'L' + (x + 11) + ' 101Z', cl) + L('M' + (x - 14) + ' 112Q' + (x - hx * 0.7) + ' 130 ' + (x - 24) + ' 166M' + (x + 14) + ' 112Q' + (x + hx * 0.7) + ' 130 ' + (x + 24) + ' 166', SEP.edge, 1.1);
    else s += P('M' + (x - 9) + ' 100Q' + (x - 20) + ' 103 ' + (x - 22) + ' 122L' + (x - 25) + ' 171H' + (x + 25) + 'L' + (x + 22) + ' 122Q' + (x + 20) + ' 103 ' + (x + 9) + ' 100Z', cl) + L('M' + (x - 15) + ' 118L' + (x - 18) + ' 168M' + (x + 15) + ' 118L' + (x + 18) + ' 168', SEP.edge, 1.1);
    s += R(x - 7, 150, 6, 21, '#120d09') + R(x + 1, 150, 6, 21, '#120d09') + P('M' + (x - 7) + ' 101L' + x + ' 126L' + (x + 7) + ' 101Z', SEP.white) + P('M' + x + ' 104.500l-5-2.600v5.200zM' + x + ' 104.500l5-2.600v5.200z', '#120d09') + P('M' + (x - 11) + ' 100Q' + x + ' 109 ' + (x + 11) + ' 100L' + (x + 7) + ' 97H' + (x - 7) + 'Z', cl) + P('M' + (x - 10) + ' 101L' + (x - 3) + ' 128L' + (x - 13) + ' 118ZM' + (x + 10) + ' 101L' + (x + 3) + ' 128L' + (x + 13) + ' 118Z', cl);
    // the head, the half-mask, the hat that touches the line
    s += R(x - 3, 94, 6, 6, sh(SEP.skin, -0.18)) + E(x, 88.600, 8.2, 9.2, SEP.skin) + P('M' + (x - 8.4) + ' 84.600Q' + x + ' 81.600 ' + (x + 8.400) + ' 84.600L' + (x + 7.6) + ' 90.6Q' + (x + 3.4) + ' 92 ' + x + ' 89Q' + (x - 3.4) + ' 92 ' + (x - 7.6) + ' 90.6Z', '#120d09') + C(x - 3.4, 87, 1.1, SEP.white) + C(x + 3.4, 87, 1.1, SEP.white) + L('M' + (x - 2.6) + ' 94.200q2.600 1.200 5.200 0', '#5a3f2a', 1);
    s += P('M' + (x - 9.4) + ' 58H' + (x + 9.4) + 'L' + (x + 8.4) + ' 80H' + (x - 8.4) + 'Z', '#120d09') + E(x, 58.4, 9.4, 1.7, '#3a2d21') + R(x - 8.500, 75, 17, 3.4, '#4a3826') + E(x, 80.6, 14.6, 2.7, '#120d09') + L('M' + (x - 5.6) + ' 61L' + (x - 5) + ' 73', '#6b553c', 1.3);
    if (pose) return s + gloved(x - hx, hy, -1) + gloved(x + hx, hy, 1, true);
    return s + E(x - hx + 1, hy + 4, 4, 5.6, SEP.white) + E(x + hx - 1, hy + 4, 4, 5.6, SEP.white) + L('M' + (x - hx) + ' ' + (hy + 6) + 'v3M' + (x + hx) + ' ' + (hy + 6) + 'v3', '#b9a37e', 0.7);
  }
  function flip(i) {
    var W = 340, no = [2, 9, 14, 19, 27, 34, 38, 46][i], black = SEP.black, s;
    // the cloth behind, the boards, the open mouth of the box
    s = R(0, 0, W, 210, SEP.paper) + R(12, 8, 318, 194, SEP.wall) + each(3, function (r) { return each(r % 2 ? 7 : 8, function (k) { return bloom((r % 2 ? 52 : 32) + k * 40, 32 + r * 50, 16, ['#a5855a', '#b7966a', '#8f7049', '#5a442f']); }); }) + R(12, 8, 318, 194, SEP.wall, 0, op(0.42)) + P('M12 164H330V202H12Z', SEP.floor) + L('M60 164L30 202M110 164L92 202M170 164V202M230 164L248 202M280 164L310 202M12 176H330', '#6f5438', 0.8);
    s += E(170, 188, 124, 15, '#fbf0d2', op(0.38));
    s += R(102, 14, 136, 172, black, 2) + R(97, 9, 146, 8, '#33271c', 2) + R(98, 182, 144, 8, '#33271c', 2) + each(2, function (k) { return C(112 + k * 116, 194, 4.4, '#33271c') + C(112 + k * 116, 194, 1.6, SEP.gold); });
    if (i !== 6) {
      s += P('M110 24H230L218 36H122Z', '#4a3826') + P('M110 24L122 36V160L110 178Z', SEP.side) + P('M230 24L218 36V160L230 178Z', sh(SEP.side, -0.12)) + R(122, 36, 96, 124, SEP.back) + P('M110 178L122 160H218L230 178Z', '#5e4830') + L('M110 52.500L122 58H218L230 52.500', SEP.gold, 2.2) + L('M110 54.600L122 60H218L230 54.600', '#6b5030', 0.6);
    }
    var openL = P('M103 16L58 4V200L103 184Z', '#2a2018') + P('M97 26L64 17V187L97 174Z', '#3a2d21') + L('M97 26L64 17V187L97 174Z', SEP.gold, 1), openR = '<g transform="translate(340 0) scale(-1 1)">' + openL + '</g>';
    if (i <= 1) return s + zeph(i) + openL + openR + corner(no);
    if (i <= 3) return s + openL + openR + zeph(2) + corner(no);   // his arms out, in front of the doors
    if (i === 7) return s + openL + openR + corner(no);
    // from here the doors are coming to: the outside of them, and the hinges
    var leaf = function (x0, x1, dy) { var m = function (k) { return x0 + (x1 - x0) * k; }, t = function (k) { return 16 - dy * k; }, b = function (k) { return 184 + dy * k; }; return P('M' + x0 + ' 16L' + x1 + ' ' + t(1) + 'V' + b(1) + 'L' + x0 + ' 184Z', '#2a2018') + P('M' + m(0.16) + ' ' + (t(0.16) + 9) + 'L' + m(0.86) + ' ' + (t(0.86) + 9) + 'V' + (b(0.86) - 9) + 'L' + m(0.16) + ' ' + (b(0.16) - 9) + 'Z', 'none', 'stroke="' + SEP.gold + '" stroke-width="1.200"') + P('M' + m(0.51) + ' 66L' + m(0.78) + ' 100L' + m(0.51) + ' 134L' + m(0.24) + ' 100Z', 'none', 'stroke="' + SEP.gold + '" stroke-width="1.4"') + C(m(0.92), 102, 2, SEP.gold); };
    if (i === 4) s += '<g opacity=".92">' + zeph(0) + '</g>' + leaf(103, 146, 8) + leaf(237, 204, 10);
    if (i === 5) s += R(160, 20, 20, 160, '#0d0906') + R(166.8, 22, 6.4, 156, '#fffbe8', 0, op(0.18)) + L('M170 22V178', '#fffdf0', 1.7) + leaf(103, 165.500, 1.500) + leaf(237, 174.5, 1.5);
    if (i === 6) s += leaf(103, 169.6, 0) + leaf(237, 170.4, 0) + L('M170 17V183', '#0d0906', 1);
    return s + hinge(104, 48, true) + hinge(104, 152, false) + '<g transform="translate(340 0) scale(-1 1)">' + hinge(104, 48, true) + hinge(104, 152, true) + '</g>' + corner(no);
    function corner(n) { return R(12, 8, 318, 194, 'none', 0, 'stroke="#8f7650" stroke-width="1"') + R(3, 60, 4, 20, '#b98d4f', 1) + R(3, 130, 4, 20, '#b98d4f', 1) + R(300, 184, 26, 14, SEP.paper, 1, op(0.9)) + T(313, 194.2, 8, '#4a3622', String(n), { b: 1 }); }
  }

  // Tonight's bill, 360 by 240, pasted over all the others, with its corner come away
  function bill(c, ink) { return R(0, 0, 360, 240, c) + R(12, 9, 336, 222, 'none', 0, 'stroke="' + ink + '" stroke-width="2.4"') + R(16, 13, 328, 214, 'none', 0, 'stroke="' + ink + '" stroke-width=".8"'); }
  function rule(y, w, ink) { return R(180 - w / 2, y, w, 1.4, ink) + P('M180 ' + (y - 2.6) + 'l3.300 3.300-3.300 3.300-3.300-3.300Z', ink); }
  function poster() {
    var ink = '#2b2320', red = '#a8323a', s = bill('#f6edd6', ink);
    s += each(2, function (i) { return bloom(38 + i * 284, 36, 13); }) + T(180, 33, 13.4, ink, 'MARIGOLD THEATER', { b: 1, ls: 2.4 }) + T(180, 45, 8, ink, 'OF VARIETIES · CANDLEWICK STREET', { ls: 1.5 });
    s += T(180, 91, 45, red, 'ZEPHYRIN', { b: 1, ls: 1.5 }) + rule(101, 210, ink) + T(180, 124, 20, ink, 'THE VANISHING ACT', { b: 1, ls: 1.6 }) + rule(132.5, 210, ink);
    s += at(163, 142, R(0, 0, 34, 50, ink, 1) + R(-2.5, -3, 39, 4, ink, 1) + R(3, 4, 13, 42, 'none', 0, 'stroke="#d9b45a" stroke-width="1"') + R(18, 4, 13, 42, 'none', 0, 'stroke="#d9b45a" stroke-width="1"') + P('M9.500 14L13 25L9.500 36L6 25ZM24.500 14L28 25L24.500 36L21 25Z', 'none', 'stroke="#d9b45a" stroke-width="1"'));
    s += T(90, 156, 12.6, ink, 'LITTLE FREDDO', { b: 1 }) + T(90, 182, 11, ink, 'THE DANCING', { b: 1 }) + T(90, 194, 11, ink, 'DOLLIES', { b: 1 }) + T(270, 156, 12.2, ink, 'COSMO', { b: 1 }) + T(270, 168, 11, ink, 'BELLWEATHER', { b: 1 }) + T(270, 186, 11, ink, 'THE AERIAL', { b: 1 }) + T(270, 198, 11, ink, 'BRAMBLES', { b: 1 }) + R(66, 163, 48, 0.9, ink) + R(246, 174, 48, 0.9, ink);
    s += R(110, 204, 140, 17, red, 1) + T(180, 216.4, 11.4, '#f6edd6', 'TWICE NIGHTLY', { b: 1, ls: 2.4 });
    // years of paste, and the corner
    s += P('M360 176L298 240H360Z', '#cdb98d') + L('M356 186L308 236M359 192L318 236', '#8b7348', 0.9, op(0.7)) + P('M330 206l12 0M324 214l20 0M318 222l28 0', 'none', 'stroke="#6b5636" stroke-width="1.6"') + P('M360 176Q338 186 330 208Q312 214 298 240Q326 226 344 212Q352 196 360 176Z', '#fffaf0') + L('M360 176Q338 186 330 208Q312 214 298 240', '#a08a5e', 1);
    return s;
  }
  // The one from Easter week, six years under it
  function posterUnder() {
    var ink = '#4a3a2a', red = '#a4473d', s = bill('#e4d3a8', ink);
    s += each(16, function (i) { return E((i * 71) % 350 + 6, (i * 47) % 230 + 6, 9 + i % 4 * 5, 5 + i % 3 * 4, '#c9b27c', op(0.34)); });
    s += T(180, 31, 11, ink, 'MARIGOLD THEATER OF VARIETIES', { b: 1, ls: 1.2 }) + T(180, 54, 19, ink, 'ZEPHYRIN', { b: 1, ls: 2 }) + T(180, 65, 8.6, ink, 'presents', {}) + T(180, 91, 25, red, 'THE SEALED AQUARIUM', { b: 1, ls: 0.4 }) + rule(98.500, 250, ink);
    // a tank, a lid with clamps, and somebody in it
    s += at(44, 110, R(0, 0, 74, 62, '#cfd6c0', 1, 'stroke="' + ink + '" stroke-width="2"') + R(-4, -5, 82, 7, ink, 1) + each(5, function (i) { return R(4 + i * 15, -8, 4, 5, ink, 0.6); }) + P('M2 14q6-4 12 0t12 0 12 0 12 0 12 0 10 0V60H2Z', '#9db7b0', op(0.8)) + C(37, 25, 5, '#efe0bd') + P('M31.600 25q-1-8 5.400-8t5.400 8q4 6 3 11-3-3-3.400-8-5-3-10 0-.400 5-3.400 8-1-6 3-11Z', ink) + P('M32 32Q37 30 42 32L44 46Q47 54 41 58H33Q27 54 30 46Z', red) + L('M32.600 34L24 26M41.400 34L50 26', '#efe0bd', 2.6) + C(56, 24, 1.500, '#eef4ea') + C(59, 18, 1, '#eef4ea') + L('M-4 66H78', ink, 2.4));
    s += T(236, 118, 9.6, ink, 'with', {}) + T(236, 137, 18, ink, 'MISS LILY LAMONT', { b: 1 }) + R(166, 142.5, 140, 1, ink) + T(236, 157, 9.6, ink, '“She is locked in,', {}) + T(236, 168.500, 9.6, ink, 'and the water is real.”', {});
    s += rule(184, 250, ink) + T(180, 210, 18.6, red, 'EASTER WEEK 1906', { b: 1, ls: 1.4 });
    return s;
  }
  // the cage of the lift, as it hangs: flat brass weights on a long pin, 182 in white
  function counter() {
    return '<svg viewBox="0 0 84 76" width="84" height="76" aria-hidden="true">' + L('M42 0V8', '#8a7a5a', 2.6) + L('M42 8q7 1 6 7t-6 5', '#4a5054', 3) + L('M42 19V70', '#4a5054', 3.4) + R(14, 20, 56, 5, '#4a5054', 1.4) + R(14, 68, 56, 6, '#4a5054', 1.4) + L('M16.5 24V70M67.5 24V70', '#4a5054', 3) +
      each(5, function (i) { return R(20, 59.4 - i * 8, 44, 7.4, i % 2 ? '#d9a94c' : '#e6bd63', 1.6, 'stroke="#8a6a2e" stroke-width=".9"') + R(22.4, 60.6 - i * 8, 28, 1.4, '#f6dfa0', 0.7); }) + R(23, 37, 38, 19, '#3a4043', 2) + T(42, 51.800, 14.6, '#fdfcf6', '182', { b: 1, f: 'Arial,sans-serif', ls: 0.6 }) + '</svg>';
  }
  // the bedplate of the winch: the two empty pegs come through it
  function ironplate() {
    var s = R(6, 8, 328, 204, '#b9c4c4', 10) + R(6, 8, 328, 204, 'none', 10, 'stroke="#7d8b8c" stroke-width="2"') + R(14, 16, 312, 188, 'none', 7, 'stroke="#9aa7a8" stroke-width="1.200"') + each(4, function (i) { var x = i % 2 ? 316 : 24, y = i > 1 ? 194 : 26; return C(x, y, 6.4, '#8a9798') + P('M' + (x - 3.4) + ' ' + y + 'l1.700-3h3.400l1.700 3-1.700 3h-3.400Z', '#66757a'); });
    // the drum, and its chain, going up into the dark
    s += R(236, 62, 74, 98, '#8a9798', 5) + each(9, function (i) { return L('M' + (242 + i * 7.6) + ' 66V156', i % 2 ? '#5f6d72' : '#a4b0b1', 4.6, 'stroke-dasharray="4.4 2.4"'); }) + R(232, 58, 7, 106, '#66757a', 2) + R(307, 58, 7, 106, '#66757a', 2) + R(204, 134, 32, 12, '#8a9798') + L('M280 62V8', '#5f6d72', 4.6, 'stroke-dasharray="4.4 2.400"');
    s += R(26, 186, 78, 12, '#a7b3b4', 2) + T(65, 194.8, 7.400, '#4f5d61', 'MARIGOLD', { b: 1, ls: 1.4, f: 'Arial,sans-serif' }) + E(130, 190, 18, 5, '#97a4a4', op(0.8)) + E(214, 184, 10, 3.4, '#97a4a4', op(0.8)) + L('M20 60H90M140 60H210', '#a7b3b4', 5, op(0.7));
    return s;
  }
  root.__KeepersVanishing = { flip: flip, poster: poster, posterUnder: posterUnder, counter: counter, ironplate: ironplate };
  if (!Scene || !Scene.add) return;


  // ================================================================ THE ROOMS OF THE MARIGOLD
  // a piece of my own, drawn from 0,0 to w,h
  function V(x, y, w, h, svg, o) { var q = { svg: svg }; for (var k in o || {}) q[k] = o[k]; return ['svg', x, y, w, h, q]; }
  function rows(y, h, w, gapL, gapR, c, from, to) { var s = '', x; for (x = gapL - w; x > from; x -= w) s += seatback(x + 0.6, y, w - 1.2, h, c); for (x = gapR; x < to; x += w) s += seatback(x + 0.6, y, w - 1.2, h, c); return s; }
  function lampPool(x, y, rx, ry, c) { return E(x, y, rx, ry, c || '#ffe2a0', op(0.16)) + E(x, y, rx * 0.6, ry * 0.6, c || '#ffe2a0', op(0.16)); }
  // a line of light: many small glows, close together
  function span(x0, x1, y, step, r, c, cond) { var o = []; for (var x = x0; x <= x1; x += step) o.push([x, y, r, c, cond]); return o; }
  function bulb(x, y, off) { return C(x, y, 2.9, off ? '#6d675e' : '#fff0bd') + (off ? '' : C(x, y, 1.4, '#fffdf2', 'class="kps-fire"')); }

  var rooms = {
    // ------------------------------------------------------------ the poster
    cover: {
      wall: '#1c1519', floor: 'board', floorc: '#6b4a32', y: 140, skirt: '#120d10', night: 0,
      put: [
        V(60, -30, 240, 172, R(0, 0, 240, 172, '#2a1a1f') + at(6, 26, cloth(228, 120, { r: 20 }), '') + R(0, 0, 240, 172, '#1a1014', 0, op(0.6))),
        V(96, -30, 168, 214, P('M70 0H98L166 196H2Z', '#fff1c4', op(0.2)) + P('M76 0H92L140 192H28Z', '#fff6da', op(0.18))),
        V(92, 158, 176, 34, E(88, 17, 86, 15, '#fff1c4', op(0.3)) + E(88, 17, 58, 9.6, '#fff6da', op(0.34))),
        V(150, 58, 60, 116, at(0, 0, box(60, 116, { open: true, empty: true, see: bloom(37, 101, 4.6) }))),
        V(112, 171, 34, 18, E(17, 15.6, 18, 3, '#000', op(0.3)) + at(0, 0, P('M7 12L9.6 -8H25.4L28 12Z', '#17151a') + P('M9.2 -4.6L8 5.4H27L25.8 -4.6Z', '#17151a') + P('M7.6 6.4H27.4L28 11H7Z', '#97323f') + E(17.5, -8, 8, 1.8, '#2b2730') + P('M0 12Q17.5 19 35 12Q17.5 8.4 0 12Z', '#25222a') + P('M12 -5L11 4', 'none', 'stroke="#fff" stroke-width="1.4" opacity=".28" stroke-linecap="round"'))),
        V(232, 172, 26, 14, at(0, 0, R(0, 3, 17, 10, PAPER, 0.6, 'transform="rotate(-8 8 8)"') + L('M4 7H13M4.4 10H11', '#a03e3e', 1, 'transform="rotate(-8 8 8)"'))),
        V(-120, -30, 224, 214, each(14, function (i) { return R(i * 16, 0, 16.6, 214 - (i % 3), sh('#7d2733', i % 2 ? -0.16 : 0.03)); }) + R(0, 206, 224, 6, GILT, 0, op(0.9)) + R(212, 0, 12, 214, '#1a1014', 0, op(0.28))),
        V(256, -30, 224, 214, each(14, function (i) { return R(i * 16, 0, 16.6, 214 - (i % 3), sh('#7d2733', i % 2 ? -0.16 : 0.03)); }) + R(0, 206, 224, 6, GILT, 0, op(0.9)) + R(0, 0, 12, 214, '#1a1014', 0, op(0.28))),
        V(-20, -14, 400, 40, each(9, function (i) { var x = i * 44; return P('M' + x + ' 0H' + (x + 46) + 'V22Q' + (x + 23) + ' 44 ' + x + ' 22Z', sh('#8e2f3b', i % 2 ? -0.08 : 0.04)) + P('M' + x + ' 20Q' + (x + 23) + ' 42 ' + (x + 46) + ' 20', 'none', 'stroke="' + GILT + '" stroke-width="2.6"'); }))
      ],
      ways: {}, stand: [[110, 190]]
    },

    // ------------------------------------------------------------ front of house
    // the stalls, from the back of the center aisle: rows of plush, the pit, the gilt arch and what is in it.
    // Every chapter finds it in a different light, and seat A13 in a different state
    stalls: {
      wall: '#5c2730', paper: 'damask', floor: 'carpet', floorc: '#5a262e', y: 132, skirt: '#3f1a20', night: 0.3, nightc: '#150c18',
      dim: [['ch=0', 0.5], ['ch=1', 0.8], ['ch=2', 0.68], ['ch=3', 0.44], ['ch=4', 0.34], ['ch=4 iron_up', 0.12], ['ch>=5', 0.5]],
      glow: [[180, 80, 96, '#fff1c4', 'ch=0|ch>=5'], [157, 142, 34, '#fffbe6', 'ch=2'], [69, 70, 34, '#ffdf8c', 'ch=3|ch=4'], [295, 70, 34, '#ffdf8c', 'ch=3|ch=4'], [180, 100, 120, '#ffe2a0', 'ch=3|ch=4'], [30, 112, 30, '#ffdf8c', '!ch=1']].concat(span(92, 268, 110, 15, 17, '#ffe2a0', 'ch=1')),
      put: [
        V(8, 26, 48, 60, opera(48, 60)), V(304, 26, 48, 60, opera(48, 60, true)),
        V(12, 34, 40, 28, (function () { var r = rnd(21); return nape(12, 10, 7, r) + nape(29, 11, 7, r); })(), { if: 'ch=0' }), V(308, 34, 40, 28, (function () { var r = rnd(33); return nape(11, 11, 7, r) + nape(28, 10, 7, r); })(), { if: 'ch=0' }),
        V(8, 62, 48, 26, P('M-4 0H52Q55 13 38 24H10Q-7 13 -4 0Z', GILT) + R(-5, -2, 58, 4, sh(GILT, 0.25), 2) + each(4, function (i) { return P('M' + (1 + i * 12) + ' 5q5 9 10 0', 'none', 'stroke="' + sh(GILT, -0.3) + '" stroke-width="1.2"'); })),
        V(304, 62, 48, 26, P('M-4 0H52Q55 13 38 24H10Q-7 13 -4 0Z', GILT) + R(-5, -2, 58, 4, sh(GILT, 0.25), 2) + each(4, function (i) { return P('M' + (1 + i * 12) + ' 5q5 9 10 0', 'none', 'stroke="' + sh(GILT, -0.3) + '" stroke-width="1.2"'); })),
        V(62, 64, 14, 20, '<g transform="translate(12 0) scale(-1 1)">' + gas() + '</g>', { if: 'ch=3|ch=4' }), V(290, 64, 14, 20, gas(), { if: 'ch=3|ch=4' }),
        V(62, 64, 14, 20, '<g transform="translate(12 0) scale(-1 1)">' + gas({ off: true }) + '</g>', { if: '!ch=3 !ch=4' }), V(290, 64, 14, 20, gas({ off: true }), { if: '!ch=3 !ch=4' }),
        // the doors he should have come in by: brass handles, and a yard of carpet
        V(9, 90, 44, 44, R(-4, -4, 52, 48, '#8f6a30', 1) + each(2, function (i) { var x = i * 22.4; return R(x, 0, 21.6, 44, '#a5343f') + R(x + 2.6, 23, 16.4, 18, sh('#a5343f', -0.14), 1) + C(x + 10.8, 11.6, 7, GILT) + C(x + 10.8, 11.6, 5.6, '#f0e0b4') + P('M' + (x + 7) + ' 15L' + (x + 13) + ' 7.4h2.6l-6 8.6z', '#fff', op(0.5)); }) + R(17.6, 19, 2.6, 17, BRASS, 1.3) + R(23.8, 19, 2.6, 17, BRASS, 1.3) + R(21.4, 0, 1.2, 44, '#4a151c'), { id: 'house_doors' }),
        ['door', 316, 98, 24, 34, { c: '#6d4a34', open: true, frame: '#a8803f' }], ['sign', 311, 88, 34, 8, { text: 'CIRCLE', c: '#3a1c22', size: 5, ink: '#e6c97e' }],
        // the stage: the tumblers, the empty box, the iron, midnight, and the act once more
        V(84, 32, 192, 78, arch('turn'), { if: 'ch=0 !called' }), V(84, 32, 192, 78, arch('gone'), { if: 'ch=0 called' }),
        V(84, 32, 192, 78, R(0, 0, 192, 78, '#ffe9b4') + iron(192, 75), { id: 'iron_front', if: '!ch=0 !iron_up' }),
        V(84, 32, 192, 78, arch('night'), { if: 'iron_up !ch>=5' }), V(84, 32, 192, 78, arch('again'), { if: 'ch>=5 !act_done' }), V(84, 32, 192, 78, arch('after'), { if: 'ch>=5 act_done' }),
        V(84, 32, 192, 9, R(0, 0, 192, 9, '#767e80') + R(0, 7, 192, 2, '#565d60') + each(16, function (i) { return C(6 + i * 12, 3.6, 0.8, '#565d60'); }), { id: 'iron_front', if: 'ch=0|iron_up' }),
        V(84, 32, 192, 78, gilt(192, 78)),
        // a fat gilt cherub with a chip out of one wing
        V(163, 3, 34, 30, P('M4 13Q-2 3 9 5Q13 8 14 15Q9 17 4 13Z', sh(GILT, 0.12)) + P('M30 13Q36 3 25 5L23.4 8.6L20.6 8.4Q20 12 20 15Q25 17 30 13Z', sh(GILT, 0.12)) + L('M5 8q4 .4 6 4M7.4 12.6q2 .2 4 2M29 8q-4 .4-6 4', sh(GILT, -0.3), 0.9) + E(17, 20, 7.6, 8.4, GILT) + E(17, 22, 5, 5, sh(GILT, 0.2)) + C(17, 8.6, 5.6, sh(GILT, 0.1)) + each(5, function (i) { return C(12.6 + i * 2.2, 4.6 - Math.sin(i / 4 * 3.1) * 1.4, 1.9, sh(GILT, -0.12)); }) + C(15, 9, 0.7, '#6b4f1d') + C(19, 9, 0.7, '#6b4f1d') + L('M15.6 11.4q1.4 1 2.8 0', '#6b4f1d', 0.8) + L('M22 17L30.4 22.6', sh(GILT, -0.2), 1.6) + P('M29 20.4L34 22.4L30.6 26Z', sh(GILT, 0.24)) + P('M8 27H26L23 31H11Z', sh(GILT, -0.16)), { id: 'cherub' }),
        V(72, 110, 216, 12, R(0, 0, 216, 3.4, '#b98d5b') + R(0, 3.4, 216, 9, '#33211f') + each(11, function (i) { return P('M' + (10 + i * 19) + ' 0q0 -5 4 -5t4 5Z', GILT) + C(14 + i * 19, -0.4, 1.2, '#ffe9ae'); }) + each(18, function (i) { return P('M' + (6 + i * 12) + ' 6q3 4 6 0', 'none', 'stroke="' + sh(GILT, -0.25) + '" stroke-width="1"'); })),
        // fourteen chairs, a drum, a piano, and whatever they left on the stands
        V(62, 121, 150, 19, R(-2, 0, 242, 19, '#1d1215') + each(5, function (i) { var x = 14 + i * 21; return L('M' + x + ' 7V18', '#6b6258', 1.4) + P('M' + (x - 7) + ' 0L' + (x + 7) + ' -1.4L' + (x + 6) + ' 7.4L' + (x - 6) + ' 8Z', '#3a312c') + P('M' + (x - 5.6) + ' 1.2L' + (x + 5.6) + ' 0L' + (x + 5) + ' 6L' + (x - 5) + ' 6.8Z', PAPER) + L('M' + (x - 3.6) + ' 3.2h7M' + (x - 3.4) + ' 4.8h7', '#8a7a60', 0.6); }) + E(120, 10, 9, 3.6, '#d9cdb0') + P('M111 10Q111 19 120 19T129 10Z', '#a5673a') + L('M111 10Q120 15 129 10', BRASS, 1) + R(130, 2, 22, 17, '#3a2419', 1) + R(130, 2, 22, 2.4, '#5d3a28') + R(131, 11, 20, 3, '#f4ecd8') + each(9, function (i) { return R(132.4 + i * 2.1, 11, 0.9, 1.7, '#1d1512'); }), { id: 'pit' }),
        V(228, 123, 32, 15, R(-1, -1, 34, 17, '#3d4245', 1) + R(1, 1, 30, 13, '#0d0b0d') + each(7, function (i) { return R(3 + i * 4, 1, 1.7, 13, '#70787b'); }) + R(1, 6.4, 30, 1.6, '#70787b'), { id: 'grating' }),
        V(58, 137, 92, 8, R(0, 0, 92, 2.6, BRASS, 1.3) + R(2, 2.6, 90, 8, '#7d2733') + each(11, function (i) { return L('M' + (6 + i * 8) + ' 3V10', '#5d1c26', 1); })),
        V(214, 137, 88, 8, R(-2, 0, 90, 2.6, BRASS, 1.3) + R(0, 2.6, 86, 8, '#7d2733') + each(11, function (i) { return L('M' + (4 + i * 8) + ' 3V10', '#5d1c26', 1); })),
        V(140, 140, 80, 62, P('M24 0H56L82 62H-2Z', '#a0404c') + P('M27 0H53L74 62H6Z', '#b4535d')),
        V(-120, 145, 600, 24, at(120, 0, rows(0, 22, 15, 149, 196, PLUSH, -110, 470))),
        // A13: the last seat of the front row, on the aisle, by the steps to the pit
        V(149, 122, 15, 44, '<g transform="rotate(-7 8 26)">' + P('M-2.4 34Q-1.6 21 7.6 20.4Q16.6 21 17.4 34Z', '#232127') + R(2, 0.4, 11.4, 13.6, '#17151a', 1) + R(2, 10.4, 11.4, 2.6, '#6d6a72') + R(-1.8, 13.4, 19, 2.6, '#17151a', 1.3) + L('M4.6 3V10', '#5a5660', 1) + R(4.6, 15.6, 6.4, 5, '#d9b48e', 2) + '</g>' + seatback(0.6, 23, 13.8, 22, PLUSH), { id: 'seat_a13', if: 'ch=0|ch=2' }),
        V(149, 122, 15, 44, '<g transform="rotate(-7 8 26)">' + P('M-2.4 34Q-1.6 21 7.6 20.4Q16.6 21 17.4 34Z', '#1a1519') + R(2, 0.4, 11.4, 13.6, '#35313b', 1) + R(-1.8, 13.4, 19, 2.6, '#35313b', 1.3) + '</g>' + seatback(0.6, 23, 13.8, 22, PLUSH), { id: 'seat_a13', if: 'ch=1' }),
        V(149, 122, 15, 44, '<g transform="rotate(-7 8 26)">' + P('M-2.4 34Q-1.6 21 7.6 20.4Q16.6 21 17.4 34Z', '#232127') + E(7.8, 12.4, 6, 7, '#5a4334') + P('M2 13Q1.6 19 7.8 19.8Q14 19 13.6 13Q8 16 2 13Z', '#d9b48e') + '</g>' + seatback(0.6, 23, 13.8, 22, PLUSH), { id: 'seat_a13', if: 'ch=3' }),
        V(146, 122, 21, 44, P('M-1 44Q-3 30 3 24Q4 12 11 11Q18 12 18.6 24Q24 30 23 44Q16 41 11 44T-1 44Z', '#ebe4d2') + P('M3 24Q8 28 11 27M18.6 24Q15 28 11 27M1 36Q8 32 12 37M22 34Q17 33 15 38', 'none', 'stroke="#c9bfa6" stroke-width="1.1" stroke-linecap="round"'), { id: 'seat_a13', if: 'ch=4 !brill_met' }),
        V(146, 122, 21, 44, P('M-1 44Q-3 30 3 24Q4 12 11 11Q18 12 18.6 24Q24 30 23 44Q16 41 11 44T-1 44Z', '#ebe4d2') + P('M3 24Q8 28 11 27M18.6 24Q15 28 11 27M1 36Q8 32 12 37M22 34Q17 33 15 38', 'none', 'stroke="#c9bfa6" stroke-width="1.1" stroke-linecap="round"'), { id: 'seat_a13', if: 'ch>=5' }),
        V(149, 142, 15, 24, R(1.4, 0, 12.2, 5, sh(PLUSH, 0.2), 2) + seatback(0.6, 3, 13.8, 22, PLUSH), { id: 'seat_a13', if: 'ch=4 brill_met' }),
        V(161, 148, 12, 12, P('M0 0Q6 -3 10 0V9Q5 12 0 9Z', '#ebe4d2') + L('M1 3Q5 1 9.4 3M1 6Q5 4 9.4 6', '#c9bfa6', 0.9), { if: 'ch=4 clue:crank' }),
        V(163, 150, 10, 12, L('M1 0V3', '#e9dfc6', 0.8) + R(-2.4, 3, 8.4, 5.6, '#f4ecd8', 0.6) + L('M-1 5H4.6M-1 6.8H3', '#7a4a42', 0.7), { if: '!clue:crank' }),
        // a red rope across the row, once somebody thinks of it
        V(76, 143, 74, 16, L('M0 0Q37 16 74 1', '#d9606a', 2.6) + C(0, 0, 1.8, GILT) + C(74, 1, 1.8, GILT), { if: 'ch=3' }),
        V(-120, 146, 600, 30, at(120, 0, people(0, 18, 140, 202, -110, 470, 5)), { if: 'ch=0' }),
        V(-120, 157, 600, 30, at(120, 0, rows(0, 28, 18, 158, 202, sh(PLUSH, 0.03), -110, 470))),
        V(-120, 163, 600, 40, at(120, 0, people(0, 23, 150, 210, -110, 470, 11)), { if: 'ch=0' }),
        V(-120, 176, 600, 40, at(120, 0, rows(0, 36, 23, 150, 210, sh(PLUSH, 0.07), -110, 470))),
        V(168, 170, 12, 8, R(0, 1, 9, 6, PAPER, 0.4, 'transform="rotate(-14 5 4)"') + L('M2 4H7', '#a05a50', 0.8, 'transform="rotate(-14 5 4)"'), { if: '!ch=0' }), V(190, 188, 12, 8, R(0, 1, 10, 7, PAPER, 0.4, 'transform="rotate(20 5 4)"'), { if: '!ch=0' }),
        // the lime, from the circle, on you; and later one white round, and nothing else in the world
        V(96, 0, 260, 214, P('M260 -20L10 196Q84 224 160 196L262 -4Z', '#fffbe6', op(0.16)) + E(84, 198, 76, 13, '#fffbe6', op(0.34)), { if: 'ch=0 called' }),
        V(116, 0, 260, 166, P('M260 -20L18 134Q30 156 62 160L262 -4Z', '#fffbe6', op(0.13)) + E(42, 146, 36, 19, '#fffbe6', op(0.34)), { if: 'ch=2' })
      ],
      ways: { n: [180, 74], s: [31, 128], u: [328, 114] }, at: { band_part: [99, 122], props_hat: [142, 146, 'ch>=3'] },
      stand: [[202, 197], [172, 194], [252, 186, 176], [104, 186, 176], [306, 186, 176]],
      // Cosmo is in the pit, behind his rail; Mr. Plum has the left-hand door, and Mr. Crisp the right
      who: { cosmo: [226, 190, 139], dot: [172, 194], barnaby: [70, 186, 176], plum: [40, 186, 176] }
    },

    // the foyer: tiles, umbrellas, a machine that knows your weight, four coats nobody came back for
    foyer: {
      wall: '#d8bb7d', paper: 'stripe', dado: '#5d3a35', dadoh: 30, floor: 'tile', floorc: '#cfc8ba', y: 134, night: 0.12, nightc: '#1c1630',
      dim: [['ch>=1', 0.2]], glow: [[70, 60, 60, '#ffdf8c'], [246, 60, 66, '#ffdf8c'], [324, 78, 54, '#ffe2a0']],
      put: [
        // checkerboard, trodden
        V(-60, 134, 480, 66, each(6, function (j) { var y = [0, 7, 15.4, 25.6, 38, 53][j], h = [7, 8.4, 10.2, 12.4, 15, 14][j]; return each(26, function (i) { if ((i + j) % 2) return ''; var k0 = 1 + y / 66 * 0.7, k1 = 1 + (y + h) / 66 * 0.7, a = 240 + (i - 13) * 24 * k0, b = 240 + (i - 12) * 24 * k0, c = 240 + (i - 12) * 24 * k1, d = 240 + (i - 13) * 24 * k1; return P('M' + r1(a) + ' ' + y + 'H' + r1(b) + 'L' + r1(c) + ' ' + r1(y + h) + 'H' + r1(d) + 'Z', '#3f3a3c'); }); }) + E(150, 46, 60, 9, '#6b5a45', op(0.22)) + E(260, 30, 50, 6, '#6b5a45', op(0.2)) + each(12, function (i) { return E(150 + i * 13 % 90, 20 + i * 17 % 40, 5, 1.6, '#6b5a45', op(0.3)); })),
        // the ticket window, shut
        V(6, 48, 46, 52, R(-4, -4, 54, 60, '#4a2e2a', 2) + R(0, 0, 46, 44, '#7a5a3a', 1) + each(8, function (i) { return R(1, 1 + i * 5.4, 44, 4.4, sh('#8b6843', i % 2 ? -0.06 : 0.05)); }) + R(-6, 45, 58, 6, '#a57c4e', 1) + P('M14 45Q14 36 23 36T32 45Z', '#2b1c1a')), ['sign', 3, 33, 52, 10, { text: 'BOX OFFICE', c: '#3a1c22', size: 6, ink: '#e6c97e' }],
        // the street, behind glass
        V(66, 40, 52, 94, R(-5, -6, 62, 100, '#4a2e2a', 1) + R(0, 0, 52, 94, '#1b2638') + E(37, 30, 9, 9, '#ffdf8c', op(0.35)) + R(35.6, 26, 3, 6, '#ffe9ae') + L('M37 32V80', '#0e1420', 1.6) + P('M0 72H12V58H26V68H40V52H52V94H0Z', '#131b29') + each(22, function (i) { var x = (i * 17) % 50, y = (i * 29) % 78; return L('M' + (x + 3) + ' ' + y + 'l-3 9', '#9fb4c8', 0.7, op(0.55)); }) + R(0, 0, 3, 94, '#6d4a34') + R(23.6, 0, 5, 94, '#6d4a34') + R(49, 0, 3, 94, '#6d4a34') + R(0, 0, 52, 4, '#6d4a34') + R(0, 66, 52, 28, '#6d4a34') + R(4, 70, 18, 19, '#5a3b29', 1) + R(30, 70, 18, 19, '#5a3b29', 1) + R(19, 46, 2.4, 14, BRASS, 1) + R(31, 46, 2.4, 14, BRASS, 1), { id: 'street_doors', if: '!ch>=4' }),
        V(66, 40, 52, 94, R(-5, -6, 62, 100, '#4a2e2a', 1) + R(0, 0, 52, 94, '#1b2638') + E(30, 26, 14, 14, '#ffdf8c', op(0.35)) + R(28.6, 22, 3, 6, '#ffe9ae') + L('M30 28V84', '#0e1420', 1.6) + P('M0 74H12V60H20V94H0ZM40 94V56H52V94Z', '#131b29') + P('M0 84H52V94H0Z', '#2a3a4e') + each(26, function (i) { var x = (i * 17) % 50, y = (i * 29) % 82; return L('M' + (x + 3) + ' ' + y + 'l-3 9', '#9fb4c8', 0.7, op(0.6)); }) + P('M0 0L-9 5V96L0 94Z', '#6d4a34') + P('M52 0L61 5V96L52 94Z', '#6d4a34'), { id: 'street_doors', if: 'ch>=4' }),
        V(56, 134, 96, 34, P('M6 0H70Q86 10 78 20T44 30Q14 30 4 18Q-4 8 6 0Z', '#5f7687', op(0.42)) + P('M22 6Q40 3 54 8T44 16Q24 15 22 6Z', '#dce9f2', op(0.4)) + each(5, function (i) { return E(16 + i * 13, 9 + (i * 7) % 13, 3.4, 1, 'none', 'stroke="#e9f2f7" stroke-width=".7" opacity=".7"'); }), { if: 'ch>=4' }),
        ['sign', 74, 25, 36, 8, { text: 'EXIT', c: '#3a1c22', size: 5.4, ink: '#e6c97e' }],
        // up to the circle
        V(126, 48, 56, 86, R(-3, -4, 62, 90, '#4a2e2a', 1) + R(0, 0, 56, 86, '#3b2428') + each(8, function (i) { return R(i * 4, 75 - i * 10, 56 - i * 4, 11, sh('#97323f', -0.12 + i * 0.03)) + R(i * 4, 75 - i * 10, 56 - i * 4, 2, sh(BRASS, -0.05)); }) + L('M4 60L46 -2', BRASS, 3) + each(5, function (i) { return L('M' + (8 + i * 8) + ' ' + r1(54 - i * 11.6) + 'v22', sh(BRASS, -0.2), 1.1); }) + C(4, 60, 3, sh(BRASS, 0.2))), ['sign', 132, 35, 44, 8, { text: 'CIRCLE', c: '#3a1c22', size: 5.4, ink: '#e6c97e' }],
        // the doors to the stalls
        ['doors', 198, 50, 46, 84, { c: '#8b3440', frame: '#b98d42', glass: '#e8d9b0' }], ['sign', 200, 34, 42, 9, { text: 'STALLS', c: '#3a1c22', size: 6, ink: '#e6c97e' }],
        // tonight's bill, and the table under it
        V(253, 46, 30, 44, R(-3, -3, 36, 50, sh(BRASS, -0.25), 1) + R(-1.6, -1.6, 33.2, 47.2, BRASS, 1) + R(0, 0, 30, 44, '#f0e2bf') + R(1.6, 1.6, 26.8, 6, '#a52f38') + T(15, 6.4, 4.4, '#f0e2bf', 'MARIGOLD', { b: 1 }) + T(15, 15.4, 6.2, '#1f1a1c', 'ZEPHYRIN', { b: 1 }) + R(11.6, 18, 6.8, 12, '#1f1a1c') + L('M15 19V29', '#c8a04a', 0.7) + T(15, 35, 3.6, '#a52f38', 'VANISHING ACT', { b: 1 }) + L('M5 38.6H25M8 41H22', '#1f1a1c', 0.7) + P('M2 40L16 1H22L4 44H2Z', '#fff', op(0.16)), { id: 'poster_frame' }),
        V(250, 106, 38, 30, E(19, 30, 21, 2.4, '#000', op(0.2)) + R(2, 6, 3, 24, '#5a3b29') + R(33, 6, 3, 24, '#5a3b29') + P('M-3 2H41V14q-4.4 4-8.8 0t-8.8 0t-8.8 0t-8.8 0t-5.8 0Z', '#8b3440') + R(-3, 0, 44, 4, sh('#8b3440', 0.2), 1) + each(5, function (i) { return R(1 + (i % 2) * 1.6, -2 - i * 1.7, 12, 1.7, i % 2 ? '#e4d6b4' : PAPER); }) + R(26, -7, 11, 7, '#5d7a6a', 1) + R(25.4, -8.6, 12.2, 2.4, sh('#5d7a6a', 0.2), 1), { id: 'program_table' }),
        // one penny: your weight and the time
        V(177, 84, 21, 62, E(10.5, 61, 15, 2.6, '#000', op(0.24)) + R(-1, 53, 24, 8, '#4d1f28', 1.4) + R(1, 51.6, 19, 2.6, BRASS, 1) + P('M6 53L7.6 20H13.4L15 53Z', '#7a2a36') + R(9.4, 24, 2.2, 26, sh('#7a2a36', 0.24)) + C(10.5, 11, 12, '#5d1f2a') + C(10.5, 11, 10, BRASS) + C(10.5, 11, 8.6, '#f7efd9') + each(12, function (i) { var a = i * Math.PI / 6; return L('M' + r1(10.5 + Math.sin(a) * 7.6) + ' ' + r1(11 - Math.cos(a) * 7.6) + 'L' + r1(10.5 + Math.sin(a) * 6.2) + ' ' + r1(11 - Math.cos(a) * 6.2), '#4a3b2b', 0.7); }) + L('M10.5 11L14.8 5.6', '#a52f38', 1.3) + C(10.5, 11, 1.2, '#4a3b2b') + R(6.6, 27, 7.8, 5, '#f7efd9', 0.6) + L('M8 28.6h5M8 30.4h3', '#6a4a8a', 0.7), { id: 'weighing_machine' }),
        // the cloakroom
        V(300, 34, 70, 100, R(-4, -4, 78, 104, '#4a2e2a', 1) + R(0, 0, 70, 100, '#5a4632') + R(0, 13, 70, 2.4, BRASS, 1) + each(12, function (i) { return R(3 + i * 5.6, 5, 3.4, 5, PAPER, 0.4); })),
        V(303, 47, 54, 50, ['#4c5f70', '#7a4b52', '#6b6a4c'].map(function (c, i) { var x = 24 + i * 12.6; return L('M' + (x + 5) + ' 0v4', '#8a8a86', 1) + P('M' + (x + 1) + ' 5Q' + (x + 5) + ' 2 ' + (x + 9) + ' 5L' + (x + 12.4) + ' 44H' + (x - 2.4) + 'Z', c) + L('M' + (x + 5) + ' 7V43', sh(c, -0.25), 0.9); }).join(''), { if: 'ch=0' }),
        V(326, 47, 32, 48, each(5, function (i) { return L('M' + (4 + i * 6) + ' 0v3.6', BRASS, 1.4); }), { id: 'cloakroom', if: '!ch=0' }), V(326, 47, 32, 48, '', { id: 'cloakroom', if: 'ch=0' }),
        V(304, 47, 20, 50, L('M9 0v4', '#8a8a86', 1) + P('M3 5Q9 1.4 15 5L20 47H-2Z', '#25242c') + P('M5 5L9 13L13 5Z', '#4d1f28') + L('M9 13V46', '#3f3d48', 1) + C(10.6, 22, 0.9, '#8a8590') + C(10.6, 30, 0.9, '#8a8590'), { id: 'overcoat' }),
        V(296, 98, 80, 40, R(0, 38, 80, 3, '#000', 0, op(0.2)) + R(-3, 0, 84, 5, '#c59a5f', 1.2) + R(0, 5, 78, 35, '#8a5a3c') + each(3, function (i) { return R(4 + i * 25, 10, 20, 25, sh('#8a5a3c', -0.16), 1); })),
        V(300, 82, 22, 17, P('M0 4H22L20.6 17H1.4Z', '#9a7a52') + R(-1, 3, 24, 3, sh('#9a7a52', 0.16), 1) + L('M4 3Q3 -6 7 -7M17 3L20 -9', '#4a4a52', 1.4) + P('M8 3Q7 -3 9.6 -5Q11 -2 12 3Z', '#b8b4ac') + C(15, 1.4, 1.7, '#7fb0a0') + T(11, 13.6, 5, '#3a2a1c', 'LOST', { b: 1 }), { id: 'lost_box' }),
        V(334, 84, 18, 15, L('M4 4Q9 -6 14 4', '#a37c48', 1.6) + P('M0 4H18L16.4 15H1.6Z', '#d9b878') + L('M2 7H16M1.8 10H16.2M5 4.4V14.6M9 4.4V14.6M13 4.4V14.6', '#b08d52', 0.7) + P('M9 3Q17 0 18 9L13 7Z', '#7b9aa8'), { id: 'marguerite_bag', if: '!ch=0' }),
        V(326, 88, 5, 11, L('M2 0V10', '#6d7477', 1) + E(2, 10.4, 3.4, 1, '#6d7477') + R(-1, 5, 6, 3.4, PAPER, 0.3) + R(-0.6, 3, 5.4, 2.4, '#e2d3ac', 0.3)),
        V(60, 124, 14, 24, E(7, 23, 9, 2, '#000', op(0.2)) + R(1, 8, 12, 15, '#6d7477', 1.4) + L('M4 8Q2 -4 5 -5M9 8L11 -7M7 8V-3', '#3a3f52', 1.8) + L('M11 -7q3 -2 3 1', '#8a6846', 1.4)),
        V(116, 176, 12, 8, R(0, 1, 9, 6, PAPER, 0.4, 'transform="rotate(-14 5 4)"')),
        V(110, 60, 14, 20, gas()), V(286, 40, 14, 20, gas())
      ],
      ways: { w: [29, 74], n: [221, 100], u: [152, 78], e: [350, 150], out: [92, 86] }, at: { flipbook: [283, 101], cards6: [203, 132], cloak_ticket: [338, 72] },
      stand: [[150, 186], [232, 188], [96, 184], [274, 184], [190, 194], [40, 180], [322, 184]], who: { dot: [226, 186], brill: [98, 186], barnaby: [44, 182] }
    },

    // the box office: a cupboard with a window in it
    box_office: {
      wall: '#4f5f4c', paper: 'plank', dado: '#3c4a3b', dadoh: 34, floor: 'board', floorc: '#8a6846', y: 140, night: 0.26, nightc: '#141a1c',
      glow: [[158, 84, 92, '#ffe2a0'], [44, 70, 34, '#ffdf8c']],
      put: [
        // stubs on brass pegs, four rows of them
        V(92, 18, 96, 62, R(-4, -4, 104, 70, '#3a2b1f', 1.4) + R(0, 0, 96, 62, '#6d5237', 1) + ['STALLS', 'CIRCLE', 'GALLERY', 'BOXES'].map(function (t, j) { var y = 2 + j * 15, c = ['#d9b04a', '#c96a5a', '#8fae7a', '#8f9fc4'][j]; return R(0, y + 13, 96, 1.4, '#4d3824') + T(3, y + 9, 4.6, '#efe0bd', t, { a: 'start', b: 1, ls: 0.3 }) + each(6, function (i) { var x = 32 + i * 10.6; return C(x, y + 2.4, 1.3, BRASS) + each(3 - (i + j) % 3, function (k) { return R(x - 3.8 + k * 0.7, y + 3 + k * 1.4, 7.4, 7, sh(c, 0.18 - k * 0.12), 0.5); }); }); }).join(''), { id: 'ticket_rack' }),
        // six pigeonholes, one of them stuffed
        V(204, 24, 54, 50, R(-3, -3, 60, 56, '#3a2b1f', 1) + R(0, 0, 54, 50, '#6d5237') + ['PRINTER', 'AGENT', 'BAND', 'ACCTS', 'PRIVATE', ''].map(function (t, i) { var x = 2 + (i % 2) * 26, y = 2 + Math.floor(i / 2) * 16; return R(x, y, 24, 14, '#2b1f17') + (i === 5 ? '' : each(i === 0 ? 5 : 2 + i % 2, function (k) { return R(x + 3 + k * 3.4, y + 1.6 + (k % 2), 3, 12, [PAPER, '#dfe6e2', '#e8d6b0', '#e9c9c2', PAPER][k]); })) + R(x + 1.4, y + 10, 21, 3.8, '#efe0bd', 0.4) + (t ? T(x + 12, y + 13, 3.6, '#4a3528', t, { b: 1 }) : ''); }).join(''), { id: 'letter_rack' }),
        // the clock that prints the time
        V(268, 58, 24, 36, R(1, 20, 22, 16, '#6d4a2a', 1.4) + R(3, 28, 18, 3, '#1d1512') + P('M5 20Q5 0 12 0T19 20Z', '#8a6846') + C(12, 11, 8, BRASS) + C(12, 11, 6.6, '#f4ecd8') + L('M12 11V6.4M12 11L8.6 9', '#2b241c', 1.1) + L('M22 24Q30 20 29 11', BRASS, 2) + C(29, 10, 2.4, '#7d2733'), { id: 'stamp_clock' }),
        // the way your takings went before there were tills
        V(26, 62, 38, 40, at(19, 14, railway()), { id: 'railway_a' }),
        V(22, 24, 46, 9, R(0, 0, 46, 8.4, '#efe0bd', 1) + T(23, 6.2, 5.2, '#4a3528', 'CASH RAILWAY', { b: 1 })),
        // the desk along the wall
        V(84, 94, 212, 50, R(0, 48, 212, 3, '#000', 0, op(0.24)) + R(-4, 0, 220, 5, '#b98d5b', 1.4) + R(0, 5, 212, 11, '#7a5636') + R(4, 16, 6, 34, '#5e4129') + R(202, 16, 6, 34, '#5e4129') + R(20, 7, 46, 7, '#644627', 1) + R(83, 7, 46, 7, '#644627', 1) + R(146, 7, 46, 7, '#644627', 1) + C(43, 10.6, 1.3, BRASS) + C(106, 10.6, 1.3, BRASS) + C(169, 10.6, 1.3, BRASS)),
        V(92, 80, 40, 15, P('M0 14L4 8H19L20 10L21 8H36L40 14Z', '#efe6d0') + L('M20 10V14M6 10.4H17M5 12.2H17M23 10.4H34M23 12.2H35', '#a08d6c', 0.7) + P('M0 14H40V16H0Z', '#7d2733') + L('M30 5L37 13', '#2b2320', 1.2)),
        V(146, 66, 26, 29, L('M13 10V25', BRASS, 2) + E(13, 26.4, 8, 2.4, BRASS) + P('M4 10Q5 0 13 0T22 10Z', '#4f8a5e') + E(13, 10, 9, 1.8, '#fff2c2')),
        V(190, 80, 30, 15, R(0, 4, 30, 11, '#3a4b57', 1) + P('M1 4L4 -4H26L29 4Z', '#2b3a45') + R(4, 4.6, 22, 3, '#141c22') + C(8, 6, 1.8, BRASS) + C(13, 6.2, 1.8, '#b9bfc2') + C(21, 6, 1.8, BRASS)),
        // the shutter, from inside
        V(306, 44, 44, 58, R(-4, -4, 52, 66, '#3a2b1f', 1) + R(0, 0, 44, 50, '#8a6846', 1) + each(9, function (i) { return R(1, 1 + i * 5.4, 42, 4.4, sh('#8b6843', i % 2 ? -0.08 : 0.04)); }) + R(-6, 51, 56, 6, '#b98d5b', 1) + R(19, 40, 6, 6, BRASS, 1)),
        ['stool', 150, 128, 26, 34, { c2: '#7d2733' }],
        V(292, 140, 26, 22, E(13, 21, 14, 2, '#000', op(0.2)) + P('M1 0H25L22 21H4Z', '#8d8f7f') + L('M3 7H23M4 14H22', '#6f7163', 0.9) + P('M4 0Q6 -7 12 -5T22 0Z', PAPER) + P('M8 0Q12 -8 18 -2L16 0Z', '#e2d3ac'))
      ],
      ways: { e: [330, 124] }, at: { monday_proof: [220, 34] }, stand: [[230, 188], [110, 188], [70, 186], [300, 190]]
    },

    // the stalls bar: nine feet of zinc, a mirror nobody can see themselves in, and one bead of gas
    stalls_bar: {
      wall: '#3e5c5c', paper: 'stripe', dado: '#2d4545', dadoh: 34, floor: 'board', floorc: '#7a5a40', y: 134, night: 0.22, nightc: '#0f1b22',
      glow: [[206, 66, 100, '#ffe2a0'], [36, 60, 30, '#ffdf8c']],
      put: [
        // a door papered to match the wall, with no handle
        V(332, 36, 26, 98, R(0, 0, 40, 98, sh('#3e5c5c', 0.02)) + L('M0 98V0H40', '#2a4141', 1.1) + R(0, 64, 40, 2.4, sh('#2d4545', 0.22)) + R(0, 66, 40, 32, '#2d4545') + R(4, 71, 30, 23, sh('#2d4545', -0.1), 1) + R(5, 8, 30, 46, 'none', 1, 'stroke="#365252" stroke-width="1.4"') + E(6, 46, 3, 5, '#2f4848', op(0.7)), { id: 'bar_door', if: '!iron_up' }),
        V(332, 36, 26, 98, R(0, 0, 40, 98, '#100c0b') + P('M0 98V64L40 78V98Z', '#3a332d') + C(22, 58, 3, '#ffdf8c', op(0.7)) + C(22, 58, 7, '#ffdf8c', op(0.22)) + P('M40 0L22 6V104L40 98Z', sh('#3e5c5c', 0.06)) + P('M40 66L22 70V104L40 98Z', '#2d4545') + L('M22 6V104', '#1f3232', 1), { id: 'bar_door', if: 'iron_up' }),
        V(90, 16, 226, 64, '<g transform="scale(.9576 1)">' + R(-6, -6, 248, 76, '#5a3b22', 2) + R(-3, -3, 242, 70, GILT, 1.4) + R(0, 0, 236, 64, '#9fb8bb') + P('M10 64L70 0H112L48 64ZM150 64L206 0H222L168 64Z', '#fff', op(0.18)) + P('M0 52Q60 44 118 50T236 48V64H0Z', '#7d989c', op(0.7)) + T(118, 25, 17, '#c08a2a', 'ALDWINKLE’S STOUT', { b: 1, ls: 1.2 }) + T(118, 25, 17, 'none', 'ALDWINKLE’S STOUT', { b: 1, ls: 1.2, more: 'stroke="#7a5216" stroke-width=".7"' }) + L('M34 32H202', '#c08a2a', 1.4) + T(118, 45, 10.4, '#c08a2a', 'IT IS NOURISHING', { b: 1, ls: 2.4 }) + leaf(24, 39, 18, 200, '#a5772a') + leaf(212, 39, 18, -20, '#a5772a') + '</g>', { id: 'bar_mirror' }),
        V(90, 82, 226, 22, R(0, 15, 226, 4, '#5a3b22') + Scene.PIECES.bottles(70, 16, { seed: 5, n: 9 }, {}) + at(152, 0, Scene.PIECES.bottles(72, 16, { seed: 8, n: 9 }, {}))),
        // six red cones, of sand and not of water
        ['door', 6, 54, 36, 80, { c: '#6d4a34', glass: '#e8d9b0', frame: '#5a3b22' }],
        V(47, 44, 40, 56, each(2, function (j) { return R(0, j * 29, 40, 3, '#5a3b22', 1) + each(3, function (i) { var x = i * 13.4 + 0.6, y = j * 29; return L('M' + (x + 1.4) + ' ' + (y + 5) + 'Q' + (x + 6) + ' ' + (y - 2) + ' ' + (x + 10.6) + ' ' + (y + 5), '#8a9295', 1) + P('M' + x + ' ' + (y + 6) + 'H' + (x + 12) + 'L' + (x + 6) + ' ' + (y + 27) + 'Z', '#c23a34') + P('M' + x + ' ' + (y + 6) + 'H' + (x + 5) + 'L' + (x + 6) + ' ' + (y + 27) + 'Z', '#d8564c') + E(x + 6, y + 6, 6, 1.8, '#d9c08a') + T(x + 6, y + 13.6, 4, '#fff', 'FIRE', { b: 1, f: 'Arial,sans-serif' }); }); }), { id: 'buckets' }),
        V(196, 34, 40, 84, Scene.figure({ c: '#e9e3d4', shirt: '#f6f2e8', vest: '#3a2a2a', tie: 'bow', apron: '#efe9da', hair: '#6d4a2c', cut: 'slick', beard: 'mustache', build: 'stout', pose: 'folded' }), { if: 'ch=0' }),
        // the counter
        V(82, 104, 236, 56, E(118, 55, 124, 4, '#000', op(0.28)) + R(0, 8, 236, 47, '#6b4630') + each(8, function (i) { return R(5 + i * 29, 14, 23, 34, sh('#6b4630', -0.16), 1.4) + R(8 + i * 29, 17, 17, 28, sh('#6b4630', 0.06), 1); }) + R(-6, 0, 248, 9, '#b9c2c4', 2) + R(-6, 0, 248, 2.4, '#e3e9ea', 1) + L('M4 51H232', BRASS, 2.6)),
        V(293, 70, 24, 34, '<g transform="rotate(4 12 34)">' + R(-2, -2, 28, 36, WOOD, 1) + R(0, 0, 24, 32, '#2f3a3a') + T(12, 9, 5.4, '#e8efe9', 'PORT 4d', { b: 1 }) + L('M3 13H20M3 17.4H18M3 21.8H21M3 26.2H14', '#dfe8e3', 0.8, op(0.75)) + '</g>'),
        V(256, 72, 44, 33, R(0, 14, 44, 19, sh(BRASS, -0.2), 2) + P('M4 14Q4 0 22 0T40 14Z', BRASS) + R(12, 3, 20, 8, '#f4ecd8', 1) + T(22, 9.4, 6, '#2b241c', '4d', { b: 1 }) + each(4, function (i) { return C(9 + i * 8.6, 20, 2.4, '#f4ecd8') + C(9 + i * 8.6, 20, 1.4, '#7d2733'); }) + P('M-3 25H47L51 33H-7Z', '#2b241c') + each(4, function (i) { return E(6 + i * 11, 29.4, 4, 1.7, i % 2 ? '#c9cfd1' : '#c08a4a'); }), { id: 'till' }),
        // upside down on a cloth, except for two
        V(112, 90, 74, 15, R(-2, 12.4, 78, 2.4, '#e9e4d6') + each(7, function (i) { return P('M' + (2 + i * 10.6) + ' 13L' + (3.4 + i * 10.6) + ' 3H' + (8 + i * 10.6) + 'L' + (9.4 + i * 10.6) + ' 13Z', '#dff0f0', op(0.75)) + L('M' + (5.7 + i * 10.6) + ' 3V-1M' + (3.2 + i * 10.6) + ' -1.4h5', '#dff0f0', 1, op(0.85)); })),
        V(202, 90, 38, 15, each(2, function (i) { var x = 5 + i * 15; return P('M' + (x - 4) + ' 0Q' + (x - 4) + ' 7 ' + x + ' 7.4Q' + (x + 4) + ' 7 ' + (x + 4) + ' 0Z', '#e4f2f2', op(0.8)) + P('M' + (x - 3.6) + ' 3.4Q' + (x - 3) + ' 7 ' + x + ' 7.2Q' + (x + 3) + ' 7 ' + (x + 3.6) + ' 3.4Z', '#7a1f30') + L('M' + x + ' 7.4V13M' + (x - 3) + ' 13.6h6', '#e4f2f2', 1.2); }) + E(32, 13.6, 5, 1.2, '#7a1f30', op(0.55))),
        ['stool', 128, 134, 24, 40, { c2: '#7d2733' }], ['stool', 246, 136, 24, 40, { c2: '#7d2733' }],
        V(56, 18, 14, 20, gas()),
        ['sign', 2, 38, 44, 9, { text: 'FOYER', c: '#243838', size: 6, ink: '#e6c97e' }]
      ],
      ways: { w: [24, 104], n: [345, 116] }, at: { shilling: [278, 66] }, stand: [[196, 188], [70, 186], [300, 190], [110, 192]]
    },

    // the circle: eye to eye with the biggest thing in the building, and the light that finds a man in the stalls
    circle: {
      wall: '#38222c', paper: 'none', floor: 'carpet', floorc: '#54242d', y: 152, skirt: '#241318', night: 0.26, nightc: '#120c1c',
      dim: [['ch=0', 0.46], ['ch=1', 0.68], ['ch=2', 0.56], ['ch=3', 0.44], ['ch=4', 0.36], ['ch=4 iron_up', 0.1], ['ch>=5', 0.5]],
      glow: [[128, 66, 74, '#ffe2a0', 'ch=0|ch>=5'], [128, 70, 60, '#ffe2a0', 'ch=4'], [204, 104, 46, '#fff1c4', 'ch=0|ch=2|ch>=5'], [98, 106, 22, '#fffbe6', 'ch=2 lime_lit'], [120, 100, 90, '#ffdf8c', 'ch=3'], [18, 100, 40, '#ffdf8c'], [268, 70, 130, '#ffe39a', 'ch=4 iron_up']].concat(span(70, 188, 91, 11, 12, '#ffe2a0', 'ch=1')),
      put: [
        // the far side of the air: the arch, a long way down
        V(-360, -40, 1080, 192, R(0, 0, 1080, 192, '#2a1820') + P('M300 192L440 60H610L780 192Z', '#35202a')),
        V(46, 14, 164, 92, R(0, 0, 164, 92, '#4b2932') + each(5, function (i) { return P('M' + (8 + i * 31) + ' 0q15 12 30 0Z', '#5b323c'); }) + P('M0 0L-60 -30V130L0 92Z', '#3d2129') + P('M164 0L300 -40V140L164 92Z', '#3d2129')),
        V(64, 40, 128, 54, R(0, 0, 128, 54, '#ffe9b4') + '<g transform="scale(.6667)">' + iron(192, 78) + '</g>', { if: 'ch>=1 !iron_up' }),
        V(64, 40, 128, 54, '<g transform="scale(.6667 .692)">' + arch('turn') + '</g>', { if: 'ch=0 !called' }), V(64, 40, 128, 54, '<g transform="scale(.6667 .692)">' + arch('gone') + '</g>', { if: 'ch=0 called' }), V(64, 40, 128, 54, '<g transform="scale(.6667 .692)">' + arch('night') + '</g>', { if: 'iron_up !ch>=5' }), V(64, 40, 128, 54, '<g transform="scale(.6667 .692)">' + arch('again') + '</g>', { if: 'ch>=5 !act_done' }), V(64, 40, 128, 54, '<g transform="scale(.6667 .692)">' + arch('after') + '</g>', { if: 'ch>=5 act_done' }),
        V(64, 40, 128, 54, '<g transform="scale(.6667)">' + gilt(192, 81) + '</g>'),
        // nine hundred seats, from above
        V(-40, 95, 440, 40, P('M100 0H236L330 40H4Z', '#5b2732') + each(5, function (i) { var y = 3 + i * 7.6, a = 98 - i * 17, b = 238 + i * 17; return L('M' + a + ' ' + y + 'H' + (b), '#8b3440', 4 + i * 0.5) + L('M' + a + ' ' + (y - 1.6) + 'H' + b, '#a8485a', 1); }) + P('M163 0H173L182 40H154Z', '#a04653')),
        V(92, 99, 12, 12, C(5.4, 4.4, 2.2, '#17151a') + R(2.2, 5.6, 6.4, 3.4, '#232127', 1), { if: '!ch>=4 !iron_up' }),
        // the beam, when somebody swings it
        V(92, 76, 116, 40, P('M112 12L-2 22L2 36L114 22Z', '#fffbe0', op(0.4)) + E(6, 29, 13, 5, '#fffbe0', op(0.6)), { if: 'ch=2 lime_lit' }),
        V(118, 58, 96, 60, P('M74 30L14 -2L-6 28L72 46Z', '#fffbe0', op(0.3)), { if: 'ch=0|ch>=5' }),
        // the way out to the manager, with a light under it
        ['door', 4, 62, 32, 90, { c: '#5a3b29', frame: '#a8803f', text: 'OFFICE', size: 5.4 }], V(4, 150, 32, 5, R(0, 0, 32, 3, '#ffe2a0', 1, op(0.8))),
        // the rail
        V(-200, 118, 780, 36, R(0, 0, 780, 4.4, BRASS, 2) + R(0, 1, 780, 1.2, sh(BRASS, 0.45)) + R(0, 7, 780, 28, '#7d2733') + R(0, 7, 780, 3, sh(PLUSH, 0.12)) + each(40, function (i) { return P('M' + i * 20 + ' 14q10 12 20 0', 'none', 'stroke="' + GILT + '" stroke-width="1.6"') + C(i * 20, 14, 1.8, GILT); })),
        // the limelight, its hose, and the hole the hose goes home through
        // the lime boy, who is thirteen, and would rather be shot
        V(224, 104, 40, 84, '<g transform="translate(3 13) scale(.85)">' + Scene.figure({ c: '#5d5346', shirt: '#d9d1c0', legs: '#4a4238', hair: '#6d4a2c', hat: 'cap', hatc: '#6d5f4c', build: 'slim', pose: 'hips' }) + '</g>', { if: 'ch=0' }),
        V(196, 72, 36, 84, L('M17 50V80', '#3b3a3c', 3) + L('M17 58L5 82M17 58L29 82', '#3b3a3c', 2.6) + L('M26 24Q38 40 30 62T44 84', '#8d3b34', 2.4) + '<g transform="rotate(-12 17 24)">' + R(4, 12, 28, 22, '#3f4348', 2) + R(8, 5, 14, 8, '#33363a', 1.4) + R(12, -2, 6, 8, '#33363a') + R(-7, 14, 12, 18, '#565b60', 1.4) + E(-7, 23, 3.4, 9, '#fff6cf') + C(24, 23, 3.4, BRASS) + L('M30 20H37', '#8a6846', 3) + L('M8 16h14M8 19h14', '#2b2d31', 1) + '</g>', { id: 'limelight', if: 'ch=1|ch=2 !lime_lit' }),
        V(196, 72, 36, 84, L('M17 50V80', '#3b3a3c', 3) + L('M17 58L5 82M17 58L29 82', '#3b3a3c', 2.6) + L('M26 24Q38 40 30 62T44 84', '#8d3b34', 2.4) + '<g transform="rotate(-12 17 24)">' + R(4, 12, 28, 22, '#3f4348', 2) + R(8, 5, 14, 8, '#33363a', 1.4) + R(12, -2, 6, 8, '#33363a') + R(-7, 14, 12, 18, '#565b60', 1.4) + E(-7, 23, 3.4, 9, '#fff6cf') + C(24, 23, 3.4, BRASS) + L('M30 20H37', '#8a6846', 3) + L('M8 16h14M8 19h14', '#2b2d31', 1) + '</g>', { id: 'limelight', if: 'ch=3|ch=4' }),
        V(196, 72, 36, 84, L('M17 50V80', '#3b3a3c', 3) + L('M17 58L5 82M17 58L29 82', '#3b3a3c', 2.6) + L('M26 24Q38 40 30 62T44 84', '#8d3b34', 2.4) + '<g transform="rotate(-24 17 24)">' + R(4, 12, 28, 22, '#3f4348', 2) + R(8, 5, 14, 8, '#33363a', 1.4) + R(12, -2, 6, 8, '#33363a') + R(-7, 14, 12, 18, '#565b60', 1.4) + E(-7, 23, 4.4, 10, '#fffdf0') + C(24, 23, 3.4, '#ffb84a') + L('M30 20H37', '#8a6846', 3) + '</g>', { id: 'limelight', if: 'ch=0|ch>=5' }),
        V(196, 72, 36, 84, L('M17 50V80', '#3b3a3c', 3) + L('M17 58L5 82M17 58L29 82', '#3b3a3c', 2.6) + L('M26 24Q38 40 30 62T44 84', '#8d3b34', 2.4) + '<g transform="rotate(-24 17 24)">' + R(4, 12, 28, 22, '#3f4348', 2) + R(8, 5, 14, 8, '#33363a', 1.4) + R(12, -2, 6, 8, '#33363a') + R(-7, 14, 12, 18, '#565b60', 1.4) + E(-7, 23, 4.4, 10, '#fffdf0') + C(24, 23, 3.4, '#ffb84a') + L('M30 20H37', '#8a6846', 3) + '</g>', { id: 'limelight', if: 'ch=2 lime_lit' }),
        // the chandelier
        V(222, -6, 96, 116, lights(96, 104), { id: 'chandelier', if: '!ch=4' }), V(222, -6, 96, 116, lights(96, 104), { id: 'chandelier', if: 'ch=4 !iron_up' }), V(222, -6, 96, 116, lights(96, 104, true), { id: 'chandelier', if: 'ch=4 iron_up' }),
        V(226, 100, 92, 22, each(18, function (i) { return C(3 + (i * 37) % 88, 2 + (i * 11) % 18, 0.7, '#d9d0bd', op(0.55)); }), { if: '!ch=4' }),
        // eighty-six bare steps, with a chain across them
        V(324, 44, 36, 110, R(-5, -5, 50, 116, '#241318', 1) + R(0, 0, 44, 110, '#1a0f13') + each(9, function (i) { return R(i * 3, 98 - i * 11, 44, 12, sh('#8a8275', -0.34 + i * 0.012)) + R(i * 3, 98 - i * 11, 44, 1.6, sh('#8a8275', -0.1)); }) + L('M0 66Q20 78 42 64', '#b9b2a0', 1.8, 'stroke-dasharray="2.6 1.8"') + '<g transform="rotate(-3 19 78)">' + R(3, 73, 34, 15, PAPER, 1) + T(20, 79.6, 5.4, '#7d2733', 'NOT', { b: 1, ls: 0.4 }) + T(20, 85.6, 5.4, '#7d2733', 'THIS WAY', { b: 1 }) + '</g>', { id: 'gallery_stairs' }),
        V(-120, 160, 600, 26, at(120, 0, rows(0, 26, 19, 156, 202, sh(PLUSH, -0.04), -110, 470))),
        V(-120, 180, 600, 40, at(120, 0, rows(0, 34, 24, 148, 210, sh(PLUSH, 0.04), -110, 470)))
      ],
      ways: { w: [20, 104], d: [179, 190] }, at: { opera_glasses: [246, 114] },
      stand: [[72, 186, 161], [130, 186, 161], [180, 192], [262, 186, 161], [304, 186, 161]], who: { cosmo: [104, 186, 161], dot: [184, 188, 176] }
    },

    // the manager's office: about the size of a bathroom, and every wall of it looking at you
    office: {
      wall: '#9c7a42', paper: 'damask', dado: '#5e4229', dadoh: 32, floor: 'carpet', floorc: '#5f4a38', y: 138, night: 0.2, nightc: '#1a1426',
      glow: [[216, 78, 84, '#ffe2a0'], [120, 58, 40, '#9db4d6']],
      put: [
        // a wet street and a lamp in it
        ['window', 100, 24, 46, 58, { sky: 'rain', drape: '#7d2f38', seed: 5, view: P('M0 44H12V30H24V40H34V26H46V58H0Z', '#141c2a') + R(15, 33, 3, 4, '#ffdf8c') + R(38, 31, 3, 4, '#ffdf8c') + C(29, 40, 6, '#ffdf8c', op(0.35)) + C(29, 40, 1.6, '#fff3c8') + L('M29 42V58', '#0c1320', 1.4) + each(12, function (i) { return L('M' + (4 + i * 3.7) + ' ' + (6 + i * 13 % 44) + 'l-2 7', '#a9bccf', 0.6, op(0.5)); }) }],
        // twenty-two years of companies, in frames that don't match
        V(154, 12, 126, 50, each(11, function (i) { var x = [0, 25, 47, 76, 98, 0, 20, 46, 66, 90, 109][i], y = [2, 0, 3, 0, 2, 27, 26, 28, 25, 27, 29][i], w = [21, 18, 25, 18, 24, 16, 22, 16, 20, 15, 16][i], h = [19, 20, 17, 21, 19, 18, 20, 17, 21, 19, 17][i], c = ['#3c2c20', '#b98d42', '#2a2523', '#6d4a2f'][i % 4]; return R(x - 1.6, y - 1.6, w + 3.2, h + 3.2, c, 0.8) + R(x, y, w, h, ['#d9c9a4', '#cbb88f', '#e2d4b2'][i % 3]) + R(x + 1.6, y + 1.6, w - 3.2, h * 0.36, ['#bfae8a', '#b3a27d', '#c9b994'][i % 3]) + each(Math.round(w / 3.6), function (k) { return C(x + 2.6 + k * (w - 4) / Math.round(w / 3.6), y + h * 0.42 + (k % 2) * 1.4, 1.2, '#6f5a42') + R(x + 1.6 + k * (w - 4) / Math.round(w / 3.6), y + h * 0.5 + (k % 2) * 1.4, 2.4, h * 0.26, sh('#6f5a42', (k % 3) * 0.12)); }) + T(x + w / 2, y + h - 1, 2.8, '#6b5236', String(1890 + i * 2), {}); }) + '<g>' + R(45, 1, 29, 21, '#b0485e', 1) + R(47, 3, 25, 17, '#e2d4b2') + R(48.6, 4.6, 21.8, 6, '#c9b994') + each(7, function (k) { return C(50 + k * 3.2, 10.4 + (k % 2) * 1.2, 1.2, '#5f4a36') + R(49 + k * 3.2, 11.6 + (k % 2) * 1.2, 2.2, 4.6, k === 3 ? '#efe6d0' : '#6f5a42'); }) + T(59.6, 19, 2.8, '#6b5236', '1906', { b: 1 }) + '</g>', { id: 'photographs' }),
        V(12, 14, 74, 50, each(6, function (i) { var x = [0, 24, 50, 2, 26, 52][i], y = [0, 2, 0, 27, 29, 26][i], w = [20, 22, 20, 20, 20, 22][i], h = [22, 19, 21, 18, 18, 20][i]; return R(x - 1.6, y - 1.6, w + 3.2, h + 3.2, ['#6d4a2f', '#2a2523', '#b98d42'][i % 3], 0.8) + R(x, y, w, h, ['#e2d4b2', '#d9c9a4', '#cbb88f'][i % 3]) + each(5, function (k) { return C(x + 3 + k * 3.6, y + h * 0.42 + (k % 2) * 1.4, 1.2, '#6f5a42') + R(x + 2 + k * 3.6, y + h * 0.5 + (k % 2) * 1.4, 2.4, h * 0.3, '#7d6850'); }); })),
        ['fireplace', 20, 82, 56, 56, { out: true, c: '#c9bba0' }], V(16, 74, 64, 10, R(6, 0, 8, 8, '#6d4a2f', 1) + C(10, 4, 3, '#f4ecd8') + E(46, 6, 9, 3, '#8a9295') + R(24, 2, 12, 6, '#efe0bd', 0.6)),
        // the safe: green, gold inside, and not quite shut
        V(104, 98, 44, 40, E(22, 40, 25, 3, '#000', op(0.26)) + R(0, 0, 44, 38, '#3f6a50', 2.4) + R(3, 3, 38, 32, '#101513', 1.4) + R(5, 5, 34, 28, '#c9a24a', 1) + R(6.4, 6.4, 31, 25, '#1b2320') + R(8, 22, 26, 8, PAPER) + P('M3 3L37 5.6V33.6L3 35Z', sh('#3f6a50', 0.1)) + P('M6 6.4L34 8.4V31L6 32Z', 'none', 'stroke="#c9a24a" stroke-width="1"') + C(20, 19.6, 5.6, BRASS) + C(20, 19.6, 3.2, sh(BRASS, -0.3)) + L('M28 15V24', BRASS, 2.4) + R(2, 36, 6, 4, '#24382e') + R(36, 36, 6, 4, '#24382e'), { id: 'office_safe', if: '!crisp_opens' }),
        V(104, 98, 44, 40, E(22, 40, 25, 3, '#000', op(0.26)) + R(0, 0, 44, 38, '#3f6a50', 2.4) + R(3, 3, 38, 32, '#c9a24a', 1.4) + R(5, 5, 34, 28, '#1b2320') + R(5, 18, 34, 1.8, '#c9a24a') + each(5, function (i) { return P('M' + (7 + i * 6.4) + ' 17Q' + (6 + i * 6.4) + ' 10 ' + (9.6 + i * 6.4) + ' 9T' + (12.4 + i * 6.4) + ' 17Z', '#b9a27a'); }) + R(8, 25, 20, 3, PAPER) + R(9, 28, 22, 4, '#7d2733') + P('M3 3L-16 -1V39L3 35Z', sh('#3f6a50', 0.14)) + L('M0 6L-13 3V35L0 32Z', '#c9a24a', 0.9) + R(2, 36, 6, 4, '#24382e') + R(36, 36, 6, 4, '#24382e'), { id: 'office_safe', if: 'crisp_opens' }),
        // three towers of bills, leaning
        V(166, 72, 92, 68, E(46, 67, 50, 3, '#000', op(0.26)) + R(0, 34, 92, 32, '#74492d', 1.4) + R(-3, 30, 98, 6, '#96653f', 1.4) + P('M4 30V10Q46 -2 88 10V30Z', '#5e3a24') + each(6, function (i) { return R(8 + i * 13, 14, 11, 14, '#3b2417') + (i % 2 ? R(10 + i * 13, 18, 7, 10, PAPER) : ''); }) + each(3, function (i) { return R(4, 40 + i * 8.4, 26, 6.6, sh('#74492d', -0.16), 0.8) + C(17, 43.4 + i * 8.4, 1.2, BRASS) + R(62, 40 + i * 8.4, 26, 6.6, sh('#74492d', -0.16), 0.8) + C(75, 43.4 + i * 8.4, 1.2, BRASS); }) + R(33, 38, 26, 28, '#2f1d12') +
          each(3, function (t) { return '<g transform="rotate(' + [-5, 4, 9][t] + ' ' + (18 + t * 27) + ' 30)">' + each([13, 16, 11][t], function (k) { return R(9 + t * 27 + (k * 5 % 3) * 0.8, 28 - k * 2.1, 17, 1.7, ['#efe6d0', '#e2d3ac', '#dfe6e2', '#e9c9c2'][(k + t) % 4]); }) + '</g>'; }), { id: 'rolltop' }),
        V(150, 60, 16, 34, L('M12 34V16Q12 6 4 8', BRASS, 1.8) + P('M-6 14Q-5 5 3 5T11 13Z', '#4f8a5e') + E(2.6, 14, 8, 1.6, '#fff2c2')),
        V(258, 82, 46, 58, Scene.PIECES.armchair(46, 58, { c: '#6d3a35' }, {})),
        // the tube lettered PROMPT
        V(294, 48, 26, 86, at(13, 20, pipe('PROMPT', { h: 64 })), { id: 'tube_office', if: '!tube_open' }), V(294, 48, 26, 86, at(13, 20, pipe('PROMPT', { h: 64, open: true })), { id: 'tube_office', if: 'tube_open' }),
        ['door', 324, 46, 32, 92, { c: '#5e4229', glass: '#d8cba6', frame: '#46301d' }]
      ],
      ways: { e: [340, 104] }, at: { lily_photo: [214, 20] }, stand: [[214, 192], [60, 186], [284, 192], [140, 190]], who: { barnaby: [66, 188] }
    },

    // ------------------------------------------------------------ backstage
    // the stage, looking out: the back of the iron, and then, when it goes up, the whole dark bowl of the house
    stage: {
      wall: '#262228', paper: 'none', floor: 'board', floorc: '#9b7350', y: 124, skirt: '#1a171c', night: 0.18, nightc: '#0e0c18',
      dim: [['ch=0', 0.3], ['ch=0 called', 0.42], ['ch>=1 !iron_up', 0.3], ['ch=4', 0.24], ['ch>=5', 0.32], ['ch>=6', 0.66]],
      glow: [[180, 118, 96, '#ffe9b4', 'ch>=6'], [180, 90, 26, '#fffbe6', 'ch>=6'], [180, 90, 12, '#ffffff', 'ch>=6'], [180, 90, 110, '#fff6d8', 'ch=0 !called'], [262, 92, 120, '#ffe9b4', 'ch=0 called'], [262, 92, 120, '#ffe9b4', '!ch=0 !ch>=5'], [180, 112, 96, '#fff6d8', 'ch=5'], [20, 96, 44, '#ffdf8c', 'ch<=5']],
      put: [
        // the house, when there is nothing in the way of it
        V(54, 4, 252, 122, house(252, 122, { full: true }), { if: 'ch=0 called' }),
        V(54, 4, 252, 122, house(252, 122, {}), { if: 'iron_up' }),
        V(54, 4, 252, 122, R(0, 116, 252, 6, '#ffe9b4') + iron(252, 119, { back: true }) + each(2, function (i) { return at(i * 252 - (i ? 8 : 4), 0, R(0, 0, 12, 122, '#3a3f42') + each(6, function (k) { return C(6, 10 + k * 21, 4.4, '#8a9295') + C(6, 10 + k * 21, 1.7, '#3a3f42'); })); }), { id: 'iron_back', if: '!ch=0 !iron_up' }),
        V(54, -4, 252, 18, R(0, 0, 252, 13, '#666e71') + R(0, 10, 252, 3, '#8a9295') + each(20, function (i) { return C(7 + i * 12.6, 5, 0.9, '#3a4043'); }) + L('M40 11.6q9 1.4 20 0', '#dfe5e6', 1.2), { id: 'iron_back', if: 'ch=0|iron_up' }),
        // footlights, seen from the wrong side
        V(62, 119, 236, 8, R(0, 4, 236, 4, '#5d432c') + each(13, function (i) { return P('M' + (4 + i * 18) + ' 5q0 -6 6 -6t6 6Z', '#4a4e52') + E(10 + i * 18, -1, 5, 1.2, '#ffe9ae', op(0.7)); })),
        // the cloth, half flown and hanging crooked
        V(66, -6, 228, 56, '<g transform="rotate(1.8 114 0)">' + L('M20 -10V4M114 -10V4M208 -10V4', '#c9b183', 1.4) + cloth(228, 46, { r: 20 }) + '</g>', { id: 'drop', if: '!ch=0 !ch>=5' }),
        // the marigolds in: a whole wall of them, with the lime coming through
        V(54, -2, 252, 128, cloth(252, 126, { r: 23 }) + E(126, 70, 90, 56, '#fffbe6', op(0.16)), { id: 'drop', if: 'ch=0 !called' }), V(54, -2, 252, 128, cloth(252, 126, { r: 23 }) + E(126, 70, 90, 56, '#fffbe6', op(0.16)), { id: 'drop', if: 'ch>=5 !act_done' }),
        V(66, -4, 228, 26, L('M20 -10V4M114 -10V4M208 -10V4', '#c9b183', 1.4) + cloth(228, 22, { r: 11 }), { id: 'drop', if: 'ch=0 called' }), V(66, -4, 228, 26, L('M20 -10V4M114 -10V4M208 -10V4', '#c9b183', 1.4) + cloth(228, 22, { r: 11 }), { id: 'drop', if: 'act_done' }),
        // the wings: canvas on one side, black drapes and the way up on the other
        V(-150, -10, 206, 150, R(0, 0, 160, 150, '#1f1b20') + at(136, 4, back(36, 132, 'P 1')) + at(168, -2, back(38, 142, 'MARIGOLD')) + P('M130 40H138V140H130Z', '#ffdf8c', op(0.5))),
        V(304, -10, 206, 150, each(8, function (i) { return R(i * 9, 0, 9.4, 144 - (i % 2) * 2, sh('#2b2530', i % 2 ? -0.2 : 0.06)); }) + R(72, 0, 140, 150, '#1f1b20')),
        V(318, 0, 24, 136, Scene.PIECES.ladder(20, 136, { c: '#8a9295' }, {})),
        // chalk, and scuffs
        V(110, 128, 150, 60, L('M36 24l6 6m0 -6l-6 6M104 24l6 6m0 -6l-6 6M34 44l6 6m0 -6l-6 6M106 44l6 6m0 -6l-6 6', '#f4efe2', 1.4, op(0.75)) + each(9, function (i) { return L('M' + (i * 17 % 140) + ' ' + (10 + i * 23 % 44) + 'q8 -2 15 1', '#c9a47c', 1, op(0.6)); })),
        // its long shadow, and itself
        V(40, 146, 124, 34, P('M112 4L0 30H54L164 10Z', '#1d1512', op(0.36)), { if: '!ch=0 !ch>=5' }),
        V(118, 44, 124, 140, P('M50 0H74L122 128H2Z', '#fffbe6', op(0.26)) + E(62, 124, 62, 11, '#fff6d6', op(0.42)), { if: 'ch=5' }),
        // the house is dark: everybody has gone home, and the one lamp that is never put out
        V(146, 84, 68, 84, E(34, 78, 46, 9, '#ffe9b4', op(0.3)) + at(34, 0, worklamp(78)), { if: 'ch>=6' }),
        // he waits with his back to you, quite still
        V(214, 82, 40, 84, E(20, 82, 17, 2.2, '#000', op(0.26)) + P('M20 20Q30 21 32 34L37 81Q20 86 3 81L8 34Q10 21 20 20Z', '#1b181d') + L('M14 34L10 78M20 30V80M26 34L30 78', '#312c35', 1.1) + P('M13 20Q20 14 27 20L25 24Q20 21 15 24Z', '#2c2830') + E(20, 13, 6.2, 7, '#3a2c24') + R(14.2, -8, 11.6, 16, '#17151a', 0.8) + R(14.2, 4, 11.6, 2.4, '#3a3540') + R(10.4, 7, 19.2, 2.2, '#121014', 1.1), { if: 'ch=0 !called' }),
        V(153, 54, 54, 104, box(54, 104, {}), { id: 'cabinet', if: 'ch=0 !called' }), V(153, 54, 54, 104, box(54, 104, {}), { id: 'cabinet', if: '!ch=0 !ch>=4' }), V(153, 54, 54, 104, box(54, 104, {}), { id: 'cabinet', if: 'ch>=5 !act_done' }),
        V(153, 54, 54, 104, box(54, 104, { open: true, empty: true }), { id: 'cabinet', if: 'ch=0 called' }), V(153, 54, 54, 104, box(54, 104, { open: true, see: at(9, 26, bloom(0, 0, 6)) + at(44, 30, bloom(0, 0, 6)) }), { id: 'cabinet', if: 'ch=4' }), V(153, 54, 54, 104, box(54, 104, { open: true }), { id: 'cabinet', if: 'act_done !ch>=6' }),
        // the trap, and the way under
        V(86, 158, 50, 13, P('M5 0H45L50 12H0Z', '#7a5636') + L('M2.6 6H47.4M24.6 0V12', '#4f3724', 1.1) + C(13, 9, 1.7, BRASS) + L('M4 0H46', '#c79a6a', 0.9)),
        // she has her arm out, and is smiling as if somebody had pinned it on
        V(106, 92, 40, 84, Scene.figure({ c: '#b79ccc', c2: '#e9dcf2', skirt: 'knee', legs: '#cbb4dc', stocking: '#ead9c8', hair: '#2f2420', cut: 'bun', build: 'slim', pose: 'raised' }), { if: 'ch=0 called' }),
        V(262, 72, 22, 88, at(11, 4, worklamp(80)), { if: '!ch=0 !ch>=5' }), V(262, 72, 22, 88, at(11, 4, worklamp(80)), { if: 'ch=0 called' }),
        V(214, 170, 60, 12, L('M4 8L46 2', '#b08a56', 2.2) + P('M44 -2L60 -3L61 6L45 6Z', '#d9b45e') + L('M48 -1L60 -1.6M48 2L60 2', '#a37c33', 0.8), { if: '!ch=0 !ch>=5' })
      ],
      ways: { w: [26, 96], e: [345, 96], d: [111, 168], u: [330, 26], s: [180, 84] }, at: {},
      stand: [[116, 188], [246, 190], [70, 184], [292, 186], [30, 188], [330, 190], [140, 194], [220, 194]],
      who: { plum: [22, 188], dot: [49, 184], marguerite: [77, 190], ignatius: [106, 194], harriet: [232, 192], barnaby: [264, 190], cosmo: [300, 186], brill: [334, 190], A: [136, 197], B: [136, 197] }
    },

    // the prompt corner: six square feet that run a building
    prompt: {
      wall: '#5b453b', paper: 'brick', floor: 'board', floorc: '#7d6046', y: 138, skirt: '#3a2a22', night: 0.36, nightc: '#110d1c',
      glow: [[160, 82, 78, '#ffe2a0', '!ch=0'], [226, 66, 48, '#ffd08a'], [318, 90, 60, '#fff1c4'], [14, 96, 40, '#ffdf8c']],
      put: [
        // the passage to the stage door
        V(0, 48, 30, 90, R(-24, -6, 60, 96, '#3a2a22', 1) + R(-20, 0, 50, 90, '#c79a5a') + P('M-20 90V56L30 72V90Z', '#8a6846') + R(-20, 0, 50, 90, '#ffdf8c', 0, op(0.3))),
        // up to the dressing rooms: stone, and down to the workshop
        V(38, 40, 42, 98, R(-3, -4, 48, 104, '#3a2a22', 1) + R(0, 0, 42, 98, '#241a16') + each(9, function (i) { return R(i * 3.4, 88 - i * 10.4, 42 - i * 3.4, 11, sh('#9a8f7e', -0.3 + i * 0.03)) + R(i * 3.4, 88 - i * 10.4, 42 - i * 3.4, 1.8, '#a89c88'); }) + L('M2 64L38 -4', '#8a9295', 2)),
        ['sign', 34, 28, 50, 8, { text: 'No 1 DRESSING', c: '#2b201b', size: 4.6, ink: '#e6c97e' }],
        // the flat you cannot see past, for as long as the act lasts
        V(92, 6, 92, 134, back(92, 132, 'MARIGOLD 7') + each(4, function (j) { return L('M' + (12 + j % 2 * 40) + ' ' + (102 + (j >> 1) * 13) + 'h22m-22 3.4h17m-17 3.4h20', '#6b6258', 0.8); }) + L('M88 0V132', '#ffe2a0', 1.6, op(0.75)), { if: 'ch=0' }),
        // her shelf, and what plays on it
        V(90, 34, 44, 42, R(0, 36, 44, 4, WOOD, 1) + P('M6 40V46L10 40ZM38 40V46L34 40Z', sh(WOOD, -0.2)) + '<g transform="translate(42 0) scale(-1 1)">' + Scene.PIECES.phonograph(40, 36, { c: '#8a5a34' }, {}) + '</g>', { id: 'phonograph', if: '!ch=0 !ph_wound' }),
        V(90, 34, 44, 42, R(0, 36, 44, 4, WOOD, 1) + P('M6 40V46L10 40ZM38 40V46L34 40Z', sh(WOOD, -0.2)) + Scene.PIECES.phonograph(40, 36, { c: '#8a5a34' }, {}), { id: 'phonograph', if: '!ch=0 ph_wound' }),
        // the desk, the lamp, and thirty-one years of Marigolds in one book
        V(128, 100, 74, 44, E(37, 42, 42, 3, '#000', op(0.3)) + P('M-3 4L74 0V6L-3 10Z', '#a3734a') + R(0, 8, 70, 34, '#6b4630') + R(6, 13, 26, 10, sh('#6b4630', -0.18), 1) + R(38, 13, 26, 10, sh('#6b4630', -0.18), 1) + C(19, 18, 1.4, BRASS) + C(51, 18, 1.4, BRASS) + R(6, 26, 58, 16, '#2b1c14'), { if: '!ch=0' }),
        V(136, 74, 44, 28, R(18, 18, 6, 10, '#3b2a20') + P('M0 4L20 0L22 4L24 0L44 4L43 22L24 18L22 21L20 18L1 22Z', '#efe6d0') + P('M0 4L20 0L22 4V21L20 18L1 22Z', '#e2d6b8') + L('M4 8L18 5M4 11.4L18 8.4M4 14.8L18 11.8M26 5L40 8M26 8.4L40 11.4', '#8a7a60', 0.8) + L('M26 12L40 15M27 10L39 17', '#3f6fb5', 1.4) + P('M20 0L22 4L24 0V-1.4H20Z', '#7d2733') + L('M30 -3L42 1', '#d9a441', 1.6), { id: 'prompt_book', if: '!ch=0' }),
        V(182, 72, 20, 30, L('M10 12V29', BRASS, 1.8) + E(10, 29, 6, 1.8, BRASS) + P('M0 13Q1 2 10 2T20 13Z', '#4f8a5e') + E(10, 13, 10, 1.9, '#fff2c2'), { if: '!ch=0' }),
        // seven switches under seven glass jewels
        V(202, 44, 72, 38, R(32, 36, 8, 60, '#5a3f2b') + R(-3, -3, 78, 44, '#3a2a1c', 2) + R(0, 0, 72, 38, BRASS, 1.4) + R(2, 2, 68, 34, sh(BRASS, 0.12), 1) + each(7, function (i) { var x = 8.4 + i * 9.2, c = ['#f1ead2', '#3f6fb5', '#c0453f', '#f1ead2', '#3f6fb5', '#d98f1e', '#3d8a55'][i]; return C(x, 11.6, 4.1, '#3a2a1c') + C(x, 11.6, 3.1, c) + C(x - 1, 10.5, 0.9, '#fff', op(0.8)) + R(x - 2.6, 20, 5.2, 9.6, '#3a2a1c', 1) + R(x - 1.3, i % 2 ? 24.6 : 20.8, 2.6, 4.2, '#efe0bd', 0.8) + T(x, 34.6, 3.6, '#4a3416', String(i + 1), { b: 1 }); }), { id: 'cue_board' }),
        // the tube lettered OFFICE
        V(100, 82, 26, 60, at(13, 18, pipe('OFFICE', { h: 36 })), { id: 'tube_prompt', if: '!ch=0 !tube_open' }), V(100, 82, 26, 60, at(13, 18, pipe('OFFICE', { h: 36, open: true })), { id: 'tube_prompt', if: '!ch=0 tube_open' }),
        // every light in the building
        V(276, 52, 24, 92, E(12, 91, 15, 2.6, '#000', op(0.26)) + R(0, 18, 24, 72, '#4a4f55', 1) + C(12, 9, 8, BRASS) + C(12, 9, 6.4, '#f4ecd8') + L('M12 9L15.6 4.6', '#a52f38', 1.2) + each(8, function (i) { var x = 6.4 + (i % 2) * 11.2, y = 28 + Math.floor(i / 2) * 15; return R(x - 4, y - 6.6, 8, 3, '#f1ead2', 0.5) + C(x, y + 1.4, 3.1, BRASS) + L('M' + (x - 3.4) + ' ' + (y + 1.4) + 'h6.8', sh(BRASS, 0.3), 1.8, 'transform="rotate(' + (i % 3) * 45 + ' ' + x + ' ' + (y + 1.4) + ')"'); }), { id: 'gas_table', if: '!ch=0' }),
        // basket forty-one, and a workbox nobody mentions
        V(134, 126, 50, 26, E(25, 25, 28, 3, '#000', op(0.3)) + P('M0 5H50L47 26H3Z', '#b98d52') + L('M2 10H48M2.6 15H47.4M3 20H47M9 5L10 26M18 5L18.6 26M27 5V26M36 5L35.4 26M44 5L43 26', '#91693a', 0.9) + R(-2, 0, 54, 6, '#cfa464', 2) + R(17, 9, 16, 10, PAPER, 1) + T(25, 17, 8, '#4a3528', '41', { b: 1 }), { id: 'basket', if: '!ch=0 !clue:basket' }),
        V(134, 116, 50, 36, E(25, 35, 28, 3, '#000', op(0.3)) + P('M2 15L-3 -6H47L50 15Z', '#a97c42') + L('M1 8H48M-1 1H47M10 -5L12 14M22 -5L23 14M35 -5L36 14', '#7f5d2b', 0.9) + P('M4 16Q10 6 18 13T34 11T47 16Z', '#e9c9d2') + P('M20 14Q27 7 35 13Z', '#cfe0d2') + P('M0 15H50L47 36H3Z', '#b98d52') + L('M2 20H48M2.6 25H47.4M3 30H47M9 15L10 36M18 15L18.6 36M27 15V36M36 15L35.4 36M44 15L43 36', '#91693a', 0.9) + R(-2, 13, 54, 4, '#cfa464', 2) + R(17, 19, 16, 10, PAPER, 1) + T(25, 27, 8, '#4a3528', '41', { b: 1 }), { id: 'basket', if: '!ch=0 clue:basket' }),
        V(188, 136, 26, 15, E(13, 14, 15, 2, '#000', op(0.26)) + R(0, 5, 26, 9, '#26262c', 1.4) + P('M1 5L4 -3H22L25 5Z', '#34343c') + L('M4 -3H22', '#5a5a66', 0.8) + P('M9 2Q10 -2 14 -1L17 -2.4L16 .4Q15 3.4 11 3Z', '#4fa08a') + L('M12 3l-1 1.4M14 2.6l0 1.4', BRASS, 0.7) + R(11.4, 5, 3.2, 3, BRASS, 0.8), { id: 'workbox', if: 'clue:basket' }),
        // the way onto the stage, with the light leaking round it
        V(304, -4, 120, 146, R(0, 0, 9, 142, '#fff3cf') + R(5, 0, 10, 142, '#ffe2a0', 0, op(0.7)) + at(13, 0, back(106, 142, 'P 1'))),
        V(296, 138, 60, 60, P('M8 0H17L60 62H4Z', '#ffe9b4', op(0.4))),
        // down
        V(20, 164, 66, 34, Scene.PIECES.down(66, 34, { c: '#8a7f6e' }, {}) + L('M2 0V-18M64 0V-18M2 -17H64', '#8a9295', 1.8)),
        V(24, 138, 58, 34, R(0, 6, 34, 28, '#a9803f', 1) + R(2, 8, 30, 4, '#c79a56') + L('M4 16H30M4 22H30M4 28H30', '#7f5d2b', 1) + T(17, 21, 5, '#3a2a1c', 'DOLLIES', { b: 1 }) + R(26, 14, 32, 20, '#8f6a34', 1) + L('M28 20H56M28 26H56', '#6b4d24', 1), { if: '!ch>=2' })
      ],
      ways: { w: [13, 92], u: [58, 72], d: [53, 180], e: [330, 96] }, at: {}, stand: [[246, 190], [118, 192], [292, 190], [170, 194]], who: { harriet: [236, 190] }
    },

    // the scene dock: a street, a palace, two woods and a garden with the moon in the wrong place
    dock: {
      wall: '#cfc9bb', paper: 'brick', floor: 'board', floorc: '#8d745a', y: 142, skirt: '#a9a294', night: 0.26, nightc: '#141826',
      glow: [[196, 48, 90, '#ffe9b4'], [324, 120, 40, '#9db4d6']],
      put: [
        V(0, 44, 24, 98, R(-24, -6, 54, 104, '#4a3a2c', 1) + R(-20, 0, 44, 98, '#2b2228') + P('M-20 98V70L24 82V98Z', '#7a5a40') + R(-20, 0, 44, 98, '#ffe2a0', 0, op(0.16))),
        // the paint frame, with a sky half done on it
        V(210, 14, 72, 124, R(-4, -4, 80, 6, '#8a6846') + R(-4, 0, 5, 112, '#8a6846') + R(71, 0, 5, 112, '#8a6846') + R(1, 4, 70, 92, '#efe6d0') + P('M1 4H71V52Q54 44 38 54T1 48Z', '#86aecb') + P('M10 28Q14 20 23 23Q30 14 38 23Q47 22 46 30Q30 35 10 28Z', '#f6f2e8') + L('M1 66H71M1 80H71M24 4V96M48 4V96', '#c3b79c', 0.7, 'stroke-dasharray="3 3"') + P('M1 96V84Q20 74 40 84T71 80V96Z', '#9fb27c', op(0.7)) + R(-4, 96, 80, 5, '#7a5a3a') + each(4, function (i) { var x = 2 + i * 18, c = ['#f6f3ea', '#e4d9bf', '#fbf9f3', '#d3c19a'][i]; return P('M' + x + ' 108H' + (x + 14) + 'L' + (x + 13) + ' 122H' + (x + 1) + 'Z', '#8a9295') + E(x + 7, 108, 7, 2.2, c) + (i === 1 ? L('M' + (x + 6) + ' 108L' + (x + 1) + ' 90M' + (x + 9) + ' 108L' + (x + 14) + ' 92', '#b08a56', 1.8) : ''); }) + P('M-10 124Q20 118 74 125Q50 129 -10 124Z', '#f6f3ea', op(0.75)), { id: 'paint_frame' }),
        // scenery on its edges, like books
        V(124, 22, 72, 120, R(0, 0, 72, 120, '#a17c4c') + R(3, 3, 66, 117, '#24364f') + C(54, 88, 9, '#f7eec6') + C(51, 86, 8, '#24364f', op(0.001)) + each(9, function (i) { return C(10 + i * 23 % 52, 10 + i * 17 % 44, 0.9, '#f7eec6'); }) + P('M3 120V70Q14 56 24 70Q34 60 42 74Q56 66 69 78V120Z', '#3f6a4c') + each(4, function (i) { return bloom(12 + i * 16, 104 - (i % 2) * 8, 5.4, ['#c65a6c', '#d98292', '#f0b9c0', '#7a2f3a']); })),
        V(112, 10, 60, 132, R(0, 0, 60, 132, '#a17c4c') + R(3, 3, 54, 129, '#c7b98a') + each(3, function (i) { var x = 6 + i * 18; return R(x + 5, 40, 4, 90, '#6b4f38') + E(x + 7, 32, 13, 22, sh('#b07a35', i * 0.12 - 0.12)); })),
        V(100, 16, 66, 126, R(0, 0, 66, 126, '#a17c4c') + R(3, 3, 60, 123, '#8fb0a4') + each(3, function (i) { var x = 6 + i * 20; return R(x + 5, 40, 5, 84, '#5b4632') + E(x + 7.6, 34, 14, 24, sh('#4f7a4e', i * 0.1 - 0.1)) + E(x + 4, 26, 7, 11, sh('#4f7a4e', 0.18)); })),
        V(76, 20, 60, 122, R(0, 0, 60, 122, '#a17c4c') + R(3, 3, 54, 119, '#e7d3a4') + R(3, 86, 54, 36, '#b9a06a') + each(4, function (i) { return R(7 + i * 13, 30, 7, 60, '#f7eed4') + R(5.4 + i * 13, 26, 10, 5, GILT) + R(5.4 + i * 13, 88, 10, 5, GILT); }) + P('M3 26L30 6L57 26Z', GILT) + C(30, 18, 4, '#f7eed4')),
        V(48, 26, 62, 116, R(0, 0, 62, 116, '#a17c4c') + R(3, 3, 56, 113, '#b8c7d2') + R(3, 28, 22, 88, '#9a5a44') + R(25, 16, 20, 100, '#c99a6a') + R(45, 34, 14, 82, '#7f8c98') + each(3, function (j) { return R(8, 36 + j * 22, 5, 9, '#f4e2ae') + R(16, 36 + j * 22, 5, 9, '#3b3330') + R(29, 26 + j * 22, 5, 9, '#3b3330') + R(37, 26 + j * 22, 5, 9, '#f4e2ae') + R(50, 44 + j * 22, 5, 9, '#f4e2ae'); }) + R(30, 94, 9, 22, '#3f5a4a') + P('M3 28L14 18L25 28ZM45 34L52 26L59 34Z', '#6b4636'), { }),
        // C. BELLWEATHER, and the doves he left at home
        V(28, 112, 60, 38, E(30, 37, 34, 3, '#000', op(0.26)) + R(0, 8, 60, 29, '#c2965a', 2) + L('M1 15H59M1 22H59M1 29H59M10 8V37M20 8V37M30 8V37M40 8V37M50 8V37', '#96703c', 0.9) + P('M-1 9L4 -4H56L61 9Z', '#d5aa6a') + L('M2 2H58', '#96703c', 0.9) + R(12, 6, 3.4, 31, '#6d4a2f') + R(45, 6, 3.4, 31, '#6d4a2f') + R(18, 16, 25, 9, BRASS, 1) + T(30.4, 22.2, 4.2, '#3a2a1c', 'BELLWEATHER', { b: 1 }) + each(3, function (i) { return C(24 + i * 6, 31, 1.4, '#4a3420'); }), { id: 'hamper', if: '!clue:dove_case' }),
        V(28, 112, 60, 38, E(30, 37, 34, 3, '#000', op(0.26)) + R(0, 8, 60, 29, '#c2965a', 2) + L('M1 15H59M1 22H59M1 29H59M10 8V37M20 8V37M30 8V37M40 8V37M50 8V37', '#96703c', 0.9) + P('M2 8L-4 -18H54L58 8Z', '#b98d4f') + L('M-1 -5H57M-3 -12H55M10 -17L14 7M24 -17L26 7M38 -17L38 7', '#8a6535', 0.9) + P('M3 8Q14 1 24 6T44 4T57 8V12H3Z', '#efe6d0') + P('M30 5Q36 -3 45 -4Q41 2 34 6Z', '#fdfcf6') + L('M31 5L43 -3', '#c9c2b0', 0.7) + R(12, 6, 3.4, 31, '#6d4a2f') + R(45, 6, 3.4, 31, '#6d4a2f') + R(18, 16, 25, 9, BRASS, 1) + T(30.4, 22.2, 4.2, '#3a2a1c', 'BELLWEATHER', { b: 1 }) + each(3, function (i) { return C(24 + i * 6, 31, 1.4, '#4a3420'); }), { id: 'hamper', if: 'clue:dove_case' }),
        // twelve feet of door with the weather leaning on it
        V(294, 24, 62, 118, R(-6, -8, 74, 126, '#8d867a', 1) + R(0, 0, 62, 118, '#5d4a38') + each(8, function (i) { return R(i * 7.75 + 0.5, 0, 6.8, 118, sh('#6d5642', i % 2 ? -0.06 : 0.05)); }) + R(30, 0, 2.4, 118, '#33271c') + R(-2, 26, 66, 5, '#4a3a2b') + R(-2, 88, 66, 5, '#4a3a2b') + R(-6, 56, 74, 9, '#a98250', 1) + R(4, 53, 5, 15, '#5a6063', 1) + R(53, 53, 5, 15, '#5a6063', 1) + P('M0 118Q20 112 34 117T62 115V120H0Z', '#8fa6bb', op(0.8)) + each(7, function (i) { return L('M' + (4 + i * 8.6) + ' 116l-4 7', '#a9bccf', 0.9, op(0.75)); }), { id: 'dock_doors' }),
        V(272, 60, 16, 22, C(8, 2, 1.2, '#4a4a4a') + R(1, 3, 13, 17, '#eccfd4', 0.6, 'transform="rotate(4 8 3)"') + L('M4 7H12M4 10H12M4 13H10', '#8a6a70', 0.7, 'transform="rotate(4 8 3)"'), { if: '!has:receipt' }),
        V(186, 0, 26, 40, L('M13 -10V8', '#3b3a3c', 1.4) + P('M0 22Q2 8 13 8T26 22Z', '#3f5a4a') + E(13, 22, 13, 2.4, '#fff2c2') + C(13, 23, 3, '#fffdf0', 'class="kps-fire"'))
      ],
      ways: { w: [13, 96] }, at: {}, stand: [[244, 190], [146, 190], [320, 192], [64, 190]]
    },

    // the fly floor: a plank gallery, twenty-two lines, and the thing that ought to wind the iron up
    fly_floor: {
      wall: '#3a3029', paper: 'plank', floor: 'board', floorc: '#7a5b3f', y: 140, skirt: '#241c17', night: 0.28, nightc: '#0e0c18',
      glow: [[64, 60, 84, '#ffd98a'], [290, 176, 86, '#fff1c4']],
      put: [
        V(-200, -10, 760, 34, R(0, 0, 760, 9, '#2a211b') + R(0, 13, 760, 7, '#4a3a2d') + each(20, function (i) { return R(i * 40 + 8, 6, 6, 28, '#4a3a2d'); })),
        // twenty-two lines made off in figure eights
        V(130, -10, 206, 138, each(22, function (i) { var x = 6 + i * 9.2; return L('M' + x + ' 0V112', ['#cdb486', '#bda274', '#d9c398'][i % 3], 1.6) + (i % 5 === 2 ? R(x - 3, 34 + i * 3 % 30, 6, 22, '#4a4f52', 1) : ''); }) + R(-4, 104, 214, 8, '#8a6846', 1.4) + R(-4, 104, 214, 2, '#b08a5e') + each(22, function (i) { var x = 6 + i * 9.2; return R(x - 1.2, 98, 2.4, 20, '#4a4f52', 1) + L('M' + (x - 2.6) + ' 102q5.2 3.4 0 6.6M' + (x + 2.6) + ' 102q-5.2 3.4 0 6.6', '#e4d2aa', 1.3) + E(x, 121 + (i % 3) * 1.6, 3.6, 6, 'none', 'stroke="' + ['#cdb486', '#bda274', '#d9c398'][i % 3] + '" stroke-width="1.5"') + T(x, 97 - (i % 2) * 5, 4, '#9cc4ea', String(i + 1), { b: 1 }); }), { id: 'pin_rail' }),
        // a bag of sand, mended twice
        V(338, 8, 20, 54, L('M10 -20V12', '#cdb486', 1.8) + P('M6 12H14L18 22Q20 44 14 50H6Q0 44 2 22Z', '#b59f74') + L('M4.6 16H15.4', '#7d2733', 1.8) + L('M4 32l12 -3M4.6 38l11 -2.6', '#7a6540', 0.9, 'stroke-dasharray="2 1.4"'), { id: 'sandbag' }),
        // the winch, on its iron bed. The cover is off, and the train under it is not all there
        V(20, 70, 104, 86, E(52, 84, 58, 4, '#000', op(0.32)) + R(0, 72, 104, 10, '#3d4245', 1) + P('M8 72L18 26H30L28 72ZM76 72L74 26H86L96 72Z', '#4f565a') + R(27, 26, 48, 34, '#8a6846', 2) + each(9, function (i) { return L('M' + (30 + i * 5.2) + ' 27v32', i % 2 ? '#7d868a' : '#a8b0b3', 2.6, 'stroke-dasharray="2.6 1.4"'); }) + L('M58 26V-84', '#a8b0b3', 2.2, 'stroke-dasharray="3 1.6"') + C(21, 42, 19, '#5a6266') + C(21, 42, 15.4, '#3d4245') + each(6, function (i) { return L('M21 42L' + r1(21 + 15 * Math.cos(i * 1.047)) + ' ' + r1(42 + 15 * Math.sin(i * 1.047)), '#7d868a', 2.2); }) + C(21, 42, 4, BRASS) + L('M4 26Q-6 34 -4 50', '#a03e3e', 3) + L('M20 42H-6V54', '#8a9295', 3) + R(-10, 53, 9, 5, '#8a6846', 2), { id: 'winch' }),
        V(82, 84, 48, 60, Scene.PIECES.gears(48, 46, { c: '#b98f45' }, {}), { if: 'solved:winch' }),
        V(82, 84, 48, 60, C(14, 20, 13, '#8f7136') + each(10, function (i) { return '<rect x="-1.6" y="-15.4" width="3.2" height="4.6" fill="#8f7136" transform="translate(14 20) rotate(' + i * 36 + ')"/>'; }) + C(14, 20, 8, '#4a3a1f') + C(14, 20, 2.6, '#8f7136') + C(34, 32, 2.8, '#8a9295') + C(34, 32, 1.2, '#3d4245') + '<g transform="rotate(14 30 54)">' + R(12, 44, 34, 14, '#3f6a50', 2) + C(16, 48, 1.4, BRASS) + C(42, 54, 1.4, '#1b2320') + C(42, 48, 1.4, '#1b2320') + '</g>', { if: '!solved:winch' }),
        // no railing worth the name, and the stage a long way down
        V(200, 146, 220, 70, P('M8 0H220V70H-22Z', '#120e10') + P('M22 8H190V60H2Z', '#b98c5c') + P('M70 14H122L144 50H48Z', '#fff1c4', op(0.4)) + each(8, function (i) { return L('M' + (20 - i * 2.4) + ' ' + (12 + i * 6.4) + 'H190', '#9b7350', 0.8); }) + R(88, 17, 13, 15, '#17151a', 1) + L('M94.5 18V31', GILT, 0.8) + P('M101 32L124 42H104L88 32Z', '#4f3724', op(0.5)) + L('M8 0H220', '#c9a47c', 2.4) + L('M8 -20H220M20 -20V0M90 -20V0M160 -20V0', '#8a6846', 2.4)),
        V(60, 8, 22, 40, L('M11 -20V8', '#3b3a3c', 1.4) + R(3, 8, 16, 22, '#3b3a3c', 2) + R(5.4, 11, 11.2, 15, '#ffe9ae', 1) + E(11, 19, 2.4, 4.6, '#fffdf0', 'class="kps-fire"') + P('M3 8Q11 0 19 8Z', '#4f565a')),
        V(150, 132, 26, 70, L('M3 70V2M23 70V2', '#8a9295', 2.8) + each(7, function (i) { return L('M3 ' + (12 + i * 9) + 'H23', '#a8b0b3', 2); }))
      ],
      ways: { d: [163, 172] }, at: {}, stand: [[110, 190], [200, 192], [60, 192], [244, 194]], who: { ignatius: [142, 186, 0] }
    },

    // No 1: a star, four bulbs short
    dressing_room: {
      wall: '#c79a8c', paper: 'stripe', dado: '#7a5148', dadoh: 34, floor: 'carpet', floorc: '#6d4a4a', y: 138, night: 0.18, nightc: '#1c1430',
      glow: [[166, 60, 100, '#fff0bd'], [308, 52, 40, '#9db4d6']],
      put: [
        // up the stone stairs, and down them again
        V(4, 50, 34, 88, R(-4, -4, 42, 94, '#5a3b34', 1) + R(0, 0, 34, 88, '#241a18') + P('M0 88V60H12V68H22V76H34V88Z', '#8f8576') + L('M6 40L34 60', '#8a9295', 2) + P('M34 0L26 3V85L34 88Z', '#7a5a44')),
        // capes on a rail
        V(48, 44, 56, 88, L('M4 0V88M52 0V88M0 86H8M48 86H56', '#8a9295', 2) + R(0, 0, 56, 2.8, '#8a9295', 1) + ['#1b181d', '#7d2733', '#2f3c4c', '#1b181d'].map(function (c, i) { var x = 7 + i * 11.6; return L('M' + (x + 4) + ' 1.6v4', '#c9c2b0', 1) + P('M' + (x + 1) + ' 7Q' + (x + 4) + ' 4 ' + (x + 8) + ' 7L' + (x + 12) + ' ' + (62 + i % 2 * 9) + 'Q' + (x + 4) + ' ' + (68 + i % 2 * 9) + ' ' + (x - 3) + ' ' + (62 + i % 2 * 9) + 'Z', c) + P('M' + (x + 3) + ' 8L' + (x + 4.4) + ' ' + (60 + i % 2 * 9) + 'L' + (x + 7) + ' 8Z', i % 3 ? sh(c, 0.12) : '#a02f3a'); }).join('')),
        // the mirror, ringed with bulbs, four of them dead
        V(120, 16, 92, 70, R(-6, -6, 104, 82, '#5e3d33', 4) + R(-3, -3, 98, 76, '#d9b98f', 3) + R(6, 6, 80, 58, '#a9c4c8', 2) + P('M16 46L46 6H60L20 60Z', '#fff', op(0.28)) + P('M60 60L82 26V40L70 60Z', '#fff', op(0.2)) + each(9, function (i) { return bulb(6 + i * 10, 1.4, i === 2 || i === 7); }) + each(6, function (i) { return bulb(1.4, 13 + i * 10.6, i === 3) + bulb(90.6, 13 + i * 10.6, i === 1); }) + R(12, 40, 11, 15, PAPER, 0.6, 'transform="rotate(-5 17 47)"') + L('M14 44h7M14 47h6M14 50h7', '#8a7a60', 0.7, 'transform="rotate(-5 17 47)"')),
        V(110, 98, 150, 42, E(75, 41, 80, 3, '#000', op(0.22)) + R(-4, 0, 158, 5, '#a8765a', 1.4) + R(0, 5, 150, 12, '#7f5542') + R(4, 17, 6, 25, '#64412f') + R(140, 17, 6, 25, '#64412f') + R(52, 7, 46, 8, '#6b4636', 1) + C(75, 11, 1.4, BRASS)),
        V(202, 80, 20, 18, R(1, 15, 18, 3, '#3b3a3c', 1) + P('M3 15Q1 5 10 4.4T17 15Z', '#a8b0b3') + L('M16.4 9L20.4 5', '#a8b0b3', 2) + L('M5 5.4Q10 -3 15 5.4', '#3b3a3c', 1.3) + C(10, 3.6, 1.3, '#3b3a3c') + P('M5 14Q4 8 8 6.4', 'none', 'stroke="#fff" stroke-width="1" opacity=".5"')),
        // sticks worn to the shapes of hands
        V(120, 84, 78, 15, R(0, 10, 78, 4.6, '#efe0cf', 1) + each(9, function (i) { var c = ['#e9b98f', '#d99a6c', '#c97a55', '#f0d3b4', '#a8543a', '#e4bd98', '#c0453f', '#6b4a3a', '#d8b08a'][i], h = [9, 7, 8, 4, 9, 6, 8, 7, 3][i]; return R(4 + i * 7, 10 - h, 4.6, h, '#f4ecd8', 0.6) + R(4 + i * 7, 10 - h - 2.6, 4.6, 3.2, c, 1.2); }) + R(68, 1, 9, 9, '#8a9295', 1) + E(72.4, 1, 4.6, 1.5, '#f0b9c0'), { id: 'greasepaint' }),
        // his hat, brushed with the nap, on its block
        V(226, 58, 34, 42, E(16, 39.6, 12, 2.6, '#6b4a36') + R(13, 26, 6, 13, '#8a6846') + E(16, 25, 8, 6, '#b08a5e') + '<g>' + P('M6.4 20L5 -2H27L25.6 20Z', '#1b181d') + E(16, -2, 11, 2.4, '#35313b') + R(5.8, 14, 20.4, 4.4, '#3a3540') + P('M-1 21Q16 28.6 33 21Q16 16 -1 21Z', '#232026') + P('M9 1L10.4 13', 'none', 'stroke="#fff" stroke-width="1.6" opacity=".34" stroke-linecap="round"') + '</g>', { id: 'wig_block', if: '!has:own_hat' }),
        V(226, 58, 34, 42, E(16, 39.6, 12, 2.6, '#6b4a36') + R(13, 26, 6, 13, '#8a6846') + P('M7 26Q6 8 16 8T25 26Q16 31 7 26Z', '#b08a5e') + L('M11 14Q13 11 17 11', '#d9bb8e', 1.4), { id: 'wig_block', if: 'has:own_hat' }),
        // the window, and under it the trunk
        ['window', 284, 22, 46, 58, { sky: 'rain', seed: 9, c: '#e2d3c4', view: P('M0 40H10V28H22V42H32V22H46V58H0Z', '#141c2a') + R(13, 32, 3, 4, '#ffdf8c') + R(37, 28, 3, 4, '#ffdf8c') + each(12, function (i) { return L('M' + (4 + i * 3.7) + ' ' + (6 + i * 13 % 44) + 'l-2 7', '#a9bccf', 0.6, op(0.5)); }) }],
        V(266, 100, 84, 46, E(42, 45, 46, 3, '#000', op(0.28)) + R(0, 0, 84, 17, '#8a5a36', 3) + R(0, 15, 84, 30, '#74492d', 1.4) + each(4, function (i) { return R([-1, 77, -1, 77][i], [-1, -1, 37, 37][i], 8, 9, BRASS, 1); }) + R(16, 0, 5, 45, '#4f3020') + R(63, 0, 5, 45, '#4f3020') + T(42, 11, 8, '#efd9a0', 'ZEPHYRIN', { b: 1, ls: 0.6 }) + R(38, 13, 8, 6, BRASS, 1) + P('M39 20V18Q42 14 45 18V20', 'none', 'stroke="#8a9295" stroke-width="1.6"') + R(37.6, 19.6, 8.8, 7.6, BRASS, 1.4) + C(42, 23, 1.2, '#3a2a14'), { id: 'trunk', if: '!solved:trunk' }),
        V(266, 74, 84, 72, E(42, 71, 46, 3, '#000', op(0.28)) + P('M4 40L8 0H76L80 40Z', '#5e3a24') + P('M9 36L12.4 4H71.6L75 36Z', '#8d2f3a') + T(42, 23, 8, '#efd9a0', 'ZEPHYRIN', { b: 1, ls: 0.6 }) + R(0, 39, 84, 32, '#74492d', 1.4) + P('M4 40Q12 28 22 36T44 33T64 37T80 40Z', '#1b181d') + P('M26 36Q34 26 44 35Z', '#a02f3a') + P('M54 37Q60 28 68 36Z', '#f4ecd8') + R(16, 40, 5, 31, '#4f3020') + R(63, 40, 5, 31, '#4f3020') + R(-1, 63, 8, 9, BRASS, 1) + R(77, 63, 8, 9, BRASS, 1), { id: 'trunk', if: 'solved:trunk' }),
        ['stool', 154, 122, 26, 30, { c2: '#7d2733' }],
        V(226, 128, 24, 20, E(12, 19, 14, 2, '#000', op(0.2)) + R(2, 4, 20, 15, '#c9c2b0', 1.4) + P('M2 6Q0 -2 6 -3Q10 -6 13 -2Q20 -4 22 6Z', '#f7efe2') + L('M6 -1q2 3 5 1M14 0q3 2 5 0', '#c9bda6', 0.8))
      ],
      ways: { d: [20, 102] }, at: {}, stand: [[222, 190], [88, 190], [180, 194], [130, 192]], who: { marguerite: [212, 188] }
    },

    // the stage door: a brick passage, a sentry box with an armchair in it, and a cat who hired the man
    stage_door: {
      wall: '#8a5a45', paper: 'brick', dado: '#4c5b4a', dadoh: 40, floor: 'stone', floorc: '#8f887c', y: 140, night: 0.24, nightc: '#101427',
      glow: [[74, 82, 80, '#ffd98a'], [232, 60, 50, '#ffdf8c'], [272, 70, 34, '#9db4d6']],
      put: [
        // the cubbyhole
        V(8, 26, 138, 116, R(-6, -8, 150, 126, '#3a2a20', 1.4) + R(0, 0, 138, 76, '#b98f5c') + each(9, function (i) { return L('M' + (i * 16 + 6) + ' 0V76', '#a37a4a', 0.8); }) + R(0, 76, 138, 40, '#5e4430') + each(5, function (i) { return R(4 + i * 27, 86, 23, 26, '#4f3826', 1); }) + R(-9, 73, 156, 6, '#c59a5f', 1.4)),
        V(8, 14, 138, 11, R(-6, 0, 150, 11, '#25201c', 1) + T(69, 8.4, 7, '#efd9a0', 'STAGE DOOR', { b: 1, ls: 2 })),
        // twenty-six nails
        V(16, 32, 54, 38, R(-2, -2, 58, 42, '#3a2a20', 1) + R(0, 0, 54, 38, '#6d4f36') + each(26, function (i) { var r = i < 14 ? Math.floor(i / 7) : 2 + Math.floor((i - 14) / 6), c = i < 14 ? i % 7 : (i - 14) % 6 + 0.5, x = 4.8 + c * 7.4, y = 2.6 + r * 9.2, k = i % 4 ? BRASS : '#8a9295'; return C(x, y, 0.9, '#c9c2b0') + (i === 0 || i === 8 || i === 23 ? '' : L('M' + x + ' ' + y + 'v2.2', '#8a9295', 0.7) + C(x, y + 3, 1.4, k) + R(x - 0.5, y + 3.8, 1, 3, k)) + R(x - 2.7, y + 6.9, 5.4, 1.5, '#efe0bd'); }), { id: 'key_board' }),
        // his chair, his stove, his kettle
        V(78, 46, 32, 30, R(4, 0, 24, 24, '#6b7a5c', 5) + R(8, 5, 16, 15, sh('#6b7a5c', 0.14), 3) + R(0, 14, 7, 16, sh('#6b7a5c', -0.14), 3) + R(25, 14, 7, 16, sh('#6b7a5c', -0.14), 3)),
        V(114, 40, 26, 36, R(3, 18, 20, 18, '#3d4244', 2) + R(6, 24, 14, 7, '#e58a36', 1) + R(6, 24, 14, 7, '#ffcf6b', 1, 'class="kps-fire" opacity=".55"') + R(1, 16, 24, 3, '#565d60', 1) + P('M5 16Q3 5 13 5T21 16Z', '#8a9295') + L('M21 11L26 7', '#8a9295', 2.2) + L('M8 6Q13 -3 18 6', '#3b3a3c', 1.4) + C(13, 4, 1.5, '#3b3a3c') + L('M27 4q3 -4 0 -7', '#f4efe6', 1, op(0.6)), { id: 'stove' }),
        // the only true history of a theater, on a chain
        V(26, 76, 46, 24, P('M0 10L5 0H42L47 10Z', '#efe6d0') + L('M23.4 0V10', '#a08d6c', 0.9) + L('M7 3H21M6 5.4H21M5 7.8H21M26 3H40M26 5.4H41M26 7.8H42', '#8a7a60', 0.7) + L('M14 0.6L12 10M34 0.6L36 10', '#b0485e', 0.6) + P('M0 10H47V13H0Z', '#5d3a28') + L('M4 12Q-2 20 6 24', '#c9c2b0', 1.2, 'stroke-dasharray="1.8 1.2"') + L('M36 -2L44 6', '#2b2320', 1.2), { id: 'door_book' }),
        // the far end of the cash railway, and the cat who has the use of the shelf
        V(178, 72, 84, 34, R(0, 26, 84, 5, '#a37a4a', 1) + P('M8 31V39L15 31ZM76 31V39L69 31Z', '#7d5a34') + '<g transform="translate(66 -4) scale(.92)">' + railway({ gone: true }) + '</g>' +
          P('M8 26Q6 14 20 12Q34 9 42 18Q46 22 44 26Z', '#b58a55') + P('M10 21Q3 14 9 9L10 13L15 12L18 8.4Q23 14 19 21Q14 24 10 21Z', '#b58a55') + L('M22 12.6l2 4M27 11.6l1.4 4.4M32 12.2l.6 4.4M37 14.6l-.4 4', '#7d5a30', 1.6) + L('M10.4 17q1.2 1 2.4 0M15 17q1.2 1 2.4 0', '#3a2a1c', 0.9) + C(13.8, 18.8, 0.7, '#8d4a44') + L('M43 24Q52 26 48 17', '#b58a55', 3.4) + R(47, 16, 14, 10, '#c9a878', 0.8) + L('M54 16V26M47 21H61', '#8a6846', 0.9), { id: 'parcel_shelf' }),
        // Pump Court, going sideways
        V(258, 44, 42, 96, R(-5, -5, 52, 102, '#3f4d3e', 1) + R(0, 0, 42, 96, '#4c5b4a') + R(5, 6, 32, 50, '#141d2c') + C(27, 20, 9, '#ffdf8c', op(0.34)) + R(25.4, 16, 3, 6, '#ffe9ae') + L('M27 22V56', '#0c1320', 1.4) + P('M5 44H14V34H20V56H5Z', '#0f1622') + each(14, function (i) { return L('M' + (8 + i * 11 % 28) + ' ' + (9 + i * 7 % 40) + 'l-4 6', '#a9bccf', 0.8, op(0.6)); }) + R(20, 6, 2, 50, '#4c5b4a') + R(5, 30, 32, 2, '#4c5b4a') + R(6, 62, 30, 28, '#3f4d3e', 1) + C(37, 60, 2.2, BRASS) + L('M4 72H38', '#a98250', 0), { if: '!ch>=4' }),
        V(258, 44, 42, 96, R(-5, -5, 52, 102, '#3f4d3e', 1) + R(0, 0, 42, 96, '#141d2c') + C(12, 22, 10, '#ffdf8c', op(0.34)) + R(10.4, 18, 3, 6, '#ffe9ae') + L('M12 24V84', '#0c1320', 1.4) + P('M24 60V34H42V96H24Z', '#0f1622') + P('M0 84H42V96H0Z', '#22303f') + each(18, function (i) { return L('M' + (4 + i * 11 % 38) + ' ' + (6 + i * 13 % 74) + 'l-4 7', '#a9bccf', 0.8, op(0.6)); }) + '<g transform="translate(4 15) scale(.96)">' + Scene.figure({ c: '#2c3547', legs: '#262d3c', buttons: 1, belt: true, coat: true, hair: '#5a4634', stern: true, pose: 'behind' }) + P('M13 9Q12.6 -3 20 -4T27 9Z', '#232b3a') + R(11.6, 7.6, 16.8, 2.2, '#1b2130', 1) + C(20, 3, 1.6, '#c9c2b0') + '</g>' + P('M42 0L54 5V101L42 96Z', '#4c5b4a') + P('M45 8L51 10.6V58L45 56Z', '#8fa6bb', op(0.7)), { if: 'ch>=4' }),
        // to the prompt corner
        V(316, 46, 40, 94, P('M-5 96V20Q-5 -5 20 -5T45 20V96Z', '#6b4636') + P('M0 96V20Q0 0 20 0T40 20V96Z', '#2a1f1b') + P('M0 96V70L40 84V96Z', '#6d655a') + E(22, 52, 14, 30, '#ffdf8c', op(0.18)) + L('M8 30H34', '#4f3a2e', 1.4)),
        V(216, 20, 34, 24, L('M17 -30V6', '#3b3a3c', 1.4) + P('M2 16Q4 5 17 5T32 16Z', '#3f5a4a') + E(17, 16, 15, 2.6, '#fff2c2') + C(17, 17, 3.2, '#fffdf0', 'class="kps-fire"')),
        V(150, 118, 22, 28, E(11, 27, 13, 2, '#000', op(0.22)) + R(2, 8, 18, 19, '#6d7477', 1.4) + L('M7 8Q5 -6 8 -7M12 8L15 -9M16 8V-4', '#2f3548', 2) + L('M15 -9q3 -2 3 1', '#8a6846', 1.4)),
        V(190, 150, 60, 10, E(30, 5, 28, 4, '#5f6f78', op(0.4)) + E(24, 4.4, 10, 1.4, '#cfe0e8', op(0.5)))
      ],
      ways: { e: [336, 98], out: [279, 92] }, at: { white_glove: [170, 178], lily_page: [60, 66] }, stand: [[204, 190], [60, 192], [296, 190], [120, 194]], who: { plum: [92, 118, 98] }
    },

    // under the stage: stone, four oak posts, and the machine a man rides down on his own weight
    trap_room: {
      wall: '#77706a', paper: 'rough', floor: 'stone', floorc: '#6a635b', y: 134, skirt: '#4d4741', night: 0.3, nightc: '#0d0f1c',
      dim: [['iron_up', 0.2], ['ch>=5', 0.1]], glow: [[136, 62, 96, '#ffd98a'], [20, 96, 36, '#ffe2a0'], [180, 20, 40, '#fff1c4']],
      put: [
        // the boards of the stage, a hand's breadth over your head
        V(-200, -8, 760, 34, R(0, 0, 760, 12, '#7d5f42') + each(24, function (i) { return L('M' + i * 32 + ' 0V12', '#5c4530', 1); }) + R(0, 12, 760, 3, '#3a2a1e') + each(19, function (i) { return R(i * 40 + 6, 14, 12, 12, '#5f4732') + R(i * 40 + 6, 14, 12, 2, '#7d5f42'); }) + R(0, 26, 760, 5, '#4a3626')),
        V(158, 4, 46, 15, R(0, 0, 46, 11, '#17110d') + P('M0 0H22L16 11H0Z', '#7d5f42') + P('M46 0H24L30 11H46Z', '#7d5f42') + P('M16 11L22 0H24L30 11Z', '#fff1c4', op(0.75))),
        // light from the workshop
        V(4, 48, 32, 86, R(-5, -5, 42, 92, '#4d4741', 1) + R(0, 0, 32, 86, '#ffe2a0') + R(0, 0, 32, 86, '#c98a3c', 0, op(0.35)) + P('M0 0L10 3V83L0 86Z', '#5e4229') + R(16, 50, 14, 4, '#7a5636') + R(18, 54, 2, 26, '#5e4229') + R(26, 54, 2, 26, '#5e4229')),
        // the posts
        V(72, 22, 14, 114, R(0, 0, 14, 114, '#6d5238', 1) + R(2, 0, 3, 114, '#836546') + P('M-10 0H24L14 16H0Z', '#6d5238')), V(276, 22, 14, 114, R(0, 0, 14, 114, '#6d5238', 1) + R(2, 0, 3, 114, '#836546') + P('M-10 0H24L14 16H0Z', '#6d5238')),
        V(112, 26, 10, 100, R(0, 0, 10, 100, '#574130', 1)), V(240, 26, 10, 100, R(0, 0, 10, 100, '#574130', 1)),
        // the passage: a shutter, and then a long low nothing with a screw in its roof
        V(302, 72, 48, 62, P('M-6 62V26Q-6 -6 24 -6T54 26V62Z', '#5a534c') + each(7, function (i) { var a = Math.PI * (1 - (i + 0.5) / 7); return L('M' + r1(24 + Math.cos(a) * 24) + ' ' + r1(26 - Math.sin(a) * 26) + 'L' + r1(24 + Math.cos(a) * 30) + ' ' + r1(26 - Math.sin(a) * 32), '#3d3833', 1); }) + P('M0 62V26Q0 0 24 0T48 26V62Z', '#241e1a') + P('M0 62L12 47H36L48 62Z', '#6a6158') + P('M12 47V27Q12 13 24 13T36 27V47Z', '#5f676b') + each(6, function (i) { return L('M13 ' + (20 + i * 4.6) + 'H35', '#464d51', 1.1); }) + R(12, 45.2, 24, 1.8, '#0d0b0a') + P('M12 47H36L37 48.6H11Z', '#cfc6a8', op(0.6)) + L('M18 60L20.6 48M30 60L27.6 48', '#4a433c', 1.2), { id: 'passage', if: '!ch=0 !iron_up' }),
        V(302, 72, 48, 62, P('M-6 62V26Q-6 -6 24 -6T54 26V62Z', '#5a534c') + each(7, function (i) { var a = Math.PI * (1 - (i + 0.5) / 7); return L('M' + r1(24 + Math.cos(a) * 24) + ' ' + r1(26 - Math.sin(a) * 26) + 'L' + r1(24 + Math.cos(a) * 30) + ' ' + r1(26 - Math.sin(a) * 32), '#3d3833', 1); }) + P('M0 62V26Q0 0 24 0T48 26V62Z', '#241e1a') + P('M0 62L16 40H32L48 62Z', '#6a6158') + P('M16 40V28Q16 19 24 19T32 28V40Z', '#0f0c0b') + C(24, 31, 4.6, '#ffdf8c', op(0.34)) + C(24, 31, 1.5, '#fff3c8') + L('M18 60L22 41M30 60L26 41', '#4a433c', 1.2), { id: 'passage', if: 'ch=0|iron_up' }),
        V(314, 73, 26, 58, R(4, 0, 18, 4, '#0d0b0a') + R(9.6, 2, 7, 50, '#8a9295') + R(9.6, 2, 2, 50, '#c3cbce') + each(12, function (i) { return L('M8.6 ' + (5 + i * 4) + 'l9 2.8', '#565d60', 1.4); }) + R(6, 50, 14, 6, '#4a5054', 1) + L('M16 40H27V48', '#5f676b', 3) + R(24, 47, 6, 9, '#8a6846', 2), { id: 'seat_lift', if: 'iron_up' }),
        // the lift in its frame
        V(144, 18, 74, 122, E(37, 119, 40, 4, '#000', op(0.34)) + R(0, 0, 7, 118, '#7a5a3c') + R(67, 0, 7, 118, '#7a5a3c') + R(1.6, 0, 1.6, 118, '#9a7650') + R(68.6, 0, 1.6, 118, '#9a7650') + L('M7 8L67 34M67 8L7 34', '#6a4d33', 2) + R(-4, 112, 82, 7, '#5f4732', 1) + C(62, 6, 7, '#5f676b') + C(62, 6, 4.4, '#8a9295') + C(62, 6, 1.4, '#3d4245') + L('M56 6V84', '#d9c398', 2) + R(7, 84, 60, 7, '#c79a66', 1) + R(7, 84, 60, 2, '#e4bd88') + each(4, function (i) { return L('M' + (19 + i * 12) + ' 84v7', '#94703f', 0.8); }) + R(5, 82, 4, 12, '#5f676b', 1) + R(65, 82, 4, 12, '#5f676b', 1) + L('M10 91L30 112M64 91L44 112', '#5f4732', 2), { id: 'lift' }),
        // the cage on the other end of the line
        V(216, 22, 26, 98, L('M-2 2Q8 -2 13 8V34', '#d9c398', 2) + P('M13 34q-4 2 -4 5t4 4t4 -4', 'none', 'stroke="#8a9295" stroke-width="2"') + R(11.8, 44, 2.4, 46, '#8a9295') + each(5, function (i) { return R(4.4, 81 - i * 7.4, 17.2, 6.4, i % 2 ? '#b98f3c' : BRASS, 1) + R(4.4, 81 - i * 7.4, 17.2, 1.4, '#e8cd86', 0.6); }) + R(1, 44, 24, 3.4, '#5f676b', 1) + R(1, 88, 24, 4, '#5f676b', 1) + R(1, 44, 2.6, 46, '#5f676b') + R(22.4, 44, 2.6, 46, '#5f676b') + R(1, 63, 24, 11, '#4a5256', 0.8) + T(13, 71.6, 8.4, '#f4f0e6', '182', { b: 1, f: 'Arial,sans-serif' }), { id: 'weight_bar', if: '!bar_set' }),
        V(216, 22, 26, 98, L('M-2 2Q8 -2 13 8V34', '#d9c398', 2) + P('M13 34q-4 2 -4 5t4 4t4 -4', 'none', 'stroke="#8a9295" stroke-width="2"') + R(11.8, 44, 2.4, 46, '#8a9295') + each(3, function (i) { return R(4.4, 81 - i * 7.4, 17.2, 6.4, i % 2 ? '#b98f3c' : BRASS, 1) + R(4.4, 81 - i * 7.4, 17.2, 1.4, '#e8cd86', 0.6); }) + R(1, 44, 24, 3.4, '#5f676b', 1) + R(1, 88, 24, 4, '#5f676b', 1) + R(1, 44, 2.6, 46, '#5f676b') + R(22.4, 44, 2.6, 46, '#5f676b') + R(1, 63, 24, 11, '#4a5256', 0.8) + T(13, 71.6, 8.4, '#7fb2e0', '140', { b: 1, f: 'Arial,sans-serif' }), { id: 'weight_bar', if: 'bar_set' }),
        // the lever, polished where a hand takes it
        V(252, 84, 22, 60, E(11, 58, 14, 2.6, '#000', op(0.3)) + R(2, 50, 20, 8, '#4a5054', 1) + P('M4 50A9 9 0 0 1 20 50Z', '#5f676b') + '<g transform="rotate(-16 12 50)">' + R(10, 10, 4, 40, '#8a9295', 1) + R(9, -2, 6, 15, '#b98d5b', 3) + R(10.4, 0, 1.6, 11, '#e0b880', 1) + '</g>', { id: 'brake' }),
        // Cole's box, a slot for every weight, lined in green
        V(258, 146, 54, 26, E(27, 25, 32, 3, '#000', op(0.32)) + P('M0 8L6 -10H48L54 8Z', '#6d4a2c') + P('M5 6L9.4 -7H44.6L49 6Z', '#3f6a50') + R(0, 8, 54, 17, '#8a5f38', 1) + R(3, 10, 48, 6, '#2f5240') + [[4.4, 7.6, 9], [12.6, 7.6, 9], [20.8, 6.4, 8], [27.8, 5.6, 7], [34, 0, 0], [39.2, 4, 5], [43.8, 3.4, 4.2], [47.6, 2.8, 3.4]].map(function (q) { return q[1] ? R(q[0], 15.4 - q[2], q[1], q[2], BRASS, 1) + R(q[0], 15.4 - q[2], q[1], 1.4, '#e8cd86', 0.6) + C(q[0] + q[1] / 2, 14.4 - q[2], q[1] * 0.22, 'none', 'stroke="' + BRASS + '" stroke-width="1"') : R(33.8, 10.6, 4.6, 5, '#1a2f24', 0.6); }).join('') + R(24, 17, 6, 4, BRASS, 1), { id: 'weight_box' }),
        // the trolley, a foot off the ground
        V(82, 142, 62, 20, E(31, 18, 34, 3, '#000', op(0.32)) + R(0, 4, 62, 6, '#9a7650', 1.4) + R(0, 4, 62, 1.8, '#c09a6c') + each(5, function (i) { return L('M' + (12 + i * 10) + ' 4v6', '#7a5a3c', 0.8); }) + C(9, 14, 4, '#3d4245') + C(9, 14, 1.4, '#8a9295') + C(53, 14, 4, '#3d4245') + C(53, 14, 1.4, '#8a9295') + L('M62 6L72 -14M66 -15H78', '#8a9295', 2.4), { id: 'trolley' }),
        V(126, 24, 22, 38, L('M11 -4V6', '#3b3a3c', 1.4) + R(3, 6, 16, 22, '#3b3a3c', 2) + R(5.4, 9, 11.2, 15, '#ffe9ae', 1) + E(11, 17, 2.4, 4.6, '#fffdf0', 'class="kps-fire"')),
        // the steps up
        V(40, 60, 30, 76, L('M4 76L22 -40M14 76L32 -40', '#8a6846', 2.6) + each(9, function (i) { return L('M' + r1(5.6 + i * 1.7) + ' ' + (68 - i * 11) + 'h9.6', '#a98250', 2.6); }))
      ],
      ways: { u: [58, 62], w: [19, 96], s: [326, 110] }, at: { chalk_stick: [156, 172] }, stand: [[196, 190], [60, 188], [330, 190], [150, 196]], who: { ignatius: [118, 194] }
    },

    // the workshop: every tool with its own shadow painted behind it, and a crate that should have gone for scrap
    workshop: {
      wall: '#b28d5c', paper: 'plank', dado: '#6d5136', dadoh: 32, floor: 'board', floorc: '#8a6a4a', y: 138, night: 0.2, nightc: '#1a1322',
      glow: [[128, 70, 110, '#ffe2a0'], [342, 100, 40, '#ffd98a']],
      put: [
        // the tool wall, with one hole in it
        V(10, 16, 96, 70, R(-3, -3, 102, 76, '#5a4129', 1.4) + R(0, 0, 96, 70, '#d9bd8c') +
          at(8, 6, P('M0 0H20V6H12V26H8V6H0Z', '#2b2320') + P('M1 1H19V5H11.4V25H8.6V5H1Z', '#8a9295') + R(8.2, 9, 3.6, 17, '#8a5a34', 1)) +
          at(36, 6, L('M0 24L16 2M16 24L0 2', '#2b2320', 4.4) + L('M0 24L16 2M16 24L0 2', '#8a9295', 2.6) + C(8, 13, 2, '#5f676b')) +
          at(62, 6, P('M0 4H26L22 12H4Z', '#2b2320') + P('M1 5H25L21.4 11H4.6Z', '#c2ccd0') + R(-1, 2, 7, 11, '#8a5a34', 2)) +
          at(6, 40, L('M2 22V5Q2 0 6.4 0T10 4', '#2b2320', 3.4)) + T(12, 68.4, 3.4, '#3f6fb5', 'JEMMY', { b: 1 }) +
          at(26, 40, R(0, 0, 4, 25, '#2b2320', 1) + R(0.8, 0.6, 2.4, 12, '#c2ccd0') + R(0, 12, 4, 13, '#a03e3e', 1.4)) +
          at(38, 40, R(0, 0, 5, 25, '#2b2320', 1) + R(1, 0.6, 3, 11, '#8a9295') + R(0.4, 11, 4.2, 14, '#8a5a34', 1.4)) +
          at(52, 38, C(9, 9, 9.4, '#2b2320') + C(9, 9, 8, '#8a9295') + C(9, 9, 5.4, '#d9bd8c') + R(7, 16, 4, 11, '#8a9295')) +
          at(74, 40, L('M2 3H10V18H18V25', '#2b2320', 3.6) + R(-1, 0, 6, 6, '#2b2320', 0.6)) + T(84, 68.4, 4, '#3f6fb5', 'A13', { b: 1 }) + each(4, function (i) { return L('M' + [12, 38, 66, 54][i] + ' ' + [34.6, 34.6, 22, 66.6][i] + 'h12', '#3f6fb5', 0.9, op(0.7)); }), { id: 'tool_wall' }),
        // four deep, the oldest the color of weak tea
        V(118, 12, 90, 66, '<g transform="rotate(-3 20 20)">' + R(0, 4, 44, 32, '#d9bf8d', 0.6) + '</g>' + '<g transform="rotate(4 60 20)">' + R(44, 2, 42, 30, '#e2cd9f', 0.6) + '</g>' + R(6, 30, 40, 32, '#e9dab4', 0.6) + '<g transform="rotate(-2 66 48)">' + R(48, 28, 38, 36, '#f4ecd8', 0.6) + L('M54 58V36H74V58ZM54 36L60 32H80L74 36M80 32V54L74 58M58 40V54M64 40V54M70 40V54', '#5a6a7a', 0.9) + '</g>' + L('M12 56V40H26V56ZM30 42H42M30 46H42M30 50H38M12 36H40', '#7a6a50', 0.9) + '<g transform="rotate(-3 20 20)">' + L('M6 28V12H18V28M22 14H38M22 18H36M22 22H38', '#8a6f45', 0.9) + '</g>' + '<g transform="rotate(4 60 20)">' + C(60, 16, 8, 'none', 'stroke="#8a6f45" stroke-width=".9"') + L('M60 8V24M52 16H68M72 10H82M72 14H80', '#8a6f45', 0.9) + '</g>' + [[2, 6], [84, 6], [26, 32], [67, 30]].map(function (q) { return C(q[0], q[1], 1.3, '#a03e3e'); }).join(''), { id: 'drawings' }),
        // the bench and its lamp
        V(8, 100, 200, 46, E(100, 45, 104, 4, '#000', op(0.26)) + R(-4, 0, 208, 7, '#c59a63', 1.4) + R(-4, 0, 208, 2, '#e0ba86') + R(4, 7, 9, 38, '#7a5636') + R(187, 7, 9, 38, '#7a5636') + R(4, 31, 192, 4, '#6b4a2f') + R(26, -6, 15, 7, '#5f676b', 1) + L('M22 -3H46', '#8a9295', 2) + L('M64 -1.4H92Q97 -1.4 96 -5', '#5f676b', 2.8) + P('M150 0L152 -9H164L166 0Z', '#4a4f55') + E(158, -9, 6, 1.6, '#b9843f') + L('M160 -9L165 -17', '#8a6846', 1.8) + each(7, function (i) { return P('M' + (112 + i * 7) + ' 0q2 -5 5 -1', 'none', 'stroke="#efdcb4" stroke-width="1.3"'); }) + R(20, 20, 34, 11, '#8a6846', 1) + R(60, 23, 26, 8, '#5f676b', 1)),
        V(96, -4, 40, 36, L('M20 -20V12', '#3b3a3c', 1.4) + P('M2 26Q4 11 20 11T38 26Z', '#4f8a5e') + E(20, 26, 18, 3, '#fff2c2') + C(20, 27, 3.4, '#fffdf0', 'class="kps-fire"')),
        // half a mirror and half a window, in a rack padded with blanket
        V(222, 28, 46, 116, E(23, 115, 28, 3, '#000', op(0.26)) + R(0, 0, 46, 108, '#5a4129', 1) + R(4, 4, 38, 100, '#a9c4c8') + P('M4 70L32 4H42V20L10 104H4Z', '#e4f0f2', op(0.55)) + P('M4 104V92Q18 78 26 92T42 88V104Z', '#b28d5c', op(0.5)) + R(-5, 104, 56, 10, '#8a6846', 1) + R(-3, 98, 8, 10, '#7d8f9c', 2) + R(41, 98, 8, 10, '#7d8f9c', 2), { id: 'mirror_panel' }),
        // up, once somebody shifts the hampers
        V(278, 44, 34, 94, R(-4, -4, 42, 100, '#4f3a26', 1) + R(0, 0, 34, 94, '#241a14') + each(8, function (i) { return R(i * 3.2, 84 - i * 11, 34 - i * 3.2, 11.4, sh('#8a6846', -0.2 + i * 0.03)) + R(i * 3.2, 84 - i * 11, 34 - i * 3.2, 1.8, '#b08a5e'); })),
        V(278, 86, 36, 52, R(0, 26, 34, 26, '#a9803f', 1) + R(3, 4, 28, 23, '#8f6a34', 1) + L('M3 34H31M3 41H31M6 11H28M6 18H28', '#6b4d24', 1) + T(17, 48, 5, '#3a2a1c', 'DOLLIES', { b: 1 }), { if: '!ch>=2' }),
        V(326, 48, 30, 90, R(-5, -5, 42, 98, '#4f3a26', 1) + R(0, 0, 32, 90, '#4a4540') + P('M0 90V66L32 76V90Z', '#6a635b') + E(16, 40, 13, 22, '#ffd98a', op(0.2)) + P('M0 0L9 3V87L0 90Z', '#7a5636')),
        // NOT WANTED ON VOYAGE
        V(190, 148, 132, 40, E(66, 39, 74, 4, '#000', op(0.3)) + R(10, 32, 16, 8, '#5a4129', 1) + R(106, 32, 16, 8, '#5a4129', 1) + R(0, 0, 132, 33, '#c59a5f', 1) + each(3, function (i) { return R(1, 1 + i * 10.8, 130, 9.8, sh('#cda468', i % 2 ? -0.05 : 0.03)); }) + R(6, 0, 6, 33, '#a37a45') + R(120, 0, 6, 33, '#a37a45') + T(62, 14.6, 10, '#3a2a1c', 'SEALED AQUARIUM', { b: 1, f: 'Arial,sans-serif', ls: 0.6 }) + T(62, 26, 5.4, '#6b4a2c', 'NOT WANTED ON VOYAGE', { b: 1, f: 'Arial,sans-serif', ls: 0.4 }) + R(110, 11, 13, 10, BRASS, 1.4) + each(4, function (i) { return R(111.2 + i * 2.9, 13, 2.2, 6, '#f4ecd8') ; }), { id: 'crate', if: '!solved:tank_lock' }),
        V(190, 134, 132, 54, E(66, 53, 74, 4, '#000', op(0.3)) + R(10, 46, 16, 8, '#5a4129', 1) + R(106, 46, 16, 8, '#5a4129', 1) + R(8, 0, 116, 20, '#9fc4cc', 1, op(0.85)) + P('M12 16L30 1H42L22 18Z', '#fff', op(0.5)) + R(6, -2, 120, 4, BRASS, 1) + R(8, 0, 3, 18, BRASS) + R(121, 0, 3, 18, BRASS) + R(66, -4, 10, 6, sh(BRASS, 0.2), 1) + P('M0 14Q16 6 30 14T62 12T96 15T132 13V22H0Z', '#7c8a6a') + R(0, 18, 132, 29, '#c59a5f', 1) + each(2, function (i) { return R(1, 20 + i * 13, 130, 11.6, sh('#cda468', i % 2 ? -0.05 : 0.03)); }) + T(62, 36, 10, '#3a2a1c', 'SEALED AQUARIUM', { b: 1, f: 'Arial,sans-serif', ls: 0.6 }) + '<g transform="rotate(7 150 40)">' + R(128, 16, 6, 34, '#b98d55', 1) + '</g>', { id: 'crate', if: 'solved:tank_lock' }),
        V(176, 150, 20, 26, L('M16 1Q8 4 10 9', '#3f9c62', 1.6) + L('M16 1q3 3 0 5', '#3f9c62', 1.4) + P('M5 9L10 6L15 9V24H5Z', '#e9d3a0') + C(10, 10, 1.1, '#7a5a34') + L('M7.4 14h5.4M7.4 17h5M7.4 20h4', '#5a4634', 0.8), { id: 'label', if: 'ch>=1' })
      ],
      ways: { u: [295, 74], e: [342, 104] }, at: {}, stand: [[150, 192], [60, 192], [340, 192], [106, 194]], who: { ignatius: [124, 190] }
    }
  };

  // ================================================================ STANDING IN THEM
  var people = {
    // a tray of programs, and everything a foot too big
    dot: { c: '#8a2f3e', legs: '#6b2532', skirt: 'knee', stocking: '#3a2f33', buttons: 2, hair: '#b8502c', cut: 'bun', hat: 'pillbox', hatc: '#8a2f3e', build: 'slim', tall: 0.9, pose: 'hold',
      hold: L('M-7 0L-5 -16M7 0L5 -16', '#d9c398', 1.1) + R(-10, -1, 20, 5.4, '#6b4a30', 1) + R(-8, -4, 6, 4, PAPER, 0.4) + R(-1, -4.6, 6, 4.4, '#f4cf8a', 0.4) + R(5.4, -3.6, 3, 3.4, '#c9504a', 0.4) },
    // a baton, and whiting on one sleeve
    cosmo: { c: '#2a272e', legs: '#232127', shirt: '#f5f1e7', tie: 'bow', hair: '#26201e', cut: 'slick', beard: 'mustache', build: 'stout', tall: 1.03, pose: 'down', hold: L('M0 0L9 -12', '#f3ead4', 1.3) + E(-1.4, -13, 1.7, 3.4, '#ece8de', op(0.85)) + E(-0.4, -7, 1.3, 2, '#ece8de', op(0.6)) + bloom(-8.6, -16.4, 2.4) },
    // a waistcoat that you can hear from the street
    barnaby: { c: '#4b5663', legs: '#3b424b', shirt: '#f5f1e7', vest: '#d98f3e', tie: '#7d2733', hair: '#9a7044', cut: 'bald', build: 'stout', tall: 1.02, pose: 'hips' },
    // the helmet is under one arm, and it has been raining on all of it
    brill: { c: '#2f3a4e', legs: '#283142', coat: true, buttons: 1, belt: '#1c2230', collar: '#2f3a4e', hair: '#aaa69c', cut: 'short', stern: true, build: 'stout', tall: 0.95, pose: 'down', hold: at(-3, -9, P('M-6.400 4Q-6.400 -7 0 -7.400Q6.400 -7 6.400 4Z', '#222b3c') + R(-7.400, 3, 14.8, 2.2, '#1a2130', 1) + C(0, -1.4, 1.8, '#d9dde0') + C(0, -7.8, 1.1, '#d9dde0')) },
    // the book of the show, open where it stopped
    harriet: { c: '#8d918c', skirt: true, legs: '#35323a', shirt: '#efe9da', hair: '#6b4a34', cut: 'bun', build: 'slim', tall: 1.04, stern: true, pose: 'hold', hold: P('M-8 -5.4Q-4 -7.4 0 -5.4Q4 -7.4 8 -5.4V3.400Q4 1.400 0 3.400Q-4 1.400 -8 3.400Z', PAPER) + L('M0 -5.4V3.400M-6 -3h4M-6 -.6h4M2 -3h4M2 -.6h3', '#a89c80', 0.7) + C(5.6, -9.600, 1.6, '#e6c870') },
    // spangles, and somebody else's shawl
    marguerite: { c: '#c3a4d8', c2: '#e9dcf2', skirt: 'knee', legs: '#cfb6e0', stocking: '#ead9c8', hair: '#2f2420', cut: 'long', scarf: '#9c9da6', sash: '#9c9da6', build: 'slim', tall: 0.98, pose: 'folded' },
    // thirty years of the same apron
    ignatius: { c: '#ddd4c0', legs: '#4a4238', apron: '#b99d73', hair: '#ece7dc', cut: 'short', build: 'slim', tall: 1, pose: 'down', hold: L('M0 -2V9', '#8a5a34', 2.2) + R(-4.4, 8, 8.8, 4.200, '#7d868a', 0.8) + C(-20.4, -36, 1, '#5f93d0') },
    // and Bellows
    plum: { c: '#dcd4c2', vest: '#5f6f5a', buttons: 1, legs: '#4a4440', hat: 'cap', hatc: '#75684f', hair: '#ece7dc', cut: 'bald', build: 'stout', tall: 0.88, pose: 'hold',
      hold: P('M-11 3Q-12 -6 -2 -6.400Q11 -7 12 2Q12 6 4 6H-6Q-10.400 6 -11 3Z', '#c79a58') + E(-9, -4, 4.4, 4, '#c79a58') + P('M-12.400 -6L-12.600 -10L-9.400 -7.600ZM-6.200 -7L-5 -10.400L-8.600 -8Z', '#c79a58') + L('M-1 -6v3.400M3 -6.200v3.600M7 -5.200v3.400', '#8a6535', 1) + L('M-11 -4q.8.800 1.600 0M-8 -4q.8.800 1.600 0', '#4a3622', 0.7) },
    // the two of you: whoever is not you stands in the room
    A: { c: '#34363f', skirt: true, legs: '#2b2c34', shirt: '#f1ece0', hair: '#2f2622', cut: 'bun', tall: 1, pose: 'down', hold: C(0, 1.4, 2.6, 'none', 'stroke="' + BRASS + '" stroke-width="1"') + L('M-1 4v5M1.400 3.8l1.600 4.600', BRASS, 1.1) + C(-14.8, -19, 1.5, BRASS) },
    B: { c: '#e3dac6', legs: '#5a4c3e', vest: '#7d6a52', hair: '#c89b5a', cut: 'short', tall: 1.05, pose: 'down', hold: R(-13.400, -20, 1.700, 4.400, '#e8b85c', 0.3) + R(-11.400, -19.4, 1.700, 3.800, '#d9a548', 0.3) }
  };

  Scene.add('vanishing', rooms, people);
})(typeof window !== 'undefined' ? window : globalThis);
