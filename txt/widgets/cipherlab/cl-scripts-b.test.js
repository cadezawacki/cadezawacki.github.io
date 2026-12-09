/* Cipher Lab — known-answer tests for cl-scripts-b.js (Klingon pIqaD,
 * Kryptonian, Interlac, Tengwar, Cirth, Alienese AL1, Circular Gallifreyan).
 * Run: node txt/widgets/cipherlab/cl-scripts-b.test.js */
'use strict';
var path = require('path');
var assert = require('assert');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-scripts-b.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
function toks(id, text) { return CL.get(id).encode(text).tokens; }

// ------------------------------------------------------------------ Klingon
check('klingon: digraphs, q/Q and apostrophes', function () {
  assert.deepStrictEqual(toks('klingon', "Qapla'"), ['Q', 'a', 'p', 'l', 'a', "'"]);
  assert.deepStrictEqual(toks('klingon', 'tlhIngan Hol'), ['tlh', 'I', 'ng', 'a', 'n', ' ', 'H', 'o', 'l']);
  assert.deepStrictEqual(toks('klingon', 'qaghwI’'), ['q', 'a', 'gh', 'w', 'I', "'"]);
  assert.deepStrictEqual(toks('klingon', 'TLH CH NG GH'), ['tlh', ' ', 'ch', ' ', 'ng', ' ', 'gh']);
});
check('klingon: English respelled, missing letters pass through', function () {
  assert.deepStrictEqual(toks('klingon', 'Hello World'), ['H', 'e', 'l', 'l', 'o', ' ', 'w', 'o', 'r', 'l', 'D']);
  assert.deepStrictEqual(toks('klingon', 'chech 1.5, xz!'), ['ch', 'e', 'ch', ' ', '1', '.', '5', ',', ' ', 'x', 'z', '!']);
  assert.deepStrictEqual(toks('klingon', 'Cafe'), ['C', 'a', 'f', 'e']);
});
check('klingon: whitespace like glyphTokens', function () {
  assert.deepStrictEqual(toks('klingon', '  a \n b  '), ['a', ' ', '\n', 'b']);
  assert.deepStrictEqual(toks('klingon', ''), []);
});
check('klingon: exact round trips', function () {
  var k = CL.get('klingon');
  assert.strictEqual(k.decode(['Q', 'a', 'p', 'l', 'a', "'"]), "Qapla'");
  assert.strictEqual(k.decode(k.encode('Hello World').tokens), 'Hello worlD');
  assert.strictEqual(k.norm('Hello World'), 'Hello worlD');
  assert.strictEqual(k.decode(k.encode("tlhIngan maH! Qapla'").tokens), "tlhIngan maH! Qapla'");
  assert.strictEqual(k.decode(k.encode('nuqneH, Daq').tokens), 'nuqneH, Daq');
  assert.strictEqual(k.decode("Qapla'"), "Qapla'");
});
check('klingon: every token it emits has a pIqaD glyph or is passed-through text', function () {
  var set = CL.glyphs('piqad');
  toks('klingon', "abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 .,'").forEach(function (t) {
    if (t === ' ' || /^[cfgkxzCFGKXZ]$/.test(t)) return;
    assert.ok(set.has(t), 'no glyph for ' + t);
  });
});

// ------------------------------------------------------- letter-for-letter
check('kryptonian: letters and digits', function () {
  assert.deepStrictEqual(toks('kryptonian', 'Up 2!'), ['U', 'P', ' ', '2', '!']);
  assert.strictEqual(CL.get('kryptonian').norm('Hello,  World'), 'HELLO, WORLD');
  var k = CL.get('kryptonian');
  assert.strictEqual(k.decode(k.encode('Kal-El 1938').tokens), 'KAL-EL 1938');
});
check('interlac: letters and digits', function () {
  assert.deepStrictEqual(toks('interlac', 'Legion 30'), ['L', 'E', 'G', 'I', 'O', 'N', ' ', '3', '0']);
  var d = CL.get('interlac');
  assert.strictEqual(d.decode(d.encode('long live\nthe legion').tokens), 'LONG LIVE\nTHE LEGION');
});
check('tengwar: letters only, digits pass through', function () {
  assert.deepStrictEqual(toks('tengwar', 'Frodo 9'), ['F', 'R', 'O', 'D', 'O', ' ', '9']);
  var t = CL.get('tengwar');
  assert.strictEqual(t.decode(t.encode('Not all who wander are lost.').tokens), 'NOT ALL WHO WANDER ARE LOST.');
});
check('cirth: letters only', function () {
  assert.deepStrictEqual(toks('cirth', 'Balin'), ['B', 'A', 'L', 'I', 'N']);
  var c = CL.get('cirth');
  assert.strictEqual(c.decode(c.encode('son of Fundin, 2941').tokens), 'SON OF FUNDIN, 2941');
});
check('alienese: letters only', function () {
  assert.deepStrictEqual(toks('alienese', 'Fry 3000'), ['F', 'R', 'Y', ' ', '3', '0', '0', '0']);
  var a = CL.get('alienese');
  assert.strictEqual(a.decode(a.encode('Good news, everyone!').tokens), 'GOOD NEWS, EVERYONE!');
});

// --------------------------------------------------------------- glyph sets
var SETS = { piqad: 38, kryptonian: 36, interlac: 36, tengwar: 26, cirth: 26, alienese: 26 };
Object.keys(SETS).forEach(function (id) {
  check('glyph set ' + id + ': size and distinct drawings', function () {
    var set = CL.glyphs(id), seen = {};
    assert.strictEqual(set.keys.length, SETS[id]);
    set.keys.forEach(function (k) {
      var m = set.svg(k);
      assert.ok(m && !seen[m], id + ' glyph ' + k + ' is empty or repeats ' + seen[m]);
      seen[m] = k;
    });
  });
});

