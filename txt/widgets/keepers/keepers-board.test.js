/* Tests for the case board's engine side: boardOp, the placement of new
 * cards (addClue and new notes / sketches), and the sanitizers the page uses.
 * Run: node txt/widgets/keepers/keepers-board.test.js
 * Uses full playthroughs from the story tests (run with --dump to a temp file). */
'use strict';
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E, BD = E.board;
var STORIES = { aurelia: require('./keepers-story-aurelia.js'), linden: require('./keepers-story-linden.js') };
var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';

function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
function J(x) { return JSON.stringify(x); }
// A small seeded PRNG, so the random scripts below are the same every run.
function rng(seed) { return function () { seed = (seed + 0x6d2b79f5) | 0; var x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
function pick(r, list) { return list[Math.floor(r() * list.length)]; }

// The playthrough of a story, as event bodies (the story test's --dump).
function playthrough(sid) {
  var file = path.join(os.tmpdir(), 'keepers-board-' + sid + '-' + process.pid + '.json'), bodies = null;
  try { cp.execFileSync(process.execPath, [path.join(__dirname, 'keepers-story-' + sid + '.test.js'), '--dump', file], { stdio: 'pipe' }); }
  catch (e) { ok(false, sid + ' story test failed; fix it first: ' + String(e.stderr || e.message).slice(0, 300)); }
  try { bodies = JSON.parse(fs.readFileSync(file, 'utf8')); fs.unlinkSync(file); } catch (e) { bodies = null; }
  ok(bodies && bodies.length > 50, sid + ': got the playthrough');
  return bodies || [];
}
var DUMPS = { aurelia: playthrough('aurelia'), linden: playthrough('linden') };

// A game fed one event at a time, like a page: ev(by, body) / op(by, body).
function Play(sid, bodies) {
  this.story = STORIES[sid];
  this.g = new E.Game(this.story, { debug: true });
  this.n = { A: 0, B: 0 }; this.t = 1000; this.all = [];
  var self = this;
  (bodies || []).forEach(function (b) { var e = Object.assign({}, b); delete e.by; self.ev(b.by, e); });
}
Play.prototype.ev = function (by, body, at) {
  var e = Object.assign({ by: by, n: ++this.n[by], t: at != null ? at : (this.t += 10) }, body);
  this.all.push(e); this.g.add([e]);
  return e;
};
Play.prototype.op = function (by, body, at) { return this.ev(by, Object.assign({ type: 'board' }, body), at); };
Play.prototype.B = function () { return this.g.state.board; };
Play.prototype.S = function () { return this.g.state; };
Play.prototype.ok = function (e) { return this.g.results[e.by + ':' + e.n] === true; };

// Two cards' footprints closer than gap (both ways) — i.e. touching or overlapping.
function rect(S, story, id) { var b = BD.box(S, story, id), p = S.board.pos[id]; return b && p ? [p[0], p[1], p[0] + b[0], p[1] + b[1]] : null; }
function near(r1, r2, gap) { return r1[0] < r2[2] + gap && r2[0] < r1[2] + gap && r1[1] < r2[3] + gap && r2[1] < r1[3] + gap; }
function clashes(S, story, ids, gap, only) {
  var out = [];
  ids.forEach(function (a, i) {
    var ra = rect(S, story, a);
    ids.forEach(function (b, j) {
      if (j <= i || (only && a !== only && b !== only)) return;
      var rb = rect(S, story, b);
      if (ra && rb && near(ra, rb, gap)) out.push(a + ' / ' + b);
    });
  });
  return out;
}
function clueOf(S, story, kind) { return Object.keys(S.clues).filter(function (c) { return story.clues[c] && (story.clues[c].kind || 'thing') === kind; }); }

// ------------------------------------------------------------------ 1. geometry, and the page's copy of it
ok(J(BD.boxOf('person', 'M')) === '[112,152]' && J(BD.boxOf('person', 'L')) === '[146,198]' && J(BD.boxOf('person', 'S')) === '[90,122]', 'boxOf: people scale S/M/L');
ok(J(BD.boxOf('nonsense')) === J(BD.boxOf('thing')), 'boxOf: an unknown kind is a thing');
ok(J(BD.boxOf('sketch', 'M', { w: 400, h: 300 })) === '[176,156]', 'boxOf: a sketch follows its aspect');
ok(J(BD.boxOf('sketch', 'M', { w: 100, h: 1000 })) === '[176,270]' && J(BD.boxOf('sketch', 'M', { w: 1000, h: 100 })) === '[176,112]', 'boxOf: a sketch aspect is clamped');
(function () {
  var src = fs.readFileSync(path.join(__dirname, 'keepers-board.js'), 'utf8');
  var compiled = true;
  try { new vm.Script(src, { filename: 'keepers-board.js' }); } catch (e) { compiled = false; }
  ok(compiled, 'keepers-board.js compiles');
  var m = /var FALLBACK = (\{[\s\S]*?EV_MAX: \d+\s*\});/.exec(src), fb = null;
  try { fb = m && vm.runInNewContext('(' + m[1] + ')'); } catch (e) { fb = null; }
  ok(fb && J(fb.BOX) === J(BD.BOX) && J(fb.SCALE) === J(BD.SCALE) && J(fb.FREE) === J(BD.FREE) && fb.EV_MAX === BD.EV_MAX, 'keepers-board.js: its fallback geometry matches the engine');
  var threw = false;
  try { require('./keepers-board.js'); } catch (e) { threw = true; }
  ok(!threw, 'keepers-board.js: loading it in node does nothing');
})();

// ------------------------------------------------------------------ 2. placement: a full playthrough never overlaps
Object.keys(STORIES).forEach(function (sid) {
  var p = new Play(sid, DUMPS[sid]), S = p.S(), story = p.story, ids = Object.keys(S.board.pos);
  var found = Object.keys(S.clues).filter(function (c) { return has(story.clues, c); });
  ok(found.length > 30 && found.every(function (c) { return has(S.board.pos, c); }), sid + ': every found clue is on the board (' + found.length + ')');
  var bad = clashes(S, story, ids, BD.GAP);
  ok(!bad.length, sid + ': no two cards within ' + BD.GAP + 'px of each other: ' + bad.slice(0, 4).join(', '));
  ok(ids.every(function (id) { var r = rect(S, story, id); return r[0] >= 24 && r[1] >= 24 && r[2] <= BD.W; }), sid + ': every card inside the board, x + w <= ' + BD.W);
  var people = clueOf(S, story, 'person'), others = found.filter(function (c) { return people.indexOf(c) < 0; });
  var peopleBottom = Math.max.apply(null, people.map(function (c) { return rect(S, story, c)[3]; }));
  var othersTop = Math.min.apply(null, others.map(function (c) { return rect(S, story, c)[1]; }));
  ok(people.length && peopleBottom + BD.GAP <= othersTop, sid + ': the people are in a band across the top (' + peopleBottom + ' / ' + othersTop + ')');
  var all = new E.Game(story, { debug: true }); all.add(p.all.slice());
  var rev = new E.Game(story, { debug: true }); rev.add(p.all.slice().reverse());
  ok(J(all.state.board) === J(S.board) && J(rev.state.board) === J(S.board), sid + ': placement is the same added one by one, all at once, or in reverse');
  var c0 = others[3], r = rect(S, story, c0), w = r[2] - r[0], h = r[3] - r[1];
  ok(J(BD.free(S, story, w, h, { near: [r[0] + w / 2, r[1] + h / 2], skip: c0 })) === J([r[0], r[1]]), sid + ': free() with skip: a card’s own spot is free for it');
  ok(J(BD.free(S, story, w, h, { near: [r[0] + w / 2, r[1] + h / 2] })) !== J([r[0], r[1]]), sid + ': free() without skip: it is not');
});

// ------------------------------------------------------------------ 3. ops on the board (the Aurelia's end state)
var P = new Play('aurelia', DUMPS.aurelia), st = P.story;
var S0 = P.S(), BB = P.B();
var PERSON = clueOf(S0, st, 'person')[0], THING = clueOf(S0, st, 'thing')[0], WORD = clueOf(S0, st, 'word')[0], LIE = clueOf(S0, st, 'lie')[0];
ok(PERSON && THING && WORD && LIE, 'the playthrough found people, things, words and lies');

// Every board event is accepted (ctx.ok stays true, like before): a refused op just changes nothing.
var e, before;

// mv
e = P.op(A, { op: 'mv', card: THING, x: 333.6, y: '444', top: 1 });
ok(P.ok(e) && J(BB.pos[THING]) === '[334,444]', 'mv: moves a clue (rounded; numeric strings ok)');
ok(BB.z[THING] === BB.zN && BB.zN >= 1, 'mv with top: brought to the front');
ok(J(BB.ed[THING]) === J([A, e.t]), 'mv: remembers who changed the card, and when');
e = P.op(B, { op: 'mv', card: THING, x: -9999, y: 1e9 });
ok(J(BB.pos[THING]) === '[-200,4000]', 'mv: clamped to the board');
e = P.op(B, { op: 'mv', card: THING, x: 'abc', y: null });
ok(J(BB.pos[THING]) === '[0,0]', 'mv: not a number is 0 (as before)');
before = J(BB);
P.op(A, { op: 'mv', card: 'no-such-card', x: 10, y: 10 });
P.op(A, { op: 'mv', card: '__proto__', x: 10, y: 10 });
P.op(A, { op: 'mv', card: { a: 1 }, x: 10, y: 10 });
ok(J(BB) === before, 'mv: only cards on the board move');

// note
e = P.op(A, { op: 'note', x: 2000, y: 2000, text: '  Ask Ruth\u0000 about the bell‮\r\n\r\n\r\n\r\nand the tray  ' });
var N1 = 'n:A' + e.n;
ok(has(BB.note, N1) && BB.note[N1].by === A, 'note: id n:<by><n>');
ok(BB.note[N1].text === 'Ask Ruth about the bell\n\nand the tray', 'note: text cleaned (controls and bidi out, blank lines collapsed, trimmed): ' + J(BB.note[N1] && BB.note[N1].text));
ok(J(BB.pos[N1]) === '[2000,2000]', 'note: put where it was dropped when that spot is free');
e = P.op(B, { op: 'note', x: 2000, y: 2000, text: 'x'.repeat(500) });
var N2 = 'n:B' + e.n, r1 = rect(P.S(), st, N1), r2 = rect(P.S(), st, N2);
ok(BB.note[N2].text.length === 300, 'note: at most 300 characters');
ok(!near(r1, r2, BD.GAP) && Math.abs(r2[0] - r1[0]) + Math.abs(r2[1] - r1[1]) < 400, 'note: dropped on a card, it goes to the nearest free spot');
e = P.op(A, { op: 'note', x: BB.pos[PERSON][0], y: BB.pos[PERSON][1], text: 'on a person' });
ok(!clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 'n:A' + e.n).length, 'note: dropped on the people, it lands clear of them');
e = P.op(A, { op: 'note', x: -200, y: -200, text: 'off the edge' });
ok(BB.pos['n:A' + e.n][0] >= 24 && BB.pos['n:A' + e.n][1] >= 24, 'note: dropped off the edge, it is nudged onto the board');
e = P.op(B, { op: 'note', text: 'no place given' });
ok(!clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 'n:B' + e.n).length && BB.pos['n:B' + e.n][0] + 152 <= BD.W, 'note: with no x/y, the first free spot in reading order');
e = P.op(A, { op: 'note', x: '5', y: 5, text: 'string x' });
ok(has(BB.note, 'n:A' + e.n), 'note: an x that is not a number is ignored, not refused');

