/* Tests for “The Lamp Still Turning” (keepers-story-beacon.js), its art and its scripted partner,
 * Merryn (S.bot, played by keepers-bot.js). Run: node keepers-story-beacon.test.js [-v] [--dump file]
 * Lint and shape; the whole night played as A with the bot pumped through __KeepersBot.next after
 * every event (delays ignored), checking at each stage that the hint and the Notes-tab goal point
 * at it and that every hint tier can be read; other routes replayed from marks (the chest, the
 * pocketbook, the flashes, Jory, Hallam, Miss Rook); a wrong accusation; every ending; a second
 * walkthrough in a scrambled order; replay determinism; the art. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-beacon.js');
var Bot = require('./keepers-bot.js');
require('./keepers-art-beacon.js');
var Art = require('./keepers-art.js');
var AUDIO = require('./keepers-audio.js')._defs;

var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';

// ------------------------------------------------------------------ 0. lint, shape, wording rules
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
// the bot's conditions use the same vocabulary: lint them as if they were goals — the strings,
// and the condition strings inside its function conditions
var botConds = [];
STORY.bot.rules.forEach(function (r) {
  if (typeof r.if === 'string') botConds.push({ id: 'bot:' + r.id, if: r.if });
  else if (typeof r.if === 'function') (String(r.if).match(/bc\(ctx, '([^']*)'\)/g) || []).forEach(function (m, i) { botConds.push({ id: 'bot:' + r.id + ':' + i, if: m.slice(9, -2) }); });
});
var BOT_SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-beacon.js'), 'utf8');
(BOT_SRC.match(/bc\(ctx, '([^']*)'\)/g) || []).forEach(function (m, i) { botConds.push({ id: 'bot:fn' + i, if: m.slice(9, -2) }); });
ok(botConds.length > 60, 'bot conditions found: ' + botConds.length);
var errs2 = E.lint(Object.assign({}, STORY, { goals: botConds }));
ok(errs2.length === 0, 'bot conditions lint: ' + errs2.join(' | '));

ok(STORY.id === 'beacon' && STORY.players === 1 && STORY.title && STORY.blurb, 'id, players, title, blurb');
ok(STORY.kicker && STORY.kicker.length <= 60, 'kicker, at most 60 characters');
ok(STORY.chapters.length === 6, 'five chapters and an epilogue');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub != null && c.time && c.clock, 'chapter ' + i + ' has title/sub/time/clock');
  ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music is a theme: ' + c.music);
  ok(i === 0 || i === 5 || !!c.intro, 'chapter ' + i + ' has an intro');
  ok(STORY.goals.some(function (g) { return typeof g.if === 'string' && (g.if.indexOf('ch=' + i) >= 0 || g.if.indexOf('ch>=' + i) >= 0); }) || i === 4 && STORY.goals.some(function (g) { return /finale/.test(g.if); }), 'chapter ' + i + ' has goals');
});
var rooms = Object.keys(STORY.rooms), areas = {};
ok(rooms.length >= 9 && rooms.length <= 14, '9–14 rooms: ' + rooms.length);
rooms.forEach(function (rid) {
  var r = STORY.rooms[rid];
  ok(!!AUDIO.AMB[r.amb], rid + ': ambience is known: ' + r.amb);
  ok(r.pos && r.pos.length === 2 && STORY.areas[r.area], rid + ': on the map, in an area');
  ok(r.noexit && r.listen && r.smell && r.desc && r.nouns, rid + ': has nouns, desc, noexit, listen and smell');
  areas[r.area] = 1;
});
ok(Object.keys(areas).length >= 2 && Object.keys(areas).length <= 3, '2–3 areas');
var nItems = Object.keys(STORY.items).length, npcs = Object.keys(STORY.npcs), nClues = Object.keys(STORY.clues).length;
ok(nItems >= 15 && nItems <= 25, '15–25 items: ' + nItems);
ok(npcs.length >= 4 && npcs.length <= 6, '4–6 people: ' + npcs.length);
npcs.forEach(function (id) { var n = STORY.npcs[id]; ok(n.name && n.desc && n.greet && n.topics && n.about && n.bye, id + ': name, desc, greet, topics, about, bye'); });
ok(nClues >= 15 && nClues <= 25, '15–25 clues: ' + nClues);
var kinds = {};
Object.keys(STORY.clues).forEach(function (c) { kinds[STORY.clues[c].kind] = (kinds[STORY.clues[c].kind] || 0) + 1; });
['person', 'time', 'thing', 'word', 'lie'].forEach(function (k) { ok(kinds[k] > 0, 'a clue of kind ' + k); });
ok(kinds.lie >= 2, 'at least two lies to catch');
ok(STORY.accuse.suspects.length >= 3 && STORY.accuse.suspects.length <= 4, '3–4 suspects');
STORY.accuse.suspects.forEach(function (id) { ok(STORY.npcs[id].suspect && STORY.clues['person:' + id], 'person card: ' + id); });
ok(STORY.accuse.answer.who === 'hallam' && STORY.accuse.answer.how === 'ladder' && STORY.accuse.answer.why === 'signal', 'the answer');
ok(STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4, 'four hows, four whys');
ok(STORY.choices.options.length >= 2 && STORY.choices.options.length <= 3, '2–3 ending choices');
var pk = {};
Object.keys(STORY.puzzles).forEach(function (p) {
  var pz = STORY.puzzles[p], sp = pz.spec || pz.specs[0].spec;
  pk[sp.kind] = 1;
  ok(pz.hints && pz.hints.length >= 2 && pz.hints.length <= 3, 'puzzle ' + p + ' has 2–3 hints');
});
ok(Object.keys(STORY.puzzles).length >= 3 && Object.keys(STORY.puzzles).length <= 5 && Object.keys(pk).length === Object.keys(STORY.puzzles).length, '3–5 puzzles, each of a different kind: ' + Object.keys(pk).join(', '));
(function () {
  var sp = STORY.puzzles.chest.spec;
  ok(sp.answer.join('') === '0406' && sp.answer.every(function (a, i) { return sp.wheels[i].indexOf(a) >= 0; }), 'dials: answer on the wheels');
  ok(/oh-four, oh-six/.test(STORY.npcs.dilys.topics.chest.say), 'Dilys gives the code');
  var mo = STORY.puzzles.morning.spec;
  ok(mo.answer.length === mo.items.length && mo.answer.every(function (id) { return mo.items.some(function (x) { return x.id === id; }); }), 'order: every card in the answer');
  ok(STORY.puzzles.flashes.specs.every(function (x) { return x.spec.text === 'CAVE CLEAR' && x.spec.glyphs === 'morse'; }), 'morse: CAVE CLEAR');
  var fl = STORY.items.flash_notes.desc[1].say.split('\n').pop().trim().split(/\s{3,}/).map(function (w) { return w.split(/\s+/); });
  var MORSE = { C: '−·−·', A: '·−', V: '···−', E: '·', L: '−··−'.slice(0, 0) + '·−··', R: '·−·' };
  ok(fl.length === 2 && fl[0].map(function (c) { return Object.keys(MORSE).filter(function (k) { return MORSE[k] === c; })[0]; }).join('') === 'CAVE' &&
    fl[1].map(function (c) { return Object.keys(MORSE).filter(function (k) { return MORSE[k] === c; })[0]; }).join('') === 'CLEAR', 'Miss Rook’s marks spell CAVE CLEAR');
  ok(/C −·−·/.test(STORY.items.morse_card.desc) && /V ···−/.test(STORY.items.morse_card.desc), 'the Morse card has the letters');
})();
// every stage: a goal and two or three hint tiers; the hint ids match the goal ids
STORY.hints.forEach(function (h) {
  if (h.id !== 'end') ok(h.tiers.length >= 2 && h.tiers.length <= 3, 'hint ' + h.id + ': 2–3 tiers');
  var gid = 'g_' + h.id.replace(/^h_/, '');
  ok(STORY.goals.some(function (g) { return g.id === gid; }), 'hint ' + h.id + ' has a goal ' + gid);
});
ok(STORY.goals.every(function (g) { return /\S/.test(g.text) && g.done; }), 'goals have text and a done condition');
['partnerWords', 'partnerRole', 'accuseWait', 'accuseNote', 'chooseDisagree', 'chooseWould', 'choseThey', 'choseMe', 'chooseNeeds', 'chooseNote',
  'sendHint', 'sendZone', 'loading', 'finding', 'inviteKicker', 'inviteBody', 'offline', 'offlineBanner', 'offlineDot', 'partnerAway', 'stay',
  'endButton', 'told', 'endPortrait', 'nameA', 'nameB'].forEach(function (k) { ok(STORY.ui[k] != null, 'ui.' + k); });
ok(/\{them\}/.test(STORY.ui.offlineBanner), 'offlineBanner names {them}');
['lost', 'found', 'alone'].forEach(function (k) { ok(!!STORY.hush[k], 'hush.' + k); });
['sendText', 'recvText', 'watchText', 'waitText', 'help'].forEach(function (k) { ok(!!STORY[k], k); });
ok(STORY.bot.player === 'B' && STORY.bot.name === 'Merryn', 'the bot plays B, as Merryn');

// names, spelling and tone rules, on the source of the story and its art
var SRC = ['keepers-story-beacon.js', 'keepers-art-beacon.js'].map(function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }).join('\n');
var SRC_LC = SRC.toLowerCase();
('beatrix ansel ida margit odile wren jonas bram maud pell clementine otto hester silas nell fitz lark tamsin konrad ines feliks dorota emil ' +
  'sasha rosa teodor mila kasia pavel viktor ilse arvid anton linnea casimir moritz greta ruth lotte hugo mabel gus biscuit sam peg').split(' ').forEach(function (n) {
  ok(!new RegExp('\\b' + n + '\\b').test(SRC_LC), 'name not used elsewhere: ' + n);
});
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery',
  'mould', 'harbour', 'lorry', 'labelled', 'cancelled', 'programme', 'whilst', 'cosy', 'mum ', 'draught', 'vapour', 'rumour', 'parlour', 'armour',
  'practise', 'kerb', 'tyre', 'storey', 'plough', 'sceptical', 'offence', 'licence', 'manoeuvre', 'towards', 'afterwards', 'amongst', 'torch', 'queue']
  .forEach(function (w) { ok(!new RegExp('\\b' + w).test(SRC_LC), 'American spelling: no "' + w + '"'); });
ok(!/\b(blood|dead|corpse|murder|kill)/.test(SRC_LC), 'no gore');
// no names or person ids borrowed from the other stories
(function () {
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).concat(['Merryn']).join(' ').toLowerCase().split(/\s+/)
    .filter(function (w) { return w.length > 2 && !/^(the|miss|mrs|mr|superintendent|coxswain)$/.test(w); });
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story.*\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-beacon.js' && !/-knell\.js$/.test(f); }).forEach(function (f) {   // in Ring for No One Living the people of this story come back
    var other, osrc = fs.readFileSync(path.join(__dirname, f), 'utf8').toLowerCase();
    mine.forEach(function (w) { ok(!new RegExp('\\b' + w + '\\b').test(osrc), 'name ' + w + ' not used in ' + f); });
    try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) { ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id); });
  });
})();
// curly quotes and apostrophes in every piece of text (not in conditions, actions or SVG)
(function () {
  var bad = [];
  function walk(x, where) {
    if (typeof x === 'string') { if (/['"]/.test(x) && !/^<svg/.test(x)) bad.push(where + ': ' + x.slice(0, 60)); return; }
    if (!x || typeof x !== 'object') return;
    Object.keys(x).forEach(function (k) { if (k !== 'svg') walk(x[k], where + '.' + k); });
  }
  walk(STORY, 'S');
  ok(bad.length === 0, 'curly quotes in text: ' + bad.slice(0, 3).join(' | '));
  ok(!/[^\\]'[A-Za-z ]*\b(don|isn|won|can|it|you|he|she|that)'[a-z]/.test(SRC.replace(/'[a-z_:>=!|. 0-9*-]*'/g, '')), 'curly apostrophes in the source');
})();
// it also loads as a plain browser script
(function () {
  var win = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'keepers-story-beacon.js'), 'utf8'), { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.beacon && win.__KeepersStories.beacon.id === 'beacon', 'registers window.__KeepersStories.beacon');
})();

// ------------------------------------------------------------------ a world: A typing, Merryn pumped after every event
var HINTS_SEEN = {}, TIERS_SEEN = {}, BOT_FIRED = {};
function World(names) {
  this.s = new K.Session(STORY, t, { names: names || { A: 'Robin' } });
  this.fired = {}; this.botLog = []; this.botErrors = []; this.script = []; this.marks = {};
  ok(Bot.next(this.s.g, STORY, {}).length === 0, 'no bot moves before Merryn joins');
  var jb = Bot.join(STORY);
  ok(jb.type === 'join' && jb.name === 'Merryn' && jb.bot === true, 'join event');
  ok(this.s.ev(B, jb), 'Merryn joins');
  this.pump();
}
World.prototype.pump = function () {
  var w = this, s = this.s;
  for (var guard = 0; guard < 80; guard++) {
    var moves = Bot.next(s.g, STORY, w.fired, { onError: function (r, e) { w.botErrors.push(r.id + ': ' + e); } });
    if (!moves.length) return true;
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      ok(mv.delay > 0 && (i === 0 || mv.delay > moves[i - 1].delay), 'bot delays grow: ' + mv.id);
      if (!Bot.ok(s.g, STORY, mv, w.fired)) continue;     // the host re-checks just before pushing
      var good = s.ev(B, mv.ev);
      w.botLog.push(mv.id); BOT_FIRED[mv.id.replace(/^(give|send)_.*$/, '$1_back')] = 1;
      ok(good, 'bot move ' + mv.id + ' accepted: ' + s.last(B));
    }
  }
  ok(false, 'the bot settles down (no endless moves)');
  return false;
};
World.prototype.cmd = function (text, expectFail) { this.script.push(expectFail ? { cmd: text, fail: true } : text); var r = this.s.cmd(A, text, expectFail); this.pump(); return r; };
World.prototype.ev = function (body) { this.script.push(body); var r = this.s.ev(A, body); this.pump(); return r; };
World.prototype.solve = function (pid) { this.script.push({ type: 'solve', pid: pid }); this.s.solve(A, pid); this.pump(); };
World.prototype.go = function (room) { this.script.push({ type: 'go', to: room, text: 'go to ' + STORY.rooms[room].name }); this.s.go(A, room); this.pump(); };
World.prototype.mark = function (name) { this.marks[name] = this.script.length; };
World.prototype.st = function () { return this.s.g.state; };
World.prototype.saw = function (re, label) { ok(this.s.saw(A, re), label || 'A saw ' + re); };
World.prototype.cond = function (c) { return !!this.s.g.cond(A, c); };
World.prototype.hint = function () { var g = this.s.g, h = STORY.hints.filter(function (x) { return !x.if || g.cond(A, x.if); })[0]; return h && h.id; };
World.prototype.open = function () { return this.s.g.view(A).goals.filter(function (g) { return !g.done; }).map(function (g) { return g.id; }); };
// At a stage: the hint is about it, its goal is open in the Notes tab — and (tiers) every tier reads out in turn.
World.prototype.at = function (id, tiers) {
  var hid = this.hint();
  ok(hid === id, 'hint is about ' + id + ' (got ' + hid + ') — ' + this.s.last(A));
  HINTS_SEEN[hid] = 1;
  var gid = 'g_' + id.replace(/^h_/, '');
  if (id === 'end') ok(this.s.g.view(A).goals.some(function (x) { return x.id === 'g_end' && x.done; }), 'the last goal is done');
  else ok(this.open().indexOf(gid) >= 0, 'the goal ' + gid + ' is open (open: ' + this.open().join(',') + ')');
  if (!tiers) return;
  var h = STORY.hints.filter(function (x) { return x.id === id; })[0], g = this.s.g;
  for (var i = 0; i < h.tiers.length; i++) {
    this.ev({ type: 'hint' });
    var m = g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).pop();
    ok(m && m.tier === i + 1 && m.of === h.tiers.length && m.text === h.tiers[i], 'hint ' + id + ' tier ' + (i + 1) + ' reads out: ' + (m && m.text));
  }
  TIERS_SEEN[id] = 1;
};
World.prototype.botSaid = function (re) { return this.s.g.msgsFor(A).some(function (m) { return m.k === 'chat' && m.by === B && re.test(m.text); }); };
// A fresh world with the first n entries of another's script played again (the bot answers the same way).
function replay(w0, upTo) {
  var w = new World();
  w0.script.slice(0, upTo).forEach(function (x) {
    if (typeof x === 'string') w.cmd(x);
    else if (x.cmd) w.cmd(x.cmd, x.fail);
    else if (x.type === 'solve') w.solve(x.pid);
    else if (x.type === 'go') w.go(x.to);
    else w.ev(x);
  });
  return w;
}

// ------------------------------------------------------------------ 1. the night, in order
var w = new World();
var s = w.s, g = s.g;
w.saw(/nobody came down to meet the boat/i, 'the opening');
w.saw(/\*read telegram\*/, 'the opening says what to type');
ok(s.saw(B, /You’re Merryn/), 'B is told who she is');
ok(g.state.pf.B.bot === 1, 'B is marked as the bot');

