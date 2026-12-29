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
    // broken data (an old save, a hand-edited link) never stops the game: a bad size is 5, a bad picture is free
    const n = Math.floor(spec.n) >= 4 && Math.floor(spec.n) <= 12 ? Math.floor(spec.n) : 5, n3 = n * n * n, kinds = [spec.top, spec.front, spec.side];
    const safePic = s => { try { return pic(s, n); } catch (e) { return null; } };
    const drawn = kinds.map((s, p) => { const r = s == null || s === '*' ? null : safePic(s); return r ? toCells(p, r, n) : null; });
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
  function isOpen(st, i, f) { const n = st.n, v = xyz(n, i), d = DIRS[f], x = v[0] + d[0], y = v[1] + d[1], z = v[2] + d[2]; return !inGrid(n, x, y, z) || !st.t[idx(n, x, y, z)]; }
  function exposed(st, i) { for (let f = 0; f < 6; f++) if (isOpen(st, i, f)) return true; return false; }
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
    if (!isOpen(st, i, s.f)) return { take: [], why: 'closed' };
    const d = DIRS[s.f], v = xyz(n, i), set = new Set();
    if (s.k === 'c') {
      if (FIXED(t[i])) return { take: [], why: t[i] === GOLD ? 'gold' : 'eye' };
      const row = [i];
      if (s.j != null && s.j !== i && s.j >= 0 && s.j < st.L.n3) {
        const w = xyz(n, s.j), diff = [0, 1, 2].filter(a => w[a] !== v[a]);
        if (diff.length === 1 && d[diff[0]] === 0) {
          const a = diff[0], step = w[a] > v[a] ? 1 : -1, u = v.slice();
          while (u[a] !== w[a]) { u[a] += step; const j = idx(n, u[0], u[1], u[2]); if (!t[j] || FIXED(t[j]) || !isOpen(st, j, s.f)) break; row.push(j); }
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
          if (!isOpen(st, i, f)) continue;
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
                if (back[a] >= 0) { const b = idx(n, back[0], back[1], back[2]); if (st.t[b] && !keep[b] && !FIXED(st.t[b]) && isOpen(st, b, f)) continue; }
                const u = v.slice(); let j = i;
                for (;;) { u[a]++; if (u[a] >= n) break; const k = idx(n, u[0], u[1], u[2]); if (!st.t[k] || keep[k] || FIXED(st.t[k]) || !isOpen(st, k, f)) break; if (chip(st, k).some(c => keep[c])) break; j = k; }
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
          let f = -1; for (let q = 0; q < 6; q++) if (isOpen(st, i, q)) { f = q; break; }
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
  // a picture drawn at size m, at size n >= m (nearest cell: stays in one piece)
  function scaleRows(rows, n) { const m = rows.length; return Array.from({ length: n }, (x, r) => Array.from({ length: n }, (y, c) => rows[Math.floor(r * m / n)][Math.floor(c * m / n)])); }
  function* invent(lib, seed, n, extra) {
    const r = K.rng('shadowcarver-invent:' + seed), pool = lib.filter(p => p.n <= n && p.n >= n - 3);
    if (pool.length < 3) return null;
    const get = p => (p.n === n ? pic(p.p, n) : scaleRows(pic(p.p, p.n), n));
    let best = null;
    for (let k = 0; k < 60; k++) {
      const a = r.pick(pool), b = r.pick(pool), c = r.pick(pool);
      if (a === b || b === c || a === c) continue;
      let f = get(a), s = get(b), t = get(c);
      if (!a.word && r() < 0.5) f = flipRows(f);
      if (!b.word && r() < 0.5) s = flipRows(s);
      { const q = r.int(4); for (let m = 0; m < q; m++) t = turnRows(t); }
      // three pictures if they agree; else the floor is left free
      for (const top of [rowsText(t), null]) {
        const spec = Object.assign({ n, front: rowsText(f), side: rowsText(s), top }, extra || {});
        let L;
        try { L = make(spec, seed); } catch (e) { continue; }
        yield;
        const kept = L.tgt.reduce((x, a2) => x + a2.reduce((y, v) => y + v, 0), 0);
        const score = L.loss * 3 - kept * 0.05 + (L.badGold ? 99 : 0) + (top ? 0 : 6) + (L.anchor < 0 && spec.hang ? 99 : 0);
        if (!best || score < best.score) best = { score, spec, names: top ? [c.name, a.name, b.name] : [a.name, b.name], loss: L.loss };
        if (L.loss === 0) break;
      }
      if (best && best.loss === 0 && best.spec.top && k > 8) break;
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
    if (k > 8 && roll === 3) ex.limit = 1;
    if (k > 10 && roll === 4) ex.hang = 1;
    return invent(lib, 'q' + k, n, ex);
  }
  // generators: drain with run() in node, in slices on the page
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
    pic, toCells, toRows, rowsText, cellOf, xyz, idx, make, held, parts, shadow, start, isOpen, exposed, reach, falls, strike, undo, judge, tilt,
    onePiece, count, planner, lighten, balanceBody, study, run, parOf, limitOf, starsOf, starCount, invent, quarrySpec, dailySpec,
    encodeDesign, decodeDesign, bodyOut, bodyIn, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__shadowcarverRules = Game;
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
    1: [184, 171, 152], 2: [232, 228, 220], 3: [217, 168, 62], 4: [180, 220, 232], 5: [112, 142, 186], 6: [124, 162, 104], 7: [214, 154, 76], 8: [64, 64, 72]
  };
  const INK = { shadow: 'rgba(24,17,13,0.84)', chalk: 'rgba(250,240,218,0.95)', extra: 'rgba(255,120,80,0.95)', wall: '#c9b99f', lamp: ['#ffd9a0', '#ffe6bf', '#ffe1b0'] };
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
  if (m > 1.5 && m < 2.5) { vec2 q = uVein < 0.5 ? p.yz : (uVein < 1.5 ? p.xz : p.xy);
    float v = abs(sin((q.x * 1.31 + q.y * 0.77) * 2.1 + n3(p * 1.6) * 4.5));
    col = vec3(0.91, 0.89, 0.85) * (0.94 + 0.08 * g); col = mix(col, vec3(0.36, 0.37, 0.42), smoothstep(0.11, 0.0, v)); spec = 0.25; }
  else if (m > 2.5 && m < 3.5) { col = vec3(0.86, 0.64, 0.2) * (0.85 + 0.25 * g); spec = 1.0; }
  else if (m > 3.5 && m < 4.5) { col = vec3(0.72, 0.88, 0.94); spec = 0.8; }
  else if (m > 4.5 && m < 5.5) { col = vec3(0.40, 0.53, 0.74) * (0.85 + 0.25 * g); col *= 1.0 - 0.28 * step(0.72, fract(p.y * 3.0)); }
  else if (m > 5.5 && m < 6.5) { col = vec3(0.45, 0.62, 0.38) * (0.85 + 0.25 * g); col *= 1.0 - 0.28 * step(0.72, fract((p.x + p.z) * 3.0)); }
  else if (m > 6.5 && m < 7.5) { col = vec3(0.84, 0.58, 0.26) * (0.85 + 0.25 * g); vec2 c = fract(vUV * 3.0) - 0.5; col *= 1.0 - 0.3 * step(length(c), 0.17); }
  else if (m > 7.5 && m < 8.5) { col = vec3(0.23, 0.23, 0.26) * (0.9 + 0.2 * g); spec = 0.7; }
  else if (m > 8.5) { col = vec3(0.55, 0.50, 0.44) * (0.9 + 0.2 * g); }
  vec3 v = normalize(uEye - vW);
  vec3 li = uAmb + uC0 * max(dot(n, uL0), 0.0) + uC1 * max(dot(n, uL1), 0.0) + uC2 * max(dot(n, uL2), 0.0);
  float ao = mix(0.42, 1.0, vI.x);
  vec3 c = col * li * ao;
  if (spec > 0.0) { float s = pow(max(dot(n, normalize(uL1 + v)), 0.0), 40.0) + pow(max(dot(n, normalize(uL2 + v)), 0.0), 40.0) + pow(max(dot(n, normalize(uL0 + v)), 0.0), 40.0); c += spec * s * vec3(1.0, 0.92, 0.75) * 0.6; }
  float e = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
  c *= mix(uGrid > 0.5 ? 0.62 : 0.84, 1.0, smoothstep(0.0, uGrid > 0.5 ? 0.07 : 0.045, e));
  if (fl > 0.5 && fl < 1.5 || fl > 2.5) { c = mix(c, vec3(1.0, 0.47, 0.2), 0.5 + 0.1 * sin(uTime * 7.0)); c *= 1.0 - 0.3 * step(0.62, fract((vUV.x + vUV.y) * 2.5)); if (fl > 2.5) c *= mix(0.4, 1.0, smoothstep(0.0, 0.1, e)); }
  else if (fl > 1.5 && fl < 2.5) { float d = min(abs(vUV.x - vUV.y), abs(vUV.x + vUV.y - 1.0)); float inn = step(abs(vUV.x - 0.5), 0.22) * step(abs(vUV.y - 0.5), 0.22); c = mix(c, vec3(0.98, 0.94, 0.84), 0.85 * inn * smoothstep(0.06, 0.025, d)); }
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
        const base = MAT[x.t] || MAT[1], ao = 0.55 + 0.45 * x.ao, hot = x.fl === 1 || x.fl === 3;
        let col = base.map(v => Math.round(Math.min(255, v * lit * ao)));
        if (hot) col = col.map((v, i) => Math.round(v * 0.5 + [255, 120, 50][i] * 0.5));
        const q = it.q.map(P); if (q.some(z => !z)) return;
        g.beginPath(); q.forEach((z, i) => (i ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1]))); g.closePath();
        g.fillStyle = it.a.glass ? 'rgba(190,225,235,0.28)' : 'rgb(' + col.join(',') + ')'; g.fill();
        g.strokeStyle = it.a.glass ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,' + (o.grid ? 0.4 : 0.16) + ')'; g.lineWidth = 1; g.stroke();
        if (x.fl === 2) { const m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; g.strokeStyle = 'rgba(250,240,218,0.9)'; g.lineWidth = 1.5; g.beginPath(); const p1 = m(q[0], q[2], 0.3), p2 = m(q[0], q[2], 0.7), p3 = m(q[1], q[3], 0.3), p4 = m(q[1], q[3], 0.7); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.moveTo(p3[0], p3[1]); g.lineTo(p4[0], p4[1]); g.stroke(); }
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
  function sfx(kind, mat, count) {
    const a = K.audio(); if (!a) return;
    const t = a.currentTime + 0.005, r = 0.92 + Math.random() * 0.16;
    try {
      if (kind === 'chisel') {
        const many = Math.min(4, count || 1);
        for (let k = 0; k < many; k++) {
          const at = t + k * 0.055;
          if (mat === MARBLE) { knock(a, at, { f: 2400 * r, d: 0.05, v: 0.16, q: 2 }); ring(a, at, { f: 1850 * r, d: 0.22, v: 0.03 }); ring(a, at, { f: 2770 * r, d: 0.12, v: 0.015 }); }
          else if (mat === GLASS) { ring(a, at, { f: 3100 * r, d: 0.35, v: 0.05 }); ring(a, at + 0.02, { f: 4650 * r, d: 0.25, v: 0.03 }); knock(a, at, { f: 5000, d: 0.04, v: 0.06, q: 3 }); }
          else if (mat >= BLUE && mat <= AMBER) { knock(a, at, { f: 1500 * r, d: 0.07, v: 0.2, q: 1.4 }); ring(a, at, { f: 620 * r, d: 0.08, v: 0.04, w: 'triangle' }); }
          else { knock(a, at, { f: 1150 * r, d: 0.07, v: 0.24, q: 1.1 }); knock(a, at, { f: 320, d: 0.09, v: 0.12, type: 'lowpass' }); ring(a, at, { f: 210 * r, f2: 120, d: 0.08, v: 0.06 }); }
        }
        knock(a, t + 0.08, { f: 3200, f2: 1400, d: 0.45, v: 0.025, q: 0.7 });            // dust
      } else if (kind === 'drill') {
        const s = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
        s.type = 'sawtooth'; s.frequency.setValueAtTime(170 * r, t); s.frequency.linearRampToValueAtTime(240 * r, t + 0.3); f.type = 'lowpass'; f.frequency.value = 1400;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.02); g.gain.setValueAtTime(0.05, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); s.stop(t + 0.42);
        knock(a, t, { f: 1800, d: 0.36, v: 0.09, q: 0.8 });
        knock(a, t + 0.3, { f: 900, d: 0.1, v: 0.18 });
      } else if (kind === 'saw') {
        for (let k = 0; k < 4; k++) knock(a, t + k * 0.11, { f: 2300 * r + (k % 2) * 500, f2: 900, d: 0.1, v: 0.14, q: 0.9, a: 0.03 });
        knock(a, t + 0.45, { f: 300, d: 0.16, v: 0.2, type: 'lowpass' });
      } else if (kind === 'fall') {
        knock(a, t, { f: 180, d: 0.3, v: 0.4, type: 'lowpass' }); ring(a, t, { f: 90, f2: 45, d: 0.25, v: 0.15 });
        for (let k = 0; k < 5; k++) knock(a, t + 0.06 + k * 0.045 + Math.random() * 0.03, { f: 900 + Math.random() * 1600, d: 0.05, v: 0.08 });
      } else if (kind === 'gold') {
        ring(a, t, { f: 1320, d: 0.5, v: 0.05, w: 'triangle' }); ring(a, t, { f: 1980 * 1.004, d: 0.35, v: 0.03 }); ring(a, t, { f: 2710, d: 0.25, v: 0.02 }); knock(a, t, { f: 3000, d: 0.03, v: 0.08 });
      }
    } catch (e) {}
  }
  // the studio at night: a low room tone and slow soft chords, only while the sound is on
  function Ambience() {
    let nodes = null, timer = 0;
    const A = {
      get on() { return !!nodes; },
      start() {
        const a = K.audio(); if (!a || nodes) return;
        const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), master = a.createGain();
        s.buffer = voice(a); s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0.05; master.gain.setValueAtTime(0.0001, a.currentTime); master.gain.exponentialRampToValueAtTime(1, a.currentTime + 1.5);
        s.connect(f); f.connect(g); g.connect(master); master.connect(a.destination); s.start();
        nodes = { s, master };
        const CH = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 261.6, 329.6]];
        let k = 0;
        const chord = () => {
          if (!nodes) return;
          const t = a.currentTime;
          CH[k++ % CH.length].forEach((hz, i) => { const o = a.createOscillator(), gg = a.createGain(); o.type = 'sine'; o.frequency.value = hz * (1 + (i - 1) * 0.0015); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.012, t + 2.5); gg.gain.exponentialRampToValueAtTime(0.0001, t + 7.5); o.connect(gg); gg.connect(master); o.start(t); o.stop(t + 7.6); });
          timer = setTimeout(chord, 6500);
        };
        timer = setTimeout(chord, 800);
      },
      stop() { if (!nodes) return; clearTimeout(timer); const a = K.audio(), m = nodes; nodes = null; try { m.master.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.4); m.s.stop(a.currentTime + 0.45); } catch (e) {} }
    };
    return A;
  }

  // =========================================================================
  // The widget
  // =========================================================================
  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🗿 Shadow Carver', game: true, sound: true, size: [1000, 740],
      html: `
        <div class="ck-stats sc-head">
          <div class="ck-stat sc-what"><span class="ck-k" data-k="what">Commission</span><b class="ck-v ck-cut" data-v="what"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="strokes">Strokes</span><b class="ck-v" data-v="strokes">0</b></div>
        </div>
        <div class="sc-minis">
          ${LAMPS.map((x, p) => `<button type="button" class="sc-mini" data-lamp="${p}" aria-label="${x} lamp"><canvas></canvas><span class="sc-mtext"><span class="sc-lamp"><i></i>${x}</span><span class="sc-state"></span></span></button>`).join('')}
        </div>
        <div class="ck-stage sc-stage">
          <canvas class="sc-gl ck-hold" role="img" aria-label="The block"></canvas>
          <canvas class="sc-fx" aria-hidden="true"></canvas>
          <button type="button" class="sc-note" hidden></button>
        </div>
        <div class="ck-bar sc-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool sc-t" data-tool="c" aria-pressed="true">${toolIcon('c')}Chisel</button>
          <button class="ck-tool sc-t" data-tool="d">${toolIcon('d')}Drill</button>
          <button class="ck-tool sc-t" data-tool="s">${toolIcon('s')}Saw</button>
          <button class="ck-tool go sc-act" data-act="act">${K.icon('check')}<span>Sign</span></button>
        </div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Commissions', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        G && G.kind !== 'story' ? { label: 'Back to the commissions', icon: 'left', run: () => startStory(D.state.at) } : null,
        { label: D.state.d[today] ? 'Daily block: done' : 'Daily block', icon: 'calendar', run: () => startDaily() },
        { label: 'Quarry', icon: 'layers', run: () => startQuarry() },
        { label: 'Workshop', icon: 'edit', run: () => workshop() },
        { label: 'Gallery', icon: 'image', run: () => gallery() },
        { label: 'Journal', icon: 'book', run: () => journal() },
        '-',
        { label: 'Start this block again', icon: 'restart', off: !G || !G.st.past.length, run: () => again() },
        { label: 'Turn back to the start', icon: 'rotate', run: () => { G.cam = freshCam(); look(-1); drawSoon(); } }],
      help: `<p><b>Make the three shadows match the chalk lines</b>: on the floor (top lamp), the back wall (front lamp) and the side wall (side lamp).</p>
        <p><b>Chisel</b> takes one cube; drag along a face for a row. <b>Drill</b> goes straight through. <b>Saw</b> takes a whole layer.</p>
        <p>Hatched: shadow where none is wanted. A ring: you cut too far. Undo has no limit.</p>
        <p>Drag beside the block to turn it, two fingers to zoom. Tap a shadow to look from its lamp.</p>
        <p>What nothing holds falls and breaks. Gold must stay. Glass throws no shadow. Marble breaks along its veins.</p>
        <p>When all three match, <b>Sign</b> it. Stars: true shadows, one piece (or the lightest), within the strokes.</p>`,
      layout, save, pause: () => { amb.stop(); }, resume: () => { ambUpdate(); }, close: () => { amb.stop(); },
      back: () => { if (G && G.sel) { choose(null); return true; } if (G && G.cam.look) { look(-1); return true; } return false; },
      keys(k) {
        if (!G) return false;
        const c = G.cam;
        if (k === 'ArrowLeft') { c.yaw -= 0.2; look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowRight') { c.yaw += 0.2; look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowUp') { c.pitch = K.clamp(c.pitch + 0.12, 0.05, 1.5); look(-1, true); drawSoon(); return true; }
        if (k === 'ArrowDown') { c.pitch = K.clamp(c.pitch - 0.12, 0.05, 1.5); look(-1, true); drawSoon(); return true; }
        if (k === '+' || k === '=') { c.zoom = K.clamp(c.zoom * 1.15, 0.6, 4); drawSoon(); return true; }
        if (k === '-') { c.zoom = K.clamp(c.zoom / 1.15, 0.6, 4); drawSoon(); return true; }
        if (k === '1' || k === 'c') { tool('c'); return true; }
        if (k === '2' || k === 'd') { tool('d'); return true; }
        if (k === '3' || k === 's') { tool('s'); return true; }
        if (k === 'u' || k === 'undo') { acts.undo(); return true; }
        if (k === 't' || k === 'f' || k === 'v') { look({ t: 0, f: 1, v: 2 }[k] === G.cam.lamp && G.cam.look ? -1 : { t: 0, f: 1, v: 2 }[k]); return true; }
        if (k === 'Enter' || k === ' ') { acts.act(); return true; }
        return false;
      }
    });
    if (!F) return;
    F.root.classList.add('sc-dark');

    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { diff: 1, mode: K.coarse() ? 'aim' : 'tap', left: 0, grid: 0, amb: 0, chips: 1, game: null, tool: 'c', shop: null });
    const stage = F.q('.sc-stage'), glc = F.q('.sc-gl'), fxc = F.q('.sc-fx'), fx = fxc.getContext('2d');
    const V = View(glc);
    V.again = () => { if (G) { meshUp(); shadowsUp(); drawSoon(); } };
    const amb = Ambience();
    const minis = F.qa('.sc-mini').map(b => ({ b, c: b.querySelector('canvas') }));
    const wallCanvas = [0, 1, 2].map(() => document.createElement('canvas'));
    const L = F.loop(step, false);
    let DATA = null, LEVELS = [], LIB = [], G = null, hover = null, chips = [], dust = [], drop = null, busyTill = 0, shake = 0, studyToken = 0, wasOk = false;

    // ---- levels: every commission in order, numbered from 1
    function boot(data) {
      DATA = data; LIB = data.lib || [];
      LEVELS = [];
      data.chapters.forEach((ch, c) => ch.levels.forEach((lv, k) => LEVELS.push(Object.assign({ no: LEVELS.length + 1, ch: c, k }, lv))));
      const shared = /[#&]sc=([0-9]{1,2}\.[A-Za-z0-9_-]+)/.exec(String(location.hash || ''));
      if (shared) { try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) {} const d = decodeDesign(shared[1]); if (d) { P.set('shop', shared[1]); startShop(shared[1]); return; } }
      const was = P.game;
      if (was && was.kind === 'daily' && was.day === today) startDaily(was.past);
      else if (was && was.kind === 'quarry' && was.k === D.state.q) startQuarry(was.past);
      else if (was && was.kind === 'shop' && was.code) startShop(was.code, was.past);
      else if (was && was.kind === 'story' && was.n >= 1 && was.n <= Math.min(D.state.at, LEVELS.length)) startStory(was.n, was.past, true);
      else startStory(Math.min(D.state.at, LEVELS.length), null, true);
    }
    const toolsAt = no => (no >= 6 ? 'cds' : no >= 3 ? 'cd' : 'c');

    // ---- a game: { kind, n (story), day, k (quarry), code (shop), spec, L, st, info, sel, cam }
    function setUp(o, past) {
      const spec = o.spec, L0 = make(spec, o.seed);
      if (!spec.tools) L0.tools = o.kind === 'story' ? toolsAt(o.n) : 'cds';
      G = Object.assign({ L: L0, st: start(L0), info: null, sel: null, cam: G && G.cam && G.L.n === spec.n ? Object.assign(G.cam, { look: 0 }) : freshCam(), signed: false }, o);
      wasOk = false; chips = []; dust = []; drop = null; hover = null;
      if (Array.isArray(past)) past.forEach(s => { if (s && s.k) strike(G.st, s); });
      if (L0.tools.indexOf(P.tool) < 0) P.set('tool', 'c');
      V.scene(L0.n, L0.hang);
      V.rod(L0.hang && L0.anchor >= 0 ? (() => { const v = xyz(L0.n, L0.anchor); return [v[0] + 0.5 - L0.n / 2, v[1] + 1 + V.H, v[2] + 0.5 - L0.n / 2]; })() : null);
      F.unsheet();
      tools(); meshUp(); shadowsUp(); hud(); layout(); save();
      wasOk = judge(G.st).ok;
      // the par, the stars: worked out in slices
      const token = ++studyToken, gen = study(L0);
      const slice = () => {
        if (token !== studyToken || !F.open) return;
        const t0 = performance.now(); let r;
        do { r = gen.next(); } while (!r.done && performance.now() - t0 < 8);
        if (!r.done) { F.later(slice, 0); return; }
        if (token !== studyToken) return;
        G.info = r.value || { par: 99, two: 'light', light: 0, plan: [] };
        hud();
      };
      F.later(slice, 0);
      if (o.kind === 'story' && o.n === 1 && !G.st.past.length) F.coach(F.touch ? 'Tap a cube that sticks out of the chalk lines' : 'Click a cube that sticks out of the chalk lines', 'carve');
    }
    let inventToken = 0;
    function freshCam() { return { yaw: 0.68, pitch: 0.42, zoom: 1, look: 0, lamp: -1 }; }
    function storySpec(no) { const lv = LEVELS[no - 1]; return lv; }
    function startStory(no, past, quiet) {
      inventToken++;
      no = K.clamp(no, 1, LEVELS.length);
      setUp({ kind: 'story', n: no, spec: storySpec(no), seed: 'L' + no }, past);
      const lv = LEVELS[no - 1];
      note(lv);
      if (!quiet) { const first = !lv.k && DATA.chapters[lv.ch].intro && !D.state.seen['c' + lv.ch]; if (first) chapterPages(lv.ch, 'intro', () => letter(lv)); else if (!D.state.seen['l' + no]) letter(lv); }
    }
    // the daily and the quarry are worked out in slices, so the page never stalls
    function inSlices(gen, done) {
      const token = ++inventToken;
      const slice = () => {
        if (token !== inventToken || !F.open) return;
        const t0 = performance.now(); let r;
        do { r = gen.next(); } while (!r.done && performance.now() - t0 < 8);
        if (!r.done) { F.later(slice, 0); return; }
        done(r.value);
      };
      F.later(slice, 0);
    }
    function startDaily(past) { inSlices(dailySpec(LIB, today), d => { if (!d) return; setUp({ kind: 'daily', day: today, spec: d.spec, seed: today, names: d.names }, past); note(null); }); }
    function startQuarry(past) { const k = D.state.q; inSlices(quarrySpec(LIB, k), d => { if (!d) return; setUp({ kind: 'quarry', k, spec: d.spec, seed: 'q' + k, names: d.names }, past); note(null); }); }
    function startShop(code, past) {
      inventToken++;
      const d = decodeDesign(code); if (!d) { K.toast('That code is not a block', 'error'); return; }
      const spec = { n: d.n, top: rowsText(d.three[0]), front: rowsText(d.three[1]), side: rowsText(d.three[2]) };
      setUp({ kind: 'shop', code, spec, seed: code }, past); note(null);
    }
    function again() {
      if (!G || !G.st.past.length) return;
      const past = G.st.past.map(m => m.s), o = { kind: G.kind, n: G.n, day: G.day, k: G.k, code: G.code, spec: G.spec, seed: G.seed, names: G.names };
      setUp(o, null);
      F.snack('Fresh block', 'Undo', () => { setUp(o, past); });
    }
    function save() {
      if (!G) return;
      P.set('game', { kind: G.kind, n: G.n, day: G.day, k: G.k, code: G.code, past: G.st.past.map(m => { const s = m.s; return s.j == null ? { k: s.k, i: s.i, f: s.f } : { k: s.k, i: s.i, f: s.f, j: s.j }; }) });
    }

    // ---- what the player does
    function tool(k) {
      if (!G || G.L.tools.indexOf(k) < 0) return;
      P.set('tool', k); F.play('tap'); choose(null); tools();
    }
    function tools() {
      F.qa('.sc-t').forEach(b => { const k = b.dataset.tool; b.hidden = !G || G.L.tools.indexOf(k) < 0; b.setAttribute('aria-pressed', P.tool === k ? 'true' : 'false'); });
      F.root.classList.toggle('sc-left', !!P.left);
    }
    // the stroke the finger or mouse means, from a hit (and the start of a row)
    function strokeAt(hit, from) {
      if (!hit) return null;
      const k = P.tool;
      if (k === 'c' && from && from.i !== hit.i) {
        const n = G.L.n, a = xyz(n, from.i), b = xyz(n, hit.i), ax = from.f >> 1, diff = [0, 1, 2].filter(x => x !== ax).map(x => [x, Math.abs(b[x] - a[x])]).sort((p, q) => q[1] - p[1])[0];
        if (diff[1] === 0) return { k, i: from.i, f: from.f };
        const end = a.slice(); end[diff[0]] = b[diff[0]];
        return { k, i: from.i, f: from.f, j: idx(n, end[0], end[1], end[2]) };
      }
      return { k, i: hit.i, f: hit.f };
    }
    function choose(s) { if (G) { G.sel = s; meshUp(); shadowsUp(); hud(); drawSoon(); } }
    function doStrike(s) {
      if (!G || !s || G.signed) return;
      const lim = G.L.limited && G.info ? limitOf(G.info.par, P.diff) : 0;
      if (lim && G.st.strokes >= lim) { F.flash('No strokes left — undo one', 1600, 0.2); F.play('bad'); return; }
      const mat0 = G.st.t[s.i], r = strike(G.st, s);
      if (r.why) {
        if (r.why === 'gold') { F.flash(r.plane ? 'The saw would hit gold' : 'Gold stays', 1300, 0.2); if (F.soundOn) sfx('gold'); shake = 0.25; L.start(); }
        else if (r.why === 'eye') { F.flash('The eye holds the piece', 1300, 0.2); F.play('bad'); }
        else F.play('bad');
        return;
      }
      F.coach.done();
      G.sel = null; hover = null;
      if (F.soundOn) sfx(s.k === 'c' ? 'chisel' : s.k === 'd' ? 'drill' : 'saw', mat0, r.take.length);
      burst(r.take, G.st.past[G.st.past.length - 1].gone, s);
      if (r.fell.length) fall(r.fell, G.st.past[G.st.past.length - 1].gone);
      F.buzz(8);
      meshUp(); shadowsUp(); hud(); save();
      const j = judge(G.st);
      if (G.st.lostGold) F.flash('The gold fell — undo', 1800, 0.2);
      else if (j.ok && !wasOk) { F.flash('The shadows are true', 1500, 0.55); F.play('star'); F.coach('All three match. Sign it, or keep carving for a lighter piece', 'sign'); }
      else if (j.match && !j.balanced) F.flash('It hangs crooked', 1400, 0.55);
      wasOk = j.ok;
      F.say(r.take.length + r.fell.length + ' cubes off');
    }
    const acts = {
      undo() {
        if (!G || !G.st.past.length || G.signed) return;
        const m = undo(G.st); G.sel = null; drop = null; V.debrisModel = null;
        F.play('slide'); meshUp(); shadowsUp(); hud(); save(); wasOk = judge(G.st).ok; drawSoon();
        if (m) { const v = xyz(G.L.n, m.s.i); F.say('Undone'); void v; }
      },
      act() {
        if (!G) return;
        if (G.sel) { doStrike(G.sel); return; }
        const j = judge(G.st);
        if (j.ok) sign();
        else if (j.match && !j.balanced) F.flash('It must hang straight', 1400, 0.18);
        else F.flash(j.missing && !j.extra ? 'Cut too far — undo' : 'Not yet: ' + K.plural(j.extra, 'cell') + ' too dark', 1400, 0.18);
      }
    };
    F.acts(acts);
    F.on(F.q('.sc-bar'), 'click', e => { const b = e.target.closest('[data-tool]'); if (b && !b.disabled) tool(b.dataset.tool); });
    minis.forEach((m, p) => F.on(m.b, 'click', () => look(G && G.cam.look && G.cam.lamp === p ? -1 : p)));
    F.on(F.q('.sc-note'), 'click', () => { if (G && G.kind === 'story') letter(LEVELS[G.n - 1]); });

    // ---- the finger on the block: a tap strikes or chooses; a drag on a face is a row (chisel); beside the block it turns
    let touchMode = null, from = null, pinch = null;
    const pts = new Map();
    F.off(K.drag(glc, {
      many: true,
      down(p) {
        if (!G || G.signed) return false;
        pts.set(p.id, p);
        if (pts.size === 2) { const a = [...pts.values()]; pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), z: G.cam.zoom, mx: (a[0].x + a[1].x) / 2, my: (a[0].y + a[1].y) / 2 }; touchMode = 'pinch'; preview(null); return true; }
        if (pts.size > 2) return true;
        const hit = V.pick(p.x, p.y, G.st.t);
        p.yaw = G.cam.yaw; p.pitch = G.cam.pitch;
        if (hit) { touchMode = 'cube'; from = hit; preview(strokeAt(hit)); }
        else { touchMode = 'turn'; from = null; }
        return true;
      },
      move(p) {
        if (!G) return;
        if (touchMode === 'pinch' && pts.size >= 2) {
          const a = [...pts.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
          G.cam.zoom = K.clamp(pinch.z * d / Math.max(20, pinch.d), 0.6, 4);
          G.cam.yaw -= (mx - pinch.mx) * 0.008; G.cam.pitch = K.clamp(G.cam.pitch + (my - pinch.my) * 0.006, 0.05, 1.5); pinch.mx = mx; pinch.my = my;
          if (G.cam.look) look(-1, true);
          drawSoon(); return;
        }
        if (touchMode === 'cube' && p.moved) {
          if (P.tool !== 'c') { touchMode = 'turn'; preview(null); }
          else { const hit = V.pick(p.x, p.y, G.st.t); const s = strokeAt(hit && hit.f === from.f ? hit : planeHit(p) || null, from) || strokeAt(from); preview(s); return; }
        }
        if (touchMode === 'turn') {
          G.cam.yaw = p.yaw - p.dx * 0.009; G.cam.pitch = K.clamp(p.pitch + p.dy * 0.007, 0.05, 1.5);
          if (G.cam.look && (Math.abs(p.dx) > 8 || Math.abs(p.dy) > 8)) look(-1, true);
          drawSoon();
        }
      },
      up(p) {
        pts.delete(p.id);
        if (!G) return;
        if (touchMode === 'pinch') { if (!pts.size) touchMode = null; return; }
        const mode = touchMode; touchMode = null;
        if (mode === 'cube') {
          const s = hover; preview(null);
          if (!s) return;
          if (P.mode === 'aim') { if (G.sel && same(G.sel, s)) doStrike(s); else { choose(s); F.play('pick'); if (!F.touch) {} F.coach(F.touch ? 'Tap Strike, or the same cube again' : 'Click Strike, or the same cube again', 'aim'); } }
          else doStrike(s);
        } else if (mode === 'turn' && !p.moved && G.sel) choose(null);
      },
      cancel(p) { pts.delete(p.id); touchMode = null; preview(null); }
    }));
    // a drag that left the block: the point on the plane of the face where the row began
    function planeHit(p) {
      if (!from) return null;
      const n = G.L.n, v = xyz(n, from.i), ax = from.f >> 1, s = from.f & 1 ? 0 : 1, level = v[ax] + s;
      const nx = p.x / V.w * 2 - 1, ny = 1 - p.y / V.h * 2, a = M4.apply(V.ivp, [nx, ny, -1]), b = M4.apply(V.ivp, [nx, ny, 1]);
      let o = M4.apply(V.imodel, [a[0] / a[3], a[1] / a[3], a[2] / a[3]]), e = M4.apply(V.imodel, [b[0] / b[3], b[1] / b[3], b[2] / b[3]]);
      o = [o[0] + n / 2, o[1] - V.H, o[2] + n / 2]; e = [e[0] + n / 2, e[1] - V.H, e[2] + n / 2];
      const d = e[ax] - o[ax]; if (Math.abs(d) < 1e-9) return null;
      const t = (level - o[ax]) / d, q = [0, 1, 2].map(k => K.clamp(Math.floor(o[k] + (e[k] - o[k]) * t), 0, n - 1)); q[ax] = v[ax];
      return { i: idx(n, q[0], q[1], q[2]), f: from.f };
    }
    const same = (a, b) => a && b && a.k === b.k && a.i === b.i && a.f === b.f && (a.j == null ? b.j == null : a.j === b.j);
    // the mouse over the block: what would go
    F.on(glc, 'pointermove', e => { if (!G || e.pointerType !== 'mouse' || e.buttons || touchMode) return; const r = glc.getBoundingClientRect(), hit = V.pick(e.clientX - r.left, e.clientY - r.top, G.st.t); const s = strokeAt(hit); if (!same(s, hover)) preview(s); });
    F.on(glc, 'pointerleave', e => { if (e.pointerType === 'mouse' && !touchMode) preview(null); });
    F.on(glc, 'wheel', e => { if (!G) return; e.preventDefault(); G.cam.zoom = K.clamp(G.cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.6, 4); drawSoon(); }, { passive: false });
    function preview(s) { if (same(s, hover)) return; hover = s; meshUp(); shadowsUp(); drawSoon(); }

    // ---- looking from a lamp: the dolly to a straight, flat view
    let camTween = null;
    function look(p, quick) {
      if (!G) return;
      const c = G.cam;
      if (camTween) { camTween.end(); camTween = null; }
      if (p < 0) {
        if (!c.look) return;
        if (quick) { c.look = 0; c.lamp = -1; minisUp(); return; }
        const l0 = c.look; camTween = F.tween(260, k => { c.look = l0 * (1 - k); drawNow(); }, () => { c.look = 0; c.lamp = -1; minisUp(); drawNow(); });
        return;
      }
      const goal = [[c.yaw, 1.5], [0, 0], [Math.PI / 2, 0]][p];
      const twoPi = Math.PI * 2;
      // the shortest way round; from behind, the lamp's other side
      let gy = goal[0];
      if (p === 1 && Math.cos(c.yaw) < 0) gy = Math.PI;
      if (p === 2 && Math.sin(c.yaw) < 0) gy = -Math.PI / 2;
      if (p === 0) gy = Math.round(c.yaw / (Math.PI / 2)) * (Math.PI / 2);
      while (gy - c.yaw > Math.PI) gy -= twoPi;
      while (c.yaw - gy > Math.PI) gy += twoPi;
      const y0 = c.yaw, p0 = c.pitch, l0 = c.look || 0;
      c.lamp = p; minisUp(); F.play('tap');
      camTween = F.tween(320, k => { c.yaw = y0 + (gy - y0) * k; c.pitch = p0 + (goal[1] - p0) * k; c.look = l0 + (1 - l0) * k; drawNow(); }, () => { drawNow(); });
    }

    // ---- what is drawn
    function flags() {
      if (!G) return null;
      const n3 = G.L.n3, fl = new Uint8Array(n3);
      if (P.diff === 0) for (let i = 0; i < n3; i++) if (G.st.t[i] && !G.L.M[i] && G.st.t[i] !== GLASS) fl[i] = 2;
      const s = hover || G.sel;
      if (s) { const r = reach(G.st, s); if (!r.why) { const all = r.take.concat(falls(G.st, r.take)); all.forEach(i => { fl[i] = G.sel && !hover ? 3 : 1; }); } }
      return fl;
    }
    function meshUp() { if (G) V.body(G.st.t, flags()); }
    // the cells that would go dark→light with the stroke in hand: a warning on the shadows
    function warned() {
      const s = hover || G.sel;
      if (!s || P.diff === 2) return null;
      const r = reach(G.st, s); if (r.why) return null;
      const gone = r.take.concat(falls(G.st, r.take)), n = G.L.n, cnt = G.st.cnt.map(a => a.slice());
      gone.forEach(i => { const t = G.st.t[i]; for (let p = 0; p < 3; p++) if (STOPS[t] & (1 << p)) cnt[p][cellOf(n, i, p)]--; });
      return cnt.map((a, p) => { const w = new Uint8Array(n * n); let any = 0; for (let c = 0; c < n * n; c++) if (G.L.tgt[p][c] && G.st.cnt[p][c] && !a[c]) { w[c] = 1; any = 1; } return any ? w : null; });
    }
    function shadowsUp() {
      if (!G) return;
      const n = G.L.n, w = warned();
      const has = [0, 1, 2].map(p => Uint8Array.from(G.st.cnt[p], v => (v > 0 ? 1 : 0)));
      wallCanvas.forEach((c, p) => paintShadow(c, n, has[p], G.L.tgt[p], { kind: p, cell: 32, soft: true, warn: w && w[p] }));
      V.shadows(wallCanvas);
      G.has = has; G.warn = w;
      minisUp();
    }
    function minisUp() {
      if (!G) return;
      const n = G.L.n, colored = /[bgy]/.test(G.spec.layers || '');
      minis.forEach((m, p) => {
        const size = m.size || 90, k = Math.min(3, window.devicePixelRatio || 1), cell = Math.max(2, Math.floor(size * k / n));
        paintShadow(m.c, n, G.has ? G.has[p] : new Uint8Array(n * n), G.L.tgt[p], { kind: p, cell, bg: colored ? K.mix('#3a332c', COLORED[p], 0.18) : '#3a332c', shadow: '#0f0b09', grid: P.grid, warn: G.warn && G.warn[p], line: 0.13 });
        m.c.style.width = m.c.style.height = (cell * n / k) + 'px';
        const j = G.st ? judge(G.st).per[p] : { extra: 0, missing: 0 };
        m.b.classList.toggle('ok', !j.extra && !j.missing);
        m.b.querySelector('.sc-state').textContent = !j.extra && !j.missing ? 'Matches' : [j.extra ? K.plural(j.extra, 'cell') + ' too dark' : '', j.missing ? j.missing + ' cut too far' : ''].filter(Boolean).join(' · ');
        m.b.setAttribute('aria-pressed', G.cam.look && G.cam.lamp === p ? 'true' : 'false');
        m.b.setAttribute('aria-label', LAMPS[p] + ' lamp: ' + (!j.extra && !j.missing ? 'matches' : (j.extra ? j.extra + ' too dark' : '') + (j.extra && j.missing ? ', ' : '') + (j.missing ? j.missing + ' cut too far' : '')));
        m.b.querySelector('i').style.background = colored ? COLORED[p] : '';
      });
    }
    function hud() {
      if (!G) return;
      const what = F.q('[data-v="what"]'), k = F.q('[data-k="what"]');
      if (G.kind === 'story') { const lv = LEVELS[G.n - 1], done = D.state.st[G.n]; k.textContent = 'No. ' + G.n + ' · ' + DATA.chapters[lv.ch].title; what.textContent = done ? lv.name : whoShort(lv.who); }
      else if (G.kind === 'daily') { k.textContent = 'Daily block'; what.textContent = new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
      else if (G.kind === 'quarry') { k.textContent = 'Quarry'; what.textContent = 'Block ' + G.k; }
      else { k.textContent = 'Workshop'; what.textContent = 'Your design'; }
      const lim = G.L.limited && G.info ? limitOf(G.info.par, P.diff) : 0;
      F.q('[data-k="strokes"]').textContent = lim ? 'Strokes left' : 'Strokes';
      F.q('[data-v="strokes"]').textContent = lim ? Math.max(0, lim - G.st.strokes) : G.st.strokes + (G.info ? ' / ' + parOf(G.info.par, P.diff) : '');
      F.q('[data-act="undo"]').disabled = !G.st.past.length || G.signed;
      const j = judge(G.st), act = F.q('.sc-act');
      act.innerHTML = G.sel ? toolIcon(G.sel.k) + '<span>Strike</span>' : K.icon('check') + '<span>Sign</span>';
      act.classList.toggle('ready', !G.sel && j.ok);
      act.classList.toggle('go', !!G.sel || j.ok);
      act.disabled = !G.sel && !j.ok && P.mode !== 'aim' && !G.st.past.length;
      glc.setAttribute('aria-label', 'Block of ' + j.cubes + ' cubes. ' + LAMPS.map((x, p) => x + ': ' + (j.per[p].extra || j.per[p].missing ? j.per[p].extra + ' too dark, ' + j.per[p].missing + ' cut too far' : 'matches')).join('. '));
      drawSoon();
    }
    const whoShort = key => { const w = (DATA.people[key] || key || '').split(',')[0]; return w.charAt(0).toUpperCase() + w.slice(1); };

    // ---- moving things: chips, dust, a piece that falls
    function burst(take, gone, s) {
      if (K.still() || !P.chips) return;
      const n = G.L.n, d = DIRS[s.f], mat = {};
      gone.forEach(g => { mat[g[0]] = g[1]; });
      take.slice(0, 60).forEach((i, k) => {
        const v = xyz(n, i), c = MAT[mat[i]] || MAT[1], base = [v[0] + 0.5 - n / 2, v[1] + 0.5 + V.H, v[2] + 0.5 - n / 2];
        const m = k < 14 ? 5 : 2;
        for (let q = 0; q < m; q++) chips.push({ p: base.slice(), v: [d[0] * 3 + (Math.random() - 0.5) * 5, d[1] * 3 + Math.random() * 4 + 1, d[2] * 3 + (Math.random() - 0.5) * 5], r: 0.08 + Math.random() * 0.14, a: Math.random() * 6, w: (Math.random() - 0.5) * 16, t: 0.9 + Math.random() * 0.6, c, glass: mat[i] === GLASS });
        if (k < 24) for (let q = 0; q < 3; q++) dust.push({ p: [base[0] + (Math.random() - 0.5), base[1] + (Math.random() - 0.5), base[2] + (Math.random() - 0.5)], v: [(Math.random() - 0.5) * 0.6 + d[0], Math.random() * 0.3, (Math.random() - 0.5) * 0.6 + d[2]], s: 0.3 + Math.random() * 0.5, t: 1.6 + Math.random() * 1.2, T: 2.8 });
      });
      L.start();
    }
    function fall(fell, gone) {
      const n = G.L.n, types = new Uint8Array(G.L.n3), only = new Uint8Array(G.L.n3);
      gone.forEach(g => { types[g[0]] = g[1]; }); fell.forEach(i => { only[i] = 1; });
      if (F.soundOn) F.later(() => sfx('fall'), 260);
      if (K.still()) return;
      let low = n; fell.forEach(i => { low = Math.min(low, xyz(n, i)[1]); });
      V.debris(types, only);
      drop = { t: 0, y: 0, vy: 0, spin: (Math.random() - 0.5) * 1.4, low: low + V.H, fell, types, broke: false };
      L.start();
    }
    function step(dt, t) {
      let busy = false;
      if (drop) {
        drop.t += dt; drop.vy -= 24 * dt; drop.y += drop.vy * dt;
        if (!drop.broke && drop.low + drop.y <= 0.15) {
          drop.broke = true;
          const n = G.L.n;
          drop.fell.slice(0, 80).forEach(i => { const v = xyz(n, i), c = MAT[drop.types[i]] || MAT[1]; for (let q = 0; q < 3; q++) chips.push({ p: [v[0] + 0.5 - n / 2 + (Math.random() - 0.5), 0.3, v[2] + 0.5 - n / 2 + (Math.random() - 0.5)], v: [(Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7], r: 0.1 + Math.random() * 0.18, a: Math.random() * 6, w: (Math.random() - 0.5) * 14, t: 1 + Math.random() * 0.8, c }); dust.push({ p: [v[0] - n / 2, 0.4, v[2] - n / 2], v: [(Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2], s: 0.6, t: 2, T: 2 }); });
          V.debrisModel = null; drop = null;
        } else {
          const c = [0, drop.low, 0];
          V.debrisModel = M4.mul(M4.trans(0, drop.y, 0), M4.mul(M4.trans(c[0], c[1], c[2]), M4.mul(M4.rotZ(drop.spin * drop.t * 0.3), M4.trans(-c[0], -c[1], -c[2]))));
          busy = true;
        }
      }
      chips = chips.filter(c => { c.t -= dt; c.v[1] -= 18 * dt; c.p[0] += c.v[0] * dt; c.p[1] += c.v[1] * dt; c.p[2] += c.v[2] * dt; c.a += c.w * dt; if (c.p[1] < 0.05) { c.p[1] = 0.05; c.v[1] *= -0.3; c.v[0] *= 0.6; c.v[2] *= 0.6; c.w *= 0.5; } return c.t > 0; });
      dust = dust.filter(d => { d.t -= dt; d.p[0] += d.v[0] * dt; d.p[1] += (d.v[1] - 0.25) * dt; d.p[2] += d.v[2] * dt; d.v[0] *= 0.97; d.v[2] *= 0.97; return d.t > 0; });
      if (shake > 0) { shake -= dt; busy = true; }
      if (chips.length || dust.length) busy = true;
      if (hover || G && G.sel) busy = busy || !K.still();
      drawNow(t);
      if (!busy) L.stop();
    }
    let soon = 0;
    function drawSoon() { if (!soon) soon = requestAnimationFrame(() => { soon = 0; if (F.open) drawNow(); }); }
    function drawNow(t) {
      if (!G || !V.w) return;
      const L0 = G.L;
      // a hanging piece leans when its weight is not under the eye
      let model = M4.id();
      if (L0.balance) {
        const tl = tilt(G.st), a = xyz(L0.n, L0.anchor), piv = [a[0] + 0.5 - L0.n / 2, a[1] + 1 + V.H, a[2] + 0.5 - L0.n / 2];
        const ax = K.clamp(Math.atan2(tl[0], L0.n * 0.5) * 0.6, -0.3, 0.3), az = K.clamp(Math.atan2(tl[1], L0.n * 0.5) * 0.6, -0.3, 0.3);
        model = M4.mul(M4.trans(piv[0], piv[1], piv[2]), M4.mul(M4.rotZ(ax), M4.mul(M4.rotX(-az), M4.trans(-piv[0], -piv[1], -piv[2]))));
      }
      if (shake > 0) model = M4.mul(M4.trans(Math.sin(shake * 80) * 0.05, 0, 0), model);
      V.setModel(model);
      V.camera(G.cam);
      const colored = /[bgy]/.test(G.spec.layers || '');
      V.draw({ grid: !!P.grid, vein: L0.vein, time: (t || performance.now()) / 1000, lampColors: colored ? COLORED.map(hex2v) : null });
      // what floats over it: chips, dust, the chalk of a lamp's view
      const k = Math.min(3, window.devicePixelRatio || 1);
      if (fxc.width !== Math.round(V.w * k)) { fxc.width = Math.round(V.w * k); fxc.height = Math.round(V.h * k); fxc.style.width = V.w + 'px'; fxc.style.height = V.h + 'px'; }
      fx.setTransform(k, 0, 0, k, 0, 0); fx.clearRect(0, 0, V.w, V.h);
      if (G.cam.look > 0.6 && G.cam.lamp >= 0) chalkOver(G.cam.lamp, (G.cam.look - 0.6) / 0.4);
      dust.forEach(d => { const q = V.project(d.p); if (!q) return; const px = d.s * 40 / Math.max(4, V.dist) * Math.min(V.w, V.h) / 30; fx.globalAlpha = Math.min(1, d.t / d.T * 1.4) * 0.22; fx.fillStyle = '#e8dcc8'; fx.beginPath(); fx.arc(q[0], q[1], Math.max(1.5, px), 0, 7); fx.fill(); });
      fx.globalAlpha = 1;
      chips.forEach(c => { const q = V.project(c.p); if (!q) return; const s = Math.max(1.6, c.r * 520 / Math.max(4, V.dist) * Math.min(V.w, V.h) / 400); fx.save(); fx.translate(q[0], q[1]); fx.rotate(c.a); fx.globalAlpha = Math.min(1, c.t * 2); fx.fillStyle = c.glass ? 'rgba(210,240,250,0.8)' : 'rgb(' + c.c.map((v, i) => Math.round(v * (0.7 + 0.1 * i))).join(',') + ')'; fx.beginPath(); fx.moveTo(-s, -s * 0.4); fx.lineTo(s * 0.8, -s * 0.7); fx.lineTo(s * 0.3, s * 0.9); fx.closePath(); fx.fill(); fx.restore(); });
      fx.globalAlpha = 1;
    }
    function hex2v(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
    // the wanted picture, in chalk, on the face of the block that looks at the lamp
    function chalkOver(p, a) {
      const n = G.L.n, tg = G.L.tgt[p], c = G.cam, front = Math.cos(c.yaw) >= 0, right = Math.sin(c.yaw) >= 0;
      const pt = (u, v) => { // u, v in cells of the picture → a point on the near face
        if (p === 0) return V.projectLocal([u, n, v]);
        if (p === 1) return V.projectLocal([u, n - v, front ? n : 0]);
        return V.projectLocal([right ? n : 0, n - v, n - u]);
      };
      const at = (cc, r) => tg[p === 0 ? cc + n * r : p === 1 ? cc + n * (n - 1 - r) : (n - 1 - cc) + n * (n - 1 - r)];
      fx.save(); fx.globalAlpha = a; fx.strokeStyle = INK.chalk; fx.lineWidth = 2.5; fx.lineCap = 'round'; fx.setLineDash([6, 5]);
      fx.beginPath();
      const seg = (u0, v0, u1, v1) => { const A = pt(u0, v0), B = pt(u1, v1); if (A && B) { fx.moveTo(A[0], A[1]); fx.lineTo(B[0], B[1]); } };
      for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) {
        if (!at(cc, r)) continue;
        const w = (x, y) => x >= 0 && y >= 0 && x < n && y < n && at(x, y);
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
      const row = F.q('.sc-minis'), wide = F.root.classList.contains('ck-wide'), stack = wide && F.h > 560;
      F.root.classList.toggle('sc-stack', stack);
      const each = stack ? Math.floor(Math.min(row.clientWidth * 0.5, (F.h - 300) / 3 - 16, 150)) : Math.floor(Math.min((row.clientWidth - 20) / 3, F.h < 460 ? 64 : 104) - 22);
      minis.forEach(m => { m.size = Math.max(40, each); });
      minisUp(); drawSoon();
    }
    F.onTheme(() => { minisUp(); drawSoon(); });

    // ---- the end of a block
    function sign() {
      const j = judge(G.st);
      if (!j.ok || G.signed) return;
      if (!G.info) { F.flash('One moment…', 800, 0.2); F.later(() => { if (G.info) sign(); }, 300); return; }
      G.signed = true;
      const s = starsOf(G.st, G.info, P.diff), n = starCount(s), info = G.info;
      const rows = [['Strokes', G.st.strokes + ' / ' + parOf(info.par, P.diff)], ['Cubes', K.num(count(G.st)) + (info.two === 'light' ? ' / ' + info.light : '')]];
      const starRows = `<ul class="sc-starlist">
        <li class="on">${K.icon('starred')}The shadows are true</li>
        <li class="${s & 2 ? 'on' : ''}">${K.icon(s & 2 ? 'starred' : 'star')}${info.two === 'piece' ? 'In one piece' : 'Light: ' + info.light + ' cubes or fewer'}</li>
        <li class="${s & 4 ? 'on' : ''}">${K.icon(s & 4 ? 'starred' : 'star')}Within ${parOf(info.par, P.diff)} strokes</li></ul>`;
      F.play('win'); if (F.soundOn) sfx('chisel', GOLD, 1);
      if (G.kind === 'story') {
        const no = G.n, lv = LEVELS[no - 1], best = D.state.sk[no];
        D.state.st[no] = (D.state.st[no] || 0) | s;
        if (!best || G.st.strokes < best) D.state.sk[no] = G.st.strokes;
        D.state.w[no] = bodyOut(G.st.t);
        if (no + 1 > D.state.at) D.state.at = Math.min(LEVELS.length + 1, no + 1);
        D.save(); P.set('game', null);
        const last = no === LEVELS.length, chEnd = last || LEVELS[no].ch !== lv.ch;
        const after = lv.after ? `<div class="sc-paper sm"><p>${K.esc(lv.after)}</p><div class="sc-sign">— ${K.esc(whoShort(lv.who))}</div></div>` : '';
        F.result({ title: lv.name, stars: n, html: starRows + after, rows, party: n === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => { startStory(no, null, true); return false; } }, { label: last ? 'The end' : 'Next', go: true, icon: 'next', run: () => { next(no, chEnd); return false; } }] });
      } else if (G.kind === 'daily') {
        D.state.d[today] = (D.state.d[today] || 0) | s; D.save(); P.set('game', null);
        K.daily(ID, '★'.repeat(n) + '☆'.repeat(3 - n) + ' ' + G.st.strokes + ' strokes');
        F.result({ title: 'Daily block', stars: n, html: '<p class="ck-p sc-names">' + K.esc(G.names.join(' · ')) + '</p>' + starRows, rows: rows.concat([['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]]), party: n === 3,
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Shadow Carver ' + today + ': ' + '★'.repeat(n) + '☆'.repeat(3 - n) + ' in ' + G.st.strokes + ' strokes' }); return false; } }, { label: 'Commissions', go: true, run: () => startStory(D.state.at) }] });
      } else if (G.kind === 'quarry') {
        D.state.q = G.k + 1; D.save(); P.set('game', null);
        F.result({ title: 'Block ' + G.k, stars: n, html: '<p class="ck-p sc-names">' + K.esc(G.names.join(' · ')) + '</p>' + starRows, rows, party: n === 3, buttons: [{ label: 'Commissions', run: () => startStory(D.state.at) }, { label: 'Next block', go: true, icon: 'next', run: () => { startQuarry(); return false; } }] });
      } else {
        P.set('game', null);
        F.result({ title: 'Carved', stars: n, html: starRows, rows, party: n === 3, buttons: [{ label: 'Workshop', run: () => workshop() }, { label: 'Share', icon: 'share', go: true, run: () => { shareDesign(G.code); return false; } }] });
      }
    }
    function next(no, chEnd) {
      F.unsheet();
      const lv = LEVELS[no - 1];
      if (no === LEVELS.length) { chapterPages(lv.ch, 'outro', () => ending()); return; }
      if (chEnd) chapterPages(lv.ch, 'outro', () => startStory(no + 1));
      else startStory(no + 1);
    }

    // ---- words: letters (one page, under 60 words), chapter pages, the journal
    function note(lv) {
      const b = F.q('.sc-note');
      if (!lv || !lv.letter) { b.hidden = true; return; }
      b.hidden = false; b.innerHTML = K.icon('file') + '<span>' + K.esc(lv.patron ? 'A letter, sealed with a lamp' : 'From ' + whoShort(lv.who)) + '</span>';
    }
    function letter(lv, done) {
      if (!lv || !lv.letter) { if (done) done(); return; }
      D.state.seen['l' + lv.no] = 1; D.save();
      F.sheet({ title: lv.patron ? 'Sealed with a lamp' : 'From ' + whoShort(lv.who), cls: 'sc-lettersheet', html: paper(lv.letter, lv.patron ? 'the Lamp' : DATA.people[lv.who] || lv.who, lv.n), buttons: [{ label: 'Carve', go: true, icon: 'next' }], closed: done });
    }
    function paper(text, who, n) {
      return `<div class="sc-paper">${String(text).split('\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}${who ? '<div class="sc-sign">— ' + K.esc(who) + '</div>' : ''}${n ? '<div class="sc-size">' + n + ' × ' + n + ' × ' + n + '</div>' : ''}</div>`;
    }
    function chapterPages(c, part, done) {
      const ch = DATA.chapters[c], pages = (ch && ch[part]) || [];
      D.state.seen['c' + c + (part === 'outro' ? 'o' : '')] = 1; D.save();
      if (!pages.length) { if (done) done(); return; }
      let k = 0, s = null, finished = false;
      const show = () => {
        const pg = pages[k];
        s.body.innerHTML = (k === 0 && part === 'intro' ? `<div class="sc-chapter"><span>Series ${c + 1}</span><b>${K.esc(ch.title)}</b></div>` : '') + scene(pg) + `<div class="sc-dots">${pages.map((x, i) => '<i' + (i === k ? ' class="on"' : '') + '></i>').join('')}</div>`;
        s.q('.ck-sheet-foot .go span').textContent = k < pages.length - 1 ? 'Next' : part === 'intro' ? 'To the yard' : 'Go on';
      };
      s = F.sheet({ title: part === 'intro' ? 'Series ' + (c + 1) : ch.title, cls: 'sc-lettersheet', html: '', buttons: [{ label: 'Skip', run: () => { finished = true; } }, { label: 'Next', go: true, run: () => { if (k < pages.length - 1) { k++; show(); return false; } finished = true; } }], closed: () => { if (done) done(); } });
      show(); void finished;
    }
    function scene(pg) {
      if (pg.who === 'letter' || pg.letter) return paper(pg.text, pg.sign || '', 0);
      if (pg.wall) { F.later(walls, 30); return `<div class="sc-scene"><canvas class="sc-wall" width="10" height="10" role="img" aria-label="${K.esc(LEVELS.filter(l => l.patron).map(l => l.name.replace(/, for the Lamp$/, '')).join(', '))}"></canvas>${String(pg.text).split('\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}</div>`; }
      const who = pg.who && DATA.people[pg.who] ? whoShort(pg.who) : '';
      return `<div class="sc-scene">${who ? '<b class="sc-who">' + K.esc(who) + '</b>' : ''}${String(pg.text).split('\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}</div>`;
    }
    // the end: the patron's stones in a row on the plinth, their back-wall shadows side by side
    const r0w = rows => rows[0].length;
    function walls() {
      F.qa('.sc-wall').forEach(cv => {
        if (cv.dataset.done) return;
        const w = cv.clientWidth || 300; if (w < 20) return;
        // each stone's shadow cropped to its drawing (a plinth's full rows left out) and set to one height
        const pieces = LEVELS.filter(l => l.patron).map(l => {
          let rows = pic(l.front, l.n);
          while (rows.length > 1 && rows[rows.length - 1].every(v => v)) rows = rows.slice(0, -1);
          while (rows.length > 1 && !rows[rows.length - 1].some(v => v)) rows = rows.slice(0, -1);
          while (rows.length > 1 && !rows[0].some(v => v)) rows = rows.slice(1);
          let c0 = 0, c1 = l.n - 1;
          while (c0 < c1 && rows.every(r => !r[c0])) c0++;
          while (c1 > c0 && rows.every(r => !r[c1])) c1--;
          return rows.map(r => r.slice(c0, c1 + 1));
        });
        const dpr = Math.min(2, window.devicePixelRatio || 1), units = pieces.reduce((a, r) => a + r[0].length / r.length, 0);
        const gapU = 0.22, H = Math.min(64, w * 0.94 / (units + gapU * (pieces.length + 1))), h = Math.round(H * 1.7), gap = H * gapU;
        cv.dataset.done = 1; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
        const c = cv.getContext('2d'); c.scale(dpr, dpr);
        const g = c.createRadialGradient(w / 2, h * 0.2, 10, w / 2, h * 0.4, w * 0.7);
        g.addColorStop(0, '#efe4cc'); g.addColorStop(1, '#a99a7e');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        let x = (w - (units * H + gap * (pieces.length - 1))) / 2;
        const y0 = h * 0.82 - H - H * 0.12;
        pieces.forEach((rows, k) => {
          const cell = H / rows.length;
          if (k === pieces.length - 1) x += gap * 0.8;
          c.fillStyle = 'rgba(28,22,16,.86)';
          rows.forEach((r, i) => r.forEach((v, j) => { if (v) c.fillRect(x + j * cell, y0 + i * cell, cell + 0.4, cell + 0.4); }));
          x += r0w(rows) * cell + gap;
        });
        c.fillStyle = 'rgba(60,48,34,.45)'; c.fillRect(0, h * 0.82, w, h * 0.18);
      });
    }
    function journal() {
      const parts = [];
      DATA.chapters.forEach((ch, c) => {
        if (!D.state.seen['c' + c] && !LEVELS.some(l => l.ch === c && D.state.seen['l' + l.no])) return;
        const items = [];
        (ch.intro || []).forEach(pg => items.push(scene(pg)));
        LEVELS.filter(l => l.ch === c && (D.state.seen['l' + l.no] || D.state.st[l.no])).forEach(l => {
          items.push(`<div class="sc-jl"><div class="sc-jh"><b>${K.esc(D.state.st[l.no] ? l.name : 'No. ' + l.no)}</b><span>${K.esc(l.patron ? 'the Lamp' : whoShort(l.who))}</span></div>${paper(l.letter, '', 0)}${D.state.st[l.no] && l.after ? '<p class="sc-after">' + K.esc(l.after) + '</p>' : ''}</div>`);
        });
        if (D.state.seen['c' + c + 'o']) (ch.outro || []).forEach(pg => items.push(scene(pg)));
        parts.push(`<details class="sc-jc"${c === (G && G.kind === 'story' ? LEVELS[G.n - 1].ch : 0) ? ' open' : ''}><summary>Series ${c + 1} · ${K.esc(ch.title)}</summary>${items.join('')}</details>`);
      });
      if (D.state.end) parts.push(`<details class="sc-jc"><summary>Afterward</summary>${(DATA.ending[D.state.end] || []).map(scene).join('')}</details>`);
      F.sheet({ title: 'Journal', full: true, html: parts.join('') || '<p class="ck-empty">Letters you read are kept here.</p>' });
    }
    function ending() {
      const e = DATA.ending;
      F.sheet({ title: 'The square, midnight', cls: 'sc-lettersheet', stay: true, html: (e.ask || []).map(scene).join(''), buttons: [{ label: e.plainLabel || 'Leave it bare', run: () => end('plain') }, { label: e.signLabel || 'Cut the name', go: true, run: () => end('signed') }] });
      function end(how) {
        D.state.end = D.state.end || how; D.save();
        let k = 0; const pages = e[how] || [];
        F.later(() => {
          const s = F.sheet({ title: 'Afterward', cls: 'sc-lettersheet', html: '', buttons: [{ label: 'Next', go: true, run: () => { if (k < pages.length - 1) { k++; s.body.innerHTML = scene(pages[k]); if (k === pages.length - 1) s.q('.ck-sheet-foot .go span').textContent = 'To the gallery'; return false; } } }], closed: () => { F.confetti(); gallery(true); } });
          s.body.innerHTML = scene(pages[0]);
        }, 50);
      }
    }

    // ---- the commissions
    function levels() {
      const at = D.state.at, html = DATA.chapters.map((ch, c) => {
        const ls = LEVELS.filter(l => l.ch === c), open2 = ls[0].no <= at, stars = ls.reduce((s, l) => s + starCount(D.state.st[l.no] || 0), 0);
        return `<section class="sc-ch${open2 ? '' : ' locked'}"><h3><span>${c + 1}</span>${K.esc(ch.title)}<em>${stars} / ${ls.length * 3}</em></h3><div class="ck-cells">${ls.map(l => {
          const st = D.state.st[l.no], locked = l.no > at;
          return `<button class="ck-cell${st ? ' done' : ''}${l.patron ? ' sc-patron' : ''}" data-n="${l.no}"${G && G.kind === 'story' && l.no === G.n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="No. ${l.no}${st ? ', ' + K.esc(l.name) : ''}">${l.no}${st ? K.stars(starCount(st)) : locked ? K.icon('lock') : ''}</button>`;
        }).join('')}</div></section>`;
      }).join('');
      const s = F.sheet({ title: 'Commissions', full: true, html });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) startStory(+b.dataset.n); });
      const here = s.q('[aria-current]') || s.q('[data-n="' + Math.min(at, LEVELS.length) + '"]');
      if (here) here.scrollIntoView({ block: 'center' });
    }

    // ---- settings
    function settings() {
      const box = K.el('div', { class: 'sc-set' });
      const row = (label, node) => { const r = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(r); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); ambUpdate(); } }));
      box.append(K.toggle({ label: 'Night ambience', value: !!P.amb, onChange: on => { P.set('amb', on ? 1 : 0); if (on && !F.soundOn) F.setSound(true); ambUpdate(); } }));
      row('Difficulty', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); meshUp(); shadowsUp(); hud(); } }));
      box.append(K.el('p', { class: 'ck-p sc-small' }, 'Relaxed marks the cubes no shadow needs. Hard gives no warnings and fewer strokes.'));
      row('A tap', K.seg({ options: [['tap', 'Strikes'], ['aim', 'Aims, then Strike']], value: P.mode, onChange: v => { P.set('mode', v); choose(null); } }));
      box.append(K.toggle({ label: 'Tools for the left hand', value: !!P.left, onChange: on => { P.set('left', on ? 1 : 0); tools(); } }));
      box.append(K.toggle({ label: 'Grid lines', value: !!P.grid, onChange: on => { P.set('grid', on ? 1 : 0); minisUp(); drawSoon(); } }));
      box.append(K.toggle({ label: 'Chips and dust', value: !!P.chips, onChange: on => { P.set('chips', on ? 1 : 0); } }));
      const reset = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>' });
      reset.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'Every commission, star and letter goes back to the beginning.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = clean({}); D.save(); P.set('game', null); F.unsheet(); startStory(1, null, true); }); });
      box.append(reset);
      F.sheet({ title: 'Settings', node: box });
    }
    function ambUpdate() { if (P.amb && F.soundOn && F.open && !F.min) amb.start(); else amb.stop(); }

    // ---- the gallery: finished works on plinths, walked along and turned
    function gallery(finale) {
      const works = LEVELS.filter(l => D.state.st[l.no]).map(l => ({ l, body: D.state.w[l.no] }));
      if (!works.length) { F.sheet({ title: 'Gallery', html: '<p class="ck-empty">Signed work stands here.</p>' }); return; }
      const box = K.el('div', { class: 'sc-gal' });
      box.innerHTML = `<div class="sc-galstage ck-hold"><canvas></canvas><button type="button" class="ck-b sq bare sc-prev" aria-label="Previous">${K.icon('left')}</button><button type="button" class="ck-b sq bare sc-next" aria-label="Next">${K.icon('right')}</button></div><div class="sc-galcap"><b></b><span></span></div><div class="ck-chips line sc-galrow"></div>`;
      const s = F.sheet({ title: 'Gallery', full: true, node: box });
      const cv = box.querySelector('canvas'), GV = View(cv), cam = { yaw: 0.7, pitch: 0.32, zoom: 1, look: 0 };
      let at = finale ? works.length - 1 : works.length - 1, slide = 0;
      if (G && G.kind === 'story') { const k = works.findIndex(w => w.l.no === G.n); if (k >= 0) at = k; }
      const row = box.querySelector('.sc-galrow');
      row.innerHTML = works.map((w, k) => `<button type="button" class="ck-chip" data-k="${k}">${K.esc(w.l.name)}</button>`).join('');
      function put() {
        const w = works[at], L1 = make(w.l, 'L' + w.l.no), types = L1.types.slice();
        const body = w.body ? bodyIn(w.body, L1.n3) : null;
        for (let i = 0; i < L1.n3; i++) if (!(body ? body[i] : L1.F[i])) types[i] = 0;
        GV.scene(L1.n, L1.hang); GV.rod(L1.hang && L1.anchor >= 0 ? (() => { const v = xyz(L1.n, L1.anchor); return [v[0] + 0.5 - L1.n / 2, v[1] + 1 + GV.H, v[2] + 0.5 - L1.n / 2]; })() : null);
        GV.body(types, null);
        const cs = [0, 1, 2].map(p => { const c = document.createElement('canvas'), sh = shadow(L1.n, types, null, p); paintShadow(c, L1.n, sh, sh, { kind: p, cell: 24, soft: true, chalk: 'rgba(0,0,0,0)' }); return c; });
        GV.shadows(cs);
        box.querySelector('.sc-galcap b').textContent = w.l.name;
        box.querySelector('.sc-galcap span').textContent = 'No. ' + w.l.no + ' · ' + (w.l.patron ? 'for the Lamp' : 'for ' + whoShort(w.l.who)) + ' · ' + '★'.repeat(starCount(D.state.st[w.l.no]));
        row.querySelectorAll('.ck-chip').forEach((b, k) => b.setAttribute('aria-pressed', k === at ? 'true' : 'false'));
        const cur = row.querySelector('[aria-pressed="true"]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
        gdraw();
      }
      function gsize() { const st = box.querySelector('.sc-galstage'); GV.size(st.clientWidth, st.clientHeight); }
      function gdraw() { if (!GV.w) gsize(); const c2 = Object.assign({}, cam, { yaw: cam.yaw + slide * 0.9 }); GV.camera(c2); GV.draw({ bg: [0.09, 0.075, 0.065] }); }
      const go = d => { at = (at + d + works.length) % works.length; F.play('slide'); const t0 = d; slide = t0; F.tween(260, k => { slide = t0 * (1 - k); gdraw(); }); put(); };
      box.querySelector('.sc-prev').addEventListener('click', () => go(-1));
      box.querySelector('.sc-next').addEventListener('click', () => go(1));
      row.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { at = +b.dataset.k; put(); } });
      const off = K.drag(box.querySelector('.sc-galstage'), {
        down(p, e) { if (e && e.target && e.target.closest && e.target.closest('button')) return false; p.yaw = cam.yaw; p.pitch = cam.pitch; return true; },
        move(p) { cam.yaw = p.yaw - p.dx * 0.01; cam.pitch = K.clamp(p.pitch + p.dy * 0.006, 0.05, 1.3); gdraw(); },
        up(p) { if (p.moved && Math.abs(p.vx) > 900 && Math.abs(p.dx) > 60 && Math.abs(p.dy) < 50) { cam.yaw = p.yaw; go(p.vx < 0 ? 1 : -1); } }
      });
      F.later(() => { gsize(); put(); }, 30);
      const ro = new ResizeObserver(() => { gsize(); gdraw(); }); ro.observe(box.querySelector('.sc-galstage'));
      const end = () => { off(); ro.disconnect(); };
      const was = s.close; s.close = how => { end(); was(how); };
    }

    // ---- the workshop: three pictures drawn by the player
    function workshop() {
      let d = P.shop ? decodeDesign(P.shop) : null;
      if (!d) d = { n: 7, three: [0, 1, 2].map(() => Array.from({ length: 7 }, () => Array(7).fill(1))) };
      let lamp = 1, paint = null;
      const box = K.el('div', { class: 'sc-shop' });
      box.innerHTML = `<div class="sc-shoptop"></div><div class="sc-shopgrid ck-hold"><canvas></canvas></div><p class="sc-shopsay" aria-live="polite"></p>
        <div class="ck-btns"><button type="button" class="ck-b" data-w="clear">${K.icon('trash')}<span>Clear</span></button><button type="button" class="ck-b" data-w="fill">${K.icon('grid')}<span>Fill</span></button><button type="button" class="ck-b" data-w="code">${K.icon('copy')}<span>Code</span></button></div>`;
      const seg = K.seg({ cls: 'tabs', options: [[0, 'Top'], [1, 'Front'], [2, 'Side']], value: lamp, onChange: v => { lamp = v; drawGrid(); } });
      const size = K.stepper({ value: d.n, min: 5, max: 10, label: 'Size', show: v => v + ' × ' + v, onChange: v => { d = resize(d, v); keep(); drawGrid(); } });
      box.querySelector('.sc-shoptop').append(seg, size);
      const s = F.sheet({ title: 'Workshop', full: true, node: box, buttons: [{ label: 'Share', icon: 'share', run: () => { shareDesign(code()); return false; } }, { label: 'Carve it', icon: 'next', go: true, run: () => { const c = code(); if (!check().ok) { F.flash('Not every line can be carved', 1400); return false; } startShop(c); } }] });
      const cv = box.querySelector('canvas'), g = cv.getContext('2d');
      const code = () => encodeDesign(d.n, d.three);
      const keep = () => P.set('shop', code());
      function resize(o, n) { return { n, three: o.three.map(rows => Array.from({ length: n }, (x, r) => Array.from({ length: n }, (y, c) => (rows[r] && rows[r][c]) || 0))) }; }
      function check() {
        try { const L1 = make({ n: d.n, top: rowsText(d.three[0]), front: rowsText(d.three[1]), side: rowsText(d.three[2]) }); const lost = [0, 1, 2].map(p => { const want = toCells(p, d.three[p], d.n); return toRows(p, Uint8Array.from(want, (v, c) => (v && !L1.tgt[p][c] ? 1 : 0)), d.n); }); return { ok: !L1.loss && L1.tgt.every(a => a.some(v => v)), lost, loss: L1.loss }; } catch (e) { return { ok: false, lost: null, loss: 99 }; }
      }
      function drawGrid() {
        const holder = box.querySelector('.sc-shopgrid'), side = Math.max(120, Math.min(holder.clientWidth, holder.clientHeight || 300)), k = Math.min(3, window.devicePixelRatio || 1);
        cv.width = Math.round(side * k); cv.height = Math.round(side * k); cv.style.width = cv.style.height = side + 'px';
        g.setTransform(k, 0, 0, k, 0, 0);
        const n = d.n, cs = side / n, rows = d.three[lamp], ch = check();
        g.fillStyle = '#3a332c'; g.fillRect(0, 0, side, side);
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          if (rows[r][c]) { g.fillStyle = '#16100c'; g.fillRect(c * cs + 1, r * cs + 1, cs - 2, cs - 2); }
          if (ch.lost && ch.lost[lamp][r][c]) { g.strokeStyle = INK.extra; g.lineWidth = 2; g.beginPath(); g.arc(c * cs + cs / 2, r * cs + cs / 2, cs * 0.26, 0, 7); g.stroke(); }
        }
        g.strokeStyle = 'rgba(250,240,218,0.18)'; g.lineWidth = 1; g.beginPath(); for (let q = 1; q < n; q++) { g.moveTo(q * cs, 0); g.lineTo(q * cs, side); g.moveTo(0, q * cs); g.lineTo(side, q * cs); } g.stroke();
        box.querySelector('.sc-shopsay').textContent = ch.ok ? 'This can be carved.' : ch.loss ? K.plural(ch.loss, 'cell') + ' can’t be carved — the other two pictures leave no stone there' : 'Every picture needs a shadow';
        box.querySelector('.sc-shopsay').classList.toggle('bad', !ch.ok);
      }
      const cellAt = p => { const side = parseFloat(cv.style.width), cs = side / d.n; return [Math.floor(p.y / cs), Math.floor(p.x / cs)]; };
      const off = K.drag(cv, {
        down(p) { const [r, c] = cellAt(p); if (r < 0 || c < 0 || r >= d.n || c >= d.n) return false; paint = d.three[lamp][r][c] ? 0 : 1; d.three[lamp][r][c] = paint; F.play('tap'); drawGrid(); return true; },
        move(p) { const [r, c] = cellAt(p); if (r < 0 || c < 0 || r >= d.n || c >= d.n || d.three[lamp][r][c] === paint) return; d.three[lamp][r][c] = paint; drawGrid(); },
        up() { keep(); }
      });
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-w]'); if (!b) return;
        const w = b.dataset.w;
        if (w === 'clear') { const was = d.three[lamp].map(r => r.slice()); d.three[lamp] = d.three[lamp].map(r => r.map(() => 0)); keep(); drawGrid(); F.snack('Cleared', 'Undo', () => { d.three[lamp] = was; keep(); drawGrid(); }); }
        if (w === 'fill') { d.three[lamp] = d.three[lamp].map(r => r.map(() => 1)); keep(); drawGrid(); }
        if (w === 'code') codeSheet(code());
      });
      F.later(drawGrid, 30);
      const was = s.close; s.close = how => { off(); was(how); };
    }
    function codeSheet(c) {
      const box = K.el('div', { class: 'sc-codebox' });
      box.innerHTML = `<p class="ck-p">This block’s code:</p><div class="sc-code">${K.esc(c)}</div><label class="ck-field"><span class="ck-k">Open a code</span><input class="ck-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="7.AbC…"></label>`;
      F.sheet({ title: 'Codes', node: box, buttons: [{ label: 'Copy', icon: 'copy', run: () => { K.copy(c); return false; } }, { label: 'Open', go: true, run: s => { const v = s.q('input').value.trim(); if (!decodeDesign(v)) { K.toast('That code is not a block', 'error'); return false; } P.set('shop', v); F.unsheet(); startShop(v); } }] });
    }
    function shareDesign(c) {
      const url = location.origin + location.pathname + '?widget=' + ID + '#sc=' + c;
      K.share({ title: 'Shadow Carver', text: 'Carve this block: three shadows, one stone.', url });
    }

    F.peek = () => ({ G, DATA, LEVELS, hover, loopOn: L.on, sel: G && G.sel, V, judge: G ? judge(G.st) : null, info: G && G.info,
      // the point on the screen of a cube's face, for tests
      at(i, f) { const n = G.L.n, v = xyz(n, i), d = DIRS[f], c = [v[0] + 0.5 + d[0] * 0.5, v[1] + 0.5 + d[1] * 0.5, v[2] + 0.5 + d[2] * 0.5]; const q = V.projectLocal(c), r = glc.getBoundingClientRect(); return q ? [r.left + q[0], r.top + q[1]] : null; },
      pick(x, y) { const r = glc.getBoundingClientRect(); return V.pick(x - r.left, y - r.top, G.st.t); },
      view(yaw, pitch) { G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.look = 0; drawNow(); },
      // for pictures: open a commission (k strokes of its plan done), its letter, the ending
      go(no, k) { D.state.at = Math.max(D.state.at, no); startStory(no, null, true); if (k) { const L1 = G.L, info = run(study(L1)); info.plan.slice(0, k).forEach(s1 => doStrike(s1)); } },
      letter(no) { letter(LEVELS[no - 1]); }, pages(c, part) { chapterPages(c, part); }, end() { ending(); }, signNow() { sign(); } });

    K.load(LEVELS_URL).then(() => { if (F.open) boot(window.__shadowcarverLevels); }, () => K.toast('Could not load the commissions', 'error'));
  }
  function toolIcon(k) {
    const P = d => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
    if (k === 'c') return P('M14.5 3.5l6 6-3 3-6-6zM11.5 6.5L4 14l-1 6 6-1 7.5-7.5M3 21l3.5-3.5');
    if (k === 'd') return P('M3 8h9v8H3zM12 10h3l6 2-6 2h-3M5 16v4h5v-4M6 11h3');
    return P('M3 15l12-12 2 2-3 3 2 2-3 3 2 2-3 3 2 2-2 2zM3 15l6 6');
  }

  Cade.registerWidget({
    name: 'Shadow Carver',
    description: 'Chisel a block of stone until three lamps throw three pictures — 121 commissions in a canal town, a daily, a workshop and a gallery',
    icon: '🗿',
    tags: 'game,puzzle,3d,voxel,sculpture,shadow,daily,story,levels,carve,stone,silhouette,workshop',
    open
  });
})();