// q (as before: exactly where it was put) and qedit
e = P.op(B, { op: 'q', x: 500.4, y: 700, text: 'Who rang at 11.50?' + 'y'.repeat(300) });
var Q1 = 'q:B' + e.n;
ok(J(BB.pos[Q1]) === '[500,700]' && BB.q[Q1].text.length === 200 && BB.q[Q1].by === B, 'q: as before (id q:<by><n>, exact place, 200 characters)');
P.op(A, { op: 'qedit', id: Q1, text: 'Who rang the bell?' });
ok(BB.q[Q1].text === 'Who rang the bell?' && BB.ed[Q1][0] === A, 'qedit: as before, and marks the change');

// edit
P.op(A, { op: 'edit', id: Q1, text: ' Who rang\nthe bell at 11.50? ' });
ok(BB.q[Q1].text === 'Who rang the bell at 11.50?', 'edit: a question, single line, trimmed');
P.op(B, { op: 'edit', id: N1, text: 'line one\nline two' });
ok(BB.note[N1].text === 'line one\nline two' && J(BB.ed[N1]) === J([B, P.t]), 'edit: a note keeps its lines; either player may edit');
before = J(BB);
P.op(A, { op: 'edit', id: N1, text: ' \u0000\n ' });
P.op(A, { op: 'edit', id: THING, text: 'renamed' });
P.op(A, { op: 'edit', id: '__proto__', text: 'x' });
ok(J(BB) === before, 'edit: empty text, clues and unknown ids change nothing');

