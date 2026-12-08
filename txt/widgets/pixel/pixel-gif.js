/* Pixel Studio — animated GIF encoder (GIF89a), loaded on demand by pixel.js.
 *
 * encode({ width, height, palette: [0xRRGGBB…] (≤ 256), transparentIndex
 * (-1 for none), loop (0 = forever, -1 = play once), frames: [{ indices:
 * Uint8Array(width × height), delay: ms }] }) → Uint8Array (the .gif bytes).
 *
 * One global color table (padded to a power of two), a NETSCAPE2.0 looping
 * block, and per frame a Graphic Control Extension (delay in hundredths of a
 * second, transparency, disposal "restore to background" when the sprite has
 * transparent pixels so earlier frames never show through), an image
 * descriptor and the LZW-compressed indices in ≤ 255-byte sub-blocks.
 *
 * LZW: variable-width codes (min code size + 1 up to 12 bits), a clear code
 * at the start and whenever the 4096-entry table fills, an end code. The
 * dictionary is a flat (prefix × 256 + byte) table; only the slots used since
 * the last clear are reset. Written for this widget; no third-party code.
 */
(function (root) {
  'use strict';

  function ByteWriter(size) { this.buf = new Uint8Array(size || 4096); this.n = 0; }
  ByteWriter.prototype.grow = function (k) {
    if (this.n + k <= this.buf.length) return;
    var nb = new Uint8Array(Math.max(this.buf.length * 2, this.n + k + 1024));
    nb.set(this.buf.subarray(0, this.n));
    this.buf = nb;
  };
  ByteWriter.prototype.byte = function (b) { this.grow(1); this.buf[this.n++] = b & 255; };
  ByteWriter.prototype.u16 = function (v) { this.grow(2); this.buf[this.n++] = v & 255; this.buf[this.n++] = (v >> 8) & 255; };
  ByteWriter.prototype.str = function (s) { for (var i = 0; i < s.length; i++) this.byte(s.charCodeAt(i)); };
  ByteWriter.prototype.bytes = function (a, from, to) {
    from = from || 0; to = to == null ? a.length : to;
    this.grow(to - from);
    for (var i = from; i < to; i++) this.buf[this.n++] = a[i];
  };
  ByteWriter.prototype.result = function () { return this.buf.slice(0, this.n); };

  // Bits needed for a table of n colors (1..8); the table holds 2^bits entries.
  function tableBits(n) { var b = 1; while ((1 << b) < n) b++; return Math.min(8, b); }

  // LZW-compress `indices` (each < 2^minCode) into GIF sub-blocks on `w`.
  function lzw(w, indices, minCode) {
    var clear = 1 << minCode, eoi = clear + 1;
    var codeSize = minCode + 1, next = eoi + 1;
    var dict = new Int16Array(4096 * 256), used = new Int32Array(4096), nUsed = 0;
    var block = new Uint8Array(255), bl = 0, acc = 0, accBits = 0;
    function flushBlock() { if (bl) { w.byte(bl); w.bytes(block, 0, bl); bl = 0; } }
    function emit(code) {
      acc |= code << accBits; accBits += codeSize;
      while (accBits >= 8) {
        block[bl++] = acc & 255;
        if (bl === 255) flushBlock();
        acc >>>= 8; accBits -= 8;
      }
    }
    function reset() {
      for (var i = 0; i < nUsed; i++) dict[used[i]] = 0;
      nUsed = 0; codeSize = minCode + 1; next = eoi + 1;
    }
    w.byte(minCode);
    emit(clear);
    var n = indices.length;
    if (n) {
      var prefix = indices[0];
      for (var i = 1; i < n; i++) {
        var k = indices[i], key = prefix * 256 + k, c = dict[key];
        if (c) { prefix = c; continue; }
        emit(prefix);
        if (next < 4096) {
          dict[key] = next; used[nUsed++] = key; next++;
          if (next > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clear);
          reset();
        }
        prefix = k;
      }
      emit(prefix);
      // The decoder adds one entry for this last code; keep widths in step.
      if (next < 4096) { next++; if (next > (1 << codeSize) && codeSize < 12) codeSize++; }
    }
    emit(eoi);
    if (accBits > 0) { block[bl++] = acc & 255; if (bl === 255) flushBlock(); }
    flushBlock();
    w.byte(0); // block terminator
  }

  function encode(o) {
    var W = o.width | 0, H = o.height | 0;
    if (W < 1 || H < 1 || W > 65535 || H > 65535) throw new Error('GIF size out of range');
    var pal = (o.palette && o.palette.length ? o.palette : [0]).slice(0, 256);
    var bits = tableBits(Math.max(2, pal.length)), size = 1 << bits;
    var ti = o.transparentIndex == null ? -1 : o.transparentIndex | 0;
    var frames = o.frames || [];
    var w = new ByteWriter(1024 + W * H * frames.length / 2);
    w.str('GIF89a');
    w.u16(W); w.u16(H);
    w.byte(0x80 | (7 << 4) | (bits - 1)); // global table, 8-bit color resolution, table size
    w.byte(ti >= 0 ? ti : 0);             // background color index
    w.byte(0);                            // pixel aspect ratio
    for (var i = 0; i < size; i++) {
      var c = i < pal.length ? pal[i] : 0;
      w.byte((c >> 16) & 255); w.byte((c >> 8) & 255); w.byte(c & 255);
    }
    var loop = o.loop == null ? 0 : o.loop;
    if (frames.length > 1 && loop >= 0) {
      w.byte(0x21); w.byte(0xff); w.byte(11); w.str('NETSCAPE2.0');
      w.byte(3); w.byte(1); w.u16(loop); w.byte(0);
    }
    var minCode = Math.max(2, bits);
    frames.forEach(function (f) {
      var cs = Math.max(2, Math.min(65535, Math.round((f.delay || 100) / 10)));
      var disposal = ti >= 0 ? 2 : 1;
      w.byte(0x21); w.byte(0xf9); w.byte(4);
      w.byte((disposal << 2) | (ti >= 0 ? 1 : 0));
      w.u16(cs);
      w.byte(ti >= 0 ? ti : 0);
      w.byte(0);
      w.byte(0x2c); w.u16(0); w.u16(0); w.u16(W); w.u16(H); w.byte(0);
      var ind = f.indices;
      if (!ind || ind.length !== W * H) throw new Error('GIF frame size mismatch');
      lzw(w, ind, minCode);
    });
    w.byte(0x3b);
    return w.result();
  }

  var api = { encode: encode, tableBits: tableBits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.__cadePixelGif = api;
})(typeof window !== 'undefined' ? window : null);
