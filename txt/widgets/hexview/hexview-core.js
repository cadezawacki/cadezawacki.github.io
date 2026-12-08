/* Hex Viewer engine for Cade.txt — DOM-free and read-only (nothing here ever
 * writes to a file). Loaded three ways:
 *   - by hexview.js in the page (window.__HexViewCore),
 *   - as a Web Worker by itself (background search, hashes, analysis, compare),
 *   - by hexview.test.js in node (module.exports).
 *
 * Contents
 *   format     hex / size / date formatting; 64-bit integers as {hi, lo} (no BigInt)
 *   PageCache  Blob.slice pages read on demand, LRU, in-flight dedupe, prefetch queue
 *   text       byte classes; ASCII / Latin-1 / UTF-8 cells for the text column
 *   goto       "1F00", "0x1F00", "+16", "-0x10", "50%", "end", ranges "A..B" / "A+len"
 *   patterns   hex with ?? and nibble wildcards, text (UTF-8 / UTF-16 / Latin-1,
 *              case-insensitive), integers and floats (LE / BE)
 *   Searcher   streaming matcher; matches that straddle chunk boundaries are found
 *   inspect    ints, floats, bits, chars, timestamps, varints and GUID at a position
 *   hashes     CRC32, MD5, SHA-1, SHA-256 (incremental); SubtleCrypto when it fits
 *   analysis   per-block Shannon entropy and a byte histogram
 *   DiffAcc    differing ranges of two files
 *   copy       hex, C array, base64, Python bytes
 *   detect     magic numbers -> type (ZIP flavors from entry names)
 *   parsers    PNG, JPEG (+EXIF), GIF, BMP, ZIP, ELF, PE, RIFF (WAV / AVI / WebP),
 *              MP4 / MOV / HEIF boxes, PDF trailer + xref, SQLite (+ schema), TIFF,
 *              gzip, WebAssembly, FLAC, ID3 / MP3, Java class. Bounds-checked, with
 *              node / time limits; a malformed file ends in a warning node, never a throw.
 *   runJob     chunked jobs (search, hash, analyze, diff): cancellable, with progress
 *   samples    tiny well-formed files, built here (the empty state and the tests use them)
 *
 * All data and code are original. The file-format facts follow the public
 * specifications (PNG, JFIF / EXIF / TIFF 6.0, GIF89a, ZIP APPNOTE, ELF gABI,
 * PE/COFF, RIFF, ISO BMFF, PDF 1.7, SQLite file format, RFC 1952, WebAssembly,
 * FLAC, ID3v2, JVM class file).
 */
