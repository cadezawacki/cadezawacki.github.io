/* Tests for "Practice Night" (keepers-story-practice.js) and its practice partner, the bot
 * (keepers-bot.js). Run: node keepers-story-practice.test.js [-v] [--dump file]
 * Lint and shape; then the whole tutorial played as A, with the bot playing B through
 * __KeepersBot.next after every event (delays ignored), checking at every step that the
 * taught command works, that the hint and the Notes-tab goal point at the step, and that odd
 * inputs get helpful replies; other routes (in person, a wrong accusation, early meetings);
 * the bot API on its own; replay determinism; the art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-practice.js');
var Bot = require('./keepers-bot.js');
require('./keepers-art-practice.js');
var Art = require('./keepers-art.js');
var AUDIO = require('./keepers-audio.js')._defs;
var MP = require('./keepers-mini.js')._pure;

var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';
var STEPS = STORY.steps;

// ------------------------------------------------------------------ 0. lint, shape, wording rules
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
// the bot's conditions use the same vocabulary: lint them as if they were goals
var botConds = STORY.bot.rules.filter(function (r) { return typeof r.if === 'string'; }).map(function (r) { return { id: 'bot:' + r.id, if: r.if }; });
var errs2 = E.lint(Object.assign({}, STORY, { goals: botConds }));
ok(errs2.length === 0, 'bot conditions lint: ' + errs2.join(' | '));

ok(STORY.id === 'practice' && STORY.practice === true && STORY.title && STORY.blurb, 'id, title, blurb');
ok(STORY.chapters.length === 6, 'six chapters');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub != null && c.time, 'chapter ' + i + ' has title/sub/time');
  ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music is a theme: ' + c.music);
  ok(i === 0 || i === 5 || !!c.intro, 'chapter ' + i + ' has an intro');
  ok(STORY.goals.some(function (g) { return typeof g.if === 'string' && (g.if.indexOf('ch=' + i) >= 0 || g.if.indexOf('ch>=' + i) >= 0); }), 'chapter ' + i + ' has goals');
});
Object.keys(STORY.rooms).forEach(function (rid) {
  var r = STORY.rooms[rid];
  ok(!!AUDIO.AMB[r.amb], rid + ': ambience is known: ' + r.amb);
  ok(r.pos && r.area === 'office', rid + ': on the map');
  ok(r.noexit && r.listen && r.smell, rid + ': has noexit, listen and smell');
});
['partnerWords', 'partnerRole', 'accuseWait', 'accuseNote', 'chooseDisagree', 'chooseWould', 'choseThey', 'choseMe', 'chooseNeeds', 'chooseNote',
  'sendHint', 'sendZone', 'loading', 'finding', 'inviteKicker', 'inviteBody', 'offline', 'offlineBanner', 'offlineDot', 'partnerAway', 'stay',
  'endButton', 'told', 'endPortrait', 'nameA', 'nameB'].forEach(function (k) { ok(STORY.ui[k] != null, 'ui.' + k); });
ok(/\{them\}/.test(STORY.ui.offlineBanner), 'offlineBanner names {them}');
['lost', 'found', 'alone'].forEach(function (k) { ok(!!STORY.hush[k], 'hush.' + k); });
['sendText', 'recvText', 'watchText', 'waitText', 'help'].forEach(function (k) { ok(!!STORY[k], k); });
ok(STORY.accuse.answer.who === 'gus' && STORY.accuse.suspects.length === 3, 'accusation');
ok(STORY.choices.options.length === 3, 'three choices');
// every kind of clue card, one lie, a person card for every suspect
var kinds = {};
Object.keys(STORY.clues).forEach(function (c) { kinds[STORY.clues[c].kind] = (kinds[STORY.clues[c].kind] || 0) + 1; });
['person', 'time', 'thing', 'word', 'lie'].forEach(function (k) { ok(kinds[k] > 0, 'a clue of kind ' + k); });
ok(kinds.lie === 1, 'one lie');
STORY.accuse.suspects.forEach(function (id) { ok(STORY.npcs[id].suspect && STORY.clues['person:' + id], 'person card: ' + id); });
// the puzzle's answer is the code on the rota
(function () {
  var sp = STORY.puzzles.cupboard.spec;
  ok(sp.kind === 'dials' && sp.answer.join('-') === '3-1-4' && sp.answer.every(function (a, i) { return sp.wheels[i].indexOf(a) >= 0; }), 'dials: answer on the wheels');
  ok(/new code 3-1-4/.test(STORY.items.rota.desc.say), 'the rota gives the code');
})();
// steps: each has a trigger, a goal and a hint; the narration says what to try next
STEPS.forEach(function (id) {
  var tr = STORY.triggers.filter(function (x) { return x.id === 'step_' + id; })[0];
  ok(!!tr, 'step trigger: ' + id);
  ok(STORY.goals.some(function (g) { return g.id === 'g_' + id; }), 'step goal: ' + id);
  var h = STORY.hints.filter(function (x) { return x.id === id; })[0];
  ok(h && h.tiers.length >= 2, 'step hints (two tiers): ' + id);
  if (!tr || typeof tr.then === 'function') return;
  var text = ((tr.all && tr.all.A) || '') + ((tr.then && tr.then.all && tr.then.all.A) || '');
  if (['talk', 'accuse', 'choose'].indexOf(id) < 0) ok(/\*[^*]+\*/.test(text), 'step ' + id + ' says what to do next');
});
ok(STORY.goals.every(function (g) { return /\S/.test(g.text); }), 'goals have text');

// names, spelling and tone rules, on the source text of the story, its art and the bot
var SRC = ['keepers-story-practice.js', 'keepers-art-practice.js', 'keepers-bot.js'].map(function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }).join('\n');
var SRC_LC = SRC.toLowerCase();
('beatrix ansel ida margit odile wren jonas bram maud pell clementine otto hester silas nell fitz lark tamsin konrad ines feliks dorota emil ' +
  'sasha rosa teodor mila kasia pavel viktor ilse arvid anton linnea casimir moritz greta ruth lotte hugo').split(' ').forEach(function (n) {
  ok(!new RegExp('\\b' + n + '\\b').test(SRC_LC), 'name not used elsewhere: ' + n);
});
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery',
  'mould', 'harbour', 'lorry', 'labelled', 'cancelled', 'programme', 'whilst', 'cosy', 'mum ']
  .forEach(function (w) { ok(SRC_LC.indexOf(w) < 0, 'American spelling: no "' + w + '"'); });
ok(!/\b(blood|dead|corpse|murder|kill)/.test(SRC_LC), 'no gore');

