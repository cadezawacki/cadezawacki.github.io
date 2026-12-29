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
    { name: 'Relaxed', half: 22, range: 22, forgive: 3, gHalf: 32, gRange: 26 },
    { name: 'Normal', half: 26, range: 24, forgive: 1, gHalf: 28, gRange: 24 },
    { name: 'Hard', half: 30, range: 26, forgive: 0, gHalf: 24, gRange: 22 }];
  // the proofs: heists are solved against the widest light there is, guard jobs need the narrowest
  const PROOF = { half: 30, range: 26 }, ROBUST = { half: 34, range: 28 }, GPROOF = { half: 24, range: 22 };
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
  function unpackTape(M, s) {
    if (typeof s !== 'string' || s.length < 6 || s.length > 1400) return null;
    const v = [...s].map(dec); if (v.some(n => n < 0)) return null;
    let x = v[0] * 64 + v[1], y = v[2] * 64 + v[3], a = v[4];
    if (a >= NDIR || !freeAt(M, null, x, y) || !M.room[tileOf(M, x, y)]) return null;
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
    return checkTape(M, T) ? null : T;
  }
  // What is wrong with a tape (null: nothing). A guard walks where a guard can, ends where it began.
  function checkTape(M, T) {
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
    if (!M.room[tileOf(M, T.x[0], T.y[0])]) return 'room';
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
  function newRun(W, diff) {
    const D = DIFF[diff == null ? 1 : diff], x = center(W.en[0]), y = center(W.en[1]);
    const R = { t: 0, x, y, loot: 0, lootT: -1, m: 0, mMax: 0, ran: 0, printed: 0, prints: {}, out: null, path: [x, y], inp: [], C: cone(D), forgive: D.forgive, F: frameAt(W, 0), near: 1e9, nearT: 0 };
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
  function replay(W, diff, inp) { const R = newRun(W, diff); for (let i = 0; i < inp.length && !R.out; i++) { const v = inp[i]; stepRun(W, R, (v % 5) - 2, ((v / 5) | 0) - 2); } return R; }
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
  const jobById = id => DATA && DATA.jobs.find(j => j.id === id);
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
  function clean(raw) {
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
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    Object.keys(B.jobs).forEach(id => { const x = o.jobs[id], y = B.jobs[id]; o.jobs[id] = x ? { m: x.m | y.m, t: x.t && y.t ? Math.min(x.t, y.t) : x.t || y.t, n: Math.max(x.n, y.n), w: x.w | y.w } : y; });
    Object.assign(o.read, B.read);
    o.end = o.end || B.end;
    Object.keys(B.daily).forEach(d => { o.daily[d] = Math.min(o.daily[d] || 1e9, B.daily[d]); });
    const pv = {}; o.pv.concat(B.pv).forEach(p => { const x = pv[p.id]; if (!x) { pv[p.id] = { id: p.id, code: p.code, mine: p.mine, made: p.made, res: p.res.slice() }; return; } x.mine |= p.mine; x.made = Math.max(x.made, p.made); p.res.forEach(r => { if (!x.res.some(q => q.who === r.who && q.at === r.at)) x.res.push(r); }); });
    o.pv = Object.values(pv).sort((x, y) => y.made - x.made || (x.id < y.id ? -1 : 1)).slice(0, 12);
    o.pv.forEach(p => { p.res.sort((x, y) => y.at - x.at || (x.who < y.who ? -1 : 1)); p.res = p.res.slice(0, 8); });
    const tr = {}; o.tries.concat(B.tries).forEach(r => { tr[r.id + '|' + r.at] = r; });
    o.tries = Object.values(tr).sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1)).slice(0, 40);
    return o;
  }

  const Game = { Q, NDIR, DX, DY, DIFF, PROOF, ROBUST, GPROOF, MAXTAPE, MAXLOOP, PRINT, TICK, WHY, LIGHT, parseMap, tileOf, center, freeAt, slide, route, compile, makeTape, packTape, unpackTape, checkTape,
    world, frameAt, los, inCone, cone, seen, printSeen, newRun, stepRun, replay, packRun, unpackRun, solver, solve, bare, useData, mapOf, jobWorld, jobById, medals, medalCount,
    packPatrol, unpackPatrol, packResult, unpackResult, patrolWorld, patrolId, b64text, textb64, tidy, clean, merge, turn, wrap, dirOf, get data() { return DATA; } };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__nightwatchGame = Game;
  /*PAGE*/
})();
