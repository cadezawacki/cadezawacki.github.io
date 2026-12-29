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
  // what counts for the Attention medal: looking at anything but the landmarks; the easily missed count more
  const LOOKW = { art: 1, quiet: 1.5, donor: 1, frame: 1.5 };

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
      noonT: level.noon ? NOON : -1, struck: false, rng: K.rng('mt:' + level.id + ':day:' + (o.seed || '')),
      nearDoor: new Uint8Array(Wd.N)                               // squares at a door: a queue there is no crowd
    };
    g.ins.concat(g.outs).forEach(c => { for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const q = c + dy * Wd.W + dx; if (q >= 0 && q < Wd.N) S.nearDoor[q] = 1; } });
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
    if (v.tgt && (v.tgt.kind === 'cafe' || v.tgt.kind === 'bench') && v.state === 'walk') return;   // on the way to sit down
    // a rest
    if (v.energy < (T.bench ? 0.5 : 0.3) && v.sat < 2) {
      let bb = -1, bd = 1e9;
      for (const b of Wd.benches) { const s = sees(S, v, Object.assign({}, b, { range: 9 })); if (s < 0.15) continue; const fd = field(Wd, 'p' + b.i, b.spots, v.wide).d[here]; if (fd < bd && fd < 1000) { bd = fd; bb = b.i; } }
      if (bb >= 0) { goTo(S, v, 'bench', bb); say(S, v, 'tired'); return; }
    }
    // the café
    if (!v.ate && Wd.cafe && (age > v.stay * v.hungry || (age > v.stay * v.hungry * 0.45 && field(Wd, 'cafe', Wd.g.cafe, v.wide).d[here] < 5))) { v.ate = true; goTo(S, v, 'cafe', 0); say(S, v, 'cafe'); return; }   // hungry, or the smell of coffee close by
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
      if (e > peak && !S.nearDoor[c]) { peak = e; at = c; }
    }
    for (let c = 0; c < Wd.N; c++) if (S.cnt[c]) S.heat[c] += S.cnt[c] * DT;
    if (peak > m.crowd && S.t < CLOSE) { m.crowd = peak; m.crowdAt = at; m.crowdT = S.t; }   // the rush at closing time does not count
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
      v.look[o.i] += 0.3 * DT * 3 * s; m.look += 0.3 * DT * 3 * s * (LOOKW[o.cat] || 0);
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
    if (t.kind === 'exit' || t.kind === 'back') { if (d < 1.5) { gone(S, v); return; } }
    else if (t.kind === 'room') { if (d <= 1.5 || Wd.g.room[here] === t.i) { v.rooms[t.i] = 1; v.tgt = null; v.think = 0; return; } }
    else if (t.kind === 'cell') { if (d <= 1) { v.tgt = null; v.think = 0; return; } }
    else if (t.kind === 'cafe') { if (d === 0) { v.state = 'rest'; v.dwellLeft = 5 + v.rng() * 3; m.cafe++; v.seat = -1; return; } }
    else if (t.kind === 'bench') { if (d === 0) { v.state = 'rest'; v.dwellLeft = 5 + v.rng() * 2; v.sat++; v.seat = t.i; return; } }
    else if (t.kind === 'piece') {
      const o = Wd.P[t.i], s = d <= 2.5 ? sees(S, v, o) : 0;
      if ((d === 0 && s > 0.05) || (d <= 1.5 && s > 0.35 && S.cnt[f.nx[here]] >= 2) || (d <= 2.5 && s > 0.5 && S.want[t.i] > 5)) {
        v.state = 'look'; v.dwellLeft = o.dwell * T.dwell * (0.75 + v.rng() * 0.5) * (o.clockOn ? 0.6 : 1); v.vx = v.vy = 0; v.blind = 0;
        if (v.type === 'tuesday' && o.i === v.fav) v.dwellLeft = 24;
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
      for (const o of Wd.ex) { if (v.done[o.i]) continue; const dx = o.cx - v.x, dy = o.cy - v.y; if (dx * dx + dy * dy > 25) continue; const s = sees(S, v, o); if (s > 0.3) { v.look[o.i] += DT * 0.6 * s; m.look += DT * 0.6 * s * (LOOKW[o.cat] || 0); if (v.look[o.i] >= o.dwell) { v.done[o.i] = 1; } break; } }
      if (v.dwellLeft <= 0) { v.state = 'walk'; v.tgt = null; v.think = 0; }
      return;
    }
    const o = Wd.P[v.tgt.i], s = sees(S, v, o);
    const dx = o.cx - v.x, dy = o.cy - v.y, d = Math.sqrt(dx * dx + dy * dy) || 1; v.hx = dx / d; v.hy = dy / d;
    const gain = DT * Math.max(0.15, s);
    v.look[o.i] += gain; m.look += gain * (LOOKW[o.cat] || 0);
    if (o.d.round) v.sides[o.i] |= 1 << quadOf(Wd, v.c, o);
    if (v.type === 'tuesday' && o.i === v.fav && s > 0.45 && S.want[o.i] <= 3) m.tuesday += DT;   // her quiet minute: a clear view, nobody crowding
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
    const cg = (lv.goals || []).find(x => x.t === 'crowd'), calmMax = (cg ? cg.max : 8) - 1 + D.crowd;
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
    const s0 = String(code || '').trim(); if (s0.slice(0, 4) !== 'MT1.') return null;
    const s = s0.slice(4);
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
    Object.keys(raw.read && typeof raw.read === 'object' && !Array.isArray(raw.read) ? raw.read : {}).forEach(k => { if (/^[a-z0-9-]{1,32}$/.test(k) && raw.read[k]) o.read[k] = 1; });
    Object.keys(raw.daily || {}).forEach(k => { const v = Math.floor(+raw.daily[k]); if (/^\d{4}-\d\d-\d\d$/.test(k) && v > 0) o.daily[k] = Math.min(1e7, v); });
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
  // ======== PAGE START
  // =========================================================================
  // The look: an architect's model. Pale rooms, soft shadows, little figures, little drawn works.
  // Everything below draws in CSS pixels; s is one cell, KY squashes depth, HW is the height of a wall.
  // =========================================================================
  const KY = 0.8, HW = 0.66;
  const COATS = ['#c8553d', '#2e86ab', '#e9a23b', '#5b8e7d', '#8e5572', '#3d5a80', '#e07a5f', '#6d597a', '#7a9e7e', '#b5838d', '#457b9d', '#c9a227'];
  const SKIN = ['#f1c9a5', '#e0ac85', '#c68863', '#9c6644', '#7a4b2e', '#f5d6c0'];
  const HAIR = ['#2b2118', '#5a3825', '#a0522d', '#d9b380', '#8a8a8a', '#e6e2da', '#151515'];
  const FLOOR = { '.': ['#f0e7d5', '#e2d5bc'], ',': ['#e4e2dc', '#cfccc4'], ':': ['#eeeae2', '#d8d1c4'], ';': ['#d6b3a8', '#c49c90'], '~': ['#565a68', '#4b4f5c'], '-': ['#e1e8e4', '#cfdad5'], 'c': ['#efe3cf', '#e0cfb4'] };
  const hashN = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rr = (g, x, y, w, h, r) => { K.rr(g, x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
  function poly(g, pts, fill, stroke, lw) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } }
  function ell(g, x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); g.fillStyle = fill; g.fill(); }
  function line(g, x1, y1, x2, y2, c, w) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

  // ---- little paintings. style from the level (art: 'land' …), the rest from the piece's name
  const PICS = new Map();
  function picture(id, style, w, h) {
    const key = id + ':' + style + ':' + Math.round(w) + 'x' + Math.round(h);
    if (PICS.has(key)) return PICS.get(key);
    const dpr = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w * dpr)); c.height = Math.max(2, Math.round(h * dpr));
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    paint(g, style, w, h, K.rng('pic:' + id));
    if (PICS.size > 400) PICS.clear();
    PICS.set(key, c);
    return c;
  }
  function paint(g, style, w, h, r) {
    const sky = (a, b) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    const hill = (y, amp, col) => { g.beginPath(); g.moveTo(0, h); g.lineTo(0, y); const k = 3 + r.int(3); for (let i = 1; i <= k; i++) g.quadraticCurveTo(w * (i - 0.5) / k, y - amp * (0.4 + r()), w * i / k, y + amp * (r() - 0.5) * 0.6); g.lineTo(w, h); g.closePath(); g.fillStyle = col; g.fill(); };
    switch (style) {
      case 'sea': sky('#9cc3d8', '#e9e0c9'); g.fillStyle = '#3f6f8f'; g.fillRect(0, h * 0.58, w, h); g.fillStyle = '#5d8fae'; for (let i = 0; i < 5; i++) g.fillRect(r() * w, h * (0.62 + r() * 0.3), w * 0.25, Math.max(1, h * 0.03)); poly(g, [[w * 0.42, h * 0.6], [w * 0.62, h * 0.6], [w * 0.58, h * 0.66], [w * 0.46, h * 0.66]], '#3b2a1e'); poly(g, [[w * 0.52, h * 0.22], [w * 0.52, h * 0.59], [w * 0.68, h * 0.56]], '#f4efe4'); break;
      case 'portrait': case 'donor': {
        sky(style === 'donor' ? '#3b2f2a' : '#4b5a4f', style === 'donor' ? '#1d1714' : '#28302a');
        ell(g, w / 2, h * 1.02, w * 0.42, h * 0.34, style === 'donor' ? '#1a1a1f' : '#6e3b3b');
        ell(g, w / 2, h * 0.45, w * 0.2, h * 0.24, '#e2b893');
        if (style === 'donor') { g.fillStyle = '#d8d8d8'; g.fillRect(w * 0.3, h * 0.25, w * 0.4, h * 0.07); ell(g, w / 2, h * 0.56, w * 0.13, h * 0.04, '#6b5a4a'); g.fillStyle = '#f2f2f2'; poly(g, [[w * 0.42, h * 0.72], [w * 0.58, h * 0.72], [w * 0.5, h * 0.86]], '#f2f2f2'); }
        else { ell(g, w / 2, h * 0.26, w * 0.22, h * 0.1, '#4a3022'); }
        break;
      }
      case 'still': sky('#5b4636', '#2e231b'); g.fillStyle = '#8a6a4a'; g.fillRect(0, h * 0.68, w, h); ell(g, w * 0.5, h * 0.62, w * 0.24, h * 0.13, '#c9b48a'); ell(g, w * 0.38, h * 0.55, w * 0.1, h * 0.1, '#c0392b'); ell(g, w * 0.56, h * 0.52, w * 0.11, h * 0.11, '#e5a823'); ell(g, w * 0.66, h * 0.58, w * 0.08, h * 0.08, '#7a8f3a'); break;
      case 'abstract': { const cs = ['#d94f30', '#2e5e8c', '#efc94c', '#2a2a2a', '#e8e3d9', '#4f8a6b']; g.fillStyle = r.pick(cs); g.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { g.fillStyle = r.pick(cs); g.fillRect(w * 0.08, h * (0.08 + i * 0.3), w * 0.84, h * 0.26); } break; }
      case 'city': sky('#f0c38e', '#d97b5a'); for (let i = 0; i < 7; i++) { const bw = w * (0.1 + r() * 0.12), bh = h * (0.25 + r() * 0.5), bx = r() * w; g.fillStyle = r() < 0.5 ? '#5a4a5f' : '#6e5b6e'; g.fillRect(bx, h - bh, bw, bh); } break;
      case 'night': sky('#1c2440', '#3a3f6a'); g.fillStyle = '#f4e9b8'; ell(g, w * 0.72, h * 0.25, w * 0.08, w * 0.08, '#f4e9b8'); hill(h * 0.75, h * 0.12, '#1a1e2e'); for (let i = 0; i < 6; i++) { g.fillStyle = '#f9e27a'; g.fillRect(w * (0.1 + r() * 0.5), h * (0.78 + r() * 0.15), Math.max(1, w * 0.03), Math.max(1, w * 0.03)); } break;
      case 'flowers': sky('#2d3a2e', '#1b231c'); ell(g, w * 0.5, h * 0.85, w * 0.16, h * 0.13, '#8a6f4e'); for (let i = 0; i < 9; i++) ell(g, w * (0.3 + r() * 0.4), h * (0.2 + r() * 0.5), w * 0.07, w * 0.07, r.pick(['#e85d75', '#f4d35e', '#f7f3e3', '#c86fc9'])); break;
      case 'cow': sky('#bcd7e6', '#e7efd8'); hill(h * 0.62, h * 0.1, '#8db36a'); ell(g, w * 0.5, h * 0.66, w * 0.24, h * 0.12, '#f6f3ee'); ell(g, w * 0.44, h * 0.64, w * 0.08, h * 0.06, '#222'); ell(g, w * 0.72, h * 0.6, w * 0.07, h * 0.07, '#f6f3ee'); g.fillStyle = '#222'; for (let i = 0; i < 4; i++) g.fillRect(w * (0.32 + i * 0.11), h * 0.72, Math.max(1, w * 0.03), h * 0.1); break;
      case 'window': {                                                  // a kitchen window, a water tower outside
        sky('#d9c9a3', '#b9a57d');
        g.fillStyle = '#9fc3d6'; g.fillRect(w * 0.18, h * 0.14, w * 0.64, h * 0.56);
        g.fillStyle = '#c7d9cf'; g.fillRect(w * 0.18, h * 0.5, w * 0.64, h * 0.2);
        g.fillStyle = '#7d8b93'; g.fillRect(w * 0.6, h * 0.28, w * 0.1, h * 0.12); g.fillRect(w * 0.63, h * 0.4, w * 0.015 + 0.5, h * 0.12); g.fillRect(w * 0.67, h * 0.4, w * 0.015 + 0.5, h * 0.12);
        g.fillStyle = '#f4efe2'; g.fillRect(w * 0.49, h * 0.14, Math.max(1, w * 0.03), h * 0.56); g.fillRect(w * 0.18, h * 0.41, w * 0.64, Math.max(1, h * 0.03));
        g.fillStyle = '#6f5a3e'; g.fillRect(w * 0.1, h * 0.7, w * 0.8, h * 0.08);
        ell(g, w * 0.32, h * 0.66, w * 0.07, h * 0.05, '#c96f4a'); g.fillStyle = '#e8e2d2'; g.fillRect(w * 0.62, h * 0.6, w * 0.1, h * 0.1);
        break;
      }
      case 'wedding': sky('#e9c87a', '#c98b4e'); hill(h * 0.6, h * 0.08, '#b5a24c'); for (let i = 0; i < 9; i++) { const x = w * (0.08 + i * 0.105), yy = h * (0.55 + (i % 3) * 0.08); g.fillStyle = r.pick(['#7b2d26', '#2d4a7b', '#f2ead8', '#3e5c3a', '#d1a03b']); g.fillRect(x, yy, w * 0.05, h * 0.2); ell(g, x + w * 0.025, yy - h * 0.03, w * 0.025, w * 0.025, '#e2b893'); } g.fillStyle = '#f7f3ea'; g.fillRect(w * 0.47, h * 0.5, w * 0.07, h * 0.28); break;
      case 'river': sky('#c3d6d8', '#eef0e0'); hill(h * 0.55, h * 0.12, '#91a86f'); g.fillStyle = '#6f98a8'; poly(g, [[w * 0.3, h], [w * 0.7, h], [w * 0.55, h * 0.58], [w * 0.48, h * 0.58]], '#6f98a8'); break;
      case 'snow': sky('#b9c4cf', '#eef1f4'); hill(h * 0.6, h * 0.12, '#f8f9fb'); g.fillStyle = '#3d3b3a'; for (let i = 0; i < 4; i++) { const x = w * (0.15 + r() * 0.7); poly(g, [[x, h * 0.35], [x - w * 0.06, h * 0.62], [x + w * 0.06, h * 0.62]], '#2f4b3a'); } break;
      case 'harbor': sky('#e2d3b5', '#c7b08a'); g.fillStyle = '#4c6a80'; g.fillRect(0, h * 0.65, w, h); for (let i = 0; i < 3; i++) { const x = w * (0.15 + i * 0.3); g.fillStyle = '#3a2a20'; g.fillRect(x, h * 0.6, w * 0.16, h * 0.06); line(g, x + w * 0.08, h * 0.6, x + w * 0.08, h * 0.25, '#3a2a20', Math.max(0.8, w * 0.02)); } break;
      default: sky('#a9c7de', '#f0e8d2'); hill(h * 0.58, h * 0.14, '#9db57a'); hill(h * 0.75, h * 0.1, '#6f8f55'); if (r() < 0.6) ell(g, w * (0.2 + r() * 0.6), h * 0.22, w * 0.07, w * 0.07, '#f6e7a8');
    }
  }
  // a frame with a picture inside; x, y top left
  function framed(g, x, y, w, h, o, lp) {
    const st = lp.art || (o.k === 'donor' ? 'donor' : 'land'), kind = lp.frame || (o.k === 'donor' || o.k === 'big' ? 'gold' : ['gold', 'black', 'wood', 'white'][hashN(o.id) % 4]);
    const fc = { gold: ['#c9a24a', '#8d6b23'], black: ['#2c2a28', '#111'], wood: ['#9a6b43', '#6b4528'], white: ['#f5f2ea', '#c9c2b2'] }[kind];
    const b = Math.max(1.5, Math.min(w, h) * (kind === 'gold' ? 0.16 : 0.11));
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 1, y + 1.5, w, h);
    g.fillStyle = fc[0]; g.fillRect(x, y, w, h); g.strokeStyle = fc[1]; g.lineWidth = 0.8; g.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8);
    if (o.k === 'frame') { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + b, y + b, w - 2 * b, h - 2 * b); g.strokeStyle = fc[1]; g.strokeRect(x + b, y + b, w - 2 * b, h - 2 * b); return; }
    if (w - 2 * b > 2 && h - 2 * b > 2) g.drawImage(picture(o.id, st, w - 2 * b, h - 2 * b), x + b, y + b, w - 2 * b, h - 2 * b);
  }

  // ---- floor pieces and furniture. (x, y): top left of the footprint on screen; fw × fh its size on screen
  function piece(g, o, lp, x, y, fw, fh, s, col, ghost) {
    const k = o.k, cx = x + fw / 2, base = y + fh, wood = '#b88a5a', brass = '#c9a24a';
    const shadowE = (rx, ry) => ell(g, cx + s * 0.08, base - fh * 0.42, rx, ry, 'rgba(40,30,20,.16)');
    const plinth = (px, py, pw, ph, top) => { g.fillStyle = '#f7f5f0'; g.fillRect(px, py - top, pw, ph); g.fillStyle = '#ddd7cc'; g.fillRect(px, py - top + ph * 0.55, pw, ph * 0.45); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 0.8; g.strokeRect(px + 0.4, py - top + 0.4, pw - 0.8, ph - 0.8); };
    switch (k) {
      case 'cow': {
        shadowE(fw * 0.46, fh * 0.32); plinth(x + s * 0.08, y + fh * 0.2, fw - s * 0.16, fh * 0.75, 0);
        const by = y + fh * 0.42, bw = fw * 0.72, bh = s * 0.78, bx = cx - bw / 2 - s * 0.12;
        g.fillStyle = '#3a3330'; [0.1, 0.27, 0.7, 0.86].forEach(t => g.fillRect(bx + bw * t - s * 0.05, by - s * 0.05, s * 0.1, s * 0.5)); g.fillStyle = '#1e1a18'; [0.1, 0.27, 0.7, 0.86].forEach(t => g.fillRect(bx + bw * t - s * 0.055, by + s * 0.38, s * 0.11, s * 0.07));
        g.fillStyle = '#efebe4'; rr(g, bx, by - bh, bw, bh, bh * 0.4); g.fill();
        g.save(); rr(g, bx, by - bh, bw, bh, bh * 0.4); g.clip(); const rc = K.rng('cow:' + o.id); for (let i = 0; i < 5; i++) ell(g, bx + rc() * bw, by - bh + rc() * bh, s * (0.12 + rc() * 0.14), s * (0.09 + rc() * 0.1), '#2a2624'); g.restore();
        ell(g, bx + bw * 0.4, by - bh * 0.05, s * 0.12, s * 0.07, '#f0b8b0');
        const hx = bx + bw + s * 0.12, hy = by - bh * 0.78;
        g.fillStyle = '#efebe4'; g.beginPath(); g.moveTo(bx + bw - s * 0.1, by - bh * 0.95); g.lineTo(hx - s * 0.1, hy - s * 0.12); g.lineTo(hx - s * 0.1, hy + s * 0.2); g.lineTo(bx + bw - s * 0.05, by - bh * 0.35); g.fill();
        g.save(); g.translate(hx, hy); g.scale(1.25, 1.25); g.translate(-hx, -hy); rr(g, hx - s * 0.2, hy - s * 0.14, s * 0.34, s * 0.32, s * 0.12); g.fill();
        ell(g, hx + s * 0.1, hy + s * 0.1, s * 0.1, s * 0.07, '#e3a49c'); ell(g, hx - s * 0.08, hy - s * 0.04, s * 0.04, s * 0.04, '#222');
        ell(g, hx - s * 0.24, hy - s * 0.1, s * 0.08, s * 0.04, '#2a2624'); line(g, hx - s * 0.12, hy - s * 0.14, hx - s * 0.06, hy - s * 0.26, '#e8dcc2', Math.max(1, s * 0.04)); g.restore();
        line(g, bx, by - bh * 0.7, bx - s * 0.12, by - bh * 0.1, '#3a3330', Math.max(1, s * 0.035));
        // the prize rosette
        ell(g, bx + bw * 0.62, by - bh * 0.55, s * 0.09, s * 0.09, '#2e5ea8'); ell(g, bx + bw * 0.62, by - bh * 0.55, s * 0.04, s * 0.04, '#f2d16b');
        poly(g, [[bx + bw * 0.6, by - bh * 0.5], [bx + bw * 0.57, by - bh * 0.28], [bx + bw * 0.62, by - bh * 0.34], [bx + bw * 0.66, by - bh * 0.28], [bx + bw * 0.64, by - bh * 0.5]], '#2e5ea8');
        break;
      }
      case 'tractor': {
        shadowE(fw * 0.45, fh * 0.3);
        const by = y + fh * 0.72;
        g.fillStyle = '#b8322a'; rr(g, x + fw * 0.18, by - s * 0.75, fw * 0.55, s * 0.42, s * 0.06); g.fill();
        g.fillStyle = '#c94a3e'; g.fillRect(x + fw * 0.2, by - s * 1.05, fw * 0.22, s * 0.32); g.fillStyle = '#2b2b2b'; g.fillRect(x + fw * 0.62, by - s * 1.2, s * 0.06, s * 0.5);
        ell(g, x + fw * 0.3, by - s * 0.25, s * 0.42, s * 0.42, '#262626'); ell(g, x + fw * 0.3, by - s * 0.25, s * 0.18, s * 0.18, '#d9b13b');
        ell(g, x + fw * 0.76, by - s * 0.12, s * 0.24, s * 0.24, '#262626'); ell(g, x + fw * 0.76, by - s * 0.12, s * 0.1, s * 0.1, '#d9b13b');
        break;
      }
      case 'ship': {
        shadowE(fw * 0.48, fh * 0.34);
        const by = y + fh * 0.62;
        g.fillStyle = '#8b6b4a'; [0.25, 0.5, 0.75].forEach(t => g.fillRect(x + fw * t - s * 0.08, by - s * 0.05, s * 0.16, s * 0.35));
        g.beginPath(); g.moveTo(x + fw * 0.02, by - s * 0.75); g.lineTo(x + fw * 0.98, by - s * 0.82); g.quadraticCurveTo(x + fw * 0.86, by + s * 0.05, x + fw * 0.55, by + s * 0.04); g.lineTo(x + fw * 0.2, by); g.quadraticCurveTo(x + fw * 0.05, by - s * 0.3, x + fw * 0.02, by - s * 0.75); g.closePath();
        g.fillStyle = '#2f3e4e'; g.fill();
        g.fillStyle = '#f1ebe0'; g.fillRect(x + fw * 0.06, by - s * 0.66, fw * 0.86, s * 0.08);
        g.fillStyle = '#a0522d'; g.fillRect(x + fw * 0.04, by - s * 0.86, fw * 0.92, s * 0.1);
        const mx = x + fw * 0.44; line(g, mx, by - s * 0.86, mx, by - s * 3.0, '#6b4a2e', Math.max(1.4, s * 0.07)); line(g, mx, by - s * 3, x + fw * 0.96, by - s * 0.86, 'rgba(60,50,40,.55)', 0.8); line(g, mx, by - s * 3, x + fw * 0.06, by - s * 0.86, 'rgba(60,50,40,.55)', 0.8);
        poly(g, [[mx + s * 0.06, by - s * 2.8], [mx + s * 0.06, by - s * 1.1], [mx + fw * 0.4, by - s * 1.15]], '#f3eee2', 'rgba(0,0,0,.15)');
        poly(g, [[mx - s * 0.06, by - s * 2.6], [mx - s * 0.06, by - s * 1.1], [mx - fw * 0.3, by - s * 1.12]], '#ebe4d4', 'rgba(0,0,0,.15)');
        g.fillStyle = '#f1ebe0'; g.font = '700 ' + Math.max(6, Math.round(s * 0.2)) + 'px ' + col.font; g.textAlign = 'left'; g.fillText((lp.label || 'MINNOW').toUpperCase(), x + fw * 0.66, by - s * 0.36);
        break;
      }
      case 'bigclock': {
        shadowE(fw * 0.34, fh * 0.3);
        const bw = fw * 0.5, bx = cx - bw / 2, by = y + fh * 0.78, h = s * 1.55;
        g.fillStyle = '#6b3f24'; rr(g, bx, by - h, bw, h, s * 0.05); g.fill();
        g.fillStyle = '#7d4b2c'; g.fillRect(bx - s * 0.05, by - h - s * 0.06, bw + s * 0.1, s * 0.12);
        ell(g, cx, by - h + bw * 0.62, bw * 0.4, bw * 0.4, '#f4efe1'); g.strokeStyle = '#2a1a10'; g.lineWidth = Math.max(0.8, s * 0.025);
        g.beginPath(); g.moveTo(cx, by - h + bw * 0.62); g.lineTo(cx, by - h + bw * 0.34); g.moveTo(cx, by - h + bw * 0.62); g.lineTo(cx + bw * 0.22, by - h + bw * 0.62); g.stroke();
        g.fillStyle = '#4a2a17'; g.fillRect(bx + bw * 0.25, by - h * 0.55, bw * 0.5, h * 0.4); ell(g, cx, by - h * 0.22, bw * 0.13, bw * 0.13, brass);
        break;
      }
      case 'colossus': {
        shadowE(fw * 0.46, fh * 0.32); plinth(x + s * 0.1, y + fh * 0.3, fw - s * 0.2, fh * 0.65, 0);
        const by = y + fh * 0.36, gr = g.createLinearGradient(x, by - s * 1.5, x + fw, by);
        gr.addColorStop(0, '#9a7a4e'); gr.addColorStop(0.5, '#6e5232'); gr.addColorStop(1, '#3f2e1c');
        g.beginPath(); g.moveTo(x + fw * 0.12, by); g.bezierCurveTo(x + fw * 0.05, by - s * 1.2, x + fw * 0.5, by - s * 1.7, x + fw * 0.62, by - s * 1.1); g.bezierCurveTo(x + fw * 0.95, by - s * 1.5, x + fw * 0.98, by - s * 0.3, x + fw * 0.86, by); g.closePath(); g.fillStyle = gr; g.fill();
        ell(g, x + fw * 0.52, by - s * 0.55, s * 0.22, s * 0.3, '#f2efe8');
        g.fillStyle = 'rgba(255,240,210,.25)'; ell(g, x + fw * 0.3, by - s * 1.0, s * 0.12, s * 0.3, 'rgba(255,240,210,.25)');
        break;
      }
      case 'statue': case 'bust': case 'twist': {
        shadowE(fw * 0.3, fh * 0.26);
        const pw = fw * 0.44, ph = s * (k === 'bust' ? 0.6 : 0.34), by = y + fh * 0.78;
        g.fillStyle = '#f7f5f0'; g.fillRect(cx - pw / 2, by - ph, pw, ph); g.fillStyle = '#ddd7cc'; g.fillRect(cx - pw / 2, by - ph * 0.35, pw, ph * 0.35); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 0.8; g.strokeRect(cx - pw / 2 + 0.4, by - ph + 0.4, pw - 0.8, ph - 0.8);
        const top = by - ph, m = lp.stone === 'bronze' ? ['#8a6a3e', '#5c4426'] : ['#f3f1ec', '#cfcac0'];
        if (k === 'bust') { ell(g, cx, top - s * 0.12, s * 0.2, s * 0.13, m[1]); ell(g, cx, top - s * 0.36, s * 0.12, s * 0.15, m[0]); g.fillStyle = m[1]; g.fillRect(cx - s * 0.05, top - s * 0.24, s * 0.1, s * 0.1); }
        else if (k === 'statue') {
          g.fillStyle = m[0]; g.beginPath(); g.moveTo(cx - s * 0.13, top); g.lineTo(cx - s * 0.1, top - s * 0.6); g.lineTo(cx - s * 0.16, top - s * 0.9); g.lineTo(cx + s * 0.14, top - s * 0.92); g.lineTo(cx + s * 0.1, top - s * 0.55); g.lineTo(cx + s * 0.15, top); g.closePath(); g.fill();
          g.fillStyle = m[1]; poly(g, [[cx - s * 0.13, top], [cx + s * 0.02, top - s * 0.5], [cx + s * 0.15, top]], m[1]);
          ell(g, cx, top - s * 1.02, s * 0.1, s * 0.11, m[0]); line(g, cx + s * 0.13, top - s * 0.88, cx + s * 0.24, top - s * 1.12, m[0], Math.max(1, s * 0.06));
        } else {
          g.beginPath(); g.moveTo(cx - s * 0.05, top); g.bezierCurveTo(cx - s * 0.35, top - s * 0.4, cx + s * 0.35, top - s * 0.7, cx - s * 0.05, top - s * 1.25); g.bezierCurveTo(cx + s * 0.25, top - s * 0.75, cx - s * 0.2, top - s * 0.4, cx + s * 0.08, top); g.closePath();
          const gr = g.createLinearGradient(cx - s * 0.3, 0, cx + s * 0.3, 0); gr.addColorStop(0, '#9fb3c4'); gr.addColorStop(0.5, '#e8eef3'); gr.addColorStop(1, '#6d8396'); g.fillStyle = gr; g.fill();
        }
        break;
      }
      case 'case': case 'smallcase': {
        shadowE(fw * 0.32, fh * 0.26);
        const sm = k === 'smallcase', pw = fw * (sm ? 0.46 : 0.62), ph = s * (sm ? 0.42 : 0.46), by = y + fh * 0.8, top = by - ph;
        g.fillStyle = '#f7f5f0'; g.fillRect(cx - pw / 2, top, pw, ph); g.fillStyle = '#dcd6ca'; g.fillRect(cx - pw / 2, top + ph * 0.6, pw, ph * 0.4); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 0.8; g.strokeRect(cx - pw / 2 + 0.4, top + 0.4, pw - 0.8, ph - 0.8);
        const gh = s * (sm ? 0.3 : 0.38);
        object(g, lp.obj || 'pot', cx, top, pw * 0.8, gh * 0.9, s, o.id);
        g.fillStyle = 'rgba(190,220,235,.28)'; g.fillRect(cx - pw / 2, top - gh, pw, gh); g.strokeStyle = 'rgba(120,150,170,.7)'; g.lineWidth = 0.9; g.strokeRect(cx - pw / 2 + 0.45, top - gh + 0.45, pw - 0.9, gh - 0.9);
        line(g, cx - pw * 0.32, top - gh * 0.85, cx - pw * 0.1, top - gh * 0.3, 'rgba(255,255,255,.7)', 1);
        break;
      }
      case 'partition': {
        const v = o.r % 2, d = s * 0.28;
        if (!v) { const py = y + fh / 2 - d * KY / 2; g.fillStyle = 'rgba(40,30,20,.14)'; g.fillRect(x + s * 0.12, py + d * KY, fw, s * 0.16); g.fillStyle = '#fbfaf6'; g.fillRect(x + 1, py - s * HW, fw - 2, d * KY); g.fillStyle = '#e6e0d4'; g.fillRect(x + 1, py - s * HW + d * KY, fw - 2, s * HW); g.strokeStyle = '#cfc7b8'; g.lineWidth = 0.8; g.strokeRect(x + 1.4, py - s * HW + 0.4, fw - 2.8, d * KY + s * HW - 0.8); }
        else { const px = cx - d / 2; g.fillStyle = 'rgba(40,30,20,.14)'; g.fillRect(px + s * 0.2, y + s * 0.1, d, fh); g.fillStyle = '#fbfaf6'; g.fillRect(px, y - s * HW + 1, d, fh - 2); g.fillStyle = '#e6e0d4'; g.fillRect(px, y + fh - s * HW - 1, d, s * HW); g.strokeStyle = '#cfc7b8'; g.lineWidth = 0.8; g.strokeRect(px + 0.4, y - s * HW + 1.4, d - 0.8, fh + 0 - 2.8); }
        break;
      }
      case 'bench': {
        const v = o.r % 2, inset = s * 0.14;
        ell(g, cx + s * 0.06, y + fh * 0.62, fw * 0.45, fh * 0.32, 'rgba(40,30,20,.14)');
        const bx = x + inset, bw = fw - 2 * inset, byy = y + fh * (v ? 0.08 : 0.25), bh = fh * (v ? 0.84 : 0.5), up = s * 0.28;
        g.fillStyle = '#7a5434'; [[bx + s * 0.06, byy + bh], [bx + bw - s * 0.12, byy + bh]].forEach(p => g.fillRect(p[0], p[1] - up, s * 0.06, up));
        g.fillStyle = wood; g.fillRect(bx, byy - up, bw, bh); g.fillStyle = '#9c7048'; g.fillRect(bx, byy - up + bh, bw, s * 0.08);
        g.strokeStyle = 'rgba(80,50,30,.35)'; g.lineWidth = 0.7; for (let i = 1; i < 3; i++) line(g, bx, byy - up + bh * i / 3, bx + bw, byy - up + bh * i / 3, 'rgba(80,50,30,.3)', 0.7);
        break;
      }
      case 'rope': {
        const v = o.r % 2, h = s * 0.5;
        const a = v ? [cx, y + s * KY * 0.3] : [x + s * 0.25, y + fh * 0.6], b = v ? [cx, y + fh - s * KY * 0.15] : [x + fw - s * 0.25, y + fh * 0.6];
        [a, b].forEach(p => { ell(g, p[0], p[1], s * 0.1, s * 0.05, '#8d6b23'); g.fillStyle = brass; g.fillRect(p[0] - s * 0.03, p[1] - h, s * 0.06, h); ell(g, p[0], p[1] - h, s * 0.05, s * 0.05, brass); });
        g.beginPath(); g.moveTo(a[0], a[1] - h * 0.85); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 0.45, b[0], b[1] - h * 0.85); g.strokeStyle = '#a3262e'; g.lineWidth = Math.max(1.5, s * 0.07); g.stroke();
        break;
      }
      case 'sign': case 'exitsign': {
        const by = y + fh * 0.75, h = s * 0.7;
        ell(g, cx, by, s * 0.14, s * 0.06, 'rgba(40,30,20,.18)'); g.fillStyle = '#555'; g.fillRect(cx - s * 0.025, by - h, s * 0.05, h);
        const bw = s * 0.7, bh = s * 0.34, top = by - h - bh * 0.4;
        g.fillStyle = k === 'exitsign' ? '#2f7d4f' : '#2d3440'; rr(g, cx - bw / 2, top, bw, bh, s * 0.05); g.fill();
        g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.05);
        if (k === 'exitsign') { g.font = '700 ' + Math.max(6, Math.round(s * 0.2)) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', cx, top + bh / 2 + 0.5); }
        else { const d = DIRS[o.r], ax = cx + d[0] * bw * 0.28, ay = top + bh / 2 + d[1] * bh * 0.3; g.beginPath(); g.moveTo(cx - d[0] * bw * 0.28, top + bh / 2 - d[1] * bh * 0.3); g.lineTo(ax, ay); g.stroke(); poly(g, d[1] ? [[ax, ay + d[1] * bh * 0.08], [ax - bh * 0.22, ay - d[1] * bh * 0.18], [ax + bh * 0.22, ay - d[1] * bh * 0.18]] : [[ax + d[0] * bh * 0.12, ay], [ax - d[0] * bh * 0.14, ay - bh * 0.24], [ax - d[0] * bh * 0.14, ay + bh * 0.24]], '#fff'); }
        break;
      }
      case 'guard': figure(g, cx, y + fh * 0.72, s, { kind: 'guard', coat: '#25324a', skin: SKIN[hashN(o.id) % 6], hair: '#222', hx: 0, hy: 1, phase: 0 }); break;
    }
  }
  // what lies in a case
  function object(g, kind, cx, top, w, h, s, id) {
    const r = K.rng('obj:' + id), b = top - 1;
    switch (kind) {
      case 'churn': g.fillStyle = '#a4774b'; g.beginPath(); g.moveTo(cx - w * 0.2, b); g.lineTo(cx - w * 0.14, b - h * 0.8); g.lineTo(cx + w * 0.14, b - h * 0.8); g.lineTo(cx + w * 0.2, b); g.fill(); line(g, cx, b - h * 0.8, cx, b - h * 1.05, '#6b4a2e', Math.max(1, s * 0.04)); line(g, cx - w * 0.17, b - h * 0.3, cx + w * 0.17, b - h * 0.3, '#5d5d5d', 0.8); break;
      case 'mold': g.fillStyle = '#c49a64'; g.fillRect(cx - w * 0.22, b - h * 0.35, w * 0.44, h * 0.3); g.fillStyle = '#a07a48'; g.fillRect(cx - w * 0.05, b - h * 0.8, w * 0.1, h * 0.45); break;
      case 'clock': g.fillStyle = '#6b3f24'; rr(g, cx - w * 0.25, b - h * 0.8, w * 0.5, h * 0.8, w * 0.2); g.fill(); ell(g, cx, b - h * 0.5, w * 0.16, w * 0.16, '#f4efe1'); line(g, cx, b - h * 0.5, cx + w * 0.08, b - h * 0.58, '#222', 0.8); break;
      case 'watch': ell(g, cx, b - h * 0.35, w * 0.2, w * 0.2, '#c9a24a'); ell(g, cx, b - h * 0.35, w * 0.14, w * 0.14, '#f6f1e3'); line(g, cx, b - h * 0.6, cx, b - h * 0.75, '#c9a24a', 1); break;
      case 'letter': g.fillStyle = '#f4ecd8'; g.save(); g.translate(cx, b - h * 0.3); g.rotate(-0.12); g.fillRect(-w * 0.3, -h * 0.2, w * 0.6, h * 0.4); g.strokeStyle = 'rgba(70,60,50,.5)'; g.lineWidth = 0.6; for (let i = 0; i < 3; i++) line(g, -w * 0.22, -h * 0.08 + i * h * 0.09, w * 0.2, -h * 0.08 + i * h * 0.09, 'rgba(70,60,50,.5)', 0.6); g.restore(); break;
      case 'shell': ell(g, cx, b - h * 0.3, w * 0.24, h * 0.26, '#f2d7c4'); for (let i = -2; i <= 2; i++) line(g, cx, b - h * 0.08, cx + i * w * 0.09, b - h * 0.5, 'rgba(160,110,90,.6)', 0.7); break;
      case 'coins': for (let i = 0; i < 4; i++) ell(g, cx + (i - 1.5) * w * 0.16, b - h * 0.2 - (i % 2) * h * 0.1, w * 0.09, w * 0.09, i % 2 ? '#c9a24a' : '#b8b8b8'); break;
      case 'thimble': g.fillStyle = '#b9b9c0'; rr(g, cx - w * 0.1, b - h * 0.45, w * 0.2, h * 0.45, w * 0.08); g.fill(); break;
      case 'ribbon': ell(g, cx, b - h * 0.55, w * 0.16, w * 0.16, '#2e5ea8'); ell(g, cx, b - h * 0.55, w * 0.07, w * 0.07, '#f2d16b'); poly(g, [[cx - w * 0.08, b - h * 0.45], [cx - w * 0.14, b], [cx, b - h * 0.15], [cx + w * 0.14, b], [cx + w * 0.08, b - h * 0.45]], '#2e5ea8'); break;
      case 'model': g.fillStyle = '#e8dcc6'; g.fillRect(cx - w * 0.25, b - h * 0.45, w * 0.5, h * 0.45); poly(g, [[cx - w * 0.3, b - h * 0.45], [cx, b - h * 0.85], [cx + w * 0.3, b - h * 0.45]], '#a0522d'); g.fillStyle = '#6f98a8'; g.fillRect(cx - w * 0.06, b - h * 0.3, w * 0.12, h * 0.15); break;
      case 'textile': g.fillStyle = '#8a3a3a'; g.fillRect(cx - w * 0.3, b - h * 0.4, w * 0.6, h * 0.35); g.fillStyle = '#d8b25a'; for (let i = 0; i < 3; i++) g.fillRect(cx - w * 0.25 + i * w * 0.2, b - h * 0.32, w * 0.08, h * 0.2); break;
      case 'key': line(g, cx - w * 0.2, b - h * 0.3, cx + w * 0.2, b - h * 0.3, '#8d6b23', Math.max(1, s * 0.04)); ell(g, cx - w * 0.24, b - h * 0.3, w * 0.08, w * 0.08, '#8d6b23'); break;
      case 'egg': ell(g, cx, b - h * 0.3, w * 0.12, h * 0.25, '#bcd4d0'); break;
      case 'spoon': line(g, cx - w * 0.2, b - h * 0.15, cx + w * 0.15, b - h * 0.45, '#c0c0c8', Math.max(1, s * 0.03)); ell(g, cx + w * 0.18, b - h * 0.48, w * 0.07, h * 0.08, '#c0c0c8'); break;
      case 'harmonica': g.fillStyle = '#b8b8c0'; g.fillRect(cx - w * 0.25, b - h * 0.28, w * 0.5, h * 0.18); g.fillStyle = '#333'; for (let i = 0; i < 6; i++) g.fillRect(cx - w * 0.22 + i * w * 0.08, b - h * 0.24, w * 0.04, h * 0.08); break;
      case 'glove': ell(g, cx, b - h * 0.25, w * 0.18, h * 0.2, '#e8e2d6'); for (let i = 0; i < 4; i++) g.fillRect(cx - w * 0.15 + i * w * 0.09, b - h * 0.65, w * 0.06, h * 0.3); break;
      case 'compass': ell(g, cx, b - h * 0.3, w * 0.2, w * 0.2, '#8d6b23'); ell(g, cx, b - h * 0.3, w * 0.15, w * 0.15, '#f4efe1'); poly(g, [[cx, b - h * 0.3 - w * 0.12], [cx + w * 0.04, b - h * 0.3], [cx - w * 0.04, b - h * 0.3]], '#b8322a'); break;
      case 'skate': g.fillStyle = '#5a3a2a'; g.fillRect(cx - w * 0.22, b - h * 0.5, w * 0.3, h * 0.3); line(g, cx - w * 0.28, b - h * 0.12, cx + w * 0.25, b - h * 0.12, '#c0c0c8', Math.max(1, s * 0.03)); break;
      case 'bottle': g.fillStyle = '#4f7a5a'; rr(g, cx - w * 0.1, b - h * 0.6, w * 0.2, h * 0.6, w * 0.06); g.fill(); g.fillRect(cx - w * 0.04, b - h * 0.85, w * 0.08, h * 0.28); break;
      case 'teacup': ell(g, cx, b - h * 0.05, w * 0.22, h * 0.06, '#f6f2ea'); g.fillStyle = '#f6f2ea'; rr(g, cx - w * 0.14, b - h * 0.4, w * 0.28, h * 0.32, w * 0.1); g.fill(); g.fillStyle = '#4a74a8'; g.fillRect(cx - w * 0.14, b - h * 0.3, w * 0.28, h * 0.05); break;
      case 'nothing': break;
      default: { const c = ['#b86b4b', '#4a74a8', '#6b8f5e', '#d4a24c'][hashN(id) % 4]; g.fillStyle = c; g.beginPath(); g.moveTo(cx - w * 0.1, b); g.quadraticCurveTo(cx - w * 0.32, b - h * 0.45, cx - w * 0.08, b - h * 0.75); g.lineTo(cx + w * 0.08, b - h * 0.75); g.quadraticCurveTo(cx + w * 0.32, b - h * 0.45, cx + w * 0.1, b); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(cx - w * 0.2, b - h * 0.42, w * 0.4, h * 0.05); }
    }
  }
  // ---- a little person, feet at (x, y)
  function figure(g, x, y, s, a) {
    const kid = a.kind === 'child' || a.kind === 'pupil', h = s * (kid ? 0.5 : a.kind === 'wheel' ? 0.56 : 0.78), bw = s * (kid ? 0.2 : 0.25);
    const left = a.hx < -0.2, back = a.hy < -0.45, sx = left ? -1 : 1;
    ell(g, x, y, bw * 0.95, bw * 0.38, 'rgba(30,25,20,.22)');
    if (a.kind === 'wheel') {
      g.strokeStyle = '#4a4f57'; g.lineWidth = Math.max(1, s * 0.05); g.beginPath(); g.arc(x - sx * bw * 0.15, y - s * 0.2, s * 0.19, 0, 7); g.stroke();
      g.fillStyle = '#4a4f57'; g.fillRect(x - bw * 0.7, y - s * 0.34, bw * 1.4, s * 0.06);
    } else {
      const sw = Math.sin(a.phase || 0) * bw * 0.3;
      g.strokeStyle = a.legs || '#3b3a40'; g.lineWidth = Math.max(1.2, bw * 0.34); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - bw * 0.22, y - h * 0.36); g.lineTo(x - bw * 0.22 + sw, y - 0.5); g.moveTo(x + bw * 0.22, y - h * 0.36); g.lineTo(x + bw * 0.22 - sw, y - 0.5); g.stroke(); g.lineCap = 'butt';
    }
    const stoop = a.kind === 'tired' ? bw * 0.25 * sx : a.kind === 'rusher' ? bw * 0.18 * sx : 0;
    const top = y - h * 0.84, bot = y - h * (a.kind === 'wheel' ? 0.42 : 0.34);
    g.fillStyle = a.coat; g.beginPath(); g.moveTo(x - bw * 0.55, bot); g.lineTo(x - bw * 0.42 + stoop, top); g.lineTo(x + bw * 0.42 + stoop, top); g.lineTo(x + bw * 0.55, bot); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + sx * bw * 0.1 - bw * 0.05, top, bw * 0.1, bot - top);
    const hx = x + stoop * 1.3, hy = top - bw * 0.42, hr = bw * (kid ? 0.5 : 0.42);
    ell(g, hx, hy, hr, hr, a.skin);
    // hair: a cap of it, or the whole head seen from behind
    g.fillStyle = a.hair; g.beginPath(); if (back) g.arc(hx, hy, hr * 1.02, 0, 7); else g.arc(hx, hy - hr * 0.1, hr * 1.02, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    const k = a.kind, lw = Math.max(1, s * 0.035);
    if (k === 'guard') { g.fillStyle = '#18213a'; g.fillRect(hx - hr * 1.1, hy - hr * 0.95, hr * 2.2, hr * 0.5); g.fillRect(hx - hr * 0.2 + sx * hr * 0.5, hy - hr * 0.6, hr * 1.1 * sx, hr * 0.22); g.fillStyle = '#c9a24a'; g.fillRect(x - bw * 0.1, top + (bot - top) * 0.25, bw * 0.2, bw * 0.2); }
    else if (k === 'guide' || k === 'teacher') { const px = x + sx * bw * 0.65; line(g, px, bot - (bot - top) * 0.3, px, hy - s * 0.42, '#333', lw); poly(g, [[px, hy - s * 0.42], [px + sx * s * 0.24, hy - s * 0.34], [px, hy - s * 0.25]], a.flag || '#e9a23b'); }
    else if (k === 'member' || k === 'pupil') { if (a.flag) { g.fillStyle = a.flag; if (k === 'pupil') { g.beginPath(); g.arc(hx, hy - hr * 0.2, hr * 1.05, Math.PI, 0); g.fill(); } else g.fillRect(x - bw * 0.15, top + (bot - top) * 0.2, bw * 0.3, bw * 0.3); } }
    else if (k === 'reader') { g.fillStyle = '#fbf8f0'; g.fillRect(x + sx * bw * 0.2 - (sx < 0 ? bw * 0.42 : 0), top + (bot - top) * 0.35, bw * 0.42, bw * 0.5); }
    else if (k === 'rusher') { g.fillStyle = '#222'; g.fillRect(x - bw * 0.2 + stoop, top + (bot - top) * 0.25, bw * 0.4, bw * 0.28); }
    else if (k === 'tired') { line(g, x + sx * bw * 0.7, y - 0.5, x + sx * bw * 0.55, top + (bot - top) * 0.5, '#6b4a2e', lw); }
    else if (k === 'student') { g.fillStyle = '#2a2a2e'; ell(g, hx + sx * hr * 0.2, hy - hr * 0.7, hr * 0.95, hr * 0.35, '#2a2a2e'); g.fillStyle = '#e7d8b8'; g.fillRect(x + sx * bw * 0.35 - (sx < 0 ? bw * 0.5 : 0), top + (bot - top) * 0.3, bw * 0.5, bw * 0.4); }
    else if (k === 'thief') { g.fillStyle = '#3a3a3e'; ell(g, hx, hy - hr * 0.6, hr * 1.15, hr * 0.42, '#3a3a3e'); g.fillRect(hx, hy - hr * 0.7, sx * hr * 1.2, hr * 0.3); }
    else if (k === 'tuesday') { ell(g, hx, hy - hr * 0.55, hr * 1.45, hr * 0.32, '#5e4a6e'); ell(g, hx, hy - hr * 0.85, hr * 0.8, hr * 0.45, '#5e4a6e'); g.fillStyle = '#3d2f2a'; g.fillRect(x - sx * bw * 0.85 - bw * 0.2, top + (bot - top) * 0.5, bw * 0.4, bw * 0.4); }
    else if (k === 'child') { /* small already */ }
  }
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('museumtraffic.css');
  const ID = 'museumtraffic', DIR = './txt/widgets/museumtraffic/';
  let LV = null, ST = null;
  const loadAll = () => (LV ? Promise.resolve() : Promise.all([K.load(DIR + 'museumtraffic-levels.js'), K.load(DIR + 'museumtraffic-story.js')]).then(() => { LV = window.__museumtrafficLevels; ST = window.__museumtrafficStory; }));
  const SPEEDS = [1, 2, 4];
  const clock = t => { const m = Math.round(600 + t / DAY * 420), h = Math.floor(m / 60); return (h > 12 ? h - 12 : h) + ':' + K.pad(m % 60); };

  function open() {
    const F = K.panel({
      id: ID, title: '🏛️ Museum Traffic', sound: true, size: [980, 740], cls: 'mt-root',
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Exhibition</span><b class="ck-v" data-v="a">…</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="b">Goals</span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="c">Moved</span><b class="ck-v" data-v="c"></b></div>
        </div>
        <button type="button" class="mt-goals" data-act="goals" aria-label="Goals"></button>
        <div class="ck-stage mt-stage"><canvas class="ck-hold" role="img" aria-label="Plan of the exhibition"></canvas></div>
        <div class="mt-tray ck-chips line" aria-label="In storage"></div>
        <div class="ck-bar mt-plan">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="turn">${K.icon('rotate')}Turn</button>
          <button class="ck-tool" data-act="store">${K.icon('down')}Store</button>
          <button class="ck-tool go" data-act="doors">${K.icon('play')}Open</button>
        </div>
        <div class="ck-bar mt-day">
          <button class="ck-tool" data-act="stop">${K.icon('left')}Plan</button>
          <button class="ck-tool" data-act="speed">${K.icon('timer')}<span>1×</span></button>
          <button class="ck-tool" data-act="heat">${K.icon('layers')}Heat</button>
          <button class="ck-tool" data-act="skip">${K.icon('next')}Skip</button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Exhibitions', run: () => levels() }, { id: 'journal', icon: 'book', title: 'Journal', run: () => journal() }],
      more: () => [
        { label: 'Settings', icon: 'sliders', run: () => settings() },
        mode === 'level' ? { label: D.state.daily[today] ? 'Daily: ' + D.state.daily[today] + ' points' : 'Daily exhibition', icon: 'calendar', run: () => startDaily() } : { label: 'Back to exhibition ' + (lvIdx + 1), icon: 'left', run: () => startLevel(lvIdx) },
        mode === 'free' ? { label: 'Share this design', icon: 'share', run: () => shareFree() } : { label: 'Free design', icon: 'palette', run: () => startFree() },
        mode === 'free' ? { label: 'Load a design code', icon: 'download', run: () => loadCode() } : null,
        mode === 'free' ? { label: 'Another plan', icon: 'home', run: () => pickPlan() } : null],
      help: `<p><b>Drag</b> pieces on the plan. Walls snap; paintings turn to face the room. Tap a piece to see where it can be seen from.</p>
        <p><b>Open</b> the doors: visitors walk by what they can see from where they stand. Landmarks pull, people block the view, everybody likes to turn right.</p>
        <p>Lead them past the <b>quiet pieces</b> without a jam. Benches rest tired feet, signs show the way, spotlights make a piece stand out.</p>
        <p>Tap a visitor to see what they see. <b>Heat</b> shows where people walked.</p>
        <p>Medals: <b>Calm</b> (a small crowd), <b>Attention</b> (time spent looking, landmarks aside), <b>Few changes</b>.</p>
        <p>Keys: arrows move the chosen piece, <kbd>R</kbd> turns, <kbd>S</kbd> stores, <kbd>Space</kbd> opens the doors, <kbd>N</kbd> picks the next piece.</p>`,
      layout, save, pause: () => { paused = true; }, resume: () => { paused = false; if (phase === 'day') L.start(); },
      close: () => { hush(); },
      back: () => { if (drag) { drag = null; draw(); return true; } if (sel >= 0 || selV >= 0) { sel = -1; selV = -1; hud(); draw(); return true; } if (phase === 'day') { stopDay(); return true; } return false; },
      keys
    });
    if (!F) return;
    const today = K.dayKey();
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { hud(); });
    const P = K.prefs(ID, { lv: 0, plans: {}, diff: 'normal', speed: 1, heat: 1, csafe: 0, sight: 1, names: 1, murmur: 1, big: 0, free: null, mode: 'level', dayPlan: null });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    const tray = F.q('.mt-tray'), goalsEl = F.q('.mt-goals'), stage = F.q('.mt-stage');
    let mode = 'level', lvIdx = 0, level = null, arr = [], undoStack = [], phase = 'plan', S = null, lastS = null, lastJ = null, acc = 0, skipping = false, paused = false;
    let sel = -1, selV = -1, drag = null, sight = null, sightKey = '', s = 30, ox = 0, oy = 0, W0 = 0, H0 = 0, freePlan = 0, bg = null, bgKey = '', phases = new Map(), story = null;
    let Wd = null;                                     // the world of the plan as it is (for the sight areas)

    // ---------------------------------------------------------------- loading
    F.root.classList.add('mt-loading');
    loadAll().then(() => {
      F.root.classList.remove('mt-loading');
      if (!F.open) return;
      const was = P.mode;
      if (was === 'free' && P.free) startFree(P.free); else if (was === 'daily' && P.dayPlan && P.dayPlan.day === today) startDaily(); else startLevel(K.clamp(P.lv | 0, 0, Math.min(LV.levels.length, D.state.at) - 1), true);
    }, () => { F.q('[data-v="a"]').textContent = '—'; K.toast('Could not load the exhibitions', 'error'); });

    // ---------------------------------------------------------------- levels
    function setLevel(lv, a) {
      level = lv; arr = a; undoStack = []; phase = 'plan'; S = null; lastS = null; lastJ = null; sel = -1; selV = -1; drag = null; sightKey = ''; bgKey = ''; Wd = null;
      F.root.classList.remove('mt-in-day');
      Game.world && (Wd = Game.world(level, arr));
      tray.hidden = false; buildTray(); layout(); hud();
    }
    function startLevel(i, resume) {
      mode = 'level'; P.set('mode', 'level');
      lvIdx = K.clamp(i, 0, LV.levels.length - 1); P.set('lv', lvIdx);
      const lv = LV.levels[lvIdx];
      setLevel(lv, Game.cleanArr(lv, (P.plans || {})[lv.id]));
      lv.pieces.forEach(p => { if (!D.state.cat[p.id] && ST.captions[p.id]) D.state.cat[p.id] = 1; }); D.save();
      F.unsheet();
      const intro = lv.intro && ST.beats[lv.intro];
      if (intro && !D.state.read[lv.intro]) tell(lv.intro, () => coachFor());
      else coachFor();
    }
    function coachFor() {
      if (mode !== 'level') return;
      const c = level.coach;
      if (!c) { F.coach.done(); return; }
      if (phase === 'plan' && !Game.changes(level, arr)) F.coach(c[0], 'mt' + level.id + 'a');
      else if (phase === 'plan') F.coach(c[1] || 'Tap Open to let the visitors in', 'mt' + level.id + 'b');
    }
    function savePlan() {
      if (mode === 'level') { const o = Object.assign({}, P.plans); o[level.id] = arr.map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r })); P.set('plans', o); }
      else if (mode === 'free') P.set('free', Game.encode(freePlan, arr));
      else if (mode === 'daily') P.set('dayPlan', { day: today, arr: arr.map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r })) });
    }
    function save() { if (level) savePlan(); D.flush && D.flush(); }

    // ---------------------------------------------------------------- the daily and the free design
    function startDaily() {
      mode = 'daily'; P.set('mode', 'daily');
      const lv = Game.dailyOf(LV.levels.slice(0, Math.max(6, D.state.at)), today);
      lv.goals = [{ t: 'crowd', max: 99 }]; lv.intro = null; lv.coach = null;
      const kept = P.dayPlan && P.dayPlan.day === today ? P.dayPlan.arr : null;
      setLevel(lv, Game.cleanArr(lv, kept)); F.unsheet(); F.coach.done();
      F.flash('Daily: as many points as you can', 1800, 0.35);
    }
    function freeLevel(plan, list) {
      const pl = LV.free[K.clamp(plan, 0, LV.free.length - 1)];
      return { id: 'free', name: pl.name, map: pl.map, rooms: pl.rooms, pieces: list.map(q => ({ id: q.id, k: q.k, at: q.x >= 0 ? [q.x, q.y, q.r] : null, art: ART[Game.KLIST.indexOf(q.k) % ART.length], obj: OBJS[hashN(q.id) % OBJS.length] })), visitors: pl.visitors, goals: [], free: true };
    }
    const ART = ['land', 'sea', 'portrait', 'still', 'abstract', 'city', 'flowers', 'river', 'night', 'snow'], OBJS = ['pot', 'clock', 'shell', 'coins', 'letter', 'model', 'teacup', 'compass'];
    function startFree(code) {
      mode = 'free'; P.set('mode', 'free');
      const d = code ? Game.decode(code) : null;
      freePlan = d ? K.clamp(d.plan, 0, LV.free.length - 1) : 0;
      const list = d ? d.arr : [];
      const lv = freeLevel(freePlan, list);
      const a = Game.startArr(lv);
      a.forEach((q, i) => { if (q.x >= 0 && Game.fits(lv, a, i, q.x, q.y, q.r)) { q.x = -1; q.y = -1; } });   // a code from elsewhere: what does not fit is left out
      setLevel(lv, a.filter(q => q.x >= 0)); level.pieces = level.pieces.filter(p => arr.some(q => q.id === p.id)); Wd = Game.world(level, arr);
      F.unsheet(); F.coach.done(); savePlan(); buildTray(); hud();
    }
    function pickPlan() {
      const s2 = F.sheet({ title: 'Plans', html: '<div class="ck-list">' + LV.free.map((p, i) => `<button class="ck-row" data-plan="${i}"><span class="main">${K.esc(p.name)}</span><span class="sub">${K.esc(p.size)}</span></button>`).join('') + '</div>' });
      s2.body.addEventListener('click', e => { const b = e.target.closest('[data-plan]'); if (!b) return; freePlan = +b.dataset.plan; const lv = freeLevel(freePlan, []); setLevel(lv, []); level.pieces = []; savePlan(); s2.close(); });
    }
    function shareFree() {
      const code = Game.encode(freePlan, arr);
      F.sheet({ title: 'Share this design', html: `<p class="ck-p">Anyone with this code can open your arrangement.</p><div class="mt-code">${K.esc(code)}</div>`, buttons: [{ label: 'Copy', icon: 'copy', run: () => { K.copy(code); return false; } }, { label: 'Share', icon: 'share', go: true, run: () => { K.share({ title: 'Museum Traffic', text: code }); return false; } }] });
    }
    function loadCode() {
      const s2 = F.sheet({ title: 'Load a design code', html: '<input class="ck-in" data-code placeholder="MT1.…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Design code">', buttons: [{ label: 'Load', go: true, run: sh => { const v = sh.q('[data-code]').value, d = Game.decode(v); if (!d) { K.toast('That code does not look right', 'error'); return false; } startFree(v); return true; } }] });
      const inp = s2.q('[data-code]'); if (!F.touch) inp.focus();
    }

    // ---------------------------------------------------------------- the tray: what is in storage (and, free, what can be added)
    function buildTray() {
      tray.innerHTML = '';
      const items = [];
      if (mode === 'free') Game.KLIST.forEach(k => items.push({ k, add: true, name: KINDS[k].name }));
      else arr.forEach((q, i) => { if (q.x < 0) items.push({ i, k: q.k, name: Game.pieceName(level, q.id) }); });
      tray.hidden = !items.length || phase !== 'plan';
      items.forEach(it => {
        const b = K.el('button', { type: 'button', class: 'ck-chip mt-chip', 'data-i': it.i == null ? '' : it.i, 'data-k': it.k, title: it.name });
        const cv = K.el('canvas', { width: 64, height: 64, 'aria-hidden': 'true' }); cv.style.width = cv.style.height = '32px';
        b.append(cv, K.el('span', {}, it.name)); tray.append(b);
        thumb(cv, it.k, it.i == null ? { id: 'n-' + it.k, k: it.k } : level.pieces[it.i]);
      });
      F.later(() => layout(), 0);
    }
    function thumb(cv, k, lp) {
      const g = cv.getContext('2d'), d = KINDS[k], col = K.colors(); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 32, 32);
      const o = { id: lp.id, k, r: 0, x: 0, y: 0 };
      if (d.on === 'wall') { const w = d.w > 1 ? 28 : 20; framed(g, 16 - w / 2, 7, w, 18, o, lp || {}); return; }
      if (k === 'lamp') { ell(g, 16, 24, 11, 5, 'rgba(255,214,120,.55)'); g.fillStyle = '#2c2c2c'; g.fillRect(12, 4, 8, 6); poly(g, [[12, 10], [20, 10], [24, 18], [8, 18]], 'rgba(255,230,160,.5)'); return; }
      const [w, h] = Game.dims(k, 0), sc = Math.min(26 / w, 26 / (h * KY + 1.3));
      piece(g, o, lp || {}, 16 - w * sc / 2, 30 - h * sc * KY - 2, w * sc, h * sc * KY, sc, col, false);
    }

    // ---------------------------------------------------------------- the look of the top lines
    function hud() {
      if (!level) return;
      const a = F.q('[data-v="a"]'), b = F.q('[data-v="b"]'), c = F.q('[data-v="c"]');
      if (phase === 'day' && S) {
        F.q('[data-k="a"]').textContent = 'Time'; a.textContent = clock(S.t);
        F.q('[data-k="b"]').textContent = 'Inside'; b.textContent = S.m.inside + ' of ' + S.queue.length;
        F.q('[data-k="c"]').textContent = 'Crowd'; c.textContent = S.m.crowd.toFixed(1);
      } else {
        F.q('[data-k="a"]').textContent = mode === 'daily' ? 'Daily' : mode === 'free' ? 'Free design' : 'Exhibition';
        a.textContent = mode === 'level' ? (level.ch + '.' + level.no) : mode === 'daily' ? (D.state.daily[today] ? D.state.daily[today] + ' best' : 'today') : K.plural(arr.length, 'piece');
        F.q('[data-k="b"]').textContent = mode === 'level' ? 'Goals' : 'Last day';
        b.textContent = lastJ ? (mode === 'level' ? lastJ.goals.filter(x => x.ok).length + ' of ' + lastJ.goals.length : (lastJ.points != null ? lastJ.points + ' pts' : '—')) : (mode === 'level' ? String(level.goals.length) : '—');
        F.q('[data-k="c"]').textContent = 'Moved';
        c.textContent = mode === 'level' ? Game.changes(level, arr) + ' · par ' + (level.par || 3) : String(Game.changes(level, arr));
      }
      goals();
      F.q('[data-act="undo"]').disabled = !undoStack.length;
      const movable = sel >= 0 && !(level.pieces[sel] && level.pieces[sel].fixed);
      F.q('[data-act="turn"]').disabled = !movable || !canTurn(sel);
      F.q('[data-act="store"]').disabled = !movable || (mode === 'level' && !level.pieces[sel].store && !level.pieces[sel].free);
      F.q('[data-act="speed"] span').textContent = (P.speed || 1) + '×';
      F.q('[data-act="heat"]').setAttribute('aria-pressed', P.heat ? 'true' : 'false');
      C.el.setAttribute('aria-label', describe());
    }
    function goals() {
      if (!level) return;
      const j = phase === 'day' && S ? Game.judge(S, arr, P.diff) : lastJ;
      const list = j ? j.goals : level.goals.map(gl => ({ label: goalLabel(gl), value: '', ok: null }));
      if (mode !== 'level') { goalsEl.innerHTML = '<span class="mt-g">' + K.icon('star') + (phase === 'day' && S ? 'Points ' + Game.score(S) : lastJ && lastJ.points != null ? 'Last day ' + lastJ.points + ' points' : 'Open the doors and see') + '</span>'; return; }
      goalsEl.innerHTML = list.map(x => `<span class="mt-g${x.ok === true ? ' ok' : x.ok === false ? ' no' : ''}">${x.ok === true ? K.icon('check') : x.ok === false ? K.icon('x') : K.icon('target')}<span>${K.esc(short(x.label))}${x.value ? ' <b>' + K.esc(x.value) + '</b>' : ''}</span></span>`).join('');
    }
    const short = t => t.replace(/^Café visits \d+$/, 'Café visits').replace(/^Mrs. Szabo gets her quiet minute$/, 'Mrs. Szabo’s minute').replace(/ seen by \d+$/, ' seen').replace(/^Crowd at most (\S+)$/, 'Crowd ≤ $1').replace(/: walked around by \d+$/, ' walked around').replace(/ quiet: noise at most (\S+)$/, ' quiet ≤ $1').replace(/^No wheelchair turned back$/, 'Wheelchairs through');
    function goalLabel(gl) {
      const S0 = { level, Wd: Wd || Game.world(level, arr), m: { crowd: 0, lost: 0, turned: 0, stolen: 0, cafe: 0, tuesday: 0, look: 0 }, ag: [], noisePeak: new Float32Array(99) };
      const j = Game.judge(S0, arr, P.diff); const k = level.goals.indexOf(gl); return j.goals[k] ? j.goals[k].label : gl.t;
    }
    function describe() {
      const parts = [level.name + '.'];
      arr.forEach((q, i) => { if (q.x >= 0 && KINDS[q.k].cat !== 'fur') parts.push(Game.pieceName(level, q.id) + ' at column ' + (q.x + 1) + ', row ' + (q.y + 1)); });
      return parts.join(' ');
    }
    function canTurn(i) { const q = arr[i]; if (!q || q.x < 0) return false; const d = KINDS[q.k]; if (d.on === 'wall') return Game.faces(Game.grid(level), q.x, q.y).length > 1 || turnTo(i) !== q.r; return d.rot === 2 || d.rot === 4; }
    // the next way the piece can face where it stands (a corner wall piece can face either room)
    function turnTo(i) { const q = arr[i], d = KINDS[q.k], n = d.on === 'wall' ? 4 : d.rot || 1; for (let k = 1; k < n; k++) { const r = (q.r + k) % n; if (!Game.fits(level, arr, i, q.x, q.y, r)) return r; } return q.r; }

    // ---------------------------------------------------------------- changing the plan
    function snapshot() { undoStack.push(JSON.stringify(arr)); if (undoStack.length > 80) undoStack.shift(); }
    function changed() {
      lastJ = null; lastS = null; Wd = Game.world(level, arr); sightKey = '';
      savePlan(); hud(); draw();
      if (mode === 'level' && level.coach) F.coach.done(), coachFor();
    }
    const acts = {
      undo() { if (!undoStack.length || phase === 'day') return; const prev = JSON.parse(undoStack.pop()); if (mode === 'free') { level.pieces = level.pieces.filter(p => prev.some(q => q.id === p.id)); prev.forEach(q => { if (!level.pieces.some(p => p.id === q.id)) level.pieces.push({ id: q.id, k: q.k, at: null, art: ART[Game.KLIST.indexOf(q.k) % ART.length], obj: OBJS[hashN(q.id) % OBJS.length] }); }); } arr = prev; sel = -1; F.play('slide'); buildTray(); changed(); },
      turn() { if (sel < 0 || phase !== 'plan' || !canTurn(sel)) return; const r = turnTo(sel); if (r === arr[sel].r) { F.play('bad'); return; } snapshot(); arr[sel].r = r; F.play('flip'); changed(); },
      store() {
        if (sel < 0 || phase !== 'plan') return; const lp = level.pieces[sel]; if (lp.fixed || (mode === 'level' && !lp.store && !lp.free)) return;
        snapshot();
        if (mode === 'free') { arr.splice(sel, 1); level.pieces.splice(sel, 1); } else { arr[sel].x = arr[sel].y = -1; }
        sel = -1; F.play('put'); buildTray(); changed();
      },
      doors() { startDay(); },
      stop() { stopDay(); },
      speed() { const i = (SPEEDS.indexOf(P.speed || 1) + 1) % SPEEDS.length; P.set('speed', SPEEDS[i]); F.play('tap'); hud(); },
      heat() { P.set('heat', P.heat ? 0 : 1); F.play('tap'); hud(); draw(); },
      skip() { if (phase === 'day') { skipping = true; F.root.classList.add('mt-skipping'); L.start(); } },
      goals() { goalSheet(); }
    };
    F.acts(acts);

    // ---------------------------------------------------------------- the view
    function layout() {
      if (!level) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const g = Game.grid(level); W0 = g.W; H0 = g.H;
      s = Math.max(8, Math.min((w - 14) / g.W, (h - 12) / (g.H * KY + HW + 0.15)));
      ox = Math.round((w - g.W * s) / 2); oy = Math.round((h - (g.H * KY + HW) * s) / 2 + HW * s);
      bgKey = ''; draw();
    }
    const sx = x => ox + x * s, sy = y => oy + y * s * KY;
    const toCell = (px, py) => [(px - ox) / s, (py - oy) / (s * KY)];

    // the floor, the shadows of the walls: once for each size and theme
    function background(col) {
      const key = level.id + ':' + C.w + 'x' + C.h + ':' + s + ':' + col.dark + ':' + (level.free ? freePlan : '');
      if (bg && bgKey === key) return bg;
      const dpr = Math.min(3, window.devicePixelRatio || 1), c = bg || document.createElement('canvas');
      c.width = Math.round(C.w * dpr); c.height = Math.round(C.h * dpr);
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, C.w, C.h);
      const G0 = Game.grid(level), W = G0.W;
      // the board the model stands on
      let x0 = W, y0 = G0.H, x1 = 0, y1 = 0;
      for (let c2 = 0; c2 < G0.N; c2++) if (G0.t[c2]) { const x = c2 % W, y = (c2 / W) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const bx = sx(x0) - s * 0.3, by = sy(y0) - s * HW - s * 0.25, bw = (x1 - x0 + 1) * s + s * 0.6, bh = sy(y1 + 1) - by + s * 0.3;
      // the table under it, lit from above the model
      const lg = g.createRadialGradient(bx + bw / 2, by + bh / 2, Math.min(bw, bh) * 0.3, bx + bw / 2, by + bh / 2, Math.max(C.w, C.h) * 0.75);
      lg.addColorStop(0, col.dark ? '#3d3a35' : '#f0eadf'); lg.addColorStop(1, col.dark ? '#262420' : '#ddd3c0');
      g.fillStyle = lg; rr(g, 0, 0, C.w, C.h, 10); g.fill();
      g.fillStyle = col.dark ? 'rgba(0,0,0,.35)' : 'rgba(60,50,40,.16)'; rr(g, bx + 3, by + 5, bw, bh, 6); g.fill();
      g.fillStyle = col.dark ? '#b3ab9b' : '#cbc3b3'; rr(g, bx, by, bw, bh, 6); g.fill();
      g.fillStyle = col.dark ? '#988f7e' : '#b2a995'; g.fillRect(bx + 4, by + bh - 4, bw - 8, 4);
      // floors
      for (let c2 = 0; c2 < G0.N; c2++) {
        const t = G0.t[c2]; if (t !== 1 && !(t >= 4 && t <= 6)) continue;
        const x = c2 % W, y = (c2 / W) | 0, m = G0.cafe.includes(c2) ? 'c' : G0.mat[c2], f = FLOOR[m] || FLOOR['.'];
        g.fillStyle = f[0]; g.fillRect(sx(x), sy(y), s + 0.6, s * KY + 0.6);
        g.strokeStyle = f[1]; g.lineWidth = 0.7;
        if (m === '.') { for (let k = 1; k < 3; k++) line(g, sx(x), sy(y) + s * KY * k / 3, sx(x) + s, sy(y) + s * KY * k / 3, f[1], 0.6); line(g, sx(x) + s * ((x * 7 + y * 3) % 5) / 5, sy(y), sx(x) + s * ((x * 7 + y * 3) % 5) / 5, sy(y) + s * KY / 3, f[1], 0.6); }
        else if (m === ',' || m === '-' || m === 'c') { g.strokeRect(sx(x) + 0.35, sy(y) + 0.35, s - 0.7, s * KY - 0.7); if (m === '-' && (x + y) % 2) { g.fillStyle = f[1]; g.fillRect(sx(x), sy(y), s, s * KY); } }
        else if (m === ':') { const r2 = K.rng('tz' + c2); for (let k = 0; k < 4; k++) { g.fillStyle = r2() < 0.5 ? '#c9bfae' : '#b5c0bd'; g.fillRect(sx(x) + r2() * s, sy(y) + r2() * s * KY, 1.4, 1.4); } }
        else if (m === ';') { g.strokeStyle = 'rgba(120,60,50,.18)'; g.strokeRect(sx(x) + 2, sy(y) + 2, s - 4, s * KY - 4); }
        if (t === 4 || t === 6) { g.fillStyle = '#9b8466'; g.fillRect(sx(x) + s * 0.12, sy(y) + s * KY * 0.15, s * 0.76, s * KY * 0.7); }
      }
      // around each band, the floor of the room it faces
      for (let c2 = 0; c2 < G0.N; c2++) {
        const t = G0.t[c2]; if (t !== 2 && t !== 7 && t !== 3) continue;
        const x = c2 % W, y = (c2 / W) | 0, fm = (dx, dy) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= G0.H) return null; const q = Y * W + X, tt = G0.t[q]; return tt === 1 || (tt >= 4 && tt <= 6) ? (G0.cafe.includes(q) ? 'c' : G0.mat[q]) : null; };
        if (t === 3) { const m = fm(0, 1) || fm(0, -1) || fm(1, 0) || fm(-1, 0) || '.'; g.fillStyle = (FLOOR[m] || FLOOR['.'])[0]; g.fillRect(sx(x), sy(y), s + 0.6, s * KY + 0.6); continue; }
        const b = bandOf(G0, c2), side = (m, x0, y0, x1, y1) => { if (!m || x1 <= x0 || y1 <= y0) return; g.fillStyle = (FLOOR[m] || FLOOR['.'])[0]; g.fillRect(sx(x0), sy(y0), (x1 - x0) * s + 0.6, (y1 - y0) * s * KY + 0.6); };
        side(fm(0, -1), x, y, x + 1, b.by0); side(fm(0, 1), x, b.by1, x + 1, y + 1); side(fm(-1, 0), x, y, b.bx0, y + 1); side(fm(1, 0), b.bx1, y, x + 1, y + 1);
      }
      // the café: little round tables
      const seen = new Set();
      G0.cafe.forEach(c2 => { const x = c2 % W, y = (c2 / W) | 0; if ((x + y) % 2 || seen.has(c2)) return; seen.add(c2); ell(g, sx(x + 0.5), sy(y + 0.62), s * 0.22, s * 0.12, 'rgba(60,40,20,.12)'); ell(g, sx(x + 0.5), sy(y + 0.5), s * 0.2, s * 0.13, '#fbf8f2'); ell(g, sx(x + 0.5) - s * 0.06, sy(y + 0.48), s * 0.05, s * 0.035, '#8a5a3a'); });
      if (G0.cafe.length) { const c2 = G0.cafe[0]; g.fillStyle = 'rgba(90,60,30,.55)'; g.font = '600 ' + Math.max(10, Math.round(s * 0.34)) + 'px ' + col.font; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('CAFÉ', sx(c2 % W) + 3, sy((c2 / W) | 0) + 2); }
      // soft shadows: drawn small, then enlarged
      const lo = document.createElement('canvas'), q = 4; lo.width = Math.ceil(C.w / q); lo.height = Math.ceil(C.h / q);
      const l = lo.getContext('2d'); l.scale(1 / q, 1 / q); l.fillStyle = 'rgba(70,55,40,.30)';
      for (let c2 = 0; c2 < G0.N; c2++) { const t = G0.t[c2]; if (t === 3) { const x = c2 % W, y = (c2 / W) | 0; l.fillRect(sx(x) + s * 0.4, sy(y) + s * KY * 0.4, s * 0.7, s * KY * 0.7); } else if (t === 2 || t === 7) bandOf(G0, c2).rects.forEach(r => l.fillRect(sx(r[0]) + s * 0.16, sy(r[1]) + s * KY * 0.1, (r[2] - r[0]) * s + s * 0.12, (r[3] - r[1]) * s * KY + s * 0.14)); }
      g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 0.9; g.drawImage(lo, 0, 0, lo.width * q, lo.height * q); g.restore();
      bg = c; bgKey = key;
      return c;
    }

    // the heat of the last day: a quiet ink, or a color-safe scale
    const RAMP = [[[110, 140, 190, 0], [90, 110, 190, 0.22], [120, 70, 170, 0.4], [196, 64, 96, 0.55], [214, 120, 60, 0.62]], [[13, 8, 135, 0], [70, 3, 159, 0.3], [156, 23, 158, 0.42], [237, 121, 83, 0.55], [240, 249, 33, 0.65]]];
    let heatC = null;
    function heatImage(src) {
      const G0 = Game.grid(level), W = G0.W, H = G0.H, R = RAMP[P.csafe ? 1 : 0];
      if (!heatC) heatC = document.createElement('canvas');
      heatC.width = W; heatC.height = H;
      const g = heatC.getContext('2d'), im = g.createImageData(W, H); let mx = 0;
      for (let c = 0; c < G0.N; c++) mx = Math.max(mx, src.heat[c]);
      for (let c = 0; c < G0.N; c++) {
        const v = mx ? Math.sqrt(src.heat[c] / mx) : 0, f = Math.min(3.999, v * 4), i = Math.floor(f), t = f - i, a = R[i], b = R[i + 1];
        im.data[c * 4] = a[0] + (b[0] - a[0]) * t; im.data[c * 4 + 1] = a[1] + (b[1] - a[1]) * t; im.data[c * 4 + 2] = a[2] + (b[2] - a[2]) * t; im.data[c * 4 + 3] = 255 * (a[3] + (b[3] - a[3]) * t) * (Wd && Wd.walk[c] ? 1 : 0.4);
      }
      g.putImageData(im, 0, 0);
      return heatC;
    }

    // where a piece can be seen from (people aside)
    function sightOf(i, x, y, r) {
      const key = i + ':' + x + ':' + y + ':' + r + ':' + level.id;
      if (key === sightKey) return sight;
      const a2 = arr.map(q => Object.assign({}, q)); a2[i].x = x; a2[i].y = y; a2[i].r = r;
      const w2 = Game.world(level, a2), o = w2.P.find(p => p.j === i), G0 = Game.grid(level), out = new Float32Array(G0.N);
      if (o && o.seenCat) for (let c = 0; c < G0.N; c++) { if (!w2.walk[c]) continue; const v = Game.sees({ Wd: w2, occ: null }, { x: c % G0.W + 0.5, y: ((c / G0.W) | 0) + 0.5, T: TYPES.walker }, o); out[c] = v; }
      else if (o && o.k === 'guard') for (let c = 0; c < G0.N; c++) out[c] = w2.guardSee[c] ? 0.8 : 0;
      else if (o && o.k === 'lamp') for (let c = 0; c < G0.N; c++) { const dx = c % G0.W - x, dy = ((c / G0.W) | 0) - y; out[c] = dx * dx + dy * dy <= 6.3 && w2.walk[c] ? 0.7 : 0; }
      sight = out; sightKey = key;
      return out;
    }

    // ---------------------------------------------------------------- drawing
    function draw() {
      if (!level || !s) return;
      const g = C.clear(), col = K.colors(), G0 = Game.grid(level), W = G0.W, now = performance.now();
      g.fillStyle = col.dark ? '#1d2124' : '#dcdfdc'; g.fillRect(0, 0, C.w, C.h);
      g.drawImage(background(col), 0, 0, C.w, C.h);
      const world2 = phase === 'day' && S ? S.Wd : Wd;
      // spotlights' pools of light
      arr.forEach(q => { if (q.x < 0 || q.k !== 'lamp') return; const X = sx(q.x + 0.5), Y = sy(q.y + 0.5), gr = g.createRadialGradient(X, Y, 0, X, Y, s * 1.9); gr.addColorStop(0, 'rgba(255,226,150,.55)'); gr.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, s * 1.9, s * 1.9 * KY, 0, 0, 7); g.fill(); });
      // heat
      const hs = phase === 'day' ? S : lastS;
      if (P.heat && hs) { g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = phase === 'day' ? 0.75 : 1; g.drawImage(heatImage(hs), sx(0), sy(0), W * s, G0.H * s * KY); g.restore(); }
      // where the chosen or carried piece is seen from
      const si = drag ? drag.i : sel;
      if (si >= 0 && phase !== 'day' && (drag || P.sight)) {
        const q = drag ? drag.at : arr[si];
        if (q && q.x >= 0) {
          const v = sightOf(si, q.x, q.y, q.r);
          g.fillStyle = drag && !drag.ok ? 'rgba(200,70,60,.16)' : 'rgba(40,150,140,.2)';
          for (let c = 0; c < G0.N; c++) if (v[c] > 0.12) { const x = c % W, y = (c / W) | 0; g.globalAlpha = Math.min(1, 0.35 + v[c]); g.fillRect(sx(x) + 1, sy(y) + 1, s - 2, s * KY - 2); }
          g.globalAlpha = 1;
          g.strokeStyle = 'rgba(25,120,112,.7)'; g.lineWidth = 1; g.setLineDash([3, 3]);
          for (let c = 0; c < G0.N; c++) if (v[c] > 0.12) { const x = c % W, y = (c / W) | 0; if (x + 1 >= W || !(v[c + 1] > 0.12)) line(g, sx(x + 1), sy(y), sx(x + 1), sy(y + 1), 'rgba(25,120,112,.7)', 1); if (x === 0 || !(v[c - 1] > 0.12)) line(g, sx(x), sy(y), sx(x), sy(y + 1), 'rgba(25,120,112,.7)', 1); if (y + 1 >= G0.H || !(v[c + W] > 0.12)) line(g, sx(x), sy(y + 1), sx(x + 1), sy(y + 1), 'rgba(25,120,112,.7)', 1); if (y === 0 || !(v[c - W] > 0.12)) line(g, sx(x), sy(y), sx(x + 1), sy(y), 'rgba(25,120,112,.7)', 1); }
          g.setLineDash([]);
        }
      }
      // where the crowd was worst
      if (phase !== 'day' && lastS && lastJ && lastJ.goals.some(x => x.t === 'crowd' && !x.ok) && lastS.m.crowdAt >= 0) {
        const c = lastS.m.crowdAt, x = c % W + 1, y = ((c / W) | 0) + 1, beat = K.still() ? 1 : 0.7 + 0.3 * Math.sin(now / 240);
        g.strokeStyle = 'rgba(200,50,50,' + 0.8 * beat + ')'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(sx(x), sy(y), s * 1.15, s * 1.15 * KY, 0, 0, 7); g.stroke();
      }
      // walls, pieces and people, from the back to the front
      const list = [];
      for (let c = 0; c < G0.N; c++) { const t = G0.t[c]; if (t === 2 || t === 3 || t === 7) list.push({ k: ((c / W) | 0) + 1, w: c }); }
      arr.forEach((q, i) => {
        if (q.x < 0 || (drag && drag.i === i) || q.k === 'lamp') return;
        const d = KINDS[q.k], cs = Game.cellsOf(G0, q.k, q.x, q.y, q.r); if (!cs) return;
        const gone = S && S.Wd.P.find(o => o.j === i && o.gone);
        list.push({ k: Math.max(...cs.map(c => (c / W) | 0)) + 1 + (d.on === 'wall' ? 0.0005 : 0.001), p: i, gone });
      });
      if (drag && drag.at.x >= 0) list.push({ k: 1e6, p: drag.i, ghost: true });
      const ag = phase === 'day' && S ? S.ag : [];
      const alpha = phase === 'day' && S ? Math.min(1, acc / DT) : 1;
      ag.forEach((v, i) => { if (!v.gone) { const y = v.py + (v.y - v.py) * alpha; list.push({ k: y + 0.02, v: i }); } });
      list.sort((a, b) => a.k - b.k);
      list.forEach(it => { if (it.w != null) wall(g, it.w, G0, col); else if (it.p != null) drawPiece(g, it.p, col, it.ghost, it.gone); else visitor(g, ag[it.v], alpha, col); });
      // the doors: a plate over each
      g.font = '700 ' + Math.max(12, Math.round(s * 0.3)) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle';
      G0.ins.concat(G0.outs).forEach((c, k, all) => { if (all.indexOf(c) !== k) return; const x = c % W, y = (c / W) | 0, out = G0.outs.includes(c), both = out && G0.ins.includes(c), t = both ? 'IN · OUT' : out ? 'EXIT' : 'IN', w = Math.max(s * 0.95, g.measureText(t).width + 8), X = sx(x + 0.5), Y = sy(y) - s * HW * 0.55; rr(g, X - w / 2, Y - 9, w, 18, 3); g.fillStyle = out ? '#2f7d4f' : '#3a3f47'; g.fill(); g.fillStyle = '#fff'; g.fillText(t, X, Y + 0.5); });
      // spotlights hang above it all
      arr.forEach((q, i) => { if (q.x < 0 || q.k !== 'lamp' || (drag && drag.i === i)) return; lampFix(g, sx(q.x + 0.5), sy(q.y + 0.5) - s * HW * 1.25, i === sel); });
      if (drag && drag.at.x >= 0 && KINDS[arr[drag.i].k].on === 'ceil') lampFix(g, sx(drag.at.x + 0.5), sy(drag.at.y + 0.5) - s * HW * 1.25, true);
      // the chosen piece: its name; the chosen visitor: what they see
      if (sel >= 0 && arr[sel] && arr[sel].x >= 0 && !drag) tag(g, sel, col);
      if (selV >= 0 && S && S.ag[selV] && !S.ag[selV].gone) gaze(g, S.ag[selV], alpha, col);
      else if (phase === 'day' && S && P.names && (P.speed || 1) <= 2) bubbles(g, alpha, col);
      if (drag && drag.why && drag.at.x >= 0) { g.font = '600 12px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'bottom'; const t = WHY[drag.why] || ''; if (t) label(g, drag.px, drag.py - 30, t, '#a33', '#fff'); }
    }
    const WHY = { wall: 'Paintings go on walls', facing: 'Needs a wall facing the room', floor: 'Needs floor', door: 'Keep the doorways free', blocks: 'That would block the way out', taken: 'Something is there', cafe: 'Not in the café', outside: '' };
    function label(g, x, y, text, bgc, fg) { const w = g.measureText(text).width + 12; rr(g, x - w / 2, y - 18, w, 19, 6); g.fillStyle = bgc; g.fill(); g.fillStyle = fg; g.fillText(text, x, y - 3); }
    // Walls are thin bands that hug the floor; the grid cell around a band shows floor or the board
    const BT = 0.3, bandCache = new Map();
    function bandOf(G0, c) {
      const key = G0.W + ':' + G0.H + ':' + c + ':' + level.id;
      if (bandCache.has(key)) return bandCache.get(key);
      const W = G0.W, H = G0.H, x = c % W, y = (c / W) | 0;
      const at = (dx, dy) => { const X = x + dx, Y = y + dy; return X < 0 || Y < 0 || X >= W || Y >= H ? 0 : G0.t[Y * W + X]; };
      const fl = q => q === 1 || (q >= 4 && q <= 6), wl = q => q === 2 || q === 7;
      const pos = (a2, b2, da, db) => (a2 && !b2 ? 0 : b2 && !a2 ? 2 : a2 && b2 ? 1 : da && !db ? 0 : db && !da ? 2 : 1);
      const px = pos(fl(at(-1, 0)), fl(at(1, 0)), fl(at(-1, -1)) || fl(at(-1, 1)), fl(at(1, -1)) || fl(at(1, 1)));
      const py = pos(fl(at(0, -1)), fl(at(0, 1)), fl(at(-1, -1)) || fl(at(1, -1)), fl(at(-1, 1)) || fl(at(1, 1)));
      const off = [0, 0.5 - BT / 2, 1 - BT], bx0 = x + off[px], by0 = y + off[py], bx1 = bx0 + BT, by1 = by0 + BT;
      const wW = wl(at(-1, 0)), wE = wl(at(1, 0)), wN = wl(at(0, -1)), wS = wl(at(0, 1)), rects = [];
      if (wW || wE || (!wN && !wS)) rects.push([wW ? x : bx0, by0, wE ? x + 1 : bx1, by1]);
      if (wN || wS) rects.push([bx0, wN ? y : by0, bx1, wS ? y + 1 : by1]);
      const o = { bx0, bx1, by0, by1, rects };
      bandCache.set(key, o);
      return o;
    }
    function wall(g, c, G0, col) {
      const W = G0.W, x = c % W, y = (c / W) | 0, X = sx(x), Y = sy(y), t = G0.t[c], hw = s * HW;
      if (t === 3) {                                   // a column
        g.fillStyle = '#e4ded1'; g.fillRect(X + s * 0.22, Y + s * KY * 0.5 - hw, s * 0.56, hw); ell(g, X + s / 2, Y + s * KY * 0.5, s * 0.28, s * 0.28 * KY * 0.6, '#e4ded1');
        ell(g, X + s / 2, Y + s * KY * 0.5 - hw, s * 0.28, s * 0.28 * KY * 0.6, '#fdfcf9'); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(X + s * 0.56, Y + s * KY * 0.5 - hw, s * 0.2, hw);
        return;
      }
      const b = bandOf(G0, c);
      b.rects.forEach(r => {
        const X0 = sx(r[0]), X1 = sx(r[2]), Y0 = sy(r[1]), Y1 = sy(r[3]);
        g.fillStyle = '#e2dccf'; g.fillRect(X0, Y1 - hw, X1 - X0 + 0.4, hw);
        if (t === 7 && r[2] - r[0] > 0.6) { g.fillStyle = '#b5d0dd'; g.fillRect(X0 + s * 0.12, Y1 - hw * 0.82, X1 - X0 - s * 0.24, hw * 0.5); }
        g.fillStyle = '#fdfcf9'; g.fillRect(X0, Y0 - hw, X1 - X0 + 0.4, Y1 - Y0 + 0.4);
        if (t === 7) { g.fillStyle = '#c3d9e3'; g.fillRect(X0 + 1, Y0 - hw + (Y1 - Y0) * 0.35, X1 - X0 - 2, Math.max(1, (Y1 - Y0) * 0.3)); }
        line(g, X0, Y1 - hw, X1, Y1 - hw, 'rgba(130,115,90,.55)', 0.7);
      });
    }
    function lampFix(g, X, Y, on) {
      g.fillStyle = 'rgba(255,226,150,.18)'; poly(g, [[X - s * 0.08, Y + s * 0.12], [X + s * 0.08, Y + s * 0.12], [X + s * 0.45, Y + s * HW * 1.2], [X - s * 0.45, Y + s * HW * 1.2]], 'rgba(255,226,150,.2)');
      g.fillStyle = on ? '#b07a12' : '#2b2b2b'; rr(g, X - s * 0.12, Y - s * 0.06, s * 0.24, s * 0.2, s * 0.05); g.fill();
      line(g, X, Y - s * 0.06, X, Y - s * 0.22, '#2b2b2b', 1);
    }
    function drawPiece(g, i, col, ghost, gone) {
      const q = ghost ? drag.at : arr[i], lp = level.pieces[i] || {}, d = KINDS[q.k], G0 = Game.grid(level);
      if (ghost) g.globalAlpha = drag.ok ? 0.88 : 0.45;
      const o = { id: q.id, k: q.k, r: q.r, x: q.x, y: q.y };
      if (gone) { g.globalAlpha = 0.25; }
      if (d.on === 'wall') {
        const R = wallRect(q); if (!R) { g.globalAlpha = 1; return; }
        if (q.k === 'tapestry') tapestry(g, R.x, R.y, R.w, R.h, o); else if (q.k === 'wallclock') wallclock(g, R.x + R.w / 2, R.y + R.h / 2, Math.min(R.w, R.h) * 0.45); else framed(g, R.x, R.y, R.w, R.h, o, lp);
        if (R.f !== 0) { const f = DIRS[R.f], mx = R.tx, my = R.ty, k2 = s * 0.11; poly(g, [[mx + f[0] * k2 * 1.2, my + f[1] * k2], [mx - f[1] * k2 + f[0] * -k2 * 0.2, my - f[0] * k2], [mx + f[1] * k2 + f[0] * -k2 * 0.2, my + f[0] * k2]], 'rgba(150,125,80,.9)'); }
        if (i === sel && !ghost) { g.strokeStyle = K.colors().accent; g.lineWidth = 2; g.strokeRect(R.x - 2, R.y - 2, R.w + 4, R.h + 4); }
      } else {
        const [w, h] = Game.dims(q.k, q.r), X = sx(q.x), Y = sy(q.y), fw = w * s, fh = h * s * KY;
        if (i === sel && !ghost) { g.fillStyle = K.alpha(K.colors().accent, 0.22); g.fillRect(X + 1, Y + 1, fw - 2, fh - 2); g.strokeStyle = K.colors().accent; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, fw - 2, fh - 2); }
        if (ghost) { g.fillStyle = drag.ok ? 'rgba(80,160,110,.25)' : 'rgba(200,70,60,.25)'; g.fillRect(X, Y, fw, fh); }
        piece(g, o, lp, X, Y, fw, fh, s, col, ghost);
        if (lp.fixed && !ghost && s >= 18 && phase !== 'day') { g.fillStyle = 'rgba(90,80,70,.55)'; const lx = X + fw - s * 0.18, ly = Y + fh - s * 0.18; rr(g, lx - s * 0.08, ly - s * 0.04, s * 0.16, s * 0.12, 1.5); g.fill(); g.strokeStyle = 'rgba(90,80,70,.55)'; g.lineWidth = 1.2; g.beginPath(); g.arc(lx, ly - s * 0.05, s * 0.05, Math.PI, 0); g.stroke(); }
      }
      g.globalAlpha = 1;
    }
    // where a wall piece is drawn: on the face we see (south), standing on the band (north), beside it (east, west)
    function wallRect(q) {
      const G0 = Game.grid(level), W = G0.W, cs = Game.cellsOf(G0, q.k, q.x, q.y, q.r); if (!cs) return null;
      const f = q.r, hw = s * HW, sm = q.k === 'small', n = cs.length, b0 = bandOf(G0, cs[0]), b1 = bandOf(G0, cs[n - 1]);
      const xs = cs.map(c => c % W), ys = cs.map(c => (c / W) | 0), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      if (f === 0) { const w = (x1 - x0) * s - s * (sm ? 0.5 : 0.16), h = hw * (sm ? 0.5 : 0.8); return { f, x: sx(x0) + ((x1 - x0) * s - w) / 2, y: sy(b0.by1) - hw * (sm ? 0.75 : 0.92), w, h }; }
      if (f === 2) { const w = (x1 - x0) * s * (sm ? 0.46 : 0.82), h = hw * (sm ? 0.52 : 0.84), cx = sx((x0 + x1) / 2), by = sy(b0.by0) - hw * 0.9; return { f, x: cx - w / 2, y: by - h, w, h, tx: cx, ty: sy(b0.by0) - hw - 2 }; }
      const e = f === 1 ? b0.bx1 : b0.bx0, w = s * (sm ? 0.42 : 0.78), h = (n > 1 ? s * KY * 1.45 : hw * 0.84) * (sm ? 0.6 : 1), cy = (sy(y0) + sy(y1)) / 2 - hw * 0.55;
      const cx = sx(e) + (f === 1 ? 1 : -1) * w * 0.18;
      return { f, x: cx - w / 2, y: cy - h / 2, w, h, tx: sx(e) + (f === 1 ? 1 : -1) * (w * 0.68 + 3), ty: cy };
    }
    function tapestry(g, x, y, w, h, o) {
      g.fillStyle = '#6b4a2e'; g.fillRect(x - 1, y - 1.5, w + 2, 2);
      g.fillStyle = '#7d2f35'; g.fillRect(x, y, w, h); g.fillStyle = '#c99a4a'; g.fillRect(x + w * 0.06, y + h * 0.08, w * 0.88, h * 0.78);
      g.fillStyle = '#2f4a6b'; g.fillRect(x + w * 0.12, y + h * 0.16, w * 0.76, h * 0.62);
      ell(g, x + w * 0.5, y + h * 0.4, w * 0.12, h * 0.16, '#3d6b45'); g.fillStyle = '#6b4a2e'; g.fillRect(x + w * 0.48, y + h * 0.48, w * 0.04, h * 0.25);
      ell(g, x + w * 0.27, y + h * 0.62, w * 0.07, h * 0.09, '#f1ead8'); ell(g, x + w * 0.73, y + h * 0.62, w * 0.07, h * 0.09, '#f1ead8');
      g.fillStyle = '#c99a4a'; for (let k = 0; k < 8; k++) g.fillRect(x + w * (k + 0.3) / 8, y + h, 1, h * 0.08);
    }
    function wallclock(g, x, y, r) { ell(g, x + 1, y + 1.5, r, r, 'rgba(0,0,0,.2)'); ell(g, x, y, r, r, '#6b3f24'); ell(g, x, y, r * 0.78, r * 0.78, '#f4efe1'); line(g, x, y, x, y - r * 0.55, '#222', 1); line(g, x, y, x + r * 0.4, y, '#222', 1); }
    function tag(g, i, col) {
      const q = arr[i], d = KINDS[q.k], cs = Game.cellsOf(Game.grid(level), q.k, q.x, q.y, q.r); if (!cs) return;
      const W = W0, xs = cs.map(c => c % W), ys = cs.map(c => (c / W) | 0), R = d.on === 'wall' ? wallRect(q) : null, X = R ? R.x + R.w / 2 : sx((Math.min(...xs) + Math.max(...xs) + 1) / 2), Y = R ? R.y - 4 : sy(Math.min(...ys)) - s * (d.tall ? 1.4 : 0.8) - 4;
      g.font = '600 12px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'bottom';
      const lp = level.pieces[i], extra = lp && lp.fixed ? ' · fixed' : '';
      label(g, K.clamp(X, 60, C.w - 60), Math.max(22, Y), Game.pieceName(level, q.id) + extra, 'rgba(32,34,38,.86)', '#fff');
    }
    function look(v) {
      const a = { kind: v.type, coat: COATS[(v.id * 7 + 3) % 12], skin: SKIN[(v.id * 5 + 1) % 6], hair: HAIR[(v.id * 3 + (v.type === 'tired' ? 4 : 0)) % 7], hx: v.hx, hy: v.hy };
      if (v.type === 'tired') a.hair = v.id % 2 ? '#e6e2da' : '#a9a9a9';
      if (v.type === 'thief') { a.coat = '#2d2d33'; a.hair = '#222'; }
      if (v.type === 'tuesday') { a.coat = '#9b86b5'; a.hair = '#ddd8d0'; }
      if (v.type === 'student') a.coat = ['#3d3d4a', '#6d597a', '#2e5e4e'][v.id % 3];
      if (v.type === 'date' || v.type === 'partner') a.coat = ['#c0392b', '#b5838d', '#8e5572'][v.id % 3];
      if (v.lead >= 0 || v.type === 'guide' || v.type === 'teacher') { const lid = v.lead >= 0 ? v.lead : v.id; a.flag = ['#e9a23b', '#2e86ab', '#7a9e7e', '#c8553d'][lid % 4]; if (v.type === 'pupil') a.flag = '#e9c23b'; }
      return a;
    }
    function visitor(g, v, alpha, col) {
      const x = v.px + (v.x - v.px) * alpha, y = v.py + (v.y - v.py) * alpha, X = sx(x), Y = sy(y);
      const a = look(v);
      let ph = phases.get(v.id) || 0; if (v.state === 'walk' && !K.still()) { ph += Math.sqrt((v.x - v.px) * (v.x - v.px) + (v.y - v.py) * (v.y - v.py)) * 2.2; phases.set(v.id, ph); } a.phase = ph;
      if (v.id === selV) { g.strokeStyle = col.accent; g.lineWidth = 2; g.beginPath(); g.ellipse(X, Y, s * 0.36, s * 0.16, 0, 0, 7); g.stroke(); }
      if (v.state === 'rest' && v.seat >= 0) a.kind = a.kind === 'wheel' ? 'wheel' : a.kind;
      if ((v.type === 'partner') && v.lead >= 0 && S.ag[v.lead] && !S.ag[v.lead].gone) { const L2 = S.ag[v.lead], lx = sx(L2.px + (L2.x - L2.px) * alpha), ly = sy(L2.py + (L2.y - L2.py) * alpha); if (Math.abs(lx - X) < s * 0.9 && Math.abs(ly - Y) < s * 0.6) line(g, X, Y - s * 0.4, lx, ly - s * 0.4, '#c0392b', 1.2); }
      figure(g, X, Y, s, a);
      if (v.caught) { g.fillStyle = '#25324a'; }
    }
    function gaze(g, v, alpha, col) {
      const x = v.px + (v.x - v.px) * alpha, y = v.py + (v.y - v.py) * alpha, X = sx(x), Y = sy(y) - s * 0.62;
      g.lineCap = 'round';
      S.Wd.ex.forEach(o => {
        const vis = Game.sees(S, v, o); if (vis < 0.06) return;
        const tx = sx(o.cx), ty = sy(o.cy) - (o.fx != null ? s * HW * 0.5 : s * 0.5), on = v.tgt && v.tgt.kind === 'piece' && v.tgt.i === o.i;
        g.setLineDash(on ? [] : [4, 4]); g.strokeStyle = on ? K.alpha(col.accent, 0.95) : 'rgba(60,60,70,' + (0.25 + vis * 0.5) + ')'; g.lineWidth = on ? 2.4 : 1 + vis * 1.4;
        g.beginPath(); g.moveTo(X, Y); g.lineTo(tx, ty); g.stroke();
      });
      g.setLineDash([]); g.lineCap = 'butt';
      const T = TYPES[v.type], text = (T.name) + (v.thought ? ': ' + v.thought : '');
      g.font = '600 12px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'bottom';
      label(g, K.clamp(X, 80, C.w - 80), Math.max(24, Y - s * 0.4), text, 'rgba(32,34,38,.88)', '#fff');
    }
    function bubbles(g, alpha, col) {
      g.font = '500 12px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'bottom';
      let n = 0;
      for (const v of S.ag) {
        if (v.gone || !v.thought || S.t - v.thoughtT > 2.2 || n > 2) continue;
        if ((v.id * 13) % 5 > 1) continue;                        // only some think aloud
        n++;
        const X = sx(v.px + (v.x - v.px) * alpha), Y = sy(v.py + (v.y - v.py) * alpha) - s * 0.95;
        const w = g.measureText(v.thought).width + 10; rr(g, K.clamp(X, w / 2 + 2, C.w - w / 2 - 2) - w / 2, Y - 17, w, 17, 8); g.fillStyle = 'rgba(255,255,255,.93)'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#333'; g.fillText(v.thought, K.clamp(X, w / 2 + 2, C.w - w / 2 - 2), Y - 3);
      }
    }

    // ---------------------------------------------------------------- touching the plan
    function hitPiece(px, py) {
      const G0 = Game.grid(level), W = G0.W;
      let best = -1, bd = 1e9;
      arr.forEach((q, i) => {
        if (q.x < 0) return;
        const d = KINDS[q.k], cs = Game.cellsOf(G0, q.k, q.x, q.y, q.r); if (!cs) return;
        const xs = cs.map(c => c % W), ys = cs.map(c => (c / W) | 0);
        let x0b = sx(Math.min(...xs)), x1b = sx(Math.max(...xs) + 1), y0 = sy(Math.min(...ys)), y1 = sy(Math.max(...ys) + 1);
        if (d.on === 'wall') { const R = wallRect(q); if (R) { x0b = R.x; x1b = R.x + R.w; y0 = R.y; y1 = R.y + R.h; } } else if (d.on === 'ceil') { y0 -= s * HW * 1.4; } else y0 -= s * (d.tall ? 0.9 : 0.4);
        const x0 = x0b, x1 = x1b, pad = F.touch ? 6 : 2, dx = px < x0 - pad ? x0 - pad - px : px > x1 + pad ? px - x1 - pad : 0, dy = py < y0 - pad ? y0 - pad - py : py > y1 + pad ? py - y1 - pad : 0;
        const dd = dx + dy + (d.on === 'ceil' ? 0.5 : 0) + (d.on === 'floor' && d.cat === 'fur' ? 0 : 0.2);
        if (dd < bd && dd <= (F.touch ? 10 : 3)) { bd = dd; best = i; }
      });
      return best;
    }
    function hitVisitor(px, py) {
      if (!S) return -1;
      let best = -1, bd = (s * 0.7) * (s * 0.7);
      S.ag.forEach((v, i) => { if (v.gone) return; const dx = sx(v.x) - px, dy = sy(v.y) - s * 0.4 - py, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
      return best;
    }
    // where a carried piece would land: the cell under it (floor), the nearest wall with a face (walls)
    function snap(i, px, py, r) {
      const q = arr[i], d = KINDS[q.k], [cx, cy] = toCell(px, py), G0 = Game.grid(level);
      if (d.on === 'wall') {
        let best = null, bd = 1e9;
        for (let y = 0; y < G0.H; y++) for (let x = 0; x < G0.W; x++) {
          if (G0.t[y * G0.W + x] !== 2) continue;
          const fs = Game.faces(G0, x, y); if (!fs.length) continue;
          const len = d.w || 1, f0 = fs.includes(r) ? r : fs[0], ax = f0 % 2 === 0 ? 1 : 0;
          const mx = x + 0.5 + ax * (len - 1) / 2, my = y + 0.5 + (1 - ax) * (len - 1) / 2 - HW / KY * 0.5, dd = (mx - cx) * (mx - cx) + (my - cy) * (my - cy);
          if (dd < bd) { bd = dd; best = { x, y }; }
        }
        if (!best || bd > 4) return { x: -1, y: -1, r, ok: false };
        const rr2 = Game.faceFor(level, q.k, best.x, best.y, r), why = Game.fits(level, arr, i, best.x, best.y, rr2);
        return { x: best.x, y: best.y, r: rr2, ok: !why, why };
      }
      const [w, h] = Game.dims(q.k, r), x = Math.round(cx - w / 2), y = Math.round(cy - h / 2 + (d.on === 'ceil' ? 0 : 0.15));
      if (x < 0 || y < 0 || x + w > G0.W || y + h > G0.H) return { x: K.clamp(x, 0, G0.W - w), y: K.clamp(y, 0, G0.H - h), r, ok: false, why: 'outside' };
      const why = Game.fits(level, arr, i, x, y, r);
      return { x, y, r, ok: !why, why };
    }
    const LIFT = () => (F.touch ? s * 0.9 + 26 : 0);
    function grab(i, px, py, fromTray) {
      const q = arr[i];
      drag = { i, from: { x: q.x, y: q.y, r: q.r }, at: { x: q.x, y: q.y, r: q.r, k: q.k, id: q.id, ok: true }, px, py, fromTray, ok: true };
      sel = i; F.play('pick'); F.buzz(6);
    }
    function carry(px, py) {
      if (!drag) return;
      drag.px = px; drag.py = py;
      const sp = snap(drag.i, px, py - LIFT(), drag.at.r);
      drag.at = Object.assign({}, drag.at, { x: sp.x, y: sp.y, r: sp.r }); drag.ok = sp.ok; drag.why = sp.ok ? '' : sp.why;
      draw();
    }
    function drop() {
      const dr = drag; drag = null;
      if (!dr) return;
      const q = arr[dr.i];
      if (dr.ok && dr.at.x >= 0 && (dr.at.x !== dr.from.x || dr.at.y !== dr.from.y || dr.at.r !== dr.from.r)) {
        snapshot(); q.x = dr.at.x; q.y = dr.at.y; q.r = dr.at.r; F.play('put'); F.buzz(8);
        if (dr.fromTray) buildTray();
        changed();
      } else {
        if (dr.at.x >= 0 && !dr.ok && WHY[dr.why]) F.flash(WHY[dr.why], 1300, 0.12);
        if (!dr.ok) F.play('bad');
        draw();
      }
    }
    F.off(K.drag(C.el, {
      down(p) {
        if (!level) return false;
        if (phase === 'day') return true;
        const i = hitPiece(p.x, p.y);
        p.i = i;
        if (i >= 0 && !level.pieces[i].fixed) { p.grab = true; }
        return true;
      },
      move(p) {
        if (phase === 'day' || !p.moved) return;
        if (p.grab && !drag) { grab(p.i, p.x, p.y, false); }
        if (drag) carry(p.x, p.y);
      },
      up(p) {
        if (phase === 'day') { const v = hitVisitor(p.x, p.y); selV = v === selV ? -1 : v; if (selV >= 0) { F.coach.done(); F.play('tap'); const vv = S.ag[selV]; F.say(TYPES[vv.type].name + (vv.thought ? ': ' + vv.thought : '')); } draw(); return; }
        if (drag) { drop(); hud(); return; }
        if (!p.moved) {
          const i = p.i;
          if (i < 0) { sel = -1; }
          else if (level.pieces[i].fixed) { sel = i; F.play('tap'); }
          else { sel = sel === i ? -1 : i; F.play('tap'); }
          sightKey = ''; hud(); draw();
        }
      },
      cancel() { if (drag) { drag = null; draw(); } }
    }));
    // from the tray: a tap places it, a drag carries it
    F.off(K.drag(tray, {
      down(p, e) { const b = e.target.closest('.mt-chip'); if (!b || phase !== 'plan') return false; p.b = b; return true; },
      move(p, e) {
        if (!p.moved || Math.abs(p.dy) < Math.abs(p.dx) * 0.8 && !drag) return;
        const r = C.el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        if (!drag) { const i = trayPiece(p.b); if (i < 0) return; grab(i, px, py, true); drag.at.x = -1; }
        carry(px, py);
      },
      up(p) {
        if (drag) { if (drag.at.x < 0 || !drag.ok) { if (mode === 'free' && drag.added) { arr.pop(); level.pieces.pop(); } drag = null; draw(); hud(); return; } drop(); hud(); return; }
        if (!p.moved) { const i = trayPiece(p.b); if (i >= 0) placeSomewhere(i); }
      },
      cancel() { if (drag) { if (mode === 'free' && drag.added) { arr.pop(); level.pieces.pop(); } drag = null; draw(); } }
    }));
    function trayPiece(b) {
      if (mode !== 'free') return b.dataset.i === '' ? -1 : +b.dataset.i;
      if (arr.length >= 48) { F.flash('That is plenty of pieces', 1300, 0.2); return -1; }
      const k = b.dataset.k, id = 'f' + Date.now().toString(36) + arr.length;
      level.pieces.push({ id, k, at: null, art: ART[Game.KLIST.indexOf(k) % ART.length], obj: OBJS[hashN(id) % OBJS.length] }); arr.push({ id, k, x: -1, y: -1, r: 0 });
      F.later(() => { if (drag) drag.added = true; }, 0);              // the drag starts right after this: an undo then removes the new piece
      return arr.length - 1;
    }
    function placeSomewhere(i) {
      const q = arr[i], d = KINDS[q.k], G0 = Game.grid(level);
      let best = null, bd = 1e9;
      const mx = G0.W / 2, my = G0.H / 2;
      for (let y = 0; y < G0.H; y++) for (let x = 0; x < G0.W; x++) {
        const r = Game.faceFor(level, q.k, x, y, 0);
        if (Game.fits(level, arr, i, x, y, r)) continue;
        const dd = (x - mx) * (x - mx) + (y - my) * (y - my) + (d.on === 'wall' && r !== 0 ? 2 : 0);
        if (dd < bd) { bd = dd; best = { x, y, r }; }
      }
      if (!best) { if (mode === 'free') { arr.splice(i, 1); level.pieces.splice(i, 1); } F.flash('No room for it', 1300, 0.2); F.play('bad'); return; }
      if (mode !== 'free') snapshot(); else undoStack.push(JSON.stringify(arr.filter((x, j) => j !== i)));
      Object.assign(q, best); sel = i; F.play('put'); buildTray(); changed();
    }
    function keys(k) {
      if (!level) return false;
      if (k === ' ' || k === 'Enter') { if (phase === 'day') stopDay(); else startDay(); return true; }
      if (k === 'undo' || k === 'u') { acts.undo(); return true; }
      if (phase === 'day') { if (k === 'h') { acts.heat(); return true; } if (k === 'f' || k === '+') { acts.speed(); return true; } if (k === 'k') { acts.skip(); return true; } return false; }
      if (k === 'n' || k === 'Tab') { const ids = arr.map((q, i) => i).filter(i => arr[i].x >= 0 && !level.pieces[i].fixed); if (!ids.length) return true; sel = ids[(ids.indexOf(sel) + 1) % ids.length]; sightKey = ''; hud(); draw(); return true; }
      if (k === 'r') { acts.turn(); return true; }
      if (k === 's' || k === 'Delete' || k === 'Backspace') { acts.store(); return true; }
      if (k === 'h') { acts.heat(); return true; }
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (mv) {
        if (sel < 0 || level.pieces[sel].fixed) { const ids = arr.map((q, i) => i).filter(i => arr[i].x >= 0 && !level.pieces[i].fixed); if (ids.length) { sel = ids[0]; hud(); draw(); } return true; }
        const q = arr[sel], d = KINDS[q.k];
        let x = q.x + mv[0], y = q.y + mv[1];
        if (d.on === 'wall') { const G0 = Game.grid(level); for (let n = 0; n < 6; n++) { if (x >= 0 && y >= 0 && x < G0.W && y < G0.H && G0.t[y * G0.W + x] === 2 && Game.faces(G0, x, y).length) break; x += mv[0]; y += mv[1]; } }
        const r = Game.faceFor(level, q.k, x, y, q.r);
        if (!Game.fits(level, arr, sel, x, y, r)) { snapshot(); q.x = x; q.y = y; q.r = r; F.play('move'); changed(); } else F.play('bad');
        return true;
      }
      return false;
    }

    // ---------------------------------------------------------------- the day
    function startDay() {
      if (!level || phase === 'day') return;
      F.unsheet(); F.coach.done();
      S = Game.startDay(level, arr, { diff: P.diff }); acc = 0; skipping = false; phase = 'day'; sel = -1; selV = -1; drag = null; phases.clear();
      F.root.classList.add('mt-in-day'); tray.hidden = true; F.root.classList.remove('mt-skipping');
      F.play('go'); chime(); murmur(true);
      layout(); hud(); L.start();
      if (mode === 'level' && level.coach && level.coach[2]) F.coach(level.coach[2], 'mt' + level.id + 'c');
    }
    function stopDay() {
      if (phase !== 'day') return;
      phase = 'plan'; S = null; skipping = false; murmur(false); selV = -1;
      F.root.classList.remove('mt-in-day', 'mt-skipping'); buildTray(); layout(); hud(); draw();
    }
    let hudT = 0;
    function frame(dt) {
      if (phase === 'day' && S && !paused) {
        if (skipping) { const t0 = performance.now(); while (!S.done && performance.now() - t0 < 9) Game.step(S); acc = DT; }
        else { acc += dt * (P.speed || 1); let n = 0; while (acc >= DT && n < 10 && !S.done) { Game.step(S); acc -= DT; n++; sounds(); } }
        hudT += dt; if (hudT > 0.25 || S.done) { hudT = 0; hud(); murmurLevel(); }
        if (S.done) { endDay(); return; }
      }
      draw();
      const beating = phase !== 'day' && lastJ && lastJ.goals.some(x => x.t === 'crowd' && !x.ok) && !K.still();
      if (phase !== 'day' && !beating) L.stop();
    }
    function endDay() {
      const done = S, j = Game.judge(done, arr, P.diff);
      lastS = done; lastJ = j; phase = 'plan'; skipping = false; S = null; murmur(false); selV = -1;
      F.root.classList.remove('mt-in-day', 'mt-skipping'); buildTray(); layout(); hud();
      if (mode === 'daily') {
        const pts = Game.score(done); lastJ.points = pts;
        const better = pts > (D.state.daily[today] || 0); if (better) { D.state.daily[today] = pts; D.save(); }
        K.daily(ID, D.state.daily[today] + ' points');
        F.play('win');
        F.result({ title: 'Daily: ' + pts + ' points', rows: [['Points', pts, better && D.state.daily[today] !== pts ? false : better], ['Crowd', done.m.crowd.toFixed(1)], ['Lost', done.m.lost], ['Best today', D.state.daily[today]]], html: guestLine(done, j), buttons: [{ label: 'Rearrange', icon: 'left' }, { label: 'Share', icon: 'share', go: true, run: () => { K.share({ text: 'Museum Traffic ' + today + ': ' + pts + ' points' }); return false; } }] });
        hud(); L.start(); return;
      }
      if (mode === 'free') {
        const pts = Game.score(done); lastJ.points = pts;
        F.result({ title: 'The day is over', rows: [['Visitors', done.m.came], ['Crowd', done.m.crowd.toFixed(1)], ['Lost', done.m.lost], ['Points', pts]], html: guestLine(done, j), buttons: [{ label: 'Rearrange', icon: 'left', go: true }] });
        hud(); L.start(); return;
      }
      const lv = level, rec = D.state.done[lv.id], medals = (j.medals.calm ? 1 : 0) | (j.medals.attn ? 2 : 0) | (j.medals.few ? 4 : 0);
      if (j.won) {
        const first = !rec;
        D.state.done[lv.id] = { m: (rec ? rec.m : 0) | medals, c: Math.min(rec ? rec.c : 99, j.values.changes) };
        D.state.at = Math.max(D.state.at, lvIdx + 2); D.save();
        F.play('win');
        const n = popc3(medals);
        const html = medalRow(j) + goalRows(j) + guestLine(done, j);
        F.result({ title: first ? 'The exhibition opens' : 'Another good day', stars: n, html, party: first || n === 3, buttons: [{ label: 'Rearrange', icon: 'left' }, { label: lvIdx + 1 < LV.levels.length ? 'Next' : 'The end', icon: 'next', go: true, run: () => { next(); return true; } }] });
      } else {
        F.play('lose');
        const worst = j.goals.find(x => !x.ok);
        F.result({ title: 'Not yet', html: goalRows(j) + '<p class="mt-hint">' + K.esc(hintFor(worst, done)) + '</p>' + guestLine(done, j), buttons: [{ label: 'Rearrange', icon: 'left', go: true }] });
      }
      hud(); L.start();
    }
    const popc3 = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
    function medalRow(j) {
      const v = j.values, row = [['calm', 'Calm', 'crowd ' + v.crowd.toFixed(1) + ' / ' + v.calmMax], ['attn', 'Attention', Math.round(v.look) + ' / ' + Math.round(v.att * (P.diff === 'hard' ? 1.15 : P.diff === 'relaxed' ? 0.8 : 1)) + ' s'], ['few', 'Few changes', v.changes + ' moved / ' + v.par]];
      return '<div class="mt-medals">' + row.map(r => `<div class="mt-medal${j.medals[r[0]] ? ' on' : ''}"><i>${K.icon(j.medals[r[0]] ? 'starred' : 'star')}</i><b>${r[1]}</b><span>${K.esc(r[2])}</span></div>`).join('') + '</div>';
    }
    function goalRows(j) { return '<ul class="mt-glist">' + j.goals.map(x => `<li class="${x.ok ? 'ok' : 'no'}">${K.icon(x.ok ? 'check' : 'x')}<span>${K.esc(x.label)}</span><b>${K.esc(x.value)}</b></li>`).join('') + '</ul>'; }
    function hintFor(x, S2) {
      if (!x) return '';
      if (x.t === 'see') return 'Too few stopped there. Put it where people pass, or where a landmark draws them by.';
      if (x.t === 'crowd') return 'The red ring marks the worst crush. Spread the pull, or widen the way.';
      if (x.t === 'lost') return 'Some could not find the way out. Can they see the exit, or a sign?';
      if (x.t === 'wheel') return 'A wheelchair needs two cells of width all the way.';
      if (x.t === 'quiet') return 'Too loud in there. Keep the tours and the children moving elsewhere, or post a guard.';
      if (x.t === 'dark') return 'Light fades the threads. Keep spotlights two cells away.';
      if (x.t === 'thief') return 'Someone slipped past. A guard must see the spot where it hangs.';
      if (x.t === 'round') return 'To walk around it, people need room on every side.';
      if (x.t === 'cafe') return 'Hungry people follow their noses. Is the way to the café open?';
      if (x.t === 'tuesday') return 'She could not see it for the people. Give her a calmer corner.';
      if (x.t === 'out') return 'Some were still inside at five.';
      return '';
    }
    function guestLine(S2, j) {
      const G2 = ST.guest, r = K.rng(level.id + ':' + S2.tick + ':' + Math.round(S2.m.look));
      let key = 'good';
      const cg = j && j.goals.find(x => x.t === 'crowd');
      if (S2.m.lost) key = 'lost'; else if (cg ? !cg.ok : S2.m.crowd > 9) key = 'crowd'; else if (S2.m.turned) key = 'wheel'; else if (S2.m.stolen) key = 'thief'; else if (S2.m.look > (level.att || 20) * 1.3) key = 'quiet'; else if (S2.ag.some(v => v.energy <= 0)) key = 'tired';
      const list = G2[key] || G2.good, e = list[r.int(list.length)];
      return '<div class="mt-guest"><p>' + K.esc(e[0]) + '</p><span>' + K.esc(e[1]) + '</span></div>';
    }
    function next() {
      const lv = level;
      const after = () => { if (lvIdx + 1 < LV.levels.length) startLevel(lvIdx + 1); else ending(); };
      if (lv.outro && ST.beats[lv.outro] && !D.state.read[lv.outro]) tell(lv.outro, after); else after();
    }
    function ending() {
      const medals = Object.keys(D.state.done).reduce((n, k) => n + ((D.state.done[k].m >> 1) & 1), 0);
      const key = medals >= 34 ? 'end-name' : medals >= 18 ? 'end-loan' : 'end-tuesday';
      D.state.ends[key.slice(4)] = 1; D.save();
      tell(key, () => { F.confetti(); });
    }

    // ---------------------------------------------------------------- story
    function tell(id, done) {
      const b = ST.beats[id]; if (!b) { if (done) done(); return; }
      let k = 0;
      const card = () => { const c = b.cards[k], who = ST.people[c.who] || { name: c.who || '' }; return `<div class="mt-card mt-${K.esc(c.kind || 'note')}">${c.head ? '<div class="mt-head">' + K.esc(c.head) + '</div>' : ''}<p>${K.esc(c.text).replace(/\n/g, '<br>')}</p>${who.name ? '<div class="mt-from">' + K.esc((c.kind === 'guest' ? '' : '— ') + (c.sign || who.name)) + '</div>' : ''}</div><div class="mt-dots">${b.cards.map((x, i) => '<i' + (i === k ? ' class="on"' : '') + '></i>').join('')}</div>`; };
      let shown = true;
      const sh = F.sheet({ title: b.title, html: card(), cls: 'mt-story', buttons: [{ label: 'Skip', run: () => true }, { label: b.cards.length > 1 ? 'Next' : 'Go on', go: true, run: s2 => { k++; if (k < b.cards.length) { s2.body.innerHTML = card(); if (k === b.cards.length - 1) s2.go.querySelector('span').textContent = 'Go on'; F.play('card'); return false; } return true; } }], closed: () => { if (!shown) return; shown = false; D.state.read[id] = 1; D.save(); if (done) done(); } });
      F.play('card');
      return sh;
    }
    function journal(tab) {
      const read = Object.keys(ST.beats).filter(id => D.state.read[id]);
      const storyHtml = () => LV.chapters.map(ch => { const ids = ST.order.filter(id => id.startsWith('c' + ch.n + '-') && D.state.read[id]); if (!ids.length) return ''; return `<div class="ck-h">${ch.n}. ${K.esc(ch.title)}</div><div class="ck-list">` + ids.map(id => `<button class="ck-row" data-beat="${id}"><span class="main"><span>${K.esc(ST.beats[id].title)}</span><span class="sub">${K.esc(ST.beats[id].cards[0].text.slice(0, 120))}</span></span></button>`).join('') + '</div>'; }).join('') + (Object.keys(D.state.ends).length ? '<div class="ck-h">Endings</div><div class="ck-list">' + Object.keys(D.state.ends).map(e => `<button class="ck-row" data-beat="end-${e}"><span class="main">${K.esc(ST.beats['end-' + e].title)}</span></button>`).join('') + '</div>' : '') || '<div class="ck-empty"><b>Nothing yet</b>Letters and notes collect here.</div>';
      const catHtml = () => { const ids = Object.keys(ST.captions).filter(id => D.state.cat[id]); return `<p class="mt-count">${ids.length} of ${Object.keys(ST.captions).length} pieces</p><div class="mt-cat">` + ids.map(id => { const c = ST.captions[id]; return `<div class="mt-entry"><canvas data-thumb="${id}" width="64" height="64"></canvas><div><b>${K.esc(c[0])}</b><p>${K.esc(c[1])}</p></div></div>`; }).join('') + '</div>'; };
      const sh = F.sheet({ title: 'Journal', full: true, html: '<div class="mt-tabs"></div><div class="mt-jbody"></div>' });
      const body = sh.q('.mt-jbody');
      const show = t => { body.innerHTML = t === 'cat' ? catHtml() : storyHtml(); if (t === 'cat') body.querySelectorAll('[data-thumb]').forEach(cv => { cv.style.width = cv.style.height = '32px'; const lp = findPiece(cv.dataset.thumb); if (lp) thumb(cv, lp.k, lp); }); };
      sh.q('.mt-tabs').append(K.seg({ cls: 'tabs', options: [['story', 'Story', 'book'], ['cat', 'Catalog', 'image']], value: tab || 'story', onChange: show }));
      show(tab || 'story');
      body.addEventListener('click', e => { const b = e.target.closest('[data-beat]'); if (b) tell(b.dataset.beat); });
      return read;
    }
    function findPiece(id) { for (const lv of LV.levels) { const p = lv.pieces.find(q => q.id === id); if (p) return p; } return null; }
    function levels() {
      const at = D.state.at;
      const html = `<div class="ck-btns mt-modes"><button class="ck-b soft" data-mode="daily">${K.icon('calendar')}<span>${D.state.daily[today] ? 'Daily · ' + D.state.daily[today] : 'Daily'}</span></button><button class="ck-b soft" data-mode="free">${K.icon('palette')}<span>Free design</span></button></div>` +
        LV.chapters.map(ch => { const list = LV.levels.map((l, i) => [l, i]).filter(x => x[0].ch === ch.n); const open2 = list.some(x => x[1] < at); return `<div class="ck-h">${ch.n}. ${K.esc(ch.title)}${open2 ? '' : ' ' + K.icon('lock')}</div><div class="ck-cells mt-cells">` + list.map(([l, i]) => { const r = D.state.done[l.id], locked = i >= at; return `<button class="ck-cell${r ? ' done' : ''}" data-n="${i}"${i === lvIdx && mode === 'level' ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc(l.name)}" title="${K.esc(l.name)}">${ch.n}.${l.no}${r ? K.stars(popc3(r.m)) : locked ? K.icon('lock') : ''}</button>`; }).join('') + '</div>'; }).join('');
      const sh = F.sheet({ title: 'Exhibitions', full: true, html });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { startLevel(+b.dataset.n); return; } const m2 = e.target.closest('[data-mode]'); if (m2) { if (m2.dataset.mode === 'daily') startDaily(); else startFree(P.free); } });
      const here = sh.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function goalSheet() {
      if (!level) return;
      const j = lastJ;
      const list = j ? j.goals : level.goals.map(gl => ({ label: goalLabel(gl), value: '', ok: null }));
      const html = `<p class="mt-lvname">${K.esc(level.name)}</p>` + (mode === 'level' ? '<ul class="mt-glist">' + list.map(x => `<li class="${x.ok === true ? 'ok' : x.ok === false ? 'no' : ''}">${K.icon(x.ok === true ? 'check' : x.ok === false ? 'x' : 'target')}<span>${K.esc(x.label)}</span><b>${K.esc(x.value || '')}</b></li>`).join('') + '</ul>' : '<p class="ck-p">Points for time spent looking (landmarks aside) and for every piece well seen; a crowd, the lost and the turned away cost.</p>') +
        (mode === 'level' ? `<p class="mt-par">Medals: Calm (crowd ≤ ${(level.goals.find(x => x.t === 'crowd') || { max: 8 }).max - 1}), Attention (${level.att || 20} s of looking, landmarks aside), Few changes (par ${level.par || 3}).</p>` : '') +
        (mode === 'level' && level.visitors ? '<p class="mt-par">Expected today: ' + K.esc(crowdWords(level.visitors)) + '.</p>' : '');
      F.sheet({ title: mode === 'level' ? 'Goals' : 'Today', html, buttons: [{ label: 'Open the doors', icon: 'play', go: true, run: () => { F.later(startDay, 0); return true; } }] });
    }
    function crowdWords(v) {
      const mix = v.mix || {}, names = Object.keys(mix).sort((a, b) => mix[b] - mix[a]).map(t => ({ walker: 'visitors', rusher: 'famous-thing hunters', reader: 'label readers', tired: 'tired feet', child: 'children', student: 'art students', date: 'couples', wheel: 'wheelchair users', thief: 'someone in a cap' }[t])).filter(Boolean);
      const extra = (v.groups || []).map(gp => (gp[1] === 'teacher' ? 'a school class at ' : 'a tour at ') + clock(gp[0]));
      return 'about ' + (v.n || 20) + ' — ' + names.join(', ') + (extra.length ? '; ' + extra.join(', ') : '') + (v.tuesday ? '; Mrs. Szabo at ' + clock(v.tuesday) : '');
    }
    function settings() {
      const box = K.el('div', { class: 'mt-set' });
      const row = (label, node) => { const d = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(d); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); if (!on) murmur(false); } }));
      box.append(K.toggle({ label: 'Murmur of the crowd', value: !!P.murmur, onChange: on => { P.set('murmur', on ? 1 : 0); if (!on) murmur(false); else if (phase === 'day') murmur(true); } }));
      row('Difficulty', K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); lastJ = null; hud(); } }));
      row('Speed of the day', K.seg({ options: [[1, '1×'], [2, '2×'], [4, '4×']], value: P.speed || 1, onChange: v => { P.set('speed', v); hud(); } }));
      row('Heat map', K.seg({ options: [[0, 'Ink'], [1, 'Color-safe']], value: P.csafe ? 1 : 0, onChange: v => { P.set('csafe', v); draw(); } }));
      box.append(K.toggle({ label: 'Sight area of the chosen piece', value: !!P.sight, onChange: on => { P.set('sight', on ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Visitors think aloud', value: !!P.names, onChange: on => { P.set('names', on ? 1 : 0); } }));
      box.append(K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>', onclick: async () => { const ok = await F.confirm({ title: 'Start over?', text: 'All exhibitions, medals, letters and the catalog go back to the beginning.', ok: 'Start over', no: true }); if (!ok) return; D.state = Game.clean({}); D.save(); P.set('plans', {}); P.set('lv', 0); F.unsheet(); startLevel(0); } }));
      F.sheet({ title: 'Settings', node: box });
    }

    // ---------------------------------------------------------------- sound: steps on wood and stone, the murmur, a cough, the clocks
    let mur = null;
    function audioOK() { return F.soundOn && K.audio && K.audio(); }
    function noiseBuf(a) { if (noiseBuf.b) return noiseBuf.b; const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; } noiseBuf.b = b; return b; }
    function murmur(on) {
      if (!on || !P.murmur) { if (mur) { const m = mur; mur = null; try { m.g.gain.setTargetAtTime(0.0001, m.a.currentTime, 0.3); setTimeout(() => { try { m.src.stop(); } catch (e) {} }, 1200); } catch (e) {} } return; }
      const a = audioOK(); if (!a || mur) return;
      try { const src = a.createBufferSource(); src.buffer = noiseBuf(a); src.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7; const g = a.createGain(); g.gain.value = 0.0001; src.connect(f); f.connect(g); g.connect(a.destination); src.start(); mur = { a, src, g, f }; } catch (e) { mur = null; }
    }
    function murmurLevel() { if (!mur || !S) return; const n = S.m.inside; try { mur.g.gain.setTargetAtTime(Math.min(0.05, 0.004 + n * 0.0011), mur.a.currentTime, 0.4); mur.f.frequency.setTargetAtTime(360 + Math.min(200, n * 4), mur.a.currentTime, 0.5); } catch (e) {} }
    function hush() { murmur(false); }
    function tone(a, f0, t, dur, vol, type) { try { const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.value = f0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05); } catch (e) {} }
    function tick(a, freq, vol, dur) { try { const src = a.createBufferSource(); src.buffer = noiseBuf(a); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5; const g = a.createGain(), t = a.currentTime + Math.random() * 0.08; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(a.destination); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02); } catch (e) {} }
    function chime() { const a = audioOK(); if (!a) return; const t = a.currentTime + 0.05; tone(a, 784, t, 0.9, 0.05); tone(a, 659, t + 0.28, 1.1, 0.05); }
    function sounds() {
      const a = audioOK(); if (!a || !S || skipping) return;
      const n = S.m.inside, walking = S.ag.filter(v => !v.gone && v.state === 'walk');
      if (walking.length && Math.random() < Math.min(0.9, walking.length * 0.05) / (P.speed || 1)) { const v = walking[(Math.random() * walking.length) | 0], m = Game.grid(level).mat[v.c] || '.'; const stone = m === ',' || m === ':' || m === '-'; tick(a, stone ? 2400 : 900, stone ? 0.05 : 0.07, stone ? 0.05 : 0.08); }
      if (n > 4 && Math.random() < 0.004) { tick(a, 700, 0.12, 0.18); tick(a, 500, 0.08, 0.22); }      // somebody coughs
      if (S.struck && !S.rung) { S.rung = true; const t = a.currentTime + 0.05; for (let i = 0; i < 6; i++) { tone(a, [523, 659, 587, 392][i % 4], t + i * 0.55, 1.4, 0.06, 'triangle'); tone(a, 1046, t + i * 0.55, 0.6, 0.015); } }
    }
    F.onTheme(() => { bgKey = ''; buildTray(); draw(); });

    F.peek = () => ({ level: level && level.id, idx: lvIdx, mode, phase, arr, sel, selV, S, lastJ, at: D.state.at, s, ox, oy,
      cell: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + sx(x + 0.5), r.top + sy(y + 0.5)]; },
      wallAt: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + sx(x + 0.5), r.top + sy(y + 0.4) - s * HW * 0.5]; },
      pieceAt: i => { const q = arr[i]; const [w, h] = KINDS[q.k].on === 'wall' ? [1, 1] : Game.dims(q.k, q.r); const r = C.el.getBoundingClientRect(); const R = KINDS[q.k].on === 'wall' ? wallRect(q) : null; return R ? [r.left + R.x + R.w / 2, r.top + R.y + R.h / 2] : [r.left + sx(q.x + w / 2), r.top + sy(q.y + h * 0.6)]; },
      visitorAt: i => { const v = S.ag[i], r = C.el.getBoundingClientRect(); return [r.left + sx(v.x), r.top + sy(v.y) - s * 0.4]; } });
  }

  Cade.registerWidget({
    name: 'Museum Traffic',
    description: 'Arrange an exhibition around how visitors really move: sightlines, landmarks, quiet pieces and crowds — 50 exhibitions in 7 chapters, a town museum’s story, a daily and free design',
    icon: '🏛️',
    tags: 'game,puzzle,simulation,museum,crowd,design,story,sightlines,visitors,exhibition,heat map,daily,sandbox',
    open
  });
})();
