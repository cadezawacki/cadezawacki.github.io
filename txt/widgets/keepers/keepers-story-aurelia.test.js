/* Walkthrough test for "Eleven Carriages to Morning" (keepers-story-aurelia.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-aurelia.test.js [-v] [--dump file.json]
 * Plays the whole story as two inspectors, checking every chapter, every two-player hold,
 * the watch/tell mechanic, the negative case of each major gate, the accusation and the
 * choice; then replay determinism, turn mode, puzzle specs and the story's art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-aurelia.js');
require('./keepers-art-aurelia.js');
var Art = require('./keepers-art.js');
var M = require('./keepers-mini.js'), MP = M._pure;

var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';

// ------------------------------------------------------------------ 0. lint, shape, wording rules
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));

// ------------------------------------------------------------------ story data: names, people, clock, calendar
// Every item has its own name (items change hands; "your letter" twice confuses
// the parser and the players), every person has a character card, and every
// chapter has an in-game date and time that move forward.
(function storyDataChecks() {
  var names = {};
  Object.keys(STORY.items).forEach(function (id) {
    var n = String(STORY.items[id].name || '').toLowerCase().replace(/[’']/g, '').trim();
    ok(n && !names[n], 'item name "' + n + '" is unique (' + (names[n] || id) + ', ' + id + ')');
    names[n] = names[n] || id;
  });
  Object.keys(STORY.npcs).forEach(function (id) {
    var a = STORY.npcs[id].about;
    ok(!!a && typeof a.age === 'string' && !!a.age && typeof a.role === 'string' && !!a.role, 'npc ' + id + ' has a character card (about.age, about.role)');
  });
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3); };
  var prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(HM.test(c.clock || ''), 'chapter ' + i + ' has a clock (HH:MM)');
    ok(YMD.test(c.date || ''), 'chapter ' + i + ' has a date (YYYY-MM-DD)');
    if (c.until) ok(HM.test(c.until) && mins(c.until) > mins(c.clock || '00:00'), 'chapter ' + i + ' until comes after its clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + (prev.until || prev.clock), 'chapter ' + i + ' begins after chapter ' + (i - 1) + ' ends');
    prev = c;
  });
  ok(!!STORY.clock && STORY.clock.step > 0 && STORY.clock.step <= 30, 'story clock step');
  var known = { clue: STORY.clues, solved: STORY.puzzles, met: STORY.npcs, has: STORY.items, held: STORY.items, gone: STORY.items, seen: STORY.rooms };
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  (STORY.calendar || []).forEach(function (d, i) {
    ok(YMD.test(d.date || '') && typeof d.label === 'string' && !!d.label, 'calendar entry ' + i + ' has a date and a label');
    String(d.if || '').split(/[\s|]+/).filter(Boolean).forEach(function (t) {
      var m = t.replace(/^!/, '').match(/^([a-z]+):([\w-]+)$/);
      if (m && known[m[1]]) ok(!!known[m[1]][m[2]], 'calendar entry ' + i + ' refers to a real ' + m[1] + ': ' + m[2]);
    });
  });
})();
ok(STORY.id === 'aurelia', 'story id');
var rooms = Object.keys(STORY.rooms), npcs = Object.keys(STORY.npcs), puzzles = Object.keys(STORY.puzzles);
var clues = Object.keys(STORY.clues), holds = Object.keys(STORY.holds);
var suspects = npcs.filter(function (id) { return STORY.npcs[id].suspect; });
var lies = clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; });
ok(rooms.length >= 36 && rooms.length <= 45, 'rooms 36–45: ' + rooms.length);
ok(Object.keys(STORY.areas).length >= 5 && Object.keys(STORY.areas).length <= 6, 'areas 5–6');
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2, id + ' has a map position');
  ok(!!STORY.areas[r.area], id + ' is in a known area');
});
ok(npcs.length >= 9 && npcs.length <= 11, 'npcs 9–11: ' + npcs.length);
ok(suspects.length >= 7 && suspects.length <= 9, 'suspects 7–9: ' + suspects.length);
ok(puzzles.length >= 12 && puzzles.length <= 18, 'puzzles 12–18: ' + puzzles.length);
ok(holds.length >= 8, 'holds ≥ 8: ' + holds.length);
ok(clues.length >= 40 && clues.length <= 60, 'clues 40–60: ' + clues.length);
ok(lies.length >= 4 && lies.length <= 8, 'lie cards 4–8: ' + lies.length);
suspects.forEach(function (id) { ok(!!STORY.clues['person:' + id], 'person card for ' + id); });
var kinds = {}; puzzles.forEach(function (p) { var pz = STORY.puzzles[p]; (pz.spec ? [pz.spec] : pz.specs.map(function (x) { return x.spec; })).forEach(function (sp) { kinds[sp.kind] = 1; }); });
ok(Object.keys(kinds).length >= 9, 'varied widget kinds: ' + Object.keys(kinds).join(','));
puzzles.forEach(function (p) { var pz = STORY.puzzles[p]; ok(pz.title && pz.hints && pz.hints.length >= 2, p + ' has a title and tiered hints'); });
ok(STORY.chapters.length >= 6 && STORY.chapters.length <= 7, 'chapters 6–7');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub != null && c.music && c.time, 'chapter ' + i + ' has title/sub/music/time');
  ok(i === 0 || i === STORY.chapters.length - 1 || !!c.intro, 'chapter ' + i + ' has an intro');
  ok(STORY.goals.some(function (g) { return typeof g.if === 'string' && (g.if.indexOf('ch=' + i) >= 0 || g.if.indexOf('ch>=' + i) >= 0 || (i === 6 && /finale|confessed/.test(g.if))); }), 'chapter ' + i + ' has goals');
});
['partnerWords', 'partnerRole', 'accuseWait', 'accuseNote', 'chooseDisagree', 'chooseNote', 'sendHint', 'sendZone', 'loading', 'finding',
  'inviteKicker', 'inviteBody', 'offline', 'offlineBanner', 'offlineDot', 'partnerAway', 'stay', 'endButton', 'told', 'endPortrait'].forEach(function (k) {
  ok(STORY.ui[k] != null, 'ui.' + k);
});
ok(/\{them\}/.test(STORY.ui.offlineBanner), 'offlineBanner names {them}');
['lost', 'found', 'alone'].forEach(function (k) { ok(!!STORY.hush[k], 'hush.' + k); });
['sendText', 'recvText', 'watchText', 'waitText', 'help'].forEach(function (k) { ok(!!STORY[k], k); });
ok(STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4, 'four hows and four whys');
ok(STORY.choices.options.length === 3, 'three choices');

// names, spelling and tone rules, on the source text of both story files
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-aurelia.js'), 'utf8') + fs.readFileSync(path.join(__dirname, 'keepers-art-aurelia.js'), 'utf8');
var SRC_LC = SRC.toLowerCase();
('beatrix ansel ida margit odile wren jonas bram maud pell clementine otto hester silas nell fitz lark tamsin ' +
  'konrad ines feliks dorota emil sasha rosa teodor mila kasia pavel').split(' ').forEach(function (n) {
  ok(!new RegExp('\\b' + n + '\\b').test(SRC_LC), 'name not used: ' + n);
});
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery', 'mould', 'harbour', 'lorry']
  .forEach(function (w) { ok(SRC_LC.indexOf(w) < 0, 'American spelling: no "' + w + '"'); });
ok(!/snowbound|snowed in/.test(SRC_LC), 'not a snowbound train');

// puzzle specs are well-formed and solvable
(function () {
  var P = STORY.puzzles;
  function perm(a, b) { return a.length === b.length && a.slice().sort().join() === b.slice().sort().join(); }
  ['stowage', 'night'].forEach(function (id) { ok(perm(P[id].spec.answer, P[id].spec.items.map(function (x) { return x.id; })), id + ': order answer is a permutation'); });
  ok(P.nightlock.spec.answer.join('') === '3105' && STORY.features.cab_plate.desc.indexOf('3105') >= 0, 'night lock = the cab plate number');
  ok(P.locker.spec.answer.every(function (s) { return s[1] >= 0 && s[1] < P.locker.spec.max; }) && /RIGHT 7, LEFT 21, RIGHT 4/.test(STORY.items.orders_a.desc), 'locker numbers are in A’s orders');
  ok(MP.gridCheck(P.seating.spec, MP.gridSolution(P.seating.spec)), 'seating grid is consistent');
  var tg = P.lamps.spec, sol = MP.toggleSolve(tg);
  ok(sol != null, 'lamps are solvable');
  var rs = P.steam.spec;
  ok(MP.rotateSolved(rs, rs.tiles.map(function (x) { return x.r; })), 'steam pipes: given rotations connect source to radiator');
  ok(P.waltz.spec.answer.every(function (a) { return P.waltz.spec.pads.some(function (p) { return p.id === a; }); }), 'waltz notes are on the keyboard');
  var morse = 'WAKE'.split('').map(function (ch) { return MP.MORSE[ch]; }).join('').split('').map(function (c) { return c === '.' ? 'dot' : 'dash'; });
  ok(morse.join() === P.telegram.spec.answer.join(), 'telegram answer is WAKE in Morse');
  ok(/W: dot dash dash\. A: dot dash\. K: dash dot dash\. E: dot\./.test(STORY.notes.code_book.text), 'code book gives the Morse');
  ok('SAFE ASLEEP IN D7'.replace(/ /g, '').split('').every(function (ch) { return !!MP.MORSE[ch]; }), 'reply is all Morse characters');
  ok(MP.anagramFits(P.lotte.spec.letters, P.lotte.spec.answer.replace(/ /g, '')), 'Lotte’s anagram fits');
  ok(MP.keywordAlphabet('KESTREL').indexOf('KESTRLAB') === 0, 'keyword alphabet');
  var enc = MP.cipherEncode('keyword', P.copy.spec.answer, P.copy.spec.keyword);
  ok(enc !== P.copy.spec.answer && MP.cipherDecode('keyword', enc, 'KESTREL') === P.copy.spec.answer, 'the copy decodes with KESTREL');
  ok(/KESTREL/.test(STORY.npcs.ruth.topics.emmerich.rules[0].say) && /KESTREL/.test(STORY.npcs.arvid.topics.emmerich.rules[0].say), 'the keyword is told by Ruth and by Arvid');
  ok(P.spares.spec.answer.length === P.spares.spec.count, 'spares: pick count matches the answer');
  ok(P.spares.spec.answer.every(function (a) { return P.spares.spec.items.some(function (x) { return x.id === a; }); }), 'spares answers are among the plates');
})();

// ------------------------------------------------------------------ helpers
var s = new K.Session(STORY, t);
function hint(pl, id) {
  s.ev(pl, { type: 'hint' });
  var h = s.g.msgsFor(pl).filter(function (m) { return m.k === 'hint'; }).pop();
  ok(h && h.key === 'h:' + id, pl + ' hint should be "' + id + '" (got ' + (h && h.key) + ')');
}
function goalsDone(pl, label) {
  var left = s.g.view(pl).goals.filter(function (g) { return !g.done; });
  ok(left.length === 0, label + ': goals left for ' + pl + ': ' + left.map(function (g) { return g.id; }).join(','));
}
// the done-conditions of the listed goals, whatever chapter it is now
function goalsMet(pl, re, label) {
  var gs = STORY.goals.filter(function (g) { return re.test(g.id); });
  ok(gs.length > 0, label + ': goals exist');
  gs.forEach(function (g) {
    var d = typeof g.done === 'function' ? g.done(s.g.state, { me: pl }) : s.g.cond(pl, g.done);
    ok(!!d, label + ': goal ' + g.id + ' done');
  });
}
function chIs(n, label) { ok(s.g.state.ch === n, label + ': chapter ' + n + ' (is ' + s.g.state.ch + ')'); }
function fired(h) { return !!s.g.state.fired['hold:' + h]; }
function npcAt(id) { return s.g.npcRoom(id); }

// ------------------------------------------------------------------ 1. chapter 0: Corvane, at dusk
ok(s.room(A) === 'corvane_front', 'A starts at the engine end');
ok(s.flag('at_corvane'), 'the train stands at Corvane');
s.ev(A, { type: 'name', name: 'Juno' });
s.ev(B, { type: 'join', name: 'Theo' });
ok(s.room(B) === 'corvane_rear', 'B starts at the guard’s end');
ok(s.has(A, 'orders_a') && s.has(A, 'key_front') && s.has(A, 'lamp_a'), 'A’s start items');
ok(s.has(B, 'orders_b') && s.has(B, 'key_rear') && s.has(B, 'lamp_b'), 'B’s start items');
hint(A, 'stowage');
hint(B, 'nightlock');
s.cmd(A, 'read orders');
s.cmd(B, 'read orders');
ok(s.clue('timetable'), 'B’s orders put the timetable on the board');
s.cmd(A, 'e', true);
ok(s.saw(A, /nobody passes/), 'the rope at Corvane');
s.cmd(A, 'in');
ok(s.room(A) === 'footplate' && s.g.state.pf.A.aboard, 'A climbs aboard');
s.cmd(A, 'x number plate');
ok(s.saw(A, /No\. 3105/), 'A reads the engine number');
// gate: the count needs the train moving
s.cmd(A, 'count carriages');
ok(s.saw(A, /standing straight/) && !s.g.state.p.A.hold, 'no counting while the train stands');
ok(!s.flag('moving'), 'the train waits for both inspectors');
s.walk(A, 'baggage');
s.cmd(A, 'e', true);
ok(s.room(A) === 'baggage' && s.saw(A, /restacking/), 'gate: trunks block the gangway');
s.cmd(A, 'push trunks');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'stowage'; }), 'the stowage puzzle opens');
s.solve(A, 'stowage');
s.cmd(B, 'in');
ok(s.room(B) === 'guard_van', 'B climbs aboard');
ok(s.flag('moving') && !s.flag('at_corvane'), 'with both aboard, the Aurelia leaves Corvane');
s.cmd(B, 'out', true);
ok(s.room(B) === 'guard_van', 'no getting off a moving train');
s.cmd(B, 'w', true);
ok(s.saw(B, /night lock/), 'gate: the night lock');
s.cmd(B, 'turn night lock');
s.solve(B, 'nightlock');
hint(A, 'curve');
// curve hold, with a hold broken by moving
s.walk(A, 'footplate');
s.cmd(A, 'count carriages');
ok(s.saw(A, /half a train/) && s.g.state.p.A.hold && s.g.state.p.A.hold.g === 'curve', 'A counts alone and waits');
s.cmd(A, 'e');
ok(!s.g.state.p.A.hold, 'walking away lets go of the count');
s.cmd(A, 'w');
s.cmd(B, 'count carriages');
ok(!s.flag('counted_dusk'), 'one end alone is not a count');
s.cmd(A, 'count carriages');
ok(s.flag('counted_dusk') && s.clue('count_dusk') && fired('curve'), 'hold curve: both ends count eleven');
ok(s.saw(A, /Not counting the tender: eleven/) && s.saw(B, /van you’re standing in\. Eleven/), 'each inspector sees their own end of the curve');
chIs(0, 'counting alone does not open the van');
// the mail van gangway
s.walk(A, 'dining');
s.walk(B, 'sleeper_c');
s.cmd(A, 'e', true);
ok(s.room(A) === 'dining', 'gate: the mail van is sealed');
hint(B, 'gangway');
s.cmd(A, 'unlock gangway door');
ok(s.saw(A, /It stops there, waiting/), 'one key turns halfway');
s.cmd(B, 'unlock gangway door');
ok(s.flag('mail_open') && fired('gangway'), 'hold gangway: both doors open');
ok(!s.has(A, 'key_front') && !s.has(B, 'key_rear'), 'the gangway keys are left in the doors');
chIs(1, 'the train is one again');
goalsMet(A, /^g0[abce]$/, 'chapter 0'); goalsMet(B, /^g0[abde]$/, 'chapter 0');

// ------------------------------------------------------------------ 2. chapter 1: the dining car
hint(A, 'seating');
s.cmd(B, 'n', true);
ok(s.room(B) === 'sleeper_c', 'gate: C7 is a passenger’s compartment');
ok(npcAt('ilse') === 'sleeper_c', 'Ilse is in car C before dinner');
s.cmd(B, 'talk to ilse');
s.cmd(B, 'ask ilse about father');
ok(s.clue('ilse_father'), 'Ilse’s father');
s.cmd(B, 'ask ilse about satchel');
ok(s.saw(B, /never keep both copies/), 'her father’s rule');
// the half newspaper behind the corridor seats: an extra, a crossword given up at nine across
s.cmd(B, 'look behind seats');
ok(s.saw(B, /abandoned at nine across/), 'half a newspaper behind the seats');
var nPz = s.g.log.length;
s.cmd(B, 'solve crossword');
ok(s.g.log.slice(nPz).some(function (m) { return m.to === B && m.k === 'puzzle' && m.pid === 'crossword'; }) && s.saw(B, /start at nine across/), 'solving it opens the crossword');
(function () {
  var sp = s.g.puzzleSpec(B, 'crossword'), slots = MP.xwSlots(sp.rows), given = MP.xwGiven(sp);
  var nine = slots.filter(function (x) { return x.key === '9a'; })[0];
  ok(nine && nine.answer === 'TRAIN' && /goes on at night and stops at dawn/.test(sp.clues['9a']), 'nine across: TRAIN');
  ok(slots.every(function (x) { return !!sp.clues[x.key]; }) && Object.keys(sp.clues).length === slots.length, 'a clue for every answer, and no other');
  var done = slots.filter(function (x) { return x.cells.every(function (c) { return given[c[0]].charAt(c[1]) !== ' '; }); }).map(function (x) { return x.key; });
  ok(done.join(' ') === '1a 3a 6a 7a 8a', 'the pencil did the across clues before nine: ' + done.join(' '));
})();
s.solve(B, 'crossword');
ok(s.saw(B, /TRAIN\. Of course it was/), 'TRAIN, of course');
s.walk(B, 'guard_van');
s.cmd(B, 'e', true);
ok(s.saw(B, /Moritz keeps the key/), 'gate: the slip coach is locked');
s.cmd(B, 'talk to moritz');
ok(s.flag('slip_open') && s.clue('person:moritz'), 'Moritz opens the slip coach');
s.cmd(B, 'ask moritz about slip');
s.cmd(B, 'e');
ok(s.room(B) === 'slip_coach', 'B walks into the quiet coach');
s.cmd(B, 'w');
s.walk(B, 'pantry');
s.cmd(B, 'talk to greta');
s.cmd(B, 'ask greta about ilse');
s.cmd(A, 'talk to casimir');
s.cmd(A, 'ask casimir about place cards');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'seating'; }), 'seating opens');
ok(s.ev(A, { type: 'solve', pid: 'copy' }) === false, 'gate: the copy can’t be read without the keyword');
s.solve(A, 'seating');
ok(s.clue('seating') && npcAt('ilse') === 'dining', 'seating: Ilse comes to the director’s table');
s.cmd(A, 'ask casimir about lamps');
s.solve(A, 'lamps');
s.cmd(A, 'talk to ruth');
s.cmd(A, 'play piano');
ok(!s.solved && !s.g.state.solved.waltz && s.saw(A, /Someone on this train must know a song/), 'the piano needs a tune first');
s.cmd(A, 'ask ruth about waltz');
s.cmd(A, 'play piano');
s.solve(A, 'waltz');
ok(s.has(A, 'old_coin'), 'the waltz shakes a coin loose');
s.cmd(A, 'show coin to ruth');
ok(s.flag('ruth_coin') && s.saw(A, /always have to come back/), 'Ruth’s coin');
s.cmd(A, 'talk to lotte');
s.cmd(A, 'ask lotte about class');
ok(s.has(A, 'class_letter'), 'Lotte’s envelope');
s.cmd(A, 'open envelope');
s.solve(A, 'lotte');
ok(s.has(A, 'sea_jar'), 'Class 3 wants the sea');
s.cmd(A, 'talk to ilse');
ok(s.flag('met:ilse'), 'A meets Ilse at supper');
chIs(1, 'still dinner');
s.walk(B, 'footplate');
ok(s.room(B) === 'footplate', 'the whole train is walkable now');
hint(A, 'meet');
s.cmd(A, 'talk to viktor');
chIs(2, 'Tallow Junction');
ok(s.flag('at_tallow') && !s.flag('moving'), 'the train stands at Tallow');

// ------------------------------------------------------------------ 3. chapter 2: Tallow Junction
hint(A, 'coupling');
ok(npcAt('hugo') === 'tallow_siding' && npcAt('anton') === 'tallow_water', 'Tallow people');
s.cmd(A, 's');
ok(s.room(A) === 'tallow_platform', 'A steps down at Tallow');
s.cmd(A, 'talk to ruth');
s.cmd(A, 'ask ruth about count');
ok(s.clue('ruth_twelve'), 'Ruth counts twelve at Tallow');
s.cmd(A, 'w');
s.cmd(B, 's');
ok(s.room(B) === 'tallow_water', 'B steps down at the water column');
s.cmd(B, 'e');
// watch/tell: B watches Hugo while A asks who he is
s.cmd(A, 'talk to hugo');
s.cmd(A, 'ask hugo about who');
ok(!s.flag('caught:hugo_who') && s.saw(A, /fine wines/), 'without a watcher, Hugo’s lie goes by');
s.cmd(B, 'watch hugo');
ok(s.g.state.p.B.watching === 'hugo', 'B watches Hugo');
s.cmd(A, 'ask hugo about who');
ok(s.flag('caught:hugo_who') && s.g.state.pf.B['saw:hugo_who'] && s.clue('lie_hugo_who'), 'watch/tell: B catches Hugo’s card case');
ok(s.saw(B, /card case/), 'B sees the tell');
s.cmd(A, 'ask hugo about who');
ok(s.clue('hugo_papers') && s.has(A, 'hugo_card'), 'caught out, Hugo admits he is the underwriters’ man');
s.cmd(A, 'ask hugo about weight');
// coupling hold: hook on the siding, lamp at the water column
s.cmd(B, 'w');
s.cmd(B, 'wave lamp');
ok(s.g.state.p.B.hold && s.g.state.p.B.hold.g === 'coupling', 'B shows the lamp');
s.cmd(A, 'n', true);
ok(s.room(A) === 'saloon', 'A could look into the saloon on the siding (met Hugo)');
s.cmd(A, 'out');
s.cmd(B, 'wave lamp');
s.cmd(A, 'hold coupling');
ok(s.flag('saloon_on') && s.clue('saloon_on') && fired('coupling'), 'hold coupling: the saloon is on');
ok(npcAt('hugo') === 'saloon', 'Hugo boards his saloon');
hint(A, 'steam');
s.cmd(B, 'n');
ok(s.room(B) === 'footplate' && !s.flag('departed_tallow'), 'one inspector aboard is not enough to leave');
s.cmd(A, 'turn steam hoses');
s.solve(A, 'steam');
hint(A, 'leave');
s.walk(A, 'tallow_platform');
s.cmd(A, 'n');
ok(s.flag('departed_tallow') && s.flag('moving') && !s.flag('at_tallow'), 'both aboard: the Aurelia leaves Tallow');
ok(npcAt('ilse') == null, 'Ilse is out of sight (asleep in the wrong coach)');
goalsMet(A, /^g1/, 'chapter 1'); goalsMet(A, /^g2[a-d]$/, 'chapter 2');
// the saloon, entered from the baggage van now
s.walk(A, 'baggage');
s.cmd(A, 'nw', true);
ok(s.room(A) === 'baggage', 'gate: knock first');
s.cmd(A, 'knock on saloon door');
s.cmd(A, 'nw');
ok(s.room(A) === 'saloon', 'into the coupled saloon');
s.cmd(A, 'se');
// sleep hold, each in their own berth
hint(B, 'sleep');
s.cmd(A, 'sleep');
ok(s.saw(A, /Your berth is A1/), 'sleep only in your own berth');
s.walk(B, 'a_berth');
s.cmd(B, 'sleep');
ok(s.saw(B, /Yours is C2/) && !s.g.state.p.B.hold, 'B can’t sleep in A’s berth');
s.walk(A, 'a_berth');
s.walk(B, 'c2');
s.cmd(A, 'sleep');
ok(s.g.state.p.A.hold && s.saw(A, /can’t settle/), 'A lies awake until B sleeps too');
s.cmd(B, 'sleep');
ok(fired('sleep') && s.flag('slept') && s.flag('slipped') && s.flag('at_fellgate'), 'hold sleep: the night passes');
ok(s.clue('smoke_steps') && s.clue('screw_squeak') && s.clue('person:ilse'), 'each inspector heard something in the night');
ok(s.saw(A, /smell of coal smoke/) && s.saw(B, /squeak of a screw/), 'different nights for different berths');
chIs(3, 'Compartment Seven');

// ------------------------------------------------------------------ 4. chapter 3: compartment seven
hint(A, 'box');
ok(npcAt('viktor') === 'mail_van' && npcAt('linnea') === 'mail_van' && npcAt('moritz') === 'mail_van', 'everyone at the strongbox');
s.walk(A, 'mail_van');
s.walk(B, 'mail_van');
s.cmd(B, 'unlock strongbox');
ok(!s.g.state.p.B.hold && s.saw(B, /Linnea keeps the director’s key/), 'gate: no key, no turning');
s.cmd(A, 'talk to linnea');
ok(s.has(A, 'box_key_d'), 'Linnea hands over the director’s key');
s.cmd(B, 'talk to moritz');
ok(s.has(B, 'box_key_g'), 'Moritz hands over the guard’s key');
s.cmd(B, 'ask moritz about box');
ok(s.clue('box_light'), 'Moritz carried it: light as a hatbox');
s.cmd(A, 'unlock strongbox');
ok(s.saw(A, /built so one person couldn’t open it alone/), 'one key alone waits');
s.cmd(B, 'unlock strongbox');
ok(s.flag('box_opened') && s.clue('box_open') && fired('strongbox'), 'hold strongbox: the box is opened');
ok(!s.has(A, 'box_key_d') && !s.has(B, 'box_key_g'), 'the keys stay in the box');
ok(s.saw(A, /She’s taken it/), 'Viktor blames Ilse');
s.cmd(A, 'x seals');
s.cmd(A, 'x manifest');
s.cmd(A, 'x dust');
ok(s.clue('seal_date') && s.clue('manifest') && s.clue('dust'), 'the box was light before it left');
hint(A, 'c7');
s.walk(B, 'c7');
ok(s.clue('c7_empty'), 'C7: unslept, window down');
s.walk(A, 'sleeper_c');
s.cmd(A, 'x door plates');
ok(s.clue('new_plate'), 'a new plate on an old door');
s.walk(A, 'c7');
hint(A, 'berth');
s.cmd(B, 'reach behind upper berth');
ok(s.g.state.p.B.hold && !s.clue('ilse_copy'), 'reaching alone, the berth is too heavy');
s.cmd(A, 'lift upper berth');
ok(fired('berth') && s.has(B, 'ilse_copy') && s.clue('ilse_copy'), 'hold berth: the reacher finds Ilse’s copy');
chIs(4, 'The Wrong Carriage');

// ------------------------------------------------------------------ 5. chapter 4: the wrong carriage
ok(s.ev(A, { type: 'solve', pid: 'night' }) === false, 'gate: the night can’t be laid out yet');
hint(A, 'count');
// Viktor lies about the night (before anyone knows about the tunnel)
ok(npcAt('viktor') === 'dining', 'Viktor waits in the dining car');
s.walk(A, 'dining');
s.walk(B, 'dining');
s.cmd(B, 'watch viktor');
s.cmd(A, 'ask viktor about last night');
ok(s.clue('lie_viktor_night') && s.saw(B, /coal dust/), 'watch/tell: Viktor’s cuff');
s.cmd(A, 'ask viktor about last night');
ok(s.flag('viktor_rode') && s.saw(A, /rode the footplate through the Long Tunnel/), 'Viktor admits the footplate');
// the tally at Fellgate
s.walk(A, 'fellgate_front');
s.walk(B, 'fellgate_end');
s.cmd(A, 'wave lamp');
ok(s.saw(A, /sleet swallows it/), 'one lamp alone is lost in the sleet');
s.cmd(B, 'wave lamp');
ok(s.clue('count_now') && fired('tally'), 'hold tally: eleven at Fellgate');
ok(s.clue('one_gone'), 'eleven, twelve, eleven: one carriage has gone');
// the plates on the platform
s.walk(A, 'fellgate_platform');
s.walk(B, 'fellgate_platform');
s.cmd(A, 'x buffer beams');
ok(s.clue('chalk_d'), 'car C’s beam is chalked D');
s.cmd(A, 'hold board');
s.cmd(B, 'unscrew board');
ok(s.clue('spare_board') && fired('board'), 'hold board: a SPARE board on car C');
// the guard's van
s.walk(A, 'guard_van');
s.walk(B, 'guard_van');
s.cmd(A, 'read journal');
s.cmd(A, 'read slip log');
ok(s.clue('punch') && s.clue('slip_log'), 'the journal and the slip log');
s.cmd(B, 'watch moritz');
s.cmd(A, 'ask moritz about plates');
ok(s.clue('lie_moritz_plates') && !s.clue('moritz_swap'), 'watch/tell: Moritz’s blisters');
s.cmd(A, 'ask moritz about plates');
ok(s.clue('moritz_swap'), 'Moritz tells what he did at Tallow');
s.cmd(A, 'ask moritz about who');
ok(!s.clue('moritz_who') && s.saw(A, /lose my pension/), 'he won’t name who asked him — yet');
s.cmd(B, 'open stores locker');
s.solve(B, 'locker');
s.cmd(B, 'open stores locker');
s.solve(B, 'spares');
ok(s.clue('spares_box'), 'the real D plates are in the spares');
// Greta and the bell
s.walk(A, 'pantry');
s.walk(B, 'pantry');
s.cmd(A, 'ask greta about bell');
ok(!s.clue('greta_tea') && s.saw(A, /Not a soul/), 'Greta’s lie, unwatched');
s.cmd(B, 'watch greta');
s.cmd(A, 'ask greta about bell');
ok(s.clue('lie_greta_bell'), 'watch/tell: Greta’s eyes go to the indicator');
s.cmd(A, 'ask greta about bell');
ok(s.clue('greta_tea') && s.has(A, 'tea_chit'), 'the bell from D7, and the chit');
s.cmd(A, 'x tea tray');
ok(s.clue('tea_tray'), 'the tea tray');
// the night, in order
hint(A, 'night');
s.walk(A, 'guard_van');
s.cmd(A, 'x running sheet');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'night'; }), 'the running sheet opens the night');
s.solve(A, 'night');
ok(s.flag('knows_marrow') && s.saw(B, /asleep at Marrow Halt/), 'both inspectors see where she is');
// the telegram: one reads the book, the other sends
s.walk(A, 'fellgate_box');
s.walk(B, 'fellgate_locking');
s.cmd(A, 'use telegraph key');
ok(s.saw(A, /hasn’t found the right page/), 'gate: the sender needs the code from below');
ok(s.ev(A, { type: 'solve', pid: 'telegram' }) === false, 'gate: no telegram without the code book');
s.cmd(B, 'read code book');
ok(s.g.state.pf.B.read_code && s.g.state.notes.B && s.g.state.notes.B.code_book, 'B finds WAKE in the code book');
ok(s.ev(B, { type: 'solve', pid: 'telegram' }) === false, 'gate: the key is upstairs');
s.cmd(A, 'use telegraph key');
s.solve(A, 'telegram');
hint(A, 'reply');
ok(s.g.puzzleSpec(B, 'reply').showKey === true && s.g.puzzleSpec(A, 'reply').showKey === false, 'the Morse table is downstairs');
s.cmd(B, 'read morse table');
s.solve(B, 'reply');
ok(s.clue('reply') && s.has(B, 'reply_tape'), 'SAFE ASLEEP IN D7');
chIs(5, 'Gull Halt');
ok(s.flag('at_gull') && s.room(A) === 'dining' && s.room(B) === 'dining', 'both inspectors are back aboard for the run down to the sea');

// ------------------------------------------------------------------ 6. chapter 5: Gull Halt, dawn
hint(A, 'ilse');
s.cmd(A, 'ring gong');
ok(!s.flag('finale') && s.saw(A, /Not yet/), 'gate: the gong waits for the whole story');
ok(s.ev(A, { type: 'accuse', who: 'viktor', how: 'slipped', why: 'hide' }) === false, 'gate: no accusation before the gong');
s.cmd(A, 'd');
s.cmd(A, 's');
ok(npcAt('ilse') === 'gull_road', 'Ilse has come by road');
s.cmd(A, 'talk to ilse');
ok(s.clue('ilse_story') && s.has(A, 'ledger_page'), 'Ilse’s night, and the ledger page');
s.cmd(A, 'ask ilse about fund');
s.cmd(A, 'n');
s.cmd(A, 'e');
s.cmd(A, 'fill jar');
ok(s.has(A, 'sea_jar_full'), 'a jar of the sea');
s.cmd(A, 'give jar to lotte');
ok(s.flag('lotte_sea'), 'the sea, for Class 3');
// the copy: the keyword from someone who knew Emmerich
hint(B, 'moritzwho');
s.walk(B, 'lounge');
s.cmd(B, 'read copy');
ok(s.saw(B, /You don’t know what Ilse’s father drove/), 'the copy needs a keyword');
s.cmd(B, 'talk to ruth');
s.cmd(B, 'ask ruth about emmerich');
ok(s.clue('keyword'), 'Ruth: the Kestrel');
s.cmd(B, 'ask ruth about tallow');
ok(s.clue('last_aboard'), 'Ruth saw the director last aboard');
s.cmd(B, 'read copy');
s.solve(B, 'copy');
ok(s.clue('copy_read'), 'THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR');
s.walk(B, 'guard_van');
s.cmd(B, 'ask moritz about who');
ok(s.clue('moritz_who'), 'Moritz names the director');
// Linnea, and the day book
s.walk(A, 'a_director');
s.cmd(A, 'x coat');
ok(s.clue('coat_dust'), 'coal on the director’s sleeve');
s.cmd(A, 'talk to linnea');
s.cmd(A, 'ask linnea about sealed');
ok(s.clue('linnea_letter'), 'Linnea: sealed alone on the 8th, and the letter he read');
// the torn weigh ticket in the baggage van's cold stove
s.walk(A, 'baggage');
s.cmd(A, 'x stove');
s.cmd(A, 'take scraps');
s.cmd(A, 'read scraps');
s.solve(A, 'weigh');
ok(s.has(A, 'weigh_ticket') && s.clue('weigh') && !s.has(A, 'ticket_scraps'), 'the weigh ticket: 34 lb');
s.walk(A, 'saloon');
s.cmd(A, 'show weigh ticket to hugo');
ok(s.saw(A, /Two hundredweight of nothing/), 'Hugo reads the weigh ticket');
// the footplate: the tunnel, Arvid's locker, Anton's ship, the old whistle
s.walk(A, 'footplate');
s.walk(B, 'footplate');
s.cmd(A, 'ask arvid about tunnel');
ok(s.clue('tunnel_ride'), 'Arvid: the director at the coal door');
hint(A, 'tender');
s.cmd(B, 'watch arvid');
s.cmd(A, 'ask arvid about locker');
ok(s.clue('lie_arvid_locker'), 'watch/tell: Arvid stands in front of his locker');
s.cmd(A, 'ask arvid about locker');
ok(s.flag('arvid_whistle') && s.clue('arvid_whistle'), 'Arvid’s old chime');
s.cmd(A, 'ask arvid about star');
s.cmd(A, 'hold whistle valve');
s.cmd(B, 'turn whistle valve');
ok(s.flag('whistle_back') && fired('whistle'), 'hold whistle: her own voice for Seaholm');
// Anton is at the water column at Gull Halt
s.cmd(A, 'd');
s.cmd(B, 'd');
s.cmd(B, 'watch anton');
s.cmd(A, 'ask anton about after');
ok(s.clue('lie_anton_plans'), 'watch/tell: Anton’s breast pocket');
s.cmd(A, 'ask anton about after');
ok(s.clue('anton_ship'), 'Anton’s ship at noon');
s.cmd(A, 'ask anton about star');
ok(s.flag('star_known'), 'Anton draws the star');
// the tender: one digs, one holds the lamp
s.cmd(A, 'u');
s.cmd(B, 'u');
s.cmd(A, 'e');
s.cmd(B, 'e');
s.cmd(A, 'search coal');
ok(s.saw(A, /black as the inside of a boot/), 'digging in the dark');
s.cmd(B, 'hold lamp');
ok(s.clue('money') && s.has(A, 'money_bag') && fired('tender'), 'hold tender: the cash bag in the coal');
// side threads: Casimir and Linnea
s.walk(A, 'dining');
s.walk(B, 'dining');
s.cmd(B, 'watch casimir');
s.cmd(A, 'ask casimir about debts');
ok(s.clue('lie_casimir_debts'), 'watch/tell: Casimir’s betting slip');
s.cmd(A, 'ask casimir about debts');
ok(s.clue('casimir_alibi'), 'Casimir’s debts');
s.walk(A, 'a_director');
s.walk(B, 'a_director');
s.cmd(B, 'watch linnea');
s.cmd(A, 'ask linnea about tallow');
ok(s.clue('lie_linnea_tallow'), 'watch/tell: Linnea turns her ribbon');
s.cmd(A, 'ask linnea about tallow');
ok(s.clue('linnea_wire'), 'Linnea’s wire from Tallow');
lies.forEach(function (c) { ok(s.clue(c), 'lie card caught: ' + c); });
goalsMet(A, /^g([34]|5[a-d])/, 'chapters 3–5'); ok(s.g.view(A).goals.filter(function (g) { return !g.done; }).map(function (g) { return g.id; }).join() === 'g5e', 'only the gong is left');
// the gong: together, or not at all
hint(A, 'gong');
s.walk(A, 'dining');
s.cmd(A, 'ring gong');
ok(!s.flag('finale') && s.saw(A, /Not without/), 'gate: the gong needs both inspectors');
s.walk(B, 'dining');
s.cmd(B, 'ring gong');
ok(s.flag('finale'), 'the gong calls the train');
ok(['viktor', 'ilse', 'arvid', 'anton', 'linnea', 'casimir', 'moritz', 'greta', 'ruth', 'lotte', 'hugo'].every(function (id) { return npcAt(id) === 'dining'; }), 'everyone in the dining car');

// ------------------------------------------------------------------ 7. the accusation and the choice
hint(A, 'accuse');
ok(s.ev(A, { type: 'choose', choice: 'auditors' }) === false, 'gate: no choice before the confession');
s.ev(A, { type: 'accuse', who: 'viktor', how: 'slipped', why: 'hide' });
ok(s.saw(A, /nothing is signed by one inspector alone/), 'the accusation waits for the partner');
ok(!s.flag('confessed'), 'one accusation is not enough');
s.ev(B, { type: 'accuse', who: 'viktor', how: 'slipped', why: 'hide' });
ok(s.flag('confessed'), 'both accusations: Viktor confesses');
ok(s.saw(A, /Two inspectors, one name/) && s.saw(B, /Two inspectors, one name/), 'both right');
ok(s.saw(A, /I used the wrong money to do it/) && s.saw(B, /You only had to ask/), 'the confession, and Ilse’s answer');
ok(s.saw(A, /Juno names Viktor: switched the plates so her coach was slipped at Marrow — to hide what had been taken from the pensions/), 'the reveal reads back the accusation');
var ANS = STORY.accuse.answer;
ok(ANS.who === 'viktor' && ANS.how === 'slipped' && ANS.why === 'hide', 'the fixed answer');
hint(A, 'choose');
s.ev(A, { type: 'choose', choice: 'railwaymen' });
s.ev(B, { type: 'choose', choice: 'auditors' });
ok(!s.g.state.ended && s.saw(A, /Nothing is signed on the Aurelia until both inspectors sign the same/), 'disagreeing settles nothing');
s.ev(B, { type: 'choose', choice: 'railwaymen' });
ok(s.g.state.ended && s.g.state.ch === 6 && s.flag('chose:railwaymen'), 'the same choice ends the story');
ok(s.saw(A, /Arvid reads it out/) && s.saw(B, /Arvid reads it out/), 'the railwaymen epilogue');
ok(s.saw(A, /old three-note chime, long and loud/), 'side thread: the whistle');
ok(s.saw(A, /Tobias’s coin back under the piano/), 'side thread: Ruth');
ok(s.saw(A, /Class 3 at Ashby keeps a jar of the sea/), 'side thread: Lotte');
ok(s.saw(A, /draws one on the side of the ship’s gangway/), 'side thread: Anton and the star');
ok(s.saw(A, /Casimir buys back the silver coffee pot/) && s.saw(A, /Linnea takes the post/), 'side threads: Casimir, Linnea');
ok(s.saw(B, /Eleven came into Seaholm at morning/), 'the last line');
goalsDone(A, 'the end');
goalsDone(B, 'the end');
ok(STORY.ui.endPortrait === 'ilse', 'end portrait');

// every hold fired exactly as a pair
holds.forEach(function (h) { ok(fired(h), 'hold fired: ' + h); });
// every puzzle solved
puzzles.forEach(function (p) { ok(!!s.g.state.solved[p], 'puzzle solved: ' + p); });
var missingClues = clues.filter(function (c) { return !s.clue(c); });
ok(missingClues.length === 0, 'every clue card found: missing ' + missingClues.join(','));

// the other epilogues differ
(function () {
  var texts = {};
  ['auditors', 'railwaymen', 'viktor'].forEach(function (c) {
    var log = [];
    STORY.choices.done({ S: { choice: { A: c } }, all: function (x) { log.push(x); }, cond: function () { return false; }, act: function () {} });
    texts[c] = log[0];
  });
  ok(texts.auditors && texts.railwaymen && texts.viktor && texts.auditors !== texts.railwaymen && texts.railwaymen !== texts.viktor, 'three distinct epilogues');
})();

// ------------------------------------------------------------------ 8. a wrong accusation still gets the confession
(function () {
  var w = new K.Session(STORY, t);
  w.ev(B, { type: 'join', name: 'Theo' });
  w.g.state.flags.finale = 1;
  w.ev(A, { type: 'accuse', who: 'moritz', how: 'pushed', why: 'money' });
  w.ev(B, { type: 'accuse', who: 'hugo', how: 'fled', why: 'save' });
  ok(w.saw(A, /Neither of you says his name/) && w.g.state.flags.confessed, 'wrong accusations: Viktor confesses anyway');
})();

// ------------------------------------------------------------------ 9. replay determinism (and --dump)
var events = s.all();
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events in reverse order gives the same state');
var g3 = new E.Game(STORY);
g3.add(events.filter(function (e) { return e.by === A; }));
g3.add(events.filter(function (e) { return e.by === B; }));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'A’s lane then B’s lane merges to the same state');

// ------------------------------------------------------------------ 10. turn mode
(function () {
  var tm = new K.Session(STORY, t, { mode: 'turns', turnLen: 2 });
  tm.ev(B, { type: 'join', name: 'Tee' });
  tm.cmd(A, 'in');
  tm.cmd(A, 'e');
  ok(tm.g.state.turn === B, 'turns: the turn passes after two actions');
  ok(tm.cmd(A, 'look') === true, 'turns: looking is free');
  ok(tm.cmd(A, 'w', true) === false, 'turns: A waits for B');
  tm.cmd(B, 'in');
  ok(tm.g.state.flags.moving, 'turns: the train leaves when both are aboard');
  tm.cmd(B, 'w', true);
  tm.cmd(B, 'turn night lock');
  ok(tm.g.state.turn === A, 'turns: back to A');
})();

// ------------------------------------------------------------------ 11. art
(function () {
  ok(Art.sets().indexOf('aurelia') >= 0, 'the aurelia art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'aurelia'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'aurelia', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent colour at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  ok(Art.setKeys('aurelia').portraits.length === npcs.length, 'a distinct portrait for every person');
  Object.keys(STORY.items).forEach(function (id) {
    var key = STORY.items[id].art || 'box';
    ok(Art.hasItem(key, 'aurelia'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'aurelia' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  clues.forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'aurelia'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('aurelia').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'aurelia' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)), 'item ' + k + ' follows the conventions');
  });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'aurelia'), 'end portrait exists');
})();

t.done('aurelia story');