// ------------------------------------------------------------------ the session, with Sam
var s = new K.Session(STORY, t, { names: { A: 'Robin' } });
var fired = {}, botLog = [], botErrors = [], SCRIPT = [], MARK = {};
function pumpOn(w, f, log, errsOut) {
  for (var guard = 0; guard < 60; guard++) {
    var moves = Bot.next(w.g, STORY, f, { onError: function (r, e) { errsOut.push(r.id + ': ' + e); } });
    if (!moves.length) return true;
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      ok(mv.delay > 0 && (i === 0 || mv.delay > moves[i - 1].delay), 'bot delays grow: ' + mv.id);
      ok(f[mv.id] === 'p', 'a scheduled move is pending: ' + mv.id);
      if (!Bot.ok(w.g, STORY, mv, f)) continue;     // the host re-checks just before pushing
      ok(f[mv.id] === 1, 'a pushed move is marked done: ' + mv.id);
      var good = w.ev(B, mv.ev);
      log.push(mv.id);
      ok(good, 'bot move ' + mv.id + ' accepted: ' + w.last(B));
    }
  }
  ok(false, 'the bot settles down (no endless moves)');
  return false;
}
function pump() { return pumpOn(s, fired, botLog, botErrors); }
// A types a command (expectFail: it may be refused), then Sam takes his turn.
function cmd(text, expectFail) { SCRIPT.push(text); var r = s.cmd(A, text, expectFail); pump(); return r; }
function ev(body) { SCRIPT.push(body); var r = s.ev(A, body); pump(); return r; }
function mark(name) { MARK[name] = SCRIPT.length; }
function step(id) { return !!s.g.state.flags['t_' + id]; }
// the current hint (without asking for it) and the open goals
function hintId(w) { w = w || s; var h = STORY.hints.filter(function (x) { return !x.if || w.g.cond(A, x.if); })[0]; return h && h.id; }
function openGoals() { return s.g.view(A).goals.filter(function (g) { return !g.done && g.id !== 'g_board'; }).map(function (g) { return g.id; }); }
// At a step: the hint and the one open goal are about it.
function at(id) {
  ok(hintId() === id, 'hint is about step ' + id + ' (got ' + hintId() + ')');
  var og = openGoals();
  ok(og.length === 1 && og[0] === 'g_' + id, 'the open goal is ' + id + ' (got ' + og.join(',') + ')');
}
function done(id) { ok(step(id), 'step done: ' + id + ' — ' + s.last(A)); }
function saw(re, label) { ok(s.saw(A, re), label || 'A saw ' + re); }
function lastA(n) { return s.g.msgsFor(A).slice(-(n || 6)).map(function (m) { return m.text; }).join(' | '); }
function chips() { return s.g.chips(A); }
function chip(label) { return chips().some(function (c) { return c.label === label; }); }

saw(/You play by tapping/, 'the opening says how to play');
saw(/\*examine umbrella\*/, 'and what to begin with');
ok(s.g.parse(A, 'examine umbrella').ev, 'examine umbrella parses');
// the first lessons are for the finger: every one of them names a thing to tap, in its goal or its hints
STEPS.slice(0, 5).forEach(function (id) {
  var g = STORY.goals.filter(function (x) { return x.id === 'g_' + id; })[0], h = STORY.hints.filter(function (x) { return x.id === id; })[0];
  ok(/\b[Tt]ap\b/.test(g.text + ' ' + h.tiers.join(' ')), 'step ' + id + ' says what to tap');
});

// The host sends Sam's join at the start.
ok(Bot.next(s.g, STORY, {}).length === 0, 'no bot moves before Sam joins');
var jb = Bot.join(STORY);
ok(jb.type === 'join' && jb.name === 'Sam', 'join event');
ok(s.ev(B, jb), 'Sam joins');
ok(s.g.state.p.B.name === 'Sam' && s.g.state.p.A.name === 'Robin', 'names');
pump();

// ------------------------------------------------------------------ 1. eyes and hands
at('examine');
(function () {
  var p = s.g.parse(A, 'frobnicate');
  ok(!p.ev && /don’t know/.test(p.error || ''), 'nonsense gets a friendly parse error');
})();
cmd('up');
saw(/no way out in that direction/, 'no exit: a friendly reply that says where the exits are');
cmd('look');
ok(chip('Take green umbrella') && chip('Open the drawer') && chip('Ring the bell'), 'chips show the likely things to do');
at('examine');
cmd('take desk');
saw(/isn’t going anywhere/, 'taking furniture: a gentle reply');
cmd('talk to sam', true);
saw(/Use the chat/, 'talking to the partner points to the chat');
cmd('x umbrella');
done('examine');
saw(/NUMBER 9 TRAM/);
at('take');
cmd('take umbrella');
done('take');
cmd('give umbrella to mabel');
ok(s.has(A, 'umbrella'), 'Mabel won’t take the umbrella');
saw(/Just \*drop\* it/, 'giving to the wrong person: a redirect');
at('drop');
saw(/Open the Bag/, 'the Bag is where things are');
cmd('i');
saw(/green umbrella/, 'and an inventory');
cmd('open umbrella');
saw(/Not indoors/, 'opening the umbrella');
cmd('drop umbrella');
done('drop');
ok(s.g.state.items.umbrella === 'room:front', 'the umbrella is on the floor');
at('open');
cmd('take card', true);
ok(!s.has(A, 'card'), 'the card is hidden until the drawer opens');
cmd('open drawer');
done('open');
cmd('open drawer');
saw(/already open/, 'opening it twice');
at('read');
cmd('read card');
done('read');
saw(/Cake at ten o’clock sharp/);
saw(/\*jump\*/, 'the try-anything lesson lists things to try');
at('try');
cmd('jump');
done('try');
saw(/floorboards creak/, 'jump has a reply');
ok(s.g.state.ch === 1, 'chapter 1');
mark('ch1');
// trying anything: every one of these gets a reply, and none is refused
['shout', 'yell', 'scream', 'touch desk', 'listen', 'smell', 'wait', 'dance', 'clap', 'laugh', 'sing', 'whistle', 'kick', 'hit counter', 'hug', 'hug mabel',
  'kiss', 'swim', 'pray', 'think', 'smile', 'nod', 'cry', 'sit', 'sleep', 'eat card', 'wave', 'knock', 'climb', 'ring bell', 'pet', 'hum'].forEach(function (c) {
  var n = s.g.log.length;
  ok(cmd(c), 'try "' + c + '" is not refused');
  var out = s.g.log.slice(n).filter(function (m) { return m.to === A && m.k !== 'fx' && m.k !== 'cmd'; });
  ok(out.length > 0 && !out.some(function (m) { return /^Nothing happens\.$/.test(m.text); }), 'try "' + c + '" gets a real reply: ' + out.map(function (m) { return m.text; }).join(' | '));
});
cmd('help');
saw(/Start a line with a quote mark/, 'help');