// chapter 0 — the relief
w.at('h_kitchen', true);
w.cmd('read telegram');
w.saw(/RELIEF KEEPER Robin TO JOIN/, 'the telegram names the relief keeper');
w.cmd('up', true);
w.saw(/the sea is welcome to it/, 'no exit: an answer in voice');
w.cmd('take crane');
w.saw(/Your box was heavy enough/, 'taking the crane');
w.cmd('north');
ok(w.botSaid(/kitchen door, on your left/), 'Merryn calls from the kitchen');
w.cmd('east');
w.cmd('x stanchions');
w.cmd('x thrift');
w.cmd('take pipe'); w.cmd('x pipe');
ok(s.clue('amos_pipe'), 'Amos’s pipe at the gully head');
ok(w.botSaid(/never puts that pipe down/), 'Merryn on the pipe');
w.cmd('take button'); w.cmd('x button');
w.cmd('take tag'); w.cmd('x tag');
w.saw(/Leach’s petrel/, 'the specimen tag');
w.cmd('down', true);
w.saw(/Not without the ladder/, 'the gully: no ladder');
w.cmd('listen'); w.cmd('smell');
w.cmd('west'); w.cmd('west');
ok(s.flag('met_merryn'), 'met Merryn');
ok(w.botSaid(/Merryn, assistant keeper/), 'Merryn says hello');
ok(s.clue('hallam_boat') && w.botSaid(/gone across on an early boat/), 'Merryn tells the early-boat story (a clue, from her chat)');
ok(g.state.p.A.peek === 'logbook', 'Merryn holds the log up');
w.at('h_log', true);
w.cmd('read log');
ok(s.clue('torn_log'), 'the torn log');
w.cmd('give log to merryn', true);
w.cmd('pet cat');
w.saw(/purrs like the fog engine/, 'the cat');
w.cmd('"Hello, Merryn.');
ok(w.botSaid(/beats listening to the wind/), 'Merryn answers a chat');
w.ev({ type: 'ping', what: 'emote:wave' });
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'ping' && m.what === undefined ? false : m.k === 'ping'; }) || w.botLog.indexOf('wave_back') >= 0, 'Merryn waves back');
w.cmd('east');
w.at('h_hallam0', true);
w.cmd('north'); w.cmd('up'); w.cmd('up');
w.cmd('talk to hallam');
w.cmd('ask hallam about amos');
ok(s.clue('hallam_sea'), 'Hallam: the sea had him');
ok(w.botSaid(/can’t keep his own story straight/), 'Merryn: two stories');
w.cmd('x visitors book');
ok(s.flag('visits'), 'the visitors’ book');
w.cmd('bye');
w.at('h_lantern', true);
w.cmd('up');
ok(g.state.ch === 1, 'chapter 1 — ' + s.last(A));
w.mark('ch1');

