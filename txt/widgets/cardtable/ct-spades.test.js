/* Spades engine checks (run through cardtable.test.js, or alone: node ct-spades.test.js). */
'use strict';
var E = require('./ct-spades.js');

function C(s) {
  var r = '23456789TJQKA'.indexOf(s.charAt(0)), u = 'CDSH'.indexOf(s.charAt(1));
  if (r < 0 || u < 0) throw new Error('bad card ' + s);
  return u * 13 + r;
}
function Cs(str) { return str.split(' ').map(C); }
function fullDeck(g) {
  var a = [].concat(g.hands[0], g.hands[1], g.hands[2], g.hands[3], g.played);
  return a.length === 52 && new Set(a).size === 52;
}
// A game at its last trick: one card each, `p` to lead.
function lastTrick(opts, bids, tricks, scores, bags, cards, lead) {
  var g = E.newGame(opts, 11);
  g.phase = 'play'; g.bids = bids; g.blind = [false, false, false, false]; g.tricks = tricks.slice();
  g.scores = scores.slice(); g.bags = bags.slice(); g.broken = true; g.trickNo = 12; g.trick = []; g.turn = lead;
  g.hands = cards.map(function (s) { return [C(s)]; });
  g.played = [];
  return g;
}
function playOut(g) { for (var i = 0; i < 4; i++) { var p = g.turn; if (!E.act(g, p, { t: 'play', c: g.hands[p][0] })) return false; } return true; }