// ------------------------------------------------------------------ 2. two of you
ok(botLog.indexOf('hello') >= 0, 'Sam says hello when the partner lesson starts');
saw(/I’m Sam/);
at('chat');
ok(s.g.parse(A, '"hello').ev.type === 'chat', 'a quote mark starts a chat');
cmd('"hello');
done('chat');
ok(botLog.indexOf('hello_back') >= 0, 'Sam answers');
at('signal');
cmd('signal');
done('signal');
ok(botLog.indexOf('wave_back') >= 0, 'Sam waves back');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'ping' && m.text === 'emote:wave'; }), 'A gets Sam’s wave');
at('north');
cmd('north');
done('north');
ok(s.room(A) === 'sorting', 'A in the sorting room');
ok(botLog.indexOf('there') >= 0, 'Sam asks for the postcard');
at('give');
cmd('give postcard to sam', true);
saw(/You don’t have that/, 'giving what you don’t hold');
cmd('take postcard');
cmd('give postcard to Sam');
done('give');
ok(s.has(B, 'postcard'), 'Sam has the postcard');
ok(s.room(B) === 'archive', 'Sam went up to the archive');
saw(/\*go to front office\*/, 'the umbrella is in the front office, and A is told how to get there');
saw(/Could you \*send\* me that umbrella/, 'Sam asks for the umbrella');
mark('give');
at('fetch');
ok(s.g.map(A).rooms.some(function (r) { return r.id === 'front'; }), 'the front office is on the map');
cmd('go to front office');
ok(s.room(A) === 'front', 'go to: straight there');
cmd('take umbrella');
done('fetch');
at('send');
cmd('give umbrella to sam', true);
saw(/Sam isn’t here.*\*send\* it/, 'giving at a distance suggests send');
cmd('send umbrella');
ok(s.has(B, 'umbrella'), 'Sam has the umbrella');
ok(s.has(B, 'rota'), 'Sam took the rota down');
ok(s.g.state.p.A.peek === 'rota', 'Sam is holding the rota up for A');
done('send');
saw(/read it from wherever you are/);
at('rota');
cmd('take rota', true);
saw(/You can read it, but to use it/, 'taking what the partner shows: a clear reply');
ok(s.room(A) === 'front' && s.room(B) === 'archive', 'apart');
cmd('read rota');
done('rota');
saw(/URGENT CAKE BUSINESS/, 'A read the rota from two floors away');
ok(s.clue('rota'), 'the rota is on the board');
ok(s.g.state.ch === 2, 'chapter 2');
saw(/My CAKE!/);
mark('ch2');

// ------------------------------------------------------------------ 3. asking questions
ok(s.room(B) === 'kitchen', 'Sam went to the kitchenette first');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'ping' && m.text === 'here' && m.room === 'kitchen'; }), 'Sam calls A to the kitchenette');
at('kitchen');
ok(s.g.parse(A, 'go to kitchenette').ev.to === 'kitchen', 'go to kitchenette parses');
cmd('go to kitchenette');
done('kitchen');
ok(s.room(A) === 'kitchen', 'two rooms in one step');
at('plate');
cmd('take plate');
done('plate');
ok(s.clue('crumbs'), 'the plate is on the board');
at('talk');
cmd('talk to biscuit', true);
cmd('talk to mabel');
done('talk');
ok(chips().some(function (c) { return c.label === 'The cake' && c.insert === 'ask about the cake'; }), 'topic chips while talking');
ok(chip('Goodbye') && chip('Show…'), 'Goodbye and Show chips');
at('ask');
cmd('ask about the cake');
done('ask');
ok(s.clue('mabel_cake'), 'Mabel’s account');
ok(s.clue('warning'), 'and the dog’s last warning, on the board');
at('show');
cmd('show plate to mabel');
done('show');
ok(s.clue('sugar'), 'the sugar card');
at('bye');
cmd('bye');
done('bye');
cmd('bye');
saw(/You aren’t talking to anyone/, 'bye twice');
ok(chip('Look'), 'the usual chips are back');
ok(s.room(B) === 'lodge', 'Sam went to the lodge');
at('tell');
cmd('go to porter’s lodge');
ok(s.room(A) === 'lodge', 'A in the lodge');
cmd('pet biscuit');
saw(/sighs like a kettle/, 'petting the dog');
cmd('examine biscuit');
ok(s.clue('person:biscuit'), 'Biscuit’s card');
cmd('talk to biscuit', true);
saw(/He’s a dog/, 'the dog does not talk');
// asking without anyone watching: Gus lies and nobody sees it
cmd('ask gus about the cake');
ok(s.g.state.flags.gus_lied && !s.g.state.flags['caught:gus_cake'], 'unwatched: the lie goes unseen');
ok(botLog.indexOf('unwatched') >= 0, 'Sam suggests watching');
saw(/Nobody was watching his hands/);
ok(botLog.indexOf('ask_gus') < 0, 'Sam waits until A watches');
cmd('watch gus');
ok(botLog.indexOf('ask_gus') >= 0, 'Sam asks while A watches');
done('tell');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'tell'; }), 'A sees the tell');
ok(s.clue('lie_gus_cake'), 'the lie card');
saw(/Did you see his cuff/);
at('admit');
cmd('ask gus about the cake');
done('admit');
ok(s.clue('gus_admits'), 'Gus admits it');
saw(/I’ll not get anybody into trouble/, 'Gus won’t say who he is looking after');
ok(s.g.state.ch === 3, 'chapter 3');
mark('ch3');

