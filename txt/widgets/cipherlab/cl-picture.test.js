/* Cipher Lab — known-answer tests for the pictorial family (cl-picture.js).
 * Token vectors are worked out by hand from each cipher's key; the drawing
 * checks restate the published tables (pigpen key, the semaphore chart, the
 * ICS flag colors, Elgar's notebook key) independently of the family file.
 * Run: node txt/widgets/cipherlab/cl-picture.test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-picture.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function eq(label, got, want) {
  var g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { passed++; return; }
  failed++;
  console.error('FAIL ' + label + '\n  want ' + w + '\n  got  ' + g);
}
function ok(label, cond) { eq(label, !!cond, true); }
function toks(id, text) { return CL.get(id).encode(text).tokens; }
function enc(id, text, want) { eq(id + ' encode ' + JSON.stringify(text), toks(id, text), want); }
function dec(id, tokens, want) { eq(id + ' decode ' + JSON.stringify(tokens), CL.get(id).decode(tokens), want); }
function both(id, text, tokens, back) { enc(id, text, tokens); dec(id, tokens, back); }
function svg(set, k) { return CL.glyphs(set).svg(k); }
function fills(m) {
  var out = [], re = /fill="(#[0-9a-f]{6})"/g, x;
  while ((x = re.exec(m))) if (out.indexOf(x[1]) < 0) out.push(x[1]);
  return out.sort();
}
function n(v) { return String(Math.round(v * 100) / 100); }

// ------------------------------------------------------------------- pigpen
// Wikipedia "Pigpen cipher" example: X MARKS THE SPOT.
both('pigpen', 'X marks the spot', ['X', ' ', 'M', 'A', 'R', 'K', 'S', ' ', 'T', 'H', 'E', ' ', 'S', 'P', 'O', 'T'], 'X MARKS THE SPOT');
both('pigpen', 'Room 101!', ['R', 'O', 'O', 'M', ' ', '1', '0', '1', '!'], 'ROOM 101!');
dec('pigpen', ['a', 'b', ' ', ' ', 'c', ' '], 'AB C');
dec('pigpen', 'abc', 'ABC');
// Cells: A is the top-left cell (walls right and bottom), E the closed center,
// N the same with a dot; S, T, U, V the top, left, right, bottom of the X.
eq('pigpen A', svg('pigpen', 'A'), '<path d="M19 5L19 19L5 19"/>');
eq('pigpen C', svg('pigpen', 'C'), '<path d="M19 19L5 19L5 5"/>');
eq('pigpen G', svg('pigpen', 'G'), '<path d="M5 5L19 5L19 19"/>');
eq('pigpen E', svg('pigpen', 'E'), '<path d="M5 5L19 5L19 19L5 19Z"/>');
eq('pigpen N', svg('pigpen', 'N'), '<path d="M5 5L19 5L19 19L5 19Z"/><circle cx="12" cy="12" r="0.7" fill="currentColor"/>');
eq('pigpen S', svg('pigpen', 'S'), '<path d="M5 6L12 18L19 6"/>');
eq('pigpen T', svg('pigpen', 'T'), '<path d="M6 5L18 12L6 19"/>');
eq('pigpen U', svg('pigpen', 'U'), '<path d="M18 5L6 12L18 19"/>');
eq('pigpen V', svg('pigpen', 'V'), '<path d="M5 18L12 6L19 18"/>');
eq('pigpen X', svg('pigpen', 'X'), '<path d="M6 5L18 12L6 19"/><circle cx="10.2" cy="12" r="0.7" fill="currentColor"/>');
ok('pigpen J..R dotted, A..I not', 'ABCDEFGHI'.split('').every(function (k) { return svg('pigpen', k).indexOf('circle') < 0; }) &&
  'JKLMNOPQRWXYZ'.split('').every(function (k) { return svg('pigpen', k).indexOf('circle') > 0; }));
eq('pigpen J = A + dot', svg('pigpen', 'J').split('<circle')[0], svg('pigpen', 'A'));

// ---------------------------------------------------------------- semaphore
// The Wikipedia "Flag semaphore" chart, read as clock positions seen facing
// the signaler: [flag held by the arm on the viewer's left, viewer's right].
var CLOCK = { '6': 0, '7:30': 1, '9': 2, '10:30': 3, '12': 4, '1:30': 5, '3': 6, '4:30': 7 };
var CHART = {
  A: ['7:30', '6'], B: ['9', '6'], C: ['10:30', '6'], D: ['12', '6'], E: ['6', '1:30'], F: ['6', '3'], G: ['6', '4:30'],
  H: ['9', '7:30'], I: ['10:30', '7:30'], J: ['12', '3'], K: ['7:30', '12'], L: ['7:30', '1:30'], M: ['7:30', '3'],
  N: ['7:30', '4:30'], O: ['9', '10:30'], P: ['9', '12'], Q: ['9', '1:30'], R: ['9', '3'], S: ['9', '4:30'],
  T: ['10:30', '12'], U: ['10:30', '1:30'], V: ['12', '4:30'], W: ['1:30', '3'], X: ['1:30', '4:30'], Y: ['10:30', '3'],
  Z: ['4:30', '3'], num: ['12', '1:30']
};
Object.keys(CHART).forEach(function (k) {
  var m = svg('semaphore', k);
  CHART[k].forEach(function (clock, i) {
    var side = i ? 1 : -1, a = CLOCK[clock] * Math.PI / 4, sx = 26 + side * 3.6, sy = 22.5;
    var want = 'M' + n(sx) + ' ' + n(sy) + 'L' + n(sx - Math.sin(a) * 6.5) + ' ' + n(sy + Math.cos(a) * 6.5);
    ok('semaphore ' + k + ' arm at ' + clock + ' (' + want + ')', m.indexOf(want) >= 0);
  });
});
ok('semaphore flags are red over yellow', fills(svg('semaphore', 'A')).indexOf('#e03a2f') >= 0 && fills(svg('semaphore', 'A')).indexOf('#f6c312') >= 0);
eq('semaphore numerals label', CL.glyphs('semaphore').label('num'), '#');
// Numbers: the numerals sign, then A–I for 1–9 and K for 0; J returns to letters.
both('semaphore', 'AB 12 x3y', ['A', 'B', ' ', 'num', 'A', 'B', ' ', 'X', 'num', 'C', 'J', 'Y'], 'AB 12 X3Y');
both('semaphore', 'Route 66', ['R', 'O', 'U', 'T', 'E', ' ', 'num', 'F', 'F'], 'ROUTE 66');
both('semaphore', '1907', ['num', 'A', 'I', 'K', 'G'], '1907');
both('semaphore', 'pi 3.14', ['P', 'I', ' ', 'num', 'C', '.', 'A', 'D'], 'PI 3.14');
both('semaphore', '#1 j', ['#', 'num', 'A', ' ', 'J'], '#1 J');
dec('semaphore', ['num', 'A', 'J', 'A'], '1A');
dec('semaphore', ['num', 'a', 'b', ' ', ' ', 'c'], '12 C');
dec('semaphore', ['NUM', 'Z'], 'Z');
dec('semaphore', 'hello', 'HELLO');

// ----------------------------------------------------------- maritime flags
both('maritime-flags', 'SOS 911', ['S', 'O', 'S', ' ', '9', '1', '1'], 'SOS 911');
both('maritime-flags', 'Hi, 2 U!', ['H', 'I', ',', ' ', '2', ' ', 'U', '!'], 'HI, 2 U!');
dec('maritime-flags', ['q', 'x', '7'], 'QX7');
// Colors of each flag and pennant (International Code of Signals).
var R = '#d7262b', B = '#1f4fa3', Y = '#f7c600', K = '#1c1c1c', W = '#ffffff';
var ICS = {
  A: [W, B], B: [R], C: [B, W, R], D: [Y, B], E: [B, R], F: [W, R], G: [Y, B], H: [W, R], I: [Y, K], J: [B, W],
  K: [Y, B], L: [Y, K], M: [B, W], N: [B, W], O: [R, Y], P: [B, W], Q: [Y], R: [R, Y], S: [W, B], T: [R, W, B],
  U: [R, W], V: [W, R], W: [B, W, R], X: [W, B], Y: [Y, R], Z: [Y, B, R, K],
  1: [W, R], 2: [B, W], 3: [R, W, B], 4: [R, W], 5: [Y, B], 6: [K, W], 7: [Y, R], 8: [W, R], 9: [W, K, R, Y], 0: [Y, R]
};
Object.keys(ICS).forEach(function (k) { eq('ICS colors ' + k, fills(svg('maritime-flags', k)), ICS[k].slice().sort()); });
// Stripe order, hoist (or top) first.
function order(m) { var out = [], re = /fill="(#[0-9a-f]{6})"/g, x; while ((x = re.exec(m))) out.push(x[1]); return out; }
eq('ICS C stripes', order(svg('maritime-flags', 'C')), [B, W, R, W, B]);
eq('ICS T stripes', order(svg('maritime-flags', 'T')), [R, W, B]);
eq('ICS Z triangles (top, fly, bottom, hoist)', order(svg('maritime-flags', 'Z')), [Y, B, R, K]);
eq('ICS pennant 3', order(svg('maritime-flags', '3')), [R, W, B]);
eq('ICS pennant 9 quarters', order(svg('maritime-flags', '9')), [W, K, R, Y]);
ok('ICS pennants taper', svg('maritime-flags', '5').indexOf('M2 3L30 7.6L30 16.4L2 21Z') >= 0);
ok('ICS A and B are swallowtailed', svg('maritime-flags', 'A').indexOf('L21.76 12L') >= 0 && svg('maritime-flags', 'B').indexOf('L21.76 12L') >= 0);

// -------------------------------------------------------------------- color
both('color', 'Abc 09', ['A', 'B', 'C', ' ', '0', '9'], 'ABC 09');
eq('color A swatch', svg('color', 'A'), '<rect x="2" y="2" width="16" height="16" rx="3" fill="#f44f5d" stroke="#808080" stroke-width="0.6"/>');
eq('color 0 swatch', fills(svg('color', '0')), ['#161616']);
eq('color 9 swatch', fills(svg('color', '9')), ['#f5f5f5']);
// Every swatch must stand apart: minimum OKLab distance between any two.
function oklab(hex) {
  var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
  var m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
  var s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
var sw = CL.glyphs('color').keys.map(function (k) { return { k: k, lab: oklab(fills(svg('color', k))[0]) }; }), minD = 9, pair = '';
sw.forEach(function (a, i) { sw.slice(i + 1).forEach(function (b) { var d = Math.hypot(a.lab[0] - b.lab[0], a.lab[1] - b.lab[1], a.lab[2] - b.lab[2]); if (d < minD) { minD = d; pair = a.k + b.k; } }); });
ok('color swatches ≥ 0.08 apart in OKLab (closest ' + pair + ' ' + minD.toFixed(3) + ')', minD >= 0.08);
ok('color letters run around the hue wheel', (function () {
  var h = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (k) { var l = oklab(fills(svg('color', k))[0]); return Math.atan2(l[2], l[1]) * 180 / Math.PI; });
  var turn = 0;
  for (var i = 1; i < h.length; i++) { var d = h[i] - h[i - 1]; while (d < 0) d += 360; if (d > 40) return false; turn += d; }
  return turn > 300 && turn < 360;
})());

// -------------------------------------------------------------- dancing men
// The story's first message, AM HERE ABE SLANEY: flags end the words.
both('dancing-men', 'Am here Abe Slaney', ['A', 'M~', 'H', 'E', 'R', 'E~', 'A', 'B', 'E~', 'S', 'L', 'A', 'N', 'E', 'Y~'], 'AM HERE ABE SLANEY');
both('dancing-men', 'Hello, World!', ['H', 'E', 'L', 'L', 'O~', ',', ' ', 'W', 'O', 'R', 'L', 'D~', '!'], 'HELLO, WORLD!');
both('dancing-men', 'I am 42', ['I~', 'A', 'M~', ' ', '4', '2'], 'I AM 42');
both('dancing-men', 'a \nb', ['A~', ' ', '\n', 'B~'], 'A \nB');
both('dancing-men', "it's on", ['I', 'T', "'", 'S~', 'O', 'N~'], "IT'S ON");
dec('dancing-men', ['A', 'M', ' ', 'h', 'i'], 'AM HI');
dec('dancing-men', ['e~', 'x~'], 'E X');
dec('dancing-men', ['E~', ' ', ' ', 'X'], 'E X');
ok('dancing-men flag variants draw', CL.glyphs('dancing-men').has('Q~') && svg('dancing-men', 'Q~').length > svg('dancing-men', 'Q').length);
eq('dancing-men flag is not on the keyboard', CL.glyphs('dancing-men').keys.length, 26);
ok('dancing-men poses all differ', (function () { var seen = {}; return CL.glyphs('dancing-men').keys.every(function (k) { var s = svg('dancing-men', k); if (seen[s]) return false; seen[s] = 1; return true; }); })());

// ---------------------------------------------------------- birds on a wire
both('birds-wire', 'Hi 5', ['H', 'I', ' ', '5'], 'HI 5');
dec('birds-wire', ['b', 'y', 'e'], 'BYE');
ok('birds all differ', (function () { var seen = {}; return CL.glyphs('birds-wire').keys.every(function (k) { var s = svg('birds-wire', k); if (seen[s]) return false; seen[s] = 1; return true; }); })());
ok('birds share one wire', CL.glyphs('birds-wire').keys.every(function (k) { return svg('birds-wire', k).indexOf('<path d="M0 20.6H24"') === 0; }));
// A–L face right (beak tip near x 21.8); M–X are their mirror images.
ok('birds A faces right', svg('birds-wire', 'A').indexOf('21.8 ') > 0);
ok('birds M faces left', svg('birds-wire', 'M').indexOf('M2.2 ') > 0 || svg('birds-wire', 'M').indexOf('L2.2 ') > 0);
ok('birds Y, Z fly (no legs)', svg('birds-wire', 'Y').indexOf('stroke-width="0.8"') < 0 && svg('birds-wire', 'A').indexOf('stroke-width="0.8"') > 0);

// ---------------------------------------------------------------- dorabella
eq('dorabella keys', CL.glyphs('dorabella').keys.join(''), 'ABCDEFGHIKLMNOPQRSTUWXYZ');
eq('dorabella I/J label', CL.glyphs('dorabella').label('I'), 'I/J');
both('dorabella', 'Jove and Venus', ['I', 'O', 'U', 'E', ' ', 'A', 'N', 'D', ' ', 'U', 'E', 'N', 'U', 'S'], 'IOUE AND UENUS');
dec('dorabella', ['j', 'v', 'w'], 'IUW');
// A is a single arc opening right ("c"); G opens downward ("∩"); C, I, P, W, Z have three arcs.
eq('dorabella A', svg('dorabella', 'A'), '<path d="M13.65 8.7A3.3 3.3 0 0 0 13.65 15.3"/>');
eq('dorabella G', svg('dorabella', 'G'), '<path d="M15.3 13.65A3.3 3.3 0 0 0 8.7 13.65"/>');
eq('dorabella N', svg('dorabella', 'N'), '<path d="M10.35 15.3A3.3 3.3 0 0 0 10.35 8.7"/>');
eq('dorabella T', svg('dorabella', 'T'), '<path d="M8.7 10.35A3.3 3.3 0 0 0 15.3 10.35"/>');
'ABCDEFGHIKLMNOPQRSTUWXYZ'.split('').forEach(function (k, i) {
  eq('dorabella ' + k + ' arcs', (svg('dorabella', k).match(/A3\.3/g) || []).length, i % 3 + 1);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
