/* Walkthrough test for "Ring for No One Living" (keepers-story-knell.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-knell.test.js [-v] [--dump file.json]
 * A story for three. Checks lint and shape and the wording rules; proves every puzzle from the papers that the three
 * players really hold (and that no two of them could do it without the third), and works out every brain teaser; then
 * plays the whole night through with three people, asking at every step what each of them would be told to do next, and
 * every tier of every hint; the things that must be refused; a wrong answer; all three endings; the same night replayed
 * in another order of arrival; one person playing all three; and the story's art. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-knell.js');
var M = require('./keepers-mini.js'); require('./keepers-games.js'); var MP = M._pure;
var AUDIO = require('./keepers-audio.js')._defs;
var t = K.tester(), ok = t.ok, A = 'A', B = 'B', C = 'C', ALL = [A, B, C];
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-knell.js'), 'utf8');

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
ok(STORY.id === 'knell' && STORY.players === 3 && E.lanes(STORY).join('') === 'ABC', 'three players');
var rooms = Object.keys(STORY.rooms), npcs = Object.keys(STORY.npcs), puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues), items = Object.keys(STORY.items);
ALL.forEach(function (x) {
  var z = STORY.seats[x];
  ok(z && z.name && z.role && z.line && z.short && z.place && z.icon && z.joins && z.nouns, 'seat ' + x + ' is filled in');
  ok(STORY.rooms[STORY.start[x]], 'seat ' + x + ' starts somewhere');
  ok(rooms.filter(function (r) { return r.slice(0, 2) === x.toLowerCase() + '_'; }).length >= 7, 'seat ' + x + ' has seven rooms or more of its own');
});
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && !!STORY.areas[r.area], id + ' is on the map');
  ok(!!r.nouns && !!r.desc && !!r.listen && !!r.smell && !!r.noexit, id + ' has nouns, desc, listen, smell and noexit');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience is known (' + r.amb + ')');
  // nobody can walk from one of the three places into another
  Object.keys(r.exits || {}).forEach(function (d) { var to = typeof r.exits[d] === 'string' ? r.exits[d] : r.exits[d].to; ok(to.slice(0, 2) === id.slice(0, 2), id + ' ' + d + ' stays in its own year'); });
});
(SRC.match(/\bb?sfx:[a-z0-9]+|\{fx:[a-z0-9]+\}/g) || []).forEach(function (x) { var n = x.replace(/^.*:|\}$/g, ''); ok(!!AUDIO.SFX[n], 'sound exists: ' + x); });
ok(STORY.chapters.length === 6, 'five chapters and a morning');
STORY.chapters.forEach(function (c, i) {
  ok(c.title && c.sub && c.music && c.time && !!AUDIO.THEMES[c.music], 'chapter ' + i + ' is filled in');
  ALL.forEach(function (x) { ok(/^\d{4}-\d\d-\d\d$/.test(c.date[x]) && c.sub[x] && (i === 5 || c.intro[x]), 'chapter ' + i + ' has a date, a place and an opening for ' + x); });
});
['noSend', 'noShow'].forEach(function (k) { ok(Array.isArray(STORY[k]) && STORY[k].some(function (r) { return !r.if; }), k + ' always has an answer'); });
ok(STORY.hints.some(function (h) { return !h.if; }), 'there is always a hint');
STORY.hints.forEach(function (h) { ok(h.tiers.length >= 1 && h.tiers.every(function (x) { return !!x; }), 'hint ' + h.id + ' has tiers'); });
puzzles.forEach(function (p) { var z = STORY.puzzles[p]; ok(z.title && z.hints && z.hints.length === 3, p + ' has a title and three tiers'); });
ok(STORY.accuse.suspects.every(function (id) { return STORY.npcs[id]; }) && STORY.accuse.hows.length === 4 && STORY.accuse.whys.length === 4 && STORY.choices.options.length === 3, 'the question at the end, and the choice');
(function () {   // names of things are their own; and so are people's, in the other stories' files too
  var names = {};
  items.forEach(function (id) { var n = String(STORY.items[id].name || '').toLowerCase(); ok(n && !names[n], 'item name "' + n + '" is unique'); names[n] = 1; });
  var theirs = fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story-[a-z]+\.js$/.test(f) && !/knell/.test(f); }).map(function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }).join('\n');
  ['Garrow', 'Kit Marrow', 'Mr. Hale', 'Strake', 'Sunniva'].forEach(function (n) { ok(theirs.indexOf(n) < 0, n + ' is only in this story'); });
})();

// ------------------------------------------------------------------ 1. wording
var LC = (SRC + fs.readFileSync(path.join(__dirname, 'keepers-world-knell.js'), 'utf8')).toLowerCase();
['colour', 'grey', 'centre', 'travelled', 'travelling', 'favour', 'honour', 'neighbour', 'realise', 'organise', 'theatre', 'metre', 'jewellery', 'mould', 'harbour', 'lorry', 'jumper', 'fortnight', 'paraffin', 'moustache', 'plough', 'axe', 'towards', 'afterwards', 'whilst', 'storey', 'grey-', 'queue', 'spanner', 'programme', 'cosy', 'parlour', 'rumour', 'burnt', 'learnt', 'dreamt', 'pyjamas', 'licence', 'defence', 'tyre', 'kerb'].forEach(function (w) { ok(!new RegExp('\\b' + w + '\\b').test(LC.replace(/nouns: '[^']*'/g, '')), 'American spelling: no "' + w + '"'); });
(function () {   // one word in stars, and it's an order: then it is a button. So no way to go may be written like that for the sound of it
  (function go(v, p) {
    if (typeof v === 'string') { if (/^\.help$|\.noexit\b|\.nouns$/.test(p)) return; v.replace(/(^|[^*])\*([a-z]+)\*/g, function (x, y, w) { ok(!(/^(in|out|up|down|off|on|north|south|east|west|[nsewud])$/.test(w) && E.isOrder(w)), p + ': “*' + w + '*” would become a way to go'); return x; }); }
    else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { go(v[k], p + '.' + k); });
  })(STORY, '');
})();

// ------------------------------------------------------------------ 2. the puzzles, from what the three of them hold
var P = STORY.puzzles;
function says(x) {   // everything that a thing can say, in one string
  var out = [];
  (function go(v) { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (k !== 'do' && k !== 'if') go(v[k]); }); })(x);
  return out.join('\n');
}
var PAPER = {};
items.concat([]).forEach(function (id) { PAPER[id] = says(STORY.items[id].desc); });

