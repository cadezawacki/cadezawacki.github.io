/* Backgammon — full rules: the bar, both dice when possible and the larger one when only one can be
 * played, doubles four times, bearing off, gammons and backgammons; matches to 1, 3, 5 or 7 points.
 * The computer (four levels; the top one looks one roll ahead) runs in a worker made from this file.
 * On an upright phone the board lies on its side: points as spikes from left and right, your home
 * at the bottom left, where the thumb is.
 * Rules and computer need no page: node txt/widgets/backgammon/backgammon.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const WORKER = !NODE && typeof window === 'undefined' && typeof importScripts === 'function';
  const K = NODE ? require('../../core/widget-kit.js') : WORKER ? null : window.CadeKit;

  // =========================================================================
  // The rules. Each side sees the board from its own end: a = the side to move, b = the other,
  // each an array of 26: [0] borne off, [1…24] its points (1 = deepest in its home), [25] its bar.
  // Point t of a is point 25 - t of b.
  // =========================================================================
  const START = [0, 0, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0];
  const home = a => { for (let i = 7; i <= 25; i++) if (a[i]) return false; return true; };
  const pips = a => { let s = 0; for (let i = 1; i <= 25; i++) s += a[i] * i; return s; };
  // Where a checker of a on `from` goes with die d (-1: it can't). 0 is off the board.
  function target(a, b, from, d) {
    if (!a[from] || (a[25] && from !== 25)) return -1;
    const to = from - d;
    if (to >= 1) return b[25 - to] >= 2 ? -1 : to;
    if (from === 25 || !home(a)) return -1;
    if (to === 0) return 0;
    for (let k = from + 1; k <= 6; k++) if (a[k]) return -1;           // a larger die only from the highest point
    return 0;
  }
  // One checker moved; → true when it hit
  function step(a, b, from, to) {
    a[from]--;
    if (!to) { a[0]++; return false; }
    a[to]++;
    if (b[25 - to] === 1) { b[25 - to] = 0; b[25]++; return true; }
    return false;
  }
  function unstep(a, b, from, to, hit) { a[from]++; if (!to) { a[0]--; return; } a[to]--; if (hit) { b[25 - to] = 1; b[25]--; } }

  // Every legal way to play a roll: [[from, to, die] …] in each order it can be played. Only the
  // ways that use the most dice count; when only one die can be used, the larger one if it can.
  function plays(a0, b0, d1, d2) {
    const a = Array.from(a0), b = Array.from(b0), out = [], seq = [];
    let most = 0;
    const dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    function go(left) {
      let moved = false;
      const tried = new Set();
      for (let k = 0; k < left.length; k++) {
        const d = left[k]; if (tried.has(d)) continue; tried.add(d);
        const rest = left.slice(0, k).concat(left.slice(k + 1));
        for (let from = 25; from >= 1; from--) {
          const to = target(a, b, from, d); if (to < 0) continue;
          moved = true;
          const hit = step(a, b, from, to); seq.push([from, to, d]);
          go(rest);
          seq.pop(); unstep(a, b, from, to, hit);
        }
      }
      if (!moved && seq.length) { if (seq.length > most) { most = seq.length; out.length = 0; } if (seq.length === most) out.push(seq.map(x => x.slice())); }
    }
    go(dice);
    if (most === 1 && d1 !== d2) { const big = Math.max(d1, d2); if (out.some(s => s[0][2] === big)) return out.filter(s => s[0][2] === big); }
    return out;
  }
  // The position after a play; → [a, b]
  function after(a0, b0, play) { const a = Array.from(a0), b = Array.from(b0); for (const s of play) step(a, b, s[0], s[1]); return [a, b]; }
  const key = (a, b) => a.join(',') + '|' + b.join(',');
  // One way per different end position
  function distinct(a, b, d1, d2) {
    const seen = new Map();
    for (const p of plays(a, b, d1, d2)) { const [x, y] = after(a, b, p), k = key(x, y); if (!seen.has(k)) seen.set(k, { play: p, a: x, b: y }); }
    return [...seen.values()];
  }
  // How a finished game counts for the winner a: 1, 2 (gammon), 3 (backgammon)
  function worth(a, b) {
    if (a[0] < 15) return 0;
    if (b[0] > 0) return 1;
    for (let i = 19; i <= 25; i++) if (b[i]) return 3;
    return 2;
  }

  // =========================================================================
  // How good a position is for a, with b to roll next. Numbers are about tenths of a game.
  // =========================================================================
  // made points by place: the home points and the bar point most, anchors in b's home
  const PT = [0, 0.6, 1.4, 2.2, 3.2, 4.2, 4.2, 3.4, 2.0, 1.0, 0.8, 0.6, 0.5, 0.4, 0.3, 0.3, 0.4, 0.6, 1.4, 1.8, 2.6, 2.3, 1.4, 1.0, 0.6];
  const PRIME = [0, 0, 0, 1.0, 2.6, 5.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0];
  // Of the 36 rolls, how many let b hit a blot of a, and how far back the worst hit would set a
  function shots(a, b) {
    const blots = []; for (let i = 1; i <= 24; i++) if (a[i] === 1) blots.push(i);
    if (!blots.length) return { n: 0, loss: 0 };
    // b's checkers on a's points: b's point j is a's 25 - j; b's bar is a's 0
    const from = new Uint8Array(26);
    if (b[25]) from[0] = 1; else for (let j = 1; j <= 24; j++) if (b[j]) from[25 - j] = 1;
    const open = x => x >= 1 && x <= 24 ? a[x] < 2 : true;
    let n = 0, loss = 0;
    for (let d1 = 1; d1 <= 6; d1++) for (let d2 = 1; d2 <= 6; d2++) {
      let worst = -1;
      for (const i of blots) {
        let hit = (i - d1 >= 0 && from[i - d1]) || (i - d2 >= 0 && from[i - d2]);
        if (!hit && d1 !== d2) { const q = i - d1 - d2; hit = q >= 0 && from[q] && (open(q + d1) || open(q + d2)); }
        if (!hit && d1 === d2) for (let k = 2; k <= 4 && !hit; k++) { const q = i - k * d1; if (q < 0) break; let ok = true; for (let m = 1; m < k; m++) if (!open(q + m * d1)) ok = false; hit = ok && from[q]; }
        if (hit && 25 - i > worst) worst = 25 - i;
      }
      if (worst >= 0) { n++; loss += worst; }
    }
    return { n, loss: n ? loss / n : 0 };
  }
  function made(a, lo, hi) { let n = 0; for (let i = lo; i <= hi; i++) if (a[i] >= 2) n++; return n; }
  function prime(a, behind) {
    // the longest row of made points that has checkers of the other side behind it
    let best = 0, run = 0;
    for (let i = 1; i <= 24; i++) { if (a[i] >= 2) { run++; if (run > best && behind > i - run + 1) best = run; } else run = 0; }
    return best;
  }
  // a's side alone: points, primes, stacks, closing out a hit checker
  function side(a, b) {
    let v = 0;
    for (let i = 1; i <= 24; i++) { if (a[i] >= 2) v += PT[i]; if (a[i] > 4) v -= (a[i] - 4) * 0.35; }
    let back = 0; for (let j = 1; j <= 25; j++) if (b[j]) back = Math.max(back, 25 - j);          // the rearmost checker of b, on a's points
    v += PRIME[prime(a, back)];
    if (b[25]) v += b[25] * (0.8 + 0.9 * made(a, 1, 6));
    v += a[0] * 0.25;
    return v;
  }
  function evaluate(a, b) {
    let ab = 0, bb = 0; for (let i = 25; i >= 1; i--) { if (!ab && a[i]) ab = i; if (!bb && b[i]) bb = i; }
    const pa = pips(a), pb = pips(b);
    if (a[0] === 15) return 100; if (b[0] === 15) return -100;
    // no more contact: a race
    if (ab + bb <= 25 || !ab || !bb) {
      const waste = x => { let w = 0; for (let i = 1; i <= 6; i++) if (x[i] > 2) w += (x[i] - 2) * 0.4; return w + (15 - x[0]) * 1.5; };
      const lead = (pb + waste(b)) - (pa + waste(a)) - 4;                 // b rolls first
      return K_RACE * Math.tanh(lead / (6 + 0.08 * (pa + pb)));
    }
    const s = shots(a, b), t = shots(b, a), ha = made(a, 1, 6), hb = made(b, 1, 6);
    let v = (pb - pa) * 0.09 + side(a, b) - side(b, a);
    v -= s.n / 36 * (2.2 + s.loss * 0.16 + hb * 0.7);                     // b is about to roll
    v += t.n / 36 * (0.8 + t.loss * 0.05 + ha * 0.25);                    // and a after that
    return v;
  }
  const K_RACE = 12;

  // =========================================================================
  // The computer: 1 picks almost anything; 2 weighs only the plain things, loosely;
  // 3 the whole position, a little loosely; 4 the whole position and what the other side can roll and answer
  // =========================================================================
  const ROLLS = []; for (let x = 1; x <= 6; x++) for (let y = x; y <= 6; y++) ROLLS.push([x, y, x === y ? 1 : 2]);
  const LEVELS = [{ name: 'Beginner' }, { name: 'Casual' }, { name: 'Good' }, { name: 'Expert' }];
  // The best that a can make of a roll, by evaluate, without listing the plays (for looking ahead)
  function bestOf(a0, b0, d1, d2) {
    const a = Array.from(a0), b = Array.from(b0), seen = new Set(), dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2], big = Math.max(d1, d2);
    let most = 0, best = -1e9, bigOne = -1e9, smallOne = -1e9;
    function go(left, n, firstDie) {
      let moved = false;
      for (let k = 0; k < left.length; k++) {
        const d = left[k]; if (k && d === left[k - 1]) continue;
        const rest = left.slice(0, k).concat(left.slice(k + 1));
        for (let from = 25; from >= 1; from--) {
          const to = target(a, b, from, d); if (to < 0) continue;
          moved = true;
          const hit = step(a, b, from, to);
          go(rest, n + 1, n ? firstDie : d);
          unstep(a, b, from, to, hit);
        }
      }
      if (moved || !n) return;
      if (n < most) return;
      let h = 0; for (let i = 0; i < 26; i++) h = (Math.imul(h, 31) + a[i] * 17 + b[i]) | 0;
      if (n > most) { most = n; best = bigOne = smallOne = -1e9; seen.clear(); }
      if (seen.has(h)) return; seen.add(h);
      const v = evaluate(a, b);
      if (v > best) best = v;
      if (n === 1) { if (firstDie === big) bigOne = Math.max(bigOne, v); else smallOne = Math.max(smallOne, v); }
    }
    go(dice, 0, 0);
    if (!most) return null;
    if (most === 1 && d1 !== d2) return bigOne > -1e9 ? bigOne : smallOne;
    return best;
  }
  function simple(a, b) { const s = shots(a, b); return (pips(b) - pips(a)) * 0.1 + made(a, 1, 7) * 1.2 - s.n / 36 * 4 + b[25] * 1.5 + a[0] * 0.3; }
  function choose(a, b, d1, d2, level, rnd) {
    const r = rnd || Math.random, list = distinct(a, b, d1, d2);
    if (!list.length) return [];
    if (list.length === 1) return list[0].play;
    if (level <= 1) {
      if (r() < 0.6) return list[Math.floor(r() * list.length)].play;
      list.forEach(x => { x.v = simple(x.a, x.b); });
      return list.reduce((m, x) => (x.v > m.v ? x : m)).play;
    }
    if (level === 2) {
      list.forEach(x => { x.v = simple(x.a, x.b) + (r() - 0.5) * 2.5; });
      return list.reduce((m, x) => (x.v > m.v ? x : m)).play;
    }
    if (level === 3) {
      list.forEach(x => { x.v = evaluate(x.a, x.b) + (r() - 0.5) * 3; });
      return list.reduce((m, x) => (x.v > m.v ? x : m)).play;
    }
    list.forEach(x => { x.v = evaluate(x.a, x.b); });
    list.sort((x, y) => y.v - x.v);
    // one roll ahead: of the best few, the one that is best on average after b's best answer to each roll
    const top = list.slice(0, Math.min(list.length, 6)).filter((x, i) => i < 2 || x.v > list[0].v - 3);
    let best = top[0], bestV = -1e9;
    for (const x of top) {
      if (x.a[0] === 15) return x.play;
      let sum = 0;
      for (const [e1, e2, w] of ROLLS) {
        const m = bestOf(x.b, x.a, e1, e2);
        sum += -(m == null ? evaluate(x.b, x.a) - 1.2 : m) * w;           // b can't move: a little better for a than b standing still would say
      }
      const v = sum / 36;
      if (v > bestV) { bestV = v; best = x; }
    }
    return best.play;
  }
  // What the worker is asked: { id, a, b, dice: [d1, d2], level } → { id, play }
  function handle(q) {
    const a = cleanSide(q.a), b = cleanSide(q.b);
    if (!a || !b || !Array.isArray(q.dice)) return { id: q.id, play: [], error: 'bad position' };
    return { id: q.id, play: choose(a, b, q.dice[0] | 0, q.dice[1] | 0, q.level | 0) };
  }

  // =========================================================================
  // What is kept
  // =========================================================================
  function cleanSide(x) {
    if (!Array.isArray(x) || x.length !== 26) return null;
    const a = x.map(v => Math.max(0, Math.min(15, v | 0)));
    return a.reduce((s, v) => s + v, 0) === 15 ? a : null;
  }
  // a whole position: 15 each, never both on one point
  function sound(a, b) { if (!a || !b) return false; for (let i = 1; i <= 24; i++) if (a[i] && b[25 - i]) return false; return true; }
  // The game at hand → a sound one or null
  // { p: [side 0, side 1] each from its own end, turn, dice: [d1, d2] | null, steps: [[from, to, die, hit]], at: start of the turn [p0, p1],
  //   score: [0, 0], to: 1|3|5|7, mode, level, phase: 'open' | 'roll' | 'move' | 'over', open: [d0, d1] }
  function cleanGame(g) {
    if (!g || typeof g !== 'object') return null;
    const p = Array.isArray(g.p) ? g.p.map(cleanSide) : [], at = Array.isArray(g.at) ? g.at.map(cleanSide) : [];
    if (p.length !== 2 || !sound(p[0], p[1]) || at.length !== 2 || !sound(at[0], at[1])) return null;
    const turn = g.turn === 1 ? 1 : 0, phase = ['open', 'roll', 'move', 'over'].includes(g.phase) ? g.phase : 'roll';
    const dice = Array.isArray(g.dice) && g.dice.length === 2 && g.dice.every(d => d >= 1 && d <= 6) ? g.dice.map(d => d | 0) : null;
    if (phase === 'move' && !dice) return null;
    const o = { p, at, turn, phase, dice, steps: [], score: [0, 1].map(i => Math.max(0, Math.min(20, (g.score || [])[i] | 0))), to: [1, 3, 5, 7].includes(g.to) ? g.to : 3, mode: g.mode === 'two' ? 'two' : 'cpu', level: Math.max(1, Math.min(4, g.level | 0 || 3)) };
    // the steps of this turn must lead from its start to where it is now; the computer is asked for a whole roll,
    // so a turn of its left half-way starts again from its start
    if (phase === 'move' && Array.isArray(g.steps) && !(o.mode === 'cpu' && turn === 1)) {
      const a = Array.from(at[turn]), b = Array.from(at[1 - turn]), all = plays(a, b, dice[0], dice[1]);
      for (const s of g.steps.slice(0, 4)) {
        if (!Array.isArray(s)) break;
        const st = [s[0] | 0, s[1] | 0, s[2] | 0], n = o.steps.length;
        if (!all.some(q => q.length > n && q.slice(0, n + 1).every((x, i) => i < n ? x[0] === o.steps[i][0] && x[1] === o.steps[i][1] && x[2] === o.steps[i][2] : x[0] === st[0] && x[1] === st[1] && x[2] === st[2]))) break;
        st.push(step(a, b, st[0], st[1]) ? 1 : 0); o.steps.push(st);
      }
      o.p = turn ? [b, a] : [a, b];
    } else if (phase !== 'over') o.p = at.map(x => x.slice());
    if (phase === 'open') o.dice = null;
    return o;
  }
  // { n: { device: { level: [matches won, lost, games won, lost, gammons won, backgammons won] } } }
  function clean(raw) {
    const o = { n: {} };
    Object.keys(raw.n || {}).forEach(dev => {
      const d = raw.n[dev]; if (!/^[\w-]{1,40}$/.test(dev) || !d || typeof d !== 'object') return;
      Object.keys(d).forEach(l => { const v = d[l]; if (!/^[1-4]$/.test(l) || !Array.isArray(v)) return; (o.n[dev] = o.n[dev] || {})[l] = [0, 1, 2, 3, 4, 5].map(i => Math.max(0, Math.min(1e6, Math.floor(+v[i]) || 0))); });
    });
    return o;
  }
  function merge(a, b) {
    const o = { n: {} };
    new Set(Object.keys(a.n).concat(Object.keys(b.n))).forEach(dev => {
      const x = a.n[dev] || {}, y = b.n[dev] || {}; o.n[dev] = {};
      new Set(Object.keys(x).concat(Object.keys(y))).forEach(l => { const p = x[l] || [0, 0, 0, 0, 0, 0], q = y[l] || [0, 0, 0, 0, 0, 0]; o.n[dev][l] = p.map((v, i) => Math.max(v, q[i])); });
    });
    return o;
  }
  function totals(s) {
    const t = {}; for (let l = 1; l <= 4; l++) t[l] = [0, 0, 0, 0, 0, 0];
    Object.values(s.n).forEach(d => Object.keys(d).forEach(l => d[l].forEach((v, i) => { t[l][i] += v; })));
    return t;
  }

  const Game = { START, home, pips, target, step, unstep, plays, after, distinct, worth, key, shots, evaluate, bestOf, choose, handle, LEVELS, ROLLS, cleanSide, cleanGame, clean, merge, totals };
  if (NODE) { module.exports = Game; return; }
  if (WORKER) {
    self.onmessage = e => { let r; try { r = handle(e.data || {}); } catch (err) { r = { id: (e.data || {}).id, play: [], error: String(err) }; } self.postMessage(r); };
    return;
  }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('backgammon.css');
  const ID = 'backgammon', WORKER_URL = Cade.asset('backgammon.js');
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dieHTML = (v, cls) => '<i class="bg-die' + (cls ? ' ' + cls : '') + '" data-v="' + v + '">' + Array.from({ length: 9 }, (x, i) => '<s' + (PIPS[v] && PIPS[v].includes(i) ? ' class="on"' : '') + '></s>').join('') + '</i>';

  function open() {
    const F = K.panel({
      id: ID, title: '🔺 Backgammon', game: true, sound: true, size: [460, 680],
      html: `
        <div class="bg-top">
          <div class="bg-pl" data-pl="0"><i class="bg-chk w"></i><span><span class="ck-k"></span><b class="ck-v"></b></span></div>
          <div class="bg-match"><span class="ck-k"></span><b class="ck-v"></b></div>
          <div class="bg-pl" data-pl="1"><span><span class="ck-k"></span><b class="ck-v"></b></span><i class="bg-chk d"></i></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar bg-bar">
          <button class="ck-tool" data-act="undo" aria-label="Undo">${K.icon('undo')}Undo</button>
          <button class="bg-dice" data-act="dice" aria-label="Roll"></button>
          <button class="ck-tool" data-act="done" aria-label="Done">${K.icon('check')}Done</button>
        </div>`,
      head: [{ id: 'fresh', icon: 'plus', title: 'New match', run: () => choose() }, { id: 'stats', icon: 'chart', title: 'Statistics', run: () => stats() }],
      more: () => [{ label: 'Finish my turn by itself', icon: 'check', on: !!P.auto, run: () => { P.set('auto', P.auto ? 0 : 1); if (P.auto) maybeDone(); } },
        { label: 'Mark checkers that can move', icon: 'eye', on: !!P.marks, run: () => { P.set('marks', P.marks ? 0 : 1); draw(); } }],
      help: `<p>Move all your checkers home, to the bottom left, and bear them off. The first with all off wins.</p>
        <p>Tap the dice to roll. Tap a checker to move it by the first die, or drag it. Tap the dice again to swap them.</p>
        <p>You may not land on a point with two or more of the other color. A single one is hit and goes to the bar; from there it must come in first.</p>
        <p>Both dice must be used if possible; doubles count four times.</p>
        <p>Win before the other side bears off a checker: a gammon, 2 points. With one still in your home or on the bar: a backgammon, 3.</p>
        <p><kbd>Space</kbd> roll, <kbd>←</kbd><kbd>→</kbd> choose a checker, <kbd>Enter</kbd> move it, <kbd>S</kbd> swap dice, <kbd>U</kbd> undo, <kbd>D</kbd> done</p>`,
      layout, save,
      back: () => (sel ? (unselect(), true) : false),
      keys(k) {
        if (k === ' ' || k === 'r') { if (G.phase === 'move' && full()) acts.done(); else acts.dice(); return true; }
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') { moveCursor(k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1); return true; }
        if (k === 'Enter') { if (G.phase === 'move' && full()) acts.done(); else if (cursor) tapPoint(cursor); else acts.dice(); return true; }
        const act = { u: 'undo', undo: 'undo', d: 'done', s: 'swap' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { game: null, mode: 'cpu', level: 3, to: 3, auto: 0, marks: 1, dev: '' });
    if (!P.dev) P.set('dev', K.uid().replace(/[^\w-]/g, '').slice(0, 16) || 'dev');
    const C = F.canvas(F.q('canvas')), L = F.loop(step2, false);
    let G = null, seqs = [], sel = null, cursor = 0, fly = [], think = null, rolling = 0, games = 0, last = [], Z = null;
    const cpu = () => G.mode === 'cpu';
    const human = () => !cpu() || G.turn === 0;
    const name = s => (cpu() ? (s === 0 ? 'You' : 'Computer') : s === 0 ? 'White' : 'Black');

    // ---- a match, a game, a turn
    function fresh() { return { p: [START.slice(), START.slice()], at: [START.slice(), START.slice()], turn: 0, phase: 'open', dice: null, steps: [] }; }
    function newMatch(o) {
      o = Object.assign({ mode: P.mode, level: P.level, to: P.to }, o || {});
      ['mode', 'level', 'to'].forEach(k => P.set(k, o[k]));
      setUp(Object.assign(fresh(), { score: [0, 0], to: o.to, mode: o.mode, level: o.level }));
      save();
    }
    function setUp(g) {
      stopThinking(); F.unsheet(); fly = []; sel = null; last = [];
      G = Object.assign(g, { id: ++games });
      seqs = G.phase === 'move' ? plays(G.at[G.turn], G.at[1 - G.turn], G.dice[0], G.dice[1]) : [];
      hud(); layout();
      if (G.phase === 'open') F.coach('Tap the dice to roll for who starts');
      else if (G.phase === 'roll' && !human()) F.later(roll, 500);
      else if (G.phase === 'move' && !seqs.length) F.later(noMove, 400);
      else if (G.phase === 'move' && !human()) ask();
      else if (G.phase === 'over') F.later(() => over(true), 200);
    }
    function save() { if (G) P.set('game', G.phase === 'over' && matchOver() ? null : { p: G.p, at: G.at, turn: G.turn, phase: { opening: 'open', rolling: 'roll' }[G.phase] || G.phase, dice: G.dice, steps: G.steps, score: G.score, to: G.to, mode: G.mode, level: G.level }); }
    const matchOver = () => G.score[0] >= G.to || G.score[1] >= G.to;
    const rnd = () => 1 + Math.floor(Math.random() * 6);

    // the dice: who starts, then each turn
    function tumble(done) {
      F.play('roll'); F.buzz(10);
      if (K.still()) { done(); return; }
      const box = F.q('.bg-dice'); box.classList.add('rolling'); let n = 0;
      F.stop(rolling);
      rolling = F.every(() => { box.querySelectorAll('.bg-die').forEach(d => { const v = rnd(); d.dataset.v = v; d.querySelectorAll('s').forEach((s, i) => s.classList.toggle('on', PIPS[v].includes(i))); }); if (++n >= 6) { F.stop(rolling); rolling = 0; box.classList.remove('rolling'); done(); } }, 60);
    }
    function rollOpen() {
      let x = rnd(), y = rnd();
      F.coach.done();
      G.phase = 'opening'; G.dice = [x, y]; hud();
      tumble(() => {
        if (x === y) { F.flash('Both ' + x + ': again', 1000); F.later(() => { G.phase = 'open'; G.dice = null; hud(); rollOpen(); }, 900); return; }
        G.opening = [x, y]; hud();
        const first = x > y ? 0 : 1;
        F.flash(name(first) + (cpu() && first === 0 ? ' start' : ' starts') + ': ' + Math.max(x, y) + '–' + Math.min(x, y), 1300);
        F.later(() => { G.opening = null; G.turn = first; G.dice = first === 0 ? [x, y] : [y, x]; startTurn(); }, 1100);
      });
    }
    function roll() {
      if (G.phase !== 'roll') return;
      G.phase = 'rolling'; G.dice = [rnd(), rnd()]; last = human() ? last : []; hud();
      tumble(startTurn);
    }
    function startTurn() {
      G.phase = 'move'; G.steps = []; G.at = [G.p[0].slice(), G.p[1].slice()];
      seqs = plays(G.p[G.turn], G.p[1 - G.turn], G.dice[0], G.dice[1]);
      hud(); draw(); save();
      if (!seqs.length) { noMove(); return; }
      if (!human()) ask();
      else { if (G.dice[0] === G.dice[1]) F.say('Doubles: four moves of ' + G.dice[0]); F.say('You rolled ' + G.dice.join(' and ')); }
    }
    function noMove() {
      const id = G.id;
      F.flash((cpu() ? (G.turn === 0 ? 'No move for you' : 'No move for the computer') : 'No move for ' + name(G.turn)) + ' with ' + G.dice.join('–'), 1600);
      F.play('bad');
      F.later(() => { if (G.id === id) endTurn(); }, 1600);
    }
    function endTurn() {
      if (G.phase !== 'move') return;
      sel = null; cursor = 0;
      if (G.p[G.turn][0] === 15) { over(false); return; }
      G.turn = 1 - G.turn; G.phase = 'roll'; G.dice = null; G.steps = []; seqs = []; G.at = [G.p[0].slice(), G.p[1].slice()];
      hud(); draw(); save();
      if (!human()) F.later(roll, 450);
    }

    // ---- moving
    const left = () => { if (!G.dice) return []; const all = G.dice[0] === G.dice[1] ? [G.dice[0], G.dice[0], G.dice[0], G.dice[0]] : G.dice.slice(); G.steps.forEach(s => { const i = all.indexOf(s[2]); if (i >= 0) all.splice(i, 1); }); return all; };
    const most = () => (seqs.length ? seqs[0].length : 0);
    const full = () => G.phase === 'move' && most() > 0 && G.steps.length === most();
    // the steps that may come next
    function nexts() {
      const n = G.steps.length, out = [];
      if (G.phase !== 'move' || !human()) return out;
      for (const q of seqs) if (q.length > n && G.steps.every((s, i) => s[0] === q[i][0] && s[1] === q[i][1] && s[2] === q[i][2]) && !out.some(x => x[0] === q[n][0] && x[1] === q[n][1] && x[2] === q[n][2])) out.push(q[n]);
      return out;
    }
    // where a checker on `from` can get to this turn, by one die or by several in a row → Map(to → [steps])
    function reach(from) {
      const n = G.steps.length, out = new Map();
      for (const q of seqs) {
        if (q.length <= n || !G.steps.every((s, i) => s[0] === q[i][0] && s[1] === q[i][1] && s[2] === q[i][2])) continue;
        let at = from;
        for (let k = n; k < q.length && q[k][0] === at; k++) { at = q[k][1]; if (!out.has(at)) out.set(at, q.slice(n, k + 1)); if (!at) break; }
      }
      return out;
    }
    function move(s, quick) {
      const a = G.p[G.turn], b = G.p[1 - G.turn], from0 = slotXY(G.turn, s[0], a[s[0]] - 1), hit = step(a, b, s[0], s[1]);
      G.steps.push([s[0], s[1], s[2], hit ? 1 : 0]);
      glide(G.turn, s[1], from0, quick);
      if (hit) { glide(1 - G.turn, 25, slotXY(1 - G.turn, 25 - s[1], 0), quick, 1); F.later(() => F.play('hit'), quick ? 100 : 220); F.buzz(16); }
      F.play('put', { up: s[1] ? 0 : 5 });
      F.say(name(G.turn) + ': ' + (s[0] === 25 ? 'bar' : s[0]) + ' to ' + (s[1] ? s[1] : 'off') + (hit ? ', hit' : ''));
    }
    function humanSteps(list) {
      F.coach.done();
      list.forEach(s => move(s, true));
      sel = null; hud(); draw(); save(); maybeDone();
    }
    function maybeDone() { if (P.auto && full() && human()) F.later(() => { if (full() && human()) endTurn(); }, 450); }
    function pickAt(x, y) {
      const p = pointAt(x, y);
      if (p === 'bar') return G.p[G.turn][25] ? 25 : 0;
      if (p > 0) { const own = G.turn === 0 ? p : 25 - p; return G.p[G.turn][own] ? own : 0; }
      return 0;
    }
    function tapPoint(own) {
      const ok = nexts().filter(s => s[0] === own);
      if (!ok.length) { if (G.phase === 'move' && G.p[G.turn][own]) { F.play('bad'); F.flash(G.p[G.turn][25] && own !== 25 ? 'First the checker on the bar' : 'That checker cannot move', 1000); } return; }
      const first = left()[0], s = ok.find(x => x[2] === first) || ok[0];
      humanSteps([s]);
    }
    function unselect() { sel = null; draw(); }

    const acts = {
      dice() {
        if (!G || think) return;
        if (G.phase === 'open') { rollOpen(); return; }
        if (G.phase === 'roll' && human()) { roll(); return; }
        if (G.phase === 'move' && human()) acts.swap();
        if (G.phase === 'over') over(true);
      },
      swap() {
        if (G.phase !== 'move' || !human() || G.dice[0] === G.dice[1]) return;
        const l = left(); if (l.length < 2) return;
        G.dice = [G.dice[1], G.dice[0]]; F.play('tap'); hud(); draw(); save();
      },
      undo() {
        if (G.phase !== 'move' || !human() || !G.steps.length) return;
        const s = G.steps.pop(); unstep(G.p[G.turn], G.p[1 - G.turn], s[0], s[1], s[3]);
        fly = []; sel = null; F.play('slide'); hud(); draw(); save();
      },
      done() { if (full() && human()) { F.play('tap'); endTurn(); } }
    };
    F.acts(acts);
    F.off(K.drag(C.el, {
      down(p) {
        if (G.phase === 'roll' && human()) { p.roll = true; return true; }
        if (G.phase !== 'move' || !human()) return false;
        const own = pickAt(p.x, p.y);
        if (!own) { p.none = true; return true; }
        sel = { own, to: reach(own), x: p.x, y: p.y, drag: false };
        F.buzz(5); draw();
        return true;
      },
      move(p) { if (!sel || !p.moved) return; sel.drag = true; sel.x = p.x; sel.y = p.y; draw(); },
      up(p) {
        if (p.roll) { if (!p.moved) acts.dice(); return; }
        if (p.none || !sel) { sel = null; draw(); return; }
        const s = sel;
        if (!p.moved || !s.drag) { sel = null; tapPoint(s.own); draw(); return; }
        const at = pointAt(p.x, F.touch ? p.y - LIFT() : p.y), to = at === 'off' ? 0 : at > 0 ? (G.turn === 0 ? at : 25 - at) : -1;
        if (to >= 0 && s.to.has(to)) humanSteps(s.to.get(to));
        else { sel = null; if (to !== s.own) F.play('bad'); draw(); }
      },
      cancel() { sel = null; draw(); }
    }));

    // ---- the computer
    let worker = null, noWorker = false, asks = 0;
    function makeWorker() {
      if (worker || noWorker) return worker;
      try {
        worker = new Worker(WORKER_URL);
        worker.onmessage = e => answer(e.data || {});
        worker.onerror = e => { if (e && e.preventDefault) e.preventDefault(); kill(); noWorker = true; if (think) local(think.q); };
      } catch (e) { worker = null; noWorker = true; }
      return worker;
    }
    function kill() { if (worker) { try { worker.terminate(); } catch (e) {} worker = null; } }
    F.off(kill);
    function local(q) { F.later(() => answer(handle(Object.assign({}, q, { level: Math.min(3, q.level) }))), 30); }     // without a worker: one move ahead only, on the page
    function ask() {
      const q = { id: ++asks, a: G.p[G.turn], b: G.p[1 - G.turn], dice: G.dice, level: G.level };
      think = { q, t0: performance.now(), game: G.id };
      hud();
      const w = makeWorker(); if (w) { try { w.postMessage(q); return; } catch (e) { noWorker = true; } }
      local(q);
    }
    function answer(r) {
      if (!think || r.id !== think.q.id) return;
      const t = think;
      F.later(() => {
        if (think !== t || !G || G.id !== t.game || G.phase !== 'move') return;
        think = null;
        let play = Array.isArray(r.play) ? r.play : [];
        if (!seqs.some(q => q.length === play.length && q.every((s, i) => s[0] === play[i][0] && s[1] === play[i][1]))) play = seqs[0] || [];
        last = [];
        // one checker after the other
        let k = 0;
        const next = () => {
          if (!G || G.id !== t.game || G.phase !== 'move') return;
          if (k >= play.length) { F.later(endTurn, 350); return; }
          const s = play[k++]; move(s); last.push(s[1] ? (G.turn === 0 ? s[1] : 25 - s[1]) : 'off'); hud(); draw();
          F.later(next, K.still() ? 120 : 420);
        };
        next();
      }, Math.max(0, 420 - (performance.now() - t.t0)));
    }
    function stopThinking() { if (think) { think = null; kill(); } }

    // ---- the end of a game, of a match
    function over(again) {
      const w = G.p[0][0] === 15 ? 0 : 1, pts = worth(G.p[w], G.p[1 - w]);
      G.won = w; G.pts = pts;
      if (!again) {
        G.phase = 'over'; G.score[w] += pts;
        if (cpu()) {
          const rec = ((D.state.n[P.dev] = D.state.n[P.dev] || {})[G.level] = D.state.n[P.dev][G.level] || [0, 0, 0, 0, 0, 0]);
          rec[w === 0 ? 2 : 3]++; if (w === 0 && pts === 2) rec[4]++; if (w === 0 && pts === 3) rec[5]++;
          if (matchOver()) rec[w === 0 ? 0 : 1]++;
          D.save();
        }
        save(); hud(); draw();
      }
      const end = matchOver(), kind = pts === 3 ? 'a backgammon' : pts === 2 ? 'a gammon' : '';
      const who = cpu() ? (w === 0 ? 'You win' : 'The computer wins') : name(w) + ' wins';
      const title = end && G.to > 1 ? who + ' the match' : who + (kind ? ' ' + kind : '');
      F.result({ title, html: `<div class="bg-final"><span>${name(0)}</span><b>${G.score[0]}</b><i>–</i><b>${G.score[1]}</b><span>${name(1)}</span></div>`,
        rows: [[kind ? kind[2].toUpperCase() + kind.slice(3) : 'Game', '+' + pts], ['Match', 'to ' + G.to]].concat(end && cpu() ? [['Level', LEVELS[G.level - 1].name]] : []),
        party: !cpu() || w === 0, buttons: [end ? { label: 'New match', go: true, run: () => { newMatch(); } } : { label: 'Next game', go: true, run: () => { setUp(Object.assign(fresh(), { score: G.score, to: G.to, mode: G.mode, level: G.level })); save(); } }] });
      if (!again) F.play(!cpu() || w === 0 ? 'win' : 'lose');
      if (end) P.set('game', null);
    }

    function choose() {
      let mode = P.mode, level = P.level, to = P.to;
      const node = K.el('div', { class: 'bg-new' }), part = (k, n) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, k), n]);
      const cpuPart = K.el('div', { class: 'bg-cpu' }, [part('Level', K.seg({ options: LEVELS.map((l, i) => [i + 1, l.name]), value: level, onChange: v => { level = v; } }))]);
      node.append(part('Against', K.seg({ options: [['cpu', 'Computer', 'robot'], ['two', 'Two players', 'users']], value: mode, onChange: v => { mode = v; show(); } })), cpuPart,
        part('Match to', K.seg({ options: [[1, '1'], [3, '3'], [5, '5'], [7, '7']], value: to, onChange: v => { to = v; } })));
      function show() { cpuPart.hidden = mode !== 'cpu'; }
      show();
      F.sheet({ title: 'New match', node, buttons: [{ label: 'Start', go: true, run: () => { newMatch({ mode, level, to }); } }] });
    }
    function stats() {
      const t = totals(D.state);
      F.sheet({ title: 'Statistics', html: `<table class="bg-stats"><thead><tr><th class="ck-k" rowspan="2">Level</th><th class="ck-k bg-won" colspan="2">Won–lost</th><th class="ck-k" rowspan="2">Gammons<br>won</th></tr><tr><th class="ck-k">Matches</th><th class="ck-k">Games</th></tr></thead><tbody>${LEVELS.map((l, i) => { const x = t[i + 1]; return `<tr${G && cpu() && G.level === i + 1 ? ' class="on"' : ''}><th>${l.name}</th><td>${x[0]}–${x[1]}</td><td>${x[2]}–${x[3]}</td><td>${x[4] + x[5]}</td></tr>`; }).join('')}</tbody></table>` });
    }

    // ---- what is shown around the board
    function hud() {
      if (!G) return;
      [0, 1].forEach(s => {
        const el = F.q('[data-pl="' + s + '"]');
        el.querySelector('.ck-k').textContent = name(s);
        el.querySelector('.ck-v').innerHTML = pips(G.p[s]) + '<small> pips</small>';
        el.classList.toggle('on', G.turn === s && /move|roll/.test(G.phase));
        el.classList.toggle('busy', G.turn === s && !!think);
      });
      F.q('.bg-match .ck-k').textContent = G.to === 1 ? 'One game' : 'Match to ' + G.to;
      F.q('.bg-match .ck-v').textContent = G.score[0] + ' – ' + G.score[1];
      // the dice
      const box = F.q('.bg-dice');
      if (!rolling) {
        if (G.opening || (G.phase === 'opening' && G.dice)) { const d = G.opening || G.dice; box.innerHTML = '<span class="bg-op">' + dieHTML(d[0]) + '<small>' + name(0) + '</small></span><span class="bg-op">' + dieHTML(d[1]) + '<small>' + name(1) + '</small></span>'; }
        else if (G.dice && (G.phase === 'move' || G.phase === 'rolling')) {
          const l = left(), all = G.dice[0] === G.dice[1] ? [G.dice[0], G.dice[0], G.dice[0], G.dice[0]] : G.dice.slice(), keep = l.slice();
          box.innerHTML = all.map(v => { const i = keep.indexOf(v); if (i >= 0) keep.splice(i, 1); return dieHTML(v, (i < 0 ? 'used' : '') + (all.length === 4 ? ' sm' : '') + (G.turn === 1 ? ' dark' : '')); }).join('');
        } else box.innerHTML = G.phase === 'over' ? '<b>' + (matchOver() ? 'Match over' : 'Next game') + '</b>' : (G.phase === 'roll' && !human() ? '' : dieHTML(0, 'blank') + dieHTML(0, 'blank')) + '<b>' + (G.phase === 'open' ? 'Roll to start' : G.phase === 'roll' && human() ? 'Roll' : '') + '</b>';
      }
      box.classList.toggle('go', (G.phase === 'roll' && human()) || G.phase === 'open');
      box.setAttribute('aria-label', G.phase === 'move' ? 'Dice ' + left().join(' and ') + (human() ? ', tap to swap' : '') : G.phase === 'roll' || G.phase === 'open' ? 'Roll' : 'Dice');
      box.disabled = !!think || (G.phase === 'roll' && !human()) || (G.phase === 'move' && !human());
      F.q('[data-act="undo"]').disabled = !(G.phase === 'move' && human() && G.steps.length);
      const dn = F.q('[data-act="done"]'); dn.disabled = !(full() && human()); dn.classList.toggle('go', full() && human());
      C.el.setAttribute('aria-label', 'Backgammon board. ' + [0, 1].map(s => name(s) + ': ' + pips(G.p[s]) + ' pips, ' + G.p[s][0] + ' off' + (G.p[s][25] ? ', ' + G.p[s][25] + ' on the bar' : '')).join('. '));
    }

    // ---- the board: on its side when the room is upright
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (w < 60 || h < 60) return;           // too small for a board: checkers would be smaller than nothing
      const up = h > w * 1.1, f = up ? 4 : 6;
      let W2 = w, H2 = h;
      if (up) { H2 = Math.min(h, Math.round(w * 2.1)); } else { H2 = Math.min(h, Math.round(w * 0.86)); W2 = Math.min(w, Math.round(H2 * 1.75)); }
      C.size(W2, H2);
      if (up) {
        // five in a row on a point; when the phone is narrow they overlap a little rather than shrink below 34 px
        const r = (H2 - 2 * f) / 13.9, mid = 2, half = (W2 - 2 * f - mid) / 2, d = Math.min(r * 0.94, Math.max(34, half / 5.05), half / 3.6);
        Z = { up, f, r, d, vis: 5, sp: Math.min(d, (half - d - 2) / 4), half, mid, w: W2, h: H2 };
      } else {
        const tray = Math.max(26, W2 * 0.06), bar = Math.max(26, W2 * 0.06), c = (W2 - 2 * f - tray - bar) / 12, half = (H2 - 2 * f) / 2 - 10;
        const d = Math.min(c * 0.94, Math.max(half / 5.1, Math.min(34, half / 3.4)));
        Z = { up, f, c, d, vis: 5, sp: Math.min(d, (half - d - 2) / 4), half, tray, bar, w: W2, h: H2 };
      }
      draw();
    }
    // the base of a point (screen numbering = side 0's), the way its checkers stack, and its length
    function base(P) {
      const z = Z, f = z.f;
      if (z.up) {
        const row = P <= 6 ? 13 - P : P <= 12 ? 12 - P : P <= 18 ? P - 13 : P - 12, y = f + row * z.r + z.r / 2;
        return P <= 12 ? { x: f, y, ux: 1, uy: 0, len: z.half, wid: z.r } : { x: z.w - f, y, ux: -1, uy: 0, len: z.half, wid: z.r };
      }
      const col = P >= 13 ? P - 13 : 12 - P, x = f + col * z.c + z.c / 2 + (col >= 6 ? z.bar : 0);
      return P >= 13 ? { x, y: f, ux: 0, uy: 1, len: z.half, wid: z.c } : { x, y: z.h - f, ux: 0, uy: -1, len: z.half, wid: z.c };
    }
    // the middle of checker k (0 at the edge) of `side` on its own point `own` (25: the bar, 0: off)
    function slotXY(side, own, k) {
      const z = Z; if (!z) return [0, 0];
      k = Math.max(0, k);
      if (own === 25) {
        // on the bar: side 0 toward where it comes in (b's home: right column / top right), side 1 the other way
        const sgn = side === 0 ? 1 : -1, n = Math.min(k, 3);
        if (z.up) return [z.w / 2 + sgn * (z.d * 0.62 + n * z.d * 0.7), z.f + 6 * z.r + z.r / 2];
        return [z.f + 6 * z.c + z.bar / 2, z.h / 2 - sgn * (z.d * 0.62 + n * z.d * 0.7)];
      }
      if (own === 0) {
        const n = k;
        if (z.up) { const y = z.f + 13 * z.r + z.r * 0.45, tw = Math.min(z.d * 0.32, (z.half - 8) / 15); return side === 0 ? [z.f + 6 + tw / 2 + n * tw, y] : [z.w - z.f - 6 - tw / 2 - n * tw, y]; }
        const x = z.w - z.f - z.tray / 2, th = Math.min(z.d * 0.32, (z.half - 8) / 15);
        return side === 0 ? [x, z.h - z.f - 4 - th / 2 - n * th] : [x, z.f + 4 + th / 2 + n * th];
      }
      const P = side === 0 ? own : 25 - own, b = base(P), m = Math.min(k, z.vis - 1), at = z.d / 2 + m * z.sp + 1;
      return [b.x + b.ux * at, b.y + b.uy * at];
    }
    function pointAt(x, y) {
      const z = Z; if (!z) return -1;
      if (z.up) {
        const row = Math.floor((y - z.f) / z.r);
        if (row >= 13) return 'off';
        if (row === 6) return 'bar';
        if (row < 0) return -1;
        const left2 = x < z.w / 2;
        if (row < 6) return left2 ? 12 - row : 13 + row;
        return left2 ? 13 - row : row + 12;
      }
      if (x > z.w - z.f - z.tray) return 'off';
      const bx = z.f + 6 * z.c;
      if (x >= bx && x < bx + z.bar) return 'bar';
      let col = Math.floor((x - z.f - (x >= bx + z.bar ? z.bar : 0)) / z.c);
      if (col < 0 || col > 11) return -1;
      return y < z.h / 2 ? 13 + col : 12 - col;
    }
    const LIFT = () => (F.touch ? Z.d * 1.1 : 0);
    function moveCursor(dir) {
      const can = [...new Set(nexts().map(s => s[0]))].sort((x, y) => y - x);
      if (!can.length) return;
      const i = can.indexOf(cursor);
      cursor = can[(i + dir + can.length) % can.length] || can[0];
      if (i < 0) cursor = can[0];
      F.say((cursor === 25 ? 'Bar' : 'Point ' + cursor) + ', ' + G.p[G.turn][cursor] + ' checkers'); draw();
    }

    // ---- moving pictures: checkers glide from where they were
    function glide(side, own, from, quick, hit) {
      const k = G.p[side][own] - 1, to = slotXY(side, own, own === 0 ? k : k);
      if (K.still()) return;
      fly.push({ side, own, from, to, t0: performance.now(), dur: quick ? 150 : 300, hit });
      L.start();
    }
    function step2() { const now = performance.now(); fly = fly.filter(x => now < x.t0 + x.dur); draw(); if (!fly.length) L.stop(); }
    F.onTheme(() => draw());

    function looks(col) {
      return col.dark ? { board: '#243330', frame: '#1a2422', a: '#3d6a61', b: '#7b6a54', line: 'rgba(0,0,0,.35)', hi: 'rgba(125,220,205,.55)' }
        : { board: '#e7ece6', frame: '#c9d4cc', a: '#7fb0a3', b: '#c8ab82', line: 'rgba(0,0,0,.12)', hi: 'rgba(15,149,152,.42)' };
    }
    function checker(g, x, y, d, side, ring) {
      const r = d / 2 - 0.5;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(x + r * 0.06, y + r * 0.12, r, 0, 7); g.fill();
      const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      if (side === 0) { gr.addColorStop(0, '#fffdf7'); gr.addColorStop(0.6, '#efe8d8'); gr.addColorStop(1, '#cfc5b0'); }
      else { gr.addColorStop(0, '#6b6b6b'); gr.addColorStop(0.55, '#333'); gr.addColorStop(1, '#151515'); }
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.lineWidth = 1; g.strokeStyle = side === 0 ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x, y, r * 0.66, 0, 7); g.stroke();
      if (ring) { g.lineWidth = 2.5; g.strokeStyle = ring; g.beginPath(); g.arc(x, y, r + 1.5, 0, 7); g.stroke(); }
    }
    function draw() {
      if (!G || !Z) return;
      const z = Z, g = C.clear(), col = K.colors(), lk = looks(col), now = performance.now(), d = z.d;
      K.rr(g, 0, 0, z.w, z.h, 10); g.fillStyle = lk.frame; g.fill();
      g.fillStyle = lk.board;
      if (z.up) { g.fillRect(z.f, z.f, z.w - 2 * z.f, 6 * z.r); g.fillRect(z.f, z.f + 7 * z.r, z.w - 2 * z.f, 6 * z.r); }
      else { g.fillRect(z.f, z.f, 6 * z.c, z.h - 2 * z.f); g.fillRect(z.f + 6 * z.c + z.bar, z.f, 6 * z.c, z.h - 2 * z.f); }
      // the points
      const hiTo = new Set(); if (sel) sel.to.forEach((v, to) => hiTo.add(to === 0 ? 'off' : G.turn === 0 ? to : 25 - to));
      for (let P = 1; P <= 24; P++) {
        const b = base(P), w2 = b.wid * 0.46, tip = b.len * 0.94;
        g.beginPath();
        if (z.up) { g.moveTo(b.x, b.y - w2); g.lineTo(b.x + b.ux * tip, b.y); g.lineTo(b.x, b.y + w2); }
        else { g.moveTo(b.x - w2, b.y); g.lineTo(b.x, b.y + b.uy * tip); g.lineTo(b.x + w2, b.y); }
        g.closePath(); g.fillStyle = P % 2 ? lk.a : lk.b; g.fill();
        if (hiTo.has(P)) { g.fillStyle = lk.hi; g.fill(); }
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // the bar row (upright) or column, and the trays
      g.fillStyle = K.alpha(col.text, col.dark ? 0.05 : 0.06);
      if (z.up) { g.fillRect(z.f, z.f + 13 * z.r + 2, z.w - 2 * z.f, z.h - z.f - (z.f + 13 * z.r + 2)); }
      else { g.fillRect(z.w - z.f - z.tray + 4, z.f, z.tray - 4, z.h - 2 * z.f); }
      if (hiTo.has('off')) { g.fillStyle = lk.hi; if (z.up) g.fillRect(z.f, z.f + 13 * z.r + 2, z.w / 2 - z.f, z.h - z.f - (z.f + 13 * z.r + 2)); else g.fillRect(z.w - z.f - z.tray + 4, z.h / 2, z.tray - 4, z.h / 2 - z.f); }
      // checkers: what flies is drawn last, in the air
      const flying = {}; fly.forEach(x => { const k = x.side + ':' + x.own; flying[k] = (flying[k] || 0) + 1; });
      const movable = new Set(P.marks && human() && G.phase === 'move' && !sel ? nexts().map(s => s[0]) : []);
      for (const side of [0, 1]) {
        const a = G.p[side];
        for (let own = 1; own <= 25; own++) {
          let n = a[own] - (flying[side + ':' + own] || 0);
          if (sel && side === G.turn && own === sel.own && sel.drag) n--;
          if (n <= 0) continue;
          const vis = own === 25 ? Math.min(n, 4) : Math.min(n, z.vis);
          for (let k = 0; k < vis; k++) {
            const [x, y] = slotXY(side, own, k), top = k === vis - 1;
            const ring = top && side === G.turn && ((movable.has(own) && K.alpha(col.accent, 0.85)) || (sel && !sel.drag && sel.own === own && col.accent) || (cursor === own && human() && G.phase === 'move' && col.accent));
            checker(g, x, y, d, side, ring || (top && last.includes(side === 0 ? own : 25 - own) && side !== G.turn ? K.alpha(col.text, 0.35) : null));
          }
          if (n > vis) { const [x, y] = slotXY(side, own, vis - 1); g.fillStyle = side === 0 ? '#3b352a' : '#f4f1ea'; g.font = '700 ' + Math.round(d * 0.42) + 'px ' + col.font; g.fillText(n, x, y + 1); }
        }
        // borne off: thin slabs
        const off = a[0] - (flying[side + ':0'] || 0);
        for (let k = 0; k < off; k++) {
          const [x, y] = slotXY(side, 0, k), t = z.up ? Math.min(d * 0.32, (z.half - 8) / 15) : Math.min(d * 0.32, (z.half - 8) / 15);
          g.fillStyle = side === 0 ? '#e9e1cf' : '#2c2c2c'; g.strokeStyle = side === 0 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.15)'; g.lineWidth = 1;
          if (z.up) { g.fillRect(x - t / 2 + 0.5, y - d * 0.36, t - 1, d * 0.72); g.strokeRect(x - t / 2 + 0.5, y - d * 0.36, t - 1, d * 0.72); }
          else { g.fillRect(x - d * 0.36, y - t / 2 + 0.5, d * 0.72, t - 1); g.strokeRect(x - d * 0.36, y - t / 2 + 0.5, d * 0.72, t - 1); }
        }
      }
      // targets: a ghost where the checker would go
      if (sel) sel.to.forEach((steps, to) => {
        const own = to, [x, y] = to === 0 ? slotXY(G.turn, 0, G.p[G.turn][0]) : slotXY(G.turn, own, G.p[G.turn][own] + (G.p[1 - G.turn][25 - own] === 1 ? -1 : 0));
        g.globalAlpha = 0.5; checker(g, x, y, d, G.turn, col.accent); g.globalAlpha = 1;
        g.fillStyle = G.turn === 0 ? '#2b261d' : '#fff'; g.font = '700 ' + Math.round(d * 0.4) + 'px ' + col.font; g.fillText(steps.reduce((s, q) => s + q[2], 0), x, y + 1);
      });
      fly.forEach(x => { const k = K.clamp((now - x.t0) / x.dur, 0, 1), e = 1 - Math.pow(1 - k, 3), lift = Math.sin(Math.PI * k) * d * 0.25; checker(g, x.from[0] + (x.to[0] - x.from[0]) * e, x.from[1] + (x.to[1] - x.from[1]) * e - lift, d * (1 + Math.sin(Math.PI * k) * 0.12), x.side); });
      if (sel && sel.drag) checker(g, sel.x, sel.y - LIFT(), d * 1.12, G.turn, col.accent);
    }

    F.peek = () => ({ G, think: !!think, seqs, fly: fly.length, z: Z, lift: Z ? LIFT() : 0, xy: (side, own, k) => { const r = C.el.getBoundingClientRect(), p = slotXY(side, own, k == null ? Math.max(0, G.p[side][own] - 1) : k); return [r.left + p[0], r.top + p[1]]; } });   // for tests

    const was = cleanGame(P.game);
    if (was) setUp(was); else newMatch();
  }

  Cade.registerWidget({
    name: 'Backgammon',
    description: 'Race your checkers home and bear them off — four computer levels or two players, matches to 7',
    icon: '🔺',
    tags: 'game,board,dice,backgammon,cpu,2 player,pass and play,classic,strategy,tavla',
    open
  });
})();
