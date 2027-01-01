/* Art for “Ring for No One Living” (story id 'knell').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('knell', { portraits: {…}, items: {…} }).
 * Same conventions as the shared art: portraits on a 64 grid (stroke 1.6, four moods via
 * kit.face), items on a 32 grid (stroke 1.5), strokes in currentColor, at most one pastel
 * accent per picture. Node-safe: in node it loads keepers-art.js itself.
 * The people who come back from other stories (dorcas, tansy, tobit, amos, tova, halvard,
 * dagny, eskil) are copied here unchanged, because their own art files aren't loaded with this one. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  if (!Art || !Art.add) return;

  var k = Art.kit;
  var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin, r2 = k.r2;
  var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;

  // one pastel accent per character
  var COL = {
    dorcas: '#dcc29c', tobit: '#e3b07c', tansy: '#f3cf6b', amos: '#e7a9a2',
    halvard: '#9fb8d6', tova: '#f3d77a', dagny: '#cdb8e0', eskil: '#dfe6ee',
    garrow: '#e9c77a', kit: '#ec8e8e', hale: '#f0d67a', strake: '#b9cfa6', loam: '#f3cf6b',
    krist: '#b8c8dc', oldtansy: '#f3cf6b', ringers: '#e6a3a3', bellface: '#a9cdb0', three: '#f5d98a'
  };

  // ------------------------------------------------------------ small helpers
  // the same right-hand brow the face kit would draw (the sitter's left), split in two by a scar
  function browPts(m, rx, by, bw) {
    var b = by + (m === 'smile' ? -0.5 : 0);
    if (m === 'worried') return [[rx - bw, b - 1.1], [rx + 0.2, b + 0.2], [rx + bw, b + 0.4]];
    if (m === 'sad') return [[rx - bw, b - 0.6], [rx, b + 0.1], [rx + bw, b + 0.9]];
    return [[rx - bw, b + 0.05], [rx, b - 0.8], [rx + bw, b + 0.35]];
  }
  function qSplit(p, t0, t1) {
    function at(t) { var u = 1 - t; return [u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]]; }
    function ctl(a, b) { // control point of the sub-curve a..b
      var u = 1 - a; var c0 = [u * p[0][0] + a * p[1][0], u * p[0][1] + a * p[1][1]], c1 = [u * p[1][0] + a * p[2][0], u * p[1][1] + a * p[2][1]];
      var s = (b - a) / (1 - a); return [c0[0] + (c1[0] - c0[0]) * s, c0[1] + (c1[1] - c0[1]) * s];
    }
    var A0 = at(t0), A1 = at(t1);
    return [A0, ctl(t0, t1), A1];
  }
  function seg(q) { return 'M' + r2(q[0][0]) + ' ' + r2(q[0][1]) + 'Q' + r2(q[1][0]) + ' ' + r2(q[1][1]) + ' ' + r2(q[2][0]) + ' ' + r2(q[2][1]); }
  // the split brow and the scar through it: Kit, Mr. Hale and old Kristoffer all carry it
  function scarBrow(m, rx, by, bw, sw) {
    var p = browPts(m, rx, by, bw);
    var a = qSplit(p, 0, 0.44), b = qSplit(p, 0.62, 1);
    var gx = (a[2][0] + b[0][0]) / 2, gy = (a[2][1] + b[0][1]) / 2;
    return P(seg(a) + seg(b), { sw: sw || 1.3 }) +
      thin('M' + r2(gx + 0.9) + ' ' + r2(gy - 2) + 'L' + r2(gx - 0.5) + ' ' + r2(gy + 1.7), 0.9);
  }
  // a small face for the group marks: dot eyes, brows when troubled, a mouth for the mood
  function mini(m, x, y, s) {
    s = s || 1;
    var dx = 1.9 * s, out = '';
    if (m === 'smile') out += thin('M' + r2(x - dx - 0.8 * s) + ' ' + r2(y + 0.3 * s) + 'q' + r2(0.8 * s) + ' ' + r2(-1 * s) + ' ' + r2(1.6 * s) + ' 0M' + r2(x + dx - 0.8 * s) + ' ' + r2(y + 0.3 * s) + 'q' + r2(0.8 * s) + ' ' + r2(-1 * s) + ' ' + r2(1.6 * s) + ' 0', 1.1);
    else out += D(x - dx, y, 0.8 * s) + D(x + dx, y, 0.8 * s);
    if (m === 'worried') out += thin('M' + r2(x - dx - 1 * s) + ' ' + r2(y - 1.5 * s) + 'L' + r2(x - dx + 1 * s) + ' ' + r2(y - 2.3 * s) + 'M' + r2(x + dx + 1 * s) + ' ' + r2(y - 1.5 * s) + 'L' + r2(x + dx - 1 * s) + ' ' + r2(y - 2.3 * s), 0.9);
    if (m === 'sad') out += thin('M' + r2(x - dx - 1 * s) + ' ' + r2(y - 1.4 * s) + 'L' + r2(x - dx + 1 * s) + ' ' + r2(y - 2.2 * s) + 'M' + r2(x + dx + 1 * s) + ' ' + r2(y - 1.4 * s) + 'L' + r2(x + dx - 1 * s) + ' ' + r2(y - 2.2 * s), 0.9);
    var my = y + 2.9 * s, w = 1.3 * s, d;
    if (m === 'smile') d = 'M' + r2(x - w - 0.3) + ' ' + r2(my - 0.3) + 'Q' + r2(x) + ' ' + r2(my + 1.8 * s) + ' ' + r2(x + w + 0.3) + ' ' + r2(my - 0.3);
    else if (m === 'sad') d = 'M' + r2(x - w) + ' ' + r2(my + 0.7 * s) + 'Q' + r2(x) + ' ' + r2(my - 0.8 * s) + ' ' + r2(x + w) + ' ' + r2(my + 0.7 * s);
    else if (m === 'worried') d = 'M' + r2(x - w) + ' ' + r2(my + 0.3) + 'Q' + r2(x - w / 2) + ' ' + r2(my - 0.6 * s) + ' ' + r2(x) + ' ' + r2(my) + 'Q' + r2(x + w / 2) + ' ' + r2(my + 0.7 * s) + ' ' + r2(x + w) + ' ' + r2(my);
    else d = 'M' + r2(x - w) + ' ' + r2(my) + 'H' + r2(x + w);
    return out + P(d, { sw: 1.1 });
  }
  // a carrier's flat cap, worn a little to one side (Kit at fourteen; Kristoffer at ninety-five)
  function flatCap(dy) {
    dy = dy || 0;
    function y(v) { return r2(v + dy); }
    return P('M20.6 ' + y(23.6) + 'C19.8 ' + y(19.4) + ' 22.6 ' + y(16.2) + ' 28 ' + y(15.4) + 'C34 ' + y(14.4) + ' 41.8 ' + y(14.8) + ' 45 ' + y(17.8) + 'C46.6 ' + y(19.4) + ' 46.2 ' + y(21.6) + ' 44.2 ' + y(22.8)) +
      P('M19.6 ' + y(23.8) + 'C25.4 ' + y(21.8) + ' 37 ' + y(21.6) + ' 44.8 ' + y(23) + 'C46.2 ' + y(23.8) + ' 45.8 ' + y(25.8) + ' 44 ' + y(26) + 'C37 ' + y(25.4) + ' 27 ' + y(25.6) + ' 21 ' + y(26.4) + 'C19.4 ' + y(26.4) + ' 18.8 ' + y(24.6) + ' 19.6 ' + y(23.8) + 'Z') +
      thin('M25 ' + y(17.2) + 'Q31 ' + y(18.2) + ' 36.6 ' + y(22), 1) + D(31.4, y(15.2), 0.9);
  }
  // a shoulder line for one small figure in a group
  function shoulders(x, y, r) {
    var t = y + r + 2.4;
    return P('M' + r2(x - 6.4) + ' 64C' + r2(x - 6.2) + ' ' + r2(t + 4) + ' ' + r2(x - 3.4) + ' ' + r2(t) + ' ' + r2(x) + ' ' + r2(t) + 'C' + r2(x + 3.4) + ' ' + r2(t) + ' ' + r2(x + 6.2) + ' ' + r2(t + 4) + ' ' + r2(x + 6.4) + ' 64');
  }

  var portraits = {
    // (copied unchanged from keepers-art-vigil.js)
    // the innkeeper: hair scraped back into a hard knot, a fringed shawl over a man's waistcoat, a horn spoon in her pocket
    dorcas: function (m) {
      var c = COL.dorcas;
      return [
        P('M21.4 26.4C20.6 18.2 25 13.8 32 13.8C39 13.8 43.4 18.2 42.6 26.4'),
        C(32, 11.4, 2.7), thin('M27.6 15.4Q32 13 36.4 15.4', 1),
        P(jaw(32, 25.4, 41.2, 10.4)), ears(32, 10.4, 28),
        face(m, { ey: 28.8, by: 25.4, my: 36.6, mw: 2.6, eyes: 'lined', nose: 'round' }),
        thin('M24.4 33.2q.6 1.4 1.8 2M39.6 33.2q-.6 1.4-1.8 2', 0.9),
        neck(32, 4.4, 40.6, 44.4),
        P('M4 64C4.8 53.4 11.8 48 24.2 45.8M60 64C59.2 53.4 52.2 48 39.8 45.8'),
        A('M8.6 52.4C13 48.4 18.4 46.6 24.2 45.8L32 55.6L39.8 45.8C45.6 46.6 51 48.4 55.4 52.4L45 60.4L32 55.6L19 60.4Z', c),
        thin('M19 60.4l-.6 2.2M22.4 59.2l-.4 2.2M41.6 59.2l.4 2.2M45 60.4l.6 2.2', 0.9),
        P('M32 55.6V64'), D(34.2, 59, 0.8), D(34.2, 62.4, 0.8),
        P('M26.4 58.6L24.6 51.2', { sw: 1.3 }), E(24.4, 50.4, 1.1, 1.6, { sw: 1.1 })
      ].join('');
    },

    // (copied unchanged from keepers-art-vigil.js)
    // the sin-eater's girl: hair hacked short, a man's jacket far too big for her, a candle held up in her lap
    tansy: function (m) {
      var c = COL.tansy;
      return [
        P('M22.8 30.6C21.6 22.6 23 15.4 32 14.6C41 15.4 42.4 22.6 41.2 30.6'),
        P('M23.8 21.8L25.6 24.2L27 22L28.6 24.6L30.4 22L32.2 24.4L34 21.8L35.8 24.2L37.4 22L39 24.4L40.2 22', { sw: 1.3 }),
        thin('M22.8 30.6l1.2 1.6l.4-2M41.2 30.6l-1.2 1.6l-.4-2', 1),
        P(jaw(32, 26.2, 39.8, 8.2)), ears(32, 8.2, 28.2, 4.2),
        face(m, { ey: 29.2, by: 26.6, my: 35.8, mw: 1.8, eyes: 'glance', nose: 'none' }),
        neck(32, 2.8, 38.6, 46),
        P('M3.4 64C4.4 54.4 10.4 49.4 22.8 47.4M60.6 64C59.6 54.4 53.6 49.4 41.2 47.4'),
        P('M22.8 47.4L28.4 58.4L26.4 64M41.2 47.4L35.6 58.4L37.6 64'),
        R(42.6, 55.4, 4.2, 8.6, 0.6),
        thin('M44.7 55.4V53.8', 1),
        A('M44.7 46.8C43 49.6 43.2 52 44.7 53.2C46.2 52 46.4 49.6 44.7 46.8Z', c, { sw: 1.2 })
      ].join('');
    },

    // (copied unchanged from keepers-art-vigil.js)
    // the eel-man: flat cap, a walnut face, gray stubble, a knotted neckerchief over a tarred smock
    tobit: function (m) {
      var c = COL.tobit;
      return [
        P('M20 22.6C20.4 16 25.6 13 32.4 13C39.4 13 44.2 16.2 44.6 21.6'),
        P('M19.2 22.6C24 21 36 20.4 46.8 22.4C47.6 23.4 46.8 24.6 45.4 24.6H20.4C19.2 24.6 18.6 23.6 19.2 22.6Z'),
        P(jaw(32, 24.6, 41.4, 10)), ears(32, 10, 27.8),
        face(m, { ey: 29.4, by: 26.8, my: 37.8, mw: 2.2, eyes: 'lined', nose: 'round' }),
        D(26.4, 39, 0.35), D(28.4, 40.2, 0.35), D(30.6, 40.8, 0.35), D(33.4, 40.8, 0.35), D(35.6, 40.2, 0.35), D(37.6, 39, 0.35), D(24.8, 37.2, 0.35), D(39.2, 37.2, 0.35),
        neck(32, 4.4, 40.8, 44.4),
        A('M25.4 44.2Q32 49.4 38.6 44.2L37.4 48.4Q32 52.2 26.6 48.4Z', c),
        P('M30.2 49.6L28.6 54.4M33.8 49.6L35.4 54.4', { sw: 1.3 }),
        P('M5 64C5.8 53.6 12.6 48.2 24.2 45.8M59 64C58.2 53.6 51.4 48.2 39.8 45.8'),
        thin('M24.4 56.4V63M27 56.8V63M37 56.8V63M39.6 56.4V63', 0.9)
      ].join('');
    },

    // (copied unchanged from keepers-art-beacon.js)
    // the principal keeper: cropped gray hair, a beard cut square like a hedge, a bruise, a blanket round his shoulders
    amos: function (m) {
      var c = COL.amos;
      return [
        P('M22.4 27C21.6 18.8 26 14.2 32 14.2C38 14.2 42.4 18.8 41.6 27'),
        thin('M25.4 17.2l.6 1.2M29 15.6l.3 1.3M32.8 15.4l0 1.3M36.6 16.2l-.4 1.3M39.6 18.2l-.6 1.1', 0.9),
        ears(32, 9.8, 27),
        P('M22.4 31.2V39.4C22.4 44.2 26.4 47 32 47C37.6 47 41.6 44.2 41.6 39.4V31.2'),
        thin('M24.6 40.6l.9.9M27.2 43.2l.7 1M36.8 43.2l-.7 1M39.4 40.6l-.9.9', 0.9),
        face(m, { ey: 28.8, by: 25.8, my: 38.6, mw: 2.1, nose: 'round', eyes: 'tired' }),
        C(37.6, 21, 1.6, { sw: 0.9, o: '.6' }),
        A('M6 64C7 55.4 13 50 22 48L32 54.2L42 48C51 50 57 55.4 58 64Z', c),
        thin('M14 54.6L18.4 64M50 54.6L45.6 64M24 50.6L26.6 64M40 50.6L37.4 64', 1)
      ].join('');
    },

    // (copied unchanged from keepers-art-numbers.js)
    // the child: two tight braids, a stub of black crayon behind one ear, a sweater too big for her
    tova: function (m) {
      var c = COL.tova;
      return [
        P('M22.8 29C22 19.4 26 14.6 32 14.6C38 14.6 42 19.4 41.2 29'),
        thin('M32 14.6C31.4 17.2 31.4 19.2 32 21', 1),
        P('M22.9 25C26.4 21.8 29.6 20.6 32 21C34.4 20.6 37.6 21.8 41.1 25', { sw: 1.3 }),
        E(21.2, 34.8, 1.8, 2.4, { sw: 1.2 }), E(21.1, 39.2, 1.7, 2.3, { sw: 1.2 }), E(21.2, 43.4, 1.5, 2.1, { sw: 1.2 }),
        E(42.8, 34.8, 1.8, 2.4, { sw: 1.2 }), E(42.9, 39.2, 1.7, 2.3, { sw: 1.2 }), E(42.8, 43.4, 1.5, 2.1, { sw: 1.2 }),
        thin('M20 46.2l1.2 1.6l1.2-1.6M41.6 46.2l1.2 1.6l1.2-1.6', 1),
        P('M41.4 23.8L46.2 18.6L47.6 19.8L42.8 25Z', { sw: 1.1 }), P('M46.2 18.6L48.2 17L47.6 19.8Z', { f: 'currentColor' }),
        P(jaw(32, 26.2, 40.6, 9.2)), ears(32, 9.2, 28.6, 4.2),
        face(m, { ey: 30.2, by: 27, my: 36.6, mw: 1.8, dx: 3.7, er: 1.35 }),
        neck(32, 2.8, 39.8, 44.4),
        A('M24.4 44C27 46.4 37 46.4 39.6 44L40 47.8C37 50.6 27 50.6 24 47.8Z', c),
        P('M24.4 44C27 46.4 37 46.4 39.6 44L40 47.8C37 50.6 27 50.6 24 47.8Z', { sw: 1.3 }),
        P('M9 64C9.6 54.4 14.6 49.6 24 47.8M55 64C54.4 54.4 49.4 49.6 40 47.8'),
        thin('M17.4 58.4V64M46.6 58.4V64', 1)
      ].join('');
    },

    // (copied unchanged from keepers-art-numbers.js)
    // the fisherman: a ribbed watch cap pulled down to his eyebrows, a salt-gray beard, oilskins
    halvard: function (m) {
      var c = COL.halvard;
      return [
        P('M21 21C20.8 14.6 25.4 10.8 32 10.8C38.6 10.8 43.2 14.6 43 21'),
        A('M20.4 20.6H43.6V25.6H20.4Z', c), P('M20.4 20.6H43.6V25.6H20.4Z', { sw: 1.3 }),
        thin('M24.2 21V25.2M28.1 21V25.2M32 21V25.2M35.9 21V25.2M39.8 21V25.2', 0.9),
        P(jaw(32, 25.6, 42.4, 10.6)), ears(32, 10.6, 28),
        face(m, { ey: 29.6, by: 27.2, my: 38.2, mw: 2.2, nose: 'round', eyes: 'tired' }),
        P('M21.6 31.6C21.8 39.8 25.6 46.6 32 46.6C38.4 46.6 42.2 39.8 42.4 31.6'),
        P('M27.4 36C29.2 34.8 30.9 35 32 35.8C33.1 35 34.8 34.8 36.6 36', { sw: 1.3 }),
        thin('M25.6 41.4l.7 1.5M29.2 43.4l.3 1.5M34.8 43.4l-.3 1.5M38.4 41.4l-.7 1.5', 0.9),
        P('M4 64C4.8 53 12 47.8 23.6 45.4M60 64C59.2 53 52 47.8 40.4 45.4'),
        P('M23.6 45.4L22.4 50.8L32 52.8L41.6 50.8L40.4 45.4'), P('M32 52.8V64'),
        D(35.6, 56.8, 0.9), D(35.6, 61.2, 0.9)
      ].join('');
    },

    // (copied unchanged from keepers-art-numbers.js)
    // the lighthouse widow: white hair in a knot, spectacles on a chain, a cardigan buttoned to the throat
    dagny: function (m) {
      var c = COL.dagny;
      return [
        C(32, 10.8, 3.6),
        thin('M27.4 9.4L36.8 12.2', 1),
        P('M22.4 27.6C21.4 18.8 25.6 14 32 14C38.4 14 42.6 18.8 41.6 27.6'),
        thin('M25 19.4C28 17.4 31 16.8 34.4 17.2M27 15.8C30.6 15.6 35.2 16.2 39 19.4', 1),
        P(jaw(32, 25, 40.6, 9.6)), ears(32, 9.6, 27.8),
        face(m, { ey: 28.4, by: 24.6, my: 36, mw: 2, eyes: 'lined' }),
        C(28, 28.4, 2.9, { sw: 1.2 }), C(36, 28.4, 2.9, { sw: 1.2 }), thin('M30.9 28.4H33.1', 1.1),
        thin('M25.1 28.8C23.6 34.4 23.2 40 25.4 44.6M38.9 28.8C40.4 34.4 40.8 40 38.6 44.6', 0.8),
        neck(32, 3.2, 39.4, 46.4),
        P('M6 64C6.8 53.6 13.6 48.4 24.6 46.2M58 64C57.2 53.6 50.4 48.4 39.4 46.2'),
        P('M24.6 46.2C27.6 48.8 36.4 48.8 39.4 46.2'), P('M32 48.6V64'),
        AC(34.6, 52, 1.2, c, { sw: 1 }), AC(34.6, 56.4, 1.2, c, { sw: 1 }), AC(34.6, 60.8, 1.2, c, { sw: 1 })
      ].join('');
    },

    // (copied unchanged from keepers-art-numbers.js)
    // the priest: a long face, gray hair gone back from a high forehead, stubble, a collar and forty buttons
    eskil: function (m) {
      var c = COL.eskil;
      return [
        P('M22.6 27.4C22 22 22.8 18.2 25.4 16.2'), P('M41.4 27.4C42 22 41.2 18.2 38.6 16.2'),
        thin('M25.4 16.2C28.6 13.8 35.4 13.8 38.6 16.2', 1.1),
        thin('M28.2 20.4Q32 19.6 35.8 20.4', 0.8),
        P(jaw(32, 23.8, 42.8, 9.4)), ears(32, 9.4, 27.6),
        face(m, { ey: 28.6, by: 25.2, my: 37.6, mw: 2.2, eyes: 'tired' }),
        D(27.4, 39.8, 0.35), D(29, 41, 0.35), D(31, 41.6, 0.35), D(33, 41.6, 0.35), D(35, 41, 0.35), D(36.6, 39.8, 0.35),
        neck(32, 3, 41.2, 44.8),
        P('M7 64C8 54.6 14.4 49.6 25 47.4M57 64C56 54.6 49.6 49.6 39 47.4'),
        P('M25 47.4V44.6C29 46 35 46 39 44.6V47.4'),
        A('M30.4 45.4H33.6V48.8H30.4Z', c), P('M30.4 45.4H33.6V48.8H30.4Z', { sw: 1.1 }),
        D(32, 52.4, 0.8), D(32, 56.2, 0.8), D(32, 60, 0.8)
      ].join('');
    },

    // the dealer in old metals: round and comfortable, a bowler hat, a kind face, a watch chain across the waistcoat
    kn_garrow: function (m) {
      var c = COL.garrow;
      return [
        P('M21.8 21.6C21.4 13.6 25.8 9.4 32 9.4C38.2 9.4 42.6 13.6 42.2 21.6'),
        thin('M21.8 18.6Q32 20.4 42.2 18.6', 1.1),
        P('M15.4 23C17.8 20.4 24 19.8 32 19.8C40 19.8 46.2 20.4 48.6 23C47.2 24.6 44.8 24.4 43 23.4C37.4 22.4 26.6 22.4 21 23.4C19.2 24.4 16.8 24.6 15.4 23Z'),
        P(jaw(32, 24.2, 43.6, 12)), ears(32, 12, 26.6, 5),
        face(m, { ey: 28.8, by: 25.8, my: 37.4, mw: 2.6, eyes: 'lined', nose: 'round', cheer: true }),
        thin('M22.6 33q1 2 2.8 2.4M41.4 33q-1 2-2.8 2.4', 0.9),
        thin('M27.4 45.2Q32 47.2 36.6 45.2', 1),
        P('M1.6 64C2.6 52 10.6 46.6 24.8 45.4M62.4 64C61.4 52 53.4 46.6 39.2 45.4'),
        P('M24.8 45.4L27.4 50.4L32 47.8L36.6 50.4L39.2 45.4', { sw: 1.3 }),
        P('M27.4 50.4L29.2 64M36.6 50.4L34.8 64'),
        D(32, 52.4, 0.9), D(32, 56.6, 0.9), D(32, 60.8, 0.9),
        thin('M32 56.6Q34.6 60.4 37.4 58', 0.9),
        AC(37.6, 60, 1.7, c, { sw: 1.1 })
      ].join('');
    },

    // the carrier’s boy: a flat cap askew, ears that stick out, a muffler, the left eyebrow split and still bleeding
    kn_kit: function (m) {
      var c = COL.kit;
      return [
        flatCap(0),
        thin('M23.2 26.8l.7 2.4M40.6 26.6l-.6 2.2', 1),
        P(jaw(32, 26.6, 40.8, 8.8)), ears(32, 8.8, 28.4, 5.6),
        face(m, { ey: 30.6, by: 27.6, my: 37, mw: 1.8, er: 1.2, skipRB: true }),
        scarBrow(m, 36, 27.6, 1.9),
        thin('M37.8 28.2Q38.8 28.6 39 29.6', 0.9),
        A('M39 29.4c-.7 1.3-1 2.2-1 2.9a1 1 0 0 0 2 0c0-.7-.3-1.6-1-2.9Z', c, { sw: 0.9 }),
        neck(32, 2.8, 39.4, 43.4),
        P('M24.4 42.4C28 45.4 36 45.4 39.6 42.4L40.2 46.4C36.6 49.6 27.4 49.6 23.8 46.4Z', { sw: 1.4 }),
        thin('M27.4 44.2L27 48.4M32 45V49.2M36.6 44.2L37 48.4', 0.9),
        P('M35 48.6L37.6 58.4L41 57.4L38.8 48.2', { sw: 1.3 }),
        thin('M37.6 58.4l-.2 1.6M39.3 57.9l.1 1.6M41 57.4l.4 1.5', 0.9),
        P('M8.4 64C9.2 55 14 50.2 23.8 48M55.6 64C54.8 55 50 50.2 40.2 48'),
        thin('M28.6 49.6L29.6 64', 1), D(31.6, 56, 0.8), D(31.8, 61, 0.8)
      ].join('');
    },

    // the tender’s boatswain: a sou’wester tied under the chin, oilskins, a weathered face, a scar through the left eyebrow
    kn_hale: function (m) {
      var c = COL.hale;
      return [
        A('M23 23.6C22.6 17.2 26.6 13.6 32 13.6C37.4 13.6 41.4 17.2 41 23.6C35 22.8 29 22.8 23 23.6Z', c),
        thin('M32 13.6V22.6', 0.9),
        P('M20.2 24.4C25.4 22.6 38.6 22.6 43.8 24.4'),
        A('M20.2 24.4C17.2 25.6 14.6 29 13.2 34C16.4 34.4 19.2 32.8 21.4 29.6C21.2 27.6 20.8 25.8 20.2 24.4ZM43.8 24.4C46.8 25.6 49.4 29 50.8 34C47.6 34.4 44.8 32.8 42.6 29.6C42.8 27.6 43.2 25.8 43.8 24.4Z', c),
        P(jaw(32, 26.4, 42.8, 10)),
        thin('M21.4 29.6C21.8 36.4 24.6 42.2 29 44.8M42.6 29.6C42.2 36.4 39.4 42.2 35 44.8', 0.9),
        face(m, { ey: 30.6, by: 27.8, my: 38.4, mw: 2.2, eyes: 'lined', skipRB: true }),
        scarBrow(m, 36, 27.8, 1.9),
        thin('M25.2 34.6q.6 1.8 1.8 2.6M38.8 34.6q-.6 1.8-1.8 2.6', 0.9),
        D(28.6, 41.2, 0.35), D(30.8, 41.9, 0.35), D(33.2, 41.9, 0.35), D(35.4, 41.2, 0.35),
        neck(32, 4, 42.4, 45.2),
        A('M4 64C4.8 53.6 11.8 48.2 22.4 46.2C25.4 44.6 27.6 44.8 28 45.6L32 51.6L36 45.6C36.4 44.8 38.6 44.6 41.6 46.2C52.2 48.2 59.2 53.6 60 64Z', c),
        P('M32 51.6V64'), thin('M34.4 55H36.8M34.4 59.6H36.8', 1.3),
        thin('M14.6 54.4L16 64M49.4 54.4L48 64', 1)
      ].join('');
    },

    // the antiquary of bells: wisps of hair flying off a bald crown, spectacles on a cord, a wound scarf, a reading glass
    kn_strake: function (m) {
      var c = COL.strake;
      return [
        P('M22.6 26.6C21.8 18.4 26 13.6 32 13.6C38 13.6 42.2 18.4 41.4 26.6'),
        thin('M29.6 13.9C28.6 11.4 29.6 9.4 31.8 8.8M33.2 13.7C33.8 11.2 35.8 10.2 38 10.8M22.8 22C20.8 21.4 19.8 19.4 20.4 17.4M41.2 22C43.2 21.4 44.2 19.4 43.6 17.4M22.4 25.2C20.6 25.4 19.4 24.4 19.2 23', 1),
        P(jaw(32, 25.2, 42.6, 9.4)), ears(32, 9.4, 28),
        face(m, { ey: 29.6, by: 25.8, my: 38.6, mw: 2, eyes: 'tired' }),
        C(28, 29.6, 2.7, { sw: 1.1 }), C(36, 29.6, 2.7, { sw: 1.1 }), thin('M30.7 29.4Q32 28.6 33.3 29.4', 1),
        thin('M25.3 29.8C22.8 35.6 23.2 41.6 25.6 46.2M38.7 29.8C41.2 35.6 40.8 41.6 38.4 46.2', 0.8),
        neck(32, 3, 41.6, 44),
        A('M23.4 43.2C27.2 46.4 36.8 46.4 40.6 43.2L41.4 47.6C37 51.2 27 51.2 22.6 47.6Z', c),
        A('M25.6 49.8L23.6 60.2L27.4 61L28.8 50.6Z', c, { sw: 1.3 }),
        thin('M23.6 60.2l-.4 1.8M25.5 60.6l-.2 1.8M27.4 61l.1 1.8', 0.9),
        P('M7 64C7.8 55 13.6 50.4 22.8 48.4M57 64C56.2 55 50.4 50.4 41.2 48.4'),
        C(45.4, 52.4, 4.8, { sw: 1.5 }), thin('M42.6 50.6Q43.6 48.8 45.6 48.6', 1),
        P('M48.6 56L53 63', { sw: 2.4 })
      ].join('');
    },

    // the Inspector of Accounts: the same face grown up, gray hair cropped short, reading glasses, a man’s jacket, a black cord at the neck
    kn_loam: function (m) {
      var c = COL.loam;
      return [
        P('M22.4 29.6C21.2 21.6 23.4 14.4 32 13.8C40.6 14.4 42.8 21.6 41.6 29.6'),
        P('M24.4 21.6L26 23.6L27.6 21.8L29.4 23.8L31.2 21.8L33 23.6L34.8 21.6L36.6 23.6L38.2 21.8L39.6 23.4', { sw: 1.2 }),
        thin('M26.4 16.8Q29.4 15.2 32.4 15.4M34.2 15.8Q37.4 16.2 39.2 18.4', 0.9),
        P(jaw(32, 26.4, 41, 8.6)), ears(32, 8.6, 28.2, 4.4),
        face(m, { ey: 29.4, by: 26.6, my: 37, mw: 1.9, eyes: 'glance' }),
        P('M25.2 31.4H30.6Q30.2 34.4 27.9 34.4Q25.6 34.4 25.2 31.4ZM33.4 31.4H38.8Q38.4 34.4 36.1 34.4Q33.8 34.4 33.4 31.4Z', { sw: 1.1 }),
        thin('M30.6 31.6Q32 31 33.4 31.6M25.2 31.4L23.4 30.4M38.8 31.4L40.6 30.4', 0.9),
        neck(32, 3, 39.8, 46),
        thin('M29 41.8C29.4 46.4 30.4 49.6 32 51.6C33.6 49.6 34.6 46.4 35 41.8', 1.1),
        P('M27.6 46.6L30 51.8M36.4 46.6L34 51.8', { sw: 1.2 }),
        P('M3.4 64C4.4 54.4 10.4 49.4 22.8 47.4M60.6 64C59.6 54.4 53.6 49.4 41.2 47.4'),
        P('M22.8 47.4L28.4 58.4L26.4 64M41.2 47.4L35.6 58.4L37.6 64'),
        A('M41.6 53.8L48.8 51.4L50.8 57.8L43.6 60.2Z', c, { sw: 1.2 }), thin('M42.6 57L49.8 54.6', 0.9),
        thin('M40.6 58.6H51.4', 1)
      ].join('');
    },

    // ninety-five: the cap still on, a face like a walnut, big old ears, the scar through the left eyebrow again
    kn_krist: function (m) {
      var c = COL.krist;
      return [
        flatCap(0.2),
        P(jaw(32, 26.8, 41.8, 9)), ears(32, 9, 28.2, 6.2),
        face(m, { ey: 30.8, by: 27.8, my: 38.8, mw: 1.7, eyes: 'lined', skipRB: true }),
        scarBrow(m, 36, 27.8, 1.9),
        thin('M25.2 33q.4 2.6 1.8 4M38.8 33q-.4 2.6-1.8 4M28.6 35.6q-1.2 1.8-.6 3.6M35.4 35.6q1.2 1.8.6 3.6M29.8 41.4q2.2.8 4.4 0', 0.9),
        thin('M24.4 29.4q1.8-.8 3.2-.4M23.6 38.4q.8 1.4 2 2.2M40.4 38.4q-.8 1.4-2 2.2', 0.8),
        neck(32, 3.2, 40.8, 45.4), thin('M30.6 42.2V45M33.4 42.2V45', 0.8),
        A('M23.8 44.6C27.4 47.6 36.6 47.6 40.2 44.6L41 48.6C37 51.8 27 51.8 23 48.6Z', c),
        thin('M27.2 46.6L26.8 50.4M32 47.4V51.2M36.8 46.6L37.2 50.4', 0.9),
        P('M7.4 64C8.4 56.4 13.4 51.6 22.8 49.6M56.6 64C55.6 56.4 50.6 51.6 41.2 49.6'),
        thin('M28.8 51.6L29.6 64M35.2 51.6L34.4 64', 1)
      ].join('');
    },

    // ninety-three: the same face again, white hair cropped, very bright eyes, a man’s jacket over a nightgown, the black cord
    kn_oldtansy: function (m) {
      var c = COL.oldtansy;
      return [
        P('M22.8 29C21.8 21.2 24 14.8 32 14.2C40 14.8 42.2 21.2 41.2 29'),
        P('M24.2 21.6q.9 2.2 1.9 .2q1 2.2 2 .2q1 2.2 2 .2q1 2.2 2 .2q1 2.2 2 .2q1 2.2 2 .2q1 2.2 2 .2q.9 2 1.8 0', { sw: 1.2 }),
        thin('M22.8 29l1.2 1.4l.4-1.8M41.2 29l-1.2 1.4l-.4-1.8M27.4 16.8Q30.2 15.6 32.8 16M34.6 16.2Q37 16.8 38.6 18.6', 0.9),
        P(jaw(32, 26.4, 40.4, 8.2)), ears(32, 8.2, 28.2, 4.8),
        face(m, { ey: 29.4, by: 26.6, my: 37, mw: 1.7, eyes: 'glance' }),
        thin('M24.6 29.6l-1.1.3M24.8 31.2l-1 .8M39.4 29.6l1.1.3M39.2 31.2l1 .8M27.6 34.6q-1 1.6-.6 3.4M36.4 34.6q1 1.6.6 3.4M30.4 40.2q1.6.6 3.2 0', 0.8),
        neck(32, 2.8, 39.4, 45.6), thin('M30.6 41.6V44.4M33.4 41.6V44.4', 0.8),
        thin('M29.4 43C29.8 47 30.6 50 32 52C33.4 50 34.2 47 34.6 43', 1.1),
        thin('M25.4 46q1.1 1.6 2.2 0q1.1 1.6 2.2 0q1.1 1.6 2.2 0q1.1 1.6 2.2 0q1.1 1.6 2.2 0q1.1 1.6 2.2 0', 1),
        P('M3.4 64C4.4 54.4 10.4 49.4 22.8 47.4M60.6 64C59.6 54.4 53.6 49.4 41.2 47.4'),
        P('M22.8 47.4L28.4 58.4L26.4 64M41.2 47.4L35.6 58.4L37.6 64'),
        R(42.6, 55.4, 4.2, 8.6, 0.6),
        thin('M44.7 55.4V53.8', 1),
        A('M44.7 46.8C43 49.6 43.2 52 44.7 53.2C46.2 52 46.4 49.6 44.7 46.8Z', c, { sw: 1.2 })
      ].join('');
    },

    // the thirteen ringers of St. Hask’s, as one mark: four heads in a row under one rope, the striped sally above them
    kn_ringers: function (m) {
      var c = COL.ringers;
      var heads = [[11, 46, 5], [25, 42.4, 5.2], [39, 42.4, 5.2], [53, 46, 5]], out = [];
      out.push(P('M28.4 9.6C28.4 4.8 35.6 4.8 35.6 9.6C35.6 11.6 36.8 12.8 38.6 13.6H25.4C27.2 12.8 28.4 11.6 28.4 9.6Z'), D(32, 14.8, 1));
      out.push(P('M32 15.6V17.6'));
      out.push(A('M29.6 19.6C29.6 17.6 34.4 17.6 34.4 19.6V28.4C34.4 30.4 29.6 30.4 29.6 28.4Z', c, { sw: 1.3 }));
      out.push(thin('M29.6 22.4L34.4 21.2M29.6 25.6L34.4 24.4M29.6 28.6L34.4 27.6', 0.9));
      out.push(P('M32 30V34.6Q32 36.6 30.4 37'));
      heads.forEach(function (h) { out.push(C(h[0], h[1], h[2]), mini(m, h[0], h[1] - 0.4, 0.95), shoulders(h[0], h[1], h[2])); });
      return out.join('');
    },

    // “nobody”: a bell seen from the front, with the faintest face in its waist
    kn_bellface: function (m) {
      var c = COL.bellface;
      return [
        P('M28.4 10.2C28.4 5.8 35.6 5.8 35.6 10.2', { sw: 1.5 }),
        A('M21.4 17.4C21.4 12.2 25.8 10 32 10C38.2 10 42.6 12.2 42.6 17.4C42.6 29 44 37 48.6 42.8C50.6 45.4 53 47 54.6 48.8C51.4 52.4 42.6 54.2 32 54.2C21.4 54.2 12.6 52.4 9.4 48.8C11 47 13.4 45.4 15.4 42.8C20 37 21.4 29 21.4 17.4Z', c),
        thin('M21.6 19.4Q32 21.4 42.4 19.4M13.6 46Q32 50.8 50.4 46', 1),
        face(m, { ey: 30, by: 26.8, my: 38.8, mw: 2.2, dx: 4.6, eyes: 'tired', nose: 'none', browW: 1.2 }),
        C(32, 58.4, 2.6)
      ].join('');
    },

    // “the three of us”: three heads in three lamps, a listening line between them
    kn_three: function (m) {
      var c = COL.three;
      var lamps = [[13, 22], [32, 16], [51, 22]], out = [];
      out.push(P('M13 17.6Q32 -2 51 17.6', { sw: 1, dash: '1.2 2.4' }));
      lamps.forEach(function (l, i) {
        var x = l[0], y = l[1];
        out.push(C(x, y, 1.5, { sw: 1.3 }), P('M' + r2(x - 5.2) + ' ' + r2(y + 6.4) + 'Q' + x + ' ' + r2(y + 0.6) + ' ' + r2(x + 5.2) + ' ' + r2(y + 6.4) + 'Z'));
        var glass = 'M' + r2(x - 6.6) + ' ' + r2(y + 9.4) + 'Q' + r2(x - 6.6) + ' ' + r2(y + 6.4) + ' ' + r2(x - 3.6) + ' ' + r2(y + 6.4) + 'H' + r2(x + 3.6) + 'Q' + r2(x + 6.6) + ' ' + r2(y + 6.4) + ' ' + r2(x + 6.6) + ' ' + r2(y + 9.4) + 'V' + r2(y + 23.4) + 'H' + r2(x - 6.6) + 'Z';
        out.push(i === 1 ? A(glass, c) : P(glass));
        out.push(C(x, y + 13.6, 3.6, { sw: 1.3 }), mini(m, x, y + 13.2, 0.72));
        out.push(P('M' + r2(x - 4.8) + ' ' + r2(y + 23.4) + 'Q' + r2(x - 4.4) + ' ' + r2(y + 18.6) + ' ' + x + ' ' + r2(y + 18.6) + 'Q' + r2(x + 4.4) + ' ' + r2(y + 18.6) + ' ' + r2(x + 4.8) + ' ' + r2(y + 23.4), { sw: 1.3 }));
        out.push(P('M' + r2(x - 7.8) + ' ' + r2(y + 23.4) + 'H' + r2(x + 7.8) + 'V' + r2(y + 26.2) + 'H' + r2(x - 7.8) + 'Z'));
      });
      out.push(thin('M4 56.4H60', 1), thin('M10 60.4H22M28 60.4H36M42 60.4H54', 0.9));
      return out.join('');
    }
  };

  var items = {
    // the founder’s chip: a curl of bronze cut from the lip, the size of a crown piece, bright along the cut
    kn_chip: function () {
      return A('M5.4 19.6C5.4 11.8 11.2 6.4 18.6 6.4C22.6 6.4 25.8 8 27.4 10.6L22.6 14C21.6 12.4 20.2 11.6 18.6 11.6C14 11.6 10.8 15 10.8 19.6C10.8 21.6 11.2 23.2 12 24.6L7 26.2C6 24.4 5.4 22.2 5.4 19.6Z', '#d9b673') +
        thin('M8.2 20.2C8.2 14.2 12.6 9.2 18.6 9', 0.9) + P('M22.6 14L27.4 10.6M12 24.6L7 26.2', { sw: 2.1 }) +
        thin('M21.8 6.8l1.4-2.2M25.2 8.2l1.8-1.6M4.4 23.8l-2 .8', 1);
    },
    // the clerk’s pocket-book: black covers, an elastic band, a pencil down the spine
    kn_book: function () {
      return R(7.6, 4.6, 14.6, 22.8, 1.6, { f: 'currentColor', fo: '.14' }) + P('M10.4 4.6V27.4') + thin('M18.8 4.6V27.4', 1.3) +
        A('M24.6 3.6L26.6 3.6L26.6 25.6L25.6 28.2L24.6 25.6Z', '#f1d27a', { sw: 1.2 }) + thin('M24.6 6.4H26.6', 1) +
        thin('M12.8 11H16.8M12.8 14H16', 1);
    },
    // the weir book: a penny exercise book with a label, ruled by somebody who owns no ruler, tally marks on it
    kn_weirbook: function () {
      return A('M6.4 4.4H25.6V27.6H6.4Z', '#bcd2e4') + thin('M8.6 4.4V27.6', 1) +
        R(11.2, 8.4, 11.4, 6.2, 0.8, { sw: 1.1 }) + thin('M13.2 11.6H20.6', 0.9) +
        thin('M12 19.2L21.8 18.8M12 22.6L21.4 23M12 25.4L19 25.2', 0.9) + thin('M22.4 27.6L25.6 24.4', 1);
    },
    // the can of tea, pulled into one of Dorcas’s stockings: the lid showing, ribbed wool, the empty foot flopped over
    kn_can: function () {
      return E(14, 6.6, 6.4, 1.8) + P('M7.6 6.6V8.8M20.4 6.6V8.8') +
        A('M7 8.8H21V21.6C23.6 22.4 26.6 23.4 27.4 25.6C28 27.8 26 29.2 23.6 28.8C20.2 28.2 17.6 27.6 14 27.6C9.4 27.6 7 26.2 7 24.4Z', '#e9b8aa') +
        thin('M7 10.8Q14 12.8 21 10.8', 1.2) + thin('M10 13.6V25.4M12.8 13.8V26.2M15.6 13.8V26.4M18.4 13.6V25.6', 0.8) +
        thin('M21 21.6C20 23 19.8 25 20.4 27.8', 0.9) +
        thin('M12 3.8q-1.2-1.4 0-2.8M16 3.6q1.2-1.4 0-2.8', 1);
    },
    // a worn St. Christopher on a snapped cord: the saint wading, a child on his back
    kn_medal: function () {
      return P('M13.6 9.4C11.6 7 11 4.4 12.2 2.6M18.4 9.4C20.4 7 21.6 5 21 3', { sw: 1.1 }) + thin('M12.2 2.6l-1-.8M12.2 2.6l.2-1.2M21 3l1.2-.6M21 3l-.4-1.2', 0.8) +
        C(16, 10.2, 1.4, { sw: 1.1 }) +
        AC(16, 19.6, 8.2, '#d5dae0') + C(16, 19.6, 6.4, { sw: 0.9, dash: '.6 1.4' }) +
        C(15.4, 15.8, 1.2, { sw: 1 }) + C(17.6, 14.6, 0.8, { sw: 0.9 }) +
        thin('M15.4 17V21.6M13.6 18.6L17.2 18M12.4 15.4L13.2 24.4M11.6 22.6Q16 21 20.6 22.6', 1);
    },
    // Mr. Garrow’s day-book: fat, easy, well-fed, held shut with a strap
    kn_daybook: function () {
      return A('M6.6 6.4C6.6 5.4 7.4 4.6 8.4 4.6H23.4V26.6H8.4C7.4 26.6 6.6 25.8 6.6 24.8Z', '#c9a27e') +
        P('M9.8 4.6V26.6') + thin('M23.4 6.2H25.6V28.2H8.6V26.6M25.6 7.8H27V27', 1) +
        P('M6 15.2H23.4', { sw: 2.2 }) + R(18.6, 13.4, 3.6, 3.6, 0.4, { sw: 1.1 }) +
        thin('M13 9.2H20.4M14 21.6H19.4', 0.9);
    },
    // a fine gray shawl, folded in a triangle, a blue border knitted in along the bottom: waves, and crosses over them
    kn_shawl: function () {
      return P('M2.6 9.4H29.4L16 27.6Z') +
        A('M7.2 15.6H24.8L22.4 18.8H9.6Z', '#a9c4e6', { sw: 1.1 }) +
        thin('M8.4 17.2q1 -1.2 2 0q1 1.2 2 0q1 -1.2 2 0q1 1.2 2 0q1 -1.2 2 0q1 1.2 2 0q1 -1.2 2 0', 0.8) +
        thin('M9.6 12.2l1.4 1.4M11 12.2l-1.4 1.4M13.2 12.2l1.4 1.4M14.6 12.2l-1.4 1.4M19.4 12.2l1.4 1.4M20.8 12.2l-1.4 1.4', 0.8) +
        thin('M14 28.6l-.4 2M16 28.8V31M18 28.6l.4 2M3.6 10.6l-1.8 1.4M28.4 10.6l1.8 1.4', 0.9);
    },
    // the bell’s tongue: a foot and a half of wrought iron, an eye at the top, a ball like a fist
    kn_clapper: function () {
      return C(8.6, 7, 3.4, { sw: 1.5 }) + C(8.6, 7, 1.4, { sw: 1 }) +
        P('M11 9.6L19.8 18.6M9.6 10.4L18.6 19.8') +
        A('M19 17.2C21.6 15 26.2 15.8 27.8 19.2C29.2 22.4 27.4 26.6 23.8 27.6C20.2 28.4 16.8 25.8 16.6 22.2C16.6 20.2 17.4 18.4 19 17.2Z', '#c3c9d1') +
        thin('M25.4 26.6Q28.2 24.4 27.6 20.6', 1.6) + thin('M13.6 12.2l-.8.8M16 14.6l-.8.8', 0.9);
    },
    // the rough log: a soft pocket notebook, a column of times in pencil, rain on it
    kn_log: function () {
      return A('M5.4 7.6C5.4 6.6 6.2 5.8 7.2 5.8H24.8C25.8 5.8 26.6 6.6 26.6 7.6V24.8C26.6 25.8 25.8 26.6 24.8 26.6H7.2C6.2 26.6 5.4 25.8 5.4 24.8Z', '#d5dcc4') +
        thin('M11.2 5.8V26.6', 1) + thin('M7.2 10.4H9.6M7.2 14.2H9.6M7.2 18H9.6M7.2 21.8H9.6', 0.9) +
        thin('M13.2 10.4H23.4M13.2 14.2H21M13.2 18H23M13.2 21.8H19.6', 0.9) +
        D(21.8, 22.6, 0.6) + D(24, 19.4, 0.5) + D(16.4, 24.4, 0.5);
    },
    // a typed report, the rusty print of a paper clip on its corner
    kn_report: function () {
      return P('M7.4 3.6H21.6L25.6 7.6V28.4H7.4Z') + thin('M21.6 3.6V7.6H25.6', 1) +
        A('M8.6 2.6C10.6 2.2 13.4 3 13.6 5.4C13.8 8 11.2 9.6 9.4 9C7.8 8.4 7.4 6 8.2 4.4Z', '#dca27c', { s: 'none' }) +
        P('M10 1.8V8.6C10 9.8 12.6 9.8 12.6 8.6V2.8C12.6 2 11.2 2 11.2 2.8V7.6', { sw: 1.1 }) +
        thin('M10.6 12.6H22.4M10.6 15.4H21M10.6 18.2H22.4M10.6 21H18.6M10.6 24.6H15.4', 1) +
        thin('M17.6 24.6L22.6 24.6', 0.8);
    },
    // a working drawing of the weir, in the Board’s blue ink: five sluice gates and their wheels, a table under them
    kn_drawing: function () {
      return A('M3.6 5H28.4V27H3.6Z', '#bdd5ee') +
        thin('M3.6 16.4H28.4', 1) +
        R(5.6, 10.4, 3, 6, 0, { sw: 1 }) + R(10.6, 10.4, 3, 6, 0, { sw: 1 }) + R(15.6, 10.4, 3, 6, 0, { sw: 1 }) + R(20.6, 10.4, 3, 6, 0, { sw: 1 }) + R(25.2, 10.4, 2, 6, 0, { sw: 1 }) +
        C(7.1, 8.4, 1.3, { sw: 0.9 }) + C(12.1, 8.4, 1.3, { sw: 0.9 }) + C(17.1, 8.4, 1.3, { sw: 0.9 }) + C(22.1, 8.4, 1.3, { sw: 0.9 }) + C(26.2, 8.4, 1.1, { sw: 0.9 }) +
        thin('M5.6 20H26.4M5.6 23.6H26.4M13.2 18.6V25', 0.8);
    },
    // a chart of soundings in squares, gone soft in a damp cupboard, a cross wherever the pole found no bottom
    kn_chart: function () {
      return A('M4 5.2L27.6 4.4L28 26.8L20.4 27.6L18.6 25.6L16.2 27.8L4.4 27.2Z', '#e6ddc0') +
        thin('M9.8 5V27.4M15.6 4.8V27.6M21.6 4.6V27.2M4.2 10.8H27.8M4.2 16.4H27.8M4.2 22H27.8', 0.7) +
        P('M5.6 6.4l2.6 2.6M8.2 6.4l-2.6 2.6M17 12.2l2.8 2.8M19.8 12.2l-2.8 2.8M11.2 17.8l2.8 2.8M14 17.8l-2.8 2.8M23 23.4l2.6 2.6M25.6 23.4l-2.6 2.6', { sw: 1.3 });
    },
    // a ten-hundredweight shackle: a bow as thick as a thumb, a pin to match, the weight stamped on it
    kn_shackle: function () {
      return A('M8 11V18C8 24.4 11.4 28.6 16 28.6C20.6 28.6 24 24.4 24 18V11H19.8V18C19.8 21.6 18.4 24.2 16 24.2C13.6 24.2 12.2 21.6 12.2 18V11Z', '#c4cad2') +
        C(10.1, 9.2, 2.6, { sw: 1.3 }) + C(21.9, 9.2, 2.6, { sw: 1.3 }) +
        P('M5 9.2H27', { sw: 1.9 }) + R(2.6, 7.2, 2.8, 4, 0.6, { sw: 1.2 }) + thin('M27 8.2L28.6 10.2', 1) +
        thin('M13.8 27.2V26M16 27.6V26.4M18.2 27.2V26', 0.8);
    },
    // three knives tied together: a cork on one point, a clasp knife on a lanyard, the knot with its turns
    kn_knives: function () {
      return P('M15 18.4L5.6 4.4L7.8 3.4L16.6 17.6') + P('M16 18L16.2 2.6L18.4 3L17.6 17.8') + P('M17.2 18.2L25.6 6L27.4 7.4L18.6 19') +
        AC(6.4, 4, 1.8, '#e5c39a', { sw: 1.1 }) +
        P('M13.6 19.4L12.2 28.6H15.6L16.2 19.6M16.6 19.6L17.4 28.8H20.6L19.4 19.2', { sw: 1.3 }) +
        thin('M13.2 21.2Q16.6 22.6 19.8 21M13 23Q16.6 24.4 20 22.8M15.4 22.2q.6 1.6 1.8 1.2', 1) +
        thin('M20.6 28.6Q24.6 29.4 26 26.2', 0.9);
    },
    // the workhouse paper: a printed form, folded and unfolded until it’s four papers held together by good manners
    kn_note: function () {
      return A('M4.6 6.4Q4.4 5 5.8 5H26.4Q27.6 5 27.4 6.4L27.2 25.6Q27.2 27 25.8 27H6Q4.6 27 4.8 25.6Z', '#e9dfc6') +
        thin('M16 5.2V26.8M4.8 16H27.2', 0.8) + thin('M15.4 15.2L16.6 16.8', 1) +
        thin('M7 8.4H13.8M7 10.6H12.4M18.2 8.4H25M18.2 10.6H23.4M7 19.4H13.6M18.2 19.4H25M7 22.6H11.6M18.2 22.6H22', 0.9) +
        P('M7 8.4H13.8', { sw: 1.4 });
    },
    // the lump of bronze: curved like the heel of a loaf, green outside, one smooth edge and three broken ones
    kn_lump: function () {
      return A('M4.4 20.4C7.4 13.6 14.6 9 23.4 8.8L24.6 11.4L23.4 13.2L25.8 15.4L24.2 17.6L26.4 19.6L25.8 22.6C19.4 22.2 13.6 24.6 10.2 28.4L8.4 26L6.2 27.4L6.4 24.2L3.6 23.4Z', '#9fd0b8') +
        thin('M6.6 19.6C9.6 14.6 15.4 11.4 22 11.2M8 22.6C11 18.4 16.2 15.8 22.2 15.6', 0.9) +
        thin('M14.4 20.6l1.6-.6M18.6 19.2l1.4-.2', 1);
    },
    // the operator’s message pad: a gummed top, block capitals in pencil, a pencil across it
    kn_pad: function () {
      return A('M6.4 6.6H23.6V28.4H6.4Z', '#f1e4a2') + R(5.6, 3.6, 18.8, 3.4, 0.6, { sw: 1.3 }) +
        thin('M9 11H14.8M16.4 11H20.8M9 14.6H19.6M9 18.2H13.6M15.2 18.2H21M9 21.8H17.6', 1.1) +
        P('M20.4 29.4L28.6 17.6L30 18.6L21.8 30.4L20 31Z', { sw: 1.1 });
    },
    // a photograph out of a newspaper, from the air: the mere with its plug out, old walls in the mud, a tower
    kn_photo: function () {
      return P('M4.2 4.8L27.6 4.2L27.8 21.4L4.4 22Z') + A('M6.2 6.6H25.8V19.6H6.2Z', '#c9ccd2', { sw: 1 }) +
        thin('M8.4 9.6H12.8V13.4M15.2 9.2V12.6H19M21.2 9.4H24M9 16.4H14M17.4 15.6V18.4M20.6 15.2H24', 0.9) +
        R(19.4, 7.4, 2.6, 2.6, 0, { sw: 1 }) + D(9.4, 18.2, 0.4) + D(23.6, 12.6, 0.4) + D(12.4, 7.6, 0.4) +
        thin('M4.4 25H22.6M4.4 27.8H16.4', 1);
    },
    // a boat hook: nine feet of ash with an iron beak at the end, a hook and a spike
    kn_hook: function () {
      return A('M4 28.6L6.4 30.2L22 8.4L19.6 6.8Z', '#d6bd8f') +
        P('M20.8 7.6L25.6 1.6') + P('M22.6 5.4C25.6 5.6 27.4 8.4 26.2 10.8C25.4 12.2 23.6 12.4 22.8 11.6', { sw: 1.4 }) +
        thin('M19.2 9.6L21.6 11.4M8.8 21.4L10 22.2M14 14.4L15.2 15.2', 1);
    },
    // a hand’s breadth of old gray wool that is now mostly darning: a patch woven over and under
    kn_darned: function () {
      return A('M5.2 6.2L26.4 5.6L26.8 26.2L5.6 26.8Z', '#cdc8da') +
        thin('M5.2 6.2l-1 1M9.6 6l-.6-1.4M17.4 5.8l.4-1.4M26.4 9.8l1.4.4M26.8 19.4l1.2.6M20.6 26.4l.4 1.4M11.2 26.6l-.6 1.4M5.4 18.4l-1.4.4', 0.9) +
        thin('M11 11.4V21.4M13 11.2V21.6M15 11V21.8M17 11V21.8M19 11.2V21.6M21 11.4V21.4', 0.8) +
        thin('M10 12.6H22M10 14.8H22M10 17H22M10 19.2H22', 0.8) +
        E(16, 16.4, 7.4, 6.6, { sw: 1.1, dash: '1 1.6' });
    },
    // the green ledger: a tall account book, leather corners, the year in white ink on its back
    kn_ledger: function () {
      return A('M7.4 3.6H24.6C25.4 3.6 26 4.2 26 5V27C26 27.8 25.4 28.4 24.6 28.4H7.4Z', '#a8cf9f') +
        P('M11.2 3.6V28.4') + thin('M7.4 8H11.2M7.4 24H11.2', 1.2) +
        P('M21.6 3.6L26 8M21.6 28.4L26 24', { sw: 1.1 }) +
        R(14.2, 10.6, 8.2, 4, 0.5, { sw: 1 }) + thin('M15.8 12.6H20.8M14.6 19H21.6M14.6 21.6H19.4', 0.9);
    },
    // the drowned register: a heavy old book with a clasp, the tide line of three floods across its lower half
    kn_register: function () {
      return P('M5.8 5.6C5.8 4.6 6.6 3.8 7.6 3.8H25.4V27.4H7.6C6.6 27.4 5.8 26.6 5.8 25.6Z') +
        A('M5.8 17.6C9 16 11.8 19 15 17.6C18.2 16.2 21.2 19 25.4 17.2V27.4H7.6C6.6 27.4 5.8 26.6 5.8 25.6Z', '#d7b98f', { s: 'none' }) +
        thin('M5.8 17.6C9 16 11.8 19 15 17.6C18.2 16.2 21.2 19 25.4 17.2M6.2 21.4C9 20.4 12 22.4 15.4 21.2', 0.9) +
        P('M9.2 3.8V27.4') + thin('M25.4 5.4H27V29H8.8V27.4', 1) +
        R(24, 11.2, 4.6, 4.2, 0.8, { sw: 1.2 }) + thin('M13.4 9H21.4M13.4 11.6H19.4', 0.9);
    },
    // the wooden figure off the hymn board, black with handling: it looks like a six, and the peg hole is in the round part
    kn_nine: function () {
      var d = 'M21.8 5.6C16 6.4 11.4 11.2 11.4 19.4A5.6 5.6 0 1 0 22.6 19.4A5.6 5.6 0 1 0 11.4 19.4';
      return P(d, { sw: 6.2 }) + P(d, { s: '#c9a47a', sw: 3.2 }) + C(17, 19.4, 1.3, { sw: 1.2 }) +
        thin('M4.6 28.4H27.4', 1);
    },
    // a brown paper parcel, tied with string, the knot on top
    kn_parcel: function () {
      return A('M4.4 11.4L16 6L27.6 11.4V23L16 28.4L4.4 23Z', '#d8b98a') +
        thin('M4.4 11.4L16 16.8L27.6 11.4M16 16.8V28.4', 1.1) +
        P('M10.2 8.7L21.8 14.1V25.7M21.8 8.7L10.2 14.1V25.7', { sw: 1 }) +
        P('M16 11.4C13.6 9.4 12.4 10.8 14 11.8C15 12.4 16 11.4 16 11.4C18.4 9.4 19.6 10.8 18 11.8C17 12.4 16 11.4 16 11.4L14.4 14M16 11.4L17.8 14', { sw: 1.1 });
    },

    // (copied unchanged from keepers-art-vigil.js)
    // the Court's writ, under a red wafer seal with ribbon tails
    writ: function () {
      return R(6, 3.6, 20, 24.4, 1) + thin('M9.4 8.6H22.6M9.4 12H22.6M9.4 15.4H19.4', 1) +
        P('M18.6 24.4L17.2 29M22.2 24.4L23.6 29', { sw: 1.2 }) + AC(20.4, 21.8, 3, '#e8a2a2', { sw: 1.2 }) + D(20.4, 21.8, 0.8);
    },
    // (copied unchanged from keepers-art-vigil.js)
    // the hag-stone: a gray flint with a hole worn through it, on a loop of string
    hagstone: function () {
      return P('M16 3.2C12.2 3.2 11.4 8.2 13.6 11.4M16 3.2C19.8 3.2 20.6 8.2 18.4 11.4', { sw: 1.1 }) +
        A('M9 19.6C8.4 14.2 12.4 11 16.6 11.2C21.6 11.4 24.6 15.2 23.8 20.4C23.2 25.2 19.2 28 15.2 27.6C11.6 27.2 9.4 24 9 19.6Z', '#c4c9cf') +
        E(16.4, 17.8, 2.4, 2) + thin('M13.6 11.4L15.2 16M18.4 11.4L17.6 16', 1) +
        D(12.2, 21.8, 0.5) + D(20.4, 23.2, 0.5) + D(19.8, 14.6, 0.4) + D(13.4, 24.8, 0.4);
    },
  };

  Art.add('knell', { portraits: portraits, items: items });

  // ================================================================ THE COVER
  // the bell, hung from nothing, over black water: behind it a tower up to its belfry in a mere, four houses with one
  // candle, and a light on a rock. In the water the three lights meet. (The lobby shows the middle of it, 80 to 280.)
  var Scene = root.__KeepersScene;
  if (!Scene || !Scene.add) return;
  function n1(v) { return Math.round(v * 10) / 10; }
  function pa(d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more ? ' ' + more : '') + '/>'; }
  function li(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '') + '/>'; }
  function bx(x, y, w, h, c, more) { return '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(h) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function el(x, y, rx, ry, c, more) { return '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function dice(seed) { var q = seed; return function () { q = (q * 16807) % 2147483647; return (q - 1) / 2147483646; }; }
  function stars(seed, count) { var r = dice(seed), s = '', i; for (i = 0; i < count; i++) s += el(-120 + r() * 600, -30 + r() * 150, 0.35 + r() * 0.7, 0.35 + r() * 0.7, '#f4efdf', 'opacity="' + n1(0.3 + r() * 0.6) + '"'); return s; }
  // a light, let down into the water: short strokes that widen and wander
  function glint(x, c, seed, k) { var r = dice(seed), s = '', i; for (i = 0; i < 15; i++) { var y = 137 + i * 4.3, w = (2 + i * 0.75) * (0.6 + r() * 0.7) * (k || 1), q = x + (r() - 0.5) * (2 + i * 0.9) + (180 - x) * i * 0.021; s += li('M' + n1(q - w) + ' ' + n1(y) + 'H' + n1(q + w), c, 1.5, 'opacity="' + n1(0.95 - i * 0.05) + '"'); } return s; }
  function halo(x, y, r, c) { return [1, 0.78, 0.58, 0.4, 0.25].map(function (k) { return el(x, y, r * k, r * k * 0.86, c, 'opacity=".075"'); }).join(''); }
  function cover() {
    var s = bx(-360, -200, 1080, 600, '#0c1229') + el(180, 128, 330, 96, '#1a2850', 'opacity=".55"') + el(180, 132, 250, 54, '#2f4470', 'opacity=".55"') + el(180, 134, 190, 26, '#5b6f95', 'opacity=".4"') + stars(23, 190);
    // what the bell gives out, before anybody has touched it
    s += [56, 77, 99, 122, 147].map(function (r, i) { return '<circle cx="180" cy="78" r="' + r + '" fill="none" stroke="#f3d9a0" stroke-width="' + (1.5 - i * 0.2) + '" opacity="' + n1(0.5 - i * 0.08) + '"' + (i % 2 ? ' stroke-dasharray="1 5" stroke-linecap="round"' : '') + '/>'; }).join('');
    // the water, as far as it goes
    s += bx(-360, 133, 1080, 300, '#070c1a') + bx(-360, 133, 1080, 7, '#1d2b4c', 'opacity=".8"') + li('M-360 133H720', '#7f93b8', 0.7, 'opacity=".6"');
    // Hask: the tower, and a lantern in its belfry
    s += halo(110, 101, 30, '#ffc46a') + pa('M98 134V92L110 77L122 92V134Z', '#10172b') + li('M98 92H122M110 77V71', '#2c3a5c', 1.2) + pa('M106 108V99Q106 95 110 95T114 99V108Z', '#ffcf7d') + li('M106 100.500H114M106 104H114', '#8a5a24', 0.9) + pa('M84 134L90 127H97V134ZM123 134V129L130 125L134 134Z', '#10172b');
    // Skarth: four houses on the edge of things, and a candle in the last
    s += pa('M138 134L142 130H224L232 134Z', '#0f172c') + [0, 1, 2, 3].map(function (i) { var x = 205 + i * 9.5, y = 124 + (i % 2); return pa('M' + x + ' 134V' + y + 'L' + (x + 3.8) + ' ' + (y - 4) + 'L' + (x + 7.6) + ' ' + y + 'V134Z', '#141d36'); }).join('') + halo(237.3, 128.5, 13, '#ffb07a') + bx(235.9, 127, 2.8, 3.4, '#ffc892');
    // Fennick: the light on its rock, and the beam going round behind the bell
    s += pa('M261 70L-360 -76V28Z', '#f6f1d6', 'opacity=".1"') + pa('M261 70L-360 -48V4Z', '#fff9df', 'opacity=".1"') + pa('M244 134Q250 124 258 123H270Q280 126 286 134Z', '#0f172c') + pa('M257 124L259 75H269L271 124Z', '#1b2746') + li('M258.300 92H269.700M257.700 108H270.300', '#3d4f78', 1.4) + bx(258.6, 66, 10.8, 9, '#fff3c0') + pa('M257 66L264 58L271 66Z', '#1b2746') + li('M256.500 75.500H271.500', '#3d4f78', 1.8) + halo(264, 70.5, 24, '#fff3c0');
    // the rope, and the bell: a chip gone out of its lip, and a bigger piece
    s += li('M180 -60V21', '#b79a68', 2.2) + li('M180 -60V21', '#6e5734', 0.8, 'stroke-dasharray="2 3"');
    s += pa('M171 33Q169 21 180 20.500T189 33Z', '#8b5a2c') + pa('M176 31Q175.500 25 180 25T184 31Z', '#0c1229');
    s += pa('M180 31C198 31 205 39 207 53C209.500 75 213 90 226 103L224.500 108.500H214L210.500 103.500L206 108.500H151L148.500 104.800L145 108.500H135.500L134 103C147 90 150.500 75 153 53C155 39 162 31 180 31Z', '#b97a3b');
    s += pa('M180 31C198 31 205 39 207 53C209.500 75 213 90 226 103L224.500 108.500H214L210.500 103.500L206 108.500H190C199 90 200 62 180 31Z', '#7f4d25', 'opacity=".75"') + pa('M164 36C158 42 157 50 156 58C154.500 76 150 92 141 104H150C158 92 160 76 161.500 58C162 48 163.500 41 168 35Z', '#f1c987', 'opacity=".8"');
    s += li('M154.300 50Q180 56 205.700 50M153.600 56Q180 62 206.400 56', '#5e3819', 1.2) + li('M143 95Q180 104 217 95M139.500 99.500Q180 109 220.500 99.500', '#5e3819', 1.1) + li('M161 54.800l1.500 3M167 55.800l1.300 3M173 56.300l1 3.200M180 56.600v3.200M187 56.300l-1 3.200M193 55.800l-1.300 3M199 54.800l-1.500 3', '#f1c987', 1) ;
    s += el(180, 108.5, 27, 3.4, '#2b1a10') + li('M180 110V117', '#73808f', 2.6) + '<circle cx="180" cy="120" r="5.200" fill="#73808f"/>' + '<circle cx="178.400" cy="118.400" r="1.500" fill="#dfe7ee"/>';
    // and all three lights, in one place
    s += glint(110, '#ffcf7d', 5) + glint(264, '#f8f0c8', 9) + glint(237, '#ffb98a', 12, 0.7) + el(180, 139.5, 30, 2.6, '#c98d4a', 'opacity=".4"') + el(181, 146, 22, 2, '#c98d4a', 'opacity=".28"') + el(179, 152, 15, 1.6, '#c98d4a', 'opacity=".2"');
    return s;
  }
  Scene.add('knell', { cover: { wall: '#0c1229', paper: 'none', floor: 'none', floorc: '#070c1a', y: 133, skirt: '#070c1a', night: 0.001, put: [['svg', 0, 0, 360, 200, { svg: cover() }]], ways: {}, stand: [[110, 176]] } });
})(typeof window !== 'undefined' ? window : globalThis);
