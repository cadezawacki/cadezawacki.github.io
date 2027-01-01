/* Walkthrough test for "The Three O’Clock Voice" (keepers-story-numbers.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-numbers.test.js [-v] [--dump file.json]
 * A solo story: one player, no partner. Checks lint and shape, the wording rules (nothing about a
 * partner), the puzzle arithmetic; then plays the whole story from the jetty to the end, checking
 * goals and every hint tier on the way, the watch-and-ask tells, the negative case of each gate,
 * the other routes, a wrong accusation, every ending, replay determinism and the story's art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-numbers.js');
require('./keepers-art-numbers.js');
var Art = require('./keepers-art.js');
var M = require('./keepers-mini.js'), MP = M._pure;
var AUDIO = require('./keepers-audio.js')._defs;

var t = K.tester();
var ok = t.ok;
var A = 'A';

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'numbers', 'story id');
ok(STORY.players === 1 && !STORY.bot && !STORY.holds, 'solo: one player, no scripted partner, no holds');
ok(E.isSolo(STORY), 'the engine sees a solo story');
ok(STORY.selfWatch === true, 'selfWatch: the player catches tells alone');

var SRC_STORY = fs.readFileSync(path.join(__dirname, 'keepers-story-numbers.js'), 'utf8');
var rooms = Object.keys(STORY.rooms), npcs = Object.keys(STORY.npcs), puzzles = Object.keys(STORY.puzzles);
var clues = Object.keys(STORY.clues), items = Object.keys(STORY.items);
var suspects = npcs.filter(function (id) { return STORY.npcs[id].suspect; });
var lies = clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; });
ok(rooms.length >= 9 && rooms.length <= 14, 'rooms 9–14: ' + rooms.length);
ok(Object.keys(STORY.areas).length >= 2 && Object.keys(STORY.areas).length <= 3, 'areas 2–3');
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2, id + ' has a map position');
  ok(!!STORY.areas[r.area], id + ' is in a known area');
  ok(!!r.nouns && !!r.desc && !!r.listen && !!r.smell && !!r.noexit, id + ' has nouns, desc, listen, smell and noexit');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience is known (' + r.amb + ')');
});
STORY.chapters.forEach(function (c, i) { ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music is a theme: ' + c.music); });
(SRC_STORY.match(/sfx:[a-z0-9]+/g) || []).concat(STORY.puzzles.generator.spec.pads.map(function (p) { return 'sfx:' + p.sfx; })).forEach(function (x) {
  ok(!!AUDIO.SFX[x.slice(4)], 'sound effect exists: ' + x);
});
ok(items.length >= 15 && items.length <= 25, 'items 15–25: ' + items.length);
ok(npcs.length >= 4 && npcs.length <= 6, 'npcs 4–6: ' + npcs.length);
ok(suspects.length >= 3 && suspects.length <= 4, 'suspects 3–4: ' + suspects.length);
ok(clues.length >= 15 && clues.length <= 26, 'clues 15–26: ' + clues.length);
ok(lies.length >= 2, 'at least two caught lies: ' + lies.length);
suspects.forEach(function (id) { ok(!!STORY.clues['person:' + id], 'person card for ' + id); });
ok(STORY.accuse.suspects.length === suspects.length && STORY.accuse.suspects.every(function (id) { return STORY.npcs[id].suspect; }), 'the accusation lists the suspects');
ok(puzzles.length >= 3 && puzzles.length <= 7, 'puzzles 3–7: ' + puzzles.length);
var kinds = {};
puzzles.forEach(function (p) {
  var pz = STORY.puzzles[p];
  (pz.spec ? [pz.spec] : pz.specs.map(function (x) { return x.spec; })).forEach(function (sp) { kinds[sp.kind] = (kinds[sp.kind] || 0) + 1; });
  ok(pz.title && pz.hints && pz.hints.length >= 2 && pz.hints.length <= 3, p + ' has a title and 2–3 hint tiers');
});
ok(Object.keys(kinds).length === puzzles.length, 'every puzzle a different kind: ' + Object.keys(kinds).join(','));
ok(STORY.chapters.length === 6, 'five chapters and an epilogue');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub && c.music && c.time && c.intro, 'chapter ' + i + ' has title/sub/intro/music/time');
  ok(STORY.goals.some(function (g) { return typeof g.if === 'string' && (g.if.indexOf('ch=' + i) >= 0 || g.if.indexOf('ch>=' + i) >= 0); }), 'chapter ' + i + ' has goals');
});
['alone', 'soloChat', 'accuseSolo', 'accuseNote', 'chooseNote', 'loading', 'finding', 'endButton', 'told', 'stay', 'endPortrait', 'nameA'].forEach(function (k) {
  ok(typeof STORY.ui[k] === 'string' && !!STORY.ui[k], 'ui.' + k);
});
['watchText', 'waitText', 'help'].forEach(function (k) { ok(typeof STORY[k] === 'string' && !!STORY[k], k); });
ok(/\*watch\*/.test(STORY.help), 'help explains watching');
ok(STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4, 'four hows and four whys');
ok(STORY.choices.options.length === 3, 'three ending choices');
ok(STORY.hints.some(function (h) { return !h.if; }), 'a catch-all hint (the engine’s own fallback talks about a partner)');
ok(STORY.verbs && typeof STORY.verbs.think === 'function', 'think is the story’s own (the engine’s mentions a partner)');

