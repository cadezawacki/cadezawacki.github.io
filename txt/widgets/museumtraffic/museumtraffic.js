/* Museum Traffic — arrange an exhibition around how visitors actually move. Visitors walk by what they see from
 * where they stand (walls, tall pieces and other people block the view), are pulled by landmarks, turn right,
 * peek at what is half hidden, avoid crowds, rest on benches and look for the exit. 50 exhibitions in 7 chapters,
 * a daily, a free design mode with share codes.
 * The rules and the day need no page and are the same everywhere (K.rng, only + - * / and sqrt):
 * node txt/widgets/museumtraffic/museumtraffic.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Time: one day is 78 s of simulation, 10:00 to 17:00
  // =========================================================================
  const DT = 0.1, DAY = 78, ARRIVE = 50, CLOSE = 64, NOON = 21.4, LOST_T = 14;
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];       // facing of wall pieces: S E N W
  const SQ2 = 1.4142135623730951;

  // =========================================================================
  // What can stand in a museum
  // on: floor | wall | ceil;  w×h cells (wall pieces: w along the wall);  rot: 2 (turns 90°) or 4 (points);
  // cat: land (landmark) art quiet donor frame fur;  sal: pull;  dwell: seconds a visitor likes to look
  // =========================================================================
  const KINDS = {
    cow:       { name: 'Prize cow', on: 'floor', w: 2, h: 2, cat: 'land', sal: 5, dwell: 6, tall: 1, solid: 1, kid: 1 },
    tractor:   { name: 'Tractor', on: 'floor', w: 2, h: 2, cat: 'land', sal: 4, dwell: 5, tall: 1, solid: 1, kid: 1 },
    ship:      { name: 'Ship', on: 'floor', w: 4, h: 2, cat: 'land', sal: 6, dwell: 7, tall: 1, solid: 1, kid: 1 },
    bigclock:  { name: 'Tall clock', on: 'floor', w: 1, h: 1, cat: 'land', sal: 3.2, dwell: 5, tall: 1, solid: 1, clock: 1 },
    colossus:  { name: 'Large sculpture', on: 'floor', w: 2, h: 2, cat: 'land', sal: 5, dwell: 6, tall: 1, solid: 1, round: 1 },
    statue:    { name: 'Statue', on: 'floor', w: 1, h: 1, cat: 'art', sal: 2.4, dwell: 4, tall: 1, solid: 1, round: 1 },
    bust:      { name: 'Bust', on: 'floor', w: 1, h: 1, cat: 'art', sal: 1.8, dwell: 3.5, solid: 1, round: 1 },
    twist:     { name: 'Abstract sculpture', on: 'floor', w: 1, h: 1, cat: 'art', sal: 2, dwell: 4, tall: 1, solid: 1, round: 1 },
    case:      { name: 'Display case', on: 'floor', w: 1, h: 1, cat: 'art', sal: 1.6, dwell: 4, solid: 1 },
    smallcase: { name: 'Small case', on: 'floor', w: 1, h: 1, cat: 'quiet', sal: 0.9, dwell: 4, solid: 1 },
    painting:  { name: 'Painting', on: 'wall', w: 1, cat: 'art', sal: 2, dwell: 4 },
    big:       { name: 'Great painting', on: 'wall', w: 2, cat: 'land', sal: 6, dwell: 7 },
    small:     { name: 'Small painting', on: 'wall', w: 1, cat: 'quiet', sal: 0.8, dwell: 4 },
    donor:     { name: 'Donor portrait', on: 'wall', w: 1, cat: 'donor', sal: 0.7, dwell: 3 },
    frame:     { name: 'Empty frame', on: 'wall', w: 1, cat: 'frame', sal: 1, dwell: 5 },
    tapestry:  { name: 'Tapestry', on: 'wall', w: 2, cat: 'art', sal: 2.2, dwell: 5, fragile: 1 },
    wallclock: { name: 'Wall clock', on: 'wall', w: 1, cat: 'art', sal: 1.4, dwell: 3, clock: 1 },
    partition: { name: 'Wall panel', on: 'floor', w: 2, h: 1, rot: 2, cat: 'fur', tall: 1, solid: 1 },
    bench:     { name: 'Bench', on: 'floor', w: 2, h: 1, rot: 2, cat: 'fur', solid: 1 },
    rope:      { name: 'Rope', on: 'floor', w: 2, h: 1, rot: 2, cat: 'fur', solid: 1 },
    sign:      { name: 'Sign', on: 'floor', w: 1, h: 1, rot: 4, cat: 'fur', solid: 1 },
    exitsign:  { name: 'Exit sign', on: 'floor', w: 1, h: 1, cat: 'fur', solid: 1 },
    lamp:      { name: 'Spotlight', on: 'ceil', w: 1, h: 1, cat: 'fur' },
    guard:     { name: 'Guard', on: 'floor', w: 1, h: 1, cat: 'fur', solid: 1 }
  };
  const SEEN_CATS = { land: 1, art: 1, quiet: 1, donor: 1, frame: 1 };

  // =========================================================================
  // Who comes. speed in cells (meters) a second; pref by category; avoid: of crowds; right: the habit to turn
  // right; curious: about what is half hidden; drain: of energy a second; stay: seconds they mean to spend;
  // noise: talking; h: how much of the view they block
  // =========================================================================
  const TYPES = {
    walker:  { name: 'Visitor', speed: 1.0, dwell: 1, land: 1.3, art: 1, quiet: 0.8, donor: 0.3, frame: 0.6, avoid: 1, right: 0.35, curious: 0.35, drain: 0.011, stay: 44, noise: 0.15, r: 0.2, h: 1 },
    rusher:  { name: 'Famous-thing hunter', speed: 1.35, dwell: 0.55, land: 4, art: 0.45, quiet: 0.12, donor: 0.04, frame: 0.1, avoid: 0.35, right: 0.2, curious: 0.05, drain: 0.009, stay: 30, noise: 0.25, r: 0.2, h: 1 },
    reader:  { name: 'Label reader', speed: 0.78, dwell: 2.1, land: 0.9, art: 1.2, quiet: 1.6, donor: 0.9, frame: 1.7, avoid: 1.4, right: 0.4, curious: 0.5, drain: 0.01, stay: 62, noise: 0.05, r: 0.2, h: 1 },
    tired:   { name: 'Tired feet', speed: 0.62, dwell: 1.1, land: 1.2, art: 1, quiet: 0.9, donor: 0.4, frame: 0.7, avoid: 1.2, right: 0.35, curious: 0.2, drain: 0.034, stay: 52, noise: 0.1, r: 0.2, h: 1, bench: 1 },
    child:   { name: 'Child', speed: 1.4, dwell: 0.5, land: 2.2, art: 0.5, quiet: 0.35, donor: 0.05, frame: 0.2, avoid: 0.2, right: 0.1, curious: 1, drain: 0.006, stay: 34, noise: 1, r: 0.15, h: 0.35, kid: 1 },
    guide:   { name: 'Tour guide', speed: 0.9, dwell: 2.4, land: 2, art: 1.2, quiet: 0.7, donor: 0.5, frame: 0.8, avoid: 0.1, right: 0.2, curious: 0.1, drain: 0.008, stay: 58, noise: 0.9, r: 0.2, h: 1 },
    member:  { name: 'On a tour', speed: 1.0, dwell: 1, land: 1, art: 1, quiet: 1, donor: 1, frame: 1, avoid: 0.2, right: 0, curious: 0.2, drain: 0.01, stay: 60, noise: 0.55, r: 0.2, h: 1 },
    teacher: { name: 'Teacher', speed: 1.0, dwell: 1.6, land: 2.2, art: 1, quiet: 0.6, donor: 0.2, frame: 0.6, avoid: 0.1, right: 0.2, curious: 0.2, drain: 0.008, stay: 48, noise: 0.7, r: 0.2, h: 1 },
    pupil:   { name: 'Pupil', speed: 1.2, dwell: 0.8, land: 1, art: 1, quiet: 1, donor: 1, frame: 1, avoid: 0.1, right: 0, curious: 0.6, drain: 0.006, stay: 50, noise: 1, r: 0.15, h: 0.4, kid: 1 },
    student: { name: 'Art student', speed: 0.9, dwell: 3.6, land: 0.6, art: 1.8, quiet: 1.5, donor: 0.6, frame: 1.2, avoid: 1.6, right: 0.3, curious: 0.6, drain: 0.008, stay: 64, noise: 0.03, r: 0.2, h: 1.2 },
    date:    { name: 'On a date', speed: 0.82, dwell: 1.3, land: 0.8, art: 1.2, quiet: 1.25, donor: 0.2, frame: 1.1, avoid: 2.3, right: 0.35, curious: 0.5, drain: 0.014, stay: 50, noise: 0.1, r: 0.2, h: 1, bench: 0.6 },
    partner: { name: 'On a date', speed: 0.82, dwell: 1, land: 1, art: 1, quiet: 1, donor: 1, frame: 1, avoid: 2, right: 0, curious: 0.3, drain: 0.01, stay: 60, noise: 0.1, r: 0.2, h: 1 },
    wheel:   { name: 'Wheelchair user', speed: 0.85, dwell: 1.1, land: 1.3, art: 1, quiet: 0.9, donor: 0.3, frame: 0.7, avoid: 1.1, right: 0.3, curious: 0.3, drain: 0.008, stay: 48, noise: 0.1, r: 0.3, h: 0.7, wide: 1 },
    thief:   { name: 'Someone in a cap', speed: 1.05, dwell: 0.6, land: 0.8, art: 0.6, quiet: 0.6, donor: 0.2, frame: 0.3, avoid: 0.6, right: 0.2, curious: 0.2, drain: 0.004, stay: 70, noise: 0.02, r: 0.2, h: 1 },
    tuesday: { name: 'Mrs. Szabo', speed: 0.7, dwell: 1, land: 0.4, art: 0.6, quiet: 0.6, donor: 0.1, frame: 0.8, avoid: 1.5, right: 0.3, curious: 0.1, drain: 0.006, stay: 70, noise: 0.02, r: 0.2, h: 1 }
  };
  const FOLLOW = { member: 'guide', pupil: 'teacher', partner: 'date' };

  // =========================================================================
  // The plan. Map characters:
  //  ' ' outside  '#' wall  'o' column  'w' window  E entrance  X exit  D both  c café
  //  floors (a room is all touching cells of one floor):  . oak  , stone  : terrazzo  ; carpet  ~ dark room  - linoleum
  // =========================================================================
  const FLOORS = '.,:;~-';
  const grids = new Map();
  function grid(level) {
    const key = level.map.join('\n');
    if (grids.has(key)) return grids.get(key);
    const H = level.map.length, W = Math.max(...level.map.map(r => r.length)), N = W * H;
    const t = new Uint8Array(N), mat = new Array(N).fill(' ');
    const ins = [], outs = [], cafe = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = level.map[y][x] || ' ', c = y * W + x;
      mat[c] = ch;
      if (ch === '#') t[c] = 2; else if (ch === 'o') t[c] = 3; else if (ch === 'w') t[c] = 7;
      else if (ch === 'E') { t[c] = 4; ins.push(c); } else if (ch === 'X') { t[c] = 5; outs.push(c); } else if (ch === 'D') { t[c] = 6; ins.push(c); outs.push(c); }
      else if (ch === 'c') { t[c] = 1; cafe.push(c); } else if (FLOORS.includes(ch)) t[c] = 1;
    }
    // a door takes the floor of the room it opens into
    for (const c of ins.concat(outs)) { const n = nb4(W, H, c).find(d => t[d] === 1); mat[c] = n == null ? '.' : mat[n]; }
    // rooms
    const room = new Int16Array(N).fill(-1), rooms = [];
    for (let c = 0; c < N; c++) {
      if (!(t[c] === 1 || t[c] >= 4 && t[c] <= 6) || room[c] >= 0) continue;
      const id = rooms.length, m = mat[c], cells = [c]; room[c] = id;
      for (let i = 0; i < cells.length; i++) for (const d of nb4(W, H, cells[i])) if (room[d] < 0 && (t[d] === 1 || t[d] >= 4 && t[d] <= 6) && mat[d] === m) { room[d] = id; cells.push(d); }
      let sx = 0, sy = 0; cells.forEach(q => { sx += q % W; sy += (q / W) | 0; });
      const mx = sx / cells.length, my = sy / cells.length;
      let best = cells[0], bd = 1e9; cells.forEach(q => { const dx = q % W - mx, dy = ((q / W) | 0) - my, d = dx * dx + dy * dy; if (t[q] === 1 && d < bd) { bd = d; best = q; } });
      rooms.push({ id, mat: m, cells, anchor: best, dark: m === '~', name: (level.rooms && level.rooms[m]) || ROOMNAMES[m] || 'Room' });
    }
    const g = { W, H, N, t, mat, ins, outs, cafe, room, rooms };
    grids.set(key, g);
    return g;
  }
  const ROOMNAMES = { '.': 'Hall', ',': 'Stone Room', ':': 'Gallery', ';': 'Red Room', '~': 'Dark Room', '-': 'Annex' };
  function nb4(W, H, c) { const x = c % W, y = (c / W) | 0, o = []; if (y + 1 < H) o.push(c + W); if (x + 1 < W) o.push(c + 1); if (y > 0) o.push(c - W); if (x > 0) o.push(c - 1); return o; }
  const isFloor = (g, c) => g.t[c] === 1;
  const isDoor = (g, c) => g.t[c] >= 4 && g.t[c] <= 6;

  // =========================================================================
  // Arranging: a piece is { id, k, x, y, r } (x < 0: in storage)
  // =========================================================================
  function dims(k, r) { const d = KINDS[k]; return d.rot === 2 && r % 2 ? [d.h, d.w] : [d.w || 1, d.h || 1]; }
  // the cells a piece covers, or null when outside the plan
  function cellsOf(g, k, x, y, r) {
    const d = KINDS[k], out = [];
    if (d.on === 'wall') {
      const ax = r % 2 === 0 ? 1 : 0, ay = 1 - ax;
      for (let i = 0; i < d.w; i++) { const cx = x + ax * i, cy = y + ay * i; if (cx < 0 || cy < 0 || cx >= g.W || cy >= g.H) return null; out.push(cy * g.W + cx); }
      return out;
    }
    const [w, h] = dims(k, r);
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const cx = x + dx, cy = y + dy; if (cx < 0 || cy < 0 || cx >= g.W || cy >= g.H) return null; out.push(cy * g.W + cx); }
    return out;
  }
  // which faces of a wall cell look onto the floor
  function faces(g, x, y) { const o = []; DIRS.forEach((d, i) => { const nx = x + d[0], ny = y + d[1]; if (nx >= 0 && ny >= 0 && nx < g.W && ny < g.H && isFloor(g, ny * g.W + nx)) o.push(i); }); return o; }
  // Can piece i stand at x, y, r with the others where they are? → '' or why not
  function fits(level, arr, i, x, y, r) {
    const g = grid(level), p = arr[i], d = KINDS[p.k], cs = cellsOf(g, p.k, x, y, r);
    if (!cs) return 'outside';
    const used = new Map();
    arr.forEach((q, j) => { if (j === i || q.x < 0) return; const qd = KINDS[q.k]; if ((qd.on === 'ceil') !== (d.on === 'ceil') || (qd.on === 'wall') !== (d.on === 'wall')) return; (cellsOf(g, q.k, q.x, q.y, q.r) || []).forEach(c => used.set(c, j)); });
    for (const c of cs) {
      if (used.has(c)) return 'taken';
      if (d.on === 'wall') {
        if (g.t[c] !== 2) return 'wall';
        const f = DIRS[r], n = c + f[1] * g.W + f[0], nx = c % g.W + f[0], ny = ((c / g.W) | 0) + f[1];
        if (nx < 0 || ny < 0 || nx >= g.W || ny >= g.H || !isFloor(g, n)) return 'facing';
      } else {
        if (!isFloor(g, c)) return 'floor';
        if (d.on === 'floor' && nb4(g.W, g.H, c).some(n => isDoor(g, n))) return 'door';
        if (d.on === 'floor' && g.cafe.includes(c)) return 'cafe';
      }
    }
    if (d.on === 'floor' && d.solid) {                         // the way out must stay open
      const was = { x: p.x, y: p.y, r: p.r }; p.x = x; p.y = y; p.r = r;
      const ok = through(level, arr); p.x = was.x; p.y = was.y; p.r = was.r;
      if (!ok) return 'blocks';
    }
    return '';
  }
  function solidMask(level, arr, skip) {
    const g = grid(level), m = new Uint8Array(g.N);
    arr.forEach((q, j) => { if (j === skip || q.x < 0) return; const d = KINDS[q.k]; if (d.on === 'floor' && d.solid) (cellsOf(g, q.k, q.x, q.y, q.r) || []).forEach(c => { m[c] = 1; }); });
    return m;
  }
  function through(level, arr) {
    const g = grid(level), m = solidMask(level, arr), seen = new Uint8Array(g.N), todo = g.ins.slice();
    todo.forEach(c => { seen[c] = 1; });
    for (let i = 0; i < todo.length; i++) for (const n of nb4(g.W, g.H, todo[i])) if (!seen[n] && !m[n] && (isFloor(g, n) || isDoor(g, n))) { seen[n] = 1; todo.push(n); }
    return g.outs.every(c => seen[c]);
  }
  // A wall piece dropped on a wall turns to the floor by itself; r is kept when it fits
  function faceFor(level, k, x, y, r) {
    const g = grid(level), d = KINDS[k];
    if (d.on !== 'wall') return r;
    const ok = rr => { const cs = cellsOf(g, k, x, y, rr); if (!cs) return false; return cs.every(c => { const f = DIRS[rr], nx = c % g.W + f[0], ny = ((c / g.W) | 0) + f[1]; return g.t[c] === 2 && nx >= 0 && ny >= 0 && nx < g.W && ny < g.H && isFloor(g, ny * g.W + nx); }); };
    if (ok(r)) return r;
    for (const rr of [0, 1, 3, 2]) if (ok(rr)) return rr;
    return r;
  }
  function startArr(level) { return level.pieces.map(p => ({ id: p.id, k: p.k, x: p.at ? p.at[0] : -1, y: p.at ? p.at[1] : -1, r: p.at ? p.at[2] || 0 : 0 })); }
  // pieces not where they started: the count for "few changes"
  function changes(level, arr) { const s = startArr(level); return arr.reduce((n, q, i) => n + (q.x !== s[i].x || q.y !== s[i].y || (q.x >= 0 && q.r !== s[i].r) ? 1 : 0), 0); }
  // a stored solution [[id, x, y, r] …] applied to the start
  function applySol(level, sol) {
    const a = startArr(level);
    (sol || []).forEach(m => { const q = a.find(p => p.id === m[0]); if (q) { q.x = m[1]; q.y = m[2]; q.r = m[3] || 0; } });
    return a;
  }
  function diffSol(level, arr) { const s = startArr(level); return arr.filter((q, i) => q.x !== s[i].x || q.y !== s[i].y || q.r !== s[i].r).map(q => [q.id, q.x, q.y, q.r]); }

  // =========================================================================
  // The world of one day: what blocks, what is seen from where, the ways to everything
  // =========================================================================
  function world(level, arr) {
    const g = grid(level), N = g.N, W = g.W;
    const walk = new Uint8Array(N), tall = new Uint8Array(N), own = new Int16Array(N).fill(-1), lampAt = new Uint8Array(N);
    for (let c = 0; c < N; c++) { walk[c] = isFloor(g, c) || isDoor(g, c) ? 1 : 0; tall[c] = g.t[c] === 2 || g.t[c] === 3 || g.t[c] === 7 ? 1 : 0; }
    const P = [];
    arr.forEach((q, j) => {
      if (q.x < 0) return;
      const d = KINDS[q.k], cs = cellsOf(g, q.k, q.x, q.y, q.r) || [], lp = level.pieces[j] || {};
      const o = { i: P.length, j, id: q.id, k: q.k, d, cells: cs, x: q.x, y: q.y, r: q.r, cat: d.cat, sal: d.sal || 0, dwell: d.dwell || 0, lp, seenCat: !!SEEN_CATS[d.cat] };
      if (d.on === 'ceil') { lampAt[cs[0]] = 1; o.cx = q.x + 0.5; o.cy = q.y + 0.5; }
      else if (d.on === 'wall') {
        const f = DIRS[q.r]; o.fx = f[0]; o.fy = f[1];
        let sx = 0, sy = 0; cs.forEach(c => { sx += c % W + 0.5; sy += ((c / W) | 0) + 0.5; });
        o.cx = sx / cs.length + f[0] * 0.52; o.cy = sy / cs.length + f[1] * 0.52;   // just in front of the face
        cs.forEach(c => { own[c] = o.i; });
      } else {
        const [w, h] = dims(q.k, q.r); o.cx = q.x + w / 2; o.cy = q.y + h / 2;
        cs.forEach(c => { own[c] = o.i; if (d.solid) walk[c] = 0; if (d.tall) tall[c] = 1; });
      }
      if (lp.sal != null) o.sal = lp.sal;
      if (lp.dwell != null) o.dwell = lp.dwell;
      P.push(o);
    });
    // wheelchairs: no cell squeezed between two blocked sides
    const wide = new Uint8Array(N);
    const bl = (x, y) => x < 0 || y < 0 || x >= W || y >= g.H || !walk[y * W + x];
    for (let c = 0; c < N; c++) { if (!walk[c]) continue; const x = c % W, y = (c / W) | 0; wide[c] = isDoor(g, c) || !((bl(x - 1, y) && bl(x + 1, y)) || (bl(x, y - 1) && bl(x, y + 1))) ? 1 : 0; }
    const Wd = { level, g, W, H: g.H, N, walk, wide, tall, own, lampAt, P, fields: new Map() };
    // light: a spotlight within two cells; a dark room sees little without one
    P.forEach(o => {
      let lit = 0; for (let c = 0; c < N; c++) if (lampAt[c]) { const dx = c % W + 0.5 - o.cx, dy = ((c / W) | 0) + 0.5 - o.cy; if (dx * dx + dy * dy <= 6.3) lit = 1; }
      const rc = o.cells.length ? o.cells.map(c => { if (g.room[c] >= 0) return g.room[c]; const f = o.fx == null ? null : c + o.fy * W + o.fx; return f != null && g.room[f] >= 0 ? g.room[f] : -1; }).find(v => v >= 0) : -1;
      o.room = rc == null ? -1 : rc; o.lit = lit; o.dark = o.room >= 0 && g.rooms[o.room].dark;
      o.range = (o.cat === 'land' ? 14 : 10) * (o.dark && !lit ? 0.26 : 1) * (lit ? 1.15 : 1);
      o.pull = o.sal * (lit ? 1.7 : 1) * (o.dark && !lit ? 0.6 : 1);
      o.spots = spotsOf(Wd, o);
    });
    Wd.ex = P.filter(o => o.seenCat);
    Wd.benches = P.filter(o => o.k === 'bench');
    Wd.signs = P.filter(o => o.k === 'sign' || o.k === 'exitsign');
    Wd.guards = P.filter(o => o.k === 'guard');
    // what an arrow sign points at: pieces in front of it, up to ten cells
    Wd.signs.forEach(s => { if (s.k !== 'sign') return; const f = DIRS[s.r]; s.points = Wd.ex.filter(o => { const dx = o.cx - s.cx, dy = o.cy - s.cy, dd = Math.sqrt(dx * dx + dy * dy); return dd <= 10 && dd > 0.5 && dx * f[0] + dy * f[1] >= 0.72 * dd; }).map(o => o.i); });
    // what the guards see (walls only), where a guard asks for quiet
    Wd.guardSee = new Uint8Array(N);
    Wd.guards.forEach(o => { for (let c = 0; c < N; c++) if (walk[c]) { const x = c % W + 0.5, y = ((c / W) | 0) + 0.5, dx = x - o.cx, dy = y - o.cy; if (dx * dx + dy * dy <= 30.25 && clear(Wd, o.cx, o.cy, x, y, o.i)) Wd.guardSee[c] = 1; } });
    Wd.cafe = g.cafe.length;
    return Wd;
  }
  // where one stands to look at a piece
  function spotsOf(Wd, o) {
    const { W, H, walk } = Wd, out = [];
    const add = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const c = y * W + x; if (walk[c] && !out.includes(c) && Wd.g.t[c] === 1) out.push(c); };
    if (o.d.on === 'wall') {
      o.cells.forEach(c => { const x = c % W, y = (c / W) | 0, f = [o.fx, o.fy], s = [-o.fy, o.fx]; add(x + f[0], y + f[1]); add(x + 2 * f[0], y + 2 * f[1]); add(x + f[0] + s[0], y + f[1] + s[1]); add(x + f[0] - s[0], y + f[1] - s[1]); });
    } else if (o.d.on === 'floor' && o.seenCat) {
      const [w, h] = dims(o.k, o.r), far = o.cat === 'land' ? 2 : 1;
      for (let y = o.y - far; y < o.y + h + far; y++) for (let x = o.x - far; x < o.x + w + far; x++) if (x < o.x || y < o.y || x >= o.x + w || y >= o.y + h) add(x, y);
    } else if (o.k === 'bench') {
      const [w, h] = dims(o.k, o.r);
      for (let y = o.y - 1; y <= o.y + h; y++) for (let x = o.x - 1; x <= o.x + w; x++) if ((x >= o.x && x < o.x + w) !== (y >= o.y && y < o.y + h)) add(x, y);
    }
    return out;
  }
  // Is the line free of walls and tall pieces? (DDA over the cells; the piece `skip` itself does not count)
  function clear(Wd, ax, ay, bx, by, skip) { return ray(Wd, ax, ay, bx, by, skip, null, 0) > 0; }
  // → 0 … 1: how well b is seen from a; people (occ) in the way take some of it
  function ray(Wd, ax, ay, bx, by, skip, occ, soft) {
    const W = Wd.W, dx = bx - ax, dy = by - ay;
    let x = Math.floor(ax), y = Math.floor(ay);
    const ex = Math.floor(bx), ey = Math.floor(by), sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : 1e9, tdy = dy !== 0 ? Math.abs(1 / dy) : 1e9;
    let tx = dx !== 0 ? (dx > 0 ? x + 1 - ax : ax - x) * tdx : 1e9, ty = dy !== 0 ? (dy > 0 ? y + 1 - ay : ay - y) * tdy : 1e9;
    let v = 1, n = 0;
    while ((x !== ex || y !== ey) && n++ < 40) {
      if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; }
      if (x < 0 || y < 0 || x >= W || y >= Wd.H) return 0;
      const c = y * W + x;
      if (skip != null && Wd.own[c] === skip) continue;
      if (Wd.tall[c]) return 0;
      if (occ && (x !== ex || y !== ey) && occ[c] > 0) v *= 1 / (1 + soft * occ[c]);
    }
    return v;
  }

  // The way to a set of cells: Dijkstra, 8 ways, no cutting corners → { d: distance, nx: the next cell }
  function field(Wd, key, sources, wide) {
    const k = key + (wide ? ':w' : '');
    if (Wd.fields.has(k)) return Wd.fields.get(k);
    const { W, H, N } = Wd, d = new Float64Array(N).fill(1e9), nx = new Int32Array(N).fill(-1);
    const heap = [];
    const push = (c, v) => { heap.push([v, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    sources.forEach(c => { if (Wd.walk[c] && d[c] > 0) { d[c] = 0; nx[c] = c; push(c, 0); } });
    while (heap.length) {
      const [v, c] = pop();
      if (v > d[c]) continue;
      const x = c % W, y = (c / W) | 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const X = x + ox, Y = y + oy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const n = Y * W + X;
        if (!Wd.walk[n]) continue;
        if (ox && oy && (!Wd.walk[y * W + X] || !Wd.walk[Y * W + x])) continue;
        const nv = v + (ox && oy ? SQ2 : 1) + (wide && !Wd.wide[n] ? 1000 : 0);     // a wheelchair does not squeeze through
        if (nv < d[n]) { d[n] = nv; nx[n] = c; push(n, nv); }
      }
    }
    const f = { d, nx };
    Wd.fields.set(k, f);
    return f;
  }

  // =========================================================================
  // The day
  // =========================================================================
  // Who comes when: level.visitors = { n, mix: { walker: 3, … }, groups: [[at, 'guide', size], …], tuesday, thief }
  function arrivals(level, diff) {
    const v = level.visitors || {}, r = K.rng('mt:' + level.id + ':arrive'), out = [];
    const mix = v.mix || { walker: 1 }, names = Object.keys(mix), sum = names.reduce((s, n) => s + mix[n], 0);
    const n = Math.round((v.n || 20) * (diff === 'hard' ? 1.12 : 1));
    for (let i = 0; i < n; i++) {
      let pick = r() * sum, type = names[0];
      for (const nm of names) { pick -= mix[nm]; if (pick <= 0) { type = nm; break; } }
      const at = Math.floor((v.from || 0) * 10 + r() * ((v.until || ARRIVE) - (v.from || 0)) * 10) / 10;
      if (type === 'date') { out.push({ at, type: 'date', g: out.length }); out.push({ at: at + 0.3, type: 'partner', lead: out.length - 1 }); }
      else out.push({ at, type });
    }
    (v.groups || []).forEach(gp => { const lead = { at: gp[0], type: gp[1] }; out.push(lead); const li = out.length - 1; for (let i = 0; i < gp[2]; i++) out.push({ at: gp[0] + 0.4 + i * 0.5, type: gp[1] === 'teacher' ? 'pupil' : 'member', lead: li }); });
    if (v.tuesday) out.push({ at: v.tuesday, type: 'tuesday' });
    if (v.thief) out.push({ at: v.thief, type: 'thief' });
    // in order of arrival; followers keep pointing at their leaders
    const order = out.map((a, i) => i).sort((a, b) => out[a].at - out[b].at || a - b), where = new Array(out.length);
    order.forEach((o, i) => { where[o] = i; });
    return order.map(o => { const a = Object.assign({}, out[o]); if (a.lead != null) a.lead = where[a.lead]; return a; });
  }

  const THOUGHTS = {
    land: ['There it is!', 'So that’s the famous one.', 'Bigger than I thought.', 'Finally.'],
    art: ['Nice.', 'Hm.', 'I like the colors.', 'Look at that.'],
    quiet: ['What’s that?', 'Oh, a small one.', 'Easy to miss.', 'Lovely.'],
    donor: ['Who is this?', 'Stern fellow.', 'Must be important.'],
    frame: ['It’s empty?', 'Read the label…', 'Oh.'],
    crowd: ['Too crowded.', 'Can’t see a thing.', 'Later, maybe.'],
    tired: ['My feet.', 'Need to sit.', 'A bench!'],
    lost: ['Where’s the exit?', 'Been here already.', 'Which way?'],
    leave: ['Time to go.', 'Seen enough.', 'Lunch.'],
    explore: ['What’s in there?', 'Let’s look around.'],
    noon: ['Noon!', 'Listen!'],
    cafe: ['Coffee.', 'Something smells good.'],
    glance: ['Oh?', 'Wait…']
  };

  function startDay(level, arr, o) {
    o = o || {};
    const Wd = world(level, arr), g = Wd.g, NP = Wd.P.length;
    const S = {
      level, Wd, t: 0, tick: 0, ag: [], queue: arrivals(level, o.diff), next: 0, done: false,
      occ: new Float32Array(Wd.N), cnt: new Uint16Array(Wd.N), heat: new Float32Array(Wd.N), ema: new Float32Array(Wd.N),
      head: new Int32Array(Wd.N), link: [],
      want: new Uint16Array(NP),                                   // visitors on their way to a piece or looking at it
      noise: new Float32Array(g.rooms.length), noisePeak: new Float32Array(g.rooms.length),
      m: { crowd: 0, crowdAt: -1, crowdT: 0, lost: 0, turned: 0, inside: 0, out: 0, came: 0, cafe: 0, stolen: 0, caught: 0, tuesday: 0, visit: 0, look: 0 },
      noonT: level.noon ? NOON : -1, struck: false, rng: K.rng('mt:' + level.id + ':day:' + (o.seed || ''))
    };
    return S;
  }

  function spawn(S, a, idx) {
    const Wd = S.Wd, g = Wd.g, T = TYPES[a.type], r = K.rng('mt:' + S.level.id + ':v' + idx);
    const door = g.ins[r.int(g.ins.length)], dx = door % Wd.W, dy = (door / Wd.W) | 0;
    const inn = nb4(Wd.W, Wd.H, door).find(c => Wd.walk[c]);
    const hx = inn == null ? 0 : inn % Wd.W - dx, hy = inn == null ? 1 : ((inn / Wd.W) | 0) - dy;
    const v = {
      id: idx, type: a.type, T, x: dx + 0.5 + (r() - 0.5) * 0.3, y: dy + 0.5 + (r() - 0.5) * 0.3, px: 0, py: 0, vx: 0, vy: 0, hx, hy,
      r: T.r, speed: T.speed * (0.88 + r() * 0.24), energy: 1, born: S.t, stay: T.stay * (0.8 + r() * 0.4), rng: r,
      state: 'walk', tgt: null, look: new Float32Array(Wd.P.length), known: new Float32Array(Wd.P.length), sides: new Uint8Array(Wd.P.length),
      done: new Uint8Array(Wd.P.length), rooms: new Uint8Array(g.rooms.length), knowsExit: g.ins.some(c => g.outs.includes(c)) || !!S.level.knowExit,
      lostT: 0, lost: false, still: 0, best: 1e9, ghost: 0, dwellLeft: 0, thought: '', thoughtT: -9, lead: a.lead == null ? -1 : a.lead, leave: false, gone: false,
      hungry: Wd.cafe && r() < 0.45 ? 0.35 + r() * 0.3 : 9, ate: false, sat: 0, wide: !!T.wide, wander: 0, think: 0.4
    };
    v.px = v.x; v.py = v.y;
    if (a.type === 'tuesday') { const p = Wd.P.find(o => o.id === S.level.tuesdayPiece); if (p) { v.known[p.i] = 1; v.fav = p.i; } }
    if (a.type === 'thief') { const p = Wd.P.find(o => o.id === S.level.prize); v.prize = p ? p.i : -1; v.watch = 0; }
    S.ag.push(v); S.m.came++;
    return v;
  }
  function say(S, v, kind) { const l = THOUGHTS[kind]; if (!l) return; v.thought = l[v.rng.int(l.length)]; v.thoughtT = S.t; }

  const cellOf = (Wd, x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= Wd.W || cy >= Wd.H ? -1 : cy * Wd.W + cx; };

  // How well v sees piece o from where it stands → 0 … 1
  function sees(S, v, o) {
    const dx = o.cx - v.x, dy = o.cy - v.y, dd = dx * dx + dy * dy;
    if (dd > o.range * o.range) return 0;
    const d = Math.sqrt(dd) || 0.01;
    let f = 1;
    if (o.fx != null) { const dot = -(dx * o.fx + dy * o.fy) / d; if (dot < 0.15) return 0; f = 0.4 + 0.6 * dot; }
    const far = d > o.range * 0.6 ? 1 - (d - o.range * 0.6) / (o.range * 0.4) * 0.6 : 1;
    const v0 = ray(S.Wd, v.x, v.y, o.cx, o.cy, o.i, S.occ, o.cat === 'land' ? 0.12 : v.T.h < 0.6 ? 0.9 : 0.5);
    return v0 * f * far;
  }

  function goTo(S, v, kind, i, sub) { if (v.tgt && v.tgt.kind === 'piece') S.want[v.tgt.i]--; v.tgt = { kind, i, sub: sub || 0 }; if (kind === 'piece') S.want[i]++; v.best = 1e9; v.still = 0; v.state = 'walk'; }
  function fieldFor(S, v) {
    const Wd = S.Wd, t = v.tgt; if (!t) return null;
    if (t.kind === 'piece') { const o = Wd.P[t.i]; if (t.sub) { const q = o.spots.filter(c => quadOf(Wd, c, o) === t.sub - 1); return field(Wd, 'q' + t.i + ':' + t.sub, q.length ? q : o.spots, v.wide); } return field(Wd, 'p' + t.i, o.spots, v.wide); }
    if (t.kind === 'bench') return field(Wd, 'p' + t.i, Wd.P[t.i].spots, v.wide);
    if (t.kind === 'exit') return field(Wd, 'exit', Wd.g.outs, v.wide);
    if (t.kind === 'back') return field(Wd, 'in', Wd.g.ins, false);
    if (t.kind === 'room') return field(Wd, 'r' + t.i, [Wd.g.rooms[t.i].anchor], v.wide);
    if (t.kind === 'cafe') return field(Wd, 'cafe', Wd.g.cafe, v.wide);
    if (t.kind === 'cell') return field(Wd, 'c' + t.i, [t.i], v.wide);
    return null;
  }
  const quadOf = (Wd, c, o) => { const x = c % Wd.W + 0.5 - o.cx, y = ((c / Wd.W) | 0) + 0.5 - o.cy; return (x >= 0 ? 1 : 0) + (y >= 0 ? 2 : 0); };

  // A decision: what next?
  function decide(S, v) {
    const Wd = S.Wd, T = v.T, here = cellOf(Wd, v.x, v.y);
    if (here >= 0 && Wd.g.room[here] >= 0) v.rooms[Wd.g.room[here]] = 1;
    // what is seen now
    let bestP = -1, bestV = 0, hx = v.hx, hy = v.hy;
    const crowdT = 1 + T.avoid;
    for (const o of Wd.ex) {
      if (v.done[o.i] && !(o.d.round && v.sides[o.i] < 3 && T.curious > 0.3)) { v.known[o.i] = 0; continue; }
      const s = sees(S, v, o);
      v.known[o.i] = Math.max(v.known[o.i] * 0.92, s);
      let k = Math.max(s, v.known[o.i] * 0.7);
      if (o.clockOn) k = Math.max(k, 0.9);
      if (k < 0.05) continue;
      const pref = T[o.cat] || 1;
      const fd = field(Wd, 'p' + o.i, o.spots, v.wide).d[here];
      if (fd >= (v.wide ? 1000 : 1e8)) continue;
      const dist = 1 / (1 + fd / 5);
      const crowd = 1 / (1 + crowdT * S.want[o.i] / 4);
      const dx = o.cx - v.x, dy = o.cy - v.y, right = (hx * dy - hy * dx) > 0 ? 1 + T.right : 1;   // y grows downward: this is to the right of the heading
      const half = s > 0.12 && s < 0.55 ? 1 + T.curious : 1;
      const kid = o.d.kid && T.kid ? 1.8 : 1;
      const novel = v.done[o.i] ? 0.35 : 1 - Math.min(0.9, v.look[o.i] / (o.dwell * T.dwell + 0.5));
      const noon = o.clockOn ? 6 : 1;
      const p = o.pull * pref * kid * dist * crowd * right * half * novel * k * noon * (0.8 + v.rng() * 0.4);
      if (p > bestV) { bestV = p; bestP = o.i; }
      if (crowd < 0.5 && s > 0.3 && o.i === bestP && v.rng() < 0.2) say(S, v, 'crowd');
    }
    for (const s of Wd.signs) {
      if (s.k === 'exitsign') { if (!v.knowsExit && sees(S, v, Object.assign({}, s, { range: 7 })) > 0.2) { v.knowsExit = true; } continue; }
      if (sees(S, v, Object.assign({}, s, { range: 7 })) > 0.2) s.points.forEach(i => { if (!v.done[i]) v.known[i] = Math.max(v.known[i], 0.9); });
    }
    if (!v.knowsExit) for (const c of Wd.g.outs) { const n = nb4(Wd.W, Wd.H, c).find(q => Wd.walk[q]), x = c % Wd.W + 0.5 + (n == null ? 0 : (n % Wd.W - c % Wd.W) * 0.45), y = ((c / Wd.W) | 0) + 0.5 + (n == null ? 0 : (((n / Wd.W) | 0) - ((c / Wd.W) | 0)) * 0.45), dx = x - v.x, dy = y - v.y; if (dx * dx + dy * dy < 144 && clear(Wd, v.x, v.y, x, y)) v.knowsExit = true; }
    if (!v.knowsExit && here >= 0 && Wd.guardSee[here] && v.leave) v.knowsExit = true;
    // leaving?
    const age = S.t - v.born;
    if (!v.leave && (S.t >= CLOSE || v.energy <= 0 || age > v.stay)) { v.leave = true; say(S, v, v.energy <= 0 ? 'tired' : 'leave'); }
    if (v.leave) return leaveFor(S, v);
    // a rest
    if (v.energy < (T.bench ? 0.5 : 0.3) && v.sat < 2) {
      let bb = -1, bd = 1e9;
      for (const b of Wd.benches) { const s = sees(S, v, Object.assign({}, b, { range: 9 })); if (s < 0.15) continue; const fd = field(Wd, 'p' + b.i, b.spots, v.wide).d[here]; if (fd < bd && fd < 1000) { bd = fd; bb = b.i; } }
      if (bb >= 0) { goTo(S, v, 'bench', bb); say(S, v, 'tired'); return; }
    }
    // the café
    if (!v.ate && age > v.stay * v.hungry) { v.ate = true; goTo(S, v, 'cafe', 0); say(S, v, 'cafe'); return; }
    if (bestP >= 0 && bestV > 0.1) {
      const o = Wd.P[bestP];
      if (!v.tgt || v.tgt.kind !== 'piece' || v.tgt.i !== bestP) { goTo(S, v, 'piece', bestP); say(S, v, o.clockOn ? 'noon' : o.cat); }
      return;
    }
    // nothing in view: another room
    let br = -1, bd = 1e9;
    Wd.g.rooms.forEach((rm, i) => { if (v.rooms[i] || !Wd.walk[rm.anchor]) return; const fd = field(Wd, 'r' + i, [rm.anchor], v.wide).d[here]; if (fd < bd && fd < (v.wide ? 1000 : 1e8)) { bd = fd; br = i; } });
    if (br >= 0) { if (!v.tgt || v.tgt.kind !== 'room' || v.tgt.i !== br) { goTo(S, v, 'room', br); say(S, v, 'explore'); } return; }
    // a look around before giving up
    if (v.wander < 3 && age < v.stay * 0.6) {
      if (v.tgt && v.tgt.kind === 'cell') return;
      for (let k = 0; k < 16; k++) { const c = v.rng.int(Wd.N); if (Wd.walk[c] && Wd.g.t[c] === 1 && field(Wd, 'c' + c, [c], v.wide).d[here] < (v.wide ? 1000 : 1e8)) { const dx = c % Wd.W - v.x, dy = ((c / Wd.W) | 0) - v.y; if (dx * dx + dy * dy >= 9) { v.wander++; goTo(S, v, 'cell', c); say(S, v, 'explore'); return; } } }
    }
    v.leave = true; say(S, v, 'leave'); leaveFor(S, v);
  }
  function leaveFor(S, v) {
    const Wd = S.Wd, here = cellOf(Wd, v.x, v.y);
    if (v.knowsExit || S.t >= CLOSE) {
      if (v.wide && field(Wd, 'exit', Wd.g.outs, true).d[here] >= 1000) { if (!v.turned) { v.turned = true; S.m.turned++; } if (!v.tgt || v.tgt.kind !== 'back') goTo(S, v, 'back', 0); return; }
      if (!v.tgt || v.tgt.kind !== 'exit') goTo(S, v, 'exit', 0);
      return;
    }
    // where is the way out? a room not seen yet, or somewhere a little further off
    if (v.tgt && (v.tgt.kind === 'room' || v.tgt.kind === 'cell')) return;
    say(S, v, 'lost');
    const pick = Wd.g.rooms.map((rm, i) => i).filter(i => !v.rooms[i] && Wd.walk[Wd.g.rooms[i].anchor] && field(Wd, 'r' + i, [Wd.g.rooms[i].anchor], v.wide).d[here] < 1000);
    if (pick.length) { goTo(S, v, 'room', pick[v.rng.int(pick.length)]); return; }
    for (let k = 0; k < 12; k++) { const c = v.rng.int(Wd.N); if (Wd.walk[c] && Wd.g.t[c] === 1) { const dx = c % Wd.W - v.x, dy = ((c / Wd.W) | 0) - v.y; if (dx * dx + dy * dy >= 16) { goTo(S, v, 'cell', c); return; } } }
  }

  function step(S) {
    const Wd = S.Wd, W = Wd.W, ag = S.ag, m = S.m;
    // arrivals
    while (S.next < S.queue.length && S.queue[S.next].at <= S.t) {
      const a = S.queue[S.next], door = Wd.g.ins[0];
      if (S.cnt[door] >= 3) { a.at += 0.5; break; }                 // a queue outside
      spawn(S, a, S.next); S.next++;
    }
    // the clocks strike
    if (S.noonT >= 0 && !S.struck && S.t >= S.noonT) { S.struck = true; Wd.P.forEach(o => { if (o.d.clock) o.clockOn = 1; }); ag.forEach(v => { if (!v.gone && !v.leave) v.think = 0; }); }
    if (S.struck && S.t >= S.noonT + 7 && Wd.P.some(o => o.clockOn)) Wd.P.forEach(o => { o.clockOn = 0; });
    // who stands where
    S.occ.fill(0); S.cnt.fill(0); S.head.fill(-1);
    for (let i = 0; i < ag.length; i++) { const v = ag[i]; if (v.gone) continue; const c = cellOf(Wd, v.x, v.y); if (c < 0) continue; v.c = c; S.occ[c] += v.T.h; S.cnt[c]++; S.link[i] = S.head[c]; S.head[c] = i; }
    // each visitor
    for (let i = 0; i < ag.length; i++) {
      const v = ag[i]; if (v.gone) continue;
      v.px = v.x; v.py = v.y;
      act(S, v, i);
    }
    // pushing apart
    for (let i = 0; i < ag.length; i++) {
      const v = ag[i]; if (v.gone || v.ghost > 0) continue;
      const cx = Math.floor(v.x), cy = Math.floor(v.y);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const X = cx + ox, Y = cy + oy; if (X < 0 || Y < 0 || X >= W || Y >= Wd.H) continue;
        for (let j = S.head[Y * W + X]; j >= 0; j = S.link[j]) {
          if (j <= i) continue;
          const u = ag[j]; if (u.gone || u.ghost > 0) continue;
          const dx = u.x - v.x, dy = u.y - v.y, rr = v.r + u.r, dd = dx * dx + dy * dy;
          if (dd >= rr * rr || dd < 1e-9) continue;
          const d = Math.sqrt(dd), push = (rr - d) * 0.5, nx = dx / d, ny = dy / d;
          const wv = v.state === 'look' || v.state === 'rest' ? 0.25 : 0.75, wu = u.state === 'look' || u.state === 'rest' ? 0.25 : 0.75, s = wv + wu;
          v.x -= nx * push * wv / s * 1.2; v.y -= ny * push * wv / s * 1.2; u.x += nx * push * wu / s * 1.2; u.y += ny * push * wu / s * 1.2;
        }
      }
    }
    for (let i = 0; i < ag.length; i++) { const v = ag[i]; if (!v.gone) walls(Wd, v); }
    // crowding: people in each 2×2 square, smoothed over about two seconds
    let peak = 0, at = -1;
    for (let y = 0; y < Wd.H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const c = y * W + x, n = S.cnt[c] + S.cnt[c + 1] + S.cnt[c + W] + S.cnt[c + W + 1];
      const e = S.ema[c] = S.ema[c] * 0.95 + n * 0.05;
      if (e > peak) { peak = e; at = c; }
    }
    for (let c = 0; c < Wd.N; c++) if (S.cnt[c]) S.heat[c] += S.cnt[c] * DT;
    if (peak > m.crowd) { m.crowd = peak; m.crowdAt = at; m.crowdT = S.t; }
    // noise in each room
    const loud = new Float32Array(S.noise.length), hush = new Uint8Array(S.noise.length);
    Wd.guards.forEach(o => { const rm = Wd.g.room[o.cells[0]]; if (rm >= 0) hush[rm] = 1; });
    for (const v of ag) { if (v.gone) continue; const rm = Wd.g.room[v.c]; if (rm >= 0) loud[rm] += v.T.noise; }
    for (let r = 0; r < loud.length; r++) { S.noise[r] = S.noise[r] * 0.9 + loud[r] * (hush[r] ? 0.5 : 1) * 0.1; if (S.noise[r] > S.noisePeak[r]) S.noisePeak[r] = S.noise[r]; }
    S.t = Math.round((S.t + DT) * 10) / 10; S.tick++;
    m.inside = ag.reduce((n, v) => n + (v.gone ? 0 : 1), 0);
    if (S.t >= DAY || (S.t > CLOSE && S.next >= S.queue.length && !m.inside)) S.done = true;
    return S;
  }

  // one visitor, one step
  function act(S, v, i) {
    const Wd = S.Wd, T = v.T, here = v.c, m = S.m;
    v.energy -= T.drain * DT * (v.state === 'rest' ? -6 : 1);
    if (v.energy > 1) v.energy = 1;
    if (v.ghost > 0) v.ghost -= DT;
    // the leader decides for those who follow
    const L = v.lead >= 0 ? S.ag[v.lead] : null;
    if (L) {
      if (L.gone || L.leave) { if (!v.leave) { v.leave = true; v.knowsExit = v.knowsExit || L.knowsExit; } }
      else if (L.tgt && (!v.tgt || v.tgt.kind !== L.tgt.kind || v.tgt.i !== L.tgt.i) && v.state !== 'look') goTo(S, v, L.tgt.kind, L.tgt.i);
    }
    if (v.leave && (!v.tgt || (v.tgt.kind !== 'exit' && v.tgt.kind !== 'back' && v.tgt.kind !== 'room' && v.tgt.kind !== 'cell'))) { v.state = 'walk'; leaveFor(S, v); }
    if (v.leave && !v.knowsExit && S.t < CLOSE) { v.lostT += DT; if (v.lostT > LOST_T && !v.lost) { v.lost = true; m.lost++; } if (v.lostT > LOST_T + 8) v.knowsExit = true; }
    // the thief
    if (v.type === 'thief' && v.prize >= 0 && !v.leave && S.t > 18) thief(S, v);
    if (v.gone) return;
    if (here >= 0 && Wd.guardSee[here] && v.type === 'thief' && v.sneak) { v.gone = true; m.caught++; v.caught = true; return; }

    if (v.state === 'look' || v.state === 'rest') return dwell(S, v, L);
    // thinking
    v.think -= DT;
    if (v.think <= 0 && !(L && !v.leave)) { v.think = 0.8 + v.rng() * 0.5; decide(S, v); }
    else if (L && !v.leave && !v.tgt && L.tgt) goTo(S, v, L.tgt.kind, L.tgt.i);
    if (!v.tgt) { if (L) follow(S, v, L); return; }
    // glancing while walking: a near piece seen well counts a little, and may stop them
    if (S.tick % 3 === i % 3) for (const o of Wd.ex) {
      if (v.done[o.i]) continue;
      const dx = o.cx - v.x, dy = o.cy - v.y; if (dx * dx + dy * dy > 6.25) continue;
      const s = sees(S, v, o); if (s < 0.45) continue;
      v.look[o.i] += 0.3 * DT * 3 * s; m.look += 0.3 * DT * 3 * s * (o.cat === 'quiet' ? 1 : 0);
      if (o.d.round) v.sides[o.i] |= 1 << quadOf(Wd, here, o);
      if (!L && v.tgt.kind !== 'exit' && (!v.tgt || v.tgt.i !== o.i) && v.rng() < (T[o.cat] || 1) * 0.08 * (o.lit ? 1.6 : 1)) { goTo(S, v, 'piece', o.i); say(S, v, 'glance'); }
      break;
    }
    // arrived?
    const f = fieldFor(S, v);
    if (!f || here < 0) return;
    const d = f.d[here];
    if (d >= 1e8) { v.think = 0; if (v.tgt.kind === 'exit' || v.tgt.kind === 'back') { v.knowsExit = false; } v.tgt = null; return; }
    const t = v.tgt;
    if (t.kind === 'exit' || t.kind === 'back') { if (d === 0) { gone(S, v); return; } }
    else if (t.kind === 'room') { if (d <= 1.5 || Wd.g.room[here] === t.i) { v.rooms[t.i] = 1; v.tgt = null; v.think = 0; return; } }
    else if (t.kind === 'cell') { if (d <= 1) { v.tgt = null; v.think = 0; return; } }
    else if (t.kind === 'cafe') { if (d === 0) { v.state = 'rest'; v.dwellLeft = 5 + v.rng() * 3; m.cafe++; v.seat = -1; return; } }
    else if (t.kind === 'bench') { if (d === 0) { v.state = 'rest'; v.dwellLeft = 5 + v.rng() * 2; v.sat++; v.seat = t.i; return; } }
    else if (t.kind === 'piece') {
      const o = Wd.P[t.i], s = d <= 2.5 ? sees(S, v, o) : 0;
      if ((d === 0 && s > 0.05) || (d <= 1.5 && s > 0.35 && S.cnt[f.nx[here]] >= 2) || (d <= 2.5 && s > 0.5 && S.want[t.i] > 5)) {
        v.state = 'look'; v.dwellLeft = o.dwell * T.dwell * (0.75 + v.rng() * 0.5) * (o.clockOn ? 0.6 : 1); v.vx = v.vy = 0; v.blind = 0;
        if (L && L.state === 'look') v.dwellLeft = 99;
        return;
      }
    }
    move(S, v, f, d);
  }
  function follow(S, v, L) { const dx = L.x - v.x, dy = L.y - v.y, d = Math.sqrt(dx * dx + dy * dy); if (d > 1.2) { v.vx = dx / d * v.speed; v.vy = dy / d * v.speed; v.x += v.vx * DT; v.y += v.vy * DT; } }
  function dwell(S, v, L) {
    const Wd = S.Wd, m = S.m;
    v.dwellLeft -= DT; v.vx *= 0.5; v.vy *= 0.5;
    if (v.state === 'rest') {
      // a bench in front of something: one looks while sitting
      for (const o of Wd.ex) { if (v.done[o.i]) continue; const dx = o.cx - v.x, dy = o.cy - v.y; if (dx * dx + dy * dy > 25) continue; const s = sees(S, v, o); if (s > 0.3) { v.look[o.i] += DT * 0.6 * s; if (o.cat === 'quiet') m.look += DT * 0.6 * s; if (v.look[o.i] >= o.dwell) { v.done[o.i] = 1; } break; } }
      if (v.dwellLeft <= 0) { v.state = 'walk'; v.tgt = null; v.think = 0; }
      return;
    }
    const o = Wd.P[v.tgt.i], s = sees(S, v, o);
    const dx = o.cx - v.x, dy = o.cy - v.y, d = Math.sqrt(dx * dx + dy * dy) || 1; v.hx = dx / d; v.hy = dy / d;
    const gain = DT * Math.max(0.15, s);
    v.look[o.i] += gain; m.look += o.cat === 'quiet' ? gain : 0;
    if (o.d.round) v.sides[o.i] |= 1 << quadOf(Wd, v.c, o);
    if (v.type === 'tuesday' && o.i === v.fav) m.tuesday += gain;
    if (s < 0.15) { v.blind += DT; if (v.blind > 2) { say(S, v, 'crowd'); v.dwellLeft = 0; } } else v.blind = 0;
    const lead = L && !L.gone && !L.leave;
    if (lead && L.state === 'look' && L.tgt && L.tgt.i === v.tgt.i) return;     // the tour stays together
    if (v.dwellLeft <= 0 || (lead && (L.state !== 'look' || !L.tgt || L.tgt.i !== v.tgt.i))) {
      if (v.look[o.i] >= o.dwell * 0.5 || v.blind > 2) v.done[o.i] = 1;
      if (v.type === 'tuesday' && o.i === v.fav) { v.leave = true; v.knowsExit = true; }
      // walking around a sculpture: another side
      const sides = popc(v.sides[o.i]);
      if (o.d.round && sides < 3 && v.T.curious >= 0.3 && !lead && v.rng() < 0.85) {
        const miss = [0, 1, 2, 3].filter(q => !(v.sides[o.i] & (1 << q)) && o.spots.some(c => quadOf(Wd, c, o) === q));
        if (miss.length) { v.state = 'walk'; goTo(S, v, 'piece', o.i, miss[v.rng.int(miss.length)] + 1); v.done[o.i] = 0; return; }
      }
      v.state = 'walk'; if (v.tgt && v.tgt.kind === 'piece') S.want[v.tgt.i]--; v.tgt = null; v.think = 0;
    }
  }
  const popc = b => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1) + ((b >> 3) & 1);
  function thief(S, v) {
    const Wd = S.Wd, o = Wd.P[v.prize];
    if (!o || v.stole) return;
    const watched = o.spots.some(c => Wd.guardSee[c]);
    if (watched) { v.sneak = false; v.watch += DT; if (v.watch > 20) { v.leave = true; } return; }
    v.sneak = true;
    if (!v.tgt || v.tgt.kind !== 'piece' || v.tgt.i !== v.prize) goTo(S, v, 'piece', v.prize);
    const here = v.c, f = field(Wd, 'p' + o.i, o.spots, false);
    if (here >= 0 && f.d[here] === 0) { v.at = (v.at || 0) + DT; if (v.at > 2.5) { v.stole = true; S.m.stolen++; o.gone = 1; v.leave = true; v.knowsExit = true; v.sneak = false; } }
  }
  function gone(S, v) {
    v.gone = true; S.m.out++; S.m.visit += S.t - v.born;
    if (v.tgt && v.tgt.kind === 'piece') S.want[v.tgt.i]--;
  }
  // walking along the way, slower in a crowd, stuck ones squeeze past
  function move(S, v, f, d) {
    const Wd = S.Wd, W = Wd.W, here = v.c;
    let n = f.nx[here], aim = n;
    if (n >= 0 && n !== here) { const n2 = f.nx[n]; if (n2 >= 0 && n2 !== n && clearWalk(Wd, v.x, v.y, n2 % W + 0.5, ((n2 / W) | 0) + 0.5)) aim = n2; }
    let tx, ty;
    if (aim < 0 || aim === here) { tx = here % W + 0.5; ty = ((here / W) | 0) + 0.5; } else { tx = aim % W + 0.5; ty = ((aim / W) | 0) + 0.5; }
    let dx = tx - v.x, dy = ty - v.y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd < 0.05) { dx = 0; dy = 0; dd = 1; }
    const crowd = S.cnt[here] > 1 ? 1 / (1 + 0.32 * (S.cnt[here] - 1) * (v.T.avoid > 1 ? 1.3 : 1)) : 1;
    const jitter = v.T.kid ? (v.rng() - 0.5) * 0.6 : 0;
    const sp = v.speed * Math.max(0.12, crowd);
    const wx = dx / dd * sp + jitter * dy / dd * sp, wy = dy / dd * sp - jitter * dx / dd * sp;
    v.vx += (wx - v.vx) * 0.45; v.vy += (wy - v.vy) * 0.45;
    v.x += v.vx * DT; v.y += v.vy * DT;
    const spd = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
    if (spd > 0.05) { v.hx = v.vx / spd; v.hy = v.vy / spd; }
    // stuck?
    if (d < v.best - 0.2) { v.best = d; v.still = 0; } else { v.still += DT; if (v.still > 3.5) { v.ghost = 1.6; v.still = 0; v.best = d; if (v.tgt && v.tgt.kind === 'piece' && v.rng() < 0.5) { S.want[v.tgt.i]--; v.tgt = null; v.think = 0; say(S, v, 'crowd'); } } }
  }
  function clearWalk(Wd, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, n = Math.ceil(Math.sqrt(dx * dx + dy * dy) * 3);
    for (let k = 1; k <= n; k++) { const x = ax + dx * k / n, y = ay + dy * k / n, c = cellOf(Wd, x, y); if (c < 0 || !Wd.walk[c]) return false; }
    return true;
  }
  // out of walls and pieces
  function walls(Wd, v) {
    const W = Wd.W, r = v.r * 0.9;
    let c = cellOf(Wd, v.x, v.y);
    if (c < 0 || !Wd.walk[c]) { v.x = v.px; v.y = v.py; c = cellOf(Wd, v.x, v.y); if (c < 0 || !Wd.walk[c]) return; }
    const cx = Math.floor(v.x), cy = Math.floor(v.y);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue;
      const X = cx + ox, Y = cy + oy;
      if (X >= 0 && Y >= 0 && X < W && Y < Wd.H && Wd.walk[Y * W + X]) continue;
      const nx = v.x < X ? X : v.x > X + 1 ? X + 1 : v.x, ny = v.y < Y ? Y : v.y > Y + 1 ? Y + 1 : v.y;
      const dx = v.x - nx, dy = v.y - ny, dd = dx * dx + dy * dy;
      if (dd < r * r && dd > 1e-12) { const d = Math.sqrt(dd), k = (r - d) / d; v.x += dx * k; v.y += dy * k; }
    }
  }

  // =========================================================================
  // How the day went → { values, goals: [{ t, label, ok, value }], medals, won }
  // =========================================================================
  function counts(S) {
    const P = S.Wd.P, seen = P.map(() => 0), around = P.map(() => 0), need = {};
    (S.level.goals || []).forEach(gl => { if (gl.t === 'see') need[gl.p] = gl.s || 2; });
    for (const v of S.ag) P.forEach((o, i) => { if (v.look[i] >= (need[o.id] || 2) && v.type !== 'thief') seen[i]++; if (popc(v.sides[i]) >= 3) around[i]++; });
    return { seen, around };
  }
  const DIFF = { relaxed: { n: 0.75, crowd: 2, lost: 1 }, normal: { n: 1, crowd: 0, lost: 0 }, hard: { n: 1.15, crowd: -1, lost: 0 } };
  function judge(S, arr, diff) {
    const lv = S.level, P = S.Wd.P, m = S.m, D = DIFF[diff] || DIFF.normal, { seen, around } = counts(S);
    const byId = id => P.find(o => o.id === id);
    const goals = (lv.goals || []).map(gl => {
      const o = gl.p ? byId(gl.p) : null, name = o ? pieceName(lv, o.id) : '';
      switch (gl.t) {
        case 'see': { const n = Math.ceil(gl.n * D.n), v = o ? seen[o.i] : 0; return { t: gl.t, p: gl.p, label: name + ' seen by ' + n, value: v + '/' + n, ok: v >= n, k: v / n }; }
        case 'round': { const n = Math.ceil(gl.n * D.n), v = o ? around[o.i] : 0; return { t: gl.t, p: gl.p, label: name + ': walked around by ' + n, value: v + '/' + n, ok: v >= n, k: v / n }; }
        case 'crowd': { const mx = gl.max + D.crowd, v = Math.round(m.crowd * 10) / 10; return { t: gl.t, label: 'Crowd at most ' + mx, value: v.toFixed(1), ok: v <= mx, k: mx / Math.max(0.1, v) }; }
        case 'lost': { const mx = (gl.max || 0) + D.lost; return { t: gl.t, label: mx ? 'At most ' + mx + ' lost' : 'Nobody lost', value: String(m.lost), ok: m.lost <= mx }; }
        case 'out': return { t: gl.t, label: 'Everybody out by five', value: String(S.ag.filter(v => !v.gone).length), ok: S.ag.every(v => v.gone) };
        case 'wheel': return { t: gl.t, label: 'No wheelchair turned back', value: String(m.turned), ok: m.turned === 0 };
        case 'quiet': { const rm = S.Wd.g.rooms.find(r => r.mat === gl.room), v = rm ? Math.round(S.noisePeak[rm.id] * 10) / 10 : 0, mx = gl.max * (diff === 'relaxed' ? 1.25 : diff === 'hard' ? 0.9 : 1); return { t: gl.t, label: (rm ? rm.name : 'Room') + ' quiet: noise at most ' + K.num(mx, 1), value: v.toFixed(1), ok: v <= mx, k: mx / Math.max(0.1, v) }; }
        case 'dark': { const v = o ? o.lit : 1; return { t: gl.t, p: gl.p, label: name + ' kept in the dark', value: v ? 'lit' : 'dark', ok: !v }; }
        case 'thief': return { t: gl.t, label: 'Nothing stolen', value: m.stolen ? 'stolen' : 'safe', ok: !m.stolen };
        case 'cafe': { const n = Math.ceil(gl.n * D.n); return { t: gl.t, label: 'Café visits ' + n, value: m.cafe + '/' + n, ok: m.cafe >= n, k: m.cafe / n }; }
        case 'tuesday': return { t: gl.t, label: 'Mrs. Szabo gets her quiet minute', value: Math.round(m.tuesday) + ' s', ok: m.tuesday >= (gl.s || 14) };
        default: return { t: gl.t, label: gl.t, value: '', ok: true };
      }
    });
    const won = goals.every(x => x.ok);
    const cg = (lv.goals || []).find(x => x.t === 'crowd'), calmMax = (cg ? cg.max : 8) - 2 + D.crowd;
    const ch = changes(lv, arr), par = lv.par || 3;
    const medals = { calm: m.crowd <= calmMax, attn: m.look >= (lv.att || 20) * (diff === 'hard' ? 1.15 : diff === 'relaxed' ? 0.8 : 1), few: ch <= par };
    const values = { crowd: m.crowd, lost: m.lost, look: m.look, out: m.out, came: m.came, changes: ch, par, calmMax, att: lv.att || 20, visit: m.out ? m.visit / m.out : 0 };
    return { goals, won, medals: won ? medals : { calm: false, attn: false, few: false }, values };
  }
  function pieceName(lv, id) { const p = lv.pieces.find(q => q.id === id); return p ? p.name || KINDS[p.k].name : id; }
  // A whole day at once (the test; "skip"): → { S, j }
  function runDay(level, arr, o) {
    const S = startDay(level, arr, o);
    while (!S.done) step(S);
    return { S, j: judge(S, arr, o && o.diff) };
  }

  // =========================================================================
  // Daily: a known plan, the day's crowd, the pieces shuffled; a score instead of goals
  // =========================================================================
  function dailyOf(levels, day) {
    const r = K.rng('mt-daily:' + day), pool = levels.filter(l => !l.noDaily && l.ch >= 1), base = pool[r.int(pool.length)];
    const lv = JSON.parse(JSON.stringify(base));
    lv.id = 'daily-' + day; lv.daily = true; lv.name = 'Daily: ' + base.name;
    const types = ['walker', 'walker', 'rusher', 'reader', 'tired', 'child', 'student', 'date'];
    const mix = {}; for (let i = 0; i < 5; i++) { const t = r.pick(types); mix[t] = (mix[t] || 0) + 1 + r.int(3); }
    lv.visitors = Object.assign({}, base.visitors, { mix, n: Math.round((base.visitors.n || 30) * (0.9 + r() * 0.3)) });
    // the movable pieces start somewhere else
    const arr = startArr(lv);
    lv.pieces.forEach((p, i) => {
      if (p.fixed || !p.at) return;
      for (let tries = 0; tries < 60; tries++) {
        const x = r.int(grid(lv).W), y = r.int(grid(lv).H), rr = faceFor(lv, p.k, x, y, r.int(KINDS[p.k].rot === 4 ? 4 : 2));
        if (!fits(lv, arr, i, x, y, rr)) { arr[i].x = x; arr[i].y = y; arr[i].r = rr; break; }
      }
      p.at = [arr[i].x, arr[i].y, arr[i].r];
    });
    return lv;
  }
  // points for a daily: attention, calm, nobody lost
  const score = (S) => Math.max(0, Math.round(S.m.look * 10 + counts(S).seen.reduce((a, b) => a + b, 0) * 5 - Math.max(0, S.m.crowd - 5) * 60 - S.m.lost * 80 - S.m.turned * 80 - S.m.stolen * 200));

  // =========================================================================
  // Share codes for the free design: plan number and pieces → letters and digits
  // =========================================================================
  const KLIST = Object.keys(KINDS), B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function encode(plan, arr) {
    const out = [plan];
    arr.forEach(q => { if (q.x >= 0) out.push(KLIST.indexOf(q.k), q.x, q.y, q.r); });
    return 'MT1.' + out.map(n => B64[n >> 6 & 63] + B64[n & 63]).join('');
  }
  function decode(code) {
    const s = String(code || '').trim().replace(/^MT1\./, '');
    if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length % 2) return null;
    const n = []; for (let i = 0; i < s.length; i += 2) n.push(B64.indexOf(s[i]) * 64 + B64.indexOf(s[i + 1]));
    if ((n.length - 1) % 4) return null;
    const arr = [];
    for (let i = 1; i < n.length; i += 4) { const k = KLIST[n[i]]; if (!k) return null; arr.push({ id: 'f' + arr.length, k, x: n[i + 1], y: n[i + 2], r: n[i + 3] & 3 }); }
    return { plan: n[0], arr };
  }

  // =========================================================================
  // What is kept. done: { level id: { m: medals (1 calm, 2 attention, 4 few changes), c: fewest changes } },
  // at: exhibitions open up to, read: story beats seen, daily: { day: points }, cat: pieces in the catalog
  // =========================================================================
  function clean(raw) {
    const o = { at: Math.max(1, Math.min(999, Math.floor(raw.at) || 1)), done: {}, read: {}, daily: {}, cat: {}, ends: {} };
    Object.keys(raw.done || {}).forEach(k => { const d = raw.done[k]; if (/^[a-z0-9-]{1,24}$/.test(k) && d && typeof d === 'object') o.done[k] = { m: (d.m | 0) & 7, c: Math.max(0, Math.min(99, d.c | 0)) }; });
    Object.keys(raw.read || {}).forEach(k => { if (/^[a-z0-9-]{1,32}$/.test(k) && raw.read[k]) o.read[k] = 1; });
    Object.keys(raw.daily || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && raw.daily[k] > 0) o.daily[k] = Math.min(1e7, raw.daily[k] | 0); });
    Object.keys(raw.cat || {}).forEach(k => { if (/^[a-z0-9-]{1,32}$/.test(k) && raw.cat[k]) o.cat[k] = 1; });
    Object.keys(raw.ends || {}).forEach(k => { if (/^[a-z]{1,12}$/.test(k) && raw.ends[k]) o.ends[k] = 1; });
    return o;
  }
  function merge(a, b) {
    const o = { at: Math.max(a.at, b.at), done: Object.assign({}, a.done), read: Object.assign({}, a.read, b.read), daily: Object.assign({}, a.daily), cat: Object.assign({}, a.cat, b.cat), ends: Object.assign({}, a.ends, b.ends) };
    Object.keys(b.done).forEach(k => { const x = o.done[k], y = b.done[k]; o.done[k] = x ? { m: x.m | y.m, c: Math.min(x.c, y.c) } : { m: y.m, c: y.c }; });
    Object.keys(b.daily).forEach(k => { o.daily[k] = Math.max(o.daily[k] || 0, b.daily[k]); });
    return o;
  }
  // an arrangement kept on this device, checked against the level
  function cleanArr(level, raw) {
    const a = startArr(level);
    if (!Array.isArray(raw) || raw.length !== a.length) return a;
    const g = grid(level);
    raw.forEach((q, i) => { if (!q || q.id !== a[i].id || level.pieces[i].fixed) return; const x = q.x | 0, y = q.y | 0, r = (q.r | 0) & 3; if (x < 0) { a[i].x = -1; a[i].y = -1; return; } if (x < g.W && y < g.H) { a[i].x = x; a[i].y = y; a[i].r = r; } });
    // anything that no longer fits goes back to its start
    a.forEach((q, i) => { if (q.x >= 0 && fits(level, a, i, q.x, q.y, q.r)) { const s = level.pieces[i].at; if (s) { q.x = s[0]; q.y = s[1]; q.r = s[2] || 0; } else q.x = q.y = -1; } });
    return a;
  }

  const Game = { DT, DAY, ARRIVE, CLOSE, NOON, KINDS, TYPES, FOLLOW, DIRS, grid, cellsOf, dims, faces, fits, faceFor, through, startArr, changes, applySol, diffSol, world, field, ray, sees, arrivals, startDay, step, judge, runDay, counts, dailyOf, score, encode, decode, clean, merge, cleanArr, pieceName, THOUGHTS, KLIST };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__museumtrafficGame = Game;
  // PAGE
})();
