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
    function point(D, op, x, y, p) {   // (no garbage: this runs for every pointer move)
      var s = op.pr ? 3 : 2;
      if (D.nums + s > MAX_NUMS || op.pts.length + s > MAX_OP_NUMS) { op.full = 1; return false; }
      op.pts.push(iclamp(x, MIN_C, MAX_X), iclamp(y, MIN_C, MAX_Y));
      if (s === 3) op.pts.push(iclamp(p, 0, 15));
      D.nums += s;
      return true;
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
    function start(G, players, now, picker, rng, min) {
      if (G.phase !== 'lobby') return 'not in the lobby';
      min = min || MIN_PLAYERS;
      if ((players || []).length < min) return 'needs ' + min + ' players';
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

  // =========================================================================
  // Party — one player's seat in a networked game, DOM-free (the UI and the tests drive
  // it): the PartyNet session; on the host, the kept game and what it publishes; for
  // everyone, the live drawing built from the drawer's events, the chat as this player
  // may see it, and the drawing tools' wire format.
  //   o: { party, role, name, packs, cfg, recent() → { word: 1 }, onWord(w), onChange(kind, arg),
  //        onFinished(record), now() (tests), rng, store, tab, pid, root, vault }
  // =========================================================================
  var SNAP_MS = 8000, GAL_MS = 15000, GAL_BYTES = 200000;
  function randId(n) { var s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); }
  function byN(a, b) { return a.n - b.n; }
  function validView(v) {
    return !!v && typeof v === 'object' && /^(lobby|pick|draw|reveal|end)$/.test(v.phase) && !!v.cfg && typeof v.names === 'object' &&
      typeof v.scores === 'object' && Array.isArray(v.chat) && Array.isArray(v.order);
  }
  function Party(PN, o) {
    o = o || {};
    var host = o.role === 'host', closed = false, s = null;
    var rng = o.rng || Math.random, notify = o.onChange || function () {};
    var sent = {}, snapFor = {}, galFor = {}, snapN = 0, poolKey = '', pool = [];
    var x = {
      party: o.party, host: host, view: null, priv: null, roster: [], status: 'connecting', meta: null, M: null,
      away: {}, disp: null, dispMode: '', dispDrawer: null, dev: {}, cur: null, st: null, pend: [], keep: [], galD: {}, kept: {},
      mm: 0, lastSync: 0, snapSeen: '', galAsked: 0, endAt: 0, lastWord: '', lastDrawEv: 0, game: 0, rosterOk: false
    };
    function now() { return o.now ? o.now() : s.now(); }
    function players() {
      var t = now();
      return s.roster().filter(function (p) { return !p.left; }).map(function (p) {
        return { id: p.id, name: p.name, hex: p.hex, host: p.host, on: p.on !== false, away: !p.on && x.away[p.id] ? t - x.away[p.id] : 0 };
      });
    }
    function ensureM() {
      if (!x.M) x.M = Model.revive(s.secret) || Model.create(o.cfg);
      return x.M;
    }
    function picker(G) {
      var key = JSON.stringify([G.cfg.packs, G.cfg.custom, G.cfg.only]);
      if (key !== poolKey) { poolKey = key; pool = Words.pool(o.packs || [], G.cfg); }
      var used = {};
      G.used.forEach(function (w) { used[Words.compact(w)] = 1; });
      return Words.pick(pool, G.cfg, used, o.recent ? o.recent() : {}, rng, 3);
    }

    // ---- the host: publish the view, and each player's sealed part
    function privFor(G, pid, t) {
      var pv = Model.privateFor(G, pid), sn = snapFor[pid], gl = galFor[pid];
      if (sn && sn.until > t && G.phase === 'draw' && sn.snap.k === G.k) pv.snap = sn.snap; else delete snapFor[pid];
      if (gl && gl.until > t) pv.gal = gl.items; else delete galFor[pid];
      return pv;
    }
    function commit() {
      var G = ensureM(), v = Model.view(G);
      s.setSecret(G);
      try { s.setState(v); }
      catch (e) {   // a huge drawing: players keep the one they saw
        if (v.reveal) v.reveal.d = '';
        v.chat = v.chat.slice(-20);
        try { s.setState(v); } catch (e2) { notify('error', 'too big'); }
      }
      if (G.phase === 'draw' && G.word && G.word !== x.lastWord) { x.lastWord = G.word; if (o.onWord) o.onWord(G.word); }
      var t = Date.now();
      players().forEach(function (p) {
        if (p.id === s.me) return;
        var pv = privFor(G, p.id, t), j = JSON.stringify(pv);
        if (sent[p.id] !== j) { sent[p.id] = j; try { s.setPrivate(p.id, pv); } catch (e) { /* capped below the limit */ } }
      });
      x.priv = Model.privateFor(G, s.me);
      setView(v);
    }
    function hostIntent(it, pl) {
      if (closed) return 'closed';
      var G = ensureM(), d = it.data && typeof it.data === 'object' ? it.data : {};
      if (it.type === 'sync') {
        if (G.phase === 'draw' && G.dr && d.k === G.k) { snapFor[pl.id] = { until: Date.now() + SNAP_MS, snap: snapOf(G.dr) }; sent[pl.id] = ''; commit(); }
        return true;
      }
      if (it.type === 'gal') {
        var want = Array.isArray(d.ks) ? d.ks : [], items = [], bytes = 0;
        G.gal.forEach(function (g) { if (want.indexOf(g.k) >= 0 && bytes + g.d.length < GAL_BYTES) { bytes += g.d.length; items.push(g); } });
        galFor[pl.id] = { until: Date.now() + GAL_MS, items: items }; sent[pl.id] = ''; commit();
        return true;
      }
      var r = Model.handle(G, it, pl, players(), now(), picker, rng);
      if (r === true) commit();
      return r;
    }
    function hostStream(ch, pl) {
      if (closed || !pl) return;
      var G = ensureM(), r = Model.stream(G, pl.id, ch);
      if (r === 'add' || r === 'end') commit(); else if (r) s.setSecret(G);
    }
    // (The roster fills in a moment after a start — after a reload too: until my own record is
    // in it, the others' are still loading, so nobody counts as gone yet.)
    function hostRoster() { if (x.M && x.rosterOk && Model.sync(x.M, players(), now())) commit(); }
    function snapOf(D) { var sn = Drawing.snapshot(D); sn.id = (++snapN).toString(36) + randId(4); return sn; }

    // ---- what this player sees
    function setView(v) {
      var old = x.view;
      x.view = v;
      if (v) {
        if (v.game !== x.game) { x.game = v.game; x.keep = []; x.galD = {}; }
        syncDisp(old, v);
        if (v.phase === 'reveal' && v.reveal && v.reveal.d) x.galD[v.k] = { k: v.k, w: v.reveal.w, p: v.reveal.p, r: v.reveal.r, d: v.reveal.d };
        x.endAt = v.phase === 'end' ? x.endAt || Date.now() : 0;
        var me = s.me;
        s.setActivity(v.drawer === me && v.phase === 'draw' ? 'drawing' : v.drawer === me && v.phase === 'pick' ? 'choosing' : '');
        keepMine();
      }
      notify('view');
    }
    // The live drawing follows the turn: built from the drawer's events, replaced by the
    // host's copy at the reveal when they differ.
    function syncDisp(old, v) {
      if (v.phase === 'draw') {
        if (!x.disp || x.dispMode !== 'live' || x.disp.k !== v.k) {
          if (x.cur) x.end();
          x.disp = Drawing.create(v.k); x.dispMode = 'live'; x.dispDrawer = v.drawer; x.mm = 0;
          rebuild();
        }
        checkSum();
      } else if (v.phase === 'reveal' && v.reveal) {
        if (x.cur) x.end();
        if (!x.disp || x.disp.k !== v.k || x.dispMode === '') { x.disp = v.reveal.d ? Drawing.fromLog(v.k, v.reveal.d) : Drawing.create(v.k); x.dispMode = 'reveal'; }
        else if (x.dispMode === 'live') {
          Drawing.closeAll(x.disp);
          x.dispMode = 'reveal';
          if (v.reveal.d && Drawing.sum(x.disp) !== v.reveal.sum) x.disp = Drawing.fromLog(v.k, v.reveal.d);
        }
        x.mm = 0;
      } else {
        if (x.cur) x.end();
        x.disp = null; x.dispMode = ''; x.mm = 0;
      }
    }
    function reattach(D, cur) {
      if (!cur) return;
      var i = D.st[cur.sid];
      if (i !== undefined) { D.nums -= D.ops[i].pts.length; D.ops[i] = cur; } else { D.ops.push(cur); D.st[cur.sid] = D.ops.length - 1; }
      D.nums += cur.pts.length;
    }
    function ownCur() { return x.cur && x.disp && Drawing.owns(x.disp, x.cur) ? x.cur : null; }
    function replayInto(D, after) {
      var dr = x.dispDrawer, cur = ownCur(), list = (x.dev[dr] || []).slice().sort(byN), first = -1;
      for (var i = 0; i < list.length; i++) {
        var ev = list[i];
        if (ev.n <= after) continue;
        if (cur && ev.type === '~' && dr + '/' + (ev.d && ev.d.s) === cur.sid) { if (ev.n > D.wm) D.wm = ev.n; continue; }
        if (Drawing.apply(D, ev, dr) && first < 0) first = i;
      }
      if (first > 0 && after < 0) x.dev[dr] = list.slice(first);   // older turns' lines are no use now
      reattach(D, cur);
      return D;
    }
    function rebuild() { x.disp = replayInto(Drawing.create(x.disp.k), -1); }
    function loadSnap(sn) {
      if (!sn || !x.disp || x.dispMode !== 'live' || sn.k !== x.disp.k) return;
      var D = Drawing.fromSnapshot(sn);
      x.disp = replayInto(D, +sn.wm || 0);
      x.mm = 0; x.lastDrawEv = Date.now();
      notify('draw');
    }
    function checkSum() {
      var v = x.view, D = x.disp;
      if (!v || v.phase !== 'draw' || !D || x.dispMode !== 'live' || D.k !== v.k || x.cur) { x.mm = 0; return; }
      if (Drawing.sum(D) === v.sum) x.mm = 0; else if (!x.mm) x.mm = Date.now();
    }
    function requestSnap() {
      x.lastSync = Date.now();
      var v = x.view;
      if (!v || !x.disp) return;
      if (host) { if (x.M && x.M.dr && x.M.k === v.k) loadSnap(Drawing.snapshot(x.M.dr)); return; }
      s.intent('sync', { k: v.k }, { private: true });
    }
    function onEvents(evs) {
      var D = x.disp, live = !!D && x.dispMode === 'live', changed = false, late = false;
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (!Drawing.isEv(ev) || ev.sealed) continue;
        (x.dev[ev.by] || (x.dev[ev.by] = [])).push(ev);
        if (!live || ev.by !== x.dispDrawer) continue;
        if (ev.n <= D.wm) { late = true; continue; }
        if (Drawing.apply(D, ev, ev.by)) changed = true;
      }
      if (late) rebuild();
      if (changed || late) { x.lastDrawEv = Date.now(); checkSum(); notify('draw'); }
    }
    // My sealed lines (near misses, the chat after guessing) stay in my feed after the turn.
    function keepMine() {
      var v = x.view, pv = x.priv;
      if (!v || !pv || pv.k !== v.k || pv.g !== v.game) return;
      var have = {};
      x.keep.forEach(function (m) { have[m.i] = 1; });
      (pv.notes || []).forEach(function (n) { if (!have[n.i]) x.keep.push({ i: n.i, t: 'close', p: s.me, x: n.x, c: n.c }); });
      (pv.inner || []).forEach(function (m) { if (!have[m.i]) x.keep.push({ i: m.i, t: 'in', p: m.p, x: m.x, c: m.c }); });
      if (x.keep.length > 60) x.keep.splice(0, x.keep.length - 60);
      var seen = {};
      v.chat.forEach(function (m) { if (m.c) seen[m.c] = 1; });
      x.keep.forEach(function (m) { if (m.c) seen[m.c] = 1; });
      var n = x.pend.length;
      x.pend = x.pend.filter(function (p) { return !seen[p.c]; });
      if (n !== x.pend.length) notify('chat');
    }

    // ---- the session
    var opts = {
      party: o.party, role: host ? 'host' : 'guest', name: o.name || undefined, mode: 'host', listen: 'all', throttle: 100,
      meta: host ? { max: Model.MAX_PLAYERS, title: o.name || 'Host' } : undefined,
      store: o.store, tab: o.tab, pid: o.pid, root: o.root, vault: o.vault,
      onStatus: function (st) { if (closed) return; x.status = st; notify('status'); },
      onRoster: function (list) {
        if (closed) return;
        var t = s ? now() : Date.now();
        list.forEach(function (p) { if (p.on || p.left) delete x.away[p.id]; else if (!x.away[p.id]) x.away[p.id] = t; });
        x.roster = list;
        if (!x.rosterOk && list.some(function (p) { return p.me; })) x.rosterOk = true;
        if (host) hostRoster();
        notify('roster');
      },
      onMeta: function (m) { if (!closed) { x.meta = m; notify('meta'); } },
      onState: function (v) { if (closed || host) return; setView(validView(v) ? v : null); },
      onPrivate: function (pv) {
        if (closed) return;
        x.priv = pv && typeof pv === 'object' ? pv : null;
        if (x.priv && x.priv.snap && x.priv.snap.id !== x.snapSeen) { x.snapSeen = x.priv.snap.id; loadSnap(x.priv.snap); }
        if (x.priv && Array.isArray(x.priv.gal)) x.priv.gal.forEach(function (g) { if (g && g.d) x.galD[g.k] = g; });
        keepMine();
        notify('priv');
      },
      onEvents: function (evs) { if (!closed) onEvents(evs); },
      onEnd: function () { if (!closed) notify('ended'); },
      onKicked: function () { if (!closed) notify('kicked'); },
      onError: function (code) { if (!closed) notify('error', code); }
    };
    if (host) {
      opts.onIntent = function (it, pl) { return hostIntent(it, pl); };
      opts.onStream = function (ch, pl) { hostStream(ch, pl); };
    }
    s = x.s = PN.connect(opts);

    x.start = function () {
      return s.start().then(function () {
        if (closed) return x;
        if (host) { var G = ensureM(); if (x.rosterOk) Model.sync(G, players(), now()); commit(); }
        return x;
      });
    };
    x.me = function () { return s.me; };
    x.now = now;
    x.players = players;
    // A move: the host makes it at once; a player sends it sealed to the host.
    x.act = function (type, data) {
      if (closed) return Promise.resolve({ ok: false, why: 'closed' });
      if (host) {
        var r = Model.handle(ensureM(), { type: type, data: data || {} }, { id: s.me, host: true }, players(), now(), picker, rng);
        if (r === true) commit();
        return Promise.resolve({ ok: r === true, why: r === true ? null : r });
      }
      return s.intent(type, data || {}, { private: true });
    };
    x.say = function (text) {
      var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, Model.MAX_MSG);
      if (!t || closed) return Promise.resolve({ ok: false, why: 'empty' });
      var c = randId(8);
      if (host) return x.act('say', { x: t, c: c });
      var pe = { c: c, x: t, at: Date.now() };
      x.pend.push(pe);
      notify('chat');
      return s.intent('say', { x: t, c: c }, { private: true }).then(function (r) {
        if (!r.ok && r.why !== 'timeout' && r.why !== 'closed') { x.pend = x.pend.filter(function (p) { return p !== pe; }); notify('chat'); }
        return r;
      });
    };
    // The chat as I may see it: public lines, my sealed ones, mine on their way.
    x.feed = function () {
      var v = x.view, out = [], seen = {}, me = s.me;
      if (!v) return out;
      v.chat.forEach(function (m) { out.push(m); seen[m.i] = 1; });
      x.keep.forEach(function (m) { if (!seen[m.i]) { out.push(m); seen[m.i] = 1; } });
      out.sort(function (a, b) { return a.i - b.i; });
      x.pend.forEach(function (p) { out.push({ i: 'p' + p.c, t: 'pend', p: me, x: p.x, c: p.c }); });
      return out;
    };
    x.word = function () {
      var v = x.view, pv = x.priv;
      if (!v) return null;
      if (v.phase === 'reveal' && v.reveal) return v.reveal.w || null;
      return pv && pv.k === v.k && pv.g === v.game && pv.w ? pv.w : null;
    };
    x.choices = function () {
      var v = x.view, pv = x.priv;
      return v && v.phase === 'pick' && v.drawer === s.me && pv && pv.k === v.k && pv.g === v.game && Array.isArray(pv.ch) ? pv.ch : null;
    };
    x.guessed = function (pid) { var v = x.view; return !!v && v.guessed.some(function (g) { return g.p === (pid || s.me); }); };

    // ---- drawing (the drawer): strokes go out as PartyNet streams, the rest as intents
    x.canDraw = function () { var v = x.view; return !closed && !!v && v.phase === 'draw' && v.drawer === s.me && !!x.disp && x.dispMode === 'live' && x.disp.k === v.k; };
    x.full = function () { return !!x.disp && x.disp.nums > MAX_NUMS - 8; };
    // tool { o: eraser, c: ink 1–12, z: size 0–3, pr: pressure }; rx, ry raster units; p 0–15
    x.begin = function (tool, rx, ry, p) {
      if (!x.canDraw() || x.cur || x.full()) return false;
      var v = x.view, meta = { k: v.k, o: tool.o ? 1 : 0, c: iclamp(tool.c, 1, INKS.length - 1), z: iclamp(tool.z, 0, 3), p: tool.pr ? 1 : 0 };
      var st = s.stream({ kind: 'sk', meta: meta, every: 60, max: 240, total: MAX_OP_NUMS });
      x.st = st;
      x.cur = Drawing.begin(x.disp, st.id, meta);
      x.point(rx, ry, p);
      notify('draw');
      return true;
    };
    x.point = function (rx, ry, p) {
      var op = x.cur;
      if (!op || !x.st) return false;
      var sz = op.pr ? 3 : 2, L = op.pts.length;
      rx = iclamp(rx, MIN_C, MAX_X); ry = iclamp(ry, MIN_C, MAX_Y); p = iclamp(p, 0, 15);
      if (L && Math.max(Math.abs(rx - op.pts[L - sz]), Math.abs(ry - op.pts[L - sz + 1])) < 2) return false;
      var dx = L ? rx - op.pts[L - sz] : rx, dy = L ? ry - op.pts[L - sz + 1] : ry;
      if (!Drawing.point(x.disp, op, rx, ry, p)) return false;
      if (sz === 3) x.st.add(dx, dy, p); else x.st.add(dx, dy);
      return true;
    };
    x.end = function () {
      var op = x.cur, st = x.st;
      if (!op) return;
      try { if (st) st.end(); } catch (e) { /* closed */ }   // (its last chunks echo back while the line is still ours)
      x.cur = null; x.st = null;
      if (x.disp && Drawing.owns(x.disp, op)) Drawing.close(x.disp, op); else op.cl = 1;
      checkSum();
      notify('draw');
    };
    function drawIntent(type, d) {
      if (!x.canDraw()) return Promise.resolve({ ok: false, why: 'not now' });
      if (x.cur) x.end();
      d.k = x.view.k;
      return s.intent(type, d);
    }
    x.fill = function (rx, ry, c) { return drawIntent('fill', { x: iclamp(rx, 0, RW - 1), y: iclamp(ry, 0, RH - 1), c: iclamp(c, 0, INKS.length - 1) }); };
    x.undo = function () { return x.disp && x.disp.ops.length ? drawIntent('undo', {}) : Promise.resolve({ ok: false, why: 'nothing to do' }); };
    x.clear = function () { return x.disp && x.disp.ops.length ? drawIntent('clear', {}) : Promise.resolve({ ok: false, why: 'nothing to do' }); };

    // ---- moderation (the host)
    x.kick = function (pid) { if (!host || closed || pid === s.me) return; s.kick(pid); if (x.M && Model.remove(x.M, pid, now())) commit(); };
    x.lock = function (on) { if (!host || closed) return; s.lock(!!on); ensureM().locked = !!on; commit(); };

    // ---- the clock: the host's timers; everyone's drawing check and the finished game
    x.tick = function () {
      if (closed) return;
      var t = Date.now(), v = x.view;
      if (host && x.M && x.rosterOk && Model.tick(x.M, now(), players(), picker, x.away, rng)) { commit(); v = x.view; }
      if (x.mm && t - x.mm > (x.disp && x.disp.ops.length ? 2500 : 1200) && t - x.lastSync > 5000 && t - x.lastDrawEv > 600) requestSnap();
      if (v && v.phase === 'end' && v.end) {
        var miss = missing(v);
        if (miss.length && !host && x.galAsked !== v.game) { x.galAsked = v.game; s.intent('gal', { g: v.game, ks: miss }, { private: true }); }
        if (!x.kept[v.game] && (!miss.length || t - x.endAt > 12000)) {
          x.kept[v.game] = 1;
          var rec = x.record();
          if (rec && rec.items.length && o.onFinished) o.onFinished(rec);
        }
      }
    };
    function missing(v) { return v.end.gal.filter(function (g) { return !x.galD[g.k] && !(host && x.M); }).map(function (g) { return g.k; }); }
    // The finished game as this player keeps it (the gallery)
    x.record = function () {
      var v = x.view;
      if (!v || v.phase !== 'end' || !v.end) return null;
      var src = {};
      if (host && x.M) x.M.gal.forEach(function (g) { src[g.k] = g; }); else for (var k in x.galD) src[k] = x.galD[k];
      var items = v.end.gal.map(function (g) { var it = src[g.k]; return it && it.d ? { w: g.w, p: g.p, r: g.r, d: it.d } : null; }).filter(Boolean);
      return { id: o.party.id + ':' + v.game, at: Date.now(), names: v.names, rank: v.end.rank, items: items };
    };
    x.close = function () { if (closed) return; if (x.cur) x.end(); closed = true; try { s.close(); } catch (e) { /* ignore */ } };
    x.leave = function () { if (x.cur) x.end(); closed = true; return s.leave(); };
    x.endAll = function () { closed = true; return s.end(); };
    x.closed = function () { return closed || s.closed; };
    return x;
  }

  // =========================================================================
  // Solo — pass and play: one device, handed around. The drawer looks at the words alone,
  // then draws while the others watch and call out guesses; whoever gets it is tapped in.
  // =========================================================================
  function Solo(o) {
    o = o || {};
    var rng = o.rng || Math.random, now = o.now || function () { return Date.now(); }, pool = null, n = 0;
    var x = { G: null, ps: [], cur: null, shown: 0 };
    function picker(G) {
      if (!pool) pool = Words.pool(o.packs || [], G.cfg);
      var used = {};
      G.used.forEach(function (w) { used[Words.compact(w)] = 1; });
      return Words.pick(pool, G.cfg, used, o.recent ? o.recent() : {}, rng, 3);
    }
    function word() { if (x.G.phase === 'draw' && o.onWord) o.onWord(x.G.word); }
    x.setup = function (names, cfg, colors) {
      x.ps = names.map(function (nm, i) { return { id: 'p' + (i + 1), name: String(nm).slice(0, 24), hex: (colors && colors[i % colors.length]) || '#777777', on: true }; });
      x.G = Model.create(cfg); x.shown = 0; pool = null;
      return Model.start(x.G, x.ps, now(), picker, rng, 2);
    };
    x.restore = function (G, ps) { x.G = Model.revive(G); x.ps = ps || []; x.shown = 0; return !!x.G; };
    x.view = function () { return Model.view(x.G); };
    x.disp = function () { return x.G && (x.G.phase === 'draw' || x.G.phase === 'reveal') ? x.G.dr : null; };
    x.pick = function (i) { var r = Model.pick(x.G, x.G.drawer, i, now(), x.ps, rng); if (r === true) word(); return r; };
    x.mark = function (pid) {
      var G = x.G;
      if (G.phase !== 'draw' || pid === G.drawer || G.guessed.some(function (g) { return g.p === pid; })) return false;
      return Model.correct(G, pid, '', now(), x.ps);
    };
    x.done = function () { if (x.cur) x.end(); return Model.endTurn(x.G, x.G.guessed.length ? 'done' : 'pass', now()); };
    x.pass = function () { if (x.cur) x.end(); return Model.pass(x.G, x.G.drawer, now()); };
    x.next = function () { x.shown = 0; return Model.next(x.G, now(), x.ps, picker, rng); };
    x.finish = function () { if (x.cur) x.end(); return Model.finish(x.G, now()); };
    x.again = function () { var r = Model.again(x.G); if (r === true) { x.shown = 0; return Model.start(x.G, x.ps, now(), picker, rng, 2); } return r; };
    x.tick = function () {
      var G = x.G;
      if (!G || G.phase !== 'draw') return false;
      var r = Model.tick(G, now(), x.ps, picker, null, rng);
      if (r && G.phase !== 'draw' && x.cur) { x.cur = null; }
      return r;
    };
    x.canDraw = function () { return !!x.G && x.G.phase === 'draw' && !!x.G.dr; };
    x.full = function () { return !!x.G.dr && x.G.dr.nums > MAX_NUMS - 8; };
    x.begin = function (tool, rx, ry, p) {
      if (!x.canDraw() || x.cur || x.full()) return false;
      x.cur = Drawing.begin(x.G.dr, 'l' + (++n), { k: x.G.k, o: tool.o ? 1 : 0, c: iclamp(tool.c, 1, INKS.length - 1), z: iclamp(tool.z, 0, 3), p: tool.pr ? 1 : 0 });
      x.point(rx, ry, p);
      return true;
    };
    x.point = function (rx, ry, p) {
      var op = x.cur;
      if (!op) return false;
      var sz = op.pr ? 3 : 2, L = op.pts.length;
      rx = iclamp(rx, MIN_C, MAX_X); ry = iclamp(ry, MIN_C, MAX_Y);
      if (L && Math.max(Math.abs(rx - op.pts[L - sz]), Math.abs(ry - op.pts[L - sz + 1])) < 2) return false;
      return Drawing.point(x.G.dr, op, rx, ry, iclamp(p, 0, 15));
    };
    x.end = function () { var op = x.cur; x.cur = null; if (op && x.G.dr) Drawing.close(x.G.dr, op); };
    function op(type, d) {
      if (!x.canDraw()) return false;
      if (x.cur) x.end();
      d.k = x.G.k;
      return !!Drawing.apply(x.G.dr, { type: type, by: 'me', d: d }, 'me');
    }
    x.fill = function (rx, ry, c) { return op('fill', { x: rx, y: ry, c: c }); };
    x.undo = function () { return op('undo', {}); };
    x.clear = function () { return op('clear', {}); };
    x.record = function () {
      var G = x.G;
      if (!G || G.phase !== 'end') return null;
      return { id: 'pp:' + G.began + ':' + G.game, at: Date.now(), local: true, names: G.names, rank: Model.rank(G),
        items: G.gal.map(function (g) { return { w: g.w, p: g.p, r: g.r, d: g.d }; }) };
    };
    return x;
  }

  var Engine = {
    W: W, H: H, RS: RS, RW: RW, RH: RH, INKS: INKS, PEN_R: PEN_R, ERASER_R: ERASER_R, SIZE_NAMES: SIZE_NAMES, MAX_NUMS: MAX_NUMS,
    MAX_OP_NUMS: MAX_OP_NUMS, PAL32: PAL32, Codec: Codec, Raster: Raster, Painter: Painter, renderOps: renderOps, Drawing: Drawing,
    Words: Words, Model: Model, Party: Party, Solo: Solo, validView: validView
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  if (typeof window === 'undefined' || !window.Cade) return;
  // =========================================================================
  // UI — the panel. Screens: home, join, lobby, the play screen (one per game: the
  // canvas, the head, the chat; the pick and the reveal float over the canvas), the end
  // (podium and drawings), the gallery, pass and play, messages. Built when the screen
  // changes, patched in place otherwise; the canvas repaints in one rAF loop that runs
  // only while something changed (and never while hidden or minimized).
  // =========================================================================
  Cade.loadCSS('sketchguess.css');
  var NET_URL = Cade.asset('../partynet/partynet.js'), WORDS_URL = Cade.asset('sketchguess-words.js');
  var GAME = 'sketchguess', PANEL_ID = 'sketchguess-panel', NAME = 'Sketch & Guess', ICON = '🖍️', TITLE = ICON + ' ' + NAME;
  var K_NAME = 'cade-sketchguess-name', K_NAME0 = 'cade-excorpse-name', K_GAMES = 'cade-sketchguess-games', K_CFG = 'cade-sketchguess-cfg',
    K_PEN = 'cade-sketchguess-pen', K_RECENT = 'cade-sketchguess-recent', K_PP = 'cade-sketchguess-pp', K_GAL = 'cade-sketchguess-gallery';
  var SS_OPEN = 'cade-sketchguess-open', SS_LINK = 'cade-sketchguess-link', SS_PP = 'cade-sketchguess-ppgame';
  var MAX_GAL = 20, MAX_GAMES = 12, GAME_TTL = 4 * 86400000, MAX_RECENT = 400;
  var PN = null, netP = null, PACKS = root.__SketchGuessWords || null, wordsP = null;
  var U = null;   // the open panel
  var X = null;   // the networked game it is connected to (a Party)
  var S = null;   // the pass-and-play game (a Solo)
  var BLANK = Drawing.create(0);
  var perfNow = root.performance && performance.now ? function () { return performance.now(); } : function () { return Date.now(); };

  function loadScript(url, global) {
    return new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = url; sc.async = true;
      sc.onload = function () { if (root[global]) res(root[global]); else rej(new Error(global + ' missing')); };
      sc.onerror = function () { rej(new Error('Could not load ' + url)); };
      document.head.appendChild(sc);
    });
  }
  function loadNet() {
    if (root.__PartyNet) { PN = root.__PartyNet; return Promise.resolve(PN); }
    if (!netP) netP = loadScript(NET_URL, '__PartyNet').then(function (p) { PN = p; return p; }, function (e) { netP = null; throw e; });
    return netP;
  }
  function loadWords() {
    if (PACKS) return Promise.resolve(PACKS);
    if (root.__SketchGuessWords) { PACKS = root.__SketchGuessWords; return Promise.resolve(PACKS); }
    if (!wordsP) wordsP = loadScript(WORDS_URL, '__SketchGuessWords').then(function (p) { PACKS = p; return p; }, function (e) { wordsP = null; throw e; });
    return wordsP;
  }

  // ---------------------------------------------------------------- small helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2400); } catch (e) { /* ignore */ } }
  function sget(k, d) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function sset(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* full */ } }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } }
  function fine() { try { return matchMedia('(pointer: fine)').matches; } catch (e) { return true; } }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function ago(t) {
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 90) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function fmtDate(t) { try { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function colorCss(hex) {
    if (PN) for (var i = 0; i < PN.COLORS.length; i++) if (PN.COLORS[i].hex === hex) return PN.COLORS[i].css;
    return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : 'var(--text-muted)';
  }
  function initial(n) { return esc(String(n || '?').charAt(0).toUpperCase()); }
  function ordinal(n) { return n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'); }
  var ICONS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    share: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14a5 5 0 0 1 3 5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    down: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M14 7l3 3"/>',
    eraser: '<path d="M8 20h12"/><path d="M5.5 16.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L13 19H8.5z"/><path d="M10 12l5 5"/>',
    bucket: '<path d="M5 11l7-7 7 7-7 7z"/><path d="M5 11h14"/><path d="M20 15.5c0 1.2-.8 2-1.6 2s-1.6-.8-1.6-2c0-1 1.6-3 1.6-3s1.6 2 1.6 3z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    skip: '<path d="M5 6l8 6-8 6z"/><path d="M17 6v12"/>',
    brush: '<path d="M14.5 4.5l5 5L11 18l-5-5z"/><path d="M6 13c-2 0-3 1.5-3 3.5S2 20 2 20s3.5.5 5.5-1 1.5-3.5 1.5-3.5"/>'
  };
  function icon(n, sz) {
    sz = sz || 16;
    return '<svg class="sg-i" viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }
  function btn(a, label, o) {
    o = o || {};
    return '<button type="button" class="sg-btn' + (o.cls ? ' ' + o.cls : '') + '" data-a="' + a + '"' + (o.data || '') + (o.disabled ? ' disabled' : '') +
      (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.p ? ' data-p="' + o.p + '"' : '') + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + '>' +
      (o.icon ? icon(o.icon, o.isz || 15) : '') + (label ? '<span>' + label + '</span>' : '') + '</button>';
  }

  // ---------------------------------------------------------------- this device
  function myName() { var n = Cade.store.get(K_NAME) || Cade.store.get(K_NAME0) || ''; return PN ? PN.cleanName(n) : String(n).trim().slice(0, 24); }
  function payloadOf(party) { var u = PN.joinUrl(party, 'x'); return u.slice(u.indexOf('#party=') + 7); }
  function linkOf(party) { return PN.joinUrl(party, location.origin + location.pathname); }
  function games() {
    var a = sget(K_GAMES, []), cut = Date.now() - GAME_TTL;
    return Array.isArray(a) ? a.filter(function (g) { return g && typeof g.p === 'string' && typeof g.id === 'string' && +g.at > cut; }) : [];
  }
  function noteGame(party, fields) {
    var list = games(), e = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === party.id) { e = list.splice(i, 1)[0]; break; }
    e = e || { id: party.id, p: payloadOf(party), local: party.db === 'local' };
    for (var k in fields) e[k] = fields[k];
    e.at = Date.now();
    list.unshift(e);
    sset(K_GAMES, list.slice(0, MAX_GAMES));
  }
  function dropGame(id) { sset(K_GAMES, games().filter(function (g) { return g.id !== id; })); }
  function lastCfg() { var c = sget(K_CFG, null); return c && typeof c === 'object' ? Model.cleanCfg(c) : Model.defaults(); }
  function saveCfg(c) { if (c) sset(K_CFG, { rounds: c.rounds, time: c.time, diff: c.diff, packs: c.packs, custom: c.custom, only: c.only, hints: c.hints }); }
  function pen() {
    var p = sget(K_PEN, {}) || {};
    return { t: /^(pen|eraser|fill)$/.test(p.t) ? p.t : 'pen', c: iclamp(p.c == null ? 1 : p.c, 1, INKS.length - 1), z: iclamp(p.z == null ? 1 : p.z, 0, 3), ez: iclamp(p.ez == null ? 2 : p.ez, 0, 3) };
  }
  function recentMap() { var a = sget(K_RECENT, []), m = {}; if (Array.isArray(a)) a.forEach(function (c) { m[c] = 1; }); return m; }
  function noteRecent(w) {
    var c = Words.compact(w), a = sget(K_RECENT, []);
    a = (Array.isArray(a) ? a : []).filter(function (x) { return x !== c; });
    a.push(c);
    sset(K_RECENT, a.slice(-MAX_RECENT));
  }

  // ---------------------------------------------------------------- the gallery (this device)
  // A finished game: { id, at, names, rank, items: [{ w, p, r, d }], local }. Kept in IndexedDB.
  function galLoad() {
    return Promise.resolve().then(function () { return Cade.idbStore.get(K_GAL); }).then(function (raw) {
      var a = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(a) ? a.filter(function (g) { return g && g.id && Array.isArray(g.items); }) : [];
    }).catch(function () { return []; });
  }
  var galQ = Promise.resolve();
  function galEdit(fn) {
    galQ = galQ.then(galLoad).then(function (list) {
      var out = fn(list);
      if (!out) return list;
      return Promise.resolve(Cade.idbStore.set(K_GAL, JSON.stringify(out.slice(0, MAX_GAL)))).then(function () { return out; }, function () { return out; });
    }).then(function (list) { if (U) { U.gal = list.slice(0, MAX_GAL); if (U.mode === 'home' || U.mode === 'gallery' || U.mode === 'gitem') { U.key = ''; renderSoon(); } } }).catch(function () { /* ignore */ });
    return galQ;
  }
  function keepGame(rec) {
    if (!rec || !rec.items || !rec.items.length) return;
    galEdit(function (list) { return [rec].concat(list.filter(function (g) { return g.id !== rec.id; })); });
  }

  // ---------------------------------------------------------------- pictures: thumbnails, PNGs
  // One shared full-size raster renders any log; thumbnails are drawn from it one a frame.
  var RENDER = null, thumbQ = [], thumbRaf = 0, thumbCache = {}, thumbKeys = [];
  function renderer() {
    if (!RENDER) {
      var cv = document.createElement('canvas');
      cv.width = RW; cv.height = RH;
      var ctx = cv.getContext('2d'), img = ctx.createImageData(RW, RH);
      RENDER = { cv: cv, ctx: ctx, img: img, R: new Raster(RW, RH, new Uint32Array(img.data.buffer)) };
    }
    return RENDER;
  }
  function paintLog(d) {
    var r = renderer();
    r.R.clear();
    renderOps(r.R, Codec.decode(d) || []);
    r.ctx.putImageData(r.img, 0, 0);
    return r.cv;
  }
  function smallOf(d) {
    if (thumbCache[d]) return thumbCache[d];
    var src = paintLog(d), c = document.createElement('canvas');
    c.width = 400; c.height = 300;
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, 400, 300);
    thumbCache[d] = c; thumbKeys.push(d);
    if (thumbKeys.length > 80) delete thumbCache[thumbKeys.shift()];
    return c;
  }
  // canvases with data-d (a log) get their picture, a few each frame
  function thumbs(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('canvas[data-thumb]').forEach(function (cv) { if (!cv.__done) thumbQ.push(cv); });
    if (!thumbRaf && thumbQ.length) thumbRaf = requestAnimationFrame(thumbStep);
  }
  function thumbStep() {
    thumbRaf = 0;
    var t0 = perfNow();
    while (thumbQ.length && perfNow() - t0 < 12) {
      var cv = thumbQ.shift(), d = cv.__d;
      if (!cv.isConnected || cv.__done || !d) continue;
      var w = cv.clientWidth || 160, h = cv.clientHeight || 120, k = Math.min(2, Math.max(1, root.devicePixelRatio || 1));
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      var x = cv.getContext('2d');
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(smallOf(d), 0, 0, cv.width, cv.height);
      cv.__done = true;
    }
    if (thumbQ.length) thumbRaf = requestAnimationFrame(thumbStep);
  }
  function thumbHtml(d, label) { return '<canvas class="sg-thumb" data-thumb="1" role="img" aria-label="' + esc(label) + '"></canvas>'; }
  function bindThumbs(el, list) {
    if (!el) return;
    el.querySelectorAll('canvas[data-thumb]').forEach(function (cv, i) { cv.__d = list[i]; });
    thumbs(el);
  }
  function nameIn(names, pid) { var n = names && names[pid]; return (n && n.n) || 'Someone'; }
  // One drawing as a picture: the paper, then a caption strip.
  function drawingCanvas(it, names) {
    var cv = document.createElement('canvas'), cap = 30;
    cv.width = W; cv.height = H + cap;
    var x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(paintLog(it.d), 0, 0, W, H);
    x.fillStyle = '#f4f4f2'; x.fillRect(0, H, W, cap);
    x.fillStyle = '#e2e2de'; x.fillRect(0, H, W, 1);
    x.font = '600 13px system-ui, -apple-system, Segoe UI, sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#2a2a28';
    var label = it.w + ' — drawn by ' + nameIn(names, it.p);
    x.fillText(label, 12, H + cap / 2, W - 200);
    x.font = '12px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillStyle = '#80807a'; x.textAlign = 'right';
    x.fillText(NAME, W - 12, H + cap / 2);
    return cv;
  }
  // The whole game on one sheet: three across, each with its word and drawer.
  function setCanvas(items, names, title) {
    var cols = Math.min(3, items.length), tw = 400, th = 300, cap = 24, gap = 16, pad = 20, head = 44;
    var rows = Math.ceil(items.length / cols), cv = document.createElement('canvas');
    cv.width = pad * 2 + cols * tw + (cols - 1) * gap; cv.height = head + pad + rows * (th + cap) + (rows - 1) * gap + pad;
    var x = cv.getContext('2d');
    x.fillStyle = '#f6f6f3'; x.fillRect(0, 0, cv.width, cv.height);
    x.font = '700 16px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillStyle = '#2a2a28'; x.textBaseline = 'middle';
    x.fillText(title, pad, head / 2 + 8);
    items.forEach(function (it, i) {
      var cx = pad + (i % cols) * (tw + gap), cy = head + pad / 2 + Math.floor(i / cols) * (th + cap + gap);
      x.fillStyle = '#ffffff'; x.fillRect(cx, cy, tw, th);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(smallOf(it.d), cx, cy, tw, th);
      x.strokeStyle = '#deded9'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, tw - 1, th - 1);
      x.font = '600 12.5px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillStyle = '#2a2a28';
      x.fillText(it.w, cx + 2, cy + th + cap / 2, tw / 2);
      x.font = '12px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillStyle = '#80807a'; x.textAlign = 'right';
      x.fillText(nameIn(names, it.p), cx + tw - 2, cy + th + cap / 2, tw / 2 - 8);
      x.textAlign = 'left';
    });
    return cv;
  }
  function blobOf(cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); }
  function slug(s) { return String(s || 'drawing').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'drawing'; }
  function toNote(cv, file) {
    if (typeof window.insertImageFile !== 'function') { toast('Pictures can’t be added to the note here', 'error'); return; }
    blobOf(cv).then(function (b) {
      if (!b) { toast('Couldn’t draw the picture', 'error'); return; }
      return Promise.resolve(window.insertImageFile(new File([b], file, { type: 'image/png' })));
    }).catch(function () { toast('Couldn’t add the picture', 'error'); });
  }
  function downloadCv(cv, file) {
    blobOf(cv).then(function (b) {
      if (!b) return;
      var a = document.createElement('a'), url = URL.createObjectURL(b);
      a.href = url; a.download = file;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  }

  // ---------------------------------------------------------------- the connection
  function connectTo(party, role, name) {
    disconnect();
    var host = role === 'host';
    var go = function () {
      if (!U) return;
      var x = null;
      try {
        x = Party(PN, {
          party: party, role: role, name: name || undefined, packs: PACKS || [], cfg: lastCfg(), recent: recentMap, onWord: noteRecent,
          onChange: function (k, arg) { if (X === x && U) onNet(x, k, arg); },
          onFinished: keepGame
        });
      } catch (e) { X = null; showMsg('bad'); return; }
      X = x;
      x.t0 = Date.now(); x.onlineAt = 0; x.noted = ''; x.buzzed = '';
      noteGame(party, { role: role });
      ssSet(SS_OPEN, payloadOf(party));
      ssDel(SS_LINK);
      setMode('game');
      x.start().then(function () { if (X === x) renderSoon(); }, function (e) { if (X === x) finished(e && e.code === 'busy' ? 'busy' : 'error'); });
    };
    if (host && !PACKS) { setMode('loading'); loadWords().then(go, function () { if (U) showMsg('load'); }); }
    else go();
  }
  function onNet(x, kind, arg) {
    switch (kind) {
      case 'status':
        if (x.status === 'online' && !x.onlineAt) x.onlineAt = Date.now();
        if (x.status !== 'online') x.onlineAt = 0;
        renderSoon(); break;
      case 'ended': finished('ended'); break;
      case 'kicked': finished('kicked'); break;
      case 'error': if (arg === 'too big') toast('This drawing got too big to share in full', 'error'); else finished(arg); break;
      case 'draw': paint(); patchSoon(); break;
      case 'chat': patchSoon(); break;
      case 'view': onView(x); renderSoon(); break;
      default: renderSoon();
    }
  }
  function onView(x) {
    var v = x.view;
    if (!v) return;
    var me = x.me(), tk = v.game + ':' + v.k;
    if (v.drawer === me && v.phase === 'pick' && x.buzzed !== tk) { x.buzzed = tk; if (Date.now() - x.t0 > 1500) vibrate(30); }
    var sig = v.phase + '|' + hostLabel(x);
    if (x.noted !== sig) { x.noted = sig; noteGame(x.party, { role: x.host ? 'host' : 'guest', phase: v.phase, hostName: hostLabel(x) }); }
    if (x.host && v.phase === 'lobby' && x.M) saveCfg(x.M.cfg);
    paint();
    minLabel();
  }
  function disconnect() {
    var x = X;
    X = null;
    if (U && U.live) U.live.pid = null;
    if (x) { try { x.close(); } catch (e) { /* ignore */ } }
  }
  // The game is over for this tab: the host ended it, we were removed, or couldn't get in.
  function finished(code) {
    var x = X;
    if (!x) return;
    var hostName = hostLabel(x);
    if (code === 'ended') { dropGame(x.party.id); PN.forget(x.party); }
    else if (code !== 'busy' && code !== 'error') dropIfGone(x.party);
    if (code !== 'error') ssDel(SS_OPEN);
    disconnect();
    U.retry = code === 'error' || code === 'busy' ? x.party : null;
    showMsg(code, hostName);
  }
  function dropIfGone(party) { if (!PN.idsHere(party).length) dropGame(party.id); }
  function hostLabel(x) {
    var h = null;
    x.roster.forEach(function (p) { if (p.host) h = p; });
    return (h && h.name) || (x.meta && x.meta.title) || (x.view && x.view.names && x.view.names[PN.HOST] && x.view.names[PN.HOST].n) || 'The host';
  }
  var WHY = {
    'not your turn': 'It isn’t your turn anymore.', stale: 'That turn is over.', empty: 'Type something first.', 'not now': 'Not right now.',
    'host only': 'Only the host can do that.', 'too big': 'That was too big to send.', 'nothing to do': 'Nothing to undo.', 'no words': 'Out of words — add packs or your own words.'
  };
  function why(r) { return WHY[r] || (r && /^needs /.test(r) ? 'Start needs at least ' + Model.MIN_PLAYERS + ' players.' : 'That didn’t work (' + r + ').'); }
  function who(pid) {
    var x = X, r = null;
    if (x && U.mode === 'game') x.roster.forEach(function (p) { if (p.id === pid) r = p; });
    if (r) return { n: r.name, c: r.css, on: r.on, me: r.me };
    var n = (curView() || {}).names, e = n && n[pid];
    return { n: (e && e.n) || 'Someone', c: colorCss(e && e.c), on: true, me: !!(x && U.mode === 'game' && pid === x.me()) };
  }

  // ---- what the screens read: the networked game or pass and play
  function inPP() { return !!U && U.mode === 'pp' && !!S && !!S.G; }
  function curView() { return inPP() ? S.view() : X && U && U.mode === 'game' ? X.view : null; }
  function ctl() { return inPP() ? S : X && U && U.mode === 'game' ? X : null; }
  function curDisp() { return inPP() ? S.disp() : X && U && U.mode === 'game' ? X.disp : null; }
  function meId() { return inPP() ? (S.G.drawer || '') : X ? X.me() : ''; }
  function clock() { return inPP() ? Date.now() : X ? X.now() : Date.now(); }
  function amDrawing() { var v = curView(); return !!v && v.phase === 'draw' && (inPP() || v.drawer === meId()); }

  // ---------------------------------------------------------------- the panel
  function open() {
    try { Cade.closeAllMenus(); } catch (e) { /* ignore */ }
    if (document.getElementById(PANEL_ID)) {
      if (U && String(location.hash || '').indexOf('party=') >= 0) { route(); return; }   // a link opened while it's up
      close();
      return;
    }
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="sg" tabindex="-1"><div class="sg-bar" hidden></div><div class="sg-banner" role="status" hidden></div>' +
      '<div class="sg-main"></div><div class="sg-scrim" hidden></div><div class="sg-sheet" role="dialog" hidden></div></div>');
    var rootEl = el.querySelector('.sg');
    U = { el: el, root: rootEl, bar: rootEl.querySelector('.sg-bar'), banner: rootEl.querySelector('.sg-banner'), main: rootEl.querySelector('.sg-main'),
      scrim: rootEl.querySelector('.sg-scrim'), sheet: rootEl.querySelector('.sg-sheet'),
      mode: 'loading', key: '', barH: '', bannerT: '', sheetKind: '', sheetArg: null, armed: '', armT: 0, msg: null, msgN: 0, joinParty: null, joinNote: '',
      gal: null, item: null, tickT: 0, retry: null, rq: 0, pq: 0, live: null, pen: pen(), tray: false, peek: false, penSeen: false, ro: null, sent: 0 };
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = minText;
    el._onClose = cleanup;
    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('change', onChangeEv);
    rootEl.addEventListener('keydown', onKey);
    rootEl.addEventListener('pointerdown', onPress);
    rootEl.addEventListener('pointerup', onRelease);
    rootEl.addEventListener('pointercancel', onRelease);
    rootEl.addEventListener('pointerleave', onRelease);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    if (window.visualViewport) { visualViewport.addEventListener('resize', onVV); visualViewport.addEventListener('scroll', onVV); }
    window.addEventListener('pagehide', savePPNow);
    if (typeof ResizeObserver === 'function') { U.ro = new ResizeObserver(onResize); U.ro.observe(rootEl); }
    U.tickT = setInterval(tick, 500);
    galLoad().then(function (list) { if (U && !U.gal) { U.gal = list; if (U.mode === 'home') { U.key = ''; render(); } } });
    onVV();
    route();
    if (fine()) setTimeout(function () { try { if (U && !rootEl.contains(document.activeElement)) rootEl.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 0);
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function cleanup() {
    if (!U) return;
    var u = U;
    savePPNow();
    disconnect();   // this tab stays in the game: reopening (or a reload) rejoins it
    clearInterval(u.tickT); clearTimeout(u.armT);
    if (u.live && u.live.raf) cancelAnimationFrame(u.live.raf);
    if (u.rq) cancelAnimationFrame(u.rq);
    if (u.ro) u.ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    if (window.visualViewport) { visualViewport.removeEventListener('resize', onVV); visualViewport.removeEventListener('scroll', onVV); }
    window.removeEventListener('pagehide', savePPNow);
    U = null;
    S = null;
    try { if (!document.documentElement.classList.contains('cade-solo')) Cade.editor.focus(); } catch (e) { /* ignore */ }
  }
  function hiddenNow() { return !U || document.hidden || !!(Cade.isMinimized && Cade.isMinimized(U.el)); }
  function onVis() { if (U && !document.hidden) { render(); paint(true); } }
  function onRestore() { if (U) { U.key = ''; render(); paint(true); } }
  function minText() {
    var v = curView(), me = meId();
    if (v && v.phase === 'pick' && v.drawer === me && !inPP()) return ICON + ' Pick a word';
    if (v && v.phase === 'draw') return ICON + (v.drawer === me && !inPP() ? ' Your turn to draw' : ' Guess!');
    if (v && v.phase === 'end') return ICON + ' Results';
    return ICON + ' ' + NAME;
  }
  function minLabel() { if (U && U.el.__dockChip && Cade.isMinimized && Cade.isMinimized(U.el)) U.el.__dockChip.textContent = minText(); }
  // A full-window link on a phone: the panel follows the visible part of the window, so an
  // open keyboard never pushes the canvas out of sight (and the input stays above it).
  function onVV() {
    if (!U) return;
    var vv = window.visualViewport, solo = document.documentElement.classList.contains('cade-solo');
    var kb = !!vv && !fine() && vv.height < window.innerHeight * 0.8;
    U.root.classList.toggle('is-kb', kb);
    if (solo && vv) {
      var st = U.el.style, h = Math.round(vv.height) + 'px';
      st.setProperty('height', h, 'important'); st.setProperty('max-height', h, 'important'); st.setProperty('min-height', '0px', 'important');
      st.setProperty('top', Math.max(0, Math.round(vv.offsetTop)) + 'px', 'important');
    }
    fitCanvas();
    stickChat();
  }
  function onResize() {
    if (!U) return;
    var w = U.root.clientWidth;
    U.root.classList.toggle('is-wide', w >= 700);
    U.root.classList.toggle('is-narrow', w < 480);
    fitCanvas();
    stickChat();
  }

  // Where to go when the panel opens: an invite link in the address bar, this tab's
  // pending link or open game (a reload), else the start screen.
  function route() {
    setMode('loading');
    loadNet().then(function () {
      if (!U) return;
      var r = PN.takeLink(GAME);
      if (r && !r.ok) { showMsg(r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'); return; }
      if (r && r.ok) { arrive(r.party); return; }
      var pend = ssGet(SS_LINK), p = pend && PN.decodeLink(pend, GAME);
      if (p) { arrive(p); return; }
      ssDel(SS_LINK);
      var cur = ssGet(SS_OPEN), q2 = cur && PN.decodeLink(cur, GAME);
      if (q2) { arrive(q2); return; }
      ssDel(SS_OPEN);
      setMode('home');
    }, function () { if (U) showMsg('load'); });
  }
  function arrive(party) {
    if (X && X.party.id === party.id && !X.closed()) { ssDel(SS_LINK); setMode('game'); return; }
    var hostHere = PN.hostHere(party);
    if (hostHere && !PN.inUse(party, PN.HOST)) { connectTo(party, 'host', null); return; }
    if (PN.knownPid(party)) { connectTo(party, 'guest', null); return; }
    disconnect();
    U.joinParty = party;
    U.joinNote = hostHere ? 'You’re hosting this game in another tab. Join here as another player?' : '';
    ssSet(SS_LINK, payloadOf(party));
    setMode('join');
  }

  // ---------------------------------------------------------------- rendering
  function setMode(m) { if (!U) return; U.mode = m; closeSheet(); disarm(); U.tray = false; render(); }
  function showMsg(code, name) { if (!U) return; U.msg = { code: code, name: name || '' }; U.msgN++; setMode('msg'); }
  function screen() {
    if (U.mode === 'game') {
      var x = X, v = x && x.view;
      if (!x) return 'home';
      if (!v) return 'connecting';
      if (v.phase === 'lobby') return 'lobby';
      if (v.phase === 'end') return 'end';
      return 'play';
    }
    if (U.mode === 'pp') {
      if (!S || !S.G) return 'home';
      var G = S.G;
      if (G.phase === 'end') return 'end';
      if (G.phase === 'pick') return S.shown === G.k ? 'ppick' : 'pcover';
      return 'play';
    }
    return U.mode;
  }
  function screenKey(sc) {
    var v = curView();
    switch (sc) {
      case 'lobby': return 'lobby:' + X.party.id + ':' + v.game;
      case 'play': return 'play:' + (inPP() ? 'pp:' + S.G.began : X.party.id) + ':' + v.game;
      case 'end': return 'end:' + (inPP() ? 'pp:' + S.G.began : X.party.id) + ':' + v.game;
      case 'pcover': case 'ppick': return sc + ':' + S.G.k;
      case 'gitem': return 'gitem:' + (U.item ? U.item.id : '');
      case 'msg': return 'msg:' + U.msgN;
      default: return sc;
    }
  }
  function renderSoon() { if (U && !U.rq) U.rq = requestAnimationFrame(function () { if (U) { U.rq = 0; render(); } }); }
  function patchSoon() { if (U && !U.pq) U.pq = requestAnimationFrame(function () { if (U) { U.pq = 0; var sc = screen(); if (U.key === screenKey(sc) && PATCH[sc]) PATCH[sc](); } }); }
  function render() {
    if (!U) return;
    if (U.rq) { cancelAnimationFrame(U.rq); U.rq = 0; }
    var sc = screen(), key = screenKey(sc);
    U.el.classList.toggle('sg-playing', sc === 'play');
    renderBar(sc);
    renderBanner();
    if (key !== U.key) {
      var keep = keepInput();
      U.key = key;
      U.main.innerHTML = (BUILD[sc] || BUILD.loading)();
      U.main.scrollTop = 0;
      U.root.setAttribute('data-sc', sc);
      if (U.live) { U.live.cv = null; U.live.pid = null; }
      if (AFTER[sc]) AFTER[sc]();
      restoreInput(keep);
    }
    if (PATCH[sc]) PATCH[sc]();
    if (U.sheetKind) fillSheet();
    minLabel();
  }
  // a half-typed guess survives a screen change
  function keepInput() { var i = q('[data-in="say"]'); return i ? { v: i.value, f: document.activeElement === i } : null; }
  function restoreInput(k) { var i = q('[data-in="say"]'); if (i && k) { i.value = k.v; if (k.f) try { i.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
  // Fill a [data-p] slot only when its HTML changed; keep keyboard focus on the same control.
  function fill(name, html) {
    var el = U.main.querySelector('[data-p="' + name + '"]');
    if (!el || el.__h === html) return el;
    var f = document.activeElement, sels = [];
    if (f && el.contains(f) && f.getAttribute('data-a')) {
      var base = '[data-a="' + f.getAttribute('data-a') + '"]' + (f.getAttribute('data-k') ? '[data-k="' + f.getAttribute('data-k') + '"]' : '');
      if (f.getAttribute('data-v') != null) sels.push(base + '[data-v="' + f.getAttribute('data-v') + '"]');
      sels.push(base);
    }
    el.__h = html;
    el.innerHTML = html;
    for (var i = 0; i < sels.length; i++) {
      var g = null;
      try { g = el.querySelector(sels[i]); } catch (e) { g = null; }
      if (g && !g.disabled) { g.focus(); break; }
    }
    return el;
  }
  function q(sel) { return U ? U.main.querySelector(sel) : null; }
  function setText(name, t) { var el = U && U.main.querySelector('[data-p="' + name + '"]'); if (el && el.textContent !== t) el.textContent = t; return el; }

  function renderBar(sc) {
    var x = X, show = (U.mode === 'game' && !!x && sc !== 'play') || (U.mode === 'pp' && sc !== 'play');
    U.bar.hidden = !show;
    if (!show) { U.barH = ''; return; }
    var h;
    if (U.mode === 'pp') {
      h = '<span class="sg-where">' + icon('phone', 14) + 'Pass and play' + (S && S.G && S.G.phase !== 'end' ? ' · round ' + (S.G.round + 1) + ' of ' + S.G.cfg.rounds : '') + '</span>' +
        '<button type="button" class="sg-ib" data-a="menu" aria-label="Game menu" aria-haspopup="menu" title="Game menu">' + icon('more', 18) + '</button>';
    } else {
      var v = x.view, where = 'Connecting…';
      if (v) where = v.phase === 'lobby' ? 'Getting ready' : v.phase === 'end' ? 'Final scores' : 'Round ' + (v.round + 1) + ' of ' + v.rounds;
      var n = x.roster.filter(function (p) { return !p.left; }).length;
      var stl = x.status === 'online' ? 'Online' : x.status === 'offline' ? 'Offline' : 'Connecting';
      h = '<span class="sg-where">' + esc(where) + '</span>' +
        '<button type="button" class="sg-chip" data-a="players" aria-label="Players: ' + n + ' — ' + stl + '" title="' + stl + '"><span class="sg-sd is-' + x.status + '"></span>' + icon('users', 14) + '<span class="sg-num">' + n + '</span></button>' +
        '<button type="button" class="sg-ib" data-a="menu" aria-label="Game menu" aria-haspopup="menu" title="Game menu">' + icon('more', 18) + '</button>';
    }
    if (h !== U.barH) { U.barH = h; U.bar.innerHTML = h; }
  }
  function renderBanner() {
    var x = X, t = '';
    if (U.mode === 'game' && x) {
      if (x.status === 'offline') t = 'You’re offline. Your moves go out when you’re back.';
      else if (!x.host && x.view && x.party.db !== 'local' && x.onlineAt && Date.now() - x.onlineAt > 3000) {
        var h = null;
        x.roster.forEach(function (p) { if (p.host) h = p; });
        if (h && !h.on) t = h.name + ' (the host) is away — the game carries on when they’re back.';
      } else if (!x.view && x.status === 'online' && Date.now() - x.t0 > 5000) t = 'Waiting for ' + hostLabel(x) + '’s device — the game shows up once it’s online.';
    }
    U.banner.hidden = !t;
    if (t !== U.bannerT) { U.bannerT = t; U.banner.textContent = t; }
  }

  // ---------------------------------------------------------------- screens
  var BUILD = {}, AFTER = {}, PATCH = {};
  var PACK_NAMES = { easy: 'Starters', medium: 'Classics', hard: 'Challenge', animals: 'Animals', food: 'Food', objects: 'Objects', actions: 'Actions', places: 'Places' };
  var DIFFS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['mixed', 'Mixed']];
  BUILD.loading = function () { return '<div class="sg-center sg-muted"><span class="sg-pulse"></span> Opening…</div>'; };
  BUILD.connecting = function () {
    return '<div class="sg-center"><div class="sg-art" aria-hidden="true"><i></i><i></i><i></i></div><div class="sg-muted">Connecting to the game…</div>' +
      btn('m-home', 'Back to start', { cls: 'sg-quiet' }) + '</div>';
  };

  // ---- home
  BUILD.home = function () {
    var h = PN.hosting(), list = games(), name = myName(), pp = ssGet(SS_PP);
    var host = h.can
      ? btn('host', 'Host a game', { cls: 'sg-primary sg-wide', icon: 'link' }) +
        '<button type="button" class="sg-link" data-a="local">or try it in tabs on this device</button>'
      : '<div class="sg-note"><b>Inviting friends uses Sync.</b> The game travels through your own Sync database, so turn it on to play across devices (Settings → Devices &amp; sync). Until then, play on one device: pass it around, or open each player in a tab of this browser.</div>' +
        btn('local', 'Try it in tabs on this device', { cls: 'sg-primary sg-wide' });
    var rows = list.map(function (g) {
      var by = g.role === 'host' ? 'you’re hosting' : 'with ' + (g.hostName || 'friends');
      var phase = g.phase === 'end' ? 'finished' : g.phase === 'lobby' || !g.phase ? 'in the lobby' : 'in progress';
      return '<li class="sg-grow"><button type="button" class="sg-gopen" data-a="rejoin" data-id="' + esc(g.id) + '">' +
        '<span class="sg-gic">' + icon('brush', 16) + '</span>' +
        '<span class="sg-gmain"><span class="sg-gname">' + esc(NAME + ' · ' + by) + '</span><span class="sg-gsub">' + esc(phase + ' · ' + ago(g.at) + (g.local ? ' · this device' : '')) + '</span></span>' +
        '<span class="sg-ggo">Rejoin</span></button>' +
        '<button type="button" class="sg-ib" data-a="forget" data-id="' + esc(g.id) + '" aria-label="Remove from this list" title="Remove from this list">' + icon('x', 14) + '</button></li>';
    }).join('');
    var gn = U.gal ? U.gal.length : 0;
    return '<div class="sg-stack sg-home">' +
      '<div class="sg-hero"><div class="sg-art" aria-hidden="true"><i></i><i></i><i></i></div><div>' +
        '<h2 class="sg-title">' + NAME + '</h2>' +
        '<p class="sg-sub">One player draws a secret word, everyone else races to guess it in the chat. Hints appear as time runs out. For 3 to 10 players.</p></div></div>' +
      '<label class="sg-field"><span class="sg-lab">Your name</span><input class="sg-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="What should we call you?" value="' + esc(name) + '"></label>' +
      '<div class="sg-hostbox">' + host + '</div>' +
      '<div class="sg-field"><span class="sg-lab">Got an invite link?</span><div class="sg-row sg-nowrap"><input class="sg-in" data-in="link" spellcheck="false" autocomplete="off" placeholder="Paste it here" aria-label="Invite link">' + btn('paste-join', 'Join') + '</div></div>' +
      (rows ? '<section class="sg-sec"><div class="sg-lab">Your games</div><ul class="sg-glist">' + rows + '</ul></section>' : '') +
      '<div class="sg-rows">' +
        (pp ? '<button type="button" class="sg-rowbtn" data-a="presume">' + icon('phone', 16) + '<span>Resume pass and play</span><span class="sg-muted">a game on this device</span><span class="sg-chev">›</span></button>' : '') +
        '<button type="button" class="sg-rowbtn" data-a="ppsetup">' + icon('phone', 16) + '<span>Pass and play</span><span class="sg-muted">one device, handed around</span><span class="sg-chev">›</span></button>' +
        '<button type="button" class="sg-rowbtn" data-a="gallery">' + icon('grid', 16) + '<span>Gallery</span><span class="sg-muted">' + (gn ? plural(gn, 'finished game') : 'finished games land here') + '</span><span class="sg-chev">›</span></button>' +
      '</div></div>';
  };
  function needName() {
    var inp = q('[data-in="name"]'), n = PN.cleanName(inp ? inp.value : myName());
    if (!n) {
      toast('Add your name first');
      if (inp) { inp.focus(); inp.classList.remove('sg-shake'); void inp.offsetWidth; inp.classList.add('sg-shake'); }
      return '';
    }
    Cade.store.set(K_NAME, n);
    return n;
  }
  function hostNew(local) {
    var name = needName();
    if (!name) return;
    var h = PN.hosting(), db = local ? 'local' : h.db;
    if (!db) { toast('Hosting needs Sync — try it on this device instead'); return; }
    connectTo(PN.newParty({ game: GAME, db: db }), 'host', name);
  }

  // ---- join (from a link)
  BUILD.join = function () {
    var p = U.joinParty, local = p && p.db === 'local';
    return '<div class="sg-stack sg-joincard">' +
      '<div class="sg-hero"><div class="sg-art" aria-hidden="true"><i></i><i></i><i></i></div><div>' +
        '<div class="sg-lab">You’re invited to play</div><h2 class="sg-title">' + NAME + '</h2>' +
        '<p class="sg-sub">Take turns drawing a secret word while the others guess it in the chat — the quicker the guess, the more points.</p></div></div>' +
      (U.joinNote ? '<div class="sg-note">' + esc(U.joinNote) + '</div>' : '') +
      (local ? '<div class="sg-note">This game runs in this browser only — every player is a tab or window of it.</div>' : '') +
      '<label class="sg-field"><span class="sg-lab">Your name</span><input class="sg-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="What should we call you?" value="' + esc(myName()) + '"></label>' +
      btn('join', 'Join the game', { cls: 'sg-primary sg-wide' }) +
      '<button type="button" class="sg-link" data-a="m-home">Not now</button></div>';
  };
  AFTER.join = function () { var i = q('[data-in="name"]'); if (i && fine()) i.focus(); };
  function joinNow() {
    var name = needName(), p = U.joinParty;
    if (!name || !p) return;
    connectTo(p, 'guest', name);
  }

  // ---- messages
  var MSG = {
    ended: ['The game is over', '{h} ended this game. Finished games are in your gallery.'],
    kicked: ['You’re out of this game', '{h} removed you from the game.'],
    full: ['This game is full', 'It already has ' + Model.MAX_PLAYERS + ' players. Ask the host about the next one.'],
    locked: ['This game is closed', 'The host isn’t taking new players right now.'],
    busy: ['Open in another tab', 'You’re hosting this game in another tab of this browser. Carry on there, or close it and try again here.'],
    error: ['Couldn’t open the game', 'Something went wrong while connecting. Check your connection and try again.'],
    load: ['Couldn’t load the game', 'Part of the game didn’t load. Check your connection and try again.'],
    bad: ['That link isn’t complete', 'Party links are long: ask for it again, and copy all of it.'],
    game: ['That’s a link for another game', 'Open it from the game it belongs to.'],
    version: ['This link needs a newer Cade.txt', 'Reload the page to update, then open the link again.']
  };
  BUILD.msg = function () {
    var m = U.msg || { code: 'error' }, t = MSG[m.code] || MSG.error;
    var retry = m.code === 'load' || ((m.code === 'error' || m.code === 'busy') && U.retry);
    return '<div class="sg-center sg-msg"><div class="sg-msgic">' + icon('brush', 30) + '</div>' +
      '<h2 class="sg-title">' + esc(t[0]) + '</h2><p class="sg-sub">' + esc(t[1].replace('{h}', m.name || 'The host')) + '</p>' +
      '<div class="sg-row sg-row-c">' + (retry ? btn('retry', 'Try again') : '') + btn('m-home', 'Back to start', { cls: 'sg-primary' }) + '</div></div>';
  };

  // ---- settings (the lobby, pass and play)
  function seg(k, opts, cur) {
    return '<div class="sg-seg" role="group">' + opts.map(function (o) {
      var on = String(o[0]) === String(cur);
      return '<button type="button" data-a="cfg" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + on + '"' + (on ? ' class="is-on"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function stepper(k, val, lo, hi) {
    return '<div class="sg-step"><button type="button" data-a="cfg" data-k="' + k + '" data-v="' + (val - 1) + '" aria-label="Fewer"' + (val <= lo ? ' disabled' : '') + '>−</button>' +
      '<span class="sg-stepv">' + val + '</span>' +
      '<button type="button" data-a="cfg" data-k="' + k + '" data-v="' + (val + 1) + '" aria-label="More"' + (val >= hi ? ' disabled' : '') + '>+</button></div>';
  }
  function packCount(id) {
    var p = (PACKS || []).filter(function (x) { return x.id === id; })[0];
    return p ? Words.packList(p).length : 0;
  }
  function cfgControls(c) {
    var chips = Model.PACK_IDS.map(function (id) {
      var on = c.packs.indexOf(id) >= 0, n = packCount(id);
      return '<button type="button" class="sg-pack' + (on ? ' is-on' : '') + '" data-a="pack" data-v="' + id + '" aria-pressed="' + on + '">' + (on ? icon('check', 13) : '') + '<span>' + PACK_NAMES[id] + '</span>' + (n ? '<small class="sg-num">' + n + '</small>' : '') + '</button>';
    }).join('');
    return '<div class="sg-lab">The game</div>' +
      '<div class="sg-set"><span class="sg-setl">Rounds<small>everyone draws once a round</small></span>' + stepper('rounds', c.rounds, 1, Model.MAX_ROUNDS) + '</div>' +
      '<div class="sg-set"><span class="sg-setl">Time to draw</span>' + seg('time', Model.TIMES.map(function (t) { return [t, t + ' s']; }), c.time) + '</div>' +
      '<div class="sg-set"><span class="sg-setl">Words<small>' + (c.diff === 'mixed' ? 'the drawer picks from one of each' : 'the three to pick from') + '</small></span>' + seg('diff', DIFFS, c.diff) + '</div>' +
      '<div class="sg-set sg-set-col"><span class="sg-setl">Word packs' + (c.only ? '<small>off: only your own words</small>' : '') + '</span><div class="sg-packs' + (c.only ? ' is-off' : '') + '">' + chips + '</div></div>' +
      '<div class="sg-set"><span class="sg-setl">Letter hints<small>a few letters show as time runs out</small></span>' + seg('hints', [['1', 'On'], ['0', 'Off']], c.hints ? '1' : '0') + '</div>';
  }
  function customBox(list) {
    return '<details class="sg-card sg-custom"' + (list.length ? ' open' : '') + '><summary><span class="sg-lab">Your own words</span><span class="sg-muted sg-num" data-p="ccount"></span></summary>' +
      '<textarea class="sg-ta" data-in="custom" rows="3" spellcheck="false" placeholder="Paste a list — one per line, or separated by commas. Inside jokes welcome.">' + esc(list.join('\n')) + '</textarea>' +
      '<div class="sg-set"><span class="sg-setl">Use them</span><span data-p="only"></span></div></details>';
  }
  function cfgSummary(c) {
    var parts = [plural(c.rounds, 'round'), c.time + ' s to draw', (DIFFS.filter(function (d) { return d[0] === c.diff; })[0] || DIFFS[3])[1].toLowerCase() + ' words', c.hints ? 'letter hints' : 'no hints'];
    var packs = c.only ? 'Only the host’s own words' : c.packs.map(function (p) { return PACK_NAMES[p]; }).join(', ') + (c.custom ? ' + ' + plural(c.custom, 'word') + ' of the host’s own' : '');
    return '<div class="sg-lab">The game</div><p class="sg-sumh">' + esc(parts.join(' · ')) + '</p><p class="sg-sub">' + esc(packs) + '</p>';
  }
  function curCfg() { return inPP() || U.mode === 'ppsetup' ? U.ppCfg : X && X.host && X.M ? X.M.cfg : X && X.view ? X.view.cfg : lastCfg(); }
  function setCfg(k, val) {
    var d = {}, c = curCfg();
    if (k === 'hints' || k === 'only') d[k] = val === '1' || val === true;
    else if (k === 'diff' || k === 'custom' || k === 'packs') d[k] = val;
    else d[k] = +val;
    if (U.mode === 'ppsetup') { U.ppCfg = Model.cleanCfg(d, c); saveCfg(U.ppCfg); PATCH.ppsetup(); return; }
    var x = X;
    if (!x || !x.host) return;
    x.act('cfg', d).then(function (r) { if (!r.ok) toast(why(r.why), 'error'); });
  }
  function togglePack(id) {
    var c = curCfg(), packs = c.packs.slice(), i = packs.indexOf(id);
    if (i >= 0) { if (packs.length === 1 && !c.custom.length) { toast('Keep at least one pack (or add your own words)'); return; } packs.splice(i, 1); }
    else packs.push(id);
    setCfg('packs', packs);
  }
  var customT = 0;
  function customSoon(ta) { clearTimeout(customT); customT = setTimeout(function () { if (U && ta.isConnected) commitCustom(ta); }, 700); }
  function commitCustom(ta) {
    clearTimeout(customT);
    var list = Words.parseList(ta.value), c = curCfg();
    if (list.join('\n') === (c.custom || []).join('\n')) return;
    setCfg('custom', list);
  }
  function patchCustom() {
    var c = curCfg(), ta = q('[data-in="custom"]');
    if (!ta || !c) return;
    var n = Words.parseList(ta.value).length;
    setText('ccount', n ? plural(n, 'word') : 'none yet');
    fill('only', n ? seg('only', [['0', 'Mixed in'], ['1', 'Only these']], c.only ? '1' : '0') : '<span class="sg-muted">Add a few first</span>');
  }

  // ---- the lobby
  BUILD.lobby = function () {
    var x = X, local = x.party.db === 'local';
    return '<div class="sg-stack">' +
      '<section class="sg-card"><div class="sg-lab">Invite players</div>' +
        '<div class="sg-linkrow"><input class="sg-in sg-linkin" readonly aria-label="Invite link" value="' + esc(linkOf(x.party)) + '">' +
        btn('copy', 'Copy', { icon: 'copy' }) + (navigator.share && !local ? btn('share', 'Share', { icon: 'share' }) : '') + '</div>' +
        '<p class="sg-hint">' + (local ? 'This game lives in this browser: open the link in another tab or window for each player.'
          : 'Anyone with the link can join until the game ends — it carries the game’s key, so send it only to your players.') + '</p></section>' +
      '<section class="sg-card"><div class="sg-lab">Players <span class="sg-num" data-p="pcount"></span></div><ul class="sg-players" data-p="players"></ul></section>' +
      '<section class="sg-card" data-p="cfg"></section>' +
      (x.host ? customBox(x.M ? x.M.cfg.custom : []) : '') +
      '<div class="sg-foot" data-p="foot"></div></div>';
  };
  PATCH.lobby = function () {
    var x = X, v = x.view, n = x.roster.filter(function (p) { return !p.left; }).length;
    fill('pcount', n + ' / ' + Model.MAX_PLAYERS);
    fill('players', playersHtml());
    fill('cfg', x.host && x.M ? cfgControls(x.M.cfg) : cfgSummary(v.cfg));
    if (x.host) patchCustom();
    var foot;
    if (x.host) {
      var okN = n >= Model.MIN_PLAYERS;
      foot = btn('start', okN ? 'Start · ' + plural(n, 'player') : 'Start', { cls: 'sg-primary sg-wide', disabled: !okN }) +
        '<p class="sg-hint">' + (!okN ? 'Waiting for ' + plural(Model.MIN_PLAYERS - n, 'more player') + ' — it takes ' + Model.MIN_PLAYERS + ' to play.' : 'Players who join later come in at once and draw this round.') + '</p>';
    } else foot = '<p class="sg-waitline"><span class="sg-pulse"></span>Waiting for ' + esc(hostLabel(x)) + ' to start…</p>';
    fill('foot', foot);
  };
  function playersHtml() {
    var x = X;
    return x.roster.filter(function (p) { return !p.left; }).map(function (p) {
      var act = p.act ? p.act + '…' : !p.on ? (x.away[p.id] ? 'away' : 'joining…') : '';
      var arm = U.armed === 'kick:' + p.id;
      var kick = x.host && !p.me ? '<button type="button" class="sg-ib sg-kick' + (arm ? ' is-armed' : '') + '" data-a="kick" data-v="' + p.id + '" aria-label="Remove ' + esc(p.name) + '" title="Remove ' + esc(p.name) + '">' + (arm ? 'Remove?' : icon('x', 14)) + '</button>' : '';
      return '<li class="sg-pr" style="--pc:' + p.css + '"><span class="sg-pdot' + (p.on ? ' is-on' : '') + '" title="' + (p.on ? 'online' : 'away') + '"></span>' +
        '<span class="sg-pname">' + esc(p.name) + '</span>' + (p.host ? '<span class="sg-tag">host</span>' : '') + (p.me ? '<span class="sg-tag sg-tag-me">you</span>' : '') +
        '<span class="sg-pact">' + esc(act) + '</span>' + kick + '</li>';
    }).join('');
  }

  // ---- pass and play: setup
  function ppNamesSaved() { var a = sget(K_PP, null); return Array.isArray(a) && a.length >= 2 ? a.slice(0, Model.MAX_PLAYERS).map(String) : [myName() || '', '', '']; }
  BUILD.ppsetup = function () {
    return '<div class="sg-stack">' +
      '<div class="sg-row"><button type="button" class="sg-ib" data-a="m-home" aria-label="Back" title="Back">' + icon('back', 18) + '</button><div class="sg-lab">Pass and play</div></div>' +
      '<p class="sg-sub">One device, handed around. The drawer peeks at the words alone, then draws for everyone to see; tap each player in as they call out the right word.</p>' +
      '<section class="sg-card"><div class="sg-lab">Players <span class="sg-num" data-p="ppn"></span></div><div class="sg-ppnames" data-p="ppnames"></div>' +
        '<button type="button" class="sg-link sg-left" data-a="pp-add" data-p="ppadd">' + icon('plus', 14) + ' Add a player</button></section>' +
      '<section class="sg-card" data-p="cfg"></section>' + customBox(U.ppCfg.custom) +
      '<div class="sg-foot">' + btn('pp-start', 'Start', { cls: 'sg-primary sg-wide' }) + '<p class="sg-hint">2 to ' + Model.MAX_PLAYERS + ' players. The scores and every drawing go to the gallery at the end.</p></div></div>';
  };
  AFTER.ppsetup = function () { ppNamesFill(U.ppNames); };
  function ppNamesFill(names) {
    var el = q('[data-p="ppnames"]');
    if (!el) return;
    el.innerHTML = names.map(function (n, i) {
      return '<div class="sg-ppname"><span class="sg-pdot is-on" style="--pc:' + colorCss(PN.COLORS[i % PN.COLORS.length].hex) + '"></span>' +
        '<input class="sg-in" data-in="ppname" data-i="' + i + '" maxlength="24" spellcheck="false" autocomplete="off" placeholder="Player ' + (i + 1) + '" value="' + esc(n) + '" aria-label="Player ' + (i + 1) + '">' +
        (names.length > 2 ? '<button type="button" class="sg-ib" data-a="pp-del" data-v="' + i + '" aria-label="Remove player ' + (i + 1) + '" title="Remove">' + icon('x', 14) + '</button>' : '') + '</div>';
    }).join('');
    PATCH.ppsetup();
  }
  PATCH.ppsetup = function () {
    setText('ppn', U.ppNames.length + ' / ' + Model.MAX_PLAYERS);
    var add = q('[data-p="ppadd"]');
    if (add) add.hidden = U.ppNames.length >= Model.MAX_PLAYERS;
    fill('cfg', cfgControls(U.ppCfg));
    patchCustom();
  };
  function ppReadNames() { U.main.querySelectorAll('[data-in="ppname"]').forEach(function (i) { U.ppNames[+i.getAttribute('data-i')] = i.value; }); }
  function ppStart() {
    ppReadNames();
    var ta = q('[data-in="custom"]');
    if (ta) U.ppCfg = Model.cleanCfg({ custom: Words.parseList(ta.value) }, U.ppCfg);
    var names = U.ppNames.map(function (n) { return PN.cleanName(n); });
    if (names.some(function (n) { return !n; })) { toast('Give every player a name (or remove the empty ones)'); return; }
    var seen = {};
    if (names.some(function (n) { var k = n.toLowerCase(); if (seen[k]) return true; seen[k] = 1; return false; })) { toast('Two players have the same name'); return; }
    sset(K_PP, names); saveCfg(U.ppCfg);
    loadWords().then(function () {
      if (!U) return;
      S = Solo({ packs: PACKS, recent: recentMap, onWord: noteRecent });
      var r = S.setup(names, U.ppCfg, PN.COLORS.map(function (c) { return c.hex; }));
      if (r !== true) { S = null; toast(why(r), 'error'); return; }
      setMode('pp'); savePP();
    }, function () { toast('Couldn’t load the words — check your connection', 'error'); });
  }
  function ppResume() {
    var raw = ssGet(SS_PP), o = null;
    try { o = JSON.parse(raw || 'null'); } catch (e) { o = null; }
    loadWords().then(function () {
      if (!U) return;
      S = Solo({ packs: PACKS, recent: recentMap, onWord: noteRecent });
      if (!o || !S.restore(o.G, o.ps)) { S = null; ssDel(SS_PP); toast('That game can’t be resumed'); setMode('home'); return; }
      S.shown = o.shown || 0;
      U.ppCfg = S.G.cfg;
      setMode('pp');
    }, function () { toast('Couldn’t load the words — check your connection', 'error'); });
  }
  var ppT = 0;
  function savePP() { clearTimeout(ppT); ppT = setTimeout(savePPNow, 400); }
  function savePPNow() {
    clearTimeout(ppT);
    if (!S || !S.G) return;
    if (S.G.phase === 'end') { ssDel(SS_PP); return; }
    try { ssSet(SS_PP, JSON.stringify({ G: S.G, ps: S.ps, shown: S.shown })); } catch (e) { /* too big for this tab */ }
  }
  function ppAfter() {   // after any pass-and-play move
    if (!S || !S.G) return;
    if (S.G.phase === 'end' && !S.kept) { S.kept = 1; keepGame(S.record()); }
    savePP();
    render();
    paint(true);
  }
  // ---- pass and play: hand the device to the drawer; they pick alone
  BUILD.pcover = function () {
    var G = S.G, d = who(G.drawer);
    return '<div class="sg-center sg-cover">' +
      '<span class="sg-av sg-av-big" style="--pc:' + d.c + '">' + initial(d.n) + '</span>' +
      '<div class="sg-lab">Round ' + (G.round + 1) + ' of ' + G.cfg.rounds + ' · ' + esc(d.n) + ' draws</div>' +
      '<h2 class="sg-title">Pass it to ' + esc(d.n) + '</h2>' +
      '<p class="sg-sub">Only ' + esc(d.n) + ' should see the next screen — it shows the words.</p>' +
      btn('pshow', 'I’m ' + esc(d.n) + ' — show my words', { cls: 'sg-primary sg-wide' }) +
      '<button type="button" class="sg-link" data-a="pskip">Skip ' + esc(d.n) + '’s turn</button></div>';
  };
  BUILD.ppick = function () {
    var G = S.G, d = who(G.drawer);
    return '<div class="sg-center sg-cover">' +
      '<div class="sg-lab">' + esc(d.n) + ', pick a word to draw</div>' +
      '<div class="sg-choices sg-choices-lg">' + G.choices.map(function (c, i) {
        return '<button type="button" class="sg-choice" data-a="pick" data-v="' + i + '"><span>' + esc(c.w) + '</span>' + tierDots(c.t) + '</button>';
      }).join('') + '</div>' +
      '<p class="sg-hint">Remember it: the word hides once you start (hold the eye to peek). The ' + G.cfg.time + '-second timer starts when you pick.</p>' +
      '<button type="button" class="sg-link" data-a="pskip">Pass this turn</button></div>';
  };
  function tierDots(t) {
    var label = t === 0 ? 'your own word' : ['', 'easy', 'medium', 'hard'][t];
    if (!t) return '<span class="sg-tier sg-tier-own" title="' + label + '">own</span>';
    return '<span class="sg-tier" aria-label="' + label + '" title="' + label + '">' + [1, 2, 3].map(function (i) { return '<i' + (i <= t ? ' class="is-on"' : '') + '></i>'; }).join('') + '</span>';
  }

  // ---- the play screen: the head, the canvas (the pick and the reveal float over it),
  // the drawing tools, the players, the chat (or, passing one device, who got it)
  BUILD.play = function () {
    var pp = inPP();
    return '<div class="sg-play' + (pp ? ' is-pp' : '') + '">' +
      '<div class="sg-phead" data-p="head"></div>' +
      '<div class="sg-stage"><div class="sg-cvbox"><canvas class="sg-cv" role="img" aria-label="The drawing"></canvas>' +
        '<div class="sg-over" data-p="over"></div><div class="sg-catch" data-p="catch" hidden><span class="sg-pulse"></span>Catching up…</div></div>' +
        '<div class="sg-tools" data-p="tools"></div></div>' +
      '<div class="sg-side"><ul class="sg-strip" data-p="strip" aria-label="Scores"></ul>' +
        (pp ? '<div class="sg-ppside" data-p="ppside"></div>'
          : '<div class="sg-chat" data-p="chat" role="log" aria-live="polite" aria-label="Guesses and chat"></div>' +
            '<div class="sg-say"><input class="sg-in" data-in="say" maxlength="' + Model.MAX_MSG + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Your guess">' +
            '<button type="button" class="sg-send" data-a="send" aria-label="Send" title="Send">' + icon('send', 18) + '</button></div>') +
      '</div></div>';
  };
  AFTER.play = function () {
    var L = liveOf(), cv = q('.sg-cv');
    L.cv = cv; L.ctx = cv.getContext('2d'); L.cw = 0; L.ch = 0; L.pid = null; L.full = true;
    cv.addEventListener('pointerdown', cvDown);
    cv.addEventListener('pointermove', cvMove);
    cv.addEventListener('pointerup', cvUp);
    cv.addEventListener('pointercancel', cvUp);
    cv.addEventListener('lostpointercapture', cvUp);
    cv.addEventListener('contextmenu', function (e) { if (amDrawing()) e.preventDefault(); });
    // the chat sticks to its newest line unless it was scrolled back (layout changes too)
    var ch = q('[data-p="chat"]');
    U.stick = true;
    if (ch) ch.addEventListener('scroll', function () { if (U) U.stick = ch.scrollHeight - ch.scrollTop - ch.clientHeight < 40; }, { passive: true });
  };
  PATCH.play = function () {
    var v = curView();
    if (!v) return;
    var me = meId(), pp = inPP(), drawing = amDrawing();
    fill('head', headHtml(v, me, pp));
    fill('over', overHtml(v, me, pp));
    var tools = fill('tools', drawing ? toolsHtml() : '');
    if (tools) tools.hidden = !drawing;
    fill('strip', stripHtml(v));
    if (pp) fill('ppside', ppSideHtml(v));
    else {
      patchChat(v, me);
      var inp = q('[data-in="say"]'), ph = v.phase === 'draw' ? (v.drawer === me ? 'Chat — your word stays hidden' : X.guessed() ? 'Chat with those who got it' : 'Type your guess') : 'Say something';
      if (inp && inp.placeholder !== ph) inp.placeholder = ph;
    }
    U.root.classList.toggle('is-drawing', drawing);
    patchTimer();
    fitCanvas();
    stickChat();
    paint();
  };
  function headHtml(v, me, pp) {
    var d = who(v.drawer), mine = !pp && v.drawer === me, mid;
    var word = pp ? (S.G.word || '') : (X.word() || '');
    if (v.phase === 'pick') mid = mine ? '<span class="sg-hw">Pick a word</span>' : '<span class="sg-hs"><b style="color:' + d.c + '">' + esc(d.n) + '</b> is choosing…</span>';
    else if (v.phase === 'draw') {
      if (mine) mid = '<span class="sg-hl">Draw</span><span class="sg-hw">' + esc(word) + '</span>';
      else if (pp) mid = (U.peek ? '<span class="sg-hw">' + esc(word) + '</span>' : maskHtml(v.hint)) +
        '<button type="button" class="sg-ib sg-peek" data-a="peek" aria-label="Hold to see the word" title="Hold to see the word">' + icon('eye', 18) + '</button>';
      else if (word) mid = '<span class="sg-hw is-got">' + icon('check', 15) + esc(word) + '</span>';
      else mid = maskHtml(v.hint);
    } else if (v.phase === 'reveal' && v.reveal) mid = v.reveal.w ? '<span class="sg-hl">It was</span><span class="sg-hw">' + esc(v.reveal.w) + '</span>' : '<span class="sg-hs">Turn over</span>';
    else mid = '';
    return '<span class="sg-hround" title="Round ' + (v.round + 1) + ' of ' + v.rounds + '"><small>Round</small>' + (v.round + 1) + '<small>/' + v.rounds + '</small></span>' +
      '<div class="sg-hmid">' + mid + '</div>' +
      '<span class="sg-timer" data-p="timer" aria-label="Seconds left"></span>' +
      '<button type="button" class="sg-ib" data-a="menu" aria-label="Game menu" aria-haspopup="menu" title="Game menu">' + icon('more', 18) + '</button>' +
      '<span class="sg-tbar" aria-hidden="true"><i data-p="tbar"></i></span>';
  }
  // _ _ a _ _: one slot a letter, words apart, with the letter counts
  function maskHtml(h) {
    if (!h) return '';
    var words = h.split(' '), counts = words.map(function (w) { return w.replace(/[^_A-Za-z0-9À-ɏ]/g, '').length; });
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    return '<span class="sg-mask' + (total + words.length > 16 ? ' is-long' : '') + '" aria-label="' + esc(words.length > 1 ? plural(words.length, 'word') + ': ' + counts.join(', ') + ' letters' : plural(counts[0], 'letter')) + '"><span class="sg-mws" aria-hidden="true">' +
      words.map(function (w) { return '<span class="sg-mw">' + w.split('').map(function (ch) { return ch === '_' ? '<i></i>' : '<b>' + esc(ch) + '</b>'; }).join('') + '</span>'; }).join('') +
      '</span><small class="sg-mcount sg-num" aria-hidden="true">' + counts.join(' ') + '</small></span>';
  }
  function overHtml(v, me, pp) {
    var d = who(v.drawer);
    if (v.phase === 'pick') {
      if (!pp && v.drawer === me) {
        var ch = X.choices();
        if (!ch) return '<div class="sg-ovl"><span class="sg-pulse"></span><span class="sg-muted">Getting your words…</span></div>';
        return '<div class="sg-ovl sg-ovl-pick"><div class="sg-lab">Your turn — pick a word to draw</div><div class="sg-choices">' +
          ch.map(function (c, i) { return '<button type="button" class="sg-choice" data-a="pick" data-v="' + i + '"><span>' + esc(c.w) + '</span>' + tierDots(c.t) + '</button>'; }).join('') +
          '</div><div class="sg-hint"><span data-p="pickin"></span> · <button type="button" class="sg-link sg-inline" data-a="pass">Pass this turn</button></div></div>';
      }
      return '<div class="sg-ovl"><span class="sg-av sg-av-big" style="--pc:' + d.c + '">' + initial(d.n) + '</span><div><b>' + esc(d.n) + '</b> is choosing a word…</div>' +
        '<div class="sg-hint">Get ready to guess.</div></div>';
    }
    if (v.phase === 'reveal' && v.reveal) return revealHtml(v, pp);
    return '';
  }
  var WHY_T = { all: 'Everyone got it!', time: 'Time’s up', pass: '{d} passed', gone: '{d} left the turn', skip: 'Turn skipped', done: 'Turn over' };
  function revealHtml(v, pp) {
    var r = v.reveal, d = who(r.p), t = (WHY_T[r.why] || WHY_T.done).replace('{d}', d.me ? 'You' : d.n);
    var got = v.guessed.length, last = v.round >= v.rounds - 1 && !(v.next || []).length, nx;
    if (pp) nx = btn('pnext', last ? 'See the scores' : 'Next turn', { cls: 'sg-primary', icon: 'next' });
    else if (X.host) nx = '<span class="sg-muted sg-num" data-p="nextin"></span>' + btn('next', last ? 'Scores' : 'Next', { cls: 'sg-primary sg-small', icon: 'next' });
    else nx = '<span class="sg-muted sg-num" data-p="nextin"></span>';
    return '<div class="sg-rev" role="status"><div class="sg-revt"><div class="sg-lab">' + esc(t) + (r.w && r.why !== 'all' ? ' · ' + (got ? plural(got, 'player') + ' got it' : 'nobody got it') : '') + '</div>' +
      (r.w ? '<div class="sg-revw">' + esc(r.w) + '</div>' : '<div class="sg-revw sg-muted">No drawing this time</div>') + '</div>' +
      '<div class="sg-revnx">' + nx + '</div></div>';
  }
  function stripHtml(v) {
    var pts = v.phase === 'reveal' && v.reveal ? v.reveal.pts || {} : {}, got = {};
    v.guessed.forEach(function (g) { got[g.p] = g.s; });
    var list = v.order.filter(function (p) { return v.scores[p] !== undefined; }).sort(function (a, b) { return v.scores[b] - v.scores[a] || v.order.indexOf(a) - v.order.indexOf(b); });
    return list.map(function (p) {
      var w = who(p), dr = p === v.drawer && v.phase !== 'end', g = got[p] != null;
      var st = dr ? (v.phase === 'pick' ? 'choosing' : v.phase === 'draw' ? 'drawing' : 'drew') : g ? 'guessed it' : '';
      return '<li class="sg-spl' + (dr ? ' is-dr' : '') + (g ? ' is-got' : '') + (w.on ? '' : ' is-away') + '" style="--pc:' + w.c + '" title="' + esc(w.n + (st ? ' — ' + st : '') + (w.on ? '' : ' (away)')) + '">' +
        '<span class="sg-av">' + (dr ? icon('pen', 13) : g ? icon('check', 13) : initial(w.n)) + '</span>' +
        '<span class="sg-spn">' + esc(w.me ? 'You' : w.n) + '</span><span class="sg-sps sg-num">' + v.scores[p] + '</span>' +
        (pts[p] ? '<span class="sg-plus sg-num">+' + pts[p] + '</span>' : '') + '</li>';
    }).join('');
  }
  // ---- the chat: keyed, so a new line is one append (and the list keeps its scroll)
  var SYS = {
    round: function (m) { return 'Round ' + m.n + ' of ' + m.of; },
    pick: function (m, me) { return m.p === me ? 'Your turn to draw' : nm(m.p) + ' is choosing a word'; },
    draw: function (m, me) { return (m.p === me ? 'You’re' : nm(m.p) + ' is') + ' drawing · ' + plural(m.n, 'letter'); },
    reveal: function (m) { return m.x ? 'The word was “' + esc(m.x) + '”' : m.w === 'pass' ? nm(m.p) + ' passed' : m.w === 'gone' ? nm(m.p) + '’s turn ended — they left' : 'Turn skipped'; },
    join: function (m) { return nm(m.p) + ' joined'; },
    end: function () { return 'That’s the game!'; }
  };
  function nm(p) { var w = who(p); return '<b style="color:' + w.c + '">' + esc(w.me ? 'You' : w.n) + '</b>'; }
  function chatLine(m, me) {
    switch (m.t) {
      case 's': return ['sg-m sg-m-s', '<span>' + (SYS[m.e] ? SYS[m.e](m, me) : '') + '</span>'];
      case 'ok': return ['sg-m sg-m-ok', icon('check', 13) + '<span>' + (m.p === me ? 'You guessed it!' : nm(m.p) + ' guessed it!') + (m.s ? ' <b class="sg-num">+' + m.s + '</b>' : '') + '</span>'];
      case 'close': return ['sg-m sg-m-close', '<span>“' + esc(m.x) + '” is so close!</span><small>only you see this</small>'];
      case 'in': return ['sg-m sg-m-in', nm(m.p) + ' <span>' + esc(m.x) + '</span><small>solved</small>'];
      case 'd': return ['sg-m sg-m-d', nm(m.p) + ' <span>' + esc(m.x) + '</span><small>drawing</small>'];
      case 'pend': return ['sg-m sg-m-pend', nm(m.p) + ' <span>' + esc(m.x) + '</span>'];
      default: return ['sg-m', nm(m.p) + ' <span>' + esc(m.x) + '</span>'];
    }
  }
  function patchChat(v, me) {
    var el = q('[data-p="chat"]');
    if (!el || !X) return;
    var feed = X.feed(), near = el.scrollHeight - el.scrollTop - el.clientHeight < 60, have = {}, used = {}, prev = null, i;
    for (i = 0; i < el.children.length; i++) have[el.children[i].__k] = el.children[i];
    for (i = Math.max(0, feed.length - 90); i < feed.length; i++) {
      var m = feed[i], key = String(m.i), pr = chatLine(m, me), node = have[key];
      if (!node || node.__h !== pr[1] || node.className !== pr[0]) {
        var nn = document.createElement('div');
        nn.className = pr[0]; nn.innerHTML = pr[1]; nn.__k = key; nn.__h = pr[1];
        if (node && node.parentNode === el) el.replaceChild(nn, node);
        node = nn;
      }
      used[key] = 1;
      var want = prev ? prev.nextSibling : el.firstChild;
      if (want !== node) el.insertBefore(node, want);
      prev = node;
    }
    for (var k in have) if (!used[k] && have[k].parentNode === el) el.removeChild(have[k]);
    if (near || U.sent) { U.stick = true; U.sent = 0; }
  }
  function stickChat() { var el = U.stick && q('[data-p="chat"]'); if (el && el.scrollHeight - el.scrollTop - el.clientHeight > 1) el.scrollTop = el.scrollHeight; }
  function sendSay() {
    var inp = q('[data-in="say"]'), x = X;
    if (!inp || !x) return;
    var t = inp.value.trim();
    if (!t) return;
    inp.value = '';
    U.sent = 1;
    x.say(t).then(function (r) { if (!r.ok && r.why !== 'timeout' && r.why !== 'closed' && U) toast(why(r.why), 'error'); });
    patchSoon();
  }
  // ---- pass and play: who got it (the drawer taps them in), done, pass
  function ppSideHtml(v) {
    var G = S.G, got = {};
    G.guessed.forEach(function (g) { got[g.p] = g.s; });
    if (G.phase !== 'draw') return '<p class="sg-hint sg-pphint">Scores so far — the drawing goes to the gallery at the end.</p>';
    var others = G.order.filter(function (p) { return p !== G.drawer && G.scores[p] !== undefined; });
    return '<div class="sg-lab">Who guessed it?<small> tap each player as they call out the word</small></div>' +
      '<div class="sg-whos">' + others.map(function (p) {
        var w = who(p), g = got[p] != null;
        return '<button type="button" class="sg-whob' + (g ? ' is-on' : '') + '" data-a="mark" data-v="' + p + '" style="--pc:' + w.c + '"' + (g ? ' disabled aria-pressed="true"' : ' aria-pressed="false"') + '>' +
          (g ? icon('check', 14) : '<span class="sg-pdot is-on"></span>') + '<span>' + esc(w.n) + '</span>' + (g ? '<b class="sg-num">+' + got[p] + '</b>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="sg-row">' + btn('pdone', G.guessed.length ? 'Done — show the word' : 'Nobody got it', { cls: G.guessed.length ? 'sg-primary' : '' }) +
      btn('ppass', 'Pass', { cls: 'sg-quiet' }) + '</div>';
  }

  // ---- the drawing tools (thumb-reachable: right under the canvas)
  function toolsHtml() {
    var pe = U.pen, er = pe.t === 'eraser', fl = pe.t === 'fill', inks = '', sizes = '';
    for (var i = 1; i < INKS.length; i++) {
      var on = pe.c === i;
      inks += '<button type="button" class="sg-ink' + (on ? ' is-on' : '') + '" data-a="ink" data-v="' + i + '" style="--ink:' + INKS[i][0] + '" aria-label="' + INKS[i][1] + '" aria-pressed="' + on + '" title="' + INKS[i][1] + '"></button>';
    }
    var cur = er ? pe.ez : pe.z, rs = er ? ERASER_R : PEN_R;
    for (var z = 0; z < 4; z++) {
      var son = cur === z, px = Math.max(3, Math.round(rs[z] * (er ? 0.5 : 0.75)));
      sizes += '<button type="button" class="sg-size' + (son ? ' is-on' : '') + '" data-a="size" data-v="' + z + '" aria-label="' + SIZE_NAMES[z] + '" aria-pressed="' + son + '" title="' + SIZE_NAMES[z] + '"' + (fl ? ' disabled' : '') + '>' +
        '<i style="width:' + px + 'px;height:' + px + 'px;' + (er ? '' : 'background:' + INKS[pe.c][0]) + '"' + (er ? ' class="is-er"' : '') + '></i></button>';
    }
    var tool = function (t, ic, label) { var o = pe.t === t; return '<button type="button" class="sg-tool' + (o ? ' is-on' : '') + '" data-a="tool" data-v="' + t + '" aria-pressed="' + o + '" aria-label="' + label + '" title="' + label + '">' + icon(ic, 20) + '</button>'; };
    var c = ctl(), D = curDisp(), n = D ? D.ops.length : 0, armed = U.armed === 'clear';
    return '<div class="sg-trow">' + tool('pen', 'pen', 'Pen') + tool('eraser', 'eraser', 'Eraser') + tool('fill', 'bucket', 'Fill') +
      '<span class="sg-tsep"></span>' + sizes + '<span class="sg-tsep"></span>' +
      '<button type="button" class="sg-tool" data-a="undo" aria-label="Undo" title="Undo (Ctrl+Z)"' + (n ? '' : ' disabled') + '>' + icon('undo', 20) + '</button>' +
      '<button type="button" class="sg-tool' + (armed ? ' is-armed' : '') + '" data-a="clear" aria-label="' + (armed ? 'Tap again to clear' : 'Clear the drawing') + '" title="Clear"' + (n ? '' : ' disabled') + '>' + (armed ? '<span>Clear?</span>' : icon('trash', 20)) + '</button>' +
      '</div><div class="sg-inks' + (er ? ' is-off' : '') + '" role="group" aria-label="Colors">' + inks + '</div>' +
      (c && c.full() ? '<p class="sg-hint sg-warn">This drawing is full — undo or clear to keep going.</p>' : '');
  }
  function setPen(k, val) {
    var pe = U.pen;
    if (k === 'tool') pe.t = val;
    else if (k === 'ink') { pe.c = iclamp(val, 1, INKS.length - 1); if (pe.t === 'eraser') pe.t = 'pen'; }
    else if (k === 'size') { if (pe.t === 'eraser') pe.ez = iclamp(val, 0, 3); else pe.z = iclamp(val, 0, 3); }
    sset(K_PEN, pe);
    fill('tools', toolsHtml());
  }
  function undoNow() {
    var c = ctl();
    if (!c || !amDrawing()) return;
    var r = c.undo();
    if (inPP()) { savePP(); paint(); patchSoon(); } else if (r && r.then) r.then(function (o) { if (!o.ok && o.why !== 'nothing to do' && U) toast(why(o.why), 'error'); });
  }
  function clearNow() {
    var c = ctl();
    if (!c || !amDrawing()) return;
    if (U.armed !== 'clear') { arm('clear'); fill('tools', toolsHtml()); return; }
    disarm();
    var r = c.clear();
    if (inPP()) { savePP(); paint(); patchSoon(); } else if (r && r.then) r.then(function (o) { if (!o.ok && U) toast(why(o.why), 'error'); });
  }

  // ---------------------------------------------------------------- the canvas
  // The paper is one 1600×1200 raster (color indices + an RGBA mirror in an ImageData);
  // a Painter walks the drawing into it, a few ms a frame; what changed is put into an
  // offscreen canvas, which is drawn scaled onto the visible one.
  function liveOf() {
    if (!U.live) {
      var off = document.createElement('canvas');
      off.width = RW; off.height = RH;
      var octx = off.getContext('2d'), img = octx.createImageData(RW, RH), R = new Raster(RW, RH, new Uint32Array(img.data.buffer));
      octx.putImageData(img, 0, 0);
      U.live = { off: off, octx: octx, img: img, R: R, P: new Painter(R), cv: null, ctx: null, raf: 0, pid: null, full: true, behind: 0, cw: 0, ch: 0 };
    }
    return U.live;
  }
  function paint(force) {
    var L = U && U.live;
    if (!L || !L.cv) return;
    if (force) L.full = true;
    if (!L.raf && !hiddenNow()) L.raf = requestAnimationFrame(frame);
  }
  function frame() {
    var L = U && U.live;
    if (!L) return;
    L.raf = 0;
    if (!L.cv || !L.cv.isConnected || hiddenNow()) return;
    var D = curDisp() || BLANK, done = L.P.sync(D, 8, perfNow), d = L.R.takeDirty();
    if (d) L.octx.putImageData(L.img, 0, 0, d.x, d.y, d.w, d.h);
    if ((d || L.full) && L.cv.width) {
      L.full = false;
      L.ctx.imageSmoothingEnabled = true; L.ctx.imageSmoothingQuality = 'high';
      L.ctx.drawImage(L.off, 0, 0, L.cv.width, L.cv.height);
    }
    if (!done) { if (!L.behind) L.behind = perfNow(); L.raf = requestAnimationFrame(frame); }
    else { L.behind = 0; var sm = Drawing.sum(D); if (L.cv.getAttribute('data-sum') !== sm) L.cv.setAttribute('data-sum', sm); }   // (the checksum: handy for checks)
    var chip = q('[data-p="catch"]'), show = !!L.behind && perfNow() - L.behind > 250;
    if (chip && chip.hidden === show) chip.hidden = !show;
  }
  // The canvas keeps 4:3 at the largest size the screen allows, leaving the chat a few lines.
  function fitCanvas() {
    var L = U && U.live;
    if (!L || !L.cv || !L.cv.isConnected) return;
    var play = L.cv.closest('.sg-play'), box = L.cv.parentNode;
    if (!play) return;
    var wide = U.root.classList.contains('is-wide'), kb = U.root.classList.contains('is-kb');
    var head = play.querySelector('.sg-phead'), tools = play.querySelector('.sg-tools'), side = play.querySelector('.sg-side');
    var hH = head ? head.offsetHeight : 0, tH = tools && !tools.hidden ? tools.offsetHeight : 0, W0, H0;
    if (wide) {
      W0 = box.parentNode.clientWidth;
      H0 = play.clientHeight - hH - tH - 12;
    } else {
      var strip = play.querySelector('.sg-strip'), say = play.querySelector('.sg-say'), pps = play.querySelector('.sg-ppside');
      var rest = (strip && !kb ? strip.offsetHeight : 0) + (say ? say.offsetHeight : 0) + (pps ? Math.min(pps.scrollHeight, 150) : 0);
      var chatMin = inPP() ? 0 : kb ? 52 : amDrawing() ? 72 : 96;
      W0 = play.clientWidth;
      H0 = play.clientHeight - hH - tH - rest - chatMin - 8;
      void side;
    }
    var cw = Math.max(120, Math.min(W0, Math.max(90, H0) * 4 / 3)), ch = Math.round(cw * 3 / 4);
    cw = Math.round(cw);
    if (cw !== L.cw || ch !== L.ch) {
      L.cw = cw; L.ch = ch;
      box.style.width = cw + 'px'; box.style.height = ch + 'px';
    }
    var k = Math.min(2, Math.max(1, root.devicePixelRatio || 1)), bw = Math.round(cw * k), bh = Math.round(ch * k);
    if (L.cv.width !== bw || L.cv.height !== bh) { L.cv.width = bw; L.cv.height = bh; L.full = true; paint(); }
  }
  // ---- drawing with a finger, a mouse or a pen (pressure from a pen; a palm is ignored
  // once a pen has been used; a second finger never starts a line)
  function rasterXY(cv, e) {
    var r = cv.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / (r.width || 1) * RW), Math.round((e.clientY - r.top) / (r.height || 1) * RH)];
  }
  function pq(e) { return iclamp((e.pressure > 0 ? e.pressure : 0.5) * 15, 0, 15); }
  function cvDown(e) {
    var L = U && U.live, c = ctl();
    if (!L || !c || !amDrawing() || !c.canDraw()) return;
    if (e.pointerType === 'pen') U.penSeen = true;
    else if (e.pointerType === 'touch' && U.penSeen) return;
    if (e.button > 0 || L.pid != null) return;
    e.preventDefault();
    if (U.armed) disarm();
    var p = rasterXY(L.cv, e), pe = U.pen;
    if (pe.t === 'fill') {
      if (p[0] < 0 || p[1] < 0 || p[0] >= RW || p[1] >= RH) return;
      var r = c.fill(p[0], p[1], pe.c);
      if (inPP()) { savePP(); paint(); patchSoon(); } else if (r && r.then) r.then(function (o) { if (!o.ok && U) toast(why(o.why), 'error'); });
      return;
    }
    if (c.full()) { toast('This drawing is full — undo or clear to keep going'); return; }
    var tool = { o: pe.t === 'eraser', c: pe.c, z: pe.t === 'eraser' ? pe.ez : pe.z, pr: e.pointerType === 'pen' && pe.t === 'pen' };
    if (!c.begin(tool, p[0], p[1], pq(e))) return;
    L.pid = e.pointerId;
    try { L.cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    paint();
  }
  function cvMove(e) {
    var L = U && U.live, c = ctl();
    if (!L || L.pid !== e.pointerId) return;
    if (!c || !c.cur) { L.pid = null; return; }   // the turn ended under the pen
    e.preventDefault();
    var list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null, any = false;
    if (!list || !list.length) list = [e];
    var r = L.cv.getBoundingClientRect(), sx = RW / (r.width || 1), sy = RH / (r.height || 1);
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (c.point(Math.round((ev.clientX - r.left) * sx), Math.round((ev.clientY - r.top) * sy), pq(ev))) any = true;
    }
    if (any) paint();
  }
  function cvUp(e) {
    var L = U && U.live, c = ctl();
    if (!L || L.pid !== e.pointerId) return;
    L.pid = null;
    if (c && c.cur) {
      if (e.type === 'pointerup') { var p = rasterXY(L.cv, e); c.point(p[0], p[1], pq(e)); }
      c.end();
    }
    if (inPP()) savePP();
    paint();
    patchSoon();
  }

  // ---- the end: the podium, the scores, every drawing
  function endItems() {
    var v = curView();
    if (!v || !v.end) return [];
    var src = {}, k;
    if (inPP()) S.G.gal.forEach(function (g) { src[g.k] = g; });
    else if (X.host && X.M) X.M.gal.forEach(function (g) { src[g.k] = g; });
    else for (k in X.galD) src[k] = X.galD[k];
    return v.end.gal.map(function (g) { return { k: g.k, w: g.w, p: g.p, r: g.r, d: (src[g.k] && src[g.k].d) || '' }; });
  }
  function placeOf(rank, i) { var s = rank[i].s, n = 0; for (var j = 0; j < rank.length; j++) if (rank[j].s > s) n++; return n + 1; }
  function podiumHtml(rank, names, meP) {
    var top = rank.slice(0, 3), order = top.length === 3 ? [1, 0, 2] : top.length === 2 ? [1, 0] : [0];
    return '<div class="sg-podium">' + order.map(function (i) {
      var e = top[i], w = names ? { n: nameIn(names, e.p), c: colorCss(names[e.p] && names[e.p].c), me: e.p === meP } : who(e.p), pl = placeOf(rank, i);
      return '<div class="sg-pod sg-pod-' + pl + '" style="--pc:' + w.c + '"><span class="sg-av sg-av-big">' + initial(w.n) + '</span>' +
        '<span class="sg-podn">' + esc(w.me ? 'You' : w.n) + '</span><span class="sg-pods sg-num">' + e.s + '</span><span class="sg-podb"><b>' + ordinal(pl) + '</b></span></div>';
    }).join('') + '</div>';
  }
  function rankHtml(rank, names, meP, from) {
    return rank.slice(from || 0).map(function (e, j) {
      var i = j + (from || 0), w = names ? { n: nameIn(names, e.p), c: colorCss(names[e.p] && names[e.p].c), me: e.p === meP } : who(e.p);
      return '<li style="--pc:' + w.c + '"><span class="sg-rk sg-num">' + ordinal(placeOf(rank, i)) + '</span><span class="sg-pdot is-on"></span><span class="sg-pname">' + esc(w.me ? 'You' : w.n) + '</span><span class="sg-sp"></span><b class="sg-num">' + e.s + '</b></li>';
    }).join('');
  }
  function gridHtml(items, names) {
    return items.map(function (it, i) {
      var by = names ? nameIn(names, it.p) : who(it.p).n;
      return '<li><button type="button" class="sg-pic' + (it.d ? '' : ' is-wait') + '" data-a="pic" data-v="' + i + '"' + (it.d ? '' : ' disabled') + '>' +
        (it.d ? thumbHtml(it.d, it.w + ', drawn by ' + by) : '<span class="sg-thumb sg-thumb-wait"><span class="sg-pulse"></span></span>') +
        '<span class="sg-pcap"><b>' + esc(it.w) + '</b><small>' + esc(by) + '</small></span></button></li>';
    }).join('');
  }
  function fillGrid(name, items, names) {
    var el = q('[data-p="' + name + '"]'), before = el && el.__h;
    fill(name, gridHtml(items, names));
    if (el && el.__h !== before) bindThumbs(el, items.filter(function (it) { return it.d; }).map(function (it) { return it.d; }));
  }
  BUILD.end = function () {
    return '<div class="sg-stack sg-end">' +
      '<div class="sg-endhead"><h2 class="sg-title" data-p="endt"></h2></div>' +
      '<div data-p="podium"></div><ol class="sg-rank" data-p="rank"></ol>' +
      '<section class="sg-sec"><div class="sg-row"><div class="sg-lab">The drawings</div><span class="sg-sp"></span>' +
        btn('set-note', 'Add all to note', { icon: 'image', cls: 'sg-small', p: 'setnote' }) + btn('set-dl', 'Save', { icon: 'down', cls: 'sg-small sg-quiet', title: 'Download the whole set as one PNG', p: 'setdl' }) + '</div>' +
        '<ul class="sg-grid" data-p="grid"></ul></section>' +
      '<div class="sg-foot" data-p="foot"></div></div>';
  };
  PATCH.end = function () {
    var v = curView();
    if (!v || !v.end) return;
    var rank = v.end.rank, me = meId(), pp = inPP(), items = endItems(), x = X;
    var won = rank[0] && rank.filter(function (e) { return e.s === rank[0].s; });
    var t = !won || !won.length ? 'That’s the game' : won.length > 1 ? 'A tie at the top!' : (!pp && won[0].p === me ? 'You win!' : who(won[0].p).n + ' wins!');
    setText('endt', t);
    fill('podium', rank.length ? podiumHtml(rank, null, pp ? '' : me) : '');
    fill('rank', rankHtml(rank, null, pp ? '' : me, 3));
    fillGrid('grid', items, null);
    var ready = items.some(function (it) { return it.d; });
    ['setnote', 'setdl'].forEach(function (p) { var b = q('[data-p="' + p + '"]'); if (b) b.disabled = !ready; });
    var foot;
    if (pp) foot = btn('pagain', 'Play again', { cls: 'sg-primary sg-wide' }) + '<button type="button" class="sg-link" data-a="p-quit">Done — back to start</button>';
    else if (x.host) foot = btn('again', 'Play again', { cls: 'sg-primary sg-wide' }) + '<p class="sg-hint">Everyone goes back to the lobby with the same settings.</p>' +
      '<button type="button" class="sg-link" data-a="m-end">' + (U.armed === 'm-end' ? 'Tap again to end it for everyone' : 'End the game for everyone') + '</button>';
    else foot = '<p class="sg-waitline"><span class="sg-pulse"></span>' + esc(hostLabel(x)) + ' can start another round of games.</p>' +
      '<button type="button" class="sg-link" data-a="m-leave">' + (U.armed === 'm-leave' ? 'Tap again to leave' : 'Leave the game') + '</button>';
    fill('foot', foot);
  };
  function endNames() { var v = curView(); return v ? v.names : {}; }
  function setTitle(at) { return NAME + ' · ' + fmtDate(at || Date.now()); }
  function setFile(at) { return 'sketch-and-guess-' + new Date(at || Date.now()).toISOString().slice(0, 10) + '.png'; }

  // ---- the gallery (this device)
  BUILD.gallery = function () {
    var list = U.gal || [];
    var rows = list.map(function (g, i) {
      var names = (g.rank || []).map(function (r) { return nameIn(g.names, r.p); });
      return '<li><button type="button" class="sg-gcard" data-a="gitem" data-v="' + i + '"><span class="sg-gthumbs">' +
        g.items.slice(0, 3).map(function (it) { return thumbHtml(it.d, it.w); }).join('') + '</span>' +
        '<span class="sg-gmeta"><b>' + esc(fmtDate(g.at)) + '</b><span>' + plural(g.items.length, 'drawing') + (g.local ? ' · pass and play' : '') + '</span>' +
        '<small>' + esc(names.slice(0, 5).join(', ') + (names.length > 5 ? '…' : '')) + '</small></span></button></li>';
    }).join('');
    return '<div class="sg-stack">' +
      '<div class="sg-row"><button type="button" class="sg-ib" data-a="m-home" aria-label="Back" title="Back">' + icon('back', 18) + '</button><div class="sg-lab">Gallery · on this device</div></div>' +
      (rows ? '<ul class="sg-gal">' + rows + '</ul><p class="sg-hint">The last ' + MAX_GAL + ' games are kept.</p>'
        : '<div class="sg-empty">' + icon('grid', 26) + '<p>Finished games land here — every drawing with its word and artist, kept on this device.</p></div>') + '</div>';
  };
  AFTER.gallery = function () {
    var ds = [];
    (U.gal || []).forEach(function (g) { g.items.slice(0, 3).forEach(function (it) { ds.push(it.d); }); });
    bindThumbs(U.main, ds);
  };
  BUILD.gitem = function () {
    var g = U.item;
    if (!g) return BUILD.gallery();
    var armed = U.armed === 'gdelete';
    return '<div class="sg-stack sg-end">' +
      '<div class="sg-row"><button type="button" class="sg-ib" data-a="gallery" aria-label="Back to the gallery" title="Back">' + icon('back', 18) + '</button>' +
        '<div class="sg-lab">' + esc(fmtDate(g.at)) + (g.local ? ' · pass and play' : '') + '</div><span class="sg-sp"></span>' +
        btn('gdelete', armed ? 'Tap again to delete' : 'Delete', { icon: 'trash', cls: 'sg-quiet sg-small' + (armed ? ' is-armed' : '') }) + '</div>' +
      (g.rank && g.rank.length ? podiumHtml(g.rank, g.names, '') + '<ol class="sg-rank">' + rankHtml(g.rank, g.names, '', 3) + '</ol>' : '') +
      '<section class="sg-sec"><div class="sg-row"><div class="sg-lab">' + plural(g.items.length, 'drawing') + '</div><span class="sg-sp"></span>' +
        btn('set-note', 'Add all to note', { icon: 'image', cls: 'sg-small' }) + btn('set-dl', 'Save', { icon: 'down', cls: 'sg-small sg-quiet', title: 'Download the whole set as one PNG' }) + '</div>' +
        '<ul class="sg-grid" data-p="grid"></ul></section></div>';
  };
  AFTER.gitem = function () { if (U.item) fillGrid('grid', U.item.items, U.item.names); };

  // ---------------------------------------------------------------- sheets: the menu, the players, a picture
  function openSheet(kind, arg) {
    if (U.sheetKind === kind && kind !== 'pic') { closeSheet(); return; }
    U.sheetKind = kind; U.sheetArg = arg || null;
    U.sheet.className = 'sg-sheet sg-sheet-' + kind;
    fillSheet();
    U.sheet.hidden = false; U.scrim.hidden = false;
    var f = U.sheet.querySelector('button:not([disabled])');
    if (f && fine()) f.focus();
  }
  function mi(a, label, sub, cls) { return '<button type="button" role="menuitem" class="sg-mi' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; }
  function fillSheet() {
    var x = X, h = '', kind = U.sheetKind;
    if (kind === 'pic') {
      var a = U.sheetArg;
      if (!a || !a.it) { closeSheet(); return; }
      var by = a.names ? nameIn(a.names, a.it.p) : who(a.it.p).n;
      h = '<div class="sg-picv"><div class="sg-row"><div class="sg-pcap sg-pcap-big"><b>' + esc(a.it.w) + '</b><small>drawn by ' + esc(by) + '</small></div><span class="sg-sp"></span>' +
        '<button type="button" class="sg-ib" data-a="sheet-x" aria-label="Close" title="Close">' + icon('x', 18) + '</button></div>' +
        thumbHtml(a.it.d, a.it.w + ', drawn by ' + by).replace('sg-thumb', 'sg-thumb sg-big') +
        '<div class="sg-row sg-row-c">' + btn('pic-note', 'Add to note', { icon: 'image', cls: 'sg-primary' }) + btn('pic-dl', 'Download PNG', { icon: 'down' }) + '</div></div>';
      if (U.sheet.__h !== h) { U.sheet.__h = h; U.sheet.innerHTML = h; bindThumbs(U.sheet, [a.it.d]); }
      return;
    }
    if (kind === 'menu' && inPP()) {
      var G = S.G, turn = G.phase === 'pick' || G.phase === 'draw';
      h = '<div class="sg-menu" role="menu">' +
        (turn ? mi('ppass', 'Pass this turn', 'It goes to the next player') : '') +
        (G.phase !== 'end' ? mi('p-finish', U.armed === 'p-finish' ? 'Tap again to finish' : 'Finish now', 'Skip to the final scores') : '') +
        mi('p-home', 'Back to start', 'Resume this game from the start screen') +
        mi('p-quit', U.armed === 'p-quit' ? 'Tap again to end it' : 'End this game', 'Finished drawings stay in the gallery only at the end', 'sg-danger') + '</div>';
    } else if (kind === 'menu' && x) {
      var v = x.view, live = v && (v.phase === 'pick' || v.phase === 'draw'), mineT = live && v.drawer === x.me(), playing = v && v.phase !== 'lobby' && v.phase !== 'end';
      h = '<div class="sg-menu" role="menu">' + mi('copy', 'Copy the invite link') + mi('players', 'Players', plural(x.roster.filter(function (p) { return !p.left; }).length, 'player') + (v && v.locked ? ' · closed to new players' : '')) +
        (mineT ? mi('pass', 'Pass my turn', 'It goes to the next player') : '') +
        (x.host && live && !mineT ? mi('skip', 'Skip this turn', 'The word is shown and it moves on') : '') +
        (x.host ? mi('lock', v && v.locked ? 'Open to new players' : 'Close to new players', v && v.locked ? 'The link works again' : 'Nobody new can join with the link') : '') +
        (x.host && playing ? mi('m-finish', U.armed === 'm-finish' ? 'Tap again to finish' : 'Finish now', 'Skip to the final scores') : '') +
        mi('m-home', 'Back to start', 'You stay in the game — rejoin from the start screen') +
        (x.host ? mi('m-end', U.armed === 'm-end' ? 'Tap again to end it' : 'End the game', 'For everyone — it can’t be undone', 'sg-danger')
          : mi('m-leave', U.armed === 'm-leave' ? 'Tap again to leave' : 'Leave the game', 'Your score leaves with you', 'sg-danger')) + '</div>';
    } else if (kind === 'players' && x) {
      h = '<div class="sg-psheet"><div class="sg-row"><div class="sg-lab">Players · ' + (x.status === 'online' ? 'you’re online' : x.status === 'offline' ? 'you’re offline' : 'connecting') + '</div><span class="sg-sp"></span>' +
        '<button type="button" class="sg-ib" data-a="sheet-x" aria-label="Close" title="Close">' + icon('x', 16) + '</button></div>' +
        (x.view && x.view.locked ? '<p class="sg-hint">' + icon('lock', 12) + ' Closed to new players.</p>' : '') +
        '<ul class="sg-players">' + playersHtml() + '</ul></div>';
    } else { closeSheet(); return; }
    if (U.sheet.__h !== h) { U.sheet.__h = h; U.sheet.innerHTML = h; }
  }
  function closeSheet() {
    if (!U || !U.sheetKind) return false;
    U.sheetKind = ''; U.sheetArg = null; U.sheet.hidden = true; U.scrim.hidden = true; U.sheet.innerHTML = ''; U.sheet.__h = '';
    return true;
  }
  function arm(what) {
    U.armed = what;
    clearTimeout(U.armT);
    U.armT = setTimeout(function () { if (U) { U.armed = ''; refresh(); } }, 3200);
  }
  function disarm() { if (U && U.armed) { U.armed = ''; clearTimeout(U.armT); refresh(); } }
  function refresh() {
    if (!U) return;
    if (U.sheetKind) { U.sheet.__h = ''; fillSheet(); }
    if (U.mode === 'gitem') U.key = '';
    var sc = screen();
    if (sc === 'play' && amDrawing()) fill('tools', toolsHtml());
    render();
  }
  function act(type, data) {
    var x = X;
    if (!x) return Promise.resolve({ ok: false, why: 'closed' });
    return x.act(type, data || {}).then(function (r) { if (!r.ok && r.why !== 'stale' && r.why !== 'closed' && U) toast(why(r.why), 'error'); return r; });
  }
  function picFrom(val) {
    var i = +val;
    if (U.mode === 'gallery' || U.mode === 'gitem') { var g = U.item; return g && g.items[i] ? { it: g.items[i], names: g.names, at: g.at } : null; }
    var items = endItems(), it = items[i];
    return it && it.d ? { it: it, names: endNames(), at: Date.now() } : null;
  }
  function setOf() {
    if (U.mode === 'gitem' && U.item) return { items: U.item.items, names: U.item.names, at: U.item.at };
    return { items: endItems().filter(function (it) { return it.d; }), names: endNames(), at: Date.now() };
  }

  // ---------------------------------------------------------------- input
  var ARMS = /^(kick|clear|m-end|m-leave|m-finish|gdelete|p-finish|p-quit)$/;
  function onClick(e) {
    if (!U) return;
    if (e.target === U.scrim) { closeSheet(); disarm(); return; }
    var b = e.target.closest('[data-a]');
    if (!b || !U.root.contains(b) || b.disabled) return;
    var a = b.getAttribute('data-a'), val = b.getAttribute('data-v'), x = X, v = curView();
    var pr = U.pressed;
    if (pr && e.detail !== 0) { U.pressed = null; if (pr.a === a && Date.now() - pr.at < 1500) return; }   // done on the press
    if (!ARMS.test(a) && U.armed) disarm();
    switch (a) {
      // ---- start
      case 'host': hostNew(false); break;
      case 'local': hostNew(true); break;
      case 'paste-join': {
        var inp = q('[data-in="link"]'), r = PN.parseLink(inp ? inp.value : '', GAME);
        if (!r.ok) { toast(MSG[r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'][0], 'error'); if (inp) inp.focus(); break; }
        arrive(r.party);
        break;
      }
      case 'rejoin': { var id0 = b.getAttribute('data-id'), g = games().filter(function (z) { return z.id === id0; })[0], p = g && PN.decodeLink(g.p, GAME); if (p) arrive(p); else toast('That game isn’t here anymore'); break; }
      case 'forget': {
        var id = b.getAttribute('data-id'), gg = games().filter(function (z) { return z.id === id; })[0];
        dropGame(id);
        if (gg && gg.role !== 'host') { var fp = PN.decodeLink(gg.p, GAME); if (fp) PN.forget(fp); }
        U.key = ''; render();
        break;
      }
      case 'join': joinNow(); break;
      case 'retry': if (U.retry) { var rp = U.retry; U.retry = null; arrive(rp); } else route(); break;
      case 'gallery': U.item = null; setMode('gallery'); break;
      case 'gitem': U.item = (U.gal || [])[+val] || null; if (U.item) setMode('gitem'); break;
      case 'gdelete': {
        if (U.armed !== 'gdelete') { arm('gdelete'); U.key = ''; render(); break; }
        var did = U.item && U.item.id;
        disarm(); U.item = null;
        galEdit(function (list) { return list.filter(function (g2) { return g2.id !== did; }); });
        setMode('gallery'); toast('Deleted from the gallery');
        break;
      }
      // ---- the game
      case 'm-home': closeSheet(); if (x) { disconnect(); ssDel(SS_OPEN); } setMode('home'); break;
      case 'menu': openSheet('menu'); break;
      case 'players': closeSheet(); openSheet('players'); break;
      case 'sheet-x': closeSheet(); break;
      case 'copy': if (x) copyText(linkOf(x.party)).then(function (ok) { toast(ok ? 'Invite link copied' : 'Couldn’t copy — select the link and copy it', ok ? 'success' : 'error'); }); closeSheet(); break;
      case 'share': if (x && navigator.share) navigator.share({ title: NAME, text: 'Come play ' + NAME + ' with me', url: linkOf(x.party) }).catch(function () { /* dismissed */ }); break;
      case 'kick': {
        if (!x || !x.host) break;
        if (U.armed !== 'kick:' + val) { arm('kick:' + val); refresh(); break; }
        disarm(); x.kick(val); toast('Removed from the game');
        break;
      }
      case 'lock': if (x && x.host) { var on = !(x.view && x.view.locked); x.lock(on); toast(on ? 'Closed to new players' : 'Open to new players again'); } closeSheet(); break;
      case 'cfg': setCfg(b.getAttribute('data-k'), val); break;
      case 'pack': togglePack(val); break;
      case 'start': { var ta = q('[data-in="custom"]'); if (ta) commitCustom(ta); act('start'); break; }
      case 'pick': if (U.mode === 'pp') ppPick(+val); else if (v && v.phase === 'pick') act('pick', { i: +val, k: v.k }); break;
      case 'pass': closeSheet(); if (v) act('pass', { k: v.k }); break;
      case 'skip': closeSheet(); if (v) act('skip', { k: v.k }); break;
      case 'next': act('next'); break;
      case 'm-finish':
        if (U.armed !== 'm-finish') { arm('m-finish'); refresh(); break; }
        disarm(); closeSheet(); act('finish');
        break;
      case 'again': act('again'); break;
      case 'm-end':
        if (U.armed !== 'm-end') { arm('m-end'); refresh(); break; }
        disarm(); closeSheet();
        if (x) { var ep = x.party; X = null; dropGame(ep.id); ssDel(SS_OPEN); x.endAll().then(function () { toast('The game is over'); }, function () { /* ignore */ }); setMode('home'); }
        break;
      case 'm-leave':
        if (U.armed !== 'm-leave') { arm('m-leave'); refresh(); break; }
        disarm(); closeSheet();
        if (x) { var lp = x.party; X = null; ssDel(SS_OPEN); x.leave().then(function () { dropIfGone(lp); if (U && U.mode === 'home') { U.key = ''; render(); } }, function () { /* ignore */ }); toast('You left the game'); setMode('home'); }
        break;
      case 'send': sendSay(); var si = q('[data-in="say"]'); if (si) try { si.focus({ preventScroll: true }); } catch (er) { /* ignore */ } break;
      // ---- drawing
      case 'tool': case 'ink': case 'size': setPen(a, a === 'tool' ? val : +val); break;
      case 'undo': undoNow(); break;
      case 'clear': clearNow(); break;
      // ---- pictures
      case 'pic': { var pc = picFrom(val); if (pc) openSheet('pic', pc); break; }
      case 'pic-note': { var pa = U.sheetArg; if (pa) { toNote(drawingCanvas(pa.it, pa.names), slug(pa.it.w) + '.png'); closeSheet(); } break; }
      case 'pic-dl': { var pd = U.sheetArg; if (pd) downloadCv(drawingCanvas(pd.it, pd.names), 'sketch-' + slug(pd.it.w) + '.png'); break; }
      case 'set-note': { var so = setOf(); if (so.items.length) { toNote(setCanvas(so.items, so.names, setTitle(so.at)), setFile(so.at)); } break; }
      case 'set-dl': { var sd = setOf(); if (sd.items.length) downloadCv(setCanvas(sd.items, sd.names, setTitle(sd.at)), setFile(sd.at)); break; }
      // ---- pass and play
      case 'ppsetup': ppSetup(); break;
      case 'presume': ppResume(); break;
      case 'pp-add': ppReadNames(); if (U.ppNames.length < Model.MAX_PLAYERS) { U.ppNames.push(''); ppNamesFill(U.ppNames); var li = U.main.querySelectorAll('[data-in="ppname"]'); if (li.length) li[li.length - 1].focus(); } break;
      case 'pp-del': ppReadNames(); if (U.ppNames.length > 2) { U.ppNames.splice(+val, 1); ppNamesFill(U.ppNames); } break;
      case 'pp-start': ppStart(); break;
      case 'pshow': if (S && S.G) { S.shown = S.G.k; savePP(); render(); } break;
      case 'pskip': if (S && S.G) { S.pass(); ppAfter(); } break;
      case 'ppass': closeSheet(); if (S && S.G) { S.pass(); ppAfter(); } break;
      case 'mark': if (S && S.G && S.mark(val)) { vibrate(15); ppAfter(); } break;
      case 'pdone': if (S && S.G) { S.done(); ppAfter(); } break;
      case 'pnext': if (S && S.G) { S.next(); ppAfter(); } break;
      case 'pagain': if (S && S.G) { var ra = S.again(); S.kept = 0; if (ra !== true) toast(why(ra), 'error'); ppAfter(); } break;
      case 'p-finish':
        if (U.armed !== 'p-finish') { arm('p-finish'); refresh(); break; }
        disarm(); closeSheet(); if (S && S.G) { S.finish(); ppAfter(); }
        break;
      case 'p-home': closeSheet(); savePPNow(); S = null; setMode('home'); break;
      case 'p-quit':
        if (S && S.G && S.G.phase !== 'end' && U.armed !== 'p-quit') { arm('p-quit'); refresh(); break; }
        disarm(); closeSheet(); ssDel(SS_PP); S = null; setMode('home');
        break;
      case 'peek': if (e.detail === 0) { U.peek = true; patchSoon(); setTimeout(function () { if (U) { U.peek = false; patchSoon(); } }, 2500); } break;
    }
  }
  // pass and play: the drawer's pick (its own screen)
  function ppPick(i) {
    if (!S || !S.G || S.G.phase !== 'pick') return;
    var r = S.pick(i);
    if (r !== true) { toast(why(r), 'error'); return; }
    vibrate(20);
    ppAfter();
  }
  function ppSetup() {
    U.ppNames = ppNamesSaved();
    U.ppCfg = lastCfg();
    loadWords().then(function () { if (U && U.mode === 'ppsetup') { U.key = ''; render(); } }, function () { /* counts stay hidden */ });
    setMode('ppsetup');
  }
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (k === 'name') { var n = PN ? PN.cleanName(t.value) : t.value.trim(); Cade.store.set(K_NAME, n); }
    else if (k === 'custom') { customSoon(t); var n2 = Words.parseList(t.value).length; setText('ccount', n2 ? plural(n2, 'word') : 'none yet'); }
    else if (k === 'ppname') U.ppNames[+t.getAttribute('data-i')] = t.value;
  }
  function onChangeEv(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (k === 'custom') commitCustom(t);
  }
  function onKey(e) {
    if (!U) return;
    e.stopPropagation();   // the note's shortcuts stay out of the game
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (e.key === 'Escape') {
      e.preventDefault();
      if (closeSheet()) { disarm(); return; }
      if (U.armed) { disarm(); return; }
      if ((t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') && t.value && k !== 'name') { t.blur(); U.root.focus({ preventScroll: true }); return; }
      close();
      return;
    }
    if (e.key === 'Enter' && !e.isComposing) {
      if (k === 'name') { e.preventDefault(); if (U.mode === 'join') joinNow(); else hostNew(!PN.hosting().can); return; }
      if (k === 'link') { e.preventDefault(); var b = q('[data-a="paste-join"]'); if (b) b.click(); return; }
      if (k === 'say') { e.preventDefault(); sendSay(); return; }
      if (k === 'ppname') { e.preventDefault(); var all = U.main.querySelectorAll('[data-in="ppname"]'), i = +t.getAttribute('data-i'); if (all[i + 1]) all[i + 1].focus(); else ppStart(); return; }
    }
    if ((e.key === 'z' || e.key === 'Z') && (e.metaKey || e.ctrlKey) && !e.shiftKey && amDrawing() && k !== 'say' && k !== 'custom') { e.preventDefault(); undoNow(); }
  }
  // hold the eye to peek at the word (pass and play)
  // The drawing tools act as the finger lands (snappy, and a tap right after a line isn't
  // lost as a click); the click that follows is then skipped.
  var PRESS_A = /^(tool|ink|size|undo)$/;
  function onPress(e) {
    if (!U || e.button > 0) return;
    var t = e.target.closest && e.target.closest('[data-a]');
    if (t && PRESS_A.test(t.getAttribute('data-a')) && !t.disabled && U.root.contains(t)) {
      var a = t.getAttribute('data-a'), val = t.getAttribute('data-v');
      U.pressed = { a: a, v: val, at: Date.now() };
      if (U.armed) disarm();
      if (a === 'undo') undoNow(); else setPen(a, a === 'tool' ? val : +val);
      return;
    }
    var b = e.target.closest && e.target.closest('[data-a="peek"]');
    if (!b) return;
    e.preventDefault();
    U.peek = true;
    if (screen() === 'play') fill('head', headHtml(curView(), meId(), inPP()));
    patchTimer();
  }
  function onRelease() {
    if (!U || !U.peek) return;
    U.peek = false;
    if (screen() === 'play') { fill('head', headHtml(curView(), meId(), inPP())); patchTimer(); }
  }

  // ---------------------------------------------------------------- the clock
  // Twice a second: the host's timers (they run while minimized or hidden too), the
  // drawing check, pass and play's clock, the countdowns.
  function tick() {
    if (!U) return;
    if (X) X.tick();
    if (inPP() && S.tick()) ppAfter();
    if (hiddenNow()) return;
    renderBanner();
    if (screen() === 'play') patchTimer();
  }
  function patchTimer() {
    var v = curView();
    if (!v || !U || screen() !== 'play') return;
    var t = clock(), pp = inPP(), end = 0, total = 1;
    if (v.phase === 'draw') { end = v.deadline; total = v.time * 1000; }
    else if (v.phase === 'pick' && !pp) { end = v.pickAt; total = Model.PICK_MS; }
    else if (v.phase === 'reveal' && !pp) { end = v.until; total = Model.REVEAL_MS; }
    var left = end ? Math.max(0, end - t) : 0, s = Math.ceil(left / 1000);
    var el = setText('timer', end ? String(s) : '');
    if (el) el.classList.toggle('is-low', v.phase === 'draw' && s <= 10);
    var bar = q('[data-p="tbar"]');
    if (bar) {
      var f = end ? Math.max(0, Math.min(1, left / total)) : 0, tr = 'scaleX(' + f.toFixed(3) + ')';
      if (bar.style.transform !== tr) bar.style.transform = tr;
      bar.parentNode.classList.toggle('is-low', v.phase === 'draw' && s <= 10);
    }
    if (v.phase === 'pick') setText('pickin', 'One is picked for you in ' + s + ' s');
    if (v.phase === 'reveal') setText('nextin', end ? (X && X.host ? 'or in ' : 'Next in ') + s + ' s' : '');
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Draw a secret word while friends race to guess it in the chat: live strokes, letter hints, a gallery',
    icon: ICON,
    tags: 'game,party,drawing,guess,party game,draw and guess,sketch,doodle,multiplayer,friends,link,invite,pass and play,words',
    open: open,
    close: close
  });
})();
