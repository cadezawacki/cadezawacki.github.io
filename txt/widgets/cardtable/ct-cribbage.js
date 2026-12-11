/* Card Table — Cribbage engine (DOM-free; loaded on demand by cardtable.js, unit-tested in node).
 * Two players: seat 0 (you) and seat 1 (the computer). Cards are 0..51: suit = c / 13 | 0
 * (0 ♣, 1 ♦, 2 ♠, 3 ♥), rank = c % 13 (0 = deuce .. 12 = ace); for cribbage the ace is low
 * (ordinal 1) and pip values are A = 1, 2..10, J Q K = 10.
 *
 * A hand: cut for the first deal (low card deals), six cards each, two from each go to the
 * dealer's crib, the non-dealer (pone) cuts the starter (a jack pays the dealer 2, "his heels").
 * Pegging from the pone: the count never passes 31; 15 and 31 score 2, pairs 2 / 6 / 12, runs
 * (any order, unbroken by the count) one per card; a player who cannot play says "go" and the
 * last to play takes 1 (2 at exactly 31), the count restarts with the other player; the last
 * card of all scores 1. Then the hands are counted with the starter — pone first, then dealer,
 * then the crib: fifteens 2 each, pairs, runs (multiplied), a four-card flush in hand (the crib
 * needs five) and nobs (the jack of the starter's suit). The first to the target (121, or 61)
 * wins at once, even mid-hand; under 91 (or 31) the loser is skunked.
 * Optional manual counting: you claim your own hands; with muggins off an undercount is simply
 * lost and an overcount is corrected.
 *
 * The computer: discards by expected value over every possible starter plus a crib estimate
 * (hard: a simulated crib table), and pegs with a sampled look-ahead (hard: plays out the rest
 * of the pegging against sampled hands for the opponent that fit every "go" said so far). */
