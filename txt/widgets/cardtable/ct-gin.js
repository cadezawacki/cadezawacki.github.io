/* Card Table — Gin Rummy engine (DOM-free; loaded on demand by cardtable.js, unit-tested in node).
 * Two players: seat 0 (you) and seat 1 (the computer). Cards 0..51 (suit = c / 13 | 0, rank =
 * c % 13 with 12 = ace); in gin the ace is low only: A-2-3 is a run, Q-K-A is not. Deadwood
 * values: A 1, 2..10 at face, J Q K 10.
 *
 * Ten cards each; the first up card is offered to the non-dealer, then the dealer; if both
 * pass the non-dealer draws from the stock. A turn: draw (stock or the top discard), then
 * discard (not the card just taken from the pile). With deadwood 10 or less after the discard
 * you may knock; with none it is gin. The knocker's melds are laid out (best arrangement found
 * by search), the defender lays off on them (not after gin) and both deadwoods are compared:
 * knocker scores the difference; if the defender has as little or less it is an undercut —
 * the defender scores the difference + 25. Gin scores the defender's deadwood + 25. When the
 * stock is down to two cards and nobody knocks the hand is void. At the target (100 by
 * default): +100 game bonus, +25 a box for every hand won, a shutout doubles the winner.
 *
 * The computer: draws from the pile only for a meld (or a knock), discards by deadwood,
 * meld potential over the unseen cards (hard: a one-draw look-ahead) and safety — it remembers
 * what you picked up and what you threw. */
