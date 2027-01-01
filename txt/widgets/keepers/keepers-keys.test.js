/* Headless checks for the Keepers built-in keyboard (the pure text edit and
 * the layouts; the keys themselves are checked in a browser).
 * Not loaded by the app. Run: node txt/widgets/keepers/keepers-keys.test.js */
'use strict';
var assert = require('assert');
var K = require('./keepers-keys.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

test('loads without a DOM and exposes the API', function () {
  assert.strictEqual(typeof K.mount, 'function');
  assert.strictEqual(typeof K.edit, 'function');
});

test('typing goes at the end when there is no selection', function () {
  assert.deepStrictEqual(K.edit('look', null, null, ' at', 0), { value: 'look at', caret: 7 });
  assert.deepStrictEqual(K.edit('', null, null, 'x', 0), { value: 'x', caret: 1 });
  assert.deepStrictEqual(K.edit(null, null, null, 'a', 0), { value: 'a', caret: 1 });
});

test('typing replaces the selection and lands the caret after it', function () {
  assert.deepStrictEqual(K.edit('take lamp', 5, 9, 'key', 0), { value: 'take key', caret: 8 });
  assert.deepStrictEqual(K.edit('go', 0, 0, 'x', 0), { value: 'xgo', caret: 1 });
});

test('delete takes one character, a selection, or a whole surrogate pair', function () {
  assert.deepStrictEqual(K.edit('look', 4, 4, null, 0), { value: 'loo', caret: 3 });
  assert.deepStrictEqual(K.edit('look', null, null, null, 0), { value: 'loo', caret: 3 });
  assert.deepStrictEqual(K.edit('look', 1, 3, null, 0), { value: 'lk', caret: 1 });
  assert.deepStrictEqual(K.edit('look', 0, 0, null, 0), { value: 'look', caret: 0 });
  assert.deepStrictEqual(K.edit('', null, null, null, 0), { value: '', caret: 0 });
  assert.deepStrictEqual(K.edit('hi 😀', null, null, null, 0), { value: 'hi ', caret: 3 });
});

test('out-of-range selections are clamped', function () {
  assert.deepStrictEqual(K.edit('abc', 9, 12, 'd', 0), { value: 'abcd', caret: 4 });
  assert.deepStrictEqual(K.edit('abc', 2, 1, 'x', 0), { value: 'abxc', caret: 3 });
});

test('maxlength holds', function () {
  assert.deepStrictEqual(K.edit('abcd', null, null, 'e', 4), { value: 'abcd', caret: 4 });
  assert.deepStrictEqual(K.edit('abcd', 0, 4, 'e', 4), { value: 'e', caret: 1 });
  assert.deepStrictEqual(K.edit('abc', null, null, 'd', -1), { value: 'abcd', caret: 4 });
});

test('the layouts: every letter once, the keys a command needs', function () {
  var letters = [].concat.apply([], K.LETTERS).filter(function (k) { return /^[a-z]$/.test(k); }).sort().join('');
  assert.strictEqual(letters, 'abcdefghijklmnopqrstuvwxyz');
  var nums = [].concat.apply([], K.NUMBERS);
  '0123456789'.split('').forEach(function (d) { assert.ok(nums.indexOf(d) >= 0, d); });
  [K.LETTERS, K.NUMBERS].forEach(function (L) {
    var flat = [].concat.apply([], L);
    ['space', 'bksp', 'enter', 'hide'].forEach(function (k) { assert.ok(flat.indexOf(k) >= 0, k); });
    assert.strictEqual(L.length, 4);
  });
  // what the story needs: a quote mark to speak, an apostrophe
  assert.ok([].concat.apply([], K.LETTERS).indexOf('"') >= 0);
  assert.ok([].concat.apply([], K.LETTERS).indexOf('\'') >= 0);
});

test('a tap between keys goes to the nearest one', function () {
  var rects = [{ k: 'q', l: 0, t: 0, r: 30, b: 40 }, { k: 'w', l: 36, t: 0, r: 66, b: 40 }, { k: 'a', l: 10, t: 46, r: 40, b: 86 }];
  assert.strictEqual(K.nearest(rects, 15, 20).k, 'q');
  assert.strictEqual(K.nearest(rects, 32, 20).k, 'q');
  assert.strictEqual(K.nearest(rects, 34.5, 20).k, 'w');
  assert.strictEqual(K.nearest(rects, 20, 44).k, 'a');
  assert.strictEqual(K.nearest(rects, 500, 500).k, 'a');
  assert.strictEqual(K.nearest([], 1, 1), null);
});

test('holding delete takes words', function () {
  assert.deepStrictEqual(K.edit('talk to abel', null, null, false, 0), { value: 'talk to ', caret: 8 });
  assert.deepStrictEqual(K.edit('talk to ', null, null, false, 0), { value: 'talk ', caret: 5 });
  assert.deepStrictEqual(K.edit('talk', null, null, false, 0), { value: '', caret: 0 });
  assert.deepStrictEqual(K.edit('talk to abel', 7, 7, false, 0), { value: 'talk  abel', caret: 5 });
  assert.deepStrictEqual(K.edit('   ', null, null, false, 0), { value: '', caret: 0 });
});

test('a touch near an edge goes to the likelier letter, one in the middle never', function () {
  var key = function (c, l) { return { k: c, c: c, l: l, t: 0, r: l + 34, b: 42 }; }, row = [key('e', 0), key('r', 40), key('t', 80)];
  var like = { r: 1, e: 0.5 };
  assert.strictEqual(K.aim(row, 36, 20, like).k, 'r');       // between the two, nearer to e
  assert.strictEqual(K.aim(row, 36, 20, null).k, 'e');
  assert.strictEqual(K.aim(row, 30, 20, like).k, 'e');       // still on e, as far as a finger can tell
  for (var x = 8; x < 27; x++) assert.strictEqual(K.aim(row, x, 21, { r: 1 }).k, 'e', 'e at ' + x);
  assert.strictEqual(K.aim(row, 84, 20, like).k, 't');
  assert.strictEqual(K.aim([{ k: 'bksp', c: '', l: 0, t: 0, r: 30, b: 42 }, key('p', 32)], 30.5, 20, { p: 1 }).k, 'bksp');
  assert.strictEqual(K.aim([], 1, 1, like), null);
});

test('which letter may come next', function () {
  var n = K.likely(['lamp', 'ladder', 'lantern', 'key'], 'la');
  assert.deepStrictEqual(Object.keys(n).sort(), ['d', 'm', 'n']);
  assert.ok(n.d === n.m && n.d > 0.5 && n.d <= 1);
  assert.ok(K.likely(['lamp', 'lantern', 'lane'], 'la').n > K.likely(['lamp', 'lantern', 'lane'], 'la').m);
  assert.strictEqual(K.likely(['lamp'], 'x'), null);
  assert.strictEqual(K.likely(['lamp'], 'lamp'), null);
  assert.strictEqual(K.likely([], ''), null);
});

test('the game is as tall as the window, never taller', function () {
  var at = function (m) { return K.frame(Object.assign({ ih: 874, vh: 874, vt: 0, scale: 1, tall: 874, app: true, typing: false }, m)); };
  var all = { kb: false, h: 0, top: 0, low: 0 };
  assert.deepStrictEqual(at({}), all);
  // an iPhone that lost a strip once its keyboard was there, in all its amounts: nothing is drawn or tapped in that
  [815, 812, 850].forEach(function (h) { assert.deepStrictEqual(at({ ih: h, vh: h }), { kb: false, h: 0, top: 0, low: 874 - h }); });
  assert.deepStrictEqual(at({ ih: 812, vh: 812, vt: 24 }), { kb: false, h: 0, top: 0, low: 62 });
  // in a browser it is the browser's own bar that takes it, and there is no strip
  assert.deepStrictEqual(at({ ih: 812, vh: 812, app: false }), all);
  // its keyboard, while a box has it: what is left above it, wherever the phone moved the page to
  assert.deepStrictEqual(at({ vh: 494, typing: true }), { kb: true, h: 494, top: 0, low: 0 });
  assert.deepStrictEqual(at({ vh: 494, vt: 130.4, typing: true }), { kb: true, h: 494, top: 130, low: 0 });
  assert.deepStrictEqual(at({ ih: 812, vh: 432, typing: true }), { kb: true, h: 432, top: 0, low: 0 });
  // nobody types: then it is no keyboard, whatever is missing
  assert.deepStrictEqual(at({ vh: 494 }), all);
  // leaning in with two fingers
  assert.deepStrictEqual(at({ vh: 437, vt: 200, scale: 2, typing: true }), all);
  // a window that is really smaller (the phone on its side, half a tablet)
  assert.deepStrictEqual(at({ ih: 402, vh: 402 }), all);
  assert.deepStrictEqual(at({ ih: 815, vh: 815, tall: 0 }), all);
});

test('how a key can be felt: a pulse on Android, a switch on an iPhone, nothing without a touch screen', function () {
  var is = function (nav, sw) { var I = function () {}; if (sw) I.prototype['switch'] = false; return K.feel({ navigator: nav, HTMLInputElement: I }); }, v = function () {};
  assert.strictEqual(is({ vibrate: v, maxTouchPoints: 5 }), 'buzz');
  assert.strictEqual(is({ maxTouchPoints: 5 }, true), 'tick');
  assert.strictEqual(is({ maxTouchPoints: 5 }), '');
  assert.strictEqual(is({ vibrate: v, maxTouchPoints: 0 }), '');
  assert.strictEqual(is({ maxTouchPoints: 0 }, true), '');
});

test('mount needs a DOM', function () {
  assert.throws(function () { K.mount({}, {}); });
});

console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