// chapter 1 — first watch
w.at('h_aerial', true);
ok(s.has(A, 'pliers'), 'Merryn sent the pliers');
ok(s.room(B) === 'wireless', 'Merryn went to the wireless room');
w.cmd('out');
w.cmd('talk to rook');
w.cmd('ask rook about birds');
w.cmd('mend aerial');
ok(s.flag('radio_on'), 'the aerial mended (her half: the set) — ' + s.last(A));
w.mark('radio');
w.at('h_chest', true);
w.cmd('in'); w.cmd('down'); w.cmd('down');
w.cmd('open chest');
ok(w.botSaid(/one number for everything/), 'Merryn on the chest');
w.go('wireless');
w.cmd('talk to dilys');
w.cmd('ask dilys about the sea chest');
ok(s.flag('chest_code') && g.state.notes && true, 'Dilys gives the code');
w.go('bunkroom');
w.mark('chest');
w.solve('chest');
w.cmd('take pocketbook'); w.cmd('take photograph');
w.cmd('read pocketbook');
w.saw(/not one word of it you can read/, 'the pocketbook is shorthand');
w.at('h_notes', true);
w.mark('notebook');
w.cmd('send pocketbook');
ok(s.clue('amos_notes'), 'Merryn reads the shorthand');
ok(s.has(A, 'amos_notebook'), 'and sends the pocketbook back');
w.cmd('read pocketbook');
w.saw(/The Board is H/, 'the pocketbook, read');
ok(s.clue('beck_noboat'), 'Merryn asks Beck about the boats');
ok(w.botSaid(/no early boat/), 'and says so');
w.at('h_meet1', true);
w.go('boathouse');
w.cmd('ask jory about the launch');
ok(g.state.ch === 2, 'chapter 2 — ' + s.last(A));
w.mark('ch2');

