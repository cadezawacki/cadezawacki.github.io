/* Art for “The Lamp Still Turning” (story id 'beacon').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('beacon', { portraits: {…}, items: {…} }).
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
  var COL = { hallam: '#9fb8e0', jory: '#ef9a7a', rook: '#f2d16b', beck: '#f7b37a', dilys: '#c9b4e6', amos: '#e7a9a2', merryn: '#8fd3d0' };

  var portraits = {
    // the Superintendent: a peaked Board cap with a blue band, a clipped mustache, a high collar buttoned to the throat
    hallam: function (m) {
      var c = COL.hallam;
      return [
        P('M21.2 21.6C20.8 15 25.4 11.4 32 11.4C38.6 11.4 43.2 15 42.8 21.6'),
        A('M20.2 21.6H43.8V24.8H20.2Z', c),
        P('M20.2 24.8C22.6 27 26.8 27.6 32 27.6C37.2 27.6 41.4 27 43.8 24.8', { sw: 1.3 }),
        D(32, 17.4, 1.1),
        P(jaw(32, 25.6, 42.8, 9)), ears(32, 9, 28),
        face(m, { ey: 30.4, by: 27.6, my: 39.8, mw: 1.9, browW: 1.5 }),
        P('M28.2 36.8Q32 35.2 35.8 36.8', { sw: 1.8 }),
        neck(32, 3.6, 42.4, 44.2),
        P('M27.4 43.6V47.4H36.6V43.6'),
        P('M5 64C5.8 54.2 12.6 49.2 24.4 47.4M59 64C58.2 54.2 51.4 49.2 39.6 47.4'),
        P('M24.4 47.4L32 64L39.6 47.4', { sw: 1.3 }),
        D(32, 53.6, 0.9), D(32, 58.6, 0.9),
        thin('M12.6 51.6L20.8 49.4M51.4 51.6L43.2 49.4', 1.1)
      ].join('');
    },

    // the boatman: a rolled knitted cap, a square jaw with stubble, a ribbed guernsey and broad shoulders
    jory: function (m) {
      var c = COL.jory;
      return [
        P('M21 22.4C20.6 15.4 25.2 11.8 32 11.8C38.8 11.8 43.4 15.4 43 22.4'),
        A('M20 20.8H44C44.8 21.6 44.8 24.4 44 25.2H20C19.2 24.4 19.2 21.6 20 20.8Z', c),
        thin('M24 21V25M28 21V25M32 21V25M36 21V25M40 21V25', 0.9),
        P(jaw(32, 25.2, 42.2, 11)), ears(32, 11, 27.8),
        face(m, { ey: 30, by: 27.4, my: 38.8, mw: 2.6, nose: 'round' }),
        thin('M24.6 37.4l.4.6M26 39.6l.4.6M39.4 37.4l-.4.6M38 39.6l-.4.6M30.4 41.4l.2.6M33.6 41.4l-.2.6', 0.9),
        neck(32, 4.8, 41.2, 44.2),
        P('M26.4 44.2Q32 47.8 37.6 44.2'),
        P('M3 64C3.8 53 11 47.4 24 45.2M61 64C60.2 53 53 47.4 40 45.2'),
        thin('M14.6 55.4L16 64M49.4 55.4L48 64M27 49.8V54M32 50.6V54.8M37 49.8V54', 1)
      ].join('');
    },

    // the ornithologist: a sou’wester tied under the chin, a sidelong look, field glasses on a strap
    rook: function (m) {
      var c = COL.rook;
      return [
        P('M22.4 22.2C22 15.2 26.4 11.6 32 11.6C37.6 11.6 42 15.2 41.6 22.2'),
        A('M14.6 24C18.8 20.8 45.2 20.8 49.4 24C47.4 25.8 44.4 26 42.2 25H21.8C19.6 26 16.6 25.8 14.6 24Z', c),
        P(jaw(32, 25.4, 41.6, 8.8)),
        thin('M23.4 26.6L27.6 42.4M40.6 26.6L36.4 42.4', 1),
        face(m, { ey: 30, by: 27.6, my: 38.2, mw: 2, eyes: 'glance' }),
        neck(32, 3.4, 41.4, 44.6),
        P('M6 64C6.8 54 13 48.8 24 46.6M58 64C57.2 54 51 48.8 40 46.6'),
        P('M24 46.6L28.6 51.6L32 47.6L35.4 51.6L40 46.6', { sw: 1.3 }),
        thin('M25.6 47.4L27.2 55.2M38.4 47.4L36.8 55.2', 1),
        R(24.6, 55.2, 6, 6.8, 1.6, { sw: 1.4 }), R(33.4, 55.2, 6, 6.8, 1.6, { sw: 1.4 }), thin('M30.6 57.6H33.4', 1.2)
      ].join('');
    },

    // the coxswain: bald on top with a fringe, a great square beard, and a cork lifejacket over his jersey
    beck: function (m) {
      var c = COL.beck;
      return [
        P('M22 28C21 19.6 25.4 14.4 32 14.4C38.6 14.4 43 19.6 42 28'),
        thin('M21.6 24.2Q20.4 26 21.4 28M42.4 24.2Q43.6 26 42.6 28', 1.1),
        ears(32, 10, 26.4),
        P('M22 29.4C21.4 40.2 25.6 47.4 32 47.4C38.4 47.4 42.6 40.2 42 29.4'),
        thin('M25.2 41.6l.8 1.4M28.4 44.4l.4 1.4M35.6 44.4l-.4 1.4M38.8 41.6l-.8 1.4', 0.9),
        face(m, { ey: 28.6, by: 25.6, my: 38.4, mw: 2.2, nose: 'round', eyes: 'lined' }),
        P('M27.6 35.6Q32 33.6 36.4 35.6', { sw: 1.4 }),
        P('M4 64C4.8 54.4 11.8 49.4 22.6 47.6M60 64C59.2 54.4 52.2 49.4 41.4 47.6'),
        A('M17.4 52H46.6V64H17.4Z', c),
        thin('M24.6 52V64M32 52V64M39.4 52V64M17.4 58H46.6', 1)
      ].join('');
    },

    // Amos’s wife: a knotted headscarf, lines at the eyes, a shawl crossed over
    dilys: function (m) {
      var c = COL.dilys;
      return [
        A('M20.4 28.4C19.4 18.6 24.6 12.2 32 12.2C39.4 12.2 44.6 18.6 43.6 28.4C40.4 22.8 23.6 22.8 20.4 28.4Z', c),
        P(jaw(32, 26.4, 41.8, 9.6)),
        thin('M20.6 28.6Q21.2 36 24.2 39.6M43.4 28.6Q42.8 36 39.8 39.6', 1),
        face(m, { ey: 30.6, by: 27.8, my: 38.8, mw: 2.1, eyes: 'lined' }),
        neck(32, 3.6, 41.6, 45),
        P('M8 64C9 55 15 49.6 25 47.4L32 56.4L39 47.4C49 49.6 55 55 56 64'),
        P('M25 47.4L20.4 64M39 47.4L43.6 64', { sw: 1.3 }),
        C(32, 58.6, 1.4, { sw: 1.1 })
      ].join('');
    },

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

    // the assistant keeper on the wireless with you: a wind-blown crop, a ribbed guernsey, headphones round the neck
    merryn: function (m) {
      var c = COL.merryn;
      return [
        P('M21.8 29.6C19.8 25.4 20.2 20.8 22.8 18.6C23 15.2 26.6 12.2 30 13.2C32.2 10.8 37.4 11.4 39 14.2C42.4 14.6 44.8 19 43.4 22.6C44.4 25 43.8 27.8 42.2 29.6'),
        P('M23.4 25.8C26 25.4 28.6 23.4 29.8 20.6C32.4 23.8 36.8 25.4 40.6 25.4'), thin('M39 14.2Q38.4 17 40.4 18.8M30 13.2Q29.4 16 31.4 17.4', 1),
        P(jaw(32, 26, 41, 9.2)), ears(32, 9.2, 28, 4.4),
        face(m, { by: 25.4, my: 37, mw: 2.4 }),
        neck(32, 3.4, 40.6, 43.4),
        P('M22 47.6Q20.4 42.8 24.6 41.6M42 47.6Q43.6 42.8 39.4 41.6', { sw: 1.3 }),
        P('M25 45.6Q32 49.2 39 45.6V49.6Q32 53.4 25 49.6Z'), thin('M28 47.2V51M31 47.9V51.6M34 47.8V51.6M37 46.8V50.8', 0.9),
        A('M19.6 47.2H24Q25.4 47.2 25.4 48.6V54.6Q25.4 56 24 56H19.6Q18.2 56 18.2 54.6V48.6Q18.2 47.2 19.6 47.2Z', c), A('M40 47.2H44.4Q45.8 47.2 45.8 48.6V54.6Q45.8 56 44.4 56H40Q38.6 56 38.6 54.6V48.6Q38.6 47.2 40 47.2Z', c),
        P('M6 64C6.6 56.4 10.6 51.6 18.2 49.4M58 64C57.4 56.4 53.4 51.6 45.8 49.4'),
        thin('M29 56.6H35M28 60.4H36', 1)
      ].join('');
    }
  };

  var items = {
    // the Board telegram: a buff form with a colored header and typed strips
    boardwire: function () {
      return A('M3.6 7H28.4V11.2H3.6Z', '#f2d16b') + R(3.6, 7, 24.8, 18, 1) +
        thin('M6.6 14.6H25.4M6.6 17.6H22M6.6 20.6H24', 1) + D(24.6, 9.1, 0.7);
    },
    // the station log: a thick ledger with a label and a torn stub showing
    stationlog: function () {
      return A('M7 4.4H24.6C25.4 4.4 26 5 26 5.8V27.6H8.4C7.6 27.6 7 27 7 26.2Z', '#c9b08a') +
        P('M10.6 4.4V27.6') + R(14, 9, 8.4, 4.4, 0.6, { sw: 1.2 }) +
        P('M26 12.4L28 13.2L26.4 14.4L28.2 15.6L26 16.4', { sw: 1.1 });
    },
    // side-cutting pliers with red grips
    pliers: function () {
      return A('M14.2 16.6L6.2 27.4C5.6 28.2 6.8 29 7.4 28.4L16.4 18.6Z', '#ef8f8f') + P('M17.8 16.6L25.8 27.4C26.4 28.2 25.2 29 24.6 28.4L15.6 18.6') +
        P('M14.2 16.6L12.2 5.4C12 4.2 13.6 3.6 14.2 4.6L17 13.6') + P('M17.8 16.6L19.8 5.4C20 4.2 18.4 3.6 17.8 4.6L15 13.6') +
        C(16, 15.2, 1.4, { sw: 1.2 });
    },
    // a coiled safety line with its canvas belt and brass clip
    safetyline: function () {
      return C(16, 13, 9, { sw: 1.4 }) + C(16, 13, 6.2, { sw: 1.2 }) + C(16, 13, 3.4, { sw: 1.1 }) +
        A('M6.4 23.6H25.6V28.2H6.4Z', '#e3c49f') + R(13.6, 22.8, 4.8, 6.2, 1, { sw: 1.2 });
    },
    // a hurricane lamp, lit
    hurricane: function () {
      return P('M11.6 6.4Q16 1.8 20.4 6.4') + P('M10.6 8H21.4') + P('M12 8C9.4 11.6 9.4 19.2 12 22.6M20 8C22.6 11.6 22.6 19.2 20 22.6') +
        A('M16 11.6C14.4 14 14.4 16.8 16 18.6C17.6 16.8 17.6 14 16 11.6Z', '#f5d565') +
        P('M9.6 22.6H22.4V27.8H9.6Z') + P('M8.6 27.8H23.4') + thin('M9.8 8V22.6M22.2 8V22.6', 1);
    },
    // a little black pocketbook, an elastic band round it and a ribbon marker
    pocketbook: function () {
      return R(9, 4.6, 14, 22.8, 1.6) + thin('M20.6 4.6V27.4', 1.2) + P('M11.6 4.6V2.8', { sw: 1.1 }) +
        A('M13.2 27.4V30.2L14.6 29.2L16 30.2V27.4Z', '#ef8f8f') + thin('M11.6 10H18.4M11.6 13H17.4', 1);
    },
    // a wedding photograph in a card frame: two figures outside a chapel door
    weddingphoto: function () {
      return A('M4.6 5H27.4V27H4.6Z', '#e3c49f') + R(7.4, 7.8, 17.2, 16.4, 0.4, { sw: 1.2 }) +
        C(13.2, 13.4, 1.8, { sw: 1.2 }) + P('M10.4 22.8C10.4 18.6 11.6 16.4 13.2 16.4C14.8 16.4 16 18.6 16 22.8', { sw: 1.2 }) +
        C(19.2, 13.8, 1.8, { sw: 1.2 }) + P('M16.4 22.8L17.6 16.6H20.8L22 22.8Z', { sw: 1.2 }) + thin('M17.2 11.8H21.4', 1);
    },
    // a short briar pipe, the stem chewed flat
    briar: function () {
      return A('M6.6 12.4H14.6V19.4C14.6 22.4 12.6 24.4 10.6 24.4C8.6 24.4 6.6 22.4 6.6 19.4Z', '#c9a07a') +
        P('M14.6 18.6L26.4 13.6C27.4 13.2 28 14.6 27 15L14.6 21') + E(10.6, 12.4, 4, 1.2, { sw: 1.2 }) + thin('M8.6 15.6V20.2M12.6 15.6V20.2', 1);
    },
    // a flat horn button with a twist of black thread
    hornbutton: function () {
      return AC(15, 15, 8.6, '#e3c49f') + C(15, 15, 6.2, { sw: 1.1 }) +
        D(13.2, 13.2, 0.9) + D(16.8, 13.2, 0.9) + D(13.2, 16.8, 0.9) + D(16.8, 16.8, 0.9) +
        P('M16.8 16.8C20 20 22.4 24.6 27.4 25.6', { sw: 1.2 }) + P('M13.2 13.2L16.8 16.8', { sw: 1.1 });
    },
    // a collector’s card tag on a snapped loop of thread
    specimentag: function () {
      return A('M10 8.6L15.2 4.6H27.4V17.4H15.2L10 13.4Z', '#f6c7a0') + C(14.2, 11, 1.1, { sw: 1.1 }) +
        thin('M18.4 9H25M18.4 12H24M18.4 15H22.6', 1) +
        P('M13.2 11.4C9 13 5.2 17.6 5 22.6M5 22.6L3.8 25.2M5 22.6L7 24.4', { sw: 1.2 });
    },
    // a torn notebook page: a bird tally and a row of long and short marks
    birdnotes: function () {
      return A('M5.4 4.2H26.6V25.6L24 27.4L21.6 25.8L19 27.6L16.4 25.8L13.8 27.6L11.2 25.8L8.6 27.6L5.4 25.6Z', '#a9d1a0') +
        P('M8.4 9.4Q10 7.8 11.6 9.4Q13.2 7.8 14.8 9.4', { sw: 1.2 }) + thin('M17.4 8.6V10.6M19.2 8.6V10.6M21 8.6V10.6M22.8 8.6V10.6M16.8 10.2L23.6 9', 1) +
        P('M8.2 17.4H11.2M13.2 17.4H13.4M15.4 17.4H18.4M20.4 17.4H20.6M8.2 21.6H8.4M10.4 21.6H13.4M15.4 21.6H15.6M17.6 21.6H20.6', { sw: 1.6 });
    },
    // the Morse card, its alphabet in rows of dots and dashes
    morsecard: function () {
      return A('M3.6 6.6H28.4V10.6H3.6Z', '#9fcfe6') + R(3.6, 6.6, 24.8, 18.8, 1) +
        P('M6.4 14.4H6.6M8.4 14.4H11M15 14.4H17.6M19.6 14.4H19.8M21.8 14.4H22M6.4 18.4H9M11 18.4H11.2M13.2 18.4H15.8M19.6 18.4H22.2M24.2 18.4H24.4M6.4 22.4H6.6M8.6 22.4H8.8M10.8 22.4H13.4M17 22.4H19.6M21.6 22.4H24.2', { sw: 1.5 });
    },
    // torn scraps of a ruled page, scattered
    logscraps: function () {
      return A('M4 6.6L12.4 4.6L14.2 11.8L6.4 14.2Z', '#f0e2b6') + P('M17.4 5.4L26.6 7.4L24.4 14.4L16.2 12.2Z') +
        P('M5.4 18L13.6 16.6L15.2 24.2L7 26.2Z') + P('M18.6 18.8L27.4 18.2L27.8 26.6L19.4 27.2Z') +
        thin('M7.6 8.6L12.8 7.4M18.6 9.2L24.8 10.6M8 21.4L13.6 20.4M20.6 22.4L26.6 22', 0.9);
    },
    // the torn leaf of the log, pieced together: red margin rule, ruled lines, a signature
    logleaf: function () {
      return A('M6 3.6H24.4L26 5.2V28.4H6Z', '#f0e2b6') + P('M9.6 3.6V28.4', { sw: 1.1 }) +
        thin('M11.6 8.6H23M11.6 12H23M11.6 15.4H22M11.6 18.8H23M11.6 22.2H20', 0.9) +
        P('M16.4 25.6Q18 23.8 19.4 25.6Q20.8 27 22.6 24.8', { sw: 1.1 }) + P('M6 10.6L8.2 11.8L6 13M6 19.6L8 20.8L6 22', { sw: 1 });
    },
    // the tide table: a card with a wave across it and the times in rows
    tidecard: function () {
      return R(3.8, 5.4, 24.4, 21.2, 1) + A('M3.8 15.6C7.8 11.4 11.8 11.4 16 15.6C20.2 19.8 24.2 19.8 28.2 15.6V26.6H3.8Z', '#9fcfe6', { fo: '.55' }) +
        thin('M7 9H14.6M17.4 9H25', 1) + D(10, 13.4, 0.8) + D(22, 17.8, 0.8);
    },
    // the gully ladder: two ropes, oak rungs, iron hooks at the top
    ropeladder: function () {
      var rungs = '';
      for (var i = 0; i < 5; i++) rungs += A('M10.4 ' + (8.6 + i * 4.4) + 'H21.6V' + (10.4 + i * 4.4) + 'H10.4Z', '#d9c08a', { sw: 1.1 });
      return P('M10.4 5.4V29.4M21.6 5.4V29.4') + P('M10.4 5.4C10.4 2.6 7 2.6 7 4.8M21.6 5.4C21.6 2.6 25 2.6 25 4.8', { sw: 1.4 }) + rungs;
    },
    // a tin flask of tea, its cup screwed on top
    teaflask: function () {
      return A('M10.4 10.6H21.6V27.4C21.6 28.4 20.8 29 19.8 29H12.2C11.2 29 10.4 28.4 10.4 27.4Z', '#a9d1a0') +
        P('M11.2 4.4H20.8V10.6H11.2Z') + thin('M11.2 7.4H20.8M10.4 15.6H21.6M10.4 24.2H21.6', 1) + P('M13.6 3H18.4', { sw: 1.2 });
    },
    // Fennick Light on its rock, the beam going out
    fennicklight: function () {
      return A('M17.6 9.4L28.6 5.4V13.4Z', '#f5d565') + P('M12.6 11.4L11 25.6H21L19.4 11.4') + P('M12.2 9.4H19.8V11.4H12.2Z') +
        P('M13.2 9.4Q16 5.2 18.8 9.4') + thin('M11.8 17H20.2M11.4 21.4H20.6', 1) +
        P('M3 28.6C6 25.6 9 25.4 11 25.6H21C23 25.4 26 25.6 29 28.6');
    }
  };

  Art.add('beacon', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