(function theCount() {   // how a bell counts is in the clerk's pocket-book, and only there
  var b = PAPER.pocketbook;
  ok(/For a man, three strokes of the great bell\. For a woman, two\. For a child, one\. Then the small bell, once for every ten full years of the life\. Then the great bell, once for every year over\./.test(b), 'the count is written down');
  ok(!/strokes of the great bell/.test(PAPER.blacklog + PAPER.skedpad), 'and the other two haven’t got it');
  function toll(who, years) { var o = []; for (var i = 0; i < { man: 3, woman: 2, child: 1 }[who]; i++) o.push('low'); for (i = 0; i < Math.floor(years / 10); i++) o.push('high'); for (i = 0; i < years % 10; i++) o.push('low'); return o.join(); }
  // born on January 1, 1881; the bell is heard on the last evening of each year
  var at = { A: [1893, 'child'], B: [1936, 'woman'], C: [1974, 'woman'] }, w = {};
  P.counts.spec.words.forEach(function (x) { w[x.id] = x.text; });
  var NUM = { twelve: 12, 'fifty-five': 55, 'ninety-three': 93 }, bl = P.counts.spec.blanks;
  [['knock_a', 'ring_a', A, 'a'], ['knock_b', 'ring_b', B, 'b'], ['knock_c', 'ring_c', C, 'c']].forEach(function (x) {
    var age = at[x[2]][0] - 1881, s = toll(at[x[2]][1], age);   // on December 31 the birthday of that year is long past, and the next is tomorrow
    ok(P[x[0]].spec.answer.join() === s && P[x[1]].spec.answer.join() === s, x[0] + ' and ' + x[1] + ': ' + at[x[2]][1] + ' of ' + age);
    ok(NUM[w[bl['a' + x[3]].a]] === age && w[bl['w' + x[3]].a] === at[x[2]][1] && +w[bl['y' + x[3]].a] === at[x[2]][0], 'and that is what the sentence says of ' + x[2]);
    ok(P[x[0]].spec.max >= P[x[0]].spec.answer.length, x[0] + ': there is room on the tape');
  });
  ok(w[bl.born.a] === '1881', 'all three were born in 1881');
  ok(/One low\. One high\. Two low/.test(PAPER.pocketbook) && /Two low, five high, five low/.test(PAPER.blacklog) && /TWO LOW\. NINE HIGH\. THREE LOW/.test(PAPER.skedpad), 'each of them has written down their own');
  ok(!Object.keys(MP.deduceWrong(P.counts.spec, MP.deduceAnswer(P.counts.spec)) || {}).length, 'the answer is right');
})();

(function theTinBox() {   // opens to the number of a paper that is in a coat forty-three years away
  var n = /FACULTY No\. (\d{4})/.exec(PAPER.faculty);
  ok(n && P.tinbox.spec.answer.join('') === n[1] && P.tinbox.spec.wheels.every(function (w, i) { return w.indexOf(P.tinbox.spec.answer[i]) >= 0; }), 'the tin box opens to the faculty’s number');
  ok(!new RegExp(n[1]).test(PAPER.blacklog + PAPER.skedpad + says(STORY.features.tinbox)), 'which the keeper can’t know');
})();

(function theWeir() {   // how many turns: the drawing on Fennick. Which wheel is whose: the rhyme that an old man on Skarth has kept
  var turns = {}, d = PAPER.drawing;
  d.replace(/(EEL TRAP|HALL DRAIN|MERE SLUICE|RIVER GATE|VILLAGE DYKE), (\d)/g, function (a, g, n) { turns[g.split(' ')[0].toLowerCase()] = +n; return a; });
  ok(Object.keys(turns).length === 5, 'the drawing has all five gates');
  var r = says(STORY.npcs.krist.topics), i = r.search(/Hall /), rhyme = r.slice(Math.max(0, i - 200), i + 700);
  ok(i > 0, 'Kristoffer has the rhyme: ' + rhyme.slice(0, 80));
  // every order of the five wheels that the rhyme allows
  var G = ['hall', 'village', 'mere', 'river', 'eel'], orders = [];
  (function perm(a, rest) { if (!rest.length) { orders.push(a); return; } rest.forEach(function (x, k) { perm(a.concat(x), rest.slice(0, k).concat(rest.slice(k + 1))); }); })([], G);
  t.rhyme = rhyme;
  var fits = orders.filter(function (o) { return o[0] === 'hall' && o[1] === 'village' && o[4] === 'eel' && o.indexOf('river') === 3; });
  ok(fits.length === 1 && fits[0][2] === 'mere', 'the rhyme leaves one order');
  ok(fits[0].map(function (g) { return turns[g]; }).join('') === P.weir.spec.answer.join(''), 'the five wheels: ' + P.weir.spec.answer.join(' '));
  ok(!/HALL DRAIN, 7/.test(says(STORY.npcs.krist)) && /wheels not being marked/.test(d), 'neither of the two has the whole of it');
})();

(function theWayOver() {   // the holes are on the chart (1936), the walls on the photograph (1974): only both together leave one way
  var s = P.walk.spec, sq = function (x) { return (x.match(/\b[A-G][1-8]\b/g) || []); };
  var deep = sq(/there’s a cross, in red pencil:([^]*?)The road/.exec(PAPER.chart)[1].replace(/([A-G])(\d)((?:, \d)*)/g, function (a) { return a; }));
  ok(deep.slice().sort().join() === s.deep.slice().sort().join(), 'the chart marks the holes: ' + deep.join(' '));
  var wall = sq(/where there’s a wall in the way:([^]*?)E1 and G1/.exec(PAPER.photo)[1]);
  ok(wall.slice().sort().join() === s.walls.slice().sort().join(), 'the photograph shows the walls: ' + wall.join(' '));
  function bad(x) { var b = {}; x.forEach(function (k) { b[k] = 1; }); return b; }
  function ways(b, most) {   // every way that never stands on the same square twice
    var out = [], seen = {}, at = function (c, r) { return 'ABCDEFG'[c] + (r + 1); };
    (function go(c, r, p) {
      var k = at(c, r); if (out.length >= most || c < 0 || r < 0 || c > 6 || r > 7 || b[k] || seen[k]) return;
      p = p.concat(k); if (k === s.goal) { out.push(p); return; }
      seen[k] = 1; go(c + 1, r, p); go(c - 1, r, p); go(c, r + 1, p); go(c, r - 1, p); seen[k] = 0;
    })(0, 7, []);
    return out;
  }
  var both = ways(bad(s.deep.concat(s.walls, s.closed)), 3);
  ok(both.length === 1, 'with both of them there is one way over');
  ok(both[0].join(', ') === P.walk.hints[2].replace(/\.$/, ''), 'and the last hint is that way');
  ok(both[0].length - 1 === 20, 'twenty squares, as it says');
  ok(ways(bad(s.deep.concat(s.closed)), 3).length > 1 && ways(bad(s.walls.concat(s.closed)), 3).length > 1, 'with only one of them there are several');
  // …and the shortest way that one of them alone would read out goes wrong
  var so = MP.walkSolve(s, 2); ok(so && (so.n === 20 || so.length || (so.path || so)[0]), 'the game’s own solver gets over too');
  // the drawing under the glass shows what the words say
  ok(P.photo.spec.finds.length >= 3, 'there is something to find on the photograph');
  P.photo.spec.finds.forEach(function (f) { ok(f.x > 0 && f.x < P.photo.spec.w && f.y > 0 && f.y < P.photo.spec.h, 'photo: ' + f.id + ' is on the sheet'); });
  ok(P.chart.spec.rows * P.chart.spec.cols === 12 && /twelve stiff squares/.test(PAPER.chart), 'twelve squares of linen');
})();

(function theCold() {   // two cards that don't agree, thirty-five years apart
  var card = says(STORY.features.card29.desc), man = says(STORY.features.manual.desc);
  var RULE = { wet: [/wet things/, /REMOVE WET CLOTHING/], brandy: [/BRANDY/, null, /NEVER: ALCOHOL/], coat: [/dry coat/, /DRY INSULATION, SHARED/], snow: [/SNOW/, null, /NEVER: RUBBING, SNOW/], tea: [/Hot sweet tea/, /WARM SWEET DRINKS/], feet: [null, null, /HEAT TO HANDS AND FEET/], talk: [/sleep\. Do not permit/, /KEEP THE CASUALTY TALKING/], sleep: [null, null, /NEVER: “LET THEM REST/] };
  var good = P.warm.spec.items.map(function (x) { return x.id; }).filter(function (id) { var r = RULE[id]; ok(!!r, 'warm: there is a rule for ' + id); return r[1] && r[1].test(man) && !(r[2] && r[2].test(man)); });
  ok(good.slice().sort().join() === P.warm.spec.answer.slice().sort().join() && good.length === P.warm.spec.count, 'the manual leaves these four: ' + good.join(' '));
  ok(RULE.brandy[0].test(card) && RULE.brandy[2].test(man) && RULE.snow[0].test(card) && RULE.snow[2].test(man), 'the old card would have you give her brandy, and snow');
})();

