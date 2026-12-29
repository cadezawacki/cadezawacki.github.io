/* Tilt Maze — a steel ball rolls through a labyrinth when the phone is tilted (or a finger drags a
 * virtual tilt, or the arrow keys do). Holes near the way, later doors that a button opens. Levels
 * without end from their number; each one is played through by a simple controller in the tests.
 * Levels, physics and the controller need no page: node txt/widgets/tiltmaze/tiltmaze.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // A level. Cells are 1 × 1; walls lie on their edges, a little thick.
  //   hw[y * cols + x]: the wall on line y above cell (x, y) (y = 0 … rows)
  //   vw[y * (cols + 1) + x]: the wall on line x left of cell (x, y) (x = 0 … cols)
  // =========================================================================
  const BALL = 0.27, THICK = 0.07, HOLE = 0.33, DT = 1 / 240, GRAV = 17, VMAX = 8.5, ROLL = 0.9, BOUNCE = 0.32;
  const sizeOf = n => { const c = Math.min(13, 4 + Math.floor((n - 1) / 2)); return [c, Math.min(21, Math.round(c * 1.5) + (n % 3 === 0 ? 1 : 0))]; };

  function level(n) {
    n = Math.max(1, n | 0);
    const r = K.rng('tiltmaze:' + n), [cols, rows] = sizeOf(n), N = cols * rows;
    const hw = new Uint8Array((rows + 1) * cols).fill(1), vw = new Uint8Array(rows * (cols + 1)).fill(1);
    const id = (x, y) => y * cols + x, xy = i => [i % cols, Math.floor(i / cols)];
    // the edge between neighbors a and b → ['h' | 'v', index]
    const edge = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return ay === by ? ['v', ay * (cols + 1) + Math.max(ax, bx)] : ['h', Math.max(ay, by) * cols + ax]; };
    const setE = (e, v) => { (e[0] === 'h' ? hw : vw)[e[1]] = v; };
    const near = i => { const [x, y] = xy(i), o = []; if (x > 0) o.push(i - 1); if (x < cols - 1) o.push(i + 1); if (y > 0) o.push(i - cols); if (y < rows - 1) o.push(i + cols); return o; };
    const open = (a, b, doors) => { const e = edge(a, b); return !(e[0] === 'h' ? hw : vw)[e[1]] && !(doors && doors.has(e[0] + e[1])); };
    // a perfect maze: depth first, now and then from an older cell, so that the ways vary
    const seen = new Uint8Array(N), stack = [0]; seen[0] = 1;
    while (stack.length) {
      const k = r() < 0.15 ? r.int(stack.length) : stack.length - 1, c = stack[k], next = near(c).filter(j => !seen[j]);
      if (!next.length) { stack.splice(k, 1); continue; }
      const j = r.pick(next); setE(edge(c, j), 0); seen[j] = 1; stack.push(j);
    }
    const bfs = (from, doors) => { const d = new Int32Array(N).fill(-1), up = new Int32Array(N).fill(-1), q = [from]; d[from] = 0; for (let h = 0; h < q.length; h++) { const c = q[h]; near(c).forEach(j => { if (d[j] < 0 && open(c, j, doors)) { d[j] = d[c] + 1; up[j] = c; q.push(j); } }); } return { d, up }; };
    const way = (b, to) => { const o = []; for (let c = to; c >= 0; c = b.up[c]) o.push(c); return o.reverse(); };
    // the start in a corner, the goal as far as it gets
    const start = r() < 0.5 ? 0 : id(cols - 1, 0);
    const b0 = bfs(start); let goal = start; for (let i = 0; i < N; i++) if (b0.d[i] > b0.d[goal]) goal = i;
    const path = way(b0, goal), onPath = new Set(path);
    // doors on the way, each opened by a button in a side way before it
    const doors = [], doorSet = new Set(), want = n >= 9 ? Math.min(3, 1 + Math.floor((n - 9) / 7)) : 0;
    const used = new Set(path);
    for (let k = 0; k < want; k++) {
      const at = Math.floor(path.length * (k + 1) / (want + 1.4));
      if (at < 3 || at > path.length - 3) continue;
      const e = edge(path[at], path[at + 1]), before = new Set(path.slice(0, at + 1));
      // a dead end off the way, before the door, as far from the way as possible
      const lim = new Set(doorSet); lim.add(e[0] + e[1]);
      const reach = bfs(start, lim);
      let best = -1, far = 0;
      for (let i = 0; i < N; i++) {
        if (reach.d[i] < 0 || used.has(i)) continue;
        let toWay = 0; for (let c = i; c >= 0 && !before.has(c); c = reach.up[c]) toWay++;
        if (toWay >= 2 && toWay + r() > far) { far = toWay + r(); best = i; }
      }
      if (best < 0) continue;
      for (let c = best; c >= 0 && !before.has(c); c = reach.up[c]) used.add(c);    // the way to the button stays free
      doors.push({ e: e[0], i: e[1], b: xy(best), at }); doorSet.add(e[0] + e[1]);
    }
    // a few loops, never around a door: only between cells on the same side of all doors
    const side = new Int32Array(N).fill(-1);
    { let lab = 0; for (let i = 0; i < N; i++) if (side[i] < 0) { const q = [i]; side[i] = lab; for (let h = 0; h < q.length; h++) near(q[h]).forEach(j => { if (side[j] < 0 && open(q[h], j, doorSet)) { side[j] = lab; q.push(j); } }); lab++; } }
    const loops = Math.floor(N * (n < 4 ? 0.02 : 0.05));
    for (let k = 0, tries = 0; k < loops && tries < 400; tries++) {
      const a = r.int(N), nb = near(a), b = nb[r.int(nb.length)];
      if (open(a, b) || side[a] !== side[b]) continue;
      setE(edge(a, b), 0); k++;
    }
    // the way through, with the detours to the buttons (as the ball must roll it)
    const route = [];
    { let from = start; const shut = new Set(doorSet);
      doors.forEach(d => { const b = bfs(from, shut), to = id(d.b[0], d.b[1]); route.push(...way(b, to).slice(route.length ? 1 : 0)); from = to; shut.delete(d.e + d.i); });
      route.push(...way(bfs(from, shut), goal).slice(route.length ? 1 : 0)); }
    const need = new Set(route);
    // holes: beside the way, never on it, never where the ball must go
    const holes = [], wantH = n < 4 ? 0 : Math.min(Math.floor(N * 0.16), Math.round((n - 2) * 1.4));
    const cand = [];
    for (let i = 0; i < N; i++) {
      if (need.has(i) || used.has(i) || i === start || i === goal) continue;
      const by = near(i).filter(j => open(i, j) && need.has(j)).length;       // opens onto the way
      cand.push([i, by * 2 + r()]);
    }
    cand.sort((a, b) => b[1] - a[1]);
    cand.slice(0, wantH).forEach(c => holes.push(xy(c[0])));
    // checkpoints along long ways: every 22 cells of the route
    const flags = []; for (let k = 22; k < route.length - 6; k += 22) flags.push(xy(route[k]));
    const len = route.length;
    return { n, cols, rows, hw, vw, start: xy(start), goal: xy(goal), holes, doors, flags, route: route.map(xy), par: Math.round((len * 0.62 + 2.5 + doors.length * 1.5) * 10) / 10 };
  }

  // =========================================================================
  // The ball. W = { L, x, y, vx, vy, open: doors opened, cp: checkpoint, falls, t, mode: roll | fall | won, ft }
  // =========================================================================
  function world(L) {
    return { L, x: L.start[0] + 0.5, y: L.start[1] + 0.5, vx: 0, vy: 0, open: L.doors.map(() => false), cp: [L.start[0] + 0.5, L.start[1] + 0.5], flag: -1, falls: 0, t: 0, mode: 'roll', ft: 0, ev: [] };
  }
  // the walls near (x, y) as boxes [x0, y0, x1, y1]
  function walls(W, x, y) {
    const L = W.L, o = [], cx = Math.floor(x), cy = Math.floor(y);
    const shut = (k, i) => W.L.doors.some((d, j) => !W.open[j] && d.e === k && d.i === i);
    for (let yy = cy - 1; yy <= cy + 2; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
      if (xx < 0 || xx >= L.cols || yy < 0 || yy > L.rows) continue;
      const i = yy * L.cols + xx; if (L.hw[i] || shut('h', i)) o.push([xx - THICK, yy - THICK, xx + 1 + THICK, yy + THICK]);
    }
    for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 2; xx++) {
      if (xx < 0 || xx > L.cols || yy < 0 || yy >= L.rows) continue;
      const i = yy * (L.cols + 1) + xx; if (L.vw[i] || shut('v', i)) o.push([xx - THICK, yy - THICK, xx + THICK, yy + 1 + THICK]);
    }
    return o;
  }
  // One fixed step with the tilt (ax, ay), each -1 … 1. → events { k: 'hit' | 'fall' | 'back' | 'button' | 'flag' | 'won', s }
  function step(W, ax, ay) {
    const ev = W.ev = [], L = W.L;
    if (W.mode === 'won') return ev;
    if (W.mode === 'fall') {
      W.ft += DT;
      if (W.ft >= 0.42) { W.mode = 'roll'; W.x = W.cp[0]; W.y = W.cp[1]; W.vx = W.vy = 0; W.ft = 0; ev.push({ k: 'back' }); }
      return ev;
    }
    W.t += DT;
    const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; }
    let fx = ax * GRAV, fy = ay * GRAV;
    // the rim of a hole draws the ball in
    for (const h of L.holes) { const dx = h[0] + 0.5 - W.x, dy = h[1] + 0.5 - W.y, d = Math.hypot(dx, dy); if (d < HOLE + BALL * 0.9 && d > 1e-6) { fx += dx / d * 7; fy += dy / d * 7; } }
    W.vx += fx * DT; W.vy += fy * DT;
    const f = 1 - ROLL * DT; W.vx *= f; W.vy *= f;
    const v = Math.hypot(W.vx, W.vy); if (v > VMAX) { W.vx *= VMAX / v; W.vy *= VMAX / v; }
    W.x += W.vx * DT; W.y += W.vy * DT;
    // the walls: pushed out of every box it touches, a soft knock
    let hit = 0;
    for (let pass = 0; pass < 2; pass++) for (const b of walls(W, W.x, W.y)) {
      const cx = K.clamp(W.x, b[0], b[2]), cy = K.clamp(W.y, b[1], b[3]);
      let dx = W.x - cx, dy = W.y - cy, d = Math.hypot(dx, dy);
      if (d >= BALL) continue;
      if (d < 1e-9) { const l = W.x - b[0], rr = b[2] - W.x, t = W.y - b[1], bt = b[3] - W.y, s = Math.min(l, rr, t, bt); dx = s === l ? -1 : s === rr ? 1 : 0; dy = s === t ? -1 : s === bt ? 1 : 0; d = 0; }
      else { dx /= d; dy /= d; }
      W.x += dx * (BALL - d); W.y += dy * (BALL - d);
      const vn = W.vx * dx + W.vy * dy;
      if (vn < 0) { W.vx -= (1 + BOUNCE) * vn * dx; W.vy -= (1 + BOUNCE) * vn * dy; W.vx *= 0.985; W.vy *= 0.985; hit = Math.max(hit, -vn); }
    }
    if (hit > 0.6) ev.push({ k: 'hit', s: hit });
    // never out of the box, whatever happens
    W.x = K.clamp(W.x, BALL + THICK, L.cols - BALL - THICK); W.y = K.clamp(W.y, BALL + THICK, L.rows - BALL - THICK);
    for (const h of L.holes) if (Math.hypot(h[0] + 0.5 - W.x, h[1] + 0.5 - W.y) < HOLE) { W.mode = 'fall'; W.ft = 0; W.falls++; W.hole = h; ev.push({ k: 'fall' }); return ev; }
    L.doors.forEach((d, j) => { if (!W.open[j] && Math.hypot(d.b[0] + 0.5 - W.x, d.b[1] + 0.5 - W.y) < 0.4) { W.open[j] = true; W.cp = [d.b[0] + 0.5, d.b[1] + 0.5]; ev.push({ k: 'button', i: j }); } });
    L.flags.forEach((g, j) => { if (j > W.flag && Math.hypot(g[0] + 0.5 - W.x, g[1] + 0.5 - W.y) < 0.45) { W.flag = j; W.cp = [g[0] + 0.5, g[1] + 0.5]; ev.push({ k: 'flag', i: j }); } });
    if (Math.hypot(L.goal[0] + 0.5 - W.x, L.goal[1] + 0.5 - W.y) < 0.3) { W.mode = 'won'; W.vx = W.vy = 0; ev.push({ k: 'won' }); }
    return ev;
  }

  // A simple controller: tilts toward the next cell of the route, braking as it comes (for the tests)
  function drive(W, at) {
    const R = W.L.route;
    while (at < R.length - 1 && Math.hypot(R[at][0] + 0.5 - W.x, R[at][1] + 0.5 - W.y) < 0.32) at++;
    const t = R[at], dx = t[0] + 0.5 - W.x, dy = t[1] + 0.5 - W.y;
    return { at, ax: K.clamp(dx * 2.2 - W.vx * 0.55, -1, 1), ay: K.clamp(dy * 2.2 - W.vy * 0.55, -1, 1) };
  }
  function autoplay(L, most) {
    const W = world(L); let at = 0;
    for (let i = 0; i < (most || 120) / DT; i++) { const c = drive(W, at); at = c.at; step(W, c.ax, c.ay); if (W.mode === 'won') break; }
    return W;
  }

  const stars = (t, falls, par) => (!falls && t <= par ? 3 : falls <= 2 && t <= par * 2 ? 2 : 1);
  // What is kept on all devices: the level reached, and per level [best ms, fewest falls, stars]
  function clean(raw) {
    const o = { at: K.clamp(Math.floor(+raw.at) || 1, 1, 99999), best: {} };
    Object.keys(raw.best || {}).forEach(n => { const b = raw.best[n]; if (/^\d+$/.test(n) && +n > 0 && Array.isArray(b) && b[0] > 0) o.best[n] = [Math.round(+b[0]), Math.max(0, Math.floor(+b[1] || 0)), K.clamp(Math.floor(+b[2]) || 1, 1, 3)]; });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), best: Object.assign({}, a.best) };
    Object.keys(b.best).forEach(n => { const x = o.best[n], y = b.best[n]; o.best[n] = x ? [Math.min(x[0], y[0]), Math.min(x[1], y[1]), Math.max(x[2], y[2])] : y.slice(); });
    return o;
  }
  // The ball of the level at hand, from anything
  function cleanRun(raw, L) {
    if (!raw || typeof raw !== 'object' || raw.n !== L.n) return null;
    const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? K.clamp(v, a, b) : d);
    const W = world(L);
    W.x = num(raw.x, BALL, L.cols - BALL, W.x); W.y = num(raw.y, BALL, L.rows - BALL, W.y);
    W.falls = Math.floor(num(raw.falls, 0, 9999, 0)); W.t = num(raw.t, 0, 86400, 0); W.flag = Math.floor(num(raw.flag, -1, L.flags.length - 1, -1));
    if (Array.isArray(raw.open)) W.open = L.doors.map((d, i) => !!raw.open[i]);
    if (Array.isArray(raw.cp)) W.cp = [num(raw.cp[0], 0.5, L.cols - 0.5, W.cp[0]), num(raw.cp[1], 0.5, L.rows - 0.5, W.cp[1])];
    // a ball inside a wall goes back to its checkpoint
    if (walls(W, W.x, W.y).some(b => Math.hypot(W.x - K.clamp(W.x, b[0], b[2]), W.y - K.clamp(W.y, b[1], b[3])) < BALL - 0.02)) { W.x = W.cp[0]; W.y = W.cp[1]; }
    return W;
  }

  const Game = { BALL, THICK, HOLE, DT, VMAX, sizeOf, level, world, walls, step, drive, autoplay, stars, clean, merge, cleanRun };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('tiltmaze.css');
  const ID = 'tiltmaze';
  function open() {
    const F = K.panel({
      id: ID, title: '🌀 Tilt Maze', game: true, sound: true, size: [440, 700],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k">Level</span><b class="ck-v" data-v="n"></b></div>
          <div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v" data-v="t"></b></div>
          <div class="ck-stat"><span class="ck-k">Falls</span><b class="ck-v" data-v="f"></b></div>
        </div>
        <div class="ck-stage ck-hold"><div class="tm-board"><canvas role="img" aria-label="Maze"></canvas></div><i class="tm-stick" hidden><b></b></i></div>
        <div class="ck-bar">
          <button class="ck-tool tm-tilt" data-act="tilt"><span class="tm-bubble"><i></i></span><span class="tm-lbl">Tilt the phone</span></button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}Restart</button>
          <button class="ck-tool" data-act="levels">${K.icon('grid')}Levels</button>
        </div>`,
      more: () => [{ label: 'Skip this level', icon: 'next', off: G.n >= D.state.at, run: () => startLevel(G.n + 1) }].concat(tilt.on ? [{ label: 'Stop tilting', icon: 'hand', run: () => { tilt.on = false; P.set('tilt', 0); bar(); } }] : []),
      help: `<p>Roll the ball to the <b>ring</b>. Keep it out of the holes.</p>
        <p><b>Tilt the phone</b> to roll it, or put a finger anywhere on the board and drag the way it should go.</p>
        <p>Tap the <b>Level</b> bubble to take how you hold the phone now as flat.</p>
        <p>A <b>button</b> on the floor opens the striped door. Falling puts the ball back at the last button or flag.</p>
        <p><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> roll &nbsp; <kbd>R</kbd> restart &nbsp; <kbd>L</kbd> levels</p>`,
      layout, save, keys, pause: () => { held = {}; }, resume: () => { last = 0; L.start(); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { run: null, n: 0, tilt: 0 });
    const C = F.canvas(F.q('canvas')), board = F.q('.tm-board'), stage = F.q('.ck-stage'), stick = F.q('.tm-stick'), L = F.loop(frame, false);
    const layers = { floor: document.createElement('canvas'), shade: document.createElement('canvas'), walls: document.createElement('canvas') };
    let G = null, Wd = null;                         // G: { n, L } the level; Wd: the ball's world
    let cell = 40, cam = { x: 0, y: 0 }, view = { w: 0, h: 0, scroll: false }, acc = 0, last = 0, held = {}, started = false;
    let pull = { x: 0, y: 0 }, lean = { x: 0, y: 0 }, finger = null, roll = 0, pop = 0, doorAnim = [];
    const tilt = { on: false, b0: 0, g0: 0, b: 0, g: 0, got: false, raw: null };

    // ---- a level
    function setUp(n, was) {
      const Lv = level(n);
      G = { n, L: Lv }; Wd = (was && cleanRun(was, Lv)) || world(Lv); started = Wd.t > 0;
      doorAnim = Lv.doors.map((d, i) => (Wd.open[i] ? 1 : 0)); cam = null; pop = 0;
      F.unsheet(); layout(); hud(); draw();
      if (n <= 2 && !Wd.t) F.coach(F.touch ? (tilt.on ? 'Tilt the phone to roll the ball to the ring' : 'Drag on the board to roll the ball to the ring') : 'Arrow keys roll the ball to the ring'); else F.coach.done();
      F.say('Level ' + n + '. ' + Lv.cols + ' by ' + Lv.rows + (Lv.holes.length ? ', ' + K.plural(Lv.holes.length, 'hole') : '') + (Lv.doors.length ? ', ' + K.plural(Lv.doors.length, 'door') : ''));
    }
    function startLevel(n) { if (n > D.state.at) { D.state.at = n; D.save(); } setUp(n); save(); }
    function save() { if (G && Wd && Wd.mode !== 'won') P.set('run', { n: G.n, x: Wd.x, y: Wd.y, t: Wd.t, falls: Wd.falls, open: Wd.open, cp: Wd.cp, flag: Wd.flag }); P.set('n', G.n); }
    function hud() {
      F.q('[data-v="n"]').textContent = G.n;
      F.q('[data-v="t"]').textContent = K.clock(Wd.t * 1000, true);
      F.q('[data-v="f"]').textContent = Wd.falls;
      C.el.setAttribute('aria-label', 'Maze, level ' + G.n + ', ' + G.L.cols + ' by ' + G.L.rows + ' cells. Ball in column ' + (Math.floor(Wd.x) + 1) + ', row ' + (Math.floor(Wd.y) + 1) + '. Ring in column ' + (G.L.goal[0] + 1) + ', row ' + (G.L.goal[1] + 1) + '.');
    }
    let hudT = 0;

    // ---- the loop: fixed steps; it rests when the ball rests and nothing pushes
    function frame(dt) {
      if (!G) return;
      const want = steer();
      // the lean follows the push softly
      lean.x += (want.x - lean.x) * Math.min(1, dt * 10); lean.y += (want.y - lean.y) * Math.min(1, dt * 10);
      if (Math.hypot(want.x, want.y) > 0.05 && !started && Wd.mode === 'roll') { started = true; F.coach.done(); }
      acc += dt; let n = 0;
      while (acc >= DT && n < 13) { acc -= DT; n++; if (started) events(step(Wd, want.x, want.y)); }
      if (n === 13) acc = 0;
      doorAnim = doorAnim.map((a, i) => (Wd.open[i] ? Math.min(1, a + dt * 4) : 0));
      roll += Math.hypot(Wd.vx, Wd.vy) * dt; pop = Math.max(0, pop - dt * 4);
      hudT += dt; if (hudT > 0.09) { hudT = 0; hud(); }
      follow(dt); draw();
      const moving = Math.hypot(Wd.vx, Wd.vy) > 0.02 || Wd.mode === 'fall' || Math.hypot(want.x, want.y) > 0.02 || Math.hypot(lean.x - want.x, lean.y - want.y) > 0.01 || pop > 0 || doorAnim.some(a => a > 0 && a < 1) || !!(finger && (finger.x || finger.y));
      if (!moving || Wd.mode === 'won' || F.busy) { L.stop(); hud(); save(); }
    }
    function events(list) {
      list.forEach(e => {
        if (e.k === 'hit') { F.play('thud', { loud: K.clamp(e.s / 5, 0.15, 1) }); if (e.s > 2) F.buzz(Math.round(4 + e.s)); }
        else if (e.k === 'fall') { F.play('lose', { loud: 0.4, up: 5 }); F.buzz(30); F.say('Fell in. Back to ' + (Wd.cp[0] === G.L.start[0] + 0.5 && Wd.cp[1] === G.L.start[1] + 0.5 ? 'the start' : 'the checkpoint')); hud(); }
        else if (e.k === 'back') { pop = 1; save(); }
        else if (e.k === 'button') { F.play('coin'); F.buzz(15); F.flash('Door open', 900); layers.dirty = true; save(); }
        else if (e.k === 'flag') { F.play('tick'); F.say('Checkpoint'); save(); }
        else if (e.k === 'won') won();
      });
    }
    function won() {
      const t = Math.round(Wd.t * 1000), s = stars(Wd.t, Wd.falls, G.L.par), was = D.state.best[G.n], better = !was || t < was[0];
      D.state.best[G.n] = was ? [Math.min(was[0], t), Math.min(was[1], Wd.falls), Math.max(was[2], s)] : [t, Wd.falls, s];
      if (G.n + 1 > D.state.at) D.state.at = G.n + 1;
      D.save(); P.set('run', null); hud(); F.play('win'); F.buzz(25);
      F.result({ title: 'Level ' + G.n + ' done', stars: s, rows: [['Time', K.clock(t, true), better && !!was], ['Falls', Wd.falls], ['Goal', K.clock(G.L.par * 1000)]], party: s === 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { setUp(G.n); save(); return false; } }, { label: 'Next', go: true, icon: 'next', run: () => { startLevel(G.n + 1); return false; } }] });
    }

    // ---- three ways to push: the phone's tilt, a finger, the arrow keys
    function steer() {
      let x = 0, y = 0;
      if (finger) { x = finger.x; y = finger.y; }
      else if (held.ArrowLeft || held.ArrowRight || held.ArrowUp || held.ArrowDown) { x = (held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0); y = (held.ArrowDown ? 1 : 0) - (held.ArrowUp ? 1 : 0); }
      else if (tilt.on && tilt.got) { const v = screenTilt(); x = v[0]; y = v[1]; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      pull.x = x; pull.y = y;
      return pull;
    }
    // the tilt in the directions of the screen, from how the phone is held now against "level"
    function screenTilt() {
      const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) % 360;
      const db = tilt.b - tilt.b0, dg = tilt.g - tilt.g0, k = 1 / 18;              // 18° is a full push
      const v = a === 90 ? [db, -dg] : a === 270 || a === -90 ? [-db, dg] : a === 180 ? [-dg, -db] : [dg, db];
      const dead = q => (Math.abs(q) < 1.2 ? 0 : q - Math.sign(q) * 1.2);           // a still hand rests
      return [K.clamp(dead(v[0]) * k, -1, 1), K.clamp(dead(v[1]) * k, -1, 1)];
    }
    F.on(window, 'deviceorientation', e => {
      if (e.beta == null || e.gamma == null) return;
      tilt.b = e.beta; tilt.g = e.gamma;
      if (!tilt.got) { tilt.got = true; level0(); }
      if (tilt.on && !F.busy && Wd.mode !== 'won') { const v = screenTilt(); if (Math.hypot(v[0], v[1]) > 0.02 || Math.hypot(lean.x - v[0], lean.y - v[1]) > 0.01 || Math.hypot(Wd.vx, Wd.vy) > 0.02) L.start(); }   // a phone held still at level draws nothing
      bubble();
    });
    function level0() { tilt.b0 = tilt.b; tilt.g0 = tilt.g; bubble(); }
    function bubble() { const i = F.q('.tm-bubble i'); if (!i) return; const v = tilt.on && tilt.got ? screenTilt() : [0, 0]; i.style.transform = 'translate(' + (v[0] * 7).toFixed(1) + 'px,' + (v[1] * 7).toFixed(1) + 'px)'; }
    function bar() {
      const b = F.q('.tm-tilt'); b.hidden = !F.touch;
      b.classList.toggle('on', tilt.on); b.setAttribute('aria-pressed', tilt.on ? 'true' : 'false');
      F.q('.tm-lbl').textContent = tilt.on ? 'Level' : 'Tilt the phone';
      b.setAttribute('aria-label', tilt.on ? 'Take how the phone is held now as level' : 'Steer by tilting the phone');
      bubble();
    }
    function askTilt() {
      if (tilt.on) { level0(); F.flash('Level set', 700); F.play('tick'); return; }
      K.motion().then(res => {
        if (res !== 'granted') { F.snack(res === 'none' ? 'This device has no tilt sensor. Drag on the board.' : 'Motion access was not allowed. Drag on the board, or allow it in Settings.'); return; }
        tilt.on = true; tilt.got = false; P.set('tilt', 1); bar(); L.start();
        F.later(() => { if (tilt.on && !tilt.got) { tilt.on = false; P.set('tilt', 0); bar(); F.snack('No tilt reading came. Drag on the board instead.'); } }, 1500);
        if (G.n <= 2) F.coach('Tilt the phone to roll the ball to the ring'); else F.flash('Hold the phone as you like: that is level', 1400);
      });
    }
    // a finger anywhere on the board: where it went down is level, the way it moves is the push
    const REACH = 64;
    F.off(K.drag(stage, {
      down(p) { if (!G || Wd.mode === 'won') return false; finger = { x: 0, y: 0, x0: p.x, y0: p.y }; stick.hidden = false; stick.style.left = p.x + 'px'; stick.style.top = p.y + 'px'; stick.firstChild.style.transform = ''; L.start(); return true; },
      move(p) { if (!finger) return; let dx = p.dx, dy = p.dy; const d = Math.hypot(dx, dy); if (d > REACH) { dx *= REACH / d; dy *= REACH / d; } finger.x = dx / REACH; finger.y = dy / REACH; L.start(); stick.firstChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; },
      up() { finger = null; stick.hidden = true; },
      cancel() { finger = null; stick.hidden = true; }
    }));
    F.on(window, 'keyup blur', e => { if (e.type === 'blur') held = {}; else delete held[e.key]; });
    function keys(k) {
      if (/^Arrow/.test(k)) { held[k] = 1; L.start(); return true; }
      if (k === 'r') { acts.again(); return true; }
      if (k === 'l') { acts.levels(); return true; }
      if ((k === 'n' || k === 'Enter') && Wd.mode === 'won') { startLevel(G.n + 1); return true; }
      return false;
    }
    const acts = {
      tilt: askTilt,
      again() {
        if (!Wd.t && Wd.mode !== 'won') return;
        const keep = Object.assign({}, Wd, { open: Wd.open.slice(), cp: Wd.cp.slice() }), n = G.n;
        setUp(n); save();
        if (keep.mode !== 'won') F.snack('Started again', 'Undo', () => { if (G.n !== n) return; Wd = keep; started = true; doorAnim = Wd.open.map(o => (o ? 1 : 0)); layers.dirty = true; hud(); draw(); save(); });
      },
      levels() {
        const at = D.state.at, end = Math.max(30, Math.ceil((at + 10) / 5) * 5);
        const s = F.sheet({ title: 'Levels', html: '<div class="ck-cells">' + Array.from({ length: end }, (x, i) => i + 1).map(n => {
          const b = D.state.best[n], locked = n > at;
          return `<button class="ck-cell${b ? ' done' : ''}" data-n="${n}"${n === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${n}${b ? ', ' + b[2] + ' stars' : ''}">${n}${b ? K.stars(b[2]) : locked ? K.icon('lock') : ''}</button>`;
        }).join('') + '</div>' });
        s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) startLevel(+b.dataset.n); });
        const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
      }
    };
    F.acts(acts);

    // ---- where the board stands: cells as large as fit (34 px at least on a phone; then it scrolls)
    function layout() {
      if (!G) return;
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      const Lv = G.L, fitc = Math.min((w - 8) / Lv.cols, (h - 8) / Lv.rows), least = F.touch ? 34 : 26;
      cell = Math.floor(Math.min(76, Math.max(least, fitc)));
      const bw = Math.min(w, Lv.cols * cell + 8), bh = Math.min(h, Lv.rows * cell + 8);
      view = { w: bw, h: bh, scroll: Lv.cols * cell + 8 > w + 1 || Lv.rows * cell + 8 > h + 1 };
      board.style.width = bw + 'px'; board.style.height = bh + 'px';
      C.size(bw, bh); paint(); follow(0, true); draw();
    }
    // the camera keeps the ball in view on boards larger than the room
    function follow(dt, at) {
      const tx = K.clamp(Wd.x * cell + 4 - view.w / 2, 0, Math.max(0, G.L.cols * cell + 8 - view.w)), ty = K.clamp(Wd.y * cell + 4 - view.h / 2, 0, Math.max(0, G.L.rows * cell + 8 - view.h));
      if (!cam || at || Wd.mode === 'fall' && Wd.ft > 0.4) cam = { x: tx, y: ty };
      else { const k = Math.min(1, dt * 6); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
    }
    F.onTheme(() => { paint(); draw(); });

    // ---- what does not move, in three layers: the floor (with holes, ring, buttons), the walls' shadow, the walls
    function paint() {
      const Lv = G.L, k = C.k, col = K.colors(), Wp = Lv.cols * cell + 8, Hp = Lv.rows * cell + 8;
      layers.dirty = false;
      Object.values(layers).forEach(c => { if (c.getContext) { c.width = Math.ceil(Wp * k); c.height = Math.ceil(Hp * k); } });
      const wood = col.dark ? K.mix(col.surface, '#6b5640', 0.22) : K.mix(col.surface, '#d9c4a3', 0.42), grain = K.alpha(col.dark ? '#000000' : '#7a5a35', col.dark ? 0.12 : 0.07);
      const g = layers.floor.getContext('2d'); g.setTransform(k, 0, 0, k, 4 * k, 4 * k);
      g.fillStyle = wood; g.fillRect(-4, -4, Wp, Hp);
      // a calm grain: long soft lines, the same for a level every time
      const r = K.rng('grain:' + Lv.n); g.strokeStyle = grain; g.lineWidth = 1;
      for (let y = 3; y < Lv.rows * cell; y += 5 + r() * 9) { g.beginPath(); g.moveTo(-4, y); for (let x = 0; x <= Lv.cols * cell + 4; x += 24) g.lineTo(x, y + Math.sin(x / 60 + y) * 1.6); g.stroke(); }
      // flags (checkpoints): a small triangle on a pole
      Lv.flags.forEach(f => { const cx = (f[0] + 0.5) * cell, cy = (f[1] + 0.5) * cell; g.strokeStyle = K.alpha(col.text, 0.45); g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - cell * 0.1, cy + cell * 0.22); g.lineTo(cx - cell * 0.1, cy - cell * 0.22); g.stroke(); g.fillStyle = K.alpha(col.text, 0.4); g.beginPath(); g.moveTo(cx - cell * 0.1, cy - cell * 0.22); g.lineTo(cx + cell * 0.18, cy - cell * 0.12); g.lineTo(cx - cell * 0.1, cy - cell * 0.02); g.fill(); });
      // holes: dark, with a lit far rim
      Lv.holes.forEach(hh => { const cx = (hh[0] + 0.5) * cell, cy = (hh[1] + 0.5) * cell, rr = HOLE * cell * 1.12;
        const gr = g.createRadialGradient(cx, cy - rr * 0.3, rr * 0.1, cx, cy, rr); gr.addColorStop(0, '#000000'); gr.addColorStop(0.75, col.dark ? '#0b0b0c' : '#2b241c'); gr.addColorStop(1, col.dark ? '#3a3a3e' : '#7d6a52');
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); g.strokeStyle = K.alpha(col.dark ? '#ffffff' : '#ffffff', col.dark ? 0.12 : 0.45); g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, rr, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); });
      // the ring: concentric, with a dot
      const gx = (Lv.goal[0] + 0.5) * cell, gy = (Lv.goal[1] + 0.5) * cell;
      g.fillStyle = K.alpha(col.accent, 0.16); g.beginPath(); g.arc(gx, gy, cell * 0.42, 0, 7); g.fill();
      g.strokeStyle = col.accent; g.lineWidth = Math.max(2, cell * 0.06); g.beginPath(); g.arc(gx, gy, cell * 0.36, 0, 7); g.stroke(); g.beginPath(); g.arc(gx, gy, cell * 0.2, 0, 7); g.stroke();
      g.fillStyle = col.accent; g.beginPath(); g.arc(gx, gy, cell * 0.07, 0, 7); g.fill();
      // the start: a faint cross
      const sx = (Lv.start[0] + 0.5) * cell, sy = (Lv.start[1] + 0.5) * cell; g.strokeStyle = K.alpha(col.text, 0.18); g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, cell * 0.3, 0, 7); g.stroke();
      // the walls, and their shadow (drawn apart, so that the shadow can move with the tilt)
      const sh = layers.shade.getContext('2d'), wl = layers.walls.getContext('2d');
      [sh, wl].forEach(c => { c.setTransform(k, 0, 0, k, 4 * k, 4 * k); c.clearRect(-4, -4, Wp, Hp); });
      const t = Math.max(3, THICK * 2 * cell), top = col.dark ? K.mix(col.surface, '#ffffff', 0.2) : K.mix(wood, '#5b4128', 0.55), lit = col.dark ? K.mix(col.surface, '#ffffff', 0.34) : K.mix(wood, '#ffffff', 0.25);
      const box = (c, x0, y0, x1, y1) => { K.rr(c, x0 * cell - t / 2, y0 * cell - t / 2, (x1 - x0) * cell + t, (y1 - y0) * cell + t, t / 2); c.fill(); };
      // walls in whole runs, so that a long wall is one piece
      const each = fn => {
        for (let y = 0; y <= Lv.rows; y++) for (let x = 0; x < Lv.cols; x++) { if (!Lv.hw[y * Lv.cols + x]) continue; let e = x; while (e + 1 < Lv.cols && Lv.hw[y * Lv.cols + e + 1]) e++; fn(x, y, e + 1, y); x = e; }
        for (let x = 0; x <= Lv.cols; x++) for (let y = 0; y < Lv.rows; y++) { if (!Lv.vw[y * (Lv.cols + 1) + x]) continue; let e = y; while (e + 1 < Lv.rows && Lv.vw[(e + 1) * (Lv.cols + 1) + x]) e++; fn(x, y, x, e + 1); y = e; }
      };
      sh.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.55 : 0.28) + ')'; each((a, b, c2, d) => box(sh, a, b, c2, d));
      wl.fillStyle = top; each((a, b, c2, d) => box(wl, a, b, c2, d));
      wl.fillStyle = lit; each((a, b, c2, d) => { K.rr(wl, a * cell - t / 2 + 1, b * cell - t / 2 + 1, (c2 - a) * cell + t - 2, Math.max(1, t * 0.35), t / 3); wl.fill(); });
    }
    function draw() {
      if (!G || !C.w) return;
      if (layers.dirty) paint();
      const g = C.g, k = C.k, col = K.colors(), Lv = G.L, ox = -cam.x, oy = -cam.y;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, C.el.width, C.el.height);
      const sx = -lean.x * 3.5, sy = -lean.y * 3.5 + 1.5;             // the shadow falls away from the low side
      g.drawImage(layers.floor, Math.round(ox * k), Math.round(oy * k));
      g.drawImage(layers.shade, Math.round((ox + 2 + sx) * k), Math.round((oy + 2.5 + sy) * k));
      g.setTransform(k, 0, 0, k, (ox + 4) * k, (oy + 4) * k);
      // buttons and doors
      Lv.doors.forEach((d, i) => {
        const bx = (d.b[0] + 0.5) * cell, by = (d.b[1] + 0.5) * cell, on = Wd.open[i];
        // a round button in a socket: up and numbered while its door is shut, pressed flat with a check once open
        g.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.45 : 0.22) + ')'; g.beginPath(); g.arc(bx, by + 1, cell * 0.34, 0, 7); g.fill();
        const up = on ? 0 : Math.max(1.5, cell * 0.05);
        g.fillStyle = K.mix(on ? col.success : K.hues[2], '#000000', 0.3); g.beginPath(); g.arc(bx, by, cell * 0.28, 0, 7); g.fill();
        g.fillStyle = on ? col.success : K.hues[2]; g.beginPath(); g.arc(bx, by - up, cell * 0.28, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.62)'; g.font = '800 ' + Math.round(cell * 0.3) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(on ? '✓' : String(i + 1), bx, by - up + 1);
        const a = doorAnim[i]; if (a >= 1) return;
        const x0 = d.e === 'h' ? d.i % Lv.cols : d.i % (Lv.cols + 1), y0 = d.e === 'h' ? Math.floor(d.i / Lv.cols) : Math.floor(d.i / (Lv.cols + 1));
        const t = Math.max(6, cell * 0.24), len = cell * (1 - a);
        g.save();
        if (d.e === 'h') { g.translate(x0 * cell, y0 * cell - t / 2); g.beginPath(); g.rect(0, 0, len, t); } else { g.translate(x0 * cell - t / 2, y0 * cell); g.beginPath(); g.rect(0, 0, t, len); }
        g.clip(); g.fillStyle = K.hues[2]; g.fillRect(-2, -2, cell + 4, cell + 4); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = t * 0.32;
        for (let s = -cell * 2; s < cell * 2; s += t * 0.9) { g.beginPath(); g.moveTo(s, -2); g.lineTo(s + cell, cell + 2); g.stroke(); }
        g.restore();
        if (a === 0) { // the door's number on a small tag, so that it is clear which button opens it
          const tx = d.e === 'h' ? (x0 + 0.5) * cell : x0 * cell, ty = d.e === 'h' ? y0 * cell : (y0 + 0.5) * cell, tr = Math.max(7, cell * 0.17);
          g.fillStyle = K.hues[2]; g.beginPath(); g.arc(tx, ty, tr, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = 'rgba(0,0,0,.7)'; g.font = '800 ' + Math.round(tr * 1.25) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), tx, ty + 0.5);
        }
      });
      // the ball: its shadow away from the low side, steel with a highlight that stays with the light
      let bx = Wd.x * cell, by = Wd.y * cell, br = BALL * cell, alpha = 1;
      if (Wd.mode === 'fall' && Wd.hole) { const q = Math.min(1, Wd.ft / 0.3), hx = (Wd.hole[0] + 0.5) * cell, hy = (Wd.hole[1] + 0.5) * cell; bx += (hx - bx) * q; by += (hy - by) * q; br *= 1 - q * 0.65; alpha = 1 - Math.max(0, Wd.ft - 0.25) / 0.17; }
      if (pop) br *= 1 + Math.sin(pop * Math.PI) * 0.18;
      g.globalAlpha = Math.max(0, alpha);
      if (Wd.mode !== 'fall') { g.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.5 : 0.28) + ')'; g.beginPath(); g.ellipse(bx + 2 + sx * 0.8, by + 3 + sy * 0.8, br * 1.02, br * 0.92, 0, 0, 7); g.fill(); }
      const gr = g.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.08, bx, by, br * 1.05);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.28, col.dark ? '#d5dbe0' : '#c9d0d6'); gr.addColorStop(0.75, col.dark ? '#7f8a93' : '#6f7a84'); gr.addColorStop(1, col.dark ? '#3f474e' : '#3a4249');
      g.fillStyle = gr; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
      // a faint mark that turns as it rolls
      const ang = roll / BALL, mx = Math.cos(ang) * br * 0.5, my = Math.sin(ang * 0.7) * br * 0.5;
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(bx + mx * 0.6, by + my * 0.6, br * 0.12, 0, 7); g.fill();
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(layers.walls, Math.round(ox * k), Math.round(oy * k));
      // where the ring is when it is out of view
      if (view.scroll) {
        g.setTransform(k, 0, 0, k, 0, 0);
        const gx = (Lv.goal[0] + 0.5) * cell + 4 + ox, gy = (Lv.goal[1] + 0.5) * cell + 4 + oy;
        if (gx < 0 || gy < 0 || gx > view.w || gy > view.h) {
          const cx = view.w / 2, cy = view.h / 2, a2 = Math.atan2(gy - cy, gx - cx), m = 16, c2 = Math.cos(a2), s2 = Math.sin(a2);
          const t2 = Math.min((view.w / 2 - m) / (Math.abs(c2) || 1e-9), (view.h / 2 - m) / (Math.abs(s2) || 1e-9)), px = cx + c2 * t2, py = cy + s2 * t2;
          g.save(); g.translate(K.clamp(px, m, view.w - m), K.clamp(py, m, view.h - m)); g.rotate(a2);
          g.fillStyle = col.accent; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore();
        }
      }
      // the board leans with the push
      if (!K.still()) board.style.transform = 'perspective(900px) rotateX(' + (-lean.y * 5).toFixed(2) + 'deg) rotateY(' + (lean.x * 5).toFixed(2) + 'deg)';
    }

    F.peek = () => ({ G, W: Wd, tilt, cell, view, cam, started, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + x * cell + 4 - cam.x, r.top + y * cell + 4 - cam.y]; } });   // for tests

    // ---- go on where it was left
    tilt.on = false;
    bar();
    const run = P.run, n0 = run && run.n > 0 && run.n <= D.state.at ? run.n : P.n > 0 && P.n <= D.state.at ? P.n : D.state.at;
    setUp(n0, run);
    if (P.tilt && !K.asksMotion()) { tilt.on = true; bar(); }     // where no tap is needed to ask, tilting goes on by itself
  }

  Cade.registerWidget({
    name: 'Tilt Maze',
    description: 'Tilt the phone to roll a steel ball through the maze to the ring — holes, doors and levels without end',
    icon: '🌀',
    tags: 'game,puzzle,maze,marble,tilt,labyrinth,ball,motion,accelerometer,gyro,physics,levels',
    open
  });
})();
