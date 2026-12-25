/* Checks for the recording scripts and the recordings made from them.
 * Run: node tools/keepers-vo/test.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var S = require('./script.js');
var KV = require('../../txt/widgets/keepers/keepers-voice.js');
var CAST = require('./cast.json');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var stories = fs.readdirSync(path.join(__dirname, 'scripts')).filter(function (f) { return /\.txt$/.test(f); }).map(function (f) { return f.replace(/\.txt$/, ''); });
var loaded = {};
stories.forEach(function (id) { loaded[id] = S.load(id); });

test('directions and respellings never reach the game, and only they reach the voice', function () {
  var body = '[quiet] It was {1974|nineteen seventy-four}. [pause] Rune’s lamp, and Rune.\n[lower] Gone.';
  assert.strictEqual(S.shown(body), 'It was 1974. Rune’s lamp, and Rune.\nGone.');
  assert.strictEqual(S.spoken(body, [['Rune’s', '/ˈruːnəz/'], ['Rune', '/ˈruːnə/']]), '[quiet] It was nineteen seventy-four. [pause] /ˈruːnəz/ lamp, and /ˈruːnə/.\n[lower] Gone.');
  // a name is respelled as a word, not inside another word or a direction
  assert.strictEqual(S.spoken('[like Rune] Runes, Rune.', [['Rune', 'X']]), '[like Rune] Runes, X.');
  assert.strictEqual(S.words('“It’s 10.00 — CAKE!”'), 'its1000cake');
});

test('every script says the game’s own words, line for line', function () {
  assert.ok(stories.length > 0);
  stories.forEach(function (id) {
    var r = loaded[id];
    assert.deepStrictEqual(r.problems, [], id);
    if (S.some(id)) assert.ok(r.lines.length > 0 && r.lines.length < r.game.length / 4, id + ': its big scenes only');
    else assert.strictEqual(r.lines.length, r.game.length, id);
    r.lines.forEach(function (l) {
      assert.strictEqual(S.words(S.shown(l.body)), S.words(l.said), id + ' ' + l.key);
      assert.ok(/^\[[^\[\]]+\]/.test(l.text), id + ' ' + l.key + ': no opening direction');
      assert.ok(!/[{}|]/.test(l.text), id + ' ' + l.key + ': a respelling was left unresolved');
      assert.ok(!/<[a-z]/i.test(l.text), id + ' ' + l.key + ': markup the voice would read aloud');
    });
  });
});

test('a line that names the players is listed as “you” and “your partner”, and by name where the partner is the story’s own', function () {
  var linesOf = require('./lines.js').linesOf;
  var has = function (list, re) { return list.filter(function (l) { return re.test(l.said); }).length; };
  var a = linesOf('ambry'), p = linesOf('practice');
  assert.strictEqual(has(a, /green for you, red for your partner\./), 1);
  assert.strictEqual(has(a, /green for your partner, red for you\./), 1);
  assert.strictEqual(has(p, /Send Sam a signal now\.$/), 1);            // played alone, the partner is Sam
  assert.strictEqual(has(p, /Send your partner a signal now\.$/), 1);
  assert.strictEqual(has(p, /^Your partner is here\./), 1);           // said to the second trainee: never Sam
  assert.strictEqual(has(p, /^Sam is here\./), 0);
  assert.strictEqual(has(p, /You’re Sam/), 0);                        // the practice partner's own side is nobody's to hear
  // every wording of a lesson built in code is there, for whoever hears it
  assert.strictEqual(has(p, /It’s where you left it, in the /), 10);
  [a, p].forEach(function (list) {
    assert.strictEqual(list.named.length, 0);
    list.forEach(function (l) { assert.ok(!/[{}]|Aqxa|Bqxb|Robin|\bKit\b|Reporter (One|Two)|\bBea\b/.test(l.said), l.said); });
  });
});

test('everyone who speaks in a script has a voice', function () {
  stories.forEach(function (id) {
    var c = CAST[id];
    assert.ok(c && c.model && c.language === 'en', id);
    var ids = {};
    loaded[id].lines.forEach(function (l) {
      var v = c.voices[l.who || 'narrator'];
      assert.ok(v && /^[A-Za-z0-9]{20}$/.test(v.id) && v.name, id + ': ' + (l.who || 'narrator'));
      ids[l.who || 'narrator'] = v.id;
    });
    var all = Object.keys(ids).map(function (k) { return ids[k]; });
    assert.strictEqual(new Set(all).size, all.length, id + ': two speakers share a voice');
  });
});

test('a recorded story has a clip for every line, and none for lines it no longer has', function () {
  Object.keys(KV.REC).concat(Object.keys(KV.SCENES)).forEach(function (id) {
    assert.ok(loaded[id], id + ' has no script');
    var list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers', 'vo', id, 'index.json'), 'utf8')).clips;
    var keys = loaded[id].lines.map(function (l) { return l.key; });
    // lines still waiting for a take are named in the cast, so a gap is never a surprise
    var waiting = CAST[id].awaiting || [];
    waiting.forEach(function (k) { assert.ok(keys.indexOf(k) >= 0 && !list[k], id + ' ' + k + ': not a line awaiting a take'); });
    assert.deepStrictEqual(Object.keys(list).concat(waiting).sort(), keys.slice().sort(), id);
  });
});

test('a big scene is recorded whole, by the people cast for it', function () {
  Object.keys(KV.SCENES).forEach(function (id) {
    var who = KV.SCENES[id].who, cast = Object.keys(CAST[id].voices).filter(function (w) { return w !== 'narrator'; });
    assert.deepStrictEqual(cast.sort(), who.slice().sort(), id + ': SCENES and cast.json name different people');
    // a line of somebody quoted in the narration is no use without the narration around it: every
    // scene the story can tell is either all there, or not there at all
    var have = {}, used = {};
    loaded[id].lines.forEach(function (l) { have[l.key] = l.said; });
    loaded[id].game.scenes.forEach(function (ks) { if (ks.every(function (k) { return have[k]; })) ks.forEach(function (k) { used[k] = 1; }); });
    assert.deepStrictEqual(Object.keys(have).filter(function (k) { return !used[k]; }).map(function (k) { return k + ' ' + have[k].slice(0, 60); }), [], id + ': recorded, but in no scene that is all there');
  });
});

console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed' + (failed ? ', ' + failed + ' failed' : ''));
