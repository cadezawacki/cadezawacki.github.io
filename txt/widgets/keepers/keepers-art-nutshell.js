/* Art for "A Murder in Miniature" (story id 'nutshell').
 * Plain browser script, loaded after keepers-art.js and keepers-scene.js. Node-safe. It holds:
 *   __KeepersNutshell   the drawings the puzzles ask for when they open: the model with its front off,
 *                       its people, the pantry, a room twice, the tiny newspaper, the wallpaper, the film
 *   __KeepersScene.add  the fourteen rooms of the big house, the cover, and the people in them
 *   __KeepersArt.add    portraits (64 grid, four moods) and items (32 grid)
 * The big rooms are 360 x 200 and look north: the far wall is north, east is on the right. The model is
 * drawn once, in house(), and stands in the workshop, on the cover, in both dioramas and in the film. */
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
  function T(x, y, size, c, s, o) { o = o || {}; return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" fill="' + c + '" text-anchor="' + (o.a || 'middle') + '" style="font-family:Georgia,serif' + (o.b ? ';font-weight:700' : '') + (o.i ? ';font-style:italic' : '') + '"' + (o.len ? ' textLength="' + o.len + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(s) + '</text>'; }
  function each(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i, n); return s; }
  function rnd(seed) { var t = seed || 1; return function () { t = (t * 16807) % 2147483647; return (t - 1) / 2147483646; }; }
  function op(k) { return 'opacity="' + k + '"'; }
  function at(x, y, s, more) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')' + (more || '') + '">' + s + '</g>'; }
  function sh(hex, k) { return Scene ? Scene.shade(hex, k) : hex; }
  // a piece of the scene kit, at the size it is wanted
  function pc(name, x, y, w, h, o) { return Scene && Scene.PIECES[name] ? at(x, y, Scene.PIECES[name](w, h, o || {}, { night: 0 })) : ''; }

  var BRASS = '#c8a04a', WOOD = '#8a6846', DARK = '#5c4632', PAPER = '#efe6d0', CHERRY = '#a63f2b', LARK = ['#6276c6', '#8565c0', '#4f8fc4'];

  // ================================================================ THINGS MORE THAN ONE PICTURE HOLDS
  // a clock with hands that say something: the kit's own always swings its pendulum, and this one stopped
  function tallClock(w, h, min, o) {
    o = o || {};
    var c = o.c || '#54382a', cx = w / 2, cy = h * 0.19, r = w * 0.38, m = min % 60, hr = (min / 60) % 12, a = m * Math.PI / 30, b = hr * Math.PI / 6, hc = o.hands || '#26201a';
    var hand = function (t, len, sw) { return L('M' + r1(cx) + ' ' + r1(cy) + 'L' + r1(cx + Math.sin(t) * r * len) + ' ' + r1(cy - Math.cos(t) * r * len), hc, sw); };
    return E(cx, h, w * 0.6, Math.max(1.6, w * 0.09), '#000', op(0.2)) + R(w * 0.02, h * 0.9, w * 0.96, h * 0.1, sh(c, -0.12), 1) + R(w * 0.1, h * 0.34, w * 0.8, h * 0.58, c, 1) + R(0, h * 0.08, w, h * 0.27, sh(c, 0.1), 1.6) +
      P('M' + r1(-w * 0.04) + ' ' + r1(h * 0.09) + 'Q' + r1(cx) + ' ' + r1(-h * 0.075) + ' ' + r1(w * 1.04) + ' ' + r1(h * 0.09) + 'Z', sh(c, 0.2)) + C(cx, -h * 0.004, w * 0.055, BRASS) +
      R(w * 0.25, h * 0.4, w * 0.5, h * 0.42, '#191310', 1) + (o.going ? '<g class="kps-pend" style="transform-origin:' + r1(cx) + 'px ' + r1(h * 0.42) + 'px">' : '<g>') + L('M' + r1(cx) + ' ' + r1(h * 0.42) + 'V' + r1(h * 0.68), BRASS, Math.max(0.6, w * 0.03)) + C(cx, h * 0.7, w * 0.1, BRASS) + '</g>' +
      C(cx, cy, r * 1.14, BRASS) + C(cx, cy, r, '#f5eedb') + each(12, function (i) { var t = i * Math.PI / 6; return L('M' + r1(cx + Math.sin(t) * r * 0.92) + ' ' + r1(cy - Math.cos(t) * r * 0.92) + 'L' + r1(cx + Math.sin(t) * r * 0.76) + ' ' + r1(cy - Math.cos(t) * r * 0.76), '#4a4033', r1(r * (i % 3 ? 0.05 : 0.1))); }) +
      hand(b, 0.52, r1(Math.max(1, r * 0.15))) + hand(a, 0.8, r1(Math.max(0.8, r * 0.1))) + C(cx, cy, r * 0.09, hc) +
      (o.crack ? L('M' + r1(w * 0.16) + ' ' + r1(h * 0.36) + 'L' + r1(w * 0.2) + ' ' + r1(h * 0.5) + 'L' + r1(w * 0.14) + ' ' + r1(h * 0.62) + 'L' + r1(w * 0.19) + ' ' + r1(h * 0.88), '#1c1410', 1) + R(w * 0.07, h * 0.58, w * 0.18, h * 0.03, BRASS, 0.6) : '');
  }
  // one larkspur: a stem, a few leaves, and florets that get smaller toward the top
  function lark(x, y, h, c, o) {
    o = o || {};
    var n = Math.max(4, Math.round(h / (o.step || 5))), s = L('M' + r1(x) + ' ' + r1(y) + 'V' + r1(y - h), o.stem || '#7f9c74', o.sw || 0.8), k = o.fat || 1;
    if (o.line) { // drawn over in pencil
      s = L('M' + r1(x) + ' ' + r1(y) + 'V' + r1(y - h), o.line, 1);
      return s + each(n, function (i) { var t = i / n, yy = y - h * 0.26 - t * h * 0.72, q = (1 - t * 0.72) * 3.1 * k; return '<ellipse cx="' + r1(x - q * 0.9) + '" cy="' + r1(yy) + '" rx="' + r1(q) + '" ry="' + r1(q * 0.76) + '" fill="none" stroke="' + o.line + '" stroke-width="1"/><ellipse cx="' + r1(x + q * 0.9) + '" cy="' + r1(yy - 1.4) + '" rx="' + r1(q) + '" ry="' + r1(q * 0.76) + '" fill="none" stroke="' + o.line + '" stroke-width="1"/>'; }) +
        L('M' + r1(x) + ' ' + r1(y - 3) + 'q' + r1(-6 * k) + ' -2 ' + r1(-8 * k) + ' ' + r1(-9 * k) + 'M' + r1(x) + ' ' + r1(y - 5) + 'q' + r1(6 * k) + ' -2 ' + r1(8 * k) + ' ' + r1(-9 * k), o.line, 1);
    }
    s += P('M' + r1(x) + ' ' + r1(y - 1) + 'q' + r1(-6 * k) + ' -1 ' + r1(-8 * k) + ' ' + r1(-9 * k) + 'q' + r1(6 * k) + ' 2 ' + r1(8 * k) + ' ' + r1(6 * k) + 'z', '#93ad86') + P('M' + r1(x) + ' ' + r1(y - 3) + 'q' + r1(6 * k) + ' -1 ' + r1(8 * k) + ' ' + r1(-9 * k) + 'q' + r1(-6 * k) + ' 2 ' + r1(-8 * k) + ' ' + r1(6 * k) + 'z', '#86a37a');
    return s + each(n, function (i) { var t = i / n, yy = y - h * 0.26 - t * h * 0.72, q = (1 - t * 0.72) * 3.1 * k; return E(x - q * 0.9, yy, q, q * 0.76, c) + E(x + q * 0.9, yy - 1.4, q, q * 0.76, sh(c, 0.16)) + (q > 1.7 ? C(x, yy - 0.6, q * 0.3, '#f2eedd') : ''); }) + C(x, y - h, 0.9 * k, sh(c, 0.2));
  }
  // the colored window on the landing: Thrift, with a beehive
  function thrift(w, h, lit) {
    var a = lit ? ['#7fb3d9', '#e6b84e', '#c9554a', '#6da06a', '#f2d9b4', '#8e6fb8'] : ['#33475e', '#75602f', '#66302e', '#374f3a', '#6f6350', '#473a5c'], ld = lit ? '#3a3028' : '#1b1612', X = w / 100, Y = h / 160;
    var g = function (d, c) { return '<path d="' + d + '" fill="' + c + '" stroke="' + ld + '" stroke-width="3.4" stroke-linejoin="round"/>'; };
    return R(-w * 0.09, -h * 0.05, w * 1.18, h * 1.1, '#efe4ca', 1) + '<g transform="scale(' + (Math.round(X * 1000) / 1000) + ' ' + (Math.round(Y * 1000) / 1000) + ')">' +
      g('M0 160V46Q0 0 50 0T100 46V160Z', a[0]) + g('M0 112H100V160H0Z', a[3]) + g('M50 6L64 30L92 22L74 46L100 60H0L26 46L8 22L36 30Z', a[1]) + g('M34 160Q30 96 42 76H58Q70 96 66 160Z', a[2]) + g('M42 60a8 10 0 1 1 16 0a8 10 0 1 1-16 0Z', a[4]) + g('M40 58Q40 44 50 44T60 58L64 78H36Z M44 60a6 7 0 1 0 12 0a6 7 0 1 0-12 0Z', a[5]) +
      g('M62 148Q60 112 78 108Q96 112 94 148Z', a[1]) + L('M64 122H92M62 134H94', ld, 3) + C(78, 141, 3.4, ld) + L('M46 88L70 104', ld, 3) + '</g>';
  }
  // two people by a lake, one of whom moved
  function couple(w, h) {
    return R(0, 0, w, h, '#d9d2bd') + R(0, h * 0.42, w, h * 0.26, '#a9b7b4') + P('M0 ' + r1(h * 0.42) + 'Q' + r1(w * 0.3) + ' ' + r1(h * 0.26) + ' ' + r1(w * 0.56) + ' ' + r1(h * 0.42) + 'T' + w + ' ' + r1(h * 0.36) + 'V' + r1(h * 0.44) + 'H0Z', '#8d9c8c') + R(0, h * 0.68, w, h * 0.32, '#b9ae90') +
      P('M' + r1(w * 0.22) + ' ' + h + 'Q' + r1(w * 0.24) + ' ' + r1(h * 0.52) + ' ' + r1(w * 0.38) + ' ' + r1(h * 0.5) + 'T' + r1(w * 0.54) + ' ' + h + 'Z', '#5f8f6a') + C(w * 0.38, h * 0.36, h * 0.13, '#ecd2b4') + P('M' + r1(w * 0.28) + ' ' + r1(h * 0.42) + 'Q' + r1(w * 0.26) + ' ' + r1(h * 0.2) + ' ' + r1(w * 0.38) + ' ' + r1(h * 0.2) + 'T' + r1(w * 0.48) + ' ' + r1(h * 0.42) + 'Q' + r1(w * 0.44) + ' ' + r1(h * 0.28) + ' ' + r1(w * 0.38) + ' ' + r1(h * 0.28) + 'T' + r1(w * 0.28) + ' ' + r1(h * 0.42) + 'Z', '#b4532f') +
      P('M' + r1(w * 0.5) + ' ' + h + 'Q' + r1(w * 0.52) + ' ' + r1(h * 0.42) + ' ' + r1(w * 0.68) + ' ' + r1(h * 0.42) + 'T' + r1(w * 0.86) + ' ' + h + 'Z', '#3a3f4a') + each(3, function (i) { return E(w * (0.64 + i * 0.05), h * 0.28, w * 0.06, h * 0.14, '#cbb79c', op(0.45)); }) + P('M' + r1(w * 0.58) + ' ' + r1(h * 0.24) + 'Q' + r1(w * 0.68) + ' ' + r1(h * 0.06) + ' ' + r1(w * 0.8) + ' ' + r1(h * 0.24) + 'Z', '#57504a', op(0.75));
  }
  // a wicker armchair, seen from the side: it looks to the left unless it is turned
  function wicker(w, h, flip) {
    var c = '#d9b878', d = '#a98649', s = E(w / 2, h, w * 0.56, Math.max(1.4, h * 0.05), '#000', op(0.18)) +
      P('M' + r1(w * 0.98) + ' ' + r1(h * 0.02) + 'Q' + r1(w * 0.74) + ' ' + r1(-h * 0.04) + ' ' + r1(w * 0.7) + ' ' + r1(h * 0.16) + 'L' + r1(w * 0.68) + ' ' + r1(h * 0.62) + 'H' + r1(w * 0.98) + 'Z', c) + P('M' + r1(w * 0.02) + ' ' + r1(h * 0.42) + 'Q' + r1(w * 0.02) + ' ' + r1(h * 0.34) + ' ' + r1(w * 0.14) + ' ' + r1(h * 0.34) + 'H' + r1(w * 0.76) + 'V' + r1(h * 0.42) + 'H' + r1(w * 0.12) + 'V' + r1(h * 0.62) + 'H' + r1(w * 0.02) + 'Z', c) + P('M0 ' + r1(h * 0.6) + 'H' + w + 'L' + r1(w * 0.94) + ' ' + r1(h * 0.94) + 'H' + r1(w * 0.06) + 'Z', c) +
      R(w * 0.06, h * 0.52, w * 0.66, h * 0.1, '#8fae8b', h * 0.04) + each(7, function (i) { return L('M' + r1(w * (0.05 + i * 0.13)) + ' ' + r1(h * 0.62) + 'L' + r1(w * (0.17 + i * 0.12)) + ' ' + r1(h * 0.93) + 'M' + r1(w * (0.2 + i * 0.12)) + ' ' + r1(h * 0.62) + 'L' + r1(w * (0.08 + i * 0.12)) + ' ' + r1(h * 0.93), d, 0.8, op(0.7)); }) + each(5, function (i) { return L('M' + r1(w * 0.71) + ' ' + r1(h * (0.1 + i * 0.09)) + 'L' + r1(w * 0.97) + ' ' + r1(h * (0.18 + i * 0.09)) + 'M' + r1(w * 0.97) + ' ' + r1(h * (0.08 + i * 0.09)) + 'L' + r1(w * 0.71) + ' ' + r1(h * (0.2 + i * 0.09)), d, 0.8, op(0.7)); }) + R(w * 0.04, h * 0.92, w * 0.1, h * 0.08, d) + R(w * 0.86, h * 0.92, w * 0.1, h * 0.08, d);
    return flip ? '<g transform="translate(' + r1(w) + ' 0) scale(-1 1)">' + s + '</g>' : s;
  }
  // an oil lamp with a glass chimney
  function oilLamp(w, h, o) {
    o = o || {};
    return (o.off ? '' : E(w / 2, h * 0.3, w * 1.1, h * 0.5, '#ffdf92', op(0.32))) + P('M' + r1(w * 0.32) + ' ' + r1(h * 0.56) + 'Q' + r1(w * 0.14) + ' ' + r1(h * 0.36) + ' ' + r1(w * 0.36) + ' ' + r1(h * 0.22) + 'L' + r1(w * 0.38) + ' 0H' + r1(w * 0.62) + 'L' + r1(w * 0.64) + ' ' + r1(h * 0.22) + 'Q' + r1(w * 0.86) + ' ' + r1(h * 0.36) + ' ' + r1(w * 0.68) + ' ' + r1(h * 0.56) + 'Z', o.off ? '#c9d6d6' : '#fff0c0', op(0.85)) + (o.off ? '' : P('M' + r1(w * 0.5) + ' ' + r1(h * 0.26) + 'Q' + r1(w * 0.62) + ' ' + r1(h * 0.44) + ' ' + r1(w * 0.5) + ' ' + r1(h * 0.54) + 'Q' + r1(w * 0.38) + ' ' + r1(h * 0.44) + ' ' + r1(w * 0.5) + ' ' + r1(h * 0.26) + 'Z', '#f59d3a', 'class="kps-fire"')) +
      R(w * 0.28, h * 0.55, w * 0.44, h * 0.08, sh(BRASS, 0.2), 0.6) + P('M' + r1(w * 0.16) + ' ' + r1(h * 0.63) + 'H' + r1(w * 0.84) + 'Q' + r1(w * 0.84) + ' ' + r1(h * 0.84) + ' ' + r1(w * 0.62) + ' ' + r1(h * 0.88) + 'H' + r1(w * 0.38) + 'Q' + r1(w * 0.16) + ' ' + r1(h * 0.84) + ' ' + r1(w * 0.16) + ' ' + r1(h * 0.63) + 'Z', BRASS) + R(w * 0.2, h * 0.9, w * 0.6, h * 0.1, sh(BRASS, -0.2), 1) + (o.chip ? P('M' + r1(w * 0.52) + ' -0.6h' + r1(w * 0.14) + 'l' + r1(-w * 0.06) + ' ' + r1(h * 0.08) + 'z', '#3a4152') : '');
  }
  // library steps: four treads and a handrail; standing, or lying where they fell
  function steps(w, h, c) {
    c = c || '#a87b46';
    return each(4, function (i) { var y = h * (0.2 + i * 0.2), x = w * (0.44 - i * 0.12); return R(x, y, w * 0.5 + i * w * 0.02, h * 0.055, sh(c, 0.18), 0.5) + (i < 3 ? '' : ''); }) + L('M' + r1(w * 0.42) + ' ' + r1(h * 0.18) + 'L' + r1(w * 0.02) + ' ' + r1(h * 0.95), c, r1(Math.max(1, w * 0.08))) + L('M' + r1(w * 0.92) + ' ' + r1(h * 0.18) + 'L' + r1(w * 0.96) + ' ' + r1(h * 0.95), sh(c, -0.2), r1(Math.max(1, w * 0.07))) +
      L('M' + r1(w * 0.9) + ' ' + r1(h * 0.2) + 'V' + r1(h * 0.01) + 'H' + r1(w * 0.62), sh(c, -0.1), r1(Math.max(0.9, w * 0.055))) + C(w * 0.03, h * 0.975, Math.max(0.8, h * 0.028), '#4c5254') + C(w * 0.96, h * 0.975, Math.max(0.8, h * 0.028), '#4c5254');
  }

  // ================================================================ THE MODEL, WITH ITS FRONT OFF
  // Every room is drawn from 0,0 to w,h. The places are those of ROOMS_CUT in the story.
  var CUT = '#e2c898', CUTD = '#b48f5a';
  var PLACES = {
    workshop: [124, 16, 112, 54], blue: [14, 78, 104, 54], landing: [122, 78, 57, 54], passage: [181, 78, 57, 54], ros: [242, 78, 104, 54],
    garden: [14, 140, 62, 56], dining: [80, 140, 66, 56], hall: [150, 140, 62, 56], study: [216, 140, 62, 56], kitchen: [282, 140, 64, 56], cellar: [216, 204, 130, 50]
  };
  function floor(w, h, c, n) { return R(0, h - 6, w, 6, c) + each(n || Math.round(w / 9), function (i) { return L('M' + (i * 9 + 5) + ' ' + (h - 5.6) + 'l' + r1((i * 9 + 5 - w / 2) * 0.06) + ' 5.4', sh(c, -0.2), 0.6); }) + R(0, h - 7.4, w, 1.5, sh(c, -0.35)); }
  function baluster(x, y, h, c) { return R(x - 0.6, y, 1.2, h, c) + E(x, y + h * 0.3, 1.5, h * 0.17, c) + E(x, y + h * 0.7, 1.2, h * 0.14, c); }
  // a grain of wheat, alight
  function wheat(x, y) { return L('M' + x + ' 0V' + (y - 1.4), '#7d6036', 0.6) + C(x, y, 7, '#ffe9ae', op(0.28)) + C(x, y, 3.4, '#fff3cc', op(0.6)) + E(x, y, 1.1, 1.7, '#fffbe8'); }
  function jarsOn(x, y, w, n, c) { return each(n, function (i) { var bw = w / n; return R(x + i * bw + 0.4, y - 6, bw - 0.9, 6, [].concat(c)[i % [].concat(c).length], 0.8) + R(x + i * bw + 0.6, y - 7, bw - 1.3, 1.4, '#e8e2d0', 0.4) + R(x + i * bw + 0.8, y - 4, bw - 1.7, 1.8, '#f6f0e0'); }) + R(x - 1, y, w + 2, 1.6, '#7b5a38'); }

  var LITTLE = {
    workshop: function (w, h, o) {
      return R(0, 0, w, h, '#c0a67d') + each(12, function (i) { return R(i * 10 + 2, 0, 0.8, h - 6, '#a98f67'); }) + P('M0 0H24L0 15Z', '#8f7650') + P('M' + w + ' 0H' + (w - 24) + 'L' + w + ' 15Z', '#8f7650') + L('M24 0L0 15M' + (w - 24) + ' 0L' + w + ' 15', '#6f5836', 1.6) + floor(w, h, '#94704a') +
        pc('window', 48, 5, 16, 17, { c: '#efe6d2', sky: 'stars', seed: 4 }) + pc('board', 14, 14, 18, 11, { n: 5, seed: 3 }) + jarsOn(70, 14, 24, 6, ['#c9a6a0', '#a6bdb0', '#d8c48c', '#a9aecb']) +
        // the bench, with its small drawers and its glue pot
        R(2, 34, 3, 15, '#6b4d30') + R(33, 34, 3, 15, '#6b4d30') + R(5, 34, 28, 8, '#7d5b39') + each(8, function (i) { return R(6 + (i % 4) * 6.8, 35 + Math.floor(i / 4) * 3.5, 6, 2.8, '#94704a', 0.4) + C(9 + (i % 4) * 6.8, 36.4 + Math.floor(i / 4) * 3.5, 0.5, BRASS); }) + R(0, 31, 38, 3.2, '#a87b4e', 0.6) + R(4, 25.6, 6, 5.4, '#3d4244', 0.8) + L('M8 26L10.4 21', '#b98f5c', 1) + pc('lamp', 26, 22, 7, 9.4) +
        // a model of the model, on its own table
        R(48, 39, 2, 10, '#6b4d30') + R(63, 39, 2, 10, '#6b4d30') + R(46, 37, 21, 2.4, '#a87b4e', 0.5) + P('M49 28L56.5 23L64 28Z', '#4d5468') + R(50, 28, 13, 9, '#e2c898') + each(6, function (i) { return R(51 + (i % 3) * 4, 29 + Math.floor(i / 3) * 4, 3.2, 3, '#ffe39a'); }) +
        (o.fallen ? '<g transform="translate(70 49) rotate(-90 0 0)">' + steps(9, 18) + '</g>' : at(71, 29, steps(12, 20))) +
        // the stove, its damper shut to a notch, and a full scuttle
        R(98.6, 0, 3.4, 29, '#565d60') + R(92, 28, 17, 19, '#3d4244', 1.4) + R(90.6, 26.8, 19.8, 2.6, '#596164', 0.8) + R(95, 34, 8, 6, '#1c1a18', 1) + R(93, 47, 3, 2.4, '#2a2e2f') + R(105, 47, 3, 2.4, '#2a2e2f') + L('M96.6 20.4H104', CHERRY, 1.3) + P('M82 42H90L89 49H83Z', '#565d60') + E(86, 42, 4, 1.7, '#1d1b1c') + C(84.4, 41, 1.2, '#2b282a') + C(87.4, 40.8, 1.3, '#2b282a');
    },
    blue: function (w, h) {
      return R(0, 0, w, h, '#aac3e0') + each(13, function (i) { return R(i * 8.2 + 1, 0, 3, h - 6, '#9bb6d6'); }) + R(0, 0, w, 2.4, '#dfe8f0') + floor(w, h, '#8a6a4c') +
        pc('fireplace', 5, 26, 17, 22.6, { c: '#eef1f2', out: true }) + P('M8.4 46a5 5 0 0 1 10.2 0z', '#f6efe0') + each(5, function (i) { return L('M13.5 46L' + r1(9 + i * 2.2) + ' ' + r1(42.6 - Math.sin(i / 4 * Math.PI) * 1.6), '#d8cdb4', 0.5); }) + R(24, 42.4, 7, 6, BRASS, 0.8) + E(27.5, 42.4, 3.4, 1.3, '#1d1b1c') + L('M24.6 42q2.9-4 5.8 0', '#9a7a32', 0.8) +
        // the lamp to the left of the bed, in basswood
        R(33.6, 34, 9, 2, '#a87b4e') + R(37, 36, 2, 13, '#7b5a38') + at(34.6, 21, oilLamp(7, 13)) +
        pc('bed', 45, 27, 39, 21.6, { c: '#f4f5f2', c2: '#7c9cc8' }) + L('M82 38q3 2 1.4 6t2 5', '#e58fb2', 1.4) + P('M82 37l-3-2v4zM82 37l3-2v4z', '#e58fb2') +
        // the washstand, and a looking-glass that is a looking-glass
        R(86, 36, 16, 12.6, '#d9c39c', 0.6) + R(85, 34.6, 18, 2, '#f0e6d0', 0.6) + E(99, 34, 3.2, 1.3, '#fbfaf5') + at(86.4, 10, R(-1.8, -1.8, 18.6, 25, '#c4a05a', 2.2) + R(0, 0, 15, 21.4, '#a9c5cc', 1.6) + P('M1.6 17L9.4 1.6H12.4L1.6 20Z', '#fff', op(0.42))) + wheat(56, 8);
    },
    landing: function (w, h, o) {
      return R(0, 0, w, h, '#ead9b2') + each(7, function (i) { return R(i * 8.6 + 1, 0, 3.4, h - 6, '#e0cc9f'); }) + at(19, 4, thrift(17, 24, true)) + R(0, 31, w, 18, '#4a3630', 0, op(0.8)) + R(0, h - 6, w, 6, '#93404a') + L('M0 ' + (h - 4.6) + 'H' + w + 'M0 ' + (h - 1.6) + 'H' + w, '#d9a45c', 0.7) +
        // the rail, in cherry, as she reasoned it: gone in the middle, with the ends snapped outward
        each(12, function (i) { var x = 2.4 + i * 4.8; return x > 19 && x < 38 ? '' : baluster(x, 32, 16, CHERRY); }) + R(0, 47, 18.6, 1.8, CHERRY) + R(39, 47, 18, 1.8, CHERRY) + R(0, 29.6, 18.6, 2.8, sh(CHERRY, 0.16), 0.6) + R(39, 29.6, 18, 2.8, sh(CHERRY, 0.16), 0.6) + P('M18.4 29.6l4.2 1.8-2.4.3 1.8 1.7-3.6-1zM39.2 29.6l-3.6 1.2 1.8.7-2.4 1.6 4.2-.7z', sh(CHERRY, 0.34)) +
        // the little rail, unhooked: it hangs by its last splinter
        (o.hang ? '<g transform="translate(19 31) rotate(74)">' + each(3, function (i) { return baluster(4 + i * 5.4, -14, 14, sh(CHERRY, 0.08)); }) + R(0, -1.2, 18, 2.8, sh(CHERRY, 0.22), 0.6) + R(1, -15, 16, 1.8, CHERRY) + '</g>' : '') + wheat(49, 9);
    },
    passage: function (w, h, o) {
      return R(0, 0, w, h, '#eef0ec') + each(6, function (i) { return lark(5 + i * 7, 27, 21, LARK[i % 3], { fat: 0.72, step: 3.4, sw: 0.5 }) + lark(8.4 + i * 7, 48, 20, LARK[(i + 1) % 3], { fat: 0.72, step: 3.4, sw: 0.5 }); }) + floor(w, h, '#9a7650') +
        P('M0 6L6 9.6V48L0 52Z', '#f6f4ee') + L('M6 9.6V48', '#c9c2b0', 0.8) + C(4.4, 31, 0.8, BRASS) +
        pc('ladder', 11, 0, 11, 48, { c: '#a87b4e' }) + R(25, 38, 16, 10, '#8a6240', 0.8) + R(24.4, 36.6, 17.2, 2.4, '#a87b4e', 0.6) + R(32, 41, 2.4, 2.4, BRASS, 0.4) + L('M33 24h-2.6v3', '#7d6036', 1) + at(30, 13, oilLamp(6, 11)) +
        // a door the big passage doesn't have
        P('M46 9.6L57 4V54L46 48.4Z', sh(CHERRY, -0.34)) + (o.shut ? P('M47 11L56.4 6.4V52L47 47.4Z', CHERRY) + P('M48.6 14L54.8 11.2V26L48.6 26.4ZM48.6 30L54.8 30V46L48.6 43.8Z', sh(CHERRY, -0.16)) + C(48.6, 28.4, 1.1, BRASS) : P('M47 11L56.4 6.4V52L47 47.4Z', '#2a1c1a') + P('M47 11L50.6 14V44.6L47 47.4Z', CHERRY));
    },
    ros: function (w, h) {
      return R(0, 0, w, h, '#dbe3c6') + each(33, function (i) { var x = 5 + (i % 11) * 9.4 + (Math.floor(i / 11) % 2) * 4.7, y = 7 + Math.floor(i / 11) * 13; return C(x, y, 1, '#d79a9a') + E(x - 1.5, y + 1.3, 1.1, 0.6, '#93ad86') + E(x + 1.5, y + 1.3, 1.1, 0.6, '#93ad86'); }) + floor(w, h, '#8f6f50') +
        pc('bed', 4, 26, 37, 22.6, { c: BRASS, c2: '#6f9a78' }) +
        R(45, 5, 18, 22, '#f0ead8', 0.8) + R(46.4, 6.4, 7, 19, '#b9c2a4') + R(54.6, 6.4, 7, 19, '#b9c2a4') + each(6, function (i) { return L('M47.4 ' + (8.4 + i * 3) + 'h5M55.6 ' + (8.4 + i * 3) + 'h5', '#96a182', 0.7); }) +
        R(67, 9, 11, 13, '#8a6240', 0.6) + R(68.4, 10.4, 8.2, 10.2, '#f7f1e2') + L('M70 15.4q2.4-4 2.4 0t2.6 0q0-4-2.6 0t-2.4 0', '#b8405a', 0.9) + R(68, 26, 9, 9, '#f7f1e2') + R(68, 26, 9, 2.6, '#a63f2b') + each(6, function (i) { return C(69.8 + (i % 3) * 2.7, 30.4 + Math.floor(i / 3) * 2.7, 0.5, '#5a5046'); }) +
        pc('wardrobe', 82, 5, 20, 43.6, { c: '#9c7148' }) + P('M88.6 12.6h6.8l1.2 9 3.6 15H83.8l3.6-15z', '#4d8a63') + L('M92 9.4v3M88.6 12.6L92 10.4l3.4 2.2', '#6b5a3a', 0.8) +
        pc('trunk', 50, 39, 20, 10, { c: '#7a5636', open: true }) + R(54, 40.4, 5, 2.4, '#f4eee0') + R(60, 40, 5.4, 2.8, '#c58f8f') + wheat(33, 8);
    },
    garden: function (w, h) {
      return R(0, 0, w, h, '#132530') + C(47, 9, 4, '#e9edd8') + P('M0 38Q12 26 24 34T46 30T62 36V50H0Z', '#1b3a35') + each(6, function (i) { return C(6 + i * 9, 6 + (i * 7) % 13, 0.5, '#fff', op(0.8)); }) + each(5, function (i) { return R(i * 15.1 - 0.4, 0, 1.8, h - 6, '#e4e9da'); }) + R(0, 0, w, 2.4, '#e4e9da') + R(0, 15, w, 1.4, '#e4e9da') + R(0, 34, w, 1.4, '#e4e9da') + R(0, 45, w, 4, '#cfd5c2') +
        R(0, h - 6, w, 6, '#c2b79b') + each(5, function (i) { return R(i * 14, h - 6, Math.min(7, w - i * 14), 3, '#a89c7e') + (i < 4 ? R(i * 14 + 7, h - 3, 7, 3, '#a89c7e') : ''); }) +
        each(2, function (k) { var x = k ? 53 : 8; return P('M' + (x - 4) + ' 42h8l-1 7.4h-6z', '#a8623e') + each(6, function (i) { var a = -1.3 + i * 0.52; return L('M' + x + ' 42q' + r1(Math.sin(a) * 5) + ' ' + r1(-9 * Math.cos(a) - 3) + ' ' + r1(Math.sin(a) * 9) + ' ' + r1(-Math.cos(a) * 7 + 3), i % 2 ? '#a08a56' : '#8a7444', 1.3); }); }) +
        at(20, 26, wicker(21, 24)) + wheat(31, 8);
    },
    dining: function (w, h, o) {
      return R(0, 0, w, h, '#a8544c') + each(24, function (i) { var x = 4 + (i % 8) * 8.4 + (Math.floor(i / 8) % 2) * 4.2, y = 5 + Math.floor(i / 8) * 11; return x > w - 3 ? '' : P('M' + r1(x) + ' ' + (y - 3) + 'q2.6 3 0 6q-2.6-3 0-6z', '#bd6a5c'); }) + R(0, 33, w, 17, '#6d4030') + R(0, 33, w, 1.4, '#8f5a42') + floor(w, h, '#7d5538') +
        each(2, function (k) { return pc('window', k ? 52 : 4, 5, 10, 21, { c: '#efe4cc', sky: 'night', seed: 6 + k }) + P('M' + (k ? 50.6 : 2.6) + ' 3.4h13v11q-3.2 2-6.5 0t-6.5 0z', '#c79a48'); }) +
        R(22, 24, 22, 25, '#e6dccb') + R(20.4, 23, 25.2, 2.6, '#f4ecdc', 0.5) + P('M26 49V34q7-6 14 0v15z', '#241b17') +
        // over the mantel: a photograph, in cherry
        R(23.4, 4.4, 19.2, 16.2, CHERRY, 0.6) + at(25.4, 6.4, couple(15.2, 12.2)) +
        P('M3 38H63L61 45q-2.8 1.8-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0t-5.6 0z', '#f6f1e4') + R(2.4, 37, 61.2, 2, '#fffaf0', 0.6) + R(7, 45, 2, 5, '#5c4632') + R(57, 45, 2, 5, '#5c4632') +
        E(55, 36.8, 4, 1.1, '#fff') + E(55, 36.7, 2.6, 0.7, '#d7dde0') + R(60, 34, 1.8, 3, '#dfe9ea', 0.5) +
        // two wax candles that have fallen over
        each(2, function (k) { var x = k ? 34.4 : 21.4, n = o.lean == null ? 3 : o.lean; return R(x - 1.4, 35, 3, 2, '#c9ced0', 0.4) + L(n ? 'M' + x + ' 35Q' + r1(x + 0.2) + ' ' + r1(26.6 + n * 1.5) + ' ' + r1(x + 0.6 + n * 1.2) + ' ' + r1(25.4 + n * 1.9) : 'M' + x + ' 35V25.6', '#fdf8ea', 1.6); }) + wheat(12, 30);
    },
    hall: function (w, h, o) {
      return R(0, 0, w, h, '#f0e6cb') + each(4, function (i) { return R(3 + i * 15, 4, 12, 26, 'none', 0.6, 'stroke="#d8c8a2" stroke-width="1"'); }) + R(0, 34, w, 16, '#85573b') + R(0, 34, w, 1.6, '#a87350') + R(0, h - 6, w, 6, '#f4f0e6') + each(10, function (i) { var y = i % 2 ? h - 3 : h - 6, x = Math.floor(i / 2) * 13 + (i % 2 ? 6.5 : 0); return x >= w ? '' : R(x, y, Math.min(6.5, w - x), 3, '#26232a'); }) + R(0, h - 7, w, 1.2, '#5a3826') +
        pc('coats', 2, 17, 19, 21, { n: 3 }) + R(3, 38, 17, 2, '#8a6240', 0.4) + R(4, 40, 1.6, 10, '#6b4a2e') + R(17.4, 40, 1.6, 10, '#6b4a2e') + E(11.4, 37.4, 4, 1.2, BRASS) +
        // the stairs, up to the landing: thirteen
        P('M44 50L10 -6H18L50 47V50Z', '#6b4430') + each(9, function (i) { return P('M' + r1(46 - i * 4) + ' ' + r1(50 - i * 6.4) + 'h-4.6v-6.4h4.6z', i % 2 ? '#a8794e' : '#9a6c44') + R(41 - i * 4, 43.4 - i * 6.4, 5.6, 1.2, '#cfa274'); }) + L('M47 33L20 -8', '#5a3826', 1.8) + each(6, function (i) { return L('M' + r1(45 - i * 4.4) + ' ' + r1(30.4 - i * 6.6) + 'v12', '#5a3826', 0.7); }) +
        // twenty to nine, in cherry
        at(48, 4, tallClock(12, 46, (o && o.clock) || 520, { hands: '#c0301c' })) + wheat(33, 9);
    },
    study: function (w, h) {
      return R(0, 0, w, h, '#56705d') + each(5, function (i) { return R(3 + i * 12, 3, 9.4, 28, 'none', 0.6, 'stroke="#49604f" stroke-width="1"'); }) + floor(w, h, '#6b4a34') +
        R(1, 2, 20, 47, '#5a3d28', 0.6) + each(5, function (j) { return R(2.4, 3.6 + j * 9, 17.2, 7.6, '#2d1f16') + each(7, function (i) { return j === 2 && i === 4 ? '' : R(2.8 + i * 2.4, 4.8 + j * 9, 2, 6.4, i % 3 ? '#8a3f34' : '#9d5a38') + R(2.8 + i * 2.4, 6.4 + j * 9, 2, 0.8, '#d9b45c'); }); }) +
        R(28, 29, 21, 20, '#7f786c') + R(26.6, 27.6, 23.8, 2.2, '#958d7f', 0.4) + P('M32 49V38q6.5-5 13 0v11z', '#1f1815') + L('M34 47.4h9M35.4 45.8h6.4', '#8a6240', 1.4) +
        pc('portrait', 32, 3.4, 12, 14.4, { hair: '#a8a59d', coat: '#2f3036', c: '#b08a3e' }) + R(31, 20.4, 14, 6, '#17130f') + R(32, 21.4, 12, 4, '#f3ecd9') + L('M33.4 23.4h9.2', '#a8413a', 1.1) +
        pc('sofa', 44, 37, 17, 12.4, { c: '#3d3230' }) + pc('lamp', 22.4, 26, 6, 8, { c: '#5f9a72' }) + R(21.6, 33.6, 9, 1.8, '#8a6240') + R(22.4, 35, 1.4, 14, '#6b4a2e') + R(28.6, 35, 1.4, 14, '#6b4a2e') + wheat(54, 9);
    },
    kitchen: function (w, h) {
      return R(0, 0, w, h, '#f4e0a4') + R(0, 28, w, 22, '#f3efe2') + each(8, function (i) { return R(i * 8, 28, 0.7, 22, '#d9d2bd'); }) + each(3, function (i) { return R(0, 28 + i * 7.4, w, 0.7, '#d9d2bd'); }) + R(0, h - 6, w, 6, '#b5764c') + each(6, function (i) { return R(i * 12, h - 6, Math.min(6, w - i * 12), 3, '#a2643c') + (i < 5 ? R(i * 12 + 6, h - 3, Math.min(6, w - i * 12 - 6), 3, '#a2643c') : ''); }) +
        jarsOn(4, 12, 19, 5, ['#c9b48c', '#b9695a', '#8fa9a0']) + R(3, 15, 1, 5, BRASS) + each(3, function (i) { return L('M' + (7 + i * 5.4) + ' 14v3', '#8a6240', 0.7) + C(7 + i * 5.4, 19, 2, '#b06a3a'); }) +
        // the telephone, on the wall, with its book on a string
        R(28, 9, 8, 12, '#7b4f30', 0.8) + C(30.4, 12, 1.3, BRASS) + C(33.8, 12, 1.3, BRASS) + E(32, 16.6, 1.8, 1.2, '#1f1b19') + L('M36 12.6h2.4v4', '#1f1b19', 1.4) + L('M34 21v4', '#8a7a5a', 0.6) + R(31.6, 25, 5, 6, '#4d6b8a', 0.4) +
        R(50, 0, 4, 28, '#3a3d3f') + R(42, 27, 20.4, 22, '#2b2d2f', 1) + R(40.6, 25.6, 23, 2.4, '#4c5153', 0.6) + R(45, 32, 10, 6.4, '#e98a35', 0.8, 'class="kps-fire"') + each(4, function (i) { return R(47 + i * 2.2, 32, 0.8, 6.4, '#2b2d2f'); }) + R(45, 41, 10, 5, '#3f4345', 0.6) + C(59, 34, 1, BRASS) + C(59, 43, 1, BRASS) + pc('box', 56, 20, 6, 6, { c: '#7f9aa0' }) + C(39.4, 15, 1.7, 'none', 'stroke="' + BRASS + '" stroke-width=".8"') + L('M39 16.6v3M40 16.4v2.6', BRASS, 0.7) +
        R(4, 36, 32, 2.4, '#c99c68', 0.4) + R(6, 38, 2, 11, '#a87b4e') + R(32, 38, 2, 11, '#a87b4e') + each(2, function (j) { return each(8, function (i) { return L('M' + r1(6 + i * 2) + ' ' + (33.6 + j * 1.6) + 'v1', '#aeb8bd', 0.8); }); }) + P('M24 36q0-3.4 5-3.4t5 3.4z', '#d9a45c') + L('M27 34l.6-1.4M29 33.8v-1.4M31 34l-.6-1.4', '#8a5a2c', 0.5) + wheat(16, 26);
    },
    cellar: function (w, h, o) {
      return R(0, 0, w, h, '#dcd8ca') + each(5, function (j) { return R(0, 7 + j * 8.4, w, 0.7, '#c2bdac') + each(9, function (i) { return R(i * 15 + (j % 2 ? 7.5 : 0), 7 + j * 8.4 - 8.4, 0.7, 8.4, '#c2bdac'); }); }) + R(0, h - 6, w, 6, '#a29a88') +
        P('M3 45V30H33V45Z', '#7d6348') + each(3, function (i) { return R(3, 32 + i * 4.6, 30, 0.8, '#5f4a34'); }) + P('M4 31Q8 21 14 24T24 19T32 31Z', '#1f1d20') + each(9, function (i) { return C(8 + (i * 5.3) % 21, 27 - (i * 3) % 5, 1.5, i % 2 ? '#34313a' : '#121114'); }) + L('M27 28L33 9', '#a87b4e', 1.6) + R(31, 5.6, 4, 4, '#8d9aa2', 0.6) +
        pc('bed', 40, 29, 34, 15.6, { c: '#8d9aa2', c2: '#a8553f' }) + R(44, 16, 22, 1.8, '#8a6240') + each(6, function (i) { return R(45 + i * 2.6, 9.6 + (i % 3), 2.1, 6.4 - (i % 3), ['#4f6b8c', '#8c4f4a', '#5d7a56'][i % 3]); }) + at(61, 7, oilLamp(4.6, 9)) +
        R(79, 5, 1.6, 40, '#7b5a38') + R(101, 5, 1.6, 40, '#7b5a38') + jarsOn(81, 14, 19.6, 6, ['#e39a3f', '#e8a94f', '#dd8c35']) + jarsOn(81, 25, 19.6, 6, ['#e8a94f', '#c4573f', '#e39a3f']) + jarsOn(81, 36, 19.6, 6, ['#dd8c35', '#e39a3f', '#8a9a54']) +
        R(107, 7, 17, 38, '#c9b28e', 0.6) + R(109, 9, 13, 36, '#5d4636') + R(111, 12, 9, 12, '#4a372a') + R(111, 28, 9, 13, '#4a372a') + C(120, 27, 0.9, BRASS) + C(115.5, 3, 4.6, '#ff6a4d', op(0.35)) + C(115.5, 3, 1.9, '#ff5a3c') + wheat(54, 5);
    }
  };

  // which: '1938' the little rail hangs by its last splinter; 'now' last Thursday; 'shut' the room nobody
  // has unlocked still has its front on; 'dark' every lamp out
  function house(which, o) {
    o = o || {};
    var s = '', old = which === '1938', shut = which === 'shut', dark = which === 'dark';
    if (o.bg !== false) s += R(0, 0, 360, 262, '#201c29') + each(5, function (i) { return E(180, 120, 250 - i * 26, 170 - i * 18, '#4a3b42', op(0.16)); }) + R(0, 257, 360, 5, '#6d4a31') + R(0, 257, 360, 1.2, '#96704a');
    // chimneys and roofs, slate by slate
    s += each(2, function (k) { var x = k ? 304 : 40; return R(x, 26, 16, 30, '#a55c4a') + each(6, function (j) { return R(x, 29 + j * 4.6, 16, 0.7, '#7e4234') + R(x + (j % 2 ? 5 : 10), 29 + j * 4.6 - 4.6, 0.7, 4.6, '#7e4234'); }) + R(x - 2, 23.6, 20, 3.4, '#c07a62', 0.6) + R(x + 3, 19, 4, 5, '#8a4636') + R(x + 9.4, 19, 4, 5, '#8a4636'); });
    s += P('M1 76L25 42H118V76Z', '#4b5570') + P('M359 76L335 42H242V76Z', '#4b5570');
    s += each(6, function (j) { var y = 47 + j * 5.4, x0 = 25 - (y - 42) * 0.706; return L('M' + r1(x0) + ' ' + r1(y) + 'H118M' + r1(360 - x0) + ' ' + r1(y) + 'H242', '#38405a', 0.9) + each(14, function (i) { var x = 118 - i * 8 - (j % 2 ? 4 : 0); return x < x0 + 2 ? '' : L('M' + r1(x) + ' ' + r1(y) + 'v-5.2M' + r1(360 - x) + ' ' + r1(y) + 'v-5.2', '#3e4763', 0.7); }); }) + L('M25 42H118M242 42H335', '#7d88a6', 1.6) + R(0, 74, 118, 3, '#efe4cb', 0.6) + R(242, 74, 118, 3, '#efe4cb', 0.6);
    s += R(118, 12, 124, 62, CUT) + P('M108 14.6L142 0H218L252 14.6Z', '#56617f') + each(3, function (j) { return L('M' + r1(137 - j * 11.4) + ' ' + r1(2.4 + j * 4.6) + 'H' + r1(223 + j * 11.4), '#404a68', 0.9); }) + R(107, 13, 146, 2.8, '#efe4cb', 0.8);
    // the walls it is cut through: basswood, with the ends of the joists showing
    s += R(10, 74, 340, 128, CUT) + R(212, 196, 138, 62, CUT) + R(10, 202, 202, 56, '#6f4a33') + each(3, function (i) { var x = [15, 81, 147][i], c = '#83593e'; return R(x, 207, 60, 46, c, 1) + R(x, 207, 60, 1.6, sh(c, 0.2), 0.6) + R(x + 4, 212, 52, 36, 'none', 1, 'stroke="#643f2a" stroke-width="1"') + (i === 1 ? '' : R(x + 22, 227, 16, 3, '#5a3724', 1) + R(x + 21, 224.6, 18, 3.4, BRASS, 1.4)); }) +
      R(86, 220, 50, 19, '#d0a850', 1.6) + R(88, 222, 46, 15, 'none', 1, 'stroke="#8c6a26" stroke-width=".7"') + each(4, function (i) { return L('M' + [95, 92, 96, 94][i] + ' ' + r1(225.6 + i * 2.7) + 'h' + [32, 38, 30, 34][i], '#7a5a1e', i ? 0.7 : 1.1); }) + C(89.6, 223.6, 0.7, '#7a5a1e') + C(132.4, 223.6, 0.7, '#7a5a1e') + C(89.6, 235.4, 0.7, '#7a5a1e') + C(132.4, 235.4, 0.7, '#7a5a1e');
    Object.keys(PLACES).forEach(function (id) { var q = PLACES[id]; s += at(q[0], q[1], LITTLE[id](q[2], q[3], { shut: shut || o.door === 'shut', fallen: o.fallen, hang: old, lean: o.lean, clock: o.clock })); });
    s += each(3, function (k) { var a = [[118, 70, 124, 8], [10, 132, 340, 8], [212, 196, 138, 8]][k]; return R(a[0], a[1], a[2], a[3], CUT) + R(a[0], a[1], a[2], 1.2, sh(CUT, 0.3)) + R(a[0], a[1] + a[3] - 1.2, a[2], 1.2, CUTD) + each(Math.floor(a[2] / 11), function (i) { return R(a[0] + 4 + i * 11, a[1] + 2.4, 4.4, 3.4, '#c39d66', 0.4) + C(a[0] + 6.2 + i * 11, a[1] + 4.1, 0.7, '#8d6a3c'); }); }) + R(10, 196, 202, 6, CUT) + R(10, 200.8, 202, 1.4, CUTD);
    // the well of the stairs, between the hall and the landing
    s += R(157, 131.4, 20, 9.2, '#4a3630') + each(3, function (i) { return P('M' + r1(174 - i * 4) + ' ' + r1(141 - i * 3.6) + 'h-6v-3.6h6z', i % 2 ? '#a8794e' : '#9a6c44') + R(167.6 - i * 4, 137 - i * 3.6, 6.8, 1.1, '#cfa274'); }) + L('M178.4 143L163 118', '#5a3826', 1.8);
    // the shut room: its front is still on, with a line of light around the edge
    if (shut) s += R(241, 77, 106, 56, '#ffdf92') + R(242.6, 78.6, 102.8, 52.8, '#ddd0b2') + each(9, function (i) { return R(242.6, 78.6 + i * 5.9, 102.8, 1, '#bfae8a'); }) + each(2, function (k) { var x = k ? 304 : 262; return R(x - 2, 88, 26, 34, '#f1e8d4') + R(x, 90, 10.4, 30, '#6d7f78') + R(x + 11.6, 90, 10.4, 30, '#6d7f78') + each(8, function (i) { return L('M' + (x + 1.4) + ' ' + (93 + i * 3.4) + 'h7.6M' + (x + 13) + ' ' + (93 + i * 3.4) + 'h7.6', '#55655f', 0.8); }); });
    if (dark) s += P('M0 77L25 41H38V22H58V41H117V16H106L142 -1H218L254 16H243V41H302V22H322V41H335L360 77H351V258.5H9V77Z', '#0d1222', op(0.8));
    return s;
  }

  // the people out of the cigar box: the ones of the big house, two and three-quarter inches high
  var DOLL = {
    cornelia: { c: '#8f8b84', c2: '#dcd6c8', skirt: true, legs: '#6f6a78', hair: '#f1eee6', cut: 'bun', specs: true, build: 'slim', collar: '#f4efe2' },
    rosalind: { c: '#4d8a63', skirt: true, hair: '#b4532f', cut: 'bob', build: 'slim', collar: '#f1e6cc' },
    harlan: { c: '#33323a', shirt: '#f3efe4', tie: '#6b2f33', vest: '#4a4752', hair: '#9a9791', beard: 'mustache', build: 'stout', legs: '#2b2a31' },
    everett: { c: '#8a6846', shirt: '#f3efe4', tie: '#5f6b4c', hair: '#c9a56a', legs: '#7a5a3b', build: 'slim' },
    nora: { c: '#7c828c', skirt: true, apron: true, hair: '#8d8b88', cut: 'bun', build: 'stout', collar: '#f4efe2' },
    ezekiel: { c: '#a4483c', apron: '#d3c3a0', hair: '#f1ede4', beard: 'full', legs: '#6a5a48', build: 'slim' },
    philippa: { c: '#8f8579', skirt: true, legs: '#bcd3ea', hair: '#3f2d24', cut: 'curly', build: 'slim', hold: '<g fill="#e4bd98"><rect x="-14.2" y="30.6" width="5" height="2.8" rx="1.3"/><rect x="-8.2" y="30.6" width="5" height="2.8" rx="1.3"/></g><path d="M-8 31h4.4m-.6 0l2.4-1.4m-2.4 1.4l2.2 1.6" fill="none" stroke="#e0719c" stroke-width="1"/>' },
    jude: { c: '#f4f1e8', vest: '#46505c', apron: '#3d4043', skin: '#6e4a34', hair: '#1d1916', specs: true, build: 'slim', legs: '#3a3d42' },
    grieve: { c: '#2f3440', coat: true, shirt: '#f3efe4', tie: '#4a4d57', scarf: '#c3c6c9', hair: '#8f8f90', legs: '#23262e', hold: '<g transform="translate(0 1)"><path d="M-2.4-1q2.4-3 4.8 0" fill="none" stroke="#111" stroke-width="1"/><rect x="-4.6" y="-1" width="9.2" height="6.8" rx="1.4" fill="#17181c"/><rect x="-1" y="-1" width="2" height="2" fill="#c8a04a"/></g>' },
    pike: { c: '#3d557e', coat: true, buttons: 2, belt: true, hair: '#a5a29c', hat: 'wide', hatc: '#5d5f55', band: '#2f3a52', build: 'stout', legs: '#2d3a55', patch: '#e2b64a' },
    you: { c: '#b99a6b', coat: true, belt: '#8a6c42', hair: '#5a4636', hat: 'wide', hatc: '#7a5f3e', band: '#4a3826', legs: '#4a443c', pose: 'hold' },
    boy: { c: '#5b86b0', skirt: 'knee', legs: '#4a5160', stocking: '#e8dcc0', hair: '#c58a3f', build: 'slim', patch: '#7a2f4a', skin: '#eac6a4' },
    cook: { c: '#b98a9c', skirt: true, apron: true, hair: '#6d4a2c', cut: 'bun', build: 'stout', pose: 'hips' },
    grocer: { c: '#6f8a5c', apron: '#d9d2bd', tie: 'bow', shirt: '#f3efe4', hair: '#3f3328', beard: 'mustache', legs: '#4c4a44', pose: 'folded' }
  };
  function person(id) { return Scene && DOLL[id] ? '<g transform="translate(8.6 0) scale(.571)">' + Scene.figure(DOLL[id]) + '</g>' : ''; }

  // ================================================================ STUDY No. 1: THE PANTRY
  function hand(x, y, k, turn, c) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + turn + ') scale(' + k + ')">' + E(0, 0, 3, 3.4, c) + each(4, function (i) { return '<rect x="' + r1(-3.1 + i * 1.65) + '" y="' + r1(-7.4 + Math.abs(i - 1.4) * 0.9) + '" width="1.3" height="5.4" rx=".65" fill="' + c + '"/>'; }) + '<rect x="2.2" y="-3.4" width="1.4" height="4.4" rx=".7" transform="rotate(38 2.4 -1)" fill="' + c + '"/></g>'; }
  function foot(x, y, turn, c, k) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + turn + ') scale(' + (k || 1) + ' ' + r1((k || 1) * 0.62) + ')" opacity=".88">' + E(0, 0, 2.5, 4.4, c) + E(0.2, 7, 2, 2, c) + '</g>'; }
  function pantry() {
    var J = '#5c1f45', W = '#8c6742', y = 172;
    return R(0, 0, 360, 220, '#dfe2cb') + each(31, function (i) { return R(i * 12, 0, 1, y, '#cbcfb3'); }) + R(0, 0, 360, 5, '#b7bb9c') +
      // the floor, in black and red tile
      R(0, y, 360, 48, '#c98f66') + each(3, function (j) { var a = [y, y + 12, y + 28, 220]; return each(20, function (i) { if ((i + j) % 2) return ''; var q = function (x, v) { return r1(180 + (x * 24 - 220) * (1 + (v - y) / 48 * 0.5)) + ' ' + v; }; return P('M' + q(i, a[j]) + 'L' + q(i + 1, a[j]) + 'L' + q(i + 1, a[j + 1]) + 'L' + q(i, a[j + 1]) + 'Z', '#a96d4b'); }); }) + R(0, y - 5, 360, 5, '#a5a98a') +
      // out of the window: four in the afternoon, and a web nobody has gone through
      pc('window', 152, 28, 62, 54, { c: '#f6f1e2', sky: 'day', view: P('M0 44Q16 30 30 40T62 34V54H0Z', '#8fb07c') + C(48, 12, 5, '#fff', op(0.7)) }) +
      L('M152 28L183 50L214 28M152 82L183 50L214 82M183 28V82M152 55H214', '#f7f7f2', 0.8, op(0.95)) + each(4, function (i) { var k = 7 + i * 6.4; return L('M' + r1(183 - k) + ' ' + r1(50 - k * 0.7) + 'Q183 ' + r1(50 - k * 0.72) + ' ' + r1(183 + k) + ' ' + r1(50 - k * 0.7) + 'Q' + r1(183 + k * 0.84) + ' 50 ' + r1(183 + k) + ' ' + r1(50 + k * 0.7) + 'Q183 ' + r1(50 + k * 0.72) + ' ' + r1(183 - k) + ' ' + r1(50 + k * 0.7) + 'Q' + r1(183 - k * 0.84) + ' 50 ' + r1(183 - k) + ' ' + r1(50 - k * 0.7), '#f7f7f2', 0.7, op(0.95)); }) + C(196, 40, 1.8, '#2c2824') + L('M193 38l-2-2M199 38l2-2M193 42l-2 2M199 42l2 2', '#2c2824', 0.6) +
      // the cupboard: jam goes up it, hand over hand
      E(66, 200, 60, 5, '#000', op(0.16)) + R(18, 58, 96, 140, W, 1) + R(12, 56, 108, 5, sh(W, 0.24), 1.4) + R(18, 190, 96, 8, sh(W, -0.24)) + each(2, function (k) { var x = 23 + k * 45; return R(x, 67, 41, 54, sh(W, -0.14), 1) + R(x + 5, 72, 31, 44, sh(W, 0.07), 1) + R(x, 126, 41, 60, sh(W, -0.14), 1) + R(x + 5, 131, 31, 50, sh(W, 0.07), 1) + C(k ? 72 : 60, 97, 2, BRASS) + C(k ? 72 : 60, 154, 2, BRASS); }) +
      hand(107, 150, 1, 18, J) + hand(97, 131, 1, -10, J) + hand(107, 110, 1, 14, J) + hand(96, 90, 1, -8, J) + hand(105, 70, 1, 10, J) + E(98, 58.6, 5, 1.2, J) +
      // the stool, with one jammy print on the seat
      E(155, 204, 26, 4, '#000', op(0.16)) + L('M139 162L134 203M171 162L176 203M146 162L148 199M164 162L162 199', '#6b4a2e', 4) + L('M137 184H173', '#6b4a2e', 3) + R(131, 157, 48, 7, '#a97a49', 3) + foot(158, 159.4, -80, J, 1.5) +
      // the shelf it fell from: a row of jars, a gap, and a ring
      R(220, 118, 34, 4, sh(W, 0.1)) + R(184, 118, 40, 4, sh(W, 0.1)) + L('M188 122v7M250 122v7', sh(W, -0.2), 3) + each(5, function (i) { return i === 2 ? E(217, 117.6, 5, 1.2, J, op(0.6)) : at(188 + i * 13, 98, R(0, 3, 10, 17, '#7a2f5c', 2) + R(0.6, 0, 8.8, 4, '#d9d2bd', 1) + R(1.6, 9, 6.8, 6, '#f7f1e2', 0.5)); }) +
      // the jam, and the way it went
      E(222, 203, 19, 5.4, J) + E(234, 207, 9, 3, J) + E(207, 199, 6, 2, J) + P('M214 199l7-9 5 8zM228 202l9-6-2 8zM219 204l-6 5 8 0z', '#cfe0df', op(0.92)) + P('M224 194q5-5 9 0l-2 5z', '#cfe0df', op(0.8)) + R(238, 203, 8, 3, '#d9d2bd', 1, 'transform="rotate(14 242 204)"') +
      foot(200, 212, -84, J, 1.6) + foot(189, 204, -94, J, 1.6) + foot(178, 212, -84, J, 1.6) +
      C(237, 44, 11, '#6b4a2e') + C(237, 44, 9, '#f7f1e2') + each(12, function (i) { var a = i * Math.PI / 6; return L('M' + r1(237 + Math.sin(a) * 7.8) + ' ' + r1(44 - Math.cos(a) * 7.8) + 'L' + r1(237 + Math.sin(a) * 6.6) + ' ' + r1(44 - Math.cos(a) * 6.6), '#4a4033', i % 3 ? 0.5 : 1); }) + L('M237 44V37.4', '#26201a', 1) + L('M237 44L241 46.4', '#26201a', 1.5) +
      // the kitchen door: it is open inward, and there are shoes behind it
      R(255, 60, 50, 138, '#c9b28a', 1) + R(258, 64, 44, 133, '#1f1b18') + E(271, 198.4, 5.4, 2.6, '#1a1614') + E(284, 198.4, 5.4, 2.6, '#1a1614') + R(258, 64, 44, 131, '#7c9284') + R(263, 70, 14, 48, '#6b8073', 1) + R(283, 70, 14, 48, '#6b8073', 1) + R(263, 126, 14, 60, '#6b8073', 1) + R(283, 126, 14, 60, '#6b8073', 1) + C(262, 132, 2.2, BRASS) + E(271, 198.8, 4.6, 1.9, '#2f2825') + E(284, 198.8, 4.6, 1.9, '#2f2825') + R(266, 193.6, 23, 1.6, '#000', 0, op(0.25)) +
      // the back door stands open: a step, a crate, a cap
      R(309, 88, 51, 110, '#c9b28a', 1) + R(313, 92, 47, 94, '#a9cfe4') + P('M313 150Q328 138 344 146T360 142V186H313Z', '#8fb07c') + C(346, 106, 6, '#fff', op(0.8)) + C(338, 109, 4.4, '#fff', op(0.8)) + R(311, 184, 49, 14, '#b5ab98') + R(311, 184, 49, 3, '#d6cdb9') + R(311, 198, 49, 22, '#8c8271', 0, op(0.4)) +
      at(337, 169, Scene ? Scene.PIECES.crate(20, 15, { c: '#b08a54' }) : '') + C(341, 168, 2.4, '#b9483c') + C(346, 167.4, 2.6, '#c9554a') + C(351, 168, 2.4, '#8fa54a') + P('M340 166.4q.4-6 7.4-6t7.6 5.6l5 .6q-1 1.8-5.4 1.2z', '#5a5f52');
  }

  // ================================================================ A NEWSPAPER THE SIZE OF A STAMP
  // Nine narrow columns. The glass is three times and shows a disk some 38 across, so a line is 38 wide.
  var NEWS = {
    0: ['H:LOST, FOUND', 'LOST. One glove, left.', 'Finder may as well', 'have the other.', '', 'FOUND. One glove,', 'left. It is not that', 'one.', '', 'LOST. A good name.', 'Apply C. Dunphy.', '', 'FOR SALE. Piano. Has', 'never been played', 'well.', '', 'WANTED. Boy, to be', 'useful. Must have', 'been one before.', '', 'NOTICE. I am not the', 'Tuttle who.', '', 'H:WEATHER', 'More of it.'],
    1: ['H:DIED IN', 'H:A FALL', '', 'Miss Rosalind Thrale,', 'thirty-six, of', 'Larkspur House, only', 'last night, of a fall', 'on the stairs.', 'The hour is known.', 'She struck the clock', 'in the hall. It says', 'A quarter to eleven.', 'Certified by', 'Dr. L. Grieve.', 'Miss Cornelia Thrale', 'is in Boston, and has', 'been sent for.', 'Friends will kindly', 'not call.'],
    2: ['H:HOG AT', 'H:LARGE', '', 'A hog, thought to be', 'Mr. Alder’s, was in', 'the Methodist church', 'on Wednesday for the', 'whole of the sermon.', 'It is said to have', 'been attentive.', '', 'H:BRIDGE', 'The bridge will be', 'mended. This was', 'also said last year.', '', 'H:A CORRECTION', 'Mrs. Ames did not', 'faint. She sat down.'],
    4: ['H:TWO HUNDRED', 'H:AT GRANGE', 'H:SUPPER', '', 'The harvest supper was', 'the best attended yet.', 'Mr. Harlan Thrale', 'spoke at nine,', 'on Thrift.', 'He was heard with', 'patience, and there', 'was pie. All evening', 'he spoke of economy.', '', 'He begged pardon for', 'coming late:', 'a flat tire.', 'He sat over a second', 'piece till a quarter', 'to eleven, and was', 'warmly thanked for it.', '', 'Chairs: Mr. E. Marsh.'],
    6: ['H:SCHOOL', 'Hartford Street has', 'measles. The holiday', 'is not to be counted', 'as a holiday.', '', 'H:RADIO', 'There is a play on', 'Sunday. Our readers', 'are advised that it', 'is only a play.', '', 'H:MR. TIBBETS', 'The telegraph is open', 'till nine. Mr. Tibbets', 'asks that nobody lean', 'on the counter and', 'read other people’s.', '', 'H:CATS', 'There are too many.'],
    8: ['H:THE BANK', 'Alder Falls Savings', 'is perfectly sound.', 'It has been perfectly', 'sound since 1933. Mr.', 'Thrale says that he', 'does not know why', 'people ask.', '', 'H:COAL', 'Is up.', '', 'H:EVENING', 'H:PRAYER', 'Thursdays, at seven.', 'Mr. Marsh will ring.', '', 'H:RECIPE', 'Mutton, cold. Take', 'the mutton.']
  };
  function news() {
    var s = R(0, 0, 360, 250, '#d8c79c') + R(4, 4, 352, 242, '#efe4c4', 1) + each(60, function (i) { return C((i * 53) % 350 + 5, (i * 37) % 240 + 5, 0.9 + (i % 3) * 0.6, '#dccb9f', op(0.6)); }) + L('M180 4V246M4 125H356', '#d3c091', 1.2);
    s += T(180, 24, 19, '#2b241a', 'The Alder Falls Sentinel', { b: 1, len: 236 }) + L('M10 30H350M10 37.4H350', '#2b241a', 0.8) + T(12, 35.6, 4.2, '#2b241a', 'Vol. XXXI', { a: 'start' }) + T(180, 35.6, 4.6, '#2b241a', 'ALDER FALLS, SATURDAY, OCTOBER 15, 1938') + T(348, 35.6, 4.2, '#2b241a', 'Two cents', { a: 'end' });
    for (var c = 0; c < 9; c++) {
      var x = 11 + c * 38 + 17, y = 47;
      if (c) s += L('M' + (10 + c * 38) + ' 42V242', '#8d7f60', 0.4);
      if (NEWS[c]) NEWS[c].forEach(function (t) {
        if (!t) { y += 2.4; s += L('M' + (x - 6) + ' ' + r1(y - 2) + 'h12', '#6b5f46', 0.4); y += 3.4; return; }
        if (t.slice(0, 2) === 'H:') { s += T(x, y + 1.4, 5, '#241d14', t.slice(2), { b: 1, len: t.length > 10 ? 34 : 0 }); y += 6.4; return; }
        s += T(x - 17, y, 3.5, '#3a3122', t, { a: 'start' }); y += 4.9;
      });
      // the rest is what newspapers are mostly made of
      var g = rnd(c * 7 + 3);
      if (!NEWS[c]) { s += R(x - 15, 43, 30, 4, '#5a4f3a') + R(x - 12, 49, 24, 2.6, '#7a6d52'); y = 56; }
      if (c === 5) { s += R(x - 17, 56, 34, 40, '#8d8169') + R(x - 16, 57, 32, 38, '#b9ad90') + C(x, 70, 6, '#6b604a') + P('M' + (x - 11) + ' 95Q' + (x - 9) + ' 79 ' + x + ' 79T' + (x + 11) + ' 95Z', '#5a503c') + R(x - 13, 98, 26, 1.6, '#7a6d52'); y = 104; }
      for (var n = 0; y < 238; y += 3.2, n++) s += n % 11 === 9 ? '' : R(x - 17, y, 34 * (n % 11 === 8 ? 0.4 + g() * 0.4 : 0.94 + g() * 0.06), 1.4, '#a4977a');
    }
    return s;
  }

  // ================================================================ WHERE THE LARKSPURS DON'T MEET
  // The pattern, printed by a machine: a tall one, a short one, a middling one, over and over; and one
  // tallest, by the corner, that she used to find her place.
  var PATTERN = (function () {
    var out = [{ x: 62, y: 150, h: 108, c: 0, tall: 1 }], i, j;
    for (j = 0; j < 3; j++) for (i = 0; i < 10; i++) {
      var x = 44 + i * 30 + (j % 2 ? 15 : 0), y = 88 + j * 66;
      if (x > 324 || (Math.abs(x - 62) < 22 && y < 160)) continue;
      out.push({ x: x, y: y, h: [58, 38, 48][(i + j) % 3], c: (i + j * 2) % 3 });
    }
    return out;
  })();
  var STRIP = [188, 262]; // the four strips that were hung half an inch out
  function wall() {
    var s = R(0, 0, 340, 250, '#eceee6') + each(10, function (i) { return R(22 + i * 37, 14, 0.7, 212, '#dcdfd2'); });
    s += PATTERN.map(function (q) { return lark(q.x, q.y + (q.x > STRIP[0] && q.x < STRIP[1] ? 9 : 0), q.h, LARK[q.c], { fat: q.tall ? 1.5 : 1.15, step: 5.4, sw: 1.2 }); }).join('');
    return s + R(0, 0, 340, 14, '#f6f1e2') + R(0, 12, 340, 2.4, '#cdbf9c') + R(0, 226, 340, 24, '#8a6444') + R(0, 226, 340, 3, '#a87d55') + R(0, 14, 22, 212, '#d9cda9') + R(19.4, 14, 2.6, 212, '#b5a679') + L('M190 240q3-4 6 0t6 0', '#5a3d28', 1) + E(182, 80, 200, 110, '#fff2c8', op(0.16));
  }
  function wallTop() {
    var c = '#c23a34';
    return L('M22 226V14H318M22 226H318', c, 1.4) + PATTERN.map(function (q) { return q.x > 312 ? '' : lark(q.x, q.y, q.h, c, { fat: q.tall ? 1.5 : 1.15, step: 5.4, line: c }); }).join('');
  }
  function wallDoor() {
    var a = STRIP[0], b = STRIP[1];
    return R(a, 40, b - a, 186, '#2a1b14', 0, op(0.14)) + L('M' + a + ' 226V40H' + b + 'V226', '#2a1b14', 3.4) + L('M' + a + ' 226V40H' + b + 'V226', '#ffd98a', 1.2) + C(b - 12, 136, 8, '#ffe9ae', op(0.7)) + C(b - 12, 134.4, 2.4, '#1c120d') + P('M' + (b - 13) + ' 135h2l1.4 6h-4.8z', '#1c120d');
  }

  // ================================================================ ONE PICTURE EVERY FIVE MINUTES
  // The front of the model at its full size, her watch in one corner, the box of figures in the other.
  var REEL = { dx: 4, dy: 8 }; // where the house stands in the frame
  function oldHand(x, y, turn, hold) { // a small old hand, from the cuff of a gray cardigan, with tweezers
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + turn + ')">' + P('M-13 96Q-15 50-9 34H9Q15 50 14 96Z', '#8f8b84') + R(-10, 28, 20, 8, '#b5b0a6', 3) + P('M-8 30Q-10 16-5 10Q-2 4 3 6Q9 9 9 18Q9 26 7 30Z', '#e6cbb0') + L('M-4 12Q-5 4-1 -3M1 8Q1 0 3 -6M5 11Q7 4 7 -2', '#e6cbb0', 4.4) + L('M-6 20Q-11 14-8 6', '#e6cbb0', 4.2) + L('M-3 14l4 3M2 12l4 4', '#c9a98a', 0.8) + L('M0 2L4 -20M4 -1L6 -20', '#6f7a80', 1.3) + (hold ? '<g transform="translate(5 -22)">' + hold + '</g>' : '') + '</g>';
  }
  function figureBox(gone) { // two rows of hollows, six and five, and somebody in each
    var ids = ['pike', 'nora', 'ezekiel', 'everett', 'philippa', 'jude', 'harlan', 'rosalind', 'you', 'cornelia', 'grieve'];
    return R(-3, -5, 98, 62, '#5a3a24', 2) + R(-3, -5, 98, 4, '#7d5638', 1) + R(1, 1, 90, 52, '#caa876') + ids.map(function (id, i) {
      var low = i > 5, cw = low ? 18 : 15, x = 2 + (low ? i - 6 : i) * cw, y = low ? 28 : 2, m = x + (cw - 2) / 2;
      return R(x, y, cw - 2, 24, '#6b6460', 2) + (gone && id === 'grieve' ? E(m, y + 5.6, 2.6, 3, '#3a3532') + R(m - 3.6, y + 8, 7.2, 14.4, '#3a3532', 2.4) + R(m + 4, y + 13.4, 3.6, 4, '#3a3532', 0.6) : '<g transform="translate(' + r1(m - 9.8) + ' ' + r1(y + 0.6) + ') scale(.49)">' + person(id) + '</g>');
    }).join('');
  }
  var HANDS = [[208, 164, 8], [236, 160, -6], [152, 110, 10], [84, 112, -8], [196, 60, 8], [122, 162, 6], [66, 176, 8], [158, 204, 4]];
  function reel(i) {
    var j = i >= 8, dx = REEL.dx + (j ? 9 : 0), dy = REEL.dy + (j ? 5 : 0), fire = Math.max(0, i - 8), s = '';
    s += R(0, 0, 360, 220, '#241f22') + each(4, function (k) { return E(180, 100, 230 - k * 30, 150 - k * 22, '#5a4c46', op(0.2)); });
    if (fire) s += E(250, 20, 60 + fire * 26, 40 + fire * 12, '#ffb45e', op(r1(0.1 + fire * 0.05)));
    s += '<g transform="translate(' + dx + ' ' + dy + ')' + (j ? ' rotate(1.4 180 130)' : '') + '">' + house('now', { bg: false, door: 'shut', lean: Math.max(0, Math.min(3, i - 10)) }) +
      // firelight, on the slates of the little tower
      (fire ? P('M180 0H218L252 14.6H180Z', '#ff9d3f', op(r1(Math.min(0.9, 0.3 + fire * 0.13)))) + P('M142 0H180V14.6H108Z', '#ffb45e', op(r1(0.08 + fire * 0.09))) + P('M242 42H335L359 76H242Z', '#ff9d3f', op(r1(0.1 + fire * 0.1))) + R(236, 14, 6, 60, '#ffb45e', 0, op(r1(0.2 + fire * 0.1))) : '');
    // five past seven: in the looking-glass on the little washstand, a hand that isn't hers
    if (i === 7) s += at(100.4, 88, R(0, 0, 15, 21.4, '#7d8a92', 1.6) + P('M15 21V11.4L10.4 8.6L6.6 16.4L15 21.4Z', '#191b22') + P('M10.8 8.2L6.6 16.8L4.7 15.8L8.9 7.2Z', '#ffffff') + P('M8.9 7.4C7 5.8 5.4 5.6 4.4 6L1 7.4L1.4 8.5L4.2 8L0.6 10L1.1 11L4.6 9.8L1 12.2L1.6 13.2L5 11.6L2.2 14L2.9 14.8L5.4 13.9L6 14.4Z', '#f6d5b4') + R(1.9, 11.5, 1.8, 1.1, '#ffcf3a', 0.4, 'transform="rotate(-32 2.8 12)"') + R(-1.8, -1.8, 18.6, 25, 'none', 2.2, 'stroke="#ffeeb8" stroke-width="1"'));
    s += '</g>';
    if (i <= 7) s += oldHand(HANDS[i][0], HANDS[i][1], HANDS[i][2], i === 7 ? L('M-2 0L2 -9', '#d9b878', 1.6) : i === 6 ? '' : '');
    s += at(250, 160, figureBox(i >= 10));
    // her watch, open on its easel: a clock in the picture
    var min = 390 + i * 5, a = (min % 60) * Math.PI / 30, b = (min / 60) * Math.PI / 6;
    s += L('M20 216L30 188M52 216L42 188M36 216V196', '#7a5638', 3) + C(36, 188, 24, '#8f9aa0') + C(36, 188, 21, '#fbf7ea') + C(36, 162, 3.4, '#8f9aa0') + each(12, function (n) { var t = n * Math.PI / 6; return L('M' + r1(36 + Math.sin(t) * 19) + ' ' + r1(188 - Math.cos(t) * 19) + 'L' + r1(36 + Math.sin(t) * 16) + ' ' + r1(188 - Math.cos(t) * 16), '#3a332a', n % 3 ? 0.8 : 1.8); }) + L('M36 188L' + r1(36 + Math.sin(b) * 10) + ' ' + r1(188 - Math.cos(b) * 10), '#1f1a16', 2.6) + L('M36 188L' + r1(36 + Math.sin(a) * 16) + ' ' + r1(188 - Math.cos(a) * 16), '#1f1a16', 1.6) + C(36, 188, 1.8, '#1f1a16');
    // it is a film: brown, scratched, and darker at the edges
    s += R(0, 0, 360, 220, '#8a7352', 0, op(0.34)) + R(0, 0, 360, 9, '#000', 0, op(0.25)) + R(0, 211, 360, 9, '#000', 0, op(0.25)) + L('M' + (40 + (i * 67) % 300) + ' 0v220', '#f4ead0', 0.6, op(0.4)) + each(5, function (n) { return C((i * 91 + n * 73) % 360, (i * 47 + n * 59) % 220, 0.8, '#f4ead0', op(0.6)); });
    return s;
  }

  // ================================================================ THE BIG HOUSE
  // Every room below is 360 x 200. A piece may carry `model`: how that piece looks in the photograph of the
  // little room, where the model and the house don't agree. It is only read by room(), further down.

  // black tile and white tile, going away
  function checker(h, dark, k) {
    var ys = [0, 0.15, 0.36, 0.64, 1].map(function (v) { return v * h; }), s = '', i, j, q = function (x, v) { return r1(180 + (x * 30 - 180) * (1 + v / h * 0.7)) + ' ' + r1(v); };
    for (j = 0; j < 4; j++) for (i = -14; i < 26; i++) if ((i + j) % 2 === 0) s += P('M' + q(i, ys[j]) + 'L' + q(i + 1, ys[j]) + 'L' + q(i + 1, ys[j + 1]) + 'L' + q(i, ys[j + 1]) + 'Z', dark, k ? op(k) : '');
    return s;
  }
  // a photograph of the little room, to hold up against the big one
  function print(key) {
    var q = PLACES[key], k = Math.min(30 / q[2], 21 / q[3]), w = q[2] * k, h = q[3] * k;
    return '<g transform="rotate(-7 18 14)">' + R(1.6, 2.4, w + 6, h + 7, '#000', 1, op(0.28)) + R(0, 0, w + 6, h + 7, '#fbf6e8', 1) + '<g transform="translate(3 3) scale(' + Math.round(k * 1000) / 1000 + ')">' + LITTLE[key](q[2], q[3], { shut: true, lean: 0 }) + '</g>' + R(3, 3, w, h, '#a5865a', 0, op(0.18)) + '</g>';
  }
  // the photograph of the little room, held up against the wall of the big one until it has been compared
  function photo(id, key, x, y, cond) { return ['svg', x, y, 36, 30, { id: id, if: 'ch>=1 ' + cond, svg: print(key) }]; }
  // one of her cards, with a corner showing
  function card(id, x, y, t) { return ['svg', x, y, 13, 9, { id: id, if: '!' + id.replace('card_', 'k_'), turn: t || 0, svg: R(0.6, 0.8, 13, 9, '#000', 0.6, op(0.3)) + R(0, 0, 13, 9, '#fdf9ec', 0.6) + L('M2 2.6h9M2 4.6h7.4M2 6.6h8.2', '#5d6f96', 0.7) }]; }
  function railing(w, h, o) { // a mahogany rail with turned balusters; three of them were put in later
    var c = o.c || '#6d3a26', n = Math.round(w / 11), gap = o.gap, s = R(0, h - 5, gap ? w * 0.34 : w, 5, sh(c, -0.1)) + (gap ? R(w * 0.66, h - 5, w * 0.34, 5, sh(c, -0.1)) : '');
    for (var i = 1; i < n; i++) {
      var x = i * w / n, k = o.light && i >= o.light[0] && i <= o.light[1] ? sh(c, 0.17) : c;
      if (gap && x > w * 0.33 && x < w * 0.67) continue;
      s += R(x - 1.3, 5, 2.6, h - 9, k) + E(x, h * 0.34, 3.3, h * 0.13, k) + E(x, h * 0.66, 2.6, h * 0.1, k) + R(x - 2.6, h * 0.5, 5.2, 2, k) + R(x - 2.2, h - 9, 4.4, 4, k) + L('M' + r1(x - 1.2) + ' ' + r1(h * 0.28) + 'v' + r1(h * 0.12), sh(k, 0.4), 0.8, op(0.6));
    }
    s += gap ? P('M0 0H' + r1(w * 0.34) + 'l10 3.4-7 .4 6 3.2-9-1.4H0Z', sh(c, 0.16)) + P('M' + w + ' 0H' + r1(w * 0.66) + 'l-9 2.6 6 .8-8 3.6 11-2H' + w + 'Z', sh(c, 0.16)) + L('M' + r1(w * 0.345) + ' 4l7-1M' + r1(w * 0.655) + ' 4l-7 1.6', '#e8b48a', 0.9) : R(0, 0, w, 6, sh(c, 0.16), 2.4) + R(2, 1.1, w - 4, 1.1, sh(c, 0.5), 0.5, op(0.6));
    return s + each(2, function (k) { var x = k ? w - 7 : -1; return R(x, -4, 8, h + 4, sh(c, 0.06), 1) + C(x + 4, -6.4, 4.4, sh(c, 0.18)); });
  }
  // the green dress, sponged and pressed, for coming downstairs in
  function dress(w, h) {
    var c = '#3f8a5c';
    return L('M' + r1(w * 0.5) + ' 0q4-5 4 0t-4 3.4L' + r1(w * 0.28) + ' ' + r1(h * 0.09) + 'M' + r1(w * 0.5) + ' 3.4L' + r1(w * 0.72) + ' ' + r1(h * 0.09), '#b99a68', 1.4) + P('M' + r1(w * 0.3) + ' ' + r1(h * 0.08) + 'Q' + r1(w * 0.5) + ' ' + r1(h * 0.15) + ' ' + r1(w * 0.7) + ' ' + r1(h * 0.08) + 'L' + r1(w * 0.86) + ' ' + r1(h * 0.24) + 'L' + r1(w * 0.72) + ' ' + r1(h * 0.28) + 'L' + r1(w * 0.68) + ' ' + r1(h * 0.42) + 'L' + w + ' ' + r1(h * 0.94) + 'Q' + r1(w * 0.5) + ' ' + r1(h * 1.05) + ' 0 ' + r1(h * 0.94) + 'L' + r1(w * 0.32) + ' ' + r1(h * 0.42) + 'L' + r1(w * 0.28) + ' ' + r1(h * 0.28) + 'L' + r1(w * 0.14) + ' ' + r1(h * 0.24) + 'Z', c) +
      L('M' + r1(w * 0.42) + ' ' + r1(h * 0.46) + 'L' + r1(w * 0.26) + ' ' + r1(h * 0.95) + 'M' + r1(w * 0.5) + ' ' + r1(h * 0.46) + 'V' + r1(h * 0.98) + 'M' + r1(w * 0.58) + ' ' + r1(h * 0.46) + 'L' + r1(w * 0.76) + ' ' + r1(h * 0.95), sh(c, -0.22), 1) + R(w * 0.31, h * 0.4, w * 0.38, h * 0.035, sh(c, 0.35), 0.6) + P('M' + r1(w * 0.36) + ' ' + r1(h * 0.09) + 'Q' + r1(w * 0.5) + ' ' + r1(h * 0.2) + ' ' + r1(w * 0.64) + ' ' + r1(h * 0.09) + 'Q' + r1(w * 0.5) + ' ' + r1(h * 0.14) + ' ' + r1(w * 0.36) + ' ' + r1(h * 0.09) + 'Z', '#f1e6cc');
  }
  function shutters(w, h, open) {
    var leaf = function (x, ww) { return R(x, 0, ww, h, '#e6e0cd', 0.6) + each(Math.floor((h - 6) / 5), function (i) { return R(x + 2.4, 3.4 + i * 5, ww - 4.8, 3, '#cfc8b2', 0.5) + R(x + 2.4, 5.6 + i * 5, ww - 4.8, 0.9, '#aaa38c'); }); };
    return R(-5, -5, w + 10, h + 10, '#efe9d8', 1) + (open ? '' : R(0, 0, w, h, '#1d1f22')) + (open ? leaf(-w * 0.3, w * 0.28) + leaf(w * 1.02, w * 0.28) : leaf(0, w / 2 - 0.6) + leaf(w / 2 + 0.6, w / 2 - 0.6) + each(3, function (i) { return C(3 + (i * 17) % w, 4 + i * h * 0.4, 0.9, '#5a564a'); })) + R(-8, h + 5, w + 16, 4, '#e0d8c2', 1);
  }
  function webCorner(w, flip) { return (flip ? '<g transform="translate(' + w + ' 0) scale(-1 1)">' : '<g>') + L('M0 0L' + w + ' ' + r1(w * 0.3) + 'M0 0L' + r1(w * 0.72) + ' ' + r1(w * 0.72) + 'M0 0L' + r1(w * 0.26) + ' ' + w, '#fff', 0.6, op(0.5)) + each(4, function (i) { var k = (i + 1) * w * 0.22; return L('M' + r1(k) + ' 0Q' + r1(k * 0.9) + ' ' + r1(k * 0.36) + ' ' + r1(k * 0.7) + ' ' + r1(k * 0.7) + 'Q' + r1(k * 0.34) + ' ' + r1(k * 0.9) + ' 0 ' + r1(k), '#fff', 0.6, op(0.5)); }) + '</g>'; }
  // the ledgers: one a year, all alike, with the years in gold
  function ledgers(w, h, gap) {
    var n = 6, rh = (h - 4) / n;
    return E(w / 2, h, w * 0.52, 3, '#000', op(0.18)) + R(0, 0, w, h, '#4d3322', 1) + R(-3, 0, w + 6, 5, '#65452f', 1) + each(n, function (j) {
      var y = 6 + j * rh, k = Math.floor((w - 8) / 6.4);
      var p = (w - 8.4) / k;
      return R(4, y, w - 8, rh - 4, '#22160f') + each(k, function (i) { if (gap && j === 3 && i === 6) return ''; var c = ['#7f3b31', '#7f3b31', '#6f3329', '#8a4436'][(i * 3 + j) % 4], x = 4.4 + i * p; return R(x, y + 1.6, p - 0.8, rh - 5.6, c) + R(x, y + 4, p - 0.8, 1, '#d2a950') + R(x, y + rh - 9, p - 0.8, 1, '#d2a950') + R(x + 1.6, y + rh * 0.4, p - 4, 1.8, '#d2a950', 0, op(0.85)); });
    });
  }
  // the clothes horse of a hall table: a brass tray for cards
  function trayTable(w, h) { return E(w / 2, h, w * 0.5, 2.6, '#000', op(0.18)) + R(3, 8, 4, h - 8, '#4f3021') + R(w - 7, 8, 4, h - 8, '#4f3021') + R(0, 5, w, 7, '#6b4330', 1) + R(-2, 3, w + 4, 3, '#83573f', 1) + E(w / 2, 2.4, w * 0.3, 2.6, BRASS) + E(w / 2, 1.8, w * 0.24, 1.8, sh(BRASS, 0.3)) + R(w * 0.38, -0.6, 9, 2.4, '#fdf8ea', 0.3, 'transform="rotate(-8 ' + r1(w * 0.5) + ' 0)"') + R(w * 0.48, 0, 9, 2.2, '#f3ecd8', 0.3, 'transform="rotate(12 ' + r1(w * 0.5) + ' 0)"'); }
  function umbrellaStand(w, h) { return E(w / 2, h, w * 0.6, 2, '#000', op(0.18)) + L('M' + r1(w * 0.5) + ' ' + r1(h * 0.5) + 'L' + r1(w * 0.78) + ' ' + r1(h * 0.02) + 'q3-6 6-1', '#5a3a26', 2) + P('M' + r1(w * 0.42) + ' ' + r1(h * 0.62) + 'L' + r1(w * 0.68) + ' ' + r1(h * 0.18) + 'l5 3L' + r1(w * 0.66) + ' ' + r1(h * 0.64) + 'Z', '#23242b') + R(w * 0.86, h * 0.1, 8, 5, '#f3e6c0', 0.6, 'transform="rotate(20 ' + r1(w) + ' ' + r1(h * 0.1) + ')"') + P('M0 ' + r1(h * 0.44) + 'H' + w + 'L' + r1(w * 0.9) + ' ' + h + 'H' + r1(w * 0.1) + 'Z', '#a9803a') + R(0, h * 0.44, w, 2.4, '#d6b061') + R(w * 0.08, h * 0.74, w * 0.84, 1.6, '#d6b061'); }

  // the upstairs passage, looking north: the walls come toward you, and both of them are flowers
  function wallX(s, side) { return 180 + side * 52 * s; }
  function wallY(s, f) { return 84 + s * (-44 + 92 * f); } // f: 0 the ceiling, 1 the floor
  function quad(s0, s1, f0, f1, side, c, more) { return P('M' + r1(wallX(s0, side)) + ' ' + r1(wallY(s0, f0)) + 'L' + r1(wallX(s1, side)) + ' ' + r1(wallY(s1, f0)) + 'V' + r1(wallY(s1, f1)) + 'L' + r1(wallX(s0, side)) + ' ' + r1(wallY(s0, f1)) + 'Z', c, more); }
  function flowersOn(side) {
    var s = '', n = 0;
    for (var i = 11; i >= 0; i--) { // the near ones last
      var z = 1 / (1 - (11 - i) * 0.0632), x = wallX(z, side); if (x < -14 || x > 374) continue;
      for (var j = 0; j < 3; j++, n++) { var f = [0.36, 0.66, 0.955][j] - ((11 - i) % 2 ? 0.05 : 0); s += '<g transform="translate(' + r1(x) + ' ' + r1(wallY(z, f)) + ') scale(' + Math.round(z * 62) / 100 + ' ' + Math.round(z * 100) / 100 + ')">' + lark(0, 0, [27, 21, 25][(i + j) % 3], LARK[(i + j * 2) % 3], { fat: 1, step: 4.4, sw: 0.8 }) + '</g>'; }
    }
    return s;
  }
  function corridor() {
    var paper = '#e8ebe4';
    return P('M80.7 0L128 40H232L279.3 0Z', '#efe8d6') + P('M80.7 0L128 40V132L54.3 200H0V0Z', paper) + P('M279.3 0L232 40V132L305.7 200H360V0Z', sh(paper, -0.04)) + R(128, 40, 104, 92, sh(paper, -0.02)) +
      each(8, function (i) { return lark(136 + i * 13, 78 + (i % 2) * 5, [30, 23, 27][i % 3], LARK[i % 3], { fat: 0.95, step: 4.4 }) + lark(142 + i * 13, 122 - (i % 2) * 5, [26, 31, 22][i % 3], LARK[(i + 1) % 3], { fat: 0.95, step: 4.4 }); }) + flowersOn(-1) + flowersOn(1) +
      // cornice and baseboard
      P('M80.7 0L128 40H232L279.3 0H284L233 43H127L76 0Z', '#cdbf9c') + P('M54.3 200L128 132V126L40 200Z', '#f4efe0') + P('M305.7 200L232 132V126L320 200Z', '#f4efe0') + R(128, 126, 104, 6, '#e8e2cf') +
      // the floor, and a strip of carpet that has been turned to hide the worn side
      P('M54.3 200L128 132H232L305.7 200Z', '#8f6d4c') + each(7, function (i) { return L('M' + r1(128 + i * 17.3) + ' 132L' + r1(54.3 + i * 41.9) + ' 200', '#765839', 0.9); }) + P('M106 200L153 132H207L254 200Z', '#7a3b46') + P('M114 200L157 132H161L121 200ZM246 200L203 132H199L239 200Z', '#b98a52');
  }
  function passageDoor(s0, s1, side, c, o) { // a door seen along the wall
    o = o || {};
    if (o.open) return quad(s0 - 0.05, s1 + 0.08, 0.15, 1, side, '#f0e9d6') + quad(s0, s1, 0.18, 1, side, '#14100f') + quad(s0 + (s1 - s0) * 0.1, s1, 0.72, 1, side, '#2a221d') + quad(s0, s0 + (s1 - s0) * 0.16, 0.18, 1, side, c);
    return quad(s0 - 0.05, s1 + 0.08, 0.15, 1, side, o.frame || '#f0e9d6') + quad(s0, s1, 0.18, 1, side, c) + quad(s0 + (s1 - s0) * 0.16, s0 + (s1 - s0) * 0.44, 0.24, 0.52, side, sh(c, -0.16)) + quad(s0 + (s1 - s0) * 0.56, s0 + (s1 - s0) * 0.86, 0.24, 0.52, side, sh(c, -0.16)) + quad(s0 + (s1 - s0) * 0.16, s0 + (s1 - s0) * 0.44, 0.6, 0.92, side, sh(c, -0.16)) + quad(s0 + (s1 - s0) * 0.56, s0 + (s1 - s0) * 0.86, 0.6, 0.92, side, sh(c, -0.16)) + C(wallX(s0 + (s1 - s0) * 0.12, side), wallY(s0 + (s1 - s0) * 0.12, 0.56), 2.4, BRASS);
  }

  // what she sees of the garden at night, and what it sees of her
  function gardenGlass() {
    return R(0, 0, 360, 136, '#0f1c2b') + each(26, function (i) { return C((i * 47) % 360, (i * 23) % 60, 0.5 + (i % 3) * 0.3, '#fff', op(0.7)); }) + C(150, 26, 9, '#e9edd8', op(0.9)) + C(154, 23, 8, '#0f1c2b', op(0.75)) + P('M0 96Q30 70 62 86T122 80T190 92T262 78T360 94V136H0Z', '#14302c') + P('M0 112Q80 100 180 108T360 106V136H0Z', '#1b3f34') + each(5, function (i) { return L('M' + (86 + i * 9) + ' 118v-16', '#6a5a44', 1); });
  }
  function mullions(x, w, y, h, n) { return each(n + 1, function (i) { return R(x + i * w / n - 1.6, y, 3.2, h, '#dfe5d6'); }) + R(x, y, w, 3.4, '#dfe5d6') + R(x, y + h * 0.3, w, 2.4, '#dfe5d6') + R(x, y + h * 0.66, w, 2.4, '#dfe5d6'); }
  function deadFern(w, h) { return E(w / 2, h, w * 0.4, 2.4, '#000', op(0.18)) + P('M' + r1(w * 0.26) + ' ' + r1(h * 0.62) + 'H' + r1(w * 0.74) + 'L' + r1(w * 0.66) + ' ' + h + 'H' + r1(w * 0.34) + 'Z', '#a8623e') + R(w * 0.23, h * 0.58, w * 0.54, h * 0.08, '#bb7550', 1) + each(9, function (i) { var a = -1.5 + i * 0.375, x = Math.sin(a) * w * 0.5, y = -Math.cos(a) * h * 0.5; return L('M' + r1(w / 2) + ' ' + r1(h * 0.6) + 'q' + r1(x * 0.5) + ' ' + r1(y * 1.1) + ' ' + r1(x) + ' ' + r1(y * 0.4 + h * 0.06), i % 2 ? '#9a8450' : '#7f6c40', 2) + each(4, function (k) { var t = 0.4 + k * 0.17; return L('M' + r1(w / 2 + x * t) + ' ' + r1(h * 0.6 + y * (t * 1.5 - t * t * 1.05)) + 'l' + r1(3 - k * 0.4) + ' 4', '#8d7846', 1); }); }); }
  // the kitchen, as bright as a stage, through the inner door
  function kitchenThrough(w, h) {
    return R(-4, -4, w + 8, h + 4, '#e6e0cd', 1) + R(0, 0, w, h, '#f7dd94') + R(3, h * 0.6, w - 6, h * 0.2, '#e4c078') + R(w * 0.5, h * 0.16, 9, 15, '#7b4f30', 1) + C(w * 0.5 + 3, h * 0.16 + 4, 1.4, BRASS) + C(w * 0.5 + 6.4, h * 0.16 + 4, 1.4, BRASS) + E(w * 0.5 + 4.6, h * 0.16 + 9.6, 2, 1.4, '#1f1b19') + L('M' + r1(w * 0.5 + 9) + ' ' + r1(h * 0.16 + 4) + 'h3v5', '#1f1b19', 1.6) + R(w * 0.12, h * 0.46, w * 0.62, 3, '#c08a52') + L('M' + r1(w * 0.18) + ' ' + r1(h * 0.48) + 'v12M' + r1(w * 0.68) + ' ' + r1(h * 0.48) + 'v12', '#a87442', 2.4) + each(6, function (i) { return L('M' + r1(w * 0.18 + i * 3) + ' ' + r1(h * 0.44) + 'v2', '#8f9aa0', 1); }) +
      L('M4 ' + r1(h * 0.52) + 'L' + r1(w * 0.44) + ' 4M10 ' + r1(h * 0.56) + 'L' + r1(w * 0.6) + ' 4', '#fff', 1.6, op(0.4)) + R(w / 2 - 1.3, 0, 2.6, h * 0.8, '#e6e0cd') + R(0, h * 0.26, w, 2.4, '#e6e0cd') + R(0, h * 0.53, w, 2.4, '#e6e0cd') + R(0, h * 0.78, w, h * 0.22, '#d9d1bb') + R(4, h * 0.82, w - 8, h * 0.13, '#c6bda4', 1) + C(w - 5, h * 0.58, 2.2, BRASS);
  }
  // the wall telephone, and the book that hangs from it on a string
  function wallPhone(w, h) { return R(0, 0, w, h * 0.66, '#7a4c2e', 1.6) + R(1.6, 1.6, w - 3.2, h * 0.66 - 3.2, '#8f5f3c', 1) + C(w * 0.3, h * 0.13, w * 0.12, BRASS) + C(w * 0.7, h * 0.13, w * 0.12, BRASS) + P('M' + r1(w * 0.36) + ' ' + r1(h * 0.32) + 'h' + r1(w * 0.28) + 'l3 7h' + r1(-w * 0.28 - 6) + 'z', '#1d1a18') + E(w * 0.5, h * 0.32, w * 0.15, h * 0.03, '#3a3430') + R(w * 0.2, h * 0.52, w * 0.6, 2, '#5c3822') + L('M' + r1(w * 1.02) + ' ' + r1(h * 0.18) + 'h5v3', '#1d1a18', 2) + P('M' + r1(w * 1.12) + ' ' + r1(h * 0.2) + 'h6l1.6 4h-9.2z', '#1d1a18') + L('M' + r1(w * 1.26) + ' ' + r1(h * 0.24) + 'v11q-4 10-9 2', '#1d1a18', 1.2) + L('M' + r1(w * 0.36) + ' ' + r1(h * 0.66) + 'V' + r1(h * 0.76), '#c9b183', 0.9) + '<g transform="rotate(5 ' + r1(w * 0.36) + ' ' + r1(h * 0.76) + ')">' + R(w * 0.14, h * 0.76, w * 0.5, h * 0.24, '#3f5d80', 0.6) + R(w * 0.2, h * 0.81, w * 0.38, 3, '#efe6d0') + '</g>'; }
  function kitchenRange(w, h) {
    return E(w / 2, h, w * 0.54, 3.4, '#000', op(0.2)) + R(w * 0.68, -100, 12, 100, '#2e3133') + R(w * 0.68, -100, 3, 100, '#4a4f52') + R(0, 0, w, h - 2, '#24272a', 2) + R(-4, -3, w + 8, 6, '#41474a', 1.6) + R(w * 0.06, h * 0.16, w * 0.32, h * 0.3, '#ee8b34', 1.4, 'class="kps-fire"') + R(w * 0.1, h * 0.26, w * 0.24, h * 0.2, '#ffd067', 1.4, 'class="kps-fire"') + each(6, function (i) { return R(w * (0.08 + i * 0.055), h * 0.16, 1.4, h * 0.3, '#24272a'); }) + R(w * 0.06, h * 0.54, w * 0.32, h * 0.34, '#33383b', 1.4) + R(w * 0.46, h * 0.16, w * 0.46, h * 0.5, '#33383b', 1.4) + R(w * 0.5, h * 0.22, w * 0.38, h * 0.38, '#24272a', 1.4) + T(w * 0.69, h * 0.46, 5.4, '#a9b1b4', 'HOME') + R(w * 0.46, h * 0.72, w * 0.46, h * 0.16, '#33383b', 1.4) + L('M' + r1(w * 0.52) + ' ' + r1(h * 0.72 + 4) + 'h' + r1(w * 0.34), BRASS, 1.6) + C(w * 0.42, h * 0.32, 1.8, BRASS) + R(-2, h * 0.48, w + 4, 1.6, BRASS) +
      // a kettle, and a pan that has been scoured thin
      P('M' + r1(w * 0.1) + ' -4q1-13 11-13t11 13z', '#8d9aa2') + L('M' + r1(w * 0.1 + 4) + ' -15q7-9 14 0', '#3a4043', 1.6) + L('M' + r1(w * 0.1 + 21) + ' -9l7-4', '#8d9aa2', 2.6) + R(w * 0.44, -9, 16, 6, '#b06a3a', 1) + L('M' + r1(w * 0.44 + 16) + ' -7h9', '#8a4f2a', 1.8);
  }
  function hookKeys(w, h) { return R(w * 0.3, 0, w * 0.4, 3, '#6b4a2e', 1) + L('M' + r1(w / 2) + ' 1v4', BRASS, 1.6) + '<circle cx="' + r1(w / 2) + '" cy="' + r1(h * 0.34) + '" r="' + r1(w * 0.28) + '" fill="none" stroke="' + BRASS + '" stroke-width="1.6"/>' + each(6, function (i) { var a = (-0.9 + i * 0.36), x = w / 2 + Math.sin(a) * w * 0.28, y = h * 0.34 + Math.cos(a) * w * 0.28; return L('M' + r1(x) + ' ' + r1(y) + 'l' + r1(Math.sin(a) * 5) + ' ' + r1(h * 0.42), i % 2 ? '#a9803a' : BRASS, 1.5) + R(x + Math.sin(a) * 5 - 0.4, y + h * 0.34, 2.8, 2.2, i % 2 ? '#a9803a' : BRASS) + (i === 3 ? R(x - 2, y + 2, 5, 3.6, '#f7f1e2', 0.4) : ''); }); }
  // a bed, seen from the side, with its head at the left: rods, a mattress, and what is lying on it
  function rodBed(w, h, o) {
    var c = o.c, q = o.quilt, t = h * 0.52, k = o.rods || 5, fy = h * 0.36;
    var end = function (x, top, ww) { return L('M' + r1(x) + ' ' + h + 'V' + r1(top + 5) + 'Q' + r1(x) + ' ' + r1(top) + ' ' + r1(x + 5) + ' ' + r1(top) + 'H' + r1(x + ww - 5) + 'Q' + r1(x + ww) + ' ' + r1(top) + ' ' + r1(x + ww) + ' ' + r1(top + 5) + 'V' + h, c, 2.8) + each(k, function (i) { return L('M' + r1(x + (i + 1) * ww / (k + 1)) + ' ' + r1(top) + 'V' + r1(t + h * 0.2), c, 1.3); }) + L('M' + r1(x) + ' ' + r1(top + (t - top) * 0.62) + 'H' + r1(x + ww), c, 1.5) + C(x, top + 3, 2, sh(c, 0.3)) + C(x + ww, top + 3, 2, sh(c, 0.3)); };
    var s = E(w / 2, h, w * 0.52, 3, '#000', op(0.2)) + end(2, 1, 20);
    s += R(6, t, w - 12, h * 0.2, '#f1ece0', 3) + R(4, t + h * 0.18, w - 8, h * 0.1, sh(c, -0.16), 1) + P('M8 ' + r1(t + 2) + 'Q10 ' + r1(t - h * 0.15) + ' 20 ' + r1(t - h * 0.12) + 'T33 ' + r1(t + 2) + 'Z', '#fdfaf2') + P('M12 ' + r1(t + 1) + 'Q17 ' + r1(t - h * 0.06) + ' 28 ' + r1(t + 1), 'none', 'stroke="#ddd5c4" stroke-width="1"');
    s += o.back // the covers thrown back, or drawn up
      ? P('M' + r1(w * 0.46) + ' ' + r1(t + 1) + 'Q' + r1(w * 0.44) + ' ' + r1(t - h * 0.14) + ' ' + r1(w * 0.56) + ' ' + r1(t - h * 0.12) + 'Q' + r1(w * 0.66) + ' ' + r1(t - h * 0.2) + ' ' + r1(w * 0.76) + ' ' + r1(t - h * 0.06) + 'L' + r1(w - 8) + ' ' + r1(t) + 'V' + r1(t + h * 0.3) + 'Q' + r1(w * 0.7) + ' ' + r1(t + h * 0.38) + ' ' + r1(w * 0.5) + ' ' + r1(t + h * 0.26) + 'Z', q) + P('M' + r1(w * 0.46) + ' ' + r1(t + 1) + 'Q' + r1(w * 0.44) + ' ' + r1(t - h * 0.14) + ' ' + r1(w * 0.56) + ' ' + r1(t - h * 0.12) + 'Q' + r1(w * 0.6) + ' ' + r1(t + h * 0.04) + ' ' + r1(w * 0.5) + ' ' + r1(t + h * 0.26) + 'Q' + r1(w * 0.42) + ' ' + r1(t + h * 0.12) + ' ' + r1(w * 0.46) + ' ' + r1(t + 1) + 'Z', '#f6f4ec') + L('M' + r1(w * 0.62) + ' ' + r1(t - h * 0.08) + 'q6 10 2 22M' + r1(w * 0.76) + ' ' + r1(t) + 'q4 8 1 18', sh(q, -0.2), 1.2)
      : P('M' + r1(w * 0.32) + ' ' + r1(t - 2) + 'H' + r1(w - 7) + 'V' + r1(t + h * 0.3) + 'H' + r1(w * 0.32) + 'Z', q) + R(w * 0.32, t - 2, w * 0.1, h * 0.32 + 1, sh(q, 0.4)) + each(4, function (i) { return L('M' + r1(w * (0.48 + i * 0.12)) + ' ' + r1(t - 1) + 'v' + r1(h * 0.3), sh(q, -0.14), 1); });
    return s + end(w - 20, fy, 18);
  }

  // ---------------------------------------------------------------- the ground floor, and the stairs up from it
  function flat(list) { var out = []; list.forEach(function (x) { if (!x) return; if (Array.isArray(x[0])) x.forEach(function (y) { out.push(y); }); else out.push(x); }); return out; }
  // a window keeps the hour: black, then a morning with snow in it, then dusk
  function flakes(w, h, seed) { var r = rnd(seed + 40); return '<g class="kps-snow">' + each(Math.max(8, Math.round(w * h / 130)), function () { return C(r() * w, r() * h, 0.7 + r() * 0.8, '#fff', op(0.95)); }) + '</g>'; }
  function win(x, y, w, h, o) {
    o = o || {};
    var hill = function (c, d) { return P('M0 ' + r1(h * 0.72) + 'Q' + r1(w * 0.3) + ' ' + r1(h * 0.58) + ' ' + r1(w * 0.6) + ' ' + r1(h * 0.7) + 'T' + w + ' ' + r1(h * 0.64) + 'V' + h + 'H0Z', c) + each(3, function (i) { return P('M' + r1(w * (0.16 + i * 0.3)) + ' ' + r1(h * 0.76) + 'l3-9 3 9z', d); }); };
    return [['ch<4', 'stars', ''], ['ch=4', 'fog', flakes(w, h, o.seed || 5) + hill('#f4f7f7', '#7d9a8c')], ['ch>=5', 'dusk', hill('#b9bfd2', '#5f6d74')]].map(function (k, i) { return ['window', x, y, w, h, { if: k[0], sky: k[1], view: k[2], c: o.c, drape: o.drape, panes: o.panes, seed: (o.seed || 5) + i }]; });
  }
  var LATE = [['ch=4', 0], ['ch>=5', 0.1]]; // how dark it is by day, and at dusk

  var ROOMS = {};
  ROOMS.hall = {
    wall: '#ecdfc0', paper: 'panel', dado: '#6b412c', dadoh: 30, skirt: '#3f2519', floor: 'none', floorc: '#efe9dc', y: 136, night: 0.2, dim: LATE,
    glow: [[92, 24, 62, '#ffe3a6'], [143, 92, 44, '#ffd98a']],
    put: flat([
      ['svg', 0, 136, 360, 64, { svg: R(0, 0, 360, 64, '#f3eee2') + checker(64, '#2b282e') + R(0, 0, 360, 7, '#000', 0, op(0.16)) }],
      ['door', 8, 60, 34, 76, { c: '#6f4531', frame: '#4c2d1f' }],
      ['coats', 54, 60, 56, 46, { n: 5, id: 'coats' }],
      ['svg', 58, 109, 46, 29, { id: 'tray', svg: trayTable(46, 29) }],
      ['svg', 108, 101, 14, 37, { id: 'umbrella', svg: umbrellaStand(14, 37) }],
      ['door', 128, 61, 30, 75, { c: '#dccb9f', frame: '#efe4c6', glass: '#ffd98a' }],
      ['stairs', 208, 46, 108, 90, { c: '#80523a', c2: '#4b2d1f', n: 10 }],
      ['svg', 166, 20, 36, 118, { id: 'clock', if: 'ch<5', svg: tallClock(36, 118, 645, { crack: true }), model: { svg: tallClock(36, 118, 520, { hands: '#cf2f1c', c: '#7a3a26' }) } }],
      ['svg', 166, 20, 36, 118, { id: 'clock', if: 'ch>=5', svg: tallClock(36, 118, 1010, { crack: true, going: true }) }],
      ['svg', 170, 106, 28, 24, { id: 'strike', if: 'solved:b_hall ch<5', svg: R(0, 0, 28, 24, '#191310', 1) + R(1, 1, 26, 22, 'none', 1, 'stroke="#7a563c" stroke-width="1.4"') + '<circle cx="11" cy="12" r="7" fill="none" stroke="' + BRASS + '" stroke-width="2.4" stroke-dasharray="3 1.6"/>' + '<circle cx="20" cy="15" r="4.4" fill="none" stroke="#e0bd6c" stroke-width="2" stroke-dasharray="2 1.2"/>' + C(11, 12, 2, '#e0bd6c') + C(20, 15, 1.4, BRASS) + L('M24 3v7l-3 1', '#8d9aa2', 1.4) }],
      card('card_hall', 188, 92, 14),
      ['door', 322, 60, 32, 76, { c: '#6f4531', frame: '#4c2d1f', flip: 1 }],
      ['chandelier', 70, 0, 44, 30, {}],
      ['svg', 132, 184, 96, 16, { svg: P('M8 0H88L96 16H0Z', '#5d4a3a') + P('M13 3H83L88 13H8Z', '#7a6350') + L('M20 8h56', '#4c3b2d', 1.4, 'stroke-dasharray="4 3"') }],
      photo('ph_hall', 'hall', 8, 16, '!solved:b_hall')
    ]),
    ways: { w: [25, 116], n: [143, 116], u: [300, 50], e: [338, 116], s: [180, 192] },
    stand: [[258, 186], [92, 188]], who: { pike: [258, 186] }
  };
  ROOMS.landing = {
    wall: '#e3cf9f', paper: 'stripe', skirt: '#6b412c', floor: 'board', floorc: '#7c583b', y: 132, night: 0.26, dim: LATE,
    glow: [[92, 62, 66, '#ffe0a0'], [47, 84, 34, '#ffe6b0']],
    put: flat([
      ['arch', 20, 36, 50, 96, { c: '#f1e6c9', c2: '#e6e9e0', view: '<g>' + each(4, function (i) { return lark(8 + i * 11.4, 62, 30, LARK[i % 3], { fat: 0.9, step: 4.4 }) + lark(3 + i * 14, 92, 27, LARK[(i + 1) % 3], { fat: 0.9, step: 4.4 }); }) + P('M0 96L14 88H36L50 96Z', '#7a3b46') + '</g>' }],
      ['svg', 26, 136, 142, 58, { svg: P('M18 0H128L142 58H0Z', '#8a3f45') + P('M24 5H122L133 52H9Z', '#5b2c38') + P('M32 10H114L122 46H20Z', '#94504a') + P('M71 14L98 28L71 43L44 28Z', '#5b2c38') + P('M71 19L88 28L71 37L54 28Z', '#cf9f5c') + each(8, function (i) { return C(30 + i * 11.6, 49.5, 1.4, '#cf9f5c') + C(35 + i * 10.4, 7.4, 1.2, '#cf9f5c'); }) }],
      ['svg', 116, 14, 44, 82, { id: 'colorwindow', if: 'ch<4', svg: thrift(44, 82, false) }],
      ['svg', 116, 14, 44, 82, { id: 'colorwindow', if: 'ch>=4', svg: thrift(44, 82, true) + P('M0 82L-14 118H30L44 82Z', '#ffe9ae', op(0.18)) }],
      ['svg', 84, 48, 16, 34, { svg: R(5, 24, 6, 10, '#6b4a2e', 1) + R(1, 28, 14, 3, '#8a6240', 1) + oilLamp(16, 28) }],
      // over the edge: the hall, a long way down, with the bald black top of the clock
      ['svg', 178, 130, 182, 62, { id: 'drop', svg: R(0, 0, 182, 62, '#191210') + R(0, 0, 182, 26, '#4c3a2b') + each(6, function (i) { return R(4 + i * 30, 3, 24, 20, 'none', 0, 'stroke="#3d2e22" stroke-width="1.4"'); }) + P('M10 62L30 40H182V62Z', '#cfc7b6') + each(4, function (j) { return each(12, function (i) { return (i + j) % 2 ? '' : P('M' + r1(30 + i * 14 - j * 5) + ' ' + (40 + j * 5.5) + 'h14l-5 5.5h-14z', '#26232a'); }); }) + R(0, 26, 182, 36, '#120c0a', 0, op(0.42)) + E(60, 51, 14, 4, '#0c0807', op(0.6)) + R(49, 30, 22, 20, '#3f2618', 1) + P('M46 32Q60 14 74 32Z', '#5d3a28') + C(60, 21.4, 2, '#a07d38') + L('M52 28Q60 19 68 28', '#7d5138', 1) }],
      ['svg', 172, 106, 130, 80, { id: 'rail', svg: railing(130, 80, { light: [5, 7] }), model: { svg: railing(130, 80, { gap: true, c: '#9c3d29' }) } }],
      ['svg', 304, 128, 56, 66, { svg: P('M4 0H56V66H-4Z', '#1a1311') + each(5, function (i) { return R(2 - i * 1.2, 4 + i * 11.6, 60, 8, sh('#80523a', 0.06 - i * 0.12)) + R(2 - i * 1.2, 4 + i * 11.6, 60, 2, sh('#80523a', 0.3 - i * 0.12)); }) + P('M-6 -26h9v88h-9z', '#7a432e') + C(-1.6, -28, 5, '#8d5138') + L('M2 -20L58 6', '#7a432e', 4) + each(4, function (i) { return L('M' + (14 + i * 12) + ' ' + r1(-14.4 + i * 5.6) + 'V' + (18 + i * 8), '#5f3322', 1.6); }) }],
      card('card_rail', 190, 113, 18),
      photo('ph_landing', 'landing', 258, 40, '!solved:b_landing')
    ]),
    ways: { n: [45, 110], d: [332, 166] }, stand: [[120, 184]]
  };
  ROOMS.passage = {
    wall: '#e8ebe4', paper: 'none', skirt: false, floor: 'none', floorc: '#8f6d4c', y: 132, night: 0.26, dim: LATE,
    glow: [[205, 72, 78, '#ffe0a0'], [180, 170, 60, '#ffe6b0']],
    put: flat([
      ['svg', 0, 0, 360, 200, { svg: corridor() + passageDoor(1.16, 1.78, -1, '#f6f6f1') }],
      // the east wall: two seams you could miss; then a line; then a door
      ['svg', 236, 14, 92, 164, { id: 'eastwall', if: '!room_open', svg: at(-236, -14, L('M' + r1(wallX(1.5, 1)) + ' ' + r1(wallY(1.5, 0)) + 'V' + r1(wallY(1.5, 0.94)) + 'M' + r1(wallX(2.12, 1)) + ' ' + r1(wallY(2.12, 0)) + 'V' + r1(wallY(2.12, 0.94)), '#cdd1c2', 0.9)), model: { svg: at(-236, -14, passageDoor(1.5, 2.12, 1, '#c0402c', { frame: '#8e2f20' }) + C(wallX(1.6, 1), wallY(1.6, 0.56), 3, BRASS) + C(wallX(1.6, 1), wallY(1.6, 0.56), 1, '#1c120d')) } }],
      ['svg', 0, 0, 360, 200, { if: 'solved:paper !room_open', svg: L('M' + r1(wallX(1.5, 1)) + ' ' + r1(wallY(1.5, 1)) + 'V' + r1(wallY(1.5, 0.18)) + 'L' + r1(wallX(2.12, 1)) + ' ' + r1(wallY(2.12, 0.18)) + 'V' + r1(wallY(2.12, 1)), '#2a1b14', 2) + C(wallX(1.6, 1), wallY(1.6, 0.56), 2.2, '#1c120d') }],
      ['svg', 236, 14, 92, 164, { id: 'eastwall', if: 'room_open', svg: at(-236, -14, passageDoor(1.5, 2.12, 1, '#efe7d3', { open: true })) }],
      ['svg', 292, 166, 26, 20, { id: 'marks', svg: L('M3 3l.6 6M7 4.6l.6 6M11 6.4l.6 6M15 8l.6 6M1.6 9.6L19 14.4', '#3f4652', 1.1) + L('M20 9l4 1.6M20 12l5 2', '#3f4652', 0.8) }],
      ['svg', 134, 26, 40, 108, { svg: P('M4 0H36L32 14H8Z', '#1a1412') + P('M4 0H36L35 3H5Z', '#c9b48a') + at(9, 6, Scene ? Scene.PIECES.ladder(22, 100, { c: '#a5764a' }) : '') }],
      ['trunk', 186, 112, 40, 22, { c: '#8a6240', id: 'chest' }],
      ['svg', 197, 58, 16, 34, { svg: L('M8 30V34M2 31H14', '#5c4632', 2.4) + oilLamp(16, 29) }],
      card('card_walls', 211, 82, 12),
      photo('ph_passage', 'passage', 12, 16, '!solved:b_passage')
    ]),
    ways: { u: [154, 52], w: [104, 116], e: [274, 118], s: [180, 194] }, stand: [[176, 188]]
  };
  function bedLamp() { return E(12, 63, 12, 2.2, '#000', op(0.18)) + R(4, 34, 2.4, 29, '#7b5a38') + R(17.6, 34, 2.4, 29, '#7b5a38') + R(0, 31, 24, 4, '#a87b4e', 1) + R(4, 46, 16, 3, '#8a6240') + at(4, 3, oilLamp(16, 28, { chip: true })); }
  ROOMS.blueroom = {
    wall: '#a4bddd', paper: 'stripe', skirt: '#eef2f4', floor: 'board', floorc: '#7a5c43', y: 134, night: 0.28, dim: LATE,
    glow: [[252, 88, 76, '#ffe0a0']],
    put: flat([
      ['fireplace', 14, 78, 50, 56, { c: '#eef1f2', out: true }],
      ['svg', 24, 108, 30, 24, { id: 'w_blueroom_fan', svg: P('M1 24a14 14 0 0 1 28 0z', '#f6efe0') + each(7, function (i) { var a = -1.35 + i * 0.45; return L('M15 24L' + r1(15 + Math.sin(a) * 13) + ' ' + r1(24 - Math.cos(a) * 13), '#d6c7a4', 1); }) + P('M10 24a5 5 0 0 1 10 0z', '#d98fae') }],
      win(180, 16, 42, 50, { c: '#f4f6f5', drape: '#e9eef3' }),
      ['svg', 72, 112, 26, 24, { id: 'coalbox', svg: E(13, 23, 14, 2.4, '#000', op(0.18)) + P('M2 8H24L22 23H4Z', BRASS) + P('M2 8H24L23.4 12H2.6Z', '#e0bd6c') + E(13, 8, 11, 2.6, '#1d1a18') + P('M3 6.6Q13 -9 23 6.6L21 7.4Q13 -4 5 7.4Z', '#b38d3c') + L('M7 16h12', '#9a7a32', 1) + C(9, 21.6, 0.9, '#1d1a18') + C(17, 8.2, 1, '#38332f') }],
      ['svg', 122, 80, 110, 57, { svg: rodBed(110, 57, { c: '#f3f5f2', quilt: '#6d8dbd', back: true }) }],
      ['svg', 222, 92, 18, 40, { id: 'ribbon', if: 'ch<4', svg: L('M9 8Q15 16 10 24T13 38M8 8Q3 16 6 22T3 33', '#e58fb2', 2.2) + P('M9 7L1 2V13ZM9 7L17 2V13Z', '#e58fb2') + C(9, 7.4, 2.2, '#c96f95') }],
      ['svg', 242, 72, 24, 64, { id: 'bluelamp', if: 'ch<4', svg: bedLamp(), model: { at: [98, 72, 24, 64], svg: E(12, 63, 12, 2.2, '#000', op(0.18)) + R(4, 34, 2.4, 29, '#c9a878') + R(17.6, 34, 2.4, 29, '#c9a878') + R(0, 31, 24, 4, '#e2c898', 1) + R(4, 46, 16, 3, '#c9a878') + at(4, 3, oilLamp(16, 28)) } }],
      ['svg', 98, 72, 24, 64, { id: 'bluelamp', if: 'ch>=4', svg: bedLamp() }],
      ['svg', 274, 92, 38, 44, { svg: E(19, 43, 18, 2.4, '#000', op(0.18)) + R(2, 4, 34, 38, '#e6dcc4', 1) + R(5, 14, 28, 24, 'none', 1, 'stroke="#c9bb97" stroke-width="1.4"') + C(30, 26, 1.4, BRASS) + R(-1, 0, 40, 5, '#f6f1e2', 1) }],
      ['svg', 278, 38, 28, 44, { id: 'w_blueroom_mirror', svg: R(-3, -3, 34, 50, '#b99350', 3) + R(0, 0, 28, 44, '#a9c5cc', 1.6) + P('M3 34L17 3H23L3 41Z', '#fff', op(0.32)) }],
      ['svg', 278, 80, 26, 14, { id: 'powders', svg: R(1, 5, 13, 7, '#4f79b5', 0.8) + R(1, 5, 13, 2.6, '#6f97cf', 0.8) + R(4, 8.6, 7, 2, '#f3efe2') + E(20, 11.6, 6, 1.8, '#fbfaf5') + E(20, 11.2, 4, 1, '#d8dcdc') + R(17.6, 3.4, 5, 7.4, '#dbe8ea', 1, op(0.85)) + R(18, 7.4, 4.2, 3, '#e9eef0', 0.6) }],
      ['svg', 148, 138, 20, 9, { id: 'w_blueroom_slippers', svg: each(2, function (k) { return at(k * 9, k * 1.600, E(4.600, 5.400, 4.800, 1.600, '#000', op(0.2)) + E(4.400, 4, 4.400, 2.500, '#e895a8') + E(6, 3.500, 2.300, 1.400, '#b9637a') + C(2, 3.200, 1, '#fbe3e8')); }) }],
      card('card_blue', 298, 42, 14),
      ['door', 322, 57, 32, 78, { c: '#f3f4ef', frame: '#dde4e8', flip: 1 }],
      ['svg', 322, 82, 18, 18, { id: 'doormark', svg: E(12.5, 7.4, 1.9, 2.7, '#2b282e', op(0.86)) + L('M11.4 6.400q1.100-1.200 2.200 0M11.300 8.200q1.200-1.200 2.400 0', '#f3f4ef', 0.4, op(0.8)) + E(13.300, 11.600, 1.500, 0.8, '#2b282e', op(0.4)) }],
      photo('ph_blue', 'blue', 20, 28, '!solved:b_blue')
    ]),
    ways: { e: [340, 118] }, stand: [[176, 190], [80, 188]], who: { philippa: [176, 190] }
  };
  ROOMS.rosalind = {
    wall: '#d8e0c3', paper: 'none', back: each(78, function (i) { var x = 10 + (i % 13) * 28 + (Math.floor(i / 13) % 2) * 14, y = 12 + Math.floor(i / 13) * 20; return C(x, y, 2.1, '#cf8f93') + C(x - 0.7, y - 0.5, 0.9, '#e3b0b2') + E(x - 3.6, y + 2.8, 2.6, 1.2, '#92ab84') + E(x + 3.6, y + 2.8, 2.6, 1.2, '#92ab84'); }),
    skirt: '#efe9d8', floor: 'board', floorc: '#93826b', y: 134, night: 0.34, dim: [['ch>=5', 0.08]],
    glow: [[96, 150, 96, '#ffe2a6'], [236, 96, 46, '#ffe2a6']],
    put: flat([
      ['door', 6, 57, 32, 78, { c: '#efe7d3', frame: '#f6f1e2', open: true }],
      ['svg', 0, 0, 60, 60, { if: 'ch<5', svg: webCorner(52) }],
      ['svg', 306, 0, 54, 54, { if: 'ch<5', svg: webCorner(54, true) }],
      ['svg', 46, 80, 108, 57, { svg: rodBed(108, 57, { c: '#b9985a', quilt: '#7fa389', rods: 4 }) }],
      ['svg', 46, 134, 314, 66, { if: 'ch<5', svg: P('M-46 1H314V66H-46Z', '#e6decb', op(0.26)) + each(26, function (i) { return C((i * 61) % 300, 6 + (i * 29) % 56, 0.8, '#fffaf0', op(0.6)); }) }],
      ['svg', 164, 24, 42, 54, { id: 'shutters', if: 'ch<5', svg: shutters(42, 54, false) }],
      ['svg', 164, 24, 42, 54, { id: 'shutters', if: 'ch>=5', svg: pc('window', 0, 0, 42, 54, { c: '#efe9d8', sky: 'dusk', seed: 9, view: P('M0 40Q14 32 26 39T42 36V54H0Z', '#b9bfd2') }) + at(0, 0, shutters(42, 54, true).replace(/^<rect[^>]*>/, '')) }],
      ['svg', 132, 26, 20, 28, { id: 'calendar', svg: C(10, 0, 1.2, '#5a4a3a') + R(0, 1, 20, 27, '#f6f0e0', 0.6) + R(0, 1, 20, 8, '#a63f2b', 0.6) + T(10, 6.8, 4, '#fff6e0', 'OCTOBER', { len: 16 }) + T(10, 20.4, 12, '#2b2620', '14', { b: 1 }) + T(10, 26, 4.4, '#7a6a55', 'Friday') }],
      ['trunk', 158, 112, 46, 27, { c: '#75543a', open: true, id: 'trunk' }],
      ['svg', 164, 112, 34, 10, { svg: R(0, 4, 13, 5, '#f3ead8', 1) + R(11, 2.6, 12, 6, '#c58f8f', 1) + R(22, 4, 11, 5, '#8fa9c4', 1) }],
      // the sampler, in a frame on legs
      ['svg', 214, 76, 42, 62, { id: 'samplerframe', svg: E(21, 61, 20, 2.4, '#000', op(0.18)) + L('M6 38L2 61M36 38L40 61', '#8a6240', 3) + L('M4 52H38', '#8a6240', 2.4) + R(0, 0, 42, 40, '#8a6240', 1) + R(3.4, 3.4, 35.2, 33.2, '#6b4a2e') }],
      ['svg', 217, 79, 36, 34, { if: '!has:sampler', svg: R(0.4, 0.4, 35.2, 33.2, '#f6efdd') + each(12, function (i) { var k = i % 6; return i < 6 ? lark(3.4 + k * 5.8, 6.6, 5, LARK[k % 3], { fat: 0.36, step: 1.6, sw: 0.4 }) : lark(3.4 + k * 5.8, 32.4, 5, LARK[(k + 1) % 3], { fat: 0.36, step: 1.6, sw: 0.4 }); }) + R(10, 9.6, 16, 14.6, 'none', 0, 'stroke="#b9a883" stroke-width=".7" stroke-dasharray="1.4 1"') + L('M12 21q4-9 6-3t5-4', '#b8405a', 1.1) + L('M23 14l5-4', '#8d9aa2', 0.9) + T(18, 28.6, 3.4, '#5f6b8a', 'R. T.') }],
      ['wardrobe', 266, 34, 48, 102, { c: '#8f6a48' }],
      ['svg', 273, 44, 34, 76, { id: 'dress', svg: dress(34, 76) }],
      ['svg', 316, 92, 44, 46, { id: 'rosdesk', svg: E(22, 45, 20, 2.4, '#000', op(0.18)) + L('M5 14V45M39 14V45', '#7b5a38', 3) + R(0, 9, 44, 6, '#8f6a48', 1) + R(4, 15, 36, 6, '#7b5a38') + C(22, 18, 1.2, BRASS) + R(9, 7, 20, 2.4, '#8a4a50', 0.5) + R(12, 5.8, 13, 1.8, '#fdf8ea') + L('M30 7.6L37 1', '#3f3328', 1.2) + R(31.6, 4.4, 4, 4.6, '#2b3140', 0.6) }],
      ['svg', 60, 150, 200, 40, { if: 'solved:sampler ch<5', svg: each(9, function (i) { return E(i * 21, 20 - i * 1.6 + (i % 2 ? 5 : 0), 4.4, 1.9, '#7d6d58', op(0.5)); }) }]
    ]),
    ways: { w: [22, 118] }, stand: [[120, 190]]
  };
  ROOMS.dining = {
    wall: '#94453d', paper: 'damask', dado: '#552f22', dadoh: 32, skirt: '#38201a', floor: 'board', floorc: '#64402c', y: 130, night: 0.24, dim: LATE,
    glow: [[30, 86, 62, '#ffe0a0'], [180, 150, 90, '#ffe9bd'], [231, 92, 20, '#a9c9c4']],
    put: flat([
      win(20, 24, 30, 64, { c: '#e6d6b4' }), win(86, 24, 30, 64, { c: '#e6d6b4', seed: 8 }),
      ['svg', 14, 18, 42, 40, { id: 'curtains', svg: R(-3, -2, 48, 4, BRASS, 2) + P('M0 0H42V34' + each(4, function () { return 'q-5.2 5-10.5 0'; }) + 'Z', '#c99a45') + each(5, function (i) { return L('M' + (5 + i * 8) + ' 3V34', '#a87c30', 1.2); }) }],
      ['svg', 80, 18, 42, 40, { id: 'curtains', svg: R(-3, -2, 48, 4, BRASS, 2) + P('M0 0H42V34' + each(4, function () { return 'q-5.2 5-10.5 0'; }) + 'Z', '#c99a45') + each(5, function (i) { return L('M' + (5 + i * 8) + ' 3V34', '#a87c30', 1.2); }) }],
      ['svg', 10, 92, 108, 40, { id: 'sideboard', svg: E(54, 39, 54, 3, '#000', op(0.2)) + R(0, 6, 108, 32, '#5f3a28', 1) + R(-2, 3, 112, 4, '#8a5a40', 1) + each(3, function (i) { return R(4 + i * 35, 10, 31, 24, '#6f4531', 1) + C(19.5 + i * 35, 22, 1.6, BRASS); }) + R(5, 38, 5, 3, '#3a2218') + R(98, 38, 5, 3, '#3a2218') + P('M52 3a17 15 0 0 1 34 0z', '#b9c2c6') + P('M57 1a12 11 0 0 1 9-9', 'none', 'stroke="#eef2f3" stroke-width="1.6"') + C(69, -13.4, 2.2, '#c9d1d4') + R(48, 2, 42, 2.4, '#d3dadc', 1) }],
      ['lamp', 22, 66, 18, 29, { c: '#e9c77c' }],
      ['fireplace', 134, 80, 62, 52, { c: '#e2d8c6', out: true }],
      ['svg', 138, 18, 54, 50, { id: 'lookglass', if: '!has:photo38', svg: R(-4, -4, 62, 58, '#a87f38', 2) + R(-2, -2, 58, 54, '#dcb763', 1.6) + R(1.6, 1.6, 50.8, 46.8, '#a5bfc4', 1) + P('M6 40L32 2H44L6 49Z', '#fff', op(0.3)) + P('M20 48q2-15 12-15t12 15z', '#7f999e', op(0.55)) + C(32, 28, 5, '#7f999e', op(0.55)), model: { svg: R(-4, -4, 62, 58, '#a63f2b', 2) + R(-2, -2, 58, 54, '#c4573f', 1.6) + at(2, 2, couple(50, 46)) } }],
      ['svg', 138, 18, 54, 50, { if: 'has:photo38', svg: R(-4, -4, 62, 58, '#bd7a6e', 1) + C(27, 4, 1.4, '#2b1a14') }],
      ['door', 214, 55, 34, 77, { c: '#dccfae', frame: '#efe4c6', glass: '#1a3b40' }],
      ['svg', 262, 84, 48, 48, { id: 'lookglass', if: 'has:photo38', svg: '<g transform="rotate(9 24 48)">' + R(0, 0, 48, 46, '#a87f38', 2) + R(2, 2, 44, 42, '#dcb763', 1.4) + R(5, 5, 38, 36, '#a5bfc4', 1) + P('M9 36L28 6H37L9 41Z', '#fff', op(0.32)) + '</g>' }],
      ['door', 322, 55, 32, 78, { c: '#6f4531', frame: '#4c2d1f', flip: 1 }],
      // a table for fourteen
      ['svg', 74, 108, 230, 34, { svg: each(7, function (i) { return at(8 + i * 31.6, 0, R(0, 0, 18, 30, '#4b2d1f', 2) + R(3, 4, 12, 22, '#6b2f33', 1) + R(0, 0, 18, 3, '#75503a', 1.4)); }) }],
      ['svg', 54, 130, 262, 62, { svg: E(131, 60, 128, 4, '#000', op(0.22)) + R(16, 40, 7, 20, '#3a2218') + R(239, 40, 7, 20, '#3a2218') + P('M20 0H242L262 20H0Z', '#fffaf0') + P('M0 20H262V34' + each(10, function () { return 'q-6.5 7-13 2t-13.2-2'; }) + 'Z', '#ece4d2') + each(9, function (i) { return L('M' + (16 + i * 29) + ' 22v14', '#d5cab3', 1); }) }],
      ['svg', 236, 132, 40, 18, { id: 'place', svg: E(17, 11, 12, 3.8, '#dfe3e3') + E(17, 10.6, 9, 2.7, '#fbfaf5') + P('M13 11.6l4-8 4 8z', '#fff') + L('M17 3.6v8', '#d9d4c6', 0.8) + L('M2 12.6l3-7M31 5l2 8M35 5l2 8', '#aeb8bd', 1.2) + R(32, -3, 6, 7, '#dbe8ea', 1, op(0.85)) + R(34.4, -6, 1.2, 3, '#dbe8ea') + R(32.6, -7, 4.8, 1.2, '#dbe8ea') }],
      ['svg', 146, 88, 64, 56, { svg: each(2, function (k) { return at(k ? 44 : 6, 0, R(3.4, 4, 5, 30, '#fbf8ee', 1) + L('M5.9 4V1', '#4a4033', 0.8) + R(1, 33, 10, 3, '#c5ced2', 1) + R(4.4, 36, 3.2, 12, '#aeb8bd') + E(6, 49, 7, 2.2, '#c5ced2')); }) }],
      ['svg', 214, 124, 16, 22, { svg: R(0, 12, 16, 3, '#aeb8bd', 1) + R(2, 3, 5, 10, '#c9d9c0', 1) + R(9, 4, 5, 9, '#d8c79a', 1) + R(3, 0, 3, 3, '#aeb8bd') + R(10, 1, 3, 3, '#aeb8bd') + L('M8 12V-3', '#aeb8bd', 1.2) + C(8, -4, 1.8, '#c5ced2') }],
      card('card_dining', 216, 139, 8),
      ['svg', 280, 140, 24, 10, { if: 'npc:grieve:dining', svg: P('M2 4l3-2v4zM8 4L5 2v4z', '#f0f4f2') + P('M12 7l3-2v4zM18 7l-3-2v4z', '#f0f4f2') + L('M3 2.6v2.8M13 5.6v2.8', '#c9554a', 0.7) }],
      photo('ph_dining', 'dining', 272, 14, '!solved:b_dining')
    ]),
    ways: { n: [231, 112], e: [340, 116] }, stand: [[306, 192], [120, 192]], who: { grieve: [306, 192] }
  };
  ROOMS.study = {
    wall: '#415a4a', paper: 'panel', dado: '#2f241b', dadoh: 26, skirt: '#1f1711', floor: 'board', floorc: '#553a28', y: 134, night: 0.24, dim: LATE,
    glow: [[240, 78, 74, '#dff0b4'], [173, 40, 34, '#ffe2a6']],
    put: flat([
      ['door', 6, 57, 32, 78, { c: '#5a3b28', frame: '#33251b' }],
      ['svg', 48, 4, 78, 132, { id: 'ledgers', if: '!has:ledgerpage', svg: ledgers(78, 132, false) }],
      ['svg', 48, 4, 78, 132, { id: 'ledgers', if: 'has:ledgerpage', svg: ledgers(78, 132, true) }],
      ['fireplace', 142, 82, 62, 53, { c: '#827a6d', out: true }],
      // Harlan, as far as the waist
      ['svg', 150, 6, 46, 54, { id: 'portrait', svg: R(-4, -4, 54, 62, '#8c6a2f', 1.6) + R(-2, -2, 50, 58, '#c39d52', 1.2) + R(1.4, 1.4, 43.2, 51.2, '#2e2822') + P('M4 52.6Q5 35 16 32H30Q41 35 42 52.6Z', '#1d1f27') + P('M17 32L23 44L29 32Z', '#f0eadb') + P('M21.4 33h3.2l1 8-2.6 3-2.6-3z', '#6b2f33') + E(23, 21.4, 9.6, 11.4, '#d9ae8c') + P('M13.4 20Q12 8.4 23 8.4T32.6 20Q31 13 23 13T13.4 20Z', '#9a978f') + P('M15 26.6q8-5.6 16 0-3.4 2.6-8 1.2-4.600 1.4-8-1.2z', '#a8a59d') + L('M16.6 18.4l4.6 1M29.4 18.4l-4.600 1', '#77746c', 1.6) + C(19, 21, 1, '#26201b') + C(27, 21, 1, '#26201b') + L('M20 45.6h6M23 47v5', '#c8a04a', 0.8) }],
      ['svg', 150, 64, 46, 15, { id: 'needlepoint', svg: R(0, 0, 46, 15, '#14110e', 1) + R(2.4, 2.4, 41.2, 10.2, '#f3ecd9') + T(23, 10.4, 8.4, '#a8413a', 'THRIFT', { b: 1, len: 33 }) + each(9, function (i) { return L('M' + (4 + i * 4.8) + ' 4l1.200 1.200M' + (5.2 + i * 4.8) + ' 4l-1.200 1.200', '#5f7f6a', 0.5); }) }],
      card('card_study', 190, 75, 10),
      win(234, 16, 40, 50, { c: '#cbbd97' }),
      ['svg', 212, 92, 88, 46, { id: 'hdesk', svg: E(44, 45, 46, 3, '#000', op(0.22)) + R(2, 10, 26, 35, '#4b2f1f', 1) + R(60, 10, 26, 35, '#4b2f1f', 1) + R(28, 10, 32, 8, '#3f2719') + each(6, function (i) { var x = i < 3 ? 5 : 63, y = 13 + (i % 3) * 10.6; return R(x, y, 20, 8.6, '#5f3d29', 0.8) + C(x + 10, y + 4.2, 1.2, BRASS); }) + R(-3, 5, 94, 6, '#7b4f35', 1.2) + R(-3, 5, 94, 1.6, '#97674a', 0.8) + R(30, 2.6, 30, 3, '#2f4a3c', 0.6) + R(33, 1.6, 24, 1.8, '#f3ead6') + R(66, 0, 4, 5, '#22262e', 0.8) + L('M70 1L77 -6', '#d9cfb8', 1.2) }],
      ['lamp', 222, 68, 20, 29, { c: '#6fae82' }],
      ['chair', 246, 104, 24, 42, { c: '#4b2f1f', c2: '#6b2f33' }],
      ['sofa', 304, 100, 54, 40, { id: 'sofa', c: '#2f2826' }],
      photo('ph_study', 'study', 6, 16, '!same_study')
    ]),
    ways: { w: [22, 118] }, stand: [[178, 190], [110, 190]], who: { everett: [178, 190] }
  };
  function glassRoom(day) { return day === 'night' ? gardenGlass() : R(0, 0, 360, 136, day === 'day' ? '#cfe0ea' : '#7f86b0') + R(0, 60, 360, 40, day === 'day' ? '#e6eef1' : '#d9a58f', 0, op(0.6)) + P('M0 96Q30 74 62 88T122 82T190 94T262 82T360 96V136H0Z', day === 'day' ? '#9fb3ab' : '#565f7a') + P('M0 108Q80 98 180 106T360 104V136H0Z', day === 'day' ? '#f3f6f6' : '#a9aecb') + each(7, function (i) { return L('M' + (70 + i * 26) + ' 104v-26m0 8l-6-8m6 2l6-9', day === 'day' ? '#6a5a4a' : '#3d3a4c', 1.6); }); }
  ROOMS.garden = {
    wall: '#10202c', paper: 'none', skirt: false, floor: 'tile', floorc: '#b3a789', y: 134, night: 0.2, dim: LATE,
    glow: [[321, 84, 82, '#ffe2a0']],
    put: flat([
      ['svg', 0, 0, 360, 136, { if: 'ch<4', svg: glassRoom('night') }], ['svg', 0, 0, 360, 136, { if: 'ch=4', svg: glassRoom('day') }], ['svg', 0, 0, 360, 136, { if: 'ch>=5', svg: glassRoom('dusk') }],
      // every pane has you in it
      ['svg', 78, 34, 200, 60, { if: 'ch<4', svg: each(4, function (i) { return at(8 + i * 48, 4 + (i % 2) * 3, P('M8 40Q9 22 16 20T27 40Z', '#8fa2ac', op(0.2)) + E(17, 13, 5, 6, '#8fa2ac', op(0.2)) + R(9, 8, 16, 2.4, '#8fa2ac', 1, op(0.2)) + C(29, 32, 3, '#ffe2a0', op(0.42))); }) }],
      ['svg', 0, 0, 288, 136, { svg: mullions(0, 288, 0, 116, 9) + R(0, 112, 288, 24, '#c9cfba') + R(0, 112, 288, 3, '#e6ebdc') + each(9, function (i) { return R(4 + i * 32, 119, 24, 13, 'none', 1, 'stroke="#aab39c" stroke-width="1.2"'); }) }],
      ['svg', 288, 0, 72, 136, { svg: R(0, 0, 72, 136, '#d9cda9') + R(0, 0, 4, 136, '#b9ab84') + each(4, function (i) { return R(4, 28 + i * 30, 68, 0.9, '#c4b68e'); }) }],
      ['svg', 16, 34, 44, 102, { id: 'gardendoor', svg: R(-4, -4, 52, 106, '#eef2e6', 1) + R(3, 3, 38, 60, '#17303a', 0, op(0.5)) + L('M22 3V63M3 23H41M3 43H41', '#eef2e6', 2.4) + R(0, 64, 44, 38, '#dfe5d6') + R(5, 69, 34, 28, 'none', 1, 'stroke="#aab39c" stroke-width="1.4"') + C(39, 68, 2.4, BRASS) + L('M5 60L26 6', '#fff', 1.4, op(0.3)) }],
      ['svg', 70, 78, 42, 58, { id: 'ferns', svg: deadFern(42, 58) }],
      ['svg', 226, 82, 42, 56, { id: 'ferns', svg: deadFern(42, 56) }],
      card('card_garden', 86, 110, -14),
      ['svg', 300, 36, 44, 100, { id: 'glassdoor', svg: kitchenThrough(44, 100) }],
      ['svg', 200, 118, 28, 30, { svg: E(14, 29, 13, 2, '#000', op(0.18)) + L('M5 6L3 29M23 6L25 29', '#b3925a', 2.4) + E(14, 5, 14, 4, '#d9b878') + E(14, 4.200, 11, 2.8, '#e6cb95') }],
      ['svg', 138, 86, 58, 66, { id: 'wicker', svg: wicker(58, 66, true), model: { svg: wicker(58, 66, false) } }],
      photo('ph_garden', 'garden', 10, 2, '!solved:b_garden')
    ]),
    ways: { e: [322, 118], s: [180, 194] }, at: { mintbow: [150, 160] }, stand: [[252, 188], [104, 188]], who: { grieve: [252, 188] }
  };
  function applePie(cut) { return E(17, 18, 17, 3, '#b9c2c6') + P('M2 17L4 12H30L32 17Z', '#d3dadc') + P('M3 12Q5 3 17 3T31 12Q28 14.600 24 12.600T17 13T10 12.600T3 12Z', '#dba559') + (cut ? P('M17.600 3L31.600 8.600L31 13.200L24 13.200Z', '#efe6d2') + P('M17.600 3L24 13.200H20.600L16.600 4Z', '#8a4a26') + L('M17.600 3L24 13', '#f0c98a', 1) : '') + L(cut ? 'M12 8l1.200-3' : 'M12 8l1.200-3M17 7.600V4M22 8l-1.200-3', '#8a5a2c', 1.1) + L('M14 0q-2-3 0-6M20 0q2-3 0-6', '#fff', 1.2, op(0.5)); }
  ROOMS.kitchen = {
    wall: '#eecb7e', paper: 'none', dado: '#efe7d1', dadoh: 44, skirt: '#8a5a3c', floor: 'tile', floorc: '#a9683f', y: 136, night: 0.1, dim: [['ch=4', 0], ['ch>=5', 0.04]],
    glow: [[158, 60, 110, '#fff0c4'], [282, 112, 60, '#ffb45e']],
    put: flat([
      ['svg', 0, 92, 360, 44, { svg: each(31, function (i) { return R(i * 12, 0, 0.9, 42, '#d3c9ad'); }) + each(4, function (i) { return R(0, i * 11, 360, 0.9, '#d3c9ad'); }) }],
      ['door', 6, 58, 32, 78, { c: '#dccfae', frame: '#f3ead2', glass: '#1a3440' }],
      // down to the cellar
      ['svg', 48, 66, 34, 70, { svg: R(-4, -4, 42, 74, '#f3ead2', 1) + R(0, 0, 34, 70, '#1a1512') + each(5, function (i) { return R(3 + i * 1.6, 40 + i * 6, 28 - i * 3.200, 5, sh('#8a6846', -0.1 - i * 0.14)); }) + R(0, 34, 34, 6, '#a07a52') + L('M2 14L32 52', '#5c4632', 2) }],
      // a shelf, a row of copper, and the tea
      ['svg', 96, 26, 96, 48, { svg: R(0, 22, 96, 3.6, '#a4744a', 1) + R(8, 25, 3, 6, '#7b5636') + R(84, 25, 3, 6, '#7b5636') + jarsOnBig(30, 22, 62) + R(6, 9, 15, 13, '#3f6f66', 1) + R(5, 7, 17, 3.4, '#558a80', 1) + T(13.5, 18.4, 5.6, '#f0e4c0', 'TEA') + each(4, function (i) { return L('M' + (20 + i * 18) + ' 25v5', '#7b5636', 1.4) + C(20 + i * 18, 36.4, 6.4 - i * 0.7, '#b56a38') + C(20 + i * 18, 36.4, 4.4 - i * 0.7, '#d08a52'); }) }],
      card('card_kitchen', 99, 41, -78),
      ['svg', 201, 24, 18, 58, { id: 'telephone', svg: wallPhone(18, 58) }],
      ['svg', 234, 46, 17, 30, { id: 'keyring', svg: hookKeys(17, 30) }],
      ['svg', 260, 84, 62, 54, { id: 'range', svg: kitchenRange(62, 54) }],
      ['door', 330, 57, 27, 79, { c: '#6f8f74', frame: '#f3ead2', glass: '#1c2732' }],
      // Exhibit, in the shape of a loaf
      ['svg', 276, 135, 38, 19, { id: 'w_kitchen_cat', svg: E(20, 17.600, 18, 1.900, '#000', op(0.24)) + P('M5 17Q2 9 10 7Q19 2.600 28 6Q37 9.400 35 17Z', '#8f959b') + P('M12 7Q19 3 28 6Q35 8.600 35.400 14Q30 8.400 21 8.200T12 7Z', '#a3a9ae') + L('M19 5.200q-1 1.600-.4 3.400M24 5q-.6 1.800.2 3.600M29 6.800q-.4 1.400.4 3', '#777d83', 1.100) + L('M35 15.600Q33 18 25 17.200Q19 16.600 15.600 16.800', '#777d83', 2.600) + P('M4 7.400L3.400 2L7.600 5Z', '#8f959b') + P('M10 4.800L13.800 1.800L13.600 7Z', '#8f959b') + E(8.600, 9.200, 6.200, 5.200, '#a3a9ae') + L('M4.800 9q1.100 1 2.200 0M9.600 9q1.100 1 2.200 0', '#3c4045', 0.8) + P('M7.600 10.800h1.600l-.8 1z', '#d8928f') }],
      ['chair', 232, 100, 24, 42, { id: 'kchair', c: '#8a5f3c', c2: '#a9724a' }],
      ['svg', 92, 100, 128, 56, { svg: E(64, 55, 62, 3.4, '#000', op(0.18)) + R(8, 12, 7, 42, '#b98a58') + R(113, 12, 7, 42, '#b98a58') + R(12, 12, 104, 9, '#c89a66') + R(0, 5, 128, 7, '#e2bd8a', 1.4) + R(0, 5, 128, 2, '#f3dab2', 1) + C(64, 16.600, 1.800, BRASS) }],
      ['svg', 98, 92, 68, 15, { id: 'spoons', if: 'ch<5', svg: each(3, function (j) { return each(12, function (i) { var x = 3 + i * 5.4 + (i > 5 ? 2.4 : 0) - j * 0.8, y = 1 + j * 4.600; return E(x, y + 1, 1.5, 1.1, '#c9d2d6') + L('M' + r1(x) + ' ' + r1(y + 1.8) + 'l-.8 2.4', '#9aa6ac', 1); }); }) }],
      ['svg', 176, 86, 34, 20, { id: 'pie', if: '!ate_pie', svg: applePie() }], ['svg', 176, 86, 34, 20, { id: 'pie', if: 'ate_pie', svg: applePie(true) }],
      // the last afternoon: the spoons in the drawer, all anyhow; eleven cups, upside down; an apron on its hook
      ['svg', 137, 108, 38, 18, { id: 'spoons', if: 'ch>=5', svg: R(1, 3, 36, 7, '#241a13') + each(9, function (i) { var x = 4.600 + i * 3.6, t = [-14, 10, 24, -22, 4, -8, 18, -26, 12][i]; return '<g transform="rotate(' + t + ' ' + r1(x) + ' 8)">' + L('M' + r1(x) + ' 9V' + r1(1.200 - (i % 3)), '#9aa6ac', 1) + E(x, 0.400 - (i % 3), 1.5, 2, '#d3dbde') + '</g>'; }) + R(-0.600, 8, 39.200, 9, '#d3a56c', 1) + R(-0.600, 8, 39.200, 1.800, '#ecca96', 0.8) + C(19, 13, 1.800, BRASS) }],
      ['svg', 98, 84, 66, 22, { id: 'w_kitchen_cups', if: 'ch>=5', svg: P('M0 17H66L63 22H-3Z', '#a4744a') + L('M5 18.600h56M4 20.400h57', '#8a5a3c', 0.6) + each(11, function (i) { var row = i < 6 ? 0 : 1, x = 1 + (i % 6) * 10.6 + (row ? 5.3 : 0), y = row ? 2.600 : 10; return P('M' + r1(x + 1) + ' ' + y + 'H' + r1(x + 8) + 'L' + r1(x + 9) + ' ' + (y + 7.4) + 'H' + r1(x) + 'Z', '#f7f6ef') + L('M' + r1(x + 0.500) + ' ' + (y + 5.2) + 'H' + r1(x + 8.500), '#5d7fb5', 1.200) + L('M' + r1(x + 8.4) + ' ' + (y + 2) + 'q3 .6 .6 3.6', '#f7f6ef', 1.100); }) }],
      ['svg', 264, 20, 22, 42, { id: 'w_kitchen_apron_hook', if: 'ch>=5', svg: L('M11 1V5q0 2 2 2', '#4c5254', 1.400) + L('M7 11Q11 1 15 11', '#e9eae4', 1.200) + P('M6.400 10H15.600L16.600 19L20.400 40Q11 43 1.600 40L5.400 19Z', '#fbfbf6') + P('M5.400 19H16.600L17 21.600H5Z', '#dfe2dd') + L('M8 24L6.600 39M14 24L15.400 39', '#dfe2dd', 1) + R(8, 28, 6, 6, '#eef0ea', 0.6) }],
      ['svg', 150, 0, 24, 24, { svg: L('M12 0V10', '#4a4033', 1.4) + P('M2 18L8 9H16L22 18Z', '#f3f6f1') + E(12, 18, 10, 2.200, '#ffe9ae') + C(12, 19.600, 2.600, '#fff8da') }],
      photo('ph_kitchen', 'kitchen', 22, 18, '!same_kitchen')
    ]),
    ways: { w: [22, 118], d: [65, 116], out: [343, 118], s: [180, 194] }, stand: [[156, 192], [264, 192]], who: { nora: [156, 192] }
  };
  function jarsOnBig(x, y, w) { return each(6, function (i) { var bw = w / 6, c = ['#c9b48c', '#b9695a', '#8fa9a0', '#d8b25e', '#7f8fb0', '#c98f6a'][i]; return R(x + i * bw + 0.600, y - 14, bw - 1.600, 14, c, 1.4) + R(x + i * bw + 1.2, y - 16.400, bw - 2.800, 3.2, '#efe6d0', 0.8) + R(x + i * bw + 1.600, y - 9.600, bw - 3.600, 4.200, '#fbf6e8', 0.4); }); }
  ROOMS.cellar = {
    wall: '#cfcabb', paper: 'rough', skirt: false, floor: 'stone', floorc: '#8b8577', y: 132, night: 0.36, nightc: '#141a2a', dim: LATE,
    glow: [[205, 58, 84, '#ffe0a0'], [335, 42, 34, '#ff6a4d'], [28, 60, 40, '#ffe9bd']],
    put: flat([
      ['svg', 0, 0, 360, 14, { svg: each(8, function (i) { return R(8 + i * 48, 0, 12, 14, '#5f4a36') + R(8 + i * 48, 11, 12, 3, '#4a3828'); }) + R(0, 0, 360, 5, '#6f5842') }],
      ['stairs', 2, 34, 58, 100, { c: '#8f7050', c2: '#5a432e', n: 9, flip: 1 }],
      // the kitchen door is open at the top of them
      ['svg', 0, 14, 80, 124, { svg: P('M0 0H26L70 118H0Z', '#ffe7b0', op(0.13)) + P('M0 0H14L40 118H0Z', '#ffe7b0', op(0.13)) }],
      ['svg', 68, 78, 66, 58, { id: 'coalbin', svg: E(33, 57, 36, 3, '#000', op(0.22)) + P('M3 26Q10 6 22 12T44 4T63 26Z', '#1a181c') + each(22, function (i) { return C(8 + (i * 13.7) % 50, 22 - (i * 7) % 15, 3.2, ['#2a272e', '#121114', '#35313a'][i % 3]); }) + R(0, 26, 66, 31, '#7f6245', 1) + each(4, function (i) { return R(0, 33 + i * 7.4, 66, 1.2, '#5a4430'); }) + R(-2, 23, 5, 34, '#6b5239') + R(63, 23, 5, 34, '#6b5239') + L('M44 24L62 -12', '#b38a56', 3) + P('M57 -13l8-7 5 5-7 8z', '#8d9aa2') }],
      ['svg', 144, 90, 82, 46, { id: 'cot', svg: rodBed(82, 46, { c: '#8d9aa2', quilt: '#a3523c', rods: 3 }) }],
      ['svg', 180, 105, 22, 9, { svg: P('M0 7L10 1L21 6L11 9Z', '#4f6b8c') + P('M1 6.200L10 0.600L20 5.200L11 8Z', '#6f8db0') }],
      ['shelf', 152, 58, 46, 18, { seed: 14 }],
      ['svg', 199, 42, 16, 32, { svg: oilLamp(15, 31) + R(-4, 31, 24, 2.600, '#8a6846') }],
      // peaches, by the year
      ['svg', 238, 26, 64, 108, { id: 'preserves', svg: E(32, 108, 34, 2.600, '#000', op(0.22)) + R(0, 0, 3.4, 108, '#6b4e34') + R(60.6, 0, 3.4, 108, '#6b4e34') + each(5, function (j) { return R(0, 20 + j * 21, 64, 3, '#8a6846') + each(7, function (i) { if (j === 1 && i === 4) return R(5 + i * 8, 6 + j * 21, 6.600, 14, '#cfe0df', 1.4, op(0.8)) + E(8.2 + i * 8, 18.600 + j * 21, 2, 0.8, '#aeb8bd'); var c = j === 3 ? ['#b9473a', '#a63f2b'][i % 2] : ['#e39a3f', '#eaa94f', '#dd8c35'][(i + j) % 3]; return R(5 + i * 8, 6 + j * 21, 6.600, 14, c, 1.4) + R(5.400 + i * 8, 4 + j * 21, 5.8, 3, '#d9d2bd', 0.6) + R(6 + i * 8, 11 + j * 21, 4.600, 4.400, '#fbf6e8', 0.3); }); }) }],
      ['door', 318, 56, 34, 78, { c: '#574232', frame: '#8f7d63', flip: 1 }],
      ['svg', 327, 34, 16, 16, { svg: R(4, 0, 8, 4, '#4a4033', 1) + C(8, 8, 9, '#ff5a3c', op(0.3)) + C(8, 8, 4.600, '#ff5a3c') + C(6.600, 6.4, 1.4, '#ffc0a8') }],
      photo('ph_cellar', 'cellar', 92, 26, '!same_cellar')
    ]),
    ways: { u: [24, 48], e: [336, 118] }, stand: [[180, 190]]
  };
  ROOMS.darkroom = {
    wall: '#5a1a15', paper: 'brick', skirt: false, floor: 'stone', floorc: '#3c1310', y: 132, night: 0.3, nightc: '#1c0302',
    glow: [[166, 34, 150, '#ff5a3c'], [160, 100, 90, '#ff7a55']],
    put: flat([
      ['door', 6, 56, 32, 78, { c: '#6b2a20', frame: '#8a3a2c' }],
      ['svg', 150, 0, 32, 40, { svg: L('M16 0V12', '#2a0a07', 1.600) + P('M4 26L10 11H22L28 26Z', '#2a0a07') + E(16, 26, 12, 3, '#ff8a66') + C(16, 28, 5, '#ffb39a') }],
      // prints on a line: troopers in rows, a cat, small rooms
      ['svg', 52, 22, 200, 48, { id: 'prints_line', svg: L('M0 6Q100 22 200 4', '#e9b9a6', 1.1) + each(7, function (i) { var x = 6 + i * 27.600, y = 7 + Math.sin((x + 10) / 200 * Math.PI) * 11; if (i === 3) return ''; return at(x, y, '<g transform="rotate(' + ((i % 3) * 3 - 3) + ' 10 0)">' + R(0, 0, 21, 24, '#f3b49c') + R(1.600, 1.600, 17.800, 17, '#8f3a2c') + [each(6, function (k) { return C(4 + (k % 3) * 6.4, 6 + Math.floor(k / 3) * 7, 1.800, '#f3b49c') + R(2.200 + (k % 3) * 6.4, 8 + Math.floor(k / 3) * 7, 3.800, 3.600, '#d98a72'); }), P('M5 17q0-9 5-9t5 9zM5.600 9l-1-4 3 2zM14.400 9l1-4-3 2z', '#f3b49c'), R(4, 5, 13, 11, '#d98a72') + R(6, 8, 3, 8, '#5a1a15') + R(11, 7, 4, 4, '#f3d0c0'), '', R(4, 9, 13, 8, '#d98a72') + P('M3 9L10.500 4L18 9Z', '#f3b49c'), R(3.600, 11, 14, 3, '#f3b49c') + L('M5 14v3M16 14v3', '#f3b49c', 1.2) + C(10, 8, 2.200, '#f3d0c0'), R(5, 4, 4, 13, '#d98a72') + C(7, 7, 1.800, '#f3d0c0') + R(12, 9, 5, 8, '#d98a72')][i] + '</g>' + R(8.500, -4, 3, 7, '#e2c0a0', 0.6)); }) }],
      card('card_dark', 142, 32, 4),
      ['svg', 226, 26, 11, 74, { if: 'has:strip', svg: R(3, -6, 4, 8, '#e2c0a0', 0.6) + P('M0 0H11Q8 38 12 74H1Q-3 38 0 0Z', '#2a0a07') + each(8, function (i) { return R(2.4 - Math.sin(i / 7 * 3.1) * 1.8, 3 + i * 9, 6.4, 6.600, '#d98a72', 0.4); }) }],
      // the bench, the sink, the three trays
      ['svg', 52, 92, 176, 46, { svg: E(88, 45, 90, 3, '#000', op(0.25)) + R(4, 12, 5, 33, '#3a120d') + R(167, 12, 5, 33, '#3a120d') + R(0, 6, 176, 8, '#8a3a2c', 1) + R(0, 6, 176, 2, '#b8573f', 1) + R(10, 14, 156, 4, '#5a1f17') + R(8, 24, 160, 4, '#5a1f17') + each(5, function (i) { return R(60 + i * 18, 28 - 12, 10, 8 + (i % 2) * 2, '#3a120d', 1); }) }],
      ['svg', 58, 76, 42, 30, { svg: P('M2 20H40L36 32H6Z', '#c9705a') + R(0, 18, 42, 3.600, '#e08a70', 1.2) + L('M28 18V6q0-4-6-4h-3v5', '#e0a48f', 2.400) + C(19, 13.600, 1.1, '#ffd0bd') }],
      ['svg', 106, 84, 112, 16, { id: 'trays', svg: each(3, function (i) { return at(i * 38, 0, P('M0 4H34L30 15H4Z', ['#f0d3c6', '#e8bdaa', '#f0d3c6'][i]) + P('M3 6H31L29 9.400H5Z', '#7a2418') + (i === 1 ? P('M10 6.600h13l1.600 2.200H9z', '#ffe9df') : '') + R(8, 16, 18, 5, '#f7ded3', 0.5) + L('M11 18.600h12', '#7a2418', 0.9)); }) }],
      ['svg', 254, 30, 96, 42, { id: 'cans', svg: R(-2, 38, 100, 4, '#7a2f22', 1) + R(6, 42, 3, 7, '#5a1f17') + R(86, 42, 3, 7, '#5a1f17') + each(4, function (i) { return R(i * 11, 16, 9, 22, '#6b1f15', 1.6) + R(2.600 + i * 11, 10, 4, 7, '#6b1f15', 1) + R(1.400 + i * 11, 24, 6.400, 7, '#f7ded3', 0.4); }) + each(5, function (i) { return R(48, 32 - i * 5.600, 22, 5, i % 2 ? '#c9705a' : '#d98a72', 1.4) + R(54, 33 - i * 5.600, 10, 2.600, '#f7ded3', 0.3); }) + each(4, function (i) { return R(73, 32 - i * 5.600, 22, 5, i % 2 ? '#d98a72' : '#b8573f', 1.4) + R(79, 33 - i * 5.600, 10, 2.600, '#f7ded3', 0.3); }) }],
      ['svg', 258, 82, 58, 56, { id: 'viewer', svg: E(29, 55, 28, 2.600, '#000', op(0.25)) + L('M8 28L5 55M50 28L53 55', '#5a1f17', 4) + R(0, 24, 58, 5, '#8a3a2c', 1) + R(16, 4, 26, 20, '#3a120d', 2) + R(20, 7, 18, 12, '#ffe3d6', 1) + C(10, 2, 8, '#c9705a') + C(10, 2, 2.4, '#3a120d') + C(48, 2, 8, '#c9705a') + C(48, 2, 2.4, '#3a120d') + L('M42 14H50V20', '#e0a48f', 2.4) + C(50, 21.600, 2.400, '#ffd0bd') }],
    ]),
    ways: { w: [22, 116] }, stand: [[242, 190], [120, 190]], who: { jude: [242, 190] }
  };
  function trestles() { return each(2, function (k) { return at(k ? 116 : 16, 30, L('M6 0L0 26M18 0L24 26M2 18H22', '#94704a', 4) + R(0, -3, 24, 5, '#b38a5a', 1)); }); }
  ROOMS.shop = {
    wall: '#8d6d4b', paper: 'plank', skirt: false, floor: 'board', floorc: '#a37f59', y: 132, night: 0.24, dim: LATE,
    glow: [[166, 44, 96, '#ffe0a0'], [292, 116, 44, '#ffa85a']],
    put: flat([
      // what the rafters are full of: table leaves, bed rails, a sleigh runner, a bundle of old balusters
      ['svg', 0, 0, 360, 40, { id: 'rafters', svg: P('M0 0H360V8H0Z', '#5f452d') + each(5, function (i) { return R(20 + i * 76, 8, 9, 26, '#6b4e34') + L('M' + (24 + i * 76) + ' 26L' + (44 + i * 76) + ' 8', '#6b4e34', 5); }) + R(0, 26, 360, 8, '#75573a') + R(0, 26, 360, 2, '#97744f') + R(60, 20, 96, 5, '#a8764a', 1) + R(74, 15, 70, 5, '#8a5a3c', 1) + L('M176 24Q176 12 194 14H262', '#7a3f2e', 4) + each(6, function (i) { return L('M' + (276 + (i % 3)) + ' ' + (13 + i * 2.2) + 'H' + (330 - (i % 2) * 4), i % 2 ? '#7d432f' : '#92533c', 2.4) + E(292 + (i % 2) * 3, 13 + i * 2.2, 5, 1.8, i % 2 ? '#7d432f' : '#92533c'); }) + L('M288 10v16M318 10v16', '#e6d6b0', 1.4) }],
      ['doors', 6, 48, 50, 84, { c: '#6b4f36', frame: '#4c3826' }],
      ['door', 72, 58, 29, 74, { c: '#64806a', frame: '#c9b48a', glass: '#ffd98a' }],
      win(128, 46, 34, 34, { c: '#d9c8a2', seed: 3 }),
      ['svg', 170, 46, 36, 36, { svg: R(-2, -2, 40, 3, '#6b4e34') + L('M4 1v7M14 1v5M24 1v6M33 1v5', '#4c3826', 1) + P('M1 8h6v18l-3 6-3-6z', '#8d9aa2') + R(11, 6, 6, 12, '#a8764a', 1) + R(12.600, 18, 2.800, 14, '#8d9aa2') + P('M22 7h5l3 22h-4z', '#8d9aa2') + R(31, 6, 4, 9, '#a8764a', 1) + R(31.800, 15, 2.400, 15, '#8d9aa2') }],
      ['workbench', 112, 94, 104, 40, { c: '#a87b4e' }],
      ['svg', 150, 80, 60, 15, { svg: each(5, function (i) { var w = 7 + i * 2.2, x = i * 11 + i * i * 0.2; return R(x, 14 - w * 0.5, w, w * 0.5, '#b98a58', 1) + P('M' + r1(x + w * 0.3) + ' ' + r1(14 - w * 0.5) + 'l' + r1(w * 0.3) + ' ' + r1(-w * 0.4) + 'l' + r1(w * 0.12) + ' ' + r1(w * 0.4) + 'z', '#7b5636'); }) }],
      ['svg', 116, 74, 24, 21, { id: 'gluebench', svg: E(10, 20, 11, 1.800, '#000', op(0.2)) + R(2, 14, 16, 6, '#3d4244', 1) + P('M3 6H17L16 15H4Z', '#5d6669') + E(10, 6, 7.400, 1.800, '#8a5a2c') + L('M12 6L17 -6', '#c99c68', 2) + R(15, -10, 4, 6, '#d9c08a', 1, 'transform="rotate(22 17 -7)"') + L('M8 2q-2-3 0-6', '#fff', 1, op(0.4)) }],
      ['svg', 216, 50, 14, 24, { svg: C(7, 1.600, 1.600, '#33302c') }],
      ['svg', 216, 50, 14, 24, { id: 'bellnail', if: '!held:bellbook', svg: C(7, 1.600, 1.600, '#33302c') + L('M7 2L3 7M7 2l4 5', '#e6d6b0', 0.9) + R(0, 6, 14, 18, '#a8413a', 0.8) + R(1.600, 8.600, 10.800, 7, '#f3ead6', 0.4) + T(7, 14, 4.600, '#3a3028', 'BELL', { b: 1 }) + R(0, 6, 2.200, 18, '#7d2f2a') }],
      ['svg', 224, 92, 56, 44, { id: 'lathe', svg: E(28, 43, 28, 2.600, '#000', op(0.2)) + L('M8 16L4 43M48 16L52 43M6 32H50', '#4c5254', 3.600) + R(0, 13, 56, 5, '#5d6669', 1) + R(3, 2, 9, 12, '#6f7a7e', 1) + R(46, 4, 7, 10, '#6f7a7e', 1) + R(12, 6, 35, 4, '#c4794a') + E(20, 8, 4, 4, '#c4794a') + E(36, 8, 4.600, 4.200, '#d08a5a') + R(26, 5, 4, 6, '#a65f38') + C(10, 34, 8, 'none', 'stroke="#4c5254" stroke-width="2.4"') }],
      ['stove', 284, 90, 26, 44, {}],
      ['svg', 318, 52, 42, 82, { id: 'stall', svg: R(-3, -4, 48, 86, '#5a4129') + R(0, 0, 42, 40, '#231a12') + P('M0 34Q14 26 22 32T42 30V40H0Z', '#c9a55a') + R(0, 40, 42, 42, '#7b5a3a') + L('M2 42L40 80M40 42L2 80', '#94704a', 3.400) + R(0, 40, 42, 3, '#94704a') + R(-2, -15, 46, 11, '#33251a', 1) + T(21, -6.800, 7.4, '#e6c88a', 'DUCHESS', { b: 1, len: 38 }) + P('M16 8q0-6 5-6t5 6q0 5-1.600 8h-2q1.600-4 1.600-8 0-3-3-3t-3 3q0 4 1.600 8h-2Q16 13 16 8Z', '#aeb8bd') }],
      // the long box, dovetailed, in new cherry
      ['svg', 74, 132, 158, 58, { id: 'longbox', if: 'ch<4', svg: E(79, 57, 78, 3.600, '#000', op(0.22)) + trestles() + P('M6 4H152L158 9H0Z', '#d98b5e') + R(0, 9, 158, 20, '#b5603a') + L('M0 9H158', '#e0a078', 1.6) + L('M6 15q50-3 90 1t56-1M4 22q40 3 80 0t70 1', '#99492b', 0.8) + each(2, function (k) { return each(3, function (i) { return P('M' + (k ? 158 : 0) + ' ' + (11 + i * 6) + 'l' + (k ? -7 : 7) + '-1v4.600l' + (k ? 7 : -7) + '-1z', '#e0a078'); }); }) + E(44, 19, 6, 1.4, BRASS) + E(114, 19, 6, 1.4, BRASS) }],
      ['svg', 74, 132, 158, 58, { id: 'longbox', if: 'ch>=4', svg: E(28, 57, 17, 2.400, '#000', op(0.2)) + E(128, 57, 17, 2.400, '#000', op(0.2)) + trestles() }],
      ['svg', 78, 176, 200, 20, { if: 'ch<4', svg: each(16, function (i) { var x = (i * 53) % 190, y = 6 + (i * 7) % 12; return L('M' + x + ' ' + y + 'q3-5 6 0t5-1', i % 3 ? '#e0b184' : '#cf8f66', 1.4); }) }],
      ['svg', 156, 0, 20, 40, { svg: L('M10 0V26', '#33302c', 1.2) + P('M1 34L6 25H14L19 34Z', '#4a5a50') + C(10, 35, 3.4, '#fff3cc') }]
    ]),
    ways: { w: [31, 114], in: [86, 112] }, stand: [[262, 190], [54, 190]], who: { ezekiel: [262, 190] }
  };
  // ---------------------------------------------------------------- the front of the house, from the drive
  function mixc(a, b, k) { var f = function (h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, x = f(a), y = f(b); return '#' + x.map(function (v, i) { var q = Math.round(v + (y[i] - v) * k).toString(16); return q.length < 2 ? '0' + q : q; }).join(''); }
  function face(kind) {
    var nt = kind === 'night', dk = kind === 'dusk', sky = nt ? ['#0d1526', '#24324f'] : dk ? ['#6a72a6', '#eeb08c'] : ['#bcd2e2', '#eef3f4'], wallc = nt ? '#46505f' : dk ? '#8f8a9c' : '#c9cdc6', trim = nt ? '#5d6878' : dk ? '#b3aebc' : '#eef0ea', roof = nt ? '#232c40' : dk ? '#4d5272' : '#eef3f6', dark = nt ? '#141b2a' : dk ? '#393a52' : '#5b6b78', lit = '#ffd98a';
    var s = R(-360, -200, 1080, 360, sky[0]) + each(12, function (i) { return R(-360, 4 + i * 9.4, 1080, 160, mixc(sky[0], sky[1], (i + 1) / 12)); });
    if (nt) s += each(46, function (i) { return C((i * 83) % 360, (i * 37) % 92, 0.5 + (i % 4) * 0.22, '#fff', op(0.75)); }) + C(312, 26, 10, '#eef0dc') + C(316.600, 23, 9, sky[0]);
    if (!nt && !dk) s += each(22, function (i) { return C((i * 61) % 360, (i * 43) % 130, 1, '#fff', op(0.9)); });
    // the hill, the town, the chapel, and the one electric sign
    s += P('M-360 118Q-60 92 60 112T360 100T720 112V160H-360Z', nt ? '#17233a' : dk ? '#6a6f93' : '#dfe8ec') + each(7, function (i) { var x = 2 + i * 13.600 + (i % 2) * 3, y = 121 + (i * 5) % 7; return i > 0 && i < 3 ? '' : R(x, y, 10, 8, nt ? '#263349' : dk ? '#7a7b98' : '#a9b3ba') + P('M' + (x - 1.600) + ' ' + y + 'L' + (x + 5) + ' ' + (y - 5) + 'L' + (x + 11.600) + ' ' + y + 'Z', nt ? '#1c2639' : dk ? '#5a5d80' : '#f3f7f9') + R(x + 3.600, y + 2.600, 2.600, 3, nt || dk ? lit : '#6c7a86'); });
    // the house: a tower, five windows upstairs, a porch
    s += P('M92 64L112 38H262L282 64Z', roof) + each(5, function (i) { return L('M' + r1(108 - i * 3.6) + ' ' + r1(43 + i * 4.600) + 'H' + r1(266 + i * 3.600), nt ? '#2c3750' : dk ? '#5d6284' : '#dbe3e8', 0.8); }) + each(2, function (k) { return R(k ? 250 : 112, 26, 10, 18, nt ? '#4a3a40' : dk ? '#7d6470' : '#a86b5a') + R(k ? 248 : 110, 24, 14, 3, trim); });
    s += R(100, 62, 174, 84, wallc) + each(20, function (i) { return R(100, 65 + i * 4.100, 174, 0.7, nt ? '#3d4756' : dk ? '#837e91' : '#b7bcb5'); }) + R(96, 60, 182, 4, trim) + R(98, 98, 178, 2.600, trim);
    s += R(158, 10, 58, 54, wallc) + each(12, function (i) { return R(158, 14 + i * 4.1, 58, 0.7, nt ? '#3d4756' : dk ? '#837e91' : '#b7bcb5'); }) + P('M148 14L170 -8H204L226 14Z', roof) + R(147, 12, 80, 3.400, trim) + R(158, 60, 58, 4, trim);
    // the tower window: five feet of little house, with its lights on
    s += R(171, 24, 32, 30, trim, 1) + R(174, 27, 26, 24, nt ? '#3b2f1c' : dk ? '#5a4a3a' : '#54606a') + P('M178 40l9-7 9 7z', nt || dk ? '#8a6a34' : '#6d7780') + R(179, 40, 16, 9, nt || dk ? lit : '#a9b1b4') + each(8, function (i) { return R(180 + (i % 4) * 3.800, 41 + Math.floor(i / 4) * 4, 2.800, 3, nt || dk ? '#fff1c0' : '#dfe5e6'); }) + L('M187 27V51M174 39H200', trim, 1.4);
    // upstairs: two lit, one colored, two shuttered (and painted over)
    var pane = function (x, y, w, h, c) { return R(x - 2, y - 2, w + 4, h + 4, trim, 0.6) + R(x, y, w, h, c) + L('M' + (x + w / 2) + ' ' + y + 'V' + (y + h) + 'M' + x + ' ' + (y + h * 0.45) + 'H' + (x + w), trim, 1.1); };
    var open5 = dk; // for once they all belong to somebody
    s += pane(110, 70, 13, 21, nt || dk ? lit : dark) + pane(135, 70, 13, 21, nt || dk ? '#e9c06a' : dark) + at(180.500, 69, thrift(13, 23, !nt)) + each(2, function (k) { var x = k ? 246 : 221; return open5 ? pane(x, 70, 13, 21, lit) + R(x - 8.600, 69, 5.600, 23, '#6f7f86') + R(x + 16, 69, 5.600, 23, '#6f7f86') : R(x - 2, 68, 17, 25, trim, 0.6) + R(x, 70, 6.200, 21, nt ? '#586374' : '#d3d6cf') + R(x + 6.800, 70, 6.200, 21, nt ? '#586374' : '#d3d6cf') + each(6, function (i) { return L('M' + (x + 1) + ' ' + (72.600 + i * 3.200) + 'h4.200M' + (x + 7.800) + ' ' + (72.600 + i * 3.200) + 'h4.200', nt ? '#465062' : '#b4b9b1', 0.8); }); });
    // downstairs: the dining room (half a curtain), the study
    s += each(2, function (k) { var x = k ? 134 : 110; return pane(x, 106, 14, 28, nt || dk ? '#c98f4a' : dark) + R(x, 106, 14, 13, nt || dk ? '#a8743a' : '#8a7248'); }) + pane(226, 106, 14, 28, nt ? '#8fae74' : dk ? lit : dark) + pane(250, 106, 14, 28, nt ? '#8fae74' : dk ? lit : dark);
    // the porch, with a lamp in it
    s += R(164, 96, 46, 4, trim) + P('M160 97L170 90H204L214 97Z', roof) + R(173, 102, 28, 42, nt ? '#2b3342' : '#7d6a5c') + R(178, 105, 18, 39, nt ? '#5b2f2a' : '#9a4a3c') + R(180.600, 108, 12.800, 14, nt || dk ? lit : '#a9b7ba', 0.6) + R(180.600, 126, 12.800, 14, nt ? '#4a2521' : '#7f3b30', 0.6) + C(193.600, 125, 1.100, BRASS) + R(165, 100, 3.400, 46, trim) + R(205.600, 100, 3.400, 46, trim) + P('M160 146H214L218 151H156Z', nt ? '#4c5666' : dk ? '#8f8c9c' : '#e9eef0') + P('M156 151H218L223 157H151Z', nt ? '#434d5d' : dk ? '#837f91' : '#dfe6e9') + (nt || dk ? each(5, function (i) { return E(187, 103, 30 - i * 5, 19 - i * 3, '#ffe2a0', op(0.09)); }) : '') + R(185, 99, 4, 5, nt || dk ? '#fff1c0' : '#cfd6d8', 1);
    return s;
  }
  function chapel(kind) { var nt = kind === 'night', dk = kind === 'dusk', w = nt ? '#3a475c' : dk ? '#8d8ba6' : '#e6e9e6', r = nt ? '#1c2639' : dk ? '#5a5d80' : '#f6f9fa'; return R(8, 24, 24, 20, w) + P('M5 25L20 13L35 25Z', r) + R(0, 6, 12, 38, sh(w, 0.08)) + R(-1.600, 4, 15.200, 3, sh(w, 0.2)) + R(2.600, 10, 6.800, 8, nt ? '#121a28' : '#4a5560') + P('M4 17q0-5 2-5t2 5z', BRASS) + P('M0 4L6 -3L12 4Z', r) + each(2, function (i) { return P('M' + (16 + i * 8) + ' 40V33a2.400 2.400 0 0 1 4.800 0V40Z', nt || dk ? '#ffd98a' : '#6c7a86'); }); }
  function lodge(kind) { var nt = kind === 'night', dk = kind === 'dusk'; return R(4, 10, 40, 22, nt ? '#34405a' : dk ? '#7f7f9c' : '#b9a698') + R(2, 8, 44, 3, nt ? '#46536e' : '#cfd4d6') + each(4, function (i) { return R(8 + i * 9, 23, 5, 6, nt || dk ? '#e9b96a' : '#6c7a86'); }) + R(3, 12, 42, 8.600, '#1b1517', 1) + (nt || dk ? R(1, 10, 46, 12.600, '#ff4a36', 2, op(0.2)) : '') + T(24, 18.600, 5.600, nt || dk ? '#ff6a52' : '#c9584a', 'ODD FELLOWS', { b: 1, len: 38 }); }
  function sticks(w, h, snow) { return P('M0 ' + (h - 6) + 'Q' + w / 2 + ' ' + (h - 12) + ' ' + w + ' ' + (h - 6) + 'V' + h + 'H0Z', snow ? '#f3f7f9' : '#33302b') + each(Math.floor(w / 13), function (i) { var x = 7 + i * 13; return L('M' + (x - 3) + ' ' + (h - 7) + 'L' + (x + 1.600) + ' 2M' + x + ' ' + (h - 7) + 'L' + (x - 0.600) + ' 0M' + (x + 3) + ' ' + (h - 7) + 'L' + (x - 2.600) + ' 3', '#8a7455', 1.2) + L('M' + (x - 2.600) + ' ' + r1(h * 0.42) + 'h5', '#d8c391', 1.4); }); }
  // a county Ford, side on, with its nose to the right; whoever is in it looks out of the near window
  function ford(w, h) {
    return E(w * 0.5, h - 1, w * 0.54, 4, '#000', op(0.35)) + P('M-10 ' + r1(h * 0.62) + 'Q-8 ' + r1(h * 0.5) + ' 8 ' + r1(h * 0.48) + 'L22 8Q26 0 38 0H88Q98 0 104 8L118 ' + r1(h * 0.46) + 'H' + (w - 22) + 'Q' + (w - 4) + ' ' + r1(h * 0.48) + ' ' + (w - 2) + ' ' + r1(h * 0.66) + 'V' + r1(h * 0.86) + 'H-10Z', '#1d2129') + P('M30 8Q32 5 40 5H64V' + r1(h * 0.47) + 'H20Z', '#ffe3a4', op(0.35)) + P('M69 5H87Q93 5 97 10L110 ' + r1(h * 0.47) + 'H69Z', '#ffe3a4', op(0.5)) + R(-10, h * 0.5, w - 6, 1.600, '#4a525f') + L('M66.500 4V' + r1(h * 0.84) + 'M112 ' + r1(h * 0.5) + 'V' + r1(h * 0.84), '#343b48', 1.2) + R(72, h * 0.55, 8, 2, '#aeb8bd', 1) +
      P('M' + r1(w * 0.2) + ' ' + r1(h * 0.88) + 'a17 17 0 0 1 34 0z', '#12151b') + P('M' + r1(w * 0.74) + ' ' + r1(h * 0.88) + 'a17 17 0 0 1 34 0z', '#12151b') + each(2, function (k) { var x = (k ? w * 0.74 : w * 0.2) + 17; return C(x, h - 11, 11, '#0b0d11') + C(x, h - 11, 6, '#8d9aa2') + C(x, h - 11, 2.600, '#4c5254'); }) + E(w - 7, h * 0.6, 4, 5, '#d9dfe0') + R(w - 3, h * 0.78, 6, 4, '#aeb8bd', 1) +
      C(91, h * 0.68, 6.600, '#d8ae45') + P(star(91, h * 0.68, 5), '#1d2129') + R(56, -5, 9, 5, '#8a2f2a', 1.600) + L('M' + (w - 34) + ' ' + r1(h * 0.55) + 'h18M' + (w - 34) + ' ' + r1(h * 0.62) + 'h18', '#343b48', 1.2);
  }
  function star(x, y, r) { var d = ''; for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; d += (i ? 'L' : 'M') + r1(x + Math.sin(a) * q) + ' ' + r1(y - Math.cos(a) * q); } return d + 'Z'; }
  ROOMS.drive = {
    wall: '#141d30', paper: 'none', skirt: false, floor: 'earth', floorc: '#3f424a', y: 150, night: 0.1, dim: [['ch=4', 0], ['ch>=5', 0]],
    glow: [[187, 112, 60, '#ffe2a0'], [140, 100, 60, '#ffe2a0']],
    put: flat([
      [['ch<4', 'night'], ['ch=4', 'day'], ['ch>=5', 'dusk']].map(function (k) { return ['svg', 0, 0, 360, 158, { if: k[0], svg: face(k[1]) }]; }),
      [['ch<4', 'night'], ['ch=4', 'day'], ['ch>=5', 'dusk']].map(function (k) { return ['svg', 16, 74, 36, 46, { id: 'chapel', if: k[0], svg: chapel(k[1]) }]; }),
      [['ch<4', 'night'], ['ch=4', 'day'], ['ch>=5', 'dusk']].map(function (k) { return ['svg', 52, 92, 46, 32, { if: k[0], svg: lodge(k[1]) }]; }),
      ['svg', 100, 4, 174, 88, { id: 'housefront', svg: '' }],
      ['svg', -360, 146, 1080, 60, { if: 'ch>=4', svg: P('M0 6Q180 -2 360 5T720 4T1080 6V60H0Z', '#eef3f6') + each(9, function (i) { return E(380 + i * 40, 30 + (i * 13) % 20, 16, 1.400, '#d5dfe6'); }) }],
      // gravel, up to the steps
      ['svg', 90, 150, 200, 50, { if: 'ch<4', svg: P('M66 6H128L176 50H0Z', '#5b5c60') + each(40, function (i) { return E(30 + (i * 37) % 130, 9 + (i * 11) % 38, 1.600, 0.8, i % 2 ? '#74757a' : '#494b51'); }) }],
      ['svg', 90, 150, 200, 50, { if: 'ch>=4', svg: L('M76 8Q60 26 14 48M116 8Q126 28 160 48', '#bccad3', 5) + L('M76 8Q60 26 14 48M116 8Q126 28 160 48', '#a9b9c4', 1.200, 'stroke-dasharray="3 3"') }],
      // Ezekiel's, around the side, with the stove lit
      ['svg', 300, 92, 60, 62, { svg: P('M-4 24L28 4L60 24Z', '#2a2f3c') + R(0, 23, 60, 36, '#4a4138') + each(7, function (i) { return R(4 + i * 8, 23, 0.8, 36, '#3a332c'); }) + R(8, 30, 14, 12, '#ffd98a', 0.6) + L('M15 30V42M8 36H22', '#4a4138', 1.400) + R(32, 30, 22, 29, '#33291f') + R(34, 32, 18, 27, '#5d4a36') + L('M34 32L52 59M52 32L34 59', '#46382a', 1.600) + each(4, function (i) { return E(15, 62, 26 - i * 5, 5 - i, '#ffd98a', op(0.08)); }) }],
      ['svg', 300, 92, 60, 30, { if: 'ch>=4', svg: P('M-6 25L28 2L62 25L60 27L28 7L-4 27Z', '#eef3f6') }],
      ['svg', 104, 136, 44, 24, { id: 'beds', if: 'ch<4', svg: sticks(44, 24) }], ['svg', 226, 136, 60, 24, { id: 'beds', if: 'ch<4', svg: sticks(60, 24) }],
      ['svg', 104, 136, 44, 24, { id: 'beds', if: 'ch>=4', svg: sticks(44, 24, true) }], ['svg', 226, 136, 60, 24, { id: 'beds', if: 'ch>=4', svg: sticks(60, 24, true) }],
      ['svg', -14, 122, 166, 68, { id: 'pikecar', if: 'ch>=2 ch!=4', svg: ford(166, 68) }],
      ['svg', -20, 104, 128, 82, { if: 'ch=4', svg: E(62, 80, 68, 4, '#000', op(0.2)) + R(0, 6, 126, 62, '#6f8a9a', 8) + R(0, 6, 126, 8, '#eef3f6', 5) + R(0, 42, 126, 4, '#e6dcc0') + each(5, function (i) { return R(8 + i * 20, 18, 16, 18, '#27323b', 2); }) + R(108, 18, 14, 40, '#27323b', 2) + T(56, 56, 8, '#f3efe2', 'COUNTY', { b: 1 }) + each(2, function (k) { return C(k ? 98 : 26, 70, 11, '#1c1f24') + C(k ? 98 : 26, 70, 5, '#aeb8bd'); }) }]
    ]),
    ways: { n: [187, 128], e: [344, 134] }, stand: [[196, 190], [250, 190]], who: { pike: [64, 206, 154] }
  };
  ROOMS.drive.glow[0][4] = 'ch!=4'; ROOMS.drive.glow[1][4] = 'ch!=4';

  // ================================================================ THE WORKSHOP
  // The model at half its size, on a table in the middle of the room, and everything else around it.
  var MX = 90, MY = 20, MK = 0.5;
  function little(id) { var q = PLACES[id]; return [MX + q[0] * MK, MY + q[1] * MK, q[2] * MK, q[3] * MK]; }
  function mini(which, o) { o = o || {}; o.bg = false; return '<g transform="scale(' + MK + ')">' + house(which, o) + '</g>'; }
  function hot(id, box, cond) { return ['svg', box[0], box[1], box[2], box[3], { id: id, if: cond, svg: '' }]; }
  function stove(w, h, o) { // on lion's feet, with a damper in the pipe
    o = o || {};
    return E(w / 2, h, w * 0.6, 3, '#000', op(0.24)) + R(w * 0.36, -92, 10, 96, '#4d5558') + R(w * 0.36, -92, 2.600, 96, '#6b7578') + R(w * 0.36 - 2, -34, 14, 4, '#3a4043') + (o.shut ? L('M' + r1(w * 0.36 + 5) + ' -20L' + r1(w * 0.36 + 21) + ' -14', '#c23a34', 3) + L('M' + r1(w * 0.36 - 1) + ' -20h12', '#23282a', 2) : L('M' + r1(w * 0.36 + 5) + ' -20V-37', '#c23a34', 3) + L('M' + r1(w * 0.36 + 5) + ' -26v12', '#23282a', 2)) + C(w * 0.36 + 5, -20, 2.400, '#23282a') +
      R(-2, 0, w + 4, 5, '#596164', 1.600) + P('M2 5H' + (w - 2) + 'Q' + (w + 2) + ' ' + r1(h * 0.4) + ' ' + (w - 2) + ' ' + r1(h * 0.84) + 'H2Q-2 ' + r1(h * 0.4) + ' 2 5Z', '#353b3d') + R(w * 0.2, h * 0.24, w * 0.6, h * 0.34, '#23282a', 2) + (o.fire ? R(w * 0.24, h * 0.28, w * 0.52, h * 0.26, '#f09a3e', 1.600, 'class="kps-fire"') + P('M' + r1(w * 0.32) + ' ' + r1(h * 0.54) + 'q3-9 6-4q2-7 5 0q2-3 3 4z', '#ffd98a', 'class="kps-fire"') : '') + each(5, function (i) { return R(w * (0.26 + i * 0.105), h * 0.26, 1.300, h * 0.3, '#4d5558'); }) + R(w * 0.2, h * 0.66, w * 0.6, h * 0.1, '#23282a', 1) + C(w * 0.84, h * 0.4, 1.600, BRASS) + L('M3 ' + r1(h * 0.84) + 'q-5 3-3 ' + r1(h * 0.15) + 'M' + (w - 3) + ' ' + r1(h * 0.84) + 'q5 3 3 ' + r1(h * 0.15), '#23282a', 4) + L('M-7 ' + r1(h - 1) + 'v-6H' + (w + 7) + 'v6', BRASS, 1.500);
  }
  function scuttle(w, h, full) { return E(w / 2, h, w * 0.56, 1.800, '#000', op(0.22)) + L('M' + r1(w * 0.12) + ' ' + r1(h * 0.34) + 'Q' + r1(w * 0.5) + ' ' + r1(-h * 0.5) + ' ' + r1(w * 0.88) + ' ' + r1(h * 0.34), '#6b7578', 1.400) + P('M0 ' + r1(h * 0.3) + 'H' + w + 'L' + r1(w * 0.84) + ' ' + h + 'H' + r1(w * 0.16) + 'Z', '#59636a') + E(w / 2, h * 0.3, w * 0.5, h * 0.13, '#1b1d1f') + (full ? each(7, function (i) { return C(w * (0.16 + (i % 4) * 0.22 + (i > 3 ? 0.1 : 0)), h * (i > 3 ? 0.1 : 0.24), w * 0.15, i % 2 ? '#35313a' : '#17151a'); }) : L('M' + r1(w * 0.3) + ' ' + r1(h * 0.33) + 'h' + r1(w * 0.3), '#3a4043', 1)); }
  function camera(w, h) { return E(w / 2, h, w * 0.6, 2.400, '#000', op(0.2)) + L('M' + r1(w * 0.5) + ' ' + r1(h * 0.34) + 'L1 ' + (h - 1) + 'M' + r1(w * 0.5) + ' ' + r1(h * 0.34) + 'L' + (w - 1) + ' ' + (h - 1) + 'M' + r1(w * 0.5) + ' ' + r1(h * 0.34) + 'V' + (h - 4), '#a87b4e', 2.600) + L('M' + r1(w * 0.3) + ' ' + r1(h * 0.62) + 'H' + r1(w * 0.7), '#7b5a38', 1.600) + R(w * 0.14, h * 0.08, w * 0.72, h * 0.27, '#23282a', 2) + R(w * 0.14, h * 0.08, w * 0.72, 2, '#4d5558', 1) + R(-3, h * 0.15, 8, 9, '#3a4043', 1) + E(-3.600, h * 0.15 + 4.500, 2, 4.500, '#9fc0cc') + C(w * 0.42, h * 0.02, 5.600, '#33393c') + C(w * 0.42, h * 0.02, 1.800, BRASS) + C(w * 0.76, h * 0.02, 5.600, '#33393c') + C(w * 0.76, h * 0.02, 1.800, BRASS) + R(w * 0.86, h * 0.14, 5, 9, BRASS, 1) + L('M' + r1(w * 0.86 + 5) + ' ' + r1(h * 0.18) + 'h4v5', BRASS, 1.600) + R(w * 0.24, h * 0.2, 13, 5, '#f3ead6', 0.4) + L('M' + r1(w * 0.24 + 1.600) + ' ' + r1(h * 0.2 + 2.500) + 'h9', '#5d6f96', 0.8); }
  function trooper(i) { return Scene ? Scene.figure({ c: '#5d6b58', coat: true, belt: true, buttons: 1, shirt: '#d9d3bd', tie: '#3f3a33', legs: '#4c5748', patch: '#d8ae45', skin: ['#e6c0a0', '#d9a883', '#f0d0b4', '#8a5c40', '#e6c0a0', '#dcb08c'][i % 6], hair: ['#6b4a30', '#2e2620', '#c08a4a', '#1f1a17', '#8a5a38', '#4a382c'][i % 6], pose: 'hold', hold: E(0, 0, 9, 3.200, '#6f7a5e') + P('M-5 0Q-4 -6 0 -6T5 0Z', '#7d886a'), build: i % 4 === 2 ? 'stout' : i % 3 === 1 ? 'slim' : '' }) : ''; }
  function shelfOf(w, n, s) { var q = rnd(s); return R(-1, 26, w + 2, 3.200, '#7b5a38', 0.6) + R(-1, 12, w + 2, 2.600, '#7b5a38', 0.6) + each(n * 2, function (i) { var row = i < n ? 0 : 1, bw = w / n, x = (i % n) * bw, bh = row ? 9 : 8, y = row ? 26 : 12, c = ['#c9a6a0', '#a6bdb0', '#d8c48c', '#a9aecb', '#c98f6a', '#8fae8b', '#b9b2a4'][Math.floor(q() * 7)]; return R(x + 0.600, y - bh, bw - 1.200, bh, '#dfe8e6', 1, op(0.9)) + R(x + 0.600, y - bh * 0.62, bw - 1.200, bh * 0.62, c, 1) + R(x + 0.900, y - bh - 1.400, bw - 1.800, 1.800, '#8d7b5a', 0.4) + R(x + 1.300, y - bh * 0.5, bw - 2.600, 2.600, '#fbf6e8', 0.2); }); }

  ROOMS.workshop = {
    wall: '#86704f', paper: 'plank', skirt: '#4c3826', floor: 'board', floorc: '#7a5c3e', y: 132, night: 0.36, nightc: '#101426',
    dim: [['ch=0', 0.86], ['ch=4', 0], ['ch>=5', 0.26], ['scare_on !scare_lit', 0.9]],
    glow: [[180, 70, 92, '#ffe0a0', '!scare_on|scare_lit'], [122, 96, 66, '#ffe0a0', '!scare_on|scare_lit'], [238, 96, 66, '#ffe0a0', '!scare_on|scare_lit'], [180, 132, 70, '#ffe0a0', '!scare_on|scare_lit'], [34, 80, 58, '#ffe0a0', 'ch>=1 !scare_on|ch>=4'], [306, 106, 52, '#ffa85a', 'ch>=5'], [186, 24, 74, '#8fa8d8', 'scare_on !scare_lit']],
    put: flat([
      // the roof of the tower, and one window, which has the model's roof against it
      ['svg', 0, 0, 360, 132, { svg: P('M0 0H74L0 34Z', '#5a4530') + P('M360 0H286L360 34Z', '#5a4530') + L('M76 0L0 35M284 0L360 35', '#6f573c', 6) + R(0, 0, 360, 3, '#5a4530') }],
      [['ch<4', 'stars'], ['ch=4', 'fog'], ['ch>=5', 'dusk']].map(function (k, i) { return ['window', 128, 3, 104, 62, { id: 'window', if: k[0], sky: k[1], c: '#c9b48a', panes: 3, seed: 21 + i, view: i === 1 ? flakes(104, 62, 3) : i === 2 ? P('M0 38Q30 30 60 36T104 32V62H0Z', '#8a7f9c') : '' }]; }),
      // and, once, somebody standing at it
      ['svg', 181, 7, 60, 60, { if: 'scare_on !scare_lit', svg: P('M4 60Q3 38 16 33Q23 30 23 25Q17 21 18 12Q19 3 28 3Q37 3 37 13Q37 21 32 25Q32 30 40 33Q54 38 54 60Z', '#04060c') }],
      ['svg', 62, 4, 60, 30, { id: 'jars', svg: shelfOf(60, 9, 11) }], ['svg', 238, 4, 60, 30, { id: 'jars', svg: shelfOf(60, 9, 29) }],
      ['svg', 6, 32, 54, 36, { id: 'pinboard', svg: R(-2.400, -2.400, 58.800, 40.800, '#5c4632', 1) + R(0, 0, 54, 36, '#b98f5c') + at(18, 6, '<g transform="rotate(-2 10 8)">' + R(0, 0, 22, 14, '#f3e3a4') + R(0, 0, 22, 3.600, '#d8b04a') + L('M3 7h15M3 10h11', '#4a4033', 1) + '</g>') + each(4, function (i) { return C(19.600 + (i % 2) * 19, 7.400 + Math.floor(i / 2) * 11.500, 1.100, '#b04a4a'); }) + at(3, 4, R(0, 0, 11, 13, PAPER) + L('M2 4h7M2 7h6M2 10h7', '#5d6f96', 0.8) + C(5.500, 1.400, 1, '#3f6f9a')) + at(3, 20, R(0, 0, 12, 12, '#e8dcc0') + L('M2 4h8M2 7h5', '#5d6f96', 0.8) + C(6, 1.400, 1, '#b04a4a')) + at(42, 5, R(0, 0, 10, 12, '#dfe6d6') + C(5, 7, 2.600, '#8fae74')) + at(20, 22, R(0, 0, 18, 12, '#fbf6e8') + L('M4 9q0-5 4-5h3q3 0 3 5M5 4l-1-2M8 4l1-2M14 7q3-1 2-4', '#4a4a55', 0.9) + C(9, 1.200, 1, '#3f6f9a')) + at(42, 22, R(0, 0, 9, 11, PAPER) + L('M2 4h5M2 7h5', '#5d6f96', 0.8) + C(4.500, 1.200, 1, '#b04a4a')) }],
      // Monday, at nine: eleven of them, with their hats off, and three can only be seen over the roof
      ['svg', 0, 42, 88, 58, { id: 'classroom', if: 'ch=4', svg: each(4, function (i) { return at(-8 + i * 22, i % 2 ? 8 : 4, trooper(i)); }) }],
      ['svg', 272, 42, 88, 58, { id: 'classroom', if: 'ch=4', svg: each(4, function (i) { return at(-2 + i * 22, i % 2 ? 4 : 8, trooper(i + 4)); }) }],
      ['svg', 90, 24, 180, 60, { if: 'ch=4', svg: at(0, 2, trooper(8)) + at(24, 6, trooper(9)) + at(136, 3, trooper(10)) }],
      // the bench down the west wall
      ['svg', 0, 96, 88, 48, { svg: E(44, 47, 46, 3, '#000', op(0.22)) + R(3, 6, 5, 40, '#5c4229') + R(80, 6, 5, 40, '#5c4229') + R(8, 6, 72, 26, '#6f5236') + each(21, function (i) { return i % 7 < 4 && i > 13 ? '' : R(9.600 + (i % 7) * 10, 7.600 + Math.floor(i / 7) * 8, 9, 6.800, '#8a6a48', 0.6) + C(14 + (i % 7) * 10, 11 + Math.floor(i / 7) * 8, 0.8, BRASS); }) + R(-2, 0, 92, 6, '#a87b4e', 1) + R(-2, 0, 92, 1.600, '#c99c68', 0.6) }],
      // her stool, worn to a dish
      ['svg', 60, 126, 22, 34, { id: 'w_workshop_stool', if: 'ch>=1', svg: E(11, 33, 11.600, 2.200, '#000', op(0.24)) + L('M5.400 6L2 32M16.600 6L20 32', '#a87b4e', 2.600) + L('M8.600 6L7.400 30M13.400 6L14.600 30', '#7f5b39', 2) + L('M4 21H18', '#8f683f', 1.600) + P('M-1 1.600Q11 5.600 23 1.600V5Q11 9.600 -1 5Z', '#c99c68') + P('M-1 1.600Q11 5.600 23 1.600Q11 3.600 -1 1.600Z', '#e2bd8a') }],
      ['svg', 9, 119, 40, 10, { id: 'plans', svg: R(0, 0, 40, 9, '#94734f', 0.8) + R(0, 0, 40, 1.400, '#b08e68') + R(15, 3.400, 10, 2, BRASS, 1) + P('M4 0l1.600-2.400H36L38 0z', '#f3ead6') }],
      ['svg', 3, 76, 20, 20, { id: 'gluepot', svg: E(10, 19.400, 9, 1.600, '#000', op(0.2)) + R(3, 14, 14, 5.400, '#3d4244', 1) + P('M4 6H16L15 15H5Z', '#5d6669') + E(10, 6, 6.400, 1.600, '#8a5a2c') + L('M11 6L15 -4', '#c99c68', 1.800) + R(13.600, -8, 3.400, 5, '#d9c08a', 1, 'transform="rotate(20 15 -5)"') }],
      card('card_glue', 20, 88, -8),
      ['svg', 27, 66, 16, 30, { if: 'ch>=1 ch!=4 !scare_on|scare_lit', svg: oilLamp(16, 30) }],
      ['svg', 27, 66, 16, 30, { if: 'ch=0|ch=4', svg: oilLamp(16, 30, { off: true }) }],
      ['svg', 27, 66, 16, 30, { if: 'scare_on !scare_lit', svg: oilLamp(16, 30, { off: true }) }],
      // the box of figures, open, and Study No. 1
      ['svg', 44, 82, 22, 15, { id: 'figurebox', svg: P('M1 4L4 -5H21L22 4Z', '#8a5a38') + P('M4.600 -3.600H20L20.600 3H3.400Z', '#d9c08a') + R(0, 4, 22, 11, '#6d4630', 1) + R(1.600, 4.600, 18.800, 3, '#8b8781') + each(5, function (i) { return C(3.800 + i * 3.700, 5.800, 1.100, ['#e6c0a0', '#d9a883', '#f0d0b4', '#8a5c40', '#e6c0a0'][i]) + R(2.900 + i * 3.700, 6.600, 1.900, 2, ['#3d557e', '#7c828c', '#a4483c', '#46505c', '#4d8a63'][i]); }) + R(9, 7.600, 4, 3.200, BRASS, 0.6) }],
      ['svg', 66, 74, 23, 23, { id: 'study', if: '!solved:study1', svg: P('M2 23Q-1 12 3 5Q8 -1 13 1Q21 1 21 8Q24 16 21 23Z', '#c9b9a4') + L('M6 6Q3 14 4 22M11 3Q9 12 11 22M17 5Q18 13 17 22', '#a8957c', 1) + P('M2 23l3-2 3 2 3-2 3 2 3-2 4 2z', '#b3a189') }],
      ['svg', 66, 74, 23, 23, { id: 'study_done', if: 'solved:study1', svg: R(0, 1, 23, 22, '#8a6846', 1) + R(1.600, 2.600, 19.800, 15.600, '#dfe2cb') + R(1.600, 15, 19.800, 3.400, '#b5764c') + R(3, 6, 6, 10, '#8c6742') + R(2.400, 5.400, 7.200, 1.200, '#a98563') + R(11, 5, 4.600, 4.600, '#a9cfe4') + R(17, 6.400, 3.600, 10, '#7c9284') + L('M11.600 12.400h4M12 12.600l-.5 4M15.200 12.600l.5 4', '#a97a49', 1) + E(14, 17.400, 2, 0.7, '#5c1f45') + R(2, 19.600, 19, 2.600, '#6d4a30') + R(8.600, 20, 6, 1.600, BRASS, 0.4) }],
      ['svg', 66, 86, 16, 12, { id: 'lightswitch', if: 'scare_on !scare_lit', svg: R(1, 4, 14, 8, '#20242c', 1.600) + R(6, 0, 4, 6, '#d8ae45', 1) + E(8, 5, 11, 9, '#ffe2a0', op(0.2)) }],
      // the table, and the house on it
      ['svg', 84, 148, 192, 34, { svg: E(96, 32, 98, 4, '#000', op(0.26)) + R(8, 8, 8, 24, '#5c4229') + R(176, 8, 8, 24, '#5c4229') + R(14, 8, 164, 5, '#4c3621') + R(0, 1.600, 192, 7, '#94704a', 1) + R(0, 1.600, 192, 1.600, '#b98f64', 0.8) }],
      ['svg', MX, MY, 180, 131, { id: 'model', if: 'scare_on !scare_lit', svg: mini('dark', { door: 'shut' }) }],
      ['svg', MX, MY, 180, 131, { id: 'model', if: 'ch<5 scare_lit|!scare_on !solved:tinylock', svg: mini('shut') }],
      ['svg', MX, MY, 180, 131, { id: 'model', if: 'ch<5 scare_lit|!scare_on solved:tinylock', svg: mini('now') }],
      ['svg', MX, MY, 180, 131, { id: 'model', if: 'ch>=5', svg: mini('now', { clock: 1000 }) }],
      ['landing', 'passage', 'blue', 'ros', 'dining', 'garden', 'hall', 'study', 'kitchen', 'cellar'].map(function (k) { return hot('m_' + k, little(k)); }), hot('m_shop', little('workshop')),
      hot('woodlabel', [MX + 40, MY + 107, 32, 16]),
      ['svg', 200, 60, 12, 27, { id: 'tinydoor', if: 'ch=2 !solved:tinylock', svg: L('M3.600 2.600L9.300 0.600V26L3.600 23.200Z', '#fff1c0', 1) + C(4.900, 14.400, 1.100, '#ffe9a0') }],
      ['svg', 172, 36, 18, 14, { id: 'matchbox', if: 'ch>=5 !has:twelfth', svg: '<circle cx="9" cy="7" r="7.600" fill="none" stroke="#fff1c0" stroke-width=".8" stroke-dasharray="1.600 2"/>' }],
      ['svg', 168, 128, 22, 20, { id: 'envelope', if: '!env_open', svg: '<g transform="rotate(-5 11 10)">' + R(0.600, 1, 22, 15, '#000', 0.6, op(0.3)) + R(0, 0, 22, 15, '#fdf9ec', 0.8) + L('M0.600 0.800L11 8L21.400 0.800', '#cfc4a4', 0.9) + L('M5 11h12', '#5d6f96', 1.200) + '</g>' }],
      ['svg', 173, 138, 15, 17, { id: 'watch', if: 'ch>=1', svg: L('M3 16L6 4M12 16L9 4M7.500 16V8', '#a87b4e', 1.200) + C(7.500, 7.400, 5.800, '#aeb8bd') + C(7.500, 7.400, 4.600, '#fbf7ea') + C(7.500, 0.800, 1.300, '#aeb8bd') + L('M7.500 7.400V4.200M7.500 7.400L10 8.800', '#26201a', 0.9) }],
      hot('undertable', [130, 158, 46, 20], '!held:lampglass'),
      // the man who isn't in the box, on the edge of the table
      ['svg', 215, 134, 14, 21, { if: 'scare_lit !scare_done', svg: E(6.900, 20, 4.600, 1.100, '#000', op(0.3)) + '<g transform="scale(.42)">' + person('grieve') + '</g>' }],
      // east: the thermometer, the stove, the chair for company
      ['svg', 272, 38, 13, 34, { id: 'thermo', if: 'ch>=1', svg: R(0, 0, 13, 34, '#f6f0e0', 1) + R(0, 0, 13, 34, 'none', 1, 'stroke="#8a6846" stroke-width="1.200"') + '<path d="M4 6V25a2.600 2.600 0 0 0 5.200 0V6" fill="none" stroke="#c9d6d6" stroke-width="2.400"/>' + L('M4 14V25a2.600 2.600 0 0 0 5.200 0V11', '#c23a34', 1.200) + L('M2 8h1.200M2 12h1.200M2 16h1.200M2 20h1.200M10.400 8h1.200M10.400 12h1.200M10.400 16h1.200M10.400 20h1.200', '#4a4033', 0.6) }],
      card('card_warm', 272, 75, 5),
      ['svg', 292, 92, 32, 42, { id: 'stove', if: 'ch<5', svg: stove(32, 42, {}), model: { svg: stove(32, 42, { shut: true }) } }],
      ['svg', 292, 92, 32, 42, { id: 'stove', if: 'ch>=5', svg: stove(32, 42, { shut: true, fire: true }) }],
      ['svg', 272, 116, 18, 19, { id: 'stove', svg: scuttle(18, 19, false), model: { svg: scuttle(18, 19, true) } }],
      ['svg', 328, 92, 28, 46, { id: 'secondchair', if: 'ch>=1', svg: E(14, 45, 15, 2.400, '#000', op(0.2)) + L('M4 22V45M24 22V45M9 26V42M19 26V42', '#5c3a26', 2.600) + R(2, 0, 24, 5, '#7b4f35', 1.600) + L('M4 4V24M24 4V24M10 4V22M14 4V22M18 4V22', '#6b432d', 2) + R(1, 21, 26, 6, '#8a3f45', 2.400) + R(1, 21, 26, 2, '#a85a5f', 1.400) }],
      // on the floor
      ['svg', 12, 166, 48, 28, { svg: P('M2 4H46L42 28H6Z', '#14100d') + P('M2 4H46L45 8H3Z', '#94704a') + L('M12 -14L14 26M34 -14L33 26', '#a87b4e', 3) + each(4, function (i) { return L('M12.600 ' + (-8 + i * 9) + 'H34', '#c99c68', 2.200); }) }],
      ['svg', 84, 172, 58, 20, { id: 'steps', if: 'ch>=1', svg: E(29, 18, 30, 2.600, '#000', op(0.22)) + '<g transform="translate(1 19) rotate(-90)">' + steps(19, 54, '#b38a50') + '</g>' }],
      ['svg', 152, 176, 58, 20, { id: 'chalk', if: 'ch>=1 ch<4', svg: '<path d="M6 12q-3-5 2-7 5-2 8 1l12 0q7-4 13-3l8-2q3 1 0 3l-7 2q4 1 9 3 2 2-1 3l-12-2q-4 4-10 4l-8 1q-4 3-9 1-4-1-5-4z" fill="none" stroke="#f6f3ea" stroke-width="1.500" stroke-linejoin="round" stroke-dasharray="5 1.200"/>' }],
      ['svg', 138, 170, 84, 28, { id: 'rug', if: 'ch>=4', svg: P('M12 0H72L84 28H0Z', '#7a3b46') + P('M16 3H68L77 25H7Z', 'none', 'stroke="#cf9f5c" stroke-width="1.400"') + P('M42 6L58 14L42 22L26 14Z', '#cf9f5c') + each(8, function (i) { return L('M' + (3 + i * 11) + ' 28v2.600', '#cf9f5c', 1); }) }],
      ['svg', 248, 126, 28, 62, { id: 'camera', if: 'ch>=1', svg: camera(28, 62) }],
      photo('ph_workshop', 'workshop', 320, 44, '!solved:b_stove')
    ]),
    ways: { d: [36, 182] }, stand: [[64, 184], [316, 192]],
    who: { ezekiel: [14, 182], everett: [40, 188], philippa: [66, 184], nora: [92, 194], pike: [284, 194], jude: [312, 186], grieve: [342, 190] }
  };

  // ================================================================ A ROOM, TWICE
  // The photograph of the little room and the room itself, the same size and from the same place, so that
  // whatever moves when you turn from one to the other is what doesn't agree.
  function early(c) { // the evening she first goes around with the photographs: chapter one, and nothing done yet
    return !c || String(c).split(/\s+/).every(function (t) { return t.split('|').some(function (a) {
      var no = a.charAt(0) === '!', m; if (no) a = a.slice(1);
      m = /^ch(>=|<=|!=|=|<|>)(\d)$/.exec(a);
      var v = m ? (m[1] === '>=' ? 1 >= +m[2] : m[1] === '<=' ? 1 <= +m[2] : m[1] === '<' ? 1 < +m[2] : m[1] === '>' ? 1 > +m[2] : m[1] === '!=' ? +m[2] !== 1 : +m[2] === 1) : a === 'env_open' || a === 'solved:study1';
      return no ? !v : v;
    }); });
  }
  function room(id, which) {
    var sc = ROOMS[id], n = {}, k; if (!sc || !Scene) return '';
    for (k in sc) n[k] = sc[k];
    var model = which === 'model';
    n.night = model ? 0 : Math.min(0.16, sc.night || 0); n.dim = null;
    n.put = sc.put.filter(function (p) { return !/^(ph_|card_)/.test((p[5] || {}).id || ''); }).map(function (p) {
      var o = p[5] || {}, q, c, j; if (!model || !o.model) return p;
      q = p.slice(); c = {}; for (j in o) c[j] = o[j];
      q[0] = 'svg'; c.svg = o.model.svg; if (o.model.at) { q[1] = o.model.at[0]; q[2] = o.model.at[1]; q[3] = o.model.at[2]; q[4] = o.model.at[3]; }
      q[5] = c; return q;
    });
    var s = Scene.draw(n, { cond: early, min: 1060, pre: 'nut-' + id + (model ? 'm' : 'h') }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/ class="kps-hot" data-th="[^"]*"/g, '').replace(/<rect class="kps-hit"[^>]*>/g, '');
    if (!model) return s;
    // a print: a little brown with age already, with a white edge
    return s + R(0, 0, 360, 200, '#c79a58', 0, op(0.13)) + P('M0 0H360V200H0Z M7 7V193H353V7Z', '#fbf7ec', 'fill-rule="evenodd"') + L('M7 7H353V193H7Z', '#d8cdb2', 0.8) + '<g transform="translate(301 181) rotate(-2)">' + R(0, 0, 50, 11, '#fbf7ec', 1) + T(25, 8, 6.4, '#5d6f96', 'THE MODEL') + '</g>';
  }

  // ================================================================ THE COVER
  // Every lamp in a little house, in a dark room, and somebody looking into the tower through a glass.
  ROOMS.cover = {
    wall: '#141220', paper: 'none', skirt: false, floor: 'none', floorc: '#1b1620', y: 170, night: 0,
    put: [
      ['svg', 0, 0, 360, 200, { svg: R(-360, -200, 1080, 600, '#12101c') + each(9, function (i) { return E(180, 112, 250 - i * 22, 160 - i * 15, '#4b3a3f', op(0.1)); }) +
        // a window behind it, with the end of the day in it
        at(14, 14, R(-3, -3, 58, 86, '#2a2432', 1) + R(0, 0, 52, 80, '#1a2545') + R(0, 46, 52, 34, '#2c3a63', 0, op(0.7)) + each(14, function (i) { return C((i * 23) % 50 + 1, (i * 17) % 60 + 3, 0.5 + (i % 3) * 0.3, '#dfe6f5'); }) + L('M26 0V80M0 34H52', '#2a2432', 3)) +
        R(-360, 176, 1080, 40, '#3a2a22') + R(-360, 176, 1080, 2, '#6b4c36') + E(180, 179, 150, 6, '#ffd98a', op(0.16)) }],
      ['svg', 54, 14, 252, 168, { svg: '<g transform="translate(5.6 0) scale(.644)">' + house('shut', { bg: false }) + '</g>' }],
      ['svg', 0, 0, 360, 200, { svg: E(178, 112, 150, 90, '#ffd98a', op(0.07)) + E(178, 112, 120, 66, '#ffd98a', op(0.06)) }],
      // the envelope, and the glass
      ['svg', 0, 0, 360, 200, { svg: (function () {
        var x = 214, y = 58, r = 41, k = 1.5, wx = -20, wy = -22;
        return '<defs><clipPath id="nut-lens"><circle cx="0" cy="0" r="' + r + '"/></clipPath></defs>' + L('M' + (x + 30) + ' ' + (y + 32) + 'L' + (x + 76) + ' ' + (y + 88), '#000', 13, op(0.35)) + at(x, y, C(2, 3, r + 5, '#000', op(0.35)) + '<g clip-path="url(#nut-lens)">' + R(-r, -r, r * 2, r * 2, '#1b1a26') + '<g transform="translate(' + r1(-56 * k + wx * 0) + ' ' + r1(-31 * k) + ') scale(' + k + ')">' + R(-10, -8, 140, 90, CUT) + LITTLE.workshop(112, 54, { fallen: true }) + '</g>' +
          // what the room she built is missing, in chalk
          '<path d="M-16 24q-2-3 1-4 3-1 5 1l8 0q5-2 8-2l5-1q2 1 0 2l-5 1q3 1 6 2 1 1-1 2l-8-1q-2 2-6 2l-5 1q-3 2-6 1-2-1-2-4z" fill="none" stroke="#fffdf2" stroke-width="1.300" stroke-dasharray="3 1"/>' +
          P('M-34 14Q-32-26 8-38Q-24-20-26 18Z', '#fff', op(0.16)) + '</g>' + '<circle cx="0" cy="0" r="' + (r + 2.500) + '" fill="none" stroke="#a9803a" stroke-width="6.500"/><circle cx="0" cy="0" r="' + (r + 3.300) + '" fill="none" stroke="#ecca7c" stroke-width="1.600"/><circle cx="0" cy="0" r="' + r + '" fill="none" stroke="#6b4f22" stroke-width="1"/>') +
          L('M' + (x + 31) + ' ' + (y + 33) + 'L' + (x + 40) + ' ' + (y + 43.500), '#d6b061', 8) + L('M' + (x + 42) + ' ' + (y + 46) + 'L' + (x + 78) + ' ' + (y + 90), '#5a2f22', 11) + L('M' + (x + 40) + ' ' + (y + 47) + 'L' + (x + 75) + ' ' + (y + 90), '#8a4c36', 2.400);
      })() }]
    ]
  };

  // ================================================================ THE PEOPLE, FULL SIZE
  var FOLK = (function () {
    var c = function (id, more) { var o = {}, k; for (k in DOLL[id]) o[k] = DOLL[id][k]; for (k in more || {}) o[k] = more[k]; return o; };
    return {
      pike: c('pike', { hat: null, stern: false, pose: 'hold', hold: E(0, 1, 11, 3.800, '#4d4f46') + P('M-6 0Q-5.400 -7.600 0 -7.600T6 0Z', '#5d5f55') + R(-6, -2.200, 12, 2.200, '#2f3a52') }),
      grieve: c('grieve'),
      nora: c('nora', { pose: 'folded' }),
      ezekiel: c('ezekiel', { pose: 'hold', hold: L('M-8 1H4', '#5c3a26', 2) + P('M4 -4h6v6q-3 3-6 0z', '#7a4a30') }),
      everett: c('everett', { pose: 'hold', hold: R(-9, -7, 18, 13, '#7f3b31', 1) + R(-9, -4.600, 18, 1.200, '#d2a950') + R(-9, 3, 18, 1.200, '#d2a950') }),
      philippa: c('philippa'),
      jude: c('jude', { pose: 'behind' })
    };
  })();

  // ================================================================ PORTRAITS AND THINGS, IN LINE
  // Portraits on a 64 grid (stroke 1.6, four moods), things on a 32 grid (stroke 1.5): strokes in
  // currentColor, and one pastel to a picture.
  (function () {
    if (!Art || !Art.add || !Art.kit) return;
    var k = Art.kit, P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin, jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;
    function j() { return Array.prototype.slice.call(arguments).join(''); }
    function star5(x, y, r) { var d = '', i, a, q; for (i = 0; i < 10; i++) { a = i * Math.PI / 5; q = i % 2 ? r * 0.42 : r; d += (i ? 'L' : 'M') + (x + Math.sin(a) * q).toFixed(2) + ' ' + (y - Math.cos(a) * q).toFixed(2); } return d + 'Z'; }

    var portraits = {
      // the chief: fifty-seven, broad and slow, hair cropped like a lawn, a red weathered face, a brass star, his hat in his hands
      nut_pike: function (m) {
        return j(
          P('M20.8 23.6C20.2 15.8 24.6 11.8 32 11.8C39.4 11.8 43.8 15.8 43.2 23.6'),
          thin('M23.4 17.6l-.6-2.4M26 15.2l-.4-2.6M29 13.8l-.2-2.6M32 13.4v-2.6M35 13.8l.2-2.6M38 15.2l.4-2.6M40.6 17.600l.6-2.4', 1.1),
          thin('M21.6 20.4q10.400-4.200 20.800 0', 0.9),
          P(jaw(32, 23, 42.4, 11.2)), ears(32, 11.2, 27.6, 5.4),
          face(m, { ey: 28.8, by: 25.2, my: 37.4, mw: 3.2, dx: 4.6, bw: 2.5, browW: 1.8, nose: 'round', eyes: 'lined' }),
          thin('M24.600 34.600q1 2 2.600 2.600M39.400 34.600q-1 2-2.600 2.600M29.600 40.200q2.400 1 4.800 0', 0.9),
          neck(32, 5.2, 41.6, 45.4),
          P('M4.600 64C5.600 54.200 12.800 49.200 24.800 46.600M59.400 64C58.400 54.200 51.200 49.200 39.200 46.600'),
          P('M24.800 46.600L21.600 51.600L29.800 55.400L32 50.600L34.200 55.400L42.400 51.600L39.200 46.600'), P('M32 50.600V64', { sw: 1.2 }),
          C(28.200, 59.200, 1, { sw: 1 }), C(35.800, 59.200, 1, { sw: 1 }),
          A(star5(46.400, 57.400, 4.600), '#ecca6c', { sw: 1.2 }), C(46.400, 57.600, 1.300, { sw: 0.8 }));
      },
      // the doctor: fifty-one, tall and stooping, gray at the temples, tired kind eyes, a soft gray scarf
      nut_grieve: function (m) {
        return j(
          P('M23.200 26.600C21.800 17.400 25.400 11.400 32.600 11C40 11.200 42.600 17.600 40.800 26.600'),
          P('M24.400 21.200C28 21 33 18.800 35 15.600C36.200 18.600 38.600 20.600 40.400 21.400', { sw: 1.3 }),
          thin('M23.800 23.800l-1.400-3.600M25 22l-1.200-4M40.200 23.800l1.400-3.600M39.200 22l1-4', 0.9),
          P(jaw(32, 23.400, 43.400, 8.600)), ears(32, 8.6, 28),
          face(m, { ey: 29, by: 25.400, my: 38, mw: 2.4, dx: 3.9, eyes: 'tired', browW: 1.2 }),
          thin('M26.600 34.400q-.2 2.400 1 4.200M37.400 34.400q.2 2.400-1 4.200', 0.9),
          neck(32, 3.4, 42.4, 45.6),
          A('M24.200 45.200C28.600 48 35.400 48 39.800 45.200L42.400 50.200C36 54 28 54 21.600 50.200Z', '#cfd6dc', { sw: 1.3 }),
          A('M34.400 52L38.800 50.800L40.200 63.200L34.600 64Z', '#cfd6dc', { sw: 1.3 }), thin('M35 60.600l5-.8M27 48.600q4 1.600 8 .8', 0.8),
          P('M10 64C10.800 55.800 14.800 51.600 21.600 49.600M54 64C53.200 55.800 49.200 51.600 42.400 49.600'),
          P('M21.600 50.200L18.200 55.400L25.400 64M42.400 50.200L45.800 55.400L41 63', { sw: 1.3 }));
      },
      // the housekeeper: sixty-one, square and upright, an iron-gray bun, a white apron you could sign
      nut_nora: function (m) {
        return j(
          C(32, 8.800, 4.600), thin('M29 7.400q3 2.600 6.200 0M29.400 10.800q2.800 1.400 5.400-.2', 0.9),
          P('M21.800 25.600C20.600 17 24.800 12.800 32 12.800C39.200 12.800 43.400 17 42.200 25.600'),
          P('M32 13C28.800 16.800 25 19.400 21.800 22.400M32 13C35.200 16.800 39 19.400 42.200 22.400', { sw: 1.2 }), thin('M27.600 14.600q-2.600 2-4.600 4.400M36.400 14.600q2.600 2 4.600 4.400', 0.8),
          P(jaw(32, 23, 41.600, 10)), ears(32, 10, 27.6),
          face(m, { ey: 28.800, by: 25, my: 36.800, mw: 2.600, dx: 4.200, browW: 1.6, eyes: 'lined' }),
          thin('M26 34.200q.4 1.800 1.600 2.800M38 34.200q-.4 1.800-1.600 2.800', 0.8),
          neck(32, 4, 41, 45.200),
          P('M7.400 64C8.400 54.600 14.400 49.600 25.600 46.800M56.600 64C55.600 54.600 49.600 49.600 38.400 46.800'),
          P('M25.600 46.800Q28 51 32 51.400Q36 51 38.400 46.800', { sw: 1.3 }),
          A('M23 54.400H41V64H23Z', '#dfe8ee', { sw: 1.3 }), P('M23 54.400L20 48.600M41 54.400L44 48.600', { sw: 1.5 }), thin('M23 57H41', 0.8),
          C(48.400, 60.400, 2.800, { sw: 1.1 }), thin('M46.600 62.600l-1.600 1.400M49.600 63l.4 1M50.800 61.800l1.600 2', 1.2));
      },
      // the carpenter: seventy, long and spare, a white beard with sawdust in it, a flat pencil behind one ear
      nut_ezekiel: function (m) {
        return j(
          P('M22.400 24.800C21.200 16 25 10.800 32 10.800C39 10.800 42.800 16 41.600 24.800'),
          thin('M24.200 17.600q3.400-4 8-3.800M27 20q4.600-3.600 9.400-2.600M39.800 19.600q-1.400-2.600-3.600-3.800', 0.9),
          ears(32, 9.2, 26.8), P('M22.800 22.400V29M41.200 22.400V29'),
          face(m, { ey: 27.200, by: 23.200, my: 36.600, mw: 2.300, dx: 4, bw: 2.4, browW: 2.1, eyes: 'lined' }),
          P('M22.800 28.600C21.400 38.400 24.400 49.800 32 51.800C39.600 49.800 42.600 38.400 41.200 28.600C39.600 33 37 33.800 34.600 33.200Q32 32.200 29.400 33.200C27 33.800 24.400 33 22.800 28.600Z'),
          thin('M25.800 38.600q.8 5.400 3.400 9M29 41.400q.4 4.400 2 7.400M35.200 41.400q-.4 4.400-2 7.400M38.200 38.600q-.8 5.400-3.400 9', 0.9),
          D(26.800, 42, 0.5), D(36.800, 43.800, 0.5), D(31.800, 45.400, 0.5), D(24.600, 21.600, 0.5),
          A('M41.800 25.200L47.600 17.400L49.200 18.600L43.400 26.400Z', '#f0c987', { sw: 1.1 }),
          P('M9.200 64C10 55.600 15.200 50.800 25 48.200M54.800 64C54 55.600 48.800 50.800 39 48.200'),
          P('M20.800 64V56.400Q32 60.600 43.200 56.400V64M20.800 56.400L18.400 50.800M43.200 56.400L45.600 50.800', { sw: 1.4 }),
          thin('M13.600 55.200v8.800M16.800 52.400V64M10.800 59.200h9.800M50.400 55.200v8.800M47.200 52.400V64M43.400 59.200h9.800', 0.8));
      },
      // the nephew: forty-four, thin, stooping, sandy hair on its way out, a green eyeshade pushed up, his father's brown suit
      nut_everett: function (m) {
        return j(
          P('M23.600 25C22.600 15.600 26 10.600 32 10.600C38 10.600 41.400 15.600 40.400 25'),
          thin('M27.200 12.600q1.600 2 1.200 4M31 11.600q1 2 .4 4M34.600 12q.6 2-.2 3.800', 0.9),
          P(jaw(32, 23, 42.200, 8.2)), ears(32, 8.2, 28, 5.4),
          A('M20.600 20.200Q32 13.600 43.400 20.200L44.400 23.600Q32 16.800 19.600 23.600Z', '#a9d3a0', { sw: 1.3 }), thin('M23.600 20.400Q32 15.800 40.400 20.400', 0.8),
          face(m, { ey: 29.200, by: 26, my: 37.200, mw: 2.200, dx: 3.8, eyes: 'tired' }),
          thin('M30.600 40.600h2.800', 0.8),
          neck(32, 2.9, 41.400, 47),
          P('M25.800 45.400Q32 50.200 38.200 45.400', { sw: 1.3 }), P('M31 49.400L30 53.600L32 62L34 53.600L33 49.400', { sw: 1.2 }),
          P('M6.200 60.400C8.200 54 14 50.200 25.800 45.600M57.800 60.400C55.800 54 50 50.200 38.200 45.600'), P('M6.200 60.400V64M57.800 60.400V64'),
          P('M25.800 45.600L19.800 52.200L27 56.200L31 64M38.200 45.600L44.200 52.200L37 56.200L33 64', { sw: 1.4 }), thin('M13.400 56.200q2.400 3 2.400 7.800M50.600 56.200q-2.400 3-2.400 7.800', 0.9));
      },
      // the granddaughter: thirty-eight, small and quick, dark curls falling out of their pins, somebody's cardigan over a pale blue nightgown
      nut_philippa: function (m) {
        return j(
          P('M22.600 25.200C19 24.600 18.400 20 21.200 18.600C19.800 14.800 23.600 12 26.600 13.600C27.800 9.800 33.400 9.400 35 12.600C38.400 10.800 42.600 13.600 41.600 17.200C45.200 18.400 45 23.800 41.600 25'),
          thin('M24.600 20.400q-1.400-2.600 1-4.200q2.600-.6 3 1.800M30.800 17.600q-.4-3 2.400-3.400q2.600.4 2.200 3M37 20.600q0-2.800 2.400-3q2.200.4 1.600 3M27.600 21.200q2-2 4.400-.6q2.200-1.600 4.400.4', 1),
          P('M22.600 25.200C20.200 28.400 22.400 31.200 20.800 34.200C19.600 36.600 21.600 38.800 23.400 37.800M41.600 25C44 28.400 41.800 31.600 43.600 34.800', { sw: 1.3 }),
          thin('M43.600 14.200l3.400-3M20.400 14.400l-2.800-1.800', 1.2),
          P(jaw(32, 23.800, 40.600, 8.600)), ears(32, 8.6, 28.400),
          face(m, { ey: 29.400, by: 26, my: 36.600, mw: 2.200, dx: 3.9, er: 1.3, eyes: 'tired' }),
          neck(32, 3, 40, 45),
          A('M26.400 46.200L32 52.600L37.600 46.200L41.400 47.800L38 64H26L22.600 47.800Z', '#c3daf2', { sw: 1.1 }), thin('M29.400 49.600q2.600 1.800 5.200 0M32 52.600V64M27 58.600q5 2 10 0', 0.8),
          P('M11 64C11.800 55.800 16.600 50.400 26.400 46.200M53 64C52.200 55.800 47.400 50.400 37.600 46.200'),
          P('M22.600 47.800C21.600 53 22.800 59 26 64M41.400 47.800C42.400 53 41.200 59 38 64', { sw: 1.5 }), C(23.400, 57, 1, { sw: 1 }), thin('M14.800 57.400q1.400 3 1.400 6.600M49.200 57.400q-1.400 3-1.400 6.600', 0.9));
      },
      // the photographer: twenty-four, slim, very straight, close-cropped hair, round steel spectacles, a stopwatch on a cord
      nut_jude: function (m) {
        return j(
          A(jaw(32, 22.800, 41.600, 9) + 'C41 15 38 12.400 32 12.400C26 12.400 23 15 23 22.800Z', '#c99d7c', { s: 'none' }),
          P('M23 24C21.600 15.400 25.400 10.800 32 10.800C38.600 10.800 42.400 15.400 41 24C40.200 19.200 37.400 17.200 32 17.200C26.600 17.200 23.800 19.200 23 24Z', { f: 'currentColor', fo: '.82', sw: 1.2 }),
          P(jaw(32, 23, 41.600, 9)), ears(32, 9, 27.200),
          face(m, { ey: 28.400, by: 23.600, my: 36.600, mw: 2.600, dx: 4.300, browW: 1.4 }),
          C(27.500, 28.400, 3.500, { sw: 1.2 }), C(36.500, 28.400, 3.500, { sw: 1.2 }), P('M31 28.200q1-.8 2 0M24 27.800l-1.200-.6M40 27.800l1.200-.6', { sw: 1.1 }),
          neck(32, 3.300, 40.800, 45),
          P('M26 45.200L22.800 49.600L30 53L32 48.600L34 53L41.200 49.600L38 45.200', { sw: 1.4 }),
          P('M10.400 64C11 55.400 15.600 50.400 24.600 47.200M53.600 64C53 55.400 48.400 50.400 39.400 47.200'),
          P('M21.400 51.400L20.200 64M42.600 51.400L43.800 64', { sw: 1.4 }), thin('M24.600 57.200H39.400M24.200 60.600H39.800M28.400 54.600V64M35.600 54.600V64', 0.7),
          thin('M29 52.600Q26.600 56.600 28.600 58.800M35 52.600Q36.600 56 33.400 58.400', 1), C(31, 60.400, 2.700, { sw: 1.2 }), thin('M31 60.400V58.800M31 57.700v-1', 0.9));
      }
    };

    var card = function (c, extra) { return A('M5 7.400H27V24.600H5Z', c) + (extra || ''); };
    var sheet = function (c, extra) { return A('M7 3.600H22.600L26 7V28.400H7Z', c) + P('M22.600 3.600V7H26', { sw: 1.1 }) + (extra || ''); };
    var items = {
      // the small things of the house (keepers-world-nutshell.js says which is whose)
      nut_w_stool: function () { return P('M10 13L7.400 28M22 13L24.600 28M8.800 21.600H23.200') + A('M6.400 9.400Q16 12.600 25.600 9.400V12.800Q16 15.800 6.400 12.800Z', '#e0bd8c'); },
      nut_w_tweezers: function () { return A('M14.600 4.600Q16 3.200 17.400 4.600L21.800 26.400L20 28.600L16 12.400L12 28.600L10.200 26.400Z', '#cfd9dd') + P('M13.200 11.600h5.600M13 13.400h6', { sw: 1 }); },
      nut_w_pins: function () { return P('M12.600 12L10.200 5.800M16 11.400V4.600M19.400 12L21.800 6.400', { sw: 1.1 }) + D(9.900, 5.200, 1.1) + D(16, 3.900, 1.1) + D(22.100, 5.800, 1.1) + A('M5 18.600Q5 11.400 16 11.400Q27 11.400 27 18.600Q27 26.800 16 26.800Q5 26.800 5 18.600Z', '#f2a799') + thin('M16 11.600Q12.400 18 16 26.600M16 11.600Q19.600 18 16 26.600M10.800 12.400Q6.800 18 9.800 25.400M21.200 12.400Q25.200 18 22.200 25.400', 0.9); },
      nut_w_pin: function () { return A('M8.600 22.600A2.600 2.600 0 1 0 8.600 27.800A2.600 2.600 0 1 0 8.600 22.600Z', '#cfd9dd') + P('M10.400 23.400L19 14.800L15.600 6.400L14.800 4.200'); },
      nut_w_curl: function () { return A('M8 4.600H23V19.600Q23 27.800 15.800 27.800Q10.600 27.800 10.600 23.800Q10.600 20.600 13.600 20.600Q16.200 20.600 16.200 23.200Q16.200 24.800 14.600 24.800V20.600H8Z', '#c9d4f0') + thin('M15.400 17.600V8M15.400 11.600l-2.200-1.400M15.400 11.600l2.200-1.400M15.400 14.800l-2.200-1.400M15.400 14.800l2.200-1.400', 1); },
      nut_w_blanket: function () { return A('M5 9.600H27V25.400H5Z', '#cdd3d8') + P('M5 14.900H27M5 20.200H27', { sw: 1.1 }) + thin('M8.400 9.600v15.800M23.600 9.600v15.800', 0.9); },
      nut_w_quilt: function () { return A('M4.600 6H27.400V26H4.600Z', '#b4ccec') + P('M4.600 12.700H27.400M4.600 19.400H27.400M12.200 6V26M19.800 6V26', { sw: 1 }) + thin('M4.600 6l7.600 6.700M19.800 12.700l7.600-6.700M12.200 19.400l7.600-6.700M4.600 26l7.600-6.600M19.800 19.400l7.600 6.600', 0.8); },
      nut_w_pillow: function () { return A('M5.600 10.200Q16 7.200 26.400 10.200Q24 16.400 26.400 23.200Q16 26 5.600 23.200Q8 16.400 5.600 10.200Z', '#e9ecf1') + thin('M5.600 10.200l-1.600-1.600M26.400 10.200l1.600-1.600M5.600 23.200l-1.600 1.600M26.400 23.200l1.600 1.600M12 14.600q4-1.200 8 0', 1); },
      nut_w_table: function () { return P('M8.600 12L7 28M23.400 12L25 28M16 13.200V26', { sw: 1.4 }) + A('M5 9.800A11 3.600 0 0 1 27 9.800A11 3.600 0 0 1 5 9.800Z', '#e3c795'); },
      nut_w_drawer: function () { return P('M4.400 12L8 7.400H24L27.600 12', { sw: 1.3 }) + A('M4.400 12H27.600V24H4.400Z', '#e0bd8c') + C(16, 18, 1.700, { sw: 1.3 }) + thin('M9.600 9.800h12.800', 0.9); },
      nut_w_camel: function () { return A('M5.800 15.200Q7 9.400 10.400 12.400Q12.800 6.400 15.800 12.200Q18.400 7 20.800 13.400L23 10.600Q22.400 6.200 26 6L28.600 7.800L26 9.600V16Q24.800 19.400 21.800 19.400L21.400 27.600H19L18.400 20.400H11.400L10.800 27.600H8.400L7.800 19Z', '#ecd28c') + D(25.800, 7.700, 0.5); },
      nut_w_fan: function () { return A('M16 26L4 14.600Q16 3.400 28 14.600Z', '#f3e3c0') + thin('M16 26L8.200 11.400M16 26L12 9.600M16 26V9M16 26L20 9.600M16 26L23.800 11.400', 0.9); },
      nut_w_cork: function () { return A('M10.600 9.400L12 24.800Q16 26.600 20 24.800L21.400 9.400Z', '#dfb988') + A('M10.600 9.400A5.400 1.900 0 0 1 21.400 9.400A5.400 1.900 0 0 1 10.600 9.400Z', '#dfb988', { sw: 1.2 }) + D(14, 16, 0.6) + D(18, 19.600, 0.6) + D(14.800, 22, 0.5); },
      nut_w_cruet: function () { return P('M16 6V25.400M5 25.400H27') + C(16, 4.400, 1.700, { sw: 1.3 }) + A('M7 14.400H13V25.400H7Z', '#d3e0c8') + A('M19 14.400H25V25.400H19Z', '#d3e0c8') + P('M8.800 14.400V11.400H11.200V14.400M20.800 14.400V11.400H23.200V14.400', { sw: 1.1 }); },
      nut_w_stamps: function () { return P('M5 12L8.200 7.600H23.800L27 12', { sw: 1.3 }) + A('M5 12H27V25H5Z', '#d9a88c') + P('M12 15H20V22H12Z', { sw: 1, dash: '1.2 1' }) + thin('M14 18.500h4', 0.9); },
      nut_w_chess: function () { return A('M5 5H27V27H5Z', '#eee3ca') + P('M5 5H10.500V10.500H5ZM16 5H21.500V10.500H16ZM10.500 10.500H16V16H10.500ZM21.500 10.500H27V16H21.500ZM5 16H10.500V21.500H5ZM16 16H21.500V21.500H16ZM10.500 21.500H16V27H10.500ZM21.500 21.500H27V27H21.500Z', { f: 'currentColor', fo: '.55', s: 'none' }); },
      nut_w_can: function () { return P('M21.400 18.400L28 11.400M26.200 9.400L29.800 13M9 15Q3.800 15.200 4.400 19.800Q5 23.600 9 23.200', { sw: 1.4 }) + P('M10.800 12.800Q15.200 5 19.600 12.800', { sw: 1.4 }) + A('M9 12.800H21.400V26.600H9Z', '#b7d8b0') + thin('M9 16h12.400', 0.9); },
      nut_w_sundial: function () { return P('M4 18V21.200Q16 30.600 28 21.200V18', { sw: 1.3 }) + A('M4 18A12 5.600 0 0 1 28 18A12 5.600 0 0 1 4 18Z', '#d8c48a') + thin('M7 18h1.800M10.200 14.800l1.200.9M25 18h-1.800M21.800 14.800l-1.200.9', 0.9) + A('M15 19.400V7.400L22.600 20Z', '#d8c48a', { sw: 1.3 }); },
      nut_w_pin2: function () { return P('M10.400 21.600L5 27M21.600 10.400L27 5', { sw: 2.6 }) + A('M7.800 18.800L18.800 7.800L24.200 13.200L13.200 24.200Z', '#e6c08c') + thin('M11.600 18.400l6.800-6.800', 0.9); },
      nut_w_sled: function () { return P('M4 22.800H23.600Q28.800 22.800 28 16.600M9.400 14V22.800M21 14V22.800', { sw: 1.5 }) + A('M5.400 10.400H25.400V14.400H5.400Z', '#e79a86') + P('M25.400 12.400q3.400.2 2.600 4.200', { sw: 1.2 }) + thin('M10 10.400v4M15.400 10.400v4M20.800 10.400v4', 0.9); },
      nut_w_peg: function () { return A('M10.800 4H15.200L14.800 28H12.600Z', '#e6c592') + A('M21.200 4H16.800L17.200 28H19.400Z', '#e6c592') + P('M10.800 13.400H21.200', { sw: 2 }); },
      nut_w_tongs: function () { return A('M14.600 4.400Q16 3 17.400 4.400L23.200 25.400L20.800 27.800L16 10.800L11.200 27.800L8.800 25.400Z', '#e6c592') + P('M9 24.600L11.200 27.200M23 24.600L20.800 27.200', { sw: 3 }); },
      nut_w_funnel: function () { return A('M5 7.600L13.600 17.800V25L18.400 27.400V17.800L27 7.600Z', '#d6e4ea') + A('M5 7.600A11 2.600 0 0 1 27 7.600A11 2.600 0 0 1 5 7.600Z', '#d6e4ea', { sw: 1.2 }) + thin('M10 11.600l3.600 4.400', 0.9); },
      nut_w_thermo: function () { return A('M13.400 5.800A2.600 2.600 0 0 1 18.600 5.800V18.800A4.800 4.800 0 1 1 13.400 18.800Z', '#f4b8ae') + P('M16 10.400V23', { sw: 1.9 }) + C(16, 22.800, 1.900, { f: 'currentColor' }) + thin('M21 7.800h3M21 11.400h2M21 15h3', 1); },
      nut_w_trestle: function () { return P('M9 12.600L5.400 27.400M9 12.600L12.600 27.400M23 12.600L19.400 27.400M23 12.600L26.600 27.400M7.200 20.600H10.800M21.200 20.600H24.800', { sw: 1.4 }) + A('M4 8.400H28V12.600H4Z', '#dcb483'); },
      nut_w_birdhouse: function () { return A('M8 13V27H24V13L16 5.400Z', '#cfe0c4') + P('M5 15.400L16 4.800L27 15.400') + C(16, 17, 2.900) + P('M16 22.200V25.200M14.800 25.200H17.200', { sw: 1.2 }); },
      nut_w_collar: function () { return A('M16 3.800C22 3.800 25.600 9.800 25.200 16.800C24.800 23.600 20.800 28.400 16 28.400C11.200 28.400 7.200 23.600 6.800 16.800C6.400 9.800 10 3.800 16 3.800ZM16 9C13 9 11.600 12.600 11.800 16.800C12 21 13.800 24 16 24C18.200 24 20 21 20.200 16.800C20.400 12.600 19 9 16 9Z', '#c99d7c', { fr: 'evenodd' }) + D(9.200, 13.600, 0.6) + D(9.600, 19.600, 0.6) + D(22.800, 13.600, 0.6) + D(22.400, 19.600, 0.6); },
      nut_w_horse: function () { return P('M6 16Q3.600 18 4.400 22.600', { sw: 1.4 }) + A('M6 15.600Q8 13 12 13.400H18L21.400 7.800L22.800 4.800L24.800 7.600L28.400 11.800L26.600 14.200L23.400 13.400L22.600 19V27.200H19.800L19 20.800H11L10.200 27.200H7.400L7.800 19.600Z', '#dca77f') + D(24.400, 9.900, 0.6); },
      nut_w_shoe: function () { return A('M8.200 26.600H12.200L11.600 22.400C8.600 16.600 10.600 9.600 16 9.600C21.400 9.600 23.400 16.600 20.400 22.400L19.800 26.600H23.800L25.200 22C28.200 13 23.600 4.800 16 4.800C8.400 4.800 3.800 13 6.800 22Z', '#cfd6dc') + D(8, 15.600, 0.7) + D(9.800, 10.400, 0.7) + D(16, 7.200, 0.7) + D(22.200, 10.400, 0.7) + D(24, 15.600, 0.7); },
      nut_w_cover: function () { return C(16, 7.800, 1.900, { sw: 1.3 }) + A('M5 22.400Q5 9.800 16 9.800Q27 9.800 27 22.400Z', '#d6dfe4') + P('M3.200 24.800H28.800') + thin('M9 19.800q.6-4.800 4.800-6.400', 1); },
      nut_w_waste: function () { return P('M10 8.800Q10.600 5 13.800 6.400Q17 3.400 19.600 6.400Q22.800 5.600 22 8.800', { sw: 1.2 }) + A('M7.200 9H24.800L22.800 27.400H9.200Z', '#d7dde0') + thin('M7.700 13.600h16.600M8.200 18.200h15.600M8.700 22.800h14.600M12.200 9l1 18.400M19.800 9l-1 18.400M16 9v18.400', 0.8); },
      nut_w_basket: function () { return P('M8 14Q8 4.600 16 4.600Q24 4.600 24 14', { sw: 1.4 }) + A('M5 14H27L24.600 26.800H7.400Z', '#e3c795') + thin('M5.800 18.200h20.400M6.600 22.400h18.800M11 14l.9 12.800M16 14v12.800M21 14l-.9 12.800', 0.8); },
      nut_w_tub: function () { return P('M4 12.600Q1.800 15.600 5 17.400M28 12.600Q30.200 15.600 27 17.400', { sw: 1.2 }) + A('M4 10.400H28L25.600 26.400H6.400Z', '#cfd9dd') + thin('M4.800 15.200h22.400M5.600 20.600h20.800', 0.9); },
      nut_w_teapot: function () { return P('M23.800 16.400Q29.200 14.800 28.200 20.400Q27 24.200 22.400 23.400M8 18.400L3.800 13.200', { sw: 1.4 }) + A('M7.800 14.600Q7.400 26.800 16 26.800Q24.600 26.800 24.200 14.600Q20 12.600 16 12.600Q12 12.600 7.800 14.600Z', '#c99d7c') + P('M11 13.600Q16 8.600 21 13.600', { sw: 1.2 }) + C(16, 9.200, 1.300, { sw: 1.2 }) + thin('M8.600 18q7.400 2.600 14.800 0M10 22.400q6 2 12 0', 0.8); },
      nut_w_saw: function () { return A('M3.400 21.600L20.600 9.200L23.600 14.400L5.200 24.200Z', '#cfd9dd') + thin('M8 22.600l.6-1.800M11.600 20.800l.6-1.800M15.200 18.800l.6-1.800M18.800 16.800l.6-1.800', 1) + P('M20.200 9.200L25 4.800L29.200 11.400L23.800 14.600Z') + P('M23.600 9.400L25 8.200L26.600 10.600L24.800 11.800Z', { sw: 1.1 }); },
      nut_w_spoon: function () { return A('M16 3.600C19.400 3.600 20.800 7 20.400 10C20 12.800 18.400 14.400 17.200 14.600V28.400H14.800V14.600C13.600 14.400 12 12.800 11.600 10C11.200 7 12.600 3.600 16 3.600Z', '#dbe3e7') + thin('M14 7.600q.4-1.800 1.800-2', 0.9); },
      // on the back of a seed catalog, in pencil
      nut_letter: function () { return A('M5.400 5.600L25.200 3.600L27 25.800L7.200 27.800Z', '#cfe4b4') + thin('M9 10.400l11.400-1.200M9.200 13.800l13.400-1.400M9.600 17.200l12-1.200M9.900 20.600l8-.8', 0.9) + P('M21.800 24.400V19.600M20 20.600l1.800 1M23.600 20.600l-1.800 1M20.400 18.400l1.400 1.200M23.200 18.400l-1.400 1.200', { sw: 1 }); },
      // an index card, and two words on it
      nut_card: function () { return card('#f2e4b6', thin('M8 11h16M8 21.400h16', 0.6) + P('M8.800 17.400q1-3.600 2 0t2 0 2 0 2 0M19.200 17.400q.9-3.400 1.800 0t1.800 0M24.400 17.300v.1', { sw: 1.3 })); },
      // the little rooms, photographed one by one
      nut_prints: function () { return P('M8.600 5.400L28 7.600L26.400 24', { sw: 1.2 }) + P('M6.200 6.600L26.200 5.800L27 23.600', { sw: 1.2 }) + A('M4 9H24.600V26.600H4Z', '#b9d3ee') + P('M6.600 11.600H22V22.400H6.600Z', { sw: 1 }) + P('M8.600 17L14.300 13.200L20 17M10 17V22.400M18.600 17V22.400M13 22.400V18.600H15.600V22.400', { sw: 1 }); },
      // you: a coat, a hat, a notebook, three inches of nerve
      nut_you: function () { return P('M9.600 8.400H22.400M12 8.200Q12.400 3.600 16 3.600Q19.600 3.600 20 8.200') + P('M12.800 8.600Q12.800 13 16 13Q19.200 13 19.200 8.600', { sw: 1.3 }) + D(14.600, 10.200, 0.6) + D(17.400, 10.200, 0.6) + A('M12.600 13.200H19.400L22.400 25.600H9.600Z', '#e0c08c') + P('M12.600 14.400L9 19.600L13.600 20.400M19.400 14.400L23 19.600L18.600 20.400', { sw: 1.2 }) + P('M13.400 18H18.600V22H13.400Z', { sw: 1.1 }) + thin('M14.800 19.600h2.400', 0.7) + P('M13.600 25.600V28.400M18.400 25.600V28.400') + P('M9.600 28.600H22.400', { sw: 1.1 }); },
      // a jeweler's glass in a brass mount
      nut_loupe: function () { return A('M6 12.600Q6 8.400 16 8.400Q26 8.400 26 12.600L23.400 23.400Q22.600 26.400 16 26.400Q9.400 26.400 8.600 23.400Z', '#ecd28c') + E(16, 12.400, 10, 4) + E(16, 12.600, 7, 2.500, { sw: 1.1 }) + thin('M12.400 12.800q1.600-1.400 4-1.400M9.600 20.800Q16 23.600 22.400 20.800M9 18.400Q16 21.200 23 18.400', 0.9); },
      // no longer than an eyelash, set in a cork
      nut_pick: function () { return A('M9 16.800H20.400L19 27.400H10.400Z', '#dfb988') + E(14.700, 16.800, 5.700, 1.700, { sw: 1.2 }) + D(12.600, 21.400, 0.5) + D(16.800, 23.600, 0.5) + D(14.400, 25.200, 0.4) + P('M14.700 16.400L20.600 6.600Q21.400 5 23.200 5.600', { sw: 1.2 }) + thin('M25.600 3.400l1.400-1M26.600 6.600h1.800M24.400 1.800l.4-1.400', 0.9); },
      nut_note: function () { return sheet('#e8dcf4', thin('M11.400 10h9.400M11.400 14h11M11.400 18h8.600M11.400 22h10.600', 0.9) + D(9.400, 10, 0.6) + D(9.400, 14, 0.6) + D(9.400, 18, 0.6) + D(9.400, 22, 0.6)); },
      // a cough-drop tin with her cards standing in it
      nut_tin: function () { return P('M7 12.400V6.600H25V12.400M9 6.600V4.400H23.600V6.600', { sw: 1.2 }) + thin('M10 9.200h9M10 11h6', 0.8) + A('M4.600 12.400H27.400V26.400Q27.400 27.600 26.200 27.600H5.800Q4.600 27.600 4.600 26.400Z', '#f0b8a4') + P('M4.600 15.600H27.400', { sw: 1.1 }) + P('M9.400 18.800H22.600V24.200H9.400Z', { sw: 1 }) + thin('M11.600 20.600h8.800M12.600 22.400h6.800', 0.8); },
      // tied with string, and numbered
      nut_effects: function () { return A('M4 9.200H28V26H4Z', '#e3c795') + P('M4 9.200L16 17.400L28 9.200', { sw: 1.2 }) + C(16, 17.400, 1.900, { sw: 1.2 }) + P('M16 19.300q-1.800 2.200.4 3.600q1.800 1.400-.6 3', { sw: 1 }) + thin('M6.800 22.800h5M6.800 20.400h3.400', 0.8); },
      // an inch and a half high, and one leg crooked
      nut_chair: function () { return P('M9.600 3.600V16.800M21.400 3.600V16.800') + P('M9.600 6.400q5.900-1.800 11.800 0M9.600 10q5.900-1.800 11.800 0M9.600 13.600q5.900-1.800 11.800 0', { sw: 1.3 }) + A('M7.800 16.800H23.200L24.400 20.200H6.600Z', '#e6a884') + P('M8.400 20.200V28.400M22.600 20.200V28.400M12 20.200V26M18.600 20.200Q17.200 22.400 19.600 26', { sw: 1.3 }) + thin('M8.400 24.400H22.600', 0.9); },
      nut_report: function () { return sheet('#c6dbee', P('M15 6.600h3M16.500 5.100v3', { sw: 1.2 }) + thin('M10 11.400h13M10 14.400h13M10 17.400h8.400', 0.9) + P('M15.400 23.800q1.400-3 2.600-1.200q.8 2 2-.2t3 .6', { sw: 1.1 }) + thin('M14.600 25.800h9', 0.7)); },
      // a peppermint paper, with a bow tied in it by somebody whose hands won't keep still
      nut_bow: function () { return A('M15 15.400C10 8.600 4.400 9.200 4.200 15.600C4.400 22 10 22.600 15 16.800ZM17 15.400C22 8.600 27.600 9.200 27.800 15.600C27.600 22 22 22.600 17 16.800Z', '#f5a9a9') + R(14, 13.800, 4, 4.600, 1) + thin('M7 11.400l2.600 9M10.200 11.600l1.800 6.800M25 11.400l-2.600 9M21.800 11.600L20 18.400', 1) + P('M14.800 18.400L12 25M17.200 18.400L20 25', { sw: 1.2 }); },
      // 1938: a woman laughing at whoever held the camera's neighbor, who had moved
      nut_photo: function () { return A('M4 5.600H28V26.400H4Z', '#bfe0b6') + P('M6.800 8.400H25.200V21.200H6.800Z', { sw: 1.1 }) + C(12.800, 12.600, 1.900, { sw: 1.1 }) + P('M9.800 21.200Q9.800 15.400 12.800 15.400Q15.800 15.400 15.800 21.200', { sw: 1.1 }) + C(19.800, 11.800, 2, { sw: 0.9, dash: '1 1.2' }) + P('M16.600 21.200Q16.600 14.800 19.800 14.800Q23 14.800 23 21.200', { sw: 0.9, dash: '1.2 1.2' }) + thin('M9 23.800h8', 0.8); },
      nut_receipt: function () { return A('M7.400 4L10 5.800L12.600 4L15.200 5.800L17.800 4L20.400 5.800L23 4L25.200 5.600V28L22.600 26.400L20 28L17.400 26.400L14.800 28L12.200 26.400L9.600 28L7.400 26.600Z', '#f4e09c') + thin('M10.600 10.200h11.200M10.600 13.200h7.400M10.600 22.400h5', 0.9) + P('M10.600 18h2l1-2.400 1.600 4.400 1.600-3.600 1 1.600h4', { sw: 1.1 }); },
      // good paper: it wants to buy a house without the house
      nut_offer: function () { return sheet('#ead9c0', P('M12 7.600h7M13.400 5.800h4.200', { sw: 1 }) + thin('M10 12h13M10 15h13M10 18h10', 0.9) + C(20.400, 23.600, 2.700, { sw: 1.2 }) + thin('M19.400 26.200l-.8 2.800M21.400 26.200l.8 2.800M19.400 23.600h2', 1)); },
      nut_calls: function () { return A('M6 4.400H26V27.600H6Z', '#d8e6d0') + P('M6 9.200H26M13 4.400V27.600', { sw: 1 }) + thin('M8 12.400h3M8 16h3M8 19.600h3M8 23.200h3M15.200 12.400h8.400M15.200 16h6.400M15.200 23.200h7.400', 0.9) + P('M15.200 19.600h8.400', { sw: 1.5 }) + C(8.400, 6.800, 0.5, { sw: 0.8 }) + C(23.600, 6.800, 0.5, { sw: 0.8 }); },
      // the druggist folds them in three
      nut_powder: function () { return A('M4.600 11.200L27.400 8.600V21.600L4.600 24.200Z', '#a9c8f2') + P('M4.600 15.600L27.400 12.800', { sw: 1.1 }) + P('M4.600 11.200L9.200 17.800L4.600 24.200M27.400 8.600L22.800 16.200L27.400 21.600', { sw: 1 }) + D(13, 27.400, 0.6) + D(16.400, 26.200, 0.5) + D(18.800, 27.800, 0.6) + D(15.200, 28.800, 0.4); },
      // curved, smoked on one side, sharp on the other
      nut_glass: function () { return A('M6.400 24.600C7.400 14.600 13.400 7 24.400 4.600L26 8.600C18.200 11.400 13.800 17 12.600 25.600L9.400 22.800Z', '#cdd9dd') + thin('M10.200 19.800C11.800 14.400 15.400 10.600 20.400 8.400', 0.9) + thin('M23.600 24.400l2 .6M21 27.200l.8 1.800M26.600 20.800l1.800-.4', 1); },
      // snapped a hand above the foot
      nut_baluster: function () { return A('M12.800 28.400V25.400H19.200V28.400Z', '#e39c86', { sw: 1.300 }) + A('M13.800 25.400Q11.200 21.600 13.400 18.600L15 19.600L16.200 17.400L17.600 19.400L18.800 18.200Q20.800 21.600 18.200 25.400Z', '#e39c86') + A('M14.200 13.800L15.400 15.200L16.800 13.200L18 14.800Q20.200 10.800 17.800 7V3.600H14.200V7Q11.800 10.400 14.200 13.800Z', '#e39c86') + P('M13 7H19', { sw: 1.1 }) + thin('M9.800 15.400l-1.800-.6M22.200 15.800l1.800-.8M9.600 18.200l-1.600 1', 1); },
      nut_tracing: function () { return A('M7.400 7.600H24.600V24.400H7.400Z', '#d3c8f0') + P('M16 21.400V11.400M16 18.600q-2.800-.2-3.800-2.400M16 18.600q2.800-.2 3.800-2.400M14.400 14.600l1.600 1M17.600 14.600l-1.600 1M14.600 11.800l1.400 1.200M17.400 11.800l-1.400 1.200', { sw: 1.1 }) + E(7.400, 16, 1.700, 8.400, { sw: 1.2 }) + E(24.600, 16, 1.700, 8.400, { sw: 1.2 }); },
      // the fourteenth on a ring of fourteen
      nut_key: function () { return A('M10.800 5.200A5 5 0 1 0 10.800 15.200A5 5 0 1 0 10.800 5.200ZM10.800 8A2.200 2.200 0 1 1 10.800 12.400A2.200 2.200 0 1 1 10.800 8Z', '#efcf7e', { fr: 'evenodd' }) + P('M14.400 13.800L25.600 25M22 21.400L24.600 18.800M24.600 24L27.200 21.400') + P('M8.400 15L6.200 19.400', { sw: 1 }) + P('M3.600 19.600L9 18.800L10.200 26.800L4.800 27.600Z', { sw: 1.2 }) + thin('M5.800 22.200l2.400-.4M6.200 24.600l2.400-.4', 0.8); },
      // in tweezers, because there's no other way to hold it
      nut_news: function () { return A('M4 15H18.600V28.400H4Z', '#ece4cd') + P('M6 17.600H16.600', { sw: 1.7 }) + thin('M6 20.400h4.400M6 22.600h4.400M6 24.800h4.400M12.400 20.400h4.200M12.400 22.600h4.200M12.400 24.800h4.200', 0.8) + P('M16.400 16.800L27.600 3.400M18.200 18.200L29.200 5', { sw: 1.3 }) + P('M27.600 3.400Q29.600 2.800 29.200 5', { sw: 1.2 }); },
      // the last corner isn't done, and the needle is still in it
      nut_sampler: function () { return A('M4.600 4.600H27.400V27.400H4.600Z', '#d5c4ee') + P('M7.600 7.600H24.400V24.400H7.600Z', { sw: 0.9, dash: '1.6 1.2' }) + thin('M10 10.400l2 2M12 10.400l-2 2M15 10.400l2 2M17 10.400l-2 2M20 10.400l2 2M22 10.400l-2 2M10 15l2 2M12 15l-2 2M20 15l2 2M22 15l-2 2M10 19.600l2 2M12 19.600l-2 2', 1.1) + P('M14.800 17.600q.6-1.600 1.800-.2q1.200-1.400 1.800.2q-.2 1.400-1.800 2.600q-1.600-1.200-1.800-2.600Z', { sw: 1 }) + P('M17 22.800L25.600 29.400', { sw: 1.3 }) + P('M17 22.800q-2.400-.4-2.600 1.600', { sw: 0.9 }); },
      // two loops, and neither lets go
      nut_ring: function () { return A('M16 10.600A8.600 8.600 0 1 0 16 27.800A8.600 8.600 0 1 0 16 10.600ZM16 13A6.200 6.200 0 1 1 16 25.400A6.200 6.200 0 1 1 16 13Z', '#f0d48a', { fr: 'evenodd' }) + C(13.400, 8.200, 3.300, { sw: 1.4 }) + C(18.600, 8.200, 3.300, { sw: 1.4 }) + thin('M24.600 5.400l1.600-1.200M26 9h2', 0.9); },
      nut_unfinished: function () { return sheet('#bfe6d0', thin('M10 9.600h6M10 13.200h12.400M10 16.800h11M10 20.400h4.600', 0.9) + P('M15.400 20.800L25 11.200L27.400 13.600L17.800 23.200L14.400 24.200Z', { sw: 1.2 })); },
      nut_cert: function () { return A('M4 5.400H28V26.600H4Z', '#eac8c8') + P('M6.400 7.800H25.600V24.200H6.400Z', { sw: 0.8 }) + P('M10.400 11h11.200', { sw: 1.4 }) + thin('M9 14.200h14M9 16.600h9.400M9 21.600h6', 0.8) + C(21.600, 20.200, 2.300, { sw: 1.1 }) + thin('M20.600 22.200l-.6 2.200M22.600 22.200l.6 2.200', 0.9); },
      // four times a year, to one letter of the alphabet
      nut_ledger: function () { return P('M6.400 4.400H25.600V26L23.400 27.600L20.600 26.200L17.600 27.800L14.600 26.400L11.400 27.800L8.600 26.400L6.400 27.600Z', { f: '#cfe3c4', fo: '.85' }) + P('M6.400 8.600H25.600M18.600 4.400V26.800M12 8.600V27', { sw: 0.9 }) + thin('M8 11.800h2.400M8 14.800h2.400M8 17.800h2.400M8 20.800h2.400M13.800 11.800h3M13.800 14.800h3M13.800 20.800h3', 0.9) + P('M13.800 17.800h3M20.200 17.800h3.800', { sw: 1.4 }) + E(18.900, 17.800, 6.900, 2.100, { sw: 1 }) + thin('M20.200 11.800h3.600M20.200 14.800h2.600M20.200 20.800h3', 0.8); },
      // penny notebook, on a loop of string by the bell-rope
      nut_bell: function () { return P('M12 7.400Q9.600 2.800 14.400 2.800T17 7.400', { sw: 1.1 }) + A('M6.800 7.400H24.200V28.400H6.800Z', '#f0b98a') + P('M10 7.400V28.400', { sw: 1.1 }) + P('M13.400 18.400Q13.800 12.400 17.200 12.400Q20.600 12.400 21 18.400ZM12.600 18.400H21.800', { sw: 1.2 }) + D(17.200, 20.200, 0.9) + thin('M14 24h6.600', 0.9); },
      nut_ticket: function () { return A('M4 10.400H28V14A2.200 2.200 0 0 0 28 18.400V22H4V18.400A2.200 2.200 0 0 0 4 14Z', '#aadccf') + thin('M10.200 10.400V22', 0.9) + P('M13.600 18.600V14.600Q13.600 13.400 14.800 13.400H22.400Q23.800 13.400 23.800 14.800V18.600Z', { sw: 1.1 }) + thin('M13.600 16h10.200M17 13.400V16M20.400 13.400V16', 0.8) + D(15.800, 19, 0.9) + D(21.600, 19, 0.9) + C(7.200, 16.200, 1.100, { sw: 1 }); },
      // three links, and a list of who sang
      nut_program: function () { return P('M16 4.800L27 3.600V26.200L16 27.600', { sw: 1.3 }) + A('M5 3.600L16 4.800V27.600L5 26.200Z', '#f2b0a4') + E(8.400, 11.400, 2, 1.400, { sw: 1 }) + E(10.800, 11.800, 2, 1.400, { sw: 1 }) + E(13.200, 12.200, 2, 1.400, { sw: 1 }) + thin('M7.400 16.800l6.400.6M7.400 19.600l6.400.6M8.600 22.400l4 .4M18.600 9.400l6-.6M18.600 12.600l6-.6M18.600 15.800l4.600-.4M18.600 19l6-.6M18.600 22.200l3.600-.4', 0.8); },
      // taped shut, and marked FOGGED in grease pencil
      nut_can: function () { return A('M4 13.600V20.600Q4 26.400 16 26.400Q28 26.400 28 20.600V13.600Q28 7.800 16 7.800Q4 7.800 4 13.600Z', '#c9d2d8') + E(16, 13.600, 12, 5.800, { sw: 1.300 }) + E(16, 13.400, 7.400, 3.300, { sw: 0.9 }) + P('M4 17.600Q4 23.200 16 23.200Q28 23.200 28 17.600', { sw: 2.1 }) + thin('M12.400 13.800l1.800-1.800M15.400 14.200l1.800-2M18.400 13.800l1.400-1.600', 0.9); },
      nut_strip: function () { return A('M3.600 11.400Q10 7 16 11.400T28.400 11.400V21.400Q22 25.800 16 21.400T3.600 21.400Z', '#dcc9a0') + P('M9.800 9.200V19.200M16 11.400V21.400M22.200 13.400V23.400', { sw: 1.1 }) + thin('M5.400 11.900v1M7.400 11v1M11.800 11v1M13.800 11.900v1M18 14.200v1M20 14.900v1M24.200 14.900v1M26.400 14.200v1M5.400 18.700v1M7.400 17.800v1M11.800 17.800v1M13.800 18.700v1M18 21v1M20 21.700v1M24.200 21.700v1M26.400 21v1', 1.1); },
      // the night before
      nut_wednesday: function () { var man = function (x, y, dark) { return D(x, y, 1.1) + P('M' + (x - 1.5) + ' ' + (y + 4.4) + 'v-1.600q0-1.500 1.500-1.500t1.500 1.500v1.600z', dark ? { sw: 0.9, fill: 'currentColor' } : { sw: 0.9 }); }; return A('M4.600 4.600H27.400V27.400H4.600Z', '#c3cfe8') + P('M7.200 7.200H24.800V22H7.200Z', { sw: 1.1 }) + P('M13.100 7.200V22M18.900 7.200V22M7.200 14.600H24.800', { sw: 0.8 }) + man(10.100, 9.300) + man(16, 9.300) + man(21.900, 9.300) + man(10.100, 16.700) + man(16, 16.700) + man(21.900, 16.700, true) + thin('M8.600 24.800h7M20.400 23.800v2M22 23.800v2', 0.9); },
      // what the stove left
      nut_burnt: function () { return A('M5.400 6.400H20.600L19 9.600L22 11.400L18.600 14.400L20.400 17.600L15.800 18.600L15.200 22L11.600 20.800L9.800 24L5.400 22.600Z', '#ecd2a4') + P('M20.600 6.400L19 9.600L22 11.400L18.600 14.400L20.400 17.600L15.800 18.600L15.200 22L11.600 20.800L9.800 24L5.400 22.600', { sw: 2.4 }) + thin('M8 10h7.400M8 13.200h5.600M8 16.400h4', 0.9) + D(24.600, 19.400, 0.6) + D(21.600, 23.400, 0.6) + D(26, 25.400, 0.4) + P('M25.200 15.200q1.800-1.600.4-3.400', { sw: 0.9 }); },
      // a small man in a long coat, with a bag and a scarf
      nut_doctor: function () { return C(16, 7, 3.400) + P('M13 5.800Q13.600 3.400 16.400 3.600Q19 3.800 19 6', { sw: 1.1 }) + D(14.800, 7.400, 0.55) + D(17.200, 7.400, 0.55) + P('M12.200 12.200H19.800L22.200 25.600H9.800Z') + A('M12.400 11Q16 13.600 19.600 11L20.400 13.400Q16 16 11.600 13.400ZM16.600 14.600L19 14L19.600 19.800L17 20.200Z', '#c9d2da', { sw: 1.1 }) + P('M12.200 12.800L8.800 19.600M19.800 12.800L23.200 19.600', { sw: 1.3 }) + P('M21.400 20.800H26.600V24.400H21.400ZM22.800 20.800q1.200-1.800 2.400 0', { sw: 1.2 }) + P('M13.600 25.600V28.400M18.400 25.600V28.400') + P('M9.800 28.600H22.200', { sw: 1.1 }); },
      // folded twice, and the size of a grain of rice
      nut_twelfth: function () { return P('M8.400 29.600C7.600 23 8.200 17.200 11.400 13.800Q14.600 10.800 18.400 12.200Q23.400 14.200 24 21.600L24.200 29.600', { f: '#f3d9bd', fo: '.85' }) + thin('M11.600 17.600q3.600-3 8.200-.6M11.800 21q4.400-2.600 9-.2M12.200 24.400q4.400-2 8.600.2', 0.8) + P('M13.400 9.600L18.600 7.400L19.800 10L14.600 12.200Z', { sw: 1.2 }) + thin('M16 8.500l1.200 2.600', 0.8) + thin('M12.400 5.600l-1.200-1.800M16.200 4.400V2M20.400 5l1.200-1.800', 1); }
    };
    Art.add('nutshell', { portraits: portraits, items: items });
  })();

  // ================================================================ WHAT EACH OF THEM IS HANDED TO
  root.__KeepersNutshell = { house: house, person: person, pantry: pantry, room: room, news: news, newsUnder: news, wall: wall, wallTop: wallTop, wallDoor: wallDoor, reel: reel };
  // the small things that the world file knows about and the picture shows: a tap finds them too
  var TAPS = {
    hall: [['chandelier', 70, 0, 44, 30], ['stairs', 214, 54, 96, 80], ['mat', 134, 184, 92, 15], ['kitchen_light', 132, 66, 22, 28]],
    landing: [['carpet', 34, 138, 118, 52], ['stairs', 306, 130, 52, 60], ['sconce', 84, 50, 18, 32]],
    passage: [['lamp', 196, 58, 20, 34], ['runner', 146, 140, 58, 40], ['blue_door', 82, 26, 30, 112], ['ladder_stair', 138, 30, 32, 102]],
    blueroom: [['bed', 124, 84, 94, 52], ['window', 180, 18, 42, 46]],
    rosalind: [['bed', 48, 84, 102, 50], ['dust', 198, 154, 96, 34], ['doorway', 8, 60, 28, 74]],
    dining: [['candles', 148, 88, 18, 54], ['candles', 186, 88, 18, 54], ['long_table', 60, 140, 140, 44], ['sideboard_lamp', 22, 66, 18, 29], ['decanter_glass', 58, 76, 40, 20], ['cruet', 213, 120, 18, 20], ['mantelpiece', 134, 80, 62, 52], ['nail', 154, 12, 22, 20, 'has:photo38'], ['glazed_door', 214, 56, 34, 60]],
    study: [['fireplace', 142, 88, 62, 46]],
    garden: [['panes', 66, 30, 216, 44], ['round_table', 200, 118, 28, 30], ['kitchen_phone', 325, 44, 20, 24]],
    kitchen: [['table', 96, 108, 118, 46], ['kettle', 264, 62, 28, 20]],
    cellar: [['steps', 6, 40, 52, 92], ['red_bulb', 325, 32, 20, 20], ['reading_lamp', 196, 42, 20, 33], ['paperbacks', 152, 58, 44, 18]],
    darkroom: [['red_lamp', 152, 8, 28, 30], ['bench', 60, 104, 160, 30]],
    shop: [['stove', 284, 90, 26, 44], ['saw', 190, 50, 20, 28], ['sawdust', 80, 174, 190, 20, 'ch<4']],
    drive: [['porch', 160, 88, 54, 14], ['porch_lamp', 177, 96, 20, 14], ['red_door', 178, 106, 18, 38], ['sign', 52, 98, 46, 14], ['gravel', 130, 162, 100, 34, 'ch<4'], ['snow', 128, 160, 104, 34, 'ch>=4'], ['bus', 2, 108, 100, 72, 'ch=4']],
    workshop: [['bench', 2, 106, 56, 32], ['bench_lamp', 25, 64, 20, 32, 'ch>=1'], ['ladder_stair', 12, 152, 48, 42]]
  };
  Object.keys(TAPS).forEach(function (r) { ROOMS[r].put = TAPS[r].map(function (t) { return hot('w_' + r + '_' + t[0], t.slice(1, 5), t[5]); }).concat(ROOMS[r].put); });
  if (Scene && Scene.add) Scene.add('nutshell', ROOMS, FOLK);
})(typeof window !== 'undefined' ? window : globalThis);
