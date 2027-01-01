#!/usr/bin/env node
/* Checks for the picture lists and what is in the game: node tools/keepers-images/test.js
 *   - IMAGES.txt, AVATARS.txt, WORLD.txt and FIXTURES.txt are what list.js, avatars.js, world.js and fixtures.js write today
 *   - no two pictures share a file name, even in different folders
 *   - SCENES.txt: a picture for every room of every story, and every variant’s condition is real
 *   - BORROWED.txt: what a story shows of another's is there, and nobody is asked to paint it again
 *   - STATES.txt: every thing that looks different later is one of the lists’, and every condition is real
 *   - MOMENTS.txt: a picture for every chapter and every ending of every story, under its title
 *   - the clocks whose hands the game puts on (story.dials): every dial is in a picture there is, and measured in it
 *   - every picture in txt/widgets/keepers/img/index.json is one of the lists’ names, or another
 *     view of one (<name>_single, _inside, _empty …), and every view the world asks for is one build.py takes */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var LENT = require('./borrowed.js');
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
// (what a story borrows is on no list to be painted: it goes by its second name all the same)
var lent = Object.keys(LENT.all).filter(function (k) { return LENT.paid(k) && !/\/scenes\//.test(k); }), second = lent.filter(function (k) { return names.indexOf(k) < 0; });
ok(lent.every(function (k) { return ['IMAGES.txt', 'AVATARS.txt', 'WORLD.txt'].every(function (f) { return listed[f].indexOf(k) < 0; }); }), 'what is borrowed is not asked for');
// everybody in every story twice (painted, and in the game's own line), and every story's things and cover
var IDS = listed['IMAGES.txt'].filter(function (k) { return /^[a-z]+\/cover$/.test(k); }).map(function (k) { return k.split('/')[0]; });
var per = IDS.map(function (id) { var S = require(path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js')); return { id: id, people: Object.keys(S.npcs || {}).map(function (k) { return id + '/people/' + k; }), things: Object.keys(S.items || {}).map(function (k) { return id + '/things/' + k; }) }; });
var want = [].concat.apply([], per.map(function (x) { return x.people.concat(x.things); })), lost = want.filter(function (k) { return listed['IMAGES.txt'].indexOf(k) < 0 && !LENT.paid(k); });
ok(IDS.length >= 9 && !lost.length, 'IMAGES.txt has every person and thing of its ' + IDS.length + ' stories: ' + lost.join(', '));
ok(listed['AVATARS.txt'].length === per.reduce(function (n, x) { return n + x.people.filter(function (k) { return !LENT.paid(k.replace('/people/', '/avatars/') + '-graphic'); }).length; }, 1), 'AVATARS.txt has everybody, and the stranger: ' + listed['AVATARS.txt'].length);
// the partner a story plays for you is drawn or painted under the name the story gives (S.bot.face)
per.forEach(function (x) { var S = require(path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'keepers-story' + (x.id === 'ambry' ? '' : '-' + x.id) + '.js')); if (S.bot && S.bot.face) ok(listed['IMAGES.txt'].indexOf(x.id + '/people/' + S.bot.face) >= 0, x.id + '/people/' + S.bot.face + ' is listed'); });
ok(listed['WORLD.txt'].length > 600 && listed['WORLD.txt'].every(function (k) { return /^[a-z]+\/(things|pictures)\/w_[a-z0-9_]+$/.test(k); }), 'and every thing the open world adds: ' + listed['WORLD.txt'].length);
var avatarBase = names.filter(function (k) { return /\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
var others = names.filter(function (k) { return !/\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
ok(avatarBase.every(function (b) { return /-graphic$/.test(b) && others.indexOf(b) < 0; }), 'graphic portraits never share a file name with a painted picture');
second.forEach(function (k) { names.push(k); });

// every word of a condition is one the game knows, about something the story has (src: its code)
function realCond(st, src, when, at) {
  String(when || '').trim().split(/\s+/).forEach(function (t) {
    t.split('|').forEach(function (a) {
      a = a.replace(/^!/, ''); var m;
      if (/^time:(night|dusk|dawn|day)$/.test(a) || a === 'lamp:lit' || /^ch(>=|<=|!=|=|<|>)\d+$/.test(a)) return;
      if ((m = /^solved:(\w+)$/.exec(a))) return ok(!!st.puzzles[m[1]], at + ': ' + a + ' is a puzzle of the story');
      if ((m = /^clue:(\w+)$/.exec(a))) return ok(!!st.clues[m[1]], at + ': ' + a + ' is a clue of the story');
      if ((m = /^(?:has|held|gone):(\w+)$/.exec(a))) return ok(!!st.items[m[1]], at + ': ' + a + ' is a thing of the story');
      if ((m = /^at:(\w+):(\w+)$/.exec(a))) return ok(!!st.items[m[1]] && !!st.rooms[m[2]], at + ': ' + a + ' is a thing and a room of the story');
      if ((m = /^in:(\w+)$/.exec(a))) return ok(!!st.rooms[m[1]], at + ': ' + a + ' is a room of the story');
      if ((m = /^fired:(\w+)$/.exec(a))) return ok(src.indexOf("once: '" + m[1] + "'") >= 0 || src.indexOf('fire:' + m[1]) >= 0, at + ': ' + a + ' is something that happens once in the story');
      if ((m = /^here:(\w+)$/.exec(a))) return ok(!!st.npcs[m[1]], at + ': ' + a + ' is somebody of the story');
      if ((m = /^count:(\w+)(?:>=|<=|!=|=|<|>)\d+$/.exec(a))) return ok(new RegExp('(^|[\\s\'"])(?:tally|counts?):' + m[1] + '(?=[\\s\'":]|$)|\\bcounts\\.' + m[1] + '\\s*=(?!=)', 'm').test(src), at + ': ' + a + ' is something the story counts');
      if (/^clock(>=|<=|<|>)\d\d:\d\d$/.test(a)) return ok(!!st.evening, at + ': ' + a + ' needs a story with an evening');
      // a story that keeps its own account sets them in its code: f.n_named = 1, flags['al_' + who] = 1
      var head = a.replace(/_[^_]*$/, '_');
      if (/^[a-z0-9_]+$/.test(a) && (new RegExp('\\.' + a + '\\s*=[^=]').test(src) || new RegExp("\\['" + head + "' \\+ [\\w.\\[\\]]+\\]\\s*=[^=]").test(src))) return;
      // (or one it sets for whoever it is about: 'set:up_' + id)
      ok(/^[a-z0-9_]+$/.test(a) && (new RegExp('(^|[\\s\'"])set:' + a + '\\b').test(src) || src.indexOf('set:' + a.replace(/_[^_]*$/, '_') + "' + ") >= 0), at + ': ' + a + ' is a flag the story sets');
    });
  });
}
function codeOf(id) {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers');
  return [path.join(KP, 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js'), path.join(KP, 'keepers-world-' + id + '.js')].map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');
}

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
      realCond(st, src, x.when, at);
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

// STATES.txt: for how long a thing's picture is right, and how it looks later
(function () {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers'), all = fs.readFileSync(path.join(HERE, 'STATES.txt'), 'utf8'), own = {}, vars = {};
  var lines = all.split('\n').filter(function (l) { return /^[a-z]+\/things\//.test(l); });
  lines.forEach(function (l) {
    var w = /^(([a-z]+)\/things\/([a-z0-9_]+)) while (\S.*)$/.exec(l), v = w ? null : /^(([a-z]+)\/things\/([a-z0-9_]+))-([a-z]+)\.png — when: ([^—]+?) — (.+)$/.exec(l), m = w || v;
    ok(!!m, 'STATES.txt: a line is "<story>/things/<thing> while <condition>" or "<story>/things/<thing>-<variant>.png — when: <condition> — <description>": ' + l.slice(0, 70));
    if (!m) return;
    var at = m[1] + (v ? '-' + v[4] : '');
    ok(names.indexOf(m[1]) >= 0, at + ': ' + m[3] + ' is a thing in the lists');
    ok(IDS.indexOf(m[2]) >= 0, at + ': one of the stories');
    ok(!(w ? own : vars)[at], at + ': once'); (w ? own : vars)[at] = 1;
    realCond(require(path.join(KP, 'keepers-story' + (m[2] === 'ambry' ? '' : '-' + m[2]) + '.js')), codeOf(m[2]), w ? w[4] : v[5], at);
    if (v) ok(v[6].indexOf('Same thing as ' + v[3] + '.png, changed: ') === 0 && v[6].indexOf(' — ') < 0 && !/["']/.test(v[6]), at + ': starts “Same thing as ' + v[3] + '.png, changed: ”, no dash inside, curly quotes');
  });
  Object.keys(vars).forEach(function (k) { names.push(k); });
  ok(Object.keys(own).length > 15 && Object.keys(vars).length > 5, 'STATES.txt: ' + Object.keys(own).length + ' things that change, ' + Object.keys(vars).length + ' pictures of how they look then');
  ok(names.length === new Set(names).size, 'STATES.txt: no name twice');
  // build.py reads each of them
  var py = fs.readFileSync(path.join(HERE, 'build.py'), 'utf8');
  [['WHEN', Object.keys(vars).length], ['WHILE', Object.keys(own).length]].forEach(function (x) {
    var re = new RegExp('^' + x[0] + " = re\\.compile\\(r'(.+)', re\\.M\\)$", 'm').exec(py), got = re ? (all.match(new RegExp(re[1], 'gm')) || []).length : -1;
    ok(got === x[1], 'build.py’s ' + x[0] + ' reads every line of STATES.txt: ' + got + ' of ' + x[1]);
  });
  // and the game's list has them, for the pictures there are
  var idx = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8')), miss = Object.keys(own).concat(Object.keys(vars)).filter(function (k) { return idx.files[k] && !(idx.when || {})[k]; });
  ok(!miss.length, 'img/index.json has their conditions: ' + miss.join(', '));
})();

// MOMENTS.txt: every chapter and every ending of every story, in order, under its own title
(function () {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers'), by = {}, close = 0;
  fs.readFileSync(path.join(HERE, 'MOMENTS.txt'), 'utf8').split('\n').filter(function (l) { return /^[a-z]+\/(moments|closeups)\//.test(l); }).forEach(function (l) {
    var m = /^([a-z]+)\/(moments|closeups)\/([a-z0-9_-]+)\.png — ([^:]+): (.+)$/.exec(l.replace(/ — when: [^—]+ — /, ' — '));
    ok(!!m && m[5].indexOf(' — ') < 0 && !/["']/.test(l), 'MOMENTS.txt: a line is "<story>/moments/<name>.png — <title>: <description>", no dash inside, curly quotes: ' + l.slice(0, 60));
    if (!m) return;
    names.push(m[1] + '/' + m[2] + '/' + m[3]);
    if (m[2] === 'closeups') { close++; return; }
    (by[m[1]] = by[m[1]] || []).push(m[3] + '|' + m[4]);
  });
  IDS.forEach(function (id) {
    var S = require(path.join(KP, 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js'));
    var want = S.chapters.map(function (c, i) { return 'chapter-' + i + '|' + c.title; }).concat((S.choices && S.choices.options || []).map(function (o) { return 'end-' + o.id + '|' + o.label; }));
    ok((by[id] || []).join('\n') === want.join('\n'), id + ': MOMENTS.txt has its chapters and endings, in order, by their titles');
  });
  ok(close >= 1 && names.length === new Set(names).size, 'MOMENTS.txt: every name once');
})();

// the clocks painted without hands: a story's dials say where they are, and what time it is on them
(function () {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers'), have = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8')).files, seen = 0;
  var pt = function (p) { return Array.isArray(p) && p.length === 2 && p.every(function (v) { return typeof v === 'number' && isFinite(v); }); };
  var called = {}, HAS = /seen from behind|with a single hand\b/;   // what the lists call a thing (one that is painted from behind, or with a hand of its own, wants no other)
  ['IMAGES.txt', 'WORLD.txt', 'FIXTURES.txt'].forEach(function (f) { var re = /^([a-z]+\/things\/[a-z0-9_]+)\.png — ([^:(]+)(.*)$/gm, t = fs.readFileSync(path.join(HERE, f), 'utf8'), m; while ((m = re.exec(t))) if (!HAS.test(m[3])) called[m[1]] = m[2].trim(); });
  var clocks = function (id) { return Object.keys(called).filter(function (k) { return k.indexOf(id + '/') === 0 && /\b(clock|watch|wristwatch|dial)$/i.test(called[k]); }); };
  IDS.forEach(function (id) {
    var S = require(path.join(KP, 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js')), D = S.dials;
    if (!D) return;
    ok(Object.keys(D).every(function (k) { return k === 'at' || k === 'time'; }) && (!D.time || typeof D.time === 'function'), id + ': dials are where they are and what time it is');
    Object.keys(D.at).forEach(function (k) {
      var d = D.at[k], at = id + ': the dial in ' + k, big = /^scenes\//.test(k); seen++;
      ok(names.indexOf(id + '/' + k) >= 0 && !!have[id + '/' + k], at + ' is in a picture there is');
      if (typeof d === 'string') { ok(d !== k && !!D.at[d] && typeof D.at[d] === 'object' && k.indexOf(d + '-') === 0, at + ' is as in ' + d + ', which is measured, and is the same place'); return; }
      ok(d.w === (big ? 960 : 480) && d.h === (big ? 640 : 480), at + ': the picture’s own size');
      ok(pt(d.c) && Object.keys(d).every(function (x) { return ['w', 'h', 'c', 'up', 'side', 'n', 'look', 'fat', 'long', 'marks', 'face'].indexOf(x) >= 0; }) && (!d.face || (d.face.length === 2 && d.face.every(function (x) { return /^#[0-9a-f]{6}$/.test(x); }) && !!d.marks && !d.n)) && /^(iron|cherry|shadow)$/.test(d.look) && [undefined, 'strokes', 'roman'].indexOf(d.marks) >= 0, at + ' says what it may');
      if (d.n) {
        ok(!d.up && !d.side && !d.marks && Object.keys(d.n).length > 1 && Object.keys(d.n).every(function (x) { return +x >= 1 && +x <= 12 && pt(d.n[x]) && d.n[x][0] > 0 && d.n[x][0] < d.w && d.n[x][1] > 0 && d.n[x][1] < d.h; }), at + ': its numbers are in the picture');
        // round they go, one way
        var a = Object.keys(d.n).map(Number).sort(function (p, q) { return p - q; }).filter(function (x) { return d.n[x + 1]; }).map(function (x) { var p = d.n[x], q = d.n[x + 1]; return (p[0] - d.c[0]) * (q[1] - d.c[1]) - (p[1] - d.c[1]) * (q[0] - d.c[0]); });
        ok(a.length > 0 && (a.every(function (v) { return v > 0; }) || a.every(function (v) { return v < 0; })), at + ': its numbers go round');
      } else {
        ok(pt(d.up) && pt(d.side) && d.up[1] < 0 && Math.abs(d.up[0] * d.side[1] - d.up[1] * d.side[0]) > 0.7 * Math.hypot(d.up[0], d.up[1]) * Math.hypot(d.side[0], d.side[1]), at + ': XII is up, III to one side');
        ok([d.up, [-d.up[0], -d.up[1]], d.side, [-d.side[0], -d.side[1]]].every(function (v) { var x = d.c[0] + v[0], y = d.c[1] + v[1]; return x >= 0 && x <= d.w && y >= 0 && y <= d.h; }), at + ' is inside it');
      }
    });
    // a clock of that story that has a picture by now must be measured in it
    ok(clocks(id).length > 1, id + ': has clocks: ' + clocks(id).join(', '));
    clocks(id).filter(function (k) { return have[k]; }).forEach(function (k) { ok(!!D.at[k.slice(id.length + 1)], k + ' (' + called[k] + ') has a picture now: its dial wants measuring (dials.at)'); });
  });
  ok(seen > 8, 'dials that are measured: ' + seen);
})();

// something with nothing to paint (a number to ring) borrows the picture of something in the same room
(function () {
  var KP = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers'), have = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8')).files, seen = 0;
  IDS.forEach(function (id) {
    var F = require(path.join(KP, 'keepers-story' + (id === 'ambry' ? '' : '-' + id) + '.js')).features || {};
    Object.keys(F).forEach(function (k) {
      var l = F[k].like; if (!l) return; seen++;
      ok(!!F[l] && F[l].room === F[k].room && !!have[id + '/things/' + l] && names.indexOf(id + '/things/' + k) < 0, id + ': ' + k + ' looks like ' + l + ', which is there, has a picture, and is not asked for twice');
    });
  });
  ok(seen >= 2, 'things that borrow a picture: ' + seen);
})();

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
  var stood = Object.keys(idx.files || {}).filter(function (k) { return idx.files[k].indexOf(k + '.') !== 0 && !(LENT.all[k] && idx.files[k] === idx.files[LENT.all[k]]); });
  stood.forEach(function (k) {
    var f = idx.files[k].split('?')[0].replace(/\.webp$/, ''), v = f.slice(k.length + 1);
    ok(f.indexOf(k + '_') === 0 && /\/things\//.test(k) && /^(full|closed|free|folded|capped|upright|open|unfolded|partial|blank|single)$/.test(v) && idx.files[f] === idx.files[k] && !(k in (idx.bytes || {})),
      'img/index.json: ' + k + ' stands in its own view ' + v);
  });
  ok(stood.length > 40, 'the things with only other views stand in one: ' + stood.length);
})();
// BORROWED.txt: the picture is there, or is asked for where it comes from; both names lead to one file, and a scene keeps
// its condition
(function () {
  var src = fs.readFileSync(path.join(HERE, 'BORROWED.txt'), 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }), seen = {}, waits = 0;
  src.forEach(function (l) {
    var m = /^(([a-z]+)\/([a-z]+)\/[a-z0-9_-]+) = (([a-z]+)\/([a-z]+)\/[a-z0-9_-]+)(?: when (.+))?$/.exec(l);
    ok(!!m && m[1] !== m[4] && m[3] === m[6], 'BORROWED.txt: a line is "<story>/<kind>/<name> = <story>/<the same kind>/<another name> [when <condition>]": ' + l);
    if (!m) return;
    ok(!seen[m[1]], m[1] + ': borrowed once'); seen[m[1]] = 1;
    ok(!LENT.all[m[4]] && (!!idx.files[m[4]] || names.indexOf(m[4]) >= 0), m[1] + ': ' + m[4] + ' is a picture there is, or one that is asked for, and not borrowed itself');
    var own = idx.files[m[1]] && idx.files[m[1]].indexOf(m[1] + '.') === 0;
    if (!idx.files[m[4]]) { waits++; ok(own || !idx.files[m[1]], m[1] + ' waits for ' + m[4]); return; }
    ok(!!idx.files[m[1]], m[1] + ' is in the game’s list (python3 tools/keepers-images/build.py --index)');
    ok(own || idx.files[m[1]] === idx.files[m[4]], m[1] + ' is the same file as ' + m[4]);
    if (m[7] && !own) ok((idx.when || {})[m[1]] === m[7], m[1] + ' has its condition: ' + m[7]);
  });
  ok(src.length > 30 && waits < src.length / 2, 'pictures shown in two stories: ' + src.length + ', ' + waits + ' of them still to be painted');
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
  var B = require('./block.js'), all = Object.keys(B.GROUPS), ask = function (t) { return t.match(/^[a-z]+\/(?:[a-z]+\/)?[a-z0-9_-]+(?=\.png — )/gm) || []; };
  // (a picture that stands in for a painting is still asked for, as long as it is the stand-in that is there)
  var drawn = {}; B.drawn().forEach(function (d) { ok(names.indexOf(d[0]) >= 0 && idx.files[d[0]], 'DRAWN.txt: ' + d[0] + ' is on the lists and in the game'); if (idx.bytes[d[0]] === d[1]) drawn[d[0]] = 1; });
  // (nor for what FIXTURES.txt says is painted already: a map on the wall is there as the picture you look at, a drawer as the open one)
  var there = {}, under = false;
  fs.readFileSync(path.join(HERE, 'FIXTURES.txt'), 'utf8').split('\n').forEach(function (l) {
    if (/^(--|==) /.test(l)) { under = /painted already/.test(l); return; }
    var m = under && /^([a-z]+\/things\/[a-z0-9_-]+)\.png — /.exec(l); if (!m) return;
    var k = m[1], as = [k, k.replace('/things/', '/pictures/')].concat(Object.keys(idx.files).filter(function (x) { return x.indexOf(k + '_') === 0; })).filter(function (x) { return idx.files[x]; });
    ok(as.length, 'FIXTURES.txt: ' + k + ' is painted already, one way or another');
    if (!drawn[k]) there[k] = 1;
  });
  // (nor under a second name for what is asked for under its first)
  var due = names.filter(function (k) { return (!idx.files[k] || drawn[k]) && !there[k] && !LENT.paid(k) && !/^shared\//.test(k); });
  var got = {}, t = '', once = [];
  all.forEach(function (g) { got[g] = B.block([], [g]); once = once.concat(ask(got[g])); });
  ok(once.length === new Set(once).size && once.slice().sort().join() === due.slice().sort().join(), 'block.js: the groups together ask for everything that is missing, once: ' + once.length + ' of ' + due.length);
  t = B.block([], all);
  ok(ask(t).sort().join() === due.slice().sort().join(), 'block.js --all asks for the same');
  var again = got.changed.split('\n').filter(function (l) { return /\.png — /.test(l); });
  ok(!/ — when: /.test(t) && again.every(function (l) { return / — Same view as (?:\S+\.png(?: \(open \S+\.png\))?|https:\S+\.webp(?: \(open \S+\.png\))?), /.test(l); }) && got.main.indexOf('Same view as') < 0, 'block.js: a changed room is asked for as a change of its room, without the game’s own condition');
  // (a room that was corrected after it had been painted is changed as the game has it)
  var web = t.match(/https:\S+\/img\/\S+\.webp/g) || [];
  ok(web.every(function (u) { return idx.files[u.replace(/^.*\/img\/|\.webp$/g, '')]; }), 'block.js: the pictures it links to are in the game: ' + web.length);
  ok(ask(B.block(['nutshell'], all)).every(function (k) { return k.indexOf('nutshell/') === 0; }) && ask(B.block(['nutshell'], all)).length === due.filter(function (k) { return k.indexOf('nutshell/') === 0; }).length, 'block.js: one story alone');
  // the objects that come first: what the game has only an icon or a wrong picture for, and what changes later; the others don’t say any of that
  var early = got.first.split('\n').filter(function (l) { return /^[a-z]+\/things\//.test(l); });
  ok(early.length === ask(got.first).length && ['things', 'furniture', 'small'].every(function (g) { return !/ \((?:place, )?again\): | — Same thing as /.test(got[g]); }), 'block.js --first: all that is to be painted anew, and all later states: ' + early.length);
  // (and what an image maker is told to open has to be there under that name)
  var KEPT = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'img'), open = function (x) { return (x.match(/^-- [a-z]+\/scenes\/[a-z0-9_-]+(?=\.png)/gm) || []).map(function (l) { return l.slice(3); }).concat((x.match(/^[a-z]+\/[a-z]+\/\S+\.png — Same (?:view|thing) as [a-z0-9_-]+(?=\.png)/gm) || []).map(function (l) { return l.replace(/^([a-z]+\/[a-z]+\/).* as /, '$1'); })); };
  var gone = open(t).filter(function (k, i, a) { return a.indexOf(k) === i && !fs.existsSync(path.join(KEPT, k + '.webp')); });
  ok(open(t).length > 50 && !gone.length, 'block.js: every painting a heading or a change names is in the game: ' + gone.join(', '));
  ok((got.first.match(/^-- .*$/gm) || []).every(function (l, i, a) { var m = /^-- the same room \((\S+)\.png\)/.exec(l); return !m || (i && a[i - 1].indexOf('/scenes/' + m[1] + '.png') > 0); }), 'block.js: “the same room” only right after that room');
  var turn = (B.block(['vanishing', 'ambry', 'knell'], all).match(/^(?:vanishing|ambry|knell)(?=\/)/gm) || []).filter(function (s, i, a) { return s !== a[i - 1]; }).join(' ');
  ok(/^(?:vanishing ?)?(?:ambry ?)?(?:knell ?)?(?:vanishing ?)?(?:ambry ?)?(?:knell ?)?$/.test(turn), 'block.js: the stories come in the order they are asked for, each in one piece, and once more in the flat portraits: ' + turn);
  ok(all.every(function (g) { var h = got[g].match(/^== .*$/gm) || []; return h.length === new Set(h).size; }) && (t.split('FROM HERE ON')[0].match(/^== .*$/gm) || []).every(function (h, i, a) { return a.indexOf(h) === i; }), 'block.js: one heading for every story');
  // what a story shows of another comes along with it, as long as nobody has painted it; and a sentence is said where a line needs it
  var of = function (s) { return Object.keys(LENT.all).filter(function (k) { return k.split('/')[0] === s; }).map(function (k) { return LENT.all[k]; }).filter(function (k) { return k.split('/')[0] !== s && due.indexOf(k) >= 0; }); };
  ['knell', 'quartet'].forEach(function (s) {
    var want = due.filter(function (k) { return k.split('/')[0] === s; }).concat(of(s));
    ok(ask(B.block([s], all)).sort().join() === want.filter(function (k, i) { return want.indexOf(k) === i; }).sort().join(), 'block.js ' + s + ': the story, and what it shows of others');
  });
  all.forEach(function (g) {
    var x = got[g], lines = x.split('\n').filter(function (l) { return /^[a-z]+\/\S+\.png/.test(l) || /^-- /.test(l); }).join('\n');
    [['Before each group', /^-- /m], ['“Same thing as”', / — Same thing as /], ['(again)', / \((?:place, )?again\)(?:: | ·)/], ['(place)', / \(place(?:, again)?\): /], ['(animal)', / \(animal\): /]].forEach(function (y) { ok((x.split('\n== ')[0].indexOf(y[0]) >= 0) === y[1].test(lines), 'block.js --' + g + ' says what ' + y[0] + ' means where a line needs it, and only there'); });
  });
  // SKETCH.txt: the changed rooms the game draws itself until then
  var sk = fs.readFileSync(path.join(HERE, 'SKETCH.txt'), 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; });
  ok(sk.every(function (k) { return names.indexOf(k) >= 0 && /\/scenes\/[a-z0-9_]+-[a-z]+$/.test(k); }), 'SKETCH.txt: changed rooms on the list');
  ok(Object.keys(idx.miss || {}).sort().join() === sk.filter(function (k) { return !idx.files[k] && idx.files[k.replace(/-[a-z]+$/, '')]; }).sort().join(), 'img/index.json: “miss” is what SKETCH.txt says and is not painted');
})();

console.log('keepers-images: ' + (bad ? bad + ' of ' + n + ' checks FAILED' : 'ok — ' + n + ' checks'));
process.exit(bad ? 1 : 0);
