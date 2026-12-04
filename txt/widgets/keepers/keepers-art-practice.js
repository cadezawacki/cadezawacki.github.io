/* Art for "Practice Night" (story id 'practice').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('practice', { portraits: {…}, items: {…} }).
 * Same conventions as the shared art: portraits on a 64 grid (stroke 1.6, four moods via
 * kit.face), items on a 32 grid (stroke 1.5), strokes in currentColor, at most one pastel
 * accent per picture. Node-safe: in node it loads keepers-art.js itself. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  if (!Art || !Art.add) return;

  var k = Art.kit;
  var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin;
  var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;

  // one pastel accent per character
  var COL = { mabel: '#f2b8c6', gus: '#ecc879', biscuit: '#ef8f8f' };

  var portraits = {
    // the mentor: a cloud of white hair, reading glasses pushed up into it, cardigan with a brooch
    mabel: function (m) {
      var c = COL.mabel;
      return [
        P('M21.4 28.6C17.8 26.4 17.6 21 20.8 19C20.2 14.4 24.6 11.2 28.8 12.6C30.8 9.8 35.8 9.8 37.8 12.8C41.8 11.6 45.6 15 44.8 19.2C47.8 21.2 47 26.6 42.6 28.6'),
        C(28, 17.2, 2.7, { sw: 1.3 }), C(36, 17.2, 2.7, { sw: 1.3 }), thin('M30.7 17.2H33.3', 1.1),
        P(jaw(32, 24.6, 39.6, 9.2)), ears(32, 9.2, 27.4),
        face(m, { by: 24.2, my: 35.4, mw: 2.2, eyes: 'lined' }),
        neck(32, 3.4, 38.2, 41.6),
        P('M28.2 41.2L32 45.2L35.8 41.2', { sw: 1.3 }),
        P('M6 64C6.8 53.6 13.6 48.4 24.6 46.2M58 64C57.2 53.6 50.4 48.4 39.4 46.2'),
        P('M24.6 46.2L30.6 64M39.4 46.2L33.4 64'),
        D(31.4, 55.2, 0.9), D(32, 60, 0.9),
        AC(42.4, 53.6, 2.2, c, { sw: 1.2 })
      ].join('');
    },

    // the night porter: peaked cap with a badge, a mustache like a scrubbing brush, brass buttons
    gus: function (m) {
      var c = COL.gus;
      return [
        P('M20.8 22.4C20.4 15.8 25 12.4 32 12.4C39 12.4 43.6 15.8 43.2 22.4'),
        P('M19.4 22.4H44.6C45.6 23.6 45 25.2 43.4 25.2H20.6C19 25.2 18.4 23.6 19.4 22.4Z'),
        AC(32, 17.8, 1.9, c, { sw: 1.2 }),
        P(jaw(32, 25.2, 41.6, 10.2)), ears(32, 10.2, 27.8),
        face(m, { ey: 29.6, by: 27, my: 39.6, mw: 2.1, nose: 'round' }),
        P('M25.4 36.4C27.2 34.2 29.8 34 32 35.2C34.2 34 36.8 34.2 38.6 36.4C36.4 37.6 34 37.4 32 36.4C30 37.4 27.6 37.6 25.4 36.4Z', { sw: 1.3 }),
        thin('M27.6 36.2l-.3 1M30 36.4l-.1 1M34 36.4l.1 1M36.4 36.2l.3 1', 0.9),
        neck(32, 4.2, 41.4, 43.6),
        P('M4 64C4.8 53.4 12 47.8 24 45.6M60 64C59.2 53.4 52 47.8 40 45.6'),
        P('M24 45.6L32 52.4L40 45.6'), P('M32 52.4V64'),
        AC(35.6, 55.6, 1.3, c, { sw: 1.1 }), AC(35.6, 61, 1.3, c, { sw: 1.1 })
      ].join('');
    },

    // the office dog: floppy ears, gray muzzle, eyebrows that do a great deal of work, a red collar and tag
    biscuit: function (m) {
      var c = COL.biscuit;
      function muzzle(mm, x, my) {
        var s = P('M' + x + ' 36.4V38.4', { sw: 1.3 });
        if (mm === 'smile') s += P('M27.4 38.2Q29.8 41 32 38.6Q34.2 41 36.6 38.2') + P('M30.6 40Q32 43.4 33.4 40', { sw: 1.2 });
        else if (mm === 'sad') s += P('M27.8 40.6Q30 38.8 32 38.8Q34 38.8 36.2 40.6');
        else if (mm === 'worried') s += P('M28.2 39.6Q30.2 40 32 38.8Q33.8 40.6 35.8 39.4');
        else s += P('M27.8 39Q30 40.6 32 38.8Q34 40.6 36.2 39');
        return s;
      }
      return [
        P('M22 30.6C21 20.6 25.4 15 32 15C38.6 15 43 20.6 42 30.6'),
        P('M23.6 18.6C18.4 17.8 14.6 22.8 15.4 30.8C15.8 34.6 18.6 36 20.6 33.8C21.8 31.4 21.4 26.6 22.6 23.2'),
        P('M40.4 18.6C45.6 17.8 49.4 22.8 48.6 30.8C48.2 34.6 45.4 36 43.4 33.8C42.2 31.4 42.6 26.6 41.4 23.2'),
        P('M24.2 32.4C23.2 38.6 27.2 43.2 32 43.2C36.8 43.2 40.8 38.6 39.8 32.4'),
        thin('M26.2 36.4l-1.2.6M26.6 38.4l-1.2 .9M37.8 36.4l1.2.6M37.4 38.4l1.2.9', 0.9),
        P('M29.6 34C29.6 32.6 34.4 32.6 34.4 34C34.4 35.6 32.8 36.4 32 36.4C31.2 36.4 29.6 35.6 29.6 34Z', { f: 'currentColor' }),
        face(m, { ey: 27, by: 22.6, dx: 4.8, bw: 2.2, browW: 1.6, nose: 'none', my: 39, mouth: muzzle }),
        P('M22.4 42.4C18.4 46.2 16.2 52.4 15.8 64M41.6 42.4C45.6 46.2 47.8 52.4 48.2 64'),
        A('M22.6 44.6Q32 50.2 41.4 44.6L40.8 47.8Q32 53.4 23.2 47.8Z', c),
        C(32, 54.4, 1.9, { sw: 1.2 })
      ].join('');
    }
  };

  var items = {
    // a furled green umbrella with a duck's-head handle
    umbrella: function () {
      return A('M16 3.6L21.2 20.4C19.4 22 12.6 22 10.8 20.4Z', '#a9d1a0') + P('M16 3.6V1.8') +
        thin('M16 3.6L14.2 21.2M16 3.6L18 21.2', 1) + P('M16 21.6V25.2') +
        P('M16 25.2C16 28.2 18.8 29.4 20.8 28C22.4 26.8 22 24.6 20.4 24.2C19.2 23.8 18.2 24.6 18.4 25.6') +
        P('M21.6 24.8L24.4 25.4L22.4 26.6', { sw: 1.2 }) + D(20.4, 25.8, 0.6);
    },
    // a blue willow-pattern plate, empty but for crumbs
    plate: function () {
      return A('M2.8 17C2.8 12.8 8.6 9.6 16 9.6C23.4 9.6 29.2 12.8 29.2 17C29.2 21.2 23.4 24.4 16 24.4C8.6 24.4 2.8 21.2 2.8 17Z', '#a8c6f0') +
        E(16, 17, 8.6, 4.4, { sw: 1.2 }) + D(13.4, 16.4, 0.7) + D(17.8, 18, 0.7) + D(15.6, 15, 0.5) + D(19.4, 15.8, 0.5);
    },
    // a three-layer lemon drizzle cake
    cake: function () {
      return A('M5 14.6V25.4C5 27.2 10 28.6 16 28.6C22 28.6 27 27.2 27 25.4V14.6', '#f5d565') +
        P('M5 14.6C5 12.8 10 11.4 16 11.4C22 11.4 27 12.8 27 14.6C27 16.4 22 17.8 16 17.8C10 17.8 5 16.4 5 14.6Z') +
        thin('M5 19.8C8.4 21.6 23.6 21.6 27 19.8M5 23.2C8.4 25 23.6 25 27 23.2', 1) +
        P('M8.4 17V19M12.6 17.6V20.2M19.4 17.6V19.4M23.6 17V18.8', { sw: 1.2 }) + P('M14.4 8.6Q16 6 17.6 8.6', { sw: 1.2 });
    },
    // a postcard of a mountain, with a stamp
    postcard: function () {
      return A('M3.4 7.6H28.6V24.4H3.4Z', '#9fcfe6') + P('M5.6 21.8L11.4 12.8L15 17.4L18.2 14L24.6 21.8') +
        R(22.6, 9.4, 4, 4.6, 0.4, { sw: 1.2 }) + thin('M9.8 15.4L11.4 12.8L13 15', 1);
    }
  };

  Art.add('practice', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
