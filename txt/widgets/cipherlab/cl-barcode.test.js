/* Known-answer and structural tests for the barcode family (cl-barcode.js).
 * Runs in plain node (no decoder needed). Reference module strings and PDF417
 * bar-space patterns come from an independent encoder (zxing-cpp's writer);
 * check characters are worked out by hand from the specs.
 * Run: node txt/widgets/cipherlab/cl-barcode.test.js */
'use strict';
var path = require('path');
var fs = require('fs');
var vm = require('vm');
var assert = require('assert');

require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-barcode.js'));
var CL = globalThis.CipherLab;
var QRC = require(path.join(__dirname, '..', 'qr', 'qr-core.js'));

var passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
function enc(id, text) { return CL.get(id).encode(text); }

// ------------------------------------------------------------------ helpers
// Rebuild the module grid from the picture's path (M/m x y h w v h h-w z).
function grid(out) {
  var m = /viewBox="0 0 (\d+) (\d+)"/.exec(out.svg), W = +m[1], H = +m[2], g = [], x, y;
  for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push(0); }
  var d = (/ d="([^"]*)"/.exec(out.svg) || [])[1] || '', re = /([Mm])(-?\d+) (-?\d+)h(\d+)v(\d+)h-(\d+)z/g, r, px = 0, py = 0, len = 0;
  while ((r = re.exec(d))) {
    var x0 = r[1] === 'M' ? +r[2] : px + +r[2], y0 = r[1] === 'M' ? +r[3] : py + +r[3];
    px = x0; py = y0; len += r[0].length;
    assert.strictEqual(r[4], r[6], 'rectangle closes');
    for (y = y0; y < y0 + +r[5]; y++) for (x = x0; x < x0 + +r[4]; x++) g[y][x] = 1;
  }
  assert.strictEqual(len, d.length, 'path is only rectangles');
  return { W: W, H: H, g: g };
}
// Module rows (strings of 0/1) inside a quiet zone, one per rowH units.
function rows(out, qz, rowH) {
  var G = grid(out), out2 = [];
  for (var y = qz; y < G.H - qz; y += rowH || 1) out2.push(G.g[y].slice(qz, G.W - qz).join(''));
  return out2;
}
function linearBits(out) {   // the bar row between the 10-module quiet zones
  var G = grid(out);
  return G.g[Math.floor(G.H / 2)].slice(10, G.W - 10).join('');
}
function runs(bits) {
  var out = [], n = 1;
  for (var i = 1; i <= bits.length; i++) {
    if (i < bits.length && bits[i] === bits[i - 1]) n++;
    else { out.push(n); n = 1; }
  }
  return out;
}
function narrowWide(bits) { return runs(bits).map(function (w) { return w > 1 ? 'w' : 'n'; }).join(''); }
function quietBorder(out, qzx, qzy) {
  var G = grid(out);
  for (var y = 0; y < G.H; y++) for (var x = 0; x < G.W; x++) {
    if (y < qzy || y >= G.H - qzy || x < qzx || x >= G.W - qzx) assert.strictEqual(G.g[y][x], 0, 'quiet zone dark at ' + x + ',' + y);
  }
}

var IDS = ['code128', 'code39', 'code93', 'qr', 'data-matrix', 'pdf417'];

