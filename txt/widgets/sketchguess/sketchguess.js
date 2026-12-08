/* Sketch & Guess — a draw-and-guess party game for 3–10 players over invite links (or
 * several tabs of one browser, or one device passed around).
 *
 * A turn: the drawer picks one of three words (sealed to them alone), then draws while
 * everyone else watches the strokes arrive live and races to type the word. A right
 * guess shows only "Bea guessed it!"; that player's later messages stay with the
 * drawer and the others who got it until the turn ends. A near miss (one letter off,
 * a plural, the word inside a longer guess) earns a private "so close". Letters of the
 * word appear as hints over time. The turn ends when everyone has it or time runs out.
 *
 * Networking is the shared PartyNet layer (../partynet/partynet.js, loaded on first use,
 * listed in the manifest precache), host-authoritative: the host's device keeps the
 * game (PartyNet setSecret: the word never leaves it until the reveal), publishes a
 * public view (scores, chat, the hint mask), seals the word choices for the drawer, and
 * checks every guess (sealed intents to the host) against the word. Players listen to
 * every lane, so the drawer's strokes (PartyNet streams, public) and drawing ops (fill,
 * undo, clear: public intents) reach everyone straight from the drawer, about every
 * 60 ms. The host keeps the turn's stroke log too: a player who joins late or reloads
 * asks for it (a sealed snapshot), replays it, and goes on from there; a cheap checksum
 * in the public state tells everyone when their copy has drifted.
 *
 * The drawing is a log of ops (strokes and fills) on a fixed 800×600 paper, rasterized
 * by our own integer rasterizer at 2× (1600×1200 color indices), so every device draws
 * exactly the same pixels — and the bucket fill (a scanline fill on that raster) fills
 * exactly the same region everywhere. Strokes travel as quantized deltas (half a pixel)
 * in PartyNet stream chunks; logs are stored as zigzag varints in base64.
 *
 * Word packs (sketchguess-words.js, original) load on demand for the host. Finished
 * games go to this device's gallery (Cade.idbStore, capped); any drawing can be put in
 * the note (window.insertImageFile) or downloaded as a PNG, or the whole set as a sheet.
 *
 * Everything above the UI line is DOM-free and unit-tested by sketchguess.test.js.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;

  // =========================================================================
  // Constants
  // =========================================================================
  var W = 800, H = 600, RS = 2, RW = W * RS, RH = H * RS;   // logical paper, raster scale, raster size
  // The inks: index 0 is the paper (the eraser paints it). Okabe–Ito hues plus a few
  // drawing staples, each with a name for screen readers and tooltips.
  var INKS = [
    ['#ffffff', 'Paper'],
    ['#1f1f1f', 'Black'], ['#8a8a8a', 'Gray'], ['#8b5a2b', 'Brown'], ['#d55e00', 'Vermilion'],
    ['#e69f00', 'Orange'], ['#f0e442', 'Yellow'], ['#009e73', 'Green'], ['#56b4e9', 'Sky blue'],
    ['#0072b2', 'Blue'], ['#6a4c9c', 'Purple'], ['#cc79a7', 'Pink'], ['#f5c9a3', 'Peach']
  ];
  var PEN_R = [3, 6, 12, 24];      // raster radius by size (= logical diameter)
  var ERASER_R = [8, 14, 24, 40];
  var SIZE_NAMES = ['Fine', 'Medium', 'Bold', 'Huge'];
  var MAX_NUMS = 60000;            // numbers (x, y, pressure…) one turn's drawing may hold
  var MAX_OP_NUMS = 12000;         // … and one stroke
  var MIN_C = -64, MAX_X = RW + 63, MAX_Y = RH + 63;

  function clamp(v, a, b) { v = +v; return v !== v ? a : v < a ? a : v > b ? b : v; }
  function iclamp(v, a, b) { return Math.round(clamp(v, a, b)); }

  // =========================================================================
  // Codec — op logs as bytes (zigzag varints) and base64.
  //   stroke: [flags, color, n, x0, y0, (p0), dx1, dy1, (p1), …]
  //           flags = kind 0 | eraser 4 | pressure 8 | size << 4 | open 64
  //   fill:   [1, color, x, y]
  // Coordinates are raster units (half a logical pixel); deltas chain point to point.
  // =========================================================================
  var Codec = (function () {
    var V = 1;
    function zz(n) { return n >= 0 ? n * 2 : -n * 2 - 1; }
    function unzz(u) { return u % 2 ? -(u + 1) / 2 : u / 2; }
    function Out() { this.a = new Uint8Array(1024); this.n = 0; }
    Out.prototype.b = function (x) {
      if (this.n >= this.a.length) { var g = new Uint8Array(this.a.length * 2); g.set(this.a); this.a = g; }
      this.a[this.n++] = x;
    };
    Out.prototype.u = function (u) { while (u >= 128) { this.b((u % 128) | 128); u = Math.floor(u / 128); } this.b(u); };
    Out.prototype.s = function (v) { this.u(zz(v)); };
    function In(bytes) { this.a = bytes; this.i = 0; }
    In.prototype.more = function () { return this.i < this.a.length; };
    In.prototype.b = function () { if (this.i >= this.a.length) throw new Error('short'); return this.a[this.i++]; };
    In.prototype.u = function () {
      var r = 0, m = 1, x;
      do { x = this.b(); r += (x & 127) * m; m *= 128; } while (x & 128 && m < 34359738368);
      return r;
    };
    In.prototype.s = function () { return unzz(this.u()); };
    function strideOf(op) { return op.pr ? 3 : 2; }
    // opts.marker: an open stroke is written as its flags only (checksums: points still arriving)
    function write(out, op, marker) {
      if (op.t === 1) { out.b(1); out.b(op.c | 0); out.s(op.x | 0); out.s(op.y | 0); return; }
      var s = strideOf(op), p = op.pts, n = Math.floor(p.length / s);
      out.b((op.o ? 4 : 0) | (op.pr ? 8 : 0) | ((op.z & 3) << 4) | (op.cl ? 0 : 64));
      out.b(op.c | 0);
      if (marker && !op.cl) return;
      out.u(n);
      var px = 0, py = 0;
      for (var i = 0; i < n; i++) {
        var x = p[i * s], y = p[i * s + 1];
        out.s(x - px); out.s(y - py); px = x; py = y;
        if (s === 3) out.b(p[i * s + 2] & 15);
      }
    }
    function encodeBytes(ops, marker) {
      var out = new Out();
      out.b(V);
      for (var i = 0; i < ops.length; i++) write(out, ops[i], marker);
      return out.a.subarray(0, out.n);
    }
    function decodeBytes(bytes) {
      var r = new In(bytes), ops = [];
      if (!bytes || !bytes.length || r.b() !== V) return null;
      while (r.more()) {
        var f = r.b(), c = r.b();
        if ((f & 3) === 1) { ops.push({ t: 1, c: c, x: r.s(), y: r.s() }); continue; }
        if ((f & 3) !== 0) return null;
        var pr = f & 8 ? 1 : 0, s = pr ? 3 : 2, n = r.u(), pts = [], x = 0, y = 0;
        if (n > MAX_OP_NUMS) return null;
        for (var i = 0; i < n; i++) {
          x += r.s(); y += r.s(); pts.push(x, y);
          if (s === 3) pts.push(r.b() & 15);
        }
        ops.push({ t: 0, o: f & 4 ? 1 : 0, c: c, z: (f >> 4) & 3, pr: pr, pts: pts, cl: f & 64 ? 0 : 1 });
      }
      return ops;
    }
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', AI = {};
    for (var q = 0; q < 64; q++) AI[A.charAt(q)] = q;
    function b64(a) {
      var s = '', i = 0, n = a.length;
      for (; i + 2 < n; i += 3) { var v = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2]; s += A[v >> 18] + A[(v >> 12) & 63] + A[(v >> 6) & 63] + A[v & 63]; }
      if (n - i === 1) { var w = a[i] << 16; s += A[w >> 18] + A[(w >> 12) & 63] + '=='; }
      else if (n - i === 2) { var z = (a[i] << 16) | (a[i + 1] << 8); s += A[z >> 18] + A[(z >> 12) & 63] + A[(z >> 6) & 63] + '='; }
      return s;
    }
    function unb64(s) {
      s = String(s || '').replace(/=+$/, '');
      var out = new Uint8Array(Math.floor(s.length * 3 / 4)), o = 0, acc = 0, bits = 0;
      for (var i = 0; i < s.length; i++) {
        var v = AI[s.charAt(i)];
        if (v === undefined) return null;
        acc = (acc << 6) | v; bits += 6;
        if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 255; }
      }
      return out.subarray(0, o);
    }
    function fnv(bytes, h) {
      h = h === undefined ? 0x811c9dc5 : h;
      for (var i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
      return h >>> 0;
    }
    return {
      V: V, zz: zz, unzz: unzz, encodeBytes: encodeBytes, decodeBytes: decodeBytes, b64: b64, unb64: unb64, fnv: fnv,
      encode: function (ops) { return b64(encodeBytes(ops || [], false)); },
      decode: function (s) { var b = unb64(s); if (!b) return null; try { return decodeBytes(b); } catch (e) { return null; } },
      // checksum of a log: count + FNV of its bytes (open strokes as flags only)
      sum: function (ops) { return (ops || []).length + '.' + fnv(encodeBytes(ops || [], true)).toString(36); }
    };
  })();

  // =========================================================================
  // Raster — color indices (Uint8Array) with an optional RGBA mirror (Uint32Array over
  // an ImageData buffer). Integer-only geometry: the same ops give the same pixels on
  // every engine. Tracks a dirty rectangle for incremental blits.
  // =========================================================================
  var PAL32 = (function () {
    var a = new Uint32Array(INKS.length);
    INKS.forEach(function (k, i) {
      var h = parseInt(k[0].slice(1), 16);
      a[i] = ((255 << 24) | ((h & 255) << 16) | (((h >> 8) & 255) << 8) | ((h >> 16) & 255)) >>> 0;   // little-endian RGBA
    });
    return a;
  })();
  function Raster(w, h, rgba) {
    this.w = w; this.h = h;
    this.px = new Uint8Array(w * h);
    this.rgba = rgba || null;
    this.stack = new Int32Array(8192);
    this.dirtyAll();
    if (this.rgba) this.rgba.fill(PAL32[0]);
  }
  Raster.prototype.dirtyAll = function () { this.dx0 = 0; this.dy0 = 0; this.dx1 = this.w - 1; this.dy1 = this.h - 1; };
  Raster.prototype.mark = function (x0, y0, x1, y1) {
    if (x0 < this.dx0) this.dx0 = x0; if (y0 < this.dy0) this.dy0 = y0;
    if (x1 > this.dx1) this.dx1 = x1; if (y1 > this.dy1) this.dy1 = y1;
  };
  // → { x, y, w, h } of what changed since the last call, or null
  Raster.prototype.takeDirty = function () {
    if (this.dx1 < this.dx0) return null;
    var r = { x: this.dx0, y: this.dy0, w: this.dx1 - this.dx0 + 1, h: this.dy1 - this.dy0 + 1 };
    this.dx0 = this.w; this.dy0 = this.h; this.dx1 = -1; this.dy1 = -1;
    return r;
  };
  Raster.prototype.clear = function () { this.px.fill(0); if (this.rgba) this.rgba.fill(PAL32[0]); this.dirtyAll(); };
  Raster.prototype.load = function (px) {
    this.px.set(px);
    if (this.rgba) { var a = this.rgba, p = this.px; for (var i = 0; i < p.length; i++) a[i] = PAL32[p[i]]; }
    this.dirtyAll();
  };
  // A capsule: every pixel within r of the segment (ax,ay)–(bx,by). Exact integer test;
  // a row of a convex shape is one run, so each row stops at its run's end.
  Raster.prototype.seg = function (ax, ay, bx, by, r, c) {
    var w = this.w;
    var x0 = Math.max(0, Math.min(ax, bx) - r), x1 = Math.min(w - 1, Math.max(ax, bx) + r);
    var y0 = Math.max(0, Math.min(ay, by) - r), y1 = Math.min(this.h - 1, Math.max(ay, by) + r);
    if (x0 > x1 || y0 > y1) return;
    var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, r2 = r * r, rL = r2 * L2;
    var px = this.px, rgba = this.rgba, col = PAL32[c];
    for (var y = y0; y <= y1; y++) {
      var row = y * w, run = false, qy = y - ay, ey = y - by;
      for (var x = x0; x <= x1; x++) {
        var qx = x - ax, t = qx * dx + qy * dy, ok;
        if (L2 === 0 || t <= 0) ok = qx * qx + qy * qy <= r2;
        else if (t >= L2) { var ex = x - bx; ok = ex * ex + ey * ey <= r2; }
        else { var cr = qx * dy - qy * dx; ok = cr * cr <= rL; }
        if (ok) { px[row + x] = c; if (rgba) rgba[row + x] = col; run = true; }
        else if (run) break;
      }
    }
    this.mark(x0, y0, x1, y1);
  };
  // Scanline flood fill (4-connected) of the region of (x, y)'s color with c.
  Raster.prototype.fill = function (x, y, c) {
    var w = this.w, h = this.h;
    x = Math.round(x); y = Math.round(y);
    if (!(x >= 0 && y >= 0 && x < w && y < h)) return false;
    var px = this.px, rgba = this.rgba, col = PAL32[c], t = px[y * w + x];
    if (t === c) return false;
    var st = this.stack, sp = 0, minx = x, maxx = x, miny = y, maxy = y;
    st[sp++] = y * w + x;
    while (sp) {
      var i = st[--sp];
      if (px[i] !== t) continue;
      var yy = (i / w) | 0, row = yy * w, l = i - row, r = l;
      while (l > 0 && px[row + l - 1] === t) l--;
      while (r < w - 1 && px[row + r + 1] === t) r++;
      for (var k = l; k <= r; k++) { px[row + k] = c; if (rgba) rgba[row + k] = col; }
      if (l < minx) minx = l; if (r > maxx) maxx = r; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy;
      for (var d = -1; d <= 1; d += 2) {
        var ny = yy + d;
        if (ny < 0 || ny >= h) continue;
        var nrow = ny * w, inRun = false;
        for (var k2 = l; k2 <= r; k2++) {
          if (px[nrow + k2] === t) {
            if (!inRun) {
              if (sp >= st.length) { var g = new Int32Array(st.length * 2); g.set(st); st = this.stack = g; }
              st[sp++] = nrow + k2; inRun = true;
            }
          } else inRun = false;
        }
      }
    }
    this.mark(minx, miny, maxx, maxy);
    return true;
  };
  Raster.prototype.hash = function () { return Codec.fnv(this.px); };

  // ---- strokes on a raster: smoothed through the midpoints (quadratic pieces). A stroke is
  // drawn piece by piece as its points arrive; drawing it all at once gives the same pixels.
  function strokeR(op, i) {
    var base = op.o ? ERASER_R[op.z & 3] : PEN_R[op.z & 3];
    if (!op.pr) return base;
    return Math.max(1, (base * (6 + (op.pts[i * 3 + 2] & 15)) + 8) >> 4);
  }
  function lineR(R, x0, y0, x1, y1, ra, rb, c) {
    var X0 = Math.round(x0), Y0 = Math.round(y0), X1 = Math.round(x1), Y1 = Math.round(y1);
    if (ra === rb) { R.seg(X0, Y0, X1, Y1, ra, c); return; }
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(X1 - X0), Math.abs(Y1 - Y0)) / Math.max(3, Math.min(ra, rb) >> 1))), px = X0, py = Y0, pr = ra;
    for (var s = 1; s <= n; s++) {
      var t = s / n, X = Math.round(x0 + (x1 - x0) * t), Y = Math.round(y0 + (y1 - y0) * t), r = Math.round(ra + (rb - ra) * t);
      R.seg(px, py, X, Y, Math.max(pr, r), c); px = X; py = Y; pr = r;
    }
  }
  function quadR(R, ax, ay, bx, by, cx, cy, ra, rb, c) {
    var len = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) + Math.max(Math.abs(cx - bx), Math.abs(cy - by));
    var n = Math.max(1, Math.ceil(len / Math.max(3, Math.min(ra, rb) >> 1))), px = Math.round(ax), py = Math.round(ay), pr = ra;
    for (var s = 1; s <= n; s++) {
      var t = s / n, u = 1 - t;
      var X = Math.round(u * u * ax + 2 * u * t * bx + t * t * cx), Y = Math.round(u * u * ay + 2 * u * t * by + t * t * cy);
      var r = Math.round(ra + (rb - ra) * t);
      R.seg(px, py, X, Y, Math.max(pr, r), c); px = X; py = Y; pr = r;
    }
  }
  // piece j (1 ≤ j < n): drawn once point j exists
  function pieceR(R, op, j) {
    var s = op.pr ? 3 : 2, p = op.pts, c = op.o ? 0 : op.c;
    if (j === 1) {
      var r0 = strokeR(op, 0), r1 = strokeR(op, 1);
      lineR(R, p[0], p[1], (p[0] + p[s]) / 2, (p[1] + p[s + 1]) / 2, r0, (r0 + r1) >> 1, c);
      return;
    }
    var a = (j - 2) * s, b = (j - 1) * s, d = j * s;
    var ra = (strokeR(op, j - 2) + strokeR(op, j - 1)) >> 1, rb = (strokeR(op, j - 1) + strokeR(op, j)) >> 1;
    quadR(R, (p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2, p[b], p[b + 1], (p[b] + p[d]) / 2, (p[b + 1] + p[d + 1]) / 2, ra, rb, c);
  }
  // the end of a finished stroke: a dot, or the last half-segment to its final point
  function tailR(R, op) {
    var s = op.pr ? 3 : 2, p = op.pts, n = Math.floor(p.length / s), c = op.o ? 0 : op.c;
    if (n < 1) return;
    if (n === 1) { R.seg(p[0], p[1], p[0], p[1], strokeR(op, 0), c); return; }
    var a = (n - 2) * s, b = (n - 1) * s, rb = strokeR(op, n - 1);
    lineR(R, (p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2, p[b], p[b + 1], (strokeR(op, n - 2) + rb) >> 1, rb, c);
  }

  // =========================================================================
  // Drawing — one turn's op log, built from the drawer's events (or a snapshot).
  //   D = { k, ops, st: { streamId: opIndex } (open strokes), wm: newest event n seen,
  //         nums, rev, low }   rev/low tell a Painter what an undo/clear/rebase threw away.
  //   stroke op { t: 0, o (eraser), c, z, pr, pts: [x, y, (p)…], cl, sid, q (next chunk) }
  //   fill op   { t: 1, c, x, y }
  // Events: '~' stream chunks { s, q, p, m: { k, o, c, z, p } on the first, e on the last },
  // 'fill' { k, x, y, c }, 'undo' { k }, 'clear' { k }.
  // =========================================================================
  var Drawing = (function () {
    // (A drawing in the host's kept game serializes as a compact snapshot: see revive.)
    function create(k) { return { k: k || 0, ops: [], st: {}, wm: 0, nums: 0, rev: 0, low: Infinity, sumK: '', sumV: '', toJSON: toJSON }; }
    function toJSON() { return { $s: snapshot(this) }; }
    function revive(o) { return o && o.$s ? fromSnapshot(o.$s) : o && Array.isArray(o.ops) ? fromSnapshot(snapshot(o)) : null; }
    function cut(D, keep) { D.rev++; if (keep < D.low) D.low = keep; }
    function newStroke(meta, sid) {
      meta = meta || {};
      return { t: 0, o: meta.o ? 1 : 0, c: meta.o ? 0 : iclamp(meta.c, 1, INKS.length - 1), z: iclamp(meta.z, 0, 3), pr: meta.p ? 1 : 0,
        pts: [], cl: 0, sid: String(sid || '').slice(0, 48), q: 0 };
    }
    // Append points (first absolute, then deltas) within the caps → how many numbers were taken
    function addPts(D, op, a, abs) {
      var s = op.pr ? 3 : 2, n0 = op.pts.length;
      if (!Array.isArray(a)) return 0;
      for (var i = 0; i + s - 1 < a.length; i += s) {
        if (D.nums + s > MAX_NUMS || op.pts.length + s > MAX_OP_NUMS) { op.full = 1; break; }
        var L = op.pts.length, x, y;
        if (!L || abs) { x = iclamp(a[i], MIN_C, MAX_X); y = iclamp(a[i + 1], MIN_C, MAX_Y); }
        else { x = iclamp(op.pts[L - s] + Math.round(+a[i] || 0), MIN_C, MAX_X); y = iclamp(op.pts[L - s + 1] + Math.round(+a[i + 1] || 0), MIN_C, MAX_Y); }
        op.pts.push(x, y);
        if (s === 3) op.pts.push(iclamp(a[i + 2], 0, 15));
        D.nums += s;
      }
      return op.pts.length - n0;
    }
    function closeOp(D, op) { if (op.cl) return; op.cl = 1; if (op.sid && D.ops[D.st[op.sid]] === op) delete D.st[op.sid]; }
    // A stream chunk → 'add' (a new stroke) | 'pts' | 'end' | null
    function chunk(D, sid, q, meta, pts, end) {
      var idx = D.st[sid], op, res = 'pts';
      if (idx === undefined) {
        if (q !== 0 || !meta || meta.k !== D.k) return null;
        op = newStroke(meta, sid);
        D.ops.push(op); D.st[sid] = D.ops.length - 1;
        res = 'add';
      } else op = D.ops[idx];
      if (!op || op.cl || op.lo) return null;     // lo: the drawer's own stroke, drawn as it was made
      if (q < op.q) return null;
      if (q > op.q) { (op.buf = op.buf || {})[q] = [pts, end]; return null; }
      addPts(D, op, pts); op.q = q + 1;
      if (end) { closeOp(D, op); res = 'end'; }
      while (!op.cl && op.buf && op.buf[op.q]) {
        var b = op.buf[op.q]; delete op.buf[op.q];
        addPts(D, op, b[0]); op.q++;
        if (b[1]) { closeOp(D, op); res = 'end'; }
      }
      if (op.cl) delete op.buf;
      return res;
    }
    function fill(D, d) {
      if (D.ops.length >= 4000) return null;
      D.ops.push({ t: 1, c: iclamp(d.c, 0, INKS.length - 1), x: iclamp(d.x, 0, RW - 1), y: iclamp(d.y, 0, RH - 1) });
      return 'add';
    }
    function popOp(D) {
      if (!D.ops.length) return null;
      var op = D.ops.pop();
      if (op.sid && D.st[op.sid] === D.ops.length) delete D.st[op.sid];
      if (op.t === 0) D.nums -= op.pts.length;
      cut(D, D.ops.length);
      return 'reset';
    }
    function clear(D) {
      if (!D.ops.length) return null;
      D.ops = []; D.st = {}; D.nums = 0;
      cut(D, 0);
      return 'reset';
    }
    // One event from the drawer → what changed ('add' | 'pts' | 'end' | 'reset') or null.
    function apply(D, ev, drawer) {
      if (!ev || ev.by !== drawer || ev.sealed) return null;
      var d = ev.d && typeof ev.d === 'object' ? ev.d : {}, r = null;
      if (ev.type === '~') r = chunk(D, ev.by + '/' + d.s, +d.q || 0, d.m, d.p, !!d.e);
      else if (d.k === D.k) {
        if (ev.type === 'fill') r = fill(D, d);
        else if (ev.type === 'undo') r = popOp(D);
        else if (ev.type === 'clear') r = clear(D);
      }
      if (typeof ev.n === 'number' && ev.n > D.wm && /^(~|fill|undo|clear)$/.test(ev.type)) D.wm = ev.n;
      return r;
    }
    // ---- the drawer's own stroke, drawn as it is made (its chunks are then skipped)
    function begin(D, sid, meta) {
      var op = newStroke(meta, sid);
      op.lo = 1;
      D.ops.push(op); D.st[op.sid] = D.ops.length - 1;
      return op;
    }
    function point(D, op, x, y, p) {
      var a = op.pr ? [x, y, p] : [x, y];
      return addPts(D, op, a, true) > 0;
    }
    function owns(D, op) { return !!op && D.ops[D.st[op.sid]] === op; }
    // ---- snapshots: the whole log (open strokes included) plus where their streams stand
    function snapshot(D) {
      var open = [];
      D.ops.forEach(function (op) { if (op.t === 0 && !op.cl) open.push([op.sid, op.q || 0]); });
      return { k: D.k, d: Codec.encode(D.ops), s: open, wm: D.wm };
    }
    function fromSnapshot(sn) {
      var D = create(sn && sn.k), ops = sn ? Codec.decode(sn.d) : null;
      if (!ops) return D;
      var open = Array.isArray(sn.s) ? sn.s : [], oi = 0;
      ops.forEach(function (op) {
        if (op.t === 0) {
          D.nums += op.pts.length;
          if (!op.cl) {
            var o = open[oi++] || [];
            op.sid = String(o[0] || ''); op.q = +o[1] || 0;
            if (op.sid) D.st[op.sid] = D.ops.length;
          }
        }
        D.ops.push(op);
      });
      D.wm = +sn.wm || 0;
      return D;
    }
    function fromLog(k, d) { var D = fromSnapshot({ k: k, d: d, s: [], wm: 0 }); D.ops.forEach(function (op) { if (op.t === 0) op.cl = 1; }); D.st = {}; return D; }
    // The checksum everyone compares (cached on the log's shape).
    function sum(D) {
      var closed = 0;
      for (var i = 0; i < D.ops.length; i++) if (D.ops[i].t === 1 || D.ops[i].cl) closed++;
      var key = D.rev + ':' + D.ops.length + ':' + closed + ':' + D.nums;
      if (D.sumK !== key) { D.sumK = key; D.sumV = Codec.sum(D.ops); }
      return D.sumV;
    }
    function closeAll(D) { D.ops.forEach(function (op) { if (op.t === 0) { closeOp(D, op); delete op.buf; } }); D.st = {}; }
    function isEv(ev) { return !!ev && (ev.type === '~' || ev.type === 'fill' || ev.type === 'undo' || ev.type === 'clear'); }
    return { create: create, apply: apply, begin: begin, point: point, close: closeOp, closeAll: closeAll, owns: owns, snapshot: snapshot,
      fromSnapshot: fromSnapshot, fromLog: fromLog, revive: revive, sum: sum, chunk: chunk, isEv: isEv };
  })();

  // =========================================================================
  // Painter — keeps a Raster caught up with a Drawing: a cursor (op, point) walks the log;
  // live drawing and a long replay are the same walk, the replay just spans more frames.
  // An undo/clear/rebase rewinds to a checkpoint (a copy of the raster every few ops).
  // =========================================================================
  function Painter(R) { this.R = R; this.D = null; this.rev = -1; this.i = 0; this.n = 0; this.cps = []; this.pool = []; }
  Painter.prototype.reset = function () { this.R.clear(); this.i = 0; this.n = 0; this.dropCps(0); };
  Painter.prototype.dropCps = function (keep) {
    var self = this;
    this.cps = this.cps.filter(function (cp) { if (cp.count > keep) { self.pool.push(cp.px); return false; } return true; });
  };
  Painter.prototype.rewind = function (keep) {
    if (this.i < keep || (this.i === keep && this.n === 0)) return;    // nothing drawn was thrown away
    this.dropCps(keep);
    var cp = this.cps[this.cps.length - 1];
    if (cp) { this.R.load(cp.px); this.i = cp.count; this.n = 0; } else { this.R.clear(); this.i = 0; this.n = 0; }
  };
  Painter.prototype.checkpoint = function () {
    if (this.i % 12 || !this.i) return;
    var px = this.pool.pop();
    if (!px || px.length !== this.R.px.length) px = new Uint8Array(this.R.px.length);
    px.set(this.R.px);
    this.cps.push({ count: this.i, px: px });
    if (this.cps.length > 3) this.pool.push(this.cps.shift().px);
  };
  // Draw what's missing; with a budget (ms, and a clock) stop early → true when caught up.
  Painter.prototype.sync = function (D, budget, clock) {
    if (this.D !== D) { this.D = D; this.rev = D.rev; D.low = Infinity; this.reset(); }
    else if (this.rev !== D.rev) { var keep = D.low; D.low = Infinity; this.rev = D.rev; this.rewind(keep); }
    var t0 = budget ? clock() : 0, ops = D.ops, R = this.R, work = 0;
    while (this.i < ops.length) {
      var op = ops[this.i];
      if (op.t === 1) { R.fill(op.x, op.y, op.c); this.i++; this.n = 0; this.checkpoint(); work += 40; }
      else {
        var s = op.pr ? 3 : 2, np = Math.floor(op.pts.length / s);
        while (this.n < np) { if (this.n >= 1) { pieceR(R, op, this.n); work++; } this.n++; }
        if (!op.cl) break;
        tailR(R, op); this.i++; this.n = 0; this.checkpoint(); work++;
      }
      if (budget && work > 60) { work = 0; if (clock() - t0 > budget) return this.i >= ops.length; }
    }
    return true;
  };
  Painter.prototype.done = function (D) {
    if (this.D !== D || this.rev !== D.rev) return false;
    if (this.i < D.ops.length - 1) return false;
    if (this.i === D.ops.length) return true;
    var op = D.ops[this.i];
    return op.t === 0 && !op.cl && this.n >= Math.floor(op.pts.length / (op.pr ? 3 : 2));
  };
  // Render a whole log onto a raster at once (thumbnails, PNGs, tests).
  function renderOps(R, ops) { var P = new Painter(R); P.sync({ k: 0, ops: ops || [], rev: 0, low: Infinity }); return R; }

  // =========================================================================
  // Words — normalizing, matching guesses, masking, building the pool, picking fairly.
  // =========================================================================
  var Words = (function () {
    var ART = { a: 1, an: 1, the: 1 };
    // letters of any alphabet (Unicode property escapes where the engine has them)
    function re(src, flags, alt) { try { return new RegExp(src, flags); } catch (e) { return alt; } }
    var ALNUM = 'a-z0-9\\u00c0-\\u024f\\u0370-\\u03ff\\u0400-\\u04ff';
    var TOK = re('[\\p{L}\\p{N}]+', 'gu', new RegExp('[' + ALNUM + ']+', 'gi'));
    var NONW = re('[^\\p{L}\\p{N}]+', 'u', new RegExp('[^' + ALNUM + ']+', 'i'));
    var ISW = re('[\\p{L}\\p{N}]', 'u', new RegExp('[' + ALNUM + ']', 'i'));
    var JUNK = re('[^\\p{L}\\p{N} \'\\u2019-]', 'gu', new RegExp('[^' + ALNUM + ' \'\\u2019-]', 'gi'));
    var MARKS = new RegExp('[\\u0300-\\u036f]', 'g');
    function deaccent(s) { s = String(s == null ? '' : s); return s.normalize ? s.normalize('NFD').replace(MARKS, '') : s; }
    function tokens(s) { return deaccent(s).toLowerCase().replace(/['’]/g, '').split(NONW).filter(Boolean); }
    function core(t) { var c = t.filter(function (x) { return !ART[x]; }); return c.length ? c : t; }
    function compact(s) { return core(tokens(s)).join(''); }
    // a is a plural of b
    function plural(a, b) {
      if (!a || !b || a.length <= b.length) return false;
      if (a === b + 's' || a === b + 'es') return true;
      if (/[^aeiou]y$/.test(b) && a === b.slice(0, -1) + 'ies') return true;
      if (/f$/.test(b) && a === b.slice(0, -1) + 'ves') return true;
      if (/fe$/.test(b) && a === b.slice(0, -2) + 'ves') return true;
      return false;
    }
    // optimal string alignment distance ≤ 1 (one substitution, insertion, deletion or swap)
    function edit1(a, b) {
      if (a === b) return true;
      var la = a.length, lb = b.length;
      if (Math.abs(la - lb) > 1) return false;
      var i = 0;
      while (i < la && i < lb && a.charAt(i) === b.charAt(i)) i++;
      if (la === lb) {
        if (a.slice(i + 1) === b.slice(i + 1)) return true;
        return a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.slice(i + 2) === b.slice(i + 2);
      }
      return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
    }
    function stems(t) {
      var out = [t], b;
      if (t.length > 4 && /ing$/.test(t)) { b = t.slice(0, -3); out.push(b, b + 'e'); if (/(.)\1$/.test(b)) out.push(b.slice(0, -1)); }
      if (t.length > 3 && /ed$/.test(t)) { b = t.slice(0, -2); out.push(b, b + 'e'); if (/(.)\1$/.test(b)) out.push(b.slice(0, -1)); if (/i$/.test(b)) out.push(b.slice(0, -1) + 'y'); }
      if (t.length > 3 && /ies$/.test(t)) out.push(t.slice(0, -3) + 'y');
      if (t.length > 3 && /es$/.test(t)) out.push(t.slice(0, -2));
      if (t.length > 2 && /s$/.test(t)) out.push(t.slice(0, -1));
      return out;
    }
    function stemEq(gt, wt) {
      if (gt.length !== wt.length) return false;
      for (var i = 0; i < gt.length; i++) {
        if (gt[i] !== wt[i] && stems(gt[i]).indexOf(wt[i]) < 0 && stems(wt[i]).indexOf(gt[i]) < 0) return false;
      }
      return true;
    }
    // 'yes' (the word), 'close' (a near miss, or the word inside a longer guess) or 'no'
    function match(guess, word) {
      var wt = core(tokens(word)), wc = wt.join('');
      var gt = core(tokens(guess)), gc = gt.join('');
      if (!wc || !gc) return 'no';
      if (gc === wc) return 'yes';
      if (contains(gt, wc)) return 'close';
      if (plural(gc, wc) || plural(wc, gc)) return 'close';
      if (wc.length >= 3 && edit1(gc, wc)) return 'close';
      if (stemEq(gt, wt)) return 'close';
      return 'no';
    }
    // the word as a run of whole tokens, or (4+ letters) at either end of one token
    function contains(gt, wc) {
      for (var i = 0; i < gt.length; i++) {
        var t = gt[i];
        if (wc.length >= 4 && t.length > wc.length && (t.slice(0, wc.length) === wc || t.slice(-wc.length) === wc)) return true;
        var acc = '';
        for (var j = i; j < gt.length && acc.length < wc.length; j++) { acc += gt[j]; if (acc === wc) return true; }
      }
      return false;
    }
    // Hide the word(s) in a message: runs of whole tokens that spell a word (or its plural),
    // spelled-out letters included, and tokens that contain a word of 4+ letters.
    function mask(text, words) {
      text = String(text == null ? '' : text);
      var ws = [];
      (words || []).forEach(function (w) {
        var t = tokens(w), c = core(t).join(''), r = t.join('');
        if (c) ws.push({ c: c, r: r, n: Math.max(c.length, r.length) });
      });
      if (!ws.length) return text;
      var toks = [], m;
      TOK.lastIndex = 0;
      while ((m = TOK.exec(text))) toks.push({ a: m.index, b: m.index + m[0].length, t: tokens(m[0]).join('') });
      var spans = [];
      var hit = function (s, w) { return s === w.c || s === w.r || plural(s, w.c) || plural(s, w.r); };
      ws.forEach(function (w) {
        for (var i = 0; i < toks.length; i++) {
          if (w.c.length >= 4 && toks[i].t.indexOf(w.c) >= 0) { spans.push([toks[i].a, toks[i].b, w.c.length]); continue; }
          var all = '', skip = '';
          for (var j = i; j < toks.length && skip.length <= w.n + 3; j++) {
            var tj = toks[j].t;
            all += tj;
            if (!(ART[tj] && j > i)) skip += tj;
            if (hit(all, w) || hit(skip, w)) { spans.push([toks[i].a, toks[j].b, w.c.length]); break; }
          }
        }
      });
      if (!spans.length) return text;
      spans.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
      var out = text, lastA = Infinity;
      spans.forEach(function (s) {
        if (s[1] > lastA) return;
        out = out.slice(0, s[0]) + new Array(Math.min(s[2], 16) + 1).join('•') + out.slice(s[1]);
        lastA = s[0];
      });
      return out;
    }
    // A pasted list → clean words (letters of any alphabet, spaces, hyphens, apostrophes)
    function parseList(text) {
      var out = [], seen = {};
      String(text || '').split(/[\n,;]+/).forEach(function (raw) {
        var w = String(raw).replace(/[\u0000-\u001f]/g, ' ').replace(JUNK, '').replace(/\s+/g, ' ').trim().toLowerCase();
        w = w.replace(/^[-' ]+|[-' ]+$/g, '');
        var c = compact(w);
        if (w.length < 2 || w.length > 30 || c.length < 2 || seen[c] || out.length >= 300) return;
        seen[c] = 1; out.push(w);
      });
      return out;
    }
    function packList(p) {
      var out = [];
      (p.w || []).forEach(function (s, ti) {
        String(s || '').split(',').forEach(function (w) { w = w.trim(); if (w) out.push({ w: w, t: ti + 1 }); });
      });
      return out;
    }
    // Every candidate for these settings: { w, t } (t 0: a custom word, any tier)
    function pool(packs, cfg) {
      var out = [], seen = {};
      var add = function (x) { var c = compact(x.w); if (c && !seen[c]) { seen[c] = 1; out.push(x); } };
      var custom = (cfg && cfg.custom) || [];
      if (!(cfg && cfg.only && custom.length)) (packs || []).forEach(function (p) { if (!cfg || cfg.packs.indexOf(p.id) >= 0) packList(p).forEach(add); });
      custom.forEach(function (w) { add({ w: w, t: 0 }); });
      return out;
    }
    function counts(packs, cfg) {
      var by = {};
      (packs || []).forEach(function (p) {
        var c = [0, 0, 0, 0];
        packList(p).forEach(function (x) { c[x.t]++; });
        by[p.id] = c;
      });
      return by;
    }
    var WANT = { easy: [1], medium: [2], hard: [3] };
    // Three distinct words: none used this game, recent ones avoided while there's enough,
    // by difficulty ('mixed': one of each tier where possible).
    function pick(list, cfg, used, recent, rng, n) {
      n = n || 3; rng = rng || Math.random;
      used = used || {}; recent = recent || {};
      var avail = list.filter(function (x) { return !used[compact(x.w)]; });
      var fresh = avail.filter(function (x) { return !recent[compact(x.w)]; });
      var base = fresh.length >= Math.max(n * 3, 6) ? fresh : avail;
      var out = [], taken = {};
      function take(cands) {
        cands = cands.filter(function (x) { return !taken[x.w]; });
        if (!cands.length) return false;
        var x = cands[Math.floor(rng() * cands.length) % cands.length];
        taken[x.w] = 1; out.push({ w: x.w, t: x.t });
        return true;
      }
      function tier(ts) { return base.filter(function (x) { return x.t === 0 || ts.indexOf(x.t) >= 0; }); }
      var diff = (cfg && cfg.diff) || 'mixed';
      if (diff === 'mixed') {
        [[1], [2], [3]].forEach(function (ts) { if (out.length < n) take(tier(ts)) || take(base); });
      } else {
        var want = WANT[diff] || [1, 2, 3], near = diff === 'medium' ? [1, 3] : diff === 'hard' ? [2] : [2];
        while (out.length < n && (take(tier(want)) || take(tier(want.concat(near))) || take(base) || take(avail))) { /* next */ }
      }
      while (out.length < n && take(avail)) { /* fill */ }
      return out;
    }
    // Hints: how many letters show over the turn, and when (fractions of the time)
    function hintCount(L) { return L <= 2 ? 0 : L <= 5 ? 1 : L <= 8 ? 2 : L <= 12 ? 3 : 4; }
    function hintFracs(R) { var a = []; for (var i = 0; i < R; i++) a.push(0.35 + 0.5 * (i + 1) / (R + 1)); return a; }
    function letterIdx(word) { var a = []; for (var i = 0; i < word.length; i++) if (ISW.test(word.charAt(i))) a.push(i); return a; }
    function hintMask(word, shown) {
      var s = '';
      for (var i = 0; i < word.length; i++) {
        var ch = word.charAt(i);
        s += ISW.test(ch) ? (shown[i] ? ch : '_') : ch;
      }
      return s;
    }
    return { deaccent: deaccent, tokens: tokens, compact: compact, plural: plural, edit1: edit1, stems: stems, match: match,
      mask: mask, parseList: parseList, packList: packList, pool: pool, counts: counts, pick: pick,
      hintCount: hintCount, hintFracs: hintFracs, letterIdx: letterIdx, hintMask: hintMask };
  })();

  // =========================================================================
  // Model — the host's game. Phases: lobby → pick → draw → reveal → … → end.
  // The host runs it; everyone renders view() (public) and privateFor(pid).
  // =========================================================================
  var Model = (function () {
    var MIN_PLAYERS = 3, MAX_PLAYERS = 10, MAX_ROUNDS = 10;
    var TIMES = [60, 80, 100, 120], DIFFS = ['easy', 'medium', 'hard', 'mixed'];
    var PACK_IDS = ['easy', 'medium', 'hard', 'animals', 'food', 'objects', 'actions', 'places'];
    var PICK_MS = 15000, REVEAL_MS = 7000, SHORT_REVEAL_MS = 3500, AWAY_MS = 20000;
    var MAX_CHAT = 60, MAX_MSG = 100, MAX_INNER = 40, MAX_NOTES = 20, DRAWER_MAX = 250;

    function defaults() { return { rounds: 3, time: 80, diff: 'mixed', packs: PACK_IDS.slice(), custom: [], only: false, hints: true }; }
    function cleanCfg(c, prev) {
      var d = prev || defaults(), o = {};
      c = c && typeof c === 'object' ? c : {};
      function pick(k) { return c[k] !== undefined ? c[k] : d[k]; }
      o.rounds = iclamp(pick('rounds'), 1, MAX_ROUNDS);
      var t = +pick('time');
      o.time = TIMES.indexOf(t) >= 0 ? t : 80;
      o.diff = DIFFS.indexOf(pick('diff')) >= 0 ? pick('diff') : 'mixed';
      var packs = Array.isArray(pick('packs')) ? pick('packs').filter(function (p, i, a) { return PACK_IDS.indexOf(p) >= 0 && a.indexOf(p) === i; }) : d.packs;
      o.packs = PACK_IDS.filter(function (p) { return packs.indexOf(p) >= 0; });
      var cu = pick('custom');
      o.custom = Array.isArray(cu) ? Words.parseList(cu.join('\n')) : typeof cu === 'string' ? Words.parseList(cu) : [];
      o.only = !!pick('only') && o.custom.length > 0;
      o.hints = pick('hints') !== false;
      if (!o.packs.length && !o.custom.length) o.packs = ['easy'];
      return o;
    }
    function create(cfg) {
      return { v: 1, phase: 'lobby', cfg: cleanCfg(cfg), game: 1, names: {}, scores: {}, order: [], queue: [], round: 0, turn: 0, k: 0,
        drawer: null, choices: [], word: '', tier: 0, pickAt: 0, started: 0, deadline: 0, until: 0, guessed: [], elig: {},
        hint: { o: [], at: [], n: 0 }, chat: [], inner: [], notes: {}, pts: {}, why: '', used: [], gal: [], dr: null, mn: 0,
        locked: false, began: 0, ended: 0 };
    }
    function ids(players) { return (players || []).map(function (p) { return p.id; }); }
    function note(G, players) { (players || []).forEach(function (p) { G.names[p.id] = { n: String(p.name || 'Player').slice(0, 24), c: p.hex || '#777777' }; }); }
    function round5(v) { return Math.round(v / 5) * 5; }
    function guessPoints(order, frac) { return round5(40 + 160 * clamp(frac, 0, 1) + ([60, 45, 30, 15][order] || 0)); }
    function drawerPoints(n, elig) { return elig > 0 ? round5(DRAWER_MAX * Math.min(n, elig) / elig) : 0; }
    function say(G, m) { m.i = ++G.mn; G.chat.push(m); if (G.chat.length > MAX_CHAT * 2) G.chat.splice(0, G.chat.length - MAX_CHAT); return m; }
    function sys(G, e, extra) { var m = { t: 's', e: e }; for (var k in extra || {}) m[k] = extra[k]; return say(G, m); }
    function online(players) { return (players || []).filter(function (p) { return p.on !== false; }); }
    function guessedBy(G, pid) { for (var i = 0; i < G.guessed.length; i++) if (G.guessed[i].p === pid) return G.guessed[i]; return null; }

    function setCfg(G, c) { if (G.phase !== 'lobby') return 'only in the lobby'; G.cfg = cleanCfg(c, G.cfg); return true; }
    function start(G, players, now, picker, rng) {
      if (G.phase !== 'lobby') return 'not in the lobby';
      if ((players || []).length < MIN_PLAYERS) return 'needs ' + MIN_PLAYERS + ' players';
      G.names = {}; note(G, players);
      G.scores = {}; ids(players).forEach(function (p) { G.scores[p] = 0; });
      G.order = ids(players); G.queue = G.order.slice(); G.round = 0; G.turn = 0;
      G.used = []; G.gal = []; G.chat = []; G.began = now; G.ended = 0;
      sys(G, 'round', { n: 1, of: G.cfg.rounds });
      return beginTurn(G, now, players, picker, rng);
    }
    // The next drawer in the round's queue (rounds re-queue everyone still here).
    // A player who has been offline a while loses this round's turn (back in the queue next round).
    function beginTurn(G, now, players, picker, rng) {
      var here = ids(players), d = null;
      var gone = {};
      (players || []).forEach(function (p) { if (p.away && p.away > AWAY_MS / 2) gone[p.id] = 1; });
      for (var pass = 0; pass < 2 && !d; pass++) {
        while (G.queue.length && !d) { var c = G.queue.shift(); if (here.indexOf(c) >= 0 && !gone[c]) d = c; }
        if (!d) {
          if (pass === 0 && G.turn > 0) {
            G.round++;
            if (G.round >= G.cfg.rounds) { finish(G, now); return true; }
            sys(G, 'round', { n: G.round + 1, of: G.cfg.rounds });
          }
          G.queue = G.order.filter(function (p) { return here.indexOf(p) >= 0; });
        }
      }
      if (!d) { finish(G, now); return true; }
      var ch = picker ? picker(G) : [];
      if (!ch || !ch.length) { finish(G, now); return 'no words'; }
      G.turn++; G.k = G.game * 1000 + G.turn;
      G.phase = 'pick'; G.drawer = d; G.choices = ch.slice(0, 3); G.word = ''; G.tier = 0;
      G.pickAt = now + PICK_MS; G.started = 0; G.deadline = 0; G.until = 0;
      G.guessed = []; G.elig = {}; G.hint = { o: [], at: [], n: 0 }; G.inner = []; G.notes = {}; G.pts = {}; G.why = ''; G.dr = null;
      sys(G, 'pick', { p: d });
      return true;
    }
    function pick(G, pid, i, now, players, rng) {
      if (G.phase !== 'pick') return 'not now';
      if (pid !== G.drawer) return 'not your turn';
      i = Math.floor(+i);
      if (!(i >= 0 && i < G.choices.length)) return 'invalid';
      var c = G.choices[i];
      G.word = c.w; G.tier = c.t; G.used.push(c.w);
      G.phase = 'draw'; G.started = now; G.deadline = now + G.cfg.time * 1000; G.pickAt = 0;
      G.elig = {};
      ids(players).forEach(function (p) { if (p !== G.drawer) G.elig[p] = 1; });
      var letters = Words.letterIdx(G.word), R = G.cfg.hints ? Words.hintCount(letters.length) : 0, ord = letters.slice();
      rng = rng || Math.random;
      for (var j = ord.length - 1; j > 0; j--) { var r = Math.floor(rng() * (j + 1)) % (j + 1), tmp = ord[j]; ord[j] = ord[r]; ord[r] = tmp; }
      G.hint = { o: ord.slice(0, R), at: Words.hintFracs(R).map(function (f) { return G.started + Math.round(f * G.cfg.time * 1000); }), n: 0 };
      G.dr = Drawing.create(G.k);
      sys(G, 'draw', { p: G.drawer, n: Words.letterIdx(G.word).length });
      return true;
    }
    function present(G, players) { var h = ids(players); return h; }
    function allGuessed(G, players) {
      if (G.phase !== 'draw' || !G.guessed.length) return false;
      var on = online(players).filter(function (p) { return p.id !== G.drawer; });
      if (!on.length) return false;
      return on.every(function (p) { return !!guessedBy(G, p.id); });
    }
    function correct(G, pid, c, now, players) {
      var order = G.guessed.length, frac = (G.deadline - now) / (G.cfg.time * 1000), s = guessPoints(order, frac);
      G.guessed.push({ p: pid, at: now, s: s });
      G.elig[pid] = 1;
      G.pts[pid] = s; G.scores[pid] = (G.scores[pid] || 0) + s;
      say(G, { t: 'ok', p: pid, c: c, s: s });
      if (allGuessed(G, players)) endTurn(G, 'all', now);
      return true;
    }
    function cleanMsg(x) { return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_MSG); }
    function cleanC(c) { return typeof c === 'string' && /^[a-z0-9]{1,12}$/.test(c) ? c : ''; }
    // A chat line or a guess: the host decides what it is and who sees it.
    function message(G, pid, d, now, players) {
      var x = cleanMsg(d && d.x), c = cleanC(d && d.c);
      if (!x) return 'empty';
      if (G.phase === 'pick' && pid === G.drawer) { say(G, { t: 'd', p: pid, x: Words.mask(x, G.choices.map(function (o) { return o.w; })), c: c }); return true; }
      if (G.phase !== 'draw') { say(G, { t: 'g', p: pid, x: x, c: c }); return true; }
      if (pid === G.drawer) { say(G, { t: 'd', p: pid, x: Words.mask(x, [G.word]), c: c }); return true; }
      if (guessedBy(G, pid)) {
        G.inner.push({ i: ++G.mn, t: 'in', p: pid, x: x, c: c });
        if (G.inner.length > MAX_INNER) G.inner.shift();
        return true;
      }
      var m = Words.match(x, G.word);
      if (m === 'yes') return correct(G, pid, c, now, players);
      if (m === 'close') {
        var list = G.notes[pid] || (G.notes[pid] = []);
        list.push({ i: ++G.mn, x: x, c: c });
        if (list.length > MAX_NOTES) list.shift();
        return true;
      }
      if (!G.elig[pid]) G.elig[pid] = 1;
      say(G, { t: 'g', p: pid, x: x, c: c });
      return true;
    }
    // A turn ends: the drawer's points, the drawing to the gallery, the word out loud.
    function endTurn(G, why, now) {
      if (G.phase !== 'pick' && G.phase !== 'draw') return 'not now';
      var drew = G.phase === 'draw';
      if (drew) {
        var eligN = Object.keys(G.elig).length, dp = drawerPoints(G.guessed.length, eligN);
        if (dp) { G.pts[G.drawer] = dp; G.scores[G.drawer] = (G.scores[G.drawer] || 0) + dp; }
        if (G.dr) Drawing.closeAll(G.dr);   // a line still being drawn when time ran out ends there
        if (G.dr && G.dr.ops.length) G.gal.push({ k: G.k, w: G.word, p: G.drawer, r: G.round, d: Codec.encode(G.dr.ops) });
        G.inner.forEach(function (m) { m.t = 'in'; G.chat.push(m); });
        G.inner = [];
      }
      G.phase = 'reveal'; G.why = why || 'time'; G.deadline = 0; G.pickAt = 0;
      G.until = now + (drew ? REVEAL_MS : SHORT_REVEAL_MS);
      sys(G, 'reveal', { p: G.drawer, x: drew ? G.word : '', w: G.why });
      return true;
    }
    // A removed player: out of the scores and the order (their drawings stay in the gallery).
    function remove(G, pid, now) {
      if (G.scores[pid] === undefined && G.order.indexOf(pid) < 0) return false;
      delete G.scores[pid]; delete G.elig[pid]; delete G.pts[pid]; delete G.notes[pid];
      G.order = G.order.filter(function (p) { return p !== pid; });
      G.queue = G.queue.filter(function (p) { return p !== pid; });
      G.guessed = G.guessed.filter(function (g) { return g.p !== pid; });
      if (pid === G.drawer && (G.phase === 'pick' || G.phase === 'draw')) endTurn(G, 'gone', now);
      return true;
    }
    // The kept game back from JSON (the host's cache or vault): its drawing as a live log.
    function revive(G) {
      if (!G || typeof G !== 'object' || G.v !== 1 || !G.cfg || !/^(lobby|pick|draw|reveal|end)$/.test(G.phase) || !G.scores || !Array.isArray(G.chat)) return null;
      if (G.dr && typeof G.dr.toJSON !== 'function') G.dr = Drawing.revive(G.dr);
      if (G.dr) G.dr.k = G.k;
      return G;
    }
    function finish(G, now) {
      if (G.phase === 'lobby' || G.phase === 'end') return 'not playing';
      if (G.phase === 'pick' || G.phase === 'draw') endTurn(G, 'skip', now);
      G.phase = 'end'; G.ended = now; G.until = 0; G.deadline = 0; G.pickAt = 0; G.choices = []; G.dr = null;
      sys(G, 'end');
      return true;
    }
    function next(G, now, players, picker, rng) {
      if (G.phase !== 'reveal') return 'not now';
      return beginTurn(G, now, players, picker, rng);
    }
    function skip(G, now) { return endTurn(G, 'skip', now); }
    function pass(G, pid, now) { if (pid !== G.drawer) return 'not your turn'; return endTurn(G, 'pass', now); }
    function again(G) {
      if (G.phase !== 'end' && G.phase !== 'reveal') return 'not now';
      var cfg = G.cfg, game = G.game + 1, names = G.names, locked = G.locked, mn = G.mn;
      var n = create(cfg);
      for (var k in n) G[k] = n[k];
      G.cfg = cfg; G.game = game; G.names = names; G.locked = locked; G.mn = mn;
      return true;
    }
    // The roster changed: newcomers join (and draw later this round); leavers drop out.
    function sync(G, players, now) {
      var here = ids(players), changed = false;
      (players || []).forEach(function (p) {
        var nm = { n: String(p.name || 'Player').slice(0, 24), c: p.hex || '#777777' }, old = G.names[p.id];
        if (!old || old.n !== nm.n || old.c !== nm.c) { G.names[p.id] = nm; changed = true; }
      });
      if (G.phase === 'lobby' || G.phase === 'end') return changed;
      here.forEach(function (p) {
        if (G.scores[p] === undefined) {
          G.scores[p] = 0; G.order.push(p);
          if (p !== G.drawer && G.queue.indexOf(p) < 0) G.queue.push(p);
          if (G.phase === 'draw') G.elig[p] = 1;
          sys(G, 'join', { p: p });
          changed = true;
        }
      });
      Object.keys(G.scores).forEach(function (p) {
        if (here.indexOf(p) >= 0) return;
        var qi = G.queue.indexOf(p);
        if (qi >= 0) { G.queue.splice(qi, 1); changed = true; }
        if (G.elig[p] && !guessedBy(G, p)) { delete G.elig[p]; changed = true; }
        if (p === G.drawer && (G.phase === 'pick' || G.phase === 'draw')) { endTurn(G, 'gone', now); changed = true; }
      });
      if (allGuessed(G, players)) { endTurn(G, 'all', now); changed = true; }
      return changed;
    }
    // Time passes: auto-pick, hints, the clock, a drawer who went away, the reveal's end.
    function tick(G, now, players, picker, away, rng) {
      var gone = away && G.drawer && away[G.drawer] && now - away[G.drawer] > AWAY_MS;
      if (G.phase === 'pick') {
        if (ids(players).indexOf(G.drawer) < 0 || gone) return endTurn(G, 'gone', now) === true;
        if (now >= G.pickAt) return pick(G, G.drawer, Math.floor((rng || Math.random)() * G.choices.length) % G.choices.length, now, players, rng) === true;
        return false;
      }
      if (G.phase === 'draw') {
        var ch = false;
        while (G.hint.n < G.hint.at.length && now >= G.hint.at[G.hint.n]) { G.hint.n++; ch = true; }
        if (now >= G.deadline) return endTurn(G, 'time', now) === true || ch;
        if (ids(players).indexOf(G.drawer) < 0 || gone) return endTurn(G, 'gone', now) === true || ch;
        if (allGuessed(G, players)) return endTurn(G, 'all', now) === true || ch;
        return ch;
      }
      if (G.phase === 'reveal' && now >= G.until) return beginTurn(G, now, players, picker, rng) === true;
      return false;
    }
    // A stroke chunk from the drawer (PartyNet onStream) → 'end' when a stroke closed
    function stream(G, pid, ch) {
      if (G.phase !== 'draw' || pid !== G.drawer || !G.dr || !ch) return false;
      if (typeof ch.n === 'number' && ch.n > G.dr.wm) G.dr.wm = ch.n;
      return Drawing.chunk(G.dr, String(ch.id), +ch.seq || 0, ch.meta, ch.pts, !!ch.end) || false;
    }
    function drawOp(G, pid, type, d, n) {
      if (G.phase !== 'draw') return 'not now';
      if (pid !== G.drawer) return 'not your turn';
      if (!d || d.k !== G.k) return 'stale';
      return Drawing.apply(G.dr, { type: type, by: pid, d: d, n: n }, pid) ? true : 'nothing to do';
    }
    function hintShown(G) {
      var shown = {};
      for (var i = 0; i < G.hint.n; i++) shown[G.hint.o[i]] = 1;
      return shown;
    }
    function publicCfg(c) { return { rounds: c.rounds, time: c.time, diff: c.diff, packs: c.packs.slice(), custom: c.custom.length, only: c.only, hints: c.hints }; }
    function rank(G) {
      return Object.keys(G.scores).map(function (p) { return { p: p, s: G.scores[p] }; })
        .sort(function (a, b) { return b.s - a.s || (G.order.indexOf(a.p) - G.order.indexOf(b.p)); });
    }
    // The public view: never the word (until the reveal), the choices or the custom list.
    function view(G) {
      var rv = null;
      if (G.phase === 'reveal') {
        var last = G.gal[G.gal.length - 1], d = last && last.k === G.k ? last.d : '';
        rv = { w: G.word, p: G.drawer, why: G.why, pts: G.pts, r: G.round, d: d, sum: d ? Codec.sum(Codec.decode(d) || []) : '' };
      }
      return {
        v: 1, phase: G.phase, game: G.game, k: G.k, cfg: publicCfg(G.cfg), round: G.round, rounds: G.cfg.rounds, turn: G.turn,
        drawer: G.drawer, names: G.names, scores: G.scores, order: G.order, next: G.queue.slice(0, 2), locked: G.locked,
        pickAt: G.pickAt, started: G.started, deadline: G.deadline, until: G.until, time: G.cfg.time,
        hint: G.phase === 'draw' ? Words.hintMask(G.word, hintShown(G)) : null, tier: G.phase === 'draw' ? G.tier : 0,
        guessed: G.guessed.map(function (g) { return { p: g.p, s: g.s }; }),
        sum: G.phase === 'draw' && G.dr ? Drawing.sum(G.dr) : '',
        chat: G.chat.slice(-MAX_CHAT),
        reveal: rv,
        end: G.phase === 'end' ? { rank: rank(G), gal: G.gal.map(function (g) { return { k: g.k, w: g.w, p: g.p, r: g.r }; }) } : null
      };
    }
    // What one player may see: the choices (the drawer), the word (the drawer and those
    // who got it), the inner chat (the same), and their own near misses.
    function privateFor(G, pid) {
      var drawing = G.phase === 'pick' || G.phase === 'draw';
      var inner = G.phase === 'draw' && (pid === G.drawer || !!guessedBy(G, pid));
      return {
        g: G.game, k: G.k,
        ch: G.phase === 'pick' && pid === G.drawer ? G.choices : null,
        w: drawing && G.word && (pid === G.drawer || guessedBy(G, pid)) ? G.word : null,
        inner: inner ? G.inner : null,
        notes: drawing ? (G.notes[pid] || []) : []
      };
    }
    // The host's one entry point for an intent from player pl ({ id, host }).
    function handle(G, it, pl, players, now, picker, rng) {
      var d = it && it.data && typeof it.data === 'object' ? it.data : {}, host = !!(pl && pl.host), pid = pl && pl.id;
      var turnOps = /^(pick|pass|fill|undo|clear|skip)$/;
      if (it && turnOps.test(it.type) && d.k !== undefined && d.k !== G.k) return 'stale';
      switch (it && it.type) {
        case 'cfg': return host ? setCfg(G, d) : 'host only';
        case 'start': return host ? start(G, players, now, picker, rng) : 'host only';
        case 'pick': return pick(G, pid, d.i, now, players, rng);
        case 'pass': return pass(G, pid, now);
        case 'say': return message(G, pid, d, now, players);
        case 'fill': case 'undo': case 'clear': return drawOp(G, pid, it.type, d, it.n);
        case 'skip': return host ? skip(G, now) : 'host only';
        case 'next': return host ? next(G, now, players, picker, rng) : 'host only';
        case 'finish': return host ? finish(G, now) : 'host only';
        case 'again': return host ? again(G) : 'host only';
        case 'lock': if (!host) return 'host only'; G.locked = !!d.on; return true;
        case 'sync': case 'gal': return true;   // answered by the controller (snapshots, gallery)
      }
      return 'unknown';
    }
    return {
      MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, MAX_ROUNDS: MAX_ROUNDS, TIMES: TIMES, DIFFS: DIFFS, PACK_IDS: PACK_IDS,
      PICK_MS: PICK_MS, REVEAL_MS: REVEAL_MS, AWAY_MS: AWAY_MS, MAX_MSG: MAX_MSG, DRAWER_MAX: DRAWER_MAX,
      defaults: defaults, cleanCfg: cleanCfg, create: create, setCfg: setCfg, start: start, beginTurn: beginTurn, pick: pick,
      message: message, correct: correct, endTurn: endTurn, finish: finish, next: next, skip: skip, pass: pass, again: again,
      sync: sync, tick: tick, stream: stream, drawOp: drawOp, view: view, privateFor: privateFor, handle: handle, rank: rank, remove: remove, revive: revive,
      guessPoints: guessPoints, drawerPoints: drawerPoints, allGuessed: allGuessed, present: present
    };
  })();
