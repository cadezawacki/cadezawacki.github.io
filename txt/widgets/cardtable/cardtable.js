/* Card Table — four classic card games against the computer, for Cade.txt:
 * Cribbage and Gin Rummy (you vs one CPU), Spades and Euchre (you and a CPU partner vs two).
 *
 * This file is the shell: the game picker with short rules, the card faces, the table
 * layouts and each game's table view, the hint (what the computer would do in your place),
 * undo of your last play on Easy, sound, records per game and the save that lets you resume.
 * Each game's rules, scoring and computer players live in their own DOM-free engine
 * (ct-cribbage.js, ct-gin.js, ct-spades.js, ct-euchre.js), loaded the first time you play it.
 * They share one interface: newGame(opts, seed) · toAct(g) (the seat to move, -1 none) ·
 * act(g, seat, action) (validates; pushes events to g.ev) · ai(g, seat, level) · normGame(o) ·
 * summary(g) · result(g).
 *
 * Seat 0 is always you. Persists in Cade.store: cade-cardtable-prefs, cade-cardtable-stats and
 * one save per game, cade-cardtable-save-<game>, written after every move. Offline, no assets. */
(function () {
  'use strict';

  // ================= model (DOM-free; unit-checked in node) =================
  var LEVELS = ['easy', 'normal', 'hard'];
  var LEVEL_OPTS = [{ v: 'easy', l: 'Easy' }, { v: 'normal', l: 'Normal' }, { v: 'hard', l: 'Hard' }];
  var PACES = {
    relaxed: { name: 'Relaxed', cpu: 760, hold: 1150, sweep: 380 },
    brisk: { name: 'Brisk', cpu: 430, hold: 760, sweep: 300 },
    fast: { name: 'Fast', cpu: 190, hold: 430, sweep: 220 }
  };
  var GAMES = [
    {
      id: 'cribbage', name: 'Cribbage', glyph: '♣', file: 'ct-cribbage.js', seats: 2, who: 'you vs CPU',
      blurb: 'Lay two cards away to the crib, peg fifteens, pairs and runs up to 31, then count your hand with the starter. First around the board wins.',
      opts: [
        { key: 'level', label: 'Computer', options: LEVEL_OPTS, def: 'normal' },
        { key: 'target', label: 'Game to', options: [{ v: 121, l: '121' }, { v: 61, l: '61 (short)' }], def: 121 },
        { key: 'manual', label: 'Counting', options: [{ v: false, l: 'Automatic' }, { v: true, l: 'I count mine' }], def: false }
      ],
      stats: [['bestHand', 'Best hand', 'max'], ['bestCrib', 'Best crib', 'max'], ['bestPeg', 'Best peg play', 'max'], ['skunks', 'Skunks given', 'sum'], ['skunked', 'Skunked', 'sum']],
      rules: [
        '<b>Two players, six cards each.</b> Each lays two away face down to the dealer’s <b>crib</b> — a third hand the dealer scores.',
        'The non-dealer cuts the <b>starter</b>. A jack pays the dealer 2 (“his heels”).',
        '<b>Pegging.</b> Take turns playing a card and calling the running count, never past 31. Making 15 or 31 scores 2; a pair 2 (three of a kind 6, four 12); a run of three or more one per card, in any order. Can’t play? Say <b>Go</b>: the other player plays on and takes 1 (2 at exactly 31). The count restarts, and the last card of all scores 1.',
        '<b>Counting</b>, with the starter: the non-dealer’s hand, then the dealer’s, then the crib. Every combination making 15 scores 2, each pair 2, runs one per card (again for every way to make them), four cards of one suit in hand 4 (5 with the starter; the crib needs all five), and the jack of the starter’s suit 1 (“nobs”).',
        'First to 121 wins on the spot, even mid-hand. Win before your opponent reaches 91 and it’s a <b>skunk</b>.',
        'With <b>I count mine</b> you claim your own score: miss points and they’re gone (no muggins), claim too many and it’s corrected.'
      ]
    },
    {
      id: 'gin', name: 'Gin Rummy', glyph: '♦', file: 'ct-gin.js', seats: 2, who: 'you vs CPU',
      blurb: 'Draw and discard to build sets and runs. Knock with 10 or less deadwood, go gin with none — but watch out for the undercut.',
      opts: [
        { key: 'level', label: 'Computer', options: LEVEL_OPTS, def: 'normal' },
        { key: 'target', label: 'Game to', options: [{ v: 50, l: '50' }, { v: 100, l: '100' }, { v: 150, l: '150' }, { v: 250, l: '250' }], def: 100 }
      ],
      stats: [['bestHand', 'Best hand', 'max'], ['gins', 'Gins', 'sum'], ['undercuts', 'Undercuts', 'sum'], ['shutouts', 'Shutouts', 'sum']],
      rules: [
        '<b>Ten cards each.</b> Melds are <b>sets</b> (three or four of a rank) and <b>runs</b> (three or more in one suit; the ace is low only). Everything else is <b>deadwood</b>: aces 1, faces 10, other cards their pips.',
        '<b>A turn:</b> draw the top of the stock or the top discard, then discard one card (not the one you just took). The first up card is offered to the non-dealer, then the dealer; if both pass, the non-dealer draws from the stock.',
        '<b>Knock</b> when your deadwood after the discard is 10 or less — with none it’s <b>gin</b>. The other player lays off cards on the knocker’s melds (never after gin).',
        'The knocker scores the difference in deadwood. If the defender has as little or less, it’s an <b>undercut</b>: the defender scores the difference + 25. Gin scores the defender’s deadwood + 25.',
        'Stock down to two cards with no knock: the hand is void. At the target: +100 for the game and +25 for every hand won (boxes); a shutout doubles the winner’s total.'
      ]
    },
    {
      id: 'spades', name: 'Spades', glyph: '♠', file: 'ct-spades.js', seats: 4, who: 'you & partner vs 2 CPUs',
      blurb: 'Bid your tricks with your partner, make the contract, dodge the bags. Nil (and blind nil) for the brave.',
      opts: [
        { key: 'level', label: 'Computer', options: LEVEL_OPTS, def: 'normal' },
        { key: 'target', label: 'Game to', options: [{ v: 250, l: '250' }, { v: 300, l: '300' }, { v: 500, l: '500' }], def: 500 },
        { key: 'blindNil', label: 'Blind nil', options: [{ v: false, l: 'Off' }, { v: true, l: 'Allowed' }], def: false }
      ],
      stats: [['bestScore', 'Best winning score', 'max'], ['bestBid', 'Biggest bid made', 'max'], ['nils', 'Nils made', 'sum'], ['sets', 'Opponents set', 'sum']],
      rules: [
        '<b>Four players, two teams:</b> you and North against West and East. Thirteen cards each.',
        '<b>Bid</b> the tricks you expect to take; your team must make the two bids together. <b>Nil</b> means taking none at all (±100). With blind nil allowed you may bid it before looking at your cards (±200).',
        'Follow the suit led if you can, otherwise play anything. <b>Spades are always trump</b> and can’t be led until one has been played — unless you hold nothing else.',
        'Make the contract: 10 a trick bid, +1 for each extra trick (a <b>bag</b>). Fall short: −10 a trick bid. Every 10 bags cost 100. A failed nil’s tricks don’t help the partner’s bid; they count as bags.',
        'First team to the target wins (the higher score if both reach it).'
      ]
    },
    {
      id: 'euchre', name: 'Euchre', glyph: '♥', file: 'ct-euchre.js', seats: 4, who: 'you & partner vs 2 CPUs',
      blurb: 'Five cards, 24-card deck, the jacks rule. Order up, call trump, go alone and march for big points.',
      opts: [
        { key: 'level', label: 'Computer', options: LEVEL_OPTS, def: 'normal' },
        { key: 'target', label: 'Game to', options: [{ v: 5, l: '5' }, { v: 7, l: '7' }, { v: 10, l: '10' }], def: 10 },
        { key: 'stick', label: 'Stick the dealer', options: [{ v: true, l: 'On' }, { v: false, l: 'Off (redeal)' }], def: true }
      ],
      stats: [['marches', 'Marches', 'sum'], ['loners', 'Loners made', 'sum'], ['euchres', 'Euchres', 'sum']],
      rules: [
        '<b>Four players, two teams, 24 cards</b> (9 through ace). Five cards each and one turned up.',
        '<b>Round one:</b> in turn, order the dealer to pick up the up card — its suit becomes trump and the dealer discards one — or pass. <b>Round two:</b> name any other suit or pass. With stick the dealer on, the dealer must name one; otherwise the hand is thrown in.',
        'Trump runs: the jack of trump (<b>right bower</b>), the other jack of the same color (<b>left bower</b> — it counts as trump, not its own suit), then A K Q 10 9.',
        'Follow the suit led if you can. The maker may <b>go alone</b>: their partner sits the hand out.',
        'Makers taking 3 or 4 tricks score 1, all five (a <b>march</b>) 2 — 4 alone. Held to two or fewer they’re <b>euchred</b>: 2 to the defenders.'
      ]
    }
  ];
  var GMAP = {};
  GAMES.forEach(function (G) { GMAP[G.id] = G; });

  function normGameOpts(gid, o) {
    var G = GMAP[gid], out = {};
    G.opts.forEach(function (s) {
      var v = o && typeof o === 'object' ? o[s.key] : undefined;
      out[s.key] = s.options.some(function (x) { return x.v === v; }) ? v : s.def;
    });
    return out;
  }
  function normPrefs(o) {
    o = o && typeof o === 'object' ? o : {};
    var p = { pace: PACES[o.pace] ? o.pace : 'brisk', sound: !!o.sound, confirm: !!o.confirm, last: GMAP[o.last] ? o.last : 'cribbage', opts: {} };
    GAMES.forEach(function (G) { p.opts[G.id] = normGameOpts(G.id, o.opts && o.opts[G.id]); });
    return p;
  }
  function newGameStats(gid) {
    var s = { games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, bestMargin: 0, last: 0 };
    GMAP[gid].stats.forEach(function (f) { s[f[0]] = 0; });
    return s;
  }
  function normStats(o) {
    var out = {};
    GAMES.forEach(function (G) {
      var s = newGameStats(G.id), src = o && typeof o === 'object' ? o[G.id] : null;
      Object.keys(s).forEach(function (k) { var v = Math.round(+(src && src[k])); s[k] = isFinite(v) && v > 0 ? v : 0; });
      if (s.wins + s.losses > s.games) s.games = s.wins + s.losses;
      if (s.streak > s.wins) s.streak = s.wins;
      if (s.bestStreak < s.streak) s.bestStreak = s.streak;
      out[G.id] = s;
    });
    return out;
  }
  // Fold one finished game into the records; returns notes about new bests.
  function recordGame(stats, gid, res, now) {
    var s = stats[gid], notes = [];
    if (!s || !res) return notes;
    s.games++; s.last = now || 0;
    if (res.won) {
      s.wins++; s.streak++;
      if (s.streak > s.bestStreak) { s.bestStreak = s.streak; if (s.streak > 1) notes.push(s.streak + ' wins in a row'); }
      var m = Math.round(+res.margin) || 0;
      if (m > s.bestMargin) { if (s.bestMargin > 0) notes.push('Biggest win yet: by ' + m); s.bestMargin = m; }
    } else { s.losses++; s.streak = 0; }
    GMAP[gid].stats.forEach(function (f) {
      var v = Math.max(0, Math.round(+(res.rec && res.rec[f[0]])) || 0);
      if (f[2] === 'max') { if (v > s[f[0]]) { if (s[f[0]] > 0) notes.push('New ' + f[1].toLowerCase() + ': ' + v); s[f[0]] = v; } }
      else s[f[0]] += v;
    });
    return notes;
  }
  function packSave(gid, g, sum, now) {
    var o = {};
    for (var k in g) if (k !== 'ev' && Object.prototype.hasOwnProperty.call(g, k)) o[k] = g[k];
    return { v: 1, gid: gid, at: now || 0, sum: String(sum || ''), g: o };
  }
  function readSave(env, gid) {
    if (!env || typeof env !== 'object' || env.v !== 1 || env.gid !== gid || !env.g || typeof env.g !== 'object' || env.g.gid !== gid) return null;
    if (env.g.phase === 'over') return null;
    return env;
  }
  var MODEL = { GAMES: GAMES, GMAP: GMAP, LEVELS: LEVELS, PACES: PACES, normGameOpts: normGameOpts, normPrefs: normPrefs, newGameStats: newGameStats, normStats: normStats, recordGame: recordGame, packSave: packSave, readSave: readSave };
  if (typeof module !== 'undefined' && module.exports) module.exports = MODEL;

  // ================= widget (DOM) =================
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('cardtable.css');
  var URLS = {};
  GAMES.forEach(function (G) { URLS[G.id] = Cade.asset ? Cade.asset(G.file) : G.file; });

  var PANEL_ID = 'cardtable-panel', NAME = 'Card Table';
  var KEY = 'cade-cardtable-', PREF_KEY = KEY + 'prefs', STAT_KEY = KEY + 'stats';
  function saveKey(gid) { return KEY + 'save-' + gid; }
  var S = null, loading = {};

  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, String(v)); } catch (e) {} }
  function sdel(k) { try { Cade.store.remove(k); } catch (e) {} }
  function jget(k) { var r = sget(k); if (!r) return null; try { return JSON.parse(r); } catch (e) { return null; } }
  function esc(s) { return Cade.escapeHtml ? Cade.escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  function toast(m, t) { if (Cade.showToast) Cade.showToast(m, t || 'info', 1800); }

  function loadEngine(gid) {
    var reg = window.__ctGames || {};
    if (reg[gid]) return Promise.resolve(reg[gid]);
    if (!loading[gid]) {
      loading[gid] = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = URLS[gid]; s.async = true;
        s.onload = function () { var E = window.__ctGames && window.__ctGames[gid]; if (E) res(E); else { delete loading[gid]; rej(new Error('engine missing')); } };
        s.onerror = function () { delete loading[gid]; rej(new Error('could not load ' + gid)); };
        document.head.appendChild(s);
      });
    }
    return loading[gid];
  }

  // ---- sound: a tiny WebAudio voice, made on a user gesture, closed with the panel ----
  function Snd(on) { this.on = !!on; this.ac = null; }
  Snd.prototype.ensure = function () {
    if (!this.on) return;
    if (!this.ac) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { this.ac = new AC(); } catch (e) { this.ac = null; return; } }
    if (this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) {} }
  };
  Snd.prototype.tone = function (f, dur, type, vol, slide, delay) {
    var ac = this.ac;
    if (!this.on || !ac || ac.state === 'closed') return;
    try {
      var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  };
  Snd.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } };
  var SFX = {
    card: function (s) { s.tone(1700, 0.03, 'triangle', 0.03, 1100); },
    pick: function (s) { s.tone(1250, 0.03, 'sine', 0.03); },
    score: function (s) { s.tone(880, 0.06, 'sine', 0.035); s.tone(1320, 0.08, 'sine', 0.03, 0, 0.05); },
    trick: function (s) { s.tone(520, 0.06, 'triangle', 0.03, 380); },
    turn: function (s) { s.tone(880, 0.07, 'sine', 0.03); },
    big: function (s) { [523, 659, 784, 1047].forEach(function (f, i) { s.tone(f, 0.16, 'triangle', 0.035, 0, i * 0.07); }); },
    win: function (s) { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { s.tone(f, 0.16, 'triangle', 0.035, 0, i * 0.09); }); },
    lose: function (s) { s.tone(392, 0.18, 'triangle', 0.03); s.tone(311, 0.3, 'triangle', 0.03, 0, 0.16); },
    bad: function (s) { s.tone(180, 0.09, 'square', 0.02, 140); }
  };

  function svg(path, w) { return '<svg viewBox="0 0 24 24" width="' + (w || 16) + '" height="' + (w || 16) + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>'; }
  var IC = {
    home: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    hint: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>'),
    stats: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    sndOn: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    sndOff: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>')
  };

  // ---- cards ----
  var RANKS = '23456789TJQKA', GLYPH = ['♣', '♦', '♠', '♥'], SUIT_NAME = ['clubs', 'diamonds', 'spades', 'hearts'];
  var RANK_NAME = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'];
  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function red(c) { var s = suitOf(c); return s === 1 || s === 3; }
  function rk(c) { return rankOf(c) === 8 ? '10' : RANKS.charAt(rankOf(c)); }
  function cstr(c) { return rk(c) + GLYPH[suitOf(c)]; }
  function cardName(c) { return RANK_NAME[rankOf(c)] + ' of ' + SUIT_NAME[suitOf(c)]; }
  function cardHtml(c, cls, attrs) {
    return '<span class="ct-c ' + (red(c) ? 'red' : 'blk') + (cls ? ' ' + cls : '') + '"' + (attrs || '') + ' aria-label="' + esc(cardName(c)) + '"><b>' + rk(c) + '</b><i>' + GLYPH[suitOf(c)] + '</i><u>' + GLYPH[suitOf(c)] + '</u></span>';
  }
  function backHtml(cls, attrs) { return '<span class="ct-c back' + (cls ? ' ' + cls : '') + '"' + (attrs || '') + ' aria-hidden="true"><i>✦</i></span>'; }
  function mc(c) { return '<span class="ct-mc' + (red(c) ? ' r' : '') + '">' + cstr(c) + '</span>'; }
  function mcs(list) { return list.map(mc).join(' '); }
  function suitTag(s) { return '<span class="ct-st' + (s % 2 ? ' r' : '') + '">' + GLYPH[s] + '</span>'; }
  function fanHtml(n) { var o = ''; for (var i = 0; i < Math.min(n, 13); i++) o += '<i></i>'; return '<div class="ct-fan" aria-label="' + n + ' cards">' + o + '</div>'; }
  // A hand: [{c, cls}] items or plain cards; groups get a gap between them.
  function handHtml(items, o) {
    o = o || {};
    var out = '';
    items.forEach(function (it, i) {
      var c = typeof it === 'number' ? it : it.c, cc = typeof it === 'number' ? '' : (it.cls || '');
      var bcls = 'ct-hc' + (it.gap && i ? ' gap' : '');
      if (o.legal) cc += o.legal.indexOf(c) >= 0 ? ' ok' : ' no';
      if (o.sel && o.sel.indexOf(c) >= 0) cc += ' up';
      if (o.hint && o.hint.indexOf(c) >= 0) cc += ' hint';
      if (o.fresh === c) cc += ' new';
      if (S && S.kb === c && !S.coarse) cc += ' kb';
      if (o.deal) cc += ' dl';
      var st = o.deal ? ' style="--d:' + (i * 45) + 'ms"' : '';
      if (o.inert) out += '<span class="' + bcls + '">' + cardHtml(c, (cc + ' dim').trim()) + '</span>';
      else out += '<button type="button" class="' + bcls + '" data-c="' + c + '"' + (o.legal && o.legal.indexOf(c) < 0 ? ' aria-disabled="true"' : '') + st + '>' + cardHtml(c, cc.trim()) + '</button>';
    });
    return out || '<div class="ct-empty"></div>';
  }
  function seg(set, opts, cur) {
    return '<div class="ct-seg">' + opts.map(function (x) {
      return '<button type="button" data-set="' + set + '" data-v="' + esc(JSON.stringify(x.v)) + '" class="' + (x.v === cur ? 'on' : '') + '">' + esc(x.l) + '</button>';
    }).join('') + '</div>';
  }
  function stat(lbl, val, cls, sub) {
    return '<div class="ct-sv' + (cls ? ' ' + cls : '') + '"><span class="ct-ml">' + lbl + '</span><b>' + val + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>';
  }
  function pad(s, n, left) { s = String(s); while (s.length < n) s = left ? ' ' + s : s + ' '; return s; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ---- shell helpers ----
  function pace() { return PACES[S.prefs.pace] || PACES.brisk; }
  function paused() { return !S || document.hidden || (Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function cancel() { if (S) { clearTimeout(S.timer); S.timer = 0; S.tok++; } }
  function later(ms, fn) {
    var tok = S.tok;
    clearTimeout(S.timer);
    S.timer = setTimeout(function () {
      if (!S || S.tok !== tok) return;
      S.timer = 0;
      if (paused()) { if (S.hold) { S.hold = null; render(); } return; }
      fn();
    }, ms);
  }
  function put(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
  function say(t) { if (S && S.liveEl) S.liveEl.textContent = t; }
  function flash(msg, cls, ms) {
    if (!S) return;
    var m = S.msgEl;
    m.className = 'ct-msg ' + (cls || ''); m.innerHTML = msg; void m.offsetWidth; m.classList.add('pop');
    clearTimeout(S.msgT);
    S.msgT = setTimeout(function () { if (!S) return; S.msgEl.innerHTML = ''; S.msgEl.className = 'ct-msg'; }, ms || 1700);
  }
  function burst(glyphs, n, cls) {
    if (!S || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var fx = S.fxEl;
    for (var i = 0; i < n; i++) {
      var e = document.createElement('span');
      e.className = 'ct-pt ' + (cls || '');
      e.textContent = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
      var a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
      e.style.setProperty('--x', Math.round(Math.cos(a) * d) + 'px');
      e.style.setProperty('--y', Math.round(Math.sin(a) * d - 20) + 'px');
      e.style.setProperty('--r', Math.round(Math.random() * 120 - 60) + 'deg');
      e.style.animationDelay = Math.round(Math.random() * 120) + 'ms';
      fx.appendChild(e);
    }
    setTimeout(function () { if (fx && fx.parentNode) fx.innerHTML = ''; }, 1500);
  }
  function setSay(p, text, cls) { if (S) S.says[p] = { t: text, cls: cls || '' }; }
  function sayHtml(p) { var x = S.says[p]; return x ? '<span class="ct-say ' + x.cls + '">' + x.t + '</span>' : ''; }
  function lvlName(l) { return { easy: 'easy', normal: 'normal', hard: 'hard' }[l] || 'normal'; }
  function isEasy() { return S && S.g && S.g.opts && S.g.opts.level === 'easy'; }
  function myTurn() {
    if (!S || !S.g || S.sheet || S.hold || S.timer) return false;
    var g = S.g;
    if (g.phase === 'over' || g.phase === 'result') return false;
    if (S.gid === 'cribbage' && g.phase === 'count') return false;
    return S.E.toAct(g) === 0;
  }

  // ================= game views =================
  // Each view: regions(g) -> { score, slots{t,l,r}, center, extra, me, hand, bar, two }
  // plus onCard(c), onAct(act, val), events(evs, seat), hintMarks(a).
  var V = {};

  // ---- shared bits for the four-seat trick games ----
  var POS4 = ['b', 'l', 't', 'r'], SEAT4 = ['You', 'West', 'North', 'East'];
  function trickHtml(g, cards, winP) {
    var h = '';
    cards.forEach(function (t) {
      var pos = POS4[t.p], cls = 'ct-tc s-' + pos;
      if (S.fresh === t.c && !(S.hold && S.holdStage > 0)) cls += ' in';
      if (S.hold && S.holdStage === 2) cls += ' sweep to-' + POS4[S.hold.w];
      if (t.p === winP && cards.length > 1) cls += ' lead';
      h += cardHtml(t.c, cls);
    });
    return '<div class="ct-trick">' + h + '</div>';
  }
  function seat4(g, p, line, status, extraCls) {
    var act = (g.phase === 'play' || g.phase === 'bid' || g.phase === 'bid1' || g.phase === 'bid2' || g.phase === 'discard') && g.turn === p && !S.hold;
    var tag = p === 2 ? 'partner · ' + lvlName(g.opts.level) : 'cpu · ' + lvlName(g.opts.level);
    return '<div class="ct-seat' + (act ? ' act' : '') + (p === 2 ? ' mate' : '') + (extraCls ? ' ' + extraCls : '') + '"><div class="ct-sn"><b>' + SEAT4[p] + '</b><em>' + tag + '</em></div>' +
      '<div class="ct-sl">' + line + '</div>' + fanHtml(g.hands[p].length) + '<div class="ct-ss">' + (status || sayHtml(p) || '&nbsp;') + '</div></div>';
  }
  function thinking() { return '<span class="go">thinking<span class="ct-dots"></span></span>'; }
  function trickHold(g, ev) {
    S.hold = { trick: g.last.trick, w: ev.w }; S.holdStage = 0;
    render();
    var P = pace();
    later(Math.max(160, P.hold * 0.35), function () {
      S.holdStage = 1; render();
      later(P.hold * 0.65, function () {
        S.holdStage = 2; render(); SFX.trick(S.snd);
        later(P.sweep, function () { S.hold = null; S.holdStage = 0; render(); flow(); });
      });
    });
  }

  // ---------------- Cribbage ----------------
  V.cribbage = {
    regions: function (g) {
      var E = S.E, P = g.peg, ph = g.phase, r = { two: true, slots: {} };
      r.score = stat('You', g.scores[0], 'you', g.dealer === 0 ? 'dealer' : '') + stat('CPU', g.scores[1], 'cpu', g.dealer === 1 ? 'dealer' : '') +
        stat('Game to', g.opts.target) + stat('Crib', g.dealer === 0 ? 'yours' : 'CPU’s');
      var n1 = ph === 'discard' ? g.hands[1].length : P ? P.h[1].length : 4;
      var st1 = '';
      if (ph === 'discard') st1 = g.discards[1] ? '<span class="ok">laid away ✓</span>' : thinking();
      else if (ph === 'peg' && P.turn === 1 && !S.hold) st1 = thinking();
      else if (ph === 'cut' && g.dealer === 0) st1 = '<span class="go">to cut</span>';
      var played1 = P && P.played[1].length ? '<span class="ct-pl">' + mcs(P.played[1]) + '</span>' : '';
      r.slots.t = '<div class="ct-seat wide' + (ph === 'peg' && P.turn === 1 && !S.hold ? ' act' : '') + '"><div class="ct-sn"><b>CPU</b><em>cpu · ' + lvlName(g.opts.level) + (g.dealer === 1 ? ' · dealer' : '') + '</em></div>' +
        '<div class="ct-sl">' + played1 + '</div>' + fanHtml(n1) + '<div class="ct-ss">' + (sayHtml(1) || st1 || '&nbsp;') + '</div></div>';
      // center
      var center = '';
      if (ph === 'discard' || ph === 'cut') {
        var cribN = (g.discards[0] ? 2 : 0) + (g.discards[1] ? 2 : 0), cb = '';
        for (var i = 0; i < cribN; i++) cb += backHtml('sm st' + i);
        var cutMine = ph === 'cut' && g.dealer === 1;
        center = '<div class="ct-cr"><div class="ct-pile"><div class="ct-stack">' + (cb || '<span class="ct-c slot sm"></span>') + '</div><span class="ct-ml">crib · ' + (g.dealer === 0 ? 'yours' : 'CPU’s') + '</span></div>' +
          '<div class="ct-pile">' + (cutMine ? '<button type="button" class="ct-deckbtn' + (S.hintAct === 'cut' ? ' hint' : '') + '" data-act="cut" aria-label="Cut the deck">' + backHtml('deck') + '</button>' : backHtml('deck')) +
          '<span class="ct-ml">' + (cutMine ? 'tap to cut' : ph === 'cut' ? 'CPU cuts' : 'deck') + '</span></div></div>';
      } else if (ph === 'peg' || (S.hold && S.hold.seq) || (ph === 'over' && P && !g.cnt)) {
        var seq = S.hold && S.hold.seq ? S.hold.seq : P.seq, owners = S.hold && S.hold.seq ? S.hold.own : ownersOf(P, P.seq);
        var count = S.hold && S.hold.seq ? S.hold.count : P.count;
        var cards = seq.map(function (c, k) { return cardHtml(c, 'sq o' + (owners[k] != null ? owners[k] : '') + (S.fresh === c && !S.hold ? ' in' : '') + (k === seq.length - 1 && S.hold ? ' last' : ''), ' style="--k:' + k + '"'); }).join('');
        center = '<div class="ct-cr peg"><div class="ct-pile"><div class="ct-starter">' + cardHtml(g.starter, 'sm') + '</div><span class="ct-ml">starter</span></div>' +
          '<div class="ct-seq">' + (cards || '<span class="ct-seq0">' + (P.turn === 0 ? 'your lead' : 'CPU leads') + '</span>') + '</div>' +
          '<div class="ct-count"><span class="ct-ml">count</span><b>' + count + '</b></div></div>';
      } else if (ph === 'count' || (ph === 'over' && g.cnt)) {
        center = countHtml(g);
      }
      r.center = center;
      r.extra = '';
      // me
      var you = '<span class="ct-mn"><b>You</b></span><span class="ct-mi">' + (g.dealer === 0 ? 'dealer · your crib' : 'pone · CPU’s crib') + '</span>';
      if (P && P.played[0].length && ph === 'peg') you += '<span class="ct-pl">' + mcs(P.played[0]) + '</span>';
      r.me = you + '<span class="ct-hn">hand ' + (g.handNo + 1) + '</span>';
      // hand
      var hand, L = null;
      if (ph === 'discard') hand = g.discards[0] ? g.hands[0] : g.hands[0];
      else if (ph === 'peg') hand = P.h[0];
      else hand = g.hands[0];
      if (ph === 'peg' && myTurn()) L = E.pegLegal(P, 0);
      var inert = ph === 'count' || ph === 'over' || ph === 'cut' || (ph === 'discard' && g.discards[0]);
      r.hand = handHtml(hand, { legal: L, sel: ph === 'discard' ? S.sel : (S.lift != null ? [S.lift] : []), hint: S.hintCards, deal: S.dealAnim, inert: inert });
      r.bar = cribBar(g);
      return r;
    },
    onCard: function (c) {
      var g = S.g, E = S.E;
      if (g.phase === 'discard' && !g.discards[0]) {
        var i = S.sel.indexOf(c);
        if (i >= 0) S.sel.splice(i, 1); else { if (S.sel.length >= 2) S.sel.shift(); S.sel.push(c); }
        SFX.pick(S.snd); clearHint(); render(); return;
      }
      if (g.phase === 'peg' && myTurn()) {
        if (E.pegLegal(g.peg, 0).indexOf(c) < 0) { refuse(c, 'That would take the count past 31'); return; }
        if (S.prefs.confirm && S.lift !== c) { S.lift = c; SFX.pick(S.snd); render(); return; }
        human({ t: 'play', c: c });
      }
    },
    onAct: function (a) {
      var g = S.g;
      if (a === 'crib' && S.sel.length === 2 && g.phase === 'discard' && !g.discards[0]) { var cards = S.sel.slice(); S.sel = []; human({ t: 'discard', cards: cards }); }
      else if (a === 'cut' && g.phase === 'cut' && g.dealer === 1) human({ t: 'cut' });
      else if (a === 'go' && myTurn() && S.E.mustGo(g, 0)) human({ t: 'go' });
      else if (a === 'next' && g.phase === 'count' && !g.cnt.need) { S.dealAnim = false; doAct(0, { t: 'next' }); }
      else if (a === 'dec' || a === 'inc') { S.claim = Math.max(0, Math.min(29, (S.claim || 0) + (a === 'inc' ? 1 : -1))); render(); }
      else if (a === 'claim' && g.phase === 'count' && g.cnt.need) doAct(0, { t: 'claim', n: S.claim || 0 });
    },
    events: function (evs) {
      var g = S.g, hold = null;
      evs.forEach(function (e) {
        if (e.t === 'deal') { S.dealAnim = true; S.says = {}; S.claim = 0; }
        else if (e.t === 'discard') { if (e.p === 1) SFX.card(S.snd); }
        else if (e.t === 'cut') { SFX.card(S.snd); flash('Starter: ' + mc(e.c), '', 1500); }
        else if (e.t === 'play') {
          S.fresh = e.c; SFX.card(S.snd);
          if (e.p === 1) S.says[1] = null;
          var pts = 0;
          e.items.forEach(function (it) { pts += it.pts; });
          if (pts) { var txt = pegText(e.items); setSay(e.p, txt + ' · ' + pts, 'pts'); flash((e.p === 0 ? 'You: ' : 'CPU: ') + txt + ' for ' + pts, e.p === 0 ? 'good' : 'warn', 1500); SFX.score(S.snd); }
          if (e.reset) hold = { seq: g.peg.lastSeq.slice(), own: ownersOf(g.peg, g.peg.lastSeq), count: 31 };
        }
        else if (e.t === 'go') { setSay(e.p, 'Go', ''); if (e.p === 1) flash('CPU: “Go”', '', 1100); }
        else if (e.t === 'reset') {
          var who = e.p === 0 ? 'You' : 'CPU';
          flash(who + ': ' + (e.why === 'go' ? 'go for 1' : 'last card for 1'), e.p === 0 ? 'good' : 'warn', 1400);
          if (!hold) hold = { seq: g.peg.lastSeq.slice(), own: ownersOf(g.peg, g.peg.lastSeq), count: seqCount(g.peg.lastSeq) };
        }
        else if (e.t === 'score' && e.kind === 'heels') { flash((g.dealer === 0 ? 'You' : 'CPU') + ': his heels for 2', 'good', 1800); SFX.score(S.snd); }
        else if (e.t === 'count') {
          S.claim = 0;
          if (g.cnt && g.cnt.total >= 20 && g.cnt.who === 0) { burst('♣♦♠♥★', g.cnt.total === 29 ? 30 : 16); SFX.big(S.snd); }
        }
      });
      if (hold && (g.phase === 'peg' || g.phase === 'count')) {
        S.hold = hold;
        render();
        later(pace().hold, function () { S.hold = null; S.fresh = -1; render(); flow(); });
        return true;
      }
      return false;
    },
    hintMarks: function (a) {
      if (a.t === 'discard') return { cards: a.cards };
      if (a.t === 'play') return { cards: [a.c] };
      if (a.t === 'go') return { act: 'go' };
      if (a.t === 'cut') return { act: 'cut' };
      if (a.t === 'claim') return { act: 'claim' };
      return {};
    },
    describe: function (a) {
      if (a.t === 'discard') return 'lay away ' + mcs(a.cards);
      if (a.t === 'play') return 'play ' + mc(a.c);
      if (a.t === 'go') return 'say “Go”';
      if (a.t === 'cut') return 'cut the deck';
      if (a.t === 'claim') return 'claim ' + a.n;
      return '';
    }
  };
  // who played each card of a pegging sequence
  function ownersOf(P, seq) { return seq.map(function (c) { return P.played[0].indexOf(c) >= 0 ? 0 : 1; }); }
  function seqCount(seq) { var n = 0; seq.forEach(function (c) { var r = rankOf(c), o = r === 12 ? 1 : r + 2; n += o > 10 ? 10 : o; }); return n; }
  var PEG_NAMES = { fifteen: 'fifteen', 'thirty-one': '31', pair: 'pair', 'pair royal': 'three of a kind', 'double pair royal': 'four of a kind', run: 'run' };
  function pegText(items) { return items.map(function (it) { return it.k === 'run' ? 'run of ' + it.n : PEG_NAMES[it.k] || it.k; }).join(' + '); }
  function cribBar(g) {
    var E = S.E, ph = g.phase, hint = S.hintText ? '<div class="ct-hint">' + S.hintText + '</div>' : '';
    if (S.hold) return '<div class="ct-msgline">' + (ph === 'peg' ? 'The count starts over' : 'All cards pegged — on to the counting') + '</div>';
    if (ph === 'discard') {
      if (g.discards[0]) return '<div class="ct-msgline">Waiting for the CPU<span class="ct-dots"></span></div>';
      var n = S.sel.length;
      return hint + '<div class="ct-msgline you">Lay away two cards for ' + (g.dealer === 0 ? '<b>your</b> crib' : 'the <b>CPU’s</b> crib') + '</div>' +
        '<div class="ct-acts"><button type="button" class="ct-a pri' + (S.hintCards && S.hintCards.length === 2 ? '' : '') + '" data-act="crib"' + (n === 2 ? '' : ' disabled') + '>' + (n === 2 ? 'Lay away ' + mcs(S.sel) : 'Pick ' + (2 - n) + ' more') + '</button></div>';
    }
    if (ph === 'cut') {
      if (g.dealer === 1) return hint + '<div class="ct-acts"><button type="button" class="ct-a pri' + (S.hintAct === 'cut' ? ' hint' : '') + '" data-act="cut">Cut the deck</button></div>';
      return '<div class="ct-msgline">The CPU cuts the deck<span class="ct-dots"></span></div>';
    }
    if (ph === 'peg') {
      if (S.hold) return '<div class="ct-msgline">The count starts over</div>';
      if (myTurn()) {
        if (E.mustGo(g, 0)) return hint + '<div class="ct-msgline you">Nothing fits under 31</div><div class="ct-acts"><button type="button" class="ct-a pri' + (S.hintAct === 'go' ? ' hint' : '') + '" data-act="go">Go</button></div>';
        var t = g.peg.count ? 'Count <b>' + g.peg.count + '</b> — play a card' : 'Your lead';
        if (S.prefs.confirm) t += S.lift != null ? ' · tap again to play' : ' · tap twice to play';
        return hint + '<div class="ct-msgline you">' + t + '</div>';
      }
      return '<div class="ct-msgline">CPU to play<span class="ct-dots"></span></div>';
    }
    if (ph === 'count') {
      var C = g.cnt;
      if (C.need) {
        return hint + '<div class="ct-msgline you">Count your ' + (C.crib ? 'crib' : 'hand') + ' and claim it</div><div class="ct-acts claim">' +
          '<button type="button" class="ct-a sq" data-act="dec" aria-label="One less">−</button><span class="ct-claim" aria-live="polite">' + (S.claim || 0) + '</span>' +
          '<button type="button" class="ct-a sq" data-act="inc" aria-label="One more">+</button><button type="button" class="ct-a pri' + (S.hintAct === 'claim' ? ' hint' : '') + '" data-act="claim">Claim ' + (S.claim || 0) + '</button></div>';
      }
      var nx = C.step === 0 ? 'Count ' + (g.dealer === 0 ? 'your' : 'the CPU’s') + ' hand' : C.step === 1 ? 'Count the crib' : 'Next deal';
      return '<div class="ct-acts"><button type="button" class="ct-a pri" data-act="next">' + nx + ' →</button></div>';
    }
    return '';
  }
  var KIND = { fifteen: 'Fifteen', pair: 'Pair', 'pair royal': 'Three of a kind', 'double pair royal': 'Four of a kind', run: 'Run', flush: 'Flush', nobs: 'Nobs' };
  function countHtml(g) {
    var C = g.cnt, who = C.who === 0 ? (C.crib ? 'Your crib' : 'Your hand') : (C.crib ? 'CPU’s crib' : 'CPU’s hand');
    var cards = C.cards.map(function (c) { return cardHtml(c, 'sm'); }).join('') + '<span class="ct-plus">+</span>' + cardHtml(g.starter, 'sm starter');
    var head = '<div class="ct-cnt-h"><b>' + who + '</b>' + (C.need ? '<span class="q">?</span>' : '<span class="' + (C.got ? 'p' : 'z') + '">' + (C.got ? '+' + C.got : '0') + '</span>') + '</div>';
    var body = '';
    if (!C.need) {
      var groups = [], fif = C.items.filter(function (it) { return it.k === 'fifteen'; });
      if (fif.length) groups.push({ k: 'Fifteens', n: fif.length, pts: fif.length * 2, det: fif.map(function (it) { return it.cards.map(cstr).join('+'); }).join(' · ') });
      C.items.filter(function (it) { return /pair/.test(it.k); }).forEach(function (it) { groups.push({ k: KIND[it.k], pts: it.pts, det: mcs(it.cards), raw: true }); });
      var runs = C.items.filter(function (it) { return it.k === 'run'; });
      if (runs.length) {
        var L = runs[0].cards.length, mult = runs.length;
        groups.push({ k: (mult === 1 ? '' : mult === 2 ? 'Double ' : mult === 3 ? 'Triple ' : 'Quadruple ') + 'run of ' + L, pts: L * mult, det: runs.map(function (it) { return it.cards.map(cstr).join(''); }).join(' · ') });
      }
      C.items.filter(function (it) { return it.k === 'flush' || it.k === 'nobs'; }).forEach(function (it) { groups.push({ k: KIND[it.k] + (it.k === 'flush' ? ' (' + it.cards.length + ')' : ''), pts: it.pts, det: it.k === 'nobs' ? mc(it.cards[0]) : '' , raw: true }); });
      body = groups.map(function (gr) {
        return '<div class="ct-it"><span class="k">' + gr.k + (gr.n ? ' <i>×' + gr.n + '</i>' : '') + '</span><span class="d">' + (gr.raw ? gr.det : esc(gr.det)) + '</span><b>' + gr.pts + '</b></div>';
      }).join('') || '<div class="ct-it z"><span class="k">Nothing — a nineteen!</span><b>0</b></div>';
      body += '<div class="ct-it tot"><span class="k">Total</span><span class="d"></span><b>' + C.total + '</b></div>';
      if (C.claim != null && C.claim !== C.total) body += '<div class="ct-cnote">' + (C.claim < C.total ? 'You claimed ' + C.claim + ' — missed ' + (C.total - C.claim) + ' (no muggins)' : 'You claimed ' + C.claim + ' — corrected to ' + C.total) + '</div>';
      else if (C.claim != null) body += '<div class="ct-cnote ok">Spot on</div>';
    }
    return '<div class="ct-cnt"><div class="ct-cnt-c">' + head + '<div class="ct-cnt-cards">' + cards + '</div></div><div class="ct-items">' + body + '</div></div>';
  }
  // The cribbage board: streets of holes walked as a serpentine, two lanes, front and back pegs.
  function boardHtml(g) {
    var T = g.opts.target, per = T === 61 ? 30 : 40, streets = Math.round((T - 1) / per), W = 400, padX = 18;
    var step = (W - 2 * padX - (per / 5 - 1) * 4.4) / per, H = 14 + streets * 28, endX = (streets - 1) % 2 ? 7 : W - 7;
    function hx(i) { return padX + i * step + Math.floor(i / 5) * 4.4 + step / 2; }
    function pos(n, lane) {
      if (n <= 0) return { x: 7, y: 14 + lane * 9 - 4.5 };
      if (n >= T) return { x: endX, y: 14 + (streets - 1) * 28 + lane * 9 - 4.5 };
      var s = Math.floor((n - 1) / per), i = (n - 1) % per;
      if (s % 2) i = per - 1 - i;
      return { x: hx(i), y: 14 + s * 28 + lane * 9 - 4.5 };
    }
    var holes = '';
    for (var s = 0; s < streets; s++) for (var i = 0; i < per; i++) for (var l = 0; l < 2; l++) holes += '<circle cx="' + hx(i).toFixed(1) + '" cy="' + (14 + s * 28 + l * 9 - 4.5) + '" r="1.35"/>';
    var marks = '';
    for (s = 0; s < streets - 1; s++) {
      var right = s % 2 === 0, x0 = right ? W - padX + 2 : padX - 2, y0 = 14 + s * 28, y1 = y0 + 28, dx = right ? 9 : -9;
      marks += '<path d="M' + x0 + ' ' + (y0 - 6) + ' C ' + (x0 + dx) + ' ' + (y0 - 6) + ' ' + (x0 + dx) + ' ' + (y1 + 6) + ' ' + x0 + ' ' + (y1 + 6) + '"/>';
    }
    var sk = T - 30, skp = pos(sk, 0), skp2 = pos(sk + 1, 0), skx = (skp.x + skp2.x) / 2;
    var label = '<text x="' + skx.toFixed(1) + '" y="' + (skp.y - 4).toFixed(1) + '">S</text>';
    var fin = '<circle class="fin" cx="' + endX + '" cy="' + (14 + (streets - 1) * 28) + '" r="3.2"/>';
    return '<svg class="ct-board" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cribbage board: you ' + g.scores[0] + ', CPU ' + g.scores[1] + '">' +
      '<g class="h">' + holes + '</g><g class="m">' + marks + '<line x1="' + skx.toFixed(1) + '" x2="' + skx.toFixed(1) + '" y1="' + (skp.y - 2) + '" y2="' + (skp.y + 11) + '"/>' + label + '</g>' + fin +
      '<g class="pegs">' + [0, 1].map(function (p) {
        var f = pos(g.scores[p], p), b = pos(g.back[p], p);
        return '<circle class="bk p' + p + '" r="3" style="transform:translate(' + b.x.toFixed(1) + 'px,' + b.y.toFixed(1) + 'px)"/>' +
          '<circle class="fr p' + p + '" r="3.7" style="transform:translate(' + f.x.toFixed(1) + 'px,' + f.y.toFixed(1) + 'px)"/>';
      }).join('') + '</g></svg>';
  }
  function syncBoard() {
    var g = S.g, el = S.extraEl;
    if (S.gid !== 'cribbage' || !g) { if (S.boardFor) { S.boardFor = null; el.innerHTML = ''; el._h = ''; } return; }
    var key = g.opts.target + ':' + S.serial;
    if (S.boardFor !== key) { S.boardFor = key; el.innerHTML = '<div class="ct-bwrap">' + boardHtml(g) + '<div class="ct-blg"><span class="p0">● you</span><span class="p1">● CPU</span></div></div>'; el._h = ''; return; }
    // move the existing pegs so they glide
    var tmp = document.createElement('div');
    tmp.innerHTML = boardHtml(g);
    var src = tmp.querySelectorAll('.pegs circle'), dst = el.querySelectorAll('.pegs circle');
    for (var i = 0; i < src.length && i < dst.length; i++) {
      var tr = src[i].style.transform;
      if (dst[i].style.transform !== tr) dst[i].style.transform = tr;
    }
    var svgEl = el.querySelector('svg');
    if (svgEl) svgEl.setAttribute('aria-label', 'Cribbage board: you ' + g.scores[0] + ', CPU ' + g.scores[1]);
  }

  // ---------------- Gin Rummy ----------------
  V.gin = {
    regions: function (g) {
      var E = S.E, ph = g.phase, r = { two: true, slots: {} }, top = g.discard[g.discard.length - 1];
      r.score = stat('You', g.scores[0], 'you', plural(g.boxes[0], 'box').replace('boxs', 'boxes')) + stat('CPU', g.scores[1], 'cpu', plural(g.boxes[1], 'box').replace('boxs', 'boxes')) + stat('Game to', g.opts.target) + stat('Stock', g.stock.length);
      var cpuAct = (ph === 'first' || ph === 'draw' || ph === 'discard') && g.turn === 1;
      var known = g.picked[1].length ? '<span class="ct-pl" title="Cards the CPU took from the pile">holds ' + mcs(g.picked[1]) + '</span>' : '';
      r.slots.t = '<div class="ct-seat wide' + (cpuAct ? ' act' : '') + '"><div class="ct-sn"><b>CPU</b><em>cpu · ' + lvlName(g.opts.level) + (g.dealer === 1 ? ' · dealer' : '') + '</em></div>' +
        '<div class="ct-sl">' + known + '</div>' + fanHtml(g.hands[1].length) + '<div class="ct-ss">' + (sayHtml(1) || (cpuAct ? thinking() : '&nbsp;')) + '</div></div>';
      var mineDraw = ph === 'draw' && g.turn === 0 && myTurn(), mineFirst = ph === 'first' && g.turn === 0 && myTurn();
      var prev = g.discard.length > 1 ? cardHtml(g.discard[g.discard.length - 2], 'under') : '';
      var pileCard = top != null ? cardHtml(top, (S.fresh === top ? 'in' : '') + (S.hintAct === 'pile' || S.hintAct === 'take' ? ' hint' : '')) : '<span class="ct-c slot"></span>';
      var canPile = (mineDraw && !g.stockOnly) || mineFirst;
      var stock = g.stock.length ? backHtml('deck' + (S.hintAct === 'stock' ? ' hint' : '')) : '<span class="ct-c slot"></span>';
      r.center = '<div class="ct-cr gin"><div class="ct-pile">' + (mineDraw ? '<button type="button" class="ct-deckbtn" data-act="stock" aria-label="Draw from the stock">' + stock + '</button>' : stock) +
        '<span class="ct-ml">stock · ' + g.stock.length + '</span></div>' +
        '<div class="ct-pile">' + (canPile && top != null ? '<button type="button" class="ct-deckbtn disc" data-act="' + (mineFirst ? 'take' : 'pile') + '" aria-label="Take the ' + esc(cardName(top)) + '">' + prev + pileCard + '</button>' : '<div class="ct-disc">' + prev + pileCard + '</div>') +
        '<span class="ct-ml">' + (ph === 'first' ? 'up card' : 'discard') + '</span></div></div>';
      r.extra = '';
      // my hand, arranged into melds
      var h = g.hands[0], sol = E.solve(g.phase === 'discard' && g.turn === 0 && S.sel.length ? h.filter(function (c) { return c !== S.sel[0]; }) : h);
      var items = [];
      sol.melds.forEach(function (m) { m.slice().sort(function (a, b) { return E.byOrd(a, b); }).forEach(function (c, i) { items.push({ c: c, gap: i === 0, cls: 'meld' }); }); });
      var dead = sol.dead.slice();
      if (g.phase === 'discard' && g.turn === 0 && S.sel.length && h.indexOf(S.sel[0]) >= 0) dead.push(S.sel[0]);
      dead.sort(E.bySuit).forEach(function (c, i) { items.push({ c: c, gap: i === 0, cls: c === S.sel[0] ? '' : 'dw' }); });
      var dw = sol.dw;
      r.me = '<span class="ct-mn"><b>You</b></span><span class="ct-mi">' + (g.dealer === 0 ? 'dealer' : 'non-dealer') + '</span>' +
        '<span class="ct-dw' + (dw <= 10 ? ' ok' : '') + (dw === 0 ? ' gin' : '') + '"><span class="ct-ml">deadwood' + (h.length === 11 && !S.sel.length ? ' (10 best)' : '') + '</span><b>' + (h.length === 11 && !S.sel.length ? E.bestDiscard(h, g.drew).dw : dw) + '</b></span>' +
        '<span class="ct-hn">hand ' + (g.handNo + 1) + '</span>';
      var inert = !(ph === 'discard' && g.turn === 0 && myTurn());
      r.hand = handHtml(items, { sel: S.sel, hint: S.hintCards, fresh: g.turn === 0 && g.drew >= 0 ? g.drew : S.newCard, deal: S.dealAnim, inert: inert });
      r.bar = ginBar(g, mineDraw, mineFirst, top);
      return r;
    },
    onCard: function (c) {
      var g = S.g;
      if (!(g.phase === 'discard' && g.turn === 0 && myTurn())) return;
      if (c === g.drew) { refuse(c, 'You can’t throw back the card you just took'); return; }
      if (S.sel[0] === c) { human({ t: 'discard', c: c, knock: false }); return; }
      S.sel = [c]; SFX.pick(S.snd); render();
    },
    onAct: function (a) {
      var g = S.g;
      if (a === 'take' && g.phase === 'first' && myTurn()) human({ t: 'take' });
      else if (a === 'pass' && g.phase === 'first' && myTurn()) human({ t: 'pass' });
      else if (a === 'stock' && g.phase === 'draw' && myTurn()) human({ t: 'draw', from: 'stock' });
      else if (a === 'pile' && g.phase === 'draw' && myTurn() && !g.stockOnly) human({ t: 'draw', from: 'pile' });
      else if ((a === 'discard' || a === 'knock') && g.phase === 'discard' && myTurn() && S.sel.length) human({ t: 'discard', c: S.sel[0], knock: a === 'knock' });
      else if (a === 'next') nextHand();
    },
    events: function (evs) {
      var g = S.g, E = S.E;
      evs.forEach(function (e) {
        if (e.t === 'deal') { S.dealAnim = true; S.says = {}; S.sel = []; S.newCard = -1; }
        else if (e.t === 'draw') {
          SFX.card(S.snd);
          if (e.p === 1) { setSay(1, e.from === 'pile' ? 'took ' + mc(e.c) : 'drew from the stock'); if (e.from === 'pile') flash('CPU took ' + mc(e.c), 'warn', 1300); }
          else { S.newCard = e.c; S.sel = []; }
        }
        else if (e.t === 'pass') { if (e.p === 1) setSay(1, 'passed'); }
        else if (e.t === 'discard') { S.fresh = e.c; SFX.card(S.snd); if (e.p === 1) S.newCard = -1; }
        else if (e.t === 'knock') { if (e.gin) SFX.big(S.snd); else SFX.score(S.snd); }
      });
      return false;
    },
    hintMarks: function (a) {
      if (a.t === 'discard') return { cards: [a.c], act: a.knock ? 'knock' : 'discard' };
      if (a.t === 'draw') return { act: a.from === 'pile' ? 'pile' : 'stock' };
      if (a.t === 'take') return { act: 'take' };
      if (a.t === 'pass') return { act: 'pass' };
      return {};
    },
    describe: function (a) {
      if (a.t === 'discard') return (a.knock ? 'discard ' + mc(a.c) + ' and ' + (/gin/.test(a.why || '') ? 'go gin' : 'knock') : 'discard ' + mc(a.c));
      if (a.t === 'draw') return a.from === 'pile' ? 'take the discard' : 'draw from the stock';
      if (a.t === 'take') return 'take the up card';
      if (a.t === 'pass') return 'pass on the up card';
      return '';
    },
    result: function (g, last) { return ginResultHtml(g, last); }
  };
  function ginBar(g, mineDraw, mineFirst, top) {
    var E = S.E, ph = g.phase, hint = S.hintText ? '<div class="ct-hint">' + S.hintText + '</div>' : '';
    if (mineFirst) return hint + '<div class="ct-msgline you">The up card is ' + mc(top) + '</div><div class="ct-acts"><button type="button" class="ct-a' + (S.hintAct === 'pass' ? ' hint' : '') + '" data-act="pass">Pass</button><button type="button" class="ct-a pri' + (S.hintAct === 'take' ? ' hint' : '') + '" data-act="take">Take ' + mc(top) + '</button></div>';
    if (mineDraw) {
      return hint + '<div class="ct-msgline you">' + (g.stockOnly ? 'Both passed — draw from the stock' : 'Draw from the stock or take the discard') + '</div><div class="ct-acts"><button type="button" class="ct-a' + (S.hintAct === 'stock' ? ' hint' : '') + '" data-act="stock">Stock</button>' +
        (g.stockOnly ? '' : '<button type="button" class="ct-a' + (S.hintAct === 'pile' ? ' hint' : '') + '" data-act="pile">Take ' + mc(top) + '</button>') + '</div>';
    }
    if (ph === 'discard' && g.turn === 0 && myTurn()) {
      if (!S.sel.length) return hint + '<div class="ct-msgline you">Tap a card to discard' + (S.prefs.confirm ? '' : ' (tap it again to throw it)') + '</div>';
      var c = S.sel[0], dw = E.deadwood(g.hands[0].filter(function (x) { return x !== c; })), can = dw <= E.KNOCK_MAX;
      return hint + '<div class="ct-msgline you">Discard ' + mc(c) + ' → deadwood <b>' + dw + '</b></div><div class="ct-acts">' +
        '<button type="button" class="ct-a' + (can ? '' : ' pri') + (S.hintAct === 'discard' ? ' hint' : '') + '" data-act="discard">Discard ' + mc(c) + '</button>' +
        (can ? '<button type="button" class="ct-a pri' + (S.hintAct === 'knock' ? ' hint' : '') + '" data-act="knock">' + (dw === 0 ? 'Gin!' : 'Knock (' + dw + ')') + '</button>' : '') + '</div>';
    }
    if (ph === 'first' || ph === 'draw' || ph === 'discard') return '<div class="ct-msgline">CPU’s turn<span class="ct-dots"></span></div>';
    if (ph === 'result') return '<div class="ct-acts"><button type="button" class="ct-a pri" data-act="next">Next hand →</button></div>';
    return '';
  }
  function meldsHtml(melds, dead, laid, cls) {
    var o = melds.map(function (m) { return '<span class="ct-meld">' + m.map(function (c) { return cardHtml(c, 'xs'); }).join('') + '</span>'; }).join('');
    if (laid && laid.length) o += '<span class="ct-meld laid" title="laid off">' + laid.map(function (c) { return cardHtml(c, 'xs'); }).join('') + '</span>';
    if (dead.length) o += '<span class="ct-meld dead">' + dead.map(function (c) { return cardHtml(c, 'xs'); }).join('') + '</span>';
    return '<div class="ct-melds ' + (cls || '') + '">' + (o || '<span class="ct-ml">—</span>') + '</div>';
  }
  // The top of a hand's result: a title and a big line, or one quiet line under GAME OVER.
  function resHead(title, big, good, last) {
    if (last) return '<div class="ct-lh"><span class="ct-ml">last hand · ' + title + '</span><b class="' + (good ? 'p' : 'n') + '">' + big + '</b></div>';
    return '<div class="ct-title">' + title + '</div><div class="ct-big' + (good ? '' : ' lose') + '">' + big + '</div>';
  }
  function ginResultHtml(g, last) {
    var r = g.res;
    if (!r) return '';
    if (r.draw) return resHead('VOID HAND', 'No score', false, last) + '<p class="ct-sub">The stock ran down to two cards without a knock. Same dealer deals again.</p>';
    var k = r.knocker, d = 1 - k, nm = ['You', 'CPU'];
    var title = r.gin ? 'GIN!' : r.undercut ? 'UNDERCUT!' : 'KNOCK';
    var big = (r.winner === 0 ? 'You score ' : 'CPU scores ') + r.pts;
    var line = r.gin ? nm[k] + ' went gin: ' + r.dDw + ' deadwood + 25' :
      r.undercut ? nm[k] + ' knocked with ' + r.kDw + ', ' + (d === 0 ? 'you' : 'the CPU') + ' had ' + r.dDw + ': ' + (r.kDw - r.dDw) + ' + 25' :
      nm[k] + ' knocked with ' + r.kDw + ' vs ' + r.dDw + ': ' + (r.dDw - r.kDw);
    return resHead(title, big, r.winner === 0, last) + '<p class="ct-sub">' + line + '</p>' +
      '<div class="ct-rh"><span class="ct-ml">' + (k === 0 ? 'your' : 'CPU’s') + ' hand · knocked · deadwood ' + r.kDw + '</span>' + meldsHtml(r.kMelds, r.kDead, null) + '</div>' +
      '<div class="ct-rh"><span class="ct-ml">' + (d === 0 ? 'your' : 'CPU’s') + ' hand · deadwood ' + r.dDw + (r.laid.length ? ' after laying off ' + r.laid.length : '') + '</span>' + meldsHtml(r.dMelds, r.dDead, r.laid) + '</div>' +
      (last ? '' : '<div class="ct-tots">' + stat('You', g.scores[0], 'you', g.boxes[0] + ' won') + stat('CPU', g.scores[1], 'cpu', g.boxes[1] + ' won') + stat('Game to', g.opts.target) + '</div>');
  }

  // ---------------- Spades ----------------
  V.spades = {
    regions: function (g) {
      var E = S.E, ph = g.phase, r = { two: false, slots: {} };
      function bidTxt(p) { var b = g.bids[p]; return b === null ? '–' : b === 0 ? (g.blind[p] ? 'blind nil' : 'nil') : String(b); }
      var t0 = teamLine(g, 0), t1 = teamLine(g, 1);
      r.score = stat('Us', g.scores[0], 'you', g.bags[0] + ' bags') + stat('Them', g.scores[1], 'cpu', g.bags[1] + ' bags') + stat('Game to', g.opts.target) + stat('Tricks', t0 + ' · ' + t1);
      [1, 2, 3].forEach(function (p) {
        var line = '<span class="ct-bid">bid <b>' + bidTxt(p) + '</b></span>' + (ph === 'play' || ph === 'result' ? '<span class="ct-won">won <b>' + g.tricks[p] + '</b></span>' : '');
        var st = '';
        if (ph === 'bid' && g.turn === p) st = thinking();
        else if (ph === 'play' && g.turn === p && !S.hold) st = thinking();
        r.slots[POS4[p]] = seat4(g, p, line, st, (g.dealer === p ? 'dealer' : '') + (g.bids[p] === 0 ? ' nil' : ''));
      });
      var cards = S.hold ? S.hold.trick : g.trick, winP = S.hold ? S.hold.w : (g.trick.length ? E.trickWinner(g.trick).p : -1);
      var info = '';
      if (ph === 'bid') info = '<div class="ct-info"><b>♠</b>bidding</div>';
      else if (ph === 'play' && !g.trick.length && !S.hold && g.trickNo === 0) info = '<div class="ct-info"><b>' + SEAT4[g.turn] + '</b>' + (g.turn === 0 ? 'lead' : 'leads') + '</div>';
      r.center = trickHtml(g, cards, winP) + info;
      r.extra = '';
      var mb = g.bids[0];
      r.me = '<span class="ct-mn' + (g.turn === 0 && (ph === 'play' || ph === 'bid') ? ' act' : '') + '"><b>You</b></span>' +
        '<span class="ct-mi">bid <b>' + (mb === null ? '–' : mb === 0 ? (g.blind[0] ? 'blind nil' : 'nil') : mb) + '</b>' + (ph === 'play' || ph === 'result' ? ' · won <b>' + g.tricks[0] + '</b>' : '') + '</span>' +
        (g.dealer === 0 ? '<span class="ct-mi">dealer</span>' : '') + '<span class="ct-hn">hand ' + (g.handNo + 1) + (g.broken ? ' · ♠ broken' : '') + '</span>';
      var hidden = ph === 'bid' && !g.looked[0];
      if (hidden) r.hand = g.hands[0].map(function () { return '<span class="ct-hc">' + backHtml() + '</span>'; }).join('');
      else {
        var L = ph === 'play' && myTurn() ? E.legal(g, 0) : null;
        r.hand = handHtml(g.hands[0], { legal: L, sel: S.lift != null ? [S.lift] : [], hint: S.hintCards, deal: S.dealAnim, inert: ph !== 'play' });
      }
      r.bar = spadesBar(g);
      return r;
    },
    onCard: function (c) { trickCard(c, function (g, E) { return E.legal(g, 0); }, function (g) { return spadesWhy(g); }); },
    onAct: function (a, v) {
      var g = S.g;
      if (a === 'bid' && g.phase === 'bid' && myTurn()) human({ t: 'bid', n: +v });
      else if (a === 'blind' && g.phase === 'bid' && myTurn()) human({ t: 'bid', n: 0, blind: true });
      else if (a === 'look' && g.phase === 'bid' && !g.looked[0]) { S.E.act(g, 0, { t: 'look' }); S.dealAnim = true; persist(); render(); }
      else if (a === 'next') nextHand();
    },
    events: function (evs) { return trickEvents(evs, function (e) { if (e.t === 'bid' && e.p !== 0) { /* bid shows in the seat line */ } if (e.t === 'broken') flash('♠ Spades broken', 'warn', 1300); }); },
    hintMarks: function (a) {
      if (a.t === 'play') return { cards: [a.c] };
      if (a.t === 'bid') return { act: a.blind ? 'blind' : 'bid:' + a.n };
      return {};
    },
    describe: function (a) {
      if (a.t === 'play') return 'play ' + mc(a.c);
      if (a.t === 'bid') return a.blind ? 'bid blind nil' : a.n === 0 ? 'bid nil' : 'bid ' + a.n;
      return '';
    },
    result: function (g, last) { return spadesResultHtml(g, last); }
  };
  function teamLine(g, t) { return g.tricks[t] + g.tricks[t + 2]; }
  function spadesWhy(g) {
    if (!g.trick.length) return 'Spades aren’t broken yet';
    return 'Follow suit: play a ' + GLYPH[suitOf(g.trick[0].c)];
  }
  function spadesBar(g) {
    var hint = S.hintText ? '<div class="ct-hint">' + S.hintText + '</div>' : '', ph = g.phase;
    if (ph === 'bid') {
      if (!myTurn()) return '<div class="ct-msgline">' + SEAT4[g.turn] + ' is bidding<span class="ct-dots"></span></div>';
      if (!g.looked[0]) {
        return hint + '<div class="ct-msgline you">Bid blind nil before looking (±200)?</div><div class="ct-acts"><button type="button" class="ct-a' + (S.hintAct === 'blind' ? ' hint' : '') + '" data-act="blind">Blind nil</button><button type="button" class="ct-a pri" data-act="look">Show my cards</button></div>';
      }
      var pb = g.bids[2], btns = '';
      for (var n = 0; n <= 13; n++) btns += '<button type="button" class="ct-bb' + (S.hintAct === 'bid:' + n ? ' hint' : '') + '" data-act="bid" data-v="' + n + '">' + (n === 0 ? 'Nil' : n) + '</button>';
      return hint + '<div class="ct-msgline you">Your bid' + (pb !== null ? ' · partner bid <b>' + (pb === 0 ? 'nil' : pb) + '</b>' : '') + '</div><div class="ct-bids">' + btns + '</div>';
    }
    if (ph === 'play') {
      if (S.hold) return '<div class="ct-msgline">' + SEAT4[S.hold.w] + ' ' + (S.hold.w === 0 ? 'take' : 'takes') + ' the trick</div>';
      if (myTurn()) {
        var t;
        if (!g.trick.length) t = g.broken ? 'Your lead' : 'Your lead — spades not broken';
        else {
          var ls = suitOf(g.trick[0].c), has = g.hands[0].some(function (c) { return suitOf(c) === ls; });
          t = has ? 'Follow ' + suitTag(ls) : 'No ' + suitTag(ls) + ' — trump or throw';
        }
        var need = (g.bids[0] || 0) + (g.bids[2] || 0) - ((g.bids[0] ? g.tricks[0] : 0) + (g.bids[2] ? g.tricks[2] : 0));
        t += need > 0 ? ' · need ' + need : (g.bids[0] === 0 ? ' · nil: take none' : ' · contract made');
        if (S.prefs.confirm) t += S.lift != null ? ' · tap again' : ' · tap twice';
        return hint + '<div class="ct-msgline you">' + t + '</div>';
      }
      return '<div class="ct-msgline">' + SEAT4[g.turn] + ' to play<span class="ct-dots"></span></div>';
    }
    if (ph === 'result') return '<div class="ct-acts"><button type="button" class="ct-a pri" data-act="next">Next hand →</button></div>';
    return '';
  }
  function spadesResultHtml(g, last) {
    var r = g.res;
    if (!r) return '';
    function bidTxt(p) { var b = r.bids[p]; return b === 0 ? (r.blind[p] ? 'blind nil' : 'nil') : String(b); }
    var rows = [0, 1].map(function (t) {
      var T = r.teams[t], parts = [];
      if (T.bid > 0) parts.push((T.made ? '+' : '') + T.contract + ' ' + (T.made ? 'made ' + T.bid : 'set'));
      T.nils.forEach(function (n) { parts.push((n.pts > 0 ? '+' : '') + n.pts + ' ' + (n.blind ? 'blind nil' : 'nil') + ' ' + (n.ok ? '✓' : '✗') + ' (' + SEAT4[n.p] + ')'); });
      if (T.bags) parts.push('+' + T.bags + ' ' + (T.bags === 1 ? 'bag' : 'bags'));
      if (T.penalty) parts.push(T.penalty + ' bag penalty');
      var seats = [t, t + 2].map(function (p) { return SEAT4[p] + ' ' + bidTxt(p) + '/' + r.tricks[p]; }).join(' · ');
      return '<div class="ct-rt' + (t === 0 ? ' us' : '') + '"><div class="ct-rth"><b>' + (t === 0 ? 'Us' : 'Them') + '</b><span>' + seats + '</span><b class="' + (T.pts >= 0 ? 'p' : 'n') + '">' + (T.pts > 0 ? '+' : '') + T.pts + '</b></div><div class="ct-rtd">' + parts.join(' · ') + '</div></div>';
    }).join('');
    var d0 = r.teams[0].pts, d1 = r.teams[1].pts, big = d0 > d1 ? 'Good hand' : d0 < d1 ? 'Their hand' : 'Even hand';
    return resHead('HAND ' + g.hist.length, big, d0 >= d1, last) + rows +
      (last ? '' : '<div class="ct-tots">' + stat('Us', g.scores[0], 'you', g.bags[0] + ' bags') + stat('Them', g.scores[1], 'cpu', g.bags[1] + ' bags') + stat('Game to', g.opts.target) + '</div>') + histTable(g);
  }
  function histTable(g) {
    if (g.hist.length < 2) return '';
    var lines = ['<b>' + esc('  #      us    them') + '</b>'], run = [0, 0];
    g.hist.forEach(function (h, i) {
      if (h.redeal) return;
      run[0] += h.d[0]; run[1] += h.d[1];
      lines.push(esc(pad(i + 1, 3, true) + '  ' + pad((h.d[0] > 0 ? '+' : '') + h.d[0], 5, true) + '  ' + pad((h.d[1] > 0 ? '+' : '') + h.d[1], 5, true) + '   ' + pad(run[0], 5, true) + ' ' + pad(run[1], 5, true)));
    });
    return '<details class="ct-det"><summary>Score sheet</summary><pre class="ct-tab">' + lines.join('\n') + '</pre></details>';
  }

  // ---------------- Euchre ----------------
  V.euchre = {
    regions: function (g) {
      var E = S.E, ph = g.phase, r = { two: false, slots: {} }, T = g.trump;
      var tr = T >= 0 ? suitTag(T) : '–';
      r.score = stat('Us', g.scores[0], 'you', g.trump >= 0 && E.team(g.maker) === 0 ? 'makers' : '') + stat('Them', g.scores[1], 'cpu', g.trump >= 0 && E.team(g.maker) === 1 ? 'makers' : '') + stat('Game to', g.opts.target) +
        stat('Trump', tr, '', g.trump >= 0 ? SEAT4[g.maker] + (g.alone ? ' · alone' : '') : (ph === 'bid2' ? 'round 2' : ''));
      [1, 2, 3].forEach(function (p) {
        var out = g.out === p, call = lastCall(g, p);
        var line = out ? '<span class="ct-out">sitting out</span>' : (ph === 'play' || ph === 'result' ? '<span class="ct-won">won <b>' + g.tricks[p] + '</b></span>' : '') + (call ? '<span class="ct-call">' + call + '</span>' : '');
        var st = '';
        if ((ph === 'bid1' || ph === 'bid2' || ph === 'discard' || (ph === 'play' && !S.hold)) && g.turn === p) st = thinking();
        r.slots[POS4[p]] = seat4(g, p, line, st, (g.dealer === p ? 'dealer' : '') + (out ? ' out' : '') + (g.maker === p ? ' maker' : ''));
      });
      var center;
      if (ph === 'bid1' || ph === 'bid2' || ph === 'discard') {
        var upShown = ph === 'bid1';
        center = '<div class="ct-kit"><div class="ct-kitc">' + backHtml('sm k1') + backHtml('sm k2') + (upShown ? cardHtml(g.up, 'up' + (ph === 'bid1' ? ' glow' : '')) : backHtml('up')) + '</div>' +
          '<span class="ct-ml">' + (ph === 'bid1' ? 'up card · ' + SEAT4[g.dealer] + (g.dealer === 0 ? ' deal' : ' deals') : ph === 'bid2' ? 'turned down · ' + GLYPH[suitOf(g.up)] + ' is out' : g.dealer === 0 ? 'you picked it up' : SEAT4[g.dealer] + ' picks it up') + '</span></div>';
      } else {
        var cards = S.hold ? S.hold.trick : g.trick, winP = S.hold ? S.hold.w : (g.trick.length ? E.trickWinner(g.trick, T).p : -1);
        var info = ph === 'play' && !g.trick.length && !S.hold && g.trickNo === 0 ? '<div class="ct-info"><b>' + tr + '</b>trump</div>' : '';
        center = trickHtml(g, cards, winP) + info;
      }
      r.center = center;
      r.extra = '';
      var myCall = lastCall(g, 0);
      r.me = '<span class="ct-mn' + (g.turn === 0 && ph !== 'result' && ph !== 'over' ? ' act' : '') + '"><b>You</b></span>' + (g.out === 0 ? '<span class="ct-mi">sitting out — partner is alone</span>' : '') +
        (ph === 'play' || ph === 'result' ? '<span class="ct-mi">won <b>' + g.tricks[0] + '</b> · team <b>' + (g.tricks[0] + g.tricks[2]) + '</b></span>' : '') + (myCall ? '<span class="ct-mi">' + myCall + '</span>' : '') +
        (g.dealer === 0 ? '<span class="ct-mi">dealer</span>' : '') + '<span class="ct-hn">hand ' + (g.handNo + 1) + '</span>';
      var L = ph === 'play' && myTurn() ? E.legal(g, 0) : null;
      var disc = ph === 'discard' && g.turn === 0 && myTurn();
      r.hand = handHtml(g.hands[0].map(function (c) { return { c: c, cls: T >= 0 && E.effSuit(c, T) === T ? 'tr' : '' }; }), { legal: L, sel: disc ? S.sel : (S.lift != null ? [S.lift] : []), hint: S.hintCards, deal: S.dealAnim, fresh: ph === 'discard' && g.dealer === 0 ? g.up : -1, inert: !((ph === 'play' && g.out !== 0) || disc) });
      r.bar = euchreBar(g);
      return r;
    },
    onCard: function (c) {
      var g = S.g;
      if (g.phase === 'discard' && g.turn === 0 && myTurn()) {
        if (S.sel[0] === c) { human({ t: 'discard', c: c }); return; }
        S.sel = [c]; SFX.pick(S.snd); render(); return;
      }
      trickCard(c, function (g2, E) { return E.legal(g2, 0); }, function (g2) { return 'Follow suit: play a ' + GLYPH[S.E.effSuit(g2.trick[0].c, g2.trump)] + (S.E.isLeft(c, g2.trump) ? ' (the left bower is trump)' : ''); });
    },
    onAct: function (a, v) {
      var g = S.g;
      if (a === 'alone') { S.alone = !S.alone; render(); return; }
      if (!myTurn() && a !== 'next') return;
      if (a === 'order' && g.phase === 'bid1') human({ t: 'order', alone: !!S.alone });
      else if (a === 'pass' && (g.phase === 'bid1' || g.phase === 'bid2')) human({ t: 'pass' });
      else if (a === 'call' && g.phase === 'bid2') human({ t: 'call', s: +v, alone: !!S.alone });
      else if (a === 'discard' && g.phase === 'discard' && S.sel.length) human({ t: 'discard', c: S.sel[0] });
      else if (a === 'next') nextHand();
    },
    events: function (evs) {
      return trickEvents(evs, function (e) {
        var g = S.g;
        if (e.t === 'deal') S.alone = false;
        else if (e.t === 'pass' && e.p !== 0) setSay(e.p, 'pass');
        else if (e.t === 'trump') {
          var who = e.p === 0 ? 'You' : SEAT4[e.p];
          flash(who + (e.round === 1 ? (e.p === g.dealer ? ' picks it up' : ' orders it up') : ' calls ' + GLYPH[e.s]) + (e.alone ? ' — alone!' : ''), e.alone ? 'big' : '', 1800);
          SFX.score(S.snd);
          S.says = {};
        }
        else if (e.t === 'turned-down') flash('Turned down — round two', '', 1300);
        else if (e.t === 'redeal') flash('Everyone passed — new deal', 'warn', 1600);
      });
    },
    hintMarks: function (a) {
      if (a.t === 'play' || a.t === 'discard') return { cards: [a.c] };
      if (a.t === 'order') return { act: a.alone ? 'order-alone' : 'order' };
      if (a.t === 'call') return { act: 'call:' + a.s + (a.alone ? '-alone' : '') };
      if (a.t === 'pass') return { act: 'pass' };
      return {};
    },
    describe: function (a) {
      var g = S.g;
      if (a.t === 'play') return 'play ' + mc(a.c);
      if (a.t === 'discard') return 'discard ' + mc(a.c);
      if (a.t === 'order') return (g.dealer === 0 ? 'pick it up' : 'order it up') + (a.alone ? ' and go alone' : '');
      if (a.t === 'call') return 'call ' + suitTag(a.s) + (a.alone ? ' and go alone' : '');
      if (a.t === 'pass') return 'pass';
      return '';
    },
    result: function (g, last) { return euchreResultHtml(g, last); }
  };
  function lastCall(g, p) {
    var c = null;
    (g.calls || []).forEach(function (x) { if (x.p === p) c = x; });
    if (!c) return '';
    if (c.t === 'pass') return g.trump >= 0 ? '' : 'passed';
    if (c.t === 'order') return (p === g.dealer ? 'picked up' : 'ordered up') + (c.alone ? ' · alone' : '');
    return 'called ' + GLYPH[c.s] + (c.alone ? ' · alone' : '');
  }
  function euchreBar(g) {
    var hint = S.hintText ? '<div class="ct-hint">' + S.hintText + '</div>' : '', ph = g.phase, E = S.E;
    var alone = '<button type="button" class="ct-a tog' + (S.alone ? ' on' : '') + (S.hintAct && /alone/.test(S.hintAct) ? ' hint' : '') + '" data-act="alone" aria-pressed="' + (S.alone ? 'true' : 'false') + '">' + (S.alone ? '☑' : '☐') + ' Alone</button>';
    if (ph === 'bid1') {
      if (!myTurn()) return '<div class="ct-msgline">' + SEAT4[g.turn] + ' to call<span class="ct-dots"></span></div>';
      var dealerMe = g.dealer === 0;
      return hint + '<div class="ct-msgline you">' + (dealerMe ? 'Pick up ' : 'Order up ') + mc(g.up) + ' — ' + suitTag(suitOf(g.up)) + ' trump?</div><div class="ct-acts">' +
        '<button type="button" class="ct-a' + (S.hintAct === 'pass' ? ' hint' : '') + '" data-act="pass">Pass</button>' + alone +
        '<button type="button" class="ct-a pri' + (S.hintAct && S.hintAct.indexOf('order') === 0 ? ' hint' : '') + '" data-act="order">' + (dealerMe ? 'Pick it up' : 'Order up') + '</button></div>';
    }
    if (ph === 'bid2') {
      if (!myTurn()) return '<div class="ct-msgline">' + SEAT4[g.turn] + ' to call<span class="ct-dots"></span></div>';
      var stuck = g.dealer === 0 && g.opts.stick, out = suitOf(g.up), btns = '';
      for (var s = 0; s < 4; s++) if (s !== out) btns += '<button type="button" class="ct-a suit' + (s % 2 ? ' r' : '') + (S.hintAct && S.hintAct.indexOf('call:' + s) === 0 ? ' hint' : '') + '" data-act="call" data-v="' + s + '" aria-label="Call ' + SUIT_NAME[s] + '">' + GLYPH[s] + '</button>';
      return hint + '<div class="ct-msgline you">' + (stuck ? 'Stuck with it — name trump' : 'Name trump or pass') + '</div><div class="ct-acts">' + btns + alone +
        (stuck ? '' : '<button type="button" class="ct-a' + (S.hintAct === 'pass' ? ' hint' : '') + '" data-act="pass">Pass</button>') + '</div>';
    }
    if (ph === 'discard') {
      if (!myTurn()) return '<div class="ct-msgline">' + SEAT4[g.turn] + ' picks up and discards<span class="ct-dots"></span></div>';
      if (!S.sel.length) return hint + '<div class="ct-msgline you">You picked up ' + mc(g.up) + ' — tap a card to discard</div>';
      return hint + '<div class="ct-msgline you">Discard ' + mc(S.sel[0]) + '?</div><div class="ct-acts"><button type="button" class="ct-a pri" data-act="discard">Discard ' + mc(S.sel[0]) + '</button></div>';
    }
    if (ph === 'play') {
      if (S.hold) return '<div class="ct-msgline">' + SEAT4[S.hold.w] + ' ' + (S.hold.w === 0 ? 'take' : 'takes') + ' the trick</div>';
      if (g.out === 0) return '<div class="ct-msgline">Your partner is playing alone<span class="ct-dots"></span></div>';
      if (myTurn()) {
        var t;
        if (!g.trick.length) t = 'Your lead · ' + suitTag(g.trump) + ' trump';
        else {
          var ls = E.effSuit(g.trick[0].c, g.trump), has = g.hands[0].some(function (c) { return E.effSuit(c, g.trump) === ls; });
          t = has ? 'Follow ' + suitTag(ls) + (ls === g.trump ? ' (trump)' : '') : 'No ' + suitTag(ls) + ' — trump or throw';
        }
        if (S.prefs.confirm) t += S.lift != null ? ' · tap again' : ' · tap twice';
        return hint + '<div class="ct-msgline you">' + t + '</div>';
      }
      return '<div class="ct-msgline">' + SEAT4[g.turn] + ' to play<span class="ct-dots"></span></div>';
    }
    if (ph === 'result') return '<div class="ct-acts"><button type="button" class="ct-a pri" data-act="next">Next hand →</button></div>';
    return '';
  }
  function euchreResultHtml(g, last) {
    var r = g.res;
    if (!r) return '';
    var us = r.makers === 0, mk = SEAT4[r.maker], title, big;
    if (r.euchre) { title = 'EUCHRED!'; big = us ? 'Euchred — they score 2' : 'Euchred them — +2'; }
    else if (r.march) { title = r.alone ? 'LONE MARCH!' : 'MARCH!'; big = (us ? 'We' : 'They') + ' take all five — +' + r.pts; }
    else { title = 'HAND ' + g.hist.filter(function (h) { return !h.redeal; }).length; big = (us ? 'We' : 'They') + ' make it — +' + r.pts; }
    var good = r.to === 0;
    return resHead(title, big, good, last) +
      '<p class="ct-sub">' + mk + ' made ' + suitTag(r.trump) + ' trump' + (r.alone ? ' and went alone' : '') + ' · makers took <b>' + r.took + '</b> of 5</p>' +
      (last ? '' : '<div class="ct-tots">' + stat('Us', g.scores[0], 'you', (g.tricks[0] + g.tricks[2]) + ' tricks') + stat('Them', g.scores[1], 'cpu', (g.tricks[1] + g.tricks[3]) + ' tricks') + stat('Game to', g.opts.target) + '</div>') + histTable(g);
  }
  // shared trick-game card taps and events
  function trickCard(c, legalFn, whyFn) {
    var g = S.g, E = S.E;
    if (g.phase !== 'play' || !myTurn()) return;
    if (legalFn(g, E).indexOf(c) < 0) { refuse(c, whyFn(g)); return; }
    if (S.prefs.confirm && S.lift !== c) { S.lift = c; SFX.pick(S.snd); render(); return; }
    human({ t: 'play', c: c });
  }
  function trickEvents(evs, extra) {
    var g = S.g, tr = null;
    evs.forEach(function (e) {
      if (e.t === 'deal') { S.dealAnim = true; S.says = {}; S.sel = []; }
      else if (e.t === 'play') { S.fresh = e.c; SFX.card(S.snd); if (e.p !== 0) S.says[e.p] = null; }
      else if (e.t === 'trick') tr = e;
      else if (e.t === 'bid') { SFX.pick(S.snd); }
      extra(e);
    });
    if (tr) { trickHold(g, tr); return true; }
    return false;
  }
  function refuse(c, why) {
    SFX.bad(S.snd);
    flash(why, 'warn', 1500);
    var el = S.handEl.querySelector('[data-c="' + c + '"] .ct-c');
    if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  }

  // ================= flow =================
  function view() { return V[S.gid]; }
  function persist() {
    if (!S || !S.g || !S.E) return;
    if (S.g.phase === 'over') { sdel(saveKey(S.gid)); return; }
    sset(saveKey(S.gid), JSON.stringify(packSave(S.gid, S.g, S.E.summary(S.g), Date.now())));
  }
  function render() {
    if (!S) return;
    syncHead();
    if (!S.g) { S.gameEl.style.display = 'none'; S.pickEl.style.display = ''; renderPicker(); return; }
    S.pickEl.style.display = 'none'; S.gameEl.style.display = '';
    S.root.style.setProperty('--ct-sweep', pace().sweep + 'ms');
    var r = view().regions(S.g);
    S.tableEl.classList.toggle('two', !!r.two);
    S.tableEl.classList.toggle('four', !r.two);
    put(S.scoreEl, r.score);
    put(S.slots.t, r.slots.t || '');
    put(S.slots.l, r.slots.l || '');
    put(S.slots.r, r.slots.r || '');
    put(S.centerEl, r.center);
    if (S.gid === 'cribbage') syncBoard(); else { S.boardFor = null; put(S.extraEl, r.extra || ''); }
    put(S.meEl, r.me);
    put(S.handEl, r.hand);
    S.handEl.classList.toggle('turn', myTurn());
    put(S.barEl, r.bar);
    S.dealAnim = false;
  }
  function syncHead() {
    var h = S.head, g = S.g;
    var sb = h.querySelector('[data-h="sound"]');
    sb.innerHTML = S.snd.on ? IC.sndOn : IC.sndOff; sb.classList.toggle('on', S.snd.on);
    sb.title = S.snd.on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-label', sb.title);
    h.querySelector('[data-h="home"]').disabled = !g;
    var hb = h.querySelector('[data-h="hint"]');
    hb.disabled = !g || !myTurn();
    hb.classList.toggle('on', !!S.hintText);
    var ub = h.querySelector('[data-h="undo"]');
    ub.style.display = g && isEasy() ? '' : 'none';
    ub.disabled = !S.undo || !!S.sheet || !!S.hold;
    var title = S.panel.querySelector('.cade-panel-title');
    if (title) title.textContent = g ? GMAP[S.gid].glyph + ' ' + GMAP[S.gid].name : '♣ Card Table';
  }
  function delayFor(g) {
    var P = pace();
    if (S.gid === 'cribbage' && g.phase === 'discard') return P.cpu * 0.6;
    if (S.gid === 'cribbage' && g.phase === 'cut') return P.cpu * 0.8;
    return P.cpu * (0.75 + Math.random() * 0.5);
  }
  function flow() {
    if (!S || !S.g || S.sheet || S.hold || S.timer) return;
    if (paused()) return;
    var g = S.g, E = S.E;
    if (g.phase === 'over') { gameOver(); return; }
    if ((g.phase === 'result') && !S.sheet) { render(); showSheet('result'); return; }
    var p = E.toAct(g);
    if (p > 0) {
      render();
      later(delayFor(g), function () {
        var a = E.ai(g, p);
        if (!a || !doAct(p, a)) { console.warn('card table: the computer could not move', S.gid, g.phase, a); }
      });
      return;
    }
    render();
    if (p === 0 && myTurn() && !S.turnBeep) { S.turnBeep = true; SFX.turn(S.snd); }
  }
  // A human move: take an undo snapshot first (Easy), then act.
  function human(a) {
    var g = S.g;
    if (!myTurn() && !(S.gid === 'cribbage' && g.phase === 'discard')) return;
    var snap = isEasy() ? JSON.stringify(packSave(S.gid, g, '', 0).g) : null;
    if (doAct(0, a)) { if (snap) { S.undo = snap; syncHead(); } }
  }
  function doAct(p, a) {
    var g = S.g, E = S.E;
    if (!E.act(g, p, a)) return false;
    if (p === 0) { S.lift = null; S.kb = null; S.turnBeep = false; if (S.gid !== 'gin' || a.t !== 'draw') S.sel = []; }
    clearHint();
    var evs = g.ev.splice(0);
    if (evs.some(function (e) { return e.t === 'deal'; })) S.undo = null;
    persist();
    if (p === 0 && a.t === 'play') say('You play the ' + cardName(a.c));
    else if (p !== 0 && a.t === 'play') say((S.gid === 'cribbage' ? 'CPU' : SEAT4[p]) + ' plays the ' + cardName(a.c));
    var held = view().events(evs, p);
    if (g.phase === 'over') { S.undo = null; }
    if (!held) { render(); flow(); }
    return true;
  }
  function nextHand() {
    var g = S.g;
    if (!g || g.phase !== 'result') return;
    S.sheet = null; showSheet(null);
    S.dealAnim = true;
    doAct(0, { t: 'next' });
  }
  function clearHint() { if (S) { S.hintText = ''; S.hintCards = null; S.hintAct = ''; } }
  function showHint() {
    if (!S || !S.g || !myTurn()) return;
    if (S.hintText) { clearHint(); render(); return; }
    var a = S.E.ai(S.g, 0, 'hard');
    if (!a) return;
    var m = view().hintMarks(a) || {};
    S.hintCards = m.cards || null; S.hintAct = m.act || '';
    S.hintText = '<b>Hint:</b> ' + view().describe(a) + (a.why ? ' — ' + esc(a.why) : '');
    if (S.gid === 'cribbage' && a.t === 'discard' && S.g.phase === 'discard') S.sel = a.cards.slice();
    if (S.gid === 'gin' && a.t === 'discard') S.sel = [a.c];
    if (S.gid === 'euchre' && a.t === 'discard') S.sel = [a.c];
    if (a.alone != null && S.gid === 'euchre') S.alone = !!a.alone;
    SFX.pick(S.snd);
    render();
  }
  function undo() {
    if (!S || !S.undo || S.sheet || S.hold) return;
    var o = JSON.parse(S.undo), g = S.E.normGame(o);
    if (!g) { S.undo = null; syncHead(); return; }
    cancel();
    S.g = g; S.undo = null; S.sel = []; S.lift = null; S.fresh = -1; S.hold = null; S.says = {}; clearHint();
    persist();
    flash('Move taken back', '', 1100);
    render(); flow();
  }
  function gameOver() {
    var g = S.g, E = S.E, key = S.gid + ':' + g.rs + ':' + g.handNo;
    if (S.recorded !== key) {
      S.recorded = key;
      var res = E.result(g);
      S.recNotes = recordGame(S.stats, S.gid, res, Date.now());
      sset(STAT_KEY, JSON.stringify(S.stats));
      sdel(saveKey(S.gid)); delete S.saves[S.gid];
      if (res.won) { SFX.win(S.snd); setTimeout(function () { if (S) burst('♣♦♠♥★', 26); }, 80); } else SFX.lose(S.snd);
    }
    render();
    showSheet('over');
  }

  // ================= sheets =================
  function showSheet(kind) {
    S.sheet = kind || null;
    var h = '';
    if (kind === 'help') h = helpHtml();
    else if (kind === 'stats') h = statsHtml();
    else if (kind === 'result') h = '<div class="ct-card wide">' + view().result(S.g) + '<div class="ct-btns"><button type="button" class="ct-go pri" data-act="next">Next hand →</button></div></div>';
    else if (kind === 'over') h = overHtml();
    S.ovl.innerHTML = h;
    S.ovl.style.display = kind ? '' : 'none';
    S.wrap.classList.toggle('dim', !!kind);
    S.ovl.scrollTop = 0;
    if (kind && !S.coarse) { var f = S.ovl.querySelector('.ct-go.pri') || S.ovl.querySelector('.ct-go'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } }
    syncHead();
  }
  function closeSheet() {
    if (!S || !S.sheet) return false;
    var k = S.sheet;
    if (k === 'result') { nextHand(); return true; }
    if (k === 'over') { toPicker(); return true; }
    showSheet(null);
    try { S.root.focus({ preventScroll: true }); } catch (e) {}
    render(); flow();
    return true;
  }
  function helpHtml() {
    var G = GMAP[S.gid || S.open || 'cribbage'];
    return '<div class="ct-card"><div class="ct-title">' + esc(G.name.toUpperCase()) + '</div>' + G.rules.map(function (p) { return '<p>' + p + '</p>'; }).join('') +
      '<div class="ct-keys"><span><b>Hint</b> shows what the computer would do in your seat · <b>Undo</b> takes back your last move on Easy</span><span><b>←/→</b> pick a card · <b>Enter</b> play / select · <b>H</b> hint · <b>U</b> undo · <b>Esc</b> close</span></div>' +
      '<button type="button" class="ct-go" data-act="close">Got it</button></div>';
  }
  function statsHtml() {
    var rows = GAMES.map(function (G) {
      var s = S.stats[G.id], pct = s.games ? Math.round(100 * s.wins / s.games) + '%' : '–';
      var extra = G.stats.map(function (f) { return '<span><i>' + esc(f[1]) + '</i><b>' + (s[f[0]] || '–') + '</b></span>'; }).join('');
      return '<div class="ct-srow"><div class="ct-srh"><span class="ct-gg sm">' + G.glyph + '</span><b>' + G.name + '</b><span class="ct-wl">' + s.wins + '–' + s.losses + ' <i>' + pct + '</i></span></div>' +
        '<div class="ct-sx"><span><i>Games</i><b>' + s.games + '</b></span><span><i>Best streak</i><b>' + (s.bestStreak || '–') + '</b></span><span><i>Biggest win</i><b>' + (s.bestMargin || '–') + '</b></span>' + extra + '</div>' +
        (S.resetArm === G.id ? '<div class="ct-confirm">Reset ' + G.name + ' records? <button type="button" class="ct-lnk danger" data-act="reset-yes" data-v="' + G.id + '">Reset</button> <button type="button" class="ct-lnk" data-act="reset-no">Cancel</button></div>'
          : '<button type="button" class="ct-lnk sm" data-act="reset" data-v="' + G.id + '">reset</button>') + '</div>';
    }).join('');
    return '<div class="ct-card wide"><div class="ct-title">RECORDS</div>' + rows + '<button type="button" class="ct-go" data-act="close">Back</button></div>';
  }
  function overHtml() {
    var g = S.g, E = S.E, res = E.result(g), G = GMAP[S.gid], team = G.seats === 4, extra = '';
    var title = res.won ? (team ? 'Your team wins!' : 'You win!') : (team ? 'They win' : 'The CPU wins');
    if (S.gid === 'cribbage') {
      var m = Math.abs(res.margin);
      extra = '<p class="ct-sub">' + (res.won ? 'You pegged out' : 'The CPU pegged out') + ' — by ' + plural(m, 'point') + (m <= 3 ? ', a close one' : '') + '</p>';
      if (g.skunk) extra += '<p class="ct-sub"><b>' + (g.skunk === 2 ? 'Double skunk!' : 'Skunk!') + '</b> ' + (res.won ? 'The CPU' : 'You') + ' didn’t reach ' + (g.opts.target - (g.skunk === 2 ? 60 : 30)) + '</p>';
      extra += '<div class="ct-sx c">' + [['your best hand', g.best.hand], ['best crib', g.best.crib], ['best peg play', g.best.peg]].map(function (x) { return '<span><i>' + x[0] + '</i><b>' + x[1] + '</b></span>'; }).join('') + '</div>';
    }
    if (S.gid === 'gin' && g.fin) {
      var f = g.fin, w = f.w;
      extra = (g.res ? ginResultHtml(g, true) : '') +
        '<pre class="ct-tab">' + esc(pad('', 12) + pad('You', 8, true) + pad('CPU', 8, true)) + '\n' +
        esc(pad('Points', 12) + pad(f.base[0], 8, true) + pad(f.base[1], 8, true)) + '\n' +
        esc(pad('Boxes ×25', 12) + pad(f.boxes[0] * 25, 8, true) + pad(f.boxes[1] * 25, 8, true)) + '\n' +
        esc(pad('Game', 12) + pad(w === 0 ? 100 : 0, 8, true) + pad(w === 1 ? 100 : 0, 8, true)) + '\n' +
        (f.shutout ? esc(pad('Shutout ×2', 12) + pad(w === 0 ? '×2' : '', 8, true) + pad(w === 1 ? '×2' : '', 8, true)) + '\n' : '') +
        '<b>' + esc(pad('Total', 12) + pad(f.totals[0], 8, true) + pad(f.totals[1], 8, true)) + '</b></pre>';
    }
    if ((S.gid === 'spades' || S.gid === 'euchre') && g.res) extra = view().result(g, true);
    var notes = (S.recNotes || []).map(function (n) { return '<div class="ct-new">' + esc(n) + '</div>'; }).join('');
    var s = S.stats[S.gid];
    return '<div class="ct-card wide"><div class="ct-title">GAME OVER</div><div class="ct-big' + (res.won ? '' : ' lose') + '">' + title + '</div>' +
      '<div class="ct-tots">' + stat(team ? 'Us' : 'You', res.my, 'you') + stat(team ? 'Them' : 'CPU', res.opp, 'cpu') + stat('Record', s.wins + '–' + s.losses) + '</div>' + extra + notes +
      '<div class="ct-btns"><button type="button" class="ct-go pri" data-act="again">Play again</button><button type="button" class="ct-go" data-act="picker">All games</button></div></div>';
  }

  // ================= picker =================
  function renderPicker() {
    var open = S.open, html = '<div class="ct-ph"><b>CARD TABLE</b><span>four classics against the computer</span></div><div class="ct-glist">';
    GAMES.forEach(function (G) {
      var s = S.stats[G.id], sv = S.saves[G.id], isOpen = open === G.id, o = S.prefs.opts[G.id];
      html += '<div class="ct-gc' + (isOpen ? ' open' : '') + '">' +
        '<button type="button" class="ct-gh" data-pick="' + G.id + '" aria-expanded="' + isOpen + '"><span class="ct-gg' + (G.glyph === '♦' || G.glyph === '♥' ? ' r' : '') + '">' + G.glyph + '</span>' +
        '<span class="ct-gn"><b>' + G.name + '</b><em>' + G.who + '</em></span>' +
        '<span class="ct-gs">' + (sv ? '<span class="ct-dot" title="Game in progress"></span>' : '') + (s.games ? '<b>' + s.wins + '–' + s.losses + '</b>' : '<i>new</i>') + '</span></button>';
      if (isOpen) {
        html += '<div class="ct-gb"><p class="ct-blurb">' + G.blurb + '</p>' +
          G.opts.map(function (spec) { return '<div class="ct-sec"><div class="ct-h">' + spec.label + '</div>' + seg(G.id + '.' + spec.key, spec.options, o[spec.key]) + '</div>'; }).join('');
        if (S.busy === G.id) html += '<div class="ct-load">Shuffling<span class="ct-dots"></span></div>';
        else {
          if (S.newArm === G.id) html += '<div class="ct-confirm">Start over and drop the game in progress? <button type="button" class="ct-lnk danger" data-act="new-yes" data-v="' + G.id + '">Yes, new game</button> <button type="button" class="ct-lnk" data-act="new-no">Keep it</button></div>';
          html += '<div class="ct-btns">' + (sv ? '<button type="button" class="ct-go pri" data-act="resume" data-v="' + G.id + '">Resume<span>' + esc(sv.sum) + '</span></button>' : '') +
            '<button type="button" class="ct-go' + (sv ? '' : ' pri') + '" data-act="new" data-v="' + G.id + '">' + (sv ? 'New game' : 'Deal') + '<span>' + G.opts.map(function (spec) { var x = spec.options.filter(function (q) { return q.v === o[spec.key]; })[0]; return x ? x.l.toLowerCase() : ''; }).join(' · ') + '</span></button></div>';
        }
        html += '<button type="button" class="ct-lnk" data-act="rules" data-v="' + G.id + '">Full rules</button></div>';
      }
      html += '</div>';
    });
    html += '</div><div class="ct-pf"><div class="ct-sec"><div class="ct-h">Pace</div>' + seg('pace', Object.keys(PACES).map(function (k) { return { v: k, l: PACES[k].name }; }), S.prefs.pace) + '</div>' +
      '<div class="ct-sec"><div class="ct-h">Playing a card</div>' + seg('confirm', [{ v: false, l: 'One tap' }, { v: true, l: 'Tap twice' }], S.prefs.confirm) + '</div>' +
      '<button type="button" class="ct-lnk" data-act="stats">Records</button></div>';
    put(S.pickEl, html);
  }
  function savePrefs() { sset(PREF_KEY, JSON.stringify(S.prefs)); }
  function startGame(gid, resume) {
    S.busy = gid; render();
    loadEngine(gid).then(function (E) {
      if (!S) return;
      S.busy = null;
      var g = null;
      if (resume) {
        var env = S.saves[gid];
        g = env ? E.normGame(env.g) : null;
        if (!g) { toast('That saved game couldn’t be read — dealing a new one', 'error'); sdel(saveKey(gid)); delete S.saves[gid]; }
      }
      if (!g) g = E.newGame(S.prefs.opts[gid], (Math.random() * 4294967296) | 0);
      S.gid = gid; S.E = E; S.g = g; S.prefs.last = gid; savePrefs();
      S.sel = []; S.lift = null; S.kb = null; S.hold = null; S.fresh = -1; S.says = {}; S.undo = null; S.newArm = null; S.alone = false; S.claim = 0; S.newCard = -1;
      S.serial = (S.serial || 0) + 1; S.recorded = ''; S.recNotes = []; S.boardFor = null; S.extraEl.innerHTML = ''; S.extraEl._h = '';
      clearHint();
      var evs = g.ev.splice(0);
      if (!resume && gid === 'cribbage' && g.cutDeal) setTimeout(function () { if (S && S.g === g) flash('Cut for deal: you ' + mc(g.cutDeal[0]) + ', CPU ' + mc(g.cutDeal[1]) + ' — ' + (g.dealer === 0 ? 'you deal' : 'CPU deals'), '', 2600); }, 60);
      S.dealAnim = !resume;
      if (!resume) view().events(evs, -1);
      persist();
      showSheet(null);
      render();
      try { S.root.focus({ preventScroll: true }); } catch (e) {}
      flow();
    }, function () {
      if (!S) return;
      S.busy = null; render();
      toast('Couldn’t load ' + GMAP[gid].name + ' — are you offline?', 'error');
    });
  }
  function toPicker() {
    cancel();
    if (S.g) {
      if (S.g.phase !== 'over') { persist(); var env = readSave(jget(saveKey(S.gid)), S.gid); if (env) S.saves[S.gid] = env; }
      S.open = S.gid;
    }
    S.g = null; S.E = null; S.gid = null; S.hold = null; S.undo = null; S.newArm = null; S.sel = []; S.lift = null;
    clearHint();
    showSheet(null);
    render();
  }

  // ================= input =================
  function onKey(e) {
    if (!S || (Cade.isMinimized && Cade.isMinimized(S.panel))) return;
    var t = e.target, k = e.key;
    if (!t || !(S.panel.contains(t) || t === document.body || t === document.documentElement)) return;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return;
    if (e.ctrlKey || e.metaKey) {
      if ((k === 'z' || k === 'Z') && S.undo) { e.preventDefault(); undo(); }
      return;
    }
    if (e.altKey) return;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (S.sheet) { closeSheet(); return; }
      if (S.hintText) { clearHint(); render(); return; }
      if (S.sel.length || S.lift != null) { S.sel = []; S.lift = null; render(); return; }
      closePanel();
      return;
    }
    if (S.sheet) {
      if ((k === 'n' || k === 'N') && S.sheet === 'result') { e.preventDefault(); nextHand(); }
      return;
    }
    if (!S.g) return;
    var lk = k.toLowerCase();
    if (lk === 'h' || k === '?') { e.preventDefault(); showHint(); return; }
    if (lk === 'u') { e.preventDefault(); undo(); return; }
    var g = S.g;
    if (S.gid === 'cribbage' && g.phase === 'count' && (k === 'Enter' || lk === 'n')) {
      if (t.tagName === 'BUTTON' && k === 'Enter' && S.panel.contains(t) && !S.handEl.contains(t)) return;
      e.preventDefault(); view().onAct(g.cnt.need ? 'claim' : 'next'); return;
    }
    var cards = Array.prototype.map.call(S.handEl.querySelectorAll('button[data-c]'), function (b) { return +b.getAttribute('data-c'); });
    if (!cards.length) return;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      var i = cards.indexOf(S.kb);
      i = i < 0 ? (k === 'ArrowLeft' ? cards.length - 1 : 0) : (i + (k === 'ArrowLeft' ? -1 : 1) + cards.length) % cards.length;
      S.kb = cards[i];
      render();
      return;
    }
    if (k === 'Enter' || k === ' ') {
      var fc = t.closest ? t.closest('[data-c]') : null;
      if (t.tagName === 'BUTTON' && !fc && S.panel.contains(t)) return;     // a focused bar button handles itself
      if ((S.kb == null || cards.indexOf(S.kb) < 0) && fc) S.kb = +fc.getAttribute('data-c');
      if (S.kb == null || cards.indexOf(S.kb) < 0) return;
      e.preventDefault();
      var c = S.kb;
      if (S.prefs.confirm && (g.phase === 'play' || g.phase === 'peg')) S.lift = c;
      view().onCard(c);
    }
  }
  function teardown() {
    if (!S) return;
    var s = S;
    cancel();
    clearTimeout(s.msgT);
    if (s.g && s.E) persist();
    S = null;
    document.removeEventListener('visibilitychange', s.onVis);
    window.removeEventListener('focus', s.onVis);
    window.removeEventListener('resize', s.onResize);
    document.removeEventListener('keydown', onKey, true);
    if (s.themeObs) s.themeObs.disconnect();
    s.snd.close();
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
  }
  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    var body = '<div class="ct" tabindex="-1"><div class="ct-wrap"><div class="ct-pick"></div><div class="ct-game" style="display:none">' +
      '<div class="ct-score"></div><div class="ct-table"><div class="ct-slot p-t"></div><div class="ct-slot p-l"></div>' +
      '<div class="ct-mid"><div class="ct-center"></div><div class="ct-msg"></div><div class="ct-fx"></div></div><div class="ct-slot p-r"></div></div>' +
      '<div class="ct-extra"></div><div class="ct-me"></div><div class="ct-hand"></div><div class="ct-bar"></div></div>' +
      '<div class="ct-ovl" style="display:none"></div></div><div class="ct-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '♣ Card Table', body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'ct-hb';
    hb.innerHTML = '<button type="button" data-h="home" title="All games (this one is saved)" aria-label="All games">' + IC.home + '</button>' +
      '<button type="button" data-h="hint" title="Hint (H): what the computer would do" aria-label="Hint">' + IC.hint + '</button>' +
      '<button type="button" data-h="undo" title="Undo your last move (U)" aria-label="Undo">' + IC.undo + '</button>' +
      '<button type="button" data-h="help" title="Rules" aria-label="Rules">' + IC.help + '</button>' +
      '<button type="button" data-h="sound"></button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-x'));
    var prefs = normPrefs(jget(PREF_KEY)), saves = {};
    GAMES.forEach(function (G) { var env = readSave(jget(saveKey(G.id)), G.id); if (env) saves[G.id] = env; else if (sget(saveKey(G.id))) sdel(saveKey(G.id)); });
    var mm = window.matchMedia;
    S = {
      panel: p, head: hb, root: p.querySelector('.ct'), wrap: p.querySelector('.ct-wrap'), pickEl: p.querySelector('.ct-pick'), gameEl: p.querySelector('.ct-game'),
      scoreEl: p.querySelector('.ct-score'), tableEl: p.querySelector('.ct-table'), centerEl: p.querySelector('.ct-center'), msgEl: p.querySelector('.ct-msg'), fxEl: p.querySelector('.ct-fx'),
      extraEl: p.querySelector('.ct-extra'), meEl: p.querySelector('.ct-me'), handEl: p.querySelector('.ct-hand'), barEl: p.querySelector('.ct-bar'), ovl: p.querySelector('.ct-ovl'), liveEl: p.querySelector('.ct-live'),
      slots: { t: p.querySelector('.ct-slot.p-t'), l: p.querySelector('.ct-slot.p-l'), r: p.querySelector('.ct-slot.p-r') },
      prefs: prefs, stats: normStats(jget(STAT_KEY)), saves: saves, snd: new Snd(prefs.sound), coarse: !!(mm && mm('(pointer: coarse)').matches),
      g: null, E: null, gid: null, open: prefs.last, sheet: null, tok: 0, timer: 0, hold: null, holdStage: 0, sel: [], lift: null, kb: null, fresh: -1, says: {},
      hintText: '', hintCards: null, hintAct: '', undo: null, busy: null, newArm: null, resetArm: null, recorded: '', recNotes: [], alone: false, claim: 0, newCard: -1
    };
    p._onClose = teardown;
    S.onVis = function () { if (!S) return; if (S.hold && !S.timer) { S.hold = null; render(); } if (!document.hidden && !S.timer) flow(); };
    document.addEventListener('visibilitychange', S.onVis);
    window.addEventListener('focus', S.onVis);
    S.onResize = function () { if (S) S.coarse = !!(mm && mm('(pointer: coarse)').matches); };
    window.addEventListener('resize', S.onResize);
    p.addEventListener('cade-panel-minimize', function () { if (S && S.panel === p) { cancel(); if (S.hold) { S.hold = null; render(); } } });
    p.addEventListener('cade-panel-restore', function () { if (S && S.panel === p && S.g) { cancel(); flow(); } });
    try { S.themeObs = new MutationObserver(function () { if (S) { S.boardFor = null; render(); } }); S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}

    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      var h = b.getAttribute('data-h');
      S.snd.ensure();
      if (h === 'sound') { S.snd.on = !S.snd.on; S.prefs.sound = S.snd.on; savePrefs(); S.snd.ensure(); S.snd.tone(880, 0.07, 'sine', 0.04); syncHead(); }
      else if (h === 'home') { if (S.g) toPicker(); }
      else if (h === 'hint') showHint();
      else if (h === 'undo') undo();
      else if (h === 'help') { if (S.sheet === 'help') closeSheet(); else if (!S.sheet || S.sheet === 'stats') { cancel(); if (S.hold) { S.hold = null; } showSheet('help'); } }
      else if (h === 'stats') { if (S.sheet === 'stats') closeSheet(); else if (!S.sheet || S.sheet === 'help') { cancel(); S.hold = null; S.resetArm = null; showSheet('stats'); } }
      try { b.blur(); } catch (er) {}
    });
    function noTouch(e) { if (e.cancelable) e.preventDefault(); }
    ['gesturestart', 'gesturechange', 'dblclick'].forEach(function (t) { p.addEventListener(t, noTouch, { passive: false }); });
    [S.tableEl, S.handEl].forEach(function (el) {
      el.addEventListener('touchstart', function (e) { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
      el.addEventListener('touchend', function (e) {
        if (!e.cancelable || e.touches.length) return;
        var b = e.target.closest ? e.target.closest('button') : null;
        if (b) { e.preventDefault(); b.click(); }
      }, { passive: false });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    document.addEventListener('keydown', onKey, true);

    S.handEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-c]') : null;
      if (!b || !S || !S.g) return;
      S.snd.ensure();
      S.kb = null;
      if (!S.coarse) { try { S.root.focus({ preventScroll: true }); } catch (er) {} }
      view().onCard(+b.getAttribute('data-c'));
    });
    function onActClick(e) {
      var b = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b || !S || !S.g || b.disabled || S.hold) return;
      S.snd.ensure();
      view().onAct(b.getAttribute('data-act'), b.getAttribute('data-v'));
    }
    S.barEl.addEventListener('click', onActClick);
    S.centerEl.addEventListener('click', onActClick);
    S.ovl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      S.snd.ensure();
      var a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
      if (a === 'close') closeSheet();
      else if (a === 'next') nextHand();
      else if (a === 'again') { var gid = S.gid; S.g = null; showSheet(null); startGame(gid, false); }
      else if (a === 'picker') toPicker();
      else if (a === 'reset') { S.resetArm = v; showSheet('stats'); }
      else if (a === 'reset-no') { S.resetArm = null; showSheet('stats'); }
      else if (a === 'reset-yes' && GMAP[v]) { S.stats[v] = newGameStats(v); sset(STAT_KEY, JSON.stringify(S.stats)); S.resetArm = null; showSheet('stats'); toast(GMAP[v].name + ' records reset'); }
    });
    S.pickEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S) return;
      S.snd.ensure();
      var pick = b.getAttribute('data-pick'), set = b.getAttribute('data-set'), a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
      if (pick) { S.open = S.open === pick ? null : pick; S.newArm = null; render(); return; }
      if (set) {
        var val;
        try { val = JSON.parse(v); } catch (er) { return; }
        if (set === 'pace') S.prefs.pace = val;
        else if (set === 'confirm') S.prefs.confirm = !!val;
        else { var parts = set.split('.'); if (GMAP[parts[0]]) { S.prefs.opts[parts[0]][parts[1]] = val; S.prefs.opts[parts[0]] = normGameOpts(parts[0], S.prefs.opts[parts[0]]); } }
        savePrefs(); render(); return;
      }
      if (a === 'resume') startGame(v, true);
      else if (a === 'new') { if (S.saves[v]) { S.newArm = v; render(); } else startGame(v, false); }
      else if (a === 'new-yes') { sdel(saveKey(v)); delete S.saves[v]; S.newArm = null; startGame(v, false); }
      else if (a === 'new-no') { S.newArm = null; render(); }
      else if (a === 'rules') { S.open = v; showSheet('help'); }
      else if (a === 'stats') { S.resetArm = null; showSheet('stats'); }
    });

    render();
    try { S.root.focus({ preventScroll: true }); } catch (e) {}
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Cribbage, Gin Rummy, Spades and Euchre vs CPUs (easy/normal/hard) — hints, undo on Easy, records, resume',
    icon: '♣️',
    tags: 'game,cards,card games,cribbage,gin,gin rummy,rummy,spades,euchre,tricks,cpu,partners,board,classic',
    open: open,
    _model: MODEL
  });
})();