// ans
P.op(B, { op: 'ans', id: Q1, text: '  Ruth‮  ' });
ok(BB.q[Q1].a === 'Ruth' && BB.q[Q1].ab === B, 'ans: answers a question (cleaned), remembers who');
P.op(A, { op: 'ans', id: Q1, text: '' });
ok(!has(BB.q[Q1], 'a') && !has(BB.q[Q1], 'ab'), 'ans: an empty answer clears it');
P.op(A, { op: 'ans', id: Q1, text: 'z'.repeat(400) });
ok(BB.q[Q1].a.length === 200, 'ans: at most 200 characters');
before = J(BB);
P.op(A, { op: 'ans', id: N1, text: 'a note has no answer' });
P.op(A, { op: 'ans', id: THING, text: 'nor a clue' });
ok(J(BB) === before, 'ans: questions only');

// x (cross out)
P.op(A, { op: 'x', id: PERSON });
ok(BB.x[PERSON] === A, 'x: crosses out a clue (by whom)');
P.op(B, { op: 'x', id: PERSON });
ok(!has(BB.x, PERSON), 'x: with no on, toggles');
P.op(B, { op: 'x', id: PERSON, on: true }); P.op(B, { op: 'x', id: PERSON, on: true });
ok(BB.x[PERSON] === B, 'x: on: true is idempotent');
P.op(A, { op: 'x', id: PERSON, on: false }); P.op(A, { op: 'x', id: PERSON, on: false });
ok(!has(BB.x, PERSON), 'x: on: false is idempotent');
P.op(A, { op: 'x', id: N1, on: true }); P.op(A, { op: 'x', id: Q1, on: true });
ok(BB.x[N1] === A && BB.x[Q1] === A, 'x: notes and questions too');
P.op(A, { op: 'x', id: PERSON, on: 'yes' });
ok(BB.x[PERSON] === A, 'x: an on that is not a boolean toggles');
before = J(BB);
P.op(A, { op: 'x', id: 'nope', on: true }); P.op(A, { op: 'x', id: '__proto__', on: true }); P.op(A, { op: 'x', id: 'constructor' });
ok(J(BB) === before && !has(BB.x, '__proto__') && ({}).nope === undefined, 'x: unknown ids change nothing');

// size
P.op(A, { op: 'size', id: WORD, s: 'l' });
ok(BB.sz[WORD] === 'L' && J(BD.box(P.S(), st, WORD)) === J(BD.boxOf('word', 'L')), 'size: L (any case), and the footprint follows');
P.op(B, { op: 'size', id: Q1, s: 'S' });
ok(BB.sz[Q1] === 'S', 'size: S on a question');
P.op(B, { op: 'size', id: Q1, s: 'M' });
ok(!has(BB.sz, Q1), 'size: M is the default (dropped)');
before = J(BB);
P.op(A, { op: 'size', id: WORD, s: 'XL' }); P.op(A, { op: 'size', id: WORD }); P.op(A, { op: 'size', id: 'nope', s: 'L' });
ok(J(BB) === before, 'size: anything but S, M, L (or an unknown card) changes nothing, not even who changed it');
e = P.op(A, { op: 'note', x: BB.pos[WORD][0] + 160, y: BB.pos[WORD][1], text: 'beside a big card' });
ok(!clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 'n:A' + e.n).length, 'size: new cards keep clear of the bigger footprint');

// box: a footprint from the card's handles
var NB = BD.boxOf('note', 'M'), QB = BD.boxOf('question', 'M'), WB = BD.boxOf('word', 'M');
P.op(B, { op: 'size', id: N1, s: 'L' });
e = P.op(B, { op: 'box', id: N1, w: 260, h: 90 });
ok(J(BB.wh[N1]) === '[260,90]' && !has(BB.sz, N1) && J(BD.box(P.S(), st, N1)) === '[260,90]', 'box: a note takes any shape, and it replaces S/M/L');
ok(J(BB.ed[N1]) === J([B, e.t]), 'box: marks who changed it');
P.op(B, { op: 'box', id: N1, w: 2, h: 99999 });
ok(J(BB.wh[N1]) === J([Math.round(NB[0] * 0.5), NB[1] * 3]), 'box: a note is 0.5x to 3x its usual size on each side');
P.op(A, { op: 'box', id: Q1, w: 300.4, h: 150.6, x: 2800, y: 40, top: 1 });
ok(J(BB.wh[Q1]) === '[300,151]' && J(BB.pos[Q1]) === '[2800,40]' && BB.z[Q1] === BB.zN, 'box: a question too, rounded; x/y move it, top brings it to the front');
P.op(A, { op: 'box', id: WORD, w: WB[0] * 2, h: 5 });
ok(J(BB.wh[WORD]) === J([WB[0] * 2, WB[1] * 2]) && !has(BB.sz, WORD), 'box: a clue keeps its shape, scaled by w');
P.op(A, { op: 'box', id: WORD, w: 99999 });
ok(J(BB.wh[WORD]) === J([Math.round(WB[0] * 2.5), Math.round(WB[1] * 2.5)]), 'box: and scales 0.6x to 2.5x');
before = J(BB);
P.op(A, { op: 'box', id: N1, w: '200', h: 100 }); P.op(A, { op: 'box', id: N1, w: 200 }); P.op(A, { op: 'box', id: N1, w: NaN, h: 100 });
P.op(A, { op: 'box', id: N1, w: Infinity, h: 100 }); P.op(A, { op: 'box', id: 'nope', w: 200, h: 100 }); P.op(A, { op: 'box', id: '__proto__', w: 200, h: 100 });
ok(J(BB) === before && ({}).nope === undefined, 'box: no numbers, a note with no h, or not a card: nothing changes');
P.op(A, { op: 'box', id: N1, w: 200, h: 100, x: 'far', y: 10 });
ok(J(BB.wh[N1]) === '[200,100]' && J(BB.pos[N1]) !== J([0, 10]), 'box: x/y that are not numbers leave the card where it is');
e = P.op(B, { op: 'note', x: BB.pos[WORD][0] + 40, y: BB.pos[WORD][1] + 20, text: 'beside a resized card' });
ok(!clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 'n:B' + e.n).length, 'box: new cards keep clear of the new footprint');
P.op(A, { op: 'size', id: WORD, s: 'M' });
ok(!has(BB.wh, WORD) && !has(BB.sz, WORD) && J(BD.box(P.S(), st, WORD)) === J(WB), 'box: S/M/L afterwards drops it');
ok(J(BD.fit('note', 10, 10)) === J([Math.round(NB[0] * 0.5), Math.round(NB[1] * 0.5)]) && BD.fit('note', 100) === null && BD.fit('word', 'x') === null, 'fit: the same limits for the page');
ok(J(BD.boxOf('note', 'L', null, [210, 99])) === '[210,99]' && BD.FREE.note && BD.FREE.question && !BD.FREE.person, 'boxOf: a wh wins; FREE: the cards that take any shape');
ok(J(BD.fit('sketch', 352, 0, { w: 400, h: 300 })) === J([352, 2 * BD.boxOf('sketch', 'M', { w: 400, h: 300 })[1]]), 'fit: a sketch keeps its own shape');
void QB;

