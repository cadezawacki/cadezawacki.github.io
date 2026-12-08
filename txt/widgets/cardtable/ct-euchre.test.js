/* Euchre engine checks (run through cardtable.test.js, or alone: node ct-euchre.test.js). */
'use strict';
var E = require('./ct-euchre.js');

function C(s) {
  var r = '23456789TJQKA'.indexOf(s.charAt(0)), u = 'CDSH'.indexOf(s.charAt(1));
  if (r < 0 || u < 0) throw new Error('bad card ' + s);
  return u * 13 + r;
}
function Cs(str) { return str.split(' ').map(C); }
var CL = 0, DI = 1, SP = 2, HE = 3;
// Every card in exactly one place (the up card stays listed in the kitty once picked up).
function fullDeck(g) {
  var held = [].concat(g.hands[0], g.hands[1], g.hands[2], g.hands[3], g.played, g.discarded >= 0 ? [g.discarded] : []);
  var a = held.concat(g.kitty.filter(function (c) { return held.indexOf(c) < 0; }));
  return a.length === 24 && new Set(a).size === 24;
}
function hand(h) { return Cs(h); }
function setupPlay(trump, lead, hands, alone, maker) {
  var g = E.newGame({}, 77);
  g.phase = 'play'; g.trump = trump; g.maker = maker == null ? 0 : maker; g.alone = !!alone; g.out = alone ? E.partner(g.maker) : -1;
  g.hands = hands.map(hand); g.trick = []; g.trickNo = 0; g.tricks = [0, 0, 0, 0]; g.played = []; g.turn = lead;
  return g;
}

