/* Cipher Lab — byte encodings: the Base-N family (Base64 … basE91), hex,
 * binary, UTF-16 units and code points, web and mail encodings (URL, HTML
 * entities, quoted-printable, MIME encoded-words), file framings (uuencode,
 * xxencode, yEnc, BinHex 4.0, hexdump), Punycode, EBCDIC and regex escaping.
 * Unless a cipher says otherwise it encodes the text's UTF-8 bytes. */
(function (CL) {
  'use strict';
  var U = CL.util;

  // ------------------------------------------------------------------ helpers
  function str(s) { return s == null ? '' : String(s); }
  function bytesOf(text) { return U.utf8(str(text)); }
  // UTF-8 bytes → text. TextDecoder drops a leading byte-order mark, so put
  // it back: it was part of the text.
  function textOf(b) {
    if (!(b instanceof Uint8Array)) b = new Uint8Array(b);
    var s = U.utf8d(b);
    if (b.length > 2 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf && s.charCodeAt(0) !== 0xfeff) s = '\ufeff' + s;
    return s;
  }
  // What a UTF-8 round trip gives back: lone surrogates become U+FFFD.
  function wellFormed(t) {
    t = str(t);
    if (!/[\ud800-\udfff]/.test(t)) return t;
    var out = '';
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < t.length) {
        var d = t.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) { out += t[i] + t[i + 1]; i++; continue; }
      }
      out += c >= 0xd800 && c <= 0xdfff ? '\ufffd' : t[i];
    }
    return out;
  }
  function hex2(n) { return (n < 16 ? '0' : '') + n.toString(16); }
  function HEX2(n) { return hex2(n).toUpperCase(); }
  function latin1(b) {
    var s = '';
    for (var i = 0; i < b.length; i += 4096) s += String.fromCharCode.apply(null, Array.prototype.slice.call(b, i, i + 4096));
    return s;
  }
  function lines(s) { return s.split(/\r\n|\r|\n/); }

  // Register one cipher: all of them are mono 'encoding' ciphers whose
  // decoders never throw.
  function add(def) {
    def.cat = 'encoding';
    def.mono = true;
    var enc = def.encode, dec = def.decode;
    def.encode = function (t) { return enc(str(t)); };
    if (dec) def.decode = function (s) { try { return dec(str(s)); } catch (e) { return ''; } };
    CL.add(def);
  }
  // A cipher over the text's UTF-8 bytes: encB(bytes) → string and
  // decB(string) → bytes (array or Uint8Array).
  function addBytes(def, encB, decB) {
    def.encode = function (t) { return encB(bytesOf(t)); };
    def.decode = function (s) { return textOf(decB(s)); };
    if (!def.norm) def.norm = wellFormed;
    add(def);
  }
  // Values of the characters of s found in `map` (others are skipped).
  function digitsOf(s, map) {
    var out = [];
    for (var i = 0; i < s.length; i++) { var v = map[s[i]]; if (v !== undefined) out.push(v); }
    return out;
  }
  function mapOf(alpha) { var m = {}; for (var i = 0; i < alpha.length; i++) m[alpha[i]] = i; return m; }

  // ---------------------------------------------------- big-number Base-N
  // The bytes as one big-endian integer written in base alpha.length; each
  // leading zero byte becomes one alpha[0] (the Base58 convention), so leading
  // zeros survive. Converted by divide and conquer on BigInt (the schoolbook
  // method is quadratic), with leaves of k digits that fit in a double.
  function leafDigits(N) { var k = 1, M = N; while (M * N <= 9007199254740991) { M *= N; k++; } return k; }
  // [N^k, N^2k, N^4k, …], squaring while more(list) says so.
  function powers(N, k, more) {
    var p = BigInt(1), BN = BigInt(N);
    for (var i = 0; i < k; i++) p *= BN;
    var list = [p];
    while (more(list)) list.push(list[list.length - 1] * list[list.length - 1]);
    return list;
  }
  function bigEnc(b, alpha) {
    var N = alpha.length, k = leafDigits(N), zeros = 0;
    while (zeros < b.length && b[zeros] === 0) zeros++;
    var lead = new Array(zeros + 1).join(alpha[0]);
    if (zeros === b.length) return lead;
    var x = BigInt('0x' + U.hex(b.subarray(zeros)));
    var pw = powers(N, k, function (l) { return l[l.length - 1] <= x; });
    // v < pw[i], written as exactly k·2^i digits.
    function rec(v, i) {
      if (!i) {
        var n = Number(v), s = '';
        for (var j = 0; j < k; j++) { s = alpha[n % N] + s; n = Math.floor(n / N); }
        return s;
      }
      return rec(v / pw[i - 1], i - 1) + rec(v % pw[i - 1], i - 1);
    }
    var s = rec(x, pw.length - 1), z = 0;
    while (s[z] === alpha[0]) z++;
    return lead + s.slice(z);
  }
  function bigDec(d, N) {
    var k = leafDigits(N), zeros = 0, out = [], i;
    while (zeros < d.length && d[zeros] === 0) zeros++;
    for (i = 0; i < zeros; i++) out.push(0);
    if (zeros === d.length) return out;
    var len = d.length - zeros;
    var pw = powers(N, k, function (l) { return k * Math.pow(2, l.length) < len; });
    // Digits d[lo..hi) → BigInt, splitting off a low part of k·2^j digits.
    function rec(lo, hi) {
      var n = hi - lo, j = 0;
      if (n <= k) { var v = 0; for (var q = lo; q < hi; q++) v = v * N + d[q]; return BigInt(v); }
      while (k * Math.pow(2, j + 1) < n) j++;
      var mid = hi - k * Math.pow(2, j);
      return rec(lo, mid) * pw[j] + rec(mid, hi);
    }
    var hx = rec(zeros, d.length).toString(16);
    if (hx.length % 2) hx = '0' + hx;
    for (i = 0; i < hx.length; i += 2) out.push(parseInt(hx.substr(i, 2), 16));
    return out;
  }
  function addBig(def, alpha, fold) {
    var map = mapOf(alpha);
    addBytes(def, function (b) { return bigEnc(b, alpha); }, function (s) {
      return bigDec(digitsOf(fold ? s.toLowerCase() : s, map), alpha.length);
    });
  }

  // ---------------------------------------------------------------- Base85
  // Every 4 bytes → a 32-bit number → 5 base-85 digits; a short last group of
  // n bytes is zero-padded and gives n + 1 digits.
  function b85Enc(b, alpha, zShort) {
    var out = [], i, j;
    for (i = 0; i < b.length; i += 4) {
      var n = Math.min(4, b.length - i), v = 0;
      for (j = 0; j < 4; j++) v = v * 256 + (j < n ? b[i + j] : 0);
      if (zShort && n === 4 && v === 0) { out.push('z'); continue; }
      var d = [];
      for (j = 0; j < 5; j++) { d.unshift(alpha[v % 85]); v = Math.floor(v / 85); }
      out.push(d.slice(0, n + 1).join(''));
    }
    return out.join('');
  }
  // Digit values → bytes; a short last group is padded with the top digit (84).
  function b85Group(out, g) {
    var n = g.length;
    if (n < 2) return;
    while (g.length < 5) g.push(84);
    var v = (((g[0] * 85 + g[1]) * 85 + g[2]) * 85 + g[3]) * 85 + g[4];
    v = v % 4294967296;
    var b = [Math.floor(v / 16777216), Math.floor(v / 65536) & 255, Math.floor(v / 256) & 255, v & 255];
    for (var i = 0; i < n - 1; i++) out.push(b[i]);
  }
  function b85Dec(vals) {
    var out = [];
    for (var i = 0; i < vals.length; i += 5) b85Group(out, vals.slice(i, i + 5));
    return out;
  }
  var R85 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  var Z85 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';

  // ------------------------------------------------------------- hex parsing
  // Hex digits → bytes. Whitespace-separated tokens of one or two digits are
  // one byte each; otherwise the digits are read in pairs.
  function hexBytes(s) {
    var toks = s.replace(/0x(?=[0-9a-f])/gi, ' ').split(/[^0-9a-fA-F]+/).filter(Boolean), out = [], i;
    if (toks.every(function (t) { return t.length <= 2; })) {
      for (i = 0; i < toks.length; i++) out.push(parseInt(toks[i], 16));
      return out;
    }
    var h = toks.join('');
    for (i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.substr(i, 2), 16));
    return out;
  }

  // =============================================================== Base-N
  addBytes({
    id: 'base64', name: 'Base64',
    blurb: 'The standard 64-character binary-to-text encoding used in email, data URLs and JSON (RFC 4648).',
    how: 'Every 3 bytes (24 bits) become 4 characters from A–Z, a–z, 0–9, + and /; "=" pads the last group. "Hi" → SGk=.',
    tags: 'b64, rfc 4648, mime, data url, base 64'
  }, U.b64, U.unb64);

  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', B32M = mapOf(B32);
  addBytes({
    id: 'base32', name: 'Base32',
    blurb: 'RFC 4648 Base32: A–Z and 2–7, five bits per character. Used for TOTP secrets and onion addresses.',
    how: 'Every 5 bytes (40 bits) become 8 characters; "=" pads the final group. "Hi" → JBUQ====.',
    tags: 'b32, rfc 4648, base 32, totp'
  }, function (b) {
    var s = '', acc = 0, n = 0;
    for (var i = 0; i < b.length; i++) {
      acc = (acc << 8 | b[i]) & 0xffff; n += 8;
      while (n >= 5) { n -= 5; s += B32[acc >> n & 31]; }
    }
    if (n) s += B32[acc << (5 - n) & 31];
    while (s.length % 8) s += '=';
    return s;
  }, function (s) {
    var v = digitsOf(s.toUpperCase(), B32M), out = [], acc = 0, n = 0;
    for (var i = 0; i < v.length; i++) {
      acc = (acc << 5 | v[i]) & 0xffff; n += 5;
      if (n >= 8) { n -= 8; out.push(acc >> n & 255); }
    }
    return out;
  });

  addBig({
    id: 'base36', name: 'Base36',
    blurb: 'The bytes read as one big number and written in base 36 with the digits 0–9 and a–z.',
    how: 'The UTF-8 bytes form one big-endian integer written with 0–9 and a–z; each leading zero byte becomes a leading 0 so it decodes back. "Hi" (18537) → eax.',
    tags: 'base 36, radix, big number, alphanumeric'
  }, '0123456789abcdefghijklmnopqrstuvwxyz', true);

  // RFC 9285: n = c + 45·d + 45²·e for each byte pair.
  var B45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', B45M = mapOf(B45);
  addBytes({
    id: 'base45', name: 'Base45',
    blurb: 'RFC 9285 encoding with 45 QR-code-friendly characters; used in EU digital COVID certificates.',
    how: 'Each byte pair, read as a number n, becomes three characters c d e with n = c + 45·d + 45²·e; a lone last byte gives two. Space is one of the 45 symbols. "AB" → BB8.',
    tags: 'base 45, rfc 9285, qr code, covid certificate'
  }, function (b) {
    var s = '';
    for (var i = 0; i < b.length; i += 2) {
      if (i + 1 < b.length) { var n = b[i] * 256 + b[i + 1]; s += B45[n % 45] + B45[Math.floor(n / 45) % 45] + B45[Math.floor(n / 2025)]; }
      else s += B45[b[i] % 45] + B45[Math.floor(b[i] / 45)];
    }
    return s;
  }, function (s) {
    // Only line breaks and tabs are noise here: space is a Base45 digit.
    var v = digitsOf(s.toUpperCase().replace(/[\r\n\t]/g, ''), B45M), out = [];
    for (var i = 0; i + 1 < v.length; i += 3) {
      if (i + 2 < v.length) { var n = v[i] + v[i + 1] * 45 + v[i + 2] * 2025; out.push(n >> 8 & 255, n & 255); }
      else out.push((v[i] + v[i + 1] * 45) & 255);
    }
    return out;
  });

  addBig({
    id: 'base58', name: 'Base58',
    blurb: 'Bitcoin\'s Base58: the bytes as one big number, leaving out the look-alikes 0, O, I and l.',
    how: 'The bytes form one big integer written in base 58; each leading zero byte becomes a leading "1". "Hello World!" → 2NEpo7TZRRrLZSi2U.',
    tags: 'base 58, bitcoin, btc, address, ipfs'
  }, '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz');

  addBig({
    id: 'base62', name: 'Base62',
    blurb: 'The bytes as one big number in base 62 (0–9, A–Z, a–z): compact and URL-safe, with no punctuation.',
    how: 'Like Base58 but with all 62 letters and digits; each leading zero byte becomes a leading 0. "Hi" → 4oz.',
    tags: 'base 62, short url, alphanumeric, big number'
  }, '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');

  var R85M = mapOf(R85);
  addBytes({
    id: 'base85', name: 'Base85',
    blurb: 'Packs every 4 bytes into 5 characters from an 85-symbol alphabet (RFC 1924 / git / Python b85encode).',
    how: 'Each 4-byte group is read as a 32-bit number and written as 5 base-85 digits; a short last group of n bytes gives n + 1 characters. "Hello" → NM&qnZv.',
    tags: 'base 85, rfc 1924, git, b85'
  }, function (b) { return b85Enc(b, R85); }, function (s) { return b85Dec(digitsOf(s, R85M)); });

  addBytes({
    id: 'ascii85', name: 'Ascii85',
    blurb: 'Adobe\'s Base85 from PostScript and PDF: characters ! to u inside <~ ~>, with z for four zero bytes.',
    how: 'Each 4 bytes become 5 characters (! = 0 … u = 84); an all-zero group is written z, and a short last group of n bytes gives n + 1 characters. "Hello" → <~87cURDZ~>.',
    tags: 'base85, a85, adobe, pdf, postscript, btoa'
  }, function (b) { return '<~' + b85Enc(b, '!"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstu', true) + '~>'; }, function (s) {
    var a = s.indexOf('<~');
    if (a >= 0) s = s.slice(a + 2);
    var e = s.indexOf('~>');
    if (e >= 0) s = s.slice(0, e);
    var out = [], g = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c === 122 && !g.length) { out.push(0, 0, 0, 0); continue; } // z
      if (c === 121 && !g.length) { out.push(32, 32, 32, 32); continue; } // y (btoa: four spaces)
      if (c < 33 || c > 117) continue;
      g.push(c - 33);
      if (g.length === 5) { b85Group(out, g); g = []; }
    }
    b85Group(out, g);
    return out;
  });

  var Z85M = mapOf(Z85);
  addBytes({
    id: 'z85', name: 'Z85',
    blurb: 'ZeroMQ\'s Base85 variant with a source-code-friendly alphabet, working on 4-byte blocks.',
    how: 'Each 4 bytes become 5 characters. Z85 needs a multiple of 4 bytes, so the text is padded with NUL bytes, and decoding strips trailing NULs again.',
    tags: 'base85, zeromq, zmq, z85',
    lossy: 'Trailing NUL characters are stripped with the padding',
    norm: function (t) { return wellFormed(t).replace(/\u0000+$/, ''); }
  }, function (b) {
    var p = new Uint8Array(Math.ceil(b.length / 4) * 4);
    p.set(b);
    return b85Enc(p, Z85);
  }, function (s) {
    var out = b85Dec(digitsOf(s, Z85M)), n = out.length;
    while (n && out[n - 1] === 0) n--;
    return out.slice(0, n);
  });

  // basE91 by Joachim Henke (basE91 0.6.0 reference, BSD): 13 or 14 bits at a
  // time, each chunk written as two base-91 digits.
  var B91 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"', B91M = mapOf(B91);
  addBytes({
    id: 'base91', name: 'basE91',
    blurb: 'Joachim Henke\'s basE91: 91 printable characters, about 23% overhead instead of Base64\'s 33%.',
    how: 'Bits are taken 13 at a time (14 when the 13-bit value is small enough), and each chunk is written as two base-91 digits. "test" → fPNKd.',
    tags: 'base 91, base91, henke'
  }, function (bytes) {
    var b = 0, n = 0, s = '';
    for (var i = 0; i < bytes.length; i++) {
      b |= bytes[i] << n; n += 8;
      if (n > 13) {
        var v = b & 8191;
        if (v > 88) { b >>= 13; n -= 13; } else { v = b & 16383; b >>= 14; n -= 14; }
        s += B91[v % 91] + B91[Math.floor(v / 91)];
      }
    }
    if (n) { s += B91[b % 91]; if (n > 7 || b > 90) s += B91[Math.floor(b / 91)]; }
    return s;
  }, function (s) {
    var d = digitsOf(s, B91M), v = -1, b = 0, n = 0, out = [];
    for (var i = 0; i < d.length; i++) {
      if (v < 0) { v = d[i]; continue; }
      v += d[i] * 91; b |= v << n; n += (v & 8191) > 88 ? 13 : 14;
      do { out.push(b & 255); b >>= 8; n -= 8; } while (n > 7);
      v = -1;
    }
    if (v > -1) out.push((b | v << n) & 255);
    return out;
  });

  // ======================================================= numbers & units
  addBytes({
    id: 'hex', name: 'Hexadecimal',
    blurb: 'Each byte as two hexadecimal digits, the way programmers look at raw data.',
    how: '"Hi" is the bytes 72 and 105, written 48 69. Accented letters and emoji take two to four bytes each.',
    tags: 'hex, base16, base 16, bytes, hexadecimal'
  }, function (b) { return U.hex(b, ' '); }, hexBytes);

  addBytes({
    id: 'binary', name: 'Binary',
    blurb: 'Each byte as eight 0s and 1s: the bits a computer actually stores.',
    how: 'H is byte 72, written 01001000. Characters beyond ASCII use their two to four UTF-8 bytes.',
    tags: 'bits, base2, base 2, ones and zeros, 01'
  }, function (b) {
    var a = [];
    for (var i = 0; i < b.length; i++) a.push(('0000000' + b[i].toString(2)).slice(-8));
    return a.join(' ');
  }, function (s) {
    var toks = s.replace(/0b(?=[01])/gi, ' ').split(/[^01]+/).filter(Boolean), out = [], i;
    if (toks.every(function (t) { return t.length <= 8; })) {
      for (i = 0; i < toks.length; i++) out.push(parseInt(toks[i], 2));
      return out;
    }
    var bits = toks.join('');
    for (i = 0; i + 7 < bits.length; i += 8) out.push(parseInt(bits.substr(i, 8), 2));
    return out;
  });

  // Hex tokens for the code-unit / code-point views (U+, \u, 0x prefixes and
  // any other separators are skipped).
  function hexTokens(s) { return s.replace(/0x(?=[0-9a-f])/gi, ' ').split(/[^0-9a-fA-F]+/).filter(Boolean); }

  add({
    id: 'utf16', name: 'UTF-16 code units',
    blurb: 'The text as 16-bit UTF-16 code units in hex, the way JavaScript, Java and Windows store strings.',
    how: 'Most characters are one unit (H → 0048); characters beyond U+FFFF become a surrogate pair, so 🙂 → D83D DE42.',
    tags: 'utf-16, utf16, code units, surrogate pair, ucs-2, javascript string',
    encode: function (t) {
      var a = [];
      for (var i = 0; i < t.length; i++) a.push(('000' + t.charCodeAt(i).toString(16).toUpperCase()).slice(-4));
      return a.join(' ');
    },
    decode: function (s) {
      var toks = hexTokens(s), out = '';
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i];
        while (t.length % 4) t = '0' + t;
        for (var j = 0; j < t.length; j += 4) out += String.fromCharCode(parseInt(t.substr(j, 4), 16));
      }
      return out;
    }
  });

  add({
    id: 'code-points', name: 'Unicode code points',
    blurb: 'Each character\'s Unicode code point in U+ notation.',
    how: 'Every character has a number in Unicode: H is U+0048, é is U+00E9 and 🙂 is U+1F642.',
    tags: 'unicode, code point, codepoint, u+, character codes',
    encode: function (t) {
      return Array.from(t).map(function (c) {
        var h = c.codePointAt(0).toString(16).toUpperCase();
        return 'U+' + (h.length < 4 ? ('000' + h).slice(-4) : h);
      }).join(' ');
    },
    decode: function (s) {
      var toks = hexTokens(s), out = '';
      for (var i = 0; i < toks.length; i++) {
        var cp = toks[i].length <= 6 ? parseInt(toks[i], 16) : -1;
        if (cp >= 0 && cp <= 0x10ffff) out += String.fromCodePoint(cp);
      }
      return out;
    }
  });

  // ============================================================== web & mail
  addBytes({
    id: 'url', name: 'URL encoding',
    blurb: 'Percent-encoding for URLs: every byte except letters, digits and - . _ ~ becomes %XX.',
    how: 'Each byte outside the RFC 3986 unreserved set becomes % and two hex digits: a space is %20, é is %C3%A9. Decoding also reads + as a space.',
    tags: 'percent encoding, urlencode, uri, encodeURIComponent, query string'
  }, function (b) {
    var o = '';
    for (var i = 0; i < b.length; i++) {
      var c = b[i];
      if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 46 || c === 95 || c === 126) o += String.fromCharCode(c);
      else o += '%' + HEX2(c);
    }
    return o;
  }, function (s) {
    s = s.replace(/[\r\n\t]+/g, '').trim();
    var out = [], i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (ch === '%' && /^[0-9a-fA-F]{2}$/.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 3; continue; }
      if (ch === '+') { out.push(32); i++; continue; }
      var cp = s.codePointAt(i), n = cp > 0xffff ? 2 : 1, u = U.utf8(s.substr(i, n));
      for (var j = 0; j < u.length; j++) out.push(u[j]);
      i += n;
    }
    return out;
  });

  // HTML 4.01 character entity references (W3C HTML 4.01 spec, section 24):
  // used for both encoding and decoding.
  var ENT = { quot: 34, amp: 38, lt: 60, gt: 62 };
  ('nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest ' +
   'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig ' +
   'agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml')
    .split(' ').forEach(function (n, i) { ENT[n] = 160 + i; });
  'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho - Sigma Tau Upsilon Phi Chi Psi Omega'
    .split(' ').forEach(function (n, i) { if (n !== '-') { ENT[n] = 0x391 + i; ENT[n.toLowerCase()] = 0x3b1 + i; } });
  var ENT_MORE = {
    OElig: 338, oelig: 339, Scaron: 352, scaron: 353, Yuml: 376, fnof: 402, circ: 710, tilde: 732, sigmaf: 962, thetasym: 977, upsih: 978, piv: 982,
    ensp: 8194, emsp: 8195, thinsp: 8201, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207, ndash: 8211, mdash: 8212, lsquo: 8216, rsquo: 8217, sbquo: 8218,
    ldquo: 8220, rdquo: 8221, bdquo: 8222, dagger: 8224, Dagger: 8225, bull: 8226, hellip: 8230, permil: 8240, prime: 8242, Prime: 8243, lsaquo: 8249,
    rsaquo: 8250, oline: 8254, frasl: 8260, euro: 8364, image: 8465, weierp: 8472, real: 8476, trade: 8482, alefsym: 8501, larr: 8592, uarr: 8593,
    rarr: 8594, darr: 8595, harr: 8596, crarr: 8629, lArr: 8656, uArr: 8657, rArr: 8658, dArr: 8659, hArr: 8660, forall: 8704, part: 8706, exist: 8707,
    empty: 8709, nabla: 8711, isin: 8712, notin: 8713, ni: 8715, prod: 8719, sum: 8721, minus: 8722, lowast: 8727, radic: 8730, prop: 8733, infin: 8734,
    ang: 8736, and: 8743, or: 8744, cap: 8745, cup: 8746, int: 8747, there4: 8756, sim: 8764, cong: 8773, asymp: 8776, ne: 8800, equiv: 8801, le: 8804,
    ge: 8805, sub: 8834, sup: 8835, nsub: 8836, sube: 8838, supe: 8839, oplus: 8853, otimes: 8855, perp: 8869, sdot: 8901, lceil: 8968, rceil: 8969,
    lfloor: 8970, rfloor: 8971, lang: 9001, rang: 9002, loz: 9674, spades: 9824, clubs: 9827, hearts: 9829, diams: 9830
  };
  Object.keys(ENT_MORE).forEach(function (k) { ENT[k] = ENT_MORE[k]; });
  var ENT_NAME = {};
  Object.keys(ENT).forEach(function (k) { ENT_NAME[ENT[k]] = k; });
  // Extra HTML5 names (WHATWG named character references), decode only.
  var ENT5 = {
    apos: 39, excl: 33, num: 35, dollar: 36, percnt: 37, lpar: 40, rpar: 41, ast: 42, plus: 43, comma: 44, period: 46, sol: 47, colon: 58, semi: 59,
    equals: 61, quest: 63, commat: 64, lsqb: 91, lbrack: 91, bsol: 92, rsqb: 93, rbrack: 93, Hat: 94, lowbar: 95, grave: 96, lcub: 123, lbrace: 123,
    verbar: 124, vert: 124, rcub: 125, rbrace: 125, Tab: 9, NewLine: 10, hyphen: 8208, dash: 8208, check: 10003, cross: 10007, star: 9734, starf: 9733,
    phone: 9742, female: 9792, male: 9794, sharp: 9839, flat: 9837, natural: 9838, half: 189, centerdot: 183, laquo: 171, raquo: 187
  };
  var ENT_ALL = {};
  Object.keys(ENT).forEach(function (k) { ENT_ALL[k] = ENT[k]; });
  Object.keys(ENT5).forEach(function (k) { if (ENT_ALL[k] === undefined) ENT_ALL[k] = ENT5[k]; });

  add({
    id: 'html-entities', name: 'HTML entities',
    blurb: 'Writes characters as HTML character references such as &amp;, &eacute; or &#128578;.',
    how: 'Every character except ASCII letters, digits, spaces and line breaks becomes an entity: its HTML 4 name when it has one (& → &amp;, é → &eacute;), otherwise its decimal number (! → &#33;).',
    tags: 'html, entity, character reference, escape, xml, &amp;',
    encode: function (t) {
      var out = '';
      Array.from(t).forEach(function (c) {
        if (/^[A-Za-z0-9 \n]$/.test(c)) { out += c; return; }
        var cp = c.codePointAt(0);
        out += ENT_NAME[cp] ? '&' + ENT_NAME[cp] + ';' : '&#' + cp + ';';
      });
      return out;
    },
    decode: function (s) {
      return s.replace(/&(?:#[xX]([0-9a-fA-F]+)|#([0-9]+)|([A-Za-z][A-Za-z0-9]*))(;?)/g, function (m, hx, dec, name, semi) {
        if (hx || dec) {
          var cp = hx ? parseInt(hx, 16) : parseInt(dec, 10);
          return cp <= 0x10ffff ? String.fromCodePoint(cp) : '\ufffd';
        }
        if (semi && ENT_ALL[name] !== undefined) return String.fromCodePoint(ENT_ALL[name]);
        // Without ";", browsers still accept the legacy Latin-1 names (&copy2 → ©2).
        for (var n = name.length; n > 1; n--) {
          var v = ENT[name.slice(0, n)];
          if (v !== undefined && v < 256) return String.fromCharCode(v) + name.slice(n) + semi;
        }
        return m;
      });
    }
  });

  // RFC 2045 §6.7: printable ASCII stays, "=" and other bytes become =XX,
  // trailing whitespace on a line is encoded, lines stay ≤ 76 characters
  // (soft break "=" included).
  addBytes({
    id: 'quoted-printable', name: 'Quoted-printable',
    blurb: 'Email encoding that keeps plain ASCII readable and writes every other byte as =XX (RFC 2045).',
    how: 'Printable ASCII stays; "=", control bytes and non-ASCII bytes become = and two hex digits (é → =C3=A9). Lines longer than 76 characters get a soft break: a trailing "=".',
    tags: 'qp, quoted printable, email, mime, rfc 2045'
  }, function (b) {
    var outLines = [], start = 0;
    for (var i = 0; i <= b.length; i++) {
      if (i < b.length && b[i] !== 10) continue;
      var toks = [];
      for (var j = start; j < i; j++) {
        var c = b[j], last = j === i - 1;
        if ((c >= 33 && c <= 126 && c !== 61) || ((c === 32 || c === 9) && !last)) toks.push(String.fromCharCode(c));
        else toks.push('=' + HEX2(c));
      }
      var line = '';
      for (var k = 0; k < toks.length; k++) {
        var t = toks[k], room = k === toks.length - 1 && t.length === 1 ? 76 : 75;
        if (line.length + t.length > room) { outLines.push(line + '='); line = ''; }
        line += t;
      }
      outLines.push(line);
      start = i + 1;
    }
    return outLines.join('\n');
  }, function (s) {
    // Transport may add trailing whitespace: drop it, then join soft breaks.
    s = s.replace(/[ \t]+(?=\r?\n|$)/g, '').replace(/=\r?\n/g, '').replace(/\r\n/g, '\n');
    var out = [];
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; continue; }
      var cp = s.codePointAt(i), n = cp > 0xffff ? 2 : 1, u = U.utf8(s.substr(i, n));
      for (var j = 0; j < u.length; j++) out.push(u[j]);
      i += n - 1;
    }
    return out;
  });

  // Decode bytes in a MIME charset (UTF-8 when unknown).
  function charsetText(bytes, label) {
    label = (label || '').split('*')[0].toLowerCase();
    if (/^(us-ascii|ascii|iso-8859-1|latin1|l1)$/.test(label)) return latin1(bytes);
    if (label && !/^utf-?8$/.test(label) && typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder(label).decode(new Uint8Array(bytes)); } catch (e) { /* unknown label: fall back */ }
    }
    return textOf(bytes);
  }
  add({
    id: 'mime-word', name: 'MIME encoded-word',
    blurb: 'RFC 2047 encoded-words, the =?UTF-8?B?…?= form email uses for non-ASCII subjects and names.',
    how: 'The UTF-8 text is Base64-encoded inside =?UTF-8?B?…?=, split into words of at most 75 characters without breaking a character. "Hi" → =?UTF-8?B?SGk=?=.',
    tags: 'rfc 2047, email header, subject, encoded word, mime',
    norm: wellFormed,
    encode: function (t) {
      var b = bytesOf(t), words = [], start = 0, i = 0;
      // 45 bytes → 60 Base64 characters → 72-character words.
      while (i < b.length) {
        var c = b[i], n = c >= 0xf0 ? 4 : c >= 0xe0 ? 3 : c >= 0xc0 ? 2 : 1;
        if (i + n - start > 45) { words.push(b.subarray(start, i)); start = i; }
        i += n;
      }
      if (start < b.length) words.push(b.subarray(start));
      return words.map(function (w) { return '=?UTF-8?B?' + U.b64(w) + '?='; }).join('\n ');
    },
    decode: function (s) {
      var re = /=\?([^?\s]+)\?([BbQq])\?([^?]*)\?=/g, m, out = '', last = 0, pend = null;
      function flush() { if (pend) { out += charsetText(pend.bytes, pend.cs); pend = null; } }
      while ((m = re.exec(s))) {
        var gap = s.slice(last, m.index);
        if (!(pend && /^\s*$/.test(gap))) { flush(); out += gap; }
        var data = m[3].replace(/\s+/g, ''), bytes;
        if (m[2] === 'B' || m[2] === 'b') bytes = Array.prototype.slice.call(U.unb64(data));
        else {
          bytes = [];
          for (var i = 0; i < data.length; i++) {
            if (data[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(data.substr(i + 1, 2))) { bytes.push(parseInt(data.substr(i + 1, 2), 16)); i += 2; }
            else bytes.push(data[i] === '_' ? 32 : data.charCodeAt(i) & 255);
          }
        }
        var cs = m[1].toLowerCase();
        if (pend && pend.cs !== cs) flush();
        if (!pend) pend = { cs: cs, bytes: [] };
        for (var j = 0; j < bytes.length; j++) pend.bytes.push(bytes[j]);
        last = re.lastIndex;
      }
      flush();
      return out + s.slice(last);
    }
  });

  // ============================================================ file framings
  // uuencode / xxencode: a length character, then 3 bytes → 4 six-bit
  // characters, 45 bytes per line, between begin and end lines.
  function uuLikeEnc(b, alpha) {
    var out = ['begin 644 message.txt'];
    for (var i = 0; i < b.length; i += 45) {
      var n = Math.min(45, b.length - i), line = alpha[n];
      for (var j = 0; j < n; j += 3) {
        var a = b[i + j], c = j + 1 < n ? b[i + j + 1] : 0, d = j + 2 < n ? b[i + j + 2] : 0;
        line += alpha[a >> 2] + alpha[(a & 3) << 4 | c >> 4] + alpha[(c & 15) << 2 | d >> 6] + alpha[d & 63];
      }
      out.push(line);
    }
    out.push(alpha[0], 'end');
    return out.join('\n');
  }
  function uuLikeDec(s, val) {
    var ls = lines(s), out = [], on = !/^\s*begin\s/m.test(s);
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i].trim();
      if (!on) { if (/^begin\s/.test(l)) on = true; continue; }
      if (/^end$/.test(l)) break;
      if (!l) continue;
      var n = val(l[0]);
      if (n <= 0) continue;
      var bytes = [];
      for (var j = 1; j < l.length; j += 4) {
        var c0 = val(l[j]), c1 = val(l[j + 1]), c2 = val(l[j + 2]), c3 = val(l[j + 3]);
        bytes.push((c0 << 2 | c1 >> 4) & 255, (c1 << 4 | c2 >> 2) & 255, (c2 << 6 | c3) & 255);
      }
      for (var k = 0; k < n; k++) out.push(k < bytes.length ? bytes[k] : 0);
    }
    return out;
  }
  // Classic uuencode alphabet: chr(32 + v), with ` for zero (GNU style) so
  // no line ends in a space that could be trimmed.
  var UU = '`';
  for (var ui = 1; ui < 64; ui++) UU += String.fromCharCode(32 + ui);
  addBytes({
    id: 'uuencode', name: 'Uuencode',
    blurb: 'Unix-to-Unix encoding, the classic way to mail binaries over Usenet, framed by begin and end lines.',
    how: 'Each line starts with a length character, then every 3 bytes become 4 characters from ` (zero) to _, 45 bytes per line. "Cat" → #0V%T.',
    tags: 'uu, uue, unix, usenet, begin 644'
  }, function (b) { return uuLikeEnc(b, UU); }, function (s) {
    return uuLikeDec(s, function (c) { return c === undefined ? 0 : c.charCodeAt(0) - 32 & 63; });
  });

  var XX = '+-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', XXM = mapOf(XX);
  addBytes({
    id: 'xxencode', name: 'Xxencode',
    blurb: 'Uuencode\'s cousin with a safer alphabet (+ - 0–9 A–Z a–z) that survives EBCDIC mail gateways.',
    how: 'Same layout as uuencode (a length character, then 3 bytes → 4 characters per group) but the 64 symbols are + - 0–9 A–Z a–z. "Cat" → 1Eq3o.',
    tags: 'xx, xxe, usenet, begin 644'
  }, function (b) { return uuLikeEnc(b, XX); }, function (s) {
    return uuLikeDec(s, function (c) { var v = XXM[c]; return v === undefined ? 0 : v; });
  });

  // yEnc 1.3 (yenc.org draft): byte + 42; NUL, LF, CR and = are escaped as
  // = followed by the shifted byte + 64; careful encoders also escape tabs and
  // spaces at either end of a line and a dot at the start of one.
  addBytes({
    id: 'yenc', name: 'yEnc',
    blurb: 'Usenet\'s 8-bit encoding: every byte plus 42, escaping only a few; shown here as Latin-1 characters.',
    how: 'Each byte is shifted by 42; NUL, line feed, carriage return and "=" are escaped as "=" and the byte plus 64. Lines of 128 sit between =ybegin and =yend headers.',
    tags: 'yenc, usenet, nntp, binary newsgroups, =ybegin'
  }, function (b) {
    var LINE = 128, out = ['=ybegin line=128 size=' + b.length + ' name=message.txt'], line = '', col = 0;
    for (var i = 0; i < b.length; i++) {
      var o = b[i] + 42 & 255;
      var esc = o === 0 || o === 10 || o === 13 || o === 61 ||
        ((o === 9 || o === 32) && (col === 0 || col >= LINE - 1 || i === b.length - 1)) || (o === 46 && col === 0);
      if (esc) { line += '=' + String.fromCharCode(o + 64 & 255); col += 2; }
      else { line += String.fromCharCode(o); col++; }
      if (col >= LINE) { out.push(line); line = ''; col = 0; }
    }
    if (line) out.push(line);
    out.push('=yend size=' + b.length);
    return out.join('\n');
  }, function (s) {
    var ls = lines(s), out = [], on = !/^[ \t]*=ybegin\s/m.test(s);
    for (var i = 0; i < ls.length; i++) {
      // Edge tabs/spaces are always escaped by careful encoders: treat
      // literal ones there as noise.
      var l = ls[i].replace(/^[ \t]+|[ \t]+$/g, '');
      if (/^=ybegin\s/.test(l)) { on = true; continue; }
      if (/^=ypart\s/.test(l)) continue;
      if (/^=yend(\s|$)/.test(l)) break;
      if (!on) continue;
      for (var j = 0; j < l.length; j++) {
        var c = l.charCodeAt(j);
        if (c > 255) continue;
        if (c === 61) { if (++j < l.length) out.push(l.charCodeAt(j) - 106 & 255); }
        else out.push(c - 42 & 255);
      }
    }
    return out;
  });

  // BinHex 4.0 (Yves Lempereur; format as documented in RFC 1741 and Apple's
  // BinHex 4.0 definition): header + data fork + resource fork, each with a
  // CRC-CCITT (XMODEM: poly 0x1021, init 0), run-length coded with 0x90, then
  // 6 bits per character between colons, 64 characters per line.
  var HQX = '!"#$%&\'()*+,-012345689@ABCDEFGHIJKLMNPQRSTUVXYZ[`abcdefhijklmpqr', HQXM = mapOf(HQX);
  var HQX_HEAD = '(This file must be converted with BinHex 4.0)';
  function crcHqx(b, from, to) {
    var crc = 0;
    for (var i = from; i < to; i++) {
      crc ^= b[i] << 8;
      for (var k = 0; k < 8; k++) crc = crc & 0x8000 ? (crc << 1 ^ 0x1021) & 0xffff : crc << 1 & 0xffff;
    }
    return crc;
  }
  function be32(n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }
  function binhexEnc(data) {
    var name = 'message.txt', st = [name.length], i;
    for (i = 0; i < name.length; i++) st.push(name.charCodeAt(i));
    st.push(0);                                   // version
    'TEXT????'.split('').forEach(function (c) { st.push(c.charCodeAt(0)); }); // type, creator
    st.push(0, 0);                                // Finder flags
    st = st.concat(be32(data.length), be32(0));   // data and resource fork lengths
    var hc = crcHqx(st, 0, st.length);
    st.push(hc >> 8, hc & 255);
    for (i = 0; i < data.length; i++) st.push(data[i]);
    var dc = crcHqx(data, 0, data.length);
    st.push(dc >> 8, dc & 255, 0, 0);             // data CRC, empty resource fork's CRC
    // Run-length: runs of 4+ become byte, 0x90, count; a literal 0x90 is 0x90 0x00.
    var r = [];
    for (i = 0; i < st.length; i++) {
      var c = st[i];
      if (c === 0x90) { r.push(0x90, 0); continue; }
      var e = i + 1;
      while (e < st.length && st[e] === c && e < i + 255) e++;
      if (e - i > 3) { r.push(c, 0x90, e - i); i = e - 1; } else r.push(c);
    }
    var six = '', acc = 0, bits = 0;
    for (i = 0; i < r.length; i++) {
      acc = (acc << 8 | r[i]) & 0xffff; bits += 8;
      while (bits >= 6) { bits -= 6; six += HQX[acc >> bits & 63]; }
    }
    if (bits) six += HQX[acc << (6 - bits) & 63];
    var out = [], pos = 0, w = 63;               // the opening ':' fills column one
    while (six.length - pos >= w) { out.push(six.substr(pos, w)); pos += w; w = 64; }
    out.push(six.slice(pos) + ':');
    out[0] = ':' + out[0];
    return HQX_HEAD + '\n\n' + out.join('\n');
  }
  function binhexDec(s) {
    var a = s.indexOf(':'), body = s;
    if (a >= 0) { var z = s.indexOf(':', a + 1); body = s.slice(a + 1, z < 0 ? s.length : z); }
    var v = digitsOf(body, HQXM), raw = [], acc = 0, bits = 0, i;
    for (i = 0; i < v.length; i++) {
      acc = (acc << 6 | v[i]) & 0xffff; bits += 6;
      if (bits >= 8) { bits -= 8; raw.push(acc >> bits & 255); }
    }
    var d = [];
    for (i = 0; i < raw.length; i++) {
      if (raw[i] !== 0x90) { d.push(raw[i]); continue; }
      if (++i >= raw.length) break;
      if (!raw[i]) { d.push(0x90); continue; }
      var prev = d.length ? d[d.length - 1] : 0;
      for (var k = 1; k < raw[i]; k++) d.push(prev);
    }
    if (!d.length) return [];
    var p = d[0] + 20;                            // end of header fields
    if (d.length < p + 2) return { bad: true, data: [] };
    var dlen = (d[p - 8] << 24 | d[p - 7] << 16 | d[p - 6] << 8 | d[p - 5]) >>> 0;
    var rlen = (d[p - 4] << 24 | d[p - 3] << 16 | d[p - 2] << 8 | d[p - 1]) >>> 0;
    var ok = crcHqx(d, 0, p) === (d[p] << 8 | d[p + 1]);
    var ds = p + 2, de = Math.min(d.length, ds + dlen), data = d.slice(ds, de);
    ok = ok && de + 2 <= d.length && crcHqx(d, ds, de) === (d[de] << 8 | d[de + 1]);
    var rs = de + 2, re = rs + rlen;
    ok = ok && re + 2 <= d.length && crcHqx(d, rs, re) === (d[re] << 8 | d[re + 1]);
    return { bad: !ok, data: data };
  }
  add({
    id: 'binhex', name: 'BinHex 4.0',
    blurb: 'Classic Mac BinHex 4.0 (.hqx): a file header, CRC checks and run-length compression in 6-bit text.',
    how: 'The text becomes the data fork of a file message.txt (type TEXT) with a CRC-CCITT per part; runs are compressed with 0x90, then each 6 bits become one character between colons.',
    tags: 'hqx, binhex, macintosh, classic mac, crc',
    norm: wellFormed,
    encode: function (t) { return binhexEnc(bytesOf(t)); },
    decode: function (s) {
      var r = binhexDec(s);
      if (Array.isArray(r)) return '';
      return (r.bad ? '[BinHex CRC check failed] ' : '') + textOf(r.data);
    }
  });

  // hexdump -C: offset, 16 bytes in two groups of 8, |ASCII|; a run of lines
  // identical to the one before is shown once as "*"; the last line is the
  // total length.
  addBytes({
    id: 'hexdump', name: 'Hexdump',
    blurb: 'The classic hexdump -C view: offsets, 16 bytes per line in hex and an ASCII column.',
    how: 'Each line shows the offset in hex, 16 bytes as hex pairs and the same bytes as text (dots for unprintable ones); "*" stands for repeated lines. Decoding reads the hex back.',
    tags: 'hexdump -c, xxd, hex dump, od, bytes, offset'
  }, function (b) {
    if (!b.length) return '';
    var out = [], prev = null, star = false;
    function off(n) { return ('0000000' + n.toString(16)).slice(-8); }
    for (var o = 0; o < b.length; o += 16) {
      var row = b.subarray(o, o + 16), key = row.length === 16 ? U.hex(row) : null;
      if (key && key === prev) { if (!star) out.push('*'); star = true; continue; }
      prev = key; star = false;
      var h = '', a = '';
      for (var j = 0; j < 16; j++) {
        h += j < row.length ? hex2(row[j]) + ' ' : '   ';
        if (j === 7) h += ' ';
        if (j < row.length) a += row[j] >= 32 && row[j] < 127 ? String.fromCharCode(row[j]) : '.';
      }
      out.push(off(o) + '  ' + h + ' |' + a + '|');
    }
    out.push(off(b.length));
    return out.join('\n');
  }, function (s) {
    var ls = lines(s), out = [], last = null, star = false;
    function fill(to) {
      if (star && last && last.length) while (out.length + last.length <= to) for (var q = 0; q < last.length; q++) out.push(last[q]);
      star = false;
    }
    for (var i = 0; i < ls.length; i++) {
      var t = ls[i].trim();
      if (!t) continue;
      if (t === '*') { star = true; continue; }
      var m = /^([0-9a-fA-F]{6,})(:?)(?=\s|$)\s*|^([0-9a-fA-F]+):\s*/.exec(t), rest = t, xxd = false;
      if (m) {
        fill(parseInt(m[1] || m[3], 16));
        rest = t.slice(m[0].length);
        xxd = !!(m[2] || m[3]);
      }
      if (!rest) continue;
      // hexdump -C: hex ends at "|"; xxd: at the two-space gap before the text.
      var bar = xxd ? -1 : rest.indexOf('|');
      if (xxd) rest = rest.split(/\s{2,}/)[0];
      else if (bar >= 0) rest = rest.slice(0, bar);
      var toks = rest.split(/\s+/), row = [];
      for (var k = 0; k < toks.length; k++) {
        if (!/^[0-9a-fA-F]+$/.test(toks[k])) { if (bar < 0 && !xxd) break; continue; }
        for (var j = 0; j + 1 < toks[k].length; j += 2) row.push(parseInt(toks[k].substr(j, 2), 16));
      }
      for (k = 0; k < row.length; k++) out.push(row[k]);
      if (row.length) last = row;
    }
    return out;
  });

  // ================================================================ others
  // Punycode (RFC 3492 Bootstring, IDNA parameters) of the whole text.
  var PB = 36, TMIN = 1, TMAX = 26, SKEW = 38, DAMP = 700;
  function adapt(delta, num, first) {
    delta = first ? Math.floor(delta / DAMP) : Math.floor(delta / 2);
    delta += Math.floor(delta / num);
    var k = 0;
    while (delta > (PB - TMIN) * TMAX >> 1) { delta = Math.floor(delta / (PB - TMIN)); k += PB; }
    return k + Math.floor((PB - TMIN + 1) * delta / (delta + SKEW));
  }
  function pdigit(d) { return String.fromCharCode(d < 26 ? 97 + d : 22 + d); }
  function punyEnc(text) {
    var cps = Array.from(text).map(function (c) { return c.codePointAt(0); });
    var out = '', i, n = 128, delta = 0, bias = 72, h, b;
    for (i = 0; i < cps.length; i++) if (cps[i] < 128) out += String.fromCharCode(cps[i]);
    h = b = out.length;
    if (b) out += '-';
    var rest = cps.filter(function (c) { return c >= 128; }).sort(function (x, y) { return x - y; });
    var ri = 0;
    while (h < cps.length) {
      while (rest[ri] < n) ri++;
      var m = rest[ri];
      delta += (m - n) * (h + 1); n = m;
      for (i = 0; i < cps.length; i++) {
        var c = cps[i];
        if (c < n) delta++;
        else if (c === n) {
          var q = delta;
          for (var k = PB; ; k += PB) {
            var t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
            if (q < t) break;
            out += pdigit(t + (q - t) % (PB - t));
            q = Math.floor((q - t) / (PB - t));
          }
          out += pdigit(q);
          bias = adapt(delta, h + 1, h === b);
          delta = 0; h++;
        }
      }
      delta++; n++;
    }
    return out;
  }
  function punyDec(s) {
    var d = s.lastIndexOf('-'), out = d > 0 ? Array.from(s.slice(0, d)).map(function (c) { return c.codePointAt(0); }) : [];
    var ext = s.slice(d + 1).replace(/[^0-9A-Za-z]/g, ''), n = 128, i = 0, bias = 72, p = 0;
    while (p < ext.length) {
      var oldi = i, w = 1, done = false;
      for (var k = PB; ; k += PB) {
        if (p >= ext.length) break;
        var c = ext.charCodeAt(p++), dg = c < 58 ? c - 22 : c < 91 ? c - 65 : c - 97;
        i += dg * w;
        var t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
        if (dg < t) { done = true; break; }
        w *= PB - t;
        if (w > 1e15) break;
      }
      if (!done || i > 1e15) break;              // truncated or absurd input
      bias = adapt(i - oldi, out.length + 1, oldi === 0);
      n += Math.floor(i / (out.length + 1));
      i %= out.length + 1;
      if (n > 0x10ffff) break;
      out.splice(i++, 0, n);
    }
    var r = '';
    for (var j = 0; j < out.length; j++) r += String.fromCodePoint(out[j]);
    return r;
  }
  add({
    id: 'punycode', name: 'Punycode',
    blurb: 'RFC 3492 Bootstring, the encoding behind internationalized domain names, applied to the whole text.',
    how: 'ASCII characters are copied first, then "-" and a compact code saying where each other character goes: "bücher" → bcher-kva. Domain names add xn-- per label.',
    tags: 'idn, idna, xn--, bootstring, rfc 3492, domain',
    encode: punyEnc,
    decode: punyDec
  });

  // IBM code page 037 (EBCDIC US/Canada), byte → Latin-1 code point, per IBM's
  // CCSID 37 definition as published in the Unicode Consortium's
  // VENDORS/MICSFT/EBCDIC/CP037.TXT mapping.
  var E2L = [], L2E = [];
  ('000102039C09867F978D8E0B0C0D0E0F101112139D8508871819928F1C1D1E1F' +
   '80818283840A171B88898A8B8C050607909116939495960498999A9B14159E1A' +
   '20A0E2E4E0E1E3E5E7F1A22E3C282B7C26E9EAEBE8EDEEEFECDF21242A293BAC' +
   '2D2FC2C4C0C1C3C5C7D1A62C255F3E3FF8C9CACBC8CDCECFCC603A2340273D22' +
   'D8616263646566676869ABBBF0FDFEB1B06A6B6C6D6E6F707172AABAE6B8C6A4' +
   'B57E737475767778797AA1BFD0DDDEAE5EA3A5B7A9A7B6BCBDBE5B5DAFA8B4D7' +
   '7B414243444546474849ADF4F6F2F3F57D4A4B4C4D4E4F505152B9FBFCF9FAFF' +
   '5CF7535455565758595AB2D4D6D2D3D530313233343536373839B3DBDCD9DA9F')
    .replace(/../g, function (h) { E2L.push(parseInt(h, 16)); return ''; });
  E2L.forEach(function (l, e) { L2E[l] = e; });
  add({
    id: 'ebcdic', name: 'EBCDIC (code page 037)',
    blurb: 'The IBM mainframe character set, code page 037 (US/Canada), shown as hex bytes.',
    how: 'Each character maps to one EBCDIC byte: H → C8, e → 85, space → 40, digits F0–F9. Characters outside Latin-1 become ? (6F).',
    tags: 'ebcdic, ibm, mainframe, cp037, ccsid 37, z/os',
    lossy: 'Characters outside Latin-1 (not in code page 037) become ?',
    norm: function (t) { return Array.from(t).map(function (c) { return c.codePointAt(0) < 256 ? c : '?'; }).join(''); },
    encode: function (t) {
      return Array.from(t).map(function (c) {
        var cp = c.codePointAt(0);
        return HEX2(cp < 256 ? L2E[cp] : 0x6f);
      }).join(' ');
    },
    decode: function (s) {
      return hexBytes(s).map(function (b) { return String.fromCharCode(E2L[b]); }).join('');
    }
  });

  // The ECMAScript SyntaxCharacters plus "/": each is a valid identity escape
  // with and without the u flag.
  add({
    id: 'regex-escape', name: 'Regex escape',
    blurb: 'Escapes the characters with special meaning in regular expressions so the text matches literally.',
    how: 'A backslash goes before each of \\ ^ $ . * + ? ( ) [ ] { } | and /, so "1+1=2?" becomes 1\\+1=2\\?. Decoding removes the backslashes.',
    tags: 'regex, regexp, regular expression, escape, backslash',
    encode: function (t) { return t.replace(/[\\^$.*+?()[\]{}|\/]/g, '\\$&'); },
    decode: function (s) {
      var C = { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v' };
      return s.replace(/\\(u\{[0-9a-fA-F]{1,6}\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|c[A-Za-z]|0(?![0-9])|[\s\S])/g, function (m, e) {
        if (e.length > 1) {
          if (e[0] === 'c') return String.fromCharCode(e.charCodeAt(1) % 32);
          var cp = parseInt(e.replace(/[ux{}]/g, ''), 16);
          return cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
        }
        if (e === '0') return '\u0000';
        if (C[e]) return C[e];
        return /[A-Za-z0-9]/.test(e) ? m : e;   // \d, \w, \1 … are regex syntax: keep them
      });
    }
  });
})(globalThis.CipherLab);