// -------------------------------------------------------------- the pictures
check('all six registered as one-way barcode pictures', function () {
  IDS.forEach(function (id) {
    var d = CL.get(id);
    assert.ok(d, id + ' missing');
    assert.strictEqual(d.cat, 'barcode');
    assert.ok(d.oneWay && !d.decode, id + ' one-way');
    var o = d.encode('Hello, World!');
    assert.strictEqual(CL.kind(o), 'picture');
    var head = /^<svg[^>]*>/.exec(o.svg)[0];
    assert.ok(/viewBox="0 0 \d+ \d+"/.test(head) && !/ (width|height)=/.test(head), id + ' root has a viewBox and no size');
    assert.ok(/shape-rendering="crispEdges"/.test(head), id + ' crisp edges');
    assert.ok(!/currentColor/.test(o.svg), id + ' fixed colors');
    assert.strictEqual(o.svg.match(/fill="#[0-9a-f]+"/g).join(), 'fill="#fff",fill="#000"', id + ' white background, black modules');
    assert.strictEqual(head.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join('x'), o.w + 'x' + o.h, id + ' w/h match the viewBox');
    assert.ok(!/<text/.test(o.svg), id + ' no human-readable text');
  });
});
check('quiet zones are clear', function () {
  quietBorder(enc('code128', 'Hello'), 10, 1);
  quietBorder(enc('code39', 'Hello'), 10, 1);
  quietBorder(enc('code93', 'Hello'), 10, 1);
  quietBorder(enc('qr', 'Hello'), 4, 4);
  quietBorder(enc('data-matrix', 'Hello'), 2, 2);
  quietBorder(enc('pdf417', 'Hello'), 2, 2);
});
check('never throws on odd input', function () {
  var big = new Array(10001).join('x🙂');
  IDS.forEach(function (id) {
    ['', '\ud800', '\u0000\u0007\u007f', big, 'Ünïcödé ✓ 日本 🙂', '\n\n\t '].forEach(function (t) {
      var o = enc(id, t);
      assert.ok(o && /^<svg/.test(o.svg) && o.w > 0 && o.h > 0, id + ' on ' + JSON.stringify(t.slice(0, 12)));
    });
  });
});

// ------------------------------------------------------------------ Code 128
// Reference module strings (no quiet zone) from an independent encoder.
var C128_REF = {
  'Hello': '110100100001100010100010110010000110010100001100101000010001111010110010100001100011101011',
  '1234567890': '110100111001011001110010001011000111000101101100001010011011110110100111100101100011101011',
  'ABC12345678xyz9': '1101001000010100011000100010110001000100011010111011110101100111001000101100011100010110110000101001011110111011110010010110110111101101111011011100101100100001101001100011101011',
  'X\n9': '11010000100111000101101000011001011100101100100001101001100011101011'
};
check('Code 128 known symbols', function () {
  Object.keys(C128_REF).forEach(function (t) { assert.strictEqual(linearBits(enc('code128', t)), C128_REF[t], JSON.stringify(t)); });
});
check('Code 128 structure and check symbol', function () {
  var w = runs(linearBits(enc('code128', 'Hello')));
  // Start B, H e l l o, check, Stop: 7 six-element symbols + the 7-element stop.
  assert.strictEqual(w.length, 7 * 6 + 7);
  assert.strictEqual(w.slice(0, 6).join(''), '211214', 'Start B');
  // check = (104 + 1·40 + 2·69 + 3·76 + 4·76 + 5·79) mod 103 = 76 → 221114
  assert.strictEqual(w.slice(36, 42).join(''), '221114', 'check value 76');
  assert.strictEqual(w.slice(42).join(''), '2331112', 'Stop');
  for (var i = 0; i < 42; i += 6) {
    var sym = w.slice(i, i + 6), sum = 0, bars = 0;
    sym.forEach(function (v, k) { sum += v; if (k % 2 === 0) bars += v; });
    assert.strictEqual(sum, 11, 'symbols are 11 modules');
    assert.strictEqual(bars % 2, 0, 'bar modules are even (parity)');
  }
  // digits only: Start C and one symbol per digit pair
  var d = runs(linearBits(enc('code128', '1234567890')));
  assert.strictEqual(d.slice(0, 6).join(''), '211232', 'Start C');
  assert.strictEqual(d.length, (1 + 5 + 1) * 6 + 7);
});
check('Code 128 replaces non-ASCII with ? and keeps 80 characters', function () {
  assert.strictEqual(enc('code128', 'é日🙂').svg, enc('code128', '???').svg);
  var long = new Array(201).join('ab');
  assert.strictEqual(enc('code128', long).svg, enc('code128', long.slice(0, 80)).svg);
  assert.strictEqual(CL.get('code128').maxIn, 80);
});

