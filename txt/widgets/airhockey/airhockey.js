/* Air Hockey — two people at the two ends of one phone, or one against the computer (four levels).
 * Every finger drives the paddle of its own half; the puck flies on fixed small steps with swept
 * collisions, so a fast paddle never passes through it. First to 3, 5, 7 or 10.
 * Table, physics and the computer need no page: node txt/widgets/airhockey/airhockey.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The table, in its own units: player 0 at the bottom (y = H), player 1 at the top.
  // =========================================================================
  const W = 300, CORNER = 44, GOAL = 100, PR = 14, MR = 24, R = PR + MR;
  const DT = 1 / 240, VMAX = 1350, MALLET = 2600, WALL_E = 0.88, HIT_E = 0.8, FRICTION = 0.1;
  const CX = W / 2;
  // the length follows the panel, so that the table fills it (the width stays)
  let H = 520;
  const LONG = [480, 600];
  function length(h) { const was = H; H = Math.round(K.clamp(h || 520, LONG[0], LONG[1])); return H / was; }
  const LEVELS = [
    { name: 'Easy', gerr: 56, chase: 0.45, react: 0.34, speed: 540, err: 70, bounce: 0, k: 7, whiff: 0.32, atk: 0.55, bank: 0 },
    { name: 'Medium', gerr: 30, chase: 0.25, react: 0.19, speed: 1000, err: 40, bounce: 1, k: 11, whiff: 0.16, atk: 0.8, bank: 0.1 },
    { name: 'Hard', gerr: 16, chase: 0.1, react: 0.11, speed: 1550, err: 20, bounce: 2, k: 17, whiff: 0.07, atk: 0.95, bank: 0.25 },
    { name: 'Pro', gerr: 6, chase: 0.02, react: 0.06, speed: 2250, err: 9, bounce: 3, k: 26, whiff: 0.02, atk: 1, bank: 0.4 }
  ];
  const GOALS = [3, 5, 7, 10];

  const len = (x, y) => Math.sqrt(x * x + y * y);
  // where a paddle may be: its own half, inside the rail and the round corners
  function region(i, x, y, r) {
    r = r || MR;
    x = K.clamp(x, r, W - r);
    y = i === 0 ? K.clamp(y, H / 2 + r, H - r) : K.clamp(y, r, H / 2 - r);
    return corner(x, y, r);
  }
  // keeps a circle of radius r inside the round corners → [x, y, nx, ny] (n: the push inward, 0 if none)
  function corner(x, y, r) {
    const cx = x < CORNER ? CORNER : x > W - CORNER ? W - CORNER : -1, cy = y < CORNER ? CORNER : y > H - CORNER ? H - CORNER : -1;
    if (cx < 0 || cy < 0) return [x, y, 0, 0];
    const dx = x - cx, dy = y - cy, d = len(dx, dy), room = CORNER - r;
    if (d <= room) return [x, y, 0, 0];
    return [cx + dx / d * room, cy + dy / d * room, -dx / d, -dy / d];
  }

  function game(seed) {
    const S = { p: { x: CX, y: H * 0.72, vx: 0, vy: 0, out: false }, m: [mallet(0), mallet(1)], last: -1, slow: 0, t: 0, ev: [] };
    return S;
  }
  function mallet(i) { const y = i === 0 ? H - 70 : 70; return { x: CX, y, vx: 0, vy: 0, tx: CX, ty: y, max: MALLET }; }
  // the puck waits, still, in the half of side (who let the last one in)
  function serve(S, side, off) {
    S.p.x = CX + (off || 0); S.p.y = side === 0 ? H * 0.72 : H * 0.28; S.p.vx = S.p.vy = 0; S.p.out = false; S.slow = 0; S.last = -1;
    S.m.forEach((m, i) => { const d = len(m.x - S.p.x, m.y - S.p.y); if (d < R + 2) { const r = region(i, m.x, S.p.y + (i === 0 ? 1 : -1) * (R + 4)); m.x = m.tx = r[0]; m.y = m.ty = r[1]; } });
  }

  // One fixed step. → the events of it: { k: 'hit' | 'wall' | 'goal', i (who), s (strength), x, y }
  function step(S) {
    const ev = S.ev = [], p = S.p;
    if (p.out) return ev;
    // the paddles go toward their fingers, as fast as a paddle can
    const from = S.m.map(m => [m.x, m.y]);
    S.m.forEach((m, i) => {
      const t = region(i, m.tx, m.ty), dx = t[0] - m.x, dy = t[1] - m.y, d = len(dx, dy), most = m.max * DT;
      const k = d > most ? most / d : 1, r = region(i, m.x + dx * k, m.y + dy * k);
      m.vx = (r[0] - m.x) / DT; m.vy = (r[1] - m.y) / DT; m.x = r[0]; m.y = r[1];
    });
    // the puck, swept against both moving paddles: the earliest touch first, then the rest of the step
    let left = 1, guard = 0;
    while (left > 1e-6 && guard++ < 4) {
      let first = 1.01, who = -1;
      S.m.forEach((m, i) => {
        const ax = from[i][0] + (m.x - from[i][0]) * (1 - left), ay = from[i][1] + (m.y - from[i][1]) * (1 - left);       // where it is now in the step
        const t = touch(p.x - ax, p.y - ay, p.vx * DT * left - (m.x - ax), p.vy * DT * left - (m.y - ay));
        if (t >= 0 && t < first) { first = t; who = i; }
      });
      if (who < 0) { p.x += p.vx * DT * left; p.y += p.vy * DT * left; break; }
      const m = S.m[who], at = 1 - left + left * first;
      const mx = from[who][0] + (m.x - from[who][0]) * at, my = from[who][1] + (m.y - from[who][1]) * at;
      p.x += p.vx * DT * left * first; p.y += p.vy * DT * left * first;
      let nx = p.x - mx, ny = p.y - my, d = len(nx, ny);
      if (d < 1e-9) { nx = 0; ny = who === 0 ? -1 : 1; d = 1; }
      nx /= d; ny /= d;
      if (d < R) { p.x = mx + nx * R; p.y = my + ny * R; }
      const rv = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
      if (rv < 0) {
        p.vx -= (1 + HIT_E) * rv * nx; p.vy -= (1 + HIT_E) * rv * ny;
        ev.push({ k: 'hit', i: who, s: -rv, x: p.x - nx * PR, y: p.y - ny * PR }); S.last = who;
      }
      left *= 1 - first;
      if (first <= 0 && rv >= 0) { p.x += p.vx * DT * left; p.y += p.vy * DT * left; break; }
    }
    rails(S);
    // the paddles never press the puck through the rail: they give way
    for (let pass = 0; pass < 3; pass++) S.m.forEach((m, i) => {
      let dx = m.x - p.x, dy = m.y - p.y, d = len(dx, dy);
      if (d >= R - 1e-6) return;
      if (d < 1e-9) { dx = 0; dy = i === 0 ? 1 : -1; d = 1; }
      const r = region(i, p.x + dx / d * R, p.y + dy / d * R); m.x = r[0]; m.y = r[1];
      const e = len(m.x - p.x, m.y - p.y);
      if (e < R - 0.01) { const ux = (p.x - m.x) / (e || 1), uy = (p.y - m.y) / (e || 1); p.x = m.x + ux * R; p.y = m.y + uy * R; rails(S); }
    });
    // air: almost nothing holds it back; never faster than VMAX
    const f = 1 - FRICTION * DT; p.vx *= f; p.vy *= f;
    const v = len(p.vx, p.vy);
    if (v > VMAX) { p.vx *= VMAX / v; p.vy *= VMAX / v; }
    // a puck that rests against the rail too long is nudged free
    const near = p.x < PR + 8 || p.x > W - PR - 8 || p.y < PR + 8 || p.y > H - PR - 8 || corner(p.x, p.y, PR + 8)[2] !== 0;
    S.slow = v < 30 && near ? S.slow + DT : 0;
    if (S.slow > 2.5) { const dx = CX - p.x, dy = (p.y < H / 2 ? H * 0.3 : H * 0.7) - p.y, d = len(dx, dy) || 1; p.vx = dx / d * 170; p.vy = dy / d * 170; S.slow = 0; ev.push({ k: 'nudge', s: 0, x: p.x, y: p.y }); }
    if (p.y < -PR) { p.out = true; ev.push({ k: 'goal', i: 0, s: v, x: p.x, y: 0 }); }
    else if (p.y > H + PR) { p.out = true; ev.push({ k: 'goal', i: 1, s: v, x: p.x, y: H }); }
    S.t += DT;
    return ev;
  }
  // when (0 … 1) a puck at offset (x, y) from a paddle, moving (dx, dy) relative to it, first touches it; -1: not in this step
  function touch(x, y, dx, dy) {
    const c = x * x + y * y - R * R;
    if (c < 0) return 0;                                   // already touching
    const a = dx * dx + dy * dy, b = 2 * (x * dx + y * dy);
    if (a < 1e-12 || b >= 0) return -1;
    const q = b * b - 4 * a * c;
    if (q < 0) return -1;
    const t = (-b - Math.sqrt(q)) / (2 * a);
    return t <= 1 ? Math.max(0, t) : -1;
  }
  // the rail: straight sides, round corners, the two goal mouths with their posts
  function rails(S) {
    const p = S.p, ev = S.ev;
    const bounce = (nx, ny) => { const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= (1 + WALL_E) * vn * nx; p.vy -= (1 + WALL_E) * vn * ny; if (-vn > 40) ev.push({ k: 'wall', s: -vn, x: p.x - nx * PR, y: p.y - ny * PR }); } };
    const mouth = Math.abs(p.x - CX) < GOAL / 2;
    if (p.y < PR || p.y > H - PR) {
      if (mouth) {
        // in a goal mouth: the posts, and the sides of the goal behind them
        [CX - GOAL / 2, CX + GOAL / 2].forEach(px => { const py = p.y < H / 2 ? 0 : H, dx = p.x - px, dy = p.y - py, d = len(dx, dy); if (d < PR && d > 1e-9) { p.x = px + dx / d * PR; p.y = py + dy / d * PR; bounce(dx / d, dy / d); } });
        if (p.y < 0 || p.y > H) { if (p.x < CX - GOAL / 2 + PR) { p.x = CX - GOAL / 2 + PR; bounce(1, 0); } else if (p.x > CX + GOAL / 2 - PR) { p.x = CX + GOAL / 2 - PR; bounce(-1, 0); } }
      } else if (p.y < PR) { p.y = PR; bounce(0, 1); } else { p.y = H - PR; bounce(0, -1); }
    }
    if (p.x < PR) { p.x = PR; bounce(1, 0); } else if (p.x > W - PR) { p.x = W - PR; bounce(-1, 0); }
    if (p.y > 0 && p.y < H) { const c = corner(p.x, p.y, PR); if (c[2] || c[3]) { p.x = c[0]; p.y = c[1]; bounce(c[2], c[3]); } }
  }

  // =========================================================================
  // The computer: sees a little late, aims, defends, makes mistakes by level. It thinks in its own
  // frame (its goal at the bottom) and steers a target that glides, so its paddle never jitters.
  // =========================================================================
  function brain(level, seed) {
    return { L: LEVELS[K.clamp(level | 0, 0, 3)], r: K.rng(seed == null ? 'ah' : seed), seen: [], cmd: null, mode: '', aim: null, off: 0, t: 0 };
  }
  // the x where a puck reaches the line y (own frame), its bounces off the sides folded in → { x, t, n } | null
  function cross(P, y) {
    if (P.vy <= 1) return null;
    const t = (y - P.y) / P.vy;
    if (t < 0) return null;
    const a = PR, span = W - 2 * PR;
    let u = P.x + P.vx * t - a;
    const n = Math.floor(Math.abs(u) / span + (u < 0 ? 1 : 0));
    u = ((u % (2 * span)) + 2 * span) % (2 * span);
    if (u > span) u = 2 * span - u;
    return { x: a + u, t, n };
  }
  function think(B, S, i, dt) {
    const fy = y => (i === 0 ? y : H - y), s = i === 0 ? 1 : -1, L = B.L, r = B.r, m = S.m[i];
    B.t += dt;
    // what it sees: the puck as it was a moment ago, in its own frame
    B.seen.push({ x: S.p.x, y: fy(S.p.y), vx: S.p.vx, vy: S.p.vy * s, out: S.p.out });
    while (B.seen.length > Math.max(1, Math.round(L.react / dt))) B.seen.shift();
    const P = B.seen[0], me = { x: m.x, y: fy(m.y) }, home = { x: CX, y: H - 58 };
    let tx = home.x, ty = home.y, mode = 'home';
    if (B.hold > 0) B.hold -= dt;                         // a moment before its serve, as a person would
    if (!P.out && !(B.hold > 0 && len(P.vx, P.vy) < 5)) {
      const speed = len(P.vx, P.vy), mine = P.y > H / 2 - PR;
      const c = cross(P, H - 58);
      // between the puck and the own goal, on a ring around its middle
      const guard = (x, y, rr) => { const dx = x - CX, dy = Math.min(-20, y - H), d = len(dx, dy); return [CX + dx / d * rr, H + dy / d * rr]; };
      // each time the puck turns toward it, it judges anew, and not always well
      const coming = P.vy > 160;
      if (coming && !B.coming) { B.gx = (r() * 2 - 1) * L.gerr; B.chase = r() < L.chase; }
      B.coming = coming;
      if (coming && B.chase && mine && P.y < H - 150) {
        mode = 'chase'; tx = P.x; ty = Math.max(H / 2 + MR, P.y + 10);       // runs at it and leaves the goal open
      } else if (coming && (!mine || P.y < me.y - 20)) {
        // it comes: stand in its way, as well as this level can tell where it will be
        mode = 'block';
        const c2 = cross(P, H - 84), x = c2 ? (c2.n <= L.bounce ? c2.x : K.clamp(P.x + P.vx * c2.t, PR, W - PR)) : P.x;
        const g2 = guard(x, H - 84, 84);
        tx = K.clamp(g2[0] + B.gx, CX - GOAL / 2 - 30, CX + GOAL / 2 + 30); ty = Math.min(g2[1], H - MR - 6);
      } else if (mine && (speed < 420 || P.vy < 0) && P.y < H - PR - 4) {
        mode = 'hit';
        if (B.mode !== 'hit' && B.mode !== 'strike') {      // a new chance: where to send it, and how well
          const bank = r() < L.bank, gx = CX + (r() * 2 - 1) * (GOAL / 2 - 14);
          B.aim = { x: bank ? (r() < 0.5 ? -gx : 2 * W - gx) : gx, y: 0 };
          B.off = (r() * 2 - 1) * L.err + (r() < L.whiff ? (r() < 0.5 ? -1 : 1) * (18 + r() * 14) : 0);
          B.wait = r() > L.atk ? 0.3 + r() * 0.9 : 0;        // now and then it waits a moment
        }
        const ax = B.aim.x + B.off * 2.2, dx = ax - P.x, dy = B.aim.y - P.y, d = len(dx, dy) || 1, ux = dx / d, uy = dy / d;
        const behind = (me.x - P.x) * ux + (me.y - P.y) * uy;     // < 0: it stands behind the puck
        const side = (me.x - P.x) * -uy + (me.y - P.y) * ux;
        B.wait -= dt;
        if (B.wait > 0 && speed < 60) { tx = K.clamp(P.x, CX - 60, CX + 60); ty = Math.min(H - 58, P.y + R + 40); }
        else if (P.y > me.y + 4) {                        // the puck slipped past: around it, never into the own goal
          const sx = side >= 0 ? 1 : -1;
          tx = P.x + sx * (R + 14) * (Math.abs(-uy) > 0.2 ? Math.sign(-uy * sx) || 1 : 1); ty = Math.min(H - MR, P.y + R + 8);
          if (Math.abs(me.x - P.x) < R + 6) tx = P.x + (me.x < P.x ? -1 : 1) * (R + 16);
        } else if (behind < -R * 0.75 && Math.abs(side) < R * 0.6) {
          tx = P.x + ux * 70; ty = P.y + uy * 70; mode = 'strike';   // through it
        } else {
          let bx = P.x - ux * (R + 10), by = P.y - uy * (R + 10);
          if (behind > -R * 0.2 && Math.abs(side) < R + 6) { const sx = side >= 0 ? 1 : -1; bx += -uy * sx * (R + 10); by += ux * sx * (R + 10); }
          tx = bx; ty = by;
        }
      } else if (mine) {
        mode = 'cover';                                    // fast in its half, going away or sideways: keep the goal shut
        tx = K.clamp(P.x, CX - GOAL / 2 - 10, CX + GOAL / 2 + 10); ty = Math.min(H - 50, Math.max(P.y + R + 20, H - 90));
      } else {
        mode = 'home';
        const lead = c && c.n <= L.bounce ? c.x : P.x, g2 = guard(CX + (lead - CX) * 0.6, P.y, 92);
        tx = g2[0]; ty = g2[1];
      }
    }
    B.mode = mode;
    // the target glides: quick in a strike, calm otherwise
    if (!B.cmd) B.cmd = { x: me.x, y: me.y };
    const k = Math.min(1, dt * (mode === 'strike' ? L.k * 2.2 : L.k));
    B.cmd.x += (tx - B.cmd.x) * k; B.cmd.y += (ty - B.cmd.y) * k;
    m.max = L.speed;
    m.tx = B.cmd.x; m.ty = fy(B.cmd.y);
  }

  // A whole match between two computers, without a page (for the tests and the ladder)
  function duel(a, b, to, seed, most) {
    const S = game(), A = brain(a, seed + ':a'), Bb = brain(b, seed + ':b'), s = [0, 0];
    serve(S, K.rng(seed)() < 0.5 ? 0 : 1, 0);
    let t = 0;
    const end = (most || 600) / DT;
    let hits = 0;
    for (let n = 0; n < end; n++) {
      if (n % 4 === 0) { think(A, S, 0, DT * 4); think(Bb, S, 1, DT * 4); }
      const ev = step(S);
      for (const e of ev) {
        if (e.k === 'hit') hits++;
        if (e.k === 'goal') { s[e.i]++; if (s[e.i] >= to) return { s, t: S.t, hits, win: e.i }; serve(S, 1 - e.i, 0); A.seen = []; Bb.seen = []; }
      }
      t++;
    }
    return { s, t: S.t, hits, win: s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1 };
  }

  // What is kept on all devices: wins and losses against each level, matches of two
  function clean(raw) {
    const four = a => [0, 1, 2, 3].map(i => Math.max(0, Math.floor(Array.isArray(a) ? +a[i] || 0 : 0)));
    return { w: four(raw.w), l: four(raw.l), two: Math.max(0, Math.floor(+raw.two || 0)) };
  }
  function merge(a, b) { return { w: a.w.map((x, i) => Math.max(x, b.w[i])), l: a.l.map((x, i) => Math.max(x, b.l[i])), two: Math.max(a.two, b.two) }; }
  // The match at hand on this device, from anything
  function cleanMatch(m) {
    if (!m || typeof m !== 'object') return null;
    const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? K.clamp(v, a, b) : d);
    const to = GOALS.indexOf(m.to) >= 0 ? m.to : 7, s = Array.isArray(m.s) ? [num(m.s[0], 0, to - 1, 0) | 0, num(m.s[1], 0, to - 1, 0) | 0] : [0, 0];
    const k = typeof m.h === 'number' && m.h >= LONG[0] && m.h <= LONG[1] ? H / m.h : 1, p = Object.assign({}, m.p), q0 = Array.isArray(m.m) ? m.m : [];
    if (typeof p.y === 'number') p.y *= k;
    const out = { two: !!m.two, lvl: num(m.lvl, 0, 3, 1) | 0, to, s,
      p: { x: num(p.x, PR, W - PR, CX), y: num(p.y, PR, H - PR, H * 0.72), vx: num(p.vx, -VMAX, VMAX, 0), vy: num(p.vy, -VMAX, VMAX, 0) } };
    out.m = [0, 1].map(i => { const q = q0[i] || {}, d = mallet(i), r = region(i, num(q.x, 0, W, d.x), num(typeof q.y === 'number' ? q.y * k : q.y, 0, H, d.y)); return { x: r[0], y: r[1] }; });
    return out;
  }

  const Game = { W, get H() { return H; }, length, LONG, CORNER, GOAL, PR, MR, R, DT, VMAX, MALLET, LEVELS, GOALS, region, corner, game, serve, step, touch, cross, brain, think, duel, clean, merge, cleanMatch };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('airhockey.css');
  const ID = 'airhockey', HUE = [3, 1];               // the bottom player blue, the top one coral
  function open() {
    const F = K.panel({
      id: ID, title: '🏒 Air Hockey', game: true, sound: true, size: [440, 760],
      html: '<div class="ck-stage"><canvas class="ck-hold" role="img" aria-label="Air hockey table"></canvas></div>',
      head: [{ id: 'pause', icon: 'pause', title: 'Pause (Space)', run: () => (phase === 'paused' ? go() : halt(true)) }, { id: 'match', icon: 'users', title: 'New match (N)', run: () => matchSheet() }],
      more: () => [{ label: 'Rematch', icon: 'restart', run: () => fresh(true) }],
      help: `<p>Drag your paddle and hit the puck into the goal at the far end. The first to 7 wins; <b>New match</b> sets 3, 5 or 10, the level or two players.</p>
        <p>With two players, each holds one end of the phone and moves the paddle of their half.</p>
        <p>Tap the circle in the middle to pause.</p>
        <p><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> your paddle &nbsp; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> the top one &nbsp; <kbd>Space</kbd> pause &nbsp; <kbd>N</kbd> new match</p>`,
      layout, save, keys, back: () => (phase === 'paused' ? (go(), true) : false),
      pause: () => halt(false), resume: () => { if (phase === 'held') count(); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { two: 0, lvl: 1, to: 7, match: null });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false), bg = document.createElement('canvas');
    let S = null, M = null, B = null;                 // the table, the match { two, lvl, to, s, over }, the computer
    let phase = 'play', pt = 0, acc = 0, prev = null, idle = 0;   // phase: play goal count paused held over
    let view = { rot: false, s: 1, ox: 0, oy: 0 }, trail = [], sparks = [], pops = [0, 0], shake = 0, said = '', lastSound = 0, lastHit = -1;
    const fingers = new Map(), held = {};             // pointer → { i, x, y } (screen), keys down
    let mouse = null;

    // ---- a match
    function fresh(again, o) {
      o = o || {};
      const was = M && { m: JSON.parse(JSON.stringify(M)), s: JSON.parse(JSON.stringify(S)) };
      M = { two: o.two != null ? o.two : P.two, lvl: o.lvl != null ? o.lvl : P.lvl, to: o.to || P.to, s: [0, 0], over: -1 };
      P.set('two', M.two ? 1 : 0); P.set('lvl', M.lvl); P.set('to', M.to);
      S = game(); serve(S, 0, 0); B = M.two ? null : brain(M.lvl, Date.now());
      trail = []; sparks = []; prev = null; F.unsheet(); phase = 'play'; said = '';
      head(); save(); draw(); L.start();
      if (again && was && (was.m.s[0] || was.m.s[1]) && was.m.over < 0) F.snack('New match', 'Undo', () => { M = was.m; S = was.s; B = M.two ? null : brain(M.lvl, Date.now()); head(); halt(true); save(); });
      F.say((M.two ? 'Two players' : 'Against the computer, ' + LEVELS[M.lvl].name) + ', first to ' + M.to);
    }
    // a puck in the goal is kept where the next serve puts it, or it would go in a second time
    function save() { if (M && S) P.set('match', M.over >= 0 ? null : { two: M.two, lvl: M.lvl, to: M.to, s: M.s, h: H, p: S.p.out ? { x: CX, y: M.lastGoal === 0 ? H * 0.28 : H * 0.72, vx: 0, vy: 0 } : S.p, m: S.m.map(m => ({ x: m.x, y: m.y })) }); }
    function head() {
      F.head.match.innerHTML = K.icon(M.two ? 'users' : 'robot');
      F.head.pause.innerHTML = K.icon(phase === 'paused' ? 'play' : 'pause');
      F.head.pause.setAttribute('aria-label', phase === 'paused' ? 'Go on' : 'Pause');
      C.el.setAttribute('aria-label', 'Air hockey, ' + (M.two ? 'blue ' + M.s[0] + ', coral ' + M.s[1] : 'you ' + M.s[0] + ', computer ' + M.s[1]) + ', first to ' + M.to + (phase === 'paused' ? ', paused' : ''));
    }

    // ---- stopping and going on
    function halt(user) {
      if (!M || phase === 'over') return;
      if (phase === 'goal' && M.over >= 0) { pt = 0; after(); return; }      // the winning goal: the match is over, not paused
      if (phase === 'goal') { pt = 0; place(); }
      phase = user ? 'paused' : 'held'; fingers.clear(); head(); draw(); save();
      if (user) { F.say('Paused. Tap to go on'); F.play('tap'); }
    }
    function go() { if (phase === 'paused' || phase === 'held') count(); }
    function count() { phase = 'count'; pt = K.still() ? 0.6 : 1.8; head(); L.start(); F.say('3, 2, 1'); }
    function place() {
      const loser = M.lastGoal == null ? 0 : 1 - M.lastGoal;
      serve(S, loser, 0); trail = []; prev = null;
      if (B) { B.seen = []; B.cmd = null; B.hold = 0.5 + Math.random() * 0.5; }
    }

    // ---- the loop: fixed steps, drawn between the last two
    function frame(dt) {
      if (!S) return;
      if (phase === 'paused' || phase === 'held' || phase === 'over') { draw(); L.stop(); return; }
      const was = Math.ceil(pt / 0.6);
      if (phase === 'count') { pt -= dt; if (Math.ceil(pt / 0.6) !== was && pt > 0) F.play('tock'); if (pt <= 0) { phase = 'play'; F.play('go'); head(); } }
      if (phase === 'goal') { pt -= dt; if (pt <= 0) after(); }
      steer(dt);
      if (B && phase !== 'play') { const m = S.m[1]; m.tx = CX; m.ty = 58; m.max = 700; }      // the computer waits at home
      acc += dt; let n = 0;
      while (acc >= DT && n < 14) {
        acc -= DT; n++;
        prev = { p: [S.p.x, S.p.y], m: S.m.map(m => [m.x, m.y]) };
        if (B && phase === 'play' && n % 4 === 1) think(B, S, 1, DT * 4);
        if (phase === 'play') events(step(S));
        else S.m.forEach((m, i) => { const t = region(i, m.tx, m.ty), dx = t[0] - m.x, dy = t[1] - m.y, d = len(dx, dy), most = m.max * DT, k = d > most ? most / d : 1; m.x += dx * k; m.y += dy * k; });
      }
      if (n === 14) acc = 0;
      const a = acc / DT;
      const at = q => (prev ? [q[0] + (q[2] - q[0]) * a, q[1] + (q[3] - q[1]) * a] : [q[2], q[3]]);
      const pp = at([prev ? prev.p[0] : 0, prev ? prev.p[1] : 0, S.p.x, S.p.y]);
      if (!S.p.out && len(S.p.vx, S.p.vy) > 2) { trail.push({ x: pp[0], y: pp[1], t: 0.16, c: S.last }); }
      trail.forEach(q => { q.t -= dt; }); trail = trail.filter(q => q.t > 0);
      sparks.forEach(q => { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; }); sparks = sparks.filter(q => q.t > 0);
      pops = pops.map(v => Math.max(0, v - dt * 2.5)); shake = Math.max(0, shake - dt * 3);
      draw(a);
      // nothing moves and nobody is there: rest
      const moving = len(S.p.vx, S.p.vy) > 2 || S.m.some(m => len(m.vx, m.vy) > 2) || fingers.size || mouse || Object.keys(held).length || sparks.length || trail.length || phase !== 'play' || B;
      idle = moving ? 0 : idle + dt;
      if (idle > 0.6) L.stop();
    }
    function events(list) {
      for (const e of list) {
        const now = performance.now();
        if (e.k === 'hit') {
          const k = K.clamp(e.s / 900, 0.08, 1);
          if (now - lastSound > 45) { F.play('hit', { loud: 0.3 + k * 1.2, up: Math.round(k * 7) - 3 }); lastSound = now; }
          if (e.s > 300) F.buzz(Math.round(6 + k * 12));
          burst(e.x, e.y, Math.round(3 + k * 11), K.hues[HUE[e.i]], 60 + k * 260);
          if (lastHit !== e.i && B && e.i === 0) F.coach.done();
          lastHit = e.i;
        } else if (e.k === 'wall') {
          const k = K.clamp(e.s / 900, 0.05, 1);
          if (now - lastSound > 45 && e.s > 120) { F.play('tick', { loud: 0.2 + k * 0.7, up: -5 }); lastSound = now; }
          if (e.s > 500) burst(e.x, e.y, 4, null, 120);
        } else if (e.k === 'goal') scored(e.i, e);
      }
    }
    function burst(x, y, n, c, sp) { if (K.still()) return; for (let j = 0; j < n; j++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.8); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.22 + Math.random() * 0.2, c }); } }
    function scored(i, e) {
      M.s[i]++; M.lastGoal = i; pops[i] = 1; shake = 1; phase = 'goal'; pt = 1.0;
      burst(e.x, e.y, 22, K.hues[HUE[i]], 300);
      const won = M.s[i] >= M.to;
      F.play(won ? (B && i === 1 ? 'lose' : 'win') : 'goal'); F.buzz(30);
      F.say((M.two ? (i === 0 ? 'Blue' : 'Coral') : i === 0 ? 'You' : 'The computer') + ' scored. ' + M.s[0] + ' to ' + M.s[1]);
      head();
      if (won) { M.over = i; save(); }
    }
    function after() {
      if (M.over >= 0) { phase = 'over'; end(); return; }
      place(); phase = 'play'; save();
      const mp = [0, 1].filter(i => M.s[i] === M.to - 1).length;
      if (mp && said !== M.s.join()) { said = M.s.join(); F.flash(mp === 2 ? 'Next goal wins' : 'Match point', 1400); F.play('ring', { loud: 0.5 }); }
    }
    function end() {
      const i = M.over, me = !M.two && i === 0;
      if (M.two) D.state.two++; else if (i === 0) D.state.w[M.lvl]++; else D.state.l[M.lvl]++;
      D.save(); P.set('match', null);
      const rows = [['Score', M.s[0] + ' – ' + M.s[1]]];
      if (!M.two) rows.push([LEVELS[M.lvl].name, D.state.w[M.lvl] + ' won · ' + D.state.l[M.lvl] + ' lost']);
      F.result({ title: M.two ? (i === 0 ? 'Blue wins' : 'Coral wins') : me ? 'You win' : 'The computer wins', rows, party: M.two || me,
        buttons: [{ label: 'Change', icon: 'sliders', run: () => { matchSheet(); return false; } }, { label: 'Rematch', go: true, icon: 'restart', run: () => { fresh(false); return false; } }] });
      draw();
    }

    // ---- fingers, mouse and keys move the paddles
    const OFF = 26;                                   // the paddle is this far (px) in front of the finger
    function toTable(sx, sy) { return view.rot ? [(sy - view.oy) / view.s, H - (sx - view.ox) / view.s] : [(sx - view.ox) / view.s, (sy - view.oy) / view.s]; }
    function steer(dt) {
      fingers.forEach(f => { const q = toTable(f.x, f.y), d = OFF / view.s * (f.mouse ? 0 : 1), m = S.m[f.i]; m.tx = q[0]; m.ty = q[1] + (f.i === 0 ? -d : d); m.max = MALLET; });
      if (mouse && !fingers.size) { const q = toTable(mouse.x, mouse.y); S.m[0].tx = q[0]; S.m[0].ty = q[1]; S.m[0].max = MALLET; }
      // keys move in the directions of the screen: arrows the bottom paddle, W A S D the top one
      [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], ['a', 'd', 'w', 's']].forEach((k, i) => {
        if (i === 1 && B) return;
        const sx = (held[k[1]] ? 1 : 0) - (held[k[0]] ? 1 : 0), sy = (held[k[3]] ? 1 : 0) - (held[k[2]] ? 1 : 0);
        if (!sx && !sy) return;
        const m = S.m[i], sp = 820 * dt, dx = view.rot ? sy : sx, dy = view.rot ? -sx : sy;
        if (Math.abs(m.tx - m.x) > 40 || Math.abs(m.ty - m.y) > 40) { m.tx = m.x; m.ty = m.y; }
        const r = region(i, m.tx + dx * sp, m.ty + dy * sp); m.tx = r[0]; m.ty = r[1]; m.max = MALLET;
      });
    }
    F.off(K.drag(C.el, {
      many: true,
      down(p) {
        if (!S || phase === 'over') return false;
        if (phase === 'paused' || phase === 'held') { go(); return false; }
        const q = toTable(p.x, p.y), i = B ? 0 : q[1] > H / 2 ? 0 : 1;
        for (const f of fingers.values()) if (f.i === i) return false;          // that paddle has its finger
        p.i = i; fingers.set(p.id, { i, x: p.x, y: p.y, mouse: p.type === 'mouse', mid: len(q[0] - CX, q[1] - H / 2) < 44 });
        if (B && !M.s[0] && !M.s[1]) F.coach.done();
        L.start(); return true;
      },
      move(p) { const f = fingers.get(p.id); if (f) { f.x = p.x; f.y = p.y; } },
      up(p) {
        const f = fingers.get(p.id); fingers.delete(p.id);
        if (f && f.mid && !p.moved && p.t < 350 && phase === 'play') halt(true);   // a tap in the middle circle
      },
      cancel(p) { fingers.delete(p.id); }
    }));
    F.on(C.el, 'pointermove', e => { if (e.pointerType !== 'mouse' || !S) return; const r = C.el.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; if (phase !== 'paused' && phase !== 'held' && phase !== 'over') L.start(); });
    F.on(C.el, 'pointerleave', e => { if (e.pointerType === 'mouse') mouse = null; });
    F.on(window, 'keyup blur', e => { if (e.type === 'blur') Object.keys(held).forEach(k => delete held[k]); else delete held[e.key.length === 1 ? e.key.toLowerCase() : e.key]; });
    function keys(k) {
      if (/^Arrow/.test(k) || (/^[wasd]$/.test(k) && M.two)) { held[k] = 1; if (phase === 'paused' || phase === 'held') go(); L.start(); return true; }
      if (k === ' ' || k === 'p') { if (phase === 'paused' || phase === 'held') go(); else halt(true); return true; }
      if (k === 'n') { matchSheet(); return true; }
      return false;
    }

    // ---- a new match: who against whom, to how many
    function matchSheet() {
      let two = M.two, lvl = M.lvl, to = M.to;
      const rec = () => { const w = D.state.w[lvl], l = D.state.l[lvl]; return w + l ? K.plural(w, 'win') + ', ' + K.plural(l, 'loss', 'losses') + ' against ' + LEVELS[lvl].name : 'No matches against ' + LEVELS[lvl].name + ' yet'; };
      const who = K.seg({ label: 'Opponent', options: [[0, 'Computer', 'robot'], [1, 'Two players', 'users']], value: two ? 1 : 0, onChange: v => { two = !!v; show(); } });
      const lv = K.seg({ label: 'Level', options: LEVELS.map((x, i) => [i, x.name]), value: lvl, onChange: v => { lvl = v; show(); } });
      const gs = K.seg({ label: 'Goals to win', options: GOALS.map(g => [g, String(g)]), value: to, onChange: v => { to = v; } });
      const box = K.el('div', { class: 'ah-form' }, [who, K.el('div', { class: 'ck-field ah-lvl' }, [K.el('span', { class: 'ck-k' }, 'Level'), lv, K.el('span', { class: 'ah-rec' })]), K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'First to'), gs])]);
      const show = () => { box.querySelector('.ah-lvl').hidden = two; box.querySelector('.ah-rec').textContent = rec(); };
      show();
      F.sheet({ title: 'New match', node: box, buttons: [{ label: 'Start', go: true, icon: 'play', run: () => { fresh(true, { two, lvl, to }); } }] });
    }

    // ---- where the table stands: upright, or on its side in a wide panel
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const rail = 9, rot = w > h * 1.12, aw = w - 2 * rail - 4, ah = h - 2 * rail - 4;
      // as long as the room allows, then as large as it fits
      const k = length(rot ? aw / (ah / W) : ah / (aw / W));
      if (k !== 1 && S) { const sc = q => { q.y *= k; }; sc(S.p); S.m.forEach(m => { m.y *= k; m.ty *= k; }); trail.forEach(sc); prev = null; if (B) B.seen = []; }
      const tw = rot ? H : W, th = rot ? W : H, s = Math.min(aw / tw, ah / th);
      view = { rot, s, ox: (w - tw * s) / 2, oy: (h - th * s) / 2, rail };
      table();
      draw();
    }
    F.onTheme(() => { table(); draw(); });
    // the transform from table units to the canvas
    const tf = (g, k) => (view.rot ? g.setTransform(0, view.s * k, -view.s * k, 0, (view.ox + H * view.s) * k, view.oy * k) : g.setTransform(view.s * k, 0, 0, view.s * k, view.ox * k, view.oy * k));
    function tablePath(g, e) { K.rr(g, -e, -e, W + 2 * e, H + 2 * e, CORNER + e); }
    // what does not move, drawn once
    function table() {
      if (!C.w) return;
      const k = C.k, col = K.colors(), g = bg.getContext('2d');
      bg.width = C.el.width; bg.height = C.el.height;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bg.width, bg.height);
      tf(g, k);
      const ice = col.dark ? K.mix(col.surface, '#203040', 0.35) : K.mix(col.surface, '#dfeaf2', 0.6), line = K.alpha(col.text, col.dark ? 0.16 : 0.13), e = view.rail / view.s;
      // the rail
      g.save(); g.shadowColor = 'rgba(0,0,0,' + (col.dark ? 0.5 : 0.18) + ')'; g.shadowBlur = 14 * k; g.shadowOffsetY = 0;
      tablePath(g, e); g.fillStyle = K.mix(col.surface2 || col.surface, col.text, col.dark ? 0.1 : 0.06); g.fill(); g.restore();
      tablePath(g, 0); g.fillStyle = ice; g.fill();
      g.save(); tablePath(g, 0); g.clip();
      // air holes
      g.fillStyle = K.alpha(col.text, col.dark ? 0.07 : 0.08);
      for (let y = 16; y < H; y += 20) for (let x = 15 + ((y / 20) % 2) * 10; x < W; x += 20) { g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill(); }
      // the creases in front of the goals, in the color of who defends them
      [0, 1].forEach(i => { const y = i === 0 ? H : 0; g.beginPath(); g.arc(CX, y, 62, i === 0 ? Math.PI : 0, i === 0 ? 2 * Math.PI : Math.PI); g.fillStyle = K.alpha(K.hues[HUE[i]], col.dark ? 0.1 : 0.09); g.fill(); g.lineWidth = 2; g.strokeStyle = K.alpha(K.hues[HUE[i]], 0.55); g.stroke(); });
      // the middle
      g.strokeStyle = line; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      g.beginPath(); g.arc(CX, H / 2, 44, 0, 7); g.stroke();
      // the pause mark in the middle circle
      g.fillStyle = K.alpha(col.text, col.dark ? 0.2 : 0.17); g.fillRect(CX - 7, H / 2 - 9, 4.5, 18); g.fillRect(CX + 2.5, H / 2 - 9, 4.5, 18);
      g.restore();
      // the goal mouths: gaps in the rail
      [0, 1].forEach(i => { const y = i === 0 ? H : -e; g.fillStyle = K.mix(K.hues[HUE[i]], col.dark ? '#000000' : '#ffffff', col.dark ? 0.35 : 0.15); K.rr(g, CX - GOAL / 2, y, GOAL, e, 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(CX - GOAL / 2, i === 0 ? H : -1.5, GOAL, 1.5); });
      tablePath(g, 0); g.lineWidth = 1.5; g.strokeStyle = K.alpha(col.text, col.dark ? 0.14 : 0.12); g.stroke();
    }
    // text upright for player i (or for the screen: i = -1), at table point (x, y)
    function label(g, x, y, text, i, px, color, weight, down) {
      const k = C.k, q = view.rot ? [view.ox + (H - y) * view.s, view.oy + x * view.s] : [view.ox + x * view.s, view.oy + y * view.s];
      const ang = i < 0 ? 0 : view.rot ? (i === 0 ? Math.PI / 2 : -Math.PI / 2) : i === 0 ? 0 : Math.PI;
      g.setTransform(k, 0, 0, k, q[0] * k, q[1] * k); g.rotate(ang);
      g.font = (weight || 800) + ' ' + px + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (weight === 800 && px > 24) { g.lineJoin = 'round'; g.lineWidth = px * 0.16; g.strokeStyle = K.alpha(K.colors().bg, 0.85); g.strokeText(text, 0, down || 0); }
      g.fillStyle = color; g.fillText(text, 0, down || 0);
    }
    const facing = i => (M.two ? i : -1);
    function draw(a) {
      if (!S || !C.w) return;
      const g = C.g, k = C.k, col = K.colors();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, C.el.width, C.el.height);
      const sh = shake && !K.still() ? Math.sin(performance.now() / 18) * shake * 3 * k : 0;
      g.drawImage(bg, sh, 0);
      tf(g, k); g.translate(sh / k / view.s, 0);
      const lerp = (q, i) => (prev && a != null ? [prev.m[i][0] + (q.x - prev.m[i][0]) * a, prev.m[i][1] + (q.y - prev.m[i][1]) * a] : [q.x, q.y]);
      const pp = prev && a != null ? [prev.p[0] + (S.p.x - prev.p[0]) * a, prev.p[1] + (S.p.y - prev.p[1]) * a] : [S.p.x, S.p.y];
      // the scores, by the middle line, each facing its player
      const big = 54;
      const u = Math.max(1, view.s / 1.25);
      [0, 1].forEach(i => {
        const y = i === 0 ? H / 2 + 50 : H / 2 - 50, who = M.two ? '' : i === 0 ? 'YOU' : LEVELS[M.lvl].name.toUpperCase();
        const sx = view.rot && !M.two ? 40 : W - 44;
        g.save(); label(g, sx, y, String(M.s[i]), facing(i), 52 * u * (1 + pops[i] * 0.35), K.alpha(K.hues[HUE[i]], 0.45 + pops[i] * 0.5), 760);
        if (who) label(g, sx, y, who, facing(i), 10.5 * u, K.alpha(col.text, 0.5), 700, 38 * u);
        g.restore();
      });
      tf(g, k);
      // match point: the middle line beats in the color of who needs one more
      const mp = [0, 1].filter(i => M.s[i] === M.to - 1 && M.over < 0);
      if (mp.length) { const b = K.still() ? 0.6 : 0.45 + 0.35 * Math.sin(performance.now() / 170); g.strokeStyle = mp.length === 2 ? K.alpha(col.text, b * 0.7) : K.alpha(K.hues[HUE[mp[0]]], b); g.lineWidth = 4; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); }
      // the trail, in the color of who hit it last
      if (trail.length > 1 && !K.still()) {
        for (let j = 1; j < trail.length; j++) {
          const q = trail[j], o = trail[j - 1], f = q.t / 0.16;
          g.strokeStyle = q.c >= 0 ? K.alpha(K.hues[HUE[q.c]], f * 0.5) : K.alpha(col.text, f * 0.25); g.lineWidth = PR * 1.5 * f; g.lineCap = 'round';
          g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(q.x, q.y); g.stroke();
        }
      }
      // the puck
      if (!S.p.out || phase === 'goal') {
        const [x, y] = pp;
        g.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.45 : 0.2) + ')'; g.beginPath(); g.arc(x + 1.5, y + 2.5, PR, 0, 7); g.fill();
        g.fillStyle = col.dark ? '#e9ecef' : '#2a2e33'; g.beginPath(); g.arc(x, y, PR, 0, 7); g.fill();
        g.strokeStyle = col.dark ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, PR * 0.62, 0, 7); g.stroke();
      }
      // the paddles
      S.m.forEach((m, i) => {
        const [x, y] = lerp(m, i), hue = K.hues[HUE[i]];
        g.fillStyle = 'rgba(0,0,0,' + (col.dark ? 0.45 : 0.22) + ')'; g.beginPath(); g.arc(x + 2, y + 4, MR, 0, 7); g.fill();
        g.fillStyle = hue; g.beginPath(); g.arc(x, y, MR, 0, 7); g.fill();
        g.fillStyle = K.mix(hue, '#000000', 0.22); g.beginPath(); g.arc(x, y, MR * 0.72, 0, 7); g.fill();
        g.fillStyle = K.mix(hue, '#ffffff', 0.18); g.beginPath(); g.arc(x, y, MR * 0.46, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - MR * 0.14, y - MR * 0.16, MR * 0.2, 0, 7); g.fill();
      });
      // sparks
      sparks.forEach(q => { g.globalAlpha = Math.min(1, q.t * 4); g.fillStyle = q.c || col.text; g.beginPath(); g.arc(q.x, q.y, 2, 0, 7); g.fill(); });
      g.globalAlpha = 1;
      // words over the table
      // words for everybody (both ends with two players), or for player who
      const word = (t, small, who) => {
        const list = M.two ? (who == null ? [0, 1] : [who]) : [-1];
        list.forEach(j => {
          const y = j === 1 ? H * 0.3 : j === 0 ? H * 0.7 : H * 0.36;
          g.save(); label(g, CX, y, t, j, 36 * u, col.text, 800, small ? -12 * u : 0);
          if (small) label(g, CX, y, small, j, 14 * u, K.alpha(col.text, 0.7), 600, 22 * u);
          g.restore();
        });
        tf(g, k);
      };
      if (phase === 'paused' || phase === 'held' || phase === 'count' || phase === 'over') { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = K.alpha(col.bg, phase === 'count' ? 0.25 : 0.55); g.fillRect(0, 0, C.el.width, C.el.height); tf(g, k); }
      if (phase === 'paused' || phase === 'held') word('Paused', F.touch ? 'Tap to go on' : 'Click or press Space');
      else if (phase === 'count') word(String(Math.max(1, Math.ceil(pt / 0.6))));
      else if (phase === 'goal') word(M.over >= 0 ? (M.two ? 'Winner' : M.over === 0 ? 'You win' : 'Game over') : 'Goal', null, M.lastGoal);
      C.el.classList.toggle('ah-play', phase === 'play' && !!mouse);
    }

    F.peek = () => ({ S, M, H, phase, B: !!B, view, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(); return view.rot ? [r.left + view.ox + (H - y) * view.s, r.top + view.oy + x * view.s] : [r.left + view.ox + x * view.s, r.top + view.oy + y * view.s]; } });   // for tests

    // ---- go on where it was left
    const was = cleanMatch(P.match);
    if (was && (was.s[0] || was.s[1] || len(was.p.vx, was.p.vy) > 1)) {
      M = { two: was.two, lvl: was.lvl, to: was.to, s: was.s, over: -1 }; S = game(); Object.assign(S.p, was.p); S.m.forEach((m, i) => { m.x = m.tx = was.m[i].x; m.y = m.ty = was.m[i].y; });
      B = M.two ? null : brain(M.lvl, Date.now()); phase = 'paused'; head(); layout(); draw();
    } else { fresh(false); if (B) F.coach(F.touch ? 'Drag your paddle and hit the puck' : 'Move the mouse to steer your paddle'); }
  }

  Cade.registerWidget({
    name: 'Air Hockey',
    description: 'Two players on one phone or against the computer — a fast puck, lively walls, first to seven',
    icon: '🏒',
    tags: 'game,sports,action,2 player,cpu,air hockey,puck,paddle,table,arcade,multiplayer,versus,physics',
    open
  });
})();
