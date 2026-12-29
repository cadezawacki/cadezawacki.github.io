/* Night Watch: a museum at night seen from above. Sneak past the flashlights, grab the exhibit, and when the alarm goes,
 * run for the rope. Be the guard: walk a round, send it to a friend as a link, and both of you get the replay.
 * Positions are in quarter tiles, time in ticks of 0.1 s. Sight is a cone with a true line of sight, tested with
 * integers only, so that two devices agree about a link. The solver searches space and time for the gap in a patrol.
 * Rules, tapes, links and solver need no page: node txt/widgets/nightwatch/nightwatch.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const ID = 'nightwatch';
  const Q = 4, NDIR = 64, PRINT = 40, MAXLOOP = 460, TICK = 100;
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

  // How hard. half/range: the flashlight; forgive: ticks in the light (old links); cap: how full the eye gets before you are caught.
  const DIFF = [
    { name: 'Relaxed', half: 22, range: 22, forgive: 3, cap: 14 },
    { name: 'Normal', half: 26, range: 24, forgive: 1, cap: 8 },
    { name: 'Hard', half: 30, range: 26, forgive: 0, cap: 4 }];
  // the proof: jobs are solved against the widest light there is, never seen at all: what it finds works for everybody
  const PROOF = { half: 30, range: 26 };
  const cone = c => ({ half: c.half, range: c.range, r2: c.range * c.range, c2: cos2(c.half) });
  const CAM = { r2: 24 * 24, c2: cos2(16) }, LAMP_R2 = 12 * 12, LAMP_SEE2 = 40 * 40, DOG_R2 = 7 * 7, BUMP2 = 4, GEM2 = 9, EX2 = 25;

  // =========================================================================
  // Maps: rows of text
  // =========================================================================
  //  # wall  A wall with a painting  = wall with a window  . parquet  , marble  ~ carpet  : stone  ; creaky boards
  //  P plinth  X the exhibit (a plinth)  b bench (stops feet, not eyes)  D door  g guard room  G the guard's start
  //  E the way in  Z the rope out (new rooms)  o a gem (new rooms)  L lamp (lit)  l lamp (dark)
  const FLOOR = { '.': 0, ',': 1, '~': 2, ':': 3, g: 4, G: 4, E: 0, D: 0, L: 0, l: 0, ';': 5, Z: 0, o: 0 };
  const NOISE = [12, 18, 6, 10, 12, 18];              // how far running is heard, by floor (quarter tiles)
  const CREAK = 10, SLEEP = 3;                          // creaky boards are heard walking; a sleeper hears 3/2 as far
  function parseMap(m) {
    const rows = m.rows, h = rows.length, w = rows[0].length, n = w * h;
    const M = { id: m.id, name: m.name, house: m.house, w, h, n, rows, walk: new Uint8Array(n), block: new Uint8Array(n), floor: new Uint8Array(n), room: new Uint8Array(n),
      doors: [], doorAt: new Int16Array(n).fill(-1), lamps: [], art: [], win: [], plinths: [], benches: [], dust: [], gems: [], guard: null, en: null, ex: null, out: null };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x], k = y * w + x;
      if (c === '#' || c === 'A' || c === '=') { M.block[k] = 1; if (c === 'A') M.art.push([x, y]); if (c === '=') M.win.push([x, y]); continue; }
      if (c === 'P' || c === 'X') { M.block[k] = 1; M.plinths.push([x, y]); if (c === 'X') M.ex = [x, y]; continue; }
      if (c === 'b') { M.benches.push([x, y]); continue; }
      M.walk[k] = 1; M.floor[k] = FLOOR[c] == null ? 0 : FLOOR[c];
      if (c === 'g' || c === 'G') M.room[k] = 1;
      if (c === 'G') M.guard = [x, y];
      if (c === 'E') M.en = [x, y];
      if (c === 'Z') M.out = [x, y];
      if (c === 'o') M.gems.push([x, y]);
      if (c === 'D') { M.doorAt[k] = M.doors.length; M.doors.push([x, y]); }
      if (c === 'L' || c === 'l') M.lamps.push([x, y, c === 'L' ? 1 : 0]);
      if (c === ':') M.dust.push(k);
    }
    M.v2 = !!M.out;
    return M;
  }
  const tileOf = (M, x, y) => (y >> 2) * M.w + (x >> 2);
  const center = v => v * Q + 2;

  // =========================================================================
  // Tapes. A tape is the guard's patrol: a place and a direction for every tick, and what was switched when.
  // =========================================================================
  // events: [tick, 'd', door] | [tick, 'l'] | [tick, 'a', x, y] (the alarm mat of old links)
  function makeTape(x, y, a, ev) {
    const T = { x: Int16Array.from(x), y: Int16Array.from(y), a: Uint8Array.from(a), L: x.length, ev: ev || [], doorT: {}, lampT: [], alarm: null };
    T.ev.forEach(e => { if (e[1] === 'd') (T.doorT[e[2]] = T.doorT[e[2]] || []).push(e[0]); else if (e[1] === 'l') T.lampT.push(e[0]); else if (e[1] === 'a' && !T.alarm) T.alarm = { t: e[0], x: e[2], y: e[3] }; });
    return T;
  }
  // a body: a box of 3 × 3 quarters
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
  //   ['w', ticks, dir, spread?] wait, looking (scanning to both sides by spread) · ['d', door] · ['l'] lamp
  // At the end the guard walks back to the start, so that the tape loops. o.turn: how fast the light turns.
  function compile(M, sc) {
    const X = [], Y = [], A = [], ev = [], closed = new Uint8Array(M.doors.length);
    const start = sc.at || M.guard, rate = sc.turn || 2;
    let x = center(start[0]), y = center(start[1]), a = sc.a == null ? 0 : sc.a, t = 0;
    const put = () => { X.push(x); Y.push(y); A.push(a); t++; };
    const aim = (want, max) => { const d = turn(a, want); a = wrap(a + K.clamp(d, -(max || rate), max || rate)); };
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
  // def: { map, ex, en, out, gems, guards: [{ tape, dog }], cams: [[x, y, a0, a1, period, phase]], lasers: [[x0, y0, x1, y1, on, off, phase]],
  //        cut: [from, to, period], rival: { tape, take }, sleepers: [[x, y, a]], lever: [x, y], limit, esc, v2 }
  // v2 (the jobs of now): an eye that fills, gems, the alarm when the exhibit goes (the guards turn round), the rope out, creaky boards.
  // Without v2 (links made before): the rules those links were played by, exactly.
  function world(def) {
    const M = def.map, ex = def.ex || M.ex, en = def.en || M.en, v2 = !!(def.v2 == null ? M.v2 : def.v2), out = v2 ? def.out || M.out || en : en;
    const W = { M, v2, ex, en, out, exX: center(ex[0]), exY: center(ex[1]), enK: en[1] * M.w + en[0], outK: out[1] * M.w + out[0], guards: def.guards || [], cams: def.cams || [], lasers: (def.lasers || []).map(l => {
      const tiles = []; for (let y = Math.min(l[1], l[3]); y <= Math.max(l[1], l[3]); y++) for (let x = Math.min(l[0], l[2]); x <= Math.max(l[0], l[2]); x++) tiles.push(y * M.w + x);
      return { l, tiles, on: l[4], off: l[5], ph: l[6] || 0 };
    }), cut: def.cut || null, rival: def.rival || null, limit: def.limit || 1200, esc: def.esc || 300, lamps: M.lamps,
      gems: v2 ? (def.gems || M.gems || []) : [], sleepers: v2 ? def.sleepers || [] : [], lever: v2 && def.lever ? def.lever : null };
    W.laserAt = new Int16Array(M.n).fill(-1); W.lasers.forEach((L, i) => L.tiles.forEach(k => { W.laserAt[k] = i; }));
    W.leverK = W.lever ? W.lever[1] * M.w + W.lever[0] : -1;
    // the rival takes the gems on its way
    W.gemGone = W.gems.map(g => {
      if (!W.rival) return 1e9;
      const T = W.rival.tape, gx = center(g[0]), gy = center(g[1]);
      for (let i = 0; i < T.L; i++) { const dx = T.x[i] - gx, dy = T.y[i] - gy; if (dx * dx + dy * dy <= GEM2) return i; }
      return 1e9;
    });
    return W;
  }
  const at = (T, t) => t % T.L;
  const toggled = (list, lt) => { let n = 0; for (let i = 0; i < list.length; i++) if (list[i] <= lt) n++; return n & 1; };
  // Where each guard is at tick t. After the alarm (v2) the guards turn round and walk their rounds backwards, half as fast again.
  function frameAt(W, t, lootT, dark) {
    const M = W.M, F = { t, gs: [], dogs: [], closed: new Uint8Array(M.doors.length), lamp: W.lamps.map(l => l[2]), cams: [], lasers: [], cut: false, alarm: -1, siren: false, dark: !!dark };
    const back = W.v2 && lootT >= 0 && t > lootT;
    if (W.cut) { const p = t % W.cut[2]; F.cut = p >= W.cut[0] && p < W.cut[1]; }
    W.guards.forEach(g => {
      const T = g.tape;
      let lt = at(T, t), a;
      if (back) { lt = (((lootT - Math.floor(3 * (t - lootT) / 2)) % T.L) + T.L) % T.L; a = wrap(T.a[lt] + 32); } else a = T.a[lt];
      F.gs.push({ x: T.x[lt], y: T.y[lt], a });
      if (g.dog) { const d = back ? at(T, lt + g.dog) : at(T, t + T.L * 4 - g.dog); F.dogs.push({ x: T.x[d], y: T.y[d] }); }
      Object.keys(T.doorT).forEach(d => { if (toggled(T.doorT[d], lt)) F.closed[d] = 1; });
      if (T.lampT.length && F.lamp.length && toggled(T.lampT, lt)) F.lamp[0] ^= 1;
      if (T.alarm && (t >= T.alarm.t)) F.alarm = T.alarm.y * M.w + T.alarm.x;
    });
    F.siren = back;
    if (F.cut || F.dark) F.lamp = F.lamp.map(() => 0);
    if (!F.dark) W.cams.forEach(c => { const per = c[4], ph = (t + (c[5] || 0)) % (per * 2), k = ph < per ? ph / per : 2 - ph / per; F.cams.push({ x: c[0], y: c[1], a: wrap(Math.round(c[2] + turn(c[2], c[3]) * k)) }); });
    W.lasers.forEach(L => { F.lasers.push(!F.cut && !F.dark && ((t + L.ph) % (L.on + L.off)) < L.on ? 1 : 0); });
    if (W.rival) { const T = W.rival.tape, i = Math.min(t, T.L - 1); F.rival = { x: T.x[i], y: T.y[i], a: T.a[i], gone: t >= T.L - 1 }; }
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
  // What sees the point (x, y) at this frame: 0 nothing · 1 a flashlight · 5 a flashlight close up · 2 the lamp · 3 a camera (these fill the eye)
  // · 10 the guard bumps into you · 11 the dog · 12 a laser · 13 the alarm mat · 14 a closing door
  const LIGHT = 10;
  function seen(W, F, C, x, y) {
    const M = W.M, k = tileOf(M, x, y);
    if (F.alarm === k) return 13;
    const d = M.doorAt[k]; if (d >= 0 && F.closed[d]) return 14;
    const li = W.laserAt[k]; if (li >= 0 && F.lasers[li]) return 12;
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i], vx = x - g.x, vy = y - g.y; if (vx * vx + vy * vy <= BUMP2) return 10; }
    for (let i = 0; i < W.sleepers.length; i++) { const s = W.sleepers[i], vx = x - center(s[0]), vy = y - center(s[1]); if (vx * vx + vy * vy <= 16) return 10; }
    for (let i = 0; i < F.dogs.length; i++) { const g = F.dogs[i], vx = x - g.x, vy = y - g.y; if (vx * vx + vy * vy <= DOG_R2 && los(M, F, g.x, g.y, x, y)) return 11; }
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if (inCone(C, g.x, g.y, g.a, x, y) && los(M, F, g.x, g.y, x, y)) return W.v2 && ((x - g.x) * (x - g.x) + (y - g.y) * (y - g.y)) * 4 <= C.r2 ? 5 : 1; }
    for (let i = 0; i < F.cams.length; i++) { const c = F.cams[i]; if (inCone(CAM, c.x, c.y, c.a, x, y) && los(M, F, c.x, c.y, x, y)) return 3; }
    for (let i = 0; i < W.lamps.length; i++) {
      if (!F.lamp[i]) continue;
      const lx = center(W.lamps[i][0]), ly = center(W.lamps[i][1]), vx = x - lx, vy = y - ly;
      if (vx * vx + vy * vy > LAMP_R2 || !los(M, F, lx, ly, x, y)) continue;
      for (let j = 0; j < F.gs.length; j++) { const g = F.gs[j], ux = x - g.x, uy = y - g.y; if (ux * ux + uy * uy <= LAMP_SEE2 && los(M, F, g.x, g.y, x, y)) return 2; }
    }
    return 0;
  }
  // heard? (v2) walking on creaky boards, or running anywhere, near a guard (15); a sleeper hears farther (17)
  function heard(W, F, x, y, ran) {
    const M = W.M, f = M.floor[tileOf(M, x, y)], r = ran ? NOISE[f] : f === 5 ? CREAK : 0;
    if (!r) return 0;
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if ((x - g.x) * (x - g.x) + (y - g.y) * (y - g.y) <= r * r) return 15; }
    const s2 = (r * SLEEP / 2) * (r * SLEEP / 2);
    for (let i = 0; i < W.sleepers.length; i++) { const s = W.sleepers[i], vx = x - center(s[0]), vy = y - center(s[1]); if (vx * vx + vy * vy <= s2) return 17; }
    return 0;
  }
  // footprints in the dust (old links) are seen by the flashlights only
  function printSeen(W, F, C, k) {
    const M = W.M, x = center(k % M.w), y = center((k / M.w) | 0);
    for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if (inCone(C, g.x, g.y, g.a, x, y) && los(M, F, g.x, g.y, x, y)) return true; }
    return false;
  }

  // =========================================================================
  // A run of the thief: one tick at a time, from an input (dx, dy: −2 … 2, 2 = running)
  // =========================================================================
  const WHY = { 1: 'Seen', 2: 'Seen in the lamplight', 3: 'The camera saw you', 5: 'Seen', 10: 'Bumped into a guard', 11: 'The dog smelled you', 12: 'Into a laser', 13: 'Stepped on the alarm mat', 14: 'Caught in a closing door', 15: 'Heard you', 16: 'Footprints in the dust', 17: 'Woke the guard', 20: 'The rival got it first', 21: 'Too slow' };
  function newRun(W, diff, o) {
    const D = DIFF[diff == null ? 1 : diff], x = center(W.en[0]), y = center(W.en[1]);
    o = o || {};
    const R = { t: 0, x, y, loot: 0, lootT: -1, dark: 0, m: 0, mMax: 0, cap: o.cap || D.cap, ran: 0, printed: 0, prints: {}, got: [], load: 0, out: null, path: [x, y], inp: [], C: cone(o.cone || D), forgive: o.forgive == null ? D.forgive : o.forgive, F: frameAt(W, 0, -1, 0), near: 1e9, nearT: 0, why: 0 };
    judge(W, R, 0);
    return R;
  }
  function stepRun(W, R, dx, dy) {
    if (R.out) return R;
    dx = K.clamp(dx | 0, -2, 2); dy = K.clamp(dy | 0, -2, 2);
    let n = Math.max(Math.abs(dx), Math.abs(dy));
    const F = frameAt(W, R.t + 1, R.lootT, R.dark), ran = n === 2;
    // a heavy sack: running is slower (v2)
    if (W.v2 && ran && (R.load >= 6 || (R.load >= 3 && (R.t & 1)))) n = 1;
    let x = R.x, y = R.y;
    for (let s = 1; s <= n; s++) { const p = slide(W.M, F.closed, x, y, Math.abs(dx) >= s || n === 1 ? sgn(dx) : 0, Math.abs(dy) >= s || n === 1 ? sgn(dy) : 0); x = p[0]; y = p[1]; }
    R.t++; R.x = x; R.y = y; R.F = F; R.inp.push((dy + 2) * 5 + dx + 2); R.path.push(x, y);
    if (ran) R.ran = 1;
    judge(W, R, ran ? 1 : 0);
    return R;
  }
  function judge(W, R, ran) {
    const M = W.M, F = R.F, t = R.t, k = tileOf(M, R.x, R.y);
    const s = seen(W, F, R.C, R.x, R.y);
    F.gs.forEach(g => { const d = (R.x - g.x) * (R.x - g.x) + (R.y - g.y) * (R.y - g.y); if (d < R.near) { R.near = d; R.nearT = t; } });
    if (s >= LIGHT) return end(R, s);
    if (W.v2) {
      // the eye: fills in the light (fast close up), empties slowly in the dark
      if (s) { R.m += s === 5 ? 3 : 1; R.why = s; R.mMax = Math.max(R.mMax, R.m); if (R.m >= R.cap) return end(R, s); } else if (R.m) R.m--;
      const h = heard(W, F, R.x, R.y, ran); if (h) return end(R, h);
      for (let i = 0; i < W.gems.length; i++) {
        if (R.got.indexOf(i) >= 0 || t >= W.gemGone[i]) continue;
        const gx = center(W.gems[i][0]) - R.x, gy = center(W.gems[i][1]) - R.y;
        if (gx * gx + gy * gy <= GEM2) { R.got.push(i); R.load++; }
      }
      if (!R.dark && k === W.leverK) R.dark = 1;
    } else {
      if (s) { R.m++; R.mMax = Math.max(R.mMax, R.m); if (R.m > R.forgive) return end(R, s); } else if (R.m) R.m--;
      if (ran) { const r = NOISE[M.floor[k]]; for (let i = 0; i < F.gs.length; i++) { const g = F.gs[i]; if ((R.x - g.x) * (R.x - g.x) + (R.y - g.y) * (R.y - g.y) <= r * r) return end(R, 15); } }
      if (M.floor[k] === 3) { R.prints[k] = t; R.printed = 1; }
      for (const p in R.prints) { if (t - R.prints[p] > PRINT) { delete R.prints[p]; continue; } if (printSeen(W, F, R.C, +p)) return end(R, 16); }
    }
    if (!R.loot && (R.x - W.exX) * (R.x - W.exX) + (R.y - W.exY) * (R.y - W.exY) <= EX2) { R.loot = 1; R.lootT = t; R.load += 2; }
    if (W.rival && t >= W.rival.take && !R.loot) return end(R, 20);
    if (R.loot && k === (W.v2 ? W.outK : W.enK)) { R.out = { won: true, t }; return R; }
    if (W.v2 && R.loot ? t >= R.lootT + W.esc : t >= W.limit) return end(R, 21);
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
  // stars of a job: out · never seen · every gem
  function stars(W, R) {
    if (!R.out || !R.out.won) return 0;
    return 1 + (R.mMax === 0 ? 1 : 0) + (R.got.length === W.gems.length ? 1 : 0);
  }

  // =========================================================================
  // The solver (v2): is there a way in, past every light, to the exhibit and out by the rope, never seen at all?
  // A search over tiles and ticks, stepping tile to tile in 4 ticks or waiting a tick. First to the exhibit (and the gems
  // asked for, in order); every moment the exhibit can be taken starts a second search, with the guards turned round, to the rope.
  // Light from the widest cone: what it finds works for everybody. A generator: the page runs it in slices, node at once.
  // o: { pre: [gem, …] to take before the exhibit, post: [gem, …] after it, seeds: how many moments of taking to try }
  // =========================================================================
  const DXS = [1, 0, -1, 0, 1, -1, -1, 1], DYS = [0, 1, 0, -1, 1, 1, -1, -1];
  function* solver(W, c, o) {
    o = o || {};
    const M = W.M, n = M.n, C = cone(c || PROOF), PW = M.w * Q, PH = M.h * Q, NP = PW * PH;
    const pre = o.pre || [], post = o.post || [], S1 = pre.length + 1, S2 = post.length + 1, maxSeeds = o.seeds || 10;
    const frames = new Map(), masks = new Map();
    const key = (t, l, d) => t * 4096 + (l + 1) * 2 + d;
    const fr = (t, l, d) => { const k = key(t, l, d); let F = frames.get(k); if (!F) { F = frameAt(W, t, l, d); frames.set(k, F); if (frames.size > 96) frames.delete(frames.keys().next().value); } return F; };
    const safe = (t, l, d, x, y) => {
      const k = key(t, l, d); let m = masks.get(k);
      if (!m) { m = new Uint8Array(NP); masks.set(k, m); if (masks.size > 96) masks.delete(masks.keys().next().value); }
      const i = y * PW + x; if (m[i]) return m[i] === 1;
      const F = fr(t, l, d), ok = freeAt(M, F.closed, x, y) && !seen(W, F, C, x, y) && !heard(W, F, x, y, false);
      m[i] = ok ? 1 : 2; return ok;
    };
    const near = (g, x, y, r2) => { const dx = center(g[0]) - x, dy = center(g[1]) - y; return dx * dx + dy * dy <= r2; };
    const reachEx = (x, y) => (x - W.exX) * (x - W.exX) + (y - W.exY) * (y - W.exY) <= EX2;
    const take = W.rival ? W.rival.take : 1e9, lim = Math.min(W.limit, o.limit || 1e9);
    const nb = (k, d) => {
      const tx = (k % M.w) + DXS[d], ty = ((k / M.w) | 0) + DYS[d];
      if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h || !M.walk[ty * M.w + tx]) return -1;
      if (d >= 4 && (!M.walk[((k / M.w) | 0) * M.w + tx] || !M.walk[ty * M.w + (k % M.w)])) return -1;
      return ty * M.w + tx;
    };
    // ---- the way to the exhibit
    const s0 = W.en[1] * M.w + W.en[0], x0 = center(W.en[0]), y0 = center(W.en[1]);
    if (!safe(0, -1, 0, x0, y0)) return { ok: false };
    const N1 = n * S1 * 2, came = [];
    const st1 = (k, s, d) => (k * S1 + s) * 2 + d;
    const get = (arr, t, N) => arr[t] || (arr[t] = new Int32Array(N));
    get(came, 0, N1)[st1(s0, 0, 0)] = 1;          // (previous state + 1) * 9 + (direction + 1); 1 = the start
    const seeds = new Map();                      // moment of taking → [{ t, i, d, k, dark, st2 }]: the steps in which it was taken
    let done = null;
    for (let t = 0; t < lim && seeds.size < maxSeeds && !done; t++) {
      const now = came[t]; if (!now) continue;
      if (t % 8 === 0) yield t;
      for (let i = 0; i < N1 && !done; i++) {
        if (!now[i]) continue;
        const dk = i & 1, s = (i >> 1) % S1, k = ((i >> 1) / S1) | 0, cx = center(k % M.w), cy = center((k / M.w) | 0);
        if (t + 1 < take && t + 1 < lim && safe(t + 1, -1, dk, cx, cy)) { const nx = get(came, t + 1, N1); if (!nx[i]) nx[i] = (i + 1) * 9; }
        for (let d = 0; d < 8; d++) {
          const j = nb(k, d); if (j < 0) continue;
          let st = s, dd = dk, loot = -1, ok = true, st2 = 0;
          for (let q = 1; q <= 4; q++) {
            const x = cx + DXS[d] * q, y = cy + DYS[d] * q, u = t + q;
            if (u >= lim && loot < 0) { ok = false; break; }
            if (!safe(u, loot, dd, x, y)) { ok = false; break; }
            if (loot < 0) {
              while (st < pre.length && u < W.gemGone[pre[st]] && near(W.gems[pre[st]], x, y, GEM2)) st++;
              if (reachEx(x, y)) { if (st < pre.length || u > take) { ok = false; break; } loot = u; }
              else if (u >= take) { ok = false; break; }
            } else {
              while (st2 < post.length && u < W.gemGone[post[st2]] && near(W.gems[post[st2]], x, y, GEM2)) st2++;
              if (st2 === post.length && tileOf(M, x, y) === W.outK) { done = { t, i, d, q }; break; }
            }
            if (tileOf(M, x, y) === W.leverK) dd = 1;
          }
          if (done) break;
          if (!ok) continue;
          if (loot >= 0) { if (!seeds.has(loot)) seeds.set(loot, []); seeds.get(loot).push({ t, i, d, k: j, dark: dd, st2 }); }
          else { const ns = st1(j, st, dd), nx = get(came, t + 4, N1); if (!nx[ns]) nx[ns] = (i + 1) * 9 + d + 1; }
        }
      }
    }
    const dirInp = d => (DYS[d] + 2) * 5 + DXS[d] + 2;
    const back1 = (t, i, inp) => {           // the inputs from the start to state i at tick t, reversed
      while (true) {
        const v = came[t][i]; if (v === 1) return;
        const prev = ((v / 9) | 0) - 1, d = (v % 9) - 1;
        if (d < 0) { inp.push(12); t -= 1; } else { for (let q = 0; q < 4; q++) inp.push(dirInp(d)); t -= 4; }
        i = prev;
      }
    };
    if (done) { const rev = []; for (let q = 0; q < done.q; q++) rev.push(dirInp(done.d)); back1(done.t, done.i, rev); return { ok: true, t: done.t + done.q, inp: rev.reverse() }; }
    // ---- from each moment of taking, with the alarm on, to the rope: all the steps that took it at that moment at once
    for (const [l, list] of [...seeds.entries()].sort((a, b) => a[0] - b[0])) {
      const end = Math.min(l + W.esc, 4000), N2 = n * S2 * 2, came2 = [], src = new Map(), st2 = (k, s, d) => (k * S2 + s) * 2 + d;
      let t0 = 1e9;
      list.forEach(sd => { const tt = sd.t + 4, ns = st2(sd.k, sd.st2, sd.dark), a = get(came2, tt, N2); if (!a[ns]) { a[ns] = 1; src.set(tt * N2 + ns, sd); } t0 = Math.min(t0, tt); });
      let found = null;
      for (let t = t0; t < end && !found; t++) {
        const now = came2[t]; if (!now) continue;
        if (t % 8 === 0) yield t;
        for (let i = 0; i < N2 && !found; i++) {
          if (!now[i]) continue;
          const dk = i & 1, s = (i >> 1) % S2, k = ((i >> 1) / S2) | 0, cx = center(k % M.w), cy = center((k / M.w) | 0);
          if (safe(t + 1, l, dk, cx, cy)) { const nx = get(came2, t + 1, N2); if (!nx[i]) nx[i] = (i + 1) * 9; }
          for (let d = 0; d < 8 && !found; d++) {
            const j = nb(k, d); if (j < 0) continue;
            let st = s, dd = dk, ok = true, out = 0;
            for (let q = 1; q <= 4; q++) {
              const x = cx + DXS[d] * q, y = cy + DYS[d] * q, u = t + q;
              if (u > end || !safe(u, l, dd, x, y)) { ok = false; break; }
              while (st < post.length && u < W.gemGone[post[st]] && near(W.gems[post[st]], x, y, GEM2)) st++;
              if (st === post.length && tileOf(M, x, y) === W.outK) { out = q; break; }
              if (tileOf(M, x, y) === W.leverK) dd = 1;
            }
            if (!ok) continue;
            if (out) { found = { t, i, d, q: out }; break; }
            const ns = st2(j, st, dd), nx = get(came2, t + 4, N2); if (!nx[ns]) nx[ns] = (i + 1) * 9 + d + 1;
          }
        }
      }
      if (!found) continue;
      const rev = []; for (let q = 0; q < found.q; q++) rev.push(dirInp(found.d));
      let t = found.t, i = found.i;
      while (true) {
        const v = came2[t][i];
        if (v === 1) { const sd = src.get(t * N2 + i); for (let q = 0; q < 4; q++) rev.push(dirInp(sd.d)); back1(sd.t, sd.i, rev); break; }
        const prev = ((v / 9) | 0) - 1, d = (v % 9) - 1;
        if (d < 0) { rev.push(12); t -= 1; } else { for (let q = 0; q < 4; q++) rev.push(dirInp(d)); t -= 4; }
        i = prev;
      }
      return { ok: true, t: found.t + found.q, inp: rev.reverse() };
    }
    return { ok: false };
  }
  function solve(W, c, o) { const g = solver(W, c, o); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

  // =========================================================================
  // Jobs, floors, patrols of friends
  // =========================================================================
  let DATA = null, MAPS = null;
  function useData(d) { DATA = d; MAPS = {}; d.maps.forEach(m => { MAPS[m.id] = parseMap(m); }); return DATA; }
  const mapOf = id => MAPS && MAPS[id];
  const jobById = id => DATA && DATA.jobs.find(j => j.id === id);
  const jobIndex = id => DATA ? DATA.jobs.findIndex(j => j.id === id) : -1;
  // a job → the world of its night
  function jobWorld(job) {
    const M = job.rows ? parseMap({ id: job.id, rows: job.rows }) : mapOf(job.map);
    const guards = (job.guards || []).map(g => ({ tape: compile(M, g.s), dog: g.dog || 0 }));
    let rival = null;
    if (job.rival) rival = { tape: compile(M, Object.assign({ once: 1 }, job.rival.s)), take: job.rival.take };
    return world({ map: M, v2: true, ex: job.ex, en: job.en, out: job.out, gems: job.gems, guards, cams: job.cams, lasers: job.lasers, cut: job.cut, rival, sleepers: job.sleepers, lever: job.lever, limit: job.limit || 900, esc: job.esc || 300 });
  }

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
  // → { map, name, bet, diff, tape, id } or { error: 'why' }: everything from outside is checked
  function unpackPatrol(s) {
    if (typeof s !== 'string' || s.length > 1700) return { error: 'This link is too long to be a round.' };
    const parts = s.split('.');
    if (parts.length !== 7) return { error: 'This link is not a whole round. Maybe part of it was cut off.' };
    const body = parts.slice(0, 6).join('.');
    if (parts[0] !== '1') return { error: 'This round was made by a newer Night Watch.' };
    if (check2(body) !== parts[6]) return { error: 'This link is damaged. Ask for it again.' };
    const M = mapOf(parts[1]); if (!M) return { error: 'This round is for a museum this Night Watch doesn’t know.' };
    const name = tidy(textb64(parts[2]), 16), bet = tidy(textb64(parts[3]), 40), diff = K.clamp(+parts[4] | 0, 0, 2);
    const tape = unpackTape(M, parts[5]);
    if (!tape) return { error: 'The round in this link doesn’t walk like a guard. It can’t be played.' };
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
  // a friend's patrol: the guard's own tape on that floor. Rooms of now (with a rope) play by today's rules; the old floors by theirs.
  function patrolWorld(P) { const M = mapOf(P.map); return world({ map: M, guards: [{ tape: P.tape }], limit: Math.max(600, P.tape.L * 3) }); }

  // =========================================================================
  // Endless floors and the daily job: made from a seed on the rooms of the house, and proven by the solver before they are played
  // =========================================================================
  // the direction from a tile in which one sees farthest
  function openDir(M, x, y, r) {
    let best = 0, bd = -1;
    for (let d = 0; d < 64; d += 8) {
      let n = 0; const dx = Math.round(Math.cos(d * Math.PI / 32)), dy = Math.round(Math.sin(d * Math.PI / 32));
      for (let i = 1; i < 8; i++) { const tx = x + dx * i, ty = y + dy * i; if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h || M.block[ty * M.w + tx]) break; n++; }
      n += r ? r() * 2 : 0;
      if (n > bd) { bd = n; best = d; }
    }
    return best;
  }
  // a guard's round from a seed: a few posts, nearest first, some watched for a while, some walked with the light sweeping
  function genScript(M, r, o) {
    const at = o.at || M.guard, cand = [];
    for (let k = 0; k < M.n; k++) { const x = k % M.w, y = (k / M.w) | 0; if (M.walk[k] && !M.room[k] && M.doorAt[k] < 0 && Math.abs(x - at[0]) + Math.abs(y - at[1]) > 2 && !(o.avoid && o.avoid(x, y))) cand.push([x, y]); }
    const posts = r.shuffle(cand).slice(0, o.k || 3).map(p => ({ p, wait: r() < 0.6 ? 6 + r.int(24) : 0, sw: r() < 0.5 ? 1 : 0, spread: r() < 0.5 ? 4 + r.int(10) : 0 }));
    const tour = []; let cur = at;
    while (posts.length) { posts.sort((a, b) => (Math.abs(a.p[0] - cur[0]) + Math.abs(a.p[1] - cur[1])) - (Math.abs(b.p[0] - cur[0]) + Math.abs(b.p[1] - cur[1]))); const q = posts.shift(); tour.push(q); cur = q.p; }
    const steps = [];
    tour.forEach(q => { steps.push(q.sw ? [q.p[0], q.p[1], 1] : [q.p[0], q.p[1]]); if (q.wait) steps.push(['w', q.wait, openDir(M, q.p[0], q.p[1], r), q.spread]); });
    const sc = { a: openDir(M, at[0], at[1], r), steps, turn: o.turn || 2 };
    if (o.at) sc.at = o.at;
    return sc;
  }
  // floor n of the endless house (from 1), or the daily job: a room, guards, gems, perhaps a camera. → a job (not yet proven)
  function genFloor(seed, n, daily) {
    // the small rooms first; from floor 6 (and for the daily) the big floors too
    const r = K.rng('nw:' + seed), rooms = DATA.rooms, big = DATA.maps.map(m => m.id).filter(id => rooms.indexOf(id) < 0);
    const pool = daily ? rooms.slice(2).concat(big) : n <= 2 ? rooms.slice(0, 2) : n <= 5 ? rooms : rooms.concat(big);
    const room = r.pick(pool), M = mapOf(room);
    const job = { id: 'f' + n, name: daily ? 'Daily' : 'Floor ' + n, map: room, gems: [], guards: [], limit: 900 };
    const guards = daily ? 2 : n < 3 ? 1 : n < 7 ? 1 + r.int(2) : 2 + (n > 12 && r() < 0.4 ? 1 : 0);
    const posts = M.walk.reduce((a, v, k) => (v && !M.room[k] && M.doorAt[k] < 0 ? a.concat([[k % M.w, (k / M.w) | 0]]) : a), []);
    const far = p => Math.abs(p[0] - M.en[0]) + Math.abs(p[1] - M.en[1]) > 3;
    for (let i = 0; i < guards; i++) {
      const at = i === 0 ? null : r.pick(posts.filter(far));
      job.guards.push({ s: genScript(M, r, { at, k: 2 + r.int(3), turn: Math.min(4, 2 + ((n / 6) | 0)) }), dog: !daily && n > 9 && i === 1 && r() < 0.4 ? 10 : 0 });
    }
    const spots = r.shuffle(posts.filter(far));
    job.gems = spots.slice(0, 2 + Math.min(3, (n / 3) | 0));
    if (!M.out) job.out = spots[spots.length - 1];
    job.light = Math.min(8, n - 1);
    return job;
  }
  // does a careless thief (the shortest way, no waiting) get out?
  function careless(job, c) {
    const bare = solve(jobWorld(Object.assign({}, job, { guards: [], cams: [], lasers: [], sleepers: [], rival: null })), PROOF);
    if (!bare.ok) return false;
    const R = replay(jobWorld(job), 1, bare.inp, c ? { cone: c } : null); return !!(R.out && R.out.won);
  }
  // the light grows a little with every floor
  const floorCone = (job, base) => ({ half: base.half + Math.min(4, (job.light || 0) >> 1), range: base.range + Math.min(4, (job.light || 0) >> 1) });

  // =========================================================================
  // What is kept. Progress on all devices; patrols and results of friends with it.
  // =========================================================================
  // { jobs: { id: { s: stars, t: best ticks, n: tries } }, deep: { f: deepest floor, g: gems }, daily: { day: ticks }, pv: [ { id, code, mine, made, res: [{ who, won, t, why, run, at }] } ], tries: [{ id, guard, won, t, at }] }
  // Jobs of the first version (ids like g1, m4) are gone; how many of them were won opens as many of the new ones.
  const sortKeys = x => { const o = {}; Object.keys(x).sort().forEach(k => { o[k] = x[k]; }); return o; };
  const JOBID = /^j\d{1,2}$/;
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    const o = { jobs: {}, deep: { f: 0, g: 0 }, open: 0, daily: {}, pv: [], tries: [] };
    const J = raw.jobs && typeof raw.jobs === 'object' && !Array.isArray(raw.jobs) ? raw.jobs : {};
    let old = 0;
    Object.keys(J).forEach(id => {
      const j = J[id]; if (!j || typeof j !== 'object') return;
      if (!JOBID.test(id)) { if (/^[a-z]\d$/.test(id) && j.w) old++; return; }
      if (DATA && !jobById(id)) return;
      o.jobs[id] = { s: K.clamp(j.s | 0, 0, 3), t: Math.max(0, j.t | 0), n: Math.max(0, j.n | 0) };
    });
    o.open = K.clamp(Math.max(raw.open | 0, old), 0, 99);
    if (raw.deep && typeof raw.deep === 'object') o.deep = { f: K.clamp(raw.deep.f | 0, 0, 999), g: K.clamp(raw.deep.g | 0, 0, 99999) };
    Object.keys(raw.daily && typeof raw.daily === 'object' ? raw.daily : {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.daily[d] > 0) o.daily[d] = raw.daily[d] | 0; });
    (Array.isArray(raw.pv) ? raw.pv : []).slice(0, 12).forEach(p => {
      if (!p || typeof p.code !== 'string' || p.code.length > 1700 || typeof p.id !== 'string') return;
      o.pv.push({ id: p.id.slice(0, 12), code: p.code, mine: p.mine ? 1 : 0, made: +p.made || 0, res: (Array.isArray(p.res) ? p.res : []).slice(0, 8).filter(r => r && typeof r === 'object').map(r => ({ who: tidy(r.who, 16) || 'A thief', won: r.won ? 1 : 0, t: Math.max(0, r.t | 0), why: r.why | 0, run: typeof r.run === 'string' && r.run.length <= 2400 ? r.run : '', at: +r.at || 0 })) });
    });
    (Array.isArray(raw.tries) ? raw.tries : []).slice(0, 40).forEach(r => { if (r && typeof r.id === 'string') o.tries.push({ id: r.id.slice(0, 12), guard: tidy(r.guard, 16) || 'A guard', won: r.won ? 1 : 0, t: Math.max(0, r.t | 0), at: +r.at || 0 }); });
    o.jobs = sortKeys(o.jobs); { const d = {}; Object.keys(o.daily).sort().slice(-400).forEach(k => { d[k] = o.daily[k]; }); o.daily = d; }
    return o;
  }
  function merge(a, b) {
    const o = clean(a), B = clean(b);
    Object.keys(B.jobs).forEach(id => { const x = o.jobs[id], y = B.jobs[id]; o.jobs[id] = x ? { s: Math.max(x.s, y.s), t: x.t && y.t ? Math.min(x.t, y.t) : x.t || y.t, n: Math.max(x.n, y.n) } : y; });
    o.open = Math.max(o.open, B.open);
    o.deep = { f: Math.max(o.deep.f, B.deep.f), g: Math.max(o.deep.g, B.deep.g) };
    Object.keys(B.daily).forEach(d => { o.daily[d] = Math.min(o.daily[d] || 1e9, B.daily[d]); });
    const pv = {}; o.pv.concat(B.pv).forEach(p => { const x = pv[p.id]; if (!x) { pv[p.id] = { id: p.id, code: p.code, mine: p.mine, made: p.made, res: p.res.slice() }; return; } x.mine |= p.mine; x.made = Math.max(x.made, p.made); if (p.code > x.code) x.code = p.code; p.res.forEach(r => { const i = x.res.findIndex(q => q.who === r.who && q.at === r.at); if (i < 0) x.res.push(r); else if (JSON.stringify(r) > JSON.stringify(x.res[i])) x.res[i] = r; }); });
    o.pv = Object.values(pv).sort((x, y) => y.made - x.made || (x.id < y.id ? -1 : 1)).slice(0, 12);
    o.pv.forEach(p => { p.res.sort((x, y) => y.at - x.at || (x.who < y.who ? -1 : 1)); p.res = p.res.slice(0, 8); });
    const tr = {}; o.tries.concat(B.tries).forEach(r => { const k = r.id + '|' + r.at, x = tr[k]; if (!x || JSON.stringify(r) > JSON.stringify(x)) tr[k] = r; });
    o.tries = Object.values(tr).sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1)).slice(0, 40);
    return clean(o);
  }
  // how far the jobs are open: three past the last one won
  function reach(st) { let n = st.open; if (DATA) DATA.jobs.forEach((j, i) => { if (st.jobs[j.id] && st.jobs[j.id].s) n = Math.max(n, i + 1); }); return Math.min(DATA ? DATA.jobs.length : 99, n + 3); }

  const Game = { Q, NDIR, DX, DY, DIFF, PROOF, MAXLOOP, TICK, WHY, LIGHT, GEM2, parseMap, tileOf, center, freeAt, slide, route, compile, makeTape, packTape, unpackTape, checkTape,
    world, frameAt, los, inCone, cone, seen, heard, newRun, stepRun, replay, packRun, unpackRun, stars, solver, solve, useData, mapOf, jobWorld, jobById, jobIndex,
    packPatrol, unpackPatrol, packResult, unpackResult, patrolWorld, patrolId, b64text, textb64, tidy, clean, merge, reach, turn, wrap, dirOf, openDir, genScript, genFloor, floorCone, careless, get data() { return DATA; } };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__nightwatchGame = Game;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('nightwatch.css');
  const BASE = './txt/widgets/nightwatch/';
  const G = Game;
  const loadAll = () => K.load(BASE + 'nightwatch-levels.js').then(() => { if (!G.data) G.useData(window.__nightwatchData); });
  const linkBase = () => location.origin + location.pathname + '?widget=' + ID;
  const hashCode = () => { const m = /[#&](nwr?)=([^&]*)/.exec(String(location.hash || '')); return m ? { kind: m[1], code: decodeURIComponent(m[2]) } : null; };
  const clearHash = () => { try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) {} };
  const TAU = Math.PI * 2, ANG = Math.PI / 32;
  const lerpA = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
  const GEMC = ['#5fd4ff', '#ff6fae', '#8dff7a', '#ffd34d', '#c59bff', '#ff9a4d'];
  const FLOORC = ['#7a5636', '#9a9ca8', '#86323e', '#6f6a62', '#4b6470', '#8c6a43'];

  function open() {
    const F = K.panel({
      id: ID, title: '🔦 Night Watch', game: true, sound: true, size: [560, 780],
      html: `
        <div class="ck-stats nw-stats">
          <div class="ck-stat nw-s1"><span class="ck-k" data-k="a"></span><b class="ck-v" data-v="a"></b></div>
          <div class="ck-stat nw-s2"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat nw-s3"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage nw-stage"><canvas class="ck-hold" role="img" aria-label="The museum floor"></canvas></div>
        <div class="ck-bar nw-bar"></div>`,
      head: [{ id: 'jobs', icon: 'grid', title: 'Jobs', run: () => jobsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Be the guard', icon: 'flash', run: () => startRecord() },
        { label: 'Endless house', icon: 'layers', run: () => startDeep() },
        { label: doneToday() ? 'Daily job: done' : 'Daily job', icon: 'calendar', run: () => startDaily() }
      ],
      help: `<p>Drag anywhere: the thief runs where your thumb pulls. Pull far to run; guards close by hear it.</p>
        <p>Keep out of the light. The eye fills while you are seen.</p>
        <p>Grab the gold: the alarm goes, the guards turn round, the rope drops. Get to it.</p>
        <p>Stars: out · never seen · every gem. Gems weigh: a full sack runs slower.</p>
        <p><b>Be the guard:</b> walk a round, tap to shine, send it to a friend. You both get the replay.</p>`,
      layout: () => { fit(); paint(); }, save: () => saveAt(), pause: () => { held.clear(); stick.on = false; }, resume: () => paint(),
      back: () => false,
      keys(k, e) {
        const d = KEYDIR[k.length === 1 ? k.toLowerCase() : k];
        if (d) { held.add(k.length === 1 ? k.toLowerCase() : k); shift = !!(e && e.shiftKey); touchGo(); return true; }
        if (k === 'Shift') { shift = true; return true; }
        if (!S) return false;
        if (S.phase === 'caught' && (k === ' ' || k === 'Enter' || k === 'r')) { retry(); return true; }
        if (k === 'r' && S.kind === 'heist') { retry(); return true; }
        if (S.kind === 'replay' && k === ' ') { S.pl.on = !S.pl.on; L.start(); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean: G.clean, merge: G.merge }), () => hud());
    const P = K.prefs(ID, { diff: 1, at: '', name: '', room: 'r1', routes: 1 });
    const C = F.canvas(F.q('canvas')), stage = F.q('.nw-stage'), bar = F.q('.nw-bar');
    const L = F.loop(frame, false);
    const KEYDIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
    const held = new Set(); let shift = false;
    const stick = { on: false, id: null, bx: 0, by: 0, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, mag: 0, wx: 0, wy: 0 };
    let S = null, V = { s: 20, u: 5, ox: 0, oy: 0, rot: false, w: 1, h: 1 }, bg = null, shade = null, ready = false, T = 0, fx = [], shakeT = 0, gen = null;
    const doneToday = () => !!D.state.daily[K.dayKey()];
    F.on(document, 'keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; held.delete(k); if (k === 'Shift') shift = false; });

    // ---------------------------------------------------------------- nights
    // S: { kind: heist | record | replay, src: job | deep | daily | friend | test, job, W, M, R, phase: ready | play | caught | won | gen, … }
    function heist(W, src, o) {
      o = o || {};
      const diff = src === 'friend' ? o.patrol.diff : P.diff, base = G.DIFF[diff];
      const cn = o.cone || (o.job && o.job.light ? G.floorCone(o.job, base) : base);
      S = { kind: 'heist', src, job: o.job || null, W, M: W.M, diff, cone: cn, R: null, phase: 'ready', acc: 0, patrol: o.patrol || null, floor: o.floor || 0, score: o.score || 0, ghost: S && S.kind === 'heist' && S.W === W ? S.ghost : null, tries: (S && S.W === W ? S.tries : 0) };
      S.R = G.newRun(W, diff, { cone: cn });
      S.prev = snap(); S.cur = S.prev; S.slow = 0; S.close = 0; S.combo = 0; S.comboT = 0; S.climb = 0;
      stick.vx = stick.vy = stick.ax = stick.ay = 0;
      bars(); fit(); hud(); paint(); L.start();
    }
    function startJob(id) {
      if (!ready) return;
      const job = G.jobById(id) || G.data.jobs[0];
      if (G.jobIndex(job.id) >= G.reach(D.state)) return startJob(G.data.jobs[Math.max(0, G.reach(D.state) - 1)].id);
      P.set('at', job.id);
      heist(G.jobWorld(job), 'job', { job });
      if (job.id === 'j1') F.coach('Drag anywhere to sneak to the gold', 'move', { at: 'top' });
    }
    function next() {
      const i = G.jobIndex(S.job.id), n = G.data.jobs[i + 1];
      if (n) startJob(n.id); else jobsSheet();
    }
    function retry() {
      if (!S) return;
      F.unsheet();
      if (S.kind === 'heist') {
        if (S.src === 'deep' && S.phase === 'caught') { F.unsheet(); return startDeep(); }
        const g = S.R.path.slice(); heist(S.W, S.src, { job: S.job, patrol: S.patrol, floor: S.floor, score: S.floorScore || 0, cone: S.cone }); S.ghost = g;
      } else if (S.kind === 'replay' && S.redo) S.redo();
    }
    function saveAt() { if (S && S.kind === 'heist' && S.src === 'job') P.set('at', S.job.id); }

    // ---- endless and daily: floors made from a seed, proven before they are played
    function prove(job, cn, done) {
      const W = G.jobWorld(job), it = G.solver(W, cn);
      gen = { it, W, job, done: res => done(res.ok ? W : null) };
      L.start();
    }
    function genStep() {
      if (!gen) return;
      const t0 = performance.now();
      while (performance.now() - t0 < 7) { const r = gen.it.next(); if (r.done) { const g = gen; gen = null; g.done(r.value); return; } }
    }
    function makeFloor(seed, n, daily, done, tries) {
      tries = tries || 0;
      const job = G.genFloor(seed + (tries ? '/' + tries : ''), n, daily), cn = G.floorCone(job, G.PROOF);
      prove(job, cn, W => { if (W && (n < 3 || tries >= 10 || !G.careless(job, G.floorCone(job, G.DIFF[1])))) done(job, W); else if (tries < 14) makeFloor(seed, n, daily, done, tries + 1); else { const j = G.data.jobs[Math.min(G.data.jobs.length - 1, 8 + n)]; done(j, G.jobWorld(j)); } });
    }
    function waiting(kind, text) { S = { kind: 'wait', phase: 'gen', text, M: S && S.M, W: S && S.W }; bars(); hud(); paint(); }
    function startDeep(n, score, base) {
      if (!ready) return;
      n = n || 1; base = base || String(Date.now());
      const go = (job, W) => { heist(W, 'deep', { job, floor: n }); S.deepSeed = base; S.floorScore = score || 0; F.flash('Floor ' + n, 900, 0.3); ahead(); };
      // the next floor is made while this one is played
      const ahead = () => { const me = S; makeFloor('deep' + base + ':' + (n + 1), n + 1, false, (job, W) => { if (S === me || (S && S.src === 'deep' && S.floor === n)) { S.nextFloor = { job, W, n: n + 1 }; if (S.wantNext) S.wantNext(); } }); };
      if (n > 1 && S && S.nextFloor && S.nextFloor.n === n) { const nf = S.nextFloor; go(nf.job, nf.W); return; }
      if (n > 1 && S && S.src === 'deep') { S.wantNext = () => startDeep(n, score, base); return; }
      waiting('deep', 'Endless house');
      makeFloor('deep' + base + ':' + n, n, false, go);
    }
    function startDaily() {
      if (!ready) return;
      const day = K.dayKey();
      waiting('daily', 'Daily job');
      makeFloor('day' + day, 10, true, (job, W) => { job.name = new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); heist(W, 'daily', { job, day }); F.flash('Daily job', 1000, 0.3); });
    }

    // ---------------------------------------------------------------- one tick of the rules
    const snap = () => ({ x: S.R.x, y: S.R.y, gs: S.R.F.gs.map(g => ({ x: g.x, y: g.y, a: g.a })), dogs: S.R.F.dogs.map(g => ({ x: g.x, y: g.y })), rv: S.R.F.rival ? Object.assign({}, S.R.F.rival) : null });
    function input() {
      // the stick (or keys): a wish in tiles a tick, eased a little so the thief slides
      let tx = 0, ty = 0;
      if (stick.on && stick.mag > 0) { tx = stick.wx; ty = stick.wy; }
      else if (held.size) { held.forEach(k => { const d = KEYDIR[k]; if (d) { tx += d[0]; ty += d[1]; } }); const m = Math.max(Math.abs(tx), Math.abs(ty)); if (m) { const sp = shift ? 2 : 1; tx = tx / m * sp; ty = ty / m * sp; } }
      return [tx, ty];
    }
    function tick() {
      const R = S.R, before = { got: R.got.length, loot: R.loot, m: R.m, dark: R.dark };
      const [tx, ty] = input();
      stick.vx += (tx - stick.vx) * 0.65; stick.vy += (ty - stick.vy) * 0.65;
      if (Math.abs(stick.vx) < 0.08) stick.vx = 0; if (Math.abs(stick.vy) < 0.08) stick.vy = 0;
      stick.ax += stick.vx; stick.ay += stick.vy;
      let dx = K.clamp(Math.trunc(stick.ax), -2, 2), dy = K.clamp(Math.trunc(stick.ay), -2, 2);
      // running is a wish of 2: keep it from flickering into a walk and back
      if (Math.max(Math.abs(tx), Math.abs(ty)) >= 1.5 && (dx || dy)) { if (Math.abs(stick.vx) >= 1.2) dx = 2 * Math.sign(stick.vx); if (Math.abs(stick.vy) >= 1.2) dy = 2 * Math.sign(stick.vy); }
      stick.ax = K.clamp(stick.ax - dx, -1, 1); stick.ay = K.clamp(stick.ay - dy, -1, 1);
      if (!tx && !ty) { stick.ax *= 0.5; stick.ay *= 0.5; }
      S.prev = S.cur;
      if ((dx || dy) && R.t > 6) F.coach.done();
      G.stepRun(S.W, R, dx, dy);
      S.cur = snap();
      S.ran = Math.max(Math.abs(dx), Math.abs(dy)) === 2; S.moving = !!(dx || dy);
      if (S.ran && T - (S.dustT || 0) > 0.09) { S.dustT = T; puff(R.x, R.y, 2); }
      // what happened
      if (R.got.length > before.got) {
        const g = S.W.gems[R.got[R.got.length - 1]];
        S.combo = T - S.comboT < 4 ? S.combo + 1 : 0; S.comboT = T;
        F.play('coin', { up: Math.min(12, S.combo * 2) }); S.hit = 0.06;
        fly(G.center(g[0]), G.center(g[1]), GEMC[R.got[R.got.length - 1] % GEMC.length]);
        hud();
      }
      if (R.loot && !before.loot) {
        F.play('ring'); S.hit = 0.08; shakeT = 0.18; S.alarmT = T;
        fly(S.W.exX, S.W.exY, '#ffd34d', true);
        F.flash(S.src === 'job' && G.jobIndex(S.job.id) < 3 ? 'Alarm! Run to the rope' : 'Alarm!', 1300, 0.18);
        F.coach.done(); hud();
      }
      if (R.dark && !before.dark) { F.play('thud'); F.flash('Lights out', 900, 0.2); }
      if (R.m > before.m) { if (!S.close || T - S.beat > 0.5 - R.m / R.cap * 0.3) { S.beat = T; F.play('tick', { up: Math.round(R.m / R.cap * 10) }); } S.close = Math.max(S.close, R.m); }
      if (!R.m && S.close && !R.out) { if (S.close >= R.cap * 0.5) { F.flash('Close!', 700, 0.22); F.play('star'); } S.close = 0; }
      if (R.out) R.out.won ? won() : caught();
    }
    function caught() {
      const R = S.R; S.phase = 'caught'; S.endT = T; shakeT = 0.32; S.slow = 0;
      F.play('bad'); F.play('thud'); F.buzz(30);
      record(false);
      bars(); hud();
      if (S.src === 'deep') F.later(() => { if (S && S.phase === 'caught' && S.src === 'deep') deepOver(); }, 700);
      F.say(G.WHY[R.out.why] + '. Tap to try again.');
    }
    function won() {
      S.phase = 'won'; S.endT = T; S.climb = 0.001; F.play('win');
      record(true);
      bars(); hud();
      F.later(() => { if (S && S.phase === 'won') result(); }, K.still() ? 50 : 650);
    }
    // the job's best, stars, tries
    function record(win) {
      const R = S.R, st = D.state;
      if (S.src === 'job') {
        const j = st.jobs[S.job.id] || (st.jobs[S.job.id] = { s: 0, t: 0, n: 0 }), s = G.stars(S.W, R);
        S.was = { s: j.s, t: j.t };
        j.n++; if (win) { j.s = Math.max(j.s, s); j.t = j.t ? Math.min(j.t, R.out.t) : R.out.t; }
        D.save();
      } else if (S.src === 'daily' && win) {
        const day = K.dayKey(); S.was = { t: st.daily[day] || 0 };
        st.daily[day] = Math.min(st.daily[day] || 1e9, R.out.t); D.save(); K.daily(ID, K.clock(R.out.t * 100));
      } else if (S.src === 'friend') {
        S.last = { inp: R.inp.slice(), won: win, t: R.out.t };
        const p = S.patrol; st.tries.unshift({ id: p.id, guard: p.name, won: win ? 1 : 0, t: R.out.t, at: Date.now() }); st.tries = st.tries.slice(0, 40); D.save();
      }
    }
    function result() {
      const R = S.R, t = R.out.t, s = G.stars(S.W, R), gems = S.W.gems.length;
      const gemRow = gems ? [['Gems', R.got.length + ' of ' + gems]] : [];
      if (S.src === 'job') {
        const i = G.jobIndex(S.job.id), last = i === G.data.jobs.length - 1, nb = !S.was.t || t < S.was.t;
        F.result({ title: 'Job ' + (i + 1) + ' done', stars: s, party: s === 3 && S.was.s < 3, rows: [['Time', K.clock(t * 100), nb && !!S.was.t]].concat(gemRow),
          html: s < 3 ? '<p class="nw-miss">' + (R.mMax ? 'Unseen' : '') + (R.mMax && R.got.length < gems ? ' · ' : '') + (R.got.length < gems ? 'Every gem' : '') + ' for the last star</p>' : '',
          buttons: [{ label: 'Again', icon: 'restart', run: () => { F.later(retry, 0); } }, { label: last ? 'Jobs' : 'Next', go: true, icon: last ? 'grid' : 'next', run: () => { F.later(() => (last ? jobsSheet() : next()), 0); } }] });
      } else if (S.src === 'deep') {
        const sc = S.floorScore + 10 + R.got.length * 3 + (R.mMax ? 0 : 5);
        S.floorScore = sc;
        F.flash('Floor ' + S.floor + ' · +' + (sc - (S.score || 0)), 900, 0.3);
        startDeep(S.floor + 1, sc, S.deepSeed);
      } else if (S.src === 'daily') {
        F.result({ title: 'Daily job done', stars: s, party: true, rows: [['Time', K.clock(t * 100), !!S.was.t && t < S.was.t]].concat(gemRow),
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Night Watch ' + K.dayKey() + ': out in ' + K.clock(t * 100) + ' ' + '★'.repeat(s) + '☆'.repeat(3 - s) }); return false; } }, { label: 'Jobs', go: true, run: () => { F.later(jobsSheet, 0); } }] });
      } else if (S.src === 'friend') friendEnd();
    }
    function deepOver() {
      const st = D.state, f = S.floor - 1, sc = S.floorScore || 0, best = f > st.deep.f || (f === st.deep.f && sc > st.deep.g);
      if (best) { st.deep = { f: Math.max(st.deep.f, f), g: Math.max(st.deep.g, sc) }; D.save(); }
      F.result({ title: 'Caught on floor ' + S.floor, rows: [['Floors', String(f), best && f > 0], ['Score', String(sc)]],
        buttons: [{ label: 'Jobs', icon: 'grid', run: () => { F.later(jobsSheet, 0); } }, { label: 'Again', go: true, icon: 'restart', run: () => { F.later(() => startDeep(), 0); } }] });
    }

    // ---------------------------------------------------------------- friends: a round from a link, played; the result sent back
    function friendPlay(p) {
      heist(G.patrolWorld(p), 'friend', { patrol: p });
      const known = D.state.pv.find(x => x.id === p.id);
      if (!known) { D.state.pv.unshift({ id: p.id, code: p.code, mine: 0, made: Date.now(), res: [] }); D.state.pv = D.state.pv.slice(0, 12); D.save(); }
      F.flash(p.name + '’s round', 1400, 0.3);
      if (p.bet) F.coach(p.bet, 'bet' + p.id, { at: 'top' });
    }
    function friendEnd() {
      const R = S.R, p = S.patrol, win = R.out.won;
      F.result({ title: win ? 'Stolen from ' + p.name : 'Caught by ' + p.name, stars: win ? G.stars(S.W, R) : null, rows: [['Time', K.clock(R.out.t * 100)]],
        buttons: [{ label: 'Again', icon: 'restart', run: () => { F.later(retry, 0); } }, { label: 'Send back', go: true, icon: 'share', run: () => { sendBack(); return false; } }] });
    }
    function sendBack() {
      if (!S || !S.last) return;
      const p = S.patrol, n = P.name || 'A thief', url = linkBase() + '#nwr=' + G.packResult(p.code, { name: n, inp: S.last.inp });
      K.share({ title: 'Night Watch', text: n + (S.last.won ? ' got out of your round in ' + K.clock(S.last.t * 100) + '.' : ' was caught on your round.') + ' Watch the replay:', url });
    }
    function fromLink() {
      const h = hashCode(); if (!h) return false;
      clearHash();
      if (h.kind === 'nw') {
        const p = G.unpackPatrol(h.code);
        if (p.error) { refused(p.error); return false; }
        friendPlay(p); return true;
      }
      const r = G.unpackResult(h.code);
      if (r.error) { refused(r.error); return false; }
      // the guard learns how it went: kept with the round
      let pv = D.state.pv.find(x => x.id === r.patrol.id);
      if (!pv) { pv = { id: r.patrol.id, code: r.patrol.code, mine: 1, made: Date.now(), res: [] }; D.state.pv.unshift(pv); }
      if (!pv.res.some(x => x.who === r.name && x.run === G.packRun(r.inp))) pv.res.unshift({ who: r.name, won: r.won ? 1 : 0, t: r.t, why: r.why, run: G.packRun(r.inp), at: Date.now() });
      D.save();
      replay(r.patrol, r.inp, r.name, { title: r.won ? r.name + ' got out' : r.name + ' was caught' });
      return true;
    }
    function refused(text) { F.later(() => F.sheet({ mid: true, title: 'Can’t open this link', html: '<p class="ck-p">' + K.esc(text) + '</p>', buttons: [{ label: 'OK', go: true }] }), 0); }

    // ---------------------------------------------------------------- the replay: the guard and the thief together, and the closest moment
    function replay(p, inp, who, o) {
      o = o || {};
      const W = p.W || G.patrolWorld(p), R = G.replay(W, p.diff == null ? 1 : p.diff, inp), steps = [];
      // every tick of the run, for scrubbing
      const R2 = G.newRun(W, p.diff == null ? 1 : p.diff); steps.push({ x: R2.x, y: R2.y, F: R2.F, m: 0, loot: 0, got: 0 });
      for (let i = 0; i < inp.length && !R2.out; i++) { const v = inp[i]; G.stepRun(W, R2, (v % 5) - 2, ((v / 5) | 0) - 2); steps.push({ x: R2.x, y: R2.y, F: R2.F, m: R2.m, cap: R2.cap, loot: R2.loot, got: R2.got.length, lootT: R2.lootT }); }
      S = { kind: 'replay', W, M: W.M, R, patrol: p, who, steps, pl: { t: 0, on: true, speed: 1.6 }, phase: 'play', title: o.title || '', redo: o.redo || null, cone: G.DIFF[p.diff == null ? 1 : p.diff] };
      S.pl.close = Math.max(0, R.nearT - 8);
      bars(); fit(); hud(); paint(); L.start();
    }

    // ---------------------------------------------------------------- be the guard: walk a round, tap to shine; send it
    function startRecord(room) {
      if (!ready) return;
      F.unsheet();
      const rooms = G.data.rooms;
      room = room || (rooms.indexOf(P.room) >= 0 ? P.room : rooms[0]);
      P.set('room', room);
      const M = G.mapOf(room), at = M.guard, x = G.center(at[0]), y = G.center(at[1]), a = G.openDir(M, at[0], at[1]);
      S = { kind: 'record', M, W: G.world({ map: M }), phase: 'ready', acc: 0, rec: { x, y, a, a0: a, X: [x], Y: [y], A: [a], t: 0, aim: null, aimT: 0, home: false, path: null }, tape: null, test: null, pl: { t: 0 } };
      S.prevG = { x, y, a }; S.curG = S.prevG;
      bars(); fit(); hud(); paint(); L.start();
      F.coach('Drag to walk your round. Tap to shine.', 'rec', { at: 'top' });
    }
    const LIMIT = 300;
    function recTick() {
      const r = S.rec, M = S.M;
      S.prevG = S.curG;
      if (r.home) {
        // walking home by itself, then turning to how it began
        if (r.path.length) { const p = r.path[0], cx = G.center(p[0]), cy = G.center(p[1]); if (r.x === cx && r.y === cy) r.path.shift(); else { const sx = Math.sign(cx - r.x), sy = Math.sign(cy - r.y); r.x += sx; r.y += sy; r.a = aimTo(r.a, G.dirOf(sx, sy)); } }
        else if (r.a !== r.a0) r.a = aimTo(r.a, r.a0);
        else { finishRound(); return; }
      } else {
        const [tx, ty] = input();
        const sx = Math.abs(tx) >= 0.35 ? Math.sign(tx) : 0, sy = Math.abs(ty) >= 0.35 ? Math.sign(ty) : 0;
        if (sx || sy) { const p = G.slide(M, null, r.x, r.y, sx, sy); r.x = p[0]; r.y = p[1]; if (r.t > 8) F.coach.done(); }
        let want;
        if (r.aim && T - r.aimT < 1.6) want = Math.round(Math.atan2(r.aim[1] - r.y, r.aim[0] - r.x) / ANG);
        else if (sx || sy) want = G.dirOf(sx, sy);
        else { const ph = r.t % 40, tri = ph < 20 ? ph - 10 : 30 - ph; want = (r.base == null ? r.a : r.base) + tri; }
        if (sx || sy || (r.aim && T - r.aimT < 1.6)) r.base = null; else if (r.base == null) r.base = r.a;
        r.a = aimTo(r.a, G.wrap(want));
        r.t++;
        // time to go home: the round may be 46 s in all with the way back
        const back = G.route(M, null, [r.x >> 2, r.y >> 2], M.guard), left = G.MAXLOOP - r.X.length - (back ? back.length * 4 + 40 : 0);
        if (r.t >= LIMIT || left < 4) goHome();
      }
      r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a);
      S.curG = { x: r.x, y: r.y, a: r.a };
      hud();
    }
    const aimTo = (a, b) => G.wrap(a + K.clamp(G.turn(a, b), -2, 2));
    function goHome() {
      const r = S.rec; if (r.home) return;
      if (r.t < 20) { F.flash('Walk a little first', 900, 0.3); return; }
      r.home = true; r.path = G.route(S.M, null, [r.x >> 2, r.y >> 2], S.M.guard) || [];
      // step into the tile's middle first
      r.path.unshift([r.x >> 2, r.y >> 2]);
      bars(); F.play('go');
    }
    function finishRound() {
      const r = S.rec;
      while (r.X.length < 21) { r.X.push(r.x); r.Y.push(r.y); r.A.push(r.a); }
      const tape = G.makeTape(r.X, r.Y, r.A, []), bad = G.checkTape(S.M, tape);
      if (bad) { F.flash('That round can’t be kept. Again!', 1400, 0.3); startRecord(S.M.id); return; }
      S.tape = tape; S.phase = 'loop'; S.pl = { t: 0 }; S.W = G.world({ map: S.M, guards: [{ tape }], limit: Math.max(600, tape.L * 3) });
      bars(); hud(); paint();
      F.play('star');
    }
    // the computer thief tries the round (in slices); then its run is shown
    function testRound(then) {
      if (S.test) { then(S.test); return; }
      const W = S.W, it = G.solver(W, G.PROOF), mine = S;
      S.phase = 'think'; bars(); hud();
      gen = { it, W, done: res => { if (S !== mine) return; S.test = res; S.phase = 'loop'; bars(); hud(); then(res); } };
      L.start();
    }
    function showTest() {
      testRound(res => {
        if (!res.ok) { F.flash('Nobody gets through. Loosen it a little.', 1800, 0.3); F.play('bad'); return; }
        const keep = S, code = packMine();
        replay(G.unpackPatrol(code), res.inp, 'A thief', { title: 'A thief got through', redo: () => { S = keep; bars(); fit(); hud(); paint(); L.start(); } });
      });
    }
    function packMine() { return G.packPatrol({ map: S.M.id, name: P.name || 'A guard', bet: '', diff: P.diff, tape: S.tape }); }
    function sendRound() {
      testRound(res => {
        if (!res.ok) { F.flash('Nobody gets through. Loosen it a little.', 1800, 0.3); F.play('bad'); return; }
        const code = packMine(), p = G.unpackPatrol(code);
        if (!D.state.pv.some(x => x.id === p.id)) { D.state.pv.unshift({ id: p.id, code, mine: 1, made: Date.now(), res: [] }); D.state.pv = D.state.pv.slice(0, 12); D.save(); }
        K.share({ title: 'Night Watch', text: (P.name || 'I') + (P.name ? ' walks' : ' walk') + ' this round. Steal the gold from it:', url: linkBase() + '#nw=' + code });
      });
    }

    // ---------------------------------------------------------------- the bar and the stats
    function bars() {
      const T2 = (act, icon, label, x) => `<button type="button" class="ck-tool${x === ' nw-go' ? ' nw-go' : ''}" data-act="${act}"${x === ' nw-off' ? ' disabled' : ''}>${K.icon(icon)}<span>${label}</span></button>`;
      let h = '';
      if (!S) h = '';
      else if (S.kind === 'heist' && S.src === 'friend') h = T2('again', 'restart', 'Restart') + T2('send', 'share', 'Send back', S.last ? '' : ' nw-off');
      else if (S.kind === 'heist') h = T2('again', 'restart', 'Restart') + T2('guard', 'flash', 'Be the guard');
      else if (S.kind === 'record') {
        if (S.phase === 'ready') h = T2('room', 'swap', 'Other room') + T2('out', 'x', 'Thief');
        else if (!S.tape) h = T2('home', 'check', S.rec.home ? 'Going home' : 'Done', S.rec.home ? ' nw-off' : '');
        else h = T2('redo', 'restart', 'Redo') + T2('test', 'eye', S.phase === 'think' ? 'Trying…' : 'Test') + T2('sendr', 'share', 'Send', ' nw-go');
      } else if (S.kind === 'replay') h = T2('closest', 'target', 'Closest') + T2('replay', 'restart', 'Watch again') + (S.redo ? T2('back', 'prev', 'Back') : T2('play', 'next', 'Play it'));
      bar.innerHTML = h;
    }
    F.acts({
      again: () => retry(), guard: () => startRecord(), send: () => sendBack(),
      room: () => { const r = G.data.rooms, i = r.indexOf(S.M.id); startRecord(r[(i + 1) % r.length]); },
      out: () => startJob(P.at || 'j1'), home: () => goHome(), redo: () => startRecord(S.M.id), test: () => showTest(), sendr: () => sendRound(),
      closest: () => { S.pl.t = S.pl.close; S.pl.on = true; S.pl.slowTo = S.pl.close + 16; L.start(); },
      replay: () => { S.pl.t = 0; S.pl.on = true; L.start(); },
      play: () => { const p = S.patrol; friendPlay(p); },
      back: () => { if (S.redo) S.redo(); }
    });
    const set = (k, label, v) => { F.q('[data-k="' + k + '"]').textContent = label; F.q('[data-v="' + k + '"]').textContent = v; };
    let lastHud = '';
    function hud() {
      if (!S) return;
      let a = ['', ''], b = ['', ''], c = ['', ''];
      if (S.kind === 'heist') {
        const R = S.R, n = S.W.gems.length;
        if (S.src === 'job') { const i = G.jobIndex(S.job.id); a = ['Job ' + (i + 1), S.job.name]; }
        else if (S.src === 'deep') a = ['Endless', 'Floor ' + S.floor];
        else if (S.src === 'daily') a = ['Daily job', S.job.name];
        else a = ['Round of', S.patrol.name];
        b = n ? ['Gems', R.got.length + '/' + n] : ['Gold', R.loot ? 'Taken' : 'There'];
        if (S.src === 'deep') c = ['Score', String((S.floorScore || 0))];
        else c = R.loot && S.phase === 'play' ? ['Rope in', K.clock(Math.max(0, S.W.esc - (R.t - R.lootT)) * 100)] : ['Time', K.clock(R.t * 100)];
      } else if (S.kind === 'record') {
        a = ['Your round', S.M.name || 'Room'];
        b = ['Room', String(G.data.rooms.indexOf(S.M.id) + 1) + ' of ' + G.data.rooms.length];
        c = S.tape ? ['Round', K.clock(S.tape.L * 100)] : ['Time left', K.clock(Math.max(0, LIMIT - S.rec.t) * 100)];
      } else if (S.kind === 'replay') {
        a = ['Replay', S.who]; b = ['Guard', S.patrol.name || 'You']; c = ['Time', K.clock((S.steps.length - 1) * 100)];
      } else if (S.kind === 'wait') { a = [S.text, '…']; }
      const key = a.concat(b, c).join('|'); if (key === lastHud) return; lastHud = key;
      set('a', a[0], a[1]); set('b', b[0], b[1]); set('c', c[0], c[1]);
    }

    // ---------------------------------------------------------------- the sheets
    function jobsSheet() {
      if (!ready) return;
      const st = D.state, reach = G.reach(st), today = doneToday();
      const cells = G.data.jobs.map((j, i) => { const r = st.jobs[j.id], s = r ? r.s : 0, lock = i >= reach;
        return `<button type="button" class="ck-cell nw-cell${s ? ' done' : ''}" data-job="${j.id}"${lock ? ' disabled' : ''}${S && S.job && S.job.id === j.id && S.src === 'job' ? ' aria-current="true"' : ''}><b>${i + 1}</b>${lock ? K.icon('lock') : '<i>' + K.stars(s) + '</i>'}</button>`; }).join('');
      const pv = st.pv.slice(0, 6).map(p => { const q = G.unpackPatrol(p.code); if (q.error) return ''; const res = p.res[0];
        return `<button type="button" class="ck-row nw-pv" data-pv="${K.esc(p.id)}"><span class="main">${p.mine ? 'Your round' : K.esc(q.name) + '’s round'}</span><span class="sub">${res ? K.esc(res.who) + (res.won ? ' got out' : ' was caught') : p.mine ? 'No thief yet' : 'Tap to steal'}</span></button>`; }).join('');
      const sh = F.sheet({ title: 'Jobs', full: true, html: `
        <div class="nw-modes">
          <button type="button" class="nw-mode" data-mode="guard">${K.icon('flash')}<b>Be the guard</b><span>Send a round</span></button>
          <button type="button" class="nw-mode" data-mode="deep">${K.icon('layers')}<b>Endless</b><span>${st.deep.f ? 'Best: floor ' + (st.deep.f + 1) : 'Floor after floor'}</span></button>
          <button type="button" class="nw-mode" data-mode="daily">${K.icon('calendar')}<b>Daily</b><span>${today ? 'Done · ' + K.clock(st.daily[K.dayKey()] * 100) : 'Today’s job'}</span></button>
        </div>
        <div class="ck-cells nw-cells">${cells}</div>
        ${pv ? '<div class="ck-list nw-pvs">' + pv + '</div>' : ''}` });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.job) { sh.close(); startJob(b.dataset.job); }
        else if (b.dataset.mode) { sh.close(); ({ guard: () => startRecord(), deep: () => startDeep(), daily: () => startDaily() })[b.dataset.mode](); }
        else if (b.dataset.pv) { const p = D.state.pv.find(x => x.id === b.dataset.pv); if (!p) return; sh.close(); const q = G.unpackPatrol(p.code); if (p.mine && p.res[0]) { const r = p.res[0]; replay(q, G.unpackRun(r.run) || [], r.who, { title: r.who + (r.won ? ' got out' : ' was caught') }); } else friendPlay(q); }
      });
    }
    function settings() {
      const sh = F.sheet({ title: 'Settings', html: `<div class="nw-set">
        <div class="ck-field"><span class="ck-k">Difficulty</span><div class="nw-diff"></div></div>
        <div class="nw-tg"></div>
        <label class="ck-field"><span class="ck-k">Your name on rounds you send</span><input class="ck-in nw-name" maxlength="16" autocomplete="off" placeholder="A guard"></label>
        <button type="button" class="ck-b no nw-reset">Start over</button></div>` });
      sh.q('.nw-diff').append(K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); if (S && S.kind === 'heist' && S.src !== 'friend') retry(); } }));
      sh.q('.nw-tg').append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }), K.toggle({ label: 'Show the guards’ rounds', value: !!P.routes, onChange: v => { P.set('routes', v ? 1 : 0); bg = null; paint(); } }));
      const nm = sh.q('.nw-name'); nm.value = P.name; nm.addEventListener('input', () => P.set('name', G.tidy(nm.value, 16)));
      sh.q('.nw-reset').addEventListener('click', () => F.confirm({ title: 'Start over?', text: 'Stars, bests and rounds on this device and your others are wiped.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = G.clean({}); D.save(); P.set('at', 'j1'); F.unsheet(); startJob('j1'); }));
    }

    // ---------------------------------------------------------------- touch: drag anywhere is a stick
    const STICK = () => Math.max(44, Math.min(84, V.s * 1.9));
    F.off(K.drag(C.el, {
      down(p) {
        if (!S) return;
        if (S.kind === 'heist' && S.phase === 'caught') { if (T - S.endT > 0.25) retry(); return; }
        stick.on = true; stick.bx = p.x; stick.by = p.y; stick.x = p.x; stick.y = p.y; stick.mag = 0; stick.wx = stick.wy = 0;
      },
      move(p) {
        if (!stick.on) return;
        stick.x = p.x; stick.y = p.y;
        let dx = p.x - stick.bx, dy = p.y - stick.by; const d = Math.hypot(dx, dy), R0 = STICK(), far = R0 * 1.7;
        if (d > far) { stick.bx = p.x - dx / d * far; stick.by = p.y - dy / d * far; dx = p.x - stick.bx; dy = p.y - stick.by; }
        const dd = Math.hypot(dx, dy);
        stick.mag = dd < 9 ? 0 : dd < R0 ? 1 : 2;
        if (stick.mag) {
          let wx = dx / dd, wy = dy / dd; if (V.rot) { const t = wx; wx = wy; wy = t; }
          const m = Math.max(Math.abs(wx), Math.abs(wy)); stick.wx = wx / m * stick.mag; stick.wy = wy / m * stick.mag;
          // a clean line when the thumb is almost straight
          if (Math.abs(stick.wx) < 0.3 * stick.mag) stick.wx = 0; if (Math.abs(stick.wy) < 0.3 * stick.mag) stick.wy = 0;
        }
        if (stick.mag) touchGo();
      },
      up(p) {
        const was = stick.on; stick.on = false; stick.mag = 0;
        if (!S || !was) return;
        if (!p.moved) tapAt(p.x, p.y);
      },
      cancel() { stick.on = false; stick.mag = 0; }
    }));
    function tapAt(x, y) {
      if (S.kind === 'replay') { if (S.pl.t >= S.steps.length - 1) S.pl.t = 0; S.pl.on = !S.pl.on; L.start(); return; }
      if (S.kind === 'record' && !S.tape && !S.rec.home) { const w = toWorld(x, y); S.rec.aim = w; S.rec.aimT = T; touchGo(); fxRing(w[0], w[1]); }
    }
    // the first touch starts the night
    function touchGo() {
      if (!S) return;
      if (S.phase === 'ready') { S.phase = 'play'; S.acc = 0; if (S.kind === 'heist') S.tries++; bars(); L.start(); }
    }
    F.on(window, 'hashchange', () => { if (ready && hashCode()) fromLink(); });

    // ---------------------------------------------------------------- the view
    function fit() {
      const w = Math.max(40, stage.clientWidth), h = Math.max(40, stage.clientHeight), M = S && S.M;
      C.size(w, h);
      if (!M) return;
      const a = Math.min(w / M.w, h / M.h), b = Math.min(w / M.h, h / M.w), rot = b > a * 1.06, s = Math.max(6, Math.min(72, Math.floor(rot ? b : a)));
      const mw = (rot ? M.h : M.w) * s, mh = (rot ? M.w : M.h) * s;
      V = { s, u: s / 4, rot, ox: Math.round((w - mw) / 2), oy: Math.round((h - mh) / 2), w, h, M };
      bg = null; shade = null;
    }
    const toScreen = (qx, qy) => (V.rot ? [V.ox + qy * V.u, V.oy + qx * V.u] : [V.ox + qx * V.u, V.oy + qy * V.u]);
    const toWorld = (x, y) => { const a = (x - V.ox) / V.u, b = (y - V.oy) / V.u; return V.rot ? [b, a] : [a, b]; };
    const world = (g, k) => { k = k || C.k; const u = V.u * k; if (V.rot) g.setTransform(0, u, u, 0, V.ox * k, V.oy * k); else g.setTransform(u, 0, 0, u, V.ox * k, V.oy * k); };
    const screen = g => g.setTransform(C.k, 0, 0, C.k, 0, 0);

    // ---- the floor, drawn once per room and size
    function drawBg() {
      const M = S.M, k = C.k;
      bg = bg || document.createElement('canvas'); bg.width = Math.round(C.w * k); bg.height = Math.round(C.h * k);
      const g = bg.getContext('2d'), dark = K.colors().dark;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = dark ? '#0b1020' : '#1a2135'; g.fillRect(0, 0, bg.width, bg.height);
      world(g);
      const r = K.rng('floor' + M.id);
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        const k2 = y * M.w + x, c = M.rows[y][x], X = x * 4, Y = y * 4;
        if (M.walk[k2] || c === 'b' || c === 'P' || c === 'X') {
          const f = M.walk[k2] ? M.floor[k2] : 0;
          g.fillStyle = FLOORC[f]; g.fillRect(X, Y, 4, 4);
          if (f === 0 || f === 5) {                       // boards
            g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 1; i < 4; i++) g.fillRect(X, Y + i - 0.04, 4, 0.08);
            g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(X + ((x + y) % 2 ? 1.3 : 2.6), Y, 0.08, 4);
            if (f === 5) { g.strokeStyle = 'rgba(30,15,0,0.65)'; g.lineWidth = 0.16; g.beginPath(); g.moveTo(X + 0.6, Y + 1.2); g.lineTo(X + 1.6, Y + 1.7); g.lineTo(X + 2.3, Y + 1.3); g.moveTo(X + 2.2, Y + 2.8); g.lineTo(X + 3.4, Y + 3.2); g.stroke(); g.fillStyle = '#2a1a0a'; [[0.5, 0.5], [3.5, 0.5], [0.5, 3.5], [3.5, 3.5]].forEach(p => { g.beginPath(); g.arc(X + p[0], Y + p[1], 0.13, 0, TAU); g.fill(); }); }
          } else if (f === 1) { g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(X + r() * 4, Y); g.quadraticCurveTo(X + 2, Y + 2, X + r() * 4, Y + 4); g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.15)'; g.strokeRect(X, Y, 4, 4); }
          else if (f === 2) { g.strokeStyle = 'rgba(255,210,120,0.25)'; g.lineWidth = 0.12; g.strokeRect(X + 0.3, Y + 0.3, 3.4, 3.4); }
          else if (f === 3) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(X + 2, Y, 0.1, 4); g.fillRect(X, Y + 2, 4, 0.1); }
          else if (f === 4) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(X + 0.2, Y + 0.2, 3.6, 3.6); }
        }
        if (M.block[k2] && (c === '#' || c === 'A' || c === '=')) {
          g.fillStyle = '#262c40'; g.fillRect(X, Y, 4, 4);
          g.fillStyle = '#39415c'; g.fillRect(X, Y, 4, 0.7);
          if (c === 'A') { g.fillStyle = '#c99a3c'; g.fillRect(X + 0.6, Y + 0.6, 2.8, 2.8); g.fillStyle = K.hues ? ['#3f6e8c', '#8c3f5a', '#4d8c3f'][(x + y) % 3] : '#3f6e8c'; g.fillRect(X + 1, Y + 1, 2, 2); }
          if (c === '=') { g.fillStyle = '#5e86b8'; g.fillRect(X + 0.5, Y + 1.2, 3, 1.6); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X + 0.8, Y + 1.4, 0.8, 0.4); }
        }
        if (c === 'P' || c === 'X') { g.fillStyle = '#d9d2c3'; g.fillRect(X + 0.5, Y + 0.5, 3, 3); g.fillStyle = '#b8b0a0'; g.fillRect(X + 0.5, Y + 2.9, 3, 0.6); if (c === 'P') { g.fillStyle = ['#7aa6c2', '#c27a8f', '#9fc27a', '#c2a77a'][(x * 3 + y) % 4]; g.beginPath(); g.arc(X + 2, Y + 1.8, 0.9, 0, TAU); g.fill(); } }
        if (c === 'b') { g.fillStyle = '#5a3d27'; g.fillRect(X + 0.4, Y + 1.3, 3.2, 1.4); g.fillStyle = '#7a5636'; g.fillRect(X + 0.4, Y + 1.3, 3.2, 0.4); }
      }
      // the way in: a window open in the wall
      const en = S.W.en; g.fillStyle = 'rgba(120,200,255,0.35)'; g.fillRect(en[0] * 4 + 0.5, en[1] * 4 + 0.5, 3, 3);
      // the guards' rounds, faint
      if (P.routes && S.kind === 'heist') S.W.guards.forEach(gd => { const t = gd.tape; g.strokeStyle = 'rgba(255,214,130,0.33)'; g.lineWidth = 0.35; g.setLineDash([0.4, 1.2]); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < t.L; i += 2) i ? g.lineTo(t.x[i], t.y[i]) : g.moveTo(t.x[i], t.y[i]); g.stroke(); g.setLineDash([]); });
    }

    // ---- light: a cone cut by walls (rays), in quarter tiles
    function lightPoly(M, closed, gx, gy, ang, half, range, n) {
      const pts = [gx, gy];
      for (let i = 0; i <= n; i++) {
        const a = ang - half + (2 * half * i) / n, dx = Math.cos(a), dy = Math.sin(a);
        let d = 0.5;
        for (; d < range; d += 0.5) { const tx = Math.floor((gx + dx * d) / 4), ty = Math.floor((gy + dy * d) / 4), kk = ty * M.w + tx; if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h || M.block[kk] || (M.doorAt[kk] >= 0 && closed[M.doorAt[kk]])) break; }
        pts.push(gx + dx * Math.min(d, range), gy + dy * Math.min(d, range));
      }
      return pts;
    }
    const polyPath = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };

    // ---------------------------------------------------------------- the picture loop
    function frame(dt) {
      T += dt;
      if (gen) genStep();
      if (!S) return;
      let still = !!gen;
      if (S.hit > 0) { S.hit -= dt; still = true; }
      else if (S.kind === 'heist' && S.phase === 'play') {
        const R = S.R, slow = R.m > 0 && R.m < R.cap ? (K.still() ? 1 : 0.42) : 1;
        S.acc += dt * 1000 * slow;
        let n = 0; while (S.acc >= TICK && n++ < 3 && S.phase === 'play') { S.acc -= TICK; tick(); }
        hud(); still = true;
      } else if (S.kind === 'record' && (S.phase === 'play' || S.rec.home)) {
        S.acc += dt * 1000 * (S.rec.home ? 3 : 1);
        let n = 0; while (S.acc >= TICK && n++ < 6 && !S.tape) { S.acc -= TICK; recTick(); }
        still = true;
      } else if (S.kind === 'record' && S.tape) { S.pl.t += dt * 10; still = true; }
      else if (S.kind === 'replay' && S.pl.on) {
        const sp = S.pl.slowTo && S.pl.t < S.pl.slowTo ? 0.35 : S.pl.speed;
        S.pl.t = Math.min(S.steps.length - 1, S.pl.t + dt * 10 * sp);
        if (S.pl.t >= S.steps.length - 1) { S.pl.on = false; S.pl.slowTo = 0; }
        still = true;
      }
      if (S.climb && S.climb < 1) { S.climb = Math.min(1, S.climb + dt * 2); still = true; }
      if (shakeT > 0) { shakeT -= dt; still = true; }
      if (fx.length) still = true;
      if (S.kind === 'heist' && (S.phase === 'ready' || S.phase === 'caught' || (S.R.loot && S.phase === 'play'))) still = true;
      if (S.kind === 'record' || S.kind === 'wait' || stick.on) still = true;
      paint(dt);
      if (!still) L.stop();
    }

    function paint(dt) {
      if (!S || !S.M || !C.w) { const g = C.clear(); return g; }
      if (!bg || !V.M || V.M !== S.M) { if (V.M !== S.M) fit(); drawBg(); }
      const g = C.g, M = S.M, k = C.k;
      screen(g); g.clearRect(0, 0, C.w, C.h);
      let sx = 0, sy = 0; if (shakeT > 0 && !K.still()) { sx = (Math.random() - 0.5) * 8 * shakeT / 0.3; sy = (Math.random() - 0.5) * 8 * shakeT / 0.3; }
      g.setTransform(1, 0, 0, 1, sx * k, sy * k); g.drawImage(bg, 0, 0);
      if (S.kind === 'wait') { screen(g); g.fillStyle = 'rgba(5,8,20,0.6)'; g.fillRect(0, 0, C.w, C.h); g.fillStyle = '#fff'; g.font = '600 16px ' + K.colors().font; g.textAlign = 'center'; g.fillText(S.text + '…', C.w / 2, C.h / 2); return; }
      // what is where now (between two ticks)
      const view = now();
      const W = S.W, F2 = view.F, k0 = V.u;
      const wt = gg => { world(gg); if (sx || sy) { const m = gg.getTransform(); gg.setTransform(m.a, m.b, m.c, m.d, m.e + sx * k, m.f + sy * k); } };
      wt(g);
      // doors, lasers, the lever, gems, the gold, the rope
      M.doors.forEach((d, i) => { if (F2 && F2.closed[i]) { g.fillStyle = '#8a5a2b'; g.fillRect(d[0] * 4, d[1] * 4 + 1.4, 4, 1.2); } else { g.fillStyle = 'rgba(138,90,43,0.35)'; g.fillRect(d[0] * 4, d[1] * 4 + 1.7, 0.6, 0.6); g.fillRect(d[0] * 4 + 3.4, d[1] * 4 + 1.7, 0.6, 0.6); } });
      W.lasers.forEach((Lz, i) => { const on = F2 && F2.lasers[i], l = Lz.l; g.strokeStyle = on ? 'rgba(255,40,60,' + (0.75 + 0.25 * Math.sin(T * 30)) + ')' : 'rgba(255,80,90,0.22)'; g.lineWidth = on ? 0.45 : 0.2; g.setLineDash(on ? [] : [0.5, 0.7]); g.beginPath(); g.moveTo(G.center(l[0]), G.center(l[1])); g.lineTo(G.center(l[2]), G.center(l[3])); g.stroke(); g.setLineDash([]); [[l[0], l[1]], [l[2], l[3]]].forEach(p => { g.fillStyle = '#5a1c22'; g.fillRect(p[0] * 4 + 1.4, p[1] * 4 + 1.4, 1.2, 1.2); }); });
      if (W.lever) { const lx = G.center(W.lever[0]), ly = G.center(W.lever[1]), off = view.dark; g.fillStyle = '#3a3f52'; g.fillRect(lx - 1.3, ly - 1.3, 2.6, 2.6); g.strokeStyle = off ? '#7d8597' : '#ffcf4d'; g.lineWidth = 0.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(lx, ly + 0.6); g.lineTo(lx + (off ? 1 : -1), ly - 1.2); g.stroke(); if (!off) { g.fillStyle = 'rgba(255,207,77,' + (0.25 + 0.2 * Math.sin(T * 5)) + ')'; g.beginPath(); g.arc(lx, ly, 2.4, 0, TAU); g.fill(); } }
      W.gems.forEach((gm, i) => {
        if (view.got.indexOf(i) >= 0 || (view.t >= W.gemGone[i])) return;
        const x = G.center(gm[0]), y = G.center(gm[1]), b = Math.sin(T * 3 + i) * 0.25, c = GEMC[i % GEMC.length];
        g.save(); g.translate(x, y + b); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 1.3 - b, 0.9, 0.35, 0, 0, TAU); g.fill();
        g.fillStyle = c; g.beginPath(); g.moveTo(0, -1.3); g.lineTo(1.05, -0.2); g.lineTo(0, 1.1); g.lineTo(-1.05, -0.2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(0, -1.3); g.lineTo(0.4, -0.2); g.lineTo(-0.4, -0.2); g.closePath(); g.fill();
        const tw = (T * 1.3 + i * 0.37) % 2; if (tw < 0.3) { g.fillStyle = '#fff'; const z = Math.sin(tw / 0.3 * Math.PI) * 0.7; g.fillRect(0.6 - z / 2, -1.1, z, 0.12); g.fillRect(0.6 - 0.06, -1.1 - z / 2 + 0.06, 0.12, z); }
        g.restore();
      });
      if (!view.loot) { const x = W.exX, y = W.exY - 0.3, gl = 0.35 + 0.15 * Math.sin(T * 2.5); g.fillStyle = 'rgba(255,211,77,' + gl + ')'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); idol(g, x, y, 1); }
      const ox = G.center(W.out[0]), oy = G.center(W.out[1]);
      if (W.v2) {
        if (view.loot) {
          const p = 0.5 + 0.5 * Math.sin(T * 8); g.strokeStyle = 'rgba(110,255,160,' + (0.5 + 0.4 * p) + ')'; g.lineWidth = 0.5; g.beginPath(); g.arc(ox, oy, 2.2 + p * 0.6, 0, TAU); g.stroke();
          if (S.kind === 'heist' && S.phase === 'play') { const left = Math.max(0, 1 - (S.R.t - S.R.lootT) / W.esc); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.35; g.beginPath(); g.arc(ox, oy, 3.4, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.stroke(); }
          g.strokeStyle = '#e8d6a8'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(ox, oy - 0.2); g.lineTo(ox + Math.sin(T * 2) * 0.3, oy - 3.5); g.stroke(); g.beginPath(); g.arc(ox, oy + 0.4, 0.7, 0, TAU); g.stroke();
        } else { g.strokeStyle = 'rgba(160,220,190,0.45)'; g.lineWidth = 0.22; g.setLineDash([0.5, 0.5]); g.strokeRect(ox - 1.6, oy - 1.6, 3.2, 3.2); g.setLineDash([]); }
      }
      // the ghost of the try before
      if (S.kind === 'heist' && S.ghost && S.phase !== 'won') { g.strokeStyle = 'rgba(190,210,255,0.28)'; g.lineWidth = 0.3; g.setLineDash([0.3, 0.6]); g.beginPath(); for (let i = 0; i < S.ghost.length; i += 4) i ? g.lineTo(S.ghost[i], S.ghost[i + 1]) : g.moveTo(S.ghost[i], S.ghost[i + 1]); g.stroke(); g.setLineDash([]); const n = S.ghost.length; g.fillStyle = 'rgba(255,90,90,0.6)'; g.beginPath(); g.arc(S.ghost[n - 2], S.ghost[n - 1], 0.6, 0, TAU); g.fill(); }
      // ---- darkness with the lights cut out of it, then their warm glow
      shade = shade || document.createElement('canvas');
      if (shade.width !== Math.round(C.w) || shade.height !== Math.round(C.h)) { shade.width = Math.round(C.w); shade.height = Math.round(C.h); }
      const sg = shade.getContext('2d');
      sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, shade.width, shade.height);
      sg.fillStyle = view.dark ? 'rgba(3,5,14,0.72)' : 'rgba(5,8,22,0.5)'; sg.fillRect(0, 0, shade.width, shade.height);
      world(sg, 1); sg.globalCompositeOperation = 'destination-out';
      const lights = [];
      const C2 = S.cone || G.DIFF[1], half = C2.half * Math.PI / 180, rng = C2.range;
      view.gs.forEach(gd => { const p = lightPoly(M, F2 ? F2.closed : [], gd.x, gd.y, gd.a, half, rng, 26); lights.push({ p, x: gd.x, y: gd.y, r: rng, c: '255,200,110', s: 1 }); });
      if (F2) F2.cams.forEach(c => { const p = lightPoly(M, F2.closed, c.x, c.y, c.a * ANG, 16 * Math.PI / 180, 24, 14); lights.push({ p, x: c.x, y: c.y, r: 24, c: '255,90,110', s: 0.75 }); });
      lights.forEach(l => { const gr = sg.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); gr.addColorStop(0, 'rgba(0,0,0,' + l.s + ')'); gr.addColorStop(0.85, 'rgba(0,0,0,' + l.s * 0.85 + ')'); gr.addColorStop(1, 'rgba(0,0,0,0.3)'); sg.fillStyle = gr; polyPath(sg, l.p); sg.fill(); });
      if (F2) W.lamps.forEach((lp, i) => { if (!F2.lamp[i]) return; const x = G.center(lp[0]), y = G.center(lp[1]), gr = sg.createRadialGradient(x, y, 0, x, y, 12); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.beginPath(); sg.arc(x, y, 12, 0, TAU); sg.fill(); });
      if (view.thief) { const gr = sg.createRadialGradient(view.thief.x, view.thief.y, 0, view.thief.x, view.thief.y, 7); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.beginPath(); sg.arc(view.thief.x, view.thief.y, 7, 0, TAU); sg.fill(); }
      g.setTransform(1, 0, 0, 1, sx * k, sy * k); g.drawImage(shade, 0, 0, C.w * k, C.h * k);
      wt(g); g.globalCompositeOperation = 'lighter';
      lights.forEach(l => { const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); gr.addColorStop(0, 'rgba(' + l.c + ',0.42)'); gr.addColorStop(1, 'rgba(' + l.c + ',0.04)'); g.fillStyle = gr; polyPath(g, l.p); g.fill(); });
      g.globalCompositeOperation = 'source-over';
      lights.forEach(l => { g.strokeStyle = 'rgba(' + l.c + ',0.35)'; g.lineWidth = 0.18; polyPath(g, l.p); g.stroke(); });
      if (F2) W.lamps.forEach((lp, i) => { const x = G.center(lp[0]), y = G.center(lp[1]); g.fillStyle = F2.lamp[i] ? '#ffe9a8' : '#555b6e'; g.beginPath(); g.arc(x, y, 0.9, 0, TAU); g.fill(); });
      // ---- the people
      if (F2) F2.cams.forEach(c => { const x = c.x, y = c.y; g.save(); g.translate(x, y); g.rotate(c.a * ANG); g.fillStyle = '#2b3042'; g.fillRect(-1.2, -0.8, 2.2, 1.6); g.fillStyle = '#ff5a6e'; g.beginPath(); g.arc(1.1, 0, 0.45, 0, TAU); g.fill(); g.restore(); });
      W.sleepers.forEach(sl => { const x = G.center(sl[0]), y = G.center(sl[1]); g.fillStyle = '#4a3a2a'; g.fillRect(x - 1.6, y - 1.4, 3.2, 3); person(g, x, y + 0.2, (sl[2] || 16) * ANG, '#3d5a99', 0.92, true); });
      view.dogs.forEach(d => dog(g, d.x, d.y, d.a));
      if (view.rv && !view.rv.gone) person(g, view.rv.x, view.rv.y, view.rv.a * ANG, '#6b6b76', 0.9, false, true);
      view.gs.forEach(gd => person(g, gd.x, gd.y, gd.a, '#3d5a99', 1));
      // how far you are heard: running anywhere, walking on creaky boards
      if (view.thief && S.kind === 'heist' && S.phase === 'play' && S.moving && S.W.v2) { const f = M.floor[G.tileOf(M, S.R.x, S.R.y)], r = S.ran ? [12, 18, 6, 10, 12, 18][f] : f === 5 ? 10 : 0; if (r) { const q = (T * 3) % 1; g.strokeStyle = 'rgba(255,255,255,' + 0.45 * (1 - q) + ')'; g.lineWidth = 0.25; g.beginPath(); g.arc(view.thief.x, view.thief.y, r * (0.6 + 0.4 * q), 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.setLineDash([0.6, 0.6]); g.beginPath(); g.arc(view.thief.x, view.thief.y, r, 0, TAU); g.stroke(); g.setLineDash([]); } }
      if (view.thief) thief(g, view.thief.x, view.thief.y, view.thief.dir, view.loot, view.load, view.m);
      // ---- words and marks in screen space
      screen(g);
      if (view.thief && view.m > 0 && S.phase !== 'won') eye(g, view.thief.x, view.thief.y, view.m / (view.cap || 8));
      W.sleepers.forEach((sl, i) => { const p = toScreen(G.center(sl[0]), G.center(sl[1])), z = (T * 0.8 + i * 0.4) % 1; g.fillStyle = 'rgba(220,230,255,' + (1 - z) + ')'; g.font = '700 ' + Math.round(10 + z * 6) + 'px ' + K.colors().font; g.textAlign = 'center'; g.fillText('z', p[0] + 6 + z * 8, p[1] - 8 - z * 14); });
      if (S.kind === 'heist' && S.phase === 'caught') caughtMark(g, view);
      if (view.loot && S.kind === 'heist' && S.phase === 'play' && !K.still()) { const p = (Math.sin(T * 9) + 1) / 2; const gr = g.createLinearGradient(0, 0, C.w, 0); gr.addColorStop(0, 'rgba(255,40,60,' + 0.28 * p + ')'); gr.addColorStop(0.18, 'rgba(255,40,60,0)'); gr.addColorStop(0.82, 'rgba(60,110,255,0)'); gr.addColorStop(1, 'rgba(60,110,255,' + 0.28 * (1 - p) + ')'); g.fillStyle = gr; g.fillRect(0, 0, C.w, C.h); }
      if (view.m > 0 && S.phase === 'play') { const q = view.m / (view.cap || 8), gr = g.createRadialGradient(C.w / 2, C.h / 2, Math.min(C.w, C.h) * 0.35, C.w / 2, C.h / 2, Math.max(C.w, C.h) * 0.75); gr.addColorStop(0, 'rgba(255,40,40,0)'); gr.addColorStop(1, 'rgba(255,40,40,' + 0.45 * q + ')'); g.fillStyle = gr; g.fillRect(0, 0, C.w, C.h); }
      drawFx(g, dt || 0);
      if (stick.on && stick.mag >= 0 && S.kind !== 'replay') { const R0 = STICK(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(stick.bx, stick.by, R0, 0, TAU); g.stroke(); g.fillStyle = stick.mag === 2 ? 'rgba(255,210,120,0.55)' : 'rgba(255,255,255,0.4)'; const dx = stick.x - stick.bx, dy = stick.y - stick.by, d = Math.hypot(dx, dy), m = Math.min(d, R0 * 1.2); g.beginPath(); g.arc(stick.bx + (d ? dx / d * m : 0), stick.by + (d ? dy / d * m : 0), 14, 0, TAU); g.fill(); }
      if (S.kind === 'replay') replayMarks(g, view);
      if (S.kind === 'record') recordMarks(g, view);
    }
    // what to draw now: between the last tick and this one
    function now() {
      const o = { gs: [], dogs: [], F: null, thief: null, loot: 0, got: [], t: 0, m: 0, cap: 8, dark: 0, load: 0, rv: null };
      if (S.kind === 'heist') {
        const R = S.R, a = S.phase === 'play' ? Math.min(1, S.acc / TICK) : 1, A = S.prev, B = S.cur;
        o.F = R.F; o.t = R.t; o.loot = R.loot; o.got = R.got; o.m = R.m; o.cap = R.cap; o.dark = R.dark; o.load = R.load;
        o.gs = B.gs.map((g, i) => { const p = A.gs[i] || g; return { x: p.x + (g.x - p.x) * a, y: p.y + (g.y - p.y) * a, a: lerpA(p.a * ANG, g.a * ANG, a) }; });
        o.dogs = B.dogs.map((g, i) => { const p = A.dogs[i] || g; return { x: p.x + (g.x - p.x) * a, y: p.y + (g.y - p.y) * a, a: Math.atan2(g.y - p.y, g.x - p.x) }; });
        if (B.rv) o.rv = B.rv;
        let x = A.x + (B.x - A.x) * a, y = A.y + (B.y - A.y) * a;
        if (S.climb) { const c = S.climb; o.thief = { x: x, y: y - c * 3, dir: -Math.PI / 2, s: 1 - c }; if (c >= 1) o.thief = null; }
        else { const mv = B.x !== A.x || B.y !== A.y; if (mv) S.dir = Math.atan2(B.y - A.y, B.x - A.x); o.thief = { x, y, dir: S.dir == null ? -Math.PI / 2 : S.dir }; }
      } else if (S.kind === 'replay') {
        const i = Math.floor(S.pl.t), a = S.pl.t - i, A = S.steps[i], B = S.steps[Math.min(S.steps.length - 1, i + 1)];
        o.F = B.F; o.t = i; o.loot = A.loot; o.m = A.m; o.cap = A.cap || 8; o.got = [...Array(A.got).keys()];
        o.gs = B.F.gs.map((g, j) => { const p = A.F.gs[j] || g; return { x: p.x + (g.x - p.x) * a, y: p.y + (g.y - p.y) * a, a: lerpA(p.a * ANG, g.a * ANG, a) }; });
        o.thief = { x: A.x + (B.x - A.x) * a, y: A.y + (B.y - A.y) * a, dir: Math.atan2(B.y - A.y, B.x - A.x) || 0 };
      } else if (S.kind === 'record') {
        if (S.tape) { const L2 = S.tape.L, i = Math.floor(S.pl.t) % L2, j = (i + 1) % L2, a = S.pl.t % 1, T2 = S.tape; o.gs = [{ x: T2.x[i] + (T2.x[j] - T2.x[i]) * a, y: T2.y[i] + (T2.y[j] - T2.y[i]) * a, a: lerpA(T2.a[i] * ANG, T2.a[j] * ANG, a) }]; }
        else { const a = S.phase === 'play' || S.rec.home ? Math.min(1, S.acc / TICK) : 1, A = S.prevG, B = S.curG; o.gs = [{ x: A.x + (B.x - A.x) * a, y: A.y + (B.y - A.y) * a, a: lerpA(A.a * ANG, B.a * ANG, a) }]; }
        o.F = { closed: new Uint8Array(S.M.doors.length), lasers: [], cams: [], lamp: S.M.lamps.map(l => l[2]) };
      }
      return o;
    }
    // ---- figures, in quarter tiles
    function person(g, x, y, a, coat, sc, asleep, rival) {
      const bob = asleep ? 0 : Math.sin(T * 9 + x) * 0.08;
      g.save(); g.translate(x, y); g.rotate(a); g.scale(sc * 1.25, sc * 1.25);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0.2, 0.3, 1.7, 1.5, 0, 0, TAU); g.fill();
      g.fillStyle = coat; g.beginPath(); g.ellipse(0, 0, 1.25 + bob, 1.55, 0, 0, TAU); g.fill();
      g.fillStyle = rival ? '#c94d4d' : '#24365f'; if (rival) { g.fillRect(-0.4, -1.4, 0.8, 2.8); }
      g.fillStyle = '#e0b48c'; g.beginPath(); g.arc(0.25, 0, 0.75, 0, TAU); g.fill();
      if (!rival) { g.fillStyle = '#1b2440'; g.beginPath(); g.arc(0.15, 0, 0.78, Math.PI * 0.5, Math.PI * 1.5); g.fill(); g.fillRect(0.6, -0.25, 0.35, 0.5); }
      else { g.fillStyle = '#222'; g.fillRect(0.2, -0.75, 0.35, 1.5); }
      if (!asleep && !rival) { g.fillStyle = '#c9c9c9'; g.fillRect(1.0, 0.6, 1.0, 0.45); g.fillStyle = '#fff4c8'; g.fillRect(1.9, 0.55, 0.25, 0.55); }
      g.restore();
    }
    function dog(g, x, y, a) {
      g.save(); g.translate(x, y); g.rotate(a || 0);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0.2, 0.2, 1.5, 0.9, 0, 0, TAU); g.fill();
      g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(0, 0, 1.4, 0.75, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(1.3, 0, 0.6, 0, TAU); g.fill(); g.fillStyle = '#5a3a20'; g.beginPath(); g.ellipse(1.2, -0.55, 0.35, 0.2, 0.4, 0, TAU); g.ellipse(1.2, 0.55, 0.35, 0.2, -0.4, 0, TAU); g.fill();
      g.strokeStyle = '#8a5a34'; g.lineWidth = 0.25; g.beginPath(); g.moveTo(-1.3, 0); g.lineTo(-2 , Math.sin(T * 14) * 0.5); g.stroke();
      g.fillStyle = '#111'; g.beginPath(); g.arc(1.85, 0, 0.14, 0, TAU); g.fill();
      g.restore();
    }
    function idol(g, x, y, s) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.fillStyle = '#f2c230'; g.beginPath(); g.arc(0, -0.9, 0.62, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-0.85, 1.2); g.lineTo(0.85, 1.2); g.lineTo(0.45, -0.35); g.lineTo(-0.45, -0.35); g.closePath(); g.fill();
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(-0.2, -1.05, 0.18, 0, TAU); g.fill();
      g.fillStyle = '#a77d12'; g.fillRect(-0.3, -0.95, 0.15, 0.12); g.fillRect(0.15, -0.95, 0.15, 0.12);
      g.restore();
    }
    function thief(g, x, y, a, loot, load, m) {
      const st = stick.on && stick.mag ? 1 : 0, sq = 1 + (st ? 0.06 * Math.sin(T * 18) : 0);
      g.save(); g.translate(x, y); g.scale(1.25, 1.25);
      // a rim so it is never lost in the dark
      g.fillStyle = 'rgba(160,230,255,0.22)'; g.beginPath(); g.arc(0, 0, 2.1, 0, TAU); g.fill();
      g.rotate(a);
      g.scale(sq, 2 - sq);
      const bag = 0.6 + Math.min(0.9, (load || 0) * 0.15);
      g.fillStyle = '#6a5640'; g.beginPath(); g.arc(-1.2, 0, bag, 0, TAU); g.fill();
      if (loot) { g.save(); g.translate(-1.3, -0.1); g.rotate(-a); idol(g, 0, 0, 0.55); g.restore(); }
      g.fillStyle = '#20232e'; g.beginPath(); g.ellipse(0, 0, 1.15, 1.35, 0, 0, TAU); g.fill();
      g.strokeStyle = '#9fe3ff'; g.lineWidth = 0.18; g.stroke();
      g.fillStyle = '#2d3140'; g.beginPath(); g.arc(0.25, 0, 0.72, 0, TAU); g.fill();
      g.fillStyle = '#f4f4f4'; g.fillRect(0.55, -0.45, 0.22, 0.28); g.fillRect(0.55, 0.17, 0.22, 0.28);
      g.restore();
    }
    function eye(g, qx, qy, f) {
      const p = toScreen(qx, qy), x = p[0], y = p[1] - V.s * 0.95 - 6, w = 13, h = 8 * Math.min(1, 0.4 + f), beat = 1 + 0.08 * Math.sin(T * 20);
      g.save(); g.translate(x, y); g.scale(beat, beat);
      g.fillStyle = 'rgba(10,10,20,0.75)'; g.beginPath(); g.ellipse(0, 0, w + 3, h + 3, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.clip(); g.fillStyle = '#ff3b3b'; g.fillRect(-w, h - 2 * h * Math.min(1, f), 2 * w, 2 * h * Math.min(1, f)); g.restore();
      g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 3.2, 0, TAU); g.fill();
      g.restore();
    }
    function caughtMark(g, view) {
      const R = S.R, why = R.out ? R.out.why : 1;
      // the guard who saw it, or the thing: a "!" over it
      let who = null, bd = 1e9; view.gs.forEach(gd => { const d = (gd.x - R.x) ** 2 + (gd.y - R.y) ** 2; if (d < bd) { bd = d; who = gd; } });
      if (why === 3 && view.F && view.F.cams[0]) { const c = view.F.cams[0]; who = { x: c.x, y: c.y }; }
      if (why === 17 && S.W.sleepers[0]) who = { x: G.center(S.W.sleepers[0][0]), y: G.center(S.W.sleepers[0][1]) };
      const pop = Math.min(1, (T - S.endT) * 6);
      if (who) { const p = toScreen(who.x, who.y); g.fillStyle = '#ffd34d'; g.strokeStyle = '#3a1d00'; g.lineWidth = 3; g.font = '900 ' + Math.round(26 * pop) + 'px ' + K.colors().font; g.textAlign = 'center'; g.strokeText('!', p[0], p[1] - V.s * 0.9); g.fillText('!', p[0], p[1] - V.s * 0.9); }
      const t = G.WHY[why] || 'Caught', y = C.h - 26;
      g.font = '700 15px ' + K.colors().font; g.textAlign = 'center';
      const w = Math.max(g.measureText(t).width, g.measureText('Tap to try again').width) + 36;
      g.fillStyle = 'rgba(12,14,26,0.86)'; K.rr(g, C.w / 2 - w / 2, y - 40, w, 52, 12); g.fill();
      g.fillStyle = '#ff8a8a'; g.fillText(t, C.w / 2, y - 18); g.fillStyle = '#fff'; g.font = '600 13px ' + K.colors().font; g.fillText(F.touch ? 'Tap to try again' : 'Click or press Space to try again', C.w / 2, y + 2);
    }
    function replayMarks(g, view) {
      const i = Math.floor(S.pl.t), n = S.steps.length - 1;
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(16, C.h - 14, C.w - 32, 4);
      g.fillStyle = '#ffd34d'; g.fillRect(16, C.h - 14, (C.w - 32) * (S.pl.t / Math.max(1, n)), 4);
      g.fillStyle = '#ff6b6b'; g.fillRect(16 + (C.w - 32) * (S.pl.close / Math.max(1, n)) - 1, C.h - 18, 3, 12);
      if (!S.pl.on && i >= n) { g.font = '700 15px ' + K.colors().font; g.textAlign = 'center'; g.fillStyle = 'rgba(12,14,26,0.86)'; const w = g.measureText(S.title).width + 36; K.rr(g, C.w / 2 - w / 2, C.h - 64, w, 36, 10); g.fill(); g.fillStyle = S.R.out && S.R.out.won ? '#8dffb0' : '#ff8a8a'; g.fillText(S.title, C.w / 2, C.h - 41); }
      if (S.pl.slowTo && S.pl.t < S.pl.slowTo) { g.font = '700 14px ' + K.colors().font; g.textAlign = 'center'; g.fillStyle = '#ffd34d'; g.fillText('Closest moment', C.w / 2, 24); }
    }
    function recordMarks(g, view) {
      const r = S.rec;
      if (!S.tape && r.aim && T - r.aimT < 1.6) { const p = toScreen(r.aim[0], r.aim[1]); g.strokeStyle = 'rgba(255,214,130,' + (1 - (T - r.aimT) / 1.6) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 10, 0, TAU); g.stroke(); }
      if (!S.tape && r.X.length > 1) { world(g); g.strokeStyle = 'rgba(255,214,130,0.45)'; g.lineWidth = 0.35; g.setLineDash([0.4, 0.8]); g.beginPath(); for (let i = 0; i < r.X.length; i += 2) i ? g.lineTo(r.X[i], r.Y[i]) : g.moveTo(r.X[i], r.Y[i]); g.stroke(); g.setLineDash([]); screen(g); }
      if (!S.tape && !r.home && S.phase === 'play') { const left = Math.max(0, 1 - r.t / LIMIT), p = toScreen(r.x, r.y); g.strokeStyle = left < 0.25 ? '#ff6b6b' : 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(p[0], p[1], V.s * 0.75, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.stroke(); }
      if (S.phase === 'think') { g.font = '700 15px ' + K.colors().font; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('A thief is looking for a way…', C.w / 2, 28); }
    }
    // ---- little things that fly
    function fly(qx, qy, color, big) {
      if (K.still()) return;
      const p = toScreen(qx, qy), st = F.q(big ? '.nw-s1' : '.nw-s2'), r1 = st.getBoundingClientRect(), r0 = C.el.getBoundingClientRect();
      fx.push({ k: 'fly', x0: p[0], y0: p[1], x1: r1.left + r1.width / 2 - r0.left, y1: r1.top + r1.height / 2 - r0.top, t: 0, d: 0.55, c: color, big });
      for (let i = 0; i < 8; i++) fx.push({ k: 'spark', x: p[0], y: p[1], vx: Math.cos(i / 8 * TAU) * 70, vy: Math.sin(i / 8 * TAU) * 70, t: 0, d: 0.35, c: color });
      L.start();
    }
    function puff(qx, qy, n) { if (K.still()) return; const p = toScreen(qx, qy); for (let i = 0; i < n; i++) fx.push({ k: 'dust', x: p[0] + (Math.random() - 0.5) * 6, y: p[1] + (Math.random() - 0.5) * 6, t: 0, d: 0.4, r: 3 + Math.random() * 3 }); }
    function fxRing(qx, qy) { const p = toScreen(qx, qy); fx.push({ k: 'ring', x: p[0], y: p[1], t: 0, d: 0.4 }); F.play('tap'); }
    function drawFx(g, dt) {
      fx = fx.filter(f => (f.t += dt) < f.d);
      fx.forEach(f => {
        const q = f.t / f.d;
        if (f.k === 'fly') { const e = q * q, x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(q * Math.PI) * 40; g.fillStyle = f.c; g.globalAlpha = 1 - q * 0.3; g.beginPath(); g.arc(x, y, f.big ? 9 : 6, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '800 13px ' + K.colors().font; g.textAlign = 'center'; if (!f.big) g.fillText('+1', x, y - 10); g.globalAlpha = 1; if (f.t + dt >= f.d) { const el = F.q(f.big ? '.nw-s1' : '.nw-s2'); el.classList.remove('nw-pop'); void el.offsetWidth; el.classList.add('nw-pop'); } }
        else if (f.k === 'spark') { g.fillStyle = f.c; g.globalAlpha = 1 - q; g.fillRect(f.x + f.vx * f.t - 1.5, f.y + f.vy * f.t - 1.5, 3, 3); g.globalAlpha = 1; }
        else if (f.k === 'dust') { g.fillStyle = 'rgba(200,190,170,' + 0.5 * (1 - q) + ')'; g.beginPath(); g.arc(f.x, f.y - q * 4, f.r * (1 + q), 0, TAU); g.fill(); }
        else if (f.k === 'ring') { g.strokeStyle = 'rgba(255,214,130,' + (1 - q) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 6 + q * 18, 0, TAU); g.stroke(); }
      });
    }

    F.peek = () => ({ S, P, D: D.state, V, G, stick, go: startJob, deep: startDeep, daily: startDaily, record: startRecord, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(), p = toScreen(x, y); return [r.left + p[0], r.top + p[1]]; } });

    // ---------------------------------------------------------------- go: a link, or the job where it was left
    loadAll().then(() => {
      if (!F.open) return;
      ready = true;
      if (fromLink()) return;
      const st = D.state, reach = G.reach(st);
      let at = P.at && G.jobById(P.at) && G.jobIndex(P.at) < reach ? P.at : '';
      if (!at) { const j = G.data.jobs.find((x, i) => i < reach && !(st.jobs[x.id] && st.jobs[x.id].s)); at = j ? j.id : G.data.jobs[reach - 1].id; }
      startJob(at);
    }).catch(e => { console.warn(e); stage.append(K.el('p', { class: 'ck-empty' }, 'Night Watch could not load its museum.')); });
  }

  Cade.registerWidget({
    name: 'Night Watch',
    description: 'Sneak past flashlights, grab the gold and run for the rope; or walk a guard’s round and send it to a friend to steal against',
    icon: '🔦',
    tags: 'game,stealth,heist,museum,thief,guard,flashlight,multiplayer,friends,link,replay,daily,endless,arcade',
    open
  });
})();
