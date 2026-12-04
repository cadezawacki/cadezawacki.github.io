/* Art for "Eleven Carriages to Morning" (story id 'aurelia').
 * Plain browser script, loaded after keepers-art.js: registers a story set with
 *   __KeepersArt.add('aurelia', { portraits: {…}, items: {…} }).
 * Same conventions as the shared art: portraits on a 64 grid (stroke 1.6, four moods via
 * kit.face), items on a 32 grid (stroke 1.5), strokes in currentColor, at most one pastel
 * accent per picture. Node-safe: in node it loads keepers-art.js itself. */
(function (root) {
  'use strict';
  var Art = root.__KeepersArt;
  if (!Art && typeof require === 'function') { try { Art = require('./keepers-art.js'); } catch (e) { Art = null; } }
  if (!Art || !Art.add) return;

  var k = Art.kit;
  var P = k.P, C = k.C, E = k.E, R = k.R, D = k.D, G = k.G, A = k.A, AC = k.AC, thin = k.thin;
  var jaw = k.jaw, ears = k.ears, neck = k.neck, face = k.face;

  // one pastel accent per character
  var COL = {
    viktor: '#ecc879', ilse: '#a9d1a0', arvid: '#ef8f8f', anton: '#a8c6f0', linnea: '#c7b7ea', casimir: '#9fcfe6',
    moritz: '#f5d565', greta: '#f6c7a0', ruth: '#d3a8d6', lotte: '#8fd3d0', hugo: '#e3c49f'
  };
  var SHOULDERS = 'M6 64C6.8 53.6 13.6 48.4 24.6 46.2M58 64C57.2 53.6 50.4 48.4 39.4 46.2';

  var portraits = {
    // the director: silver hair swept back, mustache, wing collar, good overcoat, the Company's sun pin
    viktor: function (m) {
      var c = COL.viktor;
      return [
        P('M22.8 26C21.6 18 25.6 12.8 32 12.6C38.4 12.8 42.4 18 41.2 26'),
        thin('M25 18.6C27.6 15.4 31 14.6 35.6 15.2M26.8 21.2C30 18.4 34.2 17.8 39.4 18.8M24 22.6C24.6 20.4 25.6 19.2 27 18.2', 1),
        P(jaw(32, 24.6, 39.4, 9)), ears(32, 9, 26.8),
        face(m, { by: 23.6, my: 35.6, mw: 2.2, eyes: 'lined' }),
        P('M27.6 33.6C29.4 32.2 31 32.4 32 33.2C33 32.4 34.6 32.2 36.4 33.6', { sw: 1.4 }),
        neck(32, 3.6, 37.8, 41),
        P('M28.6 40.4L27 43.6L31 43.8L32 41.8L33 43.8L37 43.6L35.4 40.4'),
        P('M31 44L32 45.2L33 44L32.7 50.6L32 51.6L31.3 50.6Z', { sw: 1.2 }),
        P('M6 64C6.6 52.6 13.4 47.4 24.6 45.2L29.8 57.4L32 52.8M58 64C57.4 52.6 50.6 47.4 39.4 45.2L34.2 57.4L32 52.8'),
        thin('M24.6 45.2L22.6 49.8L27.4 52.6M39.4 45.2L41.4 49.8L36.6 52.6', 1.1),
        AC(44.6, 54.8, 2.4, c, { sw: 1.2 }),
        thin('M44.6 50.6V51.4M44.6 58.2V59M40.4 54.8H41.2M48 54.8H48.8', 1)
      ].join('');
    },

    // the passenger in C7: beret, bob, round collar, satchel strap
    ilse: function (m) {
      var c = COL.ilse;
      return [
        P('M22.4 22.8C21.2 28 21.8 33.6 24 36.8M41.6 22.6C42.8 28 42.2 33.6 40 36.8'),
        P(jaw(32, 24, 38.8, 8.6)),
        A('M20.6 22.4C19.8 16.4 25.6 12.4 33 12.6C40.6 12.8 45.4 16.6 43.4 21.4C39 22.8 26 23.2 20.6 22.4Z', c),
        P('M32.8 12.6V10.4', { sw: 1.5 }),
        thin('M23.4 22.6C24.6 24.6 26.2 25.4 28.2 25.6', 1),
        face(m, { by: 24.6, mw: 2.1 }),
        neck(32, 3.3, 37.4, 41),
        P('M28.6 40.8C26.6 42 25.4 44 26.2 45.6C28.4 46.4 30.8 45.6 32 43.4C33.2 45.6 35.6 46.4 37.8 45.6C38.6 44 37.4 42 35.4 40.8'),
        P('M6 64C6.8 53.8 13.6 48.4 24.6 46.2M58 64C57.2 53.8 50.4 48.4 39.4 46.2'),
        P('M20.6 48.8L41 64M24.4 47.4L45.6 64', { sw: 1.3 }),
        D(32, 54.4, 0.9), D(32, 59.6, 0.9)
      ].join('');
    },

    // the driver: soft cap, a white mustache like a yard broom, red neckerchief, overalls
    arvid: function (m) {
      var c = COL.arvid;
      return [
        P('M21.6 23.6C20.8 17.2 25.6 13.4 32 13.4C38.4 13.4 43.2 17.2 42.4 23.6'),
        thin('M24.4 18.6C28 16.8 36 16.8 39.6 18.6', 1),
        P('M20.4 23.6H43.6C44.4 24.8 43.6 25.8 42.2 25.8H21.8C20.4 25.8 19.6 24.8 20.4 23.6Z'),
        P(jaw(32, 25.8, 40.2, 9.6)), ears(32, 9.6, 27.6),
        face(m, { ey: 29.6, by: 27.2, my: 38, mw: 1.9, nose: 'round', eyes: 'lined' }),
        P('M25 35.6C26.6 33 29.6 32.6 32 34C34.4 32.6 37.4 33 39 35.6C36.8 36.6 34.2 36.2 32 35C29.8 36.2 27.2 36.6 25 35.6Z', { sw: 1.3 }),
        thin('M27.4 35.4l-.4 1.2M29.6 35.6l-.2 1.2M34.4 35.6l.2 1.2M36.6 35.4l.4 1.2', 0.9),
        neck(32, 4, 40, 42.2),
        A('M26 41.8Q32 45.4 38 41.8L36.8 44.8Q32 47.2 27.2 44.8Z', c),
        P('M30.6 45.8L29 50.6L32 48.8L35 50.6L33.4 45.8', { sw: 1.2 }),
        P('M5 64C5.6 54 12.4 48.6 24.6 46.4M59 64C58.4 54 51.6 48.6 39.4 46.4'),
        P('M24.8 50.8L26.6 64M39.2 50.8L37.4 64'), P('M26.2 56.4H37.8'),
        D(25.9, 53.6, 0.9), D(38.1, 53.6, 0.9)
      ].join('');
    },

    // the fireman: cap pushed back, coal smudge, open collar, rolled sleeves, a shovel grip at his shoulder
    anton: function (m) {
      var c = COL.anton;
      return [
        A('M24.4 46.4L28.4 40.6L32 44.2L35.6 40.6L39.6 46.4L41.6 64H22.4Z', c, { s: 'none' }),
        P('M23.6 18.6C24.4 13.4 28.8 10.6 33.6 10.8C38.4 11 41.8 13.8 42.2 18.2'),
        P('M42 18C44.6 17 46.8 17.8 46.6 19.4C45 19.8 43 19.6 41.6 19.2', { sw: 1.3 }),
        P('M23.6 18.6H42.2', { sw: 1.3 }),
        P('M24 20.8C25.4 19.4 26.4 21.8 28 20.4C29.4 22 30.6 19.8 32.2 21.4C33.6 19.8 35 21.8 36.6 20.4C38 22 39.4 19.8 40.4 21.2', { sw: 1.2 }),
        P(jaw(32, 22.4, 39.2, 8.8)), ears(32, 8.8, 26.8),
        face(m, { by: 24, mw: 2.4, cheer: true }),
        P('M36.2 31.8Q38 30.6 40 31.2', { sw: 1.8, o: '.45' }),
        neck(32, 3.6, 37.6, 41),
        P('M28.4 40.6L30.6 46.2L32 44.2L33.4 46.2L35.6 40.6'),
        P('M6 64C6.8 54 13.4 48.8 24.4 46.4M58 64C57.2 54 50.6 48.8 39.6 46.4'),
        thin('M8.8 55.6L16.8 57.2M8 59L16.2 60.6', 1.2),
        P('M45.2 64L50.4 45', { sw: 1.4 }),
        P('M48.4 45C48.6 42.2 52.4 41.8 53 44.6Z', { sw: 1.2 })
      ].join('');
    },

    // the director's secretary: waved bob, round spectacles, a bow at her blouse, pencil behind her ear
    linnea: function (m) {
      var c = COL.linnea;
      return [
        P('M23.2 33.6C20.4 28.6 21 19.6 26 15.8C29.6 13.2 34.4 13.2 38 15.8C43 19.6 43.6 28.6 40.8 33.6C39.6 35 38 34.6 38.6 32.8'),
        P('M23.2 33.6C24.4 35 26 34.6 25.4 32.8'),
        thin('M26 19.6C28.4 18 30.2 20.6 32.6 18.8C35 17.2 36.8 19.8 39 18.6M29.4 15.2C27.6 18 25.8 20.6 24.8 24', 1),
        P(jaw(32, 25.4, 38.8, 8.4)),
        C(28, 27.8, 2.6), C(36, 27.8, 2.6), P('M30.6 27.4Q32 26.6 33.4 27.4'),
        face(m, { by: 23.8, mw: 2.1 }),
        P('M40.6 22.6L46.8 18.8L47.6 20L41.4 23.8Z', { sw: 1.1 }),
        neck(32, 3.2, 37.4, 41.2),
        A('M32 43.8C29.4 41.6 26.4 41.8 26.6 44.2C26.8 46.6 29.6 46.4 32 43.8C34.4 46.4 37.2 46.6 37.4 44.2C37.6 41.8 34.6 41.6 32 43.8Z', c),
        P('M31 44.8L29.4 50.6M33 44.8L34.6 50.6', { sw: 1.2 }),
        P(SHOULDERS), P('M24.6 46.2L29.4 57M39.4 46.2L34.6 57')
      ].join('');
    },

    // the steward: slicked hair, white jacket with brass buttons, black bow tie, napkin over his arm
    casimir: function (m) {
      var c = COL.casimir;
      return [
        P('M22.8 25.8C22.4 21.4 23.6 17.4 27 15.4C31.2 17 36.8 17.6 41 19C41.4 21.2 41.4 23.6 41.2 25.8', { f: 'currentColor', fo: '.2' }),
        P('M22.8 25.8C22 18.4 25.8 14 32 14C38.2 14 42 18.4 41.2 25.8'),
        thin('M25.6 18.4C29.4 16.2 35.2 16.6 39.6 18.8M27 15.4L26 20.6', 1),
        P(jaw(32, 24.8, 38.8, 8.6)), ears(32, 8.6, 27),
        face(m, { by: 24, mw: 2.2, eyes: 'tired' }),
        neck(32, 3.4, 37.4, 41),
        P('M28.6 40.4L27.6 43.4L32 43.8L36.4 43.4L35.4 40.4'),
        P('M32 44.8L27.8 42.6V47ZM32 44.8L36.2 42.6V47Z', { f: 'currentColor' }),
        P(SHOULDERS), P('M24.6 46.2L30.2 64M39.4 46.2L33.8 64'),
        C(30.6, 53.6, 1.1), C(33.4, 53.6, 1.1), C(31.4, 59.2, 1.1), C(32.6, 59.2, 1.1),
        A('M44.2 50.6L52.8 49.2L55.2 60.4L48.6 64H45.4Z', c),
        thin('M46.4 52.4L52.6 51.4M47.8 56.8L53.6 55.8', 1)
      ].join('');
    },

    // the guard: peaked cap with the Company's sun badge, high-collar tunic, whistle on a chain
    moritz: function (m) {
      var c = COL.moritz;
      return [
        P('M21.8 22.4C21.6 17.6 25.6 14.2 32 14.2C38.4 14.2 42.4 17.6 42.2 22.4Z'),
        P('M21.8 22.4H42.2V25H21.8Z'),
        P('M22.6 25C25.2 26.6 38.8 26.6 41.4 25', { sw: 1.5 }),
        AC(32, 18.8, 2.1, c, { sw: 1.2 }),
        thin('M32 15.4V16M28.8 18.8H29.4M34.6 18.8H35.2', 1),
        P(jaw(32, 25.6, 39.8, 8.8)), ears(32, 8.8, 27.8),
        face(m, { ey: 30.2, by: 27.4, my: 37, mw: 2.2, cheer: true }),
        neck(32, 3.4, 39.6, 41.6),
        P('M27.8 41.2V45.6H36.2V41.2'),
        P('M6 64C6.8 54 13.8 48.8 25 46.6M58 64C57.2 54 50.2 48.8 39 46.6'),
        thin('M12.8 50.6L21 47.8M51.2 50.6L43 47.8', 1.2),
        D(32, 50.4, 1), D(32, 55.4, 1), D(32, 60.4, 1),
        P('M27.4 47.8C30.6 52.2 36.4 52.8 41.2 50.6', { sw: 1, dash: '1.4 1.3' }),
        P('M41.2 49.2L46.4 48.8V51.6L41.4 51.8Z', { sw: 1.2 })
      ].join('');
    },

    // the attendant: bun and little cap, glasses on a cord, apron, a tea tray
    greta: function (m) {
      var c = COL.greta;
      return [
        P('M27.4 15.8A4.8 4.4 0 1 1 36.6 15.8'),
        P('M22.6 28C21.8 21 25.4 16.2 32 16.2C38.6 16.2 42.2 21 41.4 28'),
        P('M25.6 17.8C27 13.8 37 13.8 38.4 17.8C36 18.8 28 18.8 25.6 17.8Z'),
        thin('M26.2 18.4q1 1 2 0q1 1 2 0q1 1 2 0q1 1 2 0q1 1 2 0q1 1 2 0', 0.9),
        thin('M32 19C29 19.8 26.2 22 24.6 25M32 19C35 19.8 37.8 22 39.4 25', 1),
        P(jaw(32, 25.6, 39.2, 8.8)), ears(32, 8.8, 27.4),
        face(m, { by: 24.4, mw: 2.2, eyes: 'lined' }),
        P('M25.6 29.6H30.4C30.4 32.2 25.6 32.2 25.6 29.6ZM33.6 29.6H38.4C38.4 32.2 33.6 32.2 33.6 29.6Z', { sw: 1.2 }),
        P('M30.4 29.8Q32 29 33.6 29.8', { sw: 1.1 }),
        P('M25.6 29.8C23.2 33.6 23.4 38.2 25.2 42.2', { sw: 1, dash: '.1 1.7' }),
        neck(32, 3.4, 37.8, 41),
        P('M28 40.8L26.6 44.2Q29.6 45.6 32 43.6Q34.4 45.6 37.4 44.2L36 40.8'),
        P('M6 64C6.8 53.8 13.6 48.6 24.4 46.4M58 64C57.2 53.8 50.4 48.6 39.6 46.4'),
        P('M25.4 50.4H38.6M25.4 50.4V64M38.6 50.4V58'), P('M25.4 50.4L23.6 46.6M38.6 50.4L40.4 46.6'),
        A('M41.4 58.4H58.6L57 61.2H43Z', c),
        P('M46.4 58.4V55.2H51.6V58.4M51.6 56C53.4 56 53.4 57.8 51.6 57.8', { sw: 1.2 })
      ].join('');
    },

    // the old passenger: cloche hat with one feather, gray curls, pearls, fur collar
    ruth: function (m) {
      var c = COL.ruth;
      return [
        P('M23.4 26.4c-1.6 .6 -1.6 2.6 0 3.2c-1.6 .6 -1.6 2.6 0 3.2M40.6 26.4c1.6 .6 1.6 2.6 0 3.2c1.6 .6 1.6 2.6 0 3.2', { sw: 1.1 }),
        P(jaw(32, 25.4, 39.4, 8.6)),
        A('M21.6 25C20.6 17.6 25 13 32 13C39 13 43.4 17.6 42.4 25C38 23.4 26 23.4 21.6 25Z', c),
        P('M20.4 25.4C26 23.4 38 23.4 43.6 25.4', { sw: 1.4 }),
        thin('M22 21.6C27.6 20.2 36.4 20.2 42 21.6', 1),
        P('M38.6 21C42.4 16 47.6 13.4 51.4 13C49.6 17 44.6 20.2 38.6 21Z', { sw: 1.1 }),
        thin('M39.6 20.4L50.2 13.8', 0.8),
        face(m, { ey: 29.4, by: 26.8, my: 36.4, mw: 2.1, eyes: 'lined' }),
        neck(32, 3.2, 39, 41.6),
        P('M26.8 42.4C29 45.6 35 45.6 37.2 42.4', { sw: 1.6, dash: '.1 2' }),
        P('M24.2 44.2C21.6 45.4 21 47.6 22.6 48.6C21.4 50 22.6 52 24.4 51.6C25 53.2 27.6 53 28 51.4C29.4 52.4 31 51.2 32 50.2C33 51.2 34.6 52.4 36 51.4C36.4 53 39 53.2 39.6 51.6C41.4 52 42.6 50 41.4 48.6C43 47.6 42.4 45.4 39.8 44.2'),
        P('M6 64C6.6 55 12.6 50.2 22.6 48.6M58 64C57.4 55 51.4 50.2 41.4 48.6'),
        P('M32 51.8V64'), D(34.6, 56.6, 0.9), D(34.6, 61, 0.9)
      ].join('');
    },

    // the schoolteacher: hair knotted up with a pencil through it, cardigan, a child's paper gull
    lotte: function (m) {
      var c = COL.lotte;
      return [
        P('M28.4 16A3.8 3.6 0 1 1 35.6 16'),
        P('M25.4 9.6L38.8 14', { sw: 1.3 }), P('M38.8 14L40.6 15L38.4 15.2', { sw: 1.1 }),
        P('M22.8 27.4C21.8 20.4 25.6 15.8 32 15.8C38.4 15.8 42.2 20.4 41.2 27.4'),
        thin('M24.8 21.8C28 18.8 33.2 18.2 38.6 19.8M23.4 25.8C22.6 28.8 23 31.8 24.4 34M40.6 25.8C41.4 28.8 41 31.8 39.6 34', 1),
        P(jaw(32, 25.2, 39, 8.6)), ears(32, 8.6, 27.2),
        face(m, { by: 24, mw: 2.3, cheer: true }),
        neck(32, 3.3, 37.6, 41),
        P(SHOULDERS),
        P('M27.6 41.2L32 52.8L36.4 41.2'),
        thin('M25.6 44.6L30.6 56.4M38.4 44.6L33.4 56.4', 1),
        D(32, 56.8, 0.9), D(32, 61, 0.9),
        A('M38.6 51.6L42.4 49.6L44.6 51.8L47 48.6L50.4 50.6L45.4 54.4Z', c, { sw: 1.2 })
      ].join('');
    },

    // the gentleman from the city: fedora tipped just so, pencil mustache, pearl tie pin, coat collar up
    hugo: function (m) {
      var c = COL.hugo;
      return [
        P(jaw(32, 24.8, 39.2, 8.8)), ears(32, 8.8, 27.2),
        G('rotate(-6 32 20)',
          P('M23.4 20.6C23 15.6 25.4 11.6 28.6 11.6C30 12.6 34 12.6 35.4 11.6C38.6 11.6 41 15.6 40.6 20.6') +
          thin('M32 12.4V16.2', 1) + P('M23.4 18.2H40.6', { sw: 1.2 }) +
          P('M16.4 22.2C20 19.8 44 19.8 47.6 22.2C44.4 23.8 19.6 23.8 16.4 22.2Z')),
        face(m, { by: 25.4, mw: 2.3, eyes: 'glance' }),
        P('M28.4 33.6Q30.2 32.6 31.6 33.4M32.4 33.4Q33.8 32.6 35.6 33.6', { sw: 1.1 }),
        neck(32, 3.2, 37.8, 41),
        P('M29.6 40.6L28.8 43.2L32 44.2L35.2 43.2L34.4 40.6'),
        P('M30.9 43.2L32 44.4L33.1 43.2L33 50.6L32 51.6L31 50.6Z', { sw: 1.1 }),
        C(32, 47.2, 0.9, { sw: 1 }),
        A('M24.6 37.6L21.6 47.4L28.6 52L31 46.4ZM39.4 37.6L42.4 47.4L35.4 52L33 46.4Z', c),
        P('M5 64C5.6 54.6 12.4 49.4 21.6 47.4M59 64C58.4 54.6 51.6 49.4 42.4 47.4'),
        P('M28.6 52L30.4 64M35.4 52L33.6 64')
      ].join('');
    }
  };

  // ---------------------------------------------------------------- items (32 grid)
  var items = {
    // a T-handled carriage key with a square socket
    carriagekey: function () {
      return A('M8 6.2H24C25.8 6.2 25.8 10.8 24 10.8H8C6.2 10.8 6.2 6.2 8 6.2Z', '#b8c7d6') +
        P('M14.4 10.8V22.6M17.6 10.8V22.6') + R(12.6, 22.6, 6.8, 6, 1) + thin('M14.6 24.6H17.4V27.4H14.6Z', 1.1);
    },
    // a railwayman's hand lamp
    lamp: function () {
      return P('M12 8.6C12 3.6 20 3.6 20 8.6', { sw: 1.4 }) + P('M11 12L13 8.6H19L21 12') + P('M10 12H22V25.6H10Z') +
        AC(16, 18.8, 4.2, '#f7a866') + C(16, 18.8, 2.2, { sw: 1 }) + P('M9 25.6H23V27.8H9Z');
    },
    // the last timetable
    timetable: function () {
      return A('M6.4 4.6H21.4L25.6 8.8V27.4H6.4Z', '#f3e3b5') + P('M21.4 4.6V8.8H25.6') +
        thin('M9.6 11.6H22.4M9.6 14.8H22.4M9.6 18H22.4M9.6 21.2H22.4M9.6 24.4H18', 1) + thin('M15 10.2V25.6', 1);
    },
    // telegraph tape with dots and dashes
    telegram: function () {
      return A('M3.6 11.4H24.4V17.6H3.6Z', '#a8c6f0', { s: 'none' }) +
        P('M3.6 11.4H24.4C27.6 11.4 28.6 15.6 26.4 17.4C24.8 18.6 22.8 18 22.4 16.4') + P('M3.6 17.6H21') +
        D(6.8, 14.5, 0.9) + P('M9.2 14.5H12.6', { sw: 1.6 }) + D(15, 14.5, 0.9) + P('M17.4 14.5H20.4', { sw: 1.6 }) +
        thin('M6 21.8H22.4M6 24.8H17.6', 1.2);
    },
    // a coupling hook on its chain
    hook: function () {
      return A('M10.4 2.6H21.6V6.2H10.4Z', '#b8c7d6') + P('M16 6.2V7.6') + E(16, 10, 2.2, 2.8) + E(16, 15.2, 2.2, 2.8) +
        P('M16 18V21.8C16 25.8 19.2 28 22.4 26.8C25.2 25.6 25.6 22.2 23.4 20.8', { sw: 2.2 });
    },
    // a ruled ledger page with a column of figures, each initialed
    ledgerpage: function () {
      return A('M7 4.4H25V27.6H7Z', '#f5a48f') + thin('M7 9.2H25', 1.2) + thin('M18 9.2V27.6M21.6 9.2V27.6', 1) +
        thin('M9.6 12.6H15.8M9.6 15.8H15.8M9.6 19H15.8M9.6 22.2H15.8M9.6 25.2H14', 1) +
        P('M22.4 12L23.3 13.8L24.2 12M22.4 16.4L23.3 18.2L24.2 16.4M22.4 20.8L23.3 22.6L24.2 20.8', { sw: 1 });
    },
    // a tea chit on its peg
    chit: function () {
      return A('M9 9.4H23V26.6H9Z', '#f6c7a0') + P('M14 4.6H18V11.6H14Z', { sw: 1.3 }) +
        thin('M11.6 15H20.4M11.6 18.4H18.6M11.6 21.8H19.6', 1.1);
    },
    // a Company canvas cash bag, tied at the neck
    moneybag: function () {
      return A('M10 13.6C5.8 17.6 6 27.4 16 27.4C26 27.4 26.2 17.6 22 13.6Z', '#a9d1a0') +
        P('M11.6 13.6C12.6 11.6 13 9.6 12 7.4C14.6 8.4 17.4 8.4 20 7.4C19 9.6 19.4 11.6 20.4 13.6') + P('M10.6 13.6H21.4', { sw: 1.8 }) +
        thin('M12.6 20.4H19.4M13.6 23.2H18.4', 1.1);
    },
    // a jam jar (of the sea)
    jar: function () {
      return A('M9.6 17.6Q12.8 16.2 16 17.6T22.4 17.6V25.4C22.4 27 21 28 19.4 28H12.6C11 28 9.6 27 9.6 25.4Z', '#8fd3d0') +
        P('M9.6 11.4H22.4V25.4C22.4 27 21 28 19.4 28H12.6C11 28 9.6 27 9.6 25.4Z') + R(10.4, 6.6, 11.2, 4.8, 1) +
        thin('M12.4 21.4H19.6', 1);
    },
    // an enamel carriage letter board with four screws
    plate: function () {
      return A('M5 8.6H27V23.4H5Z', '#a8c6f0') + R(5, 8.6, 22, 14.8, 2) +
        C(7.6, 11.2, 0.9, { sw: 1 }) + C(24.4, 11.2, 0.9, { sw: 1 }) + C(7.6, 20.8, 0.9, { sw: 1 }) + C(24.4, 20.8, 0.9, { sw: 1 }) +
        P('M19.2 12.8C17.8 11.6 13.6 11.6 13.2 16C13.6 20.4 17.8 20.4 19.2 19.2', { sw: 2 });
    },
    // the strongbox: two keyholes a long arm's span apart
    strongbox: function () {
      return A('M4.6 11.6H27.4V26.6H4.6Z', '#c9cfd2') + R(4.6, 11.6, 22.8, 15, 1.6) + P('M4.6 15.6H27.4') +
        P('M4.6 11.6L7 8.6H25L27.4 11.6') +
        C(9.8, 20.4, 1.3) + P('M9.8 21.6V23.6', { sw: 1.3 }) + C(22.2, 20.4, 1.3) + P('M22.2 21.6V23.6', { sw: 1.3 });
    },
    // a red wax seal with the Company's sun
    seal: function () {
      return A('M16 5.2C19 5.2 20 7 22.6 7.6C25.2 8.2 26.8 10.6 26.4 13.4C26.2 15.6 27.6 17.6 26.6 20.2C25.6 22.8 23 23.6 21.4 25.4C19.6 27.4 17.6 27 16 26.8C13.6 27.6 11 26.6 9.6 24.6C8 22.6 5.4 21.6 5.4 18.4C5.4 15.8 4.4 13.4 5.8 11C7 8.8 9.6 8.4 11.4 6.8C12.8 5.6 14.4 5.2 16 5.2Z', '#ef9a9a') +
        C(16, 16, 5.6, { sw: 1.2 }) + C(16, 16, 1.9, { sw: 1.2 }) + thin('M16 11.4V12.6M16 19.4V20.6M11.4 16H12.6M19.4 16H20.6', 1);
    },
    // a guard's ticket punch
    punch: function () {
      return P('M6 26.4L14.6 15.6M11.4 27.6L17.4 17.6', { sw: 1.6 }) +
        A('M14.4 13.6L22.6 5.4C24 4 26.4 4.4 27.2 6.2C27.8 7.6 27.2 9 26 9.8L18.2 17.4Z', '#c9b2dd') +
        D(23.6, 7.8, 1.1) + C(16, 16.4, 1.4);
    },
    // the red slip lever on its quadrant
    lever: function () {
      return P('M6.4 24.4A9.6 9.6 0 0 1 25.6 24.4') + R(4.6, 24.4, 22.8, 3.6, 1) + P('M16 24.4L22.2 7.4', { sw: 2.2 }) +
        AC(22.6, 6.4, 2.4, '#f2919f') + thin('M9.4 18l1.2 .9M22.6 18l-1.2 .9', 1.2);
    },
    // the Company code book, on its chain
    codebook: function () {
      return A('M7.4 5H23.4C24.6 5 25.4 5.8 25.4 7V24.6H9.4C8.2 24.6 7.4 25.4 7.4 26.6Z', '#a6dcc0') +
        P('M7.4 26.6C7.4 27.8 8.2 28.6 9.4 28.6H25.4V24.6') + P('M7.4 5V26.6') +
        D(12.4, 11.4, 0.9) + P('M14.6 11.4H17.8', { sw: 1.5 }) + D(20, 11.4, 0.9) +
        thin('M11.4 15.6H21.4M11.4 18.4H19', 1) + P('M25.4 18C28.6 19.4 29.4 23.6 27.8 27.6', { sw: 1.2, dash: '1.4 1.2' });
    }
  };

  Art.add('aurelia', { portraits: portraits, items: items });
})(typeof window !== 'undefined' ? window : globalThis);
