/* Tests for "Midnight at the Meridian" (keepers-story-meridian.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-meridian.test.js [-v] [--dump file.json]
 * One player and one evening, over and over, with the story's own world loaded. Lint and shape;
 * wording; every puzzle proved to have exactly one answer; the whole story played with commands
 * that can be tapped, checking after every step that the hint and the Notes agree, and carrying
 * out what the last tier of every hint says in a copy of the game; the last evening with each of
 * the five people who can be made to remember, and all three endings; what goes back at seven
 * o'clock and what does not; players who tap about at random and then do only what the hints say;
 * everything looked at and everybody asked, evening after evening; replays; the brain teasers and
 * the mysteries; the art and the drawn rooms (skipped, and said so, while there is no art file). */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-meridian.js');
require('./keepers-world.js');
require('./keepers-world-meridian.js');
var WORLD = (globalThis.__KeepersWorlds || {}).meridian || { rooms: {} };
var M = require('./keepers-mini.js'), GP = require('./keepers-games.js')._pure;
var AUDIO = require('./keepers-audio.js')._defs;
var RECORDED = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'tools', 'keepers-sfx', 'sfx.json'), 'utf8'));

var t = K.tester(), ok = t.ok, A = 'A';
var plain = function (x) { return JSON.parse(JSON.stringify(x)); };
var range = function (n) { var o = []; for (var i = 0; i < n; i++) o.push(i); return o; };
var BAD = /undefined|NaN|\[object|\bnull\b|\[\[|\]\]|  +|\.\.(?!\.)|\s[.,;](?!\.)|\b(run|puzzle|clue|set|give|take):\w/;

// ------------------------------------------------------------------ 0. lint and shape
var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs), feats = Object.keys(STORY.features);
var puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
(function () {
  var errs = E.lint(STORY); ok(errs.length === 0, 'lint: ' + errs.join(' | '));
  // conditions that the linter does not know about: put them where it does look
  var more = [{ id: 'accuse', if: STORY.accuse.if }, { id: 'choices', if: STORY.choices.if }];
  STORY.mysteries.forEach(function (m) { if (m.if) more.push({ id: 'my:' + m.id, if: m.if }); more.push({ id: 'myd:' + m.id, if: m.done }); });
  STORY.riddles.forEach(function (r) { if (r.if) more.push({ id: 'rid:' + r.id, if: r.if }); });
  STORY.goals.forEach(function (g) { more.push({ id: g.id, if: g.when, done: g.done }); ok(g.text.length <= 100 || g.id === 'light0' || /[.?] /.test(g.text.slice(0, 80)), 'the goal ' + g.id + ' says what to do in its first two lines'); });
  var e2 = E.lint(Object.assign({}, STORY, { goals: more })); ok(e2.length === 0, 'the other conditions lint: ' + e2.join(' | '));

  ok(STORY.id === 'meridian' && STORY.players === 1 && !STORY.bot && STORY.title === 'Midnight at the Meridian', 'id, title, one player and nobody else');
  ok(STORY.selfWatch === true, 'the player can catch a lie alone');
  ok(STORY.kicker && STORY.kicker.length <= 60 && STORY.blurb && STORY.blurb.length > 80, 'kicker (≤ 60) and blurb');
  ok(!/lisle|\brail\b|wrench|penhallow|minnow|murder|push|leonie|winds?\b/i.test(STORY.blurb + STORY.kicker), 'the blurb doesn’t give it away');
  ok(rooms.length === 13 && items.length === 27 && npcs.length === 7 && puzzles.length === 13, 'rooms ' + rooms.length + ', things ' + items.length + ', people ' + npcs.length + ', puzzles ' + puzzles.length);
  ok(clues.length >= 90, 'clues: ' + clues.length);
  ok(clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; }).length === 7, 'seven lies to catch');
  ok(Object.keys(STORY.areas).length === 3, 'three areas');
  ok(STORY.choices.options.map(function (o) { return o.id; }).join() === 'strike,stop,wind' && STORY.choices.options.every(function (o) { return typeof STORY.epilogues[o.id] === 'string'; }), 'three endings, each with an epilogue');
  ok(STORY.keepsake.keeper === 'Keeper of Last Dances' && STORY.keepsake.label.length < 110 && /^</.test(STORY.keepsake.svg), 'a keepsake for the shelf');

  // seven chapters, all of one evening
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  ok(STORY.chapters.length === 7, 'an opening, five chapters and an epilogue');
  STORY.chapters.forEach(function (c, i) {
    ok(c.title && typeof c.sub === 'string', 'chapter ' + i + ' has a title and a sub');
    ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music exists: ' + c.music);
    ok(/^(dawn|day|dusk|night)$/.test(c.time) && HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a time of day, a clock and a date');
    if (i < 6) ok(c.date === '1929-12-31' && c.clock === '19:00', 'chapter ' + i + ' begins at seven, on the same evening');
  });
  ok(STORY.calendar.length >= 3 && STORY.calendar.every(function (d) { return YMD.test(d.date) && !!d.label; }), 'a calendar of days that matter');

  rooms.forEach(function (id) {
    var r = STORY.rooms[id], w = WORLD.rooms[id] || {};
    ok(Array.isArray(r.pos) && r.pos.length === 2 && STORY.areas[r.area], id + ': pos and area');
    ok(!!AUDIO.AMB[r.amb], id + ': ambience exists (' + r.amb + ')');
    ok(!!r.nouns && !!r.noexit && !!(r.listen || w.listen) && !!(r.smell || w.smell), id + ': nouns, noexit, something to hear and to smell');
    ok(Array.isArray(r.desc) && r.desc.length >= 2, id + ': its description changes');
    Object.keys(r.exits).forEach(function (d) { var x = r.exits[d]; ok(!!STORY.rooms[typeof x === 'string' ? x : x.to], id + ': the way ' + d + ' leads somewhere'); });
  });
  var names = {};
  items.forEach(function (id) {
    var it = STORY.items[id], n = String(it.name).toLowerCase();
    ok(!names[n], 'item name is unique: ' + n); names[n] = 1;
    ok(!!it.nouns && !!it.desc && /^mer_/.test(it.art || ''), id + ': nouns, desc, a picture of its own');
  });
  npcs.forEach(function (id) {
    var n = STORY.npcs[id];
    ok(!!n.about && !!n.about.age && !!n.about.role, id + ': a character card');
    ok(!!n.greet && Object.keys(n.topics).length >= 8, id + ': greets, and has eight things to say or more');
    ok(!!STORY.clues['person:' + id], id + ': a card on the board');
    ok(n.here == null || typeof n.here === 'string', id + ': “here” is plain text');
  });
  puzzles.forEach(function (p) {
    var pz = STORY.puzzles[p], sp = pz.spec;
    ok(M.kinds.indexOf(sp.kind) >= 0 && !!sp.prompt && sp.prompt.length > 30, p + ': a real kind (' + sp.kind + '), with its rules on the card');
    ok(!!pz.title && pz.hints && pz.hints.length === 3 && pz.hints.every(Boolean), p + ': a title and three hint tiers');
    ok(!!pz.solve || !!pz.rules, p + ': something happens');
  });
  STORY.hints.forEach(function (h) { ok(h.tiers.length === 3 && h.tiers.every(Boolean), 'hint ' + h.id + ' has three tiers'); });
  ok(STORY.hints[STORY.hints.length - 1].if == null, 'a catch-all hint comes last');
  // the evening: one timetable, in order, in rooms that there are
  var last = '';
  STORY.evening.events.forEach(function (e) { ok(!!STORY.rooms[e.room] && !!e.label && (!e.to || e.to > e.at), 'the evening: ' + e.id); ok(e.at <= '24:00' && e.at >= '19:00', e.id + ' is this evening'); last = e.at > last ? e.at : last; });
  ok(last === '24:00', 'and it ends at midnight');
})();

// ------------------------------------------------------------------ 1. wording: American, clean, original
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-meridian.js'), 'utf8');
var WSRC = fs.readFileSync(path.join(__dirname, 'keepers-world-meridian.js'), 'utf8');
(function () {
  // what a player may type is left out: “spanner” is understood here, and never said
  var prose = (SRC + '\n' + WSRC).replace(/\b(nouns|also): *'(?:[^'\\]|\\.)*'/g, '');
  ['colour', 'colours', 'coloured', 'grey', 'greyer', 'centre', 'travelled', 'traveller', 'favour', 'favourite', 'honour', 'neighbour', 'neighbours', 'metre', 'metres', 'litre', 'litres', 'theatre', 'realise', 'realised', 'recognise', 'recognised', 'organise', 'apologise', 'programme', 'tyre', 'kerb',
    'torch', 'jewellery', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
    'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'pavement', 'queue', 'jumper', 'amongst', 'afterwards', 'spoilt', 'dreamt', 'leant', 'leapt', 'smelt', 'waistcoat', 'cheque', 'lorry', 'petrol', 'railway', 'luggage van', 'tin opener',
    'odour', 'labour', 'behaviour', 'armour', 'marvellous', 'travelling', 'woollen', 'practise', 'practised', 'practising', 'moustache', 'grandad', 'mum', 'forwards', 'backwards', 'upwards', 'downwards', 'sceptical', 'fulfil', 'enrol', 'spanner', 'hob', 'fortnight', 'draught', 'whisky', 'tidbit of', 'autumn'].forEach(function (w) {
    var m = new RegExp('(?:^|[\\s“‘(—>])' + w + '(?=[\\s.,;!?”’)…<])', 'i').exec(prose);
    ok(!m, 'American spelling and words: no “' + w + '”' + (m ? ': ' + prose.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\n/g, ' ') : ''));
  });
  // no names borrowed from the other stories
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).join(' ').toLowerCase().split(/\s+/);
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story(-.*)?\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-meridian.js'; }).forEach(function (f) {
    var other; try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) {
      String(other.npcs[id].name || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2 && !/^(the|father|mother|miss|mrs\.?|mr\.?|dr\.?|old|young|sir|captain)$/.test(w); }).forEach(function (w) { ok(mine.indexOf(w) < 0, 'no name borrowed from ' + f + ': ' + w); });
      ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id);
    });
  });
  // it also loads as a plain browser script
  var win = {}; vm.runInNewContext(SRC, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.meridian && win.__KeepersStories.meridian.id === 'meridian', 'registers window.__KeepersStories.meridian');
  // every sound is one that the page can play
  var used = {}; ((SRC + WSRC).match(/sfx:[a-z0-9]+|\{fx:[a-z0-9]+\}/g) || []).forEach(function (x) { used[x.replace(/^sfx:|^\{fx:|\}$/g, '')] = 1; });
  Object.keys(used).forEach(function (n) { ok(!!AUDIO.SFX[n] || !!RECORDED[n], 'the sound “' + n + '” exists'); });
  ok(used.rewind && used.elevator && used.plug, 'the clock running backward, the elevator and the switchboard are heard');
})();