// --------------------------------------------------------------- Gallifreyan
function shape(text) {
  var s = CL.get('gallifreyan').encode(text).svg;
  function n(re) { return (s.match(re) || []).length; }
  return {
    circles: n(/<circle(?![^>]*fill="currentColor")[^>]*>/g), // stroked circles
    dots: n(/fill="currentColor"/g),
    lines: n(/<path d="M[^"A]*"\/>/g), // straight strokes
    arcs: n(/<path d="[^"]*A/g), // broken word circles and cut consonants
    words: n(/<g transform/g)
  };
}
function same(text, want) { assert.deepStrictEqual(shape(text), want, text); }
check('gallifreyan: consonant shapes', function () {
  same('B', { circles: 0, dots: 0, lines: 0, arcs: 2, words: 1 }); // cut circle, broken word line
  same('J', { circles: 2, dots: 0, lines: 0, arcs: 0, words: 1 }); // circle inside, line whole
  same('T', { circles: 0, dots: 0, lines: 0, arcs: 2, words: 1 }); // half circle on the line
  same('TH', { circles: 2, dots: 0, lines: 0, arcs: 0, words: 1 }); // full circle on the line
});
check('gallifreyan: dots and lines', function () {
  same('D', { circles: 0, dots: 3, lines: 0, arcs: 2, words: 1 });
  same('CH', { circles: 0, dots: 2, lines: 0, arcs: 2, words: 1 });
  same('ND', { circles: 0, dots: 4, lines: 0, arcs: 2, words: 1 });
  same('PH', { circles: 2, dots: 1, lines: 0, arcs: 0, words: 1 });
  same('C', { circles: 2, dots: 4, lines: 0, arcs: 0, words: 1 });
  same('SH', { circles: 0, dots: 2, lines: 0, arcs: 2, words: 1 });
  same('Q', { circles: 2, dots: 4, lines: 0, arcs: 0, words: 1 });
  same('G', { circles: 0, dots: 0, lines: 1, arcs: 2, words: 1 });
  same('F', { circles: 0, dots: 0, lines: 3, arcs: 2, words: 1 });
  same('LD', { circles: 0, dots: 0, lines: 4, arcs: 2, words: 1 });
});
check('gallifreyan: vowels alone and attached', function () {
  same('A', { circles: 2, dots: 0, lines: 0, arcs: 0, words: 1 }); // outside the line
  same('O', { circles: 2, dots: 0, lines: 0, arcs: 0, words: 1 }); // inside
  same('E', { circles: 1, dots: 0, lines: 0, arcs: 1, words: 1 }); // on the line, which breaks
  same('I', { circles: 1, dots: 0, lines: 1, arcs: 1, words: 1 });
  same('U', { circles: 1, dots: 0, lines: 1, arcs: 1, words: 1 });
  same('BOW', { circles: 1, dots: 0, lines: 2, arcs: 3, words: 1 }); // the guide's worked example
  same('KI', { circles: 3, dots: 2, lines: 1, arcs: 0, words: 1 }); // i attached to k
  same('NI', { circles: 2, dots: 0, lines: 2, arcs: 1, words: 1 }); // n's line is on i's axis: i stands alone
  same('NO', { circles: 3, dots: 0, lines: 1, arcs: 0, words: 1 });
});
check('gallifreyan: double letters are double circles', function () {
  same('LL', { circles: 3, dots: 3, lines: 0, arcs: 0, words: 1 });
  same('COL', { circles: 4, dots: 7, lines: 0, arcs: 0, words: 1 });
  same('COOL', { circles: 5, dots: 7, lines: 0, arcs: 0, words: 1 });
});
check('gallifreyan: numbers, words, punctuation', function () {
  // 1963: four rings; 9 and 6 each add a small circle; 1+4+1+3 lines; solid center.
  same('1963', { circles: 6, dots: 1, lines: 9, arcs: 0, words: 1 });
  same('Hello World', { circles: 5, dots: 6, lines: 8, arcs: 6, words: 2 });
  var g = CL.get('gallifreyan');
  assert.strictEqual(g.encode('Hello, World!').svg, g.encode('hello world').svg);
  assert.ok(g.encode('a\nb').h > g.encode('a b').h, 'newline starts a new row');
});
check('gallifreyan: picture contract', function () {
  var g = CL.get('gallifreyan');
  assert.ok(g.oneWay && !g.decode);
  ['', '🙂 日本', '...', 'Doctor Who'].forEach(function (t) {
    var o = g.encode(t);
    assert.ok(/^<svg[\s>]/.test(o.svg) && o.w > 0 && o.h > 0, JSON.stringify(t));
    assert.ok(/stroke="currentColor"/.test(o.svg) && /fill="none"/.test(o.svg));
  });
  assert.strictEqual(g.encode('Doctor Who').svg, g.encode('Doctor Who').svg);
});

// -------------------------------------------------------------------- speed
check('speed: 2,000 characters well under 50 ms each', function () {
  var text = '';
  while (text.length < 2000) text += "The Doctor and Qapla' went to Moria in 1963, tlhIngan maH. ";
  text = text.slice(0, 2000);
  ['klingon', 'kryptonian', 'interlac', 'tengwar', 'cirth', 'alienese', 'gallifreyan'].forEach(function (id) {
    CL.get(id).encode(text);
    var t0 = Date.now();
    CL.get(id).encode(text);
    var ms = Date.now() - t0;
    assert.ok(ms < 50, id + ' took ' + ms + 'ms');
  });
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
