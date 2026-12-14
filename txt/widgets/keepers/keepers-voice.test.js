/* Headless checks for the Keepers voices (the casting and the text; the
 * engines themselves are checked in a browser).
 * Not loaded by the app. Run: node txt/widgets/keepers/keepers-voice.test.js */
'use strict';
var assert = require('assert');
var V = require('./keepers-voice.js');
global.window = global;
['keepers-story.js', 'keepers-story-linden.js', 'keepers-story-aurelia.js', 'keepers-story-vigil.js', 'keepers-story-deadair.js', 'keepers-story-beacon.js', 'keepers-story-numbers.js', 'keepers-story-practice.js'].forEach(function (f) { require('./' + f); });

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var pitch = {};
V.SPEAKERS.forEach(function (s) { pitch[s[0]] = s[1]; });

test('everyone in every story is cast, each with a voice of their own', function () {
  Object.keys(global.__KeepersStories).forEach(function (id) {
    var ids = Object.keys(global.__KeepersStories[id].npcs), table = V.CAST[id];
    assert.ok(table, 'no cast for ' + id);
    ids.forEach(function (n) { assert.ok(table[n], id + ': ' + n + ' is not in the cast'); });
    V.NARRATORS.forEach(function (nar) {
      var c = V.cast(id, ids, nar.sid), seen = {};
      ids.forEach(function (n) {
        if (table[n] === 'x') { assert.strictEqual(c[n], null); return; }
        assert.ok(c[n], id + ': ' + n);
        assert.ok(!seen[c[n].sid], id + ': two people share a voice');
        seen[c[n].sid] = 1;
        assert.ok(V.NARRATORS.every(function (x) { return x.sid !== c[n].sid; }), 'a narrator’s voice went to ' + n);
        assert.strictEqual(pitch[c[n].sid] < 150, table[n].charAt(0) === 'm', id + ': ' + n + ' got the wrong kind of voice');
      });
    });
  });
});

test('the casting is steady, and copes with someone it has never heard of', function () {
  assert.deepStrictEqual(V.cast('beacon', ['hallam', 'rook'], 4), V.cast('beacon', ['hallam', 'rook'], 4));
  var c = V.cast('nowhere', ['a', 'b', 'c'], 4);
  assert.ok(c.a && c.b && c.c);
  assert.strictEqual(new Set([c.a.sid, c.b.sid, c.c.sid]).size, 3);
});

test('text is said as written, without its marks', function () {
  assert.strictEqual(V.clean('Type *look*, and press Enter.'), 'Type look, and press Enter.');
  assert.strictEqual(V.clean('Here: Mabel.\nYou see a bell.'), 'Here: Mabel. You see a bell.');
  assert.strictEqual(V.clean('The Front Office\nA small room'), 'The Front Office. A small room');
});

test('split gives sentences, never longer than the limit, and nothing empty', function () {
  assert.deepStrictEqual(V.split('Ding! The bell is louder than it has any right to be.'), ['Ding!', 'The bell is louder than it has any right to be.']);
  var long = new Array(30).join('the lamp was turning, and the sea was loud; ') + 'and that was all.';
  var parts = V.split(long, 120);
  assert.ok(parts.length > 5);
  parts.forEach(function (p) { assert.ok(p.length <= 120 && /\w/.test(p), p); });
  assert.deepStrictEqual(V.split('…'), []);
  assert.deepStrictEqual(V.split(''), []);
});

test('level brings quiet and loud speakers to one loudness without clipping', function () {
  var rms = function (a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); };
  var mk = function (amp) { var a = new Float32Array(4000); for (var i = 0; i < a.length; i++) a[i] = amp * Math.sin(i / 7); return a; };
  var q = V.level(mk(0.03)), l = V.level(mk(0.6));
  assert.ok(Math.abs(rms(q) - rms(l)) < 0.005);
  assert.ok(Math.max.apply(null, l) <= 0.98);
  assert.strictEqual(V.level(new Float32Array(0)).length, 0);
});

console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
