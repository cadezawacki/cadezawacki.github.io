/* Tests for "Dead Air" (keepers-story-deadair.js), a one-player story with a scripted partner
 * (Midge, lane B, played by keepers-bot.js from S.bot). Run: node keepers-story-deadair.test.js [-v] [--dump file]
 * Lint and shape; names, spelling, puzzle specs; then the whole case played as A, with Midge
 * playing B through __KeepersBot.next after every event (delays ignored), checking after every
 * command that the hint and a Notes-tab goal point at the same step, and asking for every tier
 * of every hint; a scrambled route (everything early, late or out of order, a dropped disc, the
 * player playing the air-check, unwatched lies) with a wrong accusation; every ending; replay
 * determinism; the art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-deadair.js');
var Bot = require('./keepers-bot.js');
require('./keepers-art-deadair.js');
var Art = require('./keepers-art.js');
var AUDIO = require('./keepers-audio.js')._defs;
var MP = require('./keepers-mini.js')._pure;

var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
var botConds = STORY.bot.rules.filter(function (r) { return typeof r.if === 'string'; }).map(function (r) { return { id: 'bot:' + r.id, if: r.if }; });
var errs2 = E.lint(Object.assign({}, STORY, { goals: botConds }));
ok(errs2.length === 0, 'bot conditions lint: ' + errs2.join(' | '));

ok(STORY.id === 'deadair' && STORY.players === 1 && STORY.title === 'Dead Air' && STORY.blurb && STORY.kicker && STORY.kicker.length <= 60, 'id, players, title, kicker, blurb');
ok(STORY.bot && STORY.bot.player === 'B' && STORY.bot.name === 'Midge', 'the partner is Midge, on lane B');
var rooms = Object.keys(STORY.rooms), npcs = Object.keys(STORY.npcs), puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
var suspects = npcs.filter(function (id) { return STORY.npcs[id].suspect; });
var lies = clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; });
var plainClues = clues.filter(function (c) { return STORY.clues[c].kind !== 'person'; });
ok(rooms.length >= 9 && rooms.length <= 14, 'rooms 9–14: ' + rooms.length);
ok(Object.keys(STORY.areas).length >= 2 && Object.keys(STORY.areas).length <= 3, 'areas 2–3');
ok(Object.keys(STORY.items).length >= 15 && Object.keys(STORY.items).length <= 25, 'items 15–25: ' + Object.keys(STORY.items).length);
ok(npcs.length >= 4 && npcs.length <= 6, 'people 4–6: ' + npcs.length);
ok(suspects.length >= 3 && suspects.length <= 4, 'suspects 3–4: ' + suspects.length);
ok(plainClues.length >= 15 && plainClues.length <= 25, 'clues 15–25: ' + plainClues.length);
ok(lies.length >= 2, 'at least two lies: ' + lies.length);
ok(puzzles.length >= 3 && puzzles.length <= 5, 'puzzles 3–5');
var kinds = {}; puzzles.forEach(function (p) { kinds[STORY.puzzles[p].spec.kind] = 1; });
ok(Object.keys(kinds).length === puzzles.length, 'every puzzle a different kind: ' + Object.keys(kinds).join(','));
puzzles.forEach(function (p) { var pz = STORY.puzzles[p]; ok(pz.title && pz.hints && pz.hints.length >= 2 && pz.hints.length <= 3, p + ' has a title and 2–3 hints'); });
suspects.forEach(function (id) { ok(!!STORY.clues['person:' + id], 'person card for ' + id); });
ok(STORY.accuse.suspects.length === 4 && STORY.accuse.suspects.every(function (id) { return STORY.npcs[id] && STORY.npcs[id].suspect; }), 'four suspects to accuse');
ok(STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4, 'four hows and four whys');
ok(STORY.choices.options.length === 3, 'three choices');
ok(Object.keys(STORY.holds).length >= 2, 'things that take two pairs of hands');

rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && !!STORY.areas[r.area], id + ': on the map, in a known area');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience is known: ' + r.amb);
  ok(r.noexit && r.listen && r.smell && r.nouns && r.desc, id + ': has nouns, desc, noexit, listen and smell');
  Object.keys(r.exits || {}).forEach(function (d) { ok(!!STORY.rooms[r.exits[d]], id + ': exit ' + d + ' goes somewhere'); });
});
ok(rooms.filter(function (id) { return Array.isArray(STORY.rooms[id].desc); }).length >= 6, 'room descriptions change with the night');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub != null && c.time, 'chapter ' + i + ' has title/sub/time');
  ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music is a theme: ' + c.music);
  ok(i === 0 || i === STORY.chapters.length - 1 || !!c.intro, 'chapter ' + i + ' has an intro');
  if (i < 5) ok(STORY.goals.some(function (g) { return typeof g.if === 'string' && g.if.indexOf('ch=' + i) >= 0; }), 'chapter ' + i + ' has goals');
});
ok(STORY.chapters.length === 6, 'five chapters and an epilogue');
['partnerWords', 'partnerRole', 'accuseWait', 'accuseNote', 'chooseDisagree', 'chooseWould', 'choseThey', 'choseMe', 'chooseNeeds', 'chooseNote',
  'sendHint', 'sendZone', 'loading', 'finding', 'inviteKicker', 'inviteBody', 'offline', 'offlineBanner', 'offlineDot', 'partnerAway', 'stay',
  'endButton', 'told', 'endPortrait', 'nameA', 'nameB'].forEach(function (k) { ok(STORY.ui[k] != null, 'ui.' + k); });
ok(/\{them\}/.test(STORY.ui.offlineBanner), 'offlineBanner names {them}');
['lost', 'found', 'alone'].forEach(function (k) { ok(!!STORY.hush[k], 'hush.' + k); });
['sendText', 'recvText', 'watchText', 'waitText', 'help'].forEach(function (k) { ok(!!STORY[k], k); });
ok(Object.keys(STORY.verbs).length >= 10, 'playful story verbs');

// story data: unique item names, character cards, a clock that moves forward, a calendar
(function () {
  var names = {};
  Object.keys(STORY.items).forEach(function (id) {
    var n = String(STORY.items[id].name || '').toLowerCase().replace(/[’']/g, '').trim();
    ok(n && !names[n], 'item name "' + n + '" is unique');
    names[n] = id;
  });
  npcs.forEach(function (id) {
    var a = STORY.npcs[id].about;
    ok(!!a && !!a.age && !!a.role, 'npc ' + id + ' has a character card');
    ok(!!STORY.npcs[id].desc && !!STORY.npcs[id].greet && !!STORY.npcs[id].topics, 'npc ' + id + ' has a description, a greeting and topics');
  });
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  var mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); };
  var prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a date and a clock');
    if (c.until) ok(HM.test(c.until) && mins(c.until) > mins(c.clock), 'chapter ' + i + ' until comes after its clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + (prev.until || prev.clock), 'chapter ' + i + ' begins after chapter ' + (i - 1) + ' ends');
    prev = c;
  });
  ok(STORY.clock && STORY.clock.step > 0 && STORY.clock.step <= 30, 'story clock step');
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  var known = { clue: STORY.clues, solved: STORY.puzzles };
  STORY.calendar.forEach(function (d, i) {
    ok(YMD.test(d.date) && !!d.label, 'calendar entry ' + i);
    String(d.if || '').split(/[\s|]+/).filter(Boolean).forEach(function (x) {
      var m = x.replace(/^!/, '').match(/^([a-z]+):([\w-]+)$/);
      if (m && known[m[1]]) ok(!!known[m[1]][m[2]], 'calendar entry ' + i + ' refers to a real ' + m[1] + ': ' + m[2]);
    });
  });
})();

// names, spelling and tone, on the source of the story and its art
var SRC = ['keepers-story-deadair.js', 'keepers-art-deadair.js'].map(function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }).join('\n');
var SRC_LC = SRC.toLowerCase();
// names other stories use (and the partners of other one-player stories)
('beatrix ansel ida margit odile wren jonas bram maud pell clementine otto hester silas nell fitz lark tamsin konrad ines feliks dorota emil ' +
  'sasha rosa teodor mila kasia pavel viktor ilse arvid anton linnea casimir moritz greta ruth lotte hugo mabel gus biscuit sam dot ' +
  'halvard tova dagny eskil edda dorcas ezra mallory roland ashdown honora tobit tansy sallow').split(' ').forEach(function (n) {
  ok(!new RegExp('\\b' + n + '\\b').test(SRC_LC), 'name not used elsewhere: ' + n);
});
// and no other story uses ours
(function () {
  var mine = ['desmond', 'hollis', 'teddy', 'brisco', 'winnie', 'winifred', 'tullow', 'vivian', 'pruitt', 'midge', 'kaminski', 'garvey', 'wexley'];
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-(story|art)-[a-z]+\.js$/.test(f) && !/deadair/.test(f); }).forEach(function (f) {
    var other = fs.readFileSync(path.join(__dirname, f), 'utf8').toLowerCase();
    mine.forEach(function (n) { ok(!new RegExp('\\b' + n + '\\b').test(other), n + ' is not used in ' + f); });
  });
})();
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery',
  'mould', 'harbour', 'lorry', 'labelled', 'cancelled', 'programme', 'whilst', 'cosy', 'catalogue', 'storey', 'towards', 'aluminium', 'pyjama']
  .forEach(function (w) { ok(SRC_LC.indexOf(w) < 0, 'American spelling: no "' + w + '"'); });
(function () {
  // story text uses curly quotes and apostrophes: no straight apostrophe inside a word in a quoted string
  var strs = SRC.match(/'(?:[^'\\\n]|\\.)*'/g) || [];
  var straight = strs.filter(function (s) { return /[A-Za-z]\\'[A-Za-z]/.test(s); });
  ok(straight.length === 0, 'curly apostrophes: ' + straight.slice(0, 3).join(' '));
  ok(!/"[A-Z][a-z]+ [a-z]+/.test(SRC.replace(/"[a-z0-9 .:;,=#/_-]*"/gi, '')), 'curly double quotes in story text');
})();

// the bot's rules are well-formed
(function () {
  var ids = {};
  STORY.bot.rules.forEach(function (r) {
    ok(r.id && !ids[r.id], 'bot rule id unique: ' + r.id); ids[r.id] = 1;
    ok(['cmd', 'chat', 'ping', 'ev'].filter(function (k) { return r[k] != null; }).length === 1, 'bot rule ' + r.id + ' does one thing');
    if (r.chat) ok(r.chat.length <= 260, 'Midge keeps it short: ' + r.id);
  });
})();

// ------------------------------------------------------------------ puzzle specs are well-formed and solvable
(function () {
  var P = STORY.puzzles;
  // the cut: exactly one set of three uncued, unsponsored passages is forty seconds
  var cut = P.cut.spec, secs = {};
  cut.items.forEach(function (it) { secs[it.id] = +/(\d+)/.exec(it.sub)[1]; });
  var cueText = STORY.items.cue_sheet.desc;
  var banned = cut.items.filter(function (it) {
    var passage = it.label.replace(/^[A-Z]+: /, '').replace(/[“”]/g, '');
    return cueText.indexOf('“' + passage + '.”') >= 0 || /Merriweather/.test(it.label);
  }).map(function (it) { return it.id; });
  ok(banned.join() === 'b,e,g,i', 'the cue sheet and the sponsor rule rule out four passages: ' + banned.join());
  var free = cut.items.map(function (it) { return it.id; }).filter(function (id) { return banned.indexOf(id) < 0; });
  var sols = [];
  for (var i = 0; i < free.length; i++) for (var j = i + 1; j < free.length; j++) for (var k = j + 1; k < free.length; k++)
    if (secs[free[i]] + secs[free[j]] + secs[free[k]] === 40) sols.push([free[i], free[j], free[k]].join());
  ok(sols.length === 1 && sols[0] === cut.answer.slice().sort().join(), 'one forty-second cut, and it is the answer: ' + sols.join(' / '));
  ok(cut.count === 3 && cut.kind === 'pick', 'pick three');
  // the patch bay: solved as given, scrambled when opened
  var pb = P.patch.spec;
  ok(pb.tiles.length === pb.w * pb.h, 'patch bay: a full grid');
  ok(MP.rotateSolved(pb, pb.tiles.map(function (x) { return x.r; })), 'patch bay: the given turns connect studio to transmitter');
  ok(!MP.rotateSolved(pb, MP.rotateScramble(pb)), 'patch bay: it opens scrambled');
  // the cues: every pad sounds, the answer is the order of the last scene
  var cs = P.cues.spec, padIds = cs.pads.map(function (p) { return p.id; });
  cs.pads.forEach(function (p) { ok(!!AUDIO.SFX[p.sfx], 'cue pad ' + p.id + ' has a sound: ' + p.sfx); });
  ok(cs.answer.every(function (a) { return padIds.indexOf(a) >= 0; }) && MP.seqEntryMatch(cs.answer, cs.answer, cs.pads), 'cues: the answer uses the pads');
  ok(padIds.length - cs.answer.length === 2, 'cues: two pads are red herrings (the elevator, the rain)');
  // the air-check: every sound has one source, and there are decoys
  var mt = P.aircheck.spec, rightIds = mt.right.map(function (r) { return r.id; });
  ok(mt.left.every(function (l) { return rightIds.indexOf(mt.answer[l.id]) >= 0; }) && MP.matchScore(mt.answer, mt.answer) === mt.left.length, 'air-check: answers are on the right');
  ok(mt.right.length - mt.left.length >= 3, 'air-check: decoys');
  // the score: a message in notes
  var sc = P.score.spec;
  ok(sc.kind === 'word' && sc.glyphs === 'notes' && /^[A-Z ]+$/.test(sc.text), 'score: letters only, in notes');
  Object.keys(STORY.puzzles).forEach(function (p) { ok(!!STORY.puzzles[p].solve, p + ' does something when solved'); });
})();

// ------------------------------------------------------------------ the session machinery
var HINT_GOAL = {
  cut: 'g0a', carbon: 'g0c', pages: 'g0b', thermos: 'g0d', booth: 'g0e',
  scarf: 'g1a', patch: 'g1a', cues: 'g1b', onair: 'g1c',
  cup: 'g2a', chloral: 'g2b', log: 'g2c', teddy_find: 'g2d', pruitt_find: 'g2e',
  pruitt: 'g3b', disc_send: 'g3c', disc_find: 'g3c', disc_play: 'g3d', house: 'g3a', lobby: 'g3e',
  teddy_watch: 'g4a', teddy: 'g4a', winnie: 'g4b', flood: 'g4c', walter: 'g4d', score: 'g4e', chimes: 'g4f',
  accuse: 'g5a', choose: 'g5b'
};
var HINTS_SEEN = {}, TIERS_DONE = {};
ok(STORY.hints.every(function (h) { return h.id === 'end' || !!HINT_GOAL[h.id]; }), 'every hint has a goal in the map');
ok(STORY.hints.every(function (h) { return h.tiers.length >= (h.id === 'end' ? 1 : 2) && h.tiers.length <= 3; }), 'hints have 2–3 tiers');

function World(label) {
  this.label = label;
  this.s = new K.Session(STORY, t, { names: { A: 'Robin' } });
  this.f = {}; this.log = []; this.errs = []; this.script = []; this.marks = {};
  this.s.ev(B, Bot.join(STORY));
  this.pump();
  this.track();
}
World.prototype.pump = function () {
  var w = this;
  for (var guard = 0; guard < 60; guard++) {
    var moves = Bot.next(w.s.g, STORY, w.f, { onError: function (r, e) { w.errs.push(r.id + ': ' + e); } });
    if (!moves.length) return true;
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      ok(mv.delay > 0 && (i === 0 || mv.delay > moves[i - 1].delay), w.label + ': bot delays grow: ' + mv.id);
      ok(w.f[mv.id] === 'p', w.label + ': a scheduled move is pending: ' + mv.id);
      if (!Bot.ok(w.s.g, STORY, mv, w.f)) continue;
      var good = w.s.ev(B, mv.ev);
      w.log.push(mv.id);
      ok(good, w.label + ': Midge’s move ' + mv.id + ' accepted: ' + w.s.last(B));
    }
  }
  ok(false, w.label + ': Midge settles down');
  return false;
};
World.prototype.hint = function () { var g = this.s.g; var h = STORY.hints.filter(function (x) { return !x.if || g.cond(A, x.if); })[0]; return h && h.id; };
World.prototype.goals = function () { return this.s.g.view(A).goals; };
World.prototype.open = function () { return this.goals().filter(function (g) { return !g.done; }).map(function (g) { return g.id; }); };
// After every step: the hint names a step whose goal is open; the first time a hint comes up, ask for every tier.
World.prototype.track = function () {
  var h = this.hint();
  if (!h) { ok(false, this.label + ': there is always a hint'); return; }
  HINTS_SEEN[h] = 1;
  if (HINT_GOAL[h]) ok(this.open().indexOf(HINT_GOAL[h]) >= 0, this.label + ': hint ' + h + ' points at an open goal ' + HINT_GOAL[h] + ' (open: ' + this.open().join(',') + ')');
  // (once the case is closed the engine takes no more hint requests: the page shows that one itself)
  if (!TIERS_DONE[h] && !this.s.g.state.ended) {
    TIERS_DONE[h] = 1;
    var tiers = STORY.hints.filter(function (x) { return x.id === h; })[0].tiers, self = this;
    tiers.forEach(function (tx, i) {
      self.ev({ type: 'hint' }, true);
      var last = self.s.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).slice(-1)[0];
      ok(last && last.text === tx && last.tier === i + 1, self.label + ': hint ' + h + ' tier ' + (i + 1) + ' is given');
    });
  }
};
World.prototype.cmd = function (text, expectFail) {
  this.script.push(text);
  var r = this.s.cmd(A, text, expectFail);
  this.pump(); this.track();
  return r;
};
World.prototype.ev = function (body, quiet) {
  this.script.push(body);
  var r = this.s.ev(A, body);
  this.pump();
  if (!quiet) this.track();
  return r;
};
World.prototype.solve = function (pid) {
  var opened = this.s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === pid; });
  ok(opened, this.label + ': the ' + pid + ' puzzle was opened for the player before it is solved');
  this.script.push({ type: 'solve', pid: pid });
  this.s.solve(A, pid);
  this.pump(); this.track();
};
World.prototype.saw = function (re, label) { ok(this.s.saw(A, re), this.label + ': ' + (label || 'A saw ' + re)); };
World.prototype.chat = function (re, label) { ok(this.s.g.msgsFor(A).some(function (m) { return m.k === 'chat' && m.by === B && re.test(m.text); }), this.label + ': Midge says ' + (label || re)); };
World.prototype.mark = function (name) { this.marks[name] = this.script.length; };
World.prototype.flag = function (f) { return !!this.s.g.state.flags[f]; };
World.prototype.clue = function (c) { return !!this.s.g.state.clues[c]; };
World.prototype.has = function (it) { return this.s.g.state.items[it] === A; };
World.prototype.ch = function () { return this.s.g.state.ch; };
World.prototype.done = function () { ok(this.errs.length === 0, this.label + ': Midge’s commands all parse: ' + this.errs.join(' | ')); };
// replay the player's inputs up to a mark in a fresh world (Midge plays along again)
function replay(from, mark, label) {
  var w = new World(label);
  from.script.slice(0, from.marks[mark]).forEach(function (x) {
    if (typeof x === 'string') { w.script.push(x); w.s.cmd(A, x, true); w.pump(); }
    else { w.script.push(x); w.s.ev(A, x); w.pump(); }
  });
  ok(JSON.stringify(w.s.g.state) === JSON.stringify(from.snap[mark]), label + ': the replay reaches the same state');
  return w;
}
World.prototype.snapshot = function (name) { this.snap = this.snap || {}; this.snap[name] = JSON.parse(JSON.stringify(this.s.g.state)); this.mark(name); };

// ------------------------------------------------------------------ 1. the main route
var w = new World('main');
w.saw(/note on your typewriter from Hollis/, 'the opening says what to read');
w.chat(/I’m sending you the cue sheet/, 'Midge says hello');
ok(w.has('cue_sheet'), 'Midge tubes up her cue sheet');
w.saw(/drops out of the script tube in a brass carrier/, 'the tube delivers');
(function () { var p = w.s.g.parse(A, 'frobnicate'); ok(!p.ev && /know/.test(p.error || ''), 'nonsense gets a friendly parse error'); })();

// chapter 0: stand by
w.cmd('read note'); w.saw(/WE ARE 40 SECONDS LONG/);
w.cmd('x script'); w.saw(/Nine passages are bracketed/);
w.cmd('read cue sheet'); w.saw(/SPONSOR LINES ARE NEVER CUT/);
w.cmd('take typewriter'); w.saw(/weighs as much as you do/, 'scenery stays put, with a reply');
w.cmd('north'); w.cmd('northwest'); w.saw(/No way through there/, 'no exit: a friendly reply');
w.cmd('south');
w.cmd('cut script');
w.solve('cut');
ok(w.has('pages') && w.has('carbon'), 'the cut makes pages and a carbon');
w.cmd('drop script', true); ok(w.has('script'), 'you hang on to the script'); w.saw(/only clean copy/);
w.cmd('send carbon');
ok(w.flag('carbon_sent'), 'the carbon reaches the booth');
w.chat(/Carbon’s in/);
w.cmd('north'); w.cmd('north');
w.cmd('take cup'); ok(!w.has('cup'), 'Desmond guards his cup'); w.saw(/since 1946/);
w.cmd('give pages to desmond'); ok(w.flag('pages_given'), 'pages delivered');
w.cmd('ask desmond about tea'); ok(w.clue('tea_ritual'), 'the tea ritual');
w.cmd('ask desmond about the commercial'); ok(w.clue('smoke_break'), 'the smoke break');
w.cmd('listen'); w.cmd('smell');
w.cmd('south'); w.cmd('east');
ok(w.s.g.view(A).npcs.join() === 'teddy,winnie', 'Teddy and Winnie in the green room before the show');
w.cmd('x winnie'); ok(w.clue('spoon_tap'), 'tink, tink-tink');
w.cmd('talk to winnie'); w.saw(/take Desmond his thermos/);
w.cmd('take thermos');
w.cmd('west'); w.cmd('north');
w.cmd('give thermos to desmond'); ok(w.flag('thermos_given') && w.s.g.state.items.thermos === 'room:studio', 'the thermos goes to mic one');
w.saw(/Script editor to the booth/, 'Hollis calls the player to the booth');
w.cmd('south');
w.cmd('go to control booth');
ok(w.ch() === 1, 'midnight: the show goes out, and Desmond goes down');
w.saw(/Good evening\. I’m the night clerk/); w.saw(/He’s on the air, Mrs\. Vail/); w.saw(/Dead air/);
ok(w.clue('person:desmond'), 'Desmond’s card');
w.chat(/We’re off the line/);
ok(w.s.g.msgsFor(A).some(function (m) { return m.k === 'ping' && m.text === 'emote:exclaim'; }), 'Midge signals');

// chapter 1: dead air
w.cmd('read script'); w.saw(/somebody rang for the night clerk/, 'the last page');
w.cmd('southwest'); w.cmd('up');
w.cmd('use patch bay'); w.saw(/\*take scarf\*/, 'the scarf is in the way');
ok(!w.s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'patch'; }), 'no patch puzzle with the scarf in it');
w.cmd('take scarf'); ok(w.clue('patch'), 'the scarf tore the line out');
w.cmd('fix patch bay');
w.solve('patch');
ok(w.flag('on_line'), 'back on the line');
w.chat(/We’re back!/);
w.cmd('down'); w.cmd('north');
w.cmd('read script'); w.saw(/Mark me the cues/, 'no reading without cues');
w.cmd('write cues');
w.solve('cues');
w.chat(/Get to mic one/);
w.cmd('read script');
ok(w.flag('show_done') && w.ch() === 2, 'the episode finished on the air, together');
ok(w.log.indexOf('effects') >= 0, 'Midge ran the effects');
w.saw(/I’m the night clerk\. And I’ll be here/);
w.chat(/And we’re clear/);

