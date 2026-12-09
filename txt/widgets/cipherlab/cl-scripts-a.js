/* Cipher Lab — fictional scripts, part A: alphabets from games and films that
 * work as letter-for-letter substitutions for English. Aurebesh (Star Wars),
 * Daedric (The Elder Scrolls), Dovahzul runes (Skyrim), Hylian (Twilight
 * Princess), Sheikah (Breath of the Wild) and the Fez alphabet.
 *
 * Every glyph here was drawn by hand for Cipher Lab, by eye, next to a
 * reference chart of the real alphabet (cited above each set). The letter
 * assignments are public facts about these scripts; no font outlines, SVG
 * path data or tables were copied. */
(function (CL) {
  'use strict';

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ------------------------------------------------------------ tokenizing
  // Text → glyph tokens. Each character is upper-cased and looked up in `enc`
  // (single character → glyph key); runs of whitespace become one ' ' token,
  // line breaks stay, and anything else passes through as itself. Same shape
  // as CL.util.glyphTokens, plus folding letters a script lacks (Fez Q → K).
  function toTokens(text, enc) {
    var out = [], gap = true, chars = Array.from(text == null ? '' : String(text));
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], up = ch.toUpperCase();
      if (ch === '\n') { out.push('\n'); gap = true; continue; }
      if (/\s/.test(ch)) { if (!gap) out.push(' '); gap = true; continue; }
      out.push(own(enc, up) ? enc[up] : ch);
      gap = false;
    }
    while (out.length && out[out.length - 1] === ' ') out.pop();
    return out;
  }
  // Tokens → text. Every key stands for its own text ('A' → A, 'TH' → TH),
  // so this only has to forgive messy input: lower-case keys, stray spaces,
  // a plain string instead of a token array.
  function fromTokens(tokens, set) {
    if (tokens == null) return '';
    if (!Array.isArray(tokens)) tokens = Array.from(String(tokens));
    var s = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i] == null ? '' : String(tokens[i]);
      if (!set.has(t) && set.has(t.toUpperCase())) t = t.toUpperCase();
      s += t;
    }
    return s.replace(/ {2,}/g, ' ').replace(/^ +| +$/g, '');
  }

  // One glyph cipher over one glyph set. `extra` maps characters the set has
  // no key for onto keys it has (Fez writes Q with K's glyph).
  function script(def, setId, extra) {
    var set = CL.glyphs(setId), enc = {};
    set.keys.forEach(function (k) { if (Array.from(k).length === 1) enc[k] = k; });
    if (extra) for (var c in extra) if (own(extra, c)) enc[c] = extra[c];
    def.cat = 'scripts';
    def.glyphs = setId;
    def.encode = function (text) { return { tokens: toTokens(text, enc) }; };
    def.decode = function (tokens) { return fromTokens(tokens, set); };
    def.norm = function (text) { return toTokens(text, enc).join(''); };
    return CL.add(def);
  }

  // ------------------------------------------------------------ cell glyphs
  // Sheikah and Fez letters are built on a grid. A glyph is a list of rows of
  // cells; '#' fills a cell, '1'–'4' fill the half-cell triangle that keeps
  // the top-left, top-right, bottom-right or bottom-left corner (the 45°
  // chamfers of Sheikah strokes), '.' leaves it empty. `sizes` gives the
  // column/row widths; the grid is scaled to `span` units at offset `at`.
  // Cells overlap by a hair so neighbors never show seams.
  function cellGlyph(rows, sizes, at, span) {
    var edge = [0], i, total;
    for (i = 0; i < sizes.length; i++) edge.push(edge[i] + sizes[i]);
    total = edge[sizes.length];
    function px(n) { return +(at + edge[n] * span / total).toFixed(2); }
    var d = '', e = 0.05;
    for (var r = 0; r < rows.length; r++) {
      var y1 = px(r) - e, y2 = px(r + 1) + e;
      for (var c = 0; c < rows[r].length; c++) {
        var ch = rows[r][c], x1 = px(c) - e, x2;
        if (ch === '#') {
          var c2 = c;
          while (rows[r][c2 + 1] === '#') c2++;
          x2 = px(c2 + 1) + e;
          d += 'M' + f(x1) + ' ' + f(y1) + 'H' + f(x2) + 'V' + f(y2) + 'H' + f(x1) + 'Z';
          c = c2;
          continue;
        }
        x2 = px(c + 1) + e;
        if (ch === '1') d += 'M' + f(x1) + ' ' + f(y1) + 'H' + f(x2) + 'L' + f(x1) + ' ' + f(y2) + 'Z';
        else if (ch === '2') d += 'M' + f(x1) + ' ' + f(y1) + 'H' + f(x2) + 'V' + f(y2) + 'Z';
        else if (ch === '3') d += 'M' + f(x2) + ' ' + f(y1) + 'V' + f(y2) + 'H' + f(x1) + 'Z';
        else if (ch === '4') d += 'M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2) + 'H' + f(x1) + 'Z';
      }
    }
    return d ? '<path d="' + d + '"/>' : '';
  }
  function f(n) { return String(+n.toFixed(2)); }

  // A set whose glyphs are computed once from a table of specs.
  function glyphSet(id, o, draw) {
    var cache = {};
    o.svg = function (k) {
      if (!own(o.table, k)) return '';
      if (!own(cache, k)) cache[k] = draw(o.table[k], k);
      return cache[k];
    };
    if (!o.keys) o.keys = Object.keys(o.table);
    return CL.addGlyphs(id, o);
  }

  // A glyph made of filled outlines drawn in a box `w` wide (any height),
  // centered in a cell `cellW` wide and squeezed sideways if wider than `fit`.
  // Outlines starting with '~' are rings drawn with the even-odd rule.
  function outlineGlyph(spec, cellW, fit, top) {
    var w = spec[0], sx = w > fit ? fit / w : 1, s = '';
    for (var i = 1; i < spec.length; i++) {
      var d = spec[i], ring = d.charAt(0) === '~';
      s += '<path' + (ring ? ' fill-rule="evenodd"' : '') + ' d="' + (ring ? d.slice(1) : d) + '"/>';
    }
    var tx = +((cellW - w * sx) / 2).toFixed(2);
    return '<g transform="translate(' + tx + ' ' + top + ')' + (sx < 1 ? ' scale(' + +sx.toFixed(3) + ' 1)' : '') + '">' + s + '</g>';
  }

  // ================================================================= Aurebesh
  // Reference: "Star-Wars-aurek-besh-alphabet-chart.svg", Wikimedia Commons,
  // https://commons.wikimedia.org/wiki/File:Star-Wars-aurek-besh-alphabet-chart.svg
  // Each entry: [width, outline, …] on an 18-unit cap height, strokes 3.5
  // thick. The eight digraph letters (Cherek = CH, Enth = AE, …) are on the
  // keyboard for typing Aurebesh; plain English is spelled with the 26.
  var AUREBESH = {
    A: [27.8, 'M0 0H3.5V3.5H13L20.5 0H27.8L13.7 7.1H0Z', 'M0 10.7H14.2L27.8 18H20.7L13.2 14.4H3.5V18H0Z'],
    B: [22.9, 'M4.7 0H18.3L22.9 7.1H19.3L16.7 3.5H6.1L3.5 7.1H0Z', 'M0 10.9H3.5L6.1 14.5H16.7L19.3 10.9H22.9L18.3 18H4.7Z', 'M6.5 7.2H16.2V10.8H6.5Z'],
    C: [13.2, 'M0 0H3.5V12.1H0Z', 'M4.8 5.7H8.3V12.2H4.8Z', 'M9.7 5.7H13.2V18H9.7Z'],
    D: [19.4, 'M3.2 0H19.4L6.1 18H1.6L7 10.7H1.2L4.1 7.1H9.6L12.3 3.5H0Z'],
    E: [22, 'M0 0H3.5L8.9 13.9L14.9 0H22V3.5H20.2V18H16.7V3.7L10.6 18H7.2Z'],
    F: [25.1, 'M0 5H3.5V18H0Z', 'M0 14.3H25.1V18H0Z', 'M10.6 0H14.3V18H10.6Z', 'M0 4.4Q6 4.3 12.4 3.6Q19 2.7 25.1 0.2V3.6Q19 6.2 12.4 7.3Q6 8 0 8.1Z'],
    G: [21.6, 'M0 0H3.5V14.3H11L16.1 3.5H8.9V4.7H5.4V0H21.6L13.5 18H0Z'],
    H: [23.7, 'M0 0H23.7V3.6H0Z', 'M3.5 7.2H20.1V10.8H3.5Z', 'M0 14.4H23.7V18H0Z'],
    I: [8.6, 'M5 0H8.5V18H5V4.8L2.2 7.5L0 5.1Z'],
    J: [23.8, 'M0 14.3H12.4L16.5 6.6Q8.25 12 0.2 10.7V7.1Q10.3 7.65 20.4 0H23.8L14.4 18H0Z'],
    K: [20.2, 'M0 0H19.4Q20.2 0 20.2 0.8V17.2Q20.2 18 19.4 18H0V14.4H16.6V3.6H0Z'],
    L: [13.8, 'M10.3 0H13.8V18H9.2L0 11.3L1.9 8.6L10.3 14.4Z'],
    M: [13.7, 'M0 18L8.4 0H13.2Q13.7 0 13.7 0.5V3.6H10.6L5.6 14.4H13.7L12.4 18Z'],
    N: [23.6, 'M3.4 0H6.4C3.3 3 3.1 10 5.3 14.3L11.9 0H15.3L23.6 18H20L13.5 4.2L7.1 18H3.5C-0.5 14.5 -0.5 3.5 3.4 0Z'],
    O: [22.6, '~M5.9 0H16.6L22.6 14.3L19.9 18H2.7L0 14.3ZM8.3 3.6L4 14.4H18.7L14.4 3.6Z'],
    P: [14.7, 'M4.9 0H7.5Q7.8 0 7.8 0.4V3.5H4.5V2.3C2.8 5 2.9 12 4.9 14.3H11.3V0H14.7V18H3C-0.9 14.5 -0.8 4 4.9 0Z'],
    Q: [20.2, 'M0.6 0H19.6Q20.2 0 20.2 0.6V9.7H16.6V3.6H3.5V14.3H12.8L7.3 18H0.6Q0 18 0 17.4V0.6Q0 0 0.6 0Z'],
    R: [19.2, 'M2.9 0H19.2L5.8 18H1.6L12.2 3.6H0Z'],
    S: [23.7, 'M1 0H6L20.2 14V0H23.7V18H18.9Z', 'M1.1 10.7L12.2 14.6L11.2 18L0 13.9Z'],
    T: [24, 'M10.2 0H13.8V15.9L20.1 8.5H24L16.5 18H7.5L0 8.5H3.9L10.2 15.9Z'],
    U: [20.4, 'M0 0H3.6V14.4H16.8V3.6H13.1L9.5 7.2H5.6L12.6 0H20.4V17.4Q20.4 18 19.8 18H0.6Q0 18 0 17.4Z'],
    V: [16.4, 'M0 0H3.6L8.2 6.3L12.8 0H16.4L10 9V18H6.4V9Z'],
    W: [23.9, '~M0.6 0H23.3Q23.9 0 23.9 0.6V17.4Q23.9 18 23.3 18H0.6Q0 18 0 17.4V0.6Q0 0 0.6 0ZM3.6 3.6V14.4H20.3V3.6Z'],
    X: [19.4, '~M8.1 0H11.8L19.4 16L15.7 18H3.6L0 16ZM9.9 4L4.8 14.3H14.6Z'],
    Y: [19.6, 'M0 0.4Q0 0 0.4 0H7.6L10.5 5.7H7.2L5.1 1.5H4L10.2 14.4L15.9 0H19.6L12.7 18H7.8Z'],
    Z: [20.4, 'M16.9 0H20.4V18H0.5Q0 18 0 17.5V13H3.5V14.3H16.9Z', 'M9.6 3.6H16.9V7.2H10.2L6 10.7H2.3Z'],
    CH: [21.6, 'M0 0H13.6L21.6 18H0V14.4H16.1L11.1 3.6H0Z'],
    AE: [20.2, 'M0.6 0H19.6Q20.2 0 20.2 0.6V17.4Q20.2 18 19.6 18H0.6Q0 18 0 17.4V10.7H3.6V14.4H16.5V10.7H10.1V7.1H16.5V3.6H3.6V7.1H0V0.6Q0 0 0.6 0Z'],
    EO: [21.9, 'M6 0H15.9C16.3 5 18.5 9.5 21.9 10.2L21.1 13.6C17 11.5 13.9 8 13.4 3.6H8.5C8 8 4.8 11.5 0.8 13.5L0 10.2C3.4 9.5 5.6 5 6 0Z', 'M0.9 14.3H20.8L20 18H1.8Z'],
    KH: [18.9, 'M15.3 0H18.9V18H15.3V10.7H8.4L3.5 18H0L7 7.2H15.3Z'],
    NG: [19, 'M1.8 0H19V18H15.5V3.6H8.5L3.5 18H0L5 3.6H1.8Z'],
    OO: [16.4, 'M0.6 0H7V3.6H3.6V14.4H7V18H0.6Q0 18 0 17.4V0.6Q0 0 0.6 0Z', 'M9.4 0H15.8Q16.4 0 16.4 0.6V17.4Q16.4 18 15.8 18H9.4V14.4H12.8V3.6H9.4Z'],
    SH: [26.2, 'M0 0H3.1V4.7H0Z', 'M0 13H3.1V18H0Z', 'M4.6 0H26.2L18 18H4.6V13H8.2V14.4H15.8L20.7 3.6H8.2V4.7H4.6Z'],
    TH: [20.2, '~M0.6 0H19.6Q20.2 0 20.2 0.6V17.4Q20.2 18 19.6 18H0.6Q0 18 0 17.4V0.6Q0 0 0.6 0ZM3.6 3.6V14.4H16.5V3.6Z', 'M3 7.1H9.5V10.7H3Z'],
    ',': [3.4, 'M0 9.2H3.4V18H0Z'],
    '.': [8.6, 'M0 9.2H3.4V18H0Z', 'M5.2 9.2H8.6V18H5.2Z'],
    '?': [8, 'M0 0H5.3C7.3 2.5 8 5 8 8.5C8 12.5 6.9 15.5 4.6 18H1.2C3.6 15 4.7 12 4.7 8.5C4.7 6 4.4 3.8 3.5 2.4V8.4H0Z'],
    '!': [4.7, 'M0 4.4L4.7 0.3V4L0 8.1Z', 'M0 14.2L4.7 10.1V13.8L0 17.9Z'],
    ':': [8.4, 'M0 6L8.4 14.4V18H0V14.4H3.6L0 10.8Z'],
    ';': [3.4, 'M0 0H3.4V18H0Z'],
    '-': [7, 'M0 0.9H7V4.3H0Z'],
    '/': [7.1, 'M3.7 4.6H7.1V9.6L3.4 12V18.4H0V10.4L3.7 8.2Z'],
    '(': [7, 'M3.5 0.9H7V18.4H3.5V11.4H0V7.6H3.5Z'],
    ')': [7, 'M0 0.9H3.5V7.6H7V11.4H3.5V18.4H0Z']
  };
  var AUREBESH_NAMES = { CH: 'Ch', AE: 'Ae', EO: 'Eo', KH: 'Kh', NG: 'Ng', OO: 'Oo', SH: 'Sh', TH: 'Th' };
  glyphSet('aurebesh', {
    name: 'Aurebesh', w: 26, h: 22, paint: 'fill', table: AUREBESH,
    keys: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').concat(['CH', 'AE', 'EO', 'KH', 'NG', 'OO', 'SH', 'TH'], ',.?!:;-/()'.split('')),
    label: function (k) { return AUREBESH_NAMES[k] || k; }
  }, function (spec) { return outlineGlyph(spec, 26, 24, 2); });
  script({
    id: 'aurebesh', name: 'Aurebesh',
    blurb: 'The Star Wars alphabet seen on ships, droids and signs: one angular glyph per English letter.',
    how: 'Each English letter has its own Aurebesh letter (Aurek, Besh, Cresh…), and common punctuation has marks too. ' +
      'Aurebesh also has letters for CH, AE, EO, KH, NG, OO, SH and TH; they are on the keyboard and read back as those pairs.',
    tags: 'star wars, aurek besh, galactic basic, mandalorian, jedi, droid, alphabet, film',
    lossy: 'Upper-cases letters; digits, quotes and other symbols pass through as text'
  }, 'aurebesh');

  // ================================================================= Dovahzul
  // Reference: the letter images in "Letter and Punctuation of Dovahzul",
  // Wikimedia Commons,
  // https://commons.wikimedia.org/wiki/Category:Letter_and_Punctuation_of_Dovahzul
  // Skyrim's dragon script is claw marks (wedges, thick end first) and
  // diamonds in a 20-unit box. Shapes are separated by '|': 'd x y rx ry' is
  // a diamond, anything else a polygon given as x,y pairs. A hairline outline
  // rounds the points a little and keeps thin marks visible at small sizes.
  var DOVAHZUL = {
    A: 'd 7 7.3 1.75 1.5|13.1 3.9 16.8 3.9 15 8.5 14.4 5.1 13.3 4.8|11.4 9 13.9 10.9 7.8 15.3 3.2 17.9 7.3 14.4 10.9 11.6',
    AA: 'd 4.85 5.95 1.75 1.4|11.6 4 14.2 6.2 12.2 7 4.1 12.9 11.2 6|14.3 9 15 9.5 15.6 14.5 16.5 15.7 16.6 16.8 12.6 16.9 12.8 16.1 14.6 15.7 14.5 12',
    AH: '3.7 3.3 8.4 3.4 7.6 4.9 6.6 11.8 5.6 13 5.6 5 4 4.3|8.5 8.3 12.9 8.3 12.3 10.3 11.3 11.7 10.9 16 10.4 16.9 10.1 10.3 8.7 9.3|12.6 3.3 17.3 3.5 16.6 5.1 15.6 11.9 14.6 12.9 14.7 5.3 13 4.4',
    B: '3.7 4.8 16.8 3.3 16.9 6 15.5 4.8 3.8 5.2|11.5 8 13.8 10.3 11.6 11.3 3.6 17.1 10.9 10.4|d 14 14.55 1.6 1.55',
    D: '3.2 2.4 6 2.3 5.6 7 4.6 17.1 4.4 3.3 3.5 2.9|d 9.9 3.95 1.7 1.4|12.8 2.5 16.4 2.6 15.6 4.6 14.9 9.2 14.4 9.9 14.3 3.6 13 3.2',
    E: '3.8 3.8 16.8 2.2 16.8 5 15.2 4.1 3.9 4.1|d 6.8 9.2 1.7 1.5|11.9 7.2 14.3 9.3 12 10.3 4.1 16.1 11.3 9',
    EI: '3.1 4.6 5.4 2.6 6.6 4.3 10.2 8.8 5.6 4.9 4.2 4.4|12.3 6 15 8.2 12.6 9.3 4.4 14.9 11.9 8|d 13.6 13.4 1.7 1.4',
    EY: '4.6 3.4 5.1 3.8 5.6 8.6 6.2 9.6 6.8 11.2 3.3 11.4 3.5 10.6 4.8 10 5 8|11.1 8.3 14 10.4 11.9 11.4 3.5 17.4 10.8 10.3|d 14.75 4.9 1.75 1.4',
    F: '3.7 9.3 7.4 9.4 6.7 11.5 6 13 5.6 16.5 5 17.3 5.2 10.6 4 10.1|8.9 5.4 12.8 5.5 11.8 7.8 10.7 9 10.2 9.9 10.2 6.3 9.1 6.1|13 3.2 15.7 3.1 15.3 10 14.6 18 14.4 4 13.2 3.9',
    G: '7.8 3.6 11.2 3.7 10.4 6.2 10 10.2 9.4 10.9 9.2 5.2 8 4.5|13.5 8.5 15.9 10.8 13.4 12 5.6 17.9 13 10.4|d 4.4 15.4 1.7 1.4',
    H: 'd 5.5 6.1 1.7 1.35|9.2 8 9.8 8.5 10.3 13.2 11.1 15 11.2 15.8 7.8 15.9 8 15.3 9.3 14.8 9.4 10|12.4 2.8 15.1 2.9 14.7 10 13.8 17.8 13.6 3.8 12.6 3.4',
    I: '3.5 6.8 7 6.8 6.3 8.3 5.8 9 5 9.6 5.3 7.6 3.7 7.4|7.5 3.4 10 3.4 9.7 10 9 18.1 8.6 4 7.6 3.9|13.3 3.5 17.3 3.7 16.2 5.6 15.6 7.2 15 8.1 14.9 4.6 13.5 4.1',
    II: '3.2 5.9 5.9 4 7 6 10.8 10.3 5.8 6.6 4.2 6.1|9.7 3 13.2 3 12.4 5.4 12.1 8.8 11.3 10.2 11 3.9 9.9 3.7|14.6 7.4 17.3 9.8 15 10.9 6.8 16.6 14.4 9.6|d 7.15 11.8 1.65 1.4',
    IR: '3.8 3.1 7.5 3.6 11.5 4.4 16.3 5.8 11 5 5.2 5.1 4.4 6.6 3.9 6.4|3.8 8.3 7.6 9.3 12.1 9.8 12 10.3 5.4 10.5 4.4 12 3.8 11.6|14.9 7.6 17.3 9.9 15 10.9 7.2 16.7 14.6 9.5',
    J: '4.5 5.1 7 3.3 8.3 5.2 11.7 9.5 7 5.6 5 5.2|5.5 8.6 9 8.8 8.4 11 7.7 13.5 7 17 7 9.6 5.7 9.3|14 6 14.5 6.6 14.9 11 15.4 13.7 12.6 13.9 12.8 13.1 13.9 12.7 13.9 8',
    K: '3.5 6.1 16.5 4.7 16.6 7.6 15.1 6.5 3.6 6.6|3.5 10.1 16.5 8.8 16.6 11.6 15.1 10.4 3.6 10.6|8.7 11.8 12.4 11.9 11.3 14.2 10.6 16.5 10.2 13 8.9 12.4',
    L: '12.1 2.6 14.6 4.8 12.2 5.8 4.1 11.6 11.7 4.6|14 7.5 16.6 9.8 14.2 10.9 6.1 16.8 13.6 9.6|d 4.6 14.1 1.7 1.5',
    M: '4.1 2.7 7.2 2.7 6.7 10 5.9 17.5 5.6 3.4 4.3 3.3|9.9 6.1 10.4 6.6 10.8 10.8 11.9 13.8 8.5 13.9 8.7 13 10 12.6 10 8|13.3 8.1 13.9 8.7 14.3 13.2 15.5 16 12 16.1 12.2 15.2 13.4 14.9 13.5 10',
    N: 'd 10.45 4.45 1.75 1.45|3.4 10.9 16.3 9.6 16.4 12.6 14.9 11.4 3.5 11.4|3.4 15.2 16.3 13.9 16.4 16.6 14.9 15.6 3.5 15.7',
    O: '6.9 4 10.9 4 10.2 5.4 9.6 6.5 9 7 9.1 5 7.1 4.7|12.1 4 16.1 4.1 15.2 6.1 14.6 7.8 14 8.6 13.6 5 12.3 4.6|11 8.9 13.3 11.1 11.1 12.2 2.8 17.7 10.6 10.7',
    OO: '3.5 3.4 8 3.9 11 4.4 15.9 6.2 11.6 6.1 6 5.5 4.5 6.9 3.9 6.7|d 11.3 8.5 1.7 1.4|14.9 9.1 15.5 9.8 15.6 14.5 16.8 16.6 13.2 16.9 13.3 16 14.9 15.5 15 11',
    P: '6.4 4.8 10 4.8 9.2 6.1 8.4 7.4 7.8 7.7 7.6 5.6 6.6 5.4|11.4 4.7 15.4 4.8 14.5 6.8 13.9 8.4 13.4 9.2 13 5.6 11.6 5.3|d 8.6 12.1 1.7 1.5',
    Q: 'd 6.25 7.7 1.75 1.4|13.7 4 17.2 4.1 16.4 6.5 16 11.3 15.4 12.3 15.2 5 13.9 4.7|11.8 9 14.3 11.2 12 12.3 3.9 18.1 11.5 10.9',
    R: '4.5 3.9 7.1 3.9 6.8 10 6.1 18.7 5.7 4.7 4.7 4.4|8.5 9.4 11.9 9.5 11.1 10.9 10.6 11.8 10 12.3 10 10.3 8.7 10|13 4.9 16.4 5 15.7 7.2 15.3 11.9 14.7 13 14.5 5.9 13.2 5.4',
    S: '3.9 9.4 7.6 9.5 6.8 12 6.3 15.8 5.4 17.2 5.5 10.4 4.1 10|7.5 3.6 10 3.6 9.7 10.5 9.1 18.3 8.7 4.2 7.6 4|13.1 4.1 16.7 4.2 15.9 6.5 15.5 11 14.8 11.9 14.6 5.1 13.3 4.6',
    T: '7.2 5.9 10.9 6 10.2 8.4 9.7 13 8.9 14 8.9 6.9 7.4 6.4|11.8 4.4 15.6 4.5 14.8 6.6 14.2 11.6 13.4 12.3 13.4 5.4 12 4.9|3.1 15.9 16.3 14.6 16.4 17.5 15 16.4 3.2 16.4',
    U: '4.8 3.8 5.4 4.5 5.6 9 6.7 11.5 3.3 11.6 3.5 10.7 4.8 10.3 5 7|8.7 3.2 12.3 3.3 11.5 6 11.2 10.3 10.4 11.3 10.3 4.3 8.9 3.8|12.8 3.3 15.6 3.3 15.2 11 14.6 18.3 14.2 4.1 13 3.9',
    UR: '3.4 3.6 6.8 3.7 6.1 6 5.8 10.4 5 11.4 5 4.6 3.6 4.1|12.9 3.6 16.4 3.7 15.6 6 15.3 10.5 14.6 11.4 14.6 4.6 13.1 4.1|10.5 8.1 12.7 10.2 10.5 11.3 2.3 16.8 10.1 10',
    UU: '3.9 3.6 6.6 3.6 6.3 10.5 5.3 17.9 5.3 4.4 4.1 4|9.3 9.1 9.9 9.8 10 14.3 11 16.5 7.8 16.7 8 15.8 9.3 15.4 9.4 12|12.5 8.6 16 8.7 15.3 10.8 14.9 15 14.1 16 14 9.6 12.7 9.1',
    V: '2 5.5 4.6 3.6 5.7 5.6 9.4 9.8 4.8 6.2 3 5.9|14.1 4.8 16.8 7 14.4 8.1 6.3 13.9 13.7 6.8|13.2 14.4 16.4 14.5 15.7 15.8 15.2 16.8 14.9 17.2 14.8 15.3 13.4 15',
    W: '5.4 7.8 7.8 6.1 9.2 8 12.4 12.3 8.2 8.6 6.4 8|12 5 15.9 5.1 14.8 6.8 14.3 7.8 13.7 8 13.6 6 12.2 5.5|3 15.3 15.9 13.6 16 16.5 14.5 15.4 3.1 15.7',
    X: 'd 5.55 5.4 1.75 1.5|14.6 4 17.2 6.4 14.6 7.6 6.5 13.1 14.2 6.2|3.6 15 16.6 13.4 16.7 16.3 15.2 15.3 3.7 15.4',
    Y: '4.5 4.9 8.4 5 7.4 7.6 6.8 9 6.4 9.7 6 6 4.7 5.6|11.5 3.4 15.3 3.5 14.5 5.8 14 10.5 13.1 11.5 13 4.4 11.7 4|9.3 9 9.9 9.6 10.3 14 11.3 16.6 7.8 16.8 8 15.9 9.4 15.4 9.4 12',
    Z: '3.4 3.2 7 3.2 6.3 5.6 5.9 10.5 5.1 11.4 5.2 4.2 3.6 3.8|8.5 3.3 11.4 3.3 11 11 10.2 18.3 9.9 4 8.6 3.8|13.1 3.2 16.8 3.2 16 5.4 15.6 10.4 14.8 11.3 14.8 4.1 13.3 3.7',
    ',': '10 8.4 10.6 9 11 13.5 12.3 16.8 8.3 17 8.4 16 10 15.4 10 11',
    '.': '7.7 4.8 12 4.9 11 6.8 10.4 8 9.8 8.3 9.6 6 7.9 5.6|7.5 10.4 11.9 10.6 11 12.6 10.3 15 9.8 15.8 9.3 12.4 7.7 11.2',
    '!': '8.6 4 12.8 4.1 12 5.6 11.3 7 10.6 7.6 10.2 5.8 8.8 5.3|10.9 8.9 12.4 9 15.3 11.3 13 12.4 4.4 18.4 11.5 12 12.4 10.4',
    '?': '9.3 6 13 6.1 12.2 7.6 11.5 8.6 11 9 10.8 6.8 9.5 6.5|d 8.6 11.75 1.6 1.45|d 11.8 15.25 1.8 1.45'
  };
  function shapesGlyph(spec) {
    return '<path stroke="currentColor" stroke-width="0.5" stroke-linejoin="round" d="' + spec.split('|').map(function (sh) {
      var n = sh.replace(/^d /, '').split(' ').map(Number), d = '';
      if (sh.charAt(0) === 'd') {
        return 'M' + f(n[0] - n[2]) + ' ' + f(n[1]) + 'L' + f(n[0]) + ' ' + f(n[1] - n[3]) + 'L' + f(n[0] + n[2]) + ' ' + f(n[1]) + 'L' + f(n[0]) + ' ' + f(n[1] + n[3]) + 'Z';
      }
      for (var i = 0; i + 1 < n.length; i += 2) d += (i ? 'L' : 'M') + n[i] + ' ' + n[i + 1];
      return d + 'Z';
    }).join('') + '"/>';
  }
  glyphSet('dovahzul', {
    name: 'Dovahzul runes', w: 20, h: 20, paint: 'fill', table: DOVAHZUL,
    keys: 'A B D E F G H I J K L M N O P Q R S T U V W X Y Z AA AH EI EY II IR OO UR UU , . ! ?'.split(' '),
    label: function (k) { return k.length > 1 && /^[A-Z]+$/.test(k) ? k.charAt(0) + k.slice(1).toLowerCase() : k; }
  }, shapesGlyph);
  script({
    id: 'dovahzul', name: 'Dovahzul runes',
    blurb: 'The dragon script carved on word walls in Skyrim: claw-mark runes, one per English letter.',
    how: 'Each letter becomes the claw-mark rune Skyrim uses for it; the dragon tongue has no C, so C takes the K rune. ' +
      'Its extra vowel runes (AA, AH, EI, EY, II, IR, OO, UR, UU) are on the keyboard and read back as those letters.',
    tags: 'skyrim, elder scrolls, dragon, dovah, thuum, word wall, bethesda, runes, alphabet, game',
    lossy: 'Upper-cases letters and writes C as K; digits and other symbols pass through'
  }, 'dovahzul', { C: 'K' });

  // ================================================================ pen parts
  // Hylian and Daedric letters are calligraphy, so their glyphs are built
  // from pen parts, separated by '|':
  //   P x y (c c c c x y)… / w…             curved stroke along cubic Béziers,
  //                                          width given at each knot
  //   B x0 x1 top bottom                    bar with bevelled ends
  //   S x0 x1 top bottom hook left right   stem; hook l/r/-, foot flare widths
  //   F left right y endX endY              the "7" flourish: hairline top,
  //                                          heavy stroke falling back left
  //   T x top bottom tipX                   triangle pointing right
  //   U left right base apexY               triangle pointing up
  //   D cx cy rx ry                         dot
  //   E cx cy rx ry hx hy hrx hry           "eye": oval with an oval hole
  //   K x y dir / G x y dir width           lone hook serif / lone foot
  //   R d                                   any other outline, as path data
  // Every part is its own <path>, so overlaps never cancel out.
  function nums(s) { return s.trim().split(/\s+/).map(Number); }
  function ellipse(cx, cy, rx, ry) {
    var a = f(rx) + ' ' + f(ry) + ' 0 1 1 ';
    return 'M' + f(cx - rx) + ' ' + f(cy) + 'A' + a + f(cx + rx) + ' ' + f(cy) + 'A' + a + f(cx - rx) + ' ' + f(cy) + 'Z';
  }
  // Curved pen stroke: sample each Bézier, then offset both sides along the
  // normal by half the local width and join them into one outline.
  function pen(p, ws) {
    var pts = [], n = (p.length - 2) / 6, i, t, L = [], R = [];
    for (i = 0; i < n; i++) {
      var o = i * 6;
      for (t = i ? 1 : 0; t <= 10; t++) {
        var u = t / 10, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
        pts.push([a * p[o] + b * p[o + 2] + c * p[o + 4] + d * p[o + 6],
          a * p[o + 1] + b * p[o + 3] + c * p[o + 5] + d * p[o + 7], ws[i] + (ws[i + 1] - ws[i]) * u]);
      }
    }
    var m = pts.length - 1;
    for (i = 0; i <= m; i++) {
      var q = pts[Math.max(i - 1, 0)], r = pts[Math.min(i + 1, m)];
      var dx = r[0] - q[0], dy = r[1] - q[1], len = Math.sqrt(dx * dx + dy * dy) || 1, h = pts[i][2] / 2;
      L.push(f(pts[i][0] - dy / len * h) + ' ' + f(pts[i][1] + dx / len * h));
      R.push(f(pts[i][0] + dy / len * h) + ' ' + f(pts[i][1] - dx / len * h));
    }
    return 'M' + L.join(' ') + ' ' + R.reverse().join(' ') + 'Z';
  }
  // The curled serif on top of a stem (s = -1 hangs left of x, +1 right).
  function hook(x, y, s) {
    function X(k) { return f(x + s * k); }
    return 'M' + X(-0.05) + ' ' + f(y) + 'C' + X(0.9) + ' ' + f(y - 0.1) + ' ' + X(1.8) + ' ' + f(y - 0.25) + ' ' + X(2.6) + ' ' + f(y - 0.45) +
      'L' + X(2.5) + ' ' + f(y - 0.1) + 'C' + X(1.8) + ' ' + f(y + 0.1) + ' ' + X(0.9) + ' ' + f(y + 0.3) + ' ' + X(-0.05) + ' ' + f(y + 0.85) + 'Z';
  }
  // The flared foot at the bottom of a stem, `w` wide on side s.
  function foot(x, y, s, w) {
    var h = Math.min(1.6, 0.4 + w * 0.5);
    function X(k) { return f(x + s * k); }
    return 'M' + X(-0.05) + ' ' + f(y - h) + 'C' + X(0) + ' ' + f(y - h * 0.35) + ' ' + X(w * 0.4) + ' ' + f(y - 0.25) + ' ' + X(w) + ' ' + f(y - 0.22) +
      'L' + X(w) + ' ' + f(y) + 'L' + X(-0.05) + ' ' + f(y) + 'Z';
  }
  function partsGlyph(spec) {
    var out = [];
    spec.split('|').forEach(function (part) {
      part = part.trim();
      var op = part.charAt(0), rest = part.slice(1).trim(), a = rest.split(/\s+/), n = a.map(Number), pw;
      if (op === 'R') out.push(rest);
      else if (op === 'P') { pw = rest.split('/'); out.push(pen(nums(pw[0]), nums(pw[1]))); }
      else if (op === 'B') out.push('M' + f(n[0]) + ' ' + f(n[2]) + 'H' + f(n[1]) + 'L' + f(n[1] - 0.4) + ' ' + f(n[3]) + 'H' + f(n[0] + 0.4) + 'Z');
      else if (op === 'S') {
        out.push('M' + f(n[0]) + ' ' + f(n[2]) + 'H' + f(n[1]) + 'V' + f(n[3]) + 'H' + f(n[0]) + 'Z');
        if (a[4] !== '-') out.push(a[4] === 'r' ? hook(n[1], n[2], 1) : hook(n[0], n[2], -1));
        if (n[5] > 0) out.push(foot(n[0], n[3], -1, n[5]));
        if (n[6] > 0) out.push(foot(n[1], n[3], 1, n[6]));
      } else if (op === 'F') {
        out.push(pen([n[0], n[2] + 0.1, n[0] + (n[1] - n[0]) * 0.35, n[2] + 0.2, n[0] + (n[1] - n[0]) * 0.7, n[2] + 0.12, n[1], n[2]], [0.5, 0.3]));
        var dx = n[1] - n[3], dy = n[4] - n[2];
        out.push(pen([n[1], n[2] + 0.05, n[1] - dx * 0.05, n[2] + dy * 0.3, n[1] - dx * 0.2, n[2] + dy * 0.5, n[1] - dx * 0.4, n[2] + dy * 0.68,
          n[1] - dx * 0.6, n[2] + dy * 0.85, n[3] + dx * 0.2, n[4], n[3], n[4]], [0.5, 1.35, 0]));
      } else if (op === 'T') out.push('M' + f(n[0]) + ' ' + f(n[1]) + 'L' + f(n[3]) + ' ' + f((n[1] + n[2]) / 2) + 'L' + f(n[0]) + ' ' + f(n[2]) + 'Z');
      else if (op === 'U') out.push('M' + f(n[0]) + ' ' + f(n[2]) + 'L' + f((n[0] + n[1]) / 2) + ' ' + f(n[3]) + 'L' + f(n[1]) + ' ' + f(n[2]) + 'Z');
      else if (op === 'D') out.push(ellipse(n[0], n[1], n[2], n[3]));
      else if (op === 'E') out.push('~' + ellipse(n[0], n[1], n[2], n[3]) + ellipse(n[4], n[5], n[6], n[7]));
      else if (op === 'K') out.push(hook(n[0], n[1], a[2] === 'r' ? 1 : -1));
      else if (op === 'G') out.push(foot(n[0], n[1], a[2] === 'r' ? 1 : -1, n[3]));
    });
    return out.map(function (d) {
      return d.charAt(0) === '~' ? '<path fill-rule="evenodd" d="' + d.slice(1) + '"/>' : '<path d="' + d + '"/>';
    }).join('');
  }

  // =================================================================== Hylian
  // Reference: "Hylian alphabet, Twilight Princess.png", Wikimedia Commons,
  // https://commons.wikimedia.org/wiki/File:Hylian_alphabet,_Twilight_Princess.png
  // Twilight Princess Hylian is a serifed script, one letter per English
  // letter: stems with curled tops and flared feet, swelling curves,
  // triangles, dots and "eyes", in a 22-unit box on a baseline at y = 17.5.
  var HYLIAN = {
    A: 'S 7.05 8.55 8.8 17.5 l 2.25 2.15 | T 9.9 12.6 15.3 12.4 | S 13.7 15.1 3.9 17.5 l 2.4 2.1',
    B: 'S 8.3 9.8 3.9 15.6 l 0 0 | P 9.6 12.3 10.4 11.2 11.5 11 12.5 11 14.4 11 15.3 12.6 15.3 14.3 15.3 16.2 14 17.5 12.3 17.5 10.9 17.5 9.9 17.1 9 16.4 / 0.8 0.8 1.5 1.1 0.25',
    C: 'P 9.85 8.8 11 8.85 12.6 8.8 13.75 8.7 / 0.45 0.3 | P 13.75 8.75 13.2 9.9 10 11 7.7 13 7.4 13.6 7.4 15.2 7.8 16.2 8.3 17.1 9.5 17.35 11 17.35 13.3 17.35 14.5 16.6 14.55 14.75 / 1 0.55 1.15 0.85 0.9 | P 14.6 14.75 13.4 14.5 12.2 14.4 11.2 14.45 11 14.6 11.3 15.1 11.9 15.3 / 0.45 0.3 0.05',
    D: 'S 13.8 15.3 3.9 17.5 l 0 0 | E 10.35 15.9 3.45 1.45 10.05 15.85 1 1.15 | P 6.7 14.5 7.6 12.8 11.6 12.2 13.9 13.4 / 0.15 0.7',
    E: 'P 9.5 7.9 10.8 7.95 12.3 7.9 13.5 7.8 / 0.45 0.3 | P 13.5 7.85 12.95 9 9.8 10.1 7.3 12.1 6.9 12.8 6.85 14.6 7.25 15.8 7.8 17.1 9.2 17.35 10.7 17.35 13.2 17.35 14.4 16.6 14.4 14.75 / 1 0.55 1.15 0.85 0.9 | P 14.45 14.75 13.2 14.5 11.6 14.4 10.5 14.45 10.3 14.6 10.6 15.1 11.2 15.3 / 0.45 0.3 0.05 | T 12 11 14 15.4',
    F: 'F 10.7 14.45 3.45 10.4 6.9 | S 10.8 12.05 8.6 17.5 - 1.4 0 | P 14.95 6.25 12.2 7.9 9.4 9.7 7.4 11 6.6 11.6 6.5 13.2 7.6 13.9 9.2 14.8 12.2 14.5 14.05 12.6 / 0.2 0.75 1.1 0',
    G: 'E 9.08 6.2 4.75 3.13 9.08 6.33 3.25 2.4 | F 13.67 17.5 3.85 13.83 6.33 | S 9.17 10.77 7.07 17.5 l 2.17 2.16',
    H: 'S 8 9.5 4 17.5 l 2.65 0 | P 9.3 17.5 9.5 14 10.5 12.7 14.7 12.45 / 1.4 0.3 | S 14.1 15.5 4 11.7 l 0 0 | D 14.7 15.45 2.2 1.45',
    I: 'P 8.3 3.6 9.6 4.6 10.6 6 10.95 8 11.1 9.5 11 12 11.05 13.5 11.2 15.5 12 17 13.8 17.75 / 0.1 1.2 1.45 0.1',
    J: 'S 8.5 10 4 16 l 0 0 | P 9.25 15.5 9.25 18.4 8.4 20.3 6.6 21.6 / 1.5 0.1 | D 13.2 15.55 1.9 1.45',
    K: 'S 8.3 9.85 3.7 17.3 l 0 0 | P 8.3 17.25 10.5 17.55 13 17.5 15.3 17.15 / 1 0.9 | P 15 17.3 15.25 15.2 14.4 13.5 12.6 12.75 / 1.2 0 | F 11.7 15.95 6.65 11.45 10.25',
    L: 'S 8.3 9.8 3.7 17.3 l 0 0 | P 8.3 17.25 10.5 17.55 13.2 17.5 15.3 17.2 / 1 0.9 | S 13.7 15.25 10.4 17.3 l 0 0 | T 11.25 3.35 7.75 16.15',
    M: 'S 7 8.45 8.85 17.5 l 2.3 2.15 | T 10 12.5 15.5 12.85 | S 15.85 17.35 4 17.5 - 2.25 0 | R M14.5 4H17.35V7H15.85C15.2 7.2 13.8 7.9 12.6 9.1C13.3 7.6 14.3 5.6 14.5 4Z',
    N: 'P 5.3 3.6 6.8 4.7 7.85 6.5 7.9 9.6 / 0.1 1.5 | S 7.15 8.65 9.3 17.5 - 2.25 0.65 | P 4.4 10.45 5.5 10.25 6.6 10.05 7.6 9.9 / 0.3 0.4 | P 8.3 10.1 9.3 9 10.6 8.65 12 8.7 13.3 8.75 14.1 9.6 14.1 11.5 / 0.5 1 1.5 | S 13.35 14.85 11 17.5 - 2.05 0 | E 13.6 5.5 3.6 1.9 13.65 5.7 1.25 1.5',
    O: 'P 6.25 9.25 7.6 9.8 9 10.05 10.5 10 12.4 9.95 14.1 9 14.1 7.6 14.1 6.3 13.5 5.3 12.5 4.75 / 0 0.55 0.95 0 | P 11.6 16.85 10.5 17.4 9.3 17.45 8.3 17.4 6.5 17.3 5.6 16.3 5.6 15 5.6 13 7.3 11.9 9.2 11.85 11.6 11.8 13.2 13 13.8 14.8 14.3 16.5 15.5 17.3 17.1 17.45 / 0.2 0.8 1.3 0.9 1.3 0.1',
    P: 'E 10.8 6.7 4.2 3.3 10.85 6.68 2.85 2.43 | P 10.7 6.85 11.8 7.3 12.6 8.6 11 9.9 / 0.1 0.9 | S 8.55 10.05 9.6 17.5 - 2.35 2.05',
    Q: 'E 10.9 6.6 4.25 2.6 10.75 6.55 2.85 1.85 | P 11.17 1.55 12.3 1.65 13.4 1.6 14.5 1.5 / 0.45 0.3 | P 14.5 1.55 14.2 2.6 11.6 3 10.2 3.8 9.4 4.3 9.1 5.3 9.5 6.3 10 7.4 11.6 7.9 12.6 8.4 13.1 8.65 13.35 9 13.4 9.6 / 1 0.75 0.6 0.65 1.5 | S 12.6 14.17 9.4 17.5 - 2.1 0',
    R: 'S 7.25 8.6 4 13 l 0 0 | P 7.925 12.5 7.925 15.3 6.9 16.6 5.2 17.6 / 1.35 0.1 | R M9.85 4H15.2C16.2 4 16.7 4.5 16.7 5.5V12.6C16.7 13.8 16 14.35 14.6 14.35H9.35V13.95H14.3C15.2 13.95 15.6 13.5 15.6 12.6V5.6C15.6 5 15.3 4.6 14.7 4.6H10.1V5.3H9.85Z | T 9.85 5.85 9.5 13.2',
    S: 'P 15.1 3.7 14.6 4.4 13.8 4.6 12.8 4.6 10.5 4.45 8.5 3.95 7.4 4.05 6.5 4.15 6.6 5 6.75 6.5 6.9 8.5 8 9.4 10 9.9 12 10.3 14 10.4 15.2 10.6 / 0.1 0.5 0.6 1.1 0.45 0.5 | P 14.85 10.3 14.85 12.5 14.9 14.5 14.8 15.5 14.6 17 13 17.5 11.3 17.5 9.8 17.5 8.5 17.4 7.4 17.2 / 1.6 1.5 0.8 0.15 | D 10.05 14.05 2 1.45',
    T: 'S 8.75 10.25 4 17.5 l 1.5 3 | P 5.9 7.1 7 7.1 8 7.1 9 7.1 / 0.3 0.3 | F 12.25 16.1 4.35 10 7.2',
    U: 'S 8.7 10.25 3.8 17.5 l 2.3 2.3 | S 13.9 15.5 3.8 11.6 l 0 0 | P 14.7 11.5 14.7 13.4 13.6 14.25 11.8 14.3 10.2 14.35 8.8 14.3 7.75 14.1 / 1.6 0.8 0.45',
    V: 'D 7.8 8.45 1.95 1.2 | R M7.9 11H9.15L10.35 17.5H8.7Z | K 7.9 11 l | G 8.7 17.5 l 0.8 | R M12.5 3.8H14.05L13.25 17.5H11.75Z | K 14.05 3.8 r | G 13.25 17.5 r 2.3',
    W: 'S 3.25 4.85 3.8 17.5 l 2.25 2.15 | U 6.2 9.55 14 11.25 | S 11.25 12.85 5.2 17.5 - 2.1 2.25 | P 12.05 6 12.1 4.6 15.2 3.4 20.6 1.3 / 1.6 0.2',
    X: 'F 10.9 14.35 3.95 10 6.2 | P 8.2 7.5 9.5 7.65 10.7 7.65 11.95 7.55 / 0.55 0.35 | P 11.75 7.6 11.6 10.5 9.5 14.5 6.5 17.55 / 1.5 0 | E 13.05 16.3 2.65 1.65 12.55 16.3 0.85 1.3',
    Y: 'S 8.8 10.25 10.1 17.5 l 1.05 2.4 | P 12.9 4.55 13.7 4.35 14.5 4.05 15.25 3.75 / 0.45 0.3 | P 15.25 3.8 14.3 5.8 11.6 8.3 9.6 10.6 / 0.9 1.3',
    Z: 'S 9.93 11.43 4 16.4 l 0 0 | P 10.9 12.3 9 11.9 7.6 13.2 7.65 15 7.7 16.6 8.6 17.1 9.9 17.05 12.3 16.9 14.6 14.9 15.3 11.95 / 0.6 1.65 1.25 0.9 | P 11.8 11.7 12.9 11.85 14.2 11.85 15.5 11.75 / 0.45 0.3'
  };
  glyphSet('hylian', { name: 'Hylian (Twilight Princess)', w: 22, h: 22, paint: 'fill', table: HYLIAN }, partsGlyph);
  script({
    id: 'hylian', name: 'Hylian',
    blurb: 'The Hylian alphabet from Zelda: Twilight Princess, a serifed script with one letter per English letter.',
    how: 'This is the Twilight Princess Hylian alphabet, which swaps each English letter for its own Hylian letter. ' +
      'Other Zelda games use different Hylian scripts; digits and punctuation, which this one lacks, stay as they are.',
    tags: 'zelda, hylian, twilight princess, hyrule, link, nintendo, game, alphabet',
    lossy: 'Upper-cases letters; digits and other symbols pass through as text'
  }, 'hylian');

  // ================================================================== Daedric
  // Reference: dCode's Daedric alphabet table,
  // https://www.dcode.fr/daedric-alphabet
  // The Daedric letters of The Elder Scrolls hang from a heavy top bar (most
  // of them) as blade-like strokes that swell and taper to points. Box is 14
  // wide and 24 tall; the top bar sits at y 4–5 and the body ends near 19,
  // with long tails (I, N, R, Z…) running below.
  var DAEDRIC = {
    A: 'B 2.45 11.4 3.95 5 | P 5.3 4.8 4 6.5 3.4 8.6 3.9 11 4.4 13.4 6.5 16.4 8.1 19 / 2.4 2.8 0 | P 9.9 4.8 9.9 6.5 9.3 8.3 8.3 9.6 / 2 0 | P 7.6 18.2 8.1 17 8.6 15.8 9.1 15 / 1.2 0',
    B: 'B 2.2 11.95 3.95 5 | P 11.3 4.5 11.5 6.5 11 8.4 8.75 8.95 / 1.6 0.3 | P 4 4.8 5.5 7.5 8.3 9.8 8.4 12.1 8.5 14.5 5 17 2.5 18.6 / 2.2 2.6 1.6 | P 2.6 9.2 2.4 12 2.3 15.5 2.4 18.7 / 0.2 1.7',
    C: 'B 2.1 11.9 3.95 5.1 | P 2.7 4.8 2.75 9 2.7 14 2.7 19.2 / 1.7 1.1 | R M3.2 5.4L5.85 7.1L3.2 8.6Z | P 11.05 4.8 11.1 9 11.2 14 11.25 19.2 / 1.7 1.1 | R M10.6 5.4L8.55 7.1L10.6 8.6Z',
    D: 'B 4.3 10.95 3.95 5 | P 10.5 4.8 10.55 10 10.6 15 10.75 19.6 / 1.6 1 | P 5 4.6 3.3 6.5 2.9 9 3.4 11.5 3.9 14.5 6.3 17.5 8.45 19.6 / 1.8 2.4 0.4 | P 7 7.2 5.9 7.4 5.3 8.6 5.2 10.8 / 0.3 1.1 | P 6.6 17.2 6.8 16.5 7 15.8 7.2 15 / 0.8 0',
    E: 'B 2.55 11.5 3.95 5 | P 10.8 4.8 10.8 9 10.85 13 10.9 16.7 / 1.7 0.5 | P 3.25 6.25 3.25 10 3.3 14 3.3 18.5 / 0.3 1.7 | P 3.5 10.6 5 11.2 8.5 11.3 10.5 10.7 / 1.6 1.6 | R M2.45 17.35H11.1L10.8 18.6H2.45Z',
    F: 'B 1 11.4 3.95 5 | P 1.5 4.8 1.4 6.5 1.3 7.5 1.2 8.5 / 1 0.1 | P 9.3 4.8 8 6.3 6.3 8 4.9 9.6 / 1.9 1.7 | P 5.4 8.8 3.6 11.5 2.4 15 1.6 21 / 2.1 0 | P 5 10.1 7 10 9 10 11.2 9.9 / 1.5 1.4 | P 12.7 8.1 12.2 8.7 11.6 9.3 11.3 9.9 11.25 11.5 11.2 13 11.2 14.8 / 0 1.4 0',
    G: 'B 3 10.9 3.95 5 | P 3.5 4.8 3.4 6.5 3.3 7.5 3.2 8.75 / 1.2 0.1 | P 10.1 4.8 10.4 7.5 10.4 10.5 9.4 13.5 8.4 16.5 6 18.6 4 19.4 / 1.9 2.1 0',
    H: 'R M3.9 4.1L9 4L13.75 2.6L13.4 4.3L9.5 5.1L5.5 5Z | P 13.2 3.2 13 6 12.6 9 12.4 11.5 / 1.2 1.8 | P 9.2 4.8 10.6 7.5 12 9.5 11.6 12 11.2 15 9.5 18.3 7 18.8 4.5 19 2.5 19 0.85 19.2 / 1.8 2.4 1.2 0',
    I: 'B 3.45 10.55 3.95 5 | P 3.9 4.8 3.8 6.5 3.7 7.5 3.65 8.5 / 1.2 0.1 | P 7.8 4.8 7.6 10 7 16 6.6 23.5 / 2 0',
    J: 'B 2.1 11.5 3.95 5 | P 3.2 4.6 2.5 6.5 2.6 10 3.15 12.9 / 2.2 0 | P 10.85 4.8 10.85 9 10.9 14 10.95 18.4 / 1.6 2.1 | P 11 18.4 9.5 18.6 8 18.7 6.1 19 / 1.3 0',
    K: 'B 3.7 11.6 3.95 5 | P 4.6 4.6 2.6 6.5 2.3 11 3.3 14.5 4 17 5.5 18.7 6.9 18.7 / 2 2.2 1.2 | P 6.6 18.8 7.3 18 7.5 16 7.45 13.5 / 1.2 0 | R M4.3 5L6.2 6L4 7.2Z | P 10.8 4.8 11.2 6.5 11.3 8.5 11.1 10.5 10.9 12.8 10 14.8 8.7 16.45 / 1.8 1.6 0',
    L: 'R M1.1 3.95H10.9L10.5 5H7L5.3 7.5Z | P 6.1 4.8 6.1 9 6.1 14 6.15 18.4 / 1.65 1.65 | P 6.6 8.6 8 8.6 9.6 7.6 10.6 4.9 / 1.4 1.2 | P 5.3 18.45 8 18.4 10.5 18.6 12.8 18.8 / 1.4 0',
    M: 'B 1.9 11.9 3.95 5 | P 2.6 4.8 2.6 8 2.8 11 3.1 13.3 / 1.6 0.3 | R M3.2 4.9H5.2L7.1 9L8.75 4.9H9.6V8.6C9 10 8 10.8 7.1 10.8C6 10.8 4.5 9.8 3.2 8.6Z | P 10.3 4.8 10.5 8 10.6 12 10.4 14.5 10.2 17 9.3 18.8 7.7 19.6 / 2.6 2.2 0',
    N: 'B 3.45 9.9 3.95 5 | P 4.7 4.8 5.6 6.8 5.9 9 5.7 11 5.4 14.5 4.4 17.5 3.05 20.4 / 2.3 2.6 0 | P 6.9 5 7.9 7.6 8.9 10.2 9.6 12.5 / 2.2 1.3 | P 11 5 11.5 7.5 11.2 10.6 9.6 12.6 / 0.4 1.6',
    O: 'R M1.1 3.95H12.95L11.5 5H2.6Z | P 3.9 4.8 2.6 7.5 2.5 10.5 3.3 13 4 15.3 5.4 17.3 6.9 18.3 / 2 1.8 0 | P 10.2 4.8 11.5 7.5 11.6 10.5 10.9 13 10.2 15.8 8.5 18.8 6.5 20.4 / 2 1.9 0 | D 7.1 10.3 1.25 1.8',
    P: 'R M2.05 3.95H12.45L11.6 5H2.9Z | P 2.8 4.6 3.6 7 4.3 9.3 4.75 11.45 / 1.6 0.2 | P 11 4.8 9.9 6.8 8.6 8.6 8.2 10.5 7.8 13.5 8.9 17 9.75 20 / 2 2.1 0 | P 4.3 9.6 5.5 9.9 6.8 9.9 8.2 9.7 / 1 1',
    Q: 'B 2.6 11.35 3.95 5 | P 3.2 4.6 4.5 7 5.8 9.2 6.7 10.8 / 1.6 1.4 | P 10.8 4.6 9.6 7 8.3 9.2 7.4 10.8 / 1.6 1.4 | R M6 10.3H8.3L8 13H6.3Z | R M2.6 12.9H11.55V16.7L10.75 15.4V14H3.45V15.4L2.6 16.7Z | R M6 13.9H8.4C8.4 16.5 8.8 18.2 9.45 19H5.1C5.7 18.2 6 16.5 6 13.9Z',
    R: 'P 2.1 7.3 4 4.6 7.5 3.8 9.8 4.5 11.4 5 12.3 6 12 7 / 0 1.7 1.9 | P 12 6.6 10.5 7.2 8.5 7.4 7 8.3 5 9.5 4.6 12 5 14 5.4 16.5 6.5 18.5 7.3 20.2 / 1.5 1.9 2.3 0',
    S: 'B 4.7 10.75 3.95 5 | P 10.3 4.4 11.2 4.8 11.6 6 11.6 7.7 / 1.2 0.1 | P 9 4.8 8.2 6 7.2 7.2 6 8.2 / 1.6 1.6 | R M2.8 7.4L7 8L9.45 8.3L9.45 10.9L8.4 10Z | P 6.8 9.3 8.6 11 10 12.8 10.2 15.3 10.4 17.8 8.6 19.6 6.4 20.8 / 1.5 2.1 0',
    T: 'P 3.2 0.3 6 0.6 10 1.5 11.4 3 11.9 3.9 11 4.6 9.5 4.6 / 0.1 1.5 1.1 | R M2.1 4H10V5.3H2.9Z | P 4.8 5 5.9 7.5 6 10.5 5.9 13 5.8 15.5 6 17 6.1 18.3 / 2 2.2 1.2 | P 2.75 12.9 3.1 15.5 4.4 18.2 6.1 18.4 8.4 18.6 10.6 15.3 11.9 12.9 / 0 1.6 0',
    U: 'R M5.6 3.9C7.5 4 9.5 4 11.85 3.95V5H9.5C8 4.9 6.8 4.5 5.6 3.9Z | P 10.9 4.5 10.9 9 10.9 14 10.9 18.4 / 1.9 1.7 | R M2.25 14.5C2.4 16.6 3.6 17.1 5.6 17.1H11.4V19H4.2C2.9 19 2.25 18 2.25 16.5Z | P 3.1 10.2 2.9 12.5 2.7 14.5 2.9 16.5 / 0 1.3 | D 6.4 12.8 1.45 1.15',
    V: 'R M2.6 3.95H11.35L10.8 5H3.2Z | P 5 4.8 3.2 7.5 3 11 3.85 13.8 4.6 16.3 5.8 18.2 6.95 19.1 / 3 2.3 0.3 | P 9 4.8 10.9 7.5 11 11 10.6 13.8 10.1 16.3 8.4 18.3 6.95 19.1 / 3.2 1.7 0.3',
    W: 'R M0.85 4.3L9.5 3.95L13.75 2.3L13.2 4.4L9.8 5H3Z | P 13.4 3 13 5 12.3 7 11.25 8.1 / 1 0.3 | P 4.6 4.8 3 7.5 2.8 11 3.9 13.5 4.8 15.5 6.5 16.3 7.9 16.3 / 2.5 2 0.8 | P 10.3 4.8 11.3 7.5 11.5 10.5 10.6 13.5 10 15.5 9 17.5 7.5 18.6 / 1.8 2 1.2 | P 8 18.4 6 18.8 3.5 19 0.85 19.2 / 1.2 0',
    X: 'P 7.2 3.75 4.6 5.6 2.8 8.8 2.9 12 3 15 3.6 17.2 5.5 18 / 0 2 1.6 | P 7.6 2.3 11 4.5 12.6 8.5 12 12 11.6 14.8 11.4 16.8 10.4 18 / 0 2 1.9 | R M4.6 16.9H11.4V19H4.6Z | P 5.2 18.4 3.5 18.5 2.3 19 1.6 19.8 / 1.1 0',
    Y: 'B 2.55 11.5 3.95 5 | P 10.8 4.8 10.8 9 10.85 13 10.9 16.7 / 1.45 0.2 | P 3.3 10.6 5 11.3 8.5 11.4 10.5 10.7 / 1.2 1.2 | P 3.25 6.45 3.4 8.5 3.4 10.5 3.3 12.5 3.2 15.5 3 18.5 2.75 22 / 0 1.5 0 | D 7.35 17.1 1.25 1.65',
    Z: 'P 3.9 5 5 4.2 7.5 3.9 9 4.3 9.8 4.5 10 5 9.6 5.4 / 0.3 1.2 0.6 | P 4 5 4.1 5.5 4.2 6 4.3 6.6 / 0.8 0.8 | R M3.5 6.5H10.15C9 7.2 8.6 9 8.5 11.5C8.4 15 8.3 19 8.1 22.9C7.5 19 6.5 15 5.5 11.5C5 9.5 4.3 7.2 3.5 6.5Z'
  };
  glyphSet('daedric', { name: 'Daedric', w: 14, h: 24, paint: 'fill', table: DAEDRIC }, partsGlyph);
  script({
    id: 'daedric', name: 'Daedric',
    blurb: 'The Daedric alphabet from The Elder Scrolls: blade-like letters hanging from a bar, one per English letter.',
    how: 'Each English letter is swapped for its Daedric letter, as written on Daedric armor, shrines and books in the games. ' +
      'The alphabet has no digits or punctuation of its own, so those stay as they are.',
    tags: 'elder scrolls, skyrim, oblivion, morrowind, daedra, daedric, bethesda, game, alphabet',
    lossy: 'Upper-cases letters; digits and other symbols pass through as text'
  }, 'daedric');

  // ================================================================== Sheikah
  // Reference: "Sheikah Language.svg", Wikimedia Commons (the BotW Sheikah
  // alphabet with its digits and four punctuation marks),
  // https://commons.wikimedia.org/wiki/File:Sheikah_Language.svg
  // Letters sit on four thick strokes and three gaps each way; digits and
  // punctuation on three strokes and two wider gaps.
  var SH7 = [26, 16, 26, 16, 26, 16, 26], SH5 = [26, 37, 26, 37, 26];
  var SHEIKAH = {
    A: '3.3###4 #.#...# #.#.#.# #.#...# #.2##.# #.....# 2#####1',
    B: '#.#.#.# ..#.#.. ##1.2## ....... 3#####4 #.....# 2.###.1',
    C: '3#4.3#4 ..#.#.. 3#1.2#4 #.....# 2#4.3#1 ..#.#.. 2#1.2#1',
    D: '3#####4 ......# ####4.# ....#.# ###.#.# ....#.# 2###1.1',
    E: '#.3#4.# ..#.#.. #.#.#.# #.....# 2#4.3#1 ..#.#.. 2#1.2#1',
    F: '3#####4 #.....# #.3#4.# ..#.#.. #.#.#.# #.#.#.# 2#1.2#1',
    G: '3#####4 #.....# #.3#4.# #.#.#.# 2#1.#.# ....#.# 2###1.1',
    H: '#.#.#.# ....... 3#####4 #.....# #.3#4.# #.#.#.# 2.#.#.1',
    I: '3#4.3#4 #.#.#.# #.#.#.# ..#.#.. #.#.#.# ..#.#.. #.2#1.#',
    J: '3.3###4 #.#...# 2#1.#.# ....#.# #.#.#.# ....#.# 2###1.1',
    K: '3.#.#.4 #.#.#.# #.#.#.# #.....# #.#.#.# #.#.#.# 2.#.#.1',
    L: '3.3###4 #.#.... #.#.### #.#.... 2#1.### ....... 2#####1',
    M: '3#####4 ....... ##4.3## ..#.#.. #.#.#.# ....... 2#####1',
    N: '3#4.#.4 ..#.#.# ##1.#.# ....#.# 3###1.# #.....# 2#####1',
    O: '3.#.#.4 #.....# 2#4.3#1 ..#.#.. #.#.#.# #.#.#.# 2.2#1.1',
    P: '3.###.4 #.....# #.###.# #.....# #.###.# #.....# 2#####1',
    Q: '#.#.#.4 ....#.# 3###1.# #.....# #.#.#.# #.#.#.# 2.#.#.1',
    R: '3#4.3#4 #.#.#.# #.2#1.# ....... ##4.3## ..#.#.. #.2#1.#',
    S: '3##.##4 #.....# #.###.# #.....# #.###.# #.....# 2##.##1',
    T: '3.###.4 #.....# #.3#4.# #.#.#.# 2#1.2#1 ....... 2#####1',
    U: '3####.4 #.....# #.#.#.# #.....# 2####.# ....... 2#####1',
    V: '3#####4 #.....# #.3###1 #.#.... #.#.#.# #.#.#.# 2.#.#.1',
    W: '3#4.3#4 ..#.#.. #.#.#.# #.#.#.# #.2#1.# #.....# 2#####1',
    X: '3#4.3#4 ..#.#.. #.2#1.# #.....# #.3#4.# ..#.#.. 2#1.2#1',
    Y: '3#4.#.4 ..#.#.# #.#.#.# #.#.#.# #.#.#.# #.#.#.. 2.#.2#1',
    Z: '3#####4 ......# 3#4.#.# #.#.#.# #.#.2#1 #...... 2#####1',
    0: '3##.4 #...# #.#.# #...# 2.##1',
    1: '#.#.4 ..#.# ##1.# ....# 2###1',
    2: '3.#.4 #...# 2###1 ..... 2###1',
    3: '3.#.# #.#.. #.2## #.... 2###1',
    4: '3#4.4 ..#.# #.#.# ..#.# 2#1.1',
    5: '3###4 #.... #.#.# ....# 2###1',
    6: '3.3#4 #.#.. #.#.# #.#.. 2.2#1',
    7: '3###4 ....# ##4.# ..#.# #.#.1',
    8: '3###4 ..... 3###4 #...# 2.#.1',
    9: '3###4 #.... #.3## #.#.. 2.#.#',
    '-': '#.##4 ....# 3###1 #.... 2##.#',
    '!': '3#4.4 #.#.# #.#.# #.#.# 2.2#1',
    '.': '3###4 #...# #.#.# #.#.# 2#1.#',
    '?': '#.3#4 ..#.. #.#.# ..#.. 2#1.#'
  };
  glyphSet('sheikah', {
    name: 'Sheikah', w: 24, h: 24, paint: 'fill', table: SHEIKAH,
    keys: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-!.?'.split('')
  }, function (spec) {
    var rows = spec.split(' ');
    return cellGlyph(rows, rows.length === 7 ? SH7 : SH5, 2, 20);
  });
  script({
    id: 'sheikah', name: 'Sheikah',
    blurb: 'The Sheikah script from Zelda: Breath of the Wild, one blocky glyph per English letter and digit.',
    how: 'Each letter, digit and the marks - ! . ? has its own square glyph of thick strokes on a 4×4 lattice; ' +
      'everything else is left as it is. "ZELDA" is five Sheikah glyphs.',
    tags: 'zelda, breath of the wild, botw, tears of the kingdom, sheikah slate, nintendo, game, alphabet',
    lossy: 'Upper-cases letters; other symbols pass through as text'
  }, 'sheikah');

  // ===================================================================== Fez
  // Reference: dCode's Fez alphabet table, https://www.dcode.fr/fez-alphabet,
  // and "FEZ Zu Language numerals.svg" on Wikimedia Commons. Each Zu glyph is
  // a square frame with strokes inside on a 7×7 grid (interior rows given
  // here). Zu has no Q (written as K) and one glyph for U and V.
  var FEZ = {
    A: '..... ##.## .###. ..... .....',
    B: '..... .###. .#.#. ####. .....',
    C: '..... ...## ...#. ...## .....',
    D: '..... ..... ..... ##... .#...',
    E: '..... ##... .#... .#### .....',
    F: '..... .#.#. ####. .#.#. .....',
    G: '...#. ..##. ..#.. ..##. ...#.',
    H: '..... .###. .#.#. .###. ...#.',
    I: '.#.#. .###. ..... ..... .....',
    J: '..... ..... ..... ...## ...#.',
    K: '...#. ...#. ...#. .###. .#...',
    L: '..... .###. ..#.. .###. ..#..',
    M: '..... ..... .###. ##.## .....',
    N: '..... .#### .#.#. .###. .....',
    O: '..... ##... .#... ##... .....',
    P: '...#. ...## ..... ..... .....',
    R: '..... .#.#. .#### .#.#. .....',
    S: '.#... .##.. ..#.. .##.. .#...',
    T: '.#... .###. .#.#. .###. .....',
    U: '..... ..... ..... .###. .#.#.',
    W: '.#... ##... ..... ..... .....',
    X: '...#. .###. .#... .#... .#...',
    Y: '..#.. .###. ..#.. .###. .....',
    Z: '..... ####. ...#. ...## .....'
  };
  // Zu digits: strokes from the frame to the center, tallied (1 top, 2 right,
  // 3 bottom, 4 left; 5 = 1 + 4, 6 a full bar, 7 = 4 + 3, 8 = 1 + 4 + 3, 9 = 6 + 3).
  var FEZ_DIGITS = {
    0: '..... ..... ..... ..... .....',
    1: '..#.. ..#.. ..... ..... .....',
    2: '..... ..... ..### ..... .....',
    3: '..... ..... ..... ..#.. ..#..',
    4: '..... ..... ###.. ..... .....',
    5: '..#.. ..#.. ###.. ..... .....',
    6: '..... ..... ##### ..... .....',
    7: '..... ..... ###.. ..#.. ..#..',
    8: '..#.. ..#.. ###.. ..#.. ..#..',
    9: '..... ..... ##### ..#.. ..#..'
  };
  for (var dg in FEZ_DIGITS) if (own(FEZ_DIGITS, dg)) FEZ[dg] = FEZ_DIGITS[dg];
  glyphSet('fez', {
    name: 'Fez (Zu)', w: 24, h: 24, paint: 'fill', table: FEZ,
    keys: 'ABCDEFGHIJKLMNOPRSTUWXYZ0123456789'.split(''),
    label: function (k) { return k === 'K' ? 'K/Q' : k === 'U' ? 'U/V' : k; }
  }, function (spec) {
    var rows = ['#######'];
    spec.split(' ').forEach(function (r) { rows.push('#' + r + '#'); });
    rows.push('#######');
    return cellGlyph(rows, [1, 1, 1, 1, 1, 1, 1], 2, 20);
  });
  script({
    id: 'fez', name: 'Fez alphabet',
    blurb: 'The Zu alphabet from the game Fez: square glyphs, one per letter and digit, usually written in columns.',
    how: 'Each letter is a square frame with a few strokes inside; Zu has no Q (it uses K) and one glyph for U and V. ' +
      'In the game it runs top to bottom in columns, right to left; here it reads left to right.',
    tags: 'fez, zu, zuish, polytron, phil fish, indie game, puzzle, square, alphabet',
    lossy: 'Upper-cases letters, writes Q as K and V as U; other symbols pass through'
  }, 'fez', { Q: 'K', V: 'U' });
})(globalThis.CipherLab);
