/* Mahjong Solitaire — take away pairs of free tiles until none is left.
 * A tile is free when nothing lies on it and its left or its right side is open. Every deal is
 * made backwards (pairs taken from the full layout, faces put on them afterwards), so it can be
 * solved; a shuffle of what is left is made the same way. Layouts are made for an upright phone,
 * the Turtle for wide panels. There is one deal a day for everybody.
 * Rules, layouts, deals and solver need no page: node txt/widgets/mahjong/mahjong.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Faces: 0–8 dots, 9–17 bamboo, 18–26 characters, 27–30 winds (E S W N),
  // 31–33 dragons (red, green, white), 34–37 flowers, 38–41 seasons.
  // Any flower goes with any flower, any season with any season.
  // =========================================================================
  const kind = f => (f >= 38 ? 35 : f >= 34 ? 34 : f);
  const match = (a, b) => a >= 0 && b >= 0 && kind(a) === kind(b);
  const SUIT = f => (f < 9 ? 'dots' : f < 18 ? 'bamboo' : f < 27 ? 'characters' : f < 31 ? 'wind' : f < 34 ? 'dragon' : f < 38 ? 'flower' : 'season');
  const NAMES = ['East', 'South', 'West', 'North', 'Red dragon', 'Green dragon', 'White dragon', 'Plum', 'Orchid', 'Chrysanthemum', 'Lotus', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const faceName = f => (f < 27 ? (f % 9 + 1) + ' ' + SUIT(f) : NAMES[f - 27]);

  // =========================================================================
  // Layouts. A layer is rows of '#' (a tile) and '.' (none) on a grid of whole tiles; a row that
  // starts with '+' stands half a tile further right. [dx, dy] moves a whole layer by half tiles.
  // `more` adds single tiles: [x, y, z] in half tiles. Upright ones first; wide: for wide panels.
  // =========================================================================
  const R = (n, s) => Array(n).fill(s);
  const LAYOUTS = [
    { id: 'pyramid', name: 'Pyramid', layers: [
      [0, 0, R(10, '#######')], [2, 2, R(8, '#####')], [4, 4, R(6, '###')], [6, 6, R(4, '#')]] },
    { id: 'lantern', name: 'Lantern', layers: [
      [0, 0, ['..###..', '.#####.', '#######', '#######', '#######', '#######', '#######', '#######', '.#####.', '..###..', '...#...']],
      [2, 2, ['.###.', '#####', '#####', '#####', '#####', '#####', '.###.']], [4, 4, ['###', '###', '###', '###']], [6, 6, ['#', '#']]] },
    { id: 'butterfly', name: 'Butterfly', layers: [
      [0, 0, ['##.....##', '###...###', '####.####', '#########', '.#######.', '..#####..', '.#######.', '#########', '####.####', '###...###', '##.....##']],
      [2, 2, ['#.....#', '##...##', '#######', '.#####.', '..###..', '.#####.', '#######', '##...##', '#.....#']], [8, 6, ['#', '#', '#', '#', '#']], [8, 10, ['#']]] },
    { id: 'castle', name: 'Castle', layers: [
      [0, 0, ['##.###.##', '#########', '#########', '##.....##', '##.###.##', '##.###.##', '##.###.##', '##.....##', '#########', '#########', '##.###.##']],
      [0, 0, ['##.....##', '##.....##', '.........', '.........', '....#....', '...###...', '....#....', '.........', '.........', '##.....##', '##.....##']],
      [0, 0, ['##.....##', '##.....##', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '##.....##', '##.....##']],
      [1, 1, ['#......#', '........', '........', '........', '........', '........', '........', '........', '........', '#......#']]] },
    { id: 'diamond', name: 'Diamond', layers: [
      [0, 0, ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....']],
      [0, 2, ['....#....', '...###...', '..#####..', '.#######.', '.#######.', '.#######.', '..#####..', '...###...', '....#....']],
      [0, 4, ['....#....', '...###...', '..#####..', '..#####..', '..#####..', '...###...', '....#....']],
      [0, 6, ['....#....', '...###...', '...###...', '...###...', '....#....']]] },
    { id: 'bridge', name: 'Bridge', layers: [
      [0, 0, ['#########', '#########', '##.....##', '##.....##', '##.....##', '#########', '#########', '##.....##', '##.....##', '##.....##', '#########', '#########']],
      [0, 0, ['.........', '.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.........']],
      [2, 2, ['###.###', '.......', '.......', '.......', '###.###', '###.###', '.......', '.......', '.......', '###.###']]] },
    { id: 'flower', name: 'Flower', layers: [
      [0, 0, ['..##.##..', '.#######.', '.#######.', '..#####..', '##.###.##', '#########', '##.###.##', '..#####..', '.#######.', '.#######.', '..##.##..']],
      [2, 2, ['##...##', '##...##', '..###..', '..###..', '.#####.', '..###..', '..###..', '##...##', '##...##']],
      [6, 8, ['###', '###', '###']], [7, 9, ['##', '##']], [8, 10, ['#']]] },
    { id: 'pagoda', name: 'Pagoda', layers: [
      [0, 0, ['....#....', '..#####..', '...###...', '.#######.', '..#####..', '#########', '.#######.', '.#######.', '#########', '#########', '###...###']],
      [0, 0, ['.........', '.........', '...###...', '.........', '..#####..', '.........', '..#####..', '..#####..', '.#######.', '.#######.', '.........']],
      [0, 0, ['.........', '.........', '....#....', '.........', '...###...', '.........', '...###...', '...###...', '..#####..', '..#####..', '.........']],
      [8, 12, ['#', '#', '#', '#']]] },
    { id: 'hourglass', name: 'Hourglass', layers: [
      [0, 0, ['#########', '#########', '.#######.', '..#####..', '...###...', '+...##', '...###...', '..#####..', '.#######.', '#########', '#########']],
      [1, 1, ['########', '.######.', '..####..', '...##...', '........', '........', '...##...', '..####..', '.######.', '########']],
      [4, 2, ['#####', '.###.', '.....', '.....', '.....', '.....', '.....', '.###.', '#####']]] },
    { id: 'turtle', name: 'Turtle', wide: true, layers: [
      [0, 0, ['.############..', '...########....', '..##########...', '.############..', '.############..', '..##########...', '...########....', '.############..']],
      [8, 2, R(6, '######')], [10, 4, R(4, '####')], [12, 6, ['##', '##']], [13, 7, ['#']]],
      more: [[0, 7, 0], [26, 7, 0], [28, 7, 0]] },
    { id: 'wings', name: 'Wings', wide: true, layers: [
      [0, 0, ['###.......###', '####.....####', '#####...#####', '######.######', '#############', '######.######', '#####...#####', '####.....####', '###.......###']],
      [2, 2, ['##.......##', '###.....###', '####...####', '###########', '####...####', '###.....###', '##.......##']], [10, 8, ['###']], [12, 8, ['#']]] }
  ];
  function build(L) {
    const out = [];
    L.layers.forEach((ly, z) => ly[2].forEach((row, r) => {
      const half = row[0] === '+' ? 1 : 0;
      row.slice(half).split('').forEach((c, col) => { if (c === '#') out.push({ x: ly[0] + col * 2 + half, y: ly[1] + r * 2, z }); });
    }));
    (L.more || []).forEach(m => out.push({ x: m[0], y: m[1], z: m[2] }));
    out.sort((a, b) => a.z - b.z || a.x + a.y - b.x - b.y || a.x - b.x);
    const x0 = Math.min(...out.map(p => p.x)), y0 = Math.min(...out.map(p => p.y));
    out.forEach(p => { p.x -= x0; p.y -= y0; });
    // what lies on a tile, and who is beside it (on the same layer)
    out.forEach(p => { p.on = []; p.l = []; p.r = []; p.under = []; });
    out.forEach((p, i) => out.forEach((q, j) => {
      if (i === j || Math.abs(p.y - q.y) >= 2) return;
      if (q.z === p.z + 1 && Math.abs(p.x - q.x) < 2) { p.on.push(j); q.under.push(i); }
      if (q.z === p.z && q.x === p.x - 2) p.l.push(j);
      if (q.z === p.z && q.x === p.x + 2) p.r.push(j);
    }));
    const w = Math.max(...out.map(p => p.x)) + 2, h = Math.max(...out.map(p => p.y)) + 2, top = Math.max(...out.map(p => p.z)) + 1;
    return { id: L.id, name: L.name, wide: !!L.wide, pos: out, w, h, top, n: out.length };
  }
  const made = {};
  const layout = id => made[id] || (made[id] = build(LAYOUTS.find(L => L.id === id) || LAYOUTS[0]));
  const ids = LAYOUTS.map(L => L.id);

  // gone[i]: tile i was taken away. A tile is free when it is there, nothing is on it and one side is open.
  const nobody = (list, gone) => { for (let k = 0; k < list.length; k++) if (!gone[list[k]]) return false; return true; };
  const free = (lay, gone, i) => !gone[i] && nobody(lay.pos[i].on, gone) && (nobody(lay.pos[i].l, gone) || nobody(lay.pos[i].r, gone));
  const frees = (lay, gone) => { const o = []; for (let i = 0; i < lay.n; i++) if (free(lay, gone, i)) o.push(i); return o; };
  // pairs that may be taken now
  function pairs(lay, gone, faces) {
    const f = frees(lay, gone), o = [];
    for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length; b++) if (match(faces[f[a]], faces[f[b]])) o.push([f[a], f[b]]);
    return o;
  }
  const left = gone => gone.reduce((n, g) => n + (g ? 0 : 1), 0);

  // An order in which the tiles still there can be taken away two at a time, whatever their faces
  // → [[i, j] …], or null if none was found. Higher tiles and the ends of long rows go first, by chance.
  function order(lay, gone0, r, tries) {
    for (let t = 0; t < (tries || 60); t++) {
      const gone = gone0.slice(), out = [];
      let n = left(gone);
      while (n > 0) {
        const f = frees(lay, gone);
        if (f.length < 2) break;
        // weigh: what lies under more (and higher) first, so that stacks don't end up alone
        const wt = f.map(i => 1 + lay.pos[i].z * 2 + lay.pos[i].under.length + r() * 3);
        const pick = () => { let s = 0; wt.forEach((w, k) => { if (w > 0) s += w; }); let x = r() * s; for (let k = 0; k < f.length; k++) { if (wt[k] <= 0) continue; x -= wt[k]; if (x <= 0) { wt[k] = 0; return f[k]; } } for (let k = f.length - 1; k >= 0; k--) if (wt[k] > 0) { wt[k] = 0; return f[k]; } return -1; };
        const a = pick(), b = pick();
        gone[a] = 1; gone[b] = 1; out.push([a, b]); n -= 2;
      }
      if (n === 0) return out;
    }
    return null;
  }
  // Faces for the pairs, two of each in turn: n tiles → n/2 pairs, whole sets of four where it can.
  function facePairs(n, r) {
    const sets = r.shuffle(Array.from({ length: 36 }, (x, i) => i)), out = [];
    for (let k = 0; out.length < n / 2; k++) {
      const g = sets[k % 36];
      if (g < 34) { out.push([g, g]); if (out.length < n / 2) out.push([g, g]); }
      else { const base = g === 34 ? 34 : 38, f = r.shuffle([0, 1, 2, 3]).map(x => base + x); out.push([f[0], f[1]]); if (out.length < n / 2) out.push([f[2], f[3]]); }
    }
    return r.shuffle(out);
  }
  // A deal: faces on every place, and the way it was made (one way out) → { faces, way }
  function deal(id, seed) {
    const lay = layout(id);
    for (let again = 0; ; again++) {
      const r = K.rng('mahjong:' + id + ':' + seed + ':' + again), way = order(lay, Array(lay.n).fill(0), r, 1);
      if (!way) continue;
      const fp = facePairs(lay.n, r), faces = Array(lay.n).fill(-1);
      way.forEach((p, k) => { faces[p[0]] = fp[k][0]; faces[p[1]] = fp[k][1]; });
      return { faces, way };
    }
  }
  // The same faces put anew on the places that are left, so that it can be finished → { faces, way } | null
  function shuffle(lay, gone, faces, seed) {
    const r = K.rng('mahjong-shuffle:' + seed), way = order(lay, gone, r, 200);
    if (!way) return null;
    const by = {};
    faces.forEach((f, i) => { if (!gone[i]) (by[kind(f)] = by[kind(f)] || []).push(f); });
    const fp = [];
    Object.keys(by).forEach(k => { const l = r.shuffle(by[k]); for (let i = 0; i + 1 < l.length; i += 2) fp.push([l[i], l[i + 1]]); });
    r.shuffle(fp);
    const out = faces.slice();
    way.forEach((p, k) => { out[p[0]] = fp[k][0]; out[p[1]] = fp[k][1]; });
    return { faces: out, way };
  }

  // A way to the end from here: greedy games with more and more chance in them, until one gets
  // through (a generator: it gives way after each game, so that the page goes on).
  // → { way: [[i, j] …] } or { way: null, sure: true when no pair is left at all }
  function reach(lay, gone, i) {                       // tiles in the row beside i, still there
    const seen = new Set([i]); let front = [i];
    while (front.length) { const nx = []; front.forEach(t => lay.pos[t].l.concat(lay.pos[t].r).forEach(j => { if (!gone[j] && !seen.has(j)) { seen.add(j); nx.push(j); } })); front = nx; }
    return seen.size - 1;
  }
  function greedy(lay, gone0, faces, r, noise) {
    const gone = gone0.slice(), way = [];
    for (let n = left(gone); n > 0; n -= 2) {
      const ps = pairs(lay, gone, faces);
      if (!ps.length) return null;
      const cnt = {}, open = {};
      for (let i = 0; i < lay.n; i++) if (!gone[i]) cnt[kind(faces[i])] = (cnt[kind(faces[i])] || 0) + 1;
      ps.forEach(p => { const k = kind(faces[p[0]]); (open[k] = open[k] || new Set()).add(p[0]); open[k].add(p[1]); });
      let best = null, top = -1e9;
      ps.forEach(p => {
        const k = kind(faces[p[0]]), a = lay.pos[p[0]], b = lay.pos[p[1]], under = q => q.under.reduce((s, j) => s + (gone[j] ? 0 : 1), 0);
        // all of a kind open: safe. Else what lies on others, high up, at the end of a long row
        const s = (open[k].size === cnt[k] ? 1000 : 0) + (under(a) + under(b)) * 8 + (a.z + b.z) * 3 + (reach(lay, gone, p[0]) + reach(lay, gone, p[1])) * 1.5 - (open[k].size === 3 ? 15 : 0) + r() * noise;
        if (s > top) { top = s; best = p; }
      });
      gone[best[0]] = gone[best[1]] = 1; way.push(best);
    }
    return way;
  }
  function* solver(lay, gone, faces, tries, seed) {
    if (!pairs(lay, gone, faces).length) return { way: left(gone) ? null : [], sure: true };
    const r = K.rng('mahjong-solve:' + (seed || 0));
    for (let t = 0; t < (tries || 250); t++) {
      const way = greedy(lay, gone, faces, r, t ? 8 + t : 0);
      if (way) return { way };
      yield t;
    }
    return { way: null, sure: false };
  }
  // the same, at once (node, tests)
  function solve(lay, gone, faces, tries, seed) { const g = solver(lay, gone, faces, tries, seed); let s; do s = g.next(); while (!s.done); return s.value; }

  // The daily: a layout by the day, a deal by the day
  const dailyOf = day => { const up = LAYOUTS.filter(L => !L.wide); return { id: up[K.hash('mahjong-day:' + day) % up.length].id, seed: 'day:' + day }; };

  // =========================================================================
  // What is kept: for each layout { p: played, w: won, b: best time (ms) }, dailies { day: ms }
  // =========================================================================
  function clean(raw) {
    const o = { L: {}, d: {} };
    Object.keys(raw.L || {}).forEach(id => { const x = raw.L[id]; if (ids.includes(id) && x && typeof x === 'object') o.L[id] = { p: Math.max(0, x.p | 0), w: Math.max(0, x.w | 0), b: x.b > 0 && isFinite(x.b) ? Math.round(x.b) : 0 }; });
    Object.keys(raw.d || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && raw.d[d] > 0 && isFinite(raw.d[d])) o.d[d] = Math.round(raw.d[d]); });
    return o;
  }
  function merge(a, b) {
    const o = { L: {}, d: Object.assign({}, a.d) };
    new Set(Object.keys(a.L).concat(Object.keys(b.L))).forEach(id => {
      const x = a.L[id] || { p: 0, w: 0, b: 0 }, y = b.L[id] || { p: 0, w: 0, b: 0 };
      o.L[id] = { p: Math.max(x.p, y.p), w: Math.max(x.w, y.w), b: x.b && y.b ? Math.min(x.b, y.b) : x.b || y.b };
    });
    Object.keys(b.d).forEach(d => { o.d[d] = o.d[d] ? Math.min(o.d[d], b.d[d]) : b.d[d]; });
    return o;
  }
  // The game at hand (this device): { id, seed, day, f0: faces at the start, h: [[i, j] | [faces after a shuffle]], t: ms }
  function cleanGame(g) {
    if (!g || typeof g !== 'object' || !ids.includes(g.id)) return null;
    const lay = layout(g.id), okFaces = f => Array.isArray(f) && f.length === lay.n && f.every(x => Number.isInteger(x) && x >= 0 && x < 42);
    if (!okFaces(g.f0)) return null;
    const h = [], gone = Array(lay.n).fill(0);
    let faces = g.f0.slice();
    for (const m of Array.isArray(g.h) ? g.h : []) {
      if (Array.isArray(m) && m.length === 2 && free(lay, gone, m[0]) && free(lay, gone, m[1]) && m[0] !== m[1] && match(faces[m[0]], faces[m[1]])) { gone[m[0]] = gone[m[1]] = 1; h.push([m[0], m[1]]); }
      else if (okFaces(m) && m.every((x, i) => gone[i] || kind(x) >= 0)) { faces = m.slice(); h.push(faces); }
      else break;
    }
    return { id: g.id, seed: String(g.seed || '1').slice(0, 40), day: /^\d{4}-\d\d-\d\d$/.test(g.day) ? g.day : '', f0: g.f0.slice(), h, t: Math.max(0, Math.min(864e5, +g.t || 0)) };
  }
  // where a kept game stands: → { gone, faces }
  function replay(g) {
    const lay = layout(g.id), gone = Array(lay.n).fill(0);
    let faces = g.f0.slice();
    g.h.forEach(m => { if (m.length === 2) { gone[m[0]] = gone[m[1]] = 1; } else faces = m.slice(); });
    return { gone, faces };
  }

  const Game = { LAYOUTS, ids, layout, kind, match, faceName, free, frees, pairs, left, order, deal, shuffle, solver, solve, dailyOf, clean, merge, cleanGame, replay };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The faces, drawn in a box of 60 × 78 (the face of a tile)
  // =========================================================================
  const INK = { red: '#c4312b', green: '#1d7a4b', blue: '#2758a6', black: '#20242a', gold: '#c98a12', pink: '#d0507f', purple: '#7a4cb0', brown: '#7a4a24' };
  function art(g, f, bg) {
    const ring = (x, y, r, c, mid) => {                 // a dot of the dots suit
      g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = bg; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.fill();
      g.fillStyle = mid || c; g.beginPath(); g.arc(x, y, r * 0.42, 0, 7); g.fill();
    };
    const stick = (x, y, h, c) => {                      // a stem of the bamboo suit
      const w = 7.6; g.fillStyle = c; K.rr(g, x - w / 2, y - h / 2, w, h, w / 2); g.fill();
      g.fillStyle = bg; g.fillRect(x - w / 2, y - 0.9, w, 1.8);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - w / 2 + 1.6, y - h / 2 + 2.5, 1.5, h - 5);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - w / 2, y - h / 2 + 1.2, w, 1.4); g.fillRect(x - w / 2, y + h / 2 - 2.6, w, 1.4);
    };
    const line = (pts, c, w) => { g.strokeStyle = c; g.lineWidth = w || 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => { if (p.length === 4) g.quadraticCurveTo(p[0], p[1], p[2], p[3]); else if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); };
    const n = f % 9 + 1, B = INK.blue, G = INK.green, Rd = INK.red;
    if (f < 9) {
      const L = {
        1: [[30, 39, 0]], 2: [[30, 21, 1], [30, 57, 2]], 3: [[14, 15, 0], [30, 39, 3], [46, 63, 1]], 4: [[16, 21, 0], [44, 21, 1], [16, 57, 1], [44, 57, 0]],
        5: [[15, 17, 0], [45, 17, 1], [30, 39, 3], [15, 61, 1], [45, 61, 0]], 6: [[17, 15, 1], [43, 15, 1], [17, 39, 3], [43, 39, 3], [17, 63, 3], [43, 63, 3]],
        7: [[13, 11, 1], [30, 19, 1], [47, 27, 1], [17, 47, 3], [43, 47, 3], [17, 67, 3], [43, 67, 3]], 8: [[17, 11, 0], [43, 11, 0], [17, 30, 0], [43, 30, 0], [17, 49, 0], [43, 49, 0], [17, 68, 0], [43, 68, 0]],
        9: [[14, 15, 0], [30, 15, 0], [46, 15, 0], [14, 39, 3], [30, 39, 3], [46, 39, 3], [14, 63, 1], [30, 63, 1], [46, 63, 1]]
      }[n], r = { 1: 22, 2: 14, 3: 11, 4: 12, 5: 10.5, 6: 10, 7: 8.4, 8: 8.6, 9: 9.2 }[n], C = [B, G, B, Rd];
      if (n === 1) { ring(30, 39, 23, G); ring(30, 39, 14.5, Rd, B); g.fillStyle = bg; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.arc(30 + Math.cos(a) * 19.3, 39 + Math.sin(a) * 19.3, 1.6, 0, 7); g.fill(); } return; }
      L.forEach(p => ring(p[0], p[1], r, C[p[2]]));
    } else if (f < 18) {
      if (n === 1) {                                     // the bird
        g.fillStyle = B; [[-0.2, 13], [0.25, 12], [0.7, 10]].forEach(t => { g.save(); g.translate(38, 50); g.rotate(t[0]); g.beginPath(); g.ellipse(0, t[1], 4.5, 13, 0, 0, 7); g.fill(); g.restore(); });
        g.fillStyle = Rd; g.save(); g.translate(38, 50); g.rotate(0.25); g.beginPath(); g.ellipse(0, 18, 2.2, 6, 0, 0, 7); g.fill(); g.restore();
        g.fillStyle = G; g.beginPath(); g.ellipse(31, 44, 13, 10, -0.6, 0, 7); g.fill();
        g.beginPath(); g.arc(21, 26, 7.5, 0, 7); g.fill();
        g.fillStyle = Rd; g.beginPath(); g.moveTo(14.5, 24); g.lineTo(7, 29); g.lineTo(15.5, 29); g.fill();
        g.beginPath(); g.moveTo(20, 18.6); g.quadraticCurveTo(24, 11, 29, 14); g.quadraticCurveTo(25, 16, 23, 19.5); g.fill();
        g.fillStyle = bg; g.beginPath(); g.arc(21, 25, 2.4, 0, 7); g.fill(); g.fillStyle = INK.black; g.beginPath(); g.arc(21, 25, 1.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(29, 41, 6, 3.5, -0.6, 0, 7); g.fill();
        line([[27, 54], [24, 68]], INK.brown, 2.2); line([[33, 55], [33, 68]], INK.brown, 2.2); line([[20, 69], [38, 69]], INK.brown, 2.2);
        return;
      }
      const S = {
        2: [[30, 21, 34, G], [30, 57, 34, B]], 3: [[30, 21, 32, B], [18, 57, 32, G], [42, 57, 32, G]], 4: [[18, 21, 32, B], [42, 21, 32, G], [18, 57, 32, G], [42, 57, 32, B]],
        5: [[15, 21, 32, G], [45, 21, 32, B], [30, 39, 30, Rd], [15, 57, 32, B], [45, 57, 32, G]], 6: [[14, 21, 32, G], [30, 21, 32, G], [46, 21, 32, G], [14, 57, 32, B], [30, 57, 32, B], [46, 57, 32, B]],
        7: [[30, 13, 21, Rd], [14, 39, 21, G], [30, 39, 21, G], [46, 39, 21, G], [14, 65, 21, B], [30, 65, 21, B], [46, 65, 21, B]],
        8: [[12, 21, 32, G], [24, 21, 32, B], [36, 21, 32, B], [48, 21, 32, G], [12, 57, 32, B], [24, 57, 32, G], [36, 57, 32, G], [48, 57, 32, B]], 9: [[14, 14, 22, Rd], [30, 14, 22, B], [46, 14, 22, G], [14, 39, 22, Rd], [30, 39, 22, B], [46, 39, 22, G], [14, 64, 22, Rd], [30, 64, 22, B], [46, 64, 22, G]]
      }[n];
      S.forEach(s => stick(s[0], s[1], s[2], s[3]));
    } else if (f < 27) {                                 // the numeral, and the sign of the suit under it in red
      const K1 = INK.black, w = 4.6, Nm = {
        1: [[[9, 23], [51, 21]]], 2: [[[15, 12], [45, 12]], [[9, 32], [51, 31]]], 3: [[[15, 7], [45, 7]], [[18, 20], [42, 20]], [[9, 33], [51, 32]]],
        4: [[[11, 8], [11, 34]], [[11, 8], [49, 8], [49, 34]], [[11, 33], [49, 33]], [[24, 9], [24, 18, 18, 25]], [[35, 9], [35, 20], [42, 24]]],
        5: [[[13, 7], [47, 7]], [[28, 7], [22, 33]], [[16, 19], [41, 19], [39, 33]], [[8, 33], [52, 33]]],
        6: [[[28, 3], [32, 9]], [[9, 15], [51, 15]], [[23, 22], [13, 34]], [[37, 22], [48, 34]]],
        7: [[[8, 18], [52, 13]], [[24, 4], [24, 24, 30, 32], [52, 33]]],
        8: [[[25, 6], [24, 24, 10, 34]], [[35, 6], [37, 24, 51, 34]]],
        9: [[[27, 3], [26, 24, 10, 35]], [[12, 14], [40, 14], [38, 30, 44, 33], [52, 31]]]
      }[n];
      Nm.forEach(s => line(s, K1, w));
      line([[8, 46], [52, 46]], Rd, 4.6); line([[25, 46], [23, 62, 11, 73]], Rd, 4.6); line([[24, 57], [44, 57], [44, 66, 38, 72]], Rd, 4.6);
    } else if (f < 31) {                                 // winds: the letter, and a pointer to where it blows from
      const k = f - 27, c = INK.black, w = 6;
      if (k === 0) { line([[40, 17], [20, 17], [20, 61], [40, 61]], c, w); line([[20, 39], [36, 39]], c, w); }
      if (k === 1) line([[41, 21], [39, 14, 30, 14], [19, 15, 19, 26], [20, 35, 30, 38], [42, 42, 41, 52], [40, 64, 29, 64], [19, 64, 17, 56]], c, w);
      if (k === 2) line([[10, 17], [19, 61], [30, 30], [41, 61], [50, 17]], c, w);
      if (k === 3) line([[18, 61], [18, 17], [42, 61], [42, 17]], c, w);
      g.fillStyle = Rd; g.beginPath();
      const tri = [[[30, 1.5], [25, 8], [35, 8]], [[58.5, 39], [52, 34], [52, 44]], [[30, 76.5], [25, 70], [35, 70]], [[1.5, 39], [8, 34], [8, 44]]][k];
      g.moveTo(tri[0][0], tri[0][1]); g.lineTo(tri[1][0], tri[1][1]); g.lineTo(tri[2][0], tri[2][1]); g.fill();
    } else if (f < 34) {
      const k = f - 31;
      if (k === 0) { g.strokeStyle = Rd; g.lineWidth = 5.4; g.lineJoin = 'round'; K.rr(g, 11, 23, 38, 24, 3); g.stroke(); line([[30, 7], [30, 72]], Rd, 5.6); }
      if (k === 1) { const c = G; line([[18, 10], [22, 19]], c, 4.4); line([[40, 9], [44, 17]], c, 4.4); line([[10, 27], [50, 27]], c, 4.6); line([[31, 13], [29, 40, 12, 70]], c, 4.6); line([[25, 44], [44, 44], [40, 60, 22, 72]], c, 4.6); line([[27, 50], [37, 64, 50, 71]], c, 4.6); }
      if (k === 2) { g.strokeStyle = B; g.lineWidth = 3.6; K.rr(g, 9, 9, 42, 60, 4); g.stroke(); g.lineWidth = 2; K.rr(g, 15, 15, 30, 48, 2.5); g.stroke(); }
    } else if (f < 38) {                                 // flowers on a stem
      const k = f - 34;
      line([[30, 75], [29, 60, 31, 38]], G, 3.2);
      g.fillStyle = G; [[1, 62], [-1, 54]].forEach(([s, y]) => { g.save(); g.translate(30, y); g.rotate(s * 0.9); g.beginPath(); g.ellipse(0, -7, 3.6, 8, 0, 0, 7); g.fill(); g.restore(); });
      g.save(); g.translate(30, 27);
      if (k === 0) { g.fillStyle = INK.pink; for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(Math.cos(a * 1.2566 - 1.57) * 10, Math.sin(a * 1.2566 - 1.57) * 10, 8, 0, 7); g.fill(); } g.fillStyle = INK.gold; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); }
      if (k === 1) { g.fillStyle = INK.purple; [-1.57, 0.5, 2.64].forEach(a => { g.save(); g.rotate(a + 1.57); g.beginPath(); g.ellipse(0, -11, 5.4, 12, 0, 0, 7); g.fill(); g.restore(); }); g.fillStyle = '#b48ad8'; [-0.5, 3.65].forEach(a => { g.save(); g.rotate(a + 1.57); g.beginPath(); g.ellipse(0, -8, 3.8, 9, 0, 0, 7); g.fill(); g.restore(); }); g.fillStyle = INK.gold; g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); }
      if (k === 2) { g.fillStyle = INK.gold; for (let a = 0; a < 16; a++) { g.save(); g.rotate(a * Math.PI / 8); g.beginPath(); g.ellipse(0, -11, 2.6, 8.5, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#e8b33c'; for (let a = 0; a < 10; a++) { g.save(); g.rotate(a * 0.628 + 0.3); g.beginPath(); g.ellipse(0, -6, 2, 5, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = INK.brown; g.beginPath(); g.arc(0, 0, 3.6, 0, 7); g.fill(); }
      if (k === 3) { g.fillStyle = '#e0779e'; [-0.9, 0.9].forEach(a => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(-8, -4, 0, -17); g.quadraticCurveTo(8, -4, 0, 6); g.fill(); g.restore(); }); g.fillStyle = Rd; [-0.4, 0.4].forEach(a => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(-7, -5, 0, -18); g.quadraticCurveTo(7, -5, 0, 6); g.fill(); g.restore(); }); g.fillStyle = INK.pink; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(-7, -6, 0, -19); g.quadraticCurveTo(7, -6, 0, 6); g.fill(); }
      g.restore();
    } else {                                             // seasons in a medal
      const k = f - 38;
      g.fillStyle = '#f2e2b8'; g.beginPath(); g.arc(30, 39, 24, 0, 7); g.fill(); g.strokeStyle = INK.gold; g.lineWidth = 2.6; g.stroke();
      g.save(); g.translate(30, 39);
      if (k === 0) { line([[0, 16], [0, -2]], G, 3); g.fillStyle = G; [[-1, -0.7], [1, 0.7]].forEach(([s, a]) => { g.save(); g.translate(0, -2); g.rotate(a); g.beginPath(); g.ellipse(0, -8, 4.6, 9, 0, 0, 7); g.fill(); g.restore(); }); g.fillStyle = INK.brown; g.fillRect(-11, 15, 22, 3); }
      if (k === 1) { g.strokeStyle = '#e0801a'; g.lineWidth = 2.6; g.lineCap = 'round'; for (let a = 0; a < 8; a++) { const c = Math.cos(a * Math.PI / 4), s = Math.sin(a * Math.PI / 4); g.beginPath(); g.moveTo(c * 12, s * 12); g.lineTo(c * 18, s * 18); g.stroke(); } g.fillStyle = '#ef9a1c'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); }
      if (k === 2) { g.fillStyle = '#c8501e'; g.beginPath(); g.moveTo(0, 16); g.quadraticCurveTo(-18, 2, 0, -18); g.quadraticCurveTo(18, 2, 0, 16); g.fill(); line([[0, 18], [0, -12]], '#7a2e10', 1.8); line([[0, 4], [-6, -3]], '#7a2e10', 1.4); line([[0, 0], [6, -7]], '#7a2e10', 1.4); }
      if (k === 3) { g.strokeStyle = INK.blue; g.lineWidth = 2.6; g.lineCap = 'round'; for (let a = 0; a < 6; a++) { g.save(); g.rotate(a * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -17); g.moveTo(0, -10); g.lineTo(-5, -14); g.moveTo(0, -10); g.lineTo(5, -14); g.stroke(); g.restore(); } }
      g.restore();
    }
  }
  // the small corner index ("Numbers on tiles")
  const INDEX = f => (f < 27 ? String(f % 9 + 1) : f < 31 ? 'ESWN'[f - 27] : f < 34 ? 'RGW'[f - 31] : String((f - 34) % 4 + 1));
  const INDEX_INK = f => (f < 9 ? INK.blue : f < 18 ? INK.green : f < 27 ? INK.red : f < 34 ? INK.black : INK.gold);

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('mahjong.css');
  const ID = 'mahjong';

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🀄 Mahjong Solitaire', game: true, sound: true, size: [480, 760],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Layout</span><b class="ck-v ck-cut" data-v="what"></b></div>
          <div class="ck-stat"><span class="ck-k">Pairs left</span><b class="ck-v" data-v="left"></b></div>
          <div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v" data-v="time"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas><div class="mj-stuck" hidden></div></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
          <button class="ck-tool" data-act="shuffle">${K.icon('shuffle')}Shuffle</button>
          <button class="ck-tool" data-act="fresh">${K.icon('refresh')}New deal</button>
        </div>`,
      head: [{ id: 'layouts', icon: 'layers', title: 'Layouts', run: () => picker() }],
      more: () => [
        G && G.day ? { label: 'Back to ' + layout(P.lay).name, icon: 'left', run: () => start(P.lay, newSeed()) } : { label: D.state.d[today] ? 'Daily deal: done' : 'Daily deal', icon: 'calendar', run: () => startDaily() },
        { label: 'Same deal again', icon: 'restart', off: !G || !G.h.length, run: () => acts.again() },
        '-',
        { label: 'Dim tiles that aren’t free', icon: 'eye', on: !!P.dim, run: () => { P.set('dim', P.dim ? 0 : 1); draw(); } },
        { label: 'Numbers on tiles', icon: 'tag', on: !!P.nums, run: () => { P.set('nums', P.nums ? 0 : 1); cache.clear(); draw(); } }],
      help: `<p>Tap two tiles that are the same to take them away. Clear the board to win.</p>
        <p>A tile can be taken when nothing lies on it and its left or right side is open. Tiles that can’t be taken give a little shake.</p>
        <p>Any <b>flower</b> goes with any flower, any <b>season</b> with any season.</p>
        <p><b>Hint</b> shows a pair that keeps the game solvable. No pair left? <b>Shuffle</b> puts the tiles that are left in new places, always solvable.</p>
        <p>Every deal can be won. <b>Layouts</b> (top) has more shapes and your best times.</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move, <kbd>Enter</kbd> take, <kbd>H</kbd> hint, <kbd>Z</kbd> undo, <kbd>S</kbd> shuffle</p>`,
      layout: (w, h) => { F.root.classList.toggle('mj-tight', h < 600 && w < 520); layoutBoard(); }, save, pause: () => clockStop(), resume: () => clockGo(),
      back: () => (sel >= 0 ? (select(-1), true) : false),
      keys(k) {
        if (/^Arrow/.test(k)) { cursor = near(cursor, k); draw(); return true; }
        if (k === 'Enter' || k === ' ') { if (cursor < 0) cursor = near(-1, 'ArrowDown'); else tap(cursor); draw(); return true; }
        const act = { z: 'undo', u: 'undo', undo: 'undo', h: 'hint', s: 'shuffle', n: 'fresh' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => {});
    const P = K.prefs(ID, { lay: '', dim: 0, nums: 0, game: null });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false), stuckEl = F.q('.mj-stuck');
    let G = null, Lay = null;                          // G: the kept game + { gone, faces, over }; Lay: its layout
    let sel = -1, cursor = -1, hint = null, tw = 0, th = 0, dep = 0, ox = 0, oy = 0, order2 = [];
    let fly = [], shakes = {}, lift = {}, fade = {}, born = {}, flash2 = 0, running = null, solving = null;
    const cache = new Map();

    // ---- a game
    const newSeed = () => String(Date.now() % 1e9) + K.uid().slice(0, 3);
    function setUp(g) {
      running = null;                                  // the clock of the game before is not this one's
      G = Object.assign(g, replay(g)); Lay = layout(g.id);
      G.over = !left(G.gone);
      sel = -1; hint = null; cursor = -1; fly = []; shakes = {}; lift = {}; fade = {}; born = {}; stopSolve();
      F.unsheet(); layoutBoard(); hud(); checkStuck(); clockGo();
      if (!D.state.L[g.id] || !D.state.L[g.id].p) F.coach('Tap two free tiles that match'); else F.coach.done();
    }
    function start(id, seed, day) {
      const d = deal(id, seed);
      if (!day) P.set('lay', id);
      const was = G && G.h.length && !G.over ? keep() : null;
      setUp({ id, seed: String(seed), day: day || '', f0: d.faces, h: [], t: 0 }); save();
      if (was) F.snack(day ? 'Daily deal' : 'New deal', 'Undo', () => { setUp(cleanGame(was)); save(); });
    }
    const startDaily = () => { const x = dailyOf(today); start(x.id, x.seed, today); };
    const keep = () => ({ id: G.id, seed: G.seed, day: G.day, f0: G.f0, h: G.h.map(m => m.slice()), t: elapsed() });
    function save() { if (G) P.set('game', G.over ? null : keep()); }
    function count() {                                 // played: from the first pair on
      if (G.h.length !== 1 || G.counted) return;
      G.counted = 1;
      const s = D.state.L[G.id] || (D.state.L[G.id] = { p: 0, w: 0, b: 0 }); s.p++; D.save();
    }

    // ---- the clock runs while the game is played and to be seen
    function elapsed() { return G ? G.t + (running ? performance.now() - running : 0) : 0; }
    function clockGo() { if (!running && G && !G.over && G.h.length && !F.paused && !F.busy) running = performance.now(); }
    function clockStop() { if (running) { G.t = elapsed(); running = null; } }
    F.every(() => { if (running) F.q('[data-v="time"]').textContent = K.clock(elapsed()); }, 500);

    // ---- what the player does
    function tap(i) {
      if (!G || G.over || i < 0) return;
      F.coach.done(); hint = null; stopSolve();
      if (!free(Lay, G.gone, i)) { F.play('bad'); shakes[i] = 0.26; F.buzz(4); L.start(); return; }
      if (sel === i) { select(-1); return; }
      if (sel >= 0 && match(G.faces[sel], G.faces[i])) { take(sel, i); return; }
      select(i);
    }
    function select(i) { sel = i; if (i >= 0) { F.play('pick'); F.buzz(6); } L.start(); draw(); }
    function take(a, b) {
      const pa = spot(a), pb = spot(b);
      fly.push({ a, b, pa, pb, fa: G.faces[a], fb: G.faces[b], t: 0, za: Lay.pos[a].z, zb: Lay.pos[b].z, la: lift[a] || 0, lb: lift[b] || 0 });
      G.gone[a] = G.gone[b] = 1; G.h.push([a, b]); sel = -1; lift[a] = lift[b] = 0;
      F.play('pop', { up: Math.min(10, G.h.length % 12) }); F.buzz(10); count(); clockGo();
      const n = left(G.gone);
      F.say(faceName(G.faces[a]) + ' taken. ' + K.plural(n / 2, 'pair') + ' left');
      if (!n) { G.over = true; clockStop(); P.set('game', null); F.later(won, K.still() ? 120 : 520); }
      hud(); save(); checkStuck(); L.start();
    }
    const acts = {
      undo() {
        if (!G || !G.h.length || G.over) return;
        finishFly(); stopSolve(); const m = G.h.pop();
        if (m.length === 2) { G.gone[m[0]] = G.gone[m[1]] = 0; born[m[0]] = born[m[1]] = 0.2; }
        else { const at = replay(G); G.faces = at.faces; flash2 = 0.25; }
        sel = -1; hint = null; F.play('slide'); hud(); save(); checkStuck(); L.start();
      },
      hint() {
        if (!G || G.over) return;
        if (!pairs(Lay, G.gone, G.faces).length) { checkStuck(); return; }
        stopSolve(); finishFly();
        // look ahead in slices; the first pair of a way to the end is the hint
        const gen = solver(Lay, G.gone, G.faces, 250, G.h.length), t0 = performance.now();
        solving = F.every(() => {
          const until = performance.now() + 8; let s;
          do s = gen.next(); while (!s.done && performance.now() < until);
          if (!s.done && performance.now() - t0 < 2500) return;
          stopSolve();
          const way = s.done && s.value.way;
          if (way && way.length) showHint(way[0]);
          else { const ps = pairs(Lay, G.gone, G.faces); if (ps.length) showHint(ps[0]); F.flash('This may not work out — try Undo'); }
        }, 16);
      },
      shuffle() {
        if (!G || G.over) return;
        finishFly(); stopSolve();
        const s = shuffle(Lay, G.gone, G.faces, G.seed + ':' + G.h.length);
        if (!s) { F.flash('Shuffling can’t help here — undo a few moves'); return; }
        G.faces = s.faces; G.h.push(s.faces.slice()); sel = -1; hint = null; flash2 = 0.32; clockGo();
        F.play('slide'); F.say('Shuffled'); hud(); save(); checkStuck(); L.start();
      },
      fresh() { start(G.id, newSeed(), ''); },
      again() {
        if (!G || !G.h.length) return;
        const was = keep();
        setUp({ id: G.id, seed: G.seed, day: G.day, f0: G.f0, h: [], t: 0 }); save();
        F.snack('Started again', 'Undo', () => { setUp(cleanGame(was)); save(); });
      }
    };
    F.acts(acts);
    function showHint(p) { hint = { p, t: 0 }; sel = -1; F.play('tap'); F.say('Try ' + faceName(G.faces[p[0]])); L.start(); }
    function stopSolve() { if (solving) { F.stop(solving); solving = null; } }

    // no pair left: a shuffle (or, if even that can't help, going back) right on the board
    function checkStuck() {
      const stuck = G && !G.over && !pairs(Lay, G.gone, G.faces).length;
      stuckEl.hidden = !stuck;
      if (!stuck) return;
      const can = !!order(Lay, G.gone, K.rng(G.seed + G.h.length), 120);
      let back = 0;
      if (!can) { const h = G.h; for (let k = h.length - 1; k >= 0; k--) { back++; const was = replay({ id: G.id, f0: G.f0, h: h.slice(0, k) }); if (h[k].length === 2 && order(Lay, was.gone, K.rng('b' + k), 120)) break; } }
      stuckEl.innerHTML = can
        ? `<b>No pairs left</b><button class="ck-b go" data-act="shuffle">${K.icon('shuffle')}Shuffle</button>`
        : `<b>No way on from here</b><button class="ck-b go" data-do="back">${K.icon('undo')}Undo ${K.plural(back, 'move')}</button>`;
      const b = stuckEl.querySelector('[data-do="back"]');
      if (b) b.onclick = () => { for (let k = 0; k < back; k++) acts.undo(); };
      F.say(can ? 'No pairs left. Shuffle?' : 'No way on from here');
      F.play('bad');
    }

    function won() {
      if (!G || !G.over) return;
      const t = G.t, s = D.state.L[G.id] || (D.state.L[G.id] = { p: 1, w: 0, b: 0 }), better = !s.b || t < s.b;
      s.w++; if (better) s.b = t;
      const rows = [['Time', K.clock(t), better && s.w > 1], ['Best', K.clock(s.b)]];
      if (G.day) { const was = D.state.d[G.day]; if (!was || t < was) D.state.d[G.day] = t; K.daily(ID, K.clock(D.state.d[G.day]), { day: G.day }); rows[1] = ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]; }
      D.save(); F.play('win');
      F.result({ title: G.day ? 'Daily deal cleared' : layout(G.id).name + ' cleared', rows, party: true, buttons: [
        { label: 'Layouts', icon: 'layers', run: () => { F.later(picker, 30); } },
        { label: 'New deal', go: true, icon: 'refresh', run: () => start(G.day ? P.lay || G.id : G.id, newSeed()) }] });
    }

    // ---- the picker: every layout, small, with its best time
    function picker() {
      const s = F.sheet({ title: 'Layouts', full: F.touch, html: '<div class="mj-lays">' + LAYOUTS.map(x => {
        const st = D.state.L[x.id];
        return `<button class="mj-lay" data-id="${x.id}"${G && G.id === x.id ? ' aria-current="true"' : ''}><canvas aria-hidden="true"></canvas><b>${K.esc(x.name)}</b><span>${layout(x.id).n} tiles · ${st && st.b ? 'best ' + K.clock(st.b) : st && st.p ? K.plural(st.p, 'game') : 'new'}</span></button>`;
      }).join('') + '</div>' });
      const col = K.colors();
      s.qa('.mj-lay').forEach(b => {
        const lay = layout(b.dataset.id), c = b.querySelector('canvas'), W = 96, H = 72, k = Math.min(3, window.devicePixelRatio || 1);
        c.width = W * k; c.height = H * k; c.style.width = W + 'px'; c.style.height = H + 'px';
        const g = c.getContext('2d'); g.scale(k, k);
        const u = Math.min((W - 8) / (lay.w / 2), (H - 8) / (lay.h / 2 * 1.3)), vu = u * 1.3, x0 = (W - u * lay.w / 2) / 2, y0 = (H - vu * lay.h / 2) / 2, dz = Math.max(1, u * 0.12);
        lay.pos.forEach(p => {
          const x = x0 + p.x * u / 2 - p.z * dz, y = y0 + p.y * vu / 2 - p.z * dz;
          g.fillStyle = K.mix(col.accent, '#000000', 0.35); g.fillRect(x + dz, y + dz, u, vu);
          g.fillStyle = K.mix('#f6f0de', col.accent, 0.08 + p.z * 0.12); g.fillRect(x, y, u - 0.6, vu - 0.6);
        });
      });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; s.close(); start(b.dataset.id, newSeed()); });
    }

    function hud() {
      if (!G) return;
      F.q('[data-k="what"]').textContent = G.day ? 'Daily' : 'Layout';
      F.q('[data-v="what"]').textContent = G.day ? layout(G.id).name + ' · ' + new Date(G.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : Lay.name;
      const n = left(G.gone), open2 = G.over ? 0 : pairs(Lay, G.gone, G.faces).length;
      F.q('[data-v="left"]').innerHTML = n / 2 + (G.over ? '' : '<em>' + open2 + ' open</em>');
      F.q('[data-v="time"]').textContent = K.clock(elapsed());
      F.q('[data-act="undo"]').disabled = !G.h.length || G.over;
      F.q('[data-act="hint"]').disabled = G.over;
      F.q('[data-act="shuffle"]').disabled = G.over;
      C.el.setAttribute('aria-label', 'Mahjong board, ' + K.plural(n / 2, 'pair') + ' left, ' + K.plural(open2, 'pair') + ' that can be taken');
    }

    // ---- where the tiles stand: as large as the stage allows
    function layoutBoard() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const cols = Lay.w / 2, rows = Lay.h / 2, depth = 0.13 * (Lay.top + 0.6);
      tw = Math.floor(Math.min(w / (cols + depth), h / (rows * 1.3 + depth), 72));
      th = Math.round(tw * 1.3); dep = Math.max(3, Math.round(tw * 0.13));
      const bw = cols * tw + dep * (Lay.top + 0.6), bh = rows * th + dep * (Lay.top + 0.6);
      ox = Math.round((w - bw) / 2 + dep * (Lay.top - 0.4)); oy = Math.round((h - bh) / 2 + dep * (Lay.top - 0.4));
      order2 = Lay.pos.map((p, i) => i);            // drawing order: built in, by layer, then from the top left
      cache.clear(); draw();
    }
    const spot = i => { const p = Lay.pos[i]; return { x: ox + p.x * tw / 2 - p.z * dep, y: oy + p.y * th / 2 - p.z * dep }; };
    function at(x, y) {
      for (let k = order2.length - 1; k >= 0; k--) { const i = order2[k]; if (G.gone[i]) continue; const s = spot(i); if (x >= s.x && x < s.x + tw && y >= s.y && y < s.y + th) return i; }
      return -1;
    }
    // the keyboard walks over the free tiles
    function near(i, k) {
      const fr = frees(Lay, G.gone);
      if (!fr.length) return -1;
      const c = j => { const s = spot(j); return [s.x + tw / 2, s.y + th / 2]; };
      if (i < 0 || G.gone[i]) return fr.slice().sort((a, b) => c(a)[1] - c(b)[1] || c(a)[0] - c(b)[0])[0];
      const [x, y] = c(i), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      let best = i, bd = 1e9;
      fr.forEach(j => { if (j === i) return; const [a, b] = c(j), dx = a - x, dy = b - y, along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0]); if (along <= 2) return; const s = along + across * 2.2; if (s < bd) { bd = s; best = j; } });
      return best;
    }
    F.off(K.drag(C.el, {
      down(p) { p.i = at(p.x, p.y); if (!F.touch && document.activeElement !== F.root) F.root.focus({ preventScroll: true }); return true; },   // the keys go to the board again
      up(p) { cursor = -1; const j = at(p.x, p.y); if (!p.moved || j === p.i) { if (j >= 0) tap(j); else if (sel >= 0) select(-1); } },
      cancel() {}
    }));

    // ---- tiles, drawn once per face and size
    // z: its layer; lower layers are a little darker, so that the heights can be read
    function tile(f, z) {
      const col = K.colors(), deep = Lay.top > 1 ? (Lay.top - 1 - z) / (Lay.top - 1) : 0, key = f + ':' + z + ':' + tw + ':' + col.dark + ':' + P.nums + ':' + col.accent;
      let c = cache.get(key);
      if (c) return c;
      const k = Math.min(3, window.devicePixelRatio || 1), W = tw + dep + 2, H = th + dep + 2;
      c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k);
      const g = c.getContext('2d'); g.scale(k, k);
      const r = Math.max(3, tw * 0.13), face = K.mix(col.dark ? '#ebe4d2' : '#fffcf3', '#9c8a66', deep * (col.dark ? 0.3 : 0.24)), side = col.dark ? '#bdb39b' : '#e3d8bd';
      // the back and the side: the thickness of the tile
      g.fillStyle = K.mix(col.accent, '#0b1f1a', col.dark ? 0.45 : 0.3); K.rr(g, dep, dep, tw, th, r); g.fill();
      g.fillStyle = side; K.rr(g, dep * 0.5, dep * 0.5, tw, th, r); g.fill();
      const gr = g.createLinearGradient(0, 0, tw, th); gr.addColorStop(0, K.mix(col.dark ? '#f6f0e1' : '#ffffff', face, deep * 0.7)); gr.addColorStop(1, face);
      g.fillStyle = gr; K.rr(g, 0, 0, tw, th, r); g.fill();
      g.strokeStyle = col.dark ? 'rgba(60,48,30,.55)' : 'rgba(120,100,60,.45)'; g.lineWidth = 1; K.rr(g, 0.5, 0.5, tw - 1, th - 1, r); g.stroke();
      g.save(); const s = tw / 60 * 0.9; g.translate(tw * 0.05, th * 0.05); g.scale(s, s); art(g, f, face); g.restore();
      if (P.nums) {
        const z = Math.max(9, Math.round(tw * 0.25)); g.font = '800 ' + z + 'px ' + col.font; g.textBaseline = 'top';
        const t = INDEX(f), w = g.measureText(t).width;
        g.fillStyle = face; K.rr(g, 1.5, 1.5, w + 4, z + 2, 3); g.fill();
        g.fillStyle = INDEX_INK(f); g.fillText(t, 3.5, 2.5);
      }
      cache.set(key, c);
      return c;
    }

    // ---- moving pictures
    function finishFly() { fly = []; }
    const ease = k => 1 - Math.pow(1 - k, 3);
    function step(dt) {
      let busy = false;
      const want = i => (i === sel ? 1 : 0);
      Object.keys(lift).concat(sel >= 0 ? [String(sel)] : []).forEach(i => { const w = want(+i), now = lift[i] || 0; if (Math.abs(w - now) > 0.02 && !K.still()) { lift[i] = now + (w - now) * Math.min(1, dt * 22); busy = true; } else lift[i] = w; });
      fly = fly.filter(f => { f.t += dt; if (f.t < 0.42 && !K.still()) { busy = true; return true; } return false; });
      [shakes, born].forEach(o => Object.keys(o).forEach(i => { o[i] -= dt; if (o[i] <= 0 || K.still()) delete o[i]; else busy = true; }));
      if (flash2 > 0) { flash2 -= dt; busy = true; }
      if (hint) { hint.t += dt; busy = true; if (hint.t > 3.2 || G.gone[hint.p[0]] || G.gone[hint.p[1]]) { hint = null; busy = false; } }
      draw();
      if (!busy) L.stop();
    }
    F.onTheme(() => { cache.clear(); draw(); });
    function draw() {
      if (!G || !tw) return;
      const g = C.clear(), col = K.colors(), now = performance.now(), dimOn = !!P.dim, fr = new Set(frees(Lay, G.gone));
      let z = -1;
      for (const i of order2) {
        if (G.gone[i]) continue;
        const p = Lay.pos[i];
        if (p.z !== z) {                                  // a new layer: its shadow falls on the one below
          z = p.z;
          if (z > 0) { g.fillStyle = col.dark ? 'rgba(0,0,0,.5)' : 'rgba(40,30,10,.26)'; Lay.pos.forEach((q, j) => { if (q.z !== z || G.gone[j]) return; const s = spot(j); K.rr(g, s.x + dep * 0.9, s.y + dep * 1.1, tw + dep * 0.6, th + dep * 0.5, tw * 0.15); g.fill(); }); }
        }
        const s = spot(i), up = (lift[i] || 0) * dep * 1.2, sx = s.x + (shakes[i] ? Math.sin(shakes[i] * 70) * 2.5 : 0), sy = s.y - up;
        if (born[i]) g.globalAlpha = 1 - born[i] / 0.2;
        if (up > 0.5) { g.fillStyle = 'rgba(0,0,0,.22)'; K.rr(g, s.x + dep, s.y + dep, tw, th, tw * 0.13); g.fill(); }
        g.drawImage(tile(G.faces[i], p.z), sx, sy, tw + dep + 2, th + dep + 2);
        if (flash2 > 0) { g.fillStyle = K.alpha(col.accent, Math.min(0.5, flash2 * 1.6)); K.rr(g, sx, sy, tw, th, tw * 0.13); g.fill(); }
        if (dimOn && !fr.has(i)) { g.fillStyle = col.dark ? 'rgba(20,16,10,.42)' : 'rgba(60,50,30,.3)'; K.rr(g, sx, sy, tw + 0.5, th + 0.5, tw * 0.13); g.fill(); }
        const hot = i === sel, hinted = hint && (i === hint.p[0] || i === hint.p[1]);
        if (hot || hinted || i === cursor) {
          const beat = hinted && !K.still() ? 0.55 + 0.45 * Math.sin(now / 140) : 1;
          if (hot || hinted) { g.fillStyle = K.alpha(col.accent, hot ? 0.18 : 0.22 * beat); K.rr(g, sx, sy, tw, th, tw * 0.13); g.fill(); }
          g.strokeStyle = K.alpha(col.accent, beat); g.lineWidth = hot || hinted ? 3 : 2; g.setLineDash(i === cursor && !hot && !hinted ? [5, 3] : []);
          K.rr(g, sx + 1.5, sy + 1.5, tw - 3, th - 3, tw * 0.12); g.stroke(); g.setLineDash([]);
        }
        g.globalAlpha = 1;
      }
      // a pair that was taken: up, together, gone
      fly.forEach(f => {
        const k = Math.min(1, f.t / 0.42), meet = ease(Math.min(1, k / 0.6)), mx = (f.pa.x + f.pb.x) / 2, my = (f.pa.y + f.pb.y) / 2 - dep * 2, gap = tw * 0.52;
        [[f.pa, f.fa, -1], [f.pb, f.fb, 1]].forEach(([p, face, side]) => {
          const tx = mx + side * gap * (f.pa.x <= f.pb.x ? 1 : -1) - tw / 2, x = p.x + (tx - p.x) * meet, y = p.y - dep * 1.2 + (my - p.y) * meet;
          g.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
          const sc = 1 + 0.08 * Math.sin(Math.min(1, k) * Math.PI);
          g.save(); g.translate(x + tw / 2, y + th / 2); g.scale(sc, sc); g.drawImage(tile(face, Lay.top - 1), -tw / 2, -th / 2, tw + dep + 2, th + dep + 2); g.restore();
        });
        g.globalAlpha = 1;
      });
    }

    F.peek = () => ({ G, sel, hint, stuck: !stuckEl.hidden, tw, th, busy: fly.length, at: i => { const r = C.el.getBoundingClientRect(), s = spot(i); return [r.left + s.x + tw / 2, r.top + s.y + th / 2]; } });   // for tests

    // ---- go on where it was left
    const was = cleanGame(P.game);
    if (was && (!was.day || was.day === today)) setUp(was);
    else { const wide = F.w > F.h * 1.2; start(P.lay && ids.includes(P.lay) ? P.lay : wide ? 'turtle' : 'pyramid', newSeed()); }
  }

  Cade.registerWidget({
    name: 'Mahjong Solitaire',
    description: 'Take away pairs of free tiles until the board is clear — every deal can be won, eleven layouts and a daily',
    icon: '🀄',
    tags: 'game,puzzle,mahjong,tiles,solitaire,shanghai,pairs,match,layouts,turtle,relax,daily',
    open
  });
})();