// chapter 2: the cup at mic one
ok(w.s.g.state.p.A.peek === 'program_log', 'Midge holds up her log');
w.chat(/I’ll hold it up for you/);
w.cmd('read program log'); ok(w.clue('program_log'), 'the log, read over the talkback');
w.chat(/gone off the cutter/, 'Midge finds the air-check gone');
w.cmd('x cup'); ok(w.clue('dregs'), 'the dregs');
w.cmd('take cup');
w.cmd('south'); w.cmd('east');
ok(w.flag('vivian_claim') && w.clue('person:vivian'), 'Mrs. Vail introduces herself, and her telephone call');
w.saw(/from home, across the river/);
w.cmd('talk to desmond', true); w.saw(/doesn’t stir/, 'Desmond is out cold');
w.cmd('show cup to vivian'); ok(w.clue('chloral'), 'a nurse knows chloral');
w.chat(/Knockout drops/);
w.cmd('ask vivian about knockout drops');
w.cmd('west'); w.cmd('up'); w.cmd('up');
ok(w.flag('teddy_found') && w.clue('person:teddy'), 'Teddy on the roof');
w.cmd('ask teddy about coat'); ok(w.clue('winnie_roof'), 'Winnie at the parapet');
w.cmd('ask teddy about audition'); ok(w.has('audition_disc') && w.clue('audition'), 'Teddy’s audition');
w.cmd('ask teddy about the commercial'); w.saw(/Ask me downstairs/);
w.cmd('give scarf to teddy'); ok(w.flag('scarf_back'), 'the scarf goes home');
w.cmd('search drift'); w.saw(/freeze your hands/, 'nothing to find in the drift yet');
w.cmd('down'); w.cmd('down'); w.cmd('down'); w.cmd('east');
ok(w.flag('pruitt_met') && w.ch() === 3, 'Mr. Pruitt in 1701, and chapter 3');

