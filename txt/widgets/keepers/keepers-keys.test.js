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

test('mount needs a DOM', function () {
  assert.throws(function () { K.mount({}, {}); });
});

console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
