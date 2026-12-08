/* node quiznight.test.js — the Quiz Night rulebook and its parts:
 * fuzzy matching, numbers, speed and streak bonuses, scoring for every question type, buzz
 * lockouts and their order, the question-and-round state machine (start, lock, reveal, next,
 * skip, end, pause), no answer in the public state before its reveal, Markdown and JSON
 * round trips, the QR encoder (known vectors, format and version bits, a decoder written
 * here, and the repo's other QR encoder as a cross-check), the synced library merge, the
 * starter packs, the results table, and a whole game with one host and five players over
 * PartyNet's same-device transport (BroadcastChannel + a localStorage stand-in), with a
 * reload mid-question and a kick. */
'use strict';
var mem = {};
function lsShim(m) {
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    key: function (i) { return Object.keys(m)[i] || null; },
    get length() { return Object.keys(m).length; }
  };
}
globalThis.localStorage = lsShim(mem);
var M = require('./quiznight.js');
var QR = M.QR;
var PACKS = require('./quiznight-packs.js');
var N = require('../partynet/partynet.js');

var checks = 0;
function ok(c, msg) { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } }
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = canon(v[k]); }); return o; }
  return v;
}
function eq(a, b, msg) { var x = JSON.stringify(canon(a)), y = JSON.stringify(canon(b)); ok(x === y, msg + ' — got ' + x + ', want ' + y); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, ms, what) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function poll() {
      var v; try { v = fn(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 6000)) return rej(new Error('timeout: ' + what));
      setTimeout(poll, 15);
    })();
  });
}

// ====================================================================== fuzzy matching
eq(M.norm('The Pacific Ocean!'), 'pacific ocean', 'norm drops the article and punctuation');
eq(M.norm('Café & Bar'), 'cafe and bar', 'norm: accents and ampersand');
eq(M.norm('Five'), '5', 'norm: number words');
eq(M.norm('a'), 'a', 'norm keeps a lone article');
eq(M.norm('  Rock’n’Roll  '), 'rocknroll', 'norm drops apostrophes');
eq(M.norm('3.14'), '3.14', 'norm keeps decimals');
eq(M.lev('kitten', 'sitting'), 3, 'lev kitten/sitting');
eq(M.lev('ab', 'ba'), 1, 'lev: a swap counts once');
eq(M.lev('abc', 'abc'), 0, 'lev equal');
ok(M.lev('abcdefgh', 'zyxwvuts', 2) > 2, 'lev stops past max');
function mt(v, a) { return M.matchType(v, a).m; }
eq(mt('paris', ['Paris']), 'exact', 'case-insensitive');
eq(mt('Pariss', ['Paris']), 'exact', 'one typo in a 5-letter word');
eq(mt('Prais', ['Paris']), 'exact', 'a swapped pair');
eq(mt('Canbera', ['Canberra']), 'exact', 'a missing letter');
eq(mt('Tokio', ['Tokyo']), 'exact', 'Tokio');
eq(mt('Kyoto', ['Tokyo']), 'no', 'another city is not a typo');
eq(mt('Zanzi', ['Zanzibarium']), 'close', 'the start of a long word is close');
eq(mt('Tok', ['Tokyo']), 'no', 'too short a start is not');
eq(mt('Austria', ['Australia']), 'close', 'a different country is only close (the host decides)');
eq(mt('Leonardo', ['Leonardo da Vinci']), 'close', 'part of the answer is close');
eq(mt('pacific ocean', ['Pacific']), 'close', 'more words around the answer is close');
eq(mt('the Pacific', ['Pacific', 'Pacific Ocean']), 'exact', 'an article and alternatives');
eq(mt('carbondioxide', ['Carbon dioxide', 'CO2']), 'exact', 'spaces ignored');
eq(mt('co2', ['Carbon dioxide', 'CO2']), 'exact', 'an alternative spelling');
eq(mt('homophone', ['Homophones']), 'exact', 'plural or singular');
eq(mt('1968', ['1969']), 'no', 'numbers must be equal');
eq(mt('five', ['5']), 'exact', 'a number word');
eq(mt('5 sides', ['5']), 'exact', 'a number with a word');
eq(mt('15', ['5']), 'no', 'another number');
eq(mt('x', ['X']), 'exact', 'one letter');
eq(mt('y', ['X']), 'no', 'one wrong letter');
eq(mt('', ['X']), 'no', 'empty');
eq(mt('Sidney', ['Canberra']), 'no', 'unrelated');
eq(mt('Mississipi', ['Mississippi']), 'exact', 'long word, a typo');
eq(mt('Misisipi', ['Mississippi']), 'close', 'long word, three typos → close');

// ====================================================================== numbers
eq(M.parseNum('8,849'), 8849, 'thousands comma');
eq(M.parseNum('3,14'), 3.14, 'decimal comma');
eq(M.parseNum('1 000'), 1000, 'thin space');
eq(M.parseNum('−5'), -5, 'true minus');
eq(M.parseNum('1e3'), 1000, 'exponent');
eq(M.parseNum('12.'), 12, 'trailing point');
ok(isNaN(M.parseNum('abc')) && isNaN(M.parseNum('')) && isNaN(M.parseNum('1,2,3')) && isNaN(M.parseNum(null)), 'junk is NaN');
eq(M.fmtNum(8849), '8,849', 'fmtNum');
eq(M.fmtNum(-1234.5), '−1,234.5', 'fmtNum negative');

// ====================================================================== bonuses
eq(M.speedBonus(0, 20, 100), 50, 'instant answer: half the points');
eq(M.speedBonus(1000, 20, 100), 50, 'within the grace: full bonus');
eq(M.speedBonus(10500, 20, 100), 25, 'halfway through the window: half the bonus');
eq(M.speedBonus(20000, 20, 100), 0, 'at the deadline: nothing');
eq(M.speedBonus(20700, 20, 100), 0, 'late grace: nothing');
eq([1, 2, 3, 6, 7, 20].map(function (s) { return M.streakBonus(100, s); }), [0, 10, 20, 50, 50, 50], 'streak bonus steps, capped');
eq(M.numTol({ a: 100, tol: 0 }), 20, 'default tolerance ±20 %');
eq(M.numTol({ a: 0, tol: 0 }), 1, 'tolerance when the answer is 0');
eq(M.numTol({ a: 1969, tol: 15 }), 15, 'own tolerance');
eq([0, 10, 20, 30].map(function (e) { return M.numPartial(100, e, 20); }), [75, 40, 0, 0], 'partial points fall linearly to 0');

// ====================================================================== a test quiz
function testQuiz() {
  return {
    title: 'Test quiz', rounds: [
      { title: 'Warm-up', qs: [
        { id: 'q-mc', t: 'mc', q: 'Pick the second', o: ['Alpha', 'Bravo', 'Charlie', 'Delta'], a: 1, time: 20, pts: 100 },
        { id: 'q-tf', t: 'tf', q: 'Fire is hot', a: true, time: 15, pts: 100 },
        { id: 'q-type', t: 'type', q: 'Name the made-up land', a: ['Zanzibarium'], time: 30, pts: 200 },
        { id: 'q-num', t: 'num', q: 'Guess the number', a: 1000, tol: 100, u: 'beans', time: 25, pts: 100 },
        { id: 'q-buzz', t: 'buzz', q: 'Buzz for the secret word', a: 'Quokkatron', time: 30, pts: 100 }
      ] },
      { title: 'Finale', qs: [
        { id: 'q-mc2', t: 'mc', q: 'Pick the first', o: ['Echo', 'Foxtrot'], a: 0, time: 10, pts: 50 },
        { id: 'q-bad', t: 'mc', q: '', o: ['', ''], a: 0 }
      ] }
    ]
  };
}