// chapter 3: the air-check
w.chat(/Get me the disc/);
w.cmd('ask pruitt about the disc'); w.saw(/client’s property/);
w.cmd('ask pruitt about alibi');
w.cmd('ask pruitt about merriweathers'); ok(w.has('contract_letter') && w.clue('morals_clause'), 'paragraph eleven');
w.cmd('ask pruitt about the network'); ok(w.clue('network_deal'), 'one o’clock');
w.cmd('show cup to pruitt'); ok(w.has('acetate') && w.flag('acetate_given'), 'poison, not drink: the air-check');
w.cmd('send air-check');
ok(w.flag('acetate_played') && w.log.indexOf('play') >= 0, 'Midge plays the disc in the tape room');
ok(w.s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'aircheck'; }), 'the air-check opens for the player');
w.solve('aircheck'); ok(w.clue('disc_nine') && w.clue('spoon_air'), 'disc nine and a spoon');
w.chat(/Why would she need her hands/);
w.cmd('west'); w.cmd('use house phone'); ok(w.clue('house_phone') && w.has('switch_slip'), 'the switchboard ticket');
ok(w.clue('lie_vivian'), 'caught out: the lobby, not home');
w.chat(/I wrote it down/);
w.cmd('up'); w.cmd('east');
w.cmd('show ticket to vivian'); ok(w.clue('divorce'), 'Mrs. Vail in the lobby');
ok(w.ch() === 4, 'chapter 4');

