/* Cipher Lab — checks every cipher in every family file (cl-*.js) the same way:
 * encodes a battery of inputs without throwing, returns a valid output kind,
 * round-trips through decode() to norm(text), draws every glyph it emits, and
 * stays fast. Family files keep their own test vectors in cl-<family>.test.js.
 * Not loaded by the app. Run: node txt/widgets/cipherlab/cipherlab.test.js */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');

var DIR = __dirname;
require(path.join(DIR, 'cl-core.js'));
var CL = globalThis.CipherLab;
var families = fs.readdirSync(DIR).filter(function (f) {
  return /^cl-.+\.js$/.test(f) && f !== 'cl-core.js' && !/\.test\.js$/.test(f);
}).sort();
families.forEach(function (f) { require(path.join(DIR, f)); });

var passed = 0, failed = 0, pending = [];
function check(name, fn) {
  try {
    var r = fn();
    if (r && typeof r.then === 'function') {
      pending.push(r.then(function () { passed++; }, function (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }));
      return;
    }
    passed++;
  } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}

var LONG = '';
while (LONG.length < 2000) LONG += 'Meet me at the old bridge at midnight, bring 3 lanterns and the map. ';
var BATTERY = [
  'A',
  'Hello World',
  'Hello, World!',
  'The quick brown fox jumps over the lazy dog',
  'THE QUICK BROWN FOX 0123456789',
  'line one\nline two',
  'Ünïcödé ✓ 日本 🙂',
  '   spaced   out   ',
  ''
];

function sameOut(a, b) {
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  return JSON.stringify(a) === JSON.stringify(b);
}
function validate(def, out, input) {
  var kind = CL.kind(out);
  assert.notStrictEqual(kind, 'unknown', 'encode(' + JSON.stringify(input) + ') returned ' + typeof out);
  if (kind === 'glyphs') {
    var set = CL.glyphs(def.glyphs);
    assert.ok(set, 'glyph cipher without a known glyph set (' + def.glyphs + ')');
    out.tokens.forEach(function (t) {
      assert.strictEqual(typeof t, 'string', 'token not a string');
      if (t !== ' ' && t !== '\n' && set.has(t)) assert.ok(set.svg(t), 'glyph ' + JSON.stringify(t) + ' draws nothing');
    });
  }
  if (kind === 'picture') {
    assert.ok(/^<svg[\s>]/.test(out.svg), 'picture is not an <svg>');
    assert.ok(out.w > 0 && out.h > 0, 'picture needs w and h');
    assert.ok(def.oneWay, 'picture ciphers are one-way');
  }
  if (def.glyphs) assert.strictEqual(kind, 'glyphs', def.id + ' has glyphs but returned ' + kind);
}

var ids = {};
CL.list().forEach(function (def) {
  check(def.id + ': shape', function () {
    assert.ok(!ids[def.name.toLowerCase()], 'duplicate name ' + def.name);
    ids[def.name.toLowerCase()] = 1;
    assert.ok(def.blurb && def.blurb.length <= 110, 'blurb missing or over 110 chars');
    assert.ok(!def.glyphs || CL.glyphs(def.glyphs), 'unknown glyph set ' + def.glyphs);
  });
  var inputs = BATTERY.slice();
  check(def.id + ': encode / round trip', function () {
    function one(input) {
      var t0 = Date.now();
      var out = def.encode(input);
      function after(o) {
        var ms = Date.now() - t0;
        validate(def, o, input);
        if (ms > 300) console.log('  slow encode ' + def.id + ' ' + ms + 'ms for ' + input.length + ' chars');
        if (!def.decode || input === '') return;
        if (def.fuzzy) { var fb = def.decode(CL.kind(o) === 'glyphs' ? o.tokens : o); return fb && typeof fb.then === 'function' ? fb.then(function (x) { assert.strictEqual(typeof x, 'string'); }) : assert.strictEqual(typeof fb, 'string'); }
        var arg = CL.kind(o) === 'glyphs' ? o.tokens : o;
        var back = def.decode(arg);
        function cmp(b) {
          var want = def.norm ? def.norm(input) : input;
          assert.ok(sameOut(b, want), 'round trip of ' + JSON.stringify(input) + '\n  want ' + JSON.stringify(want) + '\n  got  ' + JSON.stringify(b));
        }
        return back && typeof back.then === 'function' ? back.then(cmp) : cmp(back);
      }
      return out && typeof out.then === 'function' ? out.then(after) : after(out);
    }
    var all = inputs.map(one);
    var t0 = Date.now(), cap = def.maxIn || 2000;
    var long = def.encode(LONG.slice(0, cap));
    var lp = long && typeof long.then === 'function' ? long.then(function (o) { validate(def, o, 'LONG'); var ms = Date.now() - t0; if (ms > 1500) throw new Error('encode of ' + cap + ' chars took ' + ms + 'ms'); })
      : (function () { validate(def, long, 'LONG'); var ms = Date.now() - t0; if (ms > 1500) throw new Error('encode of ' + cap + ' chars took ' + ms + 'ms'); })();
    all.push(lp);
    if (all.some(function (p) { return p && typeof p.then === 'function'; })) return Promise.all(all);
  });
});

// Ciphers with options: every suggested choice (and a typed one) must encode
// the battery and decode back, whatever was chosen.
CL.list().filter(function (d) { return d.options; }).forEach(function (def) {
  check(def.id + ': options', function () {
    def.options.forEach(function (o) {
      assert.ok(o.choices.length && o.choices.length <= 16, o.id + ': 1–16 choices');
      assert.ok(o.choices.indexOf(o.def) >= 0, o.id + ': the default should be one of the choices');
      assert.deepStrictEqual(CL.opts(def, {}), CL.opts(def, null), 'opts() defaults');
      o.choices.concat(['typed by hand', '']).forEach(function (v) {
        var saved = {}; saved[o.id] = v;
        var cur = CL.opts(def, saved);
        assert.strictEqual(cur[o.id], v.trim() ? v : o.def, 'opts() keeps a usable value, else the default');
        BATTERY.forEach(function (input) {
          var out = def.encode(input, cur);
          validate(def, out, input);
          if (!def.decode || def.fuzzy || input === '') return;
          var back = def.decode(CL.kind(out) === 'glyphs' ? out.tokens : out);
          var want = def.norm ? def.norm(input) : input;
          assert.ok(sameOut(back, want), o.id + '=' + JSON.stringify(v) + ': round trip of ' + JSON.stringify(input) + ' gave ' + JSON.stringify(back));
        });
      });
    });
  });
});

CL.glyphList().forEach(function (set) {
  check('glyph set ' + set.id, function () {
    assert.ok(set.name, 'glyph set needs a name');
    assert.ok(['stroke', 'fill', 'color'].indexOf(set.paint) >= 0, 'bad paint ' + set.paint);
    var seen = {};
    set.keys.forEach(function (k) {
      assert.ok(!seen[k], 'duplicate key ' + k);
      seen[k] = 1;
      var m = set.svg(k);
      assert.ok(typeof m === 'string' && m.length > 0, 'key ' + JSON.stringify(k) + ' draws nothing');
      assert.ok(!/<script|on\w+=/i.test(m), 'glyph markup must be inert');
    });
  });
});

Promise.all(pending).then(function () {
  var byCat = {};
  CL.list().forEach(function (d) { byCat[d.cat] = (byCat[d.cat] || 0) + 1; });
  console.log('families: ' + families.join(', '));
  console.log('ciphers: ' + CL.list().length + ' ' + JSON.stringify(byCat) + '; glyph sets: ' + CL.glyphList().length);
  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exitCode = 1;
});
