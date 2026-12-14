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
var HZ = {};
V.SPEAKERS.forEach(function (s) { HZ[s[0]] = s[1]; });

test('everyone in every story is cast, each with a voice of their own', function () {
  var nar = {};
  V.NARRATORS.forEach(function (n) { nar[n.sid] = 1; });
  Object.keys(global.__KeepersStories).forEach(function (id) {
    var ids = Object.keys(global.__KeepersStories[id].npcs), table = V.CAST[id];
    assert.ok(table, 'no cast for ' + id);
    ids.forEach(function (n) { assert.ok(table[n], id + ': ' + n + ' is not in the cast'); });
    var c = V.cast(id, ids), seen = {}, hz = {};
    ids.forEach(function (n) {
      if (table[n] === 'x') { assert.strictEqual(c[n], null); return; }
      assert.ok(c[n], id + ': ' + n);
      assert.ok(!seen[c[n].sid], id + ': ' + n + ' shares a voice');
      seen[c[n].sid] = 1;
      assert.ok(!nar[c[n].sid], id + ': a narrator’s voice went to ' + n);
      assert.ok(HZ[c[n].sid], id + ': ' + n + ' got a speaker that was never auditioned');
      assert.strictEqual(HZ[c[n].sid] < 150, table[n].charAt(0) === 'm', id + ': ' + n + ' got the wrong kind of voice');
      assert.strictEqual(c[n].kind, table[n]);
      assert.ok(c[n].ls >= 1 && c[n].ls <= 1.4 && c[n].dp > 0.7 && c[n].dp < 1.4);
      (hz[table[n]] = hz[table[n]] || []).push(HZ[c[n].sid]);
    });
    // the old sound lower than the young
    [['mo', 'my'], ['fo', 'fy']].forEach(function (p) {
      if (hz[p[0]] && hz[p[1]]) assert.ok(Math.max.apply(null, hz[p[0]]) < Math.min.apply(null, hz[p[1]]), id + ': ' + p[0] + ' is not lower than ' + p[1]);
    });
  });
});

test('the speakers are ones the voice file has, and the narrators are nobody else', function () {
  var seen = {};
  assert.ok(/libritts_r/.test(V.FILES.model) && V.FILES.config === V.FILES.model + '.json');
  V.SPEAKERS.forEach(function (s) {
    assert.ok(s[0] === Math.floor(s[0]) && s[0] >= 0 && s[0] < 904 && !seen[s[0]], 'speaker ' + s[0]);
    seen[s[0]] = 1;
    assert.ok(s[1] > 70 && s[1] < 300 && (s[1] < 140 || s[1] > 160), 'pitch of ' + s[0]);
    assert.ok(s[2] >= 1 && s[2] <= 1.4, 'pace of ' + s[0]);
  });
  assert.deepStrictEqual(V.NARRATORS.map(function (n) { return n.id; }), ['m1', 'm2', 'f1', 'f2']);
  V.NARRATORS.forEach(function (n) {
    assert.ok(!seen[n.sid] && n.sid >= 0 && n.sid < 904, n.id);
    seen[n.sid] = 1;
    assert.ok(n.ls >= 1 && n.ls <= 1.4 && n.label && n.g === n.id.charAt(0));
  });
});

test('the casting is steady, and copes with someone it has never heard of', function () {
  assert.deepStrictEqual(V.cast('beacon', ['hallam', 'rook']), V.cast('beacon', ['hallam', 'rook']));
  // someone turning up later takes nobody’s voice away
  var two = V.cast('beacon', ['hallam', 'rook']), three = V.cast('beacon', ['hallam', 'rook', 'beck']);
  assert.deepStrictEqual([three.hallam, three.rook], [two.hallam, two.rook]);
  var c = V.cast('nowhere', ['a', 'b', 'c']);
  assert.ok(c.a && c.b && c.c);
  assert.strictEqual(new Set([c.a.sid, c.b.sid, c.c.sid]).size, 3);
});

test('text is said as written, without its marks', function () {
  assert.strictEqual(V.clean('Type *look*, and press Enter.'), 'Type look, and press Enter.');
  assert.strictEqual(V.clean('Here: Mabel.\nYou see a bell.'), 'Here: Mabel. You see a bell.');
  assert.strictEqual(V.clean('The Front Office\nA small room'), 'The Front Office. A small room');
});