// ------------------------------------------------------------------ story data: names, people, clock, calendar
(function storyDataChecks() {
  var names = {};
  items.forEach(function (id) {
    var n = String(STORY.items[id].name || '').toLowerCase().replace(/[’']/g, '').trim();
    ok(n && !names[n], 'item name "' + n + '" is unique');
    names[n] = id;
  });
  npcs.forEach(function (id) {
    var a = STORY.npcs[id].about;
    ok(!!a && typeof a.age === 'string' && !!a.age && typeof a.role === 'string' && !!a.role, 'npc ' + id + ' has a character card');
  });
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); };
  var day = function (d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000; };
  var prevEnd = -Infinity;
  STORY.chapters.forEach(function (c, i) {
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a clock and a date');
    var start = day(c.date) * 1440 + mins(c.clock);
    ok(start >= prevEnd, 'chapter ' + i + ' begins after chapter ' + (i - 1) + ' ends');
    var span = 0;
    if (c.until) { ok(HM.test(c.until), 'chapter ' + i + ' until is HH:MM'); span = mins(c.until) - mins(c.clock); if (span < 0) span += 1440; ok(span > 0 && span < 12 * 60, 'chapter ' + i + ' runs a sensible span (it may pass midnight)'); }
    prevEnd = start + span;
  });
  ok(!!STORY.clock && STORY.clock.step > 0 && STORY.clock.step <= 30, 'story clock step');
  var known = { clue: STORY.clues, solved: STORY.puzzles, has: STORY.items };
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  STORY.calendar.forEach(function (d, i) {
    ok(YMD.test(d.date || '') && typeof d.label === 'string' && !!d.label, 'calendar entry ' + i + ' has a date and a label');
    String(d.if || '').split(/[\s|]+/).filter(Boolean).forEach(function (x) {
      var m = x.replace(/^!/, '').match(/^([a-z]+):([\w-]+)$/);
      if (m && known[m[1]]) ok(!!known[m[1]][m[2]], 'calendar entry ' + i + ' refers to a real ' + m[1]);
    });
  });
  // 14 December 1974 was a Saturday; the 19th a Thursday; the 21st the solstice, a Saturday.
  var wd = function (d) { return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(Date.UTC(1974, 11, d)).getUTCDay()]; };
  ok(wd(14) === 'Saturday' && wd(19) === 'Thursday' && wd(20) === 'Friday' && wd(21) === 'Saturday', 'the weekdays in the text are right');
})();

// ------------------------------------------------------------------ wording: names, spelling, tone, and nothing about a partner
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-numbers.js'), 'utf8') + fs.readFileSync(path.join(__dirname, 'keepers-art-numbers.js'), 'utf8');
var SRC_LC = SRC.toLowerCase();
('beatrix ansel ida margit odile wren jonas bram maud pell clementine otto hester silas nell fitz lark tamsin ' +
  'konrad ines feliks dorota emil sasha rosa teodor mila kasia pavel viktor ilse arvid anton linnea casimir moritz greta ruth lotte hugo mabel gus biscuit')
  .split(' ').forEach(function (n) { ok(!new RegExp('\\b' + n + '\\b').test(SRC_LC), 'name not used: ' + n); });
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery', 'mould', 'harbour', 'lorry', 'jumper', 'fortnight', 'paraffin', 'moustache']
  .forEach(function (w) { ok(SRC_LC.indexOf(w) < 0, 'American spelling: no "' + w + '"'); });
