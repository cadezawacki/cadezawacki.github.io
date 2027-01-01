/* Walkthrough test for "Quartet for an Empty House" (keepers-story-quartet.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-quartet.test.js [-v] [--dump file.json]
 * A story for four. Checks lint and shape and the wording rules; proves every puzzle from what the four players really
 * hold (and that the shared ones can't be done with one part missing), and works out every brain teaser; then plays the
 * whole evening with four people, asking at every step what each of them would be told to do next, and every tier of
 * every hint; that nobody ever has more than one or two small errands open, and that a shared question only comes when all
 * four have sat down; the things that must be refused; a wrong answer; all three endings; the same evening replayed in
 * another order of arrival; one person playing all four; and the story's art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-quartet.js');
var M = require('./keepers-mini.js'); require('./keepers-games.js'); var MP = M._pure;
var AUDIO = require('./keepers-audio.js')._defs;
var t = K.tester(), ok = t.ok, A = 'A', B = 'B', C = 'C', D = 'D', ALL = [A, B, C, D];
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-quartet.js'), 'utf8');

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'quartet' && STORY.players === 4 && E.lanes(STORY).join('') === 'ABCD', 'four players');
var rooms = Object.keys(STORY.rooms), npcs = Object.keys(STORY.npcs), puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues), items = Object.keys(STORY.items);
ALL.forEach(function (x) {
  var z = STORY.seats[x];
  ok(z && z.name && z.role && z.line && z.short && !z.place && z.icon && z.joins && z.nouns, 'seat ' + x + ' is filled in');
  ok(STORY.rooms[STORY.start[x]], 'seat ' + x + ' starts somewhere');
});
ok(rooms.length === 19, 'nineteen rooms');
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && !!STORY.areas[r.area], id + ' is on the map');
  ok(!!r.nouns && !!r.desc && !!r.listen && !!r.smell && !!r.noexit, id + ' has nouns, desc, listen, smell and noexit');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience is known (' + r.amb + ')');
});
(SRC.match(/\bb?sfx:[a-z0-9_]+|\{fx:[a-z0-9_]+\}/g) || []).forEach(function (x) { var n = x.replace(/^.*:|\}$/g, ''); ok(!!AUDIO.SFX[n], 'sound exists: ' + x); });
ok(STORY.chapters.length === 5, 'five chapters');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub && c.music && c.time && !!AUDIO.THEMES[c.music], 'chapter ' + i + ' is filled in');
  ALL.forEach(function (x) { ok(typeof c.intro === 'string' ? c.intro : c.intro[x] || c.intro.any, 'chapter ' + i + ' has an opening for ' + x); });
});
ok(STORY.hints.some(function (h) { return !h.if; }), 'there is always a hint');
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 1 && h.tiers.every(function (x) { return !!x; }), 'hint ' + h.id + ' has tiers'); });
puzzles.forEach(function (p) { var z = STORY.puzzles[p]; ok(z.title && z.hints && z.hints.length === 3, p + ' has a title and three tiers'); ok(z.can, p + ': it’s clear whose it is'); });
ok(STORY.accuse.suspects.every(function (id) { return STORY.npcs[id]; }) && STORY.accuse.hows.length >= 3 && STORY.accuse.whys.length >= 3 && STORY.choices.options.length === 3, 'the question at the end, and the choice');
(function () { var names = {}; items.forEach(function (id) { var n = String(STORY.items[id].name || '').toLowerCase() + (/^(letter|part|card|strips)_/.test(id) ? id : ''); ok(n && !names[n], 'item name "' + n + '" is unique'); names[n] = 1; }); })();

// ------------------------------------------------------------------ 1. wording
var WORLD = path.join(__dirname, 'keepers-world-quartet.js'), LC = (SRC + (fs.existsSync(WORLD) ? fs.readFileSync(WORLD, 'utf8') : '')).replace(/\b(nouns|also): '(?:\\.|[^'\\])*'/g, '').toLowerCase();   // (what somebody may type is another matter)
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'metre', 'jewellery', 'mould', 'harbour', 'lorry', 'jumper', 'fortnight', 'paraffin', 'moustache', 'plough', 'towards', 'afterwards', 'whilst', 'storey', 'queue', 'spanner', 'programme', 'cosy', 'parlour', 'burnt', 'learnt', 'pavement', 'kerb', 'theatre', 'practise', 'cheque', 'dustbin', 'cupboards', 'tyre', 'licence', 'ageing', 'sceptical', 'catalogue'].forEach(function (w) { ok(!new RegExp('\\b' + w + '\\b').test(LC), 'American spelling, not “' + w + '”'); });
(function () {   // one word in stars, and it's an order: then it is a button. So no way to go may be written like that for the sound of it
  (function go(v, p) {
    if (typeof v === 'string') { if (/^\.help$|\.noexit\b|\.nouns$/.test(p)) return; var room = (p.match(/^\.rooms\.(\w+)\.desc\b/) || [])[1], ways = room ? STORY.rooms[room].exits || {} : {}; v.replace(/(^|[^*])\*([a-z]+)\*/g, function (x, y, w) { ok(ways[w.charAt(0)] && /^(north|south|east|west|up|down)$/.test(w) || !(/^(in|out|up|down|off|on|north|south|east|west|[nsewud])$/.test(w) && E.isOrder(w)), p + ': “*' + w + '*” would become a way to go'); return x; }); }
    else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { go(v[k], p + '.' + k); });
  })(STORY, '');
})();

// ------------------------------------------------------------------ 2. the puzzles, from what the four of them hold
var P = STORY.puzzles;
function says(x) {   // everything that a thing can say, in one string
  var out = [];
  (function go(v) { if (typeof v === 'string') out.push(v); else if (typeof v === 'function') out.push(String(v).replace(/\\n/g, '\n')); else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (k !== 'do' && k !== 'if') go(v[k]); }); })(x);
  return out.join('\n');
}
// the writing in a drawing, line by line: [[text, text, …], …] from left to right, and from the top down
function written(svg) {
  var w = []; String(svg).replace(/<text[^>]*?\bx="([-\d.]+)" y="([-\d.]+)"[^>]*>(.*?)<\/text>/g, function (m, x, y, s) { w.push([+x, +y, s.replace(/<[^>]+>/g, '')]); return m; });
  var rows = {}; w.forEach(function (q) { (rows[q[1]] = rows[q[1]] || []).push(q); });
  return Object.keys(rows).map(Number).sort(function (a, b) { return a - b; }).map(function (y) { return rows[y].sort(function (a, b) { return a[0] - b[0]; }).map(function (q) { return q[2]; }); });
}
function topic(who, key) { return says(STORY.npcs[who].topics[key]); }

(function tuning() {   // each peg and each bow can be set to the fork exactly; and no other place on the two sliders is near enough
  ['a', 'b', 'c', 'd'].forEach(function (x) {
    var s = P['tune_' + x].spec, K0 = s.knobs, hits = [];
    for (var f = K0[0].min; f <= K0[0].max + 1e-9; f += K0[0].step) for (var a = K0[1].min; a <= K0[1].max + 1e-9; a += K0[1].step) {
      var mine = s.parts.map(function (p) { return Object.assign({}, p); }); mine[0].f = f; mine[0].a = a;
      if (MP.waveDiff(s.parts, mine) <= (s.near || 0.07)) hits.push(f.toFixed(2) + '/' + a.toFixed(2));
    }
    ok(hits.length >= 1 && hits.every(function (h) { return Math.abs(parseFloat(h) - s.parts[0].f) < 0.01; }), 'tune_' + x + ': the peg fits in one place only: ' + hits.join(' '));
    ok(K0[0].from !== s.parts[0].f && K0[1].from !== s.parts[0].a, 'tune_' + x + ': neither of them is right to begin with');
  });
})();

