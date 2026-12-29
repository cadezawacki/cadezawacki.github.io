/* Planet Drop — drop planets into the box; two alike become the next larger one, up to the Sun.
 * The physics is its own: circles, fixed steps of 1/120 s with several solver rounds, friction and
 * rolling, piles that come to rest and sleep. The same seed and the same drops make the same game.
 * Physics and rules need no page: node txt/widgets/planetdrop/planetdrop.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The box is W wide and H deep, y downward; above LINE is the room for dropping.
  // =========================================================================
  const W = 10, H = 15, LINE = 3.1, DT = 1 / 120, GRAV = 26, ROUNDS = 8;
  const BODIES = ['Pluto', 'Moon', 'Mercury', 'Mars', 'Venus', 'Earth', 'Neptune', 'Uranus', 'Saturn', 'Jupiter', 'Sun'];
  const R = [0.42, 0.54, 0.68, 0.84, 1.02, 1.22, 1.45, 1.7, 2.0, 2.36, 2.78];
  const SUN = 10, POINTS = k => ((k + 1) * (k + 2)) / 2;      // making body k
  const DROPS = [3, 3, 2, 2, 1];                               // how often each of the first five comes

  function rnd(G) {                                            // repeatable chance, kept as one number
    let t = (G.r = (G.r + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(G) { let x = rnd(G) * 11; for (let k = 0; k < DROPS.length; k++) { x -= DROPS[k]; if (x < 0) return k; } return 0; }

  function start(seed) {
    const G = { r: K.hash(String(seed == null ? 'planetdrop' : seed)) | 0, bodies: [], id: 0, t: 0, score: 0, top: 0, suns: 0, drops: 0, chain: 0, calm: 0, danger: 0, over: false, undo: 3, shake: 1, events: [] };
    G.cur = pick(G); G.next = pick(G);
    return G;
  }
  const body = (G, k, x, y) => ({ id: ++G.id, k, x, y, px: x, py: y, vx: 0, vy: 0, r: R[k], a: 0, w: 0, still: 0, z: 0, grow: 0, touch: 0, born: G.t });

  // Where a body may be dropped from, and the drop itself
  const spawnY = k => Math.max(R[k] + 0.05, LINE - R[k] - 0.25);
  const aim = (k, x) => K.clamp(x, R[k], W - R[k]);
  function drop(G, x) {
    if (G.over) return null;
    const b = body(G, G.cur, aim(G.cur, x), spawnY(G.cur));
    b.vy = 2;
    G.bodies.push(b); G.drops++; G.chain = 0; G.calm = 0; if (b.k > G.top) G.top = b.k;
    G.cur = G.next; G.next = pick(G);
    return b;
  }

  // wake a body and, with it, whatever rests on it
  function wake(G, b) {
    const q = [b];
    while (q.length) { const x = q.pop(); if (!x.z) { x.still = 0; continue; } x.z = 0; x.still = 0; G.bodies.forEach(o => { if (o.z && o.y < x.y + 0.1 && Math.hypot(o.x - x.x, o.y - x.y) < o.r + x.r + 0.08) q.push(o); }); }
  }

  // One step of 1/120 s
  function step(G) {
    if (G.over) return;
    const bs = G.bodies, dt = DT;
    G.t++;
    for (const b of bs) {
      if (b.grow > 0) { b.grow--; const want = R[b.k]; b.r += (want - b.r) / (b.grow + 1); }
      if (b.z) continue;
      b.vy += GRAV * dt;
      const v = Math.hypot(b.vx, b.vy); if (v > 40) { b.vx *= 40 / v; b.vy *= 40 / v; }     // never faster than a radius a step
      b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt;
    }
    const merges = [], seen = new Set();
    let order = bs.slice().sort((a, b) => a.x - a.r - b.x + b.r);
    for (let it = 0; it < ROUNDS; it++) {
      for (let i = 0; i < order.length; i++) {
        const a = order[i];
        for (let j = i + 1; j < order.length; j++) {
          const b = order[j];
          if (b.x - b.r - (a.x + a.r) > 0.02) break;            // sorted by left edges: nothing further can touch a
          let dx = b.x - a.x, dy = b.y - a.y; const min = a.r + b.r, d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || 1e-6; if (!d2) { dx = 1e-3; dy = 0; }
          if (a.k === b.k && a.k <= SUN && !seen.has(a.id) && !seen.has(b.id)) { seen.add(a.id); seen.add(b.id); merges.push([a, b]); continue; }
          if (seen.has(a.id) || seen.has(b.id)) continue;
          const over = min - d, nx = dx / d, ny = dy / d;
          if (a.z && (over > 0.06 || (over > 0.008 && Math.abs(b.vx) + Math.abs(b.vy) > 0.6))) wake(G, a);
          if (b.z && (over > 0.06 || (over > 0.008 && Math.abs(a.vx) + Math.abs(a.vy) > 0.6))) wake(G, b);
          const ma = (a.z ? 0.25 : 1) / (a.r * a.r), mb = (b.z ? 0.25 : 1) / (b.r * b.r), m = ma + mb;     // what sleeps is heavier, and is moved without waking
          const push = over * 0.8 / m;
          a.x -= nx * push * ma; a.y -= ny * push * ma; b.x += nx * push * mb; b.y += ny * push * mb;
          a.touch = b.touch = 1;
        }
      }
      for (const b of bs) {                                    // the walls and the floor
        if (b.x < b.r) b.x = b.r; else if (b.x > W - b.r) b.x = W - b.r;
        if (b.y > H - b.r) { b.y = H - b.r; b.touch = 1; }
      }
      if (it === 1) order = bs.slice().sort((a, b) => a.x - a.r - b.x + b.r);
    }
    // speeds from where the bodies went; friction where they touch; rolling
    for (const b of bs) {
      if (b.z || seen.has(b.id)) continue;
      // the speed gained from being pushed apart is limited: a squeezed body must not shoot away
      const was = Math.hypot(b.vx, b.vy) + 2.5;
      b.vx = (b.x - b.px) / dt; b.vy = (b.y - b.py) / dt;
      const now = Math.hypot(b.vx, b.vy); if (now > was) { b.vx *= was / now; b.vy *= was / now; }
      const floor = b.y >= H - b.r - 0.002, wall = b.x <= b.r + 0.002 || b.x >= W - b.r - 0.002;
      if (floor) { b.vx *= 0.985; if (b.vy > 0) b.vy = 0; }
      if (wall) b.vy *= 0.985;
      const sp = Math.abs(b.vx) + Math.abs(b.vy), damp = b.touch && sp < 0.8 ? 0.94 : 0.9985;           // slow and touching: it comes to rest, no creeping
      b.vx *= damp; if (b.vy < 0 || !b.touch || sp >= 0.8) b.vy *= damp;
      const roll = floor ? b.vx / b.r : b.touch ? b.vx / b.r * 0.6 : b.w;
      b.w += (roll - b.w) * 0.25; b.a += b.w * dt;
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {   // friction between bodies (only those that touch)
      const a = bs[i], b = bs[j]; if (a.z && b.z) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r + 0.004; if (dx * dx + dy * dy > min * min || seen.has(a.id) || seen.has(b.id)) continue;
      const d = Math.hypot(dx, dy) || 1, tx = -dy / d, ty = dx / d, rel = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty, ma = a.z ? 0 : 1 / (a.r * a.r), mb = b.z ? 0 : 1 / (b.r * b.r), m = ma + mb;
      if (!m) continue;
      const j2 = rel * 0.08 / m;
      a.vx += tx * j2 * ma; a.vy += ty * j2 * ma; b.vx -= tx * j2 * mb; b.vy -= ty * j2 * mb;
    }
    // two alike that touch become one; two Suns go
    for (const [a, b] of merges) {
      const k = a.k + 1, ma = a.r * a.r, mb = b.r * b.r;
      G.bodies.splice(G.bodies.indexOf(a), 1); G.bodies.splice(G.bodies.indexOf(b), 1);
      G.chain++;
      const x = (a.x * ma + b.x * mb) / (ma + mb), y = (a.y * ma + b.y * mb) / (ma + mb), gain = (k > SUN ? 100 : POINTS(k)) * (1 + (G.chain - 1) * 0.5);
      G.score += Math.round(gain);
      G.bodies.forEach(o => { if (o.z && Math.hypot(o.x - x, o.y - y) < o.r + R[Math.min(k, SUN)] + 1) wake(G, o); });
      if (k > SUN) { G.suns++; G.events.push({ e: 'sun', x, y, k: SUN, pts: Math.round(gain), chain: G.chain }); continue; }
      const n = body(G, k, x, y);
      n.vx = (a.vx * ma + b.vx * mb) / (ma + mb); n.vy = Math.min(0, (a.vy * ma + b.vy * mb) / (ma + mb)) - 1.2;
      n.r = (a.r + b.r) / 2 * 1.05; n.grow = 12; n.touch = 1; n.a = (a.a + b.a) / 2;
      n.x = K.clamp(n.x, R[k], W - R[k]); n.y = Math.min(n.y, H - R[k]);
      G.bodies.push(n);
      if (k > G.top) G.top = k;
      G.events.push({ e: 'merge', x, y, k, pts: Math.round(gain), chain: G.chain });
    }
    // rest: what has hardly moved for a while sleeps
    let awake = 0;
    for (const b of bs) {
      if (b.z) continue;
      if (Math.abs(b.vx) + Math.abs(b.vy) < 0.18 && b.touch && !b.grow) { if (++b.still > 36) { b.z = 1; b.vx = b.vy = b.w = 0; } }
      else b.still = 0;
      if (!b.z) awake++;
    }
    // over the line for 1.5 s ends it (only what has landed counts)
    const high = G.bodies.some(b => b.touch && G.t - b.born > 60 && b.y - b.r < LINE);
    G.danger = high ? G.danger + dt : 0;
    if (G.danger >= 1.5) G.over = true;
    G.calm = awake ? 0 : G.calm + 1;
  }
  const resting = G => G.bodies.every(b => b.z);
  // run until all is at rest (or the game ends): → steps taken
  function settle(G, most) { let n = 0; while (!G.over && !resting(G) && n < (most || 6000)) { step(G); n++; } return n; }
  // How close the pile is to the line: 0 far … 1 on it
  const near = G => { let top = H; G.bodies.forEach(b => { if (b.touch && G.t - b.born > 30) top = Math.min(top, b.y - b.r); }); return K.clamp(1 - (top - LINE) / 2.2, 0, 1); };
  // Where a body dropped at x would first meet something (for the faint line)
  function lands(G, k, x) {
    const r = R[k]; x = aim(k, x); let y = H - r;
    G.bodies.forEach(b => { const dx = Math.abs(b.x - x), m = b.r + r; if (dx < m) { const yy = b.y - Math.sqrt(m * m - dx * dx); if (yy < y) y = yy; } });
    return y;
  }
  // A Shake: the box jolts, everything flies up a little
  function shake(G) {
    if (G.over || G.shake < 1) return false;
    G.shake--;
    G.bodies.forEach(b => { b.z = 0; b.still = 0; b.vy -= 5 + rnd(G) * 4; b.vx += (rnd(G) - 0.5) * 6; b.w += (rnd(G) - 0.5) * 8; });
    return true;
  }

  // What is kept of a game in play, and brought back: anything broken → null
  const save = G => JSON.parse(JSON.stringify(Object.assign({}, G, { events: [] })));
  function revive(g) {
    try {
      if (!g || !Array.isArray(g.bodies) || g.over) return null;
      const num = v => typeof v === 'number' && isFinite(v), G = start(1);
      ['r', 'id', 't', 'score', 'top', 'suns', 'drops', 'undo', 'shake', 'cur', 'next'].forEach(k => { if (!num(g[k])) throw k; });
      if (g.cur < 0 || g.cur > 4 || g.next < 0 || g.next > 4) return null;
      Object.assign(G, { r: g.r | 0, id: g.id | 0, t: g.t | 0, score: Math.max(0, g.score | 0), top: K.clamp(g.top | 0, 0, SUN), suns: Math.max(0, g.suns | 0), drops: Math.max(0, g.drops | 0), undo: K.clamp(g.undo | 0, 0, 3), shake: K.clamp(g.shake | 0, 0, 1), cur: g.cur | 0, next: g.next | 0, chain: 0, calm: 0, danger: 0 });
      G.bodies = g.bodies.filter(b => b && num(b.x) && num(b.y) && Number.isInteger(b.k) && b.k >= 0 && b.k <= SUN).slice(0, 200).map(b => {
        const k = b.k, x = K.clamp(b.x, R[k], W - R[k]), y = K.clamp(b.y, -4, H - R[k]);
        return { id: b.id | 0, k, x, y, px: x, py: y, vx: num(b.vx) ? K.clamp(b.vx, -40, 40) : 0, vy: num(b.vy) ? K.clamp(b.vy, -40, 40) : 0, r: R[k], a: num(b.a) ? b.a % 100 : 0, w: 0, still: 0, z: 0, grow: 0, touch: 1, born: G.t - 999 };
      });
      G.bodies.forEach(b => { if (b.k > G.top) G.top = b.k; });
      return G;
    } catch (e) { return null; }
  }

  // What is kept on all devices: best score, best body reached, Suns made, games
  function clean(raw) {
    const n = v => Math.max(0, Math.floor(+v) || 0);
    return { best: n(raw.best), top: Math.min(SUN, n(raw.top)), suns: n(raw.suns), games: n(raw.games) };
  }
  const merge = (a, b) => ({ best: Math.max(a.best, b.best), top: Math.max(a.top, b.top), suns: Math.max(a.suns, b.suns), games: Math.max(a.games, b.games) });

  const Game = { W, H, LINE, DT, R, BODIES, SUN, POINTS, start, drop, step, settle, resting, near, lands, aim, spawnY, shake, save, revive, clean, merge, rnd };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The looks: each body drawn once per size, its pattern turning with it, its light not
  // =========================================================================
  const BASE = ['#cdb79e', '#c4c6c9', '#a39486', '#d0673f', '#e6c47c', '#3b7dd8', '#3f63d8', '#86d3de', '#e2c37e', '#d9b48a', '#ffc23a'];
  function surface(g, k, r) {                               // the pattern of body k on a disc of radius r around 0, 0
    const q = K.rng('planet' + k), blob = (x, y, rr, c) => { g.fillStyle = c; g.beginPath(); g.arc(x * r, y * r, rr * r, 0, 7); g.fill(); };
    const crater = (x, y, rr, dark, lite) => { blob(x, y, rr, dark); blob(x + rr * 0.15, y + rr * 0.15, rr * 0.72, lite); };
    const band = (y, h, c) => { g.fillStyle = c; g.fillRect(-r, y * r, 2 * r, h * r); };
    g.fillStyle = BASE[k]; g.fillRect(-r, -r, 2 * r, 2 * r);
    if (k === 0) { for (let i = 0; i < 5; i++) blob(q() * 1.4 - 0.7, q() * 1.4 - 0.7, 0.18 + q() * 0.2, '#ab957f'); g.fillStyle = '#f1e6d4'; g.beginPath(); g.arc(0.08 * r, 0.12 * r, 0.24 * r, 0, 7); g.arc(0.42 * r, 0.12 * r, 0.24 * r, 0, 7); g.fill(); g.beginPath(); g.moveTo(-0.15 * r, 0.2 * r); g.lineTo(0.65 * r, 0.2 * r); g.lineTo(0.25 * r, 0.7 * r); g.fill(); }
    if (k === 1) { blob(-0.3, -0.25, 0.32, '#a3a6aa'); blob(0.2, -0.35, 0.22, '#a3a6aa'); blob(0.1, 0.25, 0.25, '#a9acb0'); for (let i = 0; i < 6; i++) crater(q() * 1.5 - 0.75, q() * 1.5 - 0.75, 0.06 + q() * 0.1, '#9a9da1', '#cfd1d3'); }
    if (k === 2) { for (let i = 0; i < 11; i++) crater(q() * 1.6 - 0.8, q() * 1.6 - 0.8, 0.05 + q() * 0.12, '#85776b', '#b1a396'); }
    if (k === 3) { for (let i = 0; i < 5; i++) blob(q() * 1.4 - 0.7, q() * 1 - 0.4, 0.15 + q() * 0.25, '#a84a2d'); g.fillStyle = '#fbf2ea'; g.beginPath(); g.ellipse(0, -0.92 * r, 0.5 * r, 0.22 * r, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0.1 * r, 0.95 * r, 0.3 * r, 0.12 * r, 0, 0, 7); g.fill(); }
    if (k === 4) { g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? 'rgba(255,250,235,.38)' : 'rgba(190,130,60,.28)'; g.lineWidth = r * (0.12 + q() * 0.1); g.beginPath(); g.arc(-0.2 * r, (i - 2.5) * 0.36 * r - r * 0.9, r * 1.1, 0.35 * Math.PI, 0.75 * Math.PI); g.stroke(); } }
    if (k === 5) {
      g.fillStyle = '#4fa55a';
      [[-0.45, -0.2, 0.32], [-0.25, 0.15, 0.26], [-0.55, 0.3, 0.2], [0.35, -0.4, 0.26], [0.5, -0.1, 0.2], [0.3, 0.45, 0.24]].forEach(([x, y, rr]) => { g.beginPath(); g.arc(x * r, y * r, rr * r, 0, 7); g.fill(); });
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineCap = 'round'; g.lineWidth = r * 0.1;
      [[-0.1, -0.6, 0.5], [0.1, 0.05, 0.6], [-0.2, 0.75, 0.45]].forEach(([x, y, l]) => { g.beginPath(); g.moveTo((x - l / 2) * r, y * r); g.quadraticCurveTo(x * r, (y - 0.12) * r, (x + l / 2) * r, y * r); g.stroke(); });
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(0, -0.97 * r, 0.45 * r, 0.12 * r, 0, 0, 7); g.fill();
    }
    if (k === 6) { band(-0.55, 0.12, 'rgba(255,255,255,.14)'); band(-0.1, 0.2, 'rgba(20,30,110,.25)'); band(0.35, 0.1, 'rgba(255,255,255,.12)'); g.fillStyle = '#26399a'; g.beginPath(); g.ellipse(-0.25 * r, 0.05 * r, 0.25 * r, 0.13 * r, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(0.2 * r, -0.3 * r, 0.18 * r, 0.05 * r, 0, 0, 7); g.fill(); }
    if (k === 7) { band(-0.5, 0.18, 'rgba(255,255,255,.14)'); band(0.25, 0.16, 'rgba(40,120,140,.14)'); g.strokeStyle = 'rgba(235,250,255,.55)'; g.lineWidth = Math.max(1, r * 0.05); g.beginPath(); g.ellipse(0, 0, 0.16 * r, 1.2 * r, 0.25, 0, 7); g.stroke(); }
    if (k === 8 || k === 9) {
      const st = k === 8 ? ['#eed7a2', '#c9a764', '#f3e2bb', '#b99657', '#e8cf95'] : ['#efdcc0', '#b9784f', '#f3e5cf', '#c88d60', '#e7cfae', '#a9653f'];
      st.forEach((c, i) => band(-1 + i * 2 / st.length + (q() - 0.5) * 0.05, 2 / st.length + 0.02, c));
      if (k === 9) { g.fillStyle = '#c4553a'; g.beginPath(); g.ellipse(0.28 * r, 0.3 * r, 0.26 * r, 0.14 * r, 0, 0, 7); g.fill(); g.strokeStyle = '#e4a47c'; g.lineWidth = r * 0.04; g.stroke(); }
    }
    if (k === 10) {
      const sg = g.createRadialGradient(0, 0, 0, 0, 0, r); sg.addColorStop(0, '#fff7c2'); sg.addColorStop(0.55, '#ffcf45'); sg.addColorStop(1, '#f28a1d'); g.fillStyle = sg; g.fillRect(-r, -r, 2 * r, 2 * r);
      for (let i = 0; i < 40; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 0.9; blob(Math.cos(a) * d, Math.sin(a) * d, 0.04 + q() * 0.05, q() < 0.5 ? 'rgba(255,255,220,.45)' : 'rgba(230,120,20,.25)'); }
    }
  }
  function sprite(k, rp, shade, col) {
    const d = Math.ceil(rp * 2 + 4), cv = document.createElement('canvas'); cv.width = cv.height = d;
    const g = cv.getContext('2d'), br = k === 8 ? rp * 0.6 : rp;
    g.translate(d / 2, d / 2);
    const ring = front => { g.save(); g.rotate(-0.32); g.beginPath(); g.ellipse(0, 0, rp * 0.97, rp * 0.3, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); g.lineWidth = rp * 0.15; g.strokeStyle = '#d6bd86'; g.stroke(); g.lineWidth = rp * 0.04; g.strokeStyle = 'rgba(120,90,40,.55)'; g.beginPath(); g.ellipse(0, 0, rp * 0.9, rp * 0.27, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); g.stroke(); g.restore(); };
    if (shade) {                                             // the light from the upper left, the same whatever the turn
      const sg = g.createRadialGradient(-br * 0.38, -br * 0.42, br * 0.05, 0, 0, br * 1.02);
      sg.addColorStop(0, k === 10 ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.32)'); sg.addColorStop(0.45, 'rgba(255,255,255,0)'); sg.addColorStop(1, k === 10 ? 'rgba(160,60,0,.25)' : 'rgba(0,0,0,.42)');
      g.fillStyle = sg; g.beginPath(); g.arc(0, 0, br, 0, 7); g.fill();
      g.lineWidth = Math.max(1, rp * 0.035); g.strokeStyle = col.dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(0, 0, br, 0, 7); g.stroke();
      return cv;
    }
    if (k === 8) ring(false);
    g.save(); g.beginPath(); g.arc(0, 0, br, 0, 7); g.clip(); surface(g, k, br); g.restore();
    if (k === 8) ring(true);
    return cv;
  }

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('planetdrop.css');
  const ID = 'planetdrop';

  function open() {
    const F = K.panel({
      id: ID, title: '🪐 Planet Drop', game: true, sound: true, size: [420, 680],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k">Score</span><b class="ck-v" data-v="score">0</b></div>
          <div class="ck-stat"><span class="ck-k">Best</span><b class="ck-v" data-v="best">0</b></div>
          <div class="ck-stat pd-next"><span class="ck-k">Next</span><b class="ck-v" data-v="next"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo" aria-label="Undo the last drop">${K.icon('undo')}Undo<sup></sup></button>
          <button class="ck-tool" data-act="shake" aria-label="Shake the box">${K.icon('bolt')}Shake<sup></sup></button>
          <button class="ck-tool" data-act="fresh">${K.icon('restart')}New game</button>
        </div>`,
      help: `<p><b>Move your finger</b> anywhere to aim, <b>let go</b> to drop.</p>
        <p>Two alike that touch become the next larger one: Pluto, Moon, Mercury, Mars, Venus, Earth, Neptune, Uranus, Saturn, Jupiter, and the Sun. Two Suns make room.</p>
        <p>Merges that follow one another count more.</p>
        <p>When the pile stays over the line, the game is over.</p>
        <p>One <b>Shake</b> and three <b>Undo</b>s a game.</p>
        <p><kbd>←</kbd> <kbd>→</kbd> aim, <kbd>Space</kbd> drop, <kbd>Z</kbd> undo, <kbd>S</kbd> shake.</p>`,
      layout, save: keep, pause: () => { keep(); }, resume: () => { last = 0; L.start(); },
      keys(k) {
        if (k === 'ArrowLeft' || k === 'ArrowRight') { hx = aim(G.cur, hx + (k === 'ArrowLeft' ? -0.35 : 0.35)); showAim = 1.2; L.start(); return true; }
        if (k === ' ' || k === 'Enter' || k === 'ArrowDown') { let_go(); return true; }
        if (k === 'z' || k === 'undo') { acts.undo(); return true; }
        if (k === 's') { acts.shake(); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { game: null, past: null, x: 5 });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    let G = null, past = [], hx = 5, holding = false, ready = 1, showAim = 0, jolt = 0, acc = 0, last = 0, ended = false;
    let sc = 30, ox = 0, oy = 0, strip = 0, sprites = {}, fx = [], newTop = 0;

    function begin(g, was) {
      G = g; past = was || []; ended = false; fx = []; ready = 1; acc = 0; newTop = G.top;
      hx = aim(G.cur, P.x || W / 2);
      F.unsheet(); layout(); hud(); keep(); L.start();
      if (!G.drops) F.coach('Move your finger to aim, let go to drop'); else F.coach.done();
    }
    function keep() { if (!G) return; P.set('game', G.over ? null : save(G)); P.set('past', past); P.set('x', hx); }

    // ---- the finger: anywhere on the board aims, letting go drops
    F.off(K.drag(F.q('.ck-stage'), {
      down(p) { if (!G || G.over) return false; holding = true; follow(p); return true; },
      move(p) { follow(p); },
      up() { holding = false; let_go(); },
      cancel() { holding = false; L.start(); }
    }));
    const stageX = () => C.el.getBoundingClientRect().left - F.q('.ck-stage').getBoundingClientRect().left;
    function follow(p) { hx = aim(G.cur, (p.x - stageX() - ox) / sc); showAim = 1; L.start(); }
    function let_go() {
      if (!G || G.over || ready < 1) return;
      past.push(save(G)); if (past.length > 3) past.shift();
      const b = drop(G, hx);
      if (!b) return;
      ready = 0; showAim = 0; F.coach.done(); F.play('put', { up: -b.k * 2 }); F.buzz(4);
      F.say(BODIES[b.k] + ' dropped. Next: ' + BODIES[G.cur]);
      hud(); keep(); L.start();
    }
    const acts = {
      undo() {
        if (!G || G.over || !G.undo || !past.length) return;
        const left = G.undo - 1, shakes = G.shake, back = revive(past.pop());
        if (!back) return;
        back.undo = left; back.shake = Math.min(back.shake, shakes);
        G = back; ready = 1; fx = []; hx = aim(G.cur, hx); newTop = G.top; F.play('slide'); hud(); keep(); L.start();
      },
      shake() {
        if (!G || !shake(G)) return;
        jolt = 0.45; F.play('roll'); F.buzz(20); hud(); L.start();
      },
      fresh() {
        if (!G) return;
        if (!G.drops) return;
        const was = save(G), wasPast = past.slice(), over = G.over;
        if (!over) count(1);                                        // a record counts in a game that is left, too
        begin(start('planetdrop:' + Date.now()));
        if (!over) F.snack('New game', 'Undo', () => { const g = revive(was); if (!g) return; G = g; count(-1); begin(g, wasPast); });      // a finished game does not come back
      }
    };
    F.acts(acts);

    // ---- time goes on in fixed steps
    function frame(dt) {
      if (!G) return;
      if (!G.over) {
        acc = Math.min(acc + dt, 0.1);
        let n = 0;
        while (acc >= DT && n < 12) { step(G); acc -= DT; n++; }
        G.events.splice(0).forEach(happened);
      }
      if (ready < 1) ready = Math.min(1, ready + dt / 0.38);
      if (showAim > 0 && !holding) showAim = Math.max(0, showAim - dt);
      if (jolt > 0) jolt = Math.max(0, jolt - dt);
      fx = fx.filter(f => { f.t += dt; if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 9 * dt; } return f.t < f.end; });
      draw();
      if (G.over && !ended) end();
      if (G.over || (resting(G) && ready >= 1 && !holding && !showAim && !jolt && !fx.length && !G.danger)) { L.stop(); if (!G.over) keep(); }
    }
    function happened(e) {
      const big = e.e === 'sun' ? 3.2 : R[e.k];
      fx.push({ ring: 1, x: e.x, y: e.y, r: big, t: 0, end: 0.4, c: BASE[e.k] });
      if (!K.still()) for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 4; fx.push({ x: e.x + Math.cos(a) * big * 0.8, y: e.y + Math.sin(a) * big * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: 0, end: 0.5, c: BASE[e.k] }); }
      fx.push({ text: '+' + e.pts + (e.chain > 1 ? ' ×' + e.chain : ''), x: e.x, y: e.y - big, t: 0, end: 0.9, big: e.chain > 1 });
      F.play(e.e === 'sun' ? 'win' : e.chain > 2 ? 'combo' : 'pop', { up: Math.min(12, e.k) - 4 }); F.buzz(e.k > 6 ? 16 : 8);
      if (e.e === 'sun') { F.flash('Two Suns: room for more'); F.confetti(); }
      else if (e.k > newTop && e.k >= 5) { newTop = e.k; F.flash(BODIES[e.k] + (e.k > D.state.top ? ' — the first' : ''), 1100); if (e.k === SUN) F.confetti(); }
      hud();
    }

    // this game goes into the lasting numbers (1), or out again (-1: it is played on after all)
    function count(way) {
      const S = D.state;
      S.best = Math.max(S.best, G.score); S.top = Math.max(S.top, G.top);
      S.suns = Math.max(0, S.suns + way * G.suns); S.games = Math.max(0, S.games + way); D.save();
    }
    function end() {
      ended = true;
      const best = G.score > D.state.best, first = G.top > D.state.top;
      count(1);
      P.set('game', null); P.set('past', []);
      F.play('lose'); F.buzz(30);
      F.later(() => F.result({ title: 'The box is full', rows: [['Score', K.num(G.score), best && G.score > 0], ['Largest', BODIES[G.top], first]].concat(G.suns ? [['Suns', G.suns]] : []), party: best && G.score > 0,
        buttons: [{ label: 'New game', go: true, icon: 'restart', run: () => begin(start('planetdrop:' + Date.now())) }] }), 700);
    }

    // ---- what is shown around the box
    const icons = {};
    function icon(k) { if (!icons[k]) { const c = document.createElement('canvas'), px = 44; c.width = c.height = px; const g = c.getContext('2d'), col = K.colors(); g.drawImage(sprite(k, 20, false, col), 0, 0); g.drawImage(sprite(k, 20, true, col), 0, 0); icons[k] = c.toDataURL(); } return icons[k]; }
    function hud() {
      if (!G) return;
      F.q('[data-v="score"]').textContent = K.num(G.score);
      F.q('[data-v="best"]').textContent = K.num(Math.max(D.state.best, G.score));
      F.q('[data-v="next"]').innerHTML = `<img src="${icon(G.next)}" alt="${BODIES[G.next]}"><span>${BODIES[G.next]}</span>`;
      const u = F.q('[data-act="undo"]'), s = F.q('[data-act="shake"]');
      u.querySelector('sup').textContent = G.undo; u.disabled = G.over || !G.undo || !past.length;
      s.querySelector('sup').textContent = G.shake; s.disabled = G.over || !G.shake || !G.bodies.length;
      F.q('[data-act="fresh"]').disabled = !G.drops;
      C.el.setAttribute('aria-label', 'Box with ' + K.plural(G.bodies.length, 'body', 'bodies') + '. In hand: ' + BODIES[G.cur] + '. Largest so far: ' + BODIES[G.top]);
    }
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      strip = Math.max(22, Math.min(34, h * 0.05));
      sc = Math.min((w - 6) / W, (h - strip - 4) / H);
      const bw = Math.round(W * sc), bh = Math.round(H * sc);
      C.size(bw + 6, bh + strip + 4);
      ox = 3; oy = strip;
      sprites = {}; draw();
    }
    F.onTheme(() => { sprites = {}; for (const k in icons) delete icons[k]; hud(); draw(); });
    function art(k, shade) { const key = k + (shade ? 's' : ''); return sprites[key] || (sprites[key] = sprite(k, R[k] * sc * C.k, shade, K.colors())); }
    function body(g, k, x, y, r, a, alpha) {
      const p = art(k, false), s = art(k, true), size = (p.width / C.k) * (r / R[k]);
      g.globalAlpha = alpha == null ? 1 : alpha;
      g.save(); g.translate(ox + x * sc, oy + y * sc); g.rotate(a);
      g.drawImage(p, -size / 2, -size / 2, size, size); g.restore();
      g.drawImage(s, ox + x * sc - size / 2, oy + y * sc - size / 2, size, size);
      g.globalAlpha = 1;
    }
    function draw() {
      if (!G) return;
      const g = C.clear(), col = K.colors(), shake = jolt > 0 && !K.still() ? Math.sin(jolt * 70) * jolt * 14 : 0, t = performance.now() / 1000;
      // the row of sizes: what was reached is bright
      const total = R.reduce((s, r) => s + 2 * (3 + r * 2.4), 0) + 10 * 4, k0 = Math.min(1, (C.w - 8) / total);
      let x = (C.w - total * k0) / 2;
      for (let k = 0; k <= SUN; k++) { const r = (3 + R[k] * 2.4) * k0, on = k <= Math.max(G.top, 4); g.globalAlpha = on ? 1 : 0.28; g.fillStyle = BASE[k]; g.beginPath(); g.arc(x + r, strip / 2, r, 0, 7); g.fill(); if (k === 8) { g.strokeStyle = BASE[k]; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x + r, strip / 2, r * 1.5, r * 0.45, -0.3, 0, 7); g.stroke(); } x += 2 * r + 4 * k0; }
      g.globalAlpha = 1;
      g.save(); g.translate(shake, 0);
      // the box
      const bw = W * sc, bh = H * sc;
      K.rr(g, ox, oy, bw, bh, 10); g.fillStyle = K.mix(col.surface, col.text, col.dark ? 0.035 : 0.025); g.fill();
      g.lineWidth = 3; g.strokeStyle = K.mix(col.surface, col.text, col.dark ? 0.28 : 0.22); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(ox + 1.5, oy + LINE * sc * 0.6); g.lineTo(ox + 1.5, oy + bh - 10); g.quadraticCurveTo(ox + 1.5, oy + bh - 1.5, ox + 10, oy + bh - 1.5); g.lineTo(ox + bw - 10, oy + bh - 1.5); g.quadraticCurveTo(ox + bw - 1.5, oy + bh - 1.5, ox + bw - 1.5, oy + bh - 10); g.lineTo(ox + bw - 1.5, oy + LINE * sc * 0.6); g.stroke();
      // the line, only when the pile comes close to it
      const n = near(G), warn = G.danger > 0;
      if (n > 0.25 || warn) { g.setLineDash([7, 6]); g.lineWidth = 2; g.strokeStyle = K.alpha(col.error, warn ? 0.55 + 0.45 * Math.sin(t * 14) : (n - 0.25) * 1.2); g.beginPath(); g.moveTo(ox + 4, oy + LINE * sc); g.lineTo(ox + bw - 4, oy + LINE * sc); g.stroke(); g.setLineDash([]); }
      // where the one in hand falls
      if (!G.over && ready >= 1) {
        const k = G.cur, y0 = spawnY(k), y1 = lands(G, k, hx), a = holding || showAim ? 0.5 : 0.2;
        g.strokeStyle = K.alpha(col.text, a * 0.6); g.lineWidth = 1.5; g.setLineDash([3, 5]);
        g.beginPath(); g.moveTo(ox + hx * sc, oy + (y0 + R[k]) * sc + 3); g.lineTo(ox + hx * sc, oy + (y1 + R[k]) * sc); g.stroke(); g.setLineDash([]);
      }
      G.bodies.forEach(b => body(g, b.k, b.x, b.y, b.r, b.a, warn && b.y - b.r < LINE ? 0.55 + 0.45 * Math.sin(t * 14) : 1));
      if (!G.over) { const k = G.cur, e = 1 - Math.pow(1 - ready, 3); body(g, k, hx, spawnY(k), R[k] * (0.4 + 0.6 * e), 0, e); }
      g.restore();
      fx.forEach(f => {
        const k = f.t / f.end, X = ox + f.x * sc, Y = oy + f.y * sc;
        if (f.ring) { g.globalAlpha = 1 - k; g.strokeStyle = col.dark ? '#ffffff' : K.mix(f.c, '#000000', 0.2); g.lineWidth = 3 * (1 - k) + 1; g.beginPath(); g.arc(X, Y, f.r * sc * (1 + k * 0.6), 0, 7); g.stroke(); }
        else if (f.text) { g.globalAlpha = Math.min(1, (1 - k) * 2.5); g.font = '800 ' + (f.big ? 17 : 14) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = col.dark ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.85)'; g.strokeText(f.text, X, Y - k * 26); g.fillStyle = f.big ? col.accent : col.text; g.fillText(f.text, X, Y - k * 26); }
        else { g.globalAlpha = 1 - k; g.fillStyle = f.c; g.beginPath(); g.arc(X, Y, Math.max(1.2, sc * 0.08 * (1 - k)), 0, 7); g.fill(); }
      });
      g.globalAlpha = 1;
    }

    F.peek = () => ({ G, ready, past: past.length, x: x => { const r = C.el.getBoundingClientRect(); return r.left + ox + x * sc; }, y: y => { const r = C.el.getBoundingClientRect(); return r.top + oy + y * sc; } });   // for tests

    // ---- go on where it was left
    const was = revive(P.game);
    begin(was || start('planetdrop:' + Date.now()), was && Array.isArray(P.past) ? P.past.filter(Boolean).slice(-3) : []);
  }

  Cade.registerWidget({
    name: 'Planet Drop',
    description: 'Drop planets into the box; two alike become the next larger one, up to the Sun',
    icon: '🪐',
    tags: 'game,puzzle,merge,physics,drop,planets,suika,watermelon,space,sun',
    open
  });
})();
