/* node txt/widgets/keepers/keepers-audio.test.js — no deps beyond assert. */
'use strict';
var assert = require('assert');
var path = require('path');
var FILE = path.join(__dirname, 'keepers-audio.js');

var passed = 0;
var pending = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n       ' + (e && e.stack || e)); process.exitCode = 1; }
}
function fresh() { delete require.cache[require.resolve(FILE)]; return require(FILE); }

var KA = fresh();

var THEMES = ['title', 'road', 'village', 'evening', 'night', 'mystery', 'past', 'tension', 'finale', 'epilogue'];
var AMBS = ['wind', 'rain', 'night', 'river', 'room', 'fog', 'crowd', 'tower'];
var SFX = ['step', 'door', 'creak', 'page', 'paper', 'pickup', 'drop', 'chime', 'bell', 'bells2', 'click', 'tick',
  'unlock', 'lock', 'fail', 'success', 'solve', 'ping', 'chat', 'send', 'key', 'clock', 'water', 'splash', 'whoosh',
  'thunder', 'glass', 'cork', 'coin', 'whistle', 'hint', 'hush', 'reveal', 'pin', 'string', 'stamp', 'slide', 'dial',
  'gate', 'rain', 'note'];
var METHODS = ['unlock', 'setVolume', 'sfx', 'music', 'ambience', 'playTune', 'note', 'suspend', 'resume'];

console.log('keepers-audio');

test('module exports the API object with create()', function () {
  assert.strictEqual(typeof KA, 'object');
  assert.strictEqual(typeof KA.create, 'function');
  assert.strictEqual(typeof KA.noteToHz, 'function');
});

test('engine has every public method and an `available` getter', function () {
  var e = KA.create();
  METHODS.forEach(function (m) { assert.strictEqual(typeof e[m], 'function', m); });
  var d = Object.getOwnPropertyDescriptor(e, 'available');
  assert.ok(d && typeof d.get === 'function', 'available is a getter');
  assert.strictEqual(e.available, false, 'no Web Audio in node');
});

test('create() accepts options and junk without throwing', function () {
  assert.doesNotThrow(function () { KA.create({ music: 0.2, sfx: 1 }); KA.create({ music: 'x', sfx: NaN }); KA.create(null); });
});

test('every method is a safe no-op without an AudioContext', function () {
  var e = KA.create({ music: 0.5, sfx: 0.7 });
  assert.doesNotThrow(function () {
    e.unlock();
    ['music', 'sfx', 'ambience', 'master', 'bogus'].forEach(function (k) { e.setVolume(k, 0.3); e.setVolume(k, 0); e.setVolume(k, 2); e.setVolume(k, 'x'); });
    e.setVolume('ambience', null);
    SFX.forEach(function (s) { e.sfx(s); e.sfx(s, { surface: 'wood', n: 'C4', vol: 0.5, pan: -1 }); });
    e.sfx('no-such-sound'); e.sfx(); e.sfx(null, null); e.sfx('toString'); e.sfx('__proto__');
    THEMES.forEach(function (t) { e.music(t); e.music(t); });
    e.music('no-such-theme'); e.music(null); e.music();
    AMBS.forEach(function (a) { e.ambience(a); });
    e.ambience('no-such-bed'); e.ambience(null);
    e.note('C4'); e.note('F#5', 0.5, 'chime'); e.note('garbage'); e.note();
    e.suspend(); e.resume(); e.suspend(); e.resume();
  });
  assert.strictEqual(e.available, false);
});

test('lookahead() clamps, resets to the default and never throws', function () {
  var e = KA.create();
  assert.strictEqual(e.lookahead(5), 5);
  assert.strictEqual(e.lookahead(99), 10);
  assert.strictEqual(e.lookahead(0), 0.05);
  var d = e.lookahead(null);
  assert.ok(d > 0 && d < 1, 'default is a fraction of a second');
  assert.strictEqual(e.lookahead('junk'), d);
});

test('unlock() returns a promise without Web Audio', function () {
  var p = KA.create().unlock();
  assert.ok(p && typeof p.then === 'function');
});

test('playTune resolves (immediately) when Web Audio is unavailable', function () {
  var e = KA.create();
  var ps = [e.playTune(['E5', 'D5', { n: 'C5', d: 0.4 }]), e.playTune([{ n: 'E5', d: 0.4 }], { voice: 'bell' }), e.playTune(null), e.playTune('junk')];
  ps.forEach(function (p) { assert.ok(p && typeof p.then === 'function'); });
  var t0 = Date.now();
  pending.push(Promise.all(ps).then(function () { assert.ok(Date.now() - t0 < 200, 'resolved promptly'); }));
});

test('note-name parser: C4, F#5, Bb3 and friends', function () {
  function close(a, b) { assert.ok(Math.abs(a - b) < 0.01, a + ' != ' + b); }
  close(KA.noteToHz('A4'), 440);
  close(KA.noteToHz('C4'), 261.6256);
  close(KA.noteToHz('F#5'), 739.9888);
  close(KA.noteToHz('Bb3'), 233.0819);
  close(KA.noteToHz('bb3'), 233.0819);
  close(KA.noteToHz('Eb4'), 311.127);
  close(KA.noteToHz('E#4'), KA.noteToHz('F4'));
  close(KA.noteToHz('Cb5'), KA.noteToHz('B4'));
  close(KA.noteToHz('C0'), 16.3516);
  close(KA.noteToHz('A-1'), 13.75);
  close(KA.noteToHz(' g5 '), 783.9909);
  assert.strictEqual(KA.noteToMidi('C4'), 60);
  assert.strictEqual(KA.noteToMidi('F#5'), 78);
  assert.strictEqual(KA.noteToMidi('Bb3'), 58);
  assert.strictEqual(KA.noteToHz(330), 330, 'numbers pass through as Hz');
  ['', 'H4', 'C', '4', 'C#', 'Cbb#4', null, undefined, {}, NaN, -5].forEach(function (bad) {
    assert.strictEqual(KA.noteToHz(bad), null, JSON.stringify(bad));
  });
});