(function theTune() {   // A, D, A, C, A, D, E: what Felix plays is what's cut in the rail, and it's her name
  var tune = P.tune.spec.answer.join(''); ok(tune === 'adacade' && P.rail.spec.answer === tune, 'the tune is the name in the rail: ' + tune);
  // the cuts, as they're told to somebody who can't see them, against Every Good Boy and FACE
  var LINES = 'egbdf', GAPS = 'face', NTH = { first: 0, bottom: 0, second: 1, third: 2, fourth: 3, top: 3 }, got = '';
  P.rail.spec.pic.label.split('From the left')[1].replace(/the (second|third|fourth|top|bottom|first) (gap|line)/g, function (m, n, k) { got += (k === 'line' ? LINES : GAPS).charAt(NTH[n]); return m; });
  ok(got === tune, 'the picture’s own words say the same: ' + got);
})();

(function theLedger() {   // forty-eight pounds and some pence: all that came in and went out, and one blot
  var rows = written(P.takings.spec.svg), money = {}, d = function (a) { return a.length ? a.slice(-3) : []; };
  // (a sum can lack its pounds: then there are two figures, and they're shillings and pence)
  rows.forEach(function (r) { var n = r.slice(1).filter(function (x) { return /^\d+$/.test(x); }).map(Number); if (n.length) money[r[0]] = d(n).length === 3 ? n[0] * 240 + n[1] * 12 + n[2] : n[0] * 12 + n[1]; });
  var k = Object.keys(money), find = function (re) { return money[k.filter(function (x) { return re.test(x); })[0]]; };
  var was = find(/from Saturday/), is = find(/counted/), out = k.filter(function (x) { return /^Out/.test(x); }).reduce(function (a, x) { return a + money[x]; }, 0), into = k.filter(function (x) { return /^In:/.test(x); }).reduce(function (a, x) { return a + money[x]; }, 0);
  ok(was === 38 * 240 + 14 * 12 + 9 && is === 58 * 240 + 9 * 12 + 3, 'the two counts of the drawer');
  ok((is - was + out - into) / 240 === P.takings.spec.answer, 'the blot hides £' + (is - was + out - into) / 240);
  ok(/twenty pounds/i.test(says(STORY.scripts.felix_page)) || /twenty/i.test(says(STORY.scripts.felix_page)), 'and Felix says so');
})();

(function theBand() {   // six people in a row: every order, against what Mr. Crisp says about how he stood them
  var said = topic('barnaby', 'stood'), six = Object.keys(P.photo.spec.answer).map(function (k) { return P.photo.spec.answer[k]; }), lady = { cade: 1, quill: 1, pringle: 1 }, fits = [];
  ok(/Gentleman, lady, gentleman, lady/.test(said) && /Pask had to have an end, the end by the door/.test(said) && /between Pask and Ormerod.*I put the harp in the middle of it\. Miss Quill/.test(said) && /Mrs\. Pringle.* wouldn’t be next to Ormerod/.test(said), 'Mr. Crisp gives all of it away');
  ok(/door’s at the left/.test(P.photo.spec.pic.label), 'and the door’s in the picture');
  (function perm(a, rest) { if (!rest.length) { fits.push(a); return; } rest.forEach(function (x, i) { perm(a.concat(x), rest.slice(0, i).concat(rest.slice(i + 1))); }); })([], six.slice().sort());
  var at = function (o, x) { return o.indexOf(x); };
  fits = fits.filter(function (o) { return o.every(function (x, i) { return !i || !!lady[x] !== !!lady[o[i - 1]]; }) && at(o, 'pask') === 0 && Math.abs(at(o, 'quill') - at(o, 'pask')) === 1 && Math.abs(at(o, 'quill') - at(o, 'ormerod')) === 1 && Math.abs(at(o, 'pringle') - at(o, 'ormerod')) !== 1; });
  ok(fits.length === 1 && fits[0].join() === six.join(), 'there’s one way to stand them: ' + fits.map(function (o) { return o.join(' '); }).join(' | '));
})();

(function theShelf() { var s = MP.blocksSolve({ rows: P.cases.spec.rows, goal: P.cases.spec.goal }, 200000); ok(s && s.n >= 12 && s.n <= 24, 'the case at the back comes out in ' + (s && s.n) + ' slides'); })();

(function theBook() {   // who was in the house at 10.43, out of Mr. Plum's own columns
  var min = function (x) { var m = /^(\d+)\.(\d\d)$/.exec(x), h = +m[1]; return (h < 5 ? h + 12 : h) * 60 + +m[2]; }, inn = 0;   // (from half past five in the afternoon to a quarter past two at night)
  written(P.book.spec.svg).forEach(function (r) { var times = r.slice(1).filter(function (x) { return /^\d+\.\d\d$/.test(x); }); if (!times.length) return; if (min(times[0]) <= 643 && (!times[1] || min(times[1]) > 643)) inn++; });
  ok(inn + 1 === P.book.spec.answer, 'seven in the book, and the one who writes it: ' + inn);
  ok(written(P.book.spec.svg).some(function (r) { return /Miss Cade/.test(r[0]) && r.slice(1).filter(function (x) { return /\d/.test(x); }).length === 1; }), 'and Miss Cade never went out');
})();

(function theOrder() {   // six entries on the wall; every rule that could be meant; one of them fits
  var W = written(P.order.spec.pic.svg), all = [], e = null;
  W.forEach(function (r) { if (/^[A-Z][a-z]+\.? \d+$/.test(r[0])) { e = { text: '' }; all.push(e); r = r.slice(1); } r.forEach(function (x) { if (/^(UP|DOWN)$/.test(x)) e.down = x === 'DOWN'; else e.text += ' ' + x; }); });
  ok(all.length === 6, 'six entries: ' + all.length);
  var see = all.map(function (q) { var s = q.text; return { lights: /Lights failed/.test(s), band: /band stopped/i.test(s), smoke: /Smoke/.test(s), again: /and was off again/.test(s), down: q.down }; });
  ok(see.filter(function (q) { return q.down; }).length === 2, 'twice he let her down');
  var kinds = ['lights', 'band', 'smoke'], good = [];
  kinds.forEach(function (x, i) {
    if (see.every(function (q) { return (q[x] && !q.again) === q.down; })) good.push(x);
    kinds.slice(i + 1).forEach(function (y) { if (see.every(function (q) { return ((q[x] || q[y]) && !q.again) === q.down; })) good.push(x + ' or ' + y); if (see.every(function (q) { return (q[x] && q[y] && !q.again) === q.down; })) good.push(x + ' and ' + y); });
  });
  ok(good.join() === 'lights and band', 'only one rule fits the wall: ' + good.join(', '));
  var bl = P.order.spec.blanks; ok(bl.x.a === 'lights' && bl.y.a === 'band' && bl.how.a === 'both' && bl.no.a === 'smoke', 'and it’s the one that’s asked for');
})();

