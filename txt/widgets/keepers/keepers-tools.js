/* The Keepers of Forgotten Things — the Tools panel: scratchpad, calculator,
 * whiteboard, image editor, clock, calendar and a codes helper (Caesar, A1Z26, Morse).
 *
 * Plain browser script, no dependencies. Defines window.__KeepersTools:
 *   mount(container, host) -> { update(), destroy(), escape() -> bool, open(toolId) }
 *   tools                  -> [{ id, label, title }]   ids: scratchpad calculator whiteboard image clock calendar codes
 *   sketchBytes(sketch)    -> UTF-8 bytes of the pinned event body { type: 'board', op: 'sketch', x, y, sketch } as JSON
 *   simplify(points, eps)  -> Ramer–Douglas–Peucker on [[x, y], …]
 *   sketchSvg(sketch, baseSvg, { id }) -> a standalone '<svg…>' drawing of a sketch (the reference renderer)
 *   checkSketch(sketch)    -> [] or a list of problems
 *   MAX_BYTES              -> 14000
 *   _pure                  -> calculator, calendar, cipher, transform and sketch helpers (for the tests)
 * Loads in node too (module.exports), for: node keepers-tools.test.js
 *
 * host = {
 *   story, set, art, me: 'A' | 'B', name(), partnerName(),
 *   clock()    -> { time: 'HH:MM' | null, day, date: 'YYYY-MM-DD' | null, label } | null
 *   calendar() -> { today: 'YYYY-MM-DD' | null, marks: [{ date, label }] } | null
 *   images()   -> [{ id, label, group, base, svg }]
 *   pin(sketch) -> false if refused (the host sends the board event and positions it)
 *   store: { get(k), set(k, v) }   strings, per game and player
 *   sfx(name), toast(msg)
 * }
 * Every host member is optional; the panel degrades to quiet empty states.
 * Store keys used: tool, pad, calc, wb, img, codes.
 *
 * The sketch that pin() receives (also what the board renders):
 *   { v: 1, w, h, title, base: null | { t, id }, tf: { rot, fx, fy, inv, gray },
 *     strokes: [{ c, w, o, d }], texts: [{ x, y, s, c, t }], bg: '#rrggbb' | null }
 * Rendering contract (sketchSvg does exactly this):
 *   1. bg: a w×h rect filled with bg, if any.
 *   2. base: <g transform="rotate(rot cx cy) translate(cx cy) scale(fx?-1:1 fy?-1:1) translate(-cx -cy)" filter="…">
 *              <rect width=w height=h fill="#fff"/><image width=w height=h preserveAspectRatio="xMidYMid meet" href="data:…"/></g>
 *      (cx, cy = w/2, h/2): the base is a white photo filling the viewBox, flipped and then turned clockwise
 *      about the center; inv and gray filter the photo, paper included (inverted = light lines on black).
 *      Image sketches also carry bg = '#000000' when inverted (else '#ffffff'), so a renderer that
 *      skips the white card still shows the same picture.
 *   3. strokes: fill none, round caps and joins, stroke c, stroke-width w, stroke-opacity o
 *      (a single-point stroke is a zero-length segment: the round cap draws the dot).
 *   4. texts: (x, y) is the left end of the baseline; font-size s, fill c, font-weight 600, sans-serif.
 */