// ------------------------------------------------------------------ 4. putting it together
ok(s.g.parse(A, 'hint').ui === 'hint', 'hint opens the hint button');
ok(!s.ev(A, { type: 'accuse', who: 'gus', how: 'hid', why: 'safe' }), 'too early to accuse');
SCRIPT.push({ type: 'accuse', who: 'gus', how: 'hid', why: 'safe' });
saw(/Not yet — find the cake first/, 'accusing too early: a reason');
at('hint');
ev({ type: 'hint' });
done('hint');
ok(s.g.msgsFor(A).filter(function (m) { return m.k === 'hint'; }).some(function (m) { return /dresser/.test(m.text); }), 'the hint points at the dresser');
at('push');
ok(s.room(B) === 'kitchen', 'Sam is waiting in the kitchenette');
cmd('go to kitchenette');
cmd('open cupboard');
saw(/dresser’s in the way/, 'the cupboard before the dresser moves');
cmd('examine dresser');
ok(botLog.indexOf('dresser_chat') >= 0, 'Sam offers to push');
var nPush = botLog.filter(function (x) { return x === 'push'; }).length;
SCRIPT.push('push dresser');
s.cmd(A, 'push dresser');                 // without pumping: A pushes alone first
saw(/It needs two/, 'one person pushing: the wait text');
ok(!step('push') && s.g.state.p.A.hold && s.g.state.p.A.hold.g === 'dresser', 'A is holding on');
pump();
ok(botLog.filter(function (x) { return x === 'push'; }).length === nPush + 1, 'Sam pushes too');
done('push');
saw(/scrapes back/);
ok(s.clue('dresser'), 'the dresser card');
at('puzzle');
cmd('set lock to 999');
saw(/doesn’t budge/, 'a wrong code');
var nMsg = s.g.log.length;
cmd('open cupboard');
ok(s.g.log.slice(nMsg).some(function (m) { return m.to === A && m.k === 'puzzle' && m.pid === 'cupboard'; }), 'the puzzle opens');
ok(s.g.puzzleSpec(A, 'cupboard').kind === 'dials', 'a dials puzzle');
// the board: strings and questions are optional, but count toward a side goal
ok(s.g.view(A).goals.some(function (g) { return g.id === 'g_board' && !g.done; }), 'the board goal shows');
ev({ type: 'board', op: 'str', a: 'rota', b: 'lie_gus_cake' });
ok(s.g.state.board.strings.length === 1 && s.g.state.flags.board_used, 'a string on the board');
ev({ type: 'board', op: 'q', text: 'Where would a porter hide a cake?', x: 300, y: 300 });
ok(s.g.view(A).goals.some(function (g) { return g.id === 'g_board' && g.done; }), 'the board goal is done');
SCRIPT.push({ type: 'solve', pid: 'cupboard' });
s.solve(A, 'cupboard');
pump();
done('puzzle');
saw(/SAFE FROM BISCUIT\. AND BISCUIT SAFE FROM THE YARD/, 'the note says why');
ok(s.clue('cake_found'), 'the cake card');
cmd('take cake', true);
saw(/Hands off/, 'the cake is evidence');
ok(s.g.state.ch === 4, 'chapter 4');
mark('ch4');
// Biscuit has been in the knitting: an extra puzzle, in the front office
cmd('go to front office');
cmd('examine knitting');
ok(s.g.log.slice(nMsg).some(function (m) { return m.to === A && m.k === 'puzzle' && m.pid === 'wool'; }), 'the knitting opens the tangle');
ok(s.g.puzzleSpec(A, 'wool').kind === 'tangle', 'a tangle of wool');
SCRIPT.push({ type: 'solve', pid: 'wool' });
s.solve(A, 'wool');
pump();
ok(s.clue('wool'), 'dog hair, and no sugar');
cmd('untangle wool');
saw(/Mabel will never know/, 'and it stays untangled');
// Gus's crossword: an extra, in the lodge, done but the bottom corner
cmd('go to porter’s lodge');
ok(s.g.chips(A).some(function (c) { return c.label === 'Do the crossword' && c.insert === 'do the crossword'; }), 'a chip for the crossword on the desk');
nMsg = s.g.log.length;
cmd('do the crossword');
ok(s.g.log.slice(nMsg).some(function (m) { return m.to === A && m.k === 'puzzle' && m.pid === 'crossword'; }), 'doing the crossword opens it');
saw(/where Gus got stuck/, 'with a pencil, at the bottom corner');
(function () {
  var sp = s.g.puzzleSpec(A, 'crossword'), slots = MP.xwSlots(sp.rows), given = MP.xwGiven(sp);
  ok(sp.kind === 'crossword' && slots.length === 28, 'a crossword of 28 clues: ' + slots.length);
  ok(slots.every(function (x) { return !!sp.clues[x.key]; }) && Object.keys(sp.clues).length === slots.length, 'a clue for every answer, and no other');
  ok(slots.filter(function (x) { return x.key === '7a'; })[0].answer === 'DOG' && slots.filter(function (x) { return x.key === '14d'; })[0].answer === 'BISCUIT', 'seven across is DOG, fourteen down BISCUIT');
  var open = given.join('').split('').filter(function (ch) { return ch === ' '; }).length;
  ok(open === 26, 'the bottom corner is left to do: ' + open + ' squares');
  ok(!MP.xwCheck(sp.rows, given).done && MP.xwCheck(sp.rows, sp.rows).done, 'not done until the corner is');
})();
nMsg = s.g.log.length;
var gusHere = s.g.cond(A, 'here:gus');
SCRIPT.push({ type: 'solve', pid: 'crossword' });
s.solve(A, 'crossword');
pump();
saw(/the one he crossed out three times/, 'the corner, filled in');
ok(s.g.log.slice(nMsg).some(function (m) { return m.to === A && /Biscuit!/.test(m.text); }) === gusHere, 'Gus is delighted, if he is there to see it (' + (gusHere ? 'here' : 'away: ' + s.g.npcRoom('gus')) + ')');
ok(s.g.world.thing(s.g.world._ref('lodge', 'newspaper')).looks(s.g.state).indexOf('completed') >= 0, 'the paper looks finished');
cmd('solve crossword');
saw(/Fourteen down: BISCUIT/, 'and stays finished');
ok(!s.g.chips(A).some(function (c) { return /crossword/i.test(c.label); }), 'no chip once it is done');
if (!gusHere) cmd('go to ' + STORY.rooms[s.g.npcRoom('gus')].name);
cmd('ask gus about crossword');
saw(/Three times I crossed it out/, 'Gus has a new line about it');

// ------------------------------------------------------------------ 5. closing the case
ok(s.g.parse(A, 'accuse').ui === 'accuse', 'accuse opens the accusation');
at('accuse');
ev({ type: 'accuse', who: 'gus', how: 'hid', why: 'safe' });
ok(botLog.indexOf('accuse') >= 0, 'Sam makes an accusation too');
done('accuse');
saw(/Spot on/, 'the right answer');
saw(/it was me, because of the dog/, 'Gus confesses');
saw(/He sleeps on my feet/, 'and Mabel never meant it');
ok(s.g.state.flags.confessed, 'confessed');
at('choose');
ev({ type: 'choose', choice: 'biscuit' });
ok(botLog.indexOf('choose') >= 0, 'Sam chooses the same');
done('choose');
ok(s.g.state.ended && s.g.state.ch === 5, 'the end');
saw(/without the icing for Biscuit/, 'the chosen epilogue');
saw(/ask who they’re looking after/, 'the lesson of the case');
saw(/Your first real case is waiting/, 'the last line');
ok(hintId() === 'end', 'the hint at the end');
ok(s.g.view(A).goals.filter(function (g) { return !g.done; }).length === 0, 'every goal done: ' + openGoals().join(','));
ok(Bot.next(s.g, STORY, fired).length === 0, 'the bot stops when the story ends');