// chapter 4: off the record
w.cmd('talk to desmond'); w.cmd('ask desmond about walter'); w.saw(/Walter who\?/, 'Desmond dodges');
w.cmd('west'); w.cmd('northeast');
ok(w.s.g.view(A).npcs.join() === 'teddy,winnie', 'Teddy and Winnie in the booth');
ok(w.s.g.state.p.B.watching === 'winnie', 'Midge watches Winnie as soon as she can');
w.chat(/you ask her where she was during the commercial/);
w.cmd('ask winnie about the commercial');
ok(w.flag('caught:winnie_bench') && w.clue('lie_winnie_bench'), 'Midge catches Winnie’s tell');
ok(w.s.g.msgsFor(B).some(function (m) { return m.k === 'tell' && m.npc === 'winnie'; }), 'the tell is Midge’s to see');
w.chat(/Same as the air-check/);
w.cmd('ask winnie about the commercial'); w.saw(/I put my little record on/);
w.cmd('watch teddy');
ok(w.log.indexOf('ask_teddy') >= 0 && w.flag('caught:teddy_ad') && w.clue('lie_teddy_ad'), 'Midge asks while the player watches, and the player sees the tell');
ok(w.s.g.msgsFor(A).some(function (m) { return m.k === 'tell' && m.npc === 'teddy'; }), 'the player sees Teddy’s tell');
w.cmd('ask teddy about the commercial'); ok(w.clue('teddy_saw'), 'Teddy saw Winnie at mic one');
w.cmd('press tower light switch'); w.saw(/Better that you’re up there looking/, 'the switch is Midge’s job');
w.cmd('southwest'); w.cmd('up'); w.cmd('up');
w.cmd('search drift');
ok(w.clue('bottle') && w.has('chloral_bottle') && w.log.indexOf('flood') >= 0, 'by the floodlight, a bottle in the snow');
w.cmd('down'); w.cmd('down'); w.cmd('west');
w.cmd('search cubby'); ok(w.flag('cubby_open'), 'Winnie’s cubby, properly');
w.cmd('read first script'); ok(w.clue('walter'), 'Walter Tullow wrote it');
w.cmd('read score');
w.solve('score'); ok(w.clue('for_winnie'), 'for Winnie from Walter');
w.cmd('take score');
w.chat(/Oh, Winnie/);
w.chat(/Ring the chimes/);
w.cmd('east'); w.cmd('east');
w.cmd('ask desmond about walter'); ok(w.flag('desmond_told'), 'Desmond admits it');
w.cmd('west'); w.cmd('north');
w.cmd('ring chimes'); ok(w.flag('finale'), 'everyone to Studio A');
ok(['desmond', 'hollis', 'teddy', 'winnie', 'vivian', 'pruitt'].every(function (id) { return w.s.g.view(A).npcs.indexOf(id) >= 0; }), 'they are all here');
w.cmd('show bottle to winnie'); w.saw(/my sleeping draught/);
w.cmd('show score to winnie');
w.ev({ type: 'accuse', who: 'winnie', how: 'cup', why: 'walter' });
ok(w.s.g.state.accuse.B && w.s.g.state.accuse.B.who === 'winnie' && w.log.indexOf('accuse') > w.log.indexOf('accuse_chat'), 'Midge accuses after the player, and says why');
ok(w.flag('confessed') && w.flag('both_right'), 'the confession, both right');
w.saw(/Not everybody, Desmond/);
w.snapshot('confessed');
w.ev({ type: 'choose', choice: 'air' });
ok(w.s.g.state.ended && w.flag('chose:air') && w.ch() === 5, 'Midge agrees, and the case closes');
w.saw(/Teddy reads it at mic two/, 'the epilogue for telling it on the air');
w.saw(/maroon scarf with the three patch cords/, 'the scarf comes home in the epilogue');
w.chat(/On the air at five/);
w.done();
ok(Bot.next(w.s.g, STORY, w.f).length === 0, 'Midge is quiet once the case is closed');