// chapter 2 — the gale
w.at('h_fog', true);
w.go('engine');
w.cmd('hold lever');
w.saw(/Leave the lever to Merryn|raps your knuckles/, 'the lever is hers');
w.cmd('turn handle');
ok(s.flag('fog_on'), 'the fog signal (her half: the lever)');
w.at('h_dark', true);
w.go('stair');
w.cmd('take line');
w.cmd('up'); w.cmd('up'); w.cmd('up');
ok(s.flag('dark2'), 'the light stops');
ok(w.botSaid(/The light’s stopped/), 'Merryn sees it from the kitchen');
w.at('h_light', true);
w.cmd('down');
ok(s.flag('light_again') && s.saw(A, /Jammed/), 'Hallam at the brake: “Jammed”');
w.cmd('x clockwork');
ok(s.clue('brake_marks'), 'the brake was shoved home');
w.at('h_rook2', true);
w.cmd('up'); w.cmd('out');
w.cmd('ask rook about the dark');
ok(s.has(A, 'flash_notes'), 'Miss Rook’s page');
w.mark('flash');
w.at('h_flash', true);
w.cmd('read flash notes');
ok(g.state.p.A.peek === 'morse_card', 'Merryn holds up the Morse card');
ok(g.puzzleSpec(A, 'flashes').showKey === true, 'with the card up, the key shows');
w.solve('flashes');
ok(s.clue('flashes'), 'CAVE CLEAR');
w.at('h_jory', true);
w.mark('jory');
w.go('kitchen');
ok(g.state.p.B.watching === 'jory', 'Merryn watches Jory');
w.cmd('ask jory about his evening');
ok(s.flag('caught:jory_gully') && s.clue('lie_jory_gully'), 'Merryn caught Jory’s lie');
ok(!s.saw(A, /smear of the red weed/) && s.saw(B, /smear of the red weed/), 'the tell went to the watcher');
ok(w.botSaid(/red weed/), 'Merryn says what she saw');
w.cmd('ask jory about his evening');
ok(s.clue('jory_cases'), 'Jory owns up');
ok(g.state.ch === 3, 'chapter 3 — ' + s.last(A));
w.mark('ch3');