ok(!/\btorch\b/.test(SRC_LC.replace(/nouns: '[^']*'/g, '')), 'flashlight, not torch (except as a noun the parser knows)');
// every string the player can be shown, gathered from the story data
var TEXTS = [];
(function gather(x, seen) {
  if (typeof x === 'string') { TEXTS.push(x); return; }
  if (!x || typeof x !== 'object' || seen.indexOf(x) >= 0) return;
  seen.push(x);
  Object.keys(x).forEach(function (k) { if (k !== 'nouns') gather(x[k], seen); });
})(STORY, []);
var ALL_TEXT = TEXTS.join('\n') + '\n' + SRC;
ok(!/\bpartner|\bchat\b|\bsignal/i.test(ALL_TEXT), 'no partner, chat or signal anywhere in the story');
ok(!/\b(give|send|pass|hand)\b[^.\n]{0,40}\b(to them|to your|over to)\b/i.test(TEXTS.join('\n')), 'nothing about handing things over to anyone');
['help', 'waitText', 'watchText'].forEach(function (k) { ok(!/\b(give|send|chat|signal|ping)\b/i.test(STORY[k]), k + ' has no two-player verbs'); });
Object.keys(STORY.ui).forEach(function (k) { ok(!/partner|both of you|together|signal|\bchat\b/i.test(STORY.ui[k]), 'ui.' + k + ' is solo wording'); });
STORY.hints.forEach(function (h) { h.tiers.forEach(function (x) { ok(!/partner|compare notes|both of you/i.test(x), 'hint ' + h.id + ' is solo wording'); }); });
ok(STORY.chapters.every(function (c) { return !/\{B\}|\{them\}/.test(c.intro || ''); }), 'no partner placeholders in chapter intros');

// ------------------------------------------------------------------ puzzle specs are well-formed and fair
(function () {
  var P = STORY.puzzles, pads = STORY.pads;
  function digits(x) { return String(x).replace(/\D/g, '').split('').map(Number); }
  function readPad(cipher, key) {
    var c = digits(cipher), k = digits(key), out = '';
    var d = c.map(function (x, i) { return (x - k[i] + 10) % 10; }).join('');
    for (var i = 0; i + 1 < d.length; i += 2) { var n = +d.slice(i, i + 2); out += n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : ''; }
    return out;
  }
  // the dials: the orders' frequency, plus Rune's fifteen
  ok(/4625 kHz/.test(STORY.items.orders.desc.say) && /fifteen high/.test(STORY.items.note.desc.say), 'the frequency and the fault are both in the papers');
  ok(P.tune.spec.answer.join('') === String(4625 + 15) && P.tune.spec.wheels.length === 4, 'tune: 4625 + 15 = 4640, four wheels');
  P.tune.spec.answer.forEach(function (a, i) { ok(P.tune.spec.wheels[i].indexOf(a) >= 0, 'tune: digit ' + a + ' is on wheel ' + i); });
  // the one-time pad
  ok(digits(pads.otpCipher).length === 40 && digits(pads.otpKey).length === 40, 'eight groups of five, cipher and key');
  ok(readPad(pads.otpCipher, pads.otpKey) === MP.letters(pads.otpPlain), 'the extra groups read A WOMAN ANSWERS ASK TOVA with the pad');
  ok(MP.letters(P.otp.spec.answer) === MP.letters(pads.otpPlain) && P.otp.spec.cipher === pads.otpCipher, 'otp spec answer and groups');
  ok(P.otp.spec.prompt.indexOf(pads.otpKey) >= 0 && STORY.items.pad.desc[0].say.indexOf(pads.otpKey) >= 0, 'the key is printed in the pad and in the puzzle');
  ok(/WITHOUT BORROWING/.test(STORY.items.pad.desc[0].say) && /01 = A/.test(STORY.items.pad.desc[0].say), 'the pad prints its method');
  ok(readPad(pads.ansCipher, pads.ansKey) === MP.letters(pads.ansPlain), 'the answer at 03.08 reads RELIEF HERE with the home-made pad');
  ok([].concat(STORY.items.wxpad.desc).every(function (r) { return r.say.indexOf(pads.ansKey) >= 0; }), 'the home-made pad shows its next sheet');
  // the weather letters
  P.glyphs.specs.forEach(function (x) {
    ok(x.spec.glyphs === 'rain' && MP.GLYPH_SETS.indexOf('rain') >= 0 && MP.letters(x.spec.text) === MP.letters(x.spec.answer), 'glyphs: rain pictograms of the answer');
  });
  ok(P.glyphs.specs[0].if === 'has:alphabet' && P.glyphs.specs[0].spec.showKey === true && P.glyphs.specs[1].spec.showKey === false, 'glyphs: the key shows only with Rune’s card');
  // the generator: every word of the rhyme is one control, in order
  var g = P.generator.spec, pads7 = g.pads.map(function (p) { return p.id; });
  ok(g.answer.length === pads7.length && g.answer.slice().sort().join() === pads7.slice().sort().join(), 'generator: the answer uses every control once');
  ok(g.answer.join() !== pads7.join(), 'generator: the controls are not shown in order');
  var RHYME = { fuel: 'feed', prime: 'prime', up: 'ease', crank: 'swing', down: 'drop', field: 'wake', house: 'house' };
  var rhyme = STORY.notes.rhyme.text.toLowerCase();
  var at = g.answer.map(function (id) { return rhyme.indexOf(RHYME[id]); });
  ok(at.every(function (x, i) { return x >= 0 && (i === 0 || x > at[i - 1]); }), 'generator: the answer follows Rune’s rhyme');
  ok(g.check === 'end' && !!g.checkLabel, 'generator: checked when you start her');
  // the bar: 7½ miles at 2.10, 6 at 2.20, 4½ at 2.30 → the bar at 3.00; high water 3.30, open from 20 minutes before
  var speed = 1.5 / 10, arrive = 2 * 60 + 10 + 7.5 / speed, open = 3 * 60 + 30 - 20, cross = Math.max(arrive, open);
  ok(arrive === 180 && cross === 190, 'bar: the boat arrives at 3.00 and can cross at 3.10');
  ok(MP.clockParse(P.bar.spec.answer) === MP.clockParse('03:10') && MP.clockParse(P.bar.spec.answer) === cross, 'bar: the clock answer is 3.10');
  ok(/Sat 14th: 03\.30/.test(STORY.items.tidetable.desc[1].say) && /20 MIN BEFORE HIGH WATER/.test(STORY.items.tidetable.desc[1].say), 'the tide table gives high water and the rule');
  ok(/7½ mi/.test(STORY.features.board.desc[1].say) && /4½ mi/.test(STORY.features.board.desc[1].say), 'the plotting board gives the ranges');
})();

// ------------------------------------------------------------------ helpers
var s = new K.Session(STORY, t);
var hintSeen = {};
function noteHints(sess) {
  sess.g.msgsFor(A).forEach(function (m) { if (m.k === 'hint') { hintSeen[m.key] = Math.max(hintSeen[m.key] || 0, m.tier); } });
}
// one hint: it must be the expected one
function hint(id) {
  s.ev(A, { type: 'hint' });
  var h = s.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).pop();
  ok(h && h.key === 'h:' + id, 'hint should be "' + id + '" (got ' + (h && h.key) + ')');
}
// every tier of the current hint
function hints(id) {
  var h = STORY.hints.filter(function (x) { return x.id === id; })[0];
  ok(!!h, 'hint exists: ' + id);
  for (var i = 0; h && i < h.tiers.length; i++) hint(id);
}
function puzzleHints(pid) {
  var n = STORY.puzzles[pid].hints.length;
  for (var i = 0; i < n; i++) {
    s.ev(A, { type: 'hint', pid: pid });
    var h = s.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).pop();
    ok(h && h.key === 'p:' + pid && h.tier === i + 1 && h.of === n, 'puzzle hint ' + pid + ' tier ' + (i + 1));
  }
}
function goalOpen(id) {
  var g = s.g.view(A).goals.filter(function (x) { return x.id === id; })[0];
  ok(g && !g.done, 'goal ' + id + ' is showing and open');
}
function goalsMet(re, label) {
  var gs = STORY.goals.filter(function (g) { return re.test(g.id); });
  ok(gs.length > 0, label + ': goals exist');
  gs.forEach(function (g) { ok(s.g.cond(A, g.done), label + ': goal ' + g.id + ' done'); });
}
function chIs(n) { ok(s.g.state.ch === n, 'chapter ' + n + ' (at ' + s.g.state.ch + ')'); }
function lastText() { var m = s.g.msgsFor(A).filter(function (x) { return x.k !== 'fx'; }); return m.length ? m[m.length - 1].text : ''; }
function npcAt(id) { return E._npcRoom(s.g.state, STORY, id); }
function clockIs(re, dayName, label) { var c = s.g.clock(); ok(re.test(c.time) && c.day === dayName, label + ': ' + c.time + ' ' + c.day); }