// top
var z0 = BB.zN;
P.op(B, { op: 'top', id: LIE });
ok(BB.z[LIE] === z0 + 1 && BB.zN === z0 + 1, 'top: brings a card to the front');
P.op(B, { op: 'top', id: 'nope' });
ok(BB.zN === z0 + 1, 'top: unknown ids change nothing');

// str
var s0 = BB.strings.length;
e = P.op(A, { op: 'str', a: Q1, b: N1, l: '  because\u0000\nof the bell ' });
var S1 = BB.strings[BB.strings.length - 1];
ok(BB.strings.length === s0 + 1 && S1.id === A + e.n && S1.a === Q1 && S1.b === N1 && S1.by === A && S1.t === e.t, 'str: between a question and a note: {id: <by><n>, a, b, by, t}');
ok(S1.l === 'because of the bell', 'str: the label is cleaned');
P.op(A, { op: 'str', a: N1, b: Q1 });
ok(BB.strings.length === s0 + 1, 'str: the same pair again from the same player is ignored (either way round)');
P.op(B, { op: 'str', a: N1, b: Q1 });
ok(BB.strings.length === s0 + 2, 'str: the partner may tie the same pair (their color)');
P.op(A, { op: 'str', a: PERSON, b: THING }); P.op(A, { op: 'str', a: LIE, b: WORD });
ok(BB.strings.length === s0 + 4, 'str: between any two clues');
before = J(BB);
P.op(A, { op: 'str', a: PERSON, b: PERSON });
P.op(A, { op: 'str', a: PERSON, b: 'nope' });
P.op(A, { op: 'str', a: '__proto__', b: PERSON });
P.op(A, { op: 'str', a: PERSON });
ok(J(BB) === before, 'str: a card to itself, or to something that is not a card, is refused');
P.op(B, { op: 'unstr', sid: S1.id });
ok(!BB.strings.some(function (s) { return s.id === S1.id; }) && BB.strings.length === s0 + 3, 'unstr: as before, either player');

// del / qdel
e = P.op(B, { op: 'note', x: 2400, y: 2400, text: 'to be removed' });
var N3 = 'n:B' + e.n;
P.op(A, { op: 'str', a: N3, b: PERSON }); P.op(B, { op: 'x', id: N3 }); P.op(B, { op: 'size', id: N3, s: 'L' }); P.op(B, { op: 'top', id: N3 });
P.op(B, { op: 'box', id: N3, w: 200, h: 100 }); P.op(B, { op: 'size', id: N3, s: 'L' });
P.op(A, { op: 'del', id: N3 });
ok(!has(BB.note, N3) && !has(BB.pos, N3) && !has(BB.x, N3) && !has(BB.sz, N3) && !has(BB.z, N3) && !has(BB.ed, N3) && !has(BB.wh, N3), 'del: removes a note and all it had');
e = P.op(B, { op: 'note', x: 2400, y: 2600, text: 'resized, then removed' });
P.op(B, { op: 'box', id: 'n:B' + e.n, w: 200, h: 100 }); P.op(B, { op: 'del', id: 'n:B' + e.n });
ok(!has(BB.wh, 'n:B' + e.n), 'del: and its own footprint');
ok(!BB.strings.some(function (s) { return s.a === N3 || s.b === N3; }), 'del: and its strings');
before = J(BB);
P.op(A, { op: 'del', id: PERSON }); P.op(A, { op: 'qdel', id: THING }); P.op(A, { op: 'del', id: 'nope' }); P.op(A, { op: 'del', id: '__proto__' });
ok(J(BB) === before && has(BB.pos, PERSON) && has(BB.pos, THING), 'del / qdel: clues can never be removed');
e = P.op(A, { op: 'q', x: 2600, y: 2600, text: 'gone soon' });
P.op(B, { op: 'qdel', id: 'q:A' + e.n });
ok(!has(BB.q, 'q:A' + e.n) && !has(BB.pos, 'q:A' + e.n), 'qdel: as before');