// ------------------------------------------------------------------ 2. every puzzle has exactly one answer
(function () {
  var P = STORY.puzzles, sp, r;
  // the switchboard: four lines, a plug each, and one that has been dead since Friday
  sp = P.switchboard.spec;
  ok(sp.left.length === 4 && sp.right.length === 5 && sp.left.every(function (l) { return sp.right.some(function (x) { return x.id === sp.answer[l.id]; }); }), 'switchboard: every line goes somewhere');
  ok(Object.keys(sp.left.reduce(function (o, l) { o[sp.answer[l.id]] = 1; return o; }, {})).length === 4 && !sp.left.some(function (l) { return sp.answer[l.id] === 'laundry'; }), 'switchboard: all different, and nobody is put through to the laundry');
  // who was where: one way that fits what everybody said, and one person on the gallery
  r = GP.alibiSolve(P.alibi.spec, 3);
  ok(r.length === 1, 'alibi: one way only (' + r.length + ')');
  ok(r[0] && Object.keys(r[0]).filter(function (k) { return r[0][k] === 'gallery'; }).sort().join() === 'lisle@t20,lisle@t30', 'alibi: Miss Lisle on the gallery, and nobody else');
  // the drawer: five pins, each in its turn
  sp = P.drawer.spec;
  (function () {
    var st = GP.lockNew(sp), n = 0;
    ok(sp.order.slice().sort().join() === '0,1,2,3,4' && sp.pins.length === 5 && sp.pins.every(function (x) { return x > 0.15 && x < 0.9; }), 'drawer: five pins that can be reached');
    while (GP.lockBinds(sp, st) >= 0 && n++ < 9) { var i = GP.lockBinds(sp, st); ok(GP.lockRelease(sp, st, i, sp.pins[i]) === 'set', 'drawer: pin ' + (i + 1) + ' sets'); }
    ok(n === 5, 'drawer: five turns of it');
  })();
  // the two halves: crooked at first, and at home in one place
  sp = P.silhouette.spec;
  ok(!GP.overlayOff(sp, sp.start).ok && GP.overlayOff(sp, { x: 0, y: 0, r: 0 }).ok && ![90, 180, 270].some(function (a) { return GP.overlayOff(sp, { x: 0, y: 0, r: a }).ok; }), 'silhouette: starts crooked, and fits one way up');
  // the night-spring: every way that turns it, without a wheel that does nothing
  sp = P.nightspring.spec;
  r = GP.gearSolve(sp, 400).filter(function (s) { return Object.keys(s).every(function (k) { var c = Object.assign({}, s); delete c[k]; return !GP.gearTrain(sp, c).ok; }); });
  ok(r.length === 1, 'nightspring: one way to hang the wheels (' + r.length + ')');
  // the sherry: two fingers, out of nine, five and four
  r = GP.pourSolve(P.sherry.spec);
  ok(r && r.length >= 4 && r.length <= 9, 'sherry: ' + (r && r.length) + ' pours');
  ok(P.sherry.spec.goal.any === 2 && ![9, 5, 4, 5 - 4, 9 - 5, 9 - 4].some(function (x) { return x === 2; }), 'sherry: not to be had in one or two');
  // the ball: a hand slides, once
  sp = P.reel.spec;
  ok([6, 7, 8].every(function (i) { return GP.filmFind(sp, i, 257, 141, {}) === 0; }) && [0, 3, 5, 9].every(function (i) { return GP.filmFind(sp, i, 257, 141, {}) == null; }) && GP.filmFind(sp, 7, 60, 60, {}) == null, 'reel: the right place, in the right pictures');
  // the photograph: three things, each where it is
  sp = P.photograph.spec;
  ok(sp.finds.length === 3, 'photograph: three things to find');
  sp.finds.forEach(function (f) { ok((GP.lensFind(sp, f.x, f.y, {}) || {}).id === f.id, 'photograph: ' + f.id + ' can be found where it is'); });
  // the trays: one way to the back of the dial
  r = GP.beamSolve(P.mirrors.spec, 3); ok(r.n === 1, 'mirrors: one way only (' + r.n + ')');
  // the theories: every blank takes one word, no word is offered twice, and there are wrong ones
  ['accident', 'y1909', 'tonight', 'loop'].forEach(function (p) {
    var spec = P[p].spec, blanks = GP.deduceBlanks(spec), ids = {}, texts = {};
    ok(GP.deduceWrong(spec, GP.deduceAnswer(spec)) === 0, p + ': its own answer is right');
    spec.words.forEach(function (w) { ok(!ids[w.id] && !texts[w.text], p + ': one word, once: ' + w.id); ids[w.id] = texts[w.text] = 1; });
    blanks.forEach(function (b) { var bl = spec.blanks[b], fits = spec.words.filter(function (w) { return w.t === bl.t; }); ok(typeof bl.a === 'string' && ids[bl.a] && fits.length >= 2, p + ': blank ' + b + ' has one right word among ' + fits.length); });
    ok(spec.words.length >= blanks.length * 1.5, p + ': ' + blanks.length + ' blanks, ' + spec.words.length + ' words');
  });
})();

