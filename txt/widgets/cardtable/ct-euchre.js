/* Card Table — Euchre engine (DOM-free; loaded on demand by cardtable.js, unit-tested in node).
 * Four seats clockwise: 0 you (South), 1 West, 2 North (your partner), 3 East; teams 0+2 and
 * 1+3. A 24-card deck: 9 10 J Q K A of each suit, as cards 0..51 (suit = c / 13 | 0: 0 ♣,
 * 1 ♦, 2 ♠, 3 ♥; rank = c % 13: 7 = nine .. 12 = ace). ♣/♠ and ♦/♥ are the same-color pairs.
 *
 * Five cards each and one turned up. Round one, from the dealer's left: order the dealer to pick
 * it up (its suit becomes trump; the dealer discards one) or pass. Round two: name any other
 * suit or pass; with "stick the dealer" the dealer must name one, otherwise four passes throw
 * the hand in. The maker may go alone (the partner sits out). Trump ranks: the jack of trump
 * (right bower), the other jack of the same color (left bower — a trump, not its own suit),
 * then A K Q 10 9. Follow the suit led (the left bower follows trump). Makers taking 3 or 4
 * tricks score 1, all five 2 (4 alone); held under three they are euchred: 2 to the defenders.
 * First team to 10 wins.
 *
 * The computer: rates each possible trump by its expected tricks (bowers, trump length, off
 * aces, voids, where the up card goes), orders, calls or goes alone against level thresholds,
 * discards to make a void, tracks every card and void, and (hard) plays the last three tricks by
 * searching sampled deals for the other hands. */