// ink / unink
var stroke = { c: '#E05D5D', w: 4, o: 1, d: 'M10 10 Q20 20 30 10 L40 40 C1 2 3 4 5.5 -6 Z' };
var ink0 = BB.ink.length;
var ia = P.op(A, Object.assign({ op: 'ink' }, stroke)), ib = P.op(B, Object.assign({ op: 'ink' }, stroke)), ia2 = P.op(A, Object.assign({ op: 'ink' }, stroke, { w: 99, o: 0 }));
ok(BB.ink.length === ink0 + 3, 'ink: strokes are added');
var I1 = BB.ink[ink0];
ok(J(I1) === J({ id: 'i:A' + ia.n, by: A, c: '#e05d5d', w: 4, o: 1, d: stroke.d }), 'ink: {id: i:<by><n>, by, c, w, o, d}, only those');
ok(BB.ink[ink0 + 2].w === 40 && BB.ink[ink0 + 2].o === 0.1, 'ink: width and opacity are clamped');
before = J(BB);
P.op(A, { op: 'ink', c: 'red', w: 3, o: 1, d: 'M0 0L1 1' });
P.op(A, { op: 'ink', c: '#000000', w: 3, o: 1, d: 'M0 0 A 1 1 0 0 1 5 5' });
P.op(A, { op: 'ink', c: '#000000', w: 3, o: 1, d: 'M0 0"/><script>alert(1)</script>' });
P.op(A, { op: 'ink', c: '#000000', w: 3, o: 1, d: 'L0 0' });
P.op(A, { op: 'ink', c: '#000000', w: 3, o: 1, d: 'M' + ' 1'.repeat(6001) });
P.op(A, { op: 'ink', c: '#000000', w: 3, o: 1, d: 'M0 0L1 1', pad: 'p'.repeat(14000) });
ok(J(BB) === before, 'ink: bad colors, paths, oversize paths and oversize events are refused');
P.op(B, { op: 'unink', id: 'i:A' + ia.n });
ok(BB.ink.length === ink0 + 3, 'unink: you cannot remove your partner’s strokes');
P.op(A, { op: 'unink', id: 'i:A' + ia.n });
ok(BB.ink.length === ink0 + 2 && BB.ink[ink0].id === 'i:B' + ib.n, 'unink: your own, by id');
P.op(A, { op: 'unink', all: 'true' });
ok(BB.ink.length === ink0 + 2, 'unink: all must be true itself');
P.op(A, { op: 'unink', all: true });
ok(BB.ink.length === ink0 + 1 && BB.ink[ink0].by === B && ia2, 'unink: all: true removes all of yours, none of theirs');

// The events themselves: refused ops are still "ok" (nothing changes timing for old games).
ok(P.all.filter(function (x) { return x.type === 'board'; }).every(function (x) { return P.ok(x); }), 'every board event, refused or not, is accepted');
ok(Object.keys(Object.prototype).length === 0 && ({}).x === undefined, 'nothing reached Object.prototype');
// Unknown ops, and a board missing the new fields (as an older page might have it) do no harm
before = J(BB);
P.op(A, { op: 'explode', id: PERSON }); P.op(A, {}); P.op(A, { op: null });
ok(J(BB) === before, 'unknown ops change nothing');
(function () {
  var p = new Play('aurelia', DUMPS.aurelia.slice(0, 120)), b = p.B();
  ['note', 'sk', 'x', 'sz', 'z', 'zN', 'ink', 'ed'].forEach(function (k) { delete b[k]; });
  var c = Object.keys(b.pos)[0];
  p.op(A, { op: 'x', id: c }); p.op(A, { op: 'note', text: 'hi' }); p.op(A, { op: 'ink', c: '#000000', d: 'M0 0L5 5' });
  ok(b.x[c] === A && Object.keys(b.note).length === 1 && b.ink.length === 1 && b.zN === 0, 'a board without the new fields gets them');
})();

// ------------------------------------------------------------------ 4. sketches: validated exactly
var ITEM = Object.keys(st.items)[0], NPC = Object.keys(st.npcs)[0], PZ = Object.keys(st.puzzles)[0];
function sk(o) { return Object.assign({ v: 1, w: 400, h: 300, title: 'Plan', base: null, tf: { rot: 0, fx: false, fy: false, inv: false, gray: false }, strokes: [], texts: [], bg: null }, o); }
var clean = BD.sketch(sk({
  w: 400.6, h: 300, title: ' The \u0000tea\ntray‮ ' + 'w'.repeat(80), base: { t: 'item', id: ITEM, extra: 1 }, bg: '#FFFFFF',
  tf: { rot: '90', fx: true, fy: 'yes', inv: 1, gray: true, hi: 'yes', lift: true, evil: '<b>' },
  strokes: [stroke, { c: '#00ff00', w: 0, o: 5, d: 'M0 0L9 9', onload: 'x' }, { c: 'blue', d: 'M0 0L1 1' }, { c: '#000000', d: 'M0 0 H 5' }, null, 'M0 0'],
  texts: [{ x: -5, y: 9999, s: 200, c: 'nope', t: ' Gate\nC ' }, { x: 10, y: 10, t: '' }, { x: 1, y: 2, s: 3, c: '#123ABC', t: 'q'.repeat(300) }, 7],
  html: '<img onerror=alert(1)>'
}), st);
ok(clean && clean.v === 1 && clean.w === 401 && clean.h === 300, 'sketch: kept, size rounded');
ok(J(Object.keys(clean).sort()) === J(['base', 'bg', 'h', 'strokes', 'texts', 'tf', 'title', 'v', 'w']), 'sketch: only the known fields');
ok(clean.title.length === 60 && clean.title.indexOf('The tea tray') === 0, 'sketch: title cleaned, single line, at most 60');
ok(J(clean.base) === J({ t: 'item', id: ITEM }), 'sketch: base item kept (just t and id)');
ok(J(clean.tf) === J({ rot: 90, fx: true, fy: false, inv: false, gray: true, hi: false, lift: true }), 'sketch: tf normalized (rot 0/90/180/270, flags true only if true)');
ok(clean.bg === '#ffffff', 'sketch: bg color');
ok(clean.strokes.length === 2 && J(clean.strokes[1]) === J({ c: '#00ff00', w: 1, o: 1, d: 'M0 0L9 9' }), 'sketch: bad strokes dropped, good ones clamped: ' + J(clean.strokes));
ok(clean.texts.length === 2 && J(clean.texts[0]) === J({ x: 0, y: 300, s: 96, c: '#1b2522', t: 'Gate C' }), 'sketch: texts clamped to the canvas, default color: ' + J(clean.texts[0]));
ok(clean.texts[1].t.length === 120 && clean.texts[1].s === 8 && clean.texts[1].c === '#123abc', 'sketch: text at most 120, size 8..96');
ok(BD.sketch(sk({ v: 2 }), st) === null && BD.sketch(sk({ v: '1' }), st) === null && BD.sketch(null, st) === null && BD.sketch('x', st) === null, 'sketch: v must be 1');
ok(BD.sketch(sk({ w: 'wide' }), st) === null && BD.sketch(sk({ h: null }), st) === null, 'sketch: w and h are required');
ok(BD.sketch(sk({ w: 5, h: 99999 }), st).w === 64 && BD.sketch(sk({ w: 5, h: 99999 }), st).h === 1200, 'sketch: w, h clamped to 64..1200');
ok(J(BD.sketch(sk({ base: { t: 'npc', id: NPC } }), st).base) === J({ t: 'npc', id: NPC }) && J(BD.sketch(sk({ base: { t: 'pz', id: PZ } }), st).base) === J({ t: 'pz', id: PZ }) && J(BD.sketch(sk({ base: { t: 'clue', id: THING } }), st).base) === J({ t: 'clue', id: THING }), 'sketch: base may be an npc, puzzle or clue');
var FEAT = Object.keys(st.features || {})[0];
ok(J(BD.sketch(sk({ base: { t: 'pic', id: ITEM } }), st).base) === J({ t: 'pic', id: ITEM }) && (!FEAT || J(BD.sketch(sk({ base: { t: 'pic', id: FEAT } }), st).base) === J({ t: 'pic', id: FEAT })) && BD.sketch(sk({ base: { t: 'pic', id: 'nope' } }), st).base === null, 'sketch: a picture of an item or a feature');
ok([{ t: 'item', id: 'nope' }, { t: 'npc', id: ITEM }, { t: 'room', id: ITEM }, { t: 'item', id: '__proto__' }, { t: 'item' }, { id: ITEM }, 'item'].every(function (b) { return BD.sketch(sk({ base: b }), st).base === null; }), 'sketch: a base that is not in the story is dropped');
ok([0, 45, 360, -90, 'x'].every(function (r) { return BD.sketch(sk({ tf: { rot: r } }), st).tf.rot === 0; }) && BD.sketch(sk({ tf: 'x' }), st).tf.rot === 0, 'sketch: other rotations are 0');
ok(BD.sketch(sk({ bg: 'red' }), st).bg === null && BD.sketch(sk({ bg: '#abc' }), st).bg === null, 'sketch: bg must be #rrggbb');
var many = [];
for (var i = 0; i < 700; i++) many.push({ c: '#000000', w: 2, o: 1, d: 'M0 0L1 1' });
ok(BD.sketch(sk({ strokes: many }), st).strokes.length === 600, 'sketch: at most 600 strokes');

