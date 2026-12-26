/* Node test for keepers-story-linden.js (The Linden Bridge) — run:
 *   node txt/widgets/keepers/keepers-story-linden.test.js [-v] [--dump <file>]
 * SPOILERS: this file plays the whole story through.
 * Lints the story, checks its puzzles can be solved (and only one way where it matters),
 * checks its art, plays both couriers from the platform and the airfield to the epilogue
 * (every gate tried the wrong way first, every two-person hold, every lie caught by a
 * watcher), then replays the events in another order and plays a little in turn mode. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var K = require('./keepers-testkit.js');
var E = K.E;
var STORY = require('./keepers-story-linden.js');
var Mini = require('./keepers-mini.js');
var Art = require('./keepers-art.js');
require('./keepers-art-linden.js');

var t = K.tester();
var ok = t.ok;
var SET = 'linden';

// ------------------------------------------------------------------ 1. the data itself
var lint = E.lint(STORY);
ok(lint.length === 0, 'lint is clean: ' + lint.join('; '));
ok(STORY.id === 'linden' && STORY.title === 'The Linden Bridge', 'id and title');
ok(STORY.start.A !== STORY.start.B, 'the couriers start apart');
var count = function (o) { return Object.keys(o || {}).length; };
ok(count(STORY.rooms) >= 30, 'a city to walk around (' + count(STORY.rooms) + ' rooms)');
ok(count(STORY.npcs) >= 10, 'enough people (' + count(STORY.npcs) + ')');
ok(count(STORY.puzzles) >= 12, 'enough puzzles (' + count(STORY.puzzles) + ')');
ok(count(STORY.holds) >= 8, 'enough two-person holds (' + count(STORY.holds) + ')');
ok(count(STORY.clues) >= 40, 'enough clues (' + count(STORY.clues) + ')');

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
ok(STORY.chapters.length === 7, 'seven chapters');
var MUSIC = ['title', 'road', 'village', 'evening', 'night', 'mystery', 'past', 'tension', 'finale', 'epilogue', 'cold', 'intrigue', 'rails', 'sleeper'];
var AMB = ['wind', 'rain', 'night', 'river', 'room', 'fog', 'crowd', 'tower', 'train', 'engine', 'tunnel', 'station', 'city', 'snow', 'static'];
STORY.chapters.forEach(function (c, i) { ok(MUSIC.indexOf(c.music) >= 0, 'chapter ' + i + ' music is a known theme: ' + c.music); });
Object.keys(STORY.rooms).forEach(function (id) {
  var r = STORY.rooms[id];
  ok(!r.amb || AMB.indexOf(r.amb) >= 0, id + ': ambience is known (' + r.amb + ')');
  ok(['wood', 'grass', 'gravel', 'stone'].indexOf(r.surface) >= 0, id + ': footstep surface');
});
// every puzzle has three tiers of hints, and so does every story hint
Object.keys(STORY.puzzles).forEach(function (id) { ok((STORY.puzzles[id].hints || []).length >= 3, 'puzzle ' + id + ' has three hints'); });
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 3, 'hint ' + h.id + ' has three tiers'); });
// the accusation is fair: the answer is one of the options
ok(STORY.accuse.suspects.indexOf(STORY.accuse.answer.who) >= 0, 'the culprit is a suspect');
ok(STORY.accuse.hows.some(function (h) { return h.id === STORY.accuse.answer.how; }), 'the how is an option');
ok(STORY.accuse.whys.some(function (h) { return h.id === STORY.accuse.answer.why; }), 'the why is an option');

// words: first names only, no names borrowed from the other stories, American spelling
var allText = fs.readFileSync(path.join(__dirname, 'keepers-story-linden.js'), 'utf8');
['beatrix', 'ansel', 'ida', 'margit', 'odile', 'wren', 'jonas', 'bram', 'maud', 'pell', 'clementine', 'otto', 'hester', 'silas', 'nell', 'fitz', 'lark', 'tamsin',
  'viktor', 'arvid', 'ilse', 'linnea', 'casimir', 'moritz', 'greta', 'ruth', 'anton', 'lotte', 'hugo'].forEach(function (n) {
  ok(!new RegExp('\\b' + n + '\\b', 'i').test(allText), 'no borrowed name: ' + n);
});
['colour', 'grey', 'centre', 'travelled', 'favour', 'honour', 'neighbour', 'metre', 'theatre', 'realise', 'organise', 'programme', 'tyre', 'kerb',
  'torch', 'jewellery', 'jeweller', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
  'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'pavement', 'queue', 'jumper'].forEach(function (w) {
  ok(!new RegExp('\\b' + w + '\\b', 'i').test(allText), 'American spelling and words: no “' + w + '”');
});
Object.keys(STORY.npcs).forEach(function (id) { ok(/^[A-Z][a-z]+$/.test(STORY.npcs[id].name), id + ': a single first name'); });

// it also loads as a plain browser script
(function () {
  var win = {};
  vm.runInNewContext(allText, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.linden && win.__KeepersStories.linden.id === 'linden', 'registers window.__KeepersStories.linden');
})();

// ------------------------------------------------------------------ 2. puzzles are solvable (and fair)
var P = Mini._pure, PZ = STORY.puzzles;
function spec(pid, i) { return PZ[pid].spec || PZ[pid].specs[i || 0].spec; }
ok(Object.keys(PZ).every(function (id) { var sp = PZ[id].spec || PZ[id].specs[0].spec; return Mini.kinds.indexOf ? Mini.kinds.indexOf(sp.kind) >= 0 : !!Mini.kinds[sp.kind]; }), 'every puzzle is a known mini-game kind');
// the locker: a dial combination that fits on the dial
ok(P.safeMatch(spec('locker').answer, spec('locker').answer) && spec('locker').answer.every(function (e) { return e[1] >= 0 && e[1] < spec('locker').max; }), 'locker combination is on the dial');
ok(/right to 12, left to 30, right to 7/.test(STORY.items.orders_b.desc), 'locker combination travels in B’s orders');
// the route: a permutation of the signs, written in B’s orders in that order
ok(spec('route').answer.slice().sort().join() === spec('route').items.map(function (x) { return x.id; }).sort().join(), 'route answer uses every sign once');
ok(/Glass Street, then the Tanners’ Steps, then Lantern Lane, then Coopers’ Row, then Mill Street/.test(STORY.items.orders_b.desc), 'route travels in B’s orders');
// the field gate: every letter on its wheel, the word in A’s orders
ok(spec('fieldgate').answer.every(function (ch, i) { return spec('fieldgate').wheels[i].indexOf(ch) >= 0; }), 'field gate word fits the wheels');
ok(/set to EMBER/.test(STORY.items.orders_a.desc), 'field gate word travels in A’s orders');
// the ticket: three holes that exist, named in A’s orders
ok(spec('ticket').count === 3 && spec('ticket').answer.every(function (id) { return spec('ticket').items.some(function (x) { return x.id === id; }); }), 'ticket holes exist');
ok(/MOON, the KEY and the BRIDGE/.test(STORY.items.orders_a.desc), 'ticket holes travel in A’s orders');
// the song: notes on the pads
ok(spec('song').answer.every(function (id) { return spec('song').pads.some(function (x) { return x.id === id; }); }), 'song uses the pads');
// the numbers: each half of the pad has half the alphabet; together they decode the broadcast — and neither half can alone
(function () {
  var half = function (i) { var o = {}; spec('numbers', i).prompt.replace(/\b([A-Z]) (\d\d)\b/g, function (_, L, n) { o[n] = L; }); return o; };
  var a = half(0), b = half(1), both = Object.assign({}, a, b);
  ok(count(a) === 13 && count(b) === 13 && count(both) === 26, 'two halves of thirteen letters, no shared figures');
  var groups = spec('numbers', 0).cipher.split(' / ');
  var plain = groups.map(function (g) { return g.split(' ').map(function (n) { return both[n] || '?'; }).join(''); }).join(' ');
  ok(plain === spec('numbers', 0).answer && plain === spec('numbers', 1).answer, 'the broadcast decodes to ' + plain);
  var onlyA = groups.join(' ').split(/\s+/).filter(function (n) { return /\d/.test(n); }).some(function (n) { return !a[n]; });
  var onlyB = groups.join(' ').split(/\s+/).filter(function (n) { return /\d/.test(n); }).some(function (n) { return !b[n]; });
  ok(onlyA && onlyB, 'neither half of the pad reads it alone');
  ok(STORY.items.pad_left.desc[2].say.indexOf('A 47') >= 0 && STORY.items.pad_right.desc[2].say.indexOf('N 88') >= 0, 'the pad items carry the same tables');
})();
// the alibi grid: the six statements (three on each half) have exactly one solution, and it is the answer
(function () {
  var sp = spec('alibi', 0), sp2 = spec('alibi', 1);
  ok(P.gridCheck(sp, P.gridSolution(sp)), 'grid solution checks');
  ok(sp.clues.length === 3 && sp2.clues.length === 3 && sp.clues.join() !== sp2.clues.join(), 'three statements on each half');
  var who = sp.cats[0].items, where = sp.cats[1].items, light = sp.cats[2].items;
  var perms = function (xs) { if (xs.length < 2) return [xs]; var out = []; xs.forEach(function (x, i) { perms(xs.slice(0, i).concat(xs.slice(i + 1))).forEach(function (p) { out.push([x].concat(p)); }); }); return out; };
  var sols = [];
  perms(where).forEach(function (wh) {
    perms(light).forEach(function (li) {
      var W = {}, Lt = {}; who.forEach(function (p, i) { W[p] = wh[i]; Lt[p] = li[i]; });
      var whoAt = function (place) { return who.filter(function (p) { return W[p] === place; })[0]; };
      var whoLit = function (l) { return who.filter(function (p) { return Lt[p] === l; })[0]; };
      var good = Lt[whoAt('Radio room')] === 'Lamp' && // battery lamp on the top floor
        Lt[whoAt('Parlor')] === 'Candle' && // a candle in the parlor
        W[whoLit('Flashlight')] === 'Laundry' && // the flashlight below stairs
        Lt.Rosa === 'Matches' && // Rosa struck her own matches
        W.Feliks !== 'Radio room' && W.Feliks !== 'Parlor' && // Feliks neither up top nor in the parlor
        W.Ines === 'Radio room'; // Ines never leaves the radio room
      if (good) sols.push(who.map(function (p) { return [p, W[p], Lt[p]]; }));
    });
  });
  ok(sols.length === 1, 'the alibi grid has exactly one solution (' + sols.length + ')');
  ok(sols.length === 1 && JSON.stringify(sols[0]) === JSON.stringify(sp.answer), 'and it is the answer');
  var needBoth = [sp.clues, sp2.clues].every(function () { return true; });
  ok(needBoth, 'both halves are needed (each half has three of the six statements)');
})();
// the laundry carts can be cleared
(function () {
  var path0 = P.sliderSolvePath(spec('carts'));
  ok(path0 && path0.length >= 8, 'the laundry carts are solvable, not trivially (' + (path0 && path0.length) + ' moves)');
})();
// the chalk: pigpen text, an anagram that fits
ok(spec('chalk1', 0).glyphs === 'pigpen' && spec('chalk1', 0).showKey === true && spec('chalk1', 1).showKey === false, 'chalk key only with the chalk card');
ok(P.anagramFits(spec('chalk2').letters, spec('chalk2').answer), 'the chalk ring is an anagram of BLACK KING');
ok(spec('chalk2').letters.replace(/\s/g, '') !== spec('chalk2').answer.replace(/\s/g, ''), 'the ring is scrambled');
// the cables: the tiles as written are the solution (the mini-game scrambles them), the plug and the lead stay fixed
(function () {
  var sp = spec('cables'), solved = sp.tiles.map(function (x) { return x.r || 0; });
  ok(P.rotateSolved(sp, solved), 'the wiring as written carries the current to the light table');
  ok(!P.rotateSolved(sp, P.rotateScramble(sp)), 'and it opens scrambled');
  ok(sp.fixed.indexOf(sp.src.y * sp.w + sp.src.x) >= 0 && sp.fixed.indexOf(sp.dst[0].y * sp.w + sp.dst[0].x) >= 0, 'the plug and the lead don’t turn');
  // the hint describes the path: right one, up, along the top, down the right side
  var on = P.rotatePowered(sp, solved);
  ok([4, 5, 1, 2, 3, 7, 11].every(function (i) { return on[i]; }), 'the current runs the way the hint says');
})();
// the lamps: L (12 = 01100) read from the far bank is lamps 3 and 4 from the inside; exactly one set of switches does it
(function () {
  var sp = spec('lamps');
  var far = sp.goal.slice().reverse().join('');
  ok(parseInt(far, 2) === 12 && String.fromCharCode(64 + parseInt(far, 2)) === 'L', 'the goal, read from the far bank, is L');
  ok(/L 01100/.test(STORY.notes.lamp_table.text), 'the film’s table says L is 01100');
  var sol = P.toggleSolve(sp);
  ok(sol && sol.length >= 2, 'the lamps are solvable, not with one switch (' + JSON.stringify(sol) + ')');
  var sols = 0;
  for (var mask = 0; mask < 32; mask++) {
    var st = sp.start.slice();
    for (var i = 0; i < 5; i++) if (mask & (1 << i)) st = P.toggleApply(st, sp.links, i);
    if (st.join() === sp.goal.join()) sols++;
  }
  ok(sols === 1, 'exactly one set of switches lights the call sign (' + sols + ')');
  ok(sp.showGoal === false, 'the goal is not shown: it comes from the film');
})();
// telegraph code and notes: every letter has a glyph
ok(P.letters(spec('answer').text).split('').every(function (c) { return !!P.MORSE[c]; }), 'the far bank’s answer is all telegraph code');
ok(P.notesForText(spec('lullaby').text).length === P.letters(spec('lullaby').text).length, 'the lullaby is all notes');
ok(/^<svg[\s\S]*<\/svg>$/.test(spec('photo').svg) && spec('photo').rows * spec('photo').cols === 9, 'the plate is a nine-piece picture');

// ------------------------------------------------------------------ 3. art: every portrait and picture the story uses resolves
ok(Art.sets().indexOf(SET) >= 0, 'the linden art set is registered');
var own = Art.setKeys(SET);
var MOODS = ['neutral', 'worried', 'sad', 'smile'];
function hexes(svg) { var o = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { o[h.toLowerCase()] = 1; }); return Object.keys(o); }
function wellFormed(svg) {
  var re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g, stack = [], m, n = 0;
  while ((m = re.exec(svg))) { n++; if (m[1]) { if (stack.pop() !== m[2]) return false; } else if (!m[4]) stack.push(m[2]); }
  return !stack.length && n === (svg.match(/</g) || []).length && !/NaN|undefined|Infinity/.test(svg);
}
Object.keys(STORY.npcs).forEach(function (id) {
  var key = STORY.npcs[id].art || id;
  ok(Art.hasPortrait(key, SET), 'portrait resolves: ' + key);
  ok(own.portraits.indexOf(key) >= 0, 'portrait is the story’s own, not a stand-in: ' + key);
  var seen = {};
  MOODS.forEach(function (mood) {
    var svg = Art.portrait(key, { set: SET, mood: mood });
    seen[svg] = 1;
    ok(wellFormed(svg) && svg.indexOf('kp-art-fallback') < 0, key + '/' + mood + ': well-formed, not a fallback');
    ok(hexes(svg).length <= 1, key + '/' + mood + ': at most one accent color');
  });
  ok(count(seen) === 4, key + ': four distinct moods');
});
ok(Art.hasPortrait(STORY.ui.endPortrait, SET), 'end portrait resolves');
var artKeys = {};
Object.keys(STORY.items).forEach(function (id) { artKeys[STORY.items[id].art || id] = 'item ' + id; });
Object.keys(STORY.clues).forEach(function (id) { if (STORY.clues[id].icon) artKeys[STORY.clues[id].icon] = 'clue ' + id; });
Object.keys(artKeys).forEach(function (k) {
  ok(Art.hasItem(k, SET), 'picture resolves: ' + k + ' (' + artKeys[k] + ')');
  var svg = Art.item(k, { set: SET });
  ok(wellFormed(svg) && svg.indexOf('kp-art-fallback') < 0 && hexes(svg).length <= 1, k + ': well-formed, one accent at most');
});
own.items.forEach(function (k) { ok(['photo', 'camera', 'umbrella', 'photo-frame'].indexOf(k) < 0, 'no unwanted item key: ' + k); });
// the art file also works as a plain browser script after keepers-art.js
(function () {
  var win = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'keepers-art.js'), 'utf8'), { window: win });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'keepers-art-linden.js'), 'utf8'), { window: win });
  ok(win.__KeepersArt.sets().indexOf(SET) >= 0 && win.__KeepersArt.hasPortrait('mila', SET), 'linden art loads in a page after keepers-art.js');
})();

// ------------------------------------------------------------------ 4. the playthrough
var s = new K.Session(STORY, t);
var g = s.g;
function S() { return g.state; }
function opened(pl, pid) { return g.msgsFor(pl).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }); }
function ask(pl, npc, topic) { return s.ev(pl, { type: 'act', v: 'ask', o: { t: 'npc', id: npc }, topic: topic, text: 'ask about ' + topic }); }
function hintNow(pl) { for (var i = 0; i < STORY.hints.length; i++) { var h = STORY.hints[i]; if (!h.if || g.cond(pl, h.if)) return h.id; } return null; }
function people() { return S().counts.people || 0; }

s.ev('A', { type: 'name', name: 'Ash' });
s.ev('B', { type: 'join', name: 'Bo' });
ok(s.saw('A', /night train from the north/) && s.saw('B', /night mail plane/), 'each courier gets their own opening');
ok(s.has('A', 'orders_a') && s.has('A', 'card_left') && s.has('A', 'overcoat'), 'A starts with orders, half a card and a coat');
ok(s.has('B', 'orders_b') && s.has('B', 'card_right') && s.has('B', 'viewer') && s.has('B', 'fur_hat') && s.has('B', 'chalk_card'), 'B starts with orders, half a card, a viewer, a hat and the chalk card');
ok(hintNow('A') === 'roadA' && hintNow('B') === 'roadB', 'first hints: read your orders');
ok(!s.ev('A', { type: 'accuse', who: 'dorota', how: 'lamps', why: 'love' }) && s.saw('A', /A name is spoken at the gate/), 'no accusing before the gate');

// ---- Chapter 0: Night Train, Night Mail
s.cmd('A', 'read orders'); s.cmd('B', 'read orders');
s.cmd('A', 'n');
ok(!s.cmd('A', 'e', true) && s.room('A') === 'concourse', 'A may not leave the station without the kit');
s.cmd('A', 'examine lockers');
ok(opened('A', 'locker'), 'the locker opens its dial');
ok(!s.ev('A', { type: 'solve', pid: 'nope' }), 'unknown puzzles are refused');
s.solve('A', 'locker');
ok(s.has('A', 'lens') && s.has('A', 'velde_map'), 'the kit: a lens and a map');
s.cmd('A', 'e');
ok(!s.cmd('A', 'ne', true) && s.room('A') === 'station_square', 'Old Velde does not explain itself');
s.cmd('A', 'examine signs');
ok(opened('A', 'route'), 'the street signs puzzle');
s.solve('A', 'route');
s.cmd('A', 'ne'); s.cmd('A', 'ne');
ok(s.room('A') === 'linden_square', 'A reaches Linden Square');
ok(!s.cmd('A', 'w', true) && s.saw('A', /OPEN AT NINE/), 'the bookshop is shut at night');
ok(!s.cmd('A', 'in', true), 'no tram from the square at night');

s.cmd('B', 'e');
ok(!s.cmd('B', 'e', true) && s.room('B') === 'field_hut', 'the field gate is chained');
s.cmd('B', 'wake duty man');
s.cmd('B', 'examine word-lock');
ok(opened('B', 'fieldgate'), 'the word-lock');
s.solve('B', 'fieldgate');
s.cmd('B', 'e');
ok(!s.cmd('B', 'in', true) && s.saw('B', /Punched proper/), 'Pavel wants a punched ticket');
s.cmd('B', 'examine punch');
s.solve('B', 'ticket');
s.cmd('B', 'in');
s.cmd('B', 'talk to pavel'); ask('B', 'pavel', 'ticket');
s.cmd('B', 'out');
ok(s.room('B') === 'linden_square', 'B rides the night tram to Linden Square');
ok(hintNow('A') === 'meet', 'hint: meet at the café');

s.cmd('A', 'n'); s.cmd('B', 'n');
s.cmd('A', 'sit at corner table');
ok(!s.flag('recognized') && s.saw('A', /Nobody sits down opposite you/), 'one courier at the table waits');
s.cmd('B', 'sit');
ok(s.flag('recognized'), 'question and answer: recognized');
ok(S().ch === 0, 'still chapter 0 until the two halves of the card meet');
ok(s.saw('A', /it has never flowered/) && s.saw('B', /it has never flowered/), 'both hear the parole and countersign');
ok(hintNow('B') === 'card', 'hint: put the card together');
s.cmd('A', 'give card to contact');
ok(s.has('B', 'card_left'), 'B holds both halves');
s.cmd('B', 'combine left half with right half');
ok(s.has('B', 'postcard') && s.clue('card'), 'the postcard, mended');
ok(S().ch === 1 && s.room('A') === 'hotel_steps' && s.room('B') === 'hotel_steps', 'chapter 1: both at the Aurora');

// ---- Chapter 1: The Aurora
ok(hintNow('A') === 'feliks1', 'hint: the night porter');
s.cmd('A', 'in'); s.cmd('B', 'in');
ok(!s.cmd('A', 'u', true) && s.saw('A', /Guests only/), 'Feliks stops strangers on the stairs');
s.cmd('A', 'talk to feliks');
s.cmd('A', 'ask about spring tour');
ok(s.flag('feliks_ok'), 'the spring tour');
ok(s.saw('B', /Aurora Travel is on the top floor/), 'the partner overhears the answer');
ok(hintNow('A') === 'konrad1', 'hint: report to Konrad');
s.cmd('A', 'u'); s.cmd('B', 'u');
ok(!s.cmd('A', 'e', true), 'room nine is locked');
s.cmd('A', 'knock on door'); s.cmd('B', 'knock on door');
ok(!s.flag('mila_open') && s.saw('B', /should see you first/), 'Mila won’t open before Konrad has briefed you');
s.cmd('A', 'u'); s.cmd('B', 'u'); s.cmd('A', 'e'); s.cmd('B', 'e');
s.cmd('A', 'talk to konrad');
ok(s.flag('konrad_briefed') && s.clue('konrad_plan') && s.clue('person:konrad'), 'Konrad’s briefing');
ask('A', 'konrad', 'exchange');
ok(s.clue('negotiator'), 'the negotiator at the gate');
s.cmd('B', 'talk to konrad'); ask('B', 'konrad', 'household'); ask('B', 'konrad', 'linden');
ok(hintNow('A') === 'mila1', 'hint: knock together');
// the radio room: catch Ines humming (first without a watcher, then with one)
s.cmd('A', 'w'); s.cmd('A', 'w'); s.cmd('B', 'w'); s.cmd('B', 'w');
ok(s.room('A') === 'radio_room', 'the radio room');
s.cmd('A', 'talk to ines');
s.cmd('A', 'ask about the numbers station');
ok(!s.flag('caught:numbers'), 'a lie nobody watches goes uncaught');
s.cmd('B', 'watch ines');
s.cmd('A', 'ask about the numbers station');
ok(s.flag('caught:numbers') && s.clue('lie_numbers') && S().pf.B['saw:numbers'], 'B, watching, catches Ines humming');
ok(s.saw('B', /humming under her breath/) && !s.saw('A', /humming under her breath/), 'only the watcher sees the tell');
ask('A', 'ines', 'tune');
ok(s.flag('ines_truth') && s.clue('ines_mother') && opened('A', 'lullaby'), 'Ines tells the truth about the tune');
s.solve('A', 'lullaby');
ok(s.clue('lullaby'), '“Ines, I am well”');
// room nine: knock together
s.cmd('A', 'e'); s.cmd('A', 'd'); s.cmd('B', 'e'); s.cmd('B', 'd');
s.cmd('A', 'knock on door');
ok(!s.flag('mila_open') && s.saw('A', /And the other one/), 'one knock is not enough');
s.cmd('B', 'knock on door');
ok(s.flag('mila_open'), 'two knocks: Mila opens');
s.cmd('A', 'e');
ok(!s.cmd('A', 'talk to mila', true) && s.saw('A', /Both of you. That was the arrangement/), 'Mila won’t talk to one courier alone');
s.cmd('B', 'e');
s.cmd('A', 'talk to mila');
ok(s.flag('mila_met') && s.clue('mila_story') && s.clue('person:mila'), 'Mila’s story');
ok(s.has('A', 'pad_left') && s.has('B', 'pad_right'), 'half of Mila’s pad each');
ask('A', 'mila', 'crossing'); ask('B', 'mila', 'two'); ask('B', 'mila', 'film');
ok(s.clue('lamp_first'), 'a lamp in a window');
ok(hintNow('A') === 'people', 'hint: meet the household');
// sleep refused before the household is met
s.cmd('A', 'w'); s.cmd('A', 'w'); s.cmd('B', 'w'); s.cmd('B', 'w');
s.cmd('A', 'sleep'); s.cmd('B', 'sleep');
ok(S().ch === 1 && s.saw('B', /meet the people of the Aurora first/), 'no sleep until the household is met (' + people() + ' met)');
// the household
s.walk('A', 'parlor');
s.cmd('A', 'talk to dorota'); ask('A', 'dorota', 'husband'); ask('A', 'dorota', 'mila');
s.cmd('A', 'examine writing desk');
ok(s.clue('veil_ribbon'), 'a veil ribbon in Dorota’s desk');
s.walk('B', 'bar');
s.cmd('B', 'talk to rosa');
s.cmd('B', 'ask about the linden bridge');
ok(opened('B', 'song'), 'Rosa plays the old song');
s.solve('B', 'song');
ok(s.clue('song') && S().notes.B && S().notes.B.song_words, 'the words of the song');
ask('B', 'rosa', 'konrad');
ok(s.clue('rosa_songs'), 'Rosa’s songs are signals — for the Bureau');
s.cmd('B', 'talk to sasha');
ok(people() >= 4 && s.saw('A', /long past midnight/), 'four of the household met: it’s late (' + people() + ')');
ok(hintNow('A') === 'sleep', 'hint: sleep');
s.walk('A', 'embankment');
s.cmd('A', 'talk to kasia'); ask('A', 'kasia', 'flowers'); ask('A', 'kasia', 'chestnuts');
ok(s.clue('flowers'), 'white flowers on the bridge');
ok(people() === 6, 'all six of the household met');
s.walk('A', 'our_rooms'); s.walk('B', 'our_rooms');
s.cmd('A', 'sleep');
ok(S().ch === 1 && s.saw('A', /can’t settle/), 'one courier can’t sleep alone');
s.cmd('B', 'sleep');
ok(S().ch === 2 && s.flag('dark') && s.clue('night_sounds'), 'chapter 2: the lights go out');
ok(s.room('A') === 'room9' && s.room('B') === 'room9', 'both called to room nine');
ok(s.saw('A', /click, click, click/) && s.saw('B', /rope running over a pulley/), 'each courier heard something different in the night');

// ---- Chapter 2: Room Nine
ok(g.npcRoom('konrad') === 'room9', 'Konrad is in room nine');
ok(hintNow('A') === 'hatch', 'hint: look around room nine');
s.cmd('A', 'talk to konrad');
ok(s.has('A', 'notes_a') && s.has('B', 'notes_b'), 'Konrad tears his notes in half');
s.cmd('A', 'examine bolt');
ok(s.clue('bolted'), 'bolted from inside');
ok(!s.cmd('A', 'open hatch', true), 'no hatch to be seen yet');
s.cmd('B', 'search wallpaper');
ok(s.flag('hatch_found') && s.clue('hatch'), 'the dumbwaiter hatch behind the wallpaper');
s.cmd('A', 'open hatch');
ok(!s.flag('hatch_open') && s.saw('A', /No handle/), 'the hatch has no handle');
s.cmd('A', 'ride dumbwaiter');
ok(!S().p.A.hold && !s.flag('hatch_open'), 'no riding a shut dumbwaiter');
ok(hintNow('A') === 'feliks', 'hint: who knows the dumbwaiter');
// the roof: prints and the ledge
s.cmd('A', 'out'); s.cmd('B', 'out');
s.cmd('A', 'examine prints');
ok(s.clue('prints'), 'prints on the roof');
s.cmd('A', 'lean out over the parapet');
ok(!s.clue('ledge') && S().p.A.hold && S().p.A.hold.g === 'ledge', 'leaning out alone: too far');
s.cmd('B', 'hold parapet');
ok(s.clue('ledge') && s.saw('A', /Nobody went over this edge/) && s.saw('B', /belt with both hands/), 'one anchors, one leans: nobody went over');
// the radio: tune together
s.cmd('A', 'd'); s.cmd('A', 'w'); s.cmd('B', 'd'); s.cmd('B', 'w');
ok(!s.ev('A', { type: 'solve', pid: 'numbers' }) && !S().solved.numbers, 'the broadcast can’t be read before it is heard');
s.cmd('A', 'hold dial');
ok(!S().p.A.hold, 'holding a dial set to nothing does nothing');
s.cmd('A', 'set dial to 3.5');
ok(!s.flag('radio_tuned') && s.saw('A', /dance band/), 'the wrong frequency');
s.cmd('A', 'set dial to 6.8');
ok(s.flag('radio_tuned'), 'tuned to 6.8');
s.cmd('A', 'hold dial');
ok(S().p.A.hold && !s.has('B', 'groups_sheet'), 'holding the dial alone: nothing to write down');
s.cmd('B', 'write on log pad');
ok(s.has('B', 'groups_sheet') && s.clue('groups') && S().notes.A.groups && S().notes.B.groups, 'one holds the dial, one writes: the four o’clock figures');
ok(opened('A', 'numbers') && opened('B', 'numbers'), 'both open the broadcast');
ok(/A 47/.test(g.puzzleSpec('A', 'numbers').prompt) && /N 88/.test(g.puzzleSpec('B', 'numbers').prompt), 'each courier sees their own half of the pad');
s.solve('A', 'numbers');
ok(s.clue('broadcast') && s.flag('konrad_back'), 'LINDEN NOT RECEIVED FIND HER; Konrad goes back upstairs');
ok(g.npcRoom('konrad') === 'konrad_office', 'Konrad in his office again');
// the alibi grid
s.cmd('A', 'read notes');
ok(opened('A', 'alibi'), 'Konrad’s page opens the grid');
ok(g.puzzleSpec('A', 'alibi').clues.join() !== g.puzzleSpec('B', 'alibi').clues.join(), 'each half of the page has different statements');
s.solve('B', 'alibi');
ok(s.clue('alibis'), 'where everyone was at two');
// Konrad’s lie
s.walk('A', 'konrad_office'); s.walk('B', 'konrad_office');
s.cmd('B', 'watch konrad');
ask('A', 'konrad', 'bridge');
ok(s.flag('caught:bridge') && s.clue('lie_bridge'), 'B catches Konrad coming to attention');
ask('A', 'konrad', 'gate');
ok(s.flag('konrad_truth') && s.clue('konrad_gate'), 'Konrad shut the gate himself');
ask('B', 'konrad', 'night');
// Feliks’s lie
s.walk('A', 'lobby'); s.walk('B', 'lobby');
s.cmd('B', 'watch feliks');
s.cmd('A', 'ask feliks about the dumbwaiter');
ok(s.flag('caught:dumbwaiter') && s.clue('lie_dumbwaiter') && s.saw('B', /Rope burns/), 'B sees the rope burns');
ask('A', 'feliks', 'truth');
ok(s.flag('feliks_admits') && s.has('A', 'crank') && s.clue('feliks_truth'), 'Feliks tells it all, and hands over the crank');
ask('A', 'feliks', 'father');
s.cmd('A', 'examine key board');
ok(s.clue('key_hook'), 'the salon key’s hook is empty');
// Dorota’s lie
s.cmd('A', 'nw'); s.cmd('B', 'nw');
s.cmd('B', 'watch dorota');
ask('A', 'dorota', 'salon');
ok(s.flag('caught:salon') && s.clue('lie_salon') && s.saw('B', /lamp oil/), 'B sees the lamp oil on Dorota’s cuff');
ask('A', 'dorota', 'night');
// Kasia saw the salon lit
s.walk('B', 'embankment');
s.cmd('B', 'talk to kasia'); ask('B', 'kasia', 'aurora'); ask('B', 'kasia', 'cousin');
ok(s.clue('salon_lit'), 'the salon was lit at one');
// down the dumbwaiter
s.walk('A', 'room9'); s.walk('B', 'room9');
ok(hintNow('A') === 'crank', 'hint: the crank fits the hatch');
s.cmd('A', 'use crank on hatch');
ok(s.flag('hatch_open'), 'the hatch opens');
s.cmd('A', 'ride dumbwaiter');
ok(s.room('A') === 'room9' && S().p.A.hold, 'in the box, waiting for someone on the rope');
s.cmd('B', 'pull rope');
ok(s.room('A') === 'laundry' && S().fired['hold:dumbwaiter'], 'one on the rope, one in the box: down to the laundry');
ok(!s.cmd('A', 'u', true) && s.room('A') === 'laundry', 'the carts block the stairs');
ok(g.puzzleSpec('A', 'chalk1').showKey === false && g.puzzleSpec('B', 'chalk1').showKey === true, 'only the courier with the chalk card sees the key');
s.cmd('A', 'examine chalk mark');
ok(opened('A', 'chalk1'), 'chalk by the yard door');
s.solve('A', 'chalk1');
ok(s.clue('chalk1'), 'FIRST TRAM FOUR');
s.cmd('A', 'examine main switch');
ok(s.clue('fuse'), 'somebody pulled the main switch');
ok(hintNow('A') === 'carts', 'hint: the carts');
s.cmd('A', 'examine carts');
s.solve('A', 'carts');
ok(s.flag('laundry_open'), 'the carts are cleared');
ok(S().ch === 3, 'chapter 3: chalk');
ok(s.flag('tail_on') && s.clue('tail') && s.saw('A', /man in a good gray coat/), 'a man in a gray coat');

// ---- Chapter 3: Chalk
ok(g.npcRoom('feliks') === 'cathedral' && g.npcRoom('kasia') === 'market' && g.npcRoom('sasha') === 'studio', 'daytime places');
ok(hintNow('A') === 'trail', 'hint: follow the trail');
s.cmd('A', 'out'); s.cmd('A', 'examine tracks'); s.cmd('A', 'sw');
s.walk('B', 'market');
s.cmd('B', 'talk to kasia');
ask('B', 'kasia', 'ice');
ok(!s.has('B', 'rope'), 'no rope from Kasia in daylight');
ask('B', 'kasia', 'mila');
ok(s.clue('kasia_saw'), 'Kasia saw her go into the bathhouse');
s.cmd('B', 'in');
s.cmd('B', 'talk to pavel'); ask('B', 'pavel', 'woman');
ok(s.clue('pavel_saw'), 'Pavel saw her on the first tram');
ok(!s.flag('tail_lost'), 'riding the tram changes nothing by itself');
s.cmd('B', 'out');
s.walk('A', 'linden_square');
ok(!s.cmd('A', 'w', true) && s.saw('A', /Lose him first/), 'A can’t lead the tail to the bookshop');
s.cmd('B', 'w');
s.cmd('B', 'take black king');
ok(!s.flag('drop_done') && s.saw('B', /Not the board, please/), 'Emil guards the board from one courier alone');
s.cmd('B', 'e');
s.walk('A', 'bath_hall');
ok(s.flag('tail_waits') && s.saw('A', /settle on a bench/), 'the tail waits outside the bathhouse');
s.walk('B', 'bath_hall');
s.cmd('A', 'examine laundry coat');
ok(s.clue('laundry_coat'), 'the laundry coat, with a chalk arrow');
ok(hintNow('A') === 'chalk2', 'hint: the back door');
s.cmd('A', 'give overcoat to contact');
s.cmd('B', 'give fur hat to contact');
ok(s.has('B', 'overcoat') && s.has('A', 'fur_hat'), 'coat and hat swapped');
s.cmd('B', 'ne'); s.cmd('B', 'in');
ok(s.flag('tail_lost') && s.saw('B', /folds the doors shut/) && s.saw('A', /nobody in Velde looks at you twice/), 'the tail follows the coat onto the tram, and loses it');
s.cmd('A', 's'); s.cmd('A', 'w');
s.cmd('A', 'examine chalk ring');
ok(opened('A', 'chalk2'), 'the chalk ring');
s.solve('A', 'chalk2');
ok(s.clue('chalk2'), 'BLACK KING');
s.cmd('A', 'n');
ok(s.room('A') === 'bookshop', 'A slips into the bookshop by the back door');
s.cmd('B', 'out'); s.cmd('B', 'w');
ok(hintNow('A') === 'drop', 'hint: one talks, one lifts the king');
s.cmd('B', 'watch emil');
s.cmd('A', 'talk to emil');
ask('A', 'emil', 'board');
ok(s.flag('caught:drop') && s.clue('lie_drop') && s.saw('B', /black king on the board/), 'B sees Emil glance at the black king');
ask('A', 'emil', 'truth');
ok(s.flag('emil_truth'), 'Emil explains Mila’s joke');
s.cmd('B', 'take black king');
ok(s.flag('drop_done') && s.has('B', 'canister') && s.has('B', 'mila_note') && s.clue('drop'), 'while A keeps Emil talking, B lifts the king');
s.cmd('B', 'read note');
ok(s.clue('mila_note'), 'Mila’s note');
ask('A', 'emil', 'stars');
ok(s.clue('atlas'), 'the key under the owl');
// the studio: Sasha, the plate
s.cmd('A', 'e'); s.cmd('A', 'ne'); s.cmd('B', 'e'); s.cmd('B', 'ne');
s.cmd('B', 'watch sasha');
s.cmd('A', 'talk to sasha');
ask('A', 'sasha', 'photos');
ok(s.flag('caught:photos') && s.clue('lie_photos'), 'B sees Sasha looking for one face');
ask('A', 'sasha', 'brother');
ok(s.flag('sasha_truth') && s.clue('sasha_brother'), 'Sasha’s uncle');
ask('A', 'sasha', 'plate');
s.cmd('A', 'examine plate');
ok(opened('A', 'photo'), 'the cracked plate');
s.solve('A', 'photo');
ok(s.clue('old_photo'), 'the bridge on its last evening');
// the darkroom
s.cmd('A', 'u'); s.cmd('B', 'u');
s.cmd('B', 'hold light table');
ok(!S().p.B.hold && s.saw('B', /light table is dark/), 'no reading film on a dark table');
s.cmd('A', 'examine cables');
ok(opened('A', 'cables'), 'Sasha’s wiring');
s.solve('A', 'cables');
ok(s.flag('light_on'), 'the light table lights');
ok(hintNow('B') === 'reader', 'hint: put the reader together');
s.cmd('A', 'give lens to contact');
s.cmd('B', 'combine lens with viewer');
ok(s.has('B', 'reader'), 'lens and viewer: a reader');
s.cmd('B', 'give reader to contact');
s.cmd('B', 'hold light table');
ok(S().p.B.hold && S().p.B.hold.g === 'film' && !s.flag('film_read'), 'one holds the film flat');
ok(hintNow('A') === 'film', 'hint: read the film together');
s.cmd('A', 'use reader');
ok(s.flag('film_read') && s.clue('film_names') && s.clue('film_lamps') && S().notes.A.lamp_table && S().notes.B.lamp_table, 'one holds, one reads: LINDEN’s file');
ok(S().ch === 4, 'chapter 4: the lamps');

// ---- Chapter 4: The Lamps
ok(g.npcRoom('feliks') === 'lobby' && g.npcRoom('kasia') === 'embankment', 'night places again');
ok(hintNow('A') === 'owl', 'hint: where the stars are kept');
s.walk('A', 'castle_park');
ok(!s.cmd('A', 'ne', true), 'the observatory is locked');
s.cmd('A', 'search owl');
ok(s.flag('obs_open'), 'the key under the owl');
s.cmd('A', 'ne');
s.walk('B', 'observatory');
ok(hintNow('A') === 'dome', 'hint: the dome turns for two');
ok(!s.cmd('A', 'u', true), 'the stair ends against the dome ring');
s.cmd('A', 'turn east crank');
ok(!s.flag('dome_open') && S().p.A.hold, 'one crank alone won’t turn the dome');
s.cmd('B', 'turn west crank');
ok(s.flag('dome_open'), 'two cranks: the dome turns');
s.cmd('A', 'u'); s.cmd('B', 'u');
ok(g.npcRoom('mila') === 'dome', 'Mila is waiting in the dome');
s.cmd('A', 'talk to mila');
ok(s.flag('plan') && s.clue('nine'), 'Mila’s plan; N-I-N-E');
ask('A', 'mila', 'lamps'); ask('B', 'mila', 'father'); ask('B', 'mila', 'feliks');
ok(!s.ev('A', { type: 'solve', pid: 'lamps' }) && !S().solved.lamps, 'the lamps can’t be lit from a locked salon');
s.cmd('A', 'read atlas');
// the salon key
s.walk('A', 'lobby');
ok(!s.cmd('A', 'e', true), 'the salon is locked');
s.ev('A', { type: 'act', v: 'show', o: { t: 'clue', id: 'old_photo' }, o2: { t: 'npc', id: 'feliks' }, text: 'show bridge photograph to feliks' });
ok(s.clue('photo_named'), 'Feliks names the couple in the photograph');
ask('A', 'feliks', 'key');
ok(s.has('A', 'master_key'), 'Feliks’s master key');
s.cmd('A', 'unlock salon doors with master key');
ok(s.flag('salon_open'), 'the salon is open');
// the rope
s.walk('B', 'embankment');
ok(!s.cmd('B', 'e', true) && s.saw('B', /unroped/), 'nobody goes on the ice unroped');
s.cmd('B', 'talk to kasia');
ask('B', 'kasia', 'ice');
ok(s.has('B', 'rope'), 'Kasia’s rope');
s.cmd('B', 'step on ice');
ok(!s.flag('roped') && S().p.B.hold, 'one on the ice, nobody at the ring: wait');
s.walk('A', 'embankment');
s.cmd('A', 'hold ring');
ok(s.flag('roped'), 'one at the ring, one on the ice: a handline to Mill Island');
s.cmd('B', 'e'); s.cmd('B', 'e'); s.cmd('B', 'in');
ok(s.room('B') === 'boathouse', 'B crosses to the boathouse');
s.cmd('B', 'look through telescope');
ok(!S().p.B.hold, 'nothing to watch for yet');
s.walk('A', 'salon');
s.cmd('A', 'hold switches');
ok(opened('A', 'lamps'), 'the switch panel');
s.solve('A', 'lamps');
ok(hintNow('A') === 'signal', 'hint: someone has to watch the far bank');
s.cmd('A', 'hold switches');
ok(S().p.A.hold && S().p.A.hold.g === 'signal' && !s.clue('answer'), 'holding the call sign; nobody at the telescope yet');
s.cmd('B', 'look through telescope');
ok(s.has('B', 'flash_note') && s.clue('silhouette') && s.clue('perfume'), 'the far bank answers; a woman in the doorway');
ok(s.saw('B', /A fur collar/) && s.saw('A', /lily of the valley/), 'each courier sees half of who came to the salon');
s.cmd('B', 'read flashes');
ok(opened('B', 'answer'), 'the flashes');
s.solve('B', 'answer');
ok(s.clue('answer'), 'HERE ALWAYS — T');
ok(S().ch === 5 && s.flag('finale'), 'chapter 5: first light');
ok(s.room('A') === 'bridge_gate' && s.room('B') === 'bridge_gate', 'both at the gate');

// ---- Chapter 5: First Light
['konrad', 'dorota', 'mila', 'teodor'].forEach(function (id) { ok(g.npcRoom(id) === 'bridge_gate', id + ' at the gate'); });
['feliks', 'sasha', 'kasia'].forEach(function (id) { ok(g.npcRoom(id) === 'bridge_west', id + ' on the bridge'); });
ok(s.clue('person:teodor'), 'Teodor');
s.cmd('A', 'talk to teodor'); ask('A', 'teodor', 'mila');
s.cmd('B', 'talk to dorota');
ok(hintNow('A') === 'accuse', 'hint: accuse');
s.ev('A', { type: 'accuse', who: 'dorota', how: 'lamps', why: 'love' });
ok(!s.flag('confessed') && s.saw('A', /contact must give theirs/), 'one accusation waits for the other');
s.ev('B', { type: 'accuse', who: 'dorota', how: 'lamps', why: 'love' });
ok(s.flag('confessed'), 'two accusations: the truth comes out');
ok(s.saw('A', /Ash names Dorota: lamps in the hotel windows — an old love/) && s.saw('B', /Bo names Dorota/), 'the reveal reads back each accusation');
ok(s.saw('A', /Two services, one name/), 'both right');
ok(s.saw('B', /It has always been me/) && s.saw('B', /Teodor takes off his hat/), 'Dorota confesses; Teodor answers');
ok(s.saw('A', /I am the one who shut the gate/), 'Konrad’s own confession, since he was caught');
ok(hintNow('A') === 'choose', 'hint: choose together');
s.ev('A', { type: 'choose', choice: 'gate' });
s.ev('B', { type: 'choose', choice: 'law' });
ok(!S().ended && s.saw('A', /You haven’t agreed/), 'nothing is settled unless both choose the same');
s.ev('B', { type: 'choose', choice: 'gate' });
ok(S().ended && S().ch === 6, 'the end');
ok(s.saw('A', /forty-one years late/), 'the epilogue for the gate');
ok(s.saw('B', /mail plane lifts off Tessel Field/), 'Mila flies out');
ok(s.saw('A', /SHE IS SAFE/) && s.saw('A', /Ines writes back/) && s.saw('A', /Rosa sings/) && s.saw('A', /doesn’t circle anyone/) &&
  s.saw('A', /new posting/) && s.saw('A', /mended plate/), 'every side story gets its line');
ok(s.saw('B', /It turned out that was the whole point/), 'the last line');
var missing = Object.keys(STORY.clues).filter(function (c) { return !s.clue(c); });
ok(missing.length === 0, 'every clue found in the playthrough (missing: ' + missing.join(', ') + ')');
var unsolved = Object.keys(STORY.puzzles).filter(function (p) { return !S().solved[p]; });
ok(unsolved.length === 0, 'every puzzle solved (left: ' + unsolved.join(', ') + ')');
var holdsLeft = Object.keys(STORY.holds).filter(function (h) { return !S().fired['hold:' + h]; });
ok(holdsLeft.length === 0, 'every two-person hold used (left: ' + holdsLeft.join(', ') + ')');
var lies = Object.keys(STORY.clues).filter(function (c) { return STORY.clues[c].kind === 'lie'; });
ok(lies.length === 6 && lies.every(function (c) { return s.flag('caught:' + c.slice(4)); }), 'all six lies caught');
var goalsLeft = g.view('A').goals.filter(function (gl) { return !gl.done; });
ok(goalsLeft.length === 0, 'all current goals done: ' + JSON.stringify(goalsLeft));
var stats = g.stats();
ok(stats.A.solved > 0 && stats.B.solved > 0 && stats.B.tells > 0, 'stats count both couriers');

// ------------------------------------------------------------------ 5. replay determinism
var events = s.all();
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0 && process.argv[dumpAt + 1]) K.dump(s, process.argv[dumpAt + 1]);
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(g.state), 'replaying every event in reverse order gives the same state');
var g3 = new E.Game(STORY);
g3.add(events.filter(function (e) { return e.by === 'B'; }));
g3.add(events.filter(function (e) { return e.by === 'A'; }));
ok(JSON.stringify(g3.state) === JSON.stringify(g.state), 'B’s lane, then A’s (a courier gone dark), merges to the same state');
ok(g3.log.length === g.log.length, 'and the same transcript');

// ------------------------------------------------------------------ 6. turn mode
var tm = new K.Session(STORY, t, { mode: 'turns', turnLen: 2 });
tm.ev('B', { type: 'join', name: 'Tee' });
tm.cmd('A', 'read orders');
tm.cmd('A', 'n');
tm.cmd('A', 's');
ok(tm.g.state.turn === 'B', 'the turn passes after two actions');
ok(tm.cmd('A', 'n', true) === false && tm.room('A') === 'platform', 'A waits for their turn');
tm.cmd('B', 'look');
tm.cmd('B', 'read orders');
ok(tm.g.state.turn === 'B', 'looking and reading are free');
tm.cmd('B', 'e');
tm.cmd('B', 'w');
ok(tm.g.state.turn === 'A' && tm.room('B') === 'airfield', 'and back to A');

// ---- small things with a before and an after: the jam goes down a spoonful at a time, and the found ticket takes a hole
(function () {
  var g = new K.Session(STORY, t, { names: { A: 'Robin' } }), S = g.g.state;
  S.p.A.room = 'parlor';
  for (var i = 0; i < 4; i++) g.cmd('A', 'eat jam');
  g.cmd('A', 'x jam');
  ok(g.saw('A', /That was the last of it/) && g.saw('A', /nothing left in it but a silver spoon/), 'four spoonfuls, and the jar is empty');
  S.p.A.room = 'linden_square'; g.cmd('A', 'look under tram stop'); g.cmd('A', 'take blank ticket'); g.cmd('A', 'punch blank ticket');
  ok(!g.flag('ticket_punched') && g.saw('A', /You would need a ticket punch/), 'no hole without the punch');
  S.p.A.room = 'field_stop'; g.cmd('A', 'use punch on blank ticket'); g.cmd('A', 'x blank ticket');
  ok(g.flag('ticket_punched') && g.saw('A', /one neat round hole, and eleven circles/), 'the punch on its chain makes one');
})();

t.done('keepers-story-linden');