(function () {
  'use strict';

  var GLYPH = ['♣', '♦', '♠', '♥'], RANKS = '23456789TJQKA';
  var LEVELS = ['easy', 'normal', 'hard'], TARGETS = [5, 7, 10, 11];
  var JACK = 9;

  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function num(a, b) { return a - b; }
  function cardStr(c) { return (rankOf(c) === 8 ? '10' : RANKS.charAt(rankOf(c))) + GLYPH[suitOf(c)]; }
  function isCard(c) { return typeof c === 'number' && c >= 0 && c < 52 && c === Math.floor(c) && c % 13 >= 7; }
  function deck24() { var d = []; for (var s = 0; s < 4; s++) for (var r = 7; r < 13; r++) d.push(s * 13 + r); return d; }
  function team(p) { return p & 1; }
  function partner(p) { return (p + 2) % 4; }
  function sameColor(s) { return s ^ 2; }
  // The suit a card belongs to once trump is known (the left bower is trump).
  function effSuit(c, trump) { return rankOf(c) === JACK && suitOf(c) === sameColor(trump) ? trump : suitOf(c); }
  function isRight(c, trump) { return rankOf(c) === JACK && suitOf(c) === trump; }
  function isLeft(c, trump) { return rankOf(c) === JACK && suitOf(c) === sameColor(trump); }
  // Strength in a trick (higher wins); -1 when it can't win (off-suit, not trump).
  function power(c, trump, led) {
    var s = effSuit(c, trump);
    if (s === trump) return isRight(c, trump) ? 200 : isLeft(c, trump) ? 199 : 100 + rankOf(c);
    if (s === led) return rankOf(c);
    return -1;
  }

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
    return { level: LEVELS.indexOf(o.level) >= 0 ? o.level : 'normal', target: TARGETS.indexOf(+o.target) >= 0 ? +o.target : 10, stick: o.stick == null ? true : !!o.stick };
  }
  function newGame(opts, seed) {
    var g = { v: 1, gid: 'euchre', opts: normOpts(opts), rs: seed | 0, scores: [0, 0], dealer: 0, handNo: 0, hist: [], winner: -1, best: { marches: 0, loners: 0, euchres: 0 }, ev: [] };
    g.dealer = Math.floor(rnd(g) * 4);
    deal(g);
    return g;
  }
  function deal(g) {
    var d = shuffle(function () { return rnd(g); }, deck24());
    g.hands = [0, 1, 2, 3].map(function (p) { return sortHand(d.slice(p * 5, p * 5 + 5), -1); });
    g.kitty = d.slice(20); g.up = g.kitty[0]; g.down = -1;
    g.trump = -1; g.maker = -1; g.alone = false; g.out = -1; g.round = 1; g.discarded = -1;
    g.tricks = [0, 0, 0, 0]; g.trick = []; g.trickNo = 0; g.played = [];
    g.voids = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    g.last = null; g.res = null; g.calls = [];
    g.phase = 'bid1'; g.turn = (g.dealer + 1) % 4;
    g.ev.push({ t: 'deal', dealer: g.dealer, up: g.up });
  }
  // Display order: by suit (trump last, its bowers on top), then rank.
  function sortHand(h, trump) {
    return h.slice().sort(function (a, b) {
      var sa = trump >= 0 ? effSuit(a, trump) : suitOf(a), sb = trump >= 0 ? effSuit(b, trump) : suitOf(b);
      var ka = sa === trump ? 10 : sa, kb = sb === trump ? 10 : sb;
      if (ka !== kb) return ka - kb;
      return (trump >= 0 ? power(a, trump, sa) : rankOf(a)) - (trump >= 0 ? power(b, trump, sb) : rankOf(b));
    });
  }
  function nextSeat(g, p) { var q = (p + 1) % 4; if (q === g.out) q = (q + 1) % 4; return q; }
  function legal(g, p) {
    if (g.phase !== 'play' || p !== g.turn) return [];
    var h = g.hands[p];
    if (!g.trick.length) return h.slice();
    var ls = effSuit(g.trick[0].c, g.trump), f = h.filter(function (c) { return effSuit(c, g.trump) === ls; });
    return f.length ? f : h.slice();
  }
  function trickWinner(trick, trump) {
    var led = effSuit(trick[0].c, trump), w = trick[0];
    for (var i = 1; i < trick.length; i++) if (power(trick[i].c, trump, led) > power(w.c, trump, led)) w = trick[i];
    return w;
  }
  function toAct(g) { return ['bid1', 'bid2', 'discard', 'play'].indexOf(g.phase) >= 0 ? g.turn : g.phase === 'result' ? 0 : -1; }
  function makeTrump(g, p, s, alone) {
    g.trump = s; g.maker = p; g.alone = !!alone; g.out = alone ? partner(p) : -1;
    g.hands = g.hands.map(function (h) { return sortHand(h, s); });
    g.ev.push({ t: 'trump', p: p, s: s, alone: g.alone, round: g.round });
  }
  function startPlay(g) {
    g.phase = 'play';
    g.turn = nextSeat(g, g.dealer);
    g.ev.push({ t: 'play-start' });
  }
  function act(g, p, a) {
    if (!a || typeof a !== 'object' || p < 0 || p > 3) return false;
    if (g.phase === 'bid1') {
      if (p !== g.turn) return false;
      if (a.t === 'pass') {
        g.calls.push({ p: p, t: 'pass', round: 1 });
        g.ev.push({ t: 'pass', p: p, round: 1 });
        if (p === g.dealer) { g.round = 2; g.phase = 'bid2'; g.down = g.up; g.turn = (g.dealer + 1) % 4; g.ev.push({ t: 'turned-down', c: g.up }); }
        else g.turn = (p + 1) % 4;
        return true;
      }
      if (a.t !== 'order') return false;
      g.calls.push({ p: p, t: 'order', round: 1, alone: !!a.alone });
      makeTrump(g, p, suitOf(g.up), a.alone);
      if (g.out === g.dealer) { startPlay(g); return true; }     // the dealer sits out: no pick-up
      g.hands[g.dealer] = sortHand(g.hands[g.dealer].concat([g.up]), g.trump);
      g.phase = 'discard'; g.turn = g.dealer;
      g.ev.push({ t: 'pickup', p: g.dealer, c: g.up });
      return true;
    }
    if (g.phase === 'discard') {
      if (p !== g.dealer || a.t !== 'discard') return false;
      var h = g.hands[p], i = h.indexOf(a.c);
      if (i < 0 || h.length !== 6) return false;
      h.splice(i, 1);
      g.discarded = a.c;
      g.ev.push({ t: 'discard', p: p });
      startPlay(g);
      return true;
    }
    if (g.phase === 'bid2') {
      if (p !== g.turn) return false;
      if (a.t === 'pass') {
        if (p === g.dealer && g.opts.stick) return false;
        g.calls.push({ p: p, t: 'pass', round: 2 });
        g.ev.push({ t: 'pass', p: p, round: 2 });
        if (p === g.dealer) {
          g.ev.push({ t: 'redeal' });
          g.hist.push({ d: [0, 0], redeal: true });
          g.dealer = (g.dealer + 1) % 4; g.handNo++;
          deal(g);
        } else g.turn = (p + 1) % 4;
        return true;
      }
      if (a.t !== 'call') return false;
      var s = Math.round(+a.s);
      if (!(s >= 0 && s <= 3) || s === suitOf(g.up)) return false;
      g.calls.push({ p: p, t: 'call', s: s, round: 2, alone: !!a.alone });
      makeTrump(g, p, s, a.alone);
      startPlay(g);
      return true;
    }
    if (g.phase === 'play') {
      if (a.t !== 'play' || legal(g, p).indexOf(a.c) < 0) return false;
      var c = a.c, hh = g.hands[p];
      hh.splice(hh.indexOf(c), 1);
      if (g.trick.length) { var ls = effSuit(g.trick[0].c, g.trump); if (effSuit(c, g.trump) !== ls) g.voids[p][ls] = 1; }
      g.trick.push({ p: p, c: c }); g.played.push(c);
      g.ev.push({ t: 'play', p: p, c: c });
      if (g.trick.length < (g.alone ? 3 : 4)) { g.turn = nextSeat(g, p); return true; }
      var w = trickWinner(g.trick, g.trump);
      g.tricks[w.p]++;
      g.last = { trick: g.trick.slice(), w: w.p, n: g.trickNo };
      g.trick = []; g.trickNo++; g.turn = w.p;
      g.ev.push({ t: 'trick', w: w.p, n: g.trickNo });
      if (g.trickNo === 5) scoreHand(g);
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
  // Points for the hand: { makers: team, took, pts, to: team, march, euchre, alone }
  function handPoints(tricks, maker, alone) {
    var m = team(maker), took = tricks[m] + tricks[m + 2], r = { makers: m, took: took, alone: !!alone, march: false, euchre: false, pts: 0, to: m };
    if (took >= 3) { r.march = took === 5; r.pts = took === 5 ? (alone ? 4 : 2) : 1; }
    else { r.euchre = true; r.pts = 2; r.to = 1 - m; }
    return r;
  }
  function scoreHand(g) {
    var r = handPoints(g.tricks, g.maker, g.alone);
    r.trump = g.trump; r.maker = g.maker; r.tricks = g.tricks.slice(); r.before = g.scores.slice();
    g.scores[r.to] += r.pts;
    r.after = g.scores.slice();
    g.res = r;
    var d = [0, 0]; d[r.to] = r.pts;
    g.hist.push({ d: d, maker: g.maker, trump: g.trump, alone: g.alone, took: r.took });
    if (r.to === 0) {
      if (r.march && r.makers === 0) g.best.marches++;
      if (r.alone && r.makers === 0 && g.maker === 0 && r.took >= 3) g.best.loners++;
      if (r.euchre) g.best.euchres++;
    }
    g.ev.push({ t: 'hand' });
    if (g.scores[r.to] >= g.opts.target) { g.winner = r.to; g.phase = 'over'; g.ev.push({ t: 'over', w: r.to }); }
    else g.phase = 'result';
  }

  // ---------------- the computer ----------------
  function lvl(level) {
    return {
      easy: { noise: 0.25, count: false, voids: false, order: 2.6, alone: 5.2, search: false },
      normal: { noise: 0.02, count: true, voids: false, order: 2.95, alone: 4.4, search: false },
      hard: { noise: 0, count: true, voids: true, order: 2.9, alone: 4.1, search: true }
    }[level] || null;
  }
  // Expected tricks for hand h if `trump` is trump (my own cards only).
  function strength(h, trump) {
    var t = 0, nT = 0, n = [0, 0, 0, 0], why = [];
    h.forEach(function (c) { var s = effSuit(c, trump); n[s]++; if (s === trump) nT++; });
    h.forEach(function (c) {
      var s = effSuit(c, trump), r = rankOf(c);
      if (s === trump) {
        if (isRight(c, trump)) { t += 0.95; why.push('right bower'); }
        else if (isLeft(c, trump)) { t += 0.8; why.push('left bower'); }
        else t += r === 12 ? 0.7 : r === 11 ? 0.52 : r === 10 ? 0.42 : r === 8 ? 0.35 : 0.3;
      } else if (r === 12) { t += n[s] <= 2 ? 0.7 : n[s] === 3 ? 0.55 : 0.4; why.push('A' + GLYPH[s]); }
      else if (r === 11 && n[s] >= 2 && h.indexOf(s * 13 + 12) >= 0) t += 0.3;
      else if (r === 11 && n[s] === 2) t += 0.12;
    });
    if (nT >= 2) for (var s = 0; s < 4; s++) if (s !== trump && n[s] === 0) { t += 0.3 * Math.min(nT - 1, 2); why.push('void in ' + GLYPH[s]); }
    if (nT >= 3) why.unshift(nT + ' trumps');
    return { t: t, nT: nT, why: why };
  }
  // The dealer's best discard once `trump` is set (from 6 cards).
  function bestDiscardFor(h, trump) {
    var n = [0, 0, 0, 0];
    h.forEach(function (c) { n[effSuit(c, trump)]++; });
    var best = null, bs = 1e9;
    h.forEach(function (c) {
      var s = effSuit(c, trump), r = rankOf(c), score;
      if (s === trump) score = 100 + power(c, trump, trump);
      else {
        score = r * 2;
        if (r === 12) score += 30;
        if (n[s] === 1 && r !== 12) score -= 12;      // throwing a singleton makes a void
        if (r === 11 && h.indexOf(s * 13 + 12) >= 0) score += 6;
      }
      if (score < bs) { bs = score; best = c; }
    });
    return best;
  }
  // Rating of ordering up / calling `trump` for seat p, counting where the up card goes.
  function rate(g, p, trump, round) {
    var h = g.hands[p], dealer = g.dealer, base;
    if (round === 1 && p === dealer) {
      var six = h.concat([g.up]), d = bestDiscardFor(six, trump);
      base = strength(six.filter(function (c) { return c !== d; }), trump);
    } else base = strength(h, trump);
    var t = base.t + 0.9;                                    // an average partner is worth about a trick
    if (round === 1) {
      var upv = isRight(g.up, trump) ? 0.9 : rankOf(g.up) === 12 ? 0.55 : 0.4;
      if (team(dealer) === team(p) && p !== dealer) t += upv * 0.8;
      else if (team(dealer) !== team(p)) t -= upv * 0.8;
    }
    return { t: t, own: base.t, nT: base.nT, why: base.why };
  }
  function aiBid(g, p, level) {
    var D = lvl(level), R = aiRng(g, p, 1);
    if (g.phase === 'bid1') {
      var s = suitOf(g.up), r = rate(g, p, s, 1), thr = D.order + (level === 'easy' ? (R() - 0.5) * 0.8 : 0);
      // late in a close game, the score nudges the threshold
      var me = team(p);
      if (level === 'hard' && g.scores[1 - me] >= g.opts.target - 2) thr -= 0.2;
      if (r.t >= thr) {
        var alone = r.own >= D.alone && r.nT >= 3;
        return { t: 'order', alone: alone, why: (p === g.dealer ? 'pick it up' : 'order it up') + ' — about ' + r.t.toFixed(1) + ' tricks with partner' + (r.why.length ? ' (' + r.why.slice(0, 3).join(', ') + ')' : '') };
      }
      return { t: 'pass', why: GLYPH[s] + ' is worth only about ' + r.t.toFixed(1) + ' tricks' };
    }
    if (g.phase === 'bid2') {
      var best = null;
      for (var su = 0; su < 4; su++) {
        if (su === suitOf(g.up)) continue;
        var rr = rate(g, p, su, 2);
        if (!best || rr.t > best.r.t) best = { s: su, r: rr };
      }
      var forced = p === g.dealer && g.opts.stick;
      var thr2 = D.order + (level === 'easy' ? (R() - 0.5) * 0.8 : 0.05);
      // second seat after a turned-down card: next (same color) is a classic call
      if (level !== 'easy' && team(p) !== team(g.dealer) && best.s === sameColor(suitOf(g.up))) thr2 -= 0.15;
      if (best.r.t >= thr2 || forced) {
        var al = best.r.own >= D.alone && best.r.nT >= 3;
        return { t: 'call', s: best.s, alone: al, why: (forced && best.r.t < thr2 ? 'stuck with the deal — ' : '') + 'call ' + GLYPH[best.s] + ', about ' + best.r.t.toFixed(1) + ' tricks' };
      }
      return { t: 'pass', why: 'no suit is strong enough' };
    }
    return null;
  }
  function goneSet(g, p, D) {
    var gone = {};
    g.hands[p].forEach(function (c) { gone[c] = 1; });
    if (D.count) g.played.forEach(function (c) { gone[c] = 1; });
    else g.trick.forEach(function (t) { gone[t.c] = 1; });
    if (p === g.dealer && g.discarded >= 0) gone[g.discarded] = 1;
    if (g.down >= 0) gone[g.down] = 1;
    return gone;
  }
  // Cards of effective suit s still out that beat c.
  function higherOut(g, gone, c) {
    var T = g.trump, s = effSuit(c, T), pc = power(c, T, s), n = 0;
    deck24().forEach(function (x) { if (!gone[x] && x !== c && effSuit(x, T) === s && power(x, T, s) > pc) n++; });
    return n;
  }
  function lowestBy(L, T, led) { return L.reduce(function (a, c) { return value(c, T, led) < value(a, T, led) ? c : a; }, L[0]); }
  function highestBy(L, T, led) { return L.reduce(function (a, c) { return value(c, T, led) > value(a, T, led) ? c : a; }, L[0]); }
  function value(c, T, led) { var p = power(c, T, led); return p >= 0 ? p + (effSuit(c, T) === T ? 50 : 0) : rankOf(c) - 20; }
  function aiPlay(g, p, level) {
    var L = legal(g, p);
    if (L.length <= 1) return { t: 'play', c: L[0], why: 'the only legal card' };
    var D = lvl(level), R = aiRng(g, p, 2);
    if (D.noise && R() < D.noise) return { t: 'play', c: L[Math.floor(R() * L.length)], why: 'a hunch' };
    if (D.search && g.hands[p].length <= 3) {
      var sc = searchPlay(g, p, L, R);
      if (sc) return { t: 'play', c: sc.c, why: 'looked ahead: about ' + sc.v.toFixed(1) + ' more tricks for us' };
    }
    var c = choose(g, p, L, D);
    return { t: 'play', c: c.c, why: c.why };
  }
  function choose(g, p, L, D) {
    var T = g.trump, me = team(p), pt = partner(p), gone = goneSet(g, p, D), h = g.hands[p], maker = team(g.maker) === me;
    var n = [0, 0, 0, 0];
    h.forEach(function (c) { n[effSuit(c, T)]++; });
    if (!g.trick.length) {
      var trumps = L.filter(function (c) { return effSuit(c, T) === T; });
      var bossT = trumps.filter(function (c) { return higherOut(g, gone, c) === 0; });
      if (maker && trumps.length >= 2 && bossT.length) return { c: highestBy(bossT, T, T), why: 'pull trumps with the top trump' };
      if (g.alone && g.maker === p && trumps.length && bossT.length) return { c: highestBy(bossT, T, T), why: 'alone: lead the boss trump' };
      var aces = L.filter(function (c) { return effSuit(c, T) !== T && higherOut(g, gone, c) === 0; });
      var safeA = aces.filter(function (c) { var s = effSuit(c, T); return !(D.voids && [1, 3].some(function (o) { var q = (p + o) % 4; return q !== g.out && g.voids[q][s] && !g.voids[q][T]; })); });
      if (safeA.length) return { c: safeA[0], why: 'cash the top card of the suit' };
      if (maker && trumps.length >= 3) return { c: highestBy(trumps, T, T), why: 'lead trump' };
      var off = L.filter(function (c) { return effSuit(c, T) !== T; });
      if (off.length) {
        off.sort(function (a, b) { return n[effSuit(a, T)] - n[effSuit(b, T)] || rankOf(a) - rankOf(b); });
        // defenders lead a singleton hoping partner wins and returns it for a ruff
        return { c: off[0], why: maker ? 'lead low from a short suit' : 'lead short so partner can win it' };
      }
      return { c: lowestBy(L, T, T), why: 'only trumps left' };
    }
    var led = effSuit(g.trick[0].c, T), w = trickWinner(g.trick, T), last = g.trick.length === (g.alone ? 3 : 4) - 1;
    var wins = L.filter(function (c) { return power(c, T, led) > power(w.c, T, led); });
    var loses = L.filter(function (c) { return wins.indexOf(c) < 0; });
    var partnerWinning = w.p === pt && pt !== g.out;
    if (partnerWinning) {
      var sure = last || higherOut(g, gone, w.c) === 0;
      if (sure || !wins.length) return { c: loses.length ? lowestBy(loses, T, led) : lowestBy(wins, T, led), why: 'partner has it' };
      // partner is winning low: take over only with a sure winner when it matters
      var sureMine = wins.filter(function (c) { return higherOut(g, gone, c) === 0; });
      if (sureMine.length && rankOf(w.c) < 11 && effSuit(w.c, T) !== T) return { c: lowestBy(sureMine, T, led), why: 'make sure of the trick' };
      return { c: loses.length ? lowestBy(loses, T, led) : lowestBy(wins, T, led), why: 'partner has it' };
    }
    if (wins.length) {
      if (last) return { c: lowestBy(wins, T, led), why: 'win it cheaply' };
      var safe = wins.filter(function (c) { return higherOut(g, gone, c) === 0; });
      if (safe.length) return { c: lowestBy(safe, T, led), why: 'a winner nobody can beat' };
      var following = effSuit(L[0], T) === led && L.every(function (c) { return effSuit(c, T) === led; });
      if (!following) {
        var tr = wins.filter(function (c) { return effSuit(c, T) === T; });
        // trump high enough to stand a chance against an over-trump
        if (tr.length) return { c: tr.length > 1 && g.trick.length === 1 ? highestBy(tr, T, led) : lowestBy(tr, T, led), why: 'trump it' };
      }
      return { c: g.trick.length === 1 ? lowestBy(wins, T, led) : highestBy(wins, T, led), why: g.trick.length === 1 ? 'second hand: win cheaply' : 'third hand high' };
    }
    // cannot win: throw the least useful card (keep trumps, make voids)
    var offL = loses.filter(function (c) { return effSuit(c, T) !== T; });
    var pool = offL.length ? offL : loses;
    pool = pool.slice().sort(function (a, b) {
      var sa = effSuit(a, T), sb = effSuit(b, T);
      return (sa === led ? 0 : n[sa]) - (sb === led ? 0 : n[sb]) || value(a, T, led) - value(b, T, led);
    });
    var follow2 = pool.filter(function (c) { return effSuit(c, T) === led; });
    return { c: follow2.length ? lowestBy(follow2, T, led) : pool[0], why: 'cannot win — throw low' };
  }
  // ---- hard: sampled deals + full search of the last tricks ----
  function sampleDeal(g, p, R) {
    var T = g.trump, mine = {}, gone = {}, others = [], need = {};
    g.hands[p].forEach(function (c) { mine[c] = 1; });
    g.played.forEach(function (c) { gone[c] = 1; });
    if (g.down >= 0) gone[g.down] = 1;
    if (p === g.dealer && g.discarded >= 0) gone[g.discarded] = 1;
    var pool = deck24().filter(function (c) { return !mine[c] && !gone[c]; });
    for (var q = 0; q < 4; q++) if (q !== p && q !== g.out) { others.push(q); need[q] = g.hands[q].length; }
    // everyone saw the dealer pick the up card: it is (almost surely) still in that hand
    var upKnown = g.round === 1 && g.trump === suitOf(g.up) && others.indexOf(g.dealer) >= 0 && pool.indexOf(g.up) >= 0 && need[g.dealer] > 0;
    for (var tries = 0; tries < 40; tries++) {
      var hands = {}, pinned = upKnown && tries < 30, k = Math.floor(R() * others.length);
      others.forEach(function (q) { hands[q] = []; });
      if (pinned) hands[g.dealer].push(g.up);
      var a = shuffle(R, pool.filter(function (c) { return !(pinned && c === g.up); }));
      for (var i = 0; i < a.length; i++) {
        var c = a[i];
        for (var j = 0; j < others.length; j++) {
          var qq = others[(j + k) % others.length];
          if (hands[qq].length < need[qq] && !g.voids[qq][effSuit(c, T)]) { hands[qq].push(c); k++; break; }
        }
      }
      if (others.every(function (q) { return hands[q].length === need[q]; })) return hands;
    }
    return null;
  }
  function dd(st, T, me, alpha, beta) {
    // st: {hands:{p:[...]}, trick:[], turn, out, tricksLeft, mine(count for team me)}
    var hands = st.hands, turn = st.turn, h = hands[turn];
    if (!h.length && !st.trick.length) return 0;
    var L;
    if (!st.trick.length) L = h;
    else { var led = effSuit(st.trick[0].c, T), f = h.filter(function (c) { return effSuit(c, T) === led; }); L = f.length ? f : h; }
    var maxing = team(turn) === me, best = maxing ? -1 : 99;
    for (var i = 0; i < L.length; i++) {
      var c = L[i];
      hands[turn] = h.filter(function (x) { return x !== c; });
      st.trick.push({ p: turn, c: c });
      var v, saveTurn = st.turn;
      if (st.trick.length === st.size) {
        var w = trickWinner(st.trick, T), tr = st.trick;
        st.trick = []; st.turn = w.p;
        v = (team(w.p) === me ? 1 : 0) + dd(st, T, me, alpha, beta);
        st.trick = tr;
      } else {
        var nx = (turn + 1) % 4;
        if (nx === st.out) nx = (nx + 1) % 4;
        st.turn = nx;
        v = dd(st, T, me, alpha, beta);
      }
      st.trick.pop(); st.turn = saveTurn; hands[turn] = h;
      if (maxing) { if (v > best) best = v; if (best > alpha) alpha = best; }
      else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  function searchPlay(g, p, L, R) {
    var N = 24, tot = {}, cnt = 0, me = team(p);
    L.forEach(function (c) { tot[c] = 0; });
    for (var s = 0; s < N; s++) {
      var hs = sampleDeal(g, p, R);
      if (!hs) continue;
      cnt++;
      L.forEach(function (c) {
        var hands = {};
        for (var q = 0; q < 4; q++) hands[q] = q === p ? g.hands[p].filter(function (x) { return x !== c; }) : (hs[q] || []).slice();
        var st = { hands: hands, trick: g.trick.concat([{ p: p, c: c }]), turn: p, out: g.out, size: g.alone ? 3 : 4 };
        var v;
        if (st.trick.length === st.size) { var w = trickWinner(st.trick, g.trump); st.trick = []; st.turn = w.p; v = (team(w.p) === me ? 1 : 0) + dd(st, g.trump, me, -1, 99); }
        else { var nx = (p + 1) % 4; if (nx === g.out) nx = (nx + 1) % 4; st.turn = nx; v = dd(st, g.trump, me, -1, 99); }
        tot[c] += v;
      });
    }
    if (!cnt) return null;
    var best = null;
    L.forEach(function (c) { var v = tot[c] / cnt; if (!best || v > best.v + 1e-9 || (Math.abs(v - best.v) < 1e-9 && value(c, g.trump, -1) < value(best.c, g.trump, -1))) best = { c: c, v: v }; });
    return best;
  }
  function ai(g, p, level) {
    level = LEVELS.indexOf(level) >= 0 ? level : g.opts.level;
    if (g.phase === 'result') return { t: 'next' };
    if (p !== g.turn) return null;
    if (g.phase === 'bid1' || g.phase === 'bid2') return aiBid(g, p, level);
    if (g.phase === 'discard') { var c = bestDiscardFor(g.hands[p], g.trump); return { t: 'discard', c: c, why: 'the least useful card' + (effSuit(c, g.trump) !== g.trump && g.hands[p].filter(function (x) { return effSuit(x, g.trump) === effSuit(c, g.trump); }).length === 1 ? ' (makes a void)' : '') }; }
    if (g.phase === 'play') return aiPlay(g, p, level);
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
      if (!o || typeof o !== 'object' || o.gid !== 'euchre') return null;
      if (['bid1', 'bid2', 'discard', 'play', 'result', 'over'].indexOf(o.phase) < 0) return null;
      var g = JSON.parse(JSON.stringify(o));
      g.opts = normOpts(o.opts); g.ev = []; g.rs = int(o.rs, 1) | 0;
      g.scores = [0, 1].map(function (i) { return Math.max(0, int(o.scores && o.scores[i], 0)); });
      g.dealer = int(o.dealer, 0) & 3; g.turn = int(o.turn, 0) & 3; g.handNo = Math.max(0, int(o.handNo, 0));
      g.trump = int(o.trump, -1); g.maker = int(o.maker, -1); g.out = int(o.out, -1); g.alone = !!o.alone;
      if (g.trump > 3 || g.trump < -1) return null;
      var all = [];
      for (var p = 0; p < 4; p++) { var h = cardList(o.hands && o.hands[p], 6); if (!h) return null; g.hands[p] = h; all = all.concat(h); }
      var kitty = cardList(o.kitty, 4);
      if (!kitty || !isCard(o.up)) return null;
      g.trick = (Array.isArray(o.trick) ? o.trick : []).map(function (t) { return { p: int(t && t.p, 0) & 3, c: t && t.c }; });
      if (g.trick.some(function (t) { return !isCard(t.c); })) return null;
      var played = cardList(o.played, 24);
      if (!played) return null;
      g.played = played;
      var everything = all.concat(played);
      if (!cardList(everything, 24)) return null;
      g.tricks = [0, 1, 2, 3].map(function (q) { return Math.max(0, int(o.tricks && o.tricks[q], 0)); });
      g.trickNo = Math.max(0, Math.min(5, int(o.trickNo, 0)));
      g.voids = [0, 1, 2, 3].map(function (q) { return [0, 1, 2, 3].map(function (s) { return o.voids && o.voids[q] && o.voids[q][s] ? 1 : 0; }); });
      if (g.phase === 'play' && (g.trump < 0 || g.maker < 0)) return null;
      if (g.phase === 'play') {
        var size = g.alone ? 3 : 4, lead = g.trick.length ? g.trick[0].p : g.turn;
        if (g.trick.length >= size) return null;
        if (g.out >= 0 && g.hands[g.out].length && g.trick.some(function (t) { return t.p === g.out; })) return null;
        if (g.turn === g.out) return null;
        for (p = 0; p < 4; p++) {
          if (p === g.out) continue;
          var pl = g.trick.some(function (t) { return t.p === p; }) ? 1 : 0;
          if (g.hands[p].length !== 5 - g.trickNo - pl) return null;
        }
        void lead;
      }
      if ((g.phase === 'result' || g.phase === 'over') && !g.res) return null;
      if (g.phase === 'over' && g.winner !== 0 && g.winner !== 1) return null;
      g.best = { marches: int(o.best && o.best.marches, 0), loners: int(o.best && o.best.loners, 0), euchres: int(o.best && o.best.euchres, 0) };
      g.hist = Array.isArray(o.hist) ? o.hist.slice(-300) : [];
      g.calls = Array.isArray(o.calls) ? o.calls.slice(0, 8) : [];
      return g;
    } catch (e) { return null; }
  }
  function summary(g) { return 'Us ' + g.scores[0] + ' · Them ' + g.scores[1] + ' · to ' + g.opts.target; }
  function result(g) {
    return { over: g.phase === 'over', won: g.winner === 0, my: g.scores[0], opp: g.scores[1], margin: g.scores[0] - g.scores[1],
      rec: { marches: g.best.marches, loners: g.best.loners, euchres: g.best.euchres } };
  }
  function simulate(opts, seed, maxSteps) {
    var g = newGame(opts, seed), n = 0;
    while (g.phase !== 'over' && n < (maxSteps || 100000)) {
      var p = toAct(g), lv = opts && opts.levels ? opts.levels[p] : null, a = ai(g, p, lv);
      if (!act(g, p, a)) throw new Error('illegal euchre action ' + JSON.stringify(a) + ' in ' + g.phase);
      g.ev.length = 0; n++;
    }
    return g;
  }

  var E = {
    id: 'euchre', name: 'Euchre', seats: 4, LEVELS: LEVELS, TARGETS: TARGETS,
    suitOf: suitOf, rankOf: rankOf, cardStr: cardStr, team: team, partner: partner, effSuit: effSuit, power: power, isRight: isRight, isLeft: isLeft, sameColor: sameColor,
    normOpts: normOpts, newGame: newGame, toAct: toAct, act: act, ai: ai, legal: legal, trickWinner: trickWinner, sortHand: sortHand,
    handPoints: handPoints, strength: strength, bestDiscardFor: bestDiscardFor, deck24: deck24, normGame: normGame, summary: summary, result: result, simulate: simulate, mkRng: mkRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (typeof window !== 'undefined') { window.__ctGames = window.__ctGames || {}; window.__ctGames.euchre = E; }
})();