test('asides to the player, whole sentences in brackets, are not said', function () {
  assert.strictEqual(V.clean('The island comes up out of the gray like something surfacing.\n(Type *read orders*. Type *help* for what else you can do.)'), 'The island comes up out of the gray like something surfacing.');
  assert.strictEqual(V.clean('It’s in your bag now. (The Bag tab shows the same.) Now put it down.'), 'It’s in your bag now. Now put it down.');
  assert.strictEqual(V.clean('“Go on.” (Or *l*.) (Try: set dial to …)'), '“Go on.”');
  assert.deepStrictEqual(V.split('(The ways out are listed at the end of a *look*.)'), []);
  // a few words in brackets inside a sentence are part of it
  assert.strictEqual(V.clean('Marge (your partner) waves. It says CAKE! (Mabel)'), 'Marge (your partner) waves. It says CAKE! (Mabel)');
  // every such aside in every story goes, and nothing else does
  var K = global.__KeepersStories, n = 0;
  (function walk(o) {
    if (typeof o === 'string') {
      var m = o.match(/\((?:Type|type) [^()]*\)/g);
      (m || []).forEach(function (a) { n++; assert.ok(V.clean(o).indexOf(a.replace(/\*/g, '').slice(1, 12)) < 0, a); });
    } else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { walk(o[k]); });
  })(K);
  assert.ok(n >= 6);
});

test('split gives sentences, never longer than the limit, and nothing empty', function () {
  assert.deepStrictEqual(V.split('Ding! The bell is louder than it has any right to be.'), ['Ding!', 'The bell is louder than it has any right to be.']);
  var long = new Array(30).join('the lamp was turning, and the sea was loud; ') + 'and that was all.';
  var parts = V.split(long, 120);
  assert.ok(parts.length > 5);
  parts.forEach(function (p) { assert.ok(p.length <= 120 && /\w/.test(p), p); });
  assert.deepStrictEqual(V.split('…'), []);
  // a full stop in a number, after a list number or an initial, ends nothing
  assert.deepStrictEqual(V.split('It says 10.00 — CAKE! (Mabel)'), ['It says 10.00 — CAKE! (Mabel)']);
  assert.deepStrictEqual(V.split('1. Two heads are better than one. 2. Say what you see.'), ['1. Two heads are better than one.', '2. Say what you see.']);
  assert.deepStrictEqual(V.split('FOR THE NEW PARTNERS — WITH LOVE, M. Inside is a tin.'), ['FOR THE NEW PARTNERS — WITH LOVE, M. Inside is a tin.']);
  assert.deepStrictEqual(V.split('Mr. Pell nods. “Go on.” He waits.'), ['Mr. Pell nods.', '“Go on.” He waits.']);
  // a long sentence is cut at a clause, and never leaves a scrap behind
  var stones = 'Through them runs a scatter of flat stepping stones over black water — twelve stones, each carved with something small: a glove, a key, a coin, a bell, a fish, a leaf, a crown, a cup, a hat, a balloon, a button, a bottle.';
  var sp = V.split(stones);
  assert.strictEqual(sp.join(' '), stones);
  sp.forEach(function (x) { assert.ok(x.length <= 220 && x.length >= 40, x); });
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

test('narration says what it is: a look, a scene, or only the answer to a command', function () {
  var K = require('./keepers-testkit.js'), t = K.tester();
  var s = new K.Session(global.__KeepersStories.practice, t, { mode: 'free' });
  var from = function (fn) { var n = s.g.log.length; fn(); return s.g.log.slice(n).filter(function (m) { return m.to === 'A'; }); };
  var narr = function (ms) { return ms.filter(function (m) { return m.k === 'narr'; }); };
  // the opening is a scene; the first room, a look
  var open = narr(s.g.log.filter(function (m) { return m.to === 'A'; }));
  assert.ok(open.some(function (m) { return m.vo === 'scene'; }), 'the opening is told');
  assert.ok(open.some(function (m) { return m.vo === 'look' && m.why === 'first' && m.room === 'front'; }), 'the first room is described');
  var look = narr(from(function () { s.cmd('A', 'look'); }));
  assert.ok(look.length && look.every(function (m) { return m.vo === 'look' && m.why === 'look' && m.room === 'front'; }));
  // what merely answers a command is not for the narrator
  ['x umbrella', 'take umbrella', 'i', 'take desk', 'drop umbrella'].forEach(function (c) {
    var ms = narr(from(function () { s.cmd('A', c, true); }));
    assert.ok(ms.length, c + ' says something');
    ms.forEach(function (m) { assert.strictEqual(m.vo, undefined, c + ': ' + m.text); });
  });
  // what happens around someone speaking is a scene
  var ring = from(function () { s.cmd('A', 'ring bell'); });
  assert.ok(ring.some(function (m) { return m.k === 'npc' && m.npc === 'mabel'; }));
  assert.ok(narr(ring).length && narr(ring).every(function (m) { return m.vo === 'scene'; }));
  // coming back to a room is a look again, marked as a return
  var out = narr(from(function () { s.cmd('A', 'n'); }));
  assert.ok(out.some(function (m) { return m.vo === 'look' && m.why === 'first'; }));
  var back = narr(from(function () { s.cmd('A', 's'); }));
  assert.ok(back.some(function (m) { return m.vo === 'look' && m.why === 'enter' && m.room === 'front'; }));
  assert.strictEqual(t.failures, 0);
});

console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