// ------------------------------------------------------------------ 1. chapter 0: the relief
s.ev(A, { type: 'name', name: 'Mara' });
chIs(0);
ok(s.room(A) === 'jetty', 'you land at the jetty');
ok(['orders', 'keyring', 'pad', 'flashlight'].every(function (i) { return s.has(A, i); }), 'start items');
ok(s.saw(A, /The station keys are in your hand/), 'the opening');
clockIs(/^15:1/, 'Thursday', 'landing');
ok(s.g.view(A).solo === true, 'the view says solo');
// no one to talk to, signal or hand things to
ok(s.ev(A, { type: 'chat', text: 'Is anyone there?' }) === false && lastText() === STORY.ui.soloChat, 'chat: you say it to the wind');
ok(s.cmd(A, '"hello', true) === false && lastText() === STORY.ui.soloChat, 'a quoted line: the same');
ok(s.ev(A, { type: 'ping', what: 'here' }) === false && lastText() === STORY.ui.alone, 'ping: no one with you');
ok(s.ev(A, { type: 'send', item: 'flashlight' }) === false && lastText() === STORY.ui.alone, 'send: no one to send it to');
ok(s.ev(A, { type: 'give', item: 'orders', to: 'B' }) === false && lastText() === STORY.ui.alone, 'give to a partner: no one to take it');
s.cmd(A, 'think');
ok(!/partner/i.test(lastText()) && /case board/.test(lastText()), 'think is the story’s');
s.cmd(A, 'jump'); s.cmd(A, 'shout'); s.cmd(A, 'swim');
// the spare rope on the jetty: a tangle to undo, not needed, with a word on Halvard's hands
s.cmd(A, 'examine spare rope');
ok(s.saw(A, /every one through every other/) && s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'lines'; }), 'the spare rope opens the tangle');
ok(s.g.puzzleSpec(A, 'lines').kind === 'tangle', 'a tangle of lines');
ok(s.g.parse(A, 'untangle the rope').ev, 'untangle is a verb');
s.solve(A, 'lines');
ok(s.clue('sula_lines') && s.saw(A, /burned glassy smooth/), 'the red line, burned smooth');
s.cmd(A, 'untangle spare rope');
ok(s.saw(A, /flaked down along the stones, clear and ready/), 'and it stays untangled');
ok(s.saw(A, /four degrees above freezing/), 'swimming is answered in voice');
goalOpen('g0_orders');
hints('h0_orders');
s.cmd(A, 'read orders');
ok(s.flag('read_orders') && s.clue('person:rune'), 'orders read; Rune on the board');
hints('h0_station');
s.cmd(A, 'n');
ok(npcAt('tova') === 'village' && npcAt('halvard') === 'halvard', 'Tova on her doorstep; Halvard gone home');
s.cmd(A, 'talk to tova');
ok(s.saw(A, /You’re the new one/), 'Tova greets the new one');
s.cmd(A, 'x chalk drawing');
ok(s.saw(A, /Not waving. Reaching/), 'the chalk mast');
s.cmd(A, 'nw');
ok(s.room(A) === 'cottage', 'the keeper’s cottage');
hints('h0_bunker');
s.cmd(A, 'read note');
ok(s.flag('read_note') && s.g.state.notes.A && s.g.state.notes.A.rhyme, 'the handover note, and the rhyme in Notes');
ok(!s.g.view(A).roomItems.some(function (x) { return (x.id || x) === 'alphabet'; }), 'the alphabet card is hidden in the drawer');
s.cmd(A, 'open drawer');
ok(s.flag('drawer_open'), 'the desk drawer opens');
s.cmd(A, 'n');
ok(s.cmd(A, 'd', true) === false && s.room(A) === 'mast' && s.saw(A, /shut and locked/), 'gate: the bunker is locked');
s.cmd(A, 'unlock door');
ok(s.flag('bunker_open'), 'the keys open the bunker');
hints('h0_log');
s.cmd(A, 'd');
ok(s.room(A) === 'bunker', 'the transmitter hall');
ok(s.cmd(A, 'take logbook', true) === false && s.saw(A, /The log lives on the desk/), 'the logbook stays on the desk');
s.cmd(A, 'read log');
ok(s.flag('read_log') && s.clue('answers'), 'the log: somebody answers');
hints('h0_tune');
puzzleHints('tune');
s.cmd(A, 'use receiver');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'tune'; }), 'the receiver opens the dials');
s.solve(A, 'tune');
goalsMet(/^g0_/, 'chapter 0');
chIs(1);
ok(s.room(A) === 'cottage', 'night: back at the cottage');
clockIs(/^22:/, 'Thursday', 'chapter 1 starts');

