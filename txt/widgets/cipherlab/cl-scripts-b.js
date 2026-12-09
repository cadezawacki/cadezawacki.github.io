/* Cipher Lab — constructed scripts, part B: Klingon pIqaD, Kryptonian,
 * Interlac, Tengwar, Cirth, Futurama's Alienese and Sherman's Circular
 * Gallifreyan.
 *
 * Every glyph here was drawn by hand for Cipher Lab, by eye from published
 * reference charts (sources noted per script); no font outlines or path data
 * were copied. Letter mappings are public facts about each script. */
(function (CL) {
  'use strict';
  var U = CL.util;

  // ------------------------------------------------------------ shared bits
  function tokenArray(input) {
    if (Array.isArray(input)) return input.map(function (t) { return t == null ? '' : String(t); });
    return Array.from(String(input == null ? '' : input));
  }
  // A plain letter-for-letter glyph cipher: encode through glyphTokens (case
  // folded, whitespace collapsed), decode by reading the keys back.
  function letterCipher(def, setId) {
    var set = CL.glyphs(setId);
    def.glyphs = setId;
    def.encode = function (text) { return { tokens: U.glyphTokens(String(text == null ? '' : text), set) }; };
    def.decode = function (tokens) { return U.tokensText(tokenArray(tokens)); };
    def.norm = function (text) { return U.tokensText(U.glyphTokens(String(text == null ? '' : text), set)); };
    return CL.add(def);
  }
  function glyphSet(id, o) {
    var cache = {};
    o.svg = function (k) {
      if (!Object.prototype.hasOwnProperty.call(o.draw, k)) return '';
      if (cache[k] == null) cache[k] = o.draw[k]();
      return cache[k];
    };
    return CL.addGlyphs(id, o);
  }
  function path(d, extra) { return '<path d="' + d + '"' + (extra ? ' ' + extra : '') + '/>'; }

  // ================================================================ pIqaD
  // Klingon pIqaD letter shapes as used by the Klingon Language Institute
  // (reference: Wikimedia Commons "KLI pIqaD.svg"). Filled blade shapes drawn
  // on a 100×100 grid (baseline near y 85), shown through an 84×73 window. Row 2 / digit shapes were read off the
  // chart higher up and are shifted down to the same baseline.
  function kp(d, dy, evenodd) {
    return function () {
      return '<path d="' + d + '" transform="translate(-13,' + ((dy || 0) - 16) + ')"' + (evenodd ? ' fill-rule="evenodd"' : '') + '/>';
    };
  }
  var PIQAD = {
    'a': kp('M17,73 Q38,50 57,20 L82,20 L82,23 Q62,25 54,37 Q51,46 58,49 L73,52 L56,55 Q52,57 56,59 Q74,64 82,85 Q76,72 50,72 Z'),
    'b': kp('M21,35 Q30,22 35,18 Q41,25 47,31 Q58,20 84,20 Q63,25 55,36 Q57,62 75,85 Q51,66 45,44 Q37,46 31,50 Q31,41 21,35 Z'),
    'ch': kp('M17,66 Q30,45 40,20 Q47,40 60,52 Q77,48 90,20 Q86,48 86,72 Q86,86 72,85 L60,85 Q50,84 43,74 Q58,79 70,76 Q74,72 72,60 L51,61 L50,50 Q32,52 17,66 Z'),
    'D': kp('M45,18 Q46,30 52,38 L80,64 Q86,72 76,76 Q64,81 52,82 L52,78 Q64,76 68,71 L52,50 Q44,38 45,18 Z M48,52 Q46,62 36,70 Q28,78 33,81 L46,82 L46,77 L41,77 Q40,74 44,68 Q49,60 48,52 Z'),
    'e': kp('M37,20 L79,20 L78,31 L47,32 Q45,50 46,64 L50,73 L43,84 Q39,78 39,64 Q36,40 37,20 Z'),
    'gh': kp('M41,20 L82,20 Q86,24 90,30 Q75,28 63,28 L61,64 Q78,66 88,75 Q60,70 40,76 Q28,80 18,85 Q30,72 50,66 L53,28 Q48,28 46,27 Z'),
    'H': kp('M56,20 L70,36 Q60,45 55,52 Q52,60 56,68 Q61,76 63,83 Q54,78 48,70 Q38,58 37,37 Z M43,38 L61,34 Q57,46 51,48 Q45,48 43,38 Z', 0, true),
    'I': kp('M37,20 L41,20 Q34,30 40,38 Q48,46 55,40 Q61,30 62,21 L78,21 Q80,30 78,35 Q68,46 58,55 Q56,62 58,68 Q64,78 75,82 Q60,80 52,70 L42,55 Q30,44 28,37 Q30,26 37,20 Z'),
    'j': kp('M30,30 L43,20 Q65,24 86,24 L85,33 Q79,34 77,40 Q70,60 63,73 Q65,56 69,44 Q68,35 61,36 Q55,40 52,50 Q42,70 25,78 Q40,62 44,42 Q40,34 30,30 Z'),
    'l': kp('M37,73 L58,35 Q62,25 67,20 Q75,25 80,35 Q72,37 62,40 L52,60 Q62,62 70,68 Q76,75 80,85 Q70,75 55,73 Z'),
    'm': kp('M28,38 L49,20 Q58,22 64,30 L72,38 Q66,52 61,67 L60,48 Q60,38 56,37 Q47,40 47,55 Q50,72 60,85 Q42,74 34,62 Q28,52 28,38 Z'),
    'n': kp('M28,43 Q40,28 50,20 Q62,22 70,29 L75,33 Q62,36 52,35 L42,41 L74,42 L79,47 L72,50 L58,51 Q56,60 64,70 Q70,78 76,85 L62,84 Q50,72 42,62 Q32,50 28,43 Z'),
    'ng': kp('M20,20 L88,20 Q92,30 85,47 Q80,38 78,35 Q72,28 66,34 Q63,40 66,44 L55,44 Q48,46 50,55 Q58,68 80,85 Q60,82 45,72 Q30,62 30,53 Q34,42 40,36 Q30,26 20,20 Z'),
    'o': kp('M20,11 L75,13 Q74,20 72,22 L80,27 L73,30 L75,40 L63,47 Q58,52 61,60 Q66,70 75,76 Q60,72 52,62 Q46,52 50,45 Q56,38 56,30 Q54,24 47,22 Q32,16 20,11 Z', 9),
    'p': kp('M50,11 Q52,20 53,27 Q72,28 71,45 Q66,64 30,73 Q55,62 60,48 Q62,36 55,34 Q46,34 37,40 Q42,32 48,28 Q48,20 50,11 Z', 9),
    'q': kp('M59,15 L66,25 L60,35 Q66,45 65,55 Q62,68 59,76 L58,70 Q56,58 52,50 L40,35 Z', 9),
    'Q': kp('M33,42 Q42,30 51,20 Q65,17 77,11 Q70,28 54,37 Q47,40 47,44 Q60,50 56,60 Q48,70 32,75 Q44,66 46,58 Q44,48 33,42 Z', 9),
    'r': kp('M30,11 L80,12 L82,20 Q76,18 73,21 Q74,27 81,30 Q74,34 67,35 L43,70 L37,76 Q46,52 58,28 Q50,18 30,11 Z', 9),
    'S': kp('M35,11 Q48,16 60,15 L75,15 Q60,20 54,26 Q48,36 51,45 Q56,55 66,60 Q80,66 88,73 Q60,66 40,70 Q30,72 20,75 Q35,65 40,55 Q46,45 46,34 Q45,20 35,11 Z', 9),
    't': kp('M24,73 Q30,50 40,31 Q38,48 47,52 Q54,53 60,44 Q70,25 83,11 Q80,30 82,50 Q60,52 45,60 Q34,66 24,73 Z', 9),
    'tlh': kp('M24,23 Q32,14 40,11 Q46,14 45,22 L48,36 L68,15 Q62,13 60,11 L82,11 Q72,25 60,38 Q52,48 57,56 Q66,68 73,73 L56,76 Q45,70 40,62 Q30,50 34,40 Q40,30 38,26 Q30,22 24,23 Z', 9),
    'u': kp('M22,75 Q40,45 55,25 Q65,15 73,11 Q72,20 75,27 Q62,30 57,40 Q55,46 60,46 Q68,44 72,37 L76,44 L88,50 Q70,50 58,55 Q40,62 22,75 Z', 9),
    'v': kp('M28,35 Q30,45 36,50 Q50,52 62,50 Q72,25 95,11 Q84,30 82,50 Q85,65 88,75 L84,76 Q80,68 75,62 Q62,60 50,60 Q36,60 30,66 Q25,72 20,76 Q20,55 23,42 Q25,37 28,35 Z', 9),
    'w': kp('M21,11 L79,11 Q60,18 38,20 Q33,23 33,32 Q34,52 43,76 Q32,62 27,48 Q21,30 21,11 Z', 9),
    'y': kp('M40,11 L82,13 Q74,32 68,45 Q70,62 77,75 Q55,62 35,50 Q24,42 23,35 Q28,20 40,11 Z M46,20 Q58,15 57,30 Q56,40 53,45 Q44,42 42,33 Q42,25 46,20 Z', 9, true),
    "'": kp('M53,15 Q62,22 59,28 Q54,34 56,40 Q60,45 60,49 Q52,45 50,38 Q50,32 55,26 Q55,20 53,15 Z', 9),
    '1': kp('M20,63 Q24,35 33,11 Q55,6 80,2 Q60,12 50,15 Q36,22 20,63 Z', 18),
    '2': kp('M62,3 Q26,30 59,64 Q40,32 62,3 Z', 18),
    '3': kp('M52,3 Q28,20 34,36 Q44,54 74,67 Q52,58 46,48 Q43,40 48,35 L74,25 L50,28 Q46,15 52,3 Z', 18),
    '4': kp('M38,5 L83,60 L82,63 L40,63 Q35,55 28,40 Q42,50 52,52 Q56,50 55,45 L38,5 Z M47,12 Q62,4 83,3 Q72,10 60,14 Q56,18 57,22 Q50,18 47,12 Z', 18),
    '5': kp('M75,4 Q55,4 48,12 Q40,30 50,48 Q57,58 63,67 Q66,55 60,45 L70,36 L57,40 Q54,36 55,32 L70,26 L55,28 Q51,16 60,10 Q67,6 75,4 Z', 18),
    '6': kp('M26,7 Q40,18 55,20 Q70,18 83,15 L80,30 Q78,48 73,64 Q74,50 71,38 Q64,32 55,32 Q45,32 41,40 Q37,48 34,55 Q32,40 30,25 Q28,15 26,7 Z', 18),
    '7': kp('M29,27 L43,10 Q48,18 54,22 Q63,12 75,3 Q58,22 58,36 Q60,50 75,65 Q56,56 53,40 L47,41 Q44,38 46,33 Q37,31 29,27 Z', 18),
    '8': kp('M40,6 L62,6 L58,14 Q64,22 72,14 Q78,8 84,3 Q76,15 70,30 Q66,40 70,48 Q76,56 85,63 Q76,62 68,57 Q63,55 60,60 L48,60 Q44,56 38,57 Q30,60 22,63 Q30,56 35,48 Q40,40 35,30 Q30,15 22,3 Q30,8 36,14 Q42,22 45,14 Z', 18),
    '9': kp('M54,3 Q62,16 78,24 Q66,22 58,22 Q55,30 56,40 Q58,55 62,64 L46,64 Q50,52 51,40 Q52,30 50,22 Q42,20 31,24 Q46,16 54,3 Z', 18),
    '0': kp('M33,31 Q58,17 83,30 Q58,43 33,31 Z', 18),
    '.': kp('M30,48 L51,13 L72,48 Z', 18),
    ',': kp('M30,13 L72,13 L51,49 Z', 18)
  };
  var PIQAD_KEYS = ['a', 'b', 'ch', 'D', 'e', 'gh', 'H', 'I', 'j', 'l', 'm', 'n', 'ng', 'o', 'p', 'q', 'Q', 'r', 'S', 't', 'tlh', 'u', 'v', 'w', 'y', "'",
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.', ','];
  glyphSet('piqad', { name: 'Klingon pIqaD', w: 84, h: 73, paint: 'fill', keys: PIQAD_KEYS, draw: PIQAD });

  // ============================================================ Kryptonian
  // The DC Comics Kryptonian substitution alphabet of 2000 (Georg Brewer's
  // design; reference: the alphabet and number charts on kryptonian.info/brewer).
  // Drawn on a 100-unit grid, cap height y 26–83; thin lines are strokes, bars
  // and dots are filled, and diamonds keep the chart's heavy right-hand side.
  var KF = ' fill="currentColor" stroke="none"';
  function kBar(x0, y0, x1, y1) { return '<rect x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '"' + KF + '/>'; }
  function kDot(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 3.4) + '"' + KF + '/>'; }
  // A bar with a round bite out of one side at height ny.
  function kNotch(x0, y0, x1, y1, side, ny) {
    var r = 3.6;
    return side === 'l'
      ? path('M' + x0 + ',' + y0 + 'H' + x1 + 'V' + y1 + 'H' + x0 + 'V' + (ny + r) + 'A' + r + ',' + r + ' 0 0 0 ' + x0 + ',' + (ny - r) + 'Z', KF.slice(1))
      : path('M' + x0 + ',' + y0 + 'H' + x1 + 'V' + (ny - r) + 'A' + r + ',' + r + ' 0 0 0 ' + x1 + ',' + (ny + r) + 'V' + y1 + 'H' + x0 + 'Z', KF.slice(1));
  }
  function kLine(d, w) { return path(d, w ? 'stroke-width="' + w + '"' : ''); }
  function kRing(x, y, r, w) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>'; }
  function kBox(x0, y0, x1, y1, w) { return '<rect x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '"' + (w ? ' stroke-width="' + w + '"' : '') + ' stroke-linejoin="miter"/>'; }
  // Diamond from its left, top, right and bottom points; the heavy side is 'r' or 'l'.
  function kDiamond(l, t, r, b, heavy) {
    var L = l + ',' + b[2], R = r + ',' + b[2], T = t[0] + ',' + t[1], B = b[0] + ',' + b[1];
    var thin = kLine('M' + (heavy === 'r' ? T + 'L' + L + 'L' + B : T + 'L' + R + 'L' + B), 2.6);
    var thick = kLine('M' + (heavy === 'r' ? T + 'L' + R + 'L' + B : T + 'L' + L + 'L' + B), 6);
    return thin + thick;
  }
  function dia(cx, mid, half, top, bot, heavy) { return kDiamond(cx - half, [cx, top], cx + half, [cx, bot, mid], heavy); }
  var KRYPTON = {
    A: function () { return kNotch(40, 26, 48, 70, 'l', 52) + kBar(52.5, 26, 56, 70) + kDot(43.5, 81) + kDot(54.5, 81); },
    B: function () { return kNotch(13, 26, 21, 83, 'r', 65) + kBox(36, 27.5, 79, 81.5, 3.6); },
    C: function () { return kRing(34, 47, 15, 3) + kRing(64, 47, 15, 3) + kBar(27, 68.5, 72, 71.5); },
    D: function () { return kBox(15.5, 27.5, 59.5, 81.5, 3.6) + kNotch(75, 26, 83, 83, 'l', 65); },
    E: function () { return kBox(34, 29.5, 64, 56.5, 4) + kDot(49, 15) + kDot(49, 62) + kDot(49, 80); },
    F: function () { return kRing(28, 50, 10, 2.4) + kBar(18, 48.2, 40, 51.8) + dia(58.5, 50, 19, 13, 82, 'l'); },
    G: function () { return kRing(48, 32, 15.5, 3.2) + kRing(48, 65, 16.5, 3.2); },
    H: function () { return kDot(28, 22) + kBox(15, 37, 43, 63, 4) + dia(64, 50, 19, 14, 83, 'r'); },
    I: function () { return kBar(18, 48.3, 66, 51.7) + kDot(75, 41, 3.6); },
    J: function () { return kDot(31, 50, 3.6) + kRing(54, 39.5, 11.5, 2.6) + kRing(54, 62.5, 11.5, 2.6); },
    K: function () { return kRing(47, 24.5, 11.5, 2.6) + kRing(47, 50, 11.5, 2.6) + kBox(29, 36, 69, 71, 4); },
    L: function () { return kRing(45, 51, 25, 4.2) + kBar(71.5, 27, 75.5, 77) + kDot(73.5, 15); },
    M: function () { return dia(31, 50, 19, 13, 83, 'r') + kBox(53, 37, 81, 63, 4.4) + kDot(69, 72, 3.6); },
    N: function () { return dia(50, 50, 20, 13, 83, 'r'); },
    O: function () { return kBar(30, 26, 34, 83) + kNotch(39, 26, 47, 83, 'r', 65) + kBar(52, 26, 56, 83) + kDot(65, 64, 3.6); },
    P: function () { return dia(29, 50, 19, 13, 83, 'r') + kBar(48, 48.2, 88, 51.8) + kRing(68, 50, 10, 2.4); },
    Q: function () { return kRing(50, 49, 26, 4.6) + kRing(50, 87, 9.5, 2.4) + kBar(28, 85.2, 72, 88.8); },
    R: function () { return kDot(33, 22) + dia(45, 50, 20, 13, 80, 'r') + kBar(30, 78, 75, 83); },
    S: function () {
      // Simplified to a plain rhombus around the two ovals.
      return kLine('M50,13L86,47L50,82', 5) + kLine('M50,13L14,47L50,82', 2.6) +
        '<ellipse cx="50" cy="38" rx="15" ry="7.5" stroke-width="3"/><ellipse cx="50" cy="56" rx="15" ry="7.5" stroke-width="3"/>';
    },
    T: function () { return kDot(34, 30.5) + kBar(44, 28, 70, 33) + kBar(49, 28, 54, 78); },
    U: function () { return kDot(43, 33) + kDot(58, 33) + kNotch(41, 45, 48, 83, 'l', 62) + kBar(56, 45, 59.5, 83); },
    V: function () { return kRing(55, 51, 18, 3.6) + kBar(20, 48.3, 61, 51.7); },
    W: function () { return kRing(33, 50, 15.5, 3.2) + kRing(65, 50, 15.5, 3.2) + kBar(1, 48.3, 36, 51.7) + kBar(62, 48.3, 97, 51.7); },
    X: function () { return kBox(23.8, 18.8, 69.2, 61.2, 3.6) + kDot(35, 75, 3.4) + kBar(47, 70, 69, 78); },
    Y: function () { return kDot(31, 15, 3.4) + kDot(47, 15, 3.4) + kBar(46, 25, 50.5, 84) + kNotch(59, 25, 67, 84, 'r', 65); },
    Z: function () { return kBar(17, 49.5, 64, 53) + kBar(63, 49.5, 77, 70) + kDot(70, 33, 3.4); },
    0: function () { return kRing(50, 49, 18, 3.6) + kDot(62, 49, 3.4); },
    1: function () { return kBar(46, 24, 53, 82); },
    2: function () { return kBar(41, 24, 45, 82) + kBar(50, 60, 58, 82); },
    3: function () { return kBar(37, 24, 41, 82) + kBar(45.5, 24, 49.5, 82) + kBar(50.5, 24, 54.5, 82) + kBar(59, 24, 63, 82); },
    4: function () { return dia(50, 50, 20, 12, 80, 'r') + kBar(30, 48.3, 70, 51.7); },
    5: function () { return kBox(41.5, 25.5, 54.5, 80.5, 3) + kLine('M41.5,48H54.5', 2.6) + kBar(40, 24, 43.5, 82); },
    6: function () { return kBar(42, 24, 46, 82) + kDot(51, 79, 3.4); },
    7: function () { return kBar(36, 24, 40, 82) + kBar(56, 24, 60, 82) + kDot(47, 49, 3.4) + kBar(43, 60, 51, 82); },
    8: function () { return kRing(49, 49, 18.5, 3.6); },
    9: function () { return kDot(42, 27, 3.4) + kBar(48, 24, 52, 82); }
  };
  var KR_KEYS = U.ALPHA.split('').concat('0123456789'.split(''));
  glyphSet('kryptonian', {
    name: 'Kryptonian', w: 100, h: 90, stroke: 2.6, keys: KR_KEYS,
    draw: (function () {
      var o = {};
      KR_KEYS.forEach(function (k) { o[k] = function () { return '<g transform="translate(0,-8)">' + KRYPTON[k]() + '</g>'; }; });
      return o;
    })()
  });

  // ============================================================== Interlac
  // The Legion of Super-Heroes' Interlac alphabet (codified in Legion of
  // Super-Heroes vol. 2 #312, 1984); reference: the Interlac font table on
  // Wikipedia (File:Interlac Landscape.JPG). Letters are hollow block shapes,
  // drawn here as outlines on a grid with the baseline at y 60.
  function ip(d) { return function () { return '<path d="' + d + '"/>'; }; }
  function ic(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  function iTri(x0, x1, top) { return 'M' + x0 + ',59 L' + x1 + ',' + top + ' V59 Z'; }
  function iPill(x0, x1) { return '<rect x="' + x0 + '" y="17" width="' + (x1 - x0) + '" height="43" rx="3"/>'; }
  var INTERLAC = {
    A: ip('M36,18 H67 Q69,40 54,54 Q46,60 37,61 Q35,58 39,56 Q50,48 53,37 H37 Z'),
    B: ip('M28,17 H67 Q73,18 72,28 Q71,33 65,33 H55 V54 Q60,55 61,61 H39 V35 H34 L32,38 H28 Z'),
    C: ip('M30,17 H64 V28 H42 V48 Q44,51 48,48 Q52,45 58,46 H66 Q70,47 70,52 V56 Q70,61 65,61 H30 Z'),
    D: ip('M51,18 A21,21 0 1 1 30,40 Q30,38 33,38 H49 V20 Q49,18 51,18 Z'),
    E: ip('M27,17 H80 V35 H39 Q36,42 40,48 Q44,55 38,60 Q32,63 28,58 Q27,56 27,52 Z'),
    F: function () { return path('M27,17 H45 V35 H39 Q36,42 40,48 Q44,55 38,60 Q32,63 28,58 Q27,56 27,52 Z') + '<rect x="51" y="17" width="26" height="17"/>'; },
    G: ip('M48,15 A21,23 0 0 0 48,61 Z M56,15 A21,23 0 0 1 56,61 Z'),
    H: ip('M33,8 H53 L47,16 V45 H66 V38 H71 V60 H65 Q63,55 58,55 H44 Q40,55 39,60 H33 Z'),
    I: ip('M40,8 H63 V24 Q60,25 58,27 V60 H40 Z'),
    J: ip('M27,50 L59,8 Q53,22 57,32 Q64,40 80,42 Q74,54 66,62 H55 Q50,60 49,51 Z'),
    K: ip('M42,5 H60 V48 H66 V61 H48 V44 H42 V29 H47 V22 H42 Z'),
    L: ip('M29,8 H56 L50,16 V45 H72 V38 H77 V58 H45 Q40,58 38,62 H33 V36 Q29,34 29,30 Z'),
    M: ip('M16,18 H84 V32 Q83,36 78,36 H76 V61 H64 V36 H37 V61 H25 V36 H20 Q16,35 16,31 Z'),
    N: ip('M17,16 H85 V34 H40 V60 H27 V36 H21 Q17,35 17,30 Z'),
    O: ip('M48,7.3 V24 Q48,26 50,26 H54 Q56,26 56,24 V7.3 A26,26 0 1 1 48,7.3 Z'),
    P: ip('M64,8 V60 A27,27 0 0 1 64,8 Z'),
    Q: ip('M50,5 V22 H63 V17 H74 V47 H50 V58 A27.6,27.6 0 0 1 50,5 Z'),
    R: ip('M27,6 H80 V56 H62 Q57,55 58,50 Q65,46 64,38 Q62,28 50,28 H35 V31 H27 Z'),
    S: ip('M27,38 H47 V14 H79 V22 H62 V49 H37 V59 H27 Z'),
    T: ip('M31,5 H43 V14 H56 V5 H69 V30 H60 L62,60 H38 L40,30 H31 Z'),
    U: ip('M22,17 H74 V25 H65 L42,58 Z'),
    V: ip('M27,17 H77 L50,58 Z'),
    W: ip('M10,17 H83 L66,58 L47.5,18 L29,58 Z'),
    X: ip('M30,13 H70 L28,59 H73 Z'),
    Y: ip('M42,16 H56 V25 H75 V56 Q73,60 69,59 Q63,58 64,52 V44 Q64,40 60,40 H43 Q39,40 39,44 V52 Q40,58 34,59 Q30,59 29,56 V25 H42 Z'),
    Z: ip('M68,5 H82 L37,59 H23 Z'),
    1: function () { return ic(50, 47, 9); },
    2: function () { return ic(51, 21, 9) + ic(51, 47, 9); },
    3: function () { return ic(40, 21, 9) + ic(40, 49, 9) + ic(68, 37, 9); },
    4: function () { return path(iTri(36, 70, 19)); },
    5: function () { return path(iTri(24, 57, 19)) + iPill(68, 80); },
    6: function () { return path(iTri(13, 52, 17)) + ic(72, 43, 9); },
    7: function () { return path(iTri(18, 50, 22)) + ic(74, 27, 8) + ic(74, 49, 9); },
    8: function () { return path(iTri(17, 49, 17)) + iPill(57, 64) + iPill(72, 79); },
    9: function () { return path('M25,59 L50,18 L75,59 Z'); },
    0: function () { return path('M20,59 L46,20 L72,59 Z') + ic(78, 29, 7); }
  };
  var IL_KEYS = U.ALPHA.split('').concat('1234567890'.split(''));
  glyphSet('interlac', {
    name: 'Interlac', w: 82, h: 62, stroke: 2.6, keys: IL_KEYS,
    draw: (function () {
      var o = {};
      IL_KEYS.forEach(function (k) { o[k] = function () { return '<g transform="translate(-8,-3)">' + INTERLAC[k]() + '</g>'; }; });
      return o;
    })()
  });

  // =============================================================== Tengwar
  // Fëanor's Tengwar, letter shapes after the general chart on Wikimedia
  // Commons ("Tengwar alphabet with row and column headings.svg"; osse and the
  // short carrier from "Tengwar modi2 EN.svg"). Monoline strokes on a grid with
  // the bows between y 40 and the baseline at 61; ascenders reach y 13 and
  // descenders y 88. Tinco-row bows hang from the stem top; calma-row bows
  // join the stem at the bottom, as in Tolkien's letters.
  var T_STEM = {
    dl: 'M39,39 C39,60 38,78 33,88', al: 'M42,13 C39,24 39,48 38,62', sl: 'M39,40 C39,48 38,56 36,62',
    dr: 'M61,39 C61,60 60,78 56,88', ar: 'M64,13 C61,24 61,48 60,62', sr: 'M61,40 C61,48 60,56 58,62'
  };
  var T_BOW = {
    // right of a left stem
    open: 'M39,43 C46,37 62,37 62,49 C62,56 57,60 52,60',
    closed: 'M39,43 C46,37 61,37 61,49 C61,54 59,58 56,60 M38,61 H60 Q66,61 69,57',
    open2: 'M39,43 C44,38 53,38 53,48 C53,55 50,59 47,60 M53,45 C58,38 74,37 74,49 C74,56 70,60 65,60',
    closed2: 'M39,43 C44,38 54,38 54,48 V61 M54,45 C60,38 74,38 74,49 C74,55 72,58 69,60 M38,61 H72 Q78,61 81,57',
    // left of a right stem
    lopen: 'M51,42 C41,40 38,44 38,50 C38,57 45,61 60,61',
    lclosed: 'M61,41 C50,40 38,40 38,49 C38,57 45,61 60,61',
    lopen2: 'M55,42 C49,40 47,45 47,50 C47,57 52,61 60,61 M38,42 C29,40 26,45 26,51 C26,57 32,61 47,61',
    lclosed2: 'M61,41 H33 C27,41 26,46 26,51 C26,57 32,61 47,61 H60 M47,41 C46,48 46,55 47,61'
  };
  // Two-bow letters are shifted so they sit centered like the one-bow ones.
  function tw(stem, bow) {
    var dx = /2$/.test(bow) ? (stem.charAt(1) === 'l' ? -6 : 6) : 0;
    return function () { return path(T_STEM[stem] + ' ' + T_BOW[bow], dx ? 'transform="translate(' + dx + ',0)"' : ''); };
  }
  function tp(d) { return function () { return path(d); }; }
  var TENGWAR = {
    tinco: tw('dl', 'open'), parma: tw('dl', 'closed'), calma: tw('dr', 'lopen'), quesse: tw('dr', 'lclosed'),
    ando: tw('dl', 'open2'), umbar: tw('dl', 'closed2'), anga: tw('dr', 'lopen2'), ungwe: tw('dr', 'lclosed2'),
    formen: tw('al', 'closed'), harma: tw('ar', 'lopen'), ampa: tw('al', 'closed2'), unque: tw('ar', 'lclosed2'),
    numen: tw('sl', 'open2'), malta: tw('sl', 'closed2'), vala: tw('sl', 'closed'), anna: tw('sr', 'lopen'),
    romen: tp('M39,22 C40,30 46,35 52,40 M62,21 C61,30 57,35 52,40 C44,46 40,52 40,58 C40,64 47,65 53,60'),
    lambe: tp('M36,23 C50,20 64,20 76,17 M44,22 C34,30 30,40 32,48 C35,58 43,61 50,61 C59,61 65,55 65,49 C65,45 63,44 61,45'),
    silme: tp('M57,14 C52,24 44,36 41,46 C38,56 42,61 49,61 C56,61 60,56 60,50 C60,47 58,46 56,47'),
    silmenuq: tp('M42,24 C38,20 39,14 46,12 C55,10 62,14 61,23 C60,34 50,46 44,61'),
    esse: tp('M57,14 C52,24 44,36 41,46 C38,56 42,61 49,61 C56,61 60,56 60,50 C60,47 58,46 56,47 M46,61 C41,66 40,74 43,79 C46,84 54,84 57,79 C58,76 56,74 54,75'),
    hyarmen: tp('M37,16 C41,12 44,15 46,21 L57,58 C59,62 63,62 66,58 M49,36 L40,58 C38,62 35,61 34,59'),
    yanta: tp('M41,41 C44,39 46,42 48,46 L56,59 C58,62 61,61 63,58 M50,50 L43,59 C41,61 38,61 37,59'),
    ure: function () { return '<ellipse cx="50" cy="50.5" rx="11.5" ry="10.5"/>'; },
    osse: tp('M58,44 C54,39 40,39 39,50 C38,59 46,62 52,61 C56,60 59,58 60,55'),
    telco: tp('M43,45 L52,40 C52,48 52,55 50,61')
  };
  // English "full mode": one tengwa per letter. Vowels as in the Mode of
  // Beleriand (a osse, e yanta, i short carrier, o anna, u úre, y silme
  // nuquerna); consonants with their usual values, plus g ungwe, j anga,
  // k quesse, q unque, x harma, z esse.
  var TENGWAR_EN = {
    A: 'osse', B: 'umbar', C: 'calma', D: 'ando', E: 'yanta', F: 'formen', G: 'ungwe', H: 'hyarmen', I: 'telco',
    J: 'anga', K: 'quesse', L: 'lambe', M: 'malta', N: 'numen', O: 'anna', P: 'parma', Q: 'unque', R: 'romen',
    S: 'silme', T: 'tinco', U: 'ure', V: 'ampa', W: 'vala', X: 'harma', Y: 'silmenuq', Z: 'esse'
  };
  glyphSet('tengwar', {
    name: 'Tengwar', w: 68, h: 82, stroke: 5, keys: U.ALPHA.split(''),
    draw: (function () {
      var o = {};
      U.ALPHA.split('').forEach(function (k) { o[k] = function () { return '<g transform="translate(-16,-9)">' + TENGWAR[TENGWAR_EN[k]]() + '</g>'; }; });
      return o;
    })()
  });

  // ================================================================= Cirth
  // Daeron's runes (Angerthas), shapes after the Wikimedia Commons chart
  // "Cirth Angerthas.svg". Each certh is drawn as monoline strokes on a grid
  // with stems from y 13 to 88, then centered horizontally in the cell.
  function cr(cx, d) {
    return function () { return '<path d="' + d + '" transform="translate(' + (40 - cx) + ',-5.5)"/>'; };
  }
  var CIRTH = {
    1: cr(53.5, 'M31,88 V13 L76,33 L31,51'),
    2: cr(53.5, 'M31,88 V13 L76,33 L31,51 L67,75 L77,68'),
    3: cr(48.5, 'M71,88 V13 L26,33 L71,51'),
    4: cr(48.5, 'M71,88 V13 L26,33 L71,51 L35,75 L25,68'),
    6: cr(52, 'M31,88 V13 L73,31 L31,50 L73,69 L31,88'),
    8: cr(54, 'M31,88 V13 L69,31 L78,24'),
    9: cr(54, 'M31,88 V13 L69,30 L78,23 M31,38 L69,55 L78,48'),
    12: cr(50, 'M50,88 V13 L21,29 L14,23 M50,13 L79,29 L86,23'),
    13: cr(52, 'M31,88 V13 M31,43 L74,86'),
    14: cr(52, 'M31,88 V13 M31,43 L74,86 M31,63 L53,86'),
    17: cr(50, 'M50,88 V13 M50,45 L15,87 M50,45 L85,87'),
    18: cr(34, 'M11,88 V13 M11,56 L58,13'),
    19: cr(36, 'M12,88 V13 M12,36 L37,13 M12,58 L60,13'),
    22: cr(50, 'M50,88 V13 M50,56 L15,13 M50,56 L85,13'),
    23: cr(36, 'M12,88 V13 L36,40 L60,13'),
    31: cr(51, 'M50,88 V13 M17,65 L84,39'),
    34: cr(40, 'M20,14 L60,51 L20,88'),
    39: cr(40, 'M40,13 V88'),
    40: cr(42.5, 'M20,13 V61 L65,40 V88'),
    42: cr(48, 'M78,88 L24,38 L47,13 L70,38 L18,88'),
    43: cr(40, 'M18,12 L62,50 L18,88 M62,12 L17,50 L62,88'),
    44: cr(50, 'M50,48 L15,31 L50,13 L85,31 Z M50,48 V88'),
    46: cr(50, 'M27,88 V13 M27,28 L73,49 M73,13 V88'),
    48: cr(50, 'M27,88 V13 L73,35 V88'),
    50: cr(48, 'M23,87 L48,13 L73,87'),
    54: cr(49, 'M49,13 V51 L14,84 M49,51 L84,84')
  };
  // English letters on the runes' values in the Angerthas Erebor mode (the
  // one used for English on Thror's map); c takes certh 13 (ch), q certh 23
  // (kw) and x certh 17 (ks), since English spelling needs them.
  var CIRTH_EN = {
    A: 48, B: 2, C: 13, D: 9, E: 46, F: 3, G: 19, H: 54, I: 39, J: 14, K: 18, L: 31, M: 6,
    N: 22, O: 50, P: 1, Q: 23, R: 12, S: 34, T: 8, U: 42, V: 4, W: 44, X: 17, Y: 40, Z: 43
  };
  glyphSet('cirth', {
    name: 'Cirth', w: 80, h: 90, stroke: 6, keys: U.ALPHA.split(''),
    draw: (function () {
      var o = {};
      U.ALPHA.split('').forEach(function (k) { o[k] = CIRTH[CIRTH_EN[k]]; });
      return o;
    })()
  });

  // =============================================================== Alienese
  // Futurama's first alien alphabet (AL1), a letter-for-letter substitution.
  // Shapes after the key on The Infosphere ("AL1 Key-2.png") and the alphabet
  // screen on the show's DVD extras, drawn as strokes on a 0–100 grid.
  var AF = ' fill="currentColor" stroke="none"';
  function aDot(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4) + '"' + AF + '/>'; }
  function aRing(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  function aG(s) { return function () { return '<g transform="translate(-17,-16)">' + s + '</g>'; }; }
  var ALIEN = {
    A: aG(path('M50,35 V79 M27,53 Q50,78 73,53') + aDot(50, 32, 4.5)),
    B: aG(path('M54,30 L33,47 L58,61 M30,78 L68,66') + aDot(56, 43)),
    C: aG(path('M50,26 V80 M50,26 L73,47 L50,52 L30,62 L50,80')),
    D: aG(aRing(50, 51, 11) + path('M42,43 L30,32 M58,43 L70,32 M42,59 L30,70 M58,59 L70,70') + aDot(29, 31) + aDot(71, 31) + aDot(29, 71) + aDot(71, 71)),
    E: aG(path('M50,24 V31 L38,50 L50,69 L62,50 L50,31 M50,69 V79') + aDot(50, 23) + aDot(50, 80)),
    F: aG(path('M70,77 H30 V36 H70 V62 H51 V53') + aDot(51, 51)),
    G: aG(path('M50,31 V80 M38,46 H50 M50,57 H64') + aDot(50, 26)),
    H: aG(path('M72,20 C61,17 55,22 55,32 V64 M28,48 Q40,62 55,63 Q68,62 78,47') + aDot(55, 76)),
    I: aG(aRing(50, 51, 23) + path('M33,62 L42,46 L50,55 L59,43 L65,50')),
    J: aG(path('M31,41 L71,64 M71,41 L31,64') + aDot(30, 40) + aDot(72, 40) + aDot(30, 65) + aDot(72, 65)),
    K: aG(path('M52,22 C55,30 49,36 41,38 M36,38 L68,41 L50,62 Z M50,62 V72') + aDot(50, 77)),
    L: aG('<ellipse cx="43" cy="38" rx="7" ry="10.5"/><ellipse cx="64" cy="38" rx="7" ry="10.5"/>' + path('M47,48 L40,78 M60,48 L71,78')),
    M: aG(path('M40,43 H68 V70 H40 Z M40,43 L31,33 M68,70 L77,79') + aDot(54, 56)),
    N: aG(aRing(52, 51, 24) + aDot(40, 51) + aDot(65, 51)),
    O: aG(path('M48,40 C44,40 43,34 48,33 C55,32 58,40 54,45 C49,51 38,48 37,39 C36,28 50,23 59,30 M33,58 C43,55 53,58 59,66 C63,72 57,77 52,71 C49,66 54,61 62,59')),
    P: aG(path('M30,47 L48,71 L57,37 C60,28 73,29 76,38 C78,45 74,50 67,50 H57')),
    Q: aG(path('M50,32 V76 M32,40 L68,62 M68,40 L32,62') + aDot(50, 77) + aDot(31, 39) + aDot(69, 39) + aDot(31, 63) + aDot(69, 63)),
    R: aG(aRing(50, 47, 16) + path('M43,58 L50,46 L57,58 M39,59 L34,77 H66 L61,59') + aDot(50, 43, 4.5)),
    S: aG(path('M42,27 C59,40 59,62 42,75 M58,27 C41,40 41,62 58,75') + aDot(50, 51)),
    T: aG(path('M50,33 V55 L33,67 M50,55 L67,67') + aDot(50, 32) + aDot(33, 67) + aDot(67, 67)),
    U: aG(path('M44,26 C49,25 52,29 49,33 M39,39 C47,33 61,35 59,44 C57,50 50,51 46,51 C55,51 64,56 61,66 C58,75 47,77 38,70')),
    V: aG(path('M34,77 H70 V33 H34 V58 H52 V49') + aDot(53, 47)),
    W: aG(path('M50,35 V78 M32,47 H68 M37,57 L50,78 L63,52') + aDot(50, 31)),
    X: aG(aRing(48, 53, 21) + path('M34,53 H82 M34,53 C36,40 58,39 62,53')),
    Y: aG(path('M45,29 H59 Q46,36 48,43 Q51,47 59,48 Q46,54 48,60 Q51,64 59,65 Q46,71 47,77 H62')),
    Z: aG(aRing(53, 59, 20) + path('M53,26 V39 M35,51 H71 M39,60 H47 M59,60 H67') + aDot(53, 24))
  };
  glyphSet('alienese', { name: 'Alienese AL1', w: 66, h: 68, stroke: 4.5, keys: U.ALPHA.split(''), draw: ALIEN });

  // =========================================================== Gallifreyan
  // Loren Sherman's Circular Gallifreyan, after his guide "How to Write
  // Gallifreyan" (shermansplanet.com/gallifreyan; the script is free to use).
  // Each word is a circle read counterclockwise from the bottom. Consonants
  // take one of four shapes (row) and 0–4 dots or 1–4 lines (column):
  //   b: circle mostly inside, cut by the word line (line broken)
  //   j: circle inside, not touching       t: half circle on the line (broken)
  //   h: full circle on the line (the line runs through it)
  // A vowel right after a consonant is attached to it; otherwise it stands on
  // its own: a outside the line, e on it, i on it with a line in, o inside,
  // u on it with a line out. Double letters are double circles; digits are
  // concentric number rings (each line adds 1, each small circle 5).
  var GAL_ROWS = {
    b: ['B', '', 'CH', 'D', 'ND', 'G', 'H', 'F', 'LD'],
    j: ['J', 'PH', 'K', 'L', 'C', 'N', 'P', 'M', 'CR'],
    t: ['T', 'WH', 'SH', 'R', 'NT', 'V', 'W', 'S', 'RD'],
    h: ['TH', 'GH', 'Y', 'Z', 'Q', 'QU', 'X', 'NG', 'LY']
  };
  var GAL_CONS = {};
  Object.keys(GAL_ROWS).forEach(function (row) {
    GAL_ROWS[row].forEach(function (u, m) { if (u) GAL_CONS[u] = { row: row, mod: m }; });
  });
  var TAU = Math.PI * 2;
  function gn(x) { return String(Math.round(x * 100) / 100); }
  function gmod(a) { a %= TAU; return a < 0 ? a + TAU : a; }

  // Split a run of letters into Gallifreyan units, longest consonant first.
  function galUnits(word) {
    var out = [], i = 0;
    while (i < word.length) {
      var two = word.substr(i, 2);
      if (two.length === 2 && GAL_CONS[two]) { out.push(two); i += 2; } else { out.push(word.charAt(i)); i++; }
    }
    return out;
  }
  // Group units into slots: consonant (+ attached vowel), or a lone vowel.
  function galSlots(units) {
    var slots = [], i = 0;
    while (i < units.length) {
      var u = units[i], s;
      if (GAL_CONS[u]) {
        s = { cons: u, row: GAL_CONS[u].row, mod: GAL_CONS[u].mod, dbl: false, vowel: '', vdbl: false };
        if (units[i + 1] === u) { s.dbl = true; i++; }
        var v = units[i + 1];
        // i and o sit on the consonant's inner axis, so they stay unattached
        // when a dot or line already occupies that axis.
        var axisDot = s.mod === 1 || s.mod === 3, axisLine = s.mod === 5 || s.mod === 7;
        if (v && 'AEIOU'.indexOf(v) >= 0 && !(v === 'I' && (axisDot || axisLine)) && !(v === 'O' && axisLine)) {
          s.vowel = v; i++;
          if (units[i + 1] === v) { s.vdbl = true; i++; }
        }
      } else {
        s = { cons: '', vowel: u, vdbl: false };
        if (units[i + 1] === u) { s.vdbl = true; i++; }
      }
      slots.push(s);
      i++;
    }
    return slots;
  }

  // Draws one word circle centered at the origin; returns {svg, ext}.
  function galWord(slots) {
    var n = slots.length, R = 22 + 4.5 * n;
    var r = n === 1 ? 0.36 * R : R * Math.min(0.32, Math.sin(Math.PI / n) / 1.25);
    var parts = [], gaps = [], ext = R;
    function pt(a, d) { return [d * Math.cos(a), d * Math.sin(a)]; }
    function grow(p, rad) { ext = Math.max(ext, Math.sqrt(p[0] * p[0] + p[1] * p[1]) + (rad || 0)); }
    function circle(p, rad) { grow(p, rad); parts.push('<circle cx="' + gn(p[0]) + '" cy="' + gn(p[1]) + '" r="' + gn(rad) + '"/>'); }
    function dot(p, rad) { grow(p, rad); parts.push('<circle cx="' + gn(p[0]) + '" cy="' + gn(p[1]) + '" r="' + gn(rad) + '" fill="currentColor" stroke="none"/>'); }
    function line(p, q) { grow(p); grow(q); parts.push('<path d="M' + gn(p[0]) + ',' + gn(p[1]) + ' L' + gn(q[0]) + ',' + gn(q[1]) + '"/>'); }
    function gapFor(a, d, rad) { // angular half-width where a circle at (a, d) crosses the word line
      var c = (R * R + d * d - rad * rad) / (2 * R * d);
      return c >= 1 ? 0 : Math.acos(Math.max(-1, c));
    }
    // A circle at angle a, distance d, radius rad, clipped to the inside of the word circle.
    function inner(a, d, rad) {
      var cpt = pt(a, d);
      if (d + rad <= R) { circle(cpt, rad); return; }
      var b = gapFor(a, d, rad), p1 = pt(a - b, R), p2 = pt(a + b, R);
      var f1 = Math.atan2(p1[1] - cpt[1], p1[0] - cpt[0]), f2 = Math.atan2(p2[1] - cpt[1], p2[0] - cpt[0]);
      var span = gmod(f2 - f1), dq = gmod(a + Math.PI - f1), sweep = 1;
      if (dq > span) { sweep = 0; span = TAU - span; }
      grow(cpt, rad);
      parts.push('<path d="M' + gn(p1[0]) + ',' + gn(p1[1]) + ' A' + gn(rad) + ',' + gn(rad) + ' 0 ' + (span > Math.PI ? 1 : 0) + ',' + sweep + ' ' + gn(p2[0]) + ',' + gn(p2[1]) + '"/>');
    }
    function vowel(a, d, v, dbl, rv, axisFrom, axisTo) {
      var c = pt(a, d);
      circle(c, rv);
      if (dbl) circle(c, rv * 0.55);
      if (v === 'I') line(pt(a, d - rv), pt(a, axisTo));
      if (v === 'U') line(pt(a, d + rv), pt(a, axisFrom));
      if (Math.abs(d - R) < 0.01) gaps.push([a, gapFor(a, d, rv)]);
    }
    slots.forEach(function (s, k) {
      var a = Math.PI / 2 - k * TAU / n, rv;
      if (!s.cons) {
        rv = Math.max(3, 0.38 * r);
        var vd = s.vowel === 'A' ? R + rv + 0.15 * r : s.vowel === 'O' ? R - rv - 0.15 * r : R;
        vowel(a, vd, s.vowel, s.vdbl, rv, R + rv + 0.9 * r, R - rv - 0.9 * r);
        return;
      }
      var d = s.row === 'b' ? R - 0.55 * r : s.row === 'j' ? R - 1.15 * r : R;
      if (s.row === 'b' || s.row === 't') {
        gaps.push([a, gapFor(a, d, r)]);
        inner(a, d, r);
        if (s.dbl) inner(a, d, 0.78 * r);
      } else {
        circle(pt(a, d), r);
        if (s.dbl) circle(pt(a, d), 0.78 * r);
      }
      var c = pt(a, d), inward = a + Math.PI, j, offs;
      if (s.mod >= 1 && s.mod <= 4) {
        offs = [[0], [-24, 24], [-40, 0, 40], [-54, -20, 20, 54]][s.mod - 1];
        for (j = 0; j < offs.length; j++) {
          var da = inward + offs[j] * Math.PI / 180;
          dot([c[0] + 0.58 * r * Math.cos(da), c[1] + 0.58 * r * Math.sin(da)], Math.max(1.3, 0.11 * r));
        }
      } else if (s.mod >= 5) {
        offs = [[0], [-22, 22], [-36, 0, 36], [-48, -17, 17, 48]][s.mod - 5];
        for (j = 0; j < offs.length; j++) {
          var la = inward + offs[j] * Math.PI / 180, ca = Math.cos(la), sa = Math.sin(la);
          line([c[0] + r * ca, c[1] + r * sa], [c[0] + 1.55 * r * ca, c[1] + 1.55 * r * sa]);
        }
      }
      if (s.vowel) {
        rv = Math.max(2.2, 0.3 * r);
        var at = s.vowel === 'A' ? R + 0.55 * r : s.vowel === 'O' ? d - 1.1 * r - rv : d;
        vowel(a, at, s.vowel, s.vdbl, rv, d + 1.25 * r, d - 1.5 * r);
      }
    });
    // The word circle itself, broken where b- and t-shapes and on-line vowels cut it.
    var iv = gaps.filter(function (g) { return g[1] > 0; }).map(function (g) { var s0 = gmod(g[0] - g[1]); return [s0, s0 + 2 * g[1]]; });
    iv.sort(function (x, y) { return x[0] - y[0]; });
    var merged = [];
    iv.forEach(function (g) {
      var last = merged[merged.length - 1];
      if (last && g[0] <= last[1]) last[1] = Math.max(last[1], g[1]); else merged.push([g[0], g[1]]);
    });
    if (merged.length > 1 && merged[merged.length - 1][1] >= merged[0][0] + TAU) {
      var wrap = merged.pop();
      merged[0] = [wrap[0] - TAU, Math.max(merged[0][1], wrap[1] - TAU)];
    }
    if (!merged.length) parts.unshift('<circle cx="0" cy="0" r="' + gn(R) + '"/>');
    else if (merged[0][1] - merged[0][0] < TAU) {
      var arcs = '';
      merged.forEach(function (g, i) {
        var nx = merged[(i + 1) % merged.length], a0 = g[1], a1 = nx[0] + (i + 1 === merged.length ? TAU : 0);
        var span = a1 - a0;
        if (span <= 0) return;
        var p = pt(a0, R), q = pt(a0 + span, R);
        arcs += 'M' + gn(p[0]) + ',' + gn(p[1]) + ' A' + gn(R) + ',' + gn(R) + ' 0 ' + (span > Math.PI ? 1 : 0) + ',1 ' + gn(q[0]) + ',' + gn(q[1]) + ' ';
      });
      if (arcs) parts.unshift('<path d="' + arcs.trim() + '"/>');
    }
    return { svg: parts.join(''), ext: ext + 1.5 };
  }

  // A number: concentric rings, outer ring first; lines add 1, circles add 5;
  // the solid center marks a whole number.
  function galNumber(digits) {
    var m = digits.length, step = 8, R = 6 + step * m, parts = [];
    for (var i = 0; i < m; i++) {
      var rho = R - i * step, dg = +digits.charAt(i), fives = Math.floor(dg / 5), ones = dg % 5, marks = fives + ones;
      parts.push('<circle cx="0" cy="0" r="' + gn(rho) + '"/>');
      for (var j = 0; j < marks; j++) {
        var a = Math.PI / 2 + i * 0.5 - j * TAU / marks, ca = Math.cos(a), sa = Math.sin(a);
        if (j < fives) parts.push('<circle cx="' + gn(rho * ca) + '" cy="' + gn(rho * sa) + '" r="2.6"/>');
        else parts.push('<path d="M' + gn((rho - 3.2) * ca) + ',' + gn((rho - 3.2) * sa) + ' L' + gn((rho + 3.2) * ca) + ',' + gn((rho + 3.2) * sa) + '"/>');
      }
    }
    parts.push('<circle cx="0" cy="0" r="3" fill="currentColor" stroke="none"/>');
    return { svg: parts.join(''), ext: R + 4.5 };
  }

  // Lays the word and number circles out in rows; a newline starts a new row.
  function gallifreyan(text) {
    var src = String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    var rows = [[]];
    src.replace(/[A-Z]+|[0-9]+|\n/g, function (m) {
      if (m === '\n') { if (rows[rows.length - 1].length) rows.push([]); return m; }
      if (/[0-9]/.test(m)) {
        for (var i = 0; i < m.length; i += 12) rows[rows.length - 1].push(galNumber(m.substr(i, 12)));
      } else {
        rows[rows.length - 1].push(galWord(galSlots(galUnits(m))));
      }
      return m;
    });
    var MAXW = 640, GAP = 10, PAD = 6, laid = [], y = PAD, W = 0;
    rows.forEach(function (row) {
      var line = [], lw = 0;
      function flush() {
        if (!line.length) return;
        var hgt = 0, x = PAD;
        line.forEach(function (it) { hgt = Math.max(hgt, 2 * it.ext); });
        line.forEach(function (it) { laid.push({ it: it, x: x + it.ext, y: y + hgt / 2 }); x += 2 * it.ext + GAP; });
        W = Math.max(W, x - GAP + PAD);
        y += hgt + GAP;
        line = []; lw = 0;
      }
      row.forEach(function (it) {
        var wd = 2 * it.ext;
        if (line.length && lw + GAP + wd > MAXW) flush();
        lw += (line.length ? GAP : 0) + wd;
        line.push(it);
      });
      flush();
    });
    var w = Math.max(40, Math.ceil(W)), h = Math.max(40, Math.ceil(y - GAP + PAD));
    var body = laid.map(function (l) { return '<g transform="translate(' + gn(l.x) + ',' + gn(l.y) + ')">' + l.it.svg + '</g>'; }).join('');
    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h +
        '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' + body + '</svg>',
      w: w, h: h
    };
  }

  // ============================================================ the ciphers
  // Klingon: text is read as the Klingon Language Institute romanization
  // (tlh, ch, gh, ng are single letters; q and Q differ; D, H, I, S are
  // capitals in that spelling). Letters Klingon has no use for pass through.
  var KL_ONE = { a: 'a', b: 'b', d: 'D', e: 'e', h: 'H', i: 'I', j: 'j', l: 'l', m: 'm', n: 'n', o: 'o', p: 'p',
    r: 'r', s: 'S', t: 't', u: 'u', v: 'v', w: 'w', y: 'y', "'": "'", '’': "'", '‘': "'", '.': '.', ',': ',',
    0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9' };
  function klingonTokens(text) {
    var chars = Array.from(String(text == null ? '' : text)), out = [], prevGap = true, i = 0;
    while (i < chars.length) {
      var ch = chars[i], lo = ch.toLowerCase(), tok;
      if (ch === '\n') { out.push('\n'); prevGap = true; i++; continue; }
      if (/\s/.test(ch)) { if (!prevGap) out.push(' '); prevGap = true; i++; continue; }
      var two = (lo + (chars[i + 1] || '')).toLowerCase(), three = (two + (chars[i + 2] || '')).toLowerCase();
      if (three === 'tlh') { tok = 'tlh'; i += 3; }
      else if (two === 'ch' || two === 'gh' || two === 'ng') { tok = two; i += 2; }
      else if (ch === 'q' || ch === 'Q') { tok = ch; i++; }
      else { tok = Object.prototype.hasOwnProperty.call(KL_ONE, lo) ? KL_ONE[lo] : ch; i++; }
      out.push(tok);
      prevGap = false;
    }
    while (out.length && out[out.length - 1] === ' ') out.pop();
    return out;
  }
  CL.add({
    id: 'klingon', name: 'Klingon pIqaD', cat: 'scripts', glyphs: 'piqad',
    blurb: 'Star Trek\'s Klingon script: text spelled in Klingon romanization, one pIqaD letter per sound.',
    how: 'Text is read as Klingon romanization: tlh, ch, gh and ng are single letters, q and Q are different letters, ' +
      'and d, h, i, s are written D, H, I, S, so "Qapla\'" is Q-a-p-l-a-\'. Letters Klingon lacks (c, f, g, k, x, z) stay as Latin text.',
    tags: ['klingon', 'star trek', 'piqad', 'tlhIngan', 'conlang', 'alien', 'okrand', 'kli'],
    lossy: 'Case follows Klingon spelling (only q and Q stay distinct); c, f, g, k, x and z have no pIqaD letter and pass through as text.',
    encode: function (text) { return { tokens: klingonTokens(text) }; },
    decode: function (tokens) { return U.tokensText(tokenArray(tokens)); },
    norm: function (text) { return U.tokensText(klingonTokens(text)); }
  });

  letterCipher({
    id: 'kryptonian', name: 'Kryptonian', cat: 'scripts',
    blurb: 'Superman\'s Kryptonian alphabet, the modern DC version: one symbol per English letter or digit.',
    how: 'A letter-for-letter substitution: each Latin letter and digit becomes its symbol in the Kryptonian alphabet ' +
      'Georg Brewer designed for DC Comics in 2000. Spaces separate words.',
    tags: ['superman', 'krypton', 'dc comics', 'alien', 'alphabet', 'comics'],
    lossy: 'Case is not kept; characters other than A–Z and 0–9 pass through as text.'
  }, 'kryptonian');

  letterCipher({
    id: 'interlac', name: 'Interlac', cat: 'scripts',
    blurb: 'The Legion of Super-Heroes\' Interlac alphabet: one symbol per English letter or digit.',
    how: 'A letter-for-letter substitution: each Latin letter and digit becomes its Interlac symbol, the 30th-century ' +
      'common script of DC\'s Legion of Super-Heroes. Spaces separate words.',
    tags: ['legion of super-heroes', 'dc comics', 'alien', 'alphabet', 'comics', 'interlac'],
    lossy: 'Case is not kept; characters other than A–Z and 0–9 pass through as text.'
  }, 'interlac');

  letterCipher({
    id: 'tengwar', name: 'Tengwar', cat: 'scripts',
    blurb: 'Tolkien\'s Elvish letters in an English "full mode": one tengwa for every letter, vowels included.',
    how: 'Each English letter gets its own tengwa instead of vowel marks: vowels as in the Mode of Beleriand ' +
      '(a osse, e yanta, i short carrier, o anna, u úre, y silme nuquerna), consonants by sound (t tinco, p parma, ' +
      'c calma, k quesse, d ando, b umbar, g ungwe, j anga…), with q as unque, x as harma and z as esse.',
    tags: ['tolkien', 'elvish', 'lord of the rings', 'quenya', 'sindarin', 'feanor', 'middle-earth'],
    lossy: 'Spelled letter by letter, not by sound; case is not kept; digits and other characters pass through as text.'
  }, 'tengwar');

  letterCipher({
    id: 'cirth', name: 'Cirth', cat: 'scripts',
    blurb: 'Tolkien\'s Dwarvish runes (the Angerthas), one certh for each English letter.',
    how: 'Each letter takes the certh with its sound in the Angerthas mode of Erebor, the mode Tolkien used to write English ' +
      'on Balin\'s tomb and in the Book of Mazarbul: p 1, b 2, t 8, d 9, r 12, k 18, n 22, l 31, s 34, i 39, a 48, o 50, h 54 and so on. ' +
      'English c, q and x use the ch, kw and ks runes.',
    tags: ['tolkien', 'runes', 'dwarvish', 'angerthas', 'lord of the rings', 'erebor', 'moria', 'middle-earth'],
    lossy: 'Spelled letter by letter, not by sound; case is not kept; digits and other characters pass through as text.'
  }, 'cirth');

  letterCipher({
    id: 'alienese', name: 'Alienese AL1', cat: 'scripts',
    blurb: 'Futurama\'s first alien language: a simple substitution with one alien symbol per English letter.',
    how: 'Each letter A–Z is swapped for its AL1 symbol, the alien alphabet hidden in signs throughout Futurama ' +
      'and first decoded by fans as a straight letter substitution. Spaces separate words.',
    tags: ['futurama', 'alien', 'al1', 'alien language', 'tv', 'substitution'],
    lossy: 'Case is not kept; digits and other characters pass through as text.'
  }, 'alienese');

  CL.add({
    id: 'gallifreyan', name: 'Circular Gallifreyan', cat: 'scripts',
    blurb: 'Loren Sherman\'s circular Time Lord script from Doctor Who fandom: each word becomes a circle of letters.',
    how: 'Each word is a circle read counterclockwise from the bottom; consonants are circles cut by, inside, or on the word line, ' +
      'marked with dots or lines, and a vowel after a consonant is attached to it as a small circle. ' +
      'Digits become concentric number rings, where each line adds 1 and each small circle adds 5.',
    tags: ['doctor who', 'time lord', 'gallifrey', 'sherman', 'circles', 'fan script', 'drawing'],
    lossy: 'Punctuation, case and letters outside A–Z are dropped; diacritics are removed.',
    oneWay: 'Reading circles back into letters isn\'t supported',
    encode: function (text) { return gallifreyan(text); }
  });

})(globalThis.CipherLab);
