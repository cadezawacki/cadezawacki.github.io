/* The Keepers of Forgotten Things: rooms drawn from a short description.
 *
 * A story without painted pictures gives each room a scene in its art file:
 *
 *   Scene.add('meridian', { lobby: {
 *     wall: '#d8cdb8', paper: 'stripe', dado: '#7d6248', floor: 'tile', floorc: '#cfc3aa', y: 138,
 *     put: [['window', 20, 30, 50, 62], ['counter', 210, 98, 120, 46, { id: 'desk' }], ['clock', 170, 30, 26, 26, { id: 'lobby_clock' }]],
 *     ways: { n: [300, 80] }, stand: [[120, 176], [210, 180]], who: { abel: [250, 180, 98] },
 *     at: { ledger: [250, 92] }, glow: [[180, 40, 70]], night: 0.35
 *   } }, { abel: { c: '#7a2f38', hat: 'pillbox', beard: 'mustache', hair: '#d8d4cc' } })
 *
 * The picture is 360 × 200 (the wall and the floor go on past its sides). x, y is a piece's top
 * left corner; y (the scene's) is where the wall meets the floor. A piece with an id is the thing
 * of that id: it can be tapped, and when it is something that can be carried it is drawn only
 * while it is there. if: any of the game's conditions. Pieces are drawn in the order they are put.
 * ways: where each way out is (its middle). stand: where people stand, by their feet, the first
 * for the first of them; who: one person's own place. A third number is the height at which
 * something in front of them (a counter) hides the rest. at: small things that have no piece.
 * dim: [[condition, how dark], …], the last that holds. The last argument of add: the people.
 *
 *   draw(scene, ctx) → svg text. ctx: { cond(c), here(id), min (the hour, in minutes) }
 *   figure(o) → a standing person, 40 × 84, feet at the bottom
 *   place(scene, ids) → { id: [x, y, cut] }: where each of these people stands
 *   hots(scene, ctx) → [{ id, x, y, w, h, small }]: what can be tapped as things are now, the big ones first
 *     (small: a thing with a place but no piece; the page draws its own picture there)
 *   ctx.pre: what the ids inside the svg start with, when one picture has to come out the same each time
 *   get(story, room), person(story, id), add(story, rooms, people), PIECES
 * Plain browser script (UMD), registers window.__KeepersScene. */