(function () {
  'use strict';

  var GLYPH = ['♣', '♦', '♠', '♥'], RANKS = '23456789TJQKA';
  var LEVELS = ['easy', 'normal', 'hard'], TARGETS = [61, 121];
  var DEAL_JACK = 9;

  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function ord(c) { var r = c % 13; return r === 12 ? 1 : r + 2; }
  function val(c) { var o = ord(c); return o > 10 ? 10 : o; }
  function num(a, b) { return a - b; }
  function byOrd(a, b) { return ord(a) - ord(b) || suitOf(a) - suitOf(b); }
  function cardStr(c) { return (rankOf(c) === 8 ? '10' : RANKS.charAt(rankOf(c))) + GLYPH[suitOf(c)]; }
  function isCard(c) { return typeof c === 'number' && c >= 0 && c < 52 && c === Math.floor(c); }
  function deck52() { var d = []; for (var i = 0; i < 52; i++) d.push(i); return d; }

  // mulberry32: the deal advances g.rs; the computer's own randomness uses a local stream
  // seeded from the state, so a hint never changes what happens next.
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
  function aiRng(g, p, salt) { return mkRng((g.rs ^ Math.imul(p + 1, 0x9E3779B1) ^ Math.imul(salt + 7, 0x85EBCA6B) ^ (g.handNo * 977)) | 0); }

  // ---------------- hand counting ----------------
  // Itemized: [{k, cards, pts}] — k: fifteen, pair, pair royal, double pair royal, run, flush, nobs.
  function scoreHand(hand, starter, isCrib) {
    var cards = hand.slice(), items = [], i, n;
    if (isCard(starter)) cards.push(starter);
    n = cards.length;
    for (var m = 1; m < (1 << n); m++) {
      var s = 0, sub = [];
      for (i = 0; i < n; i++) if (m & (1 << i)) { s += val(cards[i]); sub.push(cards[i]); }
      if (s === 15) items.push({ k: 'fifteen', cards: sub.sort(byOrd), pts: 2 });
    }
    var by = {};
    cards.forEach(function (c) { (by[ord(c)] = by[ord(c)] || []).push(c); });
    for (var o = 1; o <= 13; o++) {
      var L = by[o];
      if (L && L.length >= 2) items.push({ k: L.length === 2 ? 'pair' : L.length === 3 ? 'pair royal' : 'double pair royal', cards: L.slice(), pts: L.length * (L.length - 1) });
    }
    o = 1;
    while (o <= 13) {
      if (!by[o]) { o++; continue; }
      var e = o;
      while (by[e + 1]) e++;
      var len = e - o + 1;
      if (len >= 3) {
        var combos = [[]];
        for (var x = o; x <= e; x++) {
          var nc = [];
          combos.forEach(function (cb) { by[x].forEach(function (c) { nc.push(cb.concat([c])); }); });
          combos = nc;
        }
        combos.forEach(function (cb) { items.push({ k: 'run', cards: cb, pts: len }); });
      }
      o = e + 1;
    }
    if (hand.length === 4) {
      var s0 = suitOf(hand[0]), fl = hand.every(function (c) { return suitOf(c) === s0; });
      if (fl) {
        if (isCard(starter) && suitOf(starter) === s0) items.push({ k: 'flush', cards: cards.slice(), pts: 5 });
        else if (!isCrib) items.push({ k: 'flush', cards: hand.slice(), pts: 4 });
      }
    }
    if (isCard(starter)) hand.forEach(function (c) { if (rankOf(c) === DEAL_JACK && suitOf(c) === suitOf(starter)) items.push({ k: 'nobs', cards: [c], pts: 1 }); });
    var total = 0;
    items.forEach(function (it) { total += it.pts; });
    return { items: items, total: total };
  }
  // The same total, fast (no item lists): used by the computer thousands of times a hand.
  var W = new Int32Array(16), CNT = new Int32Array(15);
  function points(hand, starter, isCrib) {
    var i, s, n = hand.length, v, o, pts = 0, hasS = starter >= 0;
    for (s = 1; s < 16; s++) W[s] = 0;
    W[0] = 1;
    for (i = 0; i < 15; i++) CNT[i] = 0;
    for (i = 0; i <= n; i++) {
      var c = i < n ? hand[i] : (hasS ? starter : -1);
      if (c < 0) break;
      v = val(c); o = ord(c); CNT[o]++;
      for (s = 15; s >= v; s--) W[s] += W[s - v];
    }
    pts += 2 * W[15];
    for (o = 1; o <= 13; o++) if (CNT[o] > 1) pts += CNT[o] * (CNT[o] - 1);
    o = 1;
    while (o <= 13) {
      if (!CNT[o]) { o++; continue; }
      var e = o, mult = CNT[o];
      while (CNT[e + 1]) { e++; mult *= CNT[e]; }
      if (e - o >= 2) pts += (e - o + 1) * mult;
      o = e + 1;
    }
    if (n === 4) {
      var s0 = suitOf(hand[0]);
      if (suitOf(hand[1]) === s0 && suitOf(hand[2]) === s0 && suitOf(hand[3]) === s0) {
        if (hasS && suitOf(starter) === s0) pts += 5; else if (!isCrib) pts += 4;
      }
    }
    if (hasS) for (i = 0; i < n; i++) if (rankOf(hand[i]) === DEAL_JACK && suitOf(hand[i]) === suitOf(starter)) pts += 1;
    return pts;
  }

  // ---------------- pegging ----------------
  // Score for the card just added to the current sequence (count already includes it).
  function pegScore(seq, count) {
    var items = [], n = seq.length, last = seq[n - 1], k = 1, i;
    if (count === 15) items.push({ k: 'fifteen', pts: 2 });
    if (count === 31) items.push({ k: 'thirty-one', pts: 2 });
    while (k < n && ord(seq[n - 1 - k]) === ord(last)) k++;
    if (k >= 2) items.push({ k: k === 2 ? 'pair' : k === 3 ? 'pair royal' : 'double pair royal', pts: k * (k - 1) });
    for (var L = n; L >= 3; L--) {
      var t = [];
      for (i = n - L; i < n; i++) t.push(ord(seq[i]));
      t.sort(num);
      var ok = true;
      for (i = 1; i < L; i++) if (t[i] !== t[i - 1] + 1) { ok = false; break; }
      if (ok) { items.push({ k: 'run', n: L, pts: L }); break; }
    }
    return items;
  }
  function sumPts(items) { var t = 0; for (var i = 0; i < items.length; i++) t += items[i].pts; return t; }
  // P: { h: [[], []] cards still to peg, seq: current sequence, count, go: [0, 0], last, turn }
  function pegCanPlay(P, p) { var h = P.h[p]; for (var i = 0; i < h.length; i++) if (P.count + val(h[i]) <= 31) return true; return false; }
  function pegLegal(P, p) { return P.h[p].filter(function (c) { return P.count + val(c) <= 31; }); }
  function pegReset(P) { P.seq = []; P.count = 0; P.go = [0, 0]; }
  function pegPlayCore(P, p, c) {
    var h = P.h[p];
    h.splice(h.indexOf(c), 1);
    P.seq.push(c); P.count += val(c); P.last = p;
    var items = pegScore(P.seq, P.count);
    if (P.count === 31) pegReset(P);
    P.turn = 1 - p;
    return items;
  }
  // Settles everything that needs no decision: a player out of cards (or who already said
  // go) is passed over, the end of a sequence pays "go", the last card pays 1. cb(p, pts, kind).
  // Returns 'wait' (P.turn must act) or 'done' (all cards pegged).
  function pegResolve(P, cb) {
    for (var guard = 0; guard < 40; guard++) {
      if (!P.h[0].length && !P.h[1].length) {
        if (P.count > 0) cb(P.last, 1, 'last card');
        pegReset(P);
        return 'done';
      }
      var t = P.turn, o = 1 - t;
      if (pegCanPlay(P, t)) return 'wait';
      if (P.h[t].length && !P.go[t]) return 'wait';     // t must say "go"
      if (pegCanPlay(P, o)) { P.turn = o; return 'wait'; }
      if (P.count > 0) cb(P.last, 1, 'go');
      pegReset(P);
      P.turn = 1 - P.last;
    }
    return 'wait';
  }
  function pClone(P) { return { h: [P.h[0].slice(), P.h[1].slice()], seq: P.seq.slice(), count: P.count, go: P.go.slice(), last: P.last, turn: P.turn }; }

  // ---------------- game ----------------
  function normOpts(o) {
    o = o && typeof o === 'object' ? o : {};
    return { level: LEVELS.indexOf(o.level) >= 0 ? o.level : 'normal', manual: !!o.manual, target: TARGETS.indexOf(+o.target) >= 0 ? +o.target : 121 };
  }
  function newGame(opts, seed) {
    var g = {
      v: 1, gid: 'cribbage', opts: normOpts(opts), rs: seed | 0, scores: [0, 0], back: [0, 0], dealer: 0, handNo: 0,
      phase: 'discard', winner: -1, skunk: 0, best: { hand: 0, crib: 0, peg: 0 }, ev: []
    };
    var d = shuffle(function () { return rnd(g); }, deck52()), i = 0, a, b;
    do { a = d[i++]; b = d[i++]; } while (ord(a) === ord(b));
    g.cutDeal = [a, b];
    g.dealer = ord(a) < ord(b) ? 0 : 1;
    deal(g);
    return g;
  }
  function deal(g) {
    var d = shuffle(function () { return rnd(g); }, deck52()), pone = 1 - g.dealer;
    g.hands = [];
    g.hands[pone] = d.slice(0, 6).sort(byOrd);
    g.hands[g.dealer] = d.slice(6, 12).sort(byOrd);
    g.deck = d.slice(12);
    g.discards = [null, null]; g.crib = []; g.starter = -1; g.peg = null; g.cnt = null;
    g.hl = { peg: [0, 0], hand: [0, 0], crib: 0, heels: 0 };
    g.phase = 'discard';
    g.ev.push({ t: 'deal', dealer: g.dealer });
  }
  function addPts(g, p, pts, items, kind) {
    if (pts <= 0 || g.phase === 'over') return false;
    var T = g.opts.target;
    g.back[p] = g.scores[p];
    g.scores[p] = Math.min(T, g.scores[p] + pts);
    g.ev.push({ t: 'score', p: p, pts: pts, items: items, kind: kind });
    if (kind === 'peg' || kind === 'go') g.hl.peg[p] += pts;
    if (g.scores[p] >= T) {
      var lo = g.scores[1 - p];
      g.phase = 'over'; g.winner = p;
      g.skunk = lo < T - 60 ? 2 : lo < T - 30 ? 1 : 0;
      g.ev.push({ t: 'over', w: p, skunk: g.skunk });
      return true;
    }
    return false;
  }
  function toAct(g) {
    if (g.phase === 'discard') return !g.discards[1] ? 1 : !g.discards[0] ? 0 : -1;
    if (g.phase === 'cut') return 1 - g.dealer;
    if (g.phase === 'peg') return g.peg.turn;
    if (g.phase === 'count') return 0;
    return -1;
  }
  function legalPlays(g, p) { return g.phase === 'peg' && g.peg.turn === p ? pegLegal(g.peg, p) : []; }
  function mustGo(g, p) { var P = g.peg; return g.phase === 'peg' && P.turn === p && P.h[p].length > 0 && !pegCanPlay(P, p) && !P.go[p]; }
  function act(g, p, a) {
    if (!a || typeof a !== 'object' || g.phase === 'over' || (p !== 0 && p !== 1)) return false;
    if (g.phase === 'discard') {
      if (a.t !== 'discard' || g.discards[p] || !Array.isArray(a.cards) || a.cards.length !== 2) return false;
      var x = a.cards[0], y = a.cards[1], h = g.hands[p];
      if (x === y || h.indexOf(x) < 0 || h.indexOf(y) < 0) return false;
      g.hands[p] = h.filter(function (c) { return c !== x && c !== y; });
      g.discards[p] = [x, y].sort(byOrd);
      g.ev.push({ t: 'discard', p: p });
      if (g.discards[0] && g.discards[1]) { g.crib = g.discards[0].concat(g.discards[1]).sort(byOrd); g.phase = 'cut'; }
      return true;
    }
    if (g.phase === 'cut') {
      if (a.t !== 'cut' || p !== 1 - g.dealer) return false;
      var k = 4 + Math.floor(rnd(g) * (g.deck.length - 8));
      g.starter = g.deck.splice(k, 1)[0];
      g.peg = { h: [g.hands[0].slice(), g.hands[1].slice()], seq: [], count: 0, go: [0, 0], last: -1, turn: 1 - g.dealer, played: [[], []], lastSeq: [], goInfo: [] };
      g.phase = 'peg';
      g.ev.push({ t: 'cut', c: g.starter });
      if (rankOf(g.starter) === DEAL_JACK) { g.hl.heels = 2; addPts(g, g.dealer, 2, [{ k: 'his heels', pts: 2 }], 'heels'); }
      return true;
    }
    if (g.phase === 'peg') {
      var P = g.peg;
      if (p !== P.turn) return false;
      if (a.t === 'go') {
        if (!mustGo(g, p)) return false;
        P.go[p] = 1; P.turn = 1 - p;
        P.goInfo.push({ p: p, count: P.count });
        g.ev.push({ t: 'go', p: p, count: P.count });
      } else if (a.t === 'play') {
        if (pegLegal(P, p).indexOf(a.c) < 0) return false;
        var seq = P.seq.concat([a.c]);
        var items = pegPlayCore(P, p, a.c), pts = sumPts(items);
        P.played[p].push(a.c);
        P.lastSeq = seq;
        g.ev.push({ t: 'play', p: p, c: a.c, count: P.count === 0 ? 31 : P.count, items: items, reset: P.count === 0 });
        if (pts) { g.best.peg = p === 0 ? Math.max(g.best.peg, pts) : g.best.peg; if (addPts(g, p, pts, items, 'peg')) return true; }
      } else return false;
      var st = pegResolve(P, function (q, n, kind) {
        if (g.phase === 'over') return;
        g.ev.push({ t: 'reset', why: kind, p: q });
        addPts(g, q, n, [{ k: kind, pts: n }], 'go');
      });
      if (g.phase === 'over') return true;
      if (st === 'done') { g.phase = 'count'; enterStep(g, 0); }
      return true;
    }
    if (g.phase === 'count') {
      var C = g.cnt;
      if (a.t === 'claim') {
        if (!C.need || p !== 0) return false;
        var n = Math.round(+a.n);
        if (!isFinite(n) || n < 0 || n > 29) return false;
        C.claim = n; C.got = Math.min(n, C.total); C.need = false;
        credit(g);
        return true;
      }
      if (a.t === 'next') {
        if (C.need) return false;
        if (C.step < 2) enterStep(g, C.step + 1);
        else { g.dealer = 1 - g.dealer; g.handNo++; deal(g); }
        return true;
      }
      return false;
    }
    return false;
  }
  function enterStep(g, step) {
    var pone = 1 - g.dealer, who = step === 0 ? pone : g.dealer, isCrib = step === 2;
    var cards = isCrib ? g.crib : g.hands[who], sc = scoreHand(cards, g.starter, isCrib);
    g.cnt = { step: step, who: who, crib: isCrib, cards: cards.slice(), items: sc.items, total: sc.total, need: who === 0 && g.opts.manual, claim: null, got: null };
    if (who === 0) { if (isCrib) g.best.crib = Math.max(g.best.crib, sc.total); else g.best.hand = Math.max(g.best.hand, sc.total); }
    g.ev.push({ t: 'count', step: step, who: who });
    if (!g.cnt.need) { g.cnt.got = sc.total; credit(g); }
  }
  function credit(g) {
    var C = g.cnt;
    if (C.crib) g.hl.crib = C.got; else g.hl.hand[C.who] = C.got;
    if (C.got > 0) addPts(g, C.who, C.got, [{ k: C.crib ? 'crib' : 'hand', pts: C.got }], C.crib ? 'crib' : 'hand');
  }

  // ---------------- the computer ----------------
  var CRIB = null;
  // Average crib (four cards + starter) when two cards of these ordinals are laid away and the
  // rest is random — simulated once with a fixed seed.
  function cribTable() {
    if (CRIB) return CRIB;
    var R = mkRng(20241208), t = [], a, b, k;
    for (a = 0; a <= 13; a++) t.push(new Float64Array(14));
    for (a = 1; a <= 13; a++) for (b = a; b <= 13; b++) {
      var c1 = (a === 1 ? 12 : a - 2), c2 = 13 + (b === 1 ? 12 : b - 2), pool = [];
      for (k = 0; k < 52; k++) if (k !== c1 && k !== c2) pool.push(k);
      var sum = 0, N = 320;
      for (var s = 0; s < N; s++) {
        for (k = 0; k < 3; k++) { var j = k + Math.floor(R() * (pool.length - k)), tmp = pool[k]; pool[k] = pool[j]; pool[j] = tmp; }
        sum += points([c1, c2, pool[0], pool[1]], pool[2], true);
      }
      t[a][b] = t[b][a] = sum / N;
    }
    CRIB = t;
    return t;
  }
  function twoCard(a, b) {
    var s = 0;
    if (val(a) + val(b) === 15) s += 2;
    if (ord(a) === ord(b)) s += 2;
    if (Math.abs(ord(a) - ord(b)) === 1) s += 1;
    if (ord(a) === 5) s += 1.5;
    if (ord(b) === 5) s += 1.5;
    return 4 + s;
  }
  function discardOptions(g, p, level) {
    var h = g.hands[p], mine = g.dealer === p, out = [], unseen = deck52().filter(function (c) { return h.indexOf(c) < 0; });
    var ct = level === 'hard' ? cribTable() : null;
    for (var i = 0; i < h.length; i++) for (var j = i + 1; j < h.length; j++) {
      var keep = h.filter(function (c, k) { return k !== i && k !== j; }), dis = [h[i], h[j]], hv, cv;
      if (level === 'easy') { hv = points(keep, -1, false); cv = 0; }
      else {
        hv = 0;
        for (var u = 0; u < unseen.length; u++) hv += points(keep, unseen[u], false);
        hv /= unseen.length;
        cv = ct ? ct[ord(dis[0])][ord(dis[1])] : twoCard(dis[0], dis[1]);
      }
      var ev = hv + (mine ? cv : -cv);
      if (level === 'hard') {
        // pegging: low cards (under five) are good to hold, and a pone wants a safe lead
        keep.forEach(function (c) { if (val(c) < 5) ev += mine ? 0.06 : 0.12; });
      }
      out.push({ cards: dis, keep: keep, ev: ev, hv: hv, cv: cv });
    }
    return out.sort(function (a, b) { return b.ev - a.ev; });
  }
  function aiDiscard(g, p, level) {
    var o = discardOptions(g, p, level), R = aiRng(g, p, 1), pick = o[0];
    if (level === 'easy' && R() < 0.35) pick = o[Math.floor(R() * o.length)];
    else if (level === 'normal' && R() < 0.15 && o.length > 1 && o[1].ev > o[0].ev - 0.4) pick = o[1];
    var mine = g.dealer === p;
    return {
      t: 'discard', cards: pick.cards.slice(),
      why: level === 'easy' ? 'keeps ' + pick.hv + ' in hand' : 'keeps about ' + pick.hv.toFixed(1) + ' on average' + (level === 'hard' ? ' · ' + (mine ? 'adds' : 'gives away') + ' about ' + pick.cv.toFixed(1) + ' in the crib' : '')
    };
  }
  // Cards a player cannot see: everything but its own hand (all six dealt), the starter and
  // the cards already pegged.
  function unseenFor(g, p) {
    var known = {}, P = g.peg;
    g.hands[p].forEach(function (c) { known[c] = 1; });
    (g.discards[p] || []).forEach(function (c) { known[c] = 1; });
    if (isCard(g.starter)) known[g.starter] = 1;
    P.played[0].concat(P.played[1]).forEach(function (c) { known[c] = 1; });
    return deck52().filter(function (c) { return !known[c]; });
  }
  function sampleHand(R, pool, k, minVal) {
    var ok = pool.filter(function (c) { return val(c) > minVal; });
    if (ok.length < k) ok = pool.slice();
    var a = ok.slice();
    for (var i = 0; i < k && i < a.length; i++) { var j = i + Math.floor(R() * (a.length - i)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, k);
  }
  // Perfect-information value of a pegging position for `me` (my points minus theirs).
  function pegValue(P, me, bonus) {
    var t = P.turn, acts = pegLegal(P, t), best = t === me ? -1e9 : 1e9, seen = {};
    if (!acts.length) acts = ['go'];
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i];
      if (a !== 'go') { if (seen[ord(a)]) continue; seen[ord(a)] = 1; }
      var Q = pClone(P), gain = 0;
      if (a === 'go') { Q.go[t] = 1; Q.turn = 1 - t; }
      else { var pts = sumPts(pegPlayCore(Q, t, a)); gain += t === me ? pts : -pts; }
      var st = pegResolve(Q, function (q, n) { gain += q === me ? n : -n; });
      var v = gain + (st === 'done' ? 0 : pegValue(Q, me, bonus));
      if (t === me ? v > best : v < best) best = v;
    }
    return best;
  }
  function pegHeuristic(P, c, mine) {
    var seq = P.seq.concat([c]), cnt = P.count + val(c), pts = sumPts(pegScore(seq, cnt)), s = pts;
    if (cnt !== 31) {
      if (cnt === 5 || cnt === 21) s -= 1.2;
      var need15 = 15 - cnt;
      if (need15 >= 1 && need15 <= 10) s -= need15 === 10 ? 0.9 : 0.35;
      var need31 = 31 - cnt;
      if (need31 >= 1 && need31 <= 10) s -= need31 === 10 ? 0.7 : 0.3;
      var twin = mine.filter(function (x) { return x !== c && ord(x) === ord(c); }).length;
      s += twin && cnt + val(c) <= 31 ? 0.35 : -0.3;
      if (P.seq.length) { var d = Math.abs(ord(c) - ord(P.seq[P.seq.length - 1])); if (d === 1 || d === 2) s -= 0.3; }
    }
    if (!P.seq.length) { if (val(c) < 5) s += 0.5; if (ord(c) === 5) s -= 1.5; }
    return { s: s, pts: pts };
  }
  function aiPeg(g, p, level) {
    var P = g.peg;
    if (mustGo(g, p)) return { t: 'go', why: 'no card fits under 31' };
    var L = pegLegal(P, p);
    if (!L.length) return null;
    var R = aiRng(g, p, 2 + P.played[0].length + P.played[1].length * 5), mine = P.h[p];
    if (L.length === 1) return { t: 'play', c: L[0], why: 'the only card that fits' };
    var scored = L.map(function (c) { var h = pegHeuristic(P, c, mine); return { c: c, s: h.s, pts: h.pts }; });
    var best;
    if (level === 'easy') {
      if (R() < 0.3) best = scored[Math.floor(R() * scored.length)];
      else scored.forEach(function (x) { x.s = x.pts + R() * 1.5; if (!best || x.s > best.s) best = x; });
    } else if (level === 'normal') {
      scored.forEach(function (x) { if (!best || x.s > best.s) best = x; });
    } else {
      var opp = 1 - p, pool = unseenFor(g, p), k = P.h[opp].length, minVal = 0, N = 28;
      P.goInfo.forEach(function (gi) { if (gi.p === opp) minVal = Math.max(minVal, 31 - gi.count); });
      // a go said in the current sequence still binds: its cards are all too big for that count
      var samples = [];
      for (var s = 0; s < N; s++) samples.push(sampleHand(R, pool, k, minVal));
      var seenO = {};
      scored.forEach(function (x) {
        if (seenO[ord(x.c)] != null) { x.s = seenO[ord(x.c)]; return; }
        var tot = 0;
        for (var i = 0; i < samples.length; i++) {
          var Q = pClone(P);
          Q.h[opp] = samples[i].slice();
          var pts = sumPts(pegPlayCore(Q, p, x.c)), gain = pts;
          var st = pegResolve(Q, function (q, n) { gain += q === p ? n : -n; });
          tot += gain + (st === 'done' ? 0 : pegValue(Q, p));
        }
        x.s = tot / samples.length + x.pts * 0.01;
        // pegging out wins the game outright
        if (g.scores[p] + x.pts >= g.opts.target) x.s += 100;
        seenO[ord(x.c)] = x.s;
      });
      scored.forEach(function (x) { if (!best || x.s > best.s) best = x; });
    }
    var why = best.pts ? 'scores ' + best.pts + ' now' : (!P.seq.length ? 'a safe lead' : 'keeps the count awkward for the other side');
    return { t: 'play', c: best.c, why: why };
  }
  function ai(g, p, level) {
    level = LEVELS.indexOf(level) >= 0 ? level : g.opts.level;
    if (g.phase === 'discard') return g.discards[p] ? null : aiDiscard(g, p, level);
    if (g.phase === 'cut') return { t: 'cut', why: 'cut the deck' };
    if (g.phase === 'peg') return aiPeg(g, p, level);
    if (g.phase === 'count') return g.cnt.need ? { t: 'claim', n: g.cnt.total, why: 'the hand is worth ' + g.cnt.total } : { t: 'next' };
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
      if (!o || typeof o !== 'object' || o.gid !== 'cribbage') return null;
      var PH = ['discard', 'cut', 'peg', 'count', 'over'];
      if (PH.indexOf(o.phase) < 0) return null;
      var g = JSON.parse(JSON.stringify(o));
      g.opts = normOpts(o.opts); g.ev = [];
      g.rs = int(o.rs, 1) | 0;
      g.scores = [0, 1].map(function (i) { return Math.max(0, Math.min(g.opts.target, int(o.scores && o.scores[i], 0))); });
      g.back = [0, 1].map(function (i) { return Math.max(0, Math.min(g.scores[i], int(o.back && o.back[i], 0))); });
      g.dealer = int(o.dealer, 0) & 1; g.handNo = Math.max(0, int(o.handNo, 0));
      g.winner = int(o.winner, -1); g.skunk = int(o.skunk, 0);
      g.best = { hand: int(o.best && o.best.hand, 0), crib: int(o.best && o.best.crib, 0), peg: int(o.best && o.best.peg, 0) };
      if (!g.hl || !Array.isArray(g.hl.peg)) g.hl = { peg: [0, 0], hand: [0, 0], crib: 0, heels: 0 };
      var h0 = cardList(o.hands && o.hands[0], 6), h1 = cardList(o.hands && o.hands[1], 6), deck = cardList(o.deck, 41);
      if (!h0 || !h1 || !deck) return null;
      var all = h0.concat(h1, deck), d0 = o.discards && o.discards[0] ? cardList(o.discards[0], 2) : null, d1 = o.discards && o.discards[1] ? cardList(o.discards[1], 2) : null;
      if (d0) all = all.concat(d0);
      if (d1) all = all.concat(d1);
      if (isCard(o.starter)) all.push(o.starter);
      if (!cardList(all, 52) || all.length !== 52) return null;
      g.discards = [d0, d1];
      var nd = (d0 ? 1 : 0) + (d1 ? 1 : 0);
      if (g.phase === 'discard') { if ((d0 ? 4 : 6) !== h0.length || (d1 ? 4 : 6) !== h1.length || isCard(o.starter)) return null; }
      else {
        if (nd !== 2 || h0.length !== 4 || h1.length !== 4) return null;
        g.crib = d0.concat(d1).sort(byOrd);
      }
      if (g.phase === 'peg' || g.phase === 'count') {
        if (!isCard(o.starter)) return null;
        var P = o.peg;
        if (!P || !Array.isArray(P.h) || !Array.isArray(P.played)) return null;
        for (var p = 0; p < 2; p++) {
          var rem = cardList(P.h[p], 4), pl = cardList(P.played[p], 4);
          if (!rem || !pl || rem.length + pl.length !== 4) return null;
          if (rem.concat(pl).some(function (c) { return g.hands[p].indexOf(c) < 0; })) return null;
        }
        var seq = cardList(P.seq, 13);
        if (!seq) return null;
        var cnt = 0;
        seq.forEach(function (c) { cnt += val(c); });
        if (cnt !== int(P.count, -1) || cnt > 31) return null;
        g.peg.turn = int(P.turn, 0) & 1; g.peg.last = int(P.last, -1);
        g.peg.go = [P.go && P.go[0] ? 1 : 0, P.go && P.go[1] ? 1 : 0];
        g.peg.goInfo = Array.isArray(P.goInfo) ? P.goInfo.filter(function (x) { return x && (x.p === 0 || x.p === 1); }) : [];
        g.peg.lastSeq = cardList(P.lastSeq, 13) || [];
      }
      if (g.phase === 'count') {
        var step = int(o.cnt && o.cnt.step, -1);
        if (step < 0 || step > 2) return null;
        var need = !!(o.cnt && o.cnt.need);
        var who = step === 0 ? 1 - g.dealer : g.dealer, isCrib = step === 2, sc = scoreHand(isCrib ? g.crib : g.hands[who], g.starter, isCrib);
        g.cnt = { step: step, who: who, crib: isCrib, cards: (isCrib ? g.crib : g.hands[who]).slice(), items: sc.items, total: sc.total, need: need && who === 0, claim: need ? null : int(o.cnt.claim, null), got: need ? null : Math.max(0, Math.min(sc.total, int(o.cnt.got, sc.total))) };
      }
      if (g.phase === 'over' && g.winner !== 0 && g.winner !== 1) return null;
      return g;
    } catch (e) { return null; }
  }
  function summary(g) { return 'You ' + g.scores[0] + ' · CPU ' + g.scores[1] + ' · to ' + g.opts.target; }
  function result(g) {
    return { over: g.phase === 'over', won: g.winner === 0, my: g.scores[0], opp: g.scores[1], margin: g.scores[0] - g.scores[1],
      rec: { bestHand: g.best.hand, bestCrib: g.best.crib, bestPeg: g.best.peg, skunks: g.winner === 0 && g.skunk ? 1 : 0, skunked: g.winner === 1 && g.skunk ? 1 : 0 } };
  }
  function simulate(opts, seed, maxSteps) {
    var g = newGame(opts, seed), n = 0;
    while (g.phase !== 'over' && n < (maxSteps || 20000)) {
      var p = toAct(g), a = ai(g, p, p === 0 ? (opts && opts.level0) : null);
      if (!act(g, p, a)) throw new Error('illegal cribbage action ' + JSON.stringify(a) + ' in ' + g.phase);
      g.ev.length = 0; n++;
    }
    return g;
  }

  var E = {
    id: 'cribbage', name: 'Cribbage', seats: 2, LEVELS: LEVELS, TARGETS: TARGETS,
    suitOf: suitOf, rankOf: rankOf, ord: ord, val: val, cardStr: cardStr, byOrd: byOrd,
    scoreHand: scoreHand, points: points, pegScore: pegScore, pegResolve: pegResolve, pegLegal: pegLegal, pegCanPlay: pegCanPlay,
    normOpts: normOpts, newGame: newGame, toAct: toAct, act: act, ai: ai, legalPlays: legalPlays, mustGo: mustGo,
    discardOptions: discardOptions, cribTable: cribTable, normGame: normGame, summary: summary, result: result, simulate: simulate, mkRng: mkRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (typeof window !== 'undefined') { window.__ctGames = window.__ctGames || {}; window.__ctGames.cribbage = E; }
})();