// the op
e = P.op(B, { op: 'sketch', x: 3000, y: 3000, sketch: sk({ title: 'Coach D', base: { t: 'item', id: ITEM }, strokes: [stroke], texts: [{ x: 10, y: 20, s: 16, c: '#000000', t: '<b>D</b>' }] }) });
var K1 = 's:B' + e.n;
ok(has(BB.sk, K1) && BB.sk[K1].by === B && BB.sk[K1].sk.title === 'Coach D' && J(BB.pos[K1]) === '[3000,3000]', 'sketch: pinned as s:<by><n>, where it was dropped');
ok(BB.sk[K1].sk.texts[0].t === '<b>D</b>', 'sketch: text is kept as text (the page never parses it)');
ok(J(BD.box(P.S(), st, K1)) === J(BD.boxOf('sketch', 'M', { w: 400, h: 300 })), 'sketch: footprint from its aspect');
e = P.op(A, { op: 'sketch', x: 3000, y: 3000, sketch: sk({ w: 300, h: 600 }) });
ok(!clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 's:A' + e.n).length, 'sketch: dropped on a card, nudged to a free spot');
e = P.op(A, { op: 'sketch', sketch: sk({}) });
ok(has(BB.sk, 's:A' + e.n) && !clashes(P.S(), st, Object.keys(BB.pos), BD.GAP, 's:A' + e.n).length, 'sketch: with no x/y, placed in reading order');
P.op(A, { op: 'x', id: K1 }); P.op(A, { op: 'size', id: K1, s: 'L' }); P.op(A, { op: 'str', a: K1, b: PERSON });
ok(BB.x[K1] === A && BB.sz[K1] === 'L' && BB.strings.some(function (s) { return s.a === K1; }), 'sketch: can be crossed out, resized, tied');
before = J(BB);
P.op(A, { op: 'sketch', x: 10, y: 10, sketch: sk({ v: 2 }) });
P.op(A, { op: 'sketch', x: 10, y: 10 });
var big = [];
for (i = 0; i < 3; i++) big.push({ c: '#000000', w: 2, o: 1, d: 'M0 0' + ' L1 1'.repeat(1000) });
P.op(A, { op: 'sketch', x: 10, y: 10, sketch: sk({ strokes: big }) });
ok(J(BB) === before, 'sketch: invalid, missing, or over ' + BD.EV_MAX + ' bytes: refused');
P.op(A, { op: 'edit', id: K1, text: 'x' }); P.op(A, { op: 'ans', id: K1, text: 'x' });
ok(J(BB) === before, 'sketch: has no text to edit or answer');
P.op(B, { op: 'del', id: K1 });
ok(!has(BB.sk, K1) && !has(BB.pos, K1) && !BB.strings.some(function (s) { return s.a === K1 || s.b === K1; }), 'sketch: del removes it and its strings');

// cleanText and cleanStroke, directly
ok(BD.text('a b\tc\n\nd', 100) === 'a b c d' && BD.text('a\r\n\r\n\r\nb', 100, true) === 'a\n\nb' && BD.text(null, 5) === '' && BD.text(12345, 3) === '123', 'text(): single / multi line, non-strings');
ok(BD.stroke({ c: '#000000', w: '7', o: '0.5', d: 'M1,2 L-3.5,4' }).w === 7 && BD.stroke({ c: '#000000', w: 'x', d: 'M0 0' }).w === 3, 'stroke(): numeric strings ok, defaults otherwise');

// ------------------------------------------------------------------ 5. limits
(function () {
  var p = new Play('aurelia', DUMPS.aurelia.slice(0, 200)), b = p.B();
  for (var k = 0; k < 300; k++) p.op(k % 2 ? A : B, { op: 'q', x: 24 + (k % 20) * 10, y: 3000, text: 'q' + k });
  p.op(A, { op: 'note', text: 'one too many' }); p.op(A, { op: 'q', x: 0, y: 0, text: 'one too many' }); p.op(A, { op: 'sketch', sketch: sk({}) });
  ok(Object.keys(b.q).length === 300 && !Object.keys(b.note).length && !Object.keys(b.sk).length, 'at most 300 notes, questions and sketches together');
  for (k = 0; k < 805; k++) p.op(k % 2 ? A : B, { op: 'ink', c: '#000000', w: 2, o: 1, d: 'M0 0L' + k + ' 1' });
  ok(b.ink.length === 800, 'at most 800 marker strokes');
  var ids = Object.keys(b.q), n = 0;
  for (var x = 0; x < ids.length && n < 610; x++) for (var y = x + 1; y < ids.length && n < 610; y++, n++) p.op(A, { op: 'str', a: ids[x], b: ids[y] });
  ok(b.strings.length === 600, 'at most 600 strings');
})();