// ====================================================================== quizzes
var cq = M.cleanQuiz(testQuiz());
eq(M.count(cq), 7, 'count');
eq(M.problems(cq).map(function (p) { return p.id + ':' + p.why; }), ['q-bad:No question text'], 'problems found');
var fp = M.forPlay(testQuiz());
eq(fp.rounds.map(function (r) { return r.qs.length; }), [5, 1], 'forPlay keeps only playable questions');
eq(M.typesOf(cq), ['mc', 'tf', 'type', 'num', 'buzz'], 'typesOf');
var cl = M.cleanQ({ t: 'mc', q: 'x', o: ['a', 'b', 'c', 'd', 'e'], a: 9, time: 1000, pts: -5 });
ok(cl.o.length === 4 && cl.a === 3 && cl.time === 300 && cl.pts === 0, 'cleanQ clamps');
ok(M.cleanQ({ t: 'nope' }).t === 'mc', 'unknown type → multiple choice');
ok(M.cleanQ({ t: 'num', a: '8,849', tol: '-3' }).a === 8849 && M.cleanQ({ t: 'num', a: 1, tol: -3 }).tol === 0, 'cleanQ numbers');
ok(M.cleanQ({ t: 'type', a: ['Paris', 'paris', ' ', 'Lutetia'] }).a.join() === 'Paris,Lutetia', 'typed answers de-duplicated');
ok(!M.cleanQ({ img: 'javascript:alert(1)' }).img && M.cleanQ({ img: 'idb:abcd1234' }).img === 'idb:abcd1234', 'image refs validated');
ok(M.cleanQ({ img: 'data:image/png;base64,AAAA', th: 'data:image/jpeg;base64,BBBB' }).th === 'data:image/jpeg;base64,BBBB', 'thumbnail kept with an image');
ok(M.problem(M.cleanQ({ t: 'mc', q: 'x', o: ['a', 'b', ''], a: 0 })) === 'An option is empty', 'empty option is a problem');
ok(M.problem(M.cleanQ({ t: 'type', q: 'x', a: [] })) === 'Add an accepted answer', 'typed without answers is a problem');

