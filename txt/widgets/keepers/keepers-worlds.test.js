/* Every story's world file (keepers-world-<id>.js), held to the same bar.
 *   node keepers-worlds.test.js
 * The file is well formed, every thing in it can be looked at, touched and picked up without
 * a wrong word, every person the story has is filled in, and its people answer in their own
 * words: a spoken line ("@who: …") stands at the start of a line and is one of the story's people
 * (a recorded story has a clip for each of them: tools/keepers-vo/test.js). */
'use strict';
var fs = require('fs'), path = require('path');
var E = require('./keepers-engine.js');
var WL = require('./keepers-world.js');
var K = require('./keepers-testkit.js');
var t = K.tester();
var ok = t.ok;

var IDS = ['ambry', 'practice', 'numbers', 'aurelia', 'beacon', 'deadair', 'linden', 'vigil'];
var ODD = /undefined|NaN|\[object|\bnull\b|  +|\b(a|an|the) (a|an|the|some)\b|\.\.(?!\.)|\s[.,;]/;
var VERBS = ['examine', 'feel', 'smell', 'take'];
var t0 = { ok: function () {} };

IDS.forEach(function (id) {
  var storyFile = id === 'ambry' ? './keepers-story.js' : './keepers-story-' + id + '.js', worldFile = path.join(__dirname, 'keepers-world-' + id + '.js');
  ok(fs.existsSync(worldFile), id + ': has a world file');
  if (!fs.existsSync(worldFile)) return;
  var STORY = require(storyFile), DATA = require(worldFile);
  ok(DATA && DATA.implicit === false, id + ': the world is written out, not guessed (implicit: false)');
  var errs = WL.lint(STORY, DATA);
  ok(!errs.length, id + ': lint: ' + errs.slice(0, 4).join(' | '));
  // its own verbs are ones the game knows
  Object.keys(DATA.rooms || {}).forEach(function (rid) {
    ok(!!STORY.rooms[rid], id + ': rooms.' + rid + ' is a room of the story');
    var th = DATA.rooms[rid].things || {};
    Object.keys(th).forEach(function (k) { Object.keys((th[k] && th[k].verbs) || {}).forEach(function (v) { ok(!!E.verbs[v], id + ': rooms.' + rid + '.' + k + '.verbs.' + v + ' is a verb'); }); });
  });
  Object.keys(DATA.people || {}).forEach(function (nid) {
    ok(!!STORY.npcs[nid], id + ': people.' + nid + ' is somebody in the story');
    Object.keys(DATA.people[nid].react || {}).forEach(function (v) { ok(!!E.verbs[v], id + ': people.' + nid + '.react.' + v + ' is a verb'); });
  });
  // every room is placed, and everybody is somebody
  Object.keys(STORY.rooms).forEach(function (rid) { ok(!!(DATA.rooms && DATA.rooms[rid] && DATA.rooms[rid].terrain), id + ': ' + rid + ' has a terrain'); });
  Object.keys(STORY.npcs).forEach(function (nid) {
    var p = (DATA.people || {})[nid];
    ok(!!p, id + ': ' + nid + ' is filled in');
    if (!p) return;
    ok(typeof p.role === 'string' && p.role.length > 2, id + ': ' + nid + ' has a role');
    ok(typeof p.attitude === 'number' && Math.abs(p.attitude) <= 2, id + ': ' + nid + ' has an opinion to start from');
    var others = Object.keys(STORY.npcs).filter(function (o) { return o !== nid; });
    var known = others.filter(function (o) { return p.knows && p.knows[o]; });
    ok(!others.length || known.length >= Math.min(others.length, 2), id + ': ' + nid + ' knows the others (' + known.length + ' of ' + others.length + ')');
  });
  // its spoken lines are its people's, each on a line of its own, unquoted
  var src = fs.readFileSync(worldFile, 'utf8'), bad = [];
  (src.match(/@[a-z0-9_]+:[^\n'\\]*/g) || []).forEach(function (m) { var w = m.match(/^@([a-z0-9_]+):/)[1]; if (!STORY.npcs[w]) bad.push(m.slice(0, 40)); });
  (src.match(/[^'n]\s*@[a-z0-9_]+:/g) || []).forEach(function (m) { bad.push('mid-line ' + m.trim().slice(0, 40)); });
  (src.match(/@[a-z0-9_]+:\s*[“"]/g) || []).forEach(function (m) { bad.push('quoted ' + m); });
  ok(!bad.length, id + ': spoken lines name the story’s people, open a line, and are not in quotes: ' + bad.slice(0, 3).join(' | '));
  // every thing can be looked at, touched, smelled and picked up
  var G = new E.Game(STORY, { debug: true, world: DATA }), W = G.world, st = G.story, n = 0, hidden = 0;
  Object.keys(STORY.rooms).forEach(function (rid) {
    var ids = Object.keys(st.items).concat(Object.keys(st.features)).filter(function (x) { var e = st.items[x] || st.features[x], th = e.w && W.thing(x); return th && th.o.room === rid && !/^w__/.test(x) && th.o.key; });
    ids.forEach(function (tid) {
      var th = W.thing(tid), s = new K.Session(STORY, t0, { world: DATA });
      s.g.state.p.A.room = rid;
      if (st.items[tid] && s.g.state.items[tid] == null) { s.g.state.items[tid] = 'room:' + rid; hidden++; }
      if (st.items[tid] && String(s.g.state.items[tid]).indexOf('in:') === 0) s.g.state.w.open[s.g.state.items[tid].slice(3)] = 1;
      var own = s.g.story.items[tid] || s.g.story.features[tid];
      if (th.o.if || (th.o.hidden && th.o.hidden !== true)) { var free = Object.assign({}, own); free.hidden = null; free.if = null; if (s.g.story.items[tid]) s.g.story.items[tid] = free; else s.g.story.features[tid] = free; }
      VERBS.forEach(function (v) {
        if (st.items[tid] && s.g.state.items[tid] == null) s.g.state.items[tid] = 'room:' + rid;
        var line = v + ' ' + th.name, before = s.g.log.length, out = '', err = '';
        try {
          var p = s.g.parse('A', line);
          if (!p.ev) err = 'not understood: ' + (p.error || '');
          else { s.ev('A', p.ev); out = s.g.log.slice(before).filter(function (m) { return m.to === 'A' && m.k !== 'cmd' && m.k !== 'fx' && m.k !== 'att'; }).map(function (m) { return m.text; }).join(' ').replace(/\n/g, ' '); }
        } catch (e) { err = 'threw: ' + (e && e.message); }
        n++;
        if (err || !out.trim() || ODD.test(out)) ok(false, id + '/' + rid + ': “' + line + '” ' + (err || (out.trim() ? 'reads wrong: ' + out.slice(0, 160) : 'says nothing')));
      });
    });
  });
  ok(n > 200, id + ': a world’s worth of things (' + n / VERBS.length + ')');
  ok(hidden >= 3, id + ': things to find (' + hidden + ' hidden)');
  ok((DATA.eggs || []).length >= 8, id + ': oddities of its own (' + (DATA.eggs || []).length + ')');
  // the weather is something, in every chapter
  (STORY.chapters || [{}]).forEach(function (c, i) {
    var s = new K.Session(STORY, t0, { world: DATA }); s.g.state.ch = i;
    var w = s.g.world.weather(s.g.state);
    ok(w && typeof w.label === 'string' && w.label, id + ': chapter ' + i + ' has weather');
  });
  t.checks += n;
});

t.done('keepers-worlds');
