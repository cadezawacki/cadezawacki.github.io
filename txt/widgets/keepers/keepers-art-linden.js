/* The Linden Bridge — portraits and objects for the second Keepers story.
 * Plain browser script: load it after keepers-art.js. It adds a 'linden' set to
 * window.__KeepersArt with __KeepersArt.add('linden', { portraits, items }).
 * In node it loads keepers-art.js itself first, so tests can require it directly.
 * Same conventions as the shared art: 64×64 portraits, 32×32 items, strokes in
 * currentColor, at most one pastel accent fill per drawing, moods through face(). */
(function (root) {
  'use strict';
  var Art = root && root.__KeepersArt;
  if (!Art && typeof module !== 'undefined' && module.exports && typeof require === 'function') Art = require('./keepers-art.js');
  if (!Art || typeof Art.add !== 'function') return;

  var COL = {
    mila: '#a8c6f0', feliks: '#ecc879', dorota: '#c7b7ea', teodor: '#a6dcc0', konrad: '#d9c08a', ines: '#f5d565',
    emil: '#a9d1a0', sasha: '#8fd3d0', rosa: '#f5a48f', kasia: '#f7a866', pavel: '#ef9a9a'
  };
  // winter coat shoulders, shared by several people
  var SHOULDERS = 'M6 64C6.8 53.6 13.4 48.4 24 46.2M58 64C57.2 53.6 50.6 48.4 40 46.2';

  var portraits = {
    // Mila — headscarf, round glasses, a plain coat buttoned to the throat
    mila: function (m, k) {
      var c = COL.mila;
      return [
        k.A('M21.4 27.4C20.4 17 25 11.4 32 11.4C39 11.4 43.6 17 42.6 27.4C41.6 22.6 38.8 19.6 32 19.4C25.2 19.6 22.4 22.6 21.4 27.4Z', c),
        k.P('M21.4 27.4C21.6 33.6 24.6 39 28.6 41.6M42.6 27.4C42.4 33.6 39.4 39 35.4 41.6'),
        k.P('M28.6 41.6Q32 44 35.4 41.6M30.6 43L28.8 47.6M33.4 43L35.6 47.2'),
        k.P(k.jaw(32, 26, 39, 8.6)),
        k.face(m, { by: 24, mw: 2.2 }),
        k.C(28, 27.6, 2.8), k.C(36, 27.6, 2.8), k.P('M30.8 27.3Q32 26.5 33.2 27.3', { sw: 1.2 }),
        k.P(SHOULDERS),
        k.P('M24 46.2L28.4 50.6M40 46.2L35.6 50.6M28.4 50.6Q32 52.4 35.6 50.6M32 52V64'),
        k.D(34.4, 56, 0.9), k.D(34.4, 60.6, 0.9),
        k.thin('M13.6 57.4c.6 1.6 1.8 2.4 3.4 2.6', 0.9)
      ].join('');
    },

    // Feliks — porter’s cap with gold braid, a magnificent white mustache, jacket buttoned high, brass badge
    feliks: function (m, k) {
      var c = COL.feliks;
      return [
        k.P('M23 20.4L24 11.8H40L41 20.4'), k.P('M21 20.6H43', { sw: 1.8 }),
        k.thin('M23.6 15.8H40.4M23.4 17.6H40.6', 0.9),
        k.P(k.jaw(32, 21.4, 39.6, 9.2)), k.ears(32, 9.2, 24.6),
        k.face(m, { ey: 26.4, by: 23.4, my: 35.4, mw: 2.1, nose: 'round' }),
        k.P('M32 31.6C29.4 30.4 26 31.2 24 34C27 34.2 29.6 33.6 32 32.4C34.4 33.6 37 34.2 40 34C38 31.2 34.6 30.4 32 31.6Z', { f: 'currentColor', fo: '.16' }),
        k.neck(32, 3.4, 39, 41.4),
        k.P('M26.4 41.2H37.6V45.4H26.4Z'),
        k.P(SHOULDERS), k.P('M26.4 45.4L24 46.2M37.6 45.4L40 46.2M32 45.4V64'),
        k.D(32, 50, 1), k.D(32, 55, 1), k.D(32, 60, 1),
        k.A('M39 50.4H46V55.4H39Z', c), k.thin('M40.4 52.9H44.6', 0.9)
      ].join('');
    },

    // Dorota — silver hair swept up with a comb, pearl earrings, a fur collar
    dorota: function (m, k) {
      var c = COL.dorota;
      return [
        k.P('M26.6 13.6C26.2 9.6 37.8 9.6 37.4 13.6C37 16 27 16 26.6 13.6Z'),
        k.thin('M28.4 10.8l1-2M30.8 10.2l.6-2.2M33.2 10.2l.2-2.2M35.6 10.8l-.4-2', 1),
        k.P('M22.6 26.4C21.4 18.6 25.6 14.4 32 14.4C38.4 14.4 42.6 18.6 41.4 26.4'),
        k.thin('M25.2 21C27 17.4 29.4 15.8 31.4 15.4M38.8 21C37 17.4 34.6 15.8 32.6 15.4', 1),
        k.P(k.jaw(32, 25, 39, 9)), k.ears(32, 9, 26.4),
        k.face(m, { eyes: 'lined', by: 23.8, mw: 2.1 }),
        k.AC(22.6, 31.6, 1.4, c), k.AC(41.4, 31.6, 1.4, c),
        k.neck(32, 3.4, 37.8, 41.6),
        k.P(k.curlsD(32, 46, 14.6, 5, 180, 360, 9, 1.4)),
        k.P('M17.4 46C21 50.6 27 51.8 32 51.8C37 51.8 43 50.6 46.6 46'),
        k.P('M4 64C5 54.6 10.4 49.6 17.6 47.6M60 64C59 54.6 53.6 49.6 46.4 47.6'),
        k.thin('M32 51.8V64', 1)
      ].join('');
    },

    // Teodor — a soft brimmed hat, tired eyes, a long scarf
    teodor: function (m, k) {
      var c = COL.teodor;
      return [
        k.P('M24.6 18C24.4 11.4 39.6 11.4 39.4 18'), k.thin('M28.4 12.8Q32 14.6 35.6 12.8', 1),
        k.P('M24.6 18H39.4', { sw: 2 }),
        k.P('M17.4 20.4C23.6 17.2 40.4 17.2 46.6 20.4'),
        k.P(k.jaw(32, 21.2, 39.4, 8.8)), k.ears(32, 8.8, 24.8),
        k.face(m, { eyes: 'tired', ey: 27, by: 24, mw: 2.2 }),
        k.thin('M24.8 31.6q1 1.4 2.4 1.8M39.2 31.6q-1 1.4 -2.4 1.8', 0.9),
        k.neck(32, 3.4, 38.6, 41),
        k.A('M24.6 40.6C28.4 43.6 35.6 43.6 39.4 40.6L40.6 45C36 48 28 48 23.4 45Z', c),
        k.A('M35.2 46.6L37.8 61.4L33.4 62.4L31.4 47.2Z', c),
        k.P(SHOULDERS), k.P('M24 46.2L27.4 56M40 46.2L38.6 50')
      ].join('');
    },

    // Konrad — a crew cut gone white, heavy brows, an old scar, a ribbed turtleneck
    konrad: function (m, k) {
      var c = COL.konrad;
      return [
        k.P('M22.2 23.4C21.8 16.2 25.6 12.8 32 12.8C38.4 12.8 42.2 16.2 41.8 23.4'),
        k.thin('M25 16.6v-1.8M28 14.8v-1.8M31 14.2v-1.8M34 14.2v-1.8M37 14.8v-1.8M40 16.6v-1.8', 1),
        k.P(k.jaw(32, 22.4, 39.8, 9.8)), k.ears(32, 9.8, 25.6),
        k.face(m, { browW: 2.2, by: 23.6, mw: 2.6 }),
        k.thin('M37.4 30.4l3.2 2.8M38.2 32l.9-.9M39.6 33.2l.9-.9', 1),
        k.A('M26.4 38.8H37.6V45.6H26.4Z', c),
        k.thin('M28.6 39.2v6M31 39.2v6M33.4 39.2v6M35.8 39.2v6', 0.9),
        k.P('M6 64C6.8 53.6 13 48 26.4 45.6M58 64C57.2 53.6 51 48 37.6 45.6'),
        k.thin('M20 54.4V64M44 54.4V64', 1)
      ].join('');
    },

    // Ines — center-parted hair in a long braid, headphones round her neck, a cardigan
    ines: function (m, k) {
      var c = COL.ines;
      return [
        k.P('M22.6 27C21.8 18.2 25.8 13.8 32 13.8C38.2 13.8 42.2 18.2 41.4 27'),
        k.thin('M32 14v5.2M29.6 14.4C27 16 25.4 19 25 22.6M34.4 14.4C37 16 38.6 19 39 22.6', 1),
        k.P(k.jaw(32, 25.4, 39, 9)),
        k.P('M41.2 27.6C42.8 31.6 42.4 35.4 41.4 39'),
        k.P(k.cableD(40, 39, 3, 3.6, 5), { sw: 1.2 }),
        k.thin('M40.6 57.4l1.4 3M42.4 57.4l-.6 3.2', 1),
        k.face(m, { by: 24, mw: 2.2 }),
        k.neck(32, 3.4, 37.8, 41.6),
        k.P('M24.6 43.6C26.6 48.4 37.4 48.4 39.4 43.6'),
        k.AC(23.6, 42.4, 3, c), k.AC(40.4, 42.4, 3, c),
        k.P(SHOULDERS), k.P('M27.2 47.6L32 58.6L36.8 47.6'), k.D(32, 61.2, 0.9)
      ].join('');
    },

    // Emil — bald with a white fringe, round spectacles, a bow tie, a chess knight in hand
    emil: function (m, k) {
      var c = COL.emil;
      return [
        k.P('M32 13.6C38 13.6 41.6 18.2 41.6 25.4C41.6 32.6 37 38.8 32 38.8C27 38.8 22.4 32.6 22.4 25.4C22.4 18.2 26 13.6 32 13.6Z'),
        k.P('M22.6 21.8C20.4 21.8 19.6 24.2 20.8 25.6C19.6 26.8 20.2 29.2 22.4 29.2M41.4 21.8C43.6 21.8 44.4 24.2 43.2 25.6C44.4 26.8 43.8 29.2 41.6 29.2'),
        k.thin('M28.4 17.6Q32 16.6 35.6 17.6', 0.9),
        k.C(28, 27, 2.9), k.C(36, 27, 2.9), k.P('M30.9 26.8Q32 26 33.1 26.8M25.1 26.6L22.8 25.8M38.9 26.6L41.2 25.8', { sw: 1.2 }),
        k.face(m, { ey: 27, by: 23, my: 34.4, mw: 2.2 }),
        k.neck(32, 3.4, 37.4, 40.6),
        k.A('M32 43L26.6 40.2V45.8Z', c), k.A('M32 43L37.4 40.2V45.8Z', c), k.C(32, 43, 1.1),
        k.P(SHOULDERS), k.P('M26.6 45.6L29 52M37.4 45.6L35 52'),
        k.P('M44.6 62.6H53.4M45.8 62.6L46.8 56.6C44.8 55.6 44.4 53.2 46 51.6L49.4 48.2L50.6 49.6C53 51.4 53 54.6 51.6 57.2L52.2 62.6', { sw: 1.4 }),
        k.D(48.4, 51.6, 0.6)
      ].join('');
    },

    // Sasha — a flat cap, stubble, a camera hanging on its strap
    sasha: function (m, k) {
      var c = COL.sasha;
      return [
        k.P('M21.8 21.6C21.2 15.4 26.2 12 32.6 12C39.6 12 43.6 15.6 43 19.8C42.8 20.8 42 21.6 40.8 21.6Z'),
        k.P('M21.8 21.6C26 24 34.4 24 38.6 21.4'), k.D(32.6, 12.8, 0.9),
        k.P(k.jaw(32, 22, 39.2, 9.2)), k.ears(32, 9.2, 25.2),
        k.face(m, { by: 24.2, mw: 2.4 }),
        k.D(27.2, 35.6, 0.35), k.D(29, 36.8, 0.35), k.D(35, 36.8, 0.35), k.D(36.8, 35.6, 0.35), k.D(32, 38, 0.35), k.D(30.4, 38.2, 0.35), k.D(33.6, 38.2, 0.35),
        k.neck(32, 3.4, 38.4, 41.8),
        k.P(SHOULDERS),
        k.P('M24.6 45.6L28.4 52M39.4 45.6L35.6 52'),
        k.R(25, 52, 14, 9.4, 1.6), k.R(27, 49.8, 4.2, 2.2, 0.6),
        k.AC(33.6, 56.7, 3.2, c), k.C(33.6, 56.7, 1.5)
      ].join('');
    },

    // Rosa — dark waves with a silk flower, long earrings, an evening gown
    rosa: function (m, k) {
      var c = COL.rosa;
      return [
        k.P(k.curlsD(32, 25.4, 11.6, 12.4, 180, 360, 8, 1.4)),
        k.P('M20.4 25.4C19.2 30 21.2 34 20 38.6C19.2 41.8 21 43.2 22.8 42.6M43.6 25.4C44.8 30 42.8 34 44 38.6C44.8 41.8 43 43.2 41.2 42.6'),
        k.thin('M24.4 20.4C27 18.2 30 17.6 33 18.4', 1),
        k.P(k.jaw(32, 25.4, 39, 8.8)),
        k.face(m, { eyes: 'glance', by: 23.8, mw: 2.4 }),
        k.A(k.starPts(40.4, 17.8, 3.8, 1.9, 5, -90), c), k.D(40.4, 17.8, 0.9),
        k.thin('M23.4 30.6V35.2M40.6 30.6V35.2', 1), k.C(23.4, 36.4, 1.2), k.C(40.6, 36.4, 1.2),
        k.neck(32, 3.2, 37.6, 44.6),
        k.P('M6 64C7 55 12 50.4 20 49.2M58 64C57 55 52 50.4 44 49.2'),
        k.P('M20 49.2C24 54 40 54 44 49.2'),
        k.thin('M26.4 53.6C28 58 30 61 32 64M37.6 53.6C36 58 34 61 32 64', 1)
      ].join('');
    },

    // Kasia — a dotted headscarf knotted under the chin, a fringed shawl, fingerless gloves and a twist of chestnuts
    kasia: function (m, k) {
      var c = COL.kasia;
      return [
        k.P('M21 28.4C19.6 17.6 24.6 11 32 11C39.4 11 44.4 17.6 43 28.4'),
        k.P('M23.6 24.6C24.8 19.8 28 17.8 32 17.8C36 17.8 39.2 19.8 40.4 24.6'),
        k.D(27, 14.6, 0.7), k.D(32, 13.4, 0.7), k.D(37, 14.6, 0.7), k.D(24.4, 19.2, 0.7), k.D(39.6, 19.2, 0.7), k.D(29.4, 16.4, 0.6), k.D(34.6, 16.4, 0.6),
        k.P('M21 28.4C21.6 34.2 25.4 39.8 29.4 41.6M43 28.4C42.4 34.2 38.6 39.8 34.6 41.6'),
        k.P('M29.4 41.6Q32 43.4 34.6 41.6M31 42.6L28.6 48M33 42.6L35.2 47.6'),
        k.P(k.jaw(32, 25, 38.8, 8.6)),
        k.face(m, { eyes: 'lined', by: 23.6, mw: 2.1, nose: 'round' }),
        k.P('M6 64C7.4 54.4 13.6 48.6 24 46.6M58 64C56.6 54.4 50.4 48.6 40 46.6'),
        k.P('M24 46.6C26 51.6 29 55 32 56.4C35 55 38 51.6 40 46.6'),
        k.thin('M27.4 54l-1 3.2M29.6 55.6l-.6 3.2M34.4 55.6l.6 3.2M36.6 54l1 3.2', 0.9),
        k.A('M43.2 49.2L52.6 46.4L49.2 58.4Z', c),
        k.D(46.6, 49.4, 0.9), k.D(49.4, 48.8, 0.9), k.D(48.4, 51.6, 0.9),
        k.P('M41.6 56.6C43.8 58.6 47 58.6 48.6 57'), k.thin('M43.4 55.2l1.4 1.6M45.4 54.6l1.2 1.8', 0.9)
      ].join('');
    },

    // Pavel — a peaked tram cap with a 4 on the badge, a short beard, a uniform collar
    pavel: function (m, k) {
      var c = COL.pavel;
      return [
        k.P('M22.6 19.6C22.4 14.4 26.4 11.6 32 11.6C37.6 11.6 41.6 14.4 41.4 19.6Z'),
        k.P('M22.6 19.6C26 22.6 38 22.6 41.4 19.6', { sw: 1.8 }),
        k.AC(32, 15.8, 2.7, c), k.P('M32.8 17.3V14.4L30.9 16.5H33.5', { sw: 0.9 }),
        k.ears(32, 9.2, 24.6),
        k.P('M22.8 22.6C22.8 31.6 26.2 41.2 32 41.2C37.8 41.2 41.2 31.6 41.2 22.6'),
        k.P('M23.4 28.8C24 35.6 27.4 41.2 32 41.2C36.6 41.2 40 35.6 40.6 28.8C38.6 32.6 35.6 33.4 32 33.4C28.4 33.4 25.4 32.6 23.4 28.8Z', { f: 'currentColor', fo: '.18' }),
        k.face(m, { by: 23.8, my: 35.4, mw: 2 }),
        k.P('M26.6 41.4L25.6 45.6H38.4L37.4 41.4'),
        k.P(SHOULDERS), k.P('M25.6 45.6L24 46.2M38.4 45.6L40 46.2M32 45.6V64'),
        k.D(32, 50.6, 0.9), k.D(32, 56, 0.9), k.D(32, 61.2, 0.9),
        k.thin('M14.6 52.6h5.4M44 52.6h5.4', 1)
      ].join('');
    }
  };

  var items = {
    // folded orders with a wax seal
    orders: function (k) {
      return k.P('M7 5H21.6L26 9.4V27H7Z') + k.P('M21.6 5V9.4H26', { sw: 1.3 }) +
        k.thin('M10.4 10.4H18M10.4 13.6H22.6M10.4 16.8H21M10.4 20H15.4', 1.1) + k.AC(20.6, 21.6, 3.2, '#ef9a9a') + k.thin('M19.2 21.6h2.8', 1);
    },
    // the left half of a torn postcard: the West end of the bridge
    card_left: function (k) {
      return k.A('M4 8H18.4L16.6 11.2L18.8 14.4L16.6 17.8L18.8 21.2L17.2 24H4Z', '#a8c6f0') +
        k.P('M6 20.4Q10.6 15.2 16.6 17.8', { sw: 1.3 }) + k.thin('M8.2 18.4V20.4M11.4 16.8V20M14.4 16.6V19', 1) + k.C(8.4, 12.2, 1.6);
    },
    // the right half: the East end
    card_right: function (k) {
      return k.A('M28 8H13.6L15.4 11.2L13.2 14.4L15.4 17.8L13.2 21.2L14.8 24H28Z', '#a8c6f0') +
        k.P('M15.4 17.8Q21.4 15.2 26 20.4', { sw: 1.3 }) + k.thin('M17.6 16.6V19M20.6 16.8V20M23.8 18.4V20.4', 1) + k.C(23.4, 12.2, 1.6);
    },
    // the whole card, mended
    postcard: function (k) {
      return k.A('M4 8H28V24H4Z', '#a8c6f0') + k.P('M6 20.6Q16 10.6 26 20.6', { sw: 1.3 }) +
        k.thin('M9 18.2V20.6M12.6 15.8V20.6M16 15V20.6M19.4 15.8V20.6M23 18.2V20.6', 1) +
        k.thin('M16 8L14.8 11L17 13.6L15 16.4', 0.9) + k.C(24.6, 11.6, 1.5);
    },
    // a long dark overcoat
    overcoat: function (k) {
      return k.A('M11 5L16 9L21 5L26.4 8.6L25 27.4H7L5.6 8.6Z', '#b8c7d6') + k.P('M11 5L16 15L21 5', { sw: 1.3 }) +
        k.P('M16 15V27.4', { sw: 1.1 }) + k.D(18, 18.6, 0.9) + k.D(18, 22.6, 0.9) + k.thin('M8 17.6h4.4M20 17.6h4', 1);
    },
    // a fur hat with flaps
    furhat: function (k) {
      return k.A('M8.4 15C8.4 8.8 11.8 5.2 16 5.2C20.2 5.2 23.6 8.8 23.6 15Z', '#e3c49f') + k.thin('M12.4 8.6Q16 6.8 19.6 8.6M11 12Q16 9.8 21 12', 1) +
        k.R(6, 14.6, 20, 5.2, 2.6) + k.thin('M9 15.6v3.2M12 15.6v3.2M15 15.6v3.2M18 15.6v3.2M21 15.6v3.2M24 15.6v3.2', 0.9) +
        k.P('M7.2 19.8C6.6 23.2 7.2 26.4 9.4 27C11 27.4 11.8 25.6 11.4 19.8M24.8 19.8C25.4 23.2 24.8 26.4 22.6 27C21 27.4 20.2 25.6 20.6 19.8', { sw: 1.3 });
    },
    // a pocket microfilm viewer with an empty lens ring
    viewer: function (k) {
      return k.R(5, 10, 20, 12.4, 2) + k.C(12, 16.2, 3.4, { dash: '1.4 1.4' }) + k.thin('M18 13.4H22.4M18 16.2H22.4', 1.1) +
        k.A('M25 11L28.4 8.4V22.4L25 20.4Z', '#a8d8f0');
    },
    // the Signals chalk alphabet card
    chalk: function (k) {
      return k.A('M5 6H27V26H5Z', '#f3e3b5') +
        k.P('M8.4 10H12.4V14M15.2 10V14H19.2M22 10.4L24.4 13.2L22 16', { sw: 1.3 }) +
        k.P('M8.4 18.4H12.4V22.4H8.4M15.2 18.4H19.2V22.4M22 22.4L24.4 19.4L26 22.4', { sw: 1.3 }) + k.D(17.2, 20.4, 0.8);
    },
    // a jeweler’s lens in its brass ring
    loupe: function (k) {
      return k.P('M9 11H21L23 22H7Z') + k.E(15, 11, 6, 1.8) + k.A('M7 22C7 24.4 23 24.4 23 22C23 19.8 7 19.8 7 22Z', '#ecc879') +
        k.thin('M11 14.4L10 19.4', 1) + k.thin('M24.6 8.6l2.4-2.4M25.6 11.4h3', 1);
    },
    // lens and viewer made whole
    reader: function (k) {
      return k.R(4, 11, 17, 11, 2) + k.thin('M8 14.4H13.6M8 17.4H13.6', 1.1) +
        k.P('M21 12.8L27 11V22L21 20.2Z') + k.AC(24.2, 16.5, 2.2, '#ecc879') + k.C(16.8, 16.5, 1.6);
    },
    // half of a torn codebook page
    pad: function (k) {
      return k.A('M7 5H21L19.4 8.6L21.4 12.2L19.4 15.8L21.4 19.4L19.4 23L20.6 27H7Z', '#c3d1c8') +
        k.thin('M9.8 9H12.6M14 9H16.8M9.8 12.4H12.6M14 12.4H16.8M9.8 15.8H12.6M14 15.8H16.8M9.8 19.2H12.6M14 19.2H16.8M9.8 22.6H12.6', 1.2);
    },
    // the dumbwaiter’s iron winding handle
    crank: function (k) {
      return k.P('M8.4 24.6L19 14L25 20', { sw: 1.8 }) + k.A('M22.8 17.6L27.6 22.4L25.2 24.8L20.4 20Z', '#b8c7d6') +
        k.R(4.8, 22.6, 5, 5, 0.8) + k.thin('M6.4 24.2h1.8v1.8h-1.8z', 0.9);
    },
    // a tiny film canister with its strip
    canister: function (k) {
      return k.R(8.4, 9, 11.6, 16.4, 2) + k.A('M7.6 6.4H20.8V10H7.6Z', '#c3d1c8') + k.thin('M10.6 13.4V22', 1) +
        k.P('M20 16.6H28V21.4H20') + k.thin('M22 17.8h1M24.6 17.8h1M22 20.2h1M24.6 20.2h1', 1);
    },
    // a coil of tarred rope
    rope: function (k) {
      return k.A(k.ringD(15, 15.4, 10, 7.4), '#e3c49f', { fr: 'evenodd' }) + k.C(15, 15.4, 4.6) + k.C(15, 15.4, 2) +
        k.P('M24.6 17.6C28 19.4 28.4 24.4 25 27.2') + k.thin('M8.6 9.4l1.8 1.6M21.2 9.2l-1.6 1.8M8.4 21.4l1.8-1.6', 1);
    },
    // an oil lamp with a lit flame
    lamp: function (k) {
      return k.P('M9.4 27.4H22.6L20.6 23.2H11.4Z') + k.P('M12.6 23.2C9.6 20.4 10.4 15.6 13.6 13.4H18.4C21.6 15.6 22.4 20.4 19.4 23.2') +
        k.P('M13.8 13.4V7.4H18.2V13.4') + k.A('M16 19.4C14.2 17.4 15.2 15.4 16 14.2C16.8 15.4 17.8 17.4 16 19.4Z', '#f7a866');
    },
    // a big radio receiver with its tuning dial
    radio: function (k) {
      return k.R(4, 9.4, 24, 16, 2) + k.AC(11.2, 17.4, 4.6, '#f5d565') + k.P('M11.2 17.4L13.4 14.6', { sw: 1.2 }) +
        k.thin('M18.6 13.6H25M18.6 16.4H25M18.6 19.2H25', 1) + k.C(20.4, 22.6, 0.9) + k.C(24.2, 22.6, 0.9) + k.P('M22 9.4L26.4 4.4');
    },
    // the black king
    king: function (k) {
      return k.P('M9.6 27.4H22.4M11.2 27.4L12.4 23.4H19.6L20.8 27.4') +
        k.P('M12.4 23.4C12.8 19.4 13.4 16.6 13.8 14.4H18.2C18.6 16.6 19.2 19.4 19.6 23.4', { f: 'currentColor', fo: '.3' }) +
        k.P('M12.8 14.4H19.2M14.2 14.4C12.8 12.8 13.4 10.4 16 10.4C18.6 10.4 19.2 12.8 17.8 14.4M16 10.4V5.4M14 7.4H18');
    },
    // a cracked glass photographic plate
    plate: function (k) {
      return k.A('M5 7.4H27V24.6H5Z', '#c7d7ea') + k.P('M7.4 19.6Q16 13 24.6 19.6', { sw: 1.2 }) +
        k.thin('M11.6 17.4V19.8M16 16V19.8M20.4 17.4V19.8', 1) + k.thin('M14 7.4L16.4 12.2L13.6 15.8M27 13.4L22 15.2L20.6 19', 0.9);
    },
    // the brass telescope on its tripod
    spyglass: function (k) {
      return k.P('M5.4 13.6L23.6 7.4L25.6 12.6L7.4 18.8Z') + k.A('M13.6 10.8L16.4 9.8L18.4 15L15.6 16Z', '#ecc879') +
        k.P('M25.6 12.6L27.6 11.8M23.6 7.4L25.6 6.6') + k.P('M16.4 15.4L11.6 28M16.4 15.4L21.6 28M16.4 15.4V28', { sw: 1.3 });
    },
    // a scrap of music staff
    notes: function (k) {
      return k.thin('M4 9.4H28M4 13.4H28M4 17.4H28M4 21.4H28', 0.9) +
        k.E(9.4, 19.4, 2.2, 1.6, { f: 'currentColor', t: 'rotate(-20 9.4 19.4)' }) + k.P('M11.4 18.6V7.4', { sw: 1.3 }) +
        k.A('M17.6 15.4C17.6 14 20.6 13.6 20.8 15.2C21 16.6 17.6 17 17.6 15.4Z', '#c7b7ea') + k.P('M20.8 15V4.4', { sw: 1.3 }) +
        k.E(25.4, 21.4, 2.1, 1.5, { t: 'rotate(-20 25.4 21.4)' }) + k.P('M27.4 20.8V10', { sw: 1.3 });
    },
    // a door bolt shot home
    bolt: function (k) {
      return k.A('M5 11.6H20V20.4H5Z', '#b8c7d6') + k.P('M20 14.6H28V17.4H20') + k.P('M12.4 11.6V7.6', { sw: 1.6 }) + k.C(12.4, 6.6, 1.6) +
        k.thin('M7.6 14.6h2M7.6 17.4h2', 1) + k.P('M25.6 10V22', { sw: 1.3 });
    },
    // footprints in the snow, heels deep
    boots: function (k) {
      return k.A('M9.6 4.6C7 4.6 6 8.4 6.8 11.8C7.4 14 10.4 14 11.2 11.6C12 8.4 11.8 4.6 9.6 4.6Z', '#c7d7ea') +
        k.P('M7.6 15.6C7.6 18.4 11.2 18.4 11.2 15.6Z', { f: 'currentColor', fo: '.45' }) +
        k.P('M21.6 13.6C19 13.6 18 17.4 18.8 20.8C19.4 23 22.4 23 23.2 20.6C24 17.4 23.8 13.6 21.6 13.6Z') +
        k.P('M19.6 24.6C19.6 27.4 23.2 27.4 23.2 24.6Z', { f: 'currentColor', fo: '.45' });
    }
  };

  Art.add('linden', { portraits: portraits, items: items });
  if (typeof module !== 'undefined' && module.exports) module.exports = Art;
})(typeof window !== 'undefined' ? window : globalThis);