// every ending, from the confession
var EPI = { air: /Teddy reads it at mic two/, detective: /tidiest case anyone has handed him/, desmond: /sits down at mic one for the last time/ };
['detective', 'desmond'].forEach(function (c) {
  var r = replay(w, 'confessed', 'ending ' + c);
  r.ev({ type: 'choose', choice: c });
  ok(r.s.g.state.ended && r.flag('chose:' + c), 'ending ' + c + ': the case closes');
  Object.keys(EPI).forEach(function (k) { ok(r.s.saw(A, EPI[k]) === (k === c), 'ending ' + c + ': epilogue ' + k + (k === c ? ' shown' : ' not shown')); });
  r.done();
});

// replay determinism: all events in reverse, and lane by lane
(function () {
  var events = w.s.all();
  var dumpAt = process.argv.indexOf('--dump');
  if (dumpAt >= 0) K.dump(w.s, process.argv[dumpAt + 1]);
  var g2 = new E.Game(STORY, { names: { A: 'Robin' } });
  g2.add(events.slice().reverse());
  ok(JSON.stringify(g2.state) === JSON.stringify(w.s.g.state), 'replaying all events in reverse order gives the same state');
  var g3 = new E.Game(STORY, { names: { A: 'Robin' } });
  g3.add(events.filter(function (e) { return e.by === A; }));
  g3.add(events.filter(function (e) { return e.by === B; }));
  ok(JSON.stringify(g3.state) === JSON.stringify(w.s.g.state), 'A’s lane then B’s lane merges to the same state');
})();

