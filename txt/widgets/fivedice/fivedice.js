/* Five Dice — five dice, three rolls, thirteen boxes. Alone, against the computer (three levels), pass and play
 * for 2–6, and a daily game with the same rolls for everybody. A hint from the exact expected value of the turn.
 * The rules and the computer are plain functions at the top, so node can test them:
 * node txt/widgets/fivedice/fivedice.test.js. The page part comes after.
 * Storage: cade-fivedice-prefs (the game at hand, names, choices), cade-blob:fivedice (statistics, synced). */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules
  // =========================================================================
  // boxes: 0–5 ones to sixes, 6 three of a kind, 7 four of a kind, 8 full house, 9 small straight,
  // 10 large straight, 11 five of a kind, 12 chance. A sheet is 13 numbers (-1: open) and `extra`, the further fives.
  const BOXES = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', '3 of a kind', '4 of a kind', 'Full house', 'Small straight', 'Large straight', 'Five of a kind', 'Chance'];
  const FIVE = 11, BONUS = 35, BONUS_AT = 63, EXTRA = 100;
  const counts = dice => { const c = [0, 0, 0, 0, 0, 0, 0]; for (const d of dice) c[d]++; return c; };
  const sum = dice => dice.reduce((s, d) => s + d, 0);
  function plain(box, dice) {                        // what a box gives for these dice, without the joker
    const c = counts(dice), mx = Math.max(...c);
    if (box < 6) return c[box + 1] * (box + 1);
    switch (box) {
      case 6: return mx >= 3 ? sum(dice) : 0;
      case 7: return mx >= 4 ? sum(dice) : 0;
      case 8: return c.includes(3) && c.includes(2) ? 25 : 0;
      case 9: return (c[1] && c[2] && c[3] && c[4]) || (c[2] && c[3] && c[4] && c[5]) || (c[3] && c[4] && c[5] && c[6]) ? 30 : 0;
      case 10: return (c[2] && c[3] && c[4] && c[5]) && (c[1] || c[6]) ? 40 : 0;
      case 11: return mx === 5 ? 50 : 0;
      default: return sum(dice);
    }
  }
  // Five of a kind with its box already written: the joker. The box of its number if open, else any open lower
  // box at full value, else 0 in an open upper box. → the boxes that may be written, and what each gives.
  function choices(sheet, dice) {
    const out = [], five = dice[0] && dice.every(d => d === dice[0]);
    if (five && sheet.box[FIVE] >= 0) {
      const up = dice[0] - 1, full = { 6: sum(dice), 7: sum(dice), 8: 25, 9: 30, 10: 40, 12: sum(dice) };
      if (sheet.box[up] < 0) out.push([up, plain(up, dice)]);
      else {
        for (let b = 6; b <= 12; b++) if (b !== FIVE && sheet.box[b] < 0) out.push([b, full[b]]);
        if (!out.length) for (let b = 0; b < 6; b++) if (sheet.box[b] < 0) out.push([b, 0]);
      }
      return out;
    }
    for (let b = 0; b < 13; b++) if (sheet.box[b] < 0) out.push([b, plain(b, dice)]);
    return out;
  }
  const extraFor = (sheet, dice) => (dice[0] && dice.every(d => d === dice[0]) && sheet.box[FIVE] === 50 ? 1 : 0);
  function write(sheet, box, dice) {                   // → a new sheet, or null if that box may not be written
    const c = choices(sheet, dice).find(x => x[0] === box);
    if (!c) return null;
    const box2 = sheet.box.slice(); box2[box] = c[1];
    return { box: box2, extra: sheet.extra + extraFor(sheet, dice) };
  }
  const upper = s => s.box.slice(0, 6).reduce((t, v) => t + Math.max(0, v), 0);
  const lower = s => s.box.slice(6).reduce((t, v) => t + Math.max(0, v), 0);
  const bonus = s => (upper(s) >= BONUS_AT ? BONUS : 0);
  const total = s => upper(s) + bonus(s) + lower(s) + EXTRA * s.extra;
  const done = s => s.box.every(v => v >= 0);
  const newSheet = () => ({ box: Array(13).fill(-1), extra: 0 });

  // =========================================================================
  // The best way to play a turn: every throw of five dice as a multiset (252), every kept part (462)
  // =========================================================================
  const enc = c => c[1] + 6 * (c[2] + 6 * (c[3] + 6 * (c[4] + 6 * (c[5] + 6 * c[6]))));
  const HANDS = [], HAND = new Map(), KEEPS = [], KEEP = new Map();
  (function build() {
    const rec = (face, left, c, list) => { if (face > 6) { if (!left) list.push(c.slice()); return; } for (let k = left; k >= 0; k--) { c[face] = k; rec(face + 1, left - k, c, list); } c[face] = 0; };
    for (let n = 0; n <= 5; n++) { const l = []; rec(1, n, [0, 0, 0, 0, 0, 0, 0], l); for (const c of l) { if (n === 5) { HAND.set(enc(c), HANDS.length); HANDS.push(c); } KEEP.set(enc(c), KEEPS.length); KEEPS.push(c); } }
  })();
  const FACT = [1, 1, 2, 6, 24, 120];
  // for each kept part: the throws it can become, each with its chance
  const NEXT = KEEPS.map(k => {
    const n = 5 - k.reduce((s, v) => s + v, 0), out = [];
    for (const r of KEEPS) {
      if (r.reduce((s, v) => s + v, 0) !== n) continue;
      let ways = FACT[n]; for (let f = 1; f <= 6; f++) ways /= FACT[r[f]];
      const h = k.map((v, f) => v + r[f]); out.push([HAND.get(enc(h)), ways / Math.pow(6, n)]);
    }
    return out;
  });
  // the kept parts of each throw (at most 32)
  const SUBS = HANDS.map(h => { const out = []; const rec = (f, c) => { if (f > 6) { out.push(KEEP.get(enc(c))); return; } for (let k = 0; k <= h[f]; k++) { c[f] = k; rec(f + 1, c); } c[f] = 0; }; rec(1, [0, 0, 0, 0, 0, 0, 0]); return out; });
  const handDice = h => { const d = []; for (let f = 1; f <= 6; f++) for (let k = 0; k < h[f]; k++) d.push(f); return d; };
  const HAND_DICE = HANDS.map(handDice);

  // What a written box is worth for the rest of the game: its score, less what that box gives on average (so a
  // box is not thrown away cheaply), and the upper bonus as a chance that grows or shrinks.
  const PAR = [2.1, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22.0];
  const TUNE = { par: 0.8, s: 3, extraPar: 6 };
  function bonusChance(up, open) {                     // open: the faces of the open upper boxes
    if (up >= BONUS_AT) return 1;
    if (!open.length) return 0;
    const need = BONUS_AT - up - open.reduce((t, f) => t + 3 * f, 0);
    return 1 / (1 + Math.exp(need / TUNE.s));
  }
  // value of writing each box with each of the 252 throws → Float64Array(252) of the best, and its box
  function finals(sheet, plainOnly) {
    const v = new Float64Array(252), at = new Int8Array(252), up = upper(sheet), openUp = [];
    for (let b = 0; b < 6; b++) if (sheet.box[b] < 0) openUp.push(b + 1);
    const before = bonusChance(up, openUp), fiveOpen = sheet.box[FIVE] < 0;
    for (let h = 0; h < 252; h++) {
      const dice = HAND_DICE[h], ch = choices(sheet, dice), x = extraFor(sheet, dice) * EXTRA;
      let best = -1e9, bb = -1;
      for (const [b, s] of ch) {
        let val = s + x;
        if (!plainOnly) {
          val -= TUNE.par * PAR[b];
          if (b < 6) val += BONUS * (bonusChance(up + s, openUp.filter(f => f !== b + 1)) - before);
          if (b === FIVE && s === 0 && fiveOpen) val -= TUNE.extraPar;           // gives up the further fives too
        }
        if (val > best) { best = val; bb = b; }
      }
      v[h] = best; at[h] = bb;
    }
    return { v, at };
  }
  // expected values: for 0, 1 or 2 rolls left; keep[r][k] = expected value of keeping k with r rolls to come
  function plan(sheet, plainOnly) {
    const f = finals(sheet, plainOnly), V = [f.v], KV = [null];
    for (let r = 1; r <= 2; r++) {
      const prev = V[r - 1], kv = new Float64Array(KEEPS.length);
      for (let k = 0; k < KEEPS.length; k++) { let e = 0; for (const [h, p] of NEXT[k]) e += p * prev[h]; kv[k] = e; }
      const v = new Float64Array(252);
      for (let h = 0; h < 252; h++) { let m = -1e9; for (const k of SUBS[h]) if (kv[k] > m) m = kv[k]; v[h] = m; }
      KV.push(kv); V.push(v);
    }
    return { V, KV, at: f.at };
  }
  // the advice for these dice with `left` rolls left: { write: box } or { keep: [true/false × 5] }, and the values
  function advise(sheet, dice, left, P) {
    P = P || plan(sheet);
    const h = HAND.get(enc(counts(dice))), now = P.V[0][h];
    if (!left) return { write: P.at[h], value: now };
    let best = -1e9, bk = -1;
    for (const k of SUBS[h]) if (P.KV[left][k] > best + 1e-9) { best = P.KV[left][k]; bk = k; }
    if (now >= best - 1e-9) return { write: P.at[h], value: now };
    const want = KEEPS[bk].slice(), keep = dice.map(d => (want[d] > 0 ? (want[d]--, true) : false));
    return { keep, value: best };
  }

  // =========================================================================
  // The computer: 1 keeps the most of one number and writes the most points; 2 plays the turn exactly for
  // points alone; 3 plays it exactly with the box values above (the hint)
  // =========================================================================
  const LEVELS = [{ name: 'Easy' }, { name: 'Medium' }, { name: 'Hard' }];
  function cpuStep(sheet, dice, left, level, rnd, P) {
    if (level >= 2) return advise(sheet, dice, left, P || plan(sheet, level === 2));
    const ch = choices(sheet, dice);
    if (left && rnd() < 0.3) left = 0;                                           // easy is impatient
    if (left) {
      const c = counts(dice); let face = 6;
      for (let f = 6; f >= 1; f--) if (c[f] > c[face]) face = f;
      if (plain(10, dice) && sheet.box[10] < 0) return { write: 10 };
      if (c[face] === 5 && ch.some(x => x[1] >= 50)) return { write: ch.reduce((a, x) => (x[1] > a[1] ? x : a))[0] };
      const run = [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]].find(r => r.every(f => c[f]));
      if (run && sheet.box[10] < 0) { const seen = {}; return { keep: dice.map(d => { const ok = run.includes(d) && !seen[d]; seen[d] = 1; return ok; }) }; }
      return { keep: dice.map(d => d === face && c[face] >= 2) };
    }
    let best = null;
    for (const x of ch) { const v = x[1] - (rnd() < 0.3 ? rnd() * 10 : 0) - (x[0] === 12 ? 6 : 0); if (!best || v > best[1]) best = [x[0], v]; }
    return { write: best[0] };
  }

  // =========================================================================
  // The daily game: the same dice for everybody, by day, turn, roll and place (not by what is held)
  // =========================================================================
  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
  const dailyDie = (day, turn, roll, place) => 1 + (hash('five-' + day + '-' + turn + '-' + roll + '-' + place) % 6);
  const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // =========================================================================
  // What is kept
  // =========================================================================
  const int = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : lo);
  function cleanSheet(s) {
    if (!s || !Array.isArray(s.box) || s.box.length !== 13) return newSheet();
    return { box: s.box.map((v, b) => (v == null || +v < 0 || !Number.isFinite(+v) ? -1 : int(v, 0, b < 6 ? 5 * (b + 1) : b === FIVE ? 50 : b === 8 ? 25 : b === 9 ? 30 : b === 10 ? 40 : 30))), extra: int(s.extra, 0, 12) };
  }
  // the game at hand: players [{ name, cpu, sheet }], turn (whose), dice, held, rolls (used, 0–3), round, mode, level, day, last (for undo)
  function cleanGame(g) {
    if (!g || typeof g !== 'object' || !Array.isArray(g.players) || !g.players.length || g.players.length > 6) return null;
    const mode = ['solo', 'cpu', 'pass', 'daily'].includes(g.mode) ? g.mode : 'solo';
    const players = g.players.map((p, i) => ({ name: String((p && p.name) || 'Player ' + (i + 1)).replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player ' + (i + 1), cpu: !!(p && p.cpu), sheet: cleanSheet(p && p.sheet) }));
    if ((mode === 'solo' || mode === 'daily') && players.length !== 1) return null;
    if (mode === 'cpu' && (players.length !== 2 || !players[1].cpu)) return null;
    const rolls = int(g.rolls, 0, 3), dice = Array.isArray(g.dice) && g.dice.length === 5 && g.dice.every(d => d >= 1 && d <= 6) ? g.dice.map(d => int(d, 1, 6)) : null;
    const out = { mode, players, turn: int(g.turn, 0, players.length - 1), rolls: dice ? rolls : 0, dice: dice && rolls ? dice : null,
      held: Array.isArray(g.held) && g.held.length === 5 && dice && rolls ? g.held.map(Boolean) : [false, false, false, false, false],
      level: int(g.level, 1, 3), day: typeof g.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(g.day) ? g.day : null, last: null };
    if (mode === 'daily' && !out.day) return null;
    const L = g.last;
    if (L && Number.isInteger(L.p) && L.p >= 0 && L.p < players.length && Number.isInteger(L.b) && L.b >= 0 && L.b < 13 && Array.isArray(L.dice) && L.dice.length === 5 && L.dice.every(d => d >= 1 && d <= 6) && players[L.p].sheet.box[L.b] >= 0 && !out.dice)
      out.last = { p: L.p, b: L.b, dice: L.dice.slice(), held: Array.isArray(L.held) ? L.held.map(Boolean).slice(0, 5) : [false, false, false, false, false], rolls: int(L.rolls, 1, 3), x: L.x ? 1 : 0, turn: int(L.turn, 0, players.length - 1) };
    return out;
  }
  // statistics: per device [games alone, their total, best, then won/lost/drawn against level 1, 2, 3]; daily scores by day
  const ZERO = () => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  function clean(d) {
    const out = { n: {}, d: {} };
    if (!d || typeof d !== 'object') return out;
    if (d.n && typeof d.n === 'object') for (const dev of Object.keys(d.n).slice(0, 50)) {
      if (!/^[\w-]{1,40}$/.test(dev) || !Array.isArray(d.n[dev])) continue;
      out.n[dev] = ZERO().map((z, i) => int(d.n[dev][i], 0, i === 1 ? 1e8 : 1e6));
      out.n[dev][2] = Math.min(out.n[dev][2], 1575);
    }
    if (d.d && typeof d.d === 'object') {
      const days = Object.keys(d.d).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-120);
      for (const k of days) out.d[k] = int(d.d[k], 0, 1575);
    }
    return out;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const out = { n: {}, d: {} };
    for (const dev of new Set([...Object.keys(a.n), ...Object.keys(b.n)])) { const x = a.n[dev] || ZERO(), y = b.n[dev] || ZERO(); out.n[dev] = x.map((v, i) => Math.max(v, y[i])); }
    for (const k of new Set([...Object.keys(a.d), ...Object.keys(b.d)])) out.d[k] = Math.max(a.d[k] == null ? -1 : a.d[k], b.d[k] == null ? -1 : b.d[k]);
    return clean(out);
  }
  function totals(d) {
    const t = ZERO();
    for (const dev of Object.keys(d.n)) d.n[dev].forEach((v, i) => { t[i] = i === 2 ? Math.max(t[i], v) : t[i] + v; });
    return t;
  }

  const Game = { BOXES, FIVE, plain, choices, write, extraFor, upper, lower, bonus, total, done, newSheet, counts,
    HANDS, KEEPS, NEXT, SUBS, plan, advise, finals, TUNE, PAR, LEVELS, cpuStep, dailyDie, today, hash, cleanGame, cleanSheet, clean, merge, totals };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('fivedice.css');
  const ID = 'fivedice';
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const faceHTML = v => Array.from({ length: 9 }, (x, i) => '<s' + (PIPS[v] && PIPS[v].includes(i) ? ' class="on"' : '') + '></s>').join('');
  const NAMES = ['one', 'two', 'three', 'four', 'five', 'six'];

  function open() {
    const F = K.panel({
      id: ID, title: '🎲 Five Dice', game: true, sound: true, size: [420, 700],
      html: `
        <div class="fd-top"></div>
        <div class="fd-sheet ck-stage">
          <div class="fd-col">${[0, 1, 2, 3, 4, 5].map(box).join('')}<div class="fd-row fd-bonus"><span class="fd-l">Bonus</span><b class="fd-v"></b></div></div>
          <div class="fd-col">${[6, 7, 8, 9, 10, 11, 12].map(box).join('')}</div>
        </div>
        <div class="fd-dice">${[0, 1, 2, 3, 4].map(i => `<button class="fd-die blank" data-i="${i}" aria-label="Die ${i + 1}"><i>${faceHTML(0)}</i><small>Held</small></button>`).join('')}</div>
        <div class="ck-bar fd-bar">
          <button class="ck-tool" data-act="undo" aria-label="Undo">${K.icon('undo')}Undo</button>
          <button class="fd-roll" data-act="roll"><b>Roll</b><span class="fd-left"><i></i><i></i><i></i></span></button>
          <button class="ck-tool" data-act="hint" aria-label="Hint">${K.icon('hint')}Hint</button>
        </div>`,
      head: [{ id: 'fresh', icon: 'plus', title: 'New game', run: () => choose() }, { id: 'stats', icon: 'chart', title: 'Statistics', run: () => stats() }],
      help: `<p>Roll up to three times, then write the dice in one open box. Thirteen turns fill the sheet.</p>
        <p>Tap a die to hold it before the next roll. After each roll the open boxes show what they would give; tap one to write it.</p>
        <p>Ones to sixes count their number; 63 or more there gives 35 more. 3 and 4 of a kind and chance count all dice. Full house 25, four in a row 30, five in a row 40, five of a kind 50.</p>
        <p>Each further five of a kind after a 50 gives 100 more, and is written in its number's box, or else anywhere at full value.</p>
        <p>The daily game has the same dice for everybody today.</p>
        <p><kbd>Space</kbd> roll, <kbd>1</kbd>–<kbd>5</kbd> hold, <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> choose a box, <kbd>Enter</kbd> write, <kbd>H</kbd> hint, <kbd>U</kbd> undo</p>`,
      save,
      keys(k) {
        if (k === ' ' || k === 'r') { acts.roll(); return true; }
        if (/^[1-5]$/.test(k)) { hold(+k - 1); return true; }
        const d = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[k];
        if (d) { moveCursor(d); return true; }
        if (k === 'Enter') { if (cursor >= 0) pick(cursor); else acts.roll(); return true; }
        if (k === 'h') { acts.hint(); return true; }
        if (k === 'u' || k === 'undo') { acts.undo(); return true; }
        return false;
      }
    });
    if (!F) return;
    function box(b) { return `<button class="fd-row fd-box" data-b="${b}"><span class="fd-l">${BOXES[b]}</span><b class="fd-v"></b></button>`; }

    const D = F.follow(K.data(ID, { clean, merge }), () => top());
    const P = K.prefs(ID, { game: null, mode: 'solo', level: 2, n: 2, names: ['', '', '', '', '', ''], dev: '' });
    if (!P.dev) P.set('dev', K.uid().replace(/[^\w-]/g, '').slice(0, 16) || 'dev');
    let G = null, view = 0, tip = null, cursor = -1, busy = 0, rolling = false, cpuT = 0, gen = 0;
    const me = () => G.players[G.turn];
    const human = () => !me().cpu;
    const many = () => G.players.length > 1;
    const who = p => (G.mode === 'cpu' ? (p === 0 ? 'You' : 'Computer') : G.players[p].name);
    const dieEls = F.qa('.fd-die'), boxEls = F.qa('.fd-box');

    // ---- games
    function newGame(o) {
      o = Object.assign({ mode: P.mode, level: P.level, n: P.n, names: P.names }, o || {});
      ['mode', 'level', 'n', 'names'].forEach(k => P.set(k, o[k]));
      const players = o.mode === 'cpu' ? [{ name: 'You' }, { name: 'Computer', cpu: true }] : o.mode === 'pass' ? Array.from({ length: o.n }, (x, i) => ({ name: (o.names[i] || '').trim() || 'Player ' + (i + 1) })) : [{ name: 'You' }];
      setUp(cleanGame({ mode: o.mode, level: o.level, day: o.mode === 'daily' ? today() : null, players: players.map(p => Object.assign(p, { sheet: newSheet() })), turn: 0, rolls: 0 }));
      F.coach('Roll, tap the dice you want to keep, roll again, then tap a box');
      save();
    }
    function setUp(g) {
      F.stop(cpuT); gen++; F.unsheet(); busy = 0; tip = null; cursor = -1;
      G = g; view = G.turn;
      draw();
      if (over()) F.later(() => end(true), 200);
      else if (!human()) cpuT = F.later(cpuTurn, 900);
    }
    function save() { if (G) P.set('game', over() ? null : { mode: G.mode, level: G.level, day: G.day, players: G.players, turn: G.turn, dice: G.dice, held: G.held, rolls: G.rolls, last: G.last }); }
    const over = () => G.players.every(p => done(p.sheet));
    const round = () => me().sheet.box.filter(v => v >= 0).length;

    // ---- rolling
    function roll(then) {
      if (G.rolls >= 3 || busy) return;
      F.coach.done();
      const keep = G.dice ? G.held.slice() : [false, false, false, false, false];
      const next = [0, 1, 2, 3, 4].map(i => (keep[i] ? G.dice[i] : G.mode === 'daily' ? dailyDie(G.day, round(), G.rolls, i) : 1 + Math.floor(Math.random() * 6)));
      G.last = null; tip = null; G.rolls++; G.held = keep;
      busy++; rolling = true; F.play('roll'); F.buzz(8);
      const finish = () => {
        rolling = false; busy--; G.dice = next; draw(); save();
        const c = counts(next);
        if (c.includes(5)) { F.flash('Five of a kind', 1200); F.play('star'); F.buzz([20, 40, 20]); }
        F.say(who(G.turn) + ' rolled ' + next.join(', ') + (G.rolls < 3 ? ', ' + (3 - G.rolls) + ' left' : ''));
        if (then) then();
      };
      if (K.still()) { finish(); return; }
      let n = 0; const my = gen;
      dieEls.forEach((el, i) => { if (!keep[i]) { el.classList.remove('blank'); el.classList.add('tumble'); } });
      const t = F.every(() => {
        if (my !== gen) { F.stop(t); return; }
        dieEls.forEach((el, i) => { if (!keep[i]) el.querySelector('i').innerHTML = faceHTML(1 + Math.floor(Math.random() * 6)); });
        if (++n >= 6) { F.stop(t); dieEls.forEach(el => el.classList.remove('tumble')); finish(); }
      }, 65);
    }
    function hold(i) {
      if (!G.dice || G.rolls >= 3 || busy || !human() || view !== G.turn) return;
      G.held[i] = !G.held[i]; tip = tip && tip.keep ? tip : null;
      F.play(G.held[i] ? 'pick' : 'tap'); F.buzz(5);
      F.say((G.held[i] ? 'Holding ' : 'Not holding ') + G.dice[i]);
      draw(); save();
    }
    function pick(b) {
      if (!G.dice || busy || view !== G.turn || !human()) return;
      writeBox(b);
    }
    function writeBox(b) {
      const s = me().sheet, n = write(s, b, G.dice);
      if (!n) { F.play('bad'); const ch = choices(s, G.dice); F.flash(s.box[b] >= 0 ? 'Already written' : ch.length && ch[0][0] < 6 && G.dice.every(d => d === G.dice[0]) ? 'Five of a kind goes in ' + BOXES[ch[0][0]].toLowerCase() : 'Not this box', 1200); return; }
      const got = n.box[b], x = n.extra - s.extra;
      G.last = { p: G.turn, b, dice: G.dice.slice(), held: G.held.slice(), rolls: G.rolls, x, turn: G.turn };
      me().sheet = n; tip = null; cursor = -1;
      F.play(got ? 'put' : 'thud'); F.buzz(10);
      if (x) { F.flash('+100', 1200); F.play('coin'); }
      F.say(who(G.turn) + ': ' + got + ' in ' + BOXES[b] + (x ? ', and 100 more' : ''));
      const el = boxEls[b]; el.classList.remove('new'); void el.offsetWidth; el.classList.add('new');
      G.dice = G.dice; G.rolls = 0; G.held = [false, false, false, false, false];
      const was = G.turn;
      if (over()) { draw(); save(); F.later(() => end(false), 700); return; }
      G.turn = (G.turn + 1) % G.players.length;
      draw(was); save();
      if (many()) {
        const my = gen;
        F.later(() => { if (my !== gen) return; view = G.turn; draw(); if (G.mode === 'pass') F.flash(who(G.turn) + '’s turn', 1000); }, 800);
        if (!human()) cpuT = F.later(cpuTurn, 1500);
      }
    }

    // ---- the computer: rolls, holds and writes where you can see it
    function cpuTurn() {
      if (!G || human() || over()) return;
      const my = gen, s = me().sheet, Pl = G.level >= 2 ? plan(s, G.level === 2) : null, rnd = Math.random;
      view = G.turn; draw();
      const step = () => {
        if (my !== gen) return;
        const a = cpuStep(s, G.dice, 3 - G.rolls, G.level, rnd, Pl);
        if (a.write != null) {
          boxEls[a.write].classList.add('pick');
          F.later(() => { if (my !== gen) return; boxEls[a.write].classList.remove('pick'); busy = 0; writeBox(a.write); }, 700);
          return;
        }
        G.held = a.keep.slice(); F.play('pick'); draw();
        F.later(() => { if (my !== gen) return; roll(() => F.later(step, 800)); }, 650);
      };
      // a turn of its that was kept half-way (closed, put away) goes on from its dice
      if (G.dice && G.rolls) F.later(step, 600); else roll(() => F.later(step, 800));
    }

    // ---- the end
    function end(again) {
      const scores = G.players.map(p => total(p.sheet)), t = totals(D.state);
      let title, rows = [], party = false, best = false;
      if (!again) {
        const n = (D.state.n[P.dev] = D.state.n[P.dev] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        if (G.mode === 'solo') { best = scores[0] > t[2] && t[0] > 0; n[0]++; n[1] += scores[0]; n[2] = Math.max(n[2], scores[0]); }
        if (G.mode === 'daily') { D.state.d[G.day] = Math.max(D.state.d[G.day] || 0, scores[0]); K.daily(ID, D.state.d[G.day] + ' points', { day: G.day }); }
        if (G.mode === 'cpu') n[3 + 3 * (G.level - 1) + (scores[0] > scores[1] ? 0 : scores[0] < scores[1] ? 1 : 2)]++;
        D.save(); P.set('game', null);
      }
      const s0 = G.players[0].sheet;
      if (G.mode === 'solo' || G.mode === 'daily') {
        title = (G.mode === 'daily' ? 'Today: ' : best ? 'New best: ' : '') + scores[0] + ' points';
        rows = [['Upper', upper(s0) + (bonus(s0) ? ' + 35' : '')], ['Lower', lower(s0) + (s0.extra ? ' + ' + s0.extra * 100 : '')]];
        if (G.mode === 'solo') { const t2 = totals(D.state); rows.push(['Average', t2[0] ? Math.round(t2[1] / t2[0]) : '–'], ['Best', t2[2], best]); }
        party = best || scores[0] >= 250;
      } else if (G.mode === 'cpu') {
        title = scores[0] > scores[1] ? 'You win' : scores[0] < scores[1] ? 'The computer wins' : 'A draw';
        rows = [['You', scores[0]], ['Computer', scores[1]], ['Level', LEVELS[G.level - 1].name]];
        party = scores[0] > scores[1];
      } else {
        const order = G.players.map((p, i) => i).sort((a, b) => scores[b] - scores[a]);
        title = scores[order[0]] === scores[order[1]] ? 'A tie at ' + scores[order[0]] : G.players[order[0]].name + ' wins';
        rows = order.map(i => [G.players[i].name, scores[i]]);
        party = true;
      }
      F.result({ title, rows, party, buttons: [{ label: 'Play again', go: true, run: () => newGame(G.mode === 'daily' ? { mode: 'solo' } : { mode: G.mode, level: G.level }) }] });
      if (!again) F.play(G.mode === 'cpu' && scores[0] < scores[1] ? 'lose' : 'win');
    }

    // ---- what is shown
    function top() {
      if (!G) return;
      const el = F.q('.fd-top'), t = totals(D.state);
      if (!many()) {
        const s = G.players[0].sheet;
        el.innerHTML = `<div class="fd-stat"><span class="ck-k">${G.mode === 'daily' ? 'Daily · ' + G.day.slice(5).replace('-', '/') : 'Total'}</span><b class="ck-v">${total(s)}</b></div>`
          + `<div class="fd-stat r"><span class="ck-k">${G.mode === 'daily' ? 'Turn' : 'Best'}</span><b class="ck-v">${G.mode === 'daily' ? Math.min(13, round() + 1) + '/13' : t[2] || '–'}</b></div>`;
      } else {
        el.innerHTML = G.players.map((p, i) => `<button class="fd-chip${i === G.turn ? ' on' : ''}${i === view ? ' view' : ''}" data-p="${i}" aria-label="${K.esc(who(i))}: ${total(p.sheet)}"><span class="ck-k">${K.esc(who(i))}</span><b class="ck-v">${total(p.sheet)}</b></button>`).join('');
      }
    }
    function draw(stay) {
      if (!G) return;
      top();
      const p = G.players[view], s = p.sheet, mine = view === G.turn && G.dice && G.rolls > 0 && !G.players[view].cpu;
      const pots = mine || (view === G.turn && G.dice && G.rolls > 0) ? choices(s, G.dice) : [];
      const pv = new Map(pots), best = pots.length ? Math.max(...pots.map(x => x[1])) : -1;
      boxEls.forEach((el, b) => {
        const v = s.box[b], has = pv.has(b);
        el.querySelector('.fd-v').textContent = v >= 0 ? v : has ? pv.get(b) : '';
        el.classList.toggle('done', v >= 0); el.classList.toggle('pot', v < 0 && has); el.classList.toggle('best', v < 0 && has && pv.get(b) === best && best > 0);
        el.classList.toggle('zero', v < 0 && has && pv.get(b) === 0);
        el.classList.toggle('tip', !!(tip && tip.write === b)); el.classList.toggle('cur', cursor === b);
        el.disabled = !(mine && has && !busy);
        el.setAttribute('aria-label', BOXES[b] + ': ' + (v >= 0 ? v + ', written' : has ? 'would give ' + pv.get(b) : 'open'));
      });
      const up = upper(s), bon = F.q('.fd-bonus .fd-v');
      bon.textContent = up >= 63 ? '+35' : up + '/63'; F.q('.fd-bonus').classList.toggle('got', up >= 63);
      // the dice
      dieEls.forEach((el, i) => {
        if (rolling && !G.held[i]) return;
        const v = G.dice ? G.dice[i] : 0;
        el.querySelector('i').innerHTML = faceHTML(v);
        el.classList.toggle('blank', !G.dice);
        el.classList.toggle('old', !!G.dice && G.rolls === 0);
        el.classList.toggle('held', !!G.dice && G.rolls > 0 && G.held[i]);
        el.classList.toggle('tip', !!(tip && tip.keep && tip.keep[i]));
        el.classList.toggle('cpu', !human());
        el.disabled = !(G.dice && G.rolls > 0 && G.rolls < 3 && human() && !busy && view === G.turn);
        el.setAttribute('aria-label', G.dice ? 'Die ' + (i + 1) + ': ' + v + (G.held[i] && G.rolls ? ', held' : '') : 'Die ' + (i + 1));
      });
      // the bar
      const rb = F.q('.fd-roll'), left = 3 - G.rolls;
      rb.querySelector('b').textContent = !human() ? who(G.turn) : G.rolls === 0 ? (many() && G.mode === 'pass' ? who(G.turn) + ': roll' : 'Roll') : G.rolls < 3 ? (G.held.every(Boolean) ? 'Pick a box' : 'Roll again') : 'Pick a box';
      rb.querySelectorAll('.fd-left i').forEach((x, i) => x.classList.toggle('on', i < left));
      rb.disabled = !human() || G.rolls >= 3 || busy > 0 || view !== G.turn && G.rolls > 0 || (G.dice && G.rolls > 0 && G.held.every(Boolean));
      rb.setAttribute('aria-label', 'Roll, ' + left + ' left');
      F.q('[data-act="undo"]').disabled = !(G.last && G.rolls === 0 && !busy && (human() || G.last.p !== G.turn) && !G.players[G.last.p].cpu);
      F.q('[data-act="hint"]').disabled = !(human() && G.dice && G.rolls > 0 && !busy && view === G.turn);
    }
    function moveCursor(d) {
      if (!G.dice || !G.rolls) return;
      const order = [0, 1, 2, 3, 4, 5, -1, 6, 7, 8, 9, 10, 11, 12];
      let i = cursor < 0 ? -1 : order.indexOf(cursor);
      for (let k = 0; k < 14; k++) { i = (i + d + 14 * 3) % 14; if (order[i] >= 0 && me().sheet.box[order[i]] < 0) break; }
      cursor = order[i]; draw();
      const c = choices(me().sheet, G.dice).find(x => x[0] === cursor);
      F.say(BOXES[cursor] + (c ? ', ' + c[1] : ', not possible'));
    }

    const acts = {
      roll() { if (!G || !human() || G.rolls >= 3 || busy) return; if (G.dice && G.rolls && G.held.every(Boolean)) return; view = G.turn; roll(); },
      undo() {
        const L = G && G.last;
        if (!L || G.rolls || busy || G.players[L.p].cpu) return;
        F.stop(cpuT); gen++;
        const p = G.players[L.p], box2 = p.sheet.box.slice(); box2[L.b] = -1;
        p.sheet = { box: box2, extra: p.sheet.extra - L.x };
        G.turn = L.turn; view = G.turn; G.dice = L.dice; G.held = L.held; G.rolls = L.rolls; G.last = null;
        F.unsheet(); F.play('slide'); F.say('Taken back'); draw(); save();
      },
      hint() {
        if (!G || !G.dice || !G.rolls || !human() || busy) return;
        const a = advise(me().sheet, G.dice, 3 - G.rolls);
        tip = a;
        if (a.write != null) { const c = choices(me().sheet, G.dice).find(x => x[0] === a.write); F.flash('Write ' + c[1] + ' in ' + BOXES[a.write].toLowerCase(), 1600); }
        else { const k = G.dice.filter((d, i) => a.keep[i]); F.flash(k.length ? 'Hold ' + k.join(' ') + ' and roll' : 'Roll them all', 1600); G.held = a.keep.slice(); save(); }
        F.play('tick'); draw();
      }
    };
    F.acts(acts);
    dieEls.forEach((el, i) => F.on(el, 'click', () => hold(i)));
    boxEls.forEach((el, b) => F.on(el, 'click', () => pick(b)));
    F.on(F.q('.fd-top'), 'click', e => { const c = e.target.closest('.fd-chip'); if (!c || busy) return; view = +c.dataset.p; F.play('tap'); draw(); });
    F.onTheme(() => draw());

    // ---- sheets
    function choose() {
      let mode = P.mode, level = P.level, n = P.n; const names = P.names.slice();
      const node = K.el('div', { class: 'fd-new' }), part = (k, x) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, k), x]);
      const done2 = D.state.d[today()];
      const lv = part('Level', K.seg({ options: LEVELS.map((l, i) => [i + 1, l.name]), value: level, onChange: v => { level = +v; } }));
      const cnt = part('Players', K.seg({ options: [2, 3, 4, 5, 6].map(x => [x, String(x)]), value: n, onChange: v => { n = +v; show(); } }));
      const ins = K.el('div', { class: 'fd-names' }, names.map((x, i) => { const inp = K.el('input', { class: 'ck-in', maxlength: 14, placeholder: 'Player ' + (i + 1), value: x, 'aria-label': 'Name of player ' + (i + 1) }); inp.addEventListener('input', () => { names[i] = inp.value; }); return inp; }));
      const day = K.el('p', { class: 'ck-p fd-daynote' });
      node.append(part('Play', K.seg({ options: [['solo', 'Alone'], ['cpu', 'Computer'], ['pass', 'Players'], ['daily', 'Daily']], value: mode, onChange: v => { mode = v; show(); } })), lv, cnt, ins, day);
      function show() {
        lv.hidden = mode !== 'cpu'; cnt.hidden = ins.hidden = mode !== 'pass'; day.hidden = mode !== 'daily' || done2 == null;
        [...ins.children].forEach((x, i) => { x.hidden = i >= n; });
        day.textContent = done2 != null ? 'Done today: ' + done2 + ' points' : '';
        go.disabled = mode === 'daily' && done2 != null;
      }
      const sh = F.sheet({ title: 'New game', node, buttons: [{ label: 'Start', go: true, run: () => newGame({ mode, level, n, names: names.map(x => x.replace(/\s+/g, ' ').trim().slice(0, 14)) }) }] });
      const go = sh && sh.el ? sh.el.querySelector('.ck-sheet-foot .go') : F.q('.ck-sheet-foot .go');
      show();
    }
    function stats() {
      const t = totals(D.state), days = Object.keys(D.state.d).sort(), dv = days.map(k => D.state.d[k]);
      F.sheet({ title: 'Statistics', html: `
        <div class="ck-stats"><div class="ck-stat"><span class="ck-k">Games alone</span><b class="ck-v">${t[0]}</b></div><div class="ck-stat"><span class="ck-k">Average</span><b class="ck-v">${t[0] ? Math.round(t[1] / t[0]) : '–'}</b></div><div class="ck-stat"><span class="ck-k">Best</span><b class="ck-v">${t[2] || '–'}</b></div></div>
        <div class="ck-stats"><div class="ck-stat"><span class="ck-k">Daily games</span><b class="ck-v">${days.length}</b></div><div class="ck-stat"><span class="ck-k">Today</span><b class="ck-v">${D.state.d[today()] != null ? D.state.d[today()] : '–'}</b></div><div class="ck-stat"><span class="ck-k">Best daily</span><b class="ck-v">${dv.length ? Math.max(...dv) : '–'}</b></div></div>
        <table class="fd-stats"><thead><tr><th class="ck-k">Computer</th><th class="ck-k">Won</th><th class="ck-k">Lost</th><th class="ck-k">Drawn</th></tr></thead><tbody>${LEVELS.map((l, i) => `<tr><th>${l.name}</th><td>${t[3 + 3 * i]}</td><td>${t[4 + 3 * i]}</td><td>${t[5 + 3 * i]}</td></tr>`).join('')}</tbody></table>` });
    }

    F.peek = () => ({ G, view, busy, tip });           // for tests
    const was = cleanGame(P.game);
    if (was) setUp(was); else newGame();
  }

  Cade.registerWidget({
    name: 'Five Dice',
    description: 'Roll five dice three times and fill thirteen boxes — alone, against the computer, with friends, or the daily game',
    icon: '🎲',
    tags: 'game,dice,five dice,poker dice,score sheet,classic,cpu,2 player,pass and play,daily',
    open
  });
})();