(function () {
  'use strict';

  var GLYPH = ['♣', '♦', '♠', '♥'], RANKS = '23456789TJQKA';
  var LEVELS = ['easy', 'normal', 'hard'], TARGETS = [50, 100, 150, 250];
  var GIN_BONUS = 25, UNDERCUT = 25, BOX = 25, GAME_BONUS = 100, KNOCK_MAX = 10;

  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function ord(c) { var r = c % 13; return r === 12 ? 1 : r + 2; }
  function val(c) { var o = ord(c); return o > 10 ? 10 : o; }
  function byOrd(a, b) { return ord(a) - ord(b) || suitOf(a) - suitOf(b); }
  function bySuit(a, b) { return suitOf(a) - suitOf(b) || ord(a) - ord(b); }
  function cardStr(c) { return (rankOf(c) === 8 ? '10' : RANKS.charAt(rankOf(c))) + GLYPH[suitOf(c)]; }
  function isCard(c) { return typeof c === 'number' && c >= 0 && c < 52 && c === Math.floor(c); }
  function deck52() { var d = []; for (var i = 0; i < 52; i++) d.push(i); return d; }
  function sumVal(cards) { var t = 0; for (var i = 0; i < cards.length; i++) t += val(cards[i]); return t; }
  function without(a, c) { var i = a.indexOf(c), o = a.slice(); if (i >= 0) o.splice(i, 1); return o; }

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
  function aiRng(g, p, salt) { return mkRng((g.rs ^ Math.imul(p + 1, 0x9E3779B1) ^ Math.imul(salt + 7, 0x85EBCA6B) ^ (g.turns * 7919)) | 0); }

  // ---------------- melds ----------------
  // Every possible meld inside `cards`: sets of 3 or 4 of a rank (and the 3-subsets of a
  // four), runs of 3+ in a suit (every sub-run of each unbroken stretch).
  function allMelds(cards) {
    var out = [], by = {}, su = [[], [], [], []];
    cards.forEach(function (c) { (by[ord(c)] = by[ord(c)] || []).push(c); su[suitOf(c)].push(c); });
    Object.keys(by).forEach(function (k) {
      var L = by[k];
      if (L.length >= 3) {
        out.push({ t: 'set', cards: L.slice() });
        if (L.length === 4) for (var i = 0; i < 4; i++) out.push({ t: 'set', cards: without(L, L[i]) });
      }
    });
    su.forEach(function (S) {
      S.sort(byOrd);
      var i = 0;
      while (i < S.length) {
        var j = i;
        while (j + 1 < S.length && ord(S[j + 1]) === ord(S[j]) + 1) j++;
        for (var a = i; a <= j; a++) for (var b = a + 2; b <= j; b++) out.push({ t: 'run', cards: S.slice(a, b + 1) });
        i = j + 1;
      }
    });
    return out;
  }
  // The arrangement with the least deadwood: { dw, melds: [[cards]], dead: [cards] }.
  function solve(hand) {
    var cards = hand.slice().sort(byOrd), n = cards.length, full = (1 << n) - 1;
    var idx = {}, i;
    for (i = 0; i < n; i++) idx[cards[i]] = i;
    var melds = allMelds(cards).map(function (m) { var mask = 0; m.cards.forEach(function (c) { mask |= 1 << idx[c]; }); return { cards: m.cards, mask: mask }; });
    var memo = new Int16Array(1 << n).fill(-1);
    function best(mask) {
      if (!mask) return 0;
      if (memo[mask] >= 0) return memo[mask];
      var b = 0;
      while (!(mask & (1 << b))) b++;
      var bit = 1 << b, r = val(cards[b]) + best(mask & ~bit);
      for (var k = 0; k < melds.length; k++) {
        var mm = melds[k].mask;
        if ((mm & bit) && (mm & mask) === mm) { var v = best(mask & ~mm); if (v < r) r = v; }
      }
      memo[mask] = r;
      return r;
    }
    var dw = best(full), mask = full, outM = [], dead = [];
    while (mask) {
      var b2 = 0;
      while (!(mask & (1 << b2))) b2++;
      var bit2 = 1 << b2, cur = best(mask), took = false;
      for (var k = 0; k < melds.length; k++) {
        var mm = melds[k].mask;
        if ((mm & bit2) && (mm & mask) === mm && best(mask & ~mm) === cur) { outM.push(melds[k].cards.slice()); mask &= ~mm; took = true; break; }
      }
      if (!took) { dead.push(cards[b2]); mask &= ~bit2; }
    }
    return { dw: dw, melds: outM, dead: dead };
  }
  function deadwood(hand) { return solve(hand).dw; }
  // Holding 11 cards: the best discard (never `keep`) and the deadwood left.
  function bestDiscard(hand, keep) {
    var best = null;
    for (var i = 0; i < hand.length; i++) {
      var c = hand[i];
      if (c === keep) continue;
      var d = deadwood(without(hand, c));
      if (!best || d < best.dw || (d === best.dw && val(c) > val(best.c))) best = { c: c, dw: d };
    }
    return best;
  }
  function meldKind(m) { return ord(m[0]) === ord(m[1]) ? 'set' : 'run'; }
  // Lay `cards` off on the knocker's melds (runs extend at either end, chained; a set takes its
  // fourth card). Returns { laid: [{c, m}], rest }.
  function layOffOnto(melds, cards) {
    var ms = melds.map(function (m) {
      if (meldKind(m) === 'set') return { t: 'set', o: ord(m[0]), n: m.length };
      var os = m.map(ord);
      return { t: 'run', s: suitOf(m[0]), lo: Math.min.apply(null, os), hi: Math.max.apply(null, os) };
    });
    var rest = cards.slice(), laid = [], changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < rest.length; i++) {
        var c = rest[i], o = ord(c), s = suitOf(c), at = -1;
        for (var k = 0; k < ms.length && at < 0; k++) if (ms[k].t === 'run' && ms[k].s === s && (o === ms[k].lo - 1 || o === ms[k].hi + 1)) at = k;
        for (k = 0; k < ms.length && at < 0; k++) if (ms[k].t === 'set' && ms[k].o === o && ms[k].n < 4) at = k;
        if (at < 0) continue;
        var M = ms[at];
        if (M.t === 'set') M.n++; else if (o === M.lo - 1) M.lo = o; else M.hi = o;
        laid.push({ c: c, m: at });
        rest.splice(i, 1); i--; changed = true;
      }
    }
    return { laid: laid, rest: rest };
  }
  // The defender's best: own melds plus lay-offs, the least deadwood left.
  function defend(kMelds, hand, allowLay) {
    var cards = hand.slice().sort(byOrd), melds = allMelds(cards), best = null;
    function evalChoice(chosen) {
      var used = {};
      chosen.forEach(function (m) { m.forEach(function (c) { used[c] = 1; }); });
      var left = cards.filter(function (c) { return !used[c]; });
      var r = allowLay ? layOffOnto(kMelds, left) : { laid: [], rest: left };
      var dw = sumVal(r.rest);
      if (!best || dw < best.dw || (dw === best.dw && chosen.length > best.melds.length)) best = { dw: dw, melds: chosen.map(function (m) { return m.slice(); }), laid: r.laid, dead: r.rest };
    }
    function rec(start, usedMask, chosen) {
      evalChoice(chosen);
      for (var k = start; k < melds.length; k++) {
        var m = melds[k].cards, clash = false;
        for (var i = 0; i < m.length; i++) if (usedMask[m[i]]) { clash = true; break; }
        if (clash) continue;
        m.forEach(function (c) { usedMask[c] = 1; });
        chosen.push(m);
        rec(k + 1, usedMask, chosen);
        chosen.pop();
        m.forEach(function (c) { usedMask[c] = 0; });
      }
    }
    rec(0, {}, []);
    return best;
  }
  // Settle a knock: who scores what.
  function settle(kHand, dHand) {
    var K = solve(kHand), gin = K.dw === 0, D = defend(K.melds, dHand, !gin);
    var r = { kMelds: K.melds, kDead: K.dead, kDw: K.dw, dMelds: D.melds, dDead: D.dead, dDw: D.dw, laid: D.laid.map(function (x) { return x.c; }), gin: gin, undercut: false, pts: 0, toKnocker: true };
    if (gin) r.pts = D.dw + GIN_BONUS;
    else if (D.dw > K.dw) r.pts = D.dw - K.dw;
    else { r.undercut = true; r.toKnocker = false; r.pts = K.dw - D.dw + UNDERCUT; }
    return r;
  }

  // ---------------- game ----------------
  function normOpts(o) {
    o = o && typeof o === 'object' ? o : {};
    return { level: LEVELS.indexOf(o.level) >= 0 ? o.level : 'normal', target: TARGETS.indexOf(+o.target) >= 0 ? +o.target : 100 };
  }
  function newGame(opts, seed) {
    var g = { v: 1, gid: 'gin', opts: normOpts(opts), rs: seed | 0, scores: [0, 0], boxes: [0, 0], dealer: 0, handNo: 0, hist: [], winner: -1, fin: null, best: { hand: 0, gins: 0, undercuts: 0 }, ev: [] };
    g.dealer = rnd(g) < 0.5 ? 0 : 1;
    deal(g);
    return g;
  }
  function deal(g) {
    var d = shuffle(function () { return rnd(g); }, deck52()), nd = 1 - g.dealer;
    g.hands = [];
    g.hands[nd] = d.slice(0, 10).sort(byOrd);
    g.hands[g.dealer] = d.slice(10, 20).sort(byOrd);
    g.discard = [d[20]];
    g.stock = d.slice(21);
    g.phase = 'first'; g.firstStep = 0; g.turn = nd; g.drew = -1; g.from = ''; g.stockOnly = false;
    g.picked = [[], []]; g.thrown = [[], []]; g.passedUp = [-1, -1]; g.turns = 0; g.res = null;
    g.ev.push({ t: 'deal', dealer: g.dealer });
  }
  function toAct(g) { return g.phase === 'first' || g.phase === 'draw' || g.phase === 'discard' ? g.turn : g.phase === 'result' ? 0 : -1; }
  function canKnock(g, p, c) {
    if (g.phase !== 'discard' || g.turn !== p || g.hands[p].length !== 11 || c === g.drew) return false;
    return deadwood(without(g.hands[p], c)) <= KNOCK_MAX;
  }
  function act(g, p, a) {
    if (!a || typeof a !== 'object' || (p !== 0 && p !== 1)) return false;
    var h = g.hands[p], top = g.discard[g.discard.length - 1];
    if (g.phase === 'first') {
      if (p !== g.turn) return false;
      if (a.t === 'take') {
        g.discard.pop(); h.push(top); h.sort(byOrd);
        g.drew = top; g.from = 'pile'; g.picked[p].push(top);
        g.phase = 'discard'; g.turns++;
        g.ev.push({ t: 'draw', p: p, from: 'pile', c: top });
        return true;
      }
      if (a.t === 'pass') {
        g.passedUp[p] = top;
        g.ev.push({ t: 'pass', p: p });
        if (g.firstStep === 0) { g.firstStep = 1; g.turn = g.dealer; }
        else { g.phase = 'draw'; g.turn = 1 - g.dealer; g.stockOnly = true; }
        return true;
      }
      return false;
    }
    if (g.phase === 'draw') {
      if (p !== g.turn || a.t !== 'draw') return false;
      var c;
      if (a.from === 'pile') {
        if (g.stockOnly || !g.discard.length) return false;
        c = g.discard.pop(); g.from = 'pile'; g.drew = c; g.picked[p].push(c);
      } else if (a.from === 'stock') {
        if (!g.stock.length) return false;
        c = g.stock.pop(); g.from = 'stock'; g.drew = -1;
      } else return false;
      g.stockOnly = false;
      h.push(c); h.sort(byOrd);
      g.phase = 'discard'; g.turns++;
      g.ev.push({ t: 'draw', p: p, from: g.from, c: c });
      return true;
    }
    if (g.phase === 'discard') {
      if (p !== g.turn || a.t !== 'discard' || h.indexOf(a.c) < 0 || h.length !== 11) return false;
      if (a.c === g.drew) return false;
      if (a.knock && !canKnock(g, p, a.c)) return false;
      g.hands[p] = without(h, a.c);
      g.discard.push(a.c); g.thrown[p].push(a.c);
      var pk = g.picked[p].indexOf(a.c);
      if (pk >= 0) g.picked[p].splice(pk, 1);
      g.drew = -1;
      g.ev.push({ t: 'discard', p: p, c: a.c, knock: !!a.knock });
      if (a.knock) { endHand(g, p); return true; }
      if (g.stock.length <= 2) {
        g.res = { draw: true }; g.phase = 'result'; g.hist.push({ draw: true });
        g.ev.push({ t: 'void' });
        return true;
      }
      g.turn = 1 - p; g.phase = 'draw';
      return true;
    }
    if (g.phase === 'result') {
      if (a.t !== 'next') return false;
      if (!g.res.draw) g.dealer = 1 - g.dealer;
      g.handNo++;
      deal(g);
      return true;
    }
    return false;
  }
  function endHand(g, k) {
    var d = 1 - k, r = settle(g.hands[k], g.hands[d]), w = r.toKnocker ? k : d;
    r.knocker = k; r.winner = w;
    g.scores[w] += r.pts; g.boxes[w]++;
    g.res = r;
    g.hist.push({ w: w, pts: r.pts, gin: r.gin, undercut: r.undercut, k: k });
    if (w === 0) { g.best.hand = Math.max(g.best.hand, r.pts); if (r.gin) g.best.gins++; if (r.undercut) g.best.undercuts++; }
    g.ev.push({ t: 'knock', p: k, gin: r.gin, undercut: r.undercut, w: w, pts: r.pts });
    if (g.scores[w] >= g.opts.target) {
      var l = 1 - w, shut = g.boxes[l] === 0;
      var tot = [g.scores[0] + g.boxes[0] * BOX, g.scores[1] + g.boxes[1] * BOX];
      tot[w] += GAME_BONUS;
      if (shut) tot[w] *= 2;
      g.fin = { w: w, shutout: shut, totals: tot, boxes: g.boxes.slice(), base: g.scores.slice() };
      g.winner = w; g.phase = 'over';
      g.ev.push({ t: 'over', w: w });
    } else g.phase = 'result';
  }

  // ---------------- the computer ----------------
  // What `p` can see: its hand and the discard pile; what it knows of the other hand: the
  // cards that player took from the pile (and has not thrown again).
  function unseenFor(g, p) {
    var known = {};
    g.hands[p].forEach(function (c) { known[c] = 1; });
    g.discard.forEach(function (c) { known[c] = 1; });
    g.picked[1 - p].forEach(function (c) { known[c] = 1; });
    return deck52().filter(function (c) { return !known[c]; });
  }
  // How useful `c` would be to the other player, from what it picked and threw.
  function danger(g, p, c) {
    var o = 1 - p, d = 0;
    g.picked[o].forEach(function (k) {
      if (ord(k) === ord(c)) d += 2.2;
      else if (suitOf(k) === suitOf(c)) { var df = Math.abs(ord(k) - ord(c)); if (df === 1) d += 2; else if (df === 2) d += 1; }
    });
    g.thrown[o].forEach(function (k) {
      if (ord(k) === ord(c)) d -= 0.7;
      else if (suitOf(k) === suitOf(c) && Math.abs(ord(k) - ord(c)) === 1) d -= 0.5;
    });
    if (g.passedUp[o] >= 0 && (ord(g.passedUp[o]) === ord(c))) d -= 0.4;
    // cards whose rank partners are mostly gone are safe
    var dead = 0;
    g.discard.forEach(function (k) { if (k !== c && ord(k) === ord(c)) dead++; });
    if (dead >= 2) d -= 0.5;
    return d;
  }
  // Cheap meld potential: pairs and near-runs among the cards kept, weighted by live outs.
  function potential(hand, unseenSet) {
    var p = 0;
    for (var i = 0; i < hand.length; i++) for (var j = i + 1; j < hand.length; j++) {
      var a = hand[i], b = hand[j];
      if (ord(a) === ord(b)) {
        for (var s = 0; s < 4; s++) { var x = s * 13 + rankOf(a); if (x !== a && x !== b && unseenSet[x]) p += 0.5; }
      } else if (suitOf(a) === suitOf(b)) {
        var lo = Math.min(ord(a), ord(b)), hi = Math.max(ord(a), ord(b)), sf = suitOf(a) * 13;
        var co = function (o) { return o >= 1 && o <= 13 ? sf + (o === 1 ? 12 : o - 2) : -1; };
        if (hi - lo === 1) { if (unseenSet[co(lo - 1)]) p += 0.5; if (unseenSet[co(hi + 1)]) p += 0.5; }
        else if (hi - lo === 2) { if (unseenSet[co(lo + 1)]) p += 0.5; }
      }
    }
    return p;
  }
  // One-draw look-ahead: the deadwood expected after the next stock card (and best discard).
  function lookahead(hand, unseen) {
    if (!unseen.length) return deadwood(hand);
    var tot = 0, now = deadwood(hand);
    for (var i = 0; i < unseen.length; i++) {
      var h2 = hand.concat([unseen[i]]), b = bestDiscard(h2, -1);
      tot += Math.min(now, b.dw);
    }
    return tot / unseen.length;
  }
  function chooseDiscard(g, p, level) {
    var h = g.hands[p], R = aiRng(g, p, 3), unseen = unseenFor(g, p), us = {};
    unseen.forEach(function (c) { us[c] = 1; });
    var cands = h.filter(function (c) { return c !== g.drew; }).map(function (c) {
      var rest = without(h, c), dw = deadwood(rest);
      return { c: c, rest: rest, dw: dw, s: dw };
    });
    if (level === 'easy') {
      cands.forEach(function (x) { x.s = x.dw + R() * 6; });
    } else {
      cands.forEach(function (x) { x.s = x.dw + 0.9 * danger(g, p, x.c) - 0.6 * potential(x.rest, us); });
      if (level === 'hard') {
        cands.sort(function (a, b) { return a.s - b.s; });
        var top = cands.slice(0, 4);
        top.forEach(function (x) { x.s = lookahead(x.rest, unseen) + 0.9 * danger(g, p, x.c) - 0.15 * potential(x.rest, us); });
        cands = top;
      }
    }
    cands.sort(function (a, b) { return a.s - b.s || val(b.c) - val(a.c); });
    return cands[0];
  }
  function wantsKnock(g, p, dw, level) {
    if (dw > KNOCK_MAX) return false;
    if (dw === 0) return true;
    if (level !== 'hard') return true;
    // later in the hand the other side has had time to shed deadwood: knock low or not at all
    var t = g.turns;
    if (t <= 10) return true;
    if (t <= 18) return dw <= 7 || g.stock.length <= 8;
    return dw <= 4 || g.stock.length <= 6;
  }
  function wantsPile(g, p, level) {
    var top = g.discard[g.discard.length - 1];
    if (top == null) return false;
    var h = g.hands[p], cur = deadwood(h), h2 = h.concat([top]), b = bestDiscard(h2, top);
    var s = solve(without(h2, b.c)), inMeld = s.melds.some(function (m) { return m.indexOf(top) >= 0; });
    if (level === 'easy') return b.dw < cur - 1 || inMeld;
    if (inMeld) return true;
    if (b.dw <= KNOCK_MAX && cur > KNOCK_MAX && level === 'hard') return true;
    return false;
  }
  function ai(g, p, level) {
    level = LEVELS.indexOf(level) >= 0 ? level : g.opts.level;
    if (g.phase === 'result') return { t: 'next' };
    if (p !== g.turn) return null;
    var top = g.discard[g.discard.length - 1];
    if (g.phase === 'first') return wantsPile(g, p, level) ? { t: 'take', why: cardStr(top) + ' fits a meld' } : { t: 'pass', why: cardStr(top) + ' does not help' };
    if (g.phase === 'draw') {
      if (!g.stockOnly && wantsPile(g, p, level)) return { t: 'draw', from: 'pile', why: cardStr(top) + ' fits a meld' };
      return { t: 'draw', from: 'stock', why: g.stockOnly ? 'both passed the up card' : 'the up card does not help' };
    }
    if (g.phase === 'discard') {
      var pick = chooseDiscard(g, p, level), R = aiRng(g, p, 4);
      if (level === 'easy' && R() < 0.2) {
        var dead = solve(without(g.hands[p], g.drew)).dead.filter(function (c) { return c !== g.drew; });
        if (dead.length) { var c = dead[Math.floor(R() * dead.length)]; pick = { c: c, dw: deadwood(without(g.hands[p], c)) }; }
      }
      var knock = wantsKnock(g, p, pick.dw, level);
      // knocking may favor a different discard: the lowest deadwood one
      if (!knock || pick.dw > 0) {
        var b = bestDiscard(g.hands[p], g.drew);
        if (b && b.dw <= KNOCK_MAX && wantsKnock(g, p, b.dw, level) && (b.dw < pick.dw || !knock)) { pick = { c: b.c, dw: b.dw }; knock = true; }
      }
      return { t: 'discard', c: pick.c, knock: knock, why: knock ? (pick.dw === 0 ? 'gin!' : 'knock with ' + pick.dw) : 'leaves ' + pick.dw + ' deadwood' };
    }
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
      if (!o || typeof o !== 'object' || o.gid !== 'gin') return null;
      if (['first', 'draw', 'discard', 'result', 'over'].indexOf(o.phase) < 0) return null;
      var g = JSON.parse(JSON.stringify(o));
      g.opts = normOpts(o.opts); g.ev = []; g.rs = int(o.rs, 1) | 0;
      g.scores = [0, 1].map(function (i) { return Math.max(0, int(o.scores && o.scores[i], 0)); });
      g.boxes = [0, 1].map(function (i) { return Math.max(0, int(o.boxes && o.boxes[i], 0)); });
      g.dealer = int(o.dealer, 0) & 1; g.turn = int(o.turn, 0) & 1; g.handNo = Math.max(0, int(o.handNo, 0)); g.turns = Math.max(0, int(o.turns, 0));
      var h0 = cardList(o.hands && o.hands[0], 11), h1 = cardList(o.hands && o.hands[1], 11), st = cardList(o.stock, 31), di = cardList(o.discard, 52);
      if (!h0 || !h1 || !st || !di) return null;
      var all = h0.concat(h1, st, di);
      if (!cardList(all, 52) || all.length !== 52) return null;
      var n0 = h0.length, n1 = h1.length;
      if (g.phase === 'discard') { if ((g.turn === 0 ? n0 : n1) !== 11 || (g.turn === 0 ? n1 : n0) !== 10) return null; }
      else if (n0 !== 10 || n1 !== 10) return null;
      g.picked = [0, 1].map(function (i) { return (cardList(o.picked && o.picked[i], 52) || []).filter(function (c) { return g.hands[i].indexOf(c) >= 0; }); });
      g.thrown = [0, 1].map(function (i) { return cardList(o.thrown && o.thrown[i], 52) || []; });
      g.passedUp = [0, 1].map(function (i) { var c = o.passedUp && o.passedUp[i]; return isCard(c) ? c : -1; });
      g.drew = isCard(o.drew) && g.hands[g.turn].indexOf(o.drew) >= 0 ? o.drew : -1;
      g.best = { hand: int(o.best && o.best.hand, 0), gins: int(o.best && o.best.gins, 0), undercuts: int(o.best && o.best.undercuts, 0) };
      g.hist = Array.isArray(o.hist) ? o.hist.slice(-200) : [];
      if ((g.phase === 'result' || g.phase === 'over') && (!g.res || typeof g.res !== 'object')) return null;
      if (g.phase === 'over' && (!g.fin || (g.winner !== 0 && g.winner !== 1))) return null;
      return g;
    } catch (e) { return null; }
  }
  function summary(g) { return 'You ' + g.scores[0] + ' · CPU ' + g.scores[1] + ' · to ' + g.opts.target; }
  function result(g) {
    var f = g.fin || { totals: g.scores };
    return { over: g.phase === 'over', won: g.winner === 0, my: f.totals[0], opp: f.totals[1], margin: f.totals[0] - f.totals[1],
      rec: { bestHand: g.best.hand, gins: g.best.gins, undercuts: g.best.undercuts, shutouts: g.fin && g.fin.shutout && g.winner === 0 ? 1 : 0 } };
  }
  function simulate(opts, seed, maxSteps) {
    var g = newGame(opts, seed), n = 0;
    while (g.phase !== 'over' && n < (maxSteps || 50000)) {
      var p = toAct(g), a = ai(g, p, p === 0 ? (opts && opts.level0) : null);
      if (!act(g, p, a)) throw new Error('illegal gin action ' + JSON.stringify(a) + ' in ' + g.phase);
      g.ev.length = 0; n++;
    }
    return g;
  }

  var E = {
    id: 'gin', name: 'Gin Rummy', seats: 2, LEVELS: LEVELS, TARGETS: TARGETS, KNOCK_MAX: KNOCK_MAX,
    GIN_BONUS: GIN_BONUS, UNDERCUT: UNDERCUT, BOX: BOX, GAME_BONUS: GAME_BONUS,
    suitOf: suitOf, rankOf: rankOf, ord: ord, val: val, cardStr: cardStr, byOrd: byOrd, bySuit: bySuit,
    allMelds: allMelds, solve: solve, deadwood: deadwood, bestDiscard: bestDiscard, layOffOnto: layOffOnto, defend: defend, settle: settle,
    normOpts: normOpts, newGame: newGame, toAct: toAct, act: act, ai: ai, canKnock: canKnock, danger: danger,
    normGame: normGame, summary: summary, result: result, simulate: simulate, mkRng: mkRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (typeof window !== 'undefined') { window.__ctGames = window.__ctGames || {}; window.__ctGames.gin = E; }
})();