// ------------------------------------------------------------------ 6. many notes and sketches dropped on one spot never overlap
(function () {
  var p = new Play('linden', DUMPS.linden), b = p.B(), S = p.S(), r = rng(7), bad = [];
  var spot = b.pos[clueOf(S, p.story, 'thing')[0]];
  p.op(A, { op: 'size', id: clueOf(S, p.story, 'word')[0], s: 'L' });
  for (var k = 0; k < 60; k++) {
    var e1 = r() < 0.75
      ? p.op(r() < 0.5 ? A : B, { op: 'note', x: spot[0] + Math.round(r() * 60), y: spot[1] + Math.round(r() * 60), text: 'n' + k })
      : p.op(r() < 0.5 ? A : B, { op: 'sketch', x: spot[0], y: spot[1], sketch: sk({ w: 100 + Math.round(r() * 900), h: 100 + Math.round(r() * 900) }) });
    var id = (e1.op === 'note' ? 'n:' : 's:') + e1.by + e1.n;
    if (!has(b.pos, id)) { bad.push(id + ' missing'); continue; }
    bad = bad.concat(clashes(S, p.story, Object.keys(b.pos), BD.GAP, id));
  }
  ok(!bad.length, '60 notes and sketches on one spot: each lands clear of every card: ' + bad.slice(0, 4).join(', '));
  // free(near) is the nearest free spot: no spot on a fine grid around it is clear and nearer.
  var R = Object.keys(b.pos).map(function (id) { return rect(S, p.story, id); }), w = 152, h = 136, cx = spot[0] + 300, cy = spot[1] + 200;
  var at = BD.free(S, p.story, w, h, { near: [cx, cy] }), d = Math.hypot(at[0] + w / 2 - cx, at[1] + h / 2 - cy), better = null;
  for (var gx = Math.max(24, cx - d - w); gx <= cx + d && !better; gx += 4) {
    for (var gy = Math.max(24, cy - d - h); gy <= cy + d && !better; gy += 4) {
      if (Math.hypot(gx + w / 2 - cx, gy + h / 2 - cy) >= d - 1) continue;
      var c = [gx, gy, gx + w, gy + h];
      if (!R.some(function (q) { return near(q, c, BD.GAP); })) better = c;
    }
  }
  ok(!R.some(function (q) { return near(q, [at[0], at[1], at[0] + w, at[1] + h], BD.GAP); }), 'free(near): the spot is clear');
  ok(!better, 'free(near): no nearer clear spot (' + Math.round(d) + 'px; found ' + J(better) + ')');
  var rd = BD.free(S, p.story, 172, 76, { top: 24, right: BD.W });
  ok(rd[0] + 172 <= BD.W && !Object.keys(b.pos).some(function (id) { return near(rect(S, p.story, id), [rd[0], rd[1], rd[0] + 172, rd[1] + 76], BD.GAP); }), 'free(reading order): a clear spot inside the board width');
})();

// ------------------------------------------------------------------ 7. determinism: two players, events arriving in any order
(function () {
  var p = new Play('aurelia', DUMPS.aurelia), r = rng(42), S = p.S(), cards = Object.keys(S.clues).filter(function (c) { return has(p.story.clues, c); });
  var mineIds = [];
  for (var k = 0; k < 160; k++) {
    var by = r() < 0.5 ? A : B, x = Math.round(r() * 1400), y = Math.round(r() * 1800), c = pick(r, cards.concat(mineIds)), at = r() < 0.2 ? p.t : null, e1;
    switch (Math.floor(r() * 12)) {
      case 0: e1 = p.op(by, { op: 'note', x: x, y: y, text: 'note ' + k }, at); mineIds.push('n:' + by + e1.n); break;
      case 1: e1 = p.op(by, { op: 'q', x: x, y: y, text: 'q ' + k }, at); mineIds.push('q:' + by + e1.n); break;
      case 2: e1 = p.op(by, { op: 'sketch', x: x, y: y, sketch: sk({ w: 200 + k, h: 300 }) }, at); mineIds.push('s:' + by + e1.n); break;
      case 3: p.op(by, { op: 'mv', card: c, x: x, y: y, top: r() < 0.5 ? 1 : 0 }, at); break;
      case 4: p.op(by, { op: 'str', a: c, b: pick(r, cards.concat(mineIds)) }, at); break;
      case 5: p.op(by, { op: 'x', id: c }, at); break;
      case 6: p.op(by, { op: 'size', id: c, s: pick(r, ['S', 'M', 'L']) }, at); break;
      case 7: p.op(by, { op: 'edit', id: c, text: 'edited ' + k }, at); p.op(by, { op: 'ans', id: c, text: 'answer ' + k }); break;
      case 8: p.op(by, { op: 'del', id: c }, at); break;
      case 9: p.op(by, { op: 'ink', c: '#3f7fd9', w: 3, o: 1, d: 'M' + x + ' ' + y + 'L' + y + ' ' + x }, at); break;
      case 10: p.op(by, { op: 'unink', id: 'i:' + by + Math.floor(r() * p.n[by]) }, at); break;
      default: p.op(by, { op: 'top', id: c }, at);
    }
  }
  S = p.S();   // a partner's event "in the past" replays everything into a new state
  var ref = J(S.board), evs = p.all;
  var g1 = new E.Game(p.story); g1.add(evs.slice());
  var g2 = new E.Game(p.story); g2.add(evs.filter(function (x) { return x.by === A; })); g2.add(evs.filter(function (x) { return x.by === B; }));
  var g3 = new E.Game(p.story), sh = evs.slice(), r3 = rng(9);
  for (var i = sh.length - 1; i > 0; i--) { var j = Math.floor(r3() * (i + 1)), tmp = sh[i]; sh[i] = sh[j]; sh[j] = tmp; }
  for (i = 0; i < sh.length;) { var m = 1 + Math.floor(r3() * 6); g3.add(sh.slice(i, i + m)); i += m; }
  var g4 = new E.Game(p.story); g4.add(evs.slice()); g4.replayAll();
  ok(J(g1.state.board) === ref, 'determinism: all at once = one by one');
  ok(J(g2.state.board) === ref, 'determinism: A’s lane then B’s lane = one by one');
  ok(J(g3.state.board) === ref, 'determinism: shuffled, in random batches = one by one');
  ok(J(g4.state.board) === ref, 'determinism: replayAll = one by one');
  var b = S.board, ids = b.strings.map(function (s) { return s.id; }).concat(b.ink.map(function (s) { return s.id; }));
  ok(ids.length === Object.keys(ids.reduce(function (o, x) { o[x] = 1; return o; }, {})).length, 'determinism: string and stroke ids are unique');
  ok(Object.keys(b.note).length + Object.keys(b.q).length + Object.keys(b.sk).length > 20 && b.ink.length > 3 && b.strings.length > 5, 'determinism: the script did make cards, strokes and strings');
})();

