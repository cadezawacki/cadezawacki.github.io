/* Art for "The Likeness" (story id 'likeness').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('likeness', { portraits: {…}, items: {…} }).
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
  var COL = { dimity: '#d9c8e8', pim: '#f3cf6b', tolley: '#b9c0cc', isabeau: '#b9d6ae', cottle: '#e8a2a2', butler: '#e9cf8a' };

  var portraits = {
    // the cleaner: a frilled mob cap over white hair, a knitted shawl crossed at the breast, a feather duster
    dimity: function (m) {
      var c = COL.dimity;
      return [
        A('M18.6 24.2C17.2 15.4 23.6 9.6 32 9.6C40.4 9.6 46.8 15.4 45.4 24.2C42.4 21.8 37.6 20.6 32 20.6C26.4 20.6 21.6 21.8 18.6 24.2Z', c),
        thin('M18.6 24.2q1.4 1.2 2.8 0q1.4 1.2 2.8 0M45.4 24.2q-1.4 1.2-2.8 0q-1.4 1.2-2.8 0', 0.9),
        thin('M24.4 21.2C26.6 20.4 28.8 20.2 31 20.4M33 20.4C35.2 20.2 37.4 20.4 39.6 21.2', 1),
        P(jaw(32, 24, 40.2, 9)), ears(32, 9, 27),
        face(m, { ey: 28.2, by: 25, my: 36, mw: 2, eyes: 'lined', nose: 'round' }),
        thin('M25.6 33.6q.7 1.2 1.8 1.6M38.4 33.6q-.7 1.2-1.8 1.6', 0.9),
        neck(32, 3.4, 39, 44.6),
        P('M7.4 64C8.2 53.8 14.4 48.6 25.6 46.2M56.6 64C55.8 53.8 49.6 48.6 38.4 46.2'),
        P('M25.6 46.2L38.6 58.4M38.4 46.2L25.4 58.4'),
        thin('M28.6 49l1.2 1.2M31.2 51.4l1.2 1.2M35.4 49l-1.2 1.2M32.8 51.4l-1.2 1.2', 0.9),
        P('M50.2 64L52.8 50.4', { sw: 1.3 }),
        thin('M52.8 50.4l-2.2-3.4M52.8 50.4l.2-4.2M52.8 50.4l2.4-3.2M52.8 50.4l3.4-1.4', 1)
      ].join('');
    },

    // the watchman's granddaughter: a tangle of short hair, flying goggles pushed up on her forehead, a cap too big for her
    pim: function (m) {
      var c = COL.pim;
      return [
        P('M21.6 27C20.8 19.2 25 14.6 32 14.6C39 14.6 43.2 19.2 42.4 27'),
        thin('M21.6 27q-1.6-1.2-.8-3.2M42.4 27q1.6-1.2.8-3.2M24.2 18.4q-1.8-.6-2.4-2.4M39.8 18.4q1.8-.6 2.4-2.4', 1),
        AC(26.6, 19.6, 3.2, c, { sw: 1.3 }), AC(37.4, 19.6, 3.2, c, { sw: 1.3 }),
        P('M29.8 19.6H34.2M23.4 19.6L21.4 21M40.6 19.6L42.6 21', { sw: 1.2 }),
        P(jaw(32, 27, 41, 9.4)), ears(32, 9.4, 29.2, 4.2),
        face(m, { ey: 30.4, by: 27.6, my: 37, mw: 2.2 }),
        D(27, 34, 0.35), D(28.4, 34.6, 0.35), D(35.6, 34.6, 0.35), D(37, 34, 0.35),
        neck(32, 3.2, 40.2, 45),
        P('M10.4 64C11.2 54.6 16.2 49.4 25.8 47.2M53.6 64C52.8 54.6 47.8 49.4 38.2 47.2'),
        P('M25.8 47.2L32 53L38.2 47.2'),
        thin('M19.4 54.4V64M44.6 54.4V64', 1), D(32, 57, 0.9), D(32, 61, 0.9)
      ].join('');
    },

    // the night watchman: a peaked cap with a badge, a walrus mustache, a caped greatcoat buttoned high, a whistle on a chain
    tolley: function (m) {
      var c = COL.tolley;
      return [
        P('M20.4 23.4C20.6 15.4 25.4 11.4 32 11.4C38.6 11.4 43.4 15.4 43.6 23.4'),
        P('M19 23.4H45C45.8 24.8 44.6 25.8 43.2 25.8H20.8C19.4 25.8 18.2 24.8 19 23.4Z'),
        A('M29.8 15.6H34.2L35 19.4L32 21.2L29 19.4Z', c, { sw: 1.1 }),
        P(jaw(32, 25.8, 42.2, 10.4)), ears(32, 10.4, 28.4),
        face(m, { ey: 30, by: 27.2, my: 39.4, mw: 2.2, eyes: 'tired', nose: 'round', browW: 1.6 }),
        P('M26.2 37.2C28.2 35.4 30.4 35.6 32 36.6C33.6 35.6 35.8 35.4 37.8 37.2C37 39.4 34.4 38.8 32 38C29.6 38.8 27 39.4 26.2 37.2Z', { sw: 1.3 }),
        neck(32, 4.6, 41.8, 45),
        P('M3.4 64C4.2 52.6 11.6 46.8 25 45M60.6 64C59.8 52.6 52.4 46.8 39 45'),
        P('M8 54.4C15 50.2 22.4 48.4 32 48.4C41.6 48.4 49 50.2 56 54.4'),
        P('M27.4 45V64M36.6 45V64'), D(32, 53.4, 0.9), D(32, 58.6, 0.9),
        thin('M36.6 50.4Q41.4 53.6 42.6 57.4', 0.9), P('M41.8 57.4H45', { sw: 1.4 })
      ].join('');
    },

    // the weather-maker: hair piled up with a pencil through it, brass goggles round her neck, a leather apron
    isabeau: function (m) {
      var c = COL.isabeau;
      return [
        P('M21 25.8C19.8 17.4 24.8 12.2 32 12.2C39.2 12.2 44.2 17.4 43 25.8'),
        P('M26.2 13.4C26.4 8.6 29 6.4 32 6.4C35 6.4 37.6 8.6 37.8 13.4'),
        P('M27.6 4.2L39.4 11.2', { sw: 1.3 }), thin('M39.4 11.2l1.4.8', 1.6),
        P(jaw(32, 25.6, 41.4, 9.6)), ears(32, 9.6, 28.4),
        face(m, { ey: 29.2, by: 25.6, my: 36.8, mw: 2.2, eyes: 'glance' }),
        neck(32, 3.6, 40.2, 44.6),
        AC(26.4, 47.2, 3, c, { sw: 1.3 }), AC(37.6, 47.2, 3, c, { sw: 1.3 }), P('M29.4 47.2H34.6', { sw: 1.2 }),
        P('M6.4 64C7.2 54 13.6 48.4 23.2 46.2M57.6 64C56.8 54 50.4 48.4 40.8 46.2'),
        P('M20.8 64V54.8C20.8 52.8 22.4 51.6 24.4 51.6H39.6C41.6 51.6 43.2 52.8 43.2 54.8V64'),
        thin('M20.8 51.6L18.6 47.6M43.2 51.6L45.4 47.6', 1),
        thin('M27.2 57.6H36.8V62.8H27.2Z', 0.9)
      ].join('');
    },

    // the impresario: hair oiled flat, side-whiskers, a high wing collar and cravat, a red carnation, a watch chain
    cottle: function (m) {
      var c = COL.cottle;
      return [
        P('M21.2 25C20.6 16.6 25.4 12.4 32 12.4C38.6 12.4 43.4 16.6 42.8 25'),
        thin('M24.6 14.6C28 16.4 33 15.6 36.4 13.6M30.2 12.6Q29.4 15 27 16.2', 1),
        P(jaw(32, 25, 42.4, 10)), ears(32, 10, 27.8),
        P('M22 27.6C21.6 32.6 22.8 36.8 26 38.8M42 27.6C42.4 32.6 41.2 36.8 38 38.8'),
        face(m, { ey: 28.6, by: 25.2, my: 37, mw: 2.4, browW: 1.6, browTilt: 0.4 }),
        neck(32, 4, 42.2, 44.6),
        P('M26.4 44.6L29.2 48.4M37.6 44.6L34.8 48.4'),
        P('M29.2 48.4C30.4 47.4 33.6 47.4 34.8 48.4L33.4 53H30.6Z'),
        P('M5 64C5.8 53.4 12.6 47.8 25 45.6M59 64C58.2 53.4 51.4 47.8 39 45.6'),
        P('M25 45.6L30.6 64M39 45.6L33.4 64'),
        AC(45.2, 52.2, 2.6, c, { sw: 1.2 }), thin('M45.2 54.8l-.6 2.4', 1),
        thin('M33.4 59.4Q38.6 62.4 44 59.8', 0.9), D(44, 59.8, 0.9)
      ].join('');
    },

    // the Steam Butler: a riveted brass dome, two lamp eyes, a grille for a mouth, a bow tie and a funnel at the crown
    butler: function (m) {
      var c = COL.butler;
      var grille = m === 'smile' ? 'M26.6 37.4Q32 41.4 37.4 37.4' : m === 'sad' ? 'M26.6 39.4Q32 36.4 37.4 39.4' : 'M26.6 38.4H37.4';
      return [
        P('M29.6 11.6V7.8H34.4V11.6'), thin('M30.4 5.4q.8-1.4 0-2.8M33.6 5.4q.8-1.4 0-2.8', 1),
        P('M19.6 28.4C19.6 18.2 24.8 11.6 32 11.6C39.2 11.6 44.4 18.2 44.4 28.4V38.4C44.4 41.8 41.6 44.2 38.2 44.2H25.8C22.4 44.2 19.6 41.8 19.6 38.4Z'),
        AC(26.6, 28.4, 3.4, c, { sw: 1.3 }), AC(37.4, 28.4, 3.4, c, { sw: 1.3 }),
        D(26.6, 28.4, m === 'worried' ? 0.7 : 1.1), D(37.4, 28.4, m === 'worried' ? 0.7 : 1.1),
        P(grille, { sw: 1.3 }), thin('M28.8 36.6v3.6M32 36.8v3.6M35.2 36.6v3.6', 0.8),
        D(21.8, 20.8, 0.55), D(42.2, 20.8, 0.55), D(21.6, 40.2, 0.55), D(42.4, 40.2, 0.55),
        P('M15.4 30.4H19.6M44.4 30.4H48.6', { sw: 1.4 }),
        P('M28 44.2V47.2M36 44.2V47.2'),
        P('M4.6 64C5.4 54 12 48.6 24 47.2H40C52 48.6 58.6 54 59.4 64'),
        P('M27 49.2L32 51.6L37 49.2V54L32 51.6L27 54Z', { sw: 1.3 }),
        P('M24 47.2L29 64M40 47.2L35 64'), D(32, 57.4, 0.9), D(32, 61.6, 0.9)
      ].join('');
    }
  };

  var items = {
    // a ginger biscuit from the tea cart, cracked across, a bite out of one edge
    biscuit: function () {
      return A('M4.4 16C4.4 9.4 9.6 4.6 16 4.6C21.8 4.6 26.4 8.4 27.4 13.4C25.6 13 24 14.4 24.4 16.2C24.8 18 26.6 18.8 27.6 18.6C26.8 24.4 21.8 27.4 16 27.4C9.6 27.4 4.4 22.6 4.4 16Z', '#e3b07c') +
        thin('M9 12.4l.9.4M13.6 9.2l.9.4M18.8 10.2l.9.4M10.6 19.6l.9.4M15.6 22.4l.9.4M20.4 19.8l.9.4M14.6 15.4l.9.4', 1.2) +
        thin('M7.4 21.6L12.4 17.4L13.8 19.2', 0.9);
    },
    // the blueprint of No. 47: a blue sheet, the drawing of a woman cut away to show a coiled spring
    blueprint: function () {
      return A('M3.6 5.4H28.4V26.6H3.6Z', '#b8d0ec') +
        thin('M11.6 5.4V26.6M20.4 5.4V26.6M3.6 16H28.4', 0.7) +
        C(16, 9.4, 2.2, { sw: 1.1 }) + P('M16 11.6V20.6M12.4 14L16 13.2L19.6 14M16 20.6L13.6 25M16 20.6L18.4 25', { sw: 1.1 }) +
        thin('M16 15.6m-1.6 0a1.6 1.6 0 1 0 3.2 0a1 1 0 1 0-2 0', 0.9) +
        thin('M22.6 8.4H26.4M22.6 10.6H25.4M5.6 23.4H9.4', 0.8);
    },
    // a legal paper on stiff foolscap, tied with pink tape, a seal at the foot
    document: function () {
      return A('M7 3.4H22.4L25.4 6.4V28.6H7Z', '#f1e3c4') + P('M22.4 3.4V6.4H25.4') +
        thin('M10.2 9.4H21.8M10.2 12.6H21.8M10.2 15.8H21.8M10.2 19H17.4', 1) +
        C(20.2, 23.6, 2.4, { sw: 1.1 }) + thin('M19 26l-1 2.4M21.4 26l1 2.4', 1) +
        thin('M10.2 24.4Q11.8 22.4 13.4 24.6T16.4 23.8', 1);
    },
    // the Telectroscope's lens: a great polished disc in a brass ring, light running across it
    lens: function () {
      return C(16, 16, 12.2, { sw: 1.6 }) + AC(16, 16, 9.6, '#cfe0f2', { sw: 1.1 }) +
        thin('M10.4 12.4Q12.6 9 16.4 8.6M9.6 16.2Q9.8 14.6 10.4 13.6', 1.2) +
        D(16, 3.8, 0.7) + D(28.2, 16, 0.7) + D(16, 28.2, 0.7) + D(3.8, 16, 0.7);
    },
    // a letter crumpled into a ball and smoothed out again, the hand shaking all across it
    letter: function () {
      return A('M5.4 5.2L14.6 4.2L26.2 5.6L27.2 15.4L26.2 27.6L15.8 26.6L5 27.8L5.8 16.2Z', '#f4ecd8') +
        thin('M5.8 16.2L15.6 15.4L27.2 15.4M14.6 4.2L15.6 15.4L15.8 26.6', 0.7) +
        P('M8.4 9.4l1.2-1.4l1 1.8l1.2-1.6l.8 1.4l1.4-1.8l.8 1.6', { sw: 0.9 }) +
        P('M17.8 9.6l1.2-1.6l1 1.6l1.2-1.8l.8 1.8l1.4-1.4', { sw: 0.9 }) +
        P('M8.4 20.4l1.2-1.6l1 1.8l1.2-1.4l.8 1.6l1.4-1.8M17.8 20.6l1.4-1.6l.8 1.8l1.2-1.8l1 1.6', { sw: 0.9 });
    },
    // tomorrow's Gazette, folded, a crossword in the corner
    newspaper: function () {
      return A('M4.4 6.4H27.6V25.6H4.4Z', '#e6e1d6') + P('M4.4 10.6H27.6', { sw: 1.3 }) +
        thin('M8 8.4H24M7.4 13.6H15M7.4 16.4H15M7.4 19.2H15M7.4 22H13', 0.9) +
        R(17.6, 13, 7.6, 9.6, 0, { sw: 1 }) + thin('M20.1 13V22.6M22.7 13V22.6M17.6 16.2H25.2M17.6 19.4H25.2', 0.6);
    },
    // a photograph in a little brass frame: a young woman at a bench by a window over the sea
    photograph: function () {
      return A('M5.6 3.6H26.4V28.4H5.6Z', '#e9cf8a') + R(8.6, 6.6, 14.8, 18.8, 0.4, { sw: 1.1 }) +
        thin('M8.6 13.4H14.4V6.6M11.5 6.6V13.4M8.6 10H14.4', 0.8) +
        C(18.6, 13, 2, { sw: 1.1 }) + P('M14.6 25.4C14.8 19.8 16.4 17 18.6 17C20.8 17 22.4 19.8 22.6 25.4', { sw: 1.1 }) +
        thin('M8.6 20.6H14.8', 1);
    },
    // Sir Ambrose's pocketbook: pigskin, a strap, initials stamped in gold
    wallet: function () {
      return A('M4.6 9.4C4.6 8.2 5.6 7.2 6.8 7.2H25.2C26.4 7.2 27.4 8.2 27.4 9.4V24.6C27.4 25.8 26.4 26.8 25.2 26.8H6.8C5.6 26.8 4.6 25.8 4.6 24.6Z', '#d8bf94') +
        P('M19.4 7.2V26.8M19.4 14.4H27.4M19.4 19.6H27.4', { sw: 1.2 }) + C(23.4, 17, 1.1, { sw: 1 }) +
        thin('M8.2 18.8L10 14.2L11.8 18.8M8.9 17.2H11.1M16.2 14.8Q15.4 14 14.4 14.2Q12.8 14.6 12.8 16.5Q12.8 18.4 14.4 18.8Q15.4 19 16.2 18.2', 0.9) +
        D(7.4, 10.2, 0.35) + D(9.4, 10.2, 0.35) + D(11.4, 10.2, 0.35) + D(13.4, 10.2, 0.35) + D(15.4, 10.2, 0.35);
    }
  };

  Art.add('likeness', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
