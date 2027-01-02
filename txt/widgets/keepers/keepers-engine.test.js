/* Keepers engine + Ambry story tests: lint, a full two-player playthrough,
 * offline merges (replay determinism), turn mode and parser basics.
 * Run: node txt/widgets/keepers/keepers-engine.test.js   (exits non-zero on failure)
 * SPOILERS: the playthrough below is the solution of the mystery. */
'use strict';
var E = require('./keepers-engine.js');
var STORY = require('./keepers-story.js');
var VERBOSE = process.argv.indexOf('-v') >= 0;

var failures = 0, checks = 0;
function ok(c, msg) { checks++; if (!c) { failures++; console.error('FAIL: ' + msg); } }

// ------------------------------------------------------------------ helpers
function Session(opts) {
  this.g = new E.Game(STORY, Object.assign({ debug: true }, opts || {}));
  this.n = { A: 0, B: 0 };
  this.t = 1000;
  this.lanes = { A: [], B: [] };
}
Session.prototype.ev = function (pl, body, at) {
  var e = Object.assign({ by: pl, n: ++this.n[pl], t: at != null ? at : (this.t += 10) }, body);
  this.lanes[pl].push(e);
  this.g.add([e]);
  var good = this.g.results[pl + ':' + e.n];
  if (VERBOSE) this.g.log.filter(function (m) { return m.ev === pl + ':' + e.n && m.to === pl && m.k !== 'fx'; }).forEach(function (m) { console.log('   [' + pl + ' ' + m.k + '] ' + (m.npc ? m.npc + ': ' : '') + String(m.text).slice(0, 160).replace(/\n/g, ' / ')); });
  return good;
};
Session.prototype.cmd = function (pl, text, expectFail) {
  if (VERBOSE) console.log(pl + '> ' + text);
  var p = this.g.parse(pl, text);
  if (!p.ev) { ok(!!expectFail, pl + ' could not parse "' + text + '": ' + (p.error || JSON.stringify(p))); return false; }
  var good = this.ev(pl, p.ev);
  if (!expectFail) ok(good, pl + ' "' + text + '" was refused: ' + this.last(pl));
  return good;
};
Session.prototype.solve = function (pl, pid) { var good = this.ev(pl, { type: 'solve', pid: pid }); ok(good && this.g.state.solved[pid], pl + ' could not solve ' + pid); };
Session.prototype.last = function (pl) { var m = this.g.msgsFor(pl).filter(function (x) { return x.k !== 'fx'; }); return m.slice(-3).map(function (x) { return x.text; }).join(' | ').slice(0, 300); };
Session.prototype.saw = function (pl, re) { return this.g.msgsFor(pl).some(function (m) { return re.test(m.text); }); };
Session.prototype.room = function (pl) { return this.g.state.p[pl].room; };
// Walk room by room (typing directions), over any exits the player may use now.
Session.prototype.walk = function (pl, roomId) {
  var st = this.g.state, story = STORY, from = st.p[pl].room, self = this;
  if (from === roomId) return;
  var prev = {}, q = [from], seen = {}; seen[from] = 1;
  while (q.length) {
    var r = q.shift(), ex = story.rooms[r].exits || {};
    Object.keys(ex).forEach(function (d) {
      var x = ex[d], to = typeof x === 'string' ? x : x.to;
      if (seen[to]) return;
      if (typeof x === 'object' && x.if) { var save = st.p[pl].room; st.p[pl].room = r; var okx = self.g.cond(pl, x.if); st.p[pl].room = save; if (!okx) return; }
      seen[to] = 1; prev[to] = [r, d]; q.push(to);
    });
  }
  if (!prev[roomId]) { ok(false, pl + ' has no way from ' + from + ' to ' + roomId); return; }
  var path = [], cur = roomId;
  while (cur !== from) { path.unshift(prev[cur][1]); cur = prev[cur][0]; }
  path.forEach(function (d) { self.cmd(pl, d); });
  ok(this.room(pl) === roomId, pl + ' walked to ' + roomId + ' (at ' + this.room(pl) + ')');
};
Session.prototype.go = function (pl, roomId) {
  var name = STORY.rooms[roomId].name;
  var good = this.ev(pl, { type: 'go', to: roomId, text: 'go to ' + name });
  ok(good && this.room(pl) === roomId, pl + ' could not travel to ' + roomId + ' (at ' + this.room(pl) + '): ' + this.last(pl));
};
Session.prototype.has = function (pl, item) { return this.g.state.items[item] === pl; };
Session.prototype.flag = function (f) { return !!this.g.state.flags[f]; };
Session.prototype.clue = function (c) { return !!this.g.state.clues[c]; };
Session.prototype.all = function () { return this.lanes.A.concat(this.lanes.B); };