// the bot: no errors, every rule it needs fired
ok(botErrors.length === 0, 'bot errors: ' + botErrors.join(' | '));
var OPTIONAL = { early: 1, saw_it: 1, give_plate: 1, send_plate: 1 };
STORY.bot.rules.forEach(function (r) { if (!OPTIONAL[r.id]) ok(botLog.indexOf(r.id) >= 0, 'bot rule fired: ' + r.id); });
// every clue card found
Object.keys(STORY.clues).forEach(function (c) { ok(s.clue(c), 'clue found: ' + c); });
ok(SCRIPT.length < 120, 'a short practice: ' + SCRIPT.length + ' inputs, odd ones included');

// ------------------------------------------------------------------ 6. other routes
function fresh() {
  var w = new K.Session(STORY, t, { names: { A: 'Robin' } });
  w.f = {}; w.log = []; w.errs = [];
  w.ev(B, Bot.join(STORY));
  pumpOn(w, w.f, w.log, w.errs);
  return w;
}
function play(w, list) {
  list.forEach(function (x) {
    if (typeof x === 'string') { var p = w.g.parse(A, x); if (p.ev) w.ev(A, p.ev); }
    else if (x.type === 'solve') w.ev(A, x);
    else w.ev(A, x);
    pumpOn(w, w.f, w.log, w.errs);
  });
  return w;
}
function wcmd(w, text, expectFail) { var r = w.cmd(A, text, expectFail); pumpOn(w, w.f, w.log, w.errs); return r; }
function wstep(w, id) { return !!w.g.state.flags['t_' + id]; }

// a fresh office: "go to" works for any place by its full name, even one nobody has seen
(function () {
  var w = fresh();
  Object.keys(STORY.rooms).forEach(function (rid) {
    var p = w.g.parse(A, 'go to ' + STORY.rooms[rid].name.toLowerCase());
    ok(p.ev && p.ev.to === rid, 'go to ' + STORY.rooms[rid].name + ' parses before anyone has been there');
  });
  ok(w.g.parse(A, 'go to the porter’s lodge').ev.to === 'lodge', 'go to the porter’s lodge');
  wcmd(w, 'go to kitchenette');
  ok(w.room(A) === 'kitchen', 'teleport through an unseen room');
  wcmd(w, 'push dresser');
  ok(w.saw(A, /Why would you want it to/), 'pushing the dresser before its time');
  wcmd(w, 'smell');
  ok(w.saw(A, /Somebody has been baking/), 'smell');
  // meeting Sam early, before the lesson about partners
  wcmd(w, 'go to sorting room');
  ok(w.log.indexOf('early') >= 0 && w.saw(A, /Finish your lesson with Mabel first/), 'Sam, met early, sends A back to the lesson');
  ok(w.errs.length === 0, 'no bot errors (fresh office)');
  // steps wait their turn: taken before it was looked at, the umbrella counts for both once it has been
  wcmd(w, 'go to front office');
  wcmd(w, 'take umbrella');
  ok(!wstep(w, 'examine') && !wstep(w, 'take'), 'one step at a time');
  wcmd(w, 'x umbrella');
  ok(wstep(w, 'examine') && wstep(w, 'take') && !wstep(w, 'drop'), 'and what is done already need not be done again');
})();

// the umbrella handed over in person, and the rota read in the archive
(function () {
  var w = play(fresh(), SCRIPT.slice(0, MARK.give));
  ok(wstep(w, 'give') && !wstep(w, 'fetch'), 'replayed to the give step');
  wcmd(w, 'go to front office');
  wcmd(w, 'take umbrella');
  wcmd(w, 'go to archive');
  ok(w.room(A) === 'archive', 'A climbs up to the archive');
  wcmd(w, 'give umbrella to sam');
  ok(w.has(B, 'umbrella') && wstep(w, 'send'), 'in person counts too');
  ok(w.saw(A, /the rota is right here/), 'and A is told to read it there');
  wcmd(w, 'read rota');
  ok(wstep(w, 'rota') && w.g.state.ch === 2, 'read in the archive');
  ok(w.errs.length === 0, 'no bot errors (in person)');
})();

// moving after Sam holds the rota up ends the remote read
(function () {
  var w = play(fresh(), SCRIPT.slice(0, MARK.give).concat(['go to front office', 'take umbrella', 'send umbrella']));
  ok(w.g.state.p.A.peek === 'rota', 'peeking');
  w.cmd(A, 'north');                       // before Sam reacts
  ok(!w.g.state.p.A.peek, 'moving lets go of it');
  ok(!w.g.parse(A, 'read rota').ev, 'cannot read it now');
  ok(hintId(w) === 'rota', 'the hint still knows the way');
  var shows = w.log.filter(function (x) { return x === 'show_rota'; }).length;
  pumpOn(w, w.f, w.log, w.errs);
  ok(w.log.filter(function (x) { return x === 'show_rota'; }).length === shows + 1 && w.g.state.p.A.peek === 'rota', 'Sam holds it up again');
  wcmd(w, 'read rota');
  ok(wstep(w, 'rota') && w.room(A) === 'sorting', 'read from the sorting room');
})();

// the page closes while Sam's moves are waiting: after resume() they come again
(function () {
  var w = play(fresh(), SCRIPT.slice(0, MARK.give).concat(['go to front office', 'take umbrella']));
  w.ev(A, w.g.parse(A, 'send umbrella').ev);
  var due = Bot.next(w.g, STORY, w.f).map(function (m) { return m.id; });
  ok(due.join() === 'dry,take_rota', 'Sam’s next moves: ' + due.join());
  var saved = JSON.parse(JSON.stringify(w.f));       // what the page stored
  ok(Bot.next(w.g, STORY, JSON.parse(JSON.stringify(saved))).length === 0, 'without resume they are lost');
  Bot.resume(saved);
  ok(Bot.next(w.g, STORY, JSON.parse(JSON.stringify(saved))).map(function (m) { return m.id; }).join() === due.join(), 'after resume they come again');
  w.f = saved;
  pumpOn(w, w.f, w.log, w.errs);
  ok(w.g.state.p.A.peek === 'rota' && w.errs.length === 0, 'and Sam goes on to show the rota');
})();