(function (root) {
  'use strict';
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  // a color made darker (k < 0) or lighter (k > 0)
  function sh(hex, k) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex)); if (!m) return hex;
    var n = parseInt(m[1], 16), t = k < 0 ? 0 : 255, p = Math.min(1, Math.abs(k));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { var x = Math.round(v + (t - v) * p).toString(16); return x.length < 2 ? '0' + x : x; }).join('');
  }
  function R(x, y, w, h, c, rx, more) { return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(0, w)) + '" height="' + r1(Math.max(0, h)) + '" fill="' + c + '"' + (rx ? ' rx="' + r1(rx) + '"' : '') + (more ? ' ' + more : '') + '/>'; }
  function P(d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more ? ' ' + more : '') + '/>'; }
  function L(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '') + '/>'; }
  function C(x, y, r, c, more) { return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function E(x, y, rx, ry, c, more) { return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function each(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i, n); return s; }
  function rnd(seed) { var t = seed || 1; return function () { t = (t * 16807) % 2147483647; return (t - 1) / 2147483646; }; }
  function T(x, y, size, c, s, more) { return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle" font-family="Georgia, serif"' + (more ? ' ' + more : '') + '>' + esc(s) + '</text>'; }
  var WOOD = '#8a6846', DARK = '#5c4632', BRASS = '#c8a04a', CLOTH = '#94505a', STEEL = '#8d9aa2', PAPER = '#efe6d0', GREEN = '#5f8a62', GLASS = '#bcd6de';
  // shadow a thing throws on the floor
  function shade(w, h) { return E(w / 2, h, w * 0.52, Math.min(5, 2 + w * 0.02), '#000', 'opacity=".16"'); }

  // Every piece: function (w, h, o, X) → svg, drawn from 0,0 to w,h. o.c its color, o.c2 a second.
  // X.night: 0–1; X.min: the hour; X.sky: 'night' | 'snow' | 'day' | 'dusk' | 'stars' | 'rain' | 'fog'.
  function sky(w, h, k, seed) {
    var top = { night: '#1b2747', snow: '#2a3757', day: '#a9cfe4', dusk: '#c98a78', stars: '#0a0f22', rain: '#5b6b78', fog: '#b9c2c1', dawn: '#e2b79a' }[k] || '#1b2747';
    var low = { night: '#31406a', snow: '#4a5a80', day: '#dcecf1', dusk: '#e9c79c', stars: '#141b38', rain: '#8694a0', fog: '#d3d9d6', dawn: '#f3dfc0' }[k] || '#31406a';
    var r = rnd(seed || 7), s = R(0, 0, w, h * 0.55, top) + R(0, h * 0.5, w, h * 0.5, low);
    if (k === 'night' || k === 'stars') s += each(k === 'stars' ? Math.max(8, Math.round(w * h / 90)) : 5, function () { return C(r() * w, r() * h * (k === 'stars' ? 1 : 0.7), 0.4 + r() * 0.7, '#fff', 'opacity="' + r1(0.4 + r() * 0.6) + '"'); });
    if (k === 'snow') s += '<g class="kps-snow">' + each(Math.max(6, Math.round(w * h / 160)), function () { return C(r() * w, r() * h, 0.6 + r() * 0.6, '#fff', 'opacity=".85"'); }) + '</g>';
    if (k === 'rain') s += each(Math.max(6, Math.round(w / 4)), function () { var x = r() * w, y = r() * h * 0.8; return L('M' + r1(x) + ' ' + r1(y) + 'l-1.6 5', '#d4dde2', 0.6); });
    return s;
  }
  function clip(w, h, inner, shape) { var id = 'kps' + (clip.pre || '') + (clip.n = (clip.n || 0) + 1); return '<clipPath id="' + id + '">' + (shape || '<rect width="' + r1(w) + '" height="' + r1(h) + '"/>') + '</clipPath><g clip-path="url(#' + id + ')">' + inner + '</g>'; }
  function hands(cx, cy, r, min, c) {
    var m = (min || 0) % 60, hr = ((min || 0) / 60) % 12, a = m * 6 * Math.PI / 180, b = hr * 30 * Math.PI / 180;
    return L('M' + r1(cx) + ' ' + r1(cy) + 'L' + r1(cx + Math.sin(b) * r * 0.5) + ' ' + r1(cy - Math.cos(b) * r * 0.5), c, Math.max(1, r * 0.12)) + L('M' + r1(cx) + ' ' + r1(cy) + 'L' + r1(cx + Math.sin(a) * r * 0.8) + ' ' + r1(cy - Math.cos(a) * r * 0.8), c, Math.max(0.7, r * 0.07));
  }
  function books(x, y, w, h, seed) {
    var r = rnd(seed), s = '', cs = ['#8c4f4a', '#4f6b8c', '#5d7a56', '#b08d4e', '#6b5478', '#3f5a58', '#a5684a'], at = x;
    while (at < x + w - 2) { var bw = 2 + r() * 3.2, bh = h * (0.68 + r() * 0.3); if (at + bw > x + w) break; if (r() > 0.08) s += R(at, y + h - bh, bw - 0.4, bh, cs[Math.floor(r() * cs.length)]); at += bw; }
    return s;
  }
  function legs(w, h, top, c) { return R(2, top, 4, h - top, c) + R(w - 6, top, 4, h - top, c); }

  var PIECES = {
    // ---------------------------------------------------------------- the wall
    window: function (w, h, o, X) {
      var c = o.c || '#e9e2d2', n = o.panes || 2;
      return R(-3, -3, w + 6, h + 6, sh(c, -0.18), 2) + R(-1.5, -1.5, w + 3, h + 3, c, 1) + clip(w, h, sky(w, h, o.sky || X.sky || 'night', o.seed || 11) + (o.view || '')) +
        each(n - 1, function (i) { return R((i + 1) * w / n - 1, 0, 2, h, c); }) + R(0, h * 0.42, w, 2, c) + R(-5, h + 3, w + 10, 3.4, sh(c, -0.1), 1) +
        (o.drape ? P('M-6 -7H' + (w * 0.24) + 'Q' + (w * 0.14) + ' ' + (h * 0.5) + ' ' + (-2) + ' ' + (h + 4) + 'H-8Z', o.drape) + P('M' + (w + 6) + ' -7H' + (w * 0.76) + 'Q' + (w * 0.86) + ' ' + (h * 0.5) + ' ' + (w + 2) + ' ' + (h + 4) + 'H' + (w + 8) + 'Z', o.drape) + R(-9, -9, w + 18, 3, BRASS, 1.5) : '');
    },
    porthole: function (w, h, o, X) {
      var r = Math.min(w, h) / 2, c = o.c || STEEL;
      return C(r, r, r, sh(c, -0.2)) + C(r, r, r * 0.88, c) + clip(r * 2, r * 2, sky(r * 2, r * 2, o.sky || 'stars', o.seed || 5) + (o.view || ''), '<circle cx="' + r1(r) + '" cy="' + r1(r) + '" r="' + r1(r * 0.74) + '"/>') +
        each(8, function (i) { var a = i * Math.PI / 4; return C(r + Math.cos(a) * r * 0.81, r + Math.sin(a) * r * 0.81, 1, sh(c, -0.35)); }) + L('M' + r1(r * 0.62) + ' ' + r1(r * 0.5) + 'q' + r1(r * 0.2) + ' ' + r1(-r * 0.16) + ' ' + r1(r * 0.42) + ' ' + r1(-r * 0.12), '#fff', 1.4, 'opacity=".5"');
    },
    door: function (w, h, o) {
      var c = o.c || WOOD, d = sh(c, -0.22), t = o.frame || sh(c, 0.18);
      return R(-4, -4, w + 8, h + 4, t, 1) + R(0, 0, w, h, o.open ? '#1d1a17' : c) +
        (o.open ? P('M0 0L' + (w * 0.3) + ' ' + (h * 0.05) + 'V' + (h * 0.97) + 'L0 ' + h + 'Z', c) : (o.glass
          ? R(w * 0.14, h * 0.08, w * 0.72, h * 0.42, o.glass === true ? GLASS : o.glass, 1, 'opacity=".85"') + R(w * 0.14, h * 0.58, w * 0.72, h * 0.32, d, 1)
          : R(w * 0.14, h * 0.07, w * 0.32, h * 0.36, d, 1) + R(w * 0.54, h * 0.07, w * 0.32, h * 0.36, d, 1) + R(w * 0.14, h * 0.52, w * 0.32, h * 0.38, d, 1) + R(w * 0.54, h * 0.52, w * 0.32, h * 0.38, d, 1)) +
          C(o.flip ? w * 0.12 : w * 0.88, h * 0.52, 1.9, BRASS)) +
        (o.text ? T(w / 2, h * 0.3, o.size || 7, o.ink || BRASS, o.text, 'font-weight="700"') : '');
    },
    doors: function (w, h, o) {
      var c = o.c || WOOD, half = w / 2;
      return R(-5, -5, w + 10, h + 5, o.frame || sh(c, 0.18), 1) + '<g>' + PIECES.door(half - 0.5, h, { c: c, glass: o.glass, frame: 'none' }, {}) + '</g><g transform="translate(' + r1(half + 0.5) + ' 0)">' + PIECES.door(half - 0.5, h, { c: c, glass: o.glass, flip: 1, frame: 'none' }, {}) + '</g>' + (o.text ? R(w * 0.1, -14, w * 0.8, 9, sh(c, -0.3), 1) + T(w / 2, -7, 6.4, BRASS, o.text, 'letter-spacing=".8"') : '');
    },
    arch: function (w, h, o) { var c = o.c || '#e4dac6'; return P('M-5 ' + h + 'V' + (w / 2) + 'A' + (w / 2 + 5) + ' ' + (w / 2 + 5) + ' 0 0 1 ' + (w + 5) + ' ' + (w / 2) + 'V' + h + 'Z', c) + P('M0 ' + h + 'V' + (w / 2) + 'A' + (w / 2) + ' ' + (w / 2) + ' 0 0 1 ' + w + ' ' + (w / 2) + 'V' + h + 'Z', o.c2 || '#2b2622') + (o.view || ''); },
    hatch: function (w, h, o) { var c = o.c || STEEL; return R(-4, -4, w + 8, h + 4, sh(c, -0.25), 7) + R(0, 0, w, h, o.open ? '#0f1418' : c, 5) + (o.open ? '' : R(w * 0.16, h * 0.12, w * 0.68, h * 0.24, GLASS, 3, 'opacity=".5"') + L('M' + w * 0.5 + ' ' + h * 0.4 + 'V' + h, sh(c, -0.25), 1.2) + C(w / 2, h * 0.58, 4, sh(c, -0.3)) + C(w / 2, h * 0.58, 1.6, o.lock ? '#df6b6b' : '#74d1b6')) + (o.text ? T(w / 2, -7, 6, '#dfe8ea', o.text) : ''); },
    elevator: function (w, h, o) {
      var c = o.c || BRASS;
      return R(-5, -12, w + 10, h + 12, sh(c, -0.45), 2) + R(0, 0, w, h, '#2a241d') + R(4, 6, w - 8, h - 8, '#4d3f2f') + P('M' + (w * 0.2) + ' -3A' + (w * 0.3) + ' ' + (w * 0.24) + ' 0 0 1 ' + (w * 0.8) + ' -3Z', sh(c, 0.35)) + L('M' + w / 2 + ' -3L' + r1(w * (0.3 + 0.4 * (o.floor == null ? 0.2 : o.floor))) + ' -9', '#8a2f2f', 1.2) +
        (o.open ? '' : each(Math.round(w / 6), function (i) { var x = i * 6 + 3; return L('M' + x + ' 0V' + h, c, 0.9); }) + each(Math.round(h / 12), function (i) { return L('M0 ' + (i * 12 + 6) + 'H' + w, c, 0.5, 'opacity=".7"'); }) + R(w / 2 - 1, 0, 2, h, sh(c, 0.2)));
    },
    stairs: function (w, h, o) {
      var c = o.c || WOOD, n = o.n || 7, s = '', i;
      for (i = 0; i < n; i++) { var x = o.flip ? 0 : i * w / n, ww = w - i * w / n; s += R(x, h - (i + 1) * h / n, ww, h / n + 0.4, sh(c, -0.1 + i * 0.035)) + R(x, h - (i + 1) * h / n, ww, 1.6, sh(c, 0.25)); }
      return s + (o.rail === false ? '' : L(o.flip ? 'M' + w + ' ' + (h * 0.62) + 'L' + (w * 0.06) + ' ' + (-h * 0.3) : 'M0 ' + (h * 0.62) + 'L' + (w * 0.94) + ' ' + (-h * 0.3), o.c2 || DARK, 3) + each(n, function (k) { var px = (k + 0.5) * w / n, x2 = o.flip ? w - px : px, top = h * 0.62 - (px / w) * h * 0.96; return L('M' + r1(x2) + ' ' + r1(top) + 'V' + r1(h - (k + 1) * h / n), o.c2 || DARK, 1); }));
    },
    down: function (w, h, o) { var c = o.c || '#4a4036'; return P('M0 0H' + w + 'L' + (w * 0.86) + ' ' + h + 'H' + (w * 0.14) + 'Z', '#1b1713') + each(4, function (i) { var k = i / 4; return R(w * 0.14 * k + 2, h * k, w - w * 0.28 * k - 4, h / 8, sh(c, 0.12 - i * 0.12)); }) + L('M0 0H' + w, sh(c, 0.4), 1.6); },
    ladder: function (w, h, o) { var c = o.c || STEEL; return L('M2 0V' + h + 'M' + (w - 2) + ' 0V' + h, c, 2.6) + each(Math.round(h / 9), function (i) { return L('M2 ' + (5 + i * 9) + 'H' + (w - 2), sh(c, 0.15), 2); }); },
    frame: function (w, h, o) { var c = o.c || BRASS; return R(-3, -3, w + 6, h + 6, sh(c, -0.25), 1) + R(-1.5, -1.5, w + 3, h + 3, c, 1) + R(0, 0, w, h, o.c2 || '#d8cbb0') + (o.pic || L('M' + w * 0.1 + ' ' + h * 0.8 + 'l' + w * 0.25 + ' ' + (-h * 0.35) + 'l' + w * 0.2 + ' ' + h * 0.2 + 'l' + w * 0.35 + ' ' + (-h * 0.4), sh(o.c2 || '#d8cbb0', -0.35), 1.4)); },
    portrait: function (w, h, o) { return PIECES.frame(w, h, { c: o.c, c2: o.c2 || '#4f463b', pic: C(w / 2, h * 0.38, w * 0.19, '#d9b896') + P('M' + w * 0.18 + ' ' + h + 'Q' + w * 0.2 + ' ' + h * 0.6 + ' ' + w * 0.5 + ' ' + h * 0.6 + 'T' + w * 0.82 + ' ' + h + 'Z', o.coat || '#7a5a6a') + P('M' + w * 0.3 + ' ' + h * 0.36 + 'Q' + w * 0.3 + ' ' + h * 0.16 + ' ' + w * 0.5 + ' ' + h * 0.16 + 'T' + w * 0.7 + ' ' + h * 0.36 + 'Q' + w * 0.5 + ' ' + h * 0.24 + ' ' + w * 0.3 + ' ' + h * 0.36 + 'Z', o.hair || '#6b5442') }); },
    photos: function (w, h, o) { var r = rnd(o.seed || 9); return each(o.n || 6, function (i, n) { var k = Math.ceil(n / 2), x = (i % k) * w / k, y = Math.floor(i / k) * h / 2 + r() * 2; return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')">' + R(0, 0, w / k - 5, h / 2 - 5, '#3c342b', 1) + R(1.6, 1.6, w / k - 8.2, h / 2 - 8.2, ['#cbbfa5', '#b6ab95', '#d8ceb8'][i % 3]) + C((w / k - 5) / 2, (h / 2 - 5) * 0.42, 2.1, '#6f6455') + R((w / k - 5) / 2 - 3, (h / 2 - 5) * 0.58, 6, (h / 2 - 5) * 0.3, '#6f6455', 2) + '</g>'; }); },
    mirror: function (w, h, o) { var c = o.c || BRASS; return R(-3, -3, w + 6, h + 6, sh(c, -0.1), o.round ? w / 2 : 3) + R(0, 0, w, h, '#a9c2c6', o.round ? w / 2 : 1) + P('M' + w * 0.12 + ' ' + h * 0.7 + 'L' + w * 0.6 + ' ' + h * 0.06 + 'H' + w * 0.8 + 'L' + w * 0.12 + ' ' + h * 0.94 + 'Z', '#fff', 'opacity=".28"') + (o.crack ? L('M' + w * 0.3 + ' 0L' + w * 0.45 + ' ' + h * 0.4 + 'L' + w * 0.2 + ' ' + h * 0.62 + 'M' + w * 0.45 + ' ' + h * 0.4 + 'L' + w * 0.8 + ' ' + h * 0.7, '#f5fafa', 0.9) : ''); },
    clock: function (w, h, o, X) { var r = Math.min(w, h) / 2, c = o.c || DARK; return C(r, r, r, c) + C(r, r, r * 0.84, o.face || '#f3ecd9') + each(12, function (i) { var a = i * Math.PI / 6; return L('M' + r1(r + Math.sin(a) * r * 0.74) + ' ' + r1(r - Math.cos(a) * r * 0.74) + 'L' + r1(r + Math.sin(a) * r * 0.62) + ' ' + r1(r - Math.cos(a) * r * 0.62), '#4a4033', i % 3 ? 0.6 : 1.2); }) + hands(r, r, r * 0.7, o.min == null ? X.min : o.min, '#2b241c') + C(r, r, r * 0.07, '#2b241c'); },
    tallclock: function (w, h, o, X) { var c = o.c || DARK; return shade(w, h) + R(w * 0.08, h * 0.3, w * 0.84, h * 0.7, c, 1) + R(0, h * 0.06, w, h * 0.28, sh(c, 0.08), 2) + P('M0 ' + h * 0.07 + 'Q' + w / 2 + ' ' + (-h * 0.06) + ' ' + w + ' ' + h * 0.07 + 'Z', sh(c, 0.12)) + '<g transform="translate(' + r1(w * 0.12) + ' ' + r1(h * 0.09) + ')">' + PIECES.clock(w * 0.76, w * 0.76, { c: BRASS, min: o.min }, X) + '</g>' + R(w * 0.24, h * 0.42, w * 0.52, h * 0.4, '#1f1a15', 1) + '<g class="kps-pend" style="transform-origin:' + r1(w / 2) + 'px ' + r1(h * 0.42) + 'px">' + L('M' + w / 2 + ' ' + h * 0.43 + 'V' + h * 0.7, BRASS, 1) + C(w / 2, h * 0.72, w * 0.14, BRASS) + '</g>'; },
    // the big face of a tower or a gallery clock, seen from behind, with the light coming through
    dialback: function (w, h, o, X) { var r = Math.min(w, h) / 2; return C(r, r, r, sh(BRASS, -0.4)) + C(r, r, r * 0.93, o.c || '#e9dfb9') + each(12, function (i) { var a = i * Math.PI / 6, x = r - Math.sin(a) * r * 0.78, y = r - Math.cos(a) * r * 0.78; return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + (-i * 30) + ')">' + R(-r * 0.022, -r * 0.1, r * 0.044, r * 0.2, '#5a4a2e') + (i % 3 ? '' : R(-r * 0.08, -r * 0.1, r * 0.044, r * 0.2, '#5a4a2e') + R(r * 0.036, -r * 0.1, r * 0.044, r * 0.2, '#5a4a2e')) + '</g>'; }) + '<g transform="translate(' + r1(r * 2) + ' 0) scale(-1 1)">' + hands(r, r, r * 0.86, o.min == null ? X.min : o.min, '#3b2f1c') + '</g>' + L('M' + r + ' 0V' + (r * 2) + 'M0 ' + r + 'H' + (r * 2), '#5a4a2e', 1, 'opacity=".4"') + C(r, r, r * 0.06, '#3b2f1c'); },
    gears: function (w, h, o) { var c = o.c || BRASS, G = function (x, y, r, n, k) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')"><g class="kps-turn' + (k ? ' is-back' : '') + '">' + each(n, function (i) { return '<rect x="' + r1(-r * 0.1) + '" y="' + r1(-r * 1.14) + '" width="' + r1(r * 0.2) + '" height="' + r1(r * 0.3) + '" fill="' + sh(c, -0.12) + '" transform="rotate(' + r1(i * 360 / n) + ')"/>'; }) + C(0, 0, r, sh(c, -0.05)) + C(0, 0, r * 0.72, sh(c, -0.45)) + each(4, function (i) { return '<rect x="' + r1(-r * 0.09) + '" y="' + r1(-r * 0.8) + '" width="' + r1(r * 0.18) + '" height="' + r1(r * 1.6) + '" fill="' + sh(c, 0.05) + '" transform="rotate(' + i * 45 + ')"/>'; }) + C(0, 0, r * 0.2, sh(c, -0.4)) + '</g></g>'; }; return G(w * 0.3, h * 0.42, h * 0.34, 14) + G(w * 0.66, h * 0.66, h * 0.24, 10, 1) + G(w * 0.86, h * 0.3, h * 0.17, 8); },
    pendulum: function (w, h, o) { return '<g class="kps-pend" style="transform-origin:' + r1(w / 2) + 'px 0px">' + L('M' + w / 2 + ' 0V' + h * 0.84, sh(BRASS, -0.2), 2) + C(w / 2, h * 0.86, w * 0.4, BRASS) + C(w / 2, h * 0.86, w * 0.26, sh(BRASS, 0.25)) + '</g>'; },
    sconce: function (w, h, o) { return P('M' + w * 0.1 + ' ' + h * 0.5 + 'L' + w * 0.24 + ' 0H' + w * 0.76 + 'L' + w * 0.9 + ' ' + h * 0.5 + 'Z', o.c || '#ffe9b4') + R(w * 0.42, h * 0.5, w * 0.16, h * 0.3, BRASS) + E(w / 2, h * 0.86, w * 0.22, h * 0.12, BRASS); },
    keyrack: function (w, h, o) { var c = o.c || DARK, nx = o.nx || 6, ny = o.ny || 4, cw = (w - 4) / nx, ch = (h - 4) / ny, r = rnd(o.seed || 21); return R(0, 0, w, h, c, 1) + each(nx * ny, function (i) { var x = 2 + (i % nx) * cw, y = 2 + Math.floor(i / nx) * ch; return R(x + 0.8, y + 0.8, cw - 1.6, ch - 1.6, sh(c, -0.35)) + (r() > 0.35 ? C(x + cw * 0.34, y + ch * 0.36, 1.2, BRASS) + R(x + cw * 0.28, y + ch * 0.42, 1, ch * 0.34, BRASS) : '') + (r() > 0.6 ? R(x + cw * 0.56, y + ch * 0.3, cw * 0.26, ch * 0.5, PAPER) : ''); }); },
    switchboard: function (w, h, o) { var c = o.c || DARK; return shade(w, h) + R(0, 0, w, h * 0.66, c, 2) + R(3, 3, w - 6, h * 0.5, sh(c, -0.4), 1) + each(24, function (i) { return C(8 + (i % 8) * (w - 16) / 7, 8 + Math.floor(i / 8) * h * 0.15, 1.3, i % 5 === 0 ? '#ffd98a' : BRASS); }) + P('M-3 ' + h * 0.66 + 'H' + (w + 3) + 'L' + w + ' ' + h * 0.76 + 'H0Z', sh(c, 0.15)) + L('M' + w * 0.24 + ' ' + h * 0.68 + 'Q' + w * 0.2 + ' ' + h * 0.4 + ' ' + w * 0.34 + ' ' + h * 0.26 + 'M' + w * 0.5 + ' ' + h * 0.68 + 'Q' + w * 0.66 + ' ' + h * 0.5 + ' ' + w * 0.6 + ' ' + h * 0.14 + 'M' + w * 0.7 + ' ' + h * 0.68 + 'Q' + w * 0.86 + ' ' + h * 0.5 + ' ' + w * 0.8 + ' ' + h * 0.28, '#a03e3e', 1.4) + legs(w, h, h * 0.74, sh(c, -0.1)); },
    board: function (w, h, o) { var c = o.c || '#b98f5c', r = rnd(o.seed || 3); return R(-2, -2, w + 4, h + 4, DARK, 1) + R(0, 0, w, h, c) + each(o.n || 6, function () { var pw = w * (0.14 + r() * 0.1), ph = h * (0.22 + r() * 0.14), x = 2 + r() * (w - pw - 4), y = 2 + r() * (h - ph - 4); return '<g transform="rotate(' + r1(r() * 8 - 4) + ' ' + r1(x) + ' ' + r1(y) + ')">' + R(x, y, pw, ph, [PAPER, '#e8dcc0', '#dfe6e2'][Math.floor(r() * 3)]) + C(x + pw / 2, y + 1.6, 1, '#b04a4a') + '</g>'; }); },
    blackboard: function (w, h, o) { return R(-2.5, -2.5, w + 5, h + 5, WOOD, 1) + R(0, 0, w, h, o.c || '#2f3f3a') + (o.text ? T(w / 2, h * 0.55, o.size || 8, '#e8efe9', o.text) : L('M' + w * 0.12 + ' ' + h * 0.3 + 'h' + w * 0.5 + 'M' + w * 0.12 + ' ' + h * 0.5 + 'h' + w * 0.66 + 'M' + w * 0.12 + ' ' + h * 0.7 + 'h' + w * 0.36, '#dfe8e3', 1, 'opacity=".7"')); },
    poster: function (w, h, o) { var c = o.c || '#b5483f'; return R(0, 0, w, h, c, 0.5) + R(2, 2, w - 4, h - 4, 'none', 0, 'stroke="' + sh(c, 0.6) + '" stroke-width=".8"') + (o.pic || C(w / 2, h * 0.46, w * 0.24, sh(c, 0.6)) + P('M' + w * 0.5 + ' ' + h * 0.24 + 'l' + w * 0.06 + ' ' + h * 0.14 + 'h' + (-w * 0.12) + 'z', sh(c, -0.4))) + T(w / 2, h * 0.19, o.size || Math.max(4, w * 0.17), sh(c, 0.75), o.text || '', 'font-weight="700"') + T(w / 2, h * 0.9, Math.max(3.4, w * 0.12), sh(c, 0.75), o.sub || ''); },
    curtain: function (w, h, o) { var c = o.c || '#8e3540', n = Math.max(3, Math.round(w / 9)), half = function (x, ww, k) { return each(k, function (i) { var cw = ww / k; return R(x + i * cw, 0, cw + 0.4, h, sh(c, i % 2 ? -0.12 : 0.03)); }); }; return o.open ? half(0, w * 0.2, 3) + half(w * 0.8, w * 0.2, 3) + P('M0 0H' + w + 'V' + h * 0.14 + each(6, function (i) { return 'q' + r1(-w / 12) + ' ' + r1(h * 0.08) + ' ' + r1(-w / 6) + ' 0'; }) + 'Z', sh(c, -0.05)) : half(0, w, n) + P('M0 0H' + w + 'V' + h * 0.1 + each(6, function () { return 'q' + r1(-w / 12) + ' ' + r1(h * 0.07) + ' ' + r1(-w / 6) + ' 0'; }) + 'Z', sh(c, 0.1)) + R(0, h - 3, w, 3, BRASS, 0, 'opacity=".75"'); },
    fireplace: function (w, h, o) { var c = o.c || '#d5cbb8'; return R(-3, 0, w + 6, h * 0.1, sh(c, -0.12), 1) + R(0, h * 0.1, w, h * 0.9, c) + P('M' + w * 0.18 + ' ' + h + 'V' + h * 0.42 + 'Q' + w * 0.5 + ' ' + h * 0.22 + ' ' + w * 0.82 + ' ' + h * 0.42 + 'V' + h + 'Z', '#221c18') + (o.out ? R(w * 0.3, h * 0.9, w * 0.4, h * 0.06, '#5d564e', 1) : '<g class="kps-fire">' + P('M' + w * 0.34 + ' ' + h * 0.96 + 'Q' + w * 0.3 + ' ' + h * 0.7 + ' ' + w * 0.46 + ' ' + h * 0.54 + 'Q' + w * 0.5 + ' ' + h * 0.7 + ' ' + w * 0.58 + ' ' + h * 0.6 + 'Q' + w * 0.7 + ' ' + h * 0.78 + ' ' + w * 0.64 + ' ' + h * 0.96 + 'Z', '#f09a3e') + P('M' + w * 0.42 + ' ' + h * 0.96 + 'Q' + w * 0.4 + ' ' + h * 0.8 + ' ' + w * 0.5 + ' ' + h * 0.72 + 'Q' + w * 0.6 + ' ' + h * 0.84 + ' ' + w * 0.57 + ' ' + h * 0.96 + 'Z', '#ffe08a') + '</g>') + R(w * 0.26, h * 0.94, w * 0.48, h * 0.05, DARK, 1); },
    pipes: function (w, h, o) { var c = o.c || STEEL; return each(o.n || 3, function (i, n) { var y = (i + 0.5) * h / n, t = h / n * 0.5; return R(0, y - t / 2, w, t, sh(c, i % 2 ? -0.12 : 0), t / 2) + R(0, y - t * 0.3, w, t * 0.2, sh(c, 0.35), t / 9, 'opacity=".6"') + each(Math.max(1, Math.round(w / 60)), function (k) { return R(14 + k * 60, y - t * 0.7, 5, t * 1.4, sh(c, -0.28), 1); }); }); },
    radiator: function (w, h, o) { var c = o.c || '#c9c3b4', n = Math.round(w / 6); return each(n, function (i) { return R(i * w / n + 0.6, 0, w / n - 1.2, h - 3, sh(c, i % 2 ? -0.08 : 0), 2.4); }) + R(0, h * 0.18, w, 2, sh(c, -0.25)) + R(0, h * 0.72, w, 2, sh(c, -0.25)); },
    shelf: function (w, h, o) { var c = o.c || WOOD; return R(0, h * 0.86, w, Math.max(2.4, h * 0.14), c, 0.6) + (o.with === 'bottles' ? PIECES.bottles(w * 0.94, h * 0.86, o, {}) : o.with === 'jars' ? PIECES.jars(w * 0.94, h * 0.86, o, {}) : o.with === 'none' ? '' : books(w * 0.03, 0, w * 0.94, h * 0.86, o.seed || 31)); },
    bars: function (w, h, o) { var c = o.c || '#3f474b'; return R(0, 0, w, h, o.c2 || '#1c1a18') + each(Math.round(w / 7), function (i) { return R(2 + i * 7, 0, 1.8, h, c); }) + R(0, h * 0.3, w, 2, c) + R(0, h * 0.7, w, 2, c); },
    sign: function (w, h, o) { var c = o.c || '#2f5c55'; return R(0, 0, w, h, c, o.rx == null ? 2 : o.rx) + R(1.6, 1.6, w - 3.2, h - 3.2, 'none', 1, 'stroke="' + (o.ink || '#f3e6c0') + '" stroke-width=".6"') + T(w / 2, h * 0.5 + (o.size || h * 0.46) * 0.36, o.size || r1(h * 0.46), o.ink || '#f3e6c0', o.text || '', 'font-weight="700" letter-spacing=".6"'); },
    text: function (w, h, o) { return T(w / 2, h * 0.75, o.size || h, o.c || '#2b241c', o.text || '', o.bold === false ? '' : 'font-weight="700"'); },

    // ---------------------------------------------------------------- furniture
    counter: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + R(-4, 0, w + 8, 5, o.c2 || sh(c, 0.35), 1.4) + R(0, 5, w, h - 5, c) + each(Math.max(2, Math.round(w / 26)), function (i, n) { var cw = w / n; return R(i * cw + 3, 10, cw - 6, h - 16, sh(c, -0.16), 1); }) + (o.brass ? L('M2 ' + (h - 5) + 'H' + (w - 2), BRASS, 2) : ''); },
    desk: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + R(-2, 0, w + 4, 4, sh(c, 0.22), 1) + R(0, 4, w * 0.3, h - 4, c) + R(w * 0.7, 4, w * 0.3, h - 4, c) + R(w * 0.3, 4, w * 0.4, h * 0.22, sh(c, -0.08)) + R(w * 0.3, h * 0.3, w * 0.4, h * 0.7, '#000', 0, 'opacity=".28"') + each(3, function (i) { var y = 7 + i * (h - 9) / 3; return R(3, y, w * 0.3 - 6, (h - 9) / 3 - 2.4, sh(c, -0.14), 0.8) + C(w * 0.15, y + (h - 9) / 6 - 1, 1.1, BRASS) + R(w * 0.7 + 3, y, w * 0.3 - 6, (h - 9) / 3 - 2.4, sh(c, -0.14), 0.8) + C(w * 0.85, y + (h - 9) / 6 - 1, 1.1, BRASS); }) + (o.papers ? R(w * 0.36, -2, w * 0.16, 2.4, PAPER) + R(w * 0.4, -3.4, w * 0.14, 2, '#dfe6e2') : ''); },
    table: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + legs(w, h, 3, sh(c, -0.18)) + R(-2, 0, w + 4, 4.4, sh(c, 0.12), 1.2) + (o.cloth ? P('M-4 0H' + (w + 4) + 'V' + h * 0.55 + each(5, function () { return 'q' + r1(-(w + 8) / 10) + ' 4 ' + r1(-(w + 8) / 5) + ' 0'; }) + 'Z', o.cloth) : ''); },
    roundtable: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + R(w / 2 - 2, h * 0.2, 4, h * 0.76, sh(c, -0.2)) + P('M' + w * 0.24 + ' ' + h + 'Q' + w / 2 + ' ' + h * 0.78 + ' ' + w * 0.76 + ' ' + h + 'Z', sh(c, -0.2)) + (o.cloth ? P('M0 ' + h * 0.12 + 'Q' + w / 2 + ' ' + (-h * 0.06) + ' ' + w + ' ' + h * 0.12 + 'L' + w * 0.95 + ' ' + h * 0.66 + 'Q' + w * 0.5 + ' ' + h * 0.78 + ' ' + w * 0.05 + ' ' + h * 0.66 + 'Z', o.cloth) + E(w / 2, h * 0.12, w / 2, h * 0.09, sh(o.cloth, 0.3)) : E(w / 2, h * 0.14, w / 2, h * 0.1, sh(c, 0.12))); },
    chair: function (w, h, o) { var c = o.c || WOOD, s = o.c2 || CLOTH; return shade(w, h) + R(o.flip ? w - 4 : 0, 0, 4, h, sh(c, -0.05), 1) + R(o.flip ? 0 : w - 4, h * 0.52, 4, h * 0.48, sh(c, -0.2), 1) + R(0, h * 0.5, w, h * 0.12, s, 1.6) + R(o.flip ? w - 7 : 1, h * 0.06, 6, h * 0.36, s, 1.6); },
    armchair: function (w, h, o) { var c = o.c || CLOTH; return shade(w, h) + R(w * 0.1, 0, w * 0.8, h * 0.7, c, w * 0.16) + R(w * 0.16, h * 0.44, w * 0.68, h * 0.34, sh(c, 0.14), 3) + R(0, h * 0.36, w * 0.2, h * 0.54, sh(c, -0.1), 4) + R(w * 0.8, h * 0.36, w * 0.2, h * 0.54, sh(c, -0.1), 4) + R(w * 0.08, h * 0.9, 3, h * 0.1, DARK) + R(w * 0.92 - 3, h * 0.9, 3, h * 0.1, DARK); },
    sofa: function (w, h, o) { var c = o.c || CLOTH; return shade(w, h) + R(w * 0.04, 0, w * 0.92, h * 0.7, c, 6) + R(w * 0.1, h * 0.42, w * 0.4, h * 0.34, sh(c, 0.14), 3) + R(w * 0.5, h * 0.42, w * 0.4, h * 0.34, sh(c, 0.1), 3) + R(0, h * 0.32, w * 0.12, h * 0.58, sh(c, -0.12), 4) + R(w * 0.88, h * 0.32, w * 0.12, h * 0.58, sh(c, -0.12), 4) + R(w * 0.05, h * 0.9, 3, h * 0.1, DARK) + R(w * 0.95 - 3, h * 0.9, 3, h * 0.1, DARK); },
    stool: function (w, h, o) { var c = o.c || DARK; return shade(w, h) + L('M' + w * 0.24 + ' ' + h * 0.16 + 'L' + w * 0.08 + ' ' + h + 'M' + w * 0.76 + ' ' + h * 0.16 + 'L' + w * 0.92 + ' ' + h, c, 2) + L('M' + w * 0.16 + ' ' + h * 0.66 + 'H' + w * 0.84, c, 1.4) + R(0, 0, w, h * 0.17, o.c2 || CLOTH, 2.4); },
    bench: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + legs(w, h, 3, sh(c, -0.2)) + R(0, 0, w, 4, c, 1); },
    bed: function (w, h, o) { var c = o.c || BRASS, q = o.c2 || '#8aa0b8'; return shade(w, h) + R(0, 0, 4, h, c, 2) + R(w - 4, h * 0.34, 4, h * 0.66, c, 2) + L('M2 ' + h * 0.12 + 'H12M2 ' + h * 0.4 + 'H12', c, 2) + R(4, h * 0.56, w - 8, h * 0.26, '#efe9dc', 3) + P('M' + w * 0.28 + ' ' + h * 0.5 + 'H' + (w - 5) + 'V' + h * 0.9 + 'H' + w * 0.28 + 'Z', q) + P('M' + w * 0.28 + ' ' + h * 0.5 + 'H' + w * 0.36 + 'V' + h * 0.9 + 'H' + w * 0.28 + 'Z', sh(q, 0.35)) + R(7, h * 0.4, w * 0.2, h * 0.2, '#fbf8f0', 4); },
    bookcase: function (w, h, o) { var c = o.c || WOOD, n = o.n || 4, sh0 = (h - 5) / n; return shade(w, h) + R(0, 0, w, h, sh(c, -0.05), 1) + each(n, function (i) { return R(3, 3 + i * sh0, w - 6, sh0 - 2.4, sh(c, -0.42)) + books(4, 4.4 + i * sh0, w - 8, sh0 - 4, (o.seed || 40) + i * 17); }); },
    cabinet: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + R(0, 0, w, h - 2, c, 1.4) + R(3, 4, w / 2 - 4.5, h - 11, o.glass ? '#7d9298' : sh(c, -0.14), 1) + R(w / 2 + 1.5, 4, w / 2 - 4.5, h - 11, o.glass ? '#7d9298' : sh(c, -0.14), 1) + (o.glass ? each(3, function (i) { return R(4, 4 + (i + 1) * (h - 11) / 3 - 2, w - 8, 1.6, sh(c, 0.1)); }) + PIECES.bottles(w * 0.8, (h - 11) / 3 - 4, { seed: 4 }, {}).replace(/^/, '<g transform="translate(' + r1(w * 0.1) + ' 7)">') + '</g>' : '') + C(w / 2 - 3, h * 0.5, 1.3, BRASS) + C(w / 2 + 3, h * 0.5, 1.3, BRASS); },
    drawers: function (w, h, o) { var c = o.c || WOOD, n = o.n || 4, k = o.cols || 1, ch = (h - 5) / n, cw = (w - 3) / k; return shade(w, h) + R(-1.5, 0, w + 3, 3, sh(c, 0.2), 1) + R(0, 3, w, h - 3, c, 1) + each(n * k, function (i) { var x = 1.5 + (i % k) * cw, y = 4 + Math.floor(i / k) * ch; return R(x + 1, y + 1, cw - 2, ch - 2, i === o.ajar ? '#2a221a' : sh(c, -0.14), 0.8) + (i === o.ajar ? R(x + 1, y + ch * 0.42, cw - 2, ch * 0.5, sh(c, 0.1), 0.8) : '') + C(x + cw / 2, y + ch / 2 + (i === o.ajar ? ch * 0.17 : 0), Math.min(1.3, ch * 0.16), BRASS); }); },
    wardrobe: function (w, h, o) { var c = o.c || WOOD; return shade(w, h) + R(-2, 0, w + 4, h * 0.05, sh(c, 0.15), 1) + R(0, h * 0.05, w, h * 0.93, c, 1) + (o.open ? R(3, h * 0.09, w - 6, h * 0.84, '#241d17') + each(5, function (i) { return P('M' + r1(8 + i * (w - 16) / 5) + ' ' + r1(h * 0.16) + 'h' + r1((w - 16) / 6) + 'v' + r1(h * (0.4 + (i % 3) * 0.08)) + 'h' + r1(-(w - 16) / 6) + 'z', ['#7d4a58', '#4c6277', '#6f7a55', '#8c7a52', '#5b4a68'][i]); }) : R(3, h * 0.1, w / 2 - 4.5, h * 0.8, sh(c, -0.13), 1) + R(w / 2 + 1.5, h * 0.1, w / 2 - 4.5, h * 0.8, sh(c, -0.13), 1) + C(w / 2 - 3, h * 0.52, 1.4, BRASS) + C(w / 2 + 3, h * 0.52, 1.4, BRASS)); },
    safe: function (w, h, o) { var c = o.c || '#4a5557'; return shade(w, h) + R(0, 0, w, h - 2, c, 3) + R(3, 3, w - 6, h - 8, o.open ? '#15191a' : sh(c, 0.1), 2) + (o.open ? R(5, h * 0.5, w - 10, 1.6, sh(c, 0.3)) : C(w * 0.42, h * 0.46, Math.min(w, h) * 0.17, sh(c, 0.4)) + C(w * 0.42, h * 0.46, Math.min(w, h) * 0.1, sh(c, -0.2)) + L('M' + w * 0.7 + ' ' + h * 0.36 + 'V' + h * 0.56, BRASS, 2.4)); },
    stove: function (w, h, o) { var c = o.c || '#3d4244'; return shade(w, h) + R(w * 0.3, -h * 0.9, w * 0.16, h * 0.92, sh(c, 0.12)) + R(0, 0, w, h * 0.92, c, 2) + R(-2, 0, w + 4, h * 0.1, sh(c, 0.18), 1) + R(w * 0.14, h * 0.3, w * 0.44, h * 0.34, o.out ? '#1c1a18' : '#e58a36', 2) + (o.out ? '' : R(w * 0.14, h * 0.3, w * 0.44, h * 0.34, '#ffcf6b', 2, 'class="kps-fire" opacity=".55"')) + each(4, function (i) { return R(w * 0.14 + i * w * 0.12, h * 0.3, 1.2, h * 0.34, c); }) + C(w * 0.78, h * 0.4, 2, BRASS) + C(w * 0.78, h * 0.6, 2, BRASS); },
    sink: function (w, h, o) { var c = o.c || '#dfe3df'; return shade(w, h) + R(w * 0.16, h * 0.4, w * 0.68, h * 0.6, sh(c, -0.18)) + P('M0 ' + h * 0.18 + 'H' + w + 'L' + w * 0.92 + ' ' + h * 0.46 + 'H' + w * 0.08 + 'Z', c) + L('M' + w * 0.5 + ' ' + h * 0.18 + 'V0H' + w * 0.66 + 'V' + h * 0.08, STEEL, 2.4); },
    workbench: function (w, h, o) { var c = o.c || '#a07a4e'; return shade(w, h) + R(3, 4, 6, h - 4, sh(c, -0.2)) + R(w - 9, 4, 6, h - 4, sh(c, -0.2)) + R(3, h * 0.66, w - 6, 3, sh(c, -0.12)) + R(-2, 0, w + 4, 5.4, c, 1) + (o.vise === false ? '' : R(w * 0.06, -5, 10, 6, STEEL, 1) + L('M' + w * 0.04 + ' -2H' + (w * 0.06 + 14), STEEL, 1.6)); },
    piano: function (w, h, o) { var c = o.c || '#2d2623'; return shade(w, h) + R(0, 0, w, h * 0.5, c, 1.6) + R(3, 4, w - 6, h * 0.34, sh(c, 0.1), 1) + R(-2, h * 0.48, w + 4, h * 0.14, sh(c, 0.16), 1) + R(3, h * 0.5, w - 6, h * 0.07, '#f4efe2') + each(Math.round(w / 4), function (i) { return i % 7 === 2 || i % 7 === 6 ? '' : R(5 + i * 4, h * 0.5, 1.7, h * 0.045, '#17130f'); }) + R(3, h * 0.62, w - 6, h * 0.34, c) + R(w * 0.4, -h * 0.02, w * 0.2, h * 0.14, PAPER); },
    trunk: function (w, h, o) { var c = o.c || '#6e5338'; return shade(w, h) + R(0, h * 0.34, w, h * 0.66, c, 1.4) + (o.open ? P('M0 ' + h * 0.36 + 'L' + w * 0.06 + ' ' + (-h * 0.16) + 'H' + w * 0.94 + 'L' + w + ' ' + h * 0.36 + 'Z', sh(c, -0.25)) : R(0, 0, w, h * 0.4, sh(c, 0.1), 3)) + R(w * 0.14, o.open ? h * 0.34 : 0, 4, o.open ? h * 0.66 : h, sh(BRASS, -0.15)) + R(w * 0.86 - 4, o.open ? h * 0.34 : 0, 4, o.open ? h * 0.66 : h, sh(BRASS, -0.15)) + R(w / 2 - 3.4, h * 0.32, 6.8, 7, BRASS, 1); },
    crate: function (w, h, o) { var c = o.c || '#a4814f'; return shade(w, h) + R(0, 0, w, h, sh(c, -0.12), 1) + each(4, function (i) { return R(1.4, 1.4 + i * (h - 2) / 4, w - 2.8, (h - 2) / 4 - 1.2, sh(c, i % 2 ? 0.05 : 0)); }) + L('M2 2L' + (w - 2) + ' ' + (h - 2), sh(c, -0.25), 2.4) + (o.text ? T(w / 2, h * 0.62, Math.min(9, w * 0.2), sh(c, -0.55), o.text, 'font-weight="700"') : ''); },
    barrel: function (w, h, o) { var c = o.c || '#8a6238'; return shade(w, h) + P('M' + w * 0.1 + ' 0H' + w * 0.9 + 'Q' + w * 1.06 + ' ' + h / 2 + ' ' + w * 0.9 + ' ' + h + 'H' + w * 0.1 + 'Q' + (-w * 0.06) + ' ' + h / 2 + ' ' + w * 0.1 + ' 0Z', c) + each(3, function (i) { return L('M' + w * (0.32 + i * 0.18) + ' 1V' + (h - 1), sh(c, -0.18), 0.8); }) + R(w * 0.03, h * 0.18, w * 0.94, 2.4, STEEL) + R(w * 0.03, h * 0.76, w * 0.94, 2.4, STEEL); },
    rug: function (w, h, o) { var c = o.c || '#8c4650'; return E(w / 2, h / 2, w / 2, h / 2, c) + E(w / 2, h / 2, w * 0.42, h * 0.38, 'none', 'stroke="' + sh(c, 0.4) + '" stroke-width="1.4"') + E(w / 2, h / 2, w * 0.24, h * 0.2, sh(c, 0.22)); },
    runner: function (w, h, o) { var c = o.c || '#8c3a44'; return P('M' + w * 0.36 + ' 0H' + w * 0.64 + 'L' + w + ' ' + h + 'H0Z', c) + P('M' + w * 0.4 + ' 0H' + w * 0.6 + 'L' + w * 0.9 + ' ' + h + 'H' + w * 0.1 + 'Z', sh(c, 0.12)); },
    rail: function (w, h, o) { var c = o.c || BRASS; return R(0, 0, w, 3.4, c, 1.7) + R(0, h - 3, w, 3, sh(c, -0.15), 1) + each(Math.round(w / 9), function (i) { if (o.gap && i * 9 > w * o.gap[0] && i * 9 < w * o.gap[1]) return ''; return P('M' + (4 + i * 9) + ' 3q-2 ' + r1(h * 0.24) + ' 0 ' + r1(h * 0.42) + 't0 ' + r1(h * 0.44) + 'h2q-2 ' + r1(-h * 0.24) + ' 0 ' + r1(-h * 0.44) + 't0 ' + r1(-h * 0.42) + 'z', c); }); },
    seats: function (w, h, o) { var c = o.c || '#8b3440', n = Math.max(3, Math.round(w / 20)), sw = w / n; return each(n, function (i) { return R(i * sw + 1, 0, sw - 2, h, sh(c, i % 2 ? -0.05 : 0.02), sw * 0.3) + R(i * sw + 3, 3, sw - 6, h * 0.5, sh(c, 0.14), sw * 0.22); }) + R(0, h - 3, w, 3, DARK); },

    // ---------------------------------------------------------------- light
    chandelier: function (w, h, o) { var c = o.c || BRASS; return L('M' + w / 2 + ' ' + (-60) + 'V' + h * 0.3, c, 1.4) + L('M0 ' + h * 0.5 + 'Q' + w * 0.25 + ' ' + h * 1.1 + ' ' + w / 2 + ' ' + h * 0.5 + 'Q' + w * 0.75 + ' ' + h * 1.1 + ' ' + w + ' ' + h * 0.5, c, 2) + C(w / 2, h * 0.42, h * 0.16, c) + each(5, function (i) { var x = i * w / 4, y = i % 2 ? h * 0.7 : h * 0.42; return R(x - 1, y - 7, 2, 7, '#f6efdc') + (o.off ? '' : E(x, y - 9.4, 1.7, 3, '#ffdf8c', 'class="kps-fire"')); }) + each(4, function (i) { return P('M' + r1((i + 0.5) * w / 4) + ' ' + r1(h * 0.82) + 'l1.8 4-1.8 4-1.8-4z', '#e6f2f4', 'opacity=".9"'); }); },
    lamp: function (w, h, o) { return R(w * 0.44, h * 0.4, w * 0.12, h * 0.5, BRASS) + E(w / 2, h * 0.94, w * 0.34, h * 0.07, BRASS) + P('M' + w * 0.24 + ' 0H' + w * 0.76 + 'L' + w + ' ' + h * 0.46 + 'H0Z', o.off ? sh(o.c || '#5f8a62', -0.3) : o.c || '#ffe2a0'); },
    floorlamp: function (w, h, o) { return shade(w, h) + R(w / 2 - 1.2, h * 0.2, 2.4, h * 0.76, BRASS) + E(w / 2, h * 0.98, w * 0.36, 2.6, BRASS) + P('M' + w * 0.2 + ' 0H' + w * 0.8 + 'L' + w + ' ' + h * 0.22 + 'H0Z', o.off ? '#8d8474' : o.c || '#ffe2a0'); },
    lantern: function (w, h, o) { return L('M' + w * 0.24 + ' ' + h * 0.26 + 'Q' + w / 2 + ' ' + (-h * 0.16) + ' ' + w * 0.76 + ' ' + h * 0.26, STEEL, 1.4) + R(w * 0.16, h * 0.24, w * 0.68, h * 0.12, o.c || '#4d5a5c', 1) + R(w * 0.22, h * 0.36, w * 0.56, h * 0.46, o.off ? '#5e6a6a' : '#ffe08a', 1.4) + R(w * 0.12, h * 0.82, w * 0.76, h * 0.16, o.c || '#4d5a5c', 1.4); },
    spot: function (w, h, o) { return P('M' + w * 0.4 + ' 0H' + w * 0.6 + 'L' + w + ' ' + h + 'H0Z', o.c || '#fff1b8', 'opacity="' + (o.k || 0.24) + '"') + R(w * 0.36, -8, w * 0.28, 9, '#2d2a28', 2); },
    bulbs: function (w, h, o) { var n = o.n || 7; return L('M0 0Q' + w / 2 + ' ' + h * 1.6 + ' ' + w + ' 0', '#4a4036', 1) + each(n, function (i) { var t = (i + 0.5) / n, y = 2 * t * (1 - t) * h * 1.6; return C(t * w, y + 2.4, 2.3, o.off ? '#8a8272' : ['#ffe08a', '#ffb3a0', '#a8d8e8', '#c9e6a0'][o.white ? 0 : i % 4]); }); },

    // ---------------------------------------------------------------- things
    bottles: function (w, h, o) { var r = rnd(o.seed || 13), n = o.n || Math.max(3, Math.round(w / 6)), cs = ['#5d7a56', '#8c5a3a', '#a8bfc4', '#7a4b5e', '#b89a4e', '#4f6b7c']; return each(n, function (i) { var bw = w / n * 0.62, x = i * w / n + (w / n - bw) / 2, bh = h * (0.66 + r() * 0.3), c = cs[Math.floor(r() * 6)]; return R(x, h - bh * 0.66, bw, bh * 0.66, c, bw * 0.2) + R(x + bw * 0.34, h - bh, bw * 0.32, bh * 0.4, c) + R(x + bw * 0.12, h - bh * 0.42, bw * 0.76, bh * 0.2, PAPER, 0, 'opacity=".8"'); }); },
    jars: function (w, h, o) { var r = rnd(o.seed || 19), n = o.n || Math.max(3, Math.round(w / 8)), cs = ['#c9a6a0', '#a6bdb0', '#d8c48c', '#a9aecb', '#c2b2a0']; return each(n, function (i) { var bw = w / n * 0.76, x = i * w / n + (w / n - bw) / 2, bh = h * (0.7 + r() * 0.26); return R(x, h - bh, bw, bh, '#dfe9ea', 2, 'opacity=".75"') + R(x + 1, h - bh * 0.6, bw - 2, bh * 0.58, cs[Math.floor(r() * 5)], 1.4) + R(x + bw * 0.08, h - bh - 1.6, bw * 0.84, 2.6, STEEL, 0.8); }); },
    glasses: function (w, h, o) { var n = o.n || Math.max(3, Math.round(w / 8)); return each(n, function (i) { var x = (i + 0.5) * w / n, gw = w / n * 0.3; return P('M' + r1(x - gw) + ' 0H' + r1(x + gw) + 'Q' + r1(x + gw) + ' ' + r1(h * 0.5) + ' ' + r1(x) + ' ' + r1(h * 0.54) + 'Q' + r1(x - gw) + ' ' + r1(h * 0.5) + ' ' + r1(x - gw) + ' 0Z', '#e9f4f5', 'opacity=".85"') + L('M' + r1(x) + ' ' + r1(h * 0.54) + 'V' + r1(h) + 'M' + r1(x - gw * 0.8) + ' ' + r1(h) + 'h' + r1(gw * 1.6), '#e9f4f5', 0.9) + (o.full ? R(x - gw * 0.8, h * 0.16, gw * 1.6, h * 0.26, o.c || '#f0d58a', 1) : ''); }); },
    plant: function (w, h, o) { var c = o.c || GREEN; return shade(w, h) + P('M' + w * 0.26 + ' ' + h * 0.66 + 'H' + w * 0.74 + 'L' + w * 0.66 + ' ' + h + 'H' + w * 0.34 + 'Z', o.pot || '#a8623e') + each(7, function (i) { var a = -1.25 + i * 0.42, x = w / 2 + Math.sin(a) * w * 0.5, y = h * 0.66 - Math.cos(a) * h * 0.6; return P('M' + w / 2 + ' ' + r1(h * 0.68) + 'Q' + r1((w / 2 + x) / 2 - 3) + ' ' + r1(y) + ' ' + r1(x) + ' ' + r1(y) + 'Q' + r1((w / 2 + x) / 2 + 4) + ' ' + r1((h * 0.68 + y) / 2) + ' ' + w / 2 + ' ' + r1(h * 0.68) + 'Z', sh(c, i % 2 ? 0.1 : -0.08)); }); },
    tree: function (w, h, o) { var c = o.c || GREEN; return shade(w, h) + R(w * 0.45, h * 0.6, w * 0.1, h * 0.4, DARK) + (o.pine ? each(3, function (i) { var y = i * h * 0.22, ww = w * (0.5 + i * 0.22); return P('M' + w / 2 + ' ' + r1(y) + 'L' + r1(w / 2 + ww / 2) + ' ' + r1(y + h * 0.34) + 'H' + r1(w / 2 - ww / 2) + 'Z', sh(c, -0.12 + i * 0.05)); }) + (o.lit ? each(9, function (i) { return C(w / 2 + Math.sin(i * 2.3) * w * (0.08 + i * 0.03), h * (0.14 + i * 0.075), 1.6, ['#ffe08a', '#ff9d8a', '#a8d8e8'][i % 3], 'class="kps-fire"'); }) + P('M' + w / 2 + ' -5l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.5 3.6-.4z', '#ffd35c') : '') : C(w * 0.34, h * 0.4, w * 0.28, sh(c, -0.08)) + C(w * 0.68, h * 0.38, w * 0.27, sh(c, 0.03)) + C(w * 0.5, h * 0.22, w * 0.3, c) + (o.fruit ? each(6, function (i) { return C(w * (0.24 + (i * 0.37 % 0.55)), h * (0.16 + (i * 0.23 % 0.36)), 2, o.fruit); }) : '')); },
    bedding: function (w, h, o) { var r = rnd(o.seed || 23), c = o.c || GREEN; return R(0, h * 0.5, w, h * 0.5, o.pot || '#6f7d84', 2) + R(2, h * 0.46, w - 4, h * 0.1, '#4a3a2a', 1) + each(Math.round(w / 6), function (i) { var x = 4 + i * 6, hh = h * (0.26 + r() * 0.3); return L('M' + r1(x) + ' ' + r1(h * 0.48) + 'V' + r1(h * 0.48 - hh), sh(c, -0.1), 1) + E(x - 1.8, h * 0.48 - hh * 0.6, 2.2, 1.2, c) + E(x + 1.8, h * 0.48 - hh * 0.8, 2.2, 1.2, sh(c, 0.15)) + (o.bloom ? C(x, h * 0.48 - hh, 1.9, [].concat(o.bloom)[i % [].concat(o.bloom).length]) : ''); }); },
    vase: function (w, h, o) { return each(4, function (i) { var x = w * (0.2 + i * 0.2); return L('M' + w / 2 + ' ' + h * 0.5 + 'L' + r1(x) + ' ' + r1(h * 0.14), GREEN, 1) + C(x, h * 0.12, w * 0.14, o.c || '#e6c7ce'); }) + P('M' + w * 0.3 + ' ' + h * 0.44 + 'H' + w * 0.7 + 'Q' + w * 0.92 + ' ' + h * 0.76 + ' ' + w * 0.64 + ' ' + h + 'H' + w * 0.36 + 'Q' + w * 0.08 + ' ' + h * 0.76 + ' ' + w * 0.3 + ' ' + h * 0.44 + 'Z', o.c2 || '#6a86a8'); },
    phonograph: function (w, h, o) { return R(w * 0.1, h * 0.7, w * 0.8, h * 0.3, o.c || WOOD, 1.4) + R(w * 0.18, h * 0.64, w * 0.64, h * 0.08, '#26211d', 1) + L('M' + w * 0.76 + ' ' + h * 0.66 + 'Q' + w * 0.9 + ' ' + h * 0.42 + ' ' + w * 0.6 + ' ' + h * 0.4, BRASS, 2) + P('M' + w * 0.62 + ' ' + h * 0.46 + 'Q' + w * 0.4 + ' ' + h * 0.4 + ' ' + w * 0.02 + ' ' + h * 0.06 + 'Q' + w * 0.5 + ' ' + (-h * 0.1) + ' ' + w * 0.72 + ' ' + h * 0.36 + 'Z', BRASS) + E(w * 0.3, h * 0.12, w * 0.3, h * 0.1, sh(BRASS, -0.4), 'transform="rotate(14 ' + r1(w * 0.3) + ' ' + r1(h * 0.12) + ')"'); },
    camera: function (w, h, o) { return shade(w, h) + L('M' + w / 2 + ' ' + h * 0.36 + 'L' + w * 0.1 + ' ' + h + 'M' + w / 2 + ' ' + h * 0.36 + 'L' + w * 0.9 + ' ' + h + 'M' + w / 2 + ' ' + h * 0.36 + 'V' + h * 0.96, DARK, 2) + R(w * 0.16, 0, w * 0.68, h * 0.34, '#3a322b', 2) + P('M' + w * 0.16 + ' ' + h * 0.04 + 'L' + w * 0.3 + ' ' + h * 0.09 + 'V' + h * 0.26 + 'L' + w * 0.16 + ' ' + h * 0.3 + 'Z', '#6e2f33') + C(w * 0.52, h * 0.17, w * 0.17, BRASS) + C(w * 0.52, h * 0.17, w * 0.11, '#1b2a30'); },
    telephone: function (w, h, o) { return R(w * 0.36, h * 0.3, w * 0.28, h * 0.6, '#2b2624', 2) + E(w / 2, h * 0.94, w * 0.4, h * 0.09, '#2b2624') + C(w * 0.5, h * 0.24, w * 0.2, '#3a3330') + L('M' + w * 0.12 + ' ' + h * 0.18 + 'V' + h * 0.6, '#2b2624', 4) + C(w * 0.5, h * 0.62, w * 0.16, BRASS); },
    tube: function (w, h, o) { return R(w * 0.3, h * 0.2, w * 0.4, h * 0.8, BRASS, 2) + P('M0 0H' + w + 'L' + w * 0.72 + ' ' + h * 0.3 + 'H' + w * 0.28 + 'Z', sh(BRASS, 0.18)) + E(w / 2, 1, w / 2, h * 0.05, '#2b2420'); },
    typewriter: function (w, h) { return R(w * 0.24, -h * 0.24, w * 0.52, h * 0.4, PAPER) + R(w * 0.08, h * 0.1, w * 0.84, h * 0.24, '#38403f', 2) + P('M' + w * 0.12 + ' ' + h * 0.32 + 'H' + w * 0.88 + 'L' + w + ' ' + h + 'H0Z', '#2a3130') + each(12, function (i) { return C(w * (0.2 + (i % 6) * 0.12), h * (0.56 + Math.floor(i / 6) * 0.22), 1.3, '#dfe4dc'); }); },
    globe: function (w, h, o) { var r = w * 0.42; return shade(w, h) + R(w * 0.46, r * 2, w * 0.08, h - r * 2, BRASS) + C(w / 2, r, r, o.c || '#7fa8b8') + P('M' + r1(w / 2 - r * 0.6) + ' ' + r1(r * 0.6) + 'q' + r1(r * 0.4) + ' ' + r1(-r * 0.4) + ' ' + r1(r * 0.7) + ' 0t-' + r1(r * 0.2) + ' ' + r1(r * 0.6) + 'q-' + r1(r * 0.4) + ' ' + r1(r * 0.3) + '-' + r1(r * 0.5) + '-' + r1(r * 0.6) + 'z', '#a9bb82') + '<circle cx="' + r1(w / 2) + '" cy="' + r1(r) + '" r="' + r1(r * 1.1) + '" fill="none" stroke="' + BRASS + '" stroke-width="1.2"/>'; },
    statue: function (w, h, o) { var c = o.c || '#cfcabc'; return shade(w, h) + R(w * 0.1, h * 0.78, w * 0.8, h * 0.22, sh(c, -0.18), 1) + P('M' + w * 0.24 + ' ' + h * 0.78 + 'Q' + w * 0.2 + ' ' + h * 0.4 + ' ' + w * 0.36 + ' ' + h * 0.28 + 'H' + w * 0.64 + 'Q' + w * 0.8 + ' ' + h * 0.4 + ' ' + w * 0.76 + ' ' + h * 0.78 + 'Z', c) + C(w / 2, h * 0.15, w * 0.17, c) + L('M' + w * 0.62 + ' ' + h * 0.36 + 'L' + w * 0.92 + ' ' + h * 0.14, c, w * 0.1); },
    dollhouse: function (w, h, o) { var c = o.c || '#d6a9a0', rh = h * 0.68 / 2, rw = (w - 10) / 3; return shade(w, h) + P('M' + (-w * 0.04) + ' ' + h * 0.32 + 'L' + w / 2 + ' 0L' + w * 1.04 + ' ' + h * 0.32 + 'Z', sh(c, -0.35)) + R(0, h * 0.31, w, h * 0.69, c, 1) + each(6, function (i) { var x = 2.5 + (i % 3) * (rw + 2.5), y = h * 0.34 + Math.floor(i / 3) * (rh - 1); return R(x, y, rw, rh - 4, ['#e9dcc0', '#cbd8d3', '#d9cbe0', '#e6d0b6', '#c9d6e4', '#e4d6d0'][i]) + R(x + rw * 0.12, y + rh - 4 - rh * 0.3, rw * 0.36, rh * 0.3, ['#8a6846', '#6b7f86', '#7a5a78'][i % 3]) + (i === (o.lit == null ? -1 : o.lit) ? R(x, y, rw, rh - 4, '#ffe08a', 0, 'opacity=".55" class="kps-fire"') : ''); }); },
    console: function (w, h, o) { var c = o.c || '#4a5c66'; return shade(w, h) + P('M0 ' + h * 0.42 + 'L' + w * 0.06 + ' 0H' + w * 0.94 + 'L' + w + ' ' + h * 0.42 + 'Z', sh(c, 0.12)) + R(0, h * 0.42, w, h * 0.58, c, 1.4) + R(w * 0.12, h * 0.06, w * 0.32, h * 0.28, o.off ? '#16201f' : '#173a36', 1) + (o.off ? '' : L('M' + w * 0.14 + ' ' + h * 0.22 + 'l' + w * 0.06 + ' ' + (-h * 0.1) + 'l' + w * 0.06 + ' ' + h * 0.14 + 'l' + w * 0.06 + ' ' + (-h * 0.09) + 'h' + w * 0.08, o.c2 || '#7ff0cd', 1)) + each(8, function (i) { return C(w * (0.54 + (i % 4) * 0.1), h * (0.13 + Math.floor(i / 4) * 0.14), 1.5, o.off ? '#33403f' : ['#74d1b6', '#f0c96a', '#df6b6b', '#9db7f0'][i % 4]); }) + R(w * 0.08, h * 0.54, w * 0.84, h * 0.34, sh(c, -0.16), 1); },
    screen: function (w, h, o) { return R(-2.4, -2.4, w + 4.8, h + 4.8, o.c || '#39474f', 3) + R(0, 0, w, h, o.off ? '#0e1514' : o.c2 || '#10302c', 1.6) + (o.off ? '' : o.pic || (o.text ? '<text x="' + r1(w / 2) + '" y="' + r1(h * 0.58) + '" font-size="' + (o.size || 7) + '" fill="' + (o.ink || '#8ff5d6') + '" text-anchor="middle" font-family="ui-monospace, Menlo, monospace">' + esc(o.text) + '</text>' : L('M3 ' + h * 0.6 + each(8, function (i) { return 'L' + r1(3 + (i + 1) * (w - 6) / 8) + ' ' + r1(h * (0.5 + Math.sin(i * 1.9) * 0.24)); }), '#7ff0cd', 1.1))); },
    pod: function (w, h, o) { var c = o.c || '#c3ced2'; return shade(w, h) + R(0, 0, w, h, c, w * 0.42) + R(w * 0.13, h * 0.07, w * 0.74, h * 0.7, o.open ? '#1a2327' : o.dark ? '#2a383d' : '#a9dbe3', w * 0.34) + (o.open || o.empty ? '' : C(w / 2, h * 0.24, w * 0.13, '#e2c1a0') + P('M' + w * 0.3 + ' ' + h * 0.74 + 'V' + h * 0.4 + 'Q' + w / 2 + ' ' + h * 0.3 + ' ' + w * 0.7 + ' ' + h * 0.4 + 'V' + h * 0.74 + 'Z', o.suit || '#e8eef0')) + (o.open ? '' : R(w * 0.13, h * 0.07, w * 0.74, h * 0.7, '#dff6fa', w * 0.34, 'opacity=".25"')) + R(w * 0.3, h * 0.83, w * 0.4, h * 0.08, '#33434a', 2) + C(w * 0.42, h * 0.87, 1.5, o.light || '#74d1b6') + C(w * 0.58, h * 0.87, 1.5, '#9db7f0') + (o.text ? T(w / 2, h * 0.985, 6, '#33434a', o.text) : ''); },
    tank: function (w, h, o) { var c = o.c || '#7fb8c4'; return shade(w, h) + R(0, h * 0.06, w, h * 0.94, '#5a4630', 2) + R(4, h * 0.1, w - 8, h * 0.8, '#dcecee', 1, 'opacity=".35"') + R(4, h * (o.fill == null ? 0.24 : 1 - o.fill * 0.8), w - 8, h * (o.fill == null ? 0.66 : o.fill * 0.8 - 0.1), c, 1, 'opacity=".72"') + each(5, function (i) { return C(w * (0.2 + i * 0.15), h * (0.76 - (i % 3) * 0.16), 1.5, '#fff', 'opacity=".5"'); }) + R(-2, 0, w + 4, h * 0.08, sh('#5a4630', 0.15), 1); },
    magicbox: function (w, h, o) { var c = o.c || '#6b2f3e'; return shade(w, h) + P('M-4 0H' + (w + 4) + 'L' + w + ' 7H0Z', BRASS) + R(0, 7, w, h - 10, c, 1) + (o.open ? R(4, 11, w - 8, h - 18, '#120e10') : R(4, 11, w / 2 - 5, h - 18, sh(c, 0.1), 1) + R(w / 2 + 1, 11, w / 2 - 5, h - 18, sh(c, 0.1), 1) + P('M' + w / 2 + ' ' + h * 0.3 + 'l3 6 6.6.8-4.9 4.5 1.3 6.5-6-3.3-6 3.3 1.3-6.5-4.9-4.5 6.6-.8z', '#ffd35c')) + R(3, h - 4, 5, 4, DARK, 2) + R(w - 8, h - 4, 5, 4, DARK, 2); },
    ropes: function (w, h, o) { var n = o.n || 6; return each(n, function (i) { var x = (i + 0.5) * w / n; return L('M' + r1(x) + ' 0V' + r1(h), '#c9b183', 1.4) + (o.weights ? R(x - 3, h * (0.36 + (i * 0.17 % 0.4)), 6, h * 0.16, '#4a4f52', 1) : ''); }) + R(0, h * 0.78, w, 5, WOOD, 1) + each(n, function (i) { return R((i + 0.5) * w / n - 1.2, h * 0.7, 2.4, h * 0.2, DARK, 1); }); },
    flat: function (w, h, o) { var c = o.c || '#8fb0a4'; return L('M' + w * 0.1 + ' ' + h + 'L' + w * 0.3 + ' ' + h * 0.4, WOOD, 3) + R(0, 0, w, h, '#b99a68') + R(3, 3, w - 6, h - 3, c) + (o.pic || P('M3 ' + h * 0.7 + 'Q' + w * 0.3 + ' ' + h * 0.4 + ' ' + w * 0.55 + ' ' + h * 0.62 + 'T' + (w - 3) + ' ' + h * 0.5 + 'V' + h + 'H3Z', sh(c, -0.25)) + C(w * 0.72, h * 0.22, w * 0.1, '#f3e6b4')); },
    trap: function (w, h, o) { return P('M' + w * 0.12 + ' 0H' + w * 0.88 + 'L' + w + ' ' + h + 'H0Z', o.open ? '#0f0c0a' : '#7d5f3e') + (o.open ? '' : L('M' + w * 0.06 + ' ' + h * 0.5 + 'H' + w * 0.94, '#4f3b25', 1) + C(w * 0.5, h * 0.78, 1.6, BRASS)); },
    bell: function (w, h, o) { var c = o.c || BRASS; return P('M' + w * 0.5 + ' 0Q' + w * 0.86 + ' ' + h * 0.06 + ' ' + w * 0.84 + ' ' + h * 0.56 + 'L' + w + ' ' + h * 0.82 + 'H0L' + w * 0.16 + ' ' + h * 0.56 + 'Q' + w * 0.14 + ' ' + h * 0.06 + ' ' + w * 0.5 + ' 0Z', c) + C(w / 2, h * 0.9, w * 0.1, sh(c, -0.35)) + L('M' + w * 0.3 + ' ' + h * 0.24 + 'Q' + w * 0.26 + ' ' + h * 0.4 + ' ' + w * 0.26 + ' ' + h * 0.56, sh(c, 0.5), 1.6, 'opacity=".7"'); },
    scales: function (w, h) { return R(w * 0.47, h * 0.1, w * 0.06, h * 0.8, BRASS) + R(w * 0.24, h * 0.9, w * 0.52, h * 0.1, BRASS, 1) + L('M' + w * 0.1 + ' ' + h * 0.2 + 'H' + w * 0.9, BRASS, 2) + L('M' + w * 0.1 + ' ' + h * 0.2 + 'L0 ' + h * 0.6 + 'H' + w * 0.2 + 'Z M' + w * 0.9 + ' ' + h * 0.2 + 'L' + w * 0.8 + ' ' + h * 0.6 + 'H' + w + 'Z', BRASS, 0.8) + P('M' + (-w * 0.02) + ' ' + h * 0.6 + 'H' + w * 0.22 + 'Q' + w * 0.1 + ' ' + h * 0.74 + ' ' + (-w * 0.02) + ' ' + h * 0.6 + 'ZM' + w * 0.78 + ' ' + h * 0.6 + 'H' + w * 1.02 + 'Q' + w * 0.9 + ' ' + h * 0.74 + ' ' + w * 0.78 + ' ' + h * 0.6 + 'Z', BRASS); },
    bag: function (w, h, o) { var c = o.c || '#7a5c46'; return shade(w, h) + L('M' + w * 0.3 + ' ' + h * 0.34 + 'Q' + w / 2 + ' ' + (-h * 0.12) + ' ' + w * 0.7 + ' ' + h * 0.34, sh(c, -0.3), 2) + R(0, h * 0.3, w, h * 0.7, c, 4) + R(w * 0.4, h * 0.28, w * 0.2, h * 0.14, BRASS, 1); },
    coats: function (w, h, o) { var n = o.n || 4; return R(0, 0, w, 3, WOOD, 1) + each(n, function (i) { var x = (i + 0.5) * w / n, c = ['#4c5f70', '#7a4b52', '#6b6a4c', '#54484e', '#8b7452'][i % 5], ww = w / n * 0.42; return C(x, 3.4, 1.3, BRASS) + P('M' + r1(x - ww * 0.3) + ' 5H' + r1(x + ww * 0.3) + 'L' + r1(x + ww) + ' ' + r1(h * (0.8 + (i % 2) * 0.16)) + 'H' + r1(x - ww) + 'Z', c); }); },
    hat: function (w, h, o) { var c = o.c || '#2f2b28'; return E(w / 2, h * 0.84, w / 2, h * 0.13, c) + R(w * 0.24, 0, w * 0.52, h * 0.82, c, 2) + R(w * 0.24, h * 0.56, w * 0.52, h * 0.16, o.c2 || '#8b3440'); },
    papers: function (w, h, o) { var r = rnd(o.seed || 27); return each(o.n || 4, function (i, n) { return '<g transform="rotate(' + r1(r() * 24 - 12) + ' ' + r1(w / 2) + ' ' + r1(h / 2) + ')">' + R(r() * w * 0.4, r() * h * 0.3, w * 0.56, h * 0.6, [PAPER, '#e4dbc4', '#f5efdf'][i % 3]) + '</g>'; }); },
    box: function (w, h, o) { var c = o.c || '#9a7a52'; return R(0, h * 0.24, w, h * 0.76, c, 1) + R(-1, 0, w + 2, h * 0.3, sh(c, 0.14), 1) + (o.lock ? R(w / 2 - 2, h * 0.24, 4, h * 0.24, BRASS, 0.8) : ''); },
    snowbank: function (w, h) { return P('M0 ' + h + 'Q' + w * 0.1 + ' ' + h * 0.2 + ' ' + w * 0.3 + ' ' + h * 0.4 + 'T' + w * 0.62 + ' ' + h * 0.3 + 'T' + w + ' ' + h + 'Z', '#eef4f8'); },
    skyline: function (w, h, o) { var r = rnd(o.seed || 77), x = 0, s = ''; while (x < w) { var bw = 9 + r() * 16, bh = h * (0.3 + r() * 0.66); s += R(x, h - bh, bw - 1, bh, o.c || '#18203a') + each(Math.floor(bw / 5) * Math.floor(bh / 8), function (i) { var k = Math.floor(bw / 5); return r() > 0.62 ? R(x + 2 + (i % k) * 5, h - bh + 4 + Math.floor(i / k) * 8, 2, 3, '#ffd98a', 0, 'opacity=".85"') : ''; }); x += bw; } return s; },
    fill: function (w, h, o) { return R(0, 0, w, h, o.c || '#000', o.rx || 0, o.k == null ? '' : 'opacity="' + o.k + '"'); },
    glow: function (w, h, o) { return E(w / 2, h / 2, w / 2, h / 2, o.c || '#ffdf8c', 'opacity="' + (o.k || 0.2) + '" class="kps-fire"'); },
    svg: function (w, h, o) { return String(o.svg || ''); }
  };

  // ------------------------------------------------------------------ the room itself
  var PAPERS = {
    stripe: function (c, y) { return each(18, function (i) { return R(i * 20 + 2, -200, 9, y + 200, sh(c, -0.05)); }); },
    damask: function (c, y) { var s = ''; for (var j = 0; j * 22 < y; j++) s += each(17, function (i) { var x = i * 22 + (j % 2 ? 11 : 0), v = j * 22 + 8; return P('M' + x + ' ' + (v - 6) + 'q5 6 0 12q-5-6 0-12z', sh(c, -0.09)); }); return s; },
    panel: function (c, y) { return each(8, function (i) { return R(6 + i * 44.5, 8, 36, y - 16, 'none', 1, 'stroke="' + sh(c, -0.14) + '" stroke-width="1.4"'); }); },
    plank: function (c, y) { return each(24, function (i) { return R(i * 15, -200, 1, y + 200, sh(c, -0.16)); }); },
    brick: function (c, y) { var s = ''; for (var j = 0; j * 9 < y; j++) s += R(0, j * 9, 360, 1, sh(c, -0.16)) + each(19, function (i) { return R(i * 20 + (j % 2 ? 10 : 0), j * 9, 1, 9, sh(c, -0.16)); }); return s; },
    tile: function (c, y) { var s = ''; for (var j = 0; j * 14 < y; j++) s += R(0, j * 14, 360, 0.9, sh(c, -0.1)); return s + each(26, function (i) { return R(i * 14, 0, 0.9, y, sh(c, -0.1)); }); },
    plate: function (c, y) { return each(6, function (i) { return R(i * 61 + 1.5, 3, 58, y - 6, 'none', 5, 'stroke="' + sh(c, -0.16) + '" stroke-width="1.6"') + each(4, function (k) { return C(i * 61 + 7 + (k % 2) * 47, 9 + Math.floor(k / 2) * (y - 18), 1.1, sh(c, -0.26)); }); }); },
    rough: function (c, y) { var r = rnd(5); return each(60, function () { return E(r() * 360, r() * y, 4 + r() * 12, 1.6 + r() * 3, sh(c, r() > 0.5 ? -0.07 : 0.06)); }); },
    none: function () { return ''; }
  };
  var FLOORS = {
    board: function (c, y) { return each(37, function (i) { var x = (i - 12) * 30 - 0.5, x2 = 180 + (x - 180) * 1.7; return L('M' + r1(x) + ' ' + y + 'L' + r1(x2) + ' 200', sh(c, -0.16), 1); }); },
    tile: function (c, y) { var s = '', n = 4, ys = [0, 0.2, 0.46, 0.8, 1.2].map(function (k) { return y + (200 - y) * k; }); for (var j = 0; j < n; j++) for (var i = -16; i < 28; i++) if ((i + j) % 2 === 0) { var a = function (x, v) { return r1(180 + (x * 30 - 180) * (1 + (v - y) / (200 - y) * 0.7)) + ' ' + r1(v); }; s += P('M' + a(i, ys[j]) + 'L' + a(i + 1, ys[j]) + 'L' + a(i + 1, ys[j + 1]) + 'L' + a(i, ys[j + 1]) + 'Z', sh(c, -0.16)); } return s; },
    carpet: function (c, y) { var r = rnd(8); return R(-360, y, 1080, 3, sh(c, -0.2)) + each(110, function () { return C(r() * 1080 - 360, y + 6 + r() * (190 - y), 1.1, sh(c, 0.14)); }); },
    stone: function (c, y) { return L('M-360 ' + r1(y + (200 - y) * 0.36) + 'H720M-360 ' + r1(y + (200 - y) * 0.74) + 'H720', sh(c, -0.14), 1) + each(27, function (i) { i -= 9; return L('M' + (i * 42 + 10) + ' ' + y + 'V' + r1(y + (200 - y) * 0.36) + 'M' + (i * 50 - 6) + ' ' + r1(y + (200 - y) * 0.36) + 'V' + r1(y + (200 - y) * 0.74), sh(c, -0.14), 1); }); },
    grate: function (c, y) { return each(45, function (i) { i -= 15; return L('M' + r1(i * 24) + ' ' + y + 'L' + r1(180 + (i * 24 - 180) * 1.6) + ' 200', sh(c, -0.22), 1.2); }) + each(4, function (j) { return R(-360, y + (200 - y) * (0.1 + j * 0.25 + j * j * 0.02), 1080, 1.2, sh(c, -0.22)); }); },
    earth: function (c, y) { var r = rnd(15); return each(130, function () { return E(r() * 1080 - 360, y + 3 + r() * (196 - y), 2 + r() * 6, 1 + r() * 1.6, sh(c, r() > 0.5 ? -0.14 : 0.1)); }); },
    snow: function (c, y) { var r = rnd(25); return P('M-360 ' + y + 'q60 -5 120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0V200H-360Z', c) + each(44, function () { return E(r() * 1080 - 360, y + 10 + r() * (186 - y), 8 + r() * 20, 1.4, sh(c, -0.07)); }); },
    none: function () { return ''; }
  };

  // is this piece there just now
  function there(o, ctx) { if (o.if && ctx.cond && !ctx.cond(o.if)) return false; return !(o.id && ctx.here && ctx.here(o.id) === false); }
  function hots(sc, ctx) {
    sc = sc || {}; ctx = ctx || {};
    var out = [], by = {};
    (sc.put || []).forEach(function (p) {
      var o = p[5] || {}; if (!o.id || !PIECES[p[0]] || !there(o, ctx)) return;
      // no smaller than a finger can find, and never off the picture
      var w = Math.max(20, p[3]), h = Math.max(20, p[4]), x = p[1] - (w - p[3]) / 2, y = p[2] - (h - p[4]) / 2;
      var x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(360, x + w), y1 = Math.min(200, y + h), b = by[o.id];
      if (x1 - x0 < 6 || y1 - y0 < 6) return;
      // one thing drawn in two pieces that touch is one place to tap
      if (b && x0 < b.x + b.w + 10 && b.x < x1 + 10 && y0 < b.y + b.h + 10 && b.y < y1 + 10) {
        var X0 = Math.min(b.x, x0), Y0 = Math.min(b.y, y0);
        b.w = Math.max(b.x + b.w, x1) - X0; b.h = Math.max(b.y + b.h, y1) - Y0; b.x = X0; b.y = Y0;
        return;
      }
      b = by[o.id] = { id: o.id, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      out.push(b);
    });
    Object.keys(sc.at || {}).forEach(function (id) {
      var q = sc.at[id]; if (by[id] || (ctx.here && ctx.here(id) === false) || (q[2] && ctx.cond && !ctx.cond(q[2]))) return;
      out.push(by[id] = { id: id, x: q[0] - 11, y: q[1] - 11, w: 22, h: 22, small: true });
    });
    return out.sort(function (a, b) { return b.w * b.h - a.w * a.h; });
  }

  function draw(sc, ctx) {
    sc = sc || {}; ctx = ctx || {};
    var y = sc.y || 136, wall = sc.wall || '#d9d1c0', floorc = sc.floorc || '#a98d68', X = { night: sc.night || 0, min: ctx.min, sky: sc.sky }, s = '';
    var ok = function (o) { return there(o, ctx); };
    clip.pre = ctx.pre ? ctx.pre + '-' : ''; clip.n = ctx.pre ? 0 : clip.n || 0;
    s += R(-360, -200, 1080, 400, wall);
    var pp = (PAPERS[sc.paper || 'none'] || PAPERS.none)(wall, y); if (pp) s += '<g transform="translate(-360 0)">' + pp + '</g>' + pp + '<g transform="translate(360 0)">' + pp + '</g>';
    if (sc.back) s += sc.back;
    if (sc.dado) { var dh = sc.dadoh || 30; s += R(-360, y - dh, 1080, dh, sc.dado) + R(-360, y - dh, 1080, 2.4, sh(sc.dado, 0.22)) + each(36, function (i) { return R(4 + (i - 12) * 30, y - dh + 6, 23, dh - 11, sh(sc.dado, -0.1), 1); }); }
    s += R(-360, y, 1080, 200 - y, floorc) + (FLOORS[sc.floor || 'board'] || FLOORS.none)(floorc, y);
    if (sc.floor !== 'snow' && sc.floor !== 'earth') s += R(-360, y - 3.4, 1080, 3.6, sc.skirt || sh(sc.dado || wall, -0.22)) + R(-360, y, 1080, 5, '#000', 0, 'opacity=".1"');
    (sc.put || []).forEach(function (p) {
      var o = p[5] || {}, f = PIECES[p[0]]; if (!f || !ok(o)) return;
      var body = f(p[3], p[4], o, X), tr = 'translate(' + r1(p[1]) + ' ' + r1(p[2]) + ')' + (o.mirror ? ' translate(' + r1(p[3]) + ' 0) scale(-1 1)' : '') + (o.turn ? ' rotate(' + o.turn + ' ' + r1(p[3] / 2) + ' ' + r1(p[4] / 2) + ')' : '');
      s += '<g transform="' + tr + '"' + (o.id ? ' class="kps-hot" data-th="' + esc(o.id) + '"' : '') + (o.k != null && p[0] !== 'fill' && p[0] !== 'glow' && p[0] !== 'spot' ? ' opacity="' + o.k + '"' : '') + '>' + body +
        (o.id ? '<rect class="kps-hit" x="' + r1(Math.min(0, (p[3] - 26) / 2)) + '" y="' + r1(Math.min(0, (p[4] - 26) / 2)) + '" width="' + r1(Math.max(26, p[3])) + '" height="' + r1(Math.max(26, p[4])) + '" rx="3"/>' : '') + '</g>';
    });
    // the hour: what is not lit goes blue and dark, and lamps make their pools
    var night = typeof sc.night === 'number' ? sc.night : 0;
    if (sc.dim) sc.dim.forEach(function (d) { if (!d[0] || (ctx.cond && ctx.cond(d[0]))) night = d[1]; });
    if (night) {
      var glows = (sc.glow || []).filter(function (g) { return !g[4] || !ctx.cond || ctx.cond(g[4]); }), id = 'kpsn' + clip.pre + (clip.n = clip.n + 1);
      s += '<defs>' + '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><mask id="' + id + '" maskUnits="userSpaceOnUse" x="-360" y="-200" width="1080" height="400"><rect x="-360" y="-200" width="1080" height="400" fill="#fff"/>' + glows.map(function (g) { return '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" fill="url(#' + id + 'g)"/>'; }).join('') + '</mask></defs>' +
        '<rect class="kps-dark" x="-360" y="-200" width="1080" height="400" fill="' + (sc.nightc || '#0f1730') + '" opacity="' + night + '" mask="url(#' + id + ')"/>' + glows.map(function (g, i) { var c = g[3] || '#ffdf8c'; return '<radialGradient id="' + id + 'w' + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".22"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient><circle class="kps-fire" cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" fill="url(#' + id + 'w' + i + ')"/>'; }).join('');
    }
    return '<svg class="kps" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + s + '</svg>';
  }

  // ------------------------------------------------------------------ the people in it
  // figure(o): c the coat or dress, c2 its trim, skirt (long; 'knee'), legs (trousers), shirt, tie, buttons,
  // apron, sash, scarf, vest; skin; hair (its color), cut: short | bun | long | bob | curly | afro | braid |
  // slick | bald; beard: full | mustache | goatee; specs; hat: bowler | cap | top | wide | pillbox | peaked |
  // beret | scarf | helmet, hatc; pose: down | folded | hips | cane | behind | hold | raised; hold: what is in
  // the hand (svg text drawn around 0,0); build: slim | stout; tall (1 = most people), glow (a color: a figure
  // made of light)
  function figure(o) {
    o = o || {};
    var c = o.c || '#5b6f7c', d = sh(c, -0.2), li = sh(c, 0.16), t = o.c2 || sh(c, 0.4), skin = o.skin || '#e4bd98', sk2 = sh(skin, -0.14), hair = o.hair || '#4a382c';
    var w = o.build === 'stout' ? 11.6 : o.build === 'slim' ? 7.6 : 9.2, s = '', X = 20, legs = o.legs || '#34373b', cut = o.cut || 'short', pose = o.pose || 'down';
    s += E(X, 82.6, w * 1.4, 1.9, '#000', 'opacity=".2"');
    // hair that falls behind
    if (cut === 'long') s += P('M' + (X - 7.4) + ' 12Q' + (X - 9) + ' 26 ' + (X - 7) + ' 31H' + (X + 7) + 'Q' + (X + 9) + ' 26 ' + (X + 7.4) + ' 12Z', sh(hair, -0.12));
    if (cut === 'braid') s += L('M' + (X + 5) + ' 16Q' + (X + 10) + ' 25 ' + (X + 6.6) + ' 35', hair, 3);
    if (cut === 'afro') s += C(X, 11, 10.2, hair);
    // legs, or a skirt
    if (o.skirt === 'knee') s += R(X - 5.4, 62, 3.6, 17, o.stocking || sk2, 1.4) + R(X + 1.8, 62, 3.6, 17, o.stocking || sk2, 1.4) + R(X - 6.6, 78.4, 5.6, 3.8, '#2b2523', 1.6) + R(X + 1, 78.4, 5.6, 3.8, '#2b2523', 1.6) + P('M' + (X - w * 0.8) + ' 46H' + (X + w * 0.8) + 'L' + (X + w * 1.3) + ' 66H' + (X - w * 1.3) + 'Z', o.legs || c);
    else if (o.skirt) s += R(X - 5, 79, 4.4, 3, '#2b2523', 1.4) + R(X + 0.8, 79, 4.4, 3, '#2b2523', 1.4) + P('M' + (X - w * 0.76) + ' 45H' + (X + w * 0.76) + 'Q' + (X + w * 1.2) + ' 62 ' + (X + w * 1.42) + ' 80H' + (X - w * 1.42) + 'Q' + (X - w * 1.2) + ' 62 ' + (X - w * 0.76) + ' 45Z', o.legs || c) + L('M' + (X - 3) + ' 52L' + (X - 5.4) + ' 79M' + (X + 3) + ' 52L' + (X + 5.4) + ' 79', sh(o.legs || c, -0.14), 0.9);
    else s += P('M' + (X - w * 0.74) + ' 46H' + (X + w * 0.74) + 'L' + (X + w * 0.68) + ' 79H' + (X + 0.9) + 'L' + X + ' 53L' + (X - 0.9) + ' 79H' + (X - w * 0.68) + 'Z', legs) + R(X - w * 0.72 - 0.6, 78, w * 0.72, 4.2, '#2b2523', 1.6) + R(X + 0.6, 78, w * 0.72, 4.2, '#2b2523', 1.6);
    // the arms that go behind the body
    var sl = X - w - 0.6, sr = X + w + 0.6, arm = function (d1) { return L(d1, d, 4.6); }, hand = function (x, y) { return C(x, y, 2.3, skin); };
    if (pose === 'behind') s += arm('M' + sl + ' 29Q' + (sl - 2.4) + ' 38 ' + (sl + 1.6) + ' 45') + arm('M' + sr + ' 29Q' + (sr + 2.4) + ' 38 ' + (sr - 1.6) + ' 45');
    // the body
    var coat = o.coat ? 60 : 49;
    s += P('M' + (X - w) + ' 28Q' + (X - w * 0.6) + ' 23.4 ' + X + ' 23.4Q' + (X + w * 0.6) + ' 23.4 ' + (X + w) + ' 28L' + (X + w * (o.coat ? 1.06 : 0.86)) + ' ' + coat + 'H' + (X - w * (o.coat ? 1.06 : 0.86)) + 'Z', c);
    if (o.shirt || o.tie || o.vest) s += P('M' + (X - 3.8) + ' 23.8L' + X + ' ' + (o.vest ? 33 : 37) + 'L' + (X + 3.8) + ' 23.8Z', o.shirt || '#f3efe4');
    if (o.vest) s += P('M' + (X - 4.6) + ' 24.4L' + X + ' 34L' + (X + 4.6) + ' 24.4L' + (X + 5.4) + ' 48H' + (X - 5.4) + 'Z', o.vest);
    if (o.tie === 'bow') s += P('M' + X + ' 25.8L' + (X - 3) + ' 24V27.8ZM' + X + ' 25.8L' + (X + 3) + ' 24V27.8Z', o.tiec || '#26211f');
    else if (o.tie) s += P('M' + (X - 1.1) + ' 24.6H' + (X + 1.1) + 'L' + (X + 1.5) + ' 33L' + X + ' 36L' + (X - 1.5) + ' 33Z', o.tie);
    if (o.lapel !== false && (o.shirt || o.tie || o.coat)) s += L('M' + (X - 4) + ' 24L' + X + ' ' + (o.vest ? 34 : 38) + 'L' + (X + 4) + ' 24', sh(c, -0.3), 1);
    if (o.collar) s += P('M' + (X - 5) + ' 24.4Q' + X + ' 30 ' + (X + 5) + ' 24.4L' + (X + 3.4) + ' 22.6H' + (X - 3.4) + 'Z', typeof o.collar !== 'string' ? '#f3efe4' : o.collar);
    if (o.buttons) s += each(o.buttons === 2 ? 8 : 4, function (i) { return C(o.buttons === 2 ? X + (i % 2 ? 3 : -3) : X, 31 + (o.buttons === 2 ? Math.floor(i / 2) : i) * 4.6, 0.95, BRASS); });
    if (o.sash) s += P('M' + (X - w * 0.9) + ' 27L' + (X - w * 0.5) + ' 25L' + (X + w * 0.88) + ' 46L' + (X + w * 0.6) + ' 49Z', o.sash);
    if (o.apron) s += P('M' + (X - 5) + ' 31H' + (X + 5) + 'V43H' + (X + w * 0.86) + 'L' + (X + w) + ' ' + (o.skirt ? 72 : 60) + 'H' + (X - w) + 'L' + (X - w * 0.86) + ' 43H' + (X - 5) + 'Z', typeof o.apron !== 'string' ? '#f0ebdf' : o.apron);
    if (o.belt) s += R(X - w * 0.88, 44, w * 1.76, 2.6, typeof o.belt !== 'string' ? '#3a2f28' : o.belt) + R(X - 1.5, 43.8, 3, 3, BRASS);
    if (o.patch) s += C(X - w * 0.45, 33, 2, o.patch);
    // the arms before it
    if (pose === 'folded') s += arm('M' + sl + ' 29Q' + (sl - 1.6) + ' 37 ' + (X + 3) + ' 37.6') + arm('M' + sr + ' 29Q' + (sr + 1.6) + ' 38 ' + (X - 3) + ' 40') + hand(X + 4.6, 36.6) + hand(X - 4.8, 40.6);
    else if (pose === 'hips') s += arm('M' + sl + ' 29L' + (sl - 4.6) + ' 37L' + (sl + 2) + ' 44') + arm('M' + sr + ' 29L' + (sr + 4.6) + ' 37L' + (sr - 2) + ' 44') + hand(sl + 2.4, 44.4) + hand(sr - 2.4, 44.4);
    else if (pose === 'cane') s += arm('M' + sl + ' 29Q' + (sl - 1.4) + ' 38 ' + (sl - 0.6) + ' 46') + hand(sl - 0.6, 47.6) + L('M' + (sr + 3.4) + ' 48V82', o.canec || '#5c4632', 1.8) + L('M' + (sr + 0.4) + ' 47.4Q' + (sr + 3.4) + ' 44.6 ' + (sr + 3.4) + ' 49', o.canec || '#5c4632', 1.8) + arm('M' + sr + ' 29Q' + (sr + 3.4) + ' 38 ' + (sr + 2) + ' 45') + hand(sr + 2.2, 46.8);
    else if (pose === 'hold') s += arm('M' + sl + ' 29Q' + (sl - 2) + ' 38 ' + (X - 4) + ' 41') + arm('M' + sr + ' 29Q' + (sr + 2) + ' 38 ' + (X + 4) + ' 41') + (o.hold ? '<g transform="translate(' + X + ' 41)">' + o.hold + '</g>' : R(X - 5, 36.4, 10, 7, PAPER, 0.8) + L('M' + X + ' 36.6V43.2', '#a89c80', 0.7)) + hand(X - 5, 41.6) + hand(X + 5, 41.6);
    else if (pose === 'raised') s += arm('M' + sl + ' 29Q' + (sl - 1.4) + ' 38 ' + (sl - 0.6) + ' 46') + hand(sl - 0.6, 47.6) + arm('M' + sr + ' 29L' + (sr + 4.4) + ' 24L' + (sr + 5) + ' 15') + (o.hold ? '<g transform="translate(' + (sr + 5) + ' 11)">' + o.hold + '</g>' : '') + hand(sr + 5, 13);
    else if (pose !== 'behind') s += arm('M' + sl + ' 29Q' + (sl - 1.4) + ' 38 ' + (sl - 0.6) + ' 46') + arm('M' + sr + ' 29Q' + (sr + 1.4) + ' 38 ' + (sr + 0.6) + ' 46') + hand(sl - 0.6, 47.8) + hand(sr + 0.6, 47.8) + (o.hold ? '<g transform="translate(' + (sr + 0.6) + ' 49)">' + o.hold + '</g>' : '');
    if (o.gloves) s = s.split('fill="' + skin + '"').join('fill="' + (typeof o.gloves !== 'string' ? '#f3efe4' : o.gloves) + '"');
    // the head
    s += R(X - 2.4, 18, 4.8, 7, sk2, 2) + (o.scarf ? R(X - 5.4, 21.6, 10.8, 4.4, o.scarf, 2.2) + R(X + 1, 24, 3.6, 10, o.scarf, 1.4) : '');
    if (o.helmet) return wrap(s + C(X, 13, 10, '#e7ecee') + C(X, 13, 7.8, '#223a44') + C(X, 13.6, 5.4, skin) + dots() + P('M' + (X - 6) + ' 9.4Q' + (X - 2) + ' 5.6 ' + (X + 3) + ' 6.4', 'none', 'stroke="#fff" stroke-width="1.2" opacity=".6"'));
    s += C(X - 6.5, 14, 1.4, sk2) + C(X + 6.5, 14, 1.4, sk2) + E(X, 13.4, 6.6, 7.4, skin);
    s += dots();
    if (o.beard === 'full') s += P('M' + (X - 6.4) + ' 14.4Q' + (X - 6) + ' 23 ' + X + ' 23.4Q' + (X + 6) + ' 23 ' + (X + 6.4) + ' 14.4Q' + (X + 3.6) + ' 16.8 ' + X + ' 16.6Q' + (X - 3.6) + ' 16.8 ' + (X - 6.4) + ' 14.4Z', o.beardc || hair) + L('M' + (X - 1.4) + ' 18.6h2.8', sh(o.beardc || hair, -0.4), 0.8);
    else if (o.beard === 'mustache') s += P('M' + (X - 4) + ' 17.6Q' + (X - 2) + ' 15.6 ' + X + ' 16.4Q' + (X + 2) + ' 15.6 ' + (X + 4) + ' 17.6Q' + (X + 1.6) + ' 18 ' + X + ' 17.4Q' + (X - 1.6) + ' 18 ' + (X - 4) + ' 17.6Z', o.beardc || hair);
    else if (o.beard === 'goatee') s += E(X, 20, 2, 2, o.beardc || hair);
    if (cut === 'bald') s += P('M' + (X - 6.8) + ' 13.6Q' + (X - 7.4) + ' 9.4 ' + (X - 5.6) + ' 8.4L' + (X - 5.4) + ' 13ZM' + (X + 6.8) + ' 13.6Q' + (X + 7.4) + ' 9.4 ' + (X + 5.6) + ' 8.4L' + (X + 5.4) + ' 13Z', hair);
    else if (cut === 'afro') s += P('M' + (X - 6.8) + ' 12Q' + (X - 6) + ' 6.4 ' + X + ' 6.6Q' + (X + 6) + ' 6.4 ' + (X + 6.8) + ' 12Q' + (X + 9) + ' 3 ' + X + ' 2.4Q' + (X - 9) + ' 3 ' + (X - 6.8) + ' 12Z', hair);
    else if (cut === 'curly') s += each(7, function (i) { return C(X - 6.6 + i * 2.2, 7.6 - Math.sin(i / 6 * Math.PI) * 2.6, 2.5, hair); }) + C(X - 7, 11, 2, hair) + C(X + 7, 11, 2, hair);
    else s += P('M' + (X - 7.1) + ' 13Q' + (X - 8) + ' 4.8 ' + X + ' 4.8Q' + (X + 8) + ' 4.8 ' + (X + 7.1) + ' 13Q' + (X + 5.8) + ' 8.8 ' + (cut === 'slick' ? X + 4 : X + 1) + ' 8.6Q' + (X - 4.4) + ' 9.4 ' + (X - 7.1) + ' 13Z', hair) + (cut === 'bun' ? C(X, 3.6, 3.3, hair) : '') + (cut === 'bob' ? P('M' + (X - 7.2) + ' 10Q' + (X - 8.8) + ' 17 ' + (X - 6.6) + ' 19.6L' + (X - 5) + ' 12ZM' + (X + 7.2) + ' 10Q' + (X + 8.8) + ' 17 ' + (X + 6.6) + ' 19.6L' + (X + 5) + ' 12Z', hair) : '');
    if (o.specs) s += '<circle cx="' + (X - 2.6) + '" cy="13.4" r="2" fill="#eef6f6" fill-opacity=".5" stroke="#3a332c" stroke-width=".8"/><circle cx="' + (X + 2.6) + '" cy="13.4" r="2" fill="#eef6f6" fill-opacity=".5" stroke="#3a332c" stroke-width=".8"/>' + L('M' + (X - 0.6) + ' 13.2h1.2', '#3a332c', 0.8);
    if (o.earring) s += C(X - 6.6, 16.4, 0.9, BRASS) + C(X + 6.6, 16.4, 0.9, BRASS);
    var hc = o.hatc || d;
    if (o.hat === 'bowler') s += P('M' + (X - 6.6) + ' 8.4Q' + (X - 6.6) + ' 0 ' + X + ' 0Q' + (X + 6.6) + ' 0 ' + (X + 6.6) + ' 8.4Z', hc) + R(X - 9.4, 7.4, 18.8, 2.3, sh(hc, -0.2), 1.1);
    else if (o.hat === 'top') s += R(X - 5.8, -8, 11.6, 16, hc, 0.8) + R(X - 5.8, 4, 11.6, 2.6, o.band || CLOTH) + R(X - 9.6, 7, 19.2, 2.2, sh(hc, -0.2), 1.1);
    else if (o.hat === 'cap') s += P('M' + (X - 7.4) + ' 8.6Q' + (X - 7) + ' 1.6 ' + X + ' 1.6Q' + (X + 7) + ' 1.6 ' + (X + 7.4) + ' 8.6Z', hc) + P('M' + (X - 1) + ' 7.6H' + (X + 9.6) + 'Q' + (X + 9) + ' 10 ' + (X + 4) + ' 9.6Z', sh(hc, -0.25));
    else if (o.hat === 'wide') s += E(X, 7.4, 13, 2.8, sh(hc, -0.14)) + P('M' + (X - 6.2) + ' 7Q' + (X - 5.6) + ' 0 ' + X + ' 0Q' + (X + 5.6) + ' 0 ' + (X + 6.2) + ' 7Z', hc) + (o.band ? R(X - 6.2, 4.6, 12.4, 2.2, o.band) : '');
    else if (o.hat === 'pillbox') s += R(X - 6, 1, 12, 6.8, hc, 1.4) + R(X - 6, 5.4, 12, 2, o.band || BRASS);
    else if (o.hat === 'peaked') s += P('M' + (X - 8.6) + ' 4.6Q' + X + ' -3 ' + (X + 8.6) + ' 4.6L' + (X + 6.6) + ' 8H' + (X - 6.6) + 'Z', hc) + R(X - 6.8, 6.4, 13.6, 2, o.band || BRASS) + P('M' + (X - 6.4) + ' 8.2H' + (X + 6.4) + 'Q' + X + ' 11.4 ' + (X - 6.4) + ' 8.2Z', '#1f1c1a');
    else if (o.hat === 'beret') s += P('M' + (X - 7.6) + ' 8.2Q' + (X - 10) + ' 1.6 ' + (X - 1) + ' 1.4Q' + (X + 8) + ' 1.6 ' + (X + 7) + ' 8Z', hc);
    else if (o.hat === 'scarf') s += P('M' + (X - 7.6) + ' 13Q' + (X - 8.6) + ' 3.4 ' + X + ' 3.4Q' + (X + 8.6) + ' 3.4 ' + (X + 7.6) + ' 13Q' + (X + 5) + ' 8.4 ' + X + ' 8.4Q' + (X - 5) + ' 8.4 ' + (X - 7.6) + ' 13Z', hc);
    return wrap(s);
    function dots() {
      return C(X - 2.6, 13.4, 0.95, '#2a2220') + C(X + 2.6, 13.4, 0.95, '#2a2220') + L('M' + (X - 1.7) + ' 17.8q1.7 ' + (o.stern ? '-0.9' : '1.1') + ' 3.4 0', '#7a4a3c', 0.9) + L('M' + (X - 4) + ' 11.2l2.4 ' + (o.stern ? '0.7' : '-0.4') + 'M' + (X + 4) + ' 11.2l-2.4 ' + (o.stern ? '0.7' : '-0.4'), sh(hair, -0.1), 0.8);
    }
    function wrap(x) { if (o.tall && o.tall !== 1) x = '<g transform="translate(' + r1(X * (1 - o.tall)) + ' ' + r1(84 * (1 - o.tall)) + ') scale(' + o.tall + ')">' + x + '</g>'; return o.glow ? '<g opacity=".82" style="mix-blend-mode:screen">' + x.replace(/fill="#[0-9a-f]{6}"/gi, function (m) { var h = m.slice(6, 13); return 'fill="' + mix(h, o.glow, 0.72) + '"'; }) + '</g>' : x; }
  }
  function mix(a, b, k) { var f = function (h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, x = f(a), y = f(b); return '#' + x.map(function (v, i) { var q = Math.round(v + (y[i] - v) * k).toString(16); return q.length < 2 ? '0' + q : q; }).join(''); }

  // where each of these people stands: a place of their own, else the first free one, else along the floor
  // o.lying: the things on the floor, [x, y] each, and o.mind: what can be tapped, [x, y, w, h] each: nobody stands
  // on the one or hides the other who could stand elsewhere. o.was: { id: where they stood }, so that nobody jumps about.
  function place(sc, ids, o) {
    var out = {}, free = ((sc && sc.stand) || []).slice(), who = (sc && sc.who) || {}, spare = [[90, 184], [270, 184], [180, 190], [50, 190], [310, 190], [135, 192], [225, 192]];
    var lying = (o && o.lying) || [], mind = (o && o.mind) || [], was = (o && o.was) || {};
    ids.forEach(function (id) { if (who[id]) out[id] = who[id]; });
    // not on somebody's toes, while there is room
    var clear = function (q) { return !Object.keys(out).some(function (k) { return Math.abs(out[k][0] - q[0]) < 26 && Math.abs(out[k][1] - q[1]) < 34; }); };
    var bad = function (q) {
      var n = lying.filter(function (l) { return Math.abs(l[0] - q[0]) < 20 && l[1] > q[1] - 84 && l[1] < q[1] + 8; }).length * 2;
      mind.forEach(function (m) {
        var w = Math.min(m[0] + m[2], q[0] + 15) - Math.max(m[0], q[0] - 15), h = Math.min(m[1] + m[3], q[1]) - Math.max(m[1], q[1] - 82);
        if (w > 0 && h > 0 && m[2] * m[3] - w * h < Math.max(360, m[2] * m[3] * .3)) n++;
      });
      return n;
    };
    // the first place where they hide nothing, or else the one where they hide least
    var take = function (list) { var best = -1, b = 99; for (var i = 0; i < list.length; i++) if (clear(list[i])) { var n = bad(list[i]); if (n < b) { b = n; best = i; } if (!n) break; } return best < 0 ? null : [list, best, b]; };
    ids.forEach(function (id) {
      if (out[id]) return;
      if (was[id] && clear(was[id])) { out[id] = was[id]; return; }
      var p = take(free), q = !p || p[2] ? take(spare) : null, c = p && q ? (q[2] < p[2] - 1 ? q : p) : p || q;
      out[id] = c ? c[0].splice(c[1], 1)[0] : free.shift() || spare.shift() || [180, 190];
    });
    return out;
  }

  var ALL = {}, FOLK = {};
  var api = {
    draw: draw, figure: figure, place: place, hots: hots, PIECES: PIECES, PAPERS: PAPERS, FLOORS: FLOORS, shade: sh, W: 360, H: 200,
    add: function (story, rooms, people) {
      var a = ALL[story] = ALL[story] || {}, f = FOLK[story] = FOLK[story] || {}, k;
      for (k in rooms) a[k] = rooms[k];
      for (k in people || {}) f[k] = people[k];
      return a;
    },
    get: function (story, room) { return ALL[story] && ALL[story][room] || null; },
    person: function (story, id) { return FOLK[story] && FOLK[story][id] || null; },
    all: function (story) { return ALL[story] || null; },
    people: function (story) { return FOLK[story] || null; },
    // the small brushes that the pieces are made with, for the art files that draw their rooms with them
    kit: { r1: r1, esc: esc, sh: sh, R: R, P: P, L: L, C: C, E: E, T: T, each: each, rnd: rnd, clip: clip, colors: { WOOD: WOOD, DARK: DARK, BRASS: BRASS, CLOTH: CLOTH, STEEL: STEEL, PAPER: PAPER, GREEN: GREEN, GLASS: GLASS } }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersScene = api;
})(typeof window !== 'undefined' ? window : null);