// ------------------------------------------------------------------ 1. lint
var errs = E.lint(STORY);
errs.forEach(function (e) { console.error('lint: ' + e); });
ok(errs.length === 0, 'story lints clean (' + errs.length + ' errors)');
ok(Object.keys(STORY.rooms).length >= 45, 'at least 45 rooms');
ok(Object.keys(STORY.npcs).filter(function (k) { return STORY.npcs[k].suspect; }).length >= 6, 'at least six suspects');
ok(Object.keys(STORY.puzzles).length >= 18, 'many puzzles');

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

// ------------------------------------------------------------------ 2. the whole story, two players
var s = new Session();
var A = 'A', B = 'B';
ok(s.saw(A, /Three days ago/), 'A gets an opening');
ok(s.g.msgsFor(A).some(function (m) { return m.k === 'room' && m.room === 'old_road'; }), 'A sees the first room');

// Prologue: neither can get far alone.
s.cmd(A, 'read letter');
ok(s.saw(A, /FOR THE FERRY/), 'A reads their letter');
s.cmd(A, 'n');
s.cmd(A, 'n', true);
ok(s.room(A) === 'milestone', 'milestone blocks A');
s.ev(B, { type: 'join', name: 'Bea' });
ok(s.g.state.p.B.joined && s.g.state.p.B.name === 'Bea', 'B joins with a name');
ok(s.saw(B, /last ferry/), 'B gets an opening');
s.cmd(B, 'x letter');
s.cmd(B, 'ring bell');
ok(s.g.msgsFor(B).some(function (m) { return m.k === 'puzzle' && m.pid === 'ferrybell'; }), 'bell opens the ferry puzzle');
s.solve(B, 'ferrybell');
s.cmd(B, 'n');
s.cmd(B, 'step on stones');
s.solve(B, 'stones');
s.cmd(B, 'n');
ok(s.room(B) === 'gate', 'B reaches the gate');
s.cmd(A, 'turn rings');
s.solve(A, 'milestone');
s.cmd(A, 'n');
s.solve(A, 'birches');
s.cmd(A, 'n');
ok(s.room(A) === 'gate', 'A reaches the gate');
s.cmd(A, 'touch west stone');
ok(!s.flag('gate_open'), 'one hand does not open the gate');
s.cmd(B, 'touch east stone');
ok(s.flag('gate_open') && s.g.state.ch === 1, 'two hands open the gate; chapter 1');
ok(s.room(A) === 'guest_rooms' && s.room(B) === 'guest_rooms', 'both wake in the guest rooms');

