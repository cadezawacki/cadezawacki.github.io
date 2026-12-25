#!/usr/bin/env node
/* Checks for the picture lists and what is in the game: node tools/keepers-images/test.js
 *   - IMAGES.txt, AVATARS.txt, WORLD.txt and FIXTURES.txt are what list.js, avatars.js, world.js and fixtures.js write today
 *   - no two pictures share a file name, even in different folders
 *   - SCENES.txt: a picture for every room of every story, and every variant’s condition is real
 *   - every picture in txt/widgets/keepers/img/index.json is one of the lists’ names, or another
 *     view of one (<name>_single, _inside, _empty …), and every view the world asks for is one build.py takes */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var HERE = __dirname, IMG = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'img');
var n = 0, bad = 0;
function ok(c, m) { n++; if (!c) { bad++; console.log('FAIL: ' + m); } }

[['list.js', 'IMAGES.txt'], ['avatars.js', 'AVATARS.txt'], ['world.js', 'WORLD.txt'], ['fixtures.js', 'FIXTURES.txt']].forEach(function (x) {
  var out = cp.execFileSync(process.execPath, [path.join(HERE, x[0])], { encoding: 'utf8' });
  var have = fs.readFileSync(path.join(HERE, x[1]), 'utf8');
  ok(out.trim() === have.trim(), x[1] + ' is up to date (node tools/keepers-images/' + x[0] + ' > tools/keepers-images/' + x[1] + ')');
});

