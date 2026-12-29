/* Shadow Carver — chisel a block of stone until the three lamps throw the three pictures.
 * The block is N³ cubes (x right, y up, z to the front); the top lamp throws onto the floor, the front
 * lamp onto the back wall, the side lamp onto the side wall. A level is three drawn pictures; the
 * largest body that throws no shadow outside them (and is held by the plinth or its hook) gives the
 * real targets, so every level can be carved. A greedy planner sets the par and the stroke limits.
 * Rules, levels and planner need no page: node txt/widgets/shadowcarver/shadowcarver.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Materials. STOPS: which lamps a cube stops (1 top, 2 front, 4 side).
  // =========================================================================
  const STONE = 1, MARBLE = 2, GOLD = 3, GLASS = 4, BLUE = 5, GREEN = 6, AMBER = 7, EYE = 8;
  const STOPS = [0, 7, 7, 7, 0, 5, 3, 6, 7];
  const WEIGHT = [0, 1, 1.2, 5, 0.6, 1, 1, 1, 1];
  const MATNAME = ['', 'stone', 'marble', 'gold', 'glass', 'blue stone', 'green stone', 'amber stone', 'iron eye'];
  const CODE = { S: STONE, M: MARBLE, A: GOLD, G: GLASS, b: BLUE, g: GREEN, y: AMBER };
  const FIXED = t => t === GOLD || t === EYE;
  // faces: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const TOOLS = { c: 'chisel', d: 'drill', s: 'saw' };

  // A picture: rows from the top, '#' filled, joined by '/'. → { w, h, at(c, r) }
  function pic(s, n) {
    const rows = String(s).split('/');
    if (rows.length !== n || rows.some(r => r.length !== n)) throw new Error('picture is not ' + n + '×' + n + ': ' + s);
    return rows.map(r => [...r].map(ch => (ch === '#' ? 1 : 0)));
  }
  // Pictures → target cells. top: x + N·z (row r is z = r); front: x + N·y; side: z + N·y (column c is z = N−1−c).
  function toCells(kind, rows, n) {
    const a = new Uint8Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!rows[r][c]) continue;
      if (kind === 0) a[c + n * r] = 1;
      else if (kind === 1) a[c + n * (n - 1 - r)] = 1;
      else a[(n - 1 - c) + n * (n - 1 - r)] = 1;
    }
    return a;
  }
  // and back, for drawing: → rows of 0/1
  function toRows(kind, a, n) {
    const rows = [];
    for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(a[kind === 0 ? c + n * r : kind === 1 ? c + n * (n - 1 - r) : (n - 1 - c) + n * (n - 1 - r)] ? 1 : 0); rows.push(row); }
    return rows;
  }
  const rowsText = rows => rows.map(r => r.map(v => (v ? '#' : '.')).join('')).join('/');

  // Cube i → its cell for lamp p
  function cellOf(n, i, p) { const x = i % n, y = ((i / n) | 0) % n, z = (i / (n * n)) | 0; return p === 0 ? x + n * z : p === 1 ? x + n * y : z + n * y; }
  const xyz = (n, i) => [i % n, ((i / n) | 0) % n, (i / (n * n)) | 0];
  const idx = (n, x, y, z) => x + n * (y + n * z);

  // =========================================================================
  // A level from its spec: { n, front, side, top (null: free), base: 'S'|'M', layers (y from the bottom), cells, gold,
  // vein: 'x'|'y'|'z', hang, balance, limit, tools } → everything the game needs
  // =========================================================================
  function make(spec, seed) {
    const n = spec.n, n3 = n * n * n, kinds = [spec.top, spec.front, spec.side];
    const drawn = kinds.map((s, p) => (s == null || s === '*' ? null : toCells(p, pic(s, n), n)));
    const types = new Uint8Array(n3).fill(CODE[spec.base || 'S'] || STONE);
    if (spec.layers) for (let i = 0; i < n3; i++) { const y = xyz(n, i)[1], ch = spec.layers[y]; if (ch && CODE[ch]) types[i] = CODE[ch]; }
    if (spec.cells) Object.keys(spec.cells).forEach(k => { const v = k.split(',').map(Number); types[idx(n, v[0], v[1], v[2])] = CODE[spec.cells[k]] || STONE; });
    // M: every cube that throws no shadow where none is wanted
    const allowed = i => { for (let p = 0; p < 3; p++) if (STOPS[types[i]] & (1 << p) && drawn[p] && !drawn[p][cellOf(n, i, p)]) return false; return true; };
    const M = new Uint8Array(n3);
    for (let i = 0; i < n3; i++) M[i] = allowed(i) ? 1 : 0;
    // a hanging piece hangs from an iron eye: the highest cube of M nearest the middle that stops every lamp
    let anchor = -1;
    if (spec.hang) {
      let best = 1e9;
      for (let i = 0; i < n3; i++) if (M[i] && STOPS[types[i]] === 7) { const v = xyz(n, i), d = (n - 1 - v[1]) * 100 + Math.abs(v[0] * 2 - n + 1) + Math.abs(v[2] * 2 - n + 1); if (d < best) { best = d; anchor = i; } }
      if (anchor >= 0) types[anchor] = EYE;
    }
    const F = held(n, M, anchor);
    // gold that must stay: given, or picked from the inside of F
    if (spec.gold > 0) {
      const r = K.rng('shadowcarver-gold:' + (seed || '') + ':' + n), inner = [];
      for (let i = 0; i < n3; i++) if (F[i] && (types[i] === STONE || types[i] === MARBLE) && i !== anchor) { const v = xyz(n, i); if (v[0] > 0 && v[0] < n - 1 && v[2] > 0 && v[2] < n - 1 && v[1] < n - 1) inner.push(i); }
      r.shuffle(inner).slice(0, spec.gold).forEach(i => { types[i] = GOLD; });
    }
    const tgt = [0, 1, 2].map(p => shadow(n, types, F, p));
    let loss = 0;
    drawn.forEach((d, p) => { if (d) for (let c = 0; c < n * n; c++) if (d[c] && !tgt[p][c]) loss++; });
    let badGold = 0;
    for (let i = 0; i < n3; i++) if (FIXED(types[i]) && !F[i]) badGold++;
    const L = { n, n3, types, tgt, drawn, F, M, anchor, hang: !!spec.hang, balance: !!spec.balance, vein: { x: 0, y: 1, z: 2 }[spec.vein] == null ? 1 : { x: 0, y: 1, z: 2 }[spec.vein],
      tools: spec.tools || 'cds', limited: !!spec.limit, loss, badGold, spec };
    L.parts = parts(n, F);
    return L;
  }
  // what is held: tied to the eye (hanging) or resting on the plinth (y = 0), within the cubes of `on`
  function held(n, on, anchor) {
    const n3 = n * n * n, out = new Uint8Array(n3), q = [];
    if (anchor >= 0) { if (on[anchor]) { out[anchor] = 1; q.push(anchor); } }
    else for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = idx(n, x, 0, z); if (on[i]) { out[i] = 1; q.push(i); } }
    while (q.length) {
      const i = q.pop(), x = i % n, y = ((i / n) | 0) % n, z = (i / (n * n)) | 0;
      if (x > 0 && on[i - 1] && !out[i - 1]) { out[i - 1] = 1; q.push(i - 1); }
      if (x < n - 1 && on[i + 1] && !out[i + 1]) { out[i + 1] = 1; q.push(i + 1); }
      if (y > 0 && on[i - n] && !out[i - n]) { out[i - n] = 1; q.push(i - n); }
      if (y < n - 1 && on[i + n] && !out[i + n]) { out[i + n] = 1; q.push(i + n); }
      const nn = n * n;
      if (z > 0 && on[i - nn] && !out[i - nn]) { out[i - nn] = 1; q.push(i - nn); }
      if (z < n - 1 && on[i + nn] && !out[i + nn]) { out[i + nn] = 1; q.push(i + nn); }
    }
    return out;
  }
  // the separate pieces of a body (faces touching) → list of index lists
  function parts(n, on) {
    const n3 = n * n * n, seen = new Uint8Array(n3), out = [], nn = n * n;
    for (let s = 0; s < n3; s++) {
      if (!on[s] || seen[s]) continue;
      const list = [s], q = [s]; seen[s] = 1;
      while (q.length) {
        const i = q.pop(), x = i % n, y = ((i / n) | 0) % n, z = (i / nn) | 0;
        const nb = [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, y > 0 ? i - n : -1, y < n - 1 ? i + n : -1, z > 0 ? i - nn : -1, z < n - 1 ? i + nn : -1];
        for (const j of nb) if (j >= 0 && on[j] && !seen[j]) { seen[j] = 1; q.push(j); list.push(j); }
      }
      out.push(list);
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
  // A game in progress: the cubes there are, the shadows as counts, the strokes
  // =========================================================================
  function start(L) {
    const n = L.n, st = { L, n, t: L.types.slice(), cnt: [new Uint16Array(n * n), new Uint16Array(n * n), new Uint16Array(n * n)], strokes: 0, past: [], lostGold: 0 };
    for (let i = 0; i < L.n3; i++) addCube(st, i, st.t[i], 1);
    return st;
  }
  function addCube(st, i, t, k) { for (let p = 0; p < 3; p++) if (STOPS[t] & (1 << p)) st.cnt[p][cellOf(st.n, i, p)] += k; }
  const inGrid = (n, x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n;
  // the face f of cube i lies open (nothing beside it)
  function open(st, i, f) { const n = st.n, v = xyz(n, i), d = DIRS[f], x = v[0] + d[0], y = v[1] + d[1], z = v[2] + d[2]; return !inGrid(n, x, y, z) || !st.t[idx(n, x, y, z)]; }
  function exposed(st, i) { for (let f = 0; f < 6; f++) if (open(st, i, f)) return true; return false; }
  // the run of marble along the vein through cube i
  function vein(st, i) {
    const n = st.n, a = st.L.vein, v = xyz(n, i), out = [i];
    for (const s of [1, -1]) { const w = v.slice(); for (;;) { w[a] += s; if (w[a] < 0 || w[a] >= n) break; const j = idx(n, w[0], w[1], w[2]); if (st.t[j] !== MARBLE) break; out.push(j); } }
    return out;
  }
  const chip = (st, i) => (st.t[i] === MARBLE ? vein(st, i) : [i]);
  // What a stroke would take → { take: [cube …], why } (why: a word when it can't be struck). A stroke:
  // { k: 'c'|'d'|'s', i: cube, f: face, j: last cube of a chisel row }
  function reach(st, s) {
    const n = st.n, t = st.t, i = s.i;
    if (!(i >= 0 && i < st.L.n3) || !t[i] || !(s.f >= 0 && s.f < 6)) return { take: [], why: 'none' };
    if (st.L.tools.indexOf(s.k) < 0) return { take: [], why: 'tool' };
    if (!open(st, i, s.f)) return { take: [], why: 'closed' };
    const d = DIRS[s.f], v = xyz(n, i), set = new Set();
    if (s.k === 'c') {
      if (FIXED(t[i])) return { take: [], why: t[i] === GOLD ? 'gold' : 'eye' };
      const row = [i];
      if (s.j != null && s.j !== i && s.j >= 0 && s.j < st.L.n3) {
        const w = xyz(n, s.j), diff = [0, 1, 2].filter(a => w[a] !== v[a]);
        if (diff.length === 1 && d[diff[0]] === 0) {
          const a = diff[0], step = w[a] > v[a] ? 1 : -1, u = v.slice();
          while (u[a] !== w[a]) { u[a] += step; const j = idx(n, u[0], u[1], u[2]); if (!t[j] || FIXED(t[j]) || !open(st, j, s.f)) break; row.push(j); }
        }
      }
      row.forEach(j => chip(st, j).forEach(c => set.add(c)));
    } else if (s.k === 'd') {
      if (FIXED(t[i])) return { take: [], why: t[i] === GOLD ? 'gold' : 'eye' };
      const u = v.slice();
      while (inGrid(n, u[0], u[1], u[2])) { const j = idx(n, u[0], u[1], u[2]); if (FIXED(t[j])) break; if (t[j]) set.add(j); u[0] -= d[0]; u[1] -= d[1]; u[2] -= d[2]; }
    } else if (s.k === 's') {
      const a = d[0] ? 0 : d[1] ? 1 : 2;
      for (let j = 0; j < st.L.n3; j++) if (t[j] && xyz(n, j)[a] === v[a]) { if (FIXED(t[j])) return { take: [], why: t[j] === GOLD ? 'gold' : 'eye', plane: true }; set.add(j); }
    } else return { take: [], why: 'tool' };
    return { take: [...set], why: '' };
  }
  // What would fall after taking these: what is no longer held → cubes
  function falls(st, take) {
    const n = st.n, on = new Uint8Array(st.L.n3);
    for (let i = 0; i < st.L.n3; i++) on[i] = st.t[i] ? 1 : 0;
    take.forEach(i => { on[i] = 0; });
    const h = held(n, on, st.L.anchor), out = [];
    for (let i = 0; i < st.L.n3; i++) if (on[i] && !h[i]) out.push(i);
    return out;
  }
  // Strike: → { take, fell } or { why } and nothing changes
  function strike(st, s) {
    const r = reach(st, s);
    if (r.why) return { why: r.why };
    if (!r.take.length) return { why: 'none' };
    const fell = falls(st, r.take), gone = r.take.concat(fell).map(i => [i, st.t[i]]);
    gone.forEach(g => { addCube(st, g[0], g[1], -1); st.t[g[0]] = 0; if (g[1] === GOLD) st.lostGold++; });
    st.strokes++;
    st.past.push({ s: { k: s.k, i: s.i, f: s.f, j: s.j }, gone });
    return { take: r.take, fell };
  }
  function undo(st) {
    const m = st.past.pop();
    if (!m) return null;
    m.gone.forEach(g => { st.t[g[0]] = g[1]; addCube(st, g[0], g[1], 1); if (g[1] === GOLD) st.lostGold--; });
    st.strokes--;
    return m;
  }
  // How it stands: extra (shadow where none is wanted), missing (wanted, no shadow), per lamp and all
  function judge(st) {
    const L = st.L, n = st.n, o = { extra: 0, missing: 0, per: [0, 0, 0].map(() => ({ extra: 0, missing: 0 })), cubes: 0 };
    for (let p = 0; p < 3; p++) for (let c = 0; c < n * n; c++) { const has = st.cnt[p][c] > 0, want = L.tgt[p][c]; if (has && !want) { o.extra++; o.per[p].extra++; } else if (!has && want) { o.missing++; o.per[p].missing++; } }
    for (let i = 0; i < L.n3; i++) if (st.t[i]) o.cubes++;
    o.match = !o.extra && !o.missing;
    o.tilt = L.balance ? tilt(st) : [0, 0];
    o.balanced = !L.balance || (Math.abs(o.tilt[0]) <= BAL && Math.abs(o.tilt[1]) <= BAL);
    o.gold = !st.lostGold;
    o.ok = o.match && o.balanced && o.gold;
    return o;
  }
  const BAL = 0.5;
  // how far the center of mass lies beside the eye, in cubes, along x and z
  function tilt(st, on) {
    const n = st.n, L = st.L, t = on || st.t, a = xyz(n, Math.max(0, L.anchor));
    let w = 0, x = 0, z = 0;
    for (let i = 0; i < L.n3; i++) { const ty = on ? (on[i] ? L.types[i] : 0) : t[i]; if (!ty) continue; const v = xyz(n, i), k = WEIGHT[ty]; w += k; x += v[0] * k; z += v[2] * k; }
    return w ? [x / w - a[0], z / w - a[2]] : [0, 0];
  }
  const onePiece = st => { const on = new Uint8Array(st.L.n3); let any = 0; for (let i = 0; i < st.L.n3; i++) if (st.t[i]) { on[i] = 1; any = 1; } return any && parts(st.n, on).length === 1; };
  const count = st => { let c = 0; for (let i = 0; i < st.L.n3; i++) if (st.t[i]) c++; return c; };

  // =========================================================================
  // The planner: greedy, the stroke that takes most of what must go and none of what stays.
  // A generator (yields now and then) so that a page can run it in slices; run() drains it.
  // =========================================================================
  function* planner(L, keep, tools) {
    const st = start(L), n = L.n, n3 = L.n3, plan = [], tl = tools || L.tools;
    const left = () => { for (let i = 0; i < n3; i++) if (st.t[i] && !keep[i]) return true; return false; };
    let guard = 0;
    while (left()) {
      if (++guard > n3) return null;
      let best = null, bestN = 0;
      const consider = (s, take) => {
        if (!take.length) return;
        for (const j of take) if (keep[j]) return;
        if (take.length > bestN || (take.length === bestN && best && s.k > best.k)) { best = s; bestN = take.length; }
      };
      const sawn = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
      for (let i = 0; i < n3; i++) {
        if (!st.t[i]) continue;
        for (let f = 0; f < 6; f++) {
          if (!open(st, i, f)) continue;
          if (tl.indexOf('d') >= 0 && !keep[i]) { const r = reach(st, { k: 'd', i, f }); if (!r.why) consider({ k: 'd', i, f }, r.take); }
          if (tl.indexOf('s') >= 0) { const a = f >> 1, c = xyz(n, i)[a]; if (!sawn[a][c]) { sawn[a][c] = 1; const r = reach(st, { k: 's', i, f }); if (!r.why) consider({ k: 's', i, f }, r.take); } }
          if (tl.indexOf('c') >= 0 && !keep[i] && !FIXED(st.t[i])) {
            const one = reach(st, { k: 'c', i, f });
            if (!one.why && !one.take.some(j => keep[j])) {
              consider({ k: 'c', i, f }, one.take);
              // the longest clean row from here, along each of the two axes in the face (each row once: from its first cube)
              const v = xyz(n, i);
              for (let a = 0; a < 3; a++) {
                if (a === (f >> 1)) continue;
                const back = v.slice(); back[a]--;
                if (back[a] >= 0) { const b = idx(n, back[0], back[1], back[2]); if (st.t[b] && !keep[b] && !FIXED(st.t[b]) && open(st, b, f)) continue; }
                const u = v.slice(); let j = i;
                for (;;) { u[a]++; if (u[a] >= n) break; const k = idx(n, u[0], u[1], u[2]); if (!st.t[k] || keep[k] || FIXED(st.t[k]) || !open(st, k, f)) break; if (chip(st, k).some(c => keep[c])) break; j = k; }
                if (j !== i) { const r = reach(st, { k: 'c', i, f, j }); if (!r.why) consider({ k: 'c', i, f, j }, r.take); }
              }
            }
          }
        }
      }
      if (!best) return null;
      strike(st, best); plan.push(best);
      yield plan.length;
    }
    return plan;
  }
  function run(gen) { for (;;) { const r = gen.next(); if (r.done) return r.value; } }

  // The lightest body: cubes taken one by one from the outside while the shadows hold (seeded orders, the best of a few)
  function* lighten(L, from, tries) {
    const n = L.n, n3 = L.n3; let best = null;
    for (let k = 0; k < (tries || 3); k++) {
      const r = K.rng('shadowcarver-light:' + k), st = start(L), seq = [];
      // first: down to `from` with the planner's own idea (from is a body the planner reaches)
      for (let i = 0; i < n3; i++) if (st.t[i] && !from[i]) { addCube(st, i, st.t[i], -1); st.t[i] = 0; }
      let again = true;
      while (again) {
        again = false;
        const order = r.shuffle(Array.from({ length: n3 }, (x, i) => i).filter(i => st.t[i] && !FIXED(st.t[i])));
        let ops = 0;
        for (const i of order) {
          if ((++ops & 31) === 0) yield 0;
          if (!st.t[i]) continue;
          let f = -1; for (let q = 0; q < 6; q++) if (open(st, i, q)) { f = q; break; }
          if (f < 0) continue;
          const take = chip(st, i), fell = falls(st, take), gone = take.concat(fell);
          if (gone.some(j => FIXED(st.t[j]))) continue;
          gone.forEach(j => addCube(st, j, st.t[j], -1));
          let ok = true;
          for (let p = 0; p < 3 && ok; p++) for (let c = 0; c < n * n; c++) if (L.tgt[p][c] && !st.cnt[p][c]) { ok = false; break; }
          if (ok && L.balance) { const keepT = st.t.slice(); gone.forEach(j => { keepT[j] = 0; }); const tl = tilt(st, keepT); if (Math.abs(tl[0]) > BAL || Math.abs(tl[1]) > BAL) ok = false; }
          if (!ok) { gone.forEach(j => addCube(st, j, st.t[j], 1)); continue; }
          gone.forEach(j => { st.t[j] = 0; });
          seq.push({ k: 'c', i, f }); again = true;
        }
        yield seq.length;
      }
      const c = count(st);
      if (!best || c < best.count) best = { count: c, seq, body: Uint8Array.from(st.t, v => (v ? 1 : 0)) };
    }
    return best;
  }

  // A hanging piece in balance: from F take cubes (from the outside, shadows holding) that bring the weight under the eye
  function* balanceBody(L) {
    const st = start(L), n = L.n, n3 = L.n3;
    for (let i = 0; i < n3; i++) if (st.t[i] && !L.F[i]) { addCube(st, i, st.t[i], -1); st.t[i] = 0; }
    const off = () => { const t = tilt(st); return Math.max(Math.abs(t[0]), Math.abs(t[1])); };
    for (let guard = 0; guard < n3 && off() > BAL * 0.8; guard++) {
      let best = -1, bestOff = off(), bestGone = null;
      for (let i = 0; i < n3; i++) {
        if ((i & 63) === 0) yield 0;
        if (!st.t[i] || FIXED(st.t[i]) || !exposed(st, i)) continue;
        const take = chip(st, i), gone = take.concat(falls(st, take));
        if (gone.some(j => FIXED(st.t[j]))) continue;
        gone.forEach(j => addCube(st, j, st.t[j], -1));
        let ok = true;
        for (let p = 0; p < 3 && ok; p++) for (let c = 0; c < n * n; c++) if (L.tgt[p][c] && !st.cnt[p][c]) { ok = false; break; }
        if (ok) { const keepT = st.t.slice(); gone.forEach(j => { keepT[j] = 0; }); const t = tilt(st, keepT), o = Math.max(Math.abs(t[0]), Math.abs(t[1])); if (o < bestOff - 1e-9) { bestOff = o; best = i; bestGone = gone; } }
        gone.forEach(j => addCube(st, j, st.t[j], 1));
      }
      if (best < 0) break;
      bestGone.forEach(j => { addCube(st, j, st.t[j], -1); st.t[j] = 0; });
    }
    return off() <= BAL ? Uint8Array.from(st.t, v => (v ? 1 : 0)) : null;
  }

  // Everything a level needs beyond its shape: the body to aim at, the par, the second star → generator of { keep, plan, par, two, light }
  function* study(L) {
    let keep = L.F;
    if (L.balance) { keep = yield* balanceBody(L); if (!keep) return null; }
    const plan = yield* planner(L, keep);
    if (!plan) return null;
    let two = 'light', piece = null, light = null;
    if (!L.balance && L.parts.length > 1) {
      // one piece alone that throws all three shadows?
      for (const part of L.parts) { const on = new Uint8Array(L.n3); part.forEach(i => { on[i] = 1; }); let ok = true; for (let i = 0; i < L.n3 && ok; i++) if (L.F[i] && !on[i] && FIXED(L.types[i])) ok = false; for (let p = 0; p < 3 && ok; p++) { const s = shadow(L.n, L.types, on, p); for (let c = 0; c < L.n * L.n; c++) if (s[c] !== L.tgt[p][c]) { ok = false; break; } } if (ok) { piece = on; break; } }
      if (piece) two = 'piece';
    }
    if (two === 'light') light = yield* lighten(L, keep, L.n3 > 800 ? 2 : 3);
    return { keep, plan, par: plan.length, two, piece, light: light ? light.count : 0, lightSeq: light ? light.seq : null };
  }
  // the par and the limit, by difficulty (0 relaxed, 1 normal, 2 hard)
  const parOf = (par, diff) => par + [2, 1, 0][diff == null ? 1 : diff];
  const limitOf = (par, diff) => par + [3, 1, 0][diff == null ? 1 : diff];
  // stars: [shadows true, one piece | lightest, within the par]
  function starsOf(st, info, diff) {
    const j = judge(st);
    if (!j.ok) return 0;
    let s = 1;
    if (info.two === 'piece' ? onePiece(st) : count(st) <= info.light) s |= 2;
    if (st.strokes <= parOf(info.par, diff)) s |= 4;
    return s;
  }
  const starCount = b => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1);

  // =========================================================================
  // Made by a program: the daily, the quarry. Three pictures from the library, turned until they fit.
  // =========================================================================
  function flipRows(rows) { return rows.map(r => r.slice().reverse()); }
  function turnRows(rows) { const n = rows.length; return rows.map((r, i) => r.map((v, j) => rows[n - 1 - j][i])); }
  function invent(lib, seed, n, extra) {
    const r = K.rng('shadowcarver-invent:' + seed), pool = lib.filter(p => p.n === n);
    if (pool.length < 3) return null;
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = r.pick(pool), b = r.pick(pool), c = r.pick(pool);
      if (a === b || b === c || a === c) continue;
      let f = pic(a.p, n), s = pic(b.p, n), t = pic(c.p, n);
      if (!a.word && r() < 0.5) f = flipRows(f);
      if (!b.word && r() < 0.5) s = flipRows(s);
      if (!c.word) { const q = r.int(4); for (let m = 0; m < q; m++) t = turnRows(t); }
      const spec = Object.assign({ n, front: rowsText(f), side: rowsText(s), top: rowsText(t) }, extra || {});
      let L;
      try { L = make(spec, seed); } catch (e) { continue; }
      const kept = L.tgt.reduce((x, a2) => x + a2.reduce((y, v) => y + v, 0), 0);
      const score = L.loss * 3 - kept * 0.05 + (L.badGold ? 99 : 0);
      if (!best || score < best.score) best = { score, spec, names: [c.name, a.name, b.name], loss: L.loss };
      if (L.loss === 0) break;
    }
    return best;
  }
  // the quarry: endless, larger and stranger as it goes
  function quarrySpec(lib, k) {
    const sizes = [6, 6, 7, 7, 8, 8, 9, 9, 10, 10], n = sizes[Math.min(sizes.length - 1, Math.floor((k - 1) / 3))];
    const r = K.rng('shadowcarver-q:' + k), ex = {};
    const roll = r.int(6);
    if (k > 3 && roll === 1) { ex.base = 'M'; ex.vein = r.pick(['x', 'y', 'z']); }
    if (k > 5 && roll === 2) ex.gold = 1 + r.int(3);
    if (k > 8 && roll === 3) ex.layers = Array.from({ length: n }, (x, i) => 'Sbgy'[(i + r.int(2)) % 4]).join('');
    if (k > 10 && roll === 4) ex.hang = 1;
    return invent(lib, 'q' + k, n, ex);
  }
  const dailySpec = (lib, day) => invent(lib, 'day:' + day, 8, K.rng('shadowcarver-dex:' + day).int(3) === 0 ? { base: 'M', vein: 'y' } : {});

  // =========================================================================
  // The workshop: three pictures drawn by the player, shared as a code
  // =========================================================================
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function bitsOut(bits) { let s = ''; for (let i = 0; i < bits.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v = (v << 1) | (bits[i + k] ? 1 : 0); s += B64[v]; } return s; }
  function bitsIn(s, len) { const out = new Uint8Array(len); for (let i = 0; i < s.length; i++) { const v = B64.indexOf(s[i]); if (v < 0) return null; for (let k = 0; k < 6; k++) { const at = i * 6 + k; if (at < len) out[at] = (v >> (5 - k)) & 1; } } return out; }
  // rows of 0/1 for top, front, side → 'n.code'
  function encodeDesign(n, three) { const bits = []; three.forEach(rows => rows.forEach(r => r.forEach(v => bits.push(v ? 1 : 0)))); return n + '.' + bitsOut(bits); }
  function decodeDesign(code) {
    const m = /^(\d{1,2})\.([A-Za-z0-9_-]+)$/.exec(String(code || '').trim());
    if (!m) return null;
    const n = +m[1];
    if (n < 4 || n > 10 || m[2].length !== Math.ceil(3 * n * n / 6)) return null;
    const bits = bitsIn(m[2], 3 * n * n);
    if (!bits) return null;
    const three = [0, 1, 2].map(p => Array.from({ length: n }, (x, r) => Array.from({ length: n }, (y, c) => bits[p * n * n + r * n + c])));
    return { n, three };
  }
  // a body as a short text, for the gallery: a bit per cube
  const bodyOut = (t) => bitsOut(Array.from(t, v => (v ? 1 : 0)));
  const bodyIn = (s, n3) => bitsIn(s, n3);

  // =========================================================================
  // What is kept, on all devices: { at: levels reached, st: { n: star bits }, sk: { n: fewest strokes }, w: { n: body },
  //   seen: { key: 1 } (letters read), d: { day: star bits }, q: quarry reached, end: '' | 'signed' | 'plain' }
  // =========================================================================
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { at: K.clamp(Math.floor(raw.at) || 1, 1, 999), st: {}, sk: {}, w: {}, seen: {}, d: {}, q: K.clamp(Math.floor(raw.q) || 1, 1, 99999), end: raw.end === 'signed' || raw.end === 'plain' ? raw.end : '' };
    if (isObj(raw.st)) Object.keys(raw.st).forEach(k => { if (/^\d{1,3}$/.test(k)) { const v = raw.st[k] | 0; if (v > 0) o.st[k] = (v & 7) | 1; } });
    if (isObj(raw.sk)) Object.keys(raw.sk).forEach(k => { if (/^\d{1,3}$/.test(k) && raw.sk[k] > 0) o.sk[k] = Math.min(9999, raw.sk[k] | 0); });
    if (isObj(raw.w)) Object.keys(raw.w).forEach(k => { if (/^\d{1,3}$/.test(k) && typeof raw.w[k] === 'string' && /^[A-Za-z0-9_-]{1,300}$/.test(raw.w[k])) o.w[k] = raw.w[k]; });
    if (isObj(raw.seen)) Object.keys(raw.seen).forEach(k => { if (/^[a-z0-9:-]{1,24}$/.test(k) && raw.seen[k]) o.seen[k] = 1; });
    if (isObj(raw.d)) Object.keys(raw.d).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) { const v = raw.d[k] | 0; if (v > 0) o.d[k] = (v & 7) | 1; } });
    return o;
  }
  function merge(a, b) {
    const o = clean(a), x = clean(b);
    o.at = Math.max(o.at, x.at); o.q = Math.max(o.q, x.q);
    Object.keys(x.st).forEach(k => { o.st[k] = (o.st[k] || 0) | x.st[k]; });
    Object.keys(x.sk).forEach(k => { o.sk[k] = Math.min(o.sk[k] || 1e9, x.sk[k]); });
    Object.keys(x.w).forEach(k => { if (!o.w[k] || x.w[k] < o.w[k]) o.w[k] = x.w[k]; });   // the same on both sides, whoever is first
    Object.keys(x.seen).forEach(k => { o.seen[k] = 1; });
    Object.keys(x.d).forEach(k => { o.d[k] = (o.d[k] || 0) | x.d[k]; });
    if (!o.end || (x.end && x.end < o.end)) o.end = x.end || o.end;
    return o;
  }

  const Game = { STONE, MARBLE, GOLD, GLASS, BLUE, GREEN, AMBER, EYE, STOPS, WEIGHT, MATNAME, DIRS, TOOLS, BAL, FIXED,
    pic, toCells, toRows, rowsText, cellOf, xyz, idx, make, held, parts, shadow, start, open, exposed, reach, falls, strike, undo, judge, tilt,
    onePiece, count, planner, lighten, balanceBody, study, run, parOf, limitOf, starsOf, starCount, invent, quarrySpec, dailySpec,
    encodeDesign, decodeDesign, bodyOut, bodyIn, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__shadowcarverRules = Game;
  //@@PAGE@@
})();
