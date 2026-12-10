/* Cipher Lab — known-answer tests for the packing / hidden-text family
 * (cl-pack.js). Vectors come from the reference packages and tools named
 * beside each block. Run: node txt/widgets/cipherlab/cl-pack.test.js */
'use strict';
var path = require('path');
var zlib = require('zlib');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-pack.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0, pending = [];
function eq(label, got, want) {
  if (got === want) { passed++; return; }
  failed++;
  console.error('FAIL ' + label + '\n  want ' + JSON.stringify(want) + '\n  got  ' + JSON.stringify(got));
}
function enc(id, input, want) {
  var out = CL.get(id).encode(input);
  if (out && typeof out.then === 'function') pending.push(out.then(function (o) { eq(id + ' encode ' + JSON.stringify(input), o, want); }));
  else eq(id + ' encode ' + JSON.stringify(input), out, want);
}
function dec(id, input, want) {
  var out = CL.get(id).decode(input);
  if (out && typeof out.then === 'function') pending.push(out.then(function (o) { eq(id + ' decode ' + JSON.stringify(input), o, want); }));
  else eq(id + ' decode ' + JSON.stringify(input), out, want);
}
function both(id, plain, coded) { enc(id, plain, coded); dec(id, coded, plain); }

// Run-length: Wikipedia "Run-length encoding" example; digits are escaped.
both('rle', 'WWWWWWWWWWWWBWWWWWWWWWWWWBBBWWWWWWWWWWWWWWWWWWWWWWWWBWWWWWWWWWWWWWW', '12W1B12W3B24W1B14W');
both('rle', '1112', '3\\11\\2');
both('rle', 'a\\\\b', '1a2\\\\1b');
dec('rle', '3AB2C', 'AAABCC');

// Burrows–Wheeler: Burrows & Wheeler (1994) "abraca" → (caraab, I = 1);
// "banana" → nnbaaa at row 3.
both('bwt', 'abraca', '1:caraab');
both('bwt', 'banana', '3:nnbaaa');
both('bwt', 'abab', '0:bbaa');
dec('bwt', '  1 :caraab', 'abraca');

// LZW with a 256-entry initial dictionary: Rosetta Code "LZW compression".
both('lzw', 'TOBEORNOTTOBEORTOBEORNOT', '84 79 66 69 79 82 78 79 84 256 258 260 265 259 261 263');
dec('lzw', '[84, 79, 66, 69, 79, 82, 78, 79, 84, 256, 258, 260, 265, 259, 261, 263]', 'TOBEORNOTTOBEORTOBEORNOT');
both('lzw', 'aaaaaaa', '97 256 257 97');

// Huffman: ABRACADABRA lengths A1 B3 C3 D3 R3 (23 bits), canonical codes
// A=0 B=100 C=101 D=110 R=111. Wikipedia's "this is an example of a huffman
// tree" needs 135 bits.
enc('huffman', 'ABRACADABRA', '01001110101011001001110');
eq('huffman length (Wikipedia example)', CL.get('huffman').encode('this is an example of a huffman tree').length, 135);
enc('huffman', 'aaa', '000');

// LZ-String: compressToBase64 from npm lz-string 1.5.0.
var LZ = [
  ['A', 'IJA='],
  ['Hi', 'BISyA==='],
  ['Hello World', 'BIUwNmD2AEDqkCcwBMg='],
  ['Hello, World!', 'BIUwNmD2A0AEDqkBOYAmBCIA'],
  ['abc', 'IYIwxkA='],
  ['TOBEORNOTTOBEORTOBEORNOT', 'CoeQQgoiBKByLFJGSpwUA==='],
  ['Ünïcödé ✓ 日本 🙂', 'DsOw9wxgbwJglwAkMjkDCnpoGnMGF4NwQntA'],
  ['line one\nline two', 'DYSwdgpgBA9pBQpJQC4HcZA='],
  ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'IY18ZJA='],
  ['The quick brown fox jumps over the lazy dog', 'CoCwpgBAjgrglgYwNYQEYCcD2B3AdhAM0wA8IArGAWwAcBnCTANzHQgBdwIAbAQwC8AnhAAmmAOZA===']
];
LZ.forEach(function (v) { both('lz-string', v[0], v[1]); });
dec('lz-string', ' BIUwNmD2A0AE\nDqkBOYAmBCIA ', 'Hello, World!');

// Deflate / Gzip: node's zlib defaults (what CompressionStream uses here),
// Python zlib level 9 (raw, wbits -15) and `gzip -n -9`.
var Z = 'Meet me at the old bridge at midnight, bring 3 lanterns and the map.';
both('deflate', 'hello', 'y0jNyckHAA==');
enc('deflate', Z, zlib.deflateRawSync(Buffer.from(Z)).toString('base64'));
dec('deflate', '80jNycnXUQjPL8pJUVTwQOYBAA==', 'Hello, World! Hello, World!');
dec('deflate', ' y0jN\nyckHAA ', 'hello');
both('gzip', 'hello', 'H4sIAAAAAAAAA8tIzcnJBwCGphA2BQAAAA==');
dec('gzip', 'H4sIAAAAAAACAwvJSFUoLM1MzlZIKsovz1NIy69QyCrNLShWyC9LLVIoAUrnJFZVKqTkpwMAOaNPQSsAAAA=',
  'The quick brown fox jumps over the lazy dog');
dec('gzip', zlib.gzipSync(Buffer.from(Z), { level: 1 }).toString('base64'), Z);
dec('gzip', 'not base64 gzip!', '');