// ------------------------------------------------------------------ 2. chapter 1: zero three hundred
ok(s.saw(A, /\*Watch\* them first/), 'the chapter tells you to watch before you ask');
hints('h1_meet');
s.cmd(A, 'n'); s.cmd(A, 'd');
s.cmd(A, 'wear headphones');
ok(!s.flag('broadcast_done') && s.saw(A, /nowhere near three/), 'gate: not three yet until you have met them all');
s.go(A, 'halvard');
ok(npcAt('halvard') === 'halvard', 'Halvard at home at night');
// asked without watching: the lie goes by
s.cmd(A, 'ask halvard about saturday night');
ok(s.saw(A, /The Sula never left the slip/) && !s.flag('caught:halvard_home'), 'unwatched, Halvard’s lie goes by');
ok(s.g.state.counts.alibi === 1, 'one alibi heard');
s.cmd(A, 'watch halvard');
ok(s.g.state.p.A.watching === 'halvard', 'watching Halvard');
s.cmd(A, 'ask halvard about saturday night');
ok(s.flag('caught:halvard_home') && s.clue('lie_halvard_home'), 'watched, Halvard’s rope burns give him away');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'tell' && /rope burns/.test(m.text); }), 'the tell is shown');
ok(s.g.state.counts.alibi === 1, 'the same alibi counts once');
s.cmd(A, 'ask halvard about saturday night');
ok(s.saw(A, /Twelve crates, in that sea/), 'then the truth: smuggling');
s.cmd(A, 'search nets');
s.cmd(A, 'take bottle');
s.cmd(A, 'show bottle to halvard');
ok(s.saw(A, /You’ve been under my nets/), 'a red herring under the nets');
s.go(A, 'lantern');
ok(npcAt('dagny') === 'lantern', 'Dagny watches from the lantern at night');
s.cmd(A, 'watch dagny');
s.cmd(A, 'ask dagny about saturday night');
ok(s.saw(A, /Nothing in her face disagrees/) && !Object.keys(s.g.state.flags).some(function (f) { return /^caught:dagny/.test(f); }), 'Dagny tells the truth');
s.cmd(A, 'ask dagny about the lights');
ok(!s.clue('light_log') && s.saw(A, /I don’t read it out to strangers/), 'gate: Dagny keeps her light log to herself for now');
s.cmd(A, 'ask dagny about leif');
ok(s.saw(A, /I heard his name/), 'the voice read a drowned man’s name');
s.go(A, 'chapel');
s.cmd(A, 'watch eskil');
s.cmd(A, 'ask eskil about saturday');
ok(s.flag('caught:eskil_chapel') && s.clue('lie_eskil_chapel'), 'diesel on the priest’s hem');
s.cmd(A, 'ask eskil about saturday');
ok(s.clue('eskil_bunker') && s.saw(A, /Rune\. Give it back\./), 'Eskil heard a woman in the bunker');
s.cmd(A, 'ask eskil about the future of the station');
ok(s.saw(A, /Marit’s voice\. Burned/), 'a motive for the wrong man');
s.go(A, 'weather');
s.cmd(A, 'x boots');
s.cmd(A, 'watch edda');
s.cmd(A, 'ask edda about saturday');
ok(s.flag('caught:edda_dome') && s.clue('lie_edda_dome'), 'peat on the weather woman’s boots');
s.cmd(A, 'ask edda about saturday');
ok(s.saw(A, /out on the edge of the bog/), 'her second story');
s.cmd(A, 'x anemometer');
ok(s.saw(A, /on the hut’s own roof/), 'and the anemometer is on her own roof: a second lie, caught by looking');
ok(s.g.state.counts.alibi === 4, 'four alibis heard');
goalsMet(/^g1_(dagny|eskil|edda|alibi)$/, 'chapter 1 calls');
hints('h1_three');
s.go(A, 'bunker');
s.cmd(A, 'wear headphones');
ok(s.flag('broadcast_done') && s.has(A, 'nightlog') && s.clue('first_night'), 'the broadcast, and your night log');
ok(s.saw(A, /thirteen|one, three/) && s.saw(A, /M\. A\. R\. A\. It is your name\./), 'your name, in pairs, in her voice');
ok(s.saw(A, /Someone on this island has just answered you/), 'a woman answers');
clockIs(/^03:/, 'Friday', 'the broadcast is at three');
s.cmd(A, 'read night log');
ok(s.saw(A, /13 01 18 01/) && s.saw(A, new RegExp(STORY.pads.otpCipher)) && s.saw(A, new RegExp(STORY.pads.ansCipher)), 'the night log has the groups, your name and the answer');
hints('h1_tunnel');
s.cmd(A, 'listen');
ok(s.saw(A, /someone weeping/), 'someone crying under the floor');
s.cmd(A, 'd');
ok(s.saw(A, /a scrape, a gasp, the bob of a lantern/), 'the tunnel');
s.cmd(A, 'u'); s.cmd(A, 'u');
ok(npcAt('eskil') === 'mast', 'Eskil came out by the mast');
s.cmd(A, 'talk to eskil');
ok(s.clue('marit') && s.saw(A, /Her name was Marit/), 'the voice was his wife’s');
goalsMet(/^g1_/, 'chapter 1');
chIs(2);
ok(s.room(A) === 'cottage', 'morning at the cottage');
clockIs(/^08:/, 'Friday', 'chapter 2 starts');

// ------------------------------------------------------------------ 3. chapter 2: groups of five
s.cmd(A, 'x chessboard');
ok(s.saw(A, /the black knight has moved/), 'something moved in the night');
hints('h2_pad');
s.cmd(A, 'decode night log');
ok(s.saw(A, /still sealed/) && !s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'otp'; }), 'gate: the pad is sealed');
s.cmd(A, 'open pad');
ok(s.flag('pad_open') && s.g.state.notes.A.method, 'the pad open; the method in Notes');
hints('h2_otp');
puzzleHints('otp');
s.go(A, 'halvard');
ok(npcAt('halvard') === 'jetty' && npcAt('tova') === 'halvard', 'by day Halvard is at his boat; Tova at home');
s.cmd(A, 'ask tova about mr aske');
ok(!s.has(A, 'drawing') && s.saw(A, /only for the new one, when they know/), 'gate: Tova waits until you know');
s.cmd(A, 'ask tova about numbers');
ok(s.saw(A, /I found more numbers/), 'Tova found more numbers');
s.cmd(A, 'use pad on night log');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'otp'; }), 'the pad and the log open the decode');
s.solve(A, 'otp');
ok(s.clue('rune_msg'), 'A WOMAN ANSWERS. ASK TOVA.');
s.cmd(A, 'read night log');
ok(s.saw(A, /in pencil: A WOMAN ANSWERS\. ASK TOVA\./), 'the decode is pencilled on the log');
hints('h2_tova');
s.cmd(A, 'ask tova about mr aske');
ok(s.has(A, 'drawing'), 'Tova gives you Rune’s drawing');
hints('h2_glyphs');
puzzleHints('glyphs');
s.cmd(A, 'read drawing');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'glyphs'; }) && !s.g.cond(A, STORY.puzzles.glyphs.specs[0].if), 'the weather letters, without the key yet');
s.go(A, 'cottage');
s.cmd(A, 'take card');
ok(s.has(A, 'alphabet') && s.g.cond(A, STORY.puzzles.glyphs.specs[0].if), 'Rune’s card: now the key shows');
s.go(A, 'light');
s.cmd(A, 'search weather house');
ok(!s.has(A, 'wxpad'), 'gate: the weather house gives nothing to someone who doesn’t know');
s.cmd(A, 'read drawing');
s.solve(A, 'glyphs');
ok(s.saw(A, /WEATHER HOUSE\./), 'WEATHER HOUSE');
hints('h2_house');
s.cmd(A, 'x weather house');
ok(s.saw(A, /separate piece/), 'now you see the base');
s.cmd(A, 'search weather house');
ok(s.has(A, 'wxpad') && s.clue('wxpad'), 'a home-made pad in the base');
hints('h2_gift');
s.cmd(A, 'use sheets on night log');
ok(s.flag('answer_read') && s.saw(A, /RELIEF HERE/), 'the answer read: RELIEF HERE');
s.cmd(A, 'show sheets to dagny');
s.cmd(A, 'ask dagny about the weather house');
ok(s.clue('weather_gift') && s.saw(A, /Edda gave me that last Easter/), 'a present from Edda');
goalsMet(/^g2_/, 'chapter 2');
chIs(3);
ok(s.room(A) === 'mast' && s.flag('power_out'), 'lightning: the station is dead');
clockIs(/^14:/, 'Friday', 'chapter 3 starts');

