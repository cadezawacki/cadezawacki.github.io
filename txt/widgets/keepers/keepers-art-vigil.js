/* Art for "The Salt Vigil" (story id 'vigil').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('vigil', { portraits: {…}, items: {…} }).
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
  var COL = { dorcas: '#dcc29c', mallory: '#dde4ee', ashdown: '#b9c0cc', honora: '#e9cf8a', tobit: '#e3b07c', tansy: '#f3cf6b' };

  var portraits = {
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

    // the minister: a long hollow-cheeked face, receding hair, a white preaching band at the throat
    mallory: function (m) {
      var c = COL.mallory;
      return [
        P('M23.4 24.6C22.8 16.6 26.2 12.4 32 12.4C37.8 12.4 41.2 16.6 40.6 24.6'),
        thin('M23.6 21.4C25.4 18.6 27 18.2 28.4 18.6M40.4 21.4C38.6 18.6 37 18.2 35.6 18.6', 1),
        P(jaw(32, 24, 42.2, 8.4)), ears(32, 8.4, 26.6),
        face(m, { ey: 27.6, by: 24.2, my: 37.4, mw: 2, eyes: 'tired' }),
        thin('M26.2 33.4q.9 1.8.5 3.4M37.8 33.4q-.9 1.8-.5 3.4', 0.9),
        neck(32, 3, 40.8, 44.4),
        P('M7 64C7.8 53.8 14.4 48.4 26 45.6M57 64C56.2 53.8 49.6 48.4 38 45.6'),
        P('M26 45.6L30.2 64M38 45.6L33.8 64'),
        P('M27.2 44.4H36.8', { sw: 1.3 }),
        A('M29.6 44.4H34.4V50.4L32 49.2L29.6 50.4Z', c, { sw: 1.2 })
      ].join('');
    },

    // the squire: heavy and square, gray side-whiskers, a high stock, jet buttons down the coat and one gone
    ashdown: function (m) {
      var c = COL.ashdown;
      return [
        P('M20.8 25.4C20.2 16.4 25.4 12.2 32.6 12.2C39.6 12.2 44 16.6 43.2 25.4'),
        thin('M27.2 13.2Q28.4 17.2 33.4 18.4', 1),
        P(jaw(32, 25.4, 43, 11)), ears(32, 11, 28.2),
        P('M21.2 27.4C20.4 32.6 22 37.4 25.6 39.6M42.8 27.4C43.6 32.6 42 37.4 38.4 39.6'),
        thin('M22.4 30.2l1.4.6M22.6 33.2l1.4.6M23.6 36.2l1.3.7M41.6 30.2l-1.4.6M41.4 33.2l-1.4.6M40.4 36.2l-1.3.7', 0.9),
        face(m, { ey: 28.8, by: 25.2, my: 37.8, mw: 2.4, browW: 1.7, nose: 'round' }),
        neck(32, 4.6, 42.4, 44.6),
        P('M2.6 64C3.6 52.4 11.2 46.8 24.6 44.8M61.4 64C60.4 52.4 52.8 46.8 39.4 44.8'),
        A('M26.4 44.6L32 49.6L37.6 44.6L36 51.2L32 49.6L28 51.2Z', c, { sw: 1.3 }),
        P('M24.6 44.8L30.4 64M39.4 44.8L33.6 64'),
        D(32, 54.2, 1), D(32, 58, 1),
        thin('M31.2 62.4l.8-1.4l.8 1.4M32 61V62.8', 0.8)
      ].join('');
    },

    // the mother: a widow's lace cap though she is no widow, hair parted dead center, a gold locket
    honora: function (m) {
      var c = COL.honora;
      return [
        P('M20.2 25C19.2 15.4 24.6 10.6 32 10.6C39.4 10.6 44.8 15.4 43.8 25'),
        thin('M20.2 25q1.2-1.8 2.6-.4q1-2 2.4-.6M43.8 25q-1.2-1.8-2.6-.4q-1-2-2.4-.6', 1),
        P('M23.4 23.2C26.4 21 29.4 19.6 32 17.6C34.6 19.6 37.6 21 40.6 23.2'),
        P(jaw(32, 24.6, 40, 8.8)), ears(32, 8.8, 27.2),
        face(m, { ey: 28, by: 24.8, my: 35.8, mw: 2, eyes: 'tired' }),
        neck(32, 3.2, 38.6, 44.8),
        P('M28.8 44.8C30 46 34 46 35.2 44.8'),
        P('M9.4 64C10.2 54 16.2 48.8 27 46.4M54.6 64C53.8 54 47.8 48.8 37 46.4'),
        thin('M28.6 45.6Q32 50.6 35.4 45.6', 0.9),
        AC(32, 52.6, 2.4, c, { sw: 1.2 }),
        thin('M18.4 56.4V64M45.6 56.4V64', 1)
      ].join('');
    },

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
    }
  };

  var items = {
    // the Court's writ, under a red wafer seal with ribbon tails
    writ: function () {
      return R(6, 3.6, 20, 24.4, 1) + thin('M9.4 8.6H22.6M9.4 12H22.6M9.4 15.4H19.4', 1) +
        P('M18.6 24.4L17.2 29M22.2 24.4L23.6 29', { sw: 1.2 }) + AC(20.4, 21.8, 3, '#e8a2a2', { sw: 1.2 }) + D(20.4, 21.8, 0.8);
    },
    // a cheap chapel tract: a woodcut of a loaf with a serpent through it
    tract: function () {
      return R(7, 3.4, 18, 25.2, 0.8) +
        A('M10 13.4C10 11 12.6 9.4 16 9.4C19.4 9.4 22 11 22 13.4C22 15.8 19.4 17.4 16 17.4C12.6 17.4 10 15.8 10 13.4Z', '#ead3a6', { sw: 1.2 }) +
        P('M9.4 16.6C12 10.4 15 18 17.2 12.6C18.6 9.4 21.2 9.8 22.4 12', { sw: 1.3 }) + D(22.6, 12.2, 0.8) +
        thin('M10 21.6H22M10 24.6H18.4', 1);
    },
    // a twist of brown paper, the gray-pink salt spilling from its mouth
    salttwist: function () {
      return A('M7.4 9.4L16.6 27.4L24.6 8.2C19.4 10.4 12.6 11 7.4 9.4Z', '#f1c8cd') +
        P('M7.4 9.4C12.6 7.4 19.4 6.8 24.6 8.2') + thin('M12 10.6L16.4 22.6M19.6 9.8L17.2 20', 0.9) +
        P('M16.6 27.4l-1.6 2.6M16.6 27.4l1.8 2.4', { sw: 1.2 }) +
        D(12.2, 7.4, 0.6) + D(15.4, 6.2, 0.6) + D(18.8, 6.4, 0.6) + D(21.6, 7, 0.5) + D(13.8, 4.8, 0.5) + D(17.4, 4.4, 0.45);
    },
    // the wake-loaf: round, burned at the rim, stamped with the knot, broken across
    wakeloaf: function () {
      return A('M3.6 17C3.6 11.4 9.2 7 16 7C22.8 7 28.4 11.4 28.4 17C28.4 22.6 22.8 27 16 27C9.2 27 3.6 22.6 3.6 17Z', '#e2bd8a') +
        E(16, 17, 10, 7.8, { sw: 1, dash: '1.4 2' }) + R(11.4, 11.6, 9.2, 9.2, 1, { sw: 1.1 }) +
        P('M16 12.8C18.8 13 19.4 17 17 18.2C15 19.2 13 17.4 13.6 15.6C14.2 13.6 18 14 18.4 16.2C18.8 18.6 16 19.8 14.6 18.2C13.4 16.8 14 13.4 16 12.8Z', { sw: 1.1 }) +
        thin('M3.8 14.6L8.4 15.8L11.4 14.4M28 20.2L23.4 19.6L20.6 20.8M16 27L15.2 23.6L16 20.8', 0.9);
    },
    // a carved jet mourning button, the thread torn through its shank
    jetbutton: function () {
      return C(16, 15, 9.2, { f: 'currentColor', fo: '.16' }) + C(16, 15, 6.6, { sw: 1 }) +
        thin('M16 11.4C18.6 11.4 19.8 14.4 18.2 16.2C16.8 17.8 13.8 17.2 13.6 15C13.4 13 15.4 12.2 16.6 13.4C17.4 14.2 16.8 15.6 15.8 15.4', 1) +
        thin('M10.4 11.2Q11.6 9.2 13.8 8.4', 1.1) + P('M16 24.2V26.6') +
        thin('M16 26.6c-1.4.6-1 2-2.4 2.4M16 26.6c1.2.8.6 1.8 1.8 2.6', 0.9);
    },
    // Dorcas's salt-book: long and narrow, hung on a nail, cockled by the dyke water
    saltbook: function () {
      return A('M9.4 3.8C9.4 3.2 9.8 2.8 10.4 2.8H21.6C22.2 2.8 22.6 3.2 22.6 3.8V28.2C22.6 28.8 22.2 29.2 21.6 29.2H10.4C9.8 29.2 9.4 28.8 9.4 28.2Z', '#c8d5b4') +
        P('M12 2.8V29.2') + C(17.2, 6.2, 1, { sw: 1 }) +
        thin('M14.4 11.4Q16.2 9.8 18 11.4Q16.2 13 14.4 11.4ZM18 11.4L19.4 10.4V12.4Z', 0.9) +
        thin('M14 18.4C16 16.8 18 20.2 20.6 18.2M14 22C16.2 20.4 18.4 23.6 20.6 21.8M14 25.4C16 24 18.2 26.8 20.6 25.2', 1);
    },
    // Absalom's sin-book: small, fat, black oilcloth, tied round with a strap
    sinbook: function () {
      return R(7.4, 5.6, 16.4, 21.6, 1.6, { f: 'currentColor', fo: '.2' }) + P('M10.4 5.6V27.2') +
        thin('M23.8 7.6H25.4V28.6H9.8V27.2', 1) + P('M7.4 15.6H25.4', { sw: 1.3 }) +
        R(15.6, 13.8, 3.6, 3.6, 0.4, { sw: 1.1 }) + thin('M13 9.6H20.6M13 22H19.6', 0.9);
    },
    // Tobit's punt pole: sixteen feet of ash with a forked iron foot
    puntpole: function () {
      return A('M25.2 2.4L28.2 5L9.4 27.2L6.4 24.6Z', '#d6bd8f') + thin('M23.4 7.4L24.6 8.4M15.6 16.6L16.8 17.6', 1) +
        P('M7.8 26L4 28.6M7.8 26L6.6 30.4', { sw: 1.4 }) + thin('M8.6 24.2L10.4 25.8', 1.2);
    },
    // Aubrey's letter: folded in three, addressed in a neat young hand
    aubreyletter: function () {
      return A('M4.4 8.4H27.6V24.6H4.4Z', '#cfe0f2') + thin('M4.4 13.8H27.6M4.4 19.2H27.6', 0.9) +
        thin('M8.6 16.2H18.4M8.6 21.6H14.6', 1) + P('M21.2 15.2Q22 17.6 23.4 16.2Q24.4 15 25.2 17.4', { sw: 1.1 });
    },
    // fen skates: wooden soles, long rusty blades curled up at the toe, rotten straps
    skates: function () {
      return A('M4.6 14.4C4.6 13.4 5.4 12.6 6.4 12.6H23.4C24.4 12.6 25.2 13.4 25.2 14.4V15.8C25.2 16.8 24.4 17.6 23.4 17.6H6.4C5.4 17.6 4.6 16.8 4.6 15.8Z', '#d8bf94') +
        P('M5.4 21H25.8C28.6 21 29.6 17.8 27.6 15.8') + thin('M8.2 17.6V21M21.6 17.6V21', 1.1) +
        P('M9.6 12.6C9.4 8.8 14.4 8 15.4 12.4M13 12.6C13.8 10.2 17.8 9.8 18.6 12.6', { sw: 1.2 }) +
        D(11.4, 22.6, 0.45) + D(15.8, 22.4, 0.45) + D(20.2, 22.7, 0.45) + D(24, 22.3, 0.45);
    },
    // the 1867 map of Hask Level: the river, the little squares of the old parish, a pencil line across the bank
    dykemap: function () {
      return A('M3.6 6.4L11.6 4.6L20.4 6.4L28.4 4.6V25.6L20.4 27.4L11.6 25.6L3.6 27.4Z', '#b9d6ae') +
        thin('M11.6 4.6V25.6M20.4 6.4V27.4', 0.9) +
        P('M3.6 14.6C8.6 12.6 11.6 18.6 16.4 16.6C21 14.6 23.6 19.4 28.4 17.4', { sw: 1.3 }) +
        P('M14.2 12.8L18.2 20.2', { sw: 1.7 }) +
        R(5.8, 19.8, 2.2, 2.2, 0, { sw: 1 }) + R(8.8, 21.4, 2.2, 2.2, 0, { sw: 1 }) + thin('M7.4 8.6V12.4M5.8 10H9', 1);
    },
    // the parish register: a heavy book in oilcloth, a cross on the cover
    register: function () {
      return A('M5.6 6.6C5.6 5.6 6.4 4.8 7.4 4.8H25.6V27.2H7.4C6.4 27.2 5.6 26.4 5.6 25.4Z', '#d9cbb0') +
        P('M9 4.8V27.2') + thin('M5.6 10.4H9M5.6 21.6H9', 1) + thin('M25.6 6.6H27.2V28.8H8.6V27.2', 1) +
        R(13.8, 9.4, 8.4, 4.8, 0.6, { sw: 1.1 }) + P('M18 17.2V24.6M15.4 19.6H20.6', { sw: 1.2 });
    },
    // the hag-stone: a gray flint with a hole worn through it, on a loop of string
    hagstone: function () {
      return P('M16 3.2C12.2 3.2 11.4 8.2 13.6 11.4M16 3.2C19.8 3.2 20.6 8.2 18.4 11.4', { sw: 1.1 }) +
        A('M9 19.6C8.4 14.2 12.4 11 16.6 11.2C21.6 11.4 24.6 15.2 23.8 20.4C23.2 25.2 19.2 28 15.2 27.6C11.6 27.2 9.4 24 9 19.6Z', '#c4c9cf') +
        E(16.4, 17.8, 2.4, 2) + thin('M13.6 11.4L15.2 16M18.4 11.4L17.6 16', 1) +
        D(12.2, 21.8, 0.5) + D(20.4, 23.2, 0.5) + D(19.8, 14.6, 0.4) + D(13.4, 24.8, 0.4);
    }
  };

  Art.add('vigil', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