var names = [], listed = {};
['IMAGES.txt', 'AVATARS.txt', 'WORLD.txt', 'FIXTURES.txt'].forEach(function (f) {
  listed[f] = (fs.readFileSync(path.join(HERE, f), 'utf8').match(/^[a-z]+\/(?:[a-z]+\/)?[a-z0-9_-]+(?=\.png — )/gm) || []);
  listed[f].forEach(function (k) { names.push(k); });
});
ok(names.length === new Set(names).size, 'every name is listed once');
// everybody in every story twice (painted, and in the game's own line), and every story's things and cover
var IDS = listed['IMAGES.txt'].filter(function (k) { return /^[a-z]+\/cover$/.test(k); }).map(function (k) { return k.split('/')[0]; });
var per = IDS.map(function (id) { var S = require(path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js')); return { id: id, people: Object.keys(S.npcs || {}).map(function (k) { return id + '/people/' + k; }), things: Object.keys(S.items || {}).map(function (k) { return id + '/things/' + k; }) }; });
var want = [].concat.apply([], per.map(function (x) { return x.people.concat(x.things); })), lost = want.filter(function (k) { return listed['IMAGES.txt'].indexOf(k) < 0; });
ok(IDS.length >= 9 && !lost.length, 'IMAGES.txt has every person and thing of its ' + IDS.length + ' stories: ' + lost.join(', '));
ok(listed['AVATARS.txt'].length === per.reduce(function (n, x) { return n + x.people.length; }, 1), 'AVATARS.txt has everybody, and the stranger: ' + listed['AVATARS.txt'].length);
// the partner a story plays for you is drawn or painted under the name the story gives (S.bot.face)
per.forEach(function (x) { var S = require(path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'keepers-story' + (x.id === 'ambry' ? '' : '-' + x.id) + '.js')); if (S.bot && S.bot.face) ok(listed['IMAGES.txt'].indexOf(x.id + '/people/' + S.bot.face) >= 0, x.id + '/people/' + S.bot.face + ' is listed'); });
ok(listed['WORLD.txt'].length > 600 && listed['WORLD.txt'].every(function (k) { return /^[a-z]+\/(things|pictures)\/w_[a-z0-9_]+$/.test(k); }), 'and every thing the open world adds: ' + listed['WORLD.txt'].length);
var avatarBase = names.filter(function (k) { return /\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
var others = names.filter(function (k) { return !/\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
ok(avatarBase.every(function (b) { return /-graphic$/.test(b) && others.indexOf(b) < 0; }), 'graphic portraits never share a file name with a painted picture');

// SCENES.txt: a picture for every room of every story, looking north, and its variants
(function () {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers');
  var lines = fs.readFileSync(path.join(HERE, 'SCENES.txt'), 'utf8').split('\n').filter(function (l) { return /^[a-z]+\/scenes\//.test(l); });
  var byStory = {}, keys = [];
  lines.forEach(function (l) {
    var m = /^([a-z]+)\/scenes\/([a-z0-9_]+)(?:-([a-z]+))?\.png — (?:when: ([^—]+?) — )?(.+)$/.exec(l);
    ok(!!m, 'SCENES.txt: a line is "<story>/scenes/<room>[-<variant>].png — [when: <condition> — ]<description>": ' + l.slice(0, 70));
    if (!m) return;
    keys.push(m[1] + '/scenes/' + m[2] + (m[3] ? '-' + m[3] : ''));
    (byStory[m[1]] = byStory[m[1]] || []).push({ room: m[2], v: m[3], when: m[4], text: m[5] });
  });
  keys.forEach(function (k) { names.push(k); });
  ok(Object.keys(byStory).sort().join() === IDS.slice().sort().join(), 'SCENES.txt: all ' + IDS.length + ' stories: ' + Object.keys(byStory).join(', '));
  Object.keys(byStory).forEach(function (id) {
    var files = [path.join(KP, 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js'), path.join(KP, 'keepers-world-' + id + '.js')];
    var st = require(files[0]), src = files.map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');
    var base = [], ls = byStory[id];
    ls.forEach(function (x) {
      var at = id + '/scenes/' + x.room + (x.v ? '-' + x.v : '');
      ok(!!st.rooms[x.room], at + ': ' + x.room + ' is a room of the story');
      ok(x.text.indexOf(' — ') < 0 && !/["']/.test(x.text.replace(/(\w)'(\w)/g, '$1$2')), at + ': no dash inside, curly quotes');
      if (!x.v) { ok(!x.when, at + ': a room’s own picture has no condition'); base.push(x.room); return; }
      ok(base.indexOf(x.room) >= 0 && x.text.indexOf('Same view as ' + x.room + '.png') === 0, at + ': follows its room and starts “Same view as ' + x.room + '.png”');
      ok(!!x.when, at + ': a variant has a condition');
      // every word of the condition is one the game knows, about something the story has
      String(x.when || '').trim().split(/\s+/).forEach(function (t) {
        t.split('|').forEach(function (a) {
          a = a.replace(/^!/, ''); var m;
          if (/^time:(night|dusk|dawn|day)$/.test(a) || a === 'lamp:lit' || /^ch(>=|<=|!=|=|<|>)\d+$/.test(a)) return;
          if ((m = /^solved:(\w+)$/.exec(a))) return ok(!!st.puzzles[m[1]], at + ': ' + a + ' is a puzzle of the story');
          if ((m = /^clue:(\w+)$/.exec(a))) return ok(!!st.clues[m[1]], at + ': ' + a + ' is a clue of the story');
          if ((m = /^(?:has|held|gone):(\w+)$/.exec(a))) return ok(!!st.items[m[1]], at + ': ' + a + ' is a thing of the story');
          if (/^clock(>=|<=|<|>)\d\d:\d\d$/.test(a)) return ok(!!st.evening, at + ': ' + a + ' needs a story with an evening');
          // a story that keeps its own account sets them in its code: f.n_named = 1, flags['al_' + who] = 1
          var head = a.replace(/_[^_]*$/, '_');
          if (/^[a-z0-9_]+$/.test(a) && (new RegExp('\\.' + a + '\\s*=[^=]').test(src) || new RegExp("\\['" + head + "' \\+ [\\w.\\[\\]]+\\]\\s*=[^=]").test(src))) return;
          // (or one it sets for whoever it is about: 'set:up_' + id)
          ok(/^[a-z0-9_]+$/.test(a) && (new RegExp('(^|[\\s\'"])set:' + a + '\\b').test(src) || src.indexOf('set:' + a.replace(/_[^_]*$/, '_') + "' + ") >= 0), at + ': ' + a + ' is a flag the story sets');
        });
      });
    });
    var rooms = Object.keys(st.rooms);
    ok(base.join() === rooms.join(), id + ': SCENES.txt has a picture for every room, in the story’s order: ' + rooms.filter(function (r) { return base.indexOf(r) < 0; }).join(', '));
  });
  ok(keys.length === new Set(keys).size, 'SCENES.txt: every name once');
  // build.py reads every variant's condition
  var py = fs.readFileSync(path.join(HERE, 'build.py'), 'utf8'), re = /^WHEN = re\.compile\(r'(.+)', re\.M\)$/m.exec(py);
  var WHEN = re && new RegExp(re[1].replace(/\(\?P<\w+>/g, '('), 'gm'), got = WHEN ? (fs.readFileSync(path.join(HERE, 'SCENES.txt'), 'utf8').match(WHEN) || []).length : -1;
  ok(got === lines.filter(function (l) { return / — when: /.test(l); }).length, 'build.py’s WHEN reads every variant’s condition: ' + got);
})();
ok(names.length === new Set(names).size, 'no room picture shares a name with another picture');

// another view of a thing, or the thing in another state, is named for it: <name>_<variant> (build.py's VARIANT)
var py = fs.readFileSync(path.join(HERE, 'build.py'), 'utf8'), vm = /^VARIANT = re\.compile\(r'(.+)'\)$/m.exec(py);
var VARIANT = vm ? new RegExp(vm[1].replace(/\(\?:/g, '(')) : null;
ok(!!VARIANT && VARIANT.test('single') && VARIANT.test('single_ticket') && VARIANT.test('inside') && !VARIANT.test('single_') && !VARIANT.test('night') && !VARIANT.test('x'), 'build.py names the views and states a thing can come in');
function viewOf(k) {
  for (var i = k.lastIndexOf('_'); i > 0; i = k.lastIndexOf('_', i - 1)) {
    var head = k.slice(0, i);
    if (names.indexOf(head) >= 0 && /\/(things|pictures)\//.test(head) && VARIANT && VARIANT.test(k.slice(i + 1))) return head;
  }
  return null;
}
ok(viewOf('practice/things/w_front_mints_single') === 'practice/things/w_front_mints' && viewOf('practice/things/w_front_teacup_single_saucer') === 'practice/things/w_front_teacup' && viewOf('practice/things/w_front_mints_night') === null && viewOf('practice/scenes/front_inside') === null, 'a view is told from a name');
var idx = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8')), views = 0;
Object.keys(idx.files || {}).forEach(function (k) { var v = names.indexOf(k) < 0 && viewOf(k); if (v) views++; ok(names.indexOf(k) >= 0 || !!v, 'img/index.json: ' + k + ' is a name in the lists, or another view of one'); });
// a thing that came only in other views stands in one of them: its own view, never a look into or
// out of it, and its bytes are counted once (under the view)
(function () {
  var stood = Object.keys(idx.files || {}).filter(function (k) { return idx.files[k].indexOf(k + '.') !== 0; });
  stood.forEach(function (k) {
    var f = idx.files[k].split('?')[0].replace(/\.webp$/, ''), v = f.slice(k.length + 1);
    ok(f.indexOf(k + '_') === 0 && /\/things\//.test(k) && /^(full|closed|free|folded|capped|upright|open|unfolded|partial|blank|single)$/.test(v) && idx.files[f] === idx.files[k] && !(k in (idx.bytes || {})),
      'img/index.json: ' + k + ' stands in its own view ' + v);
  });
  ok(stood.length > 40, 'the things with only other views stand in one: ' + stood.length);
})();
// the world gives a picture its states by these words (keepers-world.js looks and show, Light, Portions, forms)
(function () {
  var src = fs.readFileSync(path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'keepers-world.js'), 'utf8'), used = {};
  (src.match(/\b(?:show\(c, |looks\(S\) \{[^\n]*?)\[[^\]]*\]/g) || []).forEach(function (x) { (x.slice(x.lastIndexOf('[')).match(/'([a-z_]+)'/g) || []).forEach(function (w) { used[w.slice(1, -1)] = 1; }); });
  ['free', 'upright'].forEach(function (w) { used[w] = 1; });
  var miss = Object.keys(used).filter(function (w) { return w !== 'back' ? !(VARIANT && VARIANT.test(w)) : false; });
  ok(Object.keys(used).length > 10 && !miss.length, 'every look and view the world asks for is a variant build.py takes: ' + miss.join(', '));
})();

// block.js asks for what is on the lists and not in the game, once each, and for nothing else
(function () {
  var B = require('./block.js'), t = B.block([], true), asked = t.match(/^[a-z]+\/(?:[a-z]+\/)?[a-z0-9_-]+(?=\.png — )/gm) || [];
  // (a drawing that stands in for a painting is still asked for, as long as it is the drawing that is there)
  var drawn = {}; B.drawn().forEach(function (d) { ok(/^[a-z]+\/cover$/.test(d[0]) && names.indexOf(d[0]) >= 0 && idx.files[d[0]], 'DRAWN.txt: ' + d[0] + ' is a cover on the lists and in the game'); if (idx.bytes[d[0]] === d[1]) drawn[d[0]] = 1; });
  var due = names.filter(function (k) { return (!idx.files[k] || drawn[k]) && /^(?!shared)[a-z]+\/(cover$|people\/|things\/(?!w_)|scenes\/)/.test(k) && (listed['IMAGES.txt'].indexOf(k) >= 0 || /\/scenes\//.test(k)); });
  ok(asked.length === new Set(asked).size && asked.slice().sort().join() === due.sort().join(), 'block.js asks for what is missing: ' + asked.length + ' of ' + due.length);
  // a room painted again comes after its first picture, and none of the game's own conditions are in the text
  var again = t.split('\n').filter(function (l) { return / — Same view as /.test(l); });
  ok(!/ — when: /.test(t) && again.every(function (l) { var m = /^(\S+\/)\S+ — Same view as (\S+?\.png)/.exec(l), at = m ? t.indexOf('\n' + m[1] + m[2] + ' — ') : -1; return m && (at < 0 ? idx.files[(m[1] + m[2]).replace(/\.png$/, '')] : at < t.indexOf('\n' + l)); }), 'block.js: a changed room comes after the room itself');
  ok(B.block([], false, 'main').indexOf('Same view as') < 0 && B.block([], false, 'changed').split('\n').filter(function (l) { return /\.png — /.test(l); }).length === again.length, 'block.js --main and --changed share the pictures out');
})();

console.log('keepers-images: ' + (bad ? bad + ' of ' + n + ' checks FAILED' : 'ok — ' + n + ' checks'));
process.exit(bad ? 1 : 0);
