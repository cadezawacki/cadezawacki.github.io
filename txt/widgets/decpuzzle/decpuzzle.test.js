/* Headless checks for the December Puzzle Decoder engine (wheel mapping, message
 * format, English ranking, re-spacing). Not loaded by the app (not in the
 * manifest). Run: node txt/widgets/decpuzzle/decpuzzle.test.js */
'use strict';
var assert = require('assert');

var E = require('./decpuzzle.js');
// The module registers the same engine on the widget when a Cade core is present.
var widget = null, css = [];
global.window = { Cade: { loadCSS: function (p) { css.push(p); }, asset: function (p) { return './txt/widgets/decpuzzle/' + p; }, registerWidget: function (w) { widget = w; } } };
delete require.cache[require.resolve('./decpuzzle.js')];
require('./decpuzzle.js');
delete global.window;

var passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

// Strips copied from the puzzle by symbol name ("/" = gap between words,
// "|" = the strip's line break), clockwise ids as on the wheel.
var IDS = E.SYMS.map(function (s) { return s.id; });
function strip(src) {
  return src.trim().split(/\s+/).map(function (w) {
    if (w === '/') return ' ';
    if (w === '|') return '\n';
    var i = IDS.indexOf(w);
    if (i < 0) throw new Error('unknown symbol ' + w);
    return i;
  });
}
var STRIP3 = strip('hash splat gem asterisk house plus curl eye / bang caret house heart waves hexagon / square triangle bang caret / ' +
  'square spiral hexagon house heart splat hexagon hexagon / curl heart lens / lens splat curl eye star curl waves house heart pyramid / curl gem splat | ' +
  'lens spiral star square');
var STRIP4 = strip('eye asterisk hash waves eye spiral star6 eye / circleline square heart heart eye circleline curl circleline / ' +
  'house eye spiral circleline plus spiral / lens caret circleline / hash spiral / eye / hash curl triangle eye dots curl triangle eye | ' +
  'caret hexagon star6 triangle eye bang circle / hexagon caret house / plus dots / curl triangle eye / house caret curl triangle dots / plus plus bang');

test('registers as a widget with its css and engine', function () {
  assert.ok(widget && widget.name === 'December Puzzle Decoder' && typeof widget.open === 'function');
  assert.deepStrictEqual(css, ['decpuzzle.css']);
  assert.strictEqual(widget._engine.SYMS.length, 26);
});

test('the manifest entry matches the registered widget', function () {
  var m = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../manifest.json'), 'utf8'));
  var e = m.modules.filter(function (x) { return x.id === 'decpuzzle'; })[0];
  assert.ok(e, 'no manifest entry');
  ['name', 'description', 'icon', 'tags'].forEach(function (k) { assert.strictEqual(e[k], widget[k], k); });
  assert.strictEqual(e.entry, 'widgets/decpuzzle/decpuzzle.js');
  assert.strictEqual(e.css, 'widgets/decpuzzle/decpuzzle.css');
});

test('26 distinct symbols, each with artwork', function () {
  var seen = {};
  E.SYMS.forEach(function (s, i) {
    assert.ok(!seen[s.id], 'duplicate ' + s.id); seen[s.id] = 1;
    var svg = E.symSvg(i);
    assert.ok(/<svg[^>]*viewBox="0 0 24 24"/.test(svg) && /<(path|circle)\b/.test(svg), 'no art for ' + s.id);
    assert.ok(!/NaN|undefined/.test(svg), 'bad art for ' + s.id);
  });
});

test('the wheel is a rotation: the key letter sits under the eye', function () {
  assert.strictEqual(E.letterFor(0, 11), 'L');    // eye under L
  assert.strictEqual(E.letterFor(1, 11), 'M');    // star next
  assert.strictEqual(E.letterFor(25, 11), 'K');   // waves, just before the eye
  assert.strictEqual(E.letterFor(0, 0), 'A');
  for (var k = 0; k < 26; k++) for (var s = 0; s < 26; s++) assert.strictEqual(E.symFor(E.letterFor(s, k), k), s);
});

test('messages round-trip through the stored form', function () {
  var t = [0, 1, ' ', 25, '\n', 13];
  assert.strictEqual(E.serialize(t), 'ab z\nn');
  assert.deepStrictEqual(E.parse('ab z\nn'), t);
  assert.deepStrictEqual(E.parse('A!b?\tz'), [1, 25]);   // anything else is dropped
  assert.deepStrictEqual(E.parse(null), []);
  assert.strictEqual(E.symCount(t), 4);
});