// ------------------------------------------------------------------ 4. chapter 3: the storm
hints('h3_power');
puzzleHints('generator');
s.cmd(A, 'd');
ok(s.saw(A, /stopped at nineteen minutes past two/), 'the dark hall');
s.cmd(A, 'wear headphones');
ok(s.saw(A, /The headphones are dead/), 'no power, no voice');
s.cmd(A, 'd');
s.cmd(A, 'use panel');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'generator'; }), 'the panel opens the starting sequence');
s.solve(A, 'generator');
ok(s.flag('power_on') && !s.flag('power_out') && s.room(A) === 'bunker', 'the old lady runs; back in the hall');
ok(s.g.state.items.logbook == null && s.clue('log_gone') && s.saw(A, /Black peat footprints/), 'the logbook taken; peat on the floor');
ok(s.flag('tova_missing') && npcAt('tova') === 'bog' && npcAt('halvard') === 'village', 'Tova is gone; Halvard out looking');
hints('h3_tova');
s.cmd(A, 'u'); s.cmd(A, 'e');
ok(s.flag('tova_found') && s.flag('body_found') && s.saw(A, /A hand\. Just under the surface/), 'Tova at the cutting; what the bog kept');
ok(npcAt('tova') === 'halvard', 'Tova carried home');
hints('h3_body');
s.cmd(A, 'e');
s.cmd(A, 'x rune');
ok(s.clue('body') && s.clue('toggle') && s.has(A, 'toggle') && s.saw(A, /stopped at two minutes to three/), 'no wound; his watch at 2.58; a toggle not his own');
ok(s.cmd(A, 'drop toggle', true) === false && s.has(A, 'toggle'), 'you keep the toggle');
goalsMet(/^g3_/, 'chapter 3');
chIs(4);
clockIs(/^21:/, 'Friday', 'chapter 4 starts');

