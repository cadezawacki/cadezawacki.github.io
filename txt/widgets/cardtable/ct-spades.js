/* Card Table — Spades engine (DOM-free; loaded on demand by cardtable.js, unit-tested in node).
 * Four seats clockwise: 0 you (South), 1 West, 2 North (your partner), 3 East; teams 0+2 and
 * 1+3. Cards 0..51 (suit = c / 13 | 0: 0 ♣, 1 ♦, 2 ♠, 3 ♥; rank = c % 13, 12 = ace).
 *
 * Thirteen cards each; from the dealer's left everyone bids the tricks they expect, or nil
 * (none). With the blind-nil option a player may bid blind nil before looking at the cards.
 * The dealer's left leads; follow suit if you can, otherwise play anything; spades are always
 * trump and may not be led until one has been played (broken) unless you hold only spades.
 * Scoring per team: making the contract (the two bids, nils excluded) pays 10 a trick bid and 1
 * a trick over (a "bag"); falling short costs 10 a trick bid. Nil pays 100 (blind 200) or costs
 * as much; a failed nil's tricks do not help the partner's bid but count as bags. Every 10 bags
 * cost 100. First team to the target (500) wins; if both pass it the higher score wins.
 *
 * The computer: counts sure and likely tricks to bid (nil when the hand is low and covered),
 * tracks every card played and who is void in what (hard), leads its winners and long suits,
 * covers a nil partner, attacks a nil opponent, trumps in when needed and ducks to dodge bags
 * once the contract is safe. */