// ====================================================================== a whole game on the model
function seated(opt) {
  var G = M.create(testQuiz(), opt);
  M.seat(G, [{ id: 'p1', name: 'Ada', color: 0 }, { id: 'p2', name: 'Bea', color: 1 }, { id: 'p3', name: 'Cy', color: 2 }, { id: 'p4', name: 'Dee', color: 3 }]);
  return G;
}
var T = 1000000;
var G = seated({ speed: true, streak: true, neg: true, board: 'each', auto: false });
eq(M.active(G), ['p1', 'p2', 'p3', 'p4'], 'four seated in join order');
ok(new Set(M.active(G).map(function (p) { return G.pl[p].av; })).size === 4, 'avatars differ');
eq(M.answer(G, 'p1', { k: 1, v: 1 }, T), 'not open', 'no answers in the lobby');
eq(M.next(G, T), true, 'next from the lobby starts');
eq(G.phase, 'round', 'round card first');
eq(M.answer(G, 'p1', { k: 1, v: 1 }, T), 'not open', 'no answers on the round card');
eq(M.next(G, T), true, 'open the first question');
eq([G.phase, G.cur, G.res[0].k, G.res[0].dl], ['q', 0, 1, T + 20000], 'question 1 open, 20 s');
// mc: p1 right fast, p2 wrong, p3 right slower, p4 nothing
eq(M.answer(G, 'p1', { k: 1, v: 1 }, T + 500), true, 'p1 answers');
eq(M.answer(G, 'p1', { k: 1, v: 2 }, T + 600), 'already', 'one answer each');
eq(M.answer(G, 'p2', { k: 0, v: 1 }, T + 600), 'stale', 'answer to an old question');
eq(M.answer(G, 'p2', { k: 1, v: 7 }, T + 600), 'invalid', 'option out of range');
eq(M.answer(G, 'p2', { k: 1, v: '1' }, T + 600), 'invalid', 'option must be a number');
eq(M.answer(G, 'zz', { k: 1, v: 1 }, T + 600), 'not playing', 'unknown player');
eq(M.answer(G, 'p2', { k: 1, v: 0 }, T + 700), true, 'p2 answers');
eq(M.answer(G, 'p3', { k: 1, v: 1 }, T + 5000), true, 'p3 answers');
eq(M.tick(G, T + 20000), false, 'the deadline itself: still open');
eq(M.answer(G, 'p4', { k: 1, v: 3 }, T + 20900), 'late', 'after the late grace: refused');
eq(M.tick(G, T + 20801), true, 'tick locks after the grace');
eq(G.phase, 'lock', 'locked');
eq(M.answer(G, 'p4', { k: 1, v: 3 }, T + 20900), 'closed', 'closed after lock');
eq(M.next(G, T + 21000), true, 'reveal');
var j = M.judgeQ(M.qAt(G, 0), G.res[0], G.opt);
eq([j.p1.ok, j.p1.b, j.p1.s, j.p2.ok, j.p2.b, j.p3.s], [true, 100, 50, false, 0, 39], 'mc verdicts and speed');
var S = M.score(G);
eq(S.tot, { p1: 150, p2: 0, p3: 139, p4: 0 }, 'scores after question 1');
eq(M.ranks(G, S.tot).rk, { p1: 1, p2: 3, p3: 2, p4: 3 }, 'competition ranks with a tie');
eq(G.phase, 'reveal', 'reveal phase');
eq(M.next(G, T + 22000), true, 'scoreboard');
eq(G.phase, 'board', 'board after each question');
eq(M.next(G, T + 23000), true, 'next question');
eq([G.phase, G.cur], ['q', 1], 'question 2 (same round: no round card)');
// tf, with pause and resume: the deadline moves
var dl0 = G.res[1].dl;
eq(M.pause(G, T + 24000), true, 'pause');
eq(M.answer(G, 'p1', { k: 2, v: true }, T + 25000), 'paused', 'no answers while paused');
eq(M.tick(G, T + 999999), false, 'a paused clock never runs out');
eq(M.resume(G, T + 34000), true, 'resume');
eq(G.res[1].dl, dl0 + 10000, 'the deadline moved by the pause');
eq(M.answer(G, 'p1', { k: 2, v: true }, T + 34500), true, 'tf p1 right');
eq(M.answer(G, 'p2', { k: 2, v: 'yes' }, T + 34500), 'invalid', 'tf takes a boolean');
eq(M.answer(G, 'p2', { k: 2, v: true }, T + 35000), true, 'tf p2 right');
eq(M.answer(G, 'p3', { k: 2, v: false }, T + 35000), true, 'tf p3 wrong');
eq(G.res[1].ans.p1.ms, 1500, 'time measured without the pause (1 s before it, 0.5 s after)');
eq(M.act(G, 'reveal', null, T + 36000), true, 'reveal straight from the question');
S = M.score(G);
var r2 = S.per[1];
eq([r2.p1.st, r2.p1.sb, r2.p2.st, r2.p2.sb, r2.p3.st], [2, 10, 1, 0, 0], 'streaks after question 2');
M.next(G, T + 37000); M.next(G, T + 37000);
eq([G.phase, G.cur], ['q', 2], 'question 3: typed');
eq(M.answer(G, 'p1', { k: 3, v: 'zanzibarium' }, T + 38000), true, 'typed exact');
eq(M.answer(G, 'p2', { k: 3, v: 'Zanzibarim' }, T + 38000), true, 'typed with a typo');
eq(M.answer(G, 'p3', { k: 3, v: 'Zanzi' }, T + 38000), true, 'typed close');
eq(M.answer(G, 'p4', { k: 3, v: '   ' }, T + 38000), 'invalid', 'typed empty');
eq(M.answer(G, 'p4', { k: 3, v: 'Narnia' }, T + 38000), true, 'typed wrong');
M.next(G, T + 39000); M.next(G, T + 39000);
var groups = M.typedGroups(G, 2);
eq(groups.map(function (g) { return g.l + ':' + g.m + ':' + (g.ok ? 1 : 0); }), ['Zanzibarim:exact:1', 'zanzibarium:exact:1', 'Zanzi:close:0', 'Narnia:no:0'], 'typed groups for the host');
var before = M.score(G).tot.p3;
eq(M.accept(G, 'zanzi', true), true, 'the host accepts a close answer');
var after = M.score(G).tot.p3;
ok(after - before >= 200, 'accepting adds the points (' + before + ' → ' + after + ')');
eq(M.accept(G, 'zanzi', false), true, 'and can take it back');
eq(M.score(G).tot.p3, before, 'points back to before');
M.accept(G, 'zanzi', true);
M.next(G, T + 40000); M.next(G, T + 40000);
eq([G.phase, G.cur], ['q', 3], 'question 4: number');
eq(M.answer(G, 'p1', { k: 4, v: '1,050' }, T + 41000), true, 'number with a comma');
eq(M.answer(G, 'p2', { k: 4, v: 950 }, T + 41000), true, 'number tie');
eq(M.answer(G, 'p3', { k: 4, v: 1080 }, T + 41000), true, 'number further');
eq(M.answer(G, 'p4', { k: 4, v: 'lots' }, T + 41000), 'invalid', 'not a number');
eq(M.answer(G, 'p4', { k: 4, v: 5000 }, T + 41000), true, 'number far off');
M.next(G, T + 42000); M.next(G, T + 42000);
j = M.judgeQ(M.qAt(G, 3), G.res[3], G.opt);
eq([j.p1.ok, j.p1.b, j.p2.ok, j.p2.b, j.p3.ok, j.p3.b, j.p4.ok, j.p4.b], [true, 100, true, 100, false, 15, false, 0], 'closest wins (a tie both win), partial points, far off nothing');
ok(j.p1.s === 0, 'no speed bonus on numbers');
M.next(G, T + 43000);
eq(G.phase, 'board', 'board after the number');
eq(M.next(G, T + 43000), true, 'open the buzz question (same round: no card)');
eq([G.phase, G.cur], ['q', 4], 'question 5: buzz');
eq(M.answer(G, 'p1', { k: 5, v: 1 }, T + 44000), 'buzz', 'no answers on a buzz question');
eq(M.judge(G, false, T + 44000), 'nobody is answering', 'nothing to judge yet');
eq(M.buzz(G, 'p2', { k: 5 }, T + 45000), true, 'p2 buzzes first');
eq(M.buzz(G, 'p1', { k: 5 }, T + 45100), true, 'p1 second');
eq(M.buzz(G, 'p2', { k: 5 }, T + 45200), 'already', 'one buzz each');
eq(M.buzz(G, 'p3', { k: 5 }, T + 45300), true, 'p3 third');
eq(G.res[4].bz.up, 'p2', 'the first buzzer answers');
eq(M.tick(G, T + 999999), false, 'the clock holds while someone answers');
eq(M.judge(G, false, T + 50000), true, 'p2 wrong');
eq(G.res[4].bz.up, 'p1', 'next in the queue');
eq(M.buzz(G, 'p2', { k: 5 }, T + 50100), 'locked out', 'a wrong buzzer is locked out');
eq(M.judge(G, false, T + 52000), true, 'p1 wrong');
eq(G.res[4].bz.up, 'p3', 'then p3');
eq(M.judge(G, true, T + 53000), true, 'p3 right');
eq(G.phase, 'reveal', 'a right answer reveals');
eq(G.res[4].dl, T + 44000 - 1000 + 30000 + (53000 - 45000), 'the deadline moved by the hold');
j = M.judgeQ(M.qAt(G, 4), G.res[4], G.opt);
eq([j.p3.ok, j.p3.b, j.p2.ok, j.p2.b, j.p1.b, !!j.p4], [true, 100, false, -50, -50, false], 'buzz verdicts with the wrong-buzz cost');
var row4 = M.score(G).per[4];
eq(row4.p4, null, 'a buzz you sat out leaves your streak alone');
M.next(G, T + 54000);
eq(G.phase, 'board', 'board');
M.next(G, T + 55000);
eq([G.phase, G.ri], ['round', 1], 'the next round gets its card');
M.next(G, T + 55000);
eq([G.phase, G.cur, G.res[5].dl], ['q', 5, T + 65000], 'last question');
eq(M.skip(G, T + 56000), true, 'skip');
eq(G.phase, 'final', 'skipping the last question ends the game');
eq(G.res[5].sk, 1, 'marked skipped');
var fin = M.view(G).fin;
eq(fin.played, 5, 'five played');
eq(fin.skipped, 1, 'one skipped');
eq(fin.players.map(function (x) { return x.p + ':' + x.s + ':' + x.r; }), (function () {
  var s = M.score(G).tot, rk = M.ranks(G, s);
  return rk.order.map(function (p) { return p + ':' + s[p] + ':' + rk.rk[p]; });
})(), 'final standings from the score');
// p1: q1 100 + 50 speed = 150; q2 100 + 48 speed (1.5 s of 15) + 10 streak = 158;
// q3 200 + 100 speed (1 s) + 40 streak = 340; q4 100 + 30 streak (no speed on numbers) = 130; q5 wrong buzz −50 → 728
eq(M.score(G).tot.p1, 150 + 158 + 340 + 130 - 50, 'p1’s total by hand');
eq(fin.hard && fin.hard.i, 4, 'hardest question: the buzz (1 of 3)');
ok(fin.fast && fin.fast.p === 'p1' && fin.fast.ms === 500, 'fastest right answer');
var md = M.resultsMarkdown(fin, M.view(G).pl, 'Test | quiz', 'Dec 8, 2026');
ok(/^### Quiz Night — Test \\\| quiz · Dec 8, 2026\n\n\| # \| Player \| Score \| Correct \| Best streak \|\n\|---:\|---\|---:\|---:\|---:\|\n\| 1 \| /.test(md), 'results table: ' + md.split('\n').slice(0, 5).join(' / '));
ok(md.indexOf('Fastest right answer: Ada, 0.5 s') > 0, 'results notes');
eq(M.again(G), true, 'play again');
eq([G.phase, G.cur, Object.keys(G.res).length, G.game], ['lobby', -1, 0, 2], 'back in the lobby, scores reset');
eq(M.score(G).tot, { p1: 0, p2: 0, p3: 0, p4: 0 }, 'zero scores');

// ---- the state machine's refusals and odd paths
var H = seated({});
eq(M.lock(H, T), 'not open', 'lock in the lobby');
eq(M.reveal(H, T), 'not locked', 'reveal in the lobby');
eq(M.skip(H, T), 'nothing to skip', 'skip in the lobby');
eq(M.finish(H, T), 'not playing', 'end in the lobby');
eq(M.start(M.create(testQuiz(), {}), T), 'no players', 'start needs a player');
eq(M.start(M.create({ title: 'x', rounds: [{ qs: [] }] }, {}), T), 'no questions', 'start needs a question');
M.start(H, T);
eq(M.start(H, T), 'not in the lobby', 'start twice');
eq(M.next(H, T), true, 'open');
eq(M.pause(H, T), true, 'pause');
eq(M.pause(H, T), 'already paused', 'pause twice');
eq(M.lock(H, T + 5000), true, 'lock while paused');
ok(!H.res[0].pz && !H.res[0].ps, 'locking clears the pause');
eq(M.resume(H, T), 'not open', 'resume after lock');
eq(M.finish(H, T + 6000), true, 'end mid-question');
eq([H.phase, H.res[0].sk], ['final', 1], 'the open question counts as skipped');
eq(M.next(H, T), 'game over', 'nothing after the end');
// board after each round only
var B = seated({ board: 'round' });
M.start(B, T); M.next(B, T); M.next(B, T); M.next(B, T);
eq(B.phase, 'reveal', 'reveal');
M.next(B, T);
eq([B.phase, B.cur], ['q', 1], 'no board mid-round');
for (var bi = 0; bi < 4; bi++) { M.skip(B, T); if (B.phase === 'round') break; }
// auto-lock when everyone present has answered
var A = seated({ auto: true });
M.start(A, T); M.next(A, T);
var present = ['p1', 'p2'];
eq(M.handle(A, { type: 'answer', data: { k: 1, v: 0 } }, { id: 'p1', name: 'Ada' }, present, T + 100), true, 'p1 via handle');
eq(A.phase, 'q', 'still open');
eq(M.handle(A, { type: 'answer', data: { k: 1, v: 0 } }, { id: 'p2', name: 'Bea' }, present, T + 200), true, 'p2 via handle');
eq(A.phase, 'lock', 'everyone present answered: locked');
eq(M.handle(A, { type: 'nope' }, { id: 'p1' }, present, T), 'unknown', 'unknown intent');
eq(M.handle(A, { type: 'answer', data: {} }, { id: 'H', host: true }, present, T), 'unknown', 'the host sends no intents');
Object.keys(A.pl).forEach(function (p, i) { if (p !== 'p1') { A.pl[p].c = 6 + i; A.pl[p].av = 9 + i; } });
eq(M.handle(A, { type: 'profile', data: { c: 5, av: 3, n: 'Ada L.' } }, { id: 'p1' }, present, T), true, 'profile');
eq([A.pl.p1.c, A.pl.p1.av, A.pl.p1.n], [5, 3, 'Ada L.'], 'profile applied');
eq(M.handle(A, { type: 'profile', data: { c: 99, av: -4 } }, { id: 'p1' }, present, T), true, 'profile clamps');
eq([A.pl.p1.c, A.pl.p1.av], [11, 0], 'clamped');
eq(M.handle(A, { type: 'profile', data: { c: A.pl.p2.c, av: A.pl.p2.av } }, { id: 'p1' }, present, T), true, 'a taken look is refused quietly');
eq([A.pl.p1.c, A.pl.p1.av], [11, 0], 'kept their own look');
eq(M.handle(A, { type: 'profile', data: { c: A.pl.p2.c, av: 2 } }, { id: 'p1' }, present, T), true, 'half taken');
eq([A.pl.p1.c, A.pl.p1.av], [11, 2], 'the free avatar is taken, the color kept');
eq(M.handle(A, { type: 'profile', data: {} }, { id: 'p9', name: 'New' }, present, T), true, 'an unseated player is seated on their first intent');
ok(A.pl.p9 && A.pl.p9.n === 'New' && A.pl.p9.k0 === A.k, 'seated mid-question');
eq(M.kick(A, 'p2'), true, 'kick');
eq(M.kick(A, 'p2'), 'not playing', 'kick twice');
ok(M.active(A).indexOf('p2') < 0 && !M.view(A).pl.p2, 'a kicked player leaves the board');
eq(M.answer(A, 'p2', { k: 1, v: 0 }, T), 'closed', 'and can’t answer');
M.seat(A, [{ id: 'p2', name: 'Bea again' }]);
// rank moves on the board: none after the first scored question (everyone was on zero)
var RK = seated({ auto: false, board: 'each', speed: false, streak: false });
M.start(RK, T); M.next(RK, T);
M.answer(RK, 'p2', { k: RK.res[0].k, v: 1 }, T + 10);
M.lock(RK, T + 20); M.reveal(RK, T + 30);
ok(!M.view(RK).pr, 'no moves after the first question');
M.next(RK, T + 40); M.next(RK, T + 50);
M.answer(RK, 'p3', { k: RK.res[1].k, v: true }, T + 60);
M.lock(RK, T + 70); M.reveal(RK, T + 80);
var rv = M.view(RK);
eq([rv.pr.p2, rv.pr.p1, rv.pr.p3], [1, 2, 2], 'ranks before question 2 (ties share a rank)');
eq([rv.rk.p2, rv.rk.p3, rv.rk.p1], [1, 1, 3], 'ranks after it');
ok(!A.pl.p2 || A.out.p2, 'a kicked player is not reseated');

// ====================================================================== no answer leaks before the reveal
(function () {
  var L = seated({ speed: true });
  var secrets = ['Zanzibarium', 'Quokkatron', 'Narnia-xyz', 'Zanzib-typo', '1234.567'];
  var t = T, seen = [];
  function v() { var s = JSON.stringify(M.view(L)); seen.push({ ph: L.phase, s: s, q: L.cur }); return s; }
  v(); M.start(L, t); v();
  for (var q = 0; q < L.flat.length; q++) {
    while (L.phase !== 'q' && L.phase !== 'final') { M.next(L, t += 10); v(); }
    if (L.phase === 'final') break;
    var s = v();
    var Q = M.qAt(L, L.cur), pv = JSON.parse(s);
    ok(pv.q && pv.q.a === undefined && pv.q.tol === undefined && pv.q.note === undefined && !pv.rev, 'no answer fields in the question (' + Q.t + ')');
    if (Q.t === 'type') { M.answer(L, 'p1', { k: L.res[L.cur].k, v: 'Narnia-xyz' }, t); M.answer(L, 'p2', { k: L.res[L.cur].k, v: 'Zanzib-typo' }, t); }
    else if (Q.t === 'num') M.answer(L, 'p1', { k: L.res[L.cur].k, v: 1234.567 }, t);
    else if (Q.t === 'buzz') { M.buzz(L, 'p1', { k: L.res[L.cur].k }, t); M.buzz(L, 'p2', { k: L.res[L.cur].k }, t); }
    else if (Q.t === 'mc') M.answer(L, 'p1', { k: L.res[L.cur].k, v: 3 }, t);
    else M.answer(L, 'p1', { k: L.res[L.cur].k, v: false }, t);
    s = v();
    pv = JSON.parse(s);
    ok(Object.keys(pv.st || {}).every(function (k) { return pv.st[k] === 1; }), 'status is only “answered”');
    if (Q.t === 'buzz') { M.judge(L, false, t); v(); M.judge(L, true, t); }
    else { M.lock(L, t); v(); M.reveal(L, t); }
    s = v();
    pv = JSON.parse(s);
    ok(pv.rev && pv.rev.a !== undefined && pv.rev.a !== null, 'the reveal carries the answer');
    M.next(L, t += 10); v();
  }
  seen.forEach(function (x) {
    if (x.ph === 'reveal' || x.ph === 'board' || x.ph === 'final') return;
    secrets.forEach(function (sec) { ok(x.s.indexOf(sec) < 0, 'no “' + sec + '” in the public state during ' + x.ph + ' of question ' + x.q); });
    var pv = JSON.parse(x.s);
    ok(!pv.rev && (!pv.q || pv.q.a === undefined), 'no reveal during ' + x.ph);
  });
  ok(seen.some(function (x) { return x.ph === 'reveal' && x.s.indexOf('Zanzibarium') >= 0; }), 'the typed answer does show at its reveal');
})();

// ====================================================================== Markdown and JSON
var mdQuiz = {
  title: 'Round trip', rounds: [
    { title: 'First', qs: [
      { t: 'mc', q: 'Which is blue?', o: ['Sky', 'Grass', 'Sun'], a: 0 },
      { t: 'tf', q: 'Snow is cold', a: true, time: 10 },
      { t: 'tf', q: 'Fire is cold', a: false },
      { t: 'type', q: 'Capital of France?', a: ['Paris', 'Paname'], pts: 200, note: 'Also the City of Light.' }
    ] },
    { title: 'Second · with “quotes”', qs: [
      { t: 'num', q: 'How tall is it?', a: 8849, tol: 300, u: 'm', time: 40, pts: 300 },
      { t: 'num', q: 'Pi?', a: 3.14 },
      { t: 'buzz', q: 'Say the word', a: 'Abracadabra' }
    ] }
  ]
};
function strip(z) { z = M.cleanQuiz(z); return { title: z.title, rounds: z.rounds.map(function (r) { return { title: r.title, qs: r.qs.map(function (q) { var c = M.copy(q); delete c.id; return c; }) }; }) }; }
var mdText = M.toMarkdown(mdQuiz);
ok(/^# Round trip\n\n## First\n\n\? Which is blue\?\n- \[x\] Sky\n- Grass\n- Sun\n/.test(mdText), 'Markdown shape: ' + mdText.slice(0, 80));
ok(mdText.indexOf('? Snow is cold {10s}') >= 0 && mdText.indexOf('{40s 300pts}') >= 0 && mdText.indexOf('~ 8849 ± 300 m') >= 0 && mdText.indexOf('! Abracadabra') >= 0, 'attributes, numbers, buzz');
var back = M.fromMarkdown(mdText);
eq(back.errors, [], 'no errors on our own Markdown');
eq(strip(back.quiz), strip(mdQuiz), 'Markdown round trip');
eq(M.toMarkdown(back.quiz), mdText, 'and back to the same text');
var loose = M.fromMarkdown([
  'Some intro line', '# Pub quiz', '? A question that goes on', 'onto a second line', '* [X] Yes', '* No', '',
  '? Free text', '= Answer one', '= answer two', '', '? Count {15 sec, 50 points}', '~ 1,250 +/- 50 widgets',
  '? Broken', '- one', '- two', '? Too many', '- [x] a', '- b', '- c', '- d', '- e', '? Two right', '- [x] a', '- [x] b',
  '? Nothing here', '## Later round', '? Tf', '- false', '- [x] true', 'stray text'
].join('\n'));
eq(loose.quiz.title, 'Pub quiz', 'title');
eq(loose.quiz.rounds.map(function (r) { return r.title + ':' + r.qs.length; }), ['Round 1:7', 'Later round:1'], 'a default round for questions before any ## (questions with problems are kept to fix)');
var lq = loose.quiz.rounds[0].qs;
eq([lq[0].q, lq[0].t, lq[0].a], ['A question that goes on onto a second line', 'mc', 0], 'a question over two lines, * bullets, [X]');
eq([lq[1].t, lq[1].a], ['type', ['Answer one', 'answer two']], 'typed answers');
eq([lq[2].t, lq[2].a, lq[2].tol, lq[2].u, lq[2].time, lq[2].pts], ['num', 1250, 50, 'widgets', 15, 50], 'number with +/- and attributes');
eq(loose.quiz.rounds[1].qs[0].t + ':' + loose.quiz.rounds[1].qs[0].a, 'tf:true', 'true or false in any order');
eq(loose.errors.map(function (e) { return e.line; }), [1, 14, 17, 23, 26, 31], 'errors with line numbers: ' + JSON.stringify(loose.errors));
ok(/more than one/i.test(loose.errors[3].msg) && /No answer/i.test(loose.errors[4].msg), 'error messages');
var js = M.toJSON(mdQuiz);
var jb = M.fromJSON(js);
eq(jb.errors, [], 'JSON reads back');
eq(strip(jb.quizzes[0]), strip(mdQuiz), 'JSON round trip');
var withImg = M.copy(mdQuiz);
withImg.rounds[0].qs[0].img = 'data:image/png;base64,' + 'A'.repeat(400);
withImg.rounds[0].qs[1].img = 'idb:pic12345';
withImg.rounds[0].qs[2].img = 'data:image/jpeg;base64,' + 'B'.repeat(60000);
var exp = M.toJSON(withImg, { 'idb:pic12345': 'data:image/jpeg;base64,' + 'C'.repeat(50000) });
var imp = M.fromJSON(exp).quizzes[0];
ok(imp.rounds[0].qs[0].img === withImg.rounds[0].qs[0].img, 'a small picture travels inline');
ok(!imp.rounds[0].qs[1].img && imp.rounds[0].qs[1].bigImg && imp.rounds[0].qs[1].bigImg.length > 50000, 'a device picture is embedded on export and comes back as a big picture');
ok(!imp.rounds[0].qs[2].img, 'an oversized inline picture isn’t kept inline');
var exp2 = M.toJSON(withImg, { 'idb:pic12345': 'data:image/jpeg;base64,' + 'C'.repeat(1500000) });
ok(M.fromJSON(exp2).quizzes[0].rounds[0].qs[1].bigImg.length > 1500000, 'a big device picture (1.5 MB) still comes back');
var exp3 = M.toJSON(withImg, { 'idb:pic12345': 'data:image/jpeg;base64,' + 'C'.repeat(3000000) });
ok(!M.fromJSON(exp3).quizzes[0].rounds[0].qs[1].bigImg && M.fromJSON(exp3).quizzes[0].rounds[0].qs[1].q, 'a huge one is dropped, the question kept');
eq(M.fromJSON('{nope').errors[0].msg, 'Not valid JSON', 'bad JSON');
eq(M.fromJSON('{"a":1}').errors[0].msg, 'No quiz found in this file', 'JSON without a quiz');
eq(M.fromJSON(JSON.stringify({ quizzes: [mdQuiz, mdQuiz] })).quizzes.length, 2, 'several quizzes in one file');

// ====================================================================== the library merge
(function () {
  var now = Date.now();
  var a = M.libEmpty(), b = M.libEmpty();
  var q1 = M.libPut(a, { id: 'quiz-one', title: 'One', rounds: [] }, now - 5000);
  M.libPut(b, M.copy(q1), now - 5000);
  b.qz['quiz-one'].title = 'One (edited)'; b.qz['quiz-one'].u = now - 1000;
  M.libPut(a, { id: 'quiz-two', title: 'Two', rounds: [] }, now - 4000);
  M.libPut(b, { id: 'quiz-three', title: 'Three', rounds: [] }, now - 3000);
  var m1 = M.libMerge(a, b, now), m2 = M.libMerge(b, a, now);
  eq(Object.keys(m1.qz).sort(), ['quiz-one', 'quiz-three', 'quiz-two'], 'merge keeps quizzes from both');
  eq(m1.qz['quiz-one'].title, 'One (edited)', 'the newer edit wins');
  eq(JSON.stringify(m1), JSON.stringify(m2), 'merge is commutative');
  eq(JSON.stringify(M.libMerge(m1, m1, now)), JSON.stringify(m1), 'merge is idempotent');
  var c = M.copy(m1);
  M.libDel(c, 'quiz-two', now);
  var m3 = M.libMerge(c, m1, now);
  ok(!m3.qz['quiz-two'] && m3.gone['quiz-two'] === now, 'a deletion wins over an older copy');
  var d = M.copy(m1);
  d.qz['quiz-two'].title = 'Two (edited later)'; d.qz['quiz-two'].u = now + 10;
  var m4 = M.libMerge(c, d, now + 20);
  ok(m4.qz['quiz-two'] && m4.qz['quiz-two'].title === 'Two (edited later)', 'an edit after the deletion brings it back');
  var old = M.libEmpty(); old.gone['quiz-old'] = now - M.GONE_KEEP - 1000;
  ok(!M.libMerge(old, M.libEmpty(), now).gone['quiz-old'], 'old tombstones are pruned');
  var tie1 = M.libEmpty(), tie2 = M.libEmpty();
  tie1.qz['quiz-tie'] = M.cleanQuiz({ id: 'quiz-tie', title: 'Alpha', u: 5 }); tie2.qz['quiz-tie'] = M.cleanQuiz({ id: 'quiz-tie', title: 'Beta', u: 5 });
  eq(M.libMerge(tie1, tie2, now).qz['quiz-tie'].title, M.libMerge(tie2, tie1, now).qz['quiz-tie'].title, 'ties resolve the same way on every device');
  ok(M.libNorm({ qz: { 'bad id!': {} }, gone: { x: 'y' } }).qz['bad id!'] === undefined, 'libNorm drops junk');
  eq(M.libList(m1).map(function (z) { return z.id; }), ['quiz-one', 'quiz-three', 'quiz-two'], 'list newest first');
  ok(M.libSize(m1) === JSON.stringify(m1).length, 'size');
  var reput = M.libPut(c, { id: 'quiz-two', title: 'Restored', rounds: [] }, now + 50);
  ok(!c.gone['quiz-two'] && reput.u === now + 50, 'putting a quiz back clears its tombstone here');
})();

// ====================================================================== starter packs
eq(PACKS.length, 5, 'five starter packs');
var allQ = {}, allText = {};
PACKS.forEach(function (p) {
  var z = M.cleanQuiz(p.quiz), n = M.count(z);
  ok(n >= 10 && n <= 15, p.id + ': 10–15 questions (' + n + ')');
  eq(M.problems(z), [], p.id + ': every question playable');
  eq(M.typesOf(z), ['mc', 'tf', 'type', 'num', 'buzz'], p.id + ': every type');
  ok(p.title && p.icon && p.blurb, p.id + ': title, icon, blurb');
  z.rounds.forEach(function (r) {
    r.qs.forEach(function (q, i) {
      var raw = p.quiz.rounds[0].qs[i];
      ok(!allQ[q.id], 'question ids unique: ' + q.id); allQ[q.id] = 1;
      ok(!allText[q.q], 'no repeated question: ' + q.q); allText[q.q] = 1;
      eq(q.id, raw.id, 'pack ids survive cleaning');
      if (q.t === 'mc') ok(q.o.length >= 3 && q.a === raw.a && new Set(q.o).size === q.o.length, q.id + ': options');
      if (q.t === 'num') ok(q.a === raw.a && q.tol > 0, q.id + ': number with a tolerance');
      if (q.t === 'type') ok(q.a.every(function (a) { return M.matchType(a, q.a).m === 'exact'; }), q.id + ': accepted answers match themselves');
    });
  });
});
var rq = M.randomQuiz(PACKS, ['science', 'words'], 10, (function () { var s = 7; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })());
eq(rq.rounds.map(function (r) { return r.title + ':' + r.qs.length; }), ['Science & nature:5', 'Words & language:5'], 'random quiz: a round per category, split evenly');
eq(M.problems(rq), [], 'random quiz is playable');
ok(new Set(rq.rounds[0].qs.map(function (q) { return q.q; })).size === 5, 'no repeats');
eq(M.count(M.randomQuiz(PACKS, [], 1000)), 70, 'asking for more than there is takes everything');
eq(M.randomQuiz(PACKS, ['nope'], 5), null, 'no such category');

// ====================================================================== QR
eq(QR.rs([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23], 'Reed–Solomon: the 1-M “HELLO WORLD” vector');
var FORMAT_M = [0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0];   // ISO 18004 table, level M, masks 0–7
eq([0, 1, 2, 3, 4, 5, 6, 7].map(QR.formatBits), FORMAT_M, 'format bits for level M');
var VERSION = { 7: 0x07C94, 8: 0x085BC, 9: 0x09A99, 10: 0x0A4D3, 11: 0x0BBF6, 12: 0x0C762, 13: 0x0D847, 14: 0x0E60D, 15: 0x0F928 };
Object.keys(VERSION).forEach(function (v) { eq(QR.versionBits(+v), VERSION[v], 'version bits ' + v); });
eq([1, 2, 7, 14, 15].map(QR.alignPos), [[], [6, 18], [6, 22, 38], [6, 26, 46, 66], [6, 26, 48, 70]], 'alignment positions');
eq([1, 9, 10, 15].map(QR.capacity), [14, 180, 213, 412], 'byte capacity at level M');
// A decoder written from the standard, independent of the encoder's code paths.
var GEXP = [], GLOG = [];
(function () { var x = 1; for (var i = 0; i < 255; i++) { GEXP[i] = x; GLOG[x] = i; x = (x << 1) ^ (x & 0x80 ? 0x11d : 0); x &= 0xff; if (!x) x = 0; } })();
function gmul(a, b) { return a && b ? GEXP[(GLOG[a] + GLOG[b]) % 255] : 0; }
var ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70] };
var BLOCKS = { 1: [[1, 16]], 2: [[1, 28]], 3: [[1, 44]], 4: [[2, 32]], 5: [[2, 43]], 6: [[4, 27]], 7: [[4, 31]], 8: [[2, 38], [2, 39]], 9: [[3, 36], [2, 37]], 10: [[4, 43], [1, 44]], 11: [[1, 50], [4, 51]], 12: [[6, 36], [2, 37]], 13: [[8, 37], [1, 38]], 14: [[4, 40], [5, 41]], 15: [[5, 41], [5, 42]] };
var ECB = { 1: 10, 2: 16, 3: 26, 4: 18, 5: 24, 6: 16, 7: 18, 8: 22, 9: 22, 10: 26, 11: 30, 12: 22, 13: 22, 14: 24, 15: 24 };
var MASKS = [function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; }, function (x) { return x % 3 === 0; },
  function (x, y) { return (x + y) % 3 === 0; }, function (x, y) { return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; },
  function (x, y) { return ((x * y) % 2) + ((x * y) % 3) === 0; }, function (x, y) { return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; },
  function (x, y) { return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; }];