// Chapter 1: the Mayor, Ansel, the keepers.
s.cmd(A, 'd'); s.cmd(A, 'e');
s.cmd(B, 'd'); s.cmd(B, 'e');
// What is typed to somebody is put to them, in whatever words; what is a command stays one.
var typed = function (x) { var p = s.g.parse(A, x); return p.ev ? p.ev.v + '|' + (p.ev.o ? p.ev.o.id : '') + '|' + (p.ev.x || '') : 'error'; };
ok(typed('who are you?') === 'ask|beatrix|you', 'a question with “you” in it goes to the only one there: ' + typed('who are you?'));
ok(typed('the law') === 'error', 'but no more than that, before one talks to her: ' + typed('the law'));
s.cmd(A, 'talk to beatrix');
['the law', 'What is the oldest law?', 'tell me about the law', 'whats the law'].forEach(function (x) { ok(typed(x) === 'ask|beatrix|the law of two witnesses', '“' + x + '” asks her about the law: ' + typed(x)); });
ok(typed('What about Ansel?') === 'ask|beatrix|ansel', 'about somebody: ' + typed('What about Ansel?'));
['can I have the key', 'why did you lie to me?', 'is the tower open'].forEach(function (x) { ok(/^ask\|beatrix\|./.test(typed(x)), '“' + x + '” is for her: ' + typed(x)); });
['look', 'go west', 'examine desk', 'where is the bell', 'thank you', 'wait', 'i', 'help me'].forEach(function (x) { ok(!/^ask/.test(typed(x)), '“' + x + '” is still a command: ' + typed(x)); });
ok(s.has(A, 'press_a') && s.has(B, 'press_b'), 'press passes for both');
s.cmd(A, 'ask about the law');
ok(s.saw(B, /oldest law/), 'B overhears the answer in the same room');
s.walk(A, 'square');
s.cmd(A, 'n', true); // tower base: Jonas not yet
s.walk(A, 'square');
s.cmd(A, 'nw'); s.cmd(A, 'n');
s.cmd(A, 'talk to ansel');
s.cmd(A, 'ask about things found in books');
s.cmd(B, 'w'); s.cmd(B, 'w'); // town hall → square
s.cmd(B, 'talk to clementine');
s.cmd(B, 'ask about help');
s.walk(A, 'square');
s.cmd(A, 'turn crank');
s.cmd(B, 'catch bucket');
ok(s.flag('profile:clementine'), 'the well needs two');
// Bram
s.cmd(A, 'n'); s.cmd(A, 'u'); s.cmd(A, 'u');
s.cmd(A, 'talk to bram'); s.cmd(A, 'ask about the pendulum case');
// Maud's tea: each almost-remembers something different
s.walk(B, 'book_row'); s.cmd(B, 'w');
s.cmd(B, 'talk to maud'); s.cmd(B, 'ask about tea'); s.cmd(B, 'drink tea');
ok(s.g.state.notes.B && s.g.state.notes.B.tea_b, 'B gets their own tea memory');
// Wren
s.walk(A, 'square'); s.cmd(A, 'se'); s.cmd(A, 'e');
s.cmd(A, 'talk to wren'); s.cmd(A, 'ask about signs');
s.solve(A, 'rainsigns');
ok(s.has(A, 'rain_card'), 'Wren gives her rain code');
s.cmd(A, 'ask about where did you come from');
var profiles = s.g.state.counts.profiles || 0;
ok(profiles >= 5, 'five keepers met by now (' + profiles + ')');
ok(s.flag('dusk'), 'dusk falls');
// asking twice does not count twice
s.cmd(A, 'ask about where did you come from');
ok((s.g.state.counts.profiles || 0) === profiles, 'profiles are counted once');
s.go(A, 'bookbarn'); s.walk(B, 'bookbarn');
s.cmd(A, 'talk to ansel');
ok(s.has(A, 'almanac') && s.has(B, 'weather_book'), 'Ansel gives each a different book');
ok(s.room(A) === 'guest_rooms' && s.room(B) === 'guest_rooms', 'walked back to the guest rooms');
s.cmd(A, 'd', true);
ok(s.room(A) === 'guest_rooms', 'locked in for the night');
s.cmd(A, 'read almanac'); s.cmd(B, 'read weather book');
ok(s.g.state.notes.A.ansel_a && s.g.state.notes.B.ansel_b, 'each reads their own note');
s.cmd(A, 'sleep');
ok(s.g.state.ch === 1, 'one sleeper is not enough');
s.cmd(B, 'sleep');
ok(s.g.state.ch === 2, 'chapter 2: the morning after');
ok(s.saw(A, /single lantern/) && s.saw(B, /whistling/), 'each noticed something different in the night');

// Chapter 2: the tower.
s.walk(A, 'tower_base'); s.walk(B, 'tower_base');
s.cmd(A, 'search ansel'); s.cmd(A, 'search ansel');
ok(s.clue('corner') && s.has(A, 'tower_key'), 'torn corner and tower key');
s.cmd(A, 'u'); s.cmd(A, 'study footprints');
ok(s.clue('prints'), 'footprints');
s.cmd(A, 'u'); s.cmd(A, 'u');
s.walk(B, 'belfry');
s.cmd(A, 'hold rail');
s.cmd(B, 'reach scrap');
ok(s.has(B, 'wool_scrap') && s.clue('scrap'), 'the reacher gets the scrap');
s.walk(A, 'tower_base'); s.walk(B, 'tower_base');
s.cmd(B, 'watch jonas');
s.cmd(A, 'talk to jonas');
s.cmd(A, 'ask about last night');
ok(s.flag('caught:jonas_night') && s.clue('lie_jonas_night'), 'B catches Jonas’s tell while A asks');
s.cmd(A, 'ask about last night');
ok(s.flag('jonas_admits'), 'Jonas admits it once caught');
s.cmd(B, 'take button');
ok(s.has(B, 'jonas_button'), 'B finds the button');
ok(s.g.state.ch === 3, 'chapter 3');