// ------------------------------------------------------------------ 8. old games: the old ops replay as before
// The board ops as they were before notes, sketches and the rest (for comparison).
function oldBoardOp(ctx, ev) {
  var S = ctx.S, B = S.board, me = ctx.me;
  var clamp = function (v) { v = +v; return isFinite(v) ? Math.max(-200, Math.min(4000, Math.round(v))) : 0; };
  switch (ev.op) {
    case 'mv': if (ev.card && (S.clues[ev.card] || B.q[ev.card])) B.pos[ev.card] = [clamp(ev.x), clamp(ev.y)]; break;
    case 'str': {
      if (!ev.a || !ev.b || ev.a === ev.b) return;
      var dup = B.strings.some(function (s) { return s.by === me && ((s.a === ev.a && s.b === ev.b) || (s.a === ev.b && s.b === ev.a)); });
      if (!dup) B.strings.push({ id: me + ctx.ev.n, a: ev.a, b: ev.b, by: me, l: String(ev.l || '').slice(0, 60) });
      break;
    }
    case 'unstr': B.strings = B.strings.filter(function (s) { return s.id !== ev.sid; }); break;
    case 'q': { var id = 'q:' + me + ctx.ev.n; B.q[id] = { text: String(ev.text || '').slice(0, 200), by: me }; B.pos[id] = [clamp(ev.x), clamp(ev.y)]; break; }
    case 'qedit': if (B.q[ev.id]) B.q[ev.id].text = String(ev.text || '').slice(0, 200); break;
    case 'qdel': delete B.q[ev.id]; delete B.pos[ev.id]; B.strings = B.strings.filter(function (s) { return s.a !== ev.id && s.b !== ev.id; }); break;
  }
}
Object.keys(STORIES).forEach(function (sid) {
  var p = new Play(sid, DUMPS[sid]), S = p.S(), b = p.B(), r = rng(sid.length * 1000 + 3);
  var old = { pos: JSON.parse(J(b.pos)), strings: [], q: {} }, oldS = { clues: S.clues, board: old };
  var cards = Object.keys(S.clues).filter(function (c) { return has(p.story.clues, c); }), qs = [], gone = [];
  var words = ['who', 'rang', 'the bell', 'at', '11.50', 'and why', 'Ruth', 'the tray', '“quoted”', 'é'];
  function txt(n) { var s = []; for (var k = 0; k < n; k++) s.push(pick(r, words)); return s.join(' '); }
  function run(by, body) { var e1 = p.op(by, body); oldBoardOp({ S: oldS, me: by, ev: e1 }, e1); return e1; }
  for (var k = 0; k < 400; k++) {
    var by = r() < 0.5 ? A : B, live = cards.concat(qs), roll = r();
    if (roll < 0.3) run(by, { op: 'mv', card: pick(r, r() < 0.9 ? live : gone.concat(['nope'])), x: r() < 0.1 ? 'x' : Math.round(r() * 4600) - 300, y: r() < 0.1 ? String(Math.round(r() * 900)) : Math.round(r() * 4600) - 300 });
    else if (roll < 0.5) { var a = pick(r, live), c = r() < 0.1 ? a : pick(r, live); run(by, r() < 0.5 ? { op: 'str', a: a, b: c } : { op: 'str', a: a, b: c, l: txt(1 + Math.floor(r() * 3)) }); }
    else if (roll < 0.58 && old.strings.length) run(by, { op: 'unstr', sid: r() < 0.8 ? pick(r, old.strings).id : 'Z9' });
    else if (roll < 0.75) { var e1 = run(by, { op: 'q', x: Math.round(r() * 1200), y: Math.round(r() * 2000), text: txt(1 + Math.floor(r() * 70)) }); qs.push('q:' + by + e1.n); }
    else if (roll < 0.9 && qs.length) run(by, { op: 'qedit', id: pick(r, qs.concat(gone)), text: txt(1 + Math.floor(r() * 60)) });
    else if (qs.length) { var q = pick(r, qs.concat(gone)); run(by, { op: 'qdel', id: q }); if (qs.indexOf(q) >= 0) { qs.splice(qs.indexOf(q), 1); gone.push(q); } }
  }
  var now = { pos: b.pos, strings: b.strings.map(function (s) { return { id: s.id, a: s.a, b: s.b, by: s.by, l: s.l }; }), q: b.q };
  ok(J(now.pos) === J(old.pos), sid + ': old ops: the same places as before');
  ok(J(now.strings) === J(old.strings), sid + ': old ops: the same strings as before (' + old.strings.length + ')');
  ok(J(now.q) === J(old.q), sid + ': old ops: the same questions as before (' + Object.keys(old.q).length + ')');
  ok(!Object.keys(b.note).length && !Object.keys(b.sk).length && !Object.keys(b.x).length && !Object.keys(b.sz).length && !Object.keys(b.z).length && !b.ink.length, sid + ': old ops add nothing new but who-changed-what');
  ok(p.all.every(function (x) { return p.ok(x) || x.type !== 'board'; }), sid + ': old ops are all accepted, as before');
  var again = new E.Game(p.story); again.add(p.all.slice().reverse());
  ok(J(again.state.board) === J(b), sid + ': old ops: replay gives the same board');
});

t.done('keepers-board');
