/* The Vanishing Act — tests.
 *   node keepers-story-vanishing.test.js                    (quiet)
 *   node keepers-story-vanishing.test.js -v                 (print every exchange)
 *   node keepers-story-vanishing.test.js --dump <file>      (the playthrough, for the browser test)
 * One person plays both halves of the act: the route below goes from A to B and back the way the
 * play screen does, and never asks the two of them to do anything within seconds of each other. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var K = require('./keepers-testkit.js');
var E = K.E;
var STORY = require('./keepers-story-vanishing.js');
var WORLD = require('./keepers-world-vanishing.js');
var M = require('./keepers-mini.js');
require('./keepers-games.js');
M = M && M._pure ? M : globalThis.__KeepersMini || M;
var P = M._pure;
var Art = require('./keepers-art.js');
var Scene = require('./keepers-scene.js');
require('./keepers-art-vanishing.js');

var t = K.tester(), ok = t.ok, SET = 'vanishing';
var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs), feats = Object.keys(STORY.features), puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
var BOTH = ['A', 'B'];
// (“Reporter Two” is what the engine calls a partner who has no name yet: the opening is written before the page gives them theirs)
var broken = /undefined|NaN|\[object|\{(?:me|them|A|B|item|name)\}|\[\[|\]\]|Reporter (?:One|Two)/;

// ------------------------------------------------------------------ 1. the data itself
var lint = E.lint(STORY);
ok(lint.length === 0, 'lint: ' + (lint.length ? lint.join(' | ') : 'clean'));
ok(STORY.id === SET && STORY.players === 2, 'id and two roles');
ok(rooms.length >= 10 && rooms.length <= 14, rooms.length + ' rooms');
ok(items.length >= 25, items.length + ' items');
ok(npcs.length >= 6 && npcs.length <= 8, npcs.length + ' people');
ok(clues.length >= 30, clues.length + ' clues');
ok(puzzles.length >= 10 && puzzles.length <= 14, puzzles.length + ' puzzles');
ok(feats.length >= 30, feats.length + ' things to look at');
ok(STORY.chapters.length === 7, 'seven chapters, with the epilogue');
ok(Object.keys(puzzles.reduce(function (o, p) { o[specOf(p).kind] = 1; return o; }, {})).length >= 10, 'ten kinds of puzzle or more');
function specOf(pid) { var z = STORY.puzzles[pid]; return z.spec || z.specs[0].spec; }

(function () {
  var names = {};
  items.concat(feats).forEach(function (id) {
    var e = STORY.items[id] || STORY.features[id], n = String(e.name || '').toLowerCase().replace(/[’']/g, '').trim();
    ok(n && (!names[n] || (STORY.features[id] && STORY.features[names[n]] && STORY.features[id].room !== STORY.features[names[n]].room)), 'the name "' + n + '" is its own (' + (names[n] || id) + ', ' + id + ')');
    names[n] = names[n] || id;
    ok(!!e.look && e.look.length > 20, id + ' has a look for whoever draws it');
  });
  rooms.forEach(function (id) { ok(!!STORY.rooms[id].look && STORY.rooms[id].look.length > 60, id + ' has a look for whoever paints it'); });
  npcs.forEach(function (id) {
    var n = STORY.npcs[id], a = n.about;
    ok(!!a && typeof a.age === 'string' && !!a.age && typeof a.role === 'string' && !!a.role, id + ' has a character card');
    ok(Object.keys(n.topics).length >= 8, id + ' has eight topics or more (' + Object.keys(n.topics).length + ')');
    ok(Object.keys(n.topics).filter(function (k) { return Array.isArray(n.topics[k].rules) && n.topics[k].rules.length > 1; }).length >= 3, id + ' changes what they say about three things or more');
    ok(typeof n.look === 'string' && n.look.length > 60, id + ' has a look');
    ok(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/.test(n.name) && n.nouns.split(', ').indexOf(n.name.toLowerCase()) >= 0, id + ': a name, the one people say, and it can be typed');
  });
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a clock and a date');
    if (c.until) ok(HM.test(c.until) && (c.until > c.clock || +c.until.slice(0, 2) < 6), 'chapter ' + i + ' ends after it begins');
    if (prev) { var a = prev.date + ' ' + (prev.until && prev.until > prev.clock ? prev.until : prev.clock); ok(c.date + ' ' + c.clock >= a, 'chapter ' + i + ' begins after chapter ' + (i - 1) + ' (' + a + ' → ' + c.date + ' ' + c.clock + ')'); }
    prev = c;
  });
  ok(!!STORY.clock && STORY.clock.step > 0 && STORY.clock.step <= 30, 'the story clock has a step');
  var known = { clue: STORY.clues, solved: STORY.puzzles, met: STORY.npcs, has: STORY.items, held: STORY.items, gone: STORY.items, seen: STORY.rooms };
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  (STORY.calendar || []).forEach(function (d, i) {
    ok(YMD.test(d.date || '') && !!d.label, 'calendar entry ' + i + ' has a date and a label');
    String(d.if || '').split(/[\s|]+/).filter(Boolean).forEach(function (x) { var m = x.replace(/^!/, '').match(/^([a-z]+):([\w-]+)$/); if (m && known[m[1]]) ok(!!known[m[1]][m[2]], 'calendar entry ' + i + ' refers to a real ' + m[1] + ': ' + m[2]); });
  });
  var MUSIC = ['title', 'road', 'village', 'evening', 'night', 'mystery', 'past', 'tension', 'finale', 'epilogue', 'cold', 'intrigue', 'rails', 'sleeper'];
  var AMB = ['wind', 'rain', 'night', 'river', 'room', 'fog', 'crowd', 'tower', 'train', 'engine', 'tunnel', 'station', 'city', 'snow', 'static'];
  STORY.chapters.forEach(function (c, i) { ok(MUSIC.indexOf(c.music) >= 0, 'chapter ' + i + ': a theme the page can play (' + c.music + ')'); });
  rooms.forEach(function (id) {
    var r = STORY.rooms[id];
    ok(!r.amb || AMB.indexOf(r.amb) >= 0, id + ': a sound the page can make (' + r.amb + ')');
    ok(['wood', 'grass', 'gravel', 'stone'].indexOf(r.surface) >= 0, id + ': footsteps');
    ok(Array.isArray(r.desc) && r.desc.length >= 2, id + ': reads differently as the night goes on');
  });
})();
puzzles.forEach(function (id) { var z = STORY.puzzles[id], sp = specOf(id); ok((z.hints || []).length >= 3 && !!z.title, 'puzzle ' + id + ' has a title and three hints'); ok(M.kinds.indexOf(sp.kind) >= 0 && !!sp.prompt, 'puzzle ' + id + ' is of a known kind (' + sp.kind + ') and says what to do'); });
STORY.hints.forEach(function (h) { ok(h.tiers.length === 3 && h.tiers.every(function (x) { return x.length > 10; }), 'hint ' + h.id + ' has three tiers'); });
ok(!STORY.hints[STORY.hints.length - 1].if, 'the last hint is for whenever nothing else fits');
STORY.goals.forEach(function (g) { ok(/\.$/.test(g.text) && g.text.length < 130, 'goal ' + g.id + ' is short and plain (' + g.text.length + ')'); });
(function () {
  var A = STORY.accuse, a = A.answer;
  ok(A.suspects.length >= 5 && A.suspects.every(function (x) { return !!STORY.npcs[x]; }), 'five suspects or more, all of them people');
  ok(A.suspects.indexOf(a.who) >= 0 && A.hows.some(function (h) { return h.id === a.how; }) && A.whys.some(function (h) { return h.id === a.why; }), 'the answer is among the choices');
  ok(A.hows.length >= 4 && A.whys.length >= 4, 'and there are wrong ones to choose');
  ok(STORY.choices.options.length >= 3, 'three endings');
})();
(function () {
  var k = STORY.keepsake, S1 = {};
  ok(!!k && !!k.name && /^Keeper of/.test(k.keeper || ''), 'a keepsake, and its Keeper');
  ok(!!k.label && k.label.length < 110, 'the keepsake’s label is short');
  ok(/^<(svg|g|path|rect|circle)[ >]/.test(k.svg) && /#[0-9a-f]{3,6}/i.test(k.svg) && !broken.test(k.svg), 'the keepsake is drawn');
  ok((k.svg.match(/[ML]\s*-?\d+(\.\d+)?[ ,]-?\d+(\.\d+)?/g) || []).every(function (q) { var v = q.match(/-?\d+(\.\d+)?/g).map(Number); return v[0] >= 0 && v[0] <= 100 && v[1] >= 0 && v[1] <= 100; }), 'in its box of a hundred by a hundred');
  STORY.mysteries.forEach(function (m) { ok(!S1[m.id] && !!m.title && !!m.text && !!m.done && !!m.answer && m.title.length < 60, 'mystery ' + m.id + ' is its own, and complete'); S1[m.id] = 1; });
  ok(STORY.mysteries.length >= 7 && STORY.mysteries.length <= 10, 'seven to ten mysteries (' + STORY.mysteries.length + ')');
})();

// words: nothing borrowed, American spelling, clean type, and only the marks that the engine draws
var allText = fs.readFileSync(path.join(__dirname, 'keepers-story-vanishing.js'), 'utf8');
var worldText = fs.readFileSync(path.join(__dirname, 'keepers-world-vanishing.js'), 'utf8');
(function () {
  ['beatrix', 'ansel', 'margit', 'odile', 'jonas', 'bram', 'maud', 'pell', 'clementine', 'hester', 'silas', 'tamsin', 'viktor', 'arvid', 'ilse', 'linnea', 'casimir', 'moritz', 'greta', 'anton', 'lotte', 'hugo',
    'hallam', 'jory', 'rook', 'dilys', 'merryn', 'desmond', 'hollis', 'winnie', 'vivian', 'pruitt', 'midge', 'dimity', 'isabeau', 'ambrose', 'konrad', 'feliks', 'dorota', 'halvard', 'tova', 'dagny', 'eskil',
    'dorcas', 'ezra', 'honora', 'tansy', 'leonie', 'lucian', 'bastien', 'percival', 'ottilie', 'augusta', 'cornelia', 'everett', 'philippa', 'rosalind', 'ezekiel', 'lionel', 'juniper', 'osric', 'imogen', 'caspian'].forEach(function (n) {
    var re = new RegExp('\\b' + n + '\\b', 'i'); ok(!re.test(allText) && !re.test(worldText), 'no name from another story: ' + n);
  });
  ['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'metre', 'theatre', 'realise', 'organise', 'recognise', 'apologise', 'programme', 'tyre', 'kerb', 'jewellery', 'whilst', 'towards', 'afterwards', 'storey',
    'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour', 'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'pavement', 'queue', 'jumper', 'plait', 'paraffin', 'moustache', 'cheque', 'aeroplane', 'draught', 'conjuror', 'sceptical', 'marvellous', 'grey-haired'].forEach(function (w) {
    var re = new RegExp('\\b' + w + '\\b(?!: \\{)', 'i'), hit = [allText, worldText].map(function (x) { return x.replace(/\bnouns: '[^']*'/g, ''); }).filter(function (x) { return re.test(x); });
    ok(!hit.length, 'American spelling: no “' + w + '”');
  });
  ok(allText.indexOf('~~') < 0, 'no strikethrough marks (the engine does not draw them)');
  ok(!/[a-zA-Z,] "[A-Z]/.test(allText), 'no straight quotes opening speech');
  ok(!/\b(?:at|by|to|past|from|until|till) \d{1,2}\.[0-5]\d\b/.test(allText + worldText), 'times are written the American way');
  var bad = {}; (allText.match(/@[a-z_]+:/g) || []).forEach(function (m) { var id = m.slice(1, -1); if (!STORY.npcs[id]) bad[id] = 1; });
  ok(Object.keys(bad).length === 0, 'everybody who speaks is somebody here: ' + Object.keys(bad).join(' '));
  (allText.match(/\[\[[^\]]*\]\]/g) || []).forEach(function (x) { ok(/^\[\[[a-z0-9_]+\|[^\]|]+(\|[^\]|]*)?\]\]$/.test(x), 'a mark in the text that the engine can read: ' + x.slice(0, 60)); });
  // the page plays these sounds
  var sounds = ['keepers.js', 'keepers-audio.js'].map(function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }).join('\n'), used = {}; (allText.match(/\{fx:([a-z0-9]+)\}|\bb?sfx:([a-z0-9]+)/g) || []).forEach(function (x) { used[x.replace(/^\{?b?s?fx:|\}$/g, '')] = 1; });
  Object.keys(used).forEach(function (k) { ok(new RegExp('\\b' + k + '\\b').test(sounds), 'a sound the page can make: ' + k); });
  ok(!/ \{fx:[a-z0-9]+\} /.test(allText), 'a sound comes right after its word');
  // and it loads as a plain browser script
  var win = {}; vm.runInNewContext(allText, { window: win }); ok(win.__KeepersStories && win.__KeepersStories.vanishing && win.__KeepersStories.vanishing.id === SET, 'registers window.__KeepersStories.vanishing');
})();

// ------------------------------------------------------------------ 2. every puzzle has one answer
(function () {
  var Z = {}; puzzles.forEach(function (p) { Z[p] = specOf(p); });
  // the cue board: six calls out of seven switches, in the order they are called
  ok(Z.cue_lights.answer.join() === 'c1,c2,c3,c4,c5,c6' && Z.cue_lights.pads.length === 7 && Z.cue_lights.pads.map(function (p) { return p.id; }).join() !== 'c1,c2,c3,c4,c5,c6,c7', 'cue board: one to six, on a board that isn’t in order');
  ok(Object.keys(Z.cue_lights.pads.reduce(function (o, p) { o[p.color] = 1; return o; }, {})).length >= 3, 'cue board: colors that tell the lamps apart');
  // the machine: six weights, six people
  var LB = { marguerite: 121, harriet: 131, cosmo: 158, ignatius: 174, zephyrin: 182, barnaby: 203 };
  ok(Z.cards.answer.join() === Object.keys(LB).sort(function (a, b) { return LB[a] - LB[b]; }).join() && Z.cards.items.length === 6, 'cards: from the lightest to the heaviest');
  ['cosmo', 'ignatius', 'zephyrin'].forEach(function (n) { var sub = Z.cards.items.filter(function (i) { return i.id === n; })[0].sub.toLowerCase(), W = { eleven: 11, twelve: 12, thirteen: 13, four: 4, six: 6 }, m = /(eleven|twelve|thirteen) stone(?: (four|six))?/.exec(sub); ok(!!m && W[m[1]] * 14 + (W[m[2]] || 0) === LB[n], 'cards: ' + n + ' says ' + LB[n] + ' pounds in stones'); });
  // the counterweight: one way to make it
  var sums = {}; (function walk(i, left, used) { if (left === 0) { sums[used.join('+')] = 1; return; } if (i >= Z.counterweight.weights.length || left < 0) return; walk(i + 1, left - Z.counterweight.weights[i], used.concat(Z.counterweight.weights[i] / 16)); walk(i + 1, left, used); })(0, Z.counterweight.load, []);
  ok(Object.keys(sums).join() === '56+56+14+4+1' && Z.counterweight.load === 131 * 16, 'counterweight: ' + Object.keys(sums).join(' or '));
  // the Cabinet: one place for each mirror, and both of them needed
  var beam = P.beamSolve(Z.cabinet, 400); ok(beam.n === 1 && Z.cabinet.mirrors === 2, 'cabinet: one way to hang the mirrors (' + beam.n + ')');
  // the winch: one wheel to each peg, and one left over
  var gs = P.gearSolve(Z.winch, 200); ok(gs.length === 1 && Object.keys(gs[0]).filter(function (k) { return Z.winch.tray.indexOf(gs[0][k]) >= 0; }).length === 2 && Z.winch.tray.length === 3, 'winch: one way to hang the wheels, and one over (' + gs.length + ')');
  // the cylinder: every setting tried; those that fit are all one step from the right one
  var V = Z.cylinder, near = V.near || 0.07, fits = [], k0 = V.knobs[0], k1 = V.knobs[1];
  for (var a = k0.min; a <= k0.max + 1e-9; a += k0.step) for (var b = k1.min; b <= k1.max + 1e-9; b += k1.step) if (P.waveDiff(V.parts, P.waveSet(V, [a, b])) < near) fits.push([a, b]);
  ok(fits.length >= 1 && fits.every(function (f) { return Math.abs(f[0] - 3) < 1e-6 && Math.abs(f[1] - 0.25) < 0.051; }), 'cylinder: one speed and one start (' + fits.map(function (f) { return f[0] + '/' + f[1].toFixed(2); }).join(' ') + ')');
  ok(P.waveDiff(V.parts, P.waveSet(V, V.knobs.map(function (k) { return k.from; }))) > near, 'cylinder: it doesn’t begin in tune');
  // the sampler: one picture for those counts
  ok(P.weaveSolve(Z.sampler.rows, 200) === 1, 'sampler: one way to work it');
  // the trunk: four pins, each at its own height, felt out one at a time
  ok(Z.trunk.pins.length === 4 && Z.trunk.order.slice().sort().join() === '0,1,2,3' && Z.trunk.order.join() !== '0,1,2,3', 'trunk: every pin once, and not from left to right');
  (function () { var st = P.lockNew(Z.trunk), n = 0; Z.trunk.order.forEach(function (i) { if (P.lockRelease(Z.trunk, st, i, Z.trunk.pins[i]) === 'set') n++; }); ok(n === 4, 'trunk: it opens'); st = P.lockNew(Z.trunk); ok(P.lockRelease(Z.trunk, st, 0, Z.trunk.pins[0]) === 'loose', 'trunk: and not in any order'); })();
  // the crate: a name of four letters, and hers is the only one on the notes
  ok(Z.tank_lock.answer.join('') === 'LILY' && Z.tank_lock.answer.every(function (c, i) { return Z.tank_lock.wheels[i].indexOf(c) >= 0; }) && Z.tank_lock.start.join('') !== 'LILY', 'crate: a name, on the wheels');
  // the poster and the flip-book: everything in them can be found, one thing at a time, and an empty corner finds nothing
  Z.poster.finds.forEach(function (f) { ok((P.lensFind(Z.poster, f.x, f.y, {}) || {}).id === f.id && f.x > 0 && f.x < Z.poster.w && f.y > 0 && f.y < Z.poster.h, 'poster: ' + f.id + ' can be found'); });
  ok(P.lensFind(Z.poster, 6, 6, {}) == null && Z.poster.need === Z.poster.finds.length, 'poster: and the corner holds nothing');
  Z.flipbook.spots.forEach(function (f, i) { ok(P.filmFind(Z.flipbook, f.from, f.x, f.y, {}) === i && (f.to == null || f.to < Z.flipbook.frames.length), 'flip-book: “' + f.label + '” can be found'); });
  ok(P.filmFind(Z.flipbook, 0, 4, 4, {}) == null && Z.flipbook.frames.length === Z.flipbook.labels.length, 'flip-book: every picture has a name');
  // the grid: one way to place everybody; and the dust in the passage is what gives Miss Stagg away
  var G = Z.alibi, sol = P.alibiSolve(G, 200);
  ok(sol.length === 1, 'alibi: one way to place everybody (' + sol.length + ')');
  ok(sol.length === 1 && JSON.stringify(sol[0]) === JSON.stringify(P.alibiSolve(G, 1)[0]) && G.answer['harriet@int'] === 'under', 'alibi: Miss Stagg was under the stage');
  var spare = G.notes.filter(function (_, i) { return P.alibiSolve(Object.assign({}, G, { notes: G.notes.filter(function (_2, j) { return j !== i; }) }), 400).length === 1; });
  ok(spare.length === 0, 'alibi: every statement is needed: ' + spare.map(function (x) { return x.by; }).join(', '));
  ok(G.who.every(function (w) { return !/^[a-z]/.test(w.name); }) && G.when.length === 3 && G.where.every(function (w) { return !!w.name; }), 'alibi: names at the top, not letters');
  // the theories: the right words are right, and any one of them changed for another of its kind is wrong
  ['theory_tank', 'theory_act'].forEach(function (id) {
    var sp = Z[id], right = P.deduceAnswer(sp), bl = P.deduceBlanks(sp), bad = 0;
    ok(bl.length >= 5 && P.deduceWrong(sp, right) === 0, id + ': the account holds');
    bl.forEach(function (b) { sp.words.filter(function (w) { return w.t === sp.blanks[b].t && [].concat(sp.blanks[b].a).indexOf(w.id) < 0; }).forEach(function (w) { var f = Object.assign({}, right); f[b] = w.id; if (P.deduceWrong(sp, f) === 0) bad++; }); ok(sp.words.filter(function (w) { return w.t === sp.blanks[b].t; }).length >= 2, id + ': something else to put for ' + b); });
    ok(bad === 0, id + ': and only that one (' + bad + ')');
  });
})();

// ------------------------------------------------------------------ 3. the playthrough: one hand, both halves
var s = new K.Session(STORY, t), g = s.g, events = [];
var CK = {}; function mark(n) { CK[n] = s.all().length; }
function St() { return g.state; }
function opened(pl, pid, ss) { return (ss || s).g.msgsFor(pl).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }); }
function cmd(pl, text) { return s.cmd(pl, text); }
function talk(pl, who, topics, on) {     // ‘?money’: watch them while they answer; `on`: and keep them talking
  cmd(pl, 'talk to ' + STORY.npcs[who].name.toLowerCase());
  topics.split(' ').forEach(function (x) {
    var w = x.charAt(0) === '?'; if (w) { x = x.slice(1); cmd(pl, 'watch ' + STORY.npcs[who].name.toLowerCase()); }
    var tp = STORY.npcs[who].topics[x]; if (!tp) { ok(false, who + ' has no topic ' + x); return; }
    ok(!tp.if || g.cond(pl, tp.if), pl + ' can ask ' + who + ' about ' + x + ' by now');
    ok(s.ev(pl, { type: 'act', v: 'ask', o: { t: 'npc', id: who }, topic: x, text: 'ask about ' + tp.label.toLowerCase() }), pl + ' asks ' + who + ' about ' + x);
  });
  if (St().p[pl].talking && !on) cmd(pl, 'goodbye');
}
function show(pl, item, who) { ok(s.ev(pl, { type: 'act', v: 'show', o: { t: 'item', id: item }, o2: { t: 'npc', id: who }, text: 'show the ' + STORY.items[item].name }), pl + ' shows ' + who + ' the ' + STORY.items[item].name); }
function at(pl, room) { s.walk(pl, room); }
function puzzle(pl, pid) { ok(opened(pl, pid) || !!(St().theory && St().theory[pid]), pid + ' is opened by its thing'); s.solve(pl, pid); }
function has(list) { list.split(' ').forEach(function (c) { ok(!!STORY.clues[c] || /^(person|lie_)/.test(c), 'there is a clue ' + c); ok(s.clue(c), 'you know it by now: ' + c); }); }
function goalOf(gg, pl) { var q = gg.view(pl).goals.filter(function (x) { return !x.done; }); return q.length ? q[q.length - 1].id : '-'; }   // the page puts the last one forward
function hintOf(gg, pl) { var h = STORY.hints.filter(function (x) { return !x.if || gg.cond(pl, x.if); })[0]; return h.id; }
function guide(goal, hint) { BOTH.forEach(function (p) { var w = goal.split('/'); ok(goalOf(g, p) === (p === 'B' && w[1] || w[0]), p + ': the goal put forward is ' + goal + ' (' + goalOf(g, p) + ')'); ok(hintOf(g, p) === hint, p + ': the hint is ' + hint + ' (' + hintOf(g, p) + ')'); }); }

s.ev('A', { type: 'name', name: 'Alma' }); s.ev('B', { type: 'join', name: 'Reuben' });
ok(s.room('A') === 'stalls' && s.room('B') === 'prompt', 'one of you out front, one in the prompt corner');
ok(g.view('A').name === 'Alma' && g.view('B').name === 'Reuben', 'both of you have a name');
guide('g_wait/g_board', 'h_board'); mark('start');
// ---- chapter 0, Second House
cmd('A', 'examine seat a13'); cmd('A', 'examine program'); cmd('A', 'examine house plan');
cmd('A', 'open the two doors'); ok(St().ch === 0, 'the doors wait for the limelight');
cmd('B', 'examine the cue board'); puzzle('B', 'cue_lights'); has('sleeper program a13_plan cue_three thud'); guide('g_doors', 'h_doors');
cmd('A', 'open the two doors'); ok(St().ch === 1, 'the doors open, and nobody is behind them'); guide('g_tube', 'h_tube'); mark('ch1');
// ---- chapter 1, The Iron
cmd('A', 'examine the iron'); has('iron_jam nobody_came');
at('A', 'foyer'); talk('A', 'dot', 'shorter finish a13 tonight lost company crisp herself flipbooks'); has('dot_shorter dot_door a13_dot dot_count person:dot');
cmd('A', 'examine the lost property box'); cmd('A', 'take the hat pin'); cmd('A', 'take the brass wheel');
cmd('A', 'examine the cloakroom counter'); cmd('A', 'examine the cloakroom ticket'); cmd('A', 'examine overcoat');
cmd('A', 'examine the weighing machine'); puzzle('A', 'cards');
cmd('A', 'examine the poster frame'); puzzle('A', 'poster'); cmd('A', 'examine the 1906 bill');
cmd('A', 'examine the program table'); cmd('A', 'take the flip-book'); cmd('A', 'examine the flip-book'); puzzle('A', 'flipbook');
has('lost_box cloak_ticket machine weight_131 lily_bill height hinge ring_film mirror_angle');
at('A', 'box_office'); cmd('A', 'examine the ticket rack'); cmd('A', 'examine the stamping clock'); cmd('A', 'examine the letter rack'); has('half_house returns one_over');
at('A', 'office'); talk('A', 'barnaby', 'us company seat keys');
cmd('A', 'blow the speaking tube'); ok(St().p.A.hold && St().p.A.hold.g === 'tube' && !s.flag('tube_open'), 'one end of the tube, held for as long as it takes');
cmd('B', 'examine the speaking tube'); ok(s.flag('tube_open'), 'and the other end'); guide('g_rail', 'h_rail');
talk('B', 'harriet', 'sleeper help iron counterweight cabinet marguerite cole');
at('B', 'stage_door'); talk('B', 'plum', '?book cat interval keys zephyrin company doors himself'); cmd('B', 'examine the key board'); has('lie_plum_book bellows keys');
at('A', 'box_office'); cmd('A', 'examine the cash railway'); cmd('B', 'examine the parcel shelf'); ok(s.flag('rail_open'), 'the cash railway runs'); has('cat_tube'); guide('g_lime', 'h_lime');
at('A', 'stalls_bar'); cmd('A', 'examine the bar door'); cmd('A', 'examine the till'); has('bar_door shilling');
at('B', 'fly_floor'); cmd('B', 'examine the winch'); cmd('B', 'examine the pin rail'); talk('B', 'ignatius', 'iron lift brake tonight machines'); has('winch_short pin_rail brake');
at('A', 'circle'); cmd('A', 'take the opera glasses'); cmd('A', 'examine the opera glasses'); has('still');
cmd('A', 'examine the limelight'); ok(St().p.A.hold && St().p.A.hold.g === 'limelight', 'one of you holds the lime');
at('B', 'prompt'); cmd('B', 'examine the gas table'); ok(St().ch === 2, 'and the other gives it gas'); guide('g_hat', 'h_hat'); mark('ch2');
// ---- chapter 2, The Man in A13
at('A', 'stalls'); cmd('A', 'examine seat a13'); ok(St().ch === 3 && s.clue('body'), 'the hat comes off'); guide('g_seat', 'h_seat'); mark('ch3');
// ---- chapter 3, The Mask: first round
cmd('A', 'examine the props hat'); has('props_hat'); cmd('A', 'examine seat a13'); cmd('A', 'examine seat a13'); has('pockets seam'); guide('g_where', 'h_people');
at('A', 'circle'); talk('A', 'cosmo', '?tonight cabinet method zephyrin marguerite billing doves shilling y1906 us', 1);
at('B', 'dock'); cmd('B', 'examine the hamper'); cmd('A', 'goodbye'); has('dove_case lie_cosmo_circle cosmo_bar cosmo_1906 cosmo_study marvells_known');
at('A', 'office'); talk('A', 'barnaby', '?money zephyrin tonight y1906 seat company'); has('lie_barnaby_books crisp_night crisp_1906 a13_known why_hired');
cmd('A', 'examine the photographs'); cmd('A', 'examine the rolltop desk'); has('bills'); talk('A', 'barnaby', 'insurance');
at('A', 'stalls_bar'); cmd('A', 'examine the fire buckets'); has('sawdust');
cmd('B', 'examine the whitewash pots'); has('whiting_source');
at('B', 'prompt'); talk('B', 'harriet', '?cues zephyrin us', 1); has('lie_harriet_prompt harriet_us harriet_cw harriet_cabinet');
at('A', 'box_office'); cmd('A', 'examine the letter rack'); cmd('A', 'examine the printer’s proof'); cmd('B', 'goodbye'); has('monday_bill');
at('B', 'dressing_room'); talk('B', 'marguerite', '?tonight interval doors zephyrin harriet cosmo herself', 1);
at('A', 'foyer'); cmd('A', 'examine marguerite’s bag'); cmd('A', 'examine the folded cutting'); cmd('B', 'goodbye'); has('marguerite_fear lie_marguerite_noticed marg_wings');
at('B', 'workshop'); talk('B', 'ignatius', '?aquarium counterweight cabinet a13'); has('lie_cole_1906 cole_sets'); mark('round1');
// the searches
cmd('B', 'examine the tool wall'); cmd('B', 'examine the drawings'); cmd('B', 'examine the crate'); cmd('B', 'examine the label'); has('tool_wall drawing_gone crate_label'); puzzle('B', 'tank_lock'); has('tank_truth');
at('B', 'trap_room'); ['the lift', 'the brake', 'the weight box', 'the trolley', 'the stick of chalk', 'the counterweight'].forEach(function (x) { cmd('B', 'examine ' + x); });
puzzle('B', 'counterweight'); has('lift brake_wear weights_short trolley chalk counterweight');
at('B', 'stage_door'); cmd('B', 'examine the signing-in book'); has('door_book');
at('B', 'dressing_room'); cmd('B', 'examine the hat on the block'); cmd('B', 'examine the greasepaint'); has('own_hat greasepaint');
at('A', 'foyer'); cmd('A', 'send the hat pin'); cmd('A', 'send the brass wheel'); ok(s.has('B', 'hat_pin') && s.has('B', 'pinion'), 'two small things go across on the railway');
cmd('B', 'examine the trunk'); puzzle('B', 'trunk'); has('trunk');
at('B', 'prompt'); ['prompt book', 'cue sheet', 'basket', 'workbox'].forEach(function (x) { cmd('B', 'examine the ' + x); }); puzzle('B', 'sampler'); has('cue_sheet basket basket_hat sampler');
at('A', 'stalls'); cmd('A', 'examine the band part'); has('cut_bars');
cmd('B', 'examine the phonograph'); puzzle('B', 'cylinder'); has('cut_cue_called');
at('B', 'stage'); cmd('B', 'examine the Cabinet'); puzzle('B', 'cabinet'); has('cabinet method mirror_set');
at('B', 'dock'); cmd('B', 'examine the dock doors'); cmd('B', 'send the scrap receipt'); has('scrap_receipt');
at('A', 'office'); show('A', 'receipt', 'barnaby'); ok(s.flag('crisp_opens'), 'Mr. Crisp opens the safe'); cmd('A', 'examine the safe'); cmd('A', 'examine the inquest cutting'); cmd('A', 'examine the drawing'); has('inquest tank_drawing');
puzzle('A', 'theory_tank'); has('tank_why'); mark('tank');
// the second round
at('A', 'circle'); talk('A', 'cosmo', 'tonight marguerite'); has('cosmo_truth cosmo_promise');
at('A', 'office'); talk('A', 'barnaby', 'money sand tonight y1906'); has('crisp_truth');
cmd('A', 'examine the photographs'); cmd('A', 'examine the company photograph'); has('sisters');
at('B', 'stage_door'); talk('B', 'plum', 'book lily'); cmd('B', 'examine the 1906 page'); has('plum_truth plum_page lily_truth');
at('B', 'prompt'); talk('B', 'harriet', 'counterweight cues sister sister staying monday cabinet'); has('harriet_weight harriet_cornered harriet_sister harriet_monday');
at('B', 'workshop'); talk('B', 'ignatius', 'aquarium counterweight cabinet marvells a13'); has('cole_truth cole_chalk cabinet_bought cole_hands');
at('B', 'trap_room'); cmd('B', 'examine the passage'); at('A', 'stalls'); cmd('A', 'examine the grating'); has('glove'); cmd('A', 'examine the white glove');
at('B', 'dressing_room'); talk('B', 'marguerite', 'tonight ring glad'); has('no_ring marguerite_truth');
cmd('A', 'examine the house plan'); puzzle('A', 'alibi'); has('alibi_grid'); guide('g_iron', 'h_winch');
at('B', 'fly_floor'); cmd('B', 'examine the winch'); puzzle('B', 'winch'); has('winch'); guide('g_iron', 'h_iron');
cmd('B', 'examine the winch'); ok(St().ch === 3 && St().p.B.hold && St().p.B.hold.g === 'iron', 'the winch takes the weight, and stays taken');
cmd('A', 'examine the iron'); ok(St().ch === 4 && s.room('A') === 'stage' && s.room('B') === 'stage', 'the iron goes up, and you are on one stage'); guide('g_channel', 'h_channel'); mark('ch4');
// ---- chapter 4, The Iron Rises
cmd('A', 'examine the iron'); has('weight'); cmd('A', 'examine the seven-pound weight'); guide('g_brill', 'h_brill');
cmd('B', 'examine the bill of sale'); ok(s.flag('forty'), 'forty pounds, and who knew'); has('forty_why');
at('A', 'foyer'); talk('A', 'brill', 'body method y1906 arrest statement theater us wait'); has('person:brill brill_body'); guide('g_crank', 'h_crank');
at('B', 'trap_room'); cmd('B', 'examine the iron screw'); at('A', 'stalls'); cmd('A', 'examine seat a13'); has('crank'); guide('g_theory', 'h_theory');
puzzle('A', 'theory_act'); has('solution'); ok(St().ch === 5, 'the whole of it, from end to end'); guide('g_weigh', 'h_weigh'); mark('ch5');
// ---- chapter 5, The Act, Once More
at('A', 'foyer'); cmd('A', 'examine the weighing machine'); ok(s.has('A', 'own_card'), 'somebody has to be weighed'); guide('g_load', 'h_load');
at('B', 'trap_room'); cmd('B', 'examine the counterweight'); ok(s.flag('bar_set'), 'the counterweight is set'); guide('g_wind', 'h_wind');
at('B', 'prompt'); cmd('B', 'examine the phonograph'); ok(s.flag('ph_wound'), 'the phonograph is wound'); guide('g_act', 'h_act');
at('B', 'trap_room'); cmd('B', 'examine the brake'); at('A', 'stage'); cmd('A', 'examine the cabinet'); ok(s.flag('act_done'), 'the act, once more'); guide('g_name', 'h_name'); mark('named');
npcs.forEach(function (n) { cmd('A', 'talk to ' + STORY.npcs[n].name.toLowerCase()); if (St().p.A.talking) cmd('A', 'goodbye'); });
BOTH.forEach(function (p) { ok(s.ev(p, { type: 'accuse', who: 'harriet', how: 'mask', why: 'sister' }), p + ' names her'); });
ok(s.flag('confessed') && s.saw('A', /That was hers|No\. I will not have that\. It was me\.|And I hit him/), 'and she says so'); guide('g_tell', 'h_tell'); mark('choose');
BOTH.forEach(function (p) { ok(s.ev(p, { type: 'choose', choice: 'truth' }), p + ' decides'); });
ok(St().ended && St().ch === 6, 'the end'); events = s.all().slice().sort(function (a, b) { return a.t - b.t; });

// ---- nothing left behind
(function () {
  var miss = clues.filter(function (c) { return !s.clue(c); }), uns = puzzles.filter(function (p) { return !St().solved[p]; });
  ok(miss.length === 0, 'every clue is found: ' + miss.join(' '));
  ok(uns.length === 0, 'every puzzle is solved: ' + uns.join(' '));
  ok(clues.filter(function (c) { return /^lie_/.test(c); }).length >= 5, 'five lies or more, and every one of them caught');
  ok(BOTH.every(function (p) { return !g.view(p).goals.some(function (x) { return !x.done; }); }), 'no goal is left open');
  STORY.mysteries.forEach(function (m) { ok(BOTH.every(function (p) { return g.cond(p, m.done); }), 'mystery ' + m.id + ' is answered for both of you'); });
  ok(npcs.every(function (n) { return s.clue('person:' + n) || !STORY.clues['person:' + n]; }), 'you have met everybody');
  ok(s.saw('A', /Keeper of Unclaimed Cloakroom Tickets|cloakroom tickets/i) && s.saw('B', /cloakroom ticket/i), 'the Keeper comes for the ticket');
  var bad = g.log.filter(function (m) { return m.k !== 'fx' && broken.test(String(m.text || '')); });
  ok(bad.length === 0, 'no broken text: ' + bad.slice(0, 2).map(function (m) { return String(m.text).slice(0, 90); }).join(' | '));
})();

// ------------------------------------------------------------------ 4. replays (and --dump)
var dumpAt = process.argv.indexOf('--dump');
if (dumpAt >= 0 && process.argv[dumpAt + 1]) K.dump(s, process.argv[dumpAt + 1]);
(function () {
  var words = function (gg, p) { return JSON.stringify(gg.msgsFor(p).map(function (m) { return m.text; })); };
  var g2 = new E.Game(STORY, { debug: true }); g2.add(s.all().slice().reverse());
  ok(JSON.stringify(g2.state) === JSON.stringify(g.state), 'the same events in another order come to the same night');
  var g3 = new E.Game(STORY, { debug: true }); for (var i = 0; i < events.length; i += 7) g3.add(events.slice(i, i + 7));
  ok(JSON.stringify(g3.state) === JSON.stringify(g.state) && BOTH.every(function (p) { return words(g3, p) === words(g, p); }), 'and seven at a time, in the same words');
})();
// every move of it is a tap: a chip, a thing in the picture or in the bag, a person, a way out, a topic, or the tray that sends things across
(function () {
  var w = new E.Game(STORY, { debug: true }), miss = {}, n = 0, key = function (e) { return JSON.stringify([e.v === 'read' ? 'examine' : e.v, e.o && e.o.id, e.topic, e.dir]); };
  events.forEach(function (e) {
    if (e.type === 'act' && ['go', 'ask', 'show', 'watch', 'bye'].indexOf(e.v) < 0) {
      var p = e.by, open = {}, put = function (c) { var q = w.parse(p, c); if (q.ev) open[key(q.ev)] = 1; }; n++;
      w.chips(p).forEach(function (c) { if (c.insert) put(c.insert); });
      w.things(p).forEach(function (x) { var th = x.t === 'feat' ? STORY.features[x.id] : STORY.items[x.id]; if (!th) return; if (th.chipCmd) put(th.chipCmd); put('examine ' + th.name.toLowerCase()); if (x.t === 'item' && w.state.items[x.id] === p && s.flag('rail_open')) put('send ' + th.name.toLowerCase()); });
      npcs.forEach(function (m) { if (w.npcRoom(m) === w.state.p[p].room) put('talk to ' + STORY.npcs[m].name.toLowerCase()); });
      if (!open[key(e)]) miss[e.text] = 1;
    }
    w.add([e]);
  });
  ok(n > 100 && Object.keys(miss).length === 0, 'there is something to tap for every move (' + n + '): ' + Object.keys(miss).join(' · '));
})();
function from(k, opts) { var w = new K.Session(STORY, t, opts); var es = events.slice(0, CK[k]); es.forEach(function (e) { w.lanes[e.by].push(e); w.n[e.by] = Math.max(w.n[e.by], e.n); w.t = Math.max(w.t, e.t); }); w.g.add(es); return w; }

// ------------------------------------------------------------------ 5. other ways through the night
// following nothing but the hints, word for word, from the first scene to the last, with and without the world
[{}, { world: WORLD }].forEach(function (opts) {
  var w = new K.Session(STORY, t, opts), G = w.g, who = 'A', same = 0, turn, label = opts.world ? 'with the world' : 'alone', seen = {};
  var PLACE = {}; rooms.forEach(function (r) { PLACE[STORY.rooms[r].name.toLowerCase().replace(/^the /, '')] = r; });
  var place = function (n) { return PLACE[n] || { 'scene dock': 'dock', 'stage': 'stage', 'circle': 'circle', 'office': 'office', 'prompt corner': 'prompt', 'box office': 'box_office', 'stage door': 'stage_door', 'trap room': 'trap_room', 'fly floor': 'fly_floor', 'workshop': 'workshop', 'foyer': 'foyer', 'stalls': 'stalls' }[n]; };
  w.ev('A', { type: 'name', name: 'Alma' }); w.ev('B', { type: 'join', name: 'Reuben' });
  var sig = function () { var q = G.state; return JSON.stringify([q.ch, Object.keys(q.flags).length, Object.keys(q.clues).length, Object.keys(q.solved).length, q.items, q.ended]); };
  for (turn = 0; turn < 120 && !G.state.ended && same < 3; turn++) {
    var h = STORY.hints.filter(function (x) { return !x.if || G.cond(who, x.if); })[0], tier = h.tiers[2], before = sig(); seen[h.id] = 1;
    if (h.id === 'h_name') { BOTH.forEach(function (p) { w.ev(p, { type: 'accuse', who: STORY.accuse.answer.who, how: STORY.accuse.answer.how, why: STORY.accuse.answer.why }); }); continue; }
    if (h.id === 'h_tell') { BOTH.forEach(function (p) { w.ev(p, { type: 'choose', choice: 'company' }); }); continue; }
    var re = /\b[Bb]e \{([AB])\}|(?:[Gg]o (?:up |down )?to|[Ii]n|[Oo]n|[Aa]t) the (prompt corner|box office|scene dock|stage door|trap room|fly floor|workshop|foyer|office|circle|stalls|stage)|\*([^*]+)\*|(?:Whoever has it)/g, m;
    while ((m = re.exec(tier))) {
      if (m[1]) who = m[1];
      else if (m[2]) { if (w.room(who) !== place(m[2])) w.walk(who, place(m[2])); }
      else if (m[3]) { var n = G.log.length; w.cmd(who, m[3]); G.log.slice(n).forEach(function (x) { if (x.k === 'puzzle' && x.to === who && !G.state.solved[x.pid]) w.solve(who, x.pid); }); }
      else { var it = /inquest/.test(tier) ? 'inquest' : /drawing/.test(tier) ? 'drawing' : 'receipt'; BOTH.forEach(function (p) { if (w.has(p, it)) who = p; }); }
    }
    Object.keys(G.state.theory || {}).forEach(function (p) { if (!G.state.solved[p]) w.solve(who, p); });
    same = sig() === before ? same + 1 : 0;
  }
  ok(G.state.ended && G.state.ch === 6, 'the hints lead to the end (' + label + ', ' + turn + ' of them, last at chapter ' + G.state.ch + ')');
  ok(Object.keys(seen).length >= 25, 'and most of them were wanted (' + Object.keys(seen).length + ')');
});
// the full route, in the furnished building: nothing the world adds gets in its way
(function () {
  var w = new E.Game(STORY, { debug: true, world: WORLD }), bad = 0;
  events.forEach(function (e) { w.add([e]); if (w.results[e.by + ':' + e.n] === false) bad++; });
  ok(w.state.ended && bad === 0 && Object.keys(w.state.solved).length === puzzles.length, 'the same night, furnished (' + bad + ' refused)');
  var c = 0; clues.forEach(function (k) { if (!w.state.clues[k]) c++; }); ok(c === 0, 'with every clue (' + c + ' missing)');
})();
// three endings, each with its own last words
(function () {
  var heard = {};
  STORY.choices.options.forEach(function (o) {
    var w = from('choose'), before = {}; BOTH.forEach(function (p) { before[p] = w.g.msgsFor(p).length; });
    BOTH.forEach(function (p) { ok(w.ev(p, { type: 'choose', choice: o.id }), 'ending ' + o.id + ': ' + p + ' says so'); });
    ok(w.g.state.ended && w.g.state.ch === 6, o.id + ': ended');
    BOTH.forEach(function (p) {
      var out = w.g.msgsFor(p).slice(before[p]).map(function (m) { return m.text; }).join('\n');
      ok(out.length > 1500, o.id + ', ' + p + ': a real epilogue (' + out.length + ')');
      ok(/ticket/i.test(out) && /Keeper of Unclaimed Cloakroom Tickets/.test(out), o.id + ', ' + p + ': and somebody comes about the ticket');
      ok(!broken.test(out), o.id + ', ' + p + ': clean text'); heard[p + out] = 1;
    });
  });
  ok(Object.keys(heard).length === 2 * STORY.choices.options.length, 'all of them different, and different for each of you');
  // when the two of you do not agree, nothing is decided yet
  var w = from('choose'); w.ev('A', { type: 'choose', choice: 'truth' }); w.ev('B', { type: 'choose', choice: 'tank' }); ok(!w.g.state.ended, 'the two of you have to say the same thing');
  BOTH.forEach(function (p) { w.ev(p, { type: 'choose', choice: 'company' }); }); ok(w.g.state.ended, 'and may think again');
})();
// whoever is named, she will not let anybody else be blamed for it; and the two of you may name different people
(function () {
  var a = STORY.accuse.answer, heard = {};
  var name = function (x, y) { var w = from('named'), n = w.g.msgsFor('A').length; w.ev('A', Object.assign({ type: 'accuse' }, a, x)); ok(!w.flag('confessed'), 'one of you naming somebody is not enough'); w.ev('B', Object.assign({ type: 'accuse' }, a, y || x)); ok(w.flag('confessed') && !w.g.state.ended, 'she says so herself'); var out = w.g.msgsFor('A').slice(n).map(function (m) { return m.text; }).join('\n'); ok(out.length > 1500 && !broken.test(out), 'clean text (' + out.length + ')'); return out; };
  STORY.accuse.suspects.filter(function (x) { return x !== a.who; }).forEach(function (who) { var out = name({ who: who }); ok(/I will not have that\. It was me\./.test(out), 'naming ' + who + ': she will not have it'); heard[out] = 1; });
  ok(Object.keys(heard).length === STORY.accuse.suspects.length - 1, 'and each of them answers in their own way');
  var right = name({}), half = name({ how: 'after' }); ok(/And you say why\./.test(right) && /quite straight/.test(half) && !/I will not have that/.test(right + half), 'named rightly, and named half rightly');
  ok(/And you say why\./.test(name({ who: 'cosmo' }, {})), 'one of you has it right, and that will do');
  var w = from('ch3'); w.ev('A', Object.assign({ type: 'accuse' }, a)); w.ev('B', Object.assign({ type: 'accuse' }, a)); ok(!w.flag('confessed') && w.g.state.ch === 3, 'and nobody listens to a name before the act');
})();
// one of you, doing as much as possible alone: every wait says who is wanted, and where
(function () {
  var w = new K.Session(STORY, t), say = function (c) { var n = w.g.msgsFor('A').length; w.cmd('A', c, true); return w.g.msgsFor('A').slice(n).map(function (m) { return m.text; }).join('\n'); };
  w.ev('A', { type: 'name', name: 'Alma' }); w.ev('B', { type: 'join', name: 'Reuben' });
  ok(/Reuben|cue|lime|light/i.test(say('open the two doors')) && w.g.state.ch === 0, 'the doors: somebody has to work the board');
  w = from('ch1'); w.walk('A', 'office'); ok(/Reuben|other end|prompt/i.test(say('blow the speaking tube')) && w.g.state.p.A.hold.g === 'tube', 'the tube: somebody has to answer');
  w.cmd('A', 'wait'); ok(w.g.state.p.A.hold && w.g.state.p.A.hold.g === 'tube', 'and it waits as long as you like');
  w.walk('A', 'circle'); ok(!w.g.state.p.A.hold, 'and lets you go when you go');
  ok(/taps|tube/i.test(say('examine the limelight')), 'the limelight: somebody has to give it gas');
  w = from('ch3'); w.walk('B', 'dock'); w.cmd('B', 'examine the hamper'); ok(!w.clue('dove_case') && w.saw('B', /Alma could see to it/), 'the hamper: somebody has to keep him talking, and it says who');
  STORY.hints.concat(STORY.goals).forEach(function (h) { (h.tiers || [h.text]).forEach(function (x) { ok(!/\bAlma\b|\bReuben\b/.test(x), (h.id || '') + ': names nobody by a name they may not have'); }); });
})();
// the shared moments can begin from either side
['tube', 'carrier', 'limelight', 'grating', 'iron', 'seat', 'act'].forEach(function (h) { ok(!!STORY.holds[h] || (Array.isArray(STORY.holds) && STORY.holds.some(function (x) { return x.id === h; })), 'a moment for two: ' + h); });
// the rest of the night: everything can be looked at and everybody asked, by both of you, in every chapter
(function () {
  var bad = 0, looked = 0;
  ['start', 'ch1', 'ch3', 'tank', 'ch4', 'ch5', 'choose'].forEach(function (k) {
    BOTH.forEach(function (p) {
      var w = from(k), Q = w.g.state;
      rooms.forEach(function (r) {
        Q.p[p].room = r;
        var F = STORY.features, there = feats.filter(function (f) { return [].concat(F[f].room).indexOf(r) >= 0 && (!F[f].if || w.g.cond(p, F[f].if)); });
        there.concat(items.filter(function (i) { return w.has(p, i); })).forEach(function (id) {
          var e = F[id] || STORY.items[id];
          ['examine ' + e.name.toLowerCase()].concat(/^(examine|read|open|pick|take) /.test(e.chipCmd || '') ? [e.chipCmd] : []).forEach(function (c) { var q = w.g.parse(p, c), o = q.ev && q.ev.o; looked++; if (!o || o.id !== id) ok(false, k + ', ' + r + ', ' + p + ': “' + c + '” finds ' + (o ? o.id : q.error)); });
        });
      });
      rooms.forEach(function (r) {
        w.g.state.p[p].room = r;
        feats.filter(function (f) { return [].concat(STORY.features[f].room).indexOf(r) >= 0 && ['house_doors', 'cabinet', 'seat_a13'].indexOf(f) < 0; }).forEach(function (f) { w.cmd(p, 'examine ' + STORY.features[f].name, true); if (w.g.state.p[p].room !== r) w.g.state.p[p].room = r; });
        npcs.filter(function (n) { return w.g.npcRoom(n) === r; }).forEach(function (n) {
          w.cmd(p, 'talk to ' + STORY.npcs[n].name, true);
          Object.keys(STORY.npcs[n].topics).forEach(function (x) { w.cmd(p, 'ask ' + STORY.npcs[n].name + ' about ' + STORY.npcs[n].topics[x].label, true); });
        });
      });
      BOTH.forEach(function (z) { w.g.msgsFor(z).forEach(function (m) { if (m.k === 'fx') return; var x = String(m.text); if (broken.test(x) || / {2}|\(\)|“”/.test(x)) { bad++; if (bad < 6) ok(false, k + ', ' + p + ': broken text: ' + x.slice(0, 160)); } }); });
    });
  });
  ok(bad === 0, 'no broken text anywhere (' + bad + ')'); ok(looked > 1000, 'every thing answers to its own name (' + looked + ')');
})();
// nothing can be lost, eaten or given away, and the small verbs all answer
(function () {
  var w = from('ch4');
  BOTH.forEach(function (p) { items.filter(function (id) { return w.has(p, id) && STORY.items[id].keep !== false; }).forEach(function (id) { ['drop ', 'eat ', 'break '].forEach(function (v) { w.cmd(p, v + STORY.items[id].name, true); }); ok(w.has('A', id) || w.has('B', id) || w.g.state.items[id] === 'room:' + w.room(p), 'the ' + STORY.items[id].name + ' is still in reach'); }); });
  ['start', 'ch3', 'ch5'].forEach(function (k) {
    var v = from(k);
    BOTH.forEach(function (p) { ['jump', 'dance', 'sing', 'whistle', 'shout', 'cry', 'sleep', 'sit', 'listen', 'smell', 'wait', 'think', 'look', 'inventory'].forEach(function (c) { var n = v.g.msgsFor(p).length; v.cmd(p, c, true); var out = v.g.msgsFor(p).slice(n).map(function (m) { return m.text; }).join(' '); ok(out.length > 0 && !broken.test(out), 'playful (' + k + ', ' + p + '): ' + c); }); });
  });
})();
// turn mode
(function () {
  var w = new K.Session(STORY, t, { mode: 'turns', turnLen: 3 });
  w.ev('A', { type: 'name', name: 'Alma' }); w.ev('B', { type: 'join', name: 'Reuben' }); w.cmd('A', 'examine program'); w.cmd('A', 'examine house plan', true);
  ok(!w.g.state.ended && w.g.view('A').room === 'stalls', 'turn mode runs');
})();

// ------------------------------------------------------------------ 6. the questions it asks, and its brain teasers
(function () {
  var w = new E.Game(STORY, { debug: true }), start = {}, done = {};
  events.forEach(function (e, i) {
    w.add([e]);
    STORY.mysteries.forEach(function (m) {
      var isDone = w.cond('A', m.done);
      if (start[m.id] == null && (!m.if || w.cond('A', m.if))) { start[m.id] = i; if (m.if) ok(!isDone, 'mystery ' + m.id + ' opens before it is answered'); }
      if (done[m.id] == null && isDone) done[m.id] = i;
    });
  });
  STORY.mysteries.forEach(function (m) { ok(start[m.id] != null && done[m.id] != null && done[m.id] >= start[m.id], 'mystery ' + m.id + ' opens and is answered on the way'); ok(!/\{[AB]\}/.test(m.title + m.text + m.answer), 'mystery ' + m.id + ' names neither of you'); });
  ok(STORY.mysteries.some(function (m) { return done[m.id] <= CK.ch2; }), 'one is answered before the hat comes off');
})();
(function () {
  var R = STORY.riddles || [], ids = {}, by = {}, S1 = {};
  ok(R.length >= 6 && R.length <= 9, 'six to nine brain teasers (' + R.length + ')');
  R.forEach(function (r) {
    var sp = r.spec, words = [r.title, r.ask, r.done, r.why, sp.prompt, sp.ask || ''].concat(r.hints, Object.keys(sp.near || {}).map(function (k) { return sp.near[k]; }), (sp.never || []).map(function (n) { return n[3]; }));
    S1[r.id] = sp;
    ok(!ids[r.id], 'riddle id is its own: ' + r.id); ids[r.id] = 1;
    ok(!!r.title && r.worth >= 20 && r.worth <= 60 && !!r.ask && !!r.done && !!r.why && r.hints.length === 3 && !!sp.prompt, r.id + ': complete');
    ok(!/^@/m.test(r.ask + r.done + r.why), r.id + ': plain text');
    ok(!/undefined|NaN| {2}|\[\[|\]\]|\{|['"]/.test(words.join('\n')), r.id + ': reads clean');
    ok(!!r.by !== !!r.on && (!r.by || !!STORY.npcs[r.by]) && (!r.on || !!STORY.features[r.on] || !!STORY.items[r.on]), r.id + ': somebody or something poses it');
    if (r.by) by[r.by] = (by[r.by] || 0) + 1;
    ok(M.kinds.indexOf(sp.kind) >= 0, r.id + ': a real kind (' + sp.kind + ')');
    [sp.svg].concat((sp.who || []).concat(sp.options || []).map(function (o) { return o.svg; }), Object.keys(sp.looks || {}).map(function (k) { return sp.looks[k].svg; })).forEach(function (x) { if (x != null) ok(x.length > 150 && !/NaN|undefined|\[object/.test(x), r.id + ': its pictures are drawn'); });
    ok(!!sp.svg || !!sp.who || !!sp.looks || !!sp.marks || (sp.options || []).every(function (o) { return !!o.svg; }), r.id + ': something to look at');
  });
  Object.keys(by).forEach(function (n) { ok(by[n] <= 2, n + ' poses two at most'); });
  ok(Object.keys(R.reduce(function (o, r) { o[r.spec.kind + (r.spec.type || '')] = 1; return o; }, {})).length >= 6, 'and six sorts of them or more');
  var bad = E.lint(Object.assign({}, STORY, { goals: R.filter(function (r) { return r.if; }).map(function (r) { return { id: 'rid:' + r.id, if: r.if, text: r.title }; }) }));
  ok(bad.length === 0, 'their conditions lint: ' + bad.join(' | '));
  // each of them is come across on the way, before the end; and none of them once she has said it
  var w = new E.Game(STORY, { debug: true }), met = {};
  events.forEach(function (e) {
    w.add([e]);
    R.forEach(function (r) {
      if (met[r.id] || w.state.ended) return; var f = r.on && (STORY.features[r.on] || STORY.items[r.on]);
      BOTH.forEach(function (p) { if (r.if && !w.cond(p, r.if)) return; if (r.by ? w.cond(p, 'here:' + r.by) && w.state.flags['met:' + r.by] : w.state.p[p].room === f.room && (!f.if || w.cond(p, f.if))) met[r.id] = 1; });
    });
  });
  R.forEach(function (r) { ok(!!met[r.id], r.id + ': you come across it on the way'); });
  ok(R.filter(function (r) { return r.by === 'harriet'; }).every(function (r) { return /ch<=3/.test(r.if); }), 'Miss Stagg’s is only for before');

  // each of them worked out again, from nothing
  // the loose sheet: every booklet with pages 18 and 7 on one side of a sheet
  var books = []; for (var n = 4; n <= 96; n += 4) for (var k = 1; k <= n / 4; k++) { var out = [n - 2 * k + 2, 2 * k - 1], inn = [2 * k, n - 2 * k + 1]; if (out.join() === '18,7' || inn.join() === '18,7') books.push(n); }
  ok(books.join() === String(S1.r_sheet.answer), 'sheet: ' + books.join(', ') + ' pages');
  // the bags: read off the picture itself, belt by belt
  (function () {
    var svg = S1.r_bags.svg, sp = S1.r_bags.spots, up = [], dir = 1, belts = (svg.match(/<path d="([^"]+)" fill="none" stroke="#5a3a28" stroke-width="3"/g) || []);
    ok(belts.length === 4 && sp.length === 4, 'bags: four belts, four bags');
    belts.forEach(function (b, i) { if (!/H/.test(b)) dir = -dir; var wheel = +(/M(\d+) 62h?1?/.exec('M' + [108, 172, 236, 300][i] + ' 62') || [])[1], left = sp[i].x < wheel; if ((dir === 1 && left) || (dir === -1 && !left)) up.push(sp[i].id); });
    ok(up.join() === S1.r_bags.answer, 'bags: ' + up.join() + ' goes up'); ok(sp.every(function (z) { return z.id === S1.r_bags.answer || !!S1.r_bags.near[z.id]; }), 'bags: and the others say why they go down');
  })();
  // the boat
  var way = P.ferrySolve(S1.r_boat); ok(way.cost === 7 && way.ways === 2 && way.trips[0].indexOf('dove') >= 0 && way.trips[6].indexOf('dove') >= 0, 'boat: seven crossings, the dove first and last');
  // the trays: every way to lay the dominoes, for each of them (the blocked squares are read off the picture)
  S1.r_trays.options.forEach(function (o) {
    var off = {}; (o.svg.match(/<rect x="(\d+)" y="(\d+)" width="11" height="11"/g) || []).forEach(function (x) { var m = /x="(\d+)" y="(\d+)"/.exec(x); off[(+m[1] - 10) / 11 + ',' + (+m[2] - 2) / 11] = 1; });
    var full = (function lay(b) { for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { if (b[x + ',' + y]) continue; return [[1, 0], [0, 1]].some(function (d) { var u = x + d[0], v = y + d[1]; if (u > 3 || v > 3 || b[u + ',' + v]) return false; var c = Object.assign({}, b); c[x + ',' + y] = c[u + ',' + v] = 1; return lay(c); }); } return true; })(off);
    ok(Object.keys(off).length === 2 && full === (o.id !== S1.r_trays.answer), 'trays: ' + o.id + (full ? ' can be filled' : ' cannot be filled'));
  });
  // the mirror: eyes anywhere, standing anywhere; the shortest glass that shows both ends of her
  [[58, 20], [54, 60], [50, 200]].forEach(function (z) { var eye = z[0], H = 62, top = eye + (H - eye) / 2, bot = eye / 2; ok(Math.abs(top - bot - S1.r_glass.answer) < 1e-9, 'mirror: ' + (top - bot) + ' inches, from ' + z[1] + ' inches away'); });
  // the scene dock: the fewest slides, and the moon where the hint says
  var fl = P.blocksSolve(S1.r_flat), Bk = P.blocksOf(S1.r_flat).pieces, At = Bk.map(function (p) { return [p.x, p.y]; }); ok(!!fl && fl.n === 13, 'dock: thirteen slides (' + (fl && fl.n) + ')');
  fl.path.forEach(function (m) { At[m[0]][0] += m[1]; At[m[0]][1] += m[2]; }); var where = {}; Bk.forEach(function (p, i) { where[p.id] = At[i].join(); });
  ok(where.m === '0,0' && where.G.charAt(0) === '0' && where.F.charAt(0) === '1' && +where.G.slice(2) > 1 && +where.F.slice(2) > 1, 'dock: the moon ends over the two woods');
  ok(Bk.every(function (p) { return !!p.label && !!p.svg; }), 'dock: every flat has a name and a picture');
  // the four cards: which could be the one that makes him a liar
  (function () {
    var need = { dove: ['heart', 'spade'], owl: ['heart', 'spade'], heart: ['dove', 'owl'], spade: ['dove', 'owl'] }, lie = function (a, b) { var x = [a, b]; return x.indexOf('dove') >= 0 && x.indexOf('spade') >= 0; };
    var must = Object.keys(need).filter(function (c) { return need[c].some(function (o) { return lie(c, o); }); });
    ok(must.join() === 'dove,spade' && S1.r_cards.answer === 'ds' && /dove and the spade/.test(S1.r_cards.options.filter(function (o) { return o.id === 'ds'; })[0].label), 'cards: ' + must.join(' and '));
  })();
  // the stalls, for four gentlemen
  var cut = P.divSolve(S1.r_share, 4); ok(cut.length === 1 && P.divCheck(S1.r_share, cut[0]) === '', 'stalls: one way to share them out (' + cut.length + ')');
  (function () { var q = {}, c0 = 0; S1.r_share.rows.forEach(function (r, y) { r.split('').forEach(function (c, x) { if (c !== '#') q[x + ',' + y] = (x > 3 ? 1 : 0) + (y > 1 ? 2 : 0); }); }); S1.r_share.rows.forEach(function (r, y) { r.split('').forEach(function (c, x) { if (c === 'B' && q[x + ',' + y] === 0) c0++; }); }); ok(P.divCheck(S1.r_share, q) !== '' && c0 === 2, 'stalls: and not in quarters, as the hint says'); })();
  // the chandelier
  var tr = P.traceSolve(S1.r_chandelier), deg = S1.r_chandelier.pts.map(function (_, i) { return S1.r_chandelier.lines.filter(function (l) { return l[0] === i || l[1] === i; }).length; }), odd = deg.map(function (d, i) { return d % 2 ? i : -1; }).filter(function (i) { return i >= 0; });
  ok(!!tr && tr.length === S1.r_chandelier.lines.length + 1 && odd.map(function (i) { return S1.r_chandelier.pts[i][2]; }).join() === 'the hook,the drop' && deg[0] === 1, 'chandelier: from the hook to the drop, in one line');
  // and the page’s own judge agrees with every answer, and with none of the near ones
  R.forEach(function (r) {
    if (r.spec.kind !== 'answer') return;
    ok([].concat(r.spec.answer).every(function (z) { return P.answerRight(r.spec, z); }), r.id + ': its answer is taken');
    ok(Object.keys(r.spec.near || {}).every(function (z) { return !P.answerRight(r.spec, z); }), r.id + ': its near misses aren’t');
    if (r.spec.options) ok(r.spec.options.every(function (o) { return o.id === r.spec.answer || !!r.spec.near[o.id]; }), r.id + ': every wrong pick says why');
  });
})();

// ------------------------------------------------------------------ 7. the pictures
(function () {
  var bad = /NaN|undefined|\[object/;
  var hexes = function (svg) { var h = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (x) { h[x.toLowerCase()] = 1; }); return Object.keys(h); };
  ok(Art.sets().indexOf(SET) >= 0, 'the art set is registered');
  var keys = Art.setKeys(SET);
  npcs.map(function (id) { return STORY.npcs[id].art || id; }).concat(['you_a', 'you_b']).forEach(function (key) {
    var seen = {}; ok(Art.hasPortrait(key, SET), 'a portrait of ' + key);
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) { var svg = Art.portrait(key, { set: SET, mood: m }); ok(svg.indexOf('kp-art-fallback') < 0 && !bad.test(svg), key + '/' + m + ' is drawn'); seen[svg] = 1; });
    ok(Object.keys(seen).length === 4, key + ': four moods that differ');
  });
  ok(keys.portraits.length === npcs.length + 2, 'one portrait for each of them, and for both of you');
  items.forEach(function (id) { ok(Art.hasItem(STORY.items[id].art || id, SET), 'a picture of the ' + STORY.items[id].name); });
  keys.items.forEach(function (k) { var svg = Art.item(k, { set: SET }); ok(svg.indexOf('kp-art-fallback') < 0 && !bad.test(svg) && hexes(svg).length <= 2, 'picture ' + k + ' is drawn'); });
  // the rooms: one each, every thing in its room has a place in the picture, every way out a door, everybody a figure
  var all = Scene.all(SET) || {}, INSIDE = { hat_pin: 'lost_box', pinion: 'lost_box' };   // in the lost property box
  ok(!!Scene.get(SET, 'cover') && Object.keys(all).length === rooms.length + 1, 'a cover, and a scene for every room');
  npcs.concat(BOTH).forEach(function (n) { ok(!!Scene.person(SET, n) && !bad.test(Scene.figure(Scene.person(SET, n))), n + ' can stand in a room'); });
  rooms.forEach(function (r) {
    var sc = Scene.get(SET, r), drawn = {}; ok(!!sc, 'a scene of ' + r); if (!sc) return;
    (sc.put || []).forEach(function (p) { if (p[5] && p[5].id) drawn[p[5].id] = 1; }); Object.keys(sc.at || {}).forEach(function (id) { drawn[id] = 1; });
    feats.forEach(function (f) { if ([].concat(STORY.features[f].room).indexOf(r) >= 0 && STORY.features[f].chip !== false) ok(!!drawn[f], r + ': ' + f + ' is in the picture'); });
    items.forEach(function (i) { if (STORY.items[i].at === 'room:' + r) ok(!!drawn[i] || !!drawn[INSIDE[i]], r + ': ' + i + ' is in the picture'); });
    Object.keys(drawn).forEach(function (id) { ok((STORY.features[id] && [].concat(STORY.features[id].room).indexOf(r) >= 0) || !!STORY.items[id] || !!((WORLD.rooms[r] || {}).things || {})[id.replace('w_' + r + '_', '')], r + ': ' + id + ' is a thing of this room'); });
    Object.keys(STORY.rooms[r].exits).forEach(function (d) { ok(!!(sc.ways && sc.ways[d]), r + ': the way ' + d + ' has a door'); });
    Object.keys(sc.who || {}).forEach(function (n) { ok(!!STORY.npcs[n] || BOTH.indexOf(n) >= 0, r + ': ' + n + ' is somebody'); });
  });
  // drawn as each of you finds them, all the way through
  var w = new E.Game(STORY, { debug: true }), wrong = 0, small = 0, done = 0;
  [CK.start, CK.ch1, CK.ch2, CK.ch3, CK.tank, CK.ch4, CK.ch5, CK.named, events.length].forEach(function (n) {
    w.add(events.slice(done, n)); done = n;
    BOTH.forEach(function (p) {
      rooms.concat(['cover']).forEach(function (r) {
        var ctx = { cond: function (c) { return w.cond(p, c); }, here: function (id) { var f = STORY.features[id]; return f ? !f.if || w.cond(p, f.if) : STORY.items[id] ? w.cond(p, 'at:' + id + ':' + r) : undefined; }, min: 1300, pre: 't' + n + p + r };
        var svg = Scene.draw(Scene.get(SET, r), ctx);
        if (bad.test(svg) || svg.length < 3000) { wrong++; if (wrong < 4) ok(false, r + ' at ' + n + ': ' + (svg.match(/.{60}(NaN|undefined)/) || [svg.length])[0]); }
        if (r === 'cover') return;
        Scene.hots(Scene.get(SET, r), ctx).forEach(function (q) { if (!(q.x >= -0.01 && q.y >= -0.01 && q.x + q.w <= 360.01 && q.y + q.h <= 200.01) || Math.min(q.w, q.h) < 12) { small++; if (small < 6) ok(false, r + ': ' + q.id + ' is hard to tap ' + JSON.stringify(q)); } });
      });
    });
  });
  ok(wrong === 0, 'every room is drawn in every chapter (' + wrong + ')'); ok(small === 0, 'and everything in it can be tapped (' + small + ')');
  // what the puzzles ask for
  puzzles.forEach(function (id) {
    var sp = specOf(id);
    ['svg', 'under', 'base', 'top', 'loadArt'].forEach(function (k) { if (typeof sp[k] === 'string') ok(sp[k].length > 60 && !bad.test(sp[k]), id + ': its ' + k + ' is drawn'); });
    (sp.frames || []).forEach(function (f, i) { ok(typeof f === 'string' && f.length > 800 && !bad.test(f), id + ': picture ' + i + ' of it is drawn'); });
  });
  ok(Object.keys(specOf('flipbook').frames.reduce(function (o, f) { o[f] = 1; return o; }, {})).length === 8, 'flip-book: eight different pictures');
})();

t.done('vanishing');
