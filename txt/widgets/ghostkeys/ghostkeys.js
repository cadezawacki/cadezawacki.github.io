/* Ghost Keys — two (or three) green terminals, each a room of characters with its own @. Record a few seconds of
 * keystrokes in one, then play beside the tape in the other: plates hold gates open only while someone stands on them,
 * across the rooms. The story (ghostkeys-story.js) and the levels (ghostkeys-levels.js) load when needed.
 * Rules and solver need no page: node txt/widgets/ghostkeys/ghostkeys.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules. A tape is a string of keys, one a beat: U R D L, W (wait), X (use).
  // =========================================================================
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], KD = { U: 0, R: 1, D: 2, L: 3 }, DK = 'URDL';
  const T = { WALL: 0, FLOOR: 1, EXIT: 2, PLATE: 3, GATE: 4, ONE: 5, ICE: 6, BELT: 7, PIT: 8, LEVER: 9, TOGGLE: 10, CLOCK: 11, LASER: 12, MIRROR: 13, RECV: 14, SLOT: 15, LOCK: 16, CONSOLE: 17 };
  const WALK = new Set([T.FLOOR, T.EXIT, T.PLATE, T.ICE, T.BELT, T.LEVER, T.TOGGLE, T.SLOT, T.CONSOLE, T.ONE]);
  const REFL = [[1, 0, 3, 2], [3, 2, 1, 0]];          // '/' and '\': the way a beam goes on, by the way it came
  const MIRK = { mirror: m => [0, 3, 2, 1][m], flip: m => [2, 1, 0, 3][m], same: m => m, rev: m => (m + 2) % 4 };

  // A level from its text: { rooms: [{ map: ['#####', '#@.$#'], tape?, echo?: { of, mode }, label?, legend? }], legend, beats }
  // Map: # wall . floor @ start $ exit a-e plate A-E gate o crate ~ ice : shaft < > ^ v one way / \ mirror k key L lock s slot & patrol;
  // anything else (digits) is in the legend: { t: 'lever'|'toggle'|'gate'|'belt'|'clock'|'laser'|'mirror'|'recv'|'lift'|'patrol'|'console'|'plate', … }
  function parse(def) {
    const chans = {}, names = [];
    const bit = c => { if (!c) return 0; let b = 0; for (const x of String(c)) { if (!(x in chans)) { chans[x] = 1 << names.length; names.push(x); } b |= chans[x]; } return b; };
    const rooms = def.rooms.map((rd, ri) => {
      const rows = rd.map, h = rows.length, w = Math.max.apply(null, rows.map(r => r.length)), n = w * h;
      const lg = Object.assign({}, def.legend || {}, rd.legend || {});
      const R = { w, h, n, kind: new Int8Array(n), ch: new Int32Array(n), arg: new Array(n).fill(null), door: new Int16Array(n).fill(-1), doors: [], crates: [], patrols: [], lifts: [], liftAt: new Int16Array(n).fill(-1),
        items: [], lasers: [], slots: [], consoles: [], plates: [], recvs: [], start: -1, exits: 0, tape: rd.tape || null, echo: rd.echo || null, label: rd.label || null, locked: !!rd.tape, glitch: rd.glitch || null };
      const door = (i, d) => { R.door[i] = R.doors.length; R.doors.push(Object.assign({ i }, d)); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = rows[y][x] || '#', i = y * w + x, L = /[0-9]/.test(c) || (lg[c] && !/[#.@$]/.test(c)) ? lg[c] : null;
        let k = T.FLOOR;
        if (L) {
          const t = L.t;
          if (t === 'lever') { k = T.LEVER; R.ch[i] = bit(L.ch); }
          else if (t === 'toggle') { k = T.TOGGLE; R.ch[i] = bit(L.ch); R.arg[i] = { on: !!L.on }; }
          else if (t === 'plate') { k = T.PLATE; R.ch[i] = bit(L.ch); R.plates.push(i); }
          else if (t === 'gate') { k = T.GATE; door(i, { need: bit(L.ch), inv: !!L.inv, any: !!L.any }); }
          else if (t === 'clock') { k = T.CLOCK; door(i, { clock: [L.p || 6, L.o || 3, L.f || 0] }); }
          else if (t === 'belt') { k = T.BELT; R.arg[i] = KD[L.d]; }
          else if (t === 'one') { k = T.ONE; R.arg[i] = KD[L.d]; }
          else if (t === 'laser') { k = T.LASER; R.lasers.push([i, KD[L.d]]); R.arg[i] = KD[L.d]; }
          else if (t === 'mirror') { k = T.MIRROR; R.arg[i] = L.m === '/' ? 0 : 1; R.ch[i] = bit(L.ch); }
          else if (t === 'recv') { k = T.RECV; R.ch[i] = bit(L.ch); R.recvs.push(i); }
          else if (t === 'console') { k = T.CONSOLE; R.ch[i] = bit(L.ch || 'z'); R.consoles.push(i); }
          else if (t === 'slot') { k = T.SLOT; R.slots.push(i); R.arg[i] = L.id || 's'; }
          else if (t === 'lift') { k = T.PIT; R.lifts.push({ home: i, d: KD[L.d], n: L.n || 2, ch: bit(L.ch) }); }
          else if (t === 'patrol') { R.patrols.push([i, KD[L.d || 'R']]); }
          else if (t === 'crate') { R.crates.push(i); }
          else if (t === 'ice') { k = T.ICE; }
          else throw new Error('legend ' + c + ': ' + t);
          if (L.on_ === 'ice') k = T.ICE;
        } else if (c === '#') k = T.WALL;
        else if (c === '@') R.start = i;
        else if (c === '$') { k = T.EXIT; R.exits++; }
        else if (/[a-e]/.test(c)) { k = T.PLATE; R.ch[i] = bit(c); R.plates.push(i); }
        else if (/[A-E]/.test(c)) { k = T.GATE; door(i, { need: bit(c.toLowerCase()), inv: false }); }
        else if (c === 'o') R.crates.push(i);
        else if (c === '~') k = T.ICE;
        else if (c === ':') k = T.PIT;
        else if ('^>v<'.includes(c)) { k = T.ONE; R.arg[i] = '^>v<'.indexOf(c); }
        else if (c === '/' || c === '\\') { k = T.MIRROR; R.arg[i] = c === '/' ? 0 : 1; }
        else if (c === 'k') R.items.push(i);
        else if (c === 'L') k = T.LOCK;
        else if (c === 's') { k = T.SLOT; R.slots.push(i); R.arg[i] = 's'; }
        else if (c === '&') R.patrols.push([i, 1]);
        else if (c === '=') { k = T.CONSOLE; R.ch[i] = bit('e'); R.consoles.push(i); }
        else if (c !== '.') throw new Error('room ' + ri + ': what is ' + JSON.stringify(c));
        R.kind[i] = k;
      }
      R.lifts.forEach((l, j) => { const s = DX[l.d] + DY[l.d] * w; for (let q = 0; q <= l.n; q++) { const c = l.home + q * s; if (R.kind[c] !== T.PIT) throw new Error('lift track must be shaft'); R.liftAt[c] = j; } l.step = s; });
      if (R.start < 0) throw new Error('room ' + ri + ' has no @');
      return R;
    });
    // slots pair across rooms by their id
    rooms.forEach((R, ri) => R.slots.forEach(i => { const id = R.arg[i]; let to = null; rooms.forEach((Q, qi) => { if (qi !== ri) Q.slots.forEach(j => { if (Q.arg[j] === id && !to) to = [qi, j]; }); }); R.arg[i] = { id, to }; }));
    const lv = { id: def.id, name: def.name, rooms, chans, names, beats: def.beats || 30, fixed: !!def.fixed, timed: false, period: 1 };
    // what makes time matter for the search
    let p = 1; rooms.forEach(R => R.doors.forEach(d => { if (d.clock) p = lcm(p, d.clock[0]); }));
    lv.period = p; lv.tapeLen = Math.max(0, ...rooms.map(R => (R.tape ? R.tape.length : 0)));
    lv.rev = rooms.some(R => R.echo && R.echo.mode === 'rev');
    lv.live = rooms.map((R, i) => (!R.tape && !R.echo ? i : -1)).filter(i => i >= 0);
    lv.need = rooms.map(R => R.exits > 0);
    if (def.ending != null && rooms[def.ending]) lv.need[def.ending] = false;   // her way out is up to you
    return lv;
  }
  function lcm(a, b) { const g = (x, y) => (y ? g(y, x % y) : x); return a / g(a, b) * b; }

  function init(lv) {
    const S = { t: 0, pw: 0, tg: 0, la: 0, lv: 0, fail: null, won: false, av: [], cr: [], pa: [], li: [], ul: [], it: [], op: [], beam: [] };
    lv.rooms.forEach((R, r) => {
      S.av.push({ p: R.start, m: -1, k: 0, out: -1 });
      S.cr.push(R.crates.map(i => [i, -1])); S.pa.push(R.patrols.map(x => x.slice())); S.li.push(R.lifts.map(() => 0));
      S.ul.push([]); S.it.push(R.items.slice()); S.op.push(0); S.beam.push([]);
      for (let i = 0; i < R.n; i++) if (R.kind[i] === T.TOGGLE && R.arg[i].on) S.tg |= R.ch[i];
    });
    settle(lv, S, 0, true);
    return S;
  }
  const clone = S => ({ t: S.t, pw: S.pw, tg: S.tg, la: S.la, lv: 0, fail: null, won: false, av: S.av.map(a => ({ p: a.p, m: a.m, k: a.k, out: a.out })), cr: S.cr.map(l => l.map(c => [c[0], c[1]])), pa: S.pa.map(l => l.map(c => [c[0], c[1]])), li: S.li.map(l => l.slice()), ul: S.ul.map(l => l.slice()), it: S.it.map(l => l.slice()), op: S.op.slice(), beam: S.beam });

  // what stands where
  const crateAt = (S, r, i) => S.cr[r].findIndex(c => c[0] === i);
  const patrolAt = (S, r, i) => S.pa[r].findIndex(c => c[0] === i);
  const liftHere = (lv, S, r, i) => { const R = lv.rooms[r], j = R.liftAt[i]; if (j < 0) return -1; const l = R.lifts[j]; return l.home + S.li[r][j] * l.step === i ? j : -1; };
  const isOpen = (lv, S, r, i) => { const d = lv.rooms[r].door[i]; return d < 0 || !!(S.op[r] & (1 << d)); };
  // may who ('a' avatar, 'c' crate, 'p' patrol) go into cell i going d? (cell contents are checked apart)
  function passable(lv, S, r, i, d, who) {
    const R = lv.rooms[r];
    if (i < 0 || i >= R.n) return false;
    const k = R.kind[i];
    if (k === T.WALL || k === T.LASER || k === T.RECV || k === T.MIRROR) return false;
    if (k === T.GATE || k === T.CLOCK) return isOpen(lv, S, r, i);
    if (k === T.PIT) return who !== 'p' && liftHere(lv, S, r, i) >= 0;
    if (k === T.ONE) return R.arg[i] === d;
    if (k === T.EXIT) return who === 'a';
    if (k === T.LOCK) return S.ul[r].includes(i) || (who === 'a' && S.av[r].k > 0);
    return true;
  }
  const nb = (R, i, d) => { const x = i % R.w + DX[d], y = (i / R.w | 0) + DY[d]; return x < 0 || y < 0 || x >= R.w || y >= R.h ? -1 : y * R.w + x; };

  // one beat for all rooms at once; keys[r] is that room's key → the next state (the one given is not changed)
  function step(lv, S0, keys) {
    if (S0.fail || S0.won) return S0;
    const S = clone(S0), rooms = lv.rooms, was = S.av.map(a => a.p), press = {};
    S.t = S0.t + 1;
    // 1. use
    rooms.forEach((R, r) => {
      const a = S.av[r]; if (a.out >= 0 || keys[r] !== 'X') return;
      const k = R.kind[a.p];
      if (k === T.LEVER) S.lv |= R.ch[a.p];
      else if (k === T.TOGGLE) S.tg ^= R.ch[a.p];
      else if (k === T.CONSOLE) press[r] = R.ch[a.p];
      else if (k === T.SLOT && a.k && R.arg[a.p].to) { const [q, j] = R.arg[a.p].to; if (!S.it[q].includes(j)) { a.k = 0; S.it[q].push(j); } }
    });
    // both (all) at their consoles, in the same beat: latched for good
    const cons = {}; rooms.forEach((R, r) => R.consoles.forEach(i => { const b = R.ch[i]; cons[b] = cons[b] || []; cons[b].push(r); }));
    Object.keys(cons).forEach(b => { if (cons[b].every(r => press[r] === +b)) S.la |= +b; });
    // 2. the @s walk (or slide on)
    rooms.forEach((R, r) => {
      const a = S.av[r]; if (a.out >= 0 || S.fail) return;
      let d = -1;
      if (a.m >= 0) { if (tryMove(lv, S, r, a.m)) return; a.m = -1; }
      d = KD[keys[r]];
      if (d != null) tryMove(lv, S, r, d);
    });
    if (S.fail) return S;
    // 3. crates slide, belts carry
    rooms.forEach((R, r) => {
      S.cr[r].forEach(c => { if (c[1] < 0) return; const q = nb(R, c[0], c[1]); if (q >= 0 && passable(lv, S, r, q, c[1], 'c') && free(S, r, q)) { c[0] = q; if (R.kind[q] !== T.ICE) c[1] = -1; } else c[1] = -1; });
      const movers = [];
      const a = S.av[r]; if (a.out < 0 && R.kind[a.p] === T.BELT) movers.push({ o: a, d: R.arg[a.p] });
      S.cr[r].forEach(c => { if (R.kind[c[0]] === T.BELT) movers.push({ o: c, d: R.arg[c[0]], c: 1 }); });
      for (let pass = 0; pass < 3 && movers.length; pass++) for (let m = movers.length - 1; m >= 0; m--) {
        const v = movers[m], at = v.c ? v.o[0] : v.o.p, q = nb(R, at, v.d);
        if (q >= 0 && passable(lv, S, r, q, v.d, v.c ? 'c' : 'a') && free(S, r, q) && R.kind[q] !== T.EXIT) { if (v.c) v.o[0] = q; else v.o.p = q; movers.splice(m, 1); }
      }
    });
    // 4. lifts go where their channel says (power of the beat before)
    rooms.forEach((R, r) => R.lifts.forEach((l, j) => {
      const at = S.li[r][j], want = S.pw & l.ch ? l.n : 0; if (at === want) return;
      const from = l.home + at * l.step, nx = at + (want > at ? 1 : -1), to = l.home + nx * l.step;
      S.li[r][j] = nx;
      const a = S.av[r]; if (a.out < 0 && a.p === from) a.p = to;
      S.cr[r].forEach(c => { if (c[0] === from) c[0] = to; });
    }));
    // 5. patrols walk, and turn where they can't
    rooms.forEach((R, r) => S.pa[r].forEach(g => {
      const q = nb(R, g[0], g[1]);
      if (q < 0 || !passable(lv, S, r, q, g[1], 'p') || crateAt(S, r, q) >= 0 || patrolAt(S, r, q) >= 0) { g[1] = (g[1] + 2) % 4; return; }
      const a = S.av[r];
      if (a.out < 0 && (a.p === q || (a.p === g[0] && was[r] === q))) { S.fail = { r, p: q, why: 'caught' }; }
      g[0] = q;
    }));
    rooms.forEach((R, r) => { const a = S.av[r]; if (!S.fail && a.out < 0 && patrolAt(S, r, a.p) >= 0) S.fail = { r, p: a.p, why: 'caught' }; });
    if (S.fail) return S;
    settle(lv, S, S0.op, false);
    return S;
  }
  const free = (S, r, i) => crateAt(S, r, i) < 0 && patrolAt(S, r, i) < 0 && !(S.av[r].out < 0 && S.av[r].p === i);
  function tryMove(lv, S, r, d) {
    const R = lv.rooms[r], a = S.av[r], q = nb(R, a.p, d);
    if (q < 0 || !passable(lv, S, r, q, d, 'a')) return false;
    if (patrolAt(S, r, q) >= 0) { a.p = q; S.fail = { r, p: q, why: 'caught' }; return true; }
    const c = crateAt(S, r, q);
    if (c >= 0) {
      const z = nb(R, q, d);
      if (z < 0 || !passable(lv, S, r, z, d, 'c') || crateAt(S, r, z) >= 0 || patrolAt(S, r, z) >= 0) return false;
      S.cr[r][c][0] = z; S.cr[r][c][1] = R.kind[z] === T.ICE ? d : -1;
    }
    if (R.kind[q] === T.LOCK && !S.ul[r].includes(q)) { a.k = 0; S.ul[r].push(q); S.ul[r].sort((x, y) => x - y); }
    a.p = q; a.m = R.kind[q] === T.ICE ? d : -1;
    return true;
  }
  // the end of a beat: keys picked up, @s out, power, doors, beams
  function settle(lv, S, opWas, first) {
    const rooms = lv.rooms;
    rooms.forEach((R, r) => {
      const a = S.av[r]; if (a.out >= 0) return;
      if (!a.k) { const j = S.it[r].indexOf(a.p); if (j >= 0) { S.it[r].splice(j, 1); a.k = 1; } }
      if (R.kind[a.p] === T.EXIT) { a.out = S.t; a.m = -1; }
    });
    let pw = S.tg | S.la | S.lv;
    rooms.forEach((R, r) => R.plates.forEach(i => { if ((S.av[r].out < 0 && S.av[r].p === i) || crateAt(S, r, i) >= 0 || patrolAt(S, r, i) >= 0) pw |= R.ch[i]; }));
    if (first) { S.pw = pw; doors(lv, S, pw, null); }
    // beams with the doors and mirrors as they stood this beat
    const pwWas = S.pw;
    S.beam = rooms.map((R, r) => {
      const cells = [];
      R.lasers.forEach(([i0, d0]) => {
        let i = i0, d = d0, n = 0;
        while (n++ < 400) {
          i = nb(R, i, d); if (i < 0) break;
          const k = R.kind[i];
          if (k === T.WALL || k === T.LASER || (k === T.LOCK && !S.ul[r].includes(i)) || ((k === T.GATE || k === T.CLOCK) && !isOpen(lv, S, r, i))) break;
          if (k === T.RECV) { pw |= R.ch[i]; cells.push(i * 16 + d * 4 + d); break; }
          if (crateAt(S, r, i) >= 0 || patrolAt(S, r, i) >= 0) break;
          if (S.av[r].out < 0 && S.av[r].p === i) { cells.push(i * 16 + d * 4 + d); if (!first) S.fail = S.fail || { r, p: i, why: 'zapped' }; break; }
          const d0 = d;
          if (k === T.MIRROR) { let m = R.arg[i]; if (R.ch[i] && (pwWas & R.ch[i])) m = 1 - m; d = REFL[m][d]; }
          cells.push(i * 16 + d0 * 4 + d);
        }
      });
      return cells;
    });
    S.pw = pw;
    doors(lv, S, pw, first ? null : opWas);
    if (!S.fail && lv.need.every((n, r) => !n || S.av[r].out >= 0)) S.won = true;
  }

  function doors(lv, S, pw, opWas) {
    lv.rooms.forEach((R, r) => {
      let op = 0;
      R.doors.forEach((d, j) => {
        let want;
        if (d.clock) want = (S.t + d.clock[2]) % d.clock[0] < d.clock[1];
        else { const s = d.any ? (pw & d.need) !== 0 : (pw & d.need) === d.need; want = d.inv ? !s : s; }
        const held = opWas && (opWas[r] & (1 << j)) && ((S.av[r].out < 0 && S.av[r].p === d.i) || crateAt(S, r, d.i) >= 0 || patrolAt(S, r, d.i) >= 0);
        if (want || held) op |= 1 << j;
      });
      S.op[r] = op;
    });
  }

  // the key each room gets in beat t, from the player's tapes
  function keyOf(lv, tapes, r, t, cap) {
    const R = lv.rooms[r];
    if (R.echo) {
      const src = R.echo.of, mode = R.echo.mode || 'mirror';
      const k = mode === 'rev' ? keyOf(lv, tapes, src, (cap || lv.beats) - 1 - t, cap) : keyOf(lv, tapes, src, t, cap);
      return k in KD ? DK[MIRK[mode](KD[k])] : k;
    }
    const tp = R.tape || tapes[r] || '';
    return t >= 0 && t < tp.length ? tp[t] : 'W';
  }
  // all states from the start up to beat `to` (or the first fail / win) → [S0, S1, …]
  function run(lv, tapes, to, cap) {
    const out = [init(lv)];
    for (let t = 0; t < to; t++) {
      const S = out[t]; if (S.fail || S.won) break;
      out.push(step(lv, S, lv.rooms.map((R, r) => keyOf(lv, tapes, r, t, cap))));
    }
    return out;
  }
  // keys pressed (all but waits) on the player's tapes, up to beat n
  const keysIn = (lv, tapes, n) => lv.live.reduce((s, r) => s + ((tapes[r] || '').slice(0, n).match(/[URDLX]/g) || []).length, 0);
  // played through: → { won, beats, keys, fail }
  function check(lv, tapes, cap) {
    const c = cap || lv.beats, all = run(lv, tapes, c, c), S = all[all.length - 1];
    return { won: S.won, beats: S.won ? S.t : 0, keys: S.won ? keysIn(lv, tapes, S.t) : 0, fail: S.fail, S };
  }

  // =========================================================================
  // The search: every room's key at once, beat by beat, each state of the world once;
  // the fewest beats, and among those the fewest keys. → { tapes, beats, keys } | null
  // =========================================================================
  function code(lv, S) {
    let s = S.pw + ',' + S.tg + ',' + S.la + ',' + S.op.join('.') + '|';
    for (let r = 0; r < S.av.length; r++) {
      const a = S.av[r];
      s += (a.out >= 0 ? 'x' : a.p + ':' + a.m + ':' + a.k) + ';' + S.cr[r].map(c => c[0] + ':' + c[1]).sort().join(',') + ';' + S.pa[r].map(c => c[0] + ':' + c[1]).join(',') + ';' + S.li[r].join(',') + ';' + S.ul[r].join(',') + ';' + S.it[r].slice().sort((x, y) => x - y).join(',') + '|';
    }
    if (lv.period > 1) s += S.t % lv.period;
    if (S.t < lv.tapeLen) s += '@' + S.t;
    return s;
  }
  function usable(lv, S, r) { const a = S.av[r], k = lv.rooms[r].kind[a.p]; return a.out < 0 && (k === T.LEVER || k === T.TOGGLE || k === T.CONSOLE || (k === T.SLOT && a.k)); }
  function solve(lv, o) {
    o = o || {};
    if (lv.rev) return null;                              // a tape played backwards looks into the future: no search
    const cap = o.beats || lv.beats, max = o.max || 300000, live = lv.live;
    let layer = [{ S: init(lv), keys: 0, up: null, k: null }];
    const seen = new Set([code(lv, layer[0].S)]);
    let count = 0;
    for (let t = 0; t < cap; t++) {
      const next = new Map();
      for (const node of layer) {
        const S = node.S, opts = live.map(r => { const a = S.av[r]; if (a.out >= 0) return ['W']; const l = ['W', 'U', 'R', 'D', 'L']; if (usable(lv, S, r)) l.push('X'); return l; });
        const combos = [[]];
        opts.forEach(l => { const n = combos.length; for (let c = 0; c < n; c++) { const base = combos.shift(); l.forEach(k => combos.push(base.concat(k))); } });
        for (const cmb of combos) {
          const keys = lv.rooms.map((R, r) => { const j = live.indexOf(r); return j >= 0 ? cmb[j] : null; });
          lv.rooms.forEach((R, r) => { if (keys[r] == null) keys[r] = keyOf(lv, [], r, t, cap); });
          // echoes follow the live rooms' keys
          lv.rooms.forEach((R, r) => { if (R.echo) { const k = keys[R.echo.of]; keys[r] = k in KD ? DK[MIRK[R.echo.mode || 'mirror'](KD[k])] : k; } });
          const N = step(lv, S, keys);
          if (N.fail) continue;
          const kk = node.keys + cmb.filter(k => k !== 'W').length, x = { S: N, keys: kk, up: node, k: cmb };
          if (N.won) return finish(lv, pickWin(lv, layer, live, t, cap, x), live);
          const c = code(lv, N);
          if (seen.has(c)) { const y = next.get(c); if (y && y.keys > kk) next.set(c, x); continue; }
          seen.add(c); next.set(c, x);
          if (++count > max) return null;
        }
      }
      layer = [...next.values()];
      if (!layer.length) return null;
    }
    return null;
  }
  // among all wins in this beat, the one with the fewest keys
  function pickWin(lv, layer, live, t, cap, first) {
    let best = first;
    for (const node of layer) {
      const S = node.S, opts = live.map(r => { const a = S.av[r]; if (a.out >= 0) return ['W']; const l = ['W', 'U', 'R', 'D', 'L']; if (usable(lv, S, r)) l.push('X'); return l; });
      const combos = [[]];
      opts.forEach(l => { const n = combos.length; for (let c = 0; c < n; c++) { const base = combos.shift(); l.forEach(k => combos.push(base.concat(k))); } });
      for (const cmb of combos) {
        const kk = node.keys + cmb.filter(k => k !== 'W').length; if (kk >= best.keys) continue;
        const keys = lv.rooms.map((R, r) => { const j = live.indexOf(r); return j >= 0 ? cmb[j] : keyOf(lv, [], r, t, cap); });
        lv.rooms.forEach((R, r) => { if (R.echo) { const k = keys[R.echo.of]; keys[r] = k in KD ? DK[MIRK[R.echo.mode || 'mirror'](KD[k])] : k; } });
        const N = step(lv, S, keys);
        if (N.won) best = { S: N, keys: kk, up: node, k: cmb };
      }
    }
    return best;
  }
  function finish(lv, x, live) {
    const tapes = lv.rooms.map(() => '');
    const seq = []; for (let y = x; y && y.k; y = y.up) seq.push(y.k);
    seq.reverse().forEach(cmb => live.forEach((r, j) => { tapes[r] += cmb[j]; }));
    lv.rooms.forEach((R, r) => { if (!live.includes(r)) tapes[r] = ''; else tapes[r] = tapes[r].replace(/W+$/, ''); });
    return { tapes, beats: x.S.t, keys: x.keys };
  }

  // stars: one for the end, one for beats at par, one for keys at par
  const medal = (beats, keys, par) => 1 + (beats <= par[0] ? 1 : 0) + (keys <= par[1] ? 1 : 0);
  // the tape's length by difficulty: 0 relaxed, 1 normal, 2 hard
  function capOf(lv, def, diff) {
    if (def.fixed) return lv.beats;
    const par = (def.par || [lv.beats])[0];
    return diff === 0 ? Math.max(lv.beats, Math.ceil(par * 1.6) + 4) : diff === 2 ? Math.max(par, Math.min(lv.beats, par + 2)) : lv.beats;
  }

  // What is kept: per level { s: stars, b: fewest beats, k: fewest keys }, scenes read, endings seen, dailies
  function clean(raw) {
    const o = { lv: {}, read: {}, end: {}, d: {}, nights: 0, first: '' };
    if (!raw || typeof raw !== 'object') raw = {};
    const lv = raw && typeof raw.lv === 'object' ? raw.lv : {};
    Object.keys(lv).forEach(id => { const x = lv[id]; if (/^[\w-]{1,24}$/.test(id) && x && x.s > 0) o.lv[id] = { s: K.clamp(x.s | 0, 1, 3), b: Math.max(1, x.b | 0), k: Math.max(0, x.k | 0) }; });
    Object.keys(raw.read || {}).forEach(id => { if (/^[\w:-]{1,32}$/.test(id) && raw.read[id]) o.read[id] = 1; });
    ['a', 'b'].forEach(e => { if (raw.end && raw.end[e]) o.end[e] = 1; });
    Object.keys(raw.d || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.d[d] > 0) o.d[d] = raw.d[d] | 0; });
    o.nights = Math.max(0, raw.nights | 0);
    o.first = typeof raw.first === 'string' ? raw.first.replace(/[^URDLWX]/g, '').slice(0, 60) : '';
    return o;
  }
  function merge(a, b) {
    const o = { lv: Object.assign({}, a.lv), read: Object.assign({}, a.read, b.read), end: Object.assign({}, a.end, b.end), d: Object.assign({}, a.d), nights: Math.max(a.nights, b.nights), first: a.first || b.first };
    Object.keys(b.lv).forEach(id => { const x = o.lv[id], y = b.lv[id]; o.lv[id] = x ? { s: Math.max(x.s, y.s), b: Math.min(x.b, y.b), k: Math.min(x.k, y.k) } : y; });
    Object.keys(b.d).forEach(d => { o.d[d] = Math.min(o.d[d] || 1e9, b.d[d]); });
    return o;
  }

  const Game = { T, DX, DY, KD, DK, REFL, parse, init, step, run, check, keyOf, keysIn, solve, code, medal, capOf, clean, merge, crateAt, patrolAt, liftHere, isOpen };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('ghostkeys.css');
  const ID = 'ghostkeys', BASE = './txt/widgets/ghostkeys/';
  const SPEED = [200, 320, 500, 0];                    // ms a beat; 0: a beat for each key
  // phosphors: hi (the @), on, mid, lo (walls), faint (floor), bg (the glass), the edge of the glass
  const PHOS = [
    { hi: '#d4ffdc', on: '#62ff90', mid: '#38c96a', lo: '#21854a', faint: '#154a2a', bg: '#020b05', edge: '#0a1d10' },
    { hi: '#fff2d0', on: '#ffb94a', mid: '#d68f2d', lo: '#8f5d1c', faint: '#4a300e', bg: '#0b0601', edge: '#1d1305' },
    { hi: '#ffffff', on: '#e6eef7', mid: '#aab6c3', lo: '#68737f', faint: '#343b42', bg: '#06080a', edge: '#13171b' }];
  const MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
  let LV = null, ST = null, loading = false;

  function open() {
    if (LV && ST) return build();
    if (loading) return;
    loading = true;
    Promise.all([K.load(BASE + 'ghostkeys-levels.js'), K.load(BASE + 'ghostkeys-story.js')]).then(() => {
      loading = false; LV = window.__ghostkeysLevels; ST = window.__ghostkeysStory;
      if (LV && ST) build();
    }, () => { loading = false; K.toast('Ghost Keys could not load', 'error'); });
  }

  function build() {
    const main = LV.levels, night = LV.night || [], byId = {};
    main.forEach((d, i) => { byId[d.id] = d; d.n = i; });
    night.forEach((d, i) => { byId[d.id] = d; d.n = i; d.night = true; });
    const P = K.prefs(ID, { cur: main[0].id, save: null, speed: 0, phos: 0, fx: 1, big: 0, diff: 1, left: 0, amb: 1, swipe: 1 });
    const pad = (k, label, icon) => `<button type="button" class="gk-k" data-k="${k}" aria-label="${label}">${icon}</button>`;
    const arrow = d => `<svg class="gk-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="${{ U: 'M12 5 4 15h16z', D: 'M12 19 4 9h16z', L: 'M5 12 15 4v16z', R: 'M19 12 9 4v16z' }[d]}" fill="currentColor"/></svg>`;
    const F = K.panel({
      id: ID, title: '👻 Ghost Keys', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stage gk-stage"><canvas class="gk-c ck-hold" role="img" aria-label="Terminals"></canvas><canvas class="gk-gl ck-hold" aria-hidden="true"></canvas></div>
        <div class="gk-deck">
          <div class="gk-pad">${pad('U', 'Up', arrow('U'))}${pad('L', 'Left', arrow('L'))}${pad('W', 'Wait', '<span class="gk-dot"></span><small>Wait</small>')}${pad('R', 'Right', arrow('R'))}${pad('D', 'Down', arrow('D'))}</div>
          <div class="gk-side">
            <div class="gk-tr">
              <button type="button" class="gk-t" data-act="rew" aria-label="To the start">${K.icon('prev')}<small>Start</small></button>
              <button type="button" class="gk-t" data-act="back" aria-label="One beat back">${K.icon('undo')}<small>Back</small></button>
              <button type="button" class="gk-t" data-act="play" aria-label="Play">${K.icon('play')}<small>Play</small></button>
            </div>
            ${pad('X', 'Use', '<span class="gk-use">✱</span><small>Use</small>')}
          </div>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Logbook', icon: 'book', run: () => logbook() },
        { label: 'Record on the next terminal', icon: 'swap', off: lv && lv.live.length < 2, run: () => cycle() },
        { label: 'Swap the tapes', icon: 'shuffle', off: !lv || lv.live.length < 2, run: () => swapTapes() },
        { label: 'Erase this tape', icon: 'trash', off: !lv || !(tapes[sel] || '').length, run: () => erase() },
        { label: 'Start the level over', icon: 'restart', run: () => restart() }],
      help: `<p>Each terminal is a room with its own <b>@</b>. Bring every @ to its <b>$</b> to log out.</p>
        <p>Keys you press are <b>recorded</b> on the tape of the screen you picked; the other screens play their tapes beside you. Tap a screen to record on it.</p>
        <p>A plate (<b>a</b>) holds its gate (<b>A</b>) open while something stands on it, in any room. A gate that someone stands in stays open.</p>
        <p>Drag along the tape to wind it back. Recording from there replaces what came after.</p>
        <p>Keyboard: arrows or WASD, Space waits, E uses, Backspace goes back a beat, Tab picks the next screen, P plays.</p>`,
      layout: () => layout(), save: () => save(), pause: () => { stop(); sound.amb(false); }, resume: () => { sound.amb(true); paint(); },
      back: () => (mode !== 'idle' ? (stop(), true) : false),
      keys(k, e) {
        const m = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', ' ': 'W', '.': 'W', e: 'X', x: 'X', Enter: 'X' }[k];
        if (m) { press(m, e && e.repeat); return true; }
        if (k === 'Backspace' || k === 'z' || k === 'undo') { stepBack(); return true; }
        if (k === 'Home' || k === 'r') { rewind(); return true; }
        if (k === 'p') { playPause(); return true; }
        if (k === 'Tab') { cycle(); return true; }
        if (/^[1-3]$/.test(k)) { pick(+k - 1); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => paint());
    const cv = F.q('.gk-c'), glc = F.q('.gk-gl'), C = F.canvas(cv), src = document.createElement('canvas'), sg = src.getContext('2d');
    let crt = null;
    const sound = makeSound(F, P);
    F.off(() => sound.amb(false, true));

    // ---- the level at hand
    let def = null, lv = null, cap = 0, tapes = [], sel = 0, head = 0, states = [], mode = 'idle', clock = 0, queue = [], held = null, lastKey = 0;
    let glide = null, Lp = F.loop(frame, false), endShown = false, flick = 0, M = [], strip = null, dpr = 1;
    const S = () => states[Math.min(head, states.length - 1)];

    function load(id, keep) {
      stop();
      def = byId[id] || main[0]; lv = parse(withFirst(def)); cap = capOf(lv, def, P.diff);
      tapes = lv.rooms.map(() => ''); sel = lv.live[0] == null ? 0 : lv.live[0]; head = 0; states = [init(lv)]; endShown = false; glide = null;
      if (keep && keep.id === def.id && Array.isArray(keep.tapes) && keep.tapes.length === lv.rooms.length) {
        tapes = keep.tapes.map((t, r) => (lv.live.includes(r) && typeof t === 'string' ? t.replace(/[^URDLWX]/g, '').slice(0, cap) : ''));
        if (lv.live.includes(keep.sel)) sel = keep.sel;
        ensure(K.clamp(keep.head | 0, 0, cap)); head = Math.min(K.clamp(keep.head | 0, 0, cap), states.length - 1);
        if (S().won) endShown = true;
      }
      P.set('cur', def.id);
      layout(); save();
      coachFor();
    }
    // a room that replays your own first tape (the stored one stands in until you have one)
    function withFirst(d) {
      if (!d.rooms.some(r => r.from) || !D.state.first) return d;
      return Object.assign({}, d, { rooms: d.rooms.map(r => (r.from ? Object.assign({}, r, { tape: D.state.first }) : r)) });
    }
    function ensure(n) {
      for (let t = states.length - 1; t < n; t++) { const s = states[t]; if (s.fail || s.won) break; states.push(step(lv, s, lv.rooms.map((R, r) => keyOf(lv, tapes, r, t, cap)))); }
    }
    function save() { if (lv) P.set('save', { id: def.id, tapes: tapes.slice(), head, sel }); }

    // ---- keys
    function press(k, repeat) {
      if (!lv) return;
      sound.wake();
      if (S().won) { if (!endShown) finish(); return; }
      if (S().fail) { stop(); F.flash('NO CARRIER', 1100, 0.3); F.coach('Drag the tape back, or tap Back', 'fail'); return; }
      if (!lv.live.includes(sel)) return;
      const sp = SPEED[P.speed];
      if (!sp) {
        if (mode === 'play') stop();
        const now = Date.now(); if (repeat && now - lastKey < 120) return; lastKey = now;
        sound.clack(k); write(k); return;
      }
      if (repeat) { held = k; return; }
      sound.clack(k);
      if (mode !== 'rec') { stop(); mode = 'rec'; write(k); if (mode === 'rec') clock = F.every(tick, sp); hud(); }
      else if (queue.length < 2) queue.push(k);
    }
    function tick() {
      if (mode === 'rec') { if (head >= cap) { stop(); return; } write(queue.shift() || held || 'W'); }
      else if (mode === 'play') advance();
    }
    function write(k) {
      if (head >= cap) { stop(); F.flash('End of tape', 1000, 0.3); return; }
      const t = tapes[sel] || '', h = head;
      tapes[sel] = (t.length >= h ? t.slice(0, h) : t + 'W'.repeat(h - t.length)) + k;
      states.length = lv.rev ? 1 : Math.min(states.length, h + 1);
      if (lv.rev) ensure(h);
      go(h + 1);
      F.coach.done();
    }
    function advance() {
      const s = S();
      if (head >= cap || s.fail || s.won) { stop(); return; }
      go(head + 1);
    }
    function go(n) {
      const from = S();
      ensure(n); head = Math.min(n, states.length - 1);
      const to = S();
      if (to !== from) { beatFx(from, to); glide = { from, to, t0: performance.now(), ms: Math.min(170, (SPEED[P.speed] || 220) * 0.75) }; Lp.start(); }
      if (to.fail) { stop(); sound.carrier(); F.buzz(30); F.coach('Drag the tape back, or tap Back', 'fail'); }
      else if (head >= cap && mode !== 'idle' && !to.won) { stop(); F.flash('End of tape', 1000, 0.3); }
      if (to.won && !endShown) { stop(); F.later(finish, 380); }
      hud(); paint(); saveSoon();
    }
    let saveT = 0; const saveSoon = () => { F.stop(saveT); saveT = F.later(save, 600); };
    function stop() {
      if (clock) { F.stop(clock); clock = 0; }
      const was = mode; mode = 'idle'; queue = []; held = null;
      if (was !== 'idle') { hud(); sound.tape(false); }
    }
    function stepBack() { if (!lv) return; stop(); if (head > 0) { sound.click(); seek(head - 1); } }
    function rewind() { if (!lv) return; stop(); if (head > 0) { sound.click(); seek(0); } }
    function seek(n) { head = K.clamp(n, 0, states.length - 1); ensure(head); head = Math.min(head, states.length - 1); endShown = S().won; glide = null; hud(); paint(); saveSoon(); }
    function playPause() {
      if (!lv) return;
      if (mode !== 'idle') { stop(); return; }
      if (S().won || S().fail || head >= cap) seek(0);
      mode = 'play'; sound.wake(); sound.tape(true); clock = F.every(tick, SPEED[P.speed] || 240); hud(); advance();
    }
    function pick(r) {
      if (!lv || r < 0 || r >= lv.rooms.length) return;
      const R = lv.rooms[r];
      if (!lv.live.includes(r)) { F.flash(R.echo ? 'TTY' + (r + 1) + ' echoes TTY' + (R.echo.of + 1) : 'Tape ' + (R.label || '') + ' is locked', 1300, 0.3); return; }
      if (r === sel) return;
      stop(); sel = r; sound.click(); hud(); layout(); saveSoon();
      if (def.id === main[1].id) F.coach.done();
    }
    function cycle() { if (lv && lv.live.length > 1) pick(lv.live[(lv.live.indexOf(sel) + 1) % lv.live.length]); }
    function swapTapes() {
      if (!lv || lv.live.length < 2) return;
      stop(); const a = sel, b = lv.live[(lv.live.indexOf(sel) + 1) % lv.live.length], was = tapes.slice();
      const t = tapes[a]; tapes[a] = tapes[b]; tapes[b] = t; states.length = 1; ensure(head); head = Math.min(head, states.length - 1); endShown = S().won;
      hud(); paint(); save();
      F.snack('Tapes swapped', 'Undo', () => { tapes = was; states.length = 1; ensure(head); head = Math.min(head, states.length - 1); hud(); paint(); save(); });
    }
    function erase() {
      if (!lv) return;
      stop(); const was = tapes.slice(), h = head;
      tapes[sel] = ''; states.length = 1; head = 0; endShown = false; hud(); paint(); save();
      F.snack('Tape ' + (sel + 1) + ' erased', 'Undo', () => { tapes = was; states.length = 1; ensure(h); head = Math.min(h, states.length - 1); hud(); paint(); save(); });
    }
    function restart() {
      if (!lv) return;
      const was = tapes.slice(), h = head;
      stop(); tapes = lv.rooms.map(() => ''); states.length = 1; head = 0; endShown = false; hud(); paint(); save();
      F.snack('Started over', 'Undo', () => { tapes = was; states.length = 1; ensure(h); head = Math.min(h, states.length - 1); hud(); paint(); save(); });
    }

    // what a beat sounds like
    function beatFx(a, b) {
      let doors = 0, out = 0;
      a.op.forEach((o, r) => { if (o !== b.op[r]) doors++; });
      a.av.forEach((x, r) => { if (x.out < 0 && b.av[r].out >= 0) out++; });
      if (doors) sound.relay();
      if (out && !b.won) sound.logout();
      if (b.tg !== a.tg || b.la !== a.la) sound.click();
    }

    // ---- the end of a level
    function finish() {
      const s = S(); if (!s.won || endShown) return;
      endShown = true; stop();
      const beats = s.t, keys = keysIn(lv, tapes, s.t), par = def.par || [beats, keys], st = medal(beats, keys, par), was = D.state.lv[def.id];
      const nb = !was || beats < was.b, nk = !was || keys < was.k;
      D.state.lv[def.id] = was ? { s: Math.max(was.s, st), b: Math.min(was.b, beats), k: Math.min(was.k, keys) } : { s: st, b: beats, k: keys };
      if (def.id === main[0].id && lv.live.length) D.state.first = tapes[lv.live[0]].slice(0, 60);
      let ending = null;
      if (def.ending != null) { ending = s.av[def.ending].out >= 0 ? 'b' : 'a'; D.state.end[ending] = 1; }
      if (def.night) { D.state.nights = Math.max(D.state.nights, def.n + 1); if (def.daily) { const day = def.daily; D.state.d[day] = Math.min(D.state.d[day] || 1e9, beats); K.daily(ID, beats + ' beats', { day }); } }
      D.save();
      sound.win();
      const next = nextOf(def), rows = [['Beats', beats + ' · par ' + par[0], nb && !!was], ['Keys', keys + ' · par ' + par[1], nk && !!was]];
      const after = () => { const post = sceneFor(def.id, 'post', ending); if (post) scene(post, () => (next ? begin(next.id) : null)); else if (next) begin(next.id); };
      F.result({ title: def.night ? (def.daily ? 'Daily shift done' : 'Shift ' + (def.n + 1) + ' done') : 'Logged out', stars: st, rows, party: st === 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { restartQuiet(); return true; } }, { label: next || sceneFor(def.id, 'post', ending) ? 'Next' : 'Done', go: true, icon: 'next', run: () => { F.later(after, 60); return true; } }] });
    }
    function restartQuiet() { tapes = lv.rooms.map(() => ''); states.length = 1; head = 0; endShown = false; hud(); paint(); save(); }
    function nextOf(d) {
      if (d.night) return d.daily ? null : night[d.n + 1] || null;
      return main[d.n + 1] || null;
    }
    // begin a level: its story first
    function begin(id) {
      const d = byId[id]; if (!d) return;
      load(id);
      const pre = sceneFor(id, 'pre');
      if (pre && !D.state.read[pre.id]) scene(pre);
    }
    const reachable = d => d.n <= firstOpen() + 1;
    function firstOpen() { const i = main.findIndex(d => !D.state.lv[d.id]); return i < 0 ? main.length - 1 : i; }

    // ---- the story: scenes of cards, each a log, a mail, a note, a chat …
    function sceneFor(id, when, ending) {
      const x = ST.levels[id]; if (!x) return null;
      const sc = when === 'post' && ending && x['post' + ending] ? x['post' + ending] : x[when];
      return sc ? { id: id + ':' + (when === 'post' && ending && x['post' + ending] ? 'post' + ending : when), cards: sc } : null;
    }
    function scene(sc, then) {
      stop();
      let i = 0;
      const sh = F.sheet({ title: ST.title || 'Night log', cls: 'gk-story', html: '<div class="gk-cardbox"></div>', buttons: [{ label: 'Skip', run: () => true }, { label: 'Next', go: true, icon: 'next', run: () => { if (i < sc.cards.length - 1) { i++; show(); return false; } return true; } }],
        closed: () => { D.state.read[sc.id] = 1; D.save(); home(); if (then) F.later(then, 30); } });
      function show() {
        sh.q('.gk-cardbox').innerHTML = card(sc.cards[i], i, sc.cards.length);
        const go = sh.q('.ck-sheet-foot .go span'); if (go) go.textContent = i < sc.cards.length - 1 ? 'Next' : 'Close';
        sound.click();
      }
      show();
    }
    function card(c, i, n) {
      const e = K.esc, lines = t => e(t).replace(/\n/g, '<br>');
      const ph = 'gk-ph' + P.phos;
      let h = c.title ? `<div class="gk-ct">${e(c.title)}</div>` : '';
      if (c.k === 'note') h += `<div class="gk-note"><p>${lines(c.text)}</p>${c.by ? '<i>— ' + e(c.by) + '</i>' : ''}</div>`;
      else if (c.k === 'memo') h += `<div class="gk-memo"><div class="gk-mh">${e(c.head || 'MEMORANDUM')}</div><p>${lines(c.text)}</p></div>`;
      else {
        let body = '';
        if (c.k === 'mail') body = `<div class="gk-dim">From: ${e(c.from)}<br>Subj: ${e(c.subj || '')}</div><p>${lines(c.text)}</p>`;
        else if (c.k === 'log') body = c.lines.map(l => `<div class="gk-log">${e(l)}</div>`).join('');
        else if (c.k === 'chat') body = `<div class="gk-dim">${e(c.head || 'talk: connected')}</div>` + c.lines.map(l => `<div class="gk-chat ${l[0] === '>' ? 'me' : 'them'}"><b>${l[0] === '>' ? 'you' : e(c.who || 'tty3')}</b> ${e(l.slice(1).trim())}</div>`).join('');
        else if (c.k === 'src') body = `<div class="gk-dim">${e(c.file || 'linktest.c')}</div><pre>${e(c.text)}</pre>`;
        else if (c.k === 'phone') body = c.lines.map(l => { const m = /^(\w[\w. ]*):\s*(.*)$/.exec(l); return m ? `<div class="gk-say"><b>${e(m[1])}</b> ${e(m[2])}</div>` : `<div class="gk-dim">${e(l)}</div>`; }).join('');
        else body = `<p>${lines(c.text)}</p>`;
        h += `<div class="gk-crt ${ph}">${body}</div>`;
      }
      return h + (n > 1 ? `<div class="gk-pg">${i + 1} / ${n}</div>` : '');
    }
    function logbook() {
      const rows = [];
      main.concat([]).forEach(d => {
        ['pre', 'post', 'posta', 'postb'].forEach(w => { const x = ST.levels[d.id]; if (x && x[w] && D.state.read[d.id + ':' + w]) rows.push({ id: d.id + ':' + w, d, w, cards: x[w] }); });
      });
      const chs = LV.chapters;
      const html = rows.length ? '<div class="ck-list">' + rows.map((r, i) => { const ch = chs.find(c => c.ids.includes(r.d.id)); const c0 = r.cards[0]; return `<button type="button" class="ck-row" data-i="${i}"><span class="main">${K.esc(r.d.id + ' · ' + (c0.title || r.d.name))}</span><span class="sub">${K.esc(ch ? ch.time || '' : '')}</span></button>`; }).join('') + '</div>' : '<div class="ck-empty">Nothing logged yet.</div>';
      const sh = F.sheet({ title: 'Logbook', html, full: true, closed: home });
      sh.body.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const r = rows[+b.dataset.i]; sh.close(); scene({ id: r.id, cards: r.cards }); });
    }

    // ---- levels
    function levels() {
      stop();
      const open1 = firstOpen();
      let html = '';
      LV.chapters.forEach((c, ci) => {
        const ds = c.ids.map(id => byId[id]), done = ds.filter(d => D.state.lv[d.id]).length;
        html += `<div class="gk-chap"><div class="gk-ch"><b>${ci + 1}. ${K.esc(c.name)}</b><span>${done} / ${ds.length}</span></div><div class="ck-cells">` + ds.map(d => {
          const st = D.state.lv[d.id], locked = d.n > open1 + 1;
          return `<button type="button" class="ck-cell${st ? ' done' : ''}" data-id="${d.id}"${d.id === def.id ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc(d.id + ' ' + d.name)}"><span class="gk-cn">${d.id.split('-')[1]}</span>${st ? K.stars(st.s) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div></div>';
      });
      const nightOpen = D.state.lv[LV.chapters[0].ids[LV.chapters[0].ids.length - 1]];
      if (night.length) {
        const at = Math.min(D.state.nights, night.length - 1), today = K.dayKey();
        html += `<div class="gk-chap"><div class="gk-ch"><b>Night shifts</b><span>${D.state.nights} / ${night.length}</span></div>` +
          (nightOpen ? `<div class="ck-btns"><button type="button" class="ck-b" data-night="${at}">${K.icon('next')}<span>Shift ${at + 1}</span></button><button type="button" class="ck-b" data-daily="1">${K.icon('calendar')}<span>${D.state.d[today] ? 'Daily: ' + D.state.d[today] + ' beats' : 'Daily'}</span></button></div>` : '<div class="ck-p">After the first chapter.</div>') + '</div>';
      }
      const sh = F.sheet({ title: 'Levels', html, full: true, closed: home });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('[data-id]'), n = e.target.closest('[data-night]'), dy = e.target.closest('[data-daily]');
        if (b) { sh.close(); begin(b.dataset.id); }
        else if (n) { sh.close(); begin(night[+n.dataset.night].id); }
        else if (dy) { sh.close(); daily(); }
      });
      const here = sh.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function daily() {
      const day = K.dayKey(), base = night[K.dayNo(day) % night.length];
      const d = Object.assign({}, base, { id: 'daily', name: 'Daily · ' + new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), daily: day, night: true });
      byId.daily = d; load('daily');
    }

    // ---- settings
    // after a sheet, the keyboard goes back to the game (not to the title-bar button, where Space would open it again)
    function home() { F.later(() => { const a = F.root.ownerDocument.activeElement; if (!a || a === F.root.ownerDocument.body || (a.closest && a.closest('.ck-head'))) F.root.focus({ preventScroll: true }); }, 40); }
    function settings() {
      stop();
      const node = K.el('div', { class: 'gk-set' });
      const row = (label, ctl) => { node.append(label ? K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), ctl]) : ctl); };
      row('', K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); sound.wake(); sound.amb(true); } }));
      row('', K.toggle({ label: 'Hum and tape hiss', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); sound.amb(true); } }));
      row('Beat', K.seg({ options: [[0, 'Fast'], [1, 'Steady'], [2, 'Slow'], [3, 'Turns']], value: P.speed, onChange: v => { P.set('speed', +v); } }));
      row('Tape length', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (lv) { const keep = { id: def.id, tapes, head, sel }; load(def.id, keep); } } }));
      row('Phosphor', K.seg({ options: [[0, 'Green'], [1, 'Amber'], [2, 'White']], value: P.phos, onChange: v => { P.set('phos', +v); paint(); } }));
      row('', K.toggle({ label: 'Glow, curve and scan lines', value: !!P.fx, onChange: v => { P.set('fx', v ? 1 : 0); paint(); } }));
      row('', K.toggle({ label: 'Larger characters', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); paint(); } }));
      row('', K.toggle({ label: 'Pad on the right', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); F.root.classList.toggle('gk-lefty', !!v); } }));
      row('', K.toggle({ label: 'Swipe on the screens to move', value: !!P.swipe, onChange: v => { P.set('swipe', v ? 1 : 0); } }));
      const sh = F.sheet({ title: 'Settings', node, buttons: [{ label: 'Start over', no: true, icon: 'trash', run: () => { F.confirm({ title: 'Start over?', text: 'All levels, stars and the logbook go back to nothing.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); P.set('save', null); begin(main[0].id); }); return true; } }, { label: 'Done', go: true }] , closed: home });
      return sh;
    }

    // ---- the first lines of help, one at a time
    function coachFor() {
      const c = def.coach; if (!c) return;
      if (typeof c === 'string') F.coach(c, def.id); else if (c[0]) F.coach(c[0], def.id);
    }

    // ---- what is under the hand
    function hud() {
      if (!lv) return;
      const pl = F.q('[data-act="play"]');
      pl.innerHTML = (mode !== 'idle' ? K.icon('pause') + '<small>' + (mode === 'rec' ? 'Stop' : 'Pause') + '</small>' : K.icon('play') + '<small>Play</small>');
      pl.setAttribute('aria-label', mode !== 'idle' ? 'Stop' : 'Play');
      F.q('[data-act="back"]').disabled = head <= 0; F.q('[data-act="rew"]').disabled = head <= 0;
      const can = lv.live.includes(sel);
      F.qa('.gk-k').forEach(b => { b.disabled = !can; });
      if (mode === 'idle') sound.tape(false);
      const s = S();
      cv.setAttribute('aria-label', 'Beat ' + head + ' of ' + cap + '. ' + lv.rooms.map((R, r) => 'TTY' + (r + 1) + (r === sel ? ' recording' : '') + ': ' + (s.av[r].out >= 0 ? 'logged out' : 'at ' + (s.av[r].p % R.w) + ',' + (s.av[r].p / R.w | 0))).join('. ') + (s.fail ? '. No carrier.' : ''));
    }

    // ---- layout: the screens as large as they go, the tape below them
    function layout() {
      F.root.classList.toggle('gk-lefty', !!P.left);
      if (!lv) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      while (w * h * dpr * dpr > 3.8e6 && dpr > 1) dpr -= 0.25;
      C.size(w, h);
      const n = lv.rooms.length, rows = n, sh = 22 + rows * 19, ah = h - sh - 8;
      const fit = (bw, bh, R) => { const b = K.clamp(Math.round(Math.min(bw, bh) * 0.035), 5, 14); return Math.max(6, Math.floor(Math.min((bw - 2 * b - 14) / R.w, (bh - 2 * b - 14 - 18) / R.h, 46))); };
      const plans = n === 1 ? [[1, 1]] : n === 2 ? [[2, 1], [1, 2]] : [[3, 1], [1, 3], [2, 2]];
      let best = null;
      plans.forEach(([cols, rws]) => {
        const bw = (w - (cols - 1) * 10) / cols, bh = (ah - (rws - 1) * 10) / rws, s = Math.min(...lv.rooms.map(R => fit(bw, bh, R)));
        if (!best || s > best.s) best = { cols, rws, bw, bh, s };
      });
      let s = best.s;
      // small screens: the terminal you type on large, the others as small screens in a row beneath it
      if (n > 1 && s < 15) {
        const hb = Math.round((ah - 10) * (n === 2 ? 0.6 : 0.64)), tw = (w - (n - 2) * 10) / (n - 1), th = ah - hb - 10;
        const sb = fit(w, hb, lv.rooms[sel]), st2 = Math.min(...lv.rooms.filter((R, r) => r !== sel).map(R => fit(tw, th, R)));
        if (sb >= s + 3) return thumbs(w, h, ah, sh, hb, tw, th, sb, st2);
      }
      if (best.rws > 1 && best.cols === 1 && s < 17 && n > 1) {
        const share = n === 2 ? 0.6 : 0.46, hs = lv.rooms.map((R, r) => (r === sel ? share : (1 - share) / (n - 1)) * (ah - (n - 1) * 10));
        const ss = lv.rooms.map((R, r) => fit(best.bw, hs[r], R));
        return focus(w, h, ah, sh, hs, ss);
      }
      // each screen as wide as its room needs, at least 4:3 where there is room
      const big = Math.max(...lv.rooms.map(R => R.w)), tall = Math.max(...lv.rooms.map(R => R.h));
      const bez = K.clamp(Math.round(Math.min(best.bw, best.bh) * 0.035), 5, 14);
      let mw = Math.min(best.bw, big * s + 2 * bez + 22), mh = Math.min(best.bh, tall * s + 2 * bez + 18 + 18);
      mw = Math.min(best.bw, Math.max(mw, mh * 1.2)); mh = Math.min(best.bh, Math.max(mh, mw / 1.6));
      const totW = best.cols * mw + (best.cols - 1) * 10, totH = best.rws * mh + (best.rws - 1) * 10, x0 = (w - totW) / 2, y0 = Math.max(0, (ah - totH) / 2);
      M = lv.rooms.map((R, r) => {
        const row = Math.floor(r / best.cols), inRow = Math.min(best.cols, n - row * best.cols), col = r % best.cols;
        const x = x0 + (totW - (inRow * mw + (inRow - 1) * 10)) / 2 + col * (mw + 10), y = y0 + row * (mh + 10);
        const sx = x + bez, sy = y + bez, sw = mw - 2 * bez, shh = mh - 2 * bez;
        return { x, y, w: mw, h: mh, bez, sx, sy, sw, sh: shh, s, gx: sx + (sw - R.w * s) / 2, gy: sy + 18 + (shh - 18 - R.h * s) / 2 };
      });
      strip = { x: 6, y: h - sh, w: w - 12, h: sh, rows };
      paint();
    }

    function thumbs(w, h, ah, sh, hb, tw, th, sb, st2) {
      let k = 0;
      M = lv.rooms.map((R, r) => {
        const big = r === sel, s = big ? sb : st2, bw = big ? w : tw, bh = big ? hb : th;
        const bez = K.clamp(Math.round(Math.min(bw, bh) * 0.035), 5, 14);
        const mw = Math.min(bw, Math.max(R.w * s + 2 * bez + 22, (R.h * s + 2 * bez + 36) * 1.2)), mh = bh;
        const x = big ? (w - mw) / 2 : k * (tw + 10) + (tw - mw) / 2, y = big ? 0 : hb + 10;
        if (!big) k++;
        const m = { x, y, w: mw, h: mh, bez, sx: x + bez, sy: y + bez, sw: mw - 2 * bez, sh: mh - 2 * bez, s };
        m.gx = m.sx + (m.sw - R.w * s) / 2; m.gy = m.sy + 18 + (m.sh - 18 - R.h * s) / 2;
        return m;
      });
      strip = { x: 6, y: h - sh, w: w - 12, h: sh, rows: lv.rooms.length };
      paint();
    }
    // stacked screens of different heights: the one recorded on is larger
    function focus(w, h, ah, sh, hs, ss) {
      let y = 0;
      M = lv.rooms.map((R, r) => {
        const s = ss[r], bez = K.clamp(Math.round(Math.min(w, hs[r]) * 0.035), 5, 14), mh = hs[r], mw = Math.min(w, Math.max(R.w * s + 2 * bez + 22, mh * 1.25));
        const x = (w - mw) / 2, m = { x, y, w: mw, h: mh, bez, sx: x + bez, sy: y + bez, sw: mw - 2 * bez, sh: mh - 2 * bez, s };
        m.gx = m.sx + (m.sw - R.w * s) / 2; m.gy = m.sy + 18 + (m.sh - 18 - R.h * s) / 2; y += mh + 10;
        return m;
      });
      strip = { x: 6, y: h - sh, w: w - 12, h: sh, rows: lv.rooms.length };
      paint();
    }

    // ---- moving pictures
    function frame(dt) {
      let busy = false;
      if (glide) { if (performance.now() - glide.t0 >= glide.ms) glide = null; else busy = true; }
      if (mode !== 'idle') busy = true;
      flick += dt;
      paint();
      if (!busy) Lp.stop();
    }
    F.onTheme(() => paint());

    function paint() {
      if (!lv || !M.length) return;
      const w = C.w, h = C.h, col = K.colors(), ph = PHOS[P.phos] || PHOS[0], fx = !!P.fx;
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (src.width !== W || src.height !== H) { src.width = W; src.height = H; }
      const g = sg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const s = S(), k = glide && !K.still() ? ease(Math.min(1, (performance.now() - glide.t0) / glide.ms)) : 1, from = glide ? glide.from : s;
      lv.rooms.forEach((R, r) => monitor(g, col, ph, M[r], R, r, s, from, k));
      tapeStrip(g, col, s);
      // to the screen: through the glass, or plain
      let gl = false;
      if (fx) { if (crt === null) crt = makeCRT(glc) || false; gl = !!crt; }
      glc.style.display = gl ? '' : 'none'; cv.style.visibility = gl ? 'hidden' : '';
      if (gl) {
        if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; glc.style.width = w + 'px'; glc.style.height = h + 'px'; }
        if (!crt.draw(src, M.map(m => [m.sx * dpr, m.sy * dpr, m.sw * dpr, m.sh * dpr]), { t: flick, pitch: Math.max(2, M[0].s * dpr / 6), glow: dpr * 1.6, bg: ph.edge })) { crt = false; paint(); return; }
      } else {
        const c = C.clear(); c.drawImage(src, 0, 0, w, h);
        if (fx) M.forEach(m => { c.save(); K.rr(c, m.sx, m.sy, m.sw, m.sh, Math.min(14, m.sw * 0.06)); c.clip(); c.fillStyle = 'rgba(0,0,0,.22)'; for (let y = m.sy; y < m.sy + m.sh; y += 3) c.fillRect(m.sx, y, m.sw, 1); const v = c.createRadialGradient(m.sx + m.sw / 2, m.sy + m.sh / 2, Math.min(m.sw, m.sh) * 0.3, m.sx + m.sw / 2, m.sy + m.sh / 2, Math.max(m.sw, m.sh) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = v; c.fillRect(m.sx, m.sy, m.sw, m.sh); c.restore(); });
      }
    }
    const ease = x => 1 - Math.pow(1 - x, 3);

    // one terminal: the plastic, the glass, the room
    function monitor(g, col, ph, m, R, r, s, from, k) {
      const dark = col.dark, on = r === sel && lv.live.includes(r);
      // the case
      const gr = g.createLinearGradient(0, m.y, 0, m.y + m.h);
      gr.addColorStop(0, dark ? '#34373b' : '#e4ddcc'); gr.addColorStop(1, dark ? '#222427' : '#c9c0ac');
      K.rr(g, m.x, m.y, m.w, m.h, Math.min(16, m.bez * 1.6)); g.fillStyle = gr; g.fill();
      g.lineWidth = on ? 2.5 : 1; g.strokeStyle = on ? col.accent : (dark ? '#4a4e53' : '#a99f8a'); K.rr(g, m.x + (on ? 1.25 : 0.5), m.y + (on ? 1.25 : 0.5), m.w - (on ? 2.5 : 1), m.h - (on ? 2.5 : 1), Math.min(16, m.bez * 1.6)); g.stroke();
      // the lamp: red while it records, phosphor while a tape plays
      const lampOn = (on && mode === 'rec') || (mode !== 'idle' && !on);
      g.fillStyle = lampOn ? (on ? '#ff4b3a' : ph.on) : (dark ? '#151618' : '#8f8673');
      g.beginPath(); g.arc(m.x + m.w - m.bez * 0.5 - 6, m.y + m.h - m.bez / 2, Math.max(1.8, m.bez * 0.22), 0, 7); g.fill();
      // the glass
      K.rr(g, m.sx, m.sy, m.sw, m.sh, Math.min(14, m.sw * 0.06)); g.fillStyle = ph.bg; g.fill();
      g.save(); g.beginPath(); g.rect(m.sx, m.sy, m.sw, m.sh); g.clip();
      // the line at the top: who, what
      const fs = 12.5, a = s.av[r];
      g.font = '600 ' + fs + 'px ' + MONO; g.textBaseline = 'middle'; g.textAlign = 'left';
      const ty = m.sy + 13, inx = Math.max(12, m.sw * 0.045);
      g.fillStyle = ph.mid; g.fillText('TTY' + (r + 1), m.sx + inx, ty);
      let what = '';
      if (s.fail && s.fail.r === r) what = 'NO CARRIER';
      else if (a.out >= 0) what = 'LOGGED OUT';
      else if (R.echo) what = 'ECHO TTY' + (R.echo.of + 1) + (R.echo.mode === 'rev' ? ' ◂◂' : R.echo.mode === 'mirror' ? ' ⇄' : R.echo.mode === 'flip' ? ' ⇅' : '');
      else if (R.tape) what = 'TAPE ' + (R.label || '');
      else if (on) what = mode === 'rec' ? '● REC' : 'REC';
      else what = (tapes[r] || '').length ? 'TAPE' : '';
      const glitch = def.glitch && (def.glitch.r == null || def.glitch.r === r) ? def.glitch : null;
      if (glitch && glitch.k === 'label' && head >= (glitch.at || 0)) what = glitch.text;
      // too narrow for both: the shorter word, or none
      const room0 = m.sw - 2 * inx - g.measureText('TTY0 ').width;
      if (g.measureText(what + '▮').width > room0) what = what === '● REC' ? 'REC' : /^TAPE /.test(what) ? 'TAPE' : /^ECHO/.test(what) ? 'ECHO' : what === 'LOGGED OUT' ? 'OUT' : what === 'NO CARRIER' ? 'LOST' : what;
      if (g.measureText(what).width > room0) what = '';
      g.textAlign = 'right';
      g.fillStyle = s.fail && s.fail.r === r ? ph.hi : on ? ph.on : ph.mid;
      g.fillText(what + (on && mode === 'rec' && Math.floor(flick * 2.5) % 2 ? '▮' : ''), m.sx + m.sw - inx, ty);
      g.textAlign = 'left';
      if (glitch && glitch.k === 'date') { g.fillStyle = ph.lo; g.textAlign = 'center'; g.fillText(glitch.text, m.sx + m.sw / 2, ty); g.textAlign = 'left'; }
      room(g, ph, m, R, r, s, from, k, glitch);
      g.restore();
    }

    // the room in characters
    function room(g, ph, m, R, r, s, from, k, glitch) {
      const c = m.s, big = P.big ? 1.12 : 1, ox = m.gx, oy = m.gy, fnt = (wt, f) => wt + ' ' + Math.round(c * f * big) + 'px ' + MONO;
      const X = i => ox + (i % R.w) * c, Y = i => oy + (i / R.w | 0) * c, cx = i => X(i) + c / 2, cy = i => Y(i) + c / 2;
      const txt = (t, i, color, f, wt) => { g.font = fnt(wt || '700', f || 0.78); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cx(i), cy(i) + c * 0.04); };
      const wallish = i => i >= 0 && R.kind[i] === T.WALL;
      const at = (x, y) => (x < 0 || y < 0 || x >= R.w || y >= R.h ? -1 : y * R.w + x);
      const edge = i => { const x = i % R.w, y = i / R.w | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = at(x + dx, y + dy); if (j >= 0 && R.kind[j] !== T.WALL) return true; } return false; };
      // walls: double lines, only where they face the room
      const segs = [], pillars = [];
      for (let i = 0; i < R.n; i++) {
        if (!wallish(i) || !edge(i)) continue;
        let any = false;
        [[1, 0], [0, 1]].forEach(([dx, dy]) => { const j = at(i % R.w + dx, (i / R.w | 0) + dy); if (j >= 0 && wallish(j) && edge(j)) { segs.push([cx(i), cy(i), cx(j), cy(j)]); any = true; } });
        [[-1, 0], [0, -1]].forEach(([dx, dy]) => { const j = at(i % R.w + dx, (i / R.w | 0) + dy); if (j >= 0 && wallish(j) && edge(j)) any = true; });
        if (!any) pillars.push(i);
      }
      const ww = Math.max(4, c * 0.34), lw = Math.max(1.1, c * 0.075);
      g.lineCap = 'square'; g.lineJoin = 'miter';
      g.beginPath(); segs.forEach(q => { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); });
      g.strokeStyle = ph.lo; g.lineWidth = ww; g.stroke();
      g.strokeStyle = ph.bg; g.lineWidth = ww - 2 * lw; g.stroke();
      pillars.forEach(i => { const a = c * 0.2; g.strokeStyle = ph.lo; g.lineWidth = lw; g.strokeRect(cx(i) - a, cy(i) - a, 2 * a, 2 * a); g.strokeRect(cx(i) - a + lw * 2, cy(i) - a + lw * 2, 2 * a - lw * 4, 2 * a - lw * 4); });
      // the floor and what is fixed in it
      const pwr = s.pw, faint = ph.faint;
      for (let i = 0; i < R.n; i++) {
        const t = R.kind[i];
        if (t === T.WALL) continue;
        const x = X(i), y = Y(i);
        if (t === T.FLOOR || t === T.EXIT && false) { g.fillStyle = faint; const d = Math.max(1.5, c * 0.09); g.fillRect(cx(i) - d / 2, cy(i) - d / 2, d, d); }
        else if (t === T.EXIT) txt('$', i, ph.on, 0.82);
        else if (t === T.PLATE) {
          const down = !!(pwr & R.ch[i]) && occupied(s, r, i);
          g.fillStyle = down ? ph.on : ph.lo; g.fillRect(x + c * 0.16, y + c * 0.74, c * 0.68, Math.max(2, c * (down ? 0.12 : 0.08)));
          txt(chName(R.ch[i]), i, down ? ph.hi : ph.mid, 0.62, '700');
        } else if (t === T.GATE || t === T.CLOCK) {
          const open = isOpen(lv, s, r, i), d = R.doors[R.door[i]];
          const label = d.clock ? String(clockLeft(d, s.t)) : chName(d.need).toUpperCase();
          if (!open) { g.fillStyle = ph.mid; g.fillRect(x + 1, y + 1, c - 2, c - 2); txt(label, i, ph.bg, 0.66); if (d.inv) { g.fillStyle = ph.bg; g.fillRect(x + c * 0.2, y + c * 0.12, c * 0.6, Math.max(1, c * 0.06)); } }
          else { bracket(g, x, y, c, ph.lo); txt(label, i, ph.lo, 0.5); }
        } else if (t === T.ONE) chev(g, cx(i), cy(i), c * 0.22, R.arg[i], ph.mid, 1);
        else if (t === T.ICE) { g.strokeStyle = faint; g.lineWidth = Math.max(1, c * 0.06); g.beginPath(); for (let q = -1; q <= 1; q++) { g.moveTo(x + c * (0.25 + q * 0.28), y + c * 0.78); g.lineTo(x + c * (0.5 + q * 0.28), y + c * 0.22); } g.stroke(); }
        else if (t === T.BELT) { const ph2 = (s.t % 2) * 0.22; chev(g, cx(i) - DX[R.arg[i]] * c * (0.16 - ph2), cy(i) - DY[R.arg[i]] * c * (0.16 - ph2), c * 0.16, R.arg[i], ph.mid, 1); chev(g, cx(i) + DX[R.arg[i]] * c * (0.12 + ph2 * 0.5), cy(i) + DY[R.arg[i]] * c * (0.12 + ph2 * 0.5), c * 0.16, R.arg[i], ph.lo, 1); }
        else if (t === T.PIT) { g.fillStyle = '#000'; g.fillRect(x, y, c, c); g.fillStyle = faint; for (let q = 0; q < 3; q++) g.fillRect(x + c * 0.2 + q * c * 0.3, y + c * 0.45, Math.max(1, c * 0.06), c * 0.1); }
        else if (t === T.LEVER) { const hot = !!(s.lv & R.ch[i]); g.strokeStyle = hot ? ph.hi : ph.mid; g.lineWidth = Math.max(1.5, c * 0.09); g.beginPath(); g.moveTo(x + c * 0.5, y + c * 0.8); g.lineTo(x + c * (hot ? 0.78 : 0.22), y + c * 0.3); g.stroke(); g.fillRect(x + c * 0.3, y + c * 0.78, c * 0.4, Math.max(2, c * 0.08)); g.font = fnt('700', 0.42); g.fillStyle = hot ? ph.hi : ph.lo; g.textAlign = 'center'; g.fillText(chName(R.ch[i]), x + c * (hot ? 0.28 : 0.74), y + c * 0.34); }
        else if (t === T.TOGGLE) { const onn = !!(s.tg & R.ch[i]); g.strokeStyle = ph.mid; g.lineWidth = Math.max(1, c * 0.06); g.strokeRect(x + c * 0.2, y + c * 0.6, c * 0.6, c * 0.24); g.fillStyle = onn ? ph.on : ph.lo; g.fillRect(x + c * (onn ? 0.5 : 0.2), y + c * 0.6, c * 0.3, c * 0.24); g.font = fnt('700', 0.44); g.fillStyle = onn ? ph.hi : ph.mid; g.textAlign = 'center'; g.fillText(chName(R.ch[i]), cx(i), y + c * 0.34); }
        else if (t === T.LASER) { g.fillStyle = ph.mid; g.beginPath(); const d = R.arg[i], a = c * 0.3; g.arc(cx(i), cy(i), a, 0, 7); g.fill(); g.fillStyle = ph.bg; g.beginPath(); g.arc(cx(i) + DX[d] * a * 0.4, cy(i) + DY[d] * a * 0.4, a * 0.42, 0, 7); g.fill(); }
        else if (t === T.MIRROR) { let mm = R.arg[i]; if (R.ch[i] && (pwr & R.ch[i])) mm = 1 - mm; g.strokeStyle = ph.on; g.lineWidth = Math.max(2, c * 0.12); g.beginPath(); if (mm === 0) { g.moveTo(x + c * 0.18, y + c * 0.82); g.lineTo(x + c * 0.82, y + c * 0.18); } else { g.moveTo(x + c * 0.18, y + c * 0.18); g.lineTo(x + c * 0.82, y + c * 0.82); } g.stroke(); if (R.ch[i]) { g.font = fnt('700', 0.4); g.fillStyle = ph.lo; g.textAlign = 'center'; g.fillText(chName(R.ch[i]), x + c * (mm ? 0.78 : 0.24), y + c * (mm ? 0.22 : 0.22)); } }
        else if (t === T.RECV) { const hot = !!(pwr & R.ch[i]) && s.beam[r].some(b => (b >> 4) === i); g.strokeStyle = hot ? ph.hi : ph.mid; g.lineWidth = Math.max(1.5, c * 0.08); g.beginPath(); g.arc(cx(i), cy(i), c * 0.32, 0, 7); g.stroke(); g.fillStyle = hot ? ph.hi : ph.lo; g.beginPath(); g.arc(cx(i), cy(i), c * 0.12, 0, 7); g.fill(); txt(chName(R.ch[i]), i, ph.bg, 0.01); }
        else if (t === T.SLOT) { g.strokeStyle = ph.mid; g.lineWidth = Math.max(1.2, c * 0.07); g.strokeRect(x + c * 0.14, y + c * 0.4, c * 0.72, c * 0.22); g.fillStyle = ph.lo; g.fillRect(x + c * 0.22, y + c * 0.48, c * 0.56, Math.max(1, c * 0.06)); }
        else if (t === T.LOCK) { if (!s.ul[r].includes(i)) { g.fillStyle = ph.mid; g.fillRect(x + 1, y + 1, c - 2, c - 2); g.fillStyle = ph.bg; g.beginPath(); g.arc(cx(i), cy(i) - c * 0.08, c * 0.11, 0, 7); g.fill(); g.fillRect(cx(i) - c * 0.05, cy(i) - c * 0.05, c * 0.1, c * 0.24); } else bracket(g, x, y, c, ph.faint); }
        else if (t === T.CONSOLE) { const hot = !!(s.la & R.ch[i]); g.strokeStyle = hot ? ph.on : ph.mid; g.lineWidth = Math.max(1.2, c * 0.07); g.strokeRect(x + c * 0.16, y + c * 0.28, c * 0.68, c * 0.44); g.fillStyle = hot ? ph.on : ph.lo; for (let q = 0; q < 3; q++) g.fillRect(x + c * (0.24 + q * 0.2), y + c * 0.44, c * 0.12, c * 0.12); }
      }
      // glitch: letters in the floor
      if (glitch && glitch.k === 'floor' && head >= (glitch.at || 0)) { let q = 0; for (let i = 0; i < R.n && q < glitch.text.length; i++) if (R.kind[i] === T.FLOOR && (i / R.w | 0) === glitch.row) txt(glitch.text[q++], i, ph.lo, 0.6, '600'); }
      // beams
      if (s.beam[r].length) {
        g.strokeStyle = ph.hi; g.lineWidth = Math.max(1.5, c * 0.09); g.lineCap = 'round'; g.beginPath();
        s.beam[r].forEach(b => { const i = b >> 4, din = (b >> 2) & 3, dout = b & 3; g.moveTo(cx(i) - DX[din] * c / 2, cy(i) - DY[din] * c / 2); g.lineTo(cx(i), cy(i)); if (R.kind[i] !== T.RECV && !(s.av[r].out < 0 && s.av[r].p === i)) g.lineTo(cx(i) + DX[dout] * c / 2, cy(i) + DY[dout] * c / 2); });
        g.stroke(); g.strokeStyle = K.alpha(ph.on, 0.35); g.lineWidth = Math.max(4, c * 0.26); g.stroke();
      }
      // lifts
      R.lifts.forEach((l, j) => {
        const p0 = l.home + from.li[r][j] * l.step, p1 = l.home + s.li[r][j] * l.step;
        const x = X(p0) + (X(p1) - X(p0)) * k, y = Y(p0) + (Y(p1) - Y(p0)) * k;
        g.fillStyle = ph.lo; g.fillRect(x + c * 0.08, y + c * 0.08, c * 0.84, c * 0.84); g.fillStyle = ph.bg; g.fillRect(x + c * 0.18, y + c * 0.18, c * 0.64, c * 0.64);
        g.fillStyle = ph.mid; g.fillRect(x + c * 0.26, y + c * 0.44, c * 0.48, Math.max(2, c * 0.12));
        g.font = fnt('700', 0.36); g.textAlign = 'center'; g.fillStyle = ph.lo; g.fillText(chName(l.ch), x + c * 0.5, y + c * 0.3);
      });
      // things that move: keys on the floor, crates, patrols, the @
      s.it[r].forEach(i => keyGlyph(g, cx(i), cy(i), c, ph.on));
      const glideTo = (list0, list1, idx, f) => { const a0 = list0[idx] ? list0[idx][0] : list1[idx][0], a1 = list1[idx][0]; f(X(a0) + (X(a1) - X(a0)) * k, Y(a0) + (Y(a1) - Y(a0)) * k); };
      s.cr[r].forEach((cr, j) => glideTo(from.cr[r], s.cr[r], j, (x, y) => { g.strokeStyle = ph.on; g.lineWidth = Math.max(1.4, c * 0.08); g.strokeRect(x + c * 0.16, y + c * 0.16, c * 0.68, c * 0.68); g.beginPath(); g.moveTo(x + c * 0.16, y + c * 0.16); g.lineTo(x + c * 0.84, y + c * 0.84); g.moveTo(x + c * 0.84, y + c * 0.16); g.lineTo(x + c * 0.16, y + c * 0.84); g.lineWidth = Math.max(1, c * 0.05); g.stroke(); }));
      s.pa[r].forEach((pa, j) => glideTo(from.pa[r], s.pa[r], j, (x, y) => { g.font = fnt('700', 0.84); g.fillStyle = ph.hi; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('&', x + c / 2, y + c * 0.54); }));
      const a = s.av[r], a0 = from.av[r];
      if (a.out < 0 || (a0.out < 0 && k < 1)) {
        const p0 = a0.out < 0 ? a0.p : a.p, p1 = a.out < 0 ? a.p : (R.kind[a0.p] === T.EXIT ? a0.p : a0.p);
        const x = X(p0) + (X(p1) - X(p0)) * k, y = Y(p0) + (Y(p1) - Y(p0)) * k;
        const dead = s.fail && s.fail.r === r;
        if (dead) { g.fillStyle = ph.hi; g.fillRect(x + 1, y + 1, c - 2, c - 2); }
        g.font = fnt('800', 0.86); g.fillStyle = dead ? ph.bg : r === sel && lv.live.includes(r) ? ph.hi : ph.on; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.globalAlpha = a.out >= 0 ? 1 - k : 1; g.fillText(dead ? 'X' : '@', x + c / 2, y + c * 0.54); g.globalAlpha = 1;
        if (a.k) keyGlyph(g, x + c * 0.82, y + c * 0.2, c * 0.5, ph.hi);
      }
      // glitch: a second @ that should not be there
      if (glitch && glitch.k === 'ghost' && head >= glitch.at && head < glitch.to) txt('@', glitch.cell, ph.lo, 0.86, '800');
    }
    function occupied(s, r, i) { return (s.av[r].out < 0 && s.av[r].p === i) || crateAt(s, r, i) >= 0 || patrolAt(s, r, i) >= 0; }
    function clockLeft(d, t) { const [p, o, f] = d.clock, ph = (t + f) % p; return ph < o ? o - ph : p - ph; }
    const chName = b => { const i = b ? Math.log2(b & -b) : 0; return lv.names[i] || '?'; };
    function bracket(g, x, y, c, color) { const a = c * 0.22; g.strokeStyle = color; g.lineWidth = Math.max(1, c * 0.06); g.beginPath(); g.moveTo(x + 2, y + 2 + a); g.lineTo(x + 2, y + 2); g.lineTo(x + 2 + a, y + 2); g.moveTo(x + c - 2 - a, y + 2); g.lineTo(x + c - 2, y + 2); g.lineTo(x + c - 2, y + 2 + a); g.moveTo(x + c - 2, y + c - 2 - a); g.lineTo(x + c - 2, y + c - 2); g.lineTo(x + c - 2 - a, y + c - 2); g.moveTo(x + 2 + a, y + c - 2); g.lineTo(x + 2, y + c - 2); g.lineTo(x + 2, y + c - 2 - a); g.stroke(); }
    function chev(g, x, y, a, d, color, w) { g.strokeStyle = color; g.lineWidth = Math.max(1.4, a * 0.45 * w); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const fx = DX[d], fy = DY[d], px = -fy, py = fx; g.moveTo(x - fx * a + px * a, y - fy * a + py * a); g.lineTo(x + fx * a, y + fy * a); g.lineTo(x - fx * a - px * a, y - fy * a - py * a); g.stroke(); }
    function keyGlyph(g, x, y, c, color) { g.strokeStyle = color; g.lineWidth = Math.max(1.3, c * 0.08); g.beginPath(); g.arc(x - c * 0.14, y, c * 0.13, 0, 7); g.moveTo(x - c * 0.01, y); g.lineTo(x + c * 0.28, y); g.moveTo(x + c * 0.2, y); g.lineTo(x + c * 0.2, y + c * 0.12); g.stroke(); }

    // the tape: a row for each terminal, a cell for each beat, the head between them
    function tapeStrip(g, col, s) {
      const st = strip, lab = 40, n = cap, cw = K.clamp(Math.floor((st.w - lab - 8) / Math.min(n, 30)), 15, 24), vis = Math.floor((st.w - lab - 8) / cw);
      const off = K.clamp(Math.round(head - vis * 0.55), 0, Math.max(0, n - vis));
      st.cw = cw; st.off = off; st.lab = lab; st.vis = vis;
      K.rr(g, st.x, st.y, st.w, st.h, 8); g.fillStyle = col.surface2 || col.surface; g.fill(); g.strokeStyle = col.border; g.lineWidth = 1; g.stroke();
      const x0 = st.x + lab, y0 = st.y + 18;
      g.font = '600 12px ' + col.font; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = col.text; g.fillText(head + '/' + n, st.x + 8, st.y + 10);
      g.textAlign = 'center';
      for (let b = off; b <= Math.min(n, off + vis); b += 1) if (b % 5 === 0 && b && Math.abs(b - head) > 1) { g.fillStyle = col.faint || col.muted; g.fillText(String(b), x0 + (b - off) * cw, st.y + 10); }
      lv.rooms.forEach((R, r) => {
        const y = y0 + r * 19, live = lv.live.includes(r), me = r === sel && live;
        if (me) { g.fillStyle = K.alpha(col.accent, col.dark ? 0.16 : 0.1); g.fillRect(st.x + 2, y, st.w - 4, 18); }
        g.textAlign = 'left'; g.fillStyle = me ? col.accent : col.muted; g.font = '700 12px ' + col.font;
        g.fillText((R.tape ? '⌧' : R.echo ? '≈' : me ? '●' : '○') + ' ' + (r + 1), st.x + 8, y + 9.5);
        const t = R.tape || (R.echo ? null : tapes[r] || ''), len = R.tape ? R.tape.length : R.echo ? n : t.length;
        for (let b = off; b < Math.min(n, off + vis); b++) {
          if (b >= len && !R.echo) continue;
          const kk = R.echo ? keyOf(lv, tapes, r, b, cap) : t[b], x = x0 + (b - off) * cw + cw / 2, yy = y + 9.5, past = b < head;
          const color = past ? (me ? col.text : col.muted) : (R.tape ? col.muted : col.faint || col.muted);
          keyIcon(g, kk, x, yy, Math.min(cw, 18) * 0.34, color);
        }
      });
      // the end of the tape and where it stands
      const ex = x0 + (n - off) * cw;
      if (ex <= st.x + st.w - 2) { g.fillStyle = col.muted; g.fillRect(ex, y0 - 2, 2, st.rows * 19 + 2); }
      if (s.fail) { const fx = x0 + (s.t - 1 - off) * cw; g.fillStyle = K.alpha(col.error, 0.22); g.fillRect(fx, y0, cw, st.rows * 19); }
      const hx = x0 + (head - off) * cw;
      g.fillStyle = col.accent; g.fillRect(hx - 1, y0 - 3, 2, st.rows * 19 + 4);
      g.beginPath(); g.moveTo(hx - 5, y0 - 6); g.lineTo(hx + 5, y0 - 6); g.lineTo(hx, y0); g.closePath(); g.fill();
    }
    function keyIcon(g, k, x, y, a, color) {
      g.fillStyle = color; g.strokeStyle = color;
      if (k === 'W') { g.fillRect(x - 1.5, y - 1.5, 3, 3); return; }
      if (k === 'X') { g.lineWidth = 1.6; g.beginPath(); for (let q = 0; q < 3; q++) { const an = q * Math.PI / 3; g.moveTo(x - Math.cos(an) * a, y - Math.sin(an) * a); g.lineTo(x + Math.cos(an) * a, y + Math.sin(an) * a); } g.stroke(); return; }
      const d = KD[k]; if (d == null) return;
      const fx = DX[d], fy = DY[d], px = -fy, py = fx;
      g.beginPath(); g.moveTo(x + fx * a, y + fy * a); g.lineTo(x - fx * a * 0.7 + px * a * 0.8, y - fy * a * 0.7 + py * a * 0.8); g.lineTo(x - fx * a * 0.7 - px * a * 0.8, y - fy * a * 0.7 - py * a * 0.8); g.closePath(); g.fill();
    }

    // ---- hands on the glass and the tape
    let drag = null;
    F.off(K.drag(cv, { down: p => hand(p, 'down'), move: p => hand(p, 'move'), up: p => hand(p, 'up'), cancel: () => { drag = null; } }));
    F.off(K.drag(glc, { down: p => hand(p, 'down'), move: p => hand(p, 'move'), up: p => hand(p, 'up'), cancel: () => { drag = null; } }));
    function hand(p, what) {
      if (!lv || !strip) return false;
      sound.wake();
      if (what === 'down') {
        if (p.y >= strip.y - 6) { drag = { tape: true }; stop(); scrub(p, true); return true; }
        const r = M.findIndex(m => p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h);
        drag = { r, x: p.x, y: p.y };
        return true;
      }
      if (!drag) return false;
      if (drag.tape) { if (what !== 'up' || !p.moved) scrub(p, what === 'up'); if (what === 'up') drag = null; return true; }
      if (what === 'up') {
        const d = drag; drag = null;
        const dx = p.x - d.x, dy = p.y - d.y, far = Math.max(Math.abs(dx), Math.abs(dy));
        if (far > 26 && P.swipe) { press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')); return true; }
        if (!p.moved && d.r >= 0) pick(d.r);
      }
      return true;
    }
    function scrub(p, end) {
      const st = strip;
      if (p.x < st.x + st.lab - 4) { if (end) { const r = Math.floor((p.y - st.y - 18) / 19); if (r >= 0 && r < lv.rooms.length) pick(r); } return; }
      const b = K.clamp(Math.round((p.x - st.x - st.lab) / st.cw) + st.off, 0, cap);
      if (end) { const r = Math.floor((p.y - st.y - 18) / 19); if (r >= 0 && r < lv.rooms.length && lv.live.includes(r) && r !== sel) pick(r); }
      if (b !== head) { seek(b); sound.tick(); }
    }
    // the pad: a press is a key; held, it goes on
    F.qa('.gk-k').forEach(b => {
      let rep = 0;
      const end = () => { if (rep) { F.stop(rep); rep = 0; } if (held === b.dataset.k) held = null; b.classList.remove('on'); };
      F.on(b, 'pointerdown', e => {
        e.preventDefault(); if (b.disabled) return;
        b.classList.add('on'); const k = b.dataset.k; press(k);
        rep = F.later(function again() { if (!SPEED[P.speed]) { press(k, true); rep = F.later(again, 170); } else { held = k; rep = 0; } }, 300);
      });
      F.on(b, 'pointerup pointercancel pointerleave', end);
    });
    F.on(document, 'keyup', () => { held = null; });
    F.acts({ rew: rewind, back: stepBack, play: playPause });

    F.peek = () => ({ id: def && def.id, head, sel, cap, mode, tapes: tapes.slice(), won: !!(S() && S().won), fail: S() && S().fail, live: lv && lv.live, rooms: lv ? lv.rooms.length : 0, M: M.map(m => [m.x, m.y, m.w, m.h]), strip, beat: SPEED[P.speed], state: S() });
    F.go = id => begin(id);

    // ---- go on where it was left
    const kept = P.save && typeof P.save === 'object' ? P.save : null;
    const cur = byId[P.cur] && (byId[P.cur].night || reachable(byId[P.cur])) ? P.cur : main[firstOpen()].id;
    if (kept && kept.id === cur) load(cur, kept); else begin(cur);
    if (cur === main[0].id && !D.state.read[cur + ':pre'] && !kept) { /* begin() showed the story */ }
  }

  // ---- the glass: a small WebGL pass that curves, glows and lines the screens; null where there is none
  function makeCRT(cv) {
    let gl = null;
    try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    const vs = 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
    const fs = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D tx; uniform vec2 res; uniform vec4 rc[3]; uniform float t, pitch, glow; uniform vec3 edge; varying vec2 v;
vec3 at(vec2 q){ return texture2D(tx, q / res).rgb; }
void main(){
  vec2 px = v * res; vec4 base = texture2D(tx, v);
  for (int i = 0; i < 3; i++) {
    vec4 r = rc[i];
    if (r.z > 0. && px.x >= r.x && px.y >= r.y && px.x <= r.x + r.z && px.y <= r.y + r.w) {
      vec2 c = (px - r.xy) / r.zw * 2. - 1.;
      vec2 d = c * (1. + .045 * (c.yx * c.yx)) * .985;
      float e = pow(abs(d.x), 12.) + pow(abs(d.y), 12.);
      if (e > 1.) { gl_FragColor = vec4(edge * .6, 1.); return; }
      vec2 q = (d * .5 + .5) * r.zw + r.xy;
      vec3 col = at(q), g = vec3(0.);
      for (int k = 0; k < 8; k++) { float a = float(k) * .785398; vec2 o = vec2(cos(a), sin(a)); g += max(at(q + o * glow) - .18, 0.) + .6 * max(at(q + o * glow * 2.4) - .18, 0.); }
      col += g * .085;
      float ln = .5 + .5 * cos(q.y * 6.28318 / pitch);
      col *= .8 + .2 * ln;
      float vig = 1. - .22 * dot(c * c, c * c) - .08 * dot(c, c);
      float roll = .025 * exp(-pow((c.y - mod(t * .25, 2.6) + 1.3) / .12, 2.));
      col = col * vig + roll * col + edge * .25;
      float sm = smoothstep(.82, 1., e);
      col = mix(col, edge * .6, sm);
      col += vec3(.035) * smoothstep(.6, 0., length(c - vec2(-.55, -.6)));
      gl_FragColor = vec4(col, 1.); return;
    }
  }
  gl_FragColor = base;
}`;
    const sh = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); return gl.getShaderParameter(x, gl.COMPILE_STATUS) ? x : null; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const pg = gl.createProgram(); gl.attachShader(pg, v); gl.attachShader(pg, f); gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return null;
    gl.useProgram(pg);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const U = n => gl.getUniformLocation(pg, n), uRes = U('res'), uRc = U('rc'), uT = U('t'), uP = U('pitch'), uG = U('glow'), uE = U('edge');
    let lost = false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    return {
      draw(src, rects, o) {
        if (lost || gl.isContextLost()) return false;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        const rc = new Float32Array(12); rects.slice(0, 3).forEach((r, i) => rc.set(r, i * 4));
        gl.uniform2f(uRes, cv.width, cv.height); gl.uniform4fv(uRc, rc); gl.uniform1f(uT, o.t); gl.uniform1f(uP, o.pitch); gl.uniform1f(uG, o.glow); gl.uniform3fv(uE, hex(o.bg));
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      }
    };
  }

  // ---- sounds made on the spot: key clacks, relays, the hum of the room and the hiss of the tape
  function makeSound(F, P) {
    let hum = null, hiss = null, noise = null;
    const ac = () => (F.soundOn ? K.audio() : null);
    const buf = a => { if (!noise) { noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
    function burst(freq, q, dur, loud, after) {
      const a = ac(); if (!a) return;
      try {
        const t = a.currentTime + (after || 0) + 0.003, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        s.buffer = buf(a); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function tone(fr, dur, loud, type, after, to) {
      const a = ac(); if (!a) return;
      try { const t = a.currentTime + (after || 0) + 0.003, o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02); } catch (e) {}
    }
    const X = {
      wake() { if (F.soundOn) { K.audio(); X.amb(true); } },
      clack(k) { burst(k === 'W' ? 2400 : 3400 + Math.random() * 700, 2.2, 0.035, 0.22); burst(700, 1.5, 0.03, 0.08); },
      click() { burst(2600, 3, 0.02, 0.16); },
      tick() { burst(4200, 4, 0.012, 0.1); },
      relay() { burst(180, 1.2, 0.05, 0.35); burst(1900, 5, 0.025, 0.2, 0.012); },
      logout() { tone(880, 0.07, 0.04, 'square'); tone(660, 0.1, 0.04, 'square', 0.08); },
      carrier() { tone(2100, 0.18, 0.035, 'square'); tone(1300, 0.32, 0.035, 'square', 0.18, 300); },
      win() { [0, 0.09, 0.18, 0.3].forEach((d, i) => tone([523, 659, 784, 1047][i], 0.12, 0.035, 'square', d)); },
      tape(on) { if (hiss) try { hiss.g.gain.setTargetAtTime(on ? 0.028 : (P.amb ? 0.006 : 0.0001), hiss.a.currentTime, 0.08); } catch (e) {} },
      amb(on, gone) {
        const a = F.soundOn && P.amb && on && !gone ? K.audio() : null;
        if (!a) { [hum, hiss].forEach(n => { if (n) try { n.g.gain.setTargetAtTime(0.0001, n.a.currentTime, 0.05); n.stop(); } catch (e) {} }); hum = hiss = null; return; }
        if (hum) return;
        try {
          const g = a.createGain(); g.gain.value = 0.0001; g.connect(a.destination);
          const o1 = a.createOscillator(), o2 = a.createOscillator(); o1.frequency.value = 120; o2.frequency.value = 180; o2.type = 'triangle';
          const g2 = a.createGain(); g2.gain.value = 0.4; o1.connect(g); o2.connect(g2); g2.connect(g); o1.start(); o2.start();
          g.gain.setTargetAtTime(0.012, a.currentTime, 0.4);
          hum = { a, g, stop: () => { o1.stop(a.currentTime + 0.3); o2.stop(a.currentTime + 0.3); } };
          const s = a.createBufferSource(), f = a.createBiquadFilter(), hg = a.createGain(); s.buffer = buf(a); s.loop = true; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.6; hg.gain.value = 0.0001;
          s.connect(f); f.connect(hg); hg.connect(a.destination); s.start(); hg.gain.setTargetAtTime(0.006, a.currentTime, 0.4);
          hiss = { a, g: hg, stop: () => s.stop(a.currentTime + 0.3) };
        } catch (e) { hum = hiss = null; }
      }
    };
    return X;
  }

  Cade.registerWidget({
    name: 'Ghost Keys',
    description: 'Record a few seconds of keystrokes in one terminal, then play beside the tape in another to open gates at once — 77 levels, a night-shift story, a daily',
    icon: '👻',
    tags: 'game,puzzle,ascii,terminal,time,story,tape,record,replay,loop,crt,retro,1983,ghost,levels,daily',
    open
  });
})();