(function theDayBook() {   // ten letters, no two alike, and the last is nought
  var key = 'MONEYTALKS', d = PAPER.daybook, read = function (x) { return x.split('').map(function (c) { return (key.indexOf(c) + 1) % 10; }).join(''); };
  ok(/MONEY TALKS/.test(d) && new Set(key).size === 10, 'the key is stamped in the cover');
  var time = /at ([A-Z])\.([A-Z]{2}) this evening/.exec(d);
  ok(time && +(read(time[1]) + read(time[2])) === P.daybook.spec.answer && P.daybook.spec.answer === 640, 'T.ES is twenty to seven');
  ok(read('NE') === '34' && read('OT') === '26' && read('YS') === '50' && read('MS') === '10', 'the pan, the candlesticks, the sluice, the tongue');
  ok(/three and four|three shillings and four/i.test(says(STORY.npcs.dorcas) + says(STORY.scripts)), 'Dorcas says what she got for the pan');
})();

(function whereEverybodyWas() {   // the keeper's half and the operator's half; one of the four is lying
  var s = P.inquest.spec, all = s.notes, T = ['t1', 't2', 't3'];
  function n(list) { return MP.alibiSolve({ who: s.who, when: s.when, where: s.where, notes: list, liar: true }, 4); }
  var r = n(all);
  ok(r.length === 1, 'one way for all of it to be so (' + r.length + ')');
  ok(Object.keys(s.answer).every(function (k) { return r[0][k] === s.answer[k]; }), 'and it is the answer');
  var mine = all.filter(function (x) { return /isB/.test(x.if); }), yours = all.filter(function (x) { return /isC/.test(x.if); });
  ok(mine.length === 2 && yours.length + mine.length === all.length, 'the notes are divided between the keeper and the operator');
  ok(n(mine).length > 1 && n(yours).length > 1, 'neither half is enough');
  T.forEach(function (k) { ok(s.answer['hale@' + k] === 'gully', 'Mr. Hale was at the gully'); });
  ok(s.notes.filter(function (x) { return x.who === 'hale'; })[0].is[1].every(function (q) { return s.answer[q[1] + '@' + q[2]] !== q[3]; }), 'and everything that he said of himself was a lie');
})();

(function whatToSay() {   // five things, in an order that only one man in the world knows
  var k = says(STORY.scripts.what_stops), s = P.talk.spec;
  var at = [/My name, first/, /Then what she threw/, /Then that I told/, /Then my Christopher/, /that she’s alive\. Last/].map(function (re) { return k.search(re); });
  ok(at.every(function (x, i) { return x > 0 && (!i || x > at[i - 1]); }), 'the old man gives the order');
  ok(['a', 'b', 'c', 'd', 'e'].map(function (x) { return s.blanks[x].a; }).join() === 'kit,nine,told,medal,alive', 'and the answer is in that order');
  ok(!/My name, first/.test(says(STORY.npcs.hale)) && /C\.what_stops/.test(P.talk.can), 'the keeper can’t know it alone');
  var o = says(P.one_man.spec.lines);
  ok(/one turn more|one more turn/i.test(says(P.one_man)) && /He thinks that it’s a six/.test(o), 'the nine that is taken for a six');
  ok(/128, 34, 67, 412/.test(says(STORY.features.hymnboard.desc)) && /349/.test(says(STORY.features.hymnboard.desc)), 'and the peg where it hung: 349');
})();