// ------------------------------------------------------------------- Code 39
// Narrow/wide element patterns (the reference uses 2:1, this family 3:1).
var C39_REF = {
  'HELLO-39': '100101101101011010100110101101011001010101101010011010110101001101101011010010100101011011011011001010101011001011010100101101101',
  'A': '10010110110101101010010110100101101101'
};
check('Code 39 known symbols (narrow/wide)', function () {
  Object.keys(C39_REF).forEach(function (t) {
    assert.strictEqual(narrowWide(linearBits(enc('code39', t))), narrowWide(C39_REF[t]), t);
  });
});
check('Code 39 widths, start/stop and full-ASCII shifts', function () {
  var w = runs(linearBits(enc('code39', 'a')));
  // * + A *, 9 elements each, 1-module gaps between characters
  assert.strictEqual(w.length, 4 * 9 + 3);
  assert.strictEqual(w.slice(0, 9).join(''), '131131311', '* = n W n n W n W n n');
  assert.strictEqual(w.slice(10, 19).join(''), '131113131', '+ (three wide spaces)');
  assert.strictEqual(w.slice(20, 29).join(''), '311113113', 'A');
  assert.strictEqual(w.slice(30).join(''), '131131311', '*');
  [9, 19, 29].forEach(function (i) { assert.strictEqual(w[i], 1, 'gap'); });
  assert.ok(w.every(function (v) { return v === 1 || v === 3; }), 'wide = 3 narrow');
  // full ASCII spellings: a → +A, ! → /A, @ → %V, NUL → %U
  var widthOf = function (t) { return enc('code39', t).w; };
  assert.strictEqual(widthOf('a!@\u0000'), widthOf('AAAAAAAA'), 'each of a ! @ NUL takes two characters');
  assert.strictEqual(enc('code39', '日').svg, enc('code39', '?').svg, 'non-ASCII becomes ?');
});

// ------------------------------------------------------------------- Code 93
var C93_REF = {
  'TEST93': '1010111101101001101100100101101011001101001101000010101010000101011101101001000101010111101',
  'A1-B2': '1010111101101010001010010001001011101101001001010001001110101101000010101010111101'
};
check('Code 93 known symbols', function () {
  Object.keys(C93_REF).forEach(function (t) { assert.strictEqual(linearBits(enc('code93', t)), C93_REF[t], t); });
});
check('Code 93 check characters C and K', function () {
  var w = runs(linearBits(enc('code93', 'TEST93')));
  // T=29 E=14 S=28 T=29 9 3: C = (3·1+9·2+29·3+28·4+14·5+29·6) mod 47 = 41 '+',
  // K = (41·1+3·2+9·3+29·4+28·5+14·6+29·7) mod 47 = 6 '6'.
  assert.strictEqual(w.length, (1 + 6 + 2 + 1) * 6 + 1);
  assert.strictEqual(w.slice(0, 6).join(''), '111141', 'start');
  assert.strictEqual(w.slice(42, 48).join(''), '113121', 'C = +');
  assert.strictEqual(w.slice(48, 54).join(''), '121311', 'K = 6');
  assert.strictEqual(w.slice(54).join(''), '1111411', 'stop + termination bar');
  // full ASCII: lower case takes a shift character
  assert.strictEqual(enc('code93', 'a').w, enc('code93', 'AA').w);
  assert.strictEqual(enc('code93', '$').w, enc('code93', 'A').w, '$ is a native character');
});