// Chapter 3: keys, Margit, the attic, the ledger, the clock.
s.walk(A, 'key_hall');
s.cmd(A, 'give tower key to pell');
ok(s.has(A, 'pell_key'), 'Pell gives the key that found its lock');
s.walk(B, 'keeping_steps');
s.cmd(B, 'talk to beatrix');
ok(s.has(B, 'mayor_key'), 'Beatrix gives her key');
s.walk(A, 'keeping_steps');
s.cmd(A, 'unlock right lock');
s.cmd(B, 'unlock left lock');
ok(s.flag('kh_open'), 'two keys open the Keeping House');
s.cmd(A, 'in');
s.cmd(B, 'in', true);
ok(s.room(B) === 'keeping_steps', 'one at a time');
s.cmd(B, 'read catalog');
s.cmd(A, 'examine glass bells');
ok(s.saw(A, /1689/), 'the glass bells have years');
s.cmd(A, 'open lectern');
s.solve(A, 'lectern');
s.cmd(A, 'read book of arrivals');
ok(s.clue('arrivals'), 'Book of Arrivals');
s.cmd(A, 'out');
s.walk(A, 'earring_shop');
s.cmd(A, 'talk to margit', true);
s.cmd(A, 'show book of arrivals to margit');
ok(s.flag('margit_open'), 'Margit opens up for the Book of Arrivals');
s.cmd(A, 'ask about last night');
ok(s.clue('margit_story'), 'Margit tells what she heard');
s.walk(B, 'glove_shop');
s.cmd(A, 'pull cord'); s.cmd(B, 'pull cord');
ok(s.flag('attic_open'), 'the sisters’ attic opens with two cords');
s.cmd(A, 'u'); s.cmd(A, 'open trunk'); s.cmd(A, 'take lantern');
ok(s.has(A, 'lantern_ida'), 'the damp lantern');
s.cmd(A, 'd'); s.cmd(A, 'talk to ida'); // now in glove shop with B
s.cmd(B, 'read ledger');
ok(s.flag('ledger_read') && s.clue('ledger_entry'), 'B reads the ledger while A keeps Ida busy');
s.cmd(B, 'search glove wall');
s.solve(B, 'glovewall');
s.cmd(B, 'combine grey glove with scrap');
ok(s.clue('glove_match'), 'glove matches scrap');
s.cmd(A, 'bye');
// The clock.
s.walk(A, 'clock_room'); s.cmd(A, 'talk to bram'); s.cmd(A, 'ask about why did the clock stop');
s.walk(A, 'lamp_shed'); s.cmd(A, 'talk to jonas'); s.cmd(A, 'ask about bram’s key');
ok(s.has(A, 'windkey'), 'Jonas returns the winding key');
s.cmd(A, 'take oil can');
s.walk(A, 'clock_room'); s.cmd(A, 'wind clock');
ok(s.flag('wound') && s.g.state.ch === 4, 'chapter 4: the clock runs');

// Chapter 4: the hour behind.
s.walk(B, 'clock_room');
s.cmd(B, 'in');
ok(s.room(B) === 'pendulum_case', 'B in the case');
s.cmd(A, 'set clock to 11:15');
ok(s.clue('past_slip') && s.g.state.pf.B['past:slip'], 'B sees Ansel hide the slip');
s.cmd(A, 'set clock to 11:20');
s.cmd(A, 'set clock to 11:40');
s.cmd(A, 'set clock to 11:45');
s.cmd(A, 'set clock to midnight');
ok(s.clue('past_woman') && s.clue('past_bells'), 'B sees the visitor and the bells');
s.cmd(B, 'out');
s.cmd(B, 'search beam');
ok(s.has(B, 'slip') && s.g.state.ch === 5, 'chapter 5: Ansel’s slip');

