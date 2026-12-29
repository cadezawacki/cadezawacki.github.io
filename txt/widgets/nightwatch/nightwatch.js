/* Night Watch — a museum at night seen from above. Record a guard's patrol and send it to a friend, who tries to steal
 * the exhibit against your flashlight; you both get the replay. Alone: six houses of jobs, as the thief and as the guard.
 * Positions are in quarter tiles, time in ticks of 0.1 s. Sight is a cone with a true line of sight, tested with
 * integers only, so that two devices agree about a link. The solver searches space and time for the gap in a patrol.
 * Rules, tapes, links and solver need no page: node txt/widgets/nightwatch/nightwatch.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const ID = 'nightwatch';
  const Q = 4, NDIR = 64, PRINT = 40, MAXTAPE = 400, MAXLOOP = 460, TICK = 100;
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const B64I = {}; for (let i = 0; i < 64; i++) B64I[B64[i]] = i;
  // directions: integer vectors (x256), the same on every device
  const DX = [], DY = [];
  for (let a = 0; a < NDIR; a++) { DX.push(Math.round(Math.cos(a * Math.PI / 32) * 256)); DY.push(Math.round(Math.sin(a * Math.PI / 32) * 256)); }
  const cos2 = deg => Math.round(Math.pow(Math.cos(deg * Math.PI / 180), 2) * 1e6);
  const wrap = a => ((a % NDIR) + NDIR) % NDIR;
  const turn = (a, b) => { let d = wrap(b - a); if (d > 32) d -= 64; return d; };     // shortest way from a to b
  const STEPDIR = { '1,0': 0, '1,1': 8, '0,1': 16, '-1,1': 24, '-1,0': 32, '-1,-1': 40, '0,-1': 48, '1,-1': 56 };
  const dirOf = (sx, sy) => STEPDIR[Math.sign(sx) + ',' + Math.sign(sy)];
  const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

  // How hard: the thief's side (heists) and the guard's side (when you are the guard the light is yours).
  const DIFF = [
    { name: 'Relaxed', half: 22, range: 22, forgive: 3, gHalf: 34, gRange: 28 },
    { name: 'Normal', half: 26, range: 24, forgive: 1, gHalf: 31, gRange: 26 },
    { name: 'Hard', half: 30, range: 26, forgive: 0, gHalf: 28, gRange: 24 }];
  // the proofs: heists are solved against the widest light there is, guard jobs need the narrowest
  const PROOF = { half: 30, range: 26 }, ROBUST = { half: 34, range: 28 }, GPROOF = { half: 28, range: 24 };
  const guardCone = diff => ({ half: DIFF[diff].gHalf, range: DIFF[diff].gRange });
  const cone = c => ({ half: c.half, range: c.range, r2: c.range * c.range, c2: cos2(c.half) });
  const CAM = { r2: 24 * 24, c2: cos2(16) }, LAMP_R2 = 12 * 12, LAMP_SEE2 = 40 * 40, DOG_R2 = 7 * 7, BUMP2 = 4;

  // =========================================================================
  // Maps: 21 × 13 tiles of text
  // =========================================================================
  //  # wall  A wall with a painting  = wall with a window  . parquet  , marble  ~ carpet  : dusty floor
  //  P plinth  X the exhibit (a plinth)  b bench (stops feet, not eyes)  D door  g guard room  G the guard's start
  //  E the way in and out  L lamp (lit)  l lamp (dark)
  const FLOOR = { '.': 0, ',': 1, '~': 2, ':': 3, g: 4, G: 4, E: 0, D: 0, L: 0, l: 0 };
  const NOISE = [12, 18, 6, 10, 12];                  // how far running is heard, by floor (quarter tiles)
  function parseMap(m) {
    const rows = m.rows, h = rows.length, w = rows[0].length, n = w * h;
    const M = { id: m.id, name: m.name, house: m.house, w, h, n, rows, walk: new Uint8Array(n), block: new Uint8Array(n), floor: new Uint8Array(n), room: new Uint8Array(n),
      doors: [], doorAt: new Int16Array(n).fill(-1), lamps: [], art: [], win: [], plinths: [], benches: [], dust: [], guard: null, en: null, ex: null };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x], k = y * w + x;
      if (c === '#' || c === 'A' || c === '=') { M.block[k] = 1; if (c === 'A') M.art.push([x, y]); if (c === '=') M.win.push([x, y]); continue; }
      if (c === 'P' || c === 'X') { M.block[k] = 1; M.plinths.push([x, y]); if (c === 'X') M.ex = [x, y]; continue; }
      if (c === 'b') { M.benches.push([x, y]); continue; }
      M.walk[k] = 1; M.floor[k] = FLOOR[c] == null ? 0 : FLOOR[c];
      if (c === 'g' || c === 'G') M.room[k] = 1;
      if (c === 'G') M.guard = [x, y];
      if (c === 'E') M.en = [x, y];
      if (c === 'D') { M.doorAt[k] = M.doors.length; M.doors.push([x, y]); }
      if (c === 'L' || c === 'l') M.lamps.push([x, y, c === 'L' ? 1 : 0]);
      if (c === ':') M.dust.push(k);
    }
    return M;
  }
  const tileOf = (M, x, y) => (y >> 2) * M.w + (x >> 2);
  const center = v => v * Q + 2;

  // =========================================================================
  // Tapes. A tape is the guard's patrol: a place and a direction for every tick, and what was switched when.
  // =========================================================================
  // events: [tick, 'd', door] | [tick, 'l'] | [tick, 'a', x, y] (the alarm mat, laid where the guard stands)
  function makeTape(x, y, a, ev) {
    const T = { x: Int16Array.from(x), y: Int16Array.from(y), a: Uint8Array.from(a), L: x.length, ev: ev || [], doorT: {}, lampT: [], alarm: null };
    T.ev.forEach(e => { if (e[1] === 'd') (T.doorT[e[2]] = T.doorT[e[2]] || []).push(e[0]); else if (e[1] === 'l') T.lampT.push(e[0]); else if (e[1] === 'a' && !T.alarm) T.alarm = { t: e[0], x: e[2], y: e[3] }; });
    return T;
  }
  // guard body: like the thief's, a box of 3 × 3 quarters
  function freeAt(M, closed, x, y) {
    if (x < 1 || y < 1 || x > M.w * Q - 2 || y > M.h * Q - 2) return false;
    for (let ty = (y - 1) >> 2; ty <= (y + 1) >> 2; ty++) for (let tx = (x - 1) >> 2; tx <= (x + 1) >> 2; tx++) {
      const k = ty * M.w + tx;
      if (!M.walk[k] || (closed && M.doorAt[k] >= 0 && closed[M.doorAt[k]])) return false;
    }
    return true;
  }
  // a step of one quarter at most per axis, sliding along walls → [x, y]
  function slide(M, closed, x, y, sx, sy) {
    if ((sx || sy) && freeAt(M, closed, x + sx, y + sy)) return [x + sx, y + sy];
    if (sx && freeAt(M, closed, x + sx, y)) return [x + sx, y];
    if (sy && freeAt(M, closed, x, y + sy)) return [x, y + sy];
    return [x, y];
  }

  // The way between two tiles for a guard who walks it (tile by tile, also diagonally where both corners are free)
  function route(M, closed, a, b) {
    const n = M.n, prev = new Int32Array(n).fill(-1), s = a[1] * M.w + a[0], z = b[1] * M.w + b[0];
    const ok = k => M.walk[k] && !(closed && M.doorAt[k] >= 0 && closed[M.doorAt[k]]);
    if (!ok(s) || !ok(z)) return null;
    const qu = [s]; prev[s] = s;
    for (let i = 0; i < qu.length; i++) {
      const k = qu[i]; if (k === z) break;
      const x = k % M.w, y = (k / M.w) | 0;
      for (let d = 0; d < 8; d++) {
        const dx = [1, 0, -1, 0, 1, -1, -1, 1][d], dy = [0, 1, 0, -1, 1, 1, -1, -1][d], nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= M.w || ny >= M.h) continue;
        const j = ny * M.w + nx;
        if (prev[j] >= 0 || !ok(j)) continue;
        if (dx && dy && (!ok(y * M.w + nx) || !ok(ny * M.w + x))) continue;
        prev[j] = k; qu.push(j);
      }
    }
    if (prev[z] < 0) return null;
    const out = []; for (let k = z; k !== s; k = prev[k]) out.push([k % M.w, (k / M.w) | 0]);
    return out.reverse();
  }

  // A guard's script → tape. steps: [x, y] walk there looking ahead · [x, y, 1] walk there sweeping the light
  //   ['w', ticks, dir, spread?] wait, looking (scanning to both sides by spread) · ['d', door] · ['l'] lamp · ['a'] alarm here
  // At the end the guard walks back to the start, so that the tape loops.
  function compile(M, sc) {
    const X = [], Y = [], A = [], ev = [], closed = new Uint8Array(M.doors.length);
    const start = sc.at || M.guard;
    let x = center(start[0]), y = center(start[1]), a = sc.a == null ? 0 : sc.a, t = 0;
    const put = () => { X.push(x); Y.push(y); A.push(a); t++; };
    const aim = (want, max) => { const d = turn(a, want); a = wrap(a + K.clamp(d, -(max || 2), max || 2)); };
    put();
    const walkTo = (tx, ty, sweep) => {
      const r = route(M, closed, [x >> 2, y >> 2], [tx, ty]);
      if (!r) throw new Error('no way to ' + tx + ',' + ty + ' in ' + M.id);
      r.forEach(p => {
        const cx = center(p[0]), cy = center(p[1]), d = dirOf(cx - x, cy - y);
        while (x !== cx || y !== cy) {
          x += sgn(cx - x); y += sgn(cy - y);
          const ph = t % 32, tri = ph < 16 ? ph - 8 : 24 - ph;
          aim(sweep ? wrap(d + tri * 2) : d); put();
        }
      });
    };
    (sc.steps || []).forEach(s => {
      if (s[0] === 'w') { const n = s[1], d = s[2], sp = s[3] || 0; for (let i = 0; i < n; i++) { const ph = t % 40, tri = ph < 20 ? ph - 10 : 30 - ph; aim(sp ? wrap(d + Math.round(tri * sp / 10)) : d); put(); } }
      else if (s[0] === 'd') { closed[s[1]] ^= 1; ev.push([t - 1, 'd', s[1]]); }
      else if (s[0] === 'l') ev.push([t - 1, 'l']);
      else if (s[0] === 'a') ev.push([t - 1, 'a', x >> 2, y >> 2]);
      else walkTo(s[0], s[1], s[2]);
    });
    if (sc.once) return makeTape(X, Y, A, ev);        // a rival: does not come back
    // home: the doors open again in the guard room (the switchboard), so walk back with them as they are
    walkTo(start[0], start[1], 0);
    const a0 = sc.a == null ? 0 : sc.a;
    while (a !== a0) { aim(a0); put(); }
    return makeTape(X, Y, A, ev);
  }

  // ---- A tape in a link: base64url, one sign per tick (dx, dy, turn), runs of the same sign counted, events between
  const enc = n => B64[n], dec = c => (c in B64I ? B64I[c] : -1);
  function packTape(T) {
    let s = enc(T.x[0] >> 6) + enc(T.x[0] & 63) + enc(T.y[0] >> 6) + enc(T.y[0] & 63) + enc(T.a[0]);
    const evAt = {}; T.ev.forEach(e => { (evAt[e[0]] = evAt[e[0]] || []).push(e); });
    const evStr = i => (evAt[i] || []).map(e => enc(62) + (e[1] === 'd' ? enc(e[2]) : e[1] === 'l' ? enc(60) : enc(61))).join('');
    let last = -1, run = 0;
    const flush = () => { while (run > 0) { const r = Math.min(run, 17); s += enc(44 + r); run -= r; } };
    s += evStr(0);
    for (let i = 1; i < T.L; i++) {
      const dx = T.x[i] - T.x[i - 1], dy = T.y[i] - T.y[i - 1], da = turn(T.a[i - 1], T.a[i]);
      const sym = ((dy + 1) * 3 + (dx + 1)) * 5 + (da + 2);
      if (sym === last && !evAt[i - 1]) run++;
      else { flush(); s += enc(sym); last = sym; }
      if (evAt[i]) { flush(); s += evStr(i); last = -1; }
    }
    flush();
    return s;
  }
  // → tape, or null when it is not a tape a guard could have walked on that map
  // room: where it must begin (the guard room by default; false: anywhere)
  function unpackTape(M, s, room) {
    if (room == null) room = M.room;
    if (typeof s !== 'string' || s.length < 6 || s.length > 1400) return null;
    const v = [...s].map(dec); if (v.some(n => n < 0)) return null;
    let x = v[0] * 64 + v[1], y = v[2] * 64 + v[3], a = v[4];
    if (a >= NDIR || !freeAt(M, null, x, y) || (room && !room[tileOf(M, x, y)])) return null;
    const X = [x], Y = [y], A = [a], ev = [];
    let last = -1, alarm = 0;
    for (let i = 5; i < v.length; i++) {
      const c = v[i];
      if (c === 62) {
        const e = v[++i]; if (e == null) return null;
        if (e === 60) ev.push([X.length - 1, 'l']);
        else if (e === 61) { if (alarm++) return null; ev.push([X.length - 1, 'a', x >> 2, y >> 2]); }
        else if (e < M.doors.length) ev.push([X.length - 1, 'd', e]);
        else return null;
        last = -1; continue;
      }
      let times = 1, sym = c;
      if (c >= 45 && c <= 61) { if (last < 0) return null; times = c - 44; sym = last; }
      else if (c > 44) return null;
      for (let r = 0; r < times; r++) {
        const da = (sym % 5) - 2, m = (sym / 5) | 0, dx = (m % 3) - 1, dy = ((m / 3) | 0) - 1;
        x += dx; y += dy; a = wrap(a + da);
        X.push(x); Y.push(y); A.push(a);
        if (X.length > MAXLOOP) return null;
      }
      last = sym;
    }
    const T = makeTape(X, Y, A, ev);
    return checkTape(M, T, room || { [tileOf(M, X[0], Y[0])]: 1 }) ? null : T;
  }
  // What is wrong with a tape (null: nothing). A guard walks where a guard can, ends where it began.
  function checkTape(M, T, room) {
    room = room || M.room;
    if (T.L < 20) return 'short';
    if (T.L > MAXLOOP) return 'long';
    const closed = new Uint8Array(M.doors.length);
    const evAt = {}; T.ev.forEach(e => { (evAt[e[0]] = evAt[e[0]] || []).push(e); });
    for (let i = 0; i < T.L; i++) {
      if (!freeAt(M, closed, T.x[i], T.y[i])) return 'wall';
      if (i && (Math.abs(T.x[i] - T.x[i - 1]) > 1 || Math.abs(T.y[i] - T.y[i - 1]) > 1)) return 'jump';
      (evAt[i] || []).forEach(e => { if (e[1] === 'd') closed[e[2]] ^= 1; });
    }
    if (T.x[T.L - 1] !== T.x[0] || T.y[T.L - 1] !== T.y[0]) return 'open';
    if (!room[tileOf(M, T.x[0], T.y[0])]) return 'room';
    return null;
  }

  // =========================================================================
  // The world of one night, and what it sees at a tick
  // =========================================================================
  // def: { map, ex, en, guards: [{ tape, dog, name, hum }], cams: [[x, y, a0, a1, period, phase]], lasers: [[x0, y0, x1, y1, on, off, phase]],
  //        cut: [from, to, period], rival: { tape, take }, limit }
  function world(def) {
    const M = def.map, ex = def.ex || M.ex, en = def.en || M.en;
    const W = { M, ex, en, exX: center(ex[0]), exY: center(ex[1]), enK: en[1] * M.w + en[0], guards: def.guards || [], cams: def.cams || [], lasers: (def.lasers || []).map(l => {
      const tiles = []; for (let y = Math.min(l[1], l[3]); y <= Math.max(l[1], l[3]); y++) for (let x = Math.min(l[0], l[2]); x <= Math.max(l[0], l[2]); x++) tiles.push(y * M.w + x);
      return { l, tiles, on: l[4], off: l[5], ph: l[6] || 0 };
    }), cut: def.cut || null, rival: def.rival || null, limit: def.limit || 1200, lamps: M.lamps };
    W.laserAt = new Int16Array(M.n).fill(-1); W.lasers.forEach((L, i) => L.tiles.forEach(k => { W.laserAt[k] = i; }));
    return W;
  }
  const at = (T, t) => t % T.L;
  // toggles up to and with tick t of this loop: odd → switched
  const toggled = (list, lt) => { let n = 0; for (let i = 0; i < list.length; i++) if (list[i] <= lt) n++; return n & 1; };
  function frameAt(W, t) {
    const M = W.M, F = { t, gs: [], dogs: [], closed: new Uint8Array(M.doors.length), lamp: W.lamps.map(l => l[2]), cams: [], lasers: [], cut: false, alarm: -1 };
    if (W.cut) { const p = t % W.cut[2]; F.cut = p >= W.cut[0] && p < W.cut[1]; }
    W.guards.forEach(g => {
      const T = g.tape, lt = at(T, t);
      F.gs.push({ x: T.x[lt], y: T.y[lt], a: T.a[lt] });
      if (g.dog) { const d = at(T, t + T.L * 4 - g.dog); F.dogs.push({ x: T.x[d], y: T.y[d] }); }
      Object.keys(T.doorT).forEach(d => { if (toggled(T.doorT[d], lt)) F.closed[d] = 1; });
      if (T.lampT.length && F.lamp.length && toggled(T.lampT, lt)) F.lamp[0] ^= 1;
      if (T.alarm && (t >= T.alarm.t)) F.alarm = T.alarm.y * M.w + T.alarm.x;
    });
    if (F.cut) F.lamp = F.lamp.map(() => 0);
    W.cams.forEach(c => { const per = c[4], ph = (t + (c[5] || 0)) % (per * 2), k = ph < per ? ph / per : 2 - ph / per; F.cams.push({ x: c[0], y: c[1], a: wrap(Math.round(c[2] + turn(c[2], c[3]) * k)) }); });
    W.lasers.forEach(L => { F.lasers.push(!F.cut && ((t + L.ph) % (L.on + L.off)) < L.on ? 1 : 0); });
    return F;
  }
  // A clear line between two points? Sampled twice per quarter, in integers.
  function los(M, F, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
    if (!n) return true;
    const q = Q * n, w = M.w;
    for (let k = 1; k < n; k++) {
      const tx = Math.floor((x0 * n + dx * k) / q), ty = Math.floor((y0 * n + dy * k) / q), i = ty * w + tx;
      if (M.block[i]) return false;
      const d = M.doorAt[i]; if (d >= 0 && F.closed[d]) return false;
    }
    return true;
  }
  function inCone(C, gx, gy, a, x, y) {
    const vx = x - gx, vy = y - gy, d2 = vx * vx + vy * vy;
    if (d2 > C.r2) return false;
    if (d2 === 0) return true;
    const dot = vx * DX[a] + vy * DY[a];
    return dot > 0 && dot * dot * 1e6 >= d2 * 65536 * C.c2;
  }
  // What sees the point (x, y) at this frame: 0 nothing · 1 a flashlight · 2 the lamp · 3 a camera (these three forgive a little)
  // · 10 the guard bumps into you · 11 the dog · 12 a laser · 13 the alarm mat · 14 a closing door
  const LIGHT = 10;
  function seen(W, F, C, x, y) {
    const M = W.M, k = tileOf(M, x, y);
    if (F.alarm === k) return 13;
    const d = M.doorAt[k]; if (d >= 0 && F.closed[d]) return 14;
    const li = W.laserAt[k]; if (li >= 0 && F.lasers[li]) return 12;
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i], vx = x - g.x, vy = y - g.y; if (vx * vx + vy * vy <= BUMP2) return 10; }
    for (let i = 0; i < F.dogs.length; i++) { const g = F.dogs[i], vx = x - g.x, vy = y - g.y; if (vx * vx + vy * vy <= DOG_R2 && los(M, F, g.x, g.y, x, y)) return 11; }
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if (inCone(C, g.x, g.y, g.a, x, y) && los(M, F, g.x, g.y, x, y)) return 1; }
    for (let i = 0; i < F.cams.length; i++) { const c = F.cams[i]; if (inCone(CAM, c.x, c.y, c.a, x, y) && los(M, F, c.x, c.y, x, y)) return 3; }
    for (let i = 0; i < W.lamps.length; i++) {
      if (!F.lamp[i]) continue;
      const lx = center(W.lamps[i][0]), ly = center(W.lamps[i][1]), vx = x - lx, vy = y - ly;
      if (vx * vx + vy * vy > LAMP_R2 || !los(M, F, lx, ly, x, y)) continue;
      for (let j = 0; j < F.gs.length; j++) { const g = F.gs[j], ux = x - g.x, uy = y - g.y; if (ux * ux + uy * uy <= LAMP_SEE2 && los(M, F, g.x, g.y, x, y)) return 2; }
    }
    return 0;
  }
  // footprints in the dust are seen by the flashlights only
  function printSeen(W, F, C, k) {
    const M = W.M, x = center(k % M.w), y = center((k / M.w) | 0);
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if (inCone(C, g.x, g.y, g.a, x, y) && los(M, F, g.x, g.y, x, y)) return true; }
    return false;
  }

  // =========================================================================
  // A run of the thief: one tick at a time, from an input (dx, dy: −2 … 2, 2 = running)
  // =========================================================================
  const WHY = { 1: 'In the light', 2: 'Seen in the lamplight', 3: 'A camera saw you', 10: 'Walked into the guard', 11: 'The dog smelled you', 12: 'Into a laser', 13: 'Stepped on the alarm mat', 14: 'Caught in a closing door', 15: 'Heard running', 16: 'Footprints in the dust', 20: 'Someone got there first', 21: 'Dawn came' };
  // o: { cone, forgive } — in a guard job the light is the player's
  function newRun(W, diff, o) {
    const D = DIFF[diff == null ? 1 : diff], x = center(W.en[0]), y = center(W.en[1]);
    o = o || {};
    const R = { t: 0, x, y, loot: 0, lootT: -1, m: 0, mMax: 0, ran: 0, printed: 0, prints: {}, out: null, path: [x, y], inp: [], C: cone(o.cone || D), forgive: o.forgive == null ? D.forgive : o.forgive, F: frameAt(W, 0), near: 1e9, nearT: 0 };
    judge(W, R, 0);
    return R;
  }
  function stepRun(W, R, dx, dy) {
    if (R.out) return R;
    dx = K.clamp(dx | 0, -2, 2); dy = K.clamp(dy | 0, -2, 2);
    const n = Math.max(Math.abs(dx), Math.abs(dy)), F = frameAt(W, R.t + 1);
    let x = R.x, y = R.y;
    for (let s = 1; s <= n; s++) { const p = slide(W.M, F.closed, x, y, Math.abs(dx) >= s ? sgn(dx) : 0, Math.abs(dy) >= s ? sgn(dy) : 0); x = p[0]; y = p[1]; }
    R.t++; R.x = x; R.y = y; R.F = F; R.inp.push((dy + 2) * 5 + dx + 2); R.path.push(x, y);
    if (n === 2) R.ran = 1;
    judge(W, R, n === 2 ? 1 : 0);
    return R;
  }
  function judge(W, R, ran) {
    const M = W.M, F = R.F, t = R.t, k = tileOf(M, R.x, R.y);
    const s = seen(W, F, R.C, R.x, R.y);
    // how close the light came: the nearest guard in front of whom you were, for the replay
    F.gs.forEach(g => { const d = (R.x - g.x) * (R.x - g.x) + (R.y - g.y) * (R.y - g.y); if (d < R.near) { R.near = d; R.nearT = t; } });
    if (s >= LIGHT) return end(R, s);
    if (s) { R.m++; R.mMax = Math.max(R.mMax, R.m); if (R.m > R.forgive) return end(R, s); } else if (R.m) R.m--;
    if (ran) { const r = NOISE[M.floor[k]]; for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if ((R.x - g.x) * (R.x - g.x) + (R.y - g.y) * (R.y - g.y) <= r * r) return end(R, 15); } }
    if (M.floor[k] === 3) { R.prints[k] = t; R.printed = 1; }
    for (const p in R.prints) { if (t - R.prints[p] > PRINT) { delete R.prints[p]; continue; } if (printSeen(W, F, R.C, +p)) return end(R, 16); }
    if (!R.loot && (R.x - W.exX) * (R.x - W.exX) + (R.y - W.exY) * (R.y - W.exY) <= 25) { R.loot = 1; R.lootT = t; }
    if (W.rival && t >= W.rival.take && !R.loot) return end(R, 20);
    if (R.loot && k === W.enK) { R.out = { won: true, t }; return R; }
    if (t >= W.limit) return end(R, 21);
    return R;
  }
  function end(R, why) { R.out = { won: false, why, t: R.t }; return R; }
  // a whole run from its inputs (a link, a test) → the run
  function replay(W, diff, inp, o) { const R = newRun(W, diff, o); for (let i = 0; i < inp.length && !R.out; i++) { const v = inp[i]; stepRun(W, R, (v % 5) - 2, ((v / 5) | 0) - 2); } return R; }
  function packRun(inp) {
    let s = '', last = -1, run = 0;
    const flush = () => { while (run > 0) { const r = Math.min(run, 39); s += enc(24 + r); run -= r; } };
    inp.forEach(v => { if (v === last) run++; else { flush(); s += enc(v); last = v; } });
    flush(); return s;
  }
  function unpackRun(s) {
    if (typeof s !== 'string' || s.length > 2400) return null;
    const out = []; let last = -1;
    for (const ch of s) { const c = dec(ch); if (c < 0) return null; if (c < 25) { out.push(c); last = c; } else { if (last < 0) return null; for (let r = 0; r < c - 24; r++) out.push(last); } if (out.length > 4000) return null; }
    return out;
  }

  // =========================================================================
  // The solver: is there a way in and out unseen? A search over tiles and ticks (and whether the exhibit is in the bag),
  // stepping tile to tile in 4 ticks or waiting a tick. Light from the widest cone, no forgiveness: what it finds works for everybody.
  // A generator: the page runs it in slices, node at once.
  // =========================================================================
  function* solver(W, c, o) {
    o = o || {};
    const M = W.M, n = M.n, C = cone(c || PROOF), lim = Math.min(W.limit, o.limit || 1e9), PW = M.w * Q, PH = M.h * Q, NP = PW * PH;
    const frames = new Map(), masks = new Map();
    const fr = t => { let F = frames.get(t); if (!F) { F = frameAt(W, t); frames.set(t, F); if (frames.size > 64) frames.delete(frames.keys().next().value); } return F; };
    // what is seen at tick t, every quarter point near a detector
    function mask(t) {
      let m = masks.get(t); if (m) return m;
      m = new Uint8Array(NP); const F = fr(t), box = [];
      F.gs.forEach(g => box.push([g.x, g.y, C.range + 1]));
      F.dogs.forEach(g => box.push([g.x, g.y, 4]));
      F.cams.forEach(g => box.push([g.x, g.y, 25]));
      if (F.lamp.some(v => v)) box.push([PW / 2, PH / 2, PW]);
      box.forEach(b => {
        for (let y = Math.max(1, b[1] - b[2]); y <= Math.min(PH - 2, b[1] + b[2]); y++) for (let x = Math.max(1, b[0] - b[2]); x <= Math.min(PW - 2, b[0] + b[2]); x++) {
          const i = y * PW + x; if (m[i]) continue;
          if (!M.walk[tileOf(M, x, y)]) continue;
          if (seen(W, F, C, x, y)) m[i] = 1;
        }
      });
      // the fixed things: alarm, lasers, closed doors
      if (F.alarm >= 0) markTile(m, F.alarm);
      W.lasers.forEach((L, i) => { if (F.lasers[i]) L.tiles.forEach(k => markTile(m, k)); });
      M.doors.forEach((d, i) => { if (F.closed[i]) markTile(m, d[1] * M.w + d[0]); });
      masks.set(t, m); if (masks.size > 12) masks.delete(masks.keys().next().value);
      return m;
    }
    function markTile(m, k) { const x0 = (k % M.w) * Q, y0 = ((k / M.w) | 0) * Q; for (let y = y0; y < y0 + Q; y++) for (let x = x0; x < x0 + Q; x++) m[y * PW + x] = 1; }
    // dusty tiles: when is each seen next by a flashlight (prints last PRINT ticks)
    const dustSeen = {};
    M.dust.forEach(k => { dustSeen[k] = new Uint8Array(lim + PRINT + 2); });
    if (M.dust.length) for (let t = 0; t <= lim + PRINT; t++) { const F = frameAt(W, t); M.dust.forEach(k => { if (printSeen(W, F, C, k)) dustSeen[k][t] = 1; }); if (t % 200 === 0) yield t; }
    const dustOk = (k, t) => { const s = dustSeen[k]; if (!s) return true; for (let u = t; u <= t + PRINT; u++) if (s[u]) return false; return true; };
    const safe = (t, x, y) => { if (mask(t)[y * PW + x]) return false; const F = fr(t); if (!freeAt(M, F.closed, x, y)) return false; const k = tileOf(M, x, y); return M.floor[k] !== 3 || dustOk(k, t); };
    const reachEx = (x, y) => (x - W.exX) * (x - W.exX) + (y - W.exY) * (y - W.exY) <= 25;
    const R = W.rival ? W.rival.take : 1e9;
    // came[t][k * 2 + bag]: how it got there (0 not; 1 waited; 2 + d moved from the neighbor in direction d)
    const came = [], DXS = [1, 0, -1, 0, 1, -1, -1, 1], DYS = [0, 1, 0, -1, 1, 1, -1, -1];
    for (let t = 0; t <= lim; t++) came.push(null);
    const get = t => came[t] || (came[t] = new Uint8Array(n * 2));
    const s0 = W.en[1] * M.w + W.en[0], x0 = center(W.en[0]), y0 = center(W.en[1]);
    if (!safe(0, x0, y0)) return { ok: false };
    get(0)[s0 * 2] = 1;
    let found = null;
    for (let t = 0; t < lim && !found; t++) {
      const now = came[t]; if (!now) continue;
      if (t % 25 === 0) yield t;
      for (let i = 0; i < n * 2 && !found; i++) {
        if (!now[i]) continue;
        const k = i >> 1, bag = i & 1, cx = center(k % M.w), cy = center((k / M.w) | 0);
        if (!bag && t >= R) continue;
        // wait a tick
        if (safe(t + 1, cx, cy)) { const nx = get(t + 1); if (!nx[i]) nx[i] = 1; }
        // a step to a neighbor
        for (let d = 0; d < 8; d++) {
          const tx = (k % M.w) + DXS[d], ty = ((k / M.w) | 0) + DYS[d];
          if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h || !M.walk[ty * M.w + tx]) continue;
          if (d >= 4 && (!M.walk[((k / M.w) | 0) * M.w + tx] || !M.walk[ty * M.w + (k % M.w)])) continue;
          if (t + 4 > lim) continue;
          let b = bag, ok = true, out = 0;
          for (let s = 1; s <= 4; s++) {
            const x = cx + DXS[d] * s, y = cy + DYS[d] * s, u = t + s;
            if (!safe(u, x, y)) { ok = false; break; }
            if (!b && reachEx(x, y)) { if (u > R) { ok = false; break; } b = 1; }
            if (!b && u >= R) { ok = false; break; }
            if (b && tileOf(M, x, y) === s0) { out = s; break; }
          }
          if (!ok) continue;
          if (out) { found = { t, i, d, s: out }; break; }
          const j = (ty * M.w + tx) * 2 + b, nx = get(t + 4);
          if (!nx[j]) nx[j] = 2 + d + bag * 8;
        }
      }
      came[t] = now;
    }
    if (!found) return { ok: false };
    // the way back from the end, as inputs
    const inp = [], rev = [];
    for (let s = 0; s < found.s; s++) rev.push(found.d);
    let t = found.t, i = found.i;
    while (t > 0 || i !== s0 * 2) {
      const c2 = came[t][i];
      if (c2 === 1) { rev.push(-1); t -= 1; continue; }
      const d = (c2 - 2) & 7, b0 = (c2 - 2) >> 3, k = i >> 1, pk = (((k / M.w) | 0) - DYS[d]) * M.w + (k % M.w) - DXS[d];
      for (let s = 0; s < 4; s++) rev.push(d);
      t -= 4; i = pk * 2 + b0;
    }
    rev.reverse().forEach(d => inp.push(d < 0 ? 12 : (DYS[d] + 2) * 5 + DXS[d] + 2));
    return { ok: true, t: found.t + found.s, inp };
  }
  function solve(W, c, o) { const g = solver(W, c, o); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

  // The shortest way in and out with nobody there (for how hard a job is)
  function bare(W) { return solve(world({ map: W.M, ex: W.ex, en: W.en, limit: 2000 }), PROOF); }

  // =========================================================================
  // Jobs of the campaign, patrols of friends
  // =========================================================================
  let DATA = null, MAPS = null;
  function useData(d) { DATA = d; MAPS = {}; d.maps.forEach(m => { MAPS[m.id] = parseMap(m); }); return DATA; }
  const mapOf = id => MAPS && MAPS[id];
  // a job → the world of its night (the guard jobs: with the player's tape as the guard)
  function jobWorld(job, mine) {
    const M = mapOf(job.map);
    const guards = (job.guards || []).map(g => ({ tape: compile(M, g.s), dog: g.dog || 0, name: g.name, hum: !!g.hum }));
    if (mine) guards.unshift({ tape: mine, name: 'You', mine: true });
    let rival = null;
    if (job.rival) { const t = compile(M, Object.assign({ once: 1 }, job.rival.s)); rival = { tape: t, take: job.rival.take }; }
    return world({ map: M, ex: job.ex, en: job.en, guards, cams: job.cams, lasers: job.lasers, cut: job.cut, rival, limit: job.limit || 1200 });
  }
  // where a guard's round begins and ends: the guard room, or in a guard job the night desk (and the tiles around it)
  function roomOf(M, job) {
    if (!job || !job.desk) return M.room;
    const r = new Uint8Array(M.n), d = job.desk;
    for (let y = d[1] - 1; y <= d[1] + 1; y++) for (let x = d[0] - 1; x <= d[0] + 1; x++) { const k = y * M.w + x; if (x >= 0 && y >= 0 && x < M.w && y < M.h && M.walk[k] && M.doorAt[k] < 0) r[k] = 1; }
    return r;
  }
  const jobById = id => DATA && DATA.jobs.find(j => j.id === id);
  // The watchman's clock: in a guard job the filed round must turn the key at two stations, the two places on the
  // job's own proven round that are farthest from the way in (so nobody can just stand and stare at the door).
  const KEYS = {};
  function keysOf(job) {
    if (!job || job.kind !== 'guard' || !job.ref) return [];
    if (Array.isArray(job.keys)) return job.keys;
    if (KEYS[job.id]) return KEYS[job.id];
    const M = mapOf(job.map), T = compile(M, job.ref), en = job.en || M.en, far = from => { const d = new Int32Array(M.n).fill(-1), qu = [from[1] * M.w + from[0]]; d[qu[0]] = 0; for (let i = 0; i < qu.length; i++) { const k = qu[i], x = k % M.w, y = (k / M.w) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const j = (y + dy) * M.w + x + dx; if (x + dx >= 0 && y + dy >= 0 && x + dx < M.w && y + dy < M.h && M.walk[j] && d[j] < 0) { d[j] = d[k] + 1; qu.push(j); } }); } return d; };
    const dEn = far(en), on = [];
    for (let i = 0; i < T.L; i++) { const k = tileOf(M, T.x[i], T.y[i]); if (on.indexOf(k) < 0 && M.doorAt[k] < 0) on.push(k); }
    const room = roomOf(M, job), cand = on.filter(k => !room[k]);
    const a = cand.reduce((b, k) => (dEn[k] > dEn[b] ? k : b), cand[0]), dA = far([a % M.w, (a / M.w) | 0]);
    const b = cand.reduce((c, k) => (Math.min(dEn[k], dA[k]) > Math.min(dEn[c], dA[c]) ? k : c), cand[0]);
    return (KEYS[job.id] = (a === b ? [a] : [a, b]).map(k => [k % M.w, (k / M.w) | 0]));
  }
  // the stations a round has not passed (it passes one when the guard's body is on that tile)
  function keysMissed(M, keys, T) {
    return keys.filter(([x, y]) => { for (let i = 0; i < T.L; i++) if (tileOf(M, T.x[i], T.y[i]) === y * M.w + x) return false; return true; });
  }
  // medals of a heist: unseen (never in any light), quick (under par), untouched (never ran, no prints)
  function medals(job, R) {
    if (!R.out || !R.out.won) return 0;
    return (R.mMax === 0 ? 1 : 0) | (R.out.t <= (job.par || 1e9) ? 2 : 0) | (!R.ran && !R.printed ? 4 : 0);
  }
  const medalCount = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);

  // ---- links: #nw=<patrol> and #nwr=<patrol>~<result>
  const b64text = s => { const u = unescape(encodeURIComponent(s)); let o = ''; for (let i = 0; i < u.length; i += 3) { const a = u.charCodeAt(i), b = u.charCodeAt(i + 1), c = u.charCodeAt(i + 2), n = (a << 16) | ((b || 0) << 8) | (c || 0); o += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < u.length ? B64[(n >> 6) & 63] : '') + (i + 2 < u.length ? B64[n & 63] : ''); } return o; };
  const textb64 = s => { let u = ''; const v = [...s].map(dec); if (v.some(x => x < 0)) return null; for (let i = 0; i < v.length; i += 4) { const n = (v[i] << 18) | ((v[i + 1] || 0) << 12) | ((v[i + 2] || 0) << 6) | (v[i + 3] || 0); u += String.fromCharCode(n >> 16); if (i + 2 < v.length) u += String.fromCharCode((n >> 8) & 255); if (i + 3 < v.length) u += String.fromCharCode(n & 255); } try { return decodeURIComponent(escape(u)); } catch (e) { return null; } };
  const tidy = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  const check2 = s => { const h = K.hash('nw:' + s) >>> 0; return B64[h & 63] + B64[(h >> 6) & 63]; };
  // a patrol for a friend → the text after #nw=
  function packPatrol(p) {
    const body = ['1', p.map, b64text(tidy(p.name, 16)), b64text(tidy(p.bet, 40)), p.diff | 0, packTape(p.tape)].join('.');
    return body + '.' + check2(body);
  }
  // → { map, name, bet, diff, tape, id } or { error: 'why' } — everything from outside is checked
  function unpackPatrol(s) {
    if (typeof s !== 'string' || s.length > 1700) return { error: 'This link is too long to be a patrol.' };
    const parts = s.split('.');
    if (parts.length !== 7) return { error: 'This link is not a whole patrol. Maybe part of it was cut off.' };
    const body = parts.slice(0, 6).join('.');
    if (parts[0] !== '1') return { error: 'This patrol was made by a newer Night Watch.' };
    if (check2(body) !== parts[6]) return { error: 'This patrol link is damaged. Ask for it again.' };
    const M = mapOf(parts[1]); if (!M) return { error: 'This patrol is for a museum this Night Watch doesn’t know.' };
    const name = tidy(textb64(parts[2]), 16), bet = tidy(textb64(parts[3]), 40), diff = K.clamp(+parts[4] | 0, 0, 2);
    const tape = unpackTape(M, parts[5]);
    if (!tape) return { error: 'The patrol in this link doesn’t walk like a guard. It can’t be played.' };
    return { map: M.id, name: name || 'A guard', bet, diff, tape, code: s, id: patrolId(s) };
  }
  const patrolId = code => { const h = K.hash('nwp:' + code.split('.').slice(0, 6).join('.')) >>> 0; return h.toString(36); };
  function packResult(patrolCode, r) {
    const body = [b64text(tidy(r.name, 16)), packRun(r.inp)].join('.');
    return patrolCode + '~' + body + '.' + check2(patrolCode + body);
  }
  function unpackResult(s) {
    if (typeof s !== 'string' || s.length > 4200) return { error: 'This result link is too long.' };
    const i = s.indexOf('~'); if (i < 0) return { error: 'This result link is not whole.' };
    const P = unpackPatrol(s.slice(0, i)); if (P.error) return P;
    const parts = s.slice(i + 1).split('.');
    if (parts.length !== 3 || check2(s.slice(0, i) + parts[0] + '.' + parts[1]) !== parts[2]) return { error: 'This result link is damaged. Ask for it again.' };
    const inp = unpackRun(parts[1]); if (!inp) return { error: 'The run in this link can’t be read.' };
    const W = patrolWorld(P), R = replay(W, P.diff, inp);
    return { patrol: P, name: tidy(textb64(parts[0]), 16) || 'A thief', inp, run: R, won: !!(R.out && R.out.won), t: R.out ? R.out.t : R.t, why: R.out && !R.out.won ? R.out.why : 0 };
  }
  // a friend's patrol on one of the maps: the guard's own tape, its exhibit and way in; dawn after three rounds
  function patrolWorld(P) { const M = mapOf(P.map); return world({ map: M, guards: [{ tape: P.tape, name: P.name }], limit: Math.max(600, P.tape.L * 3) }); }

  // =========================================================================
  // What is kept. Progress on all devices; patrols and results of friends with it.
  // =========================================================================
  // { jobs: { id: { m: medals, t: best ticks, n: tries } }, read: { beat: 1 }, end: ending, pv: [ { id, code, mine, made, res: [{ who, won, t, why, run, at }] } ], tries: [{ id, guard, won, t, at }] }
  const sortKeys = x => { const o = {}; Object.keys(x).sort().forEach(k => { o[k] = x[k]; }); return o; };
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    const o = { jobs: {}, read: {}, end: '', pv: [], tries: [], daily: {} };
    const J = raw.jobs && typeof raw.jobs === 'object' ? raw.jobs : {};
    Object.keys(J).forEach(id => { const j = J[id]; if (!/^[a-z0-9]{1,8}$/.test(id) || !j || typeof j !== 'object') return; o.jobs[id] = { m: K.clamp(j.m | 0, 0, 7), t: Math.max(0, j.t | 0), n: Math.max(0, j.n | 0), w: j.w ? 1 : 0 }; });
    Object.keys(raw.read || {}).forEach(k => { if (/^[a-z0-9_]{1,16}$/.test(k)) o.read[k] = 1; });
    if (typeof raw.end === 'string' && /^[a-z]{0,8}$/.test(raw.end)) o.end = raw.end;
    Object.keys(raw.daily || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.daily[d] > 0) o.daily[d] = raw.daily[d] | 0; });
    (Array.isArray(raw.pv) ? raw.pv : []).slice(0, 12).forEach(p => {
      if (!p || typeof p.code !== 'string' || p.code.length > 1700 || typeof p.id !== 'string') return;
      o.pv.push({ id: p.id.slice(0, 12), code: p.code, mine: p.mine ? 1 : 0, made: +p.made || 0, res: (Array.isArray(p.res) ? p.res : []).slice(0, 8).filter(r => r && typeof r === 'object').map(r => ({ who: tidy(r.who, 16) || 'A thief', won: r.won ? 1 : 0, t: Math.max(0, r.t | 0), why: r.why | 0, run: typeof r.run === 'string' && r.run.length <= 2400 ? r.run : '', at: +r.at || 0 })) });
    });
    (Array.isArray(raw.tries) ? raw.tries : []).slice(0, 40).forEach(r => { if (r && typeof r.id === 'string') o.tries.push({ id: r.id.slice(0, 12), guard: tidy(r.guard, 16) || 'A guard', won: r.won ? 1 : 0, t: Math.max(0, r.t | 0), at: +r.at || 0 }); });
    o.jobs = sortKeys(o.jobs); o.read = sortKeys(o.read); { const d = {}; Object.keys(o.daily).sort().slice(-400).forEach(k => { d[k] = o.daily[k]; }); o.daily = d; }
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    Object.keys(B.jobs).forEach(id => { const x = o.jobs[id], y = B.jobs[id]; o.jobs[id] = x ? { m: x.m | y.m, t: x.t && y.t ? Math.min(x.t, y.t) : x.t || y.t, n: Math.max(x.n, y.n), w: x.w | y.w } : y; });
    Object.assign(o.read, B.read);
    o.end = o.end > B.end ? o.end : B.end;
    Object.keys(B.daily).forEach(d => { o.daily[d] = Math.min(o.daily[d] || 1e9, B.daily[d]); });
    const pv = {}; o.pv.concat(B.pv).forEach(p => { const x = pv[p.id]; if (!x) { pv[p.id] = { id: p.id, code: p.code, mine: p.mine, made: p.made, res: p.res.slice() }; return; } x.mine |= p.mine; x.made = Math.max(x.made, p.made); if (p.code > x.code) x.code = p.code; p.res.forEach(r => { const i = x.res.findIndex(q => q.who === r.who && q.at === r.at); if (i < 0) x.res.push(r); else if (JSON.stringify(r) > JSON.stringify(x.res[i])) x.res[i] = r; }); });
    o.pv = Object.values(pv).sort((x, y) => y.made - x.made || (x.id < y.id ? -1 : 1)).slice(0, 12);
    o.pv.forEach(p => { p.res.sort((x, y) => y.at - x.at || (x.who < y.who ? -1 : 1)); p.res = p.res.slice(0, 8); });
    const tr = {}; o.tries.concat(B.tries).forEach(r => { const k = r.id + '|' + r.at, x = tr[k]; if (!x || JSON.stringify(r) > JSON.stringify(x)) tr[k] = r; });
    o.tries = Object.values(tr).sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1)).slice(0, 40);
    return clean(o);
  }

  const Game = { Q, NDIR, DX, DY, DIFF, PROOF, ROBUST, GPROOF, MAXTAPE, MAXLOOP, PRINT, TICK, WHY, LIGHT, parseMap, roomOf, tileOf, center, freeAt, slide, route, compile, makeTape, packTape, unpackTape, checkTape,
    world, frameAt, los, inCone, cone, guardCone, seen, printSeen, newRun, stepRun, replay, packRun, unpackRun, solver, solve, bare, useData, mapOf, jobWorld, jobById, keysOf, keysMissed, medals, medalCount,
    packPatrol, unpackPatrol, packResult, unpackResult, patrolWorld, patrolId, b64text, textb64, tidy, clean, merge, turn, wrap, dirOf, get data() { return DATA; } };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__nightwatchGame = Game;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('nightwatch.css');
  const BASE = './txt/widgets/nightwatch/';
  const G = Game;
  let STORY = null;
  const loadAll = () => Promise.all([K.load(BASE + 'nightwatch-jobs.js'), K.load(BASE + 'nightwatch-story.js')]).then(() => {
    if (!G.data) G.useData(window.__nightwatchJobs);
    STORY = window.__nightwatchStory;
  });
  const HOUSE_ITEMS = ['clock', 'bone', 'ship', 'gem', 'mask', 'reel'];
  const ROLE = { heist: 'Thief', guard: 'Guard' };
  const linkBase = () => location.origin + location.pathname + '?widget=' + ID;
  const hashCode = () => { const h = String(location.hash || ''); const m = /[#&](nwr?)=([^&]*)/.exec(h); return m ? { kind: m[1], code: decodeURIComponent(m[2]) } : null; };
  const clearHash = () => { try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) {} };

  function open() {
    const F = K.panel({
      id: ID, title: '🔦 Night Watch', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats nw-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage nw-stage"><canvas class="ck-hold" role="img" aria-label="The museum floor"></canvas>
          <div class="nw-note" hidden><div class="nw-note-who"></div><div class="nw-note-text"></div><div class="nw-note-foot"><button type="button" class="nw-skip">Skip</button><span class="nw-more"></span></div></div>
          <div class="nw-scrub" hidden><input type="range" class="ck-range" min="0" max="100" value="0" aria-label="Time in the replay"></div>
        </div>
        <div class="ck-bar nw-bar"></div>`,
      head: [{ id: 'jobs', icon: 'home', title: 'Jobs', run: () => jobsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Patrol for a friend', icon: 'users', run: () => pickMap() },
        { label: 'Friends and results', icon: 'trophy', run: () => friendsSheet() },
        { label: D.state.daily[K.dayKey()] ? 'Tonight’s night: done' : 'Tonight’s night', icon: 'moon', run: () => startDaily() },
        { label: 'Journal', icon: 'book', run: () => journal() },
        S && S.kind === 'heist' && S.src !== 'friend' ? { label: 'Watch the round', icon: 'eye', run: () => watchRound() } : null
      ].filter(Boolean),
      help: `<p><b>Thief:</b> drag on the floor to move. Stay out of the flashlights, take the exhibit, get back out the way you came.</p>
        <p>Pull the stick far, or tap <b>Run</b>, to run: quicker, but guards nearby hear it. Carpet is quiet, marble is loud.</p>
        <p>Dust shows your footprints to a flashlight. Dogs smell you close by. Cameras turn, lasers blink, a lit lamp shows you to any guard who can see the room.</p>
        <p><b>Guard:</b> walk your round from the guard room (or the night desk) and back within 40 seconds, turning the key at every brass clock. Sweep the light, shut doors, switch the lamp, lay the alarm mat. Doors open again when you are back.</p>
        <p>Send a round to a friend from ⋯. They steal against it, and you both get the replay.</p>`,
      layout, save, pause: () => pauseAll(), resume: () => draw(),
      back: () => { if (noteOn()) { endNotes(); return true; } return false; },
      keys(k, e) {
        const dir = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, w: 1, a: 1, s: 1, d: 1, W: 1, A: 1, S: 1, D: 1 };
        if (dir[k]) { held.add(k.length === 1 ? k.toLowerCase() : k); inp.shift = !!(e && e.shiftKey); kick(); return true; }
        if (k === 'Shift') { inp.shift = true; return true; }
        if (noteOn() && (k === 'Enter' || k === ' ')) { nextNote(); return true; }
        if (!S) return false;
        if (S.kind === 'heist') { if (k === 'r') { act('again'); return true; } if (k === 'g') { act('routes'); return true; } }
        if (S.kind === 'guard' || S.kind === 'record') {
          if (k === ' ') { act('sweep'); return true; }
          if (k === 'f') { act('door'); return true; } if (k === 'l') { act('lamp'); return true; } if (k === 'm') { act('mat'); return true; }
          if (k === 'Enter') { act('done'); return true; } if (k === 'q' || k === 'e') { inp.turn = k === 'q' ? -2 : 2; kick(); return true; }
        }
        if (S.kind === 'replay') { if (k === ' ') { act('play'); return true; } if (k === 'c') { act('closest'); return true; } }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { diff: 1, ctl: '', left: 0, routes: 0, amb: 1, motes: 1, big: 0, at: '', name: '', map: 'gil1', run: 0 });
    if (!P.ctl) P.set('ctl', F.touch ? 'stick' : 'follow');
    const C = F.canvas(F.q('canvas')), stage = F.q('.nw-stage'), bar = F.q('.nw-bar'), note = F.q('.nw-note'), scrub = F.q('.nw-scrub'), range = scrub.querySelector('input');
    const L = F.loop(frame, false);
    let S = null, V = null, bgCanvas = null, dark = null, T = 0, ready = false;
    const held = new Set(), inp = { id: null, sx: 0, sy: 0, x0: 0, y0: 0, px: 0, py: 0, on: false, aim: null, aimId: null, hover: null, shift: false, turn: 0 };

    // ---------------------------------------------------------------- nights
    // S: { kind: heist | guard | record | replay, src: job | daily | friend | free | local, job, M, W, R, rec, run: time runs, acc, over }
    function startJob(id, o) {
      const job = G.jobById(id) || G.data.jobs[0];
      P.set('at', job.id);
      if (job.kind === 'guard') startGuard(job, o); else startHeist(job, 'job', o);
      const b = STORY.beats[job.id];
      if (b && b.pre && !D.state.read[job.id + 'a'] && !(o && o.quiet)) notes(b.pre, () => { D.state.read[job.id + 'a'] = 1; D.save(); coachFor(); });
      else coachFor();
    }
    function startHeist(job, src, o) {
      const W = src === 'friend' ? G.patrolWorld(o.patrol) : G.jobWorld(job);
      S = { kind: 'heist', src, job, M: W.M, W, R: null, run: false, acc: 0, over: false, patrol: o && o.patrol, diff: src === 'friend' ? o.patrol.diff : P.diff, day: o && o.day, steps: 0 };
      S.R = G.newRun(W, S.diff);
      S.prev = { x: S.R.x, y: S.R.y };
      bars(); fit(); hud(); draw();
    }
    function startGuard(job, o) {
      const M = G.mapOf(job.map), W = G.jobWorld(job);
      S = { kind: 'guard', src: 'job', job, M, W, run: false, acc: 0, over: false, room: G.roomOf(M, job), tools: job.tools || '', keys: G.keysOf(job) };
      S.rec = newRec(M, job.desk || M.guard, job);
      bars(); fit(); hud(); draw();
    }
    function startRecord(mapId) {
      const M = G.mapOf(mapId) || G.mapOf('gil1');
      P.set('map', M.id);
      S = { kind: 'record', src: 'free', job: null, M, W: G.world({ map: M }), run: false, acc: 0, over: false, room: M.room, tools: 'dla', keys: [] };
      S.rec = newRec(M, M.guard, null);
      bars(); fit(); hud(); draw();
      F.coach('Walk your round. Be back in the guard room before the bell.', 'rec');
    }
    function newRec(M, at, job) {
      const x = G.center(at[0]), y = G.center(at[1]), a = openDir(M, at);
      return { x, y, a, a0: a, X: [x], Y: [y], A: [a], ev: [], got: [], closed: new Uint8Array(M.doors.length), lamp: 0, mat: null, sweep: 0, moveDir: a, t: 0, out: false, closes: 0, tape: null };
    }
    function openDir(M, at) {
      let best = 0, bd = -1;
      for (let d = 0; d < 64; d += 8) { let n = 0; const dx = Math.round(Math.cos(d * Math.PI / 32)), dy = Math.round(Math.sin(d * Math.PI / 32)); for (let i = 1; i < 9; i++) { const k = (at[1] + dy * i) * M.w + at[0] + dx * i; if (at[0] + dx * i < 0 || at[1] + dy * i < 0 || at[0] + dx * i >= M.w || at[1] + dy * i >= M.h || M.block[k]) break; n++; } if (n > bd) { bd = n; best = d; } }
      return best;
    }
    function startDaily() {
      const day = K.dayKey(), list = G.data.daily, job = Object.assign({}, list[K.dayNo(day) % list.length]);
      job.name = new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      startHeist(job, 'daily', { day });
      F.flash('Tonight’s night', 1400, 0.4);
    }
    function coachFor() {
      if (!S) return;
      if (S.kind === 'heist' && S.job && S.job.id === 'g1') F.coach(F.touch && P.ctl === 'stick' ? 'Drag anywhere to sneak. Stay out of the light.' : 'Drag to where you want to go. Stay out of the light.', 'move');
      else if (S.kind === 'guard' && S.job && S.job.id === 'g5') F.coach('You are the guard now. Turn the key at both brass clocks, shut doors, come back.', 'guard');
    }

    // ---------------------------------------------------------------- the bar
    function bars() {
      const T2 = (act, icon, label, x) => `<button class="ck-tool" data-act="${act}"${x || ''}>${K.icon(icon)}${label}</button>`;
      let h = '';
      if (S.kind === 'heist') h = T2('run', 'bolt', 'Run', ` aria-pressed="${P.run ? 'true' : 'false'}"`) + T2('routes', 'route', 'Routes', ` aria-pressed="${P.routes ? 'true' : 'false'}"`) + T2('again', 'restart', 'Restart');
      else if (S.kind === 'guard' || S.kind === 'record') h = T2('sweep', 'flash', 'Sweep', ` aria-pressed="${S.rec.sweep ? 'true' : 'false'}"`) + (S.tools.includes('d') ? T2('door', 'lock', 'Door') : '') + (S.tools.includes('l') && S.M.lamps.length ? T2('lamp', 'sun', 'Lamp') : '') + (S.tools.includes('a') ? T2('mat', 'bell', 'Mat') : '') + T2('done', 'check', 'Done');
      else if (S.kind === 'replay') h = T2('play', 'next', 'Play') + T2('closest', 'target', 'Closest') + (S.again ? T2('back', 'restart', 'Try again') : T2('results', 'trophy', 'Results'));
      bar.innerHTML = h;
      bar.classList.toggle('nw-left', !!P.left);
      scrub.hidden = S.kind !== 'replay';
      tools();
    }
    function tools() {
      if (!S) return;
      const q = s => bar.querySelector('[data-act="' + s + '"]');
      if (S.kind === 'guard' || S.kind === 'record') {
        const r = S.rec;
        if (q('door')) { const d = nearDoor(); q('door').disabled = d < 0 || r.out; q('door').innerHTML = K.icon(d >= 0 && r.closed[d] ? 'unlock' : 'lock') + (d >= 0 && r.closed[d] ? 'Open' : 'Shut'); }
        if (q('lamp')) q('lamp').disabled = !nearLamp() || r.out;
        if (q('mat')) q('mat').disabled = !!r.mat || r.out || !!S.room[G.tileOf(S.M, r.x, r.y)];
        q('done').disabled = r.out || !r.t || !S.room[G.tileOf(S.M, r.x, r.y)] || r.got.filter(Boolean).length < S.keys.length;
        q('sweep').setAttribute('aria-pressed', r.sweep ? 'true' : 'false');
      }
      if (S.kind === 'replay' && q('play')) q('play').innerHTML = K.icon(S.play.on ? 'x' : 'next') + (S.play.on ? 'Pause' : 'Play');
    }
    // a door within reach of the guard (not the one he stands in), the lamp beside him
    function nearDoor() {
      const r = S.rec, M = S.M; let best = -1, bd = 1e9;
      M.doors.forEach(([x, y], i) => { const dx = G.center(x) - r.x, dy = G.center(y) - r.y, d = dx * dx + dy * dy; if (d <= 36 && d < bd && !touches(M, r.x, r.y, x, y)) { bd = d; best = i; } });
      return best;
    }
    const touches = (M, gx, gy, x, y) => ((gx - 1) >> 2) <= x && ((gx + 1) >> 2) >= x && ((gy - 1) >> 2) <= y && ((gy + 1) >> 2) >= y;
    const nearLamp = () => { const r = S.rec, l = S.M.lamps[0]; if (!l) return false; const dx = G.center(l[0]) - r.x, dy = G.center(l[1]) - r.y; return dx * dx + dy * dy <= 36; };
    const acts = {
      run() { P.set('run', P.run ? 0 : 1); bars(); },
      routes() { P.set('routes', P.routes ? 0 : 1); bars(); draw(); },
      again() { if (!S || S.kind !== 'heist') return; restart(); },
      sweep() { S.rec.sweep ^= 1; F.play('tap'); tools(); },
      door() { const d = nearDoor(); if (d < 0) return; begin(); const r = S.rec; r.closed[d] ^= 1; if (r.closed[d]) r.closes++; r.ev.push([r.t, 'd', d]); sfx.door(r.closed[d]); tools(); draw(); },
      lamp() { if (!nearLamp()) return; begin(); const r = S.rec; r.lamp ^= 1; r.ev.push([r.t, 'l']); sfx.click(); tools(); draw(); },
      mat() { const r = S.rec; if (r.mat) return; begin(); r.mat = [r.x >> 2, r.y >> 2]; r.ev.push([r.t, 'a', r.mat[0], r.mat[1]]); F.play('put'); tools(); draw(); },
      done() { finishRound(); },
      play() { const p = S.play; if (p.t >= p.end) p.t = 0; p.on = !p.on; tools(); if (p.on) L.start(); },
      closest() { const p = S.play; p.on = false; p.t = p.close; range.value = p.t; tools(); draw(); F.flash(p.closeLabel, 1600, 0.12); },
      results() { friendsSheet(S.pid); },
      back() { if (S.again) S.again(); }
    };
    const act = a => { if (acts[a]) { const b = bar.querySelector('[data-act="' + a + '"]'); if (!b || !b.disabled) acts[a](); } };
    F.acts(acts);
    function restart() { if (S.src === 'friend') startHeist(null, 'friend', { patrol: S.patrol }); else if (S.src === 'daily') { const j = S.job, d = S.day; startHeist(j, 'daily', { day: d }); } else startHeist(S.job, 'job'); }

    // ---------------------------------------------------------------- input
    const toWorld = (px, py) => (V.rot ? [(py - V.oy) / V.s, S.M.h - (px - V.ox) / V.s] : [(px - V.ox) / V.s, (py - V.oy) / V.s]);
    const vecWorld = (vx, vy) => (V.rot ? [vy, -vx] : [vx, vy]);
    F.off(K.drag(C.el, {
      many: true,
      down(p) {
        if (!S || !V || S.over || noteOn()) return false;
        sfx.wake();
        if (S.kind === 'replay') { replayTap(p); return true; }
        if (inp.id == null) { inp.id = p.id; inp.on = true; inp.x0 = p.x; inp.y0 = p.y; inp.px = p.x; inp.py = p.y; inp.sx = inp.sy = 0; kick(); return true; }
        if (S.kind !== 'heist' && inp.aimId == null) { inp.aimId = p.id; inp.aim = toWorld(p.x, p.y); return true; }
        return false;
      },
      move(p) {
        if (S && S.kind === 'replay') { replayTap(p); return; }
        if (p.id === inp.id) { inp.px = p.x; inp.py = p.y; inp.sx = p.x - inp.x0; inp.sy = p.y - inp.y0; }
        else if (p.id === inp.aimId) inp.aim = toWorld(p.x, p.y);
      },
      up(p) { if (p.id === inp.id) { inp.id = null; inp.on = false; inp.sx = inp.sy = 0; if (P.ctl === 'follow' && S && (S.kind === 'heist' || S.kind === 'guard' || S.kind === 'record') && p.moved === false && S.run) { /* a tap: walk there */ inp.go = toWorld(p.x, p.y - lift()); } } if (p.id === inp.aimId) { inp.aimId = null; inp.aim = null; } },
      cancel(p) { if (p.id === inp.id) { inp.id = null; inp.on = false; } if (p.id === inp.aimId) { inp.aimId = null; inp.aim = null; } }
    }));
    F.on(C.el, 'pointermove', e => { if (F.touch || !V || !S || e.buttons) return; const r = C.el.getBoundingClientRect(); inp.hover = toWorld(e.clientX - r.left, e.clientY - r.top); });
    F.on(C.el, 'pointerleave', () => { inp.hover = null; });
    F.on(document, 'keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; held.delete(k); if (k === 'Shift') inp.shift = false; if (k === 'q' || k === 'e') inp.turn = 0; });
    F.on(window, 'blur', () => { held.clear(); inp.shift = false; inp.turn = 0; });
    const lift = () => (F.touch && P.ctl === 'follow' ? 54 : 0);
    // what the player wants, for a body at (x, y) quarters → [sx, sy, run]
    function want(x, y) {
      let vx = 0, vy = 0, run = !!(P.run || inp.shift), far = 0;
      if (held.size) {
        if (held.has('ArrowLeft') || held.has('a')) vx -= 1; if (held.has('ArrowRight') || held.has('d')) vx += 1;
        if (held.has('ArrowUp') || held.has('w')) vy -= 1; if (held.has('ArrowDown') || held.has('s')) vy += 1;
        [vx, vy] = vecWorld(vx, vy);
      } else if (inp.on && P.ctl === 'stick') {
        const m = Math.hypot(inp.sx, inp.sy);
        if (m > 9) { [vx, vy] = vecWorld(inp.sx, inp.sy); far = m; }
        if (far > 74) run = true;
      } else if (inp.on || inp.go) {
        const w = inp.on ? toWorld(inp.px, inp.py - lift()) : inp.go, to = steer(x, y, w);
        vx = to[0] - x; vy = to[1] - y;
        if (Math.hypot(vx, vy) < 0.6) { vx = vy = 0; inp.go = null; }
      }
      const m = Math.hypot(vx, vy);
      if (!m) return [0, 0, false];
      let sx = Math.abs(vx) > m * 0.38 ? Math.sign(vx) : 0, sy = Math.abs(vy) > m * 0.38 ? Math.sign(vy) : 0;
      // nothing moves that way: lean towards the other side of it too (a doorway when standing a little beside it)
      const closed = S.kind === 'heist' ? S.R.F.closed : S.rec.closed, p = G.slide(S.M, closed, x, y, sx, sy);
      if (p[0] === x && p[1] === y && m >= 0.9) { sx = Math.abs(vx) >= 0.5 ? Math.sign(vx) : 0; sy = Math.abs(vy) >= 0.5 ? Math.sign(vy) : 0; }
      return [sx, sy, run];
    }
    // follow the finger around corners: towards the farthest of the next tiles of the way that can be seen in a straight line
    function steer(x, y, w) {
      const M = S.M, tx = K.clamp(Math.floor(w[0]), 0, M.w - 1), ty = K.clamp(Math.floor(w[1]), 0, M.h - 1), goal = [w[0] * 4, w[1] * 4];
      const closed = S.kind === 'heist' ? S.R.F.closed : S.rec.closed, F2 = { closed };
      if ((x >> 2) === tx && (y >> 2) === ty) return goal;
      const way = G.route(M, closed, [x >> 2, y >> 2], [tx, ty]);
      if (!way || !way.length) return goal;
      if (G.los(M, F2, x, y, goal[0], goal[1]) && G.freeAt(M, closed, x + Math.sign(goal[0] - x), y + Math.sign(goal[1] - y))) return goal;
      let pick = way[0];
      for (let i = 1; i < Math.min(4, way.length); i++) { const c = way[i]; if (G.los(M, F2, x, y, G.center(c[0]), G.center(c[1]))) pick = c; else break; }
      return [G.center(pick[0]), G.center(pick[1])];
    }
    const moving = () => held.size || inp.on || inp.go;
    function begin() { if (!S || S.run || S.over) return; S.run = true; S.acc = 0; F.coach.done(); sfx.wake(); L.start(); }
    function kick() { if (!S || S.over || noteOn()) return; if (S.kind === 'heist' || S.kind === 'guard' || S.kind === 'record') { if (!S.run && moving()) begin(); L.start(); } }

    // ---------------------------------------------------------------- time
    function frame(dt) {
      T += dt;
      if (!S) { L.stop(); return; }
      let busy = false;
      if (S.run && !S.over) {
        S.acc += dt;
        while (S.acc >= 0.1 && S.run && !S.over) { S.acc -= 0.1; tick(); }
        busy = true;
        if (!S.over && S.kind === 'heist' && !moving() && !inp.on) { /* time keeps running in a heist */ }
      }
      if (S.kind === 'replay' && S.play.on) {
        S.play.t = Math.min(S.play.end, S.play.t + dt * 10 * S.play.speed);
        range.value = Math.floor(S.play.t);
        if (S.play.t >= S.play.end) { S.play.on = false; tools(); if (S.play.done) { const f = S.play.done; S.play.done = null; f(); } }
        busy = true;
      }
      if (S.fx && S.fx.length) busy = true;
      draw();
      if (!busy) L.stop();
    }
    function tick() {
      if (S.kind === 'heist') heistTick();
      else if (S.kind === 'guard' || S.kind === 'record') recTick();
    }
    function heistTick() {
      const R = S.R, w = want(R.x, R.y), sp = w[2] ? 2 : 1;
      S.prev = { x: R.x, y: R.y };
      G.stepRun(S.W, R, w[0] * sp, w[1] * sp);
      if (R.x !== S.prev.x || R.y !== S.prev.y) { if (++S.steps % (sp === 2 ? 2 : 3) === 0) sfx.step(S.M.floor[G.tileOf(S.M, R.x, R.y)], sp === 2); }
      if (R.loot && R.lootT === R.t) { F.play('coin'); F.flash('Got it. Now out the way you came.', 1600, 0.1); F.say('You have the exhibit'); }
      sfx.near(R);
      if (R.t % 5 === 0) hud();
      if (R.out) endHeist();
    }
    function recTick() {
      const r = S.rec, M = S.M;
      if (r.out) return;
      const w = want(r.x, r.y);
      const p = G.slide(M, r.closed, r.x, r.y, w[0], w[1]), mv = p[0] !== r.x || p[1] !== r.y;
      if (mv) { r.moveDir = G.dirOf(p[0] - r.x, p[1] - r.y); if (r.t % 3 === 0) sfx.step(M.floor[G.tileOf(M, p[0], p[1])], false); }
      r.x = p[0]; r.y = p[1]; r.t++;
      S.keys.forEach(([kx, ky], i) => { if (!r.got[i] && G.tileOf(M, r.x, r.y) === ky * M.w + kx) { r.got[i] = 1; F.play('tick'); F.flash('Key turned', 700, 0.12); if (r.got.filter(Boolean).length === S.keys.length) F.coach.done(); } });
      // the light: where the second finger or the mouse points, else ahead, swinging when Sweep is on
      let aim = r.moveDir;
      const at = inp.aim || (!inp.on && !held.size && inp.hover) || (P.ctl === 'follow' && inp.on && !mv ? toWorld(inp.px, inp.py - lift()) : null);
      if (at) { const ax = at[0] * 4 - r.x, ay = at[1] * 4 - r.y; if (ax * ax + ay * ay > 2) aim = G.wrap(Math.round(Math.atan2(ay, ax) / (Math.PI * 2) * 64)); }
      else if (r.sweep) { const ph = r.t % 32, tri = ph < 16 ? ph - 8 : 24 - ph; aim = G.wrap(r.moveDir + tri * 2); }
      if (inp.turn) { r.moveDir = G.wrap(r.moveDir + inp.turn); aim = r.moveDir; }
      r.a = G.wrap(r.a + K.clamp(G.turn(r.a, aim), -2, 2));
      r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a);
      if (r.t % 5 === 0) { hud(); tools(); }
      const left = G.MAXTAPE - r.t;
      if (left === 100) F.flash('10 seconds to the bell', 1200, 0.1);
      if (left <= 0) { if (S.room[G.tileOf(M, r.x, r.y)] && r.got.filter(Boolean).length === S.keys.length) finishRound(); else failRound(); }
    }
    function failRound() {
      S.rec.out = true; S.run = false; F.play('bad');
      const miss = S.rec.got.filter(Boolean).length < S.keys.length;
      F.result({ title: miss ? 'A key not turned' : 'Not back by the bell', html: '<p class="ck-p">' + (miss ? 'A filed round turns the key at every brass clock.' : 'A round has to end where it began, at the ' + (S.job && S.job.desk ? 'night desk' : 'guard room') + '.') + '</p>', buttons: [{ label: 'Walk it again', go: true, icon: 'restart', run: () => { again(); } }] });
    }
    function again() { if (S.kind === 'guard') startGuard(S.job); else startRecord(S.M.id); }
    // the round is over: back to where it began, then it loops
    function finishRound() {
      const r = S.rec;
      if (r.out || !S.room[G.tileOf(S.M, r.x, r.y)] || r.got.filter(Boolean).length < S.keys.length) return;
      r.out = true; S.run = false;
      const x0 = r.X[0], y0 = r.Y[0];
      while (r.x !== x0 || r.y !== y0) { r.x += Math.sign(x0 - r.x); r.y += Math.sign(y0 - r.y); r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a); }
      while (r.a !== r.a0) { r.a = G.wrap(r.a + K.clamp(G.turn(r.a, r.a0), -2, 2)); r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a); }
      r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a);
      const tape = G.makeTape(r.X, r.Y, r.A, r.ev.filter(e => e[0] < r.X.length)), bad = G.checkTape(S.M, tape, S.room);
      if (bad) { F.snack('That round can’t be filed (' + bad + '). Walk it again.', 'Again', again); return; }
      r.tape = tape; F.play('go');
      if (S.kind === 'guard') thiefTries(); else filed();
    }

    // ---------------------------------------------------------------- the end of a heist
    function endHeist() {
      const R = S.R, o = R.out; S.over = true; S.run = false;
      inp.go = null;
      if (!o.won) {
        sfx.caught(o.why);
        S.fx = [{ t: 0, why: o.why }];
        L.start();
        F.later(() => {
          const why = G.WHY[o.why] || 'Seen';
          if (S.src === 'friend') return friendDone();
          if (S.src === 'job') { const j = D.state.jobs[S.job.id] || (D.state.jobs[S.job.id] = { m: 0, t: 0, n: 0, w: 0 }); j.n++; D.save(); }
          F.result({ title: why, html: '<p class="ck-p nw-why">' + K.esc(caughtLine(o.why)) + '</p>', buttons: [{ label: 'Watch the round', icon: 'eye', run: () => { watchRound(); } }, { label: 'Try again', go: true, icon: 'restart', run: () => { restart(); } }] });
        }, K.still() ? 200 : 900);
        return;
      }
      F.play('win');
      if (S.src === 'friend') return friendDone();
      if (S.src === 'daily') {
        const best = D.state.daily[S.day], better = !best || R.t < best;
        if (better) { D.state.daily[S.day] = R.t; D.save(); }
        K.daily(ID, K.clock(R.t * 100), { day: S.day });
        F.result({ title: 'Out before dawn', stars: G.medalCount(G.medals(S.job, R)), rows: [['Time', K.clock(R.t * 100), better && !!best], ['Streak', K.plural(K.streak(D.state.daily, K.dayKey()).cur, 'night')]], party: true, buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Night Watch, ' + S.day + ': out in ' + K.clock(R.t * 100) }); return false; } }, { label: 'Campaign', go: true, run: () => startJob(P.at || 'g1', { quiet: true }) }] });
        return;
      }
      const job = S.job, m = G.medals(job, R), was = D.state.jobs[job.id] || { m: 0, t: 0, n: 0, w: 0 }, better = !was.t || R.t < was.t;
      D.state.jobs[job.id] = { m: was.m | m, t: better ? R.t : was.t, n: was.n + 1, w: 1 }; D.save();
      const b = STORY.beats[job.id] || {}, next = nextJob(job.id);
      const html = (b.take ? '<div class="nw-swap"><div><span class="ck-k">Taken</span><b>' + K.esc(b.take) + '</b></div>' + (b.leave ? '<div><span class="ck-k">Left in its place</span><b>' + K.esc(b.leave) + '</b></div>' : '') + '</div>' : '') + medalRow(m);
      const show = () => F.result({ title: R.mMax ? 'Out with it' : 'Out unseen', stars: G.medalCount(m), html, rows: [['Time', K.clock(R.t * 100), better && !!was.t], ['Par', K.clock(job.par * 100)]], party: G.medalCount(m) === 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { restart(); } }].concat(next ? [{ label: 'Next job', go: true, icon: 'next', run: () => { startJob(next.id); } }] : [{ label: 'The end', go: true, icon: 'book', run: () => { ending(); } }]) });
      if (b.post && !D.state.read[job.id + 'b']) F.later(() => notes(b.post, () => { D.state.read[job.id + 'b'] = 1; D.save(); show(); }), 500); else F.later(show, 500);
    }
    function caughtLine(why) {
      return ({ 1: 'The flashlight found you. Back out the window.', 2: 'The lamp lit you up and someone looked over.', 3: 'The camera turned your way.', 10: 'You walked right into the guard.', 11: 'The dog barked.', 12: 'The beam broke and the bells rang.', 13: 'The alarm mat rang.', 14: 'The door closed on you.', 15: 'The guard heard you running.', 16: 'The guard saw your footprints in the dust.', 20: 'The case is empty. The Magpie was quicker.', 21: 'The sun came up before you were out.' })[why] || 'Seen.';
    }
    function medalRow(m) {
      const one = (bit, label, on) => '<span class="nw-medal' + (m & bit ? ' on' : '') + '"><i>' + on + '</i>' + label + '</span>';
      return '<div class="nw-medals">' + one(1, 'Unseen', '◐') + one(2, 'Quick', '»') + one(4, 'Light feet', '∴') + '</div>';
    }
    const order = () => G.data.jobs;
    const nextJob = id => { const L2 = order(), i = L2.findIndex(j => j.id === id); return L2[i + 1] || null; };
    const unlocked = id => { const L2 = order(), i = L2.findIndex(j => j.id === id); return i <= 0 || !!(D.state.jobs[L2[i - 1].id] && D.state.jobs[L2[i - 1].id].w) || !!(D.state.jobs[id] && D.state.jobs[id].w); };

    // ---------------------------------------------------------------- the computer thief tries a guard's round
    function thiefTries() {
      const job = S.job, W = G.jobWorld(job, S.rec.tape), c = G.guardCone(P.diff), gen = G.solver(W, c);
      F.flash('The thief is looking for a gap…', 2200, 0.4);
      S.thinking = true; hud();
      const slice = () => {
        if (!S || S.kind !== 'guard') return;
        const t0 = performance.now(); let r;
        do { r = gen.next(); } while (!r.done && performance.now() - t0 < 8);
        if (!r.done) { F.later(slice, 0); return; }
        S.thinking = false;
        const s = r.value, found = s.ok;
        const inp2 = found ? s.inp : (G.bare(W).inp || []);
        const R = G.replay(W, P.diff, inp2, { cone: c, forgive: 0 });
        const tape = S.rec.tape, rec = S.rec;
        const L2 = tape.L, medals = (L2 <= 300 ? 2 : 0) | (!rec.mat ? 4 : 0) | (!rec.closes ? 1 : 0);
        F.flash('', 1);
        watch({ W, inp: inp2, R, cone: c, speed: 2.5, again: () => startGuard(job), title: found ? 'Through the gap' : 'Caught in your light', thief: job.thief || 'pia',
          done: () => guardResult(found, R, medals) });
      };
      F.later(slice, 30);
    }
    function guardResult(found, R, medals) {
      const job = S.job, again2 = () => startGuard(job);
      if (found) {
        F.play('lose');
        const g = STORY.gap[(K.hash(job.id + (D.state.jobs[job.id] ? D.state.jobs[job.id].n : 0)) >>> 0) % STORY.gap.length];
        const j = D.state.jobs[job.id] || (D.state.jobs[job.id] = { m: 0, t: 0, n: 0, w: 0 }); j.n++; D.save();
        F.result({ title: 'The thief got through', html: '<p class="ck-p nw-why">“' + K.esc(g[1]) + '”</p>', buttons: [{ label: 'Watch again', icon: 'eye', run: () => { S.play.t = 0; S.play.on = true; L.start(); tools(); } }, { label: 'Walk it again', go: true, icon: 'restart', run: () => { again2(); } }] });
        return;
      }
      F.play('win');
      const was = D.state.jobs[job.id] || { m: 0, t: 0, n: 0, w: 0 }, tl = S.rec.tape.L;
      D.state.jobs[job.id] = { m: was.m | medals, t: was.t ? Math.min(was.t, tl) : tl, n: was.n + 1, w: 1 }; D.save();
      const b = STORY.beats[job.id] || {}, next = nextJob(job.id);
      const html = '<div class="nw-medals">' + [[2, 'Short round', '◷'], [4, 'No mat', '○'], [1, 'Doors open', '▯']].map(x => '<span class="nw-medal' + (medals & x[0] ? ' on' : '') + '"><i>' + x[2] + '</i>' + x[1] + '</span>').join('') + '</div>';
      const show = () => F.result({ title: 'No way through', stars: G.medalCount(medals), html, rows: [['Round', K.clock(tl * 100)]], party: true, buttons: [{ label: 'Again', icon: 'restart', run: () => { again2(); } }].concat(next ? [{ label: 'Next job', go: true, icon: 'next', run: () => { startJob(next.id); } }] : []) });
      if (b.post && !D.state.read[job.id + 'b']) F.later(() => notes(b.post, () => { D.state.read[job.id + 'b'] = 1; D.save(); show(); }), 300); else show();
    }
    // a replay on the board: the world, a thief's inputs; o.done when it has played
    function watch(o) {
      const R = o.R, end = R.t;
      const W = o.W;
      S = Object.assign({}, S, { kind: 'replay', W, M: W.M, play: { t: 0, end, on: !K.still(), speed: o.speed || 1.6, path: R.path, R, done: o.done, close: 0, closeLabel: '' }, again: o.again || null, pid: o.pid, label: o.title, thiefName: o.thiefName, guardName: o.guardName, result: o.result, over: false, run: false, cone: o.cone, rivalTape: null });
      closest(); range.max = end; range.value = 0;
      if (!S.play.on) { S.play.t = end; if (o.done) { const f = o.done; S.play.done = null; F.later(f, 300); } }
      bars(); fit(); hud(); draw(); L.start();
    }
    // the tick where the light came closest: the thief in front of a guard, nearest
    function closest() {
      const p = S.play, W = S.W; let best = 1e9, bd = 0, bt = 0;
      for (let t = 0; t <= p.end; t++) {
        const F2 = G.frameAt(W, t), x = p.path[t * 2], y = p.path[t * 2 + 1];
        F2.gs.forEach(g => { const vx = x - g.x, vy = y - g.y, d = vx * vx + vy * vy, dot = vx * G.DX[g.a] + vy * G.DY[g.a]; const score = dot > 0 ? d : d * 4; if (score < best) { best = score; bd = d; bt = t; } });
      }
      p.close = bt; p.closeLabel = 'Closest to the light: ' + (Math.sqrt(bd) / 4).toFixed(1) + ' tiles, at ' + K.clock(bt * 100);
    }
    function replayTap(p) { /* the board itself does nothing in a replay */ }
    F.on(range, 'input', () => { if (!S || S.kind !== 'replay') return; const p = S.play; p.on = false; p.t = +range.value; tools(); draw(); if (p.t >= p.end && p.done) { const f = p.done; p.done = null; F.later(f, 200); } });
    function watchRound() {
      if (!S || !S.W) return;
      const job = S.job, src = S.src, day = S.day, R = G.replay(S.W, S.diff, S.R ? S.R.inp : []);
      const lim = Math.max(R.t, S.W.guards.length ? S.W.guards[0].tape.L : 200);
      // the guards' whole round, with the thief standing where it was
      const R2 = G.replay(S.W, S.diff, (S.R ? S.R.inp : []).concat(new Array(Math.max(0, lim - R.t)).fill(12)));
      const back = () => { if (src === 'daily') startHeist(job, 'daily', { day }); else startHeist(job, src, { patrol: S.patrol }); };
      watch({ W: S.W, R: R2.out && R2.t < lim ? R2 : R2, title: 'The round', again: back });
      S.play.end = Math.min(S.play.end, lim); range.max = S.play.end;
    }

    // ---------------------------------------------------------------- friends: send a round, steal one, results back
    function filed() {
      const r = S.rec, tape = r.tape, M = S.M;
      const sh = F.sheet({ title: 'Your round', html: `
        <p class="ck-p">${K.clock(tape.L * 100)} on ${K.esc(M.name)}, ${K.esc(houseName(M.house))}.</p>
        <div class="ck-fields">
          <label class="ck-field"><span class="ck-k">Your name</span><input class="ck-in nw-name" maxlength="16" value="${K.esc(P.name)}" placeholder="The guard"></label>
          <label class="ck-field"><span class="ck-k">Your bet</span><input class="ck-in nw-bet" maxlength="40" placeholder="Loser buys the pizza"></label>
        </div>`, buttons: [
        { label: 'Walk again', icon: 'restart', run: () => { startRecord(M.id); } },
        { label: 'Pass it over', icon: 'users', run: s => { const p = mine(s); handOver(p); } },
        { label: 'Send', go: true, icon: 'share', run: s => { const p = mine(s); sendPatrol(p); return false; } }] });
      const mine = s => {
        const name = G.tidy(s.q('.nw-name').value, 16) || 'A guard', bet = G.tidy(s.q('.nw-bet').value, 40);
        P.set('name', name);
        const code = G.packPatrol({ map: M.id, name, bet, diff: P.diff, tape }), id = G.patrolId(code);
        if (!D.state.pv.some(x => x.id === id)) { D.state.pv.unshift({ id, code, mine: 1, made: Date.now(), res: [] }); D.state = clean(D.state); D.save(); }
        return G.unpackPatrol(code);
      };
      sh.body.append(K.el('button', { type: 'button', class: 'ck-b soft full nw-test', html: K.icon('robot') + '<span>Let the computer thief try it</span>', onclick: () => { const p = mine(sh); sh.close(); testPatrol(p); } }));
    }
    function sendPatrol(p) {
      const url = linkBase() + '#nw=' + p.code;
      const txt = p.name + ' recorded a night patrol' + (p.bet ? ' and bets: ' + p.bet : '') + '. Can you get the exhibit out?';
      K.share({ title: 'Night Watch', text: txt, url });
      F.sheet({ title: 'The link', html: '<p class="ck-p">Anyone who opens it steals against your round. Their result comes back as a link too.</p><input class="ck-in nw-link" readonly value="' + K.esc(url) + '" aria-label="The link">', buttons: [{ label: 'Copy', icon: 'copy', go: true, run: () => { K.copy(url, 'Link copied'); return false; } }] });
    }
    function testPatrol(p) {
      const W = G.patrolWorld(p), c = G.cone(G.DIFF[p.diff]), gen = G.solver(W, G.DIFF[p.diff]);
      F.flash('The thief is looking for a gap…', 2000, 0.4);
      const slice = () => { const t0 = performance.now(); let r; do { r = gen.next(); } while (!r.done && performance.now() - t0 < 8); if (!r.done) { F.later(slice, 0); return; }
        const s = r.value, inp2 = s.ok ? s.inp : (G.bare(W).inp || []), R = G.replay(W, p.diff, inp2);
        F.flash('', 1);
        watch({ W, R, speed: 2.5, title: s.ok ? 'A gap' : 'Airtight', again: () => startRecord(p.map), done: () => F.result({ title: s.ok ? 'The computer got through' : 'The computer was caught', html: '<p class="ck-p">' + (s.ok ? 'Your friends might find that gap too.' : 'A good round. A person may still find a way.') + '</p>', buttons: [{ label: 'Walk again', icon: 'restart', run: () => startRecord(p.map) }, { label: 'Send', go: true, icon: 'share', run: () => { sendPatrol(p); return false; } }] }) });
      };
      F.later(slice, 30);
    }
    function handOver(p) {
      S = { kind: 'heist', src: 'friend', job: null, M: G.mapOf(p.map), W: G.patrolWorld(p), patrol: p, diff: p.diff, run: false, acc: 0, over: false, steps: 0, local: true };
      S.R = G.newRun(S.W, S.diff); bars(); fit(); hud(); draw();
      notes([['note', 'Hand it to the thief. ' + p.name + '’s round starts when the thief first moves.']], () => {});
    }
    function stealFriend(p) {
      startHeist(null, 'friend', { patrol: p });
      notes([['note', p.name + ' recorded this round' + (p.bet ? ', and bets: “' + p.bet + '”' : '') + '. Take the exhibit and get out.']], () => {});
    }
    function friendDone() {
      const R = S.R, p = S.patrol, won = !!R.out.won, name = P.name || 'A thief';
      const res = { name, inp: R.inp };
      D.state.tries.unshift({ id: p.id, guard: p.name, won: won ? 1 : 0, t: R.t, at: Date.now() }); D.state = clean(D.state);
      const pv = D.state.pv.find(x => x.id === p.id);
      if (S.local && pv) { pv.res.unshift({ who: 'Here', won: won ? 1 : 0, t: R.t, why: won ? 0 : R.out.why, run: G.packRun(R.inp), at: Date.now() }); D.state = clean(D.state); }
      D.save();
      if (S.local) { showResult(p, { name: 'The thief', inp: R.inp, run: R, won, t: R.t, why: won ? 0 : R.out.why }, true); return; }
      const sh = F.result({ title: won ? 'Out with it' : (G.WHY[R.out.why] || 'Seen'), html: '<p class="ck-p">' + (won ? 'You beat ' + K.esc(p.name) + '’s round in ' + K.clock(R.t * 100) + '.' : K.esc(caughtLine(R.out.why))) + '</p><label class="ck-field"><span class="ck-k">Your name</span><input class="ck-in nw-name" maxlength="16" value="' + K.esc(P.name) + '" placeholder="The thief"></label>', party: won,
        buttons: [{ label: 'Try again', icon: 'restart', run: () => { stealFriend(p); } }, { label: 'Send result', go: true, icon: 'share', run: s => { const n = G.tidy(s.q('.nw-name').value, 16) || 'A thief'; P.set('name', n); const url = linkBase() + '#nwr=' + G.packResult(p.code, { name: n, inp: R.inp }); K.share({ title: 'Night Watch', text: n + (won ? ' got out of your round in ' + K.clock(R.t * 100) + '.' : ' was caught on your round.') + ' Watch the replay:', url }); return false; } }] });
      return sh;
    }
    // a result link: both runs side by side in time, and the table
    function showResult(p, r, local) {
      let pv = D.state.pv.find(x => x.id === p.id);
      if (!local) {
        if (!pv) { D.state.pv.unshift({ id: p.id, code: p.code, mine: 0, made: Date.now(), res: [] }); D.state = clean(D.state); pv = D.state.pv.find(x => x.id === p.id); }
        if (pv && !pv.res.some(x => x.who === r.name && x.run === G.packRun(r.inp))) { pv.res.unshift({ who: r.name, won: r.won ? 1 : 0, t: r.t, why: r.why, run: G.packRun(r.inp), at: Date.now() }); D.state = clean(D.state); }
        D.save();
      }
      const W = G.patrolWorld(p), R = G.replay(W, p.diff, r.inp);
      S = { kind: 'heist', src: 'friend', patrol: p, M: W.M, W };
      watch({ W, R, title: r.won ? r.name + ' got out' : r.name + ' was caught', pid: p.id, thiefName: r.name, guardName: p.name, result: r.won ? 'Out' : 'Caught' });
    }

    function friendsSheet(focus) {
      const pv = D.state.pv, tries = D.state.tries;
      // who is ahead: per name, their wins against your rounds and yours against theirs
      const tab = {};
      pv.filter(x => x.mine).forEach(x => x.res.forEach(r => { if (r.who === 'Here') return; const t = tab[r.who] || (tab[r.who] = { you: 0, them: 0 }); if (r.won) t.them++; else t.you++; }));
      tries.forEach(r => { const t = tab[r.guard] || (tab[r.guard] = { you: 0, them: 0 }); if (r.won) t.you++; else t.them++; });
      const names = Object.keys(tab);
      const rows = names.length ? '<table class="nw-table"><tr><th></th><th>You</th><th>Them</th></tr>' + names.map(n => '<tr><td>' + K.esc(n) + '</td><td>' + tab[n].you + '</td><td>' + tab[n].them + '</td></tr>').join('') + '</table>' : '<p class="ck-empty">Nobody yet. Send a round from ⋯ to a friend.</p>';
      const list = pv.map(x => { const p = G.unpackPatrol(x.code); if (p.error) return ''; return '<div class="ck-card nw-pv' + (x.id === focus ? ' on' : '') + '"><b>' + (x.mine ? 'Your round' : K.esc(p.name) + '’s round') + ' · ' + K.esc(G.mapOf(p.map).name) + '</b><div class="ck-list">' + (x.res.length ? x.res.map((r, i) => '<button class="ck-row" data-pv="' + x.id + '" data-r="' + i + '"><span class="main">' + K.esc(r.who) + '</span><span class="sub">' + (r.won ? 'Out in ' + K.clock(r.t * 100) : 'Caught at ' + K.clock(r.t * 100)) + '</span></button>').join('') : '<p class="ck-dim">No results yet.</p>') + '</div>' + (x.mine ? '<button class="ck-b sm soft" data-send="' + x.id + '">' + K.icon('share') + 'Send again</button>' : '<button class="ck-b sm soft" data-steal="' + x.id + '">' + K.icon('next') + 'Steal it</button>') + '</div>'; }).join('');
      const s = F.sheet({ title: 'Friends', html: '<h3 class="ck-h">Who is ahead</h3>' + rows + (list ? '<h3 class="ck-h">Rounds</h3>' + list : '') });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-pv],[data-send],[data-steal]'); if (!b) return;
        const x = D.state.pv.find(q => q.id === (b.dataset.pv || b.dataset.send || b.dataset.steal)); if (!x) return;
        const p = G.unpackPatrol(x.code); if (p.error) return;
        s.close();
        if (b.dataset.send) sendPatrol(p);
        else if (b.dataset.steal) stealFriend(p);
        else { const r = x.res[+b.dataset.r], inp2 = G.unpackRun(r.run) || []; showResult(p, { name: r.who, inp: inp2, won: !!r.won, t: r.t, why: r.why }, true); }
      });
    }
    function pickMap() {
      const reach = Math.max(0, ...order().filter(j => D.state.jobs[j.id] && D.state.jobs[j.id].w).map(j => j.h)) + 1;
      const maps = G.data.maps.filter(m => m.house < Math.max(1, reach + (reach >= 6 ? 0 : 0)) || m.house === 0);
      const s = F.sheet({ title: 'Patrol for a friend', html: '<div class="ck-list">' + maps.map(m => '<button class="ck-row" data-map="' + m.id + '"><span class="main">' + K.esc(m.name) + '</span><span class="sub">' + K.esc(houseName(m.house)) + '</span></button>').join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-map]'); if (b) { s.close(); startRecord(b.dataset.map); } });
    }
    const houseName = h => (STORY && STORY.houses[h] ? STORY.houses[h].name : '');
    // a link that came with the address
    function fromLink() {
      const h = hashCode(); if (!h) return false;
      clearHash();
      if (h.kind === 'nw') { const p = G.unpackPatrol(h.code); if (p.error) { refused(p.error); return false; } stealFriend(p); return true; }
      const r = G.unpackResult(h.code); if (r.error) { refused(r.error); return false; }
      showResult(r.patrol, r);
      return true;
    }
    function refused(why) { F.later(() => F.sheet({ mid: true, title: 'This link can’t be played', html: '<p class="ck-p">' + K.esc(why) + '</p>', buttons: [{ label: 'OK', go: true }] }), 50); }
    F.on(window, 'hashchange', () => { if (ready && hashCode()) { F.unsheet(); endNotes(true); fromLink(); } });

    // ---------------------------------------------------------------- sheets: jobs, journal, settings, the end
    function jobsSheet() {
      const L2 = order(), byH = [0, 1, 2, 3, 4, 5].map(h => L2.filter(j => j.h === h));
      const html = byH.map((list, h) => {
        const open2 = unlocked(list[0].id), done = list.filter(j => D.state.jobs[j.id] && D.state.jobs[j.id].w).length;
        return '<section class="nw-house' + (open2 ? '' : ' shut') + '"><h3 class="ck-h">' + K.esc(houseName(h)) + ' <span class="ck-dim">' + done + '/' + list.length + '</span></h3>' +
          (open2 ? '<p class="ck-dim nw-hl">' + K.esc(STORY.houses[h].line) + '</p>' : '') +
          '<div class="ck-cells">' + list.map((j, i) => { const st = D.state.jobs[j.id], ok = unlocked(j.id); return '<button class="ck-cell' + (st && st.w ? ' done' : '') + '" data-job="' + j.id + '"' + (S && S.job && S.job.id === j.id ? ' aria-current="true"' : '') + (ok ? '' : ' disabled') + ' aria-label="' + K.esc(j.name) + '"><span class="nw-cn">' + (j.kind === 'guard' ? K.icon('flash') : (i + 1)) + '</span><span class="nw-cl">' + K.esc(j.name) + '</span>' + (st && st.w ? K.stars(G.medalCount(st.m)) : ok ? '' : K.icon('lock')) + '</button>'; }).join('') + '</div></section>';
      }).join('');
      const s = F.sheet({ title: 'Jobs', full: true, html });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-job]'); if (b && !b.disabled) { s.close(); startJob(b.dataset.job); } });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function journal() {
      const L2 = order(), who = k => (STORY.people[k] || { name: k }).name;
      let html = '';
      [0, 1, 2, 3, 4, 5].forEach(h => {
        const lines = [];
        L2.filter(j => j.h === h).forEach(j => { const b = STORY.beats[j.id]; if (!b) return; ['a', 'b'].forEach(x => { if (D.state.read[j.id + x]) (x === 'a' ? b.pre : b.post).forEach(l => lines.push(l)); }); });
        if (lines.length) html += '<h3 class="ck-h">' + K.esc(houseName(h)) + '</h3>' + lines.map(l => '<p class="nw-line"><b>' + K.esc(who(l[0])) + '</b> ' + K.esc(l[1]) + '</p>').join('');
      });
      if (D.state.end && STORY.endings[D.state.end]) html += '<h3 class="ck-h">The end</h3>' + STORY.endings[D.state.end].lines.map(l => '<p class="nw-line"><b>' + K.esc(who(l[0])) + '</b> ' + K.esc(l[1]) + '</p>').join('');
      const swaps = L2.filter(j => D.state.jobs[j.id] && D.state.jobs[j.id].w && STORY.beats[j.id] && STORY.beats[j.id].take);
      const book = swaps.length ? '<h3 class="ck-h">The case book</h3><div class="ck-list">' + swaps.map(j => '<div class="ck-row"><span class="main">' + K.esc(STORY.beats[j.id].take) + '</span><span class="sub">' + K.esc(STORY.beats[j.id].leave || '…') + '</span></div>').join('') + '</div>' : '';
      F.sheet({ title: 'Journal', full: true, html: (html || '<p class="ck-empty">Nothing yet.</p>') + book });
    }
    function ending() {
      const E = STORY.endings, keys = Object.keys(E);
      const s = F.sheet({ title: 'What do you leave in its place?', stay: true, html: '<div class="ck-list">' + keys.map(k => '<button class="ck-row" data-end="' + k + '"><span class="main">' + K.esc(E[k].label) + '</span></button>').join('') + '</div>' });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-end]'); if (!b) return; s.close(); D.state.end = b.dataset.end; D.save(); notes(E[b.dataset.end].lines, () => { F.confetti(); F.result({ title: 'Night Watch', html: '<p class="ck-p">The end. The other endings wait in the last job, and every round can be sent to a friend.</p>', buttons: [{ label: 'Journal', icon: 'book', run: () => { journal(); } }, { label: 'OK', go: true }] }); }); });
    }
    function settings() {
      const box = K.el('div', { class: 'nw-set' });
      const row = (label, node) => box.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]));
      row('Light', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (S && S.kind === 'heist' && S.src !== 'friend' && !S.run) restart(); } }));
      row('Controls', K.seg({ options: [['stick', 'Stick'], ['follow', 'Follow finger']], value: P.ctl, onChange: v => { P.set('ctl', v); } }));
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); sfx.amb(); } }));
      box.append(K.toggle({ label: 'Room tone and humming', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); sfx.amb(); } }));
      box.append(K.toggle({ label: 'Left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); if (S) bars(); } }));
      box.append(K.toggle({ label: 'Show the guards’ routes', value: !!P.routes, onChange: v => { P.set('routes', v ? 1 : 0); if (S) bars(); draw(); } }));
      box.append(K.toggle({ label: 'Dust in the light', value: !!P.motes, onChange: v => { P.set('motes', v ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('nw-big', !!v); } }));
      box.append(K.el('button', { type: 'button', class: 'ck-b no full nw-over', onclick: () => { F.confirm({ title: 'Start over?', text: 'Every job, medal and page of the journal is forgotten. Rounds of friends stay.', ok: 'Start over', no: true }).then(y => { if (!y) return; const keep = { pv: D.state.pv, tries: D.state.tries }; D.state = clean(keep); D.save(); F.unsheet(); startJob('g1'); }); } }, [K.el('span', {}, 'Start over')]));
      F.sheet({ title: 'Settings', node: box });
    }

    // ---------------------------------------------------------------- story notes over the board
    let queue = [], after = null;
    const noteOn = () => !note.hidden;
    let last = '';
    function notes(lines, done, end) {
      queue = lines.slice(); after = done; last = end || (S && S.run === false && !S.over && S.kind !== 'replay' ? 'Tap to begin' : 'Tap to close'); pauseAll(); showNote();
    }
    function showNote() {
      const l = queue.shift();
      if (!l) { endNotes(); return; }
      const who = STORY.people[l[0]] || { name: '' };
      note.querySelector('.nw-note-who').textContent = l[0] === 'note' ? '' : who.name;
      note.querySelector('.nw-note-text').textContent = l[1];
      note.querySelector('.nw-more').textContent = queue.length ? 'Tap to go on' : last;
      note.dataset.who = l[0];
      note.hidden = false; note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
      F.say(who.name + ': ' + l[1]);
    }
    const nextNote = () => { F.play('card'); showNote(); };
    function endNotes(silent) { note.hidden = true; queue = []; const f = after; after = null; if (f && !silent) f(); draw(); }
    F.on(note, 'click', e => { if (e.target.closest('.nw-skip')) { endNotes(); return; } nextNote(); });

    // ---------------------------------------------------------------- the numbers
    function hud() {
      if (!S) return;
      const set = (k, a, b) => { F.q('[data-k="' + k + '"]').textContent = a; F.q('[data-v="' + k + '"]').textContent = b; };
      if (S.kind === 'heist') {
        const R = S.R, lim = S.W.limit;
        set('a', S.src === 'daily' ? 'Tonight' : S.src === 'friend' ? 'Round of' : 'Job ' + (order().indexOf(S.job) + 1), S.src === 'friend' ? S.patrol.name : S.job.name);
        set('b', 'Dawn in', K.clock(Math.max(0, lim - R.t) * 100));
        set('c', 'Exhibit', R.loot ? 'In the bag' : '—');
      } else if (S.kind === 'guard' || S.kind === 'record') {
        const r = S.rec;
        set('a', S.kind === 'guard' ? 'Job ' + (order().indexOf(S.job) + 1) : 'Round', S.kind === 'guard' ? S.job.name : S.M.name);
        set('b', S.thinking ? 'Thief' : 'Bell in', S.thinking ? 'looking…' : K.clock(Math.max(0, G.MAXTAPE - r.t) * 100));
        if (S.keys.length) set('c', 'Keys', r.got.filter(Boolean).length + ' of ' + S.keys.length); else set('c', 'Shut', String(r.closed.reduce((a, b) => a + b, 0)) + (r.mat ? ' · mat' : ''));
      } else if (S.kind === 'replay') {
        set('a', 'Replay', S.label || '');
        set('b', S.thiefName ? 'Thief' : 'Time', S.thiefName || K.clock(S.play.end * 100));
        set('c', S.guardName ? 'Guard' : 'Result', S.guardName || (S.play.R.out ? (S.play.R.out.won ? 'Out' : 'Caught') : '—'));
      }
      C.el.setAttribute('aria-label', describe());
    }
    function describe() {
      if (!S || !S.M) return 'The museum floor';
      if (S.kind === 'heist') { const R = S.R, F2 = R.F; return 'You are at ' + (R.x >> 2) + ', ' + (R.y >> 2) + '. ' + F2.gs.map((g, i) => 'Guard ' + (i + 1) + ' at ' + (g.x >> 2) + ', ' + (g.y >> 2)).join('. ') + '. The exhibit is at ' + S.W.ex.join(', ') + '.'; }
      return S.M.name;
    }

    // ---------------------------------------------------------------- the picture
    function layout() { fit(); draw(); }
    function fit() {
      if (!S || !S.M) return;
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      C.size(w, h);
      const M = S.M, rot = h > w * 1.08 && M.w > M.h, mw = rot ? M.h : M.w, mh = rot ? M.w : M.h, s = Math.min(w / mw, h / mh);
      V = { w, h, s, rot, mw, mh, ox: (w - mw * s) / 2, oy: (h - mh * s) / 2, k: C.k, map: M.id, job: S.job ? S.job.id : '' };
      paintStatic();
      if (!dark) dark = document.createElement('canvas');
      const dk = Math.min(1.5, C.k); dark.width = Math.round(w * dk); dark.height = Math.round(h * dk); V.dk = dk;
    }
    function setT(g, k) { const s = V.s * k; if (!V.rot) g.setTransform(s, 0, 0, s, V.ox * k, V.oy * k); else g.setTransform(0, s, -s, 0, (V.ox + V.mw * V.s) * k, V.oy * k); }
    F.onTheme(() => draw());
    const hash = (x, y, s) => ((K.hash(s + ':' + x + ',' + y) >>> 0) % 1000) / 1000;

    // the floors, walls and things that stay where they are, once per size
    function paintStatic() {
      const M = S.M, k = C.k;
      if (!bgCanvas) bgCanvas = document.createElement('canvas');
      bgCanvas.width = C.el.width; bgCanvas.height = C.el.height;
      const g = bgCanvas.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#060a18'; g.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
      setT(g, k);
      const px = 1 / V.s;
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        const i = y * M.w + x, c = M.rows[y][x];
        if (M.walk[i] || c === 'b') floor(g, M, x, y, c, px);
      }
      // benches
      M.benches.forEach(([x, y]) => bench(g, x, y));
      // walls with a lighter edge where they meet a floor
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        const c = M.rows[y][x]; if (!/[#A=]/.test(c)) continue;
        g.fillStyle = '#0a0f22'; g.fillRect(x - 0.01, y - 0.01, 1.02, 1.02);
      }
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        const c = M.rows[y][x]; if (!/[#A=]/.test(c)) continue;
        const open2 = (dx, dy) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < M.w && Y < M.h && !/[#A=]/.test(M.rows[Y][X]); };
        g.fillStyle = '#26315a';
        if (open2(0, 1)) g.fillRect(x, y + 0.84, 1, 0.16);
        if (open2(0, -1)) g.fillRect(x, y, 1, 0.1);
        if (open2(1, 0)) g.fillRect(x + 0.88, y, 0.12, 1);
        if (open2(-1, 0)) g.fillRect(x, y, 0.12, 1);
        g.fillStyle = '#131a36'; g.fillRect(x + 0.18, y + 0.18, 0.64, 0.64);
        if (c === 'A') painting(g, M, x, y);
        if (c === '=') windowPane(g, M, x, y);
      }
      // plinths and what stands on them
      M.plinths.forEach(([x, y], n) => { if (S.W && S.W.ex && S.W.ex[0] === x && S.W.ex[1] === y) plinth(g, x, y, null); else plinth(g, x, y, M.house, n); });
      // door frames
      M.doors.forEach(([x, y]) => { const hz = M.walk[y * M.w + x - 1] && M.walk[y * M.w + x + 1]; g.fillStyle = '#2b2018'; if (hz) { g.fillRect(x, y + 0.02, 1, 0.08); g.fillRect(x, y + 0.9, 1, 0.08); } else { g.fillRect(x + 0.02, y, 0.08, 1); g.fillRect(x + 0.9, y, 0.08, 1); } });
      // the guard room: a desk with monitors
      if (M.guard) desk(g, M.guard[0], M.guard[1], M, true);
      if (S.job && S.job.desk) desk(g, S.job.desk[0], S.job.desk[1], M, false);
      // the way in and out
    }
    function floor(g, M, x, y, c, px) {
      const f = c === 'b' ? 0 : M.floor[y * M.w + x];
      if (f === 1) {      // marble: cream squares, gray veins
        g.fillStyle = (x + y) % 2 ? '#cfcac0' : '#bdb8ad'; g.fillRect(x, y, 1, 1);
        g.strokeStyle = 'rgba(90,86,80,.35)'; g.lineWidth = px; g.strokeRect(x + px / 2, y + px / 2, 1 - px, 1 - px);
        g.strokeStyle = 'rgba(120,116,110,.35)'; g.lineWidth = px * 1.2; g.beginPath(); const h = hash(x, y, 'v'); g.moveTo(x, y + h); g.quadraticCurveTo(x + 0.5, y + 1 - h, x + 1, y + h * 0.6); g.stroke();
      } else if (f === 2) { // carpet: wine red with a gold border near its edges
        g.fillStyle = '#6d1f2d'; g.fillRect(x, y, 1, 1);
        g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 4; i++) g.fillRect(x, y + i * 0.25, 1, 0.06);
        const edge = (dx, dy) => { const X = x + dx, Y = y + dy; return !(X >= 0 && Y >= 0 && X < M.w && Y < M.h && M.floor[Y * M.w + X] === 2 && M.walk[Y * M.w + X]) && !(X >= 0 && Y >= 0 && X < M.w && Y < M.h && M.rows[Y][X] === 'b') && !(X >= 0 && Y >= 0 && X < M.w && Y < M.h && /[PX]/.test(M.rows[Y][X])); };
        g.fillStyle = '#b3893d';
        if (edge(0, -1)) g.fillRect(x, y + 0.12, 1, 0.06); if (edge(0, 1)) g.fillRect(x, y + 0.82, 1, 0.06);
        if (edge(-1, 0)) g.fillRect(x + 0.12, y, 0.06, 1); if (edge(1, 0)) g.fillRect(x + 0.82, y, 0.06, 1);
      } else if (f === 4) { // the guard room: linoleum
        g.fillStyle = '#4d5d58'; g.fillRect(x, y, 1, 1); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = px; g.strokeRect(x, y, 0.5, 0.5); g.strokeRect(x + 0.5, y + 0.5, 0.5, 0.5);
      } else {            // parquet: herringbone of warm planks
        const flip = (x + y) % 2;
        for (let i = 0; i < 3; i++) {
          const h = hash(x * 3 + i, y, 'p'); g.fillStyle = h < 0.33 ? '#7a5534' : h < 0.66 ? '#6a4829' : '#85603b';
          if (flip) g.fillRect(x + i / 3, y, 1 / 3, 1); else g.fillRect(x, y + i / 3, 1, 1 / 3);
        }
        g.fillStyle = 'rgba(40,24,12,.55)';
        for (let i = 0; i <= 3; i++) { if (flip) g.fillRect(x + i / 3 - px / 2, y, px, 1); else g.fillRect(x, y + i / 3 - px / 2, 1, px); }
        if (f === 3) { // dust over it
          g.fillStyle = 'rgba(200,192,170,.42)'; g.fillRect(x, y, 1, 1);
          for (let i = 0; i < 9; i++) { const a = hash(x * 9 + i, y, 'd'), b = hash(x, y * 9 + i, 'e'); g.fillStyle = 'rgba(230,224,206,.55)'; g.fillRect(x + a, y + b, px * 1.6, px * 1.6); }
        }
      }
    }
    function bench(g, x, y) {
      g.fillStyle = 'rgba(0,0,0,.35)'; K.rr(g, x + 0.1, y + 0.32, 0.86, 0.44, 0.06); g.fill();
      g.fillStyle = '#4a3322'; K.rr(g, x + 0.05, y + 0.26, 0.9, 0.42, 0.06); g.fill();
      g.fillStyle = '#5e432d'; for (let i = 0; i < 3; i++) g.fillRect(x + 0.08, y + 0.3 + i * 0.13, 0.84, 0.08);
    }
    function plinth(g, x, y, house, n) {
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 0.16, y + 0.18, 0.8, 0.8);
      g.fillStyle = '#9b9384'; g.fillRect(x + 0.08, y + 0.08, 0.84, 0.84);
      g.fillStyle = '#d6cfbf'; g.fillRect(x + 0.12, y + 0.1, 0.76, 0.74);
      if (house == null) return;
      thing(g, x + 0.5, y + 0.47, HOUSE_ITEMS[house], n, 0.34);
    }
    // what stands on a plinth, by house: drawn small, from above
    function thing(g, cx, cy, kind, n, r) {
      const v = (n || 0) % 3;
      g.save(); g.translate(cx, cy);
      g.lineWidth = r * 0.12; g.strokeStyle = 'rgba(30,24,18,.75)';
      if (kind === 'clock') { g.fillStyle = v === 1 ? '#6b4a2a' : '#8a6a3c'; K.rr(g, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6, r * 0.3); g.fill(); g.stroke(); g.fillStyle = '#efe6cf'; g.beginPath(); g.arc(0, 0, r * 0.55, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.42); g.moveTo(0, 0); g.lineTo(r * 0.3, r * 0.1); g.stroke(); }
      else if (kind === 'bone') { g.fillStyle = '#e8e0c8'; if (v === 0) { g.beginPath(); g.ellipse(0, 0, r * 0.7, r * 0.6, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3a3024'; g.beginPath(); g.arc(-r * 0.25, -r * 0.1, r * 0.16, 0, 7); g.arc(r * 0.25, -r * 0.1, r * 0.16, 0, 7); g.fill(); } else { const bone = (c, w) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.32 + w; g.beginPath(); g.moveTo(-r * 0.75, -r * 0.45); g.lineTo(r * 0.75, r * 0.45); g.stroke(); [[-0.75, -0.45], [0.75, 0.45]].forEach(p => { g.beginPath(); g.arc(p[0] * r, p[1] * r, r * 0.26 + w / 2, 0, 7); g.fill(); }); }; bone('#4a3f2e', r * 0.2); bone('#f4ecd8', 0); } }
      else if (kind === 'ship') { g.fillStyle = '#6b4a2a'; g.beginPath(); g.moveTo(-r * 0.9, 0); g.quadraticCurveTo(-r * 0.5, -r * 0.55, r * 0.9, 0); g.quadraticCurveTo(-r * 0.5, r * 0.55, -r * 0.9, 0); g.fill(); g.stroke(); g.fillStyle = '#efe6cf'; g.fillRect(-r * 0.4, -r * 0.08, r * 0.8, r * 0.16); }
      else if (kind === 'gem') { g.fillStyle = ['#5fb7d6', '#c2525f', '#6fbf73'][v]; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(r * 0.6, 0); g.lineTo(0, r * 0.7); g.lineTo(-r * 0.6, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(r * 0.2, -r * 0.1); g.lineTo(-r * 0.2, -r * 0.1); g.fill(); }
      else if (kind === 'mask') { g.fillStyle = ['#d9b45a', '#e8e0d0', '#9b3a4a'][v]; g.beginPath(); g.ellipse(0, 0, r * 0.62, r * 0.78, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1d1712'; g.beginPath(); g.ellipse(-r * 0.24, -r * 0.15, r * 0.14, r * 0.09, 0, 0, 7); g.ellipse(r * 0.24, -r * 0.15, r * 0.14, r * 0.09, 0, 0, 7); g.fill(); }
      else { g.fillStyle = '#3d3a44'; g.beginPath(); g.arc(0, 0, r * 0.75, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#8c8798'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(Math.cos(i * 2.1) * r * 0.4, Math.sin(i * 2.1) * r * 0.4, r * 0.15, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.12, 0, 7); g.fill(); }
      g.restore();
    }
    function painting(g, M, x, y) {
      // the frame sits on the wall face that looks into the room
      const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(d => { const X = x + d[0], Y = y + d[1]; return X >= 0 && Y >= 0 && X < M.w && Y < M.h && M.walk[Y * M.w + X]; });
      const d = dirs[0] || [0, 1], hz = !d[0];
      const fx = hz ? x + 0.08 : (d[0] > 0 ? x + 0.5 : x - 0.1), fy = hz ? (d[1] > 0 ? y + 0.5 : y - 0.1) : y + 0.08, fw = hz ? 0.84 : 0.6, fh = hz ? 0.6 : 0.84;
      g.fillStyle = '#c29a43'; g.fillRect(fx, fy, fw, fh);
      const pal = [['#2d4a6b', '#d9b45a', '#a8473a'], ['#3e5a3a', '#e3d6a8', '#6b8fb0'], ['#5b3550', '#e0a260', '#2b3c5e']][(x + y) % 3];
      g.fillStyle = pal[0]; g.fillRect(fx + 0.07, fy + 0.07, fw - 0.14, fh - 0.14);
      g.fillStyle = pal[1]; g.beginPath(); g.arc(fx + fw * 0.66, fy + fh * 0.36, Math.min(fw, fh) * 0.14, 0, 7); g.fill();
      g.fillStyle = pal[2]; g.beginPath(); g.moveTo(fx + 0.07, fy + fh - 0.07); g.lineTo(fx + fw * 0.4, fy + fh * 0.45); g.lineTo(fx + fw - 0.07, fy + fh - 0.07); g.fill();
    }
    function windowPane(g, M, x, y) {
      g.fillStyle = '#1c2c52'; g.fillRect(x + 0.1, y + 0.35, 0.8, 0.3);
      g.fillStyle = '#7f9fd6'; g.fillRect(x + 0.14, y + 0.42, 0.72, 0.16);
      g.fillStyle = '#1c2c52'; g.fillRect(x + 0.48, y + 0.36, 0.04, 0.28);
    }
    function desk(g, x, y, M, monitors) {
      g.save(); g.translate(x + 0.5, y + 0.5);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-0.42, -0.86, 0.94, 0.5);
      g.fillStyle = '#5a4634'; g.fillRect(-0.46, -0.92, 0.92, 0.46);
      if (monitors) { for (let i = 0; i < 3; i++) { g.fillStyle = '#0f1a1c'; g.fillRect(-0.4 + i * 0.28, -0.88, 0.24, 0.16); g.fillStyle = '#4fd1c5'; g.globalAlpha = 0.55; g.fillRect(-0.38 + i * 0.28, -0.86, 0.2, 0.12); g.globalAlpha = 1; } }
      else { g.fillStyle = '#e9d9a8'; g.beginPath(); g.arc(0.28, -0.72, 0.09, 0, 7); g.fill(); g.fillStyle = '#efe7d4'; g.fillRect(-0.3, -0.8, 0.34, 0.24); }
      g.fillStyle = '#2b2f3d'; g.beginPath(); g.arc(0, -0.2, 0.16, 0, 7); g.fill();
      g.restore();
    }
    function entrance(g, M, en) {
      const [x, y] = en, border = x === 0 || y === 0 || x === M.w - 1 || y === M.h - 1;
      g.save(); g.translate(x + 0.5, y + 0.5);
      if (border) {
        g.fillStyle = '#3c3326'; g.fillRect(-0.4, -0.4, 0.8, 0.8);
        const out = x === 0 ? [-1, 0] : x === M.w - 1 ? [1, 0] : y === 0 ? [0, -1] : [0, 1];
        g.rotate(Math.atan2(out[1], out[0]));
        g.strokeStyle = '#9fe6ff'; g.lineWidth = 0.07; g.lineCap = 'round';
        for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(-0.2 + i * 0.22, -0.22); g.lineTo(0.02 + i * 0.22, 0); g.lineTo(-0.2 + i * 0.22, 0.22); g.stroke(); }
      } else {
        g.strokeStyle = '#9fe6ff'; g.lineWidth = 0.06; g.beginPath(); g.arc(0, 0, 0.32, 0, 7); g.stroke();
        g.beginPath(); g.arc(0, 0, 0.18, 0, 7); g.stroke();
        g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(0, 0, 0.06, 0, 7); g.fill();
      }
      g.restore();
    }

    // ---- light: rays through the grid, as far as the first wall
    function ray(M, closed, x0, y0, a, max) {
      const dx = Math.cos(a), dy = Math.sin(a);
      let ix = Math.floor(x0), iy = Math.floor(y0);
      const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9));
      let tx = (dx > 0 ? ix + 1 - x0 : x0 - ix) * tdx, ty = (dy > 0 ? iy + 1 - y0 : y0 - iy) * tdy, t = 0;
      while (t < max) {
        if (tx < ty) { t = tx; tx += tdx; ix += sx; } else { t = ty; ty += tdy; iy += sy; }
        if (ix < 0 || iy < 0 || ix >= M.w || iy >= M.h) return Math.min(t, max);
        const k = iy * M.w + ix;
        if (M.block[k] || (closed && M.doorAt[k] >= 0 && closed[M.doorAt[k]])) return Math.min(t + 0.06, max);
      }
      return max;
    }
    function fan(M, closed, x, y, a, half, r, n) { const pts = []; for (let i = 0; i <= n; i++) { const b = a - half + (2 * half * i) / n; pts.push([b, ray(M, closed, x, y, b, r)]); } return pts; }
    function poly(g, x, y, pts, from, to) { g.beginPath(); g.moveTo(x, y); for (let i = from; i <= to; i++) { const p = pts[i]; g.lineTo(x + Math.cos(p[0]) * p[1], y + Math.sin(p[0]) * p[1]); } g.closePath(); }
    const rad = a => (a * Math.PI) / 32;

    // what is where at this moment of time (t: ticks, may be between two)
    function scene() {
      const M = S.M, W = S.W;
      let t, frac, thief = null, rec = null;
      if (S.kind === 'heist') { const R = S.R; t = R.t; frac = S.run && !S.over ? Math.min(1, S.acc / 0.1) : 1; thief = { x: lerp(S.prev ? S.prev.x : R.x, R.x, frac) / 4, y: lerp(S.prev ? S.prev.y : R.y, R.y, frac) / 4, loot: R.loot, m: R.m, f: R.forgive, out: R.out }; t = R.t - 1 + frac; if (t < 0) t = 0; }
      else if (S.kind === 'replay') { const p = S.play; t = p.t; const i = Math.min(p.end, Math.floor(t)), j = Math.min(p.end, i + 1), f = t - i; thief = { x: lerp(p.path[i * 2], p.path[j * 2], f) / 4, y: lerp(p.path[i * 2 + 1], p.path[j * 2 + 1], f) / 4, loot: p.R.lootT >= 0 && t >= p.R.lootT, m: 0, f: 1, out: t >= p.end ? p.R.out : null }; }
      else { const r = S.rec; t = r.t; frac = S.run ? Math.min(1, S.acc / 0.1) : 1; const n = r.X.length - 1, i = Math.max(0, n - 1); rec = { x: lerp(r.X[i], r.X[n], frac) / 4, y: lerp(r.Y[i], r.Y[n], frac) / 4, a: lerpA(r.A[i], r.A[n], frac) }; }
      const t0 = Math.floor(t), f = t - t0;
      const F0 = G.frameAt(W, t0), F1 = G.frameAt(W, t0 + 1);
      const guards = F0.gs.map((g, i) => ({ x: lerp(g.x, F1.gs[i].x, f) / 4, y: lerp(g.y, F1.gs[i].y, f) / 4, a: lerpA(g.a, F1.gs[i].a, f), hum: W.guards[i].hum, mine: W.guards[i].mine }));
      const dogs = F0.dogs.map((d, i) => ({ x: lerp(d.x, F1.dogs[i].x, f) / 4, y: lerp(d.y, F1.dogs[i].y, f) / 4, a: Math.atan2(F1.dogs[i].y - d.y, F1.dogs[i].x - d.x) }));
      const cams = F0.cams.map((c, i) => ({ x: c.x / 4, y: c.y / 4, a: lerpA(c.a, F1.cams[i].a, f) }));
      let closed = F0.closed, lamp = F0.lamp, alarm = F0.alarm >= 0 ? [F0.alarm % M.w, (F0.alarm / M.w) | 0] : null;
      if (rec) { closed = closed.map((c, i) => c | S.rec.closed[i]); lamp = lamp.map((l, i) => (i ? l : l ^ S.rec.lamp)); alarm = S.rec.mat || alarm; guards.push({ x: rec.x, y: rec.y, a: rec.a, mine: true }); }
      let rival = null;
      if (W.rival) { const RT = W.rival.tape, i = Math.min(RT.L - 1, t0), j = Math.min(RT.L - 1, t0 + 1); if (t0 <= W.rival.take + 30) rival = { x: lerp(RT.x[i], RT.x[j], f) / 4, y: lerp(RT.y[i], RT.y[j], f) / 4, a: rad(RT.a[i]), gone: t0 > W.rival.take ? (t0 - W.rival.take) / 30 : 0 }; }
      const taken = thief && thief.loot || (W.rival && t0 >= W.rival.take && !(thief && thief.loot));
      return { t, t0, M, W, F0, guards, dogs, cams, closed, lamp, alarm, thief, rival, taken, cut: F0.cut, lasers: F0.lasers };
    }
    const lerp = (a, b, f) => a + (b - a) * f;
    const lerpA = (a, b, f) => rad(a + G.turn(a, b) * f);

    function draw() {
      if (!S || !V || !bgCanvas) return;
      if (V.map !== S.M.id || V.job !== (S.job ? S.job.id : '')) fit();
      const g = C.g, k = C.k, sc = scene(), M = S.M, W = S.W;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, C.el.width, C.el.height);
      g.drawImage(bgCanvas, 0, 0);
      setT(g, k);
      const px = 1 / V.s;
      // things on the floor that change
      M.doors.forEach(([x, y], i) => doorLeaf(g, M, x, y, sc.closed[i]));
      W.lamps.forEach((l, i) => lampBase(g, l[0], l[1], sc.lamp[i]));
      if (sc.alarm) mat(g, sc.alarm[0], sc.alarm[1]);
      if (S.kind === 'heist' && S.R) prints(g, S.R, M);
      if ((P.routes && S.kind === 'heist') || S.kind === 'replay') routes(g, W, px);
      if (S.kind === 'replay') trace(g, S.play, px);
      W.lasers.forEach((L2, i) => emitters(g, M, L2));
      // the dark, with the light cut out of it
      const dg = dark.getContext('2d'), dk = V.dk;
      dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height);
      dg.fillStyle = sc.cut ? 'rgba(2,4,14,.86)' : 'rgba(3,7,22,.68)'; dg.fillRect(0, 0, dark.width, dark.height);
      dg.globalCompositeOperation = 'destination-out';
      setT(dg, dk);
      const lights = [];
      M.win.forEach(([x, y]) => moon(dg, M, x, y));
      W.lamps.forEach((l, i) => { if (sc.lamp[i] && !sc.cut) { const pts = fan(M, sc.closed, l[0] + 0.5, l[1] + 0.5, 0, Math.PI, 3.2, 72); lights.push({ kind: 'lamp', x: l[0] + 0.5, y: l[1] + 0.5, pts, r: 3.2 }); cut(dg, l[0] + 0.5, l[1] + 0.5, pts, 0, pts.length - 1, 3.2, 0.85); } });
      const D2 = G.DIFF[S.kind === 'guard' ? P.diff : (S.diff == null ? P.diff : S.diff)];
      const half = (S.kind === 'guard' || S.kind === 'record' || (S.cone && S.kind === 'replay')) ? (S.cone ? S.cone.half : D2.gHalf) : D2.half;
      const rng = ((S.kind === 'guard' || S.kind === 'record') ? D2.gRange : S.cone ? S.cone.range : D2.range) / 4;
      sc.guards.forEach(gd => {
        const h = (half * Math.PI) / 180, soft = 0.1, pts = fan(M, sc.closed, gd.x, gd.y, gd.a, h + soft, rng + 0.4, 44), n = pts.length - 1;
        const core = Math.round(n * soft / (2 * (h + soft))), inner = Math.round(n * (soft + h * 0.4) / (2 * (h + soft)));
        cut(dg, gd.x, gd.y, pts, 0, n, rng + 0.4, 0.34); cut(dg, gd.x, gd.y, pts, core, n - core, rng, 0.5); cut(dg, gd.x, gd.y, pts, inner, n - inner, rng * 0.9, 0.22);
        lights.push({ kind: 'torch', x: gd.x, y: gd.y, pts, core, r: rng, a: gd.a, h });
      });
      sc.cams.forEach(c => { if (sc.cut) return; const h = (16 * Math.PI) / 180, pts = fan(M, sc.closed, c.x, c.y, c.a, h, 6, 16); cut(dg, c.x, c.y, pts, 0, pts.length - 1, 6, 0.4); lights.push({ kind: 'cam', x: c.x, y: c.y, pts, r: 6 }); });
      if (sc.thief) { const gr = dg.createRadialGradient(sc.thief.x, sc.thief.y, 0, sc.thief.x, sc.thief.y, 1.8); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.beginPath(); dg.arc(sc.thief.x, sc.thief.y, 1.8, 0, 7); dg.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dark, 0, 0, C.el.width, C.el.height);
      // the warm glow and the dust in it
      setT(g, k);
      g.globalCompositeOperation = 'lighter';
      const hot = sc.thief && sc.thief.m > 0;
      lights.forEach(l => {
        if (l.kind === 'cam') { glow(g, l.x, l.y, l.pts, 0, l.pts.length - 1, l.r, 'rgba(150,190,255,', 0.16); g.strokeStyle = 'rgba(150,190,255,.45)'; g.lineWidth = px * 1.2; g.setLineDash([px * 4, px * 3]); [l.pts[0], l.pts[l.pts.length - 1]].forEach(q => { g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(l.x + Math.cos(q[0]) * q[1], l.y + Math.sin(q[0]) * q[1]); g.stroke(); }); g.setLineDash([]); return; }
        if (l.kind === 'lamp') { glow(g, l.x, l.y, l.pts, 0, l.pts.length - 1, l.r, 'rgba(255,190,110,', 0.2); return; }
        glow(g, l.x, l.y, l.pts, l.core, l.pts.length - 1 - l.core, l.r, hot ? 'rgba(255,120,70,' : 'rgba(255,196,120,', 0.2);
        if (P.motes && !K.still()) motes(g, l, px);
      });
      sc.lasers.forEach((on, i) => { if (on) beam(g, M, W.lasers[i], px); });
      M.win.forEach(([x, y]) => moonGlow(g, M, x, y));
      g.globalCompositeOperation = 'source-over';
      exhibit(g, W.ex[0], W.ex[1], sc.taken);
      entrance(g, M, W.en);
      if (S.keys && S.rec) S.keys.forEach((k, i) => station(g, k[0], k[1], S.rec.got[i]));

      // people
      sc.cams.forEach(c => camera(g, c, sc.cut));
      sc.dogs.forEach(d => dog(g, d));
      sc.guards.forEach(gd => guard(g, gd, px));
      if (sc.rival) silhouette(g, sc.rival.x, sc.rival.y, sc.rival.a, 1 - sc.rival.gone, true, false);
      if (sc.thief) { thiefDraw(g, sc, px); }
      fx(g, sc, px);
      // the stick, in screen space
      g.setTransform(k, 0, 0, k, 0, 0);
      if (inp.on && P.ctl === 'stick' && S.kind !== 'replay') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(inp.x0, inp.y0, 46, 0, 7); g.stroke(); const m = Math.min(46, Math.hypot(inp.sx, inp.sy)), a = Math.atan2(inp.sy, inp.sx); g.fillStyle = Math.hypot(inp.sx, inp.sy) > 74 ? 'rgba(255,170,120,.7)' : 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(inp.x0 + Math.cos(a) * m, inp.y0 + Math.sin(a) * m, 18, 0, 7); g.fill(); }
      if ((inp.on || inp.go) && P.ctl === 'follow' && S.kind !== 'replay' && !held.size) { const w = inp.on ? [inp.px, inp.py - lift()] : null; if (w) { g.strokeStyle = 'rgba(159,230,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(w[0], w[1], 9, 0, 7); g.stroke(); } }
    }
    function cut(g, x, y, pts, from, to, r, a) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(0.55, 'rgba(0,0,0,' + a * 0.85 + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; poly(g, x, y, pts, from, to); g.fill();
    }
    function glow(g, x, y, pts, from, to, r, c, a) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, c + a + ')'); gr.addColorStop(0.5, c + a * 0.6 + ')'); gr.addColorStop(1, c + '0)');
      g.fillStyle = gr; poly(g, x, y, pts, from, to); g.fill();
    }
    function moonGlow(g, M, x, y) {
      const d = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(q => { const X = x + q[0], Y = y + q[1]; return X >= 0 && Y >= 0 && X < M.w && Y < M.h && M.walk[Y * M.w + X]; });
      if (!d) return;
      const cx = x + 0.5 + d[0] * 0.5, cy = y + 0.5 + d[1] * 0.5, gr = g.createRadialGradient(cx, cy, 0, cx, cy, 2.2);
      gr.addColorStop(0, 'rgba(110,140,230,.22)'); gr.addColorStop(1, 'rgba(110,140,230,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 2.2, 0, 7); g.fill();
    }
    function moon(g, M, x, y) {
      const d = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(q => { const X = x + q[0], Y = y + q[1]; return X >= 0 && Y >= 0 && X < M.w && Y < M.h && M.walk[Y * M.w + X]; });
      if (!d) return;
      const cx = x + 0.5 + d[0] * 0.5, cy = y + 0.5 + d[1] * 0.5, len = 2.6, px2 = -d[1], py2 = d[0];
      const gr = g.createLinearGradient(cx, cy, cx + d[0] * len, cy + d[1] * len); gr.addColorStop(0, 'rgba(0,0,0,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx + px2 * 0.4, cy + py2 * 0.4); g.lineTo(cx - px2 * 0.4, cy - py2 * 0.4); g.lineTo(cx + d[0] * len - px2 * 0.9 + d[1] * 0.6, cy + d[1] * len - py2 * 0.9 + d[0] * 0.6); g.lineTo(cx + d[0] * len + px2 * 0.9 + d[1] * 0.6, cy + d[1] * len + py2 * 0.9 + d[0] * 0.6); g.fill();
    }
    // dust floating in the beam: fixed specks that drift, drawn only where the light reaches
    const MOTES = Array.from({ length: 26 }, (x, i) => ({ u: ((i * 37) % 26) / 26, v: (((i * 17) % 26) / 26) * 2 - 1, s: 0.3 + ((i * 7) % 10) / 14, p: i * 1.7 }));
    function motes(g, l, px) {
      const n = l.pts.length - 1;
      MOTES.forEach(m => {
        const u = (m.u + T * 0.04 * m.s) % 1, v = m.v + Math.sin(T * 0.6 + m.p) * 0.08, ang = l.a + v * l.h, d = 0.4 + u * (l.r - 0.4);
        const i = Math.round(((ang - (l.pts[0][0])) / (l.pts[n][0] - l.pts[0][0])) * n); if (i < 0 || i > n || l.pts[i][1] < d) return;
        const a = (1 - u) * 0.5 * (0.6 + 0.4 * Math.sin(T * 2 + m.p));
        g.fillStyle = 'rgba(255,230,190,' + a.toFixed(3) + ')'; g.fillRect(l.x + Math.cos(ang) * d, l.y + Math.sin(ang) * d, px * 1.6, px * 1.6);
      });
    }
    function doorLeaf(g, M, x, y, shut) {
      const hz = M.walk[y * M.w + x - 1] && M.walk[y * M.w + x + 1];   // a passage from left to right: the door stands across it
      g.save(); g.translate(x + 0.5, y + 0.5); if (!hz) g.rotate(Math.PI / 2);
      g.fillStyle = '#7b5a37'; g.strokeStyle = '#2b1d10'; g.lineWidth = 0.04;
      if (shut) { g.fillRect(-0.06, -0.5, 0.12, 1); g.strokeRect(-0.06, -0.5, 0.12, 1); g.fillStyle = '#d4b45c'; g.beginPath(); g.arc(0, 0.28, 0.05, 0, 7); g.fill(); }
      else { g.fillRect(-0.5, -0.48, 0.9, 0.1); g.strokeRect(-0.5, -0.48, 0.9, 0.1); }
      g.restore();
    }
    function lampBase(g, x, y, on) {
      g.save(); g.translate(x + 0.5, y + 0.5);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(0.06, 0.08, 0.3, 0, 7); g.fill();
      g.fillStyle = on ? '#f2d58a' : '#8b8065'; g.beginPath(); g.arc(0, 0, 0.28, 0, 7); g.fill();
      g.strokeStyle = '#3d3424'; g.lineWidth = 0.05; g.stroke();
      g.fillStyle = on ? '#fff4cf' : '#57503f'; g.beginPath(); g.arc(0, 0, 0.1, 0, 7); g.fill();
      g.restore();
    }
    // a watchman's clock on the wall: a brass box with a key; turned, it shows a green tick
    function station(g, x, y, done) {
      g.save(); g.translate(x + 0.5, y + 0.5);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(0.05, 0.07, 0.34, 0, 7); g.fill();
      g.fillStyle = done ? '#7fc97a' : '#d6a943'; g.beginPath(); g.arc(0, 0, 0.32, 0, 7); g.fill();
      g.strokeStyle = '#3b2a10'; g.lineWidth = 0.05; g.stroke();
      g.fillStyle = '#f7ecd0'; g.beginPath(); g.arc(0, 0, 0.21, 0, 7); g.fill();
      g.strokeStyle = '#3b2a10'; g.lineWidth = 0.06; g.lineCap = 'round'; g.beginPath();
      if (done) { g.moveTo(-0.1, 0); g.lineTo(-0.02, 0.09); g.lineTo(0.12, -0.09); } else { g.moveTo(0, 0); g.lineTo(0, -0.14); g.moveTo(0, 0); g.lineTo(0.1, 0.04); }
      g.stroke(); g.restore();
    }
    function mat(g, x, y) {
      g.save(); g.translate(x + 0.5, y + 0.5);
      g.fillStyle = '#3a1416'; g.fillRect(-0.42, -0.42, 0.84, 0.84);
      g.strokeStyle = '#d9a640'; g.lineWidth = 0.08; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-0.42 + i * 0.25, 0.42); g.lineTo(-0.02 + i * 0.25, -0.42); g.stroke(); }
      g.strokeStyle = '#d9a640'; g.lineWidth = 0.05; g.strokeRect(-0.42, -0.42, 0.84, 0.84);
      g.restore();
    }
    function exhibit(g, x, y, taken) {
      g.save(); g.translate(x + 0.5, y + 0.5);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-0.34, -0.3, 0.84, 0.84);
      g.fillStyle = '#8f8676'; g.fillRect(-0.44, -0.44, 0.88, 0.88);
      g.fillStyle = '#e2dccd'; g.fillRect(-0.38, -0.42, 0.76, 0.76);
      if (!taken) { const kind = S.job && S.job.h != null ? HOUSE_ITEMS[S.job.h] : HOUSE_ITEMS[S.M.house]; thing(g, 0, -0.04, kind, 1, 0.26); }
      else { g.fillStyle = '#f4ecd8'; g.save(); g.rotate(-0.25); g.fillRect(-0.16, -0.14, 0.3, 0.22); g.fillStyle = '#9a8a6a'; g.fillRect(-0.12, -0.08, 0.2, 0.02); g.fillRect(-0.12, -0.03, 0.16, 0.02); g.restore(); }
      // the glass case
      g.fillStyle = 'rgba(170,220,255,.16)'; g.fillRect(-0.36, -0.4, 0.72, 0.72);
      g.strokeStyle = 'rgba(220,240,255,.7)'; g.lineWidth = 0.035; g.strokeRect(-0.36, -0.4, 0.72, 0.72);
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(-0.28, -0.3); g.lineTo(-0.08, -0.36); g.stroke();
      if (!taken) { const tw = K.still() ? 1 : 0.6 + 0.4 * Math.sin(T * 3); g.fillStyle = 'rgba(255,240,190,' + (0.85 * tw).toFixed(2) + ')'; star4(g, 0.32, -0.42, 0.16 * (0.8 + 0.2 * tw)); }
      g.restore();
    }
    function star4(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.25, y - r * 0.25); g.lineTo(x + r, y); g.lineTo(x + r * 0.25, y + r * 0.25); g.lineTo(x, y + r); g.lineTo(x - r * 0.25, y + r * 0.25); g.lineTo(x - r, y); g.lineTo(x - r * 0.25, y - r * 0.25); g.closePath(); g.fill(); }
    function prints(g, R, M) {
      Object.keys(R.prints).forEach(k => { const age = R.t - R.prints[k]; if (age > G.PRINT) return; const x = (+k % M.w) + 0.5, y = ((+k / M.w) | 0) + 0.5, a = 0.65 * (1 - age / G.PRINT); g.fillStyle = 'rgba(70,52,34,' + a.toFixed(2) + ')'; g.beginPath(); g.ellipse(x - 0.12, y - 0.08, 0.07, 0.12, 0.3, 0, 7); g.ellipse(x + 0.12, y + 0.1, 0.07, 0.12, 0.3, 0, 7); g.fill(); });
    }
    function routes(g, W, px) {
      g.save(); g.setLineDash([px * 3, px * 4]); g.lineWidth = px * 1.5;
      W.guards.forEach(gd => { const T2 = gd.tape; g.strokeStyle = 'rgba(255,196,120,.42)'; g.beginPath(); for (let i = 0; i < T2.L; i += 2) { const x = T2.x[i] / 4, y = T2.y[i] / 4; if (!i) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); });
      g.restore();
    }
    function trace(g, p, px) {
      const upto = Math.floor(p.t);
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
      [[px * 7, 'rgba(90,210,255,.12)'], [px * 3.5, 'rgba(120,225,255,.35)'], [px * 1.4, 'rgba(210,250,255,.9)']].forEach(([w, c]) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let i = 0; i <= upto; i++) { const x = p.path[i * 2] / 4, y = p.path[i * 2 + 1] / 4; if (!i) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); });
      // the guard's way so far, warm
      S.W.guards.forEach(gd => { const T2 = gd.tape; [[px * 5, 'rgba(255,170,80,.1)'], [px * 1.6, 'rgba(255,200,130,.45)']].forEach(([w, c]) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let i = 0; i <= Math.min(upto, T2.L * 4); i += 2) { const j = i % T2.L, x = T2.x[j] / 4, y = T2.y[j] / 4; if (!i) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }); });
      // the closest moment: a ring where the thief stood
      const c = p.close, cx = p.path[c * 2] / 4, cy = p.path[c * 2 + 1] / 4;
      g.strokeStyle = 'rgba(255,120,90,.85)'; g.lineWidth = px * 2; g.setLineDash([px * 4, px * 3]); g.beginPath(); g.arc(cx, cy, 0.55, 0, 7); g.stroke();
      g.restore();
    }
    function emitters(g, M, L2) { const ends = laserEnds(M, L2); g.fillStyle = '#41495e'; ends.forEach(e => { g.fillRect(e[0] - 0.09, e[1] - 0.09, 0.18, 0.18); }); g.fillStyle = '#ff5a5a'; ends.forEach(e => { g.beginPath(); g.arc(e[0], e[1], 0.04, 0, 7); g.fill(); }); }
    function laserEnds(M, L2) {
      const l = L2.l, horiz = l[1] === l[3] && (l[0] !== l[2] || !(M.walk[l[1] * M.w + l[0] - 1] && M.walk[l[1] * M.w + l[0] + 1]));
      return horiz ? [[Math.min(l[0], l[2]) + 0.02, l[1] + 0.5], [Math.max(l[0], l[2]) + 0.98, l[1] + 0.5]] : [[l[0] + 0.5, Math.min(l[1], l[3]) + 0.02], [l[0] + 0.5, Math.max(l[1], l[3]) + 0.98]];
    }
    function beam(g, M, L2, px) {
      const e = laserEnds(M, L2);
      g.lineCap = 'round';
      [[px * 6, 'rgba(255,40,40,.18)'], [px * 2.2, 'rgba(255,80,80,.55)'], [px * 1, 'rgba(255,220,220,.95)']].forEach(([w, c]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(e[0][0], e[0][1]); g.lineTo(e[1][0], e[1][1]); g.stroke(); });
    }
    function camera(g, c, off) {
      g.save(); g.translate(c.x, c.y); g.rotate(c.a);
      g.fillStyle = '#3b4560'; K.rr(g, -0.16, -0.11, 0.3, 0.22, 0.05); g.fill(); g.strokeStyle = '#0c1020'; g.lineWidth = 0.03; g.stroke();
      g.fillStyle = '#0d1222'; g.beginPath(); g.arc(0.16, 0, 0.07, 0, 7); g.fill();
      g.fillStyle = off ? '#444' : (Math.floor(T * 2) % 2 ? '#ff4d4d' : '#7a2020'); g.beginPath(); g.arc(-0.08, -0.05, 0.03, 0, 7); g.fill();
      g.restore();
    }
    function guard(g, d, px) {
      g.save(); g.translate(d.x, d.y);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0.05, 0.07, 0.34, 0.3, 0, 0, 7); g.fill();
      g.rotate(d.a);
      g.fillStyle = d.mine ? '#2f4a7a' : '#263459'; g.strokeStyle = '#0b1124'; g.lineWidth = 0.04;
      g.beginPath(); g.ellipse(-0.02, 0, 0.2, 0.32, 0, 0, 7); g.fill(); g.stroke();
      // the arm and the flashlight
      g.fillStyle = '#263459'; g.beginPath(); g.ellipse(0.12, 0.2, 0.12, 0.07, 0, 0, 7); g.fill();
      g.fillStyle = '#cfc6a8'; g.fillRect(0.16, 0.15, 0.24, 0.09); g.fillStyle = '#fff6d8'; g.fillRect(0.38, 0.14, 0.05, 0.11);
      g.fillStyle = '#c49a78'; g.beginPath(); g.arc(0.02, 0, 0.14, 0, 7); g.fill();
      g.fillStyle = '#18213f'; g.beginPath(); g.arc(0, 0, 0.145, Math.PI * 0.5, Math.PI * 1.5); g.fill(); g.beginPath(); g.ellipse(0.12, 0, 0.06, 0.13, 0, 0, 7); g.fill();
      g.restore();
      if (d.hum && !K.still()) { g.fillStyle = 'rgba(255,230,180,.7)'; const k = (T * 0.7) % 1; g.save(); g.translate(d.x + 0.3 + k * 0.2, d.y - 0.4 - k * 0.5); g.globalAlpha = 1 - k; note8(g); g.restore(); }
    }
    function note8(g) { g.beginPath(); g.ellipse(0, 0.12, 0.08, 0.06, -0.4, 0, 7); g.fill(); g.fillRect(0.05, -0.16, 0.025, 0.28); g.fillRect(0.05, -0.16, 0.12, 0.04); }
    function dog(g, d) {
      g.save(); g.translate(d.x, d.y); g.rotate(d.a);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0.04, 0.06, 0.3, 0.15, 0, 0, 7); g.fill();
      g.fillStyle = '#9a6a3f'; g.strokeStyle = '#3b2412'; g.lineWidth = 0.035;
      g.beginPath(); g.ellipse(-0.04, 0, 0.26, 0.13, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(0.24, 0, 0.1, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#5a3a1f'; g.beginPath(); g.ellipse(0.22, -0.1, 0.05, 0.03, 0.5, 0, 7); g.ellipse(0.22, 0.1, 0.05, 0.03, -0.5, 0, 7); g.fill();
      g.strokeStyle = '#9a6a3f'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.3, 0); g.quadraticCurveTo(-0.42, 0.05 + Math.sin(T * 9) * 0.05, -0.46, -0.06); g.stroke();
      g.restore();
    }
    function silhouette(g, x, y, a, alpha, rival, bag, k) {
      g.save(); g.globalAlpha = Math.max(0, alpha); g.translate(x, y); g.rotate(a); if (k) g.scale(k, k);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(0.04, 0.06, 0.28, 0.26, 0, 0, 7); g.fill();
      g.strokeStyle = rival ? 'rgba(235,235,245,.85)' : 'rgba(140,232,255,.9)'; g.lineWidth = 0.045; g.fillStyle = '#05070d';
      g.beginPath(); g.ellipse(-0.03, 0, 0.17, 0.27, 0, 0, 7); g.fill(); g.stroke();
      if (bag) { g.fillStyle = '#20263a'; g.beginPath(); g.arc(-0.2, 0, 0.12, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#05070d'; g.beginPath(); g.arc(0.05, 0, 0.13, 0, 7); g.fill(); g.stroke();
      if (rival) { g.strokeStyle = '#f2f2f2'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(-0.1, -0.22); g.lineTo(-0.02, 0); g.lineTo(-0.1, 0.22); g.stroke(); }
      g.restore();
    }
    function thiefDraw(g, sc, px) {
      const th = sc.thief, R = S.R;
      let a = S.face || 0;
      if (S.kind === 'heist' && S.prev && (S.prev.x !== R.x || S.prev.y !== R.y)) a = S.face = Math.atan2(R.y - S.prev.y, R.x - S.prev.x);
      if (S.kind === 'replay') { const p = S.play, i = Math.max(1, Math.min(p.end, Math.floor(p.t))); const dx = p.path[i * 2] - p.path[i * 2 - 2], dy = p.path[i * 2 + 1] - p.path[i * 2 - 1]; if (dx || dy) S.face = Math.atan2(dy, dx); a = S.face || 0; }
      // how much the light has seen: a ring that fills
      if (th.m > 0 && S.kind === 'heist') { g.strokeStyle = 'rgba(255,140,90,.95)'; g.lineWidth = px * 3; g.beginPath(); g.arc(th.x, th.y, 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, th.m / (th.f + 1))); g.stroke(); }
      const gr = g.createRadialGradient(th.x, th.y, 0, th.x, th.y, 0.9); gr.addColorStop(0, 'rgba(120,230,255,.28)'); gr.addColorStop(1, 'rgba(120,230,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(th.x, th.y, 0.9, 0, 7); g.fill();
      silhouette(g, th.x, th.y, a, 1, false, th.loot, 1.3);
    }
    function fx(g, sc, px) {
      if (!S.fx || !S.fx.length) return;
      S.fx = S.fx.filter(e => { e.t += 1 / 60; return e.t < 0.9; });
      S.fx.forEach(e => { const th = sc.thief; if (!th) return; const k = e.t / 0.9; g.strokeStyle = 'rgba(255,90,70,' + (1 - k).toFixed(2) + ')'; g.lineWidth = px * 3; g.beginPath(); g.arc(th.x, th.y, 0.4 + k * 1.4, 0, 7); g.stroke(); });
    }

    // ---------------------------------------------------------------- sound, made here
    const sfx = (() => {
      let master = null, noise = null, ambNode = null, lastHum = 0, humI = 0, lastHeart = 0;
      const ctx = () => { if (!F.soundOn) return null; const a = K.audio(); if (!a) return null; if (!master || master.context !== a) { master = a.createGain(); master.gain.value = 0.7; master.connect(a.destination); noise = null; } return a; };
      const buf = a => { if (!noise) { noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
      function hiss(a, t, f, q, dur, gain, type) { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf(a); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
      function tone(a, t, f0, f1, dur, gain, type) { const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); }
      const HUM = [392, 440, 494, 523, 494, 440, 392, 330, 349, 392, 440, 392];
      return {
        wake() { ctx(); this.amb(); },
        step(floor, run) {
          const a = ctx(); if (!a) return; const t = a.currentTime + 0.005, l = run ? 1.8 : 1;
          if (floor === 1) { hiss(a, t, 3200, 6, 0.05, 0.05 * l); tone(a, t, 2600, 2400, 0.03, 0.012 * l); }
          else if (floor === 2) hiss(a, t, 380, 0.8, 0.07, 0.03 * l, 'lowpass');
          else if (floor === 3) hiss(a, t, 5200, 1, 0.09, 0.025 * l);
          else { hiss(a, t, 1300, 3, 0.05, 0.045 * l); tone(a, t, 170, 110, 0.05, 0.03 * l); }
        },
        door(shut) { const a = ctx(); if (!a) return; const t = a.currentTime + 0.01; tone(a, t, 260, 380, 0.25, 0.02, 'sawtooth'); if (shut) { hiss(a, t + 0.22, 300, 0.7, 0.18, 0.12, 'lowpass'); tone(a, t + 0.22, 90, 60, 0.16, 0.18); } },
        click() { const a = ctx(); if (!a) return; tone(a, a.currentTime + 0.005, 2200, 2000, 0.025, 0.05, 'square'); },
        caught(why) { const a = ctx(); if (!a) return; const t = a.currentTime + 0.01; if (why === 11) { for (let i = 0; i < 2; i++) { tone(a, t + i * 0.22, 560, 320, 0.09, 0.12, 'square'); hiss(a, t + i * 0.22, 900, 1, 0.08, 0.08); } } else if (why === 12 || why === 13 || why === 3) F.play('ring'); else { tone(a, t, 220, 110, 0.4, 0.12, 'triangle'); hiss(a, t, 600, 0.8, 0.3, 0.06); } F.play('lose', { after: 0.25 }); },
        // the heart, faster as the light comes close; the humming of a guard who hums, louder as he comes
        near(R) {
          const a = ctx(); if (!a) return; const now = a.currentTime, F2 = R.F;
          let close = 1e9; F2.gs.forEach(gd => { const d = Math.hypot(R.x - gd.x, R.y - gd.y) / 4; if (d < close) close = d; });
          if (close < 5.5) { const gap = 0.45 + close * 0.12; if (now - lastHeart > gap) { lastHeart = now; tone(a, now + 0.01, 70, 48, 0.12, 0.22); tone(a, now + 0.19, 62, 44, 0.1, 0.14); } }
          if (!P.amb) return;
          S.W.guards.forEach((gd, i) => { if (!gd.hum) return; const p = F2.gs[i], d = Math.hypot(R.x - p.x, R.y - p.y) / 4; if (d > 9 || now - lastHum < 0.42) return; lastHum = now; const f = HUM[humI++ % HUM.length] / 2; tone(a, now + 0.01, f, f, 0.4, 0.035 * (1 - d / 9) + 0.004, 'triangle'); });
        },
        // a low room tone while a night is on
        amb() {
          const a = ctx();
          if (!a || !P.amb || !F.open) { if (ambNode) { try { ambNode.g.gain.setTargetAtTime(0.0001, ambNode.g.context.currentTime, 0.2); const n = ambNode; F.later(() => { try { n.s.stop(); } catch (e) {} }, 600); } catch (e) {} ambNode = null; } return; }
          if (ambNode) return;
          const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf(a); s.loop = true; fl.type = 'lowpass'; fl.frequency.value = 220; g.gain.value = 0.0001; g.gain.setTargetAtTime(0.02, a.currentTime, 0.8); s.connect(fl); fl.connect(g); g.connect(master); s.start(); ambNode = { s, g };
        },
        stop() { if (ambNode) { try { ambNode.s.stop(); } catch (e) {} ambNode = null; } }
      };
    })();
    F.off(() => sfx.stop());
    function pauseAll() { held.clear(); inp.on = false; inp.id = null; inp.go = null; sfx.stop(); }

    function save() { if (S && S.kind === 'heist' && S.src === 'job') P.set('at', S.job.id); }
    F.peek = () => ({ S, P, D: D.state, V, G, go: startJob, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(); return V.rot ? [r.left + V.ox + (S.M.h - y) * V.s, r.top + V.oy + x * V.s] : [r.left + V.ox + x * V.s, r.top + V.oy + y * V.s]; }, notes: noteOn() });

    // ---------------------------------------------------------------- go: a link, or the job where it was left
    F.root.classList.toggle('nw-big', !!P.big);
    loadAll().then(() => {
      if (!F.open) return;
      ready = true;
      if (fromLink()) return;
      let at = P.at && G.jobById(P.at) ? P.at : '';
      if (!at) { const L2 = order(); const first = L2.find(j => !(D.state.jobs[j.id] && D.state.jobs[j.id].w)); at = first ? first.id : L2[L2.length - 1].id; }
      if (!unlocked(at)) at = 'g1';
      startJob(at);
    }).catch(e => { console.warn(e); F.q('.nw-stage').append(K.el('p', { class: 'ck-empty' }, 'Night Watch could not load its museums.')); });
  }

  Cade.registerWidget({
    name: 'Night Watch',
    description: 'Record a guard’s flashlight patrol and send it to a friend to steal against, then watch both replays; or rob six museums in a story of fifty-four jobs',
    icon: '🔦',
    tags: 'game,stealth,heist,museum,multiplayer,friends,link,story,guard,thief,flashlight,patrol,replay,campaign,daily,puzzle',
    open
  });
})();