// ------------------------------------------------------------------ 3. playing it
var OFFERED = 0, WAITED = {}, DATED = {}, GOAL_HOURS = {
  plates: ['19:30', 'ballroom'], hear: ['21:00', 'ballroom'], seein: ['24:00', 'terrace'], closet: ['21:15', 'corridor'], folded: ['22:50', 'bar'], bethere: ['23:50', 'lobby'],
  tray: ['21:15', 'corridor'], room12: ['21:15', 'corridor'], ashes: ['22:00', 'lounge'], hide: ['21:20', 'works'], tenTo: ['23:50', 'works']
};
var HINTS_SEEN = {}, FOLLOWED = {}, MYST = {}, ASKED = {}, LOOKED = {}, HELD = {};
var FREE_HINT = /^(afterwards|wheels|sheknows|striking|any)$/;      // these speak of where you are, not of a goal
function loopsOf(g) { return g.state.counts.loops || 0; }
function hintOf(g) { return STORY.hints.filter(function (x) { return !x.if || g.cond(A, x.if); })[0]; }
function openGoals(g) { return g.view(A).goals.filter(function (x) { return !x.done; }).map(function (x) { return x.id; }); }
function roomCmd(r) { return 'go to the ' + String(STORY.rooms[r].name).replace(/^The /, '').toLowerCase(); }
// a copy of a game, to try things in. (tools/keepers-vo/lines.js replays the games of this file to find what can be said
// aloud, step by step; it knows them by their story, so the hundreds of copies go by another one.)
var COPY = Object.assign({}, STORY);
function twin(g) {
  var h = Object.create(E.Game.prototype); Object.keys(g).forEach(function (k) { h[k] = g[k]; });
  h.it = plain(g.it); h.events = g.events.slice(); h.ids = Object.assign({}, g.ids); h.state = plain(g.state); h.log = g.log.slice(); h.results = Object.assign({}, g.results); h.raw = COPY;
  return h;
}
function act(g, ev) { ev = Object.assign({ by: A }, ev); ev.n = g.events.length + 1; ev.t = 10 * ev.n + 1000; g.add([ev]); return g.results[A + ':' + ev.n]; }
function lastWords(g) { return g.msgsFor(A).filter(function (m) { return m.k !== 'fx' && m.k !== 'cmd'; }).slice(-1).map(function (m) { return m.text; })[0]; }
// “wait until …”, as often as it takes: things happen on the way
function late(t) { var m = /^(\d+):(\d+)$/.exec(t); return m ? (+m[1] < 12 ? +m[1] + 24 : +m[1]) * 60 + +m[2] : 0; }   // of an evening: midnight comes after eleven
function waitOut(g, c, say) {
  var L = loopsOf(g), C = g.state.ch, k = 0, p = g.parse(A, c), un = p.ev && p.ev.until;
  while (p.ev && p.ev.until === un && k++ < 16) {
    say(p.ev, c); if (loopsOf(g) !== L || g.state.ch !== C || g.state.ended || !un || un === 'something' || late(g.clock().time) >= late(un)) return;
    p = g.parse(A, c);
  }
}
// Do what the last tier of a hint says, in a copy: every *command* must be understood and accepted, and get somewhere.
function follow(g0, h, label) {
  var g = twin(g0), cards = function () { return g.msgsFor(A).filter(function (m) { return m.k === 'puzzle'; }).length; }, before = cards(), L = loopsOf(g), ch = g.state.ch;
  var part = h.tiers[2].split(/\. (?:Or|Then)\b|, or | \(|\. \(/)[0], cmds = (part.match(/\*[^*]+\*/g) || []).map(function (c) { return c.slice(1, -1); });
  if (!cmds.length) { ok(!!STORY.puzzles[h.id.replace(/_over$/, '')] || /^(decide|name|whyagain|afterwards)$/.test(h.id), label + ': hint ' + h.id + ' without a command is for a card or a choice: ' + h.tiers[2]); return; }
  for (var i = 0; i < cmds.length; i++) {
    var c = cmds[i], p = g.parse(A, c);
    if (!p.ev && p.ui) return;                        // “accuse” opens the banner
    ok(!!p.ev, label + ': hint ' + h.id + ', “' + c + '” is understood: ' + (p.error || '')); if (!p.ev) return;
    if (p.ev.type === 'go' && p.ev.to === g.state.p.A.room) continue;
    if (p.ev.type === 'act' && p.ev.v === 'wait') { waitOut(g, c, function (ev) { act(g, ev); }); continue; }
    if (p.ev.v === 'ask') {
      var q = twin(g), about = String(p.ev.x).toLowerCase().replace(/^about /, ''), who = /^ask (\w+)/i.exec(c)[1]; OFFERED++;
      if (!q.state.p.A.talking) act(q, q.parse(A, 'talk to ' + who).ev);
      ok(q.chips(A).some(function (x) { return x.insert.indexOf('ask about ') === 0 && x.insert.indexOf(about) > 0; }), label + ': hint ' + h.id + ', “' + c + '”: the question is one of those on offer: ' + q.chips(A).map(function (x) { return x.label; }).join(', '));
    }
    if (!act(g, p.ev)) { ok(false, label + ': hint ' + h.id + ', “' + c + '” is refused: ' + lastWords(g)); return; }
  }
  var now = hintOf(g);
  ok(now.id !== h.id || now.tiers[2] !== h.tiers[2] || cards() > before || loopsOf(g) !== L || g.state.ch !== ch, label + ': doing what hint ' + h.id + ' says gets you on: ' + h.tiers[2]);
}

function Run(label, quiet, from) {
  this.label = label; this.quiet = !!quiet; this.marks = {}; this.lines = [];
  if (from) {
    var s = from.s, x = this.s = Object.create(K.Session.prototype);
    x.story = STORY; x.t0 = t; x.g = twin(s.g); x.n = { A: s.n.A, B: 0 }; x.t = s.t; x.lanes = { A: s.lanes.A.slice(), B: [] };
    this.at = x.g.msgsFor(A).length; if (!quiet) x.g.raw = STORY;
  } else { this.s = new K.Session(STORY, t, { mode: 'solo', names: { A: 'Robin' } }); this.at = 0; }
  this.g = this.s.g; this.loops = loopsOf(this.g);
  if (!from) this.track();
}
Run.prototype.mark = function (name) { this.marks[name] = new Run(name, true, this); };
Run.prototype.from = function (name, label, quiet) { return new Run(label, quiet !== false, this.marks[name]); };
// After every step: clean text; the hint belongs to an open goal; every hint is tried out once, the first time that it says so.
Run.prototype.track = function () {
  var g = this.g, ms = g.msgsFor(A), self = this, fresh = ms.slice(this.at); this.at = ms.length;
  fresh.forEach(function (m) { if (m.k !== 'fx' && m.k !== 'cmd') ok(!BAD.test(String(m.title || '') + '\n' + String(m.text || '')), self.label + ': clean text: ' + String(m.text).slice(0, 110)); });
  STORY.mysteries.forEach(function (x) { if (!MYST[x.id] && (!x.if || g.cond(A, x.if))) MYST[x.id] = g.state.ch + 1; });
  if (loopsOf(g) !== this.loops) {
    this.loops = loopsOf(g);
    ok(g.state.p.A.room === 'lobby' && g.clock().time === '19:00', this.label + ': seven o’clock, on the doormat (' + g.clock().time + ' ' + g.state.p.A.room + ')');
    ok(!!g.state.flags.al_lisle || fresh.some(function (m) { return m.npc === 'abel' && m.text === 'You’ll be the new night clerk. You’re in luck. It’s only the one night.'; }), this.label + ': and Abel says what he always says');
    ok(g.state.items.clockkey === A, this.label + ': the clock key is in your pocket');
  }
  if (g.state.ended || this.quiet) return;
  var h = hintOf(g), id = h.id.replace(/_over$/, ''), goals = openGoals(g); HINTS_SEEN[h.id] = 1;
  // an hour that a goal names stands in the timetable, with the room: one tap to go there, one to wait
  var eve = g.evening(A).events, self = this;
  goals.forEach(function (q) {
    var w = GOAL_HOURS[q]; if (!w) return; DATED[q] = 1;
    ok(eve.some(function (e) { return e.hour === w[0] && e.room === w[1]; }), self.label + ' ' + g.clock().time + ': ' + q + ' at ' + w[0] + ' is in the timetable (' + eve.map(function (e) { return e.hour; }).join(' ') + ')');
  });
  ok(eve.every(function (e, i) { return !eve.some(function (z, j) { return j > i && z.hour === e.hour && z.room === e.room; }); }), this.label + ' ' + g.clock().time + ': no hour stands there twice (' + eve.map(function (e) { return e.id; }).join(' ') + ')');
  ok(FREE_HINT.test(id) || goals[goals.length - 1] === id && goals.indexOf(id) === goals.length - 1, this.label + ' ' + g.clock().time + ' ' + g.state.p.A.room + ': hint ' + h.id + ' belongs to the goal the bar shows, the last one that is open (open: ' + goals.join(', ') + ')');
  ok(h.id !== 'any' || !goals.length, this.label + ' ' + g.clock().time + ' ' + g.state.p.A.room + ': there is a better hint for ' + goals.join(', '));
  if (!FOLLOWED[h.id + h.tiers[2]]) {
    FOLLOWED[h.id + h.tiers[2]] = 1; follow(g, h, this.label);
    var z = twin(g); z.state.hintTier = {};
    var wait = /\*wait until ([^*]+)\*(?!.*\*wait until)/.exec(h.tiers[2]); wait = wait && !/_over$/.test(h.id) && g.parse(A, 'wait until ' + wait[1]).ev.until;
    h.tiers.forEach(function (tx, i) { act(z, { type: 'hint' }); var m = z.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).slice(-1)[0]; ok(m && m.text === tx, self.label + ': hint ' + h.id + ' tier ' + (i + 1) + ' is given'); });
    var rows = z.evening(A).events; if (wait) WAITED[h.id] = 1;
    ok(!wait || wait === '00:00' || rows.some(function (e) { return e.hour === wait; }), this.label + ' ' + g.clock().time + ': hint ' + h.id + ': the hour that it says to wait for, ' + wait + ', is in the timetable by then (' + rows.map(function (e) { return e.hour; }).join(' ') + ')');
    ok(rows.every(function (e, i) { return !rows.some(function (y, j) { return j > i && y.hour === e.hour && y.room === e.room; }); }), this.label + ' ' + g.clock().time + ': hint ' + h.id + ': no hour stands there twice by then (' + rows.map(function (e) { return e.id; }).join(' ') + ')');
  }
};
Run.prototype.cmd = function (text, expectFail) { this.lines.push(text); var r = this.s.cmd(A, text, expectFail); this.track(); return r; };
Run.prototype.ev = function (body) { var r = this.s.ev(A, body); this.track(); return r; };
Run.prototype.solve = function (pid) {
  ok(this.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }) || !!this.g.state.theory[pid], this.label + ': ' + pid + ' is on the table before it is solved');
  ok(!this.g.state.solved[pid], this.label + ': ' + pid + ' is not solved twice');
  this.lines.push('solve:' + pid); this.s.solve(A, pid); this.track();
};
Run.prototype.does = function (list) {
  var self = this;
  list.split('\n').forEach(function (c) {
    c = c.trim(); if (!c) return; var m;
    if ((m = /^solve:(\w+)$/.exec(c))) self.solve(m[1]);
    else if ((m = /^accuse:(\w+)\/(\w+)\/(\w+)$/.exec(c))) { self.lines.push(c); ok(self.ev({ type: 'accuse', who: m[1], how: m[2], why: m[3] }), self.label + ': “' + c + '” is taken: ' + lastWords(self.g)); }
    else if ((m = /^choose:(\w+)$/.exec(c))) { self.lines.push(c); ok(self.ev({ type: 'choose', choice: m[1] }), self.label + ': “' + c + '” is taken: ' + lastWords(self.g)); }
    else if (/^wait until (?!something)/.test(c)) waitOut(self.g, c, function () { self.cmd(c); });
    else self.cmd(c);
  });
  return this;
};
Run.prototype.saw = function (re, label) { ok(this.s.saw(A, re), this.label + ': ' + (label || 'saw ' + re)); };
Run.prototype.is = function (cond, label) { ok(this.g.cond(A, cond), this.label + ': ' + (label || cond)); };