// ------------------------------------------------------------------------ QR
check('QR matches the shared encoder at level M with a 4-module quiet zone', function () {
  ['Hello', 'HELLO WORLD', '0123456789', 'Ünïcödé ✓ 日本 🙂'].forEach(function (t) {
    var ref = QRC.encode(t, 'M'), mine = rows(enc('qr', t), 4);
    assert.strictEqual(mine.length, ref.size);
    assert.deepStrictEqual(mine, ref.modules.map(function (r) { return r.map(function (b) { return b ? 1 : 0; }).join(''); }), t);
  });
});
check('QR cuts text to the longest prefix that fits version 40-M', function () {
  var long = new Array(3001).join('a'), o = enc('qr', long);
  assert.strictEqual(o.w, 177 + 8);
  assert.strictEqual(o.svg, enc('qr', long.slice(0, 2331)).svg);
  var digits = new Array(7001).join('7');
  assert.strictEqual(enc('qr', digits).svg, enc('qr', digits.slice(0, 5596)).svg);
});
check('QR without the encoder shows a note', function () {
  var ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'cl-core.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'cl-barcode.js'), 'utf8'), ctx);
  var o = vm.runInContext('CipherLab.get("qr").encode("Hello")', ctx);
  assert.ok(/QR encoder not loaded/.test(o.svg) && o.w > 0 && o.h > 0);
});

// --------------------------------------------------------------- Data Matrix
var DM_REF = {
  'Hello': ['101010101010', '101101101011', '110001101000', '111011011001', '111100010000', '111101111111',
    '100110000010', '110011110111', '111100000110', '101011100101', '110101101010', '111111111111'],
  '123456': ['1010101010', '1100101101', '1100000100', '1100011101', '1100001000', '1000001111', '1110110000',
    '1111011001', '1001110100', '1111111111'],
  'A': ['1010101010', '1101100011', '1000110100', '1001101011', '1001010000', '1001001011', '1101001100',
    '1100111101', '1100001000', '1111111111']
};
check('Data Matrix known symbols', function () {
  Object.keys(DM_REF).forEach(function (t) { assert.deepStrictEqual(rows(enc('data-matrix', t), 2), DM_REF[t], t); });
});
check('Data Matrix symbol sizes and data regions', function () {
  function size(t) { return rows(enc('data-matrix', t), 2).length; }
  assert.strictEqual(size('ABC'), 10, '3 codewords');
  assert.strictEqual(size('ABCD'), 12, '4 codewords');
  assert.strictEqual(size('123456'), 10, 'digit pairs share a codeword');
  assert.strictEqual(size('é'), 12, 'é is two UTF-8 bytes, each Upper Shift + value: 4 codewords');
  [[62, 32, 2], [63, 36, 2], [280, 64, 4], [1558, 144, 6]].forEach(function (p) {
    var r = rows(enc('data-matrix', new Array(p[0] + 1).join('x')), 2), n = p[1], reg = p[2], step = n / reg;
    assert.strictEqual(r.length, n, p[0] + ' codewords → ' + n);
    for (var k = 0; k < reg; k++) {
      var top = k * step, bottom = top + step - 1, left = k * step, right = left + step - 1;
      assert.ok(/^1+$/.test(r[bottom]), 'solid bottom edge of region row ' + k);
      assert.strictEqual(r[top], new Array(n / 2 + 1).join('10'), 'clock track on top of region row ' + k);
      var lcol = '', rcol = '';
      for (var y = 0; y < n; y++) { lcol += r[y][left]; rcol += r[y][right]; }
      assert.ok(/^1+$/.test(lcol), 'solid left edge of region column ' + k);
      assert.strictEqual(rcol, new Array(n / 2 + 1).join('01'), 'clock track on the right of region column ' + k);
    }
  });
  var long = new Array(2001).join('x');
  assert.strictEqual(enc('data-matrix', long).svg, enc('data-matrix', long.slice(0, 1558)).svg, 'cut to 1,558 codewords');
});