(function (G) {
  'use strict';

  var EMPTY = new Uint8Array(0);
  function noop() {}
  function now() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function yieldNow() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function toU8(x) { return x instanceof Uint8Array ? x : new Uint8Array(x); }

  // =========================================================================
  // Formatting
  // =========================================================================
  var HEXD = '0123456789ABCDEF', HEX2 = [], ASCII = [];
  for (var i0 = 0; i0 < 256; i0++) { HEX2.push(HEXD[i0 >> 4] + HEXD[i0 & 15]); ASCII.push(String.fromCharCode(i0)); }
  function hexN(n, w) {
    var s = Math.floor(Math.abs(n)).toString(16).toUpperCase();
    while (s.length < (w || 1)) s = '0' + s;
    return s;
  }
  function h0x(n, w) { return '0x' + hexN(n, w); }
  function fmtInt(n) {
    var s = String(n), neg = s[0] === '-';
    if (neg) s = s.slice(1);
    var p = s.indexOf('.'), a = p < 0 ? s : s.slice(0, p), b = p < 0 ? '' : s.slice(p);
    if (/^\d+$/.test(a)) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + a + b;
  }
  function fmtSize(n) {
    if (!(n >= 0)) return '';
    if (n < 1024) return n + ' B';
    var u = ['KB', 'MB', 'GB', 'TB'], v = n, k = -1;
    do { v /= 1024; k++; } while (v >= 1024 && k < u.length - 1);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' ' + u[k];
  }
  function plural(n, w, ws) { return fmtInt(n) + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function clean(s, max) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f]/g, '·');
    max = max || 200;
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }
  function hexBytes(b, max) {
    var n = Math.min(b.length, max || 24), out = [];
    for (var i = 0; i < n; i++) out.push(HEX2[b[i]]);
    return out.join(' ') + (b.length > n ? ' …' : '');
  }
  function latin1(b, o, n) {
    var s = '', e = Math.min(b.length, o + n);
    for (var i = o; i < e; i++) s += ASCII[b[i]];
    return s;
  }
  function ascii(b, o, n) {
    var s = '', e = Math.min(b.length, o + n);
    for (var i = o; i < e; i++) { var c = b[i]; s += c >= 0x20 && c < 0x7f ? ASCII[c] : '.'; }
    return s;
  }
  function str4(b, o) {
    var s = '';
    for (var i = o; i < o + 4; i++) { var c = b[i]; s += c >= 0x20 && c < 0x7f ? ASCII[c] : c === 0xa9 ? '©' : '.'; }
    return s;
  }
  function cstr(b, o, max) {
    var e = Math.min(b.length, o + (max || 256)), i = o;
    while (i < e && b[i] !== 0) i++;
    return utf8s(b.subarray(o, i));
  }
  var TD = null;
  try { TD = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null; } catch (e) { TD = null; }
  function utf8s(b) {
    if (TD) { try { return TD.decode(b); } catch (e) { /* fall through */ } }
    return latin1(b, 0, b.length);
  }
  function utf16s(b, le) {
    var s = '';
    for (var i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(le ? b[i] | b[i + 1] << 8 : b[i] << 8 | b[i + 1]);
    return s;
  }
  // Fixed-width little / big-endian reads from a byte array (callers check bounds).
  function u16(b, o, le) { return le ? (b[o] | b[o + 1] << 8) : (b[o] << 8 | b[o + 1]); }
  function u24(b, o, le) { return le ? (b[o] | b[o + 1] << 8 | b[o + 2] << 16) : (b[o] << 16 | b[o + 1] << 8 | b[o + 2]); }
  function u32(b, o, le) {
    return (le ? (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) : (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3])) >>> 0;
  }
  function i32(b, o, le) { return u32(b, o, le) | 0; }
  function q64(b, o, le) { return le ? { lo: u32(b, o, true), hi: u32(b, o + 4, true) } : { hi: u32(b, o, false), lo: u32(b, o + 4, false) }; }
  function u64(b, o, le) { var q = q64(b, o, le); return q.hi * 4294967296 + q.lo; }   // exact below 2^53
  function u64hex(b, o, le) { var q = q64(b, o, le); return '0x' + (q.hi ? hexN(q.hi) + hexN(q.lo, 8) : hexN(q.lo)); }
  function rd(b, o, n, le) {
    var v = 0, i;
    if (le) for (i = n - 1; i >= 0; i--) v = v * 256 + b[o + i];
    else for (i = 0; i < n; i++) v = v * 256 + b[o + i];
    return v;
  }
  function w32le(a, o, v) { a[o] = v & 255; a[o + 1] = v >>> 8 & 255; a[o + 2] = v >>> 16 & 255; a[o + 3] = v >>> 24 & 255; }
  function w32be(a, o, v) { a[o] = v >>> 24 & 255; a[o + 1] = v >>> 16 & 255; a[o + 2] = v >>> 8 & 255; a[o + 3] = v & 255; }
  function hexOf(buf) { var b = toU8(buf), s = ''; for (var i = 0; i < b.length; i++) s += HEX2[b[i]]; return s.toLowerCase(); }
  function addr(n) { return n < 0x100000000 ? h0x(n, 8) : '0x' + hexN(Math.floor(n / 4294967296)) + hexN(n % 4294967296, 8); }

  // ---- 64-bit integers as unsigned halves {hi, lo} ----
  function u64ToDec(hi, lo) {
    hi >>>= 0; lo >>>= 0;
    if (hi < 0x200000) return String(hi * 4294967296 + lo);   // < 2^53: exact
    var d = [hi >>> 16, hi & 0xffff, lo >>> 16, lo & 0xffff], out = '';
    while (d[0] || d[1] || d[2] || d[3]) {
      var r = 0;
      for (var i = 0; i < 4; i++) { var cur = r * 65536 + d[i]; d[i] = Math.floor(cur / 10); r = cur % 10; }
      out = r + out;
    }
    return out || '0';
  }
  function neg64(hi, lo) {
    lo = (~lo + 1) >>> 0;
    hi = (~hi + (lo === 0 ? 1 : 0)) >>> 0;
    return { hi: hi, lo: lo };
  }
  function i64ToDec(hi, lo) {
    if (hi & 0x80000000) { var n = neg64(hi, lo); return '-' + u64ToDec(n.hi, n.lo); }
    return u64ToDec(hi, lo);
  }
  function i64ToNum(hi, lo) {
    if (hi & 0x80000000) { var n = neg64(hi, lo); return -(n.hi * 4294967296 + n.lo); }
    return (hi >>> 0) * 4294967296 + (lo >>> 0);
  }
  // "123", "-5", "0x1F", "1_000" -> { hi, lo, neg } (magnitude), or null when not a number / above 2^64-1.
  function parseInt64(str) {
    var s = String(str).trim().replace(/[_\s]/g, ''), neg = false;
    if (s[0] === '-' || s[0] === '+') { neg = s[0] === '-'; s = s.slice(1); }
    if (!s) return null;
    var hi = 0, lo = 0;
    if (/^0x[0-9a-f]+$/i.test(s)) {
      var h = s.slice(2).replace(/^0+/, '');
      if (h.length > 16) return null;
      lo = parseInt(h.slice(-8) || '0', 16) >>> 0;
      hi = h.length > 8 ? parseInt(h.slice(0, -8), 16) >>> 0 : 0;
      return { hi: hi, lo: lo, neg: neg };
    }
    if (!/^\d+$/.test(s)) return null;
    var L = [0, 0, 0, 0];   // 16-bit limbs, most significant first
    for (var k = 0; k < s.length; k++) {
      var carry = s.charCodeAt(k) - 48;
      for (var j = 3; j >= 0; j--) { var v = L[j] * 10 + carry; L[j] = v & 0xffff; carry = Math.floor(v / 65536); }
      if (carry) return null;
    }
    return { hi: (L[0] * 65536 + L[1]) >>> 0, lo: (L[2] * 65536 + L[3]) >>> 0, neg: neg };
  }
  function uleb(b, o) {
    var lo = 0, hi = 0, shift = 0, i = o;
    while (i < b.length && i - o < 10) {
      var x = b[i++], v = x & 0x7f;
      if (shift < 32) {
        lo = (lo | (v << shift)) >>> 0;
        if (shift + 7 > 32) hi = (hi | (v >>> (32 - shift))) >>> 0;
      } else if (shift < 64) hi = (hi | (v << (shift - 32))) >>> 0;
      shift += 7;
      if (!(x & 0x80)) return { hi: hi, lo: lo, len: i - o, shift: shift, last: x };
    }
    return null;
  }
  function sleb(b, o) {
    var r = uleb(b, o);
    if (!r) return null;
    if ((r.last & 0x40) && r.shift < 64) {
      if (r.shift < 32) { r.lo = (r.lo | (~0 << r.shift)) >>> 0; r.hi = 0xffffffff; }
      else r.hi = (r.hi | (~0 << (r.shift - 32))) >>> 0;
    }
    return r;
  }
  function ulebNum(b, o) { var r = uleb(b, o); return r ? { v: r.hi * 4294967296 + r.lo, len: r.len } : null; }

  function pad4(y) { var s = String(Math.abs(y)); while (s.length < 4) s = '0' + s; return (y < 0 ? '-' : '') + s; }
  function fmtDate(ms, showMs) {
    if (typeof ms !== 'number' || !isFinite(ms) || Math.abs(ms) > 8.64e15) return 'out of range';
    var d = new Date(Math.floor(ms)), y = d.getUTCFullYear();
    if (y < 1 || y > 9999) return 'out of range';
    var s = pad4(y) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds());
    if (showMs) s += '.' + ('00' + d.getUTCMilliseconds()).slice(-3);
    return s + ' UTC';
  }
  function dosDate(d, t) {
    var sec = (t & 31) * 2, min = (t >> 5) & 63, hr = t >> 11, day = d & 31, mon = (d >> 5) & 15, yr = 1980 + (d >> 9);
    if (!mon || mon > 12 || !day || hr > 23 || min > 59 || sec > 59) return 'invalid';
    return yr + '-' + p2(mon) + '-' + p2(day) + ' ' + p2(hr) + ':' + p2(min) + ':' + p2(sec);
  }
  function fmtDur(sec) {
    if (!(sec >= 0) || !isFinite(sec)) return '';
    if (sec < 60) return (Math.round(sec * 1000) / 1000) + ' s';
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var ss = s.toFixed(1); if (s < 10) ss = '0' + ss;
    return (h ? h + ':' + p2(m) : m) + ':' + ss;
  }
  function f16(h) {
    var s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
    if (e === 0) return s * f * Math.pow(2, -24);
    if (e === 31) return f ? NaN : s * Infinity;
    return s * (1 + f / 1024) * Math.pow(2, e - 15);
  }
  function fmtFloat(v, bits) {
    if (v !== v) return 'NaN';
    if (v === Infinity) return 'Infinity';
    if (v === -Infinity) return '-Infinity';
    if (v === 0) return 1 / v < 0 ? '-0' : '0';
    var n = v;
    if (bits === 32) {
      for (var p = 1; p <= 9; p++) { var s = v.toPrecision(p); if (Math.fround(+s) === v) { n = +s; break; } }
    } else if (bits === 16) n = +v.toPrecision(5);
    // Past 2^53 the digits are noise; show an exponent rather than 21 digits.
    return Math.abs(n) >= 1e16 ? n.toExponential() : String(n);
  }

  // =========================================================================
  // Sources and the page cache
  // =========================================================================
  function blobRead(blob, s, e) {
    var part = blob.slice(s, e);
    if (typeof part.arrayBuffer === 'function') return part.arrayBuffer().then(toU8);
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(new Uint8Array(fr.result)); };
      fr.onerror = function () { rej(fr.error || new Error('Could not read the file')); };
      fr.readAsArrayBuffer(part);
    });
  }
  // A source is { size, read(start, end) -> Promise<Uint8Array> }. Blobs, Files and
  // byte arrays are wrapped; objects that already look like a source pass through.
  function source(x) {
    if (!x) throw new Error('No file');
    if (typeof x.read === 'function' && typeof x.size === 'number') return x;
    if (x instanceof ArrayBuffer || ArrayBuffer.isView(x)) {
      var u = x instanceof Uint8Array ? x : new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength);
      return { size: u.length, read: function (s, e) { return Promise.resolve(u.subarray(Math.max(0, s), Math.min(u.length, e))); } };
    }
    if (typeof x.slice === 'function' && typeof x.size === 'number') return { size: x.size, blob: x, read: function (s, e) { return blobRead(x, s, e); } };
    throw new Error('Unsupported file');
  }

  // Pages of `pageSize` bytes, read on demand; the most recently used `maxPages`
  // stay in memory (a Map keeps insertion order: delete + set = touch). get() reads
  // a page now; want() replaces the prefetch queue (only `parallel` reads run at
  // once, so a fast fling across a huge file doesn't pile up stale reads).
  function PageCache(src, o) {
    o = o || {};
    this.src = source(src);
    this.size = this.src.size;
    this.ps = o.pageSize || 65536;
    this.max = Math.max(4, o.maxPages || 96);
    this.par = Math.max(1, o.parallel || 4);
    this.pages = new Map();
    this.flight = new Map();
    this.queue = [];
    this.onLoad = o.onLoad || null;
    this.reads = 0; this.bytesRead = 0; this.errors = 0; this.dead = false;
  }
  var PC = PageCache.prototype;
  PC.pageOf = function (off) { return Math.floor(off / this.ps); };
  PC.count = function () { return Math.ceil(this.size / this.ps); };
  PC.has = function (i) { return this.pages.has(i); };
  PC.peek = function (i) {
    var p = this.pages.get(i);
    if (p) { this.pages.delete(i); this.pages.set(i, p); }
    return p || null;
  };
  PC._put = function (i, u) {
    this.pages.delete(i);
    this.pages.set(i, u);
    while (this.pages.size > this.max) this.pages.delete(this.pages.keys().next().value);
  };
  PC._start = function (i) {
    var self = this, s = i * this.ps, e = Math.min(this.size, s + this.ps);
    this.reads++;
    var pr = Promise.resolve().then(function () { return self.src.read(s, e); }).then(function (buf) {
      var u = toU8(buf);
      self.flight.delete(i);
      if (!self.dead) {
        self.bytesRead += u.length;
        self._put(i, u);
        if (self.onLoad) { try { self.onLoad(i); } catch (err) { /* a listener's problem */ } }
        self._pump();
      }
      return u;
    }, function (err) {
      self.flight.delete(i);
      self.errors++;
      self._pump();
      throw err;
    });
    this.flight.set(i, pr);
    return pr;
  };
  PC.get = function (i) {
    if (!(i >= 0) || i >= this.count()) return Promise.resolve(EMPTY);
    var p = this.peek(i);
    if (p) return Promise.resolve(p);
    return this.flight.get(i) || this._start(i);
  };
  PC.want = function (list) {
    var q = [], n = this.count();
    for (var k = 0; k < list.length; k++) {
      var i = list[k];
      if (i >= 0 && i < n && !this.pages.has(i) && !this.flight.has(i) && q.indexOf(i) < 0) q.push(i);
    }
    this.queue = q;
    this._pump();
  };
  PC._pump = function () {
    while (!this.dead && this.flight.size < this.par && this.queue.length) {
      var i = this.queue.shift();
      if (!this.pages.has(i) && !this.flight.has(i)) this._start(i).catch(noop);
    }
  };
  // Bytes [off, off+len) if every page is here: a view inside one page, a copy across two; else null.
  PC.sliceSync = function (off, len) {
    if (off < 0) { len += off; off = 0; }
    if (off + len > this.size) len = this.size - off;
    if (!(len > 0)) return EMPTY;
    var i = this.pageOf(off), j = this.pageOf(off + len - 1), ps = this.ps;
    if (i === j) {
      var p = this.peek(i);
      return p ? p.subarray(off - i * ps, off - i * ps + len) : null;
    }
    var out = new Uint8Array(len), w = 0;
    for (var k = i; k <= j; k++) {
      var pg = this.peek(k);
      if (!pg) return null;
      var s = k === i ? off - i * ps : 0, e = Math.min(pg.length, off + len - k * ps);
      out.set(pg.subarray(s, e), w);
      w += e - s;
    }
    return out;
  };
  // One byte or -1 (not loaded / out of range). No LRU touch: this is the renderer's hot path.
  PC.byteSync = function (off) {
    if (!(off >= 0) || off >= this.size) return -1;
    var i = Math.floor(off / this.ps), p = this.pages.get(i);
    return p ? p[off - i * this.ps] : -1;
  };
  // Async read of any range (clamped to the file). Big ranges bypass the cache.
  PC.read = function (off, len) {
    if (off < 0) { len += off; off = 0; }
    if (off + len > this.size) len = this.size - off;
    if (!(len > 0)) return Promise.resolve(EMPTY);
    if (len > this.ps * 4) return Promise.resolve(this.src.read(off, off + len)).then(toU8);
    var i = this.pageOf(off), j = this.pageOf(off + len - 1), ps = this.ps, list = [];
    for (var k = i; k <= j; k++) list.push(this.get(k));
    return Promise.all(list).then(function (pages) {
      if (pages.length === 1) return pages[0].subarray(off - i * ps, off - i * ps + len);
      var out = new Uint8Array(len), w = 0;
      for (var q = 0; q < pages.length; q++) {
        var pg = pages[q], kk = i + q, s = kk === i ? off - i * ps : 0, e = Math.min(pg.length, off + len - kk * ps);
        if (e > s) { out.set(pg.subarray(s, e), w); w += e - s; }
      }
      return w === len ? out : out.subarray(0, w);
    });
  };
  PC.close = function () { this.dead = true; this.pages.clear(); this.queue = []; };

  // =========================================================================
  // Byte classes and text cells
  // =========================================================================
  // 0 zero, 1 printable ASCII, 2 whitespace, 3 other control, 4 high (0x80-0xFF)
  var CLS = new Uint8Array(256);
  for (var b0 = 0; b0 < 256; b0++) {
    CLS[b0] = b0 === 0 ? 0 : (b0 >= 9 && b0 <= 13) || b0 === 32 ? 2 : b0 < 32 || b0 === 127 ? 3 : b0 < 127 ? 1 : 4;
  }
  var CLASS_NAMES = ['Zero', 'Printable', 'Whitespace', 'Control', 'High'];

  // UTF-8 sequence starting at `pos` ({cp, len}) or null. get(i) -> byte or -1.
  function utf8Seq(get, pos) {
    var b = get(pos);
    if (b < 0x80) return b >= 0 ? { cp: b, len: 1 } : null;
    var len = b >= 0xf0 && b <= 0xf4 ? 4 : b >= 0xe0 && b <= 0xef ? 3 : b >= 0xc2 && b <= 0xdf ? 2 : 0;
    if (!len) return null;
    var cp = len === 2 ? b & 0x1f : len === 3 ? b & 0x0f : b & 0x07;
    for (var k = 1; k < len; k++) {
      var c = get(pos + k);
      if (c < 0x80 || c > 0xbf) return null;
      if (k === 1) {
        if (b === 0xe0 && c < 0xa0) return null;        // overlong
        if (b === 0xed && c > 0x9f) return null;        // surrogate
        if (b === 0xf0 && c < 0x90) return null;        // overlong
        if (b === 0xf4 && c > 0x8f) return null;        // > U+10FFFF
      }
      cp = cp << 6 | (c & 0x3f);
    }
    return { cp: cp, len: len };
  }
  // How many bytes at `start` continue a sequence that began before it (0-3).
  function utf8Back(get, start) {
    for (var k = 1; k <= 3; k++) {
      var b = get(start - k);
      if (b < 0) return 0;
      if ((b & 0xc0) === 0x80) continue;
      var s = utf8Seq(get, start - k);
      return s && s.len > k ? s.len - k : 0;
    }
    return 0;
  }
  function printableCp(cp) {
    if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0) || cp === 0xad || cp === 0xfeff) return false;
    if ((cp >= 0x300 && cp < 0x370) || (cp >= 0x200b && cp <= 0x200f) || (cp >= 0x2028 && cp <= 0x202e) || (cp >= 0x2060 && cp <= 0x206f)) return false;
    if ((cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0xfff0 && cp <= 0xffff) || cp >= 0xf0000) return false;
    return true;
  }
  // Text column cells for bytes start..start+n-1: out.ch[k] (string) and out.kd[k]
  // (0 char, 1 dot for a non-printable, 2 continuation of a multi-byte char, 3 unknown).
  function textCells(get, start, n, enc, out) {
    var ch = out.ch, kd = out.kd, k = 0;
    if (enc === 'utf8') {
      var back = utf8Back(get, start);
      for (; k < back && k < n; k++) { ch[k] = ''; kd[k] = 2; }
    }
    while (k < n) {
      var b = get(start + k);
      if (b < 0) { ch[k] = ''; kd[k] = 3; k++; continue; }
      if (b >= 0x20 && b < 0x7f) { ch[k] = ASCII[b]; kd[k] = 0; k++; continue; }
      if (enc === 'latin1' && b >= 0xa1 && b !== 0xad) { ch[k] = ASCII[b]; kd[k] = 0; k++; continue; }
      if (enc === 'utf8' && b >= 0xc2) {
        var s = utf8Seq(get, start + k);
        if (s) {
          var ok = printableCp(s.cp);
          ch[k] = ok ? String.fromCodePoint(s.cp) : '.'; kd[k] = ok ? 0 : 1;
          for (var j = 1; j < s.len && k + j < n; j++) { ch[k + j] = ''; kd[k + j] = 2; }
          k += s.len;
          continue;
        }
      }
      ch[k] = '.'; kd[k] = 1; k++;
    }
    return out;
  }

  // =========================================================================
  // Go to: offsets, relative moves, percentages and ranges
  // =========================================================================
  function parseNum(tok, base) {
    var t = String(tok).trim().toLowerCase().replace(/_/g, '');
    if (!t) return NaN;
    if (/^0x[0-9a-f]+$/.test(t)) return parseInt(t.slice(2), 16);
    if (/^\$[0-9a-f]+$/.test(t)) return parseInt(t.slice(1), 16);
    if (/^[0-9a-f]+h$/.test(t)) return parseInt(t.slice(0, -1), 16);
    if (/^#\d+$/.test(t)) return parseInt(t.slice(1), 10);
    if (base === 16 && /^[0-9a-f]+$/.test(t)) return parseInt(t, 16);
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    if (/^[0-9a-f]+$/.test(t)) return parseInt(t, 16);   // letters mean hex, whatever the base
    return NaN;
  }
  // o: { cur, size, base: 16 | 10 } -> { off } or { start, end, off } (inclusive range). Throws Error with a
  // message meant for the user.
  function parseGoto(str, o) {
    var size = o.size || 0, cur = o.cur || 0, base = o.base === 10 ? 10 : 16;
    var s = String(str || '').trim().toLowerCase();
    if (!s) throw new Error('Type an offset');
    if (!size) throw new Error('The file is empty');
    function val(t) {
      t = t.trim();
      var m = /^(\d+(?:\.\d+)?)\s*%$/.exec(t);
      if (m) return Math.min(size - 1, Math.floor(size * parseFloat(m[1]) / 100));
      if (t === 'end' || t === 'eof') return size - 1;
      if (t === 'start' || t === 'begin' || t === 'top') return 0;
      var v = parseNum(t, base);
      if (isNaN(v)) throw new Error('“' + t + '” isn’t a number');
      return v;
    }
    function check(v) {
      if (v < 0) throw new Error('That’s before the start of the file');
      if (v >= size) throw new Error('That’s past the end (the file is ' + fmtInt(size) + ' bytes)');
      return v;
    }
    var m;
    if ((m = /^(.+?)\s*(?:\.\.|…|–|—|\s+to\s+)\s*(.+)$/.exec(s)) || (m = /^([^+\-\s][^-]*?)\s*-\s*([^-]+)$/.exec(s))) {
      var a = check(val(m[1])), b = Math.min(size - 1, val(m[2]));
      if (b < a) { var t = a; a = b; b = t; }
      check(b);
      return { start: a, end: b, off: b };
    }
    if ((m = /^([^+\-\s][^+]*?)\s*\+\s*(.+)$/.exec(s))) {
      var st = check(val(m[1])), len = val(m[2]);
      if (!(len >= 1)) throw new Error('The length must be at least 1');
      var en = Math.min(size - 1, st + len - 1);
      return { start: st, end: en, off: en };
    }
    if ((m = /^([+-])\s*(.+)$/.exec(s))) {
      var d = val(m[2]);
      return { off: check(m[1] === '-' ? cur - d : cur + d) };
    }
    return { off: check(val(s)) };
  }

  // =========================================================================
  // Search patterns: { bytes, mask, fold, len, desc }
  //   mask[k]: which bits of byte k must match (0xFF exact, 0xF0 "A?", 0 "??")
  //   fold[k]: 1 = ASCII (or Latin-1) letter compared case-insensitively; bytes[k] is stored lowercase
  // =========================================================================
  var MAX_PAT = 4096;
  function parseHex(str) {
    var s = String(str || '').replace(/\b0x/gi, ' ').replace(/\\x/gi, ' ').replace(/[,;:\-]/g, ' ').trim();
    if (!s) throw new Error('Type some hex, like 4D 5A ?? 00');
    var toks = s.split(/\s+/), bytes = [], mask = [];
    for (var t = 0; t < toks.length; t++) {
      var tok = toks[t];
      if (!/^[0-9a-f?]+$/i.test(tok)) throw new Error('“' + clean(tok, 20) + '” isn’t hex (use 0–9, A–F and ?)');
      if (tok === '?' || tok === '*') { bytes.push(0); mask.push(0); continue; }
      if (tok.length % 2) {
        if (tok.length === 1) tok = '0' + tok;
        else throw new Error('“' + clean(tok, 20) + '” has an odd number of digits');
      }
      for (var i = 0; i < tok.length; i += 2) {
        var hi = tok[i], lo = tok[i + 1], b = 0, m = 0;
        if (hi !== '?') { b |= parseInt(hi, 16) << 4; m |= 0xf0; }
        if (lo !== '?') { b |= parseInt(lo, 16); m |= 0x0f; }
        bytes.push(b); mask.push(m);
      }
    }
    if (bytes.length > MAX_PAT) throw new Error('Patterns can be up to ' + fmtInt(MAX_PAT) + ' bytes');
    if (!mask.some(function (m) { return m; })) throw new Error('Add at least one fixed byte');
    return { bytes: Uint8Array.from(bytes), mask: Uint8Array.from(mask), fold: null, len: bytes.length, desc: 'hex' };
  }
  function encUtf8(t) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(t);
    var out = [];
    for (var i = 0; i < t.length; i++) {
      var c = t.codePointAt(i);
      if (c > 0xffff) i++;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return Uint8Array.from(out);
  }
  function encText(t, enc) {
    if (enc === 'utf16le' || enc === 'utf16be') {
      var u = new Uint8Array(t.length * 2);
      for (var i = 0; i < t.length; i++) {
        var c = t.charCodeAt(i);
        if (enc === 'utf16le') { u[2 * i] = c & 255; u[2 * i + 1] = c >> 8; } else { u[2 * i] = c >> 8; u[2 * i + 1] = c & 255; }
      }
      return u;
    }
    if (enc === 'latin1') {
      var l = new Uint8Array(t.length);
      for (var j = 0; j < t.length; j++) {
        var cc = t.charCodeAt(j);
        if (cc > 255) throw new Error('“' + t[j] + '” isn’t in Latin-1');
        l[j] = cc;
      }
      return l;
    }
    return encUtf8(t);
  }
  function isLetter(b, latin) {
    if ((b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a)) return true;
    return !!latin && ((b >= 0xc0 && b <= 0xde && b !== 0xd7) || (b >= 0xe0 && b <= 0xfe && b !== 0xf7));
  }
  function textPattern(text, enc, matchCase) {
    if (text == null || text === '') throw new Error('Type some text');
    enc = enc || 'utf8';
    var bytes = encText(String(text), enc), n = bytes.length;
    if (n > MAX_PAT) throw new Error('Text can be up to ' + fmtInt(MAX_PAT) + ' bytes');
    var mask = new Uint8Array(n).fill(0xff), fold = null;
    if (!matchCase) {
      fold = new Uint8Array(n);
      var any = false;
      for (var k = 0; k < n; k++) {
        var unit = enc === 'utf16le' ? (k % 2 === 0 && bytes[k + 1] === 0) : enc === 'utf16be' ? (k % 2 === 1 && bytes[k - 1] === 0) : true;
        if (unit && isLetter(bytes[k], enc !== 'utf8')) { fold[k] = 1; bytes[k] |= 32; any = true; }
      }
      if (!any) fold = null;
    }
    return { bytes: bytes, mask: mask, fold: fold, len: n, desc: enc + (matchCase ? '' : ' · any case') };
  }
  var NUM_TYPES = {
    i8: [1, 1, 'int8'], u8: [1, 0, 'uint8'], i16: [2, 1, 'int16'], u16: [2, 0, 'uint16'],
    i32: [4, 1, 'int32'], u32: [4, 0, 'uint32'], i64: [8, 1, 'int64'], u64: [8, 0, 'uint64'],
    f32: [4, 2, 'float32'], f64: [8, 2, 'float64'],
  };
  var RANGES = {
    i8: '−128 … 127', u8: '0 … 255', i16: '−32,768 … 32,767', u16: '0 … 65,535',
    i32: '−2,147,483,648 … 2,147,483,647', u32: '0 … 4,294,967,295',
    i64: '−9,223,372,036,854,775,808 … 9,223,372,036,854,775,807', u64: '0 … 18,446,744,073,709,551,615',
  };
  function numberBytes(text, type, le) {
    var T = NUM_TYPES[type];
    if (!T) throw new Error('Unknown number type');
    var n = T[0], out = new Uint8Array(n), s = String(text == null ? '' : text).trim();
    if (!s) throw new Error('Type a number');
    if (T[1] === 2) {
      var v = /^[-+]?(nan)$/i.test(s) ? NaN : /^[-+]?(inf|infinity|∞)$/i.test(s) ? (s[0] === '-' ? -Infinity : Infinity) : Number(s.replace(/_/g, ''));
      if (v !== v && !/nan/i.test(s)) throw new Error('“' + clean(s, 24) + '” isn’t a number');
      var dv = new DataView(out.buffer);
      if (n === 4) dv.setFloat32(0, v, !!le); else dv.setFloat64(0, v, !!le);
      return out;
    }
    var p = parseInt64(s);
    if (!p) throw new Error('“' + clean(s, 24) + '” isn’t a whole number');
    var bits = n * 8, hi = p.hi, lo = p.lo, bad = false;
    if (p.neg && !(hi === 0 && lo === 0)) {
      if (!T[1]) bad = true;
      else if (n < 8) bad = hi !== 0 || lo > Math.pow(2, bits - 1);
      else bad = hi > 0x80000000 || (hi === 0x80000000 && lo !== 0);
      if (!bad) { var ng = neg64(hi, lo); hi = ng.hi; lo = ng.lo; }
    } else if (n < 8) bad = hi !== 0 || lo > (T[1] ? Math.pow(2, bits - 1) - 1 : Math.pow(2, bits) - 1);
    else if (T[1]) bad = hi >= 0x80000000;
    if (bad) throw new Error('Out of range for ' + T[2] + ' (' + RANGES[type] + ')');
    for (var k = 0; k < n; k++) {
      var byte = k < 4 ? (lo >>> (8 * k)) & 255 : (hi >>> (8 * (k - 4))) & 255;
      out[le ? k : n - 1 - k] = byte;
    }
    return out;
  }
  function numberPattern(text, type, le) {
    var b = numberBytes(text, type, le);
    return { bytes: b, mask: new Uint8Array(b.length).fill(0xff), fold: null, len: b.length, desc: NUM_TYPES[type][2] + (b.length > 1 ? (le ? ' LE' : ' BE') : '') };
  }
  function buildPattern(kind, text, o) {
    o = o || {};
    if (kind === 'text') return textPattern(text, o.enc, o.matchCase);
    if (kind === 'num') return numberPattern(text, o.type || 'i32', o.le !== false);
    return parseHex(text);
  }

  // =========================================================================
  // Streaming search. feed() contiguous chunks; the last len-1 bytes carry over,
  // so a match across a chunk boundary is found exactly once.
  // =========================================================================
  function Searcher(p) {
    var n = p.bytes.length, bytes = new Uint8Array(n), mask = p.mask, fold = p.fold;
    for (var k = 0; k < n; k++) bytes[k] = fold && fold[k] ? p.bytes[k] | 32 : p.bytes[k] & mask[k];
    this.n = n; this.bytes = bytes; this.mask = mask; this.fold = fold;
    this.carry = EMPTY; this.base = 0;
    // Anchor: one byte to find with the native indexOf, then verify the rest. Prefer an exact
    // byte that isn't 00 / FF / space; else a case-folded letter (scan both cases).
    var a = -1, sc = -1;
    for (var j = 0; j < n; j++) {
      if (mask[j] !== 0xff || (fold && fold[j])) continue;
      var v = bytes[j], s = v === 0 || v === 0xff ? 0 : v === 0x20 ? 1 : 2;
      if (s > sc) { sc = s; a = j; if (s === 2) break; }
    }
    if (a >= 0) this.cands = [bytes[a]];
    else if (fold) {
      for (var f = 0; f < n; f++) if (fold[f]) { a = f; break; }
      if (a >= 0) this.cands = [bytes[a], bytes[a] & ~32];
    }
    this.a = a;
  }
  Searcher.prototype._match = function (buf, i) {
    var n = this.n, bytes = this.bytes, mask = this.mask, fold = this.fold;
    for (var k = 0; k < n; k++) {
      var h = buf[i + k];
      if (fold && fold[k]) { if ((h | 32) !== bytes[k]) return false; }
      else if ((h & mask[k]) !== bytes[k]) return false;
    }
    return true;
  };
  // Start positions from..to (inclusive) in buf; absolute offset = base + position.
  Searcher.prototype._scan = function (buf, from, to, base, out, limit) {
    if (to < from) return;
    var a = this.a;
    if (a < 0) {
      for (var s = from; s <= to; s++) if (this._match(buf, s)) { out.push(base + s); if (out.length >= limit) return; }
      return;
    }
    var c = this.cands;
    if (c.length === 1) {
      var i = buf.indexOf(c[0], from + a);
      while (i !== -1) {
        var st = i - a;
        if (st > to) break;
        if (this._match(buf, st)) { out.push(base + st); if (out.length >= limit) return; }
        i = buf.indexOf(c[0], i + 1);
      }
      return;
    }
    var i1 = buf.indexOf(c[0], from + a), i2 = buf.indexOf(c[1], from + a);
    while (i1 !== -1 || i2 !== -1) {
      var x;
      if (i2 === -1 || (i1 !== -1 && i1 < i2)) { x = i1; i1 = buf.indexOf(c[0], i1 + 1); }
      else { x = i2; i2 = buf.indexOf(c[1], i2 + 1); }
      var s2 = x - a;
      if (s2 > to) break;
      if (this._match(buf, s2)) { out.push(base + s2); if (out.length >= limit) return; }
    }
  };
  Searcher.prototype.feed = function (chunk, off, out, limit) {
    limit = limit || Infinity;
    var n = this.n, c = this.carry;
    if (c.length) {
      var j = new Uint8Array(c.length + Math.min(n - 1, chunk.length));
      j.set(c, 0);
      j.set(chunk.subarray(0, j.length - c.length), c.length);
      this._scan(j, 0, Math.min(c.length - 1, j.length - n), this.base, out, limit);
      if (out.length >= limit) return;
    }
    this._scan(chunk, 0, chunk.length - n, off, out, limit);
    var keep = n - 1;
    if (keep <= 0) { this.carry = EMPTY; this.base = off + chunk.length; return; }
    if (chunk.length >= keep) { this.carry = chunk.slice(chunk.length - keep); this.base = off + chunk.length - keep; }
    else {
      var all = new Uint8Array(c.length + chunk.length);
      all.set(c, 0); all.set(chunk, c.length);
      this.carry = all.slice(Math.max(0, all.length - keep));
      this.base = off + chunk.length - this.carry.length;
    }
  };
  // Whole-buffer convenience (tests, small selections).
  function findAll(buf, pat, limit) {
    var s = new Searcher(pat), out = [];
    s.feed(buf, 0, out, limit || Infinity);
    return out;
  }
  // Index of the first value > x (sorted numeric array / typed array), for next / prev and highlights.
  function upperBound(arr, n, x) {
    var lo = 0, hi = n;
    while (lo < hi) { var m = (lo + hi) >>> 1; if (arr[m] <= x) lo = m + 1; else hi = m; }
    return lo;
  }
  function lowerBound(arr, n, x) {
    var lo = 0, hi = n;
    while (lo < hi) { var m = (lo + hi) >>> 1; if (arr[m] < x) lo = m + 1; else hi = m; }
    return lo;
  }

  // =========================================================================
  // Data inspector: decodings of the bytes at the cursor
  // =========================================================================
  function charLabel(cp) {
    if (cp === 0x20) return '“ ” space';
    if (cp < 0x20) return String.fromCharCode(0x2400 + cp) + ' control';
    if (cp === 0x7f) return '␡ delete';
    if (cp >= 0x80 && cp < 0xa0) return 'C1 control';
    if (cp >= 0xd800 && cp < 0xe000) return 'surrogate';
    return '“' + String.fromCodePoint(cp) + '”';
  }
  function guid(b, o, le) {
    var s = hexN(rd(b, o, 4, le), 8) + '-' + hexN(rd(b, o + 4, 2, le), 4) + '-' + hexN(rd(b, o + 6, 2, le), 4) + '-' + HEX2[b[o + 8]] + HEX2[b[o + 9]] + '-';
    for (var k = 10; k < 16; k++) s += HEX2[b[o + k]];
    return s.toLowerCase();
  }
  // b: bytes from the cursor (up to 16); le: little-endian. Returns rows
  // { id, label, a (main value), b (second value), n (bytes it covers) }; '—' when there aren't enough bytes.
  function inspect(b, le) {
    var n = b.length, rows = [], dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    function add(id, label, need, fn) {
      var r = { id: id, label: label, n: need, a: '—', b: '' };
      if (n >= need) {
        try { var v = fn(); r.a = v[0]; r.b = v[1] || ''; if (v[2]) r.n = v[2]; } catch (e) { r.a = '—'; }
      }
      rows.push(r);
    }
    add('i8', '8-bit', 1, function () { var u = b[0]; return [String(u > 127 ? u - 256 : u), String(u)]; });
    add('i16', '16-bit', 2, function () { var u = rd(b, 0, 2, le); return [String(u > 32767 ? u - 65536 : u), String(u)]; });
    add('i32', '32-bit', 4, function () { var u = rd(b, 0, 4, le); return [String(u > 2147483647 ? u - 4294967296 : u), String(u)]; });
    add('i64', '64-bit', 8, function () { var q = q64(b, 0, le); return [i64ToDec(q.hi, q.lo), u64ToDec(q.hi, q.lo)]; });
    add('f16', 'Float16', 2, function () { return [fmtFloat(f16(rd(b, 0, 2, le)), 16)]; });
    add('f32', 'Float32', 4, function () { return [fmtFloat(dv.getFloat32(0, le), 32)]; });
    add('f64', 'Float64', 8, function () { return [fmtFloat(dv.getFloat64(0, le), 64)]; });
    add('bin', 'Binary', 1, function () { var s = ('0000000' + b[0].toString(2)).slice(-8); return [s.slice(0, 4) + ' ' + s.slice(4), 'oct ' + b[0].toString(8)]; });
    add('utf8', 'UTF-8', 1, function () {
      var s = utf8Seq(function (i) { return i < n ? b[i] : -1; }, 0);
      if (!s) return [(b[0] & 0xc0) === 0x80 ? 'continuation byte' : 'invalid'];
      return [charLabel(s.cp), 'U+' + hexN(s.cp, 4) + ' · ' + s.len + ' B', s.len];
    });
    add('utf16', 'UTF-16', 2, function () {
      var u = rd(b, 0, 2, le);
      if (u >= 0xd800 && u < 0xdc00 && n >= 4) {
        var u2 = rd(b, 2, 2, le);
        if (u2 >= 0xdc00 && u2 < 0xe000) { var cp = 0x10000 + ((u - 0xd800) << 10) + (u2 - 0xdc00); return [charLabel(cp), 'U+' + hexN(cp, 4) + ' · pair', 4]; }
      }
      if (u >= 0xd800 && u < 0xe000) return ['lone surrogate', 'U+' + hexN(u, 4)];
      return [charLabel(u), 'U+' + hexN(u, 4)];
    });
    add('unix', 'Unix time (s)', 4, function () { var u = rd(b, 0, 4, le); return [fmtDate((u > 2147483647 ? u - 4294967296 : u) * 1000), 'int32']; });
    add('unixms', 'Unix time (ms)', 8, function () { var q = q64(b, 0, le); return [fmtDate(i64ToNum(q.hi, q.lo), true), 'int64']; });
    add('filetime', 'FILETIME', 8, function () { var q = q64(b, 0, le); return [fmtDate((q.hi * 4294967296 + q.lo) / 1e4 - 11644473600000, true), '100 ns since 1601']; });
    add('dos', 'DOS date/time', 4, function () { return [dosDate(rd(b, 2, 2, le), rd(b, 0, 2, le)), 'time, date']; });
    add('uleb', 'ULEB128', 1, function () { var r = uleb(b, 0); return r ? [u64ToDec(r.hi, r.lo), r.len + ' B', r.len] : ['incomplete', '']; });
    add('sleb', 'SLEB128', 1, function () { var r = sleb(b, 0); return r ? [i64ToDec(r.hi, r.lo), r.len + ' B', r.len] : ['incomplete', '']; });
    add('guid', 'GUID', 16, function () { return [guid(b, 0, le), le ? 'Windows layout' : 'RFC 4122 layout']; });
    return rows;
  }

  // =========================================================================
  // Hashes (incremental). Hex digests are lowercase.
  // =========================================================================
  var CRC_T = (function () {
    var t = new Int32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
    return t;
  })();
  // crc32(bytes, previous) — chain calls to hash a stream.
  function crc32(b, prev) {
    var c = ~(prev || 0), T = CRC_T;
    for (var i = 0, n = b.length; i < n; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  function adler32(b, prev) {
    var a = prev == null ? 1 : prev & 0xffff, s = prev == null ? 0 : prev >>> 16;
    for (var i = 0; i < b.length; i++) { a = (a + b[i]) % 65521; s = (s + a) % 65521; }
    return ((s << 16) | a) >>> 0;
  }
  function MDBase(be) { this.buf = new Uint8Array(64); this.bl = 0; this.total = 0; this.be = be; }
  MDBase.prototype.update = function (d) {
    var i = 0, n = d.length;
    this.total += n;
    if (this.bl) {
      var t = Math.min(64 - this.bl, n);
      this.buf.set(d.subarray(0, t), this.bl); this.bl += t; i = t;
      if (this.bl === 64) { this._block(this.buf, 0); this.bl = 0; }
    }
    for (; i + 64 <= n; i += 64) this._block(d, i);
    if (i < n) { this.buf.set(d.subarray(i), 0); this.bl = n - i; }
    return this;
  };
  MDBase.prototype._final = function () {
    var tot = this.total, hi = Math.floor(tot / 536870912) >>> 0, lo = ((tot % 536870912) * 8) >>> 0;
    var pad = new Uint8Array((this.bl < 56 ? 56 : 120) - this.bl + 8);
    pad[0] = 0x80;
    var p = pad.length - 8;
    if (this.be) { w32be(pad, p, hi); w32be(pad, p + 4, lo); } else { w32le(pad, p, lo); w32le(pad, p + 4, hi); }
    this.update(pad);
    this.total = tot;
  };
  MDBase.prototype._words = function (le) {
    var s = '';
    for (var i = 0; i < this.h.length; i++) {
      var v = this.h[i];
      s += le ? HEX2[v & 255] + HEX2[v >>> 8 & 255] + HEX2[v >>> 16 & 255] + HEX2[v >>> 24 & 255] : HEX2[v >>> 24 & 255] + HEX2[v >>> 16 & 255] + HEX2[v >>> 8 & 255] + HEX2[v & 255];
    }
    return s.toLowerCase();
  };

  var MD5_K = new Int32Array(64), MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (var mk = 0; mk < 64; mk++) MD5_K[mk] = Math.floor(Math.abs(Math.sin(mk + 1)) * 4294967296) | 0;
  function MD5() { MDBase.call(this, false); this.h = new Int32Array([0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476]); this.w = new Int32Array(16); }
  MD5.prototype = Object.create(MDBase.prototype);
  MD5.prototype._block = function (p, o) {
    var w = this.w, h = this.h, K = MD5_K;
    for (var i = 0; i < 16; i++, o += 4) w[i] = p[o] | p[o + 1] << 8 | p[o + 2] << 16 | p[o + 3] << 24;
    var a = h[0], b = h[1], c = h[2], d = h[3];
    for (var j = 0; j < 64; j++) {
      var f, g, r = j >> 4;
      if (r === 0) { f = (b & c) | (~b & d); g = j; }
      else if (r === 1) { f = (d & b) | (~d & c); g = (5 * j + 1) & 15; }
      else if (r === 2) { f = b ^ c ^ d; g = (3 * j + 5) & 15; }
      else { f = c ^ (b | ~d); g = (7 * j) & 15; }
      var s = MD5_S[(r << 2) | (j & 3)], x = (a + f + K[j] + w[g]) | 0, t = d;
      d = c; c = b; b = (b + ((x << s) | (x >>> (32 - s)))) | 0; a = t;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
  };
  MD5.prototype.hex = function () { this._final(); return this._words(true); };

  function SHA1() { MDBase.call(this, true); this.h = new Int32Array([0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476, 0xc3d2e1f0 | 0]); this.w = new Int32Array(80); }
  SHA1.prototype = Object.create(MDBase.prototype);
  SHA1.prototype._block = function (p, o) {
    var w = this.w, h = this.h, t;
    for (var i = 0; i < 16; i++, o += 4) w[i] = p[o] << 24 | p[o + 1] << 16 | p[o + 2] << 8 | p[o + 3];
    for (i = 16; i < 80; i++) { t = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = t << 1 | t >>> 31; }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (i = 0; i < 80; i++) {
      var f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc | 0; }
      else { f = b ^ c ^ d; k = 0xca62c1d6 | 0; }
      t = ((a << 5 | a >>> 27) + f + e + k + w[i]) | 0;
      e = d; d = c; c = b << 30 | b >>> 2; b = a; a = t;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0;
  };
  SHA1.prototype.hex = function () { this._final(); return this._words(false); };

  var SHA256_K = new Int32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  function SHA256() {
    MDBase.call(this, true);
    this.h = new Int32Array([0x6a09e667, 0xbb67ae85 | 0, 0x3c6ef372, 0xa54ff53a | 0, 0x510e527f, 0x9b05688c | 0, 0x1f83d9ab, 0x5be0cd19]);
    this.w = new Int32Array(64);
  }
  SHA256.prototype = Object.create(MDBase.prototype);
  SHA256.prototype._block = function (p, o) {
    var w = this.w, h = this.h, K = SHA256_K, i, x, y;
    for (i = 0; i < 16; i++, o += 4) w[i] = p[o] << 24 | p[o + 1] << 16 | p[o + 2] << 8 | p[o + 3];
    for (i = 16; i < 64; i++) {
      x = w[i - 15]; y = w[i - 2];
      var s0 = (x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3);
      var s1 = (y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (i = 0; i < 64; i++) {
      var S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
      var ch = (e & f) ^ (~e & g);
      var t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
      var S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
      var mj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + mj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  };
  SHA256.prototype.hex = function () { this._final(); return this._words(false); };
  function hashBytes(b) {
    return { crc32: hexN(crc32(b), 8).toLowerCase(), md5: new MD5().update(b).hex(), sha1: new SHA1().update(b).hex(), sha256: new SHA256().update(b).hex() };
  }

  // =========================================================================
  // Analysis: Shannon entropy per block (bits per byte, 0-8) and a byte histogram
  // =========================================================================
  function entropy(counts, total) {
    if (!total) return 0;
    var h = 0;
    for (var i = 0; i < 256; i++) { var c = counts[i]; if (c) { var p = c / total; h -= p * Math.log2(p); } }
    return h;
  }
  // Block size: a power of two >= 256, giving at most `target` blocks.
  function pickBlock(size, target) {
    var B = 256;
    target = target || 1024;
    while (size / B > target) B *= 2;
    return B;
  }
  function histStats(hist) {
    var total = 0, uniq = 0, top = 0, cls = [0, 0, 0, 0, 0];
    for (var i = 0; i < 256; i++) { var c = hist[i]; total += c; if (c) uniq++; if (c > hist[top]) top = i; cls[CLS[i]] += c; }
    return { total: total, unique: uniq, top: top, topCount: hist[top] || 0, classes: cls, entropy: entropy(hist, total) };
  }

  // =========================================================================
  // Compare: differing ranges [start, end) of two files
  // =========================================================================
  function DiffAcc(limit) { this.limit = limit || 100000; this.ranges = []; this.open = -1; this.count = 0; this.bytes = 0; this.capped = false; }
  DiffAcc.prototype._push = function (s, e) {
    this.count++;
    if (this.ranges.length < this.limit * 2) this.ranges.push(s, e); else this.capped = true;
  };
  DiffAcc.prototype.feed = function (a, b, off) {
    var n = Math.min(a.length, b.length), open = this.open, bytes = this.bytes;
    for (var i = 0; i < n; i++) {
      if (a[i] !== b[i]) { if (open < 0) open = off + i; bytes++; }
      else if (open >= 0) { this._push(open, off + i); open = -1; }
    }
    this.open = open; this.bytes = bytes;
  };
  DiffAcc.prototype.finish = function (sa, sb) {
    var n = Math.min(sa, sb);
    if (this.open >= 0) this._push(this.open, n);
    this.open = -1;
    var tail = sa !== sb ? { start: n, end: Math.max(sa, sb), longer: sa > sb ? 'a' : 'b' } : null;
    return {
      ranges: Float64Array.from(this.ranges), count: this.count, bytes: this.bytes, capped: this.capped,
      tail: tail, sizeA: sa, sizeB: sb, same: !this.count && sa === sb,
    };
  };

  // =========================================================================
  // Copy formats
  // =========================================================================
  function toHex(b, sep) {
    var out = new Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = HEX2[b[i]];
    return out.join(sep == null ? ' ' : sep);
  }
  function toCArray(b, name) {
    var lines = [], row = [];
    for (var i = 0; i < b.length; i++) {
      row.push('0x' + HEX2[b[i]].toLowerCase());
      if (row.length === 12 || i === b.length - 1) { lines.push('  ' + row.join(', ') + (i === b.length - 1 ? '' : ',')); row = []; }
    }
    return 'unsigned char ' + (name || 'data') + '[' + b.length + '] = {\n' + lines.join('\n') + (lines.length ? '\n' : '') + '};';
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function toBase64(b) {
    var out = [], i = 0, n = b.length;
    for (; i + 2 < n; i += 3) {
      var v = b[i] << 16 | b[i + 1] << 8 | b[i + 2];
      out.push(B64[v >> 18] + B64[v >> 12 & 63] + B64[v >> 6 & 63] + B64[v & 63]);
    }
    if (n - i === 1) { var x = b[i] << 16; out.push(B64[x >> 18] + B64[x >> 12 & 63] + '=='); }
    else if (n - i === 2) { var y = b[i] << 16 | b[i + 1] << 8; out.push(B64[y >> 18] + B64[y >> 12 & 63] + B64[y >> 6 & 63] + '='); }
    return out.join('');
  }
  function pyEsc(b, s, e) {
    var out = '';
    for (var i = s; i < e; i++) {
      var c = b[i];
      if (c === 0x5c) out += '\\\\';
      else if (c === 0x27) out += "\\'";
      else if (c === 0x0a) out += '\\n';
      else if (c === 0x0d) out += '\\r';
      else if (c === 0x09) out += '\\t';
      else if (c >= 0x20 && c < 0x7f) out += ASCII[c];
      else out += '\\x' + HEX2[c].toLowerCase();
    }
    return out;
  }
  function toPython(b) {
    if (b.length <= 64) return "b'" + pyEsc(b, 0, b.length) + "'";
    var parts = [];
    for (var i = 0; i < b.length; i += 32) parts.push("    b'" + pyEsc(b, i, Math.min(b.length, i + 32)) + "'");
    return '(\n' + parts.join('\n') + '\n)';
  }
  function formatBytes(b, fmt, name) {
    if (fmt === 'c') return toCArray(b, name);
    if (fmt === 'base64') return toBase64(b);
    if (fmt === 'python') return toPython(b);
    if (fmt === 'hexraw') return toHex(b, '');
    return toHex(b, ' ');
  }

  // =========================================================================
  // File type detection (magic numbers)
  // =========================================================================
  function at(h, off, sig) {
    if (typeof sig === 'string') {
      if (off + sig.length > h.length) return false;
      for (var i = 0; i < sig.length; i++) if (h[off + i] !== sig.charCodeAt(i)) return false;
      return true;
    }
    if (off + sig.length > h.length) return false;
    for (var j = 0; j < sig.length; j++) if (sig[j] !== null && h[off + j] !== sig[j]) return false;
    return true;
  }
  function find(h, sig, from, to) {
    var s = typeof sig === 'string' ? sig : null, end = Math.min(h.length, to == null ? h.length : to);
    var first = s ? s.charCodeAt(0) : sig[0], i = h.indexOf(first, from || 0);
    while (i !== -1 && i < end) { if (at(h, i, sig)) return i; i = h.indexOf(first, i + 1); }
    return -1;
  }
  function T(id, name, ext, mime, cat, parser, test) { return { id: id, name: name, ext: ext, mime: mime, cat: cat, parser: parser || '', test: test }; }
  function ftypBrand(h) { return at(h, 4, 'ftyp') ? latin1(h, 8, 4) : ''; }
  function peOffset(h) {
    if (!at(h, 0, 'MZ') || h.length < 64) return -1;
    var o = u32(h, 60, true);
    return o >= 64 && o + 24 <= h.length && at(h, o, [0x50, 0x45, 0, 0]) ? o : -1;
  }
  var TYPES = [
    T('png', 'PNG image', 'png', 'image/png', 'image', 'png', function (h) { return at(h, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); }),
    T('jpeg', 'JPEG image', 'jpg', 'image/jpeg', 'image', 'jpeg', function (h) { return at(h, 0, [0xff, 0xd8, 0xff]); }),
    T('gif', 'GIF image', 'gif', 'image/gif', 'image', 'gif', function (h) { return at(h, 0, 'GIF87a') || at(h, 0, 'GIF89a'); }),
    T('webp', 'WebP image', 'webp', 'image/webp', 'image', 'riff', function (h) { return at(h, 0, 'RIFF') && at(h, 8, 'WEBP'); }),
    T('bmp', 'BMP image', 'bmp', 'image/bmp', 'image', 'bmp', function (h) { return at(h, 0, 'BM') && h.length >= 18 && [12, 40, 52, 56, 64, 108, 124].indexOf(u32(h, 14, true)) >= 0; }),
    T('ico', 'Windows icon', 'ico', 'image/x-icon', 'image', '', function (h) { return at(h, 0, [0, 0, 1, 0]) && h.length >= 22 && u16(h, 4, true) > 0 && h[9] === 0 && u32(h, 18, true) >= 6; }),
    T('cur', 'Windows cursor', 'cur', 'image/x-icon', 'image', '', function (h) { return at(h, 0, [0, 0, 2, 0]) && h.length >= 22 && u16(h, 4, true) > 0 && h[9] === 0 && u32(h, 18, true) >= 6; }),
    T('tiff', 'TIFF image', 'tif', 'image/tiff', 'image', 'tiff', function (h) { return at(h, 0, [0x49, 0x49, 0x2a, 0]) || at(h, 0, [0x4d, 0x4d, 0, 0x2a]); }),
    T('psd', 'Photoshop document', 'psd', 'image/vnd.adobe.photoshop', 'image', '', function (h) { return at(h, 0, '8BPS'); }),
    T('icns', 'macOS icon', 'icns', 'image/icns', 'image', '', function (h) { return at(h, 0, 'icns'); }),
    T('pdf', 'PDF document', 'pdf', 'application/pdf', 'doc', 'pdf', function (h) { return find(h, '%PDF-', 0, 1024) >= 0; }),
    T('zip', 'ZIP archive', 'zip', 'application/zip', 'archive', 'zip', function (h) { return at(h, 0, [0x50, 0x4b, 3, 4]) || at(h, 0, [0x50, 0x4b, 5, 6]) || at(h, 0, [0x50, 0x4b, 7, 8]); }),
    T('gzip', 'gzip archive', 'gz', 'application/gzip', 'archive', 'gzip', function (h) { return at(h, 0, [0x1f, 0x8b, 8]); }),
    T('bz2', 'bzip2 archive', 'bz2', 'application/x-bzip2', 'archive', '', function (h) { return at(h, 0, 'BZh') && h[3] >= 0x31 && h[3] <= 0x39 && (at(h, 4, [0x31, 0x41, 0x59, 0x26, 0x53, 0x59]) || at(h, 4, [0x17, 0x72, 0x45, 0x38, 0x50, 0x90])); }),
    T('xz', 'XZ archive', 'xz', 'application/x-xz', 'archive', '', function (h) { return at(h, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0]); }),
    T('7z', '7-Zip archive', '7z', 'application/x-7z-compressed', 'archive', '', function (h) { return at(h, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]); }),
    T('rar', 'RAR archive', 'rar', 'application/vnd.rar', 'archive', '', function (h) { return at(h, 0, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0]) || at(h, 0, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 1, 0]); }),
    T('zst', 'Zstandard archive', 'zst', 'application/zstd', 'archive', '', function (h) { return at(h, 0, [0x28, 0xb5, 0x2f, 0xfd]); }),
    T('lz4', 'LZ4 archive', 'lz4', 'application/x-lz4', 'archive', '', function (h) { return at(h, 0, [0x04, 0x22, 0x4d, 0x18]); }),
    T('cab', 'Cabinet archive', 'cab', 'application/vnd.ms-cab-compressed', 'archive', '', function (h) { return at(h, 0, 'MSCF\0\0\0\0'); }),
    T('tar', 'TAR archive', 'tar', 'application/x-tar', 'archive', '', function (h) { return at(h, 257, 'ustar'); }),
    T('iso', 'ISO 9660 disc image', 'iso', 'application/x-iso9660-image', 'archive', '', function (h) { return at(h, 0x8001, 'CD001') || at(h, 0x8801, 'CD001') || at(h, 0x9001, 'CD001'); }),
    T('deb', 'Debian package', 'deb', 'application/vnd.debian.binary-package', 'archive', '', function (h) { return at(h, 0, '!<arch>\ndebian'); }),
    T('ar', 'ar archive', 'a', 'application/x-archive', 'archive', '', function (h) { return at(h, 0, '!<arch>\n'); }),
    T('rpm', 'RPM package', 'rpm', 'application/x-rpm', 'archive', '', function (h) { return at(h, 0, [0xed, 0xab, 0xee, 0xdb]); }),
    T('elf', 'ELF executable', 'elf', 'application/x-elf', 'exec', 'elf', function (h) { return at(h, 0, [0x7f, 0x45, 0x4c, 0x46]); }),
    T('pe', 'Windows executable', 'exe', 'application/vnd.microsoft.portable-executable', 'exec', 'pe', function (h) { return peOffset(h) >= 0; }),
    T('mz', 'DOS executable', 'exe', 'application/x-dosexec', 'exec', 'pe', function (h) { return at(h, 0, 'MZ') && h.length >= 64; }),
    T('macho', 'Mach-O executable', 'macho', 'application/x-mach-binary', 'exec', '', function (h) { return at(h, 0, [0xfe, 0xed, 0xfa, 0xce]) || at(h, 0, [0xfe, 0xed, 0xfa, 0xcf]) || at(h, 0, [0xce, 0xfa, 0xed, 0xfe]) || at(h, 0, [0xcf, 0xfa, 0xed, 0xfe]); }),
    T('machofat', 'Mach-O universal binary', 'macho', 'application/x-mach-binary', 'exec', '', function (h) { return at(h, 0, [0xca, 0xfe, 0xba, 0xbe]) && h.length >= 8 && u32(h, 4, false) > 0 && u32(h, 4, false) < 30; }),
    T('class', 'Java class', 'class', 'application/java-vm', 'exec', 'class', function (h) { return at(h, 0, [0xca, 0xfe, 0xba, 0xbe]) && h.length >= 8 && u16(h, 6, false) >= 45 && u16(h, 6, false) < 100; }),
    T('wasm', 'WebAssembly module', 'wasm', 'application/wasm', 'exec', 'wasm', function (h) { return at(h, 0, [0, 0x61, 0x73, 0x6d]); }),
    T('dex', 'Android DEX', 'dex', 'application/vnd.android.dex', 'exec', '', function (h) { return at(h, 0, 'dex\n'); }),
    T('sqlite', 'SQLite database', 'sqlite', 'application/vnd.sqlite3', 'db', 'sqlite', function (h) { return at(h, 0, 'SQLite format 3\0'); }),
    T('wav', 'WAV audio', 'wav', 'audio/wav', 'audio', 'riff', function (h) { return (at(h, 0, 'RIFF') || at(h, 0, 'RIFX')) && at(h, 8, 'WAVE'); }),
    T('avi', 'AVI video', 'avi', 'video/x-msvideo', 'video', 'riff', function (h) { return at(h, 0, 'RIFF') && at(h, 8, 'AVI '); }),
    T('riff', 'RIFF file', 'riff', 'application/octet-stream', 'data', 'riff', function (h) { return at(h, 0, 'RIFF') && h.length >= 12; }),
    T('flac', 'FLAC audio', 'flac', 'audio/flac', 'audio', 'flac', function (h) { return at(h, 0, 'fLaC'); }),
    T('mp3', 'MP3 audio', 'mp3', 'audio/mpeg', 'audio', 'id3', function (h) { return at(h, 0, 'ID3') || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0 && ((h[1] & 0x06) === 2 || (h[1] & 0x06) === 4) && (h[2] & 0xf0) !== 0xf0 && (h[2] & 0x0c) !== 0x0c); }),
    T('ogg', 'Ogg media', 'ogg', 'audio/ogg', 'audio', '', function (h) { return at(h, 0, 'OggS'); }),
    T('aiff', 'AIFF audio', 'aiff', 'audio/aiff', 'audio', '', function (h) { return at(h, 0, 'FORM') && (at(h, 8, 'AIFF') || at(h, 8, 'AIFC')); }),
    T('midi', 'MIDI', 'mid', 'audio/midi', 'audio', '', function (h) { return at(h, 0, 'MThd'); }),
    T('mp4', 'MP4 media', 'mp4', 'video/mp4', 'video', 'mp4', function (h) { return !!ftypBrand(h); }),
    T('mov', 'QuickTime movie', 'mov', 'video/quicktime', 'video', 'mp4', function (h) { return h.length >= 16 && ['moov', 'mdat', 'wide', 'free', 'skip', 'pnot'].indexOf(latin1(h, 4, 4)) >= 0 && u32(h, 0, false) >= 8; }),
    T('mkv', 'Matroska video', 'mkv', 'video/x-matroska', 'video', '', function (h) { return at(h, 0, [0x1a, 0x45, 0xdf, 0xa3]); }),
    T('flv', 'Flash video', 'flv', 'video/x-flv', 'video', '', function (h) { return at(h, 0, 'FLV\x01'); }),
    T('mpegts', 'MPEG transport stream', 'ts', 'video/mp2t', 'video', '', function (h) { return h.length > 376 && h[0] === 0x47 && h[188] === 0x47 && h[376] === 0x47; }),
    T('woff', 'WOFF font', 'woff', 'font/woff', 'font', '', function (h) { return at(h, 0, 'wOFF'); }),
    T('woff2', 'WOFF2 font', 'woff2', 'font/woff2', 'font', '', function (h) { return at(h, 0, 'wOF2'); }),
    T('otf', 'OpenType font', 'otf', 'font/otf', 'font', '', function (h) { return at(h, 0, 'OTTO'); }),
    T('ttc', 'TrueType collection', 'ttc', 'font/collection', 'font', '', function (h) { return at(h, 0, 'ttcf'); }),
    T('ttf', 'TrueType font', 'ttf', 'font/ttf', 'font', '', function (h) { return (at(h, 0, [0, 1, 0, 0]) || at(h, 0, 'true')) && h.length >= 12 && u16(h, 4, false) > 0 && u16(h, 4, false) < 100; }),
    T('pcap', 'Packet capture', 'pcap', 'application/vnd.tcpdump.pcap', 'data', '', function (h) { return at(h, 0, [0xd4, 0xc3, 0xb2, 0xa1]) || at(h, 0, [0xa1, 0xb2, 0xc3, 0xd4]) || at(h, 0, [0x4d, 0x3c, 0xb2, 0xa1]); }),
    T('pcapng', 'Packet capture (pcapng)', 'pcapng', 'application/x-pcapng', 'data', '', function (h) { return at(h, 0, [0x0a, 0x0d, 0x0d, 0x0a]); }),
    T('ole', 'Legacy Office document', 'doc', 'application/x-ole-storage', 'doc', '', function (h) { return at(h, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); }),
    T('regf', 'Windows registry hive', 'dat', 'application/octet-stream', 'data', '', function (h) { return at(h, 0, 'regf'); }),
    T('lnk', 'Windows shortcut', 'lnk', 'application/x-ms-shortcut', 'data', '', function (h) { return at(h, 0, [0x4c, 0, 0, 0, 1, 0x14, 2, 0]); }),
    T('rtf', 'RTF document', 'rtf', 'application/rtf', 'doc', '', function (h) { return at(h, 0, '{\\rtf'); }),
    T('ps', 'PostScript', 'ps', 'application/postscript', 'doc', '', function (h) { return at(h, 0, '%!PS'); }),
  ];
  var TEXT_KINDS = [
    ['svg', 'SVG image', 'svg', 'image/svg+xml', 'image', /<svg[\s>]/i],
    ['html', 'HTML document', 'html', 'text/html', 'text', /^\s*(<!doctype html|<html[\s>])/i],
    ['xml', 'XML document', 'xml', 'application/xml', 'text', /^\s*<\?xml\s/],
    ['json', 'JSON', 'json', 'application/json', 'text', /^\s*[{[]\s*["{[\d\-tfn\]}]/],
    ['script', 'Script', 'sh', 'text/x-script', 'text', /^#!/],
  ];
  function typeInfo(t, extra) {
    var r = { id: t.id, name: t.name, ext: t.ext, mime: t.mime, cat: t.cat, parser: t.parser || '' };
    if (extra) for (var k in extra) r[k] = extra[k];
    return r;
  }
  function textGuess(h) {
    var n = Math.min(h.length, 8192);
    if (!n) return { id: 'empty', name: 'Empty file', ext: '', mime: '', cat: 'data', parser: '' };
    if (at(h, 0, [0xef, 0xbb, 0xbf])) return { id: 'text', name: 'Text (UTF-8, BOM)', ext: 'txt', mime: 'text/plain', cat: 'text', parser: '' };
    if (at(h, 0, [0xff, 0xfe]) || at(h, 0, [0xfe, 0xff])) return { id: 'text16', name: 'Text (UTF-16 ' + (h[0] === 0xff ? 'LE' : 'BE') + ')', ext: 'txt', mime: 'text/plain', cat: 'text', parser: '' };
    var bad = 0, high = 0, i = 0;
    while (i < n) {
      var b = h[i];
      if (b < 0x80) { if (b === 0 || (b < 0x20 && CLS[b] === 3 && b !== 0x1b)) bad++; i++; continue; }
      var s = utf8Seq(function (k) { return k < n ? h[k] : -1; }, i);
      if (!s) { if (i + 4 >= n) break; bad++; i++; continue; }
      high++; i += s.len;
    }
    if (bad <= n * 0.01) {
      var str = latin1(h, 0, Math.min(n, 1024));
      for (var k = 0; k < TEXT_KINDS.length; k++) {
        var tk = TEXT_KINDS[k];
        if (tk[5].test(str)) return { id: tk[0], name: tk[1], ext: tk[2], mime: tk[3], cat: tk[4], parser: '' };
      }
      return { id: 'text', name: high ? 'Text (UTF-8)' : 'Text (ASCII)', ext: 'txt', mime: 'text/plain', cat: 'text', parser: '' };
    }
    return { id: 'bin', name: 'Binary data', ext: 'bin', mime: 'application/octet-stream', cat: 'data', parser: '' };
  }
  var BRANDS = {
    'M4A ': ['m4a', 'M4A audio', 'audio/mp4', 'audio'], 'M4B ': ['m4b', 'M4B audiobook', 'audio/mp4', 'audio'],
    'qt  ': ['mov', 'QuickTime movie', 'video/quicktime', 'video'],
    heic: ['heic', 'HEIC image', 'image/heic', 'image'], heix: ['heic', 'HEIC image', 'image/heic', 'image'], mif1: ['heif', 'HEIF image', 'image/heif', 'image'], msf1: ['heif', 'HEIF image sequence', 'image/heif-sequence', 'image'],
    avif: ['avif', 'AVIF image', 'image/avif', 'image'], avis: ['avif', 'AVIF image sequence', 'image/avif', 'image'],
    'crx ': ['cr3', 'Canon raw image', 'image/x-canon-cr3', 'image'],
  };
  // Sync detection from the first bytes (64 KB is plenty). `names`: ZIP entry names when known.
  function detect(h, size, names) {
    h = toU8(h);
    for (var k = 0; k < TYPES.length; k++) {
      var t = TYPES[k];
      var ok = false;
      try { ok = t.test(h, size); } catch (e) { ok = false; }
      if (!ok) continue;
      if (t.id === 'pe') {
        var po = peOffset(h), dll = !!(u16(h, po + 22, true) & 0x2000);
        return typeInfo(t, dll ? { name: 'Windows DLL', ext: 'dll' } : null);
      }
      if (t.id === 'mp4') {
        var br = ftypBrand(h), bi = BRANDS[br];
        if (bi) return typeInfo(t, { name: bi[1], ext: bi[0], mime: bi[2], cat: bi[3], brand: br });
        if (/^3g/.test(br)) return typeInfo(t, { name: '3GP video', ext: '3gp', mime: 'video/3gpp', brand: br });
        return typeInfo(t, { brand: br });
      }
      if (t.id === 'mkv') {
        var webm = find(h, 'webm', 0, 64) >= 0;
        return typeInfo(t, webm ? { name: 'WebM video', ext: 'webm', mime: 'video/webm' } : null);
      }
      if (t.id === 'ogg') {
        var oi = at(h, 28, 'OpusHead') ? 'Opus' : at(h, 28, '\x01vorbis') ? 'Vorbis' : at(h, 28, '\x80theora') ? 'Theora' : at(h, 28, '\x7fFLAC') ? 'FLAC' : '';
        return typeInfo(t, oi ? { name: 'Ogg ' + oi + (oi === 'Theora' ? ' video' : ' audio'), cat: oi === 'Theora' ? 'video' : 'audio' } : null);
      }
      if (t.id === 'zip') return zipFlavor(typeInfo(t), h, names);
      return typeInfo(t);
    }
    return textGuess(h);
  }
  function zipFlavor(t, h, names) {
    var list = (names || []).slice();
    // names from local headers in the head, too
    var o = 0, guard = 0;
    while (guard++ < 200 && at(h, o, [0x50, 0x4b, 3, 4]) && o + 30 <= h.length) {
      var nl = u16(h, o + 26, true), xl = u16(h, o + 28, true), cs = u32(h, o + 18, true);
      if (o + 30 + nl > h.length) break;
      list.push(utf8s(h.subarray(o + 30, o + 30 + nl)));
      if (u16(h, o + 6, true) & 8) break;
      o += 30 + nl + xl + cs;
    }
    function has(re) { for (var i = 0; i < list.length; i++) if (re.test(list[i])) return true; return false; }
    function set(name, ext, mime, cat) { t.name = name; t.ext = ext; t.mime = mime; if (cat) t.cat = cat; return t; }
    var mt = find(h, 'mimetype', 0, 64) >= 0 ? latin1(h, 38, 80) : '';
    if (/^application\/epub\+zip/.test(mt)) return set('EPUB book', 'epub', 'application/epub+zip', 'doc');
    if (/opendocument\.text/.test(mt)) return set('OpenDocument text', 'odt', 'application/vnd.oasis.opendocument.text', 'doc');
    if (/opendocument\.spreadsheet/.test(mt)) return set('OpenDocument spreadsheet', 'ods', 'application/vnd.oasis.opendocument.spreadsheet', 'doc');
    if (/opendocument\.presentation/.test(mt)) return set('OpenDocument presentation', 'odp', 'application/vnd.oasis.opendocument.presentation', 'doc');
    if (has(/^\[Content_Types\]\.xml$/)) {
      if (has(/^word\//)) return set('Word document (DOCX)', 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'doc');
      if (has(/^xl\//)) return set('Excel workbook (XLSX)', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'doc');
      if (has(/^ppt\//)) return set('PowerPoint deck (PPTX)', 'pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'doc');
      if (has(/^AppxManifest\.xml$/)) return set('Windows app package', 'msix', 'application/msix', 'archive');
      return set('Office Open XML package', 'zip', 'application/zip', 'doc');
    }
    if (has(/^AndroidManifest\.xml$/) && has(/^classes\d*\.dex$/)) return set('Android app (APK)', 'apk', 'application/vnd.android.package-archive', 'exec');
    if (has(/^META-INF\/MANIFEST\.MF$/) || has(/\.class$/)) return set('Java archive (JAR)', 'jar', 'application/java-archive', 'exec');
    if (has(/^extension\.vsixmanifest$/)) return set('VSIX extension', 'vsix', 'application/vsix', 'archive');
    return t;
  }
  // Async: head bytes, then ZIP entry names from the central directory when it's a ZIP.
  async function detectFile(src) {
    var S = source(src), head = toU8(await S.read(0, Math.min(S.size, 65536)));
    var t = detect(head, S.size);
    if (t.id === 'zip') {
      var names = [];
      try { names = await zipNames(S, 3000); } catch (e) { names = []; }
      t = detect(head, S.size, names);
    }
    return t;
  }
  async function findEOCD(read, size) {
    var n = Math.min(size, 65557), start = size - n, tail = toU8(await read(start, size));
    for (var i = tail.length - 22; i >= 0; i--) {
      if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 5 && tail[i + 3] === 6) {
        var cl = u16(tail, i + 20, true);
        if (i + 22 + cl <= tail.length) return { off: start + i, b: tail.subarray(i, Math.min(tail.length, i + 22 + cl)), tail: tail, tailStart: start };
      }
    }
    return null;
  }
  async function zipNames(S, max) {
    var e = await findEOCD(function (s, en) { return S.read(s, en); }, S.size);
    if (!e) return [];
    var cdOff = u32(e.b, 16, true), cdSize = u32(e.b, 12, true), out = [];
    if (cdOff >= S.size || cdSize > 8 << 20) return out;
    var cd = toU8(await S.read(cdOff, Math.min(S.size, cdOff + cdSize))), o = 0;
    while (o + 46 <= cd.length && out.length < max && at(cd, o, [0x50, 0x4b, 1, 2])) {
      var nl = u16(cd, o + 28, true), xl = u16(cd, o + 30, true), cl = u16(cd, o + 32, true);
      out.push(utf8s(cd.subarray(o + 46, Math.min(cd.length, o + 46 + nl))));
      o += 46 + nl + xl + cl;
    }
    return out;
  }

  // =========================================================================
  // Structure parsers. Each takes a context `c` and returns a one-line summary.
  // Nodes: { name, off, len, val, kind ('group' | 'warn' | ''), kids }.
  // =========================================================================
  function Trunc(what, off) { this.message = (what || 'Data') + ' runs past the end of the file'; this.off = off; }
  function Limit(msg) { this.message = msg; }
  function PCtx(src, o) {
    o = o || {};
    this.cache = new PageCache(src, { pageSize: 65536, maxPages: 48, parallel: 2 });
    this.size = this.cache.size;
    this.roots = []; this.count = 0; this.max = o.maxNodes || 20000;
    this.t0 = now(); this.ty = this.t0; this.budget = o.timeLimit || 15000;
    this.crcBudget = 64 << 20;
  }
  PCtx.prototype.add = function (parent, name, off, len, val, kind) {
    if (++this.count > this.max) throw new Limit('Stopped after ' + fmtInt(this.max) + ' fields');
    var n = { name: String(name), off: off, len: Math.max(0, len || 0), val: val == null ? '' : String(val) };
    if (kind) n.kind = kind;
    if (parent) (parent.kids || (parent.kids = [])).push(n); else this.roots.push(n);
    return n;
  };
  PCtx.prototype.read = function (off, len) {
    if (!(off >= 0) || off >= this.size || !(len > 0)) return Promise.resolve(EMPTY);
    return this.cache.read(off, Math.min(len, this.size - off));
  };
  PCtx.prototype.need = function (off, len, what) {
    return this.read(off, len).then(function (b) { if (b.length < len) throw new Trunc(what, off); return b; });
  };
  PCtx.prototype.tick = function () {
    var t = now();
    if (t - this.t0 > this.budget) throw new Limit('Stopped: the file took too long to parse');
    if (t - this.ty > 12) { this.ty = t; return yieldNow(); }
    return null;
  };
  function fields(c, parent, base) {
    return function (name, rel, len, val, kind) { return c.add(parent, name, base + rel, len, val, kind); };
  }
  function flagList(v, table) {
    var out = [];
    for (var k in table) if (v & +k) out.push(table[k]);
    return out.join(', ');
  }
  async function crcRange(c, off, len, crc) {
    if (len > c.crcBudget) return null;
    c.crcBudget -= len;
    for (var p = off, e = off + len; p < e;) {
      var n = Math.min(e - p, 1 << 20), b = await c.read(p, n);
      if (b.length < n) return null;
      crc = crc32(b, crc); p += n;
      await c.tick();
    }
    return crc;
  }

  // ---- PNG ----
  var PNG_COLOR = { 0: 'grayscale', 2: 'RGB', 3: 'indexed', 4: 'grayscale + alpha', 6: 'RGBA' };
  var PNG_DESC = {
    IHDR: 'Image header', PLTE: 'Palette', IDAT: 'Image data', IEND: 'Image end', tEXt: 'Text', zTXt: 'Compressed text',
    iTXt: 'International text', pHYs: 'Pixel size', gAMA: 'Gamma', cHRM: 'Chromaticities', sRGB: 'sRGB', iCCP: 'ICC profile',
    bKGD: 'Background', tRNS: 'Transparency', tIME: 'Last modified', sBIT: 'Significant bits', hIST: 'Histogram',
    sPLT: 'Suggested palette', eXIf: 'Exif', acTL: 'Animation control', fcTL: 'Frame control', fdAT: 'Frame data',
    cICP: 'Color space', iDOT: 'Decoding hint',
  };
  async function pPNG(c) {
    var sig = await c.need(0, 8, 'Signature'), good = at(sig, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    c.add(null, 'Signature', 0, 8, hexBytes(sig) + (good ? '' : ' — not a PNG signature'), good ? '' : 'warn');
    var off = 8, n = 0, ended = false, sum = '', bad = 0, frames = 0;
    while (off < c.size) {
      await c.tick();
      if (off + 12 > c.size) { c.add(null, 'Leftover bytes', off, c.size - off, fmtSize(c.size - off) + ', too short for a chunk', 'warn'); break; }
      var h = await c.need(off, 8, 'Chunk header'), len = u32(h, 0), type = str4(h, 4), room = c.size - off - 12;
      var node = c.add(null, type, off, len > room ? c.size - off : len + 12, '', 'group');
      c.add(node, 'Length', off, 4, fmtInt(len) + ' bytes');
      c.add(node, 'Type', off + 4, 4, type + ' — ' + (h[4] & 32 ? 'ancillary' : 'critical') + ', ' + (h[5] & 32 ? 'private' : 'public') + (h[7] & 32 ? ', safe to copy' : ''));
      if (len > room) {
        node.kind = 'warn'; node.val = 'Length ' + fmtInt(len) + ' runs past the end';
        c.add(node, 'Data (cut off)', off + 8, Math.max(0, c.size - off - 8), '', 'warn');
        break;
      }
      var dn = c.add(node, 'Data', off + 8, len, fmtSize(len)), F = fields(c, dn, off + 8), val = PNG_DESC[type] || '';
      var data = len <= 65536 && type !== 'IDAT' && type !== 'fdAT' ? await c.need(off + 8, len, type) : null;
      if (type === 'IHDR' && data && len >= 13) {
        var w = u32(data, 0), hh = u32(data, 4), bd = data[8], ct = data[9];
        F('Width', 0, 4, fmtInt(w) + ' px'); F('Height', 4, 4, fmtInt(hh) + ' px'); F('Bit depth', 8, 1, bd);
        F('Color type', 9, 1, ct + ' — ' + (PNG_COLOR[ct] || 'invalid')); F('Compression', 10, 1, data[10] ? data[10] + ' — unknown' : '0 — deflate');
        F('Filter method', 11, 1, data[11]); F('Interlace', 12, 1, data[12] ? '1 — Adam7' : '0 — none');
        val = fmtInt(w) + ' × ' + fmtInt(hh) + ', ' + bd + '-bit ' + (PNG_COLOR[ct] || '?');
        sum = fmtInt(w) + ' × ' + fmtInt(hh) + ' · ' + bd + '-bit ' + (PNG_COLOR[ct] || '?') + (data[12] ? ' · interlaced' : '');
      } else if (type === 'PLTE') val = plural(Math.floor(len / 3), 'color');
      else if ((type === 'tEXt' || type === 'zTXt' || type === 'iTXt') && data) {
        var z = data.indexOf(0);
        if (z > 0) {
          var kw = latin1(data, 0, z);
          F('Keyword', 0, z, kw);
          if (type === 'tEXt') { var tx = latin1(data, z + 1, len - z - 1); F('Text', z + 1, len - z - 1, clean(tx, 300)); val = kw + ': ' + clean(tx, 80); }
          else val = kw + (type === 'zTXt' ? ' (compressed)' : '');
        }
      } else if (type === 'pHYs' && data && len >= 9) {
        var px = u32(data, 0), py = u32(data, 4);
        F('Pixels per unit, X', 0, 4, fmtInt(px)); F('Pixels per unit, Y', 4, 4, fmtInt(py)); F('Unit', 8, 1, data[8] === 1 ? '1 — meter' : '0 — unknown');
        val = data[8] === 1 ? Math.round(px * 0.0254) + ' × ' + Math.round(py * 0.0254) + ' dpi' : px + ' : ' + py;
      } else if (type === 'gAMA' && data && len >= 4) val = 'γ ' + (u32(data, 0) / 100000);
      else if (type === 'tIME' && data && len >= 7) val = u16(data, 0) + '-' + p2(data[2]) + '-' + p2(data[3]) + ' ' + p2(data[4]) + ':' + p2(data[5]) + ':' + p2(data[6]);
      else if (type === 'sRGB' && data && len >= 1) val = ['perceptual', 'relative colorimetric', 'saturation', 'absolute colorimetric'][data[0]] || 'intent ' + data[0];
      else if (type === 'acTL' && data && len >= 8) { val = plural(u32(data, 0), 'frame') + ', ' + (u32(data, 4) ? 'plays ' + u32(data, 4) + '×' : 'loops'); F('Frames', 0, 4, u32(data, 0)); F('Plays', 4, 4, u32(data, 4) || '0 — forever'); }
      else if (type === 'fcTL') { frames++; }
      else if (type === 'IDAT' || type === 'fdAT') val = fmtSize(len) + ' compressed';
      var co = off + 8 + len, cb = await c.need(co, 4, 'CRC'), stored = u32(cb, 0);
      var crc = await crcRange(c, off + 8, len, crc32(h.subarray(4, 8)));
      var okCrc = crc === null ? null : crc === stored;
      c.add(node, 'CRC-32', co, 4, hexN(stored, 8) + (okCrc === null ? ' (not checked)' : okCrc ? ' ✓' : ' ✗ computed ' + hexN(crc, 8)), okCrc === false ? 'warn' : '');
      if (okCrc === false) { bad++; node.kind = 'warn'; val += (val ? ' · ' : '') + 'bad CRC'; }
      node.val = val;
      n++;
      off += 12 + len;
      if (type === 'IEND') { ended = true; break; }
    }
    if (ended && off < c.size) c.add(null, 'After IEND', off, c.size - off, fmtSize(c.size - off) + ' of extra data', 'warn');
    else if (!ended) c.add(null, 'No IEND', c.size, 0, 'The file ends without an IEND chunk', 'warn');
    return (sum || 'PNG') + ' · ' + plural(n, 'chunk') + (frames ? ' · animated' : '') + (bad ? ' · ' + plural(bad, 'bad CRC') : '');
  }

  // ---- TIFF / EXIF IFDs ----
  var TIFF_TAGS = {
    0x0100: 'ImageWidth', 0x0101: 'ImageLength', 0x0102: 'BitsPerSample', 0x0103: 'Compression', 0x0106: 'PhotometricInterpretation',
    0x010e: 'ImageDescription', 0x010f: 'Make', 0x0110: 'Model', 0x0111: 'StripOffsets', 0x0112: 'Orientation', 0x0115: 'SamplesPerPixel',
    0x0116: 'RowsPerStrip', 0x0117: 'StripByteCounts', 0x011a: 'XResolution', 0x011b: 'YResolution', 0x011c: 'PlanarConfiguration',
    0x0128: 'ResolutionUnit', 0x0131: 'Software', 0x0132: 'DateTime', 0x013b: 'Artist', 0x013e: 'WhitePoint', 0x0142: 'TileWidth', 0x0143: 'TileLength',
    0x0201: 'JPEGInterchangeFormat', 0x0202: 'JPEGInterchangeFormatLength', 0x0213: 'YCbCrPositioning', 0x8298: 'Copyright',
    0x8769: 'Exif IFD', 0x8825: 'GPS IFD', 0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISOSpeedRatings',
    0x9000: 'ExifVersion', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal',
    0x9101: 'ComponentsConfiguration', 0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue', 0x9203: 'BrightnessValue', 0x9204: 'ExposureBiasValue',
    0x9205: 'MaxApertureValue', 0x9207: 'MeteringMode', 0x9208: 'LightSource', 0x9209: 'Flash', 0x920a: 'FocalLength', 0x927c: 'MakerNote',
    0x9286: 'UserComment', 0x9290: 'SubSecTime', 0x9291: 'SubSecTimeOriginal', 0xa000: 'FlashpixVersion', 0xa001: 'ColorSpace',
    0xa002: 'PixelXDimension', 0xa003: 'PixelYDimension', 0xa005: 'Interop IFD', 0xa402: 'ExposureMode', 0xa403: 'WhiteBalance',
    0xa405: 'FocalLengthIn35mmFilm', 0xa406: 'SceneCaptureType', 0xa420: 'ImageUniqueID', 0xa433: 'LensMake', 0xa434: 'LensModel',
  };
  var GPS_TAGS = { 0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude', 5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 12: 'GPSSpeedRef', 13: 'GPSSpeed', 16: 'GPSImgDirectionRef', 17: 'GPSImgDirection', 18: 'GPSMapDatum', 29: 'GPSDateStamp' };
  var TIFF_TYPES = { 1: [1, 'BYTE'], 2: [1, 'ASCII'], 3: [2, 'SHORT'], 4: [4, 'LONG'], 5: [8, 'RATIONAL'], 6: [1, 'SBYTE'], 7: [1, 'UNDEFINED'], 8: [2, 'SSHORT'], 9: [4, 'SLONG'], 10: [8, 'SRATIONAL'], 11: [4, 'FLOAT'], 12: [8, 'DOUBLE'], 13: [4, 'IFD'] };
  var ORIENT = ['', 'normal', 'mirrored', 'rotated 180°', 'flipped', 'mirrored, rotated 270°', 'rotated 90°', 'mirrored, rotated 90°', 'rotated 270°'];
  function tiffValue(b, type, count, le, tag) {
    var sz = TIFF_TYPES[type][0], n = Math.min(count, Math.floor(b.length / sz)), out = [];
    if (type === 2) return '“' + clean(latin1(b, 0, Math.min(b.length, count)).replace(/\0+$/, ''), 120) + '”';
    if (type === 7) return tag === 0x9000 || tag === 0xa000 ? ascii(b, 0, 4) : hexBytes(b, 16);
    for (var i = 0; i < Math.min(n, 8); i++) {
      var o = i * sz, v;
      if (type === 1 || type === 6) v = type === 6 ? (b[o] << 24 >> 24) : b[o];
      else if (type === 3 || type === 8) { v = u16(b, o, le); if (type === 8 && v > 32767) v -= 65536; }
      else if (type === 4 || type === 9 || type === 13) v = type === 9 ? i32(b, o, le) : u32(b, o, le);
      else if (type === 5 || type === 10) {
        var nu = type === 10 ? i32(b, o, le) : u32(b, o, le), de = type === 10 ? i32(b, o + 4, le) : u32(b, o + 4, le);
        v = de ? (tag === 0x829a && nu === 1 ? '1/' + de : String(Math.round(nu / de * 10000) / 10000)) : nu + '/0';
        if (tag === 0x829d && de) v = 'f/' + v;
      } else if (type === 11) v = fmtFloat(new DataView(b.buffer, b.byteOffset + o, 4).getFloat32(0, le), 32);
      else if (type === 12) v = String(new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, le));
      out.push(v);
    }
    var s = out.join(', ') + (count > 8 ? ', … (' + fmtInt(count) + ')' : '');
    if (tag === 0x0112 && ORIENT[out[0]]) s += ' — ' + ORIENT[out[0]];
    if (tag === 0x0103) s += { 1: ' — none', 5: ' — LZW', 6: ' — JPEG (old)', 7: ' — JPEG', 8: ' — deflate', 32773: ' — PackBits' }[out[0]] || '';
    if (tag === 0x0128) s += { 1: ' — none', 2: ' — inch', 3: ' — cm' }[out[0]] || '';
    return s;
  }
  // One IFD (and its chain / sub-IFDs). base: absolute offset of the TIFF header; rel: IFD offset from it.
  async function tiffIFD(c, parent, base, rel, le, label, st, tags, chain) {
    if (st.depth > 6 || st.seen[rel] || st.ifds > 24) return;
    st.seen[rel] = 1; st.ifds++;
    var abs = base + rel;
    if (rel < 8 || abs + 2 > c.size || (st.end && abs + 2 > st.end)) { c.add(parent, label, abs, 0, 'Offset ' + h0x(rel) + ' is outside the data', 'warn'); return; }
    var cnt = u16(await c.need(abs, 2, label), 0, le);
    if (cnt > 1000) { c.add(parent, label, abs, 2, plural(cnt, 'entry', 'entries') + '? Too many — stopping', 'warn'); return; }
    var len = 2 + cnt * 12 + 4, tb = await c.need(abs, len, label);
    var node = c.add(parent, label, abs, len, plural(cnt, 'entry', 'entries'), 'group'), subs = [];
    for (var i = 0; i < cnt; i++) {
      var eo = 2 + i * 12, tag = u16(tb, eo, le), type = u16(tb, eo + 2, le), count = u32(tb, eo + 4, le);
      var name = (tags || TIFF_TAGS)[tag] || 'Tag ' + h0x(tag, 4), ti = TIFF_TYPES[type];
      if (!ti) { c.add(node, name, abs + eo, 12, 'unknown type ' + type, 'warn'); continue; }
      var size = ti[0] * count, inl = size <= 4, dOff = inl ? abs + eo + 8 : base + u32(tb, eo + 8, le), val;
      if (!inl && (dOff >= c.size || dOff + Math.min(size, 256) > c.size)) val = 'value at ' + h0x(dOff - base) + ' is outside the file';
      else {
        var vb = inl ? tb.subarray(eo + 8, eo + 8 + size) : await c.read(dOff, Math.min(size, 256));
        val = tiffValue(vb, type, count, le, tag);
      }
      var en = c.add(node, name, abs + eo, 12, val);
      if (!inl && size > 0) c.add(en, 'Value data', dOff, Math.min(size, Math.max(0, c.size - dOff)), ti[1] + ' × ' + fmtInt(count));
      if (tag === 0x010f || tag === 0x0110) st.camera.push(val.replace(/[“”]/g, ''));
      if (tag === 0x8769 || tag === 0x8825 || tag === 0xa005) subs.push([tag, u32(tb, eo + 8, le)]);
    }
    var next = u32(tb, 2 + cnt * 12, le);
    st.depth++;
    for (var s = 0; s < subs.length; s++) {
      await tiffIFD(c, node, base, subs[s][1], le, subs[s][0] === 0x8769 ? 'Exif IFD' : subs[s][0] === 0x8825 ? 'GPS IFD' : 'Interop IFD', st, subs[s][0] === 0x8825 ? GPS_TAGS : null, -1);
    }
    st.depth--;
    if (next && chain >= 0) await tiffIFD(c, parent, base, next, le, 'IFD' + (chain + 1) + (chain === 0 ? ' (thumbnail)' : ''), st, null, chain + 1);
  }
  async function tiffAt(c, parent, base, end) {
    var h = await c.need(base, 8, 'TIFF header'), le = h[0] === 0x49;
    if (!((h[0] === 0x49 && h[1] === 0x49) || (h[0] === 0x4d && h[1] === 0x4d))) { c.add(parent, 'TIFF header', base, 2, 'Bad byte order mark', 'warn'); return ''; }
    var hn = c.add(parent, 'TIFF header', base, 8, le ? 'little-endian (II)' : 'big-endian (MM)', 'group');
    c.add(hn, 'Byte order', base, 2, le ? 'II — little-endian' : 'MM — big-endian');
    var magic = u16(h, 2, le);
    c.add(hn, 'Magic', base + 2, 2, magic + (magic === 42 ? '' : magic === 43 ? ' — BigTIFF (not decoded)' : ' — expected 42'), magic === 42 ? '' : 'warn');
    var ifd0 = u32(h, 4, le);
    c.add(hn, 'IFD0 offset', base + 4, 4, h0x(ifd0));
    if (magic !== 42) return '';
    var st = { seen: {}, depth: 0, ifds: 0, camera: [], end: end };
    await tiffIFD(c, parent, base, ifd0, le, 'IFD0', st, null, 0);
    return st.camera.join(' ');
  }
  async function pTIFF(c) {
    var cam = await tiffAt(c, null, 0, 0);
    return 'TIFF' + (cam ? ' · ' + cam : '');
  }

  // ---- JPEG ----
  function jpegName(m) {
    if (m >= 0xe0 && m <= 0xef) return 'APP' + (m - 0xe0);
    if (m >= 0xd0 && m <= 0xd7) return 'RST' + (m - 0xd0);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return 'SOF' + (m - 0xc0);
    return { 0xc4: 'DHT', 0xc8: 'JPG', 0xcc: 'DAC', 0xd8: 'SOI', 0xd9: 'EOI', 0xda: 'SOS', 0xdb: 'DQT', 0xdc: 'DNL', 0xdd: 'DRI', 0xde: 'DHP', 0xdf: 'EXP', 0xfe: 'COM', 0x01: 'TEM' }[m] || 'Marker ' + HEX2[m];
  }
  var SOF_KIND = { 0: 'baseline', 1: 'extended', 2: 'progressive', 3: 'lossless', 5: 'differential', 6: 'differential progressive', 7: 'differential lossless', 9: 'arithmetic', 10: 'arithmetic progressive', 11: 'arithmetic lossless' };
  async function jpegScan(c, off) {
    var pos = off, WIN = 1 << 20, cap = off + (512 << 20);
    while (pos < c.size) {
      if (pos > cap) return -1;
      var b = await c.read(pos, WIN);
      if (b.length < 2) return c.size;
      var i = b.indexOf(0xff);
      while (i !== -1 && i + 1 < b.length) {
        var m = b[i + 1];
        if (m !== 0 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) return pos + i;
        i = b.indexOf(0xff, i + 1);
      }
      pos += b.length - 1;
      await c.tick();
    }
    return c.size;
  }
  async function pJPEG(c) {
    var s = await c.need(0, 2, 'SOI');
    if (s[0] !== 0xff || s[1] !== 0xd8) { c.add(null, 'Not a JPEG', 0, 2, hexBytes(s), 'warn'); return ''; }
    c.add(null, 'SOI', 0, 2, 'Start of image');
    var off = 2, segs = 0, ended = false, sum = '', exif = '', scans = 0;
    while (off < c.size && segs < 20000) {
      await c.tick();
      var m = await c.read(off, 2);
      if (m.length < 2) { c.add(null, 'Cut off', off, c.size - off, 'The file ends inside a marker', 'warn'); break; }
      if (m[0] !== 0xff) { c.add(null, 'Unexpected data', off, Math.min(16, c.size - off), 'Expected a marker (FF xx) here', 'warn'); break; }
      var mk = m[1];
      if (mk === 0xff) { off++; continue; }
      if (mk === 0xd9) { c.add(null, 'EOI', off, 2, 'End of image'); off += 2; ended = true; break; }
      if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01 || mk === 0xd8) { c.add(null, jpegName(mk), off, 2, ''); off += 2; segs++; continue; }
      var len = u16(await c.need(off + 2, 2, jpegName(mk) + ' length'), 0), name = jpegName(mk);
      if (len < 2) { c.add(null, name, off, 4, 'Bad length ' + len, 'warn'); break; }
      var end = off + 2 + len, node = c.add(null, name, off, Math.min(end, c.size) - off, '', 'group');
      c.add(node, 'Marker', off, 2, 'FF ' + HEX2[mk]);
      c.add(node, 'Length', off + 2, 2, fmtInt(len));
      if (end > c.size) { node.kind = 'warn'; node.val = 'Runs past the end of the file'; break; }
      var d0 = off + 4, dl = len - 2, d = await c.need(d0, dl, name), F = fields(c, node, d0);
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc && dl >= 6) {
        var P = d[0], Y = u16(d, 1), X = u16(d, 3), nf = d[5];
        F('Precision', 0, 1, P + ' bits'); F('Height', 1, 2, fmtInt(Y) + ' px'); F('Width', 3, 2, fmtInt(X) + ' px'); F('Components', 5, 1, nf);
        for (var k = 0; k < nf && 6 + k * 3 + 3 <= dl; k++) F('Component ' + d[6 + k * 3], 6 + k * 3, 3, 'sampling ' + (d[7 + k * 3] >> 4) + '×' + (d[7 + k * 3] & 15) + ', table ' + d[8 + k * 3]);
        node.val = fmtInt(X) + ' × ' + fmtInt(Y) + ', ' + (SOF_KIND[mk - 0xc0] || '') + ', ' + plural(nf, 'component');
        if (!sum) sum = fmtInt(X) + ' × ' + fmtInt(Y) + ' · ' + (SOF_KIND[mk - 0xc0] || 'JPEG') + ' · ' + (nf === 1 ? 'grayscale' : nf === 3 ? 'color' : nf + ' components');
      } else if (mk === 0xdb) {
        var q = 0, t = 0;
        while (q < dl && t < 8) { var pq = d[q] >> 4, sz = pq ? 129 : 65; F('Table ' + (d[q] & 15), q, Math.min(sz, dl - q), (pq ? 16 : 8) + '-bit values'); q += sz; t++; }
        node.val = plural(t, 'table');
      } else if (mk === 0xc4) {
        var hq = 0, ht = 0;
        while (hq + 17 <= dl && ht < 8) {
          var cnt = 0; for (var j = 1; j <= 16; j++) cnt += d[hq + j];
          F((d[hq] >> 4 ? 'AC' : 'DC') + ' table ' + (d[hq] & 15), hq, Math.min(17 + cnt, dl - hq), plural(cnt, 'code'));
          hq += 17 + cnt; ht++;
        }
        node.val = plural(ht, 'table');
      } else if (mk === 0xdd && dl >= 2) { node.val = 'every ' + plural(u16(d, 0), 'MCU'); F('Restart interval', 0, 2, u16(d, 0)); }
      else if (mk === 0xfe) { node.val = clean(latin1(d, 0, dl), 120); F('Comment', 0, dl, clean(latin1(d, 0, dl), 300)); }
      else if (mk === 0xe0 && at(d, 0, 'JFIF\0') && dl >= 14) {
        F('Identifier', 0, 5, 'JFIF'); F('Version', 5, 2, d[5] + '.' + p2(d[6])); F('Density unit', 7, 1, ['0 — aspect ratio', '1 — dpi', '2 — dots per cm'][d[7]] || d[7]);
        F('X density', 8, 2, u16(d, 8)); F('Y density', 10, 2, u16(d, 10)); F('Thumbnail', 12, 2, d[12] + ' × ' + d[13]);
        node.val = 'JFIF ' + d[5] + '.' + p2(d[6]);
      } else if (mk === 0xe1 && at(d, 0, 'Exif\0')) {
        F('Identifier', 0, 6, 'Exif');
        exif = await tiffAt(c, node, d0 + 6, end);
        node.val = 'Exif' + (exif ? ' · ' + exif : '');
      } else if (mk === 0xe1 && at(d, 0, 'http://ns.adobe.com/xap/1.0/\0')) { node.val = 'XMP metadata, ' + fmtSize(dl - 29); F('XMP packet', 29, dl - 29, clean(latin1(d, 29, 160), 160)); }
      else if (mk === 0xe2 && at(d, 0, 'ICC_PROFILE\0') && dl >= 14) node.val = 'ICC profile, part ' + d[12] + ' of ' + d[13];
      else if (mk === 0xee && at(d, 0, 'Adobe')) node.val = 'Adobe';
      else if (mk === 0xed && at(d, 0, 'Photoshop 3.0')) node.val = 'Photoshop / IPTC';
      else if (mk === 0xda && dl >= 1) {
        var ns = d[0];
        F('Components', 0, 1, ns);
        for (var z = 0; z < ns && 1 + z * 2 + 2 <= dl; z++) F('Component ' + d[1 + z * 2], 1 + z * 2, 2, 'DC ' + (d[2 + z * 2] >> 4) + ', AC ' + (d[2 + z * 2] & 15));
        node.val = plural(ns, 'component');
      } else if (mk >= 0xe0 && mk <= 0xef) node.val = clean(ascii(d, 0, Math.min(dl, 24)).replace(/\.+$/, ''), 30);
      segs++;
      off = end;
      if (mk === 0xda) {
        scans++;
        var nx = await jpegScan(c, off);
        if (nx < 0) { c.add(null, 'Scan data', off, c.size - off, 'Too long to follow', 'warn'); off = c.size; break; }
        c.add(null, 'Scan data', off, nx - off, fmtSize(nx - off) + ' entropy-coded');
        off = nx;
      }
    }
    if (ended && off < c.size) c.add(null, 'After EOI', off, c.size - off, fmtSize(c.size - off) + ' of extra data', 'warn');
    else if (!ended) c.add(null, 'No EOI', c.size, 0, 'The file ends without an EOI marker', 'warn');
    return (sum || 'JPEG') + (scans > 1 ? ' · ' + scans + ' scans' : '') + (exif ? ' · ' + exif : '');
  }

  // ---- GIF ----
  async function gifSub(c, off) {
    var pos = off, total = 0, blocks = 0;
    for (;;) {
      var win = await c.read(pos, 65536);
      if (!win.length) throw new Trunc('Data sub-blocks', pos);
      var i = 0;
      while (i < win.length) {
        var s = win[i];
        if (s === 0) return { end: pos + i + 1, bytes: total, blocks: blocks };
        if (i + 1 + s > win.length) break;
        total += s; blocks++; i += 1 + s;
      }
      if (i === 0) throw new Trunc('Data sub-blocks', pos);
      pos += i;
      await c.tick();
    }
  }
  async function pGIF(c) {
    var h = await c.need(0, 13, 'Header'), sig = latin1(h, 0, 6);
    c.add(null, 'Header', 0, 6, sig);
    var w = u16(h, 6, true), hh = u16(h, 8, true), pk = h[10], gct = pk & 0x80, gsz = 2 << (pk & 7);
    var lsd = c.add(null, 'Logical screen', 6, 7, w + ' × ' + hh, 'group'), F = fields(c, lsd, 6);
    F('Width', 0, 2, w + ' px'); F('Height', 2, 2, hh + ' px');
    F('Packed fields', 4, 1, (gct ? 'global color table of ' + gsz : 'no global color table') + ', color resolution ' + (((pk >> 4) & 7) + 1) + ' bits');
    F('Background color', 5, 1, h[11]); F('Pixel aspect', 6, 1, h[12] ? ((h[12] + 15) / 64).toFixed(3) : '0 — square');
    var off = 13;
    if (gct) { c.add(null, 'Global color table', off, 3 * gsz, plural(gsz, 'color')); off += 3 * gsz; }
    var frames = 0, loops = null, ended = false, blocks = 0;
    while (off < c.size && blocks < 50000) {
      await c.tick();
      blocks++;
      var t = (await c.need(off, 1, 'Block'))[0];
      if (t === 0x3b) { c.add(null, 'Trailer', off, 1, 'End of GIF'); off++; ended = true; break; }
      if (t === 0x21) {
        var lb = await c.need(off, 3, 'Extension'), label = lb[1], sub = await gifSub(c, off + 2);
        var en = c.add(null, { 0xf9: 'Graphic control', 0xff: 'Application', 0xfe: 'Comment', 0x01: 'Plain text' }[label] || 'Extension ' + HEX2[label], off, sub.end - off, '', 'group');
        c.add(en, 'Introducer', off, 1, '21'); c.add(en, 'Label', off + 1, 1, HEX2[label]);
        if (label === 0xf9 && lb[2] >= 4) {
          var g = await c.need(off + 3, 4, 'Graphic control');
          var disp = (g[0] >> 2) & 7;
          c.add(en, 'Disposal', off + 3, 1, ['none', 'keep', 'restore background', 'restore previous'][disp] || disp);
          c.add(en, 'Delay', off + 4, 2, u16(g, 1, true) * 10 + ' ms');
          if (g[0] & 1) c.add(en, 'Transparent index', off + 6, 1, g[3]);
          en.val = u16(g, 1, true) * 10 + ' ms' + (g[0] & 1 ? ', transparent' : '');
        } else if (label === 0xff && lb[2] >= 11) {
          var app = await c.need(off + 3, 11, 'Application');
          var id = ascii(app, 0, 11);
          c.add(en, 'Identifier', off + 3, 11, id);
          en.val = id;
          if (/^NETSCAPE2\.0|^ANIMEXTS1\.0/.test(id)) {
            var lp = await c.read(off + 14, 4);
            if (lp.length >= 4 && lp[0] >= 3 && lp[1] === 1) { loops = u16(lp, 2, true); c.add(en, 'Loop count', off + 16, 2, loops || '0 — forever'); en.val = 'loops ' + (loops || 'forever'); }
          }
        } else if (label === 0xfe) {
          var cm = await c.read(off + 3, Math.min(lb[2], 200));
          en.val = clean(latin1(cm, 0, cm.length), 120);
        }
        off = sub.end;
      } else if (t === 0x2c) {
        var d = await c.need(off, 10, 'Image descriptor'), ipk = d[9], lct = ipk & 0x80, lsz = 2 << (ipk & 7);
        var fw = u16(d, 5, true), fh = u16(d, 7, true), p = off + 10 + (lct ? 3 * lsz : 0);
        var mc = (await c.need(p, 1, 'LZW code size'))[0], s2 = await gifSub(c, p + 1);
        frames++;
        var fn = c.add(null, 'Image ' + frames, off, s2.end - off, fw + ' × ' + fh + ' at ' + u16(d, 1, true) + ',' + u16(d, 3, true) + (ipk & 0x40 ? ', interlaced' : ''), 'group');
        var G2 = fields(c, fn, off);
        G2('Left', 1, 2, u16(d, 1, true)); G2('Top', 3, 2, u16(d, 3, true)); G2('Width', 5, 2, fw); G2('Height', 7, 2, fh);
        G2('Packed fields', 9, 1, (lct ? 'local color table of ' + lsz : 'no local color table') + (ipk & 0x40 ? ', interlaced' : ''));
        if (lct) c.add(fn, 'Local color table', off + 10, 3 * lsz, plural(lsz, 'color'));
        c.add(fn, 'LZW minimum code size', p, 1, mc);
        c.add(fn, 'Image data', p + 1, s2.end - p - 1, fmtSize(s2.bytes) + ' in ' + plural(s2.blocks, 'sub-block'));
        off = s2.end;
      } else { c.add(null, 'Unknown block', off, 1, 'Byte ' + h0x(t, 2) + ' doesn’t start a GIF block', 'warn'); break; }
    }
    if (ended && off < c.size) c.add(null, 'After trailer', off, c.size - off, fmtSize(c.size - off) + ' of extra data', 'warn');
    else if (!ended) c.add(null, 'No trailer', c.size, 0, 'The file ends without a trailer (3B)', 'warn');
    return sig + ' · ' + w + ' × ' + hh + ' · ' + plural(frames, 'frame') + (loops !== null ? ' · loops ' + (loops || 'forever') : '');
  }

  // ---- BMP ----
  var BMP_COMP = { 0: 'none (BI_RGB)', 1: 'RLE8', 2: 'RLE4', 3: 'bit fields', 4: 'JPEG', 5: 'PNG', 6: 'alpha bit fields', 11: 'CMYK', 12: 'CMYK RLE8', 13: 'CMYK RLE4' };
  async function pBMP(c) {
    var h = await c.need(0, 18, 'File header');
    var fsz = u32(h, 2, true), pix = u32(h, 10, true), dsz = u32(h, 14, true);
    var fh = c.add(null, 'File header', 0, 14, '', 'group'), F = fields(c, fh, 0);
    F('Signature', 0, 2, 'BM'); F('File size', 2, 4, fmtInt(fsz) + (fsz === c.size ? ' ✓' : ' (file is ' + fmtInt(c.size) + ')'), fsz === c.size ? '' : 'warn');
    F('Reserved', 6, 4, hexBytes(h.subarray(6, 10))); F('Pixel data offset', 10, 4, h0x(pix));
    var dl = Math.min(dsz, 124), d = await c.need(14, dl, 'DIB header');
    var dn = c.add(null, { 12: 'BITMAPCOREHEADER', 40: 'BITMAPINFOHEADER', 52: 'BITMAPV2INFOHEADER', 56: 'BITMAPV3INFOHEADER', 64: 'OS22XBITMAPHEADER', 108: 'BITMAPV4HEADER', 124: 'BITMAPV5HEADER' }[dsz] || 'DIB header', 14, dsz, '', 'group');
    var D = fields(c, dn, 14), w, hh, bpp, comp = 0, clr = 0;
    D('Header size', 0, 4, dsz);
    if (dsz === 12) { w = u16(d, 4, true); hh = u16(d, 6, true); D('Width', 4, 2, w); D('Height', 6, 2, hh); D('Planes', 8, 2, u16(d, 8, true)); bpp = u16(d, 10, true); D('Bits per pixel', 10, 2, bpp); }
    else if (dsz >= 40) {
      w = i32(d, 4, true); hh = i32(d, 8, true); bpp = u16(d, 14, true); comp = u32(d, 16, true); clr = u32(d, 32, true);
      D('Width', 4, 4, w + ' px'); D('Height', 8, 4, hh + ' px' + (hh < 0 ? ' (top-down)' : ' (bottom-up)')); D('Planes', 12, 2, u16(d, 12, true));
      D('Bits per pixel', 14, 2, bpp); D('Compression', 16, 4, comp + ' — ' + (BMP_COMP[comp] || 'unknown')); D('Image size', 20, 4, fmtInt(u32(d, 20, true)));
      D('X pixels per meter', 24, 4, i32(d, 24, true)); D('Y pixels per meter', 28, 4, i32(d, 28, true)); D('Colors used', 32, 4, clr || '0 — all'); D('Important colors', 36, 4, u32(d, 36, true) || '0 — all');
      if (dsz >= 52) { D('Red mask', 40, 4, h0x(u32(d, 40, true), 8)); D('Green mask', 44, 4, h0x(u32(d, 44, true), 8)); D('Blue mask', 48, 4, h0x(u32(d, 48, true), 8)); }
      if (dsz >= 56) D('Alpha mask', 52, 4, h0x(u32(d, 52, true), 8));
      if (dsz >= 108) D('Color space', 56, 4, str4(d, 56).split('').reverse().join(''));
    } else { dn.kind = 'warn'; dn.val = 'Unknown header size'; return 'BMP'; }
    var off = 14 + dsz;
    if (dsz === 40 && (comp === 3 || comp === 6)) { var mn = comp === 6 ? 16 : 12; c.add(null, 'Bit masks', off, mn, ''); off += mn; }
    if (bpp <= 8 && bpp > 0) {
      var n = clr || (1 << bpp), es = dsz === 12 ? 3 : 4, pl = Math.max(0, Math.min(n * es, pix - off));
      c.add(null, 'Color table', off, pl, plural(Math.floor(pl / es), 'color'));
      off += pl;
    }
    if (pix > off) c.add(null, 'Gap', off, pix - off, fmtSize(pix - off));
    if (pix < c.size) {
      var stride = Math.floor((bpp * Math.abs(w) + 31) / 32) * 4, expect = comp === 0 || comp === 3 ? stride * Math.abs(hh) : 0, have = c.size - pix;
      c.add(null, 'Pixel data', pix, have, fmtSize(have) + (expect ? (have >= expect ? ', ' + fmtInt(Math.abs(hh)) + ' rows of ' + stride + ' B' : ' — expected ' + fmtSize(expect)) : ''), expect && have < expect ? 'warn' : '');
    } else c.add(null, 'Pixel data', pix, 0, 'Offset is past the end', 'warn');
    return Math.abs(w) + ' × ' + Math.abs(hh) + ' · ' + bpp + '-bit · ' + (comp ? BMP_COMP[comp] || 'compressed' : 'uncompressed');
  }

  // ---- ZIP ----
  var ZIP_METHOD = { 0: 'stored', 1: 'shrunk', 6: 'imploded', 8: 'deflate', 9: 'deflate64', 12: 'bzip2', 14: 'LZMA', 93: 'Zstandard', 95: 'XZ', 96: 'JPEG', 97: 'WavPack', 98: 'PPMd', 99: 'AES encrypted' };
  function zip64Extra(x, need) {
    var o = 0, r = {};
    while (o + 4 <= x.length) {
      var id = u16(x, o, true), sz = u16(x, o + 2, true);
      if (id === 1) {
        var p = o + 4, e = o + 4 + sz;
        if (need.u && p + 8 <= e) { r.u = u64(x, p, true); p += 8; }
        if (need.c && p + 8 <= e) { r.c = u64(x, p, true); p += 8; }
        if (need.o && p + 8 <= e) { r.o = u64(x, p, true); p += 8; }
        return r;
      }
      o += 4 + sz;
    }
    return r;
  }
  async function pZIP(c) {
    var e = await findEOCD(function (s, en) { return c.read(s, en - s); }, c.size);
    var cdOff = -1, cdSize = 0, total = 0, entries = [], z64 = false, comment = '';
    if (e) {
      var b = e.b, en = c.add(null, 'End of central directory', e.off, b.length, '', 'group'), F = fields(c, en, e.off);
      total = u16(b, 10, true); cdSize = u32(b, 12, true); cdOff = u32(b, 16, true);
      F('Signature', 0, 4, '50 4B 05 06'); F('Disk number', 4, 2, u16(b, 4, true)); F('Central directory disk', 6, 2, u16(b, 6, true));
      F('Entries on this disk', 8, 2, u16(b, 8, true)); F('Total entries', 10, 2, total); F('Central directory size', 12, 4, fmtInt(cdSize));
      F('Central directory offset', 16, 4, h0x(cdOff)); F('Comment length', 20, 2, u16(b, 20, true));
      if (u16(b, 20, true)) { comment = latin1(b, 22, u16(b, 20, true)); F('Comment', 22, u16(b, 20, true), clean(comment, 200)); }
      en.val = plural(total, 'entry', 'entries');
      if ((cdOff === 0xffffffff || total === 0xffff) && e.off >= 20) {
        var loc = await c.read(e.off - 20, 20);
        if (at(loc, 0, [0x50, 0x4b, 6, 7])) {
          var z64o = u64(loc, 8, true), zr = await c.read(z64o, 56);
          c.add(null, 'ZIP64 locator', e.off - 20, 20, 'record at ' + h0x(z64o));
          if (zr.length >= 56 && at(zr, 0, [0x50, 0x4b, 6, 6])) {
            z64 = true; total = u64(zr, 32, true); cdSize = u64(zr, 40, true); cdOff = u64(zr, 48, true);
            c.add(null, 'ZIP64 end of central directory', z64o, 56, plural(total, 'entry', 'entries') + ', directory at ' + h0x(cdOff));
          }
        }
      }
    } else c.add(null, 'No end record', c.size, 0, 'No end-of-central-directory record in the last 64 KB (cut off, or not a complete ZIP)', 'warn');
    // central directory
    var cdNode = null, byLocal = {};
    if (cdOff >= 0) {
      if (cdOff >= c.size) c.add(null, 'Central directory', cdOff, 0, 'Offset ' + h0x(cdOff) + ' is past the end', 'warn');
      else {
        cdNode = c.add(null, 'Central directory', cdOff, Math.min(cdSize, c.size - cdOff), '', 'group');
        var o = cdOff, k = 0, shown = 0;
        while (k < total && k < 200000 && o + 46 <= c.size) {
          await c.tick();
          var h = await c.need(o, 46, 'Central directory entry');
          if (!at(h, 0, [0x50, 0x4b, 1, 2])) { c.add(cdNode, 'Unexpected data', o, 4, 'Expected a directory entry (50 4B 01 02)', 'warn'); break; }
          var nl = u16(h, 28, true), xl = u16(h, 30, true), cl = u16(h, 32, true), rec = 46 + nl + xl + cl;
          var tail = await c.need(o + 46, nl + xl + cl, 'Entry name');
          var name = utf8s(tail.subarray(0, nl)), method = u16(h, 10, true), flags = u16(h, 8, true);
          var cs = u32(h, 20, true), us = u32(h, 24, true), lo = u32(h, 42, true);
          if (cs === 0xffffffff || us === 0xffffffff || lo === 0xffffffff) {
            var zx = zip64Extra(tail.subarray(nl, nl + xl), { u: us === 0xffffffff, c: cs === 0xffffffff, o: lo === 0xffffffff });
            if (zx.u != null) us = zx.u; if (zx.c != null) cs = zx.c; if (zx.o != null) lo = zx.o;
          }
          entries.push({ name: name, cs: cs, us: us, lo: lo, method: method, flags: flags });
          byLocal[lo] = cs;
          if (shown < 2000) {
            shown++;
            var dir = /\/$/.test(name);
            var cn = c.add(cdNode, clean(name, 120) || '(no name)', o, rec, dir ? 'folder' : fmtSize(us) + (method ? ' → ' + fmtSize(cs) + ' ' + (ZIP_METHOD[method] || 'method ' + method) : ' stored') + (flags & 1 ? ' · encrypted' : ''), 'group');
            var C = fields(c, cn, o);
            C('Signature', 0, 4, '50 4B 01 02'); C('Made by', 4, 2, (h[5] === 3 ? 'Unix' : h[5] === 0 ? 'MS-DOS' : h[5] === 19 ? 'macOS' : h[5] === 10 ? 'NTFS' : 'host ' + h[5]) + ', v' + (h[4] / 10).toFixed(1));
            C('Version needed', 6, 2, (u16(h, 6, true) / 10).toFixed(1)); C('Flags', 8, 2, h0x(flags, 4) + (flags ? ' — ' + flagList(flags, { 1: 'encrypted', 8: 'data descriptor', 2048: 'UTF-8 names' }) : ''));
            C('Method', 10, 2, method + ' — ' + (ZIP_METHOD[method] || 'unknown')); C('Modified', 12, 4, dosDate(u16(h, 14, true), u16(h, 12, true)));
            C('CRC-32', 16, 4, hexN(u32(h, 16, true), 8)); C('Compressed size', 20, 4, fmtInt(cs)); C('Uncompressed size', 24, 4, fmtInt(us));
            C('Name length', 28, 2, nl); C('Extra length', 30, 2, xl); C('Comment length', 32, 2, cl); C('Disk start', 34, 2, u16(h, 34, true));
            C('Internal attributes', 36, 2, h0x(u16(h, 36, true), 4)); C('External attributes', 38, 4, h0x(u32(h, 38, true), 8)); C('Local header offset', 42, 4, h0x(lo));
            C('Name', 46, nl, clean(name, 200));
            if (xl) C('Extra field', 46 + nl, xl, fmtSize(xl));
            if (cl) C('Comment', 46 + nl + xl, cl, clean(latin1(tail, nl + xl, cl), 200));
          }
          o += rec; k++;
        }
        if (k > shown) c.add(cdNode, '…', o, 0, fmtInt(k - shown) + ' more entries not listed');
        cdNode.val = plural(k, 'entry', 'entries') + (k !== total ? ' (end record says ' + fmtInt(total) + ')' : '');
        if (k !== total) cdNode.kind = 'warn';
      }
    }
    // local file headers, walked from the start
    var ln = c.add(null, 'Local files', 0, 0, '', 'group'), lo2 = 0, nloc = 0, lastEnd = 0;
    while (lo2 + 30 <= c.size && nloc < 200000) {
      await c.tick();
      var lh = await c.read(lo2, 30);
      if (lh.length < 30 || !at(lh, 0, [0x50, 0x4b, 3, 4])) break;
      var lnl = u16(lh, 26, true), lxl = u16(lh, 28, true), lfl = u16(lh, 6, true), lcs = u32(lh, 18, true), lus = u32(lh, 22, true);
      var lnb = await c.need(lo2 + 30, lnl + lxl, 'Local header name'), lname = utf8s(lnb.subarray(0, lnl));
      if (lcs === 0xffffffff || lus === 0xffffffff) {
        var lz = zip64Extra(lnb.subarray(lnl, lnl + lxl), { u: lus === 0xffffffff, c: lcs === 0xffffffff });
        if (lz.u != null) lus = lz.u; if (lz.c != null) lcs = lz.c;
      }
      if ((lfl & 8) && byLocal[lo2] != null) lcs = byLocal[lo2];
      var dstart = lo2 + 30 + lnl + lxl, known = !(lfl & 8) || byLocal[lo2] != null;
      var dlen = known ? Math.min(lcs, Math.max(0, c.size - dstart)) : 0;
      if (nloc < 2000) {
        var fn = c.add(ln, clean(lname, 120) || '(no name)', lo2, dstart + dlen - lo2, fmtSize(lus) + ((lfl & 1) ? ' · encrypted' : ''), 'group');
        var L = fields(c, fn, lo2);
        L('Signature', 0, 4, '50 4B 03 04'); L('Version needed', 4, 2, (u16(lh, 4, true) / 10).toFixed(1)); L('Flags', 6, 2, h0x(lfl, 4));
        L('Method', 8, 2, u16(lh, 8, true) + ' — ' + (ZIP_METHOD[u16(lh, 8, true)] || 'unknown')); L('Modified', 10, 4, dosDate(u16(lh, 12, true), u16(lh, 10, true)));
        L('CRC-32', 14, 4, hexN(u32(lh, 14, true), 8)); L('Compressed size', 18, 4, fmtInt(u32(lh, 18, true))); L('Uncompressed size', 22, 4, fmtInt(u32(lh, 22, true)));
        L('Name length', 26, 2, lnl); L('Extra length', 28, 2, lxl); L('Name', 30, lnl, clean(lname, 200));
        if (lxl) L('Extra field', 30 + lnl, lxl, fmtSize(lxl));
        if (known) c.add(fn, 'File data', dstart, dlen, fmtSize(lcs) + (dstart + lcs > c.size ? ' — cut off' : ''), dstart + lcs > c.size ? 'warn' : '');
      }
      nloc++;
      if (!known) { c.add(ln, 'Stopped', dstart, 0, 'Sizes are in a data descriptor after the data and no directory entry gives them', 'warn'); break; }
      var nxt = dstart + lcs;
      if (lfl & 8) {
        var dd = await c.read(nxt, 4), ddl = at(dd, 0, [0x50, 0x4b, 7, 8]) ? 16 : 12;
        if (nloc <= 2000) c.add(ln, 'Data descriptor', nxt, ddl, '');
        nxt += ddl;
      }
      if (nxt <= lo2) break;
      lo2 = nxt; lastEnd = nxt;
    }
    if (nloc > 2000) c.add(ln, '…', lo2, 0, fmtInt(nloc - 2000) + ' more local headers not listed');
    ln.len = lastEnd; ln.val = plural(nloc, 'file');
    if (!nloc) { ln.val = 'none found from the start'; if (entries.length) ln.kind = 'warn'; }
    c.roots.sort(function (a, b) { return a.off - b.off || (a.name === 'Local files' ? -1 : 1); });
    var files = entries.filter(function (x) { return !/\/$/.test(x.name); }).length;
    var usum = entries.reduce(function (s, x) { return s + x.us; }, 0);
    return 'ZIP' + (z64 ? '64' : '') + ' · ' + plural(files, 'file') + (entries.length > files ? ', ' + plural(entries.length - files, 'folder') : '') + (usum ? ' · ' + fmtSize(usum) + ' unpacked' : '') + (comment ? ' · comment' : '');
  }

  // ---- ELF ----
  var ELF_MACH = { 0: 'none', 2: 'SPARC', 3: 'x86', 8: 'MIPS', 20: 'PowerPC', 21: 'PowerPC64', 22: 's390', 40: 'ARM', 42: 'SuperH', 43: 'SPARC V9', 50: 'IA-64', 62: 'x86-64', 183: 'AArch64', 190: 'CUDA', 224: 'AMDGPU', 243: 'RISC-V', 247: 'BPF', 258: 'LoongArch' };
  var ELF_TYPE = { 0: 'none', 1: 'relocatable (REL)', 2: 'executable (EXEC)', 3: 'shared object (DYN)', 4: 'core dump (CORE)' };
  var ELF_OSABI = { 0: 'System V', 1: 'HP-UX', 2: 'NetBSD', 3: 'Linux', 6: 'Solaris', 7: 'AIX', 8: 'IRIX', 9: 'FreeBSD', 12: 'OpenBSD', 97: 'ARM', 255: 'standalone' };
  var PT = { 0: 'NULL', 1: 'LOAD', 2: 'DYNAMIC', 3: 'INTERP', 4: 'NOTE', 5: 'SHLIB', 6: 'PHDR', 7: 'TLS', 0x6474e550: 'GNU_EH_FRAME', 0x6474e551: 'GNU_STACK', 0x6474e552: 'GNU_RELRO', 0x6474e553: 'GNU_PROPERTY' };
  var SHT = { 0: 'NULL', 1: 'PROGBITS', 2: 'SYMTAB', 3: 'STRTAB', 4: 'RELA', 5: 'HASH', 6: 'DYNAMIC', 7: 'NOTE', 8: 'NOBITS', 9: 'REL', 10: 'SHLIB', 11: 'DYNSYM', 14: 'INIT_ARRAY', 15: 'FINI_ARRAY', 16: 'PREINIT_ARRAY', 17: 'GROUP', 18: 'SYMTAB_SHNDX', 0x6ffffff6: 'GNU_HASH', 0x6ffffffd: 'VERDEF', 0x6ffffffe: 'VERNEED', 0x6fffffff: 'VERSYM', 0x70000003: 'ARM_ATTRIBUTES' };
  async function pELF(c) {
    var id = await c.need(0, 16, 'ELF identification');
    var cls = id[4], le = id[5] !== 2, is64 = cls === 2;
    var idn = c.add(null, 'Identification', 0, 16, (is64 ? '64-bit' : cls === 1 ? '32-bit' : '?') + ', ' + (le ? 'little-endian' : 'big-endian'), 'group'), I = fields(c, idn, 0);
    I('Magic', 0, 4, '7F 45 4C 46 — “\\x7FELF”'); I('Class', 4, 1, cls + ' — ' + (cls === 1 ? '32-bit' : cls === 2 ? '64-bit' : 'invalid'), cls === 1 || cls === 2 ? '' : 'warn');
    I('Data', 5, 1, id[5] + ' — ' + (id[5] === 1 ? 'little-endian' : id[5] === 2 ? 'big-endian' : 'invalid')); I('Version', 6, 1, id[6]);
    I('OS / ABI', 7, 1, id[7] + ' — ' + (ELF_OSABI[id[7]] || 'other')); I('ABI version', 8, 1, id[8]); I('Padding', 9, 7, '');
    if (cls !== 1 && cls !== 2) return 'ELF (unknown class)';
    var hs = is64 ? 64 : 52, h = await c.need(0, hs, 'ELF header'), A = is64 ? 8 : 4;
    function ad(b, o) { return is64 ? u64(b, o, le) : u32(b, o, le); }
    function adS(b, o) { return is64 ? u64hex(b, o, le) : h0x(u32(b, o, le), 8); }
    var type = u16(h, 16, le), mach = u16(h, 18, le), phoff = ad(h, 24 + A), shoff = ad(h, 24 + 2 * A), fo = 24 + 3 * A;
    var phes = u16(h, fo + 6, le), phn = u16(h, fo + 8, le), shes = u16(h, fo + 10, le), shn = u16(h, fo + 12, le), shstr = u16(h, fo + 14, le);
    var hn = c.add(null, 'ELF header', 16, hs - 16, ELF_TYPE[type] || 'type ' + type, 'group'), E = fields(c, hn, 0);
    E('Type', 16, 2, type + ' — ' + (ELF_TYPE[type] || 'other')); E('Machine', 18, 2, mach + ' — ' + (ELF_MACH[mach] || 'other')); E('Version', 20, 4, u32(h, 20, le));
    E('Entry point', 24, A, adS(h, 24)); E('Program headers at', 24 + A, A, h0x(phoff)); E('Section headers at', 24 + 2 * A, A, h0x(shoff));
    E('Flags', fo, 4, h0x(u32(h, fo, le), 8)); E('Header size', fo + 4, 2, u16(h, fo + 4, le)); E('Program header size', fo + 6, 2, phes);
    E('Program header count', fo + 8, 2, phn); E('Section header size', fo + 10, 2, shes); E('Section header count', fo + 12, 2, shn); E('Section name table index', fo + 14, 2, shstr);
    // program headers
    var phMin = is64 ? 56 : 32;
    if (phn && phoff) {
      if (phes < phMin || phoff + phn * phes > c.size) c.add(null, 'Program headers', phoff, 0, 'Table at ' + h0x(phoff) + ' doesn’t fit in the file', 'warn');
      else {
        var pt = await c.need(phoff, phn * phes, 'Program headers'), pn = c.add(null, 'Program headers', phoff, phn * phes, plural(phn, 'segment'), 'group');
        for (var i = 0; i < Math.min(phn, 4096); i++) {
          await c.tick();
          var o = i * phes, ptype = u32(pt, o, le), pf, poff, pva, pfs, pms;
          if (is64) { pf = u32(pt, o + 4, le); poff = u64(pt, o + 8, le); pva = u64hex(pt, o + 16, le); pfs = u64(pt, o + 32, le); pms = u64(pt, o + 40, le); }
          else { poff = u32(pt, o + 4, le); pva = h0x(u32(pt, o + 8, le), 8); pfs = u32(pt, o + 16, le); pms = u32(pt, o + 20, le); pf = u32(pt, o + 24, le); }
          var flags = (pf & 4 ? 'R' : '-') + (pf & 2 ? 'W' : '-') + (pf & 1 ? 'X' : '-');
          var sn = c.add(pn, (PT[ptype] || h0x(ptype, 8)), phoff + o, phes, flags + ' · ' + fmtSize(pfs) + ' → ' + pva, 'group'), S = fields(c, sn, phoff + o);
          S('Type', 0, 4, PT[ptype] || h0x(ptype, 8)); S('Flags', is64 ? 4 : 24, 4, flags);
          S('Offset', is64 ? 8 : 4, A, h0x(poff)); S('Virtual address', is64 ? 16 : 8, A, pva); S('File size', is64 ? 32 : 16, A, fmtInt(pfs)); S('Memory size', is64 ? 40 : 20, A, fmtInt(pms));
          if (pfs && poff < c.size) c.add(sn, 'Segment data', poff, Math.min(pfs, c.size - poff), fmtSize(pfs));
          if (ptype === 3 && pfs < 4096) { var ip = await c.read(poff, pfs); sn.val += ' · ' + cstr(ip, 0, 4096); }
        }
      }
    }
    // section headers
    var shMin = is64 ? 64 : 40, secs = 0;
    if (shoff) {
      var count = shn;
      if (!count && shoff + shMin <= c.size) { var s0 = await c.read(shoff, shMin); count = is64 ? u64(s0, 32, le) : u32(s0, 20, le); }
      if (shes < shMin || !count || count > 65535 || shoff + count * shes > c.size) c.add(null, 'Section headers', shoff, 0, 'Table at ' + h0x(shoff) + ' doesn’t fit in the file', 'warn');
      else {
        var st = await c.need(shoff, count * shes, 'Section headers'), names = null;
        if (shstr < count) {
          var so = shstr * shes, stOff = is64 ? u64(st, so + 24, le) : u32(st, so + 16, le), stSz = is64 ? u64(st, so + 32, le) : u32(st, so + 20, le);
          if (stOff < c.size) names = await c.read(stOff, Math.min(stSz, 1 << 20));
        }
        var sn2 = c.add(null, 'Section headers', shoff, count * shes, plural(count, 'section'), 'group');
        for (var j = 0; j < Math.min(count, 4096); j++) {
          await c.tick();
          var q = j * shes, nm = u32(st, q, le), stype = u32(st, q + 4, le), sf, sa, soff, ssz;
          if (is64) { sf = u64(st, q + 8, le); sa = u64hex(st, q + 16, le); soff = u64(st, q + 24, le); ssz = u64(st, q + 32, le); }
          else { sf = u32(st, q + 8, le); sa = h0x(u32(st, q + 12, le), 8); soff = u32(st, q + 16, le); ssz = u32(st, q + 20, le); }
          var nmS = names && nm < names.length ? cstr(names, nm, 256) : '';
          var fl = (sf & 1 ? 'W' : '') + (sf & 2 ? 'A' : '') + (sf & 4 ? 'X' : '');
          var sec = c.add(sn2, nmS || '[' + j + ']', shoff + q, shes, (SHT[stype] || h0x(stype, 8)) + (ssz ? ' · ' + fmtSize(ssz) : '') + (fl ? ' · ' + fl : ''), 'group'), H = fields(c, sec, shoff + q);
          H('Name offset', 0, 4, nm + (nmS ? ' → ' + nmS : '')); H('Type', 4, 4, SHT[stype] || h0x(stype, 8)); H('Flags', 8, is64 ? 8 : 4, fl || '—');
          H('Address', is64 ? 16 : 12, A, sa); H('Offset', is64 ? 24 : 16, A, h0x(soff)); H('Size', is64 ? 32 : 20, A, fmtInt(ssz));
          if (stype !== 8 && stype !== 0 && ssz && soff < c.size) c.add(sec, 'Section data', soff, Math.min(ssz, c.size - soff), fmtSize(ssz) + (soff + ssz > c.size ? ' — cut off' : ''), soff + ssz > c.size ? 'warn' : '');
          secs++;
        }
      }
    }
    return 'ELF' + (is64 ? '64' : '32') + ' · ' + (ELF_MACH[mach] || 'machine ' + mach) + ' · ' + (ELF_TYPE[type] || 'type ' + type) + (secs ? ' · ' + plural(secs, 'section') : '');
  }

  // ---- PE (DOS, COFF, optional header, sections) ----
  var PE_MACH = { 0x14c: 'x86', 0x8664: 'x86-64', 0x1c0: 'ARM', 0x1c4: 'ARM Thumb-2', 0xaa64: 'ARM64', 0x200: 'IA-64', 0xebc: 'EFI byte code', 0x5064: 'RISC-V 64', 0x6264: 'LoongArch64', 0: 'any' };
  var PE_SUB = { 1: 'native', 2: 'Windows GUI', 3: 'Windows console', 5: 'OS/2 console', 7: 'POSIX console', 9: 'Windows CE', 10: 'EFI application', 11: 'EFI boot driver', 12: 'EFI runtime driver', 13: 'EFI ROM', 14: 'Xbox', 16: 'Windows boot app' };
  var PE_CHAR = { 1: 'relocs stripped', 2: 'executable', 0x20: 'large address aware', 0x100: '32-bit', 0x200: 'debug stripped', 0x1000: 'system', 0x2000: 'DLL' };
  var PE_DLLCH = { 0x20: 'high-entropy ASLR', 0x40: 'ASLR', 0x80: 'integrity', 0x100: 'DEP', 0x200: 'no isolation', 0x400: 'no SEH', 0x800: 'no bind', 0x1000: 'app container', 0x2000: 'WDM driver', 0x4000: 'CFG', 0x8000: 'terminal server aware' };
  var PE_SEC = { 0x20: 'code', 0x40: 'initialized data', 0x80: 'uninitialized data', 0x2000000: 'discardable', 0x10000000: 'shared', 0x20000000: 'execute', 0x40000000: 'read', 0x80000000: 'write' };
  var PE_DIRS = ['Export', 'Import', 'Resource', 'Exception', 'Certificate', 'Base relocation', 'Debug', 'Architecture', 'Global pointer', 'TLS', 'Load config', 'Bound import', 'Import address table', 'Delay import', 'CLR runtime (.NET)', 'Reserved'];
  async function pPE(c) {
    var d = await c.need(0, 64, 'DOS header');
    if (!at(d, 0, 'MZ')) { c.add(null, 'Not MZ', 0, 2, hexBytes(d.subarray(0, 2)), 'warn'); return ''; }
    var lfanew = u32(d, 60, true), dn = c.add(null, 'DOS header', 0, 64, 'MZ', 'group'), D = fields(c, dn, 0);
    D('Magic', 0, 2, 'MZ'); D('Bytes on last page', 2, 2, u16(d, 2, true)); D('Pages in file', 4, 2, u16(d, 4, true)); D('Relocations', 6, 2, u16(d, 6, true));
    D('Header size (paragraphs)', 8, 2, u16(d, 8, true)); D('Initial SS:SP', 14, 4, HEX2[d[15]] + HEX2[d[14]] + ':' + HEX2[d[17]] + HEX2[d[16]]); D('Checksum', 18, 2, h0x(u16(d, 18, true), 4));
    D('Initial CS:IP', 20, 4, HEX2[d[23]] + HEX2[d[22]] + ':' + HEX2[d[21]] + HEX2[d[20]]); D('Relocation table at', 24, 2, h0x(u16(d, 24, true), 4)); D('PE header offset (e_lfanew)', 60, 4, h0x(lfanew, 8));
    if (lfanew < 64 || lfanew + 24 > c.size || lfanew > 0x10000000) { if (c.size > 64) c.add(null, 'DOS program', 64, c.size - 64, fmtSize(c.size - 64)); return 'DOS executable'; }
    var stub = await c.read(64, Math.min(lfanew - 64, 4096));
    var sn = c.add(null, 'DOS stub', 64, lfanew - 64, fmtSize(lfanew - 64), 'group'), msg = find(stub, 'This program');
    if (msg >= 0) { var me = stub.indexOf(0x24, msg); sn.val = '“' + ascii(stub, msg, (me > 0 ? me : msg + 40) - msg) + '”'; }
    var rich = find(stub, 'Rich');
    if (rich >= 0 && rich + 8 <= stub.length) c.add(sn, 'Rich header signature', 64 + rich, 8, 'XOR key ' + h0x(u32(stub, rich + 4, true), 8));
    var sig = await c.need(lfanew, 24, 'PE header');
    if (!at(sig, 0, [0x50, 0x45, 0, 0])) {
      var two = latin1(sig, 0, 2);
      c.add(null, 'Signature', lfanew, 4, /^(NE|LE|LX)$/.test(two) ? two + ' — older 16-bit / VxD format (not decoded)' : 'Expected PE\\0\\0', 'warn');
      return 'DOS executable' + (/^(NE|LE|LX)$/.test(two) ? ' (' + two + ')' : '');
    }
    c.add(null, 'PE signature', lfanew, 4, 'PE\\0\\0');
    var co = lfanew + 4, mach = u16(sig, 4, true), nsec = u16(sig, 6, true), ts = u32(sig, 8, true), optSz = u16(sig, 20, true), ch = u16(sig, 22, true);
    var cn = c.add(null, 'COFF header', co, 20, (PE_MACH[mach] || h0x(mach, 4)) + ' · ' + plural(nsec, 'section'), 'group'), C = fields(c, cn, co);
    C('Machine', 0, 2, h0x(mach, 4) + ' — ' + (PE_MACH[mach] || 'other')); C('Number of sections', 2, 2, nsec);
    C('Time stamp', 4, 4, ts ? fmtDate(ts * 1000) + ' (or a build hash)' : '0'); C('Symbol table at', 8, 4, h0x(u32(sig, 12, true), 8)); C('Number of symbols', 12, 4, u32(sig, 16, true));
    C('Optional header size', 16, 2, optSz); C('Characteristics', 18, 2, h0x(ch, 4) + ' — ' + flagList(ch, PE_CHAR));
    var oo = co + 20, plus = false, sub = 0, dirsInfo = [], magic = 0, clr = false;
    if (optSz >= 2) {
      var ob = await c.need(oo, Math.min(optSz, 240), 'Optional header');
      magic = u16(ob, 0, true); plus = magic === 0x20b;
      var on = c.add(null, 'Optional header', oo, optSz, magic === 0x20b ? 'PE32+' : magic === 0x10b ? 'PE32' : magic === 0x107 ? 'ROM' : 'unknown magic', 'group'), O = fields(c, on, oo);
      O('Magic', 0, 2, h0x(magic, 4) + ' — ' + (plus ? 'PE32+ (64-bit)' : magic === 0x10b ? 'PE32' : 'other'));
      if (ob.length >= 68) {
        O('Linker version', 2, 2, ob[2] + '.' + ob[3]); O('Size of code', 4, 4, fmtInt(u32(ob, 4, true))); O('Size of initialized data', 8, 4, fmtInt(u32(ob, 8, true)));
        O('Size of uninitialized data', 12, 4, fmtInt(u32(ob, 12, true))); O('Entry point (RVA)', 16, 4, h0x(u32(ob, 16, true), 8)); O('Base of code', 20, 4, h0x(u32(ob, 20, true), 8));
        if (!plus) { O('Base of data', 24, 4, h0x(u32(ob, 24, true), 8)); O('Image base', 28, 4, h0x(u32(ob, 28, true), 8)); }
        else O('Image base', 24, 8, u64hex(ob, 24, true));
        O('Section alignment', 32, 4, h0x(u32(ob, 32, true))); O('File alignment', 36, 4, h0x(u32(ob, 36, true)));
        O('OS version', 40, 4, u16(ob, 40, true) + '.' + u16(ob, 42, true)); O('Image version', 44, 4, u16(ob, 44, true) + '.' + u16(ob, 46, true));
        O('Subsystem version', 48, 4, u16(ob, 48, true) + '.' + u16(ob, 50, true)); O('Size of image', 56, 4, fmtInt(u32(ob, 56, true))); O('Size of headers', 60, 4, fmtInt(u32(ob, 60, true)));
        O('Checksum', 64, 4, h0x(u32(ob, 64, true), 8));
      }
      if (ob.length >= 72) {
        sub = u16(ob, 68, true);
        O('Subsystem', 68, 2, sub + ' — ' + (PE_SUB[sub] || 'other')); O('DLL characteristics', 70, 2, h0x(u16(ob, 70, true), 4) + ' — ' + (flagList(u16(ob, 70, true), PE_DLLCH) || 'none'));
      }
      var W = plus ? 8 : 4, base2 = 72, nrOff = base2 + 4 * W + 4, ddOff = nrOff + 4;
      if (ob.length >= nrOff + 4) {
        O('Stack reserve', base2, W, fmtSize(plus ? u64(ob, base2, true) : u32(ob, base2, true))); O('Stack commit', base2 + W, W, fmtSize(plus ? u64(ob, base2 + W, true) : u32(ob, base2 + W, true)));
        O('Heap reserve', base2 + 2 * W, W, fmtSize(plus ? u64(ob, base2 + 2 * W, true) : u32(ob, base2 + 2 * W, true))); O('Heap commit', base2 + 3 * W, W, fmtSize(plus ? u64(ob, base2 + 3 * W, true) : u32(ob, base2 + 3 * W, true)));
        var nr = u32(ob, nrOff, true);
        O('Data directory count', nrOff, 4, nr);
        var nd = Math.min(nr, 16, Math.floor((Math.min(optSz, ob.length) - ddOff) / 8));
        if (nd > 0) {
          var ddn = c.add(on, 'Data directories', oo + ddOff, nd * 8, '', 'group'), used = 0;
          for (var k = 0; k < nd; k++) {
            var rva = u32(ob, ddOff + k * 8, true), sz = u32(ob, ddOff + k * 8 + 4, true);
            if (rva || sz) used++;
            dirsInfo.push({ k: k, rva: rva, sz: sz, node: c.add(ddn, PE_DIRS[k], oo + ddOff + k * 8, 8, rva || sz ? (k === 4 ? 'file ' : 'RVA ') + h0x(rva, 8) + ', ' + fmtSize(sz) : '—') });
            if (k === 14 && rva) clr = true;
          }
          ddn.val = used + ' of ' + nd + ' used';
        }
      }
    }
    var so = oo + optSz, secs = [], maxEnd = so + nsec * 40;
    if (nsec) {
      if (nsec > 96 || so + nsec * 40 > c.size) c.add(null, 'Section table', so, 0, plural(nsec, 'section') + ' at ' + h0x(so) + ' don’t fit in the file', 'warn');
      else {
        var tb = await c.need(so, nsec * 40, 'Section table'), tn = c.add(null, 'Section table', so, nsec * 40, plural(nsec, 'section'), 'group');
        for (var s = 0; s < nsec; s++) {
          var q = s * 40, nm = clean(cstr(tb.subarray(q, q + 8), 0, 8), 12);
          var vs = u32(tb, q + 8, true), va = u32(tb, q + 12, true), rs = u32(tb, q + 16, true), rp = u32(tb, q + 20, true), sc = u32(tb, q + 36, true);
          secs.push({ va: va, vs: vs, rs: rs, rp: rp });
          var fl = flagList(sc, PE_SEC);
          var sn3 = c.add(tn, nm || '(no name)', so + q, 40, fmtSize(rs) + ' at ' + h0x(rp) + (fl ? ' · ' + ['code', 'execute', 'read', 'write'].filter(function (x) { return fl.indexOf(x) >= 0; }).join(' ') : ''), 'group');
          var S2 = fields(c, sn3, so + q);
          S2('Name', 0, 8, nm); S2('Virtual size', 8, 4, fmtInt(vs)); S2('Virtual address', 12, 4, h0x(va, 8)); S2('Raw size', 16, 4, fmtInt(rs)); S2('Raw data at', 20, 4, h0x(rp, 8));
          S2('Relocations at', 24, 4, h0x(u32(tb, q + 24, true), 8)); S2('Characteristics', 36, 4, h0x(sc, 8) + (fl ? ' — ' + fl : ''));
          if (rs && rp < c.size) { c.add(sn3, 'Section data', rp, Math.min(rs, c.size - rp), fmtSize(rs) + (rp + rs > c.size ? ' — cut off' : ''), rp + rs > c.size ? 'warn' : ''); maxEnd = Math.max(maxEnd, rp + rs); }
        }
      }
    }
    for (var di = 0; di < dirsInfo.length; di++) {
      var dd = dirsInfo[di];
      if (!dd.rva || dd.k === 4) { if (dd.k === 4 && dd.rva && dd.rva < c.size) { c.add(dd.node, 'Certificate data', dd.rva, Math.min(dd.sz, c.size - dd.rva), fmtSize(dd.sz)); maxEnd = Math.max(maxEnd, dd.rva + dd.sz); } continue; }
      for (var si = 0; si < secs.length; si++) {
        var sx = secs[si];
        if (dd.rva >= sx.va && dd.rva < sx.va + Math.max(sx.vs, sx.rs)) { var fo = sx.rp + dd.rva - sx.va; dd.node.val += ' → file ' + h0x(fo); if (fo < c.size) c.add(dd.node, 'Data', fo, Math.min(dd.sz, c.size - fo), fmtSize(dd.sz)); break; }
      }
    }
    if (maxEnd < c.size) c.add(null, 'Overlay', maxEnd, c.size - maxEnd, fmtSize(c.size - maxEnd) + ' appended after the image');
    return (plus ? 'PE32+' : magic === 0x10b ? 'PE32' : 'PE') + ' · ' + (PE_MACH[mach] || h0x(mach, 4)) + ' · ' + (ch & 0x2000 ? 'DLL' : 'EXE') + (sub ? ' · ' + (PE_SUB[sub] || 'subsystem ' + sub) : '') + (clr ? ' · .NET' : '') + ' · ' + plural(nsec, 'section');
  }

  // ---- RIFF (WAV, AVI, WebP, …) ----
  var WAV_FMT = { 1: 'PCM', 2: 'MS ADPCM', 3: 'IEEE float', 6: 'A-law', 7: 'µ-law', 0x11: 'IMA ADPCM', 0x55: 'MP3', 0xfffe: 'extensible' };
  var INFO = { INAM: 'Title', IART: 'Artist', IPRD: 'Album', ICMT: 'Comment', ICRD: 'Date', IGNR: 'Genre', ISFT: 'Software', ICOP: 'Copyright', IENG: 'Engineer', ITRK: 'Track' };
  async function riffChunks(c, parent, off, end, le, depth, st) {
    var n = 0;
    while (off + 8 <= end && n < 20000) {
      await c.tick();
      var h = await c.need(off, 8, 'Chunk header'), id = str4(h, 0), len = u32(h, 4, le), dEnd = off + 8 + len;
      var bad = dEnd > end, node = c.add(parent, id, off, (bad ? end : Math.min(end, dEnd + (len & 1))) - off, '', 'group');
      c.add(node, 'Chunk ID', off, 4, id); c.add(node, 'Size', off + 4, 4, fmtInt(len));
      if (bad) { node.kind = 'warn'; node.val = 'Size ' + fmtInt(len) + ' runs past its container'; c.add(node, 'Data (cut off)', off + 8, Math.max(0, end - off - 8), '', 'warn'); break; }
      if ((id === 'LIST' || id === 'RIFF') && len >= 4 && depth < 8) {
        var lt = str4(await c.need(off + 8, 4, 'List type'), 0);
        node.name = id + ' ' + lt; c.add(node, 'List type', off + 8, 4, lt);
        node.val = { INFO: 'Info tags', hdrl: 'Headers', strl: 'Stream', movi: 'Movie data', odml: 'OpenDML', adtl: 'Associated data' }[lt] || '';
        var prevList = st.list; st.list = lt;
        await riffChunks(c, node, off + 12, dEnd, le, depth + 1, st);
        st.list = prevList;
      } else {
        var F = fields(c, node, off + 8), small = len <= 4096 ? await c.need(off + 8, len, id) : null;
        c.add(node, 'Data', off + 8, len, fmtSize(len));
        if (id === 'fmt ' && small && len >= 16) {
          var tag = u16(small, 0, le), ch = u16(small, 2, le), rate = u32(small, 4, le), br = u32(small, 8, le), bits = u16(small, 14, le);
          if (tag === 0xfffe && len >= 40) tag = u16(small, 24, le);
          F('Format', 0, 2, h0x(u16(small, 0, le), 4) + ' — ' + (WAV_FMT[u16(small, 0, le)] || 'other') + (u16(small, 0, le) === 0xfffe ? ' (' + (WAV_FMT[tag] || h0x(tag, 4)) + ')' : ''));
          F('Channels', 2, 2, ch); F('Sample rate', 4, 4, fmtInt(rate) + ' Hz'); F('Byte rate', 8, 4, fmtInt(br) + ' B/s'); F('Block align', 12, 2, u16(small, 12, le)); F('Bits per sample', 14, 2, bits);
          if (len >= 18) F('Extra size', 16, 2, u16(small, 16, le));
          if (u16(small, 0, le) === 0xfffe && len >= 40) { F('Valid bits', 18, 2, u16(small, 18, le)); F('Channel mask', 20, 4, h0x(u32(small, 20, le), 8)); F('Sub-format', 24, 16, guid(small, 24, true)); }
          st.fmt = { tag: tag, ch: ch, rate: rate, br: br, bits: bits };
          node.val = (WAV_FMT[tag] || 'format ' + tag) + ', ' + ch + ' ch, ' + fmtInt(rate) + ' Hz, ' + bits + '-bit';
        } else if (id === 'data') {
          st.data = len;
          node.val = fmtSize(len) + (st.fmt && st.fmt.br ? ', ' + fmtDur(len / st.fmt.br) : '');
        } else if (id === 'fact' && small && len >= 4) node.val = fmtInt(u32(small, 0, le)) + ' samples';
        else if (st.list === 'INFO' && small) { node.name = id; node.val = (INFO[id] ? INFO[id] + ': ' : '') + clean(latin1(small, 0, len).replace(/\0+$/, ''), 120); }
        else if (id === 'avih' && small && len >= 40) {
          var us = u32(small, 0, le);
          F('Microseconds per frame', 0, 4, fmtInt(us)); F('Total frames', 16, 4, fmtInt(u32(small, 16, le))); F('Streams', 24, 4, u32(small, 24, le));
          F('Width', 32, 4, u32(small, 32, le)); F('Height', 36, 4, u32(small, 36, le));
          node.val = u32(small, 32, le) + ' × ' + u32(small, 36, le) + (us ? ', ' + (Math.round(1e8 / us) / 100) + ' fps' : '');
          st.video = node.val;
        } else if (id === 'strh' && small && len >= 8) node.val = str4(small, 0) + ' ' + str4(small, 4);
        else if (id === 'VP8X' && small && len >= 10) { var cw = 1 + u24(small, 4, true), chh = 1 + u24(small, 7, true); F('Flags', 0, 1, flagList(small[0], { 2: 'animation', 4: 'XMP', 8: 'Exif', 16: 'alpha', 32: 'ICC' }) || 'none'); F('Canvas width', 4, 3, cw); F('Canvas height', 7, 3, chh); node.val = cw + ' × ' + chh; st.dim = node.val; }
        else if (id === 'VP8 ' && small && len >= 10 && at(small, 3, [0x9d, 0x01, 0x2a])) { node.val = 'lossy, ' + (u16(small, 6, true) & 0x3fff) + ' × ' + (u16(small, 8, true) & 0x3fff); st.dim = st.dim || node.val; }
        else if (id === 'VP8L' && small && len >= 5 && small[0] === 0x2f) { var bb = u32(small, 1, true); node.val = 'lossless, ' + ((bb & 0x3fff) + 1) + ' × ' + (((bb >> 14) & 0x3fff) + 1); st.dim = st.dim || node.val; }
      }
      off = dEnd + (len & 1);
      n++;
    }
    if (off < end && end - off < 8 && depth === 0) c.add(parent, 'Leftover bytes', off, end - off, fmtSize(end - off), 'warn');
  }
  async function pRIFF(c) {
    var h = await c.need(0, 12, 'RIFF header'), id = str4(h, 0), le = id !== 'RIFX', rs = u32(h, 4, le), form = str4(h, 8);
    var end = Math.min(c.size, 8 + rs), top = c.add(null, id + ' ' + form, 0, end, { WAVE: 'WAVE audio', 'AVI ': 'AVI video', WEBP: 'WebP image', RMID: 'MIDI', ACON: 'animated cursor' }[form] || '', 'group');
    c.add(top, 'Chunk ID', 0, 4, id + (le ? '' : ' (big-endian)'));
    c.add(top, 'Size', 4, 4, fmtInt(rs) + (8 + rs === c.size ? ' ✓' : ' (file is ' + fmtInt(c.size) + ' bytes)'), 8 + rs > c.size ? 'warn' : '');
    c.add(top, 'Form type', 8, 4, form);
    var st = { fmt: null, data: 0 };
    await riffChunks(c, top, 12, end, le, 0, st);
    if (8 + rs < c.size) c.add(null, 'After RIFF', 8 + rs, c.size - 8 - rs, fmtSize(c.size - 8 - rs) + ' of extra data', 'warn');
    if (form === 'WAVE' && st.fmt) return (WAV_FMT[st.fmt.tag] || 'WAVE') + ' · ' + st.fmt.ch + ' ch · ' + fmtInt(st.fmt.rate) + ' Hz · ' + st.fmt.bits + '-bit' + (st.data && st.fmt.br ? ' · ' + fmtDur(st.data / st.fmt.br) : '');
    if (form === 'WEBP') return 'WebP' + (st.dim ? ' · ' + st.dim : '');
    if (form === 'AVI ') return 'AVI' + (st.video ? ' · ' + st.video : '');
    return 'RIFF ' + form;
  }

  // ---- ISO BMFF (MP4, MOV, M4A, HEIF, AVIF, 3GP) ----
  var MP4_CONT = { moov: 1, trak: 1, edts: 1, mdia: 1, minf: 1, dinf: 1, stbl: 1, mvex: 1, moof: 1, traf: 1, mfra: 1, udta: 1, ilst: 1, sinf: 1, schi: 1, tref: 1, iprp: 1, ipco: 1, gmhd: 1, tapt: 1, clip: 1, matt: 1, wave: 1, meco: 1, rinf: 1 };
  var MP4_NAME = {
    ftyp: 'File type', styp: 'Segment type', moov: 'Movie', mvhd: 'Movie header', trak: 'Track', tkhd: 'Track header', mdia: 'Media', mdhd: 'Media header',
    hdlr: 'Handler', minf: 'Media info', vmhd: 'Video header', smhd: 'Sound header', dinf: 'Data info', dref: 'Data references', stbl: 'Sample table',
    stsd: 'Sample descriptions', stts: 'Time-to-sample', stss: 'Sync samples', ctts: 'Composition offsets', stsc: 'Sample-to-chunk', stsz: 'Sample sizes',
    stco: 'Chunk offsets', co64: 'Chunk offsets (64-bit)', mdat: 'Media data', free: 'Free space', skip: 'Free space', wide: 'Padding', udta: 'User data',
    meta: 'Metadata', ilst: 'Item list', edts: 'Edits', elst: 'Edit list', mvex: 'Movie extends', moof: 'Movie fragment', mfhd: 'Fragment header',
    traf: 'Track fragment', tfhd: 'Track fragment header', trun: 'Track run', sidx: 'Segment index', uuid: 'Extension', pssh: 'Protection',
    iinf: 'Item info', infe: 'Item', iloc: 'Item locations', pitm: 'Primary item', iprp: 'Item properties', ipco: 'Properties', ispe: 'Image size',
    ipma: 'Property links', avcC: 'AVC config', hvcC: 'HEVC config', av1C: 'AV1 config', esds: 'Stream descriptor', colr: 'Color', pasp: 'Pixel aspect',
    btrt: 'Bitrate', data: 'Value', tref: 'Track references', sgpd: 'Sample groups', sbgp: 'Sample-to-group', iref: 'Item references',
  };
  var FULL = { mvhd: 1, tkhd: 1, mdhd: 1, hdlr: 1, vmhd: 1, smhd: 1, dref: 1, stsd: 1, stts: 1, stss: 1, ctts: 1, stsc: 1, stsz: 1, stco: 1, co64: 1, elst: 1, tfhd: 1, trun: 1, iinf: 1, iloc: 1, pitm: 1, ispe: 1, ipma: 1, sidx: 1, pssh: 1 };
  var ITEM = { '©nam': 'Title', '©ART': 'Artist', '©alb': 'Album', '©day': 'Year', '©too': 'Encoder', '©cmt': 'Comment', '©gen': 'Genre', '©wrt': 'Composer', aART: 'Album artist', covr: 'Cover art', trkn: 'Track', disk: 'Disc', desc: 'Description', cprt: 'Copyright' };
  var VISUAL = { avc1: 1, avc3: 1, hvc1: 1, hev1: 1, mp4v: 1, av01: 1, vp08: 1, vp09: 1, encv: 1, jpeg: 1, mjpg: 1, s263: 1, dvh1: 1, dvhe: 1, apcn: 1, apch: 1, ap4h: 1 };
  var AUDIO = { mp4a: 1, 'ac-3': 1, 'ec-3': 1, Opus: 1, fLaC: 1, alac: 1, enca: 1, samr: 1, sawb: 1, lpcm: 1, sowt: 1, twos: 1, ulaw: 1, alaw: 1, 'mp3 ': 1 };
  function macTime(s) { return s ? fmtDate((s - 2082844800) * 1000) : '0'; }
  function mp4Lang(v) { return v ? String.fromCharCode(((v >> 10) & 31) + 0x60, ((v >> 5) & 31) + 0x60, (v & 31) + 0x60) : ''; }
  async function mp4Boxes(c, parent, off, end, depth, st, ptype) {
    var n = 0;
    while (off + 8 <= end && n < 100000) {
      await c.tick();
      var h = await c.need(off, Math.min(16, end - off), 'Box header');
      var size = u32(h, 0), type = str4(h, 4), hdr = 8, raw = size;
      if (size === 1) { if (h.length < 16) throw new Trunc('64-bit box size', off); size = u64(h, 8); hdr = 16; }
      else if (size === 0) size = end - off;
      var bad = size < hdr || off + size > end, len = bad ? (size < hdr ? Math.min(8, end - off) : end - off) : size;
      var node = c.add(parent, type, off, len, MP4_NAME[type] || (ptype === 'ilst' ? ITEM[type] || '' : ''), 'group');
      c.add(node, 'Size', off, 4, raw === 1 ? '1 — 64-bit size follows' : raw === 0 ? '0 — to the end' : fmtInt(raw));
      c.add(node, 'Type', off + 4, 4, type);
      if (hdr === 16) c.add(node, 'Large size', off + 8, 8, fmtInt(size));
      if (bad) {
        node.kind = 'warn'; node.val = size < hdr ? 'Size ' + fmtInt(size) + ' is too small' : 'Size ' + fmtInt(size) + ' runs past its parent';
        if (size < hdr) break;
      }
      var s = off + hdr, e = off + len;
      if (type === 'uuid' && e - s >= 16) { c.add(node, 'User type', s, 16, hexOf(await c.need(s, 16, 'uuid'))); s += 16; }
      if (depth < 16) await mp4Decode(c, node, type, s, e, depth, st, ptype);
      if (bad) break;
      off += size; n++;
    }
  }
  async function mp4Decode(c, node, type, s, e, depth, st, ptype) {
    var len = e - s, F = fields(c, node, s);
    if (ptype === 'stsd') return mp4Sample(c, node, type, s, e, depth, st);
    if (ptype === 'ilst' || MP4_CONT[type]) { if (ptype === 'ilst') node.val = ITEM[type] || type; return mp4Boxes(c, node, s, e, depth + 1, st, type); }
    if (type === 'meta') {
      var mb = await c.read(s, 8), full = mb.length >= 8 && u32(mb, 0) === 0;
      if (full) F('Version / flags', 0, 4, '0');
      return mp4Boxes(c, node, full ? s + 4 : s, e, depth + 1, st, 'meta');
    }
    if (type === 'mdat' || type === 'free' || type === 'skip' || type === 'wide') { node.val = (MP4_NAME[type] || '') + ', ' + fmtSize(len); if (type === 'mdat') st.mdat += len; return; }
    var b = await c.read(s, Math.min(len, 4096));
    if (FULL[type] && b.length >= 4) F('Version / flags', 0, 4, b[0] + ' / ' + h0x(u24(b, 1, false), 6));
    var v = b[0];
    if ((type === 'ftyp' || type === 'styp') && b.length >= 8) {
      var br = [];
      for (var i = 8; i + 4 <= b.length && br.length < 32; i += 4) br.push(str4(b, i));
      F('Major brand', 0, 4, str4(b, 0)); F('Minor version', 4, 4, u32(b, 4)); if (br.length) F('Compatible brands', 8, br.length * 4, br.join(', '));
      node.val = str4(b, 0) + (br.length ? ' (' + br.join(', ') + ')' : '');
      if (!st.brand) st.brand = str4(b, 0);
    } else if (type === 'mvhd' && b.length >= (v ? 112 : 100)) {
      var ts, du;
      if (v) { F('Created', 4, 8, macTime(u64(b, 4))); F('Modified', 12, 8, macTime(u64(b, 12))); ts = u32(b, 20); du = u64(b, 24); F('Timescale', 20, 4, fmtInt(ts) + ' per second'); F('Duration', 24, 8, fmtInt(du) + (ts ? ' — ' + fmtDur(du / ts) : '')); }
      else { F('Created', 4, 4, macTime(u32(b, 4))); F('Modified', 8, 4, macTime(u32(b, 8))); ts = u32(b, 12); du = u32(b, 16); F('Timescale', 12, 4, fmtInt(ts) + ' per second'); F('Duration', 16, 4, fmtInt(du) + (ts ? ' — ' + fmtDur(du / ts) : '')); }
      var ro = v ? 32 : 20;
      F('Rate', ro, 4, u32(b, ro) / 65536); F('Volume', ro + 4, 2, u16(b, ro + 4) / 256); F('Next track ID', v ? 108 : 96, 4, u32(b, v ? 108 : 96));
      if (ts) { st.dur = du / ts; node.val = fmtDur(du / ts); }
    } else if (type === 'tkhd' && b.length >= (v ? 92 : 84)) {
      var id = v ? u32(b, 20) : u32(b, 12), wo = v ? 88 : 76;
      F('Flags', 1, 3, flagList(u24(b, 1, false), { 1: 'enabled', 2: 'in movie', 4: 'in preview' }) || 'none'); F('Track ID', v ? 20 : 12, 4, id);
      F('Duration', v ? 28 : 20, v ? 8 : 4, fmtInt(v ? u64(b, 28) : u32(b, 20)));
      var tw = u32(b, wo) / 65536, th = u32(b, wo + 4) / 65536;
      F('Width', wo, 4, tw); F('Height', wo + 4, 4, th);
      node.val = 'track ' + id + (tw ? ', ' + tw + ' × ' + th : '');
      st.track = { id: id, w: tw, h: th };
      st.tracks.push(st.track);
    } else if (type === 'mdhd' && b.length >= (v ? 34 : 22)) {
      var mts = v ? u32(b, 20) : u32(b, 12), mdu = v ? u64(b, 24) : u32(b, 16), lang = mp4Lang(u16(b, v ? 32 : 20));
      F('Timescale', v ? 20 : 12, 4, fmtInt(mts)); F('Duration', v ? 24 : 16, v ? 8 : 4, fmtInt(mdu) + (mts ? ' — ' + fmtDur(mdu / mts) : '')); F('Language', v ? 32 : 20, 2, lang);
      node.val = (mts ? fmtDur(mdu / mts) : '') + (lang && lang !== 'und' ? ', ' + lang : '');
    } else if (type === 'hdlr' && b.length >= 24) {
      var ht = str4(b, 8), nm = cstr(b, 24, 200);
      F('Handler type', 8, 4, ht + ' — ' + ({ vide: 'video', soun: 'sound', meta: 'metadata', hint: 'hint', text: 'text', subt: 'subtitles', pict: 'picture', mdir: 'iTunes metadata' }[ht] || 'other'));
      if (nm) F('Name', 24, Math.min(len - 24, nm.length + 1), clean(nm, 80));
      node.val = ht + (nm ? ' — ' + clean(nm, 40) : '');
      if (st.track && !st.track.handler) st.track.handler = ht;
    } else if (type === 'stsd' && b.length >= 8) {
      F('Entry count', 4, 4, u32(b, 4));
      return mp4Boxes(c, node, s + 8, e, depth + 1, st, 'stsd');
    } else if ((type === 'stts' || type === 'stss' || type === 'stco' || type === 'co64' || type === 'stsc' || type === 'ctts' || type === 'elst') && b.length >= 8) {
      F('Entry count', 4, 4, fmtInt(u32(b, 4))); node.val = plural(u32(b, 4), 'entry', 'entries');
    } else if (type === 'stsz' && b.length >= 12) {
      F('Sample size', 4, 4, u32(b, 4) || '0 — varies'); F('Sample count', 8, 4, fmtInt(u32(b, 8))); node.val = plural(u32(b, 8), 'sample');
    } else if (type === 'ispe' && b.length >= 12) { node.val = u32(b, 4) + ' × ' + u32(b, 8); F('Width', 4, 4, u32(b, 4)); F('Height', 8, 4, u32(b, 8)); st.dim = st.dim || node.val; }
    else if (type === 'pitm' && b.length >= 6) node.val = 'item ' + (v ? u32(b, 4) : u16(b, 4));
    else if (type === 'iinf' && b.length >= 6) {
      var cnt = v ? u32(b, 4) : u16(b, 4);
      F('Entry count', 4, v ? 4 : 2, cnt);
      node.val = plural(cnt, 'item');
      return mp4Boxes(c, node, s + (v ? 8 : 6), e, depth + 1, st, 'iinf');
    } else if (type === 'infe' && b.length >= 12 && v >= 2) {
      node.val = 'item ' + (v === 2 ? u16(b, 4) : u32(b, 4)) + ', ' + str4(b, v === 2 ? 8 : 10);
    } else if (type === 'data' && b.length >= 8) {
      var dt = u32(b, 0);
      F('Type', 0, 4, dt + ({ 0: ' — binary', 1: ' — UTF-8', 13: ' — JPEG', 14: ' — PNG', 21: ' — integer' }[dt] || ''));
      if (dt === 1) { node.val = clean(utf8s(b.subarray(8)), 120); F('Value', 8, len - 8, node.val); }
      else if (dt === 13 || dt === 14) node.val = (dt === 13 ? 'JPEG' : 'PNG') + ', ' + fmtSize(len - 8);
      else node.val = hexBytes(b.subarray(8), 8);
    }
  }
  async function mp4Sample(c, node, type, s, e, depth, st) {
    var b = await c.read(s, Math.min(e - s, 128)), F = fields(c, node, s);
    if (VISUAL[type] && b.length >= 78) {
      var w = u16(b, 24), h = u16(b, 26), comp = b[42] ? latin1(b, 43, Math.min(b[42], 31)) : '';
      F('Width', 24, 2, w); F('Height', 26, 2, h); if (comp) F('Compressor', 42, 32, clean(comp, 40)); F('Depth', 74, 2, u16(b, 74));
      node.val = 'video, ' + w + ' × ' + h;
      if (st.track) st.track.codec = type;
      return mp4Boxes(c, node, s + 78, e, depth + 1, st, type);
    }
    if (AUDIO[type] && b.length >= 28) {
      var ver = u16(b, 8), ch = u16(b, 16), rate = u32(b, 24) / 65536;
      F('Channels', 16, 2, ch); F('Sample size', 18, 2, u16(b, 18)); F('Sample rate', 24, 4, fmtInt(rate) + ' Hz');
      node.val = 'audio, ' + ch + ' ch, ' + fmtInt(rate) + ' Hz';
      if (st.track) st.track.codec = type;
      var skip = ver === 1 ? 44 : ver === 2 ? 64 : 28;
      return mp4Boxes(c, node, s + skip, e, depth + 1, st, type);
    }
    node.val = 'sample entry';
  }
  async function pMP4(c) {
    var st = { brand: '', dur: 0, tracks: [], track: null, mdat: 0, dim: '' };
    await mp4Boxes(c, null, 0, c.size, 0, st, '');
    var parts = [st.brand ? 'ISO media (' + st.brand.trim() + ')' : 'QuickTime / ISO media'];
    if (st.dur) parts.push(fmtDur(st.dur));
    st.tracks.forEach(function (t) {
      if (t.handler === 'vide') parts.push((t.codec || 'video') + (t.w ? ' ' + t.w + ' × ' + t.h : ''));
      else if (t.handler === 'soun') parts.push((t.codec || 'audio').trim());
    });
    if (st.dim) parts.push(st.dim);
    return parts.join(' · ');
  }

  // ---- PDF (header, xref tables / streams, trailers, incremental updates) ----
  function pdfDictEnd(s, i) {
    var d = 0, k = s.indexOf('<<', i);
    if (k < 0) return [-1, -1];
    for (var j = k; j < s.length - 1; j++) {
      if (s[j] === '<' && s[j + 1] === '<') { d++; j++; }
      else if (s[j] === '>' && s[j + 1] === '>') { d--; j++; if (!d) return [k, j + 1]; }
    }
    return [k, -1];
  }
  function pdfKeys(dict) {
    var out = [], re = /\/(Size|Root|Info|ID|Prev|Encrypt|XRefStm|Type|W|Index|Filter|Length|Linearized|N|L|O|E|T|H)\b\s*((?:\d+\s+\d+\s+R)|(?:\[[^\]]{0,300}\])|(?:\/[^\s/<>\[\]()]+)|(?:-?\d+(?:\.\d+)?)|(?:<<))?/g, m;
    while ((m = re.exec(dict)) && out.length < 40) out.push([m[1], (m[2] || '').replace(/\s+/g, ' ').trim()]);
    return out;
  }
  async function pPDF(c) {
    var head = await c.read(0, Math.min(c.size, 2048)), hs = latin1(head, 0, head.length), p = hs.indexOf('%PDF-');
    if (p < 0) { c.add(null, 'No header', 0, 0, 'No %PDF- header in the first 2 KB', 'warn'); return ''; }
    var ver = (/^%PDF-(\d\.\d)/.exec(hs.slice(p)) || [0, '?'])[1], eol = hs.slice(p).search(/[\r\n]/);
    if (p > 0) c.add(null, 'Leading bytes', 0, p, fmtSize(p) + ' before the header', 'warn');
    c.add(null, 'Header', p, eol > 0 ? eol : 8, '%PDF-' + ver);
    var bm = /[\r\n]+(%[^\r\n]{1,64})/.exec(hs.slice(p));
    if (bm && /[\x80-\xff]/.test(bm[1])) c.add(null, 'Binary marker', p + bm.index + bm[0].length - bm[1].length, bm[1].length, 'tells tools this file holds binary data');
    var lin = hs.indexOf('/Linearized');
    if (lin >= 0) {
      var ld = pdfDictEnd(hs, hs.lastIndexOf('<<', lin));
      var ln = c.add(null, 'Linearization dictionary', ld[0], ld[1] > 0 ? ld[1] - ld[0] : 12, 'optimized for the web', 'group');
      if (ld[1] > 0) pdfKeys(hs.slice(ld[0], ld[1])).forEach(function (kv) { c.add(ln, '/' + kv[0], ld[0], ld[1] - ld[0], kv[1]); });
    }
    var tn = Math.min(c.size, 4096), t0 = c.size - tn, tail = await c.read(t0, tn), ts = latin1(tail, 0, tail.length);
    var eofs = 0, ei = ts.indexOf('%%EOF');
    while (ei >= 0) { eofs++; ei = ts.indexOf('%%EOF', ei + 5); }
    var sx = ts.lastIndexOf('startxref');
    if (sx < 0) { c.add(null, 'No startxref', c.size, 0, 'No startxref near the end — the file may be cut off', 'warn'); return 'PDF ' + ver + ' · damaged'; }
    var mm = /^startxref\s+(\d+)/.exec(ts.slice(sx)), xref = mm ? +mm[1] : -1;
    c.add(null, 'startxref', t0 + sx, mm ? mm[0].length : 9, xref >= 0 ? h0x(xref) + ' (' + fmtInt(xref) + ')' : 'no number', xref >= 0 ? '' : 'warn');
    var le2 = ts.lastIndexOf('%%EOF');
    if (le2 >= 0) { c.add(null, '%%EOF', t0 + le2, 5, 'end of file marker'); if (t0 + le2 + 7 < c.size) c.add(null, 'After %%EOF', t0 + le2 + 5, c.size - t0 - le2 - 5, fmtSize(c.size - t0 - le2 - 5)); }
    var seen = {}, sec = 0, cur = xref, info = { size: 0, enc: false, objs: 0 };
    while (cur >= 0 && sec < 32 && !seen[cur]) {
      seen[cur] = 1; sec++;
      await c.tick();
      if (cur >= c.size) { c.add(null, 'Cross-reference', cur, 0, 'Offset ' + h0x(cur) + ' is past the end', 'warn'); break; }
      var w = await c.read(cur, Math.min(4 << 20, c.size - cur)), ws = latin1(w, 0, w.length), prev = -1, label = sec === 1 ? 'Cross-reference (latest)' : 'Cross-reference (update ' + (sec - 1) + ' back)';
      if (/^\s*xref/.test(ws)) {
        var xn = c.add(null, label, cur, 0, 'table', 'group'), pos = ws.indexOf('xref') + 4, ent = 0, listed = 0, re = /\s*(\d+)\s+(\d+)\s*[\r\n]+/y, ere = /(\d{10}) (\d{5}) ([nf])\s{1,2}/y, m2;
        for (;;) {
          re.lastIndex = pos;
          if (!(m2 = re.exec(ws))) break;
          var first = +m2[1], count = +m2[2], sub = c.add(xn, 'Objects ' + first + '–' + (first + count - 1), cur + pos, 0, plural(count, 'entry', 'entries'), 'group');
          pos = re.lastIndex;
          for (var k = 0; k < count; k++) {
            ere.lastIndex = pos;
            var e2 = ere.exec(ws);
            if (!e2) { c.add(sub, 'Bad entry', cur + pos, 20, 'Expected “nnnnnnnnnn ggggg n”', 'warn'); break; }
            if (listed < 400) { c.add(sub, 'obj ' + (first + k), cur + pos, 20, e2[3] === 'n' ? 'at ' + h0x(+e2[1]) + (+e2[2] ? ', gen ' + +e2[2] : '') : 'free'); listed++; }
            if (e2[3] === 'n') info.objs++;
            pos = ere.lastIndex; ent++;
            if ((k & 1023) === 1023) await c.tick();
          }
          sub.len = cur + pos - sub.off;
          if (k < count) break;
        }
        if (listed < ent) c.add(xn, '…', cur + pos, 0, fmtInt(ent - listed) + ' more entries not listed');
        var ti = ws.indexOf('trailer', pos);
        if (ti >= 0 && ti < pos + 64) {
          var de = pdfDictEnd(ws, ti), tr = c.add(null, sec === 1 ? 'Trailer' : 'Trailer (update ' + (sec - 1) + ' back)', cur + ti, de[1] > 0 ? de[1] - ti : 7, '', 'group');
          if (de[1] > 0) pdfKeys(ws.slice(de[0], de[1])).forEach(function (kv) {
            c.add(tr, '/' + kv[0], cur + ti, de[1] - ti, kv[1]);
            if (kv[0] === 'Prev') prev = +kv[1];
            if (kv[0] === 'Size' && !info.size) info.size = +kv[1];
            if (kv[0] === 'Encrypt') info.enc = true;
          });
          tr.val = (tr.kids || []).filter(function (n2) { return /Root|Size|Info/.test(n2.name); }).map(function (n2) { return n2.name + ' ' + n2.val; }).join(', ');
          xn.len = ti;
        } else { xn.len = pos; c.add(xn, 'No trailer', cur + pos, 0, 'No trailer dictionary after the table', 'warn'); }
        xn.val = plural(ent, 'entry', 'entries');
      } else if (/^\s*\d+\s+\d+\s+obj/.test(ws)) {
        var dd = pdfDictEnd(ws, 0), on = c.add(null, label, cur, dd[1] > 0 ? dd[1] : 16, 'stream', 'group');
        if (dd[1] > 0) pdfKeys(ws.slice(dd[0], dd[1])).forEach(function (kv) {
          c.add(on, '/' + kv[0], cur + dd[0], dd[1] - dd[0], kv[1]);
          if (kv[0] === 'Prev') prev = +kv[1];
          if (kv[0] === 'Size' && !info.size) info.size = +kv[1];
          if (kv[0] === 'Encrypt') info.enc = true;
        });
        on.val = 'cross-reference stream' + (info.size ? ', /Size ' + info.size : '');
      } else { c.add(null, 'Cross-reference', cur, 16, 'startxref points to ' + h0x(cur) + ', which isn’t an xref section', 'warn'); break; }
      cur = prev;
    }
    return 'PDF ' + ver + (info.size ? ' · ' + plural(info.size, 'object') : '') + (sec > 1 ? ' · ' + plural(sec - 1, 'update') : '') + (lin >= 0 ? ' · linearized' : '') + (info.enc ? ' · encrypted' : '') + (eofs > 1 ? ' · ' + eofs + ' %%EOF markers' : '');
  }

  // ---- SQLite (header, page 1 b-tree, schema rows) ----
  function sqVarint(b, o) {
    var v = 0;
    for (var i = 0; i < 8; i++) { if (o + i >= b.length) return null; var x = b[o + i]; v = v * 128 + (x & 0x7f); if (!(x & 0x80)) return [v, i + 1]; }
    if (o + 8 >= b.length) return null;
    return [v * 256 + b[o + 8], 9];
  }
  function sqRecord(r, enc) {
    var h = sqVarint(r, 0);
    if (!h || h[0] > r.length) return null;
    var types = [], p = h[1], vals = [];
    while (p < h[0] && types.length < 64) { var t = sqVarint(r, p); if (!t) return null; types.push(t[0]); p += t[1]; }
    var d = h[0];
    for (var i = 0; i < types.length; i++) {
      var ty = types[i], sz = ty >= 12 ? Math.floor((ty - 12) / 2) : [0, 1, 2, 3, 4, 6, 8, 8, 0, 0, 0, 0][ty];
      if (d + sz > r.length) { vals.push(null); d += sz; continue; }
      if (ty === 0) vals.push(null);
      else if (ty >= 1 && ty <= 6) { var v = 0; for (var k = 0; k < sz; k++) v = v * 256 + r[d + k]; if (r[d] & 0x80) v -= Math.pow(2, sz * 8); vals.push(v); }
      else if (ty === 8 || ty === 9) vals.push(ty - 8);
      else if (ty === 7) vals.push(new DataView(r.buffer, r.byteOffset + d, 8).getFloat64(0, false));
      else if (ty >= 13 && ty % 2) vals.push(enc === 2 ? utf16s(r.subarray(d, d + sz), true) : enc === 3 ? utf16s(r.subarray(d, d + sz), false) : utf8s(r.subarray(d, d + sz)));
      else vals.push('[blob ' + sz + ' B]');
      d += sz;
    }
    return vals;
  }
  async function sqPage(c, parent, pg, ps, usable, enc, rows, st, depth) {
    if (depth > 8 || st.seen[pg] || rows.length >= 2000 || !(pg >= 1)) return;
    st.seen[pg] = 1; st.pages++;
    if (st.pages > 256) return;
    var base = (pg - 1) * ps;
    if (base + ps > c.size) { c.add(parent, 'Page ' + pg, base, 0, 'Past the end of the file', 'warn'); return; }
    var b = await c.need(base, ps, 'Page ' + pg), ho = pg === 1 ? 100 : 0, type = b[ho], ncell = u16(b, ho + 3), interior = type === 2 || type === 5, hl = interior ? 12 : 8;
    if (pg === 1) {
      var bn = c.add(parent, 'Page 1 b-tree header', ho, hl, { 2: 'interior index', 5: 'interior table', 10: 'leaf index', 13: 'leaf table' }[type] || 'unknown type ' + type, 'group'), B = fields(c, bn, ho);
      B('Page type', 0, 1, type + ' — ' + ({ 2: 'interior index', 5: 'interior table', 10: 'leaf index', 13: 'leaf table' }[type] || 'unknown')); B('First freeblock', 1, 2, u16(b, ho + 1)); B('Cells', 3, 2, ncell); B('Cell content start', 5, 2, u16(b, ho + 5) || 65536); B('Fragmented free bytes', 7, 1, b[ho + 7]);
      if (interior) B('Right-most child page', 8, 4, u32(b, ho + 8));
    }
    if (type !== 5 && type !== 13) return;
    for (var i = 0; i < Math.min(ncell, 2000); i++) {
      var cp = u16(b, ho + hl + 2 * i);
      if (cp < ho + hl || cp >= ps) continue;
      if (type === 5) { await sqPage(c, parent, u32(b, cp), ps, usable, enc, rows, st, depth + 1); continue; }
      var pl = sqVarint(b, cp); if (!pl) continue;
      var rid = sqVarint(b, cp + pl[1]); if (!rid) continue;
      var p0 = cp + pl[1] + rid[1], X = usable - 35, local = pl[0];
      if (pl[0] > X) { var M = Math.floor((usable - 12) * 32 / 255) - 23, K = M + (pl[0] - M) % (usable - 4); local = K <= X ? K : M; }
      var rec = sqRecord(b.subarray(p0, Math.min(ps, p0 + local)), enc);
      if (rec) rows.push({ off: base + cp, len: (p0 - cp) + local + (local < pl[0] ? 4 : 0), v: rec, page: pg });
    }
    if (type === 5) await sqPage(c, parent, u32(b, ho + 8), ps, usable, enc, rows, st, depth + 1);
  }
  async function pSQLite(c) {
    var h = await c.need(0, 100, 'Database header'), hn = c.add(null, 'Database header', 0, 100, '', 'group'), F = fields(c, hn, 0);
    var ps = u16(h, 16); if (ps === 1) ps = 65536;
    var okPs = ps >= 512 && ps <= 65536 && (ps & (ps - 1)) === 0, pages = u32(h, 28), enc = u32(h, 56), ver = u32(h, 96);
    F('Magic', 0, 16, '“SQLite format 3”'); F('Page size', 16, 2, fmtInt(ps) + ' bytes' + (okPs ? '' : ' — invalid'), okPs ? '' : 'warn');
    F('Write version', 18, 1, h[18] === 2 ? '2 — WAL' : h[18] + ' — rollback journal'); F('Read version', 19, 1, h[19] === 2 ? '2 — WAL' : h[19] + ' — rollback journal');
    F('Reserved bytes per page', 20, 1, h[20]); F('Max payload fraction', 21, 1, h[21]); F('Min payload fraction', 22, 1, h[22]); F('Leaf payload fraction', 23, 1, h[23]);
    F('File change counter', 24, 4, fmtInt(u32(h, 24))); F('Database size', 28, 4, plural(pages, 'page') + ' → ' + fmtSize(pages * ps) + (pages * ps === c.size ? ' ✓' : ' (file is ' + fmtSize(c.size) + ')'));
    F('First freelist trunk page', 32, 4, u32(h, 32)); F('Freelist pages', 36, 4, u32(h, 36)); F('Schema cookie', 40, 4, u32(h, 40)); F('Schema format', 44, 4, u32(h, 44));
    F('Default cache size', 48, 4, u32(h, 48)); F('Largest root b-tree page', 52, 4, u32(h, 52) ? u32(h, 52) + ' (auto-vacuum)' : '0 — no auto-vacuum');
    F('Text encoding', 56, 4, enc + ' — ' + ({ 1: 'UTF-8', 2: 'UTF-16le', 3: 'UTF-16be' }[enc] || 'not set')); F('User version', 60, 4, u32(h, 60)); F('Incremental vacuum', 64, 4, u32(h, 64));
    F('Application ID', 68, 4, h0x(u32(h, 68), 8) + ({ 0x47504b47: ' — GeoPackage', 0x0f055112: ' — Fossil' }[u32(h, 68)] || '')); F('Reserved', 72, 20, '');
    F('Version-valid-for', 92, 4, u32(h, 92)); F('Library version', 96, 4, ver ? Math.floor(ver / 1000000) + '.' + Math.floor(ver / 1000) % 1000 + '.' + ver % 1000 : '—');
    hn.val = fmtInt(ps) + '-byte pages · ' + plural(pages, 'page');
    var rows = [];
    if (okPs && c.size >= ps) {
      await sqPage(c, null, 1, ps, ps - h[20], enc, rows, { seen: {}, pages: 0 }, 0);
      var sn = c.add(null, 'Schema', 100, 0, '', 'group'), kinds = {}, lo = Infinity, hi = 0;
      rows.forEach(function (r) {
        lo = Math.min(lo, r.off); hi = Math.max(hi, r.off + r.len);
        var v = r.v, type = v[0], name = v[1];
        kinds[type] = (kinds[type] || 0) + 1;
        c.add(sn, clean(type, 20) + ' ' + clean(name, 60), r.off, r.len, v[4] ? clean(String(v[4]).replace(/\s+/g, ' '), 200) : 'root page ' + v[3]);
      });
      if (rows.length) { sn.off = lo; sn.len = hi - lo; }
      sn.val = rows.length ? Object.keys(kinds).map(function (k) { return plural(kinds[k], k); }).join(', ') : 'empty';
      if (pages > 1 && ps * 2 <= c.size) c.add(null, pages === 2 ? 'Page 2' : 'Pages 2–' + fmtInt(pages), ps, Math.min(c.size, pages * ps) - ps, fmtSize(Math.min(c.size, pages * ps) - ps));
    }
    var tables = rows.filter(function (r) { return r.v[0] === 'table'; }).length;
    return 'SQLite ' + (ver ? Math.floor(ver / 1000000) + '.' + Math.floor(ver / 1000) % 1000 + '.' + ver % 1000 : '3') + ' · ' + fmtSize(ps) + ' pages · ' + plural(pages, 'page') + ' · ' + plural(tables, 'table');
  }

  // ---- gzip ----
  async function pGZIP(c) {
    var h = await c.need(0, 10, 'Header'), fl = h[3], mt = u32(h, 4, true);
    var hn = c.add(null, 'Header', 0, 10, '', 'group'), F = fields(c, hn, 0);
    F('Magic', 0, 2, '1F 8B'); F('Method', 2, 1, h[2] === 8 ? '8 — deflate' : h[2]); F('Flags', 3, 1, flagList(fl, { 1: 'text', 2: 'header CRC', 4: 'extra', 8: 'name', 16: 'comment' }) || 'none');
    F('Modified', 4, 4, mt ? fmtDate(mt * 1000) : '0 — not set'); F('Extra flags', 8, 1, { 2: '2 — best compression', 4: '4 — fastest' }[h[8]] || h[8]);
    F('OS', 9, 1, h[9] + ' — ' + ({ 0: 'FAT', 3: 'Unix', 7: 'Macintosh', 10: 'TOPS-20', 11: 'NTFS', 255: 'unknown' }[h[9]] || 'other'));
    var off = 10, name = '';
    if (fl & 4) { var xl = u16(await c.need(off, 2, 'Extra length'), 0, true); c.add(null, 'Extra field', off, 2 + xl, fmtSize(xl)); off += 2 + xl; }
    if (fl & 8) { var nb = await c.read(off, 1024), z = nb.indexOf(0); if (z < 0) throw new Trunc('File name', off); name = latin1(nb, 0, z); c.add(null, 'File name', off, z + 1, clean(name, 200)); off += z + 1; }
    if (fl & 16) { var cb = await c.read(off, 4096), z2 = cb.indexOf(0); if (z2 < 0) throw new Trunc('Comment', off); c.add(null, 'Comment', off, z2 + 1, clean(latin1(cb, 0, z2), 200)); off += z2 + 1; }
    if (fl & 2) { c.add(null, 'Header CRC-16', off, 2, ''); off += 2; }
    if (c.size - 8 > off) {
      c.add(null, 'Compressed data', off, c.size - 8 - off, fmtSize(c.size - 8 - off));
      var t = await c.need(c.size - 8, 8, 'Trailer'), tn = c.add(null, 'Trailer', c.size - 8, 8, '', 'group');
      c.add(tn, 'CRC-32', c.size - 8, 4, hexN(u32(t, 0, true), 8)); c.add(tn, 'Original size', c.size - 4, 4, fmtSize(u32(t, 4, true)) + ' (mod 4 GB)');
      tn.val = fmtSize(u32(t, 4, true)) + ' unpacked';
      return 'gzip' + (name ? ' · ' + clean(name, 60) : '') + ' · ' + fmtSize(u32(t, 4, true)) + ' unpacked' + (mt ? ' · ' + fmtDate(mt * 1000).slice(0, 10) : '');
    }
    c.add(null, 'Cut off', off, c.size - off, 'Too short for data and a trailer', 'warn');
    return 'gzip';
  }

  // ---- WebAssembly ----
  var WASM_SEC = ['custom', 'type', 'import', 'function', 'table', 'memory', 'global', 'export', 'start', 'element', 'code', 'data', 'data count', 'tag'];
  async function pWASM(c) {
    var h = await c.need(0, 8, 'Header');
    c.add(null, 'Magic', 0, 4, '\\0asm'); c.add(null, 'Version', 4, 4, u32(h, 4, true));
    var off = 8, n = 0, exports = 0, funcs = 0;
    while (off < c.size && n < 10000) {
      await c.tick();
      var b = await c.read(off, 16), id = b[0], sz = ulebNum(b, 1);
      if (!sz) { c.add(null, 'Bad section', off, Math.min(16, c.size - off), 'Section size isn’t a valid LEB128', 'warn'); break; }
      var hl = 1 + sz.len, end = off + hl + sz.v;
      if (end > c.size) { c.add(null, 'Section ' + id, off, c.size - off, 'Size runs past the end', 'warn'); break; }
      var name = WASM_SEC[id] || 'unknown ' + id, node = c.add(null, name, off, hl + sz.v, fmtSize(sz.v), 'group'), body = await c.read(off + hl, Math.min(sz.v, 65536));
      c.add(node, 'ID', off, 1, id); c.add(node, 'Size', off + 1, sz.len, fmtInt(sz.v));
      if (id === 0) { var nl = ulebNum(body, 0); if (nl) { var nm = utf8s(body.subarray(nl.len, nl.len + nl.v)); node.name = 'custom “' + clean(nm, 40) + '”'; } }
      else if (id !== 8 && id !== 12) {
        var cnt = ulebNum(body, 0);
        if (cnt) { node.val = plural(cnt.v, 'entry', 'entries') + ' · ' + fmtSize(sz.v); if (id === 3) funcs = cnt.v; }
        if (id === 7 && cnt) {
          var p = cnt.len;
          for (var k = 0; k < Math.min(cnt.v, 300); k++) {
            var l = ulebNum(body, p); if (!l || p + l.len + l.v + 1 > body.length) break;
            var en = utf8s(body.subarray(p + l.len, p + l.len + l.v)), kind = body[p + l.len + l.v], ix = ulebNum(body, p + l.len + l.v + 1);
            if (!ix) break;
            c.add(node, clean(en, 60), off + hl + p, l.len + l.v + 1 + ix.len, ['function', 'table', 'memory', 'global', 'tag'][kind] + ' ' + ix.v);
            p += l.len + l.v + 1 + ix.len; exports++;
          }
        }
      }
      off = end; n++;
    }
    return 'WebAssembly · ' + plural(n, 'section') + (funcs ? ' · ' + plural(funcs, 'function') : '') + (exports ? ' · ' + plural(exports, 'export') : '');
  }

  // ---- FLAC ----
  async function pFLAC(c) {
    c.add(null, 'Magic', 0, 4, 'fLaC');
    var off = 4, last = false, n = 0, sum = '';
    while (!last && off + 4 <= c.size && n < 1000) {
      await c.tick();
      var h = await c.need(off, 4, 'Metadata block header'), type = h[0] & 0x7f, len = u24(h, 1, false);
      last = !!(h[0] & 0x80);
      var name = ['STREAMINFO', 'PADDING', 'APPLICATION', 'SEEKTABLE', 'VORBIS_COMMENT', 'CUESHEET', 'PICTURE'][type] || 'block ' + type;
      if (off + 4 + len > c.size) { c.add(null, name, off, c.size - off, 'Runs past the end', 'warn'); return 'FLAC'; }
      var node = c.add(null, name, off, 4 + len, fmtSize(len), 'group'), d = len <= 65536 ? await c.need(off + 4, len, name) : null;
      c.add(node, 'Header', off, 4, (last ? 'last block, ' : '') + 'type ' + type + ', ' + fmtInt(len) + ' bytes');
      if (type === 0 && d && len >= 34) {
        var rate = (d[10] << 12) | (d[11] << 4) | (d[12] >> 4), ch = ((d[12] >> 1) & 7) + 1, bps = (((d[12] & 1) << 4) | (d[13] >> 4)) + 1;
        var tot = (d[13] & 15) * 4294967296 + u32(d, 14);
        var F = fields(c, node, off + 4);
        F('Block size', 0, 4, u16(d, 0) + '–' + u16(d, 2)); F('Sample rate', 10, 3, fmtInt(rate) + ' Hz'); F('Channels', 12, 1, ch); F('Bits per sample', 12, 2, bps);
        F('Total samples', 13, 5, fmtInt(tot)); F('MD5 of audio', 18, 16, hexOf(d.subarray(18, 34)));
        node.val = ch + ' ch, ' + fmtInt(rate) + ' Hz, ' + bps + '-bit' + (rate && tot ? ', ' + fmtDur(tot / rate) : '');
        sum = node.val;
      } else if (type === 4 && d && len >= 8) {
        var vl = u32(d, 0, true), p = 4 + vl, cnt = p + 4 <= len ? u32(d, p, true) : 0;
        node.val = plural(cnt, 'tag') + (vl ? ' · ' + clean(utf8s(d.subarray(4, 4 + Math.min(vl, 60))), 40) : '');
        p += 4;
        for (var k = 0; k < Math.min(cnt, 100) && p + 4 <= len; k++) {
          var cl = u32(d, p, true);
          if (p + 4 + cl > len) break;
          c.add(node, 'Tag', off + 4 + p, 4 + cl, clean(utf8s(d.subarray(p + 4, p + 4 + Math.min(cl, 200))), 120));
          p += 4 + cl;
        }
      } else if (type === 6 && d && len >= 32) { var ml = u32(d, 4); node.val = 'picture, ' + clean(latin1(d, 8, Math.min(ml, 40)), 40); }
      off += 4 + len; n++;
    }
    if (off < c.size) c.add(null, 'Audio frames', off, c.size - off, fmtSize(c.size - off));
    return 'FLAC' + (sum ? ' · ' + sum : '');
  }

  // ---- ID3 / MP3 ----
  var MPEG_BR = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  var MPEG_SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  function syncsafe(b, o) { return (b[o] & 0x7f) * 2097152 + (b[o + 1] & 0x7f) * 16384 + (b[o + 2] & 0x7f) * 128 + (b[o + 3] & 0x7f); }
  function id3Text(d, o, n) {
    var e = d[o], b = d.subarray(o + 1, o + n);
    var s = e === 1 ? utf16s(b[0] === 0xff ? b.subarray(2) : b[0] === 0xfe ? b.subarray(2) : b, b[0] !== 0xfe) : e === 2 ? utf16s(b, false) : e === 3 ? utf8s(b) : latin1(b, 0, b.length);
    return clean(s.replace(/\0+$/, '').replace(/\0/g, ' / '), 120);
  }
  async function pID3(c) {
    var off = 0, sum = [], title = '';
    var h = await c.read(0, 10);
    if (at(h, 0, 'ID3') && h.length >= 10) {
      var ver = h[3], sz = syncsafe(h, 6), tn = c.add(null, 'ID3v2.' + ver + ' tag', 0, Math.min(10 + sz, c.size), fmtSize(sz), 'group');
      c.add(tn, 'Header', 0, 10, 'version 2.' + ver + '.' + h[4] + ', flags ' + h0x(h[5], 2) + ', size ' + fmtInt(sz));
      var p = 10, end = Math.min(c.size, 10 + sz), n = 0, fhl = ver === 2 ? 6 : 10;
      if (h[5] & 0x40 && ver >= 3) { var xb = await c.read(10, 4), xs = ver === 4 ? syncsafe(xb, 0) : u32(xb, 0) + 4; c.add(tn, 'Extended header', 10, xs, fmtSize(xs)); p += xs; }
      while (p + fhl <= end && n < 500) {
        await c.tick();
        var fh = await c.need(p, fhl, 'Frame header');
        if (fh[0] === 0) { c.add(tn, 'Padding', p, end - p, fmtSize(end - p)); break; }
        var fid = ver === 2 ? latin1(fh, 0, 3) : latin1(fh, 0, 4), fs = ver === 2 ? u24(fh, 3, false) : ver === 4 ? syncsafe(fh, 4) : u32(fh, 4);
        if (!/^[A-Z0-9]{3,4}$/.test(fid) || p + fhl + fs > end) { c.add(tn, 'Bad frame', p, Math.min(16, end - p), 'Frame “' + clean(fid, 8) + '” doesn’t fit', 'warn'); break; }
        var fd = fs <= 4096 ? await c.need(p + fhl, fs, fid) : null, val = fmtSize(fs);
        if (fd && fid[0] === 'T' && fs > 1) val = id3Text(fd, 0, fs);
        else if (fd && (fid === 'COMM' || fid === 'COM') && fs > 5) val = id3Text(new Uint8Array([fd[0]].concat(Array.prototype.slice.call(fd.subarray(4)))), 0, fs - 3);
        else if (fid === 'APIC' || fid === 'PIC') val = 'picture, ' + fmtSize(fs);
        c.add(tn, fid, p, fhl + fs, val);
        if (fid === 'TIT2' || fid === 'TT2') title = val;
        if (fid === 'TPE1' || fid === 'TP1') sum.push(val);
        p += fhl + fs; n++;
      }
      tn.val = plural(n, 'frame') + (title ? ' · ' + title : '');
      off = 10 + sz + (h[5] & 0x10 ? 10 : 0);
    }
    var w = await c.read(off, 65536), i = 0;
    while (i + 4 <= w.length && !(w[i] === 0xff && (w[i + 1] & 0xe0) === 0xe0)) i++;
    if (i + 4 <= w.length) {
      var b1 = w[i + 1], b2 = w[i + 2], b3 = w[i + 3], vid = (b1 >> 3) & 3, layer = 4 - ((b1 >> 1) & 3), bri = b2 >> 4, sri = (b2 >> 2) & 3;
      var br = (MPEG_BR[vid === 3 ? 1 : 2] || [])[bri], sr = (MPEG_SR[vid] || [])[sri], mode = ['stereo', 'joint stereo', 'dual channel', 'mono'][b3 >> 6];
      if (i) c.add(null, 'Before audio', off, i, fmtSize(i));
      var fn = c.add(null, 'First audio frame', off + i, 4, 'MPEG-' + (vid === 3 ? '1' : vid === 2 ? '2' : '2.5') + ' layer ' + (layer === 4 ? '?' : ['', 'I', 'II', 'III'][layer]) + (br ? ', ' + br + ' kbps' : '') + (sr ? ', ' + fmtInt(sr) + ' Hz' : '') + ', ' + mode, 'group');
      c.add(fn, 'Frame sync + version + layer', off + i, 2, hexBytes(w.subarray(i, i + 2)));
      c.add(fn, 'Bitrate / sample rate', off + i + 2, 1, (br || '?') + ' kbps, ' + (sr || '?') + ' Hz');
      c.add(fn, 'Channel mode', off + i + 3, 1, mode);
      sum.unshift((br ? br + ' kbps · ' : '') + (sr ? fmtInt(sr) + ' Hz · ' : '') + mode);
      var x = find(w, 'Xing', i, i + 64), inf = find(w, 'Info', i, i + 64);
      if (x >= 0 || inf >= 0) c.add(fn, x >= 0 ? 'Xing header (VBR)' : 'Info header (CBR)', off + Math.max(x, inf), 8, '');
      c.add(null, 'Audio data', off + i, c.size - off - i, fmtSize(c.size - off - i));
    }
    if (c.size >= 128) {
      var t = await c.read(c.size - 128, 128);
      if (at(t, 0, 'TAG')) {
        var v1 = c.add(null, 'ID3v1 tag', c.size - 128, 128, clean(latin1(t, 3, 30).replace(/\0.*$/, ''), 60), 'group');
        c.add(v1, 'Title', c.size - 125, 30, clean(latin1(t, 3, 30).replace(/\0.*$/, ''), 60)); c.add(v1, 'Artist', c.size - 95, 30, clean(latin1(t, 33, 30).replace(/\0.*$/, ''), 60));
        c.add(v1, 'Album', c.size - 65, 30, clean(latin1(t, 63, 30).replace(/\0.*$/, ''), 60)); c.add(v1, 'Year', c.size - 35, 4, latin1(t, 93, 4));
      }
    }
    return 'MP3' + (sum.length ? ' · ' + sum.join(' · ') : '') + (title ? ' · ' + title : '');
  }

  // ---- Java class ----
  async function pClass(c) {
    var all = await c.read(0, Math.min(c.size, 16 << 20)), h = all;
    if (h.length < 10) throw new Trunc('Class header', 0);
    var minor = u16(h, 4), major = u16(h, 6), cpn = u16(h, 8);
    c.add(null, 'Magic', 0, 4, 'CA FE BA BE');
    c.add(null, 'Version', 4, 4, major + '.' + minor + ' — Java ' + (major >= 49 ? major - 44 : '1.' + (major - 44)));
    var cpNode = c.add(null, 'Constant pool', 8, 0, plural(cpn - 1, 'entry', 'entries'), 'group');
    c.add(cpNode, 'Count', 8, 2, cpn);
    var p = 10, utf = {}, cls = {};
    for (var i = 1; i < cpn; i++) {
      if (p >= h.length) throw new Trunc('Constant pool', p);
      var tag = h[p], sz;
      if (tag === 1) { var l = u16(h, p + 1); sz = 3 + l; utf[i] = utf8s(h.subarray(p + 3, p + 3 + l)); }
      else if (tag === 3 || tag === 4 || tag === 9 || tag === 10 || tag === 11 || tag === 12 || tag === 17 || tag === 18) sz = 5;
      else if (tag === 5 || tag === 6) { sz = 9; i++; }
      else if (tag === 7 || tag === 8 || tag === 16 || tag === 19 || tag === 20) { sz = 3; if (tag === 7) cls[i] = u16(h, p + 1); }
      else if (tag === 15) sz = 4;
      else { c.add(cpNode, 'Bad tag', p, 1, 'Unknown constant tag ' + tag + ' at entry ' + i, 'warn'); return 'Java class (damaged constant pool)'; }
      p += sz;
      if ((i & 4095) === 0) await c.tick();
    }
    cpNode.len = p - 8;
    if (p + 8 > h.length) throw new Trunc('Class info', p);
    var acc = u16(h, p), th = u16(h, p + 2), su = u16(h, p + 4), ni = u16(h, p + 6);
    var name = (utf[cls[th]] || '?').replace(/\//g, '.'), sup = su ? (utf[cls[su]] || '?').replace(/\//g, '.') : '';
    c.add(null, 'Access flags', p, 2, flagList(acc, { 1: 'public', 16: 'final', 32: 'super', 512: 'interface', 1024: 'abstract', 4096: 'synthetic', 8192: 'annotation', 16384: 'enum', 32768: 'module' }) || 'none');
    c.add(null, 'This class', p + 2, 2, name); c.add(null, 'Super class', p + 4, 2, sup || '—'); c.add(null, 'Interfaces', p + 6, 2 + ni * 2, ni);
    return 'Java ' + (major >= 49 ? major - 44 : '1.' + (major - 44)) + ' class · ' + name + (sup && sup !== 'java.lang.Object' ? ' extends ' + sup : '');
  }

  var PARSERS = { png: pPNG, jpeg: pJPEG, gif: pGIF, bmp: pBMP, zip: pZIP, elf: pELF, pe: pPE, riff: pRIFF, mp4: pMP4, pdf: pPDF, sqlite: pSQLite, tiff: pTIFF, gzip: pGZIP, wasm: pWASM, flac: pFLAC, id3: pID3, class: pClass };
  async function runParser(id, src, o) {
    var fn = PARSERS[id], c = new PCtx(src, o), summary = '', error = null;
    if (!fn) return { nodes: [], summary: '', error: null, count: 0, ms: 0 };
    try { summary = (await fn(c)) || ''; }
    catch (e) {
      error = e instanceof Limit || e instanceof Trunc ? e.message : 'Stopped: ' + (e && e.message || String(e));
      try {
        c.max = Infinity;
        var off = e instanceof Trunc && e.off >= 0 ? Math.min(e.off, c.size) : c.size;
        c.add(null, e instanceof Trunc ? 'Cut off' : 'Stopped', off, c.size - off, error, 'warn');
      } catch (e2) { /* nothing more to say */ }
    }
    c.cache.close();
    return { nodes: c.roots, summary: summary, error: error, count: c.count, ms: Math.round(now() - c.t0) };
  }

  // =========================================================================
  // Jobs: chunked passes over whole files, run in a Worker or on the main thread.
  // =========================================================================
  var CANCEL = { cancelled: true, message: 'Cancelled' };
  async function runJob(job, hooks) {
    hooks = hooks || {};
    var isC = hooks.cancelled || function () { return false; }, prog = hooks.progress || noop, every = hooks.every == null ? 120 : hooks.every, last = now();
    var CH = job.chunk || 4194304, pos, e, b;
    function tick(f, part) { var t = now(); if (t - last >= every) { last = t; prog(f, part ? part() : null); } }
    if (job.kind === 'search') {
      var S = source(job.blob), s0 = Math.max(0, job.start || 0), e0 = Math.min(S.size, job.end == null ? S.size : job.end), lim = job.limit || 1000000;
      var sr = new Searcher(job.pattern), out = [], sent = 0;
      for (pos = s0; pos < e0 && out.length < lim;) {
        if (isC()) throw CANCEL;
        e = Math.min(e0, pos + CH);
        b = toU8(await S.read(pos, e));
        if (!b.length) break;
        sr.feed(b, pos, out, lim);
        pos += b.length;
        tick((pos - s0) / Math.max(1, e0 - s0), function () { var p = out.slice(sent); sent = out.length; return p; });
      }
      return { offsets: Float64Array.from(out), count: out.length, capped: out.length >= lim, len: job.pattern.bytes.length, scanned: pos - s0 };
    }
    if (job.kind === 'hash') {
      var H = source(job.blob), hs = Math.max(0, job.start || 0), he = Math.min(H.size, job.end == null ? H.size : job.end), len = Math.max(0, he - hs);
      var subtle = null;
      try { subtle = job.subtle !== false && len <= (job.subtleMax || 67108864) && typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest ? crypto.subtle : null; } catch (x) { subtle = null; }
      var crc = 0, md5 = new MD5(), sha1 = subtle ? null : new SHA1(), sha256 = subtle ? null : new SHA256(), all = subtle ? new Uint8Array(len) : null;
      for (pos = hs; pos < he;) {
        if (isC()) throw CANCEL;
        e = Math.min(he, pos + CH);
        b = toU8(await H.read(pos, e));
        if (!b.length) break;
        crc = crc32(b, crc); md5.update(b);
        if (subtle) all.set(b, pos - hs); else { sha1.update(b); sha256.update(b); }
        pos += b.length;
        tick((pos - hs) / Math.max(1, len));
      }
      var r = { crc32: hexN(crc, 8).toLowerCase(), md5: md5.hex(), bytes: len, via: subtle ? 'subtle' : 'js' };
      if (subtle) {
        var dg = await Promise.all([subtle.digest('SHA-1', all), subtle.digest('SHA-256', all)]);
        r.sha1 = hexOf(dg[0]); r.sha256 = hexOf(dg[1]);
      } else { r.sha1 = sha1.hex(); r.sha256 = sha256.hex(); }
      return r;
    }
    if (job.kind === 'analyze') {
      var A = source(job.blob), size = A.size, B = job.block || pickBlock(size), nb = Math.ceil(size / B), sample = job.sample || 0;
      var ent = new Float32Array(nb), hist = new Float64Array(256), cnt = new Uint32Array(256), blk = 0, sentB = 0;
      var part = function () { var p = { from: sentB, ent: ent.slice(sentB, blk) }; sentB = blk; return p; };
      if (!sample) {
        var inBlk = 0;
        for (pos = 0; pos < size;) {
          if (isC()) throw CANCEL;
          e = Math.min(size, pos + CH);
          b = toU8(await A.read(pos, e));
          if (!b.length) break;
          for (var i = 0; i < b.length;) {
            var take = Math.min(b.length - i, B - inBlk), end = i + take;
            for (var k = i; k < end; k++) cnt[b[k]]++;
            inBlk += take; i = end;
            if (inBlk === B || pos + i === size) {
              ent[blk++] = entropy(cnt, inBlk);
              for (var q = 0; q < 256; q++) hist[q] += cnt[q];
              cnt.fill(0); inBlk = 0;
            }
          }
          pos += b.length;
          tick(pos / size, part);
        }
      } else {
        for (blk = 0; blk < nb;) {
          if (isC()) throw CANCEL;
          var bs = blk * B;
          b = toU8(await A.read(bs, Math.min(size, bs + Math.min(B, sample))));
          for (var j = 0; j < b.length; j++) cnt[b[j]]++;
          ent[blk++] = entropy(cnt, b.length);
          for (var q2 = 0; q2 < 256; q2++) hist[q2] += cnt[q2];
          cnt.fill(0);
          tick(blk / nb, part);
        }
      }
      return { block: B, ent: ent, hist: hist, sampled: !!sample, blocks: nb };
    }
    if (job.kind === 'diff') {
      var DA = source(job.a), DB = source(job.b), n = Math.min(DA.size, DB.size), acc = new DiffAcc(job.limit || 100000);
      for (pos = 0; pos < n;) {
        if (isC()) throw CANCEL;
        e = Math.min(n, pos + CH);
        var pair = await Promise.all([DA.read(pos, e), DB.read(pos, e)]), ba = toU8(pair[0]), bb = toU8(pair[1]);
        if (!ba.length || !bb.length) break;
        acc.feed(ba, bb, pos);
        pos += Math.min(ba.length, bb.length);
        tick(pos / Math.max(1, n), function () { return { count: acc.count, bytes: acc.bytes }; });
      }
      return acc.finish(DA.size, DB.size);
    }
    throw new Error('Unknown job ' + job.kind);
  }
  function installWorker(scope) {
    var jobs = {};
    scope.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.type === 'cancel') { if (jobs[m.id]) jobs[m.id].c = true; return; }
      if (m.type !== 'run') return;
      var st = jobs[m.id] = { c: false };
      runJob(m.job, {
        cancelled: function () { return st.c; },
        progress: function (f, part) { scope.postMessage({ type: 'progress', id: m.id, f: f, part: part }); },
      }).then(function (res) {
        delete jobs[m.id];
        scope.postMessage({ type: 'done', id: m.id, result: res });
      }, function (err) {
        delete jobs[m.id];
        scope.postMessage({ type: 'error', id: m.id, cancelled: !!(err && err.cancelled), message: String(err && err.message || err) });
      });
    };
    scope.postMessage({ type: 'ready' });
  }

  // =========================================================================
  // Samples: tiny, well-formed files built from scratch (original content).
  // =========================================================================
  function Bld() { this.a = []; }
  Bld.prototype.u8 = function () { for (var i = 0; i < arguments.length; i++) this.a.push(arguments[i] & 255); return this; };
  Bld.prototype.u16le = function (v) { return this.u8(v, v >>> 8); };
  Bld.prototype.u16be = function (v) { return this.u8(v >>> 8, v); };
  Bld.prototype.u32le = function (v) { return this.u8(v, v >>> 8, v >>> 16, v >>> 24); };
  Bld.prototype.u32be = function (v) { return this.u8(v >>> 24, v >>> 16, v >>> 8, v); };
  Bld.prototype.u64le = function (v) { this.u32le(v % 4294967296); return this.u32le(Math.floor(v / 4294967296)); };
  Bld.prototype.str = function (s) { for (var i = 0; i < s.length; i++) this.a.push(s.charCodeAt(i) & 255); return this; };
  Bld.prototype.bytes = function (b) { for (var i = 0; i < b.length; i++) this.a.push(b[i] & 255); return this; };
  Bld.prototype.fill = function (n, v) { for (var i = 0; i < n; i++) this.a.push(v || 0); return this; };
  Bld.prototype.pad = function (to) { while (this.a.length < to) this.a.push(0); return this; };
  Bld.prototype.len = function () { return this.a.length; };
  Bld.prototype.set32le = function (o, v) { w32le(this.a, o, v); return this; };
  Bld.prototype.set16le = function (o, v) { this.a[o] = v & 255; this.a[o + 1] = v >>> 8 & 255; return this; };
  Bld.prototype.out = function () { return Uint8Array.from(this.a); };
  function bytesOf(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i) & 255); return a; }

  function samplePNG() {
    var w = 4, h = 4, raw = [], pal = [[0xf4, 0xb6, 0xc2], [0xb5, 0xd8, 0xeb], [0xc1, 0xe1, 0xc1], [0xfd, 0xe2, 0xa8]];
    for (var y = 0; y < h; y++) { raw.push(0); for (var x = 0; x < w; x++) { var p = pal[(x + y) % 4]; raw.push(p[0], p[1], p[2], 255); } }
    var ad = adler32(raw), z = [0x78, 0x01, 0x01, raw.length & 255, raw.length >> 8, ~raw.length & 255, (~raw.length >> 8) & 255].concat(raw, [ad >>> 24, ad >>> 16 & 255, ad >>> 8 & 255, ad & 255]);
    var B = new Bld().u8(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    function chunk(type, data) { var td = bytesOf(type).concat(data); B.u32be(data.length).bytes(td).u32be(crc32(Uint8Array.from(td))); }
    chunk('IHDR', [0, 0, 0, w, 0, 0, 0, h, 8, 6, 0, 0, 0]);
    chunk('pHYs', [0, 0, 0x0b, 0x13, 0, 0, 0x0b, 0x13, 1]);
    chunk('tEXt', bytesOf('Comment\0A sample image made by Hex Viewer'));
    chunk('IDAT', z);
    chunk('IEND', []);
    return B.out();
  }
  function sampleZIP() {
    var files = [['hello.txt', 'Hello, bytes!\n'], ['notes/read-me.md', '# Notes\nHex Viewer only reads files; it never changes them.\n']];
    var B = new Bld(), cd = [], time = 0x6000, date = 0x5c21;
    files.forEach(function (f) {
      var data = bytesOf(f[1]), crc = crc32(Uint8Array.from(data)), off = B.len();
      B.u32le(0x04034b50).u16le(20).u16le(0x0800).u16le(0).u16le(time).u16le(date).u32le(crc).u32le(data.length).u32le(data.length).u16le(f[0].length).u16le(0).str(f[0]).bytes(data);
      cd.push({ name: f[0], crc: crc, n: data.length, off: off });
    });
    var cdOff = B.len();
    cd.forEach(function (e) {
      B.u32le(0x02014b50).u16le(0x031e).u16le(20).u16le(0x0800).u16le(0).u16le(time).u16le(date).u32le(e.crc).u32le(e.n).u32le(e.n)
        .u16le(e.name.length).u16le(0).u16le(0).u16le(0).u16le(0).u32le(0x81a40000).u32le(e.off).str(e.name);
    });
    var cdSize = B.len() - cdOff, cm = 'Sample archive';
    B.u32le(0x06054b50).u16le(0).u16le(0).u16le(cd.length).u16le(cd.length).u32le(cdSize).u32le(cdOff).u16le(cm.length).str(cm);
    return B.out();
  }
  function sampleWAV() {
    var rate = 8000, n = 800, B = new Bld(), info = new Bld().str('INFO').str('INAM').u32le(6).str('Tone\0\0').str('ISFT').u32le(12).str('Hex Viewer\0\0');
    B.str('RIFF').u32le(0).str('WAVE').str('fmt ').u32le(16).u16le(1).u16le(1).u32le(rate).u32le(rate * 2).u16le(2).u16le(16);
    B.str('LIST').u32le(info.len()).bytes(info.a);
    B.str('data').u32le(n * 2);
    for (var i = 0; i < n; i++) { var v = Math.round(Math.sin(i / rate * 2 * Math.PI * 440) * 12000); B.u16le(v & 0xffff); }
    B.set32le(4, B.len() - 8);
    return B.out();
  }
  function sampleBMP() {
    var w = 4, h = 3, stride = 12, B = new Bld(), cols = [[0xc2, 0xb6, 0xf4], [0xeb, 0xd8, 0xb5], [0xc1, 0xe1, 0xc1], [0xa8, 0xe2, 0xfd]];
    B.str('BM').u32le(14 + 40 + stride * h).u32le(0).u32le(54);
    B.u32le(40).u32le(w).u32le(h).u16le(1).u16le(24).u32le(0).u32le(stride * h).u32le(2835).u32le(2835).u32le(0).u32le(0);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) B.bytes(cols[(x + y) % 4]);
    return B.out();
  }
  function sampleGIF() {
    var B = new Bld().str('GIF89a').u16le(1).u16le(1).u8(0x80, 0, 0).u8(0xf4, 0xb6, 0xc2, 0x3a, 0x57, 0x51);
    B.u8(0x21, 0xff, 11).str('NETSCAPE2.0').u8(3, 1, 0, 0, 0);
    B.u8(0x21, 0xfe, 14).str('Hex Viewer GIF').u8(0);
    B.u8(0x21, 0xf9, 4, 0, 10, 0, 0, 0);
    B.u8(0x2c).u16le(0).u16le(0).u16le(1).u16le(1).u8(0).u8(2, 2, 0x44, 0x01, 0).u8(0x3b);
    return B.out();
  }
  function sampleELF() {
    var code = [0xb8, 0x3c, 0, 0, 0, 0x31, 0xff, 0x0f, 0x05], names = '\0.text\0.shstrtab\0';
    var textOff = 120, strOff = textOff + code.length, shoff = Math.ceil((strOff + names.length) / 8) * 8, B = new Bld();
    B.u8(0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0).fill(8);
    B.u16le(2).u16le(62).u32le(1).u64le(0x401000 + textOff).u64le(64).u64le(shoff).u32le(0).u16le(64).u16le(56).u16le(1).u16le(64).u16le(3).u16le(2);
    B.u32le(1).u32le(5).u64le(0).u64le(0x401000).u64le(0x401000).u64le(strOff).u64le(strOff).u64le(0x1000);
    B.bytes(code).str(names).pad(shoff);
    B.fill(64);
    B.u32le(1).u32le(1).u64le(6).u64le(0x401000 + textOff).u64le(textOff).u64le(code.length).u32le(0).u32le(0).u64le(16).u64le(0);
    B.u32le(7).u32le(3).u64le(0).u64le(0).u64le(strOff).u64le(names.length).u32le(0).u32le(0).u64le(1).u64le(0);
    return B.out();
  }
  function samplePE() {
    var B = new Bld(), lf = 0x80;
    B.str('MZ').u16le(0x90).u16le(3).u16le(0).u16le(4).u16le(0).u16le(0xffff).u16le(0).u16le(0xb8).u16le(0).u16le(0).u16le(0).u16le(0x40).u16le(0).pad(60).u32le(lf);
    B.u8(0x0e, 0x1f, 0xba, 0x0e, 0x00, 0xb4, 0x09, 0xcd, 0x21, 0xb8, 0x01, 0x4c, 0xcd, 0x21).str('This program cannot be run in DOS mode.\r\r\n$').pad(lf);
    B.str('PE\0\0').u16le(0x8664).u16le(2).u32le(1767268800).u32le(0).u32le(0).u16le(240).u16le(0x22);
    var opt = B.len();
    B.u16le(0x20b).u8(14, 38).u32le(0x200).u32le(0x200).u32le(0).u32le(0x1000).u32le(0x1000).u64le(0x140000000).u32le(0x1000).u32le(0x200)
      .u16le(6).u16le(0).u16le(0).u16le(0).u16le(6).u16le(0).u32le(0).u32le(0x3000).u32le(0x400).u32le(0).u16le(3).u16le(0x8160)
      .u64le(0x100000).u64le(0x1000).u64le(0x100000).u64le(0x1000).u32le(0).u32le(16);
    for (var d = 0; d < 16; d++) { if (d === 1) B.u32le(0x2000).u32le(40); else B.u32le(0).u32le(0); }
    if (B.len() !== opt + 240) throw new Error('PE sample layout');
    B.str('.text\0\0\0').u32le(0x10).u32le(0x1000).u32le(0x200).u32le(0x400).u32le(0).u32le(0).u16le(0).u16le(0).u32le(0x60000020);
    B.str('.rdata\0\0').u32le(0x40).u32le(0x2000).u32le(0x200).u32le(0x600).u32le(0).u32le(0).u16le(0).u16le(0).u32le(0x40000040);
    B.pad(0x400).u8(0x48, 0x83, 0xec, 0x28, 0x31, 0xc9, 0xff, 0x15, 0xf2, 0x0f, 0, 0, 0xcc).pad(0x600).str('Hex Viewer sample\0').pad(0x800);
    return B.out();
  }
  function box(type, parts) {
    var body = [];
    parts.forEach(function (p) { for (var i = 0; i < p.length; i++) body.push(p[i]); });
    var n = body.length + 8;
    return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255].concat(bytesOf(type), body);
  }
  function be32(v) { return [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]; }
  function be16(v) { return [v >>> 8 & 255, v & 255]; }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function sampleMP4() {
    var mvhd = box('mvhd', [[0, 0, 0, 0], be32(0xe5c1d200), be32(0xe5c1d200), be32(1000), be32(2000), be32(0x10000), be16(0x100), zeros(10), [0, 1, 0, 0], zeros(12), [0, 1, 0, 0], zeros(12), [0x40, 0, 0, 0], zeros(24), be32(2)]);
    var tkhd = box('tkhd', [[0, 0, 0, 3], be32(0), be32(0), be32(1), be32(0), be32(2000), zeros(8), be16(0), be16(0), be16(0), be16(0), [0, 1, 0, 0], zeros(12), [0, 1, 0, 0], zeros(12), [0x40, 0, 0, 0], be32(320 << 16), be32(240 << 16)]);
    var mdhd = box('mdhd', [[0, 0, 0, 0], be32(0), be32(0), be32(90000), be32(180000), be16(0x55c4), be16(0)]);
    var hdlr = box('hdlr', [[0, 0, 0, 0], be32(0), bytesOf('vide'), zeros(12), bytesOf('Sample video\0')]);
    var avc1 = box('avc1', [zeros(6), be16(1), zeros(16), be16(320), be16(240), be32(0x480000), be32(0x480000), be32(0), be16(1), [10].concat(bytesOf('Hex Viewer'), zeros(21)), be16(24), be16(0xffff)]);
    var stsd = box('stsd', [[0, 0, 0, 0], be32(1), avc1]);
    var stbl = box('stbl', [stsd, box('stts', [[0, 0, 0, 0], be32(0)]), box('stsz', [[0, 0, 0, 0], be32(0), be32(0)]), box('stco', [[0, 0, 0, 0], be32(0)])]);
    var minf = box('minf', [box('vmhd', [[0, 0, 0, 1], zeros(8)]), stbl]);
    var trak = box('trak', [tkhd, box('mdia', [mdhd, hdlr, minf])]);
    var moov = box('moov', [mvhd, trak]);
    var ftyp = box('ftyp', [bytesOf('isom'), be32(512), bytesOf('isomiso2avc1mp41')]);
    var mdat = box('mdat', [bytesOf('sample media bytes')]);
    return Uint8Array.from(ftyp.concat(moov, mdat));
  }
  function samplePDF() {
    var parts = ['%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'], offs = [];
    var objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Contents 4 0 R >>',
      '<< /Length ' + 'BT /F1 12 Tf 20 50 Td (Hex Viewer) Tj ET'.length + ' >>\nstream\nBT /F1 12 Tf 20 50 Td (Hex Viewer) Tj ET\nendstream'];
    var len = parts[0].length;
    objs.forEach(function (o, i) { offs.push(len); var s = (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; parts.push(s); len += s.length; });
    var x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f\r\n';
    offs.forEach(function (o) { x += ('000000000' + o).slice(-10) + ' 00000 n\r\n'; });
    x += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + len + '\n%%EOF\n';
    return Uint8Array.from(bytesOf(parts.join('') + x));
  }
  function sampleJPEG() {
    var tiff = new Bld().str('II').u16le(42).u32le(8).u16le(4)
      .u16le(0x010f).u16le(2).u32le(7).u32le(62)
      .u16le(0x0110).u16le(2).u32le(5).u32le(69)
      .u16le(0x0112).u16le(3).u32le(1).u32le(1)
      .u16le(0x8769).u16le(4).u32le(1).u32le(74)
      .u32le(0).str('Hexcam\0').str('HV-1\0')
      .u16le(1).u16le(0x9003).u16le(2).u32le(20).u32le(92).u32le(0).str('2026:01:01 12:00:00\0');
    var B = new Bld().u8(0xff, 0xd8);
    function seg(m, data) { B.u8(0xff, m).u16be(data.length + 2).bytes(data); }
    seg(0xe0, bytesOf('JFIF\0').concat([1, 2, 1, 0, 72, 0, 72, 0, 0]));
    seg(0xe1, bytesOf('Exif\0\0').concat(tiff.a));
    var q = [0]; for (var i = 0; i < 64; i++) q.push(1);
    seg(0xdb, q);
    seg(0xc0, [8, 0, 2, 0, 2, 1, 1, 0x11, 0]);
    seg(0xc4, [0x00, 0, 1].concat(zeros(14), [0]));
    seg(0xfe, bytesOf('Made by Hex Viewer'));
    seg(0xda, [1, 1, 0, 0, 63, 0]);
    B.u8(0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56).u8(0xff, 0xd9);
    return B.out();
  }
  function sampleSQLite() {
    var ps = 1024, B = new Bld().str('SQLite format 3\0').u16be(ps).u8(1, 1, 0, 64, 32, 32).u32be(1).u32be(2).u32be(0).u32be(0).u32be(1).u32be(4).u32be(0).u32be(0).u32be(1).u32be(0).u32be(0).u32be(0).fill(20).u32be(1).u32be(3045001);
    var sql = 'CREATE TABLE notes(id INTEGER PRIMARY KEY, body TEXT)', vals = bytesOf('table').concat(bytesOf('notes'), bytesOf('notes'), [2], bytesOf(sql));
    var hdr = [6, 13 + 2 * 5, 13 + 2 * 5, 13 + 2 * 5, 1];
    var st = 13 + 2 * sql.length, sv = st < 128 ? [st] : [0x80 | (st >> 7), st & 127];
    hdr = hdr.concat(sv); hdr[0] = hdr.length;
    var rec = hdr.concat(vals), cell = [rec.length < 128 ? rec.length : 0].concat([1], rec);
    if (rec.length >= 128) cell = [0x80 | (rec.length >> 7), rec.length & 127, 1].concat(rec);
    var co = ps - cell.length;
    B.u8(13).u16be(0).u16be(1).u16be(co).u8(0).u16be(co).pad(co).bytes(cell);
    B.u8(13).u16be(0).u16be(0).u16be(ps).u8(0).pad(2 * ps);
    return B.out();
  }
  var SAMPLES = [
    ['png', 'PNG', 'sample.png', samplePNG], ['jpeg', 'JPEG', 'sample.jpg', sampleJPEG], ['gif', 'GIF', 'sample.gif', sampleGIF],
    ['bmp', 'BMP', 'sample.bmp', sampleBMP], ['zip', 'ZIP', 'sample.zip', sampleZIP], ['pdf', 'PDF', 'sample.pdf', samplePDF],
    ['wav', 'WAV', 'sample.wav', sampleWAV], ['mp4', 'MP4', 'sample.mp4', sampleMP4], ['elf', 'ELF', 'sample-elf', sampleELF],
    ['pe', 'EXE', 'sample.exe', samplePE], ['sqlite', 'SQLite', 'sample.sqlite', sampleSQLite],
  ];

  var Core = {
    version: 1,
    HEX2: HEX2, CLS: CLS, CLASS_NAMES: CLASS_NAMES,
    hexN: hexN, h0x: h0x, fmtInt: fmtInt, fmtSize: fmtSize, fmtDate: fmtDate, fmtDur: fmtDur, fmtFloat: fmtFloat, plural: plural, clean: clean, addr: addr,
    u64ToDec: u64ToDec, i64ToDec: i64ToDec, parseInt64: parseInt64, uleb: uleb, sleb: sleb, f16: f16, dosDate: dosDate, guid: guid,
    source: source, readBlob: blobRead, PageCache: PageCache,
    utf8Seq: utf8Seq, textCells: textCells, printableCp: printableCp,
    parseGoto: parseGoto, parseNum: parseNum,
    parseHex: parseHex, textPattern: textPattern, numberPattern: numberPattern, numberBytes: numberBytes, buildPattern: buildPattern, NUM_TYPES: NUM_TYPES,
    Searcher: Searcher, findAll: findAll, upperBound: upperBound, lowerBound: lowerBound,
    inspect: inspect,
    crc32: crc32, adler32: adler32, MD5: MD5, SHA1: SHA1, SHA256: SHA256, hashBytes: hashBytes,
    entropy: entropy, pickBlock: pickBlock, histStats: histStats, DiffAcc: DiffAcc,
    toHex: toHex, toCArray: toCArray, toBase64: toBase64, toPython: toPython, formatBytes: formatBytes,
    detect: detect, detectFile: detectFile, TYPES: TYPES,
    runParser: runParser, PARSERS: Object.keys(PARSERS),
    runJob: runJob, installWorker: installWorker,
    SAMPLES: SAMPLES, sample: function (id) { for (var i = 0; i < SAMPLES.length; i++) if (SAMPLES[i][0] === id) return SAMPLES[i][3](); return null; },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  if (G) {
    G.__HexViewCore = Core;
    if (typeof G.importScripts === 'function' && typeof G.document === 'undefined' && typeof G.postMessage === 'function' && typeof module === 'undefined') installWorker(G);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