// ------------------------------------------------------------------ 4. the main route
var w = new Run('main');
w.saw(/one night, twelve dollars, paid in advance/, 'the opening');
w.saw(/Hold on to this for me, would you\? I keep putting it down\./, 'and the key');
(function () { var p = w.g.parse(A, 'frobnicate'); ok(!p.ev && !!p.error, 'nonsense gets a friendly reply'); })();
w.does('take clock key\nexamine switchboard\nsolve:switchboard');
w.does('go to the ballroom\nwait until half past seven');
w.saw(/Always from the left/, 'dinner'); w.saw(/You will have my answer at five minutes to, Mr\. Thorne/);
w.does('wait until nine\nwait until midnight');
w.saw(/That isn’t Mr\. Finch/, 'the wrong word, on the terrace');
w.is('ch=1 count:loops=1 in:lobby', 'and it is seven o’clock again');
ok(w.lines.length <= 14, 'the first evening is over in fourteen taps at most (' + w.lines.length + ')');
w.saw(/Hold on to this for me, would you\? I keep putting it …/, 'with a hand that has nothing in it');
w.mark('ch1');

w.does('go to the clock works\nexamine clock case'); w.saw(/IF SHE FALLS WIND IT BACK/);
w.does('examine pinned note\nexamine tool board\ngo to the clock gallery\nexamine gallery rail\ngo to the ballroom\nwait until twenty to ten\ngo to the clock gallery\nexamine gallery rail\nsolve:accident\ngo to the lobby\nwait until midnight');
w.is('ch=2 count:loops=2', 'twenty past nine'); w.mark('ch2');

w.does('wait until five past nine\ngo to the third floor\nwait until quarter past nine'); w.is('clue:nocane', 'she has not got her cane');
w.does('wait until twenty to ten\ngo to the ballroom\nask ottilie about twenty past nine\ngo to the lounge\nask stroud about twenty past nine\ngo to the bar\nask thorne about twenty past nine\ngo to the pantry\nask bastien about twenty past nine\ngo to the elevator\nask abel about twenty past nine\nread tonight’s log\ngo to the lounge\nask lisle about twenty past nine\ngo to the lobby\nuse telephone\nsolve:alibi\nwait until midnight');
w.is('ch=3 count:loops=3', 'Minnow'); w.mark('ch3');

w.does('search lost-and-found box\nwait until half past seven\ngo to the office\nopen drawer\nsolve:drawer'); w.is('has:jakey has:hollow', 'the second key, and a hole in the shape of a baby'); w.mark('key');
w.does('examine white card with a hole\nwait until five past eight\ngo to the ballroom\ntalk to ottilie\nask ottilie about say minnow\nexamine paper baby\nsolve:silhouette');
w.does('go to the elevator\nwait until five past ten'); w.saw(/The last one should be mine/, 'the lantern changes hands');
w.does('go to the bar\nwait until ten to eleven\ntalk to leonie\nask leonie about the folded paper\ngo to the ballroom\nask ottilie about which clock\ngo to the bar\nask leonie about which clock\ngo to the lobby\nwait until ten to twelve');
w.saw(/You have been singing at me all evening/, 'they meet under the right clock');
w.mark('meeting');
w.does('wait until midnight\nsolve:nightspring'); w.saw(/it makes its charge/, 'what it costs');
w.is('ch=4 count:loops=4 count:mine=1', 'hands like ice'); w.mark('ch4');

w.does('go to the office\nread letter from the archive\ngo to the surgery\nsearch wall of files\nexamine death certificate\nread diploma\ntalk to stroud\nask stroud about the diploma\nask stroud about the 1910 certificate\ngo to the lounge\nexamine mutoscope\nsolve:reel\ngo to the bar\nexamine carafe of sherry\nsolve:sherry\ngo to the third floor\nexamine door of room 12\nwait until quarter past nine\ngo to room 12\nopen tin trunk\nread settlement');
w.is('clue:settlement', 'if she be in my service'); w.mark('room12');
w.does('go to the clock works'); w.saw(/There is a smell of lavender/, 'somebody goes by in the dark');
w.does('wait until twenty to ten\nexamine log cabinet\ngo to the elevator\nwait until eleven\ntake small steel key\ngo to the clock works\nput small steel key in clock case\nwait until midnight');
w.is('ch=4 count:loops=5 at:cabinetkey:works', 'what is shut up in the case, stays'); w.mark('book');
w.does('go to the clock works\nexamine clock case\ntake small steel key'); w.mark('steel');
w.does('examine log cabinet'); w.mark('books');
w.does('read 1909 logbook'); w.saw(/Hands like ice\. Lent her my muffler/, 'the log for 1909');
w.does('solve:y1909\nread 1899 logbook\nsolve:tonight\ngo to the lobby\nwait until midnight');
w.is('ch=5 count:loops=6 has:jakey', 'the right night'); w.mark('last');

var LAST = {
  leonie: ['go to the office\ngive second clock key to leonie\ngo to the lobby', '', ''],
  ottilie: ['go to the ballroom\ngive second clock key to ottilie', 'go to the office', ''],
  stroud: ['go to the surgery\ngive second clock key to stroud\ngo to the lobby', '', 'go to the bar\nask leonie about which clock'],
  bastien: ['go to the ballroom\ngive second clock key to bastien', '', 'go to the bar\nask leonie about which clock'],
  thorne: ['go to the bar\ngive second clock key to thorne', '', 'go to the bar\nask leonie about which clock']
};
function lastEvening(r, who, ending, wrongFirst) {
  r.does(LAST[who][0] + '\nwait until midnight'); r.is('al_' + who, who + ' remembers');
  r.does(LAST[who][1] + '\ntalk to ' + who + '\nask ' + who + ' about everybody out on the terrace' + (who === 'bastien' ? '' : '\ngo to the ballroom') + '\nask bastien about the three silver trays\ngo to the clock works\nexamine workbench lamp\nsolve:mirrors');
  r.mark('set'); r.does('wait until twenty past nine\npull tea cloth over the lamp'); r.saw(/as big as a house/, 'a shadow forty feet up');
  r.does('go to the terrace');
  if (wrongFirst) ['thorne/wrench/sale', 'lisle/saw/room', 'abel/ice/child'].forEach(function (a) { a = a.split('/'); var n = r.g.msgsFor(A).length; r.ev({ type: 'accuse', who: a[0], how: a[1], why: a[2] }); ok(!r.g.state.flags.n_named && r.g.msgsFor(A).length > n, r.label + ': ' + a.join(', ') + ' is answered, and nobody is taken away'); });
  r.does('accuse:lisle/wrench/log'); r.saw(/And she was six hours short/, 'she says why'); r.mark('named');
  r.does('go to the clock gallery\nexamine gallery rail\n' + LAST[who][2] + '\ngo to the clock works\nwait until ten to twelve\nsolve:loop'); r.saw(/there is enough for about one more/i);
  r.mark('choice'); r.does('choose:' + ending);
  ok(!!r.g.state.ended && r.g.state.ch === 6, r.label + ': over');
  return r;
}
lastEvening(w, 'leonie', 'strike', true);
w.saw(/What comes next\?/, 'the first minute of the new year'); w.saw(/hired|no night clerk\. Stand up straight/, 'a place at the desk');
ok(w.s.all().length <= 230, 'the whole story in ' + w.s.all().length + ' steps');

var ends = {}; ends.leonie = w;
[['ottilie', 'stop'], ['stroud', 'wind'], ['bastien', 'strike'], ['thorne', 'stop']].forEach(function (x) { ends[x[0]] = lastEvening(w.from('last', x[0], false), x[0], x[1]); });
(function () {   // and each ending says something of its own
  var texts = {};
  ['strike', 'stop', 'wind'].forEach(function (e) {
    var r = w.from('choice', 'ending ' + e); r.does('choose:' + e); ok(!!r.g.state.ended, e + ': over');
    var tx = r.g.msgsFor(A).slice(-24).map(function (m) { return m.text; }).join('\n'); ok(!texts[tx], e + ': an ending of its own'); texts[tx] = 1;
    ok(/ledger|hinge|keeper|gray coat/i.test(tx), e + ': somebody comes for the dance card');
  });
})();

// what is off the main road: the silver, the wages, the photograph where everybody's breath shows but one, the bag
var side = w.from('ch1', 'side roads', false);
side.does('go to the ballroom\nwait until half past seven\nexamine yellow fork'); side.is('clue:fork', 'the forks are turning yellow');
side.does('ask bastien about the silver'); ok(!side.g.cond(A, 'caught:bastien_silver'), 'side roads: he says that it is all in its place');
side.does('wait until midnight\ngo to the pantry\nsearch tea caddy\nexamine bundle of pawn tickets\nread wages book\ngo to the ballroom\nask bastien about the wages\ngo to the clock works\nexamine clock case\nexamine dance card'); side.is('clue:pawn clue:wages clue:dancecard', 'and there are eleven tickets in the tea'); side.mark('side');
side.does('go to the lobby\nexamine photographs\nexamine photograph marked 1910\nsolve:photograph'); side.is('clue:breath', 'one of them has no breath'); side.mark('breath');
var bag = w.from('ch4', 'the knitting bag', false);
bag.does('wait until ten\ngo to the lounge\nsearch knitting bag'); bag.is('clue:wrench', 'something heavy, under the red wool'); bag.does('wait until midnight'); if (bag.g.clock().time === '00:00') bag.does('solve:nightspring'); bag.mark('bag');
Object.keys(side.marks).forEach(function (m) { w.marks[m] = side.marks[m]; }); w.marks.bag = bag.marks.bag;