// chapter 3 — the torn page
w.at('h_hallam', true);
ok(s.room(B) === 'kitchen', 'Merryn stays in the kitchen while there are questions');
w.cmd('watch hallam');
ok(s.flag('caught:hallam_morning') && s.clue('lie_hallam_morning'), 'A caught Hallam’s lie, Merryn asking');
ok(s.saw(A, /rope-burned|raw across the middle/), 'the tell: his hands');
ok(s.clue('hallam_walk'), 'Merryn pressed him: a turn round the rock');
w.cmd('x oilskin');
ok(s.clue('oilskin'), 'the long oilskin');
w.saw(/the twin of the button in your pocket/, 'the button matches');
w.cmd('show button to hallam');
w.at('h_scraps', true);
w.go('watchroom');
w.cmd('wind clockwork');
ok(s.flag('scraps_out'), 'Merryn reached into the weight pit (A holding the weight)');
ok(s.has(A, 'page_scraps'), 'and sent the scraps');
w.at('h_page', true);
w.cmd('read scraps');
w.solve('page');
ok(s.has(A, 'torn_page') && s.clue('page_text'), 'the torn page, pieced together');
w.at('h_rook', true);
w.go('bunkroom');
w.mark('rook');
w.cmd('show tag to rook');
ok(s.clue('lie_rook_morning') && s.clue('rook_saw'), 'Miss Rook was at the gully head');
ok(g.state.ch === 4, 'chapter 4 — ' + s.last(A));
w.mark('ch4');

// chapter 4 — low water
ok(s.clue('tides'), 'Merryn read out the tides');
w.at('h_ladder', true);
w.go('boathouse');
w.cmd('search nets');
ok(s.has(A, 'rope_ladder') && s.clue('ladder_found'), 'the ladder, under the nets');
w.at('h_rig', true);
w.go('ledges');
w.cmd('hang ladder');
ok(s.flag('ladder_rigged'), 'the ladder hung');
w.at('h_cave', true);
w.cmd('down', true);
w.saw(/You’ll want a lamp/, 'a lamp first');
w.go('stair');
w.cmd('take lamp');
w.go('ledges');
w.cmd('down');
ok(s.flag('amos_seen') && s.room(A) === 'cave', 'Amos, alive');
w.at('h_sling', true);
w.cmd('talk to amos', true);
w.saw(/tie line to Amos/, 'Amos can’t talk yet: what to do');
w.cmd('send lamp', true);
w.saw(/doesn’t go down holes/, 'no message line in the cave');
w.cmd('tie line to amos');
ok(s.flag('amos_slung'), 'Amos in the safety belt');
w.at('h_winch', true);
w.cmd('up');
ok(s.has(A, 'flask'), 'Merryn sent the tea');
w.cmd('use crab');
ok(s.flag('amos_safe') && s.room(A) === 'kitchen' && s.room(B) === 'kitchen', 'Amos hauled up, and everyone in the kitchen');
w.at('h_morning', true);
w.cmd('give flask to amos');
w.cmd('give pipe to amos');
ok(s.flag('amos_tea') && s.flag('pipe_back'), 'tea and a pipe for Amos');
w.cmd('ask amos about yesterday morning');
ok(s.clue('amos_found'), 'Amos’s story');
w.cmd('use slate');
ok(g.state.p.A && s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'morning'; }), 'the slate opens the order puzzle');
w.solve('morning');
ok(s.flag('finale'), 'the finale');
w.mark('finale');

