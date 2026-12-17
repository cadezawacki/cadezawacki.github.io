/* Walkthrough test for "The Likeness" (keepers-story-likeness.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-likeness.test.js [-v] [--dump file.json]
 * A one-player story: the player wakes in the cloakroom of the Glass Palace, helps look for
 * the missing Masterpiece, and finds out halfway that they are it. Checks lint and shape, the
 * wording rules (solo, American, no names borrowed), the puzzle specs, a full walkthrough
 * from the cloakroom to sunrise with every hint tier and the goal list pointing at the
 * current step, the spring that runs down, the watchman who sees bare brass hands, the gloves
 * that won't come off before the reveal, the forgery and the heist, all three endings with
 * each afterword, replay determinism and the art. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-likeness.js');
var Art = require('./keepers-art.js');
require('./keepers-art-likeness.js');
var M = require('./keepers-mini.js'), MP = M._pure;
var AUDIO = require('./keepers-audio.js')._defs;

var t = K.tester();
var ok = t.ok;
var A = 'A';

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'likeness', 'story id');
ok(STORY.players === 1 && !STORY.bot && !STORY.holds, 'solo: one player, no bot, no holds');
ok(E.isSolo(STORY), 'the engine treats it as solo');
ok(STORY.selfWatch === true, 'the player catches tells alone (selfWatch)');
ok(STORY.title && STORY.kicker && STORY.kicker.length <= 60 && STORY.blurb, 'title, kicker (≤ 60), blurb');
ok(!/mechanical|automaton|clockwork|brass|machine/i.test(STORY.blurb + STORY.kicker), 'the blurb doesn’t give the twist away');

var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs);
var puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
ok(rooms.length >= 10 && rooms.length <= 14, 'ten to fourteen rooms (' + rooms.length + ')');
ok(items.length >= 12 && items.length <= 20, 'twelve to twenty items (' + items.length + ')');
ok(npcs.length === 6, 'six people (' + npcs.length + ')');
ok(clues.length >= 25 && clues.length <= 40, 'twenty-five to forty clues (' + clues.length + ')');
ok(clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; }).length === 2, 'two lies on the board');
ok(Object.keys(STORY.areas).length === 3, 'three areas');

// chapters: four and an epilogue, each with music that exists, a time of day, a date and a clock
ok(STORY.chapters.length === 5, 'four chapters and an epilogue');
(function () {
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); };
  var prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(c.title && typeof c.sub === 'string', 'chapter ' + i + ' has a title and sub');
    ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music exists: ' + c.music);
    ok(/^(dawn|day|dusk|night)$/.test(c.time), 'chapter ' + i + ' time of day');
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a date and a clock');
    if (c.until) ok(HM.test(c.until) && (mins(c.until) > mins(c.clock) || c.date !== (STORY.chapters[i + 1] || c).date), 'chapter ' + i + ' until comes after its clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + (prev.until && prev.until > prev.clock ? prev.until : prev.clock), 'chapter ' + i + ' begins after chapter ' + (i - 1));
    if (i >= 1 && i <= 3) ok(typeof c.intro === 'string' && c.intro.length > 100, 'chapter ' + i + ' has an intro');
    prev = c;
  });
  for (var i = 0; i <= 3; i++) {
    ok(STORY.goals.some(function (g) { return new RegExp('^ch(=|>=)' + i + '\\b').test(g.if || ''); }), 'chapter ' + i + ' has goals');
    ok(STORY.hints.some(function (h) { return new RegExp('^ch=' + i + '\\b').test(h.if || ''); }), 'chapter ' + i + ' has hints');
  }
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  STORY.calendar.forEach(function (d, j) { ok(YMD.test(d.date) && !!d.label, 'calendar entry ' + j); });
})();

// rooms: map position, area, ambience that exists, and the senses
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && STORY.areas[r.area], id + ': pos and area');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience exists (' + r.amb + ')');
  ok(!!r.nouns && !!r.listen && !!r.smell && !!r.desc && !!r.noexit, id + ': nouns, listen, smell, desc, noexit');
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
})();
// people: a character card, a greeting and things to say
npcs.forEach(function (id) {
  var n = STORY.npcs[id];
  ok(!!n.about && !!n.about.age && !!n.about.role, id + ': a character card');
  ok(!!n.greet && !!n.topics && Object.keys(n.topics).length >= 5, id + ': greets and has things to say');
});
ok(STORY.choices.options.length === 3, 'three ending choices');
ok(STORY.choices.options.every(function (o) { return STORY.epilogues[o.id]; }), 'an epilogue for each choice');
// puzzles: real kinds, each with tiered hints
(function () {
  var kinds = {};
  puzzles.forEach(function (p) {
    var pz = STORY.puzzles[p], specs = pz.specs ? pz.specs.map(function (x) { return x.spec; }) : [pz.spec];
    specs.forEach(function (sp) {
      kinds[sp.kind] = 1;
      ok(M.kinds.indexOf(sp.kind) >= 0, p + ': a real widget kind (' + sp.kind + ')');
    });
    ok(pz.title && pz.hints && pz.hints.length >= 3, p + ': a title and three hint tiers');
  });
  ok(puzzles.length === 9 && Object.keys(kinds).length >= 8, 'nine puzzles, eight kinds: ' + Object.keys(kinds).join(','));
})();
// every hint has two tiers or more, and a catch-all comes last
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 2, 'hint ' + h.id + ' has two tiers or more'); });
ok(STORY.hints[STORY.hints.length - 1].if == null, 'a catch-all hint comes last (the engine’s fallback speaks of a partner)');
// ui wording
['loading', 'finding', 'stay', 'endButton', 'told', 'endPortrait', 'nameA', 'chooseNote', 'alone', 'soloChat'].forEach(function (k) {
  ok(typeof STORY.ui[k] === 'string' && STORY.ui[k].length > 0, 'ui.' + k);
});
ok(STORY.verbs && STORY.verbs.think, 'its own *think* (the default one speaks of a partner)');

// ------------------------------------------------------------------ 1. wording: solo, American, original
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-likeness.js'), 'utf8');
var WSRC = fs.readFileSync(path.join(__dirname, 'keepers-world-likeness.js'), 'utf8');
var ART_SRC = fs.readFileSync(path.join(__dirname, 'keepers-art-likeness.js'), 'utf8');
(function () {
  var told = [STORY.help, STORY.waitText, STORY.watchText, STORY.onStart.say];
  Object.keys(STORY.ui).forEach(function (k) { told.push(STORY.ui[k]); });
  STORY.hints.forEach(function (h) { told = told.concat(h.tiers); });
  STORY.goals.forEach(function (g) { told.push(g.text); });
  puzzles.forEach(function (p) { told = told.concat(STORY.puzzles[p].hints); });
  told.forEach(function (x) {
    ok(!/partner|\bchat\b|signal|\bsend\b|\bping\b|both of you|each other|compare notes|\{them\}|\{B\}/i.test(x), 'solo wording: ' + String(x).slice(0, 60));
  });
  ok(!/partner|\{them\}|\{B\}|\bping\b/i.test(SRC), 'no partner anywhere in the story');
  // nothing said before the reveal gives it away
  var pre = [STORY.onStart.say, STORY.blurb, STORY.chapters[0].sub || ''].concat(STORY.hints.filter(function (h) { return /ch=0/.test(h.if || ''); }).reduce(function (a, h) { return a.concat(h.tiers); }, []));
  STORY.goals.filter(function (g) { return /^ch=0/.test(g.if || ''); }).forEach(function (g) { pre.push(g.text); });
  pre.forEach(function (x) { ok(!/automaton|clockwork|machine|brass hand|not human|you are the/i.test(x), 'no spoiler before the reveal: ' + String(x).slice(0, 50)); });
  // American spelling and words
  ['colour', 'grey', 'centre', 'travelled', 'favour', 'honour', 'neighbour', 'metre', 'theatre', 'realise', 'organise', 'programme', 'tyre', 'kerb',
    'torch', 'jewellery', 'jeweller', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
    'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'goods lift', 'pavement', 'queue', 'jumper', 'amongst', 'afterwards', 'spoilt', 'dreamt',
    'postal order', 'odour', 'labour', 'behaviour', 'armour', 'cheque', 'marvellous', 'travelling', 'woollen'].forEach(function (w) {
    ok(!new RegExp('\\b' + w + '\\b', 'i').test(SRC + WSRC + ART_SRC), 'American spelling and words: no “' + w + '”');
  });
  ok(!/[^\\]'[A-Za-z ]*\b(don|isn|won|can|it|you|he|she|that)'[a-z]/.test(SRC.replace(/'[a-z_:>=!|. 0-9*-]*'/g, '')), 'curly apostrophes in text');
  // no names borrowed from the other stories
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).join(' ').toLowerCase().split(/\s+/);
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story-.*\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-likeness.js'; }).forEach(function (f) {
    var other;
    try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) {
      String(other.npcs[id].name || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2 && !/^(the|father|mother|miss|mrs\.?|mr\.?|dr\.?|old|young|sir|steam)$/.test(w); }).forEach(function (w) {
        ok(mine.indexOf(w) < 0, 'no name borrowed from ' + f + ': ' + w);
      });
      ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id);
    });
  });
  // it also loads as a plain browser script
  var win = {};
  vm.runInNewContext(SRC, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.likeness && win.__KeepersStories.likeness.id === 'likeness', 'registers window.__KeepersStories.likeness');
})();

// ------------------------------------------------------------------ 2. the puzzles are solvable, and fair
(function () {
  var PZ = STORY.puzzles;
  // the freight elevator: the weights add up to you, and you weigh what no young woman weighs
  var L = PZ.lift.spec, lb = L.load / 16;
  ok(L.load === 4752 && lb === 297, 'freight elevator: you weigh 297 pounds');
  ok(MP.scaleLean(L.load, [2560, 1280, 640, 160, 80, 32].reduce(function (a, b) { return a + b; }, 0), L.weights).level === true, 'freight elevator: the weights balance');
  ok(MP.scaleLean(L.load, 4752 - 32, L.weights).level === false, 'freight elevator: two pounds out, and it won’t rise');
  ok(/two hundred and ninety-seven/i.test(PZ.lift.solve.say), 'freight elevator: the solve says the weight aloud');
  // the pressure plate: the lens weighs 372 ounces, and the brass weights can make it
  var Q = PZ.plate.spec;
  ok(Q.load === 372 && [256, 64, 32, 16, 4].reduce(function (a, b) { return a + b; }, 0) === 372, 'pressure plate: 256 + 64 + 32 + 16 + 4 = 372 ounces');
  ok(Q.weights.every(function (w) { return [256, 64, 32, 16, 8, 4].indexOf(w) >= 0; }), 'pressure plate: weights from the rack');
  // the blueprint: a clean picture to cut up
  ok(/viewBox="0 0 300 300"/.test(PZ.blueprint.spec.svg) && !/NaN|undefined/.test(PZ.blueprint.spec.svg), 'blueprint: a clean svg');
  ok(PZ.blueprint.spec.rows === 3 && PZ.blueprint.spec.cols === 3, 'blueprint: nine scraps');
  // the wrist: tangled at the start, and there is a layout with no crossings
  var W = PZ.wrist.spec;
  ok(MP.tangleCrossings(W.pins, W.strings).length > 0, 'wrist: tangled at the start');
  ok(MP.tangleCrossings([[20, 20], [80, 20], [80, 80], [20, 80], [50, 30], [50, 70]], W.strings).length === 0, 'wrist: the wires can lie flat');
  // the heart: the same tune whether or not Dimity hummed it, and it climbs and comes home
  var tunes = PZ.heart.specs.map(function (x) { return x.spec.answer.join(); });
  ok(tunes.length === 2 && tunes[0] === tunes[1] && tunes[0] === 'c,e,g,a,g,e,d,c', 'heart: the Saltcombe Air, either way');
  ok(PZ.heart.specs[0].spec.demo === true && !PZ.heart.specs[1].spec.demo, 'heart: Dimity’s humming plays it for you; without it, you work it out');
  ok(PZ.heart.specs[1].spec.pads.length >= 6, 'heart: six notes to choose from');
  // the Thinking Engine: VANE, punched in binary, one letter to a column
  var G = PZ.engine.spec, word = 'VANE', want = [];
  [16, 8, 4, 2, 1].forEach(function (v) { for (var c = 0; c < 4; c++) want.push((word.charCodeAt(c) - 64) & v ? 1 : 0); });
  ok(G.goal.join('') === want.join(''), 'engine: the card spells VANE');
  ok(MP.toggleSolve(G) != null, 'engine: the card can be punched');
  ok(G.showGoal === false, 'engine: the goal isn’t shown');
  // the safe: R18 L89 R47, the day, the year and the prize, as the pocketbook says
  ok(JSON.stringify(PZ.safe.spec.answer) === JSON.stringify([['R', 18], ['L', 89], ['R', 47]]), 'safe: 18, 89, 47');
  ok(/SAFE\. The day\. The year\. The prize\./.test(SRC), 'safe: the pocketbook gives the rule');
  // the conduit: solved at its own rotations, scrambled when it opens
  var C = PZ.conduit.spec;
  ok(MP.rotateSolved(C, C.tiles.map(function (x) { return x.r; })), 'conduit: solved at the written rotations');
  // the crossword: every slot is a word, and the clues say so
  var X = PZ.crossword.spec, slots = MP.xwSlots(X.rows), got = {};
  slots.forEach(function (sl) { got[sl.key] = sl.answer; });
  ok(got['1a'] === 'GEARS' && got['4a'] === 'OLIVE' && got['5a'] === 'EVENT', 'crossword: GEARS, OLIVE, EVENT across');
  ok(got['1d'] === 'GLOVE' && got['2d'] === 'ALIKE' && got['3d'] === 'SPENT', 'crossword: GLOVE, ALIKE, SPENT down');
  ok(slots.length === 6 && slots.every(function (sl) { return X.clues[sl.key]; }), 'crossword: a clue for every slot');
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
  var n = STORY.puzzles[pid].hints.length;
  for (var i = 0; i < n; i++) {
    s.ev(A, { type: 'hint', pid: pid });
    var m = s.g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop();
    ok(m && m.key === 'p:' + pid && m.tier === i + 1, 'puzzle hint ' + pid + ' tier ' + (i + 1));
  }
}
// The Notes tab points at the step the hint explains: the first goal not yet done.
function step(goal, hint) {
  var left = s.g.view(A).goals.filter(function (g) { return !g.done; });
  ok(left.length && left[0].id === goal, 'the Notes tab points at "' + goal + '" (first open goal: ' + (left[0] && left[0].id) + ')');
  if (hint) hintAll(hint);
}
function chIs(n, label) { ok(s.g.state.ch === n, label + ': chapter ' + n + ' (is ' + s.g.state.ch + ')'); }
function saw(re, label) { ok(s.saw(A, re), label); }
function spring() { return s.g.state.counts.spring; }
function worn(id) { return !!(s.g.state.w && s.g.state.w.worn && s.g.state.w.worn[id] === A); }
var CK = {};
function mark(k) { CK[k] = s.all().length; }

// ---- chapter 0: the cloakroom
s.ev(A, { type: 'name', name: 'Mara' });
ok(s.room(A) === 'cloakroom' && s.has(A, 'ticket') && s.has(A, 'lefthand'), 'wakes in the cloakroom with a ticket and a left hand');
ok(!s.g.state.p.B.joined && s.g.state.solo, 'nobody else ever joins');
chIs(0, 'start');
saw(/You open your eyes/, 'the opening');
ok(worn('w_cloakroom_coat') && worn('w_cloakroom_gloves'), 'wearing the gray coat and the gloves');
ok(spring() === 24, 'a full spring: 24 (' + spring() + ')');
// the solo refusals
ok(s.ev(A, { type: 'chat', text: 'hello?' }) === false && s.saw(A, new RegExp(STORY.ui.soloChat.slice(0, 30))), 'talking to a partner: the soloChat line');
ok(s.ev(A, { type: 'ping', what: 'here' }) === false && s.saw(A, new RegExp(STORY.ui.alone.slice(0, 30))), 'signaling: the alone line');
ok(s.cmd(A, 'drop ticket', true) === false && s.has(A, 'ticket'), 'the ticket can’t be dropped');
s.cmd(A, 'think');
ok(!/partner/i.test(s.last(A)), 'thinking alone');
// the gloves won't come off, and you don't know why
ok(s.cmd(A, 'remove gloves', true) === false || worn('w_cloakroom_gloves'), 'the gloves stay on before the reveal');
saw(/not yet/, 'something in you says no, not yet');
s.cmd(A, 'i');
ok(!/your left hand/.test(s.last(A)), 'your own hand isn’t listed as something carried');
s.cmd(A, 'examine left hand');
saw(/numb from the wrist down/, 'the left hand is numb');
// nothing about the hand gives the twist away before the blueprint does: not its weight or its
// stuff on the item sheet, and not what kicking, knocking or kissing it says
(function () {
  var HW = s.g.world.thing('lefthand'), St = s.g.state;
  ok(HW && HW.limb && HW.concealed(St, 'made', A) && HW.concealed(St, 'weight', A) && HW.concealed(St, 'worth', A), 'the hand keeps its stuff, its weight and its worth to itself');
  var TELL = /brass|metal|clock|tick|machin|cog|gear|wire|spring|bell|harder than you thought|dents/i;
  ['what is my hand made of', 'knock on my hand', 'kick my hand', 'hit my hand', 'kiss my hand', 'smell my hand', 'touch my hand', 'feel my hand',
    'weigh my hand', 'push my hand', 'turn my hand over', 'hug my hand', 'throw my hand', 'light my hand', 'taste my hand'].forEach(function (c) {
    s.cmd(A, c);
    ok(!TELL.test(s.last(A)), '“' + c + '” keeps the secret: ' + s.last(A));
  });
  ok(s.cmd(A, 'drop my hand', true) === false && s.has(A, 'lefthand') && /attached/.test(s.last(A)), 'and it is attached');
})();
s.cmd(A, 'examine mirror');
saw(/A young woman of twenty/, 'the mirror');
s.cmd(A, 'listen');
ok(s.clue('tick'), 'the ticking, close by');
s.cmd(A, 'examine pegs');
ok(s.clue('ticket47'), 'peg 47 is bare');
step('g0_plinth', 'h0_plinth');
s.cmd(A, 'e');
ok(spring() === 23, 'one room, one notch off the spring (' + spring() + ')');
s.cmd(A, 'w');
s.cmd(A, 'e');
s.cmd(A, 'e');
ok(s.room(A) === 'office', 'Sir Ambrose’s office');
s.cmd(A, 'w');
s.walk(A, 'tea');
s.cmd(A, 'talk to dimity');
ok(s.has(A, 'teacup') && s.has(A, 'biscuit') && s.flag('tea_given'), 'Mrs. Dimity: a cup of tea and a ginger biscuit');
s.cmd(A, 'drink tea');
ok(s.clue('trickle') && !s.has(A, 'teacup'), 'the tea goes down, and not into you');
s.cmd(A, 'eat biscuit', true);
saw(/You don’t want it/, 'you don’t want the biscuit');
s.cmd(A, 'ask dimity about hum');
ok(s.clue('hummed'), 'Dimity hums a tune from Saltcombe');
s.walk(A, 'nave');
s.cmd(A, 'examine plinth');
ok(s.clue('plinth'), 'the empty plinth');
step('g0_tolley', null);
s.cmd(A, 'talk to tolley');
s.cmd(A, 'ask tolley about saw');
ok(s.clue('tolley_saw'), 'Tolley: between ten and a quarter to twelve');
step('g0_lift', 'h0_lift');
mark('ch0_nave');
s.cmd(A, 'examine lift');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && /freight elevator/i.test(m.text); }), 'the freight elevator opens its puzzle');
puzzleHints('lift');
s.solve(A, 'lift');
ok(s.room(A) === 'gallery' && s.clue('weight'), 'up to the gallery, and you weigh 297 pounds');
step('g0_look', 'h0_look');
s.cmd(A, 'examine railing');
ok(s.clue('footprints'), 'the footprints from above');
step('g0_booth', 'h0_booth');
s.cmd(A, 'd');
s.cmd(A, 'n');
ok(s.room(A) === 'booth', 'Vane’s booth');
s.cmd(A, 'examine photograph');
ok(s.clue('likeness'), 'the photograph: your face, sixty years ago');
s.cmd(A, 'examine scraps');
puzzleHints('blueprint');
mark('ch0_scraps');
s.solve(A, 'blueprint');

// ---- chapter 1: what you are
chIs(1, 'the blueprint');
saw(/It was never a heart/, 'chapter 1 intro');
ok(s.has(A, 'blueprint') && s.has(A, 'windkey') && s.clue('workings'), 'the blueprint and the winding key');
ok(!worn('w_cloakroom_gloves'), 'the gloves came off to look');
ok(s.g.world.load(s.g.state, A).max > 50, 'you can carry far more than you thought (' + s.g.world.load(s.g.state, A).max + ' kg)');
s.cmd(A, 'wind key', true);
saw(/a hand’s breadth short/, 'you can’t reach your own key');
step('g1_gloves', 'h1_gloves');
mark('ch1_bare');
s.cmd(A, 'wear gloves');
ok(worn('w_cloakroom_gloves'), 'gloves back on');
step('g1_cottle', 'h1_cottle');
s.cmd(A, 'examine left hand');
saw(/tendon wires/, 'the hatch in your wrist');
ok(!s.g.world.thing('lefthand').concealed(s.g.state, 'made', A), 'once you know, the hand is brass on the item sheet too');
s.cmd(A, 'what is my hand made of');
ok(/brass/.test(s.last(A)), 'and says so: ' + s.last(A));
s.cmd(A, 'knock on my hand');
ok(/brass/.test(s.last(A)), 'and rings like it: ' + s.last(A));
puzzleHints('wrist');
ok(s.g.world.load(s.g.state, A).maxHands === 1, 'one good hand until the wires are mended');
s.solve(A, 'wrist');
ok(s.g.world.load(s.g.state, A).maxHands === 2, 'two good hands');
s.walk(A, 'vestibule');
ok(s.clue('cottle_plan') && s.flag('cottle_gone'), 'Sir Ambrose on the telephone: two thousand guineas, at sunrise');
step('g1_pim', 'h1_pim');
s.walk(A, 'motion');
s.cmd(A, 'talk to pim');
s.cmd(A, 'ask pim about saw');
ok(s.clue('pim_saw'), 'Pim saw you walk');
s.cmd(A, 'ask pim about truth');
ok(s.flag('pim_ally'), 'you show Pim your hand');
chIs(1, 'still chapter 1 until Pim has the key');
step('g1_key', 'h1_key');
s.cmd(A, 'ask pim about key');
ok(s.flag('pim_key') && !s.has(A, 'windkey') && spring() === 24, 'Pim keeps the key, and winds you full');

// ---- chapter 2: the plot afoot
chIs(2, 'Pim has the key');
saw(/Sir Ambrose has gone to his club/, 'chapter 2 intro');
mark('ch2_start');
step('g2_engine', 'h2_engine');
s.walk(A, 'wonders');
s.cmd(A, 'talk to isabeau');
s.cmd(A, 'ask isabeau about theodora');
ok(s.clue('dora'), 'Isabeau: Theodora Vane, her old master');
s.cmd(A, 'examine engine');
ok(s.g.state.notes && Object.keys(s.g.state.notes).length >= 0, 'the Engine’s card');
puzzleHints('engine');
s.solve(A, 'engine');
ok(s.has(A, 'tape') && s.clue('engine_tape'), 'the tape: SHE POURED YOUR TEA');
step('g2_safe', 'h2_pocket');
s.walk(A, 'tea');
s.cmd(A, 'ask dimity about cottle');
ok(s.has(A, 'pocketbook'), 'Dimity hands over Sir Ambrose’s pocketbook');
s.cmd(A, 'read pocketbook');
ok(s.clue('combo'), 'SAFE: the day, the year, the prize');
hintAll('h2_safe');
s.walk(A, 'vestibule');
s.cmd(A, 'take gazette');
ok(s.has(A, 'gazette'), 'a Gazette from the stack');
s.cmd(A, 'read gazette');
ok(s.clue('gazette'), 'the Gazette: Saturday the 18th, 1889, No. 47');
s.cmd(A, 'solve crossword');
puzzleHints('crossword');
s.solve(A, 'crossword');
ok(s.flag('crossword_done'), 'the crossword, set by T.V.');
s.walk(A, 'office');
s.cmd(A, 'examine wastebasket');
ok(s.has(A, 'withdrawal'), 'a crumpled letter in the wastebasket');
s.cmd(A, 'read letter');
ok(s.clue('shaky'), 'Thursday’s letter, in a shaking hand');
s.cmd(A, 'examine safe');
puzzleHints('safe');
mark('ch2_safe');
// the heist first, so chapter 2 stays open while you do it
s.walk(A, 'wonders');
s.cmd(A, 'ask isabeau about heist');
ok(s.flag('heist_on') && s.clue('heist'), 'Isabeau’s offer: the lens for two thousand guineas');
s.walk(A, 'boiler');
s.cmd(A, 'examine valves', true);
saw(/growls/, 'Sprocket lies across the hatch');
s.cmd(A, 'feed biscuit to sprocket');
ok(s.flag('sprocket_fed') && !s.has(A, 'biscuit'), 'Sprocket takes the biscuit and goes to sleep');
s.cmd(A, 'examine valves');
puzzleHints('conduit');
s.solve(A, 'conduit');
s.cmd(A, 'w');
ok(s.room(A) === 'strongroom', 'through the conduit to the strongroom');
s.cmd(A, 'examine pedestal');
puzzleHints('plate');
s.solve(A, 'plate');
ok(s.has(A, 'lens'), 'the lens, and no bell rings');
s.walk(A, 'wonders');
s.cmd(A, 'give lens to isabeau');
ok(s.has(A, 'draft') && s.flag('heist_done') && !s.has(A, 'lens'), 'the draft: two thousand guineas, the exact price of you');
s.walk(A, 'office');
s.solve(A, 'safe');
ok(s.has(A, 'billofsale') && s.has(A, 'assignment'), 'the bill of sale and the patent assignment');
ok(s.clue('forgery'), 'the two signatures side by side: a forgery');

// ---- chapter 3: the likeness
chIs(3, 'the safe and the Engine');
saw(/SHE POURED YOUR TEA/, 'chapter 3 intro');
mark('ch3_start');
step('g2_heart', null);
s.walk(A, 'booth');
s.cmd(A, 'examine celesta');
puzzleHints('heart');
ok(s.g.puzzleSpec(A, 'heart').demo === true, 'Dimity hummed it, so the celesta plays it for you');
s.solve(A, 'heart');
ok(s.clue('memories'), 'you remember Saltcombe');
step('g3_maker', 'h3_maker');
s.cmd(A, 'talk to dimity');
s.cmd(A, 'ask dimity about theodora');
ok(s.flag('named') && s.clue('theodora'), 'Mrs. Dimity is Theodora Vane, and asks your name');
saw(/You tell her: Mara/, 'you tell her your name');
saw(/That signature’s a better hand than mine/, 'she knows about the forgery');
saw(/Isabeau’s money/, 'and about the heist');
step('g3_choose', 'choose');
mark('named');

// ---- epilogue: walk out, with the forgery and the money
ok(s.ev(A, { type: 'choose', choice: 'walk' }), 'the choice');
chIs(4, 'the epilogue');
ok(s.g.state.ended, 'the story ends');
saw(/on the omnibus to the coast/, 'walk: Saltcombe');
saw(/Mara/, 'your name, in the afterword');

// ------------------------------------------------------------------ 4. replays from a checkpoint, for the other routes
var events = s.all();
function from(k) {
  var w = new K.Session(STORY, t);
  events.slice(0, CK[k]).forEach(function (e) { var b = {}; for (var x in e) if (x !== 'by' && x !== 'n' && x !== 't') b[x] = e[x]; w.ev(A, b); });
  return w;
}
function wn(w, id) { return !!(w.g.state.w && w.g.state.w.worn && w.g.state.w.worn[id] === A); }

// running down before you know: Mrs. Dimity rubs your back, and you think it’s a kindness
(function () {
  var w = from('ch0_nave');
  for (var i = 0; i < 30 && !w.clue('dimity_pats'); i++) w.cmd(A, i % 2 ? 'n' : 's');
  ok(w.clue('dimity_pats') && w.g.state.counts.spring > 20, 'running down before the reveal: Dimity winds you, and you don’t know it');
  ok(!w.saw(A, /You are running down/), 'no spoiler in the warning');
  w.ev(A, { type: 'hint' });
  var m = w.g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop();
  ok(m && m.key !== 'h:spring', 'the spring hint waits for the reveal');
})();
// running down after, with nobody to wind you: you wake on the cloakroom bench
(function () {
  var w = from('ch1_bare');
  w.cmd(A, 'wear gloves');
  for (var i = 0; i < 40 && !w.clue('wound_unseen'); i++) w.cmd(A, i % 2 ? 'n' : 's');
  ok(w.clue('wound_unseen') && w.room(A) === 'cloakroom', 'running down after the reveal: somebody winds you, and leaves you in the cloakroom');
  ok(w.saw(A, /You are running down/), 'the warning, now you know');
})();
// the watchman sees your bare brass hands
(function () {
  var w = from('ch1_bare');
  w.cmd(A, 's'); w.cmd(A, 's');
  ok(w.room(A) === 'cloakroom' && w.g.state.counts.caught === 1, 'Tolley sees your hands, and you run');
  ok(!w.clue('cottle_plan'), 'and miss Sir Ambrose on the telephone');
  w.cmd(A, 'wear gloves');
  w.cmd(A, 'e');
  ok(w.room(A) === 'vestibule' && w.clue('cottle_plan'), 'gloves on: you walk past him, and hear the call');
})();
// the heart without Dimity's humming: work the tune out
(function () {
  var w = from('ch3_start');
  ok(w.g.puzzleSpec(A, 'heart').demo === true, 'with the humming, a demo');
  var w2 = new K.Session(STORY, t);
  w2.ev(A, { type: 'name', name: 'Ada' });
  w2.g.state.solved.blueprint = true;
  ok(!w2.g.puzzleSpec(A, 'heart').demo, 'without it, no demo');
})();
// the dog won't take an empty hand, and Dimity gives a biscuit in any chapter
(function () {
  var w = new K.Session(STORY, t);
  w.ev(A, { type: 'name', name: 'Ada' });
  w.g.state.ch = 2; w.g.state.solved.blueprint = true;
  w.go(A, 'boiler');
  w.cmd(A, 'feed sprocket', true);
  ok(!w.flag('sprocket_fed') && w.saw(A, /Mrs\. Dimity keeps biscuits/), 'nothing for Sprocket: he points you to the tea cart');
  w.go(A, 'tea');
  w.cmd(A, 'talk to dimity');
  ok(w.has(A, 'biscuit') && !w.has(A, 'teacup'), 'Dimity, in chapter 2: a biscuit, no tea');
})();
// every ending, with each afterword
(function () {
  var routes = [
    { id: 'neither', at: 'ch2_safe', heist: false, forgery: false, re: /no paper to show and no money to pay/ },
    { id: 'forgery', at: 'ch2_safe', heist: false, forgery: true },
    { id: 'heist', at: 'ch2_safe', heist: true, forgery: false },
    { id: 'both', at: 'named', heist: true, forgery: true }
  ];
  ['walk', 'speak', 'butler'].forEach(function (c) {
    routes.forEach(function (r) {
      var w = from(r.at);
      if (r.at === 'ch2_safe') {
        if (r.heist) {
          w.walk(A, 'wonders'); w.cmd(A, 'ask isabeau about heist');
          w.walk(A, 'boiler'); w.cmd(A, 'feed biscuit to sprocket'); w.cmd(A, 'examine valves'); w.solve(A, 'conduit');
          w.cmd(A, 'w'); w.cmd(A, 'examine pedestal'); w.solve(A, 'plate');
          w.walk(A, 'wonders'); w.cmd(A, 'give lens to isabeau');
          w.walk(A, 'office');
        }
        if (!r.forgery) { w.g.state.items.withdrawal = null; }
        w.solve(A, 'safe');
        ok(!!w.clue('forgery') === r.forgery, r.id + ': forgery ' + r.forgery);
        ok(w.flag('heist_done') === r.heist, r.id + ': heist ' + r.heist);
        w.walk(A, 'booth');
        w.cmd(A, 'talk to dimity');
        w.cmd(A, 'ask dimity about theodora');
        ok(w.flag('named'), r.id + ': named');
      }
      var before = w.g.msgsFor(A).length;
      ok(w.ev(A, { type: 'choose', choice: c }), 'ending: ' + c + ' / ' + r.id);
      ok(w.g.state.ended && w.g.state.ch === 4, c + ' / ' + r.id + ': ended in the epilogue');
      var out = w.g.msgsFor(A).slice(before).map(function (m) { return m.text; }).join('\n');
      ok(out.indexOf(STORY.epilogues[c].slice(0, 40)) >= 0 || out.length > 400, c + ' / ' + r.id + ': its epilogue');
      if (r.re) ok(r.re.test(out), c + ' / ' + r.id + ': the afterword fits');
      ok(!/undefined|\{name\}/.test(out) && /Mara/.test(out), c + ' / ' + r.id + ': the name is filled in');
    });
  });
})();
// playful verbs all answer, before and after the reveal
['ch0_nave', 'ch2_start'].forEach(function (k) {
  var w = from(k);
  ['jump', 'dance', 'sing', 'hum', 'whistle', 'shout', 'pray', 'cry', 'sleep', 'breathe', 'eat', 'swim', 'sit', 'wind', 'listen', 'smell', 'wait'].forEach(function (c) {
    var before = w.g.msgsFor(A).length;
    w.cmd(A, c, true);
    var out = w.g.msgsFor(A).slice(before).map(function (m) { return m.text; }).join(' ');
    ok(out.length > 0 && !/undefined/.test(out), 'playful (' + k + '): ' + c);
    if (k === 'ch0_nave') ok(!/winding key|mainspring|clockwork|automaton/i.test(out), 'no spoiler before the reveal: ' + c);
  });
});

// ------------------------------------------------------------------ 5. replay determinism (and --dump)
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events in reverse order gives the same state');
var g3 = new E.Game(STORY);
for (var i = 0; i < events.length; i += 7) g3.add(events.slice(i, i + 7));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'replaying in batches gives the same state');

// ------------------------------------------------------------------ 6. art
(function () {
  ok(Art.sets().indexOf('likeness') >= 0, 'the likeness art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'likeness'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'likeness', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      ok(/stroke-width="1.6"/.test(svg.slice(0, 400)), id + ': portrait stroke 1.6');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  ok(Art.setKeys('likeness').portraits.length === npcs.length, 'a portrait for every person');
  items.forEach(function (id) {
    var key = STORY.items[id].art;
    ok(Art.hasItem(key, 'likeness'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'likeness' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  Art.setKeys('likeness').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'likeness' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !/NaN|undefined/.test(svg), 'item ' + k + ' follows the conventions');
    ok(Art.items.indexOf(k) < 0, 'item art id ' + k + ' doesn’t shadow the shared art');
  });
  Art.setKeys('likeness').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait id ' + k + ' doesn’t shadow the shared art'); });
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-art-.*\.js$/.test(f) && !/\.test\.js$/.test(f); }).forEach(function (f) {
    try { require('./' + f); } catch (e) { /* another story's art */ }
  });
  Art.sets().filter(function (x) { return x !== 'likeness'; }).forEach(function (set) {
    var o = Art.setKeys(set) || { portraits: [], items: [] };
    Art.setKeys('likeness').portraits.forEach(function (k) { ok(o.portraits.indexOf(k) < 0, 'portrait id ' + k + ' unique (also in ' + set + ')'); });
    Art.setKeys('likeness').items.forEach(function (k) { ok(o.items.indexOf(k) < 0, 'item art id ' + k + ' unique (also in ' + set + ')'); });
  });
})();

t.done('likeness story');