// ------------------------------------------------------------------ 5. what goes back at seven o’clock, and what does not
var TONIGHT = /^(?:trig:)?(?:n_|met:|showed:)/;
function known(St) { return { clues: Object.keys(St.clues).sort(), solved: Object.keys(St.solved).sort(), theory: Object.keys(St.theory).sort(), notes: JSON.stringify(St.notes).length }; }
function toMidnight(r) { r.does('wait until midnight'); if (r.g.clock().time === '00:00' && !r.g.state.solved.nightspring) r.does('solve:nightspring'); }
function checkReset(r, label, allow) {
  var St = r.g.state, left = [St.flags, St.counts, St.fired].map(function (o) { return Object.keys(o).filter(function (k) { return TONIGHT.test(k) && !(allow && allow.test(k)); }); });
  ok(!left[0].length && !left[1].length && !left[2].length, label + ': nothing of the evening is left: ' + left.map(function (x) { return x.join(' '); }).join(' | '));
  Object.keys(St.home).forEach(function (k) {
    if (k === 'clockkey') { ok(St.items[k] === A, label + ': the clock key'); return; }
    if (k === 'jakey') { ok(St.items[k] === A || St.items[k] == null, label + ': the second key is in your hand, or where it was put away'); return; }
    ok(St.items[k] === (St.kase[k] ? 'room:works' : St.home[k]), label + ': ' + k + ' is back where it was (' + St.items[k] + ')');
  });
  ok(St.p.A.talking == null && Object.keys(St.npcAt).length === 0, label + ': everybody is where they were at seven');
}
(function () {
  // an evening spent carrying things about: story things, and things of the open world
  var r = w.from('book', 'reset'), g = r.g, held, n0;
  r.does('go to the clock works\nexamine clock case\ntake small steel key\ntake oil can\ngo to the lobby');
  r.s.cmd(A, 'take desk pencil', true); r.s.cmd(A, 'take evening glove', true);
  held = Object.keys(g.state.items).filter(function (k) { return g.state.items[k] === A && k !== 'clockkey' && k !== 'watch'; });
  ok(held.length >= 5 && held.some(function (k) { return /^w_/.test(k); }), 'reset: hands full: ' + held.join(' '));
  r.does('wait until ten past eight\ngo to the office\ntalk to leonie'); var k0 = known(g.state);
  toMidnight(r);
  checkReset(r, 'reset');
  var k1 = known(g.state); ['clues', 'solved', 'theory'].forEach(function (x) { ok(k0[x].every(function (y) { return k1[x].indexOf(y) >= 0; }), 'reset: what you know, you know (' + x + ')'); }); ok(k1.notes >= k0.notes, 'reset: and your notes');
  ok(/^clockkey,(jakey,)?watch$/.test(Object.keys(g.state.items).filter(function (k) { return g.state.items[k] === A; }).sort().join()), 'reset: a watch and a key or two about you, and nothing else: ' + Object.keys(g.state.items).filter(function (k) { return g.state.items[k] === A; }));
  // looking at oddments takes no time, and going does
  var t0 = g.clock().time; r.s.cmd(A, 'take desk pencil', true); r.s.cmd(A, 'examine front desk', true); ok(g.clock().time === t0, 'oddments take no time (' + g.clock().time + ')');
  r.does('go to the lounge'); ok(g.clock().time === '19:05', 'going somewhere takes five minutes, however far (' + g.clock().time + ')');
  r.does('wait until five past eight'); ok(g.clock().time === '20:05', 'and waiting takes as long as you say (' + g.clock().time + ')');

  // what is shut up in the clock case stays there; and out again, it is an ordinary thing again
  r = w.from('book', 'case'); g = r.g;
  r.does('go to the clock works\ntake oil can\nput oil can in clock case'); toMidnight(r);
  ok(g.state.items.oilcan === 'room:works' && g.state.items.cabinetkey === 'room:works', 'case: both of them are still there'); checkReset(r, 'case');
  r.does('go to the clock works\nexamine clock case\ntake small steel key'); r.is('has:cabinetkey', 'and can be taken out');
  n0 = loopsOf(g); toMidnight(r); ok(loopsOf(g) === n0 + 1, 'case: another evening'); r.does('go to the clock works\nexamine log cabinet'); ok(g.state.items.cabinetkey != null, 'case: the small key can’t be lost for good (' + g.state.items.cabinetkey + ')');

  // the second key: whoever has it when it strikes remembers, for as long as they have it
  ['leonie', 'ottilie', 'stroud', 'bastien', 'thorne'].forEach(function (who) {
    var x = w.from('last', 'holder ' + who), St = x.g.state;
    x.does(LAST[who][0]); ok(x.g.state.flags['jk_' + who] && x.g.state.items.jakey !== A, who + ' has it'); toMidnight(x);
    St = x.g.state; ok(St.flags['al_' + who] && npcs.every(function (o) { return o === who || !St.flags['al_' + o]; }), who + ' remembers, and nobody else'); checkReset(x, 'holder ' + who, /^met:|^n_/);
    var said = x.g.msgsFor(A).slice(-14).map(function (m) { return m.text; }).join('\n');
    toMidnight(x); ok(x.g.state.flags['al_' + who], who + ' remembers the evening after that, too'); ok(x.g.msgsFor(A).slice(-14).map(function (m) { return m.text; }).join('\n') !== said, who + ': and doesn’t say it all again');
  });
  // given to the wrong person, once: it is a bad evening, and not the end of the story
  r = w.from('last', 'the wrong pocket'); g = r.g;
  r.does('go to the lounge\ngive second clock key to lisle\nwait until midnight'); r.is('al_lisle in:lobby', 'Miss Lisle remembers'); w.marks.lisle = r;
  ok(g.msgsFor(A).slice(-16).some(function (m) { return m.npc === 'lisle'; }), 'and is at the desk at seven to say so');
  ok(!!hintOf(g) && hintOf(g).id === 'sheknows', 'the hint knows what has happened (' + (hintOf(g) || {}).id + ')');
  // no puzzle is ever offered a second time
  Object.keys(w.marks).forEach(function (m) {
    var x = w.marks[m].g; Object.keys(x.state.solved).forEach(function (p) { var y = twin(x); ok(!act(y, { type: 'solve', pid: p }) || y.state.solved[p], m + ': ' + p + ' stays solved'); });
  });
  // the light when nobody is there to see it, the push on the gallery, a word said too soon: each costs an evening at most
  r = w.from('last', 'alone with the lamp'); g = r.g;
  r.does('go to the ballroom\nask bastien about the three silver trays\ngo to the clock works\nexamine workbench lamp\nsolve:mirrors\nwait until twenty past nine\npull tea cloth over the lamp'); r.is('n_lightwaste|n_lost', 'light on an empty terrace is wasted'); toMidnight(r); r.is('ch=5 in:lobby', 'and there is another evening'); checkReset(r, 'alone with the lamp');
  r.does('go to the ballroom\nask bastien about the three silver trays'); r.is('has:trays', 'with the trays to be had again');
})();