// ------------------------------------------------------------------ 5. chapter 4: the voice
ok(s.ev(A, { type: 'accuse', who: 'edda', how: 'bog', why: 'secret' }) === false && s.saw(A, new RegExp(STORY.accuse.notYet.slice(0, 30))), 'gate: too soon to accuse');
hints('h4_coat');
s.go(A, 'weather');
ok(npcAt('edda') === 'dome', 'Edda is at the dome tonight');
s.cmd(A, 'x coat');
ok(s.clue('coat') && s.saw(A, /It came off this coat/), 'the toggle fits Edda’s coat');
s.cmd(A, 'search stove');
ok(s.clue('charred') && s.has(A, 'buckle'), 'the logbook’s spine and Rune’s buckle in her stove');
hints('h4_dome');
s.go(A, 'dome');
s.cmd(A, 'x plotting board');
ok(s.clue('ghost_plot') && s.saw(A, /Edda Varn is bent over her log/), 'ghosts on the glass, with Edda behind you');
s.cmd(A, 'show toggle to edda');
ok(s.saw(A, /Half the island wears duffel coats/), 'Edda shrugs off the toggle');
// Edda's crossword, under her stool: blank, done in her head; doing it is an extra
s.cmd(A, 'look under stool');
ok(s.saw(A, /a crossword torn from a mainland paper/), 'a crossword under the stool');
s.cmd(A, 'read crossword');
ok(s.saw(A, /11 min\. Under it, smaller: Too easy/), 'not a letter in it: she did it in her head');
var nPz = s.g.log.length;
s.cmd(A, 'do the crossword');
ok(s.g.log.slice(nPz).some(function (m) { return m.to === A && m.k === 'puzzle' && m.pid === 'crossword'; }) && s.saw(A, /smooth the crossword flat/), 'doing it opens the crossword');
(function () {
  var sp = s.g.puzzleSpec(A, 'crossword'), slots = MP.xwSlots(sp.rows);
  ok(sp.kind === 'crossword' && !sp.given && slots.length === 15, 'the whole grid is yours: ' + slots.length + ' clues');
  ok(slots.every(function (x) { return !!sp.clues[x.key]; }) && Object.keys(sp.clues).length === slots.length, 'a clue for every answer, and no other');
  ok(slots.filter(function (x) { return x.key === '10a'; })[0].answer === 'RADAR', 'ten across, for a woman with a radar');
})();
puzzleHints('crossword');
nPz = s.g.log.length;
s.solve(A, 'crossword');
ok(s.saw(A, /longer than eleven minutes/) && s.g.log.slice(nPz).some(function (m) { return m.to === A && /the long way round/.test(m.text); }), 'Edda reads it upside down');
s.cmd(A, 'solve crossword');
ok(s.saw(A, /every square filled now/), 'and it stays done');
hints('h4_tides');
s.go(A, 'halvard');
s.cmd(A, 'x drawings');
ok(s.saw(A, /TOVA — FRI 13 DEC/), 'Tova drew it the day before the storm');
s.cmd(A, 'ask tova about mr aske');
ok(s.saw(A, /The lady told me where he was/), 'the lady told her');
s.cmd(A, 'watch halvard');
s.cmd(A, 'ask halvard about the other boat');
ok(s.clue('gray_boat') && s.saw(A, /In theirs\. A woman’s voice/), 'Halvard saw a gray launch, and a woman calling to it');
s.cmd(A, 'take tide table');
ok(s.has(A, 'tidetable'), 'the tide table');
hints('h4_bar');
puzzleHints('bar');
s.cmd(A, 'read tide table');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'bar'; }), 'the tide table, read with the plot in mind, opens the clock');
s.solve(A, 'bar');
ok(s.clue('boat_time'), 'ten past three');
s.go(A, 'harbor');
s.cmd(A, 'x bar');
ok(s.saw(A, /a gray boat crossed it with no lights/), 'the bar, after');
hints('h4_light');
s.go(A, 'lantern');
s.cmd(A, 'ask dagny about the lights');
ok(s.clue('light_log') && s.saw(A, /Two lamps went out onto the bog\. One came off it\./), 'Dagny reads her light log');
ok(!s.flag('finale'), 'not yet the finale: no why');
hints('h4_why');
s.go(A, 'weather');
s.cmd(A, 'unlock drawer');
ok(s.has(A, 'letter'), 'the MET HUT key opens her desk');
s.cmd(A, 'read letter');
ok(s.clue('aron'), 'Aron, in Kolm Camp');
ok(s.flag('finale') && s.room(A) === 'bunker', 'the finale: everyone to the bunker');
['halvard', 'dagny', 'eskil', 'edda'].forEach(function (id) { ok(npcAt(id) === 'bunker', id + ' comes to the bunker'); });
clockIs(/^02:4/, 'Saturday', 'twenty to three on the solstice');
goalsMet(/^g4_(coat|dome|tides|bar|light|why)$/, 'chapter 4');
goalOpen('g4_accuse');
s.cmd(A, 'ask edda about aron');
ok(s.saw(A, /You’ve been in my desk/), 'Edda and her brother');
hints('accuse');
s.ev(A, { type: 'accuse', who: 'edda', how: 'bog', why: 'secret' });
ok(s.flag('confessed') && s.saw(A, /Yes\. All of it\. Yes\./), 'the right accusation');
ok(s.saw(A, /I thought: if he lives, Aron dies/) && s.saw(A, /says: “Thank you\.”/) && s.saw(A, /That isn’t on the tape/), 'the confession, and what isn’t on the tape');
goalOpen('g4_choose');
hints('choose');
s.ev(A, { type: 'choose', choice: 'keep' });
ok(s.g.state.ended && s.flag('chose:keep'), 'the end: the station stays on the air');
chIs(5);
ok(s.saw(A, /three men in good coats take Edda Varn away/) && s.saw(A, /The longest night ends at last/), 'the keep epilogue');
clockIs(/^08:50$/, 'Saturday', 'the epilogue');
ok(s.cmd(A, 'look', true) === false, 'after the end, the story is told');
ok(s.g.view(A).goals.filter(function (g) { return !g.done; }).length === 0, 'no goals left');

// every puzzle solved, every clue card found, on the one walkthrough
puzzles.forEach(function (p) { ok(!!s.g.state.solved[p], 'puzzle solved: ' + p); });
var missing = clues.filter(function (c) { return !s.clue(c); });
ok(missing.length === 0, 'every clue card found: missing ' + missing.join(','));
// every hint tier reached (the catch-all is checked on its own below)
noteHints(s);
STORY.hints.forEach(function (h) {
  if (!h.if) return;
  ok(hintSeen['h:' + h.id] === h.tiers.length, 'every tier of hint ' + h.id + ' reached (' + (hintSeen['h:' + h.id] || 0) + '/' + h.tiers.length + ')');
});

// ------------------------------------------------------------------ 6. other routes
// wait in the hall instead of putting the headphones on; a player called You; the decode verb
(function () {
  var w = new K.Session(STORY, t);
  w.ev(A, { type: 'name', name: 'You' });
  w.g.state.ch = 1; w.g.state.solved.tune = { by: A, t: 1 }; w.g.state.counts.alibi = 4; w.g.state.flags.bunker_open = 1; w.g.state.p.A.room = 'bunker';
  w.cmd(A, 'wait');
  ok(w.flag('broadcast_done') && w.saw(A, /25 15 21|twenty-five|two, five/) && w.saw(A, /It spells YOU\./), 'waiting at three: the broadcast spells YOU');
  w.cmd(A, 'listen to receiver');
  ok(w.saw(A, /Only the carrier now/), 'after the broadcast, only the carrier');
  w.cmd(A, 'open pad');
  w.cmd(A, 'decode night log');
  ok(w.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'otp'; }), 'decode the night log: the same puzzle');
  // an accented name is spelled without its accents
  var x = new K.Session(STORY, t);
  x.ev(A, { type: 'name', name: 'Zoë' });
  x.g.state.ch = 1; x.g.state.solved.tune = { by: A, t: 1 }; x.g.state.counts.alibi = 4; x.g.state.flags.bunker_open = 1; x.g.state.p.A.room = 'bunker';
  x.cmd(A, 'listen to receiver');
  ok(x.saw(A, /Z\. O\. E\. It is your name\./), 'an accented name is spelled plainly');
  // the page's default name for a solo player
  var o = new K.Session(STORY, t);
  o.ev(A, { type: 'name', name: STORY.ui.nameA });
  o.g.state.ch = 1; o.g.state.solved.tune = { by: A, t: 1 }; o.g.state.counts.alibi = 4; o.g.state.flags.bunker_open = 1; o.g.state.p.A.room = 'bunker';
  o.cmd(A, 'put on headphones');
  ok(o.saw(A, /O\. P\. E\. R\. A\. T\. O\. R\. It spells OPERATOR\. It means you\./), 'the default name: OPERATOR');
  // the catch-all hint, in a state no stage covers
  var y = new K.Session(STORY, t);
  y.g.state.ch = 5;
  y.ev(A, { type: 'hint' });
  var h = y.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).pop();
  ok(h && h.key === 'h:any' && !/partner/i.test(h.text), 'the catch-all hint');
})();

