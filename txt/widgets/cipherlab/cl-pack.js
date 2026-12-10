/* Cipher Lab — compression and packing encodings (run-length, Burrows–Wheeler,
 * LZW, Huffman, LZ-String, Deflate, Gzip, Base2048 / Base32768 / Base65536)
 * and hidden-text carriers (zero-width characters, Unicode tag characters,
 * emoji variation selectors, spaces and tabs, DNA bases). */
(function (CL) {
  'use strict';
  var U = CL.util;

  // Byte-based encodings round-trip any well-formed string; lone surrogates
  // come back as U+FFFD (that is what UTF-8 does with them).
  function wellFormed(s) {
    s = String(s);
    return typeof s.toWellFormed === 'function' ? s.toWellFormed() : U.utf8d(U.utf8(s));
  }
  function bytesOf(text) { return U.utf8(String(text)); }
  function fromBytes(b) { return U.utf8d(b); }
  function codePoints(s) {
    var a = Array.from(String(s));
    for (var i = 0; i < a.length; i++) a[i] = a[i].codePointAt(0);
    return a;
  }
  // Decoders that can blow up (RLE counts, LZW, LZ-String, inflate) stop here.
  var OUT_CAP = 4000000;

  // ------------------------------------------------------------ run-length
  CL.add({
    id: 'rle', name: 'Run-length encoding', cat: 'encoding', mono: true,
    blurb: 'Each run of one repeated character becomes its count and the character: AAAB → 3A1B.',
    how: 'Every run of the same character is written as its length and then the character, so "aaab" becomes "3a1b". Digits and backslashes in the text get a backslash in front ("777" → "3\\7") so counts stay unambiguous.',
    tags: 'rle, run length, compression, count, repeat',
    encode: function (text) {
      var cs = Array.from(String(text)), out = '', i = 0;
      while (i < cs.length) {
        var j = i + 1;
        while (j < cs.length && cs[j] === cs[i]) j++;
        out += (j - i) + (/^[0-9\\]$/.test(cs[i]) ? '\\' : '') + cs[i];
        i = j;
      }
      return out;
    },
    // A character with no count in front counts once ("3AB" → "AAAB").
    decode: function (s) {
      var cs = Array.from(String(s)), out = '', i = 0;
      while (i < cs.length && out.length < OUT_CAP) {
        var n = '';
        while (i < cs.length && cs[i] >= '0' && cs[i] <= '9') n += cs[i++];
        if (i >= cs.length) break;
        var ch = cs[i++];
        if (ch === '\\' && i < cs.length) ch = cs[i++];
        var k = n ? Math.min(parseInt(n, 10), Math.ceil((OUT_CAP - out.length) / ch.length)) : 1;
        out += ch.repeat(k);
      }
      return out;
    }
  });

  // ------------------------------------------------------ Burrows–Wheeler
  // Sorts the cyclic rotations by prefix doubling (a suffix-array method), so
  // long inputs stay fast. Returns the last column and the row of the input.
  function bwt(cp) {
    var n = cp.length, sa = [], rank = cp.slice(), tmp = [], k = 1, i;
    for (i = 0; i < n; i++) sa.push(i);
    function cmp(a, b) { return rank[a] - rank[b] || rank[(a + k) % n] - rank[(b + k) % n]; }
    for (;;) {
      sa.sort(cmp);
      tmp[sa[0]] = 0;
      for (i = 1; i < n; i++) tmp[sa[i]] = tmp[sa[i - 1]] + (cmp(sa[i - 1], sa[i]) < 0 ? 1 : 0);
      for (i = 0; i < n; i++) rank[i] = tmp[i];
      if (rank[sa[n - 1]] === n - 1 || 2 * k >= n) break;
      k *= 2;
    }
    var last = [], row = 0;
    for (i = 0; i < n; i++) {
      last.push(cp[(sa[i] + n - 1) % n]);
      if (sa[i] === 0) row = i;
    }
    return { last: last, row: row };
  }
  CL.add({
    id: 'bwt', name: 'Burrows–Wheeler transform', cat: 'encoding', mono: true,
    blurb: 'Sorts every rotation of the text and keeps the last column, which groups like letters together.',
    how: 'List every rotation of the text, sort them, and read down the last column; the number before the colon is the sorted row that holds the original. "abraca" → "1:caraab" (Burrows & Wheeler, 1994).',
    tags: 'bwt, burrows wheeler, block sorting, bzip2, rotation, compression',
    encode: function (text) {
      var cp = codePoints(text);
      if (!cp.length) return '';
      var r = bwt(cp);
      return r.row + ':' + r.last.map(function (c) { return String.fromCodePoint(c); }).join('');
    },
    // Inverse via the stable first/last column correspondence: walking it n
    // steps from the given row spells the original (periodic text included).
    decode: function (s) {
      s = String(s);
      var m = /^\s*(\d+)\s*:/.exec(s);
      if (!m) return '';
      var L = Array.from(s.slice(m[0].length)), n = L.length;
      if (!n) return '';
      var cp = L.map(function (c) { return c.codePointAt(0); }), order = [], i;
      for (i = 0; i < n; i++) order.push(i);
      order.sort(function (a, b) { return cp[a] - cp[b] || a - b; });
      var r = Number(m[1]) % n, out = [];
      if (!(r >= 0)) r = 0;
      for (i = 0; i < n; i++) { r = order[r]; out.push(L[r]); }
      return out.join('');
    }
  });

  // ------------------------------------------------------------------- LZW
  CL.add({
    id: 'lzw', name: 'LZW', cat: 'encoding', mono: true,
    blurb: 'Lempel–Ziv–Welch compression of the UTF-8 bytes, written as decimal codes.',
    how: 'Codes 0–255 stand for single bytes; each time a known sequence is followed by a new byte, that longer sequence gets the next free code (256, 257, …) and later repeats are sent as one code. "TOBEORNOTTOBE" → "84 79 66 69 79 82 78 79 84 256 258".',
    tags: 'lzw, lempel ziv welch, compress, gif, dictionary, compression',
    norm: wellFormed,
    encode: function (text) {
      var b = bytesOf(text), dict = new Map(), next = 256, out = [], w = -1;
      for (var i = 0; i < b.length; i++) {
        if (w < 0) { w = b[i]; continue; }
        var key = w * 256 + b[i], code = dict.get(key);
        if (code !== undefined) { w = code; continue; }
        out.push(w);
        dict.set(key, next++);
        w = b[i];
      }
      if (w >= 0) out.push(w);
      return out.join(' ');
    },
    decode: function (s) {
      var codes = String(s).match(/\d+/g) || [];
      // Each entry is a previous entry plus one byte: keep prefix links.
      var pre = [], fin = [], len = [], first = [], next = 256, out = [], prev = -1, i;
      for (i = 0; i < 256; i++) { pre[i] = -1; fin[i] = i; len[i] = 1; first[i] = i; }
      function addEntry(p, byte) { pre[next] = p; fin[next] = byte; len[next] = len[p] + 1; first[next] = first[p]; next++; }
      for (i = 0; i < codes.length && out.length < OUT_CAP; i++) {
        var c = Number(codes[i]);
        if (c > next || (c === next && prev < 0)) break;
        if (c === next) addEntry(prev, first[prev]);
        else if (prev >= 0) addEntry(prev, first[c]);
        var base = out.length;
        out.length = base + len[c];
        for (var k = c, p = base + len[c] - 1; k >= 0; k = pre[k]) out[p--] = fin[k];
        prev = c;
      }
      return fromBytes(out);
    }
  });

  // --------------------------------------------------------------- Huffman
  // Code lengths from a Huffman tree (two-queue build; ties go to the lighter
  // leaf, then the lower code point, then the older merged node), then
  // canonical codes as in DEFLATE (RFC 1951 §3.2.2): shorter codes first,
  // equal lengths in code-point order.
  function huffmanCodes(cs) {
    var freq = new Map(), i;
    for (i = 0; i < cs.length; i++) freq.set(cs[i], (freq.get(cs[i]) || 0) + 1);
    var syms = Array.from(freq.keys()).sort(function (a, b) { return a.codePointAt(0) - b.codePointAt(0); });
    var leaves = syms.map(function (s, j) { return { w: freq.get(s), ord: j, sym: s }; });
    leaves.sort(function (a, b) { return a.w - b.w || a.ord - b.ord; });
    var lens = new Map();
    if (leaves.length === 1) lens.set(leaves[0].sym, 1);
    else {
      var merged = [], li = 0, mi = 0, ord = leaves.length;
      var take = function () {
        var a = leaves[li], b = merged[mi];
        if (a && (!b || a.w < b.w || (a.w === b.w && a.ord < b.ord))) { li++; return a; }
        mi++; return b;
      };
      for (i = 1; i < leaves.length; i++) {
        var x = take(), y = take();
        merged.push({ w: x.w + y.w, ord: ord++, kids: [x, y] });
      }
      var stack = [[merged[merged.length - 1], 0]];
      while (stack.length) {
        var top = stack.pop(), node = top[0];
        if (node.kids) { stack.push([node.kids[0], top[1] + 1]); stack.push([node.kids[1], top[1] + 1]); }
        else lens.set(node.sym, top[1]);
      }
    }
    var order = syms.slice().sort(function (a, b) { return lens.get(a) - lens.get(b) || a.codePointAt(0) - b.codePointAt(0); });
    var codes = new Map(), code = 0, prevLen = lens.get(order[0]);
    for (i = 0; i < order.length; i++) {
      var l = lens.get(order[i]);
      if (i) code = (code + 1) * Math.pow(2, l - prevLen);
      prevLen = l;
      var bits = code.toString(2);
      codes.set(order[i], '0'.repeat(l - bits.length) + bits);
    }
    return codes;
  }
  CL.add({
    id: 'huffman', name: 'Huffman code', cat: 'encoding', mono: true,
    blurb: 'The bit stream of a Huffman code built from the message: common characters get the shortest codes.',
    how: 'Count each character, keep merging the two rarest into one node until a tree remains, and give each character its path length; codes are then numbered canonically (shortest first). "ABRACADABRA" → A=0, B=100, C=101, D=110, R=111: 23 bits.',
    tags: 'huffman, prefix code, entropy, compression, bits, canonical',
    oneWay: 'The bits only decode with the code table built from the original message.',
    encode: function (text) {
      var cs = Array.from(String(text));
      if (!cs.length) return '';
      var codes = huffmanCodes(cs), out = [];
      for (var i = 0; i < cs.length; i++) out.push(codes.get(cs[i]));
      return out.join('');
    }
  });

  // ------------------------------------------------------------- LZ-String
  // Stream format of pieroxy's lz-string 1.x (compressToBase64 /
  // decompressFromBase64): LZW over UTF-16 code units with growing code
  // widths, codes written least significant bit first, 6 bits per Base64
  // character. Code 0/1 = new 8/16-bit literal follows, 2 = end of stream.
  var LZ64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function lzsCompress(src) {
    var out = [], acc = 0, pos = 0;
    function put(v, n) {
      for (var i = 0; i < n; i++) {
        acc = acc << 1 | (v & 1);
        v >>= 1;
        if (++pos === 6) { out.push(LZ64[acc]); acc = 0; pos = 0; }
      }
    }
    var dict = new Map(), fresh = new Map(), size = 3, width = 2, enlarge = 2, w = '';
    function grow() { if (--enlarge === 0) { enlarge = Math.pow(2, width); width++; } }
    function emit() {
      if (fresh.has(w)) {
        var c = w.charCodeAt(0);
        if (c < 256) { put(0, width); put(c, 8); } else { put(1, width); put(c, 16); }
        grow();
        fresh.delete(w);
      } else put(dict.get(w), width);
      grow();
    }
    for (var i = 0; i < src.length; i++) {
      var c = src.charAt(i);
      if (!dict.has(c)) { dict.set(c, size++); fresh.set(c, true); }
      var wc = w + c;
      if (dict.has(wc)) { w = wc; continue; }
      emit();
      dict.set(wc, size++);
      w = c;
    }
    if (w !== '') emit();
    put(2, width);
    put(0, 6 - pos);
    var res = out.join('');
    return res + '==='.slice(0, (4 - res.length % 4) % 4);
  }
  function lzsDecompress(s) {
    var n = s.length, index = 1, mask = 32;
    function v(i) { return i < n ? LZ64.indexOf(s.charAt(i)) : 0; }
    var val = v(0);
    function read(k) {
      var r = 0;
      for (var p = 0; p < k; p++) {
        if (val & mask) r += Math.pow(2, p);
        mask >>= 1;
        if (!mask) { mask = 32; val = v(index++); }
      }
      return r;
    }
    var dict = [], size = 4, width = 3, enlarge = 4, out = [], total = 0, w, entry;
    var head = read(2);
    if (head > 1) return '';
    w = String.fromCharCode(read(head ? 16 : 8));
    dict[3] = w;
    out.push(w);
    for (;;) {
      if (index > n || total > OUT_CAP) break;
      var code = read(width);
      if (code === 2) break;
      if (code < 2) { dict[size++] = String.fromCharCode(read(code ? 16 : 8)); code = size - 1; enlarge--; }
      if (enlarge === 0) { enlarge = Math.pow(2, width); width++; }
      if (code < size && code > 2) entry = dict[code];
      else if (code === size) entry = w + w.charAt(0);
      else break;
      out.push(entry);
      total += entry.length;
      dict[size++] = w + entry.charAt(0);
      w = entry;
      if (--enlarge === 0) { enlarge = Math.pow(2, width); width++; }
    }
    return out.join('');
  }
  CL.add({
    id: 'lz-string', name: 'LZ-String', cat: 'encoding', mono: true,
    blurb: 'LZ-based compression of the text as Base64, compatible with the lz-string JavaScript library.',
    how: 'An LZW variant that works on UTF-16 characters and widens its codes as the dictionary grows; the bit stream is written six bits per Base64 character. Same output as lz-string\'s compressToBase64.',
    tags: 'lz-string, lzstring, lz, compressToBase64, compression, base64, javascript',
    encode: function (text) {
      text = String(text);
      return text ? lzsCompress(text) : '';
    },
    decode: function (s) {
      return lzsDecompress(String(s).replace(/[^A-Za-z0-9+/]/g, ''));
    }
  });

  // ------------------------------------------------------ Deflate and Gzip
  // Runs bytes through a CompressionStream / DecompressionStream (built into
  // browsers and node 18+). Resolves with whatever came out; ok is false when
  // the stream failed (bad data, unsupported format).
  function pipe(make, bytes) {
    return new Promise(function (resolve) {
      var parts = [], total = 0, ok = true, r;
      function finish() {
        var out = new Uint8Array(total), o = 0;
        for (var i = 0; i < parts.length; i++) { out.set(parts[i], o); o += parts[i].length; }
        resolve({ ok: ok, bytes: out });
      }
      function quiet() {}
      try {
        var ts = make(), wr = ts.writable.getWriter();
        r = ts.readable.getReader();
        wr.write(bytes).catch(quiet);
        wr.close().catch(quiet);
      } catch (e) { ok = false; finish(); return; }
      (function pump() {
        r.read().then(function (res) {
          if (res.done) return finish();
          parts.push(res.value);
          total += res.value.length;
          if (total > OUT_CAP) { r.cancel().catch(quiet); return finish(); }
          pump();
        }, function () { ok = false; finish(); });
      })();
    });
  }
  function zipCipher(id, name, fmt, blurb, how, tags) {
    CL.add({
      id: id, name: name, cat: 'encoding', mono: true, async: true,
      blurb: blurb, how: how, tags: tags, norm: wellFormed,
      encode: function (text) {
        text = String(text);
        if (!text) return Promise.resolve('');
        if (typeof CompressionStream === 'undefined') return Promise.resolve('(compression is not available here)');
        return pipe(function () { return new CompressionStream(fmt); }, bytesOf(text)).then(function (r) {
          return r.ok ? U.b64(r.bytes) : '(compression is not available here)';
        });
      },
      // Bad or cut-off data gives back whatever inflated before the error.
      decode: function (s) {
        var bytes = U.unb64(s);
        if (!bytes.length || typeof DecompressionStream === 'undefined') return Promise.resolve('');
        return pipe(function () { return new DecompressionStream(fmt); }, bytes).then(function (r) {
          return fromBytes(r.bytes);
        });
      }
    });
  }
  zipCipher('deflate', 'Deflate (Base64)', 'deflate-raw',
    'Raw DEFLATE compression of the UTF-8 text, the method inside zip and PNG, shown as Base64.',
    'DEFLATE (RFC 1951) replaces repeats with back-references to earlier text and packs the result with Huffman codes. These are the raw compressed bytes, with no header, in Base64. "hello" → "y0jNyckHAA==".',
    'deflate, zlib, zip, inflate, rfc 1951, compression, base64');
  zipCipher('gzip', 'Gzip (Base64)', 'gzip',
    'Gzip-compressed UTF-8 text (a DEFLATE stream with the gzip header and checksum), shown as Base64.',
    'Gzip (RFC 1952) wraps DEFLATE data in a 10-byte header and ends it with a CRC-32 and the length, so every result starts "H4sI" in Base64.',
    'gzip, gz, gunzip, deflate, rfc 1952, compression, base64');

  // ------------------------------------------- Base2048, Base32768, Base65536
  // qntm's Unicode encodings. Each packs the bits of the bytes, most
  // significant first, into characters of a large repertoire; the final
  // character may come from a smaller repertoire that holds fewer bits, with
  // spare bits padded with 1s. Repertoires (code-point ranges, first and last)
  // are the published data of the reference packages: npm base2048 3.0.0,
  // base32768 5.0.1, base65536 5.0.0 (github.com/qntm). Base65536 indexes its
  // 16-bit repertoire with the first byte of each pair as the low byte.
  var REPS = {
    base2048: [[
      0x38, 0x39, 0x41, 0x5a, 0x61, 0x7a, 0xc6, 0xc6, 0xd0, 0xd0, 0xd8, 0xd8, 0xde, 0xdf, 0xe6,
      0xe6, 0xf0, 0xf0, 0xf8, 0xf8, 0xfe, 0xfe, 0x110, 0x111, 0x126, 0x127, 0x131, 0x131, 0x138,
      0x138, 0x141, 0x142, 0x14a, 0x14b, 0x152, 0x153, 0x166, 0x167, 0x180, 0x19f, 0x1a2, 0x1ae,
      0x1b1, 0x1c3, 0x1dd, 0x1dd, 0x1e4, 0x1e5, 0x1f6, 0x1f7, 0x21c, 0x21d, 0x220, 0x225, 0x234,
      0x2af, 0x370, 0x373, 0x376, 0x377, 0x37b, 0x37d, 0x37f, 0x37f, 0x391, 0x3a1, 0x3a3, 0x3a9,
      0x3b1, 0x3c9, 0x3cf, 0x3cf, 0x3d7, 0x3ef, 0x3f3, 0x3f3, 0x3f7, 0x3f8, 0x3fa, 0x3ff, 0x402,
      0x402, 0x404, 0x406, 0x408, 0x40b, 0x40f, 0x418, 0x41a, 0x438, 0x43a, 0x44f, 0x452, 0x452,
      0x454, 0x456, 0x458, 0x45b, 0x45f, 0x475, 0x478, 0x481, 0x48a, 0x4c0, 0x4c3, 0x4cf, 0x4d4,
      0x4d5, 0x4d8, 0x4d9, 0x4e0, 0x4e1, 0x4e8, 0x4e9, 0x4f6, 0x4f7, 0x4fa, 0x52f, 0x531, 0x556,
      0x561, 0x586, 0x5d0, 0x5ea, 0x5f0, 0x5f2, 0x620, 0x621, 0x627, 0x63f, 0x641, 0x64a, 0x660,
      0x669, 0x66e, 0x66f, 0x671, 0x674, 0x679, 0x6bf, 0x6c1, 0x6c1, 0x6c3, 0x6d2, 0x6d5, 0x6d5,
      0x6ee, 0x6fc, 0x6ff, 0x6ff, 0x710, 0x710, 0x712, 0x72f, 0x74d, 0x7a5, 0x7b1, 0x7b1, 0x7c0,
      0x7ea, 0x800, 0x815, 0x840, 0x858, 0x860, 0x86a, 0x8a0, 0x8b4, 0x8b6, 0x8bd, 0x904, 0x928,
      0x92a, 0x930, 0x932, 0x933, 0x935, 0x939, 0x93d, 0x93d, 0x950, 0x950, 0x960, 0x961, 0x966,
      0x96f, 0x972, 0x980, 0x985, 0x98c, 0x98f, 0x990, 0x993, 0x9a8, 0x9aa, 0x9b0, 0x9b2, 0x9b2,
      0x9b6, 0x9b9, 0x9bd, 0x9bd, 0x9ce, 0x9ce, 0x9e0, 0x9e1, 0x9e6, 0x9f1, 0x9f4, 0x9f9, 0x9fc,
      0x9fc, 0xa05, 0xa0a, 0xa0f, 0xa10, 0xa13, 0xa28, 0xa2a, 0xa30, 0xa32, 0xa32, 0xa35, 0xa35,
      0xa38, 0xa39, 0xa5c, 0xa5c, 0xa66, 0xa6f, 0xa72, 0xa74, 0xa85, 0xa8d, 0xa8f, 0xa91, 0xa93,
      0xaa8, 0xaaa, 0xab0, 0xab2, 0xab3, 0xab5, 0xab9, 0xabd, 0xabd, 0xad0, 0xad0, 0xae0, 0xae1,
      0xae6, 0xaef, 0xaf9, 0xaf9, 0xb05, 0xb0c, 0xb0f, 0xb10, 0xb13, 0xb28, 0xb2a, 0xb30, 0xb32,
      0xb33, 0xb35, 0xb39, 0xb3d, 0xb3d, 0xb5f, 0xb61, 0xb66, 0xb6f, 0xb71, 0xb77, 0xb83, 0xb83,
      0xb85, 0xb8a, 0xb8e, 0xb90, 0xb92, 0xb93, 0xb95, 0xb95, 0xb99, 0xb9a, 0xb9c, 0xb9c, 0xb9e,
      0xb9f, 0xba3, 0xba4, 0xba8, 0xbaa, 0xbae, 0xbb9, 0xbd0, 0xbd0, 0xbe6, 0xbf2, 0xc05, 0xc0c,
      0xc0e, 0xc10, 0xc12, 0xc28, 0xc2a, 0xc39, 0xc3d, 0xc3d, 0xc58, 0xc5a, 0xc60, 0xc61, 0xc66,
      0xc6f, 0xc78, 0xc7e, 0xc80, 0xc80, 0xc85, 0xc8c, 0xc8e, 0xc90, 0xc92, 0xca8, 0xcaa, 0xcb3,
      0xcb5, 0xcb9, 0xcbd, 0xcbd, 0xcde, 0xcde, 0xce0, 0xce1, 0xce6, 0xcef, 0xcf1, 0xcf2, 0xd05,
      0xd0c, 0xd0e, 0xd10, 0xd12, 0xd3a, 0xd3d, 0xd3d, 0xd4e, 0xd4e, 0xd54, 0xd56, 0xd58, 0xd61,
      0xd66, 0xd78, 0xd7a, 0xd7f, 0xd85, 0xd96, 0xd9a, 0xdb1, 0xdb3, 0xdbb, 0xdbd, 0xdbd, 0xdc0,
      0xdc6, 0xde6, 0xdef, 0xe01, 0xe30, 0xe32, 0xe32, 0xe40, 0xe45, 0xe50, 0xe59, 0xe81, 0xe82,
      0xe84, 0xe84, 0xe87, 0xe88, 0xe8a, 0xe8a, 0xe8d, 0xe8d, 0xe94, 0xe97, 0xe99, 0xe9f, 0xea1,
      0xea3, 0xea5, 0xea5, 0xea7, 0xea7, 0xeaa, 0xeab, 0xead, 0xeb0, 0xeb2, 0xeb2, 0xebd, 0xebd,
      0xec0, 0xec4, 0xed0, 0xed9, 0xede, 0xedf, 0xf00, 0xf00, 0xf20, 0xf33, 0xf40, 0xf42, 0xf44,
      0xf47, 0xf49, 0xf4c, 0xf4e, 0xf51, 0xf53, 0xf56, 0xf58, 0xf5b, 0xf5d, 0xf68, 0xf6a, 0xf6c,
      0xf88, 0xf8c, 0x1000, 0x1025, 0x1027, 0x102a, 0x103f, 0x1049, 0x1050, 0x1055
    ], [
      0x30, 0x37
    ]],
    base32768: [[
      0x4a0, 0x4bf, 0x500, 0x51f, 0x680, 0x6bf, 0x760, 0x79f, 0x7c0, 0x7df, 0x1000, 0x101f,
      0x10a0, 0x10bf, 0x1100, 0x115f, 0x1180, 0x119f, 0x11e0, 0x123f, 0x1260, 0x127f, 0x12e0,
      0x12ff, 0x1320, 0x133f, 0x13a0, 0x13df, 0x1420, 0x165f, 0x16a0, 0x16df, 0x1780, 0x179f,
      0x1820, 0x185f, 0x18c0, 0x18df, 0x1980, 0x199f, 0x19e0, 0x19ff, 0x1a20, 0x1a3f, 0x1bc0,
      0x1bdf, 0x1c00, 0x1c1f, 0x1d00, 0x1d1f, 0x21e0, 0x21ff, 0x22c0, 0x22df, 0x2340, 0x23df,
      0x2400, 0x241f, 0x2500, 0x275f, 0x2780, 0x27bf, 0x2800, 0x297f, 0x29a0, 0x29bf, 0x2a20,
      0x2a5f, 0x2a80, 0x2abf, 0x2ae0, 0x2b5f, 0x2c00, 0x2c1f, 0x2c80, 0x2cdf, 0x2d00, 0x2d1f,
      0x2d40, 0x2d5f, 0x2ea0, 0x2edf, 0x31c0, 0x31df, 0x3400, 0x4d9f, 0x4dc0, 0x9fbf, 0xa000,
      0xa47f, 0xa4a0, 0xa4bf, 0xa500, 0xa5ff, 0xa640, 0xa65f, 0xa6a0, 0xa6df, 0xa700, 0xa75f,
      0xa780, 0xa79f, 0xa840, 0xa85f
    ], [
      0x180, 0x19f, 0x240, 0x29f
    ]],
    base65536: [[
      0x3400, 0x4cff, 0x4e00, 0x9eff, 0xa100, 0xa3ff, 0xa500, 0xa5ff, 0x10600, 0x106ff, 0x12000,
      0x122ff, 0x13000, 0x133ff, 0x14400, 0x145ff, 0x16800, 0x169ff, 0x20000, 0x285ff
    ], [
      0x1500, 0x15ff
    ]]
  };
  function baseN(bits, flats, lowFirst) {
    var tabs = flats.map(function (flat, r) {
      var lo = [], hi = [], off = [], n = 0;
      for (var i = 0; i < flat.length; i += 2) {
        lo.push(flat[i]); hi.push(flat[i + 1]); off.push(n);
        n += flat[i + 1] - flat[i] + 1;
      }
      return { bits: bits - 8 * r, lo: lo, hi: hi, off: off };
    });
    // The smallest repertoire comes last.
    tabs.sort(function (a, b) { return b.bits - a.bits; });
    function swap(z) { return (z & 255) << 8 | z >> 8; }
    function chr(t, z) {
      var a = 0, b = t.off.length - 1;
      while (a < b) { var m = (a + b + 1) >> 1; if (t.off[m] <= z) a = m; else b = m - 1; }
      return String.fromCodePoint(t.lo[a] + z - t.off[a]);
    }
    function val(t, cp) {
      var a = 0, b = t.lo.length - 1;
      while (a < b) { var m = (a + b + 1) >> 1; if (t.lo[m] <= cp) a = m; else b = m - 1; }
      return cp >= t.lo[a] && cp <= t.hi[a] ? t.off[a] + cp - t.lo[a] : -1;
    }
    return {
      encode: function (bytes) {
        var out = [], z = 0, nz = 0, i, j;
        for (i = 0; i < bytes.length; i++) {
          for (j = 7; j >= 0; j--) {
            z = z << 1 | (bytes[i] >> j & 1);
            if (++nz === bits) { out.push(chr(tabs[0], lowFirst ? swap(z) : z)); z = 0; nz = 0; }
          }
        }
        if (nz) {
          for (i = tabs.length - 1; tabs[i].bits < nz; i--);
          while (nz < tabs[i].bits) { z = z << 1 | 1; nz++; }
          out.push(chr(tabs[i], z));
        }
        return out.join('');
      },
      // Characters outside the repertoires are skipped; a final-only
      // character anywhere but at the end is skipped too.
      decode: function (str) {
        var cps = codePoints(str), seen = [], i, t, z;
        for (i = 0; i < cps.length; i++) {
          for (t = 0; t < tabs.length; t++) {
            z = val(tabs[t], cps[i]);
            if (z >= 0) { seen.push([tabs[t].bits, lowFirst && !t ? swap(z) : z]); break; }
          }
        }
        var bytes = [], acc = 0, nacc = 0;
        for (i = 0; i < seen.length; i++) {
          var nb = seen[i][0];
          if (nb !== bits && i !== seen.length - 1) continue;
          for (var j = nb - 1; j >= 0; j--) {
            acc = acc << 1 | (seen[i][1] >> j & 1);
            if (++nacc === 8) { bytes.push(acc); acc = 0; nacc = 0; }
          }
        }
        return fromBytes(bytes);
      }
    };
  }
  function qntm(id, name, bits, rep, blurb, how, tags, lowFirst) {
    var codec = null;
    function get() { return codec || (codec = baseN(bits, REPS[rep], lowFirst)); }
    CL.add({
      id: id, name: name, cat: 'encoding', mono: true,
      blurb: blurb, how: how, tags: tags, norm: wellFormed,
      encode: function (text) { return get().encode(bytesOf(text)); },
      decode: function (s) { return get().decode(String(s)); }
    });
  }
  qntm('base2048', 'Base2048', 11, 'base2048',
    'Packs 11 bits into each character, drawn from 2,048 letters of many scripts (made to fit in a tweet).',
    'The UTF-8 bytes are cut into 11-bit pieces and each piece picks one of 2,048 letters (Latin, Greek, Cyrillic, Arabic, Indic, Thai…); a short tail uses the digits 0–7. Matches qntm\'s base2048.',
    'base2048, qntm, twitter, tweet, unicode, binary to text');
  qntm('base32768', 'Base32768', 15, 'base32768',
    'Packs 15 bits into each character from 32,768 BMP code points (CJK, Yi, box drawing…): dense in UTF-16.',
    'The UTF-8 bytes are cut into 15-bit pieces, each one character from 32,768 printable code points; a short tail uses a smaller 128-character set. Matches qntm\'s base32768.',
    'base32768, qntm, utf-16, unicode, cjk, binary to text');
  qntm('base65536', 'Base65536', 16, 'base65536',
    'Two bytes per character, drawn from 65,536 code points (mostly CJK, Egyptian hieroglyphs, cuneiform).',
    'Every pair of UTF-8 bytes becomes one character from 256 blocks of 256 printable code points; an odd final byte uses a 256-character Canadian Syllabics block. Matches qntm\'s base65536.',
    'base65536, qntm, unicode, cjk, hieroglyphs, binary to text', true);

  // ------------------------------------------------------------ hidden text
  // Zero-width: 8 marks per UTF-8 byte (U+200B = 0, U+200C = 1, most
  // significant bit first), bytes separated by U+200D.
  CL.add({
    id: 'zero-width', name: 'Zero-width characters', cat: 'hidden',
    blurb: 'Hides the message as invisible zero-width spaces and non-joiners that paste anywhere.',
    how: 'Each UTF-8 byte becomes eight invisible marks: zero-width space (U+200B) for 0 and zero-width non-joiner (U+200C) for 1, with a zero-width joiner (U+200D) between bytes. Decoding ignores any visible text around them.',
    tags: 'zero width, zwsp, zwnj, zwj, invisible, steganography, hidden, binary',
    norm: wellFormed,
    encode: function (text) {
      var b = bytesOf(text), out = [];
      for (var i = 0; i < b.length; i++) {
        var s = '';
        for (var j = 7; j >= 0; j--) s += b[i] >> j & 1 ? '‌' : '​';
        out.push(s);
      }
      return out.join('‍');
    },
    // A separator drops an incomplete byte, so one lost mark costs one byte.
    decode: function (s) {
      s = String(s);
      var bytes = [], acc = 0, n = 0;
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c === 0x200D) { acc = 0; n = 0; continue; }
        if (c !== 0x200B && c !== 0x200C) continue;
        acc = acc << 1 | (c === 0x200C ? 1 : 0);
        if (++n === 8) { bytes.push(acc); acc = 0; n = 0; }
      }
      return fromBytes(bytes);
    }
  });

  // Tags block (added in Unicode 3.1; see the standard's "Tag Characters"
  // section): U+E0020–U+E007E mirror the printable ASCII characters 0x20–0x7E.
  CL.add({
    id: 'tag-chars', name: 'Invisible tag characters', cat: 'hidden',
    blurb: 'Printable ASCII written with the invisible Unicode Tags block (U+E0020–E007E).',
    how: 'Each printable ASCII character moves up to its twin in the Tags block (add U+E0000), which renders as nothing: "Hi" → U+E0048 U+E0069. Anything outside printable ASCII is dropped.',
    tags: 'tags, tag characters, unicode tags, invisible, ascii smuggling, steganography, hidden',
    lossy: 'Only printable ASCII is kept; accents, emoji, line breaks and other characters are dropped.',
    norm: function (text) { return String(text).replace(/[^\x20-\x7e]/g, ''); },
    encode: function (text) {
      text = String(text);
      var out = '';
      for (var i = 0; i < text.length; i++) {
        var c = text.charCodeAt(i);
        if (c >= 0x20 && c <= 0x7e) out += String.fromCodePoint(0xE0000 + c);
      }
      return out;
    },
    decode: function (s) {
      var cps = codePoints(s), out = '';
      for (var i = 0; i < cps.length; i++) {
        if (cps[i] >= 0xE0020 && cps[i] <= 0xE007E) out += String.fromCharCode(cps[i] - 0xE0000);
      }
      return out;
    }
  });

  function isSelector(c) { return (c >= 0xFE00 && c <= 0xFE0F) || (c >= 0xE0100 && c <= 0xE01EF); }
  // The visible part of a hidden-in-an-emoji message: the chosen text with any
  // stray selectors taken out (an emoji keeps its own U+FE0F), capped at 16
  // characters and always ending in U+FE0F, which marks where the data starts.
  function carrier(c) {
    var cps = codePoints(String(c == null ? '' : c).replace(/[\r\n\t]+/g, ' ').trim()), out = [];
    for (var i = 0; i < cps.length && out.length < 16; i++) {
      var x = cps[i];
      if (isSelector(x) && !(x === 0xFE0F && out.length && !isSelector(out[out.length - 1]))) continue;
      out.push(x);
    }
    if (!out.length) out = [0x1F642];
    if (out[out.length - 1] !== 0xFE0F) out.push(0xFE0F);
    return String.fromCodePoint.apply(String, out);
  }

  // One variation selector per UTF-8 byte after a carrier emoji: bytes 0–15
  // are VS1–VS16 (U+FE00–FE0F), bytes 16–255 are VS17–VS256
  // (U+E0100–E01EF). Text renders the emoji alone.
  CL.add({
    id: 'emoji-hide', name: 'Hidden in an emoji', cat: 'hidden',
    blurb: 'One emoji of your choice that carries the whole message in invisible variation selectors after it.',
    how: 'Each UTF-8 byte becomes one of the 256 Unicode variation selectors (bytes 0–15 → U+FE00–FE0F, 16–255 → U+E0100–E01EF), all tucked after one emoji, which still shows on its own. Pick the emoji in Translate, or type your own (a word works too).',
    tags: 'emoji, variation selector, invisible, smuggle, steganography, hidden, smiley, carrier',
    options: [{ id: 'carrier', label: 'Emoji', def: '🙂', max: 16,
      choices: ['🙂', '😉', '🤫', '👻', '🐱', '🦊', '🌙', '⭐', '🔥', '🌹', '🎁', '❤️'] }],
    norm: wellFormed,
    encode: function (text, o) {
      var b = bytesOf(text);
      if (!b.length) return '';
      var out = [carrier(o && o.carrier)];
      for (var i = 0; i < b.length; i++) out.push(String.fromCodePoint(b[i] < 16 ? 0xFE00 + b[i] : 0xE0100 + b[i] - 16));
      return out.join('');
    },
    // An emoji's own U+FE0F (❤️, 🏳️‍🌈) sits right after a visible character;
    // every selector of the message follows another selector, because the
    // carrier always ends in U+FE0F. So a U+FE0F after a visible character
    // is presentation, not data.
    decode: function (s) {
      var cps = codePoints(s), bytes = [];
      for (var i = 0; i < cps.length; i++) {
        var c = cps[i];
        if (c === 0xFE0F && i > 0 && !isSelector(cps[i - 1])) continue;
        if (c >= 0xFE00 && c <= 0xFE0F) bytes.push(c - 0xFE00);
        else if (c >= 0xE0100 && c <= 0xE01EF) bytes.push(c - 0xE0100 + 16);
      }
      return fromBytes(bytes);
    }
  });

  // Bits as space (0) and tab (1), the way the Whitespace language writes
  // numbers; one line of eight per UTF-8 byte.
  CL.add({
    id: 'whitespace', name: 'Whitespace code', cat: 'hidden', mono: true,
    blurb: 'The message as blank lines of spaces and tabs: one line of eight per byte.',
    how: 'Each UTF-8 byte is written in binary on its own line, space for 0 and tab for 1: "A" (01000001) → space, tab, five spaces, tab.',
    tags: 'whitespace, spaces, tabs, blank, binary, steganography, hidden, snow',
    norm: wellFormed,
    encode: function (text) {
      var b = bytesOf(text), out = [];
      for (var i = 0; i < b.length; i++) {
        var s = '';
        for (var j = 7; j >= 0; j--) s += b[i] >> j & 1 ? '\t' : ' ';
        out.push(s);
      }
      return out.join('\n');
    },
    // A short line is padded with spaces (0s) on the right, which undoes
    // editors that trim trailing spaces. Other characters are ignored.
    decode: function (s) {
      s = String(s);
      var bytes = [], acc = 0, n = 0;
      function flush() { if (n) { bytes.push(acc << (8 - n) & 255); acc = 0; n = 0; } }
      for (var i = 0; i < s.length; i++) {
        var c = s[i];
        if (c === '\n') { flush(); continue; }
        if (c !== ' ' && c !== '\t') continue;
        acc = acc << 1 | (c === '\t' ? 1 : 0);
        if (++n === 8) flush();
      }
      flush();
      return fromBytes(bytes);
    }
  });

  var BASES = 'ACGT';
  CL.add({
    id: 'dna', name: 'DNA bases', cat: 'hidden', mono: true,
    blurb: 'The bytes of the message spelled in the four DNA letters, two bits per base.',
    how: 'Each UTF-8 byte splits into four 2-bit pairs, written A=00, C=01, G=10, T=11: "Hi" (01001000 01101001) → CAGACGGC.',
    tags: 'dna, genetic, bases, nucleotide, acgt, gattaca, biology, binary',
    norm: wellFormed,
    encode: function (text) {
      var b = bytesOf(text), out = [];
      for (var i = 0; i < b.length; i++) out.push(BASES[b[i] >> 6] + BASES[b[i] >> 4 & 3] + BASES[b[i] >> 2 & 3] + BASES[b[i] & 3]);
      return out.join('');
    },
    // Any case; U counts as T (RNA); other characters are ignored.
    decode: function (s) {
      var t = String(s).toUpperCase().replace(/U/g, 'T').replace(/[^ACGT]/g, ''), bytes = [];
      for (var i = 0; i + 4 <= t.length; i += 4) {
        bytes.push(BASES.indexOf(t[i]) << 6 | BASES.indexOf(t[i + 1]) << 4 | BASES.indexOf(t[i + 2]) << 2 | BASES.indexOf(t[i + 3]));
      }
      return fromBytes(bytes);
    }
  });
})(globalThis.CipherLab);
