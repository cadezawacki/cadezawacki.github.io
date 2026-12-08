/* Art for "The Three O’Clock Voice" (story id 'numbers').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('numbers', { portraits: {…}, items: {…} }).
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

  // one pastel accent per person
  var COL = { halvard: '#9fb8d6', tova: '#f3d77a', dagny: '#cdb8e0', eskil: '#dfe6ee', edda: '#b9c6d3', rune: '#e8a87c' };

  var portraits = {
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

    // the meteorologist: dark hair cut short and straight as a ruler, a blunt fringe, a gray roll-neck
    edda: function (m) {
      var c = COL.edda;
      return [
        P('M21.6 36.6C20.6 24 21.6 14.8 32 14.8C42.4 14.8 43.4 24 42.4 36.6'),
        P('M21.6 36.6H25.4M38.6 36.6H42.4'),
        P('M23.4 25.4H40.6', { sw: 1.4 }),
        thin('M26 20.6V25.4M29 19.2V25.4M32 18.8V25.4M35 19.2V25.4M38 20.6V25.4', 0.8),
        P(jaw(32, 25.6, 41.2, 9.4)),
        face(m, { ey: 29.6, by: 27.2, my: 37.2, mw: 2, eyes: 'glance' }),
        neck(32, 3.2, 40, 43.2),
        A('M25.2 42.4C27.6 44.6 36.4 44.6 38.8 42.4L39.6 47.4C36.8 49.6 27.2 49.6 24.4 47.4Z', c),
        P('M25.2 42.4C27.6 44.6 36.4 44.6 38.8 42.4L39.6 47.4C36.8 49.6 27.2 49.6 24.4 47.4Z', { sw: 1.3 }),
        thin('M28 44.8V48.8M32 45.2V49.4M36 44.8V48.8', 0.8),
        P('M6 64C6.8 54 13.4 49.2 24.4 47.4M58 64C57.2 54 50.6 49.2 39.6 47.4')
      ].join('');
    },

    // the missing operator: a big gray-bearded man with a pipe, his duffel hood down
    rune: function (m) {
      var c = COL.rune;
      return [
        P('M21.8 26.6C21 18.8 25.4 14.2 32 14.2C38.6 14.2 43 18.8 42.2 26.6'),
        thin('M25.6 17.8l1.2 1.4M30 15.8l.6 1.6M35 16l-.4 1.6M39 18.2l-1 1.4', 0.9),
        P(jaw(32, 24.8, 42.2, 10.4)), ears(32, 10.4, 27.8),
        face(m, { ey: 28.8, by: 25.8, my: 37.2, mw: 2.1, nose: 'round', eyes: 'tired' }),
        P('M21.8 30.8C22 39.8 25.8 46.6 32 46.6C38.2 46.6 42 39.8 42.2 30.8'),
        P('M27.6 35C29.4 33.8 31 34 32 34.8C33 34 34.6 33.8 36.4 35', { sw: 1.3 }),
        P('M34.6 37.8C37.6 38.8 40.4 39.4 42.4 38.8', { sw: 1.3 }),
        A('M41.8 35.6H46.8L46.2 41.2C45.8 42.6 42.8 42.6 42.4 41.2Z', c),
        P('M41.8 35.6H46.8L46.2 41.2C45.8 42.6 42.8 42.6 42.4 41.2Z', { sw: 1.2 }),
        P('M5 64C5.8 53.4 12.8 48 24.4 45.8M59 64C58.2 53.4 51.2 48 39.6 45.8'),
        P('M22.6 45.6C24 50.4 40 50.4 41.4 45.6'),
        R(29.4, 53.6, 5.2, 1.7, 0.8, { sw: 1.2 }), R(29.4, 59, 5.2, 1.7, 0.8, { sw: 1.2 }),
        thin('M34.6 54.4H38.4M34.6 59.8H38.4', 0.9)
      ].join('');
    }
  };

  var items = {
    // a heavy rubber flashlight, Directorate issue
    flashlight: function () {
      return R(3.6, 13, 18.4, 6, 1.4) + P('M22 12.2L27 9.4V22.6L22 19.8Z') +
        A('M27 9.4C28.8 11.8 28.8 20.2 27 22.6Z', '#f3e3a0') + R(10.6, 10.8, 3.4, 2.2, 0.8, { sw: 1.2 }) +
        thin('M6.4 14.4V17.6M8.4 14.4V17.6', 1);
    },
    // the emergency pad: a booklet of printed key, with the gray wafer seal
    otpad: function () {
      return R(6, 3.6, 20, 24.8, 1.6) + P('M6 8.2H26') +
        thin('M9.2 12.2H13.4M15.2 12.2H19.4M21.2 12.2H23M9.2 15.4H13.4M15.2 15.4H19.4M21.2 15.4H23M9.2 18.6H13.4M15.2 18.6H19.4', 1.2) +
        AC(19.6, 23.4, 2.8, '#b8c7d6', { sw: 1.2 }) + thin('M18.4 23.4H20.8', 1);
    },
    // a ring of keys on brass wire, with a card tag
    keyring: function () {
      return C(10.6, 9.6, 5.4) + P('M14.4 13.4L22.8 21.8M20.2 19.2L22.4 17M22.8 21.8L24.6 20') +
        C(25.4, 25, 3) + P('M8.6 14.6L6.4 24.6M6.4 24.6L9 25.2M7.2 21.2L9.4 21.6', { sw: 1.3 }) +
        A('M12.2 15.8L17.4 18.4L15.4 22.6L10.2 20Z', '#ecc879') + P('M12.2 15.8L17.4 18.4L15.4 22.6L10.2 20Z', { sw: 1.1 });
    },
    // Rune’s file card of weather letters: drop, cloud, sun, moon
    raincard: function () {
      return A('M3.6 6.6H28.4V25.4H3.6Z', '#a8d8f0') + P('M3.6 6.6H28.4V25.4H3.6Z') + thin('M3.6 10.6H28.4', 1) +
        P('M9 13.4C7.4 15.6 6.8 16.6 6.8 17.6C6.8 18.8 7.8 19.6 9 19.6C10.2 19.6 11.2 18.8 11.2 17.6C11.2 16.6 10.6 15.6 9 13.4Z', { sw: 1.2 }) +
        P('M14.4 18.2C13.2 18.2 12.8 16.6 14 16.2C14.2 14.6 16.6 14.2 17.2 15.6C18.6 15.2 19.6 16.6 18.8 18.2Z', { sw: 1.2 }) +
        C(24, 16.8, 2, { sw: 1.2 }) + thin('M24 13.4V14.2M24 19.4V20.2M20.6 16.8H21.4M26.6 16.8H27.4', 1) +
        thin('M7 22.6H10.8M12.6 22.6H18.6M20.4 22.6H25', 1);
    },
    // your night log: a sheet of groups in pencil, the time against every line
    nightlog: function () {
      return A('M7 3.6H21L25 7.6V28.4H7Z', '#e6e1f0') + P('M7 3.6H21L25 7.6V28.4H7Z') + P('M21 3.6V7.6H25', { sw: 1.2 }) +
        thin('M9.8 10.4H12M13.6 10.4H22M9.8 14H12M13.6 14H22M9.8 17.6H12M13.6 17.6H22M9.8 21.2H12M13.6 21.2H19.4', 1.1) +
        D(11, 25, 0.7) + D(13.4, 25, 0.7);
    },
    // Tova’s drawing: the mast in crayon, very tall, on the back of a weather form
    crayon: function () {
      return P('M4.6 4.6H27.4V27.4H4.6Z') + P('M16 7.2L11.4 24.6M16 7.2L20.6 24.6', { sw: 1.4 }) +
        thin('M14.6 12.6H17.4M13.4 17.2H18.6M12.2 21.8H19.8M14.6 12.6L18.6 17.2M17.4 12.6L13.4 17.2', 0.9) +
        AC(16, 7.2, 1.4, '#ef9a9a', { sw: 1 }) + thin('M6.4 25.6Q9 24.4 11.4 25.4M20.6 25.4Q23 24.4 25.6 25.6', 1);
    },
    // sheets cut down from the gray pads of WEATHER FORM 3, typed in groups
    wxforms: function () {
      return P('M9 3.6H26.4V24.4', { sw: 1.2 }) + A('M5.6 7H23V28.4H5.6Z', '#c9cfd2') + P('M5.6 7H23V28.4H5.6Z') +
        thin('M5.6 11.4H23M11.4 7V11.4M17.2 7V11.4', 1) +
        thin('M8.4 15.4H12.4M14.2 15.4H18.2M8.4 19H12.4M14.2 19H18.2M8.4 22.6H12.4M14.2 22.6H18.2', 1.1);
    },
    // a toggle of brown horn on a snapped loop of hemp cord
    toggle: function () {
      return A('M6.4 17.6C6.4 15.6 10.6 14.8 16 14.8C21.4 14.8 25.6 15.6 25.6 17.6C25.6 19.6 21.4 20.4 16 20.4C10.6 20.4 6.4 19.6 6.4 17.6Z', '#e3c49f') +
        P('M6.4 17.6C6.4 15.6 10.6 14.8 16 14.8C21.4 14.8 25.6 15.6 25.6 17.6C25.6 19.6 21.4 20.4 16 20.4C10.6 20.4 6.4 19.6 6.4 17.6Z') +
        P('M14.2 15C12.8 10.6 13.6 6.6 15.4 5.4M17.8 15C19.2 10.6 18.4 6.6 16.6 5.4', { sw: 1.3 }) +
        thin('M15.4 5.4L14.6 3.4M16.6 5.4L17.6 3.6M14.6 3.4L13.4 3.8M17.6 3.6L18.8 3.2', 1);
    },
    // the chandler’s tide card for December, with Halvard’s note at the foot
    tidetable: function () {
      return P('M5.6 3.6H26.4V28.4H5.6Z') + A('M5.6 3.6H26.4V9.6H5.6Z', '#9fcfe6') +
        P('M7.6 7.6Q10 5.4 12.4 7.6T17.2 7.6T22 7.6T24.4 7', { sw: 1.2 }) +
        thin('M8.4 13.4H14M17 13.4H23.6M8.4 16.8H14M17 16.8H23.6M8.4 20.2H14M17 20.2H23.6', 1.1) +
        P('M8.4 24.6Q12 23.4 15.6 24.6T23.6 24.4', { sw: 1.1 });
    },
    // a brass satchel buckle, blackened, stamped R. A.
    buckle: function () {
      return A('M7 8.6H22.6V23.4H7Z', '#ecc879') + R(7, 8.6, 15.6, 14.8, 1.4) + R(10.4, 12, 8.8, 8, 0.8, { sw: 1.2 }) +
        P('M14.8 8.6V23.4', { sw: 1.4 }) + P('M22.6 11.4H28.4V20.6H22.6', { sw: 1.3 }) +
        thin('M3.6 12.4L7 12.4M3.6 19.6H7', 1);
    }
  };

  Art.add('numbers', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
