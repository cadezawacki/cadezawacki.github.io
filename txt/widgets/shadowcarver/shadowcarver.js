/* Shadow Carver — carve a block of stone until the three lamps throw the three chalk pictures.
 * The block is N³ cubes (x right, y up, z to the front). The top lamp throws onto the floor, the front lamp onto the
 * back wall, the side lamp onto the side wall. A stroke is a straight run of squares on one face: under each square
 * the chisel runs into the stone until it breaks out into air (a hard vein stops it). Whatever no longer hangs on the
 * foot falls. A stroke that would leave a hole in a wanted shadow, or cut or drop the gold, cracks: nothing changes.
 * Rules, levels and the solver need no page: node txt/widgets/shadowcarver/shadowcarver.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Materials. STOPS: which lamps a cube stops (1 top, 2 front, 4 side).
  // =========================================================================
  const STONE = 1, BRITTLE = 2, GOLD = 3, GLASS = 4, BLUE = 5, GREEN = 6, AMBER = 7, EYE = 8, HARD = 9;
  const STOPS = [0, 7, 7, 7, 0, 5, 3, 6, 7, 7];
  const CODE = { S: STONE, B: BRITTLE, A: GOLD, G: GLASS, b: BLUE, g: GREEN, y: AMBER, H: HARD };
  // faces: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

  // A picture: rows from the top, '#' filled, joined by '/'
  function pic(s, n) {
    const rows = String(s).split('/');
    if (rows.length !== n || rows.some(r => r.length !== n)) throw new Error('picture is not ' + n + '×' + n + ': ' + s);
    return rows.map(r => [...r].map(ch => (ch === '#' ? 1 : 0)));
  }
  // Pictures → cells. top: x + N·z (row r is z = r); front: x + N·y; side: z + N·y (column c is z = N−1−c)
  const at = (kind, n, c, r) => (kind === 0 ? c + n * r : kind === 1 ? c + n * (n - 1 - r) : (n - 1 - c) + n * (n - 1 - r));
  function toCells(kind, rows, n) { const a = new Uint8Array(n * n); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (rows[r][c]) a[at(kind, n, c, r)] = 1; return a; }
  function toRows(kind, a, n) { const rows = []; for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(a[at(kind, n, c, r)] ? 1 : 0); rows.push(row); } return rows; }
  const rowsText = rows => rows.map(r => r.map(v => (v ? '#' : '.')).join('')).join('/');
  function cellOf(n, i, p) { const x = i % n, y = ((i / n) | 0) % n, z = (i / (n * n)) | 0; return p === 0 ? x + n * z : p === 1 ? x + n * y : z + n * y; }
  const xyz = (n, i) => [i % n, ((i / n) | 0) % n, (i / (n * n)) | 0];
  const idx = (n, x, y, z) => x + n * (y + n * z);

  // =========================================================================
  // A level from its spec: { n, front, side, top (null: free), base, layers (by height from the bottom), cells
  // { 'x,y,z': code }, boxes [[code, x0, y0, z0, x1, y1, z1]], hang } → everything the game needs. The real targets
  // are the shadows of the largest held body that throws nothing outside the drawn pictures.
  // =========================================================================
  function make(spec) {
    spec = spec && typeof spec === 'object' ? spec : {};
    const n = Math.floor(spec.n) >= 3 && Math.floor(spec.n) <= 9 ? Math.floor(spec.n) : 4, n3 = n * n * n, kinds = [spec.top, spec.front, spec.side];
    const safePic = s => { try { return pic(s, n); } catch (e) { return null; } };
    const drawn = kinds.map((s, p) => { const r = s == null || s === '*' ? null : safePic(s); return r ? toCells(p, r, n) : null; });
    const types = new Uint8Array(n3).fill(CODE[spec.base] || STONE);
    if (typeof spec.layers === 'string') for (let i = 0; i < n3; i++) { const ch = spec.layers[xyz(n, i)[1]]; if (ch && CODE[ch]) types[i] = CODE[ch]; }
    if (Array.isArray(spec.boxes)) spec.boxes.forEach(b => {
      if (!Array.isArray(b) || !CODE[b[0]]) return;
      for (let x = Math.max(0, b[1]); x <= Math.min(n - 1, b[4]); x++) for (let y = Math.max(0, b[2]); y <= Math.min(n - 1, b[5]); y++) for (let z = Math.max(0, b[3]); z <= Math.min(n - 1, b[6]); z++) types[idx(n, x, y, z)] = CODE[b[0]];
    });
    if (spec.cells && typeof spec.cells === 'object') Object.keys(spec.cells).forEach(k => { const v = k.split(',').map(Number); if (v.length === 3 && v.every(q => q >= 0 && q < n)) types[idx(n, v[0], v[1], v[2])] = CODE[spec.cells[k]] || STONE; });
    const allowed = i => { for (let p = 0; p < 3; p++) if (STOPS[types[i]] & (1 << p) && drawn[p] && !drawn[p][cellOf(n, i, p)]) return false; return true; };
    const M = new Uint8Array(n3);
    for (let i = 0; i < n3; i++) M[i] = allowed(i) ? 1 : 0;
    // a hanging block hangs from an iron eye: the highest cube of M nearest the middle
    let anchor = -1;
    if (spec.hang) {
      let best = 1e9;
      for (let i = 0; i < n3; i++) if (M[i] && STOPS[types[i]] === 7) { const v = xyz(n, i), d = (n - 1 - v[1]) * 100 + Math.abs(v[0] * 2 - n + 1) + Math.abs(v[2] * 2 - n + 1); if (d < best) { best = d; anchor = i; } }
      if (anchor >= 0) types[anchor] = EYE;
    }
    const F = held(n, M, anchor);
    const tgt = [0, 1, 2].map(p => shadow(n, types, F, p));
    let loss = 0;
    drawn.forEach((d, p) => { if (d) for (let c = 0; c < n * n; c++) if (d[c] && !tgt[p][c]) loss++; });
    let lostGold = 0;
    for (let i = 0; i < n3; i++) if (types[i] === GOLD && !F[i]) lostGold++;
    return { n, n3, types, tgt, drawn, F, M, anchor, hang: anchor >= 0, loss, lostGold, spec };
  }
  // what is held: tied to the eye (hanging) or resting on the plinth (y = 0), within the cubes of `on`
  function held(n, on, anchor) {
    const n3 = n * n * n, nn = n * n, out = new Uint8Array(n3), q = [];
    if (anchor >= 0) { if (on[anchor]) { out[anchor] = 1; q.push(anchor); } }
    else for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = idx(n, x, 0, z); if (on[i]) { out[i] = 1; q.push(i); } }
    while (q.length) {
      const i = q.pop(), x = i % n, y = ((i / n) | 0) % n, z = (i / nn) | 0;
      if (x > 0 && on[i - 1] && !out[i - 1]) { out[i - 1] = 1; q.push(i - 1); }
      if (x < n - 1 && on[i + 1] && !out[i + 1]) { out[i + 1] = 1; q.push(i + 1); }
      if (y > 0 && on[i - n] && !out[i - n]) { out[i - n] = 1; q.push(i - n); }
      if (y < n - 1 && on[i + n] && !out[i + n]) { out[i + n] = 1; q.push(i + n); }
      if (z > 0 && on[i - nn] && !out[i - nn]) { out[i - nn] = 1; q.push(i - nn); }
      if (z < n - 1 && on[i + nn] && !out[i + nn]) { out[i + nn] = 1; q.push(i + nn); }
    }
    return out;
  }
  // the shadow of the cubes in `on` (all present when on is null) for lamp p → cells 0/1
  function shadow(n, types, on, p) {
    const a = new Uint8Array(n * n);
    for (let i = 0; i < n * n * n; i++) if ((on ? on[i] : types[i]) && STOPS[types[i]] & (1 << p)) a[cellOf(n, i, p)] = 1;
    return a;
  }

  // =========================================================================
  // A block in the hands: the cubes there are, the shadows as counts, the strokes
  // =========================================================================
  function start(L) {
    const n = L.n, st = { L, n, t: L.types.slice(), cnt: [new Uint16Array(n * n), new Uint16Array(n * n), new Uint16Array(n * n)], past: [], cracks: 0 };
    for (let i = 0; i < L.n3; i++) addCube(st, i, st.t[i], 1);
    return st;
  }
  function addCube(st, i, t, k) { for (let p = 0; p < 3; p++) if (STOPS[t] & (1 << p)) st.cnt[p][cellOf(st.n, i, p)] += k; }
  const strokes = st => st.past.length + st.cracks;
  // the face square (u, v) of face d: its two axes are (a+1)%3 and (a+2)%3
  const faceAxes = d => { const a = d >> 1; return [a, (a + 1) % 3, (a + 2) % 3]; };
  // the cubes the chisel takes entering face d at square (u, v): from outside inward, past the air, through stone, out at the next air
  function line(t, n, d, u, v, out) {
    const ax = faceAxes(d), p = [0, 0, 0], step = d & 1 ? 1 : -1;
    p[ax[1]] = u; p[ax[2]] = v;
    let k = d & 1 ? 0 : n - 1, hit = 0;
    for (; k >= 0 && k < n; k += step) { p[ax[0]] = k; if (t[p[0] + n * (p[1] + n * p[2])]) break; }
    for (; k >= 0 && k < n; k += step) {
      p[ax[0]] = k; const i = p[0] + n * (p[1] + n * p[2]), m = t[i];
      if (!m) break;
      if (m === HARD || m === EYE) { hit = 1; break; }
      out.push(i);
    }
    return hit;
  }
  // the squares of a stroke { d, u0, v0, u1, v1 }: a straight run (the longer way wins)
  function squares(s, n) {
    const out = [], du = Math.abs(s.u1 - s.u0), dv = Math.abs(s.v1 - s.v0);
    if (du >= dv) { const a = Math.min(s.u0, s.u1), b = Math.max(s.u0, s.u1); for (let u = a; u <= b; u++) if (u >= 0 && u < n && s.v0 >= 0 && s.v0 < n) out.push([u, s.v0]); }
    else { const a = Math.min(s.v0, s.v1), b = Math.max(s.v0, s.v1); for (let v = a; v <= b; v++) if (v >= 0 && v < n && s.u0 >= 0 && s.u0 < n) out.push([s.u0, v]); }
    return out;
  }
  const okStroke = s => s && typeof s === 'object' && [s.d, s.u0, s.v0, s.u1, s.v1].every(x => Number.isInteger(x)) && s.d >= 0 && s.d < 6;
  // what a stroke would take: { take (cut), lines: [[cubes of each square] …], hard: a vein stopped it }
  function reach(st, s) {
    const n = st.n, t = st.t, lines = [], seen = new Uint8Array(st.L.n3), take = [];
    let hard = 0;
    if (!okStroke(s)) return { take, lines, hard };
    squares(s, n).forEach(q => {
      const one = [];
      hard |= line(t, n, s.d, q[0], q[1], one);
      const mine = one.filter(i => !seen[i]); mine.forEach(i => { seen[i] = 1; take.push(i); });
      lines.push(mine);
    });
    // brittle stone: one cut and the whole brittle piece it belongs to breaks out
    const q = take.filter(i => t[i] === BRITTLE), nn = n * n;
    while (q.length) {
      const i = q.pop(), x = i % n, y = ((i / n) | 0) % n, z = (i / nn) | 0;
      const nb = [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, y > 0 ? i - n : -1, y < n - 1 ? i + n : -1, z > 0 ? i - nn : -1, z < n - 1 ? i + nn : -1];
      for (const j of nb) if (j >= 0 && t[j] === BRITTLE && !seen[j]) { seen[j] = 1; take.push(j); q.push(j); if (lines.length) lines[lines.length - 1].push(j); }
    }
    return { take, lines, hard };
  }
  // what falls after taking these: whatever is no longer held
  function falls(st, take) {
    const n3 = st.L.n3, on = new Uint8Array(n3);
    for (let i = 0; i < n3; i++) on[i] = st.t[i] ? 1 : 0;
    take.forEach(i => { on[i] = 0; });
    const h = held(st.n, on, st.L.anchor), out = [];
    for (let i = 0; i < n3; i++) if (on[i] && !h[i]) out.push(i);
    return out;
  }
  // what a stroke does: { take, fell, crack: '' | 'hole' | 'gold', holes: [[lamp, cell] …] } — nothing is changed
  function preview(st, s) {
    const r = reach(st, s), fell = r.take.length ? falls(st, r.take) : [], gone = r.take.concat(fell), n = st.n, holes = [];
    let crack = '';
    if (gone.some(i => st.t[i] === GOLD)) crack = 'gold';
    const minus = [new Map(), new Map(), new Map()];
    gone.forEach(i => { const m = st.t[i]; for (let p = 0; p < 3; p++) if (STOPS[m] & (1 << p)) { const c = cellOf(n, i, p); minus[p].set(c, (minus[p].get(c) || 0) + 1); } });
    minus.forEach((mp, p) => mp.forEach((k, c) => { if (st.L.tgt[p][c] && st.cnt[p][c] <= k) holes.push([p, c]); }));
    if (!crack && holes.length) crack = 'hole';
    return { take: r.take, lines: r.lines, fell, crack, holes, hard: r.hard };
  }
  // strike: → the preview; it changes the block when it does not crack (a crack costs a stroke unless o.free)
  function strike(st, s, o) {
    const r = preview(st, s);
    if (!r.take.length) return r;
    if (r.crack) { if (!(o && o.free)) st.cracks++; return r; }
    const gone = r.take.concat(r.fell).map(i => [i, st.t[i]]);
    gone.forEach(g => { addCube(st, g[0], g[1], -1); st.t[g[0]] = 0; });
    st.past.push({ s: { d: s.d, u0: s.u0, v0: s.v0, u1: s.u1, v1: s.v1 }, gone });
    return r;
  }
  function undo(st) {
    const m = st.past.pop();
    if (!m) return null;
    m.gone.forEach(g => { st.t[g[0]] = g[1]; addCube(st, g[0], g[1], 1); });
    return m;
  }
  // how it stands: extra (shadow where none is wanted), missing (wanted, none), per lamp
  function judge(st) {
    const L = st.L, n = st.n, o = { extra: 0, missing: 0, per: [0, 0, 0].map(() => ({ extra: 0, missing: 0 })), cubes: 0 };
    for (let p = 0; p < 3; p++) for (let c = 0; c < n * n; c++) { const has = st.cnt[p][c] > 0, want = L.tgt[p][c]; if (has && !want) { o.extra++; o.per[p].extra++; } else if (!has && want) { o.missing++; o.per[p].missing++; } }
    for (let i = 0; i < L.n3; i++) if (st.t[i]) o.cubes++;
    o.ok = !o.extra && !o.missing;
    return o;
  }
  const count = st => { let c = 0; for (let i = 0; i < st.L.n3; i++) if (st.t[i]) c++; return c; };

  // =========================================================================
  // The solver: every stroke there is (each run on each face), a beam of the best blocks, depth by depth
  // =========================================================================
  // all strokes worth trying on this block, each with what it would take → [{ s, take }]
  function moves(st) {
    const n = st.n, out = [];
    for (let d = 0; d < 6; d++) {
      const has = [];
      for (let u = 0; u < n; u++) { has.push([]); for (let v = 0; v < n; v++) { const one = []; line(st.t, n, d, u, v, one); has[u].push(one.length > 0); } }
      for (let o = 0; o < 2; o++) for (let r = 0; r < n; r++) for (let a = 0; a < n; a++) {
        if (!(o ? has[r][a] : has[a][r])) continue;
        for (let b = a; b < n; b++) {
          if (!(o ? has[r][b] : has[b][r])) continue;    // a run ends on stone
          if (b === a && o === 1) continue;              // a single square once
          out.push(o ? { d, u0: r, v0: a, u1: r, v1: b } : { d, u0: a, v0: r, u1: b, v1: r });
        }
      }
    }
    return out;
  }
  const hashOf = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t[i] ? i + 1 : 0; h = Math.imul(h, 16777619); } return h >>> 0; };
  function clone(st) { return { L: st.L, n: st.n, t: st.t.slice(), cnt: st.cnt.map(a => a.slice()), past: st.past.slice(), cracks: 0 }; }
  // beam search → { par, sol: [strokes], end: [blocks that fit] } or null (a generator: it yields now and then)
  function* solve(L, o) {
    o = o || {};
    const B = o.beam || 24, max = o.max || 40;
    let beam = [start(L)];
    if (judge(beam[0]).ok) return { par: 0, sol: [], ends: [beam[0]] };
    for (let depth = 1; depth <= max; depth++) {
      const next = new Map(), wins = [];
      for (const st of beam) {
        const all = moves(st);
        for (const s of all) {
          const r = preview(st, s);
          if (!r.take.length || r.crack) continue;
          const c = clone(st); strike(c, s);
          const h = hashOf(c.t); if (next.has(h)) continue;
          const j = judge(c); let bad = 0; for (let i = 0; i < L.n3; i++) if (c.t[i] && !L.M[i]) bad++; c.score = j.extra * 20 + bad * 4 + j.cubes * 0.01;
          next.set(h, c);
          if (j.ok) wins.push(c);
        }
        yield depth;
      }
      if (wins.length) { wins.sort((a, b) => count(a) - count(b)); return { par: depth, sol: wins[0].past.map(m => m.s), ends: wins }; }
      beam = [...next.values()].sort((a, b) => a.score - b.score).slice(0, B);
      if (!beam.length) return null;
    }
    return null;
  }
  // the lightest body the strokes can reach while the shadows hold: greedy runs with a little chance → { light, sol }
  function* lighten(L, ends, o) {
    o = o || {};
    let best = null;
    const tries = o.tries || 4;
    for (const e of ends.slice(0, o.ends || 3)) for (let k = 0; k < tries; k++) {
      const r = K.rng('shadowcarver-light:' + k), st = clone(e);
      st.past = e.past.slice();
      for (let guard = 0; guard < L.n3; guard++) {
        const opts = [];
        for (const s of moves(st)) { const p = preview(st, s); if (p.take.length && !p.crack) opts.push([s, p.take.length + p.fell.length]); }
        yield 0;
        if (!opts.length) break;
        opts.sort((a, b) => b[1] - a[1]);
        const pick = k === 0 ? opts[0] : opts[Math.min(opts.length - 1, r.int(Math.min(3, opts.length)))];
        strike(st, pick[0]);
      }
      const c = count(st);
      if (!best || c < best.light) best = { light: c, sol: st.past.map(m => m.s) };
    }
    return best;
  }
  function run(gen) { for (;;) { const r = gen.next(); if (r.done) return r.value; } }
  // the stroke a star needs, by difficulty (0 relaxed, 1 normal, 2 hard)
  const parOf = (par, diff) => par + [2, 1, 0][diff == null ? 1 : diff];
  // stars as bits: 1 the shadows fit, 2 within the strokes, 4 as light as it gets
  function starsOf(st, lv, diff) {
    if (!judge(st).ok) return 0;
    let s = 1;
    if (strokes(st) <= parOf(lv.par, diff)) s |= 2;
    if (count(st) <= lv.light) s |= 4;
    return s;
  }
  const starCount = b => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1);

  // =========================================================================
  // Blocks made by a program: the quarry (endless) and the daily. Pictures from the library, turned until they fit.
  // =========================================================================
  function flipRows(rows) { return rows.map(r => r.slice().reverse()); }
  function turnRows(rows) { const n = rows.length; return rows.map((r, i) => r.map((v, j) => rows[n - 1 - j][i])); }
  // → a block with its par and its lightest body worked out (a generator: it yields now and then), or null
  function* invent(lib, seed, n, extra) {
    const r = K.rng('shadowcarver-invent:' + seed), pool = lib.filter(p => p.n === n), found = [];
    if (pool.length < 3) return null;
    for (let k = 0; k < 60 && found.length < 8; k++) {
      const a = r.pick(pool), b = r.pick(pool), c = r.pick(pool);
      if (a === b || b === c || a === c) continue;
      let s = pic(b.p, n), t = pic(c.p, n);
      if (r() < 0.5) s = flipRows(s);
      { const q = r.int(4); for (let m = 0; m < q; m++) t = turnRows(t); }
      for (const top of r() < 0.5 ? [rowsText(t), null] : [null]) {
        const spec = Object.assign({ n, name: (top ? c.name + ', ' : '') + a.name + ' and ' + b.name, front: a.p, side: rowsText(s), top }, extra || {});
        const L = make(spec);
        yield 0;
        if (L.loss || L.lostGold || L.F.reduce((x, v) => x + v, 0) === L.n3) continue;
        found.push(spec); break;
      }
    }
    for (const spec of found.slice(0, 3)) { const d = yield* finish(spec, { max: 18 }); if (d) return d; }
    return extra && Object.keys(extra).length ? yield* invent(lib, seed + '+', n, null) : null;
  }
  // a made block with its par and lightest body worked out → spec with par, light (a generator)
  function* finish(spec, o) {
    const L = make(spec), S = yield* solve(L, Object.assign({ beam: 8, max: 24 }, o));
    if (!S) return null;
    const lt = yield* lighten(L, S.ends, { tries: 2, ends: 1 });
    return Object.assign({}, spec, { par: S.par, sol: S.sol, light: lt ? lt.light : count(S.ends[0]) });
  }
  // the quarry: a block after a block, larger and stranger as it goes
  function quarrySpec(lib, k, seed) {
    const n = k <= 3 ? 4 : k <= 10 ? 5 : 6, r = K.rng('shadowcarver-q:' + seed + ':' + k), ex = {};
    const roll = r.int(7);
    if (k > 2 && roll === 1) ex.cells = { [[1 + r.int(n - 2), 1 + r.int(n - 2), 1 + r.int(n - 2)].join(',')]: 'A' };
    if (k > 4 && roll === 2) ex.layers = '.'.repeat(2 + r.int(n - 3)) + 'B';
    if (k > 6 && roll === 3) ex.hang = 1;
    return invent(lib, 'q' + seed + ':' + k, n, ex);
  }
  const dailySpec = (lib, day) => invent(lib, 'day:' + day, 5, K.rng('shadowcarver-dex:' + day).int(3) === 0 ? { layers: '..B' } : {});

  // =========================================================================
  // What is kept, on all devices: { at: levels open, s: { no: star bits }, k: { no: fewest strokes },
  //   d: { day: star bits }, qb: most blocks in one quarry run }. Older saves: what still means something stays.
  // =========================================================================
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  function clean(raw, count) {
    raw = isObj(raw) ? raw : {};
    const max = count || 999, o = { at: K.clamp(Math.floor(raw.at) || 1, 1, max), s: {}, k: {}, d: {}, qb: K.clamp(Math.floor(raw.qb) || 0, 0, 99999) };
    if (isObj(raw.s)) Object.keys(raw.s).forEach(k => { if (/^\d{1,3}$/.test(k) && +k >= 1 && +k <= max) { const v = raw.s[k] | 0; if (v > 0) o.s[k] = (v & 7) | 1; } });
    if (isObj(raw.k)) Object.keys(raw.k).forEach(k => { if (/^\d{1,3}$/.test(k) && +k >= 1 && +k <= max && raw.k[k] > 0) o.k[k] = Math.min(999, raw.k[k] | 0); });
    if (isObj(raw.d)) Object.keys(raw.d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) { const v = raw.d[k] | 0; if (v > 0) o.d[k] = (v & 7) | 1; } });
    Object.keys(o.s).forEach(k => { if (+k >= o.at && +k < max) o.at = +k + 1; });
    return o;
  }
  function merge(a, b, count) {
    const o = clean(a, count), x = clean(b, count);
    o.at = Math.max(o.at, x.at); o.qb = Math.max(o.qb, x.qb);
    Object.keys(x.s).forEach(k => { o.s[k] = (o.s[k] || 0) | x.s[k]; });
    Object.keys(x.k).forEach(k => { o.k[k] = Math.min(o.k[k] || 1e9, x.k[k]); });
    Object.keys(x.d).forEach(k => { o.d[k] = (o.d[k] || 0) | x.d[k]; });
    return o;
  }

  const Game = { STONE, BRITTLE, GOLD, GLASS, BLUE, GREEN, AMBER, EYE, HARD, STOPS, CODE, DIRS,
    pic, toCells, toRows, rowsText, cellOf, xyz, idx, make, held, shadow, start, strokes, faceAxes, line, squares, reach, falls, preview, strike, undo, judge, count,
    moves, solve, lighten, run, parOf, starsOf, starCount, flipRows, turnRows, invent, finish, quarrySpec, dailySpec, clean, merge, clone };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('shadowcarver.css');
  const ID = 'shadowcarver', LEVELS_URL = './txt/widgets/shadowcarver/shadowcarver-levels.js';
  const LAMPS = ['Top', 'Front', 'Side'];
  // ---- small 3D math: column-major 4×4 like GL
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, near, far) { const f = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = f / asp; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o; },
    view(eye, r, u, f) { const o = new Float32Array(16); o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2]; o[12] = -dot(r, eye); o[13] = -dot(u, eye); o[14] = dot(f, eye); o[15] = 1; return o; },
    trans(x, y, z) { const o = M4.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
    id() { const o = new Float32Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; },
    rotX(a) { const o = M4.id(), c = Math.cos(a), s = Math.sin(a); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o; },
    rotY(a) { const o = M4.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; },
    rotZ(a) { const o = M4.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o; },
    inv(m) {
      const o = new Float32Array(16), a = m;
      const b0 = a[0] * a[5] - a[1] * a[4], b1 = a[0] * a[6] - a[2] * a[4], b2 = a[0] * a[7] - a[3] * a[4], b3 = a[1] * a[6] - a[2] * a[5], b4 = a[1] * a[7] - a[3] * a[5], b5 = a[2] * a[7] - a[3] * a[6];
      const b6 = a[8] * a[13] - a[9] * a[12], b7 = a[8] * a[14] - a[10] * a[12], b8 = a[8] * a[15] - a[11] * a[12], b9 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      let d = b0 * b11 - b1 * b10 + b2 * b9 + b3 * b8 - b4 * b7 + b5 * b6; if (!d) return M4.id(); d = 1 / d;
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b9) * d; o[1] = (-a[1] * b11 + a[2] * b10 - a[3] * b9) * d; o[2] = (a[13] * b5 - a[14] * b4 + a[15] * b3) * d; o[3] = (-a[9] * b5 + a[10] * b4 - a[11] * b3) * d;
      o[4] = (-a[4] * b11 + a[6] * b8 - a[7] * b7) * d; o[5] = (a[0] * b11 - a[2] * b8 + a[3] * b7) * d; o[6] = (-a[12] * b5 + a[14] * b2 - a[15] * b1) * d; o[7] = (a[8] * b5 - a[10] * b2 + a[11] * b1) * d;
      o[8] = (a[4] * b10 - a[5] * b8 + a[7] * b6) * d; o[9] = (-a[0] * b10 + a[1] * b8 - a[3] * b6) * d; o[10] = (a[12] * b4 - a[13] * b2 + a[15] * b0) * d; o[11] = (-a[8] * b4 + a[9] * b2 - a[11] * b0) * d;
      o[12] = (-a[4] * b9 + a[5] * b7 - a[6] * b6) * d; o[13] = (a[0] * b9 - a[1] * b7 + a[2] * b6) * d; o[14] = (-a[12] * b3 + a[13] * b1 - a[14] * b0) * d; o[15] = (a[8] * b3 - a[9] * b1 + a[10] * b0) * d;
      return o;
    },
    apply(m, p, w) { w = w == null ? 1 : w; const x = p[0], y = p[1], z = p[2]; return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w]; }
  };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  const ease = k => 1 - Math.pow(1 - k, 3);

  // ---- the look of the world (its own colors in both themes)
  const MAT = {   // r, g, b of each material in the 2D picture and the chips
    1: [184, 171, 152], 2: [226, 214, 190], 3: [217, 168, 62], 4: [180, 220, 232], 5: [112, 142, 186], 6: [124, 162, 104], 7: [214, 154, 76], 8: [64, 64, 72], 9: [62, 64, 72]
  };
  const INK = { shadow: 'rgba(24,17,13,0.84)', chalk: 'rgba(250,240,218,0.95)', gold: 'rgba(255,206,110,1)', extra: 'rgba(255,120,80,0.95)', wall: '#c9b99f', lamp: ['#ffd9a0', '#ffe6bf', '#ffe1b0'] };
  const COLORED = ['#ffbf66', '#8fb8ff', '#9fdc8a'];   // the lamps of the colored stone: amber top, blue front, green side

  // =========================================================================
  // The 3D view: WebGL, or the canvas when there is none. View(canvas) → { scene, body, shadows, draw, pick, project }
  // =========================================================================
  const VS = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aInf; attribute vec2 aUV;
uniform mat4 uVP; uniform mat4 uModel;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vUV; varying vec4 vI;
void main(){ vec4 w = uModel * vec4(aPos, 1.0); vW = w.xyz; vN = (uModel * vec4(aNrm, 0.0)).xyz; vL = aPos; vUV = aUV; vI = aInf; gl_Position = uVP * w; }`;
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uL0; uniform vec3 uL1; uniform vec3 uL2; uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uAmb; uniform vec3 uEye;
uniform float uGrid; uniform float uVein; uniform float uAlpha; uniform float uTime;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vUV; varying vec4 vI;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 n = normalize(vN); float m = floor(vI.y + 0.5); float fl = floor(vI.z + 0.5);
  vec3 p = vL; float g = n3(p * 6.0) * 0.55 + n3(p * 19.0) * 0.3 + n3(p * 47.0) * 0.15;
  vec3 col = vec3(0.68, 0.645, 0.59) * (0.86 + 0.2 * g);
  col += vec3(0.03, 0.02, 0.0) * sin(p.y * 4.2 + n3(p * 1.3) * 3.0);
  col *= 1.0 - 0.1 * step(0.93, h3(floor(p * 17.0)));
  float spec = 0.0;
  if (m > 1.5 && m < 2.5) { float v = abs(sin((p.x * 1.7 + p.z * 1.1) * 3.1 + n3(p * 2.3) * 6.0)) * abs(sin((p.z * 1.9 - p.x * 0.7) * 2.6 + n3(p * 3.1) * 5.0));
    col = vec3(0.90, 0.85, 0.74) * (0.92 + 0.1 * g); col = mix(col, vec3(0.42, 0.33, 0.24), smoothstep(0.05, 0.0, v)); }
  else if (m > 2.5 && m < 3.5) { col = vec3(0.86, 0.64, 0.2) * (0.85 + 0.25 * g); spec = 1.0; }
  else if (m > 3.5 && m < 4.5) { col = vec3(0.72, 0.88, 0.94); spec = 0.8; }
  else if (m > 4.5 && m < 5.5) { col = vec3(0.40, 0.53, 0.74) * (0.85 + 0.25 * g); col *= 1.0 - 0.28 * step(0.72, fract(p.y * 3.0)); }
  else if (m > 5.5 && m < 6.5) { col = vec3(0.45, 0.62, 0.38) * (0.85 + 0.25 * g); col *= 1.0 - 0.28 * step(0.72, fract((p.x + p.z) * 3.0)); }
  else if (m > 6.5 && m < 7.5) { col = vec3(0.84, 0.58, 0.26) * (0.85 + 0.25 * g); vec2 c = fract(vUV * 3.0) - 0.5; col *= 1.0 - 0.3 * step(length(c), 0.17); }
  else if (m > 7.5 && m < 8.5) { col = vec3(0.23, 0.23, 0.26) * (0.9 + 0.2 * g); spec = 0.7; }
  else if (m > 8.5) { col = vec3(0.2, 0.21, 0.25) * (0.8 + 0.4 * g); col += vec3(0.5, 0.52, 0.6) * step(0.9, h3(floor(p * 23.0))); spec = 0.45; }
  vec3 v = normalize(uEye - vW);
  vec3 li = uAmb + uC0 * max(dot(n, uL0), 0.0) + uC1 * max(dot(n, uL1), 0.0) + uC2 * max(dot(n, uL2), 0.0);
  float ao = mix(0.42, 1.0, vI.x);
  vec3 c = col * li * ao;
  if (spec > 0.0) { float s = pow(max(dot(n, normalize(uL1 + v)), 0.0), 40.0) + pow(max(dot(n, normalize(uL2 + v)), 0.0), 40.0) + pow(max(dot(n, normalize(uL0 + v)), 0.0), 40.0); c += spec * s * vec3(1.0, 0.92, 0.75) * 0.6; }
  float e = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
  c *= mix(uGrid > 0.5 ? 0.62 : 0.84, 1.0, smoothstep(0.0, uGrid > 0.5 ? 0.07 : 0.045, e));
  if (fl > 0.5 && fl < 1.5) { c = mix(c, vec3(1.0, 0.62, 0.25), 0.55 + 0.1 * sin(uTime * 9.0)); c *= mix(0.55, 1.0, smoothstep(0.0, 0.1, e)); }
  else if (fl > 2.5 && fl < 3.5) { c = mix(c, vec3(1.0, 0.8, 0.45), 0.35); c *= 1.0 - 0.25 * step(0.6, fract((vUV.x + vUV.y) * 2.5)); }
  else if (fl > 3.5) { c = mix(c, vec3(1.0, 0.12, 0.08), 0.62 + 0.12 * sin(uTime * 14.0)); c *= mix(0.45, 1.0, smoothstep(0.0, 0.1, e)); }
  else if (fl > 1.5 && fl < 2.5) { c = mix(c, vec3(0.95, 0.32, 0.2), 0.32); c *= 1.0 - 0.22 * step(0.66, fract((vUV.x - vUV.y) * 3.0)); }
  float a = uAlpha;
  if (m > 3.5 && m < 4.5) { float fr = pow(1.0 - abs(dot(n, v)), 2.0); a = 0.2 + 0.45 * fr + 0.35 * (1.0 - smoothstep(0.0, 0.06, e)); c = mix(c, vec3(1.0), 0.25 * fr); }
  gl_FragColor = vec4(c, a);
}`;
  const PVS = `attribute vec3 aPos; uniform mat4 uVP; varying vec3 vW; void main(){ vW = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;
  const PFS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex; uniform float uHas; uniform vec3 uO; uniform vec3 uU; uniform vec3 uV; uniform float uN;
uniform vec3 uBase; uniform vec3 uLit; uniform vec3 uPool; uniform float uR; uniform float uDim; uniform vec3 uBg; uniform float uFar;
varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float d = length(vW - uPool) / uR;
  float lit = uDim + (1.0 - uDim) * exp(-d * d);
  vec2 q = floor(vW.xz * 9.0 + vW.yy * 9.0);
  vec3 col = uBase * (0.94 + 0.08 * h(q)) * uLit * lit;
  vec2 st = vec2(dot(vW - uO, uU), dot(vW - uO, uV)) / uN;
  if (uHas > 0.5 && st.x > 0.0 && st.x < 1.0 && st.y > 0.0 && st.y < 1.0) { vec4 t = texture2D(uTex, st); col = mix(col, t.rgb * mix(1.0, lit, 0.5), t.a); }
  col = mix(col, uBg, smoothstep(uFar * 0.55, uFar, length(vW.xz - uPool.xz)));
  gl_FragColor = vec4(col, 1.0);
}`;

  function View(canvas, opts) {
    opts = opts || {};
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: true, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: !!opts.keep }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (opts.flat) gl = null;
    const V = { gl: !!gl, n: 5, H: 4, G: 1.6, w: 1, h: 1, k: 1, vp: M4.id(), ivp: M4.id(), model: M4.id(), imodel: M4.id(), eye: [0, 0, 10], cam: null, walls: [1, 1], lost: false };
    let g2 = gl ? null : canvas.getContext('2d');
    let prog = null, pprog = null, buf = null, gbuf = null, dbuf = null, count = 0, gcount = 0, dcount = 0, texs = [], stand = null, standN = 0, rod = null, rodN = 0;
    let faces = [], gfaces = [], dfaces = [];   // for the 2D picture
    const shadowCanvas = [0, 1, 2].map(() => document.createElement('canvas'));
    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function link(vs, fs) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, a = {}; const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const x = gl.getActiveAttrib(p, i); a[x.name] = gl.getAttribLocation(p, x.name); } return { p, u, a }; }
    function setup() {
      try {
        prog = link(VS, FS); pprog = link(PVS, PFS);
        buf = gl.createBuffer(); gbuf = gl.createBuffer(); dbuf = gl.createBuffer(); stand = gl.createBuffer(); rod = gl.createBuffer();
        texs = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
        V.planes = gl.createBuffer();
      } catch (e) { console.warn('shadowcarver: no WebGL', e && e.message); gl = null; V.gl = false; g2 = canvas.getContext('2d'); }
    }
    if (gl) {
      setup();
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); V.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { V.lost = false; setup(); if (V.again) V.again(); });
    }
    // ---- the scene: a block of n on a plinth (or a hook), H above the floor
    V.scene = function (n, hang) {
      V.n = n; V.H = Math.round(n * 0.95 + 1); V.G = 1 + n * 0.55; V.hang = !!hang;
      const c = n / 2, H = V.H;
      // the glass plinth (a plate and a column) or the iron rod of a hanging piece, as boxes
      const boxes = hang ? [] : [[-c - 0.2, H - 0.32, -c - 0.2, c + 0.2, H - 0.06, c + 0.2], [-0.7, 0, -0.7, 0.7, H - 0.32, 0.7], [-c * 0.8, 0, -c * 0.8, c * 0.8, 0.12, c * 0.8]];
      standData = boxMesh(boxes, 4);
      if (gl && !V.lost) { gl.bindBuffer(gl.ARRAY_BUFFER, stand); gl.bufferData(gl.ARRAY_BUFFER, standData, gl.STATIC_DRAW); }
      standN = standData.length / 13;
    };
    let standData = new Float32Array(0), rodData = new Float32Array(0);
    V.rod = function (top) { rodData = top ? boxMesh([[top[0] - 0.09, top[1], top[2] - 0.09, top[0] + 0.09, V.H + V.n + 40, top[2] + 0.09]], 8) : new Float32Array(0); if (gl && !V.lost) { gl.bindBuffer(gl.ARRAY_BUFFER, rod); gl.bufferData(gl.ARRAY_BUFFER, rodData, gl.STATIC_DRAW); } rodN = rodData.length / 13; };
    function boxMesh(boxes, mat) {
      const out = [];
      boxes.forEach(b => {
        const [x0, y0, z0, x1, y1, z1] = b;
        const quads = [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]]];
        quads.forEach(q => { const uv = [[0, 0], [0, 1], [1, 1], [1, 0]]; [0, 1, 2, 0, 2, 3].forEach(k => { out.push(q[k][0], q[k][1], q[k][2], q[4][0], q[4][1], q[4][2], 1, mat, 0, 0, uv[k][0], uv[k][1], 0); }); });
      });
      return new Float32Array(out);
    }
    // ---- the cubes: faces that see daylight, with corners darkened by their neighbors
    // types: current materials (0: none); flags: per cube 0, 1 would go, 2 must go, 3 chosen
    function mesh(types, flags, n, only) {
      const out = [], gout = [], f2 = [], g2f = [];
      const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= n || y >= n || z >= n ? 0 : types[x + n * (y + n * z)]);
      const solid = (x, y, z) => { const t = at(x, y, z); return t && t !== GLASS ? 1 : 0; };
      for (let i = 0; i < n * n * n; i++) {
        const t = types[i]; if (!t || (only && !only[i])) continue;
        const x = i % n, y = ((i / n) | 0) % n, z = (i / (n * n)) | 0, fl = flags ? flags[i] : 0, glass = t === GLASS;
        for (let f = 0; f < 6; f++) {
          const d = DIRS[f], o = at(x + d[0], y + d[1], z + d[2]);
          if (o && (glass || o !== GLASS)) continue;
          if (only && o && only[x + d[0] + n * (y + d[1] + n * (z + d[2]))]) continue;
          // the four corners of the face, in order, with the two axes of the face
          const a = f >> 1, u = (a + 1) % 3, w = (a + 2) % 3, s = f & 1 ? 0 : 1, corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
          const quad = corners.map(cw => {
            const p = [x, y, z]; p[a] += s; p[u] += cw[0]; p[w] += cw[1];
            // the three neighbors out in front of the face at this corner
            const q = [x, y, z]; q[a] += d[a]; const du = cw[0] ? 1 : -1, dw = cw[1] ? 1 : -1;
            const s1 = q.slice(); s1[u] += du; const s2 = q.slice(); s2[w] += dw; const cc = q.slice(); cc[u] += du; cc[w] += dw;
            const o1 = solid(s1[0], s1[1], s1[2]), o2 = solid(s2[0], s2[1], s2[2]), o3 = solid(cc[0], cc[1], cc[2]);
            const ao = o1 && o2 ? 0 : (3 - o1 - o2 - o3) / 3;
            return { p, ao, uv: cw };
          });
          const target = glass ? gout : out, ord = f & 1 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3];
          ord.forEach(k => { const c = quad[k]; target.push(c.p[0] - n / 2, c.p[1] + V.H, c.p[2] - n / 2, d[0], d[1], d[2], c.ao, t, fl, 0, c.uv[0], c.uv[1], 0); });
          if (!gl) (glass ? g2f : f2).push({ q: quad.map(c => [c.p[0] - n / 2, c.p[1] + V.H, c.p[2] - n / 2]), ao: quad.reduce((s2, c) => s2 + c.ao, 0) / 4, t, fl, f });
        }
      }
      return { out: new Float32Array(out), gout: new Float32Array(gout), f2, g2f };
    }
    V.body = function (types, flags) {
      const m = mesh(types, flags, V.n);
      if (gl && !V.lost) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, m.out, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, gbuf); gl.bufferData(gl.ARRAY_BUFFER, m.gout, gl.DYNAMIC_DRAW); }
      count = m.out.length / 13; gcount = m.gout.length / 13; faces = m.f2; gfaces = m.g2f;
    };
    // pieces that fall: their own mesh, moved by V.debrisAt
    V.debris = function (types, only) {
      const m = mesh(types, null, V.n, only);
      const all = new Float32Array(m.out.length + m.gout.length); all.set(m.out); all.set(m.gout, m.out.length);
      if (gl && !V.lost) { gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferData(gl.ARRAY_BUFFER, all, gl.DYNAMIC_DRAW); }
      dcount = all.length / 13; dfaces = m.f2.concat(m.g2f);
    };
    V.debrisModel = null;
    // the three shadow pictures (canvases) onto the floor and the walls
    V.shadows = function (canvases) {
      canvases.forEach((c, p) => { shadowCanvas[p] = c; if (gl && !V.lost) { gl.bindTexture(gl.TEXTURE_2D, texs[p]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); } });
    };
    V.size = function (w, h) {
      const k = Math.min(2.5, window.devicePixelRatio || 1, Math.sqrt(3.6e6 / Math.max(1, w * h)));
      V.w = w; V.h = h; V.k = k;
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    };
    // ---- the camera: { yaw, pitch, zoom, look (0 free … 1 straight from a lamp), fit: points to frame }
    V.camera = function (cam) {
      V.cam = cam;
      const yaw = cam.yaw, pitch = cam.pitch, n = V.n, H = V.H;
      const back = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
      const f = [-back[0], -back[1], -back[2]], r = [Math.cos(yaw), 0, -Math.sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const fov = (30 - 27.5 * (cam.look || 0)) * Math.PI / 180, asp = V.w / V.h;
      const tv = Math.tan(fov / 2), th = tv * asp;
      // what must be seen: the block, and (free) the three shadows
      const c = n / 2, G = V.G;
      V.walls = [back[2] >= 0 ? 1 : -1, back[0] >= 0 ? 1 : -1];
      const zw = -V.walls[0] * (c + G), xw = -V.walls[1] * (c + G);
      let pts = [];
      for (let k = 0; k < 8; k++) pts.push([k & 1 ? c : -c, H + (k & 2 ? n : 0), k & 4 ? c : -c]);
      if (!cam.look) pts = pts.concat([[-c, 0, -c], [c, 0, -c], [c, 0, c], [-c, 0, c]]);
      if (!cam.look && asp > 0.95) pts = pts.concat([[-c, H, zw], [c, H + n, zw], [xw, H, -c], [xw, H + n, c]]);
      const center = [0, H + n / 2, 0];
      let mx = [1e9, -1e9], my = [1e9, -1e9];
      pts.forEach(p => { const q = [p[0] - center[0], p[1] - center[1], p[2] - center[2]], x = dot(q, r), y = dot(q, u); mx = [Math.min(mx[0], x), Math.max(mx[1], x)]; my = [Math.min(my[0], y), Math.max(my[1], y)]; });
      const z = cam.zoom || 1, mid = [(mx[0] + mx[1]) / 2, (my[0] + my[1]) / 2], pull = K.clamp((z - 1) / 1.5, 0, 1) * (cam.look ? 1 : 0.7);
      const tgt = [center[0] + (r[0] * mid[0] + u[0] * mid[1]) * (1 - pull), center[1] + (r[1] * mid[0] + u[1] * mid[1]) * (1 - pull), center[2] + (r[2] * mid[0] + u[2] * mid[1]) * (1 - pull)];
      let d = 1;
      const pad = cam.look ? 1.12 : 1.06;
      pts.forEach(p => { const q = [p[0] - tgt[0], p[1] - tgt[1], p[2] - tgt[2]], x = Math.abs(dot(q, r)) * pad, y = Math.abs(dot(q, u)) * pad, zz = dot(q, f); d = Math.max(d, x / th - zz, y / tv - zz); });
      d /= z;
      if (cam.pan) { tgt[0] += r[0] * cam.pan[0] + u[0] * cam.pan[1]; tgt[1] += r[1] * cam.pan[0] + u[1] * cam.pan[1]; tgt[2] += r[2] * cam.pan[0] + u[2] * cam.pan[1]; }
      const eye = [tgt[0] + back[0] * d, tgt[1] + back[1] * d, tgt[2] + back[2] * d];
      V.eye = eye; V.dist = d; V.basis = { r, u, f };
      const near = Math.max(0.1, d - n * 3), far = d + n * 6 + 60;
      V.vp = M4.mul(M4.persp(fov, asp, near, far), M4.view(eye, r, u, f));
      V.ivp = M4.inv(V.vp);
    };
    V.setModel = function (m) { V.model = m || M4.id(); V.imodel = M4.inv(V.model); };
    // world → screen (CSS pixels) or null behind the camera
    V.project = function (p) { const q = M4.apply(V.vp, p); if (q[3] <= 0.01) return null; return [(q[0] / q[3] * 0.5 + 0.5) * V.w, (1 - (q[1] / q[3] * 0.5 + 0.5)) * V.h, q[2] / q[3]]; };
    V.projectLocal = function (p) { return V.project(M4.apply(V.model, [p[0] - V.n / 2, p[1] + V.H, p[2] - V.n / 2]).slice(0, 3)); };
    // screen → the cube and face under it: { i, f } or null
    V.pick = function (sx, sy, types) {
      const nx = sx / V.w * 2 - 1, ny = 1 - sy / V.h * 2, a = M4.apply(V.ivp, [nx, ny, -1]), b = M4.apply(V.ivp, [nx, ny, 1]);
      let o = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], e = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
      o = M4.apply(V.imodel, o); e = M4.apply(V.imodel, e);
      const n = V.n, ro = [o[0] + n / 2, o[1] - V.H, o[2] + n / 2], re = [e[0] + n / 2, e[1] - V.H, e[2] + n / 2], dir = [re[0] - ro[0], re[1] - ro[1], re[2] - ro[2]];
      // into the box [0, n]³
      let t0 = 0, t1 = 1, enter = -1;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(dir[k]) < 1e-12) { if (ro[k] < 0 || ro[k] > n) return null; continue; }
        let ta = (0 - ro[k]) / dir[k], tb = (n - ro[k]) / dir[k], fa = 2 * k + 1, fb = 2 * k;
        if (ta > tb) { const s = ta; ta = tb; tb = s; const q = fa; fa = fb; fb = q; }
        if (ta > t0) { t0 = ta; enter = fa; }
        if (tb < t1) t1 = tb;
        if (t0 > t1) return null;
      }
      const p = [ro[0] + dir[0] * (t0 + 1e-6), ro[1] + dir[1] * (t0 + 1e-6), ro[2] + dir[2] * (t0 + 1e-6)];
      const c = p.map(v => K.clamp(Math.floor(v), 0, n - 1)), step = dir.map(v => (v > 0 ? 1 : -1));
      const tMax = [0, 1, 2].map(k => (Math.abs(dir[k]) < 1e-12 ? 1e9 : ((step[k] > 0 ? c[k] + 1 : c[k]) - ro[k]) / dir[k]));
      const tDelta = [0, 1, 2].map(k => (Math.abs(dir[k]) < 1e-12 ? 1e9 : Math.abs(1 / dir[k])));
      let face = enter;
      for (let guard = 0; guard < n * 3 + 3; guard++) {
        if (c[0] < 0 || c[1] < 0 || c[2] < 0 || c[0] >= n || c[1] >= n || c[2] >= n) return null;
        const i = c[0] + n * (c[1] + n * c[2]);
        if (types[i]) return { i, f: face < 0 ? 4 : face };
        const k = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
        c[k] += step[k]; tMax[k] += tDelta[k]; face = 2 * k + (step[k] > 0 ? 1 : 0);
      }
      return null;
    };
    // ---- a picture
    const LAMPDIR = () => [[0, 1, 0], [0, 0, V.walls[0]], [V.walls[1], 0, 0]];
    V.draw = function (o) {
      o = o || {};
      if (!gl) return draw2d(o);
      if (V.lost) return;
      const n = V.n, c = n / 2, H = V.H, G = V.G, walls = V.walls;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const bg = o.bg || [0.075, 0.062, 0.055];
      gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      // floor and walls
      const P = pprog; gl.useProgram(P.p);
      gl.uniformMatrix4fv(P.u.uVP, false, V.vp);
      gl.uniform3fv(P.u.uBg, bg); gl.uniform1f(P.u.uN, n);
      const lc = o.lampColors || [[1, 0.86, 0.66], [1, 0.9, 0.74], [1, 0.88, 0.7]];
      const zw = -walls[0] * (c + G), xw = -walls[1] * (c + G), R = c + G + 2, top = H + n + G + 3;
      const planes = [
        { v: [-60, 0, -60, 60, 0, -60, 60, 0, 60, -60, 0, -60, 60, 0, 60, -60, 0, 60], O: [-c, 0.01, -c], U: [1, 0, 0], W: [0, 0, 1], p: 0, base: [0.30, 0.25, 0.21], pool: [0, 0, 0], r: n * 1.25, dim: 0.22, far: n * 4 + 12 },
        { v: [-R * walls[1], 0, zw, R * walls[1] * -1 + (c + G) * 2 * walls[1] * 0, 0, zw, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], O: [-c, H + n, zw], U: [1, 0, 0], W: [0, -1, 0], p: 1, base: [0.79, 0.73, 0.63], pool: [0, H + n / 2, zw], r: n * 1.05, dim: 0.16, far: 1e4 },
        { v: null, O: [xw, H + n, c], U: [0, 0, -1], W: [0, -1, 0], p: 2, base: [0.76, 0.70, 0.60], pool: [xw, H + n / 2, 0], r: n * 1.05, dim: 0.16, far: 1e4 }
      ];
      // the back wall runs from the corner with the side wall to well past the block; the side wall too
      const xa = xw, xb = -xw + walls[1] * 0 + (xw > 0 ? -(c + G + 14) : c + G + 14), za = zw, zb = zw > 0 ? -(c + G + 14) : c + G + 14;
      planes[1].v = quad([xa, 0, zw], [xb, 0, zw], [xb, top, zw], [xa, top, zw]);
      planes[2].v = quad([xw, 0, za], [xw, 0, zb], [xw, top, zb], [xw, top, za]);
      planes[0].v = quad([-60, 0, -60], [60, 0, -60], [60, 0, 60], [-60, 0, 60]);
      planes.forEach(pl => {
        gl.bindBuffer(gl.ARRAY_BUFFER, V.planes); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pl.v), gl.STREAM_DRAW);
        gl.enableVertexAttribArray(P.a.aPos); gl.vertexAttribPointer(P.a.aPos, 3, gl.FLOAT, false, 12, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[pl.p]); gl.uniform1i(P.u.uTex, 0);
        gl.uniform1f(P.u.uHas, o.noShadows ? 0 : 1);
        gl.uniform3fv(P.u.uO, pl.O); gl.uniform3fv(P.u.uU, pl.U); gl.uniform3fv(P.u.uV, pl.W);
        gl.uniform3fv(P.u.uBase, pl.base); gl.uniform3fv(P.u.uLit, lc[pl.p]); gl.uniform3fv(P.u.uPool, pl.pool); gl.uniform1f(P.u.uR, pl.r); gl.uniform1f(P.u.uDim, pl.dim); gl.uniform1f(P.u.uFar, pl.far);
        gl.drawArrays(gl.TRIANGLES, 0, pl.v.length / 3);
      });
      gl.disableVertexAttribArray(P.a.aPos);
      // the cubes
      const Q = prog; gl.useProgram(Q.p);
      gl.uniformMatrix4fv(Q.u.uVP, false, V.vp);
      const L = LAMPDIR();
      gl.uniform3fv(Q.u.uL0, L[0]); gl.uniform3fv(Q.u.uL1, norm([L[1][0] + 0.25 * walls[1], 0.35, L[1][2]])); gl.uniform3fv(Q.u.uL2, norm([L[2][0], 0.3, L[2][2] + 0.2 * walls[0]]));
      gl.uniform3fv(Q.u.uC0, lc[0].map(v => v * 0.78)); gl.uniform3fv(Q.u.uC1, lc[1].map(v => v * 0.66)); gl.uniform3fv(Q.u.uC2, lc[2].map(v => v * 0.36));
      gl.uniform3fv(Q.u.uAmb, [0.13, 0.125, 0.135]); gl.uniform3fv(Q.u.uEye, V.eye);
      gl.uniform1f(Q.u.uGrid, o.grid ? 1 : 0); gl.uniform1f(Q.u.uVein, o.vein || 0); gl.uniform1f(Q.u.uTime, o.time || 0);
      const run = (b, num, model, alpha) => {
        if (!num) return;
        gl.uniformMatrix4fv(Q.u.uModel, false, model); gl.uniform1f(Q.u.uAlpha, alpha);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        const A = Q.a; [['aPos', 3, 0], ['aNrm', 3, 12], ['aInf', 4, 24], ['aUV', 2, 40]].forEach(x => { gl.enableVertexAttribArray(A[x[0]]); gl.vertexAttribPointer(A[x[0]], x[1], gl.FLOAT, false, 52, x[2]); });
        gl.drawArrays(gl.TRIANGLES, 0, num);
      };
      run(buf, count, V.model, 1);
      run(rod, rodN, V.model, 1);
      if (V.debrisModel) run(dbuf, dcount, V.debrisModel, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      run(stand, standN, M4.id(), 0.3);
      run(gbuf, gcount, V.model, 0.3);
      gl.depthMask(true); gl.disable(gl.BLEND);
      ['aPos', 'aNrm', 'aInf', 'aUV'].forEach(x => gl.disableVertexAttribArray(Q.a[x]));
    };
    function quad(a, b, c2, d) { return [].concat(a, b, c2, a, c2, d); }
    function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    // ---- the same in two dimensions: faces far to near
    function draw2d(o) {
      const g = g2; if (!g) return;
      const n = V.n, c = n / 2, H = V.H, G = V.G, walls = V.walls, k = V.k;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.fillStyle = '#131010'; g.fillRect(0, 0, V.w, V.h);
      const P = p => V.project(p), poly = (pts, fill) => { const q = pts.map(P); if (q.some(x => !x)) return; g.beginPath(); q.forEach((x, i) => (i ? g.lineTo(x[0], x[1]) : g.moveTo(x[0], x[1]))); g.closePath(); g.fillStyle = fill; g.fill(); };
      const zw = -walls[0] * (c + G), xw = -walls[1] * (c + G), top = H + n + G + 3, far = c + G + 14;
      // floor, a pool of light
      const fc = P([0, 0, 0]);
      poly([[-40, 0, -40], [40, 0, -40], [40, 0, 40], [-40, 0, 40]], '#2a221d');
      if (fc) { const gr = g.createRadialGradient(fc[0], fc[1], 0, fc[0], fc[1], V.w * 0.6); gr.addColorStop(0, 'rgba(255,214,160,0.22)'); gr.addColorStop(1, 'rgba(255,214,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, V.w, V.h); }
      poly([[xw, 0, zw], [xw + (xw > 0 ? -far : far) + walls[1] * 0, 0, zw], [xw + (xw > 0 ? -far : far), top, zw], [xw, top, zw]], '#8a7d6a');
      poly([[xw, 0, zw], [xw, 0, zw + (zw > 0 ? -far : far)], [xw, top, zw + (zw > 0 ? -far : far)], [xw, top, zw]], '#7d715f');
      // the shadow pictures, cell by cell
      if (!o.noShadows) [0, 1, 2].forEach(p => {
        const sc = shadowCanvas[p]; if (!sc || !sc.width) return;
        const corner = p === 0 ? [[-c, 0.01, -c], [c, 0.01, -c], [c, 0.01, c], [-c, 0.01, c]] : p === 1 ? [[-c, H + n, zw], [c, H + n, zw], [c, H, zw], [-c, H, zw]] : [[xw, H + n, c], [xw, H + n, -c], [xw, H, -c], [xw, H, c]];
        const q = corner.map(P); if (q.some(x => !x)) return;
        // an affine picture of the canvas onto the first three corners (good enough at this distance)
        g.save(); g.beginPath(); q.forEach((x, i) => (i ? g.lineTo(x[0], x[1]) : g.moveTo(x[0], x[1]))); g.closePath(); g.clip();
        const W = sc.width, Hh = sc.height;
        g.setTransform(k * (q[1][0] - q[0][0]) / W, k * (q[1][1] - q[0][1]) / W, k * (q[3][0] - q[0][0]) / Hh, k * (q[3][1] - q[0][1]) / Hh, k * q[0][0], k * q[0][1]);
        g.drawImage(sc, 0, 0); g.restore(); g.setTransform(k, 0, 0, k, 0, 0);
      });
      const L = LAMPDIR(), eye = V.eye;
      const all = faces.map(x => ({ x, glass: 0 })).concat(gfaces.map(x => ({ x, glass: 1 })));
      if (V.debrisModel) dfaces.forEach(x => all.push({ x, glass: x.t === GLASS ? 1 : 0, deb: 1 }));
      const items = all.map(a => { const m = a.deb ? V.debrisModel : V.model, q = a.x.q.map(p => M4.apply(m, p).slice(0, 3)), cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, cz = (q[0][2] + q[2][2]) / 2; return { a, q, d: (cx - eye[0]) ** 2 + (cy - eye[1]) ** 2 + (cz - eye[2]) ** 2 }; });
      items.sort((u, v) => v.d - u.d);
      items.forEach(it => {
        const x = it.a.x, d = DIRS[x.f], lit = 0.3 + 0.55 * Math.max(0, dot(d, L[0])) + 0.6 * Math.max(0, dot(d, L[1])) + 0.5 * Math.max(0, dot(d, L[2]));
        const base = MAT[x.t] || MAT[1], ao = 0.55 + 0.45 * x.ao, hot = [0, [255, 158, 64], [242, 82, 51], [255, 204, 115], [255, 31, 20]][x.fl] || 0;
        let col = base.map(v => Math.round(Math.min(255, v * lit * ao)));
        if (hot) col = col.map((v, i) => Math.round(v * 0.45 + hot[i] * 0.55));
        const q = it.q.map(P); if (q.some(z => !z)) return;
        g.beginPath(); q.forEach((z, i) => (i ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1]))); g.closePath();
        g.fillStyle = it.a.glass ? 'rgba(190,225,235,0.28)' : 'rgb(' + col.join(',') + ')'; g.fill();
        g.strokeStyle = it.a.glass ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,' + (o.grid ? 0.4 : 0.16) + ')'; g.lineWidth = 1; g.stroke();
      });
    }
    return V;
  }

  // =========================================================================
  // Shadow pictures: what the lamp throws, what is wanted (chalk), too much (hatched), too little (a ring)
  // =========================================================================
  function paintShadow(cv, n, has, want, o) {
    o = o || {};
    const s = o.cell || 24, W = n * s;
    if (cv.width !== W) { cv.width = W; cv.height = W; }
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, W); }
    const at = (c, r) => (o.kind === 0 ? c + n * r : o.kind === 1 ? c + n * (n - 1 - r) : (n - 1 - c) + n * (n - 1 - r));
    // the shadow, a little soft
    g.save();
    if (o.soft) { g.shadowColor = INK.shadow; g.shadowBlur = s * 0.35; }
    g.fillStyle = o.shadow || INK.shadow;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (has[at(c, r)]) g.fillRect(c * s - 0.5, r * s - 0.5, s + 1, s + 1);
    g.restore();
    if (o.warn) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (o.warn[at(c, r)]) { g.fillStyle = 'rgba(255,150,60,0.55)'; g.fillRect(c * s + s * 0.12, r * s + s * 0.12, s * 0.76, s * 0.76); }
    // too much: hatched
    g.save(); g.strokeStyle = o.extra || INK.extra; g.lineWidth = Math.max(1.5, s * 0.1);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = at(c, r); if (!has[i] || want[i]) continue;
      g.save(); g.beginPath(); g.rect(c * s, r * s, s, s); g.clip(); g.beginPath();
      for (let k = -s; k < s * 2; k += s / 3) { g.moveTo(c * s + k, r * s + s); g.lineTo(c * s + k + s, r * s); }
      g.stroke(); g.restore();
    }
    g.restore();
    // wanted: a chalk line around, and a ring where there is no shadow yet
    g.strokeStyle = o.chalk || INK.chalk; g.lineWidth = Math.max(1.5, s * (o.line || 0.11)); g.lineCap = 'round';
    g.beginPath();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!want[at(c, r)]) continue;
      const w = (cc, rr) => cc >= 0 && rr >= 0 && cc < n && rr < n && want[at(cc, rr)];
      if (!w(c, r - 1)) { g.moveTo(c * s, r * s); g.lineTo(c * s + s, r * s); }
      if (!w(c, r + 1)) { g.moveTo(c * s, r * s + s); g.lineTo(c * s + s, r * s + s); }
      if (!w(c - 1, r)) { g.moveTo(c * s, r * s); g.lineTo(c * s, r * s + s); }
      if (!w(c + 1, r)) { g.moveTo(c * s + s, r * s); g.lineTo(c * s + s, r * s + s); }
    }
    g.stroke();
    g.lineWidth = Math.max(1.2, s * 0.08);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = at(c, r); if (want[i] && !has[i]) { g.beginPath(); g.arc(c * s + s / 2, r * s + s / 2, s * 0.24, 0, 7); g.stroke(); } }
    if (o.grid) { g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1; g.beginPath(); for (let k = 1; k < n; k++) { g.moveTo(k * s, 0); g.lineTo(k * s, W); g.moveTo(0, k * s); g.lineTo(W, k * s); } g.stroke(); }
  }

  // =========================================================================
  // Sounds made on the spot: chisel on stone by material, the drill, the saw, falling pieces
  // =========================================================================
  let noiseBuf = null;
  function voice(a) {
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = i % 2 ? w : w * 0.6 + b * 3; } }
    return noiseBuf;
  }
  function knock(a, at, o) {   // a burst of filtered noise
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = voice(a); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, at); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, at + o.d); f.Q.value = o.q || 1.2;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(o.v, at + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, at + o.d);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(at, Math.random() * 0.5); s.stop(at + o.d + 0.05);
  }
  function ring(a, at, o) {   // a tone that fades: the ring of hard stone, metal, glass
    const s = a.createOscillator(), g = a.createGain();
    s.type = o.w || 'sine'; s.frequency.setValueAtTime(o.f, at); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, at + o.d);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(o.v, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + o.d);
    s.connect(g); g.connect(a.destination); s.start(at); s.stop(at + o.d + 0.05);
  }
  // kind: 'cut' (one line, its pitch climbs with a run of good strokes), 'fall', 'crack', 'gold', 'ring' (the walls light up)
  function sfx(kind, mat, up) {
    const a = K.audio(); if (!a) return;
    const t = a.currentTime + 0.005, r = 0.94 + Math.random() * 0.12, k = Math.pow(2, (up || 0) / 12);
    try {
      if (kind === 'cut') {
        if (mat === GLASS) { ring(a, t, { f: 3100 * r, d: 0.3, v: 0.05 }); knock(a, t, { f: 5000, d: 0.04, v: 0.06, q: 3 }); }
        else if (mat === BRITTLE) { knock(a, t, { f: 2600 * r, d: 0.12, v: 0.2, q: 0.8 }); knock(a, t + 0.03, { f: 1700 * r, d: 0.1, v: 0.12, q: 0.8 }); }
        else { knock(a, t, { f: 1150 * r, d: 0.07, v: 0.22, q: 1.1 }); knock(a, t, { f: 320, d: 0.08, v: 0.1, type: 'lowpass' }); }
        ring(a, t, { f: 523.25 * k, d: 0.16, v: 0.05, w: 'triangle' });
        knock(a, t + 0.05, { f: 3200, f2: 1400, d: 0.3, v: 0.018, q: 0.7 });
      } else if (kind === 'fall') {
        knock(a, t, { f: 180, d: 0.3, v: 0.45, type: 'lowpass' }); ring(a, t, { f: 90, f2: 45, d: 0.25, v: 0.16 });
        for (let q = 0; q < 5; q++) knock(a, t + 0.06 + q * 0.045 + Math.random() * 0.03, { f: 900 + Math.random() * 1600, d: 0.05, v: 0.08 });
      } else if (kind === 'crack') {
        knock(a, t, { f: 2400, f2: 600, d: 0.18, v: 0.3, q: 0.6 }); ring(a, t, { f: 140, f2: 70, d: 0.22, v: 0.12, w: 'square' });
      } else if (kind === 'gold') {
        ring(a, t, { f: 1320, d: 0.5, v: 0.05, w: 'triangle' }); ring(a, t, { f: 1980 * 1.004, d: 0.35, v: 0.03 }); knock(a, t, { f: 3000, d: 0.03, v: 0.08 });
      } else if (kind === 'ring') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, q) => ring(a, t + q * 0.07, { f, d: 0.9, v: 0.05, w: 'sine' }));
      } else if (kind === 'hard') {
        ring(a, t, { f: 1760 * r, d: 0.25, v: 0.05, w: 'triangle' }); knock(a, t, { f: 4000, d: 0.03, v: 0.1, q: 2 });
      }
    } catch (e) {}
  }
  // =========================================================================
  // The widget
  // =========================================================================
  const LINE_MS = 55;
  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🗿 Shadow Carver', game: true, sound: true, size: [940, 720],
      html: `
        <div class="ck-stats sc-head">
          <div class="ck-stat sc-what"><span class="ck-k" data-k="what">Level</span><b class="ck-v ck-cut" data-v="what"></b></div>
          <div class="ck-stat sc-strokes"><span class="ck-k" data-k="strokes">Strokes</span><b class="ck-v" data-v="strokes">0</b></div>
        </div>
        <div class="sc-minis">
          ${LAMPS.map((x, p) => `<button type="button" class="sc-mini" data-lamp="${p}" aria-label="${x} lamp"><canvas></canvas></button>`).join('')}
        </div>
        <div class="ck-stage sc-stage">
          <canvas class="sc-gl ck-hold" role="img" aria-label="The block"></canvas>
          <canvas class="sc-fx" aria-hidden="true"></canvas>
          <div class="sc-end" hidden></div>
        </div>
        <div class="ck-bar sc-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="again">${K.icon('restart')}<span>Restart</span></button>
          <button class="ck-tool go sc-next" data-act="next" hidden>${K.icon('next')}<span>Next</span></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Levels', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D && D.state.d[today] ? 'Daily block: done' : 'Daily block', icon: 'calendar', run: () => startDaily() },
        { label: 'Quarry', icon: 'layers', run: () => startQuarry() },
        G && G.kind !== 'level' ? { label: 'Back to the levels', icon: 'left', run: () => startLevel(D.state.at) } : null,
        '-',
        { label: 'Turn back to the start', icon: 'rotate', run: () => { if (G) { G.cam = freshCam(); look(-1); drawSoon(); } } }],
      help: `<p><b>Swipe across the block</b>: the chisel cuts every line under your finger until it breaks out into air. A tap cuts one line.</p>
        <p>Make the three shadows fit the chalk: floor, back wall, side wall. Red is still too much.</p>
        <p>What nothing holds falls. A cut that would leave a hole in a shadow, or lose the gold, cracks and costs a stroke.</p>
        <p>Dark iron stops the chisel. Pale chalk stone breaks out all at once. Glass throws no shadow.</p>
        <p>Stars: the shadows fit · few strokes · a light sculpture (keep carving after it fits). Drag beside the block to turn it.</p>`,
      layout, save, close: () => { studyToken++; inventToken++; },
      back: () => { if (G && G.cam.look) { look(-1); return true; } return false; },
      keys(k) {
        if (!G) return false;
        const c = G.cam;
        if (k === 'ArrowLeft') { c.yaw -= 0.2; look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowRight') { c.yaw += 0.2; look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowUp') { c.pitch = K.clamp(c.pitch + 0.12, 0.05, 1.5); look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowDown') { c.pitch = K.clamp(c.pitch - 0.12, 0.05, 1.5); look(-1, true); drawSoon(); return true; }
        if (k === '+' || k === '=') { c.zoom = K.clamp(c.zoom * 1.15, 0.6, 4); drawSoon(); return true; }
        if (k === '-') { c.zoom = K.clamp(c.zoom / 1.15, 0.6, 4); drawSoon(); return true; }
        if (k === 'u' || k === 'undo') { acts.undo(); return true; }
        if (k === 'r') { acts.again(); return true; }
        if ((k === 'Enter' || k === 'n') && G.won) { acts.next(); return true; }
        if (k === 't' || k === 'f' || k === 's') { const p = { t: 0, f: 1, s: 2 }[k]; look(G.cam.look && G.cam.lamp === p ? -1 : p); return true; }
        return false;
      }
    });
    if (!F) return;

    let D = null;
    const P = K.prefs(ID, { diff: 1, grid: 0, game: null });
    const stage = F.q('.sc-stage'), glc = F.q('.sc-gl'), fxc = F.q('.sc-fx'), fx = fxc.getContext('2d'), endEl = F.q('.sc-end');
    const V = View(glc);
    V.again = () => { if (G) { meshUp(); shadowsUp(); drawSoon(); } };
    const minis = F.qa('.sc-mini').map(b => ({ b, c: b.querySelector('canvas') }));
    const wallCanvas = [0, 1, 2].map(() => document.createElement('canvas'));
    const Lp = F.loop(step, false);
    let LEVELS = [], LIB = [], G = null, hover = null, chips = [], dust = [], drop = null, shake = 0, freeze = 0, ghost = null, crackT = 0, crackSet = null, holes = null, glow = 0, combo = 0;
    let studyToken = 0, inventToken = 0, nextBlock = null, coachFor = '';
    const diff = () => (P.diff === 0 || P.diff === 2 ? P.diff : 1);

    // ---- the levels: from their file; the game in hand comes back as it was
    function boot(data) {
      LEVELS = (data.levels || []).map((lv, k) => Object.assign({ no: k + 1 }, lv));
      LIB = data.lib || [];
      const count = LEVELS.length;
      D = F.follow(K.data(ID, { clean: raw => clean(raw, count), merge: (a, b) => merge(a, b, count) }), () => hud());
      const was = P.game && typeof P.game === 'object' ? P.game : null, past = was && Array.isArray(was.past) ? was.past : null;
      try {
        if (was && was.kind === 'daily' && was.day === today) return startDaily(past, was.cr);
        if (was && was.kind === 'quarry' && was.seed && was.k >= 1 && was.hand > 0) return startQuarry({ seed: String(was.seed), k: was.k | 0, hand: was.hand | 0, blocks: was.blocks | 0 }, past, was.cr);
        if (was && was.kind === 'level' && was.no >= 1 && was.no <= Math.min(D.state.at, count)) return startLevel(was.no, past, was.cr);
      } catch (e) { /* an old or broken game in hand is dropped */ }
      startLevel(Math.min(D.state.at, count));
    }
    // the daily block is worked out quietly in the background, so that it is there at once when asked for
    let daily = null;
    function warmDaily() { if (daily) return; daily = { spec: null }; const d = daily; inSlices(dailySpec(LIB, today), 0, () => 0, spec => { d.spec = spec; }, 24); }

    // ---- a block in the hands: { kind, no, lv (spec, par, light), L, st, cam, won, stars, q (quarry) }
    function setUp(o, past, cracks) {
      const L0 = make(o.lv);
      G = Object.assign({ L: L0, st: start(L0), cam: G && G.cam && G.L.n === L0.n ? Object.assign(G.cam, { look: 0, lamp: -1 }) : freshCam(), won: false, stars: 0 }, o);
      chips = []; dust = []; drop = null; hover = null; ghost = null; crackSet = null; holes = null; glow = 0; combo = 0; V.debrisModel = null;
      if (Array.isArray(past)) past.forEach(a => { if (Array.isArray(a) && a.length === 5) { const s = { d: a[0], u0: a[1], v0: a[2], u1: a[3], v1: a[4] }; const r = preview(G.st, s); if (r.take.length && !r.crack) strike(G.st, s); } });
      G.st.cracks = K.clamp(cracks | 0, 0, 99);
      if (judge(G.st).ok) { G.won = true; glow = 1; G.stars = G.lv.par ? starsOf(G.st, G.lv, diff()) : 1; }
      V.scene(L0.n, L0.hang);
      V.rod(L0.hang ? (() => { const v = xyz(L0.n, L0.anchor); return [v[0] + 0.5 - L0.n / 2, v[1] + 1 + V.H, v[2] + 0.5 - L0.n / 2]; })() : null);
      F.unsheet();
      meshUp(); shadowsUp(); hud(); layout(); save();
      if (!G.lv.par) study();
      if (!daily) F.later(warmDaily, 2500);
      // a line of help belongs to its block: gone when one goes elsewhere
      if (F.q('.ck-coach') && coachFor !== G.kind + G.no) F.coach.done();
      coachFor = G.kind + G.no;
      if (G.kind === 'level' && G.no === 1 && !G.st.past.length) F.coach(F.touch ? 'Swipe across the marked row to cut it' : 'Drag across the marked row to cut it', 'swipe');
      else if (G.kind === 'level' && G.no === 3 && !G.st.past.length) F.coach('What nothing holds falls off', 'fall');
      else if (G.kind === 'level' && G.no === 4 && !G.st.past.length) F.coach(F.touch ? 'Drag beside the block to turn it' : 'Drag beside the block, or use the arrows, to turn it', 'turn');
    }
    // the par and the lightest body of a made block, worked out in slices
    function study() {
      const token = ++studyToken, lv = G.lv, gen = finish(lv);
      inSlices(gen, token, () => studyToken, d => { if (d && G && G.lv === lv) { lv.par = d.par; lv.light = d.light; if (G.won) record(); else hud(); } });
    }
    function inSlices(gen, token, live, done, gap) {
      const slice = () => {
        if (token !== live() || !F.open) return;
        const t0 = performance.now(); let r;
        try { do { r = gen.next(); } while (!r.done && performance.now() - t0 < 7); } catch (e) { done(null); return; }
        if (!r.done) { F.later(slice, gap || 0); return; }
        done(r.value);
      };
      F.later(slice, 0);
    }
    function freshCam() { return { yaw: 0.62, pitch: 0.46, zoom: 1, look: 0, lamp: -1 }; }
    function startLevel(no, past, cracks) {
      inventToken++;
      no = K.clamp(no | 0, 1, LEVELS.length);
      setUp({ kind: 'level', no, lv: LEVELS[no - 1] }, past, cracks);
    }
    function startDaily(past, cracks) {
      const token = ++inventToken;
      const use = spec => { if (!spec || token !== inventToken) return; setUp({ kind: 'daily', day: today, lv: Object.assign({}, spec) }, past, cracks); };
      if (daily && daily.spec) { use(daily.spec); return; }
      F.flash('A fresh block…', 1200, 0.45);
      inSlices(dailySpec(LIB, today), token, () => inventToken, spec => { if (daily && !daily.spec) daily.spec = spec; use(spec); });
    }
    // the quarry: one block after the other; strokes are paid from the hand, a block done fills it again
    function startQuarry(q, past, cracks) {
      q = q || { seed: K.uid().slice(0, 6), k: 1, hand: [14, 10, 8][diff()], blocks: 0 };
      const token = ++inventToken;
      const use = spec => { if (!spec) return; setUp({ kind: 'quarry', q, lv: Object.assign({}, spec), no: q.k }, past, cracks); prefetch(); };
      if (nextBlock && nextBlock.seed === q.seed && nextBlock.k === q.k && nextBlock.spec) { use(nextBlock.spec); return; }
      inSlices(quarrySpec(LIB, q.k, q.seed), token, () => inventToken, use);
    }
    function prefetch() {
      if (!G || G.kind !== 'quarry') return;
      const q = G.q, want = { seed: q.seed, k: q.k + 1, spec: null }, token = inventToken;
      nextBlock = want;
      inSlices(quarrySpec(LIB, want.k, want.seed), token, () => inventToken, spec => { want.spec = spec; }, 12);
    }
    function save() {
      if (!G) return;
      const past = G.st.past.map(m => [m.s.d, m.s.u0, m.s.v0, m.s.u1, m.s.v1]);
      if (G.kind === 'level') P.set('game', { kind: 'level', no: G.no, past, cr: G.st.cracks });
      else if (G.kind === 'daily') P.set('game', { kind: 'daily', day: G.day, past, cr: G.st.cracks });
      else P.set('game', { kind: 'quarry', seed: G.q.seed, k: G.q.k, hand: G.q.hand, blocks: G.q.blocks, past, cr: G.st.cracks });
    }

    // ---- a stroke
    function commit(s) {
      if (!G || !s) return;
      if (G.kind === 'quarry' && G.q.hand <= 0) return;
      finishGhost();
      const mat0 = G.st.t[faceCube(s)], r = strike(G.st, s, { free: diff() === 0 && G.kind !== 'quarry' });
      hover = null;
      if (!r.take.length) { if (r.hard) { if (F.soundOn) sfx('hard'); shake = 0.12; Lp.start(); } meshUp(); drawSoon(); return; }
      F.coach.done();
      if (G.kind === 'quarry') G.q.hand--;
      if (r.crack) {
        combo = 0;
        crackSet = r.take.concat(r.fell); crackT = 0.42; holes = r.holes; shake = 0.3;
        if (F.soundOn) { sfx(r.crack === 'gold' ? 'gold' : 'crack'); F.play('bad'); }
        F.flash(r.crack === 'gold' ? 'Not the gold' : 'Crack', 900, 0.34);
        bump();
        meshUp(); shadowsUp(); hud(); save(); Lp.start();
        if (G.kind === 'quarry' && G.q.hand <= 0) F.later(quarryOver, 700);
        return;
      }
      combo++;
      const m = G.st.past[G.st.past.length - 1], types = {};
      m.gone.forEach(g => { types[g[0]] = g[1]; });
      if (K.still()) { if (F.soundOn) sfx('cut', mat0, Math.min(12, combo * 2)); if (r.fell.length) fall(r.fell, types); }
      else { ghost = { lines: r.lines.filter(l => l.length), fell: r.fell, types, t: 0, k: 0, d: s.d }; Lp.start(); }
      bump();
      meshUp(); shadowsUp(); hud(); save();
      F.say(K.plural(r.take.length + r.fell.length, 'cube') + ' off');
      const j = judge(G.st);
      if (j.ok) win();
      else if (G.kind === 'quarry' && G.q.hand <= 0) F.later(quarryOver, 900);
    }
    const faceCube = s => { const one = []; line(G.st.t, G.L.n, s.d, s.u0, s.v0, one); return one.length ? one[0] : 0; };
    // the lines vanish one after the other, chips fly, the note climbs; then what hangs on nothing falls
    function ghostStep(dt) {
      if (!ghost) return false;
      ghost.t += dt;
      const k = Math.min(ghost.lines.length, Math.floor(ghost.t * 1000 / LINE_MS) + 1);
      while (ghost.k < k) {
        const ln = ghost.lines[ghost.k++];
        burst(ln, ghost.types, ghost.d);
        if (F.soundOn) sfx('cut', ghost.types[ln[0]], Math.min(14, combo * 2 + ghost.k - 1));
        meshUp();
      }
      if (ghost.k >= ghost.lines.length && ghost.t * 1000 >= ghost.lines.length * LINE_MS) { const g = ghost; ghost = null; if (g.fell.length) fall(g.fell, g.types); meshUp(); }
      return true;
    }
    function finishGhost() { if (!ghost) return; const g = ghost; ghost = null; if (g.fell.length) fall(g.fell, g.types); drop = null; V.debrisModel = null; }
    function bump() { const b = F.q('[data-v="strokes"]'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }

    // ---- the end of a block: the walls light up, the stars, Next
    function win() {
      if (!G) return;
      const first = !G.won;
      G.won = true;
      if (first) { if (F.soundOn) { F.later(() => sfx('ring'), 180); } F.play('win'); if (!K.still()) { const g0 = glow; F.tween(700, k => { glow = g0 + (1 - g0) * k; drawSoon(); }); } else glow = 1; }
      if (G.kind === 'quarry') {
        if (!first) return;
        const lv = G.lv, gain = (lv.par || 6) + (diff() === 0 ? 2 : 1);
        G.q.hand += gain; G.q.blocks++;
        if (G.q.blocks > D.state.qb) { D.state.qb = G.q.blocks; D.save(); }
        F.flash('+' + gain, 900, 0.34); hud();
        const q = { seed: G.q.seed, k: G.q.k + 1, hand: G.q.hand, blocks: G.q.blocks };
        P.set('game', { kind: 'quarry', seed: q.seed, k: q.k, hand: q.hand, blocks: q.blocks, past: [] });
        F.later(() => { if (G && G.kind === 'quarry' && G.won) startQuarry(q); }, K.still() ? 500 : 1300);
        return;
      }
      if (!G.lv.par) { hud(); return; }
      record();
    }
    function record() {
      const s = starsOf(G.st, G.lv, diff()), n = strokes(G.st);
      G.stars = (G.stars || 0) | s;
      if (G.kind === 'level') {
        const no = G.no;
        D.state.s[no] = (D.state.s[no] || 0) | s;
        if (!D.state.k[no] || n < D.state.k[no]) D.state.k[no] = n;
        if (no + 1 > D.state.at) D.state.at = Math.min(LEVELS.length, no + 1);
        D.save();
      } else if (G.kind === 'daily') {
        const was = D.state.d[today] || 0;
        D.state.d[today] = was | s; D.save();
        const c = starCount(D.state.d[today]);
        K.daily(ID, '★'.repeat(c) + '☆'.repeat(3 - c) + ' ' + K.plural(n, 'stroke'));
      }
      hud();
    }
    function quarryOver() {
      if (!G || G.kind !== 'quarry' || G.won || G.q.hand > 0) return;
      const blocks = G.q.blocks, best = D.state.qb;
      P.set('game', null);
      F.play('lose');
      F.result({ title: 'Out of strokes', rows: [['Blocks', String(blocks), blocks > 0 && blocks >= best], ['Best', String(best)]],
        buttons: [{ label: 'Levels', run: () => startLevel(D.state.at) }, { label: 'Again', go: true, icon: 'restart', run: () => startQuarry() }] });
    }
    const acts = {
      undo() {
        if (!G || !G.st.past.length || G.kind === 'quarry') return;
        finishGhost(); drop = null; V.debrisModel = null;
        undo(G.st); combo = 0;
        if (G.won && !judge(G.st).ok) { G.won = false; glow = 0; }
        F.play('slide'); meshUp(); shadowsUp(); hud(); save(); drawSoon();
      },
      again() {
        if (!G) return;
        if (G.kind === 'quarry') { if (G.won) return; F.confirm({ title: 'New quarry run?', text: 'This run ends here.', ok: 'New run', no: true }).then(y => { if (y) startQuarry(); }); return; }
        const past = G.st.past.map(m => [m.s.d, m.s.u0, m.s.v0, m.s.u1, m.s.v1]), cr = G.st.cracks, o = { kind: G.kind, no: G.no, day: G.day, lv: G.lv };
        if (!past.length && !cr) return;
        setUp(o, null, 0); F.play('slide');
        F.snack('Fresh block', 'Undo', () => setUp(o, past, cr));
      },
      next() {
        if (!G) return;
        if (G.kind === 'level') startLevel(Math.min(LEVELS.length, G.no + 1));
        else startLevel(D.state.at);
      }
    };
    F.acts(acts);
    minis.forEach((m, p) => F.on(m.b, 'click', () => look(G && G.cam.look && G.cam.lamp === p ? -1 : p)));

    // ---- the finger: on the block a stroke (a tap: one line; a swipe: a row), beside it the block turns, two fingers zoom
    let mode = null, from = null, pinch = null;
    const pts = new Map();
    F.off(K.drag(glc, {
      many: true,
      down(p) {
        if (!G) return false;
        pts.set(p.id, p);
        if (pts.size === 2) { const a = [...pts.values()]; pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), z: G.cam.zoom, mx: (a[0].x + a[1].x) / 2, my: (a[0].y + a[1].y) / 2 }; mode = 'pinch'; show(null); return true; }
        if (pts.size > 2) return true;
        const hit = G.kind === 'quarry' && G.won ? null : V.pick(p.x, p.y, G.st.t);
        p.yaw = G.cam.yaw; p.pitch = G.cam.pitch;
        if (hit) { const ax = faceAxes(hit.f), v = xyz(G.L.n, hit.i); from = { d: hit.f, u: v[ax[1]], v: v[ax[2]], lvl: v[ax[0]] + (hit.f & 1 ? 0 : 1) }; mode = 'cut'; show(runTo(null)); }
        else { mode = 'turn'; from = null; }
        return true;
      },
      move(p) {
        if (!G) return;
        if (mode === 'pinch' && pts.size >= 2) {
          const a = [...pts.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
          G.cam.zoom = K.clamp(pinch.z * d / Math.max(20, pinch.d), 0.6, 4);
          G.cam.yaw -= (mx - pinch.mx) * 0.008; G.cam.pitch = K.clamp(G.cam.pitch + (my - pinch.my) * 0.006, 0.05, 1.5); pinch.mx = mx; pinch.my = my;
          if (G.cam.look) look(-1, true);
          drawSoon(); return;
        }
        if (mode === 'cut') { show(runTo(p)); return; }
        if (mode === 'turn') {
          G.cam.yaw = p.yaw - p.dx * 0.009; G.cam.pitch = K.clamp(p.pitch + p.dy * 0.007, 0.05, 1.5);
          if (G.cam.look && (Math.abs(p.dx) > 8 || Math.abs(p.dy) > 8)) look(-1, true);
          drawSoon();
        }
      },
      up(p) {
        pts.delete(p.id);
        if (!G) return;
        if (mode === 'pinch') { if (!pts.size) mode = null; return; }
        const m = mode; mode = null;
        if (m === 'cut') { const s = hover; show(null); if (s) commit(s); }
      },
      cancel(p) { pts.delete(p.id); mode = null; show(null); }
    }));
    // the run from where the finger came down to where it is (null: where it came down): a straight row on that face
    function runTo(p) {
      if (!from) return null;
      const n = G.L.n, s = { d: from.d, u0: from.u, v0: from.v, u1: from.u, v1: from.v };
      if (!p) return s;
      const q = onFace(p);
      if (!q) return s;
      if (q[0] < -1.6 || q[1] < -1.6 || q[0] > n + 0.6 || q[1] > n + 0.6) return null;   // far off the block: no stroke
      const u = K.clamp(Math.floor(q[0]), 0, n - 1), v = K.clamp(Math.floor(q[1]), 0, n - 1);
      if (Math.abs(u - from.u) >= Math.abs(v - from.v)) s.u1 = u; else s.v1 = v;
      return s;
    }
    // the finger's point on the plane of the face where the stroke began → [u, v] in squares
    function onFace(p) {
      const n = G.L.n, ax = faceAxes(from.d);
      const nx = p.x / V.w * 2 - 1, ny = 1 - p.y / V.h * 2, a = M4.apply(V.ivp, [nx, ny, -1]), b = M4.apply(V.ivp, [nx, ny, 1]);
      let o = M4.apply(V.imodel, [a[0] / a[3], a[1] / a[3], a[2] / a[3]]), e = M4.apply(V.imodel, [b[0] / b[3], b[1] / b[3], b[2] / b[3]]);
      o = [o[0] + n / 2, o[1] - V.H, o[2] + n / 2]; e = [e[0] + n / 2, e[1] - V.H, e[2] + n / 2];
      const d = e[ax[0]] - o[ax[0]]; if (Math.abs(d) < 1e-9) return null;
      const t = (from.lvl - o[ax[0]]) / d, w = [0, 1, 2].map(k => o[k] + (e[k] - o[k]) * t);
      return [w[ax[1]], w[ax[2]]];
    }
    const same = (a, b) => (!a && !b) || (a && b && a.d === b.d && a.u0 === b.u0 && a.v0 === b.v0 && a.u1 === b.u1 && a.v1 === b.v1);
    // the mouse over the block: the line it would cut
    F.on(glc, 'pointermove', e => {
      if (!G || e.pointerType !== 'mouse' || e.buttons || mode || (G.kind === 'quarry' && G.won)) return;
      const r = glc.getBoundingClientRect(), hit = V.pick(e.clientX - r.left, e.clientY - r.top, G.st.t);
      if (!hit) { show(null); return; }
      const ax = faceAxes(hit.f), v = xyz(G.L.n, hit.i);
      show({ d: hit.f, u0: v[ax[1]], v0: v[ax[2]], u1: v[ax[1]], v1: v[ax[2]] });
    });
    F.on(glc, 'pointerleave', e => { if (e.pointerType === 'mouse' && !mode) show(null); });
    F.on(glc, 'wheel', e => { if (!G) return; e.preventDefault(); G.cam.zoom = K.clamp(G.cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.6, 4); drawSoon(); }, { passive: false });
    function show(s) {
      if (same(s, hover)) return;
      hover = s;
      if (s && F.soundOn && mode === 'cut') F.play('tick', { up: Math.abs(s.u1 - s.u0) + Math.abs(s.v1 - s.v0) });
      meshUp(); shadowsUp(); drawSoon();
    }

    // ---- looking from a lamp: a short dolly to a straight, flat view
    let camTween = null;
    function look(p, quick) {
      if (!G) return;
      const c = G.cam;
      if (camTween) { camTween.end(); camTween = null; }
      if (p < 0) {
        if (!c.look) return;
        if (quick) { c.look = 0; c.lamp = -1; minisUp(); return; }
        const l0 = c.look; camTween = F.tween(220, k => { c.look = l0 * (1 - k); drawNow(); }, () => { c.look = 0; c.lamp = -1; minisUp(); drawNow(); });
        return;
      }
      const twoPi = Math.PI * 2;
      let gy = [c.yaw, 0, Math.PI / 2][p];
      if (p === 1 && Math.cos(c.yaw) < 0) gy = Math.PI;
      if (p === 2 && Math.sin(c.yaw) < 0) gy = -Math.PI / 2;
      if (p === 0) gy = Math.round(c.yaw / (Math.PI / 2)) * (Math.PI / 2);
      while (gy - c.yaw > Math.PI) gy -= twoPi;
      while (c.yaw - gy > Math.PI) gy += twoPi;
      const y0 = c.yaw, p0 = c.pitch, l0 = c.look || 0, gp = p === 0 ? 1.5 : 0;
      c.lamp = p; minisUp(); F.play('tap');
      camTween = F.tween(280, k => { c.yaw = y0 + (gy - y0) * k; c.pitch = p0 + (gp - p0) * k; c.look = l0 + (1 - l0) * k; drawNow(); }, () => drawNow());
    }

    // ---- what is drawn
    const marked = () => G && (diff() === 0 || (G.kind === 'level' && G.no <= 3));
    function flags() {
      if (!G) return null;
      const n3 = G.L.n3, fl = new Uint8Array(n3);
      if (marked()) for (let i = 0; i < n3; i++) if (G.st.t[i] && !G.L.M[i] && STOPS[G.st.t[i]]) fl[i] = 2;
      if (crackSet && crackT > 0) crackSet.forEach(i => { fl[i] = 4; });
      else if (hover) {
        const r = preview(G.st, hover), bad = r.crack && diff() < 2;
        r.take.forEach(i => { fl[i] = bad ? 4 : 1; }); r.fell.forEach(i => { fl[i] = bad ? 4 : 3; });
      }
      return fl;
    }
    function meshUp() {
      if (!G) return;
      let t = G.st.t, fl = flags();
      if (ghost) {   // the lines not yet cut, and what is about to fall, are still there
        t = t.slice();
        ghost.lines.forEach((ln, k) => { if (k >= ghost.k) ln.forEach(i => { t[i] = ghost.types[i]; }); });
        ghost.fell.forEach(i => { t[i] = ghost.types[i]; });
      }
      V.body(t, fl);
    }
    // the shadow cells a stroke in hand would empty (a warning) or that a crack would have emptied
    function warned() {
      if (crackT > 0 && holes) { const w = [0, 1, 2].map(() => new Uint8Array(G.L.n * G.L.n)); holes.forEach(h => { w[h[0]][h[1]] = 1; }); return w; }
      if (!hover || diff() === 2) return null;
      const r = preview(G.st, hover);
      if (!r.holes.length) return null;
      const w = [0, 1, 2].map(() => new Uint8Array(G.L.n * G.L.n)); r.holes.forEach(h => { w[h[0]][h[1]] = 1; });
      return w;
    }
    function shadowsUp() {
      if (!G) return;
      const n = G.L.n, w = warned();
      const has = [0, 1, 2].map(p => Uint8Array.from(G.st.cnt[p], v => (v > 0 ? 1 : 0)));
      wallCanvas.forEach((c, p) => paintShadow(c, n, has[p], G.L.tgt[p], { kind: p, cell: 32, soft: true, warn: w && w[p], chalk: G.won ? INK.gold : null }));
      V.shadows(wallCanvas);
      G.has = has; G.warn = w;
      minisUp();
    }
    function minisUp() {
      if (!G) return;
      const n = G.L.n;
      minis.forEach((m, p) => {
        const size = m.size || 70, k = Math.min(3, window.devicePixelRatio || 1), cell = Math.max(2, Math.floor(size * k / n));
        const j = G.has ? (() => { let e = 0; for (let c = 0; c < n * n; c++) if (G.has[p][c] && !G.L.tgt[p][c]) e++; return e; })() : 1;
        paintShadow(m.c, n, G.has ? G.has[p] : new Uint8Array(n * n), G.L.tgt[p], { kind: p, cell, bg: j ? '#3a332c' : '#5a4a2c', shadow: '#0f0b09', grid: P.grid, warn: G.warn && G.warn[p], line: 0.13, chalk: !j ? INK.gold : null });
        m.c.style.width = m.c.style.height = (cell * n / k) + 'px';
        m.b.classList.toggle('ok', !j);
        m.b.setAttribute('aria-pressed', G.cam.look && G.cam.lamp === p ? 'true' : 'false');
        m.b.setAttribute('aria-label', LAMPS[p] + ' lamp: ' + (j ? K.plural(j, 'square') + ' too much' : 'fits'));
      });
    }
    function hud() {
      if (!G || !D) return;
      const what = F.q('[data-v="what"]'), kw = F.q('[data-k="what"]'), ks = F.q('[data-k="strokes"]'), vs = F.q('[data-v="strokes"]'), n = strokes(G.st), lv = G.lv;
      const par = lv.par ? parOf(lv.par, diff()) : 0;
      if (G.kind === 'level') { kw.textContent = 'Level ' + G.no; what.textContent = lv.name; }
      else if (G.kind === 'daily') { kw.textContent = 'Daily'; what.textContent = new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
      else { kw.textContent = 'Quarry'; what.textContent = 'Block ' + G.q.k; }
      if (G.kind === 'quarry') { ks.textContent = 'Strokes left'; vs.textContent = G.q.hand; vs.classList.toggle('low', G.q.hand <= 3); }
      else { ks.textContent = 'Strokes'; vs.innerHTML = n + (par ? '<small> / ' + par + '</small>' : ''); vs.classList.toggle('low', !!par && n > par); }
      F.q('[data-act="undo"]').disabled = !G.st.past.length || G.kind === 'quarry';
      F.q('[data-act="undo"]').hidden = G.kind === 'quarry';
      F.q('[data-act="again"]').disabled = G.kind !== 'quarry' && !G.st.past.length && !G.st.cracks;
      F.q('[data-act="again"] span').textContent = G.kind === 'quarry' ? 'New run' : G.won ? 'Again' : 'Restart';
      const nx = F.q('.sc-next'); nx.hidden = !G.won || G.kind === 'quarry';
      nx.querySelector('span').textContent = G.kind === 'level' && G.no < LEVELS.length ? 'Next' : 'Levels';
      // the stars of a block that fits: the shadows · few strokes · light (it can still get lighter)
      if (G.won && G.kind !== 'quarry' && lv.par) {
        const s = starsOf(G.st, lv, diff()) | (G.stars || 0), c = count(G.st);
        endEl.hidden = false;
        endEl.innerHTML = `<span class="sc-st on">${K.icon('starred')}Fits</span><span class="sc-st${s & 2 ? ' on' : ''}">${K.icon(s & 2 ? 'starred' : 'star')}${K.plural(n, 'stroke')}${s & 2 ? '' : ' <i>(' + par + ')</i>'}</span><span class="sc-st${s & 4 ? ' on' : ''}">${K.icon(s & 4 ? 'starred' : 'star')}${K.plural(c, 'cube')}${s & 4 ? '' : ' <i>(' + lv.light + ')</i>'}</span>`;
        if (s !== G.stars) { G.stars = s; record(); return; }
      } else endEl.hidden = true;
      const j = judge(G.st);
      glc.setAttribute('aria-label', 'Block of ' + j.cubes + ' cubes. ' + LAMPS.map((x, p) => x + ': ' + (j.per[p].extra ? j.per[p].extra + ' too much' : 'fits')).join('. '));
      drawSoon();
    }

    // ---- moving things: chips, dust, a piece that falls
    function burst(take, types, d0) {
      if (K.still()) return;
      const n = G.L.n, d = DIRS[d0];
      take.slice(0, 24).forEach((i, k) => {
        const v = xyz(n, i), c = MAT[types[i]] || MAT[1], base = [v[0] + 0.5 - n / 2, v[1] + 0.5 + V.H, v[2] + 0.5 - n / 2];
        const m = k < 10 ? 4 : 2;
        for (let q = 0; q < m; q++) chips.push({ p: base.slice(), v: [d[0] * 4 + (Math.random() - 0.5) * 5, d[1] * 3 + Math.random() * 4 + 1, d[2] * 4 + (Math.random() - 0.5) * 5], r: 0.08 + Math.random() * 0.14, a: Math.random() * 6, w: (Math.random() - 0.5) * 16, t: 0.8 + Math.random() * 0.5, c, glass: types[i] === GLASS });
        if (k < 10) for (let q = 0; q < 2; q++) dust.push({ p: [base[0] + (Math.random() - 0.5), base[1] + (Math.random() - 0.5), base[2] + (Math.random() - 0.5)], v: [(Math.random() - 0.5) * 0.6 + d[0], Math.random() * 0.3, (Math.random() - 0.5) * 0.6 + d[2]], s: 0.3 + Math.random() * 0.5, t: 1.2 + Math.random() * 0.8, T: 2 });
      });
      Lp.start();
    }
    function fall(fell, types) {
      const n = G.L.n, tt = new Uint8Array(G.L.n3), only = new Uint8Array(G.L.n3);
      fell.forEach(i => { tt[i] = types[i]; only[i] = 1; });
      if (K.still()) { if (F.soundOn) sfx('fall'); return; }
      let low = n, cx = 0, cz = 0; fell.forEach(i => { const v = xyz(n, i); low = Math.min(low, v[1]); cx += v[0] + 0.5 - n / 2; cz += v[2] + 0.5 - n / 2; });
      cx /= fell.length; cz /= fell.length;
      V.debris(tt, only);
      // it tips over the edge toward the side it hangs out on (or toward the viewer) and drops
      let dx = cx, dz = cz; const l = Math.hypot(dx, dz);
      if (l < 0.3) { dx = Math.sin(G.cam.yaw); dz = Math.cos(G.cam.yaw); } else { dx /= l; dz /= l; }
      drop = { t: 0, y: 0, vy: 1.5, low: low + V.H, cx, cz, dx, dz, fell, types: tt };
      Lp.start();
    }
    function step(dt, t) {
      if (freeze > 0) { freeze -= dt; return; }
      let busy = ghostStep(dt);
      if (drop) {
        drop.t += dt; drop.vy -= 26 * dt; drop.y += drop.vy * dt;
        if (drop.low + drop.y <= 0.15) {
          const n = G.L.n;
          drop.fell.slice(0, 70).forEach(i => { const v = xyz(n, i), c = MAT[drop.types[i]] || MAT[1]; for (let q = 0; q < 2; q++) chips.push({ p: [v[0] + 0.5 - n / 2 + (Math.random() - 0.5), 0.3, v[2] + 0.5 - n / 2 + (Math.random() - 0.5)], v: [(Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7], r: 0.1 + Math.random() * 0.18, a: Math.random() * 6, w: (Math.random() - 0.5) * 14, t: 0.9 + Math.random() * 0.6, c }); dust.push({ p: [v[0] - n / 2, 0.4, v[2] - n / 2], v: [(Math.random() - 0.5) * 2, 0.3, (Math.random() - 0.5) * 2], s: 0.6 + Math.random() * 0.6, t: 1.4 + Math.random(), T: 2.4 }); });
          V.debrisModel = null; drop = null; shake = 0.22; freeze = 0.06;
          if (F.soundOn) sfx('fall');
        } else {
          const tip = Math.min(1.3, drop.t * drop.t * 5), sx = drop.dx * drop.t * 3.2, sz = drop.dz * drop.t * 3.2, c = [drop.cx, drop.low, drop.cz];
          const rot = M4.mul(M4.rotX(drop.dz * tip), M4.rotZ(-drop.dx * tip));
          V.debrisModel = M4.mul(M4.trans(sx + c[0], drop.y + c[1], sz + c[2]), M4.mul(rot, M4.trans(-c[0], -c[1], -c[2])));
          busy = true;
        }
      }
      chips = chips.filter(c => { c.t -= dt; c.v[1] -= 18 * dt; c.p[0] += c.v[0] * dt; c.p[1] += c.v[1] * dt; c.p[2] += c.v[2] * dt; c.a += c.w * dt; if (c.p[1] < 0.05) { c.p[1] = 0.05; c.v[1] *= -0.3; c.v[0] *= 0.6; c.v[2] *= 0.6; c.w *= 0.5; } return c.t > 0; });
      dust = dust.filter(d => { d.t -= dt; d.p[0] += d.v[0] * dt; d.p[1] += (d.v[1] - 0.25) * dt; d.p[2] += d.v[2] * dt; d.v[0] *= 0.97; d.v[2] *= 0.97; return d.t > 0; });
      if (shake > 0) { shake -= dt; busy = true; }
      if (crackT > 0) { crackT -= dt; busy = true; if (crackT <= 0) { crackSet = null; holes = null; meshUp(); shadowsUp(); } }
      if (chips.length || dust.length) busy = true;
      if (hover && mode === 'cut' && !K.still()) busy = true;
      drawNow(t);
      if (!busy) Lp.stop();
    }
    let soon = 0;
    function drawSoon() { if (!soon) soon = requestAnimationFrame(() => { soon = 0; if (F.open) drawNow(); }); }
    function drawNow(t) {
      if (!G || !V.w) return;
      let model = M4.id();
      if (shake > 0) model = M4.mul(M4.trans(Math.sin(shake * 90) * 0.07 * Math.min(1, shake * 5), 0, 0), model);
      V.setModel(model);
      V.camera(G.cam);
      const lit = 1 + glow * 0.55, lc = [[1, 0.86, 0.66], [1, 0.9, 0.74], [1, 0.88, 0.7]].map(c => c.map(v => v * lit));
      V.draw({ grid: !!P.grid, time: (t || performance.now()) / 1000, lampColors: lc });
      const k = Math.min(3, window.devicePixelRatio || 1);
      if (fxc.width !== Math.round(V.w * k)) { fxc.width = Math.round(V.w * k); fxc.height = Math.round(V.h * k); fxc.style.width = V.w + 'px'; fxc.style.height = V.h + 'px'; }
      fx.setTransform(k, 0, 0, k, 0, 0); fx.clearRect(0, 0, V.w, V.h);
      if (G.cam.look > 0.6 && G.cam.lamp >= 0) chalkOver(G.cam.lamp, (G.cam.look - 0.6) / 0.4);
      dust.forEach(d => { const q = V.project(d.p); if (!q) return; const px = d.s * 40 / Math.max(4, V.dist) * Math.min(V.w, V.h) / 30; fx.globalAlpha = Math.min(1, d.t / d.T * 1.4) * 0.22; fx.fillStyle = '#e8dcc8'; fx.beginPath(); fx.arc(q[0], q[1], Math.max(1.5, px), 0, 7); fx.fill(); });
      fx.globalAlpha = 1;
      chips.forEach(c => { const q = V.project(c.p); if (!q) return; const s = Math.max(1.6, c.r * 520 / Math.max(4, V.dist) * Math.min(V.w, V.h) / 400); fx.save(); fx.translate(q[0], q[1]); fx.rotate(c.a); fx.globalAlpha = Math.min(1, c.t * 2); fx.fillStyle = c.glass ? 'rgba(210,240,250,0.8)' : 'rgb(' + c.c.map((v, i) => Math.round(v * (0.7 + 0.1 * i))).join(',') + ')'; fx.beginPath(); fx.moveTo(-s, -s * 0.4); fx.lineTo(s * 0.8, -s * 0.7); fx.lineTo(s * 0.3, s * 0.9); fx.closePath(); fx.fill(); fx.restore(); });
      fx.globalAlpha = 1;
    }
    // the wanted picture, in chalk, on the face of the block that looks at the lamp
    function chalkOver(p, a) {
      const n = G.L.n, tg = G.L.tgt[p], c = G.cam, front = Math.cos(c.yaw) >= 0, right = Math.sin(c.yaw) >= 0;
      const pt = (u, v) => (p === 0 ? V.projectLocal([u, n, v]) : p === 1 ? V.projectLocal([u, n - v, front ? n : 0]) : V.projectLocal([right ? n : 0, n - v, n - u]));
      const at2 = (cc, r) => tg[p === 0 ? cc + n * r : p === 1 ? cc + n * (n - 1 - r) : (n - 1 - cc) + n * (n - 1 - r)];
      fx.save(); fx.globalAlpha = a; fx.strokeStyle = INK.chalk; fx.lineWidth = 2.5; fx.lineCap = 'round'; fx.setLineDash([6, 5]);
      fx.beginPath();
      const seg = (u0, v0, u1, v1) => { const A = pt(u0, v0), B = pt(u1, v1); if (A && B) { fx.moveTo(A[0], A[1]); fx.lineTo(B[0], B[1]); } };
      for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) {
        if (!at2(cc, r)) continue;
        const w = (x, y) => x >= 0 && y >= 0 && x < n && y < n && at2(x, y);
        if (!w(cc, r - 1)) seg(cc, r, cc + 1, r); if (!w(cc, r + 1)) seg(cc, r + 1, cc + 1, r + 1);
        if (!w(cc - 1, r)) seg(cc, r, cc, r + 1); if (!w(cc + 1, r)) seg(cc + 1, r, cc + 1, r + 1);
      }
      fx.stroke(); fx.restore();
    }

    // ---- where everything goes
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      V.size(w, h);
      const row = F.q('.sc-minis'), wide = F.root.classList.contains('ck-wide');
      const each = wide ? Math.floor(Math.min(row.clientWidth - 8, (F.h - 230) / 3 - 10, 120)) : Math.floor(Math.min((row.clientWidth - 24) / 3, F.h < 600 ? 52 : 74));
      minis.forEach(m => { m.size = Math.max(36, each); });
      minisUp(); drawSoon();
    }

    // ---- the levels, the daily and the quarry, one tap away
    function levels() {
      if (!D) return;
      const at = D.state.at, done = D.state.d[today];
      const html = `<div class="sc-modes">
          <button type="button" class="ck-b sc-mode" data-mode="daily">${K.icon('calendar')}<span><b>Daily block</b><small>${done ? K.stars(starCount(done)) : 'Today'}</small></span></button>
          <button type="button" class="ck-b sc-mode" data-mode="quarry">${K.icon('layers')}<span><b>Quarry</b><small>${D.state.qb ? 'Best ' + D.state.qb : 'Endless'}</small></span></button>
        </div>
        <div class="ck-cells sc-cells">${LEVELS.map(l => {
          const st = D.state.s[l.no], locked = l.no > at;
          return `<button class="ck-cell${st ? ' done' : ''}" data-n="${l.no}"${G && G.kind === 'level' && l.no === G.no ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="Level ${l.no}${st ? ', ' + starCount(st) + ' stars' : ''}">${l.no}${st ? K.stars(starCount(st)) : locked ? K.icon('lock') : ''}</button>`;
        }).join('')}</div>`;
      const s = F.sheet({ title: 'Levels', full: true, html });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'), m = e.target.closest('[data-mode]');
        if (b) startLevel(+b.dataset.n);
        else if (m) { F.unsheet(); if (m.dataset.mode === 'daily') startDaily(); else startQuarry(); }
      });
      const here = s.q('[aria-current]') || s.q('[data-n="' + Math.min(at, LEVELS.length) + '"]');
      if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const box = K.el('div', { class: 'sc-set' });
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) }));
      box.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: diff(), onChange: v => { P.set('diff', v); meshUp(); shadowsUp(); hud(); } })]));
      box.append(K.toggle({ label: 'Grid lines', value: !!P.grid, onChange: on => { P.set('grid', on ? 1 : 0); minisUp(); drawSoon(); } }));
      const reset = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>' });
      reset.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'Every level and star goes back to the beginning.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = clean({}, LEVELS.length); D.save(); P.set('game', null); F.unsheet(); startLevel(1); }); });
      box.append(reset);
      F.sheet({ title: 'Settings', node: box });
    }
    F.onTheme(() => { minisUp(); drawSoon(); });

    F.peek = () => ({
      kind: G && G.kind, no: G && G.no, n: G && G.L.n, won: !!(G && G.won), strokes: G ? strokes(G.st) : 0, cubes: G ? count(G.st) : 0, stars: G ? G.stars : 0,
      par: G && G.lv.par, light: G && G.lv.light, hand: G && G.q ? G.q.hand : null, blocks: G && G.q ? G.q.blocks : null, at: D && D.state.at, levels: LEVELS.length, busy: !!(ghost || drop),
      sol: G && G.lv.sol ? G.lv.sol : null, extra: G ? judge(G.st).extra : 0,
      // where on the screen a face square lies: [x, y] (for tests that use real touches)
      where(d, u, v) { const n = G.L.n, ax = faceAxes(d), p = [0, 0, 0]; p[ax[0]] = d & 1 ? 0 : n; p[ax[1]] = u + 0.5; p[ax[2]] = v + 0.5; const q = V.projectLocal(p); return q ? [q[0], q[1]] : null; },
      go(no) { D.state.at = Math.max(D.state.at, no); startLevel(no); },
      // the first k strokes of the stored solution, as if cut by hand
      play(k) { const sol = Array.isArray(G.lv.sol) ? G.lv.sol : String(G.lv.sol || '').split(' ').filter(Boolean).map(w => ({ d: +w[0], u0: +w[1], v0: +w[2], u1: +w[3], v1: +w[4] })); sol.slice(0, k).forEach(s => commit(Object.assign({}, s))); },
      openLevels() { levels(); }, openSettings() { settings(); }
    });

    K.load(LEVELS_URL).then(() => { if (F.open) boot(window.__shadowcarverLevels); }, () => K.toast('Could not load the levels', 'error'));
  }

  Cade.registerWidget({
    name: 'Shadow Carver',
    description: 'Swipe a chisel through a block of stone until three lamps throw the three chalk shapes',
    icon: '🗿',
    tags: 'game,puzzle,3d,voxel,sculpture,shadow,daily,levels,carve,stone,silhouette,endless',
    open
  });
})();