// ------------------------------------------------------------------ 2. a scrambled route, with a wrong accusation
var r = new World('scrambled');
// chapter 0, backwards
r.cmd('north'); r.cmd('east');
r.cmd('take thermos');
r.cmd('give thermos to winnie'); ok(r.has('thermos'), 'Winnie won’t take the thermos back');
r.cmd('send thermos'); ok(r.has('thermos') && r.log.indexOf('return') >= 0, 'Midge sends back what isn’t hers');
r.cmd('west'); r.cmd('north');
r.cmd('give thermos to desmond'); ok(r.flag('thermos_given'), 'tea before pages');
r.cmd('use mic one'); r.saw(/Desmond’s microphone/, 'no reading at mic one before the show');
r.cmd('ring chimes'); r.saw(/not a church/, 'the chimes, too early');
r.cmd('cut script'); r.solve('cut');
r.cmd('send pages'); ok(r.has('pages'), 'Midge sends Desmond’s pages back'); r.chat(/These are Desmond’s pages/);
r.cmd('give pages to desmond');
r.cmd('east');
ok(r.ch() === 0, 'no show until the carbon is in');
r.chat(/Don’t touch anything with a red handle/);
r.cmd('give carbon to midge');
ok(r.ch() === 1, 'carbon handed over in person: the show goes out');
// chapter 1, out of order
r.cmd('west'); r.cmd('read script'); r.saw(/the patch bay, on the transmitter stair/, 'no reading on a dead line');
r.cmd('south'); r.cmd('up'); r.cmd('up');
ok(r.flag('teddy_found'), 'Teddy found in chapter 1');
r.cmd('down');
r.cmd('take scarf'); r.cmd('use patch bay'); r.solve('patch');
r.cmd('down'); r.cmd('north');
r.cmd('use cue sheet'); r.solve('cues');
r.cmd('use mic one');
ok(r.ch() === 2, 'chapter 2');
// chapter 2: the disc early, dropped, and played by the player
r.cmd('south'); r.cmd('down'); r.cmd('east');
ok(r.flag('pruitt_met') && r.ch() === 2, 'Pruitt met, but chapter 2 goes on');
r.cmd('show cup to pruitt', true); ok(!r.has('acetate'), 'no cup, no disc');
r.cmd('west'); r.cmd('up'); r.cmd('north');
r.cmd('take cup');
r.cmd('south'); r.cmd('east');
r.cmd('show cup to vivian'); ok(r.clue('chloral'), 'chloral, without looking at the cup first');
r.cmd('west'); r.cmd('down'); r.cmd('east');
r.cmd('show knockout drops to pruitt'); ok(r.has('acetate'), 'the air-check in chapter 2, for the card on the board');
r.cmd('drop air-check');
ok(r.hint() === 'disc_find', 'a dropped disc has a hint');
r.cmd('take air-check');
r.cmd('west'); r.cmd('up'); r.cmd('northeast'); r.cmd('east');
r.cmd('play air-check');
ok(r.flag('acetate_played'), 'the player plays the air-check');
r.solve('aircheck');
ok(r.ch() === 2, 'still chapter 2');
r.cmd('x cup');
r.cmd('west');
r.cmd('read program log');
ok(r.ch() === 3, 'chapter 3');
// chapter 3: lies told to nobody, a light too soon, Mrs. Vail asked straight
r.cmd('ask teddy about the commercial');
ok(r.flag('teddy_lied') && !r.flag('caught:teddy_ad'), 'Teddy lies, and nobody is watching');
r.chat(/Nobody was watching his face/);
r.cmd('west'); r.cmd('ring chimes'); r.saw(/not a church/, 'the chimes in chapter 3: not yet');
r.cmd('south'); r.cmd('east');
r.cmd('ask winnie about the commercial'); ok(r.flag('winnie_lied') && !r.flag('caught:winnie_bench'), 'Winnie lies, unwatched');
r.cmd('ask vivian about the lobby'); ok(!r.clue('divorce'), 'no lobby without the ticket');
r.cmd('west'); r.cmd('up'); r.cmd('up');
r.cmd('search drift'); ok(!r.clue('bottle'), 'too dark, too soon');
r.cmd('down'); r.cmd('down'); r.cmd('west');
r.cmd('search cubby'); ok(!r.flag('cubby_open'), 'the cubby keeps its secret until chapter 4');
r.cmd('east'); r.cmd('down');
r.cmd('use house phone'); ok(r.clue('lie_vivian'), 'the call that came from the lobby');
r.cmd('up'); r.cmd('east');
r.cmd('ask vivian about the lobby'); ok(r.clue('divorce') && r.ch() === 4, 'chapter 4');
// chapter 4: Teddy first, the switch, the score before the script
r.chat(/Ask her again here in the booth/);
r.cmd('west'); r.cmd('northeast');
r.cmd('watch teddy');
ok(r.flag('caught:teddy_ad'), 'Midge asks Teddy again, watched this time');
r.cmd('ask teddy about the commercial');
r.cmd('ask winnie about the commercial'); ok(r.flag('caught:winnie_bench'), 'caught the second time');
r.cmd('southwest'); r.cmd('up'); r.cmd('up');
r.cmd('search drift'); ok(r.clue('bottle'), 'the bottle');
r.cmd('down'); r.cmd('down'); r.cmd('north');
r.cmd('ring chimes'); ok(!r.flag('finale'), 'not yet: no Walter');
r.saw(/You can’t tell it all yet/);
r.cmd('south'); r.cmd('west');
r.cmd('search cubby'); r.cmd('read score'); r.solve('score');
r.cmd('x old typescript');
r.cmd('east'); r.cmd('north');
r.cmd('ring chimes'); ok(r.flag('finale'), 'the finale');
r.ev({ type: 'accuse', who: 'teddy', how: 'flask', why: 'part' });
ok(r.flag('confessed') && !r.flag('both_right'), 'a wrong accusation still ends in the confession');
r.saw(/Midge named Winnie/, 'Midge had it');
r.snapshot('confessed');
r.ev({ type: 'choose', choice: 'detective' });
ok(r.s.g.state.ended && r.s.saw(A, EPI.detective) && !r.s.saw(A, /maroon scarf with the three patch cords/), 'the police ending, without the scarf');
r.done();

