/* The Keepers of Forgotten Things — minimal monoline SVG art.
 * Plain browser script (no build). Defines window.__KeepersArt.
 *   portrait(id, {size=64, title, mood}) -> '<svg viewBox="0 0 64 64">'
 *   item(key,   {size=32, title})        -> '<svg viewBox="0 0 32 32">'
 *   icon(name,  {size=18, title})        -> '<svg viewBox="0 0 24 24">'
 * Strokes use currentColor so the host tints everything with CSS `color`.
 * Each portrait / item carries at most one fixed pastel accent fill.
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- helpers
  function r2(n) { return Math.round(n * 100) / 100; }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }

  var ATTR = { sw: 'stroke-width', o: 'opacity', dash: 'stroke-dasharray', f: 'fill', fo: 'fill-opacity',
    t: 'transform', fr: 'fill-rule', s: 'stroke', so: 'stroke-opacity', lj: 'stroke-linejoin' };
  function attrs(x) {
    var out = '';
    if (!x) return out;
    for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k) && x[k] != null) out += ' ' + (ATTR[k] || k) + '="' + x[k] + '"';
    return out;
  }
  function P(d, x) { return '<path d="' + d + '"' + attrs(x) + '/>'; }
  function C(cx, cy, r, x) { return '<circle cx="' + r2(cx) + '" cy="' + r2(cy) + '" r="' + r2(r) + '"' + attrs(x) + '/>'; }
  function E(cx, cy, rx, ry, x) { return '<ellipse cx="' + r2(cx) + '" cy="' + r2(cy) + '" rx="' + r2(rx) + '" ry="' + r2(ry) + '"' + attrs(x) + '/>'; }
  function R(x0, y0, w, h, rx, x) { return '<rect x="' + r2(x0) + '" y="' + r2(y0) + '" width="' + r2(w) + '" height="' + r2(h) + '"' + (rx ? ' rx="' + rx + '"' : '') + attrs(x) + '/>'; }
  function D(cx, cy, r) { return C(cx, cy, r, { f: 'currentColor', s: 'none' }); }
  function G(t, inner) { return '<g transform="' + t + '">' + inner + '</g>'; }
  var FO = '.85';
  function A(d, col, x) { var a = { f: col, fo: FO }; if (x) for (var k in x) a[k] = x[k]; return P(d, a); }
  function AC(cx, cy, r, col, x) { var a = { f: col, fo: FO }; if (x) for (var k in x) a[k] = x[k]; return C(cx, cy, r, a); }
  function thin(d, w) { return P(d, { sw: w || 1 }); }
  // ring (filled annulus) as one even-odd path
  function ringD(cx, cy, R0, r0) {
    return 'M' + r2(cx - R0) + ' ' + r2(cy) + 'a' + R0 + ' ' + R0 + ' 0 1 0 ' + r2(2 * R0) + ' 0a' + R0 + ' ' + R0 + ' 0 1 0 ' + r2(-2 * R0) + ' 0Z' +
      'M' + r2(cx - r0) + ' ' + r2(cy) + 'a' + r0 + ' ' + r0 + ' 0 1 0 ' + r2(2 * r0) + ' 0a' + r0 + ' ' + r0 + ' 0 1 0 ' + r2(-2 * r0) + ' 0Z';
  }
  // jigsaw piece: unit square (0..1) with knobs top/right and slots bottom/left
  function jigsawD(x0, y0, s) {
    function p(x, y) { return r2(x0 + x * s) + ' ' + r2(y0 + y * s); }
    return 'M' + p(0, 0) + 'L' + p(0.36, 0) + 'C' + p(0.3, -0.13) + ' ' + p(0.37, -0.27) + ' ' + p(0.5, -0.27) +
      'C' + p(0.63, -0.27) + ' ' + p(0.7, -0.13) + ' ' + p(0.64, 0) + 'L' + p(1, 0) + 'L' + p(1, 0.36) +
      'C' + p(1.13, 0.3) + ' ' + p(1.27, 0.37) + ' ' + p(1.27, 0.5) + 'C' + p(1.27, 0.63) + ' ' + p(1.13, 0.7) + ' ' + p(1, 0.64) +
      'L' + p(1, 1) + 'L' + p(0.64, 1) + 'C' + p(0.7, 0.87) + ' ' + p(0.63, 0.73) + ' ' + p(0.5, 0.73) +
      'C' + p(0.37, 0.73) + ' ' + p(0.3, 0.87) + ' ' + p(0.36, 1) + 'L' + p(0, 1) + 'L' + p(0, 0.64) +
      'C' + p(0.13, 0.7) + ' ' + p(0.27, 0.63) + ' ' + p(0.27, 0.5) + 'C' + p(0.27, 0.37) + ' ' + p(0.13, 0.3) + ' ' + p(0, 0.36) + 'Z';
  }
  // scalloped curls along an ellipse arc (angles in degrees, 0 = right, 90 = down)
  function curlsD(cx, cy, rx, ry, a0, a1, n, bump) {
    var d = '', i, t, a, px, py;
    for (i = 0; i <= n; i++) {
      t = a0 + (a1 - a0) * i / n; a = t * Math.PI / 180;
      px = cx + rx * Math.cos(a); py = cy + ry * Math.sin(a);
      if (i === 0) d += 'M' + r2(px) + ' ' + r2(py);
      else {
        var mt = (a0 + (a1 - a0) * (i - 0.5) / n) * Math.PI / 180;
        var qx = cx + (rx + bump) * Math.cos(mt), qy = cy + (ry + bump) * Math.sin(mt);
        // control point pushed outward -> bumpy scallop
        d += 'Q' + r2(qx + (qx - cx) / rx * bump * 0.9) + ' ' + r2(qy + (qy - cy) / ry * bump * 0.9) + ' ' + r2(px) + ' ' + r2(py);
      }
    }
    return d;
  }
  // twisted cable-knit rope: two strands crossing every h units
  function cableD(x, y, w, h, n) {
    var d = '', i, y0;
    for (i = 0; i < n; i++) {
      y0 = y + i * h;
      d += 'M' + x + ' ' + r2(y0) + 'C' + x + ' ' + r2(y0 + h / 2) + ' ' + (x + w) + ' ' + r2(y0 + h / 2) + ' ' + (x + w) + ' ' + r2(y0 + h) +
        'M' + (x + w) + ' ' + r2(y0) + 'C' + (x + w) + ' ' + r2(y0 + h / 2) + ' ' + x + ' ' + r2(y0 + h / 2) + ' ' + x + ' ' + r2(y0 + h);
    }
    return d;
  }
  // diagonal hatching clipped to an ellipse (soft shadow that works on any background)
  function hatchEllipse(cx, cy, rx, ry, gap) {
    var d = '', k, ext = Math.sqrt(rx * rx + ry * ry);
    for (k = -ext + gap / 2; k < ext; k += gap) {
      // points with (x - cx) - (y - cy) = k
      var a = 1 / (rx * rx) + 1 / (ry * ry), b = -2 * k / (ry * ry), c0 = k * k / (ry * ry) - 1;
      var disc = b * b - 4 * a * c0;
      if (disc <= 0) continue;
      var u1 = (-b - Math.sqrt(disc)) / (2 * a), u2 = (-b + Math.sqrt(disc)) / (2 * a);
      if (u2 - u1 < 1) continue;
      d += 'M' + r2(cx + u1) + ' ' + r2(cy + u1 - k) + 'L' + r2(cx + u2) + ' ' + r2(cy + u2 - k);
    }
    return d;
  }
  function starPts(cx, cy, R0, r0, n, rot) {
    var pts = [], i, a;
    for (i = 0; i < n * 2; i++) {
      a = (rot || -90) * Math.PI / 180 + i * Math.PI / n;
      var rr = i % 2 ? r0 : R0;
      pts.push(r2(cx + rr * Math.cos(a)) + ' ' + r2(cy + rr * Math.sin(a)));
    }
    return 'M' + pts.join('L') + 'Z';
  }

  // a single glove, fingers up (32-unit box); shared by the item and Ida's portrait
  var GLOVE_D = 'M10.4 28.2L9.4 17.6C9.2 15.4 8.4 13 9 11.6C9.6 10.4 11 10.6 11.4 11.8L12.2 15L12 6.4C12 5 14 5 14.2 6.4L14.8 13.8L15.4 4.8C15.6 3.4 17.6 3.6 17.6 5L17.4 14L18.8 6.6C19.1 5.2 21 5.6 20.8 7L19.8 15.2L21.4 11.8C22 10.6 23.8 11.2 23.4 12.6L21.4 20.4C20.8 23 20.4 25.6 20.2 28.2Z';

  // a hand / glove for portraits, back of hand, fingers up, thumb to the right; centered on 0,0
  var HAND64_D = 'M-4.6 6L-4.6 -6C-4.6 -8.2 -2.3 -8.2 -2.3 -6.4C-2.3 -9.8 0 -9.8 0 -6.6C0 -10.4 2.3 -10.4 2.3 -6.4C2.3 -9.6 4.6 -9.6 4.6 -5.8L4.6 -1.2C5.8 -2.8 6.8 -4.6 7.8 -4.2C8.8 -3.8 8.4 -2.2 7.6 -0.8L5.2 3.6L4.6 6Z';

  // ---------------------------------------------------------------- face kit
  // head outline as an open U (temples -> chin)
  function jaw(x, t, c, w) {
    var k = (c - t) * 0.56;
    return 'M' + r2(x - w) + ' ' + r2(t) + 'C' + r2(x - w) + ' ' + r2(t + k) + ' ' + r2(x - w * 0.56) + ' ' + r2(c) + ' ' + r2(x) + ' ' + r2(c) +
      'C' + r2(x + w * 0.56) + ' ' + r2(c) + ' ' + r2(x + w) + ' ' + r2(t + k) + ' ' + r2(x + w) + ' ' + r2(t);
  }
  function ears(x, w, y, h) {
    h = h || 4.8;
    var l = x - w, r = x + w;
    return P('M' + r2(l + 0.15) + ' ' + r2(y) + 'C' + r2(l - 2.3) + ' ' + r2(y - 0.9) + ' ' + r2(l - 2.8) + ' ' + r2(y + h * 0.9) + ' ' + r2(l + 0.35) + ' ' + r2(y + h)) +
      P('M' + r2(r - 0.15) + ' ' + r2(y) + 'C' + r2(r + 2.3) + ' ' + r2(y - 0.9) + ' ' + r2(r + 2.8) + ' ' + r2(y + h * 0.9) + ' ' + r2(r - 0.35) + ' ' + r2(y + h));
  }
  function neck(x, w, y0, y1) { return P('M' + r2(x - w) + ' ' + y0 + 'V' + y1 + 'M' + r2(x + w) + ' ' + y0 + 'V' + y1); }

  var MOODS = { neutral: 1, worried: 1, sad: 1, smile: 1 };
  var MOOD_ALIAS = { happy: 'smile', smiling: 'smile', glad: 'smile', concerned: 'worried', anxious: 'worried', upset: 'sad', unhappy: 'sad', calm: 'neutral' };

  function face(m, o) {
    o = o || {};
    var x = num(o.x, 32), ey = num(o.ey, 27.6), dx = num(o.dx, 4), by = num(o.by, ey - 3.5),
      my = num(o.my, ey + 7.3), mw = num(o.mw, 2.5), er = num(o.er, 1.15), bw = num(o.bw, 1.9);
    var lx = x - dx, rx = x + dx, out = '';
    function eye(ex, side) {
      var s = '';
      if (o.eyes === 'glance') {
        if (m === 'smile') return P('M' + r2(ex - 1.6) + ' ' + r2(ey + 0.5) + 'Q' + r2(ex) + ' ' + r2(ey - 1.3) + ' ' + r2(ex + 1.6) + ' ' + r2(ey + 0.5));
        s += P('M' + r2(ex - 2) + ' ' + r2(ey + 0.4) + 'Q' + r2(ex) + ' ' + r2(ey - 2) + ' ' + r2(ex + 2) + ' ' + r2(ey + 0.2), { sw: 1.2 });
        s += P('M' + r2(ex - 1.5) + ' ' + r2(ey + 0.8) + 'Q' + r2(ex) + ' ' + r2(ey + 1.7) + ' ' + r2(ex + 1.7) + ' ' + r2(ey + 0.6), { sw: 0.9, o: '.7' });
        s += D(ex + 0.8, ey - 0.25, 1.05);
        return s;
      }
      if (m === 'smile') return P('M' + r2(ex - 1.5) + ' ' + r2(ey + 0.5) + 'Q' + r2(ex) + ' ' + r2(ey - 1.3) + ' ' + r2(ex + 1.5) + ' ' + r2(ey + 0.5));
      s += D(ex, ey + (m === 'sad' ? 0.35 : 0), er);
      if (o.eyes === 'tired') s += P('M' + r2(ex - 1.3) + ' ' + r2(ey + 1.9) + 'Q' + r2(ex) + ' ' + r2(ey + 2.5) + ' ' + r2(ex + 1.3) + ' ' + r2(ey + 1.9), { sw: 0.9, o: '.75' });
      if (o.eyes === 'lined') s += P('M' + r2(ex + side * 2.1) + ' ' + r2(ey + 0.6) + 'q' + r2(side * 0.9) + ' .2 ' + r2(side * 1.4) + ' .9', { sw: 0.9, o: '.65' });
      return s;
    }
    if (!o.skipL) out += eye(lx, -1);
    if (!o.skipR) out += eye(rx, 1);
    // brows
    if (o.brows !== false) {
      var b = by + (m === 'smile' ? -0.5 : 0) + num(o.lift, 0);
      var L, Rr;
      if (m === 'worried') {
        L = 'M' + r2(lx - bw) + ' ' + r2(b + 0.4) + 'Q' + r2(lx - 0.2) + ' ' + r2(b + 0.2) + ' ' + r2(lx + bw) + ' ' + r2(b - 1.1);
        Rr = 'M' + r2(rx - bw) + ' ' + r2(b - 1.1) + 'Q' + r2(rx + 0.2) + ' ' + r2(b + 0.2) + ' ' + r2(rx + bw) + ' ' + r2(b + 0.4);
      } else if (m === 'sad') {
        L = 'M' + r2(lx - bw) + ' ' + r2(b + 0.9) + 'Q' + r2(lx) + ' ' + r2(b + 0.1) + ' ' + r2(lx + bw) + ' ' + r2(b - 0.6);
        Rr = 'M' + r2(rx - bw) + ' ' + r2(b - 0.6) + 'Q' + r2(rx) + ' ' + r2(b + 0.1) + ' ' + r2(rx + bw) + ' ' + r2(b + 0.9);
      } else {
        var tilt = num(o.browTilt, 0);
        L = 'M' + r2(lx - bw) + ' ' + r2(b + 0.35) + 'Q' + r2(lx) + ' ' + r2(b - 0.8 - tilt) + ' ' + r2(lx + bw) + ' ' + r2(b + 0.05);
        Rr = 'M' + r2(rx - bw) + ' ' + r2(b + 0.05 - tilt) + 'Q' + r2(rx) + ' ' + r2(b - 0.8 - tilt * 1.6) + ' ' + r2(rx + bw) + ' ' + r2(b + 0.35 - tilt);
      }
      var bs = { sw: num(o.browW, 1.3) };
      if (!o.skipLB) out += P(L, bs);
      if (!o.skipRB) out += P(Rr, bs);
    }
    // nose
    if (o.nose === 'round') out += P('M' + r2(x - 0.4) + ' ' + r2(ey + 1.4) + 'C' + r2(x - 2.6) + ' ' + r2(ey + 3.6) + ' ' + r2(x - 1.6) + ' ' + r2(ey + 4.9) + ' ' + r2(x) + ' ' + r2(ey + 4.7) + 'C' + r2(x + 1.2) + ' ' + r2(ey + 4.6) + ' ' + r2(x + 1.7) + ' ' + r2(ey + 4) + ' ' + r2(x + 1.3) + ' ' + r2(ey + 3.3), { sw: 1.3 });
    else if (o.nose !== 'none') out += P('M' + r2(x + 0.2) + ' ' + r2(ey + 1.5) + 'Q' + r2(x - 1.1) + ' ' + r2(ey + 3.6) + ' ' + r2(x - 0.7) + ' ' + r2(ey + 4.1) + 'Q' + r2(x) + ' ' + r2(ey + 4.6) + ' ' + r2(x + 1) + ' ' + r2(ey + 4.1), { sw: 1.3 });
    // mouth
    if (o.mouth) out += o.mouth(m, x, my, mw);
    else out += mouth(m, x, my, mw, o.cheer);
    return out;
  }
  function mouth(m, x, my, mw, cheer) {
    var d;
    if (m === 'smile') d = 'M' + r2(x - mw - 0.6) + ' ' + r2(my - 0.6) + 'Q' + r2(x) + ' ' + r2(my + 3) + ' ' + r2(x + mw + 0.6) + ' ' + r2(my - 0.6);
    else if (m === 'worried') d = 'M' + r2(x - mw) + ' ' + r2(my + 0.4) + 'Q' + r2(x - mw / 2) + ' ' + r2(my - 0.9) + ' ' + r2(x) + ' ' + r2(my + 0.2) + 'Q' + r2(x + mw / 2) + ' ' + r2(my + 1.2) + ' ' + r2(x + mw) + ' ' + r2(my);
    else if (m === 'sad') d = 'M' + r2(x - mw) + ' ' + r2(my + 1) + 'Q' + r2(x) + ' ' + r2(my - 1.1) + ' ' + r2(x + mw) + ' ' + r2(my + 1);
    else if (cheer) d = 'M' + r2(x - mw - 0.2) + ' ' + r2(my - 0.3) + 'Q' + r2(x) + ' ' + r2(my + 1.7) + ' ' + r2(x + mw + 0.2) + ' ' + r2(my - 0.3);
    else d = 'M' + r2(x - mw) + ' ' + r2(my) + 'Q' + r2(x) + ' ' + r2(my + 0.8) + ' ' + r2(x + mw) + ' ' + r2(my);
    return P(d, { sw: 1.4 });
  }

  // ---------------------------------------------------------------- accents
  var COL = {
    beatrix: '#ecc879', ansel: '#a9d1a0', ida: '#d3a8d6', margit: '#8fd3d0', odile: '#a8c6f0',
    wren: '#f5d565', jonas: '#f7a866', bram: '#e3c49f', maud: '#c7b7ea', pell: '#b8c7d6',
    clementine: '#f5a48f', otto: '#f2919f', hester: '#a6dcc0', silas: '#9fcfe6', nell: '#f6c7a0',
    fitz: '#d9c08a', lark: '#a8d48a', tamsin: '#f0a0b4'
  };

  // ---------------------------------------------------------------- portraits
  var PORTRAITS = {
    beatrix: function (m) {
      var c = COL.beatrix;
      return [
        // bun + upswept hair
        P('M28.8 11.9A4 4 0 1 1 35.2 11.9'),
        thin('M30.2 9.6Q32 7.6 33.8 9.4', 1.1),
        P('M22.3 27C20.4 19.4 23.8 13.6 28.8 11.9M35.2 11.9C40.2 13.6 43.6 19.4 41.7 27'),
        P('M22.9 24.6C23.3 19.6 27.2 17.2 32 17.4C36.8 17.2 40.7 19.6 41.1 24.6'),
        thin('M25.6 19.4C27 16.4 29 14.6 31 13.9M38.4 19.4C37 16.4 35 14.6 33 13.9', 1.1),
        P(jaw(32, 24.6, 39, 9.2)), ears(32, 9.2, 26.8),
        // spectacles + chain
        C(28, 27.6, 2.7), C(36, 27.6, 2.7), P('M30.7 27.2Q32 26.3 33.3 27.2'), P('M25.3 27.1L23 26.5M38.7 27.1L41 26.5', { sw: 1.2 }),
        P('M25.4 28.8C23.6 32.4 23.8 37 25.8 41.2', { sw: 1, dash: '.1 1.7' }),
        face(m, { by: 23.4, mw: 2.3 }),
        thin('M25.1 31.6q.8 .9 1.9 1.1M38.9 31.6q-.8 .9 -1.9 1.1', 0.9),
        // neck, high collar, shoulders
        neck(32, 3.6, 37.6, 40.2),
        P('M27.3 39.8Q32 42.4 36.7 39.8L38.4 45.6Q32 48.6 25.6 45.6Z'),
        P('M6 64C6.8 53.2 14 48 25.6 45.6M58 64C57.2 53.2 50 48 38.4 45.6'),
        // chain of office + knot medallion
        P('M18.2 48C20.2 54.4 24.6 58.4 28.5 59M45.8 48C43.8 54.4 39.4 58.4 35.5 59', { dash: '1.5 1.4' }),
        AC(32, 59.2, 3.7, c),
        P('M29.9 59.2C29.9 57.6 31 57.8 32 59.2C33 60.6 34.1 60.8 34.1 59.2C34.1 57.6 33 57.8 32 59.2C31 60.6 29.9 60.8 29.9 59.2Z', { sw: 1.1 })
      ].join('');
    },

    ansel: function (m) {
      var c = COL.ansel;
      return [
        // side tufts (behind)
        P('M22.6 20.8C20.4 19.8 18.4 21.6 19.4 23.6C17.6 24.6 18.2 27.4 20.4 27.4C20 28.6 20.8 29.6 22 29.6'),
        P('M41.4 20.8C43.6 19.8 45.6 21.6 44.6 23.6C46.4 24.6 45.8 27.4 43.6 27.4C44 28.6 43.2 29.6 42 29.6'),
        // bald head
        P('M32 13.8C38 13.8 41.6 18.4 41.6 25.6C41.6 32.8 37 39 32 39C27 39 22.4 32.8 22.4 25.6C22.4 18.4 26 13.8 32 13.8Z'),
        thin('M28.2 18.4Q32 17.4 35.8 18.4', 0.9),
        ears(32, 9.6, 26.6),
        // pencil behind ear
        P('M42 25.4L48.4 23.4L48.9 25L42.5 27Z', { sw: 1.2 }), P('M48.4 23.4L50.9 23.6L48.9 25', { sw: 1.2 }),
        // half-moon glasses, eyes peering over
        face(m, { ey: 26.5, by: 23.2, my: 34.6, mw: 2.3 }),
        P('M25.2 28.7H30.8C30.8 31.9 25.2 31.9 25.2 28.7ZM33.2 28.7H38.8C38.8 31.9 33.2 31.9 33.2 28.7Z', { sw: 1.3 }),
        P('M30.8 28.9Q32 28.1 33.2 28.9M25.2 28.8L22.6 27.6M38.8 28.8L41.4 27.6', { sw: 1.2 }),
        neck(32, 3.6, 37.6, 41.6),
        // shirt collar + cardigan
        P('M28.4 40.6L26 45.4L31.2 46.6L32 44.6L32.8 46.6L38 45.4L35.6 40.6'),
        P('M6 64C6.8 53.6 13.4 48.4 24 46.2M58 64C57.2 53.6 50.6 48.4 40 46.2'),
        P('M24.6 46.2C26.4 52 28.6 57.6 30 64M39.4 46.2C38.4 49.2 37.4 51.6 36.4 53.8'),
        // book held at chest
        A('M35.4 51.6L46.4 49.6L49 63.2L38 64Z', c),
        P('M37.6 51.2L40.2 64M41 53.4l4.2 -.8', { sw: 1.1 }),
        P('M39.2 58.6C37.8 58 36.6 59.4 37.6 60.4L40.6 61.8', { sw: 1.3 })
      ].join('');
    },

    ida: function (m) {
      var c = COL.ida;
      return [
        // dark bob (tonal) with side part
        P('M25.3 35.2C24.3 31 24.2 25 25.2 21.6C26.2 18 27.9 15.8 29.6 14.7C31 18.6 35 21 40.4 21.6C40.2 25.4 39.8 31 38.7 35.2C40 37 41.8 37.6 43 36.8C44.4 30 44.6 20.6 41 16.3C37.6 12.3 26.4 12.3 23 16.3C19.4 20.6 19.6 30 21 36.8C22.2 37.6 24 37 25.3 35.2Z', { f: 'currentColor', fo: '.2' }),
        thin('M29.6 14.7C33 13.8 38.2 15 41.2 18.4M23.4 20.6C23.8 25 23.6 30.6 22.6 34.6', 0.9),
        P('M25.3 34.6C26.6 37.4 29 39 32 39C35 39 37.4 37.4 38.7 34.6'),
        face(m, { eyes: 'tired', by: 24.2, mw: 2.3, lift: 0.3 }),
        neck(32, 3.6, 37.8, 41.4),
        // long gray coat, collar turned up
        P('M28.4 41.2L24.6 37.2L21.2 46.4L29.6 52.6L32 50.4L34.4 52.6L42.8 46.4L39.4 37.2L35.6 41.2'),
        P('M5 64C5.6 53.2 11.6 47.8 21.2 46.4M59 64C58.4 53.2 52.4 47.8 42.8 46.4'),
        P('M32 50.4V64'), D(35.2, 56.4, 1), D(35.2, 61.2, 1),
        // the single gloved hand, raised near the chin (sleeve, then glove)
        P('M15 50.2L11 64M25.2 52L23.4 64'),
        G('translate(21.2 45.6) rotate(12)',
          A(HAND64_D, c, { sw: 1.4 }) +
          thin('M-2.3 -6.4V-3M0 -6.6V-2.6M2.3 -6.4V-3', 1) + P('M-4.6 3.4Q0 4.2 5 3.4', { sw: 1.2 }))
      ].join('');
    },

    margit: function (m) {
      var c = COL.margit, braid = '', i;
      // braid over her left shoulder (viewer's right)
      for (i = 0; i < 6; i++) {
        var bx = 43 + i * 0.62, byy = 33.4 + i * 4.3;
        braid += 'M' + r2(bx - 2.3) + ' ' + r2(byy - 1.6) + 'Q' + r2(bx) + ' ' + r2(byy + 2.2) + ' ' + r2(bx + 2.3) + ' ' + r2(byy - 1.6);
      }
      return [
        P('M22.7 26.6C21.2 18.6 25.4 13 32 13C38.6 13 42.8 18.6 41.3 26.6'),
        P('M23.1 25.4C23.5 20.2 27.2 17.4 32 17C36.8 17.4 40.5 20.2 40.9 25.4'),
        thin('M32 13.2V17M31.6 16.8C28.2 16.4 25.6 18 24.4 21M32.4 16.8C35.8 16.4 38.4 18 39.6 21', 1),
        P(jaw(32, 25.4, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { mw: 2.1, by: 24.2 }),
        // braid
        P('M40.8 31.2C41.2 40 42.2 49 43 56.6M45.3 30.6C46.3 39.6 47.3 48.6 48 56.4'),
        thin(braid, 1.1),
        P('M42.8 56.8H48.2', { sw: 2 }),
        thin('M43.4 58.4L42.8 61.6M45.6 58.6V62.2M47.8 58.4L48.6 61.4', 1.1),
        // single drop earring (one ear only)
        P('M21.7 31.6V33.4', { sw: 1.1 }),
        A('M21.7 33.4C19.5 36.4 19.3 39.2 21.7 39.2C24.1 39.2 23.9 36.4 21.7 33.4Z', c),
        neck(32, 3.6, 37.6, 43),
        P('M26 44.6Q32 49 38 44.6'),
        P('M6 64C6.8 53.4 13.8 48 26 44.6M58 64C57.2 53.4 51 48.2 48.4 47.4')
      ].join('');
    },

    odile: function (m) {
      var c = COL.odile;
      return [
        // cropped hair
        P('M23 25.4C22 17.4 25.8 12.6 32 12.6C38.2 12.6 42 17.4 41 25.4'),
        P('M23.2 23.2C24.2 19.2 27 17.8 30 18.8C33.2 17.6 38 17.8 40.8 22.4'),
        thin('M26.8 14.6C28.8 15.4 30.2 16.6 31 18.2M33.6 13.2C36 14.2 38 16 39 18.4', 1),
        // angular face
        P('M23 23.8L23.4 30.6L27.6 37Q32 40 36.4 37L40.6 30.6L41 23.8'),
        ears(32, 9, 26.4),
        // headband with loupe
        P('M22.5 21.4C24.4 14.4 39.6 14.4 41.5 21.4', { sw: 2.2 }),
        P('M39.6 17.6L38.2 23.6', { sw: 1.3 }),
        face(m, { skipR: true, skipRB: true, mw: 2.3, my: 34.6 }),
        AC(36.4, 27.6, 3.9, c), C(36.4, 27.6, 2.6, { sw: 0.9, o: '.6' }), D(36.6, 27.7, 1.35),
        thin('M34 25.9q.8 -1 2 -1.3', 0.9),
        // structured jacket, sharp shoulders
        neck(32, 3.4, 38.2, 42.6),
        P('M5 64L6.6 54L13 48.6L24.4 45.6L32 60L39.6 45.6L51 48.6L57.4 54L59 64'),
        P('M28.6 42.6L24.4 45.6M35.4 42.6L39.6 45.6', { sw: 1.3 }),
        // compass-rose pendant
        P('M28.6 41.6Q29.6 47.4 32 50.2M35.4 41.6Q34.4 47.4 32 50.2', { sw: 1 }),
        C(32, 53.6, 3.3, { sw: 1.2 }),
        P('M32 49.6L32.9 52.7L36 53.6L32.9 54.5L32 57.6L31.1 54.5L28 53.6L31.1 52.7Z', { sw: 1, f: 'currentColor', fo: '.25' })
      ].join('');
    },

    wren: function (m) {
      var c = COL.wren;
      return [
        // oversized raincoat with hood up (one accent shape with a face opening)
        A('M3.6 64C4.2 56 9 51 16.6 48.6C14 36.4 17.4 15.4 32 14.6C46.6 15.4 50 36.4 47.4 48.6L50.4 47.4L50.6 45H58.4L58.6 48C59.6 53 60.2 58 60.4 64Z' +
          'M32 21.4C37.5 21.4 41.4 25.6 41.4 31.2C41.4 36.8 37.4 41 32 41C26.6 41 22.6 36.8 22.6 31.2C22.6 25.6 26.5 21.4 32 21.4Z', c, { fr: 'evenodd' }),
        P('M32 19.2C38.8 19.2 43.4 24.6 43.4 31.2C43.4 37.8 38.6 43.2 32 43.2C25.4 43.2 20.6 37.8 20.6 31.2C20.6 24.6 25.2 19.2 32 19.2Z', { sw: 1.3 }),
        thin('M32 14.6V19.2', 1.2),
        // fringe peeking out
        P('M23.4 27.8C24.2 25.2 25.4 24.4 26.6 26.4C27.2 23.8 29 23.2 30 25.6C30.8 23 33 22.8 33.8 25.6C34.6 23.2 36.6 23.4 37.2 26.2C38.2 24.4 39.8 24.8 40.6 27.8', { sw: 1.3 }),
        face(m, { ey: 31.2, dx: 3.9, by: 28.2, my: 37.2, er: 1.3, mw: 2.1 }),
        D(25.4, 33.8, 0.48), D(26.8, 34.6, 0.48), D(25.9, 35.6, 0.48), D(38.6, 33.8, 0.48), D(37.2, 34.6, 0.48), D(38.1, 35.6, 0.48),
        // coat front + snaps, sleeve seam
        P('M32 43.2V64'), C(35, 50.6, 1, { sw: 1.2 }), C(35, 57.6, 1, { sw: 1.2 }),
        P('M50.4 47.4C49.8 53 49.4 58.4 49.2 64', { sw: 1.3 }),
        // open palm raised to feel for the first drop
        G('translate(54.2 38.8) rotate(6) scale(-1 1)',
          P(HAND64_D, { sw: 1.4 }) + thin('M-2.3 -6.4V-3M0 -6.6V-2.6M2.3 -6.4V-3M-2.4 2Q0 3 2.6 1.4', 1)),
        P('M54.6 20.8C53.5 22.6 53.1 23.6 53.1 24.3A1.5 1.5 0 0 0 56.1 24.3C56.1 23.6 55.7 22.6 54.6 20.8Z', { sw: 1.2 })
      ].join('');
    },

    jonas: function (m) {
      var c = COL.jonas;
      return [
        // lamplighter's pole over the shoulder, with hook + flame
        P('M39.4 64L54.6 11.2M41.3 64L56.4 11.7'),
        P('M55.5 11.4C55.7 8 58.8 6.4 60.4 8.2C61.6 9.6 60.6 11.6 59 11.2', { sw: 1.4 }),
        A('M52.4 3.4C50.8 5.8 50.6 7.4 51.2 8.4C51.8 9.6 53.4 9.6 54 8.4C54.6 7.2 54 5.4 52.4 3.4Z', c),
        P('M52.6 9.4L54.4 11', { sw: 1.1 }),
        // peaked cap
        P('M20.6 15.6C20.6 12.2 26 10.6 32 10.6C38 10.6 43.4 12.2 43.4 15.6C43.4 17.1 42.6 17.9 41.4 18.3V21.6H22.6V18.3C21.4 17.9 20.6 17.1 20.6 15.6Z'),
        thin('M22.6 18.3C28 19.4 36 19.4 41.4 18.3', 1.1),
        P('M22.6 21.6C26.4 24.6 36 24.4 41.4 21.6'),
        // longer face, trim beard
        P(jaw(32, 22.6, 40.8, 8.8)), ears(32, 8.8, 26.8),
        P('M23.6 28.8C24.8 32.6 27 34.2 29.2 33.8Q32 32.6 34.8 33.8C37 34.2 39.2 32.6 40.4 28.8', { sw: 1.2 }),
        thin('M29.4 39.2l.2 .9M32 39.8v.9M34.6 39.2l-.2 .9', 1),
        face(m, { ey: 27.6, dx: 3.8, by: 24.6, my: 36, mw: 2 }),
        // long coat, lapels, row of buttons with one missing
        neck(32, 3.4, 39.6, 42.4),
        P('M4 64C4.6 52.6 11.6 47.2 22.6 45.2M60 64C59.4 52.6 52.4 47.2 41.4 45.2'),
        P('M28.6 41.6L23.8 45.4L30.2 51.4L32 48.4L33.8 51.4L40.2 45.4L35.4 41.6'),
        P('M32 48.4V64'),
        C(35.2, 53.6, 1.15, { sw: 1.2 }),
        C(35.2, 58.2, 1.15, { sw: 0.9, dash: '.5 .9' }), thin('M34.7 57.6l1 1.2', 0.8),
        C(35.2, 62.8, 1.15, { sw: 1.2 })
      ].join('');
    },

    bram: function (m) {
      var c = COL.bram;
      var mustache = function (mm, x, my, mw) {
        var s = P('M32 32.4C30 30.8 26.6 31 24.8 33.2C24 34.2 22.6 34 22.4 32.6C22 35.6 25 37 28 36.2C29.8 35.7 31 35 32 34C33 35 34.2 35.7 36 36.2C39 37 42 35.6 41.6 32.6C41.4 34 40 34.2 39.2 33.2C37.4 31 34 30.8 32 32.4Z', { f: 'currentColor', fo: '.16', sw: 1.3 });
        var y = 37.9;
        if (mm === 'smile') s += P('M29.6 37.4Q32 39.6 34.4 37.4', { sw: 1.3 });
        else if (mm === 'sad') s += P('M30 38.6Q32 37.2 34 38.6', { sw: 1.3 });
        else if (mm === 'worried') s += P('M30 38.2Q31 37.4 32 38.1Q33 38.8 34 38', { sw: 1.3 });
        else s += P('M30.2 ' + y + 'Q32 38.6 33.8 ' + y, { sw: 1.3 });
        return s;
      };
      return [
        // center-parted, slicked hair
        P('M21.7 26C20.8 18 25.6 13.6 32 13.6C38.4 13.6 43.2 18 42.3 26'),
        P('M22.1 23.8C23.2 18.8 27.8 16.4 32 16.8C36.2 16.4 40.8 18.8 41.9 23.8'),
        thin('M32 13.8V16.8M31.6 16.4C28.4 15.2 25.2 17 23.6 20.4M32.4 16.4C35.6 15.2 38.8 17 40.4 20.4', 1),
        // round face
        P('M21.7 24.4C21.7 33.6 26 40 32 40C38 40 42.3 33.6 42.3 24.4'), ears(32, 10.3, 26.4),
        face(m, { dx: 4.4, by: 24.2, nose: 'round', mouth: mustache }),
        // collar + bow tie
        neck(32, 3.8, 38.6, 42.2),
        P('M28.2 41.6L26.6 45.4L30.6 45M35.8 41.6L37.4 45.4L33.4 45', { sw: 1.3 }),
        P('M29 42.6L32 44L29 45.4ZM35 42.6L32 44L35 45.4Z', { sw: 1.2 }),
        // shirt shoulders + rolled sleeves
        P('M5 64C5.6 53 12 48 23 46M59 64C58.4 53 52 48 41 46'),
        P('M5.9 56.8Q11.8 58.8 18.1 57.3M5.7 59.6Q11.8 61.6 18 60.1M58.1 56.8Q52.2 58.8 45.9 57.3M58.3 59.6Q52.2 61.6 46 60.1', { sw: 1.2 }),
        // waistcoat (accent)
        A('M17.6 64L18.4 51.4C18.8 48.8 21.8 47.2 25.8 46.4L32 56.4L38.2 46.4C42.2 47.2 45.2 48.8 45.6 51.4L46.4 64Z', c),
        P('M32 56.4V64'), D(33.8, 59, 0.85), D(33.8, 62.4, 0.85),
        // watch chain to pocket
        P('M33.8 59Q38.2 62.6 41.4 58.6', { sw: 1, dash: '1 1' }),
        P('M39.2 58H43.6', { sw: 1.2 })
      ].join('');
    },

    maud: function (m) {
      var c = COL.maud;
      var hm = function (mm, x, my, mw) {
        if (mm === 'neutral') return P('M30.4 35Q32.2 35.7 33.8 34.5', { sw: 1.4 });
        return mouth(mm, x, my, mw);
      };
      return [
        // soft cloud of white curls
        P('M24.2 33.6C20.2 34.6 17.8 31.2 19.6 28.6C17 26.4 17.8 22.2 20.8 21.6C19.8 17.6 23 14.6 26.2 15.6C27 12 31 11 33.2 13C35.6 10.8 39.6 12.4 39.8 15.8C43.2 15.2 45.6 18.6 43.8 21.8C46.6 23 46.8 26.8 44.4 28.6C46.2 31.2 43.8 34.6 39.8 33.6'),
        P('M23.1 27C22.6 23.2 24.2 21.4 26 22.2C26.6 19.6 29.6 19 31 20.8C32.4 18.8 35.6 19.4 36.2 21.8C38.2 21 40.2 22.6 40.9 27'),
        thin('M20.4 25.4q1.4 -.6 1.6 1M23 18.4q1.4 -.2 1.4 1.2M41.6 25q-1.4 -.4 -1.6 1M40.6 18q-1.4 0 -1.2 1.4M30 14.6q1.2 .4 .8 1.6', 1),
        P('M23.1 26.2C23 32.8 27 39 32 39C37 39 41 32.8 40.9 26.2'),
        face(m, { eyes: 'glance', by: 23.6, lift: -0.4, browTilt: 0.5, mouth: hm }),
        thin('M24.2 28.4l-1.2 -.3M24.4 29.6l-1.1 .4M39.8 28.4l1.2 -.3M39.6 29.6l1.1 .4', 0.9),
        neck(32, 3.6, 37.6, 42),
        P('M27.4 41.4Q32 44.6 36.6 41.4', { sw: 1.3 }),
        // shawl (accent) draped and crossed
        A('M5 64C5.6 54 11 48.2 20.6 45.4L32 57.6L43.4 45.4C53 48.2 58.4 54 59 64Z', c),
        P('M27.6 52.6L35 64M36.4 52.6L32 57.6', { sw: 1.2 }),
        // teacup with a wisp of steam
        P('M35 51.6H44.2C44.2 56.2 42.2 58.6 39.6 58.6C37 58.6 35 56.2 35 51.6Z'),
        P('M44.1 53.2C46.8 53 46.8 56.6 43.4 56.6', { sw: 1.3 }),
        P('M33.4 60.2Q39.6 62.2 45.8 60.2', { sw: 1.4 }),
        thin('M38.6 49.4q-1 -1.4 0 -2.6q1 -1.2 0 -2.4M41.4 49.6q-.8 -1.2 0 -2.2', 1)
      ].join('');
    },

    pell: function (m) {
      var c = COL.pell;
      function key(a) {
        return G('rotate(' + a + ' 32 49.6)',
          A(ringD(32, 54.2, 2.3, 0.8), c, { sw: 1.2, fr: 'evenodd' }) +
          P('M32 56.5V63.8M32 61.4H34.3M32 63.6H34', { sw: 1.3 }));
      }
      return [
        // flat cap
        P('M21.8 22.8C21 17 25 13.2 32.4 12.8C40.4 12.6 44.4 16.2 43.6 20.4C43.4 21.6 42.6 22.2 41.4 22.4C35 21.4 28 21.6 21.8 22.8Z'),
        P('M21.8 22.8C26 25.8 35.4 25.6 41.4 22.4'),
        thin('M24.2 18.4C29.2 16.2 37.4 15.8 43.2 18.2', 1),
        // lean face, hollow cheeks
        P(jaw(32, 23.4, 40.4, 8.6)), ears(32, 8.6, 26.6),
        face(m, { dx: 3.8, by: 25, my: 35.4, mw: 2.1 }),
        thin('M25.4 31.2q.6 2.4 2 3.6M38.6 31.2q-.6 2.4 -2 3.6', 0.9),
        // collarless shirt, braces
        neck(32, 3.2, 39, 42.4),
        P('M28.8 42.2Q32 44.6 35.2 42.2'),
        P('M7 64C7.6 54 13.4 48.6 22.8 46.4L28.8 42.2M57 64C56.4 54 50.6 48.6 41.2 46.4L35.2 42.2'),
        P('M18.6 48.4L20 64M45.4 48.4L44 64', { sw: 1.3 }),
        // ring of keys on a cord
        P('M28.6 42.8C29 45 30.2 46.6 32 47.3M35.4 42.8C35 45 33.8 46.6 32 47.3', { sw: 1.1 }),
        C(32, 49.6, 2.3, { sw: 1.3 }),
        key(38), key(0), key(-38)
      ].join('');
    },

    clementine: function (m) {
      var c = COL.clementine;
      return [
        // headscarf knotted on top (accent)
        A('M21.6 25.6C20.2 17.6 24.8 12.4 32 12.4C39.2 12.4 43.8 17.6 42.4 25.6C42.2 25 42.1 24.7 42 24.5C41 19.2 36.6 17.2 32 17.4C27.4 17.2 23 19.2 22 24.5C21.9 24.8 21.8 25.2 21.6 25.6Z' +
          'M32 11.8C29.6 7.2 25.2 7.8 26.2 10.6C26.8 12.2 29.6 12.8 32 11.8ZM32 11.8C34.4 7.2 38.8 7.8 37.8 10.6C37.2 12.2 34.4 12.8 32 11.8Z', c),
        C(32, 11.8, 1.3, { sw: 1.3 }),
        D(25.8, 15.6, 0.6), D(30.2, 14.4, 0.6), D(35.4, 14.6, 0.6), D(39.2, 17.4, 0.6), D(23.4, 19.6, 0.6),
        thin('M27.6 18.4c.3 1.6 2.1 1.8 2.6 .2c.4 1.6 2.3 1.6 2.7 0c.5 1.6 2.3 1.4 2.6 -.2', 1.1),
        // round cheerful face
        P('M21.9 24.2C21.6 33.6 26 40 32 40C38 40 42.4 33.6 42.1 24.2'), ears(32, 10.1, 26.6),
        face(m, { dx: 4.3, by: 24.6, cheer: true, mw: 2.6 }),
        // dress, coin pendant, apron straps
        neck(32, 3.6, 38.8, 42),
        P('M28.4 41.8Q32 44.8 35.6 41.8'),
        P('M5 64C5.6 53 12 47.8 22 45.8L28.4 41.8M59 64C58.4 53 52 47.8 42 45.8L35.6 41.8'),
        P('M28.4 42.6Q29.8 46.2 32 47.2M35.6 42.6Q34.2 46.2 32 47.2', { sw: 1 }),
        C(32, 49.8, 2.5, { sw: 1.3 }), D(32, 49.8, 0.7),
        P('M21.4 47L23.6 64M25 46L27.2 64M42.6 47L40.4 64M39 46L36.8 64', { sw: 1.3 }),
        P('M27 57.4H37', { sw: 1.3 })
      ].join('');
    },

    otto: function (m) {
      var c = COL.otto;
      return [
        // the balloon that got away, string to his hand
        A('M53.6 17.4C50 17.4 48.6 13.4 48.6 11C48.6 7.6 50.8 5.4 53.6 5.4C56.4 5.4 58.6 7.6 58.6 11C58.6 13.4 57.2 17.4 53.6 17.4Z', c),
        P('M53.6 17.4L52.8 18.8H54.4Z', { sw: 1.1 }),
        thin('M51 9.8q.5 -1.9 2.1 -2.6', 1),
        P('M53.6 18.8C53 22 50.4 24.6 51 29.4C51.6 34 47.6 38.6 48.4 44C48.8 47 47.8 49.6 47.6 51.4', { sw: 1.1 }),
        // short hair, goggles pushed up
        P('M23.1 25C22 16.6 26 12.4 32 12.4C38 12.4 42 16.6 40.9 25'),
        thin('M27.4 13C27 11.6 27.6 10.6 29 10.4M33.2 12.6C33.6 11.2 34.8 10.6 36.2 10.9', 1.2),
        P('M22.6 18.9L24.7 18.1M39.3 18.1L41.4 18.9', { sw: 2.4 }),
        P('M24.7 17.6C24.7 15.4 26 14.6 28 14.6C30 14.6 31.3 15.4 31.3 17.6C31.3 19.6 30 20.4 28 20.4C26 20.4 24.7 19.6 24.7 17.6Z' +
          'M32.7 17.6C32.7 15.4 34 14.6 36 14.6C38 14.6 39.3 15.4 39.3 17.6C39.3 19.6 38 20.4 36 20.4C34 20.4 32.7 19.6 32.7 17.6Z', { sw: 1.5 }),
        thin('M26.2 18.2l2.6 -2.2M34.2 18.2l2.6 -2.2', 0.9),
        P('M31.3 17.4Q32 16.6 32.7 17.4', { sw: 1.2 }),
        P(jaw(32, 23.6, 40.6, 8.9)), ears(32, 8.9, 26.8),
        face(m, { ey: 28, dx: 3.9, by: 25, my: 35.4, mw: 2.2 }),
        // scarf wrap + tail
        P('M26.4 40C29 42.8 35 42.8 37.6 40L38.8 44.4C35 47.4 29 47.4 25.2 44.4Z'),
        P('M33.4 46.4L35.6 58.2L39 57.2L37 45.8'),
        thin('M35.9 58.6l.2 1.6M37.4 58.3l.4 1.6M38.8 57.8l.5 1.5', 1),
        P('M4.6 64C5.2 53.2 12 47.6 25.4 44.6M59.4 64C59 59.4 57.6 56.2 55.2 54.6'),
        // fist holding the string
        P('M44.6 53.6C44.6 52 46 51.4 47.2 51.8L50 52.6C51.4 53 51.6 54.6 51 55.6L51.2 57.8C51.2 59.2 50 60 48.6 59.8L46 59.4C44.8 59.2 44.4 58.2 44.6 57.2Z'),
        thin('M45 55.4H49.8M45 57.4H49.6', 1),
        P('M44.8 59.4L43.2 64M50.6 59.8L51.6 64')
      ].join('');
    },

    hester: function (m) {
      var c = COL.hester;
      return [
        // bun with a pencil through it
        C(41.2, 11.8, 4),
        thin('M39.2 11q2 -1.8 4 .2M39.6 13.4q1.8 .8 3.4 -.4', 1),
        // pencil pushed through the bun: only the two ends show
        G('rotate(34 41.2 11.8)',
          P('M37 10.7H32.6V12.9H37M34.4 10.7V12.9', { sw: 1.2 }) +
          P('M45.3 10.7H47.4L50.4 11.8L47.4 12.9H45.3M47.4 10.7V12.9', { sw: 1.2 }) + D(50, 11.8, 0.55)),
        P('M22.6 27.4C21.4 18.6 25.6 13.4 32 13.4C34.2 13.4 36.2 13.6 37.8 13.9M43.8 14.84C44.6 18.6 43.6 23 41.4 27.4'),
        P('M23.1 25C23.4 19.6 27.4 17 31.2 17.4C35.2 17.8 39.2 19 41 23'),
        thin('M23.6 22.8Q22.4 27.4 24.2 31.4M40.6 23.2Q41.8 27 40.2 30.4', 1),
        P(jaw(32, 25, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { by: 24.2, mw: 2.4 }),
        // crew neck, cardigan
        neck(32, 3.6, 37.6, 42.4),
        P('M27.6 42.2Q32 45.4 36.4 42.2'),
        P('M6 64C6.8 53.4 13.4 48.2 23.8 46.2L27.6 42.4M58 64C57.2 53.4 50.6 48.2 40.2 46.2L36.4 42.4'),
        P('M23.8 46.2C26 51.2 28.6 56.6 30.4 64M40.2 46.2C38 51.2 35.4 56.6 33.6 64'),
        // jigsaw-piece brooch
        A(jigsawD(17.2, 51.4, 6.2), c, { sw: 1.3 })
      ].join('');
    },

    silas: function (m) {
      var c = COL.silas;
      return [
        // knit watch cap
        P('M21.8 21.4C21.2 13.8 25.8 9.4 32 9.4C38.2 9.4 42.8 13.8 42.2 21.4'),
        thin('M26.8 11.4L26 19.8M32 9.6V19.4M37.2 11.4L38 19.8', 0.9),
        P('M21.2 20.6C27 19 37 19 42.8 20.6L42.6 24.8C37 23.2 27 23.2 21.4 24.8Z'),
        thin('M24 20.2V24M26.6 19.7V23.5M29.3 19.5V23.3M32 19.4V23.2M34.7 19.5V23.3M37.4 19.7V23.5M40 20.2V24', 0.9),
        // weathered face, full beard
        P('M22.2 24.4V28'), P('M41.8 24.4V28'),
        ears(32, 9.8, 26.6),
        P('M22.2 27.6C21.8 33 23 38.6 26 41.8C28 43.8 30 44.8 32 44.8C34 44.8 36 43.8 38 41.8C41 38.6 42.2 33 41.8 27.6'),
        P('M22.4 28.8C23.6 31.6 25.6 33 27.8 33.2M41.6 28.8C40.4 31.6 38.4 33 36.2 33.2', { sw: 1.2 }),
        P('M27.4 34.6C28.8 32.6 31 32.6 32 33.6C33 32.6 35.2 32.6 36.6 34.6', { sw: 1.3 }),
        thin('M28.6 40.4l.4 1.2M32 41.6v1.2M35.4 40.4l-.4 1.2M25.8 38.2l.8 1M38.2 38.2l-.8 1', 1),
        face(m, { eyes: 'lined', by: 24.6 + 0.6, my: 36.8, mw: 2, ey: 28 }),
        // cable-knit roll collar
        P('M23.4 43.6C27.6 47.6 36.4 47.6 40.6 43.6L41.8 47.6C36.6 52.2 27.4 52.2 22.2 47.6Z'),
        thin('M25.4 46.2l-.4 2.4M28.2 47.2l-.2 2.6M31 47.6v2.8M33.8 47.4l.2 2.6M36.6 46.8l.4 2.4', 0.9),
        P('M4.6 64C5.2 54.6 11 49.6 20.6 47.6M59.4 64C59 59 57.6 55.6 55.4 53.4'),
        P(cableD(24, 53.6, 4, 3.5, 3) + cableD(36, 53.6, 4, 3.5, 3), { sw: 1.1 }),
        // corked bottle held up (accent), message rolled inside
        A('M48.4 28.8V32C46.2 33.4 45.6 35 45.6 37V45.4C45.6 46.4 46.4 47.2 47.4 47.2H52.6C53.6 47.2 54.4 46.4 54.4 45.4V37C54.4 35 53.8 33.4 51.6 32V28.8Z', c),
        P('M48 25.6H52V28.8H48Z', { sw: 1.3 }),
        P('M47.6 37.8L49 36.4L52.6 41.2L51.2 42.6Z', { sw: 1 }),
        // hand around the bottle
        P('M45.2 44.4C44.2 46.4 44.4 49.4 46.2 50.6H53.8C55.6 49.4 55.8 46.4 54.8 44.4'),
        thin('M45.6 46.6H54.4M45.8 48.6H54.2', 1),
        P('M46.4 50.6L45.4 64M53.6 50.6L55 64')
      ].join('');
    },

    nell: function (m) {
      var c = COL.nell;
      function tapeTicks() {
        var d = '', y, i = 0, x;
        for (y = 53.4; y < 63.6; y += 1.5, i++) { x = 22 - (y - 53.2) * 0.056; d += 'M' + r2(x + 0.2) + ' ' + r2(y) + 'h' + (i % 2 ? 0.9 : 1.6); }
        for (y = 53.4, i = 0; y < 57; y += 1.5, i++) { x = 42 + (y - 53.2) * 0.07; d += 'M' + r2(x - 0.2) + ' ' + r2(y) + 'h-' + (i % 2 ? 0.9 : 1.6); }
        return d;
      }
      return [
        // neat hair, blunt fringe, a pin tucked in it
        P('M23.2 30C21.8 20.6 25.8 15.6 32 15.6C38.2 15.6 42.2 20.6 40.8 30'),
        P('M23.6 25C25 25.9 26.4 25.4 27.6 25.9C29 26.4 30.6 25.8 32 26.2C33.4 25.8 35 26.4 36.4 25.9C37.6 25.4 39 25.9 40.4 25', { sw: 1.4 }),
        thin('M26.2 18.4C29 16.8 34.6 16.8 37.4 18.6', 1),
        P('M37 21.4L41.4 19.4', { sw: 1.2 }), D(41.6, 19.3, 0.95),
        P(jaw(32, 27, 39.6, 8.7)), ears(32, 8.7, 28.6, 4.4),
        face(m, { ey: 29.2, dx: 3.7, by: 27.8, my: 35.6, mw: 2 }),
        neck(32, 3.2, 38.4, 42.4),
        // peter-pan collar sewn with spare buttons
        P('M28.2 42.2C26.2 43.4 25.2 45.4 25.6 47.2C26.2 49.6 29.6 49.8 32 46.6C34.4 49.8 37.8 49.6 38.4 47.2C38.8 45.4 37.8 43.4 35.8 42.2'),
        AC(27.7, 46.6, 1.2, c, { sw: 1.1 }), AC(30.2, 47.4, 1.2, c, { sw: 1.1 }), AC(33.8, 47.4, 1.2, c, { sw: 1.1 }), AC(36.3, 46.6, 1.2, c, { sw: 1.1 }),
        // shoulders (smaller frame)
        P('M9 64C9.6 54.6 14.8 49.2 25.6 46.6M38.4 46.6C42.4 47.4 45.2 48.6 47 49.8'),
        // tape measure round the neck, ends hanging from under the collar
        P('M25.6 47.4C23.4 48.8 22.4 50.8 22 53.2L21.4 64M27.6 49.2C26.2 50.6 25.6 52.2 25.4 54.2L25 64'),
        P('M38.4 47.4C40.6 48.8 41.6 50.8 42 53.2L42.3 57.6M36.4 49.2C37.8 50.6 38.4 52.2 38.6 54.2L38.8 57.6'),
        P('M38.3 57.6H42.8V60H38.3Z', { sw: 1.2 }),
        thin(tapeTicks(), 0.9),
        // wrist pincushion
        P('M45.6 64L46.6 57.4M56.8 64L55.8 57.4'),
        R(45.6, 55, 11.2, 2.6, 1.2, { sw: 1.3 }),
        P('M46 55C45.2 51.4 47.6 48.6 51.2 48.6C54.8 48.6 57.2 51.4 56.4 55'),
        P('M48.6 50.4L46.8 46.8M51.4 49.4V45.6M54 50.4L55.8 46.8', { sw: 1.1 }),
        D(46.7, 46.5, 0.95), D(51.4, 45.3, 0.95), D(55.9, 46.5, 0.95)
      ].join('');
    },

    fitz: function (m) {
      var c = COL.fitz;
      return [
        // hat tumbling away on the wind (accent)
        G('rotate(-24 11 9)',
          A('M7.2 10.2C7.2 6.2 8.8 4.4 11.4 4.4C14 4.4 15.6 6.2 15.6 10.2Z', c) +
          P('M8.6 6.2Q11.4 7.4 14.2 6.2', { sw: 1 }) +
          P('M3.8 10.6C7 12.8 15.8 12.8 19 10.4C17.4 9.8 16.4 9.8 15.6 10.2M7.2 10.2C6.2 9.8 5 10 3.8 10.6')),
        thin('M21.4 4.2h3.6M22.6 7.4h2.8', 1.1),
        // wind-swept hair streaming left
        P('M41.4 26C43 18.6 39.4 13.2 32.8 12.8C28.6 12.6 24.8 13.4 21.8 15.2L15.4 14.8L20.8 17.6L14.6 19.8L21.4 20.8L17.6 23.8L22.7 23.6V26'),
        P('M41 23.6C38.2 19.2 31.4 18 24.6 20.4', { sw: 1.3 }),
        thin('M39 16.6C35 14.8 29 15.2 23.4 17.4', 1),
        P(jaw(32, 25, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { by: 24.2, mw: 2.3 }),
        neck(32, 3.6, 37.6, 41),
        // scarf streaming sideways
        P('M26.6 40C29 42.8 35 42.8 37.4 40L38.4 44.2C35 46.8 29 46.8 25.6 44.2Z'),
        P('M26.4 41.6C21.2 40 16.4 43.2 11.4 41.4C9 40.6 6.8 41 5.2 42.2M25.8 44.8C21 43.6 16.4 46.8 11.4 45C9 44.2 6.8 44.8 5.2 46'),
        P('M5.2 42.2V46', { sw: 1.2 }),
        thin('M5 42.4L3.4 41.6M5 44.2H3.2M5 46L3.4 46.8M15.6 42.4l.3 3.8M19.8 41.4l.4 3.8', 1),
        // jacket
        P('M6 64C6.6 55 10.8 50 18.6 47.6M58 64C57.4 53.4 50.8 48.2 40.4 46.2'),
        P('M38.4 44.2L35.4 53M25.6 44.2L28.8 52.4', { sw: 1.3 })
      ].join('');
    },

    lark: function (m) {
      var c = COL.lark;
      return [
        // short tousled hair
        P('M22.6 26C21.4 20 22.6 15.8 25.4 14.4L25 12.2L27.6 13.4C28.6 11.6 30.6 11.2 32 12.2L33.6 10.6L34.4 12.6C37 12.2 39.4 13.6 40.2 15.4L42.6 15L41.4 17.4C42.2 20 42 23 41.4 26'),
        P('M23.4 23.2C24.6 20.4 26.4 19 28 20.2C29 18.2 31.6 17.6 33 19.6C34.6 18 37.6 18.8 38.2 20.6C39.6 20.2 40.8 21.6 41 23.6', { sw: 1.3 }),
        // a leaf caught in it (accent)
        A('M36.6 14.6C37.6 11.2 40.8 9.8 44 10.6C43.2 13.8 40 15.4 36.6 14.6Z', c, { sw: 1.3 }),
        thin('M36.6 14.6L42 11.8M36.6 14.6L35.4 15.6', 1),
        P(jaw(32, 24, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { by: 24.2, cheer: true, mw: 2.4 }),
        // open collar, work jacket, chisel in the pocket
        neck(32, 3.6, 37.6, 42),
        P('M28.4 41L25.8 46.6L30.2 47.6L32 45.2L33.8 47.6L38.2 46.6L35.6 41'),
        P('M30.2 47.6L32 51.4L33.8 47.6', { sw: 1.2 }),
        P('M5.4 64C6 53.4 12.6 48.4 23 46.6L25.8 46.6M58.6 64C58 53.4 51.4 48.4 41 46.6L38.2 46.6'),
        // breast pocket with a carving chisel tucked in, handle up
        G('rotate(-16 42 53)',
          P('M40.5 53V48.6C40.5 46.4 40.7 44.4 42 43.4C43.3 44.4 43.5 46.4 43.5 48.6V53', { sw: 1.4 }) +
          thin('M40.5 50.4H43.5M40.5 51.8H43.5', 1)),
        P('M37 52.8H47V60C47 61 46.2 61.8 45.2 61.8H38.8C37.8 61.8 37 61 37 60Z', { sw: 1.4 }),
        thin('M37 55H47', 1)
      ].join('');
    },

    tamsin: function (m) {
      var c = COL.tamsin;
      var whistle = function (mm, x, my, mw) {
        if (mm === 'neutral') return C(32.4, 35, 1.1, { sw: 1.4 });
        return mouth(mm, x, my, mw);
      };
      return [
        // floating notes
        P('M15.2 24.6V17.4C16.8 18.2 17.8 19.6 17.2 21.4', { sw: 1.3 }), E(13.6, 24.8, 1.7, 1.25, { f: 'currentColor', s: 'none', t: 'rotate(-20 13.6 24.8)' }),
        P('M21.4 15V8.6M21.4 8.6L25.4 7.4V13.6', { sw: 1.3 }), E(19.9, 15.2, 1.6, 1.2, { f: 'currentColor', s: 'none', t: 'rotate(-20 19.9 15.2)' }), E(23.9, 13.8, 1.6, 1.2, { f: 'currentColor', s: 'none', t: 'rotate(-20 23.9 13.8)' }),
        // ponytail swinging out
        P('M43 15.2C49.4 14.8 52 19.4 51.2 25.4C50.6 29.6 48.6 32.6 49.2 36.8C46.4 34.6 46 31 46.8 27.4C47.6 23.4 46.6 19.6 43.6 18'),
        thin('M47.6 19.4C49.2 22.4 49 25.6 48.4 28.6', 1),
        P('M22.6 27C21.4 18.4 25.6 13.4 32 13.4C35.8 13.4 38.8 14.6 40.6 16.6M42.8 18.6C43.6 21 43.2 24.2 41.4 27'),
        P('M23 25.4C23.4 19.8 27.4 17.4 32 17.6C35.4 17.4 38.4 18.6 40.2 20.6', { sw: 1.3 }),
        thin('M27 17.4C31 15.8 36 16 40.2 18.4', 1),
        // ribbon bow (accent)
        G('translate(42.4 15.4) scale(1.35) translate(-42.4 -15.4)',
          A('M42.4 15.4C40.4 11.6 37.8 12.6 38.4 14.4C39 16.2 40.8 16.4 42.4 15.4ZM42.4 15.4C44 11.2 47.2 11.8 46.8 13.8C46.4 15.6 44.4 16.2 42.4 15.4ZM42.4 15.4L40.6 20.2L42 19.6ZM42.4 15.4L44.8 19.8L43.4 19.6Z', c, { sw: 1 }) +
          C(42.4, 15.4, 0.9, { sw: 1 })),
        P(jaw(32, 25.4, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { by: 24.2, mouth: whistle }),
        // simple v-neck
        neck(32, 3.6, 37.6, 43),
        P('M27.4 42.6L32 51.4L36.6 42.6'),
        P('M6 64C6.8 53.6 13.4 48.4 24.6 46L27.4 42.6M58 64C57.2 53.6 50.6 48.4 39.4 46L36.6 42.6')
      ].join('');
    },

    reporter: function (m) {
      return [
        P('M22.6 26.4C21.4 18 25.8 13.2 32 13.2C38.2 13.2 42.6 18 41.4 26.4'),
        P('M23 24C24.4 19.6 28 17.8 31 18.6C33.6 19.6 36.4 18.8 38.4 17.4C40 18.8 41 21.4 41.2 24', { sw: 1.3 }),
        thin('M30 13.4C31 15.4 31.4 17 31 18.6', 1),
        P(jaw(32, 24, 39, 9.3)), ears(32, 9.3, 26.8),
        face(m, { by: 24.4, mw: 2.3 }),
        neck(32, 3.6, 37.6, 42.4),
        // soft roll collar
        P('M26.6 42.2C28.4 45 35.6 45 37.4 42.2'),
        P('M24.6 44C27.4 47.8 36.6 47.8 39.4 44'),
        P('M6 64C6.8 53.6 13.4 48.4 24.6 44M58 64C57.2 53.6 50.6 48.4 39.4 44'),
        // lanyard + press card
        P('M27.4 46.2L30.8 54M36.6 46.2L33.2 54', { sw: 1.1 }),
        R(27.4, 54.4, 9.2, 9.2, 1.2, { f: 'currentColor', fo: '.2', sw: 1.3 }),
        thin('M29.6 58.2H34.4M29.6 60.8H33', 1.1),
        // notebook + pencil
        G('rotate(-10 47 56)', R(42, 49, 10, 13.4, 1, { sw: 1.4 }) + thin('M44.4 47.8V50.2M47 47.8V50.2M49.6 47.8V50.2M44.6 54H49.6M44.6 56.6H49M44.6 59.2H48.4', 1.1)),
        P('M52 61.4L58.6 52.2L60.2 53.4L53.6 62.6L51.6 63.4Z', { sw: 1.2 })
      ].join('');
    },

    reporter2: function (m) {
      return [
        // close textured curls
        P(curlsD(32, 24, 10.6, 11.6, 160, 380, 11, 0.9)),
        P('M23 25.6C23.6 22.6 25 20.6 27 19.8C29.6 18.8 34.4 18.8 37 19.8C39 20.6 40.4 22.6 41 25.6', { sw: 1.3 }),
        thin('M27.2 16.4q1 .2 1 1.2M33 15.4q1 .3 .8 1.3M37.6 17.2q.8 .5 .4 1.4', 1),
        P(jaw(32, 25.6, 39, 9.2)), ears(32, 9.2, 27),
        face(m, { by: 24.6, mw: 2.4, cheer: true }),
        neck(32, 3.6, 37.6, 41.6),
        // shirt collar + blazer lapels
        P('M28.4 40.8L26.8 45.2L32 46.8L37.2 45.2L35.6 40.8'),
        P('M26.8 45.2L24.6 47.6L27.4 49.6L25.8 51.2L32 60.4L38.2 51.2L36.6 49.6L39.4 47.6L37.2 45.2', { sw: 1.3 }),
        P('M5.4 64C6 53.6 12.6 48.6 24.6 46.6M58.6 64C58 53.6 51.4 48.6 39.4 46.6'),
        // lanyard + press card
        P('M29.2 46.4L31 53.6M34.8 46.4L33 53.6', { sw: 1.1 }),
        R(27.6, 54, 8.8, 9.6, 1.2, { f: 'currentColor', fo: '.2', sw: 1.3 }),
        thin('M29.8 57.8H34.2M29.8 60.4H32.8', 1.1),
        // notebook held on the other side
        G('rotate(9 18 57)', R(13, 50.4, 10, 13.2, 1, { sw: 1.4 }) + thin('M13 53.4H23M15.2 56.4H21M15.2 59H20', 1.1)),
        // pen clipped in the breast pocket
        P('M41 56.2H47.6', { sw: 1.3 }),
        P('M43.2 56.2V48.8C43.2 48 43.7 47.4 44.4 47.4C45.1 47.4 45.6 48 45.6 48.8V56.2', { sw: 1.3 }), thin('M45.6 49.2V53.4', 1)
      ].join('');
    },

    stranger: function () {
      return [
        // hooded cloak in soft silhouette; no face, nothing sharp
        P('M5 64C5.8 54.4 11 49.2 18.4 47C16.4 41 16.2 33.4 17.4 27.4C19.2 18.2 24.6 12.6 31.2 11.2C31.6 10.8 32.4 10.8 32.8 11.2C39.4 12.6 44.8 18.2 46.6 27.4C47.8 33.4 47.6 41 45.6 47C53 49.2 58.2 54.4 59 64Z', { f: 'currentColor', fo: '.13' }),
        P('M32 20.2C37.2 20.2 40.4 25.4 40.4 31.2C40.4 37.2 36.6 41.8 32 41.8C27.4 41.8 23.6 37.2 23.6 31.2C23.6 25.4 26.8 20.2 32 20.2Z', { sw: 1.3 }),
        P(hatchEllipse(32, 31, 7.6, 10, 2.1), { sw: 0.8, o: '.45' }),
        thin('M23.8 33C23.4 38.8 25 43.4 28 46.6M40.2 33C40.6 38.8 39 43.4 36 46.6M32 11.4V15.6', 1.1),
        P('M27.6 45.4L32 48.2L36.4 45.4', { sw: 1.3 }), C(32, 49.4, 1.3, { sw: 1.2 }),
        P('M32 50.8V64', { sw: 1.2 }),
        thin('M18.4 47C20.6 52 22 57.6 22.6 64M45.6 47C43.4 52 42 57.6 41.4 64', 1)
      ].join('');
    }
  };

  function portraitFallback() {
    return P('M32 14C37.6 14 41.4 18.6 41.4 25.6C41.4 32.8 37 39 32 39C27 39 22.6 32.8 22.6 25.6C22.6 18.6 26.4 14 32 14Z') +
      neck(32, 3.6, 37.6, 42) + P('M6 64C6.8 53.6 13.4 48.4 24.6 45.4L28.4 42M58 64C57.2 53.6 50.6 48.4 39.4 45.4L35.6 42') +
      P('M29.4 23.6C29.4 21.8 30.6 20.8 32.1 20.8C33.6 20.8 34.7 21.8 34.7 23.1C34.7 25 32.1 25.3 32.1 27.6', { sw: 1.3 }) + D(32.1, 30.6, 0.9);
  }

  // ---------------------------------------------------------------- items (32x32)
  var IC = {
    envelope: '#ef9a9a', card: '#a8c6f0', button: '#c9b2dd', scrap: '#c9cfd2', key: '#b8c7d6', bigkey: '#ecc879',
    logbook: '#a9d1a0', note: '#f3e3b5', book: '#93c3ec', hat: '#d9c08a', bottle: '#9fcfe6', page: '#f3e3b5',
    ledger: '#f5a48f', earring: '#8fd3d0', mitten: '#ef8f8f', lantern: '#f7a866', spectacles: '#a8c6f0', coin: '#ecc879',
    piece: '#a6dcc0', slip: '#f3e3b5', tin: '#b5dbe9', teacup: '#c7b7ea', sheet: '#a8d8f0', balloon: '#f2919f',
    box: '#e3c49f', whistle: '#b8c7d6', token: '#e5b07e', compass: '#ef9a9a', candle: '#f7a866', matches: '#ef8f8f',
    windkey: '#ecc879', magnifier: '#a8d8f0', glove: '#d3a8d6', map: '#f3e3b5', bell: '#ecc879', clock: '#f3e3b5',
    feather: '#c7d7ea', thread: '#f0a0b4', ribbon: '#f0a0b4', flower: '#c7b7ea', ticket: '#f6c7a0', stone: '#c3d1c8',
    // everyday things of the open world
    satchel: '#e3c49f', loaf: '#ecc879', apple: '#ef9a9a', scissors: '#b8c7d6', ruler: '#f3e3b5', scales: '#ecc879',
    coat: '#a8c6f0', spade: '#b8c7d6', hammer: '#b8c7d6', pencil: '#f7a866', rope: '#d9c08a', knife: '#b8c7d6',
    bowl: '#a6dcc0', ball: '#f2919f', boot: '#c9a27e', fish: '#9fcfe6', bone: '#f3e3b5'
  };
  var ITEMS = {
    envelope: function (c) {
      return P('M4 9H28V24.6H4Z') + P('M4 9L16 18.4L28 9') + thin('M4 24.6L12.6 16.8M28 24.6L19.4 16.8', 1.1) +
        AC(16, 18.6, 3.6, c) + thin('M14.4 18.6h3.2M16 17v3.2', 1.1);
    },
    card: function (c) {
      return A('M7 6.4H25C26.1 6.4 27 7.3 27 8.4V12H5V8.4C5 7.3 5.9 6.4 7 6.4Z', c, { sw: 0 }) +
        R(5, 6.4, 22, 19.6, 2) + P('M13.6 9.2H18.4', { sw: 1.6 }) + P('M5 12H27') +
        C(11, 17.6, 2.4) + thin('M15.4 16.4H23.4M15.4 19.4H21.2M8.6 22.6H23.4', 1.2);
    },
    button: function (c) {
      return AC(16, 16, 10.4, c) + C(16, 16, 7.6, { sw: 1.2 }) +
        C(13.6, 13.6, 1.15) + C(18.4, 13.6, 1.15) + C(13.6, 18.4, 1.15) + C(18.4, 18.4, 1.15);
    },
    scrap: function (c) {
      return A('M6 10.6L9.2 7.6L12 9.4L15.2 6.6L18.8 8.8L22.8 7L25.8 10.2L24.4 13.6L26.8 17L24.2 20.6L25.4 24.4L21 25.6L17.6 23.6L14 26L10.6 23.8L7 24.6L7.8 20.2L5 16.6L7.4 13.4Z', c) +
        thin('M10 12.4L20.4 22.4M8.6 16.4L16.2 23.8M13.6 10.4L22.4 19M18 9.6L23.6 15', 0.9) +
        thin('M12.4 21.6L21.4 12.6M9.8 18.2L16.4 11.6M16.6 23L23 16.6', 0.9) +
        P('M25.8 10.2C27.8 8.8 28.4 6.4 27.4 4.4', { sw: 1.1 });
    },
    key: function (c) {
      return A(ringD(8.6, 16, 4.8, 2), c, { fr: 'evenodd' }) + P('M13.4 16H28') + P('M23.4 16V20.4H25.4V18.6M27.6 16V19.6', { sw: 1.4 }) +
        thin('M15.6 14.6V17.4', 1.2);
    },
    bigkey: function (c) {
      return G('rotate(-40 16 16)',
        A('M2.4 16C2.4 13.2 4.2 11.8 6 12.6C6.4 10.6 8.4 9.8 9.8 10.8C11.2 9.8 13.2 10.6 13.4 12.6C14.6 13.2 15 14.6 14.6 16C15 17.4 14.6 18.8 13.4 19.4C13.2 21.4 11.2 22.2 9.8 21.2C8.4 22.2 6.4 21.4 6 19.4C4.2 20.2 2.4 18.8 2.4 16Z', c) +
        C(9, 16, 2.2, { sw: 1.3 }) + P('M14.6 16H30') + P('M17.2 14.4V17.6M19.2 14.4V17.6', { sw: 1.3 }) +
        P('M24.4 16V21.4H26.4V19.2H28.4V21.4H30V16', { sw: 1.4 }));
    },
    logbook: function (c) {
      return A('M8 4.6H24C25.1 4.6 26 5.5 26 6.6V25.4C26 26.5 25.1 27.4 24 27.4H8Z', c) + P('M8 4.6V27.4M11 4.6V27.4', { sw: 1.4 }) +
        P('M20.2 4.6V27.4M22.6 4.6V27.4', { sw: 1.2 }) + thin('M13.6 10H18M13.6 12.8H17', 1.1);
    },
    note: function (c) {
      return G('rotate(-7 16 16)', A('M6.4 4.6H20.6L25.6 9.6V27.4H6.4Z', c) + P('M20.6 4.6V9.6H25.6', { sw: 1.3 }) +
        P('M6.4 16H25.6', { sw: 1, dash: '1.4 1.2' }) + thin('M9.6 9H17M9.6 11.8H19.6M9.6 19.8H22.4M9.6 22.6H17.4', 1.1));
    },
    book: function (c) {
      return P('M7 6.4H23.6C24.5 6.4 25 6.9 25 7.8V22.6H9.2C8 22.6 7 23.4 7 24.6V6.4Z') +
        P('M7 24.6C7 25.8 8 26.6 9.2 26.6H25V22.6') + thin('M9.6 24.6H25', 1) +
        thin('M11.6 10.6H20.4M11.6 13.4H18', 1.2) +
        A('M18.6 22.6V30L20.2 28.4L21.8 30V22.6Z', c, { sw: 1.2 });
    },
    hat: function (c) {
      return A('M9.8 19.2C9.8 12 11.6 8.4 16 8.4C20.4 8.4 22.2 12 22.2 19.2C18.2 20.2 13.8 20.2 9.8 19.2Z', c) +
        P('M13.2 9.8Q16 11.8 18.8 9.8', { sw: 1.2 }) + P('M10 16.4C14 17.4 18 17.4 22 16.4', { sw: 1.3 }) +
        P('M9.8 19.2C7.6 18.6 5.4 19 3.6 20.2C7 23.6 25 23.6 28.4 20.2C26.6 19 24.4 18.6 22.2 19.2');
    },
    bottle: function (c) {
      return A('M14 8.4V11.4C10.6 12.8 9.8 15 9.8 17.4V26C9.8 27.2 10.6 28 11.8 28H20.2C21.4 28 22.2 27.2 22.2 26V17.4C22.2 15 21.4 12.8 18 11.4V8.4Z', c) +
        R(13.4, 4.4, 5.2, 4, 0.8, { sw: 1.3 }) +
        G('rotate(-35 16 20.4)', P('M12.8 18.6H19.2V22.2H12.8Z', { sw: 1.1 }) + thin('M12.8 18.6c-1.2 0 -1.2 1.8 0 1.8M19.2 20.4c1.2 0 1.2 1.8 0 1.8M16 18.6V22.2', 1));
    },
    page: function (c) {
      return A('M7 4H25V19.6L23.4 21.4L24.6 23.4L22.2 24.8L23 27.2L20 27L18.6 28.6L16.4 26.8L14 28.6L12.4 26.6L9.6 27.8L7 26.4Z', c) +
        thin('M10.6 8.6H21.4M10.6 11.8H21.4M10.6 15H18M10.6 18.2H20.2M10.6 21.4H16', 1.1);
    },
    ledger: function (c) {
      return A('M25.4 8.4H27.6V11.8H25.4ZM25.4 13.8H27.6V17.2H25.4ZM25.4 19.2H27.6V22.6H25.4Z', c, { sw: 1.1 }) +
        P('M7.4 4.6H23.4C24.5 4.6 25.4 5.5 25.4 6.6V25.4C25.4 26.5 24.5 27.4 23.4 27.4H7.4C6.3 27.4 5.4 26.5 5.4 25.4V6.6C5.4 5.5 6.3 4.6 7.4 4.6Z') +
        P('M9.4 4.6V27.4', { sw: 1.3 }) + R(12.6, 9, 9, 5, 0.6, { sw: 1.2 }) + thin('M5.4 24.4H25.4M12.6 18.4H21.6', 1);
    },
    earring: function (c) {
      return P('M13.8 6.6C13.8 4.2 18.2 4 18.2 6.8C18.2 8.6 16 9 16 10.8', { sw: 1.4 }) + C(16, 12.6, 1.7, { sw: 1.3 }) +
        A('M16 15.2C12.6 19.8 12 22.8 12 24.2A4 4 0 0 0 20 24.2C20 22.8 19.4 19.8 16 15.2Z', c) +
        thin('M14.2 23.4q.4 1.8 2 2.4', 1);
    },
    mitten: function (c) {
      return A('M10.4 23.6V15C10.4 9.4 12.6 6 16.6 6C20.6 6 22.6 9 22.6 13V17.4L24.4 15C25.4 13.6 27.6 14.2 26.8 16.4L23.6 22.6V23.6Z', c) +
        R(9.6, 23.6, 14.8, 4.6, 1, { sw: 1.4 }) + thin('M12.6 23.6V28.2M15.4 23.6V28.2M18.4 23.6V28.2M21.4 23.6V28.2', 1) +
        thin('M22.6 17.4C21.6 18.6 21.4 20 21.8 21.4', 1);
    },
    lantern: function (c) {
      return P('M12.4 8C12.4 3.8 19.6 3.8 19.6 8', { sw: 1.4 }) + P('M10.6 8H21.4L20 10.4H12Z') + P('M11.6 10.4H20.4V23H11.6Z') +
        A('M16 13.2C14.3 15.6 14.1 17.4 14.7 18.5C15.3 19.7 16.7 19.7 17.3 18.5C17.9 17.4 17.7 15.6 16 13.2Z', c, { sw: 1.2 }) +
        thin('M16 19.8V21.4', 1) + P('M10.2 23H21.8V26.4H10.2Z');
    },
    spectacles: function (c) {
      return A('M4.6 13.6H13.6C13.6 19.6 4.6 19.6 4.6 13.6ZM18.4 13.6H27.4C27.4 19.6 18.4 19.6 18.4 13.6Z', c, { fo: '.5' }) +
        P('M13.6 13.9Q16 12.2 18.4 13.9') + P('M4.6 13.6L2.4 11M27.4 13.6L29.6 11', { sw: 1.3 });
    },
    coin: function (c) {
      return A(ringD(16, 16, 10.6, 2.6), c, { fr: 'evenodd' }) + C(16, 16, 8, { sw: 1, dash: '.6 1.6' }) +
        thin('M9.6 11.2l1.2 .8M22.4 20.8l-1.2 -.8', 1);
    },
    piece: function (c) { return A(jigsawD(7.6, 9.2, 14.4), c); },
    slip: function (c) {
      return A('M3.4 13.4L26.6 8.8L28.4 14.8L5.2 19.4Z', c) + thin('M8 15.4L18.6 13.3M8.6 17.4L14.2 16.3', 1.1) +
        P('M26.6 8.8C28 8.4 29 9.6 28.4 10.6', { sw: 1.2 });
    },
    tin: function (c) {
      return A('M5.4 12.6H26.6V24.8C26.6 26 25.8 26.8 24.6 26.8H7.4C6.2 26.8 5.4 26 5.4 24.8Z', c) +
        R(4.4, 8.6, 23.2, 4, 1.4) + P('M14.6 17.6V16.2C14.6 14.6 17.4 14.6 17.4 16.2V17.6', { sw: 1.3 }) +
        R(13.4, 17.6, 5.2, 4.6, 0.8, { sw: 1.3 }) + D(16, 19.6, 0.7);
    },
    teacup: function (c) {
      return A('M5.4 11.6H21.6V14.4C21.6 19.6 18.6 23 13.5 23C8.4 23 5.4 19.6 5.4 14.4Z', c) +
        P('M21.6 13.2C26 12.6 26.4 18.8 21 18.6') + P('M3.4 25C7 27.8 20 27.8 23.6 25') +
        thin('M11.4 9q-1.2 -1.6 0 -3q1.2 -1.4 0 -3M15.6 9q-1 -1.4 0 -2.6', 1.1);
    },
    sheet: function (c) {
      return A('M6 6.6L26 5L27 25.4L7 27Z', c, { fo: '.4' }) + thin('M9 12.4C13 10 17 15.4 22.4 11.2M9.6 18.6C12.4 17.4 14 21 17 19.4', 1.1) +
        P('M17.8 23L20.6 19.8L23.8 21.8', { sw: 1.1, dash: '1.2 1.2' }) + C(23.8, 21.8, 0.9, { sw: 1 }) + P('M22 5.3L26.3 9.4', { sw: 1 });
    },
    balloon: function (c) {
      return A('M16 20.4C11 20.4 8.6 14.8 8.6 11.4C8.6 6.8 12 4 16 4C20 4 23.4 6.8 23.4 11.4C23.4 14.8 21 20.4 16 20.4Z', c) +
        P('M16 20.4L14.8 22.2H17.2Z', { sw: 1.2 }) + P('M16 22.2C14 24.4 18 26 16 29', { sw: 1.2 }) + thin('M11.8 9.4q.6 -2.2 2.6 -3', 1.1);
    },
    box: function (c) {
      return A('M16 4.6L27 10L16 15.4L5 10Z', c) + P('M5 10V22.2L16 27.6V15.4M27 10V22.2L16 27.6') +
        thin('M8 15.2L13 17.6V21.8L8 19.4ZM19 19.4L24 17V20.4L19 22.8', 1.1) + P('M12.6 8.2L19.6 11.6', { sw: 1.1 });
    },
    whistle: function (c) {
      return G('rotate(-35 16 16)', A('M3 13.8H24.6V18.2H3Z', c) + P('M24.6 14.2L29 14.8V17.2L24.6 17.8') +
        P('M20.4 13.8V15.8H22.6V13.8', { sw: 1.1 }) + D(7, 16, 0.85) + D(10, 16, 0.85) + D(13, 16, 0.85) + D(16, 16, 0.85));
    },
    token: function (c) {
      return AC(16, 16, 10.6, c) + C(16, 16, 8.2, { sw: 1, dash: '1 1.4' }) +
        P('M11 17H21L19.4 19.8H12.6Z', { sw: 1.2 }) + P('M16 17V10.6L20 15.4H16', { sw: 1.1 }) +
        thin('M10.4 22.2q1.4 -.9 2.8 0t2.8 0t2.8 0t2.8 0', 1);
    },
    compass: function (c) {
      return C(16, 16, 11) + C(16, 16, 8.4, { sw: 1 }) + thin('M16 5V7.2M16 24.8V27M5 16H7.2M24.8 16H27', 1.2) +
        A('M16 8.4L18.2 16H13.8Z', c, { sw: 1.2 }) + P('M13.8 16L16 23.6L18.2 16', { sw: 1.2 }) + D(16, 16, 0.9);
    },
    candle: function (c) {
      return A('M16 3.6C14.2 6.4 14 8 14.6 9.2C15.2 10.4 16.8 10.4 17.4 9.2C18 8 17.8 6.4 16 3.6Z', c) +
        thin('M16 10.6V12.6', 1.2) + P('M12 12.8H20V26.6H12Z') + P('M14.2 12.8V15.6C14.2 16.8 15.8 16.8 15.8 15.6V12.8', { sw: 1.1 }) +
        P('M8.4 26.6H23.6C23.6 28.4 22.2 29.2 20.8 29.2H11.2C9.8 29.2 8.4 28.4 8.4 26.6Z');
    },
    matches: function (c) {
      return P('M4.6 16.4H21.6V26.4H4.6Z') + P('M21.6 17.8H26V25H21.6', { sw: 1.3 }) + thin('M6.8 23.8H19.4', 1) +
        P('M5.6 12.8L21 7.2M9.4 14.2L24.4 11.4', { sw: 1.4 }) +
        E(22.6, 6.6, 2.2, 1.6, { f: c, fo: FO, sw: 1.2, t: 'rotate(-20 22.6 6.6)' }) + E(26, 10.8, 2.2, 1.6, { f: c, fo: FO, sw: 1.2, t: 'rotate(-10 26 10.8)' });
    },
    windkey: function (c) {
      return A('M16 11.4C13.4 13.6 6.4 13.8 5.4 9.4C4.6 5.6 9.6 4 12.2 6C13.8 7.2 15 8.8 16 11.4C17 8.8 18.2 7.2 19.8 6C22.4 4 27.4 5.6 26.6 9.4C25.6 13.8 18.6 13.6 16 11.4Z', c) +
        C(10.4, 9.2, 1.5, { sw: 1.1 }) + C(21.6, 9.2, 1.5, { sw: 1.1 }) +
        P('M14.8 12.6V22M17.2 12.6V22') + P('M13.6 15.4H18.4', { sw: 1.3 }) + R(13, 22, 6, 5.6, 1, { sw: 1.4 }) + thin('M15.2 23.8H16.8V25.4H15.2Z', 1);
    },
    magnifier: function (c) {
      return AC(13.4, 13.4, 8, c, { fo: '.45' }) + P('M19.2 19.2L27.4 27.4', { sw: 3.2 }) + P('M19.2 19.2L21 21', { sw: 1.5 }) +
        thin('M9.6 10.6q1.2 -2.4 3.8 -2.8', 1.2);
    },
    glove: function (c) {
      return A(GLOVE_D, c) +
        P('M10.2 25.4Q15.2 26.6 20.4 25.4', { sw: 1.2 });
    },
    map: function (c) {
      return A('M4 7.6L11 5.4L21 8.2L28 6V25L21 27.2L11 24.4L4 26.6Z', c) + thin('M11 5.4V24.4M21 8.2V27.2', 1.2) +
        P('M6.6 20.6C9 17 12.6 19 14.6 15.4S19.6 13.4 22.6 12.4', { sw: 1.1, dash: '1.2 1.3' }) +
        P('M23 9.6l2.4 2.4M25.4 9.6l-2.4 2.4', { sw: 1.3 });
    },
    bell: function (c) {
      return A('M16 5.6C10.8 5.6 9.2 10 9.2 14.2V19.4L6.6 23H25.4L22.8 19.4V14.2C22.8 10 21.2 5.6 16 5.6Z', c) +
        P('M14.4 5.8C14.4 3.6 17.6 3.6 17.6 5.8', { sw: 1.4 }) + P('M13.6 23C13.6 26.2 18.4 26.2 18.4 23') +
        thin('M11.6 17.6H20.4', 1);
    },
    clock: function (c) {
      return AC(16, 16, 11, c) + thin('M16 6.4V8.2M16 23.8V25.6M6.4 16H8.2M23.8 16H25.6', 1.3) +
        P('M16 16V10.2M16 16L20 18.6') + D(16, 16, 1);
    },
    feather: function (c) {
      return A('M25.6 4.4C16.6 5.6 9.8 12.4 8.6 22.6C9.6 23.4 10.6 23.6 11.6 23.4C19.8 21.4 24.8 14.4 25.6 4.4Z', c) +
        P('M27 3L5 28.6') + thin('M17 15l-3.4 -.6M19.8 11.8l-3 -.6M14.6 18.2l-3.4 -.4M18.6 16.6l1.8 1M21.6 13l1.8 .8', 1);
    },
    thread: function (c) {
      return A('M10.6 8H21.4V24H10.6Z', c) + R(7.6, 4.8, 16.8, 3.2, 1.2) + R(7.6, 24, 16.8, 3.2, 1.2) +
        thin('M10.6 11.2L21.4 13.6M10.6 15L21.4 17.4M10.6 18.8L21.4 21.2', 1) + P('M21.4 19C24.8 19.6 27.2 22 26.2 26.6', { sw: 1.2 });
    },
    ribbon: function (c) {
      return A('M16 13.4C12.4 7.2 5 7.6 5.8 11.8C6.4 15 11.6 15.6 16 13.4ZM16 13.4C19.6 7.2 27 7.6 26.2 11.8C25.6 15 20.4 15.6 16 13.4ZM15 14.6L10.4 26.4L13 25.6L14.2 28.2L16.8 15ZM17 14.6L21.6 26.4L19 25.6L17.8 28.2L15.2 15Z', c, { sw: 1.3 }) +
        C(16, 13.6, 1.7, { sw: 1.4 });
    },
    flower: function (c) {
      var i, a;
      var d = '';
      for (i = 0; i < 5; i++) {
        a = (-90 + i * 72) * Math.PI / 180;
        var tx = 16 + 6.2 * Math.cos(a), ty = 11.4 + 6.2 * Math.sin(a);
        var px = -Math.sin(a), py = Math.cos(a);
        d += 'M16 11.4Q' + r2(16 + 4.4 * Math.cos(a) + 3 * px) + ' ' + r2(11.4 + 4.4 * Math.sin(a) + 3 * py) + ' ' + r2(tx) + ' ' + r2(ty) +
          'Q' + r2(16 + 4.4 * Math.cos(a) - 3 * px) + ' ' + r2(11.4 + 4.4 * Math.sin(a) - 3 * py) + ' 16 11.4Z';
      }
      return A(d, c, { sw: 1.2 }) + AC(16, 11.4, 1.6, c, { sw: 1.2 }) + P('M16 13.4C16.4 18.4 15.4 23.4 13.6 28.4', { sw: 1.4 }) +
        P('M15.4 22C18.4 19.6 21.6 19.8 23 21C21.4 23.2 18.4 23.4 15.4 22Z', { sw: 1.2 });
    },
    ticket: function (c) {
      return A('M4 9.4H28V13.2A2.8 2.8 0 0 0 28 18.8V22.6H4V18.8A2.8 2.8 0 0 0 4 13.2Z', c) +
        P('M21.2 10.4V21.6', { sw: 1.1, dash: '1 1.4' }) + thin('M7.6 13.6H17.6M7.6 16.4H15M7.6 19.2H16.4M23.6 14.4V17.6', 1.1);
    },
    stone: function (c) {
      return A('M5.8 18.8C5 13 10 9 16.4 9C23 9 27.6 12.4 27 18C26.4 23 21.6 25 15.6 25C10 25 6.4 23 5.8 18.8Z', c) +
        thin('M9.6 14.4C11.2 12.6 13.6 11.8 16.2 11.8', 1.2) + thin('M7.4 19.6C13 21.4 20.4 21 26.6 16.6', 1);
    },
    // ---- everyday things of the open world
    satchel: function (c) {
      return A('M6 12.4H26V24.6C26 26 25 27 23.6 27H8.4C7 27 6 26 6 24.6Z', c) + P('M10.4 12.4C10.4 5.4 21.6 5.4 21.6 12.4') +
        P('M6 12.4V16.6C6 18.4 7.2 19.6 8.8 19.6H23.2C24.8 19.6 26 18.4 26 16.6V12.4') + R(14.3, 17.8, 3.4, 4, 0.8, { sw: 1.3 });
    },
    loaf: function (c) {
      return A('M4.8 16C4.8 11.4 9 9 16 9C23 9 27.2 11.4 27.2 16V22.2C27.2 23.6 26.2 24.6 24.8 24.6H7.2C5.8 24.6 4.8 23.6 4.8 22.2Z', c) +
        thin('M10.6 12.2L12.4 15.6M15.4 11.6L17.2 15M20.2 12.2L22 15.6', 1.2);
    },
    apple: function (c) {
      return A('M16 10.6C13.4 8.6 7.8 9.6 7.8 15.8C7.8 21 11.2 26.6 14.2 26.6C15.2 26.6 15.4 26 16 26C16.6 26 16.8 26.6 17.8 26.6C20.8 26.6 24.2 21 24.2 15.8C24.2 9.6 18.6 8.6 16 10.6Z', c) +
        P('M16 10.6C16 8 16.8 6.2 18.8 5', { sw: 1.3 }) + thin('M10.8 14.6q.4 -2 2.2 -2.8', 1.1);
    },
    scissors: function (c) {
      return AC(9, 9.4, 3.5, c) + AC(9, 22.6, 3.5, c) + P('M11.9 11.5L27.4 22.6') + P('M11.9 20.5L27.4 9.4') + D(17.4, 16, 0.8);
    },
    ruler: function (c) {
      return G('rotate(-35 16 16)', A('M2.6 12.4H29.4V19.6H2.6Z', c) +
        thin('M6.2 12.4V15.6M9.5 12.4V14.4M12.8 12.4V15.6M16.1 12.4V14.4M19.4 12.4V15.6M22.7 12.4V14.4M26 12.4V15.6', 1.1));
    },
    scales: function (c) {
      return P('M16 6.4V25.6') + P('M7.8 9.8H24.2') + P('M10.6 26.4H21.4') + D(16, 6.2, 1) +
        thin('M7.8 9.8L4.6 17.6M7.8 9.8L11 17.6M24.2 9.8L21 17.6M24.2 9.8L27.4 17.6', 1) +
        A('M4 17.6H11.6C11.6 20.2 9.9 21.6 7.8 21.6C5.7 21.6 4 20.2 4 17.6Z', c) + A('M20.4 17.6H28C28 20.2 26.3 21.6 24.2 21.6C22.1 21.6 20.4 20.2 20.4 17.6Z', c);
    },
    coat: function (c) {
      return A('M11.6 5.4L7 8L4.6 18.8L8.4 19.8L9.4 14.8V27H22.6V14.8L23.6 19.8L27.4 18.8L25 8L20.4 5.4L16 9.8Z', c) +
        P('M16 9.8V27', { sw: 1.2 }) + D(18, 14.4, 0.7) + D(18, 18.4, 0.7) + D(18, 22.4, 0.7);
    },
    spade: function (c) {
      return P('M16 7V17.4') + R(12.6, 3.6, 6.8, 3.4, 1.4) + A('M10.4 17.4H21.6V21.6C21.6 25 19 27.6 16 28.4C13 27.6 10.4 25 10.4 21.6Z', c);
    },
    hammer: function (c) {
      return G('rotate(-40 16 16)', A('M8.6 5H21.4C22.6 5 23.4 5.8 23.4 7V9.4C23.4 10.6 22.6 11.4 21.4 11.4H8.6Z', c) + P('M8.6 5L5.4 8.2L8.6 11.4') +
        R(14.6, 11.4, 2.8, 17, 1.2));
    },
    pencil: function (c) {
      return G('rotate(40 16 16)', A('M13.4 3.6H18.6V22L16 27.8L13.4 22Z', c) + P('M13.4 22H18.6M13.4 7H18.6', { sw: 1.2 }) + D(16, 26.2, 0.6));
    },
    rope: function (c) {
      return A(ringD(15, 15.4, 10, 4.6), c, { fr: 'evenodd' }) +
        thin('M8.4 9.6q2.6 1.4 3.4 4M18 5.8q-.2 3 -2.2 4.8M24.6 14q-2.8 -.4 -4.8 1M19.6 24q-.8 -2.6 -2.8 -3.8M9 22.4q2.4 -1.2 3 -3.8', 1.1) +
        P('M23 21.6C25.8 22.8 27.6 25.2 27.4 28.4', { sw: 1.4 });
    },
    knife: function (c) {
      return G('rotate(-40 16 16)', A('M3 18C7 13.6 13.6 13 19.4 13.4V18Z', c) + R(19.4, 13.4, 9.8, 4.6, 1.8) + D(22.4, 15.7, 0.6) + D(26, 15.7, 0.6));
    },
    bowl: function (c) {
      return A('M4.4 13.6H27.6C27.6 20 22.8 24.4 16 24.4C9.2 24.4 4.4 20 4.4 13.6Z', c) + P('M11 27H21') + thin('M9 16.6q1.2 3 4 4.4', 1.1);
    },
    ball: function (c) {
      return AC(16, 16, 10.2, c) + P('M6.6 12.4C11.2 15.4 20.8 15.4 25.4 12.4M6.6 19.6C11.2 16.6 20.8 16.6 25.4 19.6', { sw: 1.2 });
    },
    boot: function (c) {
      return A('M9 4.6H17V17.6L24.6 20.4C26.4 21 27.4 22.4 27.4 24V25.4H9Z', c) + P('M7.6 25.4H28.4V27.6H7.6Z') +
        thin('M17 9.6H13.6M17 13H13.6', 1.1);
    },
    fish: function (c) {
      return A('M4.4 16C7.4 11.2 12 9.4 16.4 9.4C19.6 9.4 22 11 23.6 13.2L28 9.6V22.4L23.6 18.8C22 21 19.6 22.6 16.4 22.6C12 22.6 7.4 20.8 4.4 16Z', c) +
        D(10, 14.8, 0.8) + thin('M14.6 12.4q1.8 3.6 0 7.2', 1.1);
    },
    bone: function (c) {
      return G('rotate(-35 16 16)', A('M8.4 13.6C7.4 11 3.6 11.4 3.6 14.2C3.6 15 4 15.6 4.6 16C4 16.4 3.6 17 3.6 17.8C3.6 20.6 7.4 21 8.4 18.4H23.6C24.6 21 28.4 20.6 28.4 17.8C28.4 17 28 16.4 27.4 16C28 15.6 28.4 15 28.4 14.2C28.4 11.4 24.6 11 23.6 13.6Z', c));
    }
  };
  function itemFallback() {
    return R(5, 5, 22, 22, 4, { dash: '2.4 2.2' }) + P('M12.6 12.6C12.6 10.6 14.1 9.4 16 9.4C17.9 9.4 19.4 10.6 19.4 12.3C19.4 14.8 16 15.2 16 18.2', { sw: 1.6 }) + D(16, 22, 1.1);
  }

  // ---------------------------------------------------------------- UI icons (24x24)
  function gearD() {
    var n = 8, R0 = 9.2, r0 = 7, d = '', i;
    for (i = 0; i < n; i++) {
      var a = i * 2 * Math.PI / n, w = 0.2, w2 = 0.32;
      var pts = [[r0, a - w2], [R0, a - w], [R0, a + w], [r0, a + w2]];
      pts.forEach(function (p, j) {
        var x = 12 + p[0] * Math.cos(p[1]), y = 12 + p[0] * Math.sin(p[1]);
        d += (i === 0 && j === 0 ? 'M' : 'L') + r2(x) + ' ' + r2(y);
      });
      var b = (i + 0.5) * 2 * Math.PI / n, nx = 12 + r0 * Math.cos(a + 2 * Math.PI / n - w2), ny = 12 + r0 * Math.sin(a + 2 * Math.PI / n - w2);
      d += 'A' + r0 + ' ' + r0 + ' 0 0 1 ' + r2(nx) + ' ' + r2(ny);
      void b;
    }
    return d + 'Z';
  }
  var HAND = 'M8 13.6V6.6a1.3 1.3 0 0 1 2.6 0V11.2M10.6 11.2V5a1.3 1.3 0 0 1 2.6 0V11M13.2 11V5.8a1.3 1.3 0 0 1 2.6 0V11.4M15.8 11.4V8.2a1.3 1.3 0 0 1 2.6 0V14.6C18.4 18.4 16 21 12.6 21H11.8C9.8 21 8.6 20.2 7.6 18.8L5 15C4.4 14.1 4.7 13 5.6 12.7C6.4 12.4 7.3 12.9 8 13.8';
  var ICONS = {
    bag: function () { return P('M4 9H20V18.6C20 19.9 18.9 21 17.6 21H6.4C5.1 21 4 19.9 4 18.6Z') + P('M4 9.4C4 13 7.6 14.6 12 14.6C16.4 14.6 20 13 20 9.4') + P('M9 9V6.6C9 5.2 10.1 4 11.6 4H12.4C13.9 4 15 5.2 15 6.6V9') + D(12, 14.6, 1.1); },
    map: function () { return P('M3 6.6L9 4.6L15 6.6L21 4.6V17.4L15 19.4L9 17.4L3 19.4Z') + P('M9 4.6V17.4M15 6.6V19.4'); },
    board: function () { return R(2.8, 4, 18.4, 16, 1.8) + P('M6.2 7.8H11.4V12.6H6.2ZM12.8 11.4H17.8V16.4H12.8Z') + P('M8.8 7.8C10.6 11.6 13 11.8 15.3 11.4', { sw: 1, dash: '1 1.4' }) + D(8.8, 7.8, 1.2) + D(15.3, 11.4, 1.2); },
    chat: function () { return P('M5.6 4H18.4C19.5 4 20.4 4.9 20.4 6V14.2C20.4 15.3 19.5 16.2 18.4 16.2H10.4L6.2 20V16.2H5.6C4.5 16.2 3.6 15.3 3.6 14.2V6C3.6 4.9 4.5 4 5.6 4Z') + D(8.4, 10.1, 1) + D(12, 10.1, 1) + D(15.6, 10.1, 1); },
    gear: function () { return P(gearD()) + C(12, 12, 3); },
    hint: function () { return P('M12 3.4C8.5 3.4 6 6 6 9.2C6 11.4 7.2 12.8 8.4 14C9 14.6 9.3 15.4 9.3 16.2V17.2H14.7V16.2C14.7 15.4 15 14.6 15.6 14C16.8 12.8 18 11.4 18 9.2C18 6 15.5 3.4 12 3.4Z') + P('M9.6 20.2H14.4M10.6 17.2V14.2M13.4 17.2V14.2'); },
    ping: function () { return D(12, 12, 1.6) + P('M8.6 8.6A4.8 4.8 0 0 0 8.6 15.4M15.4 8.6A4.8 4.8 0 0 1 15.4 15.4M5.6 5.6A9 9 0 0 0 5.6 18.4M18.4 5.6A9 9 0 0 1 18.4 18.4'); },
    eye: function () { return P('M2.6 12C5 7.6 8.4 5.6 12 5.6C15.6 5.6 19 7.6 21.4 12C19 16.4 15.6 18.4 12 18.4C8.4 18.4 5 16.4 2.6 12Z') + C(12, 12, 3) + D(12, 12, 1); },
    hand: function () { return P(HAND); },
    send: function () { return P('M20.6 3.4L10.2 13.8M20.6 3.4L14.2 20.6L10.2 13.8L3.4 9.8Z'); },
    close: function () { return P('M6 6L18 18M18 6L6 18'); },
    back: function () { return P('M15 5L8 12L15 19'); },
    people: function () { return C(9, 8.4, 3.1) + P('M3.4 19.6C3.4 15.8 5.9 13.6 9 13.6C12.1 13.6 14.6 15.8 14.6 19.6') + P('M15.2 5.6C16.9 5.4 18.4 6.8 18.4 8.6C18.4 10.4 16.9 11.6 15.4 11.6M16.6 13.8C19 14.2 20.6 16.2 20.6 19.2'); },
    music: function () { return P('M9 17.6V5.6L19 3.6V15.6') + C(6.8, 17.6, 2.2) + C(16.8, 15.6, 2.2) + P('M9 9.4L19 7.4'); },
    sound: function () { return P('M4 9.4H7.4L12 5.4V18.6L7.4 14.6H4Z') + P('M15.4 9C16.6 10.6 16.6 13.4 15.4 15M18 6.4C20.4 9.4 20.4 14.6 18 17.6'); },
    mute: function () { return P('M4 9.4H7.4L12 5.4V18.6L7.4 14.6H4Z') + P('M15.4 9C16.6 10.6 16.6 13.4 15.4 15', { o: '.45' }) + P('M3.6 3.6L20.4 20.4'); },
    text: function () { return P('M3 18.6L8 5.4L13 18.6M4.9 13.8H11.1') + C(17.6, 15.8, 2.7) + P('M20.3 12.4V18.6'); },
    compass: function () { return C(12, 12, 9) + P('M15.6 8.4L13.4 13.4L8.4 15.6L10.6 10.6Z') + D(12, 12, 0.8); },
    notebook: function () { return P('M6 3.6H18C19.1 3.6 20 4.5 20 5.6V18.4C20 19.5 19.1 20.4 18 20.4H6Z') + P('M9 3.6V20.4') + P('M4 7.6H7M4 12H7M4 16.4H7') + P('M12.4 8.4H16.6M12.4 11.4H15.6'); },
    pin: function () { return P('M9 3.6H15M10 3.6V9.2L7 13.2H17L14 9.2V3.6') + P('M12 13.2V20.6'); },
    string: function () { return D(5, 7, 1.9) + D(19, 17, 1.9) + P('M5 7C6 17 10.4 6.4 13.6 12.6C15.4 16 16.6 17 19 17'); },
    accuse: function () { return C(9.4, 7.6, 2.6) + P('M3.6 17.6C3.6 14.2 6.1 12.2 9.4 12.2C10.2 12.2 11 12.3 11.6 12.6') + C(15.6, 15, 3.8) + P('M18.4 17.8L21 20.4'); },
    check: function () { return P('M5 12.6L10 17.4L19 6.6'); },
    lock: function () { return R(5.4, 10.6, 13.2, 9.8, 2) + P('M8 10.6V7.6C8 5.4 9.8 3.6 12 3.6C14.2 3.6 16 5.4 16 7.6V10.6') + P('M12 14.6V16.6'); },
    unlock: function () { return R(5.4, 10.6, 13.2, 9.8, 2) + P('M8 10.6V7.6C8 5.4 9.8 3.6 12 3.6C13.8 3.6 15.3 4.8 15.8 6.4') + P('M12 14.6V16.6'); },
    door: function () { return P('M6 20.6V4.4C6 3.9 6.4 3.4 7 3.4H17C17.6 3.4 18 3.9 18 4.4V20.6M3.6 20.6H20.4') + D(15, 12.4, 1.1); },
    stairs: function () { return P('M3.6 20.4H20.4V4.6H16.2V8.8H12V13H7.8V17.2H3.6Z'); },
    person: function () { return C(12, 7.6, 3.6) + P('M5 20.4C5 16.4 8.1 13.6 12 13.6C15.9 13.6 19 16.4 19 20.4'); },
    link: function () { return P('M10.4 13.6L13.6 10.4') + P('M11.2 7.6L12.8 6A3.6 3.6 0 0 1 18 11.2L16.4 12.8') + P('M12.8 16.4L11.2 18A3.6 3.6 0 0 1 6 12.8L7.6 11.2'); },
    copy: function () { return R(8.6, 8.6, 11.8, 11.8, 2) + P('M15.4 8.6V5.4C15.4 4.3 14.5 3.6 13.6 3.6H5.4C4.3 3.6 3.6 4.3 3.6 5.4V13.6C3.6 14.5 4.3 15.4 5.4 15.4H8.6'); },
    trash: function () { return P('M4 6.6H20M9.6 6.6V4.6C9.6 4 10 3.6 10.6 3.6H13.4C14 3.6 14.4 4 14.4 4.6V6.6M6 6.6L7 19.4C7.1 20 7.6 20.4 8.2 20.4H15.8C16.4 20.4 16.9 20 17 19.4L18 6.6M10 10.6V16.4M14 10.6V16.4'); },
    play: function () { return P('M8 5.2V18.8L19 12Z'); },
    plus: function () { return P('M12 5V19M5 12H19'); },
    minus: function () { return P('M5 12H19'); },
    up: function () { return P('M12 19.4V4.6M6 10.6L12 4.6L18 10.6'); },
    down: function () { return P('M12 4.6V19.4M6 13.4L12 19.4L18 13.4'); },
    left: function () { return P('M19.4 12H4.6M10.6 6L4.6 12L10.6 18'); },
    right: function () { return P('M4.6 12H19.4M13.4 6L19.4 12L13.4 18'); },
    refresh: function () { return P('M20 12A8 8 0 1 1 17.66 6.34') + P('M17.7 2.4V6.4H13.7'); },
    clock: function () { return C(12, 12, 9) + P('M12 7V12L15.4 14.2'); },
    star: function () { return P(starPts(12, 12.6, 9.2, 3.9, 5)); },
    menu: function () { return P('M4 6.6H20M4 12H20M4 17.4H20'); },
    wave: function () { return G('translate(1.2 .6) rotate(-14 12 12)', P(HAND)) + P('M18.6 2.8C20.2 3.6 21.2 4.8 21.6 6.4M2.6 16.8C2.8 18.4 3.6 19.8 5 20.8', { sw: 1.3 }); },
    question: function () { return P('M8.6 8.4C8.6 6 10.2 4.4 12.2 4.4C14.4 4.4 15.8 5.8 15.8 7.8C15.8 10.8 12 11.2 12 14.6') + D(12, 18.8, 1.15); },
    exclaim: function () { return P('M12 4.4V14.4') + D(12, 18.8, 1.15); },
    heart: function () { return P('M12 20C12 20 3.6 14.8 3.6 9C3.6 6.4 5.6 4.4 8 4.4C9.7 4.4 11.2 5.4 12 6.9C12.8 5.4 14.3 4.4 16 4.4C18.4 4.4 20.4 6.4 20.4 9C20.4 14.8 12 20 12 20Z'); },
    sparkle: function () { return P('M11 4C11.6 9 13 11.8 19 12.6C13 13.4 11.6 16.2 11 21.2C10.4 16.2 9 13.4 3 12.6C9 11.8 10.4 9 11 4Z') + P('M18.6 3V7M16.6 5H20.6', { sw: 1.3 }); },
    flag: function () { return P('M5 21V3.6M5 4.4C9 2.4 11 6.4 15 4.4C16.6 3.6 18 3.6 19 4V13C18 12.6 16.6 12.6 15 13.4C11 15.4 9 11.4 5 13.4'); },
    help: function () { return C(12, 12, 9) + P('M9.5 9.6C9.5 8 10.6 6.9 12.1 6.9C13.6 6.9 14.6 7.9 14.6 9.2C14.6 11.2 12 11.4 12 13.6') + D(12, 16.8, 1); },
    logout: function () { return P('M9.4 20.4H5.6C5 20.4 4.6 20 4.6 19.4V4.6C4.6 4 5 3.6 5.6 3.6H9.4') + P('M10 12H20.4M16.4 8L20.4 12L16.4 16'); },
    keyboard: function () { return R(2.6, 6.4, 18.8, 11.2, 2) + P('M8 14.4H16') + D(6.2, 9.6, 0.8) + D(9.4, 9.6, 0.8) + D(12.6, 9.6, 0.8) + D(15.8, 9.6, 0.8) + D(17.8, 12, 0.8) + D(6.2, 12, 0.8) + D(9.4, 12, 0.8) + D(12.6, 12, 0.8) + D(17.8, 9.6, 0.8) + D(15.8, 12, 0.8); },
    list: function () { return P('M9 6.6H20M9 12H20M9 17.4H20') + D(5, 6.6, 1.1) + D(5, 12, 1.1) + D(5, 17.4, 1.1); },
    grid: function () { return R(4, 4, 6.6, 6.6, 1.2) + R(13.4, 4, 6.6, 6.6, 1.2) + R(4, 13.4, 6.6, 6.6, 1.2) + R(13.4, 13.4, 6.6, 6.6, 1.2); }
  };
  function iconFallback() { return C(12, 12, 8, { dash: '2 2.4' }) + D(12, 12, 1.2); }

  // ---------------------------------------------------------------- svg wrapper
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(id) { return String(id == null ? '' : id).trim().toLowerCase(); }
  function sizeOf(opts, d) {
    var s = opts && opts.size;
    if (typeof s === 'string' && s !== '') s = parseFloat(s);
    return (typeof s === 'number' && isFinite(s) && s > 0) ? Math.round(s * 100) / 100 : d;
  }
  function wrap(kind, key, vb, sw, opts, inner, fallback, defSize) {
    opts = opts || {};
    var size = sizeOf(opts, defSize);
    var cls = 'kp-art kp-art-' + kind + ' kp-' + kind + '-' + (fallback ? 'unknown' : key) + (fallback ? ' kp-art-fallback' : '');
    if (opts.className) cls += ' ' + String(opts.className).replace(/[^\w\s-]/g, '');
    var t = opts.title != null && opts.title !== '' ? String(opts.title) : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vb + ' ' + vb + '" width="' + size + '" height="' + size + '"' +
      ' class="' + cls + '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"' +
      (t ? ' role="img"' : ' aria-hidden="true" focusable="false"') + '>' +
      (t ? '<title>' + esc(t) + '</title>' : '') + inner + '</svg>';
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------------------------------------------------------------- story sets
  // A story can ship its own art file that calls
  //   __KeepersArt.add('<story id>', { portraits: { id: function (mood, kit) { return '<path…/>…'; } },
  //                                     items: { key: function (kit) { return '…'; } } })
  // drawn on the same 64 / 32 grids with the same kit. portrait(id, { set }) and
  // item(key, { set }) look in that set first, then in the shared art.
  var SETS = {};
  var KIT = {
    P: P, C: C, E: E, R: R, D: D, G: G, A: A, AC: AC, thin: thin, r2: r2, ringD: ringD, starPts: starPts,
    hatchEllipse: hatchEllipse, cableD: cableD, curlsD: curlsD, jigsawD: jigsawD,
    jaw: jaw, ears: ears, neck: neck, face: face, mouth: mouth, HAND64_D: HAND64_D, GLOVE_D: GLOVE_D
  };
  function add(set, defs) {
    var k = norm(set);
    var s = SETS[k] = SETS[k] || { portraits: {}, items: {} };
    ['portraits', 'items'].forEach(function (kind) {
      var src = defs && defs[kind];
      if (src) Object.keys(src).forEach(function (id) { if (typeof src[id] === 'function') s[kind][norm(id)] = src[id]; });
    });
    return api;
  }
  function fromSet(kind, set, k) {
    var s = set != null && SETS[norm(set)];
    return s && has(s[kind], k) ? s[kind][k] : null;
  }
  function hasPortrait(id, set) { var k = norm(id); return !!fromSet('portraits', set, k) || has(PORTRAITS, k); }
  function hasItem(key, set) { var k = norm(key); return !!fromSet('items', set, k) || has(ITEMS, k); }

  function portrait(id, opts) {
    opts = opts || {};
    var k = norm(id), mood = norm(opts.mood);
    mood = MOOD_ALIAS[mood] || mood;
    if (!MOODS[mood]) mood = 'neutral';
    var own = fromSet('portraits', opts.set, k);
    if (own) return wrap('portrait', k, 64, 1.6, opts, own(mood, KIT), false, 64);
    var fb = !has(PORTRAITS, k);
    return wrap('portrait', k, 64, 1.6, opts, fb ? portraitFallback() : PORTRAITS[k](mood), fb, 64);
  }
  function item(key, opts) {
    opts = opts || {};
    var k = norm(key), own = fromSet('items', opts.set, k);
    if (own) return wrap('item', k, 32, 1.5, opts, own(KIT, opts), false, 32);
    var fb = !has(ITEMS, k);
    return wrap('item', k, 32, 1.5, opts, fb ? itemFallback() : ITEMS[k](IC[k]), fb, 32);
  }
  function icon(name, opts) {
    var k = norm(name), fb = !has(ICONS, k);
    return wrap('icon', k, 24, 1.5, opts, fb ? iconFallback() : ICONS[k](), fb, 18);
  }

  var api = {
    portrait: portrait,
    item: item,
    icon: icon,
    portraits: Object.keys(PORTRAITS),
    items: Object.keys(ITEMS),
    icons: Object.keys(ICONS),
    add: add,
    kit: KIT,
    hasPortrait: hasPortrait,
    hasItem: hasItem,
    sets: function () { return Object.keys(SETS); },
    setKeys: function (set) { var s = SETS[norm(set)]; return s ? { portraits: Object.keys(s.portraits), items: Object.keys(s.items) } : null; }
  };
  root.__KeepersArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined' && module.exports) module.exports = (typeof window !== 'undefined' ? window : globalThis).__KeepersArt;