test('name lists cover every required sfx, theme and ambience', function () {
  SFX.forEach(function (s) { assert.ok(KA.sfxNames.indexOf(s) >= 0, s); assert.strictEqual(typeof KA._defs.SFX[s], 'function', s); });
  THEMES.forEach(function (t) { assert.ok(KA.themes.indexOf(t) >= 0, t); });
  AMBS.forEach(function (a) { assert.ok(KA.ambiences.indexOf(a) >= 0, a); assert.strictEqual(typeof KA._defs.AMB[a], 'function', a); });
  ['whistle', 'chime', 'bell', 'music-box'].forEach(function (v) { assert.strictEqual(typeof KA._defs.VOICES[v], 'function', v); });
});

test('every music theme definition is well-formed', function () {
  var D = KA._defs;
  THEMES.forEach(function (name) {
    var t = D.THEMES[name], where = 'theme ' + name;
    assert.ok(t && typeof t === 'object', where);
    var rm = KA.noteToMidi(t.root);
    assert.ok(rm != null && rm >= 40 && rm <= 84, where + ' root ' + t.root);
    var sc = D.SCALES[t.scale];
    assert.ok(Array.isArray(sc) && sc.length === 7 && sc[0] === 0, where + ' scale ' + t.scale);
    sc.forEach(function (x, i) { assert.ok(Number.isInteger(x) && x >= 0 && x < 12 && (i === 0 || x > sc[i - 1]), where + ' scale step'); });
    assert.ok(t.bpm >= 40 && t.bpm <= 160, where + ' bpm');
    assert.ok([2, 3, 4, 6].indexOf(t.beats) >= 0, where + ' beats');
    assert.ok([1, 2, 3, 4].indexOf(t.sub) >= 0, where + ' sub');
    assert.ok(t.chordBars == null || (Number.isInteger(t.chordBars) && t.chordBars >= 1 && t.chordBars <= 4), where + ' chordBars');
    assert.ok(t.reverb >= 0 && t.reverb <= 1, where + ' reverb');
    assert.ok(Array.isArray(t.progs) && t.progs.length >= 1, where + ' progs');
    t.progs.forEach(function (p) {
      assert.ok(Array.isArray(p) && p.length >= 2, where + ' prog');
      p.forEach(function (d) { assert.ok(Number.isInteger(d) && d >= 0 && d < 7, where + ' degree ' + d); });
    });
    assert.ok(Array.isArray(t.layers) && t.layers.length >= 1 && t.layers.length <= 6, where + ' layers');
    t.layers.forEach(function (L, i) {
      var lw = where + ' layer ' + i + ' (' + L.kind + ')';
      assert.ok(D.LAYER_KINDS.indexOf(L.kind) >= 0, lw + ' kind');
      assert.strictEqual(typeof D.VOICES[L.voice], 'function', lw + ' voice ' + L.voice);
      assert.ok(L.vol > 0 && L.vol <= 0.5, lw + ' vol');
      assert.ok(L.octave == null || (Number.isInteger(L.octave) && L.octave >= -3 && L.octave <= 3), lw + ' octave');
      if (L.density != null) assert.ok(L.density >= 0 && L.density <= 1, lw + ' density');
      if (L.every != null) assert.ok(Number.isInteger(L.every) && L.every >= 1, lw + ' every');
      if (L.kind === 'melody') {
        assert.ok(Array.isArray(L.range) && L.range.length === 2 && L.range[0] < L.range[1] && L.range[1] - L.range[0] >= 4, lw + ' range');
        assert.ok(typeof L.density === 'number', lw + ' density required');
        var top = rm + 12 * (L.octave || 0) + 12 * Math.floor(L.range[1] / 7) + sc[L.range[1] % 7];
        assert.ok(top <= 100, lw + ' melody stays below E7');
      }
      if (L.kind === 'bass') assert.ok(D.BASS_PATTERNS.indexOf(L.pattern) >= 0, lw + ' pattern ' + L.pattern);
      if (L.kind === 'arp' || L.kind === 'sparkle') assert.ok(typeof L.density === 'number', lw + ' density required');
    });
    if (t.echo) assert.ok(t.echo.beats > 0 && t.echo.feedback >= 0 && t.echo.feedback < 0.8, where + ' echo');
    if (t.wobble) assert.ok(t.wobble.rate > 0 && t.wobble.rate < 5 && t.wobble.depth > 0 && t.wobble.depth <= 50, where + ' wobble');
    if (t.slowdown) assert.ok(t.slowdown.perBar > 0.9 && t.slowdown.perBar < 1 && t.slowdown.min < t.bpm, where + ' slowdown');
  });
});

test('in a browser-like global it installs window.__KeepersAudio (no AudioContext => unavailable)', function () {
  global.window = {};
  try {
    var api = fresh();
    assert.strictEqual(global.window.__KeepersAudio, api);
    var e = api.create();
    assert.strictEqual(e.available, false);
    assert.doesNotThrow(function () { e.unlock(); e.sfx('chime'); e.music('title'); e.ambience('wind'); e.note('C4'); });
  } finally { delete global.window; }
});

Promise.all(pending).then(function () {
  console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''));
}, function (e) {
  console.error('  FAIL async: ' + (e && e.stack || e)); process.exitCode = 1;
});
