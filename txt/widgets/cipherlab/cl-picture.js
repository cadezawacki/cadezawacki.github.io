/* Cipher Lab — pictorial family: drawn ciphers, each a glyph set plus a cipher.
 *   pigpen          Pigpen (Freemason grids and X's)
 *   semaphore       Flag semaphore (two-flag positions, numerals sign)
 *   maritime-flags  International Code of Signals letter flags + numeral pennants
 *   dancing-men     Dancing men (an original set of poses; flags end words)
 *   birds-wire      Birds on a wire (an original set of bird poses)
 *   color           Color cipher (26 hues + a gray ramp for digits)
 *   dorabella       Elgar's Dorabella symbols (his notebook key)
 * All drawings are original SVG built from the published mappings cited below. */
(function (CL) {
  'use strict';
  var U = CL.util, ALPHA = U.ALPHA;
  var LETTERS = ALPHA.split('');
  var DIGITS = '0123456789'.split('');

  // ------------------------------------------------------------------ helpers
  function r2(v) { return Math.round(v * 100) / 100; }
  function P(x, y) { return r2(x) + ' ' + r2(y); }
  function path(d, extra) { return '<path d="' + d + '"' + (extra || '') + '/>'; }
  function line(pts) {
    var d = '';
    for (var i = 0; i < pts.length; i++) d += (i ? 'L' : 'M') + P(pts[i][0], pts[i][1]);
    return d;
  }
  function poly(pts) { return line(pts) + 'Z'; }
  function attrs(fill, stroke, sw) {
    return ' fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round" stroke-linecap="round"' : '');
  }
  function isKey(t) { return typeof t === 'string' && /^[A-Z]$/.test(t); }

  // Token arrays come from the keyboard; plain text is accepted too.
  function asTokens(input) {
    if (Array.isArray(input)) return input.map(function (t) { return t == null ? '' : String(t); });
    return Array.from(String(input == null ? '' : input));
  }
  // Fold a typed token to a key: single ASCII letters to upper case.
  function fold(t) { return /^[a-z]$/.test(t) ? t.toUpperCase() : t; }
  // Join decoded pieces: one space per gap, no gap at the end.
  function tidy(s) { return s.replace(/ {2,}/g, ' ').replace(/ +$/, ''); }

  // What glyphTokens + tokensText give back: whitespace runs become one space
  // (or the line break), trailing spaces go, characters the set knows are
  // upper-cased, everything else stays as it was.
  function plain(text, has) {
    var out = '', gap = true, chars = Array.from(String(text == null ? '' : text));
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], up = ch.toUpperCase();
      if (ch === '\n') { out += '\n'; gap = true; continue; }
      if (/\s/.test(ch)) { if (!gap) out += ' '; gap = true; continue; }
      out += has(up) ? up : ch;
      gap = false;
    }
    return out.replace(/ +$/, '');
  }

  // Sutherland–Hodgman: clip a polygon to a convex polygon given clockwise on
  // screen (both as [[x, y], …]).
  function clip(subject, conv) {
    var out = subject;
    for (var i = 0; i < conv.length && out.length; i++) {
      var a = conv[i], b = conv[(i + 1) % conv.length], ex = b[0] - a[0], ey = b[1] - a[1], inp = out, side = [];
      for (var j = 0; j < inp.length; j++) side.push(ex * (inp[j][1] - a[1]) - ey * (inp[j][0] - a[0]));
      out = [];
      for (j = 0; j < inp.length; j++) {
        var p = inp[j], q = inp[(j + 1) % inp.length], sp = side[j], sq = side[(j + 1) % inp.length];
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) out.push([p[0] + (q[0] - p[0]) * sp / (sp - sq), p[1] + (q[1] - p[1]) * sp / (sp - sq)]);
      }
    }
    return out;
  }

  // A simple glyph cipher: tokens straight from glyphTokens, decode by key.
  function simpleCipher(def, setId) {
    def.cat = 'pictorial';
    def.glyphs = setId;
    def.encode = function (text) { return { tokens: U.glyphTokens(String(text == null ? '' : text), CL.glyphs(setId)) }; };
    def.decode = function (input) {
      var set = CL.glyphs(setId), toks = asTokens(input), s = '';
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], k = fold(t);
        if (t === ' ' || t === '\n') s += t;
        else if (set.has(k)) s += k;
        else s += t;
      }
      return tidy(s);
    };
    def.norm = function (text) { return plain(text, CL.glyphs(setId).has); };
    return CL.add(def);
  }

  // ================================================================== pigpen
  // The common Freemason key (Wikipedia "Pigpen cipher", after F. B. Wrixon,
  // Codes, Ciphers & Other Cryptic & Clandestine Communication, pp. 182–183):
  // A–I in a tic-tac-toe grid, J–R in the same grid with dots, S–V in an X
  // (S top, T left, U right, V bottom), W–Z in a dotted X. A glyph is the
  // outline of its cell.
  var PIG_BOX = { A: 'RB', B: 'LRB', C: 'LB', D: 'TRB', E: 'TRBL', F: 'TLB', G: 'TR', H: 'LTR', I: 'TL' };
  var PIG_X = { S: 'top', T: 'left', U: 'right', V: 'bottom' };
  var PIG_LO = 5, PIG_HI = 19, PIG_MID = 12;
  function pigBox(sides) {
    var c = [[PIG_LO, PIG_LO], [PIG_HI, PIG_LO], [PIG_HI, PIG_HI], [PIG_LO, PIG_HI]];
    var on = ['T', 'R', 'B', 'L'].map(function (s) { return sides.indexOf(s) >= 0; });
    if (on[0] && on[1] && on[2] && on[3]) return poly(c);
    var k = 0;
    while (!(on[k] && !on[(k + 3) % 4])) k++;
    var pts = [c[k]];
    while (on[k % 4]) { pts.push(c[(k + 1) % 4]); k++; }
    return line(pts);
  }
  function pigX(cell) {
    var lo = PIG_LO, hi = PIG_HI, m = PIG_MID;
    if (cell === 'top') return { d: line([[lo, lo + 1], [m, hi - 1], [hi, lo + 1]]), dot: [m, lo + 5.2] };
    if (cell === 'bottom') return { d: line([[lo, hi - 1], [m, lo + 1], [hi, hi - 1]]), dot: [m, hi - 5.2] };
    if (cell === 'left') return { d: line([[lo + 1, lo], [hi - 1, m], [lo + 1, hi]]), dot: [lo + 5.2, m] };
    return { d: line([[hi - 1, lo], [lo + 1, m], [hi - 1, hi]]), dot: [hi - 5.2, m] };
  }
  function pigDot(x, y) { return '<circle cx="' + r2(x) + '" cy="' + r2(y) + '" r="0.7" fill="currentColor"/>'; }
  function pigSvg(k) {
    var i = ALPHA.indexOf(k);
    if (i < 0 || k.length !== 1) return '';
    if (i < 18) {
      var base = ALPHA[i % 9];
      return path(pigBox(PIG_BOX[base])) + (i >= 9 ? pigDot(PIG_MID, PIG_MID) : '');
    }
    var x = pigX(PIG_X[ALPHA[18 + (i - 18) % 4]]);
    return path(x.d) + (i >= 22 ? pigDot(x.dot[0], x.dot[1]) : '');
  }
  CL.addGlyphs('pigpen', { name: 'Pigpen', w: 24, h: 24, keys: LETTERS, paint: 'stroke', stroke: 1.6, svg: pigSvg });
  simpleCipher({
    id: 'pigpen', name: 'Pigpen',
    blurb: 'The Freemasons\' cipher: each letter is drawn as the walls of its cell in a grid or an X, some with a dot.',
    how: 'Write A–I in a tic-tac-toe grid, J–R in a second grid with dots, S–V in an X and W–Z in a dotted X. Each letter becomes the lines around its cell: E is a closed square, A is the corner ⌟.',
    tags: 'pigpen, masonic, freemason, tic-tac-toe, grid, napkin, rosicrucian',
    lossy: 'Letters are upper-cased; digits and punctuation stay as they are'
  }, 'pigpen');

  // =============================================================== semaphore
  // Positions as seen facing the signaler (Wikipedia "Flag semaphore" chart):
  // [viewer-left arm, viewer-right arm], each 0–7 in 45° steps clockwise from
  // straight down: 0 down, 1 low left, 2 left, 3 high left, 4 up, 5 high right,
  // 6 right, 7 low right. An arm reaching the other side crosses the body
  // (H, I, O, W, X, Z). 'num' is the numerals sign; after it A–I are 1–9 and
  // K is 0, and J ("letters") switches back.
  var SEM = {
    A: [1, 0], B: [2, 0], C: [3, 0], D: [4, 0], E: [0, 5], F: [0, 6], G: [0, 7],
    H: [2, 1], I: [3, 1], J: [4, 6], K: [1, 4], L: [1, 5], M: [1, 6], N: [1, 7],
    O: [2, 3], P: [2, 4], Q: [2, 5], R: [2, 6], S: [2, 7], T: [3, 4], U: [3, 5],
    V: [4, 7], W: [5, 6], X: [5, 7], Y: [3, 6], Z: [7, 6], num: [4, 5]
  };
  var SEM_DIGIT = { 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 8: 'H', 9: 'I', 0: 'K' };
  var SEM_NUM = U.invert(SEM_DIGIT);
  var SEM_FIG = '#8a928e', SEM_RED = '#e03a2f', SEM_YEL = '#f6c312', SEM_EDGE = '#6f6f6f';
  var SEM_CX = 26, SEM_SY = 22.5, SEM_SH = 3.6, SEM_ARM = 6.5, SEM_REACH = 21, SEM_FLAG = 8.4;
  function semArm(side, pos) {
    var a = pos * Math.PI / 4, ux = -Math.sin(a), uy = Math.cos(a);
    if (Math.abs(ux) < 1e-9) ux = 0;
    if (Math.abs(uy) < 1e-9) uy = 0;
    var sx = SEM_CX + side * SEM_SH, sy = SEM_SY;
    var hx = sx + ux * SEM_ARM, hy = sy + uy * SEM_ARM, tx = sx + ux * SEM_REACH, ty = sy + uy * SEM_REACH;
    // The flag hangs on the lower side of its pole; on an upright pole it
    // flies outward, on a lowered one it tucks in toward the body.
    var nx, ny;
    if (ux === 0) { nx = uy < 0 ? side : -side; ny = 0; } else { nx = -uy; ny = ux; if (ny < 0) { nx = -nx; ny = -ny; } }
    var f = SEM_FLAG, p1 = [tx - ux * f, ty - uy * f], p2 = [tx, ty], p3 = [tx + nx * f, ty + ny * f], p4 = [p1[0] + nx * f, p1[1] + ny * f];
    return {
      arm: path(line([[sx, sy], [hx, hy]]), attrs('none', SEM_FIG, 2.3)),
      pole: path(line([[hx, hy], [tx, ty]]), attrs('none', SEM_FIG, 1.1)),
      flag: path(poly([p1, p2, p3]), attrs(SEM_RED)) + path(poly([p1, p3, p4]), attrs(SEM_YEL)) + path(poly([p1, p2, p3, p4]), attrs('none', SEM_EDGE, 0.45))
    };
  }
  function semSvg(k) {
    if (!Object.prototype.hasOwnProperty.call(SEM, k)) return '';
    var pos = SEM[k];
    var l = semArm(-1, pos[0]), r = semArm(1, pos[1]);
    var body = '<circle cx="' + SEM_CX + '" cy="' + r2(SEM_SY - 6.9) + '" r="3.2" fill="' + SEM_FIG + '"/>' +
      '<rect x="' + r2(SEM_CX - SEM_SH - 0.8) + '" y="' + r2(SEM_SY - 1.9) + '" width="' + r2(2 * SEM_SH + 1.6) + '" height="13.2" rx="2.4" fill="' + SEM_FIG + '"/>';
    return body + l.arm + r.arm + l.pole + r.pole + l.flag + r.flag;
  }
  var SEM_KEYS = LETTERS.concat(['num']);
  CL.addGlyphs('semaphore', {
    name: 'Flag semaphore', w: 52, h: 45, keys: SEM_KEYS, paint: 'color', svg: semSvg,
    label: function (k) { return k === 'num' ? '#' : k; }
  });
  function semTokens(text) {
    var base = U.glyphTokens(String(text == null ? '' : text), CL.glyphs('semaphore')), out = [], num = false;
    for (var i = 0; i < base.length; i++) {
      var t = base[i];
      if (t === ' ' || t === '\n') { num = false; out.push(t); continue; }
      if (/^[0-9]$/.test(t)) {
        if (!num) { out.push('num'); num = true; }
        out.push(SEM_DIGIT[t]);
        continue;
      }
      if (isKey(t) && num) { out.push('J'); num = false; }
      out.push(t);
    }
    return out;
  }
  CL.add({
    id: 'semaphore', name: 'Flag semaphore', cat: 'pictorial', glyphs: 'semaphore',
    blurb: 'Signal flags held at arm\'s length: each letter is a pair of arm positions, eight directions per arm.',
    how: 'Each arm points one of eight ways, and the pair spells a letter: A is the right hand low, R both arms straight out. Numbers follow the numerals sign, with A–I for 1–9 and K for 0; J switches back to letters.',
    tags: 'semaphore, flags, navy, scouts, signaling, arms, oscar flag',
    lossy: 'Letters are upper-cased; punctuation stays as it is',
    encode: function (text) { return { tokens: semTokens(text) }; },
    decode: function (input) {
      var toks = asTokens(input), s = '', num = false;
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], k = fold(t);
        if (t === ' ' || t === '\n') { num = false; s += t; continue; }
        if (k.toLowerCase() === 'num') { num = true; continue; }
        if (num && k === 'J') { num = false; continue; }
        if (num && SEM_NUM[k] != null) { s += SEM_NUM[k]; continue; }
        if (isKey(k)) { num = false; s += k; continue; }
        s += t;
      }
      return tidy(s);
    },
    norm: function (text) { return plain(text, function (k) { return /^[A-Z]$/.test(k); }); }
  });

  // ========================================================== maritime flags
  // International Code of Signals (1965, as revised): letter flags and the ten
  // numeral pennants, colors and layouts as described in the ICS / Wikipedia
  // "International maritime signal flags". Hoist on the left.
  var MR = '#d7262b', MB = '#1f4fa3', MY = '#f7c600', MK = '#1c1c1c', MW = '#ffffff', MEDGE = '#7a7a7a';
  var FX = 4, FY = 3, FW = 24, FH = 18;
  var PX0 = 2, PX1 = 30, PTOP = [FY, FY + 4.6], PBOT = [FY + FH, FY + FH - 4.6];
  var FLAG = [[FX, FY], [FX + FW, FY], [FX + FW, FY + FH], [FX, FY + FH]];
  var PEN = [[PX0, PTOP[0]], [PX1, PTOP[1]], [PX1, PBOT[1]], [PX0, PBOT[0]]];
  function fill(pts, c) { return pts.length ? path(poly(pts), ' fill="' + c + '"') : ''; }
  // A shape given in flag units (u, v ∈ 0..1 across the flag's box), clipped to the outline.
  function inBox(shape, uv, x0, y0, w, h) {
    return clip(uv.map(function (p) { return [x0 + p[0] * w, y0 + p[1] * h]; }), shape);
  }
  function fu(uv, c) { return fill(inBox(FLAG, uv, FX, FY, FW, FH), c); }
  function pu(uv, c) { return fill(inBox(PEN, uv, PX0, FY, PX1 - PX0, FH), c); }
  function rect(u0, v0, u1, v1) { return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }
  // A band of half-width hw (in flag units of height) along the segment a→b.
  function band(a, b, hw, aspect) {
    var dx = (b[0] - a[0]) * aspect, dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * hw / aspect, ny = dx / L * hw;
    var ex = dx / L * 0.5 / aspect, ey = dy / L * 0.5;
    return [[a[0] - ex + nx, a[1] - ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex - nx, b[1] + ey - ny], [a[0] - ex - nx, a[1] - ey - ny]];
  }
  function disc(cx, cy, r, c) { return '<circle cx="' + r2(cx) + '" cy="' + r2(cy) + '" r="' + r2(r) + '" fill="' + c + '"/>'; }
  var FA = FW / FH;
  function swallow(c0, c1) {
    // Swallowtail fly, the notch a quarter of the way in; c0 (if any) fills the hoist half.
    var n = 0.26, mid = FX + FW / 2, nx = FX + FW * (1 - n), cy = FY + FH / 2;
    var out = [[FX, FY], [FX + FW, FY], [nx, cy], [FX + FW, FY + FH], [FX, FY + FH]];
    var s = c0 ? fill([[FX, FY], [mid, FY], [mid, FY + FH], [FX, FY + FH]], c0) + fill([[mid, FY], [FX + FW, FY], [nx, cy], [FX + FW, FY + FH], [mid, FY + FH]], c1) : fill(out, c1);
    return s + path(poly(out), attrs('none', MEDGE, 0.55));
  }
  var FLAGS = {
    A: function () { return swallow(MW, MB); },
    B: function () { return swallow(null, MR); },
    C: function () { return [MB, MW, MR, MW, MB].map(function (c, i) { return fu(rect(0, i / 5, 1, (i + 1) / 5), c); }).join(''); },
    D: function () { return fu(rect(0, 0, 1, 1), MY) + fu(rect(0, 0.2, 1, 0.8), MB); },
    E: function () { return fu(rect(0, 0, 1, 0.5), MB) + fu(rect(0, 0.5, 1, 1), MR); },
    F: function () { return fu(rect(0, 0, 1, 1), MW) + fu([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], MR); },
    G: function () { var s = ''; for (var i = 0; i < 6; i++) s += fu(rect(i / 6, 0, (i + 1) / 6, 1), i % 2 ? MB : MY); return s; },
    H: function () { return fu(rect(0, 0, 0.5, 1), MW) + fu(rect(0.5, 0, 1, 1), MR); },
    I: function () { return fu(rect(0, 0, 1, 1), MY) + disc(FX + FW / 2, FY + FH / 2, FH * 0.24, MK); },
    J: function () { return fu(rect(0, 0, 1, 1 / 3), MB) + fu(rect(0, 1 / 3, 1, 2 / 3), MW) + fu(rect(0, 2 / 3, 1, 1), MB); },
    K: function () { return fu(rect(0, 0, 0.5, 1), MY) + fu(rect(0.5, 0, 1, 1), MB); },
    L: function () { return fu(rect(0, 0, 0.5, 0.5), MY) + fu(rect(0.5, 0, 1, 0.5), MK) + fu(rect(0, 0.5, 0.5, 1), MK) + fu(rect(0.5, 0.5, 1, 1), MY); },
    M: function () { return fu(rect(0, 0, 1, 1), MB) + fu(band([0, 0], [1, 1], 0.1, FA), MW) + fu(band([0, 1], [1, 0], 0.1, FA), MW); },
    N: function () { var s = ''; for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) s += fu(rect(j / 4, i / 4, (j + 1) / 4, (i + 1) / 4), (i + j) % 2 ? MW : MB); return s; },
    O: function () { return fu([[0, 0], [1, 0], [1, 1]], MR) + fu([[0, 0], [1, 1], [0, 1]], MY); },
    P: function () { return fu(rect(0, 0, 1, 1), MB) + fu(rect(1 / 3, 1 / 3, 2 / 3, 2 / 3), MW); },
    Q: function () { return fu(rect(0, 0, 1, 1), MY); },
    R: function () { return fu(rect(0, 0, 1, 1), MR) + fu(rect(0, 0.4, 1, 0.6), MY) + fu(rect(0.5 - 0.2 / FA, 0, 0.5 + 0.2 / FA, 1), MY); },
    S: function () { return fu(rect(0, 0, 1, 1), MW) + fu(rect(1 / 3, 1 / 3, 2 / 3, 2 / 3), MB); },
    T: function () { return fu(rect(0, 0, 1 / 3, 1), MR) + fu(rect(1 / 3, 0, 2 / 3, 1), MW) + fu(rect(2 / 3, 0, 1, 1), MB); },
    U: function () { return fu(rect(0, 0, 0.5, 0.5), MR) + fu(rect(0.5, 0, 1, 0.5), MW) + fu(rect(0, 0.5, 0.5, 1), MW) + fu(rect(0.5, 0.5, 1, 1), MR); },
    V: function () { return fu(rect(0, 0, 1, 1), MW) + fu(band([0, 0], [1, 1], 0.1, FA), MR) + fu(band([0, 1], [1, 0], 0.1, FA), MR); },
    W: function () { return fu(rect(0, 0, 1, 1), MB) + fu(rect(0.2, 0.2, 0.8, 0.8), MW) + fu(rect(0.4, 0.4, 0.6, 0.6), MR); },
    X: function () { return fu(rect(0, 0, 1, 1), MW) + fu(rect(0, 0.4, 1, 0.6), MB) + fu(rect(0.5 - 0.2 / FA, 0, 0.5 + 0.2 / FA, 1), MB); },
    Y: function () {
      // Ten diagonal stripes running from the lower hoist to the upper fly, yellow first.
      var s = '';
      for (var i = 0; i < 10; i++) { var a = i * 0.2, b = a + 0.2; s += fu([[a, 0], [b, 0], [b - 1, 1], [a - 1, 1]], i % 2 ? MR : MY); }
      return s;
    },
    Z: function () {
      var c = [0.5, 0.5];
      return fu([[0, 0], [1, 0], c], MY) + fu([[1, 0], [1, 1], c], MB) + fu([[1, 1], [0, 1], c], MR) + fu([[0, 1], [0, 0], c], MK);
    }
  };
  var PENNANTS = {
    1: function () { return pu(rect(0, 0, 1, 1), MW) + disc(PX0 + 7.6, FY + FH / 2, 4.2, MR); },
    2: function () { return pu(rect(0, 0, 1, 1), MB) + disc(PX0 + 7.6, FY + FH / 2, 4.2, MW); },
    3: function () { return pu(rect(0, 0, 1 / 3, 1), MR) + pu(rect(1 / 3, 0, 2 / 3, 1), MW) + pu(rect(2 / 3, 0, 1, 1), MB); },
    4: function () { return pu(rect(0, 0, 1, 1), MR) + pu(rect(0, 0.39, 1, 0.61), MW) + pu(rect(0.2, 0, 0.34, 1), MW); },
    5: function () { return pu(rect(0, 0, 0.5, 1), MY) + pu(rect(0.5, 0, 1, 1), MB); },
    6: function () { return pu(rect(0, 0, 1, 0.5), MK) + pu(rect(0, 0.5, 1, 1), MW); },
    7: function () { return pu(rect(0, 0, 1, 0.5), MY) + pu(rect(0, 0.5, 1, 1), MR); },
    8: function () { return pu(rect(0, 0, 1, 1), MW) + pu(rect(0, 0.39, 1, 0.61), MR) + pu(rect(0.2, 0, 0.34, 1), MR); },
    9: function () { return pu(rect(0, 0, 0.5, 0.5), MW) + pu(rect(0.5, 0, 1, 0.5), MK) + pu(rect(0, 0.5, 0.5, 1), MR) + pu(rect(0.5, 0.5, 1, 1), MY); },
    0: function () { return pu(rect(0, 0, 1 / 3, 1), MY) + pu(rect(1 / 3, 0, 2 / 3, 1), MR) + pu(rect(2 / 3, 0, 1, 1), MY); }
  };
  function icsSvg(k) {
    if (FLAGS[k] && k.length === 1) {
      var s = FLAGS[k]();
      return k === 'A' || k === 'B' ? s : s + path(poly(FLAG), attrs('none', MEDGE, 0.55));
    }
    if (PENNANTS[k] && /^[0-9]$/.test(k)) return PENNANTS[k]() + path(poly(PEN), attrs('none', MEDGE, 0.55));
    return '';
  }
  CL.addGlyphs('maritime-flags', { name: 'Maritime signal flags', w: 32, h: 24, keys: LETTERS.concat(DIGITS.slice(1), ['0']), paint: 'color', svg: icsSvg });
  simpleCipher({
    id: 'maritime-flags', name: 'Maritime signal flags',
    blurb: 'The International Code of Signals: a flag for each letter and a tapered pennant for each digit.',
    how: 'Ships spell words by hoisting one flag per letter: A is white and blue with a swallowtail, Q is plain yellow. Digits use the numeral pennants, so 7 is a yellow-over-red pennant.',
    tags: 'maritime, nautical, naval, signal flags, ics, international code of signals, pennants, sailing, ships',
    lossy: 'Letters are upper-cased; punctuation stays as it is'
  }, 'maritime-flags');

  // ================================================================== color
  // An original palette: 26 hues stepped evenly around the OKLCH wheel from
  // red, with lightness cycling (mid, dark, light) so neighbors differ; chroma
  // is the most sRGB allows (≤ 0.2), then nudged apart (min ΔE_OK ≈ 0.086).
  // Digits are a gray ramp from near black (0) to near white (9).
  var COLORS = ['#f44f5d', '#c62c00', '#ff9a64', '#d37800', '#895700', '#e0b100', '#a29500', '#6a7700', '#89cf27',
    '#1eb034', '#007741', '#00d6ad', '#00a99d', '#008587', '#00cdec', '#00a0cf', '#0076b1', '#86baff', '#6688ff',
    '#6554dc', '#c0a5ff', '#b866ea', '#a436ad', '#ff85de', '#e8519e', '#c51f5c'];
  var GRAYS = ['#161616', '#2a2a2a', '#404040', '#575757', '#6f6f6f', '#888888', '#a2a2a2', '#bdbdbd', '#d9d9d9', '#f5f5f5'];
  function colorOf(k) {
    var i = ALPHA.indexOf(k);
    if (k.length === 1 && i >= 0) return COLORS[i];
    if (/^[0-9]$/.test(k)) return GRAYS[+k];
    return '';
  }
  CL.addGlyphs('color', {
    name: 'Color cipher', w: 20, h: 20, keys: LETTERS.concat(DIGITS), paint: 'color',
    svg: function (k) { var c = colorOf(k); return c ? '<rect x="2" y="2" width="16" height="16" rx="3" fill="' + c + '" stroke="#808080" stroke-width="0.6"/>' : ''; }
  });
  simpleCipher({
    id: 'color', name: 'Color cipher',
    blurb: 'Each letter is a swatch of its own color, A–Z running around the color wheel; digits are shades of gray.',
    how: 'A is coral red and the letters step around the hue wheel (D orange, J green, Q ocean blue, V violet), alternating dark and light so neighbors stand apart. Digits run from near black (0) to near white (9).',
    tags: 'color, colour, swatch, hue, rainbow, palette, paint',
    lossy: 'Letters are upper-cased; punctuation stays as it is'
  }, 'color');

  // ============================================================= dancing men
  // In the spirit of Conan Doyle's "The Adventure of the Dancing Men" (1903):
  // an original set of 26 stick-figure poses (the story never shows all 26).
  // As in the story, the last figure of each word holds a flag, and the flag
  // stands in for the word space. Flagged figures are tokens like "E~".
  // Pose = [viewer-left arm, viewer-right arm, legs]. Arms: U up, O out,
  // D down, H hand on hip, F flexed (elbow out, forearm up). Legs: A apart,
  // S squat, L/R left/right leg kicked out.
  var DM_POSE = {
    A: 'UUA', B: 'OOA', C: 'DDA', D: 'UDA', E: 'DUA', F: 'HUA', G: 'UHA', H: 'FFA',
    I: 'UUS', J: 'OOS', K: 'DDS', L: 'HOS', M: 'OHS', N: 'FDS', O: 'DFS',
    P: 'UOL', Q: 'OUL', R: 'HDL', S: 'FOL', T: 'DOL',
    U: 'UUR', V: 'ODR', W: 'DHR', X: 'OFR', Y: 'FUR', Z: 'UFR'
  };
  var DM_CX = 13, DM_SH = 10.8, DM_HIP = 19.2, DM_FOOT = 29.6;
  // Arm points from the shoulder for the viewer-right side (s = 1); mirrored for s = -1.
  var DM_ARM = {
    U: [[5.4, -5.4]], O: [[6.8, -0.3]], D: [[4.6, 5.8]],
    H: [[4.8, 3.8], [1.6, 7.6]], F: [[5.4, 0.4], [5.8, -4.6]]
  };
  function dmArm(code, s) {
    var pts = [[DM_CX, DM_SH]];
    DM_ARM[code].forEach(function (p) { pts.push([DM_CX + s * p[0], DM_SH + p[1]]); });
    return pts;
  }
  function dmLegs(code) {
    var h = [DM_CX, DM_HIP], f = DM_FOOT;
    if (code === 'A') return [[[DM_CX - 5, f], h, [DM_CX + 5, f]]];
    if (code === 'S') return [[[DM_CX - 5.6, f], [DM_CX - 5.8, 24.2], h, [DM_CX + 5.8, 24.2], [DM_CX + 5.6, f]]];
    var s = code === 'L' ? -1 : 1;
    // One leg straight down, the other kicked out to the side with the knee bent.
    return [[h, [DM_CX - s * 1.8, f]], [h, [DM_CX + s * 6, 23.6], [DM_CX + s * 10, 21.6]]];
  }
  // The flag: a stick carrying on from the hand, its cloth on the outer side.
  function dmFlag(armL, armR, pl, pr) {
    var good = { U: 1, O: 1, F: 1 }, pts, s;
    if (good[armR]) { pts = pr; s = 1; } else if (good[armL]) { pts = pl; s = -1; } else if (armR !== 'H') { pts = pr; s = 1; } else { pts = pl; s = -1; }
    var a = pts[pts.length - 2], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    dx /= L; dy /= L;
    var nx = -dy, ny = dx;
    if (Math.abs(nx) < 0.05 ? ny < 0 : nx * s < 0) { nx = -nx; ny = -ny; }
    var tip = [b[0] + dx * 4.6, b[1] + dy * 4.6], back = [tip[0] - dx * 4, tip[1] - dy * 4];
    var out = [tip[0] - dx * 2 + nx * 3.4, tip[1] - dy * 2 + ny * 3.4];
    return path(line([b, tip])) + path(poly([tip, out, back]), ' fill="currentColor" stroke-width="0.8"');
  }
  function dmSvg(k) {
    var flag = k.length === 2 && k[1] === '~', base = flag ? k[0] : k;
    if (base.length !== 1 || !Object.prototype.hasOwnProperty.call(DM_POSE, base)) return '';
    var pose = DM_POSE[base];
    var pl = dmArm(pose[0], -1), pr = dmArm(pose[1], 1);
    var s = '<circle cx="' + DM_CX + '" cy="' + r2(DM_SH - 4.3) + '" r="2.4"/>' + path(line([[DM_CX, DM_SH - 1.9], [DM_CX, DM_HIP]])) + path(line(pl)) + path(line(pr));
    dmLegs(pose[2]).forEach(function (l) { s += path(line(l)); });
    return s + (flag ? dmFlag(pose[0], pose[1], pl, pr) : '');
  }
  CL.addGlyphs('dancing-men', {
    name: 'Dancing men', w: 26, h: 31, keys: LETTERS, paint: 'stroke', stroke: 1.5, svg: dmSvg,
    has: function (k) { return typeof k === 'string' && (/^[A-Z]$/.test(k) || /^[A-Z]~$/.test(k)); },
    label: function (k) { return k.length === 2 ? k[0] + ' (end of word)' : k; }
  });
  function dmTokens(text) {
    var base = U.glyphTokens(String(text == null ? '' : text), { has: isKey }), out = [], i, j;
    // Flag the last letter of each word.
    for (i = 0; i < base.length; i = j + 1) {
      j = i;
      while (j < base.length && base[j] !== ' ' && base[j] !== '\n') j++;
      for (var k = j - 1; k >= i; k--) if (isKey(base[k])) { base[k] += '~'; break; }
    }
    // A gap goes when a flag right before it says where the word ended.
    for (i = 0; i < base.length; i++) {
      if (base[i] === ' ' && i > 0 && /~$/.test(base[i - 1]) && i + 1 < base.length && /^[A-Z]~?$/.test(base[i + 1])) continue;
      out.push(base[i]);
    }
    return out;
  }
  CL.add({
    id: 'dancing-men', name: 'Dancing men', cat: 'pictorial', glyphs: 'dancing-men',
    blurb: 'Little stick figures, one pose per letter, after the Sherlock Holmes story; a flag marks each word\'s end.',
    how: 'Each letter is a dancing figure with its own arms and legs: A throws both arms up, B holds them straight out. The last figure of every word waves a flag, which takes the place of the space.',
    tags: 'dancing men, sherlock holmes, conan doyle, stick figures, 1903, elsie, abe slaney',
    lossy: 'Letters are upper-cased; punctuation stays as it is',
    encode: function (text) { return { tokens: dmTokens(text) }; },
    decode: function (input) {
      var toks = asTokens(input), s = '';
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], k = fold(t), m = /^([A-Za-z])~$/.exec(t);
        if (m) {
          // A flag ends the word: the next figure starts a new one.
          s += m[1].toUpperCase();
          var nx = toks[i + 1];
          if (nx != null && /^[A-Za-z]~?$/.test(nx)) s += ' ';
        } else if (t === ' ' || t === '\n') s += t;
        else s += isKey(k) ? k : t;
      }
      return tidy(s);
    },
    norm: function (text) { return plain(text, isKey); }
  });

  // =========================================================== birds on a wire
  // An original set: one wire at the same height in every glyph, so a message
  // reads as a single line of birds. A–L face right, M–X are the same birds
  // facing left, Y and Z fly off the wire. Within A–L: wing folded (A–D),
  // raised (E–H) or both spread (I–L); tail down or up; head up or bowed.
  var BW = 24, BH = 24, BWIRE = 20.6;
  function bird(o) {
    // Drawn facing right; o.flip mirrors it.
    var X = o.flip ? function (x) { return BW - x; } : function (x) { return x; };
    function Q(x, y) { return P(X(x), y); }
    function pts(a) { return a.map(function (p) { return [X(p[0]), p[1]]; }); }
    var fly = o.fly, by = fly ? 12.2 : 15.6, k = fly ? 0.85 : 1, s = '', hx, hy;
    s += path('M0 ' + BWIRE + 'H' + BW, ' fill="none" stroke="currentColor" stroke-width="0.9"');
    if (!fly) s += path('M' + Q(10.4, by + 3) + 'L' + Q(9.9, BWIRE) + 'M' + Q(12.6, by + 3.1) + 'L' + Q(12.9, BWIRE), ' fill="none" stroke="currentColor" stroke-width="0.8" stroke-linecap="round"');
    var rot = o.bow ? 7 : -8, cx = r2(X(11.2));
    s += '<ellipse cx="' + cx + '" cy="' + r2(by) + '" rx="5.6" ry="3.5" transform="rotate(' + (o.flip ? -rot : rot) + ' ' + cx + ' ' + r2(by) + ')"/>';
    // Tail: a wedge off the back, sloping down, cocked up, or straight out in flight.
    s += path(poly(pts(fly ? [[6.6, by - 0.9], [1.2, by - 1.8], [1.4, by + 1.6], [6.6, by + 1.1]]
      : o.tail === 'up' ? [[6.9, by - 1.4], [2.8, by - 6.6], [1.5, by - 5.7], [6.2, by + 1.2]]
      : [[6.6, by - 0.6], [1.3, by + 2.5], [1.9, by + 3.8], [7.3, by + 1.9]])));
    // Head and beak: up and forward, or bowed to peck at the wire.
    if (o.bow) { hx = 17.3; hy = by + 0.9; s += path(poly(pts([[hx + 0.9, hy + 1.9], [hx + 2.6, hy + 4], [hx - 0.6, hy + 2.5]]))); }
    else { hx = 16.6; hy = by - 4.4; s += path(poly(pts([[hx + 2.2, hy - 1], [hx + 5.2, hy + 0.2], [hx + 2.2, hy + 1.2]]))); }
    s += '<circle cx="' + r2(X(hx)) + '" cy="' + r2(hy) + '" r="2.6"/>';
    // Wings: the near one raised behind, and in a V with the far one when spread.
    if (o.wing >= 1) s += path('M' + Q(8.4, by - 2) + 'Q' + Q(5, by - 6 * k) + ' ' + Q(5.4, by - 11.6 * k) + 'Q' + Q(9.8, by - 7.2 * k) + ' ' + Q(12.4, by - 2.4) + 'Z');
    if (o.wing >= 2) s += path('M' + Q(10.8, by - 2.8) + 'Q' + Q(11, by - 8.2 * k) + ' ' + Q(13.4, by - 12.4 * k) + 'Q' + Q(14.2, by - 7 * k) + ' ' + Q(13.9, by - 2.9) + 'Z');
    return s;
  }
  var BIRD = {};
  LETTERS.forEach(function (k, i) {
    if (i >= 24) { BIRD[k] = { fly: true, wing: 2, tail: 'down', flip: i === 25 }; return; }
    var j = i % 12;
    BIRD[k] = { flip: i >= 12, wing: Math.floor(j / 4), tail: j & 2 ? 'up' : 'down', bow: !!(j & 1) };
  });
  CL.addGlyphs('birds-wire', { name: 'Birds on a wire', w: BW, h: BH, keys: LETTERS, paint: 'fill', join: true, svg: function (k) { return BIRD[k] && k.length === 1 ? bird(BIRD[k]) : ''; } });
  simpleCipher({
    id: 'birds-wire', name: 'Birds on a wire',
    blurb: 'A row of birds perched along one wire; how each bird sits, faces and holds its wings spells the letter.',
    how: 'A–L face right and M–X are the same birds facing left. Wings folded (A–D), one wing up (E–H) or both spread (I–L), with the tail down or up and the head up or bowed. Y and Z are birds taking off.',
    tags: 'birds, wire, telephone wire, perched, silhouettes, steganography',
    lossy: 'Letters are upper-cased; digits and punctuation stay as they are'
  }, 'birds-wire');

  // =============================================================== dorabella
  // Elgar's own key, written in a 1920s notebook (Elgar Birthplace Museum;
  // noted in Wikipedia "Dorabella Cipher", citing C. Bauer, Unsolved!, 2017,
  // p. 127; facsimile reproduced as "Elgar's Notebook Cipher Alphabet" on
  // enigmathemeunmasked.blogspot.com, Nov. 2022). Eight groups of three:
  // ABC DEF GHI KLM NOP QRS TUW XYZ (I stands for I/J and U for U/V). Within a
  // group the letters are one, two and three stacked arcs; each group turns
  // the arcs 45° clockwise, starting with A–C opening to the right like "c ε".
  var DORA_KEYS = 'ABCDEFGHIKLMNOPQRSTUWXYZ'.split('');
  var DORA_R = 3.3;
  function doraSvg(k) {
    var i = DORA_KEYS.indexOf(k);
    if (i < 0 || k.length !== 1) return '';
    var g = Math.floor(i / 3), n = i % 3 + 1, ang = g * Math.PI / 4;
    var dx = Math.cos(ang), dy = Math.sin(ang), ax = -dy, ay = dx, r = DORA_R;
    var cx = 12 + dx * r / 2, cy = 12 + dy * r / 2;
    // Sweep so each arc bulges away from the opening (toward −d).
    var a0 = Math.atan2(-ay, -ax), am = Math.atan2(-dy, -dx), diff = am - a0;
    while (diff <= -Math.PI) diff += 2 * Math.PI;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    var sweep = diff > 0 ? 1 : 0;
    var d = '';
    for (var j = 0; j < n; j++) {
      var off = (j - (n - 1) / 2) * 2 * r, mx = cx + ax * off, my = cy + ay * off;
      if (!j) d += 'M' + P(mx - ax * r, my - ay * r);
      d += 'A' + r + ' ' + r + ' 0 0 ' + sweep + ' ' + P(mx + ax * r, my + ay * r);
    }
    return path(d);
  }
  CL.addGlyphs('dorabella', {
    name: 'Dorabella symbols', w: 24, h: 24, keys: DORA_KEYS, paint: 'stroke', stroke: 1.5, svg: doraSvg,
    label: function (k) { return k === 'I' ? 'I/J' : k === 'U' ? 'U/V' : k; }
  });
  function doraFold(text) { return String(text == null ? '' : text).replace(/[Jj]/g, function (c) { return c === 'J' ? 'I' : 'i'; }).replace(/[Vv]/g, function (c) { return c === 'V' ? 'U' : 'u'; }); }
  CL.add({
    id: 'dorabella', name: 'Dorabella symbols', cat: 'pictorial', glyphs: 'dorabella',
    blurb: 'Elgar\'s cipher alphabet of little arcs, from the 1897 note to Dora Penny that is still unsolved.',
    how: 'Letters come in eight groups of three: one, two or three arcs, with each group turned 45° further clockwise. A, B, C open to the right like c, ε and a three-bump ε; G, H, I open downward like ∩ and m. I also stands for J, and U for V.',
    tags: 'dorabella, elgar, enigma, dora penny, arcs, semicircles, 1897',
    lossy: 'Letters are upper-cased; J becomes I and V becomes U, as in Elgar\'s key',
    encode: function (text) { return { tokens: U.glyphTokens(doraFold(text), CL.glyphs('dorabella')) }; },
    decode: function (input) {
      var set = CL.glyphs('dorabella'), toks = asTokens(input), s = '';
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], k = fold(t);
        if (k === 'J') k = 'I';
        if (k === 'V') k = 'U';
        s += t === ' ' || t === '\n' ? t : set.has(k) ? k : t;
      }
      return tidy(s);
    },
    norm: function (text) { return plain(doraFold(text), CL.glyphs('dorabella').has); }
  });
})(globalThis.CipherLab);