function qrDecode(mods) {
  var n = mods.length, v = (n - 17) / 4, at = function (x, y) { return mods[y][x] ? 1 : 0; }, i;
  // finder centers are dark 3×3 inside a light ring
  ok(at(3, 3) && at(n - 4, 3) && at(3, n - 4) && !at(1, 1) && at(0, 0) && !at(7, 7) && at(8, n - 8), 'finders and the dark module (v' + v + ')');
  for (i = 8; i < n - 8; i++) if (at(i, 6) !== (i % 2 === 0 ? 1 : 0) || at(6, i) !== (i % 2 === 0 ? 1 : 0)) ok(false, 'timing pattern');
  var p1 = [], p2 = [], f1 = 0, f2 = 0;
  for (i = 0; i <= 5; i++) p1.push([8, i]);
  p1.push([8, 7], [8, 8], [7, 8]);
  for (i = 9; i < 15; i++) p1.push([14 - i, 8]);
  for (i = 0; i < 8; i++) p2.push([n - 1 - i, 8]);
  for (i = 8; i < 15; i++) p2.push([8, n - 15 + i]);
  p1.forEach(function (p, k) { f1 |= at(p[0], p[1]) << k; });
  p2.forEach(function (p, k) { f2 |= at(p[0], p[1]) << k; });
  ok(f1 === f2, 'both format copies agree');
  var mask = FORMAT_M.indexOf(f1);
  ok(mask >= 0, 'format reads as level M');
  if (v >= 7) {
    var vb1 = 0, vb2 = 0;
    for (i = 0; i < 18; i++) { vb1 |= at(n - 11 + (i % 3), Math.floor(i / 3)) << i; vb2 |= at(Math.floor(i / 3), n - 11 + (i % 3)) << i; }
    ok(vb1 === VERSION[v] && vb2 === VERSION[v], 'version blocks read back as version ' + v);
  }
  // which modules carry data
  var fn = [];
  for (var y = 0; y < n; y++) { fn.push([]); for (var x = 0; x < n; x++) fn[y].push(false); }
  function mark(x0, y0, w, h) { for (var yy = y0; yy < y0 + h; yy++) for (var xx = x0; xx < x0 + w; xx++) if (xx >= 0 && yy >= 0 && xx < n && yy < n) fn[yy][xx] = true; }
  mark(0, 0, 9, 9); mark(n - 8, 0, 8, 9); mark(0, n - 8, 9, 8); mark(6, 0, 1, n); mark(0, 6, n, 1);
  var al = ALIGN[v];
  al.forEach(function (ax) { al.forEach(function (ay) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === al[al.length - 1]) || (ax === al[al.length - 1] && ay === 6)) return; mark(ax - 2, ay - 2, 5, 5); }); });
  if (v >= 7) { mark(n - 11, 0, 3, 6); mark(0, n - 11, 6, 3); }
  var bits = [];
  for (var right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (var vert = 0; vert < n; vert++) for (var j = 0; j < 2; j++) {
      var xx = right - j, up = ((right + 1) & 2) === 0, yy = up ? n - 1 - vert : vert;
      if (!fn[yy][xx]) bits.push(at(xx, yy) ^ (MASKS[mask](xx, yy) ? 1 : 0));
    }
  }
  var cw = [];
  for (i = 0; i + 8 <= bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; cw.push(b); }
  var groups = BLOCKS[v], ec = ECB[v], blocks = [];
  groups.forEach(function (g) { for (var c = 0; c < g[0]; c++) blocks.push({ len: g[1], d: [], e: [] }); });
  var pos = 0, maxLen = Math.max.apply(null, blocks.map(function (b2) { return b2.len; }));
  for (i = 0; i < maxLen; i++) blocks.forEach(function (bl) { if (i < bl.len) bl.d.push(cw[pos++]); });
  for (i = 0; i < ec; i++) blocks.forEach(function (bl) { bl.e.push(cw[pos++]); });
  var data = [];
  blocks.forEach(function (bl) {
    var all = bl.d.concat(bl.e);
    for (var s = 0; s < ec; s++) {   // syndromes: the codeword evaluated at α^s must be 0
      var acc = 0;
      for (var t = 0; t < all.length; t++) acc = gmul(acc, GEXP[s]) ^ all[t];
      ok(acc === 0, 'block syndrome ' + s + ' is zero (v' + v + ')');
    }
    data = data.concat(bl.d);
  });
  var bp = 0, rd = function (len) { var val = 0; for (var q = 0; q < len; q++) { val = (val << 1) | ((data[(bp >> 3)] >> (7 - (bp & 7))) & 1); bp++; } return val; };
  ok(rd(4) === 4, 'byte mode');
  var cnt = rd(v < 10 ? 8 : 16), out = [];
  for (i = 0; i < cnt; i++) out.push(rd(8));
  return Buffer.from(out).toString('utf8');
}
var qrTexts = ['A', 'hello, world', 'Quiz Night 🛎️ — café', 'http://127.0.0.1:8765/txt.html?widget=quiznight#party=quiznight.eyJ2IjoxLCJkIjoibG9jYWwiLCJpIjoi'];
for (var L2 = 20; L2 <= 412; L2 += 49) qrTexts.push(('https://example-default-rtdb.firebaseio.com/' + 'x7Kq_-9Za'.repeat(60)).slice(0, L2));
qrTexts.push('y'.repeat(412));
var versionsSeen = {};
qrTexts.forEach(function (t) {
  var enc = QR.encode(t);
  ok(enc && enc.size === enc.version * 4 + 17, 'encodes ' + t.length + ' chars');
  versionsSeen[enc.version] = 1;
  eq(qrDecode(enc.modules), t, 'decodes back (v' + enc.version + ', mask ' + enc.mask + ')');
});
ok(Object.keys(versionsSeen).length >= 8, 'many versions covered: ' + Object.keys(versionsSeen).join(','));
for (var mk = 0; mk < 8; mk++) eq(qrDecode(QR.encode('mask test ' + mk, { mask: mk }).modules), 'mask test ' + mk, 'forced mask ' + mk);
eq(QR.encode('y'.repeat(413)), null, 'too long for version 15 → null');
eq(QR.encode('y'.repeat(14)).version, 1, '14 bytes fit version 1');
eq(QR.encode('y'.repeat(15)).version, 2, '15 bytes need version 2');
eq(QR.encode('y'.repeat(213)).version, 10, '213 bytes fit version 10');
eq(QR.encode('y'.repeat(214)).version, 11, '214 bytes need version 11 (16-bit count)');
var svg = QR.svgPath(QR.encode('svg'));
ok(svg.size === 21 + 8 && /^M\d+ \d+h\d+v1h-\d+z/.test(svg.d), 'svg path with a quiet zone');
// cross-check against the repo's other (full) QR encoder, when it is there
var core = null;
try { core = require('../qr/qr-core.js'); } catch (e) { core = null; }
if (core && typeof core.encode === 'function') {
  qrTexts.slice(1).forEach(function (t, i) {
    var m = i % 8, a = QR.encode(t, { mask: m }), b = core.encode(t, 'M', { mask: m });
    ok(b.version === a.version && JSON.stringify(b.modules) === JSON.stringify(a.modules), 'same matrix as qr-core (v' + a.version + ', mask ' + m + ')');
  });
}

