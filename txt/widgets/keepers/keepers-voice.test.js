/* Headless checks for the Keepers voices (the casting, the text and the
 * recorded lines; the engines themselves are checked in a browser).
 * Not loaded by the app. Run: node txt/widgets/keepers/keepers-voice.test.js */
'use strict';
var assert = require('assert');
var V = require('./keepers-voice.js');
global.window = global;
['keepers-story.js', 'keepers-story-linden.js', 'keepers-story-aurelia.js', 'keepers-story-vigil.js', 'keepers-story-deadair.js', 'keepers-story-beacon.js', 'keepers-story-numbers.js', 'keepers-story-practice.js', 'keepers-story-knell.js', 'keepers-story-quartet.js', 'keepers-story-likeness.js', 'keepers-story-vanishing.js', 'keepers-story-nutshell.js', 'keepers-story-meridian.js', 'keepers-story-longquiet.js'].forEach(function (f) { require('./' + f); });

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
      var same = /^=(\w+) (\w\w)$/.exec(table[n]);   // one person, years on: the same voice, and older
      if (same) { assert.strictEqual(c[n].sid, c[same[1]].sid, id + ': ' + n + ' has the voice of ' + same[1]); assert.strictEqual(c[n].kind, same[2]); return; }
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
  // every such aside in every story, with a command in it for the hand and not the ear, goes
  var K = global.__KeepersStories, n = 0;
  (function walk(o) {
    if (typeof o === 'string') {
      (o.match(/(?:^|[.!?]”? |\n)\([^()]*\*[^()*]+\*[^()]*[.!?]\)/g) || []).forEach(function (a) { a = a.slice(a.indexOf('(')); n++; assert.ok(V.clean(o).indexOf(a.replace(/\*/g, '').slice(1, 14)) < 0, a); });
    } else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { walk(o[k]); });
  })(K);
  assert.ok(n >= 30, n + ' of them');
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

