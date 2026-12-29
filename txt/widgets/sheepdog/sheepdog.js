/* Sheepdog: one dog, a flock that flows like water, three painted sheep and a gate.
 * The dog runs to the finger; lift it and the dog lies down; a quick tap barks there.
 * The rules, the fields and the robot that wins them run without a page: node txt/widgets/sheepdog/sheepdog.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const FW = 20, FH = 30, DT = 1 / 60, PI = Math.PI;
  const hyp = (x, y) => Math.sqrt(x * x + y * y), clamp = K.clamp;
  const DOG_V = 11, DOG_A = 46, ZONE = 6, BARK_R = 6.5;
  const DIFF = {
    calm: { zone: 0.85, nerve: 0.6, cool: 1.4, time: 1.3, wolf: 0.8 },
    normal: { zone: 1, nerve: 1, cool: 1, time: 1, wolf: 1 },
    wild: { zone: 1.12, nerve: 1.45, cool: 0.8, time: 0.85, wolf: 1.2 }
  };

  // =========================================================================
  // The fields. Meters: x 0 … 20 to the right, y 0 … 30 down. gates: [side, at, width, mark, swing [open s, shut s]]
  // flock: [x, y, spread, marked (1 red, 2 blue: a list), plain, kind of the first]; lambs: [[x, y, mark]] a marked ewe and her lamb
  // =========================================================================
  const FIELDS = [
    { n: 'First Gate', par: 20, gates: [['n', 10, 5.5]], flock: [[10, 13, 1.4, [1, 1, 1]]], dog: [10, 26] },
    { n: 'Hangers-on', par: 26, gates: [['n', 10, 5]], flock: [[8, 17, 2.6, [1, 1, 1], 4]], dog: [15, 27] },
    { n: 'Side Gate', par: 30, gates: [['e', 7, 5]], flock: [[7, 20, 2.4, [1, 1, 1], 3]], dog: [4, 28], via: [[12, 9]] },
    { n: 'The Pond', par: 36, gates: [['n', 10, 5]], ponds: [[10, 13, 3.6]], flock: [[11, 23, 2, [1, 1, 1], 3]], dog: [10, 28], via: [[4.5, 13], [8, 3]] },
    { n: 'Far Apart', par: 46, gates: [['n', 10, 5]], flock: [[15, 10, 0.4, [1]], [7, 19, 1.4, [1, 1], 2]], dog: [10, 28] },
    { n: 'The Bridge', par: 30, gates: [['n', 10, 5]], stream: { y: 15, w: 3, br: [[10, 3.4]] }, flock: [[8, 23, 2.4, [1, 1, 1], 4]], dog: [12, 28], via: [[10, 19], [10, 11]] },
    { n: 'Red and Blue', par: 56, gates: [['n', 5, 4.5, 1], ['n', 15, 4.5, 2]], fences: [[10, 0, 10, 9]], flock: [[6, 19, 1.2, [1, 1]], [14, 19, 1.2, [2, 2]]], dog: [10, 28], vias: { 1: [[5, 6]], 2: [[10, 11], [15, 6]] } },
    { n: 'Mother and Lamb', par: 30, gates: [['n', 10, 5]], lambs: [[13, 21, 1]], flock: [[8, 19, 1.5, [1, 1], 2]], dog: [10, 28] },
    { n: 'Mud', par: 30, gates: [['n', 10, 5]], mud: [[10, 15, 4.5]], flock: [[10, 24, 2, [1, 1, 1], 3]], dog: [10, 28.5], via: [[4, 15], [8, 4]] },
    { n: 'Geese', par: 28, gates: [['w', 6, 5]], geese: [15, 8, 4], flock: [[12, 22, 2, [1, 1, 1], 3]], dog: [16, 28], via: [[6, 12]] },
    { n: 'The Ram', par: 24, gates: [['n', 10, 5]], flock: [[10, 18, 2, [1, 1, 1], 3, 'ram']], dog: [10, 28] },
    { n: 'Black Sheep', par: 48, gates: [['n', 10, 5]], flock: [[14, 15, 1.4, [1, 1]], [4, 24, 0.3, [1], 0, 'black']], dog: [10, 28] },
    { n: 'Swinging Gate', par: 34, gates: [['n', 10, 4.5, 0, [3.5, 3]]], flock: [[10, 20, 2, [1, 1, 1], 3]], dog: [10, 28] },
    { n: 'The Lane', par: 28, gates: [['n', 10, 5]], road: { y: 15, every: 8, v: 5 }, flock: [[10, 23, 2, [1, 1, 1], 3]], dog: [10, 28.5] },
    { n: 'Ice', par: 26, gates: [['n', 10, 5]], ice: [[10, 13, 5.5]], flock: [[10, 23, 2, [1, 1, 1], 3]], dog: [10, 28.5] },
    { n: 'Fog', par: 36, fog: true, gates: [['n', 15, 5]], flock: [[6, 20, 2.4, [1, 1, 1], 4]], dog: [10, 28] },
    { n: 'Night', par: 30, night: true, wolf: [20, 6, 9], gates: [['n', 10, 5]], flock: [[10, 21, 2.4, [1, 1, 1], 5]], dog: [10, 28.5] },
    { n: 'Two Ponds', par: 60, gates: [['n', 10, 4.5]], ponds: [[6, 11, 3], [14.5, 18, 3]], flock: [[8, 25, 2, [1, 1, 1], 4]], dog: [14, 28.5], via: [[9.5, 17], [10, 6]] },
    { n: 'Zigzag', par: 64, gates: [['n', 4, 5]], fences: [[6, 20, 20, 20], [0, 11, 14, 11]], flock: [[14, 25, 2, [1, 1, 1], 3]], dog: [17, 28.5], via: [[3, 20], [7, 16], [17, 11], [12, 6]] },
    { n: 'Geese by the Bridge', par: 38, gates: [['n', 10, 5]], stream: { y: 15, w: 3, br: [[4, 3.4]] }, geese: [15, 8, 4], flock: [[11, 23, 2, [1, 1, 1], 3]], dog: [14, 28.5], via: [[4, 19], [4, 11], [8, 5]] },
    { n: 'Mixed Up', par: 56, gates: [['n', 4, 4.5, 1], ['n', 16, 4.5, 2]], fences: [[10, 0, 10, 8]], flock: [[10, 20, 2.4, [1, 2, 1, 2], 2]], dog: [10, 28.5], vias: { 1: [[7, 11], [4, 5]], 2: [[10, 11], [15, 5]] } },
    { n: 'Lamb in the Mud', par: 30, gates: [['n', 10, 5]], mud: [[5, 14, 3.5], [15, 12, 3.5]], lambs: [[12, 22, 1]], flock: [[8, 22, 1.5, [1, 1], 2]], dog: [10, 28.5], via: [[10, 13], [10, 5]] },
    { n: 'Two Rams', par: 34, gates: [['e', 8, 5]], flock: [[7, 20, 2, [1, 1], 2, 'ram'], [12, 22, 1, [1], 0, 'ram']], dog: [4, 28.5], via: [[13, 9]] },
    { n: 'Cart and Bridge', par: 32, gates: [['n', 14, 5]], stream: { y: 10, w: 3, br: [[14, 3.4]] }, road: { y: 18, every: 7, v: 5.5 }, flock: [[7, 24, 2, [1, 1, 1], 3]], dog: [4, 28.5], via: [[11, 18], [14, 13], [14, 5]] },
    { n: 'Narrow Way', par: 60, gates: [['n', 10, 3.6]], fences: [[0, 10, 8.4, 10], [11.6, 10, 20, 10]], flock: [[10, 22, 2.4, [1, 1, 1], 5]], dog: [10, 28.5], via: [[10, 13], [10, 5]] },
    { n: 'Ice Bridge', par: 28, gates: [['n', 10, 5]], stream: { y: 14, w: 3, br: [[10, 3.2]] }, ice: [[10, 19, 4], [10, 9, 4]], flock: [[10, 25, 2, [1, 1, 1], 3]], dog: [10, 28.5], via: [[10, 17.5], [10, 10]] },
    { n: 'Fog Pond', par: 32, fog: true, gates: [['n', 10, 5]], ponds: [[10, 14, 3.6]], flock: [[10, 24, 2, [1, 1, 1], 4]], dog: [10, 28.5], via: [[15.5, 14], [12, 3]] },
    { n: 'Black Sheep, Wide Field', par: 36, gates: [['w', 8, 5]], flock: [[16, 8, 0.3, [1], 0, 'black'], [14, 24, 1.4, [1, 1], 3]], dog: [10, 28.5], via: [[6, 12]] },
    { n: 'Quick Gate', par: 26, gates: [['e', 10, 4.5, 0, [2.2, 2.6]]], flock: [[8, 22, 2, [1, 1, 1], 3]], dog: [3, 28.5], via: [[13, 12]] },
    { n: 'Night Bridge', par: 76, night: true, wolf: [0, 4, 12], gates: [['n', 10, 5]], stream: { y: 14, w: 3, br: [[15, 3.4]] }, flock: [[8, 23, 2, [1, 1, 1], 4]], dog: [10, 28.5], via: [[15, 18], [15, 10], [11, 5]] },
    { n: 'Muddy Lane', par: 50, gates: [['n', 10, 5]], road: { y: 13, every: 7, v: 5 }, mud: [[10, 20, 3.5], [16, 7, 3]], flock: [[10, 26, 1.6, [1, 1, 1], 3]], dog: [16, 28.5], via: [[5, 20], [8, 12], [9, 5]] },
    { n: 'Long Way Round', par: 54, gates: [['n', 5, 4.5]], fences: [[0, 14, 15, 14]], ponds: [[15, 23, 2.2]], flock: [[6, 22, 2, [1, 1, 1], 3]], dog: [3, 28.5], via: [[17.5, 17], [17.5, 11], [10, 7], [5, 4]] },
    { n: 'Sort by the Bridge', par: 122, gates: [['n', 4, 4.5, 1], ['n', 16, 4.5, 2]], fences: [[10, 0, 10, 8]], stream: { y: 15, w: 3, br: [[10, 3.4]] }, flock: [[10, 23, 2.2, [1, 2, 1, 2], 2]], dog: [10, 28.5], vias: { 1: [[10, 18], [10, 11], [5, 6]], 2: [[10, 18], [10, 11], [15, 6]] } },
    { n: 'Two Lambs', par: 42, gates: [['n', 10, 5]], lambs: [[5, 20, 1], [15, 22, 1]], flock: [[10, 24, 1.2, [1], 2]], dog: [10, 28.5] },
    { n: 'Ram at the Gate', par: 28, gates: [['n', 10, 4.5]], flock: [[10, 8, 0.3, [], 1, 'ram'], [9, 21, 2, [1, 1, 1], 3]], dog: [10, 28.5] },
    { n: 'Wolf and Lambs', par: 42, night: true, wolf: [20, 10, 12], gates: [['n', 10, 5]], lambs: [[7, 21, 1], [13, 22, 1]], flock: [[10, 24, 1.5, [1], 3]], dog: [10, 28.5] },
    { n: 'Sort on Ice', par: 56, gates: [['n', 4, 4.5, 1], ['n', 16, 4.5, 2]], fences: [[10, 0, 10, 8]], ice: [[10, 15, 5]], flock: [[10, 24, 2, [1, 2, 2, 1], 2]], dog: [10, 28.5], vias: { 1: [[7, 11], [4, 5]], 2: [[10, 11], [15, 5]] } },
    { n: 'Geese in the Fog', par: 32, fog: true, gates: [['n', 6, 5]], geese: [12, 10, 4], flock: [[12, 24, 2, [1, 1, 1], 3]], dog: [16, 28.5], via: [[5, 16], [6, 6]] },
    { n: 'The Gauntlet', par: 28, gates: [['n', 10, 4.5, 0, [3, 2.5]]], road: { y: 19, every: 6.5, v: 6 }, geese: [17, 8, 3], mud: [[4, 10, 3]], flock: [[10, 25, 2, [1, 1, 1], 3]], dog: [10, 28.5], via: [[10, 15], [10, 6]] },
    { n: 'Night Sort', par: 84, night: true, wolf: [20, 14, 14], gates: [['n', 4, 4.5, 1], ['n', 16, 4.5, 2]], fences: [[10, 0, 10, 8]], flock: [[10, 22, 2.2, [1, 2, 1, 2], 3]], dog: [10, 28.5], vias: { 1: [[7, 11], [4, 5]], 2: [[10, 11], [15, 5]] } },
    { n: 'All of It', par: 58, fog: true, gates: [['n', 10, 4.5, 0, [3.5, 2.5]]], stream: { y: 10, w: 3, br: [[6, 3.2]] }, geese: [16, 16, 3], lambs: [[12, 24, 1]], flock: [[7, 24, 1.6, [1, 1], 3, 'ram']], dog: [10, 28.5], via: [[6, 17], [6, 13], [6, 7], [9, 4]] }
  ];
  FIELDS.forEach((f, i) => { f.id = String(i + 1).padStart(2, '0'); f.no = i + 1; });
  // what is new in a field: one short line (shown once, the first time)
  const NEWS = { '02': 'Plain sheep through the gate: a bonus', '04': 'Lift your finger: the dog lies down', '05': 'Quick tap: the dog barks there', '06': 'Only the bridge crosses the water', '07': 'Red to red, blue to blue', '08': 'The ewe won’t leave without her lamb', '09': 'Mud slows everyone', '10': 'Geese chase the dog. Bark at them', '11': 'The ram charges a dawdling dog', '12': 'The black sheep comes to a still dog', '13': 'Through while the gate is open', '14': 'Mind the cart', '15': 'On ice nobody stops', '16': 'Painted sheep ring their bells', '17': 'Keep the wolf off the stragglers' };

  // =========================================================================
  // Geometry
  // =========================================================================
  const NEAR = { x: 0, y: 0, d: 0 };
  function segNear(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    NEAR.x = ax + dx * t; NEAR.y = ay + dy * t; NEAR.d = hyp(px - NEAR.x, py - NEAR.y);
    return NEAR;
  }
  const SIDE = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

  function compile(def) {
    const L = { id: def.id || '', name: def.n || '', no: def.no || 0, par: def.par || 40, fog: !!def.fog, night: !!def.night, rush: !!def.rush,
      gates: [], walls: [], ponds: [], mud: [], ice: [], stream: null, road: null, geese: null, wolf: null, sheep: [], dog: { x: (def.dog || [10, 28])[0], y: (def.dog || [10, 28])[1] }, via: (def.via || []).map(p => ({ x: p[0], y: p[1] })), vias: def.vias ? { 1: def.vias[1].map(p => ({ x: p[0], y: p[1] })), 2: def.vias[2].map(p => ({ x: p[0], y: p[1] })) } : null, seed: def.seed || def.id || 'x' };
    (def.gates || []).forEach(g => {
      const s = g[0], at = g[1], w = g[2] || 5, n = SIDE[s];
      const G = { side: s, at, w, mark: g[3] || 0, swing: g[4] || null, nx: n[0], ny: n[1] };
      if (s === 'n' || s === 's') { const y = s === 'n' ? 0 : FH; G.ax = at - w / 2; G.bx = at + w / 2; G.ay = G.by = y; G.x = at; G.y = y; }
      else { const x = s === 'w' ? 0 : FW; G.ay = at - w / 2; G.by = at + w / 2; G.ax = G.bx = x; G.x = x; G.y = at; }
      G.inX = G.x - G.nx * 2.2; G.inY = G.y - G.ny * 2.2;
      L.gates.push(G);
    });
    // the border, open where the gates are
    {
      const side = (s, len, pt) => {
        const gaps = L.gates.filter(g => g.side === s).map(g => [g.at - g.w / 2, g.at + g.w / 2]).sort((a, b) => a[0] - b[0]);
        let from = 0;
        gaps.forEach(q => { if (q[0] > from) L.walls.push(pt(from).concat(pt(q[0]))); from = q[1]; });
        if (from < len) L.walls.push(pt(from).concat(pt(len)));
      };
      side('n', FW, v => [v, 0]); side('s', FW, v => [v, FH]); side('w', FH, v => [0, v]); side('e', FH, v => [FW, v]);
      L.walls.forEach(w => { w.k = 'hedge'; });
    }
    (def.fences || []).forEach(p => {
      const n = p.length, ends = [{ x: p[0], y: p[1], dx: p[0] - p[2], dy: p[1] - p[3] }, { x: p[n - 2], y: p[n - 1], dx: p[n - 2] - p[n - 4], dy: p[n - 1] - p[n - 3] }].map(e => { const q = hyp(e.dx, e.dy) || 1; return { x: e.x + e.dx / q * 1.3, y: e.y + e.dy / q * 1.3 }; });
      for (let i = 2; i < n; i += 2) { const w = [p[i - 2], p[i - 1], p[i], p[i + 1]]; w.k = 'fence'; w.ends = ends; L.walls.push(w); }
    });
    (def.ponds || []).forEach(c => L.ponds.push({ x: c[0], y: c[1], r: c[2] }));
    (def.mud || []).forEach(c => L.mud.push({ x: c[0], y: c[1], r: c[2] }));
    (def.ice || []).forEach(c => L.ice.push({ x: c[0], y: c[1], r: c[2] }));
    if (def.stream) L.stream = { y: def.stream.y, w: def.stream.w || 3, br: (def.stream.br || []).map(b => ({ x: b[0], w: b[1] || 3.2 })) };
    if (def.road) L.road = { y: def.road.y, w: 3, every: def.road.every || 8, v: def.road.v || 5 };
    if (def.geese) L.geese = { x: def.geese[0], y: def.geese[1], n: def.geese[2] || 4 };
    if (def.wolf) L.wolf = { x: def.wolf[0], y: def.wolf[1], delay: def.wolf[2] || 10 };
    // the sheep
    const r = K.rng('place:' + L.seed);
    const free = (x, y) => !L.sheep.some(s => hyp(s.x - x, s.y - y) < 1.15) && !L.ponds.some(c => hyp(c.x - x, c.y - y) < c.r + 0.8) && !(L.stream && Math.abs(y - L.stream.y) < L.stream.w / 2 + 0.8);
    const put = (x0, y0, rad, s) => {
      let x = x0, y = y0;
      for (let k = 0; k < 40; k++) { const a = r() * PI * 2, d = Math.sqrt(r()) * rad + k * 0.05; x = clamp(x0 + Math.cos(a) * d, 0.8, FW - 0.8); y = clamp(y0 + Math.sin(a) * d, 0.8, FH - 0.8); if (free(x, y)) break; }
      s.x = x; s.y = y; L.sheep.push(s); return s;
    };
    (def.lambs || []).forEach(q => { const m = put(q[0], q[1], 0.3, { kind: 'ewe', mark: q[2] || 0, mother: -1 }), i = L.sheep.length - 1; m.lamb = i + 1; put(q[0] + 1.2, q[1] + 0.6, 0.3, { kind: 'lamb', mark: 0, mother: i }); });
    (def.flock || []).forEach(g => {
      const marks = g[3] || [], plain = g[4] || 0, kind = g[5] || '';
      marks.concat(new Array(plain).fill(0)).forEach((m, i) => put(g[0], g[1], g[2], { kind: i === 0 && kind ? kind : 'ewe', mark: m, mother: -1 }));
    });
    return L;
  }

  // =========================================================================
  // A run of a field
  // =========================================================================
  function create(L, o) {
    o = o || {};
    const D = DIFF[o.diff] || DIFF.normal, r = K.rng('run:' + L.seed + ':' + (o.seed || ''));
    const W = { L, D, r, t: 0, clock: 0, started: false, dog: { x: L.dog.x, y: L.dog.y, vx: 0, vy: 0, hx: 0, hy: -1, lie: 1, stun: 0, spd: 0, leg: 0, barkT: -9, mud: 0 },
      sheep: [], geese: [], wolf: null, cart: null, ev: [], scatter: 0, bonus: 0, need: 0, got: 0, done: false, fail: '', gateO: L.gates.map(() => 1), chain: 0, chainT: -9, rush: L.rush ? { left: RUSH_T, grp: 0, shift: 0, shut: false, era: 0, gave: 0 } : null };
    L.sheep.forEach((s, i) => W.sheep.push(sheep(W, s.x, s.y, s.kind, s.mark, s.mother, s.lamb == null ? -1 : s.lamb, i)));
    W.need = W.sheep.filter(a => a.mark).length;
    W.geese = flockOfGeese(L, r);
    if (L.wolf) W.wolf = { x: L.wolf.x, y: L.wolf.y, vx: 0, vy: 0, hx: -1, hy: 0, mode: 'wait', t: L.wolf.delay / D.wolf, prey: -1, leg: 0, spd: 0 };
    if (L.road) W.cart = { x: -9, y: L.road.y, dir: 1, on: false, t: L.road.every * 0.5, leg: 0 };
    return W;
  }
  function flockOfGeese(L, r) {
    const o = [];
    if (L.geese) for (let i = 0; i < L.geese.n; i++) o.push({ x: L.geese.x + (r() - 0.5) * 3, y: L.geese.y + (r() - 0.5) * 2.4, vx: 0, vy: 0, hx: 1, hy: 0, mode: 'graze', t: r() * 2, leg: 0, wx: 0, wy: 0 });
    return o;
  }
  function sheep(W, x, y, kind, mark, mother, lamb, i) {
    const r = W.r, a = r() * PI * 2;
    return { i, x, y, px: x, py: y, vx: 0, vy: 0, hx: Math.cos(a), hy: Math.sin(a), kind, mark, mother, lamb, s: 0, P: 0, burst: 0, huff: 0, hop: 0, out: -1, outT: 0, gx: 0, gy: -1, taken: false, wt: r() * 3, wx: 0, wy: 0,
      size: kind === 'lamb' ? 0.72 : kind === 'ram' ? 1.36 : 1.06 + r() * 0.14, tone: r(), leg: r() * 6, temper: 0, charge: 0, nope: 0, bell: r() * 1.4, spd: 0, ring: false };
  }
  const live = a => a.out < 0 && !a.taken;
  const inC = (list, x, y, pad) => { for (let i = 0; i < list.length; i++) { const c = list[i]; if (hyp(x - c.x, y - c.y) < c.r + (pad || 0)) return c; } return null; };
  const inStream = (L, x, y) => !!L.stream && Math.abs(y - L.stream.y) < L.stream.w / 2 && !L.stream.br.some(b => Math.abs(x - b.x) < b.w / 2);

  // I: { go: { x, y } or null (the finger), bark: { x, y } or null }
  function step(W, I) {
    const L = W.L;
    W.ev.length = 0;
    if (W.done || W.fail) return W;
    I = I || {};
    if (!W.started && (I.go || I.bark || (L.rush && W.t > 3))) W.started = true;
    W.t += DT;
    if (W.started) W.clock += DT;
    // gates that swing
    L.gates.forEach((g, k) => {
      if (!g.swing) { if (L.rush) W.gateO[k] = clamp(W.gateO[k] + (W.rush.shut ? -1 : 1) * DT * 2.4, 0, 1); return; }
      const per = g.swing[0] + g.swing[1], ph = (W.t + per * 0.6) % per, want = ph < g.swing[0] ? 1 : 0;
      W.gateO[k] = clamp(W.gateO[k] + (want - W.gateO[k] > 0 ? 1 : -1) * DT * 2.2, 0, 1);
      if ((want === 1) !== (W.gateO[k] > 0.5) && Math.abs(W.gateO[k] - 0.5) < DT * 1.2) W.ev.push({ k: 'creak', g: k });
    });
    if (I.bark && W.t - W.dog.barkT > 0.45) bark(W, I.bark.x, I.bark.y);
    dogMove(W, I);
    if (W.cart) cartMove(W);
    if (W.geese.length) geeseMove(W);
    if (W.wolf) wolfMove(W);
    sheepMove(W);
    if (L.rush) rushRules(W);
    else if (W.got >= W.need && W.need > 0) { W.done = true; W.ev.push({ k: 'done' }); }
    return W;
  }

  function bark(W, x, y) {
    const d = W.dog;
    d.barkT = W.t; W.ev.push({ k: 'bark', x, y });
    W.sheep.forEach(a => {
      if (!live(a)) return;
      const dx = a.x - x, dy = a.y - y, q = hyp(dx, dy) || 0.1;
      if (q > BARK_R) return;
      const p = 1 - q / BARK_R, ram = a.kind === 'ram';
      a.vx += dx / q * (ram ? 2.6 : 5) * (0.5 + p); a.vy += dy / q * (ram ? 2.6 : 5) * (0.5 + p);
      a.s = Math.min(0.95, a.s + 0.45 * p * W.D.nerve * (ram ? 0.4 : 1)); a.hop = Math.max(a.hop, 0.35);
      a.charge = 0; a.temper = 0;
    });
    W.geese.forEach(g => { if (hyp(g.x - x, g.y - y) < BARK_R + 1.5) { g.mode = 'flee'; g.t = 2.6; const dx = g.x - x, dy = g.y - y, q = hyp(dx, dy) || 1; g.vx = dx / q * 6; g.vy = dy / q * 6; } });
    const w = W.wolf;
    if (w && (w.mode === 'stalk' || w.mode === 'run') && hyp(w.x - x, w.y - y) < BARK_R + 2) flee(W, w);
  }

  function terrain(L, x, y) { return inC(L.mud, x, y) ? 0.42 : 1; }
  const onIce = (L, x, y) => !!inC(L.ice, x, y);

  function dogMove(W, I) {
    const L = W.L, d = W.dog;
    let tx = 0, ty = 0, want = 0;
    if (d.stun > 0) { d.stun -= DT; d.vx *= 0.9; d.vy *= 0.9; }
    else if (I.go) {
      const dx = clamp(I.go.x, 0.4, FW - 0.4) - d.x, dy = clamp(I.go.y, 0.4, FH - 0.4) - d.y, q = hyp(dx, dy);
      d.lie = 0;
      if (q > 0.05) { tx = dx / q; ty = dy / q; want = Math.min(DOG_V, q * 4.2); }
    } else d.lie = Math.min(1, d.lie + DT * (d.spd < 1.5 ? 4 : 0));
    let mul = terrain(L, d.x, d.y);
    if (inStream(L, d.x, d.y)) mul *= 0.4;
    want *= mul;
    const ice = onIce(L, d.x, d.y), acc = (ice ? 9 : DOG_A) * DT;
    if (d.stun <= 0) {
      const dvx = tx * want - d.vx, dvy = ty * want - d.vy, dv = hyp(dvx, dvy);
      if (dv > acc) { d.vx += dvx / dv * acc; d.vy += dvy / dv * acc; } else { d.vx += dvx; d.vy += dvy; }
    }
    d.x += d.vx * DT; d.y += d.vy * DT;
    collide(W, d, 0.4, true);
    d.x = clamp(d.x, 0.4, FW - 0.4); d.y = clamp(d.y, 0.4, FH - 0.4);
    const sp = hyp(d.vx, d.vy);
    d.spd = sp; d.leg += sp * DT * 2.2;
    if (sp > 0.3) { const k = Math.min(1, DT * 12); d.hx += (d.vx / sp - d.hx) * k; d.hy += (d.vy / sp - d.hy) * k; const h = hyp(d.hx, d.hy) || 1; d.hx /= h; d.hy /= h; }
    d.mud = inC(L.mud, d.x, d.y) ? 1 : Math.max(0, d.mud - DT * 0.5);
  }

  // keep a body out of walls, ponds, water (sheep) and the shut gates
  function collide(W, b, rad, dog) {
    const L = W.L;
    for (let i = 0; i < L.walls.length; i++) {
      const w = L.walls[i], n = segNear(b.x, b.y, w[0], w[1], w[2], w[3]);
      if (n.d < rad) { const k = (rad - n.d) / (n.d || 0.01); b.x += (b.x - n.x) * k; b.y += (b.y - n.y) * k; const nx = (b.x - n.x), ny = (b.y - n.y), q = hyp(nx, ny) || 1, vn = (b.vx * nx + b.vy * ny) / q; if (vn < 0) { b.vx -= vn * nx / q; b.vy -= vn * ny / q; } }
    }
    L.gates.forEach((g, k) => {
      if (W.gateO[k] > 0.35) return;
      const n = segNear(b.x, b.y, g.ax, g.ay, g.bx, g.by);
      if (n.d < rad) { const k2 = (rad - n.d) / (n.d || 0.01); b.x += (b.x - n.x) * k2; b.y += (b.y - n.y) * k2; }
    });
    for (let i = 0; i < L.ponds.length; i++) {
      const c = L.ponds[i], dx = b.x - c.x, dy = b.y - c.y, q = hyp(dx, dy), m = c.r + rad;
      if (q < m && q > 0.001) { b.x = c.x + dx / q * m; b.y = c.y + dy / q * m; const vn = (b.vx * dx + b.vy * dy) / q; if (vn < 0) { b.vx -= vn * dx / q; b.vy -= vn * dy / q; } }
    }
    const s = L.stream;
    if (s && !dog) {
      const top = s.y - s.w / 2, bot = s.y + s.w / 2;
      if (b.y + rad > top && b.y - rad < bot) {
        const br = s.br.find(q => Math.abs(b.x - q.x) < q.w / 2);
        const wasIn = b.py + rad > top && b.py - rad < bot;
        if (br && (wasIn || Math.abs(b.x - br.x) < br.w / 2 - rad * 0.6)) b.x = clamp(b.x, br.x - br.w / 2 + rad, br.x + br.w / 2 - rad);
        else { b.y = b.py < s.y ? top - rad : bot + rad; b.vy = 0; }
      }
    }
  }

  // the sheep: away from the dog, toward each other; rushed, they burst
  function sheepMove(W) {
    const L = W.L, D = W.D, S = W.sheep, d = W.dog, n = S.length, r = W.r, w = W.wolf;
    const zone = ZONE * D.zone, dogSpd = d.spd;
    for (let i = 0; i < n; i++) {
      const a = S[i];
      a.px = a.x; a.py = a.y;
      if (a.taken) continue;
      if (a.out >= 0) { a.outT += DT; if (a.outT < 3) { a.x += a.gx * 1.6 * DT; a.y += a.gy * 1.6 * DT; a.leg += DT * 4; a.hx = a.gx; a.hy = a.gy; } continue; }
      a.hop = Math.max(0, a.hop - DT); a.huff = Math.max(0, a.huff - DT); a.nope = Math.max(0, a.nope - DT);
      // the dog
      let fx = 0, fy = 0, p = 0;
      const dx = a.x - d.x, dy = a.y - d.y, q = hyp(dx, dy) || 0.01;
      const black = a.kind === 'black', ram = a.kind === 'ram', lamb = a.kind === 'lamb';
      let R = zone * (d.lie > 0.5 ? 0.55 : 1) * (ram ? 0.8 : 1);
      if (black) {                              // contrary: walks up to a slow dog from afar, only a close one moves it
        if (dogSpd < 3.5 && q > 3.4 && q < 15) { fx -= dx / q * 0.7; fy -= dy / q * 0.7; p = 0.2; R = 0; }
        else R = Math.min(R, 3.4);
      }
      if (q < R) {
        p = 1 - q / R;
        fx += dx / q * p; fy += dy / q * p;
        const vc = Math.max(0, (d.vx * dx + d.vy * dy) / q), x = vc / 5;
        a.s += DT * p * (0.12 + x * x * 1.9) * D.nerve * (ram ? 0.35 : lamb ? 1.2 : 1) * (d.lie > 0.5 ? 0 : 1);
      }
      // pressed to a hedge it slides along it; in a corner it breaks out along the hedge the dog is not on
      if (p > 0) {
        const ex = a.x < 1.3 ? -1 : a.x > FW - 1.3 ? 1 : 0, ey = a.y < 1.3 ? -1 : a.y > FH - 1.3 ? 1 : 0;
        if (ex && ey) { if (Math.abs(dx) > Math.abs(dy)) { fx = 0; fy = -ey * p; } else { fx = -ex * p; fy = 0; } }
        else if (ex && fx * ex > 0) { fy += Math.sign(fy || dy || 1) * Math.abs(fx) * 0.6; fx = 0; }
        else if (ey && fy * ey > 0) { fx += Math.sign(fx || dx || 1) * Math.abs(fy) * 0.6; fy = 0; }
      }
      // the wolf
      if (w && (w.mode === 'stalk' || w.mode === 'run')) {
        const ex = a.x - w.x, ey = a.y - w.y, eq = hyp(ex, ey) || 0.01;
        if (eq < 8) { const pp = 1 - eq / 8; fx += ex / eq * pp * 1.6; fy += ey / eq * pp * 1.6; p = Math.max(p, pp); a.s += DT * pp * 0.5; }
      }
      // the ram: a dog that dawdles close by gets charged
      if (ram) {
        if (a.charge > 0) {
          a.charge -= DT; const cx = d.x - a.x, cy = d.y - a.y, cq = hyp(cx, cy) || 1;
          a.vx = cx / cq * 7.5; a.vy = cy / cq * 7.5;
          if (cq < 1.15) { a.charge = 0; a.temper = 0; if (d.stun <= 0) { d.stun = 0.7; d.vx = cx / cq * 9; d.vy = cy / cq * 9; d.lie = 0; W.ev.push({ k: 'butt', x: d.x, y: d.y }); } }
        } else if (q < 3.4 && dogSpd < 1.6) { a.temper += DT * 0.85 * D.nerve; if (a.temper > 1) { a.charge = 0.7; a.temper = 0; W.ev.push({ k: 'snort', i }); } }
        else a.temper = Math.max(0, a.temper - DT * 0.5);
      }
      // the others: center, room, the way they go
      let cx = 0, cy = 0, cn = 0, sx = 0, sy = 0, avx = 0, avy = 0, pp = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const b = S[j];
        if (!live(b)) continue;
        const ex = b.x - a.x, ey = b.y - a.y;
        if (ex > 6.5 || ex < -6.5 || ey > 6.5 || ey < -6.5) continue;
        const eq = hyp(ex, ey);
        if (eq < 6.5) { cx += b.x; cy += b.y; cn++; avx += b.vx; avy += b.vy; pp += b.P; }
        const room = (a.size + b.size) * 0.56;
        if (eq < room + 0.35 && eq > 0.001) { const k = (room + 0.35 - eq) / (room + 0.35); sx -= ex / eq * k; sy -= ey / eq * k; if (eq < room) { const push = (room - eq) * 0.5; a.x -= ex / eq * push; a.y -= ey / eq * push; } }
      }
      let P = p;
      if (cn) P = Math.max(P, 0.6 * pp / cn);
      a.P = p;
      // too much: it bursts away, hopping, and the next ones jump too
      if (a.s >= 1 && a.burst <= 0 && !ram) {
        const ang = Math.atan2(fy || dy, fx || dx) + (r() - 0.5) * 1.8;
        a.burst = 0.55; a.vx = Math.cos(ang) * 7; a.vy = Math.sin(ang) * 7; a.s = 0.5; a.huff = 2.6; a.hop = 0.55;
        W.scatter++; W.ev.push({ k: 'burst', i, x: a.x, y: a.y });
        for (let j = 0; j < n; j++) { const b = S[j]; if (b !== a && live(b) && hyp(b.x - a.x, b.y - a.y) < 2.6) b.s = Math.min(1, b.s + 0.3); }
      }
      let tx = 0, ty = 0, want = 0;
      if (a.burst > 0) { a.burst -= DT; }
      else if (a.charge > 0) { /* set above */ }
      else {
        if (cn) {
          cx /= cn; cy /= cn; avx /= cn; avy /= cn;
          const ex = cx - a.x, ey = cy - a.y, eq = hyp(ex, ey) || 1, fm = hyp(fx, fy), opp = fm > 0.02 ? (ex * fx + ey * fy) / (eq * fm) : 0;
          const wc = (0.14 + 0.9 * Math.min(1, P * 2.5)) * Math.min(1, eq / 2.5) * (opp < 0 ? 1 + 0.8 * opp : 1);   // not back toward the dog
          tx += ex / eq * wc; ty += ey / eq * wc;
          const av = hyp(avx, avy);
          if (av > 0.3) { const wa = 0.7 * Math.min(1, P * 2) * Math.min(1, av / 2); tx += avx / av * wa; ty += avy / av * wa; }
        }
        tx += fx * 2.6; ty += fy * 2.6;
        tx += sx * 1.5; ty += sy * 1.5;
        // lambs keep to their mothers; a mother waits for her lamb
        if (lamb && a.mother >= 0) {
          const m = S[a.mother], mx = m.out >= 0 ? L.gates[m.out].x + L.gates[m.out].nx * 2 - a.x : m.x - a.x, my = m.out >= 0 ? L.gates[m.out].y + L.gates[m.out].ny * 2 - a.y : m.y - a.y, mq = hyp(mx, my) || 1;
          if (mq > 1.3) { const k = Math.min(2.4, 0.5 + mq * 0.25); tx += mx / mq * k; ty += my / mq * k; }
        }
        if (a.lamb >= 0 && live(S[a.lamb])) { const l = S[a.lamb], lx = l.x - a.x, ly = l.y - a.y, lq = hyp(lx, ly) || 1; if (lq > 4) { const k = Math.min(1.4, (lq - 4) * 0.3); tx += lx / lq * k; ty += ly / lq * k; } }
        // water and the gate: off the banks, into the gap
        if (L.stream && !inStream(L, a.x, a.y)) {
          const s = L.stream, gy = a.y < s.y ? s.y - s.w / 2 : s.y + s.w / 2, gq = Math.abs(a.y - gy);
          if (gq < 2.5 && P > 0.05) {
            const br = s.br.reduce((m, b) => (!m || Math.abs(b.x - a.x) < Math.abs(m.x - a.x) ? b : m), null);
            if (br && Math.abs(br.x - a.x) > 0.3) { const k = Math.min(1, (2.5 - gq) / 1.5) * 1.1; tx += Math.sign(br.x - a.x) * k; }
          }
        }
        if (P > 0.04) L.gates.forEach((g, k) => {
          if (W.gateO[k] < 0.35) return;
          const ex = g.x - a.x, ey = g.y - a.y, eq = hyp(ex, ey), along = -(ex * g.nx + ey * g.ny);
          if (eq < 6.5 && along < 0 && (tx * g.nx + ty * g.ny) > -0.05) { const k2 = 0.9 * (1 - eq / 6.5) + 0.25; tx += ex / (eq || 1) * k2; ty += ey / (eq || 1) * k2; }
        });
        // grazing: a few slow steps now and then
        a.wt -= DT;
        if (a.wt <= 0) { a.wt = 1.5 + r() * 3.5; const m = r() < 0.5 ? 0 : 0.2 + r() * 0.3, ang = r() * PI * 2; a.wx = Math.cos(ang) * m; a.wy = Math.sin(ang) * m; }
        if (P < 0.05) {
          tx += a.wx; ty += a.wy;
        }
        const m = hyp(tx, ty);
        want = P > 0.02 || (black && p > 0) ? Math.min(1, 0.4 + m) * (0.6 + 4 * P + 2.4 * a.s * P) : Math.min(m, 0.4);
        if (black && p > 0 && P < 0.3) want = Math.min(m, 1) * 1.3;
        if (lamb) want = Math.min(4.2, want * 1.1 + (a.mother >= 0 && hyp(S[a.mother].x - a.x, S[a.mother].y - a.y) > 2 ? 1.2 : 0));
        if (m > 0.001) { tx /= m; ty /= m; }
      }
      want *= terrain(L, a.x, a.y);
      if (a.burst <= 0 && a.charge <= 0) {
        const ice = onIce(L, a.x, a.y), acc = (ice ? 0.9 : 2.6 + 3.5 * Math.min(1, P * 2)) * DT, dvx = tx * want - a.vx, dvy = ty * want - a.vy, dv = hyp(dvx, dvy);
        if (dv > acc) { a.vx += dvx / dv * acc; a.vy += dvy / dv * acc; } else { a.vx += dvx; a.vy += dvy; }
      } else if (a.burst > 0) { a.vx *= 0.985; a.vy *= 0.985; }
      a.x += a.vx * DT; a.y += a.vy * DT;
      // the dog's body pushes
      const ox = a.x - d.x, oy = a.y - d.y, oq = hyp(ox, oy), om = 0.42 * a.size + 0.45;
      if (oq < om && oq > 0.001 && a.charge <= 0) { a.x = d.x + ox / oq * om; a.y = d.y + oy / oq * om; }
      // through a gate?
      {
        const gk = passed(W, a);
        if (gk >= 0) {
          const g = L.gates[gk], refuse = (a.mark && g.mark && a.mark !== g.mark) ? 'wrong' : (a.lamb >= 0 && live(S[a.lamb]) && hyp(S[a.lamb].x - a.x, S[a.lamb].y - a.y) > 5) ? 'lamb' : '';
          if (refuse) {
            a.x = g.x - g.nx * 1.4; a.y = g.y - g.ny * 1.4; a.vx = -g.nx * 4; a.vy = -g.ny * 4; a.s = 0.55; a.huff = 2.4; a.hop = 0.5; a.nope = 1.2;
            W.ev.push({ k: 'nope', i, why: refuse, x: a.x, y: a.y });
          } else {
            a.out = gk; a.outT = 0; a.gx = g.nx; a.gy = g.ny; a.x = g.x + (a.x - g.x) * 0.4 + g.nx * 0.2; a.y = g.y + (a.y - g.y) * 0.4 + g.ny * 0.2;
            let plus = 0;
            if (a.mark) { W.got++; W.chain = W.t - W.chainT < 4 ? W.chain + 1 : 0; W.chainT = W.t; if (W.rush) { plus = rushGive(W); W.rush.left += plus; W.rush.gave += plus; } } else W.bonus++;
            W.ev.push({ k: 'through', i, mark: a.mark, g: gk, chain: W.chain, x: g.x, y: g.y, plus });
          }
          continue;
        }
        collide(W, a, 0.42 * a.size, false);
      }
      const sp = hyp(a.vx, a.vy);
      if (sp > 0.12) { const k = Math.min(1, DT * 6); a.hx += (a.vx / sp - a.hx) * k; a.hy += (a.vy / sp - a.hy) * k; const h = hyp(a.hx, a.hy) || 1; a.hx /= h; a.hy /= h; }
      a.spd = sp; a.leg += sp * DT * 2.8;
      // calm comes back
      a.s -= DT * (0.28 + (p < 0.01 ? 0.14 : 0) + (d.lie > 0.5 ? 0.3 : 0)) * D.cool;
      a.s = clamp(a.s, 0, 1);
      if (r() < 0.0012 + a.s * a.s * 0.02) W.ev.push({ k: 'bleat', i, s: a.s });
    }
  }
  // did a sheep just step out through a gate?
  function passed(W, a) {
    const L = W.L;
    for (let k = 0; k < L.gates.length; k++) {
      const g = L.gates[k];
      if (W.gateO[k] < 0.35) continue;
      const out = (a.x - g.x) * g.nx + (a.y - g.y) * g.ny, side = Math.abs((a.x - g.x) * g.ny - (a.y - g.y) * g.nx);
      if (out > -0.05 && side < g.w / 2 - 0.15) return k;
    }
    return -1;
  }

  function cartMove(W) {
    const L = W.L, c = W.cart, rd = L.road;
    c.t -= DT;
    if (!c.on) {
      if (c.t <= 1.3 && !c.warned) { c.warned = true; c.dir = W.r() < 0.5 ? 1 : -1; W.ev.push({ k: 'clop', dir: c.dir }); }
      if (c.t <= 0) { c.on = true; c.x = c.dir > 0 ? -3 : FW + 3; }
      return;
    }
    c.x += c.dir * rd.v * DT; c.leg += DT * rd.v;
    if (c.x < -4 || c.x > FW + 4) { c.on = false; c.warned = false; c.t = rd.every; return; }
    const hit = b => Math.abs(b.x - c.x) < 1.9 && Math.abs(b.y - c.y) < 1.1;
    W.sheep.forEach(a => {
      if (!live(a) || !hit(a)) return;
      const up = a.y < c.y ? -1 : 1;
      a.y = c.y + up * 1.15; a.vx = c.dir * 2; a.vy = up * 6; a.s = Math.min(1, a.s + 0.6);
      if (a.burst <= 0 && a.kind !== 'ram') { a.burst = 0.5; a.huff = 2.6; a.hop = 0.55; W.scatter++; W.ev.push({ k: 'burst', i: a.i, x: a.x, y: a.y }); }
    });
    const d = W.dog;
    if (hit(d) && d.stun <= 0) { const up = d.y < c.y ? -1 : 1; d.y = c.y + up * 1.2; d.vx = c.dir * 3; d.vy = up * 7; d.stun = 0.6; W.ev.push({ k: 'bump', x: d.x, y: d.y }); }
  }

  function geeseMove(W) {
    const L = W.L, d = W.dog, home = L.geese, r = W.r;
    const near = hyp(d.x - home.x, d.y - home.y) < 4.8 && d.stun <= 0;
    W.geese.forEach(g => {
      g.t -= DT;
      let tx = 0, ty = 0, v = 0;
      if (g.mode === 'flee') { if (g.t <= 0) g.mode = 'back'; g.vx *= 0.97; g.vy *= 0.97; g.x += g.vx * DT; g.y += g.vy * DT; }
      else {
        if (near && g.mode !== 'chase') { g.mode = 'chase'; g.t = 2.6; W.ev.push({ k: 'honk' }); }
        if (g.mode === 'chase') {
          if (g.t <= 0 || hyp(d.x - home.x, d.y - home.y) > 10) g.mode = 'back';
          const dx = d.x - g.x, dy = d.y - g.y, q = hyp(dx, dy) || 1; tx = dx / q; ty = dy / q; v = 6.2;
          if (q < 0.75 && d.stun <= 0) { d.stun = 0.4; d.vx = -dx / q * 7 + g.vx * 0.3; d.vy = -dy / q * 7 + g.vy * 0.3; W.ev.push({ k: 'peck', x: d.x, y: d.y }); g.mode = 'back'; }
        } else {
          const dx = home.x - g.x, dy = home.y - g.y, q = hyp(dx, dy);
          if (q > 2.2) { tx = dx / q; ty = dy / q; v = g.mode === 'back' ? 2.2 : 0.8; }
          else { if (g.mode === 'back') g.mode = 'graze'; if (g.t <= 0) { g.t = 1 + r() * 2.5; const a = r() * PI * 2; g.wx = Math.cos(a) * 0.4; g.wy = Math.sin(a) * 0.4; } tx = g.wx; ty = g.wy; v = 1; }
        }
        const acc = 18 * DT, dvx = tx * v - g.vx, dvy = ty * v - g.vy, dv = hyp(dvx, dvy);
        if (dv > acc) { g.vx += dvx / dv * acc; g.vy += dvy / dv * acc; } else { g.vx += dvx; g.vy += dvy; }
        g.x += g.vx * DT; g.y += g.vy * DT;
      }
      g.vx = g.vx || 0; g.vy = g.vy || 0;
      collide(W, g, 0.3, true);
      g.x = clamp(g.x, 0.3, FW - 0.3); g.y = clamp(g.y, 0.3, FH - 0.3);
      const sp = hyp(g.vx, g.vy); if (sp > 0.2) { g.hx = g.vx / sp; g.hy = g.vy / sp; } g.leg += sp * DT * 3; g.spd = sp;
    });
  }

  // the wolf waits, comes for the one at the edge of the flock, and runs from a dog or a bark
  function flee(W, w) { w.mode = 'flee'; w.prey = -1; const ex = w.x < FW / 2 ? -3 : FW + 3; w.tx = ex; w.ty = w.y; W.ev.push({ k: 'yelp' }); }
  function wolfMove(W) {
    const w = W.wolf, d = W.dog, S = W.sheep, L = W.L;
    w.t -= DT;
    let tx = 0, ty = 0, v = 0;
    if (w.mode === 'wait' || w.mode === 'gone') {
      if (w.t <= 0 && S.some(live)) {
        w.mode = 'stalk'; const side = W.r() < 0.5 ? -2 : FW + 2;
        if (w.came) { w.x = side; w.y = 4 + W.r() * (FH - 8); } else { w.x = L.wolf.x < FW / 2 ? -2 : FW + 2; w.y = L.wolf.y; }
        w.came = true; W.ev.push({ k: 'howl' });
      }
      return;
    }
    if (w.mode === 'flee') {
      tx = w.tx - w.x; ty = w.ty - w.y; const q = hyp(tx, ty) || 1; tx /= q; ty /= q; v = 8;
      if (w.x < -2.5 || w.x > FW + 2.5) { w.mode = 'gone'; w.t = 9 / W.D.wolf; }
    } else {
      // the prey: the sheep farthest from the others
      let cx = 0, cy = 0, cn = 0; S.forEach(a => { if (live(a)) { cx += a.x; cy += a.y; cn++; } });
      if (!cn) { flee(W, w); return; }
      cx /= cn; cy /= cn;
      if (w.prey < 0 || !live(S[w.prey]) || W.r() < 0.004) { let best = -1, bd = -1e9; S.forEach((a, i) => { if (!live(a)) return; const q = hyp(a.x - cx, a.y - cy) * 2 - hyp(a.x - w.x, a.y - w.y) * 0.5; if (q > bd) { bd = q; best = i; } }); w.prey = best; }
      const a = S[w.prey], dx = a.x - w.x, dy = a.y - w.y, q = hyp(dx, dy) || 1;
      tx = dx / q; ty = dy / q; v = q < 5 ? 6.4 : 2.8;
      w.mode = q < 5 ? 'run' : 'stalk';
      if (q < 0.8) {
        a.taken = true; W.ev.push({ k: 'taken', i: w.prey, mark: a.mark, x: a.x, y: a.y });
        if (a.mark) { W.fail = 'wolf'; W.ev.push({ k: 'fail', why: 'wolf' }); }
        flee(W, w);
      }
      if (hyp(d.x - w.x, d.y - w.y) < 3.6 && d.lie < 0.5) flee(W, w);
    }
    const acc = 20 * DT, dvx = tx * v - w.vx, dvy = ty * v - w.vy, dv = hyp(dvx, dvy);
    if (dv > acc) { w.vx += dvx / dv * acc; w.vy += dvy / dv * acc; } else { w.vx += dvx; w.vy += dvy; }
    w.x += w.vx * DT; w.y += w.vy * DT;
    const sp = hyp(w.vx, w.vy); if (sp > 0.2) { w.hx = w.vx / sp; w.hy = w.vy / sp; } w.spd = sp; w.leg += sp * DT * 2;
  }

  // =========================================================================
  // Rush: 40 seconds; every painted sheep in buys time, and the next group drops in at once
  // =========================================================================
  const RUSH_T = 40;
  function rushDef(seed) { return { id: 'rush', n: 'Rush', rush: true, gates: [['n', 10, 5.5, 1]], flock: [[10, 13, 1, [1, 1]]], dog: [10, 26], seed: 'rush:' + (seed || '') }; }
  // the seconds a painted one buys: fewer the more are in, one more for each step of a run
  function rushGive(W) { return Math.round((Math.max(1.5, 5 - W.got * 0.08) + Math.min(W.chain, 4)) * 2) / 2; }
  const shifts = g => g === 2 || (g > 2 && (g - 2) % 3 === 0);       // the third group brings blue; then the gates move every third
  function rushRules(W) {
    const R = W.rush, S = W.sheep;
    if (R.shift > 0) {                                              // the gates close, move, open; the clock waits
      R.shift -= DT;
      if (R.shift <= 0.45 && R.shut) { rushLayout(W); R.shut = false; rushDrop(W); }
      return;
    }
    if (W.started) {
      R.left -= DT;
      if (R.left <= 0) { R.left = 0; W.done = true; W.ev.push({ k: 'done' }); return; }
    }
    if (!S.some(a => live(a) && a.mark)) {
      R.grp++;
      if (shifts(R.grp)) { R.shift = 1.05; R.shut = true; W.ev.push({ k: 'shift' }); }
      else rushDrop(W);
    }
  }
  // somewhere free: off the water, away from the gates and the dog
  function rushSpot(W, gateD, dogD, pad) {
    const L = W.L, r = W.r, d = W.dog;
    let best = null, bs = -1e9;
    for (let k = 0; k < 40; k++) {
      const x = 3 + r() * (FW - 6), y = 4 + r() * (FH - 8);
      if (inC(L.ponds, x, y, pad + 0.6) || inC(L.ice, x, y, pad * 0.5)) continue;
      let gd = 1e9; L.gates.forEach(g => { gd = Math.min(gd, hyp(g.x - x, g.y - y)); });
      const sd = W.sheep.reduce((m, a) => live(a) ? Math.min(m, hyp(a.x - x, a.y - y)) : m, 1e9);
      const q = Math.min(gd - gateD, hyp(d.x - x, d.y - y) - dogD, sd - pad - 1) + (inC(L.mud, x, y) ? -3 : 0) + r() * 0.5;
      if (q > bs) { bs = q; best = { x, y }; }
      if (q > 1.5) break;
    }
    return best;
  }
  function rushDrop(W) {
    const R = W.rush, r = W.r, g = R.grp, S = W.sheep;
    const n = Math.min(5, 3 + Math.floor(g / 5) + (g >= 3 && r() < 0.3 ? 1 : 0)), marks = [];
    for (let i = 0; i < n; i++) marks.push(g >= 2 ? (i === 0 ? 1 : i === 1 ? 2 : 1 + r.int(2)) : 1);
    let plain = 0;
    if (g >= 4) { const left = S.filter(a => live(a) && !a.mark).length; plain = Math.max(0, Math.min(r() < 0.6 ? 2 : 1, 3 - left)); }
    const at = rushSpot(W, 9.5, 6.5, 1.6);
    const list = marks.concat(new Array(plain).fill(0));
    const ang = r() * PI * 2, sx = Math.cos(ang) * 1.5, sy = Math.sin(ang) * 1.5;      // two colors stand as two clumps side by side
    list.forEach((m, i) => {
      const cx = at.x + (m === 2 ? sx : m === 1 && g >= 2 ? -sx : 0), cy = at.y + (m === 2 ? sy : m === 1 && g >= 2 ? -sy : 0);
      let x = cx, y = cy;
      for (let k = 0; k < 30; k++) {
        const a = r() * PI * 2, q = Math.sqrt(r()) * 1.1 + k * 0.06;
        x = clamp(cx + Math.cos(a) * q, 0.9, FW - 0.9); y = clamp(cy + Math.sin(a) * q, 0.9, FH - 0.9);
        if (!S.some(b => live(b) && hyp(b.x - x, b.y - y) < 1.15) && !inC(W.L.ponds, x, y, 0.8)) break;
      }
      const a = sheep(W, x, y, 'ewe', m, -1, -1, S.length);
      a.hop = 0.55 + i * 0.05; a.born = W.t; S.push(a);
    });
    W.need += marks.length;
    W.ev.push({ k: 'drop', x: at.x, y: at.y, n: list.length });
  }
  // new gates (they close first, then open somewhere else) and, later on, something in the way
  function rushLayout(W) {
    const R = W.rush, r = W.r, d = W.dog;
    R.era++;
    const sides = ['n', 'e', 'w', 's'], s1 = sides[r.int(4)], opp = { n: 's', s: 'n', e: 'w', w: 'e' }, next = sides.filter(x => x !== s1 && x !== opp[s1]), s2 = next[r.int(2)];
    const w = Math.max(4.2, 5.2 - R.era * 0.12), at = s => s === 'n' || s === 's' ? 4.5 + r() * 11 : 7 + r() * 16;
    const def = { id: 'rush', n: 'Rush', rush: true, gates: [[s1, Math.round(at(s1) * 10) / 10, w, 1], [s2, Math.round(at(s2) * 10) / 10, w, 2]], flock: [], dog: [d.x, d.y], seed: W.L.seed.split('/')[0] + '/' + R.era, ponds: [], mud: [], ice: [] };
    const tmp = compile(def);                                       // the gates first, so the things are put away from them
    const kinds = ['pond', 'mud', 'geese', 'ice'].sort(() => r() - 0.5), many = R.era >= 3 ? 2 : R.era >= 2 ? 1 : 0;
    const probe = { L: tmp, r, dog: d, sheep: W.sheep };
    for (let i = 0; i < many; i++) {
      const k = kinds[i], rad = k === 'pond' ? 2.3 + r() * 0.7 : k === 'mud' ? 2.8 + r() * 0.8 : 3.4 + r() * 1, p = rushSpot(probe, 7 + rad, 3 + rad, rad);
      if (!p) continue;
      if (k === 'geese') def.geese = [p.x, p.y, 3];
      else def[k === 'pond' ? 'ponds' : k].push([Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, rad]);
      probe.L = compile(def);
    }
    W.L = compile(def);
    W.gateO = W.L.gates.map(() => 0);
    W.geese = flockOfGeese(W.L, r);
  }

  // =========================================================================
  // The daily field: a fresh one made from the day
  // =========================================================================
  function dailyDef(day) {
    const r = K.rng('daily:' + day), pick = r.int(9), side = r() < 0.75 ? 'n' : r() < 0.5 ? 'e' : 'w';
    const at = side === 'n' ? 5 + r() * 10 : 6 + r() * 8;
    const d = { id: 'daily', n: 'Daily field', par: 40, gates: [[side, Math.round(at * 10) / 10, 5]], flock: [[6 + r() * 8, 21 + r() * 3, 2.2, [1, 1, 1], 2 + r.int(4)]], dog: [10, 28.5], seed: 'daily:' + day };
    const gx = side === 'n' ? at : side === 'e' ? 15 : 5, gy = side === 'n' ? 4 : at;
    if (pick === 0) { d.ponds = [[10, 14, 3]]; d.via = [[gx < 10 ? 4.5 : 15.5, 14], [gx, gy]]; }
    if (pick === 1) { d.stream = { y: 15, w: 3, br: [[gx < 10 ? 6 : 14, 3.4]] }; d.via = [[gx < 10 ? 6 : 14, 19], [gx < 10 ? 6 : 14, 11], [gx, gy]]; d.par = 46; }
    if (pick === 2) { d.mud = [[10, 14, 3.6]]; d.via = [[4, 14], [gx, gy]]; }
    if (pick === 3) { d.geese = [gx < 10 ? 16 : 4, 9, 3]; }
    if (pick === 4) { d.flock[0][5] = 'ram'; }
    if (pick === 5) { d.gates[0][4] = [3.5, 3]; }
    if (pick === 6) { d.road = { y: 16, every: 8, v: 5 }; d.par = 46; }
    if (pick === 7) { d.ice = [[10, 15, 4.5]]; }
    if (pick === 8) { d.fog = true; }
    return d;
  }

  // =========================================================================
  // A herding robot: it shows that every field can be won through the real rules (and plays for the tests)
  // =========================================================================
  function robot(W, M) {
    const L = W.L, d = W.dog, S = W.sheep;
    M.t = (M.t || 0) + DT;
    const I = { go: null, bark: null };
    if (W.rush && M.grp !== W.rush.grp) { M.grp = W.rush.grp; M.jig = 0; M.prog = null; M.m = null; }
    // the wolf first
    const w = W.wolf;
    if (w && (w.mode === 'stalk' || w.mode === 'run') && w.x > 0 && w.x < FW && w.y > 0 && w.y < FH) {
      const q = hyp(w.x - d.x, w.y - d.y);
      I.go = { x: w.x, y: w.y };
      if (q < 5.5 && W.t - d.barkT > 0.6) I.bark = { x: w.x, y: w.y };
      return I;
    }
    // geese after the dog: bark at them
    const g = W.geese.find(x => x.mode === 'chase' && hyp(x.x - d.x, x.y - d.y) < 3.2);
    if (g && W.t - d.barkT > 0.6) I.bark = { x: g.x, y: g.y };
    // which sheep, which gate
    let want = S.filter(a => live(a) && a.mark);
    if (!want.length) return I;
    const marks = [...new Set(want.map(a => a.mark))].sort();
    let gate = L.gates[0];
    if (L.gates.some(x => x.mark)) {
      if (M.m == null || !want.some(a => a.mark === M.m)) {             // (in Rush: the color nearest its gate first)
        M.vi = 0; M.m = marks[0]; let md = 1e9;
        if (W.rush) marks.forEach(m => { const q = L.gates.find(x => x.mark === m); if (!q) return; want.forEach(a => { if (a.mark === m && hyp(a.x - q.x, a.y - q.y) < md) { md = hyp(a.x - q.x, a.y - q.y); M.m = m; } }); });
      }
      want = want.filter(a => a.mark === M.m); gate = L.gates.find(x => x.mark === M.m) || gate;
    }
    const blackOne = want.find(a => a.kind === 'black');
    if (blackOne && want.length > 1) want = want.filter(a => a !== blackOne);
    else if (blackOne) {
      const b = blackOne, gq = hyp(b.x - gate.inX, b.y - gate.inY);
      if (gq > 4.2) { const sx = gate.inX - gate.ny * 1.2, sy = gate.inY + gate.nx * 1.2, q = hyp(sx - d.x, sy - d.y); I.go = q > 0.4 ? { x: sx, y: sy } : null; return I; }
      const bx = b.x - gate.x, by = b.y - gate.y, bq = hyp(bx, by) || 1;
      I.go = { x: clamp(b.x + bx / bq * 1.6, 0.5, FW - 0.5), y: clamp(b.y + by / bq * 1.6, 0.5, FH - 0.5) }; return I;
    }
    // a ewe's lamb comes along
    want.slice().forEach(a => { if (a.lamb >= 0 && live(S[a.lamb])) want.push(S[a.lamb]); });
    let cx = 0, cy = 0; want.forEach(a => { cx += a.x; cy += a.y; }); cx /= want.length; cy /= want.length;
    let far = null, fd = 0; want.forEach(a => { const q = hyp(a.x - cx, a.y - cy); if (q > fd) { fd = q; far = a; } });
    if (fd > 4.2 && !L.vias) {                     // spread out: the bunch nearest the gate first
      const a0 = want.slice().sort((a, b) => hyp(a.x - gate.x, a.y - gate.y) - hyp(b.x - gate.x, b.y - gate.y))[0];
      want = want.filter(a => hyp(a.x - a0.x, a.y - a0.y) < 4.5);
      cx = 0; cy = 0; want.forEach(a => { cx += a.x; cy += a.y; }); cx /= want.length; cy /= want.length;
      fd = 0; want.forEach(a => { const q = hyp(a.x - cx, a.y - cy); if (q > fd) { fd = q; far = a; } });
    }
    // where the flock goes next
    const via = L.vias ? L.vias[M.m] || [] : L.via;
    M.vi = 0; let vd = 1e9; via.forEach((v, i) => { const q = hyp(v.x - cx, v.y - cy); if (q < vd) { vd = q; M.vi = i; } });
    while (M.vi > 0 && L.walls.some(w => w.k === 'fence' && crosses(cx, cy, via[M.vi].x, via[M.vi].y, w[0], w[1], w[2], w[3]))) M.vi--;
    while (M.vi < via.length && (hyp(via[M.vi].x - cx, via[M.vi].y - cy) < 2.6 || passedVia(via, M.vi, cx, cy, gate))) M.vi++;
    const goal = M.vi < via.length ? via[M.vi] : { x: gate.x + gate.nx * 3, y: gate.y + gate.ny * 3 };
    let px, py, near, around, fast = false;
    const black = null;
    // a ram that loses its temper: bark it on
    const ram = S.find(a => live(a) && a.kind === 'ram' && a.temper > 0.45 && hyp(a.x - d.x, a.y - d.y) < 4);
    if (ram && W.t - d.barkT > 0.6) I.bark = { x: ram.x, y: ram.y };
    if (fd > 4.2 && far) {
      // gather: the farthest one in toward the others
      const ex = far.x - cx, ey = far.y - cy, q = hyp(ex, ey) || 1, gx = goal.x - far.x, gy = goal.y - far.y, gq = hyp(gx, gy) || 1;
      const ux = ex / q * 0.6 - gx / gq * 0.4, uy = ey / q * 0.6 - gy / gq * 0.4, uq = hyp(ux, uy) || 1;
      px = far.x + ux / uq * 3.2; py = far.y + uy / uq * 3.2; near = far; around = { x: far.x, y: far.y, r: 2.6 };
      if (far.kind === 'black') fast = true;
    } else {
      const gx = goal.x - cx, gy = goal.y - cy, gq = hyp(gx, gy) || 1;
      px = cx - gx / gq * (fd + 2.6); py = cy - gy / gq * (fd + 2.6);
      // not yet behind them: round wide, outside where they feel the dog (the fields were tuned on the narrow way)
      const bx = d.x - cx, by = d.y - cy, bq = hyp(bx, by) || 1, behind = -(bx * gx + by * gy) / (bq * gq);
      if (!W.rush || behind > 0.6) M.wide = false; else if (behind < 0.2) M.wide = true;
      const wide = M.wide, sx = clamp(cx - gx / gq * (fd + 5.6), 0.5, FW - 0.5), sy = clamp(cy - gy / gq * (fd + 5.6), 0.5, FH - 0.5);
      if (wide && hyp(sx - d.x, sy - d.y) < 1.5) M.wide = false;
      else if (wide) { px = sx; py = sy; }
      around = { x: cx, y: cy, r: wide ? Math.min(fd + 5, hyp(sx - cx, sy - cy) / 0.92) : fd + 2.1 };
      if (black) fast = true;
    }
    px = clamp(px, 0.5, FW - 0.5); py = clamp(py, 0.5, FH - 0.5);
    // go around the flock, the ponds and the geese, not through them
    let tx = px, ty = py;
    const obst = [around].concat(L.ponds.map(c => ({ x: c.x, y: c.y, r: c.r + 1 })), L.geese ? [{ x: L.geese.x, y: L.geese.y, r: 5.4 }] : []);
    for (const o of obst) {
      if (hyp(d.x - px, d.y - py) < 1.2) break;
      const n = segNear(o.x, o.y, d.x, d.y, tx, ty);
      if (n.d < o.r && hyp(tx - o.x, ty - o.y) > o.r * 0.9) {
        const a0 = Math.atan2(d.y - o.y, d.x - o.x), a1 = Math.atan2(ty - o.y, tx - o.x);
        let da = a1 - a0; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
        const a = a0 + Math.sign(da || 1) * Math.min(Math.abs(da), 0.8), rr = Math.max(o.r + 0.6, hyp(d.x - o.x, d.y - o.y));
        tx = clamp(o.x + Math.cos(a) * rr, 0.5, FW - 0.5); ty = clamp(o.y + Math.sin(a) * rr, 0.5, FH - 0.5);
        break;
      }
    }
    // a fence in the way: around its nearer end
    for (const w of L.walls) {
      if (w.k !== 'fence' || !crosses(d.x, d.y, tx, ty, w[0], w[1], w[2], w[3])) continue;
      const ends = w.ends.filter(e => e.x > 0.4 && e.x < FW - 0.4 && e.y > 0.4 && e.y < FH - 0.4);
      const e = ends.sort((a, b) => hyp(a.x - d.x, a.y - d.y) + hyp(a.x - tx, a.y - ty) - hyp(b.x - d.x, b.y - d.y) - hyp(b.x - tx, b.y - ty))[0];
      if (e) { tx = e.x; ty = e.y; }
      break;
    }
    // stuck for long: shake it up from another side
    if (M.best == null || W.got > M.got) { M.best = M.t; M.got = W.got; }
    const prog = hyp(goal.x - cx, goal.y - cy);
    if (M.prog == null || prog < M.prog - 1) { M.prog = prog; M.pt = M.t; }
    if (M.t - M.pt > 12) { M.pt = M.t; M.prog = null; M.jig = (M.jig || 0) + 1; }
    if (M.jig) { const a = M.jig * 2.1; tx = clamp(tx + Math.cos(a) * 2, 0.5, FW - 0.5); ty = clamp(ty + Math.sin(a) * 2, 0.5, FH - 0.5); }
    // walk when close, run when far
    let mn = 99; want.forEach(a => { mn = Math.min(mn, hyp(a.x - d.x, a.y - d.y)); });
    const ex = tx - d.x, ey = ty - d.y, eq = hyp(ex, ey) || 1, lim = fast ? 3 : mn < ZONE + 1.5 ? 0.48 : 3;
    I.go = eq > lim ? { x: d.x + ex / eq * lim, y: d.y + ey / eq * lim } : { x: tx, y: ty };
    if (eq < 0.6 && tx === px && ty === py) { const gx = goal.x - cx, gy = goal.y - cy, gq = hyp(gx, gy) || 1; I.go = { x: d.x + gx / gq * 0.5, y: d.y + gy / gq * 0.5 }; }
    void near;
    return I;
  }
  function crosses(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
    return d1 * d2 < 0 && d3 * d4 < 0;
  }
  function passedVia(via, i, cx, cy, gate) {               // the flock is closer to the next one than this one is
    const a = via[i], b = via[i + 1] || { x: gate.x, y: gate.y };
    return hyp(b.x - cx, b.y - cy) < hyp(b.x - a.x, b.y - a.y) - 1.2;
  }
  // the careless player: straight at them, always at a run
  function rusher(W) {
    const d = W.dog, want = W.sheep.filter(a => live(a) && a.mark);
    if (!want.length) return {};
    let cx = 0, cy = 0; want.forEach(a => { cx += a.x; cy += a.y; }); cx /= want.length; cy /= want.length;
    const g = W.L.gates[0], gx = g.x - cx, gy = g.y - cy, q = hyp(gx, gy) || 1;
    void d;
    return { go: { x: cx - gx / q * 1.2, y: cy - gy / q * 1.2 } };
  }
  const idle = () => ({});
  function play(def, o) {                              // → the run, played by the robot (or o.bot) for at most o.max seconds
    o = o || {};
    const W = create(compile(def), o), M = {}, max = (o.max || 180) / DT;
    for (let n = 0; n < max && !W.done && !W.fail; n++) step(W, (o.bot || robot)(W, M));
    W.M = M;
    return W;
  }

  // =========================================================================
  // What is kept: fields done with their stars and best times, dailies, the best Rush
  // =========================================================================
  const IDS = {}; FIELDS.forEach(f => { IDS[f.id] = 1; });
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { v: 2, f: {}, d: {}, rush: 0 }, old = raw.v !== 2;
    // stars: 1 all in, 2 under par, 4 nobody scattered (the old medals: calm 1 → 4, quick 2 → 2)
    const bits = m => (old ? 1 | (m & 2) | (m & 1 ? 4 : 0) : m & 7);
    const f = raw.f && typeof raw.f === 'object' ? raw.f : {};
    Object.keys(f).forEach(id => { const x = f[id]; if (!IDS[id] || !x || typeof x !== 'object') return; o.f[id] = { m: bits(x.m | 0) | 1, t: x.t > 0 && x.t < 36000 ? Math.round(x.t * 10) / 10 : 0 }; });
    const dd = raw.d && typeof raw.d === 'object' ? raw.d : {};
    Object.keys(dd).forEach(k => { const x = dd[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && x && x.t > 0 && x.t < 36000) o.d[k] = { t: Math.round(x.t * 10) / 10, m: bits(x.m | 0) | 1 }; });
    o.rush = clamp(raw.rush | 0, 0, 9999);
    return o;
  }
  function merge(a, b) {
    const o = clean(a), y = clean(b);
    Object.keys(y.f).forEach(id => { const p = o.f[id], q = y.f[id]; o.f[id] = p ? { m: p.m | q.m, t: p.t && q.t ? Math.min(p.t, q.t) : p.t || q.t } : q; });
    Object.keys(y.d).forEach(k => { const p = o.d[k], q = y.d[k]; o.d[k] = p ? { t: Math.min(p.t, q.t), m: p.m | q.m } : q; });
    o.rush = Math.max(o.rush, y.rush);
    return o;
  }
  const count = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
  function stars(W) { const L = W.L; return (W.done ? 1 : 0) | (W.done && W.clock <= L.par * W.D.time ? 2 : 0) | (W.done && !W.scatter ? 4 : 0); }

  const Game = { FW, FH, DT, DIFF, FIELDS, NEWS, compile, create, step, robot, rusher, play, dailyDef, rushDef, rushGive, RUSH_T, clean, merge, count, stars, live, idle };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__sheepdogGame = Game;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('sheepdog.css');
  const ID = 'sheepdog', SEMI = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const MARK = { 1: '#d63b2a', 2: '#2a68d8' };                 // red: a stripe across the back; blue: a round spot
  const WOOL = ['#f3ecdc', '#ece3cf', '#f7f1e4', '#e9dfca'];
  const token = (m, on) => '<svg class="sd-tok' + (on ? ' on' : '') + '" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="10.5" rx="8" ry="7" fill="' + (on ? '#f3ecdc' : 'none') + '" stroke="currentColor" stroke-width="1.6"/>' + (m === 2 ? '<circle cx="10" cy="10.5" r="3.4" fill="' + (on ? MARK[2] : 'currentColor') + '"/>' : '<rect x="7.6" y="4.5" width="4.8" height="12" rx="1.5" fill="' + (on ? MARK[1] : 'currentColor') + '"/>') + '</svg>';

  // ---- sounds made on the spot
  function synth(F) {
    const ctx = () => (F.soundOn ? K.audio() : null);
    let noiseBuf = null;
    const noise = a => { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
    const out = (a, pan, g) => { if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan || 0, -0.9, 0.9); g.connect(p); p.connect(a.destination); } else g.connect(a.destination); };
    const env = (g, t, at, hold, rel, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + at + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + at + hold + rel); };
    return {
      bleat(kind, stress, pan) {
        const a = ctx(); if (!a) return;
        const t = a.currentTime + 0.01, f0 = kind === 'lamb' ? 560 : kind === 'ram' ? 160 : 240 + Math.random() * 70, len = 0.34 + Math.random() * 0.22;
        const o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), bp = a.createBiquadFilter(), g = a.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.08 + stress * 0.25), t + len * 0.3); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + len);
        lfo.frequency.value = 6 + stress * 6; lg.gain.value = f0 * 0.05; lfo.connect(lg); lg.connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = kind === 'lamb' ? 1500 : 950; bp.Q.value = 1.5;
        o.connect(bp); bp.connect(g); out(a, pan, g); env(g, t, 0.04, len * 0.6, len * 0.4, 0.08);
        o.start(t); lfo.start(t); o.stop(t + len + 0.1); lfo.stop(t + len + 0.1);
      },
      bark(pan) {
        const a = ctx(); if (!a) return;
        [0, 0.14].forEach((d, i) => {
          const t = a.currentTime + 0.005 + d, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(), n = noise(a), ng = a.createGain(), nf = a.createBiquadFilter();
          o.type = 'square'; o.frequency.setValueAtTime(i ? 390 : 450, t); o.frequency.exponentialRampToValueAtTime(210, t + 0.1);
          f.type = 'lowpass'; f.frequency.value = 1500; o.connect(f); f.connect(g); out(a, pan, g); env(g, t, 0.006, 0.03, 0.07, 0.09);
          nf.type = 'bandpass'; nf.frequency.value = 1100; n.connect(nf); nf.connect(ng); out(a, pan, ng); env(ng, t, 0.004, 0.02, 0.06, 0.11);
          o.start(t); o.stop(t + 0.2); n.start(t); n.stop(t + 0.14);
        });
      },
      bell(step, pan) {                                  // a sheep bell; the note climbs with a run of them
        const a = ctx(); if (!a) return;
        const t = a.currentTime + 0.005, f = 660 * Math.pow(2, SEMI[Math.min(step, SEMI.length - 1)] / 12);
        [[1, 0.09], [2.76, 0.035], [5.4, 0.015]].forEach(p => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * p[0]; o.connect(g); out(a, pan, g); env(g, t, 0.004, 0.02, 1.1, p[1]); o.start(t); o.stop(t + 1.3); });
      },
      tinkle(pan) { const a = ctx(); if (!a) return; const t = a.currentTime + 0.005; [0, 0.09].forEach(d => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 1900 + Math.random() * 200; o.connect(g); out(a, pan, g); env(g, t + d, 0.003, 0.01, 0.25, 0.018); o.start(t + d); o.stop(t + d + 0.3); }); },
      honk(pan) { const a = ctx(); if (!a) return; [0, 0.18].forEach(d => { const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'square'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(300, t + 0.13); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3; o.connect(f); f.connect(g); out(a, pan, g); env(g, t, 0.01, 0.07, 0.06, 0.07); o.start(t); o.stop(t + 0.2); }); },
      howl() { const a = ctx(); if (!a) return; const t = a.currentTime + 0.05, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(560, t + 0.6); o.frequency.linearRampToValueAtTime(460, t + 1.4); o.frequency.linearRampToValueAtTime(330, t + 1.9); o.connect(g); out(a, 0.5, g); env(g, t, 0.25, 1.2, 0.5, 0.05); o.start(t); o.stop(t + 2.1); },
      clop(pan) { const a = ctx(); if (!a) return; [0, 0.17, 0.4, 0.57].forEach(d => { const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(720, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.04); o.connect(g); out(a, pan, g); env(g, t, 0.003, 0.01, 0.05, 0.04); o.start(t); o.stop(t + 0.08); }); }
    };
  }

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🐕 Sheepdog', game: true, sound: true, size: [560, 780],
      html: `
        <div class="ck-stats sd-stats">
          <div class="ck-stat sd-name"><span class="ck-k" data-v="no"></span><b class="ck-v ck-cut" data-v="name"></b></div>
          <div class="ck-stat sd-got"><span class="ck-k" data-v="gk"></span><b class="ck-v" data-v="got"></b></div>
          <div class="ck-stat sd-time"><span class="ck-k" data-v="tk"></span><b class="ck-v" data-v="time"></b></div>
          <button type="button" class="ck-b bare sq sd-again" data-act="again" aria-label="Start again" title="Start again (R)">${K.icon('restart')}</button>
        </div>
        <div class="ck-stage sd-stage"><canvas class="ck-hold" role="img" aria-label="The field"></canvas></div>`,
      head: [{ id: 'fields', icon: 'grid', title: 'Fields', run: () => fieldsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Rush' + (D.state.rush ? ' · best ' + D.state.rush : ''), icon: 'timer', run: () => begin('rush') },
        { label: D.state.d[today] ? 'Daily field · done' : 'Daily field', icon: 'calendar', run: () => begin('daily') },
        '-', { label: 'Start again', icon: 'restart', run: () => again() }],
      help: `<p><b>Drag</b>: the dog runs to your finger. <b>Lift</b>: it lies down and the sheep settle.</p>
        <p>Come up slowly and they stream ahead. Rush them and they scatter.</p>
        <p>Bring the <b>painted</b> sheep through the gate with their paint. Plain ones are a bonus.</p>
        <p>A quick <b>tap</b> barks there: everything near jumps away.</p>
        <p>Stars: all in · under par · nobody scattered. Keys: arrows, Space barks, R starts again.</p>`,
      layout, save: () => {},
      pause() { held.clear(); ptr = null; },
      resume() { if (run) Lp.start(); },
      back: () => false,
      keys(k) {
        if (/^Arrow/.test(k)) { held.add(k); Lp.start(); return true; }
        if (k === ' ' || k === 'b') { if (run && !run.over) { const d = run.W.dog; run.barkQ = { x: d.x + d.hx * 2.5, y: d.y + d.hy * 2.5 }; Lp.start(); } return true; }
        if (k === 'r') { again(); return true; }
        if ((k === 'Enter' || k === 'n') && run && run.over && run.W.done) { next(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => hud());
    const P = K.prefs(ID, { diff: 'normal', above: 1, at: null });
    if (!DIFF[P.diff]) P.set('diff', 'normal');
    const C = F.canvas(F.q('canvas')), Lp = F.loop(frame, false), S = synth(F), stage = F.q('.sd-stage');
    const held = new Set();
    F.on(document, 'keyup', e => held.delete(e.key));
    F.on(window, 'blur', () => held.clear());
    F.acts({ again: () => again() });

    let run = null, ptr = null, ground = null, veil = null, shake = 0, slow = 0, stop = 0, hudT = 0, bleatT = 0, coachRun = 0;
    const fx = [];
    const V = { w: 0, h: 0, s: 18, ox: 0, oy: 0, rot: false, top: 0 };

    // ---- where things are on the screen
    function toWorld(X, Y) { return V.rot ? { x: FW - (Y - V.oy) / V.s, y: (X - V.ox) / V.s } : { x: (X - V.ox) / V.s, y: (Y - V.oy) / V.s }; }
    function toScreen(x, y) { return V.rot ? [V.ox + y * V.s, V.oy + (FW - x) * V.s] : [V.ox + x * V.s, V.oy + y * V.s]; }
    function world(g) { g.translate(V.ox, V.oy); if (V.rot) { g.translate(0, FW * V.s); g.rotate(-PI / 2); } g.scale(V.s, V.s); }
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      C.size(w, h); V.w = w; V.h = h;
      V.rot = w > h * 1.12;
      const fw = V.rot ? FH : FW, fh = V.rot ? FW : FH, m = 0.7;
      V.top = !V.rot && h > w * 1.25 ? 36 : 0;                 // a strip above the field for the one line of help
      V.s = Math.min(w / (fw + 2 * m), (h - V.top) / (fh + 2 * m));
      V.ox = (w - fw * V.s) / 2; V.oy = V.top + (h - V.top - fh * V.s) / 2;
      ground = null; veil = null;
      draw();
    }

    // ---- a field begins
    const idx = id => FIELDS.findIndex(f => f.id === id);
    const reach = () => { let m = -1; FIELDS.forEach((f, i) => { if (D.state.f[f.id]) m = i; }); return m; };
    const open2 = id => idx(id) >= 0 && idx(id) <= reach() + 2;
    function begin(mode, id) {
      F.unsheet();
      let def;
      if (mode === 'rush') def = Game.rushDef(K.uid());
      else if (mode === 'daily') def = Game.dailyDef(today);
      else { mode = 'field'; def = FIELDS.find(f => f.id === id) || FIELDS[0]; }
      const L = Game.compile(def), W = Game.create(L, { diff: P.diff, seed: mode === 'rush' ? K.uid() : '' });
      run = { mode, def, L, W, acc: 0, over: false, barkQ: null, t0: performance.now(), slowed: false, moved: 0 };
      P.set('at', { mode, id: def.id || '' });
      fx.length = 0; ptr = null; ground = null; veil = null; shake = 0; slow = 0; stop = 0;
      F.root.classList.toggle('sd-rush', mode === 'rush'); F.root.classList.remove('sd-low');
      hud(true); draw(); Lp.start();
      // one line, the first time: what the finger does, or what is new here
      F.coach.done();
      if (mode === 'field' && def.id === '01') F.coach('Drag: the dog runs to your finger', 'drag', { at: 'top' });
      else if (mode === 'field' && NEWS[def.id]) F.coach(NEWS[def.id], 'n' + def.id, { at: 'top' });
      else if (mode === 'rush') F.coach('Each painted one in buys time', 'rush', { at: 'top' });
      coachRun = 0;
    }
    function again() { if (!run) return begin('field', FIELDS[0].id); begin(run.mode, run.def.id); }
    function next() {
      if (!run) return;
      if (run.mode !== 'field') return begin(run.mode, run.def.id);
      const i = idx(run.def.id);
      if (i < FIELDS.length - 1) begin('field', FIELDS[i + 1].id); else begin('rush');
    }

    // ---- the finger: down runs, up lies down, a quick tap barks
    const cv = C.el;
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    F.on(cv, 'pointerdown', e => {
      if (!run) return;
      e.preventDefault();
      if (run.over) { if (run.W.fail) again(); return; }
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      const [X, Y] = pos(e), touch = e.pointerType !== 'mouse';
      ptr = { id: e.pointerId, X, Y, x0: X, y0: Y, t0: performance.now(), moved: false, lift: touch && P.above ? 34 : 0 };
      Lp.start();
    });
    F.on(cv, 'pointermove', e => {
      if (!ptr || e.pointerId !== ptr.id) return;
      const [X, Y] = pos(e); ptr.X = X; ptr.Y = Y;
      if (Math.abs(X - ptr.x0) + Math.abs(Y - ptr.y0) > 10) ptr.moved = true;
    });
    const up = e => {
      if (!ptr || e.pointerId !== ptr.id) return;
      if (e.type === 'pointerup' && !ptr.moved && performance.now() - ptr.t0 < 260 && run && !run.over) run.barkQ = toWorld(ptr.X, ptr.Y);
      ptr = null;
    };
    F.on(cv, 'pointerup pointercancel', up);
    function input() {
      const I = { go: null, bark: run.barkQ };
      run.barkQ = null;
      if (ptr) I.go = toWorld(ptr.X, ptr.Y - ptr.lift);
      else if (held.size) {
        let x = 0, y = 0;
        held.forEach(k => { if (k === 'ArrowLeft') x--; if (k === 'ArrowRight') x++; if (k === 'ArrowUp') y--; if (k === 'ArrowDown') y++; });
        if (V.rot) { const t = x; x = -y; y = t; }
        const m = hyp(x, y), d = run.W.dog;
        if (m) I.go = { x: d.x + x / m * 1.4, y: d.y + y / m * 1.4 };
      }
      return I;
    }

    // ---- the loop: rules at 60 a second
    function frame(dt) {
      if (!run) { Lp.stop(); return; }
      const W = run.W;
      let sdt = dt;
      if (stop > 0) { stop -= dt; sdt = 0; }
      else if (slow > 0) { slow -= dt; sdt = dt * 0.3; }
      if (!run.over) {
        run.acc += sdt;
        let n = 0;
        while (run.acc >= DT && n < 5) {
          run.acc -= DT; n++;
          const d0x = W.dog.x, d0y = W.dog.y;
          Game.step(W, input());
          run.moved += hyp(W.dog.x - d0x, W.dog.y - d0y);
          events(W);
          if (W.done || W.fail) break;
        }
        if (n === 5) run.acc = 0;
        if (run.mode === 'field' && run.def.id === '01' && run.moved > 6) F.coach.done();
        if (F.q('.ck-coach') && W.clock > 0) { coachRun += dt; if (coachRun > 7 || W.got) F.coach.done(); }
        closeCall(W);
        if (W.rush && W.started && !W.rush.shift) { const s = Math.ceil(W.rush.left); if (s < 8 && s !== run.tickS) { run.tickS = s; F.play(s <= 3 ? 'tock' : 'tick'); } }
        if (W.done) finish();
        else if (W.fail) failed();
      } else {
        W.sheep.forEach(a => { if (a.out >= 0 && a.outT < 3) { a.outT += dt; a.x += a.gx * 1.6 * dt; a.y += a.gy * 1.6 * dt; a.leg += dt * 4; } });
        const d = W.dog; d.vx *= 0.9; d.vy *= 0.9; d.spd = hyp(d.vx, d.vy); if (d.spd < 0.5) d.lie = 1;
      }
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t >= f.life) fx.splice(i, 1); }
      // the dog kicks up dust in a hard run or turn
      const d = W.dog;
      if (!K.still() && d.spd > 7.5 && Math.random() < dt * 18) fx.push({ k: 'dust', x: d.x - d.hx * 0.5, y: d.y - d.hy * 0.5, t: 0, life: 0.5, r: 0.25 + Math.random() * 0.2 });
      shake = Math.max(0, shake - dt * 30);
      hudT -= dt; if (hudT <= 0) { hudT = 0.2; hud(); }
      draw();
      if (run.over && !fx.length && performance.now() - run.endT > 1600) Lp.stop();
    }
    // the last one, a step from the gate: the world holds its breath
    function closeCall(W) {
      if (run.slowed || run.mode === 'rush' || W.need - W.got !== 1 || K.still()) return;
      const a = W.sheep.find(x => x.mark && Game.live(x));
      if (!a) return;
      run.L.gates.forEach(g => { if ((!g.mark || g.mark === a.mark) && hyp(a.x - g.x, a.y - g.y) < 1.5 && (a.vx * g.nx + a.vy * g.ny) > 0.5) { run.slowed = true; slow = 0.4; } });
    }

    // ---- what happened: sound, dust, numbers
    const panOf = x => (x / FW - 0.5) * 1.4;
    function events(W) {
      W.ev.forEach(e => {
        const a = e.i != null ? W.sheep[e.i] : null;
        switch (e.k) {
          case 'through':
            if (e.mark) {
              S.bell(e.chain, panOf(e.x));
              fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, life: 0.7, c: MARK[e.mark] }, { k: 'spark', x: e.x, y: e.y, t: 0, life: 0.8, c: MARK[e.mark] });
              fly(e.x, e.y, '.sd-got .ck-v', token(e.mark, true));
              if (e.plus) fx.push({ k: 'text', x: e.x, y: e.y + 1.2, t: 0, life: 1.1, s: '+' + e.plus + ' s' });
              if (e.chain >= 2 && W.got === W.need) F.flash(e.chain + 1 + ' in a row', 1200, 0.3);
              F.buzz(12);
            } else { F.play('coin', { up: Math.min(8, W.bonus) }); fx.push({ k: 'text', x: e.x, y: e.y, t: 0, life: 0.9, s: '+1' }); }
            break;
          case 'nope': F.play('bad'); if (a) S.bleat(a.kind, 0.9, panOf(a.x)); fx.push({ k: 'text', x: e.x, y: e.y, t: 0, life: 1, s: e.why === 'lamb' ? 'lamb!' : 'wrong gate' }); break;
          case 'burst':
            if (a) { S.bleat(a.kind, 1, panOf(a.x)); for (let i = 0; i < 4; i++) fx.push({ k: 'dust', x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), t: 0, life: 0.6, r: 0.35 + Math.random() * 0.3 }); }
            if (!K.still()) { shake = Math.max(shake, 3); if (stop <= 0) stop = 0.06; }
            break;
          case 'bark': S.bark(panOf(e.x)); fx.push({ k: 'bark', x: e.x, y: e.y, t: 0, life: 0.45 }); F.buzz(8); break;
          case 'peck': S.honk(panOf(e.x)); shake = Math.max(shake, 4); fx.push({ k: 'star', x: e.x, y: e.y, t: 0, life: 0.6 }); break;
          case 'honk': S.honk(0); break;
          case 'butt': F.play('thud'); shake = Math.max(shake, 7); stop = 0.08; fx.push({ k: 'star', x: e.x, y: e.y, t: 0, life: 0.8 }); break;
          case 'snort': if (a) S.bleat('ram', 1, panOf(a.x)); break;
          case 'bump': F.play('thud'); shake = Math.max(shake, 5); fx.push({ k: 'star', x: e.x, y: e.y, t: 0, life: 0.8 }); break;
          case 'clop': S.clop(e.dir > 0 ? -0.7 : 0.7); break;
          case 'creak': F.play('slide'); break;
          case 'howl': S.howl(); break;
          case 'yelp': F.play('hit'); break;
          case 'taken': if (a) S.bleat(a.kind, 1, panOf(e.x)); fx.push({ k: 'dust', x: e.x, y: e.y, t: 0, life: 0.7, r: 0.7 }); break;
          case 'drop': S.bleat('ewe', 0.3, panOf(e.x)); F.play('pop'); for (let i = 0; i < 6; i++) fx.push({ k: 'dust', x: e.x + (Math.random() - 0.5) * 3, y: e.y + (Math.random() - 0.5) * 3, t: 0, life: 0.6, r: 0.4 + Math.random() * 0.3 }); break;
          case 'shift': F.play('slide'); F.flash('The gates move', 900, 0.3); break;
          case 'bleat': if (a && W.t - bleatT > 0.5) { bleatT = W.t; S.bleat(a.kind, e.s, panOf(a.x)); } break;
        }
      });
    }
    // a painted token flies from the gate to where it is counted
    function fly(x, y, sel, html) {
      const to = F.q(sel); if (!to || K.still()) return;
      const r0 = F.root.getBoundingClientRect(), c = C.el.getBoundingClientRect(), p = toScreen(x, y), t = to.getBoundingClientRect();
      const n = K.el('div', { class: 'sd-fly', html }); F.root.append(n);
      const x0 = c.left - r0.left + p[0] - 10, y0 = c.top - r0.top + p[1] - 10, x1 = t.left - r0.left + t.width / 2 - 10, y1 = t.top - r0.top + t.height / 2 - 10;
      F.tween(520, k => { const e = 1 - Math.pow(1 - k, 2); n.style.transform = 'translate(' + (x0 + (x1 - x0) * e) + 'px,' + (y0 + (y1 - y0) * e - Math.sin(k * PI) * 40) + 'px) scale(' + (1.4 - k * 0.4) + ')'; }, () => n.remove());
    }

    // ---- the bar on top
    function hud(all) {
      if (!run) return;
      const W = run.W, L = run.L, q = s => F.q('[data-v="' + s + '"]');
      if (all) {
        q('no').textContent = run.mode === 'field' ? 'Field ' + run.def.no : run.mode === 'daily' ? 'Daily' : 'Endless';
        q('name').textContent = L.name;
        q('gk').textContent = run.mode === 'rush' ? 'In' : 'Through';
        q('tk').textContent = run.mode === 'rush' ? 'Time' : 'Par ' + K.clock(L.par * W.D.time * 1000);
      }
      if (run.mode === 'rush') {
        const k = String(W.got) + (D.state.rush ? ' · best ' + Math.max(D.state.rush, W.got) : '');
        if (q('got').textContent !== k) q('got').textContent = k;
        const left = W.rush.left, l = left < 8 ? left.toFixed(1) : String(Math.ceil(left));
        if (q('time').textContent !== l) q('time').textContent = l;
        F.root.classList.toggle('sd-low', W.started && !run.over && left < 8);
        return;
      }
      const marks = W.sheep.filter(a => a.mark), key = marks.map(a => a.out >= 0 ? 1 : 0).join('');
      if (run.tokKey !== key) { run.tokKey = key; q('got').innerHTML = marks.map(a => token(a.mark, a.out >= 0)).join(''); q('got').setAttribute('aria-label', W.got + ' of ' + W.need + ' through'); }
      const t = K.clock(W.clock * 1000); if (q('time').textContent !== t) q('time').textContent = t;
      F.root.classList.toggle('sd-late', W.clock > L.par * W.D.time);
    }

    // ---- the end of a field
    function finish() {
      const W = run.W, L = run.L;
      run.over = true; run.endT = performance.now(); ptr = null;
      hud();
      if (run.mode === 'rush') {
        const best = W.got > D.state.rush;
        if (best) { D.state.rush = W.got; D.save(); }
        F.root.classList.remove('sd-low');
        F.play(best ? 'win' : 'lose');
        F.later(() => { if (!run || !run.over) return; F.result({ title: 'Time’s up', html: '', party: best && W.got >= 5, rows: [['Painted sheep in', String(W.got), best], ['Best', String(Math.max(D.state.rush, W.got))], ['Lasted', K.clock(W.clock * 1000)]], buttons: [{ label: 'Fields', run: () => { fieldsSheet(); return false; } }, { label: 'Again', icon: 'restart', go: true, run: () => begin('rush') }] }); }, 700);
        return;
      }
      const m = Game.stars(W), n = Game.count(m);
      let best = false;
      if (run.mode === 'field') {
        const was = D.state.f[L.id];
        best = !!was && was.t > 0 && W.clock < was.t;
        D.state.f[L.id] = { m: (was ? was.m : 0) | m, t: was && was.t ? Math.min(was.t, Math.round(W.clock * 10) / 10) : Math.round(W.clock * 10) / 10 };
      } else {
        const was = D.state.d[today];
        D.state.d[today] = { t: was ? Math.min(was.t, Math.round(W.clock * 10) / 10) : Math.round(W.clock * 10) / 10, m: (was ? was.m : 0) | m };
        K.daily(ID, K.clock(W.clock * 1000));
      }
      D.save();
      S.bell(W.chain + 1, 0); F.play('win', { after: 0.25 });
      const par = K.clock(L.par * W.D.time * 1000);
      const chips = '<div class="sd-medals">' + [['All in', 1], ['Under ' + par, 2], ['Nobody scattered', 4]].map(c => '<span class="sd-medal' + (m & c[1] ? ' on' : '') + '">' + K.icon(m & c[1] ? 'check' : 'x') + K.esc(c[0]) + '</span>').join('') + '</div>';
      const rows = [['Time', K.clock(W.clock * 1000), best]];
      if (W.bonus) rows.push(['Bonus', '+' + W.bonus]);
      if (W.scatter) rows.push(['Scattered', String(W.scatter)]);
      const last = run.mode === 'field' && idx(L.id) === FIELDS.length - 1;
      F.later(() => {
        if (!run || !run.over) return;
        F.result({ title: run.mode === 'daily' ? 'Daily field' : L.name, stars: n, html: chips, rows, party: n === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => again() }, { label: run.mode === 'daily' ? 'Fields' : last ? 'Rush' : 'Next', icon: 'next', go: true, run: () => { if (run.mode === 'daily') { fieldsSheet(); return false; } next(); } }] });
      }, 650);
    }
    function failed() {
      run.over = true; run.endT = performance.now(); ptr = null;
      F.play('lose'); shake = 6; F.coach.done();
      F.say('The wolf took a painted sheep. Tap to try again.');
    }

    // =========================================================================
    // Painting
    // =========================================================================
    function paintGround() {
      const k = C.k, c = document.createElement('canvas');
      c.width = Math.round(V.w * k); c.height = Math.round(V.h * k);
      const g = c.getContext('2d'), L = run.L, r = K.rng('grass:' + L.seed);
      g.scale(k, k);
      // around the field: thick hedge country
      g.fillStyle = '#33502b'; g.fillRect(0, 0, V.w, V.h);
      g.save(); world(g);
      const px = 1 / V.s;
      for (let i = 0; i < 260; i++) { const x = -3 + r() * (FW + 6), y = -3 + r() * (FH + 6); if (x > 0 && x < FW && y > 0 && y < FH) continue; g.fillStyle = ['#2c4826', '#3b5d31', '#456a37'][i % 3]; g.beginPath(); g.arc(x, y, 0.5 + r() * 0.9, 0, 7); g.fill(); }
      // lanes beyond the gates
      L.gates.forEach(q => { g.fillStyle = '#a88f62'; const w = q.w * 0.8; if (q.side === 'n' || q.side === 's') g.fillRect(q.x - w / 2, q.side === 'n' ? -6 : FH, w, 6); else g.fillRect(q.side === 'w' ? -6 : FW, q.y - w / 2, 6, w); });
      // the grass
      const grd = g.createLinearGradient(0, 0, FW, FH); grd.addColorStop(0, '#86ad57'); grd.addColorStop(1, '#749d49');
      g.fillStyle = grd; g.fillRect(0, 0, FW, FH);
      for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? 'rgba(170,205,110,.16)' : 'rgba(70,110,40,.09)'; g.beginPath(); g.ellipse(r() * FW, r() * FH, 0.8 + r() * 2.2, 0.4 + r() * 1, r() * 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(60,95,35,.45)'; g.lineWidth = px * 1.2;
      for (let i = 0; i < 220; i++) { const x = r() * FW, y = r() * FH; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.1, y - 0.3); g.moveTo(x + 0.12, y); g.lineTo(x + 0.18, y - 0.26); g.stroke(); }
      for (let i = 0; i < 26; i++) { g.fillStyle = ['#fff7d0', '#f3d24a', '#ffffff'][i % 3]; g.beginPath(); g.arc(r() * FW, r() * FH, px * 1.8, 0, 7); g.fill(); }
      if (L.ring) { g.fillStyle = 'rgba(235,222,170,.35)'; g.beginPath(); g.arc(L.ring.x, L.ring.y, L.ring.r, 0, 7); g.fill(); g.fillStyle = '#9b958a'; for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; g.beginPath(); g.ellipse(L.ring.x + Math.cos(a) * L.ring.r, L.ring.y + Math.sin(a) * L.ring.r, 0.28, 0.2, a, 0, 7); g.fill(); } }
      // mud and ice
      L.mud.forEach(m => { g.fillStyle = '#6b5233'; blob(g, m.x, m.y, m.r, r); g.fillStyle = 'rgba(140,110,70,.6)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(m.x + (r() - 0.5) * m.r, m.y + (r() - 0.5) * m.r, 0.35, 0.2, r() * 3, 0, 7); g.fill(); } });
      L.ice.forEach(m => { g.fillStyle = '#cfe6f2'; blob(g, m.x, m.y, m.r, r); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = px * 2; for (let i = 0; i < 5; i++) { const x = m.x + (r() - 0.6) * m.r, y = m.y + (r() - 0.5) * m.r; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.2, y - 0.5); g.stroke(); } });
      // the road
      if (L.road) { const y = L.road.y; g.fillStyle = '#b09a6e'; g.fillRect(-1, y - 1.5, FW + 2, 3); g.fillStyle = 'rgba(90,70,40,.35)'; g.fillRect(-1, y - 0.9, FW + 2, 0.25); g.fillRect(-1, y + 0.65, FW + 2, 0.25); }
      // water
      if (L.stream) {
        const s = L.stream; g.fillStyle = '#5b7f3d'; g.fillRect(0, s.y - s.w / 2 - 0.3, FW, s.w + 0.6);
        g.fillStyle = '#4c8fb8'; g.fillRect(0, s.y - s.w / 2, FW, s.w);
        g.strokeStyle = 'rgba(220,240,255,.45)'; g.lineWidth = px * 1.5; for (let i = 0; i < 18; i++) { const x = r() * FW, y = s.y + (r() - 0.5) * s.w * 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 0.4, y - 0.15, x + 0.8, y); g.stroke(); }
        s.br.forEach(b => { g.fillStyle = '#8a6440'; g.fillRect(b.x - b.w / 2, s.y - s.w / 2 - 0.4, b.w, s.w + 0.8); g.strokeStyle = '#6c4c30'; g.lineWidth = px * 1.2; for (let y = s.y - s.w / 2 - 0.4; y < s.y + s.w / 2 + 0.4; y += 0.5) { g.beginPath(); g.moveTo(b.x - b.w / 2, y); g.lineTo(b.x + b.w / 2, y); g.stroke(); } g.fillStyle = '#4b3420'; g.fillRect(b.x - b.w / 2 - 0.15, s.y - s.w / 2 - 0.5, 0.22, s.w + 1); g.fillRect(b.x + b.w / 2 - 0.07, s.y - s.w / 2 - 0.5, 0.22, s.w + 1); });
      }
      L.ponds.forEach(p => { g.fillStyle = '#5d7d3a'; g.beginPath(); g.arc(p.x, p.y, p.r + 0.35, 0, 7); g.fill(); const pg = g.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 0, p.x, p.y, p.r); pg.addColorStop(0, '#6aaed0'); pg.addColorStop(1, '#3f7ea6'); g.fillStyle = pg; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.strokeStyle = '#3f6a2c'; g.lineWidth = px * 1.6; for (let i = 0; i < 9; i++) { const a = r() * PI * 2, x = p.x + Math.cos(a) * p.r, y = p.y + Math.sin(a) * p.r; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5 - 0.3); g.stroke(); } });
      // hedges and fences
      L.walls.forEach(w => {
        const dx = w[2] - w[0], dy = w[3] - w[1], l = hyp(dx, dy), n = Math.max(1, Math.round(l / 0.55));
        if (w.k === 'hedge') { for (let i = 0; i <= n; i++) { const x = w[0] + dx * i / n, y = w[1] + dy * i / n; g.fillStyle = '#2f4f27'; g.beginPath(); g.arc(x, y, 0.62, 0, 7); g.fill(); } for (let i = 0; i <= n; i++) { const x = w[0] + dx * i / n, y = w[1] + dy * i / n; g.fillStyle = i % 2 ? '#3f6a32' : '#4a7838'; g.beginPath(); g.arc(x + 0.08, y - 0.1, 0.42, 0, 7); g.fill(); } }
        else { g.strokeStyle = '#7a5a3a'; g.lineWidth = 0.14; g.lineCap = 'round'; g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(w[2], w[3]); g.stroke(); g.fillStyle = '#5a3f27'; for (let i = 0; i <= Math.round(l / 1.5); i++) { const t = i / Math.max(1, Math.round(l / 1.5)); g.fillRect(w[0] + dx * t - 0.13, w[1] + dy * t - 0.13, 0.26, 0.26); } }
      });
      g.restore();
      return c;
    }
    function blob(g, x, y, R, r) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * PI * 2, q = R * (0.85 + r() * 0.25); i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }

    function draw() {
      if (!run || !V.w) return;
      if (run.W.L !== run.L) { run.L = run.W.L; ground = null; veil = null; }     // in Rush the gates move
      const g = C.clear(), W = run.W, L = run.L, now = performance.now() / 1000;
      if (!ground) ground = paintGround();
      g.save();
      if (shake > 0) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      g.drawImage(ground, 0, 0, V.w, V.h);
      g.save(); world(g);
      const px = 1 / V.s;
      L.gates.forEach((q, k) => gate(g, q, W.gateO[k], now, px));
      W.geese.forEach(a => big(g, a.x, a.y, 1.8, () => goose1(g, a)));
      const order = W.sheep.filter(a => !a.taken && (a.out < 0 || a.outT < 1.6));
      order.forEach(a => big(g, a.x, a.y, BIG, () => sheep(g, a, W, now, px / BIG)));
      big(g, W.dog.x, W.dog.y, BIG, () => dog(g, W.dog, now, px / BIG));
      if (W.wolf && W.wolf.mode !== 'wait' && W.wolf.mode !== 'gone') wolf(g, W.wolf);
      if (W.cart && (W.cart.on || W.cart.warned)) cart(g, W.cart, now);
      fx.forEach(f => effect(g, f, px));
      g.restore();
      if (L.fog || L.night) overlay(g, W, L, now);
      // words that fly up, upright on any screen
      fx.forEach(f => { if (f.k !== 'text') return; const p = toScreen(f.x, f.y), k = f.t / f.life; g.globalAlpha = 1 - k * k; g.font = '700 14px ' + K.colors().font; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(30,40,20,.7)'; g.strokeText(f.s, p[0], p[1] - 14 - k * 26); g.fillStyle = '#fff'; g.fillText(f.s, p[0], p[1] - 14 - k * 26); g.globalAlpha = 1; });
      g.restore();
      if (run.over && W.fail) {
        g.fillStyle = 'rgba(12,16,30,.55)'; g.fillRect(0, 0, V.w, V.h);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 20px ' + K.colors().font; g.fillText('The wolf got a painted one', V.w / 2, V.h / 2 - 8);
        g.font = '600 15px ' + K.colors().font; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Tap to try again', V.w / 2, V.h / 2 + 20);
      }
    }
    // fog and night: a sheet over the field with a hole where the dog sees
    function overlay(g, W, L, now) {
      if (!veil || veil.width !== C.el.width) { veil = document.createElement('canvas'); veil.width = C.el.width; veil.height = C.el.height; }
      const v = veil.getContext('2d'), k = C.k, d = W.dog, p = toScreen(d.x, d.y);
      v.setTransform(k, 0, 0, k, 0, 0); v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, V.w, V.h);
      v.fillStyle = L.night ? 'rgba(8,14,34,.8)' : 'rgba(214,220,222,.93)'; v.fillRect(0, 0, V.w, V.h);
      v.globalCompositeOperation = 'destination-out';
      const hole = (x, y, R) => { const q = v.createRadialGradient(x, y, R * 0.35, x, y, R); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); v.fillStyle = q; v.beginPath(); v.arc(x, y, R, 0, 7); v.fill(); };
      hole(p[0], p[1], (L.night ? 6.5 : 6.2) * V.s);
      L.gates.forEach(q => { const s = toScreen(q.x - q.nx * 0.6, q.y - q.ny * 0.6); hole(s[0], s[1], 3.2 * V.s); });
      if (L.night) W.sheep.forEach(a => { if (a.out < 0 && !a.taken && hyp(a.x - d.x, a.y - d.y) < 9) { const s = toScreen(a.x, a.y); hole(s[0], s[1], 1.3 * V.s); } });
      g.drawImage(veil, 0, 0, V.w, V.h);
      g.save(); world(g);
      // eyes in the dark, bells in the fog
      W.sheep.forEach(a => {
        if (a.out >= 0 || a.taken) return;
        if (L.night) { g.fillStyle = 'rgba(235,240,170,.9)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(a.x + (a.hx * 0.62 * a.size - a.hy * sd * 0.16) * BIG, a.y + (a.hy * 0.62 * a.size + a.hx * sd * 0.16) * BIG, 0.08, 0, 7); g.fill(); }); }
        if (a.mark && L.fog) {
          const ph = ((now + a.bell) % 1.6) / 1.6;
          if (hyp(a.x - d.x, a.y - d.y) > 5) { g.strokeStyle = K.alpha(MARK[a.mark], 0.8 * (1 - ph)); g.lineWidth = 0.12; g.beginPath(); g.arc(a.x, a.y, 0.4 + ph * 1.8, 0, 7); g.stroke(); g.fillStyle = MARK[a.mark]; g.beginPath(); g.arc(a.x, a.y, 0.18, 0, 7); g.fill(); }
          if (ph < run.lastPh && hyp(a.x - d.x, a.y - d.y) > 5 && Math.random() < 0.35) S.tinkle(panOf(a.x));
        }
      });
      if (L.fog) run.lastPh = ((now + (W.sheep[0] ? W.sheep[0].bell : 0)) % 1.6) / 1.6;
      const w = W.wolf;
      if (L.night && w && w.mode !== 'wait' && w.mode !== 'gone') { g.fillStyle = 'rgba(255,214,90,.95)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(w.x + w.hx * 0.75 - w.hy * sd * 0.18, w.y + w.hy * 0.75 + w.hx * sd * 0.18, 0.09, 0, 7); g.fill(); }); }
      g.restore();
    }

    function gate(g, q, o, now, px) {
      // the posts, each with a painted flag; a gate that swings shows its leaf
      const tx = q.ny !== 0 ? 1 : 0, ty = q.nx !== 0 ? 1 : 0;
      [[q.ax, q.ay, -1], [q.bx, q.by, 1]].forEach(p => {
        g.fillStyle = 'rgba(20,30,10,.35)'; g.beginPath(); g.arc(p[0] + 0.12, p[1] + 0.15, 0.52, 0, 7); g.fill();
        g.fillStyle = '#5a3f27'; g.beginPath(); g.arc(p[0], p[1], 0.46, 0, 7); g.fill();
        g.fillStyle = '#8a6441'; g.beginPath(); g.arc(p[0] - 0.07, p[1] - 0.07, 0.3, 0, 7); g.fill();
      });
      if (q.swing || run.L.rush) {                                     // a wooden gate hinged on the first post, swung out when open
        const ux = (q.bx - q.ax) / q.w, uy = (q.by - q.ay) / q.w, th = o * PI * 0.5, l = q.w - 0.3;
        const lx = Math.cos(th) * ux + Math.sin(th) * q.nx, ly = Math.cos(th) * uy + Math.sin(th) * q.ny, sx = -ly * 0.16, sy = lx * 0.16;
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(20,30,10,.3)'; g.lineWidth = 0.34; g.beginPath(); g.moveTo(q.ax + 0.1, q.ay + 0.12); g.lineTo(q.ax + lx * l + 0.1, q.ay + ly * l + 0.12); g.stroke();
        g.strokeStyle = '#e3d2a8'; g.lineWidth = 0.13; [-1, 1].forEach(k => { g.beginPath(); g.moveTo(q.ax + sx * k, q.ay + sy * k); g.lineTo(q.ax + lx * l + sx * k, q.ay + ly * l + sy * k); g.stroke(); });
        g.strokeStyle = '#a3804f'; g.lineWidth = 0.1; for (let t = 0.25; t < 1; t += 0.25) { g.beginPath(); g.moveTo(q.ax + lx * l * t - sx, q.ay + ly * l * t - sy); g.lineTo(q.ax + lx * l * t + sx, q.ay + ly * l * t + sy); g.stroke(); }
      }
      // the flag: red with a stripe, blue with a spot, or a plain white one
      const f = q.mark ? MARK[q.mark] : '#f2efe6', wave = K.still() ? 0 : Math.sin(now * 3 + q.x) * 0.12;
      [[q.ax, q.ay], [q.bx, q.by]].forEach(p => {
        const bx = p[0] - q.nx * 0.25, by = p[1] - q.ny * 0.25, dx = -q.nx * 1.5 + tx * wave, dy = -q.ny * 1.5 + ty * wave, sx = tx * 0.6, sy = ty * 0.6;
        g.fillStyle = f; g.beginPath(); g.moveTo(bx - sx, by - sy); g.lineTo(bx + dx, by + dy); g.lineTo(bx + sx, by + sy); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = px; g.stroke();
        if (q.mark === 1) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(bx + dx * 0.3 - sx * 0.7, by + dy * 0.3 - sy * 0.7); g.lineTo(bx + dx * 0.55 - sx * 0.45, by + dy * 0.55 - sy * 0.45); g.lineTo(bx + dx * 0.55 + sx * 0.45, by + dy * 0.55 + sy * 0.45); g.lineTo(bx + dx * 0.3 + sx * 0.7, by + dy * 0.3 + sy * 0.7); g.fill(); }
        if (q.mark === 2) { g.fillStyle = '#fff'; g.beginPath(); g.arc(bx + dx * 0.35, by + dy * 0.35, 0.24, 0, 7); g.fill(); }
      });
      // a soft glow in the gap while it is open: the way out
      if (o > 0.5) { const gx = q.x - q.nx * 0.5, gy = q.y - q.ny * 0.5, a = 0.12 + 0.08 * Math.sin(now * 3); g.fillStyle = K.alpha(q.mark ? MARK[q.mark] : '#fff7c8', a); g.beginPath(); g.ellipse(gx, gy, q.ny ? q.w / 2 : 1.1, q.nx ? q.w / 2 : 1.1, 0, 0, 7); g.fill(); }
    }

    function sheep(g, a, W, now, px) {
      const s = a.size, ang = Math.atan2(a.hy, a.hx), hx = Math.cos(ang), hy = Math.sin(ang), len = 1.3 * s, wid = 0.92 * s;
      const black = a.kind === 'black', lamb = a.kind === 'lamb', ram = a.kind === 'ram', moving = a.spd > 0.3;
      const fade = a.out >= 0 ? Math.max(0, 1 - a.outT / 1.6) : 1;
      g.globalAlpha = fade;
      const hop = a.hop > 0 ? Math.sin(Math.min(1, a.hop / 0.55) * PI) : 0, lift = hop * 0.45 + (lamb && moving ? Math.abs(Math.sin(a.leg * 2.2)) * 0.12 : 0);
      g.fillStyle = 'rgba(25,35,15,.25)'; g.beginPath(); g.ellipse(a.x + 0.16, a.y + 0.2, len * 0.5, wid * 0.48, ang, 0, 7); g.fill();
      const x = a.x - lift * 0.3, y = a.y - lift, sc = 1 + hop * 0.12;
      if (moving) {
        g.strokeStyle = black ? '#1e1b18' : '#3a332b'; g.lineWidth = Math.max(px * 1.4, 0.09 * s); g.lineCap = 'round';
        for (let i = 0; i < 4; i++) { const fwd = (i < 2 ? 0.3 : -0.28) * len, side = (i % 2 ? 1 : -1) * wid * 0.32, sw = Math.sin(a.leg * 2 + (i === 0 || i === 3 ? 0 : PI)) * 0.16 * Math.min(1, a.spd / 1.5); g.beginPath(); g.moveTo(x + hx * fwd - hy * side, y + hy * fwd + hx * side); g.lineTo(x + hx * (fwd + sw) - hy * side * 1.25, y + hy * (fwd + sw) + hx * side * 1.25); g.stroke(); }
      }
      const base = black ? '#3d3833' : WOOL[(a.tone * 4) | 0], dark = black ? '#211d1a' : '#b9a685', light = black ? '#5a534c' : '#fffcf3';
      const fleece = (dy, k) => {
        g.beginPath();
        const n = lamb ? 8 : 11;
        for (let i = 0; i < n; i++) { const t = i / n * PI * 2, ex = Math.cos(t) * len * 0.4 * k * sc, ey = Math.sin(t) * wid * 0.38 * k * sc, qx = x + hx * ex - hy * ey, qy = y + dy + hy * ex + hx * ey, rr = wid * (0.21 + ((i * 7 + (a.tone * 10 | 0)) % 3) * 0.025) * k * sc; g.moveTo(qx + rr, qy); g.arc(qx, qy, rr, 0, 7); }
        g.moveTo(x + len * 0.45, y + dy); g.ellipse(x, y + dy, len * 0.43 * k * sc, wid * 0.41 * k * sc, ang, 0, 7);
        g.fill();
      };
      g.fillStyle = dark; fleece(0.07, 1.02);
      g.fillStyle = base; fleece(0, 1);
      g.fillStyle = K.alpha(light, black ? 0.4 : 0.8); g.beginPath(); g.ellipse(x - hx * len * 0.06 - 0.04, y - 0.06, len * 0.25, wid * 0.2, ang, 0, 7); g.fill();
      // the paint: a red stripe across the back, or a big blue spot
      if (a.mark === 1) { g.save(); g.translate(x - hx * len * 0.05, y - hy * len * 0.05); g.rotate(ang); g.fillStyle = MARK[1]; K.rr(g, -0.17 * s, -wid * 0.42, 0.34 * s, wid * 0.84, 0.12); g.fill(); g.restore(); }
      if (a.mark === 2) { g.fillStyle = MARK[2]; g.beginPath(); g.arc(x - hx * len * 0.05, y - hy * len * 0.05, wid * 0.27, 0, 7); g.fill(); }
      // the head; offended after a fright
      const off = a.huff > 0, hd = len * 0.55, hxp = x + hx * hd, hyp2 = y + hy * hd, hw = (lamb ? 0.36 : 0.3) * s;
      const face = black ? '#1d1a17' : ram ? '#5d4f42' : ['#2b2621', '#3a322b', '#d5c4aa', '#2b2621'][(a.tone * 4) | 0];
      g.fillStyle = face === '#d5c4aa' ? '#b8a283' : face;
      [-1, 1].forEach(sd => { const back = off || a.s > 0.5 ? 0.6 : 0, ex = hxp - hx * hw * (0.4 + back * 0.3) - hy * sd * hw * 0.62, ey = hyp2 - hy * hw * (0.4 + back * 0.3) + hx * sd * hw * 0.62; g.beginPath(); g.ellipse(ex - hy * sd * hw * 0.4, ey + hx * sd * hw * 0.4, hw * 0.55, hw * 0.22, ang + sd * (PI / 2 - 0.4 + back), 0, 7); g.fill(); });
      if (ram) { g.strokeStyle = '#d1bc90'; g.lineWidth = 0.13; [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp - hx * hw * 0.2 - hy * sd * hw * 0.8, hyp2 - hy * hw * 0.2 + hx * sd * hw * 0.8, hw * 0.55, ang + sd * 0.3, ang + sd * 0.3 + PI * 1.5 * sd, sd < 0); g.stroke(); }); }
      g.fillStyle = face; g.beginPath(); g.ellipse(hxp + hx * hw * 0.2, hyp2 + hy * hw * 0.2, hw * 0.95, hw * 0.68, ang, 0, 7); g.fill();
      if (!black) { g.fillStyle = light; g.beginPath(); g.arc(hxp - hx * hw * 0.7, hyp2 - hy * hw * 0.7, hw * 0.36, 0, 7); g.fill(); }
      // eyes: two dots, squeezed to lines when offended
      g.fillStyle = face === '#d5c4aa' ? '#2b2621' : '#fff'; g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(px, 0.05);
      [-1, 1].forEach(sd => { const ex = hxp + hx * hw * 0.35 - hy * sd * hw * 0.38, ey = hyp2 + hy * hw * 0.35 + hx * sd * hw * 0.38; if (off) { g.beginPath(); g.moveTo(ex - hx * 0.07 - hy * sd * 0.05, ey - hy * 0.07 + hx * sd * 0.05); g.lineTo(ex + hx * 0.07 + hy * sd * 0.05, ey + hy * 0.07 - hx * sd * 0.05); g.stroke(); } else { g.beginPath(); g.arc(ex, ey, Math.max(px * 1.1, 0.055), 0, 7); g.fill(); } });
      // a huff above the head
      if (off && !K.still()) { const k = 1 - a.huff / 2.6; g.strokeStyle = 'rgba(255,255,255,' + (0.9 - k * 0.8) + ')'; g.lineWidth = 0.07; for (let i = -1; i <= 1; i++) { const bx = hxp + hx * 0.4 + i * 0.25 * -hy, by = hyp2 + hy * 0.4 + i * 0.25 * hx - 0.3 - k * 0.5; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + i * 0.12, by - 0.28); g.stroke(); } }
      // the ram warns before it charges
      if (ram && a.temper > 0.35) { g.strokeStyle = K.alpha('#ff6a3d', 0.5 + 0.4 * Math.sin(now * 14)); g.lineWidth = 0.1; g.beginPath(); g.arc(x, y, len * 0.75, 0, 7); g.stroke(); }
      if (a.nope > 0) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.1; const k2 = a.nope / 1.2; g.beginPath(); g.arc(x, y, len * (1.2 - k2 * 0.4), 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }

    function dog(g, d, now, px) {
      const ang = Math.atan2(d.hy, d.hx), hx = Math.cos(ang), hy = Math.sin(ang), lie = d.lie > 0.5 && d.spd < 0.6, sprint = d.spd > 6;
      const len = 1.25 * (sprint ? 1.15 : 1), wid = 0.5, coat = '#1f1d1c', white = '#f4efe4', tan = '#b5763a';
      g.fillStyle = 'rgba(25,35,15,.3)'; g.beginPath(); g.ellipse(d.x + 0.16, d.y + 0.2, len * 0.55, wid * 0.8, ang, 0, 7); g.fill();
      const x = d.x, y = d.y, ph = d.leg * (sprint ? 1.6 : 2.4);
      if (!lie) {
        g.lineWidth = Math.max(px * 1.4, 0.1); g.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const front = i < 2, sd = i % 2 ? 1 : -1, sw = sprint ? Math.sin(ph + (front ? 0 : PI) + sd * 0.25) * 0.42 : d.spd > 0.3 ? Math.sin(ph + (front ? 0 : PI) + (sd > 0 ? PI : 0)) * 0.24 : 0;
          const fwd = (front ? 0.34 : -0.3) * len, side = sd * wid * 0.5;
          g.strokeStyle = front ? white : coat; g.beginPath(); g.moveTo(x + hx * fwd - hy * side * 0.8, y + hy * fwd + hx * side * 0.8); g.lineTo(x + hx * (fwd + sw) - hy * side * 1.2, y + hy * (fwd + sw) + hx * side * 1.2); g.stroke();
        }
      }
      // tail, up and waving when happy, streaming when it runs
      const wag = K.still() ? 0 : Math.sin(now * (d.spd > 1 ? 5 : 10)) * (lie ? 0.25 : 0.55), tx = x - hx * len * 0.5, ty = y - hy * len * 0.5;
      const ex = tx - hx * 0.55 + hy * wag * 0.4, ey = ty - hy * 0.55 - hx * wag * 0.4;
      g.strokeStyle = coat; g.lineWidth = 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - hx * 0.3 - hy * wag * 0.3, ty - hy * 0.3 + hx * wag * 0.3, ex, ey); g.stroke();
      g.strokeStyle = white; g.lineWidth = 0.13; g.beginPath(); g.moveTo(ex + hx * 0.12, ey + hy * 0.12); g.lineTo(ex, ey); g.stroke();
      const bl = lie ? len * 0.8 : len;
      g.fillStyle = coat; g.beginPath(); g.ellipse(x, y, bl / 2, wid / 2 * (lie ? 1.35 : 1), ang, 0, 7); g.fill();
      g.fillStyle = white; g.beginPath(); g.ellipse(x + hx * bl * 0.3, y + hy * bl * 0.3, bl * 0.18, wid * 0.42, ang, 0, 7); g.fill();
      if (lie) { g.strokeStyle = white; g.lineWidth = 0.1; [-1, 1].forEach(sd => { const sx = x + hx * bl * 0.38 - hy * sd * wid * 0.3, sy = y + hy * bl * 0.38 + hx * sd * wid * 0.3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + hx * 0.35, sy + hy * 0.35); g.stroke(); }); }
      const hd = bl * 0.56 + (lie ? 0.12 : 0), hxp = x + hx * hd, hyp2 = y + hy * hd, hr = 0.29;
      g.fillStyle = coat; g.beginPath(); g.arc(hxp, hyp2, hr, 0, 7); g.fill();
      g.fillStyle = white; g.beginPath(); g.ellipse(hxp + hx * hr * 0.85, hyp2 + hy * hr * 0.85, hr * 0.6, hr * 0.42, ang, 0, 7); g.fill();
      g.fillStyle = '#151312'; g.beginPath(); g.arc(hxp + hx * hr * 1.4, hyp2 + hy * hr * 1.4, Math.max(px, hr * 0.2), 0, 7); g.fill();
      g.fillStyle = tan; [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp + hx * hr * 0.2 - hy * sd * hr * 0.45, hyp2 + hy * hr * 0.2 + hx * sd * hr * 0.45, Math.max(px, hr * 0.17), 0, 7); g.fill(); });
      [-1, 1].forEach(sd => { const up = sd < 0 && !lie, ex2 = hxp - hx * hr * 0.4 - hy * sd * hr * 0.8, ey2 = hyp2 - hy * hr * 0.4 + hx * sd * hr * 0.8; g.fillStyle = coat; g.beginPath(); g.ellipse(ex2, ey2, hr * (up ? 0.42 : 0.5), hr * 0.26, ang + sd * (up ? 0.6 : 1.3), 0, 7); g.fill(); });
      if (d.mud > 0.1) { g.fillStyle = K.alpha('#6b5233', d.mud * 0.8); [-1, 1].forEach(sd => { g.beginPath(); g.arc(x - hy * sd * wid * 0.45, y + hx * sd * wid * 0.45, 0.12, 0, 7); g.fill(); }); }
      if (d.stun > 0) { g.strokeStyle = 'rgba(255,240,170,.95)'; g.lineWidth = 0.07; for (let i = 0; i < 3; i++) { const a = now * 7 + i * 2.1; g.beginPath(); g.arc(hxp + Math.cos(a) * 0.4, hyp2 + Math.sin(a) * 0.4, 0.09, 0, 7); g.stroke(); } }
      if (now - run.W.dog.barkT * 0 < 0) return;
    }
    // the animals are drawn a size up from their bodies in the rules, so they read on a phone
    const BIG = 1.25;
    function big(g, x, y, k, fn) { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); fn(); g.restore(); }
    function goose1(g, a) {
      const ang = Math.atan2(a.hy, a.hx), hx = Math.cos(ang), hy = Math.sin(ang), chase = a.mode === 'chase';
      g.fillStyle = 'rgba(25,35,15,.25)'; g.beginPath(); g.ellipse(a.x + 0.1, a.y + 0.12, 0.42, 0.24, ang, 0, 7); g.fill();
      if (chase || a.mode === 'flee') { g.fillStyle = '#e4e0d6'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(a.x - hy * sd * 0.34, a.y + hx * sd * 0.34, 0.42, 0.14, ang + sd * 0.9, 0, 7); g.fill(); }); }
      g.fillStyle = '#f6f4ee'; g.beginPath(); g.ellipse(a.x, a.y, 0.4, 0.24, ang, 0, 7); g.fill();
      g.fillStyle = '#d7d1c4'; g.beginPath(); g.ellipse(a.x - hx * 0.12, a.y - hy * 0.12, 0.22, 0.14, ang, 0, 7); g.fill();
      const nx = a.x + hx * (chase ? 0.62 : 0.45), ny = a.y + hy * (chase ? 0.62 : 0.45);
      g.strokeStyle = '#f6f4ee'; g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x + hx * 0.2, a.y + hy * 0.2); g.lineTo(nx, ny); g.stroke();
      g.fillStyle = '#e88a2e'; g.beginPath(); g.moveTo(nx + hy * 0.06, ny - hx * 0.06); g.lineTo(nx + hx * 0.26, ny + hy * 0.26); g.lineTo(nx - hy * 0.06, ny + hx * 0.06); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.arc(nx - hy * 0.05, ny + hx * 0.05, 0.035, 0, 7); g.fill();
    }
    function wolf(g, w) {
      const ang = Math.atan2(w.hy, w.hx), hx = Math.cos(ang), hy = Math.sin(ang), len = 1.3, wid = 0.46, ph = w.leg * 2;
      g.fillStyle = 'rgba(25,35,15,.3)'; g.beginPath(); g.ellipse(w.x + 0.16, w.y + 0.2, len * 0.55, wid * 0.8, ang, 0, 7); g.fill();
      g.strokeStyle = '#5b5752'; g.lineWidth = 0.12; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const front = i < 2, sd = i % 2 ? 1 : -1, sw = w.spd > 0.2 ? Math.sin(ph + (front ? 0 : PI) + (sd > 0 ? PI : 0)) * 0.3 : 0, fwd = (front ? 0.36 : -0.32) * len, side = sd * wid * 0.5; g.beginPath(); g.moveTo(w.x + hx * fwd - hy * side * 0.8, w.y + hy * fwd + hx * side * 0.8); g.lineTo(w.x + hx * (fwd + sw) - hy * side * 1.2, w.y + hy * (fwd + sw) + hx * side * 1.2); g.stroke(); }
      g.strokeStyle = '#6e6862'; g.lineWidth = 0.24; g.beginPath(); g.moveTo(w.x - hx * len * 0.45, w.y - hy * len * 0.45); g.lineTo(w.x - hx * len * 0.95, w.y - hy * len * 0.95); g.stroke();
      g.fillStyle = '#7a746c'; g.beginPath(); g.ellipse(w.x, w.y, len / 2, wid / 2, ang, 0, 7); g.fill();
      g.fillStyle = '#9c958b'; g.beginPath(); g.ellipse(w.x + hx * len * 0.1, w.y + hy * len * 0.1, len * 0.28, wid * 0.28, ang, 0, 7); g.fill();
      const hxp = w.x + hx * len * 0.6, hyp2 = w.y + hy * len * 0.6, hr = 0.28;
      g.fillStyle = '#7a746c'; g.beginPath(); g.ellipse(hxp, hyp2, hr * 1.25, hr, ang, 0, 7); g.fill();
      g.fillStyle = '#5b5752'; [-1, 1].forEach(sd => { const ex = hxp - hx * hr * 0.5 - hy * sd * hr * 0.7, ey = hyp2 - hy * hr * 0.5 + hx * sd * hr * 0.7; g.beginPath(); g.moveTo(ex + hx * 0.15, ey + hy * 0.15); g.lineTo(ex - hx * 0.25 - hy * sd * 0.2, ey - hy * 0.25 + hx * sd * 0.2); g.lineTo(ex - hx * 0.15, ey - hy * 0.15); g.fill(); });
      g.fillStyle = '#2a2724'; g.beginPath(); g.arc(hxp + hx * hr * 1.25, hyp2 + hy * hr * 1.25, 0.06, 0, 7); g.fill();
    }
    function cart(g, c, now) {
      if (!c.on) { const x = c.dir > 0 ? 0.2 : FW - 0.2, a = 0.3 + 0.3 * Math.sin(now * 12); g.fillStyle = 'rgba(160,130,80,' + a + ')'; g.beginPath(); g.arc(x, c.y, 1.4, 0, 7); g.fill(); return; }
      const dir = c.dir, x = c.x, y = c.y, ph = c.leg * 2.2;
      g.fillStyle = 'rgba(25,35,15,.3)'; g.fillRect(x - 1.9 + 0.2, y - 1 + 0.25, 3.8, 2);
      // the horse in front
      const hx = x + dir * 1.9;
      g.strokeStyle = '#3e2a1c'; g.lineWidth = 0.14; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const sd = i % 2 ? 1 : -1, f = (i < 2 ? 0.45 : -0.45) + Math.sin(ph + i * PI / 2) * 0.22; g.beginPath(); g.moveTo(hx + dir * f * 0.7, y + sd * 0.2); g.lineTo(hx + dir * f, y + sd * 0.32); g.stroke(); }
      g.fillStyle = '#7a4f2e'; g.beginPath(); g.ellipse(hx, y, 0.9, 0.34, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx + dir * 0.95, y, 0.38, 0.2, 0, 0, 7); g.fill();
      g.fillStyle = '#3e2a1c'; g.fillRect(hx - 0.3, y - 0.07, 0.75, 0.14);
      // the cart with hay
      g.fillStyle = '#2c241c'; g.fillRect(x - 0.9, y - 1.05, 0.7, 0.2); g.fillRect(x - 0.9, y + 0.85, 0.7, 0.2);
      g.fillStyle = '#8e6a42'; g.fillRect(x - 1.4, y - 0.85, 2.4, 1.7);
      g.fillStyle = '#e0c46e'; K.rr(g, x - 1.3, y - 0.75, 2.2, 1.5, 0.5); g.fill();
      g.strokeStyle = 'rgba(160,120,40,.6)'; g.lineWidth = 0.05; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - 1 + i * 0.4, y - 0.55); g.lineTo(x - 0.8 + i * 0.4, y + 0.55); g.stroke(); }
    }
    function effect(g, f, px) {
      const k = f.t / f.life;
      if (f.k === 'dust') { g.fillStyle = 'rgba(214,200,160,' + (0.55 * (1 - k)) + ')'; g.beginPath(); g.arc(f.x, f.y - k * 0.4, f.r * (1 + k), 0, 7); g.fill(); }
      else if (f.k === 'bark') { g.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - k)) + ')'; g.lineWidth = 0.14 * (1 - k) + px; [0.35, 0.7, 1].forEach(m => { g.beginPath(); g.arc(f.x, f.y, Math.max(0.05, (k * 6.5 - (1 - m) * 1.5)) , 0, 7); g.stroke(); }); }
      else if (f.k === 'ring') { g.strokeStyle = K.alpha(f.c, 1 - k); g.lineWidth = 0.18 * (1 - k) + px; g.beginPath(); g.arc(f.x, f.y, 0.5 + k * 3, 0, 7); g.stroke(); }
      else if (f.k === 'spark') { g.fillStyle = K.alpha('#fff3b0', 1 - k); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + f.x, r = 0.6 + k * 2.4; g.beginPath(); g.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 0.12 * (1 - k) + px, 0, 7); g.fill(); } }
      else if (f.k === 'star') { g.fillStyle = K.alpha('#ffe9a0', 1 - k); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + k * 3, r = 0.5 + k * 0.8; g.beginPath(); g.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 0.1, 0, 7); g.fill(); } }
    }

    // =========================================================================
    // Sheets
    // =========================================================================
    function fieldsSheet() {
      const here = run && run.mode === 'field' ? run.def.id : '', total = FIELDS.reduce((s, f) => s + (D.state.f[f.id] ? Game.count(D.state.f[f.id].m) : 0), 0);
      let html = '<div class="ck-btns sd-modes"><button type="button" class="ck-b soft" data-mode="daily">' + K.icon('calendar') + '<span>Daily' + (D.state.d[today] ? ' · done' : '') + '</span></button><button type="button" class="ck-b soft" data-mode="rush">' + K.icon('timer') + '<span>Rush' + (D.state.rush ? ' · best ' + D.state.rush : '') + '</span></button></div>';
      html += '<div class="sd-ph"><b>' + Object.keys(D.state.f).length + ' of ' + FIELDS.length + ' won</b><span>' + total + ' of ' + FIELDS.length * 3 + ' stars</span></div><div class="ck-cells sd-cells">';
      FIELDS.forEach(f => {
        const done = D.state.f[f.id], ok = open2(f.id);
        html += '<button type="button" class="ck-cell' + (done ? ' done' : '') + '" data-id="' + f.id + '"' + (f.id === here ? ' aria-current="true"' : '') + (ok ? '' : ' disabled') + ' aria-label="' + K.esc(f.no + ' ' + f.n) + '" title="' + K.esc(f.n) + '"><b>' + f.no + '</b>' + (done ? K.stars(Game.count(done.m)) : ok ? '' : K.icon('lock')) + '</button>';
      });
      html += '</div>';
      const s = F.sheet({ title: 'Fields', html, full: F.touch });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-id]'), m = e.target.closest('[data-mode]'); if (b && !b.disabled) begin('field', b.dataset.id); else if (m) begin(m.dataset.mode); });
      const c = s.q('[aria-current]'); if (c) c.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const node = K.el('div', { class: 'sd-set' });
      const row = (label, el) => { const f = K.el('div', { class: 'ck-field' }); f.append(K.el('span', { class: 'ck-k' }, label), el); node.append(f); };
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) }));
      row('The flock', K.seg({ options: [['calm', 'Calm'], ['normal', 'Normal'], ['wild', 'Skittish']], value: P.diff, onChange: v => { P.set('diff', v); if (run && !run.over) { run.W.D = DIFF[v]; hud(true); } } }));
      if (F.touch) node.append(K.toggle({ label: 'Dog runs just above the finger', value: !!P.above, onChange: on => P.set('above', on ? 1 : 0) }));
      const over = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>' });
      over.addEventListener('click', () => F.confirm({ title: 'Start over?', text: 'All stars, best times and the best Rush are wiped.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = Game.clean({ v: 2 }); D.save(); begin('field', FIELDS[0].id); }));
      node.append(over);
      F.sheet({ title: 'Settings', node });
    }

    F.onTheme(() => draw());
    F.peek = () => ({ run, W: run && run.W, mode: run && run.mode, id: run && run.def.id, over: run && run.over, V, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(), p = toScreen(x, y); return [r.left + p[0], r.top + p[1]]; } });

    // ---- open: the field it was on, or the next one to win
    const was = P.at;
    if (was && was.mode === 'rush') begin('rush');
    else if (was && was.mode === 'daily') begin('daily');
    else if (was && was.id && open2(was.id)) begin('field', was.id);
    else { const i = FIELDS.findIndex(f => !D.state.f[f.id]); begin('field', FIELDS[i < 0 ? 0 : i].id); }
  }

  Cade.registerWidget({
    name: 'Sheepdog',
    description: 'Run a sheepdog with your finger and bring the painted sheep through the gate without scattering the flock',
    icon: '🐕',
    tags: 'game,arcade,sheep,herding,dog,flock,farm,daily,endless',
    open
  });
})();
