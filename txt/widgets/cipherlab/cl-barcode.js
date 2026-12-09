/* Cipher Lab — barcodes: Code 128, Code 39 and Code 93 (linear) and QR code,
 * Data Matrix and PDF417 (2D), each drawn as an SVG picture.
 *
 * All are one-way: encode(text) → { svg, w, h }, where w × h is the natural
 * size at one module per unit. Black (#000) modules on a white (#fff)
 * background that includes the quiet zone, drawn as one <path> of merged
 * rectangles with crisp edges (fixed colors so they scan in dark mode too).
 * Characters a symbology can't hold become "?"; text past its capacity is cut
 * to the longest prefix that fits. QR reuses the repo's encoder
 * (../qr/qr-core.js, window.__cadeQRCore in the browser).
 *
 * Sources: ISO/IEC 15417 (Code 128), ISO/IEC 16388 (Code 39), AIM USS Code 93,
 * ISO/IEC 16022 (Data Matrix ECC 200, incl. its Annex F placement algorithm),
 * ISO/IEC 15438 (PDF417) and US patent 5,304,786 (how PDF417's codeword
 * patterns are selected; generated here rather than tabulated). */
(function (CL) {
  'use strict';
  var U = CL.util;
  var ONE_WAY = 'Scan it with a barcode reader to read it back';

  // ------------------------------------------------------------------ drawing
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function svgDoc(w, h, d) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges">' +
      '<rect width="' + w + '" height="' + h + '" fill="#fff"/>' + (d ? '<path fill="#000" d="' + d + '"/>' : '') + '</svg>';
  }
  // A small framed note instead of a symbol (never throw from encode).
  function notePicture(msg) {
    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"><rect x="0.5" y="0.5" width="159" height="39" fill="#fff" stroke="#000"/>' +
        '<text x="80" y="24" font-family="sans-serif" font-size="11" text-anchor="middle" fill="#000">' + esc(msg) + '</text></svg>',
      w: 160, h: 40
    };
  }
  // Rectangles [x, y, w, h] → one path with relative moves (each subpath
  // closes back at its start, so the next 'm' is relative to that corner).
  function rectPath(rects) {
    var d = '', px = 0, py = 0;
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      d += (i ? 'm' + (r[0] - px) + ' ' + (r[1] - py) : 'M' + r[0] + ' ' + r[1]) + 'h' + r[2] + 'v' + r[3] + 'h-' + r[2] + 'z';
      px = r[0]; py = r[1];
    }
    return d;
  }
  // Linear symbol: widths alternate bar, space, bar, … (starting with a bar),
  // 10-module quiet zones; bar height 15% of the symbol length, at least 40.
  var QZ_1D = 10, MARGIN_1D = 5;
  function linear(widths) {
    var total = 0, i, x = QZ_1D, rects = [];
    for (i = 0; i < widths.length; i++) total += widths[i];
    var barH = Math.max(40, Math.round(total * 0.15)), w = total + 2 * QZ_1D, h = barH + 2 * MARGIN_1D;
    for (i = 0; i < widths.length; i++) {
      if (i % 2 === 0) rects.push([x, MARGIN_1D, widths[i], barH]);
      x += widths[i];
    }
    return { svg: svgDoc(w, h, rectPath(rects)), w: w, h: h };
  }
  // 2D symbol: rows of booleans (true = dark), each rowH units tall, with a
  // qz-module quiet zone. Runs of dark modules become rectangles, and a run
  // repeated at the same place in the next row grows the rectangle down.
  function matrix(rows, qz, rowH) {
    rowH = rowH || 1;
    var cols = rows.length ? rows[0].length : 0, open = {}, rects = [], y, k;
    for (y = 0; y <= rows.length; y++) {
      var row = rows[y], seen = {}, x = 0;
      while (row && x < cols) {
        if (!row[x]) { x++; continue; }
        var s = x;
        while (x < cols && row[x]) x++;
        k = s + ',' + x;
        seen[k] = 1;
        if (open[k]) open[k][3] += rowH;
        else open[k] = [s + qz, y * rowH + qz, x - s, rowH];
      }
      for (k in open) if (!seen[k]) { rects.push(open[k]); delete open[k]; }
    }
    rects.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
    var w = cols + 2 * qz, h = rows.length * rowH + 2 * qz;
    return { svg: svgDoc(w, h, rectPath(rects)), w: w, h: h };
  }
  function widthsOf(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) - 48);
    return out;
  }
  // Code points → ASCII codes, anything past 127 becoming '?'.
  function asciiCodes(text, max) {
    var cps = Array.from(text).slice(0, max), out = [];
    for (var i = 0; i < cps.length; i++) {
      var c = cps[i].codePointAt(0);
      out.push(c < 128 ? c : 63);
    }
    return out;
  }
  function safe(fn) {
    return function (text) {
      try { return fn(text == null ? '' : String(text)); }
      catch (e) { return notePicture('Could not draw this barcode'); }
    };
  }

  // ------------------------------------------------------------------ Code 128
  // Bar/space widths of symbol values 0–106 (ISO/IEC 15417 Table 1);
  // 103–105 are Start A/B/C, 106 is Stop (with its final 2-module bar).
  var C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
    '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
    '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
    '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
    '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
    '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
    '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
    '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
    '114131 311141 411131 211412 211214 211232 2331112').split(' ');
  var C128_MAX = 80;

  // Fewest-symbols encoding over code sets A (0), B (1), C (2) by dynamic
  // programming: E[i][s] = symbols for codes[i..] when the next symbol is data
  // in set s; switching set costs one symbol, a Shift (A⇄B for one
  // character) costs one more. Returns symbol values from Start to check.
  function code128Values(codes) {
    var n = codes.length, INF = 1e9, E = [], i, s, t;
    function inSet(c, set) { return set === 0 ? c < 96 : c >= 32; }
    function valIn(c, set) { return set === 0 && c < 32 ? c + 64 : c - 32; }
    function digit(j) { return j < n && codes[j] >= 48 && codes[j] <= 57; }
    function best(j, set) {   // cheapest from j in set, switching first if that helps
      var b = E[j][set];
      for (var u = 0; u < 3; u++) if (u !== set && 1 + E[j][u] < b) b = 1 + E[j][u];
      return b;
    }
    E[n] = [0, 0, 0];
    E[n + 1] = [INF, INF, INF];
    for (i = n - 1; i >= 0; i--) {
      E[i] = [INF, INF, INF];
      for (s = 0; s < 3; s++) {
        if (s === 2) { if (digit(i) && digit(i + 1)) E[i][s] = 1 + best(i + 2, 2); }
        else if (inSet(codes[i], s)) E[i][s] = 1 + best(i + 1, s);
        else E[i][s] = 2 + best(i + 1, s);   // Shift: every ASCII code is in A or B
      }
    }
    var set = 1;
    if (E[0][2] < E[0][set]) set = 2;
    if (E[0][0] < E[0][set]) set = 0;
    var vals = [103 + set], first = true;
    for (i = 0; i < n;) {
      if (!first) {
        var cur = E[i][set], to = -1;
        for (t = 0; t < 3; t++) if (t !== set && 1 + E[i][t] < cur) { cur = 1 + E[i][t]; to = t; }
        if (to >= 0) { vals.push(to === 0 ? 101 : to === 1 ? 100 : 99); set = to; }
      }
      first = false;
      if (set === 2) { vals.push((codes[i] - 48) * 10 + codes[i + 1] - 48); i += 2; continue; }
      if (inSet(codes[i], set)) vals.push(valIn(codes[i], set));
      else { vals.push(98); vals.push(valIn(codes[i], 1 - set)); }
      i++;
    }
    var sum = vals[0];
    for (i = 1; i < vals.length; i++) sum += i * vals[i];
    vals.push(sum % 103);
    return vals;
  }
  function code128(text) {
    var vals = code128Values(asciiCodes(text, C128_MAX)), widths = [];
    vals.push(106);
    for (var i = 0; i < vals.length; i++) widths = widths.concat(widthsOf(C128[vals[i]]));
    return linear(widths);
  }

  // Full-ASCII spelling shared by Code 39 and Code 93: each code 0–127 as one
  // or two base characters, with $ % / + as the shift characters.
  function fullAscii(c) {
    var A = function (k) { return String.fromCharCode(65 + k); };
    if (c === 0) return '%U';
    if (c <= 26) return '$' + A(c - 1);
    if (c <= 31) return '%' + A(c - 27);
    if (c === 32 || c === 45 || c === 46 || (c >= 48 && c <= 57) || (c >= 65 && c <= 90)) return String.fromCharCode(c);
    if (c <= 44) return '/' + A(c - 33);
    if (c === 47) return '/O';
    if (c === 58) return '/Z';
    if (c <= 63) return '%' + A(c - 59 + 5);
    if (c === 64) return '%V';
    if (c <= 95) return '%' + A(c - 91 + 10);
    if (c === 96) return '%W';
    if (c <= 122) return '+' + A(c - 97);
    return '%' + A(c - 123 + 15);
  }

  // ------------------------------------------------------------------- Code 39
  // ISO/IEC 16388: 5 bars + 4 spaces, three wide. Bars follow a 2-of-5 code
  // for 1–9, 0 (repeated for A–J, K–T, U–*), the wide space marks the group;
  // $ / + % have three wide spaces and no wide bar.
  var C39_BARS = ['10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010', '00110'];
  var C39_GROUPS = ['1234567890', 'ABCDEFGHIJ', 'KLMNOPQRST', 'UVWXYZ-. *'], C39_GAPS = ['0100', '0010', '0001', '1000'];
  var C39_SPECIAL = { '$': '1110', '/': '1101', '+': '1011', '%': '0111' };
  var C39_MAX = 40, C39_WIDE = 3;
  function code39Widths(ch) {
    var bars = '00000', gaps = C39_SPECIAL[ch], g, k, out = [];
    for (g = 0; !gaps && g < 4; g++) {
      k = C39_GROUPS[g].indexOf(ch);
      if (k >= 0) { bars = C39_BARS[k]; gaps = C39_GAPS[g]; }
    }
    for (k = 0; k < 9; k++) out.push((k % 2 ? gaps[k >> 1] : bars[k >> 1]) === '1' ? C39_WIDE : 1);
    return out;
  }
  function code39(text) {
    var codes = asciiCodes(text, C39_MAX), s = '*', i, widths = [];
    for (i = 0; i < codes.length; i++) s += fullAscii(codes[i]);
    s += '*';
    for (i = 0; i < s.length; i++) {
      if (i) widths.push(1);   // narrow gap between characters
      widths = widths.concat(code39Widths(s[i]));
    }
    return linear(widths);
  }

  // ------------------------------------------------------------------- Code 93
  // AIM USS Code 93: 3 bars + 3 spaces in 9 modules. Values 0–42 are the
  // characters below, 43–46 the shifts ($) (%) (/) (+); 47 is Start/Stop.
  var C93 = ('131112 111213 111312 111411 121113 121212 121311 111114 131211 141111 ' +
    '211113 211212 211311 221112 221211 231111 112113 112212 112311 122112 ' +
    '132111 111123 111222 111321 121122 131121 212112 212211 211122 211221 ' +
    '221121 222111 112122 112221 122121 123111 121131 311112 311211 321111 ' +
    '112131 113121 211131 121221 312111 311121 122211 111141').split(' ');
  var C93_CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%', C93_SHIFT = { '$': 43, '%': 44, '/': 45, '+': 46 };
  var C93_MAX = 60;
  function code93Values(codes) {
    var vals = [], i, j;
    for (i = 0; i < codes.length; i++) {
      var ch = String.fromCharCode(codes[i]), k = C93_CH.indexOf(ch);
      if (k >= 0) { vals.push(k); continue; }
      var pair = fullAscii(codes[i]);
      vals.push(C93_SHIFT[pair[0]], C93_CH.indexOf(pair[1]));
    }
    // Check characters C (weights 1–20) and K (weights 1–15), right to left.
    [20, 15].forEach(function (maxW) {
      var sum = 0;
      for (j = vals.length - 1, i = 0; j >= 0; j--, i++) sum += (i % maxW + 1) * vals[j];
      vals.push(sum % 47);
    });
    return vals;
  }
  function code93(text) {
    var vals = [47].concat(code93Values(asciiCodes(text, C93_MAX)), [47]), widths = [];
    for (var i = 0; i < vals.length; i++) widths = widths.concat(widthsOf(C93[vals[i]]));
    widths.push(1);   // termination bar after Stop
    return linear(widths);
  }

  // ------------------------------------------------------------------------ QR
  function qrCore() {
    var q = typeof globalThis !== 'undefined' ? globalThis.__cadeQRCore : null;
    if (q && typeof q.encode === 'function') return q;
    if (typeof require === 'function') {
      try { q = require('../qr/qr-core.js'); } catch (e) { q = null; }
      if (q && typeof q.encode === 'function') return q;
    }
    return null;
  }
  // Longest prefix (in code points) for which fits(k) holds; fits is monotone.
  function longestPrefix(n, fits) {
    if (fits(n)) return n;
    var lo = 0, hi = n;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (fits(mid)) lo = mid; else hi = mid;
    }
    return lo;
  }
  function qr(text) {
    var Q = qrCore();
    if (!Q) return notePicture('QR encoder not loaded');
    var cps = Array.from(text);
    // qr-core uses one segment: numeric, alphanumeric or UTF-8 bytes.
    var k = longestPrefix(cps.length, function (m) {
      var s = cps.slice(0, m).join(''), mode = 'byte', n;
      if (/^[0-9]*$/.test(s)) mode = 'num';
      else {
        mode = 'alnum';
        for (var i = 0; i < s.length; i++) if (Q.ALNUM.indexOf(s.charAt(i)) < 0) { mode = 'byte'; break; }
      }
      n = mode === 'byte' ? U.utf8(s).length : s.length;
      return n <= Q.maxChars(40, 'M', mode);
    });
    var sym = Q.encode(cps.slice(0, k).join(''), 'M');
    return matrix(sym.modules, 4);
  }

  // --------------------------------------------------------------- Data Matrix
  // ECC 200 square symbols (ISO/IEC 16022 Table 7): size, data regions per
  // side, data codewords, error-correction codewords, interleaved blocks.
  var DM_SIZES = [
    [10, 1, 3, 5, 1], [12, 1, 5, 7, 1], [14, 1, 8, 10, 1], [16, 1, 12, 12, 1], [18, 1, 18, 14, 1],
    [20, 1, 22, 18, 1], [22, 1, 30, 20, 1], [24, 1, 36, 24, 1], [26, 1, 44, 28, 1],
    [32, 2, 62, 36, 1], [36, 2, 86, 42, 1], [40, 2, 114, 48, 1], [44, 2, 144, 56, 1], [48, 2, 174, 68, 1],
    [52, 2, 204, 84, 2], [64, 4, 280, 112, 2], [72, 4, 368, 144, 4], [80, 4, 456, 192, 4],
    [88, 4, 576, 224, 4], [96, 4, 696, 272, 4], [104, 4, 816, 336, 6],
    [120, 6, 1050, 408, 6], [132, 6, 1304, 496, 8], [144, 6, 1558, 620, 10]
  ];
  var DM_MAX = 1558;
  // GF(256) with the Data Matrix polynomial x^8 + x^5 + x^3 + x^2 + 1 (0x12D).
  var GF_EXP = [], GF_LOG = [];
  (function () {
    for (var i = 0, x = 1; i < 255; i++) {
      GF_EXP[i] = x; GF_LOG[x] = i;
      x <<= 1; if (x & 256) x ^= 0x12d;
    }
    for (i = 255; i < 510; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();
  function gfMul(a, b) { return a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0; }
  // Reed–Solomon check codewords: generator ∏(x − α^i), i = 1..k.
  function dmRS(data, k) {
    var g = [1], i, j;
    for (i = 1; i <= k; i++) {
      var ng = [];
      for (j = 0; j <= g.length; j++) ng.push(0);
      for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gfMul(g[j], GF_EXP[i]); }
      g = ng;
    }
    var r = [];
    for (i = 0; i < k; i++) r.push(0);
    for (i = 0; i < data.length; i++) {
      var f = data[i] ^ r.shift();
      r.push(0);
      if (f) for (j = 0; j < k; j++) r[j] ^= gfMul(g[j + 1], f);
    }
    return r;
  }
  // ASCII encodation of UTF-8 bytes: digit pairs → 130 + pair, ASCII → byte + 1,
  // bytes 128–255 → Upper Shift (235) then byte − 127.
  function dmCodewords(bytes) {
    var cw = [], n = bytes.length;
    for (var i = 0; i < n; i++) {
      var b = bytes[i];
      if (b >= 48 && b <= 57 && i + 1 < n && bytes[i + 1] >= 48 && bytes[i + 1] <= 57) { cw.push(130 + (b - 48) * 10 + bytes[i + 1] - 48); i++; }
      else if (b < 128) cw.push(b + 1);
      else cw.push(235, b - 127);
    }
    return cw;
  }
  // ISO/IEC 16022 Annex F: which codeword bit lands on each module of the
  // nrow × ncol mapping matrix (value 10 × codeword number + bit, bit 1 = MSB;
  // 1 = the fixed dark corner module, 0 = light).
  function dmPlacement(nrow, ncol) {
    var a = new Int32Array(nrow * ncol);
    function mod(row, col, chr, bit) {
      if (row < 0) { row += nrow; col += 4 - ((nrow + 4) % 8); }
      if (col < 0) { col += ncol; row += 4 - ((ncol + 4) % 8); }
      a[row * ncol + col] = 10 * chr + bit;
    }
    function utah(row, col, chr) {
      mod(row - 2, col - 2, chr, 1); mod(row - 2, col - 1, chr, 2);
      mod(row - 1, col - 2, chr, 3); mod(row - 1, col - 1, chr, 4); mod(row - 1, col, chr, 5);
      mod(row, col - 2, chr, 6); mod(row, col - 1, chr, 7); mod(row, col, chr, 8);
    }
    function corner(chr, cells) {
      for (var q = 0; q < 8; q++) mod(cells[q][0], cells[q][1], chr, q + 1);
    }
    var R = nrow, C = ncol;
    var row = 4, col = 0, chr = 1;
    do {
      if (row === R && col === 0) corner(chr++, [[R - 1, 0], [R - 1, 1], [R - 1, 2], [0, C - 2], [0, C - 1], [1, C - 1], [2, C - 1], [3, C - 1]]);
      if (row === R - 2 && col === 0 && C % 4) corner(chr++, [[R - 3, 0], [R - 2, 0], [R - 1, 0], [0, C - 4], [0, C - 3], [0, C - 2], [0, C - 1], [1, C - 1]]);
      if (row === R - 2 && col === 0 && C % 8 === 4) corner(chr++, [[R - 3, 0], [R - 2, 0], [R - 1, 0], [0, C - 2], [0, C - 1], [1, C - 1], [2, C - 1], [3, C - 1]]);
      if (row === R + 4 && col === 2 && !(C % 8)) corner(chr++, [[R - 1, 0], [R - 1, C - 1], [0, C - 3], [0, C - 2], [0, C - 1], [1, C - 3], [1, C - 2], [1, C - 1]]);
      do {   // sweep up and to the right
        if (row < R && col >= 0 && !a[row * C + col]) utah(row, col, chr++);
        row -= 2; col += 2;
      } while (row >= 0 && col < C);
      row += 1; col += 3;
      do {   // sweep down and to the left
        if (row >= 0 && col < C && !a[row * C + col]) utah(row, col, chr++);
        row += 2; col -= 2;
      } while (row < R && col >= 0);
      row += 3; col += 1;
    } while (row < R || col < C);
    if (!a[R * C - 1]) { a[R * C - 1] = 1; a[(R - 2) * C + C - 2] = 1; }
    return a;
  }
  // Text → module rows of the smallest square symbol that holds it.
  function dataMatrixRows(text) {
    var cps = Array.from(text);
    var k = longestPrefix(cps.length, function (m) { return dmCodewords(U.utf8(cps.slice(0, m).join(''))).length <= DM_MAX; });
    var data = dmCodewords(U.utf8(cps.slice(0, k).join(''))), spec, i, j;
    for (i = 0; i < DM_SIZES.length; i++) if (DM_SIZES[i][2] >= data.length) { spec = DM_SIZES[i]; break; }
    var size = spec[0], regions = spec[1], cap = spec[2], nb = spec[4], eccPer = spec[3] / nb;
    // Pad: 129, then 129 + the 253-state pseudo-random value of its position.
    if (data.length < cap) data.push(129);
    while (data.length < cap) {
      var p = data.length + 1, v = 129 + (149 * p % 253) + 1;
      data.push(v <= 254 ? v : v - 254);
    }
    // Interleaved blocks: block b takes codewords b, b + nb, …
    var all = data.slice(), ecc = new Array(spec[3]);
    for (var b = 0; b < nb; b++) {
      var blk = [];
      for (i = b; i < cap; i += nb) blk.push(data[i]);
      var r = dmRS(blk, eccPer);
      for (i = 0; i < eccPer; i++) ecc[i * nb + b] = r[i];
    }
    all = all.concat(ecc);
    var rs = size / regions - 2, n = regions * rs, place = dmPlacement(n, n), rows = [];
    for (i = 0; i < size; i++) { rows.push([]); for (j = 0; j < size; j++) rows[i].push(false); }
    // Finder (solid left and bottom edges) and clock track (alternating top
    // and right edges) around every data region.
    for (var ry = 0; ry < regions; ry++) for (var rx = 0; rx < regions; rx++) {
      var oy = ry * (rs + 2), ox = rx * (rs + 2);
      for (i = 0; i < rs + 2; i++) {
        rows[oy + rs + 1][ox + i] = true;
        rows[oy + i][ox] = true;
        rows[oy][ox + i] = i % 2 === 0;
        rows[oy + i][ox + rs + 1] = i % 2 === 1;
      }
    }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      var m = place[i * n + j], dark = m === 1 || (m > 1 && ((all[Math.floor(m / 10) - 1] >> (8 - m % 10)) & 1) === 1);
      rows[Math.floor(i / rs) * (rs + 2) + 1 + i % rs][Math.floor(j / rs) * (rs + 2) + 1 + j % rs] = dark;
    }
    return rows;
  }
  function dataMatrix(text) { return matrix(dataMatrixRows(text), 2); }

  // -------------------------------------------------------------------- PDF417
  // Codeword patterns: 4 bars + 4 spaces (x1…x8, each 1–6 modules, 17 in
  // all), generated by the procedure of US 5,304,786: a pattern's cluster is
  // (x1 − x3 + x5 − x7) mod 9 (rows cycle through clusters 0, 3, 6) and its
  // t-sequence is t_k = x_k + x_{k+1}. Each cluster keeps one pattern per
  // t-sequence, in t-sequence order (the standard's tables compare from t2
  // on); clusters 3 and 6 drop t-sequences with any of t1…t6 over 9, cluster
  // 0 drops those over 6 at the 1st, 3rd, … place and over 7 at the 2nd, 4th,
  // …; the first 929 remain. Where several patterns share a t-sequence the
  // standard uses the one with the narrowest first bar, except at these
  // values, where it uses the next one (cluster 0 value 474: the third). The
  // order and the exceptions were checked against every pattern of a
  // reference encoder's symbols.
  var PDF_ALT = {
    0: [197, 198, 199, 205, 215, 216, 226, 248, 253, 259, 269, 302, 303, 308, 316, 338, 401, 406, 409, 419, 421, 450, 453,
      454, 459, 470, 471, 473, 478, 488, 490, 512, 514, 529, 532, 561, 572, 574, 631, 634, 635, 640, 648, 670, 681, 684,
      687, 714, 717, 728, 730, 742, 745, 748, 766, 783, 827, 830, 832, 839, 851, 854, 881, 888, 898],
    3: [281, 283, 297, 311, 325, 354, 364, 374, 384, 401, 415, 510, 520, 530, 540, 561, 573],
    6: [188, 240, 335, 373, 411, 537, 576, 673, 699, 732, 792, 808, 889]
  };
  var pdfTable = null;
  function pdfPatterns() {
    if (pdfTable) return pdfTable;
    var per = { 0: [], 3: [], 6: [] }, x = [];
    (function rec(i, left) {
      if (i === 7) {
        if (left <= 6) {
          x[7] = left;
          var f = ((x[0] - x[2] + x[4] - x[6]) % 9 + 9) % 9;
          if (per[f]) {
            var t = [];
            for (var q = 0; q < 7; q++) t.push(x[q] + x[q + 1]);
            per[f].push({ x: x.slice(), t: t });
          }
        }
        return;
      }
      for (var v = 1; v <= 6 && v <= left - (7 - i); v++) { x[i] = v; rec(i + 1, left - v); }
    })(0, 17);
    pdfTable = {};
    [0, 3, 6].forEach(function (c) {
      var L = per[c].sort(function (a, b) {
        for (var q = 1; q < 7; q++) if (a.t[q] !== b.t[q]) return a.t[q] - b.t[q];
        return a.x[0] - b.x[0];
      });
      var groups = [], i;
      for (i = 0; i < L.length; i++) {
        if (i && L[i].t.join() === L[i - 1].t.join()) groups[groups.length - 1].push(L[i].x);
        else groups.push([L[i].x]);
      }
      var alt = {}, out = [];
      PDF_ALT[c].forEach(function (v) { alt[v] = 1; });
      for (i = 0; i < groups.length && out.length < 929; i++) {
        var g = groups[i], tm = 0;
        for (var q = 0; q < 6; q++) tm = Math.max(tm, g[0][q] + g[0][q + 1]);
        if (tm > (c ? 9 : i % 2 ? 7 : 6)) continue;
        var v = out.length, pick = c === 0 && v === 474 ? 2 : alt[v] ? 1 : 0;
        out.push(g[Math.min(pick, g.length - 1)]);
      }
      pdfTable[c] = out;
    });
    return pdfTable;
  }

  // Text compaction sub-modes (ISO/IEC 15438 Table 2): Alpha A–Z, Lower a–z
  // (both: 26 space, 27 LL / AS, 28 ML, 29 PS), Mixed (25 PL, 26 space, 27 LL,
  // 28 AL, 29 PS) and Punctuation (29 AL).
  var PDF_MIXED = '0123456789&\r\t,:#-.$/+%*=^';
  var PDF_PUNCT = ';<>@[\\]_`~!\r\t,:\n-.$/"|*()?{}\'';
  function pdfTextable(c) { return (c >= 32 && c <= 126) || c === 9 || c === 10 || c === 13; }
  function pdfText(codes, cw) {
    var v = [], sub = 0, i;   // 0 alpha, 1 lower, 2 mixed, 3 punctuation
    function mixed(c) { return c >= 0 && PDF_MIXED.indexOf(String.fromCharCode(c)) >= 0; }
    function punct(c) { return c >= 0 ? PDF_PUNCT.indexOf(String.fromCharCode(c)) : -1; }
    for (i = 0; i < codes.length; i++) {
      var c = codes[i], next = i + 1 < codes.length ? codes[i + 1] : -1;
      var up = c >= 65 && c <= 90, lo = c >= 97 && c <= 122, sp = c === 32;
      if (sub === 0 || sub === 1) {
        if (sp) v.push(26);
        else if (sub === 0 && up) v.push(c - 65);
        else if (sub === 1 && lo) v.push(c - 97);
        else if (lo) { v.push(27); sub = 1; i--; }
        else if (up) {   // in Lower: shift one capital, or go to Alpha via Mixed
          if (next >= 65 && next <= 90) { v.push(28, 28); sub = 0; i--; }
          else v.push(27, c - 65);
        }
        else if (punct(c) >= 0 && (!mixed(c) || !mixed(next))) v.push(29, punct(c));
        else { v.push(28); sub = 2; i--; }
      } else if (sub === 2) {
        if (mixed(c)) v.push(PDF_MIXED.indexOf(String.fromCharCode(c)));
        else if (sp) v.push(26);
        else if (up) { v.push(28); sub = 0; i--; }
        else if (lo) { v.push(27); sub = 1; i--; }
        else if (punct(next) >= 0 && !mixed(next)) { v.push(25); sub = 3; i--; }
        else v.push(29, punct(c));
      } else {
        if (punct(c) >= 0) v.push(punct(c));
        else { v.push(29); sub = 0; i--; }
      }
    }
    if (v.length % 2) v.push(29);
    for (i = 0; i < v.length; i += 2) cw.push(v[i] * 30 + v[i + 1]);
  }
  // Byte compaction: six bytes → five base-900 codewords, leftovers one each.
  function pdfBytes(bytes, cw) {
    var i = 0, j;
    for (; i + 6 <= bytes.length; i += 6) {
      var val = 0, g = [];
      for (j = 0; j < 6; j++) val = val * 256 + bytes[i + j];   // < 2^48, exact in a double
      for (j = 0; j < 5; j++) { g.unshift(val % 900); val = Math.floor(val / 900); }
      for (j = 0; j < 5; j++) cw.push(g[j]);
    }
    for (; i < bytes.length; i++) cw.push(bytes[i]);
  }
  // Code points → data codewords (after the length descriptor): text
  // compaction (the default mode) for printable ASCII, byte compaction
  // (901, or 924 for a multiple of six bytes) for the UTF-8 of anything else.
  function pdfData(cps) {
    var runs = [], i, cw = [];
    for (i = 0; i < cps.length; i++) {
      var c = cps[i].codePointAt(0), isText = pdfTextable(c), last = runs[runs.length - 1];
      if (!last || last.text !== isText) runs.push(last = { text: isText, cps: [] });
      last.cps.push(cps[i]);
    }
    // A short text run beside byte runs is cheaper inside the bytes.
    for (i = 0; i < runs.length; i++) {
      var r = runs[i], before = i > 0, after = i + 1 < runs.length;
      if (r.text && (before || after) && r.cps.length < (before && after ? 6 : 3)) r.text = false;
    }
    var merged = [];
    runs.forEach(function (run) {
      var m = merged[merged.length - 1];
      if (m && m.text === run.text) m.cps = m.cps.concat(run.cps);
      else merged.push({ text: run.text, cps: run.cps.slice() });
    });
    var inText = true;
    merged.forEach(function (run) {
      if (run.text) {
        if (!inText) cw.push(900);
        pdfText(run.cps.map(function (ch) { return ch.charCodeAt(0); }), cw);
        inText = true;
      } else {
        var bytes = U.utf8(run.cps.join(''));
        cw.push(bytes.length % 6 ? 901 : 924);
        pdfBytes(bytes, cw);
        inText = false;
      }
    });
    return cw;
  }
  // Recommended error-correction level by data codewords (ISO/IEC 15438 Annex E).
  function pdfLevel(n) { return n <= 40 ? 2 : n <= 160 ? 3 : n <= 320 ? 4 : 5; }
  // Columns giving a symbol about 2.5 times as wide as tall (rows are 3
  // modules high); null if no layout of ≤ 30 columns, 3–90 rows, ≤ 928
  // codewords fits.
  function pdfLayout(n) {
    var k = 2 << pdfLevel(n), best = null, bestScore = Infinity;
    for (var c = 1; c <= 30; c++) {
      var r = Math.max(3, Math.ceil((n + k) / c));
      if (r > 90 || r * c > 928) continue;
      var score = Math.abs(Math.log((17 * (c + 4) + 1) / (3 * r) / 2.5));
      if (score < bestScore) { bestScore = score; best = { c: c, r: r, k: k, e: pdfLevel(n) }; }
    }
    return best;
  }
  // Reed–Solomon over GF(929): generator ∏(x − 3^i), i = 1..k; the check
  // codewords are the negated remainder.
  function pdfRS(data, k) {
    var g = [1], i, j, p = 1;
    for (i = 1; i <= k; i++) {
      p = p * 3 % 929;
      var ng = [];
      for (j = 0; j <= g.length; j++) ng.push(0);
      for (j = 0; j < g.length; j++) { ng[j] = (ng[j] + g[j]) % 929; ng[j + 1] = (ng[j + 1] + g[j] * (929 - p)) % 929; }
      g = ng;
    }
    var r = [];
    for (i = 0; i < k; i++) r.push(0);
    for (i = 0; i < data.length; i++) {
      var f = (data[i] + r.shift()) % 929;
      r.push(0);
      for (j = 0; j < k; j++) r[j] = (r[j] + 929 * 929 - f * g[j + 1]) % 929;
    }
    return r.map(function (v) { return (929 - v) % 929; });
  }
  var PDF_START = [8, 1, 1, 1, 1, 1, 1, 3], PDF_STOP = [7, 1, 1, 3, 1, 1, 1, 2, 1];
  function pdf417Rows(text) {
    var cps = Array.from(text);
    var k = longestPrefix(cps.length, function (m) { return !!pdfLayout(1 + pdfData(cps.slice(0, m)).length); });
    var data = pdfData(cps.slice(0, k)), lay = pdfLayout(1 + data.length);
    var c = lay.c, r = lay.r, sld = r * c - lay.k, i, y, j;
    data.unshift(sld);
    while (data.length < sld) data.push(900);
    var all = data.concat(pdfRS(data, lay.k)), T = pdfPatterns(), rows = [];
    for (y = 0; y < r; y++) {
      var cl = (y % 3) * 3, base = 30 * Math.floor(y / 3);
      var rowsInd = Math.floor((r - 1) / 3), lvlInd = lay.e * 3 + (r - 1) % 3, colInd = c - 1;
      var left = base + (cl === 0 ? rowsInd : cl === 3 ? lvlInd : colInd);
      var right = base + (cl === 0 ? colInd : cl === 3 ? rowsInd : lvlInd);
      var widths = PDF_START.concat(T[cl][left]);
      for (j = 0; j < c; j++) widths = widths.concat(T[cl][all[y * c + j]]);
      widths = widths.concat(T[cl][right], PDF_STOP);
      var row = [];
      for (i = 0; i < widths.length; i++) for (var q = 0; q < widths[i]; q++) row.push(i % 2 === 0);
      rows.push(row);
    }
    return rows;
  }
  function pdf417(text) { return matrix(pdf417Rows(text), 2, 3); }

  // ------------------------------------------------------------------ registry
  var LOSSY_1D = 'Characters outside ASCII become "?"; only the first ';
  CL.add({
    id: 'code128', name: 'Code 128', cat: 'barcode',
    blurb: 'The dense barcode on shipping labels: all of ASCII, with pairs of digits packed into one symbol.',
    how: 'Each symbol is 11 modules: three bars and three spaces 1–4 modules wide. Code sets A (capitals, controls), B (printable ASCII) and C (digit pairs) switch automatically; a mod-103 check symbol sits before Stop.',
    tags: 'barcode, linear, 1d, shipping, gs1, label, scanner',
    encode: safe(code128), oneWay: ONE_WAY, maxIn: C128_MAX,
    lossy: LOSSY_1D + C128_MAX + ' characters fit'
  });
  CL.add({
    id: 'code39', name: 'Code 39', cat: 'barcode',
    blurb: 'The classic alphanumeric barcode of factories and ID badges; full-ASCII mode adds lower case and symbols.',
    how: 'Each character is 5 bars and 4 spaces, three of them wide, between * start and stop characters. Full ASCII spells the rest as pairs: "a" is +A, "!" is /A.',
    tags: 'barcode, linear, 1d, code 3 of 9, badge, industrial, full ascii',
    encode: safe(code39), oneWay: ONE_WAY, maxIn: C39_MAX,
    lossy: LOSSY_1D + C39_MAX + ' characters fit; lower case and symbols need a full-ASCII reader'
  });
  CL.add({
    id: 'code93', name: 'Code 93', cat: 'barcode',
    blurb: 'A denser, safer successor to Code 39 with two built-in check characters.',
    how: 'Each character is 9 modules: three bars and three spaces 1–4 modules wide. Four shift symbols reach the rest of ASCII, and two mod-47 checks (C and K) come before Stop.',
    tags: 'barcode, linear, 1d, check digit, full ascii, logistics',
    encode: safe(code93), oneWay: ONE_WAY, maxIn: C93_MAX,
    lossy: LOSSY_1D + C93_MAX + ' characters fit'
  });
  CL.add({
    id: 'qr', name: 'QR code', cat: 'barcode',
    blurb: 'The square 2D code phones scan, with finder squares in three corners and error correction level M.',
    how: 'Text becomes numeric, alphanumeric or UTF-8 byte data plus Reed–Solomon error correction (level M survives about 15% damage), laid out in a zig-zag and masked for even contrast.',
    tags: 'barcode, 2d, matrix, quick response, phone, camera, link',
    encode: safe(qr), oneWay: ONE_WAY, maxIn: 2331,
    lossy: 'Up to 2,331 UTF-8 bytes (version 40-M); longer text is cut to what fits'
  });
  CL.add({
    id: 'data-matrix', name: 'Data Matrix', cat: 'barcode',
    blurb: 'Compact square 2D code on circuit boards and parts, with an L-shaped finder edge and error correction.',
    how: 'Text becomes ASCII codewords (two digits share one), Reed–Solomon codes are added, and each codeword is placed as an 8-module block in diagonal sweeps. Large symbols split into several data regions.',
    tags: 'barcode, 2d, matrix, ecc 200, datamatrix, industrial, part marking',
    encode: safe(dataMatrix), oneWay: ONE_WAY, maxIn: DM_MAX,
    lossy: 'Up to 1,558 codewords (144×144 modules); longer text is cut to what fits'
  });
  CL.add({
    id: 'pdf417', name: 'PDF417', cat: 'barcode',
    blurb: "Stacked 2D barcode on driver's licenses and boarding passes: rows of 17-module codewords.",
    how: 'Text packs two characters per codeword (other bytes six per five), Reed–Solomon error correction over GF(929) is added, and the rows cycle through three bar-pattern clusters between start and stop patterns.',
    tags: 'barcode, 2d, stacked, portable data file, license, boarding pass, id',
    encode: safe(pdf417), oneWay: ONE_WAY, maxIn: 1700,
    lossy: 'Up to 928 codewords (about 1,700 letters); longer text is cut to what fits'
  });
})(globalThis.CipherLab);
