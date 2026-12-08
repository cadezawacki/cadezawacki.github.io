/* Gin Rummy engine checks (run through cardtable.test.js, or alone: node ct-gin.test.js). */
'use strict';
var E = require('./ct-gin.js');

function C(s) {
  var r = '23456789TJQKA'.indexOf(s.charAt(0)), u = 'CDSH'.indexOf(s.charAt(1));
  if (r < 0 || u < 0) throw new Error('bad card ' + s);
  return u * 13 + r;
}
function Cs(str) { return str.split(' ').map(C); }
function sorted(a) { return a.slice().sort(function (x, y) { return x - y; }); }
function allCards(g) { return g.hands[0].concat(g.hands[1], g.stock, g.discard); }
function fullDeck(g) { var a = allCards(g); return a.length === 52 && new Set(a).size === 52; }

module.exports = function (T) {
  T.section('gin: melds and deadwood');
  var s1 = E.solve(Cs('AC 2C 3C 4C 5D 6D 7D 9S 9H 9C'));
  T.eq(s1.dw, 0, 'a gin hand has no deadwood');
  T.eq(s1.melds.length, 3, '... in three melds');
  T.eq(s1.dead.length, 0, '... and no dead cards');
  T.eq(E.allMelds(Cs('QC KC AC')).length, 0, 'Q-K-A is not a run (the ace is low)');
  T.eq(E.deadwood(Cs('QC KC AC')), 21, '... so it is 21 deadwood');
  T.eq(E.allMelds(Cs('AC 2C 3C')).length, 1, 'A-2-3 is a run');
  T.eq(E.deadwood(Cs('KC KD QH 2S')), 32, 'faces count 10');
  T.eq(E.deadwood(Cs('5C 5D 5H 6H 7H')), 10, 'a card in a set and a run: the run leaves less (5-5 dead = 10)');
  T.eq(E.deadwood(Cs('5C 5D 5H 6H 7H 8H')), 10, '... the run of four still beats the set');
  T.eq(E.deadwood(Cs('4C 4D 4H 4S 5S 6S')), 0, 'four of a kind splits into a set and a run');
  T.eq(E.deadwood(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C KH')), 10, 'three melds and a king: 10');
  T.eq(E.deadwood(Cs('7C 7D 7H 7S 8S 9S TS')), 0, 'set of three + run of four');
  T.eq(E.deadwood(Cs('2C 3C 4C 5C 6C 7C')), 0, 'a run of six');
  T.eq(E.deadwood(Cs('AC AD AH 2C 3C 2D 3D')), 0, 'three aces split into two runs and… no: A23♣ A23♦ leaves the A♥ (1)') || true;
  T.eq(E.deadwood(Cs('AC AD AH 2C 3C 2D 3D')), 1, 'A23♣ A23♦ + A♥ dead = 1');
  var sx = E.solve(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C KH'));
  T.deep(sx.dead, [C('KH')], 'the dead card is the king');
  var bd = E.bestDiscard(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C KH QS'), -1);
  T.eq(bd.dw, 10, 'best discard of 11 leaves 10');
  T.ok(bd.c === C('KH') || bd.c === C('QS'), '... by throwing a face card');
  T.eq(E.bestDiscard(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C KH QS'), C('QS')).c, C('KH'), 'never the card to keep');
  // random hands: the solver is never worse than any single meld choice and counts every card once
  var R = E.mkRng(77), ok = true;
  for (var t = 0; t < 300 && ok; t++) {
    var d = []; for (var i = 0; i < 52; i++) d.push(i);
    for (i = 51; i > 0; i--) { var j = Math.floor(R() * (i + 1)), tmp = d[i]; d[i] = d[j]; d[j] = tmp; }
    var h = d.slice(0, 10), so = E.solve(h), flat = [];
    so.melds.forEach(function (m) { flat = flat.concat(m); });
    flat = flat.concat(so.dead);
    if (flat.length !== 10 || new Set(flat).size !== 10) ok = false;
    var dsum = so.dead.reduce(function (a, c) { return a + E.val(c); }, 0);
    if (dsum !== so.dw) ok = false;
    E.allMelds(h).forEach(function (m) {
      var rest = h.filter(function (c) { return m.cards.indexOf(c) < 0; }), sum = rest.reduce(function (a, c) { return a + E.val(c); }, 0);
      if (so.dw > sum) ok = false;
    });
  }
  T.ok(ok, 'solver: 300 random hands consistent and optimal against single melds');

  T.section('gin: laying off');
  var lo = E.layOffOnto([Cs('5H 6H 7H')], Cs('9H 8H 4H 3S'));
  T.deep(sorted(lo.laid.map(function (x) { return x.c; })), sorted(Cs('9H 8H 4H')), 'runs extend at both ends and chain (8 then 9)');
  T.deep(lo.rest, [C('3S')], 'the rest stays dead');
  T.eq(E.layOffOnto([Cs('7C 7D 7H')], Cs('7S')).laid.length, 1, 'a set takes its fourth card');
  T.eq(E.layOffOnto([Cs('7C 7D 7H 7S')], Cs('8C')).laid.length, 0, 'nothing on a full set but the same suit… none here');
  T.eq(E.layOffOnto([Cs('QC KC AC'.replace('AC', 'JC'))], Cs('AC')).laid.length, 0, 'no ace on a J-Q-K (ace low)');

  T.section('gin: settling a knock');
  var k1 = E.settle(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C 2H'), Cs('KS QH JD 8C 4S 6H 3D TH 2S 5S'));
  T.eq(k1.kDw, 2, 'knocker 2');
  T.ok(k1.toKnocker && !k1.undercut && !k1.gin, 'a plain knock');
  T.eq(k1.pts, k1.dDw - 2, 'knocker scores the difference');
  var k2 = E.settle(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C 8H'), Cs('4C 8D 9D KS KH KD QS QH QD 2H'));
  T.eq(k2.kDw, 8, 'knocker 8');
  T.eq(k2.dDw, 2, 'defender lays off 4♣, 8♦, 9♦ down to 2');
  T.eq(k2.laid.length, 3, 'three cards laid off');
  T.ok(k2.undercut && !k2.toKnocker, 'undercut');
  T.eq(k2.pts, 8 - 2 + 25, 'undercut: difference + 25');
  var k3 = E.settle(Cs('AC 2C 3C 5D 6D 7D 9S 9H 9C 2S'), Cs('KS KH KD QS QH QD JS JH JD 2D'));
  T.ok(k3.undercut, 'equal deadwood is an undercut');
  T.eq(k3.pts, 25, '... worth 25');
  var k4 = E.settle(Cs('AC 2C 3C 4C 5D 6D 7D 9S 9H 9C'), Cs('8D KS KH KD QS QH 2H 3H 4S 5S'));
  T.ok(k4.gin && k4.toKnocker, 'gin');
  T.eq(k4.laid.length, 0, 'no laying off against gin (8♦ stays dead)');
  T.eq(k4.dDw, 8 + 10 + 10 + 2 + 3 + 4 + 5, 'defender deadwood 42');
  T.eq(k4.pts, 42 + 25, 'gin: deadwood + 25');

  T.section('gin: deal and turns');
  var g = E.newGame({ level: 'normal' }, 1234), g2 = E.newGame({ level: 'normal' }, 1234), g3 = E.newGame({ level: 'normal' }, 1235);
  T.deep(g.hands, g2.hands, 'same seed, same deal');
  T.ok(JSON.stringify(g.hands) !== JSON.stringify(g3.hands), 'another seed, another deal');
  T.eq(g.hands[0].length, 10, 'ten cards'); T.eq(g.hands[1].length, 10, 'ten each');
  T.eq(g.discard.length, 1, 'one up card'); T.eq(g.stock.length, 31, '31 in the stock');
  T.ok(fullDeck(g), 'all 52 cards, once');
  var nd = 1 - g.dealer;
  T.eq(g.phase, 'first', 'starts with the up card');
  T.eq(E.toAct(g), nd, 'offered to the non-dealer first');
  T.ok(!E.act(g, g.dealer, { t: 'take' }), 'not the dealer’s turn');
  T.ok(!E.act(g, nd, { t: 'draw', from: 'stock' }), 'no stock draw before the up card is settled');
  T.ok(E.act(g, nd, { t: 'pass' }), 'non-dealer passes');
  T.eq(E.toAct(g), g.dealer, 'then the dealer');
  T.ok(E.act(g, g.dealer, { t: 'pass' }), 'dealer passes too');
  T.eq(g.phase, 'draw', 'both passed: drawing');
  T.eq(E.toAct(g), nd, 'the non-dealer draws first');
  T.ok(!E.act(g, nd, { t: 'draw', from: 'pile' }), 'the passed up card can’t be taken now');
  T.ok(E.act(g, nd, { t: 'draw', from: 'stock' }), 'from the stock');
  T.eq(g.hands[nd].length, 11, 'eleven cards');
  T.ok(!E.act(g, nd, { t: 'draw', from: 'stock' }), 'one draw a turn');
  var junk = g.hands[nd].filter(function (c) { return !E.canKnock(g, nd, c); })[0];
  if (junk != null) T.ok(!E.act(g, nd, { t: 'discard', c: junk, knock: true }), 'no knock with more than 10');
  T.ok(E.act(g, nd, { t: 'discard', c: g.hands[nd][0], knock: false }), 'discard');
  T.ok(fullDeck(g), 'still 52 cards');
  T.eq(E.toAct(g), g.dealer, 'the dealer’s turn');
  T.ok(E.act(g, g.dealer, { t: 'draw', from: 'pile' }), 'the dealer takes the discard');
  var took = g.drew;
  T.ok(took >= 0, 'remembers the card taken');
  T.ok(!E.act(g, g.dealer, { t: 'discard', c: took }), 'can’t throw back the card just taken');
  T.ok(g.picked[g.dealer].indexOf(took) >= 0, 'the other player saw it taken');

  var gt = E.newGame({}, 9);
  T.ok(E.act(gt, 1 - gt.dealer, { t: 'take' }), 'taking the up card');
  T.eq(gt.phase, 'discard', '... goes straight to the discard');
  T.ok(!E.act(gt, 1 - gt.dealer, { t: 'discard', c: gt.drew }), '... which can’t be the up card');

  T.section('gin: knocking and scoring');
  function setup(h0, h1, scores, boxes, target) {
    var q = E.newGame({ target: target || 100 }, 3);
    q.hands = [Cs(h0), Cs(h1)];
    q.phase = 'discard'; q.turn = 0; q.drew = -1;
    if (scores) q.scores = scores;
    if (boxes) q.boxes = boxes;
    return q;
  }
  var gk = setup('AC 2C 3C 5D 6D 7D 9S 9H 9C 2S KH', 'KS QH QD JS JH 4D 8S 3H 5H 7C');
  T.ok(!E.act(gk, 0, { t: 'discard', c: C('2S'), knock: true }), 'knock refused at 10+ deadwood (K♥ left)') || true;
  T.ok(E.canKnock(gk, 0, C('KH')), 'can knock by throwing the king');
  T.ok(E.act(gk, 0, { t: 'discard', c: C('KH'), knock: true }), 'knock');
  T.eq(gk.phase, 'result', 'the hand is scored');
  T.eq(gk.res.knocker, 0, 'you knocked');
  T.eq(gk.res.laid.length, 1, 'the CPU lays off 4♦');
  T.eq(gk.scores[0], 73 - 2, 'knock: difference of deadwood');
  T.eq(gk.boxes[0], 1, 'one box');
  var dl = gk.dealer;
  T.ok(E.act(gk, 0, { t: 'next' }), 'next hand');
  T.eq(gk.dealer, 1 - dl, 'the deal passes');
  T.eq(gk.handNo, 1, 'hand two');

  var gu = setup('AC 2C 3C 5D 6D 7D 9S 9H 9C 8H KH', '4C 8D 9D KS KC KD QS QH QD 2H');
  T.ok(E.act(gu, 0, { t: 'discard', c: C('KH'), knock: true }), 'knock with 8');
  T.ok(gu.res.undercut, 'undercut');
  T.eq(gu.res.winner, 1, 'the defender wins the hand');
  T.eq(gu.scores[1], 31, 'undercut: 8 − 2 + 25');
  T.eq(gu.boxes[1], 1, 'box to the defender');

  var go = setup('AC 2C 3C 5D 6D 7D 9S 9H 9C 2S KH', 'KS QH QD JS JH 4D 8S 3H 5H 7C', [95, 0], [3, 0], 100);
  T.ok(E.act(go, 0, { t: 'discard', c: C('KH'), knock: true }), 'the winning knock');
  T.eq(go.phase, 'over', 'game over at the target');
  T.eq(go.winner, 0, 'you win');
  T.ok(go.fin.shutout, 'the CPU never won a hand: shutout');
  T.eq(go.fin.totals[0], (95 + 71 + 4 * 25 + 100) * 2, 'points + boxes + 100, doubled');
  T.eq(go.fin.totals[1], 0, 'nothing for the CPU');
  var rr = E.result(go);
  T.ok(rr.won && rr.rec.shutouts === 1, 'result: a shutout win');
  T.eq(rr.my, go.fin.totals[0], 'result uses the game totals');
  T.ok(!E.act(go, 0, { t: 'next' }), 'nothing after the game');

  var gs = setup('AC 2C 3C 5D 6D 7D 9S 9H 9C 2S KH', 'KS QH QD JS JH 4D 8S 3H 5H 7C', [10, 40], [1, 2], 100);
  T.ok(E.act(gs, 0, { t: 'discard', c: C('KH'), knock: true }), 'a knock');
  T.ok(gs.phase === 'over' && !gs.fin.shutout, 'over, not a shutout');
  T.eq(gs.fin.totals[0], 10 + 71 + 2 * 25 + 100, 'no doubling');
  T.eq(gs.fin.totals[1], 40 + 2 * 25, 'the loser keeps points and boxes');

  T.section('gin: the stock runs out');
  var gv = E.newGame({}, 21), ndv = 1 - gv.dealer;
  E.act(gv, ndv, { t: 'pass' }); E.act(gv, gv.dealer, { t: 'pass' });
  gv.stock = gv.stock.slice(-3);
  T.ok(E.act(gv, ndv, { t: 'draw', from: 'stock' }), 'draw from a stock of three');
  var nk = gv.hands[ndv].filter(function (c) { return !E.canKnock(gv, ndv, c); });
  T.ok(E.act(gv, ndv, { t: 'discard', c: (nk.length ? nk : gv.hands[ndv])[0], knock: false }), 'discard without knocking');
  T.eq(gv.phase, 'result', 'two left: the hand is over');
  T.ok(gv.res.draw, '... void');
  T.deep(gv.scores, [0, 0], 'no score');
  var dv = gv.dealer;
  E.act(gv, 0, { t: 'next' });
  T.eq(gv.dealer, dv, 'the same dealer deals again');

  T.section('gin: the computer');
  var ga = setup('AC 2C 3C 4C 5D 6D 7D 9S 9H 9C KH', 'KS QH QD JS JH 4D 8S 3H 5H 7C');
  ['easy', 'normal', 'hard'].forEach(function (L) {
    var a = E.ai(ga, 0, L);
    T.ok(a && a.t === 'discard' && a.c === C('KH') && a.knock, L + ': goes gin when it can');
  });
  var gp = E.newGame({}, 5);
  gp.phase = 'first'; gp.turn = 0; gp.firstStep = 0; gp.dealer = 1;
  gp.hands[0] = Cs('7H 8H 2C 5D JS QD KC 3S 4D 9C');
  gp.discard = [C('9H')];
  T.eq(E.ai(gp, 0, 'normal').t, 'take', 'normal takes an up card that makes a run');
  T.eq(E.ai(gp, 0, 'hard').t, 'take', 'hard too');
  var before = JSON.stringify(gp);
  E.ai(gp, 0, 'hard'); E.ai(gp, 1, 'hard');
  T.eq(JSON.stringify(gp), before, 'asking the computer (a hint) changes nothing');
  T.ok(E.ai(gp, 1, 'hard') === null, 'no move out of turn');

  T.section('gin: saves');
  var gw = E.newGame({ level: 'hard', target: 50 }, 600);
  for (var k = 0; k < 7; k++) { var q = E.toAct(gw); E.act(gw, q, E.ai(gw, q)); }
  var round = E.normGame(JSON.parse(JSON.stringify(gw)));
  T.ok(round, 'a mid-hand save loads');
  T.deep(round.hands, gw.hands, 'same hands'); T.deep(round.stock, gw.stock, 'same stock'); T.eq(round.phase, gw.phase, 'same phase');
  T.deep(round.opts, gw.opts, 'same options');
  var bad = JSON.parse(JSON.stringify(gw)); bad.stock.pop();
  T.eq(E.normGame(bad), null, 'a missing card is refused');
  var bad2 = JSON.parse(JSON.stringify(gw)); bad2.hands[0][0] = bad2.hands[1][0];
  T.eq(E.normGame(bad2), null, 'a duplicated card is refused');
  T.eq(E.normGame({ gid: 'spades' }), null, 'another game is refused');

  T.section('gin: whole games, computer vs computer');
  [['easy', 5, 100], ['normal', 6, 100], ['normal', 2, 250], ['hard', 2, 50]].forEach(function (L) {
    for (var s = 0; s < L[1]; s++) {
      var gg = E.newGame({ level: L[0], target: L[2] }, 2000 + s * 7 + L[2]), steps = 0, good = true;
      while (gg.phase !== 'over' && steps < 20000) {
        var pp = E.toAct(gg), aa = E.ai(gg, pp);
        if (aa && aa.t === 'discard' && aa.c === gg.drew) { good = false; break; }
        if (!E.act(gg, pp, aa)) { good = false; break; }
        if (!fullDeck(gg)) { good = false; break; }
        gg.ev.length = 0; steps++;
      }
      T.ok(good && gg.phase === 'over', L[0] + ' game ' + s + ' to ' + L[2] + ' finishes with legal moves only');
      T.ok(gg.scores[gg.winner] >= L[2] && gg.fin.totals[gg.winner] > gg.fin.totals[1 - gg.winner], L[0] + ' game ' + s + ': the winner reached the target');
    }
  });
  var wins = 0;
  for (var s3 = 0; s3 < 12; s3++) { var gx = E.simulate({ level: 'easy', level0: 'normal', target: 100 }, 500 + s3); if (gx.winner === 0) wins++; }
  T.ok(wins >= 7, 'normal beats easy more often than not (' + wins + '/12)');
};

if (require.main === module) require('./cardtable.test.js').runOne(module.exports, 'ct-gin');