// Chapter 5: the oak, the tin, the Index, the halves of page 61.
s.walk(A, 'oak_south'); s.walk(B, 'oak_south');
s.cmd(A, 'read names');
s.cmd(B, 'n'); s.cmd(B, 'read names'); s.cmd(B, 's');
ok(s.saw(A, /Twelve names/) && s.saw(B, /Seven names/), 'count the names on both sides');
s.cmd(B, 'hold trunk');
s.cmd(A, 'climb oak');
ok(s.has(A, 'tin'), 'the climber gets the tin');
s.cmd(A, 'open tin');
s.solve(A, 'tin');
ok(s.has(A, 'index'), 'the Index');
s.cmd(A, 'read index');
s.solve(A, 'index');
ok(s.clue('index_key'), 'the Index decoded');
// top half from Beatrix: catch her in the lie while the other asks
s.walk(A, 'mayor_office'); s.walk(B, 'mayor_office');
s.cmd(B, 'watch beatrix');
s.cmd(A, 'talk to beatrix');
s.cmd(A, 'ask about what was in ansels hand');
ok(s.flag('caught:beatrix_page'), 'B catches Beatrix’s tell');
s.cmd(A, 'ask about what was in ansels hand');
ok(s.has(A, 'page_top'), 'Beatrix gives up the top half');
// bottom half: the weir
s.walk(A, 'millrace'); s.walk(B, 'weir');
s.cmd(A, 'use oil can on wheel');
s.cmd(A, 'turn wheel');
s.cmd(B, 'reach into weir');
ok(s.has(B, 'bottle'), 'the reacher frees the bottle');
s.cmd(B, 'open bottle');
s.cmd(B, 'put bottle in clamp');
s.cmd(A, 'n');
s.cmd(A, 'pull cork'); s.cmd(B, 'pull cork');
ok(s.flag('bottle_open'), 'two hands on the cork');
var holder = s.has(A, 'page_bottom') ? A : B, other = holder === A ? B : A;
ok(s.has(holder, 'page_bottom'), 'someone has the bottom half');
s.cmd(other, s.has(other, 'page_top') ? 'give top half to partner' : 'look');
s.cmd(holder, 'combine top half with bottom half');
ok(s.clue('page61') && s.has(holder, 'page61'), 'page 61 mended');
// the tune, for the record
s.walk(A, 'bandstand'); s.cmd(A, 'talk to tamsin'); s.cmd(A, 'ask about last night'); s.cmd(A, 'play chimes');
s.solve(A, 'lullaby');
s.cmd(A, 'e'); s.cmd(A, 'whistle to wren');
ok(s.clue('tune_ida'), 'Wren knows the tune');
// the bells
s.walk(A, 'belfry'); s.walk(B, 'belfry');
s.cmd(A, 'pull great rope'); s.cmd(B, 'pull small rope');
ok(s.flag('finale') && s.room(A) === 'square' && s.room(B) === 'square', 'the bells call everyone to the square');
ok(s.g.npcRoom('ida') === 'square' && s.g.npcRoom('wren') === 'square', 'the keepers gather');

// Finale: accusations may differ.
s.ev(A, { type: 'accuse', who: 'ida', how: 'struggle', why: 'wren' });
ok(!s.flag('confessed'), 'one accusation is not enough');
s.ev(B, { type: 'accuse', who: 'jonas', how: 'pushed', why: 'map' });
ok(s.flag('confessed'), 'two accusations: the truth comes out');
ok(s.saw(B, /You were lost/), 'both hear Ida');
s.ev(A, { type: 'choose', choice: 'story' });
s.ev(B, { type: 'choose', choice: 'all' });
ok(!s.g.state.ended, 'nothing is printed unless both sign the same');
s.ev(B, { type: 'choose', choice: 'story' });
ok(s.g.state.ended && s.g.state.ch === 6, 'the end');
ok(s.saw(A, /Wren goes home/) && s.saw(A, /Margit and Ida speak again/), 'epilogue with a side story');
var st = s.g.stats();
ok(st.A.solved > 0 && st.B.solved > 0 && st.ms > 0, 'stats');
var goalsLeft = s.g.view(A).goals.filter(function (gl) { return !gl.done; });
ok(goalsLeft.length === 0, 'all current goals done: ' + JSON.stringify(goalsLeft));

// ------------------------------------------------------------------ 3. replay determinism + offline merge
var events = s.all();
// --dump <file>: the playthrough as event bodies in play order (for the browser end-to-end test).
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0) {
  var bodies = events.slice().sort(E.order).map(function (e) { var o = {}; for (var k in e) if (k !== 'n' && k !== 't') o[k] = e[k]; return o; });
  require('fs').writeFileSync(process.argv[dumpAt + 1], JSON.stringify(bodies));
}
var g2 = new E.Game(STORY);
g2.add(events.slice().reverse());
ok(JSON.stringify(g2.state) === JSON.stringify(s.g.state), 'replaying all events (any order) gives the same state');
var g3 = new E.Game(STORY);
var half = events.filter(function (e) { return e.by === 'A'; });
g3.add(half);
g3.add(events.filter(function (e) { return e.by === 'B'; }));
ok(JSON.stringify(g3.state) === JSON.stringify(s.g.state), 'A’s lane then B’s lane (an offline partner) merges to the same state');
ok(g3.log.length === s.g.log.length, 'and the same transcript');

// Offline play: B keeps playing while A is gone; their events land in A's past.
var o = new Session();
o.ev('B', { type: 'join', name: 'Bo' });
var bEvents = [];
['x letter', 'ring bell'].forEach(function (c) { var p = o.g.parse('B', c); bEvents.push(Object.assign({ by: 'B', n: ++o.n.B, t: 1500 + bEvents.length }, p.ev)); });
o.t = 2000; o.cmd('A', 'read letter'); o.cmd('A', 'n');
var r = o.g.add(bEvents);
ok(r.full === true, 'late events trigger a full replay');
ok(o.room('A') === 'milestone', 'A’s own progress survives the merge');

