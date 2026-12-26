/* Art for "Midnight at the Meridian" (story id 'meridian').
 * Plain browser script, loaded after keepers-art.js and keepers-scene.js:
 *   __KeepersArt.add('meridian', { portraits: {…}, items: {…} })
 *   __KeepersScene.add('meridian', rooms, people)
 * Portraits on a 64 grid (stroke 1.6, four moods via kit.face), items on a 32 grid
 * (stroke 1.5), strokes in currentColor, one accent a picture. Rooms are 360 × 200 and
 * look north. The palette: burgundy, tarnished gilt and cream; lamplight indoors, snow blue
 * out of doors. The clocks in the pictures keep the evening's time. Node-safe. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  var Scene = root.__KeepersScene;
  if (!Scene && typeof require === 'function') { try { Scene = require('./keepers-scene.js'); } catch (e) { Scene = null; } }

  // one accent a person: the color they are remembered by
  var COL = {
    abel: '#b4566a', leonie: '#9fb2cc', lisle: '#cbb3df', thorne: '#d9b25a',
    bastien: '#3b3438', stroud: '#a9c7b9', ottilie: '#6fae86'
  };

  var portraits = {}, items = {};
  if (Art && Art.add) (function () {
    var k = Art.kit;
    var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, A = k.A, AC = k.AC, thin = k.thin;
    var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face, curlsD = k.curlsD;

    portraits = {
      // the elevator man: sixty-three, a cap a little to the left, a white mustache, two rows of brass
      abel: function (m) {
        return [
          A('M17.6 16.4Q32 4.4 47.4 13.6L45.6 20.4H19.4Z', COL.abel),
          P('M19.4 20.4H45.6', { sw: 1.4 }), thin('M20.4 17.6H45.4', 1),
          P('M18.6 21.2Q31 26.6 41.4 21.4', { sw: 1.7 }),
          C(33.4, 14.4, 1.8, { sw: 1 }),
          P(jaw(32, 22.4, 43, 9.4)), ears(32, 9.4, 27.6),
          thin('M22.6 23.4q-.6-1.4 0-2.4M41.4 23.4q.6-1.4 0-2.4', 1),
          face(m, { ey: 28.6, by: 25.4, my: 37.6, mw: 2.2, eyes: m === 'smile' ? undefined : 'tired' }),
          P('M25.4 35.6Q28.6 32.8 32 34.4Q35.4 32.8 38.6 35.6Q35.6 36.6 32 35.6Q28.4 36.6 25.4 35.6Z', { sw: 1.2 }),
          neck(32, 3.6, 42.4, 45.4),
          P('M26.6 45.4H37.4V49H26.6Z', { sw: 1.3 }),
          P('M8.6 64C9.4 54.6 15.4 50 26.6 48.4M55.4 64C54.6 54.6 48.6 50 37.4 48.4'),
          P('M32 49V64', { sw: 1 }),
          D(27.6, 53.4, 1.1), D(27.6, 58.6, 1.1), D(36.4, 53.4, 1.1), D(36.4, 58.6, 1.1),
          thin('M12.4 55.4q3 1.4 6 .6M51.6 55.4q-3 1.4-6 .6', 1)
        ].join('');
      },
      // the owner: sixty-one, very upright, gray hair in a knot, cream lace to the chin, a locket
      leonie: function (m) {
        return [
          P('M27.4 9.6a4.6 4.4 0 1 1 9.2 0', { sw: 1.4 }), thin('M28.6 8.4q3.4-2 6.8 0', 1),
          P('M22 26.4C20.4 18.4 25 12.4 32 12.4C39 12.4 43.6 18.4 42 26.4'),
          thin('M23.6 21.4Q27 15.6 32 15.4Q37 15.6 40.4 21.4', 1.1),
          thin('M32 12.6V15.6', 0.9),
          P(jaw(32, 23.6, 40.8, 8.6)), ears(32, 8.6, 27.4, 4.4),
          D(23.4, 33.4, 0.8), D(40.6, 33.4, 0.8),
          face(m, { ey: 28.4, by: 25, my: 36.4, mw: 2, eyes: 'lined', browTilt: 0.3 }),
          thin('M28.4 39.6q3.6 1 7.2 0', 0.8),
          P('M25.6 41.4Q32 44.6 38.4 41.4L39.4 48.4Q32 51.4 24.6 48.4Z'),
          thin('M25.6 44.4q1.6 1.6 3.2 0t3.2 0t3.2 0t3.2 0M25 47.2q1.8 1.6 3.6 0t3.6 0t3.6 0t3.6 0', 0.7),
          P('M9.6 64C10.4 55 15.6 50.4 24.6 48.4M54.4 64C53.6 55 48.4 50.4 39.4 48.4'),
          A('M24.6 48.4Q32 51.4 39.4 48.4L42 64H22Z', COL.leonie, { s: 'none' }),
          thin('M27.4 50.4Q32 57.4 36.6 50.4', 0.7),
          C(32, 58.6, 2.4, { sw: 1.3 }), D(32, 58.6, 0.7)
        ].join('');
      },
      // Miss Lisle: white curls with a ribbon in them, lilac all over, the brightest eyes in the house
      lisle: function (m) {
        return [
          P(curlsD(32, 25, 12.6, 13, 180, 360, 9, 1.6)),
          P('M19.4 26.6q-2.6 4.4.4 8.4M44.6 26.6q2.6 4.4-.4 8.4', { sw: 1.3 }),
          A('M39.4 13.4l-5.2-3.6v7.2ZM39.4 13.4l5.2-3.6v7.2Z', COL.lisle, { sw: 1.1 }), C(39.4, 13.4, 1.2, { sw: 1 }), P('M38.6 14.4l-1.4 4M40.2 14.4l1.6 3.8', { sw: 1 }),
          P(jaw(32, 23.4, 41.4, 9)), ears(32, 9, 28, 4.4),
          face(m, { ey: 29, by: 25.6, my: 37, mw: 2, eyes: m === 'smile' ? undefined : 'glance', cheer: true }),
          thin('M24.6 33.4q1.4 1.2 2.8 1M39.4 33.4q-1.4 1.2-2.8 1', 0.8),
          C(26.4, 34.6, 1.8, { f: 'currentColor', fo: '.12', s: 'none' }), C(37.6, 34.6, 1.8, { f: 'currentColor', fo: '.12', s: 'none' }),
          neck(32, 3.2, 41, 44.6),
          A('M9.4 64C10 55.4 14 50.4 21.4 47.4L32 54.6L42.6 47.4C50 50.4 54 55.4 54.6 64Z', COL.lisle),
          P('M21.4 47.4L32 54.6L42.6 47.4', { sw: 1.3 }),
          thin('M15.6 56.4l3 2.4l3-2.4l3 2.4M39.4 56.4l3 2.4l3-2.4l3 2.4', 0.8),
          P('M28.6 44.6q3.4 1.4 6.8 0', { sw: 1 })
        ].join('');
      },
      // the buyer: forty-five, built like a safe, hair oiled flat, a cigar he never lights
      thorne: function (m) {
        return [
          P('M19.4 24.4C18.6 14.4 24.4 9.4 32 9.4C39.6 9.4 45.4 14.4 44.6 24.4C42 18.4 37.4 16.4 32 16.4C27.6 16.4 22.6 17.6 19.4 24.4Z'),
          thin('M25 13.6Q32 11.4 39.6 14.6', 1),
          P('M19.4 22.4C19.4 30.4 20.4 38.6 25 42.4Q32 45.6 39 42.4C43.6 38.6 44.6 30.4 44.6 22.4'),
          ears(32, 12.6, 27.6, 5),
          face(m, { ey: 28.6, by: 25, my: 37.4, mw: 2.6, nose: 'round', browW: 1.7 }),
          P('M36.4 37.4L47.4 39.4L47 41.4L36 40.2Z', { sw: 1.1, f: 'currentColor', fo: '.35' }),
          thin('M45 39l-.3 2', 0.8),
          P('M27.4 43.6V47.4M36.6 43.6V47.4'),
          P('M5.6 64C6.6 53.6 13.4 48.6 27.4 47.4M58.4 64C57.4 53.6 50.6 48.6 36.6 47.4'),
          P('M27.4 47.4L32 54.4L36.6 47.4', { sw: 1.3 }),
          A('M23.4 49.4L32 58.4L40.6 49.4L41.6 64H22.4Z', COL.thorne, { s: 'none' }),
          P('M32 54.4V64', { sw: 1 }),
          P('M24.6 59.4Q30 62.6 38.6 58.4', { sw: 1.2, o: '.8' }), D(38.6, 58.4, 1.2)
        ].join('');
      },
      // the maître d': fifty-two, narrow, black hair by arrangement, a white tie, a head carried like a tray
      bastien: function (m) {
        return [
          A('M21.4 23.4C20.4 12.4 25.4 7.4 32 7.4C38.6 7.4 43.6 12.4 42.6 23.4C40.4 16.6 36 14.6 30.6 14.4C26.4 14.6 22.6 17.4 21.4 23.4Z', COL.bastien),
          thin('M30.6 8.4Q28.6 11.4 30.6 14.4', 0.9),
          P('M21.4 21.4C21.4 31.4 23.4 40.6 32 43.4C40.6 40.6 42.6 31.4 42.6 21.4'),
          ears(32, 10.6, 27, 4.6),
          face(m, { ey: 27.6, by: 24, my: 37, mw: 2, browTilt: 0.8, eyes: 'lined' }),
          P('M28.6 34.4Q32 33 35.4 34.4', { sw: 1.1 }),
          neck(32, 3.2, 42.6, 47),
          P('M26.6 46.4L32 49.4L26.6 52.4ZM37.4 46.4L32 49.4L37.4 52.4Z', { sw: 1.2 }),
          P('M7.6 64C8.6 54.4 14.6 49.6 25.4 47.4M56.4 64C55.4 54.4 49.4 49.6 38.6 47.4'),
          P('M25.4 47.4L30 64M38.6 47.4L34 64', { sw: 1.3 }),
          D(32, 56.4, 0.9), D(32, 60.6, 0.9)
        ].join('');
      },
      // the doctor: fifty-six, gray, pleasant, too much cuff; the blacks of his eyes as small as pins
      stroud: function (m) {
        var eyes = m === 'smile' ? 'smile' : 'pin';
        return [
          P('M20.4 25.4C19.6 15.4 24.6 10.4 32 10.4C39.4 10.4 44.4 15.4 43.6 25.4C42.4 19.6 38.6 16.4 34.6 16.6Q29.4 16.4 25.6 18.4Q22 20.4 20.4 25.4Z'),
          thin('M24.6 14.4q4-2.4 9-1.6', 0.9),
          P(jaw(32, 23.4, 42.4, 10.2)), ears(32, 10.2, 27.6, 5),
          eyes === 'pin' ? C(28, 28.6, 2.2, { sw: 1.1 }) + C(36, 28.6, 2.2, { sw: 1.1 }) + D(28, 28.6, 0.45) + D(36, 28.6, 0.45) +
            face(m, { ey: 28.6, by: 24.6, my: 37.4, mw: 2.6, skipL: true, skipR: true, cheer: true }) :
            face(m, { ey: 28.6, by: 24.6, my: 37.4, mw: 2.6 }),
          thin('M24.4 32.4q2 1.6 4.4 1.4M39.6 32.4q-2 1.6-4.4 1.4', 0.8),
          neck(32, 3.6, 42, 46),
          P('M8.6 64C9.4 54.4 15.4 49.4 26 47M55.4 64C54.6 54.4 48.6 49.4 38 47'),
          P('M26 47L32 53.4L38 47', { sw: 1.3 }),
          A('M30.6 50.4H33.4L34.4 61.4L32 64L29.6 61.4Z', COL.stroud, { sw: 1.1 }),
          P('M22.4 49.6Q19.4 58.4 25.4 61.4', { sw: 1.1 }), C(25.4, 61.4, 1.6, { sw: 1.1 })
        ].join('');
      },
      // the singer: thirty-one, dark, quick, hair in a set wave, a green dress, the chin a little up
      ottilie: function (m) {
        return [
          P('M19.6 28.4C17.4 16.4 23.6 9.4 32 9.4C40.4 9.4 46.6 16.4 44.4 28.4L42.4 31.4C42.6 22.4 39.4 17.4 33 16.4Q28 19.4 22.4 20.4C21.6 24 21.4 27.4 21.6 31.4Z', { f: 'currentColor', fo: '.78' }),
          thin('M26.4 13.4q3 2.4 2 5M36.4 11.6q-3 2.6-1.4 5', 1),
          P(jaw(32, 23.4, 42, 8.8)), ears(32, 8.8, 28, 4.4),
          D(23.2, 33.6, 0.8), D(40.8, 33.6, 0.8),
          face(m, { ey: 28.6, by: 25, my: 37, mw: 2.4, eyes: 'lined', lift: -0.4 }),
          neck(32, 3.2, 41.6, 46),
          P('M9.4 64C10 55.4 15.4 50.4 23.4 48.4M54.6 64C54 55.4 48.6 50.4 40.6 48.4'),
          A('M23.4 48.4Q32 56.4 40.6 48.4L44.6 64H19.4Z', COL.ottilie, { s: 'none' }),
          P('M23.4 48.4Q32 56.4 40.6 48.4', { sw: 1.3 }),
          thin('M28.6 54.4Q32 57.4 35.4 54.4', 0.8)
        ].join('');
      }
    };
    items = {
      // your own wristwatch, on a strap, at its own time (o.min, minutes past midnight)
      mer_watch: function (kit, o) {
        var m = o && typeof o.min === 'number' ? o.min : 1140, at = function (t, r) { return r1(16 + Math.sin(t * 2 * Math.PI) * r) + ' ' + r1(16 - Math.cos(t * 2 * Math.PI) * r); };
        return A('M12.4 4.4H19.6L20.4 9.6H11.6ZM11.6 22.4H20.4L19.6 27.6H12.4Z', '#b38a5a') +
          C(16, 16, 7.6, { sw: 1.5 }) +
          thin('M16 10.6v1.4M16 20v1.4M10.6 16H12M20 16h1.4', 0.9) + P('M16 16L' + at(m % 720 / 720, 2.9), { sw: 1.5 }) + P('M16 16L' + at(m % 60 / 60, 4.7), { sw: 1 }) + R(23.4, 14.8, 1.8, 2.4, 0.6, { sw: 1 });
      },
      // the clock key: a brass crank as long as your hand, square socket, worn bright where it is held
      mer_clockkey: function () {
        return A('M6.4 21.4L18.4 9.4L22.6 13.6L10.6 25.6Z', '#d9b25a') +
          C(23.4, 8.6, 4.6, { sw: 1.5 }) + R(21.6, 6.8, 3.6, 3.6, 0.4, { sw: 1.1 }) +
          P('M5.4 20.4L11.6 26.6', { sw: 1.6 }) + P('M4.4 24.4l3.2 3.2', { sw: 1.4 });
      },
      // tonight's printed program, a little crown at the top and the hours down the side
      mer_program: function () {
        return A('M7.4 3.4H24.6V28.6H7.4Z', '#f3e7c6') +
          P('M12.6 8.4l1.4-2.4l2 1.8l2-1.8l1.4 2.4Z', { sw: 1 }) + P('M10.4 11.4H21.6', { sw: 1.3 }) +
          thin('M10.4 15.4h2.4M14.6 15.4h7M10.4 18.6h2.4M14.6 18.6h7M10.4 21.8h2.4M14.6 21.8h7M10.4 25h2.4M14.6 25h5', 0.8);
      },
      // a steel hatpin, eight inches, with a jet head
      mer_hatpin: function () {
        return P('M6.4 25.6L23.4 8.6', { sw: 1.3 }) + AC(24.8, 7.2, 3, '#3b3438', { sw: 1.3 }) + thin('M6.4 25.6l-1.6 1.6', 0.9);
      },
      // a glass of the house sherry, poured to the line
      mer_sherry: function () {
        return P('M10.4 5.4H21.6L19.4 15.4Q16 18.6 12.6 15.4Z') + A('M11.2 9.4H20.8L19.4 15.4Q16 18.6 12.6 15.4Z', '#c98a4a', { s: 'none' }) +
          P('M16 17.6V25.4M11.4 26.4H20.6', { sw: 1.4 }) + thin('M12.6 7.4h2', 0.9);
      },
      // one dinner fork, the silver gone yellow where the plate has worn through
      mer_fork: function () {
        return P('M13.4 3.4V10.4Q13.4 13.4 16 13.4Q18.6 13.4 18.6 10.4V3.4M16 3.4V10.4', { sw: 1.3 }) +
          A('M14.6 13.4H17.4L18 27.6Q16 29 14 27.6Z', '#e3c36a');
      },
      // the second key: the same crank in steel, with J.A. scratched on the handle
      mer_jakey: function () {
        return A('M6.4 21.4L18.4 9.4L22.6 13.6L10.6 25.6Z', '#bcc6cc') +
          C(23.4, 8.6, 4.6, { sw: 1.5 }) + R(21.6, 6.8, 3.6, 3.6, 0.4, { sw: 1.1 }) +
          P('M5.4 20.4L11.6 26.6', { sw: 1.6 }) + thin('M10.4 18.4l2 2M12.4 17.4l1 2.6l1.6-2.6M14.6 15.6l2.2 2.2', 0.8);
      },
      // a white card with a baby's profile cut out of it: the hole
      mer_hollow: function () {
        return A('M5.4 4.4H26.6V27.6H5.4ZM13.4 9.4Q19.4 8.4 20.4 13.4L22 15.4L20.4 16.4Q21 19.4 18.4 20.6L19 23.4H12.4Q10.4 18.4 11.4 13.4Q11.6 10.4 13.4 9.4Z', '#f3efe4', { fr: 'evenodd' }) +
          P('M13.4 9.4Q19.4 8.4 20.4 13.4L22 15.4L20.4 16.4Q21 19.4 18.4 20.6L19 23.4H12.4Q10.4 18.4 11.4 13.4Q11.6 10.4 13.4 9.4Z', { sw: 1.1 });
      },
      // the paper baby: a profile in white card, a curl, a button nose
      mer_paperbaby: function () {
        return A('M13.4 7.4Q20.4 6.4 21.4 12.4L23.4 14.6L21.4 15.8Q22.2 19.4 19.4 20.8L20 24.6H11.4Q9 18.4 10.4 12.4Q10.8 8.6 13.4 7.4Z', '#f3efe4') +
          thin('M14.4 7.6q1.6-2.4 3.6-.8', 1) + D(18.4, 12.6, 0.7);
      },
      // the card and the baby together again: whole
      mer_silhouette: function () {
        return A('M5.4 4.4H26.6V27.6H5.4Z', '#f3efe4') +
          P('M13.4 9.4Q19.4 8.4 20.4 13.4L22 15.4L20.4 16.4Q21 19.4 18.4 20.6L19 23.4H12.4Q10.4 18.4 11.4 13.4Q11.6 10.4 13.4 9.4Z', { f: 'currentColor', fo: '.8' }) +
          P('M22.4 6.4l1 1.6M24.4 9.4l1.4.4', { sw: 0.9 });
      },
      // a paper folded small, the sort that is pushed under a door
      mer_note: function () {
        return A('M6.4 9.4H25.6V23.6H6.4Z', '#f1e6cf') + P('M6.4 9.4L16 17.4L25.6 9.4', { sw: 1.2 }) +
          thin('M10.4 21.4c2-1.4 3-1.4 5 0', 0.8);
      },
      // the letter from the city archive, stiff gray paper, a crest in the corner
      mer_letter: function () {
        return A('M5.4 6.4H26.6V25.6H5.4Z', '#c9cdd1') + C(10.4, 11, 2.2, { sw: 1 }) +
          thin('M14.4 10.4H23.6M14.4 12.6H21M8.4 16.4H23.6M8.4 19H23.6M8.4 21.6H18.6', 0.8);
      },
      // the death certificate of 1910, a black rule round it
      mer_certificate: function () {
        return A('M6.4 3.4H25.6V28.6H6.4Z', '#efe6d0') + R(8.4, 5.4, 15.2, 21.2, 0, { sw: 1.3 }) +
          P('M11.4 9.4H20.6', { sw: 1.3 }) + thin('M11.4 13H20.6M11.4 15.6H20.6M11.4 18.2H18', 0.8) +
          P('M12.4 23.4q2-2 4 0t4-.4', { sw: 0.9 });
      },
      // Mrs. Penhallow's settlement: blue legal paper sewn down the side with green silk
      mer_document: function () {
        return A('M7.4 3.4H25.6V28.6H7.4Z', '#a9bcd6') +
          P('M10.4 5.4v2M10.4 9.4v2M10.4 13.4v2M10.4 17.4v2M10.4 21.4v2M10.4 25.4v1.6', { sw: 1.5, dash: '1.6 1' }) +
          thin('M13.4 8.4H22.6M13.4 11.4H22.6M13.4 14.4H22.6M13.4 17.4H20.4', 0.8) + P('M14.4 23.4q2.6-2.4 5 0', { sw: 1 });
      },
      // a scrap of red leather out of the ashes, the corner of a book cover, burnt at two edges
      mer_scrap: function () {
        return A('M7.4 8.4H24.6L22.4 12.4L25.4 16.4L21.4 19.4L22.4 24.4L16.4 22.4L12.4 25.4L7.4 24.4Z', '#b4483e') +
          thin('M9.6 10.6H20.4M9.6 10.6V21.4', 0.9) + thin('M11.6 14.4h3M11.6 16.6h2', 0.8);
      },
      // a strand of red wool, caught on a bolt and pulled out long
      mer_redwool: function () {
        return P('M5.4 22.4Q9.4 12.4 14.4 18.4T22.4 12.4Q25.4 9.4 27.4 11.4', { sw: 2.2, s: '#c0443e' }) +
          P('M5.4 22.4Q4 25.4 6.4 26.4M27.4 11.4q1.4 2-.4 3', { sw: 1.1, s: '#c0443e' });
      },
      // Abel's big wrench, black steel, two feet long, with a jaw for a bolt as thick as a thumb
      mer_wrench: function () {
        return A('M8.4 26.4L20.4 14.4L22.6 16.6L10.6 28.6Z', '#5a6268') +
          P('M19.4 13.4L18.4 8.4L22.4 4.4L23.4 8.4L26.4 9.4L27.6 13.6L23.6 17.6Z', { sw: 1.5 }) + P('M22.4 9.4l1.4 1.4', { sw: 1 });
      },
      // a small steel key off Abel's ring, with a paper tag
      mer_cabinetkey: function () {
        return C(10.4, 12.4, 4.4, { sw: 1.5 }) + P('M14.8 12.4H26.4V15.6M22.6 12.4V15.4', { sw: 1.5 }) +
          A('M6.4 17.4L11.4 22.4L7.4 26.4L2.4 21.4Z', '#efe6d0', { sw: 1.1 }) + thin('M8.6 17.6l1.4-1.4', 0.8);
      },
      // a logbook bound in red leather, a year in gilt on the spine
      mer_logbook: function () {
        return A('M7.4 4.4H23.6V27.6H7.4Z', '#b4483e') + P('M10.4 4.4V27.6', { sw: 1.2 }) +
          thin('M13.4 9.4H20.6M13.4 12.4H20.6', 1) + R(13.4, 17.4, 7.2, 4, 0.4, { sw: 1 }) + P('M23.6 6.4h2v20h-2', { sw: 1 });
      },
      // eleven pawn tickets in a rubber band
      mer_pawntickets: function () {
        return P('M9.4 6.4H25.6V20.6H9.4Z', { t: 'rotate(8 17.5 13.5)' }) +
          A('M6.4 10.4H22.6V24.6H6.4Z', '#f1e6cf') + C(10.4, 14.4, 1.4, { sw: 0.9 }) +
          thin('M13.4 13.4H19.6M13.4 16H19.6M9.4 20.4H19.6', 0.8) + P('M14.6 9.4V25.6', { sw: 2.2 });
      },
      // three silver trays, one on top of the other
      mer_trays: function () {
        return E(16, 22.4, 12.4, 3.4, { sw: 1.3 }) + E(16, 17.4, 11, 3, { sw: 1.3 }) + AC(16, 12, 9.6, '#d8dde0', { t: 'scale(1 .3) translate(0 28)' }) +
          E(16, 12, 9.6, 2.8, { sw: 1.3 }) + thin('M10.4 11.4q3-1.4 6-.8', 0.8);
      },
      // Leonie's dance card of 1909, a pencil on a silk cord, every line signed in the same hand
      mer_dancecard: function () {
        return A('M8.4 5.4H22.6V27.6H8.4Z', '#f3e3e6') +
          thin('M11 9.4H20M11 12H20M11 14.6H20M11 17.2H20M11 19.8H20M11 22.4H20', 0.7) +
          P('M15.4 9.4q1.2-1 2.4 0M15.4 12q1.2-1 2.4 0M15.4 14.6q1.2-1 2.4 0M15.4 17.2q1.2-1 2.4 0M15.4 19.8q1.2-1 2.4 0M15.4 22.4q1.2-1 2.4 0', { sw: 0.9 }) +
          P('M8.4 5.4Q4.4 9.4 6.4 16.4L5.4 25.4', { sw: 1, dash: '2 1' }) + P('M4.6 25.4l1.6 3', { sw: 1.4 });
      },
      // a note in your own handwriting, in chalk-white on dark card, shut up in the clock case
      mer_ownnote: function () {
        return A('M6.4 5.4H25.6V26.6H6.4Z', '#efe6d0') +
          P('M9.4 10.4q2-2 3.4 0t3.4 0t3.4 0t3 0M9.4 14.4q2-2 3.4 0t3.4 0t3.4 0M9.4 18.4q2-2 3.4 0t3.4 0t3.4 0t3 0', { sw: 1 }) +
          P('M17.4 23.4l1.6 1.6l3.4-3.4', { sw: 1.1 });
      },
      // the brass lantern Abel waves the year in by
      mer_lantern: function () {
        return P('M12.4 7.4Q16 2.4 19.6 7.4', { sw: 1.3 }) + R(11.4, 7.4, 9.2, 2.4, 0.6, { sw: 1.2 }) +
          A('M11.4 9.8H20.6L21.6 23.4H10.4Z', '#f3d98a') + P('M13.4 9.8L12.8 23.4M18.6 9.8L19.2 23.4', { sw: 0.9 }) +
          R(9.4, 23.4, 13.2, 3.4, 0.8, { sw: 1.3 }) + E(16, 17, 1.4, 2.4, { f: 'currentColor', fo: '.7', s: 'none' });
      },
      // an oil can with a long spout
      mer_oilcan: function () {
        return A('M7.4 14.4H19.4L20.4 26.6H6.4Z', '#c9a14a') + P('M9.4 14.4Q13.4 9.4 17.4 14.4', { sw: 1.3 }) +
          P('M19.6 17.4L27.4 8.4', { sw: 1.6 }) + R(10.4, 18.4, 6, 4, 0.4, { sw: 0.9 }) + D(27.6, 6.6, 0.9);
      },
      // a pair of red mittens, new tonight, knitted out of something old
      mer_mittens: function () {
        return A('M5.4 26.4L4.4 14.4Q4.4 8.4 9.4 8.4Q14.4 8.4 14.4 14.4L13.6 26.4Z', '#c0443e') +
          A('M17.4 26.4L16.4 14.4Q16.4 8.4 21.4 8.4Q26.4 8.4 26.4 14.4L25.6 26.4Z', '#c0443e') +
          P('M4.4 16.4L2.4 14.4Q1.4 18.4 4.6 20.4M26.4 16.4L28.6 14.4Q29.6 18.4 26.4 20.4', { sw: 1.2 }) +
          thin('M5.4 22.4h8M17.4 22.4h8M5.4 24.4h8M17.4 24.4h8', 0.8);
      },
      // two railroad tickets to the coast, for January 2, punched
      mer_traintickets: function () {
        return P('M8.4 5.4H26.6V17.6H8.4Z', { t: 'rotate(-8 17.5 11.5)' }) +
          A('M5.4 12.4H23.6V24.6H5.4Z', '#efe1b0') + C(19.4, 18.4, 1.3, { sw: 0.9 }) +
          thin('M8.4 15.4h8M8.4 18.4h6M8.4 21.4h8', 0.8) + P('M14 12.4V24.6', { sw: 0.8, dash: '1.4 1.2' });
      }
    };
    Art.add('meridian', { portraits: portraits, items: items });
  })();

  // ------------------------------------------------------------------ the hotel
  if (!Scene || !Scene.add) return;

  var r1 = function (n) { return Math.round(n * 10) / 10; };
  function R(x, y, w, h, c, rx, more) { return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(0, w)) + '" height="' + r1(Math.max(0, h)) + '" fill="' + c + '"' + (rx ? ' rx="' + r1(rx) + '"' : '') + (more ? ' ' + more : '') + '/>'; }
  function P(d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more ? ' ' + more : '') + '/>'; }
  function L(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 1) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '') + '/>'; }
  function C(x, y, r, c, more) { return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function E(x, y, rx, ry, c, more) { return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  function T(x, y, size, c, s, more) { return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle" style="font-family:Georgia,serif;font-weight:700"' + (more ? ' ' + more : '') + '>' + s + '</text>'; }
  function each(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i, n); return s; }
  function rnd(seed) { var t = seed || 1; return function () { t = (t * 16807) % 2147483647; return (t - 1) / 2147483646; }; }
  function op(k) { return 'opacity="' + k + '"'; }
  function at(x, y, s, more) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ')' + (more || '') + '">' + s + '</g>'; }
  function sh(hex, k) { return Scene.shade(hex, k); }
  function pc(name, x, y, w, h, o, min) { return Scene.PIECES[name] ? at(x, y, Scene.PIECES[name](w, h, o || {}, { night: 0, min: min || 0, sky: 'snow' })) : ''; }
  function shadow(w, h) { return E(w / 2, h, w * 0.52, Math.min(5, 2 + w * 0.02), '#000', op(0.18)); }

  var BURG = '#7a2f38', BURGD = '#56202a', GILT = '#b8964a', GILTD = '#8a6d34', CREAM = '#efe3c6', SNOW = '#e8eef4', NIGHT = '#1f2c4a', WOOD = '#7a5236', LILAC = '#b49ac6';

  // a scrap of night with snow coming down, w × h, for windows and glass doors
  function snowView(w, h, seed, town) {
    var r = rnd(seed || 5);
    return R(0, 0, w, h, '#2a3757') + R(0, h * 0.5, w, h * 0.5, '#41527a') +
      (town ? each(Math.round(w / 3), function () { return R(r() * w, h * 0.72 + r() * h * 0.2, 1.2, 1.2, '#ffd98a', 0, op(0.8)); }) : '') +
      P('M0 ' + h + 'V' + r1(h * 0.82) + 'Q' + r1(w * 0.3) + ' ' + r1(h * 0.74) + ' ' + r1(w * 0.6) + ' ' + r1(h * 0.8) + 'T' + w + ' ' + r1(h * 0.78) + 'V' + h + 'Z', SNOW) +
      '<g class="kps-snow">' + each(Math.max(5, Math.round(w * h / 140)), function () { return C(r() * w, r() * h * 0.85, 0.5 + r() * 0.6, '#fff', op(0.85)); }) + '</g>';
  }
  // the great clock's face: roman ticks on cream glass (the hands come from the kit's clock piece)
  function dialRing(r, face, rim) {
    return C(r, r, r, rim || GILTD) + C(r, r, r * 0.92, face || '#f6ecd0') + C(r, r, r * 0.9, 'none', 'stroke="' + (rim || GILTD) + '" stroke-width="' + r1(r * 0.02) + '"') +
      each(12, function (i) { var a = i * Math.PI / 6, x = r + Math.sin(a) * r * 0.76, y = r - Math.cos(a) * r * 0.76; return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + i * 30 + ')">' + R(-r * 0.02, -r * 0.09, r * 0.04, r * 0.18, '#3a2e22') + (i % 3 ? '' : R(-r * 0.075, -r * 0.09, r * 0.035, r * 0.18, '#3a2e22') + R(r * 0.04, -r * 0.09, r * 0.035, r * 0.18, '#3a2e22')) + '</g>'; }) +
      each(60, function (i) { var a = i * Math.PI / 30; return i % 5 ? C(r + Math.sin(a) * r * 0.88, r - Math.cos(a) * r * 0.88, r * 0.008 + 0.3, '#3a2e22') : ''; });
  }
  // Noon, the hotel cat: black, one white paw, not surprised
  function noon(w, h) {
    return E(w / 2, h - 0.6, w * 0.46, 1.6, '#000', op(0.2)) + P('M' + w * 0.2 + ' ' + h + 'Q' + w * 0.12 + ' ' + h * 0.5 + ' ' + w * 0.36 + ' ' + h * 0.34 + 'L' + w * 0.62 + ' ' + h * 0.34 + 'Q' + w * 0.86 + ' ' + h * 0.56 + ' ' + w * 0.78 + ' ' + h + 'Z', '#1d1a1f') +
      L('M' + w * 0.76 + ' ' + h * 0.94 + 'Q' + w * 1.08 + ' ' + h * 0.9 + ' ' + w * 0.98 + ' ' + h * 0.6, '#1d1a1f', 2.2) +
      C(w * 0.49, h * 0.3, w * 0.2, '#1d1a1f') + P('M' + w * 0.32 + ' ' + h * 0.24 + 'L' + w * 0.33 + ' ' + h * 0.02 + 'L' + w * 0.45 + ' ' + h * 0.14 + 'Z', '#1d1a1f') + P('M' + w * 0.66 + ' ' + h * 0.24 + 'L' + w * 0.65 + ' ' + h * 0.02 + 'L' + w * 0.53 + ' ' + h * 0.14 + 'Z', '#1d1a1f') +
      E(w * 0.42, h * 0.3, 1.1, 0.8, '#e8c84a') + E(w * 0.56, h * 0.3, 1.1, 0.8, '#e8c84a') + E(w * 0.36, h - 1.4, 2.2, 1.4, '#f3efe4');
  }
  // a small paper slip pinned to the wall with a line of pencil on it
  function slip(w, h, c) { return R(0.6, 0.6, w, h, '#000', 0.4, op(0.2)) + R(0, 0, w, h, c || '#f4ecd2', 0.4) + C(w / 2, 1.6, 0.9, '#b4483e') + L('M2 ' + h * 0.5 + 'h' + (w - 4) + 'M2 ' + h * 0.75 + 'h' + (w - 6), '#6a5a48', 0.6); }
  // an open book, as seen from a little above
  function openBook(w, h, c, lines) {
    return R(0, h * 0.25, w, h * 0.75, c || '#7a2f38', 1) + P('M1 ' + h * 0.3 + 'Q' + w * 0.25 + ' 0 ' + w / 2 + ' ' + h * 0.3 + 'V' + h * 0.95 + 'Q' + w * 0.25 + ' ' + h * 0.7 + ' 1 ' + h * 0.95 + 'Z', '#f6efdc') + P('M' + (w - 1) + ' ' + h * 0.3 + 'Q' + w * 0.75 + ' 0 ' + w / 2 + ' ' + h * 0.3 + 'V' + h * 0.95 + 'Q' + w * 0.75 + ' ' + h * 0.7 + ' ' + (w - 1) + ' ' + h * 0.95 + 'Z', '#ebe2cb') +
      (lines === false ? '' : each(3, function (i) { var y = h * (0.42 + i * 0.16); return L('M' + w * 0.1 + ' ' + r1(y) + 'L' + w * 0.42 + ' ' + r1(y - h * 0.04) + 'M' + w * 0.58 + ' ' + r1(y - h * 0.04) + 'L' + w * 0.9 + ' ' + r1(y), '#8a7a62', 0.5); }));
  }
  // a reading lamp with a pleated burgundy shade
  function shadeLamp(w, h, lit, c) {
    return E(w / 2, h - 1, w * 0.34, 1.6, GILTD) + R(w / 2 - 1, h * 0.42, 2, h * 0.58, GILT) + (lit === false ? '' : E(w / 2, h * 0.42, w * 0.7, h * 0.4, '#ffe2a0', op(0.22) + ' class="kps-fire"')) +
      P('M' + w * 0.22 + ' 0H' + w * 0.78 + 'L' + w + ' ' + h * 0.42 + 'H0Z', lit === false ? sh(c || BURG, -0.3) : (c || '#c9785a')) + L('M' + w * 0.36 + ' 1L' + w * 0.3 + ' ' + h * 0.4 + 'M' + w * 0.64 + ' 1L' + w * 0.7 + ' ' + h * 0.4, sh(c || '#c9785a', -0.25), 0.6);
  }
  // a gilt chair seen from the front
  function giltChair(w, h, c) { c = c || GILT; return shadow(w, h) + R(w * 0.14, 0, w * 0.72, h * 0.5, 'none', w * 0.2, 'stroke="' + c + '" stroke-width="2"') + R(w * 0.24, h * 0.06, w * 0.52, h * 0.38, '#b4566a', w * 0.14) + R(0, h * 0.52, w, h * 0.1, '#b4566a', 1.4) + R(w * 0.04, h * 0.58, 2, h * 0.42, c) + R(w * 0.96 - 2, h * 0.58, 2, h * 0.42, c); }
  // a bolt with snow on it, for railings
  function snowCap(w) { return P('M-1 1Q' + w * 0.2 + ' -3 ' + w * 0.5 + ' -2T' + (w + 1) + ' 1V2H-1Z', SNOW); }

  // the opposite of a condition made of several tokens that must all hold: any one of them failing
  function neg(c) { return String(c).trim().split(/\s+/).map(function (t) { return t.charAt(0) === '!' ? t.slice(1) : '!' + t; }).join('|'); }

  var ROOMS = {};

  // the lobby: a frozen fountain of a chandelier, forty photographs, the clock by the elevator, your desk
  ROOMS.lobby = {
    wall: '#e9dcbc', paper: 'damask', dado: BURG, dadoh: 26, floor: 'none', floorc: '#dccdaa', y: 136, night: 0.22, nightc: '#1a1a34',
    glow: [[230, 30, 80, '#ffe3a6'], [256, 92, 40, '#ffe9b4']],
    dim: [['n_wind|n_finale', 0.36]],
    put: [
      // the floor: cream and burgundy tiles, a compass rose worn through at North
      ['svg', 0, 0, 360, 200, { svg: at(-20, 136, R(0, 0, 400, 64, '#dccdaa') + each(4, function (j) { return each(30, function (i) { if ((i + j) % 2) return ''; var y0 = [0, 10, 24, 42, 64][j], y1 = [0, 10, 24, 42, 64][j + 1], k0 = 1 + y0 / 64 * 0.7, k1 = 1 + y1 / 64 * 0.7, a = function (x, k) { return r1(200 + (x - 200) * k); }; return P('M' + a(i * 16 - 40, k0) + ' ' + y0 + 'L' + a(i * 16 - 24, k0) + ' ' + y0 + 'L' + a(i * 16 - 24, k1) + ' ' + y1 + 'L' + a(i * 16 - 40, k1) + ' ' + y1 + 'Z', '#b98f7e', op(0.55)); }); }) +
        at(200, 40, E(0, 0, 70, 15, '#e9dcbc') + E(0, 0, 64, 13, 'none', 'stroke="' + GILTD + '" stroke-width="1.4"') + P('M0 -12L5 0L0 12L-5 0Z', BURG) + P('M-58 0L0 -3L58 0L0 3Z', GILTD) + P('M0 -12L5 0L0 12L-5 0Z', '#f1e8d2', op(0.0)) + P('M-1.4 -12.6L1.4 -12.6L1 -7H-1Z', '#cfc0a0') + E(0, 0, 4, 1.2, '#f1e8d2')) + R(0, 0, 400, 5, '#000', 0, op(0.12))) +
        pc('arch', -30, 56, 56, 80, { c: '#d8c79e', c2: '#3a2a26' }) +
        pc('elevator', 44, 58, 50, 78, { c: GILT, floor: 0.1 }) +
        pc('chandelier', 208, 0, 56, 30, { c: GILT }) +
        pc('door', 250, 56, 30, 80, { c: '#6b4a32', frame: '#4a3020' }) +
        pc('stairs', 322, 58, 52, 78, { c: '#8a5a3c', c2: '#5a3826', n: 8 }) +
        pc('runner', 324, 136, 40, 14, { c: BURG }) +
        pc('plant', -6, 128, 34, 64, { c: '#4f7a52' }) +
        at(204, 91, E(5, 6.4, 5, 1, GILTD) + P('M1 6.4Q1 1 5 1Q9 1 9 6.4Z', GILT) + C(5, 0.8, 1, GILT)) }],
      // forty photographs of a man on a gallery rail, in four straight rows
      ['svg', 40, 10, 156, 40, { id: 'photos', svg: each(40, function (i) { var x = (i % 10) * 15.6, y = Math.floor(i / 10) * 10; return R(x, y, 13.4, 8.6, GILTD, 0.4) + R(x + 1, y + 1, 11.4, 6.6, '#d8c49c') + L('M' + r1(x + 1.4) + ' ' + r1(y + 5.4) + 'h10.6', '#6a5236', 0.5) + R(x + 5.6 + (i % 3) * 0.6, y + 2, 1.4, 3.6, '#5a4530') + C(x + 6.3 + (i % 3) * 0.6, y + 1.8, 0.8, '#5a4530'); }) }],
      ['svg', 133.6, 30, 15, 10.6, { id: 'photo1910', if: 'clue:photos', svg: R(-2.4, -2.4, 18.2, 13.4, '#ffd24a', 1.4) + R(-1, -1, 15.4, 10.6, '#7a2f38', 0.6) + R(0, 0, 13.4, 8.6, GILTD, 0.4) + R(1, 1, 11.4, 6.6, '#cbb48a') + each(6, function (i) { return C(2.4 + i * 1.8, 4.2, 0.7, '#5a4530'); }) + L('M1.4 5.4h10.6', '#6a5236', 0.5) }],
      // the arch to the ballroom, cut by the edge of the picture
      ['tallclock', 100, 42, 22, 94, { id: 'lobbyclock', c: '#5a3826' }],
      // the front doors: glass, brass, and the night outside
      ['svg', 128, 56, 64, 80, { id: 'frontdoors', svg: R(-5, -6, 74, 86, GILTD, 1) + R(0, 0, 64, 80, '#2a2620') + at(3, 3, snowView(27, 74, 9, true)) + at(34, 3, snowView(27, 74, 12, true)) + R(30, 0, 4, 80, GILT) + R(3, 50, 27, 2.4, GILT) + R(34, 50, 27, 2.4, GILT) + R(25, 34, 2, 12, GILT, 1) + R(37, 34, 2, 12, GILT, 1) + P('M-5 -6A37 18 0 0 1 69 -6Z', GILTD) + P('M0 -6A32 14 0 0 1 64 -6Z', '#41527a') + each(7, function (i) { return L('M32 -6L' + r1(32 + Math.cos(Math.PI * (i + 1) / 8) * 30) + ' ' + r1(-6 - Math.sin(Math.PI * (i + 1) / 8) * 13), GILT, 0.8); }) }],
      // behind the desk: the key rack, the bell board, the office door, the switchboard
      ['keyrack', 202, 40, 42, 28, { id: 'keyrack', c: '#5a3826', nx: 7, ny: 4 }],
      ['svg', 202, 72, 42, 24, { id: 'bellboard', svg: R(0, 0, 42, 24, '#5a3826', 1.4) + R(2, 2, 38, 20, '#2f241c', 1) + each(12, function (i) { var x = 6 + (i % 6) * 6, y = 7 + Math.floor(i / 6) * 9; return C(x, y, 2.2, '#efe3c6') + (i === 7 ? R(x - 1, y - 1, 2, 2, '#b4483e') : C(x, y, 0.8, '#7a6a52')); }) }],
      ['svg', 251, 42, 12, 11, { id: 'harborline', if: 'clue:number', svg: slip(12, 11, '#f4ecd2') }],
      ['svg', 266, 42, 12, 11, { id: 'sheriff', if: 'clue:rail_loose', svg: slip(12, 11, '#f2dcd2') }],
      ['switchboard', 286, 40, 38, 62, { id: 'switchboard' }],
      ['counter', 198, 98, 120, 38, { id: 'desk', c: '#6b3a2c', c2: '#8a5a3c', brass: 1 }],
      ['svg', 230, 76, 16, 22, { id: 'telephone', svg: R(5, 6, 6, 14, '#2b2624', 2) + E(8, 21, 7, 1.8, '#2b2624') + C(8, 5, 3.4, '#3a3330') + L('M2 9Q-1 4 3 1.4', '#2b2624', 2) + R(0, 1, 4, 3, '#2b2624', 1) }],
      ['svg', 248, 90, 26, 9, { id: 'register', if: 'ch>=1 !n_wind !n_finale', svg: openBook(26, 9, BURG) }],
      ['svg', 290, 80, 26, 18, { id: 'lostbox', svg: R(0, 3, 26, 15, '#a4814f', 1) + R(-1, 0, 28, 4, '#b8935e', 1) + R(4, 8, 18, 6, '#efe3c6') + L('M6 10.4h14M7 12.4h12', '#7a5a3a', 0.6) }],
      ['stool', 178, 106, 18, 30, { id: 'stool', c: '#5a3826' }],
      // the main stairs up, at the side
      ['svg', 326, 124, 18, 14, { id: 'noon', if: 'ch>=1 solved:switchboard', svg: noon(18, 14) }]
    ],
    ways: { n: [69, 100], in: [265, 76], e: [350, 172], w: [10, 104], s: [160, 104], u: [344, 66] },
    stand: [[110, 190], [234, 192], [300, 188], [160, 194]], who: { abel: [36, 184] },
    at: { program: [212, 92], clockkey: [276, 94] }
  };

  // the elevator car: brass, mirrors on three sides, a lever, a hook, a folding seat
  ROOMS.elevator = {
    wall: '#6a2a33', paper: 'none', floor: 'carpet', floorc: '#3f2a26', y: 140, night: 0.2, nightc: '#1a1424', skirt: GILTD,
    glow: [[180, 14, 90, '#ffe0a0']],
    back:
      // gilt frames round three tall mirrors, the far one throwing back the car
      each(3, function (i) { var x = 24 + i * 108; return R(x, 22, 96, 108, GILTD, 2) + R(x + 4, 26, 88, 100, '#8a9aa2') + R(x + 6, 28, 84, 96, '#a6b4ba') + P('M' + (x + 12) + ' 120L' + (x + 40) + ' 30H' + (x + 50) + 'L' + (x + 22) + ' 120Z', '#fff', op(0.18)) + R(x + 30, 60, 36, 62, '#7a8a92', 2, op(0.5)); }) +
      R(-40, 0, 440, 14, GILTD) + R(-40, 12, 440, 3, GILT) + each(24, function (i) { return C(i * 16, 7, 2, '#f3d98a', op(0.8)); }),
    put: [
      // the floor indicator over the door, its needle on the hour
      ['svg', 150, 14, 60, 30, { svg: P('M0 30A30 30 0 0 1 60 30Z', GILT) + P('M5 30A25 25 0 0 1 55 30Z', '#f3e7c6') + each(5, function (i) { var a = Math.PI * (0.15 + i * 0.175); return L('M' + r1(30 - Math.cos(a) * 21) + ' ' + r1(30 - Math.sin(a) * 21) + 'L' + r1(30 - Math.cos(a) * 25) + ' ' + r1(30 - Math.sin(a) * 25), '#3a2e22', 1.2); }) + L('M30 30L18 14', '#8a2f2f', 1.6) + C(30, 30, 2.6, GILTD) }],
      ['svg', 66, 100, 84, 38, { id: 'bench', svg: shadow(84, 38) + R(0, 0, 84, 12, '#8e3b46', 3) + R(2, 2, 80, 2, '#b4566a', 1) + R(4, 12, 4, 26, GILTD) + R(76, 12, 4, 26, GILTD) + L('M8 12L76 30M76 12L8 30', GILTD, 1.2) }],
      ['svg', 92, 88, 30, 13, { svg: R(0, 2, 30, 11, '#f3eee4', 2) + P('M2 3L8 0L14 3L22 0L28 3', '#e6dfd0') + L('M15 2V13', '#c0443e', 1.2) + L('M0 7.4H30', '#c0443e', 1.2), if: 'at:mittens:elevator' }],
      ['svg', 210, 66, 40, 26, { svg: R(0, 14, 40, 4, GILTD, 1) + L('M6 18L12 26M34 18L28 26', GILTD, 1.4) }],
      ['svg', 212, 68, 36, 12, { id: 'logbook', svg: openBook(36, 12, '#8a3b32') + L('M30 10Q38 18 34 26', '#3a2e22', 0.6) + R(32, 24, 1.4, 5, '#c9a14a') }],
      ['svg', 262, 46, 30, 50, { id: 'lever', svg: C(15, 34, 13, GILTD) + C(15, 34, 10, GILT) + C(15, 34, 7, '#3a2e22') + L('M15 34L6 6', GILTD, 3.4) + C(6, 5, 3.6, '#2b2320') + T(15, 49, 4.4, '#3a2e22', 'UP · DOWN') }],
      ['svg', 304, 70, 14, 26, { id: 'keyhook', svg: R(4, 0, 6, 4, GILTD, 1) + L('M7 4V8Q7 11 4 11', GILT, 1.6) + '' }],
      ['svg', 304, 70, 14, 30, { if: 'clock>=23:00 clock<23:30 !n_named', svg: C(7, 16, 6, 'none', 'stroke="#8d9aa2" stroke-width="1.4"') + each(5, function (i) { return L('M' + r1(3 + i * 2) + ' 20l' + r1(-1 + i * 0.5) + ' 6', '#9aa6ad', 1.1); }) }],
      // the gate: brass lattice, folded back halfway
      ['svg', 322, 30, 44, 110, { svg: R(0, 0, 44, 110, '#1f1a17') + each(6, function (i) { return L('M' + (i * 8 + 2) + ' 0V110', GILT, 1.2); }) + each(9, function (i) { return L('M2 ' + (i * 12 + 6) + 'L42 ' + (i * 12 + 12) + 'M2 ' + (i * 12 + 12) + 'L42 ' + (i * 12 + 6), GILTD, 0.8); }) + R(-2, -4, 48, 4, GILTD) }]
    ],
    ways: { s: [344, 100], u: [180, 34] },
    stand: [[180, 190], [56, 188]], who: { abel: [298, 186] },
    at: { mittens: [107, 94], cabinetkey: [311, 96] }
  };

  // the office: two desks facing, Julius on the wall over both, a lamp, a letter tray
  ROOMS.office = {
    wall: '#3f5a4c', paper: 'panel', dado: '#4a3324', dadoh: 34, floor: 'board', floorc: '#6b4a32', y: 134, night: 0.32, nightc: '#121a24',
    glow: [[96, 84, 52, '#ffe0a0'], [180, 40, 40, '#ffe3a6']],
    put: [
      ['door', 316, 56, 34, 78, { c: '#5a3a26', frame: '#3c2618' }],
      ['window', 18, 28, 46, 56, { drape: BURG, sky: 'snow' }],
      ['bookcase', 266, 40, 42, 94, { c: '#4a3324', n: 5 }],
      // Julius Auberon, thumb in his watch pocket
      ['svg', 150, 14, 60, 74, { id: 'julius', svg: R(-4, -4, 68, 82, GILT, 2) + R(-1, -1, 62, 76, GILTD) + R(1, 1, 58, 72, '#2c3428') + E(30, 26, 9, 11, '#d9b896') + P('M21 22Q22 12 30 12Q38 12 39 22Q36 17 30 17Q24 17 21 22Z', '#6a6a66') + P('M24 31Q30 35 36 31Q34 38 30 38Q26 38 24 31Z', '#8a8a86') + P('M8 73Q10 46 30 42Q50 46 52 73Z', '#1d1c20') + P('M26 42L30 52L34 42Z', '#f3efe4') + L('M36 56Q40 58 44 56', GILT, 0.9) + R(38, 54, 5, 4, '#d9b896', 1.6) }],
      ['svg', 160, 92, 40, 8, { svg: R(0, 0, 40, 8, GILTD, 1) + T(20, 6.2, 5, '#3a2e22', 'J. A.') }],
      // Leonie's desk, with a lamp and the letter tray
      ['desk', 40, 94, 96, 40, { c: '#6b4a32' }],
      ['svg', 84, 66, 24, 28, { svg: shadeLamp(24, 28, true, '#3f7a5a') }],
      ['svg', 46, 84, 28, 10, { id: 'lettertray', svg: R(0, 2, 28, 8, '#8a6a42', 1) + R(2, 0, 24, 3, '#c9cdd1') + R(0, 4, 28, 1.4, '#a4814f') }],
      ['svg', 106, 88, 22, 8, { id: 'contract', if: 'clock>=20:45 !al_thorne', svg: R(0, 2, 22, 6, '#f3ead6') + R(3, 0, 18, 6, '#efe3c6') + L('M6 2.6h12M6 4.4h9', '#7a6a52', 0.5) + R(15, 3.4, 3, 3, '#b4483e', 1.4) }],
      // her father's desk, which nobody uses and somebody dusts
      ['desk', 196, 96, 92, 38, { c: '#5a3a26' }],
      ['svg', 222, 120, 24, 8, { id: 'drawer', if: '!n_drawer', svg: R(0, 0, 24, 8, '#4a2e1e', 1) + C(12, 4, 1.4, GILT) + R(11.4, 4.6, 1.2, 2, '#1a120c') }],
      ['svg', 222, 120, 24, 12, { id: 'drawer', if: 'n_drawer', svg: R(-2, 0, 28, 12, '#3a2416', 1) + R(0, 1, 24, 5, '#efe3c6', 0.6) + R(-2, 6, 28, 6, '#6b4a32', 1) + C(12, 9, 1.4, GILT) }],
      ['chair', 248, 98, 26, 38, { c: '#4a2e1e', c2: '#3f5a4c' }],
      ['chair', 18, 96, 26, 40, { c: '#4a2e1e', c2: BURG }],
      ['rug', 90, 150, 170, 30, { c: '#6e2f36' }]
    ],
    ways: { out: [333, 98] },
    stand: [[150, 184], [96, 186]], who: { leonie: [60, 188], thorne: [296, 186] },
    at: { archiveletter: [60, 84], tickets: [142, 93] }
  };

  // the lounge: a real fire, the chairs keeping people's shapes, a mutoscope from the pier
  ROOMS.lounge = {
    wall: '#c79a62', paper: 'stripe', dado: '#5a3826', dadoh: 30, floor: 'carpet', floorc: '#7e3a3a', y: 134, night: 0.3, nightc: '#1c1426',
    glow: [[168, 108, 66, '#ffb860'], [70, 86, 34, '#ffe0a0']],
    dim: [['clock>=22:00 clock<22:15', 0.22]],
    put: [
      ['svg', 0, 0, 360, 200, { svg: at(-8, 58, R(0, 0, 18, 78, '#2a1e18') + R(14, -4, 6, 82, '#d8c79e')) + at(350, 58, R(0, 0, 18, 78, '#2a1e18') + R(-2, -4, 6, 82, '#d8c79e')) }],
      ['frame', 140, 20, 56, 34, { c: GILT, pic: R(0, 0, 56, 34, '#9ab0b8') + P('M0 26Q14 18 28 24T56 20V34H0Z', '#6e8a7a') + R(30, 12, 4, 12, '#efe3c6') }],
      ['fireplace', 136, 70, 64, 64, { id: 'fireplace', c: '#d8cbb2', if: '!clock>=22:00|clock>=22:15' }],
      ['fireplace', 136, 70, 64, 64, { id: 'fireplace', c: '#d8cbb2', if: 'clock>=22:00 clock<22:15' }],
      ['svg', 150, 108, 36, 20, { if: 'clock>=22:00 clock<22:15', svg: each(5, function (i) { return R(4 + i * 6, 6 + (i % 2) * 3, 7, 9, '#efe3c6', 0.4, 'transform="rotate(' + (i * 14 - 28) + ' ' + (7 + i * 6) + ' 12)"') + L('M' + (5 + i * 6) + ' 9h5M' + (5 + i * 6) + ' 11h5', '#8a6a42', 0.4); }) + E(18, 16, 16, 4, '#ff9a3a', op(0.6) + ' class="kps-fire"') }],
      // Miss Lisle's chair, nearest the fire: a footstool, a lamp, a ball of lilac wool
      ['svg', 58, 58, 22, 32, { svg: shadeLamp(22, 32, true, '#c9a0b4') }],
      ['svg', 54, 90, 22, 12, { svg: R(0, 0, 22, 12, '#8a6a42', 1) + R(10, 12, 2, 32, '#6b4a32') }],
      ['armchair', 76, 92, 52, 44, { id: 'lislechair', c: '#9a5a6a' }],
      ['svg', 84, 124, 22, 14, { svg: shadow(22, 14) + R(0, 0, 22, 8, '#b49ac6', 3) + R(2, 8, 3, 6, '#5a3826') + R(17, 8, 3, 6, '#5a3826') }],
      ['svg', 128, 112, 22, 24, { id: 'knitbag', if: 'here:lisle', svg: shadow(22, 24) + P('M2 8Q0 24 11 24Q22 24 20 8Z', '#7a5a8a') + P('M2 8H20', 'none', 'stroke="#c9a14a" stroke-width="1.6"') + L('M6 8Q11 -2 16 8', '#5a3a4a', 1.4) + L('M8 6L4 -4M13 6L17 -5', '#d9d2c4', 1) + C(11, 15, 2, '#cbb3df') }],
      ['svg', 140, 100, 16, 22, { id: 'bagwrench', if: 'here:lisle clue:wrench !al_lisle', svg: L('M2 22L12 4', '#3e454a', 3.4) + P('M9 6L8 0L12 -2L13 3L16 3L14 8Z', '#3e454a') }],
      ['svg', 120, 90, 10, 10, { svg: C(5, 5, 4.4, '#cbb3df') + L('M1.6 4Q5 2 8.4 5M2 6.6Q5 4.4 8 7.6', '#a98ac4', 0.7) + L('M9 6Q14 10 10 14', '#cbb3df', 0.8) }],
      ['armchair', 214, 92, 52, 44, { id: 'armchair', c: '#6e4a5a' }],
      // the mutoscope: an iron machine off a pier, a brass hood, a crank
      ['svg', 282, 52, 40, 86, { id: 'mutoscope', svg: shadow(40, 86) + R(6, 34, 28, 46, '#3a3236', 2) + R(2, 80, 36, 6, '#2a2427', 1) + R(4, 28, 32, 8, '#4a4246', 2) + P('M10 28Q8 6 20 4Q32 6 30 28Z', GILT) + P('M14 12Q20 8 26 12V18H14Z', '#1d1a1c') + R(11, 42, 18, 22, '#5a4f54', 1) + R(13, 44, 14, 6, '#efe3c6') + L('M15 47h10', '#7a2f38', 0.8) + L('M34 52H40V60', '#2a2427', 2) + C(40, 61, 2, GILT) + C(20, 70, 1.8, '#c9a14a') }],
      ['rug', 110, 146, 140, 30, { c: '#5a2a32' }],
      ['svg', 318, 150, 40, 40, { svg: shadow(40, 40) + E(20, 6, 20, 5, '#6b4a32') + R(18, 8, 4, 30, '#5a3826') + E(20, 38, 10, 2.4, '#5a3826') + E(14, 2, 5, 1.6, '#f3efe4') + R(11, -2, 6, 4, '#f3efe4', 1) + L('M17 -1q3 0 2 2.4', '#f3efe4', 0.9) }]
    ],
    ways: { w: [8, 100], e: [352, 100] },
    stand: [[236, 186], [290, 190], [40, 192]], who: { lisle: [100, 166] },
    at: { scrap: [170, 124] }
  };

  // the bar: sixty feet of brass rail, a long mirror, a barman's apron on its nail
  ROOMS.bar = {
    wall: '#4a2a24', paper: 'plank', floor: 'tile', floorc: '#4a3a34', y: 132, night: 0.24, nightc: '#140e18',
    glow: [[170, 70, 90, '#ffd27a'], [86, 28, 40, '#ffe3a6']],
    put: [
      ['door', -14, 52, 30, 80, { c: '#5a3826', frame: '#3a2418', glass: '#d9b25a' }],
      // the back bar: a mirror the length of the room, shelves of nearly empty bottles
      ['svg', 34, 20, 300, 64, { id: 'barmirror', svg: R(0, 0, 300, 64, GILTD, 2) + R(4, 4, 292, 56, '#6f7f86') + R(6, 6, 288, 52, '#8a9aa0') + each(5, function (i) { return P('M' + (20 + i * 60) + ' 58L' + (44 + i * 60) + ' 6H' + (52 + i * 60) + 'L' + (28 + i * 60) + ' 58Z', '#fff', op(0.14)); }) + R(6, 34, 288, 24, '#3a2a24', 0, op(0.25)) }],
      ['shelf', 40, 38, 140, 22, { c: GILTD, with: 'bottles', seed: 4 }],
      ['shelf', 190, 38, 140, 22, { c: GILTD, with: 'bottles', seed: 9 }],
      ['shelf', 40, 64, 290, 16, { c: GILTD, with: 'none' }],
      ['glasses', 50, 70, 80, 10, { n: 10 }],
      ['svg', 290, 84, 26, 40, { svg: C(13, 2, 1.4, GILT) + P('M6 4H20L24 40H2Z', '#efe9dc') + R(8, 18, 10, 6, '#e2d9c6', 1) + L('M6 4L13 1L20 4', '#c9c0ae', 0.8) }],
      ['svg', 34, 84, 300, 48, { svg: R(0, 0, 300, 48, '#3a2018') + each(10, function (i) { return R(4 + i * 30, 6, 26, 36, '#4a2a20', 1); }) }],
      ['counter', 20, 90, 262, 42, { c: '#7a4030', c2: '#b8844e' }],
      ['svg', 14, 124, 274, 10, { svg: R(0, 2, 274, 3, GILT, 1.5) + each(12, function (i) { return R(4 + i * 23.4, 4, 2, 6, GILTD); }) }],
      ['svg', 120, 70, 30, 18, { id: 'carafe', svg: P('M6 18Q0 12 6 7V2H10V7Q16 12 10 18Z', '#c98a4a', op(0.9)) + R(5, 0, 6, 2.4, GILT) + P('M18 18V8H24V18Z', '#d9e6ea', op(0.7)) + R(26, 12, 3, 6, GILT) + R(14, 2, 16, 8, '#efe3c6') + L('M16 5h12M16 7h9', '#7a2f38', 0.5) }],
      ['svg', 196, 78, 40, 10, { id: 'drawings', svg: R(0, 2, 40, 8, '#c6d4de', 4) + E(2, 6, 2, 4, '#a9bccb') + E(38, 6, 2, 4, '#dfe8ee') + L('M8 2v8M30 2v8', '#c0443e', 0.8) }],
      ['stool', 300, 102, 22, 34, { id: 'barstool', c: '#3a2418', c2: BURG }],
      ['stool', 96, 104, 20, 32, { c: '#3a2418' }],
      ['svg', 0, 0, 360, 30, { svg: pc('sconce', 80, 0, 14, 22) + pc('sconce', 270, 0, 14, 22) }],
      ['svg', 296, 140, 40, 58, { svg: shadow(40, 58) + E(20, 4, 18, 5, '#8e3b46') + R(2, 4, 36, 4, '#5a222a', 2) + L('M6 8L2 58M34 8L38 58M20 8V58', '#3a2418', 3) + L('M5 34H35', GILT, 2) }]
    ],
    ways: { w: [8, 100] },
    stand: [[180, 186], [240, 188]], who: { leonie: [150, 178] }
  };

  // the ballroom: dark but for the stage; six gilt chairs; a hundred and ninety-four more under a sheet
  ROOMS.ballroom = {
    wall: '#e3d5b4', paper: 'panel', dado: '#a88a5a', dadoh: 28, floor: 'board', floorc: '#a8804e', y: 136, night: 0.48, nightc: '#141428',
    glow: [[200, 80, 92, '#ffe2a0'], [76, 140, 46, '#ffe8b8', 'clock<20:05']],
    put: [
      // the stage, with its curtain and a lamp row
      ['svg', 132, 6, 148, 130, { svg: R(-6, -6, 160, 136, GILTD, 2) + R(0, 0, 148, 104, '#2a1c20') + R(0, 104, 148, 26, '#6b4a32') + R(0, 104, 148, 3, GILT) + each(9, function (i) { return C(10 + i * 16, 108, 1.6, '#ffe2a0'); }) }],
      ['curtain', 132, 6, 148, 98, { c: '#7a2f38', open: 1 }],
      ['spot', 168, 6, 76, 98, { c: '#ffe7b0', k: 0.2 }],
      ['piano', 200, 72, 60, 38, { id: 'piano', c: '#1f1a1a' }],
      ['svg', 224, 108, 10, 6, { id: 'pedal', svg: R(0, 2, 10, 3, GILT, 1) + R(3, 0, 4, 3, '#1f1a1a') }],
      ['stool', 216, 92, 14, 18, { c: '#1f1a1a', c2: BURG }],
      
      // the chairs nobody asked, stacked under a sheet
      ['svg', 16, 74, 106, 62, { svg: shadow(106, 62) + P('M0 62L4 14Q20 2 52 6Q84 2 102 14L106 62Z', '#e6e1d4') + L('M14 14V58M32 8V60M52 6V60M72 8V60M90 14V58', '#cfc8b6', 1) + P('M0 62Q8 54 18 62Q28 54 38 62Q48 54 58 62Q68 54 78 62Q88 54 98 62Q102 58 106 62Z', '#d6d0c0') }],
      ['svg', 294, 74, 66, 62, { svg: shadow(66, 62) + P('M0 62L4 16Q20 4 40 6Q58 6 66 14V62Z', '#e6e1d4') + L('M14 14V58M32 8V60M50 8V60', '#cfc8b6', 1) }],
      // tonight's long table, until dinner is over
      ['svg', 14, 142, 122, 32, { id: 'table', if: 'clock<20:05', svg: shadow(122, 32) + R(0, 0, 122, 10, '#f3efe4', 1) + P('M0 6H122L118 24H4Z', '#ebe4d2') + each(6, function (i) { return E(12 + i * 19.6, 4, 6, 2, '#fff') + R(11 + i * 19.6, -6, 2, 8, '#f6efdc', 0.6) + C(12 + i * 19.6, -7, 1.2, '#ffd98a'); }) + R(10, 24, 3, 8, WOOD) + R(109, 24, 3, 8, WOOD) }],
      // six gilt chairs set out before the stage
      ['svg', 150, 142, 136, 30, { id: 'chairs', svg: each(6, function (i) { return at(i * 23, 0, giltChair(18, 30)); }) }],
      ['chandelier', 40, 0, 50, 26, { c: GILT, off: 1 }], ['chandelier', 300, 0, 50, 26, { c: GILT, off: 1 }],
      // the doors: the pantry at the back, the terrace on the right
      ['door', 100, 62, 26, 74, { c: '#8a6a42', frame: '#6b4a32' }],
      ['svg', 326, 46, 34, 90, { svg: R(-3, -3, 40, 93, GILTD) + at(0, 0, snowView(34, 90, 17, true)) + R(16, 0, 2, 90, GILTD) + R(0, 44, 34, 2, GILTD) }]
    ],
    ways: { e: [352, 168], n: [113, 96], se: [342, 92] },
    stand: [[84, 190], [240, 194], [318, 192]], who: { ottilie: [178, 106], bastien: [292, 188] },
    at: { fork: [154, 110] }
  };

  // the pantry: a lamp, an ice chest, a wall of shallow drawers lined in green felt, one chair facing the door
  ROOMS.pantry = {
    wall: '#c9d6c2', paper: 'tile', floor: 'stone', floorc: '#9c968a', y: 136, night: 0.3, nightc: '#141c20',
    glow: [[180, 30, 70, '#ffe7b0']],
    put: [
      ['svg', 168, 0, 24, 34, { svg: L('M12 0V16', '#3a3a36', 1) + P('M2 26L6 16H18L22 26Z', '#2f4a3c') + E(12, 26, 10, 2, '#264034') + E(12, 28, 4, 3, '#fff2c0') }],
      ['svg', 16, 88, 68, 48, { svg: shadow(68, 48) + R(0, 6, 68, 42, '#9c7a52', 2) + R(-2, 0, 72, 8, '#b08e62', 2) + R(4, 12, 60, 30, '#8a6a46', 1) + R(10, 2, 8, 6, GILT, 1) + R(50, 2, 8, 6, GILT, 1) + R(30, 22, 8, 10, GILT, 1) + R(32, 26, 4, 3, '#3a2e22') }],
      // the silver drawers: a wall of them, one pulled out on its green felt
      ['svg', 100, 34, 150, 102, { id: 'silver', svg: R(-4, -4, 158, 106, '#6b4a32', 2) + each(30, function (i) { var x = (i % 5) * 30, y = Math.floor(i / 5) * 16.6; return R(x + 1, y + 1, 28, 14.6, '#8a6a46', 0.6) + R(x + 11, y + 6, 8, 2.4, GILT, 1); }) + R(56, 34, 40, 20, '#3f6a4a', 1) + R(58, 36, 36, 16, '#4f7a58') + P('M62 40h10l2 3-2 3H62Z', '#cfd6d8') + P('M76 40h12v2H76Z', '#e3c36a') + P('M76 46h14v2H76Z', '#cfd6d8') + R(56, 52, 40, 4, '#8a6a46') }],
      ['shelf', 262, 26, 88, 24, { c: '#6b4a32', with: 'jars', seed: 7 }],
      ['svg', 300, 30, 16, 20, { id: 'caddy', svg: R(0, 3, 16, 17, '#2f4a6a', 1) + R(-1, 0, 18, 4, '#c9a14a', 1) + R(3, 8, 10, 8, '#c9a14a', 0.6) + C(8, 12, 2, '#2f4a6a') }],
      ['table', 258, 100, 74, 36, { c: '#8a6a46' }],
      ['svg', 272, 92, 26, 9, { id: 'wagesbook', if: 'clue:pawn', svg: openBook(26, 9, '#3f5a4c') }],
      // the kitchen chair against the far wall, facing the door
      ['chair', 196, 98, 30, 40, { c: '#8a6a46', c2: '#6b4a32' }],
      
    ],
    ways: { s: [180, 190] },
    stand: [[150, 182], [290, 186]], who: { lisle: [212, 172], bastien: [100, 186] },
    at: { pawntickets: [308, 54] }
  };

  // the terrace: snow on the balustrade, Corliss spilled at the bottom of the hill, the great clock overhead
  var DIAL_DARK = 'clock>=21:20 clock<21:35 !n_named !al_lisle !n_light';
  ROOMS.terrace = {
    wall: '#2a3757', paper: 'none', floor: 'snow', floorc: '#e3eaf1', y: 142, night: 0.12, nightc: '#0d1430',
    glow: [[86, 44, 60, '#fff0c8', neg(DIAL_DARK)], [86, 120, 30, '#ffe0a0']],
    back: R(-360, -200, 1080, 300, '#24304e') + R(-360, 60, 1080, 90, '#38486e') + '<g class="kps-snow">' + (function () { var r = rnd(41); return each(70, function () { return C(r() * 360, r() * 140, 0.5 + r() * 0.7, '#fff', op(0.8)); }); })() + '</g>',
    put: [
      // Corliss, at the bottom of the hill, and the harbor
      ['svg', 150, 92, 220, 50, { svg: R(0, 34, 220, 16, '#1b2a44') + (function () { var r = rnd(23), s = '', x = 0; while (x < 220) { var w = 6 + r() * 12, h = 8 + r() * 20; s += R(x, 36 - h, w - 1, h, '#22304c') + P('M' + r1(x - 1) + ' ' + r1(36 - h) + 'L' + r1(x + w / 2) + ' ' + r1(32 - h) + 'L' + r1(x + w) + ' ' + r1(36 - h) + 'Z', '#dfe7f0'); if (r() > 0.3) s += R(x + 2, 40 - h, 1.6, 1.6, '#ffd98a'); if (r() > 0.5) s += R(x + w - 4, 44 - h, 1.6, 1.6, '#ffd98a'); x += w; } return s; })() + each(18, function (i) { return R(6 + i * 12, 42 + (i % 3), 4, 0.8, '#ffd98a', 0, op(0.5)); }) }],
      // the hotel front and its tower; the great clock forty feet up, with the gallery under it
      ['svg', -20, -10, 196, 152, { svg: R(0, 70, 196, 82, '#5a4a52') + each(4, function (i) { return R(14 + i * 46, 82, 16, 24, '#ffd98a', 1) + R(14 + i * 46, 82, 16, 2, '#efe3c6') + R(21 + i * 46, 82, 1.4, 24, '#5a4a52'); }) + R(0, 66, 196, 6, SNOW) + R(56, -10, 100, 82, '#6a5860') + R(52, 66, 108, 4, SNOW) + P('M52 -10L106 -40L160 -10Z', '#4a3a44') }],
      ['svg', 34, 6, 104, 104, { id: 'dial', if: neg(DIAL_DARK), svg: C(52, 52, 56, '#fff2c8', op(0.16)) + dialRing(52, '#f8efd2', GILTD) }],
      ['svg', 34, 6, 104, 104, { id: 'dial', if: DIAL_DARK, svg: C(52, 52, 52, '#2a2a30') + C(52, 52, 48, '#141824') + each(12, function (i) { var a = i * Math.PI / 6; return C(52 + Math.sin(a) * 40, 52 - Math.cos(a) * 40, 1.2, '#3a3a44'); }) }],
      ['clock', 34, 6, 104, 104, { c: 'none', face: 'none' }],
      ['svg', 62, 40, 46, 70, { if: 'n_light !n_named !n_lost', svg: P('M18 70V40Q14 30 18 22Q16 14 23 12Q30 13 28 22Q32 30 28 40L30 70Z', '#2a2428', op(0.78)) + L('M30 30L42 12', '#2a2428', 3, op(0.78)) + P('M40 14L38 6L44 4L46 10Z', '#2a2428', op(0.78)) }],
      ['svg', 40, 108, 92, 10, { svg: R(0, 0, 92, 3, '#2a2428') + each(12, function (i) { return R(i * 8, 0, 1.4, 10, '#2a2428'); }) + R(0, 8, 92, 2, '#2a2428') + snowCap(92) }],
      // the front doors, glass, lit
      ['svg', 64, 116, 44, 26, { svg: R(-4, -4, 52, 30, GILTD) + R(0, 0, 44, 26, '#ffe2a0') + R(21, 0, 2, 26, GILTD) + R(0, 12, 44, 2, GILTD) }],
      ['svg', -6, 96, 26, 46, { svg: R(0, 0, 26, 46, '#ffd98a') + R(12, 0, 2, 46, '#5a4a52') + R(0, 20, 26, 2, '#5a4a52') + R(-3, -3, 32, 4, SNOW) }],
      // the balustrade, a foot of snow on it
      ['svg', 150, 112, 214, 32, { id: 'balustrade', svg: R(0, 6, 214, 6, '#cfc8bc') + R(0, 26, 214, 6, '#bdb6aa') + each(18, function (i) { return P('M' + (6 + i * 12) + ' 12q-3 5 0 7t0 7h6q3-2 0-7t0-7Z', '#c9c2b4'); }) + P('M-2 7Q20 -2 50 3T110 1T170 3T216 2V8H-2Z', SNOW) }],
      ['svg', 244, 74, 26, 70, { id: 'telescope', svg: shadow(26, 70) + R(11, 28, 4, 40, '#3a3f44') + R(5, 64, 16, 5, '#2a2e32', 1) + '<g transform="rotate(-24 13 24)">' + R(-2, 18, 30, 8, GILTD, 2) + R(24, 16, 6, 12, GILT, 1.4) + R(-4, 19, 4, 6, '#2a2e32', 1) + '</g>' + C(13, 26, 3, '#2a2e32') + P('M6 2Q13 -2 20 2', SNOW) }],
      ['snowbank', 120, 150, 120, 30], ['snowbank', 300, 156, 80, 26]
    ],
    ways: { n: [86, 128], nw: [8, 118] },
    stand: [[180, 184], [140, 190], [222, 188], [300, 190]],
    at: {}
  };

  // the third floor: brown carpet, brass numbers, one lamp in two, a rope across the tower stair
  function brassNo(n) { return R(-5, -4, 10, 8, '#2a1e18', 1) + T(0, 2.6, 6, GILT, n); }
  ROOMS.corridor = {
    wall: '#b48a7c', paper: 'damask', dado: '#5a3a2c', dadoh: 28, floor: 'carpet', floorc: '#6a4a36', y: 136, night: 0.4, nightc: '#1a1220',
    glow: [[66, 46, 30, '#ffe0a0'], [190, 46, 30, '#ffe0a0'], [300, 46, 30, '#ffe0a0'], [288, 110, 30, '#ffe0a0', 'n_tray clock>=21:15 clock<21:35']],
    put: [
      // the far wall: the surgery door, the elevator gate, the tower stair, the main stairs going down, the lamps
      ['svg', 0, 0, 360, 200, { svg: pc('runner', 40, 142, 280, 40, { c: '#5a2a2a' }) + pc('door', 4, 58, 28, 78, { c: '#6b4632', frame: '#4a2e20', text: 'DR.', size: 5 }) + pc('elevator', 40, 60, 42, 76, { c: GILT, floor: 0.9 }) +
        at(172, 40, R(-3, -3, 56, 99, '#d9c8a8') + R(0, 0, 50, 96, '#2a201c') + each(7, function (i) { return R(0, 84 - i * 13, 50 - i * 4, 13, sh('#6b4a36', -0.1 + i * 0.05)) + R(0, 84 - i * 13, 50 - i * 4, 1.6, '#8a6a4a'); })) +
        at(312, 70, P('M0 66H60V30L18 66Z', '#2a1e18') + each(5, function (i) { return R(14 + i * 9, 36 + i * 6, 50, 3, '#7a5a3a'); }) + L('M2 10L60 50', '#5a3826', 3) + each(5, function (i) { return L('M' + (8 + i * 11) + ' ' + (14 + i * 7.6) + 'V' + (66), '#5a3826', 1.4); }) + C(2, 10, 3, GILT)) +
        pc('sconce', 59, 36, 14, 22) + pc('sconce', 128, 36, 14, 22, { c: '#7a6a5a' }) + pc('sconce', 183, 22, 14, 18) + pc('sconce', 266, 36, 14, 22, { c: '#7a6a5a' }) }],
      // Leonie's own door, with no number on it because everybody knows, and a light under it
      ['svg', 92, 56, 32, 80, { id: 'leoniedoor', svg: pc('door', 0, 0, 32, 80, { c: '#5a2e26', frame: '#3a1e18' }) + R(2, 78, 28, 2, '#ffe0a0', 0, op(0.9)) }],
      // the linen closet, slatted, ajar on its sheets
      ['svg', 132, 62, 32, 74, { id: 'closet', svg: R(-3, -3, 38, 77, '#e6d9c0') + R(0, 0, 32, 74, '#2a2420') + each(6, function (i) { return R(2, 6 + i * 10, 22, 6, '#efe9dc', 1) + R(2, 10 + i * 10, 22, 1.4, '#d9d0bc'); }) + P('M22 0L34 4V72L22 74Z', '#c9b48a') + each(12, function (i) { return L('M24 ' + (8 + i * 5.4) + 'L32 ' + (9 + i * 5.2), '#9a8462', 1); }) }],
      ['svg', 168, 82, 58, 30, { id: 'rope', svg: C(3, 4, 3, GILT) + C(55, 4, 3, GILT) + L('M3 4Q29 18 55 4', '#9a2f3a', 2.4) + R(20, 10, 18, 12, '#efe3c6', 0.6) + L('M23 14.4h12M23 17.4h9', '#7a2f38', 0.8) }],
      ['svg', 232, 56, 30, 80, { id: 'room14', svg: pc('door', 0, 0, 30, 80, { c: '#6b4632', frame: '#4a2e20' }) + at(15, 10, brassNo('14')) }],
      ['svg', 272, 56, 32, 80, { id: 'door12', if: '!n_tray|clock<21:15|clock>=21:35', svg: pc('door', 0, 0, 32, 80, { c: '#6b4632', frame: '#4a2e20' }) + at(16, 10, brassNo('12')) }],
      ['svg', 272, 56, 32, 80, { id: 'door12', if: 'n_tray clock>=21:15 clock<21:35', svg: pc('door', 0, 0, 32, 80, { c: '#6b4632', frame: '#4a2e20', open: 1 }) + R(10, 20, 22, 60, '#ffe0a0', 0, op(0.35)) + at(16, 10, brassNo('12')) }],
      ['svg', 276, 128, 22, 8, { if: 'n_tray', svg: E(11, 6, 11, 2.4, '#cfd6d8') + R(9, -2, 4, 7, '#c98a4a', 1, op(0.9)) }]
    ],
    ways: { w: [18, 98], in: [61, 100], d: [340, 120], e: [288, 98], u: [197, 60] },
    stand: [[204, 190], [330, 190], [70, 192]], who: { lisle: [250, 186], leonie: [154, 186] },
    at: { minnownote: [104, 134] }
  };

  // the surgery: a bedroom with the bed taken out; carbolic and peppermint; a skeleton in a homburg
  function skeleton(w, h) {
    var b = '#ece6d6', d = '#b8b09c';
    return R(w / 2 - 1, h - 6, 2, 6, '#5a5a5a') + E(w / 2, h, 9, 2, '#4a4a4a') + R(w / 2 - 0.6, 10, 1.2, h - 16, '#8a8a8a') +
      E(w / 2, 14, 5.4, 6, b) + C(w / 2 - 2, 13.6, 1.4, '#3a3530') + C(w / 2 + 2, 13.6, 1.4, '#3a3530') + R(w / 2 - 2.4, 17.4, 4.8, 2, d) +
      P('M' + (w / 2 - 6.6) + ' 9Q' + (w / 2 - 6) + ' 2 ' + w / 2 + ' 2Q' + (w / 2 + 6) + ' 2 ' + (w / 2 + 6.6) + ' 9Z', '#3a3a3e') + R(w / 2 - 10, 8, 20, 2.2, '#2a2a2e', 1.1) + R(w / 2 - 6.6, 6.4, 13.2, 1.6, '#7a2f38') +
      R(w / 2 - 0.8, 20, 1.6, 30, b) + each(5, function (i) { return L('M' + (w / 2) + ' ' + (25 + i * 4) + 'q-7 1-8 5M' + (w / 2) + ' ' + (25 + i * 4) + 'q7 1 8 5', b, 1.4); }) +
      L('M' + (w / 2 - 6) + ' 23L' + (w / 2 - 9) + ' 42L' + (w / 2 - 8) + ' 58M' + (w / 2 + 6) + ' 23L' + (w / 2 + 9) + ' 42L' + (w / 2 + 8) + ' 58', b, 1.6) +
      P('M' + (w / 2 - 7) + ' 50Q' + w / 2 + ' 46 ' + (w / 2 + 7) + ' 50L' + (w / 2 + 5) + ' 56H' + (w / 2 - 5) + 'Z', b) +
      L('M' + (w / 2 - 4) + ' 56L' + (w / 2 - 5) + ' 72L' + (w / 2 - 4) + ' ' + (h - 10) + 'M' + (w / 2 + 4) + ' 56L' + (w / 2 + 5) + ' 72L' + (w / 2 + 4) + ' ' + (h - 10), b, 1.8);
  }
  ROOMS.surgery = {
    wall: '#d2dad5', paper: 'panel', dado: '#9aa69c', dadoh: 34, floor: 'tile', floorc: '#a3ab9e', y: 136, night: 0.24, nightc: '#141c24',
    glow: [[150, 30, 60, '#fff3d0']],
    put: [
      ['svg', 140, 0, 20, 26, { svg: L('M10 0V12', '#4a4a4a', 1) + P('M2 22L6 12H14L18 22Z', '#e8ece9') + E(10, 23, 4, 2, '#fff6d6') }],
      ['sofa', 14, 98, 88, 38, { c: '#6b3a2a' }],
      ['svg', 20, 92, 26, 10, { svg: R(0, 0, 26, 10, '#efe9dc', 4) }],
      ['cabinet', 108, 54, 40, 82, { id: 'medicine', c: '#eef1ee', glass: 1 }],
      ['svg', 150, 42, 34, 94, { id: 'skeleton', svg: skeleton(34, 94) }],
      ['drawers', 190, 40, 74, 96, { id: 'files', c: '#7a8072', n: 6, cols: 3 }],
      ['window', 274, 26, 34, 54, { sky: 'snow', c: '#eef1ee' }],
      ['frame', 276, 92, 30, 22, { id: 'diploma', c: GILT, pic: R(0, 0, 30, 22, '#f3ead2') + L('M6 6h18M8 10h14M8 13h14', '#6a5a48', 0.8) + C(22, 17, 2.4, '#b4483e') }],
      ['door', 318, 58, 32, 78, { c: '#8a8f86', frame: '#6a6f66' }]
    ],
    ways: { e: [334, 100] },
    stand: [[226, 188], [292, 190]], who: { stroud: [62, 186] },
    at: { certificate: [228, 36] }
  };

  // Room 12: lilac, as neat as a drawer; a bed turned down and not got into; a chair under a sheet
  // a brass bed seen from the side, the lilac quilt turned down and not got into
  function bed12(w, h) {
    var b = '#c9a95a';
    return shadow(w, h) + L('M4 ' + h + 'V4M14 ' + h + 'V4M4 6H14M4 16H14M4 26H14', b, 2) + C(4, 3, 2.4, b) + C(14, 3, 2.4, b) + each(3, function (i) { return L('M' + (6.6 + i * 2.6) + ' 6V' + (h * 0.5), b, 1); }) +
      L('M' + (w - 4) + ' ' + h + 'V' + (h * 0.32) + 'M' + (w - 14) + ' ' + h + 'V' + (h * 0.32) + 'M' + (w - 14) + ' ' + (h * 0.36) + 'H' + (w - 4), b, 2) + C(w - 4, h * 0.3, 2.2, b) + C(w - 14, h * 0.3, 2.2, b) +
      R(12, h * 0.5, w - 24, h * 0.2, '#efe9f2', 2) + P('M14 ' + (h * 0.46) + 'Q16 ' + (h * 0.36) + ' 34 ' + (h * 0.38) + 'Q40 ' + (h * 0.44) + ' 38 ' + (h * 0.52) + 'H14Z', '#fbf8fc') +
      P('M46 ' + (h * 0.48) + 'H' + (w - 14) + 'V' + (h * 0.82) + 'Q' + (w * 0.6) + ' ' + (h * 0.86) + ' 46 ' + (h * 0.8) + 'Z', '#a98ac4') + P('M40 ' + (h * 0.48) + 'H58L50 ' + (h * 0.8) + 'H38Z', '#f6f2f8') + L('M58 ' + (h * 0.48) + 'L50 ' + (h * 0.8), '#d8cce0', 1) +
      R(12, h * 0.7, w - 24, h * 0.12, '#8a6a9a') + L('M12 ' + (h * 0.84) + 'H' + (w - 12), b, 1.6);
  }
  var OUT = 'clock>=21:15 clock<21:35 !al_lisle';
  ROOMS.room12 = {
    wall: '#c6b2d4', paper: 'stripe', dado: '#8a6a9a', dadoh: 26, floor: 'carpet', floorc: '#8a7496', y: 136, night: 0.26, nightc: '#1c1428',
    glow: [[270, 84, 50, '#ffe0a0']],
    put: [
      ['door', 6, 58, 30, 78, { c: '#7a5a6a', frame: '#5a3e4e' }],
      ['svg', 40, 96, 16, 40, { id: 'canestand', svg: shadow(16, 40) + P('M2 16H14L12 40H4Z', '#eef0f2') + L('M3 22H13M3.4 30H12.6', '#6f8fbf', 1.2) + (''), if: neg(OUT) }],
      ['svg', 40, 70, 16, 66, { id: 'canestand', if: OUT, svg: L('M9 70V4', '#1d1a1a', 2.2) + L('M9 4Q9 0 13 1', '#1d1a1a', 2.2) + R(7.6, 10, 2.8, 3, '#d9dde0') + at(0, 26, shadow(16, 40) + P('M2 16H14L12 40H4Z', '#eef0f2') + L('M3 22H13M3.4 30H12.6', '#6f8fbf', 1.2)) }],
      ['trunk', 62, 110, 48, 26, { id: 'trunk', c: '#7a8a96', if: '!n_trunk' }],
      ['svg', 62, 96, 48, 40, { id: 'trunk', if: 'n_trunk', svg: shadow(48, 40) + R(0, 14, 48, 26, '#7a8a96', 2) + P('M0 14L4 0H44L48 14Z', '#5a6a76') + R(4, 10, 40, 8, '#6a4a3a', 3) + P('M8 12Q14 4 22 12', '#8a6a4a') + E(32, 12, 8, 3, '#2a2428') + R(18, 22, 12, 3, GILT) }],
      ['armchair', 112, 94, 44, 42, { c: '#9a7aa6' }],
      ['window', 186, 22, 46, 48, { sky: 'snow', drape: '#8a6a9a' }],
      ['svg', 158, 80, 104, 56, { id: 'bed', svg: bed12(104, 56) }],
      ['svg', 262, 100, 24, 36, { svg: shadow(24, 36) + R(0, 0, 24, 36, '#8a6a7a', 1) + R(2, 6, 20, 10, '#7a5a6a', 1) + C(12, 11, 1.2, GILT) }],
      ['svg', 264, 72, 14, 28, { svg: shadeLamp(14, 28, true, '#d9b8e0') }],
      ['svg', 278, 88, 12, 12, { id: 'kettle', svg: E(6, 11, 5, 1.4, '#3a3a3a') + P('M1 10Q0 3 6 3Q12 3 11 10Z', '#c9a14a') + L('M11 6Q14 6 13 3', '#c9a14a', 1) + R(5, 1, 2, 2, '#3a3a3a') + E(6, 12, 2, 1, '#6fa0ff', op(0.7)) }],
      ['svg', 290, 88, 46, 48, { id: 'sheetchair', svg: shadow(46, 48) + P('M4 48Q0 20 6 10Q10 0 23 0Q36 0 40 10Q46 20 42 48Z', '#f3f1ea') + P('M4 48Q8 30 4 22M42 48Q38 32 42 22M14 6Q20 16 18 48M30 8Q26 20 30 48', 'none', 'stroke="#d8d4c8" stroke-width="1"') }],
      ['rug', 120, 150, 150, 28, { c: '#9a7aa6' }]
    ],
    ways: { w: [21, 100] },
    stand: [[160, 192], [256, 194]], who: { lisle: [216, 188] },
    at: { settlement: [88, 104, 'n_trunk'] }
  };

  // the works: the great wheel, the case beside it, the back of the dial as big as a dance floor
  var LIGHT = 'n_light !n_named !n_lost';
  function wheel(w) {
    var r = w / 2;
    return C(r, r, r, 'none', 'stroke="' + GILT + '" stroke-width="5"') + C(r, r, r - 6, 'none', 'stroke="' + GILTD + '" stroke-width="1.4"') +
      each(60, function (i) { var a = i * Math.PI / 30; return L('M' + r1(r + Math.cos(a) * r) + ' ' + r1(r + Math.sin(a) * r) + 'L' + r1(r + Math.cos(a) * (r + 3.4)) + ' ' + r1(r + Math.sin(a) * (r + 3.4)), GILT, 2); }) +
      each(6, function (i) { var a = i * Math.PI / 3; return L('M' + r + ' ' + r + 'L' + r1(r + Math.cos(a) * (r - 4)) + ' ' + r1(r + Math.sin(a) * (r - 4)), GILTD, 3); }) + C(r, r, 9, GILT) + C(r, r, 3.4, '#3a2e22');
  }
  function clockCase(w, h, open) {
    var c = '#4a3020';
    return shadow(w, h) + R(0, 6, w, h - 6, c, 1) + P('M-2 8Q' + w / 2 + ' -6 ' + (w + 2) + ' 8Z', sh(c, 0.12)) + R(-2, h - 8, w + 4, 8, sh(c, -0.2), 1) +
      (open ? R(4, 14, w - 8, h - 28, '#1c140e') + L('M' + w / 2 + ' 16V' + (h * 0.66), GILT, 1.4) + C(w / 2, h * 0.68, 5, GILT) + each(8, function (i) { return L('M' + (6 + i * 2.4) + ' 22v7', '#efe9dc', 0.8); }) + L('M5 24.4L25 27', '#efe9dc', 0.8) + R(8, h * 0.4, 14, 10, '#efe3c6', 0.6, 'transform="rotate(-6 15 ' + (h * 0.45) + ')"') + R(w - 12, 34, 7, 4, GILTD) + P('M' + (w - 4) + ' 14L' + (w + 10) + ' 10V' + (h - 10) + 'L' + (w - 4) + ' ' + (h - 14) + 'Z', sh(c, 0.06))
        : R(5, 16, w - 10, h - 32, sh(c, -0.12), 1) + R(9, 22, w - 18, h * 0.4, sh(c, -0.2), 1) + C(w - 9, h * 0.52, 1.8, GILT) + R(w - 9.6, h * 0.52, 1.2, 3, '#120c08'));
  }
  var TOOLS = R(0, 0, 44, 50, '#8a6a46', 1) + L('M6 6V22M4 6h4', '#5a6268', 1.6) + L('M14 6L20 22', '#5a6268', 2) + L('M28 6V20', '#5a6268', 2) + C(28, 22, 2.6, '#5a6268') + L('M36 6L40 18', '#5a6268', 1.6);
  ROOMS.works = {
    wall: '#6e5242', paper: 'brick', floor: 'board', floorc: '#4a3828', y: 138, night: 0.38, nightc: '#120c14',
    glow: [[310, 66, 80, '#fff1c8', neg(DIAL_DARK)], [260, 86, 34, '#ffe0a0'], [310, 66, 110, '#ffffff', LIGHT]],
    dim: [[DIAL_DARK, 0.62], [LIGHT, 0.18]],
    put: [
      // the stair down, the glow round the dial, the hook the lantern hangs on
      ['svg', 0, 0, 360, 200, { svg: C(310, 68, 66, '#fff2c8', op(0.18)) + pc('down', 6, 146, 60, 30, { c: '#4a3828' }) + at(70, 84, L('M5 0V4Q5 7 2 7', '#5a6268', 1.4)) }],
      // the back of the dial, numbers the wrong way round: lit, out, or blazing with one lamp and three trays
      ['dialback', 250, 8, 120, 120, { id: 'dialback', c: '#efe3bc', if: neg(DIAL_DARK) + ' ' + neg(LIGHT) }],
      ['dialback', 250, 8, 120, 120, { id: 'dialback', c: '#3a3640', if: DIAL_DARK }],
      ['svg', 250, 8, 120, 120, { id: 'dialback', if: LIGHT, svg: pc('dialback', 0, 0, 120, 120, { c: '#ffffff' }, 1290) + at(40, 32, P('M18 70V40Q14 30 18 22Q16 14 23 12Q30 13 28 22Q32 30 28 40L30 70Z', '#5a5058', op(0.5)) + L('M18 30L6 12', '#5a5058', 3, op(0.5))) }],
      // the great wheel, slow
      ['svg', 104, 26, 104, 104, { id: 'wheel', svg: '<g class="kps-turn" style="transform-origin:52px 52px;animation-duration:240s">' + wheel(104) + '</g>' }],
      // its post, the little glass door to the gallery, the workbench
      ['svg', 0, 0, 360, 200, { svg: at(150, 76, R(0, 0, 8, 62, '#3a2a20') + R(-6, 56, 20, 6, '#2a1e16')) + at(330, 78, R(-3, -3, 32, 63, '#3a2a20') + snowView(26, 60, 31, true) + R(12, 0, 2, 60, '#3a2a20') + R(0, 28, 26, 2, '#3a2a20') + C(4, 32, 1.4, GILT)) + pc('workbench', 236, 98, 74, 40, { c: '#8a6440' }) }],
      // the log cabinet, forty red books
      ['svg', 12, 48, 44, 90, { id: 'cabinet', svg: shadow(44, 90) + R(0, 0, 44, 88, '#5a3a26', 1) + R(3, 4, 38, 78, '#2a1e16') + each(4, function (j) { return R(3, 22 + j * 19, 38, 2, '#5a3a26') + each(9, function (i) { return (j === 1 && i === 3) ? '' : R(5 + i * 4, 6 + j * 19, 3.4, 15, ['#a8443c', '#8a3a32', '#b4504a'][(i + j) % 3]) + R(5 + i * 4, 10 + j * 19, 3.4, 1, GILT); }); }) + R(3, 4, 38, 78, '#9ab0b8', 0, op(0.22)) + C(38, 46, 1.4, GILT) }],
      ['svg', 26, 66, 10, 18, { id: 'book1899', if: 'n_books clue:hollow', svg: R(0, 0, 4, 16, '#b4504a', 0, 'transform="rotate(-14 2 16)"') + R(-1, 4, 3.4, 1, GILT, 0, 'transform="rotate(-14 2 16)"') }],
      // the tool board, every tool in its white outline, the biggest outline empty until the rail is mended
      ['svg', 62, 28, 44, 50, { id: 'toolboard', if: '!n_railfix', svg: TOOLS + L('M8 46L28 30', '#efe9dc', 5) + L('M8 46L28 30', '#8a6a46', 2.4) + C(31, 27, 6, '#efe9dc') + C(31, 27, 4, '#8a6a46') + P('M31 27L40 20L36 18Z', '#8a6a46') }],
      ['svg', 62, 28, 44, 50, { id: 'toolboard', if: 'n_railfix', svg: TOOLS + L('M8 46L28 30', '#3e454a', 3.4) + C(31, 27, 5.4, '#3e454a') + P('M31 27L40 20L36 18Z', '#8a6a46') }],
      // the tall case against the wheel: shut, or open on its pendulum, its crank, its chalk and a note
      ['svg', 184, 26, 32, 112, { id: 'clockcase', if: '!n_case', svg: clockCase(32, 112, false) }],
      ['svg', 184, 26, 32, 112, { id: 'clockcase', if: 'n_case', svg: clockCase(32, 112, true) }],
      ['svg', 189, 70, 8, 8, { id: 'casenail', if: 'has:cabinetkey', svg: C(4, 4, 3.4, '#f3d98a', op(0.5)) + C(4, 4, 1.4, '#9aa6ad') }],
      ['crate', 218, 112, 26, 26, { id: 'crate', c: '#8a6a46', if: '!n_finale !n_wind' }],
      ['svg', 250, 74, 16, 24, { id: 'lamp', svg: R(5, 18, 6, 6, '#3a3f44', 1) + R(2, 22, 12, 2, '#2a2e32') + P('M3 18L5 6H11L13 18Z', '#5a6268') + E(8, 6, 3, 1.6, '#ffe7b0') + C(8, 12, 2, '#fff2c8', op(0.8)) }],
      ['svg', 246, 70, 24, 30, { id: 'cloth', if: 'n_set clock>=21:20 clock<21:30 !n_named !al_lisle !n_light !n_lightwaste', svg: P('M2 30Q0 10 12 2Q24 10 22 30Z', '#efe9dc') + L('M2 30Q12 26 22 30', '#fff6c0', 1.6) + L('M8 10Q10 20 7 28M15 8Q16 20 17 28', '#d6cdb8', 0.8) }],
      ['svg', 246, 70, 24, 30, { id: 'clothwait', if: 'n_set !n_light', svg: P('M2 30Q0 10 12 2Q24 10 22 30Z', '#efe9dc') + L('M8 10Q10 20 7 28M15 8Q16 20 17 28', '#d6cdb8', 0.8) }],
      ['svg', 268, 82, 30, 18, { if: 'n_set', svg: E(6, 10, 6, 8, '#d8dde0', 'transform="rotate(-20 6 10)"') + E(16, 9, 6, 8, '#e4e8ea', 'transform="rotate(-10 16 9)"') + E(26, 9, 5, 8, '#d0d6da') }]
    ],
    ways: { d: [34, 166], out: [343, 100] },
    stand: [[110, 188], [256, 194], [176, 196]], who: { abel: [150, 186], lisle: [306, 192] },
    at: { log1909: [26, 72, '!n_books'], dancecard: [196, 106, 'n_case'], ownnote: [204, 60, 'n_case'], lantern: [75, 100], oilcan: [292, 94] }
  };

  // the gallery: forty feet of iron grating, the dial at your back, Corliss and the weather in front
  var LOOSE = 'clock>=21:35 !al_lisle !n_railfix';
  ROOMS.gallery = {
    wall: '#24304e', paper: 'none', floor: 'grate', floorc: '#3a3f48', y: 150, night: 0.14, nightc: '#0d1430', skirt: '#2a2e36',
    back: R(-360, -200, 1080, 260, '#1f2a48') + R(-360, 60, 1080, 90, '#34446a') + '<g class="kps-snow">' + (function () { var r = rnd(57); return each(80, function () { return C(r() * 360, r() * 150, 0.5 + r() * 0.7, '#fff', op(0.85)); }); })() + '</g>',
    glow: [[40, 40, 120, '#fff2c8', neg(DIAL_DARK)]],
    put: [
      // the lights of Corliss, far below, and the harbor
      ['svg', 120, 96, 250, 50, { id: 'lights', svg: R(0, 30, 250, 20, '#16223c') + (function () { var r = rnd(61), s = ''; for (var i = 0; i < 120; i++) s += R(r() * 250, 4 + r() * 32, 1.4, 1.4, ['#ffd98a', '#ffe9b4', '#f6c070'][i % 3], 0, op(0.6 + r() * 0.4)); return s; })() + each(20, function (i) { return R(4 + i * 12.4, 40 + (i % 3) * 2, 5, 0.8, '#ffd98a', 0, op(0.45)); }) }],
      // the great dial, so close you could put your hand flat on it
      ['svg', -150, -120, 300, 300, { svg: C(150, 150, 156, '#fff2c8', op(0.14)) + dialRing(150, '#f6ecd0', GILTD), if: neg(DIAL_DARK) }],
      ['svg', -150, -120, 300, 300, { svg: C(150, 150, 150, '#2a2a30') + C(150, 150, 138, '#151926'), if: DIAL_DARK }],
      ['clock', -150, -120, 300, 300, { c: 'none', face: 'none' }],
      ['svg', 10, 84, 26, 66, { svg: R(-3, -3, 32, 69, '#3a3a40') + R(0, 0, 26, 66, '#ffe2a0', 0, op(0.9)) + R(12, 0, 2, 66, '#3a3a40') + R(0, 30, 26, 2, '#3a3a40') }],
      // the rail: iron posts and a single bar; two bolts out at the loose post, late
      ['svg', 0, 112, 360, 40, { id: 'rail', if: neg(LOOSE), svg: R(0, 0, 360, 3.4, '#2a2e36', 1.6) + snowCap(360) + each(13, function (i) { return R(20 + i * 28, 0, 3, 40, '#2a2e36') + R(18 + i * 28, 34, 7, 5, '#1f2228') + C(21.5 + i * 28, 36, 0.9, '#8a8f96'); }) + R(0, 20, 360, 2, '#2a2e36') }],
      ['svg', 0, 112, 360, 40, { id: 'rail', if: LOOSE, svg: R(0, 0, 200, 3.4, '#2a2e36', 1.6) + R(232, 4, 128, 3.4, '#2a2e36', 1.6) + P('M200 0L232 4V7.4L200 3.4Z', '#2a2e36') + snowCap(200) + each(13, function (i) { return i === 7 ? '' : R(20 + i * 28, 0, 3, 40, '#2a2e36') + R(18 + i * 28, 34, 7, 5, '#1f2228') + C(21.5 + i * 28, 36, 0.9, '#8a8f96'); }) + '<g transform="rotate(9 217 38)">' + R(216, 2, 3, 38, '#2a2e36') + '</g>' + R(212, 34, 9, 5, '#1f2228') + C(222, 44, 1.2, '#8a8f96') + R(0, 20, 200, 2, '#2a2e36') + R(232, 21, 128, 2, '#2a2e36') }],
      // snow on the grating, and small footprints, with no stick beside them
      ['svg', -10, 150, 380, 50, { svg: P('M0 4Q60 -2 120 3T240 2T380 4V12H0Z', SNOW, op(0.85)) + P('M0 40Q80 34 180 40T380 38V50H0Z', SNOW, op(0.7)) }],
      ['svg', 40, 156, 200, 26, { id: 'prints', if: LOOSE, svg: each(9, function (i) { var x = i * 22, y = (i % 2) * 8; return E(x + 6, y + 6, 2.2, 3.6, '#8a9ab2', op(0.8) + ' transform="rotate(-70 ' + (x + 6) + ' ' + (y + 6) + ')"') + E(x + 11, y + 6, 1.6, 1.8, '#8a9ab2', op(0.8)); }) }]
    ],
    ways: { in: [23, 116] },
    stand: [[110, 186], [290, 188]], who: { leonie: [260, 180], lisle: [180, 182] },
    at: { redwool: [216, 128] }
  };

  // the cover: the great clock at a minute to midnight, over the snow and the lit hotel
  ROOMS.cover = {
    wall: '#1c2644', paper: 'none', floor: 'snow', floorc: '#dfe7f0', y: 176, night: 0.1, nightc: '#0a1028',
    back: R(-360, -200, 1080, 300, '#18213c') + R(-360, 100, 1080, 100, '#2c3a60') + '<g class="kps-snow">' + (function () { var r = rnd(73); return each(110, function () { return C(r() * 360, r() * 176, 0.5 + r() * 0.9, '#fff', op(0.6 + r() * 0.4)); }); })() + '</g>',
    glow: [[180, 70, 90, '#fff0c8'], [180, 150, 70, '#ffd98a']],
    put: [
      ['svg', 0, 140, 360, 40, { svg: (function () { var r = rnd(19), s = ''; for (var i = 0; i < 70; i++) s += R(r() * 360, 14 + r() * 24, 1.3, 1.3, '#ffd98a', 0, op(0.5 + r() * 0.5)); return s; })() }],
      // the hotel: two long wings with their lamps lit, and the tower between
      ['svg', 0, 104, 360, 76, { svg: R(0, 26, 360, 50, '#4a3a46') + P('M0 26L20 12H120L136 26Z', '#3a2c38') + P('M224 26L240 12H340L360 26Z', '#3a2c38') + P('M0 26L20 12H120L136 26', 'none', 'stroke="' + SNOW + '" stroke-width="3"') + P('M224 26L240 12H340L360 26', 'none', 'stroke="' + SNOW + '" stroke-width="3"') + each(18, function (i) { var x = 8 + i * 20; return (x > 128 && x < 228) ? '' : R(x, 34, 8, 12, '#ffd98a', 1) + R(x, 54, 8, 12, i % 3 ? '#ffd98a' : '#6a5860', 1); }) }],
      ['svg', 120, -4, 120, 184, { svg: R(8, 20, 104, 164, '#5a4852') + P('M0 24L60 -10L120 24Z', '#3a2c38') + P('M0 24L60 -10L120 24', 'none', 'stroke="' + SNOW + '" stroke-width="3"') + R(46, 140, 28, 40, '#ffe2a0') + R(59, 140, 2, 40, GILTD) + R(4, 132, 112, 4, SNOW) + R(30, 112, 12, 18, '#ffd98a', 1) + R(78, 112, 12, 18, '#ffd98a', 1) }],
      ['svg', 124, 32, 112, 112, { svg: C(56, 56, 64, '#fff2c8', op(0.2)) + dialRing(56, '#f8efd2', GILTD) }],
      ['clock', 124, 32, 112, 112, { c: 'none', face: 'none', min: 1439 }],
      ['svg', 130, 142, 100, 12, { svg: R(0, 0, 100, 3, '#2a2428') + each(14, function (i) { return R(i * 7.4, 0, 1.4, 11, '#2a2428'); }) + R(0, 9, 100, 2, '#2a2428') + snowCap(100) }],
      ['svg', 214, 128, 8, 14, { svg: C(4, 8, 7, '#ffd98a', op(0.35) + ' class="kps-fire"') + R(2, 6, 4, 6, '#ffe7a0', 0.6) + L('M2 6Q4 3 6 6', '#2a2428', 0.8) }],
      ['snowbank', -20, 164, 160, 24], ['snowbank', 220, 166, 170, 22]
    ],
    ways: {}, stand: []
  };

  var FOLK = {
    abel: { c: '#7a2f38', buttons: 2, hair: '#e6e2da', beard: 'mustache', beardc: '#f4f1ea', hat: 'peaked', hatc: '#7a2f38', band: GILT, build: 'slim', legs: '#3a2626', pose: 'behind', collar: '#7a2f38' },
    leonie: { c: '#5d7290', c2: '#efe6d2', skirt: true, legs: '#4f6480', collar: '#f2ead6', hair: '#bcb7ae', cut: 'bun', build: 'slim', pose: 'down', patch: '#d9b25a' },
    lisle: { c: '#b49ac6', skirt: true, legs: '#a68ab8', hair: '#f4f1ec', cut: 'curly', build: 'slim', pose: 'cane', canec: '#1d1a1a', gloves: '#cbb3df', scarf: '#d8c6e6', sash: '#c6aed8' },
    thorne: { c: '#3a3a46', shirt: '#f3efe4', tie: '#8a2f38', vest: '#5a4a3a', hair: '#2a2420', cut: 'slick', build: 'stout', legs: '#2e2e38', pose: 'hips' },
    bastien: { c: '#1f1c21', shirt: '#f3efe4', tie: 'bow', tiec: '#f3efe4', vest: '#f3efe4', coat: true, hair: '#121014', cut: 'slick', beard: 'mustache', build: 'slim', gloves: true, legs: '#1a181c', pose: 'raised', hold: '<g><ellipse cx="0" cy="2" rx="9" ry="2" fill="#d8dde0"/><ellipse cx="0" cy="1.4" rx="7" ry="1.2" fill="#eef1f2"/></g>' },
    stroud: { c: '#6e7472', coat: true, shirt: '#f3efe4', tie: '#5f8a7a', hair: '#aaa8a2', cut: 'short', legs: '#4a4e4c', pose: 'folded', stern: false },
    ottilie: { c: '#3f8a5c', skirt: true, legs: '#357650', hair: '#2a1e1a', cut: 'bob', skin: '#d9ab86', earring: true, build: 'slim', pose: 'hold', hold: '<g><rect x="-5" y="-4" width="10" height="7" rx="1.6" fill="#2f6a46"/><path d="M-3-4q3-3 6 0" fill="none" stroke="#2f6a46" stroke-width="1"/><rect x="-1" y="-1.4" width="2" height="1.6" fill="#c8a04a"/></g>' }
  };

  Scene.add('meridian', ROOMS, FOLK);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