// a wrong accusation still gets the confession, and a different epilogue
(function () {
  var w = play(fresh(), SCRIPT.slice(0, MARK.ch4));
  ok(w.g.state.ch === 4, 'replayed to chapter 4');
  w.ev(A, { type: 'accuse', who: 'biscuit', how: 'ate', why: 'hungry' });
  pumpOn(w, w.f, w.log, w.errs);
  ok(w.saw(A, /Not quite — and that’s what a partner is for/) && w.g.state.flags.confessed, 'wrong: Gus confesses anyway');
  ok(w.saw(A, /Robin names Biscuit: ate it, every crumb — because they were hungry/), 'the reveal reads back the accusation');
  w.ev(A, { type: 'choose', choice: 'share' });
  pumpOn(w, w.f, w.log, w.errs);
  ok(w.g.state.ended && w.saw(A, /six enormous slices/), 'share epilogue');
  ok(w.errs.length === 0, 'no bot errors (wrong accusation)');
})();

// three distinct epilogues
(function () {
  var texts = {};
  STORY.choices.options.forEach(function (o) {
    var log = [];
    STORY.choices.done({ S: { choice: { A: o.id } }, all: function (x) { log.push(x); }, act: function () {} });
    texts[o.id] = log[0];
  });
  ok(Object.keys(texts).length === 3 && texts.share !== texts.gus && texts.gus !== texts.biscuit, 'three distinct epilogues');
})();

// ------------------------------------------------------------------ 6b. two people (an invite link): both tracks
(function () {
  var d = new K.Session(STORY, t, { names: { A: 'Robin' } });
  function dc(pl, text, expectFail) { return d.cmd(pl, text, expectFail); }
  function dhint(pl) { var h = STORY.hints.filter(function (x) { return !x.if || d.g.cond(pl, x.if); })[0]; return h && h.id; }
  function dgoals(pl) { return d.g.view(pl).goals.filter(function (g) { return !g.done && g.id !== 'g_board' && g.id !== 'gb_board'; }).map(function (g) { return g.id; }); }
  function dat(pl, id) {
    var hid = (pl === A ? '' : 'b_') + id, gid = (pl === A ? 'g_' : 'gb_') + id;
    ok(dhint(pl) === hid, 'duet: ' + pl + '’s hint is about ' + id + ' (got ' + dhint(pl) + ')');
    var og = dgoals(pl);
    ok(og.length === 1 && og[0] === gid, 'duet: ' + pl + '’s open goal is ' + id + ' (got ' + og.join(',') + ')');
  }
  function dstep(pl, id) { return !!d.g.state.flags[(pl === A ? 't_' : 'tb_') + id]; }
  function ddone(pl, id) { ok(dstep(pl, id), 'duet: ' + pl + ' step done: ' + id + ' — ' + d.last(pl)); }

  // chapter 0, A alone: the partner hasn't opened the link yet
  ['x umbrella', 'take umbrella', 'drop umbrella', 'open drawer', 'read card', 'jump'].forEach(function (c, i) {
    dat(A, STEPS[i]); dc(A, c); ddone(A, STEPS[i]);
  });
  ok(d.g.state.ch === 0, 'duet: chapter 1 waits for the partner');
  ok(d.saw(A, /choose \*Copy the invite link\*/), 'duet: A is told to send the link');
  ok(dhint(A) === 'wait_join' && dgoals(A).join() === 'g_invite', 'duet: hint and goal say to send the link');
  ok(!d.g.view(A).roomItems.some(function () { return false; }), 'duet: view ok');
  // the partner joins (a person: no bot mark)
  ok(d.ev(B, { type: 'join', name: 'Kit' }), 'duet: Kit joins');
  ok(!d.g.state.pf.B.bot && d.g.state.p.B.joined, 'duet: B is a person');
  ok(d.saw(B, /You play by tapping/) && d.saw(B, /\*examine parcel\*/) && d.saw(B, /Robin is out in the front office/), 'duet: B gets a welcome and a first lesson');
  ok(d.saw(A, /Kit is still finding their feet/), 'duet: A hears that Kit is on their first lesson');
  ok(dhint(A) === 'wait' && dgoals(A).join() === 'g_wait', 'duet: A waits for Kit');
  ok(d.g.view(B).roomItems.indexOf('parcel') >= 0, 'duet: B’s parcel is on the table');
  // chapter 0, B
  ['x parcel', 'take parcel', 'drop parcel', 'open parcel', 'read note', 'sing'].forEach(function (c, i) {
    dat(B, STORY.stepsB[i]); dc(B, c); ddone(B, STORY.stepsB[i]);
  });
  ok(d.g.state.ch === 1, 'duet: chapter 1 opens when both are done');
  ok(d.saw(A, /say hello to your partner/) && d.saw(B, /say hello to your partner/), 'duet: each is told to greet the other');
  ok(!d.saw(B, /Robin is still busy/), 'duet: no wait line for the one who finished last');

  // chapter 1
  dat(A, 'chat'); dat(B, 'chat');
  dc(A, '"hello Kit'); dc(B, '"hi Robin'); ddone(A, 'chat'); ddone(B, 'chat');
  dat(A, 'signal'); dat(B, 'signal');
  dc(A, 'signal'); dc(B, 'signal'); ddone(A, 'signal'); ddone(B, 'signal');
  dat(A, 'north'); dat(B, 'meet');
  dc(A, 'north'); ddone(A, 'north'); ddone(B, 'meet');
  ok(d.saw(A, /Kit looks up from behind a heap of parcels/), 'duet: Kit is there');
  dat(A, 'give'); dat(B, 'postcard');
  dc(A, 'take postcard'); dc(A, 'give postcard to Kit'); ddone(A, 'give'); ddone(B, 'postcard');
  dc(B, 'read postcard');
  ok(d.saw(B, /addressed in purple ink to Kit/), 'duet: the postcard has Kit’s name');
  dat(A, 'fetch'); dat(B, 'up');
  dc(B, 'up'); ddone(B, 'up');
  ok(d.saw(B, /Could you send me the umbrella/), 'duet: B is told to ask for the umbrella');
  dat(B, 'dry');
  dc(B, '"Could you send me the umbrella?');
  dc(A, 'go to front office'); dc(A, 'take umbrella'); ddone(A, 'fetch');
  dat(A, 'send');
  dc(A, 'send umbrella'); ddone(B, 'dry');
  ok(!dstep(A, 'send'), 'duet: A’s send waits for the rota to be shown');
  dat(B, 'rota'); dc(B, 'take rota'); ddone(B, 'rota');
  dat(B, 'show'); dc(B, 'show rota to Robin'); ddone(B, 'show'); ddone(A, 'send');
  ok(d.saw(A, /Kit is holding something up for you to see/), 'duet: A sees what Kit holds up');
  dat(A, 'rota'); dc(A, 'read rota'); ddone(A, 'rota');
  ok(d.g.state.ch === 2 && d.saw(B, /Come quick, both of you/), 'duet: chapter 2, for both');

  // chapter 2
  dat(A, 'kitchen'); dat(B, 'kitchen');
  dc(A, 'go to kitchenette'); dc(B, 'go to kitchenette'); ddone(A, 'kitchen'); ddone(B, 'kitchen');
  dat(A, 'plate'); dat(B, 'talk');
  dc(A, 'take plate'); ddone(A, 'plate');
  dc(B, 'talk to mabel'); ddone(B, 'talk');
  dat(B, 'ask'); dc(B, 'ask mabel about gus'); ddone(B, 'ask');
  dat(B, 'bye'); dc(B, 'bye'); ddone(B, 'bye');
  dat(A, 'talk'); dc(A, 'talk to mabel'); ddone(A, 'talk');
  dat(A, 'ask'); dc(A, 'ask mabel about the cake'); ddone(A, 'ask');
  dat(A, 'show'); dc(A, 'show plate to mabel'); ddone(A, 'show');
  dat(A, 'bye'); dc(A, 'bye'); ddone(A, 'bye');
  ok(d.saw(A, /This time Kit will ask Gus about the cake, and you’ll watch/) && d.saw(B, /This time Robin will watch Gus, and you’ll ask him/), 'duet: who watches, who asks');
  dat(A, 'tell'); dat(B, 'gus');
  dc(B, 'go to porter’s lodge');
  dc(B, 'ask gus about the cake'); ddone(B, 'gus');
  ok(d.saw(B, /Only someone \*watching\* catches a lie/), 'duet: asked unwatched, the lie goes unseen');
  dat(B, 'caught');
  dc(A, 'go to porter’s lodge'); dc(A, 'watch gus'); dc(B, 'ask gus about the cake');
  ddone(A, 'tell'); ddone(B, 'caught');
  ok(d.saw(A, /You saw it: Gus said one thing/) && d.saw(B, /Robin saw it/), 'duet: the watcher caught it, and both hear so');
  ok(dhint(B) === 'b_wait' && dgoals(B).length === 0, 'duet: B’s part of the chapter is done');
  dat(A, 'admit'); dc(A, 'ask gus about the cake'); ddone(A, 'admit');
  ok(d.g.state.ch === 3 && d.saw(B, /Where would a porter hide a cake/), 'duet: chapter 3, for both');

  // chapter 3
  dat(A, 'hint'); dat(B, 'hint');
  d.ev(B, { type: 'hint' }); ddone(B, 'hint'); d.ev(A, { type: 'hint' }); ddone(A, 'hint');
  dat(A, 'push'); dat(B, 'push');
  dc(A, 'go to kitchenette'); dc(B, 'go to kitchenette'); dc(A, 'x dresser');
  ok(d.saw(A, /Kit has to push at the same moment/), 'duet: the dresser needs Kit too');
  dc(A, 'push dresser'); dc(B, 'push dresser');
  ddone(A, 'push'); ddone(B, 'push');
  dat(A, 'puzzle'); dat(B, 'puzzle');
  dc(B, 'open cupboard'); d.solve(B, 'cupboard');
  ddone(B, 'puzzle'); ddone(A, 'puzzle');
  ok(d.g.state.ch === 4 && d.saw(B, /A case closes with an accusation/), 'duet: chapter 4, for both');

  // chapter 4
  dat(A, 'accuse'); dat(B, 'accuse');
  ok(d.ev(A, { type: 'accuse', who: 'gus', how: 'hid', why: 'safe' }), 'duet: A accuses');
  ok(d.saw(A, /Kit must make theirs/) && d.saw(B, /Robin has made an accusation/), 'duet: the accusation waits for Kit');
  ddone(A, 'accuse'); dat(B, 'accuse');
  ok(d.ev(B, { type: 'accuse', who: 'biscuit', how: 'ate', why: 'hungry' }), 'duet: B accuses');
  ddone(B, 'accuse');
  ok(d.saw(B, /Robin had it: Gus/) && d.saw(A, /Kit names Biscuit/), 'duet: the reveal names who had it');
  dat(A, 'choose'); dat(B, 'choose');
  d.ev(A, { type: 'choose', choice: 'gus' }); d.ev(B, { type: 'choose', choice: 'share' });
  ok(!d.g.state.ended, 'duet: no ending until they agree');
  d.ev(B, { type: 'choose', choice: 'gus' });
  ok(d.g.state.ended && d.saw(B, /For services to cake/), 'duet: agreed, the end');
  ddone(A, 'choose'); ddone(B, 'choose');

  // Sam is nowhere in a game for two
  [A, B].forEach(function (pl) {
    var sam = d.g.msgsFor(pl).filter(function (m) { return /\bSam\b/.test(m.text || ''); });
    ok(sam.length === 0, 'duet: ' + pl + ' never hears of Sam: ' + (sam[0] && sam[0].text));
  });
  // replay
  var gd = new E.Game(STORY, { names: { A: 'Robin' } });
  gd.add(d.all().slice().reverse());
  ok(JSON.stringify(gd.state) === JSON.stringify(d.g.state), 'duet: replay in reverse gives the same state');
})();