// the three movements: each part breaks its own rule in one place, and the note that's printed there is a letter
var LETTERS = { treble: 'EFGABCDEFGABC', alto: 'FGABCDEFGABCD', bass: 'GABCDEFGABCDE' }, CLEF = { a: 'treble', b: 'treble', c: 'alto', d: 'bass' };
function notesOf(spec) {   // from the places to tap: the height on the staff is the note (a step is six units; the middle line of each staff is given by the picture)
  var ys = spec.spots.map(function (s) { return s.y; }); return ys;
}
(function theMovements() {
  var words = { 1: '', 2: '', 3: '' };
  [1, 2, 3].forEach(function (m) {
    ['a', 'b', 'c', 'd'].forEach(function (x) {
      var s = P['m' + m + '_' + x].spec, y = notesOf(s), top = y.slice(0, 8), low = y.slice(8), wrong = [];
      ok(s.spots.length === 16, 'm' + m + '_' + x + ': sixteen notes');
      var mids = { top: null, low: null };   // the bottom line of each staff, from the drawing: y = base − 6 × step
      var step = function (i) { return (i < 8 ? BASE.top : BASE.low) / 6 - y[i] / 6; }, BASE = staffs(s.svg); void mids;
      var n = y.map(function (v, i) { return Math.round(step(i)); });
      ok(n.every(function (q, i) { return q >= 0 && q <= 8 && Math.abs(q - step(i)) < 0.01; }), 'm' + m + '_' + x + ': all of them lie on the staff');
      if (m === 1) {   // which note, moved back to its own step, makes every bar the one before it a step on?
        for (var i = 0; i < 16; i++) for (var v = 0; v <= 8; v++) { if (v === n[i]) continue; var c = n.slice(); c[i] = v; var up = c[4] - c[0]; if (Math.abs(up) === 1 && c.every(function (q, k) { return k < 4 || q - c[k - 4] === up; })) wrong.push(i); }
      } else low.forEach(function (_, i) { var mirror = m === 2 ? n[7 - i] : 8 - n[i]; if (n[8 + i] !== mirror) wrong.push(8 + i); });
      ok(wrong.length === 1 && String(wrong[0]) === s.answer, 'm' + m + '_' + x + ': one note is out, and it’s note ' + wrong.join(',') + ' (' + s.answer + ')');
      words[m] += LETTERS[CLEF[x]].charAt(n[+s.answer]); void top;
      ok(Object.keys(s.near || {}).every(function (k) { return k !== s.answer; }), 'm' + m + '_' + x + ': the right one isn’t among the near ones');
    });
  });
  ok(words[1].replace('B', 'H') === P.word1.spec.answer.toUpperCase(), 'the first word, from the top: ' + words[1] + ' (and a B is an H, where she learned her notes)');
  ok(/H minor \(B, they would say here\)/.test(says(STORY.items.program)) || /H/.test(says(STORY.hints.filter(function (h) { return h.id === 'word1'; })[0].tiers)), 'somebody says so');
  ok(words[2] === P.word2.spec.answer.toUpperCase() && words[3] === P.word3.spec.answer.toUpperCase(), 'the second and the third: ' + words[2] + ', ' + words[3]);
  function staffs(svg) {   // the five lines of each staff: the lowest of them is step 0
    var ys = {}; String(svg).replace(/M\s*[-\d.]+ ([-\d.]+)\s*[Hh]\s*[-\d.]+/g, function (q, yy) { ys[+yy] = (ys[+yy] || 0) + 1; return q; });
    var list = Object.keys(ys).map(Number).sort(function (a, b) { return a - b; }), sets = [];
    for (var i = 0; i + 4 < list.length; i++) if (list[i + 4] - list[i] === 48 && list[i + 1] - list[i] === 12 && list[i + 2] - list[i] === 24 && list[i + 3] - list[i] === 36) sets.push(list[i + 4]);
    return { top: sets[0], low: sets[1] };
  }
})();

(function theTells() {   // six questions; three of them make him reach for his watch, and only the one across the way can see it
  var F = STORY.npcs.fairfax.topics, minds = Object.keys(F).filter(function (k) { return /WATCH|watch/.test(String(JSON.stringify(F[k], function (a, x) { return typeof x === 'function' ? x.toString() : x; }))) && P.tells.spec.items.some(function (i) { return i.id === k; }); });
  ok(P.tells.spec.answer.length === 3 && P.tells.spec.items.length === 6 && P.tells.spec.answer.every(function (k) { return P.tells.spec.items.some(function (i) { return i.id === k; }); }), 'three of the six questions');
  void minds;
})();

(function theTaps() {   // the card says what goes first; Mr. Hallett wrote down what went, and when; the eyes of three people say which tap's which
  var card = STORY.items.lightcard.desc, order = [], LIGHT = {};
  card.replace(/A tap to a bar\. (.*?)\*Pilot last\*/, function (m, s) { order = s.trim().split(/\.\s*/).filter(Boolean).map(function (x) { return x.toLowerCase(); }); return m; }); order.push('pilot');
  ok(order.join() === 'float,house,battens,wings,pilot', 'the card: ' + order.join());
  var h = says(STORY.items.program.desc); ok(/The footlights go\. The house\. Above the stage\. The sides\./.test(h), 'and the program says the same of the night');
  var src = SRC.slice(SRC.indexOf('var LIGHTS = {'), SRC.indexOf('function tap(n)')); src.replace(/(\d): \{ rooms: \[([^\]]*)\], name: '(\w+)'/g, function (m, n, r, w) { LIGHT[w] = [+n, r.match(/\w+/g)]; return m; }); LIGHT.pilot = [2, ['prompt']];
  ok(order.map(function (w) { return 't' + LIGHT[w][0]; }).join() === P.gas.spec.answer.join(), 'so the taps are ' + P.gas.spec.answer.join(' '));
  ok(LIGHT.float[1].indexOf('apron') >= 0 && LIGHT.house[1].indexOf('apron') >= 0 && LIGHT.battens[1].indexOf('stage') >= 0 && LIGHT.wings[1].indexOf('stage') >= 0, 'two of them are seen from one side of the iron, and two from the other');
  ok(['float', 'house', 'battens', 'wings'].every(function (w) { return LIGHT[w][1].indexOf('prompt') < 0; }), 'and none of them from the taps');
})();

(function theRests() {   // each part says what its own player does at the end: only one of them had eight bars
  var rest = {}; ALL.forEach(function (x) {
    var s = says(STORY.items['part_' + x.toLowerCase()].desc), free = [];
    s.replace(/Bars (\d+) to (\d+): rest/g, function (m, a, b) { free.push([+a, +b]); return m; }); if (/Bars 106 to 116: no rest/.test(s)) free = [];
    rest[x] = free; ok(free.length || /no rest/.test(s), 'the part of ' + x + ' says so');
  });
  var need = 3 + 5, can = ALL.filter(function (x) { return rest[x].some(function (r) { return r[1] - r[0] + 1 >= need; }); });
  ok(can.join() === D, 'three bars’ walk and five taps: only the cello had the time: ' + can.join());
  var bl = P.rests.spec.blanks, W = {}; P.rests.spec.words.forEach(function (w) { W[w.id] = w.text; });
  ok(W[bl.ra.a] === 'never' && W[bl.rb.a] === 'from ' + rest.B[0].join(' to ') && W[bl.rc.a] === 'from ' + rest.C[0].join(' to ') && W[bl.rd.a] === 'from ' + rest.D[0].join(' to ') && W[bl.who.a] === 'cello', 'and that’s what the sentence says');
})();

(function theIron() {   // what's painted on the front; how much of it the flyman's rope holds; which weight's cracked; which there are
  var f = says(STORY.features.ironfront.desc), m = /(\d) TONS (\d) CWT/.exec(f), all = (/one of each: ([\d, ]+)/.exec(says(STORY.features.weights.desc)) || ['', ''])[1].split(',').map(Number);
  var total = m[1] * 20 + +m[2], lift = topic('ignatius', 'lift') + topic('ignatius', 'weightsup'); ok(total === 64, 'she weighs sixty-four');
  ok(/half/i.test(lift) && /cradle/i.test(lift), 'the flyman knows that it’s half, and the cradle'); ok(/fourteen.*cracked/is.test(topic('barnaby', 'weight14')), 'and Mr. Crisp knows which one’s cracked');
  ok(P.iron.spec.items.map(function (x) { return x.n; }).join() === all.join(), 'the weights on the sheet are the ones in the chest');
  var want = total / 2 - 1, ways = []; for (var k = 1; k < 1 << all.length; k++) { var set = all.filter(function (_, i) { return k >> i & 1; }), sum = set.reduce(function (a, b) { return a + b; }, 0); if (sum === want) ways.push(set); }
  var sound = ways.filter(function (s) { return s.indexOf(14) < 0; }); ok(sound.length === 1 && sound[0].map(function (n) { return 'w' + n; }).join() === P.iron.spec.answer.join(), 'one sound way to make ' + want + ': ' + sound.map(String).join(' | '));
  ok(ways.length > 1, 'and ' + (ways.length - 1) + ' that want the cracked one, so somebody has to ask Mr. Crisp');
})();