// qntm's encodings: npm base2048 3.0.0, base32768 5.0.1, base65536 5.0.0,
// fed the UTF-8 bytes of each string.
var UNI = 'Ünïcödé ✓ 日本 🙂';
var QNTM = {
  base2048: [
    ['A', 'ҵ'],
    ['Hi', 'ԋՈ'],
    ['Hello World', 'ԋϠɲණpஊಢࢷ'],
    ['Hello, World!', 'ԋϠɲණరϢఋԵړƶ'],
    ['abc', 'ٽȤ7'],
    ['TOBEORNOTTOBEORTOBEORNOT', 'յގणৰΘζՓࢡҸϘസખཉʯҐԖՃઐ'],
    [UNI, 'ౙจଜيѿඏळݧʡɁΗҴڽഫডॲʡࠓภt']
  ],
  base32768: [
    ['A', '䜿'],
    ['Hi', '䩴ʟ'],
    ['Hello World', '䩲腻㐤ᡖꈳ埳'],
    ['Hello, World!', '䩲腻㐥桥懛瀑溣'],
    ['abc', '圑㼿'],
    ['TOBEORNOTTOBEORTOBEORNOT', '傇盱偊䬤ꅂ瞝ᘊ疲傇盱偊䬤ꅇ'],
    [UNI, '蠮䇰鱌抛妆㓤栥䋓㚳䰩挳焢┤ꕦƅ']
  ],
  base65536: [
    ['A', 'ᕁ'],
    ['Hi', '鹈'],
    ['Hello World', '驈ꍬ啯𒁗ꍲᕤ'],
    ['Hello, World!', '驈ꍬ慯谠𓁯饬ᔡ'],
    ['abc', '靡ᕣ'],
    ['TOBEORNOTTOBEORTOBEORNOT', '葔穂蝏葎襔睏葅襒睏葅荒襏'],
    [UNI, '𢋃𤥮颯𣳃𤥤喩𢋢喓𡷦𦲥𣊜𧘠𡾟ᖂ']
  ]
};
Object.keys(QNTM).forEach(function (id) { QNTM[id].forEach(function (v) { both(id, v[0], v[1]); }); });
dec('base2048', ' ԋ\nՈ ', 'Hi');
dec('base65536', '"鹈"', 'Hi');

// Zero-width: "Hi" = 01001000 01101001, U+200B = 0, U+200C = 1, U+200D between.
var ZW = '​‌​​‌​​​‍​‌‌​‌​​‌';
both('zero-width', 'Hi', ZW);
dec('zero-width', 'look' + ZW.slice(0, 9) + ' here ' + ZW.slice(9) + '!', 'Hi');

// Tags block: U+E0000 + ASCII; everything else dropped.
both('tag-chars', 'Hi!', '󠁈󠁩󠀡');
enc('tag-chars', 'Café 🙂', '󠁃󠁡󠁦󠀠');
dec('tag-chars', 'x󠁈y󠁩', 'Hi');

// Emoji variation selectors: 'H' 0x48 → U+E0138, 'i' 0x69 → U+E0159,
// '\n' 0x0A → U+FE0A.
both('emoji-hide', 'Hi\n', '🙂\uFE0F󠄸󠅙︊');
// A chosen carrier: an emoji keeps its own U+FE0F, which decode skips; text
// works as a carrier too; stray selectors in it are dropped.
(function () {
  var d = CL.get('emoji-hide'), vs = '\uDB40\uDD38\uDB40\uDD59';
  eq('carrier heart', d.encode('Hi', { carrier: '❤️' }), '❤\uFE0F' + vs);
  eq('carrier word', d.encode('Hi', { carrier: ' ok ' }), 'ok\uFE0F' + vs);
  eq('carrier stray selectors', d.encode('Hi', { carrier: '\uFE0E🐱\uDB40\uDD00' }), '🐱\uFE0F' + vs);
  eq('carrier empty → default', d.encode('Hi', { carrier: '  ' }), '🙂\uFE0F' + vs);
  eq('carrier capped at 16', Array.from(d.encode('x', { carrier: 'abcdefghijklmnopqrstuvwxyz' })).length, 18);
  ['❤️', '🏳️‍🌈', '1️⃣', '👩🏽‍💻', 'ok', '⭐'].forEach(function (c) {
    var m = 'Meet at 9\u000F\n日本 🙂';
    eq('round trip via ' + c, d.decode('see: ' + d.encode(m, { carrier: c }) + ' ❤️ bye'), m);
  });
  // A byte 15 (U+000F) first in the message survives: it follows the carrier's U+FE0F.
  eq('leading U+000F', d.decode(d.encode('\u000Fx')), '\u000Fx');
})();
dec('emoji-hide', 'look 🙂󠄸󠅙 ok', 'Hi');

// Whitespace: "A" = 01000001; a line with trailing spaces trimmed still reads.
both('whitespace', 'Ai', ' \t     \t\n \t\t \t  \t');
dec('whitespace', ' \t     \t\n \t  \t', 'AH');

// DNA: A=00 C=01 G=10 T=11, "Hi" = 01 00 10 00 | 01 10 10 01.
both('dna', 'Hi', 'CAGACGGC');
dec('dna', 'caga cggc\n', 'Hi');
dec('dna', 'CAGACGGU', 'Hk');

Promise.all(pending).then(function () {
  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exitCode = 1;
});