(function () {
  'use strict';

  var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
  var NS = 'http://www.w3.org/2000/svg';
  var MAX_BYTES = 14000;
  var MAX_STROKES = 600, MAX_TEXTS = 60, MAX_D = 12000;   // the engine's limits (keepers-engine.js cleanSketch)
  var TOOLS = [
    { id: 'scratchpad', label: 'Pad', title: 'Scratchpad' },
    { id: 'calculator', label: 'Calc', title: 'Calculator' },
    { id: 'whiteboard', label: 'Draw', title: 'Whiteboard' },
    { id: 'image', label: 'Image', title: 'Image editor' },
    { id: 'clock', label: 'Clock', title: 'Clock' },
    { id: 'calendar', label: 'Dates', title: 'Calendar' },
    { id: 'codes', label: 'Codes', title: 'Codes' },
    { id: 'kit', label: 'Kit', title: 'What you carry lets you do' }
  ];
  // What a carried thing lets you do, and how it is done: a verb that wants a thing to do it to, or a plain command.
  var KIT = [
    ['measure', 'Measure', 'measure', 1], ['weigh', 'Weigh', 'weigh', 1], ['magnify', 'Look closely', 'examine', 1], ['far', 'Look far off', 'examine', 1],
    ['light', 'Strike a light', 'light', 1], ['cut', 'Cut', 'cut', 1], ['tie', 'Tie', 'tie', 1], ['dig', 'Dig', 'dig', 0],
    ['north', 'Find north', 'find north', 0], ['time', 'Tell the time', 'time', 0], ['warmth', 'Read the cold', 'weather', 0], ['dry', 'Keep dry', 'weather', 0]
  ];
  var ALIAS = { notes: 'scratchpad', pad: 'scratchpad', scratch: 'scratchpad', calc: 'calculator', board: 'whiteboard', draw: 'whiteboard',
    images: 'image', photo: 'image', editor: 'image', time: 'clock', cal: 'calendar', cipher: 'codes', morse: 'codes', caesar: 'codes' };

  /* ------------------------------------------------------------------ */
  /* Small pure utilities                                                 */
  /* ------------------------------------------------------------------ */

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // round to 0 or 1 decimals, never "-0"
  function rnd(n, dec) {
    var f = dec ? 10 : 1, v = Math.round(n * f) / f;
    return v === 0 ? 0 : v;
  }
  function hexColor(c, d) {
    c = String(c == null ? '' : c).toLowerCase();
    return /^#[0-9a-f]{6}$/.test(c) ? c : d;
  }
  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  // cut to n UTF-16 units without leaving half a surrogate pair
  function cutRaw(s, n) {
    if (s.length <= n) return s;
    s = s.slice(0, n);
    var c = s.charCodeAt(s.length - 1);
    return (c >= 0xd800 && c <= 0xdbff) ? s.slice(0, -1) : s;
  }
  function cut(s, n) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? cutRaw(s, n - 1).replace(/\s+$/, '') + '…' : s;
  }
  function cleanText(s, n) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
    return cutRaw(s, n || 120).replace(/\s+$/, '');
  }
  function capFirst(s) { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function clone(o) { return o == null ? null : JSON.parse(JSON.stringify(o)); }

  /* ------------------------------------------------------------------ */
  /* Sketches                                                             */
  /* ------------------------------------------------------------------ */

  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = 0;
    if (l2 > 0) { t = ((px - ax) * dx + (py - ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; }
    var ex = ax + t * dx - px, ey = ay + t * dy - py;
    return Math.sqrt(ex * ex + ey * ey);
  }
  // Ramer–Douglas–Peucker, iterative (long strokes never blow the stack). points: [[x, y], …]
  function simplify(pts, eps) {
    pts = pts || [];
    if (pts.length < 3 || !(eps > 0)) return pts.slice();
    var n = pts.length, keep = [], stack = [0, n - 1], i;
    keep[0] = keep[n - 1] = true;
    while (stack.length) {
      var b = stack.pop(), a = stack.pop(), dmax = 0, idx = -1;
      for (i = a + 1; i < b; i++) {
        var d = segDist(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]);
        if (d > dmax) { dmax = d; idx = i; }
      }
      if (idx > 0 && dmax > eps) { keep[idx] = true; stack.push(a, idx, idx, b); }
    }
    var out = [];
    for (i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
    return out;
  }
  function pairs(flat) {
    var out = [];
    for (var i = 0; i + 1 < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
    return out;
  }
  // 'M x yLx yLx y' (absolute, explicit L). A single point becomes a zero-length segment (a dot).
  function pathD(pts, dec) {
    var d = '', last = '', cnt = 0;
    for (var i = 0; i < pts.length; i++) {
      var s = rnd(pts[i][0], dec) + ' ' + rnd(pts[i][1], dec);
      if (s === last) continue;
      d += (cnt ? 'L' : 'M') + s; last = s; cnt++;
    }
    if (cnt === 1) d += 'L' + last;
    return d;
  }
  // on-screen path of the raw points: straight segments, like what gets pinned (pointer input is dense)
  function lineD(flat) {
    var n = flat.length >> 1, d = '', i;
    if (!n) return '';
    for (i = 0; i < n; i++) d += (i ? 'L' : 'M') + flat[2 * i] + ' ' + flat[2 * i + 1];
    return n === 1 ? d + 'L' + flat[0] + ' ' + flat[1] : d;
  }

  var TF0 = { rot: 0, fx: false, fy: false, inv: false, gray: false };
  function normTf(tf) {
    tf = tf || {};
    var r = Math.round((+tf.rot || 0) / 90) * 90;
    r = ((r % 360) + 360) % 360;
    return { rot: r, fx: !!tf.fx, fy: !!tf.fy, inv: !!tf.inv, gray: !!tf.gray };
  }
  // the dihedral group of the square, as integer 2×2 matrices [a, b, c, d]: x' = a x + b y, y' = c x + d y (y down)
  var ROT_M = { 0: [1, 0, 0, 1], 90: [0, -1, 1, 0], 180: [-1, 0, 0, -1], 270: [0, 1, -1, 0] };
  function mmul(a, b) { return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]]; }
  function tfMat(tf) { return mmul(ROT_M[tf.rot], [tf.fx ? -1 : 1, 0, 0, tf.fy ? -1 : 1]); }
  function tfFromMat(m, keep) {
    var fx = m[0] * m[3] - m[1] * m[2] < 0, r = fx ? mmul(m, [-1, 0, 0, 1]) : m, rot = 0;
    [0, 90, 180, 270].forEach(function (k) { var q = ROT_M[k]; if (q[0] === r[0] && q[1] === r[1] && q[2] === r[2] && q[3] === r[3]) rot = k; });
    return { rot: rot, fx: fx, fy: false, inv: !!(keep && keep.inv), gray: !!(keep && keep.gray) };
  }
  // ops act on what the player sees: 'rot' turns 90° clockwise, 'fx' mirrors left-right, 'fy' upside-down
  function tfApply(tf, op) {
    tf = normTf(tf);
    if (op === 'inv' || op === 'gray') { var o = normTf(tf); o[op] = !o[op]; return o; }
    if (op === 'reset') return normTf(TF0);
    var pre = op === 'rot' ? ROT_M[90] : op === 'fx' ? [-1, 0, 0, 1] : op === 'fy' ? [1, 0, 0, -1] : [1, 0, 0, 1];
    return tfFromMat(mmul(pre, tfMat(tf)), tf);
  }
  function tfCss(tf) { return 'rotate(' + tf.rot + 'deg) scale(' + (tf.fx ? -1 : 1) + ',' + (tf.fy ? -1 : 1) + ')'; }
  function tfTransform(tf, w, h) {
    tf = normTf(tf);
    if (!tf.rot && !tf.fx && !tf.fy) return '';
    var cx = w / 2, cy = h / 2;
    return 'rotate(' + tf.rot + ' ' + cx + ' ' + cy + ') translate(' + cx + ' ' + cy + ') scale(' + (tf.fx ? -1 : 1) + ' ' + (tf.fy ? -1 : 1) + ') translate(' + (-cx) + ' ' + (-cy) + ')';
  }

  // simplification ladder: tolerance in viewBox units, from faithful to rough
  var LEVELS = [0.4, 0.7, 1.1, 1.7, 2.6, 4, 6, 9];
  function sketchFrom(doc, meta, eps) {
    var W = clamp(Math.round(meta.w || 480), 64, 1200), H = clamp(Math.round(meta.h || 480), 64, 1200);
    var strokes = [], texts = [];
    (doc.strokes || []).forEach(function (s) {
      var p = s.p || [], pts = [];
      for (var i = 0; i + 1 < p.length; i += 2) if (isNum(p[i]) && isNum(p[i + 1])) pts.push([clamp(p[i], 0, W), clamp(p[i + 1], 0, H)]);
      if (!pts.length) return;
      strokes.push({ c: hexColor(s.c, '#1f2a27'), w: clamp(rnd(+s.w || 3, 1), 1, 40), o: clamp(Math.round((isNum(s.o) ? s.o : 1) * 100) / 100, 0.1, 1), d: pathD(simplify(pts, eps), 0) });
    });
    (doc.texts || []).forEach(function (t) {
      var s = cleanText(t.t);
      if (!s || !isNum(t.x) || !isNum(t.y)) return;
      texts.push({ x: rnd(clamp(t.x, 0, W), 0), y: rnd(clamp(t.y, 0, H), 0), s: clamp(Math.round(t.s || 16), 8, 96), c: hexColor(t.c, '#1f2a27'), t: s });
    });
    return {
      v: 1, w: W, h: H, title: cut(meta.title || 'Sketch', 60) || 'Sketch', base: meta.base ? clone(meta.base) : null,
      tf: normTf(doc.tf), strokes: strokes, texts: texts, bg: meta.bg ? hexColor(meta.bg, null) : null
    };
  }
  function sketchBytes(sk) {
    return utf8Len(JSON.stringify({ type: 'board', op: 'sketch', x: -99999.99, y: -99999.99, sketch: sk }));
  }
  // the most faithful version that fits, or { ok: false, why: 'strokes' | 'texts' | 'bytes' }
  function fitSketch(doc, meta, max) {
    max = max || MAX_BYTES;
    var sk = null, bytes = 0;
    if ((doc.strokes || []).length > MAX_STROKES) return { ok: false, why: 'strokes', sketch: null, bytes: 0, level: -1 };
    if ((doc.texts || []).length > MAX_TEXTS) return { ok: false, why: 'texts', sketch: null, bytes: 0, level: -1 };
    for (var i = 0; i < LEVELS.length; i++) {
      sk = sketchFrom(doc, meta, LEVELS[i]); bytes = sketchBytes(sk);
      var long = sk.strokes.some(function (s) { return s.d.length > MAX_D; });
      if (bytes <= max && !long) return { ok: true, sketch: sk, bytes: bytes, level: i };
    }
    return { ok: false, why: 'bytes', sketch: null, bytes: bytes, level: -1 };
  }
  var BASE_T = { item: 1, clue: 1, npc: 1, pz: 1 };
  function checkSketch(sk) {
    var bad = [];
    function no(m) { bad.push(m); }
    if (!sk || typeof sk !== 'object') return ['not an object'];
    if (sk.v !== 1) no('v');
    if (!isNum(sk.w) || sk.w < 64 || sk.w > 1200 || !isNum(sk.h) || sk.h < 64 || sk.h > 1200) no('size');
    if (typeof sk.title !== 'string' || sk.title.length > 60) no('title');
    if (sk.base !== null && !(sk.base && BASE_T[sk.base.t] && typeof sk.base.id === 'string' && sk.base.id)) no('base');
    var tf = sk.tf;
    if (!tf || [0, 90, 180, 270].indexOf(tf.rot) < 0 || typeof tf.fx !== 'boolean' || typeof tf.fy !== 'boolean' || typeof tf.inv !== 'boolean' || typeof tf.gray !== 'boolean') no('tf');
    if (!Array.isArray(sk.strokes)) no('strokes');
    else sk.strokes.forEach(function (s, i) {
      if (!/^#[0-9a-f]{6}$/.test(s.c)) no('stroke ' + i + ' color');
      if (!isNum(s.w) || s.w < 1 || s.w > 40) no('stroke ' + i + ' width');
      if (!isNum(s.o) || s.o < 0.1 || s.o > 1) no('stroke ' + i + ' opacity');
      if (typeof s.d !== 'string' || !/^M[MLQCZ0-9., -]*$/.test(s.d) || /\d\.\d\d/.test(s.d) || s.d.length > MAX_D) no('stroke ' + i + ' path');
    });
    if (Array.isArray(sk.strokes) && sk.strokes.length > MAX_STROKES) no('too many strokes');
    if (Array.isArray(sk.texts) && sk.texts.length > MAX_TEXTS) no('too many texts');
    if (!Array.isArray(sk.texts)) no('texts');
    else sk.texts.forEach(function (t, i) {
      if (!isNum(t.x) || !isNum(t.y)) no('text ' + i + ' position');
      if (!isNum(t.s) || t.s < 8 || t.s > 96) no('text ' + i + ' size');
      if (!/^#[0-9a-f]{6}$/.test(t.c)) no('text ' + i + ' color');
      if (typeof t.t !== 'string' || !t.t || t.t.length > 120) no('text ' + i + ' text');
    });
    if (sk.bg !== null && !/^#[0-9a-f]{6}$/.test(sk.bg)) no('bg');
    if (sketchBytes(sk) > MAX_BYTES) no('too big');
    return bad;
  }
  function withNs(svg) {
    svg = String(svg || '');
    var m = /<svg\b[^>]*>/i.exec(svg);
    if (m && !/\sxmlns\s*=/.test(m[0])) svg = svg.replace(/<svg\b/i, '<svg xmlns="' + NS + '"');
    return svg;
  }
  function svgUri(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(withNs(svg)); }
  // the reference renderer of the contract above; text and colors are re-checked, so a sketch from the wire is safe to inline
  function sketchSvg(sk, baseSvg, opts) {
    opts = opts || {};
    var w = clamp(+sk.w || 480, 64, 1200), h = clamp(+sk.h || 480, 64, 1200), id = String(opts.id || 'kpt').replace(/[^\w-]/g, '') || 'kpt';
    var tf = normTf(sk.tf), out = '<svg xmlns="' + NS + '" viewBox="0 0 ' + w + ' ' + h + '"' + (opts.size ? ' width="' + opts.size + '"' : '') + '>';
    if (sk.bg && /^#[0-9a-f]{6}$/.test(sk.bg)) out += '<rect width="' + w + '" height="' + h + '" fill="' + sk.bg + '"/>';
    if (sk.base && baseSvg) {
      var f = '';
      if (tf.inv || tf.gray) {
        out += '<defs><filter id="' + id + '-f" color-interpolation-filters="sRGB">' +
          (tf.gray ? '<feColorMatrix type="saturate" values="0"/>' : '') +
          (tf.inv ? '<feComponentTransfer><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer>' : '') +
          '</filter></defs>';
        f = ' filter="url(#' + id + '-f)"';
      }
      var t = tfTransform(tf, w, h);
      out += '<g' + (t ? ' transform="' + t + '"' : '') + f + '><rect width="' + w + '" height="' + h + '" fill="#fff"/>' +
        '<image width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid meet" href="' + esc(svgUri(baseSvg)) + '"/></g>';
    }
    out += '<g fill="none" stroke-linecap="round" stroke-linejoin="round">';
    (sk.strokes || []).forEach(function (s) {
      if (!/^#[0-9a-f]{6}$/.test(s.c) || typeof s.d !== 'string' || !/^M[MLQCZ0-9., -]*$/.test(s.d)) return;
      out += '<path d="' + s.d + '" stroke="' + s.c + '" stroke-width="' + clamp(+s.w || 1, 1, 40) + '"' + (+s.o < 1 ? ' stroke-opacity="' + clamp(+s.o || 1, 0.1, 1) + '"' : '') + '/>';
    });
    out += '</g><g font-family="Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-weight="600">';
    (sk.texts || []).forEach(function (t) {
      if (!isNum(t.x) || !isNum(t.y) || !/^#[0-9a-f]{6}$/.test(t.c)) return;
      out += '<text x="' + t.x + '" y="' + t.y + '" font-size="' + clamp(+t.s || 16, 8, 96) + '" fill="' + t.c + '">' + esc(cleanText(t.t)) + '</text>';
    });
    return out + '</g></svg>';
  }
  // a stored drawing (strokes with raw points) back into a safe in-memory doc
  function normDoc(d, W, H) {
    d = d || {};
    var strokes = [], texts = [];
    (Array.isArray(d.strokes) ? d.strokes : []).forEach(function (s) {
      if (!s || !Array.isArray(s.p) || s.p.length < 2) return;
      var p = [];
      for (var i = 0; i + 1 < s.p.length && p.length < 16000; i += 2) if (isNum(s.p[i]) && isNum(s.p[i + 1])) p.push(rnd(clamp(s.p[i], 0, W), 1), rnd(clamp(s.p[i + 1], 0, H), 1));
      if (p.length) strokes.push({ c: hexColor(s.c, '#1f2a27'), w: clamp(+s.w || 3, 1, 40), o: clamp(isNum(s.o) ? s.o : 1, 0.1, 1), p: p });
    });
    (Array.isArray(d.texts) ? d.texts : []).forEach(function (t) {
      var s = t && cleanText(t.t);
      if (s && isNum(t.x) && isNum(t.y)) texts.push({ x: t.x, y: t.y, s: clamp(+t.s || 16, 8, 96), c: hexColor(t.c, '#1f2a27'), t: s });
    });
    return { strokes: strokes, texts: texts, tf: normTf(d.tf) };
  }
  // compact copy for local storage (lightly simplified points)
  function packDoc(doc) {
    return {
      strokes: doc.strokes.map(function (s) {
        var p = [];
        simplify(pairs(s.p), 0.25).forEach(function (q) { p.push(rnd(q[0], 1), rnd(q[1], 1)); });
        return { c: s.c, w: s.w, o: s.o, p: p };
      }),
      texts: doc.texts, tf: doc.tf
    };
  }

  /* ------------------------------------------------------------------ */
  /* Calculator (no eval: a token list with × ÷ before + −)              */
  /* ------------------------------------------------------------------ */

  var OPS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  function calcNew() { return { toks: [], entry: '0', fresh: false, expr: '', err: '', rec: null }; }
  function calcCopy(s) { return { toks: (s.toks || []).slice(), entry: s.entry == null ? '0' : String(s.entry), fresh: !!s.fresh, expr: s.expr || '', err: s.err || '', rec: null }; }
  function tidy(v) { return v === 0 ? 0 : parseFloat(v.toPrecision(12)); }
  function calcFmt(v) {
    v = tidy(v);
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e15 || a < 1e-6)) return v.toExponential(6).replace(/\.?0+e/, 'e').replace('e+', 'e');
    return String(v);
  }
  function calcNum(e) { var v = parseFloat(e); return isFinite(v) && v !== 0 ? v : 0; }
  function calcEval(toks) {
    if (!toks.length) return 0;
    var out = [toks[0]], i;
    for (i = 1; i + 1 < toks.length; i += 2) {
      var op = toks[i], b = toks[i + 1];
      if (op === '*') out[out.length - 1] *= b;
      else if (op === '/') { if (b === 0) return NaN; out[out.length - 1] /= b; }
      else out.push(op, b);
    }
    var v = out[0];
    for (i = 1; i + 1 < out.length; i += 2) v = out[i] === '+' ? v + out[i + 1] : v - out[i + 1];
    return v;
  }
  function group(str) {
    str = String(str);
    if (/e/i.test(str)) return str;
    var m = /^(-?)(\d*)(\.?\d*)$/.exec(str);
    if (!m) return str;
    return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + m[3];
  }
  function calcExpr(toks) {
    return toks.map(function (t) { return typeof t === 'number' ? group(calcFmt(t)).replace(/^-/, '−') : OPS[t]; }).join(' ');
  }
  function lastOperand(s) { return s.toks.length >= 2 ? s.toks[s.toks.length - 2] : 0; }
  function calcKey(s0, k) {
    var s = calcCopy(s0 || calcNew());
    if (k === 'clear') return calcClearLabel(s) === 'C' ? (s.entry = '0', s) : calcNew();
    if (s.err) { s = calcNew(); if (!/^[0-9.]$/.test(k)) return s; }
    if (/^[0-9]$/.test(k)) {
      if (s.fresh) { s.entry = ''; s.fresh = false; if (!s.toks.length) s.expr = ''; }
      var e = s.entry;
      if (e === '' || e === '0') e = k;
      else if (e === '-0') e = '-' + k;
      else if (e.replace(/[^0-9]/g, '').length < 15 && !/e/.test(e)) e += k;
      s.entry = e;
      return s;
    }
    if (k === '.') {
      if (s.fresh) { s.entry = ''; s.fresh = false; if (!s.toks.length) s.expr = ''; }
      if (s.entry === '') s.entry = '0.';
      else if (s.entry.indexOf('.') < 0 && !/e/.test(s.entry)) s.entry += '.';
      return s;
    }
    if (OPS[k]) {
      s.expr = '';
      if (s.entry === '') { if (s.toks.length) s.toks[s.toks.length - 1] = k; else s.toks = [0, k]; return s; }
      s.toks.push(calcNum(s.entry), k);
      s.entry = ''; s.fresh = false;
      return s;
    }
    if (k === '=') {
      if (!s.toks.length) { s.entry = calcFmt(calcNum(s.entry)); s.fresh = true; return s; }
      var toks = s.toks.slice();
      if (s.entry === '') toks.pop(); else toks.push(calcNum(s.entry));
      var v = calcEval(toks), ex = calcExpr(toks);
      s.toks = []; s.expr = ex + ' =';
      if (!isFinite(v)) { s.err = isNaN(v) ? 'Can’t divide by zero' : 'Too big'; s.entry = '0'; s.fresh = true; return s; }
      s.entry = calcFmt(v); s.fresh = true;
      if (toks.length > 1) s.rec = { expr: ex, result: s.entry };
      return s;
    }
    if (k === '%') {
      var x = s.entry === '' ? lastOperand(s) : calcNum(s.entry), op = s.toks[s.toks.length - 1], nv;
      if (op === '+' || op === '-') nv = calcEval(s.toks.slice(0, -1)) * x / 100;
      else nv = x / 100;
      s.entry = calcFmt(nv); s.fresh = true;
      return s;
    }
    if (k === 'neg') {
      if (s.entry === '') { s.entry = '-0'; s.fresh = false; }
      else s.entry = s.entry.charAt(0) === '-' ? s.entry.slice(1) : '-' + s.entry;
      return s;
    }
    if (k === 'back') {
      if (s.fresh) { s.entry = '0'; s.fresh = false; if (!s.toks.length) s.expr = ''; return s; }
      if (s.entry === '' || ((s.entry === '0' || s.entry === '-0') && s.toks.length)) {
        if (s.entry !== '') { s.entry = ''; return s; }
        if (s.toks.length) { s.entry = calcFmt(lastOperand(s)); s.toks = s.toks.slice(0, -2); }
        return s;
      }
      s.entry = s.entry.slice(0, -1);
      if (s.entry === '' || s.entry === '-') s.entry = '0';
      return s;
    }
    return s;
  }
  function calcClearLabel(s) { return (s.entry !== '' && s.entry !== '0' && !s.fresh && !s.err) ? 'C' : 'AC'; }
  function calcShow(s) {
    var main = s.err ? 'Error' : group(s.entry !== '' ? s.entry : calcFmt(lastOperand(s)));
    return { main: main.replace(/^-/, '−'), sub: s.err ? s.err : (s.toks.length ? calcExpr(s.toks) : s.expr), clear: calcClearLabel(s), op: s.entry === '' && s.toks.length ? s.toks[s.toks.length - 1] : '' };
  }
  // put a number (from the tape) into the entry
  function calcUse(s0, value) {
    var s = calcCopy(s0 || calcNew()), v = parseFloat(String(value).replace(/,/g, '').replace('−', '-'));
    if (!isFinite(v)) return s;
    s.err = ''; s.entry = calcFmt(v); s.fresh = true;
    if (!s.toks.length) s.expr = '';
    return s;
  }

  /* ------------------------------------------------------------------ */
  /* Calendar and clock                                                   */
  /* ------------------------------------------------------------------ */

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysIn(y, m) { return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  // 0 = Sunday (Sakamoto, proleptic Gregorian)
  function weekday(y, m, d) {
    var t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    if (m < 3) y -= 1;
    return (((y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + t[m - 1] + d) % 7) + 7) % 7;
  }
  function parseYMD(s) {
    var m = /^\s*(\d{1,4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(s == null ? '' : s));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }
  function ymdKey(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function addMonths(y, m, k) { var i = y * 12 + (m - 1) + k; return { y: Math.floor(i / 12), m: ((i % 12) + 12) % 12 + 1 }; }
  // weeks of a month (Sunday first): [[null, null, 1, 2, …], …]
  function monthGrid(y, m) {
    var cells = [], first = weekday(y, m, 1), n = daysIn(y, m), i, weeks = [];
    for (i = 0; i < first; i++) cells.push(null);
    for (i = 1; i <= n; i++) cells.push(i);
    while (cells.length % 7) cells.push(null);
    for (i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }
  function fmtDate(ymd, opts) {
    var p = typeof ymd === 'string' ? parseYMD(ymd) : ymd;
    if (!p) return '';
    var s = MONTHS[p.m - 1] + ' ' + p.d + ', ' + p.y;
    return opts && opts.day === false ? s : DAYS[weekday(p.y, p.m, p.d)] + ', ' + s;
  }
  function parseHM(s) {
    var m = /^\s*(\d{1,2}):(\d{2})/.exec(String(s == null ? '' : s));
    if (!m) return null;
    var h = +m[1], mi = +m[2];
    return h > 23 || mi > 59 ? null : { h: h, m: mi };
  }
  function fmt12(t) { return (t.h % 12 || 12) + ':' + pad2(t.m) + ' ' + (t.h < 12 ? 'AM' : 'PM'); }
  function partOfDay(h) { return h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night'; }

  /* ------------------------------------------------------------------ */
  /* Codes                                                                */
  /* ------------------------------------------------------------------ */

  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function caesar(text, k) {
    k = ((Math.round(+k || 0) % 26) + 26) % 26;
    return String(text == null ? '' : text).replace(/[A-Za-z]/g, function (c) {
      var up = c <= 'Z', i = (c.toUpperCase().charCodeAt(0) - 65 + k) % 26, o = ABC.charAt(i);
      return up ? o : o.toLowerCase();
    });
  }
  function a1z26Encode(text) {
    return String(text == null ? '' : text).toUpperCase().split(/[^A-Z]+/).filter(Boolean).map(function (w) {
      return w.split('').map(function (c) { return c.charCodeAt(0) - 64; }).join('-');
    }).join(' ');
  }
  function a1z26Decode(text) {
    var s = String(text == null ? '' : text).trim(), words;
    if (/[-,.]/.test(s)) words = s.split(/\s*[\/|]\s*|\s+/);
    else if (/[\/|]/.test(s)) words = s.split(/\s*[\/|]\s*/);
    else words = [s];
    return words.map(function (w) {
      return (w.match(/\d+/g) || []).map(function (n) { n = +n; return n >= 1 && n <= 26 ? ABC.charAt(n - 1) : '?'; }).join('');
    }).filter(Boolean).join(' ');
  }
  var MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
    N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '&': '.-...', ':': '---...', '=': '-...-', '+': '.-.-.', '-': '-....-', '@': '.--.-.', '\'': '.----.'
  };
  var MORSE_REV = {};
  Object.keys(MORSE).forEach(function (k) { MORSE_REV[MORSE[k]] = k; });
  function isMorse(text) { return /^[\s.\-·•∙—–_−\/|]+$/.test(String(text || '')) && /[.\-·•∙—–_−]/.test(String(text || '')); }
  function morseEncode(text) {
    return String(text == null ? '' : text).toUpperCase().replace(/[‘’]/g, '\'').trim().split(/\s+/).map(function (w) {
      return w.split('').map(function (c) { return MORSE[c] || ''; }).filter(Boolean).join(' ');
    }).filter(Boolean).join(' / ');
  }
  function morseDecode(text) {
    var s = String(text == null ? '' : text).replace(/[·•∙]/g, '.').replace(/[—–_−]/g, '-');
    return s.trim().split(/\s*[\/|]\s*|\s{3,}/).map(function (w) {
      return w.trim().split(/\s+/).filter(Boolean).map(function (c) { return MORSE_REV[c] || '?'; }).join('');
    }).filter(Boolean).join(' ');
  }

  /* ------------------------------------------------------------------ */
  /* Icons (24 grid, 1.5 outline, currentColor)                           */
  /* ------------------------------------------------------------------ */

  function P(d, x) { return '<path d="' + d + '"' + (x || '') + '/>'; }
  function dots(list) { return list.map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="1" fill="currentColor" stroke="none"/>'; }).join(''); }
  var ICONS = {
    scratchpad: P('M6.5 3.5h8l3.5 3.5v13.5h-11.5z') + P('M14.5 3.5V7H18') + P('M9.2 11h5.6M9.2 14.2h5.6M9.2 17.4h3.4'),
    calculator: '<rect x="5.5" y="3" width="13" height="18" rx="2"/>' + P('M8.5 6.4h7v3h-7z') + dots([[9, 13.2], [12, 13.2], [15, 13.2], [9, 16.8], [12, 16.8], [15, 16.8]]),
    whiteboard: '<rect x="3.5" y="4" width="17" height="12" rx="1.5"/>' + P('M7 12.2c1.4-2.4 2.5-3.8 3.6-3.8 1.4 0 .9 3.4 2.4 3.4 1 0 1.8-1.3 3.4-3.2') + P('M9 16l-1.6 4.5M15 16l1.6 4.5'),
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/>' + P('M3.8 16.3l4.6-4.6 4 4 2.6-2.6 5.2 5') + '<circle cx="15.2" cy="9.2" r="1.7"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/>' + P('M12 7.4V12l3.2 2'),
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/>' + P('M4 10h16M8.5 3.5v4M15.5 3.5v4') + dots([[8.5, 13.8], [12, 13.8], [15.5, 13.8], [8.5, 17.2], [12, 17.2]]),
    codes: '<circle cx="8" cy="12" r="3.8"/>' + P('M11.8 12h8.7M17.6 12v3M20.5 12v2.4'),
    kit: P('M4 9.5h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z') + P('M9 9.5V7a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 7v2.5M4 13.5h16M10.5 13.5v2h3v-2'),
    lock: '<rect x="6" y="10.5" width="12" height="9" rx="1.8"/>' + P('M8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5'),
    pen: P('M4.5 19.5l.9-3.9L15.8 5.2a2.1 2.1 0 0 1 3 3L8.4 18.6z') + P('M13.8 7.2l3 3'),
    marker: P('M15 3.8l5.2 5.2-7.4 7.4-5.2-5.2z') + P('M7.6 11.2L5 16.8l2.2 2.2 5.6-2.6') + P('M3.6 20.4h6.4', ' stroke-width="2.2"'),
    text: P('M5 7V5h14v2M12 5v14M9.2 19h5.6'),
    eraser: P('M8.5 19.5h11') + P('M4.9 14.7l8.4-8.4a2 2 0 0 1 2.8 0l3 3a2 2 0 0 1 0 2.8l-6.7 6.7a3.6 3.6 0 0 1-5.1 0l-2.4-2.4a1.2 1.2 0 0 1 0-1.7z') + P('M9.3 10.3l5.4 5.4'),
    pan: P('M12 3.5v17M3.5 12h17M9.6 5.9L12 3.5l2.4 2.4M9.6 18.1l2.4 2.4 2.4-2.4M5.9 9.6L3.5 12l2.4 2.4M18.1 9.6l2.4 2.4-2.4 2.4'),
    undo: P('M9 6.5L4.8 10.7 9 14.9') + P('M4.8 10.7h9.7a4.7 4.7 0 0 1 0 9.4H12'),
    redo: P('M15 6.5l4.2 4.2-4.2 4.2') + P('M19.2 10.7H9.5a4.7 4.7 0 0 0 0 9.4H12'),
    trash: P('M4 6.6h16M9.6 6.6v-2c0-.6.4-1 1-1h2.8c.6 0 1 .4 1 1v2M6 6.6l1 12.8c.1.6.6 1 1.2 1h7.6c.6 0 1.1-.4 1.2-1l1-12.8M10 10.6v5.8M14 10.6v5.8'),
    pin: P('M9 3.6h6M10 3.6v5.6l-3 4h10l-3-4V3.6') + P('M12 13.2v7.4'),
    rotate: P('M19.4 12a7.4 7.4 0 1 1-2.2-5.3') + P('M19.4 4.4v4.3h-4.3'),
    flipH: P('M12 3.5v17', ' stroke-dasharray="2 2.2"') + P('M9 7.5L4 16.5h5z') + P('M15 7.5l5 9h-5z', ' fill="currentColor" fill-opacity=".25"'),
    flipV: P('M3.5 12h17', ' stroke-dasharray="2 2.2"') + P('M7.5 9L16.5 4v5z') + P('M7.5 15l9 5v-5z', ' fill="currentColor" fill-opacity=".25"'),
    invert: '<circle cx="12" cy="12" r="8.5"/>' + P('M12 3.5a8.5 8.5 0 0 1 0 17z', ' fill="currentColor" stroke="none"'),
    gray: P('M12 3.6c3.4 4.1 5.6 7.2 5.6 10.1a5.6 5.6 0 0 1-11.2 0c0-2.9 2.2-6 5.6-10.1z') + P('M12 3.6c-3.4 4.1-5.6 7.2-5.6 10.1A5.6 5.6 0 0 0 12 19.3z', ' fill="currentColor" fill-opacity=".35" stroke="none"'),
    zoomIn: '<circle cx="10.5" cy="10.5" r="6.2"/>' + P('M15 15l5 5M8 10.5h5M10.5 8v5'),
    zoomOut: '<circle cx="10.5" cy="10.5" r="6.2"/>' + P('M15 15l5 5M8 10.5h5'),
    fit: P('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'),
    reset: P('M4.6 12a7.4 7.4 0 1 0 2.2-5.3') + P('M4.6 4.4v4.3h4.3'),
    back: P('M14.5 5.5L8 12l6.5 6.5'),
    next: P('M9.5 5.5L16 12l-6.5 6.5'),
    copy: '<rect x="8.6" y="8.6" width="11.8" height="11.8" rx="2"/>' + P('M15.4 8.6V5.4c0-1.1-.9-1.8-1.8-1.8H5.4c-1.1 0-1.8.7-1.8 1.8v8.2c0 .9.9 1.8 1.8 1.8h3.2'),
    check: P('M5 12.6l5 4.8 9-10.8'),
    close: P('M6.5 6.5l11 11M17.5 6.5l-11 11'),
    backspace: P('M9 5.5h10.5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9L3.5 12z') + P('M11.6 9.4l5.2 5.2M16.8 9.4l-5.2 5.2'),
    sun: '<circle cx="12" cy="12" r="3.6"/>' + P('M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6'),
    moon: P('M19 14.6A7.5 7.5 0 0 1 9.4 5a7.5 7.5 0 1 0 9.6 9.6z'),
    swap: P('M4.5 8.5h14l-3.4-3.4M19.5 15.5h-14l3.4 3.4')
  };
  function icon(name, size) {
    var s = size || 20;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  /* ------------------------------------------------------------------ */
  /* DOM                                                                  */
  /* ------------------------------------------------------------------ */

  var PEN = ['#1f2a27', '#d64545', '#2f6bd8', '#1f8a5b', '#e8912d', '#ffffff'];
  var PEN_NAMES = ['Ink', 'Red', 'Blue', 'Green', 'Orange', 'White'];
  var HL = ['#ffd83d', '#7ee08a', '#ff8fc0', '#7cc0ff', '#ffad5c'];
  var HL_NAMES = ['Yellow', 'Green', 'Pink', 'Blue', 'Orange'];
  var SIZES = { pen: [2, 4, 8], marker: [12, 20, 30], text: [16, 24, 36] };
  var SIZE_NAMES = ['Fine', 'Medium', 'Bold'];
  var HL_O = 0.4;
  var WB = { w: 600, h: 800, bg: '#fffdf8' };
  var IMG = 480;
  var LIVE = [];

  function h(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function ib(a, ic, label, cls) {
    return '<button type="button" class="kpt-ib' + (cls ? ' ' + cls : '') + '" data-a="' + a + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' + icon(ic, 20) + '</button>';
  }
  function btn(a, ic, label, cls) {
    return '<button type="button" class="kpt-btn' + (cls ? ' ' + cls : '') + '" data-a="' + a + '">' + (ic ? icon(ic, 16) : '') + '<span>' + esc(label) + '</span></button>';
  }
  function copyText(text, done) {
    function fallback() {
      var ta = h('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      done(ok);
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }

  function mount(container, host) {
    if (!HAS_DOM) throw new Error('__KeepersTools.mount needs a DOM');
    host = host || {};
    // instances whose DOM was thrown away (or that share this container) are retired
    LIVE.slice().forEach(function (x) { if (x.container === container || !x.root.isConnected) x.api.destroy(); });

    var alive = true, cur = null, views = {}, timers = {}, savers = {};
    var root = h('div', 'kpt');
    root.innerHTML = '<div class="kpt-sw" role="tablist" aria-label="Tools">' + TOOLS.map(function (t) {
      return '<button type="button" class="kpt-sw-b" role="tab" data-tool="' + t.id + '" title="' + esc(t.title) + '" aria-selected="false">' + icon(t.id, 20) + '<span>' + esc(t.label) + '</span></button>';
    }).join('') + '</div><div class="kpt-body"></div>';
    var body = root.querySelector('.kpt-body');
    container.appendChild(root);

    // ---- host access (every member optional, errors swallowed)
    function call(fn, a) { try { return typeof host[fn] === 'function' ? host[fn](a) : null; } catch (e) { return null; } }
    function sget(k) { try { var v = host.store && host.store.get(k); return v == null ? null : String(v); } catch (e) { return null; } }
    function sset(k, v) { try { if (host.store) host.store.set(k, v); } catch (e) { /* ignore */ } }
    function sjson(k) { var s = sget(k); if (!s) return null; try { return JSON.parse(s); } catch (e) { return null; } }
    function sfx(n) { call('sfx', n); }
    function toast(m) { call('toast', m); }
    function partner() { var n = call('partnerName'); return n ? String(n) : 'your partner'; }
    // debounced saves; flushed on destroy
    function later(k, fn, ms) {
      savers[k] = fn;
      clearTimeout(timers[k]);
      timers[k] = setTimeout(function () { delete timers[k]; var f = savers[k]; delete savers[k]; if (f) f(); }, ms || 500);
    }
    function flush() { Object.keys(savers).forEach(function (k) { clearTimeout(timers[k]); var f = savers[k]; delete savers[k]; delete timers[k]; try { f(); } catch (e) { /* ignore */ } }); }
    function visible() { return alive && root.isConnected && root.offsetParent !== null; }

    // ---- switching
    var MAKERS = { scratchpad: viewPad, calculator: viewCalc, whiteboard: viewBoard, image: viewImage, clock: viewClock, calendar: viewCal, codes: viewCodes, kit: viewKit };
    function show(id, quiet) {
      id = ALIAS[id] || id;
      if (!MAKERS[id]) id = 'scratchpad';
      if (cur === id && views[id]) return;
      if (cur && views[cur]) { views[cur].el.hidden = true; if (views[cur].hide) views[cur].hide(); }
      cur = id;
      if (!views[id]) { views[id] = MAKERS[id](); body.appendChild(views[id].el); }
      views[id].el.hidden = false;
      if (views[id].show) views[id].show();
      Array.prototype.forEach.call(root.querySelectorAll('.kpt-sw-b'), function (b) {
        var on = b.getAttribute('data-tool') === id;
        b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      sset('tool', id);
      if (!quiet) sfx('click');
    }
    root.querySelector('.kpt-sw').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tool]');
      if (b) show(b.getAttribute('data-tool'));
    });

    // ---- keyboard: the calculator takes keys while visible; drawing takes undo/redo
    function onKey(e) {
      if (!visible() || e.defaultPrevented) return;
      var t = e.target, inMine = root.contains(t), loose = t === document.body || t === document.documentElement || t === document;
      if (!inMine && !loose) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      var v = views[cur];
      if (v && v.key && v.key(e)) { e.preventDefault(); e.stopPropagation(); }
    }
    document.addEventListener('keydown', onKey, true);

    /* -------------------------------------------------------------- scratchpad */
    function viewPad() {
      var v = h('div', 'kpt-view kpt-padv');
      v.innerHTML = '<div class="kpt-bar"><div class="kpt-ttl"><span class="kpt-micro">Scratchpad</span><span class="kpt-hint">Private — ' + esc(partner()) + ' can’t see this</span></div><span class="kpt-sp"></span>' +
        btn('copy', 'copy', 'Copy', 'is-sm') + '</div>' +
        '<div class="kpt-pad-wrap"><textarea class="kpt-pad-in" spellcheck="false" maxlength="20000" aria-label="Scratchpad" placeholder="Jot down anything: codes, names, times, hunches…"></textarea></div>' +
        '<div class="kpt-foot"><span class="kpt-count"></span><span class="kpt-sp"></span><span class="kpt-saved"></span></div>';
      var ta = v.querySelector('textarea'), count = v.querySelector('.kpt-count'), saved = v.querySelector('.kpt-saved');
      ta.value = sget('pad') || '';
      function counts() {
        var s = ta.value, words = (s.match(/\S+/g) || []).length;
        count.textContent = s.length.toLocaleString('en-US') + (s.length === 1 ? ' character' : ' characters') + ' · ' + words + (words === 1 ? ' word' : ' words');
      }
      function save() { sset('pad', ta.value); saved.textContent = 'Saved'; }
      ta.addEventListener('input', function () { counts(); saved.textContent = 'Saving…'; later('pad', save, 450); });
      ta.addEventListener('blur', function () { if (savers.pad) flush(); });
      v.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a="copy"]');
        if (!b) return;
        if (!ta.value.trim()) { toast('Nothing to copy yet.'); return; }
        copyText(ta.value, function (ok) { toast(ok ? 'Copied your notes.' : 'Couldn’t copy. Select the text and copy it by hand.'); });
      });
      counts();
      return { el: v };
    }

    /* -------------------------------------------------------------- calculator */
    function viewCalc() {
      var saved = sjson('calc') || {}, st = calcCopy(saved.st || calcNew()), tape = Array.isArray(saved.tape) ? saved.tape.slice(-30) : [];
      var v = h('div', 'kpt-view kpt-calc');
      var KEYS = [
        ['clear', 'AC', 'is-fn'], ['neg', '±', 'is-fn'], ['%', '%', 'is-fn'], ['/', '÷', 'is-op'],
        ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×', 'is-op'],
        ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−', 'is-op'],
        ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'is-op'],
        ['back', '', 'is-fn'], ['0', '0'], ['.', '.'], ['=', '=', 'is-eq']
      ];
      var LABEL = { clear: 'Clear', neg: 'Change sign', '%': 'Percent', '/': 'Divide', '*': 'Multiply', '-': 'Subtract', '+': 'Add', back: 'Delete', '.': 'Decimal point', '=': 'Equals' };
      v.innerHTML = '<div class="kpt-tape"><div class="kpt-tape-head"><span class="kpt-micro">Tape</span><span class="kpt-sp"></span>' + ib('tapeclear', 'trash', 'Clear the tape', 'is-sm') + '</div><ol class="kpt-tape-list"></ol></div>' +
        '<div class="kpt-dock"><div class="kpt-disp" aria-live="polite"><div class="kpt-disp-sub"></div><div class="kpt-disp-main"></div></div>' +
        '<div class="kpt-keys">' + KEYS.map(function (k) {
          return '<button type="button" class="kpt-key ' + (k[2] || 'is-num') + '" data-k="' + k[0] + '"' + (LABEL[k[0]] ? ' aria-label="' + LABEL[k[0]] + '"' : '') + '>' + (k[0] === 'back' ? icon('backspace', 22) : k[1]) + '</button>';
        }).join('') + '</div></div>';
      var list = v.querySelector('.kpt-tape-list'), sub = v.querySelector('.kpt-disp-sub'), main = v.querySelector('.kpt-disp-main'), clr = v.querySelector('[data-k="clear"]');
      function save() { sset('calc', JSON.stringify({ tape: tape, st: { toks: st.toks, entry: st.entry, fresh: st.fresh, expr: st.expr } })); }
      function paintTape() {
        list.innerHTML = tape.length ? tape.map(function (r, i) {
          return '<li><button type="button" class="kpt-tape-row" data-i="' + i + '" title="Use ' + esc(r.result) + '"><span class="kpt-tape-e">' + esc(r.expr) + ' =</span><b>' + esc(group(r.result).replace(/^-/, '−')) + '</b></button></li>';
        }).join('') : '<li class="kpt-tape-empty">Your sums are listed here. Tap one to use its answer.</li>';
        list.parentNode.scrollTop = list.parentNode.scrollHeight;
        v.querySelector('[data-a="tapeclear"]').disabled = !tape.length;
      }
      function paint() {
        var d = calcShow(st);
        main.textContent = d.main;
        main.className = 'kpt-disp-main' + (d.main.length > 16 ? ' is-xs' : d.main.length > 11 ? ' is-sm' : '') + (st.err ? ' is-err' : '');
        sub.textContent = d.sub || ' ';
        clr.textContent = d.clear;
        Array.prototype.forEach.call(v.querySelectorAll('.kpt-key.is-op'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-k') === d.op); });
      }
      function press(k) {
        st = calcKey(st, k);
        if (st.rec) { tape.push(st.rec); if (tape.length > 30) tape.shift(); paintTape(); }
        paint();
        later('calc', save, 400);
      }
      v.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-k')) press(b.getAttribute('data-k'));
        else if (b.hasAttribute('data-i')) { var r = tape[+b.getAttribute('data-i')]; if (r) { st = calcUse(st, r.result); paint(); later('calc', save, 400); } }
        else if (b.getAttribute('data-a') === 'tapeclear') { tape = []; paintTape(); later('calc', save, 100); }
      });
      var KEYMAP = { Enter: '=', '=': '=', Backspace: 'back', Delete: 'clear', c: 'clear', C: 'clear', x: '*', X: '*', '*': '*', '/': '/', '+': '+', '-': '-', '%': '%', '.': '.', ',': '.' };
      function flash(k) {
        var b = v.querySelector('[data-k="' + (k === '.' ? '.' : k) + '"]');
        if (!b) return;
        b.classList.add('is-press');
        setTimeout(function () { b.classList.remove('is-press'); }, 120);
      }
      paintTape(); paint();
      return {
        el: v,
        key: function (e) {
          if (e.ctrlKey || e.metaKey || e.altKey) return false;
          var k = /^[0-9]$/.test(e.key) ? e.key : KEYMAP[e.key];
          if (!k) return false;
          press(k); flash(k);
          return true;
        },
        show: function () { list.parentNode.scrollTop = list.parentNode.scrollHeight; }
      };
    }

    /* -------------------------------------------------------------- drawing pad (whiteboard + image editor) */
    function Pad(o) {
      var W = o.w, H = o.h, zoomable = !!o.zoom, k = W / 480;
      var sizes = {
        pen: SIZES.pen.map(function (x) { return rnd(x * k, 1); }),
        marker: SIZES.marker.map(function (x) { return rnd(x * k, 1); }),
        text: SIZES.text.map(function (x) { return Math.round(x * k); })
      };
      var pens = o.white ? PEN : PEN.slice(0, 5);
      var st = { tool: 'pen', pen: 0, hl: 0, size: { pen: 1, marker: 1, text: 1 } };
      var view = { z: 1, x: 0, y: 0, s: 1, f: 1 };
      var doc = { strokes: [], texts: [], tf: normTf(TF0) }, undo = [], redo = [];
      var tools = [['pen', 'Pen'], ['marker', 'Highlighter'], ['text', 'Text'], ['eraser', 'Eraser']];
      if (zoomable) tools.push(['pan', 'Move and zoom']);
      var wrap = h('div', 'kpt-drawer');
      wrap.innerHTML = '<div class="kpt-dtools">' +
        '<div class="kpt-drow"><div class="kpt-grp kpt-tgrp" role="radiogroup" aria-label="Drawing tool">' + tools.map(function (t) {
          return '<button type="button" class="kpt-tool" role="radio" data-t="' + t[0] + '" title="' + t[1] + '" aria-label="' + t[1] + '">' + icon(t[0], 20) + '</button>';
        }).join('') + '</div><span class="kpt-sp"></span>' + ib('undo', 'undo', 'Undo') + ib('redo', 'redo', 'Redo') + ib('clear', 'trash', 'Clear the drawing') + '</div>' +
        '<div class="kpt-drow"><div class="kpt-grp kpt-pal" role="radiogroup" aria-label="Color"></div><span class="kpt-sep"></span><div class="kpt-grp kpt-sizes" role="radiogroup" aria-label="Size"></div></div></div>' +
        '<div class="kpt-stagew"><div class="kpt-stage" tabindex="-1" data-tool="pen"><div class="kpt-sheet">' +
        (o.photo ? '<div class="kpt-photo"><img alt="" draggable="false"></div>' : '') +
        '<svg class="kpt-ink" xmlns="' + NS + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<g class="kpt-gs" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>' +
        '<g class="kpt-gt" font-family="Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-weight="600"></g>' +
        '<path class="kpt-live" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g class="kpt-gp" font-family="Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-weight="600"></g></svg></div></div>' +
        '<div class="kpt-tbar" hidden><input type="text" maxlength="120" enterkeyhint="done" autocomplete="off" aria-label="Label text" placeholder="Type a label">' +
        ib('tok', 'check', 'Add the label', 'is-ok') + ib('tno', 'close', 'Cancel') + '</div>' +
        '<span class="kpt-zoomtag" hidden></span></div>';
      var $ = function (s) { return wrap.querySelector(s); };
      var stage = $('.kpt-stage'), sheet = $('.kpt-sheet'), photo = $('.kpt-photo'), img = photo ? photo.querySelector('img') : null;
      var gS = $('.kpt-gs'), gT = $('.kpt-gt'), gP = $('.kpt-gp'), live = $('.kpt-live'), tbar = $('.kpt-tbar'), tin = tbar.querySelector('input'), ztag = $('.kpt-zoomtag');
      sheet.style.background = o.bg || '#fff';

      function color() { return st.tool === 'marker' ? HL[st.hl] : pens[st.pen]; }
      function size() { var t = st.tool === 'marker' ? 'marker' : st.tool === 'text' ? 'text' : 'pen'; return sizes[t][st.size[t]]; }
      function paintTools() {
        Array.prototype.forEach.call(wrap.querySelectorAll('.kpt-tool'), function (b) {
          var on = b.getAttribute('data-t') === st.tool;
          b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        stage.setAttribute('data-tool', st.tool);
        var hl = st.tool === 'marker', cols = hl ? HL : pens, names = hl ? HL_NAMES : PEN_NAMES, sel = hl ? st.hl : st.pen;
        var off = st.tool === 'eraser' || st.tool === 'pan';
        $('.kpt-pal').innerHTML = cols.map(function (c, i) {
          return '<button type="button" class="kpt-swatch' + (i === sel ? ' is-on' : '') + (c === '#ffffff' ? ' is-white' : '') + '" data-c="' + i + '" role="radio" aria-checked="' + (i === sel) + '" title="' + names[i] + '" aria-label="' + names[i] + '"' + (off ? ' disabled' : '') + '><i style="background:' + c + (hl ? ';opacity:.75' : '') + '"></i></button>';
        }).join('');
        var kind = hl ? 'marker' : st.tool === 'text' ? 'text' : 'pen';
        $('.kpt-sizes').innerHTML = [0, 1, 2].map(function (i) {
          var dot = kind === 'text' ? '<b style="font-size:' + [11, 14, 18][i] + 'px">A</b>' : '<i style="width:' + [4, 7, 11][i] + 'px;height:' + [4, 7, 11][i] + 'px"></i>';
          return '<button type="button" class="kpt-size' + (i === st.size[kind] ? ' is-on' : '') + '" data-s="' + i + '" role="radio" aria-checked="' + (i === st.size[kind]) + '" title="' + SIZE_NAMES[i] + '" aria-label="' + SIZE_NAMES[i] + '"' + (off ? ' disabled' : '') + '>' + dot + '</button>';
        }).join('');
      }
      function updBtns() {
        $('[data-a="undo"]').disabled = !undo.length;
        $('[data-a="redo"]').disabled = !redo.length;
        $('[data-a="clear"]').disabled = !doc.strokes.length && !doc.texts.length;
      }
      function paint() {
        gS.innerHTML = doc.strokes.map(function (s) {
          return '<path d="' + lineD(s.p) + '" stroke="' + s.c + '" stroke-width="' + s.w + '"' + (s.o < 1 ? ' stroke-opacity="' + s.o + '"' : '') + '/>';
        }).join('');
        gT.innerHTML = doc.texts.map(function (t, i) {
          return '<text x="' + t.x + '" y="' + t.y + '" font-size="' + t.s + '" fill="' + t.c + '" data-i="' + i + '"' + (tb.open && tb.idx === i ? ' opacity="0"' : '') + '>' + esc(t.t) + '</text>';
        }).join('');
      }
      function applyTf() {
        if (!photo) return;
        var tf = doc.tf, f = (tf.inv ? 'invert(1) ' : '') + (tf.gray ? 'grayscale(1)' : '');
        photo.style.transform = tfCss(tf);
        photo.style.filter = f || 'none';
      }
      function snap() { return { strokes: doc.strokes, texts: doc.texts, tf: doc.tf }; }
      function pushUndo() { undo.push(snap()); if (undo.length > 150) undo.shift(); redo = []; }
      function changed() { updBtns(); if (o.onChange) o.onChange(doc); }
      function restore(sn) { doc = { strokes: sn.strokes, texts: sn.texts, tf: sn.tf }; paint(); applyTf(); changed(); }
      function doUndo() { closeText(); if (!undo.length) return; redo.push(snap()); restore(undo.pop()); }
      function doRedo() { closeText(); if (!redo.length) return; undo.push(snap()); restore(redo.pop()); }
      function doClear() {
        closeText();
        if (!doc.strokes.length && !doc.texts.length) return;
        pushUndo();
        doc = { strokes: [], texts: [], tf: doc.tf };
        paint(); changed();
        toast('Cleared. Undo brings it back.');
      }

      // ---- layout, zoom and pan
      function layout() {
        var cw = stage.clientWidth, ch = stage.clientHeight;
        if (!cw || !ch) return;
        var m = 12, f = Math.min((cw - 2 * m) / W, (ch - 2 * m) / H);
        if (!(f > 0)) return;
        var s = f * view.z, sw = W * s, sh = H * s;
        var mx = sw > cw ? (sw - cw) / 2 + 48 : 0, my = sh > ch ? (sh - ch) / 2 + 48 : 0;
        view.x = clamp(view.x, -mx, mx); view.y = clamp(view.y, -my, my);
        view.f = f; view.s = s;
        view.left = (cw - sw) / 2 + view.x; view.top = (ch - sh) / 2 + view.y;
        sheet.style.width = sw + 'px'; sheet.style.height = sh + 'px';
        sheet.style.transform = 'translate(' + view.left + 'px,' + view.top + 'px)';
        if (zoomable) {
          ztag.hidden = view.z < 1.01;
          ztag.textContent = Math.round(view.z * 100) + '%';
        }
        if (tb.open) preview();
      }
      function zoomAt(sx, sy, nz) {
        if (!zoomable) return;
        nz = clamp(nz, 1, 8);
        var cw = stage.clientWidth, ch = stage.clientHeight, s0 = view.s, s1 = view.f * nz;
        var u = (sx - view.left) / s0, w = (sy - view.top) / s0;
        view.z = nz;
        view.x = sx - u * s1 - (cw - W * s1) / 2;
        view.y = sy - w * s1 - (ch - H * s1) / 2;
        layout();
      }
      function zoomBy(f) { zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, view.z * f); }
      function fit() { view.z = 1; view.x = 0; view.y = 0; layout(); }
      var ro = null;
      if (window.ResizeObserver) { ro = new ResizeObserver(function () { layout(); }); ro.observe(stage); }
      else window.addEventListener('resize', layout);

      // ---- pointers
      var ptrs = {}, act = null;
      function local(e) { var r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
      function toVB(e) {
        var r = sheet.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
      }
      function count() { return Object.keys(ptrs).length; }
      function twoFinger() {
        var ids = Object.keys(ptrs), a = ptrs[ids[0]], b = ptrs[ids[1]];
        return { d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      }
      function cancelStroke() { if (act && act.t === 'draw') { live.setAttribute('d', ''); } act = null; }
      stage.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0 && !(zoomable && e.button === 1)) return;
        e.preventDefault();
        if (e.pointerType === 'mouse') { try { stage.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }
        try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
        ptrs[e.pointerId] = local(e);
        if (count() >= 2) {
          if (act && act.t === 'draw') cancelStroke();
          if (act && act.t === 'erase' && act.did) changed();
          var tf = twoFinger();
          act = zoomable ? { t: 'pinch', d0: tf.d, m0: tf.m, z0: view.z, x0: view.x, y0: view.y } : { t: 'none' };
          return;
        }
        if (tb.open && st.tool !== 'text') commitText();
        var pan = zoomable && (st.tool === 'pan' || e.button === 1);
        if (pan) { act = { t: 'pan', p0: local(e), x0: view.x, y0: view.y }; stage.classList.add('is-grab'); return; }
        var pt = toVB(e);
        if (st.tool === 'text') { act = { t: 'tap', p0: local(e), pt: pt }; return; }
        if (st.tool === 'eraser') { act = { t: 'erase', did: false, last: pt }; eraseAt(pt); return; }
        var c = color(), w = size();
        act = { t: 'draw', s: { c: c, w: w, o: st.tool === 'marker' ? HL_O : 1, p: [rnd(pt[0], 1), rnd(pt[1], 1)] } };
        live.setAttribute('stroke', c); live.setAttribute('stroke-width', w);
        live.setAttribute('stroke-opacity', st.tool === 'marker' ? HL_O : 1);
        live.setAttribute('d', lineD(act.s.p));
      });
      stage.addEventListener('pointermove', function (e) {
        if (!ptrs[e.pointerId]) return;
        ptrs[e.pointerId] = local(e);
        if (!act) return;
        if (act.t === 'pinch' && count() >= 2) {
          var tf = twoFinger();
          view.z = act.z0; view.x = act.x0; view.y = act.y0; layout();
          zoomAt(act.m0[0], act.m0[1], act.z0 * tf.d / act.d0);
          view.x += tf.m[0] - act.m0[0]; view.y += tf.m[1] - act.m0[1];
          layout();
          return;
        }
        if (act.t === 'pan') {
          var p = local(e);
          view.x = act.x0 + p[0] - act.p0[0]; view.y = act.y0 + p[1] - act.p0[1];
          layout();
          return;
        }
        var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
        if (!evs || !evs.length) evs = [e];
        if (act.t === 'erase') {
          // sweep the whole path since the last event, so a quick swipe misses nothing
          evs.forEach(function (ev) {
            var q = toVB(ev), l = act.last, step = 6 / view.s, n = Math.min(200, Math.ceil(Math.hypot(q[0] - l[0], q[1] - l[1]) / step));
            for (var i = 1; i <= n; i++) eraseAt([l[0] + (q[0] - l[0]) * i / n, l[1] + (q[1] - l[1]) * i / n]);
            act.last = q;
          });
          return;
        }
        if (act.t === 'draw') {
          var s = act.s, minD = Math.max(0.35, 1.1 / view.s);
          evs.forEach(function (ev) {
            var q = toVB(ev), n = s.p.length;
            q[0] = clamp(q[0], 0, W); q[1] = clamp(q[1], 0, H);
            if (n >= 16000 || Math.hypot(q[0] - s.p[n - 2], q[1] - s.p[n - 1]) < minD) return;
            s.p.push(rnd(q[0], 1), rnd(q[1], 1));
          });
          live.setAttribute('d', lineD(s.p));
        }
      });
      function up(e) {
        if (!ptrs[e.pointerId]) return;
        delete ptrs[e.pointerId];
        try { stage.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
        stage.classList.remove('is-grab');
        if (!act) return;
        if (act.t === 'pinch' || act.t === 'none') { if (!count()) act = null; return; }
        var a = act; act = null;
        if (a.t === 'draw') {
          live.setAttribute('d', '');
          pushUndo();
          doc = { strokes: doc.strokes.concat([a.s]), texts: doc.texts, tf: doc.tf };
          paint(); changed();
        } else if (a.t === 'erase') {
          if (a.did) changed();
        } else if (a.t === 'tap' && e.type === 'pointerup') {
          var p = local(e);
          if (Math.hypot(p[0] - a.p0[0], p[1] - a.p0[1]) < 10) openText(a.pt);
        }
      }
      stage.addEventListener('pointerup', up);
      stage.addEventListener('pointercancel', up);
      stage.addEventListener('lostpointercapture', function (e) { if (ptrs[e.pointerId]) up(e); });
      stage.addEventListener('wheel', function (e) {
        if (!zoomable) return;
        e.preventDefault();
        var p = local(e), dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomAt(p[0], p[1], view.z * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
      }, { passive: false });
      stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      // the page owns every touch on the stage: no scroll, no zoom, and no fling that would
      // swallow the next tap (a quick flick, then "Undo")
      function eat(e) { if (e.cancelable) e.preventDefault(); }
      stage.addEventListener('touchstart', eat, { passive: false });
      stage.addEventListener('touchmove', eat, { passive: false });

      // ---- eraser: whole strokes and labels under the pointer
      function strokeHit(s, q, r) {
        var p = s.p, rr = r + s.w / 2, i;
        if (!s.bb) {
          var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
          s.bb = [x0, y0, x1, y1];
        }
        if (q[0] < s.bb[0] - rr || q[0] > s.bb[2] + rr || q[1] < s.bb[1] - rr || q[1] > s.bb[3] + rr) return false;
        if (p.length < 4) return Math.hypot(q[0] - p[0], q[1] - p[1]) <= rr;
        for (i = 0; i + 3 < p.length; i += 2) if (segDist(q[0], q[1], p[i], p[i + 1], p[i + 2], p[i + 3]) <= rr) return true;
        return false;
      }
      function textBox(i) {
        var el = gT.querySelector('[data-i="' + i + '"]');
        try { if (el) { var b = el.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; } } catch (x) { /* ignore */ }
        var t = doc.texts[i];
        return [t.x, t.y - t.s * 0.8, t.x + t.t.length * t.s * 0.56, t.y + t.s * 0.25];
      }
      function textAt(q, pad) {
        for (var i = doc.texts.length - 1; i >= 0; i--) {
          var b = textBox(i);
          if (q[0] >= b[0] - pad && q[0] <= b[2] + pad && q[1] >= b[1] - pad && q[1] <= b[3] + pad) return i;
        }
        return -1;
      }
      function eraseAt(q) {
        var r = 9 / view.s, ks = [], kt = [], hit = false, i;
        doc.strokes.forEach(function (s) { if (strokeHit(s, q, r)) hit = true; else ks.push(s); });
        for (i = 0; i < doc.texts.length; i++) {
          var b = textBox(i);
          if (q[0] >= b[0] - r && q[0] <= b[2] + r && q[1] >= b[1] - r && q[1] <= b[3] + r) hit = true;
          else kt.push(doc.texts[i]);
        }
        if (!hit) return;
        if (act && !act.did) { act.did = true; pushUndo(); }
        doc = { strokes: ks, texts: kt, tf: doc.tf };
        paint(); updBtns();
      }

      // ---- labels: a text bar on top, a live preview in place
      var tb = { open: false };
      function openText(q) {
        if (tb.open) commitText();
        var i = textAt(q, 4 / view.s);
        if (i >= 0) {
          var t0 = doc.texts[i];
          tb = { open: true, x: t0.x, y: t0.y, s: t0.s, c: t0.c, idx: i };
          tin.value = t0.t;
        } else {
          if (doc.texts.length >= MAX_TEXTS) { toast('That’s as many labels as one drawing can hold.'); return; }
          var s = size();
          tb = { open: true, x: rnd(clamp(q[0], 0, W - 8), 0), y: rnd(clamp(q[1] + s * 0.35, s * 0.8, H), 0), s: s, c: pens[st.pen], idx: -1 };
          tin.value = '';
        }
        tbar.hidden = false;
        paint(); preview();
        try { tin.focus({ preventScroll: true }); } catch (x) { tin.focus(); }
      }
      function preview() {
        if (!tb.open) { gP.innerHTML = ''; return; }
        var t = tin.value;
        gP.innerHTML = '<text x="' + tb.x + '" y="' + tb.y + '" font-size="' + tb.s + '" fill="' + tb.c + '">' + esc(t) + '</text>';
        var wpx = 0;
        try { wpx = t ? gP.firstChild.getBBox().width : 0; } catch (x) { wpx = t.length * tb.s * 0.56; }
        var cx = rnd(tb.x + wpx + tb.s * 0.08, 1);
        gP.innerHTML += '<path class="kpt-caret" d="M' + cx + ' ' + rnd(tb.y - tb.s * 0.82, 1) + 'L' + cx + ' ' + rnd(tb.y + tb.s * 0.18, 1) + '" stroke="' + (tb.c === '#ffffff' ? '#7f8c87' : tb.c) + '" stroke-width="' + rnd(Math.max(1, 1.4 / view.s), 1) + '"/>' +
          '<path d="M' + tb.x + ' ' + rnd(tb.y + tb.s * 0.3, 1) + 'L' + rnd(Math.max(tb.x + tb.s, tb.x + wpx), 1) + ' ' + rnd(tb.y + tb.s * 0.3, 1) + '" stroke="#7f8c87" stroke-width="' + rnd(Math.max(1, 1.2 / view.s), 1) + '" stroke-dasharray="' + rnd(4 / view.s, 1) + ' ' + rnd(3 / view.s, 1) + '"/>';
      }
      function closeText() {
        if (!tb.open) return false;
        tb = { open: false };
        tbar.hidden = true;
        gP.innerHTML = '';
        if (document.activeElement === tin) tin.blur();
        paint();
        return true;
      }
      function commitText() {
        if (!tb.open) return;
        var v = cleanText(tin.value), t0 = tb.idx >= 0 ? doc.texts[tb.idx] : null, keep = tb;
        closeText();
        if (t0 ? v === t0.t : !v) return;
        pushUndo();
        var texts = doc.texts.slice();
        if (t0) { if (v) texts[keep.idx] = { x: t0.x, y: t0.y, s: t0.s, c: t0.c, t: v }; else texts.splice(keep.idx, 1); }
        else texts.push({ x: keep.x, y: keep.y, s: keep.s, c: keep.c, t: v });
        doc = { strokes: doc.strokes, texts: texts, tf: doc.tf };
        paint(); changed();
      }
      tin.addEventListener('input', preview);
      tin.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); commitText(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeText(); }
      });
      tin.addEventListener('blur', function () { setTimeout(function () { if (tb.open && document.activeElement !== tin) commitText(); }, 0); });
      tbar.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) e.preventDefault(); });

      // ---- toolbar
      wrap.querySelector('.kpt-dtools').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.hasAttribute('data-t')) { if (tb.open) commitText(); st.tool = b.getAttribute('data-t'); paintTools(); return; }
        if (b.hasAttribute('data-c')) {
          var ci = +b.getAttribute('data-c');
          if (st.tool === 'marker') st.hl = ci; else st.pen = ci;
          if (tb.open && st.tool === 'text') { tb.c = pens[st.pen]; preview(); }
          paintTools(); return;
        }
        if (b.hasAttribute('data-s')) {
          var kind = st.tool === 'marker' ? 'marker' : st.tool === 'text' ? 'text' : 'pen';
          st.size[kind] = +b.getAttribute('data-s');
          if (tb.open && kind === 'text') { tb.s = size(); preview(); }
          paintTools(); return;
        }
        var a = b.getAttribute('data-a');
        if (a === 'undo') doUndo(); else if (a === 'redo') doRedo(); else if (a === 'clear') doClear();
      });
      tbar.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.getAttribute('data-a') === 'tok') commitText(); else closeText();
      });

      paintTools(); paint(); updBtns();
      return {
        el: wrap,
        doc: function () { return doc; },
        load: function (d) { closeText(); doc = normDoc(d, W, H); undo = []; redo = []; paint(); applyTf(); updBtns(); },
        setImage: function (uri) { if (img) img.src = uri || ''; },
        tf: function (op) {
          closeText();
          if (op === 'reset') {
            var same = !doc.tf.rot && !doc.tf.fx && !doc.tf.fy && !doc.tf.inv && !doc.tf.gray;
            fit();
            if (same) return;
          }
          pushUndo();
          doc = { strokes: doc.strokes, texts: doc.texts, tf: tfApply(doc.tf, op) };
          applyTf(); changed();
        },
        zoom: function (f) { if (f === 0) fit(); else zoomBy(f); },
        fit: fit,
        layout: layout,
        empty: function () { return !doc.strokes.length && !doc.texts.length; },
        commitText: commitText,
        escape: function () { return closeText(); },
        key: function (e) {
          var mod = e.ctrlKey || e.metaKey, kk = String(e.key || '').toLowerCase();
          if (mod && kk === 'z' && !e.shiftKey) { doUndo(); return true; }
          if (mod && (kk === 'y' || (kk === 'z' && e.shiftKey))) { doRedo(); return true; }
          if (mod || e.altKey) return false;
          var map = { p: 'pen', h: 'marker', t: 'text', e: 'eraser' };
          if (zoomable) { map.m = 'pan'; if (kk === '+' || kk === '=') { zoomBy(1.25); return true; } if (kk === '-') { zoomBy(0.8); return true; } if (kk === '0') { fit(); return true; } }
          if (map[kk]) { st.tool = map[kk]; paintTools(); return true; }
          return false;
        },
        destroy: function () { if (ro) ro.disconnect(); else window.removeEventListener('resize', layout); }
      };
    }

    function pinDoc(doc, meta) {
      var r = fitSketch(doc, meta);
      if (!r.ok) {
        toast(r.why === 'strokes' ? 'That drawing has too many strokes to pin (' + MAX_STROKES + ' at most).'
          : r.why === 'texts' ? 'That drawing has too many labels to pin (' + MAX_TEXTS + ' at most).'
          : 'That drawing is too detailed to pin. Try fewer or simpler marks.');
        return false;
      }
      var res = call('pin', r.sketch);
      if (res === false) return false;
      sfx('pin');
      toast('Pinned to the case board.');
      return true;
    }
    function pinGuard(b) {
      if (!b || b.disabled) return false;
      b.disabled = true;
      setTimeout(function () { b.disabled = false; }, 1200);
      return true;
    }

    /* -------------------------------------------------------------- whiteboard */
    function viewBoard() {
      var v = h('div', 'kpt-view kpt-wb');
      v.innerHTML = '<div class="kpt-bar kpt-head"><div class="kpt-ttl"><span class="kpt-micro">Whiteboard</span><span class="kpt-hint">Private until you pin it</span></div><span class="kpt-sp"></span>' +
        btn('pin', 'pin', 'Pin to board', 'is-primary is-sm') + '</div>';
      var pad = Pad({ w: WB.w, h: WB.h, bg: WB.bg, onChange: function (doc) { later('wb', function () { sset('wb', JSON.stringify(packDoc(doc))); }, 700); } });
      v.appendChild(pad.el);
      var saved = sjson('wb');
      if (saved) pad.load(saved);
      v.querySelector('[data-a="pin"]').addEventListener('click', function (e) {
        var b = e.currentTarget;
        pad.commitText();
        if (pad.empty()) { toast('Draw something first.'); return; }
        if (pinGuard(b)) pinDoc(pad.doc(), { w: WB.w, h: WB.h, title: 'Whiteboard', base: null, bg: WB.bg });
      });
      return {
        el: v,
        show: function () { pad.layout(); },
        key: function (e) { return pad.key(e); },
        escape: function () { return pad.escape(); },
        destroy: pad.destroy
      };
    }

    /* -------------------------------------------------------------- image editor */
    function viewImage() {
      var v = h('div', 'kpt-view kpt-imgv');
      v.innerHTML = '<div class="kpt-pick"></div>' +
        '<div class="kpt-ed" hidden><div class="kpt-bar kpt-head">' + ib('back', 'back', 'All images') +
        '<div class="kpt-ttl"><span class="kpt-micro kpt-ed-g"></span><b class="kpt-ed-t"></b></div><span class="kpt-sp"></span>' + btn('pin', 'pin', 'Pin to board', 'is-primary is-sm') + '</div>' +
        '<div class="kpt-bar kpt-xf"><div class="kpt-grp">' + ib('rot', 'rotate', 'Rotate 90° clockwise') + ib('fx', 'flipH', 'Flip left to right') + ib('fy', 'flipV', 'Flip upside down') + '</div><span class="kpt-sep"></span>' +
        '<div class="kpt-grp">' + ib('inv', 'invert', 'Invert colors') + ib('gray', 'gray', 'Grayscale') + '</div><span class="kpt-sep"></span>' +
        '<div class="kpt-grp">' + ib('zout', 'zoomOut', 'Zoom out') + ib('zin', 'zoomIn', 'Zoom in') + ib('zfit', 'fit', 'Fit to view') + '</div><span class="kpt-sp"></span>' +
        ib('reset', 'reset', 'Reset turns, flips and colors') + '</div></div>';
      var pick = v.querySelector('.kpt-pick'), ed = v.querySelector('.kpt-ed');
      var docs = {}, curImg = null, list = [], sig = null;
      var pad = Pad({ w: IMG, h: IMG, bg: '#ffffff', zoom: true, photo: true, white: true, onChange: function (doc) {
        if (!curImg) return;
        docs[curImg.id] = doc;
        paintXf();
        later('img', saveImg, 700);
      } });
      ed.appendChild(pad.el);
      function saveImg() { sset('img', JSON.stringify(curImg ? { id: curImg.id, open: !ed.hidden, doc: packDoc(pad.doc()) } : null)); }
      function images() {
        var a = call('images');
        return Array.isArray(a) ? a.filter(function (x) { return x && x.id != null && x.svg; }) : [];
      }
      function paintXf() {
        var tf = pad.doc().tf;
        v.querySelector('[data-a="inv"]').classList.toggle('is-on', tf.inv);
        v.querySelector('[data-a="gray"]').classList.toggle('is-on', tf.gray);
        v.querySelector('[data-a="inv"]').setAttribute('aria-pressed', tf.inv ? 'true' : 'false');
        v.querySelector('[data-a="gray"]').setAttribute('aria-pressed', tf.gray ? 'true' : 'false');
        v.querySelector('[data-a="reset"]').disabled = !(tf.rot || tf.fx || tf.fy || tf.inv || tf.gray);
      }
      function paintPick(force) {
        list = images();
        var s = list.map(function (x) { return x.id + '\u0001' + x.label + '\u0001' + x.group; }).join('\u0002');
        if (!force && s === sig) return;
        sig = s;
        if (!list.length) {
          pick.innerHTML = '<div class="kpt-empty">' + icon('image', 28) + '<b>Nothing to look at yet</b><span>Things you carry, clues on the case board and puzzle pictures show up here, ready to turn, flip, invert and mark up.</span></div>';
          return;
        }
        var groups = [], by = {};
        list.forEach(function (x, i) {
          var g = String(x.group || 'Images');
          if (!by[g]) { by[g] = []; groups.push(g); }
          by[g].push(i);
        });
        pick.innerHTML = '<div class="kpt-bar"><div class="kpt-ttl"><span class="kpt-micro">Image editor</span><span class="kpt-hint">Pick a picture to turn, flip, invert or mark up</span></div></div>' +
          groups.map(function (g) {
            return '<section class="kpt-pg"><span class="kpt-micro">' + esc(g) + '</span><div class="kpt-tiles">' + by[g].map(function (i) {
              var x = list[i], marked = docs[x.id] && (docs[x.id].strokes.length || docs[x.id].texts.length);
              return '<button type="button" class="kpt-tile" data-i="' + i + '"><span class="kpt-thumb"><img alt="" draggable="false" src="' + esc(svgUri(x.svg)) + '"></span>' +
                '<span class="kpt-tile-l">' + esc(capFirst(x.label) || 'Untitled') + '</span>' + (marked ? '<i class="kpt-tile-dot" title="Marked up"></i>' : '') + '</button>';
            }).join('') + '</div></section>';
          }).join('');
      }
      function openImg(x, doc) {
        if (curImg && curImg.id !== x.id) docs[curImg.id] = pad.doc();
        curImg = { id: x.id, label: capFirst(cleanText(x.label, 60)) || 'Image', group: String(x.group || ''), base: x.base || null, svg: x.svg };
        pad.setImage(svgUri(x.svg));
        pad.load(doc || docs[x.id] || null);
        pad.fit();
        ed.querySelector('.kpt-ed-t').textContent = curImg.label;
        ed.querySelector('.kpt-ed-g').textContent = curImg.group || 'Image';
        pick.hidden = true; ed.hidden = false;
        paintXf();
        pad.layout();
        later('img', saveImg, 300);
      }
      function back() {
        if (ed.hidden) return false;
        pad.commitText();
        if (curImg) docs[curImg.id] = pad.doc();
        ed.hidden = true; pick.hidden = false;
        paintPick(true);
        later('img', saveImg, 300);
        return true;
      }
      pick.addEventListener('click', function (e) {
        var b = e.target.closest('[data-i]');
        if (!b) return;
        var x = list[+b.getAttribute('data-i')];
        if (x) { sfx('page'); openImg(x); }
      });
      ed.querySelector('.kpt-head').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'back') back();
        else if (a === 'pin' && curImg && pinGuard(b)) {
          pad.commitText();
          var tf = pad.doc().tf;
          pinDoc(pad.doc(), { w: IMG, h: IMG, title: curImg.label, base: curImg.base, bg: tf.inv ? '#000000' : '#ffffff' });
        }
      });
      ed.querySelector('.kpt-xf').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || b.disabled) return;
        var a = b.getAttribute('data-a');
        if (a === 'zin') pad.zoom(1.4);
        else if (a === 'zout') pad.zoom(1 / 1.4);
        else if (a === 'zfit') pad.zoom(0);
        else if (a) pad.tf(a);
      });
      // reopen what was open last time
      var last = sjson('img');
      paintPick(true);
      if (last && last.id != null) {
        var found = null;
        list.forEach(function (x) { if (String(x.id) === String(last.id)) found = x; });
        if (found) {
          docs[found.id] = normDoc(last.doc, IMG, IMG);
          if (last.open) openImg(found, last.doc);
          else paintPick(true);
        }
      }
      return {
        el: v,
        show: function () { if (ed.hidden) paintPick(false); else pad.layout(); },
        update: function () { if (ed.hidden) paintPick(false); },
        key: function (e) { return ed.hidden ? false : pad.key(e); },
        escape: function () { return pad.escape() || back(); },
        destroy: pad.destroy
      };
    }

    /* -------------------------------------------------------------- clock */
    function faceSvg(t) {
      var out = '<svg class="kpt-face" viewBox="0 0 200 200" aria-hidden="true"><circle class="kpt-face-o" cx="100" cy="100" r="94"/>', i;
      for (i = 0; i < 60; i++) {
        var a = i * Math.PI / 30, big = i % 5 === 0, r1 = big ? 78 : 83, r2 = 88;
        out += '<line class="' + (big ? 'kpt-tick-h' : 'kpt-tick') + '" x1="' + rnd(100 + r1 * Math.sin(a), 1) + '" y1="' + rnd(100 - r1 * Math.cos(a), 1) + '" x2="' + rnd(100 + r2 * Math.sin(a), 1) + '" y2="' + rnd(100 - r2 * Math.cos(a), 1) + '"/>';
      }
      [[12, 0], [3, 90], [6, 180], [9, 270]].forEach(function (n) {
        var a = n[1] * Math.PI / 180;
        out += '<text class="kpt-num" x="' + rnd(100 + 64 * Math.sin(a), 1) + '" y="' + rnd(100 - 64 * Math.cos(a) + 5, 1) + '">' + n[0] + '</text>';
      });
      var ha = ((t.h % 12) + t.m / 60) * 30, ma = t.m * 6;
      function hand(cls, deg, len, tail) {
        var a = deg * Math.PI / 180;
        return '<line class="' + cls + '" x1="' + rnd(100 - tail * Math.sin(a), 1) + '" y1="' + rnd(100 + tail * Math.cos(a), 1) + '" x2="' + rnd(100 + len * Math.sin(a), 1) + '" y2="' + rnd(100 - len * Math.cos(a), 1) + '"/>';
      }
      return out + hand('kpt-hand-h', ha, 46, 10) + hand('kpt-hand-m', ma, 70, 12) + '<circle class="kpt-pivot" cx="100" cy="100" r="4.5"/></svg>';
    }
    function viewClock() {
      var v = h('div', 'kpt-view kpt-clockv kpt-scroll'), sig = null;
      function paint() {
        var c = call('clock') || {}, s = JSON.stringify([c.time, c.day, c.date, c.label]);
        if (s === sig) return;
        sig = s;
        var t = parseHM(c.time), date = parseYMD(c.date), label = cleanText(c.label, 200), day = cleanText(c.day, 40);
        var dateLine = date ? (day && day.toLowerCase() !== DAYS[weekday(date.y, date.m, date.d)].toLowerCase() ? day + ', ' + fmtDate(date, { day: false }) : fmtDate(date)) : day;
        if (!t) {
          v.innerHTML = '<div class="kpt-clock is-none">' + icon('clock', 30) +
            (label ? '<b class="kpt-place">' + esc(label) + '</b>' : '') + (dateLine ? '<span class="kpt-when">' + esc(dateLine) + '</span>' : '') +
            '<span class="kpt-hint">This story keeps no clock' + (label ? ', only the chapter’s place and hour.' : '.') + '</span></div>';
          return;
        }
        var pod = partOfDay(t.h), night = pod === 'Night' || pod === 'Evening';
        v.innerHTML = '<div class="kpt-clock">' + faceSvg(t) +
          '<div class="kpt-readout"><span class="kpt-micro">In the story</span><b class="kpt-time">' + pad2(t.h) + ':' + pad2(t.m) + '</b>' +
          '<span class="kpt-time-12">' + fmt12(t) + '<span class="kpt-pill' + (night ? ' is-night' : '') + '">' + icon(night ? 'moon' : 'sun', 14) + pod + '</span></span></div>' +
          (dateLine ? '<div class="kpt-when">' + esc(dateLine) + '</div>' : '') +
          (label ? '<div class="kpt-placebox"><span class="kpt-micro">Where and when</span><span>' + esc(label) + '</span></div>' : '') + '</div>';
      }
      paint();
      return { el: v, show: paint, update: paint };
    }

    /* -------------------------------------------------------------- kit */
    // What the things you carry let you do. host.kit() → { kit: [{ cap, name, have }], uses: { cap: 'measuring things' },
    // things: [{ name, mine }] } (what is in reach); host.run(text) does it. A use you have not found a thing for is shown locked.
    function viewKit() {
      var v = h('div', 'kpt-view kpt-kitv kpt-scroll'), sig = null, sel = {};
      function paint() {
        var k = call('kit');
        if (!k) { v.innerHTML = '<div class="kpt-empty">' + icon('kit', 30) + '<b>Nothing to work with yet</b></div>'; sig = null; return; }
        var by = {}; (k.kit || []).forEach(function (x) { by[x.cap] = x; });
        var things = (k.things || []).map(function (t) { return cleanText(t.name, 60); }).filter(Boolean);
        var s = JSON.stringify([k.kit, things]);
        if (s === sig) return;
        sig = s;
        var found = KIT.filter(function (r) { return by[r[0]]; }).length;
        var rows = KIT.map(function (r) {
          var x = by[r[0]], use = (k.uses && k.uses[r[0]]) || r[1].toLowerCase();
          if (!x) return '<div class="kpt-kit is-locked">' + icon('lock', 18) + '<div class="kpt-kit-t"><b>Something for ' + esc(use) + '</b></div></div>';
          if (!x.have) return '<div class="kpt-kit is-away">' + icon('kit', 18) + '<div class="kpt-kit-t"><b>' + esc(r[1]) + '</b><span class="kpt-hint">You put the ' + esc(cleanText(x.name, 60)) + ' down somewhere.</span></div></div>';
          var pick = r[3] ? '<select class="kpt-kit-sel" data-cap="' + r[0] + '" aria-label="What to ' + esc(r[1].toLowerCase()) + '">' + (things.length ? things.map(function (t) { return '<option' + (sel[r[0]] === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') : '<option value="">Nothing in reach</option>') + '</select>' : '';
          return '<div class="kpt-kit">' + icon('check', 18) + '<div class="kpt-kit-t"><b>' + esc(r[1]) + '</b><span class="kpt-hint">With the ' + esc(cleanText(x.name, 60)) + '</span></div>' +
            '<div class="kpt-kit-do">' + pick + '<button type="button" class="kpt-btn" data-kit="' + r[0] + '"' + (r[3] && !things.length ? ' disabled' : '') + '>' + esc(r[3] ? 'Go' : r[1]) + '</button></div></div>';
        }).join('');
        v.innerHTML = '<div class="kpt-kitp"><span class="kpt-micro">Your kit · ' + found + ' of ' + KIT.length + '</span>' + rows + '</div>';
      }
      v.addEventListener('change', function (e) { var c = e.target.getAttribute && e.target.getAttribute('data-cap'); if (c) sel[c] = e.target.value; });
      v.addEventListener('click', function (e) {
        var b = e.target.closest('[data-kit]'); if (!b || b.disabled) return;
        var r = KIT.filter(function (x) { return x[0] === b.getAttribute('data-kit'); })[0]; if (!r) return;
        var box = r[3] ? v.querySelector('select[data-cap="' + r[0] + '"]') : null;
        if (r[3] && (!box || !box.value)) return;
        sfx('click');
        call('run', r[3] ? r[2] + ' ' + box.value.toLowerCase() : r[2]);
      });
      paint();
      return { el: v, show: paint, update: paint };
    }

    /* -------------------------------------------------------------- calendar */
    function viewCal() {
      var v = h('div', 'kpt-view kpt-calv kpt-scroll'), sig = null, shown = null, sel = null;
      function data() {
        var c = call('calendar');
        if (!c || typeof c !== 'object') return null;
        var marks = (Array.isArray(c.marks) ? c.marks : []).map(function (m) { var p = m && parseYMD(m.date); return p ? { p: p, key: ymdKey(p.y, p.m, p.d), label: cleanText(m.label, 160) } : null; })
          .filter(Boolean).sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
        return { today: parseYMD(c.today), marks: marks };
      }
      function paint() {
        var c = data();
        if (!c || (!c.today && !c.marks.length)) {
          v.innerHTML = '<div class="kpt-empty">' + icon('calendar', 28) + '<b>No calendar</b><span>This story doesn’t keep track of dates.</span></div>';
          return;
        }
        if (!shown) { var b = c.today || c.marks[0].p; shown = { y: b.y, m: b.m }; }
        var y = shown.y, m = shown.m, tkey = c.today ? ymdKey(c.today.y, c.today.m, c.today.d) : '';
        var marked = {}, inMonth = [];
        c.marks.forEach(function (mk) { (marked[mk.key] = marked[mk.key] || []).push(mk.label); if (mk.p.y === y && mk.p.m === m) inMonth.push(mk); });
        var isHome = !c.today || (c.today.y === y && c.today.m === m);
        var html = '<div class="kpt-cal"><div class="kpt-cal-head">' + ib('prev', 'back', 'Previous month') +
          '<div class="kpt-cal-t"><b>' + MONTHS[m - 1] + '</b> <span>' + y + '</span></div>' + ib('next', 'next', 'Next month') +
          '<span class="kpt-sp"></span>' + (isHome ? '' : btn('today', '', 'Today', 'is-sm')) + '</div>' +
          '<div class="kpt-cal-grid" role="grid"><div class="kpt-cal-wd" role="row">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return '<span role="columnheader">' + d.charAt(0) + '<i>' + d.slice(1) + '</i></span>'; }).join('') + '</div>' +
          monthGrid(y, m).map(function (w) {
            return '<div class="kpt-cal-row" role="row">' + w.map(function (d) {
              if (!d) return '<span class="kpt-day is-out" role="gridcell"></span>';
              var key = ymdKey(y, m, d), mk = marked[key], cls = 'kpt-day' + (key === tkey ? ' is-today' : '') + (mk ? ' is-mark' : '') + (key === sel ? ' is-sel' : '');
              return '<button type="button" role="gridcell" class="' + cls + '" data-d="' + key + '"' + (mk ? ' title="' + esc(mk.join(' · ')) + '"' : '') + ' aria-label="' + esc(fmtDate(key) + (key === tkey ? ', today in the story' : '') + (mk ? ': ' + mk.join('; ') : '')) + '"><span>' + d + '</span>' + (mk ? '<i></i>' : '') + '</button>';
            }).join('') + '</div>';
          }).join('') + '</div>';
        if (c.today) html += '<div class="kpt-cal-today"><span class="kpt-dot-today"></span><span>Today in the story: <b>' + esc(fmtDate(c.today)) + '</b></span></div>';
        html += '<span class="kpt-micro kpt-marks-h">Marked in ' + MONTHS[m - 1] + '</span>';
        html += inMonth.length ? '<ul class="kpt-marks">' + inMonth.map(function (mk) {
          var wd = DAYS[weekday(mk.p.y, mk.p.m, mk.p.d)].slice(0, 3);
          return '<li class="' + (mk.key === sel ? 'is-sel' : '') + (mk.key === tkey ? ' is-today' : '') + '"><span class="kpt-mark-d"><b>' + mk.p.d + '</b><small>' + wd + '</small></span><span class="kpt-mark-l">' + esc(mk.label || 'Marked') + '</span></li>';
        }).join('') + '</ul>' : '<p class="kpt-hint kpt-marks-none">Nothing marked this month.</p>';
        var others = c.marks.filter(function (mk) { return !(mk.p.y === y && mk.p.m === m); });
        if (others.length) {
          html += '<span class="kpt-micro kpt-marks-h">Other marked days</span><ul class="kpt-marks is-other">' + others.map(function (mk) {
            return '<li><button type="button" class="kpt-mark-go" data-go="' + mk.key + '"><span class="kpt-mark-date">' + MONTHS[mk.p.m - 1].slice(0, 3) + ' ' + mk.p.d + ', ' + mk.p.y + '</span><span class="kpt-mark-l">' + esc(mk.label || 'Marked') + '</span></button></li>';
          }).join('') + '</ul>';
        }
        v.innerHTML = html + '</div>';
      }
      function refresh() {
        var c = call('calendar'), s = JSON.stringify(c || null);
        if (s === sig) return;
        sig = s; shown = null;
        paint();
      }
      v.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || !shown) return;
        var a = b.getAttribute('data-a');
        if (a === 'prev' || a === 'next') { shown = addMonths(shown.y, shown.m, a === 'prev' ? -1 : 1); sel = null; sfx('page'); paint(); }
        else if (a === 'today') { shown = null; sel = null; paint(); }
        else if (b.hasAttribute('data-d')) { var d = b.getAttribute('data-d'); sel = sel === d ? null : d; paint(); }
        else if (b.hasAttribute('data-go')) { var p = parseYMD(b.getAttribute('data-go')); if (p) { shown = { y: p.y, m: p.m }; sel = b.getAttribute('data-go'); paint(); } }
      });
      refresh();
      return { el: v, show: refresh, update: refresh };
    }

    /* -------------------------------------------------------------- codes */
    function viewCodes() {
      var saved = sjson('codes') || {}, mode = ['caesar', 'a1z26', 'morse'].indexOf(saved.mode) >= 0 ? saved.mode : 'caesar';
      var shift = ((Math.round(+saved.shift || 3) % 26) + 26) % 26, all = false;
      var v = h('div', 'kpt-view kpt-codesv kpt-scroll');
      v.innerHTML = '<div class="kpt-codes"><div class="kpt-seg" role="tablist">' +
        [['caesar', 'Caesar shift'], ['a1z26', 'A1Z26'], ['morse', 'Morse']].map(function (m) { return '<button type="button" role="tab" data-m="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
        '<textarea class="kpt-code-in" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Message"></textarea>' +
        '<div class="kpt-code-ctl"></div><div class="kpt-out"><div class="kpt-out-h"><span class="kpt-micro kpt-out-l"></span><span class="kpt-sp"></span>' + ib('copy', 'copy', 'Copy the result', 'is-sm') + '</div><div class="kpt-out-t"></div></div>' +
        '<div class="kpt-code-more"></div></div>';
      var ta = v.querySelector('.kpt-code-in'), ctl = v.querySelector('.kpt-code-ctl'), outL = v.querySelector('.kpt-out-l'), outT = v.querySelector('.kpt-out-t'), more = v.querySelector('.kpt-code-more');
      ta.value = typeof saved.text === 'string' ? saved.text : '';
      function save() { sset('codes', JSON.stringify({ mode: mode, shift: shift, text: ta.value.slice(0, 4000) })); }
      function result() {
        var s = ta.value;
        if (mode === 'caesar') return { l: 'Shifted by ' + shift + ' (A → ' + ABC.charAt(shift) + ')', t: caesar(s, shift) };
        if (mode === 'a1z26') {
          var enc = /[A-Za-z]/.test(s);
          return { l: enc ? 'Letters → numbers' : 'Numbers → letters', t: enc ? a1z26Encode(s) : a1z26Decode(s) };
        }
        var dec = isMorse(s);
        return { l: dec ? 'Morse → letters' : 'Letters → Morse', t: dec ? morseDecode(s) : morseEncode(s) };
      }
      function paintOut() {
        var r = result();
        outL.textContent = r.l;
        outT.textContent = r.t || '';
        outT.classList.toggle('is-empty', !r.t);
        if (!r.t) outT.textContent = ta.value.trim() ? 'Nothing to show for that.' : 'The result appears here.';
        if (mode === 'caesar' && all) {
          var src = ta.value.replace(/\s+/g, ' ').trim().slice(0, 80);
          more.innerHTML = '<span class="kpt-micro">Every shift</span><ol class="kpt-shifts">' + (src ? Array.apply(null, Array(25)).map(function (_, i) {
            var k = i + 1;
            return '<li><button type="button" class="' + (k === shift ? 'is-on' : '') + '" data-k="' + k + '"><b>+' + k + '</b><span>' + esc(caesar(src, k)) + '</span></button></li>';
          }).join('') : '<li class="kpt-hint">Type a message to see every shift.</li>') + '</ol>';
        }
      }
      function paint() {
        Array.prototype.forEach.call(v.querySelectorAll('[data-m]'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-m') === mode); b.setAttribute('aria-selected', b.getAttribute('data-m') === mode ? 'true' : 'false'); });
        ta.placeholder = mode === 'caesar' ? 'Type or paste a message to shift' : mode === 'a1z26' ? 'Letters (HELLO) or numbers (8-5-12-12-15)' : 'Letters, or dots and dashes (.... . .-.. .-.. ---)';
        if (mode === 'caesar') {
          ctl.innerHTML = '<div class="kpt-shift">' + ib('sdown', 'back', 'Shift back') + '<div class="kpt-shift-v"><span class="kpt-micro">Shift</span><b>' + shift + '</b></div>' + ib('sup', 'next', 'Shift forward') +
            '<span class="kpt-sp"></span>' + btn('rot13', '', 'ROT13', 'is-sm' + (shift === 13 ? ' is-on' : '')) + btn('all', '', 'Every shift', 'is-sm' + (all ? ' is-on' : '')) + '</div>';
          if (!all) more.innerHTML = '';
        } else if (mode === 'a1z26') {
          ctl.innerHTML = '';
          more.innerHTML = '<span class="kpt-micro">Key</span><div class="kpt-a1z26">' + ABC.split('').map(function (c, i) { return '<span><b>' + c + '</b>' + (i + 1) + '</span>'; }).join('') + '</div>';
        } else {
          ctl.innerHTML = '';
          more.innerHTML = '<span class="kpt-micro">Morse card</span><div class="kpt-morse">' + (ABC + '0123456789').split('').map(function (c) {
            return '<span><b>' + c + '</b><code>' + MORSE[c].replace(/\./g, '·').replace(/-/g, '–') + '</code></span>';
          }).join('') + '</div><p class="kpt-hint">Letters are split by spaces, words by a slash ( / ).</p>';
        }
        paintOut();
      }
      v.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-m')) { mode = b.getAttribute('data-m'); all = false; paint(); later('codes', save, 300); return; }
        if (b.hasAttribute('data-k')) { shift = +b.getAttribute('data-k'); paint(); later('codes', save, 300); return; }
        var a = b.getAttribute('data-a');
        if (a === 'sup' || a === 'sdown') { shift = (shift + (a === 'sup' ? 1 : 25)) % 26; paint(); later('codes', save, 300); }
        else if (a === 'rot13') { shift = 13; paint(); later('codes', save, 300); }
        else if (a === 'all') { all = !all; paint(); }
        else if (a === 'copy') {
          var r = result();
          if (!r.t) { toast('Nothing to copy yet.'); return; }
          copyText(r.t, function (ok) { toast(ok ? 'Copied.' : 'Couldn’t copy. Select the text and copy it by hand.'); });
        }
      });
      ta.addEventListener('input', function () { paintOut(); later('codes', save, 500); });
      paint();
      return { el: v };
    }

    /* -------------------------------------------------------------- api */
    var api = {
      update: function () {
        if (!alive) return;
        var v = views[cur];
        if (v && v.update) v.update();
      },
      open: function (id) { if (alive) show(id, true); },
      escape: function () {
        if (!alive) return false;
        var v = views[cur];
        return !!(v && v.escape && v.escape());
      },
      destroy: function () {
        if (!alive) return;
        flush();
        alive = false;
        document.removeEventListener('keydown', onKey, true);
        Object.keys(views).forEach(function (k) { if (views[k].destroy) try { views[k].destroy(); } catch (e) { /* ignore */ } });
        if (root.parentNode) root.parentNode.removeChild(root);
        for (var i = LIVE.length - 1; i >= 0; i--) if (LIVE[i].api === api) LIVE.splice(i, 1);
      }
    };
    LIVE.push({ container: container, root: root, api: api });
    show(sget('tool') || 'scratchpad', true);
    return api;
  }

  var T = {
    tools: TOOLS.map(function (t) { return { id: t.id, label: t.label, title: t.title }; }),
    mount: mount,
    sketchBytes: sketchBytes,
    simplify: simplify,
    sketchSvg: sketchSvg,
    checkSketch: checkSketch,
    MAX_BYTES: MAX_BYTES,
    MAX_STROKES: MAX_STROKES,
    MAX_TEXTS: MAX_TEXTS,
    _pure: {
      utf8Len: utf8Len, rnd: rnd, cleanText: cleanText, cut: cut,
      pathD: pathD, lineD: lineD, pairs: pairs, sketchFrom: sketchFrom, fitSketch: fitSketch, normDoc: normDoc, packDoc: packDoc, LEVELS: LEVELS,
      normTf: normTf, tfApply: tfApply, tfMat: tfMat, tfCss: tfCss, tfTransform: tfTransform, svgUri: svgUri, withNs: withNs,
      calcNew: calcNew, calcKey: calcKey, calcShow: calcShow, calcUse: calcUse, calcEval: calcEval, calcFmt: calcFmt, group: group,
      isLeap: isLeap, daysIn: daysIn, weekday: weekday, parseYMD: parseYMD, addMonths: addMonths, monthGrid: monthGrid, fmtDate: fmtDate,
      parseHM: parseHM, fmt12: fmt12, partOfDay: partOfDay,
      caesar: caesar, a1z26Encode: a1z26Encode, a1z26Decode: a1z26Decode, morseEncode: morseEncode, morseDecode: morseDecode, isMorse: isMorse, MORSE: MORSE
    }
  };
  if (typeof window !== 'undefined') window.__KeepersTools = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})();