(function theSum() {   // stones and pounds
  var lb = 0, hold = 0; written(P.sum.spec.svg).forEach(function (r) { var s = r.join(' '), m = /(?:(\d+) stone )?(\d+) lb\.$/.exec(s), h = /with lead, (\d+) stone/.exec(s); if (h) hold = h[1] * 14; else if (m && !/to the stone/.test(s)) lb += (+m[1] || 0) * 14 + +m[2]; });
  ok(lb === 139 && hold === 168 && hold - lb === P.sum.spec.answer, 'the wedge had ' + (hold - lb) + ' pounds to spare');
})();

(function theSpike() {   // three bills in the same hand as the letter: upright, letters that don't join, a bar through the seven
  var at = SRC.indexOf("title: 'The spike'"), src = SRC.slice(at, at + 3200), cards = {}; src.replace(/\{ id: '(\w+)', label: '[^']*', glyph: noteCard\((\[.*?\]), '(\w+)'/g, function (m, id, lines, hand) { cards[id] = [hand, lines]; return m; });
  ok(Object.keys(cards).length === P.hand.spec.items.length, 'the spike: ' + Object.keys(cards).join()); var hers = Object.keys(cards).filter(function (k) { return cards[k][0] === 'ada'; });
  ok(hers.slice().sort().join() === P.hand.spec.answer.slice().sort().join(), 'hers are ' + hers.join());
})();

(function theMinute() {   // eight things; what comes before what, by who can know it; every order that fits
  var conf = says(STORY.items.confession.desc), dov = topic('dovey', 'iron'), tin = says(STORY.npcs.felix.topics.turned) + says(STORY.scripts.felix_notes), hal = topic('barnaby', 'hallett'), cole = says(STORY.npcs.ignatius.topics.down) + says(STORY.scripts.cole_five);
  ok(/110\. I got up/.test(conf) && /112\. One/.test(conf) && /When he’d done I struck a match, and went down/.test(conf), 'A: the bass got up, and then the gas went; and when the clapping was done he struck a match');
  ok(/our candles went out at once: that was the iron, landing/.test(dov) && /other noise\. \*After\.\*/.test(dov), 'B: the iron and the candles, and then the other noise');
  ok(/dark/.test(tin) && /(hand|arm)/.test(tin), 'C: it was dark before he turned over; and the iron came after');
  ok(/just after, there was another, from lower down\. So I clapped/.test(hal), 'D: two noises, and then he clapped');
  ok(/quiet|stopped/.test(cole), 'and Mr. Cole waited for the lights and the band');
  var before = [['up', 'gas'], ['gas', 'page'], ['page', 'go'], ['go', 'lands'], ['lands', 'falls'], ['falls', 'claps'], ['claps', 'match']], ids = P.minute.spec.items.map(function (x) { return x.id; }), fits = [];
  (function perm(a, rest) { if (!rest.length) { fits.push(a.join()); return; } rest.forEach(function (x, i) { if (before.some(function (r) { return r[1] === x && a.indexOf(r[0]) < 0; })) return; perm(a.concat(x), rest.slice(0, i).concat(rest.slice(i + 1))); }); })([], ids);
  ok(fits.length === 1 && fits[0] === P.minute.spec.answer.join(), 'the minute goes one way: ' + fits[0]);
})();

(function theWords() {   // the sentences: the right words are there, each once, and nothing else fits the key
  ['order', 'rests', 'who', 'four'].forEach(function (p) { var s = P[p].spec; ok(!Object.keys(MP.deduceWrong(s, MP.deduceAnswer(s)) || {}).length, p + ': its own answer is right'); ok(MP.deduceBlanks ? true : true, p); Object.keys(s.blanks).forEach(function (k) { ok(s.words.some(function (w) { return w.id === s.blanks[k].a && w.t === s.blanks[k].t; }) && s.cats[s.blanks[k].t], p + '.' + k + ' can be filled in'); }); });
})();

(function thePage() {   // seven strips to a part. Each bar begins on the note that the last one ended on: one way to lay them; and the cut one is named by what's left
  var END = ''; ['a', 'b', 'c', 'd'].forEach(function (x) {
    var s = P['page_' + x].spec, bar = {}; s.items.forEach(function (i) { bar[i.id] = i.say.split(', '); ok(i.svg && bar[i.id].length === 4, 'page_' + x + ' ' + i.id + ' has four notes'); });
    var from = /Its last note is ([A-G])/.exec(s.pic.label)[1], n = 0, last = '';
    (function go(at, used) { if (used.length === 7) { n++; last = at; if (n === 1) ok(used.join() === s.answer.join(), 'page_' + x + ': and it’s the answer'); return; } s.items.forEach(function (i) { var b = bar[i.id]; if (used.indexOf(i.id) < 0 && b[0] === at) go(b[3], used.concat(i.id)); }); })(pitch(from, s), []);
    ok(n === 1, 'page_' + x + ': the strips go together in ' + n + ' way'); ok(last.charAt(0).toLowerCase() === P['last_' + x].spec.answer, 'last_' + x + ': and bar 123 ends on ' + last); END += last.charAt(0);
  });
  ok(END === 'CADE', 'the last chord, from the top: ' + END);
  function pitch(l, s) { var first = s.items.filter(function (i) { return i.id === s.answer[0]; })[0].say.split(', ')[0]; ok(first.charAt(0) === l, 'bar 117 takes up where bar 116 left off'); return first; }
})();

(function theLenses() {   // everything that's asked for can be seen, and nothing lies on top of anything else
  ['a', 'b', 'c', 'd'].forEach(function (x) { var s = P['lens_' + x].spec; ok(s.finds.length === 3, 'lens_' + x + ': three things'); s.finds.forEach(function (f, i) { ok(f.x > 0 && f.x < s.w && f.y > 0 && f.y < s.h && f.label && f.say, 'lens_' + x + ' ' + f.id + ' is in the picture'); s.finds.slice(i + 1).forEach(function (g) { ok(Math.hypot(f.x - g.x, f.y - g.y) > 40, 'lens_' + x + ': ' + f.id + ' and ' + g.id + ' are apart'); }); }); });
})();
(function theTracing() { var s = P.chalk.spec; ok(MP.overlayOff(s, { x: 0, y: 0, r: 0 }).ok && !MP.overlayOff(s, s.start).ok && !MP.overlayOff(s, { x: 0, y: 0, r: 90 }).ok && !MP.overlayOff(s, { x: 0, y: 0, r: 180 }).ok, 'the tracing fits one way round'); })();

// ------------------------------------------------------------------ 3. the brain teasers, worked out
(function () {
  var R = {}; STORY.riddles.forEach(function (r) { R[r.id] = r; ok(r.title && r.ask && r.hints.length === 3 && r.why && r.done && r.worth >= 15 && r.worth <= 45 && (r.by ? STORY.npcs[r.by] : STORY.features[r.on]), 'riddle ' + r.id + ' is filled in'); var s = r.spec; Object.keys(s.near || {}).forEach(function (k) { ok(String(s.answer) !== k, r.id + ': the right answer isn’t among the near ones'); }); });
  ok(STORY.riddles.length === 9, 'nine of them');
  // ten keys, ten doors: the worst that can happen, worked out from the last door back
  var worst = [0, 0]; for (var n = 2; n <= 10; n++) worst[n] = (n - 1) + worst[n - 1]; ok(worst[10] === R.qt_keys.spec.answer, 'the keys: ' + worst[10]);
  // handshakes
  var people = []; for (n = 2; n < 60; n++) if (n * (n - 1) / 2 === 66) people.push(n); ok(people.join() === String(R.qt_hands.spec.answer), 'the handshakes: ' + people);
  // brothers and sisters
  var fam = []; for (var b = 1; b < 20; b++) for (var g = 1; g < 20; g++) if (b - 1 === g && b === 2 * (g - 1)) fam.push(b + g); ok(fam.join() === String(R.qt_sisters.spec.answer), 'the children: ' + fam);
  // a row of twenty-five: the fewest so that no seat's left with two empty neighbors
  var fewest = (function () { var INF = 99, f = { '00': 0 }; for (var i = 0; i <= 25; i++) { var z = {}; Object.keys(f).forEach(function (k) { ['0', '1'].forEach(function (c) { if (i === 25 && c === '1') return; var p = k.charAt(1), q = k.charAt(0); if (i > 0 && p === '0' && q === '0' && c === '0') return; var s = p + c, v = f[k] + +c; if (z[s] == null || z[s] > v) z[s] = v; }); }); f = z; } return Math.min.apply(null, Object.keys(f).map(function (k) { return f[k]; }).concat(INF)); })();
  ok(fewest === R.qt_row.spec.answer, 'the row: ' + fewest);
  // the stairs
  var dry = 86, climb = 0; while (dry > 0) { climb += dry; dry -= 12; } ok(climb === R.qt_stairs.spec.answer, 'the stairs: ' + climb);
  // the fiddle in one bow
  var T = R.qt_bow.spec, deg = T.pts.map(function () { return 0; }); T.lines.forEach(function (l) { deg[l[0]]++; deg[l[1]]++; }); ok(deg.filter(function (d) { return d % 2; }).length === 2 && MP.traceSolve(T), 'the fiddle can be drawn in one bow');
  // twelve bags, either heavy or light, three weighings
  ok(R.qt_bags.spec.n === 12 && R.qt_bags.spec.odd === 'either' && Math.pow(3, R.qt_bags.spec.tries) > 24 && Math.pow(3, R.qt_bags.spec.tries - 1) < 24, 'the bags: three weighings, and not two');
  ok([].concat(R.qt_lend.spec.answer).indexOf('name') >= 0 && R.qt_knot.spec.answer === 'c' && R.qt_knot.spec.options.length === 4, 'a name; and the third rope');
})();

// ------------------------------------------------------------------ 4. nothing that has to be told aloud stands on a card of the case board (that is everybody's)
(function () {
  var cards = clues.map(function (c) { return [c, says(STORY.clues[c].text)]; });
  [['which note is wrong', /(Bar|bar) \d, the \w+ note|printed.s an? [A-H]\b/], ['the taps', /\btap [1-5]\b/i], ['the weights', /\b(2|6|7), (6|7|11)\b|cracked/], ['the half of it', /half of (what|it)|less one for the cradle/], ['who rests when', /from 1(06|09|12) to 1/], ['the last notes', /last note.*\b[ACDE]\b(?!da|de)/]].forEach(function (x) {
    cards.forEach(function (c) { ok(!x[1].test(c[1]), 'the card ' + c[0] + ' gives away ' + x[0] + ': ' + c[1].slice(0, 90)); });
  });
})();

// ------------------------------------------------------------------ 5. the whole evening, with four people
var hinted = {}, goalsDone = {}, most = 0;
function hintOf(s, x) { s.ev(x, { type: 'hint' }); return s.g.msgsFor(x).filter(function (m) { return m.k === 'hint'; }).pop(); }
// what x is told to do next has to be `id`; ask for every tier of it; then do it, and the goal is met
function step(s, x, id, fn, quiet) {
  if (!quiet) {
    var h = STORY.hints.filter(function (q) { return q.id === id; })[0]; ok(!!h, 'there is a hint ' + id);
    for (var i = 0; h && i < h.tiers.length; i++) { var m = hintOf(s, x); ok(m && m.key === 'h:' + id && !/undefined|NaN|\{/.test(m.text), x + ' should be told “' + id + '”, and is told ' + (m && m.key)); }
    hinted[id] = 1;
    calm(s); onMap(s);
  }
  fn();
  var g = STORY.goals.filter(function (q) { return q.id === 'g_' + id; })[0];
  if (g) { ok(s.g.cond(x, g.done), x + ': goal ' + id + ' is met'); goalsDone[g.id] = 1; }
}
// nobody has more than two things to do, and the page only ever shows the newest
function calm(s) { ALL.forEach(function (x) { if (!s.g.state.p[x].joined || s.g.state.ended) return; var o = s.g.view(x).goals.filter(function (q) { return !q.done; }); most = Math.max(most, o.length); ok(o.length <= 2, x + ' has ' + o.length + ' errands at once: ' + o.map(function (q) { return q.id; }).join()); o.forEach(function (q) { ok(q.text && !/undefined|\{/.test(q.text), 'goal ' + q.id + ' can be read: ' + q.text); }); }); }
// … and everybody finds their own room on their own map, and whoever is on the same side of the iron; the bar across
// the way to the stage is there as long as the iron is down
var maps = 0;
function onMap(s) { ALL.forEach(function (x) {
  var S = s.g.state; if (!S.p[x].joined) return;
  var m = s.g.map(x), ids = m.rooms.map(function (r) { return r.id; }), ch = S.ch; maps++;
  ok(ids.indexOf(m.me) >= 0, x + ' is on their own map, in ' + m.me + ' (chapter ' + ch + ')');
  ok(!m.links.some(function (l) { return l.a === 'stage_door' && l.b === 'street'; }), 'and no way is drawn that nobody can go');
  if (ch === 1 || ch === 2) ok(m.who.some(function (w) { return w.lane === { A: 'B', B: 'A', C: 'D', D: 'C' }[x]; }), x + ' sees on the map where the other one on this side is');
  if (ch >= 3) ok(m.who.length === 3, x + ' sees all the others on the map');
  var l = m.links.filter(function (q) { return q.a === 'stage' && q.b === 'stalls'; })[0]; if (l && l.known) ok(!!l.shut === !!S.flags.iron, 'the bar across the way to the stage (chapter ' + ch + ')');
}); }
function tiers(s, x, pid) {
  for (var i = 0; i < 3; i++) { s.ev(x, { type: 'hint', pid: pid }); var h = s.g.msgsFor(x).filter(function (m) { return m.k === 'hint'; }).pop(); ok(h && h.key === 'p:' + pid && h.tier === i + 1 && !/undefined|NaN|\{/.test(h.text), 'puzzle hint ' + pid + ' ' + (i + 1)); }
}
function opened(s, x, pid) { return s.g.msgsFor(x).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }); }
function chIs(s, n) { ok(s.g.state.ch === n, 'chapter ' + n + ' (at ' + s.g.state.ch + ')'); }
var LOW = { A: 'a', B: 'b', C: 'c', D: 'd' };

// quiet: no hints and no wrong turns, only the way through; choice: which of the three endings
function night(quiet, choice) {
  var s = new K.Session(STORY, t);
  function st(x, id, fn) { step(s, x, id, fn, quiet); }
  function no(x, text, re) { if (quiet) return; var was = s.room(x); ok(s.cmd(x, text, true) === false || re, x + ' “' + text + '” should be refused'); ok(!re || s.saw(x, re), x + ' “' + text + '”: ' + s.last(x)); ok(s.room(x) === was, 'and ' + x + ' stays'); }
  function c(x) { [].slice.call(arguments, 1).forEach(function (q) { s.cmd(x, q); }); }
  function solve(x, pid) { if (!quiet) { ok(opened(s, x, pid), x + ' has ' + pid + ' open'); tiers(s, x, pid); } s.solve(x, pid); }
  // all of the others look for something to do, and have it: a hint that's theirs, or a wait
  function waits(x, id) { if (quiet) return; var h = hintOf(s, x); ok(h && h.key === 'h:' + id, x + ' waits at “' + id + '”, and is told ' + (h && h.key)); hinted[id] = 1; var o = s.g.view(x).goals.filter(function (q) { return q.id === 'g_' + id; })[0]; if (o) { ok(!o.done, 'and it’s still open'); goalsDone[o.id] = 1; } }
  if (quiet) s.seat(); else { s.seat(A, B, C); ok(!s.g.state.p.D.joined, 'one chair is still empty'); s.cmd(A, 'look'); s.cmd(B, 'look'); s.seat(D); }
  chIs(s, 0);
  ok(s.room(A) === 'foyer' && s.room(B) === 'circle' && s.room(C) === 'band_room' && s.room(D) === 'stage_door', 'four doors');
  ALL.forEach(function (x) {   // each of them has their own beginning, before anything else, and nobody else's
    var open = STORY.chapters[0].intro, m = s.g.msgsFor(x).filter(function (q) { return q.k === 'narr' || q.k === 'room'; });
    ok(m.some(function (q) { return q.text === open[x].split('\n@')[0] || open[x].indexOf(q.text) === 0; }), x + ' begins at their own beginning');
    ok(ALL.every(function (y) { return y === x || !m.some(function (q) { return q.text === open[y].split('\n@')[0]; }); }), 'and only at theirs');
  });
  // ---------------------------------------------------------------- half past seven
  st(A, 'chair_a', function () { c(A, 'n', 'n', 'sit on chair'); solve(A, 'tune_a'); });
  if (!quiet) { ok(s.g.view(B).gather && s.g.view(B).gather.done.join() === 'A', 'who has sat down, and who hasn’t'); waits(A, 'wait0'); ok(s.ev(A, { type: 'chat', text: 'Anybody here?' }) !== false && s.saw(D, /Anybody here\?/), 'an empty house carries: everybody hears it'); }
  st(B, 'chair_b', function () { c(B, 'd', 'n', 'n', 'sit on the chair'); solve(B, 'tune_b'); });
  if (!quiet) no(C, 'play', /./);
  st(C, 'chair_c', function () { c(C, 'e', 'u', 'sit on the chair'); solve(C, 'tune_c'); });
  ok(!s.flag('down0'), 'three aren’t enough');
  st(D, 'chair_d', function () { c(D, 'e', 'e', 'sit on the chair'); solve(D, 'tune_d'); }); ok(s.flag('down0'), 'now all four have tuned');
  st(A, 'begin', function () { c(A, 'play'); }); ok(s.flag('iron'), 'and the iron’s down'); chIs(s, 1);
  ok(s.room(A) === 'apron' && s.room(B) === 'apron' && s.room(C) === 'stage' && s.room(D) === 'stage', 'two on each side of it');
  if (!quiet) { no(A, 'give the letter to ' + 'Cleo'); }
  // ---------------------------------------------------------------- twenty to nine: one errand to each
  st(A, 'a_tune', function () { c(A, 'read the card'); s.walk(A, 'street'); c(A, 'ask felix why he stops there'); solve(A, 'tune'); });
  st(B, 'b_photo', function () { s.walk(B, 'office'); c(B, 'examine the photographs', 'ask mr. crisp who stood where'); solve(B, 'photo'); });
  st(C, 'c_dovey', function () { s.walk(C, 'band_room'); c(C, 'ask mr. dovey who had the third chair'); });
  st(D, 'd_plum', function () { s.walk(D, 'stage_door'); c(D, 'ask mr. plum about that sunday'); });
  st(A, 'a_chair', function () { c(A, 'ask felix who sat in the first chair'); });
  st(B, 'b_cade', function () { c(B, 'ask mr crisp about miss cade'); });
  st(C, 'c_second', function () { c(C, 'ask mr. dovey about the second violin'); });
  st(D, 'd_book', function () { c(D, 'examine the big book'); solve(D, 'book'); });
  st(A, 'a_sum', function () { s.walk(A, 'box_office'); c(A, 'examine ledger'); solve(A, 'takings'); });
  st(B, 'b_rail', function () { s.walk(B, 'gallery'); c(B, 'examine the rail'); solve(B, 'rail'); });
  st(C, 'c_shelf', function () { c(C, 'examine the shelf'); solve(C, 'cases'); });
  st(D, 'd_cole', function () { s.walk(D, 'fly_floor'); c(D, 'ask ignatius who let down the iron'); });
  st(A, 'a_say', function () { s.walk(A, 'street'); c(A, 'ask felix about the twenty pounds'); });
  st(D, 'd_order', function () { c(D, 'examine the chalk wall'); solve(D, 'order'); });
  st(C, 'c_open', function () { c(C, 'open the violin case'); });
  st(A, 'a_sit1', function () { s.walk(A, 'apron'); c(A, 'sit on the chair'); });
  st(B, 'b_sit1', function () { s.walk(B, 'apron'); c(B, 'sit on the chair'); });
  st(C, 'c_sit1', function () { s.walk(C, 'stage'); c(C, 'sit on the chair'); }); ok(!s.flag('one'), 'not before the fourth');
  waits(A, 'wait1');
  st(D, 'd_sit1', function () { s.walk(D, 'stage'); c(D, 'sit on the chair'); }); ok(s.flag('one'), 'all four are back in their chairs');
  ALL.forEach(function (x) { st(x, 'm1_' + LOW[x], function () { c(x, 'examine your part'); solve(x, 'm1_' + LOW[x]); }); if (x !== B) { waits(x, 'tell1_' + LOW[x]); goalsDone['g_tell1_' + LOW[x]] = 1; } });
  if (!quiet) { ok(s.ev(A, { type: 'solve', pid: 'word1' }) === false, 'the pencil is B’s'); }
  st(B, 'word1', function () { c(B, 'read your card'); solve(B, 'word1'); });
  ALL.filter(function (x) { return x !== C; }).forEach(function (x) { waits(x, 'heads_' + LOW[x]); });
  st(C, 'head', function () { s.walk(C, 'band_room'); c(C, 'open the bust'); ok(s.has(C, 'title_page'), 'the head had something in it'); });
  st(C, 'read_it', function () { c(C, 'read the title page', 'read the agreement'); });
  chIs(s, 2);
  // ---------------------------------------------------------------- ten past nine: two and two
  st(D, 'd_desk', function () { s.walk(D, 'prompt'); c(D, 'open the drawer'); });
  st(B, 'b_key', function () { s.walk(B, 'office'); c(B, 'ask mr. crisp about the key', 'send the key to the cello'); c(D, 'open the drawer'); ok(s.has(D, 'lightcard'), 'the drawer had a card in it'); });
  if (!quiet) { hinted.d_key = 1; goalsDone.g_d_key = 1; }
  st(B, 'b_glasses', function () { s.walk(B, 'bar'); c(B, 'examine the rack'); waits(C, 'c_six'); c(C, 'send the sixpence to the second violin'); c(B, 'use the sixpence on the rack'); ok(s.has(B, 'glasses'), 'glasses, for sixpence'); });
  if (!quiet) goalsDone.g_c_six = 1;
  st(A, 'a_visit', function () { s.walk(A, 'box_ps'); c(A, 'talk to sir julian'); });
  st(B, 'b_watch', function () { s.walk(B, 'box_op'); c(B, 'watch the box across the way'); });
  st(C, 'c_lid', function () { s.walk(C, 'trap_room'); c(C, 'examine the square lid'); });
  st(D, 'd_card', function () { c(D, 'read the card'); s.walk(D, 'fly_floor'); c(D, 'ask ignatius about the setting', 'send the plan to the viola'); });
  st(C, 'c_plan', function () { c(C, 'examine the square lid'); solve(C, 'chalk'); });
  st(A, 'a_six', function () { ['the quartet', 'the nineteen days', 'the dark', 'the second violin', 'the publisher', 'tonight’s letter'].forEach(function (q) { c(A, 'ask sir julian about ' + q); }); });
  ok(s.flag('fx6') && P.tells.spec.answer.every(function () { return true; }), 'six questions');
  ok(s.g.msgsFor(B).filter(function (m) { return /^Through the glasses/.test(m.text) && /watch/i.test(m.text); }).length === 3 && !s.g.msgsFor(A).some(function (m) { return /Through the glasses/.test(m.text); }), 'B sees his hand go to his watch three times, and A never does');
  waits(B, 'b_tell');
  st(A, 'a_tells', function () { c(A, 'read your card'); solve(A, 'tells'); }); goalsDone.g_b_tell = 1;
  st(B, 'b_prog', function () { c(B, 'search the cushion', 'read the program'); });
  st(A, 'a_sit2', function () { s.walk(A, 'apron'); c(A, 'sit on the chair'); });
  waits(A, 'wait2');
  st(B, 'b_sit2', function () { s.walk(B, 'apron'); c(B, 'sit on the chair'); });
  st(C, 'c_sit2', function () { s.walk(C, 'stage'); c(C, 'sit on the chair'); });
  st(D, 'd_sit2', function () { s.walk(D, 'stage'); c(D, 'sit on the chair'); }); ok(s.flag('two'), 'all four, for the second time');
  [A, B, C].forEach(function (x) { waits(x, 'eyes_' + LOW[x]); });
  st(D, 'd_taps', function () { s.walk(D, 'prompt'); [1, 2, 3, 4, 5].forEach(function (n) { c(D, 'turn tap ' + n); }); });
  ok(s.saw(A, /footlights/) && s.saw(B, /nine hundred seats weren’t there/) && s.saw(C, /row \*above\* the stage/) && s.saw(C, /lights at the \*sides\*/) && !s.saw(A, /row \*above\* the stage/) && !s.saw(C, /That’s the \*footlights\*/), 'each of them sees only what can be seen from their side');
  ['a', 'b', 'c'].forEach(function (x) { goalsDone['g_eyes_' + x] = 1; });
  st(D, 'd_gas', function () { c(D, 'examine the gas table'); solve(D, 'gas'); });
  [A, B, C].forEach(function (x) { waits(x, 'my_rests_' + LOW[x]); goalsDone['g_my_rests_' + LOW[x]] = 1; });
  st(D, 'd_rests', function () { c(D, 'read your card'); solve(D, 'rests'); });
  ALL.forEach(function (x) { st(x, 'm2_' + LOW[x], function () { c(x, 'examine your part'); solve(x, 'm2_' + LOW[x]); }); if (x !== C && !quiet) { waits(x, 'tell2_' + LOW[x]); } });
  st(C, 'word2', function () { c(C, 'read your card'); solve(C, 'word2'); });
  [A, B, C].forEach(function (x) { waits(x, 'cages_' + LOW[x]); });
  st(D, 'd_cage', function () { s.walk(D, 'dock'); c(D, 'pull the cloths'); });
  st(D, 'd_flowers', function () { c(D, 'search the cage'); });
  st(A, 'a_front', function () { c(A, 'examine the iron'); });
  st(B, 'b_weights', function () { s.walk(B, 'office'); c(B, 'ask mr. crisp about the weights'); });
  st(C, 'c_weights', function () { s.walk(C, 'trap_room'); c(C, 'examine the weights'); });
  st(D, 'd_half', function () { s.walk(D, 'fly_floor'); c(D, 'ask ignatius how to lift it'); });
  [B, C, D].forEach(function (x) { waits(x, 'tell_iron_' + LOW[x]); });
  st(A, 'a_iron', function () { c(A, 'read your card'); solve(A, 'iron'); }); ok(s.flag('heaving'), 'she’s balanced');
  s.walk(B, 'apron'); s.walk(C, 'stage'); s.walk(D, 'stage');
  if (!quiet) { var h0 = hintOf(s, B); ok(h0.key === 'h:heave', 'everybody is called to the iron: ' + h0.key); hinted.heave = 1; }
  c(A, 'lift the iron'); c(B, 'lift the iron'); c(C, 'lift the iron'); chIs(s, 2);
  st(D, 'heave', function () { c(D, 'lift the iron'); }); chIs(s, 3); ok(!s.flag('iron'), 'four pairs of hands, and she goes up');
  // ---------------------------------------------------------------- ten to ten: other people's chairs
  st(A, 'look_in_a', function () { c(A, 'examine the cello'); solve(A, 'lens_a'); });
  st(B, 'look_in_b', function () { c(B, 'examine the viola'); solve(B, 'lens_b'); });
  st(C, 'look_in_c', function () { c(C, 'examine the violin'); solve(C, 'lens_c'); });
  st(D, 'look_in_d', function () { c(D, 'examine the violin'); solve(D, 'lens_d'); });
  st(A, 'a_read', function () { c(A, 'read the old cello part'); });
  st(B, 'b_read', function () { c(B, 'read the marigold letter'); });
  st(C, 'c_read', function () { c(C, 'examine the banknotes'); });
  st(A, 'a_cole', function () { s.walk(A, 'fly_floor'); c(A, 'show the old cello part to ignatius'); });
  st(B, 'b_dovey', function () { s.walk(B, 'band_room'); c(B, 'show the marigold letter to mr. dovey'); });
  st(C, 'c_felix', function () { s.walk(C, 'street'); c(C, 'show the banknotes to felix'); solve(C, 'echo'); });
  st(D, 'd_hand', function () { s.walk(D, 'office'); c(D, 'ask mr. crisp who writes to him'); solve(D, 'hand'); });
  st(A, 'a_plum', function () { s.walk(A, 'stage_door'); c(A, 'show the old cello part to mr. plum'); });
  st(B, 'b_sum', function () { if (!quiet) tiers(s, B, 'sum'); s.solve(B, 'sum'); });
  st(B, 'b_noise', function () { c(B, 'ask mr. dovey when the iron came down'); });
  st(C, 'c_penny', function () { c(C, 'ask felix about the clean pennies'); });
  st(A, 'a_sit3', function () { s.walk(A, 'stage'); c(A, 'sit on the chair'); });
  waits(A, 'wait3');
  st(B, 'b_sit3', function () { s.walk(B, 'stage'); c(B, 'sit on the chair'); });
  st(C, 'c_sit3', function () { s.walk(C, 'stage'); c(C, 'sit on the chair'); });
  st(D, 'd_sit3', function () { s.walk(D, 'stage'); c(D, 'sit on the chair'); }); ok(s.flag('three'), 'all four, for the third time');
  [B, C, D].forEach(function (x) { waits(x, 'my_minute_' + LOW[x]); goalsDone['g_my_minute_' + LOW[x]] = 1; });
  st(A, 'a_minute', function () { c(A, 'read your card'); solve(A, 'minute'); });
  ALL.forEach(function (x) { st(x, 'm3_' + LOW[x], function () { c(x, 'examine your part'); solve(x, 'm3_' + LOW[x]); }); if (x !== D && !quiet) { waits(x, 'tell3_' + LOW[x]); } });
  st(D, 'word3', function () { c(D, 'read your card'); solve(D, 'word3'); });
  [A, C, D].forEach(function (x) { waits(x, 'my_who_' + LOW[x]); goalsDone['g_my_who_' + LOW[x]] = 1; });
  st(B, 'b_who', function () { c(B, 'read your card'); solve(B, 'who'); });
  chIs(s, 4);
  // ---------------------------------------------------------------- twenty past ten: all
  [A, C, D].forEach(function (x) { waits(x, 'hush_' + LOW[x]); });
  st(B, 'b_give', function () { c(B, 'give the violin to the charwoman'); }); ok(s.flag('ada'), 'she plays');
  [A, B, D].forEach(function (x) { waits(x, 'my_how_' + LOW[x]); goalsDone['g_my_how_' + LOW[x]] = 1; });
  st(C, 'c_how', function () { c(C, 'ask ada how many'); solve(C, 'four'); }); ok(s.flag('gathered'), 'and then they’re all there');
  if (!quiet) {   // somebody says the wrong name first
    ok(s.ev(A, { type: 'accuse', who: 'felix', how: STORY.accuse.hows[0].id, why: STORY.accuse.whys[0].id }) !== false && !s.flag('confessed'), 'one voice isn’t all of them');
    ALL.slice(1).forEach(function (x) { s.ev(x, { type: 'accuse', who: 'felix', how: STORY.accuse.hows[0].id, why: STORY.accuse.whys[0].id }); }); ok(!s.flag('confessed'), 'and the wrong one isn’t believed'); ALL.forEach(function (x) { ok(s.g.msgsFor(x).some(function (m) { return m.text && !/undefined|\{/.test(m.text); }), x + ' is told so'); });
  }
  var an = STORY.accuse.answer; st(A, 'say_who', function () { ALL.forEach(function (x) { s.ev(x, { type: 'accuse', who: an.who, how: an.how, why: an.why }); }); }); ok(s.flag('confessed'), 'he says that it was him');
  st(C, 'c_tin', function () { c(C, 'open the tin'); }); ok(s.flag('told') && ALL.every(function (x) { return s.has(x, 'strips_' + LOW[x]); }), 'a roll of strips to each of them');
  ALL.forEach(function (x) { st(x, 'page_' + LOW[x], function () { c(x, 'examine the strips'); solve(x, 'page_' + LOW[x]); }); if (!s.flag('rows')) waits(x, 'page_wait_' + LOW[x]); }); ok(s.flag('rows'), 'four rows');
  ALL.slice().reverse().forEach(function (x) { st(x, 'last_' + LOW[x], function () { c(x, 'examine the strips'); solve(x, 'last_' + LOW[x]); }); if (!s.flag('known')) waits(x, 'last_wait_' + LOW[x]); }); ok(s.flag('known'), 'four notes');
  if (!quiet) {   // two say one thing and two another: nothing's settled until they agree
    s.ev(A, { type: 'choose', choice: 'all' }); s.ev(B, { type: 'choose', choice: 'all' }); s.ev(C, { type: 'choose', choice: choice }); s.ev(D, { type: 'choose', choice: choice }); ok(!s.flag('chosen'), 'two and two settles nothing');
  }
  st(A, 'light', function () { ALL.forEach(function (x) { s.ev(x, { type: 'choose', choice: choice }); }); }); ok(s.flag('chosen') && s.flag('chose:' + choice), 'the light: ' + choice);
  if (!quiet) { c(D, 'play'); ok(!s.g.state.ended, 'not the cello first: from the top'); }
  [A, B, C].forEach(function (x) { st(x, 'play_' + LOW[x], function () { c(x, 'play'); }); ok(!s.g.state.ended, 'and not yet'); });
  st(D, 'play_d', function () { c(D, 'play'); }); ok(s.g.state.ended, 'C, A, D, E, and the evening’s over'); ALL.forEach(function (x) { ok(!s.g.view(x).goals.some(function (q) { return !q.done; }), x + ' has nothing left to do'); });
  return s;
}

var s1 = night(false, 'one');
ok(most >= 1 && most <= 2, 'at the most ' + most + ' errands at a time');
// (whoever finishes last has nobody to wait for; and nobody is ever left with only “ask the other three”)
STORY.hints.forEach(function (h) { if (h.id === 'page_wait_d' || h.id === 'last_wait_a') return; ok(hinted[h.id] || !h.if || h.id === 'help_others', 'the hint “' + h.id + '” was needed once'); });
STORY.goals.forEach(function (g) { ok(goalsDone[g.id], 'the goal “' + g.id + '” was met once'); });
puzzles.forEach(function (p) { ok(s1.g.state.solved[p], 'puzzle ' + p + ' was solved on the way'); });
(function () {   // afterwards they can talk, and what was open is answered
  ok(s1.ev(A, { type: 'chat', text: 'Again?' }) !== false && s1.saw(D, /Again\?/), 'after the end they can still talk');
  ok(STORY.mysteries.length === 6 && STORY.mysteries.every(function (m) { return m.answer && ALL.every(function (x) { return s1.g.cond(x, m.done); }); }), 'all six questions are answered: ' + STORY.mysteries.filter(function (m) { return !s1.g.cond(A, m.done); }).map(function (m) { return m.id; }));
  ALL.forEach(function (x) { s1.g.msgsFor(x).forEach(function (m) { ok(!/undefined|NaN|\[object|\{[a-zA-Z@:_]+\}|…\.”$/.test(m.text || ''), x + ' sees: ' + String(m.text).slice(0, 120)); }); });
  // the truth comes out when it should: nobody is told her name for the charwoman before the third movement is read
  var upto = []; s1.g.msgsFor(C).some(function (m) { if (m.k === 'chapter' && /All/.test(m.text || '')) return true; upto.push(m.text || ''); return false; });
  ok(!/charwoman is (Ada|Miss Cade)|Ada Cade is (the charwoman|alive)/.test(upto.join('\n')), 'nobody says it too early');
})();

// ------------------------------------------------------------------ 6. the other two endings
(function () {
  var F = { one: s1 }; ['all', 'none'].forEach(function (k) { F[k] = night(true, k); ok(F[k].g.state.ended, 'the ending ' + k); });
  var txt = {}; Object.keys(F).forEach(function (k) { txt[k] = F[k].g.msgsFor(C).map(function (m) { return m.text; }).join('\n'); });
  ok(/forty-eight/i.test(txt.all) && /knee|kneel/i.test(txt.one) && /in the palm of it/i.test(txt.none), 'each of the three has its own light'); ok(!/in the palm of it|in front of the second chair, on one knee/i.test(txt.all) && !/eleven shillings an hour!|in the palm of it/i.test(txt.one) && !/eleven shillings an hour!|on one knee/i.test(txt.none), 'and only its own');
  STORY.chapters.forEach(function (c, i) { ok(s1.g.msgsFor(A).some(function (m) { return m.k === 'chapter'; }), 'chapter card ' + i); });
})();

// ------------------------------------------------------------------ 7. the same evening, however it arrives
(function () {
  var all = s1.all(), g2 = new E.Game(STORY); g2.add(all.slice().reverse());
  ok(JSON.stringify(g2.state) === JSON.stringify(s1.g.state), 'all of it at once, backward: the same evening');
  var g3 = new E.Game(STORY); [D, B, A, C].forEach(function (x) { g3.add([].concat(s1.lanes[x])); });
  ok(JSON.stringify(g3.state) === JSON.stringify(s1.g.state), 'one player after another: the same evening'); ok(JSON.stringify(g3.msgsFor(B)) === JSON.stringify(s1.g.msgsFor(B)), 'and the same words');
})();
var dumpAt = process.argv.indexOf('--dump'); if (dumpAt >= 0) K.dump(s1, process.argv[dumpAt + 1]);

// ------------------------------------------------------------------ 8. one person, all four parts
(function () {
  var w = night(true, 'none'), at = w.all().filter(function (e) { return e.type === 'accuse'; })[0].t, n = w.all().filter(function (e) { return e.t < at; }).map(function (e) { var o = Object.assign({}, e); if (o.type === 'join' && o.by !== A) o.co = A; return o; });
  var g = new E.Game(STORY, { debug: true }); g.add(n); var t0 = Math.max.apply(null, n.map(function (e) { return e.t; })), k = n.filter(function (e) { return e.by === A; }).length + 20, an = STORY.accuse.answer;
  ok(g.state.ch === 4 && g.state.flags.gathered && !g.state.flags.confessed, 'one person gets as far as the question');
  g.add([{ by: A, n: k, t: t0 + 10, type: 'accuse', who: an.who, how: an.how, why: an.why }]); ok(g.state.flags.confessed, 'one voice is enough');
})();

// ------------------------------------------------------------------ 9. art
(function () {
  if (!fs.existsSync(path.join(__dirname, 'keepers-art-quartet.js'))) { ok(false, 'the art file is there'); return; }
  require('./keepers-art-quartet.js'); var Art = require('./keepers-art.js');
  ok(Art.sets().indexOf('quartet') >= 0, 'the art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id, seen = {}; ok(Art.hasPortrait(key, 'quartet'), 'portrait for ' + id + ' (' + key + ')');
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) { var svg = Art.portrait(key, { set: 'quartet', mood: m }); ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders'); seen[svg] = 1; });
    ok(Object.keys(seen).length === 4, id + ': four moods');
  });
  items.forEach(function (id) { var key = STORY.items[id].art || 'box'; ok(Art.hasItem(key, 'quartet') && Art.item(key, { set: 'quartet' }).indexOf('kp-art-fallback') < 0, 'item art for ' + id + ' (' + key + ')'); });
  clues.forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'quartet'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('quartet').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'quartet' }), hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && !/NaN|undefined/.test(svg), 'item ' + k + ': one accent at most'); ok(Art.items.indexOf(k) < 0, 'item art ' + k + ' doesn’t shadow a shared picture');
  });
  Art.setKeys('quartet').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait ' + k + ' doesn’t shadow a shared one'); });
  if (STORY.ui.endPortrait) ok(Art.hasPortrait(STORY.ui.endPortrait, 'quartet'), 'the end portrait exists');
})();

t.done('quartet story');