// -------------------------------------------------------------------- PDF417
// "HELLO WORLD" in Text Compaction (Alpha): H E L L O ␣ W O R L D + pad 29
// → 214 341 446 674 521 119; with the length descriptor that is 7 data
// codewords → EC level 2 (8 codewords): 15 codewords in 1 column × 15 rows.
// Reed–Solomon over GF(929) (generator ∏(x − 3^i), i = 1..8) gives the rest.
var PDF_HELLO = [7, 214, 341, 446, 674, 521, 119, 123, 83, 128, 700, 422, 466, 42, 614];
// Bar-space patterns of those values (and the row indicators) as drawn by an
// independent encoder, by cluster.
var PDF_REF = {
  0: { 0: '31111136', 4: '41111243', 7: '31111334', 30: '21114152', 34: '51116111', 60: '11123135', 64: '21123242', 90: '11132324',
    94: '11133134', 119: '21142331', 120: '11142422', 124: '11151116', 128: '21151223', 446: '32221124', 466: '23131223' },
  3: { 4: '61111232', 8: '41111414', 34: '31113323', 38: '21113513', 42: '31114133', 64: '11116232', 68: '61121132',
    94: '31123223', 98: '21123413', 123: '61131131', 124: '41131214', 128: '41131412', 214: '52111223', 674: '34112312', 700: '43212212' },
  6: { 0: '21111155', 8: '11111444', 30: '51113411', 38: '41115122', 60: '11122154', 68: '51123113', 83: '31126121',
    90: '21131252', 98: '61132211', 120: '41144111', 128: '11161241', 341: '62213111', 422: '21331133', 521: '31411232', 614: '11442221' }
};
function pdfRows(t) { return rows(enc('pdf417', t), 2, 3).map(runs); }
check('PDF417 known symbol (HELLO WORLD)', function () {
  var r = pdfRows('HELLO WORLD'), R = r.length, C = 1, ecl = 2;
  assert.strictEqual(R, 15);
  r.forEach(function (w, y) {
    var cl = (y % 3) * 3, base = 30 * Math.floor(y / 3);
    var left = base + [Math.floor((R - 1) / 3), ecl * 3 + (R - 1) % 3, C - 1][y % 3];
    var right = base + [C - 1, Math.floor((R - 1) / 3), ecl * 3 + (R - 1) % 3][y % 3];
    assert.strictEqual(w.slice(0, 8).join(''), '81111113', 'start');
    assert.strictEqual(w.slice(8, 16).join(''), PDF_REF[cl][left], 'left row indicator ' + y);
    assert.strictEqual(w.slice(16, 24).join(''), PDF_REF[cl][PDF_HELLO[y]], 'codeword ' + PDF_HELLO[y] + ' in row ' + y);
    assert.strictEqual(w.slice(24, 32).join(''), PDF_REF[cl][right], 'right row indicator ' + y);
    assert.strictEqual(w.slice(32).join(''), '711311121', 'stop');
  });
});
check('PDF417 structure of a large mixed symbol', function () {
  var t = '', i;
  for (i = 0; i < 40; i++) t += 'Grüße aus 日本! Row ' + i + ': 12.50 $ (ok) ';
  var r = pdfRows(t), cols = (r[0].length - 17) / 8 - 2;
  assert.ok(r.length >= 3 && r.length <= 90 && cols >= 1 && cols <= 30);
  assert.ok(r.length * cols <= 928);
  r.forEach(function (w, y) {
    assert.strictEqual(w.length, 8 * (cols + 2) + 17);
    for (var j = 0; j < cols + 2; j++) {
      var x = w.slice(8 + 8 * j, 16 + 8 * j), sum = x.reduce(function (a, b) { return a + b; }, 0);
      assert.strictEqual(sum, 17, 'codewords are 17 modules');
      assert.ok(x.every(function (v) { return v <= 6; }), 'elements at most 6 modules');
      assert.strictEqual(((x[0] - x[2] + x[4] - x[6]) % 9 + 9) % 9, (y % 3) * 3, 'row ' + y + ' uses cluster ' + (y % 3) * 3);
    }
  });
});
check('PDF417 cuts text to what fits 928 codewords', function () {
  var long = new Array(3001).join('ab'), o = enc('pdf417', long);
  var r = pdfRows(long), cols = (r[0].length - 17) / 8 - 2;
  assert.strictEqual(r.length * cols, 928, 'full symbol');
  assert.ok(o.svg.length > 1000);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
