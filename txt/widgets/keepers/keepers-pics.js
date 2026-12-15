/* The pictures in the stories: the photographs and postcards you can look at.
 * Plain browser script (UMD), registers window.__KeepersPics:
 *   get(storyId, thingId, src) → { title, svg, w, h } or null
 *                           src: the painted picture (a data: address), when there is one;
 *                           its hidden line is laid over it where the drawing has it
 *   list(storyId)         → the ids of a story's pictures
 *   fileOf(storyId, thingId) → the picture whose painted file it uses (the torn halves use the whole card's)
 * A thing of the story (an item or a feature) that is a photograph or a
 * postcard has a picture here, keyed by its id; the game shows it under the
 * words when the thing is looked at, and the image editor opens it.
 * Each picture keeps one line nobody is told about, for whoever plays with it
 * in the image editor:
 *   tone    written a shade off a middling tone: push the contrast
 *   shadow  written into the dark: brighten it
 *   mirror  printed back to front: flip it
 * None of them is a clue a story depends on. */
(function (root) {
  'use strict';

  var W = 480, H = 360;

  // ---------------------------------------------------------------- the print
  function n(v) { return Math.round(v * 10) / 10; }
  function rect(x, y, w, h, fill, extra) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function path(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function ell(cx, cy, rx, ry, fill, extra) { return '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function line(d, stroke, w, extra) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  // the hidden line: lines of text, centered on (x, y), a faint wash over what is beneath
  // ('#fff' lifts the dark a little; '#000' sinks a middling tone a little)
  function words(lines, x, y, size, fill, extra, op) {
    op = op || (fill === '#fff' ? 0.012 : 0.018);
    return '<g font-family="Georgia, \'Times New Roman\', serif" font-style="italic" font-size="' + size + '" text-anchor="middle" fill="' + fill + '" opacity="' + op + '"' + (extra || '') + '>' +
      lines.map(function (t, i) { return '<text x="' + n(x) + '" y="' + n(y + i * size * 1.25) + '">' + esc(t) + '</text>'; }).join('') + '</g>';
  }

  // Where the words hide, the grain and the paper's mottle stay off, so that
  // what the editor brings up is the words and not the noise around them.
  // q: a path (hard edged, for a shadow) or [cx, cy, rx, ry] (a soft patch).
  function quiet(id, q) {
    if (!q) return '';
    var hole = typeof q === 'string' ? '<path d="' + q + '" fill="#000"/>'
      : '<ellipse cx="' + q[0] + '" cy="' + q[1] + '" rx="' + q[2] + '" ry="' + q[3] + '" fill="#000" filter="url(#' + id + '-qb)"/>';
    return '<filter id="' + id + '-qb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<mask id="' + id + '-q" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + hole + '</mask>';
  }
  function hushed(id, q) { return q ? ' mask="url(#' + id + '-q)"' : ''; }

  // A photograph: sepia, a little grain, darker at the edges, on a white mount.
  function photo(id, body, opts) {
    opts = opts || {};
    var m = 16, iw = W - m * 2, ih = H - m * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<defs>' + quiet(id, opts.quiet) +
      '<clipPath id="' + id + '-c"><rect x="' + m + '" y="' + m + '" width="' + iw + '" height="' + ih + '"' + (opts.oval ? ' rx="' + iw / 2 + '" ry="' + ih / 2 + '"' : '') + '/></clipPath>' +
      '<radialGradient id="' + id + '-v" cx="50%" cy="48%" r="62%"><stop offset="62%" stop-color="#2b2117" stop-opacity="0"/><stop offset="100%" stop-color="#2b2117" stop-opacity=".55"/></radialGradient>' +
      '<filter id="' + id + '-g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="' + (opts.seed || 4) + '"/>' +
      '<feColorMatrix values="0 0 0 0 .2  0 0 0 0 .16  0 0 0 0 .1  .55 0 0 0 -.18"/></filter>' +
      '</defs>' +
      rect(0, 0, W, H, '#f3eee2') + rect(m - 1, m - 1, iw + 2, ih + 2, '#d9d0bd', opts.oval ? ' rx="' + (iw / 2 + 1) + '" ry="' + (ih / 2 + 1) + '"' : '') +
      '<g clip-path="url(#' + id + '-c)">' + body +
      '<g' + hushed(id, opts.quiet) + '>' + rect(m, m, iw, ih, '#000', ' filter="url(#' + id + '-g)"') + '</g>' + rect(m, m, iw, ih, 'url(#' + id + '-v)') +
      (opts.ink ? '<text x="' + (m + 14) + '" y="' + (H - m - 12) + '" font-family="Georgia, serif" font-size="14" font-style="italic" fill="#f3ecdc" opacity=".88">' + esc(opts.ink) + '</text>' : '') + '</g>' +
      '</svg>';
  }
  // A painted postcard: watercolor flats, a printed caption, a white border.
  function card(id, body, caption, opts) {
    opts = opts || {};
    var m = 14, iw = W - m * 2, ih = H - m * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<defs>' + quiet(id, opts.quiet) + '<clipPath id="' + id + '-c"><rect x="' + m + '" y="' + m + '" width="' + iw + '" height="' + ih + '"/></clipPath>' +
      '<filter id="' + id + '-p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="' + (opts.seed || 7) + '"/>' +
      '<feColorMatrix values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .92  .5 0 0 0 -.2"/></filter>' +
      (opts.clip ? '<clipPath id="' + id + '-t"><path d="' + opts.clip + '"/></clipPath>' : '') + '</defs>' +
      (opts.clip ? '<g clip-path="url(#' + id + '-t)">' : '') +
      rect(0, 0, W, H, '#fbf8f0') +
      '<g clip-path="url(#' + id + '-c)">' + body + '<g' + hushed(id, opts.quiet) + '>' + rect(m, m, iw, ih, '#fff', ' filter="url(#' + id + '-p)" opacity=".5"') + '</g></g>' +
      (caption ? '<text x="' + (m + 12) + '" y="' + (H - m - 12) + '" font-family="Georgia, serif" font-size="15" font-style="italic" fill="#7a2f22" opacity=".85">' + esc(caption) + '</text>' : '') +
      (opts.clip ? '</g>' + line(opts.edge, '#cfc6b2', 1.4) : '') +
      '</svg>';
  }

  // ---------------------------------------------------------------- people, small and far off
  // A standing figure, feet at (x, y), h tall. o: { coat, skirt, hat: 'bowler'|'feather'|'cap'|'brim', head, arm: 'round'|'up'|'' }
  function figure(x, y, h, o) {
    o = o || {};
    var s = h / 100, c = o.coat || '#3b2e22', hd = o.head || '#c9b393', out = '';
    var X = function (v) { return n(x + v * s); }, Y = function (v) { return n(y - h + v * s); };
    if (o.skirt) out += path('M' + X(-15) + ' ' + Y(100) + 'L' + X(-9) + ' ' + Y(44) + 'L' + X(9) + ' ' + Y(44) + 'L' + X(15) + ' ' + Y(100) + 'Z', o.skirt);
    else out += path('M' + X(-9) + ' ' + Y(100) + 'L' + X(-8) + ' ' + Y(58) + 'L' + X(8) + ' ' + Y(58) + 'L' + X(9) + ' ' + Y(100) + 'L' + X(2) + ' ' + Y(100) + 'L' + X(0) + ' ' + Y(66) + 'L' + X(-2) + ' ' + Y(100) + 'Z', o.legs || c);
    out += path('M' + X(-12) + ' ' + Y(62) + 'C' + X(-13) + ' ' + Y(40) + ' ' + X(-12) + ' ' + Y(26) + ' ' + X(-6) + ' ' + Y(22) + 'L' + X(6) + ' ' + Y(22) + 'C' + X(12) + ' ' + Y(26) + ' ' + X(13) + ' ' + Y(40) + ' ' + X(12) + ' ' + Y(62) + 'Z', c);
    if (o.collar) out += path('M' + X(-4) + ' ' + Y(22) + 'L' + X(0) + ' ' + Y(30) + 'L' + X(4) + ' ' + Y(22) + 'Z', o.collar);
    out += ell(x, y - h + 13 * s, 7 * s, 8.5 * s, hd);
    if (o.hat === 'bowler') out += path('M' + X(-10) + ' ' + Y(8) + 'L' + X(10) + ' ' + Y(8) + 'L' + X(7) + ' ' + Y(6) + 'C' + X(7) + ' ' + Y(-3) + ' ' + X(-7) + ' ' + Y(-3) + ' ' + X(-7) + ' ' + Y(6) + 'Z', o.hatc || '#1f1812');
    if (o.hat === 'brim' || o.hat === 'feather') out += ell(x, y - h + 6 * s, 13 * s, 3 * s, o.hatc || '#4a3a2a') + ell(x, y - h + 3 * s, 7 * s, 5 * s, o.hatc || '#4a3a2a');
    if (o.hat === 'feather') out += line('M' + X(5) + ' ' + Y(3) + 'C' + X(14) + ' ' + Y(-6) + ' ' + X(20) + ' ' + Y(-12) + ' ' + X(24) + ' ' + Y(-10), o.featherc || '#e8dcc4', 2.2 * s);
    if (o.hat === 'cap') out += path('M' + X(-8) + ' ' + Y(8) + 'C' + X(-8) + ' ' + Y(0) + ' ' + X(8) + ' ' + Y(0) + ' ' + X(8) + ' ' + Y(8) + 'L' + X(14) + ' ' + Y(9) + 'L' + X(-8) + ' ' + Y(9) + 'Z', o.hatc || '#2a211a');
    if (o.hair) out += path('M' + X(-7) + ' ' + Y(12) + 'C' + X(-8) + ' ' + Y(2) + ' ' + X(8) + ' ' + Y(2) + ' ' + X(7) + ' ' + Y(12) + 'C' + X(4) + ' ' + Y(7) + ' ' + X(-4) + ' ' + Y(7) + ' ' + X(-7) + ' ' + Y(12) + 'Z', o.hair);
    if (o.specs) out += line('M' + X(-5) + ' ' + Y(12) + 'h' + n(4 * s) + 'M' + X(1) + ' ' + Y(12) + 'h' + n(4 * s), '#1a140f', 1.1 * s);
    if (o.beard) out += path('M' + X(-6) + ' ' + Y(15) + 'C' + X(-6) + ' ' + Y(26) + ' ' + X(6) + ' ' + Y(26) + ' ' + X(6) + ' ' + Y(15) + 'Z', o.beard);
    if (o.arm === 'up') out += line('M' + X(10) + ' ' + Y(28) + 'L' + X(20) + ' ' + Y(16) + 'L' + X(22) + ' ' + Y(4), c, 5 * s);
    if (o.arm === 'round') out += line('M' + X(-10) + ' ' + Y(28) + 'C' + X(-18) + ' ' + Y(32) + ' ' + X(-22) + ' ' + Y(30) + ' ' + X(-26) + ' ' + Y(28), c, 5 * s);
    if (o.case) out += rect(x + 13 * s, y - h + 52 * s, 14 * s, 18 * s, o.case, ' rx="' + n(1.5 * s) + '"');
    return out;
  }

  // ---------------------------------------------------------------- the pictures
  // paint: how it goes over a painted picture: { over: the hidden line, bed, clip, edge (a torn card), file }
  var PICS = {};
  function add(story, ids, title, make, paint) { (PICS[story] = PICS[story] || {}); ids.forEach(function (id) { PICS[story][id] = { title: title, make: make, paint: paint || {} }; }); }
  // the hidden lines, shared by the drawing and the painted picture: [lines, x, y, size, fill]
  function hide(w) { return words(w[0], w[1], w[2], w[3], w[4]); }
  // On a painting the same words sit somewhere else, a little less faint, on a bed: flat color
  // laid over something already in the painting (a doorway, a tarred hull, the dark side of a
  // boiler), dark enough (shadow) or middling enough (tone) for the editor to bring up the words
  // and not the brushwork. bed: [shape: a path, or [x, y, w, h] for a soft patch; color;
  // opacity; softness; fade: [y0, y1], when it darkens downward from y0 and is whole by y1]
  function laid(w, x, y, bed, more) { return { over: words(w[0], x, y, w[3], w[4], '', w[4] === '#fff' ? 0.012 : 0.016) + (more || ''), bed: bed }; }
  function also(o, more) { for (var k in more) o[k] = more[k]; return o; }

  // Practice Night: Aunt Peg's postcard. tone: the mountain face.
  var PP_W = [['P.S. The goat is called Mabel.', 'Don’t tell her.'], 232, 205, 15, '#000'];
  add('practice', ['postcard'], 'Postcard from Aunt Peg', function () {
    var b = '';
    b += '<linearGradient id="pp-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc3e0"/><stop offset="1" stop-color="#d9ebf3"/></linearGradient>';
    b += rect(0, 0, W, H, 'url(#pp-s)');
    b += path('M20 90C60 80 70 96 104 88C130 82 150 92 170 86', 'none', ' stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".8"');
    b += path('M300 70C330 62 350 74 380 66C400 60 420 70 440 64', 'none', ' stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"');
    // the far range, then the mountain (a middling gray-violet; the words a shade darker)
    b += path('M0 230L70 170L120 200L190 140L250 190L300 160L360 210L420 170L480 205V360H0Z', '#a9aec4');
    b += path('M60 300L190 90L238 140L262 118L400 300Z', '#847e8a');
    b += hide(PP_W);
    b += path('M190 90L162 136L176 132L186 144L198 128L212 140L226 128L238 140Z', '#f6f6f8');
    b += path('M262 118L246 140L258 136L268 146L280 134Z', '#f6f6f8');
    // the meadow, a rock, the goat
    b += path('M0 288C80 262 180 276 260 268C340 260 420 270 480 262V360H0Z', '#8fbf74');
    b += path('M0 318C120 300 260 312 480 296V360H0Z', '#78ab5f');
    b += path('M300 300C304 280 330 272 356 276C380 280 392 294 390 306Z', '#9a958c');
    b += '<g transform="translate(316 238)">' +
      ell(30, 30, 24, 13, '#f4efe6') + rect(12, 36, 5, 20, '#e8e1d4') + rect(22, 38, 5, 18, '#e8e1d4') + rect(38, 38, 5, 18, '#e8e1d4') + rect(46, 36, 5, 20, '#e8e1d4') +
      ell(60, 20, 9, 7, '#f4efe6', ' transform="rotate(-20 60 20)"') + path('M56 12C54 4 58 0 62 2M62 12C62 4 66 1 69 4', 'none', ' stroke="#8a7a62" stroke-width="2.4" stroke-linecap="round"') +
      path('M64 26L66 34L62 30Z', '#cfc6b6') + ell(63, 19, 1.4, 1.4, '#3a3026') + '</g>';
    return card('pp', b, 'Greetings from the high pastures!', { quiet: [232, 214, 135, 30] });
  }, laid(PP_W, 240, 121, [[96, 80, 288, 94], '#92828c', 0.8, 15]));

  // The Lighthouse (beacon): Amos and Dilys outside the chapel. shadow: the open door.
  var BW_W = [['Whatever', 'the weather.', '— D.'], 240, 214, 13, '#fff'];
  var DOOR = ['M186 340V166C186 118 294 118 294 166V340Z', 'M196 340V172C196 132 284 132 284 172V340Z'];
  add('beacon', ['wedphoto'], 'Wedding photograph, 1911', function () {
    var b = '';
    b += rect(0, 0, W, H, '#d9ccb2');
    // the chapel: stone front, a pointed doorway standing open on the dark inside
    b += rect(70, 40, 340, 300, '#b3a184');
    for (var r = 0; r < 9; r++) b += line('M70 ' + (62 + r * 32) + 'H410', '#a5937a', 1.2);
    b += path(DOOR[0], '#8c7b62');
    b += path(DOOR[1], '#0c0a08');
    b += hide(BW_W);
    b += path('M150 40L240 0L330 40Z', '#a39176');
    // the steps, the path
    b += rect(60, 318, 360, 26, '#c6b799') + rect(0, 334, W, 26, '#cdbf9f');
    // him: a borrowed collar, a scowl; her: a hat with a feather, laughing
    b += figure(178, 340, 172, { coat: '#2e251d', collar: '#efe7d6', hair: '#3a2e22', head: '#c4ad8b' });
    b += line('M170 182h7M181 182h7', '#2a2119', 1.5) + line('M174 195q4 -2 8 0', '#4a3a2a', 1.4);
    b += figure(300, 340, 160, { coat: '#7d6b54', skirt: '#8a775e', hat: 'feather', hatc: '#4b3c2c', featherc: '#efe6d2', head: '#cbb492' });
    b += line('M294 205q6 6 12 0', '#4a3a2a', 1.5);
    return photo('bw', b, { seed: 11, quiet: DOOR[1] });
  }, laid(BW_W, 313, 140, ['M246 280V76C246 42 276 22 313 17C350 22 380 42 380 76V280Z', '#1e0d08', 1, 3]));

  // Numbers (numbers): Leif and Dagny on the jetty, 1955. shadow: the boat.
  var NU_W = [['Skarth, ’55. The big one', 'got away. — L.'], 146, 232, 13, '#fff'];
  var HULL = 'M36 214H260L242 256C200 266 96 266 62 256Z';
  add('numbers', ['photos'], 'L. & D., 1955', function () {
    var b = '';
    b += rect(0, 0, W, 150, '#cfc1a6');
    b += path('M0 120C60 112 120 118 180 110C240 104 300 112 360 106C420 100 460 106 480 104V160H0Z', '#b8a88c');
    b += rect(0, 150, W, 210, '#8f8170');
    for (var i = 0; i < 9; i++) b += line('M' + (10 + i * 52) + ' ' + (168 + (i % 3) * 22) + 'q14 -4 28 0', '#9a8b77', 1.4);
    // a rowboat tied up off the jetty, tarred black (shadow: her side)
    b += path(HULL, '#0c0a08') + line('M34 214H262', '#4a3d2f', 3) + line('M250 224L292 250', '#8a7a62', 1.4);
    b += hide(NU_W);
    // the jetty, running out from the right
    b += path('M250 300L480 250V360H220Z', '#6a5a46');
    for (var j = 0; j < 7; j++) b += line('M' + (250 + j * 34) + ' ' + (300 - j * 7.4) + 'L' + (230 + j * 36) + ' 360', '#584a39', 1.6);
    b += rect(262, 292, 8, 58, '#3f3326') + rect(452, 248, 8, 70, '#3f3326');
    // a broad man in a fisherman's sweater, laughing; a girl beside him, squinting
    b += figure(350, 300, 150, { coat: '#4c3f31', legs: '#2f271f', hat: 'cap', head: '#c3ab89' });
    b += line('M344 172q6 5 12 0', '#2f261d', 1.6);
    for (var k = 0; k < 5; k++) b += line('M' + (334 + k * 0) + ' ' + (190 + k * 9) + 'h32', '#5a4b3b', 1.2);
    b += figure(400, 290, 98, { coat: '#9a8668', skirt: '#86735a', hair: '#5a4735', head: '#cdb593' });
    return photo('nu', b, { seed: 5, quiet: HULL, ink: 'L. & D., 1955' });
  }, laid(NU_W, 272, 274, ['M72 238C160 238 240 246 300 248L480 252V313L104 316C86 309 76 290 72 238Z', '#160a06', 0.92, 2.5]));

  // The Aurelia Line (aurelia): first steam. shadow: the side of the boiler.
  var AU_W = [['First steam.', 'Every rivet set by hand.'], 220, 215, 14, '#fff'];
  var BOILER = 'M122 186H318Q330 186 330 198V244Q330 256 318 256H122Q110 256 110 244V198Q110 186 122 186Z';
  add('aurelia', ['photo'], 'The first run', function () {
    var b = '';
    b += rect(0, 0, W, H, '#d6c8ac');
    // the smoke, rolling back over the shed: a middling gray
    b += path('M120 40C140 10 200 16 214 40C240 20 300 26 304 56C340 46 380 64 372 96C400 110 392 146 360 150C350 170 300 170 286 156C260 176 200 172 190 150C150 160 110 140 118 112C90 100 96 60 120 40Z', '#8e8370');
    // the engine, side on: boiler, chimney, dome, cab, wheels
    b += rect(0, 300, W, 60, '#9b8a6e') + line('M0 304H480', '#5b4b39', 3) + line('M0 318H480', '#7a6a54', 2);
    b += path(BOILER, '#0d0b09');
    b += hide(AU_W);
    b += rect(146, 132, 26, 56, '#2e261e') + rect(138, 124, 42, 12, '#2a221b', ' rx="3"');
    b += path('M218 186C218 164 250 164 250 186Z', '#2e261e');
    b += rect(320, 150, 96, 106, '#33291f') + rect(332, 164, 34, 32, '#c8b896') + rect(312, 142, 112, 12, '#2a221b');
    b += rect(96, 248, 340, 16, '#221b15');
    [[150, 282, 26], [226, 282, 26], [380, 286, 20]].forEach(function (w) { b += '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="' + w[2] + '" fill="#241d16" stroke="#6b5a45" stroke-width="3"/>' + '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="5" fill="#6b5a45"/>'; });
    b += line('M150 282L226 282', '#5b4b39', 5);
    // the man on the footplate: bowler, beard, a hand on the regulator, grinning
    b += figure(372, 256, 96, { coat: '#2b231b', hat: 'bowler', beard: '#3b3025', head: '#c7b08d', arm: 'up' });
    b += line('M367 179q5 4 10 0', '#efe6d2', 1.4);
    return photo('au', b, { seed: 9, quiet: BOILER, ink: 'The first run. My son will drive her one day.' });
  }, laid(AU_W, 272, 188, ['M112 136H424C430 158 432 190 428 212H112Z', '#140905', 0.92, 2.5, [136, 177]]));

  // Dead Air (deadair): the staff picnic, 1939. mirror: the banner was printed back to front.
  var BANNER = '<g transform="translate(480 0) scale(-1 1)"><text x="240" y="122" font-family="Georgia, serif" font-weight="bold" font-size="22" letter-spacing="2" text-anchor="middle" fill="#3a2f24">MERIDIAN PICNIC · 1939</text></g>';
  add('deadair', ['photos'], 'Staff picnic, 1939', function () {
    var b = '';
    b += rect(0, 0, W, 190, '#d3c6ab') + rect(0, 190, W, 170, '#a69777');
    // two trees and a banner between them, its letters the wrong way round
    b += rect(40, 60, 14, 150, '#4a3d2f') + ell(47, 60, 52, 48, '#5e4f3d');
    b += rect(426, 56, 14, 154, '#4a3d2f') + ell(433, 56, 54, 50, '#5e4f3d');
    b += path('M56 86Q240 110 424 86L424 120Q240 144 56 120Z', '#efe6d2');
    b += BANNER;
    // forty people in two rows (a fair few of them, anyway)
    var tones = ['#3b3026', '#6d5d48', '#857258', '#4a3c2e', '#5b4b3a', '#9a8668'];
    for (var i = 0; i < 12; i++) b += figure(52 + i * 30, 268, 74, { coat: tones[i % 6], hat: i % 4 === 1 ? 'brim' : i % 4 === 3 ? 'cap' : '', head: '#c8b190' });
    for (var j = 0; j < 11; j++) b += figure(62 + j * 32, 318, 84, { coat: tones[(j + 3) % 6], skirt: j % 3 === 0 ? tones[(j + 2) % 6] : null, hat: j % 5 === 2 ? 'feather' : '', head: '#cbb493' });
    // at the end of the row: a thin man in spectacles, his arm round a young woman with a music case
    b += figure(420, 330, 96, { coat: '#2f261e', specs: true, head: '#cbb493', arm: 'round' });
    b += figure(450, 330, 86, { coat: '#8a7760', skirt: '#7a684f', hair: '#4a3b2c', head: '#cfb896', case: '#3a2f24' });
    return photo('da', b, { seed: 13, ink: 'W. & W.' });
  }, { over: '<g transform="translate(480 0) scale(-1 1)"><text x="240" y="88" font-family="Georgia, serif" font-weight="bold" font-size="24" letter-spacing="2" text-anchor="middle" fill="#3a2f24" opacity=".82">MERIDIAN PICNIC · 1939</text></g>' });

  // The Linden Bridge (linden): the painted postcard, whole and in halves. tone: the river.
  var LB_W = [['The last summer the bridge was open.'], 240, 312, 16, '#000'];
  function bridge() {
    var b = '';
    b += '<linearGradient id="lb-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d9a8"/><stop offset="1" stop-color="#cfe2e8"/></linearGradient>';
    b += rect(0, 0, W, H, 'url(#lb-s)');
    b += path('M0 150C80 140 140 150 200 142C280 132 360 146 480 136V200H0Z', '#b9c9b8');
    // the river: a middling blue-gray, the words a shade darker
    b += rect(0, 236, W, 124, '#7c8288');
    b += hide(LB_W);
    for (var i = 0; i < 6; i++) b += line('M' + (30 + i * 80) + ' ' + (262 + (i % 2) * 30) + 'q18 -5 36 0', '#93a2ad', 2);
    // the bridge: three stone arches, railings, lindens in flower along it
    b += path('M0 196H480V232H0Z', '#c9b89a');
    [[80, 70], [240, 80], [400, 70]].forEach(function (a) { b += path('M' + (a[0] - a[1]) + ' 232Q' + a[0] + ' ' + (232 - a[1] * 0.9) + ' ' + (a[0] + a[1]) + ' 232Z', '#5f6d78'); });
    b += line('M0 192H480', '#6b5a48', 3);
    for (var k = 0; k < 25; k++) b += line('M' + (k * 20 + 4) + ' 192V180', '#6b5a48', 2);
    b += line('M0 180H480', '#6b5a48', 2.5);
    for (var t = 0; t < 6; t++) { var x = 30 + t * 84; b += rect(x - 3, 130, 6, 52, '#6b5a48') + ell(x, 124, 30, 30, '#9cbf6a') + ell(x - 10, 116, 10, 8, '#e8e07a', ' opacity=".9"') + ell(x + 12, 128, 8, 6, '#e8e07a', ' opacity=".9"'); }
    // people strolling; at the east end, a girl with a parasol
    b += figure(130, 192, 44, { coat: '#6b5470', hat: 'brim', hatc: '#3b2f40' }) + figure(150, 192, 40, { coat: '#405a74', skirt: '#46627c', hat: 'brim', hatc: '#e8dcc0' });
    b += figure(300, 192, 46, { coat: '#3e4a3a', hat: 'bowler' });
    b += figure(410, 192, 42, { coat: '#e9e4f2', skirt: '#efe9f4', hair: '#6b4a2a' }) + path('M392 150Q410 132 428 150Z', '#d77b8a') + line('M410 150V172', '#6b5a48', 1.4);
    return b;
  }
  var RIVER = [240, 308, 160, 24], RIVER_BED = [[30, 212, 420, 44], '#747b7b', 0.75, 8];
  var TEAR = 'M240 0L252 30L230 62L256 96L228 132L254 168L226 206L252 244L230 282L250 318L236 360';
  add('linden', ['postcard'], 'Postcard of the Linden Bridge', function () {
    return card('lp', bridge() + line(TEAR, '#efe9dc', 2.2, ' opacity=".9"'), 'The Linden Bridge in summer', { seed: 3, quiet: RIVER });
  }, laid(LB_W, 240, 238, RIVER_BED, line(TEAR, '#efe9dc', 2.2, ' opacity=".9"')));
  add('linden', ['card_left'], 'Postcard, left half', function () {
    return card('ll', bridge(), 'The Linden Bridge in summer', { seed: 3, clip: TEAR + 'L0 360L0 0Z', edge: TEAR, quiet: RIVER });
  }, also(laid(LB_W, 240, 238, RIVER_BED), { clip: TEAR + 'L0 360L0 0Z', edge: TEAR, file: 'postcard' }));
  add('linden', ['card_right'], 'Postcard, right half', function () {
    return card('lr', bridge(), 'The Linden Bridge in summer', { seed: 3, clip: TEAR + 'L480 360L480 0Z', edge: TEAR, quiet: RIVER });
  }, also(laid(LB_W, 240, 238, RIVER_BED), { clip: TEAR + 'L480 360L480 0Z', edge: TEAR, file: 'postcard' }));

  // The Linden Bridge (linden): Dorota's husband, in an oval. shadow: his coat.
  var LH_W = [['For D. — always.'], 240, 318, 18, '#fff'];
  var COAT = 'M90 360C96 290 150 254 240 248C330 254 384 290 390 360Z';
  add('linden', ['husband_photo'], 'Framed photograph', function () {
    var b = '';
    b += '<radialGradient id="lh-b" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#d8c9ab"/><stop offset="1" stop-color="#a8977a"/></radialGradient>';
    b += rect(0, 0, W, H, 'url(#lh-b)');
    // shoulders in a dark coat (the words a shade lighter than the dark)
    b += path(COAT, '#0c0a08');
    b += hide(LH_W);
    // the wing collar, a tie, the face: kind, older, smiling at someone just out of the picture
    b += path('M206 252L240 290L274 252L262 246L240 266L218 246Z', '#efe8da') + path('M232 262L248 262L244 300L236 300Z', '#3a3026');
    b += rect(222, 214, 36, 40, '#c2ab88');
    b += ell(240, 168, 52, 62, '#cbb593');
    b += path('M190 150C188 108 220 92 244 94C276 96 294 116 292 150C284 132 262 122 240 124C218 124 198 134 190 150Z', '#d9d0c0');
    b += line('M214 162q8 -5 16 0M250 162q8 -5 16 0', '#5a4a38', 2) + ell(222, 168, 2.4, 2.4, '#3a2f24') + ell(258, 168, 2.4, 2.4, '#3a2f24');
    b += path('M220 196C228 210 252 210 260 196C250 202 230 202 220 196Z', '#6a5642');
    b += path('M216 190C226 184 254 184 264 190C254 188 226 188 216 190Z', '#e2d8c6');
    return photo('lh', b, { seed: 21, oval: true, quiet: COAT });
  }, laid(LH_W, 240, 307, ['M54 250C150 244 330 244 426 250L422 262L404 284L382 302L350 320L300 331H180L130 320L98 302L76 284L58 262Z', '#160a06', 0.92, 2.5, [244, 293]]));

  // A painted picture (src, a data: address of a webp, png or jpeg) filling the frame, with the
  // picture's hidden line over it, and its torn edge when it is half of a card.
  function bedOf(cid, b) {
    if (!b) return '';
    var s = b[0], fill = b[1], defs = '<filter id="' + cid + '-b" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="' + b[3] + '"/></filter>';
    if (b[4]) {
      defs += '<linearGradient id="' + cid + '-f" gradientUnits="userSpaceOnUse" x1="0" y1="' + b[4][0] + '" x2="0" y2="' + b[4][1] + '"><stop offset="0" stop-color="' + fill + '" stop-opacity="0"/><stop offset="1" stop-color="' + fill + '"/></linearGradient>';
      fill = 'url(#' + cid + '-f)';
    }
    var extra = (b[2] < 1 ? ' opacity="' + b[2] + '"' : '') + ' filter="url(#' + cid + '-b)"';
    return '<defs>' + defs + '</defs>' + (typeof s === 'string' ? path(s, fill, extra) : rect(s[0], s[1], s[2], s[3], fill, ' rx="' + n(Math.min(s[2], s[3]) / 2) + '"' + extra));
  }
  var SRC = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/;
  function painted(sid, id, p, src) {
    var o = p.paint, cid = 'pt-' + sid + '-' + id;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '">' +
      (o.clip ? '<defs><clipPath id="' + cid + '"><path d="' + o.clip + '"/></clipPath></defs><g clip-path="url(#' + cid + ')">' : '') +
      '<image href="' + src + '" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="xMidYMid slice"/>' + bedOf(cid, o.bed) + (o.over || '') +
      (o.clip ? '</g>' + line(o.edge, '#cfc6b2', 1.4) : '') + '</svg>';
  }

  var cache = {};
  function get(storyId, id, src) {
    var s = PICS[storyId], p = s && s[id];
    if (!p) return null;
    var k = storyId + ':' + id;
    if (src && SRC.test(src)) {
      var c = cache[k + ':painted'];
      if (!c || c.src !== src) c = cache[k + ':painted'] = { title: p.title, svg: painted(storyId, id, p, src), w: W, h: H, painted: true, src: src };
      return c;
    }
    if (!cache[k]) cache[k] = { title: p.title, svg: p.make(), w: W, h: H };
    return cache[k];
  }
  function list(storyId) { return Object.keys(PICS[storyId] || {}); }
  function fileOf(storyId, id) { var s = PICS[storyId], p = s && s[id]; return p ? p.paint.file || id : null; }

  var api = { get: get, list: list, fileOf: fileOf, W: W, H: H };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersPics = api;
})(typeof window !== 'undefined' ? window : null);