// the accusation and the choice
w.at('h_accuse', true);
ok(w.ev({ type: 'accuse', who: 'hallam', how: 'ladder', why: 'signal' }), 'A accuses');
ok(g.state.accuse.B && g.state.accuse.B.who === 'hallam', 'Merryn accuses after the player');
ok(w.botSaid(/I say the same/), 'with her reasons, in the chat');
ok(s.flag('confessed') && s.saw(A, /Forty pounds a dark night/), 'the confession');
w.saw(/All of it/, 'the verdict: right');
w.mark('confessed');
w.at('h_choose', true);
ok(w.ev({ type: 'choose', choice: 'log' }), 'A chooses');
ok(g.state.ended && g.state.choice.B === 'log', 'Merryn chooses the same, and the night is over');
w.saw(/signed Robin, Relief Keeper/, 'the log epilogue');
w.saw(/too much sugar and all/, 'the tea epilogue');
w.saw(/improved by the rain/, 'the pipe epilogue');
w.saw(/round — and round — and round/, 'the last line');
ok(g.state.ch === 5, 'the epilogue chapter');
w.at('end');
ok(w.botErrors.length === 0, 'no bot errors: ' + w.botErrors.join(' | '));
// playful verbs: every one gets an answer in voice, and none is refused
(function () {
  var w2 = replay(w, w.marks.ch1);
  ['shout', 'sing', 'whistle', 'jump', 'dance', 'swim', 'sleep', 'eat', 'drink', 'kick', 'hit lens', 'hug', 'kiss', 'laugh', 'cry', 'think', 'smile', 'nod', 'sit',
    'wave', 'knock', 'climb', 'pray', 'clap', 'touch lens', 'feel', 'ring', 'wait', 'listen', 'smell'].forEach(function (c) {
    var n = w2.s.g.log.length;
    ok(w2.cmd(c), 'playful: ' + c);
    var out = w2.s.g.log.slice(n).filter(function (m) { return m.to === A && m.k !== 'fx' && m.k !== 'cmd'; });
    ok(out.length > 0 && !/I don’t know|You can’t do that/.test(out[0].text), 'playful reply for "' + c + '": ' + (out[0] && out[0].text));
  });
})();

// ------------------------------------------------------------------ 2. other routes
// the chest: two tries, and Merryn asks Dilys herself
(function () {
  var w2 = replay(w, w.marks.radio);
  w2.go('bunkroom');
  w2.cmd('open chest'); w2.cmd('open chest');
  ok(w2.s.flag('chest_code') && w2.s.g.state.flags['asked:dilys:chest'], 'chest: Merryn asks Dilys after two tries');
  ok(w2.botSaid(/Oh-four, oh-six/), 'chest: and says the number');
  w2.cmd('turn chest to 0406');
  ok(w2.s.g.state.solved.chest, 'chest: the wheels turned by hand also open it');
})();
// the pocketbook held up in person
(function () {
  var w2 = replay(w, w.marks.notebook);
  w2.go('wireless');
  w2.cmd('show pocketbook to merryn');
  ok(w2.s.clue('amos_notes') && w2.s.has(A, 'amos_notebook'), 'pocketbook: Merryn reads it held up');
})();
// the flashes: sent to Merryn, who reads them and sends the page back
(function () {
  var w2 = replay(w, w.marks.flash);
  w2.cmd('send flash notes');
  ok(w2.s.g.state.solved.flashes && w2.s.g.state.solved.flashes.by === B, 'flashes: Merryn decodes them');
  ok(w2.s.has(A, 'flash_notes') && w2.s.clue('flashes'), 'flashes: and sends the page back');
  ok(w2.s.g.state.p.A.peek !== 'morse_card' && w2.s.g.puzzleSpec(A, 'flashes').showKey === false, 'flashes: without the card in sight, no key');
})();
// Jory: Miss Rook saw him first, and he owns up without a lie
(function () {
  var w2 = replay(w, w.marks.jory);
  w2.cmd('ask rook about anyone at the gully head');
  ok(w2.s.clue('rook_jory'), 'Jory: Miss Rook saw a lamp at 7.20');
  ok(w2.botSaid(/Jory to the life/), 'Jory: Merryn knows the description');
  w2.go('kitchen');
  w2.cmd('ask jory about his evening');
  ok(w2.s.clue('jory_cases') && !w2.s.flag('caught:jory_gully'), 'Jory: owns up when told what Miss Rook saw');
  ok(w2.s.g.state.ch === 3, 'Jory: chapter 3 either way');
})();
// Jory asked before Merryn has settled to watch him: the lie passes, and she says so
(function () {
  var w2 = replay(w, w.marks.jory);
  w2.s.go(A, 'kitchen');                                // a quick player: no time for Merryn to move
  w2.s.cmd(A, 'ask jory about his evening');
  ok(w2.s.flag('jory_lied') && !w2.s.flag('caught:jory_gully'), 'Jory unwatched: the lie passes');
  w2.pump();
  ok(w2.botSaid(/Did you believe that/), 'Jory unwatched: Merryn says ask again');
  ok(w2.s.g.state.p.B.watching === 'jory', 'Jory unwatched: and she watches him');
  w2.cmd('ask jory about his evening');
  ok(w2.s.flag('caught:jory_gully') && w2.botSaid(/red weed/), 'Jory watched: caught');
})();
// Hallam: the page first, and he admits the walk without a lie
(function () {
  var w2 = replay(w, w.marks.ch3);
  w2.go('watchroom');
  w2.cmd('wind clockwork');
  w2.cmd('read scraps'); w2.solve('page');
  w2.go('kitchen');
  w2.cmd('ask hallam about yesterday morning');
  ok(w2.s.clue('hallam_walk') && !w2.s.flag('caught:hallam_morning'), 'Hallam: the page loosens his tongue');
  w2.go('bunkroom');
  w2.cmd('ask rook about yesterday morning');
  ok(w2.s.clue('rook_saw') && !w2.s.clue('lie_rook_morning'), 'Miss Rook: the page loosens hers');
  ok(w2.s.g.state.ch === 4, 'chapter 4 either way');
})();
// Hallam unwatched: the lie passes; then watched, it’s caught
(function () {
  var w2 = replay(w, w.marks.ch3);
  w2.cmd('ask hallam about yesterday morning');
  ok(w2.s.flag('hallam_lied') && !w2.s.flag('caught:hallam_morning'), 'Hallam unwatched: the lie passes');
  ok(w2.botSaid(/watch Hallam\* while he says it/), 'Merryn says to watch him');
  w2.cmd('watch hallam');
  ok(w2.s.flag('caught:hallam_morning') && w2.s.clue('hallam_walk'), 'Hallam watched: caught, and pressed');
})();
// Miss Rook asked before the page: she lies, and her own tag gives her away
(function () {
  var w2 = replay(w, w.marks.ch3);
  w2.go('bunkroom');
  w2.cmd('ask rook about yesterday morning');
  ok(w2.s.flag('rook_lied') && !w2.s.clue('rook_saw'), 'Miss Rook, before the page: in her camp bed till nine');
  w2.cmd('show tag to rook');
  ok(w2.s.clue('lie_rook_morning') && w2.s.clue('rook_saw'), 'Miss Rook: the tag gives her away');
})();
// a wrong accusation
(function () {
  var w2 = replay(w, w.marks.finale);
  ok(w2.ev({ type: 'accuse', who: 'jory', how: 'boat', why: 'cache' }), 'wrong: A accuses Jory');
  ok(w2.s.g.state.accuse.B.who === 'hallam', 'wrong: Merryn still names Hallam');
  ok(w2.botSaid(/Not Jory — look at his hands/), 'wrong: and says why, in the chat');
  ok(w2.s.saw(A, /No — not Jory/) && w2.s.saw(A, /Forty pounds a dark night/), 'wrong: the verdict, then the confession');
  ok(w2.s.flag('confessed'), 'wrong: the story goes on to the choice');
  var w3 = replay(w, w.marks.finale);
  w3.ev({ type: 'accuse', who: 'hallam', how: 'steps', why: 'grudge' });
  ok(w3.s.saw(A, /The right man\. Merryn has the rest/), 'half right: the right man');
  var w4 = replay(w, w.marks.finale);
  w4.ev({ type: 'accuse', who: 'rook', how: 'lure', why: 'birds' });
  ok(w4.s.saw(A, /petrel in her pocket/) && w4.botSaid(/Not Miss Rook/), 'wrong: Miss Rook');
})();
// every ending
(function () {
  var texts = {};
  STORY.choices.options.forEach(function (o) {
    var w2 = replay(w, w.marks.confessed);
    ok(w2.ev({ type: 'choose', choice: o.id }), 'ending ' + o.id + ': A chooses');
    ok(w2.s.g.state.ended && w2.s.g.state.choice.B === o.id && w2.s.flag('chose:' + o.id), 'ending ' + o.id + ': Merryn agrees, the end');
    var ep = w2.s.g.msgsFor(A).filter(function (m) { return m.k === 'narr'; }).map(function (m) { return m.text; });
    texts[o.id] = ep.slice(-3)[0];
    ok(w2.botSaid(/./) && w2.botLog.indexOf('choose_chat') >= 0, 'ending ' + o.id + ': Merryn says something');
    w2.at('end');
  });
  ok(texts.lifeboat !== texts.log && texts.log !== texts.jory && texts.lifeboat !== texts.jory, 'three distinct epilogues');
  ok(/constables/.test(texts.lifeboat) && /signed Robin/.test(texts.log) && /excise office/.test(texts.jory), 'each epilogue is its own');
})();