test('narration says what it is: a look, a scene, a close look, or only the answer to a command', function () {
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
  // looking at something closely is read like a look; examining a place is a look
  ['x umbrella', 'look at mabel', 'examine desk'].forEach(function (c) {
    var ms = narr(from(function () { s.cmd('A', c, true); }));
    assert.ok(ms.length && ms.every(function (m) { return m.vo === 'exam'; }), c + ': ' + JSON.stringify(ms.map(function (m) { return m.vo; })));
    assert.ok(ms.every(function (m) { return V.lineOf(m, global.__KeepersStories.practice.npcs); }), c + ' is read aloud');
  });
  // what merely answers a command is not for the narrator
  ['take umbrella', 'i', 'take desk', 'drop umbrella', 'read umbrella'].forEach(function (c) {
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

test('a recorded line is found by who says it and what is said, whatever its marks', function () {
  var k = V.key(null, 'The Jetty.');
  assert.ok(/^[0-9a-z]{14}$/.test(k));
  assert.strictEqual(V.key(null, 'The Jetty.'), k);
  assert.notStrictEqual(V.key('halvard', 'The Jetty.'), k);
  assert.notStrictEqual(V.key(null, 'The jetty.'), k);
  // emphasis marks and asides to the player are not part of what is said
  assert.strictEqual(V.key(null, 'The *Jetty*.\n(Type *look*.)'), k);
  var npcs = { halvard: {} };
  assert.deepStrictEqual(V.lineOf({ k: 'narr', vo: 'look', text: 'Spray.' }, npcs), { who: null, text: 'Spray.' });
  assert.deepStrictEqual(V.lineOf({ k: 'narr', vo: 'scene', text: 'He goes.' }, npcs), { who: null, text: 'He goes.' });
  assert.strictEqual(V.lineOf({ k: 'narr', text: 'Taken.' }, npcs), null);
  assert.deepStrictEqual(V.lineOf({ k: 'room', text: 'The Jetty' }, npcs), { who: null, text: 'The Jetty.' });
  assert.strictEqual(V.lineOf({ k: 'room', why: 'pass', text: 'The Jetty' }, npcs), null);
  assert.deepStrictEqual(V.lineOf({ k: 'chapter', ch: 2, text: 'Groups of Five', sub: 'Friday, by daylight' }, npcs), { who: null, text: 'Chapter 2. Groups of Five. Friday, by daylight' });
  assert.deepStrictEqual(V.lineOf({ k: 'npc', npc: 'halvard', text: 'Aye.' }, npcs), { who: 'halvard', text: 'Aye.' });
  assert.strictEqual(V.lineOf({ k: 'npc', npc: 'nobody', text: 'Aye.' }, npcs), null);
  assert.strictEqual(V.lineOf({ k: 'you', text: 'look' }, npcs), null);
});

test('a line that names a player is recorded with “you” and “your partner” in the names’ place', function () {
  assert.strictEqual(V.unname('Kit looks up from behind a heap of parcels.', 'Robin', 'Kit'), 'Your partner looks up from behind a heap of parcels.');
  assert.strictEqual(V.unname('Say hello to Kit: type *"hello*. (Kit is north.)', 'Robin', 'Kit'), 'Say hello to your partner: type *"hello*. (Your partner is north.)');
  assert.strictEqual(V.unname('That’s Kit’s. Kit’s name is on it.', 'Robin', 'Kit'), 'That’s your partner’s. Your partner’s name is on it.');
  assert.strictEqual(V.unname('That’s Kit’s. Kit’s name is on it.', 'Kit', 'Robin'), 'That’s yours. Your name is on it.');
  assert.strictEqual(V.unname('green for Reporter One, red for Bea.', 'Bea', 'Reporter One'), 'green for your partner, red for you.');
  assert.strictEqual(V.unname('First line.\nKit is here.', 'Robin', 'Kit'), 'First line.\nYour partner is here.');
  // whole names only, as written; a line that names nobody is left as it is
  assert.strictEqual(V.unname('Beatrix kits out the Kitchenette.', 'Bea', 'Kit'), 'Beatrix kits out the Kitchenette.');
  assert.strictEqual(V.unname('A watcher catches a lie.', 'A', 'B'), 'A watcher catches a lie.');
  assert.strictEqual(V.unname('Nothing.', '', null), 'Nothing.');
  // two players of one name: the partner
  assert.strictEqual(V.unname('Trainee is here.', 'Trainee', 'Trainee'), 'Your partner is here.');
  // a name with marks of its own
  assert.strictEqual(V.unname('J.R. (the 2nd) has it.', 'x', 'J.R. (the 2nd)'), 'Your partner has it.');
});

test('a story listed as recorded has its list, and every clip the list names', function () {
  var fs = require('fs'), path = require('path');
  Object.keys(V.REC).concat(Object.keys(V.SCENES)).forEach(function (id) {
    assert.ok(global.__KeepersStories[id], id + ' is not a story');
    var dir = path.join(__dirname, 'vo', id), list = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).clips;
    var names = Object.keys(list).map(function (k) { return list[k]; });
    assert.ok(names.length > 0, id + ': nothing recorded');
    Object.keys(list).forEach(function (k) { assert.ok(/^[0-9a-z]{14}$/.test(k), id + ': ' + k); });
    names.forEach(function (n) {
      assert.ok(/^[0-9a-f]{10}$/.test(n), id + ': ' + n);
      assert.ok(fs.statSync(path.join(dir, n + '.mp3')).size > 800, id + ': ' + n + '.mp3');
    });
    fs.readdirSync(dir).forEach(function (f) { assert.ok(f === 'index.json' || names.indexOf(f.replace(/\.mp3$/, '')) >= 0, id + ': ' + f + ' is not in the list'); });
  });
});

// ---- recorded lines, played in a pretend browser
function later(ms) { return new Promise(function (ok) { setTimeout(ok, ms || 0); }); }
function pretend(files) {
  var w = { fetched: [], started: [], spoken: [] };
  w.fetch = function (url) {
    w.fetched.push(url);
    var hit = files[url.replace(/\?.*$/, '')];
    var res = { ok: hit !== undefined, status: hit !== undefined ? 200 : 404, clone: function () { return res; },
      json: function () { return Promise.resolve(JSON.parse(hit)); }, arrayBuffer: function () { return Promise.resolve(new TextEncoder().encode(hit).buffer); } };
    return later().then(function () { return res; });
  };
  w.AudioContext = function () {
    this.currentTime = 0; this.state = 'running'; this.destination = {};
    this.createGain = function () { return { gain: { value: 1 }, connect: function () {} }; };
    this.decodeAudioData = function (ab, ok) { ok({ duration: 0.01 }); };
    this.createBufferSource = function () {
      var src = { connect: function () {}, start: function (t) { src.t = t; w.started.push(src); setTimeout(function () { if (src.onended) src.onended(); }, 1); }, stop: function () {} };
      return src;
    };
    this.close = function () {};
  };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.speechSynthesis = { getVoices: function () { return []; }, cancel: function () {}, speak: function (x) { w.spoken.push(x.text); setTimeout(function () { if (x.onend) x.onend(); }, 1); } };
  return w;
}
function voiceIn(win) {   // the module again, as a page with this window would have it
  var f = require.resolve('./keepers-voice.js'), was = global.window;
  delete require.cache[f];
  global.window = win;
  var g = require.resolve('./keepers-load.js');
  delete require.cache[g];
  require(g);
  // the snippets are left out of every test but the one about them
  try { var W = require(f); W.SNIP.v = 0; return W; } finally { global.window = was; delete require.cache[f]; }
}
var waiting = [];
function testLater(name, fn) {
  waiting.push(Promise.resolve().then(fn).then(function () { passed++; }, function (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }));
}

testLater('a recorded line is played from its clip, and anything else is spoken', function () {
  var files = {};
  var win = pretend(files), W = voiceIn(win);
  files['vo/numbers/index.json'] = JSON.stringify({ clips: (function () { var c = {}; c[W.key(null, 'The Jetty.')] = 'aaaaaaaaaa'; c[W.key('halvard', 'Aye.')] = 'bbbbbbbbbb'; c[W.key(null, 'Gone.')] = 'cccccccccc'; return c; })() });
  files['vo/numbers/aaaaaaaaaa.mp3'] = ''; files['vo/numbers/bbbbbbbbbb.mp3'] = '';   // cccccccccc.mp3 is missing
  W.REC.numbers = 3;
  var speaking = [], v = W.create({ recUrl: 'vo/', onSpeaking: function (on) { speaking.push(on); } });
  v.set({ narr: true, chars: true, engine: 'device' });
  v.story('numbers', ['halvard']);
  assert.strictEqual(v.rec().state, 'loading');
  v.say(null, 'The Jetty.');            // said before the list has come: it waits for it
  assert.deepStrictEqual(win.spoken, []);
  return later(20).then(function () {
    assert.deepStrictEqual(v.rec(), { state: 'ready', n: 3, snips: 0 });
    assert.deepStrictEqual(win.fetched, ['vo/numbers/index.json?v=3', 'vo/numbers/aaaaaaaaaa.mp3']);
    assert.strictEqual(win.started.length, 1);
    assert.deepStrictEqual(win.spoken, []);
    v.say('halvard', 'Aye.');
    v.say(null, 'Gone.');               // listed, but its clip can't be had: spoken instead
    v.say(null, 'Nothing was recorded for this.');
    return later(40);
  }).then(function () {
    assert.strictEqual(win.started.length, 2);
    assert.deepStrictEqual(win.spoken, ['Gone.', 'Nothing was recorded for this.']);
    assert.strictEqual(speaking[0], true);
    assert.strictEqual(speaking[speaking.length - 1], false);
    // a story with nothing recorded asks for no list
    var n = win.fetched.length;
    v.story('linden', []);
    assert.strictEqual(v.rec().state, 'none');
    v.say(null, 'Hello.');
    return later(10).then(function () {
      assert.strictEqual(win.fetched.length, n);
      assert.strictEqual(win.spoken[win.spoken.length - 1], 'Hello.');
      v.destroy();
    });
  });
});

testLater('a line with a player’s name in it is played from its recording, by name or not', function () {
  var files = {};
  var win = pretend(files), W = voiceIn(win);
  files['vo/practice/index.json'] = JSON.stringify({ clips: (function () {
    var c = {};
    c[W.key('mabel', 'Now go and find Sam.')] = 'aaaaaaaaaa';
    c[W.key('mabel', 'Now go and find your partner.')] = 'bbbbbbbbbb';
    c[W.key(null, 'Your partner is here.')] = 'cccccccccc';
    return c;
  })() });
  files['vo/practice/aaaaaaaaaa.mp3'] = ''; files['vo/practice/bbbbbbbbbb.mp3'] = ''; files['vo/practice/cccccccccc.mp3'] = '';
  W.REC.practice = 1;
  var v = W.create({ recUrl: 'vo/' });
  v.set({ narr: true, chars: true, engine: 'device' });
  v.story('practice', ['mabel']);
  v.say('mabel', 'Now go and find Sam.', { me: 'Robin', them: 'Sam' });      // recorded by name
  return later(20).then(function () {
    v.say('mabel', 'Now go and find Kit.', { me: 'Robin', them: 'Kit' });    // recorded as "your partner"
    v.say(null, 'Kit is here.', { me: 'Robin', them: 'Kit' });
    v.say(null, 'Robin is here.', { me: 'Robin', them: 'Kit' });             // "You is here." was never recorded
    v.say('mabel', 'Now go and find Kit.');                                  // nobody's names given
    return later(40);
  }).then(function () {
    assert.deepStrictEqual(win.fetched.slice(1), ['vo/practice/aaaaaaaaaa.mp3', 'vo/practice/bbbbbbbbbb.mp3', 'vo/practice/cccccccccc.mp3']);
    assert.strictEqual(win.started.length, 3);
    assert.deepStrictEqual(win.spoken, ['Robin is here.', 'Now go and find Kit.']);
    v.destroy();
  });
});

testLater('a big scene is played whole from its recordings, in everyone’s own voice, or not at all', async function () {
  var files = {}, win = pretend(files), W = voiceIn(win), lit = [], heard = [], known = 0;
  W.SCENES.show = { v: 1, who: ['cosmo'], mb: 1 };
  var npcs = { cosmo: { name: 'Cosmo' }, plum: { name: 'Plum' } };
  var text = 'The lights go down. “Good evening!” he says. “Boo,” says somebody in the gods. It rains.';
  var at = function (q) { return text.indexOf(q); };
  var m = { k: 'narr', vo: 'scene', text: text, voices: [{ who: 'cosmo', at: at('“Good'), end: at(' he says') }, { who: 'plum', at: at('“Boo'), end: at(' says somebody') }], cues: [{ sfx: 'rain', at: at('rains') }] };
  var ps = W.piecesOf(m, npcs, W.SCENES.show.who);
  // somebody with no voice of their own here is quoted by the narrator
  assert.deepStrictEqual(ps.map(function (p) { return [p.who, p.text]; }), [[null, 'The lights go down.'], ['cosmo', 'Good evening!'], [null, 'he says. “Boo,” says somebody in the gods. It rains.']]);
  assert.strictEqual(W.piecesOf(m, npcs).length, 5);
  var card = [{ who: null, text: 'Chapter 1. Second House.' }], half = [{ who: null, text: 'Recorded.' }, { who: 'cosmo', text: 'Not recorded.', cues: [{ sfx: 'bell', f: 0 }] }];
  var clips = {}, n = 0;
  ps.concat(card, half.slice(0, 1)).forEach(function (p) { clips[W.key(p.who, p.text)] = 'aaaaaaaaa' + n; files['vo/show/aaaaaaaaa' + n + '.mp3'] = ''; n++; });
  files['vo/show/index.json'] = JSON.stringify({ clips: clips });
  var v = W.create({ recUrl: 'vo/', onLine: function (t) { lit.push(t); }, onCue: function (c) { heard.push(c); }, onRec: function () { known++; } });
  v.set({ narr: false, chars: false, big: true, engine: 'device' });
  assert.strictEqual(v.on(), true);
  v.story('show', ['cosmo', 'plum']);
  // asked for before the list has come, it waits; one that turns out not to be recorded is left to the page
  var left = 0;
  assert.strictEqual(v.scene(card, null, null, 1), true);
  assert.strictEqual(v.scene(half, null, function () { left++; }, 2), true);
  assert.strictEqual(v.scene(ps, null, null, 3), true);
  await later(1900);                               // (its sound comes as the voice gets to it)
  assert.strictEqual(win.started.length, 4);
  assert.deepStrictEqual(win.spoken, []);          // never the device's voice
  assert.deepStrictEqual([left, known], [1, 1]);
  assert.deepStrictEqual(lit, [1, 3, 3, 3]);       // which message is being heard
  assert.deepStrictEqual(heard, ['rain']);
  assert.deepStrictEqual([v.has(ps), v.has(half), v.has([])], [true, false, false]);
  // known now: said at once whether it is recorded
  assert.strictEqual(v.scene(half), false);
  // everything else stays quiet while only the big scenes are on
  assert.strictEqual(v.say(null, 'Recorded.'), false);
  assert.strictEqual(v.say('cosmo', 'Good evening!'), false);
  // a clip that can't be had is passed over, its sounds heard, and nobody else says it
  delete files['vo/show/' + clips[W.key('cosmo', 'Good evening!')] + '.mp3'];
  win.started.length = 0;
  v.scene(ps, null, null, 4);
  await later(60);
  assert.strictEqual(win.started.length, 2);
  assert.deepStrictEqual(win.spoken, []);
  // switched off, not even those
  v.set({ big: false });
  assert.strictEqual(v.scene(ps), false);
  assert.strictEqual(v.on(), false);
  // the narrator reading everything reads what isn't recorded, and still plays the scene
  v.set({ narr: true, big: true });
  assert.strictEqual(v.scene(card), true);
  assert.strictEqual(v.say(null, 'Nobody recorded this.'), true);
  await later(900);
  assert.deepStrictEqual(win.spoken, ['Nobody recorded this.']);
});

testLater('with no list to be had, a recorded story is spoken as before', function () {
  var win = pretend({}), W = voiceIn(win);
  W.REC.numbers = 1;
  var v = W.create({ recUrl: 'vo/' });
  v.set({ narr: true, chars: true, engine: 'device' });
  v.story('numbers', []);
  v.say(null, 'The Jetty.');
  return later(20).then(function () {
    assert.strictEqual(v.rec().state, 'none');
    assert.deepStrictEqual(win.spoken, ['The Jetty.']);
    assert.strictEqual(win.started.length, 0);
    v.destroy();
  });
});

// ---- whole stories kept on the device
function shelf(win) {   // a pretend Cache Storage, keyed as a browser keys it: by whole address
  var kept = {}, abs = function (u) { return new URL(typeof u === 'string' ? u : u.url, win.location.href).href; };
  win.URL = URL; win.location = { href: 'https://example.test/txt.html' }; win.kept = kept;
  win.caches = { has: function () { return Promise.resolve(false); }, open: function () {
    return Promise.resolve({
      put: function (u, r) { if (win.full) return Promise.reject(Object.assign(new Error('quota'), { name: 'QuotaExceededError' })); kept[abs(u)] = r; return Promise.resolve(); },
      match: function (u) { var r = kept[abs(u)]; return Promise.resolve(r && r.clone()); },
      keys: function () { return Promise.resolve(Object.keys(kept).map(function (u) { return { url: u }; })); },
      'delete': function (q) { var had = abs(q) in kept; delete kept[abs(q)]; return Promise.resolve(had); }
    });
  } };
  return win;
}
testLater('a recorded story can be fetched whole, kept on the device, and dropped again', function () {
  var files = {}, win = shelf(pretend(files)), W = voiceIn(win), seen = [];
  files['vo/numbers/index.json'] = JSON.stringify({ clips: { k1: 'aaaaaaaaaa', k2: 'bbbbbbbbbb', k3: 'cccccccccc', k4: 'aaaaaaaaaa' } });   // two lines share a clip
  files['vo/numbers/aaaaaaaaaa.mp3'] = ''; files['vo/numbers/bbbbbbbbbb.mp3'] = '';   // cccccccccc.mp3 can't be had yet
  W.REC.numbers = 2;
  var v = W.create({ recUrl: 'vo/' }), off = v.offline;
  assert.ok(off.stories().indexOf('numbers') >= 0 && off.stories().indexOf('linden') < 0);
  return off.status('linden').then(function (s) {
    assert.deepStrictEqual(s, { story: 'linden', recorded: false, total: 0, have: 0, mb: 0, busy: false });
    return off.status('numbers');
  }).then(function (s) {
    assert.deepStrictEqual(s, { story: 'numbers', recorded: true, total: 3, have: 0, mb: 60, busy: false });
    var going = off.get('numbers', function (have, total) { if (total) seen.push(have + '/' + total); });
    assert.strictEqual(off.get('numbers'), going, 'asked twice, it is one download');
    return going;
  }).then(function (r) {
    assert.deepStrictEqual(r, { total: 3, have: 2, failed: 1, stopped: false });
    assert.strictEqual(seen[0], '0/3'); assert.strictEqual(seen[seen.length - 1], '2/3');
    return off.status('numbers');
  }).then(function (s) {
    assert.strictEqual(s.have, 2); assert.strictEqual(s.busy, false);
    files['vo/numbers/cccccccccc.mp3'] = '';
    win.fetched.length = 0;
    return off.get('numbers');
  }).then(function (r) {
    assert.deepStrictEqual(r, { total: 3, have: 3, failed: 0, stopped: false });
    assert.deepStrictEqual(win.fetched, ['vo/numbers/index.json?v=2', 'vo/numbers/cccccccccc.mp3'], 'only what was missing is fetched');
    // with the network gone, the story is still all there
    var net = win.fetch; win.fetch = function () { return Promise.reject(new Error('offline')); };
    return off.status('numbers').then(function (s) {
      assert.strictEqual(s.have, 3); assert.strictEqual(s.total, 3); assert.ok(!s.offline);
      v.set({ narr: true, chars: true, engine: 'device' });
      win.fetch = net;
    });
  }).then(function () {
    return off.remove('numbers');
  }).then(function (n) {
    assert.strictEqual(n, 4, 'three clips and their list');
    assert.deepStrictEqual(Object.keys(win.kept), []);
    return off.status('numbers');
  }).then(function (s) {
    assert.strictEqual(s.have, 0);
    // stopped before it starts, nothing is fetched; a full disk counts as a failure, not as kept
    var going = off.get('numbers'); off.stop('numbers');
    return going;
  }).then(function (r) {
    assert.ok(r.stopped && r.have === 0 && r.failed === 0);
    win.full = true;
    return off.get('numbers');
  }).then(function (r) {
    assert.deepStrictEqual(r, { total: 0, have: 0, failed: 1, stopped: false, full: true });
    assert.ok(off.mb('numbers') === 60 && off.mb('linden') === 0, 'how much a story’s voices weigh is known at once');
    v.destroy();
  });
});

testLater('looking at what is here asks the storage once for all stories, and the network never', function () {
  var files = {}, win = shelf(pretend(files)), W = voiceIn(win), looks = 0, open = win.caches.open;
  ['numbers', 'ambry'].forEach(function (s, i) { files['vo/' + s + '/index.json'] = JSON.stringify({ clips: { k1: 'aaaaaaaaa' + i } }); files['vo/' + s + '/aaaaaaaaa' + i + '.mp3'] = ''; W.REC[s] = 3; });
  win.caches.open = function () { return open().then(function (c) { var keys = c.keys; c.keys = function () { looks++; return keys(); }; return c; }); };
  var v = W.create({ recUrl: 'vo/' }), off = v.offline;
  return off.get('numbers').then(function () { return off.get('ambry'); }).then(function () {
    looks = 0; win.fetched.length = 0;
    return Promise.all([off.status('numbers', true), off.status('ambry', true)]);
  }).then(function (r) {
    assert.deepStrictEqual(r.map(function (x) { return x.have + '/' + x.total; }), ['1/1', '1/1']);
    assert.strictEqual(looks, 1); assert.deepStrictEqual(win.fetched, []);
    v.destroy();
  });
});

testLater('where nothing can be kept, a recorded story says so rather than failing', function () {
  var win = pretend({}), W = voiceIn(win);
  W.REC.numbers = 1;
  var v = W.create({ recUrl: 'vo/' });
  return v.offline.status('numbers').then(function (s) {
    assert.strictEqual(s.recorded, true); assert.strictEqual(s.total, 0); assert.strictEqual(s.offline, true);
    return v.offline.get('numbers').then(function () { assert.fail('should not resolve'); }, function () { return v.offline.status('numbers'); });
  }).then(function (s) { assert.strictEqual(s.busy, false); v.destroy(); });
});

test('only the writing of a note is read, without its quote marks', function () {
  var t = 'The night rota, in Gus’s careful capitals:\n“MON — GUS”\nAnd at the bottom: nothing.';
  var p = V.docParts(t, { pre: 42, at: 43, end: 54, post: 55 });
  assert.strictEqual(p.lead, 'The night rota, in Gus’s careful capitals:');
  assert.strictEqual(p.body, 'MON — GUS');
  assert.strictEqual(p.after, 'And at the bottom: nothing.');
  assert.strictEqual(V.docParts('He said “one” and “two”.', null).body, '');
  assert.strictEqual(V.docParts('“A “quoted” word.”', { pre: 0, at: 0, end: 18, post: 18 }).body, 'A “quoted” word.');
});

test('your own words: an HD speaker of your own, nobody else’s, set apart from the narrator', function () {
  var nar = {};
  V.NARRATORS.forEach(function (n) { nar[n.sid] = 1; });
  Object.keys(global.__KeepersStories).forEach(function (id) {
    var ids = Object.keys(global.__KeepersStories[id].npcs), c = V.cast(id, ids), used = {};
    ids.forEach(function (n) { if (c[n]) used[c[n].sid] = 1; });
    ['m', 'f'].forEach(function (g) {
      var s = V.ownSpeaker(g, c);
      assert.ok(s && HZ[s[0]], id + ': no speaker for you');
      assert.ok(!used[s[0]] && !nar[s[0]], id + ': your voice is somebody else’s');
      var free = V.SPEAKERS.some(function (x) { return !used[x[0]] && (x[1] < 150) === (g === 'f'); });
      if (free) assert.strictEqual(s[1] < 150, g === 'f', id + ': your voice is the narrator’s kind (' + g + ')');
    });
  });
  // with every speaker taken there is none, and the device speaks instead
  var all = {};
  V.SPEAKERS.forEach(function (s, i) { all['p' + i] = { sid: s[0] }; });
  assert.strictEqual(V.ownSpeaker('m', all), null);
});

test('a sentence made from recorded snippets: the fewest, each in the shape its place asks for', function () {
  var bank = { max: 4,
    go: { 'the brown teapot': 'tg', 'a green umbrella': 'ug', 'you lift': 'l', 'is shut': 'sg', 'and': 'a', 'the inkwell': 'ig', 'there are gaps where': 'gw', 'used': 'u1', 'to be': 'u2' },
    end: { 'is shut': 'se', 'the brown teapot': 'te', 'catches your eye': 'c', 'the inkwell': 'ie', 'used to be': 'ub' } };
  var files = function (t) { var p = V.stitch(t, bank); return p && p.map(function (x) { return x.file; }).join(' '); };
  assert.strictEqual(files('The brown teapot is shut.'), 'tg se');          // going on, then ending
  assert.strictEqual(files('You lift the brown teapot.'), 'l te');
  assert.strictEqual(files('A green umbrella catches your eye.'), 'ug c');
  assert.strictEqual(files('There are gaps where the brown teapot and the inkwell used to be.'), 'gw tg a ig ub');   // fewest pieces
  assert.strictEqual(files('“You lift the INKWELL!”'), 'l ie');            // case and quotes are no matter
  assert.strictEqual(files('You lift the kettle.'), null);                 // a word not recorded: the voice reads it
  assert.strictEqual(V.stitch('', bank), null);
  assert.strictEqual(V.stitch('The brown teapot is shut.', null), null);
  // the pause behind each piece is the one its punctuation asks for
  var p = V.stitch('There are gaps where the brown teapot, the inkwell and the brown teapot used to be.', bank);
  assert.deepStrictEqual(p.map(function (x) { return x.after; }), [0.02, 0.17, 0.02, 0.02, 0.02, 0.34]);
  // a name of a thing that sounds like a word of the language isn't mistaken for one ("constructor")
  assert.strictEqual(V.stitch('You lift constructor.', bank), null);
  assert.deepStrictEqual(V.snipWords('Mabel’s desk, the “ink-pot”…'), ["mabel's", 'desk', 'the', 'ink', 'pot']);
});

test('the snippet bank: every clip it names and nothing else, for the stories with the narrator recorded', function () {
  var fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'vo', 'snip');   // (not those with only their big scenes recorded)
  var j = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), files = {};
  assert.ok(V.SNIP.v >= 1, 'the bank is switched on');
  assert.deepStrictEqual(j.stories.slice().sort(), Object.keys(V.REC).sort());
  [j.go, j.end].forEach(function (m) {
    Object.keys(m).forEach(function (w) {
      assert.strictEqual(V.snipWords(w).join(' '), w, w);
      assert.ok(w.split(' ').length <= j.max, w);
      assert.ok(/^[0-9a-f]{10}$/.test(m[w]) && fs.statSync(path.join(dir, m[w] + '.mp3')).size > 300, w);
      files[m[w] + '.mp3'] = 1;
    });
  });
  assert.ok(Object.keys(files).length > 3000, Object.keys(files).length);
  fs.readdirSync(dir).forEach(function (f) { assert.ok(f === 'index.json' || files[f], f + ' is not in the list'); });
  // what the game says as you go, said from it
  ['A green umbrella catches your eye.', 'You lift the inkwell.', 'The brown teapot is shut.', 'Nothing in the wastepaper basket but string ends and torn brown paper.',
    'There are gaps where the inkwell, the cold cup of tea, and the swivel chair used to be.'].forEach(function (t) { assert.ok(V.stitch(t, j), t); });
});

test('every snippet the bank is built from says what its words are', function () {
  var S = require('../../../tools/keepers-vo/snips.js');
  var names = new Map([['the brown teapot', 'the brown teapot'], ['the inkwell', 'the inkwell']]);
  var parts = S.cut('You lift the brown teapot, and the inkwell is shut.', names, 3);
  assert.deepStrictEqual(parts.map(function (p) { return (p.name ? '#' : '') + p.words + (p.end ? '.' : ''); }), ['you lift', '#the brown teapot', 'and', '#the inkwell', 'is shut.']);
  assert.strictEqual(parts[2].prev, 'You lift the brown teapot,');
  assert.strictEqual(parts[2].next, 'the inkwell is shut.');
});

testLater('a line made up as the game goes is put together from snippets, sentence by sentence', function () {
  var files = {};
  var win = pretend(files), W = voiceIn(win);
  files['vo/numbers/index.json'] = JSON.stringify({ clips: (function () { var c = {}; c[W.key(null, 'The Jetty.')] = 'aaaaaaaaaa'; return c; })() });
  files['vo/snip/index.json'] = JSON.stringify({ stories: ['numbers', 'ambry'], max: 3,
    go: { 'you lift': '1111111111', 'the inkwell': '2222222222', 'the lamp': '5555555555' }, end: { 'the inkwell': '3333333333', 'is lit': '4444444444' } });
  ['1111111111', '2222222222', '3333333333', '4444444444', 'aaaaaaaaaa'].forEach(function (f) { files['vo/' + (f === 'aaaaaaaaaa' ? 'numbers' : 'snip') + '/' + f + '.mp3'] = ''; });   // 5555555555.mp3 is missing
  W.REC.numbers = 3; W.SNIP.v = 2;
  var v = W.create({ recUrl: 'vo/' });
  v.set({ narr: true, chars: true, engine: 'device' });
  v.story('numbers', ['halvard']);
  v.say(null, 'You lift the inkwell.');
  return later(30).then(function () {
    assert.deepStrictEqual(v.rec(), { state: 'ready', n: 1, snips: 5 });
    assert.deepStrictEqual(win.fetched.slice(0, 2).sort(), ['vo/numbers/index.json?v=3', 'vo/snip/index.json?v=2']);
    assert.deepStrictEqual(win.fetched.slice(2), ['vo/snip/1111111111.mp3', 'vo/snip/3333333333.mp3']);   // the name as it ends a sentence
    assert.deepStrictEqual(win.spoken, []);
    // the second right behind the first: the length of the first, and the sentence's own pause
    assert.strictEqual(win.started.length, 2);
    assert.ok(Math.abs(win.started[1].t - win.started[0].t - 0.03) < 1e-9, win.started[1].t - win.started[0].t);
    win.fetched.length = 0; win.started.length = 0;
    // a sentence the snippets don't cover is spoken; the one they do, and one recorded whole, are played
    v.say(null, 'The Jetty. The kettle sings. The lamp is lit.');
    return later(40);
  }).then(function () {
    assert.deepStrictEqual(win.fetched, ['vo/numbers/aaaaaaaaaa.mp3', 'vo/snip/5555555555.mp3', 'vo/snip/4444444444.mp3']);
    // the lamp's snippet is missing: that sentence is spoken whole, in its place
    assert.deepStrictEqual(win.spoken, ['The kettle sings.', 'The lamp is lit.']);
    assert.strictEqual(win.started.length, 1);
    win.fetched.length = 0; win.spoken.length = 0; win.started.length = 0;
    // a person's line is never made of the narrator's snippets
    v.say('halvard', 'You lift the inkwell.');
    // nor a story the snippets aren't for
    return later(30);
  }).then(function () {
    assert.deepStrictEqual(win.fetched, []);
    assert.deepStrictEqual(win.spoken, ['You lift the inkwell.']);
    win.spoken.length = 0;
    v.story('practice', []);
    v.say(null, 'You lift the inkwell.');
    return later(30);
  }).then(function () {
    assert.deepStrictEqual(win.spoken, ['You lift the inkwell.']);
    assert.strictEqual(v.rec().snips, 0);
    v.destroy();
  });
});

// A device like Safari's: it says whether it is speaking, and a line spoken just after a cancel
// reports its end at once while it goes on being said. Never two lines at once all the same.
testLater('the device voice never says two lines at once, whatever its ends say', function () {
  var win = pretend({}), live = 0, most = 0, log = [], lastCancel = -1e9, now = function () { return Date.now(); };
  win.speechSynthesis = {
    speaking: false, pending: false, getVoices: function () { return []; },
    cancel: function () { lastCancel = now(); live = 0; this.speaking = false; },
    speak: function (x) {
      var ss = this, soon = now() - lastCancel < 200;
      live++; most = Math.max(most, live); ss.speaking = true; log.push(x.text);
      if (soon) setTimeout(function () { if (x.onend) x.onend(); }, 1);   // the false end
      setTimeout(function () { live = Math.max(0, live - 1); ss.speaking = live > 0; if (!soon && x.onend) x.onend(); }, 15 * x.text.length);
    }
  };
  var W = voiceIn(win), v = W.create({});
  v.set({ narr: true, chars: true, engine: 'device' });
  v.say(null, 'A first line to be cut off.');
  return later(30).then(function () {
    v.stop();
    v.lines([{ who: null, text: 'FRIDAY 17TH.' }, { who: null, text: '6.00 Tolley, watchman (and dog).' }, { who: null, text: 'Nobody has signed out.' }]);
    return later(3500);
  }).then(function () {
    assert.deepStrictEqual(log.slice(1), ['FRIDAY 17TH.', '6.00 Tolley, watchman (and dog).', 'Nobody has signed out.']);
    assert.strictEqual(most, 1, 'at most one line at a time, got ' + most);
  });
});

// The HD voices: a pretend engine that makes a sentence every few milliseconds, faster than it is
// said, and sounds that last as long as they are. Each sentence once, one after another.
testLater('the HD voice says each sentence once, never two at the same time', function () {
  var win = pretend({}), t0 = Date.now(), sounds = [], now = function () { return (Date.now() - t0) / 1000; };
  win.WebAssembly = {}; win.BigInt64Array = function () {};
  win.caches = { has: function () { return Promise.resolve(true); }, open: function () { return Promise.resolve({ match: function () { return Promise.resolve({}); }, keys: function () { return Promise.resolve([]); } }); } };
  win.AudioContext = function () {
    Object.defineProperty(this, 'currentTime', { get: now }); this.state = 'running'; this.destination = {}; this.close = function () {};
    this.createGain = function () { return { gain: { value: 1 }, connect: function () {} }; };
    this.createBuffer = function (c, n, rate) { return { duration: n / rate, n: n, getChannelData: function () { return new Float32Array(n); } }; };
    this.createBufferSource = function () {
      var s = { connect: function () {}, start: function (t) { s.t = t; sounds.push(s); setTimeout(function () { if (s.onended) s.onended(); }, (t + s.buffer.duration - now()) * 1000); }, stop: function () {} };
      return s;
    };
  };
  win.Worker = function () {
    var me = this, n = 0;
    this.terminate = function () {};
    this.postMessage = function (m) {
      if (m.type === 'init') setTimeout(function () { me.onmessage({ data: { type: 'ready' } }); }, 2);
      if (m.type === 'synth') setTimeout(function () { me.onmessage({ data: { type: 'audio', id: m.id, pcm: new Float32Array(m.text.length * 40).fill(0.1), sampleRate: 22050 } }); }, 6 * ++n);
    };
  };
  var W = voiceIn(win), v = W.create({ workerUrl: 'w' }), lines = ['The rain had only just begun, and the lamp was still lit.', 'Somebody had left the door ajar.', 'You listen for a while.', 'Nothing moves in the house.'];
  v.set({ narr: true, engine: 'hd' });
  return later(30).then(function () { v.say(null, lines.join(' ')); return later(1500); }).then(function () {
    assert.deepStrictEqual(sounds.map(function (s) { return s.buffer.n; }), lines.map(function (l) { return l.length * 40; }));
    for (var i = 1; i < sounds.length; i++) assert.ok(sounds[i].t >= sounds[i - 1].t + sounds[i - 1].buffer.duration, 'sentence ' + (i + 1) + ' starts over the one before it');
    v.destroy();
  });
});

Promise.all(waiting).then(function () {
  console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
});