// ====================================================================== a whole game over PartyNet
(async function () {
  var party = N.newParty({ game: 'quiznight', db: 'local' });
  var quiz = testQuiz();
  quiz.rounds[0].qs[0].q = 'Pick the second letter word';
  var HOST = { G: M.create(quiz, { speed: false, streak: true, neg: false, auto: true }), roster: [], commits: 0 };
  function present() { return HOST.roster.filter(function (p) { return !p.host && !p.left && p.on; }).map(function (p) { return p.id; }); }
  function commit() { HOST.commits++; HOST.s.setSecret(HOST.G); HOST.s.setState(M.view(HOST.G)); }
  function hostAct(type, d) { var r = M.act(HOST.G, type, d, HOST.s.now(), present()); if (r === true) commit(); return r; }
  HOST.s = N.connect({
    party: party, role: 'host', name: 'Quizmaster', mode: 'host', meta: { max: 16, title: 'Quizmaster' }, throttle: 30, store: N.memStore(null), tab: 'tab-host',
    onRoster: function (list) {
      HOST.roster = list;
      var pl = list.filter(function (p) { return !p.host && !p.left; }).map(function (p) { return { id: p.id, name: p.name, color: p.color }; });
      if (M.seat(HOST.G, pl)) commit();
    },
    onIntent: function (it, pl) { var r = M.handle(HOST.G, it, pl, present(), HOST.s.now()); if (r === true) commit(); return r; }
  });
  await HOST.s.start();
  commit();
  var names = ['Ada', 'Bea', 'Cy', 'Dee', 'Eve'], P = [];
  function mkPlayer(name, extra) {
    var p = { name: name, views: [], kicked: false, gone: false, store: (extra && extra.store) || N.memStore(null) };
    var o = { party: party, role: 'guest', name: name, mode: 'host', store: p.store, tab: 'tab-' + name + (extra && extra.tab || ''),
      onState: function (st, info) { p.view = st; p.views.push({ s: JSON.stringify(st), src: info.src }); },
      onKicked: function () { p.kicked = true; }, onEnd: function () { p.gone = true; } };
    if (extra && extra.pid) o.pid = extra.pid;
    p.s = N.connect(o);
    return p;
  }
  for (var i = 0; i < names.length; i++) { var pp = mkPlayer(names[i]); P.push(pp); await pp.s.start(); }
  await until(function () { return M.active(HOST.G).length === 5; }, 6000, 'five seated');
  await until(function () { return present().length === 5; }, 8000, 'five present');
  // looks nobody has yet (a taken color or avatar is refused)
  var usedC = {}, usedA = {};
  M.active(HOST.G).forEach(function (id) { usedC[HOST.G.pl[id].c] = 1; usedA[HOST.G.pl[id].av] = 1; });
  var freeC = [], freeA = [];
  for (var fc = 0; fc < M.NCOLORS; fc++) if (!usedC[fc]) freeC.push(fc);
  for (var fa = 0; fa < M.AVATARS.length; fa++) if (!usedA[fa]) freeA.push(fa);
  ok(freeC.length >= 5 && freeA.length >= 5, 'room for five new looks');
  await Promise.all(P.map(function (p, k) { return p.s.intent('profile', { c: freeC[k], av: freeA[k] }); }));
  ok(P.every(function (p, k) { var e = HOST.G.pl[p.s.me]; return e && e.c === freeC[k] && e.av === freeA[k]; }), 'profiles reached the host');
  var cs = M.active(HOST.G).map(function (id) { return HOST.G.pl[id].c; });
  ok(cs.filter(function (c, i) { return cs.indexOf(c) === i; }).length === 5, 'five different colors');
  await until(function () { return P.every(function (p) { return p.view && p.view.pl && Object.keys(p.view.pl).length === 5; }); }, 5000, 'everyone sees five players');
  eq(hostAct('next'), true, 'host starts');
  eq(hostAct('next'), true, 'host opens question 1');
  function k() { return HOST.G.res[HOST.G.cur].k; }
  async function allSee(ph, kk) { await until(function () { return P.every(function (p) { return p.kicked || (p.view && p.view.ph === ph && (kk == null || p.view.k === kk)); }); }, 6000, 'everyone sees ' + ph + ' ' + kk); }
  await allSee('q', k());
  ok(P[0].view.q.o.join() === 'Alpha,Bravo,Charlie,Delta' && P[0].view.q.a === undefined, 'players get the options, not the answer');
  // question 1 (mc): four answer, then a reload mid-question, then the fifth → auto-lock
  var picks = [1, 1, 0, 2, 1], res1 = await Promise.all(P.slice(0, 4).map(function (p, x) { return p.s.intent('answer', { k: k(), v: picks[x] }, { private: true }); }));
  ok(res1.every(function (r) { return r.ok; }), 'answers acked: ' + JSON.stringify(res1));
  ok((await P[0].s.intent('answer', { k: k(), v: 2 }, { private: true })).why === 'already', 'a second answer is refused');
  await until(function () { return P[4].view && Object.keys(P[4].view.st || {}).length === 4; }, 5000, 'status ticks in');
  eq(HOST.G.phase, 'q', 'still open with one missing');
  var eve = P[4], evePid = eve.s.me, eveStore = eve.store;
  eve.s.close();
  var eve2 = mkPlayer('Eve', { store: eveStore, pid: evePid, tab: '-2' });
  await eve2.s.start();
  ok(eve2.views.length && eve2.views[0].src === 'cache' && JSON.parse(eve2.views[0].s).ph === 'q', 'reloaded player sees the question at once (cache)');
  P[4] = eve2;
  await until(function () { return present().indexOf(evePid) >= 0; }, 8000, 'Eve back');
  ok((await eve2.s.intent('answer', { k: k(), v: picks[4] }, { private: true })).ok, 'the reloaded player answers');
  await until(function () { return HOST.G.phase === 'lock'; }, 4000, 'auto-lock when everyone answered');
  var mine = eve2.s.events().filter(function (e) { return e.type === 'answer'; });
  ok(mine.length === 1 && mine[0].d && mine[0].d.v === picks[4], 'a player can read back their own answer after a reload');
  eq(hostAct('next'), true, 'reveal 1');
  await allSee('reveal', k());
  ok(P[2].view.rev.res[P[2].s.me].ok === 0 && P[0].view.rev.res[P[0].s.me].ok === 1, 'each player reads their result');
  eq(P[3].view.rev.d.c, [1, 3, 1, 0], 'distribution');
  eq(hostAct('next'), true, 'board');
  eq(hostAct('next'), true, 'question 2');
  await allSee('q', k());
  // question 2 (tf): late answers after a manual lock are refused
  await Promise.all([P[0].s.intent('answer', { k: k(), v: true }, { private: true }), P[1].s.intent('answer', { k: k(), v: false }, { private: true })]);
  eq(hostAct('lock'), true, 'host locks early');
  eq((await P[2].s.intent('answer', { k: k(), v: true }, { private: true })).why, 'closed', 'too late after the lock');
  hostAct('next'); hostAct('next'); hostAct('next');
  await allSee('q', k());
  // question 3 (typed): one exact, one close the host accepts, one wrong
  await Promise.all([
    P[0].s.intent('answer', { k: k(), v: 'Zanzibarium' }, { private: true }),
    P[1].s.intent('answer', { k: k(), v: 'Zanzi' }, { private: true }),
    P[2].s.intent('answer', { k: k(), v: 'Atlantis-q' }, { private: true })]);
  var typedStates = P[4].views.slice();
  hostAct('lock'); hostAct('next');
  await allSee('reveal', k());
  eq(hostAct('accept', { key: 'zanzi', on: true }), true, 'host accepts “Zanzi”');
  await until(function () { var r = P[1].view.rev.res[P[1].s.me]; return r && r.ok === 1; }, 4000, 'accepted answer reaches the player');
  hostAct('next'); hostAct('next');
  await allSee('q', k());
  // question 4 (number)
  var guesses = [1000, 1060, 900, 1500, 1234.567];
  await Promise.all(P.map(function (p, x) { return p.s.intent('answer', { k: k(), v: guesses[x] }, { private: true }); }));
  await until(function () { return HOST.G.phase === 'lock'; }, 4000, 'auto-lock');
  hostAct('next');
  await allSee('reveal', k());
  ok(P[0].view.rev.res[P[0].s.me].ok === 1 && P[1].view.rev.res[P[1].s.me].g === 30, 'exact wins, close gets partial points');
  // kick Dee between questions
  var dee = P[3], deePid = dee.s.me;
  HOST.s.kick(deePid); eq(hostAct('kick', { p: deePid }), true, 'host kicks Dee');
  await until(function () { return dee.kicked; }, 5000, 'Dee is told');
  hostAct('next'); hostAct('next');
  await allSee('q', k());
  ok(!P[0].view.pl[deePid], 'Dee is off the board');
  // question 5 (buzz): Bea first (wrong, locked out), Cy second (right)
  ok((await P[1].s.intent('buzz', { k: k() })).ok, 'Bea buzzes');
  ok((await P[2].s.intent('buzz', { k: k() })).ok, 'Cy buzzes');
  await until(function () { return P[0].view.bz && P[0].view.bz.up === P[1].s.me && P[0].view.bz.q.length === 2; }, 4000, 'everyone sees who is answering');
  eq(hostAct('judge', { ok: false }), true, 'Bea wrong');
  eq((await P[1].s.intent('buzz', { k: k() })).why, 'locked out', 'Bea is locked out');
  await until(function () { return P[0].view.bz.up === P[2].s.me; }, 4000, 'Cy is up');
  eq(hostAct('judge', { ok: true }), true, 'Cy right');
  await allSee('reveal', k());
  hostAct('next'); hostAct('next'); hostAct('next');
  await allSee('q', k());
  eq(HOST.G.cur, 5, 'last question');
  await Promise.all([P[0].s.intent('answer', { k: k(), v: 0 }, { private: true }), P[4].s.intent('answer', { k: k(), v: 1 }, { private: true })]);
  hostAct('end');
  await allSee('final');
  var fv = P[0].view;
  ok(fv.fin && fv.fin.players.length === 4, 'final standings without the kicked player');
  // the expected totals, by hand (streak bonus on, no speed bonus):
  // Ada: q1 ✓100, q2 ✓100+10, q3 ✓200+40, q4 ✓100+30, q5 —, q6 skipped (ended) → 580
  // Bea: q1 ✓100, q2 ✗, q3 ✓(accepted)200, q4 partial 30 (✗ streak 0), q5 wrong 0 → 330
  // Cy: q1 ✗, q2 —(late), q3 ✗, q4 900: err 100 ≥ tol 100 → 0, q5 ✓100 → 100
  // Eve: q1 ✓100, q2 —, q3 —, q4 err 234.567 → 0 → 100
  var byName = {};
  fv.fin.players.forEach(function (x) { byName[fv.pl[x.p].n] = x.s; });
  eq(byName, { Ada: 580, Bea: 330, Cy: 100, Eve: 100 }, 'final scores over the network');
  eq(fv.fin.players.map(function (x) { return fv.pl[x.p].n + ':' + x.r; }), ['Ada:1', 'Bea:2', 'Cy:3', 'Eve:3'], 'ranks with a tie');
  // nothing leaked: every state any player saw before a reveal
  var secrets = ['Zanzibarium', 'Atlantis-q', 'Quokkatron', '1234.567', 'Zanzi"'];
  P.concat([eve, dee]).forEach(function (p) {
    p.views.forEach(function (x) {
      var v = JSON.parse(x.s);
      if (v.ph === 'reveal' || v.ph === 'board' || v.ph === 'final') return;
      ok(!v.rev && (!v.q || v.q.a === undefined), 'no reveal data in ' + v.ph);
      secrets.forEach(function (sec) { ok(x.s.indexOf(sec) < 0, 'no “' + sec + '” in a ' + v.ph + ' state seen by ' + p.name); });
    });
  });
  ok(typedStates.some(function (x) { return JSON.parse(x.s).ph === 'q'; }), 'states were seen mid-question');
  var raw = Object.keys(mem).filter(function (key) { return key.indexOf('cade-pn-L-' + party.id + '/') === 0; }).map(function (key) { return mem[key]; }).join('\n');
  ok(raw.indexOf('Zanzibarium') < 0 && raw.indexOf('Atlantis') < 0, 'nothing readable in the transport (all sealed)');
  await HOST.s.end();
  await until(function () { return P[0].gone; }, 4000, 'the end reaches players');
  P.forEach(function (p) { try { p.s.close(); } catch (e) { /* ignore */ } });
  console.log('quiznight: ok — ' + checks + ' checks');
  process.exit(0);
})().catch(function (e) { console.error('FAIL:', e && e.stack || e); process.exit(1); });