(function () {
  'use strict';

  var GLYPH = ['♣', '♦', '♠', '♥'], RANKS = '23456789TJQKA';
  var LEVELS = ['easy', 'normal', 'hard'], TARGETS = [250, 300, 500];
  var SP = 2;

  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function num(a, b) { return a - b; }
  function cardStr(c) { return (rankOf(c) === 8 ? '10' : RANKS.charAt(rankOf(c))) + GLYPH[suitOf(c)]; }
  function isCard(c) { return typeof c === 'number' && c >= 0 && c < 52 && c === Math.floor(c); }
  function deck52() { var d = []; for (var i = 0; i < 52; i++) d.push(i); return d; }
  function team(p) { return p & 1; }
  function partner(p) { return (p + 2) % 4; }

  function mkRng(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rnd(g) {
    g.rs = (g.rs + 0x6D2B79F5) | 0;
    var t = Math.imul(g.rs ^ (g.rs >>> 15), 1 | g.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(rand, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function aiRng(g, p, salt) { return mkRng((g.rs ^ Math.imul(p + 1, 0x9E3779B1) ^ Math.imul(salt + 7, 0x85EBCA6B) ^ (g.played.length * 131)) | 0); }

  // ---------------- rules ----------------
  function normOpts(o) {
    o = o && typeof o === 'object' ? o : {};
    return { level: LEVELS.indexOf(o.level) >= 0 ? o.level : 'normal', target: TARGETS.indexOf(+o.target) >= 0 ? +o.target : 500, blindNil: !!o.blindNil };
  }
  function newGame(opts, seed) {
    var g = { v: 1, gid: 'spades', opts: normOpts(opts), rs: seed | 0, scores: [0, 0], bags: [0, 0], dealer: 0, handNo: 0, hist: [], winner: -1, best: { nils: 0, bids: 0, sets: 0 }, ev: [] };
    g.dealer = Math.floor(rnd(g) * 4);
    deal(g);
    return g;
  }
  function deal(g) {
    var d = shuffle(function () { return rnd(g); }, deck52());
    g.hands = [0, 1, 2, 3].map(function (p) { return d.slice(p * 13, p * 13 + 13).sort(num); });
    g.bids = [null, null, null, null]; g.blind = [false, false, false, false];
    g.looked = [0, 1, 2, 3].map(function () { return !g.opts.blindNil; });
    g.tricks = [0, 0, 0, 0]; g.trick = []; g.trickNo = 0; g.broken = false; g.played = [];
    g.voids = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    g.last = null; g.res = null;
    g.phase = 'bid'; g.turn = (g.dealer + 1) % 4;
    g.ev.push({ t: 'deal', dealer: g.dealer });
  }
  function legal(g, p) {
    if (g.phase !== 'play' || p !== g.turn) return [];
    var h = g.hands[p];
    if (!g.trick.length) {
      if (!g.broken) { var o = h.filter(function (c) { return suitOf(c) !== SP; }); if (o.length) return o; }
      return h.slice();
    }
    var ls = suitOf(g.trick[0].c), f = h.filter(function (c) { return suitOf(c) === ls; });
    return f.length ? f : h.slice();
  }
  function beats(c, w) { return suitOf(c) === suitOf(w) ? c > w : suitOf(c) === SP; }
  function trickWinner(trick) {
    var w = trick[0];
    for (var i = 1; i < trick.length; i++) if (beats(trick[i].c, w.c)) w = trick[i];
    return w;
  }
  function toAct(g) { return g.phase === 'bid' || g.phase === 'play' ? g.turn : g.phase === 'result' ? 0 : -1; }
  function act(g, p, a) {
    if (!a || typeof a !== 'object' || p < 0 || p > 3) return false;
    if (g.phase === 'bid') {
      if (a.t === 'look') { if (g.looked[p]) return false; g.looked[p] = true; return true; }
      if (p !== g.turn || a.t !== 'bid') return false;
      var n = Math.round(+a.n);
      if (!isFinite(n) || n < 0 || n > 13) return false;
      if (a.blind) { if (!g.opts.blindNil || g.looked[p] || n !== 0) return false; g.blind[p] = true; }
      g.looked[p] = true;
      g.bids[p] = n;
      g.ev.push({ t: 'bid', p: p, n: n, blind: !!a.blind });
      if (g.bids.every(function (b) { return b !== null; })) { g.phase = 'play'; g.turn = (g.dealer + 1) % 4; g.ev.push({ t: 'play-start' }); }
      else g.turn = (p + 1) % 4;
      return true;
    }
    if (g.phase === 'play') {
      if (a.t !== 'play' || legal(g, p).indexOf(a.c) < 0) return false;
      var c = a.c, h = g.hands[p];
      h.splice(h.indexOf(c), 1);
      if (g.trick.length) { var ls = suitOf(g.trick[0].c); if (suitOf(c) !== ls) { g.voids[p][ls] = 1; } }
      g.trick.push({ p: p, c: c }); g.played.push(c);
      g.ev.push({ t: 'play', p: p, c: c });
      if (suitOf(c) === SP && !g.broken) { g.broken = true; g.ev.push({ t: 'broken', p: p }); }
      if (g.trick.length < 4) { g.turn = (p + 1) % 4; return true; }
      var w = trickWinner(g.trick);
      g.tricks[w.p]++;
      g.last = { trick: g.trick.slice(), w: w.p, n: g.trickNo };
      g.trick = []; g.trickNo++; g.turn = w.p;
      g.ev.push({ t: 'trick', w: w.p, n: g.trickNo });
      if (g.trickNo === 13) scoreHand(g);
      return true;
    }
    if (g.phase === 'result') {
      if (a.t !== 'next') return false;
      g.dealer = (g.dealer + 1) % 4; g.handNo++;
      deal(g);
      return true;
    }
    return false;
  }
  // One team's score for the hand: { bid, took, made, nils: [{p, ok, blind, pts}], contract, bags, penalty, pts }
  function teamScore(bids, blind, tricks, t, bagsBefore) {
    var seats = [t, t + 2], r = { bid: 0, took: 0, made: true, nils: [], contract: 0, bags: 0, penalty: 0, pts: 0, nilTricks: 0 };
    seats.forEach(function (p) {
      if (bids[p] === 0) {
        var ok = tricks[p] === 0, v = blind[p] ? 200 : 100;
        r.nils.push({ p: p, ok: ok, blind: blind[p], pts: ok ? v : -v });
        r.pts += ok ? v : -v;
        r.nilTricks += tricks[p];
      } else { r.bid += bids[p]; r.took += tricks[p]; }
    });
    if (r.bid > 0) {
      if (r.took >= r.bid) { r.contract = 10 * r.bid; r.bags = r.took - r.bid; }
      else { r.made = false; r.contract = -10 * r.bid; }
    }
    r.bags += r.nilTricks;
    r.pts += r.contract + r.bags;
    var tb = bagsBefore + r.bags;
    while (tb >= 10) { tb -= 10; r.penalty -= 100; }
    r.pts += r.penalty;
    r.bagsAfter = tb;
    return r;
  }
  function scoreHand(g) {
    var res = { teams: [0, 1].map(function (t) { return teamScore(g.bids, g.blind, g.tricks, t, g.bags[t]); }), bids: g.bids.slice(), blind: g.blind.slice(), tricks: g.tricks.slice(), before: g.scores.slice() };
    for (var t = 0; t < 2; t++) { g.scores[t] += res.teams[t].pts; g.bags[t] = res.teams[t].bagsAfter; }
    res.after = g.scores.slice();
    g.res = res;
    g.hist.push({ d: [res.teams[0].pts, res.teams[1].pts], bids: g.bids.slice(), tricks: g.tricks.slice(), blind: g.blind.slice() });
    var T0 = res.teams[0];
    T0.nils.forEach(function (n) { if (n.p === 0 && n.ok) g.best.nils++; });
    if (T0.made && T0.bid > 0) g.best.bids = Math.max(g.best.bids, T0.bid);
    if (!res.teams[1].made && res.teams[1].bid > 0) g.best.sets++;
    g.ev.push({ t: 'hand' });
    var T = g.opts.target, s = g.scores;
    if ((s[0] >= T || s[1] >= T) && s[0] !== s[1]) { g.winner = s[0] > s[1] ? 0 : 1; g.phase = 'over'; g.ev.push({ t: 'over', w: g.winner }); }
    else g.phase = 'result';
  }

  // ---------------- the computer ----------------
  function lvl(level) {
    return {
      easy: { noise: 0.28, count: false, voids: false },
      normal: { noise: 0.03, count: true, voids: false },
      hard: { noise: 0, count: true, voids: true }
    }[level] || { noise: 0.03, count: true, voids: false };
  }
  function bySuitCount(h) { var n = [0, 0, 0, 0]; h.forEach(function (c) { n[suitOf(c)]++; }); return n; }
  // Expected tricks for a hand (with spades trump) and a short reason.
  function estimate(h) {
    var n = bySuitCount(h), t = 0, why = [];
    var sp = h.filter(function (c) { return suitOf(c) === SP; }).sort(function (a, b) { return b - a; }), ns = sp.length;
    var hasA = sp.indexOf(SP * 13 + 12) >= 0, hasK = sp.indexOf(SP * 13 + 11) >= 0, hasQ = sp.indexOf(SP * 13 + 10) >= 0, hasJ = sp.indexOf(SP * 13 + 9) >= 0;
    var honors = 0;
    if (hasA) { t += 1; honors++; }
    if (hasK) { t += ns >= 2 ? 0.95 : 0.4; honors++; }
    if (hasQ) { t += ns >= 3 ? 0.8 : ns === 2 ? 0.3 : 0.1; honors++; }
    if (hasJ && ns >= 4) { t += 0.4; honors++; }
    var longS = Math.max(0, ns - Math.max(3, honors));
    t += longS * 0.85;
    if (hasA || hasK || hasQ) why.push('top spades');
    if (ns >= 4) why.push(ns + ' spades');
    var spare = Math.max(0, ns - honors - longS);
    for (var s = 0; s < 4; s++) {
      if (s === SP) continue;
      var L = n[s], A = h.indexOf(s * 13 + 12) >= 0, K = h.indexOf(s * 13 + 11) >= 0, Q = h.indexOf(s * 13 + 10) >= 0;
      if (A) t += L <= 5 ? 0.95 : 0.7;
      if (K) t += A ? (L >= 2 && L <= 5 ? 0.85 : 0.4) : (L >= 2 && L <= 4 ? 0.55 : L === 1 ? 0.1 : 0.3);
      if (Q) t += A && K && L >= 3 ? 0.45 : (A || K) && L >= 3 ? 0.3 : L >= 3 && L <= 4 ? 0.15 : 0;
      if (A || K) why.push('high ' + GLYPH[s]);
      if (spare > 0) {
        if (L === 0) { var r1 = Math.min(spare, 1.6); t += r1 * 0.8; spare -= r1; why.push('void in ' + GLYPH[s]); }
        else if (L === 1 && !A) { t += Math.min(spare, 1) * 0.5; spare -= 1; }
        else if (L === 2 && !A && !K) { t += Math.min(spare, 1) * 0.2; spare -= 0.5; }
      }
    }
    return { t: t, why: why };
  }
  // How risky a nil is (0 = perfectly safe). Covered low cards are safe; high cards, short
  // suits with honors and spade honors are dangerous.
  function nilRisk(h) {
    var n = bySuitCount(h), r = 0;
    h.forEach(function (c) {
      var s = suitOf(c), rk = rankOf(c), L = n[s];
      if (s === SP) { if (rk >= 9) r += rk >= 11 ? 6 : 2.5; else if (rk >= 6) r += 0.8; }
      else {
        var lower = h.filter(function (x) { return suitOf(x) === s && rankOf(x) < rk; }).length;
        if (rk >= 11) r += lower >= 3 ? 1.2 : 3.5;
        else if (rk >= 9) r += lower >= 2 ? 0.5 : 1.6;
        else if (rk >= 6) r += lower >= 1 ? 0.15 : 0.6;
        if (L >= 6) r += 0.3;
      }
    });
    if (n[SP] >= 4) r += (n[SP] - 3) * 1.2;
    return r;
  }
  function aiBid(g, p, level) {
    var D = lvl(level), R = aiRng(g, p, 1), me = team(p), pt = partner(p), pb = g.bids[pt], us = g.scores[me], them = g.scores[1 - me];
    if (g.opts.blindNil && !g.looked[p] && level !== 'easy' && them - us >= 200 && pb !== 0 && R() < 0.5) return { t: 'bid', n: 0, blind: true, why: 'far behind — a blind nil for 200' };
    var h = g.hands[p], est = estimate(h), e = est.t;
    var risk = nilRisk(h), nilOk = pb !== 0 && e < 2.2 && risk < (level === 'hard' ? 3.2 : 2.4);
    if (level === 'hard' && pb != null && pb >= 4) nilOk = nilOk || (pb !== 0 && e < 1.8 && risk < 4);
    if (nilOk && level !== 'easy') return { t: 'bid', n: 0, why: 'a low, well-covered hand — nil' };
    var bid;
    if (level === 'easy') bid = Math.max(1, Math.round(e + (R() - 0.5) * 2));
    else {
      bid = Math.round(e - (level === 'hard' ? 0.05 : 0.15));
      if (level === 'hard') {
        // bags piling up: bid a little fuller; behind late in the game: stretch
        if (g.bags[me] >= 7) bid = Math.round(e + 0.25);
        var T = g.opts.target;
        if (them >= T - 120 && them > us) bid = Math.round(e + 0.35);
        // the four bids rarely make more than 13
        var sum = 0;
        g.bids.forEach(function (b, q) { if (b != null && q !== p) sum += b; });
        if (pb == null && g.bids.filter(function (b) { return b != null; }).length === 2 && sum + bid > 13) bid = Math.max(1, 13 - sum);
      }
      bid = Math.max(1, bid);
    }
    bid = Math.min(13, bid);
    return { t: 'bid', n: bid, why: 'about ' + e.toFixed(1) + ' tricks' + (est.why.length ? ': ' + est.why.slice(0, 3).join(', ') : '') };
  }
  // What `p` treats as already gone (played) — easy players only see the current trick.
  function goneSet(g, p, D) {
    var gone = {};
    g.hands[p].forEach(function (c) { gone[c] = 1; });
    if (D.count) g.played.forEach(function (c) { gone[c] = 1; });
    else g.trick.forEach(function (t) { gone[t.c] = 1; });
    return gone;
  }
  function higherOut(gone, c) { var n = 0, top = suitOf(c) * 13 + 12; for (var x = c + 1; x <= top; x++) if (!gone[x]) n++; return n; }
  function lowest(L) { return L.reduce(function (a, c) { return rankOf(c) < rankOf(a) || (rankOf(c) === rankOf(a) && suitOf(a) === SP && suitOf(c) !== SP) ? c : a; }, L[0]); }
  function highest(L) { return L.reduce(function (a, c) { return rankOf(c) > rankOf(a) ? c : a; }, L[0]); }
  function nonSp(L) { var o = L.filter(function (c) { return suitOf(c) !== SP; }); return o.length ? o : L; }
  // Seats still to play after p in this trick.
  function after(g, p) { var o = [], n = 4 - g.trick.length - 1; for (var i = 1; i <= n; i++) o.push((p + i) % 4); return o; }
  // Is card c (winning the trick now) likely to hold against the seats still to play?
  function holds(g, p, c, gone, D) {
    var rest = after(g, p).filter(function (q) { return team(q) !== team(p); });
    if (!rest.length) return true;
    var s = suitOf(c), ls = g.trick.length ? suitOf(g.trick[0].c) : s;
    if (s !== SP) {
      if (higherOut(gone, c) > 0) return false;
      if (D.voids && rest.some(function (q) { return g.voids[q][s] && !g.voids[q][SP]; })) return false;
      if (!D.voids && g.played.filter(function (x) { return suitOf(x) === s; }).length >= 7) return false;
      return true;
    }
    return higherOut(gone, c) === 0 || (D.voids && rest.every(function (q) { return g.voids[q][SP]; }));
  }
  function aiPlay(g, p, level) {
    var L = legal(g, p);
    if (L.length <= 1) return { t: 'play', c: L[0], why: 'the only legal card' };
    var D = lvl(level), R = aiRng(g, p, 2);
    if (D.noise && R() < D.noise) return { t: 'play', c: L[Math.floor(R() * L.length)], why: 'a hunch' };
    var c = choose(g, p, L, D);
    return { t: 'play', c: c.c, why: c.why };
  }
  function choose(g, p, L, D) {
    var me = team(p), pt = partner(p), gone = goneSet(g, p, D), h = g.hands[p];
    var bids = g.bids, iNil = bids[p] === 0, ptNil = bids[pt] === 0 && g.tricks[pt] === 0;
    var opps = [(p + 1) % 4, (p + 3) % 4], oppNil = opps.filter(function (q) { return bids[q] === 0 && g.tricks[q] === 0; });
    var myBid = (bids[p] || 0) + (bids[pt] || 0), myTook = (bids[p] ? g.tricks[p] : 0) + (bids[pt] ? g.tricks[pt] : 0);
    var need = myBid - myTook;
    var oBid = (bids[opps[0]] || 0) + (bids[opps[1]] || 0), oTook = (bids[opps[0]] ? g.tricks[opps[0]] : 0) + (bids[opps[1]] ? g.tricks[opps[1]] : 0);
    var oNeed = oBid - oTook, left = 13 - g.trickNo;
    // bags: once our contract is in and theirs is out of reach (or safe), stop taking tricks
    var duck = need <= 0 && (oNeed <= 0 || oNeed > left) && !ptNil && !oppNil.length;
    var cnt = bySuitCount(h);
    if (!g.trick.length) return lead(g, p, L, D, gone, { iNil: iNil, ptNil: ptNil, oppNil: oppNil, need: need, duck: duck, cnt: cnt });
    var ls = suitOf(g.trick[0].c), w = trickWinner(g.trick), last = g.trick.length === 3;
    var winners = L.filter(function (c) { return beats(c, w.c); }), losers = L.filter(function (c) { return !beats(c, w.c); });
    var following = suitOf(L[0]) === ls && L.every(function (c) { return suitOf(c) === ls; });
    if (iNil) {
      if (losers.length) return { c: highest(following ? losers : dumpOrder(losers)), why: 'nil: stay under the trick' };
      return { c: following ? highest(winners) : lowest(winners), why: 'nil: forced to win — use the biggest card' };
    }
    if (ptNil && g.trick.some(function (t) { return t.p === pt; })) {
      // partner (nil) has played: if partner is winning, take the trick over them
      if (w.p === pt) { if (winners.length) return { c: highest(winners), why: 'cover the nil partner' }; }
      else return { c: losers.length ? lowestLoser(losers, following, cnt) : lowest(winners), why: 'partner is safe — play low' };
    } else if (ptNil) {
      // partner still to play: win big so partner can duck
      if (winners.length) return { c: highest(winners), why: 'protect the nil partner' };
    }
    if (oppNil.length) {
      var nq = oppNil[0], nilPlayed = g.trick.some(function (t) { return t.p === nq; });
      if (nilPlayed && w.p === nq && losers.length) return { c: highest(following ? losers : dumpOrder(losers)), why: 'let the nil bidder take it' };
      if (!nilPlayed && losers.length && following) return { c: lowest(losers), why: 'stay low under the nil bidder' };
    }
    var partnerWins = w.p === pt && (last || holds(g, p, w.c, gone, D));
    if (partnerWins || duck) {
      if (losers.length) return { c: lowestLoser(losers, following, cnt, duck), why: partnerWins ? 'partner has it' : 'contract made — dodge bags' };
      return { c: lowest(winners), why: 'forced to win' };
    }
    if (winners.length) {
      var cheap = lowest(winners);
      if (last) return { c: cheap, why: 'win it cheaply' };
      var safe = winners.filter(function (c) { return holds(g, p, c, gone, D); });
      if (safe.length) return { c: lowest(safe), why: 'a winner that holds' };
      if (!following) {
        // trumping: go high enough to beat over-trumps when spades are scarce
        var sp = winners.filter(function (c) { return suitOf(c) === SP; });
        if (sp.length) return { c: lowest(sp), why: 'trump it' };
      }
      // second hand low, third hand high
      if (g.trick.length === 1) return { c: rankOf(w.c) >= 9 ? cheap : (losers.length ? lowest(losers) : cheap), why: 'second hand low' };
      return { c: highest(winners), why: 'third hand high' };
    }
    return { c: lowestLoser(losers, following, cnt), why: 'cannot win — throw low' };
  }
  function dumpOrder(L) {
    // when void: throw the highest card of a side suit (nil players shed danger)
    var side = L.filter(function (c) { return suitOf(c) !== SP; });
    return side.length ? side : L;
  }
  function lowestLoser(losers, following, cnt, duck) {
    if (following) return duck ? highest(losers) : lowest(losers);
    // sluff: a low card from the shortest side suit (to make a void), never a spade if avoidable
    var side = losers.filter(function (c) { return suitOf(c) !== SP; });
    if (!side.length) return lowest(losers);
    if (duck) return highest(side);
    side.sort(function (a, b) { return cnt[suitOf(a)] - cnt[suitOf(b)] || rankOf(a) - rankOf(b); });
    return side[0];
  }
  function lead(g, p, L, D, gone, k) {
    var h = g.hands[p], cnt = k.cnt;
    if (k.iNil) {
      var lo = L.slice().sort(function (a, b) { return rankOf(a) - rankOf(b); });
      var nsp = lo.filter(function (c) { return suitOf(c) !== SP; });
      return { c: (nsp.length ? nsp : lo)[0], why: 'nil: lead the lowest card' };
    }
    var bosses = L.filter(function (c) { return higherOut(gone, c) === 0; });
    var safeBoss = bosses.filter(function (c) {
      if (suitOf(c) === SP) return true;
      if (!D.voids) return g.trickNo < 5;
      return ![1, 3].some(function (o) { var q = (p + o) % 4; return g.voids[q][suitOf(c)] && !g.voids[q][SP]; });
    });
    if (k.ptNil && safeBoss.length) return { c: highest(safeBoss), why: 'lead winners to protect the nil partner' };
    if (k.oppNil.length) {
      var nq = k.oppNil[0];
      var low = L.filter(function (c) { return !(D.voids && g.voids[nq][suitOf(c)]) && suitOf(c) !== SP; });
      if (low.length) return { c: lowest(low), why: 'lead low to catch the nil bidder' };
    }
    if (k.duck) return { c: lowest(nonSp(L)), why: 'contract made — lead low' };
    var spades = h.filter(function (c) { return suitOf(c) === SP; });
    var topSp = spades.filter(function (c) { return higherOut(gone, c) === 0; });
    if (k.need > 0 && safeBoss.length) {
      var side = safeBoss.filter(function (c) { return suitOf(c) !== SP; });
      if (side.length) return { c: highest(side), why: 'cash a winner' };
      if (topSp.length && L.indexOf(topSp[0]) >= 0 && spades.length >= 3) return { c: highest(topSp), why: 'draw trumps with the top spade' };
    }
    // lead a singleton to set up a ruff (normal+), otherwise low from the longest side suit
    var sides = L.filter(function (c) { return suitOf(c) !== SP; });
    if (sides.length) {
      if (spades.length >= 2) {
        var single = sides.filter(function (c) { return cnt[suitOf(c)] === 1 && rankOf(c) < 11; });
        if (single.length) return { c: single[0], why: 'short suit — hoping to trump it later' };
      }
      var long = sides.slice().sort(function (a, b) { return cnt[suitOf(b)] - cnt[suitOf(a)] || rankOf(a) - rankOf(b); });
      var pick = long[0];
      // do not lead away from a king-high (or queen) suit if another suit will do
      var noHonor = sides.filter(function (c) { var s = suitOf(c); return !h.some(function (x) { return suitOf(x) === s && (rankOf(x) === 11 || rankOf(x) === 10) && higherOut(gone, x) > 0; }); });
      if (noHonor.length) { noHonor.sort(function (a, b) { return cnt[suitOf(b)] - cnt[suitOf(a)] || rankOf(a) - rankOf(b); }); pick = noHonor[0]; }
      return { c: pick, why: 'lead low from a long suit' };
    }
    return { c: k.need > 0 ? highest(L) : lowest(L), why: 'only spades left' };
  }
  function ai(g, p, level) {
    level = LEVELS.indexOf(level) >= 0 ? level : g.opts.level;
    if (g.phase === 'result') return { t: 'next' };
    if (g.phase === 'bid') return p === g.turn ? aiBid(g, p, level) : null;
    if (g.phase === 'play') return p === g.turn ? aiPlay(g, p, level) : null;
    return null;
  }

  // ---------------- saves, results ----------------
  function cardList(a, max) {
    if (!Array.isArray(a) || a.length > max) return null;
    var seen = {};
    for (var i = 0; i < a.length; i++) { if (!isCard(a[i]) || seen[a[i]]) return null; seen[a[i]] = 1; }
    return a.slice();
  }
  function int(x, d) { x = Math.round(+x); return isFinite(x) ? x : d; }
  function normGame(o) {
    try {
      if (!o || typeof o !== 'object' || o.gid !== 'spades') return null;
      if (['bid', 'play', 'result', 'over'].indexOf(o.phase) < 0) return null;
      var g = JSON.parse(JSON.stringify(o));
      g.opts = normOpts(o.opts); g.ev = []; g.rs = int(o.rs, 1) | 0;
      g.scores = [0, 1].map(function (i) { return int(o.scores && o.scores[i], 0); });
      g.bags = [0, 1].map(function (i) { return Math.max(0, Math.min(9, int(o.bags && o.bags[i], 0))); });
      g.dealer = int(o.dealer, 0) & 3; g.turn = int(o.turn, 0) & 3; g.handNo = Math.max(0, int(o.handNo, 0));
      g.trickNo = Math.max(0, Math.min(13, int(o.trickNo, 0)));
      var all = [], i;
      for (var p = 0; p < 4; p++) { var h = cardList(o.hands && o.hands[p], 13); if (!h) return null; g.hands[p] = h.sort(num); all = all.concat(h); }
      var tr = Array.isArray(o.trick) ? o.trick : [];
      if (tr.length > 3) return null;
      g.trick = tr.map(function (t) { return { p: int(t && t.p, 0) & 3, c: t && t.c }; });
      g.trick.forEach(function (t) { all.push(t.c); });
      var played = cardList(o.played, 52);
      if (!played) return null;
      var inTrick = g.trick.map(function (t) { return t.c; });
      var past = played.filter(function (c) { return inTrick.indexOf(c) < 0; });
      if (!cardList(all.concat(past), 52) || all.length + past.length !== 52) return null;
      if (past.length !== g.trickNo * 4) return null;
      g.bids = [0, 1, 2, 3].map(function (q) { var b = o.bids && o.bids[q]; return b == null ? null : Math.max(0, Math.min(13, int(b, 0))); });
      g.blind = [0, 1, 2, 3].map(function (q) { return !!(o.blind && o.blind[q]); });
      g.looked = [0, 1, 2, 3].map(function (q) { return !!(o.looked ? o.looked[q] : true); });
      g.tricks = [0, 1, 2, 3].map(function (q) { return Math.max(0, int(o.tricks && o.tricks[q], 0)); });
      g.voids = [0, 1, 2, 3].map(function (q) { return [0, 1, 2, 3].map(function (s) { return o.voids && o.voids[q] && o.voids[q][s] ? 1 : 0; }); });
      g.broken = !!o.broken;
      if (g.phase === 'play') {
        if (g.bids.some(function (b) { return b === null; })) return null;
        var lead = g.trick.length ? g.trick[0].p : g.turn;
        for (i = 0; i < g.trick.length; i++) if (g.trick[i].p !== (lead + i) % 4) return null;
        if ((lead + g.trick.length) % 4 !== g.turn) return null;
        for (p = 0; p < 4; p++) { var pl = g.trick.some(function (t) { return t.p === p; }) ? 1 : 0; if (g.hands[p].length !== 13 - g.trickNo - pl) return null; }
      }
      if (g.phase === 'bid' && (g.trickNo || g.hands.some(function (h) { return h.length !== 13; }))) return null;
      if ((g.phase === 'result' || g.phase === 'over') && !g.res) return null;
      if (g.phase === 'over' && g.winner !== 0 && g.winner !== 1) return null;
      g.best = { nils: int(o.best && o.best.nils, 0), bids: int(o.best && o.best.bids, 0), sets: int(o.best && o.best.sets, 0) };
      g.hist = Array.isArray(o.hist) ? o.hist.slice(-200) : [];
      return g;
    } catch (e) { return null; }
  }
  function summary(g) { return 'Us ' + g.scores[0] + ' · Them ' + g.scores[1] + ' · to ' + g.opts.target; }
  function result(g) {
    return { over: g.phase === 'over', won: g.winner === 0, my: g.scores[0], opp: g.scores[1], margin: g.scores[0] - g.scores[1],
      rec: { bestScore: g.winner === 0 ? g.scores[0] : 0, nils: g.best.nils, bestBid: g.best.bids, sets: g.best.sets } };
  }
  function simulate(opts, seed, maxSteps) {
    var g = newGame(opts, seed), n = 0;
    while (g.phase !== 'over' && n < (maxSteps || 100000)) {
      var p = toAct(g), lv = opts && opts.levels ? opts.levels[p] : null, a = ai(g, p, lv);
      if (!act(g, p, a)) throw new Error('illegal spades action ' + JSON.stringify(a) + ' in ' + g.phase);
      g.ev.length = 0; n++;
    }
    return g;
  }

  var E = {
    id: 'spades', name: 'Spades', seats: 4, LEVELS: LEVELS, TARGETS: TARGETS, SP: SP,
    suitOf: suitOf, rankOf: rankOf, cardStr: cardStr, team: team, partner: partner,
    normOpts: normOpts, newGame: newGame, toAct: toAct, act: act, ai: ai, legal: legal, trickWinner: trickWinner, beats: beats,
    teamScore: teamScore, estimate: estimate, nilRisk: nilRisk, normGame: normGame, summary: summary, result: result, simulate: simulate, mkRng: mkRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (typeof window !== 'undefined') { window.__ctGames = window.__ctGames || {}; window.__ctGames.spades = E; }
})();