// disagreeing: the case waits until both choose the same
(function () {
  var d = replay(r, 'confessed', 'disagree');
  d.s.ev(B, { type: 'choose', choice: 'desmond' });
  d.ev({ type: 'choose', choice: 'air' });
  ok(d.s.g.state.ended && d.flag('chose:air'), 'Midge comes round to the player’s choice');
  d.done();
})();

// ------------------------------------------------------------------ 3. every hint came up, with every tier
STORY.hints.forEach(function (h) { ok(!!HINTS_SEEN[h.id], 'hint ' + h.id + ' comes up on some route'); });
// puzzle hints, every tier
(function () {
  var p = new World('puzzle hints');
  Object.keys(STORY.puzzles).forEach(function (pid) {
    STORY.puzzles[pid].hints.forEach(function (tx, i) {
      p.s.ev(A, { type: 'hint', pid: pid });
      var last = p.s.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).slice(-1)[0];
      ok(last && last.text === tx, pid + ' hint tier ' + (i + 1));
    });
  });
})();
// try anything: every story verb answers
(function () {
  var p = new World('verbs');
  ['shout', 'scream', 'sing', 'whistle', 'hum', 'jump', 'dance', 'clap', 'laugh', 'cry', 'sit', 'sleep', 'eat', 'drink', 'pray', 'think', 'wave', 'knock', 'smile', 'climb',
    'think about script', 'wave at typewriter', 'smile at note'].forEach(function (c) {
    var n = p.s.g.log.length;
    var q = p.s.g.parse(A, c);
    ok(!!q.ev, 'parses: ' + c);
    if (q.ev) p.s.ev(A, q.ev);
    ok(p.s.g.log.slice(n).some(function (m) { return m.to === A && (m.k === 'narr' || m.k === 'npc'); }), 'a reply to "' + c + '"');
  });
})();

// ------------------------------------------------------------------ 4. art
(function () {
  ok(Art.sets().indexOf('deadair') >= 0, 'the deadair art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'deadair'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'deadair', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  Object.keys(STORY.items).forEach(function (id) {
    var key = STORY.items[id].art;
    ok(key && Art.hasItem(key, 'deadair'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'deadair' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  Object.keys(STORY.clues).forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'deadair'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('deadair').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'deadair' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !/NaN|undefined/.test(svg), 'item ' + k + ' follows the conventions');
  });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'deadair'), 'end portrait exists');
})();

t.done('deadair story');