// ------------------------------------------------------------------ 4. turn mode
var tm = new Session({ mode: 'turns', turnLen: 2 });
tm.ev('B', { type: 'join', name: 'Tee' });
tm.cmd('A', 'n');
tm.cmd('A', 'n', true); // blocked exit still costs nothing? it is refused, so no turn used
tm.cmd('A', 's');
ok(tm.g.state.turn === 'B', 'turn passes after two actions');
ok(!tm.cmd('B', 'look', false) === false, 'free actions are allowed anytime');
ok(tm.cmd('A', 'n', true) === false, 'A must wait for their turn');

// ------------------------------------------------------------------ 5. parser and suggestions
var p = new Session();
p.ev('B', { type: 'join', name: 'Pip' });
ok(p.g.parse('A', 'frobnicate').unknownVerb, 'unknown verbs are reported');
ok(p.g.parse('A', '"hello there"').ev.type === 'chat', 'quotes chat');
ok(p.g.parse('A', 'map').ui === 'map', 'map opens the map');
ok(p.g.suggest('A', 'ta').some(function (x) { return x.insert === 'take ' || x.insert === 'talk to '; }), 'verb completion');
ok(p.g.chips('A').length > 0, 'chips for an empty prompt');

// ------------------------------------------------------------------ 6. one-player stories
// A tiny story for one: nobody else joins, so talking, signaling and handing things over are
// refused in voice, and the accusation and the last choice close with the one player alone.
var SOLO = {
  id: 'solo-t', title: 'Alone', players: 1,
  start: { A: 'hall' },
  rooms: { hall: { name: 'Hall', desc: 'A hall.', exits: { n: 'study' } }, study: { name: 'Study', desc: 'A study.', exits: { s: 'hall' }, items: ['key'] } },
  items: { key: { name: 'key', desc: 'A key.' } },
  accuse: { reveal: [{ if: 'chose_none', say: 'unused' }, { say: 'The truth comes out.', do: 'set:revealed' }] },
  choices: { options: [{ id: 'keep', label: 'Keep it' }, { id: 'burn', label: 'Burn it' }], done: { say: 'It is done.', do: 'end' } },
  ui: { soloChat: 'You talk to the walls.', accuseSolo: 'You write it down.' }
};
ok(E.lint(SOLO).length === 0, 'the solo story lints: ' + E.lint(SOLO).join('; '));
ok(E.players(SOLO) === 1 && E.isSolo(SOLO), 'players 1 with no bot is solo');
ok(!E.isSolo({ players: 1, bot: { rules: [{ cmd: 'look' }] } }), 'players 1 with a bot is not solo');
ok(E.players({}) === 2 && !E.isSolo({}), 'stories are for two unless they say otherwise');
ok(E.lint(Object.assign({}, SOLO, { players: 5 })).some(function (x) { return /players/.test(x); }), 'players must be 1 to 4');
ok(E.lint(Object.assign({}, SOLO, { holds: { door: { a: 'hall', b: 'study' } } })).some(function (x) { return /holds/.test(x); }), 'a solo story may not need two pairs of hands');
var so = { g: new E.Game(SOLO, { mode: 'turns' }), n: 0 };
so.ev = function (body) { var e = Object.assign({ by: 'A', n: ++this.n, t: 1000 + this.n }, body); this.g.add([e]); return this.g.results['A:' + e.n]; };
so.saw = function (re) { return this.g.msgsFor('A').some(function (m) { return re.test(m.text); }); };
ok(so.g.state.solo === true && so.g.state.mode === 'free', 'a solo game is solo, never in turns');
ok(so.g.view('A').solo === true, 'the view says solo');
ok(so.ev({ type: 'chat', text: 'hello?' }) === false && so.saw(/talk to the walls/), 'chat is refused in the story’s voice');
ok(so.ev({ type: 'ping', what: 'here' }) === false && so.saw(/no one with you/), 'signals are refused');
ok(so.ev(so.g.parse('A', 'n').ev) === true, 'walking works');
ok(so.ev(so.g.parse('A', 'take key').ev) === true, 'taking works');
ok(so.ev({ type: 'give', item: 'key', to: 'B' }) === false && so.saw(/no one with you/), 'giving is refused');
ok(so.ev({ type: 'send', item: 'key' }) === false, 'sending is refused');
ok(so.ev({ type: 'accuse', who: 'x', how: 'y', why: 'z' }) === true && so.saw(/You write it down/) && so.saw(/The truth comes out/) && so.g.state.flags.revealed, 'one accusation reveals the truth');
ok(so.ev({ type: 'choose', choice: 'burn' }) === true && so.g.state.flags['chose:burn'] && so.g.state.ended, 'one choice closes the case');
ok(!so.g.state.p.B.joined, 'nobody else ever joined');