// ------------------------------------------------------------------ 3. a scrambled night
var x = new World({ A: 'Sol' });
(function () {
  var sx = x.s, gx = sx.g;
  // chapter 0: up the tower first, Merryn last
  x.cmd('n'); x.cmd('n'); x.cmd('u'); x.cmd('u');
  x.cmd('ask hallam about tregar');
  x.cmd('u');
  ok(gx.state.ch === 0, 'scrambled: no chapter 1 before meeting Merryn');
  x.at('h_kitchen');
  x.go('kitchen');
  x.at('h_log');
  x.cmd('x log');
  ok(gx.state.ch === 1, 'scrambled: chapter 1 — ' + sx.last(A));
  // chapter 1: people first, the chest by number, the pocketbook by hand, the aerial last
  x.go('boathouse'); x.cmd('talk to jory');
  x.go('bunkroom');
  x.cmd('set chest to 0406');
  ok(gx.state.solved.chest, 'scrambled: the chest, from a number the player knows');
  x.cmd('take pocketbook');
  x.go('wireless');
  ok(sx.has(A, 'pliers'), 'scrambled: Merryn hands over the pliers in person');
  x.cmd('give pocketbook to merryn');
  ok(sx.clue('amos_notes') && sx.has(A, 'amos_notebook'), 'scrambled: she reads the pocketbook, hands it back');
  x.at('h_aerial');
  x.go('gallery');
  x.cmd('talk to rook');
  x.cmd('fix aerial');
  ok(gx.state.ch === 2, 'scrambled: chapter 2 — ' + sx.last(A));
  // chapter 2: Miss Rook first, then the fog, Jory, and the dark from the stair
  x.cmd('ask rook about the gully head');
  x.cmd('ask rook about the dark');
  ok(!sx.has(A, 'flash_notes'), 'scrambled: nothing to tell about the dark yet');
  x.go('engine');
  x.cmd('start engine');
  ok(sx.flag('fog_on'), 'scrambled: the fog signal');
  x.go('kitchen');
  x.cmd('ask jory about his evening');
  ok(sx.clue('jory_cases') && !sx.flag('caught:jory_gully'), 'scrambled: Jory owns up');
  x.go('stair'); x.cmd('take safety line');
  x.go('lantern');
  ok(sx.flag('dark2'), 'scrambled: the dark');
  x.go('kitchen');
  ok(sx.flag('light_again') && sx.saw(A, /Freed it now/), 'scrambled: the light again, heard from below');
  x.go('gallery');
  x.cmd('ask rook about the dark');
  x.cmd('send flash notes');
  ok(gx.state.solved.flashes && sx.has(A, 'flash_notes'), 'scrambled: Merryn reads the flashes');
  ok(gx.state.ch === 3, 'scrambled: chapter 3 — ' + sx.last(A));
  // chapter 3: the page, Miss Rook, then Hallam
  x.go('watchroom');
  x.cmd('turn clockwork');
  ok(sx.has(A, 'page_scraps'), 'scrambled: the scraps');
  x.cmd('read scraps'); x.solve('page');
  x.go('bunkroom');
  x.cmd('ask rook about yesterday morning');
  ok(sx.clue('rook_saw'), 'scrambled: Miss Rook tells it');
  x.go('kitchen');
  x.cmd('ask hallam about the morning');
  ok(gx.state.ch === 4, 'scrambled: chapter 4 — ' + sx.last(A));
  // chapter 4: the lamp before the ladder, then the cave
  x.go('stair'); x.cmd('take lamp');
  x.go('ledges');
  x.cmd('d', true);
  x.at('h_ladder');
  x.go('boathouse'); x.cmd('pull nets');
  x.go('ledges'); x.cmd('rig ladder');
  x.cmd('d');
  x.cmd('lift amos');
  ok(sx.flag('amos_slung'), 'scrambled: Amos slung');
  x.cmd('u'); x.cmd('work crab');
  ok(sx.flag('amos_safe'), 'scrambled: Amos safe');
  x.cmd('read slate');
  x.solve('morning');
  ok(sx.flag('finale'), 'scrambled: the finale');
  x.ev({ type: 'accuse', who: 'hallam', how: 'ladder', why: 'signal' });
  x.ev({ type: 'choose', choice: 'jory' });
  ok(gx.state.ended && sx.saw(A, /excise office/), 'scrambled: the end');
  ok(x.botErrors.length === 0, 'scrambled: no bot errors: ' + x.botErrors.join(' | '));
})();