// ------------------------------------------------------------------ 7. wrong and half-right accusations still get the confession
(function () {
  function atFinale() {
    var w = new K.Session(STORY, t);
    w.g.state.ch = 4; w.g.state.flags.finale = 1; w.g.state.p.A.room = 'bunker';
    return w;
  }
  var w = atFinale();
  w.ev(A, { type: 'accuse', who: 'halvard', how: 'boat', why: 'money' });
  ok(w.saw(A, /beyond the skerries/) && w.saw(A, /Leave them be\. It was me\./) && w.flag('confessed'), 'accusing Halvard: Edda confesses anyway');
  var w2 = atFinale();
  w2.ev(A, { type: 'accuse', who: 'eskil', how: 'lured', why: 'voice' });
  ok(w2.saw(A, /accused of worse, by better/) && w2.flag('confessed'), 'accusing the priest: the same');
  var w3 = atFinale();
  w3.ev(A, { type: 'accuse', who: 'edda', how: 'struck', why: 'secret' });
  ok(w3.saw(A, /You have the who\. You haven’t got the rest — not the how\./) && w3.flag('confessed'), 'the right person, the wrong how');
  var w4 = atFinale();
  w4.ev(A, { type: 'accuse', who: 'edda', how: 'struck', why: 'revenge' });
  ok(w4.saw(A, /not the how, and not the why/), 'the right person, nothing else');
  ok(w4.ev(A, { type: 'choose', choice: 'cut' }) && w4.g.state.ended, 'a wrong-ish accusation still reaches an ending');
})();

// ------------------------------------------------------------------ 8. every ending
(function () {
  var texts = {};
  STORY.choices.options.forEach(function (o) {
    var w = new K.Session(STORY, t);
    w.g.state.ch = 4; w.g.state.flags.finale = 1; w.g.state.p.A.room = 'bunker';
    ok(w.ev(A, { type: 'choose', choice: o.id }) === false, o.id + ': nothing to choose before the confession');
    w.ev(A, { type: 'accuse', who: 'edda', how: 'bog', why: 'secret' });
    w.ev(A, { type: 'choose', choice: o.id });
    ok(w.g.state.ended && w.flag('chose:' + o.id) && w.g.state.ch === 5, o.id + ': ends in the epilogue');
    var ep = w.g.msgsFor(A).filter(function (m) { return m.k === 'narr'; }).map(function (m) { return m.text; });
    texts[o.id] = ep.filter(function (x) { return x === STORY.epilogues[o.id].split('\n')[0] || x.indexOf(STORY.epilogues[o.id].split('\n')[0]) === 0; }).length;
    ok(texts[o.id] > 0, o.id + ': its own epilogue is told');
    ok(/Edda/.test(STORY.epilogues[o.id]), o.id + ': says what becomes of Edda');
  });
  var e = STORY.epilogues;
  ok(e.keep !== e.cut && e.cut !== e.answer && e.keep !== e.answer, 'three distinct epilogues');
  ok(/R\. U\. N\. E\./.test(e.answer) && /03\.00 — nothing/.test(e.cut) && /Nothing answers/.test(e.keep), 'each ending has its own last word');
})();

// ------------------------------------------------------------------ 9. replay determinism (and --dump)
var events = s.all();
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events in reverse order gives the same state');
var g3 = new E.Game(STORY);
g3.add(events.slice(0, Math.floor(events.length / 2)));
g3.add(events.slice(Math.floor(events.length / 2)));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'replaying in two batches gives the same state');

// ------------------------------------------------------------------ 10. art
(function () {
  ok(Art.sets().indexOf('numbers') >= 0, 'the numbers art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'numbers'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'numbers', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  ok(Art.setKeys('numbers').portraits.length === npcs.length, 'a distinct portrait for every person');
  items.forEach(function (id) {
    var key = STORY.items[id].art || 'box';
    ok(Art.hasItem(key, 'numbers'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'numbers' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  clues.forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'numbers'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('numbers').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'numbers' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !/NaN|undefined/.test(svg), 'item ' + k + ' follows the conventions');
    ok(Art.items.indexOf(k) < 0, 'item art ' + k + ' doesn’t shadow a shared picture');
  });
  Art.setKeys('numbers').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait ' + k + ' doesn’t shadow a shared one'); });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'numbers'), 'end portrait exists');
})();

// ------------------------------------------------------------------ 11. names are this story's own
(function () {
  var mine = {};
  npcs.forEach(function (id) { mine[id] = 1; String(STORY.npcs[id].name).toLowerCase().split(/\s+/).forEach(function (w) { if (w.length > 2 && w !== 'father') mine[w] = 1; }); });
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-(story|art)-[a-z]+\.js$/.test(f) && !/numbers|knell/.test(f); }).forEach(function (f) {   // in Ring for No One Living the people of this story come back
    var txt = fs.readFileSync(path.join(__dirname, f), 'utf8').toLowerCase();
    Object.keys(mine).forEach(function (n) { ok(!new RegExp('\\b' + n + '\\b').test(txt), 'name "' + n + '" is not used in ' + f); });
  });
})();

t.done('numbers story');