// ------------------------------------------------------------------ writing on things
// what is written on a thing is marked as writing, and ends where the telling takes up again
var DS = { npcs: { gus: { name: 'Gus' } } }, it = { name: 'rota' };
function writing(t) { var d = E.docOf(DS, it, t); return d && t.slice(d.at, d.end); }
var rota = 'The night rota, in Gus’s careful capitals:\nMON — GUS\nTUE — GUS\nAnd at the bottom, underlined twice:\n“NOBODY TOUCHES THE CAKE.”';
ok(writing(rota) === 'MON — GUS\nTUE — GUS', 'a line of prose that leads into more ends the writing: ' + JSON.stringify(writing(rota)));
ok(E.docOf(DS, it, rota).hand === 'gus', 'the hand is the writer’s');
var log = 'Rune’s log, in his square hand:\n“0300 — sent. 0310 — a boat.”\nAfter that, nothing.';
ok(writing(log) === '“0300 — sent. 0310 — a boat.”', 'a quoted writing ends at its closing quote: ' + JSON.stringify(writing(log)));
var plain = 'A card in green ink:\nRULE ONE: be kind.\nRULE TWO: be quick.';
ok(writing(plain) === 'RULE ONE: be kind.\nRULE TWO: be quick.', 'short labels inside the writing are part of it: ' + JSON.stringify(writing(plain)));
ok(writing('The label reads “FOR THE NEW PARTNERS — WITH LOVE”.') === 'FOR THE NEW PARTNERS — WITH LOVE', 'a quoted label is writing');
ok(E.docOf(DS, it, 'Gus says: “Hello there, both of you.”') === null, 'somebody talking is not writing');
ok(E.docOf(DS, { doc: false }, rota) === null, 'a thing can say it has no writing');
var plate = 'Under it is a plate:\nA PERSON, AWAKE: 23\nTHE GARDEN: 8\nThere’s thick dust on the glass.';
var pd = E.docOf(DS, { docEnd: ['No such words', 'There’s thick dust'] }, plate);
ok(plate.slice(pd.at, pd.end) === 'A PERSON, AWAKE: 23\nTHE GARDEN: 8' && plate.slice(pd.post) === 'There’s thick dust on the glass.', 'a thing can say where the telling takes up again');
ok(/dust on the glass\.$/.test(writing(plate)), 'and otherwise the writing goes on to the end');