module.exports = function (T) {
  T.section('euchre: the bowers');
  T.eq(E.deck24().length, 24, '24 cards');
  T.ok(E.deck24().every(function (c) { return c % 13 >= 7; }), 'nine through ace');
  T.eq(E.effSuit(C('JD'), HE), HE, 'J♦ is a heart when hearts are trump (left bower)');
  T.eq(E.effSuit(C('JH'), HE), HE, 'J♥ is the right bower');
  T.eq(E.effSuit(C('JC'), HE), CL, 'J♣ stays a club');
  T.eq(E.effSuit(C('JC'), SP), SP, 'J♣ is the left bower when spades are trump');
  T.eq(E.effSuit(C('JS'), CL), CL, 'J♠ is the left bower when clubs are trump');
  T.ok(E.isRight(C('JH'), HE) && E.isLeft(C('JD'), HE), 'right and left');
  var order = Cs('JH JD AH KH QH TH 9H').map(function (c) { return E.power(c, HE, HE); });
  T.ok(order.every(function (v, i) { return i === 0 || v < order[i - 1]; }), 'trump order: J♥ J♦ A K Q 10 9');
  T.ok(E.power(C('9H'), HE, DI) > E.power(C('AD'), HE, DI), 'the lowest trump beats the ace led');
  T.eq(E.power(C('AC'), HE, DI), -1, 'an off-suit ace can’t win');
  T.eq(E.trickWinner([{ p: 0, c: C('AD') }, { p: 1, c: C('JD') }, { p: 2, c: C('KD') }, { p: 3, c: C('9H') }], HE).p, 1, 'the left bower trumps the trick (not a diamond)');
  T.eq(E.trickWinner([{ p: 0, c: C('9H') }, { p: 1, c: C('AH') }, { p: 2, c: C('JD') }, { p: 3, c: C('KH') }], HE).p, 2, 'the left bower beats the ace of trump');
  T.eq(E.trickWinner([{ p: 0, c: C('QD') }, { p: 1, c: C('KD') }, { p: 2, c: C('AC') }, { p: 3, c: C('9D') }], HE).p, 1, 'no trump: the highest diamond');
  T.eq(E.trickWinner([{ p: 0, c: C('JH') }, { p: 1, c: C('JD') }, { p: 2, c: C('AH') }], HE).p, 0, 'three-card trick (alone): the right bower');

  T.section('euchre: following suit with the left bower');
  var gl = setupPlay(HE, 0, ['AD', 'JD 9C', 'QD TD', 'KS 9S']);
  T.ok(E.act(gl, 0, { t: 'play', c: C('AD') }), 'diamond led');
  T.eq(E.legal(gl, 1).length, 2, 'J♦ isn’t a diamond now: void, anything goes');
  T.ok(E.act(gl, 1, { t: 'play', c: C('JD') }), 'trumps with the left bower');
  T.eq(E.legal(gl, 2).length, 2, 'diamonds follow');
  var gl2 = setupPlay(HE, 0, ['9H', 'JD AC', 'TD', 'KS']);
  T.ok(E.act(gl2, 0, { t: 'play', c: C('9H') }), 'trump led');
  T.deep(E.legal(gl2, 1), [C('JD')], 'holding the left bower, it must follow trump');
  var gl3 = setupPlay(HE, 0, ['AD', 'JD KD', 'TD', 'KS']);
  E.act(gl3, 0, { t: 'play', c: C('AD') });
  T.deep(E.legal(gl3, 1), [C('KD')], 'diamond led: the K♦ must follow, the J♦ (trump) can’t be thrown instead');

  T.section('euchre: deal and ordering up');
  var g = E.newGame({}, 5), g2 = E.newGame({}, 5);
  T.deep(g.hands, g2.hands, 'same seed, same deal');
  T.ok(g.hands.every(function (h) { return h.length === 5; }), 'five each');
  T.eq(g.kitty.length, 4, 'four in the kitty');
  T.eq(g.up, g.kitty[0], 'the top of the kitty is turned up');
  T.ok(fullDeck(g), 'all 24 cards, once');
  T.eq(E.toAct(g), (g.dealer + 1) % 4, 'left of the dealer speaks first');
  var o = (g.dealer + 1) % 4, up = g.up;
  T.ok(!E.act(g, (o + 1) % 4, { t: 'pass' }), 'no passing out of turn');
  T.ok(!E.act(g, o, { t: 'call', s: 0 }), 'no naming a suit in round one');
  T.ok(E.act(g, o, { t: 'order' }), 'order it up');
  T.eq(g.trump, E.suitOf(up), 'the up card’s suit is trump');
  T.eq(g.maker, o, 'the orderer makes it');
  T.eq(g.phase, 'discard', 'the dealer picks up');
  T.eq(g.hands[g.dealer].length, 6, 'six cards for a moment');
  T.ok(g.hands[g.dealer].indexOf(up) >= 0, 'including the up card');
  T.ok(!E.act(g, o === g.dealer ? (o + 1) % 4 : o, { t: 'discard', c: g.hands[o][0] }), 'only the dealer discards');
  var dc = g.hands[g.dealer][0];
  T.ok(E.act(g, g.dealer, { t: 'discard', c: dc }), 'dealer discards');
  T.eq(g.hands[g.dealer].length, 5, 'back to five');
  T.eq(g.phase, 'play', 'play begins');
  T.eq(E.toAct(g), (g.dealer + 1) % 4, 'left of the dealer leads');
  T.ok(fullDeck(g), 'all 24 cards, once');

  T.section('euchre: going alone');
  var ga = E.newGame({}, 6), oa = (ga.dealer + 1) % 4;
  T.ok(E.act(ga, oa, { t: 'order', alone: true }), 'order up alone');
  T.eq(ga.out, E.partner(oa), 'the partner sits out');
  E.act(ga, ga.dealer, { t: 'discard', c: ga.hands[ga.dealer][0] });
  var seen = [];
  for (var i = 0; i < 3; i++) { var p = E.toAct(ga); seen.push(p); E.act(ga, p, { t: 'play', c: E.legal(ga, p)[0] }); }
  T.eq(ga.trickNo, 1, 'a trick of three cards');
  T.ok(seen.indexOf(ga.out) < 0, 'the partner never plays');
  var gd = E.newGame({}, 8), od = E.partner(gd.dealer);     // the seat across from the dealer
  for (var k = 0; k < 4 && E.toAct(gd) !== od; k++) E.act(gd, E.toAct(gd), { t: 'pass' });
  T.eq(E.toAct(gd), od, 'the dealer’s partner to speak');
  T.ok(E.act(gd, od, { t: 'order', alone: true }), 'orders up alone');
  T.eq(gd.out, gd.dealer, 'so the dealer sits out');
  T.eq(gd.phase, 'play', 'no pick-up: straight to play');
  T.ok(gd.hands[gd.dealer].indexOf(gd.up) < 0, 'the up card stays in the kitty');
  T.eq(E.toAct(gd), (gd.dealer + 1) % 4, 'left of the dealer leads');

  T.section('euchre: round two and the redeal');
  var g3 = E.newGame({ stick: true }, 9), d3 = g3.dealer;
  for (var q = 0; q < 4; q++) T.ok(E.act(g3, E.toAct(g3), { t: 'pass' }), 'round one pass ' + (q + 1));
  T.eq(g3.phase, 'bid2', 'round two');
  T.eq(g3.down, g3.up, 'the up card is turned down');
  var p3 = E.toAct(g3);
  T.ok(!E.act(g3, p3, { t: 'call', s: E.suitOf(g3.up) }), 'the turned-down suit can’t be named');
  T.ok(!E.act(g3, p3, { t: 'order' }), 'no ordering up in round two');
  for (q = 0; q < 3; q++) E.act(g3, E.toAct(g3), { t: 'pass' });
  T.eq(E.toAct(g3), d3, 'the dealer last');
  T.ok(!E.act(g3, d3, { t: 'pass' }), 'stick the dealer: no passing');
  var other = (E.suitOf(g3.up) + 1) % 4;
  T.ok(E.act(g3, d3, { t: 'call', s: other }), 'the dealer names a suit');
  T.eq(g3.trump, other, 'trump set');
  T.eq(g3.phase, 'play', 'no pick-up in round two');
  T.ok(g3.hands.every(function (h) { return h.length === 5; }), 'five each still');
  var g4 = E.newGame({ stick: false }, 9), d4 = g4.dealer, h4 = g4.handNo;
  for (q = 0; q < 8; q++) E.act(g4, E.toAct(g4), { t: 'pass' });
  T.eq(g4.dealer, (d4 + 1) % 4, 'everyone passed: the deal moves on');
  T.eq(g4.handNo, h4 + 1, 'a fresh hand');
  T.eq(g4.phase, 'bid1', 'bidding again');
  T.ok(g4.hist.length === 1 && g4.hist[0].redeal, 'the throw-in is noted');
  T.deep(g4.scores, [0, 0], 'no score');

  T.section('euchre: scoring');
  function hp(tricks, maker, alone) { return E.handPoints(tricks, maker, alone); }
  var r1 = hp([2, 1, 1, 1], 0, false);
  T.ok(r1.pts === 1 && r1.to === 0 && !r1.march, 'makers take 3: 1 point');
  T.eq(hp([2, 1, 2, 0], 0, false).pts, 1, 'four tricks: 1 point');
  var r2 = hp([3, 0, 2, 0], 2, false);
  T.ok(r2.march && r2.pts === 2 && r2.to === 0, 'all five: a march, 2');
  var r3 = hp([5, 0, 0, 0], 0, true);
  T.ok(r3.march && r3.pts === 4, 'a lone march: 4');
  T.eq(hp([3, 1, 0, 1], 0, true).pts, 1, 'alone with three tricks: 1');
  var r4 = hp([1, 2, 1, 1], 0, false);
  T.ok(r4.euchre && r4.pts === 2 && r4.to === 1, 'makers held to two: euchred, 2 to the defenders');
  var r5 = hp([0, 3, 0, 2], 1, false);
  T.ok(r5.march && r5.to === 1 && r5.pts === 2, 'the other team marches');
  var r7 = hp([1, 1, 0, 3], 3, true);
  T.ok(r7.to === 1 && r7.pts === 1, 'East alone, the team takes 4: 1');
  var r6 = hp([2, 3, 0, 0], 0, true);
  T.ok(r6.euchre && r6.pts === 2, 'a loner euchred: 2');

  T.section('euchre: playing a hand out');
  var gp = setupPlay(HE, 1, ['JH 9C', 'AC KC', 'QC TC', 'JC 9D'], false, 0);
  gp.tricks = [1, 1, 1, 0]; gp.trickNo = 3; gp.scores = [9, 4]; gp.opts.target = 10;
  // trick 4: East (1) leads
  [['AC', 1], ['QC', 2], ['JC', 3], ['9C', 0]].forEach(function (x) { T.ok(E.act(gp, x[1], { t: 'play', c: C(x[0]) }), 'trick 4: ' + x[0]); });
  T.eq(gp.last.w, 1, 'the ace of clubs wins (J♣ is no bower with hearts trump)');
  [['KC', 1], ['TC', 2], ['9D', 3], ['JH', 0]].forEach(function (x) { T.ok(E.act(gp, x[1], { t: 'play', c: C(x[0]) }), 'trick 5: ' + x[0]); });
  T.eq(gp.trickNo, 5, 'five tricks played');
  T.eq(gp.tricks[0] + gp.tricks[2], 3, 'makers took three (the right bower won the last)');
  T.eq(gp.phase, 'over', '9 + 1 reaches 10');
  T.eq(gp.winner, 0, 'we win');
  T.eq(gp.scores[0], 10, 'final score');

  T.section('euchre: the computer');
  var gc = E.newGame({}, 12);
  var seat = (gc.dealer + 1) % 4;
  gc.up = C('TH'); gc.kitty[0] = gc.up;
  gc.hands[seat] = Cs('JH JD AH KH QH');
  ['normal', 'hard'].forEach(function (L) {
    var a = E.ai(gc, seat, L);
    T.ok(a.t === 'order' && a.alone, L + ': the five top trumps order up alone');
  });
  T.eq(E.ai(gc, seat, 'easy').t, 'order', 'easy orders it up too');
  gc.hands[seat] = Cs('9C TC 9D TS QD');
  T.eq(E.ai(gc, seat, 'normal').t, 'pass', 'a trumpless junk hand passes');
  T.eq(E.bestDiscardFor(Cs('JH JD AH KH 9C QS'), HE), C('9C'), 'the dealer throws the low off-suit card');
  T.ok(E.strength(Cs('JH JD AH KH QH'), HE).t > E.strength(Cs('JH 9C AD KS QD'), HE).t, 'more trump, more strength');
  var gs = E.newGame({}, 13);
  var before = JSON.stringify(gs);
  for (var p4 = 0; p4 < 4; p4++) E.ai(gs, p4, 'hard');
  T.eq(JSON.stringify(gs), before, 'asking the computer (a hint) changes nothing');
  // hard search near the end of a hand returns a legal card
  var gq = setupPlay(SP, 0, ['JS AH', 'JC KH', 'AS QH', '9H TH'], false, 0);
  gq.tricks = [1, 1, 1, 0]; gq.trickNo = 3;
  var aq = E.ai(gq, 0, 'hard');
  T.ok(aq && E.legal(gq, 0).indexOf(aq.c) >= 0, 'hard: a legal card from the end-game search');

  T.section('euchre: saves');
  var gw = E.newGame({ level: 'hard', target: 7, stick: false }, 300);
  for (var s = 0; s < 9; s++) { var w = E.toAct(gw); E.act(gw, w, E.ai(gw, w)); }
  var round = E.normGame(JSON.parse(JSON.stringify(gw)));
  T.ok(round, 'a mid-hand save loads');
  T.deep(round.hands, gw.hands, 'same hands'); T.eq(round.trump, gw.trump, 'same trump'); T.eq(round.phase, gw.phase, 'same phase');
  T.deep(round.opts, gw.opts, 'same options');
  var bad = JSON.parse(JSON.stringify(gw)); bad.hands[0][0] = C('2C');
  T.eq(E.normGame(bad), null, 'a card outside the euchre deck is refused');
  T.eq(E.normGame({ gid: 'euchre' }), null, 'a broken save is refused');

  T.section('euchre: whole games, computer vs computer');
  var stats = { hands: 0, alone: 0, euchres: 0 };
  [['easy', 4, true], ['normal', 6, true], ['normal', 4, false], ['hard', 3, true]].forEach(function (L, li) {
    for (var s2 = 0; s2 < L[1]; s2++) {
      var gg = E.newGame({ level: L[0], stick: L[2], target: 10 }, 4000 + s2 * 17 + li), steps = 0, good = true;
      while (gg.phase !== 'over' && steps < 20000) {
        var pp = E.toAct(gg), aa = E.ai(gg, pp);
        if (aa && aa.t === 'play' && E.legal(gg, pp).indexOf(aa.c) < 0) { good = false; break; }
        if (!E.act(gg, pp, aa)) { good = false; break; }
        if (gg.phase === 'result' || gg.phase === 'over') {
          var tk = gg.tricks.reduce(function (x, y) { return x + y; }, 0);
          if (tk !== 5) { good = false; break; }
          if (gg.alone && gg.tricks[gg.out] !== 0) { good = false; break; }
          stats.hands++; if (gg.alone) stats.alone++; if (gg.res.euchre) stats.euchres++;
        }
        gg.ev.length = 0; steps++;
      }
      T.ok(good && gg.phase === 'over', L[0] + ' game ' + s2 + (L[2] ? '' : ' (no stick)') + ' finishes with legal moves only');
      T.ok(gg.scores[gg.winner] >= 10 && gg.scores[1 - gg.winner] < 10, L[0] + ' game ' + s2 + ': one team reached 10');
    }
  });
  T.ok(stats.euchres > 0 && stats.euchres < stats.hands / 2, 'some hands are euchred, not most (' + stats.euchres + '/' + stats.hands + ')');
  var wins = 0;
  for (var s3 = 0; s3 < 30; s3++) { var gx = E.simulate({ levels: ['normal', 'easy', 'normal', 'easy'] }, 800 + s3); if (gx.winner === 0) wins++; }
  T.ok(wins >= 17, 'a normal team beats an easy one (' + wins + '/30)');
};

if (require.main === module) require('./cardtable.test.js').runOne(module.exports, 'ct-euchre');