// With Sam: B's track never runs, and the parcel stays out of the way
(function () {
  ok(!Object.keys(s.g.state.flags).some(function (f) { return /^tb_/.test(f); }), 'with Sam: B’s lessons never ran');
  ok(s.g.state.pf.B.bot === 1, 'with Sam: B is marked as the bot');
  ok(STORY.items.parcel.hidden === 'B.bot', 'with Sam: the parcel is hidden');
})();

// ------------------------------------------------------------------ 7. the bot on its own
(function () {
  var TOY = {
    id: 'toy', rooms: { a: { name: 'Room A', desc: 'A.', exits: { e: 'b' } }, b: { name: 'Room B', desc: 'B.', exits: { w: 'a' } } },
    items: { cup: { name: 'cup', desc: 'A cup.' } }, start: { A: 'a', B: 'b' },
    bot: { player: 'B', name: 'Pip', rules: [
      { id: 'hi', chat: 'Hi {them}, I’m {me}.' },
      { id: 'wave', ping: 'emote:wave' },
      { id: 'come', if: 'tin:b', repeat: true, cmd: 'west' },
      { id: 'bad', if: 'tin:b', cmd: 'flibber the jabberwock' },
      { id: 'raw', if: 'tin:b', ev: function (g) { return { type: 'chat', text: 'You are in ' + g.state.p.A.room }; } },
      { id: 'look', if: 'in:a', ping: 'look', target: { t: 'item', id: 'cup' } }
    ] }
  };
  var g = new E.Game(TOY, { names: { A: 'Ann' } }), f = {}, n = 0;
  function push(pl, body) { var e = Object.assign({ by: pl, n: ++n, t: n * 10 }, body); g.add([e]); return g.results[pl + ':' + e.n]; }
  ok(Bot.next(g, TOY, f).length === 0, 'bot: nothing before joining');
  push(B, Bot.join(TOY));
  ok(g.state.p.B.name === 'Pip', 'bot: join uses the bot name');
  var m1 = Bot.next(g, TOY, f, { max: 5 });
  ok(m1.length === 2 && m1[0].id === 'hi' && m1[0].ev.text === 'Hi Ann, I’m Pip.' && m1[1].ev.what === 'emote:wave', 'bot: chat ({them}, {me}) and ping, in order');
  ok(m1[0].delay === 900 && m1[1].delay === 1600, 'bot: default delays add up');
  ok(Bot.next(g, TOY, f, { max: 5 }).length === 0, 'bot: rules fire once');
  push(A, { type: 'act', v: 'go', dir: 'e' });
  var errs3 = [];
  var m2 = Bot.next(g, TOY, f, { max: 1, onError: function (r, e) { errs3.push(r.id); } });
  ok(m2.length === 1 && m2[0].id === 'come' && m2[0].ev.type === 'act' && m2[0].ev.dir === 'w', 'bot: a command, parsed as the bot; max 1');
  var m3 = Bot.next(g, TOY, f, { max: 5, onError: function (r, e) { errs3.push(r.id); } });
  ok(errs3.indexOf('bad') >= 0 && !f.bad, 'bot: an unparsable command is reported and not marked');
  ok(m3.some(function (m) { return m.id === 'raw' && m.ev.text === 'You are in b'; }), 'bot: a raw event from a function');
  // the human walks away before the move lands: ok() says drop it, and the rule re-arms
  push(A, { type: 'act', v: 'go', dir: 'w' });
  ok(!Bot.ok(g, TOY, { id: 'raw' }, f) && !f.raw, 'bot: ok() drops a stale move and re-arms it');
  ok(Bot.next(g, TOY, f, { max: 5 }).some(function (m) { return m.id === 'look' && m.ev.target.id === 'cup'; }) === false, 'bot: conditions are the bot’s own (in:a is false)');
  // repeat: 'come' re-arms while false, fires again when A comes back
  Bot.next(g, TOY, f, { max: 5 });
  ok(!f.come, 'bot: a repeat rule re-arms while false');
  push(A, { type: 'act', v: 'go', dir: 'e' });
  ok(Bot.next(g, TOY, f, { max: 5 }).some(function (m) { return m.id === 'come'; }), 'bot: and fires again');
  // deterministic: same state and fired give the same moves
  var f1 = JSON.parse(JSON.stringify(f)), f2 = JSON.parse(JSON.stringify(f));
  ok(JSON.stringify(Bot.next(g, TOY, f1, { max: 5 })) === JSON.stringify(Bot.next(g, TOY, f2, { max: 5 })), 'bot: deterministic');
  ok(Bot.next(g, { id: 'none' }, {}).length === 0, 'bot: a story without a bot has no moves');
  var fr = { a: 1, b: 'p' };
  ok(Bot.resume(fr) === fr && fr.a === 1 && !('b' in fr), 'bot: resume re-arms only the pending moves');
})();
// every command rule of the practice bot parses where it fires (checked live above), and its rules are well-formed
(function () {
  var ids = {};
  STORY.bot.rules.forEach(function (r) {
    ok(!ids[r.id], 'bot rule id unique: ' + r.id); ids[r.id] = 1;
    var kinds = ['cmd', 'chat', 'ping', 'ev'].filter(function (k) { return r[k] != null; });
    ok(kinds.length === 1, 'bot rule ' + r.id + ' does one thing');
  });
  ok(STORY.bot.player === 'B' && STORY.bot.name === 'Sam', 'the bot plays B, as Sam');
})();