module.exports = function (T) {
  T.section('spades: deal');
  var g = E.newGame({}, 31), g2 = E.newGame({}, 31), g3 = E.newGame({}, 32);
  T.deep(g.hands, g2.hands, 'same seed, same deal');
  T.ok(JSON.stringify(g.hands) !== JSON.stringify(g3.hands), 'another seed, another deal');
  T.ok(g.hands.every(function (h) { return h.length === 13; }), 'thirteen each');
  T.ok(fullDeck(g), 'all 52 cards, once');
  T.eq(g.phase, 'bid', 'bidding first');
  T.eq(E.toAct(g), (g.dealer + 1) % 4, 'left of the dealer bids first');

  T.section('spades: bidding');
  var first = E.toAct(g);
  T.ok(!E.act(g, (first + 1) % 4, { t: 'bid', n: 3 }), 'no bidding out of turn');
  T.ok(!E.act(g, first, { t: 'bid', n: 14 }), 'no bid over 13');
  T.ok(!E.act(g, first, { t: 'bid', n: -1 }), 'no negative bid');
  T.ok(!E.act(g, first, { t: 'bid', n: 0, blind: true }), 'no blind nil when it’s off');
  T.ok(!E.act(g, first, { t: 'look' }), 'cards are already seen when blind nil is off');
  for (var k = 0; k < 4; k++) T.ok(E.act(g, E.toAct(g), { t: 'bid', n: 3 }), 'bid ' + (k + 1));
  T.eq(g.phase, 'play', 'four bids: play');
  T.eq(E.toAct(g), (g.dealer + 1) % 4, 'left of the dealer leads');
  var gb = E.newGame({ blindNil: true }, 40), fb = E.toAct(gb);
  T.ok(!gb.looked[fb], 'blind nil on: cards start face down');
  T.ok(!E.act(gb, fb, { t: 'bid', n: 2, blind: true }), 'a blind bid must be nil');
  T.ok(E.act(gb, fb, { t: 'bid', n: 0, blind: true }), 'blind nil before looking');
  T.ok(gb.blind[fb], '... recorded as blind');
  var nb = E.toAct(gb);
  T.ok(E.act(gb, nb, { t: 'look' }), 'the next player looks');
  T.ok(!E.act(gb, nb, { t: 'bid', n: 0, blind: true }), '... and can no longer bid blind');
  T.ok(E.act(gb, nb, { t: 'bid', n: 0 }), '... but can bid an open nil');

  T.section('spades: following and breaking');
  var gp = E.newGame({}, 50);
  while (gp.phase === 'bid') E.act(gp, E.toAct(gp), { t: 'bid', n: 3 });
  var L = E.toAct(gp);
  gp.hands[L] = Cs('2C 9D AS KS');
  gp.hands[(L + 1) % 4] = Cs('3C 4C 2S 5H');
  gp.hands[(L + 2) % 4] = Cs('6D 7H 3S 9H');
  gp.hands[(L + 3) % 4] = Cs('8C 4S 5S 6S');
  T.deep(E.legal(gp, L).slice().sort(), Cs('2C 9D').sort(), 'no spade lead before spades are broken');
  T.ok(!E.act(gp, L, { t: 'play', c: C('AS') }), '... refused');
  T.ok(E.act(gp, L, { t: 'play', c: C('2C') }), 'lead a club');
  T.deep(E.legal(gp, (L + 1) % 4).slice().sort(), Cs('3C 4C').sort(), 'must follow suit');
  T.ok(!E.act(gp, (L + 1) % 4, { t: 'play', c: C('2S') }), '... not trump while holding clubs');
  T.ok(E.act(gp, (L + 1) % 4, { t: 'play', c: C('4C') }), 'follow');
  T.eq(E.legal(gp, (L + 2) % 4).length, 4, 'void: anything goes');
  T.ok(E.act(gp, (L + 2) % 4, { t: 'play', c: C('3S') }), 'trump in while void (spades not yet broken)');
  T.ok(gp.broken, 'spades are broken');
  T.ok(E.act(gp, (L + 3) % 4, { t: 'play', c: C('8C') }), 'last card');
  T.eq(gp.last.w, (L + 2) % 4, 'the lone spade wins');
  T.eq(gp.tricks[(L + 2) % 4], 1, 'trick counted');
  var gs = E.newGame({}, 51);
  while (gs.phase === 'bid') E.act(gs, E.toAct(gs), { t: 'bid', n: 3 });
  gs.hands[E.toAct(gs)] = Cs('AS KS QS');
  T.eq(E.legal(gs, E.toAct(gs)).length, 3, 'only spades left: may lead one before they’re broken');
  T.eq(E.trickWinner([{ p: 0, c: C('9H') }, { p: 1, c: C('AH') }, { p: 2, c: C('AD') }, { p: 3, c: C('5H') }]).p, 1, 'highest of the suit led');
  T.eq(E.trickWinner([{ p: 0, c: C('9H') }, { p: 1, c: C('AH') }, { p: 2, c: C('2S') }, { p: 3, c: C('5H') }]).p, 2, 'any spade trumps');
  T.eq(E.trickWinner([{ p: 0, c: C('9H') }, { p: 1, c: C('3S') }, { p: 2, c: C('2S') }, { p: 3, c: C('KS') }]).p, 3, 'the highest spade');
  T.eq(E.trickWinner([{ p: 0, c: C('2D') }, { p: 1, c: C('AC') }, { p: 2, c: C('AH') }, { p: 3, c: C('3D') }]).p, 3, 'off-suit aces don’t win');

  T.section('spades: scoring');
  var F = [false, false, false, false];
  function ts(bids, tricks, t, bagsBefore, blind) { return E.teamScore(bids, blind || F, tricks, t, bagsBefore || 0); }
  var a = ts([4, 3, 3, 2], [5, 2, 3, 3], 0);
  T.eq(a.pts, 71, 'bid 7, took 8: 70 + 1 bag');
  T.eq(a.bags, 1, 'one bag');
  T.ok(a.made, 'made');
  var b = ts([4, 3, 3, 2], [3, 4, 3, 3], 0);
  T.eq(b.pts, -70, 'bid 7, took 6: set, −70');
  T.ok(!b.made, 'set');
  T.eq(b.bags, 0, 'no bags when set');
  var c = ts([4, 3, 3, 2], [5, 2, 5, 1], 0, 8);
  T.eq(c.bags, 3, 'three bags');
  T.eq(c.penalty, -100, 'ten bags cost 100');
  T.eq(c.bagsAfter, 1, 'the count rolls over to 1');
  T.eq(c.pts, 70 + 3 - 100, '70 + 3 − 100');
  var c2 = ts([4, 3, 3, 2], [5, 2, 3, 3], 0, 9);
  T.eq(c2.penalty, -100, 'exactly ten bags: −100');
  T.eq(c2.bagsAfter, 0, '... back to zero');
  var d = ts([0, 3, 4, 2], [0, 4, 5, 4], 0);
  T.eq(d.pts, 100 + 40 + 1, 'nil made + partner’s 4 with a bag');
  T.ok(d.nils[0].ok, 'nil made');
  var e = ts([0, 3, 4, 2], [2, 4, 3, 4], 0);
  T.ok(!e.nils[0].ok, 'nil failed');
  T.ok(!e.made, 'the nil’s tricks don’t help the partner: 3 of 4 is set');
  T.eq(e.bags, 2, 'the nil’s tricks count as bags');
  T.eq(e.pts, -100 - 40 + 2, '−100 − 40 + 2');
  var f = ts([0, 3, 4, 2], [0, 4, 5, 4], 0, 0, [true, false, false, false]);
  T.eq(f.pts, 200 + 40 + 1, 'blind nil made: +200');
  var f2 = ts([0, 3, 4, 2], [1, 4, 4, 4], 0, 0, [true, false, false, false]);
  T.eq(f2.pts, -200 + 40 + 1, 'blind nil failed: −200 (its trick a bag)');
  var h = ts([0, 3, 0, 2], [0, 6, 1, 6], 0);
  T.eq(h.pts, 100 - 100 + 1, 'both nil: one made, one failed, one bag');
  T.eq(h.contract, 0, 'no contract with two nils');
  var tm = ts([2, 3, 2, 2], [1, 4, 1, 7], 1);
  T.eq(tm.pts, 50 + 6, 'the other team: bid 5, took 11 = 50 + 6');

  T.section('spades: game end');
  var cards = ['2C', '3C', '4C', '5C'];
  var g1 = lastTrick({ target: 250 }, [1, 1, 1, 1], [3, 3, 3, 3], [226, 225], [0, 0], cards, 0);
  T.ok(playOut(g1), 'last trick played');
  T.deep(g1.scores, [250, 250], 'both teams at 250');
  T.eq(g1.phase, 'result', 'a tie at the target plays on');
  var g4 = lastTrick({ target: 250 }, [1, 1, 1, 1], [3, 3, 3, 3], [226, 200], [0, 0], cards, 0);
  playOut(g4);
  T.eq(g4.phase, 'over', 'reaching the target ends it');
  T.eq(g4.winner, 0, 'us');
  var g5 = lastTrick({ target: 250 }, [1, 1, 1, 1], [3, 3, 3, 3], [240, 245], [0, 0], cards, 0);
  playOut(g5);
  T.eq(g5.winner, 1, 'both past the target: the higher score wins');
  var g6 = lastTrick({ target: 250 }, [1, 1, 1, 1], [3, 3, 3, 3], [10, 10], [9, 0], cards, 0);
  playOut(g6);
  T.eq(g6.scores[0], 10 + 24 - 100, 'the tenth bag costs 100 at the end of the hand');
  T.eq(g6.bags[0], 3, 'bags carry over');
  T.ok(E.act(g6, 0, { t: 'next' }), 'next hand');
  T.eq(g6.phase, 'bid', 'new deal');
  T.ok(fullDeck(g6), 'a full deck again');

  T.section('spades: the computer');
  var gc = E.newGame({}, 60);
  gc.turn = 0; gc.bids = [null, null, null, null];
  gc.hands[0] = Cs('AS KS QS JS TS 9S AH KH AD KD AC KC QC');
  ['easy', 'normal', 'hard'].forEach(function (Lv) { var a2 = E.ai(gc, 0, Lv); T.ok(a2.t === 'bid' && a2.n >= 8, Lv + ': a huge hand bids big (' + a2.n + ')'); });
  gc.hands[0] = Cs('2C 3C 4C 5C 2D 3D 4D 5D 2H 3H 4H 5H 6H');
  T.eq(E.ai(gc, 0, 'normal').n, 0, 'normal: nil on a hand of low cards');
  T.eq(E.ai(gc, 0, 'hard').n, 0, 'hard: nil too');
  gc.bids[2] = 0;
  T.ok(E.ai(gc, 0, 'hard').n !== 0, 'no nil when the partner already bid nil');
  var est = E.estimate(Cs('AS KS QS JS TS 9S AH KH AD KD AC KC QC'));
  T.ok(est.t >= 10, 'estimate counts the tricks in a monster (' + est.t.toFixed(1) + ')');
  T.ok(E.nilRisk(Cs('2C 3C 4C 5C 2D 3D 4D 5D 2H 3H 4H 5H 6H')) < E.nilRisk(Cs('AS 3C 4C 5C 2D 3D 4D 5D 2H 3H 4H 5H 6H')), 'the ace of spades makes nil riskier');
  var gh = E.newGame({}, 61);
  while (gh.phase === 'bid') { var q0 = E.toAct(gh); E.act(gh, q0, E.ai(gh, q0)); }
  var before = JSON.stringify(gh);
  for (var p = 0; p < 4; p++) E.ai(gh, p, 'hard');
  T.eq(JSON.stringify(gh), before, 'asking the computer (a hint) changes nothing');

  T.section('spades: saves');
  var gw = E.newGame({ blindNil: true, target: 300 }, 70);
  for (var s = 0; s < 15; s++) { var q = E.toAct(gw); E.act(gw, q, E.ai(gw, q)); }
  var round = E.normGame(JSON.parse(JSON.stringify(gw)));
  T.ok(round, 'a mid-hand save loads');
  T.deep(round.hands, gw.hands, 'same hands'); T.deep(round.trick, gw.trick, 'same trick'); T.deep(round.bids, gw.bids, 'same bids');
  T.deep(round.opts, gw.opts, 'same options');
  var bad = JSON.parse(JSON.stringify(gw)); bad.hands[1].push(bad.hands[0][0]);
  T.eq(E.normGame(bad), null, 'a duplicated card is refused');
  T.eq(E.normGame({ gid: 'spades', phase: 'play' }), null, 'a broken save is refused');

  T.section('spades: whole games, computer vs computer');
  [['easy', 3, 250], ['normal', 4, 500], ['hard', 2, 250], ['normal', 2, 300]].forEach(function (Lv, li) {
    for (var s2 = 0; s2 < Lv[1]; s2++) {
      var gg = E.newGame({ level: Lv[0], target: Lv[2], blindNil: s2 % 2 === 1 }, 3000 + s2 * 13 + li), steps = 0, good = true, hands = 0;
      while (gg.phase !== 'over' && steps < 60000) {
        var pp = E.toAct(gg), aa = E.ai(gg, pp);
        if (aa && aa.t === 'play' && E.legal(gg, pp).indexOf(aa.c) < 0) { good = false; break; }
        if (!E.act(gg, pp, aa)) { good = false; break; }
        if (gg.phase === 'play' && !fullDeck(gg)) { good = false; break; }
        if (gg.phase === 'result' || gg.phase === 'over') {
          if (gg.tricks.reduce(function (x, y) { return x + y; }, 0) !== 13) { good = false; break; }
          if (gg.phase === 'result') hands++;
        }
        gg.ev.length = 0; steps++;
      }
      T.ok(good && gg.phase === 'over', Lv[0] + ' game ' + s2 + ' to ' + Lv[2] + ' finishes with legal moves only (' + (hands + 1) + ' hands)');
      T.ok(Math.max(gg.scores[0], gg.scores[1]) >= Lv[2] && gg.scores[gg.winner] > gg.scores[1 - gg.winner], Lv[0] + ' game ' + s2 + ': the winner is ahead, at the target');
    }
  });
  var wins = 0;
  for (var s3 = 0; s3 < 12; s3++) { var gx = E.simulate({ target: 300, levels: ['hard', 'easy', 'hard', 'easy'] }, 700 + s3); if (gx.winner === 0) wins++; }
  T.ok(wins >= 8, 'a hard team beats an easy one (' + wins + '/12)');
};

if (require.main === module) require('./cardtable.test.js').runOne(module.exports, 'ct-spades');