(function theBorder() {   // nine borders; the shawl has one of them
  var opts = P.sampler.spec.options, seen = {};
  function read(svg) {   // what a drawing of a border shows: round or pointed waves, crosses before the gap, masts
    var ps = (svg.match(/ d="[^"]+"/g) || []).map(function (x) { return x.slice(4, -1); });
    var boat = ps.filter(function (d) { return /0z/.test(d) && /v-/.test(d); })[0], cross = ps.filter(function (d) { return /^(M[\d.]+ [\d.]+l-?[\d.]+ [\d.]+){4,}$/.test(d); })[0], wave = ps.filter(function (d) { return /^M[\d.]+ [\d.]+(q|l)/.test(d) && d !== cross && d !== boat && (d.match(/q|l/g) || []).length >= 6; }).pop();
    var xs = (cross || '').split('M').slice(1).filter(function (x, i) { return i % 2 === 0; }).map(parseFloat), run = 1, step = xs[1] - xs[0];
    while (run < xs.length && xs[run] - xs[run - 1] < step * 1.5) run++;
    return [/q/.test(wave || '') ? 'round' : 'pointed', run, ((boat || '').match(/v-/g) || []).length].join(' ');
  }
  opts.forEach(function (o) { var r = read(o.svg); ok(!seen[r], 'the border of ' + o.label + ' is its own (' + r + ')'); seen[r] = o.id; });
  ok(opts.length === 9, 'nine houses');
  var mine = read(P.shawl.spec.under);
  ok(seen[mine] === P.sampler.spec.answer, 'the shawl has the border of ' + seen[mine] + ' (' + mine + ')');
  ok(/round waves; three crosses, and a gap\. And two masts/.test(says(STORY.features.doorstep.desc)) && mine === 'round 3 2', 'which is what it says on the doorstep');
  ok(!/Aune/.test(says(STORY.items.shawl) + PAPER.darned), 'neither the wool nor the shawl says whose it is');
})();

(function theRegister() {   // one line of eleven: the house from the shawl, the day from the workhouse's paper
  var lines = (P.register.spec.under.match(/<text[^>]*>[^<]*<\/text>/g) || []).map(function (x) { return x.replace(/<[^>]*>/g, ''); });
  var rows = []; for (var i = 0; i + 3 < lines.length + 1; i += 4) rows.push(lines.slice(i, i + 4));
  ok(rows.length >= 8 && rows.every(function (r) { return r.length === 4; }), 'the page has its lines (' + rows.length + ')');
  ok(rows.filter(function (r) { return r[3] === 'SUNNIVA'; }).length === 1, 'and she is on it once');
  var born1881 = rows.filter(function (r) { return /^1881/.test(r[0]) && /Born yesterday/.test(r[2]); });
  ok(born1881.length === 2 && born1881.some(function (r) { return r[1] === 'Boy.'; }), 'two were born that day, and the other’s a boy');
  ok(P.register.spec.finds.length === 1 && P.register.spec.finds[0].id === 'sunniva', 'there is one right place to hold the lamp');
  ok(/January 7, 1881/.test(PAPER.unionnote) && /a week|six days|seven days|not more than/i.test(PAPER.unionnote), 'the surgeon says how old she was');
})();

(function thePews() {
  var r = MP.blocksSolve(P.pews.spec, 60000), m = /in (\w+) slides/.exec(P.pews.hints[2]), N = { ten: 10, eleven: 11, twelve: 12, thirteen: 13 };
  ok(r && r.n === N[m && m[1]], 'the bell can be got across in ' + (r && r.n) + ' slides, as the hint says');
})();

(function theCrab() {
  var all = MP.gearSolve(P.crab.spec, 50), three = all.map(function (s) { return Object.keys(s).length; });
  ok(all.length >= 1, 'the crab can be mended');
  ok(Math.min.apply(null, three) === 3, 'with three wheels in between, and no fewer');
  var h = P.crab.hints[2].match(/\d+/g).map(Number);
  ok(all.every(function (s) { return [s[1], s[2], s[3]].join() === h.join(); }), 'always the three of the last hint, along the bottom: ' + h.join(', '));
})();

(function howEarly() {   // three strokes that were heard, and struck three hours later
  var heard = { A: /(\d)\.05\. In the cart shed/.exec(PAPER.pocketbook), B: /20\.09\. A bell/.exec(PAPER.blacklog), C: /2040 ONE STROKE/.exec(PAPER.skedpad) };
  ok(heard.A && heard.A[1] === '7' && heard.B && heard.C, 'each of them has one in writing');
  var until = function (x) { var m = /until:(\d\d):(\d\d)/.exec(x[x.length ? x.length - 1 : 0].do || JSON.stringify(x)); return m && +m[1] * 60 + +m[2]; };
  var struck = [until(STORY.scripts.knock5), until(STORY.scripts.saved_b), until(STORY.scripts.hook_bell)], h = [19 * 60 + 5, 20 * 60 + 9, 20 * 60 + 40];
  ok(struck.every(function (x, i) { return x - h[i] === 180; }), 'and every one was struck three hours later: ' + struck.join());
  ok(MP.clockParse(P.early.spec.answer) % 720 === MP.clockParse('12:00') % 720, 'so nine o’clock was midnight');
  ok(/five past ten/i.test(P.early.hints[1]) && /nine minutes past eleven/i.test(P.early.hints[1]) && /twenty to twelve/i.test(P.early.hints[1]), 'and the hint has the same three');
})();

(function theBell() {   // what is cast on it, and who gets which half
  var b = says(STORY.features.bell_b) + says(STORY.features.treble) + says(STORY.features.bell_c);
  ok(/I CALL THE LIVING/i.test(b) && /MOURN THE DEAD/i.test(b), 'the bell says both things');
  ok(P.ring_a.spec.doneText === 'I call the living' && P.ring_b.spec.doneText === 'I call the living' && P.ring_c.spec.doneText === 'I mourn the dead', 'two of them call the living, and the third mourns the dead');
})();

// ------------------------------------------------------------------ 3. the brain teasers, worked out
(function () {
  var R = {}; STORY.riddles.forEach(function (r) { R[r.id] = r; ok(r.title && r.ask && r.hints.length === 3 && r.why && r.done && r.worth >= 15 && r.worth <= 45 && (r.by ? STORY.npcs[r.by] : STORY.features[r.on]), 'riddle ' + r.id + ' is filled in'); });
  ok(STORY.riddles.length === 9, 'nine of them: three in each place');
  [['a', ['dorcas', 'tansy']], ['b', ['amos', 'strake', 'loam']], ['c', ['tova', 'halvard', 'eskil', 'oldtansy']]].forEach(function (x) { ok(x[1].some(function (w) { return STORY.riddles.some(function (r) { return r.by === w; }); }), 'somebody has one in ' + x[0]); });
  function near(id) { var s = R[id].spec; Object.keys(s.near || {}).forEach(function (k) { ok(String(s.answer) !== k, id + ': the right answer isn’t among the near ones'); }); }
  Object.keys(R).forEach(near);
  // nothing goes back: the least that has to be drawn for four pints in the five-pint jug
  var best = {}, q = [[0, 0, 0]], least = Infinity;
  while (q.length) { q.sort(function (a, b) { return a[2] - b[2]; }); var c = q.shift(), key = c[0] + ',' + c[1]; if (best[key] <= c[2]) continue; best[key] = c[2]; if (c[0] === 4) { least = Math.min(least, c[2]); continue; } var f = c[0], h = c[1], d = c[2], p = Math.min(f, 3 - h), g = Math.min(h, 5 - f); [[5, h, d + 5 - f], [f, 3, d + 3 - h], [0, h, d], [f, 0, d], [f - p, h + p, d], [f + g, h - g, d]].forEach(function (n) { if (!(best[n[0] + ',' + n[1]] <= n[2])) q.push(n); }); }
  ok(least === R.kn_jugs.spec.answer, 'the jugs: ' + least + ' pints');
  // the nines on a hundred pages
  var nines = 0; for (var i = 1; i <= 100; i++) nines += (String(i).match(/9/g) || []).length; ok(nines === R.kn_nines.spec.answer, 'the nines: ' + nines);
  // two wicks, an hour each and not even: light some ends now, and one more when the first goes out
  function wicks(a, b) {   // a, b: ends lit at the start; the other end of what is left is lit when the first goes out → minutes in all
    var ta = a ? 60 / a : Infinity, tb = b ? 60 / b : Infinity, first = Math.min(ta, tb); if (!isFinite(first)) return null;
    if (ta === tb) return [first];
    var ends = ta < tb ? b : a, left = 60 - first * ends; return ends ? [first + left / ends, first + left / 2] : [first + 60, first + 30];
  }
  var can = []; for (var a = 0; a < 3; a++) for (var b = a; b < 3; b++) { var r = wicks(a, b); if (r && r.indexOf(45) >= 0) can.push(a + b); }
  ok(can.length === 1 && can[0] === R.kn_wicks.spec.answer, 'the wicks: ' + can.join() + ' ends');
  // six bells, every order, two and a half seconds each
  var rows = 1; for (i = 2; i <= 6; i++) rows *= i; ok(rows * 2.5 / 60 === R.kn_rows.spec.answer, 'the changes: ' + rows * 2.5 / 60 + ' minutes'); var eight = rows * 7 * 8 * 2.5 * 8 / 6 / 3600; ok(eight > 24, 'and eight bells take more than a day (' + eight.toFixed(1) + ' hours)');
  // the figures the wrong way round
  var two = []; for (i = 10; i < 100; i++) { var back = (i % 10) * 10 + Math.floor(i / 10); if (i - back === 63 && i % 10 + Math.floor(i / 10) === 9) two.push(i); } ok(two.length === 1 && two[0] === R.kn_turned.spec.answer, 'the clerk’s column: ' + two.join());
  Object.keys(R.kn_turned.spec.near).forEach(function (k) { var n = +k, bk = (n % 10) * 10 + Math.floor(n / 10), x = R.kn_turned.spec.near[k]; if (/come to nine\. But/.test(x)) ok(n % 10 + Math.floor(n / 10) === 9 && n - bk !== 63, 'near ' + k + ' is true'); if (/right enough|sixty-three\. But/.test(x)) ok(n - bk === 63 && n % 10 + Math.floor(n / 10) !== 9, 'near ' + k + ' is true'); });
  ok(9 * 8 / 2 === R.kn_kisses.spec.answer, 'the kisses');
  // the knight: sixty-three jumps change his color sixty-three times, and two opposite corners have the same one
  ok((0 + 0) % 2 === (7 + 7) % 2 && 63 % 2 === 1 && R.kn_knight.spec.answer === 'never', 'the knight never can');
  ok('tomorrow'.split('').every(function (c) { return ('tomorrow' + R.kn_tomorrow.spec.letters).indexOf(c) >= 0; }) && R.kn_tomorrow.spec.answer === 'tomorrow', 'tomorrow can be spelled');
  // the fish: three matches and not two; the fish that swims the other way, and there is nowhere else for it to lie
  var F = R.kn_fish.spec, S0 = F.on.slice().sort(), pt = function (i) { return F.slots[i].map(Math.round); };
  function shape(list) {   // where the matches lie, as half steps, moved into the corner
    var q = list.map(function (i) { var s = F.slots[i]; return [Math.round((s[0] + s[2]) / 2), Math.round((s[1] + s[3]) / 2), (s[3] - s[1]) * (s[2] - s[0]) > 0 ? 1 : 0]; });
    var x0 = Math.min.apply(null, q.map(function (x) { return x[0]; })), y0 = Math.min.apply(null, q.map(function (x) { return x[1]; }));
    return q.map(function (x) { return [x[0] - x0, x[1] - y0, x[2]].join(':'); }).sort().join(' ');
  }
  var xs = F.slots.map(function (s) { return s[0] + s[2]; }), mid = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
  function mirror(i) { var s = pt(i); for (var k = 0; k < F.slots.length; k++) { var z = F.slots[k]; if (Math.abs((z[0] + z[2]) / 2 - (mid - (s[0] + s[2]) / 2)) < 1.5 && Math.abs((z[1] + z[3]) / 2 - (s[1] + s[3]) / 2) < 1.5) return k; } return -1; }
  var turned = F.on.map(mirror), want = shape(turned);
  ok(turned.every(function (k) { return k >= 0; }) && shape(F.on) !== want, 'the fish has a mirror image');
  var found = []; (function pick(from, left, have) { if (!left) { if (shape(have) === want) found.push(have.slice().sort(function (a, b) { return a - b; }).join()); return; } for (var k = from; k <= F.slots.length - left; k++) pick(k + 1, left - 1, have.concat(k)); })(0, F.on.length, []);
  var moves = function (g) { return g.split(',').map(Number).filter(function (k) { return F.on.indexOf(k) < 0; }).length; };
  ok(found.length > 1 && Math.min.apply(null, found.map(moves)) === F.moves, 'no fish the other way takes fewer than ' + F.moves + ' matches');
  ok(found.filter(function (g) { return moves(g) === F.moves; }).sort().join('|') === F.goals.map(function (g) { return g.slice().sort(function (a, b) { return a - b; }).join(); }).sort().join('|'), 'and the game accepts every one that takes three');
  void S0;
})();

// ------------------------------------------------------------------ 4. nothing that has to be told aloud stands on a card of the case board (that is everybody's)
(function () {
  var cards = clues.map(function (c) { return String(typeof STORY.clues[c].text === 'string' ? STORY.clues[c].text : says(STORY.clues[c].text)); }).join('\n');
  [['the number of the faculty', /2614/], ['the turns of the gates', /EEL TRAP|HALL DRAIN|7, 9, 2|seven turns/i], ['the rhyme', /Hall goes first|Eels go last/], ['a square of the chart or the photograph', /\b[A-G][1-8]\b/], ['the letters of the day-book', /MONEY ?TALKS|T\.ES/], ['what the manual says', /NEVER: ALCOHOL|NEVER: RUBBING/], ['the order of the five things', /My name, first/], ['the border of the shawl', /round waves|three crosses/i], ['how a bell counts', /three strokes of the great bell/]].forEach(function (x) { ok(!x[1].test(cards), 'no card gives away ' + x[0]); });
})();

// ------------------------------------------------------------------ 5. the whole night, with three people
var hinted = {}, goalsDone = {};
function hintOf(s, x) { s.ev(x, { type: 'hint' }); return s.g.msgsFor(x).filter(function (m) { return m.k === 'hint'; }).pop(); }
// what x is told to do next has to be `id`; ask for every tier of it; then do it, and the goal is met
function step(s, x, id, fn, quiet) {
  if (!quiet) {
    var h = STORY.hints.filter(function (q) { return q.id === id; })[0]; ok(!!h, 'there is a hint ' + id);
    for (var i = 0; h && i < h.tiers.length; i++) { var m = hintOf(s, x); ok(m && m.key === 'h:' + id && !/undefined|NaN|\{/.test(m.text), x + ' should be told “' + id + '”, and is told ' + (m && m.key)); }
    hinted[id] = 1;
  }
  fn();
  var g = STORY.goals.filter(function (q) { return q.id === 'g_' + id; })[0];
  if (g) { ok(s.g.cond(x, g.done), x + ': goal ' + id + ' is met'); goalsDone[g.id] = 1; }
}
function tiers(s, x, pid) {
  for (var i = 0; i < 3; i++) { s.ev(x, { type: 'hint', pid: pid }); var h = s.g.msgsFor(x).filter(function (m) { return m.k === 'hint'; }).pop(); ok(h && h.key === 'p:' + pid && h.tier === i + 1 && !/undefined|NaN|\{/.test(h.text), 'puzzle hint ' + pid + ' ' + (i + 1)); }
}
function opened(s, x, pid) { return s.g.msgsFor(x).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }); }
function chIs(s, n) { ok(s.g.state.ch === n, 'chapter ' + n + ' (at ' + s.g.state.ch + ')'); }

// quiet: no hints and no wrong turns, only the way through; word: what is whispered on the tower; choice: which of the three endings
function night(quiet, word, choice, stopAt) {
  var s = new K.Session(STORY, t);
  function st(x, id, fn) { step(s, x, id, fn, quiet); }
  function no(x, text, re) { if (quiet) return; var was = s.room(x); ok(s.cmd(x, text, true) === false || re, x + ' “' + text + '” should be refused'); ok(!re || s.saw(x, re), x + ' “' + text + '”: ' + s.last(x)); ok(s.room(x) === was, 'and ' + x + ' stays'); }
  function c(x) { [].slice.call(arguments, 1).forEach(function (q) { s.cmd(x, q); }); }
  if (quiet) s.seat(); else { s.seat(A, B); ok(!s.g.state.p.C.joined, 'one chair is still empty'); s.cmd(A, 'look'); s.cmd(B, 'look'); s.seat(C); }
  chIs(s, 0);
  ok(s.room(A) === 'a_room' && s.room(B) === 'b_kitchen' && s.room(C) === 'c_cottage', 'three places');
  // each of them has its own beginning, before anything else, and nobody else's
  ['A', 'B', 'C'].forEach(function (x) {
    var m = s.g.msgsFor(x).filter(function (q) { return q.k === 'narr' || q.k === 'room'; }), open = STORY.chapters[0].intro;
    ok(/^Three places\./.test(m[0].text) && m[1].text === open[x].split('\n@')[0] && m[2].k === 'room', x + ' begins at the beginning: ' + m.slice(0, 3).map(function (q) { return q.text.slice(0, 30); }).join(' / '));
    ok(['A', 'B', 'C'].every(function (y) { return y === x || !m.some(function (q) { return q.text === open[y]; }); }), 'and with its own');
  });
  // before the pieces have been rung nobody hears anybody, and nobody leaves the room
  no(A, 'd'); no(B, 'e'); no(C, 'se');
  if (!quiet) {
    ok(s.ev(A, { type: 'chat', text: 'Hello?' }) === false && !s.saw(B, /Hello\?/) && !s.saw(C, /Hello\?/), 'nobody hears it yet');
    c(A, 'ring the chip'); ok(opened(s, A, 'knock_a'), 'the chip can be rung'); c(B, 'listen to the clapper'); tiers(s, A, 'knock_a'); tiers(s, B, 'knock_b'); tiers(s, C, 'knock_c');
  }
  st(A, 'knock', function () { s.solve(A, 'knock_a'); });
  if (!quiet) ok(s.g.view(B).gather && s.g.view(B).gather.done.join() === 'A', 'who has rung, and who hasn’t yet');
  st(B, 'knock', function () { s.solve(B, 'knock_b'); }); ok(!s.flag('heard'), 'two of them aren’t enough');
  if (!quiet) { var w0 = hintOf(s, A); ok(w0.key === 'h:wait0', 'the first two wait for the third'); hinted.wait0 = 1; }
  st(C, 'knock', function () { s.solve(C, 'knock_c'); }); ok(s.flag('heard'), 'now they hear each other');
  if (!quiet) {
    s.ev(A, { type: 'chat', text: 'Is that rain?' }); ok(s.saw(B, /Is that rain\?/) && s.saw(C, /Is that rain\?/), 'what one says the other two hear');
    ok(s.ev(A, { type: 'send', item: 'chip', to: 'B' }) === false && s.has(A, 'chip') && s.saw(A, /Nothing goes across but what you say/), 'things don’t go across');
    ok(s.ev(B, { type: 'give', item: 'blacklog', to: 'C' }) === false && s.has(B, 'blacklog'), 'nor do papers');
    tiers(s, B, 'counts');
  }
  c(A, 'read pocket-book'); c(B, 'read the rough log'); c(C, 'read the pad');
  st(A, 'counts', function () { s.solve(A, 'counts'); }); chIs(s, 1);
  if (stopAt === 1) return s;

  // ---- one. one. two.
  st(A, 'kit', function () {
    s.walk(A, 'a_inn'); no(A, 's');   // not along the bank without a light
    c(A, 'look at the stool', 'take the weir book', 'read the weir book', 'talk to dorcas', 'talk to garrow', 'ask garrow about tansy');
    if (!quiet) ok(s.saw(A, /What girl\?/), 'Mr. Garrow says: what girl?');
    s.walk(A, 'a_causeway'); c(A, 'look at the cart', 'talk to kit', 'ask kit about tansy');
  });
  ok(E._npcRoom(s.g.state, STORY, 'kit') == null, 'and Kit Marrow is gone'); ok(s.saw(B, /somebody’s running away/) && s.saw(C, /somebody’s running away/), 'the others hear him go');
  st(A, 'parish', function () { s.walk(A, 'a_inn'); c(A, 'open the north door'); });
  st(A, 'light', function () { c(A, 'ask dorcas about a lantern', 'ask dorcas about something hot'); ok(s.has(A, 'lantern') && s.has(A, 'can'), 'a lantern and a can'); });
  if (!quiet) { s.walk(A, 'a_weir'); s.walk(A, 'a_reeds'); no(A, 'e'); s.walk(A, 'a_weir'); tiers(s, A, 'weir'); }
  st(B, 'tinbox', function () { s.walk(B, 'b_engine'); c(B, 'look at the tin box', 'talk to strake'); if (!quiet) { ok(opened(s, B, 'tinbox'), 'the tin box has its four wheels'); tiers(s, B, 'tinbox'); } s.solve(B, 'tinbox'); });
  st(B, 'rep94', function () { c(B, 'read the report'); }); ok(!quiet ? s.saw(B, /1894/) : true, 'the clerk’s own report');
  st(B, 'drawing', function () { c(B, 'read the drawing'); });
  st(B, 'chart', function () { c(B, 'read the chart'); if (!quiet) tiers(s, B, 'chart'); s.solve(B, 'chart'); });
  if (!quiet) { ok(hintOf(s, B).key === 'h:help_others', 'then it is the others’ turn'); hinted.help_others = 1; }
  st(C, 'name_k', function () {
    s.walk(C, 'c_village'); c(C, 'talk to tova'); s.walk(C, 'c_chapel'); no(C, 'talk to kristoffer');
    if (!quiet) tiers(s, C, 'name_k'); s.solve(C, 'name_k');
  });
  st(C, 'rhyme', function () { c(C, 'talk to kristoffer', 'ask kristoffer about the wheels'); });
  st(C, 'photo', function () { c(C, 'ask kristoffer about the way over', 'look at the photograph'); if (!quiet) tiers(s, C, 'photo'); s.solve(C, 'photo'); });
  st(A, 'weir', function () { s.walk(A, 'a_weir'); s.solve(A, 'weir'); });
  st(A, 'walk', function () { s.walk(A, 'a_mere'); no(A, 'n'); if (!quiet) tiers(s, A, 'walk'); s.solve(A, 'walk'); });
  s.walk(A, 'a_nave'); ok(s.clue('three_hours'), 'the lantern has struck the bell');
  c(A, 'search the silt', 'look at the bell', 'look at the hymn board'); ok(s.has(A, 'medal'), 'a medal in the silt');
  s.walk(A, 'a_tower'); no(A, 'talk to tansy');
  st(B, 'card', function () { s.walk(B, 'b_kitchen'); c(B, 'look at the card'); });
  st(C, 'manual', function () { s.walk(C, 'c_cottage'); c(C, 'read the manual'); });
  if (!quiet) { s.cmd(A, 'whisper eels', true); ok(!s.flag('saved_a') && s.saw(A, /get her warm first/), 'no word before she’s warm'); tiers(s, A, 'warm'); }
  st(A, 'warm', function () { s.solve(A, 'warm'); });
  if (!quiet) { ok(!s.saw(B, /somebody whispers a word/), 'not yet whispered'); s.cmd(A, 'whisper ab', true); ok(!s.flag('saved_a') && s.saw(A, /Three letters, or twelve/), 'two letters are too few'); tiers(s, A, 'word_a'); }
  st(A, 'word', function () { c(A, 'whisper ' + word); });
  ok(s.g.state.kept.word === word || JSON.stringify(s.g.state.kept).indexOf(word) >= 0, 'the word is kept'); chIs(s, 2);
  ok(!new RegExp('“' + word, 'i').test(s.g.msgsFor(B).concat(s.g.msgsFor(C)).map(function (m) { return m.text; }).join('\n')), 'and the other two haven’t heard which one');
  ok(s.room(A) === 'a_room' && s.room(B) === 'b_kitchen', 'she’s in your bed; and there’s a woman at the kitchen table');
  if (stopAt === 2) return s;

  // ---- two. five. five.
  st(B, 'word_b', function () {
    c(B, 'talk to miss loam', 'ask miss loam about the word');
    if (!quiet) { ok(opened(s, B, 'word_b'), 'she wants to hear it'); var sp = s.g.puzzleSpec(B, 'word_b'); ok([].concat(sp.answer).join().toLowerCase() === word, 'and it’s the same word: ' + sp.answer); ok(MP.keysRight(sp, word.toUpperCase()) && !MP.keysRight(sp, 'garrow'), 'typed any way you like'); tiers(s, B, 'word_b'); }
    s.solve(B, 'word_b');
  });
  c(B, 'ask miss loam about who she is', 'ask miss loam about why she came', 'ask miss loam about the cord');
  st(C, 'rep37', function () { s.walk(C, 'c_light'); c(C, 'open the board’s box', 'read the report'); });
  if (!quiet) ok(s.saw(C, /The shackle was stamped for five hundredweight/) && s.saw(C, /death of MISS T\. LOAM/), 'the page says how she dies');
  // the ways that don't work: each of them changes the page
  st(B, 'mend', function () {
    s.walk(B, 'b_landing'); c(B, 'talk to hale', 'ask hale about what’s in his pocket', 'ask hale about his scar', 'ask hale about the bell', 'ask hale about his knife');
    s.walk(B, 'b_boathouse'); c(B, 'look at the packing case', 'take the big shackle'); s.walk(B, 'b_stair'); c(B, 'take a hand lamp'); s.walk(B, 'b_gully');
    c(B, 'hang the lamp on the post', 'change the shackle'); ok(s.flag('chg_lamp') && s.flag('chg_shackle'), 'a lamp and a shackle');
    if (!quiet) { var ag = hintOf(s, C); ok(ag.key === 'h:again', 'C is told that the page has changed: ' + ag.key); hinted.again = 1; }
    c(C, 'read the report'); if (!quiet) ok(s.saw(C, /The strop above it did not/) && s.saw(C, /Mr\. Strake saw somebody in oilskins/) && s.saw(C, /The words have moved/), 'and the page says something else');
    s.walk(B, 'b_engine'); c(B, 'talk to strake', 'ask strake about his knife'); s.walk(B, 'b_watch'); c(B, 'talk to tregar', 'ask tregar about his knife'); ok(s.flag('chg_knives'), 'every knife on the rock');
    s.walk(B, 'b_kitchen'); c(B, 'talk to miss loam', 'ask miss loam about staying in'); ok(s.flag('chg_stay'), 'and asked her to stay in');
    c(C, 'read the report'); if (!quiet) ok(s.saw(C, /chopped through\. An ax is missing/) && s.saw(C, /One doesn’t leave a column open/), 'it finds a way');
  });
  ok(s.clue('a_man') && s.g.cond(C, 'C.read37c'), 'an accident doesn’t do that'); goalsDone.g_again = 1;
  st(B, 'plans', function () { s.walk(B, 'b_watch'); c(B, 'ask tregar about tonight'); s.walk(B, 'b_engine'); c(B, 'ask strake about tonight'); });
  st(A, 'sit', function () { c(A, 'talk to tansy', 'ask tansy about what she threw'); });
  st(A, 'medal', function () { c(A, 'give the medal to tansy'); }); ok(s.saw(B, /I’ll mind it for him/) && s.saw(C, /I’ll mind it for him/), 'the medal goes a long way forward');
  st(C, 'twice', function () { s.walk(C, 'c_chapel'); c(C, 'talk to kristoffer', 'ask kristoffer about what he did', 'ask kristoffer about what he’s holding'); });
  if (!quiet) { tiers(s, C, 'one_man'); tiers(s, B, 'inquest'); ok(s.g.puzzleSpec(B, 'inquest').notes.length === 2 && s.g.puzzleSpec(C, 'inquest').notes.length === P.inquest.spec.notes.length - 2 && !s.g.puzzleSpec(A, 'inquest').notes.length, 'everybody sees only the notes that are theirs'); }
  st(C, 'inquest', function () { s.solve(B, 'inquest'); });
  st(C, 'one_man', function () { s.solve(C, 'one_man'); });
  st(C, 'stops', function () { c(C, 'ask kristoffer about what would have stopped him'); });
  st(A, 'daybook', function () {
    s.walk(A, 'a_inn'); c(A, 'talk to dorcas', 'ask dorcas about mr. garrow', 'ask garrow about his little book'); ok(s.has(A, 'daybook'), 'he lets you see his book');
    if (!quiet) tiers(s, A, 'daybook'); s.solve(A, 'daybook');
  });
  st(A, 'garrow', function () { c(A, 'show the day-book to mr. garrow'); });
  st(B, 'talk', function () {
    s.walk(B, 'b_gully'); no(B, 'talk to hale'); if (!quiet) { ok(opened(s, B, 'talk'), 'five things to say'); tiers(s, B, 'talk'); }
    s.solve(B, 'talk');
  });
  chIs(s, 3); if (!quiet) { c(C, 'read the report'); ok(s.saw(C, /an inquiry that was not held/), 'and there was nothing to inquire into'); }
  if (stopAt === 3) return s;

  // ---- two. nine. three.
  st(A, 'pews', function () { s.walk(A, 'a_nave'); if (!quiet) tiers(s, A, 'pews'); s.solve(A, 'pews'); });
  st(B, 'crab', function () { s.walk(B, 'b_gully'); if (!quiet) tiers(s, B, 'crab'); s.solve(B, 'crab'); });
  st(B, 'hung', function () { c(B, 'hang the clapper'); });
  st(C, 'box', function () { s.walk(C, 'c_house'); c(C, 'talk to old tansy', 'open the box'); if (!quiet) { ok([].concat(s.g.puzzleSpec(C, 'box').answer).join().toLowerCase() === word, 'the third time, the same word'); tiers(s, C, 'box'); } s.solve(C, 'box'); ok(s.has(C, 'ledger') && s.has(C, 'darned'), 'a ledger, and some darning'); });
  c(C, 'ask old tansy about the bell at nine');
  st(A, 'shawl', function () { s.walk(A, 'a_room'); c(A, 'ask tansy about the shawl'); if (!quiet) tiers(s, A, 'shawl'); s.solve(A, 'shawl'); });
  st(B, 'union', function () { s.walk(B, 'b_kitchen'); c(B, 'open miss loam’s case', 'read the paper'); });
  st(C, 'sampler', function () { s.walk(C, 'c_light'); c(C, 'look at the sampler'); if (!quiet) tiers(s, C, 'sampler'); s.solve(C, 'sampler'); });
  st(C, 'register', function () { c(C, 'read the register'); if (!quiet) tiers(s, C, 'register'); s.solve(C, 'register'); }); ok(s.clue('c_name'), 'her name');
  st(C, 'hooked', function () { s.walk(C, 'c_chapel'); c(C, 'take the boat hook'); s.walk(C, 'c_street'); c(C, 'use the boat hook on the bell'); });
  if (!quiet) { tiers(s, A, 'early'); ok(s.ev(A, { type: 'accuse', who: 'r_us', how: 'midnight', why: 'call' }) === false, 'nobody can say who rang before they know when'); }
  st(A, 'early', function () { s.solve(A, 'early'); });
  if (!quiet) {
    // a wrong answer is nobody's fault, and everybody may write a new one
    ALL.forEach(function (x) { s.ev(x, { type: 'accuse', who: 'r_her', how: 'nine', why: 'mourn' }); });
    ok(s.g.state.ch === 3 && !Object.keys(s.g.state.accuse).length && s.saw(B, /wasn’t struck\* at nine/), 'the wrong hour');
    ALL.forEach(function (x) { s.ev(x, { type: 'accuse', who: 'r_kit', how: 'midnight', why: 'call' }); }); ok(s.g.state.ch === 3 && s.saw(B, /So who’ll be \*standing\* there\?/), 'the wrong people');
    ALL.forEach(function (x) { s.ev(x, { type: 'accuse', who: 'r_us', how: 'midnight', why: 'mourn' }); }); ok(s.g.state.ch === 3 && s.saw(B, /it very nearly rings/), 'and the wrong reason');
    ok(!/\bAnn\b|\bBen\b|\bCleo\b/.test(s.g.msgsFor(B).filter(function (m) { return /doesn’t ring|nearly rings/.test(m.text); }).map(function (m) { return m.text; }).join()), 'nobody is told who was wrong');
  }
  st(A, 'name_it', function () { s.ev(A, { type: 'accuse', who: 'r_us', how: 'midnight', why: 'call' }); s.ev(B, { type: 'accuse', who: quiet ? 'r_us' : 'r_bell', how: 'midnight', why: 'call' }); s.ev(C, { type: 'accuse', who: 'r_us', how: 'midnight', why: 'call' }); });
  chIs(s, 4); ok(s.room(A) === 'a_nave' && s.room(B) === 'b_gully' && s.room(C) === 'c_house', 'two out of three will do; and everybody stands where the bell is');
  if (stopAt === 4) return s;

  // ---- midnight
  if (!quiet) {
    ok(s.cmd(A, 'ring the bell', true) === false || !opened(s, A, 'ring_a'), 'not before the ledger’s question');
    s.ev(A, { type: 'choose', choice: 'read' }); s.ev(B, { type: 'choose', choice: 'last' }); s.ev(C, { type: 'choose', choice: 'close' }); ok(!s.flag('know'), 'three different wishes settle nothing');
  }
  st(A, 'know', function () { ALL.forEach(function (x) { s.ev(x, { type: 'choose', choice: choice }); }); }); ok(s.flag('chose:' + choice), 'the choice: ' + choice);
  if (!quiet) tiers(s, A, 'ring_a');
  st(A, 'ring_a', function () { s.solve(A, 'ring_a'); });
  st(A, 'gave_a', function () { c(A, 'give the chip to tansy'); });
  if (!quiet) { ok(s.ev(A, { type: 'chat', text: 'Can you hear me?' }) === false && !s.saw(B, /Can you hear me\?/), 'there’s nothing in A’s hand now'); s.ev(B, { type: 'chat', text: 'She’s gone quiet.' }); ok(!s.saw(A, /She’s gone quiet/) && s.saw(C, /She’s gone quiet/), 'and A hears nothing more'); }
  st(A, 'line_a', function () { c(A, 'write Mind the boards. They’re wet.'); });
  if (!quiet) tiers(s, B, 'ring_b');
  st(B, 'ring_b', function () { s.solve(B, 'ring_b'); });
  st(B, 'gave_b', function () { c(B, 'give the clapper to miss loam'); });
  st(B, 'line_b', function () { c(B, 'write Still raining. Kettle on.'); });
  st(C, 'parcel', function () { c(C, 'open the parcel'); }); ok(s.has(C, 'clapper'), 'the clapper has come a long way');
  st(C, 'goodbye', function () { c(C, 'talk to old tansy', 'ask old tansy about goodbye'); });
  if (!quiet) tiers(s, C, 'ring_c');
  st(C, 'ring_c', function () { s.walk(C, 'c_street'); s.solve(C, 'ring_c'); });
  chIs(s, 5); ok(s.g.state.ended && s.flag('end_' + choice), 'morning, and the ending “' + choice + '”');
  ok(s.saw(C, /Mind the boards\. They’re wet\./) && s.saw(C, /Still raining\. Kettle on\./), 'the operator reads what the other two wrote');
  return s;
}

var s1 = night(false, 'lantern', 'read');
STORY.hints.forEach(function (h) { ok(hinted[h.id] || h.id === 'any', 'the hint “' + h.id + '” was needed once'); });
STORY.goals.forEach(function (g) { ok(goalsDone[g.id], 'goal ' + g.id + ' was met'); });
puzzles.forEach(function (p) { ok(s1.g.state.solved[p] || p === 'word_a', 'puzzle ' + p + ' was solved on the way'); });
(function () {   // afterwards they can talk again, and what was open is answered
  s1.ev(A, { type: 'chat', text: 'Happy new year.' }); ok(s1.saw(B, /Happy new year/) && s1.saw(C, /Happy new year/), 'after the end they hear each other again');
  ok(STORY.mysteries.length === 5 && STORY.mysteries.every(function (m) { return m.answer && s1.g.cond(A, m.done) && s1.g.cond(B, m.done) && s1.g.cond(C, m.done); }), 'all five questions are answered');
  ok(E._npcRoom(s1.g.state, STORY, 'kit') == null, 'Kit Marrow isn’t at Hask any more');
  // no player sees another player's name where their own belongs, nothing unfinished, nothing in braces
  ALL.forEach(function (x) { s1.g.msgsFor(x).forEach(function (m) { ok(!/undefined|NaN|\[object|\{[a-zA-Z@:_]+\}|…\.”$/.test(m.text || ''), x + ' sees: ' + String(m.text).slice(0, 120)); }); });
})();

// ------------------------------------------------------------------ 6. the other two endings, with other words
[['last', 'eel'], ['close', 'remembrance']].forEach(function (x) { var w = night(true, x[1].slice(0, 12), x[0]); ok(w.g.state.ended, 'the ending ' + x[0]); });
(function () {
  var F = {}; ['read', 'last', 'close'].forEach(function (k) { F[k] = (k === 'read' ? s1 : night(true, 'goose', k)).g.msgsFor(C).map(function (m) { return m.text; }).join('\n'); });
  ok(/Kettle still not clean/.test(F.read) && !/Kettle still not clean/.test(F.last) && /Not finished\. See next volume/.test(F.last) && /So it stays shut/.test(F.close), 'each of the three says only what was asked for');
})();

// ------------------------------------------------------------------ 7. the same night, however it arrives
(function () {
  var all = s1.all(), g2 = new E.Game(STORY); g2.add(all.slice().reverse());
  ok(JSON.stringify(g2.state) === JSON.stringify(s1.g.state), 'all of it at once, backward: the same night');
  var g3 = new E.Game(STORY); g3.add([].concat(s1.lanes.C)); g3.add([].concat(s1.lanes.A)); g3.add([].concat(s1.lanes.B));
  ok(JSON.stringify(g3.state) === JSON.stringify(s1.g.state), 'one player after another: the same night');
  ok(JSON.stringify(g3.msgsFor(B)) === JSON.stringify(s1.g.msgsFor(B)), 'and the same words');
})();
var dumpAt = process.argv.indexOf('--dump'); if (dumpAt >= 0) K.dump(s1, process.argv[dumpAt + 1]);

// ------------------------------------------------------------------ 8. one person, all three parts
(function () {
  var s = new K.Session(STORY, t); s.ev(A, { type: 'join', name: 'Ann' }); s.ev(B, { type: 'join', name: 'The keeper', co: A }); s.ev(C, { type: 'join', name: 'The operator', co: A });
  s.solve(A, 'knock_a'); s.solve(B, 'knock_b'); s.solve(C, 'knock_c'); ok(s.flag('heard'), 'one person can ring all three'); s.solve(A, 'counts'); chIs(s, 1);
  var w = night(true, 'pepper', 'read', 4), n = w.all().filter(function (e) { return e.type !== 'accuse'; }).map(function (e) { var o = Object.assign({}, e); if (o.type === 'join' && o.by !== A) o.co = A; return o; });
  var g = new E.Game(STORY, { debug: true }); g.add(n); var at = Math.max.apply(null, n.map(function (e) { return e.t; })), k = n.filter(function (e) { return e.by === A; }).length + 20;
  ok(g.state.ch === 3, 'up to the question');
  g.add([{ by: A, n: k, t: at + 10, type: 'accuse', who: 'r_us', how: 'midnight', why: 'call' }]); ok(g.state.ch === 4, 'one voice is enough');
  g.add([{ by: A, n: k + 1, t: at + 20, type: 'choose', choice: 'close' }]); ok(g.state.flags.know, 'and one wish');
})();

// ------------------------------------------------------------------ 9. art
(function () {
  if (!fs.existsSync(path.join(__dirname, 'keepers-art-knell.js'))) { ok(false, 'the art file is there'); return; }
  require('./keepers-art-knell.js'); var Art = require('./keepers-art.js');
  ok(Art.sets().indexOf('knell') >= 0, 'the art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id, seen = {}; ok(Art.hasPortrait(key, 'knell'), 'portrait for ' + id + ' (' + key + ')');
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) { var svg = Art.portrait(key, { set: 'knell', mood: m }); ok(svg.indexOf('kp-art-fallback') < 0 && !/NaN|undefined/.test(svg), id + '/' + m + ' renders'); seen[svg] = 1; });
    if (!/^r_(thirteen|bell|us)$/.test(id)) ok(Object.keys(seen).length === 4, id + ': four moods');
  });
  items.forEach(function (id) { var key = STORY.items[id].art || 'box'; ok(Art.hasItem(key, 'knell') && Art.item(key, { set: 'knell' }).indexOf('kp-art-fallback') < 0, 'item art for ' + id + ' (' + key + ')'); });
  clues.forEach(function (c) { var ic = STORY.clues[c].icon; if (ic) ok(Art.hasItem(ic, 'knell'), 'clue icon ' + c + ' (' + ic + ')'); });
  Art.setKeys('knell').items.forEach(function (k) {
    var svg = Art.item(k, { set: 'knell' }), hex = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { hex[h.toLowerCase()] = 1; });
    ok(Object.keys(hex).length <= 1 && !/NaN|undefined/.test(svg), 'item ' + k + ': one accent at most'); ok(Art.items.indexOf(k) < 0, 'item art ' + k + ' doesn’t shadow a shared picture');
  });
  Art.setKeys('knell').portraits.forEach(function (k) { ok(Art.portraits.indexOf(k) < 0, 'portrait ' + k + ' doesn’t shadow a shared one'); });
  ok(Art.hasPortrait(STORY.ui.endPortrait, 'knell'), 'the end portrait exists');
})();

t.done('knell story');