// ------------------------------------------------------------------ 8. replay determinism (and --dump)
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

// ------------------------------------------------------------------ 9. art
(function () {
  ok(Art.sets().indexOf('practice') >= 0, 'the practice art set is registered');
  Object.keys(STORY.npcs).forEach(function (id) {
    var key = STORY.npcs[id].art || id;
    ok(Art.hasPortrait(key, 'practice'), 'portrait for ' + id);
    var seen = {};
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: 'practice', mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders');
      seen[svg] = 1;
      var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
      ok(Object.keys(hex).length <= 1, id + ': one accent color at most');
    });
    ok(Object.keys(seen).length === 4, id + ': four distinct moods');
  });
  Object.keys(STORY.items).forEach(function (id) {
    var key = STORY.items[id].art || 'box';
    ok(Art.hasItem(key, 'practice'), 'item art for ' + id + ' (' + key + ')');
    ok(Art.item(key, { set: 'practice' }).indexOf('kp-art-fallback') < 0, 'item art renders: ' + key);
  });
  Object.keys(STORY.clues).forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'practice'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('practice').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'practice' });
    var hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)), 'item ' + k + ' follows the conventions');
  });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'practice'), 'end portrait exists');
})();

// ------------------------------------------------------------------ joined verbs, places next door
(function () {
  var s = new K.Session(STORY, t), g = s.g;
  s.ev(A, { type: 'name', name: 'Mara' });
  var go = function (text) { var p = g.parse(A, text); if (p.ev) s.ev(A, p.ev); return p; };
  ok(go('goto lodge').ev && g.state.p.A.room === 'lodge', '"goto lodge": a place next door, by part of its name, before it has been seen');
  ok(go('lookaround').ev && go('goto front').ev && g.state.p.A.room === 'front', '"lookaround", "goto front"');
  ok(go('n').ev && go('go to kitchen').ev && g.state.p.A.room === 'kitchen', 'the kitchen next door, unvisited, by its short name');
  var far = g.parse(A, 'go to attic');
  ok(!far.ev && /know the way/.test(far.error), 'a place farther off and never seen still needs its full name');
  ok(go('goto porterslodge').ev && g.state.p.A.room === 'lodge', 'a name run together ("porterslodge")');
  var pu = g.parse(A, 'pick-up umbrella');
  ok(!pu.ev && /umbrella/.test(pu.error), '"pick-up" reads as "pick up" (and says the umbrella isn’t here)');
  ok(g.suggest(A, 'goto ').length > 0 && g.suggest(A, 'goto')[0].insert === 'go to ', 'suggestions read "goto" as "go to"');
})();

t.done('practice story');
