/* Museum Traffic — a living museum. The doors are open, visitors stream in, and you drag the pieces and
 * the wall panels under their eyes. Everybody heads for the cow the moment they can see it (and for the
 * exit while they can't); on the way they look at whatever quiet piece is near and in sight, and every
 * look fills its heart. Too many people in one spot and they grumble and walk out.
 * Fill every heart before closing time, lose no more than three.
 * The rules need no page and are the same everywhere (K.rng, fixed steps): node museumtraffic.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Pieces. w × h cells (rot 1 swaps them). land: everybody wants to see it; quiet: has a heart;
  // sight: blocks the view; seat: the tired sit there. Everything blocks the way.
  // =========================================================================
  const KINDS = {
    cow:    { name: 'Prize cow', w: 2, h: 2, land: 1 },
    vase:   { name: 'Vase', w: 1, h: 1, quiet: 1 },
    case:   { name: 'Little case', w: 1, h: 1, quiet: 1 },
    easel:  { name: 'Small painting', w: 1, h: 1, quiet: 1 },
    bust:   { name: 'Bust', w: 1, h: 1, quiet: 1 },
    panel:  { name: 'Wall panel', w: 2, h: 1, rot: 1, sight: 1 },
    long:   { name: 'Long panel', w: 3, h: 1, rot: 1, sight: 1 },
    bench:  { name: 'Bench', w: 2, h: 1, rot: 1, seat: 1 },
    plant:  { name: 'Plant', w: 1, h: 1 }
  };
  const QUIET = ['vase', 'case', 'easel', 'bust'];
  // Visitors. sp: cells a second; R: how far they notice a quiet piece; look: seconds at one; cow: seconds at the cow
  const PEOPLE = {
    w: { name: 'Visitor', sp: 2.1, R: 2.6, look: 0.8, cow: 1.2 },
    r: { name: 'Runner', sp: 3.3, R: 2.6, look: 0.5, cow: 0.7, run: 1 },
    b: { name: 'Reader', sp: 1.1, R: 3.2, look: 3.0, cow: 2.4 },
    t: { name: 'Teacher', sp: 1.5, R: 0, look: 0, cow: 3.0, lead: 1 },
    k: { name: 'Pupil', sp: 2.0, R: 0, look: 0, cow: 0, kid: 1 },
    p: { name: 'Pram', sp: 1.6, R: 2.6, look: 1.0, cow: 1.4, wide: 1 },
    o: { name: 'Tired', sp: 1.0, R: 2.6, look: 1.0, cow: 1.4, tired: 1 }
  };
  const DT = 1 / 30, SEE_EVERY = 0.2, STRESS = 3, CROWD = 4, DIFF = {
    easy: { time: 1.3, lost: 5, every: 1.05 }, normal: { time: 1, lost: 3, every: 1 }, hard: { time: 0.85, lost: 2, every: 0.95 }
  };

  // =========================================================================
  // A room. map: '#' wall, '.' floor, 'o' column, 'E' entrance, 'X' exit (doors sit in the outer wall)
  // =========================================================================
  function room(lv) {
    if (lv._g) return lv._g;
    const H = lv.map.length, W = Math.max(...lv.map.map(r => r.length)), base = new Uint8Array(W * H);
    let E = null, X = null;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = lv.map[y][x] || '#', c = y * W + x;
      base[c] = ch === '.' ? 0 : ch === 'E' ? 3 : ch === 'X' ? 4 : ch === 'o' ? 2 : 1;
      if (ch === 'E') E = { x, y }; if (ch === 'X') X = { x, y };
    }
    const g = { W, H, base, E, X };
    Object.defineProperty(lv, '_g', { value: g, enumerable: false });
    return g;
  }
  function dims(k, r) { const d = KINDS[k]; return r & 1 ? [d.h, d.w] : [d.w, d.h]; }
  function cellsOf(k, x, y, r) { const [w, h] = dims(k, r), o = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.push([x + i, y + j]); return o; }
  function startArr(lv) { return lv.pieces.map(p => ({ k: p.k, x: p.x, y: p.y, r: p.r || 0, fix: !!p.fix })); }
  // '' when piece i may stand there, else why not
  function fits(lv, arr, i, x, y, r) {
    const g = room(lv), q = arr[i], own = new Set();
    for (const [cx, cy] of cellsOf(q.k, x, y, r)) {
      if (cx < 0 || cy < 0 || cx >= g.W || cy >= g.H) return 'out';
      if (g.base[cy * g.W + cx] !== 0) return 'wall';
      // the cell in front of a door stays free
      if (near(g.E, cx, cy) || near(g.X, cx, cy)) return 'door';
      own.add(cy * g.W + cx);
    }
    for (let j = 0; j < arr.length; j++) if (j !== i) for (const [cx, cy] of cellsOf(arr[j].k, arr[j].x, arr[j].y, arr[j].r)) if (own.has(cy * g.W + cx)) return 'taken';
    return '';
  }
  function near(d, x, y) { return d && Math.abs(d.x - x) + Math.abs(d.y - y) <= 1; }

  // what blocks: 1 walking, 2 seeing (walls, columns, panels)
  function masks(lv, arr) {
    const g = room(lv), walk = new Uint8Array(g.W * g.H), sight = new Uint8Array(g.W * g.H), owner = new Int16Array(g.W * g.H).fill(-1);
    for (let c = 0; c < walk.length; c++) { const b = g.base[c]; if (b === 1 || b === 2) { walk[c] = 1; sight[c] = 1; } }
    arr.forEach((q, i) => cellsOf(q.k, q.x, q.y, q.r).forEach(([x, y]) => { const c = y * g.W + x; walk[c] = 1; owner[c] = i; if (KINDS[q.k].sight) sight[c] = 1; }));
    // wide visitors (prams) need room on both sides
    const wide = new Uint8Array(g.W * g.H), bl = (x, y) => x < 0 || y < 0 || x >= g.W || y >= g.H || walk[y * g.W + x];
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) { const c = y * g.W + x; wide[c] = walk[c] || (g.base[c] === 0 && ((bl(x - 1, y) && bl(x + 1, y)) || (bl(x, y - 1) && bl(x, y + 1)))) ? 1 : 0; }
    return { walk, sight, owner, wide };
  }
  // distances (in cells) to a set of goal cells, over the free cells; corners are not cut
  function field(g, block, goals) {
    const n = g.W * g.H, d = new Float32Array(n).fill(Infinity), open = [];
    goals.forEach(c => { if (!block[c]) { d[c] = 0; open.push(c); } });
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (d[open[i]] < d[open[bi]]) bi = i;
      const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      const x = c % g.W, y = (c / g.W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= g.W || ny >= g.H) continue;
        const m = ny * g.W + nx; if (block[m]) continue;
        if (dx && dy && (block[y * g.W + nx] || block[ny * g.W + x])) continue;
        const nd = d[c] + (dx && dy ? 1.414 : 1);
        if (nd < d[m] - 1e-6) { if (d[m] === Infinity) open.push(m); d[m] = nd; }
      }
    }
    return d;
  }
  // can one see from (ax, ay) to (bx, by)? (cell units; ends excluded)
  function clear(g, sight, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(L * 4);
    for (let i = 1; i < n; i++) {
      const x = ax + dx * i / n, y = ay + dy * i / n, cx = Math.floor(x), cy = Math.floor(y);
      if (cx < 0 || cy < 0 || cx >= g.W || cy >= g.H) return false;
      if (sight[cy * g.W + cx]) return false;
    }
    return true;
  }
  // the points one may look at on a piece (its cells' centers)
  function eyes(q) { return cellsOf(q.k, q.x, q.y, q.r).map(([x, y]) => [x + 0.5, y + 0.5]); }
  function center(q) { const [w, h] = dims(q.k, q.r); return [q.x + w / 2, q.y + h / 2]; }
  function seesPiece(W, x, y, i) { const q = W.arr[i]; return eyes(q).some(e => clear(W.g, W.m.sight, x, y, e[0], e[1])); }

  // the world for one arrangement: masks and fields
  function world(lv, arr) {
    const g = room(lv), m = masks(lv, arr), Wd = { lv, g, arr, m };
    const exitGoal = [g.X.y * g.W + g.X.x], land = [], seats = [];
    arr.forEach((q, i) => {
      const d = KINDS[q.k], around = new Set();
      if (!d.land && !d.seat) return;
      cellsOf(q.k, q.x, q.y, q.r).forEach(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < g.W && ny < g.H && (!d.seat || !dx || !dy)) around.add(ny * g.W + nx); } });
      (d.land ? land : seats).push(...around);
    });
    Wd.exit = field(g, m.walk, exitGoal); Wd.exitW = field(g, m.wide, exitGoal);
    Wd.cow = field(g, m.walk, land); Wd.cowW = field(g, m.wide, land);
    Wd.seat = field(g, m.walk, seats);
    // the spots around the cow, each with its own way there (made when first wanted)
    Wd.zone = [...new Set(land)].filter(c => !m.walk[c] && g.base[c] === 0); Wd.slotF = {};
    Wd.lands = arr.map((q, i) => (KINDS[q.k].land ? i : -1)).filter(i => i >= 0);
    Wd.quiet = arr.map((q, i) => (KINDS[q.k].quiet ? i : -1)).filter(i => i >= 0);
    Wd.seats = arr.map((q, i) => (KINDS[q.k].seat ? i : -1)).filter(i => i >= 0);
    return Wd;
  }

  // =========================================================================
  // A day
  // =========================================================================
  const COATS = ['#c8553d', '#2e86ab', '#e9a23b', '#5b8e7d', '#8e5572', '#3d5a80', '#e07a5f', '#6d597a', '#7a9e7e', '#b5838d', '#457b9d', '#c9a227'];
  function start(lv, arr, o) {
    o = o || {};
    const df = DIFF[o.diff] || DIFF.normal, S = {
      lv, arr: arr.map(q => Object.assign({}, q)), t: 0, time: Math.round((lv.time || 60) * df.time), maxLost: df.lost, every: (lv.every || 1.6) * df.every,
      need: lv.pieces.map(p => (KINDS[p.k].quiet ? p.need || lv.need || 4 : 0)), hearts: lv.pieces.map(() => 0),
      ag: [], queue: [], lost: 0, why: {}, happy: 0, coins: 0, nid: 0, si: 0, next: 0.4, rng: K.rng('mt:' + (lv.base || lv.id) + ':' + (o.seed || 0)), ev: [], over: null, steps: 0, crowd: null
    };
    S.W = world(lv, S.arr);
    S.crowd = new Float32Array(S.W.g.W * S.W.g.H);
    return S;
  }
  // the arrangement changed (a drop): new fields, people standing where a piece now is jump aside
  function rearrange(S, arr) {
    S.arr = arr.map(q => Object.assign({}, q));
    S.W = world(S.lv, S.arr);
    const g = S.W.g;
    S.ag.forEach(v => {
      if (v.st === 'gone') return;
      const c = Math.floor(v.y) * g.W + Math.floor(v.x);
      if (!S.W.m.walk[c]) return;
      const to = freeNear(S, v.x, v.y);
      if (to) { S.ev.push({ e: 'jump', v, fx: v.x, fy: v.y }); v.x = to[0]; v.y = to[1]; }
      if (v.st === 'sit' || v.st === 'look' || v.st === 'cow') v.st = 'walk';
      v.slot = -1;
    });
    S.ag.forEach(v => { if (v.st === 'go' && !KINDS[S.arr[v.tgt].k].quiet) v.st = 'walk'; });
  }
  function freeNear(S, x, y) {
    const g = S.W.g; let best = null, bd = 1e9;
    for (let cy = 0; cy < g.H; cy++) for (let cx = 0; cx < g.W; cx++) {
      const c = cy * g.W + cx; if (S.W.m.walk[c] || g.base[c] !== 0) continue;
      const d = (cx + 0.5 - x) ** 2 + (cy + 0.5 - y) ** 2; if (d < bd) { bd = d; best = [cx + 0.5, cy + 0.5]; }
    }
    return best;
  }
  function pupil(S, q) {
    const E = S.W.g.E, r = S.rng, v = {
      id: ++S.nid, k: 'k', x: E.x + 0.5, y: E.y + 0.5, vx: 0, vy: 0, st: 'walk', seen: 0, vis: 0, looked: 0, tgt: -1, dw: 0,
      stress: 0, stuck: 0, tired: 0, ph: r() * 6.28, coat: COATS[r.int(COATS.length)], skin: r.int(6), hair: r.int(7),
      hx: 0, hy: -1, lead: q.lead, slot: -1, nt: 0, born: S.t, slow: 0.9 + r() * 0.2, flag: q.flag, off: q.off
    };
    S.ag.push(v);
  }
  function spawn(S) {
    const lv = S.lv, list = lv.people || 'w', ch = list[S.si % list.length], g = S.W.g, E = g.E;
    S.si++;
    const mk = (k, dx, dy) => {
      const r = S.rng, v = {
        id: ++S.nid, k, x: E.x + 0.5 + dx, y: E.y + 0.5 + dy, vx: 0, vy: 0, st: 'walk', seen: 0, vis: 0, looked: 0, tgt: -1, dw: 0,
        stress: 0, stuck: 0, tired: PEOPLE[k].tired ? 1 : 0, ph: r() * 6.28, coat: COATS[r.int(COATS.length)], skin: r.int(6), hair: r.int(7),
        hx: 0, hy: -1, lead: 0, slot: -1, nt: r() * SEE_EVERY, born: S.t, slow: 0.9 + r() * 0.2
      };
      S.ag.push(v); return v;
    };
    if (ch === 't') {
      const t = mk('t', 0, 0), flag = COATS[S.rng.int(COATS.length)];
      t.flag = flag;
      // the class comes in behind, one at a time
      for (let i = 0; i < 5; i++) S.queue.push({ lead: t.id, flag, off: i });
    } else mk(ch, 0, 0);
    return mk;
  }

  // one step of DT seconds
  function step(S) {
    if (S.over) { S.t += DT; moveAll(S, true); return; }
    S.t += DT; S.steps++;
    if (S.t >= S.next) {
      const g = S.W.g, busy = S.ag.filter(v => v.st !== 'gone' && Math.abs(v.x - g.E.x - 0.5) + Math.abs(v.y - g.E.y - 0.5) < 1.2).length;
      if (busy >= 3) S.next = S.t + 0.3;
      else if (S.queue.length) { const q = S.queue.shift(); pupil(S, q); S.next = S.t + (S.queue.length ? 0.35 : S.every); }
      else { spawn(S); S.next = S.t + (S.queue.length ? 0.35 : S.every); }
    }
    const byId = new Map(); S.ag.forEach(v => byId.set(v.id, v));
    for (const v of S.ag) if (v.st !== 'gone') think(S, v, byId);
    moveAll(S, false);
    crowd(S);
    S.ag = S.ag.filter(v => v.st !== 'gone' || S.t - v.goneT < 0.05);
    // the end
    if (S.lv.endless) { if (S.t >= S.time) { S.over = 'day'; S.ev.push({ e: 'day' }); } return; }
    const Q = S.W.quiet, full = Q.length && Q.every(i => S.hearts[i] >= S.need[i]);
    if (full) { S.over = 'win'; S.ev.push({ e: 'win' }); }
    else if (S.lost > S.maxLost) { S.over = 'lost'; S.ev.push({ e: 'lose', why: 'lost' }); }
    else if (S.t >= S.time) { S.over = 'time'; S.ev.push({ e: 'lose', why: 'time' }); }
  }
  function cellOf(S, v) { const g = S.W.g, x = Math.floor(v.x), y = Math.floor(v.y); return x < 0 || y < 0 || x >= g.W || y >= g.H ? -1 : y * g.W + x; }
  function think(S, v, byId) {
    const P = PEOPLE[v.k], Wd = S.W, g = Wd.g;
    v.want = null;
    if (v.st === 'look' || v.st === 'cow' || v.st === 'sit') {
      v.dw -= DT;
      if (v.st === 'look') { const c = center(S.arr[v.tgt]); face(v, c[0] - v.x, c[1] - v.y); }
      if (v.st === 'cow' && Wd.lands.length) { const c = center(S.arr[Wd.lands[0]]); face(v, c[0] - v.x, c[1] - v.y); }
      if (v.dw > 0) return;
      if (v.st === 'look') {
        v.looked |= 1 << v.tgt;
        if (S.hearts[v.tgt] < S.need[v.tgt]) {
          S.hearts[v.tgt]++;
          const full = S.hearts[v.tgt] >= S.need[v.tgt];
          S.ev.push({ e: 'heart', p: v.tgt, v, full });
          // in one's own museum a full heart pays and starts again
          if (full && S.lv.endless) { S.coins += 5; S.hearts[v.tgt] = 0; S.ev.push({ e: 'coin', p: v.tgt, n: 5 }); }
        }
      } else if (v.st === 'cow') { v.vis = 1; v.slot = -1; S.ev.push({ e: 'moo', v }); }
      else if (v.st === 'sit') { v.tired = 0; v.slept = 1; }
      v.st = 'walk';
    }
    // pupils follow their teacher; without one they head for the door
    if (P.kid) {
      const t = byId.get(v.lead);
      if (t && t.st !== 'gone') {
        v.vis = t.vis; v.seen = t.seen;
        const a = v.off * 1.25 + S.t * 0.15, tx = t.x + Math.cos(a) * 0.75, ty = t.y + Math.sin(a) * 0.75;
        v.want = { x: tx, y: ty, f: null };
        return;
      }
      v.vis = 1;
    }
    v.nt -= DT;
    if (v.nt <= 0) {
      v.nt += SEE_EVERY;
      if (!v.seen && Wd.lands.some(i => seesPiece(Wd, v.x, v.y - 0.2, i))) { v.seen = 1; S.ev.push({ e: 'see', v }); }
      // a quiet piece near and in sight
      if (v.st === 'walk' && P.R && (!P.run || v.vis)) {
        let best = -1, bd = P.R;
        for (const i of Wd.quiet) {
          if (v.looked & (1 << i) || S.hearts[i] >= S.need[i]) continue;
          const c = center(S.arr[i]), d = Math.hypot(c[0] - v.x, c[1] - v.y);
          if (d < bd && seesPiece(Wd, v.x, v.y, i)) { bd = d; best = i; }
        }
        if (best >= 0) { v.st = 'go'; v.tgt = best; v.gt = 0; }
      }
      // the tired look for a bench they can see
      if (v.tired && v.st === 'walk' && S.t - v.born > 5 && Wd.seats.length && Wd.seat[cellOf(S, v)] < 7 && Wd.seats.some(i => seesPiece(Wd, v.x, v.y, i))) v.st = 'bench';
    }
    if (v.tired && !v.slept && S.t - v.born > 22 && v.st !== 'sit') return leave(S, v, 'tired');
    if (v.st === 'go') {
      const c = center(S.arr[v.tgt]), d = Math.hypot(c[0] - v.x, c[1] - v.y);
      v.gt += DT;
      if (d <= 1.3) { v.st = 'look'; v.dw = P.look; return; }
      if (v.gt > 3) { v.looked |= 1 << v.tgt; v.st = 'walk'; }
      else { v.want = { x: c[0], y: c[1], f: null }; return; }
    }
    if (v.st === 'bench') {
      const c = cellOf(S, v);
      if (c >= 0 && Wd.seat[c] === 0) { v.st = 'sit'; v.dw = 4.5; const s = Wd.seats.map(i => center(S.arr[i])).sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.y) - Math.hypot(b[0] - v.x, b[1] - v.y))[0]; if (s) face(v, s[0] - v.x, s[1] - v.y); S.ev.push({ e: 'sit', v }); return; }
      if (c < 0 || Wd.seat[c] === Infinity) v.st = 'walk'; else { v.want = { f: Wd.seat }; return; }
    }
    // the cow if seen and not yet visited, else the exit
    const wide = PEOPLE[v.k].wide, cf = wide ? Wd.cowW : Wd.cow, c = cellOf(S, v);
    if (v.seen && !v.vis && c >= 0 && cf[c] < Infinity) {
      // close to the cow: pick the spot around it with the fewest people, and go there
      if (v.slot < 0 && cf[c] <= 2) {
        const occ = {}; S.ag.forEach(a => { if (a !== v && a.slot >= 0 && a.st !== 'gone') occ[a.slot] = (occ[a.slot] || 0) + 1; });
        let best = -1, bs = 1e9;
        for (const z of Wd.zone) { if (wide && Wd.m.wide[z]) continue; const sc = (occ[z] || 0) * 2.2 + Math.hypot(z % g.W + 0.5 - v.x, ((z / g.W) | 0) + 0.5 - v.y); if (sc < bs) { bs = sc; best = z; } }
        v.slot = best;
      }
      if (v.slot >= 0) {
        const f = Wd.slotF[v.slot] || (Wd.slotF[v.slot] = field(g, wide ? Wd.m.wide : Wd.m.walk, [v.slot])), zx = v.slot % g.W + 0.5, zy = ((v.slot / g.W) | 0) + 0.5;
        if (f[c] === Infinity) v.slot = -1;
        else if (c === v.slot && Math.hypot(zx - v.x, zy - v.y) < 0.4) { v.st = 'cow'; v.dw = P.cow; return; }
        else { v.want = c === v.slot ? { x: zx, y: zy } : { f }; return; }
      }
      v.want = { f: cf }; return;
    }
    const ef = wide ? Wd.exitW : Wd.exit;
    if (c === g.X.y * g.W + g.X.x) {
      if (!v.vis && !P.kid) return leave(S, v, 'nocow');
      v.st = 'gone'; v.goneT = S.t; S.happy++; const pay = S.lv.endless && v.looked ? 1 : 0; S.coins += pay; S.ev.push({ e: 'out', v, pay }); return;
    }
    v.want = { f: c >= 0 && ef[c] < Infinity ? ef : Wd.exit };
  }
  function leave(S, v, why) {
    v.st = 'gone'; v.goneT = S.t;
    if (PEOPLE[v.k].kid) return;
    S.lost++; S.why[why] = (S.why[why] || 0) + 1; S.ev.push({ e: 'lost', v, why });
  }
  function face(v, dx, dy) { const d = Math.hypot(dx, dy); if (d > 1e-3) { v.hx = dx / d; v.hy = dy / d; } }
  // where to go next on a field: the best neighbor cell's center
  function downhill(S, v, f) {
    const g = S.W.g, cx = Math.floor(v.x), cy = Math.floor(v.y), blk = S.W.m.walk;
    if (cx < 0 || cy < 0 || cx >= g.W || cy >= g.H) return [g.E.x + 0.5, g.E.y + 0.5];
    const here = f[cy * g.W + cx];
    let bx = cx, by = cy, bd = here;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= g.W || ny >= g.H) continue;
      if (dx && dy && (blk[cy * g.W + nx] || blk[ny * g.W + cx])) continue;
      const d = f[ny * g.W + nx]; if (d < bd - 1e-6) { bd = d; bx = nx; by = ny; }
    }
    // look two cells ahead when the way is straight, so they walk in lines, not zigzags
    if (bx !== cx || by !== cy) {
      const nx2 = bx + (bx - cx), ny2 = by + (by - cy);
      if (nx2 >= 0 && ny2 >= 0 && nx2 < g.W && ny2 < g.H && f[ny2 * g.W + nx2] < bd - 0.9 && !blk[ny2 * g.W + nx2]) return [(bx + nx2) / 2 + 0.5, (by + ny2) / 2 + 0.5];
    }
    return [bx + 0.5, by + 0.5];
  }
  function moveAll(S, idle) {
    const live = S.ag.filter(v => v.st !== 'gone'), g = S.W.g, blk = S.W.m.walk;
    // how crowded it is around each one
    for (const v of live) v.n = 0;
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 0.81) { a.n += b.k === 'k' ? 0.5 : 1; b.n += a.k === 'k' ? 0.5 : 1; }
      if (d2 < 0.3 && d2 > 1e-6) {
        const d = Math.sqrt(d2), push = (0.55 - d) * 0.5, ux = dx / d, uy = dy / d;
        const sa = a.st === 'walk' || a.st === 'go' || a.st === 'bench' ? 1 : 0.15, sb = b.st === 'walk' || b.st === 'go' || b.st === 'bench' ? 1 : 0.15;
        a.x -= ux * push * sa; a.y -= uy * push * sa; b.x += ux * push * sb; b.y += uy * push * sb;
      }
    }
    for (const v of live) {
      const P = PEOPLE[v.k];
      let tx = null, ty = null;
      if (idle) { if (v.st === 'walk') { const t = downhill(S, v, S.W.exit); tx = t[0]; ty = t[1]; } }
      else if (v.want) {
        if (v.want.f) { const t = downhill(S, v, v.want.f); tx = t[0]; ty = t[1]; }
        else { tx = v.want.x; ty = v.want.y; }
      }
      const ox = v.x, oy = v.y;
      if (tx != null) {
        const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
        const sp = P.sp * v.slow * Math.max(0.22, 1 - 0.16 * Math.max(0, v.n - 1)) * (v.tired && !v.slept ? 0.8 : 1);
        if (d > 0.02) {
          const s = Math.min(d, sp * DT), ux = dx / d, uy = dy / d;
          v.vx += (ux * sp - v.vx) * 0.35; v.vy += (uy * sp - v.vy) * 0.35;
          const vl = Math.hypot(v.vx, v.vy), k = vl > 1e-6 ? Math.min(1, s / (vl * DT)) : 0;
          v.x += v.vx * DT * k; v.y += v.vy * DT * k;
          face(v, v.vx, v.vy);
        }
      } else { v.vx *= 0.6; v.vy *= 0.6; }
      // stay out of walls and pieces
      const r = P.wide ? 0.3 : P.kid ? 0.15 : 0.2;
      for (let k = 0; k < 2; k++) {
        const cx = Math.floor(v.x), cy = Math.floor(v.y);
        for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
          const out = xx < 0 || yy < 0 || xx >= g.W || yy >= g.H; if (!out && !blk[yy * g.W + xx]) continue;
          const nx = Math.max(xx, Math.min(v.x, xx + 1)), ny = Math.max(yy, Math.min(v.y, yy + 1)), dx = v.x - nx, dy = v.y - ny, d = Math.hypot(dx, dy);
          if (d < r) { if (d > 1e-6) { v.x = nx + dx / d * r; v.y = ny + dy / d * r; } else { v.x = ox; v.y = oy; } }
        }
      }
      const moved = Math.hypot(v.x - ox, v.y - oy);
      v.ph += moved * 9;
      v.spd = moved / DT;
      if (!idle) v.stuck = v.want && moved < 0.25 * DT ? v.stuck + DT : Math.max(0, v.stuck - DT);
    }
  }
  function crowd(S) {
    const g = S.W.g;
    for (let c = 0; c < S.crowd.length; c++) S.crowd[c] *= 0.94;
    for (const v of S.ag) {
      if (v.st === 'gone') continue;
      const c = cellOf(S, v), packed = v.n >= CROWD;
      if (c >= 0 && packed) S.crowd[c] = Math.min(1, S.crowd[c] + 0.08);
      if (PEOPLE[v.k].kid || PEOPLE[v.k].lead) continue;
      if (packed || v.stuck > 1.2) v.stress += DT * (packed && v.stuck > 1.2 ? 1.4 : 1);
      else v.stress = Math.max(0, v.stress - DT * 0.6);
      if (v.stress >= STRESS) leave(S, v, 'crowd');
    }
    void g;
  }
  function judge(S) {
    const won = S.over === 'win', left = Math.max(0, S.time - S.t);
    const stars = !won ? 0 : S.lost === 0 && left >= S.time / 3 ? 3 : S.lost <= 1 ? 2 : 1;
    const most = Object.keys(S.why).sort((a, b) => S.why[b] - S.why[a])[0] || '';
    return { won, stars, left: Math.round(left), lost: S.lost, why: S.over, most, filled: S.W.quiet.filter(i => S.hearts[i] >= S.need[i]).length, of: S.W.quiet.length };
  }
  // a whole day without hands (tests, the search for solutions)
  function run(lv, arr, o) {
    const S = start(lv, arr, o), cap = Math.ceil((S.time + 1) / DT);
    for (let i = 0; i < cap && !S.over; i++) { step(S); S.ev.length = 0; }
    return judge(S);
  }
  function applySol(lv, sol) {
    const a = startArr(lv);
    (sol || []).forEach(s => { const q = a[s[0]]; q.x = s[1]; q.y = s[2]; q.r = s[3] || 0; });
    return a;
  }

  // =========================================================================
  // The rooms. One idea each. sol: [piece, x, y, r] — an arrangement that wins (checked by the test).
  // =========================================================================
  let ROOMS = NODE ? require('./museumtraffic-rooms.js') : null;
  function rooms() { return ROOMS || (ROOMS = window.__mtRooms || []); }

  // =========================================================================
  // The daily: a room after the first nine, its movable pieces shuffled to new places
  // =========================================================================
  function dailyOf(rooms, day) {
    const r = K.rng('mt-day:' + day), pool = rooms.slice(9);
    let base = pool[r.int(pool.length)];
    // the solution names every movable piece, since all of them start somewhere else today
    const full = (base.sol || []).slice(); base.pieces.forEach((p, i) => { if (!p.fix && !full.some(x => x[0] === i)) full.push([i, p.x, p.y, p.r || 0]); });
    base = Object.assign({}, base, { sol: full });
    const lv = Object.assign({}, base, { id: 'd' + day, name: 'Today' });
    // shuffle where the movable pieces start
    const a = startArr(lv), moving = a.map((q, i) => (q.fix ? -1 : i)).filter(i => i >= 0), g = room(lv);
    moving.forEach(i => {
      for (let tries = 0; tries < 60; tries++) {
        const x = r.int(g.W), y = r.int(g.H), rr = KINDS[a[i].k].rot ? r.int(2) : 0;
        if (!fits(lv, a, i, x, y, rr)) { a[i].x = x; a[i].y = y; a[i].r = rr; break; }
      }
    });
    lv.pieces = lv.pieces.map((p, i) => Object.assign({}, p, { x: a[i].x, y: a[i].y, r: a[i].r }));
    lv.base = base.id;
    return lv;
  }

  // =========================================================================
  // What is kept: done { room id: stars }, best { room id: seconds left }, daily { day: seconds left }
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const ids = new Set(rooms().map(l => l.id)), o = { done: {}, best: {}, daily: {}, my: cleanMy(raw.my) };
    const d = raw.done && typeof raw.done === 'object' ? raw.done : {}, b = raw.best && typeof raw.best === 'object' ? raw.best : {}, dl = raw.daily && typeof raw.daily === 'object' ? raw.daily : {};
    Object.keys(d).forEach(k => { const s = Math.floor(+d[k]); if (ids.has(k) && s >= 1) o.done[k] = Math.min(3, s); });
    Object.keys(b).forEach(k => { const s = Math.floor(+b[k]); if (ids.has(k) && s >= 0 && o.done[k]) o.best[k] = Math.min(999, s); });
    Object.keys(dl).forEach(k => { const s = Math.floor(+dl[k]); if (/^\d{4}-\d\d-\d\d$/.test(k) && s >= 0) o.daily[k] = Math.min(999, s); });
    return o;
  }
  function merge(a, b) {
    const o = { done: Object.assign({}, a.done), best: Object.assign({}, a.best), daily: Object.assign({}, a.daily), my: (b.my.u || 0) > (a.my.u || 0) ? b.my : a.my };
    Object.keys(b.done).forEach(k => { o.done[k] = Math.max(o.done[k] || 0, b.done[k]); });
    Object.keys(b.best).forEach(k => { o.best[k] = Math.max(o.best[k] == null ? -1 : o.best[k], b.best[k]); });
    Object.keys(b.daily).forEach(k => { o.daily[k] = Math.max(o.daily[k] == null ? -1 : o.daily[k], b.daily[k]); });
    return o;
  }
  // =========================================================================
  // My museum: one room that stays. Days of 90 s; every happy visitor pays a coin, every full heart five;
  // coins buy pieces and two more wings. { coins, day, best, wing, items: [{ k, x, y, r }] (the cow first), u }
  // =========================================================================
  const SHOP = [['vase', 10], ['case', 14], ['easel', 18], ['bust', 24], ['bench', 12], ['panel', 8], ['long', 12], ['plant', 4]];
  const WINGS = [[10, 12], [10, 15], [12, 16]], WING_PRICE = [0, 80, 200];
  function myMap(wing) { const [W, H] = WINGS[wing]; const rows = []; for (let y = 0; y < H; y++) rows.push(y === 0 ? '#'.repeat(W) : y === H - 1 ? '#E' + '#'.repeat(W - 4) + 'X#' : '#' + '.'.repeat(W - 2) + '#'); return rows; }
  function cleanMy(m) {
    m = m && typeof m === 'object' ? m : {};
    const o = { coins: K.clamp(m.u ? Math.floor(+m.coins) || 0 : 15, 0, 1e6), day: K.clamp(Math.floor(+m.day) || 0, 0, 1e5), best: K.clamp(Math.floor(+m.best) || 0, 0, 1e5), wing: K.clamp(Math.floor(+m.wing) || 0, 0, WINGS.length - 1), items: [], u: +m.u || 0 };
    const lv = { id: 'my', map: myMap(o.wing), pieces: [] };
    const want = Array.isArray(m.items) ? m.items.slice(0, 28) : [];
    const arr = [{ k: 'cow', x: 4, y: 3, r: 0 }];
    want.forEach((q, i) => { if (!q || !KINDS[q.k] || (i === 0) !== (q.k === 'cow')) return; const z = { k: q.k, x: q.x | 0, y: q.y | 0, r: KINDS[q.k].rot ? (q.r | 0) & 1 : 0 }; if (i === 0) { arr[0] = z; return; } arr.push(z); });
    // what no longer fits is put aside (it comes back where there is room)
    o.items = [];
    arr.forEach(q => { o.items.push(q); if (fits(lv, o.items, o.items.length - 1, q.x, q.y, q.r)) { const f = freeSpot(lv, o.items, o.items.length - 1); if (f) { q.x = f[0]; q.y = f[1]; } else o.items.pop(); } });
    if (!o.items.length || o.items[0].k !== 'cow') o.items.unshift({ k: 'cow', x: 4, y: 3, r: 0 });
    return o;
  }
  function freeSpot(lv, arr, i) { const g = room(lv); for (let d = 0; d < g.W + g.H; d++) for (let y = 1; y < g.H - 1; y++) for (let x = 1; x < g.W - 1; x++) { if (Math.abs(x - (g.W >> 1)) + Math.abs(y - (g.H >> 1)) !== d) continue; if (!fits(lv, arr, i, x, y, arr[i].r || 0)) return [x, y]; } return null; }
  // a piece bought during a day joins the room at once
  function addPiece(S, q) {
    S.lv.pieces.push({ k: q.k, x: q.x, y: q.y, r: q.r || 0 });
    S.need.push(KINDS[q.k].quiet ? S.lv.need || 4 : 0); S.hearts.push(0);
    rearrange(S, S.arr.concat([{ k: q.k, x: q.x, y: q.y, r: q.r || 0, fix: false }]));
  }
  function myRoom(my) {
    const d = my.day, people = d < 2 ? 'w' : d < 4 ? 'wwr' : d < 7 ? 'wrwb' : d < 10 ? 'wrwbp' : 'wrwbpowt';
    return { id: 'my', name: 'My museum', endless: 1, time: 90, need: 5, every: Math.max(0.7, 1.3 - d * 0.03), people, map: myMap(my.wing), pieces: my.items.map(q => ({ k: q.k, x: q.x, y: q.y, r: q.r })) };
  }
  // how far one may go: the first room not won, and the two after it
  function reach(done) { const R = rooms(); let i = 0; while (i < R.length && done[R[i].id]) i++; return Math.min(R.length - 1, i + 2); }
  // a kept arrangement, checked against the room
  function cleanArr(lv, raw) {
    const a = startArr(lv);
    if (!Array.isArray(raw) || raw.length !== a.length) return a;
    raw.forEach((q, i) => { if (!q || a[i].fix || typeof q !== 'object') return; const x = q.x | 0, y = q.y | 0, r = (q.r | 0) & 1; const b = a.map(z => Object.assign({}, z)); b[i] = Object.assign(b[i], { x, y, r: KINDS[a[i].k].rot ? r : 0 }); if (!fits(lv, b, i, b[i].x, b[i].y, b[i].r)) a[i] = b[i]; });
    // everything must still fit together; else the room as it starts
    for (let i = 0; i < a.length; i++) if (fits(lv, a, i, a[i].x, a[i].y, a[i].r)) return startArr(lv);
    return a;
  }

  const Game = { KINDS, PEOPLE, QUIET, DT, DIFF, rooms, get ROOMS() { return rooms(); }, room, dims, cellsOf, startArr, fits, masks, world, field, clear, center, eyes, seesPiece, start, step, rearrange, judge, run, applySol, dailyOf, clean, merge, reach, cleanArr, SHOP, WINGS, WING_PRICE, cleanMy, myRoom, freeSpot, addPiece };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__museumtrafficGame = Game;
  // ======== PAGE START
  // =========================================================================
  // The look: a warm room seen from above at a slant; little people with coats; everything drawn here
  // =========================================================================
  const SKIN = ['#f1c9a5', '#e0ac85', '#c68863', '#9c6644', '#7a4b2e', '#f5d6c0'];
  const HAIR = ['#2b2118', '#5a3825', '#a0522d', '#d9b380', '#8a8a8a', '#e6e2da', '#151515'];
  const rr = K.rr;
  function ell(g, x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); g.fillStyle = fill; g.fill(); }
  function line(g, x1, y1, x2, y2, c, w) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function poly(g, pts, fill) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = fill; g.fill(); }
  function heartPath(g, x, y, r) {
    g.beginPath(); g.moveTo(x, y + r * 0.95);
    g.bezierCurveTo(x - r * 1.25, y + r * 0.1, x - r * 1.05, y - r * 1.0, x, y - r * 0.4);
    g.bezierCurveTo(x + r * 1.05, y - r * 1.0, x + r * 1.25, y + r * 0.1, x, y + r * 0.95); g.closePath();
  }
  // a piece; (x, y) top left of its floor cells on screen, fw × fh their size, s one cell. Things stand up out of the floor.
  function drawPiece(g, k, x, y, fw, fh, s, o) {
    o = o || {};
    const cx = x + fw / 2;
    const shadow = (rx, ry) => ell(g, cx + s * 0.06, y + fh * 0.62, rx, ry, 'rgba(60,40,20,.18)');
    const plinth = (px, py, pw, ph) => { g.fillStyle = '#f7f4ee'; g.fillRect(px, py, pw, ph); g.fillStyle = '#ddd5c8'; g.fillRect(px, py + ph * 0.6, pw, ph * 0.4); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1); };
    switch (k) {
      case 'cow': {
        shadow(fw * 0.46, fh * 0.3);
        plinth(x + s * 0.1, y + fh * 0.5, fw - s * 0.2, fh * 0.42);
        const by = y + fh * 0.56, bw = fw * 0.66, bh = s * 0.72, bx = cx - bw / 2 - s * 0.12, bob = o.bob || 0;
        g.fillStyle = '#3a3330'; [0.1, 0.27, 0.7, 0.86].forEach(t => g.fillRect(bx + bw * t - s * 0.05, by - s * 0.05, s * 0.1, s * 0.4));
        g.fillStyle = '#efebe4'; rr(g, bx, by - bh, bw, bh, bh * 0.4); g.fill();
        g.save(); rr(g, bx, by - bh, bw, bh, bh * 0.4); g.clip(); const rc = K.rng('cow'); for (let i = 0; i < 5; i++) ell(g, bx + rc() * bw, by - bh + rc() * bh, s * (0.12 + rc() * 0.14), s * (0.09 + rc() * 0.1), '#2a2624'); g.restore();
        ell(g, bx + bw * 0.4, by - bh * 0.05, s * 0.12, s * 0.07, '#f0b8b0');
        const hx = bx + bw + s * 0.14, hy = by - bh * 0.8 + bob;
        g.fillStyle = '#efebe4'; g.beginPath(); g.moveTo(bx + bw - s * 0.1, by - bh * 0.95); g.lineTo(hx - s * 0.1, hy - s * 0.12); g.lineTo(hx - s * 0.1, hy + s * 0.2); g.lineTo(bx + bw - s * 0.05, by - bh * 0.35); g.fill();
        rr(g, hx - s * 0.24, hy - s * 0.18, s * 0.42, s * 0.4, s * 0.14); g.fill();
        ell(g, hx + s * 0.1, hy + s * 0.12, s * 0.12, s * 0.09, '#e3a49c'); ell(g, hx - s * 0.08, hy - s * 0.05, s * 0.045, s * 0.05, '#222');
        ell(g, hx - s * 0.3, hy - s * 0.12, s * 0.1, s * 0.05, '#2a2624'); line(g, hx - s * 0.14, hy - s * 0.17, hx - s * 0.06, hy - s * 0.32, '#e8dcc2', Math.max(1.5, s * 0.05));
        line(g, bx, by - bh * 0.7, bx - s * 0.12 + Math.sin(o.t * 3 || 0) * s * 0.05, by - bh * 0.1, '#3a3330', Math.max(1.5, s * 0.04));
        ell(g, bx + bw * 0.62, by - bh * 0.55, s * 0.1, s * 0.1, '#2e5ea8'); ell(g, bx + bw * 0.62, by - bh * 0.55, s * 0.045, s * 0.045, '#f2d16b');
        poly(g, [[bx + bw * 0.6, by - bh * 0.5], [bx + bw * 0.56, by - bh * 0.25], [bx + bw * 0.62, by - bh * 0.32], [bx + bw * 0.67, by - bh * 0.25], [bx + bw * 0.64, by - bh * 0.5]], '#2e5ea8');
        break;
      }
      case 'vase': {
        shadow(fw * 0.3, fh * 0.14);
        plinth(cx - s * 0.24, y + fh * 0.42, s * 0.48, fh * 0.42);
        const vy = y + fh * 0.44;
        g.fillStyle = '#3f7cac'; g.beginPath(); g.moveTo(cx - s * 0.08, vy); g.bezierCurveTo(cx - s * 0.32, vy - s * 0.12, cx - s * 0.26, vy - s * 0.42, cx - s * 0.08, vy - s * 0.5); g.lineTo(cx - s * 0.1, vy - s * 0.62); g.lineTo(cx + s * 0.1, vy - s * 0.62); g.lineTo(cx + s * 0.08, vy - s * 0.5); g.bezierCurveTo(cx + s * 0.26, vy - s * 0.42, cx + s * 0.32, vy - s * 0.12, cx + s * 0.08, vy); g.closePath(); g.fill();
        g.fillStyle = '#f3ead8'; g.fillRect(cx - s * 0.2, vy - s * 0.3, s * 0.4, s * 0.06);
        ell(g, cx - s * 0.1, vy - s * 0.38, s * 0.03, s * 0.08, 'rgba(255,255,255,.45)');
        break;
      }
      case 'case': {
        shadow(fw * 0.36, fh * 0.16);
        g.fillStyle = '#8a6a4a'; g.fillRect(x + s * 0.16, y + fh * 0.5, fw - s * 0.32, fh * 0.34);
        g.fillStyle = 'rgba(200,225,235,.55)'; g.fillRect(x + s * 0.16, y + fh * 0.1, fw - s * 0.32, fh * 0.42);
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.strokeRect(x + s * 0.16 + 0.5, y + fh * 0.1 + 0.5, fw - s * 0.32 - 1, fh * 0.42 - 1);
        ell(g, cx, y + fh * 0.44, s * 0.13, s * 0.05, '#c9a24a'); ell(g, cx, y + fh * 0.36, s * 0.08, s * 0.1, '#e4c66a');
        line(g, x + s * 0.24, y + fh * 0.16, x + s * 0.34, y + fh * 0.3, 'rgba(255,255,255,.8)', 1.2);
        break;
      }
      case 'easel': {
        shadow(fw * 0.3, fh * 0.14);
        line(g, cx - s * 0.22, y + fh * 0.82, cx - s * 0.06, y + fh * 0.05, '#7a5636', Math.max(1.5, s * 0.05));
        line(g, cx + s * 0.22, y + fh * 0.82, cx + s * 0.06, y + fh * 0.05, '#7a5636', Math.max(1.5, s * 0.05));
        g.fillStyle = '#c9a24a'; g.fillRect(cx - s * 0.3, y - fh * 0.05, s * 0.6, s * 0.48);
        const px = cx - s * 0.24, py = y + fh * 0.01, pw = s * 0.48, ph = s * 0.36;
        const gr = g.createLinearGradient(0, py, 0, py + ph); gr.addColorStop(0, '#f4b860'); gr.addColorStop(1, '#e07a5f'); g.fillStyle = gr; g.fillRect(px, py, pw, ph);
        ell(g, px + pw * 0.7, py + ph * 0.35, s * 0.07, s * 0.07, '#fff3c4');
        poly(g, [[px, py + ph], [px + pw * 0.35, py + ph * 0.45], [px + pw * 0.7, py + ph]], '#6d597a');
        break;
      }
      case 'bust': {
        shadow(fw * 0.3, fh * 0.14);
        plinth(cx - s * 0.2, y + fh * 0.36, s * 0.4, fh * 0.48);
        const by = y + fh * 0.38;
        g.fillStyle = '#e9e4da'; g.beginPath(); g.moveTo(cx - s * 0.2, by); g.quadraticCurveTo(cx, by - s * 0.26, cx + s * 0.2, by); g.fill();
        g.fillRect(cx - s * 0.05, by - s * 0.26, s * 0.1, s * 0.1);
        ell(g, cx, by - s * 0.36, s * 0.12, s * 0.15, '#efeae1'); ell(g, cx + s * 0.05, by - s * 0.36, s * 0.02, s * 0.02, '#b8b0a2');
        ell(g, cx - s * 0.02, by - s * 0.48, s * 0.12, s * 0.06, '#ddd6ca');
        break;
      }
      case 'panel': case 'long': {
        const wide = fw >= fh, th = s * 0.28;
        if (wide) {
          const top = y + fh * 0.5 - th / 2, hgt = s * 0.62;
          g.fillStyle = 'rgba(60,40,20,.18)'; g.fillRect(x + s * 0.1, top + th * 0.4, fw - s * 0.1, th);
          g.fillStyle = '#d9d1c3'; g.fillRect(x + s * 0.06, top - hgt + th, fw - s * 0.12, hgt);
          g.fillStyle = '#efe9de'; g.fillRect(x + s * 0.06, top - hgt, fw - s * 0.12, th);
          g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + s * 0.06, top + th - s * 0.06, fw - s * 0.12, s * 0.06);
        } else {
          const left = x + fw * 0.5 - th / 2, hgt = s * 0.62;
          g.fillStyle = 'rgba(60,40,20,.18)'; g.fillRect(left + th * 0.4, y + s * 0.1, th, fh - s * 0.1);
          g.fillStyle = '#d9d1c3'; g.fillRect(left, y + fh - s * 0.06 - hgt * 0.5, th, hgt * 0.5);
          g.fillStyle = '#efe9de'; g.fillRect(left, y + s * 0.06 - hgt * 0.5, th, fh - s * 0.12);
          g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 1; g.strokeRect(left + 0.5, y + s * 0.06 - hgt * 0.5 + 0.5, th - 1, fh - s * 0.12 - 1);
        }
        break;
      }
      case 'bench': {
        const wide = fw >= fh;
        ell(g, cx + s * 0.05, y + fh * 0.6, fw * 0.42, fh * 0.3, 'rgba(60,40,20,.15)');
        g.fillStyle = '#5a4030';
        if (wide) { g.fillRect(x + s * 0.2, y + fh * 0.45, s * 0.08, fh * 0.35); g.fillRect(x + fw - s * 0.28, y + fh * 0.45, s * 0.08, fh * 0.35); g.fillStyle = '#b07d4f'; rr(g, x + s * 0.1, y + fh * 0.25, fw - s * 0.2, fh * 0.28, 3); g.fill(); g.fillStyle = '#c99566'; g.fillRect(x + s * 0.1, y + fh * 0.25, fw - s * 0.2, fh * 0.08); }
        else { g.fillRect(x + fw * 0.3, y + s * 0.4, fw * 0.4, s * 0.1); g.fillStyle = '#b07d4f'; rr(g, x + fw * 0.28, y + s * 0.1, fw * 0.44, fh - s * 0.2, 3); g.fill(); g.fillStyle = '#c99566'; g.fillRect(x + fw * 0.28, y + s * 0.1, fw * 0.1, fh - s * 0.2); }
        break;
      }
      case 'plant': {
        shadow(fw * 0.28, fh * 0.12);
        g.fillStyle = '#b5653d'; g.beginPath(); g.moveTo(cx - s * 0.18, y + fh * 0.45); g.lineTo(cx + s * 0.18, y + fh * 0.45); g.lineTo(cx + s * 0.13, y + fh * 0.78); g.lineTo(cx - s * 0.13, y + fh * 0.78); g.fill();
        [[-0.2, -0.05], [0.18, -0.1], [0, -0.3], [-0.12, -0.22], [0.12, 0.02]].forEach(([dx, dy], i) => ell(g, cx + dx * s, y + fh * 0.4 + dy * s, s * 0.17, s * 0.12, i % 2 ? '#4f8a56' : '#6aa86d'));
        break;
      }
    }
  }
  // a visitor; feet at (x, y)
  function figure(g, v, x, y, s, now) {
    const k = v.k, kid = k === 'k', h = s * (kid ? 0.48 : 0.74), bw = s * (kid ? 0.19 : 0.25);
    const left = v.hx < -0.25, back = v.hy < -0.5, sx = left ? -1 : 1, moving = (v.spd || 0) > 0.15;
    const sit = v.st === 'sit';
    ell(g, x, y, bw * 1.0, bw * 0.4, 'rgba(40,25,15,.25)');
    if (k === 'p') { // the pram, ahead of whoever pushes it
      const px = x + v.hx * s * 0.34, py = y + v.hy * s * 0.22;
      ell(g, px, py, s * 0.2, s * 0.08, 'rgba(40,25,15,.2)');
      g.fillStyle = '#2f3b52'; rr(g, px - s * 0.2, py - s * 0.36, s * 0.4, s * 0.24, s * 0.08); g.fill();
      g.fillStyle = '#3f4d68'; g.beginPath(); g.arc(px - s * 0.06 * sx, py - s * 0.3, s * 0.17, Math.PI, 0); g.fill();
      ell(g, px - s * 0.12, py - s * 0.08, s * 0.06, s * 0.06, '#222'); ell(g, px + s * 0.12, py - s * 0.08, s * 0.06, s * 0.06, '#222');
    }
    let top, bot;
    if (sit) {
      top = y - h * 0.72; bot = y - h * 0.28;
      g.strokeStyle = '#3b3a40'; g.lineWidth = Math.max(1.5, bw * 0.34); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - bw * 0.2, bot); g.lineTo(x - bw * 0.2 + sx * bw * 0.5, y - h * 0.08); g.moveTo(x + bw * 0.2, bot); g.lineTo(x + bw * 0.2 + sx * bw * 0.5, y - h * 0.08); g.stroke(); g.lineCap = 'butt';
    } else {
      const sw = moving ? Math.sin(v.ph) * bw * 0.35 : 0;
      g.strokeStyle = '#3b3a40'; g.lineWidth = Math.max(1.5, bw * 0.34); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - bw * 0.22, y - h * 0.36); g.lineTo(x - bw * 0.22 + sw, y - 0.5); g.moveTo(x + bw * 0.22, y - h * 0.36); g.lineTo(x + bw * 0.22 - sw, y - 0.5); g.stroke(); g.lineCap = 'butt';
      top = y - h * 0.86; bot = y - h * 0.34;
    }
    const lean = k === 'r' && moving ? bw * 0.3 * (v.hx || 0) : k === 'o' ? bw * 0.22 * sx : 0, bounce = moving ? Math.abs(Math.cos(v.ph)) * s * 0.03 : 0;
    top -= bounce; bot -= bounce;
    g.fillStyle = v.coat; g.beginPath(); g.moveTo(x - bw * 0.58, bot); g.lineTo(x - bw * 0.42 + lean, top); g.lineTo(x + bw * 0.42 + lean, top); g.lineTo(x + bw * 0.58, bot); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x + sx * bw * 0.12 - bw * 0.05, top, bw * 0.1, bot - top);
    const hx = x + lean * 1.3, hy = top - bw * 0.45, hr = bw * (kid ? 0.52 : 0.44);
    const red = Math.min(1, v.stress / 3);
    ell(g, hx, hy, hr, hr, red > 0.3 ? K.mix(SKIN[v.skin], '#e04b3a', (red - 0.3) * 0.9) : SKIN[v.skin]);
    g.fillStyle = k === 'o' ? '#d8d4cc' : HAIR[v.hair]; g.beginPath(); if (back) g.arc(hx, hy, hr * 1.03, 0, 7); else g.arc(hx, hy - hr * 0.12, hr * 1.03, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (!back) { const ex = hx + (v.hx || 0) * hr * 0.5; ell(g, ex - hr * 0.22, hy + hr * 0.05, Math.max(0.7, hr * 0.12), Math.max(0.7, hr * 0.14), '#2b2118'); ell(g, ex + hr * 0.22, hy + hr * 0.05, Math.max(0.7, hr * 0.12), Math.max(0.7, hr * 0.14), '#2b2118'); }
    const lw = Math.max(1, s * 0.035);
    if (k === 'r') { g.fillStyle = '#e63946'; g.beginPath(); g.arc(hx, hy - hr * 0.2, hr * 1.06, Math.PI, 0); g.fill(); g.fillRect(hx, hy - hr * 0.35, sx * hr * 1.3, hr * 0.25); g.fillStyle = '#222'; g.fillRect(x - bw * 0.22, top + (bot - top) * 0.2, bw * 0.44, bw * 0.3); }
    else if (k === 'b') { g.fillStyle = '#fbf8f0'; g.fillRect(x + sx * bw * 0.15 - (sx < 0 ? bw * 0.5 : 0), top + (bot - top) * 0.3, bw * 0.5, bw * 0.55); line(g, x + sx * bw * 0.4, top + (bot - top) * 0.3, x + sx * bw * 0.4, top + (bot - top) * 0.3 + bw * 0.55, '#c9c2b2', 1); }
    else if (k === 't') { const px = x + sx * bw * 0.7; line(g, px, bot - (bot - top) * 0.3, px, hy - s * 0.42, '#333', lw); poly(g, [[px, hy - s * 0.42], [px + sx * s * 0.26, hy - s * 0.34], [px, hy - s * 0.25]], v.flag || '#e9a23b'); }
    else if (k === 'k') { g.fillStyle = v.flag || '#e9c46a'; g.beginPath(); g.arc(hx, hy - hr * 0.15, hr * 1.08, Math.PI, 0); g.fill(); }
    else if (k === 'o') { if (!sit) line(g, x + sx * bw * 0.75, y - 0.5, x + sx * bw * 0.6, top + (bot - top) * 0.45, '#6b4a2e', lw); }
    // what is going on in their head
    const ty = hy - hr - s * 0.12;
    if (sit) { g.fillStyle = 'rgba(70,90,140,.9)'; g.font = '700 ' + Math.round(s * 0.24) + 'px system-ui,sans-serif'; g.textAlign = 'center'; const z = (now * 0.8) % 1; g.globalAlpha = 1 - z; g.fillText('z', hx + s * 0.18 + z * s * 0.12, ty - z * s * 0.3); g.globalAlpha = 1; }
    else if (v.stress > 1.1) { // a grumble: a little scribble
      const a = Math.min(1, (v.stress - 1.1) * 1.5); g.strokeStyle = 'rgba(200,40,30,' + a + ')'; g.lineWidth = Math.max(1.2, s * 0.04);
      g.beginPath(); for (let i = 0; i <= 6; i++) { const px = hx - s * 0.16 + i * s * 0.053, py = ty - (i % 2 ? s * 0.08 : 0) + Math.sin(now * 20 + v.id) * 1.2; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    } else if (v.seeT && now - v.seeT < 0.7) { // the moment they see the cow
      const k2 = (now - v.seeT) / 0.7, sc = k2 < 0.2 ? k2 / 0.2 : 1, a = k2 > 0.7 ? (1 - k2) / 0.3 : 1;
      g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(hx, ty - s * 0.08, s * 0.14 * sc, 0, 7); g.fill(); g.fillStyle = '#d4462f';
      g.fillRect(hx - s * 0.025 * sc, ty - s * 0.17 * sc, s * 0.05 * sc, s * 0.12 * sc); g.fillRect(hx - s * 0.025 * sc, ty - s * 0.02 * sc, s * 0.05 * sc, s * 0.04 * sc); g.globalAlpha = 1;
    }
    return [hx, hy];
  }

  // =========================================================================
  // The widget
  // =========================================================================
  const ID = 'museumtraffic', DIR = './txt/widgets/museumtraffic/';
  Cade.loadCSS('museumtraffic.css');

  function open() {
    const F = K.panel({
      id: ID, title: '🏛️ Museum Traffic', game: true, sound: true, size: [460, 760], cls: 'mt-root',
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="h">Hearts</span><b class="ck-v" data-v="h">…</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="l">Lost</span><b class="ck-v" data-v="l"></b></div>
          <div class="ck-stat"><span class="ck-k">Closing in</span><b class="ck-v" data-v="t"></b></div>
        </div>
        <div class="ck-stage mt-stage"><canvas class="ck-hold" role="img" aria-label="The museum room"></canvas><div class="mt-end" hidden></div></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="again">${K.icon('restart')}<span>Again</span></button>
          <button class="ck-tool" data-act="fast" aria-pressed="false">${K.icon('next')}Faster</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Rooms', run: () => roomsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        mode !== 'room' ? { label: 'Back to the rooms', icon: 'left', run: () => startRoom(P.room) } : null,
        mode !== 'daily' ? { label: 'Today’s room', icon: 'calendar', run: () => startDaily() } : null,
        mode !== 'my' ? { label: 'My museum', icon: 'home', run: () => startMy() } : null,
        mode !== 'my' ? { label: 'Put this room back as it was', icon: 'undo', run: () => resetRoom() } : null].filter(Boolean),
      help: `<p>People walk to the <b>cow</b> as soon as they can see it, then to the exit.</p>
        <p>On the way they look at any small piece that is <b>close and in sight</b>: each look fills its heart.</p>
        <p>Drag pieces and panels any time. Tap a panel or bench to turn it.</p>
        <p>Too many in one spot turn red and walk out. Fill every heart before closing; lose no more than three.</p>`,
      layout, save, back: () => (endShown ? false : false),
      keys
    });
    if (!F) return;
    F.root.classList.add('mt-loading');
    const D0 = { ready: false };
    K.load(DIR + 'museumtraffic-rooms.js').then(() => { if (!F.open) return; D0.ready = true; F.root.classList.remove('mt-loading'); boot(); }, () => { if (F.open) F.flash('Could not load the rooms', 2000); });

    const P = K.prefs(ID, { room: 0, diff: 'normal', fast: 0, arr: {} });
    if (!Game.DIFF[P.diff]) P.set('diff', 'normal');
    if (!P.arr || typeof P.arr !== 'object' || Array.isArray(P.arr)) P.set('arr', {});
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false), endEl = F.q('.mt-end');
    let D = null, R = [], lv = null, idx = 0, mode = 'room', S = null, acc = 0, endShown = false, endAt = 0, bgKey = '', bg = null;
    let s = 30, ox = 0, oy = 0, T = false, vw = 0, vh = 0, cw = 0, ch = 0;
    let kbd = false, drag = null, sel = -1, fx = [], shake = 0, combo = 0, comboT = 0, freeze = 0, lastMoo = -9, moved = 0, firstHeartT = null;
    const now = () => performance.now() / 1000;

    function boot() {
      R = Game.rooms();
      D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { if (!S || S.over) hud(); });
      startRoom(Math.min(P.room | 0, Game.reach(D.state.done)));
    }
    function startRoom(i) {
      mode = 'room'; idx = K.clamp(i | 0, 0, R.length - 1); P.set('room', idx);
      lv = R[idx]; begin(Game.cleanArr(lv, (P.arr || {})[lv.id]));
    }
    function startMy() {
      mode = 'my'; lv = Game.myRoom(D.state.my); begin(Game.startArr(lv));
      if (!D.state.my.day) F.coach('Coins buy new pieces in the shop', 'my', { at: 'top' });
    }
    function saveMy(extra) {
      const my = Object.assign({}, D.state.my, { items: S.arr.map(q => ({ k: q.k, x: q.x, y: q.y, r: q.r })), u: Date.now() }, extra || {});
      D.state.my = my; D.save();
    }
    function startDaily() {
      mode = 'daily'; lv = Game.dailyOf(R, K.dayKey()); begin(Game.startArr(lv));
    }
    function begin(arr) {
      S = Game.start(lv, arr, { diff: P.diff });
      acc = 0; fx = []; combo = 0; freeze = 0; moved = 0; drag = null; firstHeartT = null; hideEnd(); bgKey = '';
      if (F.root.querySelector('.ck-coach') && !(mode === 'room' && lv.coach)) F.coach.done();
      if (mode === 'room' && lv.coach) F.coach(lv.coach, lv.id, { at: 'top' });
      const ag = F.q('[data-act="again"]'); ag.querySelector('span').textContent = mode === 'my' ? 'Shop' : 'Again'; ag.querySelector('svg').outerHTML = K.icon(mode === 'my' ? 'bag' : 'restart');
      hud(); layout(); L.start();
    }
    function again() { if (!S) return; if (mode === 'my') { if (S.over) { startMy(); F.play('go'); } else shop(); return; } begin(S.arr.map(q => Object.assign({}, q))); F.play('go'); }
    function resetRoom() { if (!lv) return; if (mode === 'room') { const a = Object.assign({}, P.arr); delete a[lv.id]; P.set('arr', a); } begin(Game.startArr(lv)); F.snack('The room is as it was'); }
    function keep() { if (mode === 'my' && S) { saveMy(); return; } if (mode !== 'room' || !S) return; const a = Object.assign({}, P.arr); a[lv.id] = S.arr.map(q => ({ x: q.x, y: q.y, r: q.r })); P.set('arr', a); }
    function save() { keep(); }

    // ---- numbers on top
    function hud() {
      if (!S) return;
      F.q('[data-k="h"]').textContent = mode === 'my' ? 'Coins' : 'Hearts'; F.q('[data-k="l"]').textContent = mode === 'my' ? 'Today' : 'Lost';
      if (mode === 'my') {
        F.q('[data-v="h"]').textContent = K.num(D.state.my.coins + (S.over ? 0 : S.coins));
        F.q('[data-v="l"]').textContent = '+' + S.coins; F.q('[data-v="l"]').classList.remove('mt-bad');
        F.q('[data-v="t"]').textContent = K.clock(Math.max(0, S.time - S.t) * 1000);
        F.head.levels.title = 'Rooms'; return;
      }
      const Q = S.W.quiet, full = Q.filter(i => S.hearts[i] >= S.need[i]).length;
      F.q('[data-v="h"]').textContent = full + ' / ' + Q.length;
      F.q('[data-v="l"]').textContent = S.lost + ' / ' + S.maxLost;
      F.q('[data-v="l"]').classList.toggle('mt-bad', S.lost >= S.maxLost);
      F.q('[data-v="t"]').textContent = K.clock(Math.max(0, S.time - S.t) * 1000);
      F.q('[data-v="t"]').classList.toggle('mt-bad', S.time - S.t < 10 && !S.over);
      F.head.levels.title = mode === 'daily' ? 'Rooms' : 'Room ' + (idx + 1);
    }

    // ---- where things are on screen
    function layout() {
      const st = F.q('.mt-stage');
      cw = Math.max(50, st.clientWidth); ch = Math.max(50, st.clientHeight);
      C.size(cw, ch);
      if (!lv) return;
      const g = Game.room(lv), top = (mode === 'room' && lv.coach) || mode === 'my' ? 46 : 16;
      // the outer walls show thin, except where a door is: there all of it
      const door = (f) => [g.E, g.X].some(f) ? 0.08 : 0.55;
      const cl = door(d => d.x === 0), cr = door(d => d.x === g.W - 1), ct = door(d => d.y === 0), cb = door(d => d.y === g.H - 1);
      const W0 = g.W - cl - cr, H0 = g.H - ct - cb;
      T = cw > ch * 1.12 && g.H > g.W;
      vw = T ? H0 : W0; vh = T ? W0 : H0;
      s = Math.min(cw / vw, (ch - top) / vh);
      ox = (cw - vw * s) / 2 - (T ? ct : cl) * s; oy = top + (ch - top - vh * s) / 2 - (T ? cl : ct) * s;
      bgKey = '';
      draw();
    }
    // grid → screen and back
    const SX = (gx, gy) => ox + (T ? gy : gx) * s, SY = (gx, gy) => oy + (T ? gx : gy) * s;
    const GX = (px, py) => (T ? (py - oy) / s : (px - ox) / s), GY = (px, py) => (T ? (px - ox) / s : (py - oy) / s);
    // a rectangle of cells on screen
    function rect(x, y, w, h) { return T ? [SX(x, y), SY(x, y), h * s, w * s] : [SX(x, y), SY(x, y), w * s, h * s]; }
    function pieceRect(q, x, y, r) { const [w, h] = Game.dims(q.k, r == null ? q.r : r); return rect(x == null ? q.x : x, y == null ? q.y : y, w, h); }

    // ---- the room without what moves, kept in a picture
    function background() {
      const key = [cw, ch, s, T, lv.id, mode].join(':');
      if (bgKey === key && bg) return bg;
      bgKey = key;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      bg = bg || document.createElement('canvas'); bg.width = Math.round(cw * dpr); bg.height = Math.round(ch * dpr);
      const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
      const G0 = Game.room(lv), cols = K.colors();
      // floor: warm boards
      for (let y = 0; y < G0.H; y++) for (let x = 0; x < G0.W; x++) {
        const b = G0.base[y * G0.W + x]; if (b === 1) continue;
        const [X, Y, w, h] = rect(x, y, 1, 1);
        g.fillStyle = (x + y) % 2 ? '#ead9bd' : '#e4d1b2'; g.fillRect(X, Y, w + 0.5, h + 0.5);
        g.fillStyle = 'rgba(120,80,40,.07)'; if (T) g.fillRect(X + w * 0.5, Y, 1, h); else g.fillRect(X, Y + h * 0.5, w, 1);
      }
      // walls: dark blocks with a pale top
      const wallC = cols.dark ? '#5d5a66' : '#77727f', topC = cols.dark ? '#8a8695' : '#a39dab';
      for (let y = 0; y < G0.H; y++) for (let x = 0; x < G0.W; x++) {
        const b = G0.base[y * G0.W + x]; if (b !== 1 && b !== 2) continue;
        const [X, Y, w, h] = rect(x, y, 1, 1);
        if (b === 2) { ell(g, X + w / 2, Y + h * 0.62, w * 0.36, h * 0.2, 'rgba(60,40,20,.2)'); g.fillStyle = '#d8d0c2'; g.fillRect(X + w * 0.22, Y + h * 0.05, w * 0.56, h * 0.6); g.fillStyle = '#eee8dc'; g.fillRect(X + w * 0.16, Y - h * 0.05, w * 0.68, h * 0.14); continue; }
        g.fillStyle = wallC; g.fillRect(X - 0.25, Y - 0.25, w + 0.5, h + 0.5);
      }
      // a pale edge where wall meets floor, and its shadow on the floor
      const isW = (x, y) => x < 0 || y < 0 || x >= G0.W || y >= G0.H || G0.base[y * G0.W + x] === 1;
      for (let y = 0; y < G0.H; y++) for (let x = 0; x < G0.W; x++) {
        if (!isW(x, y)) continue;
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => {
          if (isW(x + dx, y + dy)) return;
          const [X, Y, w, h] = rect(x, y, 1, 1), sdx = T ? dy : dx, sdy = T ? dx : dy, e = Math.max(2, s * 0.08);
          g.fillStyle = topC;
          if (sdx === 1) g.fillRect(X + w - e, Y, e, h); else if (sdx === -1) g.fillRect(X, Y, e, h); else if (sdy === 1) g.fillRect(X, Y + h - e, w, e); else g.fillRect(X, Y, w, e);
          g.fillStyle = 'rgba(60,40,30,.16)';
          if (sdy === 1) g.fillRect(X, Y + h, w, s * 0.14); else if (sdx === 1) g.fillRect(X + w, Y, s * 0.08, h); else if (sdx === -1) g.fillRect(X - s * 0.08, Y, s * 0.08, h);
        });
      }
      // doors: a mat with an arrow in, and one out under a green sign
      [[G0.E, 1], [G0.X, 0]].forEach(([d, inn]) => {
        const [X, Y, w, h] = rect(d.x, d.y, 1, 1);
        g.fillStyle = '#e4d1b2'; g.fillRect(X, Y, w, h);
        g.fillStyle = inn ? '#a8463a' : '#3d6b4f'; rr(g, X + w * 0.12, Y + h * 0.15, w * 0.76, h * 0.7, 4); g.fill();
        // which way: into the room or out of it
        const inward = inwardDir(G0, d), dir = inn ? inward : [-inward[0], -inward[1]], sdx = T ? dir[1] : dir[0], sdy = T ? dir[0] : dir[1];
        const cx = X + w / 2, cy = Y + h / 2, L0 = w * 0.24;
        g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, s * 0.07); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx - sdx * L0, cy - sdy * L0); g.lineTo(cx + sdx * L0, cy + sdy * L0);
        g.moveTo(cx + sdx * L0 - (sdx * 0.6 + sdy * 0.6) * L0, cy + sdy * L0 - (sdy * 0.6 - sdx * 0.6) * L0); g.lineTo(cx + sdx * L0, cy + sdy * L0);
        g.lineTo(cx + sdx * L0 - (sdx * 0.6 - sdy * 0.6) * L0, cy + sdy * L0 - (sdy * 0.6 + sdx * 0.6) * L0); g.stroke(); g.lineCap = 'butt';
      });
      return bg;
    }
    function inwardDir(G0, d) { if (d.y === G0.H - 1) return [0, -1]; if (d.y === 0) return [0, 1]; if (d.x === 0) return [1, 0]; return [-1, 0]; }

    // ---- drawing
    function draw() {
      const g = C.clear(); if (!lv || !S) return;
      const t = now();
      g.save();
      if (shake > 0 && !K.still()) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      g.drawImage(background(), 0, 0, cw, ch);
      const G0 = S.W.g;
      // crowds: a red glow where it is packed
      for (let c = 0; c < S.crowd.length; c++) {
        const a = S.crowd[c]; if (a < 0.05) continue;
        const x = c % G0.W, y = (c / G0.W) | 0, cx = SX(x + 0.5, y + 0.5), cy = SY(x + 0.5, y + 0.5);
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, s * 1.1); gr.addColorStop(0, 'rgba(230,57,40,' + (a * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(230,57,40,0)');
        g.fillStyle = gr; g.fillRect(cx - s * 1.1, cy - s * 1.1, s * 2.2, s * 2.2);
      }
      // while dragging: where the piece can be seen from (or what a panel hides)
      if (drag && drag.moved && drag.view) {
        const vv = drag.view;
        for (let c = 0; c < vv.cells.length; c++) {
          if (!vv.cells[c]) continue;
          const x = c % G0.W, y = (c / G0.W) | 0, [X, Y, w, h] = rect(x, y, 1, 1);
          g.fillStyle = vv.color; g.fillRect(X + 1, Y + 1, w - 2, h - 2);
        }
      }
      // beams: what people are looking at
      for (const v of S.ag) {
        if (v.st !== 'look' && v.st !== 'cow') continue;
        const tgt = v.st === 'look' ? S.arr[v.tgt] : S.arr[S.W.lands[0]]; if (!tgt) continue;
        const c = Game.center(tgt), hx = SX(v.x, v.y), hy = SY(v.x, v.y) - s * 0.62, tx = SX(c[0], c[1]), ty = SY(c[0], c[1]) - s * 0.3;
        const dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, wdt = s * 0.32;
        const gr = g.createLinearGradient(hx, hy, tx, ty), col = v.st === 'cow' ? '255,214,120' : '255,170,190';
        gr.addColorStop(0, 'rgba(' + col + ',.5)'); gr.addColorStop(1, 'rgba(' + col + ',.05)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(hx, hy); g.lineTo(tx + nx * wdt, ty + ny * wdt); g.lineTo(tx - nx * wdt, ty - ny * wdt); g.closePath(); g.fill();
      }
      // pieces and people, back to front
      const list = [];
      S.arr.forEach((q, i) => {
        if (drag && drag.i === i && drag.moved) return;
        const [X, Y, w, h] = pieceRect(q); list.push({ y: Y + h, f: () => pieceAt(g, i, q, X, Y, w, h, t) });
      });
      for (const v of S.ag) { if (v.st === 'gone') continue; const X = SX(v.x, v.y), Y = SY(v.x, v.y); list.push({ y: Y, f: () => { const r = figure(g, v, X, Y, s, t); v.sx = r[0]; v.sy = r[1]; } }); }
      list.sort((a, b) => a.y - b.y).forEach(o => o.f());
      // hearts over the quiet pieces
      S.W.quiet.forEach(i => heart(g, i, t));
      // the piece in the hand
      if (drag && drag.moved) {
        const q = S.arr[drag.i], [X, Y, w, h] = pieceRect(q, drag.gx, drag.gy, drag.r), ok = drag.ok;
        g.fillStyle = ok ? 'rgba(80,170,110,.28)' : 'rgba(220,70,50,.28)'; rr(g, X + 1, Y + 1, w - 2, h - 2, 6); g.fill();
        g.strokeStyle = ok ? 'rgba(60,140,90,.9)' : 'rgba(200,60,40,.9)'; g.lineWidth = 2; g.setLineDash([5, 4]); rr(g, X + 1, Y + 1, w - 2, h - 2, 6); g.stroke(); g.setLineDash([]);
        const [LX, LY, fw, fh] = pieceRect(q, GX(drag.px, drag.py) - drag.ax, GY(drag.px, drag.py) - drag.ay, drag.r);
        ell(g, LX + fw / 2, LY + fh * 0.75, fw * 0.45, fh * 0.22, 'rgba(0,0,0,.16)');
        g.save(); g.translate(LX + fw / 2, LY + fh / 2 - s * 0.15); g.scale(1.08, 1.08); g.translate(-fw / 2, -fh / 2);
        drawPiece(g, q.k, 0, 0, fw, fh, s, { t }); g.restore();
      }
      // things that fly: hearts to the pieces, crosses up and away, dust
      fx = fx.filter(e => t - e.t0 < e.d);
      fx.forEach(e => {
        const k = (t - e.t0) / e.d;
        if (e.k === 'heart') { const x = e.x + (e.tx - e.x) * k, y = e.y + (e.ty - e.y) * k - Math.sin(k * Math.PI) * s * 0.5; heartPath(g, x, y, s * 0.12); g.fillStyle = '#e8577a'; g.fill(); }
        else if (e.k === 'cross') { const x = e.x + (e.tx - e.x) * k * k, y = e.y + (e.ty - e.y) * k * k - Math.sin(k * Math.PI) * s * 0.8, r0 = s * 0.18 * (1 + k * 0.3); g.globalAlpha = 1 - Math.max(0, k - 0.8) * 5; g.save(); g.translate(x, y); g.rotate(k * 6); g.strokeStyle = '#d63b2f'; g.lineWidth = Math.max(2.5, s * 0.08); g.lineCap = 'round'; g.beginPath(); g.moveTo(-r0, -r0); g.lineTo(r0, r0); g.moveTo(r0, -r0); g.lineTo(-r0, r0); g.stroke(); g.restore(); g.globalAlpha = 1; }
        else if (e.k === 'coin') { const x = e.x + (e.tx - e.x) * k * k, y = e.y + (e.ty - e.y) * k * k - Math.sin(k * Math.PI) * s * 0.6; ell(g, x, y, s * 0.13, s * 0.13, '#d9a521'); ell(g, x, y, s * 0.09, s * 0.09, '#f5cd4d'); if (e.n > 1) { g.fillStyle = '#7a5200'; g.font = '700 ' + Math.round(s * 0.24) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('+' + e.n, x, y - s * 0.2); } }
        else if (e.k === 'dust') { g.globalAlpha = 1 - k; ell(g, e.x + e.vx * k * s, e.y + e.vy * k * s - k * s * 0.2, s * 0.08 * (1 + k), s * 0.06 * (1 + k), '#cdbb9c'); g.globalAlpha = 1; }
        else if (e.k === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = e.c || '#f2c14e'; g.lineWidth = 3 * (1 - k) + 1; g.beginPath(); g.arc(e.x, e.y, s * (0.3 + k * 0.9), 0, 7); g.stroke(); g.globalAlpha = 1; }
      });
      // closing soon: the light goes warm
      const left = S.time - S.t;
      if (!S.over && left < 10) { g.fillStyle = 'rgba(255,140,40,' + (0.06 + 0.04 * Math.sin(t * 6)) * (1 - left / 10) + ')'; g.fillRect(0, 0, cw, ch); }
      g.restore();
    }
    function pieceAt(g, i, q, X, Y, w, h, t) {
      const k0 = q.drop && t - q.drop < 0.3 ? (t - q.drop) / 0.3 : 1, e = k0 < 1 ? 0.16 * Math.sin(k0 * Math.PI) * (1 - k0) : 0;
      g.save();
      if (e) { g.translate(X + w / 2, Y + h); g.scale(1 + e, 1 - e); g.translate(-X - w / 2, -Y - h); }
      if (q.wob && t - q.wob < 0.35) { const k = (t - q.wob) / 0.35; g.translate(Math.sin(k * 30) * s * 0.05 * (1 - k), 0); }
      drawPiece(g, q.k, X, Y, w, h, s, { t, bob: q.k === 'cow' && t - lastMoo < 0.6 ? -Math.sin((t - lastMoo) / 0.6 * Math.PI) * s * 0.08 : 0 });
      if (q.fix && !q.k.includes('panel') && Game.KINDS[q.k].quiet) { /* fixed quiet pieces need no mark: they never move */ }
      if (q.fix && (q.k === 'cow' || q.k === 'panel' || q.k === 'long' || q.k === 'bench')) { // a little bolt: this one stays
        const bx = X + w - s * 0.16, by = Y + h - s * 0.14; ell(g, bx, by, s * 0.09, s * 0.09, 'rgba(70,60,50,.55)'); line(g, bx - s * 0.05, by, bx + s * 0.05, by, '#e8dfcf', 1.4);
      }
      if (sel === i && !drag && kbd) { g.strokeStyle = 'rgba(60,140,200,.9)'; g.lineWidth = 2; rr(g, X + 1, Y + 1, w - 2, h - 2, 6); g.stroke(); }
      g.restore();
    }
    function heart(g, i, t) {
      const q = S.arr[i]; if (drag && drag.i === i && drag.moved) return;
      const c = Game.center(q), x = SX(c[0], c[1]), y = SY(c[0], c[1]) - s * 0.92, n = S.hearts[i], need = S.need[i], full = n >= need;
      const pulse = q.hit && t - q.hit < 0.3 ? 1 + 0.35 * Math.sin((t - q.hit) / 0.3 * Math.PI) : 1, r = s * 0.2 * pulse;
      heartPath(g, x, y, r); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill();
      g.save(); heartPath(g, x, y, r * 0.8); g.clip();
      const f = n / need, top = y + r * 0.95 - (r * 1.9) * f;
      g.fillStyle = full ? '#e8577a' : '#ef7f9a'; g.fillRect(x - r * 1.3, top, r * 2.6, r * 2.6);
      g.restore();
      heartPath(g, x, y, r); g.strokeStyle = full ? '#c23a5c' : '#b06a7c'; g.lineWidth = Math.max(1.3, s * 0.04); g.stroke();
      if (full) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.moveTo(x - r * 0.35, y + r * 0.05); g.lineTo(x - r * 0.05, y + r * 0.35); g.lineTo(x + r * 0.42, y - r * 0.25); g.stroke(); }
    }

    // ---- the loop
    function frame(dt) {
      if (!S) return L.stop();
      const st = C.el.parentNode; if (st && (Math.abs(st.clientWidth - cw) > 1 || Math.abs(st.clientHeight - ch) > 1)) layout();
      const t = now();
      if (freeze > 0) freeze -= dt;
      else {
        acc += dt * (P.fast ? 2.5 : 1);
        let n = 0;
        while (acc >= Game.DT && n < 8) { Game.step(S); acc -= Game.DT; n++; events(); }
        if (n >= 8) acc = 0;
      }
      if (shake > 0) shake = Math.max(0, shake - dt * 30);
      if (comboT && t - comboT > 2.5) { combo = 0; comboT = 0; }
      if (S.over && !endShown && t - endAt > 0.7) showEnd();
      if (endShown && t - endAt > 6 && !fx.length) { draw(); return L.stop(); }
      hud(); draw();
    }
    function events() {
      const t = now(), stat = sel => { const a = F.q(sel), r = a.getBoundingClientRect(), c = C.el.getBoundingClientRect(); return [r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top]; };
      for (const e of S.ev) {
        const v = e.v;
        if (e.e === 'see') { v.seeT = t; }
        else if (e.e === 'heart') {
          const q = S.arr[e.p], c = Game.center(q), tx = SX(c[0], c[1]), ty = SY(c[0], c[1]) - s * 0.92;
          fx.push({ k: 'heart', x: v.sx || SX(v.x, v.y), y: v.sy || SY(v.x, v.y) - s * 0.6, tx, ty, t0: t, d: 0.45 });
          F.later(() => { q.hit = now(); }, 430);
          combo = Math.min(14, combo + 1); comboT = t;
          F.play('pop', { up: combo, after: 0.42 });
          if (firstHeartT == null) firstHeartT = S.t;
          if (e.full) { F.later(() => { q.hit = now(); fx.push({ k: 'ring', x: tx, y: ty, t0: now(), d: 0.6, c: '#e8577a' }); F.play('star'); }, 450); }
        } else if (e.e === 'coin' || (e.e === 'out' && e.pay)) {
          const [tx, ty] = stat('[data-v="h"]'), q = e.e === 'coin' ? Game.center(S.arr[e.p]) : [v.x, v.y];
          fx.push({ k: 'coin', x: SX(q[0], q[1]), y: SY(q[0], q[1]) - s * 0.6, tx, ty, t0: t, d: 0.7, n: e.n || 1 });
          F.play('coin', { loud: e.e === 'coin' ? 1 : 0.35 });
        } else if (e.e === 'lost') {
          const [tx, ty] = stat('[data-v="l"]');
          fx.push({ k: 'cross', x: SX(v.x, v.y), y: SY(v.x, v.y) - s * 0.5, tx, ty, t0: t, d: 0.8 });
          F.play('bad'); shake = 5; freeze = 0.06;
          F.later(() => { const el = F.q('[data-v="l"]'); el.classList.remove('mt-pop'); void el.offsetWidth; el.classList.add('mt-pop'); }, 700);
        } else if (e.e === 'moo') { if (t - lastMoo > 7) { lastMoo = t; moo(); } }
        else if (e.e === 'jump') { for (let i = 0; i < 3; i++) fx.push({ k: 'dust', x: SX(v.x, v.y), y: SY(v.x, v.y), vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.3, t0: t, d: 0.35 }); }
        else if (e.e === 'win') { endAt = t; finish(); }
        else if (e.e === 'day') { endAt = t; finish(); }
        else if (e.e === 'lose') { endAt = t; F.play('lose'); }
      }
      S.ev.length = 0;
    }
    // the cow says so
    function moo() {
      if (!F.soundOn) return; const a = K.audio(); if (!a) return;
      try {
        const t = a.currentTime + 0.02, o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(175, t + 0.18); o.frequency.exponentialRampToValueAtTime(110, t + 0.75);
        f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(900, t + 0.25); f.frequency.linearRampToValueAtTime(380, t + 0.75); f.Q.value = 4;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.08); g.gain.setValueAtTime(0.07, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
        o.connect(f); f.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.85);
      } catch (e) {}
    }

    // ---- the end of a day
    function finish() {
      const j = Game.judge(S);
      F.play('win');
      if (mode === 'my') {
        const my = D.state.my;
        saveMy({ coins: my.coins + S.coins, day: my.day + 1, best: Math.max(my.best, S.coins) });
        return;
      }
      if (mode === 'room') {
        const done = Object.assign({}, D.state.done), best = Object.assign({}, D.state.best), was = done[lv.id] || 0;
        done[lv.id] = Math.max(was, j.stars); best[lv.id] = Math.max(best[lv.id] == null ? -1 : best[lv.id], j.left);
        D.state.done = done; D.state.best = best; D.save();
        S.newBest = j.left > (S.prevBest = (D.state.best[lv.id] === j.left ? -1 : 0));
      } else {
        const day = K.dayKey(), dl = Object.assign({}, D.state.daily), was = dl[day];
        dl[day] = Math.max(was == null ? -1 : was, j.left); D.state.daily = dl; D.save();
        K.daily(ID, K.clock(j.left * 1000) + ' left');
      }
      keep();
    }
    function showEnd() {
      endShown = true;
      const j = Game.judge(S), won = j.won;
      if (mode === 'my') {
        endEl.innerHTML = `<div class="mt-card won"><b class="mt-t">Day ${D.state.my.day}</b><span class="mt-coins">+${K.num(S.coins)}</span><span class="mt-s">${K.plural(S.happy, 'happy visitor')} · best day ${K.num(D.state.my.best)}</span>
          <div class="ck-btns"><button class="ck-b soft" data-end="shop">${K.icon('bag')}Shop</button><button class="ck-b go" data-end="day">Next day ${K.icon('next')}</button></div></div>`;
        endEl.hidden = false; F.say('Day over. ' + S.coins + ' coins'); return;
      }
      const stars = won ? K.stars(j.stars) : '';
      const title = won ? (mode === 'daily' ? 'Today’s room' : 'Room ' + (idx + 1)) : j.why === 'lost' ? { nocow: 'They never saw the cow', tired: 'Nowhere to sit', crowd: 'Too crowded' }[j.most] || 'Too many left' : 'Closing time';
      const sub = won ? K.clock(j.left * 1000) + ' left · ' + j.lost + ' lost' : j.why === 'lost' ? (j.lost + ' walked out') : j.filled + ' of ' + j.of + ' hearts full';
      const next = won && mode === 'room' && idx < R.length - 1;
      endEl.innerHTML = `<div class="mt-card ${won ? 'won' : 'lost'}"><b class="mt-t">${K.esc(title)}</b>${stars ? '<div class="mt-stars">' + stars + '</div>' : ''}<span class="mt-s">${K.esc(sub)}</span>
        <div class="ck-btns">${next ? `<button class="ck-b soft" data-end="again">${K.icon('restart')}Again</button><button class="ck-b go" data-end="next">Next ${K.icon('next')}</button>` : `<button class="ck-b go" data-end="again">${K.icon('restart')}Again</button>`}</div></div>`;
      endEl.hidden = false;
      F.say(title + '. ' + sub);
      if (won && j.stars === 3) F.confetti && F.confetti();
      const b = endEl.querySelector('.go'); if (b && !F.touch) b.focus({ preventScroll: true });
    }
    function hideEnd() { endShown = false; endEl.hidden = true; endEl.innerHTML = ''; }
    F.on(endEl, 'click', e => {
      const b = e.target.closest('[data-end]'); if (!b) return;
      if (b.dataset.end === 'next') { startRoom(idx + 1); F.play('go'); } else if (b.dataset.end === 'day') { startMy(); F.play('go'); } else if (b.dataset.end === 'shop') shop(); else again();
    });

    // ---- hands on the pieces
    function hit(px, py) {
      let best = -1, bd = 1e9;
      S.arr.forEach((q, i) => {
        const [X, Y, w, h] = pieceRect(q), up = Game.KINDS[q.k].land ? s * 0.4 : Game.KINDS[q.k].quiet || q.k === 'panel' || q.k === 'long' ? s * 0.45 : s * 0.1, m = F.touch ? s * 0.18 : 2;
        if (px >= X - m && px <= X + w + m && py >= Y - up - m && py <= Y + h + m) { const d = Math.hypot(px - X - w / 2, py - Y - h / 2) - (q.fix ? -s : 0); if (d < bd) { bd = d; best = i; } }
      });
      return best;
    }
    // where the piece would land for a finger at (px, py)
    function aim(px, py) { return [Math.round(GX(px, py) - drag.ax), Math.round(GY(px, py) - drag.ay)]; }
    function viewFor(i, x, y, r) {
      const q = S.arr[i], k = Game.KINDS[q.k], G0 = Game.room(lv), arr = S.arr.map((z, j) => (j === i ? Object.assign({}, z, { x, y, r }) : z));
      const Wd = Game.world(lv, arr), cells = new Uint8Array(G0.W * G0.H);
      const target = k.land ? i : k.quiet ? i : k.sight ? Wd.lands[0] : -1;
      if (target == null || target < 0) return null;
      for (let cy = 0; cy < G0.H; cy++) for (let cx = 0; cx < G0.W; cx++) {
        const c = cy * G0.W + cx; if (Wd.m.walk[c] || G0.base[c] !== 0) continue;
        const px = cx + 0.5, py = cy + 0.5, cc = Game.center(arr[target]);
        let see = Game.seesPiece(Wd, px, py, target);
        if (k.quiet) see = see && Math.hypot(cc[0] - px, cc[1] - py) < Game.PEOPLE.w.R;
        cells[c] = k.sight ? (see ? 0 : 1) : see ? 1 : 0;
      }
      return { cells, color: k.quiet ? 'rgba(232,87,122,.22)' : k.land ? 'rgba(242,193,78,.3)' : 'rgba(70,60,90,.2)' };
    }
    const cv = C.el;
    K.drag(cv, {
      down(p) {
        if (!S || endShown) return;
        K.audio && F.soundOn && K.audio();
        const px = p.x, py = p.y, i = hit(px, py);
        if (i < 0) return;
        const q = S.arr[i];
        sel = i;
        if (q.fix) { q.wob = now(); F.play('bad', { loud: 0.5 }); drag = null; L.start(); return; }
        drag = { i, ax: GX(px, py) - q.x, ay: GY(px, py) - q.y, r: q.r, gx: q.x, gy: q.y, px, py, moved: false, ok: true, view: null, key: '' };
        drag.ax = K.clamp(drag.ax, 0, Game.dims(q.k, q.r)[0] - 0.01); drag.ay = K.clamp(drag.ay, 0, Game.dims(q.k, q.r)[1] - 0.01);
        F.play('pick'); L.start();
      },
      move(p) {
        if (!drag) return;
        drag.px = p.x; drag.py = p.y - (F.touch ? s * 0.5 : 0);
        if (!drag.moved && Math.hypot(p.dx, p.dy) < 6) return;
        if (!drag.moved) { drag.moved = true; F.coach.done(); }
        const [gx, gy] = aim(drag.px, drag.py);
        const ok = !Game.fits(lv, S.arr, drag.i, gx, gy, drag.r);
        drag.gx = gx; drag.gy = gy; drag.ok = ok;
        const key = gx + ',' + gy + ',' + drag.r;
        if (ok && key !== drag.key) { drag.key = key; drag.view = viewFor(drag.i, gx, gy, drag.r); F.play('tick', { loud: 0.4 }); }
        else if (!ok && !drag.view) drag.view = null;
      },
      up(p) {
        if (!drag) return;
        const d = drag; drag = null;
        const q = S.arr[d.i];
        if (!d.moved) { turn(d.i); return; }
        let to = d.ok ? [d.gx, d.gy] : nearestFit(d.i, d.gx, d.gy, d.r);
        if (!to) { F.play('bad'); q.wob = now(); return; }
        place(d.i, to[0], to[1], d.r);
      },
      cancel() { drag = null; }
    });
    cv.classList.add('ck-hold');
    function nearestFit(i, gx, gy, r) {
      let best = null, bd = 9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const d = dx * dx + dy * dy; if (d < bd && !Game.fits(lv, S.arr, i, gx + dx, gy + dy, r)) { bd = d; best = [gx + dx, gy + dy]; } }
      return best;
    }
    function place(i, x, y, r) {
      const q = S.arr[i];
      if (q.x === x && q.y === y && q.r === r) { q.drop = now(); return; }
      const arr = S.arr.map((z, j) => (j === i ? Object.assign({}, z, { x, y, r }) : Object.assign({}, z)));
      Game.rearrange(S, arr);
      const nq = S.arr[i]; nq.drop = now(); moved++;
      F.play('thud'); shake = 3; F.buzz(8);
      const [X, Y, w, h] = pieceRect(nq); if (!K.still()) for (let k = 0; k < 6; k++) fx.push({ k: 'dust', x: X + (k % 2 ? w : 0), y: Y + h * (0.5 + 0.1 * k / 6), vx: (k % 2 ? 0.5 : -0.5) * (0.6 + Math.random() * 0.4), vy: (Math.random() - 0.5) * 0.3, t0: now(), d: 0.4 });
      if (nq.k === 'cow') { lastMoo = now(); moo(); }
      keep(); L.start();
    }
    function turn(i) {
      const q = S.arr[i], k = Game.KINDS[q.k];
      if (!k.rot) { q.wob = now(); F.play('tap'); L.start(); return; }
      const r = q.r ^ 1, [w, h] = Game.dims(q.k, q.r), tries = [];
      // turn around the middle, else wherever it fits nearby
      const mx = q.x + (w - 1) / 2, my = q.y + (h - 1) / 2, [w2, h2] = Game.dims(q.k, r);
      tries.push([Math.round(mx - (w2 - 1) / 2), Math.round(my - (h2 - 1) / 2)], [q.x, q.y]);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tries.push([q.x + dx, q.y + dy]);
      const ok = tries.find(([x, y]) => !Game.fits(lv, S.arr, i, x, y, r));
      if (!ok) { q.wob = now(); F.play('bad'); L.start(); return; }
      place(i, ok[0], ok[1], r);
    }
    function keys(k) {
      if (!S) return false;
      kbd = true;
      if (k === 'a' || k === 'r' && endShown) { again(); return true; }
      if (endShown && (k === 'Enter' || k === 'n') && Game.judge(S).won && mode === 'room') { startRoom(idx + 1); return true; }
      if (k === 'f') { toggleFast(); return true; }
      const movable = S.arr.map((q, i) => (q.fix ? -1 : i)).filter(i => i >= 0);
      if (!movable.length) return false;
      if (k === 'Tab' || k === 'n') { sel = movable[(movable.indexOf(sel) + 1) % movable.length]; L.start(); draw(); return true; }
      if (sel < 0 || S.arr[sel].fix) sel = movable[0];
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (d) { const q = S.arr[sel], dx = T ? d[1] : d[0], dy = T ? d[0] : d[1]; if (!Game.fits(lv, S.arr, sel, q.x + dx, q.y + dy, q.r)) place(sel, q.x + dx, q.y + dy, q.r); else { q.wob = now(); L.start(); } return true; }
      if (k === ' ' || k === 't') { turn(sel); return true; }
      return false;
    }
    function toggleFast() { P.set('fast', P.fast ? 0 : 1); F.q('[data-act="fast"]').setAttribute('aria-pressed', P.fast ? 'true' : 'false'); }
    F.q('[data-act="fast"]').setAttribute('aria-pressed', P.fast ? 'true' : 'false');
    F.acts({ again: () => again(), fast: () => toggleFast() });

    // ---- sheets
    function roomsSheet() {
      if (!D) return;
      const top = Game.reach(D.state.done), today = K.dayKey(), dl = D.state.daily[today];
      const cells = R.map((l, i) => { const st = D.state.done[l.id] || 0, locked = i > top; return `<button class="ck-cell mt-cell${st ? ' done' : ''}" data-i="${i}" ${locked ? 'disabled' : ''} ${mode === 'room' && i === idx ? 'aria-current="true"' : ''}><b>${i + 1}</b><span class="mt-mini">${locked ? K.icon('lock') : K.stars(st)}</span></button>`; }).join('');
      const total = Object.values(D.state.done).reduce((a, b) => a + b, 0);
      const sh = F.sheet({
        title: 'Rooms', html: `<div class="ck-btns mt-modes"><button class="ck-b" data-daily>${K.icon('calendar')}Today${dl != null ? ' · ' + K.clock(dl * 1000) : ''}</button><button class="ck-b" data-my>${K.icon('home')}My museum</button></div>
          <div class="ck-cells mt-cells">${cells}</div><p class="mt-total">${total} of ${R.length * 3} stars</p>`
      });
      sh.body.addEventListener('click', e => {
        const d = e.target.closest('[data-daily]'); if (d) { sh.close(); startDaily(); return; }
        if (e.target.closest('[data-my]')) { sh.close(); startMy(); return; }
        const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; sh.close(); startRoom(+b.dataset.i);
      });
    }
    // ---- the shop of one's own museum
    function shop() {
      if (mode !== 'my') return;
      const coins = () => D.state.my.coins + (S && !S.over ? S.coins : 0);
      const wing = D.state.my.wing, wp = Game.WING_PRICE[wing + 1];
      const rows = Game.SHOP.map(([k, price]) => `<button class="ck-row mt-buy" data-k="${k}"><canvas width="44" height="44"></canvas><span class="main">${Game.KINDS[k].name}${Game.KINDS[k].quiet ? '<small>fills a heart</small>' : ''}</span><b>${price}</b></button>`).join('')
        + (wp ? `<button class="ck-row mt-buy" data-k="wing"><span class="mt-wing">${K.icon('expand')}</span><span class="main">A bigger room</span><b>${wp}</b></button>` : '');
      const sh = F.sheet({ title: 'Shop', html: `<p class="mt-have">${K.icon('star')}<b>${K.num(coins())}</b> coins</p><div class="ck-list">${rows}</div>` });
      sh.qa('.mt-buy').forEach(b => {
        const k = b.dataset.k, price = k === 'wing' ? wp : Game.SHOP.find(x => x[0] === k)[1];
        if (price > coins()) b.disabled = true;
        const cv2 = b.querySelector('canvas'); if (cv2) { const dpr = Math.min(3, window.devicePixelRatio || 1); cv2.width = 44 * dpr; cv2.height = 44 * dpr; const g = cv2.getContext('2d'); g.scale(dpr, dpr); const [w, h] = Game.dims(k, 0), z = 30 / Math.max(w, h); drawPiece(g, k, 22 - w * z / 2, 26 - h * z / 2, w * z, h * z, z, { t: 0 }); }
        b.addEventListener('click', () => { if (price > coins()) return; sh.close(); buy(k, price); });
      });
    }
    function buy(k, price) {
      const my = D.state.my;
      // spend from the bank first, then from today
      const fromBank = Math.min(my.coins, price), fromDay = price - fromBank;
      if (fromDay > (S && !S.over ? S.coins : 0)) return;
      if (S && !S.over) S.coins -= fromDay;
      if (k === 'wing') { saveMy({ coins: my.coins - fromBank, wing: my.wing + 1 }); D.state.my = Game.cleanMy(D.state.my); startMy(); F.play('win'); F.flash('More room', 1200); return; }
      const q = { k, x: 0, y: 0, r: 0 }, tmp = S.arr.concat([q]), f = Game.freeSpot(S.lv, tmp, tmp.length - 1);
      if (!f) { F.flash('No room left: buy a bigger one', 1800); if (fromDay) S.coins += fromDay; return; }
      q.x = f[0]; q.y = f[1];
      Game.addPiece(S, q);
      const nq = S.arr[S.arr.length - 1]; nq.drop = now(); sel = S.arr.length - 1;
      saveMy({ coins: my.coins - fromBank });
      F.play('thud'); shake = 3; L.start(); hud();
      if (S.over) draw();
    }
    function settings() {
      const sh = F.sheet({ title: 'Settings', html: '<div class="mt-set"></div>' }), box = sh.q('.mt-set');
      box.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); if (S && !S.over) begin(S.arr.map(q => Object.assign({}, q))); } })]));
      box.append(K.el('p', { class: 'mt-note' }, 'Easy: more time, five may leave. Hard: less time, two.'));
      box.append(K.toggle({ label: 'Sound', value: !!F.soundOn, onChange: v => F.setSound(v) }));
      box.append(K.toggle({ label: 'Faster days', value: !!P.fast, onChange: () => toggleFast() }));
      const wipe = K.el('button', { class: 'ck-b no full' }, 'Start over');
      wipe.addEventListener('click', async () => {
        if (!(await F.confirm({ title: 'Start over?', text: 'All stars and rooms go.', ok: 'Start over', no: true }))) return;
        D.state.done = {}; D.state.best = {}; D.state.daily = {}; D.save(); P.set('arr', {}); P.set('room', 0); sh.close(); startRoom(0);
      });
      box.append(wipe);
    }

    F.onTheme(() => { bgKey = ''; draw(); });
    F.peek = () => ({
      room: lv && lv.id, idx, mode, S, arr: S && S.arr, endShown, s, T, firstHeartT, moved, box: [cw, ch, ox, oy, vw, vh],
      go: i => startRoom(i), daily: () => startDaily(), my: () => startMy(),
      cell: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + SX(x + 0.5, y + 0.5), r.top + SY(x + 0.5, y + 0.5) + (F.touch ? s * 0.5 : 0)]; },
      pieceAt: i => { const q = S.arr[i], [X, Y, w, h] = pieceRect(q), r = C.el.getBoundingClientRect(); return [r.left + X + w / 2, r.top + Y + h / 2]; }
    });
  }

  Cade.registerWidget({
    name: 'Museum Traffic',
    description: 'Drag the cow, the vases and the wall panels while visitors stream through, so every quiet piece gets looked at and nobody gets stuck in a crowd',
    icon: '🏛️',
    tags: 'game,puzzle,simulation,museum,crowd,visitors,sightlines,drag,levels,daily',
    open
  });
})();
