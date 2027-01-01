/* Walkthrough test for "The Salt Vigil" (keepers-story-vigil.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-vigil.test.js [-v] [--dump file.json]
 * A one-player story with no partner at all: the apparitor (lane A) plays the whole case
 * alone. Checks lint and shape, the wording rules (nothing may speak of a partner), the
 * puzzle specs, a full walkthrough from the causeway to the end with every hint tier and
 * the goal list pointing at the current step, the gates, the solo refusals, the evidence
 * routes past each lie, a wrong accusation, all three endings, replay determinism and the art. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-vigil.js');
var Art = require('./keepers-art.js');
require('./keepers-art-vigil.js');
var M = require('./keepers-mini.js'), MP = M._pure;
var AUDIO = require('./keepers-audio.js')._defs;

var t = K.tester();
var ok = t.ok;
var A = 'A';

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'vigil', 'story id');
ok(STORY.players === 1 && !STORY.bot && !STORY.holds, 'solo: one player, no bot, no holds');
ok(E.isSolo(STORY), 'the engine treats it as solo');
ok(STORY.selfWatch === true, 'the player catches tells alone (selfWatch)');
ok(STORY.title && STORY.kicker && STORY.kicker.length <= 60 && STORY.blurb, 'title, kicker (≤ 60), blurb');

var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs);
var puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
ok(rooms.length >= 9 && rooms.length <= 14, 'nine to fourteen rooms (' + rooms.length + ')');
ok(items.length >= 15 && items.length <= 25, 'fifteen to twenty-five items (' + items.length + ')');
ok(npcs.length >= 4 && npcs.length <= 6, 'four to six people (' + npcs.length + ')');
ok(clues.length >= 15 && clues.length <= 25, 'fifteen to twenty-five clues (' + clues.length + ')');
ok(clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; }).length >= 2, 'at least two lies on the board');
ok(Object.keys(STORY.areas).length >= 2 && Object.keys(STORY.areas).length <= 3, 'two or three areas');

// chapters: five and an epilogue, each with music that exists, a time of day, a date and a clock
ok(STORY.chapters.length === 6, 'five chapters and an epilogue');
(function () {
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); };
  var prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(c.title && typeof c.sub === 'string', 'chapter ' + i + ' has a title and sub');
    ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music exists: ' + c.music);
    ok(/^(dawn|day|dusk|night)$/.test(c.time), 'chapter ' + i + ' time of day');
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a date and a clock');
    if (c.until) ok(HM.test(c.until) && mins(c.until) > mins(c.clock), 'chapter ' + i + ' until comes after its clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + (prev.until || prev.clock), 'chapter ' + i + ' begins after chapter ' + (i - 1) + ' ends');
    if (i >= 1 && i <= 4) ok(typeof c.intro === 'string' && c.intro.length > 100, 'chapter ' + i + ' has an intro');
    prev = c;
  });
  for (var i = 0; i <= 4; i++) {
    ok(STORY.goals.some(function (g) { return g.if === 'ch=' + i; }), 'chapter ' + i + ' has goals');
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
// people: a character card, a voice, and the suspects
npcs.forEach(function (id) {
  var n = STORY.npcs[id];
  ok(!!n.about && !!n.about.age && !!n.about.role, id + ': a character card');
  ok(!!n.greet && !!n.topics && Object.keys(n.topics).length >= 3, id + ': greets and has things to say');
});
ok(STORY.accuse.suspects.length >= 3 && STORY.accuse.suspects.length <= 4, 'three or four suspects');
ok(STORY.accuse.suspects.indexOf(STORY.accuse.answer.who) >= 0, 'the culprit is a suspect');
ok(STORY.accuse.hows.some(function (h) { return h.id === STORY.accuse.answer.how; }) && STORY.accuse.whys.some(function (h) { return h.id === STORY.accuse.answer.why; }), 'the how and the why are options');
ok(STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4, 'four hows and four whys');
ok(STORY.choices.options.length === 3, 'three ending choices');
// puzzles: different kinds, each with tiered hints and a way to reopen it
(function () {
  var kinds = {};
  puzzles.forEach(function (p) {
    var pz = STORY.puzzles[p];
    kinds[pz.spec.kind] = 1;
    ok(pz.title && pz.hints && pz.hints.length >= 2, p + ': a title and tiered hints');
    ok(M.kinds.indexOf(pz.spec.kind) >= 0, p + ': a real widget kind (' + pz.spec.kind + ')');
  });
  ok(Object.keys(kinds).length === puzzles.length && puzzles.length >= 3 && puzzles.length <= 5, 'three to five puzzles, all of different kinds: ' + Object.keys(kinds).join(','));
})();
// every hint and goal stage has two tiers or more
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 2, 'hint ' + h.id + ' has two tiers or more'); });
ok(STORY.hints[STORY.hints.length - 1].if == null, 'a catch-all hint comes last (the engine’s fallback speaks of a partner)');
// ui wording
['loading', 'finding', 'stay', 'endButton', 'told', 'endPortrait', 'nameA', 'accuseNote', 'chooseNote', 'accuseSolo', 'alone', 'soloChat'].forEach(function (k) {
  ok(typeof STORY.ui[k] === 'string' && STORY.ui[k].length > 0, 'ui.' + k);
});
ok(STORY.verbs && STORY.verbs.think, 'its own *think* (the default one speaks of a partner)');

// ------------------------------------------------------------------ 1. wording: solo, American, original
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-vigil.js'), 'utf8');
var ART_SRC = fs.readFileSync(path.join(__dirname, 'keepers-art-vigil.js'), 'utf8');
(function () {
  // Nothing a player reads may speak of a partner, chat, signals, sending or giving to someone else.
  var told = [STORY.help, STORY.waitText, STORY.watchText, STORY.onStart.say, STORY.accuse.notYet];
  Object.keys(STORY.ui).forEach(function (k) { told.push(STORY.ui[k]); });
  STORY.hints.forEach(function (h) { told = told.concat(h.tiers); });
  STORY.goals.forEach(function (g) { told.push(g.text); });
  puzzles.forEach(function (p) { told = told.concat(STORY.puzzles[p].hints); });
  told.forEach(function (x) {
    ok(!/partner|\bchat\b|signal|\bsend\b|\bping\b|both of you|each other|compare notes|\{them\}|\{B\}|\b(give|hand|pass) (it|them|this|that) (to|over to) (them|your|the other)/i.test(x), 'solo wording: ' + String(x).slice(0, 60));
  });
  ok(!/partner|\{them\}|\{B\}|\bping\b/i.test(SRC), 'no partner anywhere in the story');
  // American spelling and words
  ['colour', 'grey', 'centre', 'travelled', 'favour', 'honour', 'neighbour', 'metre', 'theatre', 'realise', 'organise', 'programme', 'tyre', 'kerb',
    'torch', 'jewellery', 'jeweller', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
    'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'pavement', 'queue', 'jumper', 'amongst', 'afterwards', 'spoilt', 'dreamt',
    'postal order', 'odour', 'labour', 'behaviour', 'armour'].forEach(function (w) {
    ok(!new RegExp('\\b' + w + '\\b', 'i').test(SRC + ART_SRC), 'American spelling and words: no “' + w + '”');
  });
  ok(!/[^\\]'[A-Za-z ]*\b(don|isn|won|can|it|you|he|she|that)'[a-z]/.test(SRC.replace(/'[a-z_:>=!|. 0-9*-]*'/g, '')), 'curly apostrophes in text');
  // no names borrowed from the other stories
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).join(' ').toLowerCase().split(/\s+/);
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story-.*\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-vigil.js' && !/-knell\.js$/.test(f); }).forEach(function (f) {   // in Ring for No One Living the people of this story come back
    var other;
    try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) {
      String(other.npcs[id].name || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2 && !/^(the|father|mother|miss|mrs|mr|dr|old|young)$/.test(w); }).forEach(function (w) {
        ok(mine.indexOf(w) < 0, 'no name borrowed from ' + f + ': ' + w);
      });
      ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id);
    });
  });
  // it also loads as a plain browser script
  var win = {};
  vm.runInNewContext(SRC, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.vigil && win.__KeepersStories.vigil.id === 'vigil', 'registers window.__KeepersStories.vigil');
})();

// ------------------------------------------------------------------ 2. the puzzles are solvable, and fair
(function () {
  var PZ = STORY.puzzles;
  // the salt-book: the clues have exactly one solution, and it is the answer
  var g = PZ.ledger.spec;
  ok(MP.gridCheck(g, MP.gridSolution(g)), 'salt-book: the answer checks');
  ok(g.answer.some(function (r) { return r.join() === 'Hall,Ham-salt,Wed 20'; }), 'salt-book: ham-salt to the Hall on Wednesday');
  // the sin-book: atbash, as Tansy says (first over last)
  var c = PZ.book.spec;
  var enc = MP.cipherEncode('atbash', c.answer);
  ok(MP.cipherDecode('atbash', enc) === c.answer, 'sin-book: the cipher round-trips');
  ok(enc.indexOf('ZHSWLDM') === 0 && PZ.book.hints[1].indexOf('ZHSWLDM') >= 0, 'sin-book: the hint shows the real enciphered name');
  // the weir: solvable from the start, and the board's settings are the goal
  var w = PZ.weir.spec;
  ok(MP.toggleSolve(w) != null, 'weir: the paddles can be set');
  var want = { 'MERE SLUICE': 1, 'RIVER GATE': 1, 'EEL TRAP': 0, 'VILLAGE DYKE': 0, 'HALL DRAIN': 1 };
  w.labels.forEach(function (l, i) { ok(w.goal[i] === want[l.toUpperCase()], 'weir: ' + l + ' as the board says'); });
  ok(STORY.features.weirboard.desc.say.indexOf('MERE SLUICE — UP. RIVER GATE — UP. EEL TRAP — DOWN. VILLAGE DYKE — DOWN. HALL DRAIN — UP') >= 0, 'weir: the board says so');
  ok(String(w.start) !== String(w.goal), 'weir: not solved at the start');
  // the passing bell: the ringers' count for a man of thirty-seven, and it agrees with the knell for Aubrey
  function count(sex, age) {
    var out = [], i;
    for (i = 0; i < ({ man: 3, woman: 2, child: 1 })[sex]; i++) out.push('great');
    for (i = 0; i < Math.floor(age / 10); i++) out.push('small');
    for (i = 0; i < age % 10; i++) out.push('great');
    return out;
  }
  ok(PZ.knell.spec.answer.join() === count('man', 37).join(), 'passing bell: three great, three small, seven great for Absalom (37)');
  ok(count('man', 20).join() === 'great,great,great,small,small', 'the knell heard on the first night is a man of twenty');
  ok(PZ.knell.spec.answer.length === 13, 'thirteen strokes');
  ok(PZ.knell.spec.pads.every(function (p) { return p.sep || PZ.knell.spec.answer.indexOf(p.id) >= 0; }), 'passing bell: both bells are used');
  // the loaf: a picture to cut up
  ok(/viewBox="0 0 300 300"/.test(PZ.loaf.spec.svg) && !/NaN|undefined/.test(PZ.loaf.spec.svg), 'loaf: a clean svg');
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
function step(id) {
  var left = s.g.view(A).goals.filter(function (g) { return !g.done && /^g_/.test(g.id); });
  ok(left.length && left[0].id === 'g_' + id, 'the Notes tab points at "' + id + '" (first open goal: ' + (left[0] && left[0].id) + ')');
  hintAll(id);
}
function chIs(n, label) { ok(s.g.state.ch === n, label + ': chapter ' + n + ' (is ' + s.g.state.ch + ')'); }
function saw(re, label) { ok(s.saw(A, re), label); }
var CK = {};
function mark(k) { CK[k] = s.all().length; }

// ---- chapter 0: the causeway
s.ev(A, { type: 'name', name: 'Agnes' });
ok(s.room(A) === 'causeway' && s.has(A, 'writ'), 'starts on the causeway with the writ');
ok(!s.g.state.p.B.joined && s.g.state.solo, 'nobody else ever joins');
chIs(0, 'start');
saw(/apparitor of the Consistory Court/, 'the opening');
// the solo refusals
ok(s.ev(A, { type: 'chat', text: 'hello?' }) === false && s.saw(A, new RegExp(STORY.ui.soloChat.slice(0, 30))), 'talking to a partner: the soloChat line');
ok(s.ev(A, { type: 'ping', what: 'here' }) === false && s.saw(A, new RegExp(STORY.ui.alone.slice(0, 30))), 'signaling: the alone line');
ok(s.ev(A, { type: 'give', item: 'writ', to: 'partner' }) === false, 'giving to a partner is refused');
ok(s.ev(A, { type: 'send', item: 'writ' }) === false && s.has(A, 'writ'), 'sending is refused, and the writ stays');
ok(s.cmd(A, 'drop writ', true) === false && s.has(A, 'writ'), 'the writ can’t be dropped');
s.cmd(A, 'think');
ok(!/partner/i.test(s.last(A)), 'thinking alone');
s.cmd(A, 'w', true);
saw(/eleven miles of road to Wendmouth/, 'no way back to Wendmouth');
step('writ');
s.cmd(A, 'read writ');
ok(s.clue('writ_letter') && s.flag('read_writ'), 'the writ, and A. C.’s letter');
step('inn');
s.cmd(A, 'e');
ok(s.room(A) === 'inn', 'at the Bittern');
saw(/the fen’s coming in with you/, 'Dorcas greets you');
ok(s.cmd(A, 'u', true) === false, 'no room without asking');
step('room');
s.cmd(A, 'talk to dorcas');
s.cmd(A, 'ask dorcas about absalom');
saw(/Get yourself a room first/, 'Dorcas: a room first');
s.cmd(A, 'ask dorcas about a room');
ok(s.flag('got_room'), 'a room under the eaves');

// ---- chapter 1: the first night
chIs(1, 'asked for a room');
saw(/laying a line of salt along every sill/, 'chapter 1 intro');
ok(s.cmd(A, 's', true) === false && !s.has(A, 'lantern'), 'the fen is black without a lantern');
step('absalom');
s.cmd(A, 'ask dorcas about absalom');
ok(s.has(A, 'lantern'), 'Dorcas gives you a lantern');
s.cmd(A, 'examine crocks');
s.cmd(A, 'ask dorcas about salt');
s.cmd(A, 'ask dorcas about the sills');
step('body');
s.cmd(A, 's');
ok(s.room(A) === 'hut', 'at the sin-eater’s hut');
s.cmd(A, 'talk to tansy');
s.cmd(A, 'ask tansy about the salt');
saw(/Look at him first/, 'Tansy: look at him first');
s.cmd(A, 'examine absalom');
ok(s.clue('mouth_salt'), 'the salt in his mouth');
step('tansy');
s.cmd(A, 'ask tansy about the salt');
ok(s.clue('cloth') && s.has(A, 'salt_twist'), 'the bitten cloth; Tansy gives you a twist of the salt');
s.cmd(A, 'ask tansy about his book');
ok(!s.has(A, 'sinbook'), 'the book waits for daylight');
s.cmd(A, 'ask tansy about sin-eating');
ok(s.g.state.notes && JSON.stringify(s.g.state).indexOf('stamps') >= 0, 'the bread-stamps go in the notes');
s.cmd(A, 'ask tansy about wednesday night');
s.cmd(A, 'examine stamps');
s.cmd(A, 'take tract');
ok(s.has(A, 'tract'), 'the minister’s tract');
step('loaf');
s.cmd(A, 'search hearth');
ok(s.flag('hearth_searched'), 'the hearth searched');
s.cmd(A, 'take loaf');
s.cmd(A, 'take button');
ok(s.has(A, 'wakeloaf') && s.has(A, 'jet_button') && s.clue('jet_button'), 'the burned loaf and a jet button');
s.cmd(A, 'examine loaf');
puzzleHints('loaf');
s.solve(A, 'loaf');
ok(s.clue('knot_loaf'), 'the knot, and A · A');
s.cmd(A, 'ask tansy about the loaf');
saw(/He never put it on the fire/, 'Tansy on the loaf');
mark('ch1_tract');
// too early to sleep
s.walk(A, 'room');
s.cmd(A, 'sleep');
chIs(1, 'sleeping too early');
saw(/You won’t sleep\. Not yet — not with the squire not yet called on and the minister not yet called on\./, 'sleep lists what is left');
step('hall');
s.go(A, 'hall');
ok(s.cmd(A, 'n', true) === false, 'the study is locked');
s.cmd(A, 'talk to squire');
s.cmd(A, 'watch squire');
s.cmd(A, 'ask squire about wednesday night');
ok(s.flag('caught:ashdown_house') && s.clue('lie_ashdown_house'), 'caught: the squire’s hand goes to the missing button');
s.cmd(A, 'examine squire');
ok(s.clue('coat_button'), 'the button matches his coat');
s.cmd(A, 'examine aubrey');
s.cmd(A, 'examine clocks');
s.cmd(A, 'take skates');
ok(s.has(A, 'skates'), 'the skates');
s.cmd(A, 'talk to mrs ashdown');
s.cmd(A, 'watch mrs ashdown');
s.cmd(A, 'ask mrs ashdown about the vigil');
ok(!s.flag('caught:honora_vigil') && !s.has(A, 'study_key'), 'Mrs. Ashdown won’t talk in front of him yet');
step('chapel');
s.go(A, 'chapel');
s.cmd(A, 'talk to mallory');
s.cmd(A, 'ask mallory about the sin-eating');
s.cmd(A, 'watch mallory');
s.cmd(A, 'ask mallory about wednesday night');
ok(s.flag('caught:mallory_hut') && s.clue('lie_mallory_hut') && s.clue('mallory_truth'), 'caught: the minister’s boots; he went at ten');
s.cmd(A, 'examine words');
s.go(A, 'reeds');
ok(s.cmd(A, 'e', true) === false && s.room(A) === 'reeds', 'no punt out onto the mere without the pole');
saw(/there’s no pole in it/, 'the punt has no pole');
s.go(A, 'weir');
s.cmd(A, 'talk to tobit');
s.cmd(A, 'ask tobit about the bell');
ok(!s.saw(A, /And Friday, the night you come/), 'Tobit doesn’t speak of a bell that hasn’t rung yet');
step('sleep1');
s.walk(A, 'room');
s.cmd(A, 'sleep');

// ---- chapter 2: the bell under the water
chIs(2, 'after the first night');
ok(s.flag('sill_broken'), 'the salt on the sill is broken');
saw(/One\. Two\. Three\.\nThen, quick and high, a smaller bell: one, two\./, 'the bell in the night');
s.cmd(A, 'examine sill');
saw(/parted, not scattered/, 'the parted salt');
s.cmd(A, 'sleep');
chIs(2, 'no sleeping by day');
mark('ch2');
step('salt');
s.cmd(A, 'd');
s.cmd(A, 'show salt to dorcas');
ok(s.has(A, 'ledger') && s.flag('salt_named'), 'Dorcas names the ham-salt, and gives you her book');
step('ledger');
s.cmd(A, 'show salt-book to dorcas');
saw(/Have you made it out\?/, 'not before it’s made out');
s.cmd(A, 'examine salt-book');
puzzleHints('ledger');
s.solve(A, 'ledger');
ok(s.clue('ham_salt'), 'ham-salt to the Hall on Wednesday, fetched by himself');
step('dorcas');
s.cmd(A, 'talk to dorcas');
s.cmd(A, 'watch dorcas');
s.cmd(A, 'ask dorcas about wednesday night');
ok(s.flag('caught:dorcas_night') && s.clue('lie_dorcas_night') && s.clue('dorcas_truth'), 'caught: Dorcas’s muddy shawl; a lantern on the Hall path');
s.cmd(A, 'ask dorcas about the bell');
s.cmd(A, 'ask dorcas about the flood');
step('book');
s.go(A, 'hut');
s.cmd(A, 'ask tansy about his book');
ok(s.has(A, 'sinbook'), 'Absalom’s sin-book');
s.cmd(A, 'ask tansy about folded hands');
s.cmd(A, 'read sin-book');
puzzleHints('book');
s.solve(A, 'book');
ok(s.clue('book_last'), 'ASHDOWN SAID HE WOULD COME BACK');
step('tobit');
s.cmd(A, 'e');
ok(s.room(A) === 'weir', 'at the eel-weir');
s.cmd(A, 'pull paddles');
ok(!s.g.state.flags.low_water, 'Tobit warns you off the paddles by day');
s.cmd(A, 'talk to tobit');
s.cmd(A, 'ask tobit about the punt');
s.cmd(A, 'watch tobit');
s.cmd(A, 'ask tobit about finding aubrey');
ok(s.flag('caught:tobit_ice') && s.clue('lie_tobit_ice') && s.clue('tobit_truth') && s.has(A, 'pole'), 'caught: the rope burns on Tobit’s hands; he gives you the pole');
s.cmd(A, 'ask tobit about the flood');
step('tower');
s.cmd(A, 'e');
s.cmd(A, 'e');
ok(s.room(A) === 'mere', 'out on the mere');
s.cmd(A, 'examine roofs');
s.cmd(A, 's');
s.cmd(A, 'read stone');
saw(/AND ONE WAS GIVEN BACK/, 'the stone on the island');
s.cmd(A, 'n');
s.cmd(A, 'n');
ok(s.room(A) === 'tower', 'in the bell tower');
ok(s.cmd(A, 'd', true) === false, 'the stair goes down into black water');
s.cmd(A, 'ring bell');
ok(!s.g.state.solved.knell, 'not yet: you don’t know whose name the bell would carry');
s.cmd(A, 'read board');
ok(s.clue('midnight_knell'), 'the ringers’ count: a man of twenty');
s.cmd(A, 'examine coat');
s.cmd(A, 'take letter');
ok(s.clue('aubrey_letter'), 'Aubrey’s letter');

// ---- chapter 3: low water
chIs(3, 'after the tower');
ok(s.room(A) === 'inn', 'back at the Bittern for the night');
saw(/Mrs\. Ashdown would be grateful/, 'chapter 3 intro');
mark('ch3');
step('honora');
s.go(A, 'hall');
s.cmd(A, 'talk to mrs ashdown');
s.cmd(A, 'watch mrs ashdown');
s.cmd(A, 'ask mrs ashdown about the vigil');
ok(s.flag('caught:honora_vigil') && s.clue('lie_honora_vigil') && s.clue('honora_truth') && s.has(A, 'study_key'), 'caught: she looks at the study door; the key');
s.cmd(A, 'show letter to mrs ashdown');
s.cmd(A, 'ask squire about the flood');
step('study');
s.cmd(A, 'n');
ok(s.room(A) === 'study', 'in the study');
s.cmd(A, 'examine coat');
s.cmd(A, 'examine window');
s.cmd(A, 'take map');
ok(s.clue('map1868'), 'the map: “If it comes to it — here.”');
step('weir');
s.go(A, 'weir');
s.cmd(A, 'read board');
s.cmd(A, 'pull paddles');
puzzleHints('weir');
s.solve(A, 'weir');
ok(s.flag('low_water'), 'the mere goes down');
step('crypt');
s.go(A, 'hut');
s.cmd(A, 'ask tansy about low water');
ok(s.has(A, 'tansy_charm'), 'Tansy’s hag-stone');
s.go(A, 'tower');
s.cmd(A, 'd');
ok(s.room(A) === 'nave', 'down in the drowned nave');
s.cmd(A, 'examine fallen bell');
s.cmd(A, 'd');
ok(s.room(A) === 'crypt', 'in the crypt');
saw(/Thirteen strokes\.\nThere is nobody up there\./, 'the bell rings on its own');
s.cmd(A, 'use hag-stone');
saw(/the fourteenth place at the end of the shelf is not empty/, 'through the hag-stone');
s.cmd(A, 'take register');
ok(s.clue('register'), 'the parish register: the thirteen');
s.cmd(A, 'u');
s.cmd(A, 'u');
saw(/Somebody came out here for a letter\. You have it\./, 'somebody came for the letter');
step('sleep3');
s.go(A, 'room');
s.cmd(A, 'sleep');

// ---- chapter 4: the wake
chIs(4, 'after the second night');
ok(!s.flag('low_water'), 'the water is back');
ok(s.g.npcRoom('dorcas') === 'hall' && s.g.npcRoom('mallory') === 'hall' && s.g.npcRoom('tobit') === 'hall', 'everyone has gone up to the Hall');
mark('ch4');
step('tansy4');
s.go(A, 'hut');
s.cmd(A, 'ask tansy about ringing for absalom');
ok(s.flag('knell_asked'), 'Tansy asks you to ring for him');
step('knell');
ok(s.ev(A, { type: 'accuse', who: 'ashdown', how: 'smother', why: 'cut' }) === false, 'no accusing before the wake');
saw(/Not yet\. In Hask you will say it once/, 'the notYet line');
s.go(A, 'tower');
s.cmd(A, 'ring bell');
puzzleHints('knell');
s.solve(A, 'knell');
saw(/one small, high, clear note answers/, 'the drowned treble answers');
ok(s.g.npcRoom('tansy') === 'hall', 'Tansy goes up to the wake');
step('wake');
s.go(A, 'hall');
ok(s.flag('wake'), 'the wake');
saw(/Say you have no objection, and let the child eat/, 'the squire at the wake');
mark('wake');
step('accuse');
ok(s.ev(A, { type: 'accuse', who: 'ashdown', how: 'smother', why: 'cut' }), 'the accusation');
saw(new RegExp(STORY.ui.accuseSolo), 'the accuseSolo line');
saw(/You have all of it — who, and how, and why/, 'all of it');
saw(/I put his own cloth over his face and I held it there until he was still/, 'the squire confesses');
ok(s.flag('confessed'), 'confessed');
s.ev(A, { type: 'accuse', who: 'ashdown', how: 'smother', why: 'cut' });
saw(/It doesn’t need saying twice/, 'said once is enough');
mark('confessed');
hintAll('choose');
ok(s.g.view(A).goals.some(function (g) { return g.id === 'g_choose' && !g.done; }), 'the choice is a goal');
ok(s.ev(A, { type: 'choose', choice: 'water' }), 'the choice');

// ---- epilogue
chIs(5, 'the epilogue');
ok(s.g.state.ended, 'ended');
saw(/the first sin-eater ever to lie in hallowed ground at Hask/, 'the water epilogue');
saw(/Ezra Mallory pays for a stone/, 'side thread: the minister');
saw(/Tobit Loam gives up the eels/, 'side thread: Tobit and Tansy');
saw(/a can of soup by the back door/, 'side thread: Dorcas');
saw(/NOT WHAT IT WAS SAID TO BE/, 'the last line');
ok(s.ev(A, { type: 'hint' }) === false, 'no hints once it’s over');
ok(s.g.view(A).goals.filter(function (g) { return !g.done; }).length === 0, 'every goal done at the end: ' + s.g.view(A).goals.filter(function (g) { return !g.done; }).map(function (g) { return g.id; }).join(','));
puzzles.forEach(function (p) { ok(!!s.g.state.solved[p], 'puzzle solved: ' + p); });
var missing = clues.filter(function (c) { return !s.clue(c); });
ok(missing.length === 0, 'every clue card found: missing ' + missing.join(','));
ok(Art.hasPortrait(STORY.ui.endPortrait, 'vigil'), 'the end portrait exists');

// ------------------------------------------------------------------ 4. replays from a checkpoint, for the other routes
var events = s.all();
function from(k) {
  var w = new K.Session(STORY, t);
  events.slice(0, CK[k]).forEach(function (e) { var b = {}; for (var x in e) if (x !== 'by' && x !== 'n' && x !== 't') b[x] = e[x]; w.ev(A, b); });
  return w;
}

// the minister, through his own tract instead of his boots
(function () {
  var w = from('ch1_tract');
  w.go(A, 'chapel');
  w.cmd(A, 'talk to mallory');
  w.cmd(A, 'show tract to mallory');
  ok(w.clue('mallory_truth') && !w.clue('lie_mallory_hut'), 'evidence route: the tract gets the minister’s truth');
  // the skates, the first night: Tobit gives up the pole, but nobody punts the mere in the dark
  w.go(A, 'hall');
  w.cmd(A, 'take skates');
  w.go(A, 'weir');
  w.cmd(A, 'give skates to tobit');
  ok(w.clue('tobit_truth') && w.has(A, 'pole') && w.has(A, 'skates'), 'giving works like showing, and the skates come back');
  w.go(A, 'reeds');
  ok(w.cmd(A, 'e', true) === false && w.saw(A, /Not in this dark/), 'the mere waits for daylight');
})();

// the day, through evidence instead of tells: Dorcas's own book, the skates, the jet button
(function () {
  var w = from('ch2');
  w.cmd(A, 'd');
  w.cmd(A, 'give salt to dorcas');
  ok(w.has(A, 'ledger') && w.has(A, 'salt_twist'), 'giving the salt works like showing it, and it comes back');
  w.cmd(A, 'examine salt-book');
  w.solve(A, 'ledger');
  w.cmd(A, 'show salt-book to dorcas');
  ok(w.clue('dorcas_truth') && !w.clue('lie_dorcas_night'), 'evidence route: Dorcas’s book gets her truth');
  w.go(A, 'hut');
  w.cmd(A, 'ask tansy about his book');
  w.cmd(A, 'read sin-book');
  w.solve(A, 'book');
  w.cmd(A, 'e');
  w.cmd(A, 'show skates to tobit');
  ok(w.clue('tobit_truth') && w.has(A, 'pole') && !w.clue('lie_tobit_ice'), 'evidence route: the skates get Tobit’s truth and the pole');
  w.cmd(A, 'e'); w.cmd(A, 'e'); w.cmd(A, 'n');
  w.cmd(A, 'search coat');
  w.cmd(A, 'take letter');
  ok(w.g.state.ch === 3, 'evidence route: on to the second night');
  w.go(A, 'hall');
  w.cmd(A, 'show button to mrs ashdown');
  ok(w.clue('honora_truth') && w.has(A, 'study_key') && !w.clue('lie_honora_vigil'), 'evidence route: the jet button gets Mrs. Ashdown’s truth and the key');
  w.cmd(A, 'n');
  ok(w.room(A) === 'study', 'evidence route: into the study');
})();

// gates on the second night: the crypt waits for low water, and sleep waits for the work
(function () {
  var w = from('ch3');
  w.go(A, 'room');
  w.cmd(A, 'sleep');
  ok(w.g.state.ch === 3 && w.saw(A, /Mrs\. Ashdown waiting for you at the Hall, the squire’s study unsearched, the paddles at the weir unset and the crypt unvisited/), 'no sleep before the night’s work');
  w.go(A, 'tower');
  ok(w.cmd(A, 'd', true) === false, 'the crypt waits for low water');
})();

// a wrong accusation still brings the confession; so does the right name with the wrong how
(function () {
  var w = from('wake');
  ok(w.ev(A, { type: 'accuse', who: 'mallory', how: 'poison', why: 'heathen' }), 'a wrong accusation is heard');
  ok(w.saw(A, /I have never laid a hand on any man/) && w.saw(A, /tell them where you were at midnight/) && w.flag('confessed'), 'wrong accusation: the minister denies it, Mrs. Ashdown speaks, the squire confesses');
  var v = from('wake');
  v.ev(A, { type: 'accuse', who: 'ashdown', how: 'drown', why: 'grave' });
  ok(v.saw(A, /You have the right name, if not the whole of it/) && v.flag('confessed'), 'the right name, the wrong how');
  var u = from('wake');
  u.ev(A, { type: 'accuse', who: 'tobit', how: 'fright', why: 'drowned' });
  ok(u.saw(A, /I never touched a living man/) && u.flag('confessed'), 'wrong accusation: Tobit');
})();

// every ending
(function () {
  var texts = {};
  ['me', 'squire', 'water'].forEach(function (c) {
    var w = from('confessed');
    ok(w.ev(A, { type: 'choose', choice: c }), 'ending: ' + c);
    ok(w.g.state.ended && w.g.state.ch === 5 && w.flag('chose:' + c), 'ending ' + c + ': ended in the epilogue');
    var log = w.g.msgsFor(A).map(function (m) { return m.text; }).join('\n');
    texts[c] = log.slice(log.lastIndexOf('One thing is left.'));
  });
  ok(/you eat the father’s/.test(texts.me) && /Roland Ashdown eats/.test(texts.squire) && /give the bread and the salt to the mere/.test(texts.water), 'the three epilogues');
  ok(texts.me !== texts.squire && texts.squire !== texts.water && texts.me !== texts.water, 'three distinct epilogues');
})();

// the catch-all hint, for a state no step covers
(function () {
  var w = new K.Session(STORY, t);
  w.g.state.ch = 5;
  w.ev(A, { type: 'hint' });
  w.ev(A, { type: 'hint' });
  var hs = w.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; });
  ok(hs.length === 2 && hs[0].key === 'h:any' && hs[1].tier === 2 && !/partner/i.test(hs[0].text + hs[1].text), 'the catch-all hint, both tiers, alone');
})();

// playful verbs answer in voice
(function () {
  var w = from('ch1_tract');
  ['jump', 'dance', 'shout', 'whistle', 'pray', 'swim', 'cry', 'hug tansy', 'knock', 'laugh', 'eat loaf', 'smell salt', 'listen', 'smell', 'wait'].forEach(function (c) {
    var before = w.g.msgsFor(A).length;
    w.cmd(A, c);
    ok(w.g.msgsFor(A).length > before, 'playful: ' + c);
  });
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

// ------------------------------------------------------------------ 6. art
(function () {
  ok(Art.sets().indexOf('vigil') >= 0, 'the vigil art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'vigil'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'vigil', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      ok(/stroke-width="1.6"/.test(svg.slice(0, 400)), id + ': portrait stroke 1.6');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  ok(Art.setKeys('vigil').portraits.length === npcs.length, 'a portrait for every person');
  items.forEach(function (id) {
    var key = STORY.items[id].art;
    ok(Art.hasItem(key, 'vigil'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'vigil' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  clues.forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'vigil'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('vigil').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'vigil' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !/NaN|undefined/.test(svg), 'item ' + k + ' follows the conventions');
    ok(Art.items.indexOf(k) < 0, 'item art id ' + k + ' doesn’t shadow the shared art');
  });
  Art.setKeys('vigil').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait id ' + k + ' doesn’t shadow the shared art'); });
  // and no other story set uses the same ids (load every story's art that loads cleanly)
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-art-.*\.js$/.test(f) && !/\.test\.js$/.test(f); }).forEach(function (f) {
    try { require('./' + f); } catch (e) { /* another story's art, still being written */ }
  });
  Art.sets().filter(function (x) { return x !== 'vigil' && x !== 'knell'; }).forEach(function (set) {
    var o = Art.setKeys(set) || { portraits: [], items: [] };
    Art.setKeys('vigil').portraits.forEach(function (k) { ok(o.portraits.indexOf(k) < 0, 'portrait id ' + k + ' unique (also in ' + set + ')'); });
    Art.setKeys('vigil').items.forEach(function (k) { ok(o.items.indexOf(k) < 0, 'item art id ' + k + ' unique (also in ' + set + ')'); });
  });
})();

t.done('vigil story');
