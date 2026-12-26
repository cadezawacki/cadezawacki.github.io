/* Art for "Dead Air" (story id 'deadair').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('deadair', { portraits: {…}, items: {…} }).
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
  var COL = { desmond: '#c7b7ea', teddy: '#f2919f', hollis: '#ecc879', pruitt: '#a8c6f0', winnie: '#a6dcc0', vivian: '#d9c08a', midge: '#8fd3d0' };

  // a pencil mustache under the nose, for the Night Clerk
  function pencilMustache() { return P('M27.4 35.4Q29.8 34.2 31.6 35M32.4 35Q34.2 34.2 36.6 35.4', { sw: 1.2 }); }

  var portraits = {
    // the star: silver hair swept back from a widow's peak, pencil mustache, a silk cravat at the open collar
    desmond: function (m) {
      var c = COL.desmond;
      return [
        P('M22.4 26.4C21.2 18.6 25.4 13.2 32 13.2C38.6 13.2 42.8 18.6 41.6 26.4'),
        P('M23.4 22.6C25 18.8 28.6 17.6 32 20.2C35.4 17.6 39 18.8 40.6 22.6'),
        thin('M26.4 15.6Q30.4 14.6 33.6 16.4M30.4 14.2Q35.6 13.6 39 16.6', 1),
        P(jaw(32, 24.4, 40.6, 9.6)), ears(32, 9.6, 27.2),
        face(m, { by: 24, my: 37.6, mw: 2.4, eyes: 'lined', browTilt: 0.4 }),
        pencilMustache(),
        neck(32, 3.8, 40, 43.4),
        P('M6 64C6.8 53.2 13.6 47.8 25 45.4M58 64C57.2 53.2 50.4 47.8 39 45.4'),
        P('M25 45.4L29.4 50.6M39 45.4L34.6 50.6'),
        A('M28.6 44.4Q32 46.8 35.4 44.4L34.2 49.4Q32 51 29.8 49.4Z', c),
        P('M30.4 50.8L28.8 58.4L32 61.2L35.2 58.4L33.6 50.8', { sw: 1.3 })
      ].join('');
    },

    // the announcer: a mop of waves, all elbows, a long college scarf flung over one shoulder
    teddy: function (m) {
      var c = COL.teddy;
      return [
        P('M22 26.6C20.6 21 22.4 16.6 25.4 15.2C26.2 12.2 29.6 11 32 12.6C34.6 10.8 38.4 12 39.2 15C42.2 16.2 43.6 20.8 42 26.6'),
        thin('M25.4 15.2Q27.6 17.6 30 16.2M32 12.6Q32.8 15.8 35.4 16M39.2 15Q38.2 18 40.6 19.6', 1.1),
        P(jaw(32, 24.8, 41.4, 9.4)), ears(32, 9.4, 27.6),
        face(m, { by: 24.4, my: 36.8, mw: 2.2, eyes: 'glance' }),
        neck(32, 3.4, 40.6, 44.4),
        P('M6 64C6.8 54 13.2 48.4 24.4 46M58 64C57.2 54 50.8 48.4 39.6 46'),
        P('M24.4 46L32 51.4L39.6 46'),
        A('M23.6 44.6Q32 49.6 40.4 44.6L41.8 47.6L39.4 64H33.4L35.6 50Q32 51.8 24.6 48.2Z', c),
        thin('M36.2 54.4H40.6M35.6 58.6H40M35 62.4H39.4', 1)
      ].join('');
    },

    // the producer: spectacles pushed up on his forehead, a high bald dome, suspenders, a stopwatch on a cord
    hollis: function (m) {
      var c = COL.hollis;
      return [
        P('M22.6 27C21.8 23.4 22 20.6 22.8 18.6M41.4 27C42.2 23.4 42 20.6 41.2 18.6'),
        P('M22.8 18.6C24.6 13.4 28.2 11.6 32 11.6C35.8 11.6 39.4 13.4 41.2 18.6'),
        C(28, 17.2, 2.6, { sw: 1.2 }), C(36, 17.2, 2.6, { sw: 1.2 }), thin('M30.6 17.2H33.4M25.4 17L22.8 18.6M38.6 17L41.2 18.6', 1),
        P(jaw(32, 24.6, 40.8, 9.6)), ears(32, 9.6, 27.6),
        face(m, { by: 24.6, my: 36.6, mw: 2.4, eyes: 'tired', nose: 'round' }),
        neck(32, 4, 40.2, 43.8),
        P('M5 64C5.8 53.4 13 47.6 24.6 45.4M59 64C58.2 53.4 51 47.6 39.4 45.4'),
        P('M24.6 45.4L32 50.4L39.4 45.4'),
        P('M22.2 47.2L24.8 64M41.8 47.2L39.2 64', { sw: 1.3 }),
        thin('M32 50.4L30.6 54.6', 1),
        AC(30.2, 57.6, 3, c, { sw: 1.3 }), P('M30.2 57.6V55.8M30.2 57.6L31.6 58.4', { sw: 1.1 })
      ].join('');
    },

    // the agency man: hair combed flat as a record, a sharp part, a narrow tie, a gold lighter in his fingers
    pruitt: function (m) {
      var c = COL.pruitt;
      return [
        P('M22.6 26.8C21.6 19 25.6 14 32 14C38.4 14 42.4 19 41.4 26.8'),
        P('M22.8 22.4C24.4 18.4 27.2 16.6 29.2 16.4L29.6 19.4C33.4 17 38.4 17.8 41.2 22.4'),
        thin('M29.2 16.4L29.6 19.4', 1.2),
        P(jaw(32, 24.6, 41, 9.2)), ears(32, 9.2, 27.4),
        face(m, { by: 24.4, my: 37, mw: 2.1, eyes: 'glance', browTilt: 0.6 }),
        neck(32, 3.6, 40.4, 44),
        P('M5 64C5.8 53.6 12.8 48 24.4 45.6M59 64C58.2 53.6 51.2 48 39.6 45.6'),
        P('M24.4 45.6L29.2 54.6L27.6 64M39.6 45.6L34.8 54.6L36.4 64'),
        A('M30.4 45.2H33.6L33 47.6L34.6 58.6L32 61.4L29.4 58.6L31 47.6Z', c),
        R(46.2, 54.2, 4.4, 6.2, 0.8, { sw: 1.2 }), thin('M46.2 56.6H50.6', 1)
      ].join('');
    },

    // the organist: white hair set in waves, half-moon spectacles on a chain, a cardigan with a cameo at the collar
    winnie: function (m) {
      var c = COL.winnie;
      return [
        P('M21.6 29.4C19.8 27.6 19.8 24.6 21.4 22.8C20.4 19.6 22.6 16.4 25.8 16.2C27.2 13 30 12 32 12.4C34 12 36.8 13 38.2 16.2C41.4 16.4 43.6 19.6 42.6 22.8C44.2 24.6 44.2 27.6 42.4 29.4'),
        thin('M24.4 20.4Q26.6 18.6 28.6 20.2Q30.6 18.4 32.6 20Q34.8 18.4 37 20.2Q38.6 18.8 40 20.4', 1.1),
        P(jaw(32, 25, 40.4, 8.8)), ears(32, 8.8, 27.8, 4.4),
        face(m, { by: 24.8, my: 36.6, mw: 2, eyes: 'lined' }),
        P('M25.6 29.4Q28 31.2 30.6 29.4M33.4 29.4Q36 31.2 38.4 29.4', { sw: 1.1 }), thin('M30.6 29.4H33.4', 0.9),
        thin('M25.6 29.4Q23.4 36 24.4 42.4M38.4 29.4Q40.6 36 39.6 42.4', 0.8),
        neck(32, 3.2, 39.6, 43.6),
        P('M6 64C6.8 54.4 13 49 24.4 46.6M58 64C57.2 54.4 51 49 39.6 46.6'),
        P('M24.4 46.6L30 64M39.6 46.6L34 64'),
        AC(32, 47.2, 2.4, c, { sw: 1.2 }),
        D(31.2, 55, 0.8), D(32, 60.2, 0.8)
      ].join('');
    },

    // the wife: a round fur hat, a good coat with the collar up, a charm bracelet at the wrist
    vivian: function (m) {
      var c = COL.vivian;
      return [
        A('M21 21.4C20.4 14.6 25.4 10.4 32 10.4C38.6 10.4 43.6 14.6 43 21.4C38.6 23.2 25.4 23.2 21 21.4Z', c),
        thin('M23.6 15.6l1 1.4M27.6 12.8l.6 1.6M32 12l0 1.6M36.4 12.8l-.6 1.6M40.4 15.6l-1 1.4M25 19.4l.8 1.2M29.6 18.2l.4 1.4M34.4 18.2l-.4 1.4M39 19.4l-.8 1.2', 0.9),
        P('M22.6 22.6C21.8 26.4 22.2 30.4 23.4 33.4M41.4 22.6C42.2 26.4 41.8 30.4 40.6 33.4'),
        P(jaw(32, 24.8, 40.8, 9)), ears(32, 9, 27.8, 4.2),
        face(m, { by: 24.8, my: 36.8, mw: 2.1, eyes: 'tired' }),
        neck(32, 3.2, 40.2, 43.4),
        P('M21.6 41.4L25.4 47.4L32 50.6L38.6 47.4L42.4 41.4'),
        P('M6 64C6.8 54.6 12.6 49.4 22.6 46.6M58 64C57.2 54.6 51.4 49.4 41.4 46.6'),
        P('M32 50.6V64'),
        D(29.6, 55.4, 0.8), D(29.6, 60.4, 0.8)
      ].join('');
    },

    // the sound-effects engineer at the console with you: a short bob, headphones on, a pencil behind each ear
    midge: function (m) {
      var c = COL.midge;
      return [
        P('M21.2 34.6C19.4 27 20.2 14.4 32 14.4C43.8 14.4 44.6 27 42.8 34.6'),
        P('M23.4 27.4C26 25.6 28 22.6 28.6 19.4C31 23.6 36.4 26.2 40.6 26.6'),
        P(jaw(32, 26, 41, 9)),
        face(m, { by: 25.2, my: 37, mw: 2.3 }),
        P('M20.6 27.4C19.6 16.6 24.6 10.4 32 10.4C39.4 10.4 44.4 16.6 43.4 27.4'),
        A('M18.4 27.4Q18.4 25.8 20 25.8H22.6V34.6H20Q18.4 34.6 18.4 33Z', c), A('M45.6 27.4Q45.6 25.8 44 25.8H41.4V34.6H44Q45.6 34.6 45.6 33Z', c),
        P('M17 21.4L21.4 25.6M47 21.4L42.6 25.6', { sw: 1.3 }),
        neck(32, 3.4, 40.4, 44.6),
        P('M6 64C6.8 54.2 13.4 48.8 24.4 46.2M58 64C57.2 54.2 50.6 48.8 39.6 46.2'),
        P('M24.4 46.2Q32 52.4 39.6 46.2'), thin('M23 48.6Q32 55.6 41 48.6', 1)
      ].join('');
    }
  };

  var items = {
    // the shooting script: a stapled stack, typed lines, a red-pencil bracket
    radioscript: function () {
      return P('M7.4 3.6H22.6L26.4 7.4V28.4H7.4Z') + P('M22.6 3.6V7.4H26.4') + thin('M10.4 9.6H19.6M10.4 13.2H23.2M10.4 16.4H21.4M10.4 19.6H23.2M10.4 22.8H18.8', 1) +
        A('M8.6 12.2H9.6V24.2H8.6Z', '#f2919f') + P('M9.8 3.6V5.8', { sw: 1.2 });
    },
    // Midge's cue sheet: numbered cues in square capitals
    cuesheet: function () {
      return A('M6.6 4H25.4V28H6.6Z', '#f6c7a0') + thin('M9.2 8.4H11.4M9.2 12.6H11.4M9.2 16.8H11.4M9.2 21H11.4', 1.2) +
        thin('M13.6 8.4H22.4M13.6 12.6H20.8M13.6 16.8H22.4M13.6 21H19.6', 1) + P('M9.2 24.8H22.8M9.2 25.8H22.8', { sw: 0.9 });
    },
    // the program log on its clipboard, ruled in columns
    clipboard: function () {
      return P('M6.6 6.4H25.4V29H6.6Z') + A('M12 3.6H20V8.2H12Z', '#b8c7d6') + thin('M9.4 12.2H22.6M9.4 15.6H22.6M9.4 19H22.6M9.4 22.4H22.6M9.4 25.8H22.6', 1) +
        thin('M14.2 11V27', 0.9);
    },
    // a purple carbon copy, its lines blurred
    carbon: function () {
      return A('M6 5.2H24.6L26 26.8H7.4Z', '#c7b7ea') + thin('M9.4 9.4Q14 8.8 21.8 9.6M9.6 13Q15 12.4 22.2 13.2M9.8 16.6Q14.6 16 22.4 16.8M10 20.2Q14 19.6 19.4 20.4', 1) +
        P('M21.6 24.2L25.2 21.2', { sw: 1.2 });
    },
    // revised pages on blue paper, fanned
    bluepages: function () {
      return P('M9.6 3.6L26 6.2L22.6 28.4L6.2 25.8') + A('M5.8 5.4H22.4V27.4H5.8Z', '#a8c6f0') + thin('M8.6 10H19.6M8.6 13.4H19.6M8.6 16.8H17.4M8.6 20.2H19.6M8.6 23.6H15.8', 1);
    },
    // Desmond's dented green thermos, its cup for a cap
    thermos: function () {
      return A('M10.6 8.6H21.4V27C21.4 28.4 20.4 29.2 19 29.2H13C11.6 29.2 10.6 28.4 10.6 27Z', '#a9d1a0') +
        P('M11.4 3.2H20.6L21.4 8.6H10.6Z') + thin('M10.6 12.6H21.4M10.6 24.8H21.4', 1) + R(13.4, 15.6, 5.2, 4.8, 0.6, { sw: 1.1 }) +
        P('M21.4 18.6L20.4 19.6L21.4 20.6', { sw: 1 });
    },
    // a china cup with a gold rim, on its saucer
    chinacup: function () {
      return A('M7.2 11.6H22.4C22.4 18.6 19.6 22.6 14.8 22.6C10 22.6 7.2 18.6 7.2 11.6Z', '#ecc879', { fo: '.4' }) +
        P('M7.2 11.6H22.4M7.2 11.6C7.2 18.6 10 22.6 14.8 22.6C19.6 22.6 22.4 18.6 22.4 11.6') +
        P('M22.2 13.6C26 13 27.4 15.6 25.8 17.6C24.8 18.8 22.8 19 21.4 18.4') +
        P('M3.6 24.6C3.6 23.2 8.6 22.2 14.8 22.2C21 22.2 26 23.2 26 24.6C26 26 21 27 14.8 27C8.6 27 3.6 26 3.6 24.6Z') +
        thin('M12.4 8.6Q13.4 6.8 12.4 5M16.8 8.6Q17.8 6.8 16.8 5', 1);
    },
    // a flat tin of honey drops, with the sponsor's bee
    honeytin: function () {
      return A('M4 14.4C4 11.4 9.4 9.2 16 9.2C22.6 9.2 28 11.4 28 14.4C28 17.4 22.6 19.6 16 19.6C9.4 19.6 4 17.4 4 14.4Z', '#f5d565') +
        P('M4 14.4V18.6C4 21.6 9.4 23.8 16 23.8C22.6 23.8 28 21.6 28 18.6V14.4') +
        E(16, 14.4, 2.4, 1.6, { sw: 1.1 }) + thin('M13.6 12.8Q12.4 11 14.6 11.8M18.4 12.8Q19.6 11 17.4 11.8M15 14.4H17', 1);
    },
    // a dented silver hip flask, engraved
    hipflask: function () {
      return P('M8.4 10.4C8.4 8.6 10 7.6 12 7.6H20C22 7.6 23.6 8.6 23.6 10.4V25.6C23.6 27.6 22 28.6 20 28.6H12C10 28.6 8.4 27.6 8.4 25.6Z') +
        A('M13.4 3.4H18.6V7.6H13.4Z', '#b8c7d6') + thin('M12.2 15.2Q16 13.4 19.8 15.2M12.6 19.4H19.4', 1) + P('M10.8 23.6Q12.4 24.8 13.2 23.2', { sw: 1 });
    },
    // an audition disc in a brown sleeve
    sleeve: function () {
      return A('M4.4 4.4H24.4V26.4H4.4Z', '#e3c49f') + P('M24.4 6.6C27.4 8.6 28.4 12 28.4 15.4C28.4 19 27 22.6 24.4 24.4') +
        C(14.4, 15.4, 4.6, { sw: 1.2 }) + D(14.4, 15.4, 0.9) + thin('M7 7.4H12.4', 1);
    },
    // the sixteen-inch air-check: lacquer on aluminum, grooves to the label
    lacquer: function () {
      return C(16, 16, 12.6) + thin('M16 5.6A10.4 10.4 0 0 1 26.4 16M16 7.8A8.2 8.2 0 0 0 7.8 16M9.4 21.6A8.6 8.6 0 0 0 22.8 21', 1) +
        AC(16, 16, 3.8, '#f5a48f', { sw: 1.2 }) + D(16, 16, 0.8);
    },
    // a cream letter with the sponsor's bee in the corner
    agencyletter: function () {
      return P('M5.6 4.4H26.4V27.6H5.6Z') + AC(21.6, 9, 2.6, '#f5d565', { sw: 1.1 }) + thin('M20.2 7.2L19.2 6.2M23 7.2L24 6.2', 0.9) +
        thin('M8.6 13.6H23.4M8.6 16.8H23.4M8.6 20H20.2', 1) + P('M8.6 24.2Q10.6 22.4 12.4 24.2T16.4 24', { sw: 1.2 });
    },
    // a hotel switchboard ticket, torn along its perforation
    callticket: function () {
      return A('M4.6 9.4H27.4V22.6H4.6Z', '#f6c7a0') + P('M9.8 9.4V22.6', { dash: '1.4 1.4', sw: 1.1 }) +
        thin('M12.6 13.4H24.2M12.6 16.4H22.6M12.6 19.4H20.4', 1) + C(7.2, 16, 1.2, { sw: 1 });
    },
    // a little brown pharmacy bottle, its label half soaked away
    vial: function () {
      return P('M12.4 4.2H19.6V7.8H12.4Z') + P('M12.4 7.8C9.8 9.2 9 11 9 13.6V26.2C9 27.8 10.2 28.8 11.8 28.8H20.2C21.8 28.8 23 27.8 23 26.2V13.6C23 11 22.2 9.2 19.6 7.8') +
        A('M9 15H23V23.6H15.4L13.4 21.6L11.6 23.6H9Z', '#e3c49f') + thin('M11.4 17.6H20.6M11.4 20.2H17.2', 1);
    },
    // Walter's theme: a sheet of manuscript, a staff, a line of notes
    score: function () {
      return P('M5 4.2H27V27.8H5Z') + thin('M7.6 9H24.4M7.6 11.4H24.4M7.6 13.8H24.4M7.6 16.2H24.4M7.6 18.6H24.4', 0.9) +
        AC(10.4, 15, 1.3, '#c7b7ea', { sw: 1 }) + D(15, 12.6, 1.2) + C(19.6, 10.2, 1.2, { sw: 1 }) + P('M11.7 15V9.6M16.2 12.6V7.2M20.8 10.2V4.8', { sw: 1 }) +
        thin('M7.6 23.4H18.4', 1);
    },
    // the first typescript, brown at the edges, a title strip half peeled away
    oldscript: function () {
      return P('M6.4 4H25.6V28H6.4Z') + A('M9 6.8H23V11.6H9Z', '#d9c08a') + P('M17.4 11.6L23 7.8', { sw: 1 }) +
        thin('M9 15.2H23M9 18.4H20.8M9 21.6H23M9 24.8H17.6', 1) + thin('M6.4 9.6Q8 10.6 6.4 12.2M25.6 20.6Q24 21.8 25.6 23.4', 0.9);
    },
    // disc nine: a ten-inch record with a plain label and a scratch near the edge
    record: function () {
      return C(16, 16, 11.2) + thin('M16 7.4A8.6 8.6 0 0 1 24.6 16M8.4 19.4A8.6 8.6 0 0 0 19.6 24', 1) +
        AC(16, 16, 3.4, '#a6dcc0', { sw: 1.2 }) + D(16, 16, 0.7) + P('M23.6 7.6L25.6 9.2', { sw: 1.2 });
    },
    // Teddy's college scarf, striped, with patch cords still knotted in it
    scarf: function () {
      return A('M6.4 4.4H12.4L13.6 20.4C14 23.2 16.4 24.4 19.4 23.6L25.2 22.2L26.6 27.4L19.8 29.2C13.6 30.6 8.6 27.4 8 21.2Z', '#f2919f') +
        thin('M6.8 9H12.8M7.2 13.6H13.2M18.6 23.8L20 28.8M22.6 22.8L24 27.8', 1) +
        P('M3.6 7.6Q8.4 12.4 4.8 17.2M15.8 5.6Q11.6 10.6 16.6 14.2', { sw: 1.2 }) + D(3.6, 7.6, 0.9) + D(15.8, 5.6, 0.9);
    }
  };

  Art.add('deadair', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
