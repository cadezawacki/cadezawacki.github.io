/* Ghost Keys: two (later three) green screens, each a room with its own @. Time moves only when you move. Walk one room
 * to its $, then touch the other: your first self does everything again, step for step with you. Plates in one room
 * open gates in the other. Levels load from ghostkeys-levels.js. Rules and solver need no page: node ghostkeys.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules. Each room is a screen with its own @. A tape is a string of keys, one a beat: U R D L, W (wait).
  // Time moves only when a key is pressed; all rooms take their beat together.
  // =========================================================================
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], KD = { U: 0, R: 1, D: 2, L: 3 }, DK = 'URDL';
  const T = { WALL: 0, FLOOR: 1, EXIT: 2, PLATE: 3, GATE: 4, ONE: 5, ICE: 6, TOGGLE: 7, CLOCK: 8, SLOT: 9, LOCK: 10, CONSOLE: 11 };

  // A level from its text: { rooms: [{ map: ['#####', '#@.$#'] }], legend }
  // # wall . floor @ start $ exit a-e plate A-E gate o crate ~ ice < > ^ v one way & guard k key s slot L lock = console
  // digits: legend { t: 'gate', ch, inv } (a gate that shuts while its plate is held), { t: 'toggle', ch, on }, { t: 'clock', p, o, f },
  // { t: 'guard', d }, { t: 'plate', ch }, { t: 'console', ch }
  function parse(def) {
    const chans = {}, names = [];
    const bit = c => { let b = 0; for (const x of String(c || '')) { if (!(x in chans)) { chans[x] = 1 << names.length; names.push(x); } b |= chans[x]; } return b; };
    const rooms = def.rooms.map((rd, ri) => {
      const rows = rd.map || rd, h = rows.length, w = Math.max.apply(null, rows.map(r => r.length)), n = w * h;
      const lg = Object.assign({}, def.legend || {}, rd.legend || {});
      const R = { w, h, n, kind: new Int8Array(n), ch: new Int32Array(n), arg: new Int8Array(n).fill(-1), door: new Int16Array(n).fill(-1), doors: [], crates: [], guards: [], items: [], plates: [], consoles: [], slots: [], start: -1, exits: 0 };
      const door = (i, d) => { R.door[i] = R.doors.length; R.doors.push(Object.assign({ i }, d)); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = rows[y][x] || '#', i = y * w + x, L = /[0-9]/.test(c) ? lg[c] : null;
        let k = T.FLOOR;
        if (/[0-9]/.test(c)) {
          if (!L) throw new Error('room ' + ri + ': no legend for ' + c);
          const t = L.t;
          if (t === 'gate') { k = T.GATE; door(i, { need: bit(L.ch), inv: !!L.inv }); }
          else if (t === 'toggle') { k = T.TOGGLE; R.ch[i] = bit(L.ch); if (L.on) R.on = (R.on || 0) | R.ch[i]; }
          else if (t === 'clock') { k = T.CLOCK; door(i, { clock: [L.p || 6, L.o || 3, L.f || 0] }); }
          else if (t === 'plate') { k = T.PLATE; R.ch[i] = bit(L.ch); R.plates.push(i); }
          else if (t === 'console') { k = T.CONSOLE; R.ch[i] = bit(L.ch); R.consoles.push(i); }
          else if (t === 'guard') R.guards.push([i, KD[L.d || 'R']]);
          else throw new Error('legend ' + c + ': ' + t);
        } else if (c === '#') k = T.WALL;
        else if (c === '@') R.start = i;
        else if (c === '$') { k = T.EXIT; R.exits++; }
        else if (/[a-e]/.test(c)) { k = T.PLATE; R.ch[i] = bit(c); R.plates.push(i); }
        else if (/[A-E]/.test(c)) { k = T.GATE; door(i, { need: bit(c.toLowerCase()), inv: false }); }
        else if (c === 'o') R.crates.push(i);
        else if (c === '~') k = T.ICE;
        else if ('^>v<'.includes(c)) { k = T.ONE; R.arg[i] = '^>v<'.indexOf(c); }
        else if (c === '&') R.guards.push([i, 1]);
        else if (c === 'k') R.items.push(i);
        else if (c === 's') { k = T.SLOT; R.slots.push(i); }
        else if (c === 'L') k = T.LOCK;
        else if (c === '=') { k = T.CONSOLE; R.ch[i] = bit('z'); R.consoles.push(i); }
        else if (c !== '.') throw new Error('room ' + ri + ': what is ' + JSON.stringify(c));
        R.kind[i] = k;
      }
      if (R.start < 0) throw new Error('room ' + ri + ' has no @');
      return R;
    });
    // a slot sends a key to the slot of the next room that has one
    rooms.forEach((R, ri) => { R.to = -1; for (let q = 1; q < rooms.length; q++) { const j = (ri + q) % rooms.length; if (rooms[j].slots.length) { R.to = j; break; } } });
    const lv = { id: def.id, name: def.name, rooms, chans, names, period: 1, first: def.first || 0 };
    rooms.forEach(R => R.doors.forEach(d => { if (d.clock) lv.period = lcm(lv.period, d.clock[0]); }));
    lv.need = rooms.map(R => R.exits > 0);
    lv.cons = {}; rooms.forEach((R, r) => R.consoles.forEach(i => { (lv.cons[R.ch[i]] = lv.cons[R.ch[i]] || []).push([r, i]); }));
    return lv;
  }
  function lcm(a, b) { const g = (x, y) => (y ? g(y, x % y) : x); return a / g(a, b) * b; }

  // the state: t, power, toggles, latches; per room the @ { p, out, k }, crates, guards [cell, way], keys lying, locks opened, doors open (bits)
  function init(lv) {
    const S = { t: 0, pw: 0, tg: 0, la: 0, fail: null, won: false, av: [], cr: [], gu: [], it: [], ul: [], op: [] };
    lv.rooms.forEach(R => {
      S.av.push({ p: R.start, out: -1, k: 0 }); S.cr.push(R.crates.slice()); S.gu.push(R.guards.map(g => g.slice()));
      S.it.push(R.items.slice()); S.ul.push([]); S.op.push(0); S.tg |= R.on || 0;
    });
    settle(lv, S, null, []);
    return S;
  }
  const clone = S => ({ t: S.t, pw: S.pw, tg: S.tg, la: S.la, fail: null, won: false, av: S.av.map(a => ({ p: a.p, out: a.out, k: a.k })), cr: S.cr.map(l => l.slice()), gu: S.gu.map(l => l.map(g => [g[0], g[1]])), it: S.it.map(l => l.slice()), ul: S.ul.map(l => l.slice()), op: S.op.slice() });
  const nb = (R, i, d) => { const x = i % R.w + DX[d], y = (i / R.w | 0) + DY[d]; return x < 0 || y < 0 || x >= R.w || y >= R.h ? -1 : y * R.w + x; };
  const isOpen = (lv, S, r, i) => { const d = lv.rooms[r].door[i]; return d < 0 || !!(S.op[r] & (1 << d)); };
  const guardAt = (S, r, i) => S.gu[r].findIndex(g => g[0] === i);
  const here = (S, r, i) => (S.av[r].out < 0 && S.av[r].p === i) || S.cr[r].includes(i) || guardAt(S, r, i) >= 0;
  // may 'a' (an @), 'c' (a crate) or 'g' (a guard) go into cell i going d? (doors as they stood when the beat began: S0)
  function passable(lv, S0, S, r, i, d, who) {
    const R = lv.rooms[r];
    if (i < 0) return false;
    const k = R.kind[i];
    if (k === T.WALL) return false;
    if (k === T.GATE || k === T.CLOCK) return isOpen(lv, S0, r, i);
    if (k === T.ONE) return R.arg[i] === d;
    if (k === T.EXIT) return who === 'a';
    if (k === T.LOCK) return S.ul[r].includes(i) || (who === 'a' && S.av[r].k > 0);
    if (k === T.SLOT || k === T.CONSOLE) return who !== 'g';
    return true;
  }

  // one beat for all rooms at once; keys[r] is that room's key → the next state (the one given is not changed)
  function step(lv, S0, keys) {
    if (S0.fail || S0.won) return S0;
    const S = clone(S0), was = S.av.map(a => a.p), moved = [];
    S.t = S0.t + 1;
    lv.rooms.forEach((R, r) => {
      const a = S.av[r], d = KD[keys[r]];
      if (a.out >= 0 || d == null || S.fail) return;
      const q = nb(R, a.p, d);
      if (!passable(lv, S0, S, r, q, d, 'a')) return;
      if (guardAt(S, r, q) >= 0) { a.p = q; S.fail = { r, p: q, why: 'caught' }; return; }
      const c = S.cr[r].indexOf(q);
      if (c >= 0) {
        let z = nb(R, q, d);
        if (!passable(lv, S0, S, r, z, d, 'c') || here(S, r, z)) return;
        while (R.kind[z] === T.ICE) { const z2 = nb(R, z, d); if (!passable(lv, S0, S, r, z2, d, 'c') || here(S, r, z2)) break; z = z2; }
        S.cr[r][c] = z;
      }
      if (R.kind[q] === T.LOCK && !S.ul[r].includes(q)) { a.k = 0; S.ul[r].push(q); S.ul[r].sort((x, y) => x - y); }
      a.p = q;
      // ice: slide on until something stops you
      while (R.kind[a.p] === T.ICE) {
        const z = nb(R, a.p, d);
        if (!passable(lv, S0, S, r, z, d, 'a') || S.cr[r].includes(z)) break;
        if (guardAt(S, r, z) >= 0) { a.p = z; S.fail = { r, p: z, why: 'caught' }; break; }
        if (R.kind[z] === T.LOCK && !S.ul[r].includes(z)) { a.k = 0; S.ul[r].push(z); S.ul[r].sort((x, y) => x - y); }
        a.p = z;
      }
      moved.push(r);
    });
    if (S.fail) return S;
    // guards walk, and turn round where they can't
    lv.rooms.forEach((R, r) => S.gu[r].forEach(g => {
      const q = nb(R, g[0], g[1]);
      if (!passable(lv, S0, S, r, q, g[1], 'g') || S.cr[r].includes(q) || guardAt(S, r, q) >= 0) { g[1] = (g[1] + 2) % 4; return; }
      const a = S.av[r];
      if (a.out < 0 && (a.p === q || (a.p === g[0] && was[r] === q))) S.fail = S.fail || { r, p: q, why: 'caught' };
      g[0] = q;
    }));
    if (S.fail) return S;
    settle(lv, S, S0, moved);
    return S;
  }
  // the end of a beat: keys sent and picked up, toggles, @s out, power, doors
  function settle(lv, S, S0, moved) {
    const rooms = lv.rooms;
    rooms.forEach((R, r) => {
      const a = S.av[r]; if (a.out >= 0) return;
      const k = R.kind[a.p];
      if (k === T.TOGGLE && moved.includes(r)) S.tg ^= R.ch[a.p];
      if (k === T.SLOT && a.k && R.to >= 0 && moved.includes(r)) { const Q = rooms[R.to], j = Q.slots[0]; if (!S.it[R.to].includes(j)) { a.k = 0; S.it[R.to].push(j); } }
    });
    rooms.forEach((R, r) => {
      const a = S.av[r]; if (a.out >= 0) return;
      if (!a.k) { const j = S.it[r].indexOf(a.p); if (j >= 0 && !(R.kind[a.p] === T.SLOT && moved.includes(r) && false)) { S.it[r].splice(j, 1); a.k = 1; } }
      if (R.kind[a.p] === T.EXIT) a.out = S.t;
    });
    Object.keys(lv.cons).forEach(b => { if (lv.cons[b].every(([r, i]) => S.av[r].out < 0 && S.av[r].p === i)) S.la |= +b; });
    let pw = S.tg | S.la;
    rooms.forEach((R, r) => R.plates.forEach(i => { if (here(S, r, i)) pw |= R.ch[i]; }));
    S.pw = pw;
    rooms.forEach((R, r) => {
      let op = 0;
      R.doors.forEach((d, j) => {
        let want;
        if (d.clock) want = (S.t + d.clock[2]) % d.clock[0] < d.clock[1];
        else { const s = (pw & d.need) === d.need; want = d.inv ? !s : s; }
        // a door somebody stands in stays open
        if (want || (S0 && (S0.op[r] & (1 << j)) && here(S, r, d.i))) op |= 1 << j;
      });
      S.op[r] = op;
    });
    if (lv.need.every((n, r) => !n || S.av[r].out >= 0)) S.won = true;
  }

  // the key each room gets in beat t
  const keyOf = (tapes, r, t) => { const tp = tapes[r] || ''; return t < tp.length ? tp[t] : 'W'; };
  // all states from the start for `to` beats (or up to the first fail or win) → [S0, S1, …]
  function run(lv, tapes, to) {
    const out = [init(lv)];
    for (let t = 0; t < to; t++) {
      const S = out[t]; if (S.fail || S.won) break;
      out.push(step(lv, S, lv.rooms.map((R, r) => keyOf(tapes, r, t))));
    }
    return out;
  }
  function check(lv, tapes) {
    const n = Math.max(0, ...tapes.map(t => (t || '').length)), all = run(lv, tapes, n), S = all[all.length - 1];
    return { won: S.won, beats: S.won ? S.t : 0, fail: S.fail, S };
  }

  // =========================================================================
  // The search: every room's key at once, beat by beat, each state of the world once → { tapes, beats } | null
  // =========================================================================
  function code(lv, S) {
    let s = S.tg + ',' + S.la + ',' + S.op.join('.') + '|';
    for (let r = 0; r < S.av.length; r++) {
      const a = S.av[r];
      s += (a.out >= 0 ? 'x' : a.p + ':' + a.k) + ';' + (S.cr[r].length > 1 ? S.cr[r].slice().sort((x, y) => x - y) : S.cr[r]).join(',') + ';' + S.gu[r].map(g => g[0] * 4 + g[1]).join(',') + ';' + S.ul[r].join(',') + ';' + S.it[r].slice().sort((x, y) => x - y).join(',') + '|';
    }
    if (lv.period > 1) s += S.t % lv.period;
    return s;
  }
  const KEYS = ['W', 'U', 'R', 'D', 'L'];
  // o: { beats (most), max (states), fixed: { room: tape } (rooms that play a tape of their own), goal(S) (instead of the win) }
  function solve(lv, o) {
    o = o || {};
    const cap = o.beats || 60, max = o.max || 400000, n = lv.rooms.length, fixed = o.fixed || {}, goal = o.goal || (S => S.won);
    let layer = [{ S: init(lv), up: null, k: null }];
    if (goal(layer[0].S)) return { tapes: lv.rooms.map(() => ''), beats: 0 };
    const seen = new Set([code(lv, layer[0].S) + (o.fixed ? '#0' : '')]);
    let count = 0;
    for (let t = 0; t < cap; t++) {
      const combos = [];
      (function mk(i, acc) { if (i === n) { combos.push(acc.slice()); return; } (i in fixed ? [keyOf(fixed, i, t)] : KEYS).forEach(k => { acc.push(k); mk(i + 1, acc); acc.pop(); }); })(0, []);
      const next = [];
      for (const node of layer) {
        const S = node.S;
        for (const cmb of combos) {
          let skip = false; for (let r = 0; r < n; r++) if (S.av[r].out >= 0 && cmb[r] !== 'W' && !(r in fixed)) { skip = true; break; }
          if (skip) continue;
          const N = step(lv, S, cmb);
          if (N.fail) continue;
          const x = { S: N, up: node, k: cmb };
          if (goal(N)) return finish(lv, x);
          if (N.won) continue;
          const c = code(lv, N) + (o.fixed ? '#' + Math.min(N.t, 99) : '');
          if (seen.has(c)) continue;
          seen.add(c); next.push(x);
          if (++count > max) return null;
        }
      }
      layer = next;
      if (!layer.length) return null;
    }
    return null;
  }
  function finish(lv, x) {
    const tapes = lv.rooms.map(() => '');
    const seq = []; for (let y = x; y && y.k; y = y.up) seq.push(y.k);
    seq.reverse().forEach(cmb => cmb.forEach((k, r) => { tapes[r] += k; }));
    return { tapes: tapes.map(t => t.replace(/W+$/, '')), beats: x.S.t };
  }

  // stars: one for the end, one for few beats, one for a clean take (no Rewind, no crash)
  const SLACK = [4, 1, 0];
  const medal = (beats, par, clean, diff) => 1 + (beats <= par + SLACK[diff == null ? 1 : diff] ? 1 : 0) + (clean ? 1 : 0);

  // What is kept: per level { s: stars, b: fewest beats }, the best Rush, the dailies (beats). ids: the levels that exist
  function clean(raw, ids) {
    const o = { lv: {}, rush: 0, d: {} };
    if (!raw || typeof raw !== 'object') return o;
    const lv = raw.lv && typeof raw.lv === 'object' ? raw.lv : {};
    Object.keys(lv).forEach(id => { const x = lv[id]; if ((!ids || ids.has(id)) && x && typeof x === 'object' && x.s > 0) o.lv[id] = { s: K.clamp(x.s | 0, 1, 3), b: K.clamp(x.b | 0 || 999, 1, 999) }; });
    o.rush = K.clamp(raw.rush | 0, 0, 9999);
    const d = raw.d && typeof raw.d === 'object' ? raw.d : {};
    Object.keys(d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && d[k] > 0) o.d[k] = K.clamp(d[k] | 0, 1, 9999); });
    return o;
  }
  function merge(a, b) {
    const o = { lv: Object.assign({}, a.lv), rush: Math.max(a.rush, b.rush), d: Object.assign({}, a.d) };
    Object.keys(b.lv).forEach(id => { const x = o.lv[id], y = b.lv[id]; o.lv[id] = x ? { s: Math.max(x.s, y.s), b: Math.min(x.b, y.b) } : y; });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.min(o.d[k] || 1e9, b.d[k]); });
    return o;
  }

  const Game = { T, DX, DY, KD, DK, parse, init, step, run, check, keyOf, solve, code, isOpen, guardAt, nb, medal, clean, merge, SLACK };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('ghostkeys.css');
  const ID = 'ghostkeys', BASE = './txt/widgets/ghostkeys/';
  // phosphors: hi (your @), on, mid, lo (walls), faint (floor), bg (the glass), the edge of the glass
  const PHOS = [
    { hi: '#d4ffdc', on: '#62ff90', mid: '#38c96a', lo: '#21854a', faint: '#154a2a', bg: '#020b05', edge: '#0a1d10' },
    { hi: '#fff2d0', on: '#ffb94a', mid: '#d68f2d', lo: '#8f5d1c', faint: '#4a300e', bg: '#0b0601', edge: '#1d1305' },
    { hi: '#ffffff', on: '#e6eef7', mid: '#aab6c3', lo: '#68737f', faint: '#343b42', bg: '#06080a', edge: '#13171b' }];
  const MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
  const BITS = '@$#%&*+=<>/?!{}[]01|~^';
  let LV = null, loading = false;

  function open() {
    if (LV) return build();
    if (loading) return;
    loading = true;
    K.load(BASE + 'ghostkeys-levels.js').then(() => { loading = false; LV = window.__ghostkeysLevels; if (LV) build(); }, () => { loading = false; K.toast('Ghost Keys could not load', 'error'); });
  }

  function build() {
    const levels = LV.levels, byId = {}, ids = new Set();
    levels.forEach((d, i) => { d.n = i; byId[d.id] = d; ids.add(d.id); });
    const P = K.prefs(ID, { cur: levels[0].id, save: null, phos: 0, fx: 1, diff: 1, amb: 1 });
    const F = K.panel({
      id: ID, title: '👻 Ghost Keys', game: true, sound: true, size: [760, 780],
      html: `
        <div class="ck-stats gk-top">
          <div class="ck-stat"><span class="ck-k gk-k1">Level</span><b class="ck-v gk-v1">1</b></div>
          <div class="ck-stat gk-mid"><span class="ck-k gk-k2">Beats</span><b class="ck-v gk-v2">0</b></div>
          <div class="ck-stat gk-r"><span class="ck-k gk-k3">Stars</span><b class="ck-v gk-v3"></b></div>
        </div>
        <div class="ck-stage gk-stage"><canvas class="gk-c ck-hold" role="img" aria-label="Rooms"></canvas><canvas class="gk-gl ck-hold" aria-hidden="true"></canvas></div>
        <div class="ck-bar gk-bar">
          <button type="button" class="ck-tool" data-act="undo" aria-label="Undo">${K.icon('undo')}<span>Undo</span></button>
          <button type="button" class="ck-tool" data-act="rew" aria-label="Rewind this room">${K.icon('restart')}<span>Rewind</span></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levelsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      help: `<p><b>Swipe</b> to step your <b>@</b>, hold to keep going. <b>Tap</b> to wait a beat.</p>
        <p>Time moves only when you move. The other room's @ repeats what you did there, beat for beat.</p>
        <p>A plate <b>a</b> holds gate <b>A</b> open while somebody stands on it, in any room. Bring every @ to its <b>$</b>.</p>
        <p>Touch a room to go on there. <b>Undo</b> steps back; <b>Rewind</b> clears the room you are in.</p>
        <p>Keys: arrows or WASD, Space waits, Tab changes room, Z undoes, R rewinds.</p>`,
      layout: () => layout(), save: () => save(), pause: () => { sound.amb(false); rushPause(true); }, resume: () => { sound.amb(true); rushPause(false); paint(); },
      back: () => false,
      keys(k, e) {
        const m = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R', ' ': 'W', '.': 'W' }[k];
        if (m) { const t = performance.now(); if (e && e.repeat && t - lastKey < 95) return true; lastKey = t; press(m); return true; }
        if (k === 'Backspace' || k === 'z' || k === 'Z' || k === 'undo') { undo(); return true; }
        if (k === 'r' || k === 'R') { rewind(); return true; }
        if (k === 'Tab') { if (lv) touchRoom((act + 1) % lv.rooms.length); return true; }
        if (/^[1-3]$/.test(k)) { touchRoom(+k - 1); return true; }
        if (k === 'Enter' && ended && nextUp) { nextUp(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: raw => clean(raw, ids), merge }), () => top());
    const cv = F.q('.gk-c'), glc = F.q('.gk-gl'), C = F.canvas(cv), src = document.createElement('canvas'), sg = src.getContext('2d');
    let crt = null, dpr = 1, M = [], lastKey = 0;
    const sound = makeSound(F, P);
    F.off(() => sound.amb(false, true));

    // ---- the level at hand
    // tapes: one string per room; act: the room you play; its tape's end is now. sim: every beat from the start, a few past the end
    let def = null, lv = null, mode = 'level', tapes = [], act = 0, sim = [], hist = [], rews = 0, crashes = 0, ended = false, nextUp = null, run0 = 0;
    let glide = null, sweep = null, shake = 0, flick = 0, parts = [], pulse = null, combo = 0;
    const Lp = F.loop(frame, false);
    const now = () => tapes[act].length;
    const at = b => sim[K.clamp(b, 0, sim.length - 1)];
    const S = () => at(now());
    const longest = () => Math.max(0, ...tapes.map(t => t.length));
    function resim() { sim = run(lv, tapes, longest() + 16); }

    function load(d, keep) {
      def = d; lv = parse(d); ended = false; nextUp = null; glide = sweep = null; parts = []; shake = 0; combo = 0;
      tapes = lv.rooms.map(() => ''); act = lv.first || 0; hist = []; rews = 0; crashes = 0;
      if (keep && keep.id === d.id && Array.isArray(keep.tapes) && keep.tapes.length === lv.rooms.length) {
        tapes = keep.tapes.map(t => (typeof t === 'string' ? t.replace(/[^URDLW]/g, '').slice(0, 120) : ''));
        act = K.clamp(keep.act | 0, 0, lv.rooms.length - 1); rews = keep.rews | 0; crashes = keep.crashes | 0;
      }
      resim();
      if (S().won) { tapes = lv.rooms.map(() => ''); act = lv.first || 0; resim(); }
      if (mode === 'level') P.set('cur', d.id);
      layout(); top(); save();
      if (d.coach) F.coach(d.coach, 'L' + d.id, { at: 'top' });
    }
    function save() { if (lv && mode === 'level') P.set('save', { id: def.id, tapes: tapes.slice(), act, rews, crashes }); }
    let saveT = 0; const saveSoon = () => { F.stop(saveT); saveT = F.later(save, 500); };
    const snap = () => { hist.push({ tapes: tapes.slice(), act }); if (hist.length > 400) hist.shift(); };

    // ---- a key: a step (U R D L) or a wait (W)
    function press(k) {
      if (!lv || ended) return;
      if (sweep) endSweep();
      sound.wake();
      const s = S();
      if (s.fail) { nudge(); return; }
      if (s.won) return;
      const a = s.av[act], R = lv.rooms[act];
      if (a.out >= 0) { afterOut(); return; }
      const keys = lv.rooms.map((Q, r) => (r === act ? k : keyOf(tapes, r, s.t)));
      if (k !== 'W') {
        const n = step(lv, s, keys), q = nb(R, a.p, KD[k]);
        const door = q >= 0 && ((R.kind[q] === T.GATE || R.kind[q] === T.CLOCK) && !isOpen(lv, s, act, q) || (R.kind[q] === T.LOCK && !s.ul[act].includes(q)));
        if (n.av[act].p === a.p && !n.fail && !door) { bump(k); return; }
      }
      snap();
      tapes[act] += k; resim();
      const to = S();
      glide = { from: s, to, t0: performance.now(), ms: K.still() ? 0 : 120 };
      F.coach.done();
      beatFx(s, to, k);
      const end = sim[sim.length - 1];
      if (to.fail) crash(to.fail);
      else if (to.won) F.later(win, 260);
      else if (end.won && !lv.need[act]) { ended = true; F.later(() => { ended = false; playOut(end.t); }, 260); }
      else if (to.av[act].out >= 0) F.later(afterOut, 300);
      top(); Lp.start(); saveSoon();
    }
    // the @ can't go there: it shakes, nothing is written
    function bump(k) {
      sound.bump(); combo = 0;
      const d = KD[k]; shake = 0; pulse = { r: act, dx: DX[d], dy: DY[d], t0: performance.now() }; Lp.start();
    }
    function nudge() { sound.bump(); const b = F.q('[data-act="undo"]'); b.classList.remove('gk-nudge'); void b.offsetWidth; b.classList.add('gk-nudge'); }
    // your @ is out: the next room that still has to get out, or the end
    function afterOut() {
      if (ended || !lv) return;
      const s = S(); if (s.fail || s.won || s.av[act].out < 0) return;
      const end = sim[sim.length - 1];
      if (end.won) { playOut(end.t); return; }
      const order = lv.rooms.map((R, i) => (act + 1 + i) % lv.rooms.length).filter(r => r !== act);
      const r = order.find(q => lv.need[q] && !(end.av[q].out >= 0)) ?? order.find(q => !lv.need[q]);
      if (r != null) switchTo(r, true);
    }
    // the others finish their tapes by themselves, quickly
    function playOut(to) {
      const from = now();
      if (to <= from) { win(); return; }
      ended = true;
      sweep = { a: from, b: to, t0: performance.now(), ms: Math.min(1400, (to - from) * 110), play: true, done: () => { ended = false; win(true); } };
      Lp.start();
    }

    // ---- rooms: touch one to go on there; the tape winds to where its own tape ends
    function touchRoom(r) {
      if (!lv || ended || r < 0 || r >= lv.rooms.length) return;
      if (r === act) { press('W'); return; }
      sound.wake(); switchTo(r, false);
    }
    function switchTo(r, auto) {
      if (sweep) endSweep();
      snap();
      const from = now(); act = r; const to = now();
      windTo(from, to);
      top(); saveSoon(); F.coach.done();
      if (auto && def.coach2) F.coach(def.coach2, 'M' + def.id, { at: 'top' });
    }
    function windTo(from, to) {
      if (from === to || K.still()) { sweep = null; paint(); return; }
      sound.whir(Math.min(0.5, 0.12 + Math.abs(from - to) * 0.02), to < from);
      sweep = { a: from, b: to, t0: performance.now(), ms: Math.min(480, 140 + Math.abs(from - to) * 18) };
      Lp.start();
    }
    function endSweep() { const sw = sweep; sweep = null; if (sw && sw.done) sw.done(); paint(); }
    function undo() {
      if (!lv || ended) return;
      if (sweep) endSweep();
      const h = hist.pop(); if (!h) { sound.bump(); return; }
      const from = now(), wasAct = act;
      tapes = h.tapes; act = h.act; resim(); combo = 0;
      sound.click();
      if (wasAct !== act) windTo(from, now()); else { glide = null; paint(); }
      top(); saveSoon();
    }
    function rewind() {
      if (!lv || ended) return;
      if (sweep) endSweep();
      if (!tapes[act].length) { sound.bump(); return; }
      snap(); rews++;
      const from = now(); tapes[act] = ''; resim(); combo = 0;
      windTo(from, 0); top(); saveSoon();
    }

    // ---- what a beat looks and sounds like
    function beatFx(a, b, k) {
      let doors = 0, out = 0, press_ = 0;
      a.op.forEach((o, r) => { if (o !== b.op[r]) { doors++; const R = lv.rooms[r]; R.doors.forEach((d, j) => { if (((o ^ b.op[r]) >> j) & 1) sparks(r, d.i, !!(b.op[r] >> j & 1)); }); } });
      a.av.forEach((x, r) => { if (x.out < 0 && b.av[r].out >= 0) out++; });
      if (b.pw !== a.pw || b.tg !== a.tg) press_++;
      if (k === 'W') { sound.tick(); combo = 0; } else { combo = Math.min(combo + 1, 12); sound.step(combo); }
      if (doors) { sound.slam(); shake = Math.max(shake, 2.2); }
      else if (press_) sound.click();
      if (out && !b.won) sound.logout();
    }
    function crash(f) {
      crashes++; combo = 0;
      sound.carrier(); shake = 6;
      burst(f.r, f.p, 26);
      F.coach('Caught! Undo steps back', 'caught', { at: 'top' });
      nudge();
    }

    // ---- the end of a level
    function win(played) {
      if (!lv) return;
      const s = sim[sim.length - 1]; if (!s.won) return;
      if (!played && s.t > now()) { playOut(s.t); return; }
      ended = true; save();
      sound.win(); lv.rooms.forEach((R, r) => burst(r, -1, 18)); Lp.start();
      const beats = s.t;
      if (mode === 'rush') return rushSolved(beats);
      const par = def.par || beats, st = medal(beats, par, !rews && !crashes, P.diff);
      const was = D.state.lv[def.id], key = mode === 'daily' ? null : def.id;
      if (key) { D.state.lv[key] = was ? { s: Math.max(was.s, st), b: Math.min(was.b, beats) } : { s: st, b: beats }; }
      if (mode === 'daily') { const day = K.dayKey(); D.state.d[day] = Math.min(D.state.d[day] || 1e9, beats); K.daily(ID, beats + ' beats'); }
      D.save(); top();
      const next = mode === 'level' ? levels[def.n + 1] : null;
      const best = mode === 'daily' ? null : was && was.b < beats ? was.b : null;
      const rows = [['Beats', String(beats), !!was && beats < was.b]], miss = [];
      if (beats > par + SLACK[P.diff]) miss.push('★ in ' + (par + SLACK[P.diff]) + ' beats');
      if (rews || crashes) miss.push('★ without Rewind or a crash');
      if (best) rows.push(['Best', String(best)]);
      F.later(() => {
        if (!lv || !ended) return;
        nextUp = () => { F.unsheet(); if (next) begin(next); else if (mode === 'daily') levelsSheet(); else begin(def); };
        F.result({ title: mode === 'daily' ? 'Daily done' : 'Solved', stars: st, rows, party: st === 3, html: miss.length ? '<p class="gk-miss">' + miss.join(' · ') + '</p>' : '',
          buttons: [{ label: 'Again', icon: 'restart', run: () => { begin(def); return true; } }, { label: next ? 'Next' : 'Levels', go: true, icon: next ? 'next' : 'grid', run: () => { F.later(() => (next ? begin(next) : levelsSheet()), 40); return true; } }],
          closed: how => { if (!how) home(); } });
      }, 420);
    }
    function begin(d) { mode = d.rush ? 'rush' : d.daily ? 'daily' : 'level'; if (mode === 'level') rushStop(); load(d); }
    const firstOpen = () => { const i = levels.findIndex(d => !D.state.lv[d.id]); return i < 0 ? levels.length - 1 : i; };
    // open: the first three unsolved, and any level right after one you have solved
    const reachable = d => d.n <= firstOpen() + 2 || (d.n > 0 && !!D.state.lv[levels[d.n - 1].id]);

    // ---- Rush: small rooms against a falling clock
    let rush = null;
    function rushStart() {
      F.unsheet(); rushStop();
      const seed = Date.now() % 100000, order = K.rng('rush' + seed).shuffle(LV.rush.map((x, i) => i));
      rush = { order, i: 0, solved: 0, left: [60, 45, 35][P.diff], last: performance.now(), paused: false, tick: 0 };
      rush.tick = F.every(rushTick, 100);
      rushRoom();
    }
    function rushRoom() { const x = LV.rush[rush.order[rush.i % rush.order.length]]; mode = 'rush'; load(Object.assign({ id: 'rush', name: 'Rush', rush: true }, x)); }
    function rushTick() {
      if (!rush || rush.paused) return;
      const t = performance.now(), dt = Math.min(0.5, (t - rush.last) / 1000); rush.last = t;
      if (ended && mode === 'rush' && !rush.over) return;
      rush.left -= dt; top();
      if (rush.left <= 0 && !rush.over) rushOver();
    }
    function rushPause(on) { if (rush) { rush.paused = on; rush.last = performance.now(); } }
    function rushSolved(beats) {
      rush.solved++; rush.i++; rush.left += 8 + Math.min(12, beats * 0.6);
      sound.coin(); F.flash('+' + Math.round(8 + Math.min(12, beats * 0.6)) + ' s', 700, 0.08); top();
      F.later(() => { if (rush && !rush.over) rushRoom(); }, 520);
    }
    function rushOver() {
      rush.over = true; ended = true; F.stop(rush.tick); sound.lose();
      const n = rush.solved, was = D.state.rush; if (n > was) { D.state.rush = n; D.save(); }
      top();
      F.result({ title: 'Time!', rows: [['Rooms', String(n), n > was && was > 0], ['Best', String(Math.max(n, was))]],
        buttons: [{ label: 'Levels', icon: 'grid', run: () => { F.later(() => { rushStop(); levelsSheet(); }, 40); return true; } }, { label: 'Again', go: true, icon: 'restart', run: () => { F.later(rushStart, 40); return true; } }],
        closed: how => { if (!how) { rushStop(); begin(byId[P.cur] || levels[firstOpen()]); } } });
    }
    function rushStop() { if (rush) { F.stop(rush.tick); rush = null; } }
    function daily() {
      F.unsheet(); rushStop();
      const day = K.dayKey(), x = LV.daily[K.dayNo(day) % LV.daily.length];
      mode = 'daily'; load(Object.assign({ id: 'daily', name: 'Daily', daily: day }, x));
    }

    // ---- the bar on top: three things
    function top() {
      if (!lv) return;
      const v = (i, k, val) => { F.q('.gk-k' + i).textContent = k; F.q('.gk-v' + i).innerHTML = val; };
      const s = S(), b = Math.max(s.t, now());
      if (mode === 'rush' && rush) {
        v(1, 'Rooms', String(rush.solved)); v(2, 'Time', K.clock(Math.max(0, rush.left) * 1000)); v(3, 'Best', String(Math.max(D.state.rush, rush.solved)));
        F.q('.gk-mid').classList.toggle('gk-hot', rush.left < 10);
      } else {
        F.q('.gk-mid').classList.remove('gk-hot');
        const par = (def.par || 0) + SLACK[P.diff];
        v(1, mode === 'daily' ? 'Daily' : 'Level', mode === 'daily' ? K.esc(new Date(def.daily + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : String(def.n + 1));
        v(2, 'Beats', b + (def.par ? '<small> / ' + par + '</small>' : ''));
        const st = mode === 'daily' ? null : D.state.lv[def.id];
        v(3, mode === 'daily' ? 'Best' : 'Stars', mode === 'daily' ? (D.state.d[def.daily] ? String(D.state.d[def.daily]) : '–') : K.stars(st ? st.s : 0));
      }
      F.q('[data-act="undo"]').disabled = !hist.length;
      F.q('[data-act="rew"]').disabled = !tapes[act].length;
      cv.setAttribute('aria-label', 'Beat ' + b + '. ' + lv.rooms.map((R, r) => 'Room ' + (r + 1) + (r === act ? ' (yours)' : '') + ': ' + (s.av[r].out >= 0 ? 'out' : 'column ' + (s.av[r].p % R.w) + ', row ' + (s.av[r].p / R.w | 0))).join('. '));
    }

    // ---- levels: Rush and the daily first, then the levels in their groups
    function levelsSheet() {
      const open1 = firstOpen(), today = K.dayKey(), dd = D.state.d[today];
      let html = `<div class="gk-modes"><button type="button" class="ck-b go" data-rush="1">${K.icon('timer')}<span>Rush${D.state.rush ? ' · best ' + D.state.rush : ''}</span></button>` +
        `<button type="button" class="ck-b" data-daily="1">${K.icon('calendar')}<span>${dd ? 'Daily · ' + dd + ' beats' : 'Daily'}</span></button></div>`;
      LV.groups.forEach(gr => {
        const ds = gr.ids.map(id => byId[id]).filter(Boolean), done = ds.filter(d => D.state.lv[d.id]).length;
        html += `<div class="gk-chap"><div class="gk-ch"><b>${K.esc(gr.name)}</b><span>${done} / ${ds.length}</span></div><div class="ck-cells">` + ds.map(d => {
          const st = D.state.lv[d.id], locked = !reachable(d);
          return `<button type="button" class="ck-cell${st ? ' done' : ''}" data-id="${d.id}"${mode === 'level' && def && d.id === def.id ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc('Level ' + (d.n + 1) + ' ' + d.name)}"><span class="gk-cn">${d.n + 1}</span>${st ? K.stars(st.s) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div></div>';
      });
      const sh = F.sheet({ title: 'Levels', html, full: true, closed: home });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('[data-id]');
        if (b && !b.disabled) { sh.close(); rushStop(); begin(byId[b.dataset.id]); }
        else if (e.target.closest('[data-rush]')) { sh.close(); F.later(rushStart, 30); }
        else if (e.target.closest('[data-daily]')) { sh.close(); F.later(daily, 30); }
      });
      const here = sh.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    // after a sheet, the keyboard goes back to the game
    function home() { F.later(() => { const a = F.root.ownerDocument.activeElement; if (!a || a === F.root.ownerDocument.body || (a.closest && a.closest('.ck-head'))) F.root.focus({ preventScroll: true }); }, 40); }

    function settings() {
      const node = K.el('div', { class: 'gk-set' });
      const row = (label, ctl) => { node.append(label ? K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), ctl]) : ctl); };
      row('', K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); sound.wake(); } }));
      row('Difficulty', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); top(); paint(); } }));
      row('Phosphor', K.seg({ options: [[0, 'Green'], [1, 'Amber'], [2, 'White']], value: P.phos, onChange: v => { P.set('phos', +v); paint(); } }));
      row('', K.toggle({ label: 'Glow and scan lines', value: !!P.fx, onChange: v => { P.set('fx', v ? 1 : 0); paint(); } }));
      row('', K.toggle({ label: 'Hum of the machines', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); sound.amb(true); } }));
      F.sheet({ title: 'Settings', node, closed: home, buttons: [{ label: 'Start over', no: true, icon: 'trash', run: () => {
        F.confirm({ title: 'Start over?', text: 'All levels, stars and bests go back to nothing.', ok: 'Start over', no: true }).then(y => {
          if (!y) return; D.state = clean({}, ids); D.save(); P.set('save', null); F.unsheet(); rushStop(); begin(levels[0]);
        });
        return true; } }] });
    }

    // ---- layout: the rooms as large as they go, one above the other (side by side when wide)
    function layout() {
      if (!lv) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      while (w * h * dpr * dpr > 3.6e6 && dpr > 1) dpr -= 0.25;
      C.size(w, h);
      const n = lv.rooms.length, gap = 10;
      const fit = (bw, bh, R) => { const b = K.clamp(Math.round(Math.min(bw, bh) * 0.03), 5, 12); return Math.max(8, Math.floor(Math.min((bw - 2 * b - 12) / R.w, (bh - 2 * b - 12 - 16) / R.h, 64))); };
      let best = null;
      [[1, n], [n, 1]].concat(n === 3 ? [[2, 2]] : []).forEach(([cols, rows]) => {
        const bw = (w - (cols - 1) * gap) / cols, bh = (h - (rows - 1) * gap) / rows, s = Math.min(...lv.rooms.map(R => fit(bw, bh, R)));
        if (!best || s > best.s + 0.5) best = { cols, rows, bw, bh, s };
      });
      const s = best.s, bez = K.clamp(Math.round(Math.min(best.bw, best.bh) * 0.03), 5, 12);
      const big = Math.max(...lv.rooms.map(R => R.w)), tall = Math.max(...lv.rooms.map(R => R.h));
      const mw = Math.min(best.bw, Math.max(big * s + 2 * bez + 24, best.bw * 0.86)), mh = Math.min(best.bh, tall * s + 2 * bez + 16 + 22);
      const totW = best.cols * mw + (best.cols - 1) * gap, totH = best.rows * mh + (best.rows - 1) * gap, x0 = (w - totW) / 2, y0 = (h - totH) / 2;
      M = lv.rooms.map((R, r) => {
        const row = Math.floor(r / best.cols), inRow = Math.min(best.cols, n - row * best.cols), col = r % best.cols;
        const x = x0 + (totW - (inRow * mw + (inRow - 1) * gap)) / 2 + col * (mw + gap), y = y0 + row * (mh + gap);
        const sx = x + bez, sy = y + bez, sw = mw - 2 * bez, sh = mh - 2 * bez;
        return { x, y, w: mw, h: mh, bez, sx, sy, sw, sh, s, gx: Math.round(sx + (sw - R.w * s) / 2), gy: Math.round(sy + 16 + (sh - 16 - R.h * s) / 2) };
      });
      paint();
    }

    // ---- moving pictures
    function frame(dt) {
      let busy = false;
      const t = performance.now();
      flick += dt;
      if (glide && t - glide.t0 >= glide.ms) glide = null;
      if (glide) busy = true;
      if (sweep && t - sweep.t0 >= sweep.ms) endSweep();
      if (sweep) busy = true;
      if (pulse && t - pulse.t0 > 180) pulse = null;
      if (pulse) busy = true;
      if (shake > 0.05) { shake *= Math.pow(0.0009, dt); busy = true; } else shake = 0;
      if (parts.length) {
        parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 1 - 1.6 * dt; p.life -= dt; });
        parts = parts.filter(p => p.life > 0); busy = true;
      }
      // the ghosts shimmer while there is something to play
      if (!busy && lv && !ended && lv.rooms.some((R, r) => r !== act && tapes[r].length > now()) && !K.still()) busy = 'slow';
      paint();
      if (!busy) Lp.stop();
      else if (busy === 'slow') { Lp.stop(); F.stop(idleT); idleT = F.later(() => Lp.start(), 90); }
    }
    let idleT = 0;
    F.onTheme(() => paint());
    const ease = x => 1 - Math.pow(1 - x, 3);
    function view() {
      const t = performance.now();
      if (sweep) { const p = K.clamp((t - sweep.t0) / sweep.ms, 0, 1), q = sweep.play ? p : (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2); const b = Math.round(sweep.a + (sweep.b - sweep.a) * q); const s = at(b); return { s, from: s, k: 1, b, wind: sweep.play ? 0 : Math.sign(sweep.b - sweep.a) }; }
      if (glide) { const s = glide.to; return { s, from: glide.from, k: glide.ms ? ease(K.clamp((t - glide.t0) / glide.ms, 0, 1)) : 1, b: now(), wind: 0 }; }
      const s = S(); return { s, from: s, k: 1, b: now(), wind: 0 };
    }

    function paint() {
      if (!lv || !M.length) return;
      const w = C.w, h = C.h, col = K.colors(), ph = PHOS[P.phos] || PHOS[0], fx = !!P.fx;
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (src.width !== W || src.height !== H) { src.width = W; src.height = H; }
      const g = sg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const v = view();
      const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
      g.save(); g.translate(sx, sy);
      lv.rooms.forEach((R, r) => monitor(g, col, ph, M[r], R, r, v));
      g.restore();
      // flying characters
      if (parts.length) { g.textAlign = 'center'; g.textBaseline = 'middle'; parts.forEach(p => { g.globalAlpha = K.clamp(p.life / p.max, 0, 1); g.fillStyle = p.c || ph.hi; g.font = '700 ' + p.size + 'px ' + MONO; g.fillText(p.ch, p.x, p.y); }); g.globalAlpha = 1; }
      // to the screen: through the glass, or plain
      let gl = false;
      if (fx) { if (crt === null) crt = makeCRT(glc) || false; gl = !!crt; }
      glc.style.display = gl ? '' : 'none'; cv.style.visibility = gl ? 'hidden' : '';
      if (gl) {
        if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; glc.style.width = w + 'px'; glc.style.height = h + 'px'; }
        if (!crt.draw(src, M.map(m => [(m.sx + sx) * dpr, (m.sy + sy) * dpr, m.sw * dpr, m.sh * dpr]), { t: flick, pitch: Math.max(2, M[0].s * dpr / 6), glow: dpr * 1.6, bg: ph.edge })) { crt = false; paint(); return; }
      } else {
        const c = C.clear(); c.drawImage(src, 0, 0, w, h);
        if (fx) M.forEach(m => { c.save(); K.rr(c, m.sx, m.sy, m.sw, m.sh, Math.min(14, m.sw * 0.06)); c.clip(); c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = m.sy; y < m.sy + m.sh; y += 3) c.fillRect(m.sx, y, m.sw, 1); c.restore(); });
      }
    }

    // one screen: the case, the glass, the room
    function monitor(g, col, ph, m, R, r, v) {
      const dark = col.dark, on = r === act, s = v.s, a = s.av[r];
      let ox = 0, oy = 0;
      if (pulse && pulse.r === r) { const p = (performance.now() - pulse.t0) / 180, f = Math.sin(p * Math.PI * 3) * (1 - p) * 4; ox = pulse.dx * f; oy = pulse.dy * f; }
      // the case
      const gr = g.createLinearGradient(0, m.y, 0, m.y + m.h);
      gr.addColorStop(0, dark ? '#34373b' : '#e4ddcc'); gr.addColorStop(1, dark ? '#222427' : '#c9c0ac');
      K.rr(g, m.x, m.y, m.w, m.h, Math.min(16, m.bez * 1.6)); g.fillStyle = gr; g.fill();
      g.lineWidth = on ? 3 : 1; g.strokeStyle = on ? col.accent : (dark ? '#4a4e53' : '#a99f8a'); K.rr(g, m.x + (on ? 1.5 : 0.5), m.y + (on ? 1.5 : 0.5), m.w - (on ? 3 : 1), m.h - (on ? 3 : 1), Math.min(16, m.bez * 1.6)); g.stroke();
      // the glass
      K.rr(g, m.sx, m.sy, m.sw, m.sh, Math.min(14, m.sw * 0.06)); g.fillStyle = ph.bg; g.fill();
      g.save(); g.beginPath(); g.rect(m.sx, m.sy, m.sw, m.sh); g.clip();
      // the line at the top: what this screen does
      const fs = 12, inx = Math.max(12, m.sw * 0.04), ty = m.sy + 12;
      g.font = '700 ' + fs + 'px ' + MONO; g.textBaseline = 'middle';
      let what, hot = false;
      if (s.fail && s.fail.r === r) { what = 'CAUGHT'; hot = true; }
      else if (a.out >= 0) what = '$ OUT';
      else if (v.wind) what = v.wind < 0 ? '◀◀' : '▶▶';
      else if (on) { what = 'REC'; hot = true; }
      else what = tapes[r].length > v.b ? 'PLAY' : tapes[r].length ? 'END' : '';
      g.textAlign = 'right'; g.fillStyle = hot ? ph.hi : ph.mid;
      if (on && what === 'REC') { g.fillStyle = '#ff4b3a'; g.beginPath(); g.arc(m.sx + m.sw - inx - g.measureText('REC').width - 9, ty, 4, 0, 7); g.fill(); g.fillStyle = ph.hi; }
      g.fillText(what, m.sx + m.sw - inx, ty);
      g.textAlign = 'left'; g.fillStyle = on ? ph.on : ph.lo;
      g.fillText(on ? 'YOU' : tapes[r].length ? 'GHOST' : '', m.sx + inx, ty);
      g.save(); g.translate(ox, oy);
      room(g, ph, m, R, r, v);
      g.restore();
      // rewinding: rolling bars over the glass
      if (v.wind) { g.fillStyle = K.alpha(ph.on, 0.07); const off = (flick * 900 * v.wind) % 40; for (let y = m.sy - 40 + off; y < m.sy + m.sh; y += 40) g.fillRect(m.sx, y, m.sw, 14); }
      if (!on && !ended) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(m.sx, m.sy, m.sw, m.sh); }
      g.restore();
    }

    // the room in characters
    function room(g, ph, m, R, r, v) {
      const c = m.s, ox = m.gx, oy = m.gy, s = v.s, from = v.from, k = v.k, fnt = (wt, f) => wt + ' ' + Math.round(c * f) + 'px ' + MONO;
      const X = i => ox + (i % R.w) * c, Y = i => oy + (i / R.w | 0) * c, cx = i => X(i) + c / 2, cy = i => Y(i) + c / 2;
      const txt = (t, i, color, f, wt) => { g.font = fnt(wt || '700', f || 0.78); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cx(i), cy(i) + c * 0.04); };
      const wallish = i => i >= 0 && R.kind[i] === T.WALL;
      const cell = (x, y) => (x < 0 || y < 0 || x >= R.w || y >= R.h ? -1 : y * R.w + x);
      const edge = i => { const x = i % R.w, y = i / R.w | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = cell(x + dx, y + dy); if (j >= 0 && R.kind[j] !== T.WALL) return true; } return false; };
      // walls: double lines, only where they face the room
      const segs = [], pillars = [];
      for (let i = 0; i < R.n; i++) {
        if (!wallish(i) || !edge(i)) continue;
        let any = false;
        // a piece of wall between two wall cells only where it faces the room (not across a thick wall)
        const x0 = i % R.w, y0 = i / R.w | 0, open = (x, y) => { const q = cell(x, y); return q >= 0 && R.kind[q] !== T.WALL; };
        [[1, 0], [0, 1]].forEach(([dx, dy]) => { const j = cell(x0 + dx, y0 + dy); if (j >= 0 && wallish(j) && edge(j)) { any = true; if (dx ? open(x0, y0 - 1) || open(x0 + 1, y0 - 1) || open(x0, y0 + 1) || open(x0 + 1, y0 + 1) : open(x0 - 1, y0) || open(x0 + 1, y0) || open(x0 - 1, y0 + 1) || open(x0 + 1, y0 + 1)) segs.push([cx(i), cy(i), cx(j), cy(j)]); } });
        [[-1, 0], [0, -1]].forEach(([dx, dy]) => { const j = cell(i % R.w + dx, (i / R.w | 0) + dy); if (j >= 0 && wallish(j) && edge(j)) any = true; });
        if (!any) pillars.push(i);
      }
      const ww = Math.max(4, c * 0.34), lw = Math.max(1.1, c * 0.075);
      g.lineCap = 'square'; g.lineJoin = 'miter';
      g.beginPath(); segs.forEach(q => { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); });
      g.strokeStyle = ph.lo; g.lineWidth = ww; g.stroke();
      g.strokeStyle = ph.bg; g.lineWidth = ww - 2 * lw; g.stroke();
      pillars.forEach(i => { const q = c * 0.2; g.strokeStyle = ph.lo; g.lineWidth = lw; g.strokeRect(cx(i) - q, cy(i) - q, 2 * q, 2 * q); });
      // the ghost's way: where it will be, beat by beat, while its tape lasts
      const ghost = r !== act && tapes[r].length > v.b && s.av[r].out < 0;
      const way = new Map();
      if (ghost) {
        let prev = s.av[r].p;
        for (let j = v.b + 1; j <= Math.min(tapes[r].length, v.b + 24) && j < sim.length; j++) {
          const q = sim[j].av[r]; if (q.out >= 0) break;
          const e = way.get(q.p); if (e) e.n++; else way.set(q.p, { j: j - v.b, n: 1, use: R.kind[q.p] === T.PLATE || R.kind[q.p] === T.TOGGLE || R.kind[q.p] === T.CONSOLE || R.kind[q.p] === T.SLOT });
          prev = q.p;
        }
        way.end = prev;
      }
      // the floor and what is fixed in it
      const pw = s.pw, faint = ph.faint, fore = P.diff < 2;
      for (let i = 0; i < R.n; i++) {
        const t = R.kind[i];
        if (t === T.WALL) continue;
        const x = X(i), y = Y(i);
        if (t === T.FLOOR) { const d = Math.max(1.5, c * 0.08); g.fillStyle = faint; g.fillRect(cx(i) - d / 2, cy(i) - d / 2, d, d); }
        else if (t === T.EXIT) txt('$', i, ph.on, 0.84);
        else if (t === T.PLATE) {
          const down = here(s, r, i);
          g.fillStyle = down ? ph.on : ph.lo; g.fillRect(x + c * 0.14, y + c * 0.76, c * 0.72, Math.max(2, c * (down ? 0.13 : 0.08)));
          if (!down) txt(name(R.ch[i]), i, ph.mid, 0.62);
        } else if (t === T.GATE || t === T.CLOCK) {
          const op = isOpen(lv, s, r, i), d = R.doors[R.door[i]];
          const label = d.clock ? String(clockLeft(d, s.t)) : name(d.need).toUpperCase();
          if (!op) { g.fillStyle = ph.mid; g.fillRect(x + 1, y + 1, c - 2, c - 2); txt(label, i, ph.bg, 0.64); if (d.inv) { g.fillStyle = ph.bg; g.fillRect(x + c * 0.22, y + c * 0.14, c * 0.56, Math.max(1.5, c * 0.07)); } }
          else { bracket(g, x, y, c, ph.lo); txt(label, i, ph.lo, 0.5); if (d.inv) { g.fillStyle = ph.lo; g.fillRect(x + c * 0.3, y + c * 0.22, c * 0.4, Math.max(1, c * 0.05)); } }
          // when it will change, if you stand still
          if (fore && !d.clock) {
            const bit = 1 << R.door[i];
            for (let q = 1; q <= 9; q++) { const z = sim[v.b + q]; if (!z) break; if (!!(z.op[r] & bit) !== op) { g.font = fnt('800', 0.34); g.textAlign = 'center'; g.fillStyle = op ? ph.mid : ph.hi; g.fillText(String(q), x + c * 0.84, y + c * 0.18); break; } }
          }
        } else if (t === T.ONE) chev(g, cx(i), cy(i), c * 0.2, R.arg[i], ph.mid);
        else if (t === T.ICE) { g.strokeStyle = faint; g.lineWidth = Math.max(1, c * 0.06); g.beginPath(); for (let q = -1; q <= 1; q++) { g.moveTo(x + c * (0.25 + q * 0.28), y + c * 0.78); g.lineTo(x + c * (0.5 + q * 0.28), y + c * 0.22); } g.stroke(); }
        else if (t === T.TOGGLE) { const onn = !!(s.tg & R.ch[i]); g.strokeStyle = ph.mid; g.lineWidth = Math.max(1, c * 0.06); g.strokeRect(x + c * 0.18, y + c * 0.62, c * 0.64, c * 0.22); g.fillStyle = onn ? ph.on : ph.lo; g.fillRect(x + c * (onn ? 0.5 : 0.18), y + c * 0.62, c * 0.32, c * 0.22); txt(name(R.ch[i]), i, onn ? ph.hi : ph.mid, 0.5); }
        else if (t === T.SLOT) { g.strokeStyle = ph.mid; g.lineWidth = Math.max(1.2, c * 0.07); g.strokeRect(x + c * 0.14, y + c * 0.4, c * 0.72, c * 0.22); g.fillStyle = ph.lo; g.fillRect(x + c * 0.22, y + c * 0.48, c * 0.56, Math.max(1, c * 0.06)); }
        else if (t === T.LOCK) { if (!s.ul[r].includes(i)) { g.fillStyle = ph.mid; g.fillRect(x + 1, y + 1, c - 2, c - 2); g.fillStyle = ph.bg; g.beginPath(); g.arc(cx(i), cy(i) - c * 0.08, c * 0.11, 0, 7); g.fill(); g.fillRect(cx(i) - c * 0.05, cy(i) - c * 0.05, c * 0.1, c * 0.24); } else bracket(g, x, y, c, ph.lo); }
        else if (t === T.CONSOLE) { const hot = !!(s.la & R.ch[i]); g.strokeStyle = hot ? ph.on : ph.mid; g.lineWidth = Math.max(1.2, c * 0.07); g.strokeRect(x + c * 0.16, y + c * 0.26, c * 0.68, c * 0.46); g.fillStyle = hot ? ph.on : ph.lo; for (let q = 0; q < 3; q++) g.fillRect(x + c * (0.26 + q * 0.18), y + c * 0.62, c * 0.1, c * 0.06); g.fillRect(x + c * 0.26, y + c * 0.36, c * (hot ? 0.48 : 0.24), c * 0.08); }
      }
      // the ghost's way on the floor: dots that fade, a ring where it waits, a notch where it uses something
      if (ghost) {
        way.forEach((e, i) => {
          if (i === s.av[r].p && e.j > 1 && e.n === 1) return;
          const al = K.clamp(1 - e.j / 16, 0.3, 0.95);
          g.globalAlpha = al; g.fillStyle = ph.on; g.strokeStyle = ph.on;
          if (e.n > 1 || e.use) { g.lineWidth = Math.max(1.2, c * 0.06); g.beginPath(); g.arc(cx(i), cy(i), c * 0.3, 0, 7); g.stroke(); if (e.n > 1) { g.font = fnt('800', 0.3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + e.n, cx(i), Y(i) + c * 0.12); } }
          else { const d = Math.max(3, c * 0.15); g.beginPath(); g.arc(cx(i), cy(i), d / 2, 0, 7); g.fill(); }
          g.globalAlpha = 1;
        });
        if (way.end != null) { g.fillStyle = K.alpha(ph.on, 0.5); g.fillRect(X(way.end) + c * 0.2, Y(way.end) + c * 0.86, c * 0.6, Math.max(2, c * 0.07)); }
      }
      // things that move: keys, crates, guards, the @
      s.it[r].forEach(i => keyGlyph(g, cx(i), cy(i), c, ph.on));
      const glideTo = (p0, p1, f) => f(X(p0) + (X(p1) - X(p0)) * k, Y(p0) + (Y(p1) - Y(p0)) * k);
      s.cr[r].forEach((p, j) => glideTo(from.cr[r][j] == null ? p : from.cr[r][j], p, (x, y) => { g.strokeStyle = ph.on; g.lineWidth = Math.max(1.4, c * 0.08); g.strokeRect(x + c * 0.16, y + c * 0.16, c * 0.68, c * 0.68); g.beginPath(); g.moveTo(x + c * 0.16, y + c * 0.16); g.lineTo(x + c * 0.84, y + c * 0.84); g.moveTo(x + c * 0.84, y + c * 0.16); g.lineTo(x + c * 0.16, y + c * 0.84); g.stroke(); }));
      s.gu[r].forEach((gd, j) => glideTo(from.gu[r][j] ? from.gu[r][j][0] : gd[0], gd[0], (x, y) => { g.font = fnt('800', 0.86); g.fillStyle = ph.hi; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('&', x + c / 2, y + c * 0.54); chev(g, x + c / 2 + DX[gd[1]] * c * 0.42, y + c / 2 + DY[gd[1]] * c * 0.42, c * 0.09, gd[1], ph.mid); }));
      const a = s.av[r], a0 = from.av[r];
      if (a.out < 0 || (a0.out < 0 && k < 1)) {
        const p0 = a0.out < 0 ? a0.p : a.p, p1 = a.out < 0 ? a.p : a0.p;
        let x = X(p0) + (X(p1) - X(p0)) * k, y = Y(p0) + (Y(p1) - Y(p0)) * k;
        const dead = s.fail && s.fail.r === r, me = r === act;
        if (dead) { g.fillStyle = ph.hi; g.fillRect(x + 1, y + 1, c - 2, c - 2); }
        g.font = fnt('800', 0.88); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (!me && !dead && !tapes[r].length) g.globalAlpha = 0.55;
        else if (!me && !dead) {
          // a ghost: it shimmers, a faint second image beside it
          const j = K.still() ? 0 : Math.sin(flick * 23 + r) * c * 0.04;
          g.globalAlpha = 0.35; g.fillStyle = ph.mid; g.fillText('@', x + c / 2 - j - c * 0.06, y + c * 0.54);
          g.globalAlpha = 0.8 + 0.15 * Math.sin(flick * 9); x += j;
        }
        g.fillStyle = dead ? ph.bg : me ? ph.hi : ph.on;
        if (a.out >= 0) g.globalAlpha = 1 - k;
        g.fillText(dead ? 'X' : '@', x + c / 2, y + c * 0.54); g.globalAlpha = 1;
        if (a.k) keyGlyph(g, x + c * 0.84, y + c * 0.18, c * 0.5, ph.hi);
      }
    }
    const here = (s, r, i) => (s.av[r].out < 0 && s.av[r].p === i) || s.cr[r].includes(i) || guardAt(s, r, i) >= 0;
    function clockLeft(d, t) { const [p, o, f] = d.clock, q = (t + f) % p; return q < o ? o - q : p - q; }
    const name = b => { const i = b ? Math.log2(b & -b) : 0, n = lv.names[i] || '?'; return n === 'z' ? '=' : n; };
    function bracket(g, x, y, c, color) { const q = c * 0.22; g.strokeStyle = color; g.lineWidth = Math.max(1, c * 0.06); g.beginPath(); g.moveTo(x + 2, y + 2 + q); g.lineTo(x + 2, y + 2); g.lineTo(x + 2 + q, y + 2); g.moveTo(x + c - 2 - q, y + 2); g.lineTo(x + c - 2, y + 2); g.lineTo(x + c - 2, y + 2 + q); g.moveTo(x + c - 2, y + c - 2 - q); g.lineTo(x + c - 2, y + c - 2); g.lineTo(x + c - 2 - q, y + c - 2); g.moveTo(x + 2 + q, y + c - 2); g.lineTo(x + 2, y + c - 2); g.lineTo(x + 2, y + c - 2 - q); g.stroke(); }
    function chev(g, x, y, q, d, color) { g.strokeStyle = color; g.lineWidth = Math.max(1.4, q * 0.45); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const fx = DX[d], fy = DY[d], px = -fy, py = fx; g.moveTo(x - fx * q + px * q, y - fy * q + py * q); g.lineTo(x + fx * q, y + fy * q); g.lineTo(x - fx * q - px * q, y - fy * q - py * q); g.stroke(); }
    function keyGlyph(g, x, y, c, color) { g.strokeStyle = color; g.lineWidth = Math.max(1.3, c * 0.08); g.beginPath(); g.arc(x - c * 0.14, y, c * 0.13, 0, 7); g.moveTo(x - c * 0.01, y); g.lineTo(x + c * 0.28, y); g.moveTo(x + c * 0.2, y); g.lineTo(x + c * 0.2, y + c * 0.12); g.stroke(); }
    // a burst of characters from a cell (or the whole screen)
    function burst(r, p, n) {
      if (K.still() || !M[r]) return;
      const m = M[r], R = lv.rooms[r], c = m.s;
      const x0 = p >= 0 ? m.gx + (p % R.w + 0.5) * c : m.sx + m.sw / 2, y0 = p >= 0 ? m.gy + ((p / R.w | 0) + 0.5) * c : m.sy + m.sh / 2;
      for (let i = 0; i < n; i++) {
        const an = Math.random() * Math.PI * 2, sp = (p >= 0 ? 80 : 140) + Math.random() * 220;
        parts.push({ x: p >= 0 ? x0 : m.sx + Math.random() * m.sw, y: p >= 0 ? y0 : y0 + (Math.random() - 0.5) * m.sh * 0.6, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 120, ch: BITS[Math.random() * BITS.length | 0], size: Math.max(10, c * (0.4 + Math.random() * 0.4)), life: 0.6 + Math.random() * 0.5, max: 1.1 });
      }
      Lp.start();
    }
    function sparks(r, i, opened) {
      if (K.still() || !M[r]) return;
      const m = M[r], R = lv.rooms[r], c = m.s, x0 = m.gx + (i % R.w + 0.5) * c, y0 = m.gy + ((i / R.w | 0) + 0.5) * c;
      for (let q = 0; q < (opened ? 7 : 5); q++) { const an = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 160; parts.push({ x: x0, y: y0, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 60, ch: opened ? '*' : '+', size: Math.max(9, c * 0.36), life: 0.35 + Math.random() * 0.25, max: 0.6 }); }
    }

    // ---- hands on the glass: swipe to step (hold to keep going), tap to wait, tap the other room to play it
    let hand = null;
    const HOLD = 260, REP = 140, FAR = 16;
    function roomAt(x, y) { return M.findIndex(m => x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h); }
    function onDown(p) {
      if (!lv) return;
      sound.wake();
      if (sweep) endSweep();
      hand = { x: p.x, y: p.y, ax: p.x, ay: p.y, r: roomAt(p.x, p.y), d: null, n: 0, t0: performance.now(), rep: 0 };
      hand.rep = F.later(function hold() { if (!hand) return; if (!hand.d && hand.r === act) { hand.waits = true; press('W'); hand.rep = F.later(hold, 220); } }, 450);
    }
    function onMove(p) {
      if (!hand) return;
      const dx = p.x - hand.ax, dy = p.y - hand.ay, far = Math.max(Math.abs(dx), Math.abs(dy));
      if (far < FAR) return;
      const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
      hand.ax = p.x; hand.ay = p.y;
      if (d === hand.d) return;                       // the same way on: held, it repeats by itself
      F.stop(hand.rep); hand.n++;
      press(d);
      hand.d = d;
      // held where it is: it goes on
      hand.rep = F.later(function again() { if (!hand || !hand.d) return; press(hand.d); hand.rep = F.later(again, REP); }, HOLD);
    }
    function onUp(p) {
      if (!hand) return;
      const h = hand; hand = null; F.stop(h.rep);
      if (h.d || h.waits) return;
      if (Math.max(Math.abs(p.x - h.x), Math.abs(p.y - h.y)) > FAR) return;
      if (ended && nextUp) { nextUp(); return; }
      if (h.r >= 0 && h.r !== act) touchRoom(h.r); else press('W');
    }
    [cv, glc].forEach(el => F.off(K.drag(el, { down: onDown, move: onMove, up: onUp, cancel: () => { if (hand) F.stop(hand.rep); hand = null; } })));
    F.acts({ undo, rew: rewind });
    // a button held: it goes on
    ['undo'].forEach(a => { const b = F.q('[data-act="' + a + '"]'); let t = 0; F.on(b, 'pointerdown', () => { t = F.later(function rep() { undo(); t = F.later(rep, 110); }, 420); }); F.on(b, 'pointerup pointercancel pointerleave', () => F.stop(t)); });

    F.peek = () => ({ id: def && def.id, mode, act, now: lv ? now() : 0, tapes: tapes.slice(), won: !!(lv && sim.length && sim[sim.length - 1].won && S().won), fail: lv && S().fail, ended, rooms: lv ? lv.rooms.length : 0, M: M.map(m => [m.x, m.y, m.w, m.h, m.gx, m.gy, m.s]), out: lv ? S().av.map(a => a.out >= 0) : [], pos: lv ? S().av.map(a => a.p) : [], rush: rush && { solved: rush.solved, left: rush.left }, sol: def && def.sol, par: def && def.par });
    F.go = id => { if (byId[id]) { F.unsheet(); begin(byId[id]); } };
    F.key = k => press(k); F.room = r => touchRoom(r); F.undo = () => undo();
    F.rush = () => rushStart();
    F.daily = () => daily();

    // ---- go on where it was left
    const kept = P.save && typeof P.save === 'object' ? P.save : null;
    const cur = byId[P.cur] && reachable(byId[P.cur]) ? byId[P.cur] : levels[firstOpen()];
    mode = 'level'; load(cur, kept);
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
  // ---- sounds made on the spot: key clacks, relays, the hum of the room and the whir of the tape
  function makeSound(F, P) {
    let hum = null, noise = null;
    const ac = () => (F.soundOn ? K.audio() : null);
    const buf = a => { if (!noise) { noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
    function burst(freq, q, dur, loud, after, to) {
      const a = ac(); if (!a) return;
      try {
        const t = a.currentTime + (after || 0) + 0.003, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        s.buffer = buf(a); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
        g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function tone(fr, dur, loud, type, after, to) {
      const a = ac(); if (!a) return;
      try { const t = a.currentTime + (after || 0) + 0.003, o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02); } catch (e) {}
    }
    const X = {
      wake() { if (F.soundOn) { K.audio(); X.amb(true); } },
      // a key: its pitch climbs with a run of steps
      step(n) { burst(3000 + n * 160 + Math.random() * 300, 2.4, 0.035, 0.22); tone(330 * Math.pow(1.06, n), 0.04, 0.018, 'square'); },
      tick() { burst(4200, 4, 0.02, 0.12); },
      click() { burst(2600, 3, 0.025, 0.18); },
      bump() { burst(260, 1.4, 0.07, 0.3); },
      slam() { burst(160, 1.1, 0.09, 0.45); burst(1900, 5, 0.03, 0.2, 0.015); },
      logout() { tone(880, 0.07, 0.04); tone(660, 0.1, 0.04, 'square', 0.08); },
      carrier() { tone(2100, 0.16, 0.035); tone(1300, 0.3, 0.035, 'square', 0.16, 260); burst(900, 0.8, 0.25, 0.25); },
      whir(dur, back) { burst(back ? 5200 : 1400, 1.2, dur, 0.22, 0, back ? 900 : 5000); tone(back ? 900 : 300, dur, 0.012, 'sawtooth', 0, back ? 200 : 1200); },
      coin() { tone(988, 0.06, 0.04); tone(1319, 0.12, 0.04, 'square', 0.06); },
      lose() { tone(392, 0.12, 0.04); tone(330, 0.12, 0.04, 'square', 0.12); tone(262, 0.25, 0.04, 'square', 0.24); },
      win() { [0, 0.08, 0.16, 0.26].forEach((d, i) => tone([523, 659, 784, 1047][i], 0.12, 0.035, 'square', d)); },
      amb(on, gone) {
        const a = F.soundOn && P.amb && on && !gone ? K.audio() : null;
        if (!a) { if (hum) try { hum.g.gain.setTargetAtTime(0.0001, hum.a.currentTime, 0.05); hum.stop(); } catch (e) {} hum = null; return; }
        if (hum) return;
        try {
          const g = a.createGain(); g.gain.value = 0.0001; g.connect(a.destination);
          const o1 = a.createOscillator(), o2 = a.createOscillator(); o1.frequency.value = 120; o2.frequency.value = 180; o2.type = 'triangle';
          const g2 = a.createGain(); g2.gain.value = 0.4; o1.connect(g); o2.connect(g2); g2.connect(g); o1.start(); o2.start();
          g.gain.setTargetAtTime(0.01, a.currentTime, 0.4);
          hum = { a, g, stop: () => { o1.stop(a.currentTime + 0.3); o2.stop(a.currentTime + 0.3); } };
        } catch (e) { hum = null; }
      }
    };
    return X;
  }

  Cade.registerWidget({
    name: 'Ghost Keys',
    description: 'Walk one room to its exit, then play the next beside your own ghost: plates in one room open gates in the other',
    icon: '👻',
    tags: 'game,puzzle,ascii,terminal,time,ghost,replay,loop,crt,retro,levels,daily,rush',
    open
  });
})();
