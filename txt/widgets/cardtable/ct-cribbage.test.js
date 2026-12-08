/* Cribbage engine checks (run through cardtable.test.js, or alone: node ct-cribbage.test.js). */
'use strict';
var E = require('./ct-cribbage.js');

// '5H' -> card (rank char + suit char C D S H)
function C(s) {
  var r = '23456789TJQKA'.indexOf(s.charAt(0)), u = 'CDSH'.indexOf(s.charAt(1));
  if (r < 0 || u < 0) throw new Error('bad card ' + s);
  return u * 13 + r;
}
function Cs(str) { return str.split(' ').map(C); }

module.exports = function (T) {
  function score(hand, starter, crib) { return E.scoreHand(Cs(hand), C(starter), !!crib).total; }

  T.section('cribbage: hand counting');
  T.eq(score('5H 5D 5S JC', '5C'), 29, 'the 29 hand');
  var it = E.scoreHand(Cs('5H 5D 5S JC'), C('5C'), false).items;
  T.eq(it.filter(function (x) { return x.k === 'fifteen'; }).length, 8, '29: eight fifteens');
  T.ok(it.some(function (x) { return x.k === 'double pair royal' && x.pts === 12; }), '29: double pair royal 12');
  T.ok(it.some(function (x) { return x.k === 'nobs' && x.pts === 1; }), '29: nobs');
  T.eq(score('5H 5D 5S JH', '5C'), 28, 'five-five-five-jack without nobs: 28');
  T.eq(score('5C 5D 5S 5H', 'JC'), 28, 'four fives and a jack starter: 28 (no nobs from the starter)');
  T.eq(score('3C 3D 3S 3H', '9C'), 24, 'four threes and a nine: 24');
  T.eq(score('7C 7D 8C 8D', '9S'), 24, '7-7-8-8-9: 24');
  T.eq(score('4C 4D 5C 5D', '6S'), 24, '4-4-5-5-6: 24');
  T.eq(score('6C 6D 7C 7D', '8S'), 20, '6-6-7-7-8: 20');
  T.eq(score('3C 4C 4D 5C', '5D'), 16, 'double double run: 16');
  T.eq(score('AC 2C 3C 4C', '5C'), 12, 'five-card flush run: 12');
  T.eq(score('AC 2C 3C 4C', '5C', true), 12, 'crib takes the five-card flush');
  T.eq(score('AC 2C 3C 4C', '5D'), 11, 'four-card flush in hand: 11');
  T.eq(score('AC 2C 3C 4C', '5D', true), 7, 'no four-card flush in the crib');
  T.eq(score('TC JD QH KS', '5C'), 12, 'ten to king with a five: 12');
  T.eq(score('TC JD QH KS', '5D'), 13, '... with nobs: 13');
  T.eq(score('2C 4D 6S 8H', 'TC'), 0, 'all even pips can never make 15: 0');
  T.eq(score('AC AD AS AH', 'TC'), 12, 'four aces: 12 (no fifteen without 4 cards of A)');
  T.eq(score('KC QD JS 5H', '5C'), 17, 'K-Q-J-5-5: six fifteens, a pair and a run = 17');
  T.eq(score('9C 9D 6S 6H', '3C'), 14, '9-9-6-6-3: five fifteens and two pairs = 14');
  T.eq(score('2C 3D 4S 5H', '6C'), 9, '2-3-4-5-6: run of five and two fifteens = 9');
  T.eq(score('7C 8D 9S TH', 'JC'), 7, '7-8-9-10-J: run of five + one fifteen (7+8) = 7');
  T.eq(E.scoreHand(Cs('5C 5D 5S JC'), -1, false).total, 14, 'counting without a starter (four cards)');

  T.section('cribbage: impossible totals and the fast counter');
  var R = E.mkRng(7), bad = 0, mismatch = 0, sum = 0, N = 40000;
  for (var n = 0; n < N; n++) {
    var d = [], i;
    for (i = 0; i < 52; i++) d.push(i);
    for (i = 0; i < 5; i++) { var j = i + Math.floor(R() * (52 - i)), t = d[i]; d[i] = d[j]; d[j] = t; }
    var crib = R() < 0.3, a = E.scoreHand(d.slice(0, 4), d[4], crib).total, b = E.points(d.slice(0, 4), d[4], crib);
    if (a !== b) mismatch++;
    if (a === 19 || a === 25 || a === 26 || a === 27 || a > 29) bad++;
    if (!crib) sum += a;
  }
  T.eq(mismatch, 0, 'fast counter agrees with the itemized one on 40k random hands');
  T.eq(bad, 0, 'no 19, 25, 26, 27 or over-29 hands');
  // the mean of a random hand + starter is about 4.77
  var mean = sum / (N * 0.7);
  T.ok(mean > 4.55 && mean < 5.0, 'average random hand is about 4.77 (got ' + mean.toFixed(2) + ')');

  T.section('cribbage: pegging scores');
  function peg(str) { var s = Cs(str), c = 0; s.forEach(function (x) { c += E.val(x); }); return { pts: E.pegScore(s, c).reduce(function (a, x) { return a + x.pts; }, 0), count: c }; }
  T.eq(peg('5C TD').pts, 2, 'fifteen 2');
  T.eq(peg('7C 7D').pts, 2, 'pair 2');
  T.eq(peg('7C 7D 7S').pts, 6, 'pair royal 6');
  T.eq(peg('7C 7D 7S 7H').pts, 12, 'double pair royal 12 (count 28)');
  T.eq(peg('4C 6D 5S').pts, 5, 'run of three in any order making 15: 3 + 2');
  T.eq(peg('3C 4D 5S 6H').pts, 4, 'run of four as it is completed');
  T.eq(peg('2C 3D 4S 5H 6C').pts, 5, 'run of five (count 20)');
  T.eq(peg('4C 5D 5S 6H').pts, 0, 'a pair breaks the run');
  T.eq(peg('9C TD JS').pts, 3, '9-10-J run (count 29)');
  T.eq(peg('TC TD JS AH').pts, 2, 'thirty-one for 2');
  T.eq(peg('TC 7D 7S 7H').pts, 8, 'pair royal on 31: 6 + 2');
  T.eq(peg('KC 5D').pts, 2, 'king and five: 15');
  T.eq(peg('AC 2D 4S 3H').pts, 4, 'A-2-4-3 run of four');

  T.section('cribbage: go, last card, his heels');
  var g = E.newGame({ level: 'normal' }, 11);
  function pegState(g, h0, h1, seq, turn, dealer) {
    g.dealer = dealer; g.phase = 'peg'; g.scores = [0, 0];
    var s = seq ? Cs(seq) : [], c = 0;
    s.forEach(function (x) { c += E.val(x); });
    g.peg = { h: [Cs(h0), Cs(h1)], seq: s, count: c, go: [0, 0], last: 1 - turn, turn: turn, played: [[], []], lastSeq: [], goInfo: [] };
    g.hands = [Cs(h0), Cs(h1)]; g.ev = [];
  }
  pegState(g, '9C', '3D 8H', 'KS QS 5D', 0, 1);           // count 25: south can't play
  T.eq(E.toAct(g), 0, 'the stuck player must act (say go)');
  T.ok(E.mustGo(g, 0), 'go is required');
  T.ok(!E.act(g, 0, { t: 'play', c: C('9C') }), 'a card over 31 is refused');
  T.ok(E.act(g, 0, { t: 'go' }), 'go accepted');
  T.eq(E.toAct(g), 1, 'the other player keeps playing');
  T.ok(!E.act(g, 1, { t: 'go' }), 'go refused while a card fits');
  T.ok(E.act(g, 1, { t: 'play', c: C('3D') }), '3 to 28');
  T.eq(g.scores[1], 1, 'go point to the last player once neither can play');
  T.eq(g.peg.count, 0, 'count restarts after the go');
  T.eq(E.toAct(g), 0, 'the other side leads the new count');
  T.ok(E.act(g, 0, { t: 'play', c: C('9C') }), '9 led');
  T.ok(E.act(g, 1, { t: 'play', c: C('8H') }), '8 to 17');
  T.eq(g.scores[1], 2, 'last card for 1');
  T.eq(g.phase, 'count', 'all cards pegged: counting starts');

  pegState(g, 'TC', 'AH 5S', 'KS QS', 0, 1);              // count 20
  T.ok(E.act(g, 0, { t: 'play', c: C('TC') }), '10 to 30');
  T.eq(E.toAct(g), 1, 'north to act');
  T.ok(E.act(g, 1, { t: 'play', c: C('AH') }), 'ace to 31');
  T.eq(g.scores[1], 2, '31 for 2, no extra go point');
  T.eq(g.peg.count, 0, 'count resets at 31');
  T.eq(E.toAct(g), 1, 'south is out of cards: north leads again');
  T.ok(E.act(g, 1, { t: 'play', c: C('5S') }), 'last card');
  T.eq(g.scores[1], 3, 'last card point');

  // his heels: a jack starter pays the dealer
  var g2 = null;
  for (var seed = 1; seed < 400 && !g2; seed++) {
    var t2 = E.newGame({}, seed);
    E.act(t2, 1, E.ai(t2, 1)); E.act(t2, 0, E.ai(t2, 0));
    E.act(t2, 1 - t2.dealer, { t: 'cut' });
    if (E.rankOf(t2.starter) === 9) g2 = t2;
  }
  T.ok(g2, 'found a jack starter');
  T.eq(g2.scores[g2.dealer], 2, 'his heels: 2 to the dealer');

  T.section('cribbage: deal, cut and the seeded shuffle');
  var a1 = E.newGame({}, 42), a2 = E.newGame({}, 42), a3 = E.newGame({}, 43);
  T.deep(a1.hands, a2.hands, 'same seed, same deal');
  T.ok(JSON.stringify(a1.hands) !== JSON.stringify(a3.hands), 'another seed, another deal');
  T.eq(a1.hands[0].length + a1.hands[1].length + a1.deck.length, 52, '6 + 6 + 40');
  T.eq(new Set(a1.hands[0].concat(a1.hands[1], a1.deck)).size, 52, 'no card twice');
  T.eq(a1.dealer, E.ord(a1.cutDeal[0]) < E.ord(a1.cutDeal[1]) ? 0 : 1, 'low cut deals');
  T.ok(E.ord(a1.cutDeal[0]) !== E.ord(a1.cutDeal[1]), 'ties re-cut');
  T.eq(E.toAct(a1), 1, 'the computer lays away first');
  T.ok(!E.act(a1, 0, { t: 'discard', cards: [a1.hands[0][0], a1.hands[0][0]] }), 'the same card twice is refused');
  T.ok(!E.act(a1, 0, { t: 'discard', cards: [a1.hands[1][0], a1.hands[0][0]] }), 'a card not in hand is refused');
  T.ok(E.act(a1, 0, { t: 'discard', cards: [a1.hands[0][0], a1.hands[0][1]] }), 'you may lay away before the computer');
  T.ok(!E.act(a1, 0, { t: 'discard', cards: [a1.hands[0][0], a1.hands[0][1]] }), 'only once');
  T.ok(E.act(a1, 1, E.ai(a1, 1)), 'computer discards');
  T.eq(a1.crib.length, 4, 'crib of four');
  T.eq(a1.phase, 'cut', 'cut next');
  T.ok(!E.act(a1, a1.dealer, { t: 'cut' }), 'the dealer does not cut');
  T.ok(E.act(a1, 1 - a1.dealer, { t: 'cut' }), 'pone cuts');
  T.ok(a1.starter >= 0 && a1.deck.indexOf(a1.starter) < 0, 'starter drawn from the deck');
  T.eq(E.toAct(a1), 1 - a1.dealer, 'pone leads the pegging');

  T.section('cribbage: the computer');
  var gh = E.newGame({ level: 'hard' }, 5);
  gh.dealer = 0;                                             // the computer is pone
  gh.hands[1] = Cs('5C 5D JS QH KC AD'); gh.discards = [null, null];
  var dh = E.ai(gh, 1, 'hard');
  T.ok(dh.cards.every(function (c) { return E.ord(c) !== 5; }), 'pone keeps its fives (never gives them away)');
  gh.dealer = 1;
  gh.hands[1] = Cs('5C 5D JS QH KC TD');                     // no low cards: no pegging bonus in the sums below
  var opts = E.discardOptions(gh, 1, 'hard');
  T.ok(opts[0].ev >= opts[opts.length - 1].ev, 'options sorted by expected value');
  var five5 = opts.filter(function (o) { return E.ord(o.cards[0]) === 5 && E.ord(o.cards[1]) === 5; })[0];
  T.ok(five5 && Math.abs(five5.ev - (five5.hv + five5.cv)) < 1e-9, 'dealer counts its own crib as a plus');
  gh.dealer = 0;
  var five5b = E.discardOptions(gh, 1, 'hard').filter(function (o) { return E.ord(o.cards[0]) === 5 && E.ord(o.cards[1]) === 5; })[0];
  T.ok(Math.abs(five5b.ev - (five5b.hv - five5b.cv)) < 1e-9, 'pone counts the crib as a minus');
  var ct = E.cribTable();
  T.ok(ct[5][5] > 7.5 && ct[5][5] > ct[13][1] + 3, 'crib table: two fives are worth far more than K-A');
  ['normal', 'hard'].forEach(function (lv) {
    var gp = E.newGame({ level: lv }, 9);
    pegState(gp, '9C 2D', '5H 3S 7C', 'TS', 1, 0);           // count 10: the 5 makes 15
    var a = E.ai(gp, 1, lv);
    T.eq(a.c, C('5H'), lv + ': takes the fifteen');
    pegState(gp, '9C 2D', '5H AS 7C', 'TS KS QC', 1, 0);    // count 30: the ace makes 31
    T.eq(E.ai(gp, 1, lv).c, C('AS'), lv + ': takes the 31');
    pegState(gp, '9C 2D', '5H 8S 7C', '', 1, 0);
    T.ok(E.ai(gp, 1, lv).c !== C('5H'), lv + ': does not lead a five');
  });
  var gm = E.newGame({}, 3), before = JSON.stringify(gm);
  E.ai(gm, 0, 'hard'); E.ai(gm, 1, 'hard');
  T.eq(JSON.stringify(gm), before, 'asking for a hint changes nothing');

  T.section('cribbage: counting, manual claims, skunks');
  var gc = E.newGame({ manual: true }, 21);
  E.act(gc, 1, E.ai(gc, 1)); E.act(gc, 0, E.ai(gc, 0, 'normal')); E.act(gc, 1 - gc.dealer, { t: 'cut' });
  var guard = 0;
  while (gc.phase === 'peg' && guard++ < 50) { var p = E.toAct(gc); T.ok(E.act(gc, p, E.ai(gc, p)), 'peg step legal'); }
  T.eq(gc.phase, 'count', 'counting');
  T.eq(gc.cnt.step, 0, 'pone first');
  // play to our own hand step
  guard = 0;
  while (!(gc.cnt.who === 0 && gc.cnt.need) && gc.phase === 'count' && guard++ < 5) E.act(gc, 0, { t: 'next' });
  if (gc.phase === 'count' && gc.cnt.need) {
    var tot = gc.cnt.total, s0 = gc.scores[0];
    T.ok(!E.act(gc, 0, { t: 'next' }), 'must claim before moving on');
    T.ok(!E.act(gc, 0, { t: 'claim', n: 30 }), 'claims over 29 are refused');
    if (tot > 0) {
      T.ok(E.act(gc, 0, { t: 'claim', n: tot - 1 }), 'an undercount is accepted');
      T.eq(gc.scores[0] - s0, tot - 1, 'muggins off: the missed point is simply lost');
    } else {
      T.ok(E.act(gc, 0, { t: 'claim', n: 3 }), 'an overcount is corrected');
      T.eq(gc.scores[0] - s0, 0, 'overclaim corrected to the real total');
    }
  }
  var gs = E.newGame({}, 8);
  gs.scores = [118, 80]; gs.phase = 'peg';
  pegState(gs, '5C', 'TD', '', 1, 0);
  gs.scores = [119, 80];
  E.act(gs, 1, { t: 'play', c: C('TD') });
  T.ok(E.act(gs, 0, { t: 'play', c: C('5C') }), 'fifteen for 2 at 119');
  T.eq(gs.phase, 'over', 'pegging out ends the game at once');
  T.eq(gs.scores[0], 121, 'score capped at 121');
  T.eq(gs.skunk, 1, 'loser under 91: skunk');
  T.ok(E.result(gs).won && E.result(gs).rec.skunks === 1, 'result: won with a skunk');

  T.section('cribbage: saves');
  var gv = E.newGame({ level: 'hard', manual: true, target: 61 }, 99);
  for (var k = 0; k < 9; k++) { var q = E.toAct(gv); E.act(gv, q, E.ai(gv, q)); }
  var round = E.normGame(JSON.parse(JSON.stringify(gv)));
  T.ok(round, 'a mid-hand save loads');
  T.eq(round.phase, gv.phase, 'same phase');
  T.deep(round.hands, gv.hands, 'same hands');
  T.deep(round.opts, gv.opts, 'same options');
  T.eq(E.normGame({ gid: 'cribbage', phase: 'peg' }), null, 'a broken save is refused');
  var bad2 = JSON.parse(JSON.stringify(gv));
  bad2.hands[0][0] = bad2.hands[1][0];
  T.eq(E.normGame(bad2), null, 'a duplicated card is refused');
  T.eq(E.normGame(null), null, 'null');

  T.section('cribbage: whole games, computer vs computer');
  [['easy', 6], ['normal', 8], ['hard', 2]].forEach(function (L) {
    for (var s = 0; s < L[1]; s++) {
      var gg = E.newGame({ level: L[0], manual: s % 2 === 1 }, 1000 + s), steps = 0, ok = true;
      while (gg.phase !== 'over' && steps < 5000) {
        var pp = E.toAct(gg), aa = E.ai(gg, pp);
        if (!E.act(gg, pp, aa)) { ok = false; break; }
        var all = gg.hands[0].concat(gg.hands[1], gg.deck, gg.discards[0] || [], gg.discards[1] || [], gg.starter >= 0 ? [gg.starter] : []);
        if (new Set(all).size !== 52 || all.length !== 52) { ok = false; break; }
        gg.ev.length = 0; steps++;
      }
      T.ok(ok && gg.phase === 'over', L[0] + ' game ' + s + ' finishes with legal moves only');
      T.ok(gg.scores[gg.winner] === gg.opts.target && gg.scores[1 - gg.winner] < gg.opts.target, L[0] + ' game ' + s + ': one winner at the target');
    }
  });
  var wins = 0;
  for (var s3 = 0; s3 < 16; s3++) { var gx = E.simulate({ level: 'easy', level0: 'normal' }, 300 + s3); if (gx.winner === 0) wins++; }
  T.ok(wins >= 9, 'normal beats easy more often than not (' + wins + '/16)');
};

if (require.main === module) require('./cardtable.test.js').runOne(module.exports, 'ct-cribbage');