// ------------------------------------------------------------------ 6. players who tap about, and then do only what the hints say
function Player(seed, taps, opts) {
  opts = opts || {};
  var x = seed * 7919 + 13, R = function () { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }, pick = function (a) { return a[Math.floor(R() * a.length)]; };
  var g = this.g = new E.Game(STORY, { mode: 'solo', names: { A: 'Robin' }, debug: true }), self = this, seen = 0; g.raw = COPY; this.bad = []; this.trace = [];
  this.ev = function (ev, label) {
    self.trace.push(label); act(g, ev); var L = g.msgsFor(A);
    for (; seen < L.length; seen++) if (L[seen].k !== 'fx' && L[seen].k !== 'cmd' && BAD.test(String(L[seen].text || ''))) self.bad.push('after “' + label + '”: ' + L[seen].text);
  };
  this.cmd = function (c) { var p = g.parse(A, c); if (!p.ev) return false; self.ev(p.ev, c); return true; };
  this.open = function () { var P = {}; g.msgsFor(A).forEach(function (m) { if (m.k === 'puzzle') P[m.pid] = 1; }); Object.keys(g.state.theory || {}).forEach(function (p) { P[p] = 1; }); return Object.keys(P).filter(function (p) { return !g.state.solved[p]; }); };
  this.random = function () {
    var room = g.state.p.A.room, acts = [], held = items.filter(function (k) { return g.state.items[k] === A; });
    g.chips(A).forEach(function (c) { if (c.send) acts.push(c.insert, c.insert); });
    g.things(A).forEach(function (o) { acts.push('examine ' + o.label); var f = STORY.features[o.id]; if (f && f.chipCmd) acts.push(f.chipCmd); if (STORY.items[o.id] && held.indexOf(o.id) < 0) acts.push('take ' + o.label); });
    rooms.forEach(function (r) { if (r !== room) acts.push(roomCmd(r)); });
    held.forEach(function (k) { var nm = STORY.items[k].name; if (k === 'clockkey') return; if (R() < .3) acts.push('drop ' + nm); if (R() < .3) acts.push('put ' + nm + ' in clock case'); npcs.forEach(function (p) { if (g.npcRoom(p) === room && R() < .25) acts.push((R() < .5 ? 'give ' : 'show ') + nm + ' to ' + p); }); });
    npcs.forEach(function (p) { if (g.npcRoom(p) === room) acts.push('talk to ' + p); });
    acts.push('wait', 'wait until something happens', 'wait until something happens'); if (R() < .4) acts.push('wait until midnight');
    var open = self.open(); if (open.length && R() < .25) { var o1 = pick(open); self.ev({ type: 'solve', pid: o1 }, 'solve ' + o1); return; }
    if (R() < .02) { self.ev({ type: 'accuse', who: pick(npcs), how: 'wrench', why: 'log' }, 'accuse'); return; }
    self.cmd(pick(acts));
  };
  this.hinted = function () {
    var h = hintOf(g); self.last = h.id;
    if (STORY.puzzles[h.id] && g.state.theory[h.id] && !g.state.solved[h.id]) { self.ev({ type: 'solve', pid: h.id }, 'solve ' + h.id); return; }
    if (h.id === 'whyagain') { self.ev({ type: 'solve', pid: 'loop' }, 'solve loop'); return; }
    if (h.id === 'name') { if (g.state.p.A.room !== 'terrace') self.cmd(roomCmd('terrace')); self.ev({ type: 'accuse', who: 'lisle', how: 'wrench', why: 'log' }, 'accuse lisle'); return; }
    if (h.id === 'decide') { self.ev({ type: 'choose', choice: pick(['strike', 'stop', 'wind']) }, 'choose'); return; }
    var cmds = (h.tiers[2].split(/\. (?:Or|Then)\b|, or | \(|\. \(/)[0].match(/\*[^*]+\*/g) || []).map(function (c) { return c.slice(1, -1); }), L = loopsOf(g), C = g.state.ch;
    for (var i = 0; i < cmds.length && loopsOf(g) === L && g.state.ch === C; i++) {
      var p = g.parse(A, cmds[i]); if (!p.ev) { self.bad.push('not understood: ' + cmds[i] + ' (' + h.id + ')'); return; }
      if (p.ev.type === 'go' && p.ev.to === g.state.p.A.room) continue;
      if (p.ev.until) waitOut(g, cmds[i], self.ev); else self.ev(p.ev, cmds[i]);
    }
    self.open().forEach(function (q) { var z = STORY.puzzles[q]; if (z.spec.kind !== 'deduce' && (!z.can || g.cond(A, z.can))) self.ev({ type: 'solve', pid: q }, 'solve ' + q); });
  };
  var i, guard = 0;
  if (opts.key) {       // somebody gets the second key long before it is any use
    this.cmd('take clock key'); while (g.state.ch < 2 && guard++ < 120) this.hinted();
    this.cmd('go to the lobby'); this.cmd('search lost-and-found box');
    for (guard = 0; g.state.items.jakey !== A && guard < 60; guard++) { if (g.npcRoom('leonie') === 'office') { this.cmd('wait'); continue; } this.cmd(roomCmd('office')); this.cmd('open drawer'); if (this.open().indexOf('drawer') >= 0) this.ev({ type: 'solve', pid: 'drawer' }, 'solve drawer'); }
    for (guard = 0; g.state.items.jakey === A && guard < 60; guard++) { var r = g.npcRoom(opts.key); if (r && r !== g.state.p.A.room) this.cmd(roomCmd(r)); if (g.npcRoom(opts.key) === g.state.p.A.room) this.cmd('give second clock key to ' + opts.key); if (g.state.items.jakey === A) this.cmd('wait'); }
    if (g.state.items.jakey === A) this.bad.push('could not give the key to ' + opts.key);
  }
  for (i = 0; i < taps && !g.state.ended; i++) this.random();
  var stuck = 0, sig = '';
  for (i = 0; i < 400 && !g.state.ended; i++) {
    this.hinted(); var s2 = [g.state.ch, Object.keys(g.state.clues).length, JSON.stringify(g.state.flags), g.clock().time, g.state.p.A.room, Object.keys(g.state.solved).length].join(); stuck = s2 === sig ? stuck + 1 : 0; sig = s2;
    if (stuck > 3) { this.bad.push('stuck on ' + this.last + ' at ' + g.clock().time + ' ' + g.state.p.A.room + ' ch' + g.state.ch); break; }
  }
}
(function () {
  var most = 0, check = function (p, label) { ok(!!p.g.state.ended && !p.bad.length, label + ' gets to the end: ' + p.bad.slice(0, 2).join(' | ') + (p.g.state.ended ? '' : ' (last: ' + p.trace.slice(-5).join(' / ') + ')')); most = Math.max(most, loopsOf(p.g)); };
  var first = new Player(1, 0); check(first, 'somebody who only asks for hints'); ok(loopsOf(first.g) <= 9, 'in ' + loopsOf(first.g) + ' evenings');
  range(24).forEach(function (i) { check(new Player(i + 2, 15 + i % 4 * 25), 'random player ' + (i + 2)); });
  npcs.filter(function (n) { return n !== 'abel'; }).forEach(function (n, i) { check(new Player(50 + i, 12, { key: n }), 'after giving the key to ' + n + ' too soon, the player'); });
  ok(most < 60, 'nobody needs more than ' + most + ' evenings');
})();

// ------------------------------------------------------------------ 7. everything looked at, and everybody asked, evening after evening
(function () {
  function sweep(base, label, hour) {
    rooms.forEach(function (r) {
      var g = twin(base), at = g.msgsFor(A).length, tried = {};
      var run = function (c) {
        var p = g.parse(A, c);
        if (!p.ev) { ok(false, label + ' (' + g.state.p.A.room + ' ' + g.clock().time + '): “' + c + '” is understood: ' + (p.error || JSON.stringify(p.options || p).slice(0, 80))); return; }
        act(g, p.ev); g.msgsFor(A).slice(at).forEach(function (m) { if (m.k !== 'fx' && m.k !== 'cmd') ok(!BAD.test(String(m.text || '')), label + ' “' + c + '”: clean text: ' + String(m.text).slice(0, 110)); }); at = g.msgsFor(A).length;
      };
      if (hour) waitOut(g, 'wait until ' + hour, function (ev) { act(g, ev); }); at = g.msgsFor(A).length;
      if (g.state.p.A.room !== r) { var p0 = g.parse(A, roomCmd(r)); if (!p0.ev || !act(g, p0.ev) || g.state.p.A.room !== r) return; at = g.msgsFor(A).length; }
      run('look');
      g.things(A).filter(function (o) { return !o.w; }).forEach(function (o) {
        if (g.state.p.A.room !== r || !g.things(A).some(function (q) { return q.id === o.id; })) return;      // it may have been carried off meanwhile
        LOOKED[o.id] = 1; run('examine ' + o.label);
        var f = STORY.features[o.id]; if (f && f.chipCmd && !/^(open|pull)/.test(f.chipCmd)) run(f.chipCmd);
      });
      npcs.forEach(function (n) {
        if (g.npcRoom(n) !== r || g.state.p.A.room !== r) return;
        run('talk to ' + n);
        for (var pass = 0; pass < 3; pass++) (g.view(A).topics || []).forEach(function (tp) {
          var key = n + '|' + tp.label; if (tried[key] || g.state.p.A.room !== r || g.npcRoom(n) !== r) return; tried[key] = 1; run('ask ' + n + ' about ' + tp.label);
        });
        items.forEach(function (i) { if (g.state.items[i] === A && !STORY.items[i].hidden && g.npcRoom(n) === r && g.state.p.A.room === r) { HELD[i] = 1; run('show ' + STORY.items[i].name + ' to ' + n); } });
      });
      Object.keys(g.state.flags).forEach(function (k) { if (/^asked:/.test(k)) ASKED[k.slice(6)] = 1; });
    });
  }
  Object.keys(w.marks).forEach(function (m) { if (m !== 'choice') sweep(w.marks[m].g, m); });
  [['ch1', 'half past nine'], ['ch2', 'twenty to ten'], ['ch3', 'eleven'], ['ch4', 'half past ten'], ['book', 'twenty past nine'], ['last', 'ten to eleven'], ['set', 'twenty past nine'], ['side', 'ten past eight'], ['named', 'ten to eleven'], ['bag', 'eight']].forEach(function (x) { sweep(w.marks[x[0]].g, x[0] + ' at ' + x[1], x[1]); });
  Object.keys(ends).forEach(function (who) { Object.keys(ends[who].g.state.flags).forEach(function (k) { if (/^asked:/.test(k)) ASKED[k.slice(6)] = 1; }); });
  ['leonie', 'ottilie', 'stroud', 'bastien', 'thorne'].forEach(function (who) { var x = w.from('last', 'with ' + who); x.does(LAST[who][0]); toMidnight(x); sweep(x.g, 'with ' + who); });
  var never = []; npcs.forEach(function (n) { Object.keys(STORY.npcs[n].topics).forEach(function (k) { if (!ASKED[n + ':' + k]) never.push(n + ':' + k); }); });
  ok(never.length === 0, 'everything that can be asked has been asked: ' + never.join(' '));
  var unseen = feats.filter(function (f) { return !LOOKED[f]; }); ok(unseen.length === 0, 'every feature has been looked at: ' + unseen.join(' '));
  // playful words get an answer, and none of them breaks anything
  ['dance', 'sing', 'whistle', 'hum', 'sleep', 'shout', 'jump', 'smile', 'wave', 'think', 'pray', 'breathe', 'eat', 'drink', 'cry', 'nod', 'hug abel', 'kiss abel', 'wind wristwatch', 'sit', 'lean', 'climb', 'call the elevator', 'pet noon', 'ring bell', 'knock on door', 'weather', 'time', 'help', 'inventory', 'map', 'listen', 'smell'].forEach(function (c) {
    var g = twin(w.marks.ch1.g), n = g.msgsFor(A).length, p = g.parse(A, c); if (!p.ev) { ok(!!p.ui || !!p.error || !!p.then, '“' + c + '” gets a reply'); return; }
    act(g, p.ev); var said = g.msgsFor(A).slice(n).filter(function (m) { return m.k !== 'fx' && m.k !== 'cmd'; }); ok(said.length > 0 && !said.some(function (m) { return BAD.test(String(m.text || '')); }), '“' + c + '” gets an answer');
  });
})();

// ------------------------------------------------------------------ 8. replays, mysteries, brain teasers
(function () {
  [w, ends.stroud].forEach(function (r) {
    var evs = plain(r.s.all()), want = JSON.stringify(r.g.state), text = r.g.msgsFor(A).map(function (m) { return m.text; }).join('\n');
    var again = function (label, feed) { var h = new E.Game(STORY, { mode: 'solo', names: { A: 'Robin' } }); h.raw = COPY; feed(h); ok(JSON.stringify(h.state) === want, r.label + ': ' + label + ' gives the same state'); ok(h.msgsFor(A).map(function (m) { return m.text; }).join('\n') === text, r.label + ': ' + label + ' gives the same words'); };
    again('replaying in reverse', function (h) { h.add(plain(evs).reverse()); });
    again('sevens, last seven first', function (h) { for (var i = evs.length; i > 0; i -= 7) h.add(plain(evs.slice(Math.max(0, i - 7), i))); });
  });
  var at = process.argv.indexOf('--dump'); if (at >= 0) K.dump(w.s, process.argv[at + 1]);

  // the questions: each opens in its time, is answered by what you find out, and says nothing beforehand
  ok(STORY.mysteries.length === 10, 'ten mysteries');
  STORY.mysteries.forEach(function (m) {
    ok(!!m.title && m.title.length < 60 && !!m.text && !!m.answer && !BAD.test([m.title, m.text, m.answer].join('\n')), m.id + ': a question, and an answer');
    ok(!(m.id === 'ice' ? /lisle|dead|died/i : /lisle|penhallow|muffler|night-spring|daughter/i).test(m.title + m.text), m.id + ': gives nothing away');
    ok(!!MYST[m.id], m.id + ': comes up on the way'); ok(w.g.cond(A, m.done), m.id + ': is answered');
    ok(m.done.split('|').filter(function (c) { return c !== 'ch>=6'; }).some(function (c) { return [side, bag].concat(Object.keys(ends).map(function (e) { return ends[e]; })).some(function (x) { return x.g.cond(A, c); }); }), m.id + ': and not only by the ending');
  });
  (function () {
    var g = new E.Game(STORY, { mode: 'solo', names: { A: 'You' } }), up = function () { return STORY.mysteries.filter(function (m) { return !m.if || g.cond(A, m.if); }).map(function (m) { return m.id; }).join(); };
    g.raw = COPY; ok(up() === '', 'nothing is asked before anything has happened: ' + up());
    g.add([Object.assign(g.parse(A, 'take clock key').ev, { by: A, n: 1, t: 1 })]); ok(up() === 'purring', 'the first question comes up with the first thing that you do: ' + up());
  })();
})();
(function () {
  var R = STORY.riddles, ids = {}, by = {}, met = {}, S1 = {};
  ok(R.length === 9, 'nine brain teasers (' + R.length + ')');
  R.forEach(function (r) {
    var sp = r.spec; S1[r.id] = sp;
    ok(/^[a-z]+$/.test(r.id) && !ids[r.id], r.id + ': an id of its own'); ids[r.id] = 1;
    ok(!!r.title && r.worth >= 20 && r.worth <= 60 && !!r.ask && !!r.done && !!r.why && r.hints.length === 3 && r.hints.every(Boolean) && !!sp.prompt, r.id + ': complete');
    var words = [r.title, r.ask, r.done, r.why, sp.prompt, sp.ask || ''].concat(r.hints, Object.keys(sp.near || {}).map(function (k) { return sp.near[k]; }), (sp.options || []).map(function (o) { return o.label; })).join('\n');
    ok(!BAD.test(words) && !/^@|<br|clue:|set:/m.test(words), r.id + ': plain words');
    ok(!!r.by !== !!r.on && (!r.by || !!STORY.npcs[r.by]) && (!r.on || !!STORY.features[r.on]), r.id + ': somebody or something poses it');
    if (r.by) by[r.by] = (by[r.by] || 0) + 1;
    ok(M.kinds.indexOf(sp.kind) >= 0, r.id + ': a real kind (' + sp.kind + ')');
    if (sp.kind === 'answer') {
      ok(GP.answerRight(sp, sp.answer), r.id + ': its answer is right');
      Object.keys(sp.near || {}).forEach(function (n) { ok(!GP.answerRight(sp, n) && (sp.type === 'number' || (sp.options || sp.spots).some(function (o) { return o.id === n; })), r.id + ': ' + n + ' is one of the wrong ones'); });
      if (sp.type !== 'number') ok((sp.options || sp.spots).filter(function (o) { return o.id === sp.answer; }).length === 1, r.id + ': the answer is among them');
    }
  });
  Object.keys(by).forEach(function (n) { ok(by[n] <= 2, n + ' poses two at most'); });
  // come across on the way
  var g = new E.Game(STORY, { mode: 'solo', names: { A: 'Robin' } }); g.raw = COPY;
  var hushed = 0;
  plain(w.s.all()).forEach(function (e) {
    g.add([e]);
    var f0 = g.state.flags; if (f0.n_met || f0.n_light || f0.n_finale || f0.n_wind) { hushed++; if (R.some(function (r) { return !r.if || g.cond(A, r.if); })) ok(false, 'nobody poses a teaser in the middle of it (' + g.clock().time + ')'); }
    R.forEach(function (r) { if (met[r.id] || (r.if && !g.cond(A, r.if))) return; var f = r.on && STORY.features[r.on]; if (r.by ? g.cond(A, 'here:' + r.by) : g.state.p.A.room === f.room && (!f.if || g.cond(A, f.if))) met[r.id] = 1; });
  });
  R.forEach(function (r) { ok(!!met[r.id], r.id + ': you come across it on the way'); });
  ok(hushed > 6, 'they keep quiet in the great scenes: ' + hushed);

  // each of them worked out again, from what it says
  var n = 0, k; for (k = 1; k * 12 / 11 <= 24 + 1e-9; k++) n++;             // the long hand gains a whole round on the short one every 12/11 hours
  ok(n === S1.hands.answer, 'hands: ' + n);
  ok(3 * 9 === 22 + 2 + 3 && 3 * 8 === 22 + 2 && S1.dollar.answer === 'nobody', 'dollar: all twenty-seven are there, and the boy’s two are part of the twenty-four');
  var ways = {}; range(6).forEach(function (i) {                          // touch one glass, pour it into another, and put it back
    range(6).forEach(function (into) { var row = 'FFFEEE'.split(''); if (row[i] !== 'F' || row[into] !== 'E') return; row[i] = 'E'; row[into] = 'F'; if (row.join('') === 'FEFEFE') ways['g' + (i + 1)] = 1; });
  });
  ok(Object.keys(ways).join() === S1.glasses.answer, 'glasses: only the second will do (' + Object.keys(ways) + ')');
  var worst = 0; range(7).forEach(function (a) { range(7).forEach(function (b) { range(6).forEach(function (c) { range(6).forEach(function (d) { if (!(a && b) && !(c && d)) worst = Math.max(worst, a + b + c + d); }); }); }); });   // lilac left and right, gray left and right, and no pair
  ok(worst + 1 === S1.mittens.answer, 'mittens: ' + worst + ' without a pair, at the worst');
  [0.01, 0.1, 0.4, 1].forEach(function (s) { var brandyInWater = s * 1 / (1 + s), waterInBrandy = s - (s - brandyInWater); ok(Math.abs(brandyInWater - (s - s * s / (1 + s))) < 1e-9 && Math.abs(waterInBrandy - brandyInWater) < 1e-9, 'spoon: as much of each, whatever the spoon'); });
  ok(S1.spoon.answer === 'same', 'spoon');
  var fits = range(8).filter(function (m) { var a = !!(m & 1), b = !!(m & 2), c = !!(m & 4); return a === !b && b === !c && c === (!a && !b); }); ok(fits.length === 1 && fits[0] === 2 && S1.sellers.answer === 'second', 'sellers: only the second can be honest');
  ok((GP.blocksSolve(S1.hamper, 60000) || {}).n === 10, 'hamper: ten slides');
  var deg = {}; S1.drawing.lines.forEach(function (l) { deg[l[0]] = (deg[l[0]] || 0) + 1; deg[l[1]] = (deg[l[1]] || 0) + 1; });
  ok(Object.keys(deg).filter(function (z) { return deg[z] % 2; }).join() === '1,2' && deg[1] === 3 && S1.drawing.pts[1][1] === S1.drawing.pts[2][1], 'drawing: two places to begin, one at each side of the door');
  ok((GP.traceSolve(S1.drawing) || []).length === S1.drawing.lines.length + 1, 'drawing: it can be done');
  var val = { XI: 11, IX: 9, X: 10, I: 1 }, sum = function (z) { var m = /^(\w+)=(\w+)\+(\w+)$/.exec(z) || (m = /^(\w+)\+(\w+)=(\w+)$/.exec(z)) && [z, m[3], m[1], m[2]]; return val[m[1]] === val[m[2]] + val[m[3]]; };
  ok(!sum('XI+I=X') && sum('XI+I=X'.split('').reverse().join('')) && S1.wrongside.answer === 0, 'wrongside: wrong from here, right from there, and no match moved');
})();

(function () {      // somebody who has not been in the lounge at ten yet
  var h = twin(w.marks.ch4.g), S4 = h.state; delete S4.clues.burnt; delete S4.flags.k_burning; delete S4.flags.s_burning; S4.clues.letter = 1;
  var row = h.evening(A).events.filter(function (e) { return e.hour === '22:00'; });
  ok(openGoals(h).indexOf('ashes') >= 0 && row.length === 1 && row[0].room === 'lounge', 'ten o’clock in the lounge is in the timetable once somebody has been told of it'); DATED.ashes = 1;
})();
ok(OFFERED > 15 && Object.keys(WAITED).length > 15, 'many a hint says whom to ask, and how long to wait: ' + OFFERED + ', ' + Object.keys(WAITED).length);
ok(Object.keys(GOAL_HOURS).every(function (q) { return DATED[q]; }), 'each of the hours that a goal names came up: not ' + Object.keys(GOAL_HOURS).filter(function (q) { return !DATED[q]; }).join(' '));

// ------------------------------------------------------------------ 8b. what the evening leaves behind it: the jigsaw, and the fire
(function () {
  var fresh = function (min) {      // somebody in the lounge at that hour of a later evening
    var s = new K.Session(STORY, t, { mode: 'solo', world: WORLD, names: { A: 'Robin' } }), St = s.g.state; St.p.A.joined = true; St.p.A.room = 'lounge'; St.tick = Math.round((min - 1140) / 5); return s;
  };
  var tell = function (s, text) { var p = s.g.parse(A, text), n = s.g.log.length; if (!p.ev) return 'ERROR ' + p.error; s.ev(A, p.ev); return s.g.log.slice(n).filter(function (m) { return m.to === A && m.k !== 'cmd' && m.k !== 'fx'; }).map(function (m) { return m.text; }).join(' | '); };
  var J = 'w_lounge_jigsaw', B = 'w_lounge_jigpiece';
  ['put jigsaw piece in jigsaw puzzle', 'give jigsaw piece to leonie'].forEach(function (how) {
    var s = fresh(1140), St = s.g.state, W = s.g.world, r;
    ok(/except for a hole in the middle of the clock/.test(tell(s, 'x jigsaw puzzle')) && /One piece short/.test(tell(s, 'fix jigsaw puzzle')), 'the jigsaw is a piece short');
    ok(/a piece of a jigsaw puzzle/.test(tell(s, 'look behind log basket')), 'and the piece is behind the log basket');
    ok(/Taken/.test(tell(s, 'take jigsaw piece')) && /just that shape/.test(tell(s, 'x jigsaw puzzle')), 'with the piece in your pocket the jigsaw says what to do');
    if (/leonie/.test(how)) { var at = W.E.npcRoom(St, STORY, 'leonie'); St.p.A.room = at; }
    r = tell(s, how); ok(/leonie/.test(how) ? /takes the middle of the clock/.test(r) : /eleven o’clock on the jigsaw/.test(r), how + ': ' + r);
    St.p.A.room = 'lounge';
    ok(W.thing(J).whole(St) && St.items[B] == null && /every one of them there/.test(tell(s, 'x jigsaw puzzle')), how + ': it is finished');
  });
  // the fire: the ledger burns at ten, unless you have it; what is left of it lies there afterward
  var fire = function (min, tweak) { var s = fresh(min); if (tweak) tweak(s.g.state); return tell(s, 'x fireplace'); };
  var book = function (St) { St.flags.n_gotbook = 1; St.items.log1909 = A; }, kept = function (St) { St.kase = Object.assign({}, St.kase, { log1909: 2 }); St.items.log1909 = 'room:works'; };
  ok(/apple logs/.test(fire(1140)) && /ruled pages curl up/.test(fire(1325)), 'pages in the fire at five past ten, and not at seven');
  ok(/scrap of red leather/.test(fire(1350)), 'at half past there is a scrap in the ash');
  ok(/nothing in the corner now/.test(fire(1350, function (St) { St.items.scrap = A; })), 'and once you have it, only the ash');
  [book, kept].forEach(function (b, i) { [1325, 1350].forEach(function (m) { var r = fire(m, b); ok(/apple logs/.test(r) && !/ruled pages|gray flake/.test(r), 'with the book ' + (i ? 'in the case' : 'in your hands') + ' nothing has been burned: ' + r); }); });
})();

// ------------------------------------------------------------------ 9. the art, and the rooms as they are drawn
(function () {
  var SET = 'meridian', broken = /NaN|undefined|\[object/, Art, Scene, isIn = function (f, r) { return !!STORY.features[f] && [].concat(STORY.features[f].room).indexOf(r) >= 0; };
  if (!fs.existsSync(path.join(__dirname, 'keepers-art-meridian.js'))) { console.log('meridian: SKIPPED the art: there is no keepers-art-meridian.js yet'); return; }
  Art = require('./keepers-art.js'); Scene = require('./keepers-scene.js'); require('./keepers-art-meridian.js');
  ok(Art.sets().indexOf(SET) >= 0, 'the art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id, seen = {}; ok(Art.hasPortrait(key, SET), 'a portrait of ' + id);
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) { var svg = Art.portrait(key, { set: SET, mood: m }); ok(svg.indexOf('kp-art-fallback') < 0 && !broken.test(svg), id + '/' + m + ' renders'); seen[svg] = 1; });
    ok(Object.keys(seen).length === 4, id + ': four moods that differ');
    ok(!!Scene.person(SET, id) && !broken.test(Scene.figure(Scene.person(SET, id))), id + ' can stand in a room');
  });
  var want = {}; items.forEach(function (i) { var k = STORY.items[i].art; want[k] = 1; var svg = Art.item(k, { set: SET }); ok(Art.hasItem(k, SET) && svg.indexOf('kp-art-fallback') < 0 && !broken.test(svg), 'a picture of ' + i + ' (' + k + ')'); });
  Object.keys(STORY.clues).forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, SET), 'the card “' + STORY.clues[c].title + '” has its picture: ' + ic); });
  ok(Art.setKeys(SET).items.every(function (k) { return want[k]; }) && Art.setKeys(SET).portraits.length === npcs.length, 'and no picture that nobody uses');
  Art.setKeys(SET).items.forEach(function (k) { ok(Art.items.indexOf(k) < 0, k + ' doesn’t shadow the shared art'); });

  ok(Object.keys(Scene.all(SET)).length === rooms.length + 1 && !!Scene.get(SET, 'cover'), 'a scene for every room, and a cover');
  rooms.forEach(function (r) {
    var sc = Scene.get(SET, r), drawn = {}; ok(!!sc, 'a scene of ' + r); if (!sc) return;
    sc.put.forEach(function (p) { ok(!!Scene.PIECES[p[0]], r + ': a piece the kit has (' + p[0] + ')'); if (p[5] && p[5].id) drawn[p[5].id] = 1; });
    Object.keys(sc.at || {}).forEach(function (id) { drawn[id] = 1; });
    feats.forEach(function (f) { if (isIn(f, r)) ok(!!drawn[f], r + ': ' + f + ' is in the picture'); });
    Object.keys(drawn).forEach(function (id) { ok(isIn(id, r) || !!STORY.items[id] || !!((WORLD.rooms[r] || {}).things || {})[id], r + ': ' + id + ' is a thing of this room'); });
    Object.keys(STORY.rooms[r].exits).forEach(function (d) { ok(!!(sc.ways && sc.ways[d]), r + ': the way ' + d + ' has a door'); });
    Object.keys(sc.ways || {}).forEach(function (d) { ok(!!STORY.rooms[r].exits[d], r + ': the way ' + d + ' goes somewhere'); });
  });
  // drawn as you find them, all through the main route and at every hour of one evening
  var bad = 0, small = {}, looks = {}, draws = 0;
  var look = function (g, tag) {
    rooms.concat(['cover']).forEach(function (r) {
      var c = g.clock().time.split(':'), ctx = { cond: function (x) { return g.cond(A, x); }, here: function (id) { var f = STORY.features[id]; return f ? !f.if || g.cond(A, f.if) : STORY.items[id] ? g.cond(A, 'at:' + id + ':' + r) : undefined; }, min: +c[0] * 60 + +c[1], pre: 'mt' };
      var svg = Scene.draw(Scene.get(SET, r), ctx); draws++;
      if (broken.test(svg) || svg.length < 3000) { bad++; if (bad < 4) ok(false, r + ' at ' + tag + ': ' + (svg.match(/.{60}(NaN|undefined)/) || [svg.length])[0]); }
      (looks[r] = looks[r] || {})[svg] = 1; if (r === 'cover') return;
      Scene.hots(Scene.get(SET, r), ctx).forEach(function (q) { if (!(q.x >= -0.01 && q.y >= -0.01 && q.x + q.w <= 360.01 && q.y + q.h <= 200.01) || Math.min(q.w, q.h) < 12) small[r + ':' + q.id] = [q.x, q.y, q.w, q.h].map(Math.round).join(); });
    });
  };
  Object.keys(w.marks).forEach(function (m) { look(w.marks[m].g, m); });
  var h = twin(w.marks.ch2.g), seen = {}; act(h, { type: 'go', to: 'pantry' });
  range(40).forEach(function () { act(h, { type: 'act', v: 'wait' }); if (loopsOf(h) !== 2 || seen[h.clock().time]) return; seen[h.clock().time] = 1; look(h, h.clock().time); });
  ok(bad === 0, 'every room draws at every hour (' + draws + ' pictures, ' + bad + ' broken)');
  ok(Object.keys(small).length === 0, 'and everything in it can be tapped: ' + JSON.stringify(small));
  ok(rooms.filter(function (r) { return Object.keys(looks[r]).length > 1; }).length >= 9, 'most of the rooms look different at another hour: ' + rooms.map(function (r) { return r + ' ' + Object.keys(looks[r]).length; }).join(', '));
  puzzles.map(function (p) { return [p, STORY.puzzles[p].spec]; }).concat(STORY.riddles.map(function (r) { return [r.id, r.spec]; })).forEach(function (x) {
    ['svg', 'under', 'base', 'top', 'reveal'].forEach(function (k) { if (typeof x[1][k] === 'string') ok(x[1][k].length > 20 && !broken.test(x[1][k]), x[0] + ': its ' + k + ' is drawn'); });
    (x[1].frames || []).forEach(function (f, i) { ok(typeof f === 'string' && f.length > 600 && !broken.test(f), x[0] + ': picture ' + i + ' of it is drawn'); });
  });
})();

t.done('meridian story');
