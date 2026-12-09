/* Cipher Lab — hashes and checksums: MD5, SHA-1, SHA-2 (256/384/512), SHA3-256,
 * BLAKE2b/2s, BLAKE3, RIPEMD-128/160/256, Tiger, Whirlpool, CRC-32, CRC-64/XZ,
 * Adler-32, Fletcher-32, FNV-1a, MurmurHash3, xxHash32/64, the SRI and CSP hash
 * strings, and Base58Check (an encoding guarded by a SHA-256 checksum).
 *
 * Everything hashes the text's UTF-8 bytes synchronously in plain JS
 * (SubtleCrypto is async and needs a secure context). Round constants, S-boxes
 * and tables are generated from their published definitions on first use
 * rather than pasted in. 64-bit words are kept as (high, low) int32 pairs.
 * Also provides CL.lib.md5 / sha1 / sha256 / sha512 (Uint8Array → Uint8Array)
 * and CL.lib.crc32 (Uint8Array → uint32) for other families. */
(function (CL) {
  'use strict';
  var U = CL.util;
  var TWO32 = 4294967296;

  // ------------------------------------------------------------ byte helpers
  function bytes(x) { return x instanceof Uint8Array ? x : typeof x === 'string' ? U.utf8(x) : new Uint8Array(x || []); }
  function textBytes(t) { return U.utf8(t == null ? '' : String(t)); }
  function be32(b, i) { return b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]; }
  function le32(b, i) { return b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24; }
  function putBE(o, i, w) { o[i] = w >>> 24; o[i + 1] = w >>> 16; o[i + 2] = w >>> 8; o[i + 3] = w; }
  function putLE(o, i, w) { o[i] = w; o[i + 1] = w >>> 8; o[i + 2] = w >>> 16; o[i + 3] = w >>> 24; }
  function hex32(n) { return ('0000000' + (n >>> 0).toString(16)).slice(-8); }
  function wordsLE(ws) { var o = new Uint8Array(ws.length * 4); for (var i = 0; i < ws.length; i++) putLE(o, 4 * i, ws[i]); return o; }
  function wordsBE(ws) { var o = new Uint8Array(ws.length * 4); for (var i = 0; i < ws.length; i++) putBE(o, 4 * i, ws[i]); return o; }

  // Merkle–Damgård padding: the byte `first` (0x80; Tiger uses 0x01), zeros,
  // then the message length in bits in the last `lenBytes` bytes.
  function mdPad(msg, block, lenBytes, bigEndian, first) {
    var n = msg.length, total = Math.ceil((n + 1 + lenBytes) / block) * block;
    var out = new Uint8Array(total), lo = n * 8 % TWO32, hi = Math.floor(n / 536870912);
    out.set(msg);
    out[n] = first;
    if (bigEndian) { putBE(out, total - 4, lo); putBE(out, total - 8, hi); }
    else { putLE(out, total - lenBytes, lo); putLE(out, total - lenBytes + 4, hi); }
    return out;
  }

  // 64-bit helpers on (high, low) pairs: they return the high half and leave
  // the low half in LO.
  var LO = 0;
  function rotr64(h, l, n) {
    if (n & 32) { var t = h; h = l; l = t; }
    n &= 31;
    if (!n) { LO = l; return h; }
    LO = l >>> n | h << 32 - n;
    return h >>> n | l << 32 - n;
  }
  function add64(ah, al, bh, bl) {
    var l = (al >>> 0) + (bl >>> 0);
    LO = l | 0;
    return ah + bh + (l >= TWO32 ? 1 : 0) | 0;
  }
  function mul64(ah, al, bh, bl) {
    var a0 = al & 0xffff, a1 = al >>> 16, b0 = bl & 0xffff, b1 = bl >>> 16;
    var p00 = a0 * b0, p01 = a0 * b1, p10 = a1 * b0;
    var mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
    LO = mid << 16 | p00 & 0xffff;
    return a1 * b1 + (p01 >>> 16) + (p10 >>> 16) + (mid >>> 16) + Math.imul(ah, bl) + Math.imul(al, bh) | 0;
  }

  // -------------------------------------------- SHA-2 constants (FIPS 180-4)
  // K: first 64 bits of the fractional parts of the cube roots of the first 80
  // primes; initial values: square roots of primes 1–8 (SHA-512) and 9–16
  // (SHA-384). SHA-256 uses the top 32 bits of the same numbers, as do BLAKE2s
  // and BLAKE3 (SHA-256's IV) and BLAKE2b (SHA-512's IV). Exact integer roots
  // with BigInt, computed once.
  var SHA = null;
  function sha2Consts() {
    if (SHA) return SHA;
    var B = BigInt, M32 = B(4294967295), S32 = B(32), primes = [], n, i;
    for (n = 2; primes.length < 80; n++) {
      var prime = true;
      for (i = 0; i < primes.length && primes[i] * primes[i] <= n; i++) if (n % primes[i] === 0) { prime = false; break; }
      if (prime) primes.push(n);
    }
    function iroot(v, k) { // floor(v^(1/k)) by integer Newton steps from above
      var x = B(1) << B(Math.ceil(v.toString(2).length / k)), y;
      for (;;) {
        y = k === 2 ? (x + v / x) / B(2) : (B(2) * x + v / (x * x)) / B(3);
        if (y >= x) return x;
        x = y;
      }
    }
    function frac64(p, k, hi, lo, j) {
      var r = iroot(B(p) << B(64 * k), k);
      hi[j] = Number(r >> S32 & M32) | 0;
      lo[j] = Number(r & M32) | 0;
    }
    var s = { kh: new Int32Array(80), kl: new Int32Array(80), iv512h: new Int32Array(8), iv512l: new Int32Array(8), iv384h: new Int32Array(8), iv384l: new Int32Array(8) };
    for (i = 0; i < 80; i++) frac64(primes[i], 3, s.kh, s.kl, i);
    for (i = 0; i < 8; i++) { frac64(primes[i], 2, s.iv512h, s.iv512l, i); frac64(primes[i + 8], 2, s.iv384h, s.iv384l, i); }
    SHA = s;
    return s;
  }

  // ------------------------------------------------------- MD5 (RFC 1321)
  var MD5_T = null, MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  function md5(msg) {
    var i, j, off;
    if (!MD5_T) {
      // T[i] = floor(2^32 · |sin(i + 1)|); every value sits ≥ 0.015 away from
      // an integer, so any reasonable Math.sin gives the exact table.
      MD5_T = new Int32Array(64);
      for (i = 0; i < 64; i++) MD5_T[i] = Math.floor(Math.abs(Math.sin(i + 1)) * TWO32);
    }
    var m = mdPad(bytes(msg), 64, 8, false, 0x80), x = new Int32Array(16);
    var h0 = 0x67452301, h1 = 0xefcdab89 | 0, h2 = 0x98badcfe | 0, h3 = 0x10325476;
    for (off = 0; off < m.length; off += 64) {
      for (j = 0; j < 16; j++) x[j] = le32(m, off + 4 * j);
      var a = h0, b = h1, c = h2, d = h3;
      for (i = 0; i < 64; i++) {
        var r = i >> 4, f, g;
        if (r === 0) { f = b & c | ~b & d; g = i; }
        else if (r === 1) { f = d & b | ~d & c; g = 5 * i + 1 & 15; }
        else if (r === 2) { f = b ^ c ^ d; g = 3 * i + 5 & 15; }
        else { f = c ^ (b | ~d); g = 7 * i & 15; }
        var s = MD5_S[r << 2 | i & 3], t = a + f + MD5_T[i] + x[g] | 0;
        a = d; d = c; c = b;
        b = b + (t << s | t >>> 32 - s) | 0;
      }
      h0 = h0 + a | 0; h1 = h1 + b | 0; h2 = h2 + c | 0; h3 = h3 + d | 0;
    }
    return wordsLE([h0, h1, h2, h3]);
  }

  // ------------------------------------------------------ SHA-1 (FIPS 180-4)
  function sha1(msg) {
    var m = mdPad(bytes(msg), 64, 8, true, 0x80), w = new Int32Array(80), off, t;
    var h0 = 0x67452301, h1 = 0xefcdab89 | 0, h2 = 0x98badcfe | 0, h3 = 0x10325476, h4 = 0xc3d2e1f0 | 0;
    for (off = 0; off < m.length; off += 64) {
      for (t = 0; t < 16; t++) w[t] = be32(m, off + 4 * t);
      for (t = 16; t < 80; t++) { var v = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16]; w[t] = v << 1 | v >>> 31; }
      var a = h0, b = h1, c = h2, d = h3, e = h4;
      for (t = 0; t < 80; t++) {
        var f, k;
        if (t < 20) { f = b & c | ~b & d; k = 0x5a827999; }
        else if (t < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (t < 60) { f = b & c | b & d | c & d; k = 0x8f1bbcdc | 0; }
        else { f = b ^ c ^ d; k = 0xca62c1d6 | 0; }
        var tmp = (a << 5 | a >>> 27) + f + e + k + w[t] | 0;
        e = d; d = c; c = b << 30 | b >>> 2; b = a; a = tmp;
      }
      h0 = h0 + a | 0; h1 = h1 + b | 0; h2 = h2 + c | 0; h3 = h3 + d | 0; h4 = h4 + e | 0;
    }
    return wordsBE([h0, h1, h2, h3, h4]);
  }

  // ---------------------------------------------------- SHA-256 (FIPS 180-4)
  function sha256(msg) {
    var C = sha2Consts(), k = C.kh, off, t;
    var m = mdPad(bytes(msg), 64, 8, true, 0x80), w = new Int32Array(64), H = new Int32Array(C.iv512h);
    for (off = 0; off < m.length; off += 64) {
      for (t = 0; t < 16; t++) w[t] = be32(m, off + 4 * t);
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = (x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3;
        var s1 = (y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10;
        w[t] = w[t - 16] + s0 + w[t - 7] + s1 | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
        var t1 = h + S1 + (e & f ^ ~e & g) + k[t] + w[t] | 0;
        var S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
        var t2 = S0 + (a & b ^ a & c ^ b & c) | 0;
        h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + b | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0;
      H[4] = H[4] + e | 0; H[5] = H[5] + f | 0; H[6] = H[6] + g | 0; H[7] = H[7] + h | 0;
    }
    return wordsBE(H);
  }

  // ---------------------------------------------- SHA-512 / SHA-384 (FIPS 180-4)
  function sha512core(msg, ivh, ivl, outWords) {
    var C = sha2Consts(), kh = C.kh, kl = C.kl, off, t, i, lo, h1, l1, h2, l2;
    var m = mdPad(bytes(msg), 128, 16, true, 0x80);
    var wh = new Int32Array(80), wl = new Int32Array(80), SH = new Int32Array(ivh), SL = new Int32Array(ivl);
    for (off = 0; off < m.length; off += 128) {
      for (t = 0; t < 16; t++) { wh[t] = be32(m, off + 8 * t); wl[t] = be32(m, off + 8 * t + 4); }
      for (t = 16; t < 80; t++) {
        var xh = wh[t - 15], xl = wl[t - 15]; // σ0 = rotr 1 ^ rotr 8 ^ shr 7
        h1 = rotr64(xh, xl, 1); l1 = LO;
        h1 ^= rotr64(xh, xl, 8); l1 ^= LO;
        h1 ^= xh >>> 7; l1 ^= xl >>> 7 | xh << 25;
        xh = wh[t - 2]; xl = wl[t - 2]; // σ1 = rotr 19 ^ rotr 61 ^ shr 6
        h2 = rotr64(xh, xl, 19); l2 = LO;
        h2 ^= rotr64(xh, xl, 61); l2 ^= LO;
        h2 ^= xh >>> 6; l2 ^= xl >>> 6 | xh << 26;
        lo = (wl[t - 16] >>> 0) + (l1 >>> 0) + (wl[t - 7] >>> 0) + (l2 >>> 0);
        wl[t] = lo | 0;
        wh[t] = wh[t - 16] + h1 + wh[t - 7] + h2 + Math.floor(lo / TWO32) | 0;
      }
      var aH = SH[0], aL = SL[0], bH = SH[1], bL = SL[1], cH = SH[2], cL = SL[2], dH = SH[3], dL = SL[3];
      var eH = SH[4], eL = SL[4], fH = SH[5], fL = SL[5], gH = SH[6], gL = SL[6], hH = SH[7], hL = SL[7];
      for (t = 0; t < 80; t++) {
        h1 = rotr64(eH, eL, 14); l1 = LO; // Σ1(e)
        h1 ^= rotr64(eH, eL, 18); l1 ^= LO;
        h1 ^= rotr64(eH, eL, 41); l1 ^= LO;
        var chH = eH & fH ^ ~eH & gH, chL = eL & fL ^ ~eL & gL;
        lo = (hL >>> 0) + (l1 >>> 0) + (chL >>> 0) + (kl[t] >>> 0) + (wl[t] >>> 0);
        var t1L = lo | 0, t1H = hH + h1 + chH + kh[t] + wh[t] + Math.floor(lo / TWO32) | 0;
        h2 = rotr64(aH, aL, 28); l2 = LO; // Σ0(a)
        h2 ^= rotr64(aH, aL, 34); l2 ^= LO;
        h2 ^= rotr64(aH, aL, 39); l2 ^= LO;
        var mjH = aH & bH ^ aH & cH ^ bH & cH, mjL = aL & bL ^ aL & cL ^ bL & cL;
        var t2H = add64(h2, l2, mjH, mjL), t2L = LO;
        hH = gH; hL = gL; gH = fH; gL = fL; fH = eH; fL = eL;
        eH = add64(dH, dL, t1H, t1L); eL = LO;
        dH = cH; dL = cL; cH = bH; cL = bL; bH = aH; bL = aL;
        aH = add64(t1H, t1L, t2H, t2L); aL = LO;
      }
      var fin = [aH, aL, bH, bL, cH, cL, dH, dL, eH, eL, fH, fL, gH, gL, hH, hL];
      for (i = 0; i < 8; i++) { SH[i] = add64(SH[i], SL[i], fin[2 * i], fin[2 * i + 1]); SL[i] = LO; }
    }
    var out = new Uint8Array(outWords * 8);
    for (i = 0; i < outWords; i++) { putBE(out, 8 * i, SH[i]); putBE(out, 8 * i + 4, SL[i]); }
    return out;
  }
  function sha512(msg) { var C = sha2Consts(); return sha512core(msg, C.iv512h, C.iv512l, 8); }
  function sha384(msg) { var C = sha2Consts(); return sha512core(msg, C.iv384h, C.iv384l, 6); }

  // ------------------------------------------------- SHA3-256 (FIPS 202)
  var KEC = null;
  function keccakConsts() {
    if (KEC) return KEC;
    // ι round constants from the rc(t) LFSR (x^8 + x^6 + x^5 + x^4 + 1), FIPS 202 §3.2.5
    var rcH = new Int32Array(24), rcL = new Int32Array(24), bits = [], R = 1, i, j, x, y, t;
    for (t = 0; t < 168; t++) { bits.push(R & 1); R <<= 1; if (R & 256) R ^= 0x171; }
    for (i = 0; i < 24; i++) for (j = 0; j < 7; j++) if (bits[j + 7 * i]) {
      var pos = (1 << j) - 1;
      if (pos < 32) rcL[i] |= 1 << pos; else rcH[i] |= 1 << pos - 32;
    }
    // ρ offsets walk (x, y) → (y, 2x + 3y); π takes lane (x + 3y, x) to (x, y)
    var rot = new Int32Array(25), src = new Int32Array(25);
    for (x = 1, y = 0, t = 0; t < 24; t++) { rot[x + 5 * y] = (t + 1) * (t + 2) / 2 % 64; var nx = y; y = (2 * x + 3 * y) % 5; x = nx; }
    for (x = 0; x < 5; x++) for (y = 0; y < 5; y++) src[x + 5 * y] = (x + 3 * y) % 5 + 5 * x;
    KEC = { rcH: rcH, rcL: rcL, rot: rot, src: src, ch: new Int32Array(5), cl: new Int32Array(5), bh: new Int32Array(25), bl: new Int32Array(25) };
    return KEC;
  }
  function keccakF(sh, sl) {
    var k = keccakConsts(), ch = k.ch, cl = k.cl, bh = k.bh, bl = k.bl, r, x, y, i;
    for (r = 0; r < 24; r++) {
      for (x = 0; x < 5; x++) { ch[x] = sh[x] ^ sh[x + 5] ^ sh[x + 10] ^ sh[x + 15] ^ sh[x + 20]; cl[x] = sl[x] ^ sl[x + 5] ^ sl[x + 10] ^ sl[x + 15] ^ sl[x + 20]; }
      for (x = 0; x < 5; x++) {
        var dh = rotr64(ch[(x + 1) % 5], cl[(x + 1) % 5], 63) ^ ch[(x + 4) % 5], dl = LO ^ cl[(x + 4) % 5];
        for (y = 0; y < 25; y += 5) { sh[x + y] ^= dh; sl[x + y] ^= dl; }
      }
      for (i = 0; i < 25; i++) { var s = k.src[i]; bh[i] = rotr64(sh[s], sl[s], 64 - k.rot[s] & 63); bl[i] = LO; }
      for (y = 0; y < 25; y += 5) for (x = 0; x < 5; x++) {
        sh[y + x] = bh[y + x] ^ ~bh[y + (x + 1) % 5] & bh[y + (x + 2) % 5];
        sl[y + x] = bl[y + x] ^ ~bl[y + (x + 1) % 5] & bl[y + (x + 2) % 5];
      }
      sh[0] ^= k.rcH[r]; sl[0] ^= k.rcL[r];
    }
  }
  function sha3_256(msg) {
    msg = bytes(msg);
    var rate = 136, n = msg.length, total = (Math.floor(n / rate) + 1) * rate, off, i;
    var p = new Uint8Array(total), sh = new Int32Array(25), sl = new Int32Array(25);
    p.set(msg); p[n] ^= 0x06; p[total - 1] ^= 0x80; // SHA-3 domain bits 01, then pad10*1
    for (off = 0; off < total; off += rate) {
      for (i = 0; i < rate / 8; i++) { sl[i] ^= le32(p, off + 8 * i); sh[i] ^= le32(p, off + 8 * i + 4); }
      keccakF(sh, sl);
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 4; i++) { putLE(out, 8 * i, sl[i]); putLE(out, 8 * i + 4, sh[i]); }
    return out;
  }

  // --------------------------------------------- BLAKE2b / BLAKE2s (RFC 7693)
  // σ message schedule, RFC 7693 §2.7 (one hex digit per entry).
  var SIGMA = ['0123456789abcdef', 'ea489fd61c02b753', 'b8c052fdae367194', '7931dcbe265a40f8', '905724afe1bc683d',
    '2c6a0b834d75fe19', 'c51fed4a0763928b', 'db7ec13950f4862a', '6fe9b308c2d714a5', 'a2847615fb9e3cd0'].map(function (r) {
    return r.split('').map(function (c) { return parseInt(c, 16); });
  });
  // The eight G applications of a round: four columns, then four diagonals.
  var GIDX = [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15, 0, 5, 10, 15, 1, 6, 11, 12, 2, 7, 8, 13, 3, 4, 9, 14];

  function b2bG(vh, vl, a, b, c, d, xh, xl, yh, yl) {
    var lo = (vl[a] >>> 0) + (vl[b] >>> 0) + (xl >>> 0);
    vh[a] = vh[a] + vh[b] + xh + Math.floor(lo / TWO32) | 0; vl[a] = lo | 0;
    vh[d] = rotr64(vh[d] ^ vh[a], vl[d] ^ vl[a], 32); vl[d] = LO;
    vh[c] = add64(vh[c], vl[c], vh[d], vl[d]); vl[c] = LO;
    vh[b] = rotr64(vh[b] ^ vh[c], vl[b] ^ vl[c], 24); vl[b] = LO;
    lo = (vl[a] >>> 0) + (vl[b] >>> 0) + (yl >>> 0);
    vh[a] = vh[a] + vh[b] + yh + Math.floor(lo / TWO32) | 0; vl[a] = lo | 0;
    vh[d] = rotr64(vh[d] ^ vh[a], vl[d] ^ vl[a], 16); vl[d] = LO;
    vh[c] = add64(vh[c], vl[c], vh[d], vl[d]); vl[c] = LO;
    vh[b] = rotr64(vh[b] ^ vh[c], vl[b] ^ vl[c], 63); vl[b] = LO;
  }
  function blake2b(msg) {
    msg = bytes(msg);
    var C = sha2Consts(), hh = new Int32Array(C.iv512h), hl = new Int32Array(C.iv512l), i, r, g;
    var vh = new Int32Array(16), vl = new Int32Array(16), mh = new Int32Array(16), ml = new Int32Array(16), blk = new Uint8Array(128);
    var n = msg.length, blocks = Math.max(1, Math.ceil(n / 128)), t = 0;
    hl[0] ^= 0x01010040; // parameter block: 64-byte digest, no key, fanout 1, depth 1
    for (var bi = 0; bi < blocks; bi++) {
      var start = bi * 128, len = Math.min(128, n - start);
      blk.fill(0); blk.set(msg.subarray(start, start + len));
      t += len;
      for (i = 0; i < 16; i++) { ml[i] = le32(blk, 8 * i); mh[i] = le32(blk, 8 * i + 4); }
      for (i = 0; i < 8; i++) { vh[i] = hh[i]; vl[i] = hl[i]; vh[i + 8] = C.iv512h[i]; vl[i + 8] = C.iv512l[i]; }
      vl[12] ^= t % TWO32; vh[12] ^= Math.floor(t / TWO32);
      if (bi === blocks - 1) { vh[14] = ~vh[14]; vl[14] = ~vl[14]; }
      for (r = 0; r < 12; r++) {
        var s = SIGMA[r % 10];
        for (g = 0; g < 8; g++) b2bG(vh, vl, GIDX[4 * g], GIDX[4 * g + 1], GIDX[4 * g + 2], GIDX[4 * g + 3], mh[s[2 * g]], ml[s[2 * g]], mh[s[2 * g + 1]], ml[s[2 * g + 1]]);
      }
      for (i = 0; i < 8; i++) { hh[i] ^= vh[i] ^ vh[i + 8]; hl[i] ^= vl[i] ^ vl[i + 8]; }
    }
    var out = new Uint8Array(64);
    for (i = 0; i < 8; i++) { putLE(out, 8 * i, hl[i]); putLE(out, 8 * i + 4, hh[i]); }
    return out;
  }

  // 32-bit G, shared by BLAKE2s and BLAKE3 (rotations 16, 12, 8, 7).
  function g32(v, a, b, c, d, x, y) {
    var t;
    v[a] = v[a] + v[b] + x | 0; t = v[d] ^ v[a]; v[d] = t >>> 16 | t << 16;
    v[c] = v[c] + v[d] | 0; t = v[b] ^ v[c]; v[b] = t >>> 12 | t << 20;
    v[a] = v[a] + v[b] + y | 0; t = v[d] ^ v[a]; v[d] = t >>> 8 | t << 24;
    v[c] = v[c] + v[d] | 0; t = v[b] ^ v[c]; v[b] = t >>> 7 | t << 25;
  }
  function blake2s(msg) {
    msg = bytes(msg);
    var iv = sha2Consts().iv512h, h = new Int32Array(iv), v = new Int32Array(16), m = new Int32Array(16), blk = new Uint8Array(64), i, r, g;
    var n = msg.length, blocks = Math.max(1, Math.ceil(n / 64)), t = 0;
    h[0] ^= 0x01010020; // 32-byte digest, no key, fanout 1, depth 1
    for (var bi = 0; bi < blocks; bi++) {
      var start = bi * 64, len = Math.min(64, n - start);
      blk.fill(0); blk.set(msg.subarray(start, start + len));
      t += len;
      for (i = 0; i < 16; i++) m[i] = le32(blk, 4 * i);
      for (i = 0; i < 8; i++) { v[i] = h[i]; v[i + 8] = iv[i]; }
      v[12] ^= t % TWO32; v[13] ^= Math.floor(t / TWO32);
      if (bi === blocks - 1) v[14] = ~v[14];
      for (r = 0; r < 10; r++) {
        var s = SIGMA[r];
        for (g = 0; g < 8; g++) g32(v, GIDX[4 * g], GIDX[4 * g + 1], GIDX[4 * g + 2], GIDX[4 * g + 3], m[s[2 * g]], m[s[2 * g + 1]]);
      }
      for (i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
    }
    return wordsLE(h);
  }

  // ------------------------------------------------- BLAKE3 (2020 spec, unkeyed)
  var B3_PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
  var CHUNK_START = 1, CHUNK_END = 2, PARENT = 4, ROOT = 8;
  function b3compress(cv, m, counter, len, flags) {
    var iv = sha2Consts().iv512h, v = new Int32Array(16), w = new Int32Array(m), tmp = new Int32Array(16), i, r, g;
    for (i = 0; i < 8; i++) v[i] = cv[i];
    v[8] = iv[0]; v[9] = iv[1]; v[10] = iv[2]; v[11] = iv[3];
    v[12] = counter % TWO32; v[13] = Math.floor(counter / TWO32); v[14] = len; v[15] = flags;
    for (r = 0; r < 7; r++) {
      for (g = 0; g < 8; g++) g32(v, GIDX[4 * g], GIDX[4 * g + 1], GIDX[4 * g + 2], GIDX[4 * g + 3], w[2 * g], w[2 * g + 1]);
      for (i = 0; i < 16; i++) tmp[i] = w[B3_PERM[i]];
      w.set(tmp);
    }
    var out = new Int32Array(8);
    for (i = 0; i < 8; i++) out[i] = v[i] ^ v[i + 8];
    return out;
  }
  function blake3(msg) {
    msg = bytes(msg);
    var iv = sha2Consts().iv512h, n = msg.length, blk = new Uint8Array(64), m = new Int32Array(16);
    function chunk(ci, root) { // 1 KB chunk → chaining value (or the root output)
      var start = ci * 1024, end = Math.min(n, start + 1024), nb = Math.max(1, Math.ceil((end - start) / 64)), cv = iv;
      for (var k = 0; k < nb; k++) {
        var bs = start + 64 * k, be = Math.min(end, bs + 64), last = k === nb - 1, i;
        blk.fill(0); blk.set(msg.subarray(bs, be));
        for (i = 0; i < 16; i++) m[i] = le32(blk, 4 * i);
        cv = b3compress(cv, m, ci, be - bs, (k === 0 ? CHUNK_START : 0) | (last ? CHUNK_END : 0) | (last && root ? ROOT : 0));
      }
      return cv;
    }
    function tree(first, count, root) { // left subtree: the largest power of two of chunks
      if (count === 1) return chunk(first, root);
      var left = 1;
      while (left * 2 < count) left *= 2;
      var pm = new Int32Array(16);
      pm.set(tree(first, left, false));
      pm.set(tree(first + left, count - left, false), 8);
      return b3compress(iv, pm, 0, 64, PARENT | (root ? ROOT : 0));
    }
    return wordsLE(tree(0, Math.max(1, Math.ceil(n / 1024)), true));
  }

  // --------------------------------------------------- RIPEMD-128/160/256
  // Dobbertin, Bosselaers & Preneel (1996). Word order: left line ρ^j, right
  // line ρ^j∘π with π(i) = 9i + 5 mod 16; each step's shift depends on the
  // round and the message word (the paper's shift table, one hex digit each).
  var RMD = null;
  function rmdConsts() {
    if (RMD) return RMD;
    var rho = [7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8];
    var shift = ['befc5879bdef6798', 'cdbf6997cfbd7877', 'dfeb7768dedc5569', 'ebce8655fcfe9986', 'fcdd9586ebcb8655'];
    var t = { rl: [], rr: [], sl: [], sr: [] }, j, i, k;
    for (j = 0; j < 5; j++) for (i = 0; i < 16; i++) {
      var a = i, b = (9 * i + 5) % 16;
      for (k = 0; k < j; k++) { a = rho[a]; b = rho[b]; }
      t.rl.push(a); t.rr.push(b);
      t.sl.push(parseInt(shift[j][a], 16)); t.sr.push(parseInt(shift[j][b], 16));
    }
    RMD = t;
    return t;
  }
  function rmdF(j, x, y, z) {
    if (j === 0) return x ^ y ^ z;
    if (j === 1) return x & y | ~x & z;
    if (j === 2) return (x | ~y) ^ z;
    if (j === 3) return x & z | y & ~z;
    return x ^ (y | ~z);
  }
  function rol(x, s) { return x << s | x >>> 32 - s; }
  function ripemd160(msg) {
    var R = rmdConsts(), m = mdPad(bytes(msg), 64, 8, false, 0x80), X = new Int32Array(16), off, i, j, q, t;
    var h = new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
    var KL = [0, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e], KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0];
    for (off = 0; off < m.length; off += 64) {
      for (i = 0; i < 16; i++) X[i] = le32(m, off + 4 * i);
      var al = h[0], bl = h[1], cl = h[2], dl = h[3], el = h[4], ar = al, br = bl, cr = cl, dr = dl, er = el;
      for (j = 0; j < 5; j++) for (i = 0; i < 16; i++) {
        q = 16 * j + i;
        t = rol(al + rmdF(j, bl, cl, dl) + X[R.rl[q]] + KL[j] | 0, R.sl[q]) + el | 0;
        al = el; el = dl; dl = rol(cl, 10); cl = bl; bl = t;
        t = rol(ar + rmdF(4 - j, br, cr, dr) + X[R.rr[q]] + KR[j] | 0, R.sr[q]) + er | 0;
        ar = er; er = dr; dr = rol(cr, 10); cr = br; br = t;
      }
      t = h[1] + cl + dr | 0; h[1] = h[2] + dl + er | 0; h[2] = h[3] + el + ar | 0;
      h[3] = h[4] + al + br | 0; h[4] = h[0] + bl + cr | 0; h[0] = t;
    }
    return wordsLE(h);
  }
  // RIPEMD-128, and RIPEMD-256 (wide): the two lines keep separate states and
  // swap one register after each round instead of being merged.
  function ripemd128or256(msg, wide) {
    var R = rmdConsts(), m = mdPad(bytes(msg), 64, 8, false, 0x80), X = new Int32Array(16), off, i, j, q, t;
    var h = new Int32Array(wide ? [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0x76543210, 0xfedcba98, 0x89abcdef, 0x01234567] : [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
    var KL = [0, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc], KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0];
    for (off = 0; off < m.length; off += 64) {
      for (i = 0; i < 16; i++) X[i] = le32(m, off + 4 * i);
      var a = h[0], b = h[1], c = h[2], d = h[3], o = wide ? 4 : 0, a2 = h[o], b2 = h[o + 1], c2 = h[o + 2], d2 = h[o + 3];
      for (j = 0; j < 4; j++) {
        for (i = 0; i < 16; i++) {
          q = 16 * j + i;
          t = rol(a + rmdF(j, b, c, d) + X[R.rl[q]] + KL[j] | 0, R.sl[q]);
          a = d; d = c; c = b; b = t;
          t = rol(a2 + rmdF(3 - j, b2, c2, d2) + X[R.rr[q]] + KR[j] | 0, R.sr[q]);
          a2 = d2; d2 = c2; c2 = b2; b2 = t;
        }
        if (wide) {
          if (j === 0) { t = a; a = a2; a2 = t; }
          else if (j === 1) { t = b; b = b2; b2 = t; }
          else if (j === 2) { t = c; c = c2; c2 = t; }
          else { t = d; d = d2; d2 = t; }
        }
      }
      if (wide) {
        h[0] = h[0] + a | 0; h[1] = h[1] + b | 0; h[2] = h[2] + c | 0; h[3] = h[3] + d | 0;
        h[4] = h[4] + a2 | 0; h[5] = h[5] + b2 | 0; h[6] = h[6] + c2 | 0; h[7] = h[7] + d2 | 0;
      } else {
        t = h[1] + c + d2 | 0; h[1] = h[2] + d + a2 | 0; h[2] = h[3] + a + b2 | 0; h[3] = h[0] + b + c2 | 0; h[0] = t;
      }
    }
    return wordsLE(h);
  }

  // ---------------------------------------------- Tiger/192 (Anderson & Biham, 1996)
  // State and words are (hi, lo) pairs; st = [aH, aL, bH, bL, cH, cL].
  var TIGER_IV = [0x01234567, 0x89abcdef, 0xfedcba98, 0x76543210, 0xf096a5b4, 0xc3b2e187];
  var TIGER = null;
  function tigerRound(st, a, b, c, xh, xl, mul, TH, TL) {
    var ch = st[2 * c] ^ xh, cl = st[2 * c + 1] ^ xl, lo;
    st[2 * c] = ch; st[2 * c + 1] = cl;
    var i0 = cl & 255, i1 = cl >>> 8 & 255, i2 = cl >>> 16 & 255, i3 = cl >>> 24;
    var i4 = ch & 255, i5 = ch >>> 8 & 255, i6 = ch >>> 16 & 255, i7 = ch >>> 24;
    // a -= t1[c0] ^ t2[c2] ^ t3[c4] ^ t4[c6]
    var uh = TH[i0] ^ TH[256 + i2] ^ TH[512 + i4] ^ TH[768 + i6], ul = TL[i0] ^ TL[256 + i2] ^ TL[512 + i4] ^ TL[768 + i6];
    lo = (st[2 * a + 1] >>> 0) - (ul >>> 0);
    st[2 * a] = st[2 * a] - uh - (lo < 0 ? 1 : 0) | 0; st[2 * a + 1] = lo | 0;
    // b += t4[c1] ^ t3[c3] ^ t2[c5] ^ t1[c7]; b *= mul
    uh = TH[768 + i1] ^ TH[512 + i3] ^ TH[256 + i5] ^ TH[i7]; ul = TL[768 + i1] ^ TL[512 + i3] ^ TL[256 + i5] ^ TL[i7];
    lo = (st[2 * b + 1] >>> 0) + (ul >>> 0);
    var bh = st[2 * b] + uh + (lo >= TWO32 ? 1 : 0) | 0, p = (lo >>> 0) * mul;
    st[2 * b] = Math.imul(bh, mul) + Math.floor(p / TWO32) | 0; st[2 * b + 1] = p | 0;
  }
  function xsub(H, L, i, bh, bl) { var lo = (L[i] >>> 0) - (bl >>> 0); H[i] = H[i] - bh - (lo < 0 ? 1 : 0) | 0; L[i] = lo | 0; }
  function xadd(H, L, i, bh, bl) { var lo = (L[i] >>> 0) + (bl >>> 0); H[i] = H[i] + bh + (lo >= TWO32 ? 1 : 0) | 0; L[i] = lo | 0; }
  function tigerSchedule(H, L) {
    xsub(H, L, 0, H[7] ^ 0xa5a5a5a5, L[7] ^ 0xa5a5a5a5);
    H[1] ^= H[0]; L[1] ^= L[0];
    xadd(H, L, 2, H[1], L[1]);
    xsub(H, L, 3, H[2] ^ (~H[1] << 19 | ~L[1] >>> 13), L[2] ^ ~L[1] << 19);
    H[4] ^= H[3]; L[4] ^= L[3];
    xadd(H, L, 5, H[4], L[4]);
    xsub(H, L, 6, H[5] ^ ~H[4] >>> 23, L[5] ^ (~L[4] >>> 23 | ~H[4] << 9));
    H[7] ^= H[6]; L[7] ^= L[6];
    xadd(H, L, 0, H[7], L[7]);
    xsub(H, L, 1, H[0] ^ (~H[7] << 19 | ~L[7] >>> 13), L[0] ^ ~L[7] << 19);
    H[2] ^= H[1]; L[2] ^= L[1];
    xadd(H, L, 3, H[2], L[2]);
    xsub(H, L, 4, H[3] ^ ~H[2] >>> 23, L[3] ^ (~L[2] >>> 23 | ~H[2] << 9));
    H[5] ^= H[4]; L[5] ^= L[4];
    xadd(H, L, 6, H[5], L[5]);
    xsub(H, L, 7, H[6] ^ 0x01234567, L[6] ^ 0x89abcdef);
  }
  var TIGER_ORDER = [[0, 1, 2], [2, 0, 1], [1, 2, 0]], TIGER_MUL = [5, 7, 9];
  function tigerCompress(st, xh0, xl0, TH, TL) {
    var xh = new Int32Array(xh0), xl = new Int32Array(xl0), save = new Int32Array(st), p, r, lo;
    for (p = 0; p < 3; p++) {
      if (p) tigerSchedule(xh, xl);
      var o = TIGER_ORDER[p];
      for (r = 0; r < 8; r++) tigerRound(st, o[r % 3], o[(r + 1) % 3], o[(r + 2) % 3], xh[r], xl[r], TIGER_MUL[p], TH, TL);
    }
    st[0] ^= save[0]; st[1] ^= save[1]; // a ^= aa; b -= bb; c += cc
    lo = (st[3] >>> 0) - (save[3] >>> 0); st[2] = st[2] - save[2] - (lo < 0 ? 1 : 0) | 0; st[3] = lo | 0;
    lo = (st[5] >>> 0) + (save[5] >>> 0); st[4] = st[4] + save[4] + (lo >= TWO32 ? 1 : 0) | 0; st[5] = lo | 0;
  }
  // The four 256-entry S-boxes come from the designers' published generator:
  // start from identity bytes, then for 5 passes swap bytes column by column,
  // steered by a Tiger state that keeps compressing a fixed 64-byte string
  // with the tables generated so far (little-endian byte order throughout).
  function tigerTables() {
    if (TIGER) return TIGER;
    var bt = new Uint8Array(8192), TH = new Int32Array(1024), TL = new Int32Array(1024), i, col, pass, sb;
    function sync(e) { TL[e] = le32(bt, 8 * e); TH[e] = le32(bt, 8 * e + 4); }
    for (i = 0; i < 8192; i++) bt[i] = i >> 3 & 255;
    for (i = 0; i < 1024; i++) sync(i);
    var key = 'Tiger - A Fast New Hash Function, by Ross Anderson and Eli Biham', xh = new Int32Array(8), xl = new Int32Array(8), kb = new Uint8Array(64);
    for (i = 0; i < 64; i++) kb[i] = key.charCodeAt(i);
    for (i = 0; i < 8; i++) { xl[i] = le32(kb, 8 * i); xh[i] = le32(kb, 8 * i + 4); }
    var st = new Int32Array(TIGER_IV), abc = 2;
    for (pass = 0; pass < 5; pass++) for (i = 0; i < 256; i++) for (sb = 0; sb < 1024; sb += 256) {
      if (++abc === 3) { abc = 0; tigerCompress(st, xh, xl, TH, TL); }
      for (col = 0; col < 8; col++) {
        var w = col < 4 ? st[2 * abc + 1] : st[2 * abc], other = sb + (w >>> 8 * (col & 3) & 255);
        var p = 8 * (sb + i) + col, q = 8 * other + col, tmp = bt[p];
        bt[p] = bt[q]; bt[q] = tmp;
        sync(other);
      }
      sync(sb + i);
    }
    TIGER = { TH: TH, TL: TL };
    return TIGER;
  }
  function tiger(msg) {
    var T = tigerTables(), m = mdPad(bytes(msg), 64, 8, false, 0x01), st = new Int32Array(TIGER_IV);
    var xh = new Int32Array(8), xl = new Int32Array(8), off, i;
    for (off = 0; off < m.length; off += 64) {
      for (i = 0; i < 8; i++) { xl[i] = le32(m, off + 8 * i); xh[i] = le32(m, off + 8 * i + 4); }
      tigerCompress(st, xh, xl, T.TH, T.TL);
    }
    return wordsLE([st[1], st[0], st[3], st[2], st[5], st[4]]);
  }

  // ------------------------------------- Whirlpool (Barreto & Rijmen, final 2003)
  // S-box from the 4-bit mini-boxes E, E⁻¹ and R; θ multiplies each row by
  // cir(1, 1, 4, 1, 8, 5, 2, 9) over GF(2⁸) mod x⁸ + x⁴ + x³ + x² + 1. Tables
  // C_t[x] fold S, the matrix row and the column shift into one 64-bit word.
  var WP = null;
  function whirlConsts() {
    if (WP) return WP;
    var E = [1, 11, 9, 12, 13, 6, 15, 3, 14, 8, 7, 4, 10, 2, 5, 0], R = [7, 12, 11, 13, 14, 4, 9, 15, 6, 3, 8, 10, 2, 5, 1, 0];
    var Ei = [], S = [], i, j, t, r;
    for (i = 0; i < 16; i++) Ei[E[i]] = i;
    for (i = 0; i < 256; i++) { var a = E[i >> 4], b = Ei[i & 15], z = R[a ^ b]; S[i] = E[a ^ z] << 4 | Ei[b ^ z]; }
    function gmul(x, y) { var p = 0; while (y) { if (y & 1) p ^= x; x <<= 1; if (x & 256) x ^= 0x11d; y >>= 1; } return p; }
    var c = [1, 1, 4, 1, 8, 5, 2, 9], CH = new Int32Array(2048), CL = new Int32Array(2048), v = [];
    for (i = 0; i < 256; i++) {
      for (j = 0; j < 8; j++) v[j] = gmul(S[i], c[j]);
      for (t = 0; t < 8; t++) { // table t: byte k holds v[k − t]
        CH[256 * t + i] = v[-t & 7] << 24 | v[1 - t & 7] << 16 | v[2 - t & 7] << 8 | v[3 - t & 7];
        CL[256 * t + i] = v[4 - t & 7] << 24 | v[5 - t & 7] << 16 | v[6 - t & 7] << 8 | v[7 - t & 7];
      }
    }
    var rcH = new Int32Array(11), rcL = new Int32Array(11); // round r: S[8(r−1) … 8r−1] in row 0
    for (r = 1; r <= 10; r++) {
      var q = 8 * (r - 1);
      rcH[r] = S[q] << 24 | S[q + 1] << 16 | S[q + 2] << 8 | S[q + 3];
      rcL[r] = S[q + 4] << 24 | S[q + 5] << 16 | S[q + 6] << 8 | S[q + 7];
    }
    WP = { CH: CH, CL: CL, rcH: rcH, rcL: rcL };
    return WP;
  }
  function whirlRound(W, inH, inL, outH, outL) {
    for (var i = 0; i < 8; i++) {
      var h = 0, l = 0;
      for (var t = 0; t < 8; t++) {
        var row = i - t & 7, by = t < 4 ? inH[row] >>> 24 - 8 * t & 255 : inL[row] >>> 56 - 8 * t & 255;
        h ^= W.CH[256 * t + by]; l ^= W.CL[256 * t + by];
      }
      outH[i] = h; outL[i] = l;
    }
  }
  function whirlpool(msg) {
    var W = whirlConsts(), m = mdPad(bytes(msg), 64, 32, true, 0x80), off, i, r;
    var Hh = new Int32Array(8), Hl = new Int32Array(8), Kh = new Int32Array(8), Kl = new Int32Array(8), Sh = new Int32Array(8), Sl = new Int32Array(8);
    var Th = new Int32Array(8), Tl = new Int32Array(8), Mh = new Int32Array(8), Ml = new Int32Array(8);
    for (off = 0; off < m.length; off += 64) {
      for (i = 0; i < 8; i++) {
        Mh[i] = be32(m, off + 8 * i); Ml[i] = be32(m, off + 8 * i + 4);
        Kh[i] = Hh[i]; Kl[i] = Hl[i]; Sh[i] = Mh[i] ^ Kh[i]; Sl[i] = Ml[i] ^ Kl[i];
      }
      for (r = 1; r <= 10; r++) {
        whirlRound(W, Kh, Kl, Th, Tl);
        Th[0] ^= W.rcH[r]; Tl[0] ^= W.rcL[r];
        Kh.set(Th); Kl.set(Tl);
        whirlRound(W, Sh, Sl, Th, Tl);
        for (i = 0; i < 8; i++) { Sh[i] = Th[i] ^ Kh[i]; Sl[i] = Tl[i] ^ Kl[i]; }
      }
      for (i = 0; i < 8; i++) { Hh[i] ^= Sh[i] ^ Mh[i]; Hl[i] ^= Sl[i] ^ Ml[i]; }
    }
    var out = new Uint8Array(64);
    for (i = 0; i < 8; i++) { putBE(out, 8 * i, Hh[i]); putBE(out, 8 * i + 4, Hl[i]); }
    return out;
  }

  // ------------------------------------------------------------- checksums
  var CRC32T = null;
  function crc32(msg) { // IEEE 802.3 / zip / png: reflected 0x04C11DB7, init and xorout all ones
    var i, k, c;
    if (!CRC32T) {
      CRC32T = new Int32Array(256);
      for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; CRC32T[i] = c; }
    }
    msg = bytes(msg);
    for (c = -1, i = 0; i < msg.length; i++) c = CRC32T[(c ^ msg[i]) & 255] ^ c >>> 8;
    return (c ^ -1) >>> 0;
  }
  var CRC64H = null, CRC64L = null;
  function crc64xz(msg) { // ECMA-182 polynomial 0x42F0E1EBA9EA3693, reflected; init and xorout all ones
    var i, k, h, l;
    if (!CRC64H) {
      CRC64H = new Int32Array(256); CRC64L = new Int32Array(256);
      for (i = 0; i < 256; i++) {
        h = 0; l = i;
        for (k = 0; k < 8; k++) {
          var odd = l & 1;
          l = l >>> 1 | h << 31; h = h >>> 1;
          if (odd) { h ^= 0xc96c5795; l ^= 0xd7870f42; }
        }
        CRC64H[i] = h; CRC64L[i] = l;
      }
    }
    for (h = -1, l = -1, i = 0; i < msg.length; i++) {
      var x = (l ^ msg[i]) & 255;
      l = (l >>> 8 | h << 24) ^ CRC64L[x]; h = h >>> 8 ^ CRC64H[x];
    }
    return hex32(~h) + hex32(~l);
  }
  function adler32(msg) { // RFC 1950
    for (var a = 1, b = 0, i = 0; i < msg.length; i++) { a = (a + msg[i]) % 65521; b = (b + a) % 65521; }
    return b * 65536 + a;
  }
  function fletcher32(msg) { // 16-bit little-endian words, odd byte padded with 0, sums mod 65535
    for (var c0 = 0, c1 = 0, n = msg.length, i = 0; i < n; i += 2) {
      c0 = (c0 + (msg[i] | (i + 1 < n ? msg[i + 1] << 8 : 0))) % 65535;
      c1 = (c1 + c0) % 65535;
    }
    return c1 * 65536 + c0;
  }
  function fnv1a32(msg) {
    for (var h = 0x811c9dc5 | 0, i = 0; i < msg.length; i++) h = Math.imul(h ^ msg[i], 0x01000193);
    return h >>> 0;
  }
  function murmur3(msg) { // x86_32, seed 0
    var n = msg.length, nb = n & ~3, h = 0, k, i, rem = n & 3;
    var c1 = 0xcc9e2d51 | 0, c2 = 0x1b873593;
    for (i = 0; i < nb; i += 4) {
      k = Math.imul(rol(Math.imul(le32(msg, i), c1), 15), c2);
      h = Math.imul(rol(h ^ k, 13), 5) + (0xe6546b64 | 0) | 0;
    }
    if (rem) {
      k = msg[nb];
      if (rem > 1) k ^= msg[nb + 1] << 8;
      if (rem > 2) k ^= msg[nb + 2] << 16;
      h ^= Math.imul(rol(Math.imul(k, c1), 15), c2);
    }
    h ^= n;
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b | 0);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35 | 0);
    h ^= h >>> 16;
    return h >>> 0;
  }
  var X32P1 = 0x9e3779b1 | 0, X32P2 = 0x85ebca77 | 0, X32P3 = 0xc2b2ae3d | 0, X32P4 = 0x27d4eb2f, X32P5 = 0x165667b1;
  function xxh32(msg) { // seed 0
    var n = msg.length, i = 0, h;
    function rnd(acc, input) { return Math.imul(rol(acc + Math.imul(input, X32P2) | 0, 13), X32P1); }
    if (n >= 16) {
      var v1 = X32P1 + X32P2 | 0, v2 = X32P2, v3 = 0, v4 = -X32P1 | 0;
      for (; i + 16 <= n; i += 16) {
        v1 = rnd(v1, le32(msg, i)); v2 = rnd(v2, le32(msg, i + 4)); v3 = rnd(v3, le32(msg, i + 8)); v4 = rnd(v4, le32(msg, i + 12));
      }
      h = rol(v1, 1) + rol(v2, 7) + rol(v3, 12) + rol(v4, 18) | 0;
    } else h = X32P5;
    h = h + n | 0;
    for (; i + 4 <= n; i += 4) h = Math.imul(rol(h + Math.imul(le32(msg, i), X32P3) | 0, 17), X32P4);
    for (; i < n; i++) h = Math.imul(rol(h + Math.imul(msg[i], X32P5) | 0, 11), X32P1);
    h ^= h >>> 15; h = Math.imul(h, X32P2);
    h ^= h >>> 13; h = Math.imul(h, X32P3);
    h ^= h >>> 16;
    return h >>> 0;
  }
  // xxHash64 primes as (hi, lo)
  var P1H = 0x9e3779b1 | 0, P1L = 0x85ebca87 | 0, P2H = 0xc2b2ae3d | 0, P2L = 0x27d4eb4f, P3H = 0x165667b1, P3L = 0x9e3779f9 | 0;
  var P4H = 0x85ebca77 | 0, P4L = 0xc2b2ae63 | 0, P5H = 0x27d4eb2f, P5L = 0x165667c5;
  function x64round(ah, al, ih, il) { // acc = rotl(acc + input·P2, 31)·P1
    var h = mul64(ih, il, P2H, P2L), l = LO;
    h = add64(ah, al, h, l); l = LO;
    h = rotr64(h, l, 33); l = LO;
    return mul64(h, l, P1H, P1L);
  }
  function xxh64(msg) { // seed 0
    var n = msg.length, i = 0, k, hh, hl, th, tl;
    if (n >= 32) {
      var v = new Int32Array(8);
      v[0] = add64(P1H, P1L, P2H, P2L); v[1] = LO;
      v[2] = P2H; v[3] = P2L;
      v[6] = add64(~P1H, ~P1L, 0, 1); v[7] = LO; // −P1
      for (; i + 32 <= n; i += 32) for (k = 0; k < 4; k++) { v[2 * k] = x64round(v[2 * k], v[2 * k + 1], le32(msg, i + 8 * k + 4), le32(msg, i + 8 * k)); v[2 * k + 1] = LO; }
      hh = rotr64(v[0], v[1], 63); hl = LO;
      th = rotr64(v[2], v[3], 57); tl = LO; hh = add64(hh, hl, th, tl); hl = LO;
      th = rotr64(v[4], v[5], 52); tl = LO; hh = add64(hh, hl, th, tl); hl = LO;
      th = rotr64(v[6], v[7], 46); tl = LO; hh = add64(hh, hl, th, tl); hl = LO;
      for (k = 0; k < 4; k++) {
        th = x64round(0, 0, v[2 * k], v[2 * k + 1]); tl = LO;
        hh = mul64(hh ^ th, hl ^ tl, P1H, P1L); hl = LO;
        hh = add64(hh, hl, P4H, P4L); hl = LO;
      }
    } else { hh = P5H; hl = P5L; }
    hh = add64(hh, hl, Math.floor(n / TWO32), n % TWO32); hl = LO;
    for (; i + 8 <= n; i += 8) {
      th = x64round(0, 0, le32(msg, i + 4), le32(msg, i)); tl = LO;
      hh = rotr64(hh ^ th, hl ^ tl, 37); hl = LO; // rotl 27
      hh = mul64(hh, hl, P1H, P1L); hl = LO;
      hh = add64(hh, hl, P4H, P4L); hl = LO;
    }
    if (i + 4 <= n) {
      th = mul64(0, le32(msg, i), P1H, P1L); tl = LO;
      hh = rotr64(hh ^ th, hl ^ tl, 41); hl = LO; // rotl 23
      hh = mul64(hh, hl, P2H, P2L); hl = LO;
      hh = add64(hh, hl, P3H, P3L); hl = LO;
      i += 4;
    }
    for (; i < n; i++) {
      th = mul64(0, msg[i], P5H, P5L); tl = LO;
      hh = rotr64(hh ^ th, hl ^ tl, 53); hl = LO; // rotl 11
      hh = mul64(hh, hl, P1H, P1L); hl = LO;
    }
    hl ^= hh >>> 1; // h ^= h >> 33
    hh = mul64(hh, hl, P2H, P2L); hl = LO;
    hl ^= hl >>> 29 | hh << 3; hh ^= hh >>> 29; // h ^= h >> 29
    hh = mul64(hh, hl, P3H, P3L); hl = LO;
    hl ^= hh; // h ^= h >> 32
    return hex32(hh) + hex32(hl);
  }

  // --------------------------------------------------------- Base58Check
  var B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  var B58_4 = 11316496; // 58^4
  // Base conversion in limbs of 58^4, taking three input bytes per step, so a
  // few thousand bytes stay fast (every intermediate stays below 2^53).
  function b58encode(b) {
    var zeros = 0, n = b.length, len = 0, i, j, k, q;
    while (zeros < n && b[zeros] === 0) zeros++;
    var limbs = new Float64Array(Math.ceil((n - zeros) * 0.35) + 2); // log58(256) / 4 ≈ 0.342 limbs per byte
    for (i = zeros; i < n;) {
      var take = i === zeros && (n - zeros) % 3 ? (n - zeros) % 3 : 3, carry = 0, mul = 1;
      for (k = 0; k < take; k++) { carry = carry * 256 + b[i++]; mul *= 256; }
      for (j = 0; j < len; j++) { carry += limbs[j] * mul; q = Math.floor(carry / B58_4); limbs[j] = carry - q * B58_4; carry = q; }
      while (carry) { q = Math.floor(carry / B58_4); limbs[len++] = carry - q * B58_4; carry = q; }
    }
    var s = '';
    for (j = len - 1; j >= 0; j--) {
      var d = limbs[j], part = '';
      for (k = 0; k < 4; k++) { q = Math.floor(d / 58); part = B58[d - q * 58] + part; d = q; }
      s += part;
    }
    return new Array(zeros + 1).join('1') + s.replace(/^1+/, '');
  }
  function b58decode(s) { // s holds only alphabet characters
    var zeros = 0, n = s.length, len = 0, i, j, k, q, BASE = 16777216; // limbs of 2^24
    while (zeros < n && s[zeros] === '1') zeros++;
    var limbs = new Float64Array(Math.ceil((n - zeros) * 0.25) + 2); // log256(58) / 3 ≈ 0.244 limbs per digit
    for (i = zeros; i < n;) {
      var take = i === zeros && (n - zeros) % 4 ? (n - zeros) % 4 : 4, carry = 0, mul = 1;
      for (k = 0; k < take; k++) { carry = carry * 58 + B58.indexOf(s[i++]); mul *= 58; }
      for (j = 0; j < len; j++) { carry += limbs[j] * mul; q = Math.floor(carry / BASE); limbs[j] = carry - q * BASE; carry = q; }
      while (carry) { q = Math.floor(carry / BASE); limbs[len++] = carry - q * BASE; carry = q; }
    }
    var out = new Uint8Array(zeros + 3 * len), o = zeros;
    for (j = len - 1; j >= 0; j--) { out[o++] = limbs[j] / 65536; out[o++] = limbs[j] / 256 & 255; out[o++] = limbs[j] & 255; }
    for (o = zeros; o < out.length && out[o] === 0;) o++; // drop the top limb's leading zero bytes
    out.copyWithin(zeros, o);
    return out.subarray(0, out.length - (o - zeros));
  }
  function checksum4(payload) { return sha256(sha256(payload)).subarray(0, 4); }
  function base58check(text) {
    var body = textBytes(text), payload = new Uint8Array(body.length + 1);
    payload.set(body, 1); // version byte 0x00
    var full = new Uint8Array(payload.length + 4);
    full.set(payload); full.set(checksum4(payload), payload.length);
    return b58encode(full);
  }
  function unbase58check(input) {
    var s = String(input == null ? '' : input).replace(/[^1-9A-HJ-NP-Za-km-z]/g, '');
    if (!s) return '';
    var b = b58decode(s);
    if (b.length < 5) return 'too short for Base58Check';
    var payload = b.subarray(0, b.length - 4), want = checksum4(payload);
    for (var i = 0; i < 4; i++) if (b[b.length - 4 + i] !== want[i]) return 'checksum mismatch';
    return U.utf8d(payload.subarray(1));
  }

  // ------------------------------------------------------------ registry
  CL.lib.md5 = function (b) { return md5(bytes(b)); };
  CL.lib.sha1 = function (b) { return sha1(bytes(b)); };
  CL.lib.sha256 = function (b) { return sha256(bytes(b)); };
  CL.lib.sha512 = function (b) { return sha512(bytes(b)); };
  CL.lib.crc32 = function (b) { return crc32(bytes(b)); };

  var HASH = 'A hash is a fingerprint: it can\'t be turned back into the text';
  var CHECK = 'A checksum is a short fingerprint: it can\'t be turned back into the text';
  function hexOf(fn) { return function (b) { return U.hex(fn(b)); }; }
  function num32(fn) { return function (b) { return hex32(fn(b)); }; }
  function add(id, name, fn, blurb, how, tags, why) {
    CL.add({
      id: id, name: name, cat: 'hash', mono: true, blurb: blurb, how: how, tags: tags, oneWay: why || HASH,
      encode: function (text) { return fn(textBytes(text)); }
    });
  }

  add('md5', 'MD5', hexOf(md5),
    '128-bit message digest from 1992; broken for security, still common as a file checksum.',
    'Pads the UTF-8 bytes to 64-byte blocks and stirs each into four 32-bit words over 64 steps of adds, rotations and bit logic (RFC 1321). MD5("abc") starts 900150983cd2….',
    'md5,message digest,hash,checksum,rfc 1321,rivest');
  add('sha1', 'SHA-1', hexOf(sha1),
    '160-bit NSA-designed digest (1995) behind classic Git; retired since a practical collision in 2017.',
    'Expands each 64-byte block into 80 words and runs 80 steps over five 32-bit registers (FIPS 180-4). SHA-1("abc") starts a9993e36….',
    'sha1,sha-1,sha,hash,digest,git,fips 180');
  add('sha256', 'SHA-256', hexOf(sha256),
    'The workhorse 256-bit hash of the SHA-2 family, used in TLS certificates, Bitcoin and package locks.',
    'Expands each 64-byte block into 64 words and mixes them into eight 32-bit registers over 64 rounds (FIPS 180-4). SHA-256("abc") starts ba7816bf….',
    'sha256,sha-256,sha2,sha-2,hash,digest,bitcoin,fips 180');
  add('sha512', 'SHA-512', hexOf(sha512),
    'SHA-2 with 64-bit words and a 512-bit digest; often faster than SHA-256 on 64-bit CPUs.',
    'Like SHA-256 but with 128-byte blocks, eight 64-bit registers and 80 rounds (FIPS 180-4). SHA-512("abc") starts ddaf35a1….',
    'sha512,sha-512,sha2,sha-2,hash,digest,fips 180');
  add('sha3-256', 'SHA3-256', hexOf(sha3_256),
    'The 2015 NIST standard built on the Keccak sponge, a design unrelated to SHA-2.',
    'Absorbs 136-byte slices of the input into a 1600-bit state, scrambling it with 24 rounds of the Keccak permutation, then squeezes out 256 bits (FIPS 202).',
    'sha3,sha-3,keccak,sponge,hash,digest,fips 202');
  add('blake2b', 'BLAKE2b-512', hexOf(blake2b),
    'Fast 512-bit hash (2012) derived from the SHA-3 finalist BLAKE; used by Argon2 and many apps.',
    'Runs 12 rounds of a ChaCha-style mixing function over each 128-byte block with 64-bit words (RFC 7693).',
    'blake2,blake2b,blake,hash,digest,argon2,rfc 7693');
  add('blake2s', 'BLAKE2s-256', hexOf(blake2s),
    'BLAKE2\'s 32-bit sibling with a 256-bit digest, suited to small devices; used in WireGuard.',
    'Runs 10 rounds of a ChaCha-style mixing function over each 64-byte block with 32-bit words (RFC 7693).',
    'blake2,blake2s,blake,hash,digest,wireguard,rfc 7693');
  add('blake3', 'BLAKE3', hexOf(blake3),
    '2020 hash that splits input into 1 KB chunks and combines them as a Merkle tree; very fast.',
    'Each 1 KB chunk is compressed on its own with 7 rounds of BLAKE2s-style mixing; pairs of results are then hashed upward into one 256-bit root.',
    'blake3,blake,hash,digest,merkle tree');
  add('ripemd128', 'RIPEMD-128', hexOf(function (b) { return ripemd128or256(b, false); }),
    '128-bit European hash (1996) that runs two parallel lines of rounds and combines them at the end.',
    'Each 64-byte block goes through two independent four-round lines with different word orders and constants; their registers are then summed crosswise.',
    'ripemd,ripemd-128,ripemd128,hash,digest');
  add('ripemd160', 'RIPEMD-160', hexOf(ripemd160),
    '160-bit RIPEMD; together with SHA-256 it makes the hash behind Bitcoin addresses.',
    'Two parallel five-round lines process each 64-byte block with different word orders and constants, then are summed crosswise into five 32-bit words.',
    'ripemd,ripemd-160,ripemd160,hash160,bitcoin,hash,digest');
  add('ripemd256', 'RIPEMD-256', hexOf(function (b) { return ripemd128or256(b, true); }),
    'RIPEMD-128 with its two lines kept apart for a 256-bit output; longer, but not stronger.',
    'Same rounds as RIPEMD-128, but each line keeps its own four registers and the lines swap one register after every round.',
    'ripemd,ripemd-256,ripemd256,hash,digest');
  add('tiger', 'Tiger', hexOf(tiger),
    '192-bit hash (1996) by Ross Anderson and Eli Biham, designed for fast 64-bit processors.',
    'Three passes of eight rounds mix 64-bit words through four 8×64-bit S-boxes, with a key schedule between passes. This is the original Tiger with 0x01 padding.',
    'tiger,tiger192,tiger/192,hash,digest,anderson,biham,tth');
  add('whirlpool', 'Whirlpool', hexOf(whirlpool),
    '512-bit hash (2000) by Rijmen and Barreto, built on an AES-like block cipher; an ISO standard.',
    'An AES-like cipher with an 8×8-byte state runs 10 rounds keyed by the running hash, and each block is folded back in (Miyaguchi–Preneel). Final 2003 version.',
    'whirlpool,hash,digest,iso 10118,rijmen,barreto');
  add('crc32', 'CRC-32', num32(crc32),
    '32-bit cyclic redundancy check that guards zip, gzip, PNG and Ethernet against corruption.',
    'Treats the bytes as one long binary polynomial and keeps the remainder after dividing by 0x04C11DB7 (bit-reversed, start and finish inverted). CRC-32("123456789") = cbf43926.',
    'crc,crc32,crc-32,checksum,zip,png,ethernet,ieee', CHECK);
  add('crc64', 'CRC-64/XZ', function (b) { return crc64xz(b); },
    '64-bit cyclic redundancy check with the ECMA-182 polynomial, as used by the xz compressor.',
    'Polynomial division by 0x42F0E1EBA9EA3693, bit-reversed, starting and finishing inverted. CRC-64/XZ("123456789") = 995dc9bbdf1939fa.',
    'crc,crc64,crc-64,xz,ecma-182,checksum', CHECK);
  add('adler32', 'Adler-32', num32(adler32),
    'Quick 32-bit checksum built from two running sums; used inside zlib streams.',
    'A = 1 + the sum of all bytes, B = the sum of every A along the way, both mod 65521; the result is B·65536 + A. Adler-32("Wikipedia") = 11e60398.',
    'adler,adler32,adler-32,zlib,checksum', CHECK);
  add('fletcher32', 'Fletcher-32', num32(fletcher32),
    'Position-sensitive checksum from two running sums over 16-bit words.',
    'Reads the bytes as 16-bit little-endian words (an odd last byte is padded with 0); A sums the words and B sums every A, both mod 65535; result B·65536 + A.',
    'fletcher,fletcher32,fletcher-32,checksum', CHECK);
  add('fnv1a', 'FNV-1a (32-bit)', num32(fnv1a32),
    'Tiny XOR-and-multiply hash by Fowler, Noll and Vo, popular for hash tables and quick IDs.',
    'Starts at 2166136261; for each byte, XOR it in and multiply by the prime 16777619, keeping 32 bits. The empty string gives 811c9dc5.',
    'fnv,fnv1a,fnv-1a,fowler noll vo,hash table,non-cryptographic');
  add('murmur3', 'MurmurHash3 (x86, 32-bit)', num32(murmur3),
    'Fast non-cryptographic hash used in hash tables, Bloom filters and databases.',
    'Mixes each 4-byte block with multiplies and rotations, then finishes with an avalanche step so every input bit affects every output bit. Seed 0.',
    'murmur,murmur3,murmurhash,murmurhash3,hash table,bloom filter,non-cryptographic');
  add('xxh32', 'xxHash32', num32(xxh32),
    'Extremely fast 32-bit non-cryptographic hash; the content checksum in LZ4 frames.',
    'Four accumulators each take every fourth 32-bit word (multiply, rotate, multiply), then merge, absorb the tail and avalanche. Seed 0.',
    'xxhash,xxh32,xxhash32,lz4,non-cryptographic,checksum');
  add('xxh64', 'xxHash64', xxh64,
    'The 64-bit xxHash, even faster on 64-bit CPUs; Zstandard\'s frame checksum.',
    'Like xxHash32 with four 64-bit accumulators over 32-byte stripes, then merging, the tail and an avalanche step. Seed 0.',
    'xxhash,xxh64,xxhash64,zstd,zstandard,non-cryptographic,checksum');
  add('sri', 'SRI hash', function (b) { return 'sha384-' + U.b64(sha384(b)); },
    'Subresource Integrity value for <script integrity="…">: "sha384-" plus the Base64 SHA-384 digest.',
    'Hashes the exact bytes with SHA-384 and writes the digest in Base64 after the algorithm name. The browser refuses a script or stylesheet whose hash doesn\'t match.',
    'sri,subresource integrity,integrity,sha384,sha-384,script,cdn,html');
  add('csp', 'CSP hash', function (b) { return '\'sha256-' + U.b64(sha256(b)) + '\''; },
    'Content-Security-Policy source that allows one inline script or style: \'sha256-…\' in Base64.',
    'SHA-256 of the exact text between the <script> or <style> tags, in Base64 and quoted, ready for a script-src or style-src directive.',
    'csp,content security policy,sha256,inline script,script-src,style-src,hash');

  CL.add({
    id: 'base58check', name: 'Base58Check', cat: 'encoding', mono: true,
    blurb: 'Bitcoin-style Base58 with a version byte and a 4-byte checksum that catches typos.',
    how: 'Prefixes the UTF-8 bytes with version byte 0x00, appends the first 4 bytes of SHA-256(SHA-256(that)), and writes the number in Base58, which skips 0, O, I and l. Decoding checks the checksum.',
    tags: 'base58,base58check,bitcoin,address,checksum,encoding',
    encode: base58check,
    decode: unbase58check,
    norm: function (t) { return U.utf8d(U.utf8(t)); }
  });
})(globalThis.CipherLab);
