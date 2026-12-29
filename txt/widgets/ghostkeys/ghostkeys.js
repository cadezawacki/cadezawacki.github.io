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
  const MIRK = { mirror: m => [1, 0, 3, 2][m], flip: m => [2, 1, 0, 3][m], same: m => m, rev: m => (m + 2) % 4 };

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
        else if (c === '=') { k = T.CONSOLE; R.ch[i] = bit('z'); R.consoles.push(i); }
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
    const o = { lv: {}, read: {}, end: {}, d: {}, nights: 0 };
    const lv = raw && typeof raw.lv === 'object' ? raw.lv : {};
    Object.keys(lv).forEach(id => { const x = lv[id]; if (/^[\w-]{1,24}$/.test(id) && x && x.s > 0) o.lv[id] = { s: K.clamp(x.s | 0, 1, 3), b: Math.max(1, x.b | 0), k: Math.max(0, x.k | 0) }; });
    Object.keys(raw.read || {}).forEach(id => { if (/^[\w-]{1,32}$/.test(id) && raw.read[id]) o.read[id] = 1; });
    ['a', 'b'].forEach(e => { if (raw.end && raw.end[e]) o.end[e] = 1; });
    Object.keys(raw.d || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.d[d] > 0) o.d[d] = raw.d[d] | 0; });
    o.nights = Math.max(0, raw.nights | 0);
    return o;
  }
  function merge(a, b) {
    const o = { lv: Object.assign({}, a.lv), read: Object.assign({}, a.read, b.read), end: Object.assign({}, a.end, b.end), d: Object.assign({}, a.d), nights: Math.max(a.nights, b.nights) };
    Object.keys(b.lv).forEach(id => { const x = o.lv[id], y = b.lv[id]; o.lv[id] = x ? { s: Math.max(x.s, y.s), b: Math.min(x.b, y.b), k: Math.min(x.k, y.k) } : y; });
    Object.keys(b.d).forEach(d => { o.d[d] = Math.min(o.d[d] || 1e9, b.d[d]); });
    return o;
  }

  const Game = { T, DX, DY, KD, DK, REFL, parse, init, step, run, check, keyOf, keysIn, solve, code, medal, capOf, clean, merge, crateAt, patrolAt, liftHere, isOpen };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  //@@PAGE@@
})();