test('encode / decode are inverse', function () {
  var t = E.encode('Meet me  at the\nlibrary!', 7);
  assert.strictEqual(E.decode(t, 7), 'MEET ME AT THE\nLIBRARY');
  assert.deepStrictEqual(E.encode('  ', 3), []);
});

test('strip 3 decodes with key L, found by brute force', function () {
  var r = E.rank(STRIP3);
  assert.strictEqual(r.length, 26);
  assert.strictEqual(E.ALPHA[r[0].key], 'L');
  assert.strictEqual(E.confidence(r, E.symCount(STRIP3)), 'high');
  assert.strictEqual(E.decode(STRIP3, r[0].key), 'PERCIVAL THINKS BOTH BUSINESS AND DEALMAKING ARE\nDUMB');
  assert.strictEqual(E.readsAs(STRIP3, r[0].key), 'PERCIVAL THINKS BOTH BUSINESS AND DEAL MAKING ARE DUMB');
});

test('strip 4 decodes with key E, and Reads as mends the line breaks', function () {
  var r = E.rank(STRIP4);
  assert.strictEqual(E.ALPHA[r[0].key], 'E');
  assert.strictEqual(E.confidence(r, E.symCount(STRIP4)), 'high');
  assert.strictEqual(E.decode(STRIP4, 4), 'EVIDENCE SUGGESTS BENSON WAS IN E ITHERTHE\nALCHEMY LAB OR THE BATHR OOM');
  assert.strictEqual(E.readsAs(STRIP4, 4), 'EVIDENCE SUGGESTS BENSON WAS IN EITHER THE ALCHEMY LAB OR THE BATHROOM');
});

test('brute force finds the key for ordinary sentences at every setting', function () {
  var lines = ['Meet me at the library at noon', 'the treasure is hidden under the third step', 'look behind the clock in the hall',
    'santa left the last clue in the kitchen'];
  lines.forEach(function (line, i) {
    for (var k = 0; k < 26; k += 5) {
      var t = E.encode(line, (k + i) % 26), r = E.rank(t);
      assert.strictEqual(r[0].key, (k + i) % 26, line + ' @ ' + k);
      assert.notStrictEqual(E.confidence(r, E.symCount(t)), 'low', line);
    }
  });
});

test('a message typed with no gaps is split into words', function () {
  var t = E.encode('meetmeatthelibraryatnoon', 9);
  assert.strictEqual(E.readsAs(t, 9), 'MEET ME AT THE LIBRARY AT NOON');
});

test('Reads as leaves gibberish and names alone', function () {
  var t = E.encode('xqzthemvb ok benson', 2);
  assert.strictEqual(E.readsAs(t, 2), 'XQZTHEMVB OK BENSON');
  t = E.encode('benson wasin the hall', 2);
  assert.strictEqual(E.readsAs(t, 2), 'BENSON WAS IN THE HALL');
});

test('nothing to rank: empty or gaps only', function () {
  assert.deepStrictEqual(E.rank([]), []);
  assert.deepStrictEqual(E.rank([' ', '\n']), []);
  assert.strictEqual(E.confidence([], 0), 'none');
  assert.strictEqual(E.readsAs([], 0), '');
});

test('short messages are never claimed as certain', function () {
  var t = E.encode('hi', 5), r = E.rank(t);
  assert.strictEqual(E.confidence(r, E.symCount(t)), 'low');
});

test('fitness separates English from noise', function () {
  assert.ok(E.fitness('THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG').score > 0.7);
  assert.ok(E.fitness('QXZJVKWPBQMZXJTRVKQ').score < 0.2);
  assert.strictEqual(E.fitness('').score, 0);
});

test('a long message ranks quickly', function () {
  var big = E.encode(new Array(120).join('the butler hid the key in the greenhouse '), 13);
  var t0 = Date.now(), r = E.rank(big);
  assert.strictEqual(r[0].key, 13);
  assert.ok(Date.now() - t0 < 1500, 'slow: ' + (Date.now() - t0) + 'ms');
});

console.log(passed + ' passed' + (process.exitCode ? '' : ', all good'));
