/* Art for "The Long Quiet" (story id 'longquiet').
 * Plain browser script, loaded after keepers-art.js and keepers-scene.js:
 *   __KeepersArt.add('longquiet', { portraits: {…}, items: {…} })
 *   __KeepersScene.add('longquiet', rooms, people)
 * Portraits on a 64 grid (stroke 1.6, four moods through kit.face), things on a 32 grid
 * (stroke 1.5), strokes in currentColor and at most one pastel accent a picture. The rooms are
 * 360 × 200 and look north: the far wall is north, east is right, and south is behind you.
 * Every key begins with lq_, so that nothing here can be mistaken for another story's. Node-safe. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  if (!Art || !Art.add) return;
  var Scene = root.__KeepersScene;
  if (!Scene && typeof require === 'function') { try { Scene = require('./keepers-scene.js'); } catch (e) { Scene = null; } }

  var k = Art.kit;
  var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin;
  var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;

  // one accent a person: the color you would describe them by
  var COL = { juniper: '#a9e6c9', osric: '#a9bcd8', bexley: '#f0b27a', imogen: '#cdd4da', caspian: '#e9cf8a', lettie: '#a9d3a4', ingrid: '#f3cf6b' };
  var GOLD = '#f3cf6b', BRASSY = '#e6c870';

  var portraits = {
    // the ship's mind: short hair that lifts as if it stood in water, a sprig of juniper with three berries behind one ear, plain coveralls
    juniper: function (m) {
      var c = COL.juniper;
      return [
        P('M21.8 26.8C20.4 17.8 25 12.4 32 12.4C39 12.4 43.6 17.8 42.2 26.8'),
        P('M21.8 26.8C23.2 22.8 26.4 20.8 30.8 21C35.6 21.2 40.4 21.8 42.2 26.8', { sw: 1.3 }),
        thin('M26.4 14C24.6 12.2 25 10.2 26.8 9.4M32.8 12.4C32.4 10 34 8.6 35.8 8.8M38.8 14.8C40.2 13.2 41.8 13.2 42.8 14.2', 1.1),
        P(jaw(32, 26.8, 41.4, 8.8)), ears(32, 8.8, 29.2),
        face(m, { ey: 30.4, by: 26.9, my: 37.3, mw: 2, er: 1.3 }),
        P('M43 31.2C46.2 27.4 47 22.4 46 17.4', { sw: 1.2 }),
        thin('M46.6 21l3-2.2M46.7 24.2l3.4-.8M46 27.2l3 .8M46 17.4l-2.2-2.8M46 17.4l1.4-3.4M46.5 20l-2.8-1.4', 1),
        AC(51, 17.8, 1.7, c, { sw: 1 }), AC(51.6, 23, 1.7, c, { sw: 1 }), AC(50.4, 28.4, 1.7, c, { sw: 1 }),
        neck(32, 3, 40.6, 45.4),
        P('M12 64C12.8 54.8 18 49.8 26.2 47.4M52 64C51.2 54.8 46 49.8 37.8 47.4'),
        A('M26.2 45.4L32 51.8L37.8 45.4L40.4 49L32 57.4L23.6 49Z', c),
        P('M32 57.4V64', { sw: 1.1 }),
        P('M10.4 38.4V43M8.1 40.7H12.7M15 31.4V34M13.7 32.7H16.3', { sw: 1, o: '.6' })
      ].join('');
    },
    // the maintenance lamp on its rail along the ceiling: Juniper's other pair of eyes, and its one small hand
    lamp: function (m) {
      var c = COL.juniper;
      return [
        P('M4.6 8.4H59.4'), thin('M9 11.4H18M46 11.4H55', 1),
        R(25, 5.4, 14, 6, 2, { sw: 1.3 }), P('M32 11.6V16.4', { sw: 1.8 }), C(32, 18.4, 2, { sw: 1.3 }),
        P('M16.8 35C16.8 25.8 23 20.4 32 20.4C41 20.4 47.2 25.8 47.2 35'),
        thin('M22 31C22.6 27 25.2 24.6 28.8 23.9', 1),
        A('M19 35C19 45.4 24.2 51.4 32 51.4C39.8 51.4 45 45.4 45 35Z', c),
        P('M14.4 35H49.6', { sw: 2.2 }),
        face(m, { ey: 40.4, by: 37.9, my: 46, mw: 1.9, er: 1.4, dx: 4 }),
        P('M47 29.4L55 33.6L53.4 42', { sw: 1.3 }), C(55, 33.6, 1.2, { sw: 1 }),
        P('M50.4 47.6C49.8 44.6 51.2 42.4 53.4 42.2C55.8 42 57.4 44.2 56.8 47.2M53.6 42.4V47', { sw: 1.3 }),
        thin('M32 54.8V59.6M23.2 53.2L20.6 57.4M40.8 53.2L43.4 57.4M16 47.6L12 50.2', 1.1)
      ].join('');
    },
    // the ninth caretaker: round shoulders, a cropped beard, reading glasses hanging on a cord over a mended blue jacket
    osric: function (m) {
      var c = COL.osric;
      return [
        P('M21.2 25.6C20.4 17.4 24.8 13 32 13C39.2 13 43.6 17.4 42.8 25.6'),
        thin('M22.8 18.6C26.8 16 37.2 16 41.2 18.6M24.6 15.8C28.6 14.4 35.4 14.4 39.4 15.8', 1),
        P(jaw(32, 25.4, 43.6, 10.6)), ears(32, 10.6, 28.2, 5.2),
        face(m, { ey: 29.4, by: 25.8, my: 38, mw: 2.4, eyes: 'lined', nose: 'round', browW: 1.7 }),
        P('M21.9 32C23 35.8 25 36 26.6 34.8C29.4 33.4 34.6 33.4 37.4 34.8C39 36 41 35.8 42.1 32', { sw: 1.2 }),
        thin('M24.2 38l.9 1.5M27 40.4l.6 1.6M31 41.4v1.5M33.6 41.4v1.5M37 40.4l-.6 1.6M39.8 38l-.9 1.5', 0.9),
        A('M4.6 64C5.4 53.2 12.8 48 25 46.2L32 55L39 46.2C51.2 48 58.6 53.2 59.4 64Z', c),
        P('M32 55V64', { sw: 1.1 }),
        P('M25.6 47.4C26 52 27.2 55.4 28.8 57.4M38.4 47.4C38 52 36.8 55.4 35.2 57.4', { sw: 0.9 }),
        C(28.2, 59.6, 2.5, { sw: 1.1 }), C(35.8, 59.6, 2.5, { sw: 1.1 }), P('M30.7 59.4Q32 58.4 33.3 59.4', { sw: 1 })
      ].join('');
    },
    // the engineer: a square jaw, hair she cuts with tin snips, orange coveralls with a wrench in the top pocket
    bexley: function (m) {
      var c = COL.bexley;
      return [
        P('M20.4 32.6C18.8 19.4 23.6 13.6 32 13.6C40.4 13.6 45.2 19.4 43.6 32.6'),
        P('M20.4 32.6L22.6 31.4L22.8 33.6M43.6 32.6L41.4 31.4L41.2 33.6', { sw: 1.2 }),
        P('M22 25.8L24.6 23.2L26 25.4L28.6 22.2L30.6 24.6L33 21.8L35 24.6L37.6 22.4L39.4 25.2L42 23.8', { sw: 1.3 }),
        P('M22.9 27.4V35.8C23.6 40 27.4 42.4 32 42.4C36.6 42.4 40.4 40 41.1 35.8V27.4'),
        face(m, { ey: 30.4, by: 27.2, my: 37.6, mw: 2.6, eyes: 'tired', browTilt: -0.5 }),
        neck(32, 4, 42, 46),
        A('M8.6 64C9.4 54 15.8 49 25.8 46.8L32 52.4L38.2 46.8C48.2 49 54.6 54 55.4 64Z', c),
        P('M32 52.4V64', { sw: 1.1 }), D(29.8, 58, 0.8),
        P('M38 56.6H47V64M38 56.6V64', { sw: 1.1 }),
        P('M42.6 56.4V51.4', { sw: 1.8 }), P('M40.3 47.4C39.7 50 40.8 51.6 42.6 51.6C44.4 51.6 45.5 50 44.9 47.4', { sw: 1.4 })
      ].join('');
    },
    // the doctor: a long face, black hair streaked with silver and pinned up with a glass thermometer, a white coat over a gray cardigan
    imogen: function (m) {
      var c = COL.imogen;
      return [
        P('M21.8 26.8C20.8 17.8 25.2 13.6 32 13.6C38.8 13.6 43.2 17.8 42.2 26.8'),
        P('M22 25.4C26 23.4 30 20.6 32 17.4C34 20.6 38 23.4 42 25.4', { sw: 1.3 }),
        C(32, 9.6, 4.6), thin('M29.4 9.2Q32 6.8 34.6 9.2M24.4 19.6Q26.8 16.6 30 15.8M39.6 19.6Q37.2 16.6 34 15.8', 1),
        P('M20.8 13.6L43 6.2', { sw: 1.7 }), D(44.2, 5.8, 1.6), thin('M23.4 11.4l.6 1.8M26 10.5l.6 1.8', 0.8),
        P(jaw(32, 26.4, 43.8, 8.5)), ears(32, 8.5, 29.2),
        face(m, { ey: 30.4, by: 26.6, my: 38.8, mw: 1.9, eyes: 'lined', browTilt: 0.4 }),
        neck(32, 3, 43.4, 48.6),
        P('M13.4 64C14 56 18.6 51.8 26.2 49.8M50.6 64C50 56 45.4 51.8 37.8 49.8'),
        A('M28.4 48.4L32 55.4L35.6 48.4L39 64H25Z', c),
        P('M26.2 49.8L23.8 56.6L28 59.2L25.6 64M37.8 49.8L40.2 56.6L36 59.2L38.4 64', { sw: 1.2 }),
        thin('M44 57.4H49M45.6 57.4V54.6M47.2 57.4V55.4', 1)
      ].join('');
    },
    // the astronomer: a lean, charming face, a dark ponytail over one shoulder, three days of stubble, a flight jacket covered in patches
    caspian: function (m) {
      var c = COL.caspian;
      return [
        P('M21.8 27.2C20.2 18 24.8 12.8 32 12.6C39.4 12.4 44 18 42.2 27.2'),
        P('M22.2 25C26.4 23.8 29.8 21 31 17.6C33.4 21.4 38 23.6 42 24.4', { sw: 1.3 }),
        P('M43 19.6C48.6 22 50 30.2 47.2 38.2C46.4 40.8 47 43 48.8 44.2', { sw: 1.3 }),
        thin('M43.6 23C46.4 26.4 46.6 32 44.8 37.4C44 40.2 44.4 42.6 45.8 44.6', 1),
        P(jaw(32, 26.6, 42.8, 8.8)), ears(32, 8.8, 29),
        face(m, { ey: 30.2, by: 26.8, my: 37.8, mw: 2.7, eyes: 'glance' }),
        D(26.2, 37.4, 0.35), D(27.4, 39.2, 0.35), D(29.2, 40.6, 0.35), D(32, 41, 0.35), D(34.8, 40.6, 0.35), D(36.6, 39.2, 0.35), D(37.8, 37.4, 0.35),
        neck(32, 3.4, 42.2, 46.4),
        P('M10 64C10.8 54.8 16.4 50 25 47.4M54 64C53.2 54.8 47.6 50 39 47.4'),
        P('M25 46.4L20.2 50.6L28.6 58.2L32 53.4L35.4 58.2L43.8 50.6L39 46.4', { sw: 1.3 }),
        P('M32 53.4V64', { sw: 1.1 }),
        AC(45.8, 58.4, 3.6, c, { sw: 1.1 }), thin('M45.8 55.8L46.5 57.7L48.4 58.4L46.5 59.1L45.8 61L45.1 59.1L43.2 58.4L45.1 57.7Z', 0.8),
        P('M14.6 57.6H20.6V61.4H14.6Z', { sw: 1 })
      ].join('');
    },
    // the gardener: a broad face, gray-flecked curls getting out of a green head wrap, an apron with shears in its pocket
    lettie: function (m) {
      var c = COL.lettie;
      return [
        A('M19.8 25C18.4 14.6 24 9.6 32 9.6C40 9.6 45.6 14.6 44.2 25C40.4 21.6 36.4 20.4 32 20.4C27.6 20.4 23.6 21.6 19.8 25Z', c),
        A('M31 9.8C26.4 7 26.6 2.8 30 4.2C31.2 4.8 31.8 6.2 32 7.6C32.2 6.2 32.8 4.8 34 4.2C37.4 2.8 37.6 7 33 9.8Z', c, { sw: 1.2 }),
        thin('M23.4 20.6C25 16 28 12.8 31.4 11.4M40.6 20.6C39 16 36 12.8 32.6 11.4M28.6 19.6Q30 15.4 32 13.4', 1),
        C(20.6, 27.4, 1.6, { sw: 1.1 }), C(21, 30.6, 1.4, { sw: 1 }), C(43.4, 27.4, 1.6, { sw: 1.1 }), C(43, 30.6, 1.4, { sw: 1 }),
        P(jaw(32, 25.4, 42.6, 10)),
        face(m, { ey: 29.8, by: 26.4, my: 37.4, mw: 3.1, eyes: 'lined', nose: 'round' }),
        thin('M25.2 35.4q.8 1.4 2 1.8M38.8 35.4q-.8 1.4-2 1.8', 0.9),
        neck(32, 4.4, 42, 46),
        P('M6 64C6.8 53.6 13.8 48.8 25.6 46.8M58 64C57.2 53.6 50.2 48.8 38.4 46.8'),
        P('M25 47L25.6 56H38.4L39 47M25.6 56V64M38.4 56V64', { sw: 1.3 }),
        P('M29.4 61.8C28 63 28.4 64 29.2 64M34.6 61.8C36 63 35.6 64 34.8 64M30 61.4L34 57.8M34 61.4L30 57.8', { sw: 1.1 })
      ].join('');
    },
    // the captain: small, upright, short white hair; the high collar of a jacket two centuries out of date, a cup, and a sun in gold thread on the cuff, one ray short
    ingrid: function (m) {
      var c = COL.ingrid;
      return [
        P('M22 26C21.2 17.8 25.4 13.6 32 13.6C38.6 13.6 42.8 17.8 42 26'),
        P('M22 26C23.6 21.4 28 19 33 19.2C37.4 19.4 40.8 21.6 42 26', { sw: 1.2 }),
        thin('M24.8 17.6C28 15.4 33.4 15.2 38 17M28 20C31 17.8 35.4 17.4 39.6 19.4', 1),
        P(jaw(32, 26, 41.6, 8.6)), ears(32, 8.6, 28.8),
        face(m, { ey: 30, by: 26.6, my: 37.4, mw: 2, eyes: 'lined' }),
        thin('M26.8 35.8q.5 1 1.4 1.4M37.2 35.8q-.5 1-1.4 1.4', 0.9),
        P('M27.4 42V48.4L32 52L36.6 48.4V42', { sw: 1.4 }), P('M27.4 45.2L32 48.8L36.6 45.2', { sw: 1 }),
        P('M12 64C12.8 55.6 17.6 50.8 27.4 48.4M52 64C51.4 58 48.8 53.8 44 51.2C41.8 50 39.4 49 36.6 48.4'),
        P('M32 52V64', { sw: 1 }), D(28.8, 57, 0.85), D(35.2, 57, 0.85), D(28.8, 61.6, 0.85), D(35.2, 61.6, 0.85),
        P('M41.4 64V55.4H51V64', { sw: 1.3 }), AC(46.2, 60, 1.8, c, { sw: 1 }),
        thin('M46.2 57.2V56.4M44.2 58L43.6 57.4M48.2 58L48.6 57.6M43.4 60H42.6M49 60H49.8M44.2 62L43.6 62.6M48.2 62L48.8 62.6', 0.9),
        P('M42.8 47.2H49.8V50C49.8 52.6 48.2 53.8 46.3 53.8C44.4 53.8 42.8 52.6 42.8 50ZM49.8 48.2C52 48.2 52 51.2 49.6 51.2', { sw: 1.2 }),
        thin('M45 44.8q-.8-1.2 0-2.2M47.6 44.8q-.8-1.2 0-2.2', 0.9)
      ].join('');
    }
  };

  // the little sun of the captain's cuff: eight rays, and the one that a thumb goes over is short
  function sunny(x, y, r, c, short) {
    var s = AC(x, y, r, c, { sw: 1 }), d = '';
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, r0 = r + 1.1, r1 = i === (short == null ? 0 : short) ? r0 + 0.5 : r0 + r * 0.75;
      d += 'M' + (x + Math.cos(a) * r0).toFixed(1) + ' ' + (y + Math.sin(a) * r0).toFixed(1) + 'L' + (x + Math.cos(a) * r1).toFixed(1) + ' ' + (y + Math.sin(a) * r1).toFixed(1);
    }
    return s + thin(d, 1);
  }

  var items = {
    // forty-one beads on a hand's length of thread, knotted at both ends
    lq_beads: function () {
      return P('M3.6 21C8 8 13 25 18 14C20.6 7.4 25 10 28.4 8.4', { sw: 1 }) +
        [[6, 15.8], [8.2, 13.6], [10.4, 14.8], [12.2, 17.2], [14.4, 18], [16.4, 16.6], [18, 13.8], [19.6, 10.8], [21.8, 9.2], [24.2, 9]].map(function (q) { return AC(q[0], q[1], 1.5, '#9fdcc0', { sw: 0.9 }); }).join('') +
        D(3.6, 21, 1.1) + D(28.4, 8.4, 1.1) + thin('M3.6 21l-.6 3M3.6 21l1.4 2.6M28.4 8.4l1-2.6', 0.9);
    },
    // a brass bicycle bell with its thumb lever
    lq_bell: function () {
      return A('M6.4 17.4C6.4 10.4 10.6 6.6 16 6.6C21.4 6.6 25.6 10.4 25.6 17.4Z', BRASSY) + P('M5 17.4H27V20H5Z') + D(16, 5, 1.1) +
        P('M25.4 20L29 24.6', { sw: 1.9 }) + P('M12 20V24.4H20V20', { sw: 1.2 }) + thin('M10 15.4C10.2 12.4 11.8 10.6 14 10', 1.1);
    },
    // a gray wool blanket folded square, with one red stitch in the corner
    lq_blanket: function () {
      return P('M4.6 13L18.6 8L27.6 12L27.6 21.6L13.6 27L4.6 22.6Z') + P('M4.6 13L13.6 17L27.6 12M13.6 17V27', { sw: 1.2 }) +
        thin('M4.6 16.2L13.6 20.2L27.6 15.2M4.6 19.4L13.6 23.4L27.6 18.4', 1) + AC(23.6, 20.6, 1.5, '#ec9a94', { sw: 1 });
    },
    // a paper boat, folded small enough for a thread
    lq_boat: function () {
      return A('M4.4 19H27.6L22.8 25.8H9.2Z', '#f6e2a8') + P('M9.8 19L16 7L22.2 19') + P('M16 7V19', { sw: 1.1 }) + thin('M4 28.4q3-1.6 6 0t6 0t6 0t6 0', 1);
    },
    // a plain white card, propped open
    lq_card: function () {
      return A('M7 7.4H22.6V24H7Z', '#fbf1d6') + P('M22.6 7.4L26 10V26.6L22.6 24', { sw: 1.2 }) + thin('M10 12.4H19.4M10 15.4H17.4', 1.1) + P('M15.6 20.2H19', { sw: 1.2 });
    },
    // a gray cat asleep in a circle
    lq_cat: function () {
      return A('M5.6 19.6C5.6 13 10.8 9.4 17 9.4C23.4 9.4 27.2 13.2 27 18.6C26.8 23.6 22.6 26 16.4 26C9.8 26 5.6 24.2 5.6 19.6Z', '#cfd4d8') +
        P('M8.2 23.4C5.8 20 6.8 15.6 10 14.8L10.4 11.4L13.2 13.8C15.8 14 17.6 16.2 17.4 18.8C17.2 21.8 14.4 23.8 11.4 23.4', { sw: 1.3 }) +
        thin('M9 18.8q1.1 1 2.2 0M13.2 18.6q1.1 1 2.2 0M11.9 20.6h.8', 1) + P('M26.6 17.4C27.4 22.8 22 25 15.8 23.4', { sw: 1.2 });
    },
    // a small steel chisel with a pear-wood handle
    lq_chisel: function () {
      return A('M18.6 10.4L23.8 5.2C25.4 3.8 28 6.4 26.6 8L21.4 13.2Z', '#dcb48c') + P('M17.4 11.6L20.2 14.4', { sw: 2 }) + P('M16.6 12.6L19.2 15.2L9 25.4L5.4 26.4L6.4 22.8Z') + thin('M6.4 22.8L9 25.4', 1);
    },
    // a navy sleeve with a sun on the cuff
    lq_cuff: function () {
      return P('M8 4.6L25 6.6L23 27.4L6.6 25Z') + P('M7 21.4L23.4 23.6', { sw: 1.1 }) + sunny(15.6, 14, 2.7, GOLD, 0);
    },
    // a child's drawing: a captain in a glass box, a sun on each sleeve
    lq_drawing: function () {
      return P('M4.6 5H27.4V27H4.6Z') + P('M9 9H23V23.6H9Z', { sw: 1.1 }) + C(16, 12.8, 2.1, { sw: 1.1 }) + P('M13.2 22.6L14.2 16.4H17.8L18.8 22.6M14.2 17L11.6 18.8M17.8 17L20.4 18.8', { sw: 1.2 }) +
        AC(11, 19.6, 1.5, GOLD, { sw: 0.9 }) + AC(21, 19.6, 1.5, GOLD, { sw: 0.9 }) + thin('M6.4 25.4h5M13 25.4h7', 0.9);
    },
    // a dented brass flask with a cup for a lid
    lq_flask: function () {
      return A('M10 12H22V25.6C22 27 21 27.8 19.8 27.8H12.2C11 27.8 10 27 10 25.6Z', BRASSY) + P('M11.4 12V5.8C11.4 5 12 4.4 12.8 4.4H19.2C20 4.4 20.6 5 20.6 5.8V12') + P('M11.4 9H20.6', { sw: 1 }) +
        thin('M18.8 16.8C17 18.4 17 21 18.8 22.6', 1.1) + thin('M24.6 9.6q1.2-1.4 0-2.8M26.8 9.6q1.2-1.4 0-2.8', 1);
    },
    // a bare foot, melted into the frost
    lq_foot: function () {
      return A('M12.2 13.4C11.4 9.6 19.8 9 20.6 13.4C21.2 17 18.8 18.6 18.6 21.6C18.4 25.4 17.4 27.8 15.2 27.8C12.8 27.8 12 25.2 12.6 22C13.2 18.8 12.8 16.6 12.2 13.4Z', '#cfe2ec') +
        C(12, 7.8, 1.9, { sw: 1.2 }) + C(15.4, 5.8, 1.4, { sw: 1.1 }) + C(18.2, 5.9, 1.2, { sw: 1.1 }) + C(20.6, 7.2, 1.1, { sw: 1 }) + C(22.4, 9.6, 1, { sw: 1 });
    },
    // the air gauge with its bulb burning
    lq_gauge: function () {
      return C(16, 17.4, 10.4) + AC(16, 17.4, 7.8, '#ffe2a0', { sw: 1.1 }) + thin('M9.8 17.4h1.6M16 11.2v1.6M20.6 17.4h1.6M11.6 13l1.2 1.2M20.4 13l-1.2 1.2', 1) +
        P('M16 17.4L20.2 12.6', { sw: 1.5 }) + D(16, 17.4, 1.2) + P('M13.6 7V4.2H18.4V7', { sw: 1.2 }) + thin('M10.6 3.6l1 1M21.4 3.6l-1 1', 1);
    },
    // the inside of a cradle lid, and the handle that nobody mentions
    lq_handle: function () {
      return A('M10 4.6H20V27.4H10Z', '#cfd8dc') + C(15, 12, 2.2, { sw: 1.3 }) + P('M15 14.2V18.6H26.4', { sw: 2.2 }) + D(12.4, 7.2, 0.7) + D(17.6, 7.2, 0.7) + D(12.4, 24.8, 0.7) + D(17.6, 24.8, 0.7);
    },
    // a white beehive, with one bee out
    lq_hive: function () {
      return A('M7.4 13.6H24.6V25H7.4Z', '#f6e9c4') + P('M5.4 13.6L8 9.4H24L26.6 13.6Z') + P('M7.4 19.4H24.6', { sw: 1 }) + P('M13.4 25V22.8H18.6V25', { sw: 1.2 }) + P('M9.4 25V28M22.6 25V28') +
        E(21.4, 5.6, 1.8, 1.3, { sw: 1 }) + thin('M20.8 4.4q-.4-2 1-1.6M22.4 4.4q1-1.6 1.6-.4M18 7.6q1.6.4 2-.8', 0.9);
    },
    // a jam jar of water with an apple twig in it, putting out roots
    lq_jar: function () {
      return A('M9.4 18.4H22.6V25.2C22.6 26.8 21.4 27.8 20 27.8H12C10.6 27.8 9.4 26.8 9.4 25.2Z', '#cfe6ee', { sw: 1 }) + P('M9.4 12.4H22.6V25.2C22.6 26.8 21.4 27.8 20 27.8H12C10.6 27.8 9.4 26.8 9.4 25.2Z') + P('M10.4 9.8H21.6V12.4H10.4Z', { sw: 1.2 }) +
        P('M16.4 23V7.6C16.4 5.4 17.8 4 19.6 3.2M16.4 8.6L13 5', { sw: 1.4 }) + P('M13 5C12.6 3 11 2.4 9.6 2.8C9.8 4.6 11.2 5.6 13 5Z', { sw: 1 }) + thin('M16.4 20L13 22.8M16.4 21L19.8 24M16.4 23L14.8 26M16.4 23L18 26.2', 1);
    },
    // a key with a round bow
    lq_key: function () {
      return AC(16, 9, 5.4, BRASSY) + C(16, 9, 2.4, { sw: 1.2 }) + P('M16 14.4V28M16 22.2H20.4M16 26.4H19.4');
    },
    // the children's constellation: a lamp, and something small and yellow in the middle of it
    lq_lampstars: function () {
      return thin('M16 4.6L8.4 11.4L10.2 25.4H21.8L23.6 11.4ZM8.4 11.4H23.6', 1) + D(16, 4.6, 1.4) + D(8.4, 11.4, 1.3) + D(23.6, 11.4, 1.3) + D(10.2, 25.4, 1.3) + D(21.8, 25.4, 1.3) + AC(16, 18, 2.4, '#f6d66a', { sw: 1.1 });
    },
    // a letter in its envelope
    lq_letter: function () {
      return A('M4 8.4H28V24.4H4Z', '#f6ecd0') + P('M4 8.4L16 17.6L28 8.4') + thin('M4 24.4L12.4 15M28 24.4L19.6 15', 1);
    },
    // letters tied up in garden twine
    lq_letters: function () {
      return P('M9 8.8V6.4H28V19H25.6', { sw: 1.1 }) + P('M6.6 11.2V8.8H25.6V21.4H23.2', { sw: 1.1 }) + A('M4.2 11.2H23.2V24.8H4.2Z', '#f3e4c0') + P('M13.6 11.2V24.8M4.2 18H23.2', { sw: 1.2 }) +
        thin('M13.6 18C10.4 13.4 7.8 16.4 13.6 18C19.4 16.4 16.8 13.4 13.6 18M13.6 18l-3 4M13.6 18l3 4', 1);
    },
    // the maintenance log: cloth covers and a grease stain
    lq_logbook: function () {
      return A('M6.4 4.6H23.6C24.8 4.6 25.6 5.4 25.6 6.6V27.4H8.4C7.2 27.4 6.4 26.6 6.4 25.4Z', '#aecbb8') + P('M10.2 4.6V27.4', { sw: 1.1 }) + P('M13.4 8.6H22.4V13.6H13.4Z', { sw: 1.1 }) + thin('M15 11.1H20.8M20 22.4q1.6-1.6 3 0', 1);
    },
    // a little current meter: two dials, and the silver disc that tells
    lq_meter: function () {
      return R(6, 4.4, 20, 23.2, 3) + AC(11.6, 10.4, 2.9, '#d5dde0', { sw: 1.1 }) + C(20.4, 10.4, 2.9, { sw: 1.1 }) + thin('M11.6 10.4L13 8.8M20.4 10.4L18.8 9.4', 1.1) + P('M9 16.6H23V23.4H9Z', { sw: 1.2 }) + E(16, 20, 5.6, 1.3, { sw: 1.1 }) + thin('M16 18.6v-2M16 21.4v2', 1);
    },
    // a round shaving mirror with a chipped edge, on a wire stand
    lq_mirror: function () {
      return AC(16, 13, 9.2, '#cfe4ea') + P('M23 7L20.6 9.4L24.2 10.4', { sw: 1.2 }) + thin('M10.6 14.6L16 8M12.6 17.8L18.2 11', 1.1) + P('M10.4 20.4L7.6 28M21.6 20.4L24.4 28M9 24.4H23', { sw: 1.3 });
    },
    // a folded cream note with a small gold sun for a seal
    lq_note: function () {
      return P('M6 9.4H26V24.6H6Z') + P('M6 9.4L16 16.4L26 9.4', { sw: 1.1 }) + sunny(16, 18.2, 2, GOLD, 0);
    },
    // an exercise book with a label
    lq_notebook: function () {
      return A('M7.4 4.6H24.6V27.4H7.4Z', '#dfc79f') + P('M10.8 4.6V27.4', { sw: 1.1 }) + P('M13.4 9H22V14.4H13.4Z', { sw: 1.1 }) + thin('M15 11.7H20.4', 1) + D(9.1, 10, 0.6) + D(9.1, 22, 0.6);
    },
    // a sheet of paper
    lq_page: function () {
      return A('M7.4 4.4H20.4L25 9V27.6H7.4Z', '#fbf5e2') + P('M20.4 4.4V9H25', { sw: 1.1 });
    },
    // the red siren on its post
    lq_siren: function () {
      return A('M9.4 20.4C9.4 12 11.4 7.6 16 7.6C20.6 7.6 22.6 12 22.6 20.4Z', '#f09a92') + P('M6.8 20.4H25.2V24.6H6.8Z') + P('M16 24.6V28.4') + thin('M4.4 9.6L7 11.2M27.6 9.6L25 11.2M16 2.6V4.8M12.6 17.6C12.8 13.6 13.6 11.6 15 10.8', 1.1);
    },
    // two spoons
    lq_spoons: function () {
      return A('M12.2 4.4C15 4.2 16.2 9 15 12.4C14.2 14.6 11.4 14.8 10.4 12.8C8.8 9.6 9.6 4.6 12.2 4.4Z', '#d8dee2') + P('M12.8 14.2L11.6 28') + P('M20.4 6.4C23.2 6.6 24 11.6 22.4 14.8C21.4 16.8 18.6 16.6 17.8 14.4C16.6 11 17.6 6.2 20.4 6.4Z') + P('M20 16.2L21.6 28');
    },
    // one star, not quite where it ought to be
    lq_star: function () {
      return A('M16 4.4L18.4 13.6L27.6 16L18.4 18.4L16 27.6L13.6 18.4L4.4 16L13.6 13.6Z', '#f6d66a') + D(24.6, 7.4, 1) + D(7, 24.6, 0.8) + D(25.4, 24, 0.7) + D(8, 8.4, 0.6);
    },
    // half a strip of gummed paper, torn across, with a little sun on it
    lq_strip: function () {
      return P('M3.8 11.2H24.8L27.2 13.4L24.6 15.4L27.4 17.6L24.8 19.6L26 21.6H3.8Z') + sunny(9.4, 16.4, 1.9, GOLD, 0) + thin('M15 14.6H22M15 18H20', 1);
    },
    // a brass box with a thumb switch and two clips
    lq_switch: function () {
      return A('M8.6 8.4H23.4V21.4H8.6Z', BRASSY) + P('M13.8 12.4H18.2V17.8H13.8Z', { sw: 1.2 }) + P('M16 15L19.4 9.6', { sw: 1.8 }) + P('M8.6 18.4C4.8 18.4 4.4 21 5 24.4M23.4 18.4C27.2 18.4 27.6 21 27 24.4', { sw: 1.2 }) + P('M3.4 24.4H6.6V28H3.4ZM25.4 24.4H28.6V28H25.4Z', { sw: 1.2 });
    },
    // a square of clear film with stars inked on it, and one gold dot
    lq_tracing: function () {
      return P('M5.4 5.4H22.6L26.6 9.4V26.6H5.4Z') + P('M22.6 5.4V9.4H26.6', { sw: 1 }) + D(9.4, 10.4, 0.9) + D(14.4, 8.8, 0.7) + D(11.4, 16.4, 1) + D(17.4, 14.4, 0.8) + D(9.6, 22.6, 0.8) + D(16.4, 21.6, 1) + D(22.4, 18.4, 0.8) + D(21.6, 23.6, 0.7) + AC(20.6, 12.6, 1.9, '#f6d66a', { sw: 1 });
    },
    // a steel wristwatch, stopped at thirteen minutes past three
    lq_watch: function () {
      return P('M12.2 8.8L12.8 3.6H19.2L19.8 8.8M12.2 23.2L12.8 28.4H19.2L19.8 23.2') + C(16, 16, 8.2) + AC(16, 16, 6.2, '#dfe8ec', { sw: 1 }) + P('M16 16L19 16.4', { sw: 1.8 }) + P('M16 16L20.8 15', { sw: 1.2 }) + P('M24.2 16h1.6', { sw: 1.8 }) + thin('M16 10.6v1.2M16 20.2v1.2M10.6 16h1.2', 1);
    },
    // half a disc of gold wax with half a sun pressed into it: four rays, one of them short
    lq_waxsun: function () {
      return A('M18.6 4.4C10.8 4.4 6 9.8 6 16C6 22.2 10.8 27.6 18.6 27.6L17.4 23.6L19 20L17.2 16L19.2 11.8L17.4 8.2Z', '#eec960') + P('M17.4 11.6C14.8 11.8 13 13.6 13 16C13 18.4 14.8 20.2 17.6 20.4', { sw: 1.2 }) + thin('M11.4 14.2L8.8 13.2M11.4 17.8L8.8 18.8M13.6 11L12.4 8.6M13.6 21L13.2 21.8', 1.2);
    }
  };

  Art.add('longquiet', { portraits: portraits, items: items });

  // ------------------------------------------------------------------ the ship
  if (!Scene || !Scene.add) return;
  var sh = Scene.shade, BRASS = '#b98f43', STEEL = '#8d9aa2', PALE = '#bff5dc';

  // small pens for the one-off things: every one draws from 0,0
  function n1(v) { return Math.round(v * 10) / 10; }
  function bx(x, y, w, h, c, rx, more) { return '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(h) + '" fill="' + c + '"' + (rx ? ' rx="' + rx + '"' : '') + (more ? ' ' + more : '') + '/>'; }
  function ci(x, y, r, c, more) { return '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(r) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function el(x, y, rx, ry, c, more) { return '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function pa(d, c, more) { return '<path d="' + d + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function li(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '') + '/>'; }
  function tx(x, y, size, c, s) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle" font-family="Georgia, serif" font-weight="700">' + s + '</text>'; }
  function many(n, f) { var s = '', i; for (i = 0; i < n; i++) s += f(i); return s; }
  function dice(seed) { var t = seed; return function () { t = (t * 16807) % 2147483647; return (t - 1) / 2147483646; }; }
  function at(x, y, s, more) { return '<g transform="translate(' + x + ' ' + y + ')' + (more ? ' ' + more : '') + '">' + s + '</g>'; }
  // a lot of round dots in one path
  function dots(list, c, w, more) { return li(list.map(function (q) { return 'M' + n1(q[0]) + ' ' + n1(q[1]) + 'h0'; }).join(''), c, w, more); }
  function stars(w, h, n, seed, more) {
    var r = dice(seed), a = [], b = [], i;
    for (i = 0; i < n; i++) (i % 5 ? a : b).push([r() * w, r() * h]);
    return dots(a, '#e8eef8', 0.9, 'opacity=".75"') + dots(b, '#ffffff', 1.7) + (more || '');
  }
  function sunGold(x, y, r) { return ci(x, y, r, '#e6bf55') + li(many(8, function (i) { var a = i * Math.PI / 4, l = i ? r * 1.8 : r * 1.35; return 'M' + n1(x + Math.cos(a) * r * 1.2) + ' ' + n1(y + Math.sin(a) * r * 1.2) + 'L' + n1(x + Math.cos(a) * l) + ' ' + n1(y + Math.sin(a) * l); }), '#e6bf55', Math.max(0.5, r * 0.3)); }

  // Juniper's lamp: it rides a brass rail through every room but one, and has one small brass hand
  var LAMP = bx(5, -3, 14, 6, '#7d6230', 2) + li('M12 3V12', '#7d6230', 2.4) + pa('M2 23Q3 11 12 11T22 23Z', '#cda650') + el(12, 23, 10, 3, '#f2fff9') + ci(12, 26, 13, PALE, 'opacity=".22" class="kps-fire"') + li('M20 16q7 1 6 9', '#7d6230', 1.6) + ci(26, 26, 1.8, '#cda650') + li('M26 27l-1.6 3M26 27l1.6 3', '#cda650', 1);
  // a one-off thing given in the picture's own coordinates
  function own(x, y, w, h, svg, o) { o = o || {}; o.svg = at(-x, -y, svg); return ['svg', x, y, w, h, o]; }
  function rail(y) { return ['fill', -360, y || 6, 1080, 2.6, { c: BRASS }]; }
  function lamp(room, x, y) { return ['svg', x, (y || 6) + 2, 26, 32, { if: 'tin:' + room, svg: LAMP }]; }
  function pool(room, x) { return [x + 12, 34, 74, PALE, 'tin:' + room]; }

  // ---- the wake room
  var ROUND = many(11, function (i) { var x = 180 + 186 * Math.sin((i - 5) * 0.29); return li('M' + n1(x) + ' 0V140', '#c3d0cd', 1.4); }) + li('M-6 30Q180 6 366 30', '#c3d0cd', 1.6) + li('M-6 114Q180 130 366 114', '#c3d0cd', 1.6) + bx(-360, -200, 380, 340, '#5f7a7c', 0, 'opacity=".12"') + bx(340, -200, 380, 340, '#5f7a7c', 0, 'opacity=".12"') + el(180, -4, 150, 15, '#f7fbfa');
  var RINGS = el(180, 34, 230, 38, '#b7c5c5') + el(180, 34, 168, 26, '#c4d0cf') + el(180, 34, 98, 14, '#cfdad8');
  var GAUGE = ci(17, 8, 7, '#ffd36e') + ci(17, 8, 11, '#ffe9a8', 'opacity=".4" class="kps-fire"') + bx(13, 11, 8, 6, '#7d6230') + ci(17, 27, 16.5, '#7d6230') + ci(17, 27, 14, '#ffedb8') + li(many(9, function (i) { var a = (-120 + i * 30) * Math.PI / 180; return 'M' + n1(17 + Math.sin(a) * 12.6) + ' ' + n1(27 - Math.cos(a) * 12.6) + 'L' + n1(17 + Math.sin(a) * 10.4) + ' ' + n1(27 - Math.cos(a) * 10.4); }), '#5a4722', 1) + li('M17 27L25.6 19.6', '#a03e3e', 1.8) + ci(17, 27, 2, '#5a4722') + bx(10, 34, 14, 3.4, '#cda650', 1);
  var SPEAKER = ci(18, 18, 18, '#7d6230') + ci(18, 18, 15.4, '#cda650') + ci(18, 18, 12, '#352f25') + dots([[18, 18], [12, 18], [24, 18], [15, 13], [21, 13], [15, 23], [21, 23], [18, 9.6], [18, 26.4], [10.6, 13.4], [25.4, 13.4], [10.6, 22.6], [25.4, 22.6]], '#8f7a4d', 1.7) + [6, 18, 30].map(function (x) { return ci(x, 43, 4.4, '#7d6230') + ci(x, 42.4, 3.5, '#dcb965') + li('M' + x + ' 42.4l1.8-2.2', '#5a4722', 1.1); }).join('');
  var WCRADLE = el(74, 78, 74, 5, '#000', 'opacity=".16"') + pa('M14 42Q16 2 48 0H106Q138 2 140 42Z', '#a9d0d8', 'opacity=".55"') + li('M14 42Q16 2 48 0H106Q138 2 140 42', '#7e979c', 2.6) + li('M30 34Q32 12 50 9M112 9Q124 12 126 28', '#ffffff', 1.8, 'opacity=".6"') +
    bx(6, 38, 140, 24, '#e6edec', 9) + bx(6, 52, 140, 10, '#c5d0cf', 5) + bx(12, 34, 128, 13, '#fcfdfb', 6) + bx(16, 29, 32, 14, '#ffffff', 7) + li('M58 40Q78 45 98 40', '#d3dddb', 1.4) + li('M64 36v9M88 36v9M110 36v9', '#e3eae8', 1) + ci(138, 57, 3, '#4b5f58') + [24, 124].map(function (x) { return bx(x - 3, 60, 6, 9, '#5f7075') + ci(x, 71, 7, '#47565b') + ci(x, 71, 3, '#c5d0d2'); }).join('') +
    li('M66 24q-5-6 0-12t0-12M84 26q-5-6 0-12t0-12M102 24q-5-6 0-12t0-12', '#ffffff', 1.6, 'opacity=".5" class="kps-fire"');

  // ---- the hall: four rows of cradles going up into the dark, one path a row
  function tier(y, w, h, c, g) {
    var a = '', b = '', dt = [], x;
    for (x = -360; x < 720; x += w + 3) { a += 'M' + x + ' ' + (y + h) + 'v' + (-(h - 5)) + 'q0-5 5-5h' + (w - 10) + 'q5 0 5 5v' + (h - 5) + 'z'; b += 'M' + (x + 3) + ' ' + (y + h * 0.7) + 'v' + n1(-(h * 0.7 - 5)) + 'q0-3 3-3h' + (w - 12) + 'q3 0 3 3v' + n1(h * 0.7 - 5) + 'z'; dt.push([x + w / 2, y + h * 0.85]); }
    return pa(a, c) + pa(b, g) + dots(dt, '#7ff0c0', w > 17 ? 2.8 : 2.1) + bx(-360, y + h, 1080, 2.4, sh(c, -0.3));
  }
  var TIERS = bx(-360, -200, 1080, 200, '#10191e') + tier(-14, 13, 14, '#22333a', '#2e464e') + tier(3, 14, 15, '#273a42', '#36515a') + tier(21, 16, 18, '#2d434c', '#3f5f69') + tier(42, 19, 22, '#334c56', '#4a6d78');
  var STEPS = bx(-28, 92, 120, 7, '#7e8c91', 1) + bx(-28, 92, 120, 2, '#a3b0b4', 1) + bx(-18, 85, 100, 7, '#87959a', 1) + bx(-18, 85, 100, 2, '#aab6ba', 1) + bx(-8, 78, 80, 7, '#909ea3', 1) + bx(-8, 78, 80, 2, '#b3bfc2', 1) + pa('M18 78q14 3 28 0v2q-14 3-28 0z', '#6e7c81');
  var GLASS = STEPS + pa('M4 78V30Q4 0 32 0T60 30V78Z', '#b98f43') + pa('M9 74V31Q9 6 32 6T55 31V74Z', '#a7cbd2') + pa('M9 74V31Q9 6 32 6T55 31V74Z', '#eef7f7', 'opacity=".55"') + el(26, 34, 14, 17, '#ffffff', 'opacity=".6"') + el(40, 54, 14, 14, '#ffffff', 'opacity=".5"') + li('M15 30Q16 14 28 11', '#ffffff', 2, 'opacity=".8"') + bx(16, 66, 32, 7, '#dcb965', 1) + li('M20 69.6h24', '#6b5220', 1) + bx(50, 38, 12, 14, '#e6bf55', 5) + sunGold(56, 45, 2.6);
  var GLASS_OPEN = STEPS + pa('M58 74L86 58V16Q84 2 62 14Z', '#a7cbd2', 'opacity=".55"') + li('M58 74L86 58V16Q84 2 62 14', '#b98f43', 3) + pa('M4 78V30Q4 0 32 0T60 30V78Z', '#b98f43') + pa('M9 74V31Q9 6 32 6T55 31V74Z', '#97a0a6') + li('M9 34L32 12L55 34M9 50L32 28L55 50M9 66L32 44L55 66M16 74L32 60L48 74M9 34L32 56L55 34M9 50L32 72L55 50M14 18L32 36L50 18', '#7d878d', 1.1) + bx(20, 14, 24, 10, '#b9c1c5', 5) + bx(16, 66, 32, 7, '#dcb965', 1) + li('M20 69.6h24', '#6b5220', 1);
  var BENCH = el(44, 42, 44, 3.4, '#000', 'opacity=".25"') + bx(4, 22, 5, 20, '#6d7b81') + bx(79, 22, 5, 20, '#6d7b81') + bx(4, 34, 80, 2.6, '#7d8b90') + bx(0, 16, 88, 8, '#a9b6ba', 2) + bx(0, 16, 88, 2.4, '#ccd6d8', 1) + [[6, 22, 17, '#4f9fd6'], [34, 17, 14, null], [56, 12, 12, null]].map(function (q) { return bx(q[0], 17 - q[1], q[2] + 2, q[1], '#dfeef2', 3, 'opacity=".8"') + (q[3] ? bx(q[0] + 1.4, 17 - q[1] * 0.86, q[2] - 0.8, q[1] * 0.82, q[3], 2) : '') + bx(q[0] - 1, 15.4 - q[1], q[2] + 4, 2.6, '#8d9aa2', 1); }).join('') + li('M78 17V5H86V9', BRASS, 2.4);
  var WARM = bx(0, 0, 62, 36, '#2a3338', 2) + bx(1.6, 1.6, 58.8, 32.8, 'none', 1, 'stroke="#5d6d74" stroke-width=".8"') + dots([].concat.apply([], [0, 1, 2, 3, 4].map(function (j) { return [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return [7 + i * 6, 6 + j * 6]; }); })), '#5b4a33', 3.4);
  function warmRow(j) { return dots([0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return [7 + i * 6, 6 + j * 6]; }), '#ffc061', 3.8) + dots([0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return [7 + i * 6, 6 + j * 6]; }), '#ffdf9a', 6.4, 'opacity=".35"'); }
  var CATC = bx(0, 0, 22, 17, '#8fa6ad', 6) + bx(2, 2, 18, 11, '#c9e2e7', 5) + el(11, 9, 6.4, 3.6, '#8a9196') + ci(6.4, 7.6, 2.4, '#8a9196') + pa('M4.6 6l.4-2.4 1.8 1.6zM7 5.2l1.6-1.6.4 2.4z', '#8a9196') + dots([[11, 15.4]], '#7ff0c0', 2.2);
  var LECTERN = el(15, 34, 13, 2.4, '#000', 'opacity=".2"') + bx(13, 12, 4, 21, '#6e5338') + pa('M1 12L4 4H26L29 12Z', '#8a6846') + pa('M5 9Q10 5 15 8Q20 5 25 9L24 4Q20 1.4 15 4Q10 1.4 6 4Z', '#f3ead6') + li('M15 4v4', '#b8a985', 1);

  // ---- the infirmary
  var BONES = li('M15 0V6M8 0H22', STEEL, 2) + pa('M8 7L9.6 1.6 12.4 5 15 1 17.6 5 20.4 1.6 22 7Z', '#d86a5e') + ci(15, 12, 6.4, '#efe9da') + bx(11.4, 15, 7.2, 5, '#efe9da', 2) + dots([[12.6, 12], [17.4, 12]], '#4a4237', 3) + li('M13 18h4M14 17v2M16 17v2', '#4a4237', 0.6) + li('M15 20V52', '#e6dfcd', 2.6) + li('M7 26H23M8 30Q15 34 22 30M9 34Q15 38 21 34M10 38Q15 41 20 38', '#e6dfcd', 1.8) + li('M7 26L4 42L6 58M23 26L26 42L24 58', '#e6dfcd', 2) + pa('M9 50Q15 46 21 50L19 57H11Z', '#e6dfcd') + li('M12 57L10 74L11 92M18 57L20 74L19 92M11 92h-4M19 92h4', '#e6dfcd', 2.2) + bx(17, 60, 11, 6, '#f6ecd0', 1) + li('M19 63h7', '#8a7a5a', 0.8);
  var LOGSTAND = el(15, 46, 13, 2.4, '#000', 'opacity=".18"') + bx(13, 14, 4, 30, '#9aa7ab') + bx(5, 43, 20, 3, '#7e8b90', 1) + pa('M0 15L4 5H26L30 15Z', '#c5ced1') + pa('M3 13Q9 9 15 12Q21 9 27 13L25 5Q20 2 15 5Q10 2 5 5Z', '#fbf7ea') + li('M15 5v7M7 7.4h5M7 9.6h5M18 7.4h5M18 9.6h5', '#9a8f78', 0.7);
  var SHEET = bx(-1.6, -1.6, 41.2, 55.2, '#8a9aa0', 1) + bx(0, 0, 38, 52, '#fbf8ec') + bx(5, 3, 28, 3.4, '#3f5478') + li(many(8, function (i) { return 'M2 ' + (11 + i * 5) + 'H36'; }) + 'M9 9V50M18 9V50M27 9V50', '#a9b8c6', 0.8) + li('M11 14h5M20 14h5M29 14h5M11 19h5M20 19h4M29 19h5M11 24h4M20 24h5M29 24h4M11 29h5M20 29h5', '#3f5478', 1);
  var HAMPER = bx(0, 4, 36, 14, '#b98d52', 2) + li('M0 8H36M0 12H36M0 16H36M4 4V18M10 4V18M16 4V18M22 4V18M28 4V18', '#9b7340', 0.8) + bx(-1, 0, 38, 5, '#c79c60', 2) + li('M18 0V18', '#6e4a2a', 2) + bx(15.6, 6, 4.8, 4, BRASS, 1);

  var EYES = bx(-1.4, -1.4, 36.8, 54.8, '#8a9aa0', 1) + bx(0, 0, 34, 52, '#fdfcf4') + tx(17, 15, 15, '#2b3338', 'E') + tx(17, 25, 9, '#2b3338', 'F P') + tx(17, 33, 6.4, '#2b3338', 'T O Z') + tx(17, 39.6, 4.6, '#2b3338', 'L P E D') + tx(17, 45, 3.4, '#2b3338', 'P E C F D');

  // ---- the spine, seen down its length. A place on the left wall: x across, v up it (0 the floor, 1 the ceiling); the right wall is its mirror
  function wallY(x, v) { var f = 200 - 102 * x / 160, c = 56 * x / 160; return n1(f + (c - f) * v); }
  function quad(x0, x1, v0, v1, c, right, more) { var a = right ? 360 - x0 : x0, b = right ? 360 - x1 : x1; return pa('M' + a + ' ' + wallY(x0, v0) + 'L' + b + ' ' + wallY(x1, v0) + 'L' + b + ' ' + wallY(x1, v1) + 'L' + a + ' ' + wallY(x0, v1) + 'Z', c, more); }
  function home(x0, x1, c, right) {
    var w = x1 - x0, bell = right ? 360 - (x1 + w * 0.16) : x1 + w * 0.16;
    return quad(x0 - w * 0.08, x1 + w * 0.08, 0, 0.67, sh(c, -0.35), right) + quad(x0, x1, 0, 0.64, c, right) + quad(x0 + w * 0.18, x1 - w * 0.18, 0.07, 0.3, sh(c, -0.16), right) + quad(x0 + w * 0.18, x1 - w * 0.18, 0.36, 0.58, sh(c, -0.16), right) + ci(bell, wallY(x1, 0.42), Math.max(0.8, w * 0.07), '#e0bd66');
  }
  var STREET = pa('M-480 -168L160 56H200L840 -168Z', '#5f747e') + pa('M-480 -168L160 56V98L-480 506Z', '#8b9fa4') + pa('M840 -168L200 56V98L840 506Z', '#80959b') + pa('M-480 506L160 98H200L840 506Z', '#6a5c4c') +
    li(many(9, function (i) { var b = -200 + i * 95; return 'M' + (164 + i * 4) + ' 98L' + b + ' 200'; }), '#574a3c', 1.1) + li('M150 104.4H210M134 114.6H226M108 131.2H252M66 158H294', '#574a3c', 0.9, 'opacity=".7"') +
    quad(0, 160, 0, 0.05, '#4f5f66') + quad(0, 160, 0, 0.05, '#4a5a61', 1) +
    [[8, 0.03], [24, 0.025], [60, 0.02], [92, 0.02], [118, 0.02], [138, 0.015]].map(function (q) { var x = q[0], y = 56 * x / 160, w = (160 - x) * 0.16; return pa('M' + n1(180 - w) + ' ' + n1(y + 1) + 'H' + n1(180 + w) + 'L' + n1(180 + w * 0.8) + ' ' + n1(y + 1 + w * 0.34) + 'H' + n1(180 - w * 0.8) + 'Z', '#fff0c4'); }).join('') +
    home(78, 91, '#a8574a') + home(98, 108, '#5d8a5c') + home(114, 122, '#b08a44') + home(127, 133, '#6b5a8a') + home(137, 142, '#4f7f8c') + home(145, 149, '#a8574a') +
    home(98, 108, '#4c6a94', 1) + home(114, 122, '#a8574a', 1) + home(127, 133, '#5d8a5c', 1) + home(137, 142, '#b08a44', 1) + home(145, 149, '#6b5a8a', 1) +
    bx(160, 56, 40, 42, '#3d4c54') + bx(163, 59, 34, 39, '#0a0f22') + at(163, 59, stars(34, 36, 24, 77)) + li('M180 59V98', '#3d4c54', 1.6);
  var MYDOOR = home(6, 34, '#4f7fae') + ci(39, 112, 3.4, '#e0bd66') + ci(39, 112, 1.3, '#8a6a24') + pa('M36 119l7-.4v5l-7 .8z', '#f6ecd0');
  var GALLEYDOOR = quad(44, 72, 0, 0.7, '#5c4128') + quad(47, 69, 0, 0.67, '#e9b565') + quad(47, 69, 0, 0.67, '#7a4d24', 0, 'opacity=".45"') + quad(47, 54, 0, 0.67, '#7d5a36');
  var LOCKDOOR = quad(44, 72, 0, 0.7, '#3f4c52', 1) + quad(47, 69, 0.02, 0.67, '#6d7d84', 1) + quad(51, 65, 0.4, 0.56, '#bfe0e8', 1) + ci(302, 117, 3.4, '#46545a') + ci(302, 117, 1.4, '#df6b6b') + li('M291 160q2-5 5-3t6-3t6 1M314 72q-3 5-7 3t-6 5', '#eef6fa', 2, 'opacity=".85"');
  var CAMERA = li('M16 14V26', '#3f4c52', 2.4) + bx(8, 24, 16, 3, '#3f4c52', 1) + bx(2, 2, 22, 12, '#2b3338', 2) + bx(-4, 4, 7, 8, '#4a565c', 1) + ci(-3.6, 8, 3, '#16242b') + ci(20, 5.6, 1.9, '#ff5a4d') + ci(20, 5.6, 4.4, '#ff5a4d', 'opacity=".3" class="kps-fire"');
  var BULGE = li('M24 12h-10', '#3f4c52', 3) + ci(12, 12, 12, '#5d6d74') + ci(12, 12, 10, '#a9c4cb') + pa('M4 18L11 10H13L20 18Z', '#7d6d58') + ci(12, 11, 1.6, '#39474d') + li('M5 9Q7 4 12 3.6', '#ffffff', 1.6, 'opacity=".7"');
  var PINNED = pa('M0 8L34 0V58L0 46Z', '#6b4a2c') + pa('M2.4 10.4L31.6 3.6V54L2.4 43.6Z', '#c09a62') + pa('M5 14l9-2v11l-9 1zM17 12l10-2v12l-10 1zM6 28l8-1v10l-8-1zM18 27l9-1v14l-9-2z', '#f4ecd6') + pa('M20 30l5-.6v5l-5 .2z', '#e8a2a2') + dots([[9.4, 14.4], [22, 12.6], [10, 29], [22.4, 28]], '#b04a4a', 1.6);
  var BIKE = el(34, 48, 32, 2.6, '#000', 'opacity=".2"') + '<g transform="rotate(-7 15 45)"><g fill="none" stroke="#22282b" stroke-width="2.2"><circle cx="15" cy="32" r="13"/><circle cx="60" cy="35" r="13"/></g>' + li('M15 32L26 14L52 14L60 35M26 14L36 35H60M36 35L52 14M52 14L50 7H44', '#22282b', 2.6) + li('M26 14L24 8M20 8H29', '#5c4632', 3) + li('M15 19V45M2 32H28M6 23L24 41M24 23L6 41M60 22V48M47 35H73M51 26L69 44M69 26L51 44', '#7d8b90', 0.6) + pa('M50 2H66L63 13H52Z', '#c49a5c') + li('M51 5H65M52 9H64M55 2V13M60 2V13', '#9b7340', 0.7) + ci(48, 5.4, 2.4, '#e0bd66') + ci(36, 35, 3.4, '#7d8b90') + '</g>';
  var HOLE = el(29, 10, 29, 9.6, '#3d4a50') + el(29, 10, 25, 7.4, '#141a1d');
  var HOLE_OPEN = HOLE + el(29, 11, 22, 6, '#e8b765', 'opacity=".5"') + li('M20 8V16M38 8V16M20 12H38', '#a9b6ba', 2);
  var HOLE_SHUT = el(29, 10, 29, 9.6, '#3d4a50') + el(29, 10, 25, 7.4, '#76858b') + li('M18 10H40M29 5V15', '#5a686e', 2) + ci(29, 10, 3, '#5a686e');

  // ---- the galley
  function mark(i) {
    return ['M0-6v12M0 2h4M0 5h3M-2.6-6a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0', 'M-6 0Q0-5 5 0Q0 5-6 0ZM5 0l3-3v6z', 'M-3-7V7M3-7V7M-3-4H3M-3 0H3M-3 4H3', 'M-4 7V-1l2-1V-6h2v4V-7h2v5V-6h2V0V7z', 'M-1.4 7V-2a3 3 0 1 1 2.8 0V7z', 'M-7 0Q0-6 7 0Q0 6-7 0ZM-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0', 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M0-4L1.6 0L0 4L-1.6 0Z', 'M-5 5Q-5-6 5-6Q6 4-5 5ZM-5 5L2-2', 'M-7-4Q-3-6 0-3Q3-6 7-4V5Q3 3 0 6Q-3 3-7 5ZM0-3V6'][i];
  }
  var MARKS = bx(-2, -2, 178, 47, '#4a321d', 1) + bx(0, 0, 174, 43, '#a07646') + li('M0 14.4H174M0 28.8H174', '#8a6238', 1) + many(9, function (i) { return at(13 + i * 17, 20, li(mark(i), '#3b2615', 1.5)); }) + many(5, function (i) { return sunGold(20 + i * 17, 9, 1.7); }) + bx(-5, 43, 184, 5, '#5c3f25', 1) + bx(-5, 43, 184, 1.6, '#8a6238', 1);
  var TENTH = li('M0 7V-7H9V7ZM6.4 1h.2', '#2a190c', 1.6);
  var KETTLE = pa('M3 14Q1 4 12 4T21 14Z', '#59656a') + li('M5 5Q12-6 19 5M21 10l6-5', '#59656a', 2) + ci(12, 3, 1.6, '#59656a');
  var PUFF = li('M5 12q-4-4 0-8t0-8M11 10q-4-4 0-8', '#ffffff', 1.6, 'opacity=".45" class="kps-fire"');
  var STOVENOTE = pa('M0 0l12-1v9l-12 1z', '#f6ecd0') + li('M2 2.6h8M2 5h6', '#5a5144', 0.8);
  var TABLE = el(132, 58, 140, 5, '#000', 'opacity=".22"') + bx(4, 18, 8, 40, '#7a5a38') + bx(122, 18, 8, 40, '#7a5a38') + bx(248, 18, 8, 40, '#7a5a38') + pa('M8 0H258L268 14H-4Z', '#d9bd92') + li('M5 5H262M1 9.6H265', '#c7a878', 0.9) + bx(-4, 14, 272, 6, '#b18e5e', 1) + pa('M200 0H258L268 14H214Z', '#8d877c', 'opacity=".45"');
  var LONGBENCH = el(110, 21, 112, 2.6, '#000', 'opacity=".18"') + bx(0, 0, 222, 5, '#a07a4c', 1.4) + bx(14, 5, 6, 16, '#7a5a38') + bx(108, 5, 6, 16, '#7a5a38') + bx(204, 5, 6, 16, '#7a5a38');
  function bowl(x) { return pa('M' + x + ' 6h16q-1 7-8 7t-8-7z', '#e9e2cf') + el(x + 8, 6, 8, 2.2, '#cfc5ab') + el(x + 8, 6.2, 6, 1.4, '#b7ab8c') + li('M' + (x + 11) + ' 6L' + (x + 17) + ' -3', '#aab4b8', 1.6); }
  var BOWLS = bowl(0) + bowl(26) + bx(47, 5, 8, 8, '#e9e2cf', 2) + li('M55 7q4 0 0 4', '#e9e2cf', 1.3);
  var SPOOLS = bx(0, 10, 44, 18, '#7d5536', 1.6) + bx(0, 10, 44, 3, '#96683f', 1) + ci(38, 20, 3, '#e0bd66') + li('M44 20h5v-4', '#8d9aa2', 1.8) + many(10, function (i) { var x = 5 + (i % 5) * 7.4, y = 2 + Math.floor(i / 5) * 5; return el(x, y + 2, 3.4, 2.1, '#b98f43') + el(x, y + 1, 3.4, 2, i === 9 ? '#ffb648' : '#dcb965') + el(x, y + 1, 1, 0.6, '#3a2a18'); }) + li('M6 20h26M6 24h20', '#5c3c22', 1);
  function cups(xs) { return xs.map(function (x) { return bx(x, 4, 8, 7, '#efe8d6', 2) + li('M' + (x + 8) + ' 6q3.4 0 0 3.6', '#efe8d6', 1.2) + li('M' + (x + 3) + ' 1.6q-1.6-2 0-4', '#ffffff', 1, 'opacity=".5" class="kps-fire"'); }).join(''); }
  var HEADCHAIR = el(14, 58, 14, 2.6, '#000', 'opacity=".2"') + bx(2, 0, 4, 57, '#7a5a38', 1) + bx(22, 30, 4, 27, '#6a4c2e', 1) + bx(2, 3, 5, 22, '#a07a4c', 1.4) + bx(1, 28, 26, 6, '#b98f5c', 1.6);

  // ---- the watch cabin
  var QUILT = (function () {
    var cs = ['#b5655a', '#5d7fa0', '#d6b168', '#6f9272', '#8f6f98', '#d8cbb0'], s = '', i, j;
    for (j = 0; j < 3; j++) for (i = 0; i < 11; i++) s += pa('M' + (34 + i * 12) + ' ' + (22 + j * 9) + 'h12v9h-12z', cs[(i * 5 + j * 4) % 6]);
    return s + li('M34 31H166M34 40H166', '#f3ead6', 0.6, 'stroke-dasharray="2 2" opacity=".7"') + pa('M70 22Q100 32 132 22L132 24Q100 37 70 24Z', '#000', 'opacity=".14"');
  }());
  var BUNK = bx(-6, -44, 190, 100, '#5a3d25', 3) + bx(0, -38, 178, 88, '#33241a', 2) + bx(4, 10, 170, 14, '#f6f0e2', 4) + bx(6, 2, 32, 18, '#fffdf6', 6) + li('M12 10q8 4 20 0', '#ddd2bd', 1.4) + QUILT + bx(-6, 48, 190, 7, '#7d5a38', 1);
  var DEEP = bx(0, 0, 178, 24, '#6e4e30', 1) + bx(3, 3, 172, 18, '#5d4027', 1) + bx(76, 6, 28, 9, '#dcb965', 1) + li('M80 9h20M82 12h16', '#6b5220', 0.9) + ci(36, 12, 3, '#dcb965') + ci(144, 12, 3, '#dcb965');
  var FROST = el(34, 12, 34, 11, '#e6f1f6', 'opacity=".75"') + el(20, 16, 18, 6, '#ffffff', 'opacity=".6"') + at(27, 4, pa('M2 9Q0 4 5 3.4Q10 3.4 10 8Q9 12 6 15Q4 17 2.4 14Q3 11 2 9Z', '#4e5a5e') + dots([[2, 1.6], [4.6, 0.4], [7, 0.4], [9, 1.4], [10.8, 3]], '#4e5a5e', 2.2));

  // ---- the garden lock
  var HUNG = li('M2 2H48', '#3f4a4f', 3) + [0, 26].map(function (x) { return at(x, 0, li('M11 2v5', '#3f4a4f', 2) + pa('M3 24Q3 19 11 19T19 24L22 52L18 53L17 46V84H12L11 60L10 84H5V46L4 53L0 52Z', '#dd8440') + li('M4 36H18M4 48H18M8 20V46M14 20V46', '#b8662a', 1.1) + ci(11, 13, 7.6, '#e3ebee') + ci(11, 13, 5.6, '#33474f') + li('M7.6 11Q9 8.4 12 8.6', '#ffffff', 1.2, 'opacity=".7"') + li('M3 34l5 3M14 33l5 3M4 45l4 3M12 47l6 2M8 70l3 2', '#f4fafc', 1.4, 'opacity=".9"')); }).join('');
  var IRONCASE = bx(-2, -2, 52, 56, '#3d474c', 3) + bx(0, 0, 48, 52, '#87949a', 2) + bx(6, 5, 36, 8, '#5b686e', 1) + li('M10 9.2h28', '#e8eef0', 1.4) + ci(24, 33, 8, '#6a777d') + li('M24 33L31 27', '#3d474c', 3) + ci(31.4, 26.6, 2.4, '#c8d0d3');
  var ICED = IRONCASE + pa('M-3-3H51V12Q46 18 42 11Q38 22 33 13Q27 24 21 13Q15 26 11 12Q5 20-3 13Z', '#e8f3f8', 'opacity=".92"') + pa('M-3 55V44Q6 38 12 46Q22 36 30 46Q40 38 51 45V55Z', '#e8f3f8', 'opacity=".92"') + li('M8 20l4 6M38 18l-3 7M16 40l4-4', '#ffffff', 1.4);
  function wheel(x, y, r, n) { return ci(x, y, r * 1.14, 'none', 'stroke="#8f7238" stroke-width="' + n1(r * 0.3) + '" stroke-dasharray="' + n1(r * 1.14 * 6.283 / n / 2) + '"') + ci(x, y, r, '#c8a04a') + ci(x, y, r * 0.66, '#7d6230') + li('M' + (x - r * 0.8) + ' ' + y + 'H' + (x + r * 0.8) + 'M' + x + ' ' + (y - r * 0.8) + 'V' + (y + r * 0.8), '#c8a04a', r * 0.2) + ci(x, y, r * 0.2, '#5a4722'); }
  var GEARED = bx(-2, -2, 52, 56, '#3d474c', 3) + bx(0, 0, 48, 52, '#1d2529', 2) + wheel(13, 14, 8, 12) + wheel(30, 21, 9, 14) + wheel(17, 34, 7, 10) + wheel(34, 40, 7.4, 11) + pa('M-2-2L-20 4V58L-2 54Z', '#87949a') + li('M-16 12v36', '#5b686e', 1.2);
  var PANEL = bx(-4, -4, 52, 42, '#3a444a', 3) + bx(0, 0, 44, 30, '#1b2428', 2) + (function () { var r = dice(41), a = [], b = [], i; for (i = 0; i < 90; i++) (i % 2 ? a : b).push([2 + r() * 40, 2 + r() * 26]); return dots(a, '#dfe8ec', 1.4) + dots(b, '#8fa3ab', 1.8); }()) + li('M12 2L18 12L14 18L24 28', '#ffffff', 0.9) + dots([[6, 34.4], [14, 34.4], [22, 34.4]], '#c8a04a', 3) + ci(38, 34.4, 2, '#df6b6b');
  function tray(x, y, w) { return pa('M' + (x + 6) + ' ' + y + 'H' + (x + w + 6) + 'L' + (x + w) + ' ' + (y + 11) + 'H' + x + 'Z', '#3b2b1c') + bx(x, y + 11, w, 5, '#a07a4c', 0.6) + many(Math.floor(w / 7), function (i) { var px = x + 7 + i * 7, up = y + 5 + (i % 2) * 2; return li('M' + px + ' ' + up + 'v-7', '#5d9a55', 1.2) + el(px - 2.2, up - 7, 2.4, 1.3, '#79bb68') + el(px + 2.2, up - 8, 2.4, 1.3, '#8fcf7c'); }) + bx(x + w * 0.4, y + 11.6, 12, 3.6, '#f6ecd0'); }
  var TRAYS = tray(8, 8, 56) + tray(72, 6, 56) + tray(136, 8, 56) + tray(0, 32, 62) + tray(70, 32, 62) + tray(140, 32, 60);
  var THROUGH = bx(0, 0, 48, 48, '#0d1526') + stars(48, 24, 22, 31) + pa('M0 34Q24 28 48 34V48H0Z', '#dfe9f0') + li('M16 36C15 28 17 24 14 16M15 26C10 22 8 20 5 19M15 24C20 20 22 18 24 12', '#e8f1f5', 2.4) + ci(12, 14, 6, '#ffffff', 'opacity=".5"') + ci(22, 12, 5, '#ffffff', 'opacity=".5"') + li('M26 38V4', '#aab8bf', 1) + bx(27, 27, 10, 13, '#c49a62', 3) + ci(32, 25, 2.6, '#e6d8c8') + bx(28.6, 28, 7, 8, '#2f4a78', 2);
  var FUR = li('M-4 6l-5-2M-4 16l-6 1M-4 28l-5-3M-4 40l-6 2M-4 54l-5-1M-4 66l-6 2M-4 78l-4 3M50 6l5-3M50 18l6 1M50 30l5-3M50 44l6 2M50 58l5-2M50 72l6 2M6-5l-1-5M18-5l1-6M30-5l-1-5M40-5l2-5', '#eaf4f8', 3) + pa('M-5-5H51V4Q40 10 32 3Q20 11 12 3Q4 9-5 4Z', '#eaf4f8', 'opacity=".9"') + pa('M-5 86V74Q8 70 14 78Q24 70 34 78Q44 71 51 76V86Z', '#eaf4f8', 'opacity=".85"');
  var POINTER = ci(8, 8, 8, '#7d6230') + ci(8, 8, 6.2, '#fff3d0') + li('M8 8L4 4.4', '#a03e3e', 1.6);

  // ---- the garden
  var DOME = bx(-360, -200, 1080, 400, '#0d1629') + stars(360, 120, 90, 19) + many(9, function (i) { var x = 180 + (i - 4) * 74, x2 = x + 74; return pa('M180 -70L' + x + ' 136H' + x2 + 'Z', i % 2 ? '#a9cfe0' : '#86b2c8', 'opacity="' + (i % 2 ? 0.17 : 0.1) + '"') + li('M180 -70L' + x + ' 136', '#8fa9b8', 1.8); }) + li('M-360 128H720', '#5d7382', 5) + li('M-30 72Q180 34 390 72', '#8fa9b8', 1.4, 'opacity=".7"');
  var ICEFLOOR = pa('M-360 6Q-180-4 0 5T180 3T360 6T720 4V72H-360Z', '#dde9f0') + el(120, 40, 130, 9, '#f3f9fc', 'opacity=".8"') + el(300, 54, 90, 7, '#f3f9fc', 'opacity=".8"') + li((function () { var r = dice(9), d = '', i; for (i = 0; i < 120; i++) { var x = r() * 400 - 20, y = 10 + r() * 56; d += 'M' + n1(x) + ' ' + n1(y) + 'l' + n1(r() * 2 - 1) + ' ' + n1(-4 - r() * 5); } return d; }()), '#ffffff', 1.3) + li((function () { var r = dice(23), d = '', i; for (i = 0; i < 60; i++) { var x = r() * 400 - 20, y = 12 + r() * 54; d += 'M' + n1(x) + ' ' + n1(y) + 'l' + n1(r() * 2 - 1) + ' ' + n1(-3 - r() * 4); } return d; }()), '#a9c6d6', 1.1);
  var MUDFLOOR = pa('M-360 6Q-180-4 0 5T180 3T360 6T720 4V72H-360Z', '#33301f') + el(110, 44, 60, 5, '#566a70', 'opacity=".7"') + el(262, 58, 44, 4, '#566a70', 'opacity=".7"') + li((function () { var r = dice(9), d = '', i; for (i = 0; i < 110; i++) { var x = r() * 400 - 20, y = 10 + r() * 56; d += 'M' + n1(x) + ' ' + n1(y) + 'q1-3 ' + n1(r() * 7 - 1) + ' ' + n1(-1 - r() * 2); } return d; }()), '#1d1b12', 1.6) + li((function () { var r = dice(29), d = '', i; for (i = 0; i < 40; i++) { var x = r() * 400 - 20, y = 12 + r() * 54; d += 'M' + n1(x) + ' ' + n1(y) + 'l' + n1(r() * 3 - 1.5) + ' ' + n1(-2 - r() * 3); } return d; }()), '#6d6a3a', 1.2);
  var BOUGHS = 'M66 128C62 104 68 90 60 70M61 76C48 60 34 54 16 52M34 56C28 46 26 38 27 28M62 72C66 52 62 36 70 16M65 46C54 38 48 30 46 14M66 74C84 58 98 54 114 50M92 60C98 48 104 40 104 28';
  var TWIGS = 'M16 52l-10-6M16 52l-9 5M27 28l-7-8M27 28l5-9M70 16l-6-10M70 16l8-8M46 14l-7-7M46 14l3-9M114 50l9-7M114 50l8 5M104 28l-6-9M104 28l8-7M84 58l4-14M50 64l-6-12';
  function crown(c, k, seed, n) { var r = dice(seed), a = [], cs = [[18, 44], [28, 24], [46, 14], [70, 12], [88, 36], [106, 26], [114, 46], [62, 38]], i; for (i = 0; i < n; i++) { var q = cs[i % 8]; a.push([q[0] + (r() - 0.5) * 34, q[1] + (r() - 0.5) * 26]); } return dots(a, c, k); }
  var ICETREE = el(66, 129, 40, 5, '#8fb0c2', 'opacity=".5"') + li(BOUGHS, '#b7cbd6', 8) + li(BOUGHS, '#eef5f8', 5) + li(TWIGS, '#e3eef3', 2) + crown('#bfe0ec', 6.4, 3, 90) + crown('#ffffff', 4, 11, 110) + crown('#e9f8ff', 2.4, 17, 70);
  var OLDTREE = el(66, 129, 40, 5, '#000', 'opacity=".3"') + li(BOUGHS, '#1c1712', 8) + li(BOUGHS, '#43372a', 4.6) + li(TWIGS, '#2a2219', 2) + crown('#1a1712', 4, 3, 34) + dots([[18, 62], [30, 40], [47, 26], [71, 28], [90, 66], [106, 42], [116, 60]], '#9fd0e4', 2.2, 'class="kps-fire"');
  var BUDS = dots([[74, 66], [79, 62], [84, 60.4], [88, 57], [93, 57.6], [97, 54], [101, 53.6], [105, 51], [109, 51.8], [113, 48.6], [119, 45]], '#a6e07a', 3);
  function vines(c, c2, leaf) { return bx(0, 42, 74, 12, '#6f7d84', 2) + bx(2, 39, 70, 5, '#4a3a2a', 1) + [8, 26, 44, 62].map(function (x, i) { return li('M' + x + ' 42V' + (4 + i % 2 * 5), '#8a7a58', 1.4) + li('M' + x + ' 42Q' + (x - 5) + ' 26 ' + x + ' 18T' + (x + 2) + ' 4', leaf, 2) + dots([[x - 4, 30], [x + 4, 26], [x - 3, 20], [x + 4, 14], [x + 1, 34]], c, 5.4) + dots([[x - 5, 29], [x + 3, 25], [x - 4, 19], [x + 3, 13]], c2, 1.6); }).join(''); }
  var CHAIRED = (function () {
    var weave = pa('M4 58V24Q4 0 26 0T48 24V58Z', '#b98d52') + pa('M9 40V25Q9 6 26 6T43 25V40Z', '#8f6936') + li('M6 14L46 34M4 26L44 46M14 4L48 22M46 14L6 34M48 26L8 46M38 4L4 22', '#d2a96c', 1.1);
    var man = ci(26, 17, 6.6, '#e3d2c0') + pa('M19.6 17Q20 25 26 25.4Q32 25 32.4 17Q29 20 26 19.8Q23 20 19.6 17Z', '#c9cbca') + pa('M19 14Q19 8.4 26 8.4T33 14Q30 11.6 26 11.6T19 14Z', '#b4b7b6') + li('M22.6 15.6h2M27.4 15.6h2', '#4a4038', 1);
    var coat = pa('M13 47Q12 27 20 24.6H32Q40 27 39 47Z', '#2f4a78') + li('M26 25V46M20 25L26 33L32 25', '#22375c', 1.2) + li('M15 30Q9 40 14 45M37 30Q43 40 38 45', '#28406a', 5) + ci(15.4, 46.4, 2.2, '#e3d2c0') + ci(36.6, 46.4, 2.2, '#e3d2c0');
    var legs = pa('M14 45H38L41 56V64H34V57L26 53L18 57V64H11V56Z', '#4b5058') + bx(8.6, 63, 11, 4.6, '#17181a', 2) + bx(32.4, 63, 11, 4.6, '#17181a', 2);
    var arms = bx(1, 34, 7, 26, '#a87c44', 3) + bx(44, 34, 7, 26, '#a87c44', 3);
    var rime = li('M20 9l-1-2M26 8V5.6M32 9l1-2M14 28l-2-1M38 28l2-1M18 47h16M12 57l3 1M37 57l3 1', '#ffffff', 1.5, 'opacity=".9"') + dots([[22, 22], [26, 24], [30, 22], [17, 34], [24, 38], [33, 36], [29, 43]], '#ffffff', 1.3);
    var rug = pa('M11 28Q26 34 41 28L45 60Q26 66 7 60Z', '#a3a9ad') + li('M10 40Q26 46 43 40M9 50Q26 56 44 50', '#8c9297', 1.2) + li('M38 54l3 3M41 54l-3 3', '#c8504a', 1.3);
    var hers = pa('M10 42Q26 38 42 42L46 62Q26 67 6 62Z', '#5b7f4a') + li('M26 41V64M14 48h7v7h-7zM31 48h7v7h-7z', '#476a38', 1.2);
    var under = el(26, 67, 28, 3.6, '#000', 'opacity=".22"');
    return { cold: under + weave + legs + coat + man + arms + rime, warm: under + weave + legs + coat + rug + man + arms, thaw: under + weave + legs + coat + man + arms, hers: under + weave + legs + coat + hers + man + arms };
  }());
  var HIVE = el(18, 45, 20, 2.8, '#000', 'opacity=".25"') + bx(4, 38, 3, 7, '#8a7a5c') + bx(29, 38, 3, 7, '#8a7a5c') + bx(1, 10, 34, 14, '#f4f1e4', 1) + bx(1, 24, 34, 14, '#e6e1cf', 1) + li('M1 24H35', '#c9c2a8', 1.2) + pa('M-3 10L1 3H35L39 10Z', '#b7bfc1') + bx(11, 34, 14, 3, '#5a4a30') + bx(8, 37, 20, 2, '#cfc7ae') + bx(4, 14, 7, 1.6, '#cfc7ae') + bx(25, 14, 7, 1.6, '#cfc7ae');
  var BEES = dots([[40, 24], [44, 16], [-4, 28], [32, -2]], '#e7b43a', 2.6) + dots([[40, 24], [44, 16], [-4, 28], [32, -2]], '#2a2218', 1);
  var SUNGLASS = li('M15 34V62M15 62L6 68M15 62L24 68', '#3f4a4f', 2.4) + ci(15, 17, 16, '#46545a') + ci(15, 17, 13.6, '#cfe6ee') + pa('M6 22L18 5H23L8 26Z', '#ffffff', 'opacity=".7"') + ci(15, 34.6, 2, '#b98f43');
  var STONES = [0, 26, 52, 78].map(function (x, i) { return el(x + 11, 12, 12, 5.6, '#000', 'opacity=".18"') + el(x + 11, 9.6, 12, 6, '#93a0a3') + el(x + 11, 8.6, 11, 5, '#b3bfc1') + at(x + 11, 8.6, li(mark(i), '#4a5659', 2), 'scale(.5 .36)'); }).join('') + el(118, 14, 11, 5.4, '#000', 'opacity=".18"') + el(118, 11.8, 11, 5.6, '#a3afb1') + el(118, 10.8, 10, 4.6, '#c6d0d1');
  var SIREN = bx(8, 24, 4, 60, '#56646a') + el(10, 85, 9, 2.4, '#000', 'opacity=".2"') + bx(2, 18, 16, 7, '#8a2f2a', 1) + pa('M3 18Q3 2 10 2T17 18Z', '#d8483f') + li('M6.6 14Q6.6 7 9 5.4', '#f7b0a8', 1.4) + bx(3, 40, 14, 9, '#f4f1e6', 1) + li('M5 43h10M5 46h7', '#8a2f2a', 0.8);
  var BARRED = bx(-4, -4, 48, 88, '#3f4c52', 6) + bx(0, 0, 40, 84, '#74848b', 5) + ci(20, 24, 9, '#4f5e65') + ci(20, 24, 7, '#e8b765') + bx(-3, 46, 46, 7, '#c23f37', 2) + bx(-3, 46, 46, 2, '#e0726a', 1) + bx(16, 43, 8, 13, '#8a2f2a', 1.4);
  var NIGHTCANDLE = bx(4, 6, 5, 9, '#f6efdc', 1) + el(6.6, 15, 7, 2, '#b98f43') + el(6.5, 2.6, 2, 3.8, '#ffd36e', 'class="kps-fire"') + ci(6.5, 3, 9, '#ffcf6b', 'opacity=".25" class="kps-fire"');

  // ---- the schoolroom
  var CRAYONS = (function () {
    var r = dice(61), s = bx(-3, -3, 130, 78, '#6e4e30', 1) + bx(0, 0, 124, 72, '#c9ab74'), i, j, paper = ['#fbf5e4', '#eef3f4', '#fbeee6', '#f4f4e0'], coats = ['#3b5a94', '#2f4a78', '#4a6aa8', '#345088'];
    for (j = 0; j < 4; j++) for (i = 0; i < 8; i++) {
      var x = 2 + i * 15.3, y = 2 + j * 17.4, c = coats[(i + j) % 4], up = (i * 3 + j) % 5 === 0;
      s += '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + n1(r() * 8 - 4) + ' 7 8)">' + bx(0, 0, 13.6, 16, paper[(i + j * 3) % 4]) + ci(6.8, 5, 2.1, '#efc9a4') + li('M4.8 3.6q2-2.4 4 0', '#8f979c', 1.3) + pa('M4.4 13.4L5.2 7.4H8.4L9.2 13.4Z', c) + li('M5.2 8.4L' + (up ? '2.4 5.4' : '2.8 10.6') + 'M8.4 8.4L' + (up ? '11.2 5.4' : '10.8 10.6'), c, 1.3) + dots([[up ? 2.2 : 2.6, up ? 5 : 11], [up ? 11.4 : 11, up ? 5 : 11]], '#f0b429', 2) + (i === 4 && j === 2 ? pa('M10 14q-1-3 1-3t1.6 3z', '#8f979c') : '') + '</g>';
    }
    return s;
  }());
  var FLEET = (function () {
    var r = dice(83), th = '', cs = ['#f6efdc', '#e9c7b6', '#c9dbe2', '#f0dc9a', '#cfe0c0'], s = '', i;
    for (i = 0; i < 46; i++) { var x = -30 + i * 9.2 + r() * 4, y = 7 + r() * 27, c = cs[i % 5]; th += 'M' + n1(x) + ' -10V' + n1(y - 4); s += pa('M' + n1(x - 5) + ' ' + n1(y) + 'h10l-2 3.4h-6zM' + n1(x - 2.6) + ' ' + n1(y) + 'l2.6-4.6 2.6 4.6z', c) + li('M' + n1(x - 5) + ' ' + n1(y) + 'h10', sh(c, -0.25), 0.6); }
    return li(th, '#f6efdc', 0.4, 'opacity=".7"') + s;
  }());
  var LAMPWALL = bx(-3, -3, 104, 74, '#7a5a38', 1) + bx(0, 0, 98, 68, '#24343c') + li('M50 7L30 20L34 48H66L70 20ZM30 20H70M44 48L42 53H58L56 48', '#7d8f98', 0.9, 'stroke-dasharray="2.4 2"') + [[50, 7], [30, 20], [70, 20], [34, 48], [66, 48]].map(function (q) { return pa('M' + q[0] + ' ' + (q[1] - 4) + 'l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z', '#f3cf6b'); }).join('') + pa('M51 30l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z', '#ffe08a') + li('M12 59h20M36 59h26M66 59h20M22 63.6h30M56 63.6h22', '#dfe8e3', 1.1, 'opacity=".75"');
  var DUSTY = bx(0, 8, 58, 5, '#7a5a38', 1) + bx(0, 7, 58, 2, '#b9b1a0', 0.6) + bx(19, 7, 20, 2, '#9a7348') + bx(4, 13, 4, 8, '#6a4c2e') + bx(50, 13, 4, 8, '#6a4c2e');
  var GLOCK = pa('M0 2L46 0V12L0 15Z', '#5c4128') + many(8, function (i) { return bx(3 + i * 5.3, 1 + i * 0.5, 3.8, 13 - i, ['#d9534a', '#e08a3c', '#e6c04a', '#6fae5c', '#4f9bb0', '#4f6fb0', '#7a5ba8', '#c05f94'][i], 0.8); }) + li('M40 -4L50 5', '#d9bd92', 1.6) + ci(39.6, -4.4, 2, '#d9534a');
  var DESKS = [[4, 0], [70, 0], [136, 0], [202, 0]].map(function (q, i) { return at(q[0], q[1], el(25, 34, 25, 3, '#000', 'opacity=".18"') + bx(6, 12, 3, 21, '#5d6b70') + bx(41, 12, 3, 21, '#5d6b70') + pa('M2 6L6 0H44L48 6V13H2Z', '#b98d5a') + pa('M2 6L6 0H44L48 6Z', '#d0a674') + li(['M12 4l3-2 3 2M26 3h8', 'M14 2v3M18 2v3M14 3.6h4M30 2l4 3', 'M12 4q3-4 6 0M28 2h6M31 2v3', 'M14 2l4 3M18 2l-4 3M30 4h5'][i], '#7d5a34', 0.8)); }).join('');

  // ---- the air plant: two rows of fans going away on either side of the aisle
  function fan(x, y, w, h, c, bare) {
    var cx = x + w / 2, cy = y + h * 0.4, rx = w * 0.4, ry = Math.min(h * 0.34, w * 1.1), t = '#1f2b28';
    return bx(x, y, w, h, sh(c, -0.22), 2) + bx(x + w * 0.05, y + 1, w * 0.9, h - 2, c, 2) + el(cx, cy, rx, ry, t) + pa([0, 1, 2, 3].map(function (i) { var a = i * Math.PI / 2 + 0.5, b = a + 0.62; return 'M' + n1(cx) + ' ' + n1(cy) + 'L' + n1(cx + Math.cos(a) * rx * 0.94) + ' ' + n1(cy + Math.sin(a) * ry * 0.94) + 'Q' + n1(cx + Math.cos((a + b) / 2) * rx * 1.06) + ' ' + n1(cy + Math.sin((a + b) / 2) * ry * 1.06) + ' ' + n1(cx + Math.cos(b) * rx * 0.94) + ' ' + n1(cy + Math.sin(b) * ry * 0.94) + 'Z'; }).join(''), sh(c, 0.25)) + el(cx, cy, rx * 0.16, ry * 0.16, sh(c, 0.45)) + '<ellipse cx="' + n1(cx) + '" cy="' + n1(cy) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="none" stroke="' + sh(c, 0.3) + '" stroke-width="1.2"/>' + (bare ? bx(cx - w * 0.24, y + h * 0.82, w * 0.48, h * 0.07, '#e0bd66', 1) + li('M' + n1(cx - w * 0.16) + ' ' + n1(y + h * 0.855) + 'h' + n1(w * 0.32), '#6b5220', 0.8) : bx(cx - w * 0.14, y + h * 0.84, w * 0.28, h * 0.05, '#dfe9dc', 0.6));
  }
  // rows at nearer and nearer places: how far along (0 the end, 1 the near one)
  var AISLE = pa('M-360 200L186 104H214L760 200Z', '#5d6a63') + li('M186 104L20 200M214 104L380 200M200 104V200', '#4c5852', 1) + li('M176 110H224M160 120H240M132 136H268M84 164H316', '#4c5852', 0.9);
  function row(right) { return [0.14, 0.22, 0.31, 0.42, 0.55, 0.7].map(function (z) { var h = 112 * z + 10, w = h * 0.34, x = right ? 206 + z * 74 : 194 - z * 74 - w, y = 104 + z * 44 - h; return fan(x, y, w, h, '#4f8a63'); }).join(''); }
  var FANS = row(0) + row(1);
  var FAN30 = fan(0, 0, 46, 124, '#a9b4b8', true);
  var DIALS = bx(0, 0, 84, 26, '#3b4742', 2) + many(7, function (i) { var x = 2 + i * 11.6; return bx(x, 2, 10, 17, i === 6 ? '#dcb965' : '#cfd9d6', 1.4) + bx(x + 1.4, 4, 7.2, 8, '#23302c', 1) + el(x + 5, 8, 2.8, 0.9, i === 0 || i === 1 || i === 6 ? '#ffffff' : '#7d8b86') + li('M' + n1(x + 2) + ' 15.4h6', '#5d6a63', 0.8) + (i === 0 || i === 1 || i === 6 ? ci(x + 5, 22.6, 1.4, '#ffd36e') : ci(x + 5, 22.6, 1.4, '#5a4b33')); });
  function drum(w, h) { return el(w / 2, h, w * 0.54, 4, '#000', 'opacity=".25"') + bx(0, 7, w, h - 10, '#3f7a55') + el(w / 2, h - 3, w / 2, 5, '#3f7a55') + el(w / 2, 7, w / 2, 6.4, '#5c9a70') + bx(w * 0.08, 10, w * 0.12, h - 16, '#6dab80', 2, 'opacity=".6"') + bx(0, h * 0.24, w, 3, '#2f5f42') + bx(0, h * 0.8, w, 3, '#2f5f42') + li('M' + w * 0.5 + ' 2V-60', '#5d6d74', 6) + li('M' + w * 0.5 + ' 2V-60', '#8d9aa2', 2); }
  var CHALK = bx(0, 0, 40, 38, '#2f5f42', 0, 'opacity=".001"') + li('M2 4h9M14 4h5M22 4h12M2 10h6M11 10h10M24 10h9M2 16h12M17 16h6M2 22h8M13 22h10M2 27.6h32', '#f4f6ee', 1.3, 'opacity=".9"') + li('M4 34q2-5 5-1.6T14 33M20 35l6-5M20 30l6 5M30 30v5', '#f4f6ee', 1.4);

  // ---- the workshop
  var WALLTOOLS = (function () {
    var out = [['M10 6V34M6 6a4 4 0 0 1 8 0', 4], ['M24 6V34M20 8q0-5 4-5t4 5', 4], ['M38 5V36M34 5h8', 4], ['M52 8V36M46 6h12v5h-12z', 4], ['M68 8V36M62 5h12v6h-12z', 4], ['M84 4V20M80 20h8V36h-8z', 3.4], ['M98 5L104 22L98 36M110 5L104 22L110 36', 3.4], ['M124 4V36M120 4h8', 3.4]], s = bx(-3, -3, 158, 58, '#7d6a4a', 1) + bx(0, 0, 152, 52, '#d8cba6'), i;
    s += out.map(function (q) { return li(q[0], '#ffffff', q[1] + 3.4); }).join('') + out.map(function (q, n) { return li(q[0], ['#7d8b90', '#8d9aa2', '#59656a'][n % 3], q[1]); }).join('');
    s += li('M52 20V36M68 20V36M84 22V36M124 16V36', '#9a6a3c', 4);
    s += '<path d="M134 34Q130 14 146 8Q152 24 138 34Z" fill="#cbbd95" stroke="#ffffff" stroke-width="2.2"/>' + li('M138 34L144 16', '#ffffff', 1.4) + bx(132, 39, 18, 6, '#f6ecd0');
    for (i = 0; i < 9; i++) s += li('M' + (8 + i * 13.4) + ' 41v7', ['#c85a4a', '#d8a13c', '#59656a'][i % 3], 2.6);
    return s;
  }());
  var FORGE = el(30, 66, 32, 3.6, '#000', 'opacity=".22"') + pa('M8 26L16 -50H44L52 26Z', '#59656a') + pa('M8 26L16 -50H24L18 26Z', '#6d7a80') + bx(0, 26, 60, 40, '#8b5f4a', 2) + li('M0 36H60M0 46H60M0 56H60M12 26v10M36 26v10M24 36v10M48 36v10M12 46v10M36 46v10M24 56v10M48 56v10', '#744c3a', 0.9) + bx(-2, 22, 64, 6, '#3d474c', 1) + bx(10, 18, 40, 5, '#2a2421', 2);
  var COALS = dots([[16, 20], [22, 18.6], [28, 20], [34, 18.4], [40, 20], [45, 19.4]], '#3a3330', 5);
  var EMBERS = dots([[16, 20], [22, 18.6], [28, 20], [34, 18.4], [40, 20], [45, 19.4]], '#f08a3c', 5, 'class="kps-fire"') + dots([[19, 20], [31, 19.4], [43, 20]], '#ffd98a', 3);
  var TINS = bx(0, 12, 64, 3, '#7d5a38', 1) + many(7, function (i) { var h = 4 + i * 1.1; return bx(2 + i * 8.8, 12 - h, 7, h, ['#b5655a', '#5d7fa0', '#d6b168', '#6f9272'][i % 4], 0.8) + bx(2 + i * 8.8, 12 - h * 0.7, 7, h * 0.36, '#f6ecd0'); });
  var VIEWER = el(32, 82, 32, 3.6, '#000', 'opacity=".22"') + bx(6, 36, 52, 46, '#4a565c', 2) + bx(10, 42, 44, 34, '#3d474c', 1.4) + bx(0, 30, 64, 8, '#6d7a80', 2) + pa('M16 30L10 6H42L38 30Z', '#22282b') + pa('M12 8H40L38 13H14Z', '#3a4449') + el(26, 7, 15.4, 3.6, '#0d1113') + ci(26, 24, 5, '#ffe2a0', 'opacity=".9" class="kps-fire"') + ci(53, 20, 10, '#2b3338') + ci(53, 20, 7.6, '#59656a') + ci(53, 20, 2, '#2b3338') + many(3, function (i) { var a = i * 2.09; return ci(53 + Math.cos(a) * 4.4, 20 + Math.sin(a) * 4.4, 1.7, '#2b3338'); }) + li('M64 46h5v9', BRASS, 2.6) + ci(69, 56, 2.6, '#7d5536') + bx(20, 52, 22, 8, '#f6ecd0', 1) + li('M23 56h16', '#5a5144', 0.9);
  var INPIECES = li('M15 2a11 11 0 1 0 .1 0M58 4a11 11 0 1 0 .1 0', '#22282b', 2.4) + li('M4 13H26M15 2V24M47 15H69M58 4V26', '#7d8b90', 0.7) + li('M28 24L38 10L52 22M34 24h14', '#22282b', 2.6) + dots([[30, 26], [40, 27], [46, 26], [72, 26]], '#c8a04a', 2.4) + bx(74, 20, 12, 6, '#59656a', 1);
  var STEAM = li('M8 6q-3-3 0-6t0-6', '#ffffff', 1.5, 'opacity=".5" class="kps-fire"');

  // ---- the memory core: a thread a day, a bead a minute
  function threads(x0, x1, step, top, len, c, c2, seed) {
    var r = dice(seed), l = '', a = [], b = [], x;
    for (x = x0; x < x1; x += step) { var q = x + r() * step * 0.6, e = top + len * (0.72 + r() * 0.28), y; l += 'M' + n1(q) + ' ' + top + 'V' + n1(e); for (y = top + 5 + r() * 6; y < e; y += 7 + r() * 9) (r() > 0.5 ? a : b).push([q, y]); }
    return li(l, sh(c, -0.4), 0.6) + dots(a, c, 2.1) + dots(b, c2, 1.8);
  }
  var FARDAYS = bx(-360, -200, 1080, 336, '#20130f') + threads(-40, 400, 7, -4, 118, '#7d5a3c', '#5f7a6c', 101) + bx(-360, -200, 1080, 336, '#20130f', 0, 'opacity=".45"') + threads(-40, 400, 11, -4, 104, '#c08a50', '#7fb09a', 57) + li('M-40 8H400', '#7d6230', 3);
  var NEARDAYS = threads(0, 118, 13, 0, 96, '#eab868', '#a5dcc4', 77) + at(216, 0, threads(0, 44, 13, 0, 70, '#eab868', '#a5dcc4', 31));
  var CASE = bx(-3, -3, 64, 74, '#7d6230', 3) + bx(0, 0, 58, 68, '#141d1c', 2) + bx(2, 2, 54, 64, '#a9dbe3', 1, 'opacity=".16"') + li('M29 3V24', '#f0dca4', 0.9) + li('M29 45V65', '#f0dca4', 0.9) + dots([[29, 7], [29, 11.4], [29, 15.8], [29, 20.2]], '#bff5dc', 3.2) + dots([[29, 48.4], [29, 52.8], [29, 57.2], [29, 61.6]], '#bff5dc', 3.2) + li('M29 24l-2 2M29 24l2.2 1.6M29 45l-2-2M29 45l2.2-1.8', '#f0dca4', 0.8) + li('M6 8L16 4M6 14L22 5', '#ffffff', 1.4, 'opacity=".35"');
  var WHOLE = bx(-3, -3, 64, 74, '#7d6230', 3) + bx(0, 0, 58, 68, '#141d1c', 2) + li('M29 3V65', '#f0dca4', 0.9) + dots(many(13, function () { return '.'; }).split('').map(function (q, i) { return [29 + (i === 5 ? 1.6 : i === 6 ? -1.4 : 0), 6 + i * 4.8]; }), '#bff5dc', 3.2) + dots([[29.4, 27.6], [28.8, 46]], '#f0dca4', 2) + pa('M58 0L74 8V72L58 68Z', '#a9dbe3', 'opacity=".3"') + li('M58 0L74 8V72L58 68', '#7d6230', 1.6);
  var LABEL = bx(0, 0, 40, 12, '#8a6a24', 1) + bx(1, 1, 38, 10, '#e0bd66', 1) + li('M6 4.6h28M10 7.8h20', '#6b5220', 0.9);
  var TUBES = li('M0 2H72', '#7d6230', 3) + many(8, function (i) { var h = 46 - i * 4; return li('M' + (6 + i * 8.6) + ' 3v4', '#cda650', 0.9) + bx(3.6 + i * 8.6, 7, 4.8, h, '#d8e0e2', 2) + bx(4.4 + i * 8.6, 8, 1.4, h - 3, '#ffffff', 0.7); });
  var LOWSEAT = el(16, 24, 17, 2.8, '#000', 'opacity=".3"') + li('M6 6L3 23M26 6L29 23', '#5c3f25', 3) + bx(1, 0, 30, 7, '#8a5f3a', 3) + bx(3, 0, 26, 2.6, '#a87a4e', 1.3);

  // ---- the bow window
  var SKY = bx(-360, -200, 612, 332, '#070b18') + at(0, 0, stars(248, 132, 190, 131)) + at(-250, 0, stars(248, 132, 120, 57)) + pa('M-40 118Q90 40 260 22L260 40Q110 62 -40 140Z', '#7d8fc4', 'opacity=".10"') + pa('M118 47l1.6 5 5 1.6-5 1.6-1.6 5-1.6-5-5-1.6 5-1.6z', '#ffd9a0') + ci(118, 53.6, 7, '#ffd9a0', 'opacity=".16"') + pa('M84 28l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z', '#ffe9a8') +
    li('M66 -10V134M136 -10V134M206 -10V134', '#53636b', 4) + li('M-360 70Q-60 60 250 70', '#53636b', 3) + bx(248, -200, 6, 340, '#53636b') + bx(-360, 128, 612, 6, '#53636b');
  var SCOPE = el(38, 90, 36, 4, '#000', 'opacity=".25"') + li('M42 42L16 89M42 42L40 90M42 42L66 89M28 68H54', '#5c4128', 3.4) + '<g transform="rotate(-24 42 38)">' + bx(-6, 31, 66, 12, '#c8a04a', 2) + bx(-6, 31, 66, 3.4, '#ecd08a', 1.6) + bx(56, 28.4, 18, 17, '#b98f43', 2) + bx(-16, 33, 12, 8, '#a57c32', 1.4) + bx(14, 30, 4, 14, '#8a6a24') + bx(40, 30, 4, 14, '#8a6a24') + '</g>' + ci(42, 42, 4, '#8a6a24');
  var CHAINED = li('M2 -12q6 4 4 10', '#8a6a24', 1.4, 'stroke-dasharray="2 1.6"') + pa('M0 2Q8-2 16 1.6Q24-2 32 2V15Q24 11 16 14.6Q8 11 0 15Z', '#f6efdc') + li('M16 1.6V14.6M4 5h8M4 8h8M20 5h8M20 8h8', '#9a8f78', 0.8) + li('M0 15Q8 11 16 14.6Q24 11 32 15', '#7d4a3a', 1.6);
  var CHARTS = el(36, 48, 36, 3.4, '#000', 'opacity=".22"') + bx(6, 18, 4, 30, '#5c4128') + bx(62, 18, 4, 30, '#5c4128') + pa('M-2 22L10 2H66L74 22Z', '#8a6846') + pa('M6 19L14 5H60L66 19Z', '#f0e4c6') + li('M20 15q8-9 17-5t18-1', '#7d8fa0', 1.1) + ci(38, 11, 3, '#e0a860') + li('M10 16.6h12M46 7h8', '#a08e68', 0.8) + bx(-3, 21, 78, 3, '#6e4e30', 1);
  var OLDDOOR = bx(-5, -5, 58, 97, '#46545a', 4) + bx(0, 0, 48, 92, '#8b999f', 2) + li('M4 4H44V88H4Z', '#76858b', 1.4) + li('M6 16q14 4 22-2M10 70q10 6 30 1M8 30l6 9M36 62l5 9', '#9faeb4', 1.4) + bx(7, 10, 34, 8, '#a3b1b6', 1) + tx(24, 16.4, 6, '#46545a', 'CAPTAIN') + dots([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return [8 + (i % 5) * 8, 62 + Math.floor(i / 5) * 8]; }), '#59676d', 4) + dots([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return [8 + (i % 5) * 8, 62 + Math.floor(i / 5) * 8]; }), '#a5b8bf', 2.4);
  var LITSTUDS = dots([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return [8 + (i % 5) * 8, 62 + Math.floor(i / 5) * 8]; }), '#ffd98a', 3.4) + dots([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return [8 + (i % 5) * 8, 62 + Math.floor(i / 5) * 8]; }), '#ffd98a', 7, 'opacity=".3" class="kps-fire"');
  var AJAR = bx(-5, -5, 58, 97, '#46545a', 4) + bx(0, 0, 48, 92, '#f0c27a') + pa('M0 60H48V92H0Z', '#b98350') + bx(22, 34, 22, 26, '#7a5a3c') + bx(28, 26, 7, 9, '#5f9a6a', 2) + pa('M0 0L14 7V98L0 92Z', '#76858b') + ci(11, 50, 1.8, '#cda650');
  var SLOT = bx(-1, -1, 30, 12, '#7d6230', 1.4) + bx(0, 0, 28, 10, '#dcb965', 1.4) + bx(4, 3, 20, 3.4, '#2a2218', 1) + li('M8 8h12', '#8a6a24', 0.8);

  // ---- the captain's cabin
  var NAMES = (function () { var s = bx(-2, -2, 134, 126, '#4a3320') + bx(0, 0, 130, 122, '#efe3c8'), r = dice(13), d = '', i, j; for (j = 0; j < 23; j++) for (i = 0; i < 6; i++) { var x = 5 + i * 21, w = 11 + r() * 6, g = 3 + r() * 5; d += 'M' + n1(x) + ' ' + n1(4 + j * 5.1) + 'h' + n1(g) + 'm2.4 0h' + n1(w - g - 2.4); } return s + li(d, '#4a4438', 1.5); }());
  var SOLDESK = el(66, 45, 68, 4, '#000', 'opacity=".22"') + bx(-3, 0, 138, 5, '#a0703f', 1.4) + bx(0, 5, 132, 8, '#7d5530') + bx(0, 5, 40, 40, '#7d5530') + bx(92, 5, 40, 40, '#7d5530') + [0, 92].map(function (x) { return many(3, function (i) { return bx(x + 4, 9 + i * 12, 32, 9.6, '#8d6238', 1) + ci(x + 20, 14 + i * 12, 1.4, '#e0bd66'); }); }).join('');
  var ROOFKEY = bx(0, 15, 62, 3, '#5c3d20', 1) + bx(2, 11, 18, 5, '#dcb965', 1) + li('M11 11V4', '#8a6a24', 2) + ci(11, 2.6, 3.4, 'none', 'stroke="#8a6a24" stroke-width="1.8"') + ci(31, 8, 8, '#7d6230') + ci(31, 8, 6.4, '#fbf6e6') + li('M31 8V3.4M31 8h3', '#2b241c', 1) + li('M31 8l3.6 3.6', '#d0453c', 0.9) + bx(43, 1, 18, 15, '#59656a', 2) + bx(45, 3, 14, 10, '#101a1c', 1) + bx(46, 14, 12, 2.4, '#f6ecd0');
  var EMPTYKEY = ROOFKEY.replace('M11 11V4', 'M11 13v0').replace('r="3.4" fill="none"', 'r="0" fill="none"');
  var CUPS = [0, 19].map(function (x) { return el(x + 7, 10.6, 8, 1.8, '#e3e9ea') + pa('M' + (x + 2) + ' 2.4h10q0 7-5 7t-5-7z', '#fbfcfb') + li('M' + (x + 12) + ' 3.6q3.6 .4 0 3.6', '#fbfcfb', 1.3) + li('M' + (x + 2.6) + ' 4.4h8.8', '#7fa3c4', 1); }).join('') + el(7, 2.6, 4.6, 1, '#8a5a34') + li('M23 4l2 4', '#b7b0a2', 0.6);
  var YEARS = bx(0, 20, 112, 4, '#5c3d20', 1) + many(22, function (i) { return bx(1.4 + i * 5, 3 + (i * 7 % 4), 4.4, 17 - (i * 7 % 4), ['#33507a', '#3f5f8a', '#2b4468'][i % 3], 0.4) + bx(2.2 + i * 5, 8, 2.8, 4, '#f3e6c0'); });
  var SILL = bx(-3, -3, 44, 40, '#5c3d20', 1) + bx(0, 0, 38, 34, '#0a0f22') + stars(38, 34, 26, 91) + li('M19 0V34M0 17H38', '#5c3d20', 1.8) + bx(-6, 37, 50, 5, '#a0703f', 1);

  var rooms = {
    // the poster: the garden under glass, with one petal of the roof open, and a light standing by an empty chair
    cover: {
      wall: '#070b18', paper: 'none', floor: 'none', floorc: '#0b1226', y: 170, skirt: '#0b1226', night: 0.001, glow: [[159, 126, 66, '#9ff0cf'], [214, 126, 60, '#ffe2b0']],
      put: [
        ['svg', 0, 0, 360, 200, { svg: bx(-360, -200, 1080, 600, '#070b18') + at(-180, -100, stars(720, 400, 420, 7)) + pa('M-200 210Q80 60 560 -30L560 30Q120 100 -200 260Z', '#6f82c0', 'opacity=".10"') +
          // the hull below and the dome on it
          pa('M-360 200V186Q40 150 180 150T720 186V400H-360Z', '#1d2b36') + li('M-360 186Q40 150 180 150T720 186', '#5d7382', 2) + li('M-360 199Q40 168 180 168T720 199', '#33475340', 1.2) + dots(many(23, function () { return '.'; }).split('').map(function (q, i) { var x = 4 + i * 16; return [x, 178 + Math.pow((x - 180) / 180, 2) * 7]; }), '#ffd98a', 2.6, 'opacity=".9"') + dots(many(23, function () { return '.'; }).split('').map(function (q, i) { var x = 12 + i * 16; return [x, 188 + Math.pow((x - 180) / 180, 2) * 7]; }).filter(function (q, i) { return i % 3; }), '#ffd98a', 2.2, 'opacity=".55"') + el(180, 152, 104, 13, '#2c3f4b') +
          pa('M80 150Q76 40 180 30Q284 40 280 150Z', '#16324a', 'opacity=".92"') + el(180, 150, 100, 11, '#dfeaf1') + el(180, 148, 88, 8, '#f6fafc') +
          at(119, 24, '<g transform="scale(.94)">' + ICETREE + '</g>') +
          at(196, 98, '<g transform="scale(.74)">' + el(26, 67, 28, 3.6, '#5d7a8c', 'opacity=".4"') + pa('M4 58V24Q4 0 26 0T48 24V58Z', '#b98d52') + pa('M9 40V25Q9 6 26 6T43 25V40Z', '#8f6936') + li('M6 14L46 34M4 26L44 46M14 4L48 22M46 14L6 34M48 26L8 46M38 4L4 22', '#d2a96c', 1.1) + bx(4, 40, 44, 9, '#c49a62', 3) + bx(1, 34, 7, 30, '#a87c44', 3) + bx(44, 34, 7, 30, '#a87c44', 3) + pa('M26 34L46 38L52 58L34 60Z', '#a3a9ad') + '</g>') +
          // the ribs, the seven petals, and the eighth, open, with the air going out of it
          li('M180 30Q112 60 80 150M180 30Q140 66 124 156M180 30Q180 90 180 160M180 30Q220 66 236 156M80 150Q180 172 280 150M102 86Q180 104 246 92', '#9dbccb', 1.6, 'opacity=".75"') + li('M180 30Q90 34 80 150', '#c5dde8', 2.6) + li('M280 150Q283 108 262 74', '#c5dde8', 2.6) + pa('M180 30Q236 18 268 -14Q288 26 262 74Q236 40 180 30Z', '#a9cfe0', 'opacity=".34"') + li('M180 30Q236 18 268 -14Q288 26 262 74', '#c5dde8', 2) +
          li('M232 50Q262 40 300 6M240 56Q282 52 330 30M246 64Q290 66 352 62M226 44Q246 24 270 -16', '#e9f6fb', 1.6, 'opacity=".5"') + dots((function () { var r = dice(5), a = [], i; for (i = 0; i < 90; i++) { var t = r(); a.push([236 + t * 130 + r() * 10, 54 - t * 40 + (r() - 0.5) * (20 + t * 90)]); } return a; }()), '#ffffff', 1.3, 'opacity=".85"') }],
        ['svg', 146, 98, 26, 54, { svg: '<g transform="scale(.64)">' + Scene.figure({ c: '#a5ecd0', build: 'slim', cut: 'short', hair: '#63bd9a', legs: '#8fdcbd', pose: 'behind', skin: '#dcfff2' }) + '</g>' }]
      ],
      ways: {}, stand: [[110, 176]]
    },

    // round and white, the size of a bedroom: your cradle, an empty chair, and a gauge with its light on
    wake: {
      wall: '#dfe8e6', paper: 'none', floor: 'none', floorc: '#a9b8b8', y: 140, skirt: '#90a3a3', night: 0.26, nightc: '#14222b', back: ROUND,
      dim: [['', 0.26], ['ch>=1', 0.16]],
      glow: [[46, 26, 70, '#ffd98a'], [254, 74, 96, '#f4fffb'], [111, 62, 44, '#e8f6ff', '!solved:tune'], [180, 170, 120, '#f4fffb'], pool('wake', 158)],
      put: [
        rail(), ['svg', 0, 140, 360, 60, { svg: RINGS }],
        ['hatch', 24, 60, 44, 80, { c: '#c3cfcd', if: '!solved:air' }], ['hatch', 24, 60, 44, 80, { c: '#c3cfcd', open: 1, if: 'solved:air' }],
        ['svg', 29, 10, 34, 44, { id: 'gauge', svg: GAUGE }],
        ['svg', 96, 40, 36, 48, { id: 'speaker', svg: SPEAKER }],
        ['svg', 196, 62, 148, 80, { id: 'wcradle', svg: WCRADLE }],
        ['chair', 148, 92, 32, 52, { id: 'chair', c: '#a5815a', c2: '#c49e74', if: 'ch=0' }], ['chair', 98, 94, 28, 48, { id: 'chair', c: '#a5815a', c2: '#c49e74', if: 'ch>=1' }],
        ['scales', 150, 134, 28, 22, { id: 'balance' }], lamp('wake', 158)
      ],
      ways: { w: [46, 118] }, stand: [[84, 188], [246, 188]],
      at: { blanket: [162, 110], card: [177, 122], flask: [138, 142] }
    },

    // four thousand small green lamps going up into the dark; seven cradles in front, and the captain's on its steps
    hall: {
      wall: '#1b282e', paper: 'none', floor: 'grate', floorc: '#4a5b62', y: 140, skirt: '#2a3a41', night: 0.42, nightc: '#060d14',
      dim: [['', 0.42], ['ch>=5', 0.3]],
      glow: [[180, 70, 100, '#e9dca8'], [283, 34, 44, '#ffc061'], [70, 160, 84, '#bfe0ea'], [284, 124, 80, '#bfe6d8'], [334, 100, 50, '#e9dca8'], pool('hall', 108)],
      put: [
        ['svg', 0, 0, 360, 66, { id: 'tiers', svg: TIERS }], rail(68),
        ['svg', 118, 47, 22, 17, { id: 'catcradle', svg: CATC }],
        ['svg', 252, 18, 62, 36, { id: 'warmth', svg: WARM }]
      ].concat([0, 1, 2, 3, 4].map(function (j) { return ['svg', 252, 18, 62, 36, { if: j ? '!count:up>=' + (5 - j) : '', svg: warmRow(j) }]; })).concat([
        ['hatch', 318, 72, 32, 68, { open: 1 }],
        // Five, Six, Seven … Eight, Nine, and the gap where yours was
        ['svg', 18, 146, 96, 8, { id: 'frontrow', svg: bx(0, 0, 96, 6, '#6e7c81', 1) + [8, 40, 72].map(function (x) { return bx(x, 1, 18, 4, '#dcb965', 0.6); }).join('') }],
        ['svg', 246, 146, 66, 8, { svg: bx(0, 0, 66, 6, '#6e7c81', 1) + [8, 40].map(function (x) { return bx(x, 1, 18, 4, '#dcb965', 0.6); }).join('') }],
        ['pod', 20, 82, 28, 64, { id: 'frontrow', suit: '#d98a4e', if: 'ch<=2' }], ['pod', 52, 82, 28, 64, { id: 'frontrow', suit: '#f3f3ee', if: 'ch<=2' }], ['pod', 84, 82, 28, 64, { id: 'frontrow', suit: '#6e5338', if: 'ch<=2' }], ['pod', 248, 82, 28, 64, { suit: '#5b7f4a', if: 'ch<=2' }],
        ['pod', 20, 82, 28, 64, { id: 'five', suit: '#d98a4e', if: 'ch>=3 !up_bexley' }], ['pod', 20, 82, 28, 64, { open: 1, light: '#4b5f58', if: 'up_bexley' }],
        ['pod', 52, 82, 28, 64, { id: 'six', suit: '#f3f3ee', if: 'ch>=3 !up_imogen' }], ['pod', 52, 82, 28, 64, { open: 1, light: '#4b5f58', if: 'up_imogen' }],
        ['pod', 84, 82, 28, 64, { id: 'seven', suit: '#6e5338', if: 'ch>=3 !up_caspian' }], ['pod', 84, 82, 28, 64, { open: 1, light: '#4b5f58', if: 'up_caspian' }],
        ['pod', 248, 82, 28, 64, { id: 'eight', suit: '#5b7f4a', if: 'ch>=3 !up_lettie' }], ['pod', 248, 82, 28, 64, { open: 1, light: '#4b5f58', if: 'up_lettie' }],
        ['pod', 280, 82, 28, 64, { id: 'nine', empty: 1, light: '#ffc061' }],
        ['svg', 148, 50, 64, 99, { id: 'glass', svg: GLASS, if: '!one_open' }], ['svg', 148, 50, 64, 99, { id: 'glass', svg: GLASS_OPEN, if: 'one_open' }],
        ['svg', 22, 152, 88, 44, { id: 'bench', svg: BENCH }],
        ['svg', 236, 148, 30, 36, { id: 'visitors', svg: LECTERN }], lamp('hall', 108, 68)
      ]),
      ways: { n: [334, 108], w: [12, 116], e: [348, 172] }, stand: [[142, 190], [196, 192], [300, 188]]
    },

    // white tile, two beds ironed flat, and a skeleton in a paper crown
    infirmary: {
      wall: '#e4eeec', paper: 'tile', floor: 'tile', floorc: '#c9d8d6', y: 136, skirt: '#a9bab8', night: 0.16, nightc: '#1a2e35',
      glow: [[90, 60, 90, '#ffffff'], [250, 60, 90, '#ffffff'], pool('infirmary', 90)],
      put: [
        rail(), ['svg', 34, 26, 34, 52, { svg: EYES }], ['sconce', 132, 34, 14, 22, { c: '#fdf6dc' }],
        ['bed', 10, 92, 76, 48, { id: 'beds', c: '#b7c3c6', c2: '#f7f7f1' }], ['bed', 92, 92, 76, 48, { id: 'beds', c: '#b7c3c6', c2: '#f7f7f1' }],
        ['svg', 196, 42, 30, 94, { id: 'skeleton', svg: BONES, if: '!here:imogen' }], ['svg', 196, 42, 30, 94, { id: 'skeleton', svg: BONES, mirror: 1, k: 0.75, if: 'here:imogen' }],
        ['cabinet', 230, 62, 48, 78, { id: 'cabinet', glass: 1, c: '#e9e4d2' }], ['svg', 236, 44, 36, 18, { svg: HAMPER }],
        ['svg', 284, 30, 38, 52, { id: 'sheet', svg: SHEET }], ['sink', 286, 100, 28, 38],
        ['hatch', 326, 60, 32, 76, { open: 1 }],
        ['svg', 164, 126, 30, 48, { id: 'medlog', svg: LOGSTAND }], lamp('infirmary', 90)
      ],
      ways: { e: [342, 112] }, stand: [[66, 188], [240, 188]], who: { imogen: [132, 184] }, at: { drkey: [262, 96] }
    },

    // a corridor wide enough for a street, which is what it was
    spine: {
      wall: '#8b9fa4', paper: 'none', floor: 'none', floorc: '#6a5c4c', y: 132, skirt: '#6a5c4c', night: 0.38, nightc: '#0b1722',
      dim: [['', 0.38], ['ch>=5', 0.06]],
      glow: [[180, 30, 110, '#fff0c4'], [180, 78, 46, '#dfe8ff'], [300, 40, 34, '#ff8a7a', 'ch<=4'], [58, 130, 60, '#ffcf8a', 'ch>=1'], pool('spine', 150)],
      put: [
        ['svg', 0, 0, 360, 200, { svg: STREET }], ['svg', 0, 0, 360, 200, { svg: GALLEYDOOR }], ['svg', 0, 0, 360, 200, { svg: LOCKDOOR }],
        ['fill', -360, 3, 1080, 2.6, { c: BRASS }],
        own(2, 72, 44, 126, MYDOOR, { id: 'doorbells' }),
        ['svg', 322, 66, 34, 58, { id: 'notices', svg: PINNED }],
        ['svg', 290, 24, 26, 30, { id: 'camera', svg: CAMERA }],
        ['svg', 47, 30, 24, 24, { id: 'cornermirror', svg: BULGE }],
        ['fill', 224, 40, 24, 5, { c: '#1a2429' }], ['ladder', 227, 42, 17, 82],
        ['svg', 158, 138, 58, 20, { svg: HOLE_SHUT, if: 'ch<=1' }], ['svg', 158, 138, 58, 20, { svg: HOLE_OPEN, if: 'ch>=2' }],
        ['svg', 62, 126, 76, 52, { id: 'bicycle', svg: BIKE }], lamp('spine', 150, 3)
      ],
      ways: { n: [180, 82], s: [180, 192], w: [58, 112], e: [302, 132], u: [236, 72], d: [188, 150] }, stand: [[156, 186], [226, 188], [276, 188]]
    }
  };

  // ---- a few last things, for the rooms below
  var KEEPSHELF = bx(0, 28, 56, 3.4, '#5c3d20', 1) + bx(0, 60, 56, 3.4, '#5c3d20', 1) + bx(0, 0, 3, 64, '#6e4e30') + bx(53, 0, 3, 64, '#6e4e30') + [['#8c4f4a', 5, 22], ['#4f6b8c', 4, 19], ['#5d7a56', 6, 23], ['#b08d4e', 4, 20], ['#6b5478', 5, 24], ['#3f5a58', 4, 18], ['#a5684a', 5, 22]].reduce(function (a, q) { return [a[0] + bx(a[1], 28 - q[2], q[1], q[2], q[0], 0.4), a[1] + q[1] + 0.4]; }, ['', 4])[0] + bx(5, 38, 13, 22, '#efe6d0', 0.6) + bx(6.4, 39.4, 10.2, 15, '#b9ab8c') + dots([[8, 43], [11.4, 43], [14.8, 43], [8, 47.6], [11.4, 47.6], [14.8, 47.6]], '#6f6455', 2.4) + bx(21, 48, 9, 12, '#dfe9ea', 1.6, 'opacity=".8"') + li('M23 50l-1.6-8M25.6 50l.6-10M28 50l2.6-7', '#d6a24a', 1.3) + bx(33, 52, 13, 8, '#b5483f', 1) + bx(33, 51, 13, 2.6, '#d8c9a8', 1);
  var NARROW = bx(-360, -200, 1080, 212, '#6b4c30') + bx(-360, 9, 1080, 3, '#4a321d') + pa('M-360-200H42V136L0 182V200H-360Z', '#8e6b45') + pa('M720-200H318V136L360 182V200H720Z', '#8e6b45') + li('M42 12V136L0 182M318 12V136L360 182', '#5a3d25', 1.6) + li('M14 12V168M28 12V152M332 12V152M346 12V168', '#7a5a38', 1);
  var PLINTH = bx(4, 0, 48, 24, '#5c3f25', 1) + bx(0, 22, 56, 4, '#7d5a38', 1);
  var VAULT = pa('M-360-200H720V136H352Q356 26 262 9Q180-3 98 9Q4 26 8 136H-360Z', '#140b08') + li('M8 136Q4 26 98 9Q180-3 262 9Q356 26 352 136', '#5c3f25', 3);
  var BACKWALL = bx(-360, -200, 1080, 304, '#44564d') + li('M-360 12H720M-360 24H720', '#5d7067', 5) + bx(186, -200, 28, 304, '#394840') + ci(200, 0, 16, '#fff0c4', 'opacity=".5"');

  rooms.galley = {
    wall: '#94764f', paper: 'plank', dado: '#6e5236', dadoh: 34, floor: 'board', floorc: '#a88a62', y: 136, night: 0.36, nightc: '#1d1410',
    dim: [['', 0.36], ['gathered', 0.1]],
    glow: [[46, 112, 92, '#ffb060'], [112, 122, 70, '#ffb648', '!gathered'], [226, 46, 92, '#ffe2b0'], [200, 116, 150, '#ffe2a0', 'gathered'], pool('galley', 320)],
    put: [
      rail(), ['svg', 136, 20, 174, 48, { id: 'marks', svg: MARKS }], ['svg', 296, 34, 12, 14, { svg: TENTH, if: 'ch>=2' }], ['svg', 302, 24, 8, 8, { svg: sunGold(4, 4, 1.8), if: 'ch>=3' }],
      ['door', 86, 54, 38, 82, { c: '#6b4a30' }],
      ['stove', 18, 92, 48, 48, { id: 'stove', c: '#343b3e' }], ['svg', 28, 77, 28, 17, { svg: KETTLE }], ['svg', 34, 54, 16, 16, { svg: PUFF, if: 'gathered' }], ['svg', 32, 60, 12, 9, { svg: STOVENOTE }],
      ['hatch', 324, 58, 32, 78, { open: 1 }],
      ['svg', 74, 134, 264, 60, { id: 'gtable', svg: TABLE }],
      ['svg', 92, 130, 58, 14, { id: 'bowls', svg: BOWLS, if: 'ch<=2' }], ['svg', 156, 114, 50, 28, { id: 'recorder', svg: SPOOLS }],
      ['svg', 208, 130, 130, 14, { svg: cups([0, 27, 54, 81, 108]), if: 'gathered' }],
      ['svg', 44, 130, 28, 60, { id: 'watchplace', svg: HEADCHAIR, if: 'gathered' }], ['svg', 74, 132, 12, 12, { svg: cups([1]), if: 'gathered' }]
    ],
    ways: { n: [105, 98], e: [340, 102] }, stand: [[36, 190], [180, 194]],
    who: { osric: [114, 180, 135], bexley: [214, 182, 135], imogen: [240, 178, 135], caspian: [266, 180, 135], lettie: [292, 181, 135], ingrid: [317, 184, 135] },
    at: { chisel: [292, 62] }
  };

  // the smallest room on the ship, and the only one that looks lived in
  rooms.cabin = {
    wall: '#b08a5f', paper: 'plank', floor: 'board', floorc: '#8f6f4a', y: 136, night: 0.4, nightc: '#1d120b',
    glow: [[288, 40, 104, '#ffcf7a'], [160, 96, 90, '#ffdca0'], pool('cabin', 46)],
    put: [
      ['svg', 0, 0, 360, 200, { svg: NARROW }], rail(14),
      ['svg', 74, 66, 178, 56, { id: 'bunk', svg: BUNK }], ['svg', 74, 120, 178, 24, { id: 'drawer', svg: DEEP }],
      ['svg', 258, 46, 56, 64, { id: 'shelf', svg: KEEPSHELF }], ['sconce', 279, 20, 15, 24, { c: '#ffe3a4' }],
      ['svg', 214, 156, 68, 26, { id: 'footprint', svg: FROST, if: 'ch=3' }], lamp('cabin', 46, 14)
    ],
    ways: { s: [180, 192] }, stand: [[104, 188], [150, 190]], at: { letters: [226, 130], mirror: [306, 64], storybook: [290, 102] }
  };

  // iron, frost on one door, and forty trays of seedlings
  rooms.lock = {
    wall: '#6d7d84', paper: 'plate', floor: 'grate', floorc: '#58676d', y: 140, night: 0.26, nightc: '#0d1a22',
    glow: [[270, 74, 60, '#d4ecff'], [180, 168, 110, '#dff5d0'], [30, 90, 60, '#ffe6b0'], pool('lock', 112)],
    put: [
      rail(), ['hatch', 10, 60, 42, 80, { open: 1 }], ['svg', 62, 50, 50, 88, { id: 'suits', svg: HUNG }],
      ['svg', 128, 54, 48, 52, { id: 'gearcase', svg: ICED, if: '!thawed' }], ['svg', 128, 54, 48, 52, { id: 'gearcase', svg: IRONCASE, if: 'thawed !solved:roof' }], ['svg', 128, 54, 48, 52, { id: 'gearcase', svg: GEARED, if: 'solved:roof' }],
      ['svg', 190, 60, 44, 38, { svg: PANEL, if: 'ch=0' }], ['svg', 190, 60, 44, 38, { id: 'panel', svg: PANEL, if: 'ch>=1' }],
      ['porthole', 246, 48, 48, 48, { id: 'lwindow', view: THROUGH, c: '#7d8d94' }], ['svg', 280, 108, 16, 16, { svg: POINTER }],
      ['hatch', 306, 56, 46, 84, { lock: 1, if: '!solved:roof' }], ['svg', 306, 56, 46, 84, { svg: FUR, if: '!solved:roof' }], ['hatch', 306, 56, 46, 84, { open: 1, if: 'solved:roof' }],
      ['svg', 78, 146, 206, 50, { id: 'seedlings', svg: TRAYS, if: 'ch<=2|!up_lettie' }], ['svg', 78, 146, 206, 50, { svg: tray(8, 8, 56) + tray(0, 32, 62) + tray(72, 6, 56), if: 'ch>=3 up_lettie' }], lamp('lock', 112)
    ],
    ways: { w: [31, 114], e: [330, 114] }, stand: [[48, 192], [310, 192]]
  };

  // the garden: glass, and then black, and then eleven green points
  rooms.garden = {
    wall: '#0d1629', paper: 'none', floor: 'none', floorc: '#39413f', y: 138, skirt: '#39413f', night: 0.12, nightc: '#0a1424',
    dim: [['', 0.12], ['ch>=3', 0.24], ['ch>=5', 0.42]],
    glow: [[200, 80, 130, '#e8f6ff', 'ch<=2'], [200, 100, 120, '#cfe6ea', 'ch>=3 ch<=4'], [262, 150, 84, '#ffcf6b', 'ch>=5'], [96, 60, 80, '#cfe6ff', 'ch>=5'], pool('garden', 296)],
    put: [
      ['svg', 0, 0, 360, 140, { svg: DOME }], ['svg', 0, 132, 360, 68, { svg: ICEFLOOR, if: 'ch<=2' }], ['svg', 0, 132, 360, 68, { svg: MUDFLOOR, if: 'ch>=3' }], rail(),
      ['svg', 10, 60, 40, 84, { id: 'gdoor', svg: BARRED }],
      ['svg', 86, 92, 74, 54, { svg: vines('#e4503e', '#ffe1da', '#d4e6ee'), if: 'ch<=2' }], ['svg', 86, 92, 74, 54, { svg: vines('#2b1f1b', '#5b4238', '#2a2419'), if: 'ch>=3' }],
      ['svg', 134, 12, 124, 130, { id: 'tree', svg: ICETREE, if: 'ch<=2' }], ['svg', 134, 12, 124, 130, { id: 'tree', svg: OLDTREE, if: 'ch>=3' }], ['svg', 134, 12, 124, 130, { svg: BUDS, if: 'ch>=5' }],
      ['svg', 233, 0, 10, 158, { id: 'mast', svg: li('M5 0V152', '#dbe5ea', 2.2) + li('M5.8 0V152', '#7d8d94', 0.8) + bx(1, 118, 8, 12, '#3f4c52', 3) + li('M2 121h6M2 124h6M2 127h6', '#a9b8bf', 0.7) }],
      ['svg', 54, 84, 30, 68, { id: 'mirrors', svg: SUNGLASS }], ['svg', 306, 82, 30, 68, { id: 'mirrors', svg: SUNGLASS, mirror: 1 }],
      ['svg', 268, 104, 36, 46, { id: 'hive', svg: HIVE }], ['svg', 268, 104, 36, 46, { svg: BEES, if: 'ch>=3' }],
      ['svg', 338, 64, 20, 86, { id: 'siren', svg: SIREN }],
      ['svg', 212, 96, 52, 68, { id: 'body', svg: CHAIRED.cold, if: 'ch<=2 !covered' }], ['svg', 212, 96, 52, 68, { id: 'body', svg: CHAIRED.warm, if: 'ch<=2 covered' }], ['svg', 212, 96, 52, 68, { id: 'body', svg: CHAIRED.thaw, if: 'ch>=3 !up_lettie' }], ['svg', 212, 96, 52, 68, { id: 'body', svg: CHAIRED.hers, if: 'ch>=3 up_lettie' }],
      ['svg', 44, 174, 130, 18, { id: 'stones', svg: STONES }], ['svg', 266, 150, 14, 18, { svg: NIGHTCANDLE, if: 'ch>=5' }], lamp('garden', 296)
    ],
    ways: { w: [30, 126] }, stand: [[190, 196], [300, 194]], who: { lettie: [112, 172] }, at: { watch: [262, 148], page: [210, 142] }
  };

  // thirty small desks, and a hundred and twenty years of the captain in crayon
  rooms.school = {
    wall: '#dfcf9f', paper: 'none', dado: '#b08a55', dadoh: 26, floor: 'board', floorc: '#c39d68', y: 136, night: 0.14, nightc: '#2a2036',
    glow: [[180, 70, 170, '#fff3cf'], pool('school', 262)],
    put: [
      rail(), ['svg', 12, 42, 124, 72, { id: 'pictures', svg: CRAYONS }], ['svg', 150, 42, 98, 68, { id: 'rhyme', svg: LAMPWALL }],
      ['svg', 262, 64, 58, 22, { id: 'dustsquare', svg: DUSTY }], ['svg', 262, 100, 60, 36, { svg: bx(0, 0, 60, 36, '#8a6846', 1) + bx(2, 3, 27, 30, '#a07a4e', 1) + bx(31, 3, 27, 30, '#a07a4e', 1) + dots([[26, 18], [34, 18]], '#e0bd66', 2.4) }],
      ['svg', 0, 8, 360, 34, { id: 'boats', svg: FLEET }],
      ['table', 162, 112, 78, 34, { c: '#8a6846' }], ['svg', 176, 99, 50, 15, { id: 'glock', svg: GLOCK }],
      ['down', 304, 152, 48, 28], ['svg', 306, 134, 44, 30, { svg: li('M8 0V30M36 0V30M8 8H36M8 18H36', '#6e4e30', 3) }],
      ['svg', 18, 150, 256, 38, { svg: DESKS }], lamp('school', 262)
    ],
    ways: { d: [328, 168] }, stand: [[288, 190], [146, 194]]
  };

  // two rows of fans, each as tall as a door, going away down the plant like pews
  rooms.air = {
    wall: '#44564d', paper: 'none', floor: 'none', floorc: '#5d6a63', y: 132, skirt: '#4c5852', night: 0.3, nightc: '#0b1a16',
    glow: [[200, 30, 80, '#fff0c4'], [142, 28, 60, '#e6f4e8'], [84, 100, 70, '#e6f4d8'], [300, 90, 80, '#eef4f4'], pool('air', 246)],
    put: [
      ['svg', 0, 0, 360, 200, { svg: BACKWALL + AISLE }], ['ladder', 192, 2, 16, 104, { c: '#a9b6ba' }], ['svg', 0, 0, 360, 200, { svg: FANS }], rail(),
      ['svg', 92, 14, 84, 26, { id: 'meters', svg: DIALS }],
      ['arch', 6, 96, 32, 52, { c: '#5d7067', c2: '#2a1711' }],
      ['svg', 46, 56, 62, 98, { svg: drum(62, 98) }], ['svg', 57, 84, 40, 38, { id: 'sums', svg: CHALK }],
      ['svg', 268, 30, 46, 124, { id: 'fanthirty', svg: FAN30 }],
      ['hatch', 326, 66, 32, 84, { open: 1 }], lamp('air', 246)
    ],
    ways: { u: [200, 54], w: [22, 122], e: [342, 116] }, stand: [[200, 188], [150, 190]], at: { maintlog: [118, 146] }
  };

  // a tool for everything, and a painted outline for every tool
  rooms.workshop = {
    wall: '#a9b8b0', paper: 'plate', floor: 'stone', floorc: '#8f8778', y: 138, night: 0.24, nightc: '#1c1a1c',
    glow: [[210, 60, 110, '#fff0c8'], [322, 70, 60, '#ffe2a0'], [92, 92, 70, '#ff9a4a', 'up_bexley'], pool('workshop', 108)],
    put: [
      rail(), ['hatch', 8, 60, 38, 78, { open: 1 }],
      ['svg', 60, 74, 60, 66, { id: 'forge', svg: FORGE }], ['svg', 60, 74, 60, 66, { svg: COALS, if: '!up_bexley' }], ['svg', 60, 74, 60, 66, { svg: EMBERS, if: 'up_bexley' }], ['svg', 58, 46, 64, 15, { svg: TINS }],
      ['svg', 78, 76, 28, 17, { svg: KETTLE, if: 'up_bexley' }], ['svg', 84, 62, 16, 12, { svg: STEAM, if: 'up_bexley' }],
      ['svg', 134, 24, 152, 52, { id: 'tools', svg: WALLTOOLS }], ['workbench', 132, 92, 146, 48, { c: '#a88257' }], ['box', 236, 80, 26, 12, { c: '#59707a' }],
      ['svg', 288, 60, 70, 84, { id: 'viewer', svg: VIEWER }], ['stool', 292, 142, 24, 28, { c: '#59656a', c2: '#8a5f3a' }],
      ['svg', 172, 158, 90, 30, { svg: INPIECES, if: 'up_bexley' }], lamp('workshop', 108)
    ],
    ways: { w: [27, 114] }, stand: [[100, 188], [240, 192]], who: { bexley: [156, 182] }, at: { notebook: [206, 86] }
  };

  // low and dark and warm: a thread for every day of ninety years
  rooms.core = {
    wall: '#20130f', paper: 'none', floor: 'stone', floorc: '#45302a', y: 138, skirt: '#2c1d17', night: 0.3, nightc: '#0d0605',
    glow: [[180, 84, 104, '#ffc070'], [282, 60, 64, '#fff0d8'], [70, 70, 70, '#ffb860'], [342, 118, 40, '#dff0e0'], pool('core', 118)],
    put: [
      ['svg', 0, 0, 360, 140, { svg: FARDAYS + VAULT }], ['arch', 322, 88, 32, 50, { c: '#7d6230', c2: '#44564d' }], rail(),
      ['svg', 0, 0, 360, 130, { svg: at(20, 8, threads(0, 104, 12, 0, 92, '#eab868', '#a5dcc4', 77)) + at(214, 8, threads(0, 34, 11, 0, 66, '#eab868', '#a5dcc4', 31)) }],
      ['svg', 152, 116, 56, 26, { svg: PLINTH }],
      ['svg', 151, 42, 58, 68, { id: 'cut', svg: CASE, if: '!remembers' }], ['svg', 151, 42, 58, 68, { id: 'cut', svg: WHOLE, if: 'remembers' }],
      ['svg', 160, 119, 40, 12, { id: 'plate', svg: LABEL }], ['svg', 250, 32, 72, 56, { id: 'chimes', svg: TUBES }],
      ['svg', 164, 160, 32, 26, { id: 'stool', svg: LOWSEAT }], lamp('core', 118)
    ],
    ways: { e: [338, 116] }, stand: [[112, 190], [250, 188]]
  };

  // no wall at all, only where you're going; and beside it a door that nobody has used in years
  rooms.bow = {
    wall: '#56666d', paper: 'plate', floor: 'grate', floorc: '#5f6f76', y: 136, skirt: '#3f4c52', night: 0.34, nightc: '#070d1c',
    glow: [[118, 62, 130, '#dfe8ff'], [314, 60, 50, '#c9dbe6'], [314, 100, 84, '#ffcf7a', 'solved:door'], [314, 112, 44, '#ffd98a', 'posted !solved:door'], [196, 130, 50, '#ffe6b0'], pool('bow', 252)],
    put: [
      ['svg', 0, 0, 250, 134, { id: 'bwindow', svg: SKY }], rail(),
      ['svg', 290, 46, 48, 92, { id: 'capdoor', svg: OLDDOOR, if: '!solved:door' }], ['svg', 290, 46, 48, 92, { svg: LITSTUDS, if: 'posted !solved:door' }], ['svg', 290, 46, 48, 92, { id: 'capdoor', svg: AJAR, if: 'solved:door' }],
      ['svg', 300, 82, 28, 10, { id: 'slot', svg: SLOT, if: '!solved:door' }], ['svg', 291, 88, 12, 9, { id: 'slot', svg: pa('M0 0L12 4V9L0 6Z', '#dcb965') + li('M2 3l8 2.6', '#2a2218', 1.4), if: 'solved:door' }],
      ['svg', 24, 72, 76, 92, { id: 'telescope', svg: SCOPE }], ['stool', 104, 142, 32, 30, { c: '#5c4128', c2: '#8a6846' }], ['svg', 104, 128, 32, 16, { id: 'telebook', svg: CHAINED }],
      ['svg', 160, 116, 72, 50, { id: 'charts', svg: CHARTS }], ['armchair', 242, 120, 40, 44, { c: '#7d6250' }], lamp('bow', 252)
    ],
    ways: { s: [180, 192], n: [316, 122] }, stand: [[144, 192], [208, 192]], who: { caspian: [262, 184] }
  };

  // plain, tidy and warm, with one wall that is all names
  rooms.captain = {
    wall: '#9a7750', paper: 'panel', dado: '#6e4e30', dadoh: 28, floor: 'board', floorc: '#7d5c3c', y: 138, night: 0.34, nightc: '#1a1009',
    glow: [[262, 78, 112, '#ffe2a0'], [170, 90, 90, '#ffdca0'], [74, 70, 70, '#ffe8c0']],
    put: [
      ['svg', 10, 10, 130, 122, { id: 'names', svg: NAMES }], ['svg', 154, 30, 112, 24, { id: 'notebooks', svg: YEARS }],
      ['svg', 298, 34, 38, 34, { svg: SILL }], ['bed', 286, 92, 78, 48, { c: '#7d5a38', c2: '#3a5580' }],
      ['svg', 146, 94, 132, 46, { id: 'capkey', svg: SOLDESK }], ['svg', 152, 78, 62, 18, { id: 'capkey', svg: ROOFKEY, if: '!held:ventkey' }], ['svg', 152, 78, 62, 18, { id: 'capkey', svg: EMPTYKEY, if: 'held:ventkey' }],
      ['svg', 216, 83, 34, 13, { id: 'twocups', svg: CUPS }], ['lamp', 252, 62, 24, 33, { id: 'desklamp', c: '#6fae7c' }],
      ['chair', 172, 116, 24, 46, { c: '#6e4e30', c2: '#3a5580' }], ['rug', 120, 156, 140, 26, { c: '#5a4a6a' }]
    ],
    ways: { s: [180, 194] }, stand: [[96, 188], [150, 192]], who: { ingrid: [226, 184] }, at: { jar: [317, 64] }
  };

  // ------------------------------------------------------------------ the people
  // bare feet, for the two who never wear shoes: drawn over the figure's own, from its right hand
  function barefoot(x, skin) { return '<g fill="' + skin + '">' + '<rect x="' + (x - 15.4) + '" y="28.6" width="6.6" height="4.4" rx="2" fill="' + skin + '"/><rect x="' + (x - 8.4) + '" y="28.6" width="6.6" height="4.4" rx="2" fill="' + skin + '"/></g>'; }
  var people = {
    juniper: { c: '#8fdcbd', build: 'slim', cut: 'short', hair: '#55b28e', legs: '#7ccfae', skin: '#cdf7e6', collar: '#bdf0dc', hold: '<g class="kps-fire">' + [28, 25, 22, 19, 16, 13].map(function (r) { return '<ellipse cx="-8.8" cy="-8" rx="' + r + '" ry="' + (r + 25) + '" fill="#cffbe8" opacity=".075"/>'; }).join('') + '</g>' + barefoot(0, '#cdf7e6') + '<g transform="translate(-1.6 -36)"><path d="M0 2Q3-2 2.4-8" stroke="#3f8f66" stroke-width="1.2" fill="none"/><path d="M2.6-4l2.6-1M2.4-7l-2-1.6M2.4-8l1.4-2.4" stroke="#3f8f66" stroke-width="1" fill="none"/><circle cx="5.4" cy="-5" r="1.2" fill="#4a64a8"/><circle cx="4.6" cy="-1.6" r="1.2" fill="#4a64a8"/><circle cx="1" cy="-10" r="1.2" fill="#4a64a8"/></g>' },
    osric: { glow: '#ffbe5c', c: '#2f4a78', build: 'stout', hair: '#a8aaa8', beard: 'full', beardc: '#b9bab6', shirt: '#efe6d0', specs: 1, legs: '#4b5058', pose: 'down' },
    bexley: { c: '#dd8440', c2: '#b8662a', build: 'stout', hair: '#1f1b1a', cut: 'bob', legs: '#cf7836', skin: '#e6b98c', belt: 1, buttons: 1, pose: 'folded', stern: 1 },
    imogen: { c: '#f4f4ef', coat: 1, vest: '#9da4a9', shirt: '#ffffff', build: 'slim', hair: '#2f2d31', cut: 'bun', legs: '#4a525a', skin: '#efcda6', pose: 'folded', stern: 1 },
    caspian: { c: '#6b4c33', coat: 0, shirt: '#e6ddc8', collar: '#4a3322', build: 'slim', hair: '#241d1b', cut: 'braid', legs: '#3b4a5c', skin: '#d0a070', patch: '#f0b84a', beard: 'goatee', beardc: '#6a5140', pose: 'hips' },
    lettie: { c: '#8a5a72', apron: '#c9b183', build: 'stout', hair: '#4a4440', cut: 'curly', hat: 'scarf', hatc: '#3f8f5c', legs: '#4f5b3c', skin: '#6b442c', pose: 'hips' },
    ingrid: { c: '#223457', buttons: 2, build: 'slim', hair: '#f1f1ed', cut: 'short', legs: '#223457', skin: '#f0cfae', collar: '#1a2844', pose: 'down', hold: barefoot(0, '#f0cfae') + '<circle cx="-.4" cy="-4.4" r="1.7" fill="#e6bf55"/><circle cx="-17.4" cy="-4.4" r="1.7" fill="#e6bf55"/>' }
  };

  Scene.add('longquiet', rooms, people);
})(typeof window !== 'undefined' ? window : globalThis);
