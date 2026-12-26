/* Walkthrough test for "A Murder in Miniature" (keepers-story-nutshell.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-nutshell.test.js [-v] [--dump file.json]
 * A one-player story: Cornelia Thrale's old student finishes her last model, the one of her own
 * house, and finds the house lying about seven things and two nights. Checks lint and shape, the
 * wording rules (solo, American, no names borrowed), that every puzzle is of a known kind and has
 * one answer, a full walkthrough with the goal list and every hint tier pointing at the current
 * step, a second player who does nothing but what the hints say, the five lies, the lights going
 * out, a player who does things in the wrong order, all three endings, the questions the story
 * asks, its brain teasers, replay determinism, the art, the drawn puzzles and the scenes. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-nutshell.js');
var WORLD = require('./keepers-world-nutshell.js');
var Art = require('./keepers-art.js');
require('./keepers-art-nutshell.js');
var Scene = require('./keepers-scene.js');
var M = require('./keepers-mini.js');
var GP = require('./keepers-games.js')._pure;
var AUDIO = require('./keepers-audio.js')._defs;

var t = K.tester();
var ok = t.ok;
var A = 'A';

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'nutshell', 'story id');
ok(STORY.players === 1 && !STORY.bot && !STORY.holds, 'solo: one player, no bot, no holds');
ok(E.isSolo(STORY), 'the engine treats it as solo');
ok(STORY.selfWatch === true, 'the player catches tells alone (selfWatch)');
ok(STORY.title && STORY.kicker && STORY.kicker.length <= 60 && STORY.blurb, 'title, kicker (≤ 60), blurb');
ok(!/grieve|doctor|coal|1938|rosalind/i.test(STORY.blurb + STORY.kicker), 'the blurb gives nothing away');

var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs), feats = Object.keys(STORY.features);
var puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
ok(rooms.length === 14, 'fourteen rooms (' + rooms.length + ')');
ok(items.length >= 30 && items.length <= 40, 'thirty to forty items (' + items.length + ')');
ok(npcs.length === 7, 'seven people (' + npcs.length + ')');
ok(clues.length >= 60, 'sixty clues or more (' + clues.length + ')');
ok(puzzles.length >= 20, 'twenty puzzles or more (' + puzzles.length + ')');
ok(feats.length >= 100, 'a hundred things to look at or more (' + feats.length + ')');
ok(clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; }).length === 5, 'five lies on the board');
ok(Object.keys(STORY.areas).length === 3, 'three areas');

// chapters: a prologue, four chapters and an epilogue, each with music that exists, a time of day, a date and a clock
ok(STORY.chapters.length === 6, 'six chapters');
(function () {
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); }, prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(c.title && typeof c.sub === 'string', 'chapter ' + i + ' has a title and sub');
    ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music exists: ' + c.music);
    ok(/^(dawn|day|dusk|night)$/.test(c.time), 'chapter ' + i + ' time of day');
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a date and a clock');
    ok(HM.test(c.until || '') && mins(c.until) > mins(c.clock), 'chapter ' + i + ' until comes after its clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + prev.until, 'chapter ' + i + ' begins after chapter ' + (i - 1));
    if (i) ok(typeof c.intro === 'string' && c.intro.length > 100, 'chapter ' + i + ' has an intro');
    ok(STORY.goals.some(function (g) { return new RegExp('^ch(=|>=)' + i + '\\b').test(g.if || ''); }), 'chapter ' + i + ' has goals');
    ok(STORY.hints.some(function (h) { return new RegExp('^ch=' + i + '\\b').test(h.if || ''); }), 'chapter ' + i + ' has hints');
    prev = c;
  });
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  STORY.calendar.forEach(function (d, j) { ok(YMD.test(d.date) && !!d.label, 'calendar entry ' + j); });
})();

// rooms: map position, area, ambience that exists, the senses, and a description that changes
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && STORY.areas[r.area], id + ': pos and area');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience exists (' + r.amb + ')');
  ok(!!r.nouns && !!r.listen && !!r.smell && !!r.desc && !!r.noexit, id + ': nouns, listen, smell, desc, noexit');
  ok((Array.isArray(r.desc) && r.desc.length >= 2) || /\[\[/.test(JSON.stringify(r.desc)), id + ': its description changes');
});
// items: unique names, nobody can lose a thing they need
(function () {
  var names = {};
  items.forEach(function (id) {
    var it = STORY.items[id], n = String(it.name).toLowerCase();
    ok(!names[n], 'item name is unique: ' + n); names[n] = 1;
    ok(!!it.nouns && !!it.desc && !!it.art, id + ': nouns, desc, art');
    ok(!!it.keep, id + ': kept (it can’t be dropped or lost)');
  });
  feats.forEach(function (id) { var f = STORY.features[id]; ok(!!f.name && !!f.nouns && !!f.desc && [].concat(f.room).every(function (r) { return !!STORY.rooms[r]; }), id + ': a name, nouns, a desc and a room'); });
})();
// people: a character card, a greeting and plenty to say
npcs.forEach(function (id) {
  var n = STORY.npcs[id];
  ok(!!n.about && !!n.about.age && !!n.about.role, id + ': a character card');
  ok(!!n.greet && !!n.topics && Object.keys(n.topics).length >= 8, id + ': greets and has eight things to say or more');
});
clues.forEach(function (id) { var c = STORY.clues[id]; ok(!!c.title && !!c.text && !!c.kind, 'clue ' + id + ': title, text, kind'); });
ok(STORY.choices.options.length === 3, 'three ending choices');
ok(STORY.choices.options.every(function (o) { return STORY.epilogues[o.id]; }), 'an epilogue for each choice');
ok(STORY.keepsake && /^Keeper of /.test(STORY.keepsake.keeper) && STORY.keepsake.label.length < 110 && /<path/.test(STORY.keepsake.svg), 'a keepsake for the Keeper');
// puzzles: real kinds, each with tiered hints
(function () {
  var kinds = {};
  puzzles.forEach(function (p) {
    var pz = STORY.puzzles[p], specs = pz.specs ? pz.specs.map(function (x) { return x.spec; }) : [pz.spec];
    specs.forEach(function (sp) { kinds[sp.kind] = 1; ok(M.kinds.indexOf(sp.kind) >= 0, p + ': a real kind of puzzle (' + sp.kind + ')'); });
    ok(pz.title && pz.hints && pz.hints.length >= 3, p + ': a title and three hint tiers');
  });
  ok(Object.keys(kinds).length >= 9, 'nine kinds or more: ' + Object.keys(kinds).join(', '));
})();
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 3, 'hint ' + h.id + ' has three tiers'); });
ok(STORY.hints[STORY.hints.length - 1].if == null, 'a catch-all hint comes last (the engine’s fallback speaks of a partner)');
['loading', 'finding', 'stay', 'endButton', 'told', 'endPortrait', 'nameA', 'chooseNote', 'alone', 'soloChat'].forEach(function (k) {
  ok(typeof STORY.ui[k] === 'string' && STORY.ui[k].length > 0, 'ui.' + k);
});
ok(STORY.verbs && STORY.verbs.think, 'its own *think* (the default one speaks of a partner)');

// ------------------------------------------------------------------ 1. wording: solo, American, original
var read = function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); };
var SRC = read('keepers-story-nutshell.js'), WSRC = read('keepers-world-nutshell.js'), ART_SRC = read('keepers-art-nutshell.js');
(function () {
  var told = [STORY.help, STORY.waitText, STORY.watchText, STORY.onStart.say];
  Object.keys(STORY.ui).forEach(function (k) { told.push(STORY.ui[k]); });
  STORY.hints.forEach(function (h) { told = told.concat(h.tiers); });
  STORY.goals.forEach(function (g) { told.push(g.text); });
  puzzles.forEach(function (p) { told = told.concat(STORY.puzzles[p].hints); });
  told.forEach(function (x) {
    ok(!/partner|\bchat\b|signal|\bsend\b|\bping\b|both of you|each other|compare notes|\{them\}|\{B\}/i.test(x), 'solo wording: ' + String(x).slice(0, 60));
  });
  ok(!/partner|\bping\b/i.test(SRC) && !/\{them\}|\{B\}/.test(SRC), 'no partner anywhere in the story');
  // American spelling and words
  ['colour', 'grey', 'centre', 'travelled', 'favour', 'honour', 'neighbour', 'metre', 'theatre', 'realise', 'organise', 'programme', 'tyre', 'kerb',
    'torch', 'jewellery', 'jeweller', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
    'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'goods lift', 'pavement', 'queue', 'jumper', 'amongst', 'afterwards', 'spoilt', 'dreamt',
    'postal order', 'odour', 'labour', 'behaviour', 'armour', 'cheque', 'marvellous', 'travelling', 'woollen', 'draught', 'sceptical', 'ageing', 'judgement', 'whisky', 'cupful of tea'].forEach(function (w) {
    ok(!new RegExp('\\b' + w + '\\b', 'i').test(SRC + WSRC + ART_SRC), 'American spelling and words: no “' + w + '”');
  });
  ok(!/[^\\]'[A-Za-z ]*\b(don|isn|won|can|it|you|he|she|that)'[a-z]/.test(SRC.replace(/'[a-z_:>=!|. 0-9*-]*'/g, '')), 'curly apostrophes in text');
  // no names borrowed from the other stories
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).join(' ').toLowerCase().split(/\s+/);
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story-.*\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-nutshell.js'; }).forEach(function (f) {
    var other;
    try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) {
      String(other.npcs[id].name || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2 && !/^(the|father|mother|miss|mrs\.?|mr\.?|dr\.?|old|young|sir|steam|chief)$/.test(w); }).forEach(function (w) {
        ok(mine.indexOf(w) < 0, 'no name borrowed from ' + f + ': ' + w);
      });
      ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id);
    });
  });
  // it also loads as a plain browser script
  var win = {};
  vm.runInNewContext(SRC, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.nutshell && win.__KeepersStories.nutshell.id === 'nutshell', 'registers window.__KeepersStories.nutshell');
})();

// ------------------------------------------------------------------ 2. the puzzles are solvable, and have one answer
(function () {
  var PZ = STORY.puzzles, copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  // sentences: a word for every gap, three to choose from at least, and no second word that would do
  ['th_stove', 'th_nights', 'th_1938', 'th_murder'].forEach(function (p) {
    var sp = PZ[p].spec, right = GP.deduceAnswer(sp), ids = GP.deduceBlanks(sp), many = {};
    ok(ids.length >= 5 && GP.deduceWrong(sp, right) === 0, p + ': the answer is right');
    ids.forEach(function (b) {
      var type = sp.blanks[b].t, words = sp.words.filter(function (w) { return w.t === type; }), good = [].concat(sp.blanks[b].a);
      ok(words.length >= 3, p + '/' + b + ': three words or more to choose from');
      ok(good.every(function (id) { return words.some(function (w) { return w.id === id; }); }), p + '/' + b + ': its word is there');
      words.forEach(function (w) { var f = copy(right); f[b] = w.id; var n = GP.deduceWrong(sp, f); if (good.indexOf(w.id) < 0) ok(n >= 1, p + '/' + b + ': “' + w.text + '” won’t do'); });
      if (good.length > 1) many[p] = (many[p] || 0) + 1;
    });
    ok(!many[p] || p === 'th_nights', p + ': one word to a gap');
  });
  // the three things moved on Thursday go in any order, and each of them once
  ok(['a', 'b', 'c'].every(function (b) { return PZ.th_nights.spec.blanks[b].a.slice().sort().join() === 'chair,damper,lamp'; }), 'two nights: the same three words, in any order');
  // boxes of figures: everybody has a place to go, and nobody extra may be left in
  ['study1', 'd1938', 'thursday'].forEach(function (p) {
    var sp = PZ[p].spec, scenes = sp.scenes || [{ id: 'one', answer: sp.answer }];
    scenes.forEach(function (sc) {
      var ans = sc.answer, who = Object.keys(ans);
      who.forEach(function (w) {
        ok(sp.pieces.some(function (x) { return x.id === w; }) && sp.zones.some(function (z) { return z.id === ans[w]; }), p + '/' + sc.id + ': ' + w + ' and ' + ans[w] + ' exist');
        sp.zones.forEach(function (z) { if (z.id === ans[w]) return; var g = copy(ans); g[w] = z.id; ok(!GP.dioramaScore(sc, g).ok, p + '/' + sc.id + ': ' + w + ' isn’t in ' + z.id); });
        var less = copy(ans); delete less[w]; ok(!GP.dioramaScore(sc, less).ok, p + '/' + sc.id + ': not without ' + w);
      });
      sp.pieces.forEach(function (x) { if (ans[x.id]) return; var g = copy(ans); g[x.id] = sp.zones[0].id; ok(!GP.dioramaScore(sc, g).ok, p + '/' + sc.id + ': ' + x.id + ' stays in the box'); });
      ok(GP.dioramaScore(sc, ans).ok, p + '/' + sc.id + ': the answer is right');
    });
    sp.pieces.forEach(function (x) { ok(/<(path|circle|rect|ellipse|g)/.test(x.svg) && !/NaN|undefined/.test(x.svg), p + ': a drawn figure for ' + x.id); });
    sp.zones.forEach(function (z) { ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= sp.w && z.y + z.h <= sp.h && z.w >= 40 && z.h >= 44, p + ': ' + z.id + ' is in the picture, and big enough to tap'); });
  });
  ok(PZ.thursday.spec.scenes.length === 2, 'last Thursday has two moments');
  // the two pictures of a room: they are not the same picture, and the difference is where it says
  ['b_hall', 'b_landing', 'b_passage', 'b_dining', 'b_garden', 'b_blue', 'b_stove'].forEach(function (p) {
    var sp = PZ[p].spec;
    ok(GP.filmCount(sp) === 2 && sp.frames[0] !== sp.frames[1] && sp.frames.every(function (x) { return x.length > 1200 && !/NaN|undefined/.test(x); }), p + ': two drawn pictures, and not the same');
    sp.spots.forEach(function (q, i) { ok(GP.filmFind(sp, q.from, q.x, q.y, {}) === i, p + ': the change can be tapped'); ok(q.x - q.r >= 0 && q.x + q.r <= sp.w && q.y - q.r >= 0 && q.y + q.r <= sp.h, p + ': and is all in the picture'); });
    ok(GP.filmFind(sp, 0, 20, 180, {}) == null, p + ': a corner that didn’t change isn’t it');
  });
  // the tiny lock: five pins, and they lift in one order
  (function () {
    var L = PZ.tinylock.spec, st = GP.lockNew(L);
    ok(L.order.slice().sort().join() === '0,1,2,3,4', 'tiny lock: every pin once');
    ok(GP.lockRelease(L, st, L.order[1], L.pins[L.order[1]]) === 'loose', 'tiny lock: the second pin won’t hold first');
    L.order.forEach(function (i) { ok(GP.lockRelease(L, st, i, L.pins[i]) === 'set', 'tiny lock: pin ' + (i + 1) + ' holds'); });
    ok(st.set.every(Boolean), 'tiny lock: open');
    ok(/fourth, first, fifth, second, third/i.test(JSON.stringify(PZ.tinylock.hints)), 'tiny lock: the last hint has the order');
  })();
  // the newspaper: three things to underline, apart from one another, and words where they are
  (function () {
    var N = PZ.stamp.spec;
    ok(N.finds.length === 3, 'newspaper: three finds');
    N.finds.forEach(function (f, i) {
      ok(GP.lensFind(N, f.x, f.y, {}).id === f.id && f.x > 0 && f.x < N.w && f.y > 0 && f.y < N.h, 'newspaper: ' + f.id + ' is under the glass');
      N.finds.slice(i + 1).forEach(function (g) { ok(Math.hypot(f.x - g.x, f.y - g.y) > Math.max(f.r, g.r) + 8, 'newspaper: ' + f.id + ' and ' + g.id + ' are apart'); });
    });
    ok(/L\. Grieve/.test(N.under || N.svg) && /on Thrift/i.test(N.under || N.svg) && /flat tire/i.test(N.under || N.svg), 'newspaper: what you underline is printed there');
  })();
  ok(!GP.overlayOff(PZ.paper.spec, PZ.paper.spec.start).ok && GP.overlayOff(PZ.paper.spec, { x: 0, y: 0, r: 0 }).ok, 'larkspurs: off at the start, and right in one place');
  // the sampler: one pattern fits the counts, and it is the same left and right
  ok(GP.weaveSolve(PZ.sampler.spec.rows, 3) === 1, 'sampler: exactly one pattern fits the counts');
  ok(PZ.sampler.spec.rows.every(function (r) { return r === r.split('').reverse().join(''); }), 'sampler: the same left and right');
  // six ounces with a seven and a four
  (function () { var w = GP.pourSolve(PZ.glue.spec); ok(w && w.length === 6, 'glue: six pours at the least (' + (w && w.length) + ')'); })();
  ok(PZ.develop.spec.items.length === 6 && PZ.develop.spec.answer.slice().sort().join() === PZ.develop.spec.items.map(function (x) { return x.id; }).sort().join(), 'film: six steps, each once');
  // one picture every five minutes: four finds, each there when it says and not before
  (function () {
    var F = PZ.reel.spec;
    ok(GP.filmCount(F) === 14 && F.labels.length === 14 && F.spots.length === 4, 'reel: fourteen pictures, four finds');
    F.spots.forEach(function (q, i) {
      var others = {}; F.spots.forEach(function (_, j) { if (j !== i) others[j] = 1; });
      ok(GP.filmFind(F, q.from, q.x == null ? 10 : q.x, q.y == null ? 10 : q.y, others) === i, 'reel: ' + q.label);
      ok(GP.filmFind(F, q.from - 1, q.x == null ? 10 : q.x, q.y == null ? 10 : q.y, others) == null, 'reel: nothing yet in the picture before: ' + q.label);
      ok(F.frames[q.from] !== F.frames[q.from - 1], 'reel: the picture changes: ' + q.label);
    });
  })();
  // where everybody was: the papers allow one answer, and no paper is there for nothing
  (function () {
    var W = PZ.whereabouts.spec, all = GP.alibiSolve(W, 3);
    ok(all.length === 1 && Object.keys(W.answer).every(function (k) { return all[0][k] === W.answer[k]; }), 'whereabouts: the papers allow exactly one answer');
    ok(W.notes.every(function (n) { return !!n.is && !!n.by; }), 'whereabouts: every line is somebody’s');
  })();
})();

// ------------------------------------------------------------------ 3. the walkthrough
var s = new K.Session(STORY, t);
function hintAll(id) {
  var h = STORY.hints.filter(function (x) { return x.id === id; })[0];
  ok(!!h, 'hint exists: ' + id);
  for (var i = 0; h && i < h.tiers.length; i++) {
    s.ev(A, { type: 'hint' });
    var m = s.g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop();
    ok(m && m.key === 'h:' + id && m.tier === i + 1 && m.of === h.tiers.length, 'hint "' + id + '" tier ' + (i + 1) + ' (got ' + (m && m.key) + ' ' + (m && m.tier) + ')');
  }
}
function puzzleHints(pid) {
  STORY.puzzles[pid].hints.forEach(function (_, i) {
    s.ev(A, { type: 'hint', pid: pid });
    var m = s.g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop();
    ok(m && m.key === 'p:' + pid && m.tier === i + 1, 'puzzle hint ' + pid + ' ' + (i + 1));
  });
}
function goals(w) { return (w || s).g.view(A).goals.filter(function (g) { return !g.done; }).map(function (g) { return g.id; }); }
function opened(w, from) { return w.g.msgsFor(A).slice(from || 0).filter(function (m) { return m.k === 'puzzle'; }).map(function (m) { return m.pid; }).filter(function (p) { return !w.g.state.solved[p]; }); }
// One step of the story: the goal (or goals) is on the list, the hint speaks of this step, then the doing of it.
// 'solve:x' works only on a puzzle the story has just opened or offered. A goal with ~ stays open after it.
function step(goal, hint, run) {
  [].concat(goal || []).forEach(function (g) { ok(goals().indexOf(g.replace('~', '')) >= 0, 'goal ' + g + ' is on the list at ' + (hint || run) + ' (' + goals().join(' ') + ')'); });
  if (hint) hintAll(hint);
  [].concat(run).forEach(function (x) {
    var p = /^solve:(\w+)$/.exec(x);
    if (!p) { s.cmd(A, x); return; }
    ok(opened(s).indexOf(p[1]) >= 0, 'the story has opened ' + p[1]);
    puzzleHints(p[1]); s.solve(A, p[1]);
  });
  [].concat(goal || []).forEach(function (g) { if (g[0] !== '~') ok(goals().indexOf(g) < 0, 'goal ' + g + ' is done after ' + run); });
}
function chIs(n, l) { ok(s.g.state.ch === n, l + ' (chapter ' + s.g.state.ch + ')'); }
function saw(re, l) { ok(s.saw(A, re), l); }
var CK = {};
function mark(k) { CK[k] = s.all().length; }

s.ev(A, { type: 'name', name: 'Mara' });
ok(!s.ev(A, { type: 'chat', text: 'hello?' }) && s.saw(A, /The house listens/), 'talking to nobody: the house listens');
ok(!s.ev(A, { type: 'ping', what: 'here' }) && s.saw(A, /nobody here to take it/), 'nobody to point things out to');
mark('start');
// ---- the opening: a dark workshop, a lit house
step('g0_env', 'h0_env', 'open envelope');
ok(s.has(A, 'prints') && s.has(A, 'finishcard') && s.has(A, 'yourfigure'), 'eleven photographs, a card that says “Finish it,” and you');
step('g0_model', 'h0_model', 'examine model');
ok(s.clue('c_little'), 'there’s a little figure on the little floor');
step('g0_box', 'h0_box', 'open box of figures');
chIs(0, 'still the opening');
step('g0_cloth', 'h0_cloth', ['examine cloth', 'solve:study1']);
chIs(1, 'Study No. 1 done, and Chief Pike with a lamp');
mark('ch1');
// ---- the house is lying: seven photographs, two witnesses, two sentences
s.cmd(A, 'examine chalk outline'); s.cmd(A, 'examine library steps');
step('~g1_nora', 'h1_stove', ['use photographs', 'solve:b_stove']);
step('~g1_hot', 'h1_marker', 'examine thermometer');
step('g1_count1', 'h1_passage', ['go to the upstairs passage', 'use photographs', 'solve:b_passage']);
step('g1_count2', 'h1_blue', ['go to the blue room', 'use photographs', 'solve:b_blue']);
s.cmd(A, 'talk to philippa'); s.cmd(A, 'ask philippa about thursday night');
step('g1_hot', 'h1_coal', 'examine coal box');
step('g1_count3', 'h1_landing', ['go to the landing', 'use photographs', 'solve:b_landing']);
ok(goals().indexOf('g1_count4') >= 0 && goals().indexOf('g1_b_hall') >= 0, 'four found, and the list names the rooms that are left');
step(['g1_b_hall', '~g1_fell'], 'h1_hall', ['go to the front hall', 'use photographs', 'solve:b_hall']);
step('g1_b_dining', 'h1_dining', ['go to the dining room', 'use photographs', 'solve:b_dining']);
s.cmd(A, 'talk to dr. grieve');
step('g1_ten', 'h1_rate', 'ask dr. grieve about ten o’clock');
step('g1_b_garden', 'h1_garden', ['go to the garden room', 'use photographs', 'solve:b_garden']);
ok(s.g.state.counts.diff === 7, 'seven differences');
s.cmd(A, 'examine peppermint paper');
mark('garden');
s.cmd(A, 'go to the kitchen'); s.cmd(A, 'talk to nora');
step('g1_nora', 'h1_nora', 'ask nora about thursday night');
ok(goals().indexOf('g1_th1') >= 0, 'the first sentence to fill in is offered');
s.cmd(A, 'ask nora about the hall clock');
ok(goals().indexOf('g1_watch') >= 0, 'Nora isn’t telling you everything');
s.cmd(A, 'watch nora'); s.cmd(A, 'ask nora about the hall clock');
ok(s.clue('lie_clock') && goals().indexOf('g1_watch') < 0, 'her thumb goes along her keys');
s.cmd(A, 'examine ring of keys');
step('g1_th1', 'h1_th1', 'solve:th_stove');
step('g1_plate', 'h1_plate', ['go to the workshop', 'read label on the base']);
ok(s.clue('c_fell'), 'Nora has said who Rosalind was');
step('g1_th2', 'h1_th2', 'solve:th_nights');
chIs(2, 'two sentences, two nights');
mark('ch2');
// ---- the room behind the paper
step('g2_lock', 'h2_lock', ['examine tiny locked door', 'solve:tinylock']);
ok(s.has(A, 'tinynews'), 'a newspaper the size of a stamp');
step('g2_news', 'h2_news', ['examine newspaper the size of a stamp', 'solve:stamp']);
step('g2_plans', 'h2_plans', 'open plan drawer');
step('g2_paper', 'h2_paper', ['go to the upstairs passage', 'examine east wall', 'solve:paper']);
step('~g2_key', 'h2_key', 'use fourteenth key on east wall');
step('g2_key', 'h2_in', 'go east');
ok(s.room(A) === 'rosalind', 'in Rosalind’s room');
mark('rosroom');
s.cmd(A, 'examine trunk'); s.cmd(A, 'examine green dress'); s.cmd(A, 'examine calendar'); s.cmd(A, 'examine shutters');
step('~g2_sampler', 'h2_sampler', 'examine sampler frame');
step('g2_sampler', 'h2_sew', ['examine sampler', 'solve:sampler']);
step('g2_desk', 'h2_desk', ['examine writing table', 'read unfinished letter']);
step('g2_nora', 'h2_nora', ['go to the kitchen', 'ask nora about the hall clock']);
step('g2_everett', 'h2_everett', ['go to harlan’s study', 'ask everett about the night she fell']);
s.cmd(A, 'examine ledger page');
s.cmd(A, 'go to ezekiel’s shop');
step('g2_zeke', 'h2_zeke', 'ask ezekiel about a door in the passage');
ok(s.has(A, 'baluster') && s.clue('c_outward'), 'and the rail was broken outward');
step('g2_model', 'h2_model', ['go to the workshop', 'examine model', 'solve:d1938']);
step('g2_say', 'h2_th', 'solve:th_1938');
s.cmd(A, 'go to the dining room');
ok(s.clue('c_ring') || s.has(A, 'photo38'), 'something about a ring');
step(null, 'h2_l', 'ask dr. grieve about who was l');
chIs(3, 'L.');
mark('ch3');
// ---- last Thursday
s.cmd(A, 'go to the garden room');
step('~g3_glue', 'h3_effects', 'ask dr. grieve about his report');
step('~g3_glue', 'h3_chair', 'examine effects envelope');
ok(s.has(A, 'tinychair'), 'the tiny chair');
s.cmd(A, 'go to ezekiel’s shop');
step('g3_glue', 'h3_glue', ['ask ezekiel about hide glue', 'solve:glue']);
ok(s.clue('c_set'), 'twenty-five to eight, at the outside');
s.cmd(A, 'go to the workshop');
step('g3_glass', 'h3_glass', 'examine space under the table');
s.cmd(A, 'go to the blue room');
step('g3_phil', 'h3_phil', 'show sliver of glass to philippa');
ok(s.clue('c_dream'), 'it wasn’t a dream');
s.cmd(A, 'go to the workshop');
step('g3_watch', 'h3_watch', 'examine pocket watch');
s.cmd(A, 'go to the darkroom');
step('g3_jude', 'h3_jude', 'ask jude about the camera upstairs');
ok(s.has(A, 'filmcan'), 'a can marked FOGGED');
step('g3_dev', 'h3_dev', ['examine developing trays', 'solve:develop']);
step('g3_reel', 'h3_reel', ['examine film viewer', 'solve:reel']);
mark('papers');
ok(['g3_everett', 'g3_nora', 'g3_zeke', 'g3_judec', 'g3_pike', 'g3_ash'].every(function (g) { return goals().indexOf(g) >= 0; }), 'the film says when, and now it’s everybody’s turn');
s.cmd(A, 'go to the front hall');
step('g3_everett', 'h3_everett', 'search row of coats');
s.cmd(A, 'go to the kitchen');
step('g3_nora', 'h3_nora', 'examine telephone');
s.cmd(A, 'go to ezekiel’s shop');
step('g3_zeke', 'h3_zeke', 'examine notebook on a nail');
s.cmd(A, 'go to the darkroom');
step('g3_judec', 'h3_judec', 'ask jude about his class');
s.cmd(A, 'go to the front drive');
step('g3_pike', 'h3_pike', 'ask chief pike about the benevolent supper');
step('g3_where', 'h3_where', 'solve:whereabouts');
mark('scare');
s.cmd(A, 'examine wednesday’s photograph', true);
step('g3_up', 'h3_up', 'go to the workshop');
ok(s.flag('scare_on') && s.saw(A, /when the lamp in it goes out/), 'the little lights go out, one after another');
step('g3_light', 'h3_light', 'use switch');
step('g3_talk', 'h3_talk', ['ask dr. grieve about the box of figures', 'ask dr. grieve about cornelia']);
chIs(4, 'somebody takes your hand, and it’s Monday');
ok(s.has(A, 'drfigure'), 'the doctor’s figure');
mark('ch4');
// ---- nine o'clock Monday
ok(npcs.every(function (n) { return s.g.npcRoom(n) === 'workshop'; }), 'they are all in the workshop');
step('g4_thursday', 'h4_thursday', ['examine model', 'solve:thursday']);
step('g4_say', 'h4_murder', 'solve:th_murder');
ok(s.clue('c_eight'), 'eight minutes past');
step('g4_ask', null, ['ask dr. grieve about rosalind', 'ask dr. grieve about thursday night', 'ask dr. grieve about the place laid']);
mark('ask');
step('g4_sign', 'h4_sign', 'ask chief pike about monday at nine');
chIs(5, 'signed, twice');
mark('ch5');
// ---- very small things
ok(!s.ev(A, { type: 'choose', choice: 'teach' }), 'no choice yet: there’s a chair to ask about');
s.cmd(A, 'go to the kitchen');
step('g5_chair', 'h5_chair', 'ask nora about the tiny chair');
s.cmd(A, 'go to the workshop');
step('g5_small', 'h5_small', 'open smallest model');
ok(s.has(A, 'twelfth'), 'the twelfth card');
s.cmd(A, 'read twelfth card');
hintAll('h5_choose');
ok(goals().indexOf('g5_choose') >= 0, 'one thing left to decide');
mark('choose');
ok(s.ev(A, { type: 'choose', choice: 'teach' }) && s.g.state.ended, 'an ending');
ok(puzzles.every(function (p) { return s.g.state.solved[p]; }), 'every puzzle is on the way: ' + puzzles.filter(function (p) { return !s.g.state.solved[p]; }).join(' '));
var events = s.all();

// ------------------------------------------------------------------ 4. other ways through
function from(k) {
  var w = new K.Session(STORY, t);
  events.slice(0, CK[k]).forEach(function (e) { var b = {}; for (var x in e) if (x !== 'by' && x !== 'n' && x !== 't') b[x] = e[x]; w.ev(A, b); });
  return w;
}
function solveOpened(w, at) { opened(w, at).forEach(function (p) { if (!w.g.state.solved[p]) w.solve(A, p); }); }
// a player who does nothing but what the last hint says gets to the end, and is never told the same thing twice
(function () {
  var w = new K.Session(STORY, t), said = {}, n = 0;
  w.ev(A, { type: 'name', name: 'Ada' });
  while (!w.g.state.ended && n++ < 90) {
    var m; do { w.ev(A, { type: 'hint' }); m = w.g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop(); } while (m.tier < m.of);
    ok(!said[m.key], 'hints alone: ' + m.key + ' is only needed once'); if (said[m.key]) break; said[m.key] = 1;
    if (m.key === 'h:h5_choose') { w.ev(A, { type: 'choose', choice: 'house' }); break; }
    var at = w.g.msgsFor(A).length, does = (m.text.match(/\*[^*]+\*/g) || []).map(function (c) { return c.replace(/^\*|\.?\*$/g, ''); });
    does.forEach(function (c) {
      var to = /^go to (.*)$/i.exec(c); // the hint says where, also to somebody who is already there
      if (to && STORY.rooms[w.room(A)].name.toLowerCase().replace(/^the /, '') === to[1].toLowerCase().replace(/^the /, '')) return;
      w.cmd(A, c.charAt(0).toLowerCase() + c.slice(1));
    });
    solveOpened(w, does.length ? at : 0);
  }
  ok(w.g.state.ended && w.g.state.ch === 5, 'hints alone: all the way to an ending (chapter ' + w.g.state.ch + ', ' + n + ' hints)');
  // three of them are for somebody who has closed a sentence without finishing it; two for somebody who has done it all, and stopped
  var spare = { h1_more: 1, h2_more: 1, h1_th1: 1, h1_th2: 1, h3_where: 1 };
  STORY.hints.forEach(function (h) { if (!spare[h.id]) ok(said['h:' + h.id], 'hints alone: ' + h.id + ' has its turn'); });
})();
// the five lies: each can be caught with a look, and nobody has to
(function () {
  [['ch1', 'the kitchen', 'nora', 'the hall clock', 'lie_clock'], ['garden', 'ezekiel’s shop', 'ezekiel', 'a door in the passage', 'lie_door'], ['ch1', 'harlan’s study', 'everett', 'thursday evening', 'lie_walk'],
    ['ch1', 'the darkroom', 'jude', 'the camera upstairs', 'lie_camera', 'examine movie camera'], ['ch1', 'the dining room', 'dr. grieve', 'the box of figures', 'lie_figure']].forEach(function (x) {
    var w = from(x[0]);
    if (x[5]) { if (w.room(A) !== 'workshop') w.cmd(A, 'go to the workshop'); w.cmd(A, x[5]); }
    w.cmd(A, 'go to ' + x[1]); w.cmd(A, 'talk to ' + x[2]); w.cmd(A, 'ask ' + x[2] + ' about ' + x[3]);
    ok(!w.clue(x[4]), x[4] + ': not without watching');
    w.cmd(A, 'watch ' + x[2]); w.cmd(A, 'ask ' + x[2] + ' about ' + x[3]);
    ok(w.clue(x[4]), x[4] + ': caught by watching, and asking again');
  });
  ok(!s.clue('lie_door') && !s.clue('lie_walk'), 'and the story ends without catching all of them');
})();
// upside down: everybody first, then the seven rooms from the bottom up, with the sentences last
(function () {
  var w = from('ch1');
  [['the front hall', 'chief pike', 'rosalind thrale'], ['harlan’s study', 'everett', 'thursday evening'], ['the kitchen', 'nora', 'thursday night'], ['ezekiel’s shop', 'ezekiel', 'thursday night'],
    ['the darkroom', 'jude', 'thursday night'], ['the blue room', 'philippa', 'thursday night'], ['the dining room', 'dr. grieve', 'ten o’clock']].forEach(function (x) { w.cmd(A, 'go to ' + x[0]); w.cmd(A, 'talk to ' + x[1]); w.cmd(A, 'ask ' + x[1] + ' about ' + x[2]); });
  ['the kitchen', 'the garden room', 'the dining room', 'the front hall', 'the landing', 'the blue room', 'the upstairs passage', 'the workshop'].forEach(function (r) {
    w.cmd(A, 'go to ' + r); var at = w.g.msgsFor(A).length; w.cmd(A, 'use photographs', true); solveOpened(w, at);
  });
  ok(w.g.state.counts.diff === 7 && w.g.state.ch === 1, 'upside down: all seven');
  w.cmd(A, 'examine thermometer'); w.cmd(A, 'read label on the base'); w.cmd(A, 'go to the blue room'); w.cmd(A, 'examine coal box');
  ok(w.g.theories(A).length === 2, 'upside down: both sentences are waiting (' + w.g.theories(A).join() + ')');
  w.solve(A, 'th_nights'); ok(w.g.state.ch === 1, 'one of them isn’t enough'); w.solve(A, 'th_stove');
  ok(w.g.state.ch === 2, 'upside down: and on to the room behind the paper');
})();
// doing it too soon: the key before the door, the trays in the light, the glue without the chair, the choice without the card
(function () {
  var w = from('ch2');
  w.cmd(A, 'examine tiny locked door'); w.solve(A, 'tinylock');
  w.cmd(A, 'go to the upstairs passage'); w.cmd(A, 'examine east wall', true);
  ok(!w.g.state.solved.paper && !w.flag('room_open'), 'no door without the tracing');
  w = from('ch3');
  w.cmd(A, 'go to ezekiel’s shop'); w.cmd(A, 'ask ezekiel about hide glue');
  ok(opened(w).indexOf('glue') < 0 && w.saw(A, /bring me the piece/), 'Ezekiel wants to see the piece');
  ok(!w.ev(A, { type: 'solve', pid: 'glue' }) && !w.g.state.solved.glue, 'and the puzzle can’t be done from a pocket');
  w.cmd(A, 'go to the garden room'); w.cmd(A, 'ask dr. grieve about his report'); w.cmd(A, 'examine effects envelope');
  w.cmd(A, 'go to the workshop'); w.cmd(A, 'examine pocket watch'); w.cmd(A, 'go to the darkroom'); w.cmd(A, 'ask jude about the camera upstairs');
  w.cmd(A, 'go to the cellar'); ok(!w.ev(A, { type: 'solve', pid: 'develop' }), 'not in the light');
  w = from('scare'); w.cmd(A, 'go to the workshop');
  w.cmd(A, 'examine model'); w.cmd(A, 'go down', true);
  ok(w.room(A) === 'workshop' && w.g.state.ch === 3, 'in the dark: he is between you and the stairs');
  w.cmd(A, 'use switch'); w.cmd(A, 'go down', true); ok(w.room(A) === 'workshop', 'and still is, with the lights on');
  w.cmd(A, 'talk to dr. grieve'); w.cmd(A, 'ask dr. grieve about ten o’clock'); w.cmd(A, 'ask dr. grieve about her hand');
  ok(w.g.state.ch === 4, 'any two questions will do');
})();
// nothing can be lost, eaten, or given away
(function () {
  var w = from('scare');
  items.filter(function (id) { return w.has(A, id); }).forEach(function (id) {
    var n = STORY.items[id].name;
    ['drop ', 'eat ', 'break ', 'throw '].forEach(function (v) { w.cmd(A, v + n, true); ok(w.has(A, id), 'you still have it after “' + v + n + '”'); });
    w.cmd(A, 'examine ' + n, true); ok(w.has(A, id), 'and after a look: ' + n);
  });
})();
// the doctor's Monday: signing without asking him anything is allowed
(function () {
  var w = from('ch4');
  w.cmd(A, 'examine model'); w.solve(A, 'thursday'); w.solve(A, 'th_murder');
  w.cmd(A, 'ask chief pike about monday at nine');
  ok(w.g.state.ch === 5, 'you may let him go without a question');
})();
// the same doctor on the Sunday, in the garden room: he explains himself once
(function () {
  var w = from('ch3'), says = function (c) { var n = w.g.msgsFor(A).length; w.cmd(A, c); return w.g.msgsFor(A).slice(n).map(function (m) { return m.text; }).join('\n'); };
  w.cmd(A, 'go to the garden room');
  ok(/I’d wait up in case Philippa/.test(says('talk to dr. grieve')), 'he says why he’s sitting there'); w.cmd(A, 'goodbye');
  var again = says('talk to dr. grieve'); ok(/You haven’t said anything yet/.test(again) && !/wait up/.test(again), 'and doesn’t say it twice');
})();
// and with one: nothing until the class has been told, everything afterwards, and none of it what he said in the dark
(function () {
  var w = from('ch4'), T = STORY.npcs.grieve.topics, first = function (x) { return x.split('\n')[0].replace(/^@grieve: /, ''); };
  var says = function (c) { var n = w.g.msgsFor(A).length; w.cmd(A, c); return w.g.msgsFor(A).slice(n).map(function (m) { return m.text; }).join('\n'); };
  var open = function () { return Object.keys(T).filter(function (k) { return !T[k].if || w.g.cond(A, T[k].if); }); };
  ok(/I’m only auditing/.test(says('talk to dr. grieve')), 'the doctor is a student this morning');
  var told = open(); ok(told.length >= 12, 'there is plenty to ask him (' + told.length + ')');
  told.forEach(function (k) { if (k !== 'l') ok(/Not yet\.|You have it all there|Tell them, not me|Go on\. You’re on time/.test(says('ask dr. grieve about ' + T[k].label.replace(/\?$/, ''))), 'before the class has heard it, he won’t talk about ' + k); });
  w.cmd(A, 'examine model'); w.solve(A, 'thursday'); w.solve(A, 'th_murder');
  w.cmd(A, 'goodbye'); ok(/I’ve cleared my morning/.test(says('talk to dr. grieve')), 'and then he has cleared his morning');
  var n = 0;
  open().forEach(function (k) { (T[k].rules || []).forEach(function (r) { if (r.if !== 'ch=4 solved:th_murder' || r.once) return; n++; var out = says('ask dr. grieve about ' + T[k].label.replace(/\?$/, '')); ok(out.indexOf(first(r.say)) >= 0, 'afterwards he answers about ' + k + ': ' + out.slice(0, 80)); }); });
  ok(n >= 12, 'and there’s an answer to nearly everything (' + n + ')');
})();
// every ending, with its own last words, and somebody from another story with a ledger
(function () {
  var heard = {};
  ['teach', 'house', 'self'].forEach(function (c) {
    var w = from('choose'), before = w.g.msgsFor(A).length;
    ok(w.ev(A, { type: 'choose', choice: c }), 'ending: ' + c);
    ok(w.g.state.ended && w.g.state.ch === 5, c + ': ended');
    var out = w.g.msgsFor(A).slice(before).map(function (m) { return m.text; }).join('\n');
    ok(out.length > 1500, c + ': a real epilogue (' + out.length + ')');
    ok(/Mara/.test(out), c + ': the name is filled in');
    ok(/gray coat/.test(out) && /May I keep this\?/.test(out), c + ': the Keeper of Very Small Things');
    ok(!/undefined|\{name\}|\{me\}|\[\[|\[object/.test(out), c + ': clean text');
    heard[out] = 1;
  });
  ok(Object.keys(heard).length === 3, 'three different endings');
})();
// playful verbs all answer, in the dark, at night, and on Monday
['start', 'garden', 'ch4', 'choose'].forEach(function (k) {
  var w = from(k);
  ['jump', 'dance', 'sing', 'hum', 'whistle', 'shout', 'pray', 'cry', 'sleep', 'breathe', 'eat', 'swim', 'sit', 'listen', 'smell', 'wait', 'think', 'look', 'inventory'].forEach(function (c) {
    var before = w.g.msgsFor(A).length;
    w.cmd(A, c, true);
    var out = w.g.msgsFor(A).slice(before).map(function (m) { return m.text; }).join(' ');
    ok(out.length > 0 && !/undefined/.test(out), 'playful (' + k + '): ' + c);
  });
});
// a thing’s name finds that thing, wherever you are and whatever is in the bag (a card in the bag once answered for nine others)
['start', 'ch1', 'garden', 'ch2', 'rosroom', 'ch3', 'papers', 'scare', 'ch4', 'ch5', 'choose'].forEach(function (k) {
  var w = from(k), n = 0;
  rooms.forEach(function (r) {
    if (r === 'rosalind' && !w.flag('room_open')) return;
    w.g.state.p[A].room = r;
    var F = STORY.features, there = feats.filter(function (f) { return [].concat(F[f].room).indexOf(r) >= 0 && (!F[f].if || w.g.cond(A, F[f].if)); });
    there.concat(items.filter(function (i) { return w.has(A, i); })).forEach(function (id) {
      var e = F[id] || STORY.items[id];
      ['examine ' + e.name.toLowerCase()].concat(/^(examine|read|open|pick) /.test(e.chipCmd || '') ? [e.chipCmd] : []).forEach(function (c) { var p = w.g.parse(A, c), o = p.ev && p.ev.o; n++; if (!o || o.id !== id) ok(false, k + ', ' + r + ': “' + c + '” finds ' + (o ? o.id : p.error)); });
    });
  });
  ok(n > 60, 'names that find their thing (' + k + '): ' + n);
});
// everything that can be looked at and everybody who can be asked, in every chapter: no broken text
(function () {
  var bad = 0;
  ['start', 'ch1', 'garden', 'ch2', 'rosroom', 'ch3', 'papers', 'scare', 'ch4', 'ask', 'ch5', 'choose'].forEach(function (k) {
    var w = from(k), Q = w.g.state;
    rooms.forEach(function (r) {
      if (!STORY.rooms[r].exits || (r === 'rosalind' && !Q.flags.room_open)) return;
      Q.p[A].room = r;
      feats.filter(function (f) { return [].concat(STORY.features[f].room).indexOf(r) >= 0; }).forEach(function (f) { w.cmd(A, 'examine ' + STORY.features[f].name, true); Q = w.g.state; Q.p[A].room = r; });
      npcs.filter(function (n) { return w.g.npcRoom(n) === r; }).forEach(function (n) {
        w.cmd(A, 'talk to ' + STORY.npcs[n].name, true); Q = w.g.state;
        Object.keys(STORY.npcs[n].topics).forEach(function (tp) { w.cmd(A, 'ask ' + STORY.npcs[n].name + ' about ' + STORY.npcs[n].topics[tp].label, true); });
        Q = w.g.state; Q.p[A].room = r;
      });
    });
    w.g.msgsFor(A).forEach(function (m) {
      if (m.k === 'fx') return; var x = String(m.text);
      if (/undefined|NaN|\[object|\{me\}|\{name\}|\[\[|\]\]| {2}|\(\)|“”/.test(x)) { bad++; if (bad < 6) ok(false, k + ': broken text: ' + x.slice(0, 160)); }
    });
  });
  ok(bad === 0, 'no broken text anywhere (' + bad + ')');
})();

// ------------------------------------------------------------------ 5. replay determinism (and --dump)
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events in reverse order gives the same state');
var g3 = new E.Game(STORY);
for (var i = 0; i < events.length; i += 7) g3.add(events.slice(i, i + 7));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'replaying in batches gives the same state');
ok(JSON.stringify(g3.msgsFor(A).map(function (m) { return m.text; })) === JSON.stringify(s.g.msgsFor(A).map(function (m) { return m.text; })), 'and the same words');

// ------------------------------------------------------------------ 6. the questions it asks, and its brain teasers
(function () {
  var w = new E.Game(STORY), at = {}, done = {}, ids = {};
  ok(STORY.mysteries.length >= 7 && STORY.mysteries.length <= 10, 'seven to ten mysteries (' + STORY.mysteries.length + ')');
  STORY.mysteries.forEach(function (m) { ok(!ids[m.id] && m.title && m.text && m.answer && m.done, 'mystery ' + m.id + ': its own id, a title, a question, an answer'); ids[m.id] = 1; });
  events.forEach(function (e, i) {
    w.add([e]);
    STORY.mysteries.forEach(function (m) {
      var isDone = w.cond(A, m.done);
      if (at[m.id] == null && (!m.if || w.cond(A, m.if))) { at[m.id] = i; if (m.if) ok(!isDone, 'mystery ' + m.id + ' opens before it is answered'); }
      if (done[m.id] == null && isDone) done[m.id] = i;
    });
  });
  STORY.mysteries.forEach(function (m) { ok(at[m.id] != null && done[m.id] != null && done[m.id] >= at[m.id], 'mystery ' + m.id + ' opens and is answered on the way'); });
  ok(STORY.mysteries.some(function (m) { return done[m.id] <= CK.ch1; }), 'one is answered before the first chapter ends');
})();
(function () {
  var R = STORY.riddles || [], ids = {}, by = {};
  ok(R.length >= 6 && R.length <= 9, 'six to nine brain teasers (' + R.length + ')');
  R.forEach(function (r) {
    var sp = r.spec;
    ok(!ids[r.id], 'riddle id is its own: ' + r.id); ids[r.id] = 1;
    ok(!!r.title && r.worth >= 20 && r.worth <= 60 && !!r.ask && !!r.done && !!r.why && r.hints.length === 3 && !!sp.prompt, r.id + ': complete');
    ok(!/^@/m.test(r.ask + r.done + r.why), r.id + ': plain text');
    ok(!!r.by !== !!r.on && (!r.by || STORY.npcs[r.by]) && (!r.on || STORY.features[r.on] || STORY.items[r.on]), r.id + ': somebody or something poses it');
    if (r.by) { by[r.by] = (by[r.by] || 0) + 1; ok(s.flag('met:' + r.by) || !!s.g.state.flags['met:' + r.by], r.id + ': you meet them'); }
    ok(M.kinds.indexOf(sp.kind) >= 0, r.id + ': a real kind (' + sp.kind + ')');
    ok(!r.if || s.g.cond(A, r.if) || events.length > 0, r.id + ': its condition is one');
  });
  Object.keys(by).forEach(function (n) { ok(by[n] <= 2, n + ' poses two at most'); });
  var bad = E.lint(Object.assign({}, STORY, { goals: R.filter(function (r) { return r.if; }).map(function (r) { return { id: 'rid:' + r.id, if: r.if, text: r.title }; }) }));
  ok(bad.length === 0, 'their conditions lint: ' + bad.join(' | '));
  ok(R.filter(function (r) { return r.spec.svg || r.spec.kind === 'ferry' || r.spec.kind === 'blocks' || (r.spec.options || []).every(function (o) { return o.svg; }); }).length === R.length, 'every one of them has something to look at');
  R.forEach(function (r) {
    var sp = r.spec, words = [r.title, r.ask, r.done, r.why, sp.prompt, sp.ask || ''].concat(r.hints, Object.keys(sp.near || {}).map(function (k) { return sp.near[k]; }));
    ok(!/undefined|NaN| {2}|\[\[|\]\]|\{|['"]/.test(words.join('\n')), r.id + ': reads clean');
    [sp.svg].concat((sp.who || []).concat(sp.options || []).map(function (o) { return o.svg; }), Object.keys(sp.looks || {}).map(function (k) { return sp.looks[k].svg; })).forEach(function (x) { if (x != null) ok(x.length > 150 && !/NaN|undefined|\[object/.test(x), r.id + ': its pictures are drawn'); });
  });
  // each of them is come across on the way, before the end
  var g = new E.Game(STORY), met = {};
  events.forEach(function (e) {
    g.add([e]);
    R.forEach(function (r) {
      if (met[r.id] || g.state.ended || (r.if && !g.cond(A, r.if))) return;
      var f = r.on && (STORY.features[r.on] || STORY.items[r.on]);
      if (r.by ? g.cond(A, 'here:' + r.by) && g.state.flags['met:' + r.by] : g.state.p.A.room === f.room && (!f.if || g.cond(A, f.if))) met[r.id] = 1;
    });
  });
  R.forEach(function (r) { ok(!!met[r.id], r.id + ': you come across it on the way'); });
  // the doctor never sets one in the dark, nor after the class has him
  var doc = R.filter(function (r) { return r.by === 'grieve'; })[0];
  ok(!!doc && / ch<=3 /.test(' ' + doc.if + ' ') && /!scare_on/.test(doc.if), 'the doctor’s is only for before');

  // each of them worked out again, from nothing
  var S1 = {}; R.forEach(function (r) { S1[r.id] = r.spec; });
  // the house from behind: tower and chimney change sides, and nothing else does
  var look = function (svg) {
    var rects = (svg.match(/<rect [^>]*fill="#(?:d9d5c6|a05a48)"[^>]*>/g) || []).map(function (x) { var v = function (k) { return +(new RegExp(' ' + k + '="([-0-9.]+)"').exec(x) || [])[1]; }; return { x: v('x') + v('width') / 2, h: v('height'), chim: /a05a48/.test(x) }; });
    var chim = rects.filter(function (r) { return r.chim; })[0], walls = rects.filter(function (r) { return !r.chim; }).sort(function (a, b) { return b.h - a.h; }), tower = walls[0], wing = walls[walls.length - 1];
    return (tower.x < wing.x ? 'tower left' : 'tower right') + ', ' + (Math.abs(chim.x - wing.x) < Math.abs(chim.x - tower.x) ? 'chimney by the wing' : 'chimney by the tower');
  };
  ok(look(S1.behind.svg) === 'tower left, chimney by the wing', 'behind: the front: ' + look(S1.behind.svg));
  var backs = S1.behind.options.filter(function (o) { return look(o.svg) === 'tower right, chimney by the wing'; });
  ok(backs.length === 1 && backs[0].id === S1.behind.answer && Object.keys(S1.behind.options.reduce(function (o, x) { o[look(x.svg)] = 1; return o; }, {})).length === 4, 'behind: four different houses, and one of them is it');
  // the pie: n cuts make at most 1 + n(n + 1) / 2 pieces
  var most = function (n) { var p = 1; for (var i = 1; i <= n; i++) p += i; return p; }, few = 0; while (most(few) < 11) few++;
  ok(few === S1.pie.answer && most(1) === 2 && most(2) === 4 && most(3) === 7 && most(4) === 11 && most(5) > 11, 'pie: ' + few + ' cuts');
  ok((S1.pie.svg.match(/v16q0 8 4 9q4-1 4-9V/g) || []).length === 11, 'pie: eleven forks');
  // the flood: nine crossings, and the hints say how
  var way = GP.ferrySolve(S1.flood), over = way.trips.filter(function (t2) { return t2.length === 2; }).map(function (t2) { return t2.filter(function (z) { return z !== 'ez'; })[0]; });
  ok(way.cost === 9 && way.ways === 2, 'flood: nine crossings, one way and the same way backward');
  ok([['goose', 'rev', 'nora', 'corn', 'harlan'], ['harlan', 'corn', 'nora', 'rev', 'goose']].some(function (o) { return o.join() === over.join(); }), 'flood: ' + over.join(', '));
  var side = { ez: 0, nora: 0, harlan: 0, rev: 0, goose: 0, corn: 0 };
  ok(['goose', 'rev', 'nora', 'corn', 'harlan'].every(function (z, i) { side[z] = side.ez = 1; var a1 = !GP.ferryBad(S1.flood, side); if (i < 4) { side.ez = 0; a1 = a1 && !GP.ferryBad(S1.flood, side); } return a1; }), 'flood: goose, Reverend, Nora, corn, Harlan: nobody quarrels');
  ok(S1.flood.never.every(function (n) { return n.length === 4 && n[3].length > 20; }), 'flood: every quarrel has its own words');
  // the chain: which one cut leaves pieces that make every number from one to seven
  var cuts = []; for (var c = 1; c <= 7; c++) { var P3 = [c - 1, 1, 7 - c], sums = {}; for (var m = 0; m < 8; m++) sums[(m & 1 ? P3[0] : 0) + (m & 2 ? P3[1] : 0) + (m & 4 ? P3[2] : 0)] = 1; if ([1, 2, 3, 4, 5, 6, 7].every(function (z) { return sums[z]; })) cuts.push('l' + c); }
  ok(cuts.join() === S1.links.answer.join() && S1.links.spots.length === 7, 'links: ' + cuts.join(', ') + ' (the third from either end)');
  ok(S1.links.spots.every(function (z) { return cuts.indexOf(z.id) >= 0 || !!S1.links.near[z.id]; }), 'links: every other link says why not');
  // the stairs: walked, one at a time
  var pos = 0, on9 = 0, down9 = 0, legs = [1, 1, 1, -1, -1], k9 = 0; while (pos < 14) { var d9 = legs[k9++ % 5]; pos += d9; if (pos === 9) { on9++; if (d9 > 0) down9++; } }
  ok(on9 === S1.creak.answer && down9 === 3, 'creak: ' + on9 + ' times, ' + down9 + ' of them going down');
  // the four notes: how much of a red light each of them gives back, out of 255, next to the paper
  var back = { ink: 25, green: 55, blue: 45, red: 225 }, paper = 245;
  ok(S1.fourth.options.length === 4 && S1.fourth.options.filter(function (o) { return paper - back[o.id] < 60; }).map(function (o) { return o.id; }).join() === S1.fourth.answer, 'fourth: only one of them is lost against the paper');
  ok(S1.fourth.options.every(function (o) { return o.id === S1.fourth.answer || !!S1.fourth.near[o.id]; }), 'fourth: every other one says why not');
  // the fence: one truth and one lie from each of them
  var boys = S1.fence.options.map(function (o) { return o.id; }), told2 = S1.fence.options.map(function (o) {
    return (o.label.match(/[Ii]t was(?:n’t)? (?:me|[A-Z][a-z]+)/g) || []).map(function (x) { var mm = /was(n’t)? (\w+)/.exec(x); return { not: !!mm[1], who: mm[2] === 'me' ? o.id : mm[2].toLowerCase() }; });
  });
  ok(told2.every(function (z) { return z.length === 2 && z.every(function (y) { return boys.indexOf(y.who) >= 0; }); }), 'fence: two things from each of the four');
  var did = boys.filter(function (b) { return told2.every(function (z) { return z.filter(function (y) { return (y.who === b) !== y.not; }).length === 1; }); });
  ok(did.join() === S1.fence.answer, 'fence: ' + did.join());
  // the sisters
  var ages = []; for (var may = 1; may < 20; may++) { var then = may - (20 - may); if (then > 0 && 20 === 2 * then) ages.push(may); }
  ok(ages.join() === String(S1.sisters.answer), 'sisters: ' + ages.join());
  ok((S1.sisters.svg.match(/q4 5 0 9q-4-4 0-9z/g) || []).length === 20, 'sisters: twenty candles on Opal’s cake');
  // the desk
  var out = GP.blocksSolve(S1.desk);
  ok(!!out && out.n === 11, 'desk: eleven moves (' + (out && out.n) + ')');
  var Bk = GP.blocksOf(S1.desk).pieces, AtB = Bk.map(function (p) { return [p.x, p.y]; }); out.path.forEach(function (mv) { AtB[mv[0]][0] += mv[1]; AtB[mv[0]][1] += mv[2]; });
  ok(Bk.every(function (p, i) { return !/[UT]/.test(p.id) || AtB[i][1] === 0; }) && Bk.every(function (p, i) { return p.id !== 'D' || AtB[i].join() === '0,1'; }), 'desk: both cases of ledgers end along the top wall');
  // and the page’s own judge agrees with every answer, and with none of the near ones
  R.forEach(function (r) {
    if (r.spec.kind !== 'answer') return;
    ok([].concat(r.spec.answer).every(function (z) { return GP.answerRight(r.spec, z); }), r.id + ': its answer is taken');
    ok(Object.keys(r.spec.near || {}).every(function (z) { return !GP.answerRight(r.spec, z); }), r.id + ': its near misses aren’t');
    if (r.spec.options) ok(r.spec.options.every(function (o) { return o.id === r.spec.answer || !!r.spec.near[o.id]; }), r.id + ': every wrong pick says why');
  });
})();

// ------------------------------------------------------------------ 7. the art, the rooms, and the drawings the puzzles open with
(function () {
  var SET = 'nutshell', broken = /NaN|undefined|\[object/;
  var hexes = function (svg) { var h = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (x) { h[x.toLowerCase()] = 1; }); return Object.keys(h); };
  ok(Art.sets().indexOf(SET) >= 0, 'the art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art, seen = {};
    ok(!!key && Art.hasPortrait(key, SET), 'a portrait of ' + id);
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: SET, mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !broken.test(svg), id + '/' + m + ' renders');
      ok(/stroke-width="1.6"/.test(svg.slice(0, 400)), id + ': portrait stroke 1.6');
      ok(hexes(svg).length <= 1, id + ': one accent color at most');
      seen[svg] = 1;
    });
    ok(Object.keys(seen).length === 4, id + ': four moods that differ');
  });
  ok(Art.setKeys(SET).portraits.length === npcs.length, 'one portrait for each of them, and no strangers');
  items.forEach(function (id) { ok(!!STORY.items[id].art && Art.hasItem(STORY.items[id].art, SET), 'a picture of ' + id + ' (' + STORY.items[id].art + ')'); });
  var smalls = {}; Object.keys(WORLD.rooms).forEach(function (r) { var T = WORLD.rooms[r].things || {}; Object.keys(T).forEach(function (k) { if (/^nut_/.test(T[k].art || '')) { smalls[T[k].art] = 1; ok(Art.hasItem(T[k].art, SET), 'a picture of the ' + T[k].name); } }); });
  ok(Art.setKeys(SET).items.length === items.length + Object.keys(smalls).length, 'every picture is used');
  Art.setKeys(SET).items.forEach(function (k) {
    var svg = Art.item(k, { set: SET });
    ok(hexes(svg).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !broken.test(svg) && svg.indexOf('kp-art-fallback') < 0, 'item ' + k + ' follows the conventions');
  });
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-art-.*\.js$/.test(f) && !/\.test\.js$/.test(f); }).forEach(function (f) { try { require('./' + f); } catch (e) { /* another story's art, half written */ } });
  ['portraits', 'items'].forEach(function (kind) {
    Art.setKeys(SET)[kind].forEach(function (k) {
      ok(Art[kind].indexOf(k) < 0, kind + ' id ' + k + ' doesn’t shadow the shared art');
      Art.sets().filter(function (x) { return x !== SET; }).forEach(function (set) { ok(((Art.setKeys(set) || {})[kind] || []).indexOf(k) < 0, kind + ' id ' + k + ' is its own (also in ' + set + ')'); });
    });
  });

  // the rooms: one each, every thing in its room has a place in the picture, every way out has a door, everybody can stand up
  ok(!!Scene.get(SET, 'cover'), 'a cover');
  ok(Art.hasPortrait(STORY.ui.endPortrait, SET), 'the face on the last card is drawn');
  ok(Object.keys(Scene.all(SET)).length === rooms.length + 1, 'a scene for every room, a cover, and nothing else');
  npcs.forEach(function (n) { ok(!!Scene.person(SET, n) && !broken.test(Scene.figure(Scene.person(SET, n))), n + ' can stand in a room'); });
  ok(npcs.length === Object.keys(npcs.reduce(function (o, n) { o[Scene.figure(Scene.person(SET, n))] = 1; return o; }, {})).length, 'and nobody looks like anybody else');
  var walls = {};
  rooms.forEach(function (r) {
    var sc = Scene.get(SET, r); ok(!!sc, 'a scene of ' + r); if (!sc) return;
    var drawnIds = {}; (sc.put || []).forEach(function (p) { ok(!!Scene.PIECES[p[0]], r + ': a piece the kit has (' + p[0] + ')'); if (p[5] && p[5].id) drawnIds[p[5].id] = 1; });
    Object.keys(sc.at || {}).forEach(function (id) { drawnIds[id] = 1; });
    feats.forEach(function (f) { if (STORY.features[f].room === r) ok(!!drawnIds[f], r + ': ' + f + ' is in the picture'); });
    items.forEach(function (i) { if (STORY.items[i].in === r) ok(!!drawnIds[i], r + ': ' + i + ' is in the picture'); });
    // a thing of the story, or one of the small ones the world file keeps (w_<room>_<key>)
    Object.keys(drawnIds).forEach(function (id) { ok((STORY.features[id] && STORY.features[id].room === r) || !!STORY.items[id] || !!(WORLD.rooms[r].things || {})[id.replace('w_' + r + '_', '')], r + ': ' + id + ' is a thing of this room'); });
    Object.keys(STORY.rooms[r].exits).forEach(function (d) { ok(!!(sc.ways && sc.ways[d]), r + ': the way ' + d + ' has a door'); });
    Object.keys(sc.ways || {}).forEach(function (d) { ok(!!STORY.rooms[r].exits[d], r + ': the way ' + d + ' goes somewhere'); });
    Object.keys(sc.who || {}).forEach(function (n) { ok(!!STORY.npcs[n], r + ': ' + n + ' is somebody'); });
    walls[sc.wall + sc.floorc] = 1;
  });
  ok(Object.keys(walls).length === rooms.length, 'no two rooms have the same walls and floor');
  // drawn as the player finds them, all the way through
  var w = new E.Game(STORY), bad = 0, small = 0;
  var stops = [0, CK.ch1, CK.garden, CK.ch2, CK.rosroom, CK.ch3, CK.papers, CK.scare, CK.ch4, CK.ask, CK.ch5, CK.choose].filter(function (x) { return x != null; });
  var done = 0, look = function (n) {
    w.add(events.slice(done, n)); done = n;
    rooms.concat(['cover']).forEach(function (r) {
      var ctx = { cond: function (c) { return w.cond(A, c); }, here: function (id) { var f = STORY.features[id]; return f ? w.cond(A, f.if) : STORY.items[id] ? w.cond(A, 'at:' + id + ':' + r) : undefined; }, min: 1200, pre: 't' + n + r };
      var svg = Scene.draw(Scene.get(SET, r), ctx);
      if (broken.test(svg) || svg.length < 3000) { bad++; if (bad < 4) ok(false, r + ' at ' + n + ': ' + (svg.match(/.{60}(NaN|undefined)/) || [svg.length])[0]); }
      if (r === 'cover') return;
      Scene.hots(Scene.get(SET, r), ctx).forEach(function (q) { if (!(q.x >= -0.01 && q.y >= -0.01 && q.x + q.w <= 360.01 && q.y + q.h <= 200.01) || Math.min(q.w, q.h) < 12) { small++; if (small < 6) ok(false, r + ': ' + q.id + ' is hard to tap ' + JSON.stringify(q)); } });
    });
  };
  stops.concat([events.length]).forEach(look);
  ok(bad === 0, 'every room draws in every chapter (' + bad + ')');
  ok(small === 0, 'and everything in it can be tapped (' + small + ')');

  // what the puzzles ask for
  var N = globalThis.__KeepersNutshell || {};
  ['house', 'person', 'pantry', 'room', 'news', 'newsUnder', 'wall', 'wallTop', 'wallDoor', 'reel'].forEach(function (k) { ok(typeof N[k] === 'function', 'the drawing "' + k + '" is there'); });
  var seen = {}; ['1938', 'now', 'shut', 'dark'].forEach(function (k) { var x = N.house(k); ok(x.length > 20000 && !broken.test(x), 'the model, ' + k); seen[x] = 1; });
  ok(Object.keys(seen).length === 4, 'four different evenings of it');
  ['hall', 'landing', 'passage', 'dining', 'garden', 'blueroom', 'workshop'].forEach(function (r) {
    var a = N.room(r, 'model'), b = N.room(r, 'house');
    ok(a.length > 1200 && b.length > 1200 && a !== b && !broken.test(a + b), r + ' twice, and they don’t agree');
    ok(!/kps-hot|kps-hit|data-th/.test(a + b), r + ': nothing to tap by mistake inside the film');
  });
  puzzles.forEach(function (id) {
    var p = STORY.puzzles[id], sp = p.spec;
    ['svg', 'under', 'base', 'top', 'reveal'].forEach(function (k) { if (typeof sp[k] === 'string') ok(sp[k].length > 20 && !broken.test(sp[k]), id + ': its ' + k + ' is drawn'); });
    (sp.frames || []).forEach(function (f, i) { ok(typeof f === 'string' && f.length > 1200 && !broken.test(f), id + ': picture ' + i + ' of it is drawn'); });
    (sp.people || sp.pieces || []).forEach(function (q) { if (q && q.svg != null) ok(q.svg.length > 200 && !broken.test(q.svg), id + ': ' + (q.id || q.label) + ' is drawn'); });
  });
  // two pictures on one page never share an id that means different things
  var idsOf = function (x) { return (x.match(/ id="[^"]+"/g) || []); };
  var all = idsOf(N.house('now')).concat(idsOf(N.wall()), idsOf(N.reel(7)), idsOf(N.pantry()));
  ok(all.every(function (x) { return /nut|kps/.test(x); }), 'ids in the drawings carry their own name (' + all.slice(0, 4).join(' ') + ')');
})();

t.done('nutshell story');