// ------------------------------------------------------------------ 4. coverage
STORY.hints.forEach(function (h) { ok(HINTS_SEEN[h.id], 'hint reached: ' + h.id); if (h.id !== 'end') ok(TIERS_SEEN[h.id], 'every tier read: ' + h.id); });
STORY.bot.rules.forEach(function (r) {
  var key = r.id.replace(/^(give|send)_.*$/, '$1_back');
  if (/^(give|send)_/.test(r.id) || /^pliers_give$|^flask_give$|^show_morse2$/.test(r.id)) return;
  ok(BOT_FIRED[key], 'bot rule played somewhere: ' + r.id);
});
(function () {
  var ids = {};
  STORY.bot.rules.forEach(function (r) {
    ok(!ids[r.id], 'bot rule id unique: ' + r.id); ids[r.id] = 1;
    var k = ['cmd', 'chat', 'ping', 'ev'].filter(function (q) { return r[q] != null; });
    ok(k.length === 1, 'bot rule ' + r.id + ' does one thing');
    var said = r.chat || (r.ev && r.ev.type === 'chat' && r.ev.text);
    if (said) ok(said.split(/[.!?…](\s|$)/).filter(function (q) { return /\w/.test(q); }).length <= 2, 'Merryn keeps it short: ' + r.id);
  });
})();

// ------------------------------------------------------------------ 5. replay determinism (and --dump)
var events = s.all();
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY, { names: { A: 'Robin' } });
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events in reverse order gives the same state');
var g3 = new E.Game(STORY, { names: { A: 'Robin' } });
g3.add(events.filter(function (e) { return e.by === A; }));
g3.add(events.filter(function (e) { return e.by === B; }));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'A’s lane then B’s lane merges to the same state');
var ex = x.s.all(), g4 = new E.Game(STORY, { names: { A: 'Sol' } });
g4.add(ex.slice().reverse());
ok(JSON.stringify(g4.state) === JSON.stringify(x.s.g.state), 'the scrambled night replays the same, too');
var w5 = replay(w, w.script.length);
ok(JSON.stringify(w5.s.g.state) === JSON.stringify(s.g.state), 'the same commands, the same bot, the same night');

// ------------------------------------------------------------------ 6. art
(function () {
  ok(Art.sets().indexOf('beacon') >= 0, 'the beacon art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'beacon'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'beacon', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  Object.keys(STORY.items).forEach(function (id) {
    var key = STORY.items[id].art || 'box';
    ok(Art.hasItem(key, 'beacon'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'beacon' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  Object.keys(STORY.clues).forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'beacon'), 'clue icon ' + c + ' (' + ic + ')'); });
  ok(Art.hasItem('fennicklight', 'beacon'), 'the library card art');
  Art.setKeys('beacon').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'beacon' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !/NaN|undefined/.test(svg), 'item ' + k + ' follows the conventions');
    ok(Art.items.indexOf(k) < 0, 'item art id ' + k + ' doesn’t shadow the shared art');
  });
  Art.setKeys('beacon').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait id ' + k + ' doesn’t shadow the shared art'); });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'beacon'), 'end portrait exists');
  // and no other story set uses the same ids (load every story's art that loads cleanly)
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-art-.*\.js$/.test(f) && !/\.test\.js$/.test(f); }).forEach(function (f) {
    try { require('./' + f); } catch (e) { /* another story's art, still being written */ }
  });
  Art.sets().filter(function (q) { return q !== 'beacon' && q !== 'knell'; }).forEach(function (set) {
    var o = Art.setKeys(set) || { portraits: [], items: [] };
    Art.setKeys('beacon').portraits.forEach(function (k) { ok(o.portraits.indexOf(k) < 0, 'portrait id ' + k + ' unique (also in ' + set + ')'); });
    Art.setKeys('beacon').items.forEach(function (k) { ok(o.items.indexOf(k) < 0, 'item art id ' + k + ' unique (also in ' + set + ')'); });
  });
})();

t.done('beacon story');
