/* Art for “Quartet for an Empty House” (story id 'quartet').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('quartet', { portraits: {…}, items: {…} })
 * and the rooms of the Marigold that nobody has painted yet, the cover, and the people in them:
 *   __KeepersScene.add('quartet', {…}, {…}).
 * Same conventions as the shared art: portraits on a 64 grid (stroke 1.6, four moods via
 * kit.face), items on a 32 grid (stroke 1.5), strokes in currentColor, at most one pastel
 * accent per picture. Node-safe: in node it loads keepers-art.js itself.
 * Plum, Ignatius and Mr. Crisp are the same people as in “The Vanishing Act”, six days later:
 * their portraits are copied here unchanged from keepers-art-vanishing.js, because that file
 * isn’t loaded with this one. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  if (!Art || !Art.add) return;
  var Scene = root.__KeepersScene;
  if (!Scene && typeof require === 'function') { try { Scene = require('./keepers-scene.js'); } catch (e) { Scene = null; } }

  var k = Art.kit;
  var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, G = k.G, A = k.A, AC = k.AC, thin = k.thin, r2 = k.r2;
  var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face, mouth = k.mouth;

  // one pastel accent per character (the three from the Vanishing keep theirs)
  var COL = {
    felix: '#dca27a', dovey: '#cbb6e4', fairfax: '#eaa8a8', char: '#dcc7a0', ada: '#e0a47c',
    barnaby: '#f0b27a', ignatius: '#9cc6ee', plum: '#e8c08c'
  };
  // a few small things that stay the same from picture to picture
  var PAPER = '#efe4c8', OLD = '#ecd9ae', BRASS = '#e6c77e', IRON = '#c4cad2', WOOD = '#d8b98a', GREEN = '#b3d4a4', RED = '#eaa3a3';

  // ------------------------------------------------------------ a fiddle, lying along the x axis
  // tail at 0, scroll at the far end. o.L is the length of the body, o.W half its width, o.N the
  // length of the neck beyond the body: a viola is a violin with a longer, wider body and the same neck.
  function bodyD(L, W) {
    var sx = L / 16.2, sy = W / 5.2;
    function p(x, y) { return r2(x * sx) + ' ' + r2(y * sy); }
    return 'M' + p(0, 0) + 'C' + p(0, -3.8) + ' ' + p(1.6, -5.2) + ' ' + p(4, -5.2) + 'C' + p(6, -5.2) + ' ' + p(6.9, -4) + ' ' + p(7.4, -3.3) +
      'Q' + p(8.5, -2.4) + ' ' + p(9.6, -3.3) + 'C' + p(10.2, -4) + ' ' + p(11.2, -4.5) + ' ' + p(12.7, -4.5) + 'C' + p(14.9, -4.5) + ' ' + p(16.2, -3.1) + ' ' + p(16.2, 0) +
      'C' + p(16.2, 3.1) + ' ' + p(14.9, 4.5) + ' ' + p(12.7, 4.5) + 'C' + p(11.2, 4.5) + ' ' + p(10.2, 4) + ' ' + p(9.6, 3.3) + 'Q' + p(8.5, 2.4) + ' ' + p(7.4, 3.3) +
      'C' + p(6.9, 4) + ' ' + p(6, 5.2) + ' ' + p(4, 5.2) + 'C' + p(1.6, 5.2) + ' ' + p(0, 3.8) + ' ' + p(0, 0) + 'Z';
  }
  function fiddle(c, o) {
    o = o || {};
    var L = o.L || 16.2, W = o.W || 5.2, N = o.N || 6.4, sx = L / 16.2, sy = W / 5.2, e = L + N, fo = o.fo;
    var w = o.w || 1.2, t = o.t || 1;
    var body = fo ? A(bodyD(L, W), c, { fo: fo, sw: w }) : A(bodyD(L, W), c, { sw: w });
    function x(v) { return r2(v * sx); }
    function y(v) { return r2(v * sy); }
    return body +
      P('M' + x(1.2) + ' ' + y(-1.3) + 'L' + x(5.4) + ' -.8V.8L' + x(1.2) + ' ' + y(1.3) + 'Z', { sw: t }) +
      P('M' + x(7.6) + ' ' + y(-2.2) + 'V' + y(2.2), { sw: t }) +
      P('M' + x(6.2) + ' ' + y(-3.5) + 'q' + x(.8) + ' ' + y(.7) + ' ' + x(2) + ' ' + y(.2) + 'M' + x(6.2) + ' ' + y(3.5) + 'q' + x(.8) + ' ' + y(-.7) + ' ' + x(2) + ' ' + y(-.2), { sw: t * 0.8 }) +
      P('M' + x(8.4) + ' -.85L' + r2(e) + ' -.75V.75L' + x(8.4) + ' .85', { sw: t, f: fo ? c : 'none' }) +
      P('M' + r2(e) + ' -1.1H' + r2(e + 3) + 'V1.1H' + r2(e) + 'Z', { sw: t }) +
      P('M' + r2(e + 0.9) + ' -1.1v-1.2M' + r2(e + 2.1) + ' -1.1v-1.2M' + r2(e + 0.9) + ' 1.1v1.2M' + r2(e + 2.1) + ' 1.1v1.2', { sw: t }) +
      C(e + 4.4, 0, 1.45, { sw: t }) + D(e + 4.4, 0, 0.5);
  }

  // five lines of a stave
  function staff(x0, x1, y, g, w) {
    var d = '', i;
    for (i = 0; i < 5; i++) d += 'M' + r2(x0) + ' ' + r2(y + i * g) + 'H' + r2(x1);
    return P(d, { sw: w || 0.7 });
  }
  // a line of handwriting: a clear upright hand, each word on its own (seeded, so it never changes)
  function words(x0, x1, y, seed, w) {
    var d = '', x = x0, s = seed || 1;
    while (x < x1 - 1) {
      s = (s * 9301 + 49297) % 233280;
      var len = 1.4 + (s / 233280) * 2.6, e = Math.min(x + len, x1);
      d += 'M' + r2(x) + ' ' + r2(y) + 'H' + r2(e);
      x = e + 1.1;
    }
    return P(d, { sw: w || 1 });
  }
  // a line of a big easy hand, all joined up
  function loops(x0, x1, y, a, w) {
    var d = 'M' + r2(x0) + ' ' + r2(y), x = x0, up = true;
    while (x < x1 - 0.5) { var nx = Math.min(x + 1.6, x1); d += 'Q' + r2((x + nx) / 2) + ' ' + r2(y + (up ? -a : a)) + ' ' + r2(nx) + ' ' + r2(y); x = nx; up = !up; }
    return P(d, { sw: w || 0.95 });
  }
  // a bass clef, at the head of a stave whose top line is at y, lines g apart
  function bassClef(x, y, g) {
    return P('M' + r2(x) + ' ' + r2(y + g * 1.2) + 'C' + r2(x) + ' ' + r2(y - g * 0.2) + ' ' + r2(x + g * 2.2) + ' ' + r2(y - g * 0.2) + ' ' + r2(x + g * 2.2) + ' ' + r2(y + g * 1.3) +
      'C' + r2(x + g * 2.2) + ' ' + r2(y + g * 2.6) + ' ' + r2(x + g) + ' ' + r2(y + g * 3.4) + ' ' + r2(x - g * 0.2) + ' ' + r2(y + g * 3.8), { sw: 0.9 }) +
      D(x + 0.25, y + g * 1.2, g * 0.38) + D(x + g * 2.9, y + g * 0.55, g * 0.22) + D(x + g * 2.9, y + g * 1.5, g * 0.22);
  }
  // a flower pressed flat: a ring of petals and a middle
  function bloom(cx, cy, r, c) {
    var d = '', n = 12, i;
    for (i = 0; i <= n; i++) {
      var a = i * 2 * Math.PI / n, b = (i - 0.5) * 2 * Math.PI / n;
      d += (i ? 'Q' + r2(cx + Math.cos(b) * r * 1.32) + ' ' + r2(cy + Math.sin(b) * r * 1.32) + ' ' : 'M') + r2(cx + Math.cos(a) * r * 0.78) + ' ' + r2(cy + Math.sin(a) * r * 0.78);
    }
    return A(d + 'Z', c, { sw: 1.1 }) + C(cx, cy, r * 0.36, { sw: 1 }) + D(cx, cy, r * 0.14);
  }

  var portraits = {
    // the fiddler in the street: thin and straight, a good coat gone bald at the velvet collar, gray hair
    // grown too long, the fiddle slung on his back, rain on his shoulders,
    // and a face that was about to say something funny and has thought better of it
    felix: function (m) {
      var c = COL.felix;
      var wry = function (mm, x, my, mw) {
        if (mm !== 'neutral') return mouth(mm, x, my, mw);
        return P('M' + r2(x - mw) + ' ' + r2(my + 0.1) + 'Q' + r2(x + 0.2) + ' ' + r2(my + 0.8) + ' ' + r2(x + mw + 0.3) + ' ' + r2(my - 0.7), { sw: 1.4 }) +
          thin('M' + r2(x + mw + 0.9) + ' ' + r2(my - 1.3) + 'q.4.6.2 1.3', 0.8);
      };
      return [
        // the fiddle on his back: neck, pegbox and scroll over his shoulder
        G('rotate(-16 12.4 46)',
          A('M11 41.4H13.8V53H11Z', c, { sw: 1.2 }) +
          A('M10.6 35.4H14.2L13.8 41.4H11Z', c, { sw: 1.2 }) +
          P('M10.6 36.8H8.8M10.8 39.6H9M14.2 36.8H16M14 39.6H15.8', { sw: 1.3 }) +
          AC(12.4, 32.6, 2.8, c, { sw: 1.2 }) + thin('M12.4 32.6m-1.1 0a1.1 1.1 0 1 1 1.1 1.1', 0.9)),
        P('M22.8 27.2C21.2 17.8 25.6 12.8 32 12.8C38.4 12.8 42.8 17.8 41.2 27.2'),
        thin('M26.6 14.8Q24.4 18.4 24.2 22.6M30.2 13.2Q28.4 17 28.6 20.6M35.6 13.6Q37.6 16.6 38.2 20.8', 1),
        P('M22.8 26.2C21.6 30.6 21.8 35.6 20.4 39.8C19.8 41.8 18.6 43 17.4 43.4', { sw: 1.4 }),
        P('M41.2 26.2C42.4 30.6 42.2 35.6 43.6 39.8C44.2 41.8 45.4 43 46.6 43.4', { sw: 1.4 }),
        thin('M22.6 33.8C22.2 37.4 21.4 40.6 19.8 42.8M41.4 33.8C41.8 37.4 42.6 40.6 44.2 42.8M23.4 38.6q-.4 2.6-1.4 4.4M40.6 38.6q.4 2.6 1.4 4.4', 0.9),
        P('M22.6 26C24.8 21.6 28.4 19.8 32 19.8C35.6 19.8 39.2 21.6 41.4 26', { sw: 1.3 }),
        P(jaw(32, 26.6, 44.8, 8.4)), ears(32, 8.4, 29.4, 4.6),
        face(m, { ey: 30.6, dx: 3.7, by: 27.2, my: 39.8, mw: 2.1, eyes: 'tired', browTilt: 0.5, mouth: wry }),
        thin('M25.4 34.4q.7 2.4 2.2 3.4M38.6 34.4q-.7 2.4-2.2 3.4', 0.9),
        neck(32, 2.8, 44.2, 47.2),
        // the coat, its collar turned up, the velvet gone bald in patches
        P('M23.2 43.4L21 49.2L26.8 52.6L32 64M40.8 43.4L43 49.2L37.2 52.6L32 64', { sw: 1.4 }),
        thin('M22.6 45.6l1.4.9M22 47.6l1.6.8M41.4 45.6l-1.4.9M42 47.6l-1.6.8', 0.9),
        P('M28.6 46.8L32 50.2L35.4 46.8', { sw: 1.1 }),
        P('M5.4 64C6.2 54.6 12.6 50.2 21.4 48.6M58.6 64C57.8 54.6 51.4 50.2 42.6 48.6'),
        D(30.2, 56.4, 0.8), D(30.8, 61, 0.8),
        // rain, still arriving
        thin('M47.8 52.2l-.7 1.7M53.2 56.4l-.7 1.7M49.6 60.2l-.7 1.7M9.8 60.4l-.7 1.7', 0.9),
        D(19.9, 46, 0.55), D(44.1, 46.4, 0.55)
      ].join('');
    },

    // the conductor in his shirtsleeves: thin, soft and careful, a center parting, a pencil behind each ear,
    // braces, a bow tie, a lozenge in one cheek and the tin in his hand, and the look of a man who has
    // left something on the stove
    dovey: function (m) {
      var c = COL.dovey;
      return [
        // the pencils, one behind each ear
        G('rotate(-58 22.4 28.8)', R(14.4, 28, 9.6, 1.6, 0.3, { sw: 1.1 }) + P('M14.4 28L12.2 28.8L14.4 29.6', { sw: 1 }) + D(12.5, 28.8, 0.45) + thin('M16.4 28V29.6', 0.8)),
        G('rotate(58 41.6 28.8)', R(40, 28, 9.6, 1.6, 0.3, { sw: 1.1 }) + P('M49.6 28L51.8 28.8L49.6 29.6', { sw: 1 }) + D(51.5, 28.8, 0.45) + thin('M47.6 28V29.6', 0.8)),
        P('M23.4 27.6C22 18.6 26 14 32 14C38 14 42 18.6 40.6 27.6'),
        P('M32 14.2V19.2', { sw: 1.2 }),
        P('M32 19.2C28.8 18.6 25.4 20.6 23.8 25.4M32 19.2C35.2 18.6 38.6 20.6 40.2 25.4', { sw: 1.3 }),
        thin('M30.4 15.2Q27.2 16.4 25 20.4M33.6 15.2Q36.8 16.4 39 20.4', 0.9),
        P(jaw(32, 27, 44.2, 8.2)), ears(32, 8.2, 29.4, 4.8),
        face(m, { ey: 30.8, dx: 3.7, by: 27.4, my: 39.6, mw: 1.8, eyes: 'glance', lift: -0.3 }),
        // the lozenge
        P('M39.8 33.8q2 1.9.3 4.6', { sw: 1.3 }),
        thin('M26.2 35.6q.5 2.2 1.8 3.2', 0.8),
        neck(32, 2.6, 43.6, 46.6),
        P('M28.6 45.6L32 48.4L35.4 45.6', { sw: 1.2 }),
        P('M32 48.8L27.8 46.6V51L32 48.8L36.2 46.6V51Z', { sw: 1.2 }), D(32, 48.8, 0.9),
        P('M9 64C9.8 55.4 15 50.8 24.6 48.2M55 64C54.2 55.4 49 50.8 39.4 48.2'),
        P('M23.4 49.2L25 64M40.6 49.2L39 64', { sw: 1.3 }),
        thin('M32 51.6V64', 1), D(32, 55.6, 0.6), D(32, 59.8, 0.6),
        thin('M14.6 56.6q2 1.2 3 3.4', 0.9),
        // the tin, open in his hand, held out to you
        A('M37 58.6v1.8a4.8 2.1 0 0 0 9.6 0v-1.8Z', c, { sw: 1.2 }), A(' M41.8 58.6m-4.8 0a4.8 2.1 0 1 0 9.6 0a4.8 2.1 0 1 0 -9.6 0', c, { sw: 1.2 }),
        D(40.2, 58.4, 0.6), D(42.6, 58.9, 0.6), D(41.6, 57.6, 0.5),
        thin('M37.4 61.8q.8 1.8 2.8 2.2M41 62.6q1 1.2 2.6 1.2M44.4 62q.8.8 2 .8', 1)
      ].join('');
    },

    // the composer in his box: still handsome, the way a hotel is; gray at the sides, a white shirt front,
    // a ribbon for something, a gold watch chain, the cloak thrown back, a cigar, and very tired of charming
    fairfax: function (m) {
      var c = COL.fairfax;
      return [
        P('M21.6 27C20 17 25 12.4 32 12.4C39 12.4 44 17 42.4 27'),
        P('M21.8 26.4C22.6 21.8 25.8 19.2 30 18.8C34.6 18.4 39.8 20.2 42.2 26.4', { sw: 1.3 }),
        thin('M25.2 16.2Q30.6 13 38.8 16M23.4 20Q29 16.2 36.4 17.4M30 18.8Q34.6 16.4 40.6 20.6', 1),
        // gray at the sides
        P('M22.2 21.8l2 1.3M21.9 24.2l2 .9M41.8 21.8l-2 1.3M42.1 24.2l-2 .9', { sw: 0.8, o: '.6' }),
        P(jaw(32, 26.4, 44.6, 10)), ears(32, 10, 29.2),
        face(m, { ey: 30.2, by: 26.6, my: 39.4, mw: 2.3, browW: 1.5, browTilt: 0.3, eyes: 'tired' }),
        thin('M32 42.8v1.1M24.6 35.4q.5 2 1.8 3M39.4 35.4q-.5 2-1.8 3', 0.9),
        // the cigar, from the corner of his mouth, and what it’s doing
        P('M35.2 40L42.8 41.8L42.4 43.4L34.8 41.6Z', { sw: 1.1 }), thin('M41.2 41.5L40.8 43', 0.8),
        P('M44.2 41Q46.2 38.6 44.8 36.6Q43.6 34.6 45.6 32.4', { sw: 0.9, o: '.6' }),
        neck(32, 3.4, 43.8, 46.4),
        P('M28.6 45.4L30.6 48.4M35.4 45.4L33.4 48.4', { sw: 1.2 }),
        P('M32 48.8L28 46.8V50.8ZM32 48.8L36 46.8V50.8Z', { sw: 1.2 }),
        thin('M29.2 51.4L30.2 64M34.8 51.4L33.8 64', 1), D(32, 54.6, 0.6), D(32, 58.2, 0.6),
        P('M25.8 47.2L24.4 53.4L28.6 64M38.2 47.2L39.6 53.4L35.4 64', { sw: 1.3 }),
        // the watch chain, across what shows of the waistcoat
        P('M26.4 60.4Q30.6 63.4 36.4 60.8', { sw: 1.6, dash: '0.2 1.9' }),
        // the cloak: a standing collar behind his jaw, silk where it falls open
        P('M21.6 45C19.8 42.2 19.6 38.8 20.6 35.8M42.4 45C44.2 42.2 44.4 38.8 43.4 35.8', { sw: 1.4 }),
        A('M21.6 45L25.8 47.2L24.4 53.4L28.6 64H17.4C18.4 56.4 19.6 49.6 21.6 45ZM42.4 45L38.2 47.2L39.6 53.4L35.4 64H46.6C45.6 56.4 44.4 49.6 42.4 45Z', c),
        P('M2.6 64C3.8 53 10.6 47.6 21.6 45M61.4 64C60.2 53 53.4 47.6 42.4 45'),
        // a ribbon for something
        P('M40.6 55.2h2.4l-.3 3.2l-.9-.8l-.9.8Z', { sw: 1 })
      ].join('');
    },

    // the woman with the cloth: bent to the floor with her back to you, gray in her hair and a pencil
    // stuck through the knot of it, sleeves rolled, a sacking apron tied behind her
    char: function (m) {
      var c = COL.char;
      return [
        // the stoop of her back, and the apron strings
        P('M28.6 40.4C31.6 43.6 37.4 45.2 44.6 46.2C53.4 47.6 59.6 53.2 61 64'),
        thin('M34.6 59.2Q44 56.6 57.2 60.6', 1.1),
        P('M45.2 58c-2.2-2.6-4.6-.8-2.8 1.1c1.1 1 2.8-1.1 2.8-1.1zm0 0c2.2-2.6 4.6-.6 2.6 1.3c-1.1 1-2.6-1.3-2.6-1.3z', { sw: 1 }),
        thin('M44.6 58.8l-1.6 4.6M45.6 58.8l1.8 4.4', 1),
        // the sacking, where the apron shows under her arm
        A('M21 64C21.6 60.4 24 57.8 27.6 57C31 56.2 33.6 57.6 35 60.2L36.4 64Z', c, { sw: 1.2 }),
        D(25.4, 61.2, 0.45), D(28.2, 60, 0.45), D(31, 60.6, 0.45), D(26.8, 63.2, 0.45), D(29.6, 62.6, 0.45), D(32.6, 63, 0.45),
        // the arm going down to the floor, the sleeve rolled above the elbow, the cloth in her hand
        P('M24.8 42.2C19.6 44.8 14.8 49.8 12.2 56.6L10.2 60.6'),
        P('M29 47.2C25 50 21.4 54.6 19.6 60L19 61.4'),
        P('M14.2 52.2L22.2 55.4L21 58.2L12.8 55Z', { sw: 1.2 }), thin('M13.6 53.6L21.6 56.8', 0.8),
        P('M6.2 64C5.8 60.6 8.4 58.8 11 59.6C13.8 58.6 18.8 59.4 20.6 64'), thin('M10 61.6q2 1 2.6 2.4M14.4 60.6q1.6 1.4 1.8 3.4', 0.9),
        // the turned-away face: the line of a cheek, one eye, the edge of a mouth
        P('M18 30.2C17.6 34.6 19 38.6 22.2 40.4C24.4 41.6 27 41.2 28.8 39.8'),
        face(m, { x: 20.8, ey: 32, dx: 1.5, by: 29.4, my: 38, mw: 0.9, bw: 1.3, skipR: true, skipRB: true, nose: 'none', er: 1 }),
        P('M25.2 30.8c1.8-.6 2.8 1.2 2.4 2.6c-.3 1.2-1.2 1.8-2.1 1.6', { sw: 1.3 }),
        // the back of her head: hair drawn back hard into a knot, some of it gray, a pencil through it
        P('M17.6 29.4C17 21.8 22 17 28.6 16.8C35.2 16.6 39.8 21.4 39.2 28.2C38.8 32.6 36.2 36 32.6 37.6C30.6 38.4 28.6 37.8 27.4 36.4'),
        P('M17.6 29.4C19.6 27.8 22 27.4 24 28.4C25.4 29.2 26.4 30.2 26.8 31.2', { sw: 1.3 }),
        thin('M19.6 24.6Q26 21.6 31.8 27.6M23.4 19.4Q30 20.4 32.8 26.6', 1),
        P('M21.2 22Q28 20.4 32.2 27M27.4 17.4Q34.2 20.4 34.4 26.2', { sw: 0.9, o: '.55' }),
        C(35.2, 30.2, 3.3), thin('M33 28.4Q35.4 30 34.6 33.2M36.6 27.4Q38 30 36.6 32.8', 0.9),
        P('M29.8 35.2L42.2 25.6', { sw: 1.4 }), P('M42.2 25.6l1.3-1.6', { sw: 1 })
      ].join('');
    },

    // sitting very straight: hair up, the same pencil through it, a plain collar, a violin under her chin
    // with its edge just at her teeth, and the look of somebody who came back into a room for something
    // and has remembered what it was
    ada: function (m) {
      var c = COL.ada;
      var half = function (mm, x, my, mw) {
        if (mm === 'neutral') return P('M' + r2(x - mw) + ' ' + r2(my + 0.2) + 'Q' + r2(x + 0.6) + ' ' + r2(my + 0.9) + ' ' + r2(x + mw + 0.5) + ' ' + r2(my - 0.9), { sw: 1.4 });
        if (mm === 'smile') return P('M' + r2(x - mw - 0.3) + ' ' + r2(my - 0.1) + 'Q' + r2(x + 0.4) + ' ' + r2(my + 2.4) + ' ' + r2(x + mw + 0.8) + ' ' + r2(my - 1.2), { sw: 1.4 });
        return mouth(mm, x, my, mw);
      };
      return [
        C(30, 11, 3.6), thin('M27 10.2Q30 8 33 10.2M26.8 12.2Q30 14.2 33.2 12.2', 0.9),
        P('M24 7.6L36.6 13.4', { sw: 1.4 }), P('M24 7.6L22.6 7.2', { sw: 1 }),
        G('rotate(-6 32 30)',
          P('M22.4 27.6C21 18.6 25.4 14.2 32 14.2C38.6 14.2 43 18.6 41.6 27.6') +
          P('M22.6 26.4C24.4 21.8 28 20 32 20.2C36 20 39.6 21.8 41.4 26.4', { sw: 1.3 }) +
          thin('M23.8 22.6Q25.4 17.6 30 15.2M40.2 22.6Q38.6 17.6 34 15.2M27.6 20.6Q29.6 17 31.6 14.6', 0.9) +
          P(jaw(32, 27, 42.6, 8.8)) + ears(32, 8.8, 29.4) +
          face(m, { ey: 30.4, by: 26.8, my: 38.2, mw: 2.1, browTilt: 0.45, mouth: half })),
        neck(31.4, 2.8, 42, 46),
        P('M25.8 45C27.6 48 34.8 48 36.6 45L37.8 48.6C34.6 51 27.8 51 24.6 48.6Z', { sw: 1.2 }),
        P('M9 64C9.8 55 15.6 50.4 24.8 48.4M55 64C54.2 55 48.4 50.4 37.6 48.4'),
        thin('M31.2 51V64', 0.9), D(31.2, 54.6, 0.6), D(31.2, 58.6, 0.6), D(31.2, 62.4, 0.6),
        // the violin: its edge under her jaw, the scroll away out to the right
        G('translate(33 47.6) rotate(-30) scale(1.25)', fiddle(c, { fo: '1', w: 1.1, t: 0.9 }))
      ].join('');
    },
    // (copied unchanged from keepers-art-vanishing.js: the same man, six days earlier)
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

    // (copied unchanged from keepers-art-vanishing.js: the same man, six days earlier)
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

    // (copied unchanged from keepers-art-vanishing.js: the same man, six days earlier)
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
  };

  var items = {
    // ---------------------------------------------------------------- the instruments
    // a violin: red varnish worn blond, a button at the tail and no spike
    qt_violin: function () {
      return G('translate(4.4 27.6) rotate(-45) scale(1.1)', fiddle('#e3a27c', { w: 1.3, t: 0.95 }));
    },
    // a viola: the same neck on a longer, broader body
    qt_viola: function () {
      return G('translate(3.6 28.4) rotate(-45)', fiddle('#c99166', { L: 19.4, W: 6.6, N: 6, w: 1.45, t: 1.05 }));
    },
    // a cello, standing: deep in the body, a long neck, and the spike it stands on
    qt_cello: function () {
      return P('M15.6 24.6L15.1 30.8', { sw: 1.6 }) + P('M14.4 27H16.2', { sw: 1.2 }) +
        G('translate(15.6 25.2) rotate(-88) scale(.95)', fiddle('#d69c68', { L: 15.6, W: 8, N: 4.8, w: 1.5, t: 1.05 }));
    },
    // the player’s chair: bentwood, a loop for a back, a cane seat, a ring between the legs, felt on its feet
    qt_chair: function () {
      return P('M10.2 16.6C9.2 10.6 9.8 3.8 16 3.8C22.2 3.8 22.8 10.6 21.8 16.6') +
        thin('M12.2 16.2C11.6 11.6 12.2 6.4 16 6.4C19.8 6.4 20.4 11.6 19.8 16.2', 1.2) +
        P('M9 18.4L7.2 29.2M23 18.4L24.8 29.2M12.4 19.4L12.8 27.6M19.6 19.4L19.2 27.6') +
        E(16, 23.8, 7.4, 1.9, { sw: 1.2 }) +
        A('M16 14.4C20.8 14.4 24.6 15.6 24.6 17.2C24.6 18.8 20.8 20 16 20C11.2 20 7.4 18.8 7.4 17.2C7.4 15.6 11.2 14.4 16 14.4Z', '#e8d29c') +
        P('M11 16.2l1.6 1.8M14 15.6l1.8 2.6M17.4 15.6l1.8 2.6M20.6 16l1.4 1.8', { sw: 0.8, o: '.7' }) +
        P('M6.2 29.6H8.2M23.8 29.6H25.8', { sw: 2.2 });
    },
    // the iron music stand: a desk with a lip, a candle on each arm, lit, and three feet
    qt_stand: function () {
      return P('M7.4 6.4H24.6L23.4 15.4H8.6Z') + P('M7.6 15.4H24.4V17.2H7.6Z', { sw: 1.3 }) +
        thin('M10.6 9.4H21.4M10.8 12.2H21.2', 0.9) +
        P('M16 17.2V27M16 27L10 30.2M16 27L22 30.2M16 27V30.6') +
        P('M8 12H4.6V10.6M24 12H27.4V10.6', { sw: 1.3 }) + R(3.7, 6.4, 1.8, 4.2, 0.3, { sw: 1.1 }) + R(26.5, 6.4, 1.8, 4.2, 0.3, { sw: 1.1 }) +
        A('M4.6 1.8C3.6 3.2 3.6 4.6 4.6 5.4C5.6 4.6 5.6 3.2 4.6 1.8ZM27.4 1.8C26.4 3.2 26.4 4.6 27.4 5.4C28.4 4.6 28.4 3.2 27.4 1.8Z', '#f5d98a', { sw: 1 });
    },
    // an old upright with its front off: the hammers in a row like teeth, and the keys
    qt_piano: function () {
      return A('M4.6 4.4H27.4V17H4.6Z', '#cfae88') + P('M3.6 4.4H28.4', { sw: 1.8 }) +
        P('M7 7.4H25V14.4H7Z', { sw: 1.1 }) +
        thin('M9 14.4V10.6M11.4 14.4V10.6M13.8 14.4V10.6M16.2 14.4V10.6M18.6 14.4V10.6M21 14.4V10.6M23.2 14.4V10.6', 0.9) +
        [9, 11.4, 13.8, 16.2, 18.6, 21, 23.2].map(function (x) { return R(x - 0.9, 8.8, 1.8, 1.9, 0.5, { sw: 0.8, f: 'currentColor' }); }).join('') +
        P('M2.8 17H29.2V20.6H2.8Z') +
        thin('M6.2 17V20.6M9.6 17V20.6M13 17V20.6M16.4 17V20.6M19.8 17V20.6M23.2 17V20.6M26.4 17V20.6', 0.8) +
        P('M4.6 20.6V29.6M27.4 20.6V29.6M4.6 24.4H27.4') + P('M3.6 29.6H6.4M25.6 29.6H28.4', { sw: 1.8 });
    },
    // a black violin case, the cheap kind, looked after: shaped to the fiddle, a handle, two catches, half a label
    qt_case: function () {
      return G('rotate(-32 16 16)',
        P('M2 16C2 10 6 8.8 10 9.6C14 10.4 18 12.6 26 13C28.2 13.1 29.6 14.4 29.6 16C29.6 17.6 28.2 18.9 26 19C18 19.4 14 21.6 10 22.4C6 23.2 2 22 2 16Z', { f: 'currentColor', fo: '.34' }) +
        thin('M3.6 16H29.4', 0.9) +
        P('M11.6 9.9Q13.6 6.6 15.6 10.6', { sw: 1.3 }) +
        R(7.4, 14.9, 1.8, 2.2, 0.3, { sw: 1 }) + R(21.4, 14.9, 1.8, 2.2, 0.3, { sw: 1 }) +
        A('M13 17.6L17.6 17.4L17.8 20.6L14.6 21.2L13.4 20Z', '#efe2bf', { sw: 1 }));
    },
    // the back of the band room shelf: cases of every shape, put away by somebody who couldn’t see
    qt_cases: function () {
      return A('M2 25.6H30V28H2Z', '#d8b98a', { sw: 1.3 }) + P('M4.6 28V30.6M27.4 28V30.6') +
        P('M3 25.6V20.6H14.6L20 18.4V25.6Z') + thin('M4.6 23H13.6', 0.9) +
        P('M21.6 25.6C19.6 21.4 20.4 17.2 22.6 15.4C21.4 12.6 21.6 8 23.6 5.4C24.6 4.2 26.6 4.2 27.6 5.4C29.6 8 29.8 12.6 28.6 15.4C30.8 17.2 31.4 21.4 29.6 25.6Z') +
        thin('M25.6 6.6V24', 0.9) +
        P('M4.6 20.6V16.4C4.6 15.6 5.2 15 6 15H12.6C13.4 15 14 15.6 14 16.4V20.6', { sw: 1.3 }) + P('M8 15V13.8H10.6V15', { sw: 1.1 });
    },

    // ---------------------------------------------------------------- the house and its machinery
    // the iron: a gray wall across the arch, riveted, painted into a curtain, its name along it
    qt_iron: function () {
      return P('M2.6 29.6V8.4Q16 .8 29.4 8.4V29.6') +
        A('M5.6 29.6V10.4Q16 4.6 26.4 10.4V29.6Z', '#c4cad2', { sw: 1.2 }) +
        P('M9.6 15H22.4', { sw: 2, dash: '2 1.2' }) +
        thin('M9 20.4Q10 25 9.2 29.6M13.4 19.6Q14.4 24.6 13.6 29.6M18.6 19.6Q17.6 24.6 18.4 29.6M23 20.4Q22 25 22.8 29.6', 0.8) +
        [8, 12, 16, 20, 24].map(function (x) { return D(x, 11.2 + Math.abs(x - 16) * 0.24, 0.5); }).join('') +
        P('M1.4 29.6H30.6');
    },
    // the winch of the iron: a brass hand wheel, the drum behind it with its wire rope going up, a brake
    qt_winch: function () {
      return P('M2.6 29.6H29.4') +
        R(14.6, 11.4, 12.4, 8.4, 1, { sw: 1.4 }) + thin('M16.4 11.6L18.2 19.6M19 11.6L20.8 19.6M21.6 11.6L23.4 19.6M24.2 11.6L26 19.6', 0.9) +
        P('M22.6 11.4V1.6', { sw: 1.4 }) +
        P('M20.8 19.8L17.6 29.6M20.8 19.8L24 29.6') +
        P('M27 17.6L30 7.4', { sw: 1.4 }) + C(30, 6.4, 1.1, { sw: 1.1 }) +
        AC(10, 17.4, 6.8, '#e6c77e') + C(10, 17.4, 1.6, { sw: 1.2 }) +
        thin('M10 15.8V10.6M10 19V24.2M8.4 17.4H3.2M11.6 17.4H16.8M8.9 16.3L5.2 12.6M11.1 18.5L14.8 22.2M8.9 18.5L5.2 22.2M11.1 16.3L14.8 12.6', 1) +
        P('M10 24.2L7 29.6M10 24.2L13 29.6');
    },
    // the gas table: a pipe with five taps hanging from it, and a gauge over them like a ship’s
    qt_gas: function () {
      return R(1.6, 17.8, 28.8, 3, 1.4) +
        [5.2, 10.6, 16, 21.4, 26.8].map(function (x) { return P('M' + r2(x - 1.2) + ' 20.8H' + r2(x + 1.2) + 'V24H' + r2(x - 1.2) + 'Z', { sw: 1.1 }) + P('M' + r2(x - 2.2) + ' 25.6H' + r2(x + 2.2) + 'M' + x + ' 24V25.6', { sw: 1.6 }) + thin('M' + x + ' 27.4v1.4', 1); }).join('') +
        P('M16 17.8V14.2', { sw: 1.4 }) +
        AC(16, 8.6, 5.6, '#e6c77e') + C(16, 8.6, 4, { sw: 0.8, dash: '.6 1.5' }) +
        P('M16 8.6L18.8 5.8', { sw: 1.3 }) + D(16, 8.6, 0.8);
    },
    // the prompt desk: tall and sloping, a book a foot thick on it, one locked drawer, the green lamp
    qt_desk: function () {
      return P('M4 12.4L25.6 9.2L27.4 12.6L5.8 15.8Z') +
        P('M5.8 15.8V23.4H27.4V12.6') + R(9.4, 17.2, 13.2, 4.4, 0.6, { sw: 1.2 }) + D(16, 18.8, 0.7) + thin('M16 19.2V20.4M14.6 18.2l-.8-.6M17.4 18.2l.8-.6', 0.8) +
        P('M7 23.4V30.2M26.2 23.4V30.2') +
        P('M7.4 11.6L17.8 10L18.6 12.6L8.2 14.2Z', { sw: 1.2 }) + thin('M7.8 12.8L18.2 11.2', 0.8) +
        P('M23.6 9.6V4.6', { sw: 1.2 }) + A('M20 4.8H27.2L25.6 1.6H21.6Z', '#a9cdb0', { sw: 1.2 });
    },
    // ---------------------------------------------------------------- papers
    // the letter, out of its envelope: good cream paper, a clear upright hand that doesn’t join up
    qt_letter: function () {
      return P('M2.6 11.6H20.6V27.4H2.6Z') + thin('M2.6 11.6L11.6 19.4L20.6 11.6', 1.1) +
        A('M11.6 4.2H28.8V25.2H11.6Z', PAPER) +
        words(14, 26.4, 8.6, 3) + words(14, 26.4, 11.6, 7) + words(14, 26.4, 14.6, 11) + words(14, 25, 17.6, 5) + words(20, 26.4, 21.6, 9, 1.2);
    },
    // a printed part: eight pages gone soft with other people’s thumbs, the title in a frame, the staves
    qt_part: function () {
      return A('M6.4 3.4H25.6V24.8L22.4 28.6H6.4Z', '#dfe5dc') + thin('M8.4 3.4V28.6', 1) + P('M22.4 28.6V24.8H25.6', { sw: 1.1 }) +
        R(11.2, 6, 11.4, 5.4, 0.4, { sw: 1.1 }) + P('M13.4 8.7H20.4', { sw: 1.6 }) +
        staff(10.6, 23.6, 14.2, 1.1) + staff(10.6, 21, 21, 1.1) +
        D(13.4, 16.4, 0.8) + D(16, 15.3, 0.8) + D(18.6, 17, 0.8) + D(13.6, 23.2, 0.8) + D(17.2, 22.1, 0.8);
    },
    // a plain white card, standing up, in the same clear upright hand
    qt_card: function () {
      return G('rotate(-6 16 16)', P('M4.4 9.6H27.6V24.4H4.4Z') + words(7.4, 24.6, 14, 4) + words(7.4, 24.6, 17.2, 8) + words(7.4, 18.6, 20.4, 2)) +
        thin('M6.6 27.6L26.6 25.6', 0.9);
    },
    // seven bars of music on seven strips of paper, set out side by side
    qt_strips: function () {
      var out = '', i;
      for (i = 0; i < 7; i++) {
        var row = i < 4 ? 0 : 1, col = row ? i - 4 : i, x = (row ? 6.4 : 2.6) + col * 6.9, y = row ? 17.6 : 6.6;
        out += A('M' + r2(x) + ' ' + y + 'h5.8v8h-5.8Z', OLD, { sw: 1.1 }) + staff(x + 0.6, x + 5.2, y + 1.8, 1.1, 0.6) +
          D(x + 2 + (i % 3) * 0.7, y + 2.4 + ((i * 5) % 4) * 0.9, 0.75);
      }
      return out;
    },
    // the title page: music paper rolled for so long it won’t lie flat, a title, a list under it
    qt_page: function () {
      return A('M7 6.6H25V24.6C25 26.8 23.6 28 21.8 28C20 28 18.8 26.8 18.8 25.2H7Z', OLD) +
        P('M7 6.6C5.2 6.6 4.4 5.6 4.4 4.4C4.4 3.2 5.4 2.4 7 2.4H25C26.6 2.4 27.6 3.2 27.6 4.4C27.6 5.6 26.6 6.6 25 6.6', { sw: 1.3 }) +
        thin('M18.8 25.2C18.8 24 20 23.2 21.2 23.6', 1) +
        P('M10.4 10.6H21.6', { sw: 1.7 }) + thin('M12.2 13.4H19.8', 1) +
        words(10, 15.4, 17, 2, 0.8) + words(16.6, 22, 17, 6, 0.8) + words(10, 15.4, 19.4, 4, 0.8) + words(16.6, 22, 19.4, 8, 0.8) + words(10, 15.4, 21.8, 12, 0.8);
    },
    // half a sheet of a club’s notepaper: a crest at the top, and a big easy hand, joined all the way
    qt_agree: function () {
      return A('M3.4 7.4H28.6V25.6H3.4Z', '#d9e2ec') +
        P('M14.6 9.4H17.4V11.6C17.4 12.6 16.8 13.2 16 13.6C15.2 13.2 14.6 12.6 14.6 11.6Z', { sw: 1 }) +
        loops(6.6, 25.4, 16.6, 1.1) + loops(6.6, 23.4, 19.6, 1.1) +
        P('M15.6 23.4Q18.6 21 20.6 23Q22.4 24.6 25.4 22.4', { sw: 1.2 });
    },
    // an old program, folded: the bill of the evening, and penciled notes all down the margin
    qt_program: function () {
      return P('M16.8 5L25.6 3.8V26.8L16.8 28.2', { sw: 1.3 }) + A('M5 3.8L16.8 5V28.2L5 26.8Z', '#f1dcaa') +
        P('M7.4 7.4L14.6 8.2', { sw: 1.7 }) + thin('M7.4 10L14.6 10.8', 0.9) +
        thin('M7.6 14L12.6 14.5M8.6 17.4L11.6 17.7M7.6 20.8L12.6 21.3', 1) +
        P('M19 8.2q.8-1 1.6 0t1.6 0M19 11.2q.8-1 1.6 0M19 14.2q.8-1 1.6 0t1.6 0t1.4-.2M19 17.2q.8-1 1.6 0t1.6 0M19 20.2q.8-1 1.6 0M19 23.2q.8-1 1.6 0t1.6 0', { sw: 0.8, o: '.75' });
    },
    // a gentleman’s visiting card, its front scratched out, the corner turned
    qt_lightcard: function () {
      return G('rotate(-10 16 16)', P('M3.6 9.4H26.4L28.4 11.4V22.6H3.6Z') + thin('M26.4 9.4V11.4H28.4', 0.9) +
        thin('M8 14.6H24', 1) + P('M7 13.2L9 16.4L11 12.8L13 16.6L15 12.8L17 16.6L19 12.8L21 16.4L23 12.8L25 16', { sw: 1.5 }) +
        thin('M11.6 19.8H20.4', 0.8));
    },
    // a florist’s card with a gilt edge, wired on to an iron bar
    qt_cagecard: function () {
      return P('M4.6 1.6V30.4', { sw: 2.2 }) +
        G('rotate(8 18 16)', A('M9.4 8.6H28.6V24.4H9.4ZM11.2 10.4V22.6H26.8V10.4Z', '#ecd184', { fr: 'evenodd', sw: 1.2 }) + C(12.6, 12, 0.7, { sw: 0.8 }) +
          words(14.2, 24.6, 15.6, 5, 0.8) + words(14.2, 24.6, 18.4, 9, 0.8)) +
        P('M12.4 11.6C9.8 11 6.6 10.6 4.6 11.6C3.4 12.6 5.6 14 7.2 12.4C8 11.6 6.8 10.4 6 11.2', { sw: 1 });
    },
    // the last sheet of a cello part, in manuscript: bass clefs, and eight bars’ rest at the foot, written in
    qt_rests: function () {
      var rests = '', i;
      for (i = 0; i < 4; i++) rests += P('M' + r2(8.6 + i * 4.4) + ' 23.4h2', { sw: 1.5 }) + P('M' + r2(8 + i * 4.4) + ' 20.6q.8-.8 1.6 0t1.4 0', { sw: 0.6, o: '.75' });
      return A('M6.2 3.6H25.8V28.4H6.2Z', OLD) +
        staff(7.6, 24.4, 6, 1.05) + bassClef(8.4, 6, 1.05) + thin('M15 10.6q1 -2.4 2 -1M19 9.6l1 1', 0.9) +
        staff(7.6, 24.4, 12.8, 1.05) + bassClef(8.4, 12.8, 1.05) + D(15.6, 14.4, 0.7) + D(19, 15.4, 0.7) + D(22, 13.9, 0.7) +
        staff(7.6, 24.4, 21.2, 1.05) + rests + thin('M12.6 21.2V25.4M17 21.2V25.4M21.4 21.2V25.4', 0.8);
    },
    // a letter never sent, and in it a marigold pressed as flat as a stamp
    qt_bloom: function () {
      return P('M5.4 4H26.6V28H5.4Z') + thin('M5.4 16H26.6', 0.8) +
        words(8, 24, 7.6, 3, 0.8) + words(8, 20, 10.2, 7, 0.8) + words(8, 14.6, 19.6, 11, 0.8) + words(8, 13.6, 22.4, 5, 0.8) +
        bloom(20.4, 21.4, 4.6, '#f2b45a');
    },
    // four big white banknotes rolled up as tight as a cigarette, and a slip of paper around them
    qt_fivers: function () {
      return G('rotate(-30 16 16)',
        A('M6.4 12.2H26.4A1.6 3.8 0 0 1 26.4 19.8H6.4Z', '#eef0e4') + E(6.4, 16, 1.7, 3.8, { sw: 1.3 }) +
        P('M6.4 16m-.6 0a.6 1.4 0 1 1 .6 1.4a1.2 2.6 0 1 1 -.4 -3.8', { sw: 0.8 }) +
        thin('M9 13.6q2.4 .8 4.8 0M20.2 13.6q2.4 .8 4.8 0M9.6 18.4q2 .6 4 0M20.8 18.4q2 .6 4 0', 0.7) +
        P('M11.6 12.1H16.4V19.9H11.6Z', { sw: 1.2 }) + thin('M12.6 14.8q.9-.8 1.6 0t1 0M12.6 17.2q.9-.8 1.6 0', 0.8) +
        P('M20.2 16.6h3M20.8 16.6V14.8A1.3 1.3 0 0 1 23.2 14.2M19.8 18.4h3.8', { sw: 1 }));
    },
    // the return half: a small green card, third class, never clipped
    qt_ticket: function () {
      return A('M5.2 9H26.8V23H5.2Z', GREEN) +
        P('M8.2 12.8Q10.4 11 12.2 12.6Q13.2 14.6 10.4 15.8Q13.4 16.6 12.6 18.8Q10.6 21 8 19.2', { sw: 1.5 }) +
        thin('M15.6 12.4H24M15.6 15H22.4M15.6 17.6H24M15.6 20.2H20.6', 0.9) + P('M5.2 11.2H26.8M5.2 20.8H26.8', { sw: 0.7, dash: '0.8 1' });
    },
    // a roll of tracing paper, a bit of string round it, a word or two on the outside in blue chalk
    qt_plan: function () {
      return G('rotate(-35 16 16)',
        A('M4.6 12.4H26.4A1.8 3.6 0 0 1 26.4 19.6H4.6Z', '#e2ebee') + E(4.6, 16, 1.9, 3.6, { sw: 1.3 }) +
        P('M4.6 16m-.5 0a.5 1.2 0 1 1 .5 1.2a1.1 2.3 0 1 1 -.3 -3.4', { sw: 0.8 }) +
        P('M21.6 12.4V19.6', { sw: 1.3 }) +
        P('M8.6 14.4h2.4M12 14.4h1.6M8.6 17h3.6', { sw: 1.2, o: '.7' })) +
        P('M19.6 21.6q-1.6 3-.2 5.2M20.4 21.6q2 2.6 4.6 2.8', { sw: 1.1 });
    },
    // ---------------------------------------------------------------- small things
    // a pair of gray wool gloves, darned at both thumbs in very small stitches
    qt_gloves: function () {
      var darn = thin('M20.8 13.2l2.2 1.6M20.8 15l2 1.4M21.4 12.4l.2 4.6M22.6 12.8l-.2 4', 0.7);
      return G('translate(-4.6 2.2) rotate(-14 16 18)', A(k.GLOVE_D, '#c9ccd2', { sw: 1.3 }) + darn + thin('M10.6 24.4H20.2M10.6 26.4H20.2', 0.8)) +
        G('translate(4.6 .6) rotate(12 16 18)', A(k.GLOVE_D, '#c9ccd2', { sw: 1.3 }) + darn + thin('M10.6 24.4H20.2M10.6 26.4H20.2', 0.8));
    },
    // a silver sixpence, the old Queen on it, young, a milled edge
    qt_sixpence: function () {
      return AC(16, 16, 10.4, '#d5dae0') + C(16, 16, 9, { sw: 0.8, dash: '.5 1.1' }) +
        P('M12.8 22.2C12 20 11.8 18.4 12.4 17L11.2 15.8L12.6 15C12.8 12 14.6 10.2 17.2 10.2C20 10.2 21.8 12.4 21.6 15.2C21.4 17.2 20.4 18.6 19.4 19.6L19.8 22.2', { sw: 1.2 }) +
        C(20, 13, 1.6, { sw: 1 }) + thin('M14.6 13.2Q17 11.6 19.2 12.4M13.4 17.6h1.2', 0.8);
    },
    // a small brass key, and a paper tag tied to it
    qt_key: function () {
      return AC(9, 21.4, 4, BRASS, { sw: 1.4 }) + C(9, 21.4, 1.5, { sw: 1.1 }) +
        P('M12 18.4L24.2 6.2', { sw: 1.7 }) + P('M20.8 9.6L23.4 12.2M23 7.4L25.6 10', { sw: 1.5 }) +
        P('M6.4 18.6C5.4 14 7 10.4 10.4 9', { sw: 0.9 }) +
        G('rotate(-24 9 7)', P('M7.2 4.2H15.4V9.8H7.2L5.2 7Z', { sw: 1.1 }) + C(7.4, 7, 0.6, { sw: 0.8 }) + thin('M9.6 6.2H13.6M9.6 8H12.4', 0.8));
    },
    // opera glasses: two short barrels that widen toward you, a focusing wheel between them, brass at both ends
    qt_glasses: function () {
      var barrel = function (x) {
        return P('M' + r2(x - 3) + ' 9.6H' + r2(x + 3) + 'L' + r2(x + 4.6) + ' 23.4H' + r2(x - 4.6) + 'Z', { f: 'currentColor', fo: '.16' }) +
          A('M' + r2(x - 2.4) + ' 5.6H' + r2(x + 2.4) + 'V9.6H' + r2(x - 2.4) + 'Z', BRASS, { sw: 1.2 }) +
          A('M' + r2(x - 4.8) + ' 23.4H' + r2(x + 4.8) + 'V26.8H' + r2(x - 4.8) + 'Z', BRASS, { sw: 1.3 });
      };
      return barrel(9.4) + barrel(22.6) + R(13.6, 10.4, 4.8, 3.2, 1.2, { sw: 1.2 }) + thin('M14.8 10.4v3.2M16 10.4v3.2M17.2 10.4v3.2', 0.7) +
        P('M13.2 18.6H18.8', { sw: 1.5 });
    },
    // a tortoiseshell hairpin, one of its legs broken short
    qt_hairpin: function () {
      var d = 'M13.6 29C14.2 26.4 12.8 24.4 13.6 21.6C14.4 18.8 13 16.4 13.8 13.6C14.4 11 13.6 8 14 5.6C14.2 3.8 15 3 16 3C17 3 17.8 3.8 18 5.6C18.4 8 17.6 11 18.2 13.6C18.8 16.2 17.6 18.2 18.2 20.4';
      return P(d, { sw: 3.6 }) + P(d, { s: '#d6a468', sw: 1.8 }) +
        P('M18.2 20.4l.9.5l-.7.8l.7.6', { sw: 1.2 }) +
        D(13.7, 22.4, 0.5) + D(13.9, 14.8, 0.5) + D(16, 3.2, 0.5) + D(17.9, 10.8, 0.5);
    },
    // a flat tobacco tin, the lid open, the paint worn off at the corners, four little rolls inside
    qt_tin: function () {
      return A('M5.4 3.6H26.6C27.7 3.6 28.6 4.5 28.6 5.6V13.4H3.4V5.6C3.4 4.5 4.3 3.6 5.4 3.6Z', '#c3d6b2') +
        E(16, 8.6, 6, 2.6, { sw: 1 }) + thin('M12.6 8.6h6.8', 0.8) +
        P('M3.8 4.8l1.2-.9M27 3.9l1.3 1.2', { sw: 0.8, dash: '.4 .8' }) +
        P('M3.4 14.6H28.6V26.4C28.6 27.5 27.7 28.4 26.6 28.4H5.4C4.3 28.4 3.4 27.5 3.4 26.4Z') +
        [8.6, 13.2, 17.8, 22.4].map(function (x) { return C(x + 0.6, 21.6, 2.1, { sw: 1.1 }) + P('M' + r2(x + 0.6) + ' 21.6m-.7 0a.7.7 0 1 1 .7.7', { sw: 0.7 }) + thin('M' + r2(x - 0.6) + ' 18.6l.6 1.6', 0.8); }).join('');
    },
    // a school slate in a wooden frame, hanging off the banister by its string, the chalk tied on, a sum in capitals
    qt_slate: function () {
      return P('M8 9L16 3L24 9', { sw: 1 }) + D(16, 3, 0.9) +
        A('M4.6 9H27.4V26.6H4.6ZM7 11.4V24.2H25V11.4Z', WOOD, { fr: 'evenodd' }) +
        P('M7 11.4H25V24.2H7Z', { f: 'currentColor', fo: '.16', sw: 0.8 }) +
        thin('M9.4 14.6h3.4M11.1 12.9v3.4M14.6 14.6h4M20.6 13.2v3M9.4 19.6h3.2M11 18v3.2M14.6 19h3.2M14.6 20.6h3.2M19.8 18.2l2.4 2.6', 1) +
        P('M27.4 24.2C29.6 25.2 29.8 27.4 28.6 29', { sw: 0.9 }) + G('rotate(30 28 29.4)', R(26.6, 28.6, 3.4, 1.6, 0.4, { sw: 1 }));
    },
    // the ledger for 1891: tall, green, leather at the corners, the year on its spine
    qt_ledger: function () {
      return A('M9.6 3.4H25.4C26.2 3.4 26.8 4 26.8 4.8V27.2C26.8 28 26.2 28.6 25.4 28.6H9.6Z', '#a8cf9f') +
        P('M5.2 4.6Q5.2 3.4 6.4 3.4H9.6V28.6H6.4Q5.2 28.6 5.2 27.4Z') +
        thin('M5.2 7.6H9.6M5.2 24.4H9.6', 1.3) + R(5.9, 12.4, 3, 6.4, 0.3, { sw: 0.9 }) + thin('M7.4 13.8v3.6', 0.8) +
        P('M22.4 3.4L26.8 7.8M22.4 28.6L26.8 24.2', { sw: 1.1 }) +
        R(13.6, 9.6, 9, 4.2, 0.5, { sw: 1 }) + thin('M15.4 11.7H21.2', 0.9);
    },
    // a card folded to stand up by itself: WET FLOOR, in capitals that don’t hold on to each other
    qt_wet: function () {
      return P('M4 27.4L9.2 5.4H22.8L28 27.4Z') + thin('M22.8 5.4L25.6 6.6L30.2 26.2L28 27.4', 1) +
        P('M9.8 12.4L10.9 17.6L12.2 14.4L13.5 17.6L14.6 12.4M16.6 12.4V17.6M16.6 12.4H19M16.6 15H18.6M16.6 17.6H19M20.6 12.4H23.8M22.2 12.4V17.6', { sw: 1.3 }) +
        words(9.4, 23.4, 21.4, 6, 1.1) + thin('M2 28.6H30', 0.9);
    },
    // the company photograph, mounted: the band of that year in a row, with their arms folded
    qt_photo: function () {
      var out = '', i;
      for (i = 0; i < 6; i++) { var x = 8.4 + i * 3.04; out += C(x, 13.4, 1.15, { sw: 0.9 }) + P('M' + r2(x - 1.35) + ' 20C' + r2(x - 1.35) + ' 16.6 ' + r2(x + 1.35) + ' 16.6 ' + r2(x + 1.35) + ' 20', { sw: 0.9 }); }
      return P('M2.6 4.4H29.4V27.6H2.6Z') + A('M5.6 7.2H26.4V21.4H5.6Z', '#dcc4a2', { sw: 1.1 }) + out +
        thin('M5.6 18.4H26.4', 0.6) + thin('M11 24.4H21', 1);
    },
    // a spike on the desk, and everything that’s been answered, stuck on it
    qt_spike: function () {
      var sheet = function (y, f) {
        return P('M3.6 ' + r2(y) + 'L18.6 ' + r2(y - 3.4) + 'L28.4 ' + r2(y + 0.6) + 'L13.4 ' + r2(y + 4) + 'Z', f ? { f: f, fo: '.85', sw: 1.2 } : { sw: 1.1 });
      };
      return E(16, 27.4, 7.6, 2) + P('M16 27.4V23.8', { sw: 1.6 }) +
        sheet(19.6) + sheet(16.8) + sheet(14, PAPER) + thin('M9.4 14.4L17.4 12.6M12.2 16.4L19.4 14.8', 0.8) +
        P('M16 14.6V2.6', { sw: 1.6 }) + D(16, 14.6, 0.9);
    },
    // the gallery rail: turned on a lathe, five ridges along it, and seven nicks cut in it with a knife
    qt_rail: function () {
      return G('rotate(-8 16 16)',
        A('M2 10.6H30V21.4H2Z', WOOD) + thin('M2 12.6H30M2 14.6H30M2 16.6H30M2 18.6H30', 0.7) +
        [6.4, 9.6, 12.4, 15.8, 19.2, 22.2, 25.4].map(function (x) { return P('M' + x + ' 15.2v2.8', { sw: 1.5 }); }).join('') +
        P('M7 21.4V30M25 21.4V30', { sw: 1.3 }));
    },
    // a red velvet cushion with a dent in it, tassels at the corners
    qt_cushion: function () {
      return A('M4.6 10.2Q16 6.6 27.4 10.2Q29.6 16 27.4 21.8Q16 25.4 4.6 21.8Q2.4 16 4.6 10.2Z', RED) +
        thin('M10.2 14.2Q16 19.2 21.8 14.2', 1.1) + thin('M12.2 12.4Q16 10.8 19.8 12.4', 0.8) +
        P('M4.6 10.2L2.4 8.2M27.4 10.2L29.6 8.2M4.6 21.8L2.4 23.8M27.4 21.8L29.6 23.8', { sw: 1.5 });
    },
    // the box across the house: drapes, a gilt front, somebody sitting very still in the dark, one small red light
    qt_farbox: function () {
      return P('M3 4.6H29', { sw: 1.6 }) + P('M3 4.6q2.2 2.4 4.4 0t4.4 0t4.4 0t4.4 0t4.4 0t4.4 0', { sw: 1.1 }) +
        P('M7.4 7.6H24.6V21.4H7.4Z', { f: 'currentColor', fo: '.22', sw: 1 }) +
        C(16.6, 12.4, 2.2, { sw: 1.2 }) + P('M11.8 21.4C12 17.6 14 15.6 16.6 15.6C19.2 15.6 21.2 17.6 21.4 21.4', { sw: 1.2 }) +
        A('M3.4 5.2C5 10 5.6 15.6 4.8 21.6H7.6C8 16 8.6 10 7.8 5.6ZM28.6 5.2C27 10 26.4 15.6 27.2 21.6H24.4C24 16 23.4 10 24.2 5.6Z', RED, { sw: 1.1 }) +
        AC(19.4, 15.6, 1.1, RED, { fo: '1', sw: 0.8 }) +
        P('M3 21.6Q16 25 29 21.6V26.4Q16 29.8 3 26.4Z') + thin('M6 23.6V27.2M10 24.4V28M14 24.8V28.6M18 24.8V28.6M22 24.4V28M26 23.6V27.2', 0.8);
    },
    // the book at the stage door: as big as a paving stone, open, on its chain
    qt_book: function () {
      return A('M2.6 12.4L16 14.6L29.4 12.4V27L16 29.2L2.6 27Z', PAPER) + P('M16 14.6V29.2') +
        thin('M5.4 17L13.4 18.2M5.4 20L13.4 21.2M5.4 23L12 24M18.6 18.2L26.6 17M18.6 21.2L26.6 20M18.6 24.2L24 23.4', 0.9) +
        thin('M9.2 15.4V26.6M22.8 15.4V26.6', 0.6) +
        E(4.6, 10.2, 1.2, 1.8, { sw: 1.1, t: 'rotate(-30 4.6 10.2)' }) + E(6.4, 7.2, 1.2, 1.8, { sw: 1.1, t: 'rotate(-30 6.4 7.2)' }) +
        E(8.2, 4.2, 1.2, 1.8, { sw: 1.1, t: 'rotate(-30 8.2 4.2)' }) + P('M3.6 12.4V11.6', { sw: 1.2 });
    },
    // the painted cloths, stacked against the wall: a moonlit garden at the front, the others behind
    qt_cloths: function () {
      return P('M11 26.4L13.2 3.6H29.6L27.4 26.4', { sw: 1.2 }) + P('M7.4 27.2L9.8 4.6H26.6L24.2 27.2', { sw: 1.2 }) +
        A('M2.4 28.6L5 5.8H22.6L20 28.6Z', '#bccbe4') +
        P('M17.4 9.6a2.4 2.4 0 1 0 1.2 4.2a2 2 0 0 1-1.2-4.2Z', { sw: 1 }) +
        thin('M6.8 21.6Q7.6 17.2 9.4 17.2Q11 17.2 10.6 21.6M11.6 21.6Q12.4 17.2 14.2 17.2Q15.8 17.2 15.4 21.6M4.6 21.6H19.4M3.8 25.4Q8 23.4 12 25.4T19.4 24.6', 0.9) +
        P('M9.2 17V13.4M14 17V13.4', { sw: 0.9 }) + P('M8 13.4H15.4', { sw: 1 }) + thin('M1.6 29.6H30.4', 0.9);
    },
    // the old trap cage: iron, open at the top, one side bent out, a foot deep in dry brown flowers
    qt_cage: function () {
      var fl = '', pts = [[8, 21.4], [11.6, 20.2], [15.2, 21], [18.8, 20], [22.4, 21.2], [9.8, 24.8], [13.4, 24], [17, 25], [20.6, 24.2], [24, 24.8]];
      pts.forEach(function (p) { fl += C(p[0], p[1], 1.2, { sw: 0.8 }); });
      return A('M5 19.6Q16 17.6 26.6 19.4L27.6 28.4H4.6Z', '#d3a46f', { s: 'none' }) + fl +
        P('M3.8 7.2H25.4Q30.8 17.6 27.8 28.4H4.6Z', { sw: 1.5 }) + thin('M6.4 4.6H27.8L25.4 7.2M3.8 7.2L6.4 4.6', 1.1) +
        P('M8 7.2V28.4M12.2 7.2V28.4M16.4 7.2V28.4M20.6 7.2V28.4M24.6 7.2C26.6 14 26.4 21.4 25 28.4', { sw: 1.2 }) +
        thin('M25.4 7.2L27.8 4.6', 1);
    },
    // the wall by the fly floor: brick, and six lines in chalk in a very tidy hand
    qt_wall: function () {
      return A('M2.6 4H29.4V28H2.6Z', '#e6b9a0', { sw: 1.2 }) +
        thin('M2.6 10H29.4M2.6 16H29.4M2.6 22H29.4M10 4V10M20 4V10M5.4 10V16M15 10V16M25 10V16M10 16V22M20 16V22M5.4 22V28M15 22V28M25 22V28', 0.6) +
        words(5, 27, 7.2, 3, 1.2) + words(5, 24, 11.2, 7, 1.2) + words(5, 27, 15.2, 5, 1.2) + words(5, 22, 19.2, 11, 1.2) + words(5, 26, 23.2, 9, 1.2) + words(5, 18, 26.2, 4, 1.2);
    },
    // a square lid in the stage floor, old oak, two iron bolts shot across it
    qt_lid: function () {
      return thin('M1.6 4.6H30.4M1.6 27.4H30.4', 0.8) +
        A('M5.4 5.4H26.6V26.6H5.4Z', WOOD) + thin('M10.7 5.4V26.6M16 5.4V26.6M21.3 5.4V26.6', 0.8) +
        R(2.6, 9, 6.4, 3.2, 0.6, { sw: 1.2 }) + P('M4.6 10.6H12.6', { sw: 1.9 }) + D(12.6, 10.6, 1) +
        R(23, 19.8, 6.4, 3.2, 0.6, { sw: 1.2 }) + P('M27.4 21.4H19.4', { sw: 1.9 }) + D(19.4, 21.4, 1);
    },
    // old stage weights: flat iron, a slot at one end, a number cast in the top
    qt_weights: function () {
      var slab = function (y, top) {
        return A('M4 ' + y + 'H28V' + r2(y + 1.4) + 'H25.6A1.2 1.2 0 0 0 25.6 ' + r2(y + 3.8) + 'H28V' + r2(y + 5.2) + 'H4Z', IRON, { sw: 1.3 }) +
          (top ? P('M11.6 ' + r2(y - 1.8) + 'H20.4', { sw: 0.9 }) + P('M13.6 ' + r2(y - 3.6) + 'v1.4M15.8 ' + r2(y - 3.6) + 'h1.8v1.4h-1.8', { sw: 0.9 }) : '');
      };
      return slab(23, false) + slab(17.4, false) + slab(11.8, true) +
        P('M4 11.8L6.4 9.4H30.4L28 11.8M30.4 9.4V14.4', { sw: 1.2 });
    },
    // the sandbags, numbered, and the balance on its hook
    qt_bags: function () {
      var bag = function (x, y, s) {
        return A('M' + r2(x - 4.8 * s) + ' ' + r2(y) + 'C' + r2(x - 5.8 * s) + ' ' + r2(y - 5.6 * s) + ' ' + r2(x - 3.6 * s) + ' ' + r2(y - 9 * s) + ' ' + r2(x - 1.2 * s) + ' ' + r2(y - 9.6 * s) +
          'L' + r2(x - 1.8 * s) + ' ' + r2(y - 11.6 * s) + 'H' + r2(x + 1.8 * s) + 'L' + r2(x + 1.2 * s) + ' ' + r2(y - 9.6 * s) + 'C' + r2(x + 3.6 * s) + ' ' + r2(y - 9 * s) + ' ' + r2(x + 5.8 * s) + ' ' + r2(y - 5.6 * s) + ' ' + r2(x + 4.8 * s) + ' ' + r2(y) + 'Z', '#e3cf9c', { sw: 1.3 }) +
          P('M' + r2(x - 1.6 * s) + ' ' + r2(y - 9.8 * s) + 'H' + r2(x + 1.6 * s), { sw: 1.4 }) + C(x, y - 4.4 * s, 1.5 * s, { sw: 0.9 });
      };
      return P('M22.6 1.4V3.6Q22.6 5 21.4 5', { sw: 1.3 }) + R(20.6, 5, 4, 10.4, 2, { sw: 1.3 }) + thin('M21.8 7.6h1.6M21.8 9.6h1.6M21.8 11.6h1.6', 0.8) +
        P('M22.6 15.4V17.2Q22.6 18.4 21.6 18.4', { sw: 1.2 }) + bag(22.6, 29, 0.92) + bag(8.6, 29, 1.08) + thin('M1.6 29.4H30.4', 0.9);
    },
    // a plaster bust of a composer in a wig, with two chins and a bowler hat, on a lettered plinth
    qt_bust: function () {
      return A('M10.8 13.4C10.2 9.6 12.6 7.4 16 7.4C19.4 7.4 21.8 9.6 21.2 13.4C21 16.8 19 19.2 16 19.2C13 19.2 11 16.8 10.8 13.4Z', '#e4dccb', { sw: 1.3 }) +
        P('M10.8 11.4C8.4 11.8 8 14 9.2 15.2C8 16.6 8.8 18.6 10.8 18.6M21.2 11.4C23.6 11.8 24 14 22.8 15.2C24 16.6 23.2 18.6 21.2 18.6', { sw: 1.2 }) +
        D(14.2, 12.8, 0.6) + D(17.8, 12.8, 0.6) + thin('M14.8 16Q16 16.6 17.2 16M14 18.4Q16 19.6 18 18.4', 0.9) +
        P('M11.4 7.6C11.4 3.2 20.6 3.2 20.6 7.6', { sw: 1.3 }) + P('M8.8 8.2Q16 6.2 23.2 8.2', { sw: 1.6 }) +
        P('M9.6 24.2C9.6 21.4 12 19.8 16 19.8C20 19.8 22.4 21.4 22.4 24.2Z', { sw: 1.3 }) +
        P('M7.6 24.2H24.4V29.4H7.6Z') + thin('M10.6 26.8h1.6M13.8 26.8h1.6M16.8 26.8h1.6M19.8 26.8h1.6', 1);
    },
    qt_beads: function () {
      var s = P('M4.6 6.4H27.4', { sw: 2 }) + P('M4.6 4.6V8.2M27.4 4.6V8.2', { sw: 1.4 }), i, k, x;
      for (i = 0; i < 6; i++) { x = 7.4 + i * 3.44; s += thin('M' + x.toFixed(1) + ' 7V' + (i === 2 || i === 3 ? 23 : 28), 0.7); for (k = 0; k < (i === 2 || i === 3 ? 5 : 6); k++) s += C(x.toFixed(1), (9.8 + k * 3.4 + (i % 2) * 1.2).toFixed(1), 1.25, (i + k) % 3 ? { sw: 0.9 } : { sw: 0.9, f: '#c9a44c' }); }
      return s;
    },
  };

  Art.add('quartet', { portraits: portraits, items: items });

  // ================================================================ QUARTET FOR AN EMPTY HOUSE
  // "Quartet for an Empty House": the rooms of the Marigold that nobody has painted yet, a house shut for the
  // Sunday with the gas turned low. The light in them is a lamp, a candle, a gas jet: everything else is the dark.
  (function (Scene) {
    if (!Scene || !Scene.add || !Scene.kit) return;
    var K = Scene.kit, r1 = K.r1, sh = K.sh, R = K.R, P = K.P, L = K.L, C = K.C, E = K.E, T = K.T, each = K.each, rnd = K.rnd, BRASS = K.colors.BRASS;
    var GOLD = '#c9a24e', GOLD2 = '#e8c878', PLUSH = '#7e2530', PLUSH2 = '#a63a44', NIGHT = '#0b0709', BOARD = '#5b3d27', FLAME = '#ffe7a8';
    // a piece that can be tapped: drawn where it stands, and no bigger than it is
    function own(x, y, w, h, o) { o.svg = '<g transform="translate(' + r1(-x) + ' ' + r1(-y) + ')">' + o.svg + '</g>'; return ['svg', x, y, w, h, o]; }
    function art(svg, cond) { return ['svg', 0, 0, 360, 200, cond ? { svg: svg, if: cond } : { svg: svg }]; }
    function op(k) { return 'opacity="' + k + '"'; }
    function at(x, y, s, svg, rot) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')' + (s !== 1 ? ' scale(' + s + ')' : '') + (rot ? ' rotate(' + rot + ')' : '') + '">' + svg + '</g>'; }
    // what a small flame does to the air around it
    function halo(x, y, r, c, k) { return [1, 0.72, 0.5, 0.32, 0.18].map(function (f) { return E(x, y, r * f, r * f * 0.9, c || '#ffc66a', op(r1((k || 0.08) * 1000) / 1000)); }).join(''); }
    function flame(x, y, s) { s = s || 1; return P('M' + r1(x) + ' ' + r1(y - 4.6 * s) + 'Q' + r1(x + 2 * s) + ' ' + r1(y - 1.4 * s) + ' ' + r1(x + 1.3 * s) + ' ' + r1(y) + 'Q' + r1(x) + ' ' + r1(y + 1 * s) + ' ' + r1(x - 1.3 * s) + ' ' + r1(y) + 'Q' + r1(x - 2 * s) + ' ' + r1(y - 1.4 * s) + ' ' + r1(x) + ' ' + r1(y - 4.6 * s) + 'Z', '#ffd27a', 'class="kps-fire"') + E(x, y - 1 * s, 0.6 * s, 1.3 * s, '#fffbe8'); }
    // a bentwood chair with a cane seat, its feet at x, y; 1 is 60 high. (From the front or the back it is the same chair.)
    function chair(x, y, s, lit) {
      var w = '#3a2416', hi = lit || '#8a5a34', q = function (n) { return r1(n * s); };
      return at(x, y, 1, E(0, 0, q(17), q(3.4), '#000', op(0.3)) +
        L('M' + q(-9) + ' ' + q(-31) + 'L' + q(-11) + ' 0M' + q(9) + ' ' + q(-31) + 'L' + q(11) + ' 0M' + q(-6) + ' ' + q(-29) + 'L' + q(-6.6) + ' ' + q(-3) + 'M' + q(6) + ' ' + q(-29) + 'L' + q(6.6) + ' ' + q(-3), w, Math.max(1, 1.9 * s)) +
        E(0, q(-12), q(10.6), q(2.6), 'none', 'stroke="' + w + '" stroke-width="' + r1(1.3 * s) + '"') +
        E(0, q(-30), q(13.5), q(4.2), w) + E(0, q(-30.6), q(11.6), q(3.2), '#b08a52') + E(q(-2), q(-31.2), q(7), q(1.6), '#d6b376', op(0.55)) +
        L('M' + q(-8.6) + ' ' + q(-31) + 'C' + q(-10) + ' ' + q(-44) + ' ' + q(-13) + ' ' + q(-58) + ' 0 ' + q(-58) + 'C' + q(13) + ' ' + q(-58) + ' ' + q(10) + ' ' + q(-44) + ' ' + q(8.6) + ' ' + q(-31), w, Math.max(1.2, 2.3 * s)) +
        L('M' + q(-5.4) + ' ' + q(-33) + 'C' + q(-6.4) + ' ' + q(-42) + ' ' + q(-7.6) + ' ' + q(-51) + ' 0 ' + q(-51) + 'C' + q(7.6) + ' ' + q(-51) + ' ' + q(6.4) + ' ' + q(-42) + ' ' + q(5.4) + ' ' + q(-33), w, Math.max(0.9, 1.5 * s)) +
        L('M' + q(-7) + ' ' + q(-55) + 'C' + q(-3) + ' ' + q(-57.4) + ' ' + q(3) + ' ' + q(-57.4) + ' ' + q(7) + ' ' + q(-55), hi, Math.max(0.5, 0.8 * s), op(0.8)));
    }
    // a violin, its middle at 0,0, the scroll up; 1 is 36 long. k: 1.14 makes a viola, c its varnish
    function fiddle(c) {
      c = c || '#a4521f';
      return P('M0 -11C5.6 -11 7 -8.4 6 -5.4C5.2 -3.2 4 -2.4 4 0C4 2.2 6.2 3.2 7.2 6.4C8.2 10.2 5.4 12.4 0 12.4C-5.4 12.4 -8.2 10.2 -7.2 6.4C-6.2 3.2 -4 2.2 -4 0C-4 -2.4 -5.2 -3.2 -6 -5.4C-7 -8.4 -5.6 -11 0 -11Z', sh(c, -0.35)) +
        P('M0 -10.2C5 -10.2 6.2 -8 5.3 -5.4C4.6 -3.4 3.3 -2.4 3.3 0C3.3 2.3 5.4 3.4 6.4 6.4C7.3 9.6 4.9 11.6 0 11.6C-4.9 11.6 -7.3 9.6 -6.4 6.4C-5.4 3.4 -3.3 2.3 -3.3 0C-3.3 -2.4 -4.6 -3.4 -5.3 -5.4C-6.2 -8 -5 -10.2 0 -10.2Z', c) +
        E(-2.2, -6, 1.6, 2.6, sh(c, 0.45), op(0.55)) + E(-3, 6.4, 2, 3, sh(c, 0.4), op(0.45)) +
        L('M-2.6 -2.6q-1 1.6 0 3.2t0 3.4M2.6 -2.6q1 1.6 0 3.2t0 3.4', '#1d0f08', 0.6) + R(-1.1, -22, 2.2, 21, '#1a120e', 0.6) + R(-2.2, 6.4, 4.4, 5, '#1a120e', 1.4) + L('M-2.6 2.6H2.6', '#e8d2a2', 0.8) +
        L('M-0.5 -21V10M0.5 -21V10', '#d9d2c2', 0.25, op(0.8)) + R(-1.5, -26.5, 3, 5, sh(c, -0.2), 1) + C(0, -27.6, 1.9, sh(c, -0.15)) + C(0, -27.6, 0.8, sh(c, -0.45)) + L('M-2.2 -24.4h4.4M-2.2 -22.8h4.4', '#1a120e', 0.7);
    }
    function cello(c) {
      c = c || '#8e4219';
      return L('M0 11V17', '#9aa0a4', 0.7) + at(0, 0, 1, P('M0 -11C5.6 -11 7 -8.4 6 -5.4C5.2 -3.2 4.4 -2.4 4.4 0C4.4 2.2 6.2 3.2 7.2 6.4C8.2 10.2 5.4 12.4 0 12.4C-5.4 12.4 -8.2 10.2 -7.2 6.4C-6.2 3.2 -4.4 2.2 -4.4 0C-4.4 -2.4 -5.2 -3.2 -6 -5.4C-7 -8.4 -5.6 -11 0 -11Z', sh(c, -0.35)) +
        P('M0 -10.3C5 -10.3 6.2 -8 5.3 -5.4C4.6 -3.4 3.6 -2.4 3.6 0C3.6 2.3 5.4 3.4 6.4 6.4C7.3 9.6 4.9 11.6 0 11.6C-4.9 11.6 -7.3 9.6 -6.4 6.4C-5.4 3.4 -3.6 2.3 -3.6 0C-3.6 -2.4 -4.6 -3.4 -5.3 -5.4C-6.2 -8 -5 -10.3 0 -10.3Z', c) +
        E(-2.4, -6, 1.6, 2.6, sh(c, 0.45), op(0.5)) + E(-3, 6.4, 2, 3, sh(c, 0.4), op(0.45)) + L('M-2.6 -2.6q-1 1.6 0 3.2t0 3.4M2.6 -2.6q1 1.6 0 3.2t0 3.4', '#1d0f08', 0.5) +
        R(-0.9, -19, 1.8, 18, '#1a120e', 0.5) + R(-1.8, 6.4, 3.6, 4.6, '#1a120e', 1.2) + L('M-2.6 2.6H2.6', '#e8d2a2', 0.7) + R(-1.2, -22.6, 2.4, 4, sh(c, -0.2), 1) + C(0, -23.4, 1.5, sh(c, -0.15)) + C(0, -23.4, 0.6, sh(c, -0.45)));
    }
    // an iron music stand, its foot at x, y, with a candle on either arm; 1 is 58 high
    function stand(x, y, s, lit) {
      var q = function (n) { return r1(n * s); }, ir = '#1c1614';
      return at(x, y, 1, E(0, 0, q(11), q(2.2), '#000', op(0.3)) + L('M0 ' + q(-10) + 'L' + q(-9) + ' 0M0 ' + q(-10) + 'L' + q(9) + ' 0M0 ' + q(-10) + 'L' + q(1) + ' ' + q(2), ir, Math.max(0.8, 1.3 * s)) + L('M0 ' + q(-10) + 'V' + q(-40), ir, Math.max(1, 1.7 * s)) +
        P('M' + q(-13) + ' ' + q(-38) + 'L' + q(13) + ' ' + q(-38) + 'L' + q(11) + ' ' + q(-52) + 'L' + q(-11) + ' ' + q(-52) + 'Z', ir) + P('M' + q(-11.6) + ' ' + q(-39) + 'L' + q(11.6) + ' ' + q(-39) + 'L' + q(10) + ' ' + q(-51) + 'L' + q(-10) + ' ' + q(-51) + 'Z', '#2e2420') +
        R(q(-14), q(-39.5), q(28), q(2.2), '#3a2e26') + (lit ? R(q(-9), q(-50), q(18), q(10.6), '#e9dcbc', 0.4, op(0.85)) + L('M' + q(-7.5) + ' ' + q(-47) + 'h' + q(15) + 'M' + q(-7.5) + ' ' + q(-44.6) + 'h' + q(15) + 'M' + q(-7.5) + ' ' + q(-42.2) + 'h' + q(12), '#8a7a5a', Math.max(0.3, 0.4 * s)) : '') +
        L('M' + q(-11) + ' ' + q(-47) + 'l' + q(-6) + ' ' + q(1) + 'M' + q(11) + ' ' + q(-47) + 'l' + q(6) + ' ' + q(1), GOLD, Math.max(0.6, 1 * s)) +
        R(q(-19), q(-47), q(4), q(1.4), GOLD) + R(q(15), q(-47), q(4), q(1.4), GOLD) + R(q(-18.2), q(-55), q(2.4), q(8), '#f3ead4') + R(q(15.8), q(-55), q(2.4), q(8), '#f3ead4') +
        (lit === false ? '' : halo(q(-17), q(-57), q(9), '#ffcf7a', 0.09) + halo(q(17), q(-57), q(9), '#ffcf7a', 0.09) + flame(q(-17), q(-55.6), s * 0.9) + flame(q(17), q(-55.6), s * 0.9)));
    }
    // the one gas lamp a theater leaves on for itself: a pipe as tall as a person, and a bare flame; 1 is 84 high
    function lamp(x, y, s) {
      var q = function (n) { return r1(n * s); };
      return at(x, y, 1, halo(0, q(-84), q(60), '#ffcf7e', 0.06) + halo(0, q(-84), q(22), '#ffe0a0', 0.12) + E(0, 0, q(8), q(2), '#000', op(0.4)) + E(0, 0, q(5), q(1.6), '#2b2220') + R(q(-2.6), q(-4), q(5.2), q(4), '#2b2220') + L('M' + q(2.6) + ' ' + q(-2.4) + 'h' + q(3.4), '#5a4a40', Math.max(0.8, 1.4 * s)) +
        R(q(-1.2), q(-80), q(2.4), q(77), '#2a2320') + R(q(-0.4), q(-80), q(0.8), q(77), '#7d6a58', 0, op(0.7)) + R(q(-2.4), q(-82), q(4.8), q(2.6), '#4a3a30', 0.6) +
        P('M0 ' + q(-89.6) + 'C' + q(4.6) + ' ' + q(-88.6) + ' ' + q(5) + ' ' + q(-84) + ' ' + q(1.6) + ' ' + q(-82.6) + 'H' + q(-1.6) + 'C' + q(-5) + ' ' + q(-84) + ' ' + q(-4.6) + ' ' + q(-88.6) + ' 0 ' + q(-89.6) + 'Z', '#ffd06a', 'class="kps-fire"') +
        E(0, q(-84.6), q(2.2), q(2.2), '#fff8e0'));
    }
    // the marigold, which is on everything in this building
    function bloom(x, y, r) {
      var ring = function (rr, n) { var s = '', i, a, k = 2 * rr * Math.sin(Math.PI / n) * 0.58; for (i = 0; i <= n; i++) { a = i * 2 * Math.PI / n; s += (i ? 'A' + r1(k) + ' ' + r1(k) + ' 0 0 1 ' : 'M') + r1(x + Math.cos(a) * rr) + ' ' + r1(y + Math.sin(a) * rr * 0.6); } return s + 'Z'; };
      return P(ring(r * 0.9, 13), '#d9791f') + P(ring(r * 0.64, 11), '#ee9c33') + P(ring(r * 0.38, 8), '#f7bd55') + E(x, y, r * 0.16, r * 0.1, '#8a4a1c');
    }
    // the house, seen from the stage: rows of red going up into the dark, and the boxes with a lamp each
    function house(x0, x1, top, foot) {
      var s = R(x0, top, x1 - x0, foot - top, '#120a0c'), i, mid = (x0 + x1) / 2, w = x1 - x0;
      for (i = 0; i < 7; i++) { var y = foot - 4 - i * 6.4, k = 1 - i * 0.06; s += P('M' + r1(mid - w * 0.5 * k) + ' ' + r1(y) + 'Q' + r1(mid) + ' ' + r1(y + 5) + ' ' + r1(mid + w * 0.5 * k) + ' ' + r1(y) + 'v-2.6Q' + r1(mid) + ' ' + r1(y + 2.4) + ' ' + r1(mid - w * 0.5 * k) + ' ' + r1(y - 2.6) + 'Z', i % 2 ? '#3c1418' : '#4a181e', op(r1(0.95 - i * 0.08))); }
      var cy = foot - 54;
      s += P('M' + r1(x0) + ' ' + r1(cy) + 'Q' + r1(mid) + ' ' + r1(cy + 14) + ' ' + r1(x1) + ' ' + r1(cy) + 'v5Q' + r1(mid) + ' ' + r1(cy + 19) + ' ' + r1(x0) + ' ' + r1(cy + 5) + 'Z', '#2a1a12') + L('M' + r1(x0) + ' ' + r1(cy) + 'Q' + r1(mid) + ' ' + r1(cy + 14) + ' ' + r1(x1) + ' ' + r1(cy), GOLD, 0.9, op(0.55));
      for (i = 0; i < 4; i++) { var yy = cy - 4 - i * 6; s += L('M' + r1(x0 + 6) + ' ' + r1(yy) + 'Q' + r1(mid) + ' ' + r1(yy + 11) + ' ' + r1(x1 - 6) + ' ' + r1(yy), '#3a1418', 2.4, op(r1(0.7 - i * 0.12))); }
      s += L('M' + r1(x0) + ' ' + r1(cy - 30) + 'Q' + r1(mid) + ' ' + r1(cy - 20) + ' ' + r1(x1) + ' ' + r1(cy - 30), GOLD, 0.6, op(0.35));
      return s;
    }

    // ================================================================ THE COVER
    // from the dark of the stalls: the gold arch, one gas lamp on a great bare stage, four chairs and what is on them,
    // and a marigold on the boards. (The lobby shows the middle of it, 80 to 280.)
    function cover() {
      var s = R(-360, -200, 1080, 600, NIGHT);
      // the back of the stage, far off, and the light on the boards
      s += R(84, 20, 192, 150, '#140d0c') + each(9, function (i) { return R(90 + i * 21, 24, 18, 110, '#1c1210', 0, op(0.6)); }) + L('M108 20V134M148 20V134M212 20V134M252 20V134', '#2a1c16', 1.2, op(0.7));
      s += P('M84 134H276L300 170H60Z', '#3e2819') + each(12, function (i) { var x = 92 + i * 16; return L('M' + x + ' 134L' + r1(180 + (x - 180) * 1.26) + ' 170', '#2a1a10', 0.6); });
      s += E(180, 146, 92, 20, '#ffc877', op(0.16)) + E(180, 146, 56, 12, '#ffd48e', op(0.2)) + E(180, 146, 24, 5, '#ffe2a8', op(0.25));
      s += halo(180, 60, 120, '#ffc56e', 0.05);
      // the four chairs, in a half ring, and the lamp in the middle of them
      s += chair(132, 140, 0.62, '#c58a50') + at(132, 114, 0.6, fiddle('#b0581f'), -6) + stand(112, 134, 0.5);
      s += chair(228, 140, 0.62, '#c58a50') + at(228, 114, 0.6, fiddle('#a4521f'), 6) + stand(248, 134, 0.5);
      s += chair(154, 152, 0.74, '#d89a5a') + at(154, 118, 0.76, fiddle('#8f4a1c'), -4);
      s += chair(206, 152, 0.74, '#d89a5a') + at(207, 104, 1.6, cello('#8e4219'), 3);
      s += lamp(180, 146, 0.9);
      // the marigold, dropped on the boards
      s += L('M182 161q7 1 13 -2', '#5b6e34', 1) + bloom(178, 161, 6.4);
      // the gold arch, and the footlights' edge
      s += P('M60 200V40Q60 6 180 6T300 40V200H284V44Q284 20 180 20T76 44V200Z', '#2e1f12') + P('M64 200V40Q64 10 180 10T296 40V200H290V42Q290 15 180 15T70 42V200Z', GOLD) +
        L('M68 200V41Q68 12.5 180 12.5T292 41V200', GOLD2, 0.7, op(0.7)) + each(10, function (i) { return C(67, 52 + i * 14, 1, GOLD2) + C(293, 52 + i * 14, 1, GOLD2); }) +
        P('M172 10q8 -8 16 0l-2 5h-12z', GOLD) + E(180, 8, 4, 3.4, GOLD2);
      s += R(-360, 168, 1080, 6, '#1a0f0a') + L('M60 168H300', GOLD, 0.6, op(0.6));
      // and the stalls, in the dark, with nobody in them
      s += each(3, function (j) { return each(16, function (i) { var x = -10 + i * 25 + (j % 2) * 12, y = 180 + j * 9; return R(x, y, 20, 12, j ? '#3a1216' : '#4a161c', 4) + R(x + 1.5, y + 1, 17, 2, '#6a2028', 1, op(0.6)); }); });
      return s;
    }

    // ================================================================ THE STAGE
    // from the back, by the wing, looking out toward the house: the iron up, or the iron down where the house was
    var IRONUP = '!iron', ZERO = '!iron ch<3', LATE = 'ch>=3';
    function footlights(x0, x1, y) { var s = R(x0, y - 1, x1 - x0, 3, '#1a1210'), x; for (x = x0 + 6; x < x1; x += 12) s += halo(x, y - 3, 7, '#ffcf7a', 0.06) + flame(x, y - 1.2, 0.7); return s; }
    function boards(y0, vx, vy, c) {
      var s = R(-360, y0, 1080, 200 - y0, c || BOARD), i;
      for (i = -14; i <= 28; i++) { var x = 180 + i * 22 - 180; s += L('M' + r1(vx + (x - vx + 180) * (y0 - vy) / (200 - vy)) + ' ' + y0 + 'L' + r1(x + 180) + ' 200', '#3a2616', 0.7, op(0.8)); }
      return s + each(5, function (j) { var y = y0 + (200 - y0) * (j * j + j) / 30; return L('M-360 ' + r1(y) + 'H720', '#3a2616', 0.4, op(0.5)); });
    }
    function ironWall(x0, x1, top, foot, back) {
      var s = R(x0, top, x1 - x0, foot - top, back ? '#2c2a28' : '#585450'), x, y;
      for (x = x0 + 12; x < x1 - 4; x += 26) s += R(x, top, 5, foot - top, back ? '#201e1c' : '#4a4743') + R(x + 5, top, 1.2, foot - top, back ? '#46423c' : '#6e6a64', 0, op(0.7));
      for (y = top + 24; y < foot - 4; y += 34) { s += R(x0, y, x1 - x0, 4, back ? '#262422' : '#4d4a46'); for (x = x0 + 5; x < x1; x += 8.6) s += C(x, y + 2, 0.9, back ? '#67625a' : '#7a756d'); }
      var r = rnd(33); for (var i = 0; i < 16; i++) { var rx = x0 + r() * (x1 - x0), ry = top + r() * (foot - top) * 0.7; s += R(rx, ry, 1.4 + r() * 2, 6 + r() * 22, '#7a4a2a', 0.7, op(back ? 0.45 : 0.2)); }
      return s + R(x0, foot - 4, x1 - x0, 4, '#2a2826');
    }
    function box(x, y) { return R(x - 2, y + 20, 36, 4, GOLD, 1, op(0.6)) + R(x, y, 32, 20, '#1e0c0e') + P('M' + x + ' ' + y + 'h9q-3 10 -1 20h-8z', PLUSH, op(0.85)) + P('M' + (x + 32) + ' ' + y + 'h-9q3 10 1 20h8z', PLUSH, op(0.85)) + C(x + 16, y + 9, 1.3, '#ffd38a'); }
    var STAGE = {
      wall: NIGHT, paper: 'none', floor: 'none', floorc: BOARD, y: 126, skirt: '#1a1210', night: 0.5, nightc: '#07050a', dim: [['iron', 0.62]],
      glow: [[180, 70, 120, '#ffcf7e'], [180, 150, 90, '#ffbf6a'], [180, 120, 110, '#ffcf7e', 'iron']],
      put: [
        // the dark over everything, the house through the arch, and the boards
        art(R(-360, -200, 1080, 400, '#0a0708') + R(30, 12, 300, 116, '#120a0c') + house(30, 330, 12, 126) + P('M20 128V20Q20 6 180 6T340 20V128H330V22Q330 14 180 14T30 22V128Z', '#1d1511') + L('M30 128V22Q30 14 180 14T330 22V128', GOLD, 1, op(0.5)) +
          R(30, 112, 46, 16, '#1a0f0e') + R(284, 112, 46, 16, '#1a0f0e') + halo(52, 86, 12, '#ffbd6a', 0.1) + box(36, 74) + halo(308, 86, 12, '#ffbd6a', 0.1) + box(292, 74) +
          footlights(30, 330, 127), IRONUP),
        art(R(-360, -200, 1080, 400, '#0a0708'), 'iron'),
        art(boards(126, 180, 40) + E(180, 160, 150, 30, '#ffc878', op(0.12)) + E(180, 160, 90, 18, '#ffd590', op(0.14)) + E(180, 160, 40, 8, '#ffe2a8', op(0.16))),
        art(ironWall(-40, 400, -10, 146, true) + L('M150 -10V146M210 -10V146', '#1a1816', 2.4) + L('M150 -10V146M210 -10V146', '#4a4640', 0.6, op(0.7)), 'iron'),
        own(110, 2, 140, 52, { id: 'ironback', if: 'iron', svg: T(180, 40, 10, '#e8e4d8', 'Nov. 1, 1891', 'font-style="italic" opacity=".8" transform="rotate(-3 180 40)"') + L('M132 46q30 4 60 -2', '#e8e4d8', 0.5, op(0.5)) + R(110, 2, 140, 52, '#000', 0, op(0)) }),
        own(6, 124, 26, 22, { id: 'handle', if: 'iron heaving', svg: R(10, 134, 18, 7, 'none', 3, 'stroke="#8a857c" stroke-width="2.4"') + R(12, 131, 3, 5, '#6e6a64') + R(23, 131, 3, 5, '#6e6a64') }),
        own(286, 124, 26, 22, { id: 'handle', if: 'iron heaving', svg: R(290, 134, 18, 7, 'none', 3, 'stroke="#8a857c" stroke-width="2.4"') + R(292, 131, 3, 5, '#6e6a64') + R(303, 131, 3, 5, '#6e6a64') }),
        // rope going up into the dark, and the fly ladder
        art(L('M92 -10V96M98 -10V70M262 -10V88M270 -10V64M300 -10V110', '#8a7452', 0.8, op(0.55)) + R(88, 96, 8, 10, '#3a2e22', 1) + R(296, 110, 8, 11, '#3a2e22', 1)),
        art(L('M8 -10V186M24 -10V186', '#3a3632', 2.2) + each(21, function (i) { return L('M8 ' + (i * 9) + 'H24', '#4a4640', 1.6); })),
        // the trap steps, going down
        art(P('M0 184H58L54 200H0Z', '#050304') + L('M0 184H58', '#8a6a44', 0.8) + L('M44 184V160M58 184V160M44 162H58', '#6b5a44', 1.6)),
        // the lamp
        own(168, 58, 24, 104, { id: 'lamp', if: IRONUP, svg: lamp(180, 158, 1.15) }),
        own(168, 56, 24, 106, { id: 'lamp', if: 'iron', svg: lamp(180, 160, 1.2) }),
        // chapter 0: two and two, the violins out in front and the viola and the cello this side
        own(120, 112, 24, 26, { id: 'chair', if: ZERO, svg: chair(132, 136, 0.74, '#b07a46') }),
        own(216, 112, 24, 26, { id: 'chair', if: ZERO, svg: chair(228, 136, 0.74, '#b07a46') }),
        own(144, 84, 24, 52, { id: 'stand', if: ZERO, svg: stand(156, 132, 0.8, true) }),
        own(192, 84, 24, 52, { id: 'stand', if: ZERO, svg: stand(204, 132, 0.8, true) }),
        art(at(132, 102, 0.74, fiddle('#b0581f')), ZERO), own(120, 88, 24, 24, { id: 'violin1', if: ZERO + ' isA|ch=3 isC|!ch=3', svg: at(132, 102, 0.74, fiddle('#b0581f')) }),
        art(at(228, 102, 0.74, fiddle('#a4521f')), ZERO), own(216, 88, 24, 24, { id: 'violin2', if: ZERO + ' isB|ch=3 isD|!ch=3', svg: at(228, 102, 0.74, fiddle('#a4521f')) }),
        // the same two this side, whether the iron is up or down
        own(78, 138, 36, 42, { id: 'chair', if: '!ch>=3', svg: chair(96, 180, 1.15, '#c08650') }),
        own(246, 138, 36, 42, { id: 'chair', if: '!ch>=3', svg: chair(264, 180, 1.15, '#c08650') }),
        art(at(96, 124, 1.08, fiddle('#7e3f1a')), '!ch>=3'), own(80, 96, 32, 42, { id: 'viola', if: '!ch>=3 isC|ch=3 isB|!ch=3', svg: at(96, 124, 1.08, fiddle('#7e3f1a')) }),
        art(at(264, 116, 1.95, cello()), '!ch>=3'), own(248, 88, 32, 50, { id: 'cello', if: '!ch>=3 isD|ch=3 isA|!ch=3', svg: at(264, 116, 1.95, cello()) }),
        own(50, 104, 28, 64, { id: 'stand', if: ZERO, svg: stand(64, 166, 1.05, true) }),
        own(282, 104, 28, 64, { id: 'stand', if: ZERO, svg: stand(296, 166, 1.05, true) }),
        own(122, 104, 28, 64, { id: 'stand', if: 'iron', svg: stand(136, 166, 1.05, true) }),
        own(218, 104, 28, 64, { id: 'stand', if: 'iron', svg: stand(232, 166, 1.05, true) }),
        // where the iron came down across the lid: a saw cut that goes in under it
        own(193, 145, 25, 20, { id: 'trapline', if: 'iron ch>=2', svg: L('M200 146L196 160H226', '#1a0f08', 0.8) + L('M200.6 146L196.8 159.4H226', '#8a6a44', 0.3, op(0.6)) }),
        // from chapter 3: a half ring, open toward the house
        own(100, 180, 56, 16, { id: 'trapline', if: LATE, svg: P('M112 182L104 194H152L146 182Z', 'none', 'stroke="#1a0f08" stroke-width=".7"') + P('M112 182L104 194H152L146 182Z', 'none', 'stroke="#9a7650" stroke-width=".3" opacity=".6"') + L('M106 190.4l2 .8M150 190.4l-2 .8M113 183.2l1.2 .6M145 183.2l-1.2 .6', '#e6e0d2', 0.6, op(0.7)) }),
        own(58, 118, 24, 34, { id: 'chair', if: LATE, svg: chair(70, 152, 0.9, '#b07a46') }),
        own(112, 140, 32, 38, { id: 'chair', if: LATE, svg: chair(128, 178, 1.15, '#c08650') }),
        own(216, 140, 32, 38, { id: 'chair', if: LATE, svg: chair(232, 178, 1.15, '#c08650') }),
        own(278, 118, 24, 34, { id: 'chair', if: LATE, svg: chair(290, 152, 0.9, '#b07a46') }),
        art(at(70, 112, 0.9, fiddle('#b0581f')), LATE), own(58, 92, 24, 26, { id: 'violin1', if: LATE + ' isA|ch=3 isC|!ch=3', svg: at(70, 112, 0.9, fiddle('#b0581f')) }),
        art(at(128, 124, 1.0, fiddle('#a4521f')), LATE), own(112, 100, 32, 40, { id: 'violin2', if: LATE + ' isB|ch=3 isD|!ch=3', svg: at(128, 124, 1.0, fiddle('#a4521f')) }),
        art(at(232, 122, 1.1, fiddle('#7e3f1a')), LATE), own(216, 96, 32, 44, { id: 'viola', if: LATE + ' isC|ch=3 isB|!ch=3', svg: at(232, 122, 1.1, fiddle('#7e3f1a')) }),
        art(at(290, 96, 1.6, cello()), LATE), own(278, 72, 24, 46, { id: 'cello', if: LATE + ' isD|ch=3 isA|!ch=3', svg: at(290, 88, 2.0, cello()) }),
        own(88, 92, 24, 50, { id: 'stand', if: LATE, svg: stand(100, 140, 0.86, true) }),
        own(144, 100, 24, 54, { id: 'stand', if: LATE, svg: stand(156, 152, 0.92, true) }),
        own(192, 100, 24, 54, { id: 'stand', if: LATE, svg: stand(204, 152, 0.92, true) }),
        own(248, 92, 24, 50, { id: 'stand', if: LATE, svg: stand(260, 140, 0.86, true) }),
        // the tall something, roped, for Monday
        own(316, 40, 42, 156, { id: 'monday', svg: E(337, 194, 24, 4, '#000', op(0.4)) + P('M320 194L318 52Q318 44 326 44H350Q357 44 357 52L356 194Z', '#4a443a') + P('M338 44Q352 44 357 52L356 194H344Q348 120 338 44Z', '#34302a') +
          L('M322 70q16 -8 34 0M320 122q18 -8 36 0M320 170q18 -7 36 0', '#2a241c', 0.8) + L('M318 88L357 82M318 90L357 140M357 92L318 150M318 160L357 166', '#b89a62', 1.1) + L('M337 44V194', '#b89a62', 1.1) +
          L('M337 106l-5 8', '#8a7452', 0.5) + R(326, 112, 20, 12, '#e6dcc0', 0.6, 'transform="rotate(-6 336 118)"') + T(336, 117, 3.2, '#3a2a1a', 'FOR', 'transform="rotate(-6 336 118)" font-weight="700"') + T(336, 121.4, 3.2, '#3a2a1a', 'MONDAY', 'transform="rotate(-6 336 118)" font-weight="700"') })
      ],
      ways: { s: [180, 34], u: [16, 40], d: [28, 192], w: [350, 24], e: [50, 132] },
      stand: [[36, 196], [300, 198], [64, 199], [190, 199], [170, 199], [12, 194], [212, 199], [150, 199]],
      who: { char: [318, 196] }
    };

    // ================================================================ IN FRONT OF THE IRON
    // a strip of boards as wide as a bed: the footlights along the front, lighting the iron from underneath
    function ironFront(x0, x1, top, foot) {
      var s = R(x0, top, x1 - x0, foot - top, '#4f4840') + R(x0, top, x1 - x0, foot - top, '#2a2420', 0, op(0.35)), x, y;
      for (y = top + 20; y < foot; y += 30) { s += R(x0, y, x1 - x0, 1.4, '#3a342e'); for (x = x0 + 4; x < x1; x += 9) s += C(x, y + 3, 0.8, '#6a6258'); }
      for (x = x0 + 40; x < x1; x += 60) s += R(x, top, 1.2, foot - top, '#3a342e', 0, op(0.7));
      return s + R(x0 + 8, top + 8, x1 - x0 - 16, foot - top - 14, 'none', 1, 'stroke="#c9b48a" stroke-width=".8" opacity=".35"');
    }
    var APRON = {
      wall: NIGHT, paper: 'none', floor: 'none', floorc: BOARD, y: 150, skirt: '#1a1210', night: 0.4, nightc: '#07050a',
      glow: [[180, 210, 190, '#ffc878'], [140, 126, 50, '#ffcf7a'], [220, 126, 50, '#ffcf7a']],
      put: [
        art(R(-360, -200, 1080, 400, '#0a0708') + ironFront(-20, 380, -10, 150) + P('M-360 -10H10V200H-360Z', '#1d1511') + P('M350 -10H720V200H350Z', '#1d1511') + L('M10 -10V200M350 -10V200', GOLD, 1.4, op(0.6)) +
          T(180, 146, 4.2, '#d8c8a0', '3 TONS 4 CWT. TO BE LOWERED ONCE IN THE PRESENCE OF EVERY AUDIENCE', 'letter-spacing=".4" opacity=".8"') +
          E(180, 160, 190, 70, '#ffb860', op(0.1)) + E(180, 152, 170, 30, '#ffc878', op(0.12))),
        own(24, 40, 312, 62, { id: 'ironfront', if: 'iron', svg: T(180, 86, 30, '#eadcb6', 'SAFETY CURTAIN', 'font-weight="700" letter-spacing="3"') + L('M40 96H320', '#c9b48a', 0.8, op(0.5)) + L('M40 52H320', '#c9b48a', 0.8, op(0.5)) }),
        own(14, 126, 26, 22, { id: 'handle', if: 'iron heaving', svg: R(18, 136, 18, 7, 'none', 3, 'stroke="#a8a090" stroke-width="2.4"') + R(20, 133, 3, 5, '#7a7268') + R(31, 133, 3, 5, '#7a7268') }),
        own(320, 126, 26, 22, { id: 'handle', if: 'iron heaving', svg: R(324, 136, 18, 7, 'none', 3, 'stroke="#a8a090" stroke-width="2.4"') + R(326, 133, 3, 5, '#7a7268') + R(337, 133, 3, 5, '#7a7268') }),
        art(boards(150, 180, 60, '#5e3f28') + E(180, 192, 200, 20, '#ffc878', op(0.18))),
        own(78, 150, 36, 42, { id: 'chair', svg: chair(96, 192, 1.15, '#d09458') }),
        own(246, 150, 36, 42, { id: 'chair', svg: chair(264, 192, 1.15, '#d09458') }),
        art(at(96, 136, 1.0, fiddle('#b0581f'))), own(80, 112, 32, 38, { id: 'violin1', if: 'isA|ch=3 isC|!ch=3', svg: at(96, 136, 1.0, fiddle('#b0581f')) }),
        art(at(264, 136, 1.0, fiddle('#a4521f'))), own(248, 112, 32, 38, { id: 'violin2', if: 'isB|ch=3 isD|!ch=3', svg: at(264, 136, 1.0, fiddle('#a4521f')) }),
        own(124, 110, 30, 76, { id: 'stand', svg: stand(139, 184, 1.12, true) }),
        own(206, 110, 30, 76, { id: 'stand', svg: stand(221, 184, 1.12, true) }),
        // the steps down to the stalls, at the end
        art(P('M330 160H360V200H318Z', '#1a110c') + L('M328 170H360M324 182H360M320 194H360', '#4a3220', 1.4) + L('M334 160V134', '#8a6a44', 1.4) + L('M334 136L360 126', '#8a6a44', 1.4)),
        // the footlights, along the front, at your feet
        art(R(-360, 193, 1080, 10, '#140d09') + each(16, function (i) { var x = 6 + i * 23.2; return halo(x, 190, 16, '#ffc878', 0.08) + P('M' + r1(x - 7) + ' 200L' + r1(x - 5) + ' 191H' + r1(x + 5) + 'L' + r1(x + 7) + ' 200Z', '#2a1d14') + flame(x, 192, 1.1); }))
      ],
      ways: { d: [340, 176], n: [180, 30] },
      stand: [[40, 196], [320, 196], [180, 198]]
    };

    // ================================================================ THE STALLS (with the iron up)
    // from the back of the house: nine hundred red seats, the gold arch, and a very small light at the end of it
    function arch(x0, x1, top, foot, k) {
      var m = (x0 + x1) / 2, w = 14 * (k || 1);
      return P('M' + x0 + ' ' + foot + 'V' + (top + 30) + 'Q' + x0 + ' ' + top + ' ' + m + ' ' + top + 'T' + x1 + ' ' + (top + 30) + 'V' + foot + 'H' + (x1 - w) + 'V' + (top + 32) + 'Q' + (x1 - w) + ' ' + (top + w) + ' ' + m + ' ' + (top + w) + 'T' + (x0 + w) + ' ' + (top + 32) + 'V' + foot + 'Z', GOLD) +
        L('M' + (x0 + w * 0.5) + ' ' + foot + 'V' + (top + 31) + 'Q' + (x0 + w * 0.5) + ' ' + (top + w * 0.5) + ' ' + m + ' ' + (top + w * 0.5) + 'T' + (x1 - w * 0.5) + ' ' + (top + 31) + 'V' + foot, GOLD2, 0.8 * (k || 1), op(0.7)) +
        L('M' + (x0 + w) + ' ' + foot + 'V' + (top + 32) + 'Q' + (x0 + w) + ' ' + (top + w) + ' ' + m + ' ' + (top + w) + 'T' + (x1 - w) + ' ' + (top + 32) + 'V' + foot, '#6e5224', 0.8 * (k || 1));
    }
    function cherub(x, y, k) {   // asleep on its arms on the top of the arch, with a chip out of one wing
      return at(x, y, k, P('M-16 4Q-22 -8 -12 -10Q-8 -4 -6 2Z', GOLD2) + P('M16 4Q22 -8 12 -10Q8 -4 6 2Z', GOLD2) + P('M19 -6l-3 -4 2 -1z', '#1a1210') + E(0, 4, 13, 4.4, GOLD) + C(0, -2, 6.4, GOLD2) + C(-2.2, -3, 2.4, '#f4dc98', op(0.6)) +
        L('M-3.6 -1.6q1.4 1 2.6 0M1.2 -1.6q1.4 1 2.6 0', '#6e5224', 0.6) + E(-4.6, 0.6, 1.6, 1, '#e8a878', op(0.5)) + E(4.6, 0.6, 1.6, 1, '#e8a878', op(0.5)) + L('M-6 -6q6 -5 12 0', '#a8823a', 1.1));
    }
    function sideBox(x, y, flip) {
      var d = flip ? -1 : 1, s = R(x - 4, y - 6, 48, 6, '#2a1c12') + R(x, y, 40, 30, '#1c0b0d') + halo(x + 20, y + 12, 16, '#ffbd6a', 0.1) + R(x + 18.6, y + 8, 2.8, 6, '#ffe0a0') +
        P('M' + x + ' ' + y + 'h12q-4 14 -1 30h-11z', PLUSH) + P('M' + (x + 40) + ' ' + y + 'h-12q4 14 1 30h11z', PLUSH) + L('M' + (x + 3) + ' ' + y + 'q-1 14 1 30M' + (x + 37) + ' ' + y + 'q1 14 -1 30', PLUSH2, 0.8) +
        P('M' + (x - 4) + ' ' + (y + 30) + 'h48l-2 12h-44z', GOLD) + L('M' + (x - 2) + ' ' + (y + 34) + 'h44', '#8a6a2e', 0.7) + each(5, function (i) { return C(x + 2 + i * 9, y + 38, 1.6, GOLD2); });
      return s + L('M' + (x + (flip ? 40 : 0)) + ' ' + (y + 42) + 'v' + 40, '#2a1c12', 3) + void d;
    }
    function seats(y0, gap) {
      var s = '', j;
      for (j = 0; j < 7; j++) {
        var y = y0 + j * j * 1.0 + j * 7.6, h = 5 + j * 1.6, sw = 9 + j * 3.6, g = (gap || 14) + j * 4, n = Math.ceil((200 + j * 40) / sw), i;
        for (i = 0; i < n; i++) {
          var xl = 180 - g - (i + 1) * sw, xr = 180 + g + i * sw;
          s += R(xl + 0.6, y, sw - 1.2, h, j % 2 ? '#6e1e26' : '#7a222b', h * 0.3) + R(xl + 1.4, y + 0.6, sw - 2.8, h * 0.24, '#a8404a', 1, op(0.6)) + R(xr + 0.6, y, sw - 1.2, h, j % 2 ? '#6e1e26' : '#7a222b', h * 0.3) + R(xr + 1.4, y + 0.6, sw - 2.8, h * 0.24, '#a8404a', 1, op(0.6));
        }
      }
      return s;
    }
    function program(x, y, a, k) { return at(x, y, k || 1, R(-3, -2, 6, 4, '#ece2c8', 0.3) + C(0, -0.4, 1, '#e58a2a') + L('M-2 1.2h4', '#8a7a5a', 0.3), a); }
    function tinyStage(cx, floor, k, iron) {   // the lit stage at the end of the house: brick, boards, the lamp, four chairs
      var s = '';
      if (iron) return s;
      s += E(cx, floor - 2, 60 * k, 9 * k, '#ffcf80', op(0.25)) + lamp(cx, floor, 0.5 * k);
      s += chair(cx - 34 * k, floor - 2 * k, 0.36 * k, '#e0a060') + at(cx - 34 * k, floor - 14 * k, 0.34 * k, fiddle()) + chair(cx - 14 * k, floor + 3 * k, 0.4 * k, '#e0a060') + at(cx - 14 * k, floor - 10 * k, 0.36 * k, fiddle()) +
        chair(cx + 14 * k, floor + 3 * k, 0.4 * k, '#e0a060') + at(cx + 14 * k, floor - 11 * k, 0.4 * k, fiddle('#7e3f1a')) + chair(cx + 34 * k, floor - 2 * k, 0.36 * k, '#e0a060') + at(cx + 34 * k, floor - 20 * k, 0.66 * k, cello());
      return s + stand(cx - 24 * k, floor - 5 * k, 0.3 * k, true) + stand(cx + 24 * k, floor - 5 * k, 0.3 * k, true);
    }
    var STALLS = {
      wall: NIGHT, paper: 'none', floor: 'none', floorc: '#2a0c10', y: 140, skirt: NIGHT, night: 0.45, nightc: '#07050a',
      glow: [[180, 108, 80, '#ffcf7e'], [36, 56, 24, '#ffbd6a'], [324, 56, 24, '#ffbd6a']],
      put: [
        art(R(-360, -200, 1080, 400, '#0c0709') + R(80, 28, 200, 100, '#140c0a') + each(10, function (i) { return L('M80 ' + (36 + i * 8) + 'H280', '#22150f', 0.6); }) + L('M120 28V128M160 28V128M200 28V128M240 28V128', '#1a100c', 0.5) +
          P('M80 128L96 104H264L280 128Z', '#5a3c24') + each(9, function (i) { return L('M' + r1(100 + i * 20) + ' 104L' + r1(84 + i * 24) + ' 128', '#3e2818', 0.5); }) + footlights(82, 278, 128)),
        art(tinyStage(180, 118, 1.15), '!iron'),
        // or the iron down, and two chairs in front of it
        art(ironFront(80, 280, 24, 122) + T(180, 76, 15, '#eadcb6', 'SAFETY CURTAIN', 'font-weight="700" letter-spacing="1.4"') + E(180, 122, 100, 22, '#ffc878', op(0.2)) + chair(150, 127, 0.42, '#e0a060') + chair(210, 127, 0.42, '#e0a060') + at(150, 113, 0.4, fiddle()) + at(210, 113, 0.4, fiddle()) + stand(166, 125, 0.34, true) + stand(194, 125, 0.34, true), 'iron'),
        own(90, 30, 180, 90, { id: 'ironfront', if: 'iron', svg: R(90, 30, 180, 90, '#000', 0, op(0)) }),
        art(arch(64, 296, 14, 140) + P('M-360 -200H64V140H-360ZM296 -200H720V140H296ZM64 -200H296V14Q180 14 64 14Z', '#1a1010') + L('M-360 6H720', '#2a1a14', 8) +
          sideBox(14, 44) + sideBox(306, 44, true)),
        own(160, 0, 40, 24, { id: 'giltface', svg: cherub(180, 14, 1) }),
        // the pit: the top of the upright, and the drum
        art(R(60, 128, 240, 14, '#0c0607') + R(70, 140, 220, 2, GOLD, 0, op(0.6)) + R(100, 124, 34, 8, '#2a1812', 1) + R(101, 124, 32, 1.6, '#5a3a26') + E(246, 132, 14, 5, '#a8602a') + E(246, 130.6, 12, 3, '#d89a5a', op(0.8)) + L('M160 126v8M172 124v10M196 126v8', '#1a1412', 1.2)),
        // nine hundred seats, and the aisle, and last night's programs
        art(P('M166 142H194L222 200H138Z', '#3a1216') + seats(142, 14) + program(176, 156, 20, 0.9) + program(186, 170, -30, 1.1) + program(170, 186, 60, 1.4) + program(196, 192, 10, 1.5) + program(120, 198, -15, 1.4))
      ],
      ways: { n: [138, 100], u: [232, 132], e: [344, 110], s: [180, 194] },
      stand: [[180, 196], [120, 198], [240, 198]]
    };

    // ================================================================ THE CIRCLE (with the iron up)
    // over the brass rail, and down on the stage: the chandelier out in the middle of the air with nothing lit in it
    function chandelier(x, y, k) {
      var s = L('M' + x + ' -20V' + (y - 10 * k), '#3a2e22', 1.2), i;
      s += E(x, y, 26 * k, 6 * k, 'none', 'stroke="#6e5a3a" stroke-width="' + r1(1.2 * k) + '"') + E(x, y + 12 * k, 18 * k, 4.4 * k, 'none', 'stroke="#6e5a3a" stroke-width="' + r1(1 * k) + '"') + P('M' + r1(x - 4 * k) + ' ' + r1(y - 10 * k) + 'h' + r1(8 * k) + 'l' + r1(4 * k) + ' ' + r1(26 * k) + 'h' + r1(-16 * k) + 'z', '#3a2e22');
      for (i = 0; i < 13; i++) { var a = i / 13 * Math.PI * 2, px = x + Math.cos(a) * 26 * k, py = y + Math.sin(a) * 6 * k; s += L('M' + r1(px) + ' ' + r1(py) + 'v' + r1(8 * k), '#8a9aa6', 0.6 * k, op(0.7)) + C(px, py + 9 * k, 1.1 * k, '#c8d4dc', op(0.6)); }
      for (i = 0; i < 9; i++) { var b = i / 9 * Math.PI * 2; s += L('M' + r1(x + Math.cos(b) * 18 * k) + ' ' + r1(y + 12 * k + Math.sin(b) * 4.4 * k) + 'v' + r1(7 * k), '#8a9aa6', 0.6 * k, op(0.7)) + C(x + Math.cos(b) * 18 * k, y + 20 * k + Math.sin(b) * 4.4 * k, 1 * k, '#c8d4dc', op(0.5)); }
      return s + L('M' + r1(x - 3 * k) + ' ' + r1(y + 26 * k) + 'l' + r1(3 * k) + ' ' + r1(8 * k) + 'l' + r1(3 * k) + ' ' + r1(-8 * k), '#c8d4dc', 0.8 * k, op(0.6));
    }
    var CIRCLE = {
      wall: NIGHT, paper: 'none', floor: 'none', floorc: '#3a1418', y: 150, skirt: NIGHT, night: 0.45, nightc: '#07050a',
      glow: [[186, 120, 60, '#ffcf7e'], [20, 104, 46, '#ffd86a']],
      put: [
        art(R(-360, -200, 1080, 400, '#0c0709') + P('M90 150L126 64H246L282 150Z', '#1a0f0c') +
          // the stalls, a long way down, and the stage at the end of them
          each(6, function (j) { var y = 146 - j * 6; return P('M' + r1(96 + j * 4) + ' ' + y + 'Q186 ' + (y + 6) + ' ' + r1(276 - j * 4) + ' ' + y + 'v-3Q186 ' + (y + 3) + ' ' + r1(96 + j * 4) + ' ' + (y - 3) + 'Z', '#3e1418', op(r1(0.8 - j * 0.08))); }) +
          R(120, 50, 132, 66, '#140c0a') + P('M120 116L112 124H260L252 116Z', '#5a3c24') + E(186, 118, 60, 7, '#ffcf80', op(0.2))),
        art(tinyStage(186, 118, 0.9) + footlights(114, 258, 124), '!iron'),
        art(ironFront(120, 252, 46, 118) + T(186, 86, 8.4, '#eadcb6', 'SAFETY CURTAIN', 'font-weight="700"') + footlights(114, 258, 124) + chair(170, 121, 0.3, '#e0a060') + chair(202, 121, 0.3, '#e0a060'), 'iron'),
        art(arch(104, 268, 36, 126, 0.7) + P('M-360 -200H104V126H-360ZM268 -200H720V126H268Z', '#160d0d') + R(-360, -200, 1080, 212, '#120a0a') + P('M104 126V56Q104 36 186 36T268 56V126H258V58Q258 45 186 45T114 58V126Z', 'none')),
        own(170, 26, 32, 20, { id: 'giltface', svg: cherub(186, 35, 0.6) }),
        art(chandelier(120, 34, 1.1)),
        // the office door, with the light behind its yellow glass
        own(0, 52, 44, 98, { svg: R(2, 52, 42, 98, '#4a2e1c') + R(6, 58, 34, 50, '#e8b848') + R(6, 58, 34, 50, '#fff0a0', 0, op(0.3)) + L('M6 74H40M6 92H40M23 58V108', '#8a5a24', 0.8, op(0.5)) + T(23, 86, 6, '#5a3410', 'OFFICE', 'font-weight="700"') + R(6, 112, 34, 34, '#3a2414', 1) + C(38, 116, 1.6, GOLD) + halo(23, 84, 40, '#ffd86a', 0.05) }),
        // the gallery stair, going up
        art(P('M322 150V20L360 0V150Z', '#1a1010') + each(9, function (i) { return L('M' + (324 + i * 2) + ' ' + (140 - i * 14) + 'H360', '#4a3024', 2); }) + L('M322 140L350 0', '#8a6a44', 1.4)),
        // over the rail with its red cloth; the front row; the dust sheets, folded, at the end of it
        art(R(44, 150, 320, 20, PLUSH) + R(44, 150, 320, 3, PLUSH2) + each(20, function (i) { return L('M' + (50 + i * 16) + ' 153v16', '#5e1a22', 0.6, op(0.7)); }) + R(40, 146, 324, 4.6, GOLD, 2) + R(40, 146, 324, 1.4, GOLD2, 1, op(0.8)) +
          each(12, function (i) { var x = 52 + i * 26; return R(x, 176, 22, 30, '#6e1e26', 5) + R(x + 2, 177, 18, 4, '#a8404a', 2, op(0.6)); }) +
          R(290, 160, 44, 7, '#cfc8b8', 1.4) + R(292, 154, 40, 7, '#d8d2c4', 1.4) + R(288, 148, 44, 7, '#c8c2b2', 1.4) + L('M294 157h34M292 163h38', '#a8a090', 0.5)),
        // the landing, where somebody's just washed it, and the card
        art(P('M0 150H44V200H0Z', '#4a1a1e') + P('M0 170H40L44 200H0Z', '#5a2026', op(0.6)) + E(24, 186, 18, 5, '#a8404a', op(0.4))),
        own(12, 170, 30, 24, { id: 'wetcard', if: 'ch>=1', svg: P('M16 192L26 172L36 192Z', '#efe8d8') + P('M26 172L36 192L38 191L28 172Z', '#b8b0a0') + T(26, 188, 3.6, '#2a2420', 'WET', 'font-weight="700"') + T(26, 191.4, 2.6, '#2a2420', 'FLOOR', 'font-weight="700"') })
      ],
      ways: { d: [64, 196], w: [22, 124], u: [344, 60], n: [300, 110] },
      stand: [[70, 198], [300, 198]]
    };

    // ================================================================ UNDER THE CANOPY
    // Candlewick Street in the rain: the lamp, the wet stones, the glass doors with the foyer behind them
    function rain(seed, n) { var r = rnd(seed), s = '', i; for (i = 0; i < n; i++) { var x = -20 + r() * 400, y = r() * 200; s += L('M' + r1(x) + ' ' + r1(y) + 'l-1.4 7', '#b8c8d4', 0.5, op(r1(0.25 + r() * 0.4))); } return s; }
    var STREET = {
      wall: '#0a0d14', paper: 'none', floor: 'none', floorc: '#1a1c22', y: 172, skirt: '#0a0d14', night: 0.35, nightc: '#05070d',
      glow: [[40, 40, 70, '#ffd590'], [190, 130, 90, '#ffcf7e']],
      put: [
        art(R(-360, -200, 1080, 400, '#0a0d14') + R(-360, -200, 1080, 240, '#131722') +
          // the front of the Marigold
          R(70, 0, 250, 172, '#2a2220') + each(14, function (i) { return L('M70 ' + (i * 12 + 4) + 'H320', '#221a18', 0.6); }) + T(195, 20, 11, '#c9a24e', 'THE MARIGOLD', 'font-weight="700" letter-spacing="2"') + bloom(108, 16, 7) + bloom(282, 16, 7) +
          // three pairs of glass doors, and the foyer lit behind them
          R(120, 90, 150, 82, '#3a2a1c') + each(3, function (i) { var x = 124 + i * 49; return R(x, 94, 44, 78, '#e8b868') + R(x, 94, 44, 78, '#fff0b0', 0, op(0.25)) + L('M' + (x + 22) + ' 94V172', '#3a2a1c', 2.2) + R(x + 2, 96, 18, 74, 'none', 0, 'stroke="#8a6a3a" stroke-width=".8"') + R(x + 24, 96, 18, 74, 'none', 0, 'stroke="#8a6a3a" stroke-width=".8"') + C(x + 19, 134, 1.1, '#5a3a1a') + C(x + 25, 134, 1.1, '#5a3a1a'); }) +
          P('M150 120h10v52h-10zM210 110h8v62h-8z', '#8a4a2a', op(0.35)) + P('M236 104l10 -6 10 6v68h-20z', '#c8482a', op(0.3)) +
          // the pillars
          R(92, 60, 18, 112, '#3a302c') + R(92, 60, 4, 112, '#4e4440') + R(280, 60, 18, 112, '#3a302c') + R(280, 60, 4, 112, '#4e4440') + R(88, 56, 26, 6, '#4a403a') + R(276, 56, 26, 6, '#4a403a') +
          // the canopy of glass and iron, and the drips off it
          P('M60 56L330 56L350 74L40 74Z', '#c8d8d8', op(0.25)) + L('M60 56L40 74M330 56L350 74M40 74H350', '#2a2420', 1.6) + each(10, function (i) { return L('M' + (70 + i * 28) + ' 56L' + (52 + i * 30) + ' 74', '#2a2420', 0.8); }) +
          each(36, function (i) { var x = 42 + i * 8.6; return L('M' + r1(x) + ' ' + (78 + (i % 3) * 5) + 'v' + (4 + (i % 4) * 2), '#c8d8e0', 0.6, op(0.5)); })),
        // a row of bills for next week
        own(300, 86, 48, 60, { svg: R(300, 86, 48, 60, '#2a2018') + R(302, 88, 21, 28, '#e8d8a8') + R(325, 88, 21, 28, '#d8b878') + R(302, 118, 44, 26, '#e0cca0') + T(312.5, 96, 3, '#7a1f26', 'MONDAY', 'font-weight="700"') + T(312.5, 101, 2.6, '#2a2018', 'NEXT') + bloom(312.5, 108, 3.4) + T(335.5, 98, 3, '#2a2018', 'GRAND', 'font-weight="700"') + T(335.5, 104, 2.4, '#2a2018', 'VARIETIES') + T(324, 128, 4.2, '#7a1f26', 'THE MARIGOLD', 'font-weight="700"') + T(324, 136, 2.6, '#2a2018', 'TWICE NIGHTLY · 6.30 & 9') }),
        // the lamp
        art(R(38, 44, 4, 136, '#1a1a1a') + R(34, 176, 12, 6, '#1a1a1a') + L('M34 50h12', '#1a1a1a', 1.6) + P('M31 26L49 26L46 44H34Z', '#ffe6a8', op(0.9)) + P('M30 26L40 18L50 26Z', '#1a1a1a') + L('M34 26L35 44M46 26L45 44M40 26V44', '#2a2a2a', 0.8) + halo(40, 34, 40, '#ffd590', 0.09) + flame(40, 38, 1.4)),
        // the sidewalk and the street, running with water
        art(R(-360, 172, 1080, 28, '#1a1c22') + R(-360, 172, 1080, 2, '#3a3c44') + each(40, function (i) { var x = -10 + i * 10, y = 176 + (i % 3) * 7; return E(x, y, 4.6, 1.4, '#262830'); }) +
          R(-360, 192, 1080, 2, '#4a4c54') + each(10, function (i) { return R(34 + (i % 3) * 3 - 3, 176 + i * 2.4, 6 + (i % 2) * 4, 1, '#ffd590', 0, op(r1(0.5 - i * 0.04))); }) +
          each(14, function (i) { return R(128 + (i * 37) % 136, 176 + (i % 5) * 4, 8 + (i % 3) * 5, 1, '#f0c070', 0, op(r1(0.5 - (i % 5) * 0.08))); })),
        own(124, 180, 38, 16, { id: 'fiddlecase', if: 'ch<4', svg: P('M126 193L130 184Q142 180 158 183L162 193Z', '#1c1410') + P('M129 191L132 185.5Q143 182 156 184.6L159 191Z', '#8a1f28') + E(148, 188, 2, 0.8, '#c8884a') + E(140, 189, 1.6, 0.7, '#b87a3a') + E(152, 189.6, 1.6, 0.7, '#c8884a') + E(144, 187, 1.4, 0.6, '#d8a060') + P('M130 184Q142 172 158 183L157 181Q142 170 131 182Z', '#2a1e16') }),
        // the railings, and the gate where the area steps go down
        own(300, 146, 60, 44, { id: 'areagate', svg: R(300, 178, 60, 14, '#05060a') + L('M306 180h50M310 186h44', '#3a3c44', 1.2) + each(8, function (i) { return L('M' + (302 + i * 8) + ' 148V178', i === 3 || i === 4 ? '#4a4a50' : '#2a2a30', 1.4) + P('M' + (300.6 + i * 8) + ' 149l1.4 -4 1.4 4z', '#2a2a30'); }) + L('M300 152H360M300 174H360', '#2a2a30', 1.4) + L('M325 150H341V176H325Z', '#5a5a60', 0.8) }),
        art(rain(71, 110))
      ],
      ways: { n: [196, 150] },
      stand: [[220, 184], [260, 184]],
      who: { felix: [104, 180] }
    };

    // ================================================================ THE GALLERY
    // the gods: bare benches as steep as a ladder, the rail with its cuts, the gold of the arch close enough to touch,
    // and the stage, far down, a lit matchbox. The one light up here is the gas bracket by the top step.
    var GALLERY = {
      wall: '#120c0a', paper: 'none', floor: 'none', floorc: '#2a1c14', y: 124, skirt: '#120c0a', night: 0.5, nightc: '#06040a',
      glow: [[40, 70, 70, '#ffcf7e'], [170, 80, 30, '#ffcf7e']],
      put: [
        art(R(-360, -200, 1080, 400, '#0a0608') +
          // down there: the circle's edge, the stalls, and the stage
          P('M60 112Q200 96 360 106V124H60Z', '#140a0a') + L('M60 112Q200 96 360 106', GOLD, 0.6, op(0.4)) + R(140, 70, 60, 30, '#1a100c') + P('M140 100L134 106H206L200 100Z', '#6a4628') + E(170, 102, 30, 4, '#ffd590', op(0.3)) + lamp(170, 102, 0.26) +
          chair(156, 102, 0.2, '#f0b070') + chair(164, 104, 0.22, '#f0b070') + chair(176, 104, 0.22, '#f0b070') + chair(184, 102, 0.2, '#f0b070') + L('M138 70Q170 62 202 70', GOLD, 1.2, op(0.7)) +
          // the low roof, with names on it
          P('M-360 -200H720V22Q180 34 -360 10Z', '#2a201a') + T(120, 14, 4, '#5a4a3c', 'W. HOBDAY 1894', 'transform="rotate(2 120 14)"') + T(200, 20, 3.4, '#5a4a3c', 'E.M. + J.R.', 'transform="rotate(-3 200 20)"') + T(270, 18, 4, '#5a4a3c', 'GOD SAVE THE KING', 'transform="rotate(1 270 18)"') + T(80, 22, 3, '#5a4a3c', 'BERT WAS HERE')),
        // the back of the gilt arch, close by
        own(262, 30, 90, 64, { id: 'giltface', svg: P('M236 124Q244 50 360 38V62Q272 70 264 124Z', '#7a5a26') + P('M240 124Q248 54 360 42V58Q268 66 260 124Z', GOLD) + L('M246 124Q254 60 360 48', GOLD2, 1.2, op(0.8)) + L('M256 124Q262 66 360 54', '#8a6a2e', 0.8) + each(9, function (i) { var t = i / 8, x = 250 + t * 100 - (1 - t) * t * 30, y = 122 - t * 68 + (1 - t) * t * -30; return C(x, y, 1.4, GOLD2); }) + cherub(318, 46, 1.5) }),
        // the wall, the gas bracket, and the top step with its hollow
        art(P('M-360 -200H54L60 200H-360Z', '#2e221c') + R(-360, -200, 414, 400, '#3a2a20', 0, op(0.4)) + L('M40 60h10', '#5a4a3a', 2) + P('M36 48h10l-2 12h-6z', '#ffe8b0', op(0.85)) + halo(41, 52, 30, '#ffcf7e', 0.1) + flame(41, 54, 1.2)),
        // the benches, as steep as a ladder
        art(each(5, function (j) { var y = 132 + j * 15; return R(54, y, 320, 5, '#5a4030') + R(54, y + 5, 320, 10, '#24160f') + L('M54 ' + y + 'H374', '#7a5a40', 0.6) + E(120 + j * 40, y + 1.4, 10, 1, '#7a5a40', op(0.6)); })),
        own(14, 168, 50, 28, { id: 'topstep', svg: P('M0 170H60L64 198H0Z', '#6a6258') + P('M0 170H60V174H0Z', '#8a8276') + E(28, 176, 14, 2.6, '#4a443c') + E(28, 175.4, 11, 1.6, '#3a352e') + L('M0 184H62', '#4a443c', 0.6) }),
        // the rail: wood, a brass strip along the top, and somebody's penknife
        art(R(54, 112, 320, 12, '#4a3020') + R(54, 110, 320, 3, BRASS) + L('M54 116.5H374M54 119.5H374', '#2e1c12', 0.5) + L('M58 113H374', '#f0d890', 0.5, op(0.6)) + L('M70 124V132M160 124V132M250 124V132M340 124V132', '#3a2418', 3)),
        own(90, 104, 84, 24, { id: 'rail', svg: L('M104 114.6l1 4M112 114.6l-.6 4.4M121 114.4v4.6M131 114.6l1.2 4M139 114.4l-.8 4.6M148 114.6v4.4M158 114.6l1 4.2', '#e8d2a0', 0.8) + L('M104 114.6l1 4M112 114.6l-.6 4.4M121 114.4v4.6M131 114.6l1.2 4M139 114.4l-.8 4.6M148 114.6v4.4M158 114.6l1 4.2', '#1a0e08', 0.4) })
      ],
      ways: { d: [24, 140] },
      stand: [[220, 190], [300, 190]]
    };

    // ================================================================ THE STAGE BOX
    // red paper, a red curtain drawn right back, two gilt chairs, and the padded ledge; below it, the stage
    function gilt(x, y, k, flip) {   // a gilt chair from behind: a frame, red plush, four gold legs
      var q = function (n) { return r1(n * k); };
      return at(x, y, 1, E(0, 0, q(14), q(3), '#000', op(0.35)) + L('M' + q(-10) + ' 0V' + q(-26) + 'M' + q(10) + ' 0V' + q(-26) + 'M' + q(-7) + ' ' + q(-2) + 'V' + q(-24) + 'M' + q(7) + ' ' + q(-2) + 'V' + q(-24), GOLD, Math.max(1, 1.6 * k)) +
        R(q(-12), q(-28), q(24), q(5), PLUSH, q(1.6)) + R(q(-11), q(-58), q(22), q(30), GOLD, q(4)) + R(q(-8.4), q(-55), q(16.8), q(24), PLUSH, q(3)) + R(q(-7), q(-53), q(5), q(20), PLUSH2, q(2), op(0.5)) + P('M' + q(-6) + ' ' + q(-58) + 'Q0 ' + q(-66) + ' ' + q(6) + ' ' + q(-58) + 'Z', GOLD2) + void flip);
    }
    function boxInside(view) {
      return R(-360, -200, 1080, 400, '#3a0f14') + each(30, function (i) { return L('M' + (-60 + i * 16) + ' -10V200', '#4a161c', 3, op(0.5)); }) +
        // the opening, and what it looks down on
        R(60, 20, 250, 116, '#0c0708') + view +
        // the curtains, drawn right back, and their gold cords
        P('M40 -10H96Q80 40 90 80Q70 110 60 140H40Z', PLUSH) + P('M40 -10H78Q64 50 74 84Q62 112 56 140H40Z', PLUSH2, op(0.4)) + P('M330 -10H274Q290 40 280 80Q300 110 310 140H330Z', PLUSH) + P('M330 -10H292Q306 50 296 84Q308 112 314 140H330Z', PLUSH2, op(0.4)) +
        L('M86 80q8 4 4 14M284 80q-8 4 -4 14', GOLD, 1.6) + C(90, 96, 2.4, GOLD) + C(280, 96, 2.4, GOLD) + P('M30 -10H340V14Q185 28 30 14Z', PLUSH) + L('M30 14Q185 28 340 14', GOLD, 1.4) + each(16, function (i) { return C(36 + i * 19.4, 15 + Math.sin(i / 15 * Math.PI) * 6.6, 1.6, GOLD); }) +
        // the ledge, padded, with the gilt under it
        R(36, 134, 298, 10, PLUSH) + R(36, 134, 298, 3, PLUSH2) + R(36, 144, 298, 8, GOLD) + L('M36 148H334', '#8a6a2e', 0.7) + each(14, function (i) { return C(44 + i * 21.4, 148, 1.8, GOLD2); }) + R(36, 152, 298, 60, '#2a0b0f') +
        // the shelf for a lady's fan
        R(334, 96, 26, 4, GOLD) + P('M336 100l4 6h14l4 -6z', '#8a6a2e');
    }
    function boxView(iron) {
      if (iron) return P('M60 136L140 96H310V136Z', '#4a3222') + P('M150 20H310V104L150 112Z', '#4f4840') + each(6, function (i) { return L('M' + (160 + i * 26) + ' 22V' + r1(110 - i * 1.2), '#3a342e', 1); }) + T(230, 62, 9, '#eadcb6', 'SAFETY CURTAIN', 'font-weight="700" transform="skewY(-3)"') +
        E(200, 118, 100, 14, '#ffc878', op(0.2)) + footlights(80, 310, 134) + chair(190, 122, 0.5, '#e0a060') + at(190, 105, 0.5, fiddle()) + stand(212, 118, 0.42, true) + chair(250, 116, 0.44, '#e0a060') + at(250, 102, 0.44, fiddle()) + stand(270, 113, 0.38, true);
      return P('M60 136L120 88H310V136Z', '#5a3c24') + each(10, function (i) { return L('M' + (70 + i * 26) + ' 136L' + (124 + i * 20) + ' 88', '#3e2818', 0.6); }) + R(120, 20, 190, 68, '#1a100c') + L('M130 88V20M170 88V20M210 88V20M250 88V20', '#2a1a12', 0.6) +
        E(200, 110, 90, 18, '#ffcf80', op(0.22)) + footlights(64, 310, 134) + chair(168, 104, 0.5, '#e0a060') + at(168, 88, 0.46, fiddle()) + chair(150, 120, 0.56, '#e0a060') + at(150, 102, 0.5, fiddle()) +
        chair(238, 104, 0.5, '#e0a060') + at(238, 80, 0.9, cello()) + chair(256, 120, 0.56, '#e0a060') + at(256, 101, 0.56, fiddle('#7e3f1a')) + lamp(202, 112, 0.6) + stand(182, 102, 0.42, true) + stand(222, 102, 0.42, true);
    }
    var BOXPS = {
      wall: '#3a0f14', paper: 'none', floor: 'none', floorc: '#2a0b0f', y: 152, skirt: '#2a0b0f', night: 0.45, nightc: '#07040a',
      glow: [[200, 110, 90, '#ffcf7e'], [300, 160, 30, '#ff8a5a', 'ch>=2 ch<4']],
      put: [
        art(boxInside(boxView(false)), '!iron'),
        art(boxInside(boxView(true)), 'iron'),
        art(gilt(110, 196, 1.15) + gilt(210, 198, 1.2) + R(300, 136, 18, 3, '#e8e0d0', 1.4) + E(309, 135.6, 8, 1.6, '#f0e8d8') + L('M304 135l4 -.6M310 135.4l5 -.4', '#4a3828', 0.9)),
        art(P('M0 40H36V200H0Z', '#2a0a0e') + L('M36 40V200', GOLD, 1))
      ],
      ways: { w: [16, 150] },
      stand: [[300, 196]],
      who: { fairfax: [306, 194] }
    };

    // ================================================================ THE BOX OPPOSITE
    // dust, two gilt chairs, the cushion with somebody's shape still in it; across the dark, the other box
    var BOXOP = {
      wall: '#2e0c10', paper: 'none', floor: 'none', floorc: '#200a0c', y: 150, skirt: '#200a0c', night: 0.6, nightc: '#06040a',
      glow: [[270, 80, 36, '#ff9a6a', 'ch=2'], [120, 120, 90, '#c8b8a0']],
      put: [
        art(R(-360, -200, 1080, 400, '#2e0c10') + each(30, function (i) { return L('M' + (-60 + i * 16) + ' -10V200', '#3a1016', 3, op(0.5)); }) + R(40, 16, 300, 112, '#080506') +
          // across nine hundred seats of nothing: a third of the stage, if you lean, and the rows going down
          R(40, 60, 40, 60, '#1a100c') + E(60, 110, 30, 6, '#ffcf80', op(0.2)) + each(5, function (j) { return L('M90 ' + (104 + j * 5) + 'Q200 ' + (110 + j * 5) + ' 340 ' + (100 + j * 5), '#2e0e12', 2.4, op(0.8)); }) + chandelier(170, 20, 0.6)),
        // the other box, straight across
        art(R(244, 50, 60, 48, '#160709') + P('M244 50h14q-5 20 -2 48h-12z', PLUSH) + P('M304 50h-14q5 20 2 48h12z', PLUSH, op(0.5)) + P('M240 98h68l-2 8h-64z', GOLD, op(0.7)) + R(240, 44, 68, 6, '#2a1c12')),
        art(P('M262 98V82q6 -8 12 0V98Z', '#0c0608') + R(265, 84, 6, 10, '#d8d0c0', 0, op(0.5)), 'ch>=2 ch<4'),
        own(246, 52, 56, 46, { id: 'farbox', if: 'ch=2', svg: halo(282, 88, 8, '#ff7040', 0.18) + C(282, 88, 1.4, '#ff5a2a') + C(282, 88, 0.6, '#ffd0a0') }),
        // the curtains, and the ledge
        art(P('M24 -10H70Q56 50 64 90Q52 116 46 130H24Z', PLUSH) + P('M346 -10H310Q322 50 314 90Q326 116 332 130H346Z', PLUSH) + P('M20 -10H350V10Q185 22 20 10Z', PLUSH) + L('M20 10Q185 22 350 10', GOLD, 1.2, op(0.7)) +
          R(20, 126, 330, 10, '#6e1e26') + R(20, 126, 330, 3, '#8a3038') + R(20, 136, 330, 7, GOLD, 0, op(0.6)) + R(20, 143, 330, 60, '#1a080a') + each(40, function (i) { return C(24 + i * 8.3, 128 + (i % 3), 0.5, '#c8b8a0', op(0.4)); })),
        own(58, 126, 64, 72, { id: 'boxchair', svg: gilt(90, 198, 1.15) + P('M78 168Q90 160 102 168L104 172H76Z', '#9a3440') + E(92, 167, 7, 2, '#5e1a22', op(0.7)) }),
        art(gilt(230, 198, 1.15) + each(12, function (i) { return C(200 + i * 5, 172 + (i % 4) * 5, 0.5, '#c8b8a0', op(0.3)); }))
      ],
      ways: { s: [340, 180] },
      stand: [[300, 194]]
    };

    // ================================================================ THE BAND ROOM
    // a long low vaulted room under the stage: the cases, the hooks, the bust in its bowler, the long table of music,
    // the sink, the bead curtain to the trap room, and one gas bracket doing its best
    function vault() {
      var s = R(-360, -200, 1080, 400, '#3e342a'), i;
      for (i = -2; i < 6; i++) { var x = i * 90; s += P('M' + x + ' 40Q' + (x + 45) + ' -14 ' + (x + 90) + ' 40V-20H' + x + 'Z', '#2a221c') + L('M' + x + ' 40Q' + (x + 45) + ' -14 ' + (x + 90) + ' 40', '#5a4c3e', 1.2); }
      s += R(-360, 40, 1080, 2, '#2a221c') + each(24, function (j) { return L('M' + (-20 + j * 17) + ' 42V130', '#463a30', 0.5, op(0.5)); });
      return s + L('M-10 30H370', '#5a5a58', 3) + L('M-10 36H370', '#4a4a48', 2) + L('M-10 30H370', '#8a8a86', 0.6, op(0.5));
    }
    var BAND = {
      wall: '#3e342a', paper: 'none', floor: 'none', floorc: '#4a3e32', y: 150, skirt: '#2a221c', night: 0.5, nightc: '#07050a',
      glow: [[176, 56, 110, '#ffd08a']],
      put: [
        art(vault() + R(-360, 130, 1080, 70, '#4a3e32') + each(8, function (i) { return L('M-360 ' + (150 + i * 7) + 'H720', '#3a3026', 0.5); }) + E(176, 170, 170, 30, '#ffcf80', op(0.08))),
        // the gas bracket
        art(L('M170 60h12', '#8a6a44', 2) + P('M172 44h10l-2 14h-6z', '#ffe8b0', op(0.9)) + halo(177, 50, 46, '#ffcf7e', 0.08) + flame(177, 54, 1.2)),
        // the shelf the length of one wall, crammed with black cases
        own(100, 44, 150, 48, { id: 'casestack', svg: R(100, 88, 150, 4, '#6a4a30') + R(100, 64, 150, 3, '#6a4a30') + (function () {
          var r = rnd(19), s = '', x = 104, k;
          for (k = 0; k < 7; k++) { var w = 14 + r() * 8; s += R(x, 66 - 0, w, 22, k % 2 ? '#1a1614' : '#221c18', 3) + R(x + 2, 68, w - 4, 2, '#3a322c', 1) + C(x + w / 2, 76, 1, BRASS); x += w + 1.6; }
          s += P('M104 64Q108 48 118 50L150 56Q156 60 154 64Z', '#1c1816') + P('M160 64L162 50Q180 44 196 50L198 64Z', '#221c18') + R(204, 52, 40, 12, '#1a1614', 4) + P('M118 52q4 -8 10 -2', '#3a322c');
          return s;
        })() }),
        // the bead curtain, in the doorway to the trap room
        art(R(58, 58, 38, 92, '#0c0908') + P('M54 150V58Q77 44 100 58V150', 'none', 'stroke="#5a4c3e" stroke-width="3"')),
        own(58, 52, 38, 98, { id: 'beads', svg: each(9, function (i) { var x = 61 + i * 4; return each(20, function (j) { return C(x + Math.sin(j * 0.7 + i) * 0.6, 60 + j * 4.5, 1, ['#7a4a2a', '#4e6a3a', '#b08a3a'][(i + j) % 3], op(0.9)); }); }) }),
        // the row of fourteen hooks, and a straw hat on number four
        own(254, 52, 56, 26, { id: 'hooks', svg: R(255, 56, 54, 6, '#5a4230') + each(14, function (i) { var x = 259 + i * 3.6; return L('M' + r1(x) + ' 62v4q0 2 1.6 1.4', i === 2 || i === 4 ? '#f0d890' : BRASS, 0.9) + T(x, 60.8, 1.8, '#e8d8b0', String(i + 1)); }) }),
        own(264, 64, 26, 20, { id: 'hooks', if: 'ch<4', svg: E(270, 72, 9, 2.4, '#e0c880') + P('M265 72Q265 66 270 66T275 72Z', '#e8d090') + R(265, 70, 10, 1.6, '#6a4222') + P('M275 71l4 5 1 -1z', '#6a4222') }),
        // the iron door to the pit
        art(R(262, 86, 40, 64, '#2a2826') + R(266, 90, 32, 56, '#3a3836') + each(4, function (i) { return C(268 + i * 9.2, 92, 0.9, '#5a5856') + C(268 + i * 9.2, 144, 0.9, '#5a5856'); }) + C(294, 120, 1.6, '#6a6866')),
        // the sink, and the spare stands leaned up by it
        own(6, 104, 46, 46, { svg: R(8, 110, 40, 12, '#c8c4b8', 2) + R(10, 112, 36, 7, '#8a8880', 1) + L('M40 110V98h-8', '#8a8a86', 1.6) + L('M14 122V150M42 122V150', '#4a4038', 2) + L('M0 86H8V104', '#6a6a66', 2) }),
        own(48, 96, 24, 54, { id: 'sinkstands', if: 'ch=3 !crash', svg: each(6, function (i) { return L('M' + (52 + i * 2.6) + ' 150L' + (56 + i * 2) + ' 100', '#1c1614', 1.1) + P('M' + (51 + i * 2.2) + ' 100h8l-1 5h-6z', '#1c1614'); }) }),
        own(40, 136, 44, 18, { id: 'sinkstands', if: 'ch=3 crash', svg: L('M42 148L80 140M46 152L82 146M44 144L76 150M50 138L78 152', '#1c1614', 1.2) }),
        // the bust in the corner, in its bowler, on a plinth with four letters
        own(310, 72, 46, 96, { id: 'bust', svg: R(314, 128, 38, 40, '#cfc8b8') + R(312, 126, 42, 4, '#dcd6c8') + T(333, 146, 6, '#5a5448', 'B A C H', 'font-weight="700"') + L('M318 152h30M318 154h30M318 156h30M318 158h30M318 160h30', '#8a8478', 0.3) + C(322, 156, 0.8, '#3a3630') + C(329, 158, 0.8, '#3a3630') + C(337, 155, 0.8, '#3a3630') + C(344, 157, 0.8, '#3a3630') +
          P('M316 126Q318 108 333 106Q348 108 350 126Z', '#e0dace') + E(333, 94, 11, 13, '#e8e2d6') + P('M320 92q-4 12 2 22M346 92q4 12 -2 22', '#d8d2c4') + E(333, 106, 7, 3, '#dcd6ca') + L('M329 93q2 -1 3 0M335 93q2 -1 3 0', '#8a8478', 0.6) + L('M330 101q3 1 6 0', '#8a8478', 0.6) + E(330, 90, 3, 2, '#fff', op(0.35)) }),
        own(318, 72, 30, 14, { id: 'bust', if: '!ch=3', svg: E(333, 84, 14, 2.4, '#1a1614') + P('M323 84Q322 72 333 72T343 84Z', '#1a1614') + R(323, 80, 20, 2, '#3a322c') }),
        // the long table, and fourteen heaps of band parts
        own(104, 126, 150, 44, { id: 'mustable', svg: E(180, 168, 76, 4, '#000', op(0.3)) + R(104, 128, 150, 5, '#7a5a3c') + R(104, 133, 150, 3, '#5a4030') + L('M110 136V168M248 136V168', '#5a4030', 3) + each(14, function (i) { var x = 108 + i * 10.4; return R(x, 124 - (i % 3), 8.6, 4 + (i % 3), '#e8dcbc') + L('M' + (x + 1) + ' ' + (125 - (i % 3)) + 'h6', '#8a7a5a', 0.3); }) })
      ],
      ways: { e: [78, 40], s: [282, 118] },
      stand: [[200, 188], [150, 190], [240, 190]],
      who: { dovey: [194, 186], char: [30, 182] }
    };

    // ================================================================ THE PIT
    // a brass-railed trench: fourteen stands, the kettledrum, the high stool, the old upright with its front off;
    // and over the edge above, the front of the stage
    var PIT = {
      wall: '#1c1210', paper: 'none', floor: 'none', floorc: '#3a2a1e', y: 150, skirt: '#140c0a', night: 0.5, nightc: '#06040a',
      glow: [[180, 30, 130, '#ffcf7e'], [60, 100, 40, '#ffcf7e']],
      put: [
        // above: the edge of the stage, and whatever is on it
        art(R(-360, -200, 1080, 400, '#0c0809') + E(180, 40, 170, 40, '#ffcf80', op(0.14)) + footlights(-10, 370, 54) + R(-360, 54, 1080, 4, '#3a2a1e'), '!iron'),
        art(R(-360, -200, 1080, 400, '#0c0809') + ironFront(-20, 380, -20, 52) + T(180, 36, 26, '#eadcb6', 'SAFETY CURTAIN', 'font-weight="700" letter-spacing="3"') + footlights(-10, 370, 54) + R(-360, 54, 1080, 4, '#3a2a1e'), 'iron'),
        art(halo(180, -6, 40, '#ffd590', 0.1) + R(178.8, -20, 2.4, 18, '#2a2320') + E(180, -2, 3, 3, '#fff0c0'), '!iron'),
        // the wall of the pit, and the floor of it
        art(R(-360, 58, 1080, 92, '#2a1c14') + each(18, function (i) { return L('M' + (i * 22) + ' 58V150', '#1e140e', 1); }) + L('M-360 100H720', '#1e140e', 0.8) + R(-360, 150, 1080, 50, '#3a2a1e') + each(6, function (i) { return L('M-360 ' + (154 + i * 8) + 'H720', '#2a1e14', 0.5); })),
        // the upright, with its front off and its hammers showing
        own(12, 72, 82, 100, { id: 'piano', svg: E(52, 170, 44, 4, '#000', op(0.4)) + R(14, 74, 76, 96, '#2a1a12', 2) + R(18, 80, 68, 40, '#120a08') + each(22, function (i) { return L('M' + (21 + i * 2.9) + ' 84V112', '#8a7a5a', 0.4) + C(21 + i * 2.9, 104, 0.9, '#d8ccb0'); }) + L('M19 112H85', '#6a5a40', 1) +
          R(12, 120, 80, 6, '#3a2418') + R(14, 126, 76, 7, '#f0e8d4') + each(25, function (i) { return L('M' + (14 + i * 3.04) + ' 126v7', '#8a8470', 0.3); }) + each(18, function (i) { return i % 7 === 2 || i % 7 === 6 ? '' : R(16 + i * 4.2, 126, 1.8, 4.2, '#1a1412'); }) + R(18, 136, 68, 30, '#2e1c14', 1) + L('M20 166V170M84 166V170', '#1a100c', 3) }),
        // the high stool, for the conductor, and the stands
        art(L('M176 112L170 166M188 112L194 166M172 146H192', '#3a2a1e', 2) + R(172, 108, 20, 5, '#5a3e2a', 2) +
          each(6, function (i) { var x = 112 + i * 40 + (i > 1 ? 30 : 0), y = 150 + (i % 2) * 8; return i === 2 ? '' : stand(x, y, 0.9, false); })),
        // the kettledrum, humming
        own(236, 118, 76, 56, { id: 'drum', svg: E(274, 172, 34, 4, '#000', op(0.4)) + P('M240 130Q242 162 274 166Q306 162 308 130Z', '#a8602a') + P('M240 130Q242 162 274 166Q258 150 254 130Z', '#d89a5a', op(0.5)) + E(274, 130, 34, 8, '#e8dcc0') + E(274, 130, 30, 6.4, '#d8ccac') + each(8, function (i) { var a = i / 8 * Math.PI * 2; return C(274 + Math.cos(a) * 34, 131 + Math.sin(a) * 8, 1.4, '#5a3a1a'); }) + L('M252 164L246 174M296 164L302 174M274 166V174', '#3a2a1e', 2) }),
        // the brass rail over your head, toward the stalls, and its little curtain
        art(R(-20, 180, 400, 24, '#1a100c') + R(-20, 178, 400, 3, BRASS) + R(-20, 178, 400, 1, GOLD2, 0, op(0.8)) + each(26, function (i) { return L('M' + (-14 + i * 15) + ' 181q2 8 0 20', '#6a1a22', 4, op(0.9)); }) + R(-20, 181, 400, 20, PLUSH, 0, op(0.5)))
      ],
      ways: { n: [130, 110] },
      stand: [[140, 178], [210, 178]]
    };

    // ================================================================ THE PEOPLE
    var people = {
      // thin and straight, in a good coat gone bald at the collar, gloves with the fingers cut off, and the fiddle
      felix: { c: '#2c2a32', c2: '#4a3e40', legs: '#24222a', coat: true, collar: '#4e4244', shirt: '#e8e2d4', scarf: '#4e4244', hair: '#7a6e62', cut: 'short', build: 'slim', tall: 1.04, pose: 'down',
        hold: at(0, 9, 0.56, fiddle('#9a4a1c')) + R(-2.4, -2, 4.8, 4, '#3a3432', 1) },
      // thin, soft and careful, in his shirtsleeves, with a pencil behind each ear and the tin of lozenges out
      dovey: { c: '#e6e0d0', legs: '#3a3430', vest: '#5a5048', shirt: '#f1ece0', tie: '#4a3a5a', hair: '#7a6650', cut: 'short', build: 'slim', tall: 1.01, pose: 'hold',
        hold: R(-3.4, -2, 6.8, 4, '#b8944a', 1) + R(-3.4, -2, 6.8, 1.2, '#d8b460', 0.6) + L('M-9 -31l-4 4.6M9 -31l4 4.6', '#e8b840', 1.3) },
      // still handsome, in the way that a hotel is: evening dress on a Sunday, a ribbon for something, a gold chain, a cigar
      fairfax: { c: '#1c1c24', c2: '#2a2a34', legs: '#16161c', shirt: '#f7f3ea', tie: 'bow', tiec: '#16161c', lapel: '#2e2e38', hair: '#6a5e54', cut: 'slick', build: 'slim', tall: 1.03, pose: 'hold',
        hold: R(0.6, -1.2, 7.4, 1.8, '#6a4a2a', 0.8) + C(8.2, -0.3, 1, '#ff6a3a') + R(-8, -12, 2.4, 3.4, '#a82a3a', 0.4) + L('M-6 3q6 3.4 12 0', '#e0c060', 0.7) },
      // a sacking apron and her sleeves rolled, gray in her hair and a pencil stuck through it, a cloth in her hand
      char: { c: '#6e6254', skirt: true, legs: '#4a4038', apron: '#a8926a', shirt: '#d8d0c0', hair: '#8e8680', cut: 'bun', build: 'slim', tall: 0.97, pose: 'down',
        hold: P('M-3 -2h6l1 7h-8z', '#d8d2c4') + L('M-16 -47.4l9 -3.2', '#d8a840', 1.1) },
      // straight-backed in a dark dress, gray in her hair and the pencil through it, with a violin
      ada: { c: '#2e2c34', c2: '#4a4654', skirt: true, legs: '#26242a', shirt: '#ece6d8', hair: '#8e8680', cut: 'bun', build: 'slim', tall: 1.01, pose: 'hold',
        hold: at(0, 0, 0.56, fiddle('#a4521f'), -62) + L('M-6 -41l9 -3.2', '#d8a840', 1.1) },
      // the same three as six days on, at the Marigold
      barnaby: { c: '#4b5663', legs: '#3b424b', shirt: '#f5f1e7', vest: '#d98f3e', tie: '#7d2733', hair: '#9a7044', cut: 'bald', build: 'stout', tall: 1.02, pose: 'hips' },
      ignatius: { c: '#ddd4c0', legs: '#4a4238', apron: '#b99d73', hair: '#ece7dc', cut: 'short', build: 'slim', tall: 1, pose: 'down', hold: L('M0 -2V9', '#8a5a34', 2.2) + R(-4.4, 8, 8.8, 4.200, '#7d868a', 0.8) + C(-20.4, -36, 1, '#5f93d0') },
      plum: { c: '#dcd4c2', vest: '#5f6f5a', buttons: 1, legs: '#4a4440', hat: 'cap', hatc: '#75684f', scarf: '#8a3a2e', hair: '#ece7dc', cut: 'bald', build: 'stout', tall: 0.88, pose: 'hold',
        hold: P('M-11 3Q-12 -6 -2 -6.400Q11 -7 12 2Q12 6 4 6H-6Q-10.400 6 -11 3Z', '#c79a58') + E(-9, -4, 4.4, 4, '#c79a58') + P('M-12.400 -6L-12.600 -10L-9.400 -7.600ZM-6.200 -7L-5 -10.400L-8.600 -8Z', '#c79a58') + L('M-1 -6v3.400M3 -6.200v3.600M7 -5.200v3.400', '#8a6535', 1) + L('M-11 -4q.8.800 1.600 0M-8 -4q.8.800 1.600 0', '#4a3622', 0.7) }
    };

    Scene.add('quartet', {
      cover: { wall: NIGHT, paper: 'none', floor: 'none', floorc: NIGHT, y: 170, skirt: NIGHT, night: 0.001, put: [art(cover())], ways: {}, stand: [[110, 186]] },
      stage: STAGE, apron: APRON, stalls: STALLS, circle: CIRCLE, street: STREET, gallery: GALLERY, box_ps: BOXPS, box_op: BOXOP, band_room: BAND, pit: PIT
    }, people);
  })(Scene);
})(typeof window !== 'undefined' ? window : globalThis);