// ------------------------------------------------------------------ an evening: a clock you can test, wait by and turn back
var EV = {
  id: 'evening', players: 1, title: 'Evening', start: { A: 'hall' }, clock: { step: 5 },
  rooms: {
    hall: { name: 'Hall', nouns: 'hall', desc: 'A hall.', exits: { n: 'bar' } },
    bar: { name: 'Bar', nouns: 'bar', desc: 'A bar.', exits: { s: 'hall' } }
  },
  items: { box: { name: 'box', nouns: 'box', verbs: { open: [{ say: 'It opens.' }] } } },
  npcs: {
    ada: { name: 'Ada', nouns: 'ada', desc: 'Ada.', loc: [{ if: 'clock>=20:00 clock<21:00', room: 'hall' }, { if: 'clock>=21:00', room: 'bar' }] }
  },
  clues: { c1: { kind: 'thing', title: 'One' }, c2: { kind: 'thing', title: 'Two' } },
  puzzles: { th: { title: 'What happened', spec: { kind: 'deduce', words: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B', if: 'clue:c2' }] } } },
  chapters: [{ title: 'One', clock: '19:00', until: '00:30', date: '1929-12-31', intro: 'Seven.' }],
  evening: { events: [
    { id: 'song', at: '21:00', to: '21:40', room: 'bar', label: 'The song' },
    { id: 'dark', at: '20:10', label: 'The lights go', if: 'saw_dark' }
  ] },
  triggers: [
    { id: 'dark', if: 'clock>=20:10 !saw_dark', do: 'set:saw_dark', say: 'The lights go out.' },
    { id: 'late', if: 'clock>=00:10', do: 'rewind clr:saw_dark clue:c1', say: 'It is seven o’clock again.', repeat: true }
  ]
};
ok(E.lint(EV).length === 0, 'an evening lints clean: ' + E.lint(EV).join('; '));
ok(E.lint(Object.assign({}, EV, { evening: { events: [{ id: 'x', label: 'x', at: '9', room: 'nowhere' }] } })).length === 2, 'lint finds a bad hour and a bad room');
ok(E.lint(Object.assign({}, EV, { triggers: [{ id: 'x', if: 'clock>9', do: 'until:nine theory:nope', say: 'x' }] })).length === 3, 'lint finds a bad clock, a bad until and an unknown theory');
var en = { g: new E.Game(EV, { debug: true, world: false }), n: 0, t: 1000 };
en.cmd = function (x) { var p = this.g.parse('A', x), from = this.g.log.length; this.last = p.error || ''; if (p.ev) { this.g.add([Object.assign({ by: 'A', n: ++this.n, t: this.t += 10 }, p.ev)]); this.last = this.g.log.slice(from).map(function (m) { return m.text; }).join(' | '); } return this.last; };
en.now = function () { return this.g.clock().time; };
ok(en.now() === '19:00' && en.g.cond('A', 'clock=19:00') && !en.g.cond('A', 'clock>19:00') && en.g.cond('A', 'clock<00:10'), 'it is seven, and past midnight is still to come');
en.cmd('wait');
ok(en.now() === '19:05', 'a wait takes a step: ' + en.now());
ok(/lights go out/.test(en.cmd('wait until something happens')) === false && /Ada arrives/.test(en.last) && en.now() === '20:00', 'waiting for something stops when somebody comes: ' + en.now() + ' ' + en.last);
ok(/lights go out/.test(en.cmd('wait until nine')) && en.now() === '20:10', 'a wait is cut short by what happens: ' + en.now());
ok(en.g.evening('A').events.map(function (e) { return e.id; }).join() === 'dark,song', 'the evening fills in with what you have seen');
ok(/Ada heads north/.test(en.cmd('wait until quarter past nine')) && en.now() === '21:15', 'told an hour, you sit through a leaving: ' + en.now() + ' ' + en.last);
ok(en.last.split('Ada').length === 2, 'and it is told once: ' + en.last);
ok(en.g.evening('A').events[1].on === true && en.g.evening('A').to === 1470, 'the song is on, and the evening runs to half past midnight');
ok(en.g.evening('A').events.every(function (e) { return !(e.past && e.on) && (e.to == null || e.past === (e.to <= en.g.evening('A').now)); }), 'what has run its time is past, to the minute');
ok(/gone by|until when/i.test(en.cmd('wait until banana')), 'nonsense is asked about: ' + en.last);
en.cmd('n'); ok(en.now() === '21:20', 'walking takes a step');
ok(/seven o’clock again/.test(en.cmd('wait until quarter past midnight') || '') || /seven o’clock again/.test(en.cmd('wait until ten past twelve')), 'midnight comes: ' + en.last);
ok(en.now() === '19:00' && en.g.state.clues.c1 && !en.g.state.flags.saw_dark, 'and it is seven again, with what you know: ' + en.now());
en.cmd('s'); ok(en.now() === '19:05', 'the evening goes on from there: ' + en.now());
var words = function () { return en.g.puzzleSpec('A', 'th').words.map(function (w) { return w.id; }).join(); };
ok(words() === 'a', 'only the words you know are on the table');
en.g._withCtx('A', { by: 'A', n: 99, t: 9999 }, function (ctx) { ctx.act('clue:c2 theory:th theory:th until:22:00 until:20:00'); });
ok(words() === 'a,b' && en.g.theories().join() === 'th' && en.g.cond('A', 'theory:th'), 'a clue brings its word, and a theory is offered');
ok(en.g.log.filter(function (m) { return m.k === 'puzzle' && m.theory; }).length === 1, 'once');
ok(en.now() === '22:00', 'the clock can be moved on, never back: ' + en.now());

// ---- what is set apart in a text (*read the note*): a whole command can be tapped, a part of one is there to be read
['look', 'n', 'north', 'go in', 'i', 'read writ', 'take lamp', 'ask Dorcas about a room', 'use the key on the door', 'go to the kitchenette', 'talk to Mabel', 'watch Gus', '"hello', 'hint', 'accuse', 'signal', 'push dresser.', 'sleep'].forEach(function (c) { ok(E.isOrder(c) === true, '“' + c + '” is a whole command'); });
['', 'I', 'take', 'examine', 'read', 'send', 'show', 'give', 'talk to', 'go to', 'ask', 'ask Dorcas about', 'use one thing on', 'show something', 'say hello', 'do nothing', 'the lamp', 'Copy the invite link', '"hello…'].forEach(function (c) { ok(E.isOrder(c) === false, '“' + c + '” is not one'); });

console.log((failures ? 'FAILED ' + failures + ' of ' : 'keepers-engine: ok — ') + checks + ' checks');
process.exit(failures ? 1 : 0);
