/* Sheepdog — one dog, a flock that moves like water, and a farm year to get through.
 * The dog runs to the finger (or a thumb stick, or the arrow keys); sheep keep a flight zone,
 * pull toward the flock, calm down and panic. Fields, story and the robot that wins them all
 * live without a page: node txt/widgets/sheepdog/sheepdog.test.js
 * Fields: sheepdog-fields.js, story: sheepdog-story.js (loaded when the panel opens).
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const DT = 1 / 30;                                   // the rules step at 30 a second; pictures in between
  const hyp = (x, y) => Math.sqrt(x * x + y * y), clamp = K.clamp, PI = Math.PI;
  const WALK = 2.4, TROT = 5.2, SPRINT = 9.2;          // the dog's gaits, m/s
  const R0 = 9;                                         // flight zone of a calm ewe, m
  const DIFF = {
    relaxed: { nerve: 0.7, calm: 1.35, time: 1.5, wolf: 0.7, temper: 0.6, label: 'Relaxed' },
    normal: { nerve: 1, calm: 1, time: 1, wolf: 1, temper: 1, label: 'Normal' },
    hard: { nerve: 1.3, calm: 0.8, time: 0.8, wolf: 1.18, temper: 1.35, label: 'Hard' }
  };

  // =========================================================================
  // Geometry
  // =========================================================================
  const NEAR = { x: 0, y: 0, d: 0, t: 0 };
  function segNear(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    NEAR.x = ax + dx * t; NEAR.y = ay + dy * t; NEAR.t = t; NEAR.d = hyp(px - NEAR.x, py - NEAR.y);
    return NEAR;
  }
  // do a-b and c-d cross?
  function cross(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
    return d1 * d2 < 0 && d3 * d4 < 0;
  }
  // nearest point of a polyline [[x, y] …] → { x, y, d, i (segment), t }
  function lineNear(pts, px, py) {
    let bd = 1e9, bx = 0, by = 0, bi = 0, bt = 0;
    for (let i = 1; i < pts.length; i++) {
      const n = segNear(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      if (n.d < bd) { bd = n.d; bx = n.x; by = n.y; bi = i - 1; bt = n.t; }
    }
    return { d: bd, x: bx, y: by, i: bi, t: bt };
  }
  const lineLen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
  function lineAt(pts, s) {                             // the point s meters along, and the direction there
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = hyp(b[0] - a[0], b[1] - a[1]);
      if (s <= l || i === pts.length - 1) { const k = l ? clamp(s / l, 0, 1) : 0; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: (b[0] - a[0]) / (l || 1), dy: (b[1] - a[1]) / (l || 1) }; }
      s -= l;
    }
    return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 };
  }
  const inC = (list, x, y, pad) => { for (let i = 0; i < list.length; i++) { const c = list[i]; if (hyp(x - c.x, y - c.y) < c.r + (pad || 0)) return c; } return null; };

  // =========================================================================
  // A field: what the fields file says, made ready for the rules
  // =========================================================================
  const SIDES = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  function compile(def) {
    const L = {
      id: def.id, name: def.name, part: def.part || 0, no: def.no || 0, w: def.w || 40, h: def.h || 60, season: def.season || 'spring',
      fog: !!def.fog, night: !!def.night, snow: !!def.snow, rain: !!def.rain, hot: !!def.hot, frost: !!def.frost, dusk: !!def.dusk,
      wind: def.wind ? { x: def.wind[0], y: def.wind[1] } : null, gust: !!def.gust, border: def.border || 'wall',
      walls: [], stiles: (def.stiles || []).map(p => ({ x: p[0], y: p[1] })), streams: [], bridges: [], ponds: [], mud: [], drifts: [], bracken: [], trees: [], rocks: [],
      road: null, cart: null, pens: [], sheep: [], dog: { x: def.dog[0], y: def.dog[1] }, other: def.other ? { x: def.other[0], y: def.other[1], name: def.other[2] || 'Bran' } : null,
      geese: [], gooseHome: null, wolf: null, kiln: def.kiln ? { x: def.kiln[0], y: def.kiln[1] } : null, need: [], order: !!def.order, only: !!def.only,
      via: (def.via || []).map(p => ({ x: p[0], y: p[1] })), course: null, trial: def.trial || null, par: def.par || 0, barks: def.barks == null ? 0 : def.barks,
      coach: def.coach || null, tip: def.tip || '', free: !!def.free, limit: def.limit || 0, nerve: def.nerve || 1, sleepy: !!def.sleepy, still: !!def.still, key: def.key || '', finale: def.finale || '', storyPart: def.part || 0, bot: def.bot || {}, gate: null, seed: def.seed || def.id, title: def.title || '', marks: 0
    };
    const wall = (ax, ay, bx, by, k) => L.walls.push({ ax, ay, bx, by, k });
    const B = L.border;
    wall(0, 0, L.w, 0, B); wall(L.w, 0, L.w, L.h, B); wall(L.w, L.h, 0, L.h, B); wall(0, L.h, 0, 0, B);
    const poly = (list, k) => (list || []).forEach(p => { for (let i = 2; i < p.length; i += 2) wall(p[i - 2], p[i - 1], p[i], p[i + 1], k); });
    poly(def.hedges, 'hedge'); poly(def.walls, 'wall'); poly(def.fences, 'fence');
    (def.streams || (def.stream ? [def.stream] : [])).forEach(s => { L.streams.push({ pts: s.pts, w: s.w || 3, ice: !!s.ice }); (s.bridges || []).forEach(b => { const n = lineNear(s.pts, b[0], b[1]), a = s.pts[n.i], c = s.pts[n.i + 1]; L.bridges.push({ x: n.x, y: n.y, r: b[2] || 2.2, ang: Math.atan2(c[1] - a[1], c[0] - a[0]) }); }); });
    const circ = (list, to) => (list || []).forEach(c => to.push({ x: c[0], y: c[1], r: c[2] || 3 }));
    circ(def.ponds, L.ponds); circ(def.mud, L.mud); circ(def.drifts, L.drifts); circ(def.bracken, L.bracken); circ(def.trees, L.trees); circ(def.rocks, L.rocks);
    L.trees.forEach(t => { t.c = t.r; t.r = 0.6; });                 // the canopy is wide, the trunk is what stops you
    if (def.road) { L.road = { pts: def.road.pts, w: def.road.w || 4, len: lineLen(def.road.pts) }; if (def.road.cart) L.cart = { period: def.road.cart[0] || 22, speed: def.road.cart[1] || 3.2, at: def.road.cart[2] || 0 }; }
    (def.pens || (def.pen ? [def.pen] : [])).forEach(p => {
      const x0 = p.x, y0 = p.y, x1 = p.x + p.w, y1 = p.y + p.h, side = p.gate || 'w', gw = p.gw || 4.4, at = p.at == null ? 0.5 : p.at;
      const pen = { x0, y0, x1, y1, side, cap: p.cap || 0, name: p.name || '', shed: !!p.shed, gw };
      // the four sides, the one with the gate in two pieces
      const sides = { n: [x0, y0, x1, y0], e: [x1, y0, x1, y1], s: [x1, y1, x0, y1], w: [x0, y1, x0, y0] };
      Object.keys(sides).forEach(k => {
        const q = sides[k];
        if (k !== side) { wall(q[0], q[1], q[2], q[3], 'fence'); return; }
        const len = hyp(q[2] - q[0], q[3] - q[1]), mid = len * (k === 'n' || k === 'e' ? at : 1 - at), a = clamp(mid - gw / 2, 0.3, len - gw - 0.3) / len, b = a + gw / len;
        const P = t => [q[0] + (q[2] - q[0]) * t, q[1] + (q[3] - q[1]) * t], A = P(a), Bq = P(b);
        wall(q[0], q[1], A[0], A[1], 'fence'); wall(Bq[0], Bq[1], q[2], q[3], 'fence');
        pen.gate = { ax: A[0], ay: A[1], bx: Bq[0], by: Bq[1], x: (A[0] + Bq[0]) / 2, y: (A[1] + Bq[1]) / 2 };
      });
      const n = SIDES[side];
      pen.nx = n[0]; pen.ny = n[1];
      pen.out = { x: pen.gate.x + n[0] * 6, y: pen.gate.y + n[1] * 6 };
      pen.in = { x: (x0 + x1) / 2 - n[0] * Math.min(p.w, p.h) * 0.1, y: (y0 + y1) / 2 - n[1] * Math.min(p.w, p.h) * 0.1 };
      L.pens.push(pen);
    });
    // sheep: groups of them
    const r = K.rng('place:' + L.seed);
    (def.flock || []).forEach(g => {
      const n = g.n || 1, base = L.sheep.length, marks = g.mark || [], lambs = g.lambs || 0;
      for (let i = 0; i < n; i++) {
        let x, y, tries = 0;
        do { const a = r() * PI * 2, d = Math.sqrt(r()) * (g.r || 3); x = clamp(g.x + Math.cos(a) * d, 1, L.w - 1); y = clamp(g.y + Math.sin(a) * d, 1, L.h - 1); tries++; } while (tries < 30 && (blocked(L, x, y, 0.6) || L.sheep.some(s => hyp(s.x - x, s.y - y) < 1.1)));
        L.sheep.push({ x, y, kind: (i === 0 && g.kind) || g.all || 'ewe', mark: marks[i] || 0, group: g.group || '', mother: -1, stray: !!(g.stray && i === 0), stress: g.stress || 0, tag: g.tag && i === 0 ? g.tag : '' });
      }
      for (let k = 0; k < lambs; k++) {               // a lamb at the side of each of the first ewes (marked ones first)
        const m = L.sheep[base + k];
        if (!m) break;
        const twin = g.twins && k < g.twins ? 2 : 1;
        for (let t = 0; t < twin; t++) L.sheep.push({ x: clamp(m.x + 1.2 + t * 0.8, 1, L.w - 1), y: clamp(m.y + 0.6, 1, L.h - 1), kind: 'lamb', mark: 0, group: m.group, mother: base + k, stray: false, stress: m.stress, tag: '' });
      }
      if (g.apart) { const l = L.sheep[L.sheep.length - 1]; if (l.kind === 'lamb') { l.x = g.apart[0]; l.y = g.apart[1]; } }
    });
    L.marks = L.sheep.reduce((m, s) => Math.max(m, s.mark), 0);
    if (def.geese) { L.gooseHome = { x: def.geese.x, y: def.geese.y }; for (let i = 0; i < (def.geese.n || 5); i++) L.geese.push({ x: def.geese.x + (r() - 0.5) * 5, y: def.geese.y + (r() - 0.5) * 4 }); }
    if (def.wolf) L.wolf = { x: def.wolf[0], y: def.wolf[1], delay: def.wolf[2] == null ? 25 : def.wolf[2], every: def.wolf[3] || 40 };
    // what has to be done
    L.need = (def.need ? (Array.isArray(def.need) ? def.need : [def.need]) : ['all']).map(q => (typeof q === 'string' ? { who: q, pen: 0 } : Object.assign({ pen: 0 }, q)));
    if (def.course) {
      L.course = { gates: def.course.gates.map(g => ({ ax: g[0], ay: g[1], bx: g[2], by: g[3], x: (g[0] + g[2]) / 2, y: (g[1] + g[3]) / 2, name: g[4] || '' })), lane: def.course.lane || 8, post: def.course.post ? { x: def.course.post[0], y: def.course.post[1] } : null, rival: def.course.rival || 0, time: def.course.time || 300 };
      const pts = [[L.sheep[0].x, L.sheep[0].y]].concat(L.course.gates.map(g => [g.x, g.y])).concat(L.pens.length ? [[L.pens[0].out.x, L.pens[0].out.y]] : []);
      L.course.pts = pts;
    }
    return L;
  }
  // is there something solid here (for sheep: walls, trees, water, rocks)?
  function blocked(L, x, y, rad) {
    if (x < rad || y < rad || x > L.w - rad || y > L.h - rad) return true;
    for (const w of L.walls) if (segNear(x, y, w.ax, w.ay, w.bx, w.by).d < rad) return true;
    if (inC(L.trees, x, y, rad * 0.5) || inC(L.rocks, x, y, rad * 0.5) || inC(L.ponds, x, y, rad)) return true;
    return !!waterAt(L, x, y, rad);
  }
  function waterAt(L, x, y, pad) {
    for (const s of L.streams) {
      if (s.ice) continue;
      const n = lineNear(s.pts, x, y);
      if (n.d < s.w / 2 + (pad || 0)) { if (onBridge(L, x, y, s.w / 2 + (pad || 0) + 2)) return null; return n; }
    }
    return null;
  }
  // a bridge is a lane across the water: along the stream within its half width, across within reach
  function onBridge(L, x, y, reach) {
    for (const b of L.bridges) { const dx = x - b.x, dy = y - b.y, c = Math.cos(b.ang), s = Math.sin(b.ang); if (Math.abs(dx * c + dy * s) < b.r && Math.abs(-dx * s + dy * c) < reach) return true; }
    return false;
  }
  const onRoad = (L, x, y) => !!L.road && lineNear(L.road.pts, x, y).d < L.road.w / 2;

  // =========================================================================
  // A run of a field
  // =========================================================================
  const mkDog = (p, other) => ({ x: p.x, y: p.y, vx: 0, vy: 0, hx: 0, hy: -1, lie: !!other, stun: 0, gait: 'stand', leg: 0, spd: 0, cmd: other ? 'lie' : '', cmdT: 0, crouch: 0, name: p.name || '' });
  function create(L, o) {
    o = o || {};
    const D = DIFF[o.diff] || DIFF.normal, r = K.rng((o.seed || '') + ':' + L.seed);
    const W = {
      L, D, diff: o.diff || 'normal', r, t: 0, n: 0, dog: mkDog(L.dog), other: L.other ? mkDog(L.other, true) : null, sheep: [], geese: [], wolf: null, cart: null,
      barks: 0, barkT: 0, bolts: 0, stress: 0, sN: 0, done: false, fail: '', ev: [], next: 1, pts: 100, gate: 0, gates: [], lost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], lastC: null, wind: L.wind ? { x: L.wind.x, y: L.wind.y } : null, inN: 0
    };
    L.sheep.forEach((s, i) => {
      const a = r() * PI * 2;
      W.sheep.push({ i, x: s.x, y: s.y, vx: 0, vy: 0, hx: Math.cos(a), hy: Math.sin(a), s: s.stress, kind: s.kind, mark: s.mark, group: s.group, mother: s.mother, stray: s.stray, tag: s.tag,
        P: 0, bolt: 0, bx: 0, by: 0, wt: r() * 3, wx: 0, wy: 0, pen: -1, hid: false, size: s.kind === 'lamb' ? 0.6 : s.kind === 'ram' ? 1.18 : 0.92 + r() * 0.16, tone: r(), face: s.kind === 'black' ? 1 : r.int(4), temper: 0, charge: 0, boltT: 0, leg: r() * 6, down: r() < 0.6 ? 1 : 0, lastBleat: -9 });
    });
    W.geese = L.geese.map(g => ({ x: g.x, y: g.y, vx: 0, vy: 0, hx: 1, hy: 0, mode: 'graze', t: r() * 3, leg: r() * 6 }));
    if (L.wolf) W.wolf = { x: L.wolf.x, y: L.wolf.y, vx: 0, vy: 0, hx: 0, hy: 1, mode: 'wait', t: L.wolf.delay / D.wolf, home: { x: L.wolf.x, y: L.wolf.y }, seen: false, leg: 0 };
    if (L.cart) W.cart = { s: -L.cart.at, dir: 1, x: -99, y: -99, hx: 1, hy: 0, on: false, leg: 0 };
    return W;
  }

  // Which sheep count for requirement q?
  function counts(W, a, q) {
    const S = W.sheep;
    switch (q.who) {
      case 'all': return true;
      case 'marked': return a.mark > 0 || (a.kind === 'lamb' && a.mother >= 0 && S[a.mother].mark > 0);
      case 'ram': return a.kind === 'ram';
      case 'black': return a.kind === 'black';
      case 'stray': return a.stray;
      default:
        if (/^m\d$/.test(q.who)) return a.mark === +q.who[1] || (a.kind === 'lamb' && a.mother >= 0 && S[a.mother].mark === +q.who[1]);
        return a.group === q.who;
    }
  }
  // the sheep the shepherd at the gate lets in
  function welcome(W, a) {
    const L = W.L;
    if (!L.order && !L.only) return true;
    const m = a.kind === 'lamb' && a.mother >= 0 ? W.sheep[a.mother].mark : a.mark;
    if (!m) return false;
    return L.order ? m <= W.next : true;
  }
  function needs(W) {                                   // → [{ q, have, want }]
    return W.L.need.map(q => {
      let have = 0, want = 0;
      W.sheep.forEach(a => { if (counts(W, a, q)) { want++; if (a.pen === q.pen) have++; } });
      if (q.n) want = Math.min(want, q.n);
      return { q, have: Math.min(have, want), want };
    });
  }
  const required = (W, a) => W.L.need.some(q => counts(W, a, q) && a.pen !== q.pen);
  const keeperOn = W => (W.L.order || W.L.only) && W.L.pens.length;

  // ---- one step of the rules. I: { go: {x, y} | null, stick: {x, y} (length 0 … 1) | null, lie, bark, whistle }
  const okXY = p => p && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);
  const WH = ['away', 'come', 'walk', 'lie'];
  function step(W, I) {
    I = I && typeof I === 'object' ? I : {};
    if (I.go && !okXY(I.go) || I.stick && !okXY(I.stick) || I.whistle && !WH.includes(I.whistle)) I = { go: okXY(I.go) ? I.go : null, stick: okXY(I.stick) ? I.stick : null, lie: I.lie, bark: I.bark, whistle: WH.includes(I.whistle) ? I.whistle : null };
    const L = W.L, D = W.D, d = W.dog;
    W.ev.length = 0;
    if (W.done || W.fail) return W;
    W.t += DT; W.n++;
    if (W.wind && L.gust) { const a = Math.atan2(L.wind.y, L.wind.x) + Math.sin(W.t * 0.07) * 1.6, m = hyp(L.wind.x, L.wind.y) * (0.75 + 0.25 * Math.sin(W.t * 0.23)); W.wind.x = Math.cos(a) * m; W.wind.y = Math.sin(a) * m; }
    dogMove(W, d, I);
    if (I.bark && W.t - W.barkT > 1.1 && !d.stun) bark(W);
    if (W.other) { if (I.whistle) { W.other.cmd = I.whistle; W.other.cmdT = W.t; W.ev.push({ k: 'whistle', w: I.whistle }); } otherMove(W, W.other); }
    if (W.cart) cartMove(W);
    if (W.wolf) wolfMove(W);
    if (W.geese.length) geeseMove(W);
    sheepMove(W);
    // what is done
    let all = true, inN = 0;
    needs(W).forEach(x => { inN += x.have; if (x.have < x.want) all = false; });
    if (inN > W.inN) W.ev.push({ k: 'in' });
    W.inN = inN;
    if (L.course) course(W);
    if (L.order) { while (W.next <= L.marks && W.sheep.some(a => a.mark === W.next && a.pen >= 0)) { W.next++; if (W.next <= L.marks) W.ev.push({ k: 'next' }); } }
    if (all && !L.free && L.course) while (W.gate < L.course.gates.length) { W.gates[W.gate] = 0; W.gate++; W.pts -= 10; }    // penned with gates still to go: each one missed
    if (all && !L.free) { W.done = true; W.ev.push({ k: 'done' }); }
    if (L.course && W.t > L.course.time * D.time) { W.done = true; W.timeout = true; W.pts = Math.max(0, W.pts - 20); W.ev.push({ k: 'done' }); }
    if (L.limit && W.t > L.limit && !W.done) { W.fail = 'time'; W.ev.push({ k: 'fail' }); }
    return W;
  }

  function terrain(L, x, y) {                          // how fast one goes here (0 … 1)
    let k = 1;
    if (L.snow) k *= 0.85;
    if (inC(L.mud, x, y)) k *= 0.5;
    if (inC(L.drifts, x, y)) k *= 0.45;
    if (inC(L.bracken, x, y)) k *= 0.7;
    return k;
  }

  function dogMove(W, d, I) {
    const L = W.L;
    let ax = 0, ay = 0, want = 0;
    if (d.stun > 0) { d.stun = Math.max(0, d.stun - DT); d.vx *= 0.9; d.vy *= 0.9; }
    else {
      if (I.go) {
        const dx = I.go.x - d.x, dy = I.go.y - d.y, dist = hyp(dx, dy);
        d.lie = false;
        if (dist > 0.35) { ax = dx / dist; ay = dy / dist; want = dist < 4 ? WALK * (0.35 + 0.65 * dist / 4) : dist < 10 ? TROT : SPRINT; if (dist < 2) want = Math.min(want, dist * 1.6); }
      } else if (I.stick) {
        const m = Math.min(1, hyp(I.stick.x, I.stick.y));
        d.lie = false;
        if (m > 0.08) { ax = I.stick.x / m; ay = I.stick.y / m; want = m < 0.55 ? WALK * (0.3 + 0.7 * m / 0.55) : m < 0.9 ? TROT : SPRINT; }
      }
      if (I.lie) d.lie = true;
      if (d.lie) want = 0;
    }
    if (W.dogCap) want = Math.min(want, W.dogCap);
    const k = terrain(L, d.x, d.y) * (waterAt(L, d.x, d.y) ? 0.45 : 1) * (inC(L.mud, d.x, d.y) ? 1.3 : 1);
    const tx = ax * want * k, ty = ay * want * k, acc = want > d.spd ? 14 : 18;
    const dvx = tx - d.vx, dvy = ty - d.vy, dv = hyp(dvx, dvy), lim = acc * DT;
    if (!d.stun) { if (dv > lim) { d.vx += dvx / dv * lim; d.vy += dvy / dv * lim; } else { d.vx = tx; d.vy = ty; } }
    d.x += d.vx * DT; d.y += d.vy * DT;
    collide(W, d, 0.4, true);
    d.spd = hyp(d.vx, d.vy);
    if (d.spd > 0.15) { d.hx += (d.vx / d.spd - d.hx) * 0.35; d.hy += (d.vy / d.spd - d.hy) * 0.35; const h = hyp(d.hx, d.hy) || 1; d.hx /= h; d.hy /= h; }
    d.gait = d.lie ? 'lie' : d.spd < 0.2 ? 'stand' : d.spd < 3 ? 'walk' : d.spd < 6.4 ? 'trot' : 'sprint';
    d.leg += d.spd * DT * (d.gait === 'sprint' ? 1.05 : 1.6);
    // crouched when close to sheep and slow: the stalk
    let close = 99; for (const a of W.sheep) { const q = hyp(a.x - d.x, a.y - d.y); if (q < close) close = q; }
    const want2 = !d.lie && close < 12 && d.spd < 3 ? 1 : 0; d.crouch += (want2 - d.crouch) * 0.15;
  }

  function bark(W) {
    const d = W.dog;
    W.barkT = W.t; W.barks++; W.ev.push({ k: 'bark' });
    d.lie = false;
    W.sheep.forEach(a => {
      const dist = hyp(a.x - d.x, a.y - d.y);
      if (dist > 17 || a.pen >= 0) return;
      const p = 1 - dist / 17;
      a.s = Math.min(1, a.s + 0.5 * p * W.D.nerve);
      if (dist > 0.1) { a.vx += (a.x - d.x) / dist * 3 * p; a.vy += (a.y - d.y) / dist * 3 * p; }
      if (a.kind === 'ram') { a.temper = 0; a.charge = 0; }
      a.hid = false;
    });
    W.geese.forEach(g => { if (hyp(g.x - d.x, g.y - d.y) < 14) { g.mode = 'flee'; g.t = 2.5; } });
    if (W.wolf && hyp(W.wolf.x - d.x, W.wolf.y - d.y) < 26 && W.wolf.mode !== 'wait') { W.wolf.mode = 'run'; W.wolf.t = 12; W.ev.push({ k: 'wolfrun' }); }
  }

  // ---- the other dog: flanks around its flock, walks up, lies down, as whistled
  function otherMove(W, o) {
    const L = W.L;
    let C = null, n = 0, cx = 0, cy = 0, far = 0;
    const mine = W.sheep.filter(a => a.pen < 0 && (L.bot.otherGroup ? a.group === L.bot.otherGroup : true));
    // its flock: the unpenned sheep nearest to it, and those within 14 m of them
    if (mine.length) {
      let near = mine[0], nd = 1e9;
      mine.forEach(a => { const q = hyp(a.x - o.x, a.y - o.y); if (q < nd) { nd = q; near = a; } });
      mine.forEach(a => { if (hyp(a.x - near.x, a.y - near.y) < 16) { cx += a.x; cy += a.y; n++; } });
      C = { x: cx / n, y: cy / n };
      mine.forEach(a => { if (hyp(a.x - near.x, a.y - near.y) < 16) far = Math.max(far, hyp(a.x - C.x, a.y - C.y)); });
    }
    let tx = o.x, ty = o.y, spd = 0;
    o.lie = o.cmd === 'lie';
    if (C && (o.cmd === 'come' || o.cmd === 'away')) {
      const rr = Math.max(9, far + 7), ang = Math.atan2(o.y - C.y, o.x - C.x) + (o.cmd === 'come' ? 1 : -1) * 0.55;
      tx = C.x + Math.cos(ang) * rr; ty = C.y + Math.sin(ang) * rr; spd = 6;
    } else if (C && o.cmd === 'walk') {
      const dx = C.x - o.x, dy = C.y - o.y, q = hyp(dx, dy) || 1;
      if (q > far + 4) { tx = o.x + dx / q * 3; ty = o.y + dy / q * 3; spd = 2.4; } else spd = 0;
    }
    const dx = tx - o.x, dy = ty - o.y, q = hyp(dx, dy);
    const want = q > 0.3 ? spd * terrain(L, o.x, o.y) : 0, vx = q > 0.3 ? dx / q * want : 0, vy = q > 0.3 ? dy / q * want : 0;
    o.vx += (vx - o.vx) * Math.min(1, DT * 6); o.vy += (vy - o.vy) * Math.min(1, DT * 6);
    o.x += o.vx * DT; o.y += o.vy * DT;
    collide(W, o, 0.4, true);
    o.spd = hyp(o.vx, o.vy);
    if (o.spd > 0.15) { o.hx = o.vx / o.spd; o.hy = o.vy / o.spd; }
    o.gait = o.lie ? 'lie' : o.spd < 0.2 ? 'stand' : o.spd < 3 ? 'walk' : 'trot';
    o.leg += o.spd * DT * 1.6;
  }

  function cartMove(W) {
    const c = W.cart, L = W.L, len = L.road.len;
    c.s += DT * L.cart.speed;
    const span = len + 16;                                  // it comes from beyond the field and leaves again
    if (c.s > span) { c.s = -L.cart.period * L.cart.speed; c.dir = -c.dir; }
    c.on = c.s > 0 && c.s < span;
    if (!c.on) { c.x = c.y = -99; return; }
    const s = c.dir > 0 ? c.s - 8 : len + 8 - c.s, p = lineAt(L.road.pts, clamp(s, 0, len));
    c.x = p.x + (s < 0 ? p.dx * s : s > len ? p.dx * (s - len) : 0); c.y = p.y + (s < 0 ? p.dy * s : s > len ? p.dy * (s - len) : 0);
    c.hx = p.dx * c.dir; c.hy = p.dy * c.dir; c.leg += DT * L.cart.speed * 1.6;
    if (W.n % 45 === 0) W.ev.push({ k: 'cart' });
  }

  function wolfMove(W) {
    const w = W.wolf, d = W.dog, D = W.D;
    w.t -= DT;
    let tx = w.x, ty = w.y, spd = 0;
    const ds = hyp(w.x - d.x, w.y - d.y);
    if (w.mode === 'wait') { if (w.t <= 0) { w.mode = 'sneak'; w.seen = true; W.ev.push({ k: 'wolf' }); } }
    if (w.mode === 'sneak') {
      let best = null, bd = 1e9;
      W.sheep.forEach(a => { if (a.pen >= 0) return; const q = hyp(a.x - w.x, a.y - w.y); if (q < bd) { bd = q; best = a; } });
      if (!best) { w.mode = 'run'; w.t = 99; }
      else {
        tx = best.x; ty = best.y; spd = (bd > 14 ? 3.4 : 4.6) * D.wolf;
        if (ds < 8.5 / Math.sqrt(D.wolf)) { w.mode = 'run'; w.t = 7; W.ev.push({ k: 'wolfrun' }); }
        else if (bd < 1.1) { W.fail = 'wolf'; W.ev.push({ k: 'fail' }); }
      }
    }
    if (w.mode === 'run') {
      tx = w.home.x; ty = w.home.y; spd = 8;
      if (hyp(w.x - tx, w.y - ty) < 1.5) { spd = 0; if (w.t <= 0) { w.mode = 'sneak'; w.t = 0; W.ev.push({ k: 'wolf' }); } }
      if (w.t > 0 && hyp(w.x - tx, w.y - ty) < 1.5 && w.t > W.L.wolf.every) w.t = W.L.wolf.every;
    }
    const dx = tx - w.x, dy = ty - w.y, q = hyp(dx, dy) || 1;
    w.vx += ((spd ? dx / q * spd : 0) - w.vx) * Math.min(1, DT * 5); w.vy += ((spd ? dy / q * spd : 0) - w.vy) * Math.min(1, DT * 5);
    w.x += w.vx * DT; w.y += w.vy * DT;
    w.x = clamp(w.x, -6, W.L.w + 6); w.y = clamp(w.y, -6, W.L.h + 6);
    const v = hyp(w.vx, w.vy); if (v > 0.2) { w.hx = w.vx / v; w.hy = w.vy / v; } w.spd = v; w.leg += v * DT * 1.4;
  }

  function geeseMove(W) {
    const d = W.dog, H = W.L.gooseHome;
    W.geese.forEach(g => {
      g.t -= DT;
      const dd = hyp(g.x - d.x, g.y - d.y);
      let tx = g.x, ty = g.y, spd = 0;
      if (g.mode !== 'flee' && dd < 5.5) {
        if (d.spd > 5.5) { g.mode = 'flee'; g.t = 2; }
        else if (g.mode !== 'charge') { g.mode = 'charge'; g.t = 1.6; W.ev.push({ k: 'honk' }); }
      }
      if (g.mode === 'charge') { tx = d.x; ty = d.y; spd = 3.6; if (dd < 1) { if (!d.stun) { d.stun = 0.55; const q = dd || 1; d.vx = (d.x - g.x) / q * 6; d.vy = (d.y - g.y) / q * 6; W.ev.push({ k: 'peck' }); } g.mode = 'graze'; g.t = 2; } if (g.t <= 0) { g.mode = 'graze'; g.t = 2; } }
      else if (g.mode === 'flee') { tx = g.x + (g.x - d.x); ty = g.y + (g.y - d.y); spd = 4; if (g.t <= 0) g.mode = 'home'; }
      else { const hd = hyp(g.x - H.x, g.y - H.y); if (hd > 6 || g.mode === 'home') { tx = H.x; ty = H.y; spd = 1.4; if (hd < 3) g.mode = 'graze'; } else if (g.t <= 0) { g.t = 1 + W.r() * 3; g.wx = (W.r() - 0.5) * 0.8; g.wy = (W.r() - 0.5) * 0.8; } else { tx = g.x + (g.wx || 0); ty = g.y + (g.wy || 0); spd = 0.4; } }
      const dx = tx - g.x, dy = ty - g.y, q = hyp(dx, dy) || 1;
      g.vx += ((spd ? dx / q * spd : 0) - g.vx) * Math.min(1, DT * 4); g.vy += ((spd ? dy / q * spd : 0) - g.vy) * Math.min(1, DT * 4);
      W.geese.forEach(h => { if (h !== g) { const e = hyp(g.x - h.x, g.y - h.y); if (e < 0.8 && e > 0) { g.vx += (g.x - h.x) / e * 0.5; g.vy += (g.y - h.y) / e * 0.5; } } });
      g.x += g.vx * DT; g.y += g.vy * DT;
      collide(W, g, 0.3, true);
      const v = hyp(g.vx, g.vy); if (v > 0.2) { g.hx = g.vx / v; g.hy = g.vy / v; } g.spd = v; g.leg += v * DT * 3;
    });
  }

  // ---- the flock
  const TURNS = [0.6, 1.1, 1.6, 2.2, 2.7], TSIDE = [1, -1];
  const FE = { fx: 0, fy: 0, P: 0, gain: 0, wind: null, wm: 0 }, KEEP = { x: 0, y: 0, vx: 0, vy: 0 };
  // what frightens a sheep: something at t, felt within R (the wind carries it further downwind)
  function feel(E, a, t, R, k, g2) {
    const dx = a.x - t.x, dy = a.y - t.y, q = hyp(dx, dy) || 0.01, wind = E.wind, wm = E.wm;
    if (wind && wm > 0.01) { const al = (dx * wind.x + dy * wind.y) / (q * wm); R *= 1 + 0.95 * wm * Math.max(0, al) - 0.3 * wm * Math.max(0, -al); }
    if (q >= R) return;
    const p = 1 - q / R, ap = Math.max(0, ((t.vx || 0) * dx + (t.vy || 0) * dy) / q);
    E.fx += dx / q * p * k; E.fy += dy / q * p * k;
    E.gain += p * p * (0.16 + 1.5 * ap / 8 + ((t.spd || 0) > 6.4 ? 0.5 : 0)) * k * (g2 == null ? 1 : g2);
    if (p * k > E.P) E.P = p * k;
  }
  function sheepMove(W) {
    const L = W.L, D = W.D, S = W.sheep, d = W.dog, o = W.other, n = S.length, r = W.r;
    const nerve = D.nerve * L.nerve * (L.frost ? 0.85 : 1) * (L.hot ? 0.85 : 1);
    const keep = keeperOn(W) ? L.pens[0].gate : null;
    const wind = W.wind, wm = wind ? hyp(wind.x, wind.y) : 0;
    const sight = (L.fog ? 0.78 : 1) * (L.night ? 0.82 : 1);
    let sum = 0, cnt = 0;
    for (let i = 0; i < n; i++) {
      const a = S[i];
      let fx = 0, fy = 0, P = 0, gain = 0;
      const inBr = inC(L.bracken, a.x, a.y);
      a.hid = !!inBr && a.P < 0.3 && a.bolt <= 0;
      const look = inBr ? 0.5 : 1;
      // what frightens it
      FE.fx = 0; FE.fy = 0; FE.P = 0; FE.gain = 0; FE.wind = wind; FE.wm = wm;
      if (a.pen < 0) {
        const kd = d.lie ? 0.45 : d.spd < 0.2 ? 0.8 : 1;
        if (a.kind === 'black' && a.s < 0.5) {                // the black one: comes to a standing dog, leaves a lying one
          const dx = d.x - a.x, dy = d.y - a.y, q = hyp(dx, dy) || 1;
          if (d.lie && q < 16) { FE.fx -= dx / q * 0.6; FE.fy -= dy / q * 0.6; FE.P = Math.max(FE.P, 0.35); }
          else if (!d.lie && q < 14 && q > 3) { FE.fx += dx / q * 0.5; FE.fy += dy / q * 0.5; FE.P = Math.max(FE.P, 0.3); }
          if (q < 3.5 && d.spd > 4) feel(FE, a, d, R0 * nerve * sight * look, 1);
          else if (q < 2.2) feel(FE, a, d, 3, 1, 0.2);
        } else feel(FE, a, d, R0 * (0.7 + 0.3 * nerve) * (1 + 0.5 * a.s) * sight * look * (L.sleepy && a.s < 0.25 ? 0.3 : 1), kd, d.lie ? 0 : 1);
        if (o) feel(FE, a, o, R0 * 0.9 * sight * look, o.lie ? 0.45 : 0.9, o.lie ? 0 : 0.8);
        if (W.wolf && W.wolf.mode !== 'wait') feel(FE, a, W.wolf, 15 * sight, 1.4, 1.6);
        if (W.cart && W.cart.on) feel(FE, a, W.cart, 7, 1.2, 0.9);
        for (const g of W.geese) if (g.mode === 'charge') feel(FE, a, g, 6, 0.6, 0.6);
        if (keep && !welcome(W, a)) (KEEP.x = keep.x + L.pens[0].nx * 1.2, KEEP.y = keep.y + L.pens[0].ny * 1.2, feel(FE, a, KEEP, 5.2, 1.3, 0.05));
      }
      fx = FE.fx; fy = FE.fy; P = FE.P; gain = FE.gain;
      // pushed at a wall: slide along it, and from a corner, slip out past the dog
      if (a.pen < 0 && P > 0.12) {
        const fm = hyp(fx, fy);
        if (fm > 0.01) {
          const ux = fx / fm, uy = fy / fm, rr = 0.42 * a.size;
          if (blocked(L, a.x + ux * 1.4, a.y + uy * 1.4, rr)) {
            for (const turn of TURNS) {
              let pick = 0;
              for (const sd of TSIDE) { const c = Math.cos(turn * sd), sn = Math.sin(turn * sd), vx2 = ux * c - uy * sn, vy2 = ux * sn + uy * c; if (!blocked(L, a.x + vx2 * 1.4, a.y + vy2 * 1.4, rr)) { const room = blocked(L, a.x + vx2 * 3, a.y + vy2 * 3, rr) ? 1 : 2; if (room > pick) { pick = room; fx = vx2 * fm; fy = vy2 * fm; } } }
              if (pick) break;
            }
          }
        }
      }
      // ram: a slow dog close by makes it cross; then it charges
      if (a.kind === 'ram' && a.pen < 0) {
        const q = hyp(d.x - a.x, d.y - a.y);
        if (a.charge > 0) {
          a.charge -= DT; fx = (d.x - a.x) / q * 3; fy = (d.y - a.y) / q * 3; P = 1;
          if (q < 1.2) { a.charge = 0; a.temper = 0; if (!d.stun) { d.stun = 0.9; d.vx = (d.x - a.x) / q * 8; d.vy = (d.y - a.y) / q * 8; d.lie = false; W.ev.push({ k: 'butt' }); S.forEach(b => { if (b !== a && hyp(b.x - a.x, b.y - a.y) < 8) b.s = Math.min(1, b.s + 0.3); }); } }
        } else if (q < 5.5 && d.spd < 3.2 && !d.lie) { a.temper += DT * 0.45 * D.temper; if (a.temper > 1) { a.charge = 1.3; W.ev.push({ k: 'ram' }); } }
        else a.temper = Math.max(0, a.temper - DT * 0.3);
      }
      // the friends: center, room, the way they go
      let cx = 0, cy = 0, cn = 0, sx = 0, sy = 0, vx = 0, vy = 0, ss = 0, pp = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const b = S[j], dx = b.x - a.x, dy = b.y - a.y;
        if (dx > 12 || dx < -12 || dy > 12 || dy < -12) continue;
        if ((a.pen >= 0) !== (b.pen >= 0)) continue;
        const q = hyp(dx, dy);
        if (q < 12) { cx += b.x; cy += b.y; cn++; vx += b.vx; vy += b.vy; ss += b.s; pp += b.P; }
        const room = (a.size + b.size) * 0.62;
        if (q < room + 0.5 && q > 0.001) { const k = (room + 0.5 - q) / (room + 0.5); sx -= dx / q * k; sy -= dy / q * k; if (q < room) { const push = (room - q) * 0.5; a.x -= dx / q * push; a.y -= dy / q * push; } }
      }
      const own = P;
      if (cn && a.pen < 0) P = Math.max(P, 0.7 * pp / cn);                 // pressure travels through the flock
      const panic = clamp((a.s - 0.62) / 0.38, 0, 1);
      // panic: off on its own way
      if (a.pen < 0 && a.s > 0.78 && own > 0.25 && a.bolt <= 0 && W.t - a.boltT > 3) {
        const ang = Math.atan2(fy, fx) + (r() - 0.5) * 2.4;
        a.bolt = 1 + r() * 1.3; a.bx = Math.cos(ang); a.by = Math.sin(ang); a.boltT = W.t;
        W.bolts++; W.ev.push({ k: 'bolt', i });
      }
      let tx = 0, ty = 0, want = 0;
      if (a.bolt > 0) { a.bolt -= DT; tx = a.bx + fx * 0.5; ty = a.by + fy * 0.5; want = 5.6; }
      else {
        if (cn) {
          cx /= cn; cy /= cn; vx /= cn; vy /= cn;
          const dx = cx - a.x, dy = cy - a.y, q = hyp(dx, dy) || 1, fm = hyp(fx, fy), opp = fm > 0.05 ? (dx * fx + dy * fy) / (q * fm) : 0;
          const wc = (0.22 + 1.1 * Math.min(1, P * 2.2) * (1 - panic)) * Math.min(1, q / 3) * (opp < 0 ? 1 + 0.75 * opp : 1);   // the others, unless they lie toward the dog
          tx += dx / q * wc; ty += dy / q * wc;
          const fv = hyp(vx, vy);
          if (fv > 0.4) { const wa = 0.35 + 0.4 * Math.min(1, P * 2); tx += vx / fv * wa * Math.min(1, fv / 2); ty += vy / fv * wa * Math.min(1, fv / 2); }
          a.s += (ss / cn - a.s) * 0.18 * DT;                     // the mood of the others
        }
        tx += fx * 2.1 * (1 + a.s); ty += fy * 2.1 * (1 + a.s);
        tx += sx * 1.5; ty += sy * 1.5;
        // lambs keep to their mother, mothers wait for them
        if (a.kind === 'lamb' && a.mother >= 0) {
          const m = S[a.mother], dx = m.x - a.x, dy = m.y - a.y, q = hyp(dx, dy) || 1;
          if (q > 1.4) { const k = Math.min(2.2, 0.5 + q * 0.18); tx += dx / q * k; ty += dy / q * k; }
          if (q > 9) a.s = Math.min(1, a.s + DT * 0.05);
          if (q > 7 && r() < 0.01) W.ev.push({ k: 'bleat', i, lamb: 1 });
        }
        if (a.lamb == null) a.lamb = S.findIndex(b => b.mother === i);
        if (a.lamb >= 0 && a.pen < 0) { const l = S[a.lamb], dx = l.x - a.x, dy = l.y - a.y, q = hyp(dx, dy) || 1; if (q > 5) { const k = Math.min(1.2, (q - 5) * 0.15); tx += dx / q * k; ty += dy / q * k; } }
        // hide in the bracken when upset
        if (a.s > 0.32 && a.pen < 0 && !inBr && L.bracken.length) { const b = nearest(L.bracken, a.x, a.y); if (b && b.d < b.c.r + 9) { const dx = b.c.x - a.x, dy = b.c.y - a.y, q = hyp(dx, dy) || 1; tx += dx / q * 0.9; ty += dy / q * 0.9; } }
        // shade on a hot day
        if (L.hot && P < 0.1 && a.pen < 0 && cn < 5 && L.trees.length) { const b = nearest(L.trees, a.x, a.y), sh = b && { x: b.c.x + b.c.c * 1.1, y: b.c.y + b.c.c * 0.65 }; if (b && hyp(a.x - sh.x, a.y - sh.y) > b.c.c * 0.8 && b.d < 20) { const sx2 = sh.x - a.x, sy2 = sh.y - a.y, q = hyp(sx2, sy2) || 1; tx += sx2 / q * 0.5; ty += sy2 / q * 0.5; } }
        // number 41 goes to the old kiln when nobody watches
        if (a.stray && L.kiln && a.pen < 0 && P < 0.05 && hyp(d.x - a.x, d.y - a.y) > 16) { const dx = L.kiln.x - a.x, dy = L.kiln.y - a.y, q = hyp(dx, dy) || 1; if (q > 2.5) { tx += dx / q * 1.4; ty += dy / q * 1.4; } }
        // the water frightens them: away from the banks, except at a bridge
        if (L.streams.length) { const wa = waterAt(L, a.x, a.y, 2.2); if (wa) { const dx = a.x - wa.x, dy = a.y - wa.y, q = hyp(dx, dy) || 1; tx += dx / q * 0.9; ty += dy / q * 0.9; } }
        // at a gate they file in rather than pile up on the posts
        if (a.pen < 0 && P > 0.05) for (let k = 0; k < L.pens.length; k++) {
          const p = L.pens[k], g = p.gate, gx = g.x - a.x, gy = g.y - a.y, q = hyp(gx, gy);
          const along = (a.x - g.x) * p.nx + (a.y - g.y) * p.ny, side = Math.abs((a.x - g.x) * p.ny - (a.y - g.y) * p.nx);
          if (q < 6 && q > 0.3 && along > 0 && side < along * 1.2 + p.gw / 2 && -(tx * p.nx + ty * p.ny) > 0.05 && !(k === 0 && keep && !welcome(W, a))) { tx += gx / q * 1.1; ty += gy / q * 1.1; }
        }
        // grazing: a few slow steps now and then
        a.wt -= DT;
        if (a.wt <= 0) { a.wt = 1.5 + r() * 4; const m = r() < 0.45 ? 0 : 0.25 + r() * 0.35, ang = r() * PI * 2; a.wx = Math.cos(ang) * m; a.wy = Math.sin(ang) * m; a.down = r() < 0.7 ? 1 : 0; }
        if (P < 0.05) { tx += a.wx; ty += a.wy; }
        const m = hyp(tx, ty);
        want = P > 0.02 ? Math.min(1, 0.4 + m) * (0.5 + P * (3.4 + 3.0 * a.s)) : Math.min(m * 0.9, 1.7);
        if (m > 0.001) { tx /= m; ty /= m; }
      }
      // inside a pen: settle and mill
      if (a.pen >= 0) { const p = L.pens[a.pen], dx = (p.x0 + p.x1) / 2 - a.x, dy = (p.y0 + p.y1) / 2 - a.y, q = hyp(dx, dy) || 1; tx = tx * 0.4 + dx / q * 0.25; ty = ty * 0.4 + dy / q * 0.25; want = Math.min(want, 0.8); }
      if (a.kind === 'ram' && a.charge > 0) { const q = hyp(fx, fy) || 1; tx = fx / q; ty = fy / q; want = 6.2; }
      want *= terrain(L, a.x, a.y) * (a.kind === 'lamb' ? 1.05 : 1);
      // inertia: a flock is water, not a cloud of flies
      const acc = a.bolt > 0 ? 7 : 2.6 + 3 * Math.min(1, P * 2), lim = acc * DT, dvx = tx * want - a.vx, dvy = ty * want - a.vy, dv = hyp(dvx, dvy);
      if (dv > lim) { a.vx += dvx / dv * lim; a.vy += dvy / dv * lim; } else { a.vx += dvx; a.vy += dvy; }
      a.x += a.vx * DT; a.y += a.vy * DT;
      collide(W, a, 0.42 * a.size, false);
      const sp = hyp(a.vx, a.vy);
      if (sp > 0.12) { const k = Math.min(1, DT * 5); a.hx += (a.vx / sp - a.hx) * k; a.hy += (a.vy / sp - a.hy) * k; const h = hyp(a.hx, a.hy) || 1; a.hx /= h; a.hy /= h; }
      a.spd = sp; a.leg += sp * DT * 2.6;
      // calm comes back slowly; a lying dog helps
      a.s += gain * nerve * 1.9 * DT;
      a.s -= DT * (0.055 + (P < 0.01 ? 0.09 : 0) + (d.lie && hyp(d.x - a.x, d.y - a.y) < 22 ? 0.12 : 0) + (inBr ? 0.15 : 0) + (a.pen >= 0 ? 0.2 : 0)) * D.calm;
      a.s = clamp(a.s, 0, 1);
      a.P = own;
      if (a.pen < 0) { for (let k = 0; k < L.pens.length; k++) { const p = L.pens[k]; if (a.x > p.x0 + 0.5 && a.x < p.x1 - 0.5 && a.y > p.y0 + 0.5 && a.y < p.y1 - 0.5) { a.pen = k; a.s *= 0.7; break; } } }
      if (r() < 0.0015 + a.s * a.s * 0.025 && W.t - a.lastBleat > 2) { a.lastBleat = W.t; W.ev.push({ k: 'bleat', i, s: a.s }); }
      if (required(W, a)) { sum += a.s; cnt++; }
    }
    if (cnt) { W.stress += sum / cnt; W.sN++; }
  }
  function nearest(list, x, y) { let best = null, bd = 1e9; for (const c of list) { const q = hyp(x - c.x, y - c.y) - c.r; if (q < bd) { bd = q; best = c; } } return best ? { c: best, d: bd + best.r } : null; }

  // keep a body out of walls, trees, water and pens; dogs pass stiles and swim
  function solid(b, list, rad) { for (let i = 0; i < list.length; i++) { const c = list[i], dx = b.x - c.x, dy = b.y - c.y, q = hyp(dx, dy); if (q < c.r + rad && q > 0.001) { b.x = c.x + dx / q * (c.r + rad); b.y = c.y + dy / q * (c.r + rad); } } }
  function collide(W, b, rad, dog) {
    const L = W.L;
    for (const w of L.walls) {
      const n = segNear(b.x, b.y, w.ax, w.ay, w.bx, w.by);
      if (n.d < rad) {
        if (dog && L.stiles.length && L.stiles.some(s => hyp(s.x - n.x, s.y - n.y) < 1.1)) continue;
        const q = n.d || 0.001, nx = (b.x - n.x) / q, ny = (b.y - n.y) / q;
        b.x = n.x + nx * rad; b.y = n.y + ny * rad;
        const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
      }
    }
    if (!dog && b.pen >= 0) {                              // penned: the gate is shut behind it
      const g = L.pens[b.pen].gate, n = segNear(b.x, b.y, g.ax, g.ay, g.bx, g.by);
      if (n.d < rad) { const p = L.pens[b.pen]; b.x = n.x - p.nx * rad; b.y = n.y - p.ny * rad; }
    }
    solid(b, L.trees, rad); solid(b, L.rocks, rad);
    if (!dog) {
      solid(b, L.ponds, rad);
      const wa = waterAt(L, b.x, b.y, rad * 0.4);
      if (wa) { const dx = b.x - wa.x, dy = b.y - wa.y, q = hyp(dx, dy) || 0.001, s = L.streams[0].w / 2 + rad * 0.4 + 0.01; b.x = wa.x + dx / q * s; b.y = wa.y + dy / q * s; }
    }
    if (W.cart && W.cart.on && b !== W.cart) { const dx = b.x - W.cart.x, dy = b.y - W.cart.y, q = hyp(dx, dy); if (q < 2 + rad && q > 0.001) { b.x = W.cart.x + dx / q * (2 + rad); b.y = W.cart.y + dy / q * (2 + rad); } }
    b.x = clamp(b.x, rad, L.w - rad); b.y = clamp(b.y, rad, L.h - rad);
  }

  // ---- a trial: gates in a row, a lane to keep to, points to lose
  function course(W) {
    const C = W.L.course, req = W.sheep.filter(a => W.L.need.some(q => counts(W, a, q)));
    if (!req.length) return;
    let cx = 0, cy = 0; req.forEach(a => { cx += a.x; cy += a.y; }); cx /= req.length; cy /= req.length;
    const prev = W.lastC; W.lastC = { x: cx, y: cy };
    if (!prev || W.gate >= C.gates.length) return;
    const g = C.gates[W.gate];
    if (cross(prev.x, prev.y, cx, cy, g.ax, g.ay, g.bx, g.by)) { W.gates[W.gate] = 1; W.gate++; W.ev.push({ k: 'gate', ok: 1 }); return; }
    // gone past it without going through: the line from the gate before to this one, and on
    const a = W.gate ? C.gates[W.gate - 1] : { x: C.pts[0][0], y: C.pts[0][1] }, dx = g.x - a.x, dy = g.y - a.y, l = hyp(dx, dy) || 1, along = ((cx - a.x) * dx + (cy - a.y) * dy) / l;
    if (along > l + 7) { W.gates[W.gate] = 0; W.gate++; W.pts -= 10; W.ev.push({ k: 'gate', ok: 0 }); return; }
    if (W.n % 30 === 0) {                                    // off the line: a point every second, at most 8 a leg
      const off = segNear(cx, cy, a.x, a.y, g.x, g.y).d;
      if (off > C.lane && W.lost[W.gate] < 8) { W.lost[W.gate]++; W.pts -= 1; }
    }
    if (W.ev.some(e => e.k === 'bolt') && W.n % 3 === 0) W.pts -= 1;
  }

  // ---- how it went
  function medals(W) {
    const L = W.L, n = W.sheep.filter(a => required(W, a) || a.pen >= 0).length || W.sheep.length;
    const calm = W.sN ? W.stress / W.sN : 0, par = (L.par || 90) * W.D.time;
    return { calm: calm < 0.3 && W.bolts <= Math.max(1, Math.floor(n / 8)), quick: W.t <= par, quiet: W.barks <= L.barks, avg: calm, par };
  }
  function trialStars(p) { return p >= 85 ? 3 : p >= 70 ? 2 : 1; }

  // =========================================================================
  // The robot: drives every field on Relaxed (the test), and shows the way on request
  // =========================================================================
  function robot(W, M) {
    const L = W.L, d = W.dog, S = W.sheep;
    M.t = (M.t || 0) + 1;
    const I = { go: null, lie: false, bark: false, whistle: null };
    // a wolf first
    const w = W.wolf;
    if (w && w.mode === 'sneak') {
      let best = null, bd = 1e9; S.forEach(a => { if (a.pen < 0) { const q = hyp(a.x - w.x, a.y - w.y); if (q < bd) { bd = q; best = a; } } });
      if (best && bd < 22) { const q = hyp(w.x - d.x, w.y - d.y); if (q < 18 || bd < 6) I.bark = true; I.go = { x: (w.x + best.x) / 2, y: (w.y + best.y) / 2 }; return I; }
    }
    // a ram that means it
    if (S.some(a => a.kind === 'ram' && (a.charge > 0 || a.temper > 0.6) && hyp(a.x - d.x, a.y - d.y) < 9)) I.bark = true;
    // geese coming: one bark and they scatter
    if (W.geese.some(g => g.mode === 'charge' && hyp(g.x - d.x, g.y - d.y) < 4)) I.bark = true;
    // the next goal
    let group = S.filter(a => required(W, a));
    if (L.order) { const nx = group.filter(a => (a.kind === 'lamb' ? S[a.mother].mark : a.mark) === W.next); if (nx.length) group = nx; }
    if (L.bot.group) { const g = group.filter(a => a.group === L.bot.group); if (g.length) group = g; }
    if (!group.length) { I.go = null; return I; }
    // other dog: send it around its flock
    if (W.other && L.bot.other) botOther(W, M, I);
    // the way the flock should go: the waypoints, then the gate (or the gates of a trial), then inside.
    // Every sheep knows how far along it is; the dog works the ones furthest behind.
    if (!M.ways) M.ways = {};
    const pen = L.pens[(L.need.find(q => counts(W, group[0], q)) || L.need[0]).pen] || L.pens[0];
    const key = pen ? L.pens.indexOf(pen) : 0;
    let way = M.ways[key];
    if (!way) {
      way = (L.bot.via ? L.bot.via.map(p => ({ x: p[0], y: p[1] })) : L.via.slice());
      if (L.course) L.course.gates.forEach((g, i) => { const prev = i ? L.course.gates[i - 1] : { x: L.course.pts[0][0], y: L.course.pts[0][1] }, dx = g.x - prev.x, dy = g.y - prev.y, l = hyp(dx, dy) || 1; way.push({ x: g.x - dx / l * 5, y: g.y - dy / l * 5, pre: i }, { x: g.x + dx / l * 6, y: g.y + dy / l * 6, gate: i }); });
      if (pen) way.push({ x: pen.out.x, y: pen.out.y, out: 1 }, { x: pen.gate.x - pen.nx * 2, y: pen.gate.y - pen.ny * 2, last: 1 });
      M.ways[key] = way;
    }
    const reach = L.bot.reach || 5;
    if (M.t % 4 === 1 || !M.kd) group.forEach(a => {
      if (a.k == null) a.k = 0;
      while (a.k < way.length - 1) {
        const p = way[a.k], nx = way[a.k + 1], q = hyp(a.x - p.x, a.y - p.y);
        if (p.gate != null || p.pre != null) { if (W.gate > (p.gate != null ? p.gate : p.pre) || (p.pre != null && q < 3)) { a.k++; continue; } break; }   // a trial gate counts only when it is passed
        const past = ((a.x - p.x) * (nx.x - p.x) + (a.y - p.y) * (nx.y - p.y)) > 0 && !wallBetween(L, a.x, a.y, p.x, p.y) && !(p.out && q > 3);
        if (q < reach || past) a.k++; else break;
      }
      if (a.k > 0 && wallBetween(L, a.x, a.y, way[a.k].x, way[a.k].y) && !wallBetween(L, a.x, a.y, way[a.k - 1].x, way[a.k - 1].y) && way[a.k - 1].gate == null) a.k--;    // stuck on the wrong side of a fence
    });
    M.kd = 1;
    let lag = 1e9; group.forEach(a => { if (a.k == null) a.k = 0; });
    if (group.some(a => a.kind !== 'black') && group.some(a => a.kind === 'black')) group = group.filter(a => a.kind !== 'black');    // the black one last: it follows a standing dog anyway
    group.forEach(a => { if (a.k < lag) lag = a.k; });
    const behind = group.filter(a => a.k === lag);
    let mx = med(behind.map(a => a.x)), my = med(behind.map(a => a.y));
    if (M.anchor && behind.some(a => hyp(a.x - M.anchor.x, a.y - M.anchor.y) < 10)) { mx = M.anchor.x; my = M.anchor.y; }     // stay with the bunch already in hand
    let core = behind.filter(a => hyp(a.x - mx, a.y - my) < 14); if (!core.length) core = behind;
    let cx = 0, cy = 0; core.forEach(a => { cx += a.x; cy += a.y; }); cx /= core.length; cy /= core.length;
    M.anchor = { x: cx, y: cy };
    let far = null, fd = 0; behind.forEach(a => { const q = hyp(a.x - cx, a.y - cy); if (q > fd) { fd = q; far = a; } });
    if (far && fd > Math.sqrt(core.length) * 1.1 + 8) {            // more than one bunch out: fetch the nearest one, and keep at it
      const out = behind.filter(a => hyp(a.x - cx, a.y - cy) > Math.sqrt(core.length) * 1.1 + 8);
      const keep = M.farI != null && out.find(a => a.i === M.farI);
      far = keep || out.reduce((b, a) => (hyp(a.x - cx, a.y - cy) < hyp(b.x - cx, b.y - cy) ? a : b));
      fd = hyp(far.x - cx, far.y - cy); M.farI = far.i;
    } else M.farI = null;
    const R = R0 * (0.7 + 0.3 * W.D.nerve * L.nerve) * (L.sleepy ? 0.5 : 1), spread = Math.sqrt(core.length) * 1.1 + 2;
    const T = sheepWay(L, M, cx, cy, way[lag]);
    M.inside = !!T.last;
    const tdx = T.x - cx, tdy = T.y - cy, tq = hyp(tdx, tdy) || 1, ux = tdx / tq, uy = tdy / tq;
    let P, close = false;
    const avg = core.reduce((s, a) => s + a.s, 0) / core.length;
    // lie down when they are upset
    if (M.rest > 0) { M.rest--; I.lie = true; return I; }
    if (avg > 0.55 && hyp(d.x - cx, d.y - cy) < R * 1.3) { M.rest = 30; I.lie = true; return I; }
    if (L.sleepy && avg < 0.2 && hyp(d.x - cx, d.y - cy) < R * 2.2 && W.t - W.barkT > 5) I.bark = true;
    // the black one is led, not driven: stand on the far side of it, toward where it should go, and it comes
    const lead = far && far.kind === 'black' && fd > spread + 6 ? far : core.length === 1 && core[0].kind === 'black' ? core[0] : null;
    if (lead && lead.s < 0.5) {
      const T2 = way[lead.k] || T, lx = T2.x - lead.x, ly = T2.y - lead.y, lq = hyp(lx, ly) || 1, k2 = Math.min(6, lq + 2.5);
      const LP = { x: clamp(lead.x + lx / lq * k2, 1, L.w - 1), y: clamp(lead.y + ly / lq * k2, 1, L.h - 1) };
      I.go = route(W, M, d, LP); return I;
    }
    if (far && fd > spread + 6 && !(far.hid && L.bot.skipHid)) {
      // fetch the one that is out: from beyond it, toward the others
      const toC = sheepWay(L, M.fw || (M.fw = {}), far.x, far.y, { x: cx, y: cy });     // around water and walls, if need be
      const ox = far.x - toC.x, oy = far.y - toC.y, q = hyp(ox, oy) || 1;
      P = { x: far.x + ox / q * R * 0.7, y: far.y + oy / q * R * 0.7 }; close = hyp(d.x - far.x, d.y - far.y) < R * 1.1;
      if (far.hid && hyp(d.x - far.x, d.y - far.y) < R) P = { x: far.x + ox / q * 1.5, y: far.y + oy / q * 1.5 };
    } else {
      const back = ((M.inside ? R * 0.4 : R * (L.bot.push || 0.6)) + spread * 0.4) * (1 - 0.55 * (M.press || 0));
      P = { x: cx - ux * back, y: cy - uy * back }; close = true;
    }
    P.x = clamp(P.x, 1, L.w - 1); P.y = clamp(P.y, 1, L.h - 1);
    // a tree or a rock in the spot: stand beside it instead, still behind them
    for (const c of L.trees.concat(L.rocks)) { const ex = P.x - c.x, ey = P.y - c.y, q = hyp(ex, ey); if (q < c.r + 0.7) { const u = q > 0.01 ? 1 / q : 0; P = { x: c.x + (u ? ex * u : 1) * (c.r + 0.8), y: c.y + (u ? ey * u : 0) * (c.r + 0.8) }; } }
    for (const c of L.ponds) { const ex = P.x - c.x, ey = P.y - c.y, q = hyp(ex, ey); if (q < c.r + 0.9) { const px = -uy, py = ux, sd = ex * px + ey * py >= 0 ? 1 : -1; P = { x: c.x + px * sd * (c.r + 1.2) + ux * 0.8, y: c.y + py * sd * (c.r + 1.2) + uy * 0.8 }; } }
    // around the flock, not through it
    const dcx = d.x - cx, dcy = d.y - cy, dq = hyp(dcx, dcy) || 1, pcx = P.x - cx, pcy = P.y - cy, pq = hyp(pcx, pcy) || 1;
    const angle = Math.acos(clamp((dcx * pcx + dcy * pcy) / (dq * pq), -1, 1));
    let goal = P;
    if (angle > 0.9 && dq < R * 1.6 + spread) {
      // around the short way, unless that way runs into the edge of the field or a wall: then the long way
      const rr = Math.max(R * 1.25 + spread, dq), sd0 = dcx * pcy - dcy * pcx > 0 ? 1 : -1;
      for (const side of [sd0, -sd0]) {
        const a0 = Math.atan2(dcy, dcx) + side * 0.8, ux2 = cx + Math.cos(a0) * rr, uy2 = cy + Math.sin(a0) * rr;
        const g2 = { x: clamp(ux2, 1, L.w - 1), y: clamp(uy2, 1, L.h - 1) };
        if (hyp(g2.x - ux2, g2.y - uy2) < rr * 0.5 && !wallBetween(L, cx, cy, g2.x, g2.y)) { goal = g2; break; }
      }
    }
    const nav = route(W, M, d, goal);
    const gd = hyp(nav.x - d.x, nav.y - d.y);
    // slowly when it is close to them
    if (close && goal === P && hyp(d.x - cx, d.y - cy) < R * 1.4 + spread) { const k = Math.min(gd, L.bot.slow || 2.6); I.go = { x: d.x + (nav.x - d.x) / (gd || 1) * k, y: d.y + (nav.y - d.y) / (gd || 1) * k }; }
    else I.go = nav;
    // no headway for a while: press closer
    if (M.t % 30 === 0) { const prog = M.lastTq == null ? 9 : M.lastTq - tq; M.press = clamp((M.press || 0) + (prog < 0.6 && goal === P ? 0.15 : -0.2), 0, 1); M.lastTq = tq; }
    if (gd < 0.5 && goal === P) I.go = { x: d.x + (cx - d.x) * 0.08, y: d.y + (cy - d.y) * 0.08 };
    return I;
  }
  const med = list => { const s = list.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
  function botOther(W, M, I) {
    const L = W.L, o = W.other, b = L.bot.other, mine = W.sheep.filter(a => a.pen < 0 && a.group === b.group);
    if (W.n % 15) return;
    if (!mine.length) { if (o.cmd !== 'lie') I.whistle = 'lie'; return; }
    let cx = 0, cy = 0; mine.forEach(a => { cx += a.x; cy += a.y; }); cx /= mine.length; cy /= mine.length;
    const T = hyp(cx - b.to[0], cy - b.to[1]) < 5 && L.pens[b.pen || 0] ? L.pens[b.pen || 0].in : { x: b.to[0], y: b.to[1] };
    const want = Math.atan2(cy - T.y, cx - T.x), have = Math.atan2(o.y - cy, o.x - cx);
    let da = want - have; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
    const cmd = Math.abs(da) > 0.45 ? (da > 0 ? 'come' : 'away') : 'walk';
    if (cmd !== o.cmd) I.whistle = cmd;
  }
  // the dog's own way around walls: a grid, found again now and then
  function route(W, M, d, to) {
    const L = W.L;
    if (!wallBetween(L, d.x, d.y, to.x, to.y)) { M.path = null; return to; }
    const key = Math.round(to.x / 3) + ',' + Math.round(to.y / 3);
    if (!M.path || M.pathKey !== key || M.t - M.pathT > 20) { M.path = astar(L, d, to); M.pathKey = key; M.pathT = M.t; }
    if (!M.path || !M.path.length) return to;
    while (M.path.length > 1 && !wallBetween(L, d.x, d.y, M.path[1][0], M.path[1][1])) M.path.shift();
    if (M.path.length && hyp(M.path[0][0] - d.x, M.path[0][1] - d.y) < 0.8) M.path.shift();
    return M.path.length ? { x: M.path[0][0], y: M.path[0][1] } : to;
  }
  function wallBetween(L, ax, ay, bx, by) {
    for (const w of L.walls) if (cross(ax, ay, bx, by, w.ax, w.ay, w.bx, w.by)) { const n = L.stiles.find(s => segNear(s.x, s.y, w.ax, w.ay, w.bx, w.by).d < 0.6); if (n && hyp(n.x - (ax + bx) / 2, n.y - (ay + by) / 2) < hyp(ax - bx, ay - by) / 2 + 0.5 && segNear(n.x, n.y, ax, ay, bx, by).d < 1) continue; return true; }
    if (segAcross(L.trees, ax, ay, bx, by)) return true;
    return false;
  }
  function segAcross(list, ax, ay, bx, by) { for (const c of list) if (segNear(c.x, c.y, ax, ay, bx, by).d < c.r + 0.3) return true; return false; }
  const DX8 = [1, -1, 0, 0, 1, 1, -1, -1], DY8 = [0, 0, 1, -1, 1, -1, 1, -1];
  // what a sheep cannot cross: walls (stiles too), water off the bridges, ponds, trunks and rocks
  function sheepGrid(L) {
    const cw = Math.ceil(L.w), ch = Math.ceil(L.h);
    if (!L.gridS) {
      L.gridS = new Uint8Array(cw * ch);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const px = x + 0.5, py = y + 0.5;
        let bad = false;
        for (const w of L.walls) if (segNear(px, py, w.ax, w.ay, w.bx, w.by).d < 0.55) { bad = true; break; }
        if (!bad && (inC(L.trees, px, py, 0.4) || inC(L.rocks, px, py, 0.4) || inC(L.ponds, px, py, 0.3) || waterAt(L, px, py, 0.2))) bad = true;
        L.gridS[y * cw + x] = bad ? 1 : 0;
      }
    }
    return L.gridS;
  }
  function wallCross(L, ax, ay, bx, by) { for (const w of L.walls) if (cross(ax, ay, bx, by, w.ax, w.ay, w.bx, w.by)) return true; return false; }
  function seesS(L, ax, ay, bx, by) {               // a clear line for sheep?
    if (wallCross(L, ax, ay, bx, by)) return false;
    const G = sheepGrid(L), cw = Math.ceil(L.w), ch = Math.ceil(L.h), l = hyp(bx - ax, by - ay), n = Math.ceil(l / 0.5);
    for (let i = 1; i < n; i++) { if (i * 0.5 < 1.0 && l > 1.5) continue; const x = (ax + (bx - ax) * i / n) | 0, y = (ay + (by - ay) * i / n) | 0; if (x >= 0 && y >= 0 && x < cw && y < ch && G[y * cw + x]) return false; }
    return true;
  }
  // where the bunch at (cx, cy) should head to reach T around what is in the way
  function sheepWay(L, M, cx, cy, T) {
    if (seesS(L, cx, cy, T.x, T.y)) return T;
    const key = Math.round(cx / 2) + ',' + Math.round(cy / 2) + ',' + Math.round(T.x) + ',' + Math.round(T.y);
    if (M.swKey !== key) {
      M.swKey = key; M.sw = null;
      // start from the nearest open cell: a bunch pressed to a wall stands in the wall's margin
      const G = sheepGrid(L), cw = Math.ceil(L.w), ch = Math.ceil(L.h);
      let sx = cx, sy = cy, best = 1e9;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = (cx | 0) + dx, y = (cy | 0) + dy; if (x < 0 || y < 0 || x >= cw || y >= ch || G[y * cw + x]) continue; const q = hyp(x + 0.5 - cx, y + 0.5 - cy); if (q < best && !wallCross(L, cx, cy, x + 0.5, y + 0.5)) { best = q; sx = x + 0.5; sy = y + 0.5; } }
      const path = astar(L, { x: sx, y: sy }, T, true);
      if (path) { for (let i = path.length - 1; i > 0; i--) if (seesS(L, cx, cy, path[i][0], path[i][1])) { M.sw = { x: path[i][0], y: path[i][1] }; break; } if (!M.sw && path[1]) M.sw = { x: path[1][0], y: path[1][1] }; }
    }
    return M.sw ? Object.assign({}, T, { x: M.sw.x, y: M.sw.y, last: false }) : T;
  }
  function astar(L, from, to, forSheep) {
    const S2 = 1, cw = Math.ceil(L.w / S2), ch = Math.ceil(L.h / S2), N = cw * ch;
    if (!L.grid) {                                          // what the dog cannot cross, once a field
      L.grid = new Uint8Array(N);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const px = (x + 0.5) * S2, py = (y + 0.5) * S2;
        let bad = false;
        for (const w of L.walls) if (segNear(px, py, w.ax, w.ay, w.bx, w.by).d < 0.75) { if (!L.stiles.some(s => hyp(s.x - px, s.y - py) < 1.3)) { bad = true; break; } }
        if (!bad && (inC(L.trees, px, py, 0.5) || inC(L.rocks, px, py, 0.5))) bad = true;
        L.grid[y * cw + x] = bad ? 1 : 0;
      }
    }
    const G = forSheep ? sheepGrid(L) : L.grid, idx = (x, y) => y * cw + x, sx = clamp(Math.floor(from.x / S2), 0, cw - 1), sy = clamp(Math.floor(from.y / S2), 0, ch - 1), ex = clamp(Math.floor(to.x / S2), 0, cw - 1), ey = clamp(Math.floor(to.y / S2), 0, ch - 1);
    if (!L.ag) { L.ag = new Float32Array(N); L.ac = new Int32Array(N); L.ad = new Uint8Array(N); }
    const g = L.ag.fill(1e9), came = L.ac.fill(-1), done = L.ad.fill(0);
    // a small heap of [cost, cell]
    const hk = [], hv = [];
    const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; { const t1 = hk[p]; hk[p] = hk[i]; hk[i] = t1; const t2 = hv[p]; hv[p] = hv[i]; hv[i] = t2; } i = p; } };
    const pop = () => { const v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r; if (m === i) break; { const t1 = hk[m]; hk[m] = hk[i]; hk[i] = t1; const t2 = hv[m]; hv[m] = hv[i]; hv[i] = t2; } i = m; } } return v; };
    const s0 = idx(sx, sy); g[s0] = 0; push(0, s0);
    let found = -1;
    while (hk.length) {
      const cur = pop();
      if (done[cur]) continue; done[cur] = 1;
      const x = cur % cw, y = (cur / cw) | 0;
      if (x === ex && y === ey) { found = cur; break; }
      for (let k = 0; k < 8; k++) {
        const nx = x + DX8[k], ny = y + DY8[k];
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const ni = idx(nx, ny); if (G[ni] && !(nx === ex && ny === ey)) continue;
        if (k > 3 && (G[idx(nx, y)] || G[idx(x, ny)])) continue;
        if (cur === s0 && wallCross(L, from.x, from.y, (nx + 0.5) * S2, (ny + 0.5) * S2)) continue;   // not out of a wall cell through the wall
        const ng = g[cur] + (k > 3 ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; push(ng + hyp(ex - nx, ey - ny), ni); }
      }
    }
    if (found < 0) return null;
    const out = []; for (let c = found; c >= 0; c = came[c]) out.unshift([(c % cw + 0.5) * S2, ((c / cw | 0) + 0.5) * S2]);
    out.push([to.x, to.y]);
    return out;
  }
  // a whole field by robot → { won, t, W }
  function botRun(L, diff, maxT, seed) {
    const W = create(L, { diff: diff || 'relaxed', seed: seed || 'bot' }), M = {};
    const end = (maxT || 900) / DT;
    while (!W.done && !W.fail && W.n < end) step(W, robot(W, M));
    return { won: W.done && !W.fail, t: W.t, W };
  }

  // =========================================================================
  // Fields made by chance: the daily, the endless gather, the free meadow
  // =========================================================================
  const SEASONS = ['winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'winter'];
  function made(seed, level) {
    const r = K.rng('made:' + seed), lv = level || 3, w = 44 + r.int(16) + Math.min(20, lv * 2), h = 60 + r.int(20) + Math.min(30, lv * 3);
    const season = r.pick(['spring', 'summer', 'autumn', 'winter']);
    const side = r.pick(['n', 'e', 'w']), pw = 10, ph = 8;
    const pen = side === 'n' ? { x: w * (0.25 + r() * 0.4), y: 3, w: pw, h: ph, gate: 's' } : side === 'e' ? { x: w - ph - 3, y: h * (0.15 + r() * 0.3), w: ph, h: pw, gate: 'w' } : { x: 3, y: h * (0.15 + r() * 0.3), w: ph, h: pw, gate: 'e' };
    const def = { id: 'made-' + seed, name: '', w, h, season, pen, dog: [w / 2, h - 4], flock: [], trees: [], mud: [], bracken: [], seed: 'made-' + seed, par: 0 };
    const n = 6 + Math.min(24, lv * 2) + r.int(5), groups = 1 + r.int(Math.min(3, 1 + (lv >> 2)));
    for (let g = 0; g < groups; g++) def.flock.push({ n: Math.ceil(n / groups), x: w * (0.2 + r() * 0.6), y: h * (0.35 + r() * 0.4), r: 4 + r() * 3, mark: g === 0 ? [1, 2, 3] : [] });
    for (let i = 0; i < 2 + r.int(4); i++) def.trees.push([w * (0.1 + r() * 0.8), h * (0.25 + r() * 0.6), 1.6 + r() * 1.4]);
    if (lv > 2 && r() < 0.6) for (let i = 0; i < 1 + r.int(3); i++) def.mud.push([w * (0.15 + r() * 0.7), h * (0.3 + r() * 0.5), 2.5 + r() * 3]);
    if (lv > 4 && r() < 0.5) for (let i = 0; i < 1 + r.int(2); i++) def.bracken.push([w * (0.1 + r() * 0.8), h * (0.3 + r() * 0.5), 3 + r() * 3]);
    if (lv > 3 && r() < 0.45) {   // a hedge across, with one gap, between the pen and every flock
      const top = pen.y + pen.h + 14, lo = Math.min(...def.flock.map(f => f.y - f.r)) - 5;
      if (lo - top > 3) { const y = top + r() * (lo - top), gap = w * (0.3 + r() * 0.4); def.hedges = [[0, y, gap - 3.5, y], [gap + 3.5, y, w, y]]; def.via = [[gap, y + 5], [gap, y - 5]]; def.gapAt = [gap, y]; }
    }
    if (lv > 5 && r() < 0.3) def.wind = [r() - 0.5, r() - 0.5];
    if (lv > 6 && r() < 0.25) def.fog = true;
    def.need = lv > 2 && r() < 0.5 ? 'marked' : 'all';
    if (lv > 7 && r() < 0.3) { def.need = 'marked'; def.order = true; }
    // keep the field clear of things lying in a flock or on the pen
    const pr = [pen.x - 4, pen.y - 4, pen.x + pen.w + 4, pen.y + pen.h + 4], off = c => !(c[0] > pr[0] - c[2] && c[0] < pr[2] + c[2] && c[1] > pr[1] - c[2] && c[1] < pr[3] + c[2]) && def.flock.every(f => hyp(c[0] - f.x, c[1] - f.y) > f.r + c[2] + 2) && hyp(c[0] - def.dog[0], c[1] - def.dog[1]) > c[2] + 2 && !(def.gapAt && hyp(c[0] - def.gapAt[0], c[1] - def.gapAt[1]) < c[2] + 6) && !(def.hedges && Math.abs(c[1] - def.hedges[0][1]) < c[2] + 1);
    def.trees = def.trees.filter(off); def.mud = def.mud.filter(off); def.bracken = def.bracken.filter(off);
    return def;
  }
  const dailyDef = day => Object.assign(made('day:' + day, 6), { id: 'daily', name: 'Daily field', daily: day });
  const gatherDef = (round, run) => Object.assign(made('gather:' + run + ':' + round, 1 + round), { id: 'gather', name: 'Gather ' + round, limit: 0 });
  function meadowDef(season) {
    return { id: 'meadow', name: 'Free meadow', w: 90, h: 120, season: season || 'summer', free: true, dog: [45, 112], pen: { x: 6, y: 6, w: 14, h: 11, gate: 's' }, flock: [{ n: 24, x: 40, y: 60, r: 9 }, { n: 14, x: 68, y: 34, r: 6 }, { n: 10, x: 24, y: 88, r: 5 }, { n: 1, x: 70, y: 90, r: 1, kind: 'black' }], trees: [[30, 30, 3], [64, 76, 3.4], [80, 102, 2.6], [14, 54, 2.2]], bracken: [[78, 14, 6], [12, 104, 5]], mud: [[50, 92, 4]], stream: { pts: [[0, 46], [30, 50], [60, 44], [90, 48]], w: 3, bridges: [[45, 47]] }, geese: { n: 5, x: 74, y: 60 }, ponds: [[80, 62, 3.4]], seed: 'meadow', need: 'all' };
  }

  // =========================================================================
  // What is kept (K.data): fields done with medals and best times, the story read, endings, dailies, the best gather
  // =========================================================================
  const okId = s => typeof s === 'string' && /^[a-z0-9-]{1,24}$/.test(s);
  function clean(raw) {
    const o = { at: okId(raw.at) ? raw.at : '', f: {}, read: {}, end: {}, d: {}, gather: 0, choice: raw.choice === 'home' || raw.choice === 'national' ? raw.choice : '' };
    const f = raw.f && typeof raw.f === 'object' ? raw.f : {};
    Object.keys(f).forEach(id => { const x = f[id]; if (!okId(id) || !x || typeof x !== 'object') return; o.f[id] = { m: clamp(x.m | 0, 0, 7), t: x.t > 0 && x.t < 36000 ? Math.round(x.t * 10) / 10 : 0, p: clamp(x.p | 0, 0, 100) }; });
    Object.keys(raw.read || {}).forEach(id => { if (okId(id) && raw.read[id]) o.read[id] = 1; });
    Object.keys(raw.end || {}).forEach(id => { if (okId(id) && raw.end[id]) o.end[id] = 1; });
    Object.keys(raw.d || {}).forEach(k => { const x = raw.d[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && x && x.t > 0) o.d[k] = { t: Math.round(x.t * 10) / 10, m: clamp(x.m | 0, 0, 7) }; });
    o.gather = clamp(raw.gather | 0, 0, 9999);
    return o;
  }
  function merge(a, b) {
    const o = clean(a), y = clean(b);
    Object.keys(y.f).forEach(id => { const p = o.f[id], q = y.f[id]; o.f[id] = p ? { m: p.m | q.m, t: p.t && q.t ? Math.min(p.t, q.t) : p.t || q.t, p: Math.max(p.p, q.p) } : q; });
    Object.assign(o.read, y.read); Object.assign(o.end, y.end);
    Object.keys(y.d).forEach(k => { const p = o.d[k], q = y.d[k]; o.d[k] = p ? { t: Math.min(p.t, q.t), m: p.m | q.m } : q; });
    o.gather = Math.max(o.gather, y.gather);
    o.choice = o.choice || y.choice;
    if (!o.at || (y.at && y.at > o.at)) o.at = y.at || o.at;   // the field ids sort in the order of the year
    return o;
  }
  const bits = m => (m.calm ? 1 : 0) | (m.quick ? 2 : 0) | (m.quiet ? 4 : 0);
  const count = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);

  const Game = { DT, DIFF, R0, WALK, TROT, SPRINT, compile, create, step, robot, botRun, needs, counts, welcome, required, medals, trialStars, made, dailyDef, gatherDef, meadowDef, clean, merge, bits, count, blocked, waterAt, lineNear, lineAt, segNear, inC, onRoad, SEASONS };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__sheepdogGame = Game;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('sheepdog.css');
  const ID = 'sheepdog', BASE = './txt/widgets/sheepdog/', TILT = 0.84;
  let FIELDS = null, STORY = null;
  const loadAll = () => (FIELDS && STORY ? Promise.resolve() : Promise.all([K.load(BASE + 'sheepdog-fields.js'), K.load(BASE + 'sheepdog-story.js')]).then(() => { FIELDS = window.__sheepdogFields; STORY = window.__sheepdogStory; }));

  // ---- the palette of the year: gouache greens by season
  const PAL = {
    winter: { g: ['#7f8d6a', '#97a27f', '#6b7a58', '#a9b08f'], beyond: '#66724f', hedge: ['#3d4b32', '#4f5e3c', '#5f6e47'], stone: ['#8a8a82', '#a19f95', '#75756e'], fl: ['#e8e4d6'], br: ['#8a5a32', '#a26a3a', '#6e4a2a'] },
    spring: { g: ['#76a552', '#8fbb63', '#5d8c43', '#a6c879'], beyond: '#5b8540', hedge: ['#355f2c', '#467535', '#5a8a3f'], stone: ['#8e8d84', '#a6a497', '#77776f'], fl: ['#fff6cf', '#f2cf3d', '#e7a3c9', '#ffffff'], br: ['#5f8a3a', '#79a046', '#4c7330'] },
    summer: { g: ['#8ea84f', '#a9bd62', '#6f8b3b', '#c0c878'], beyond: '#728b3e', hedge: ['#3b5a2a', '#4d6e33', '#62823d'], stone: ['#9a968a', '#b1ad9f', '#827f75'], fl: ['#f6eaa8', '#ffffff', '#e9c85a'], br: ['#6e8a36', '#8aa043', '#557030'] },
    autumn: { g: ['#9a9452', '#b4a660', '#7b773e', '#c6b672'], beyond: '#7c763f', hedge: ['#5a5a2c', '#7a6a32', '#8f5a2a'], stone: ['#8d897e', '#a5a194', '#76736a'], fl: ['#c8652a', '#d99a3a', '#b5482a'], br: ['#a2582a', '#bd7033', '#86452a'] },
    snow: { g: ['#e6ecf0', '#f6f8fa', '#d3dde6', '#ffffff'], beyond: '#d0dae2', hedge: ['#3e4c3a', '#55644c', '#e9eef2'], stone: ['#8b8e90', '#a3a6a8', '#727578'], fl: ['#b9c7d3'], br: ['#7d5a3e', '#93704f', '#cfd9e3'] }
  };
  const MARK = ['', '#d8432f', '#2f6fd6', '#e0a21a'];          // paint on the wool: red 1, blue 2, gold 3 (and the number on it)
  const WOOL = ['#f3ecdc', '#ece3cf', '#f7f1e4', '#e6dcc6'];
  const easeIO = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  // ---- sounds made on the spot
  function synth(F, P) {
    const on = () => F.soundOn, ctx = () => (on() ? K.audio() : null);
    let amb = null;
    const out = (a, pan, vol) => { const g = a.createGain(); g.gain.value = vol; let n = g; if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan || 0, -0.9, 0.9); g.connect(p); p.connect(a.destination); } else g.connect(a.destination); return n; };
    let noiseBuf = null;
    const noise = a => { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
    const env = (a, g, t, at, hold, rel, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + at + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + at + hold + rel); };
    return {
      bleat(kind, stress, pan, vol) {
        const a = ctx(); if (!a) return;
        const t = a.currentTime + 0.01, f0 = kind === 'lamb' ? 520 : kind === 'ram' ? 170 : 250 + Math.random() * 60, len = 0.38 + Math.random() * 0.25 - stress * 0.1;
        const o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), bp = a.createBiquadFilter(), lp = a.createBiquadFilter(), g = a.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.06 + stress * 0.15), t + len * 0.3); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + len);
        lfo.frequency.value = 6 + stress * 5; lg.gain.value = f0 * 0.045; lfo.connect(lg); lg.connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = kind === 'lamb' ? 1500 : 950; bp.Q.value = 1.6; lp.type = 'lowpass'; lp.frequency.value = 2600;
        o.connect(bp); bp.connect(lp); lp.connect(g); g.connect(out(a, pan, 1));
        env(a, g, t, 0.05, len * 0.6, len * 0.4, 0.09 * (vol == null ? 1 : vol));
        o.start(t); lfo.start(t); o.stop(t + len + 0.1); lfo.stop(t + len + 0.1);
      },
      bark() {
        const a = ctx(); if (!a) return;
        [0, 0.16].forEach((d, i) => {
          const t = a.currentTime + 0.01 + d, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(), n = noise(a), ng = a.createGain(), nf = a.createBiquadFilter();
          o.type = 'square'; o.frequency.setValueAtTime(i ? 380 : 430, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.11);
          f.type = 'lowpass'; f.frequency.value = 1400; o.connect(f); f.connect(g); g.connect(out(a, 0, 1)); env(a, g, t, 0.008, 0.03, 0.08, 0.09);
          nf.type = 'bandpass'; nf.frequency.value = 1100; nf.Q.value = 0.9; n.connect(nf); nf.connect(ng); ng.connect(out(a, 0, 1)); env(a, ng, t, 0.005, 0.02, 0.07, 0.12);
          o.start(t); o.stop(t + 0.2); n.start(t); n.stop(t + 0.15);
        });
      },
      whistle(kind) {
        const a = ctx(); if (!a) return;
        const shapes = { come: [[1700, 2500, 0.22], [1700, 2500, 0.22]], away: [[2500, 1700, 0.22], [2500, 1700, 0.22]], walk: [[2300, 2300, 0.1], [2300, 2300, 0.1], [2300, 2300, 0.1]], lie: [[2500, 1900, 0.6]] }[kind] || [[2000, 2000, 0.2]];
        let t = a.currentTime + 0.01;
        shapes.forEach(s => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(s[0], t); o.frequency.exponentialRampToValueAtTime(s[1], t + s[2]); o.connect(g); g.connect(out(a, 0, 1)); env(a, g, t, 0.02, s[2] - 0.05, 0.05, 0.05); o.start(t); o.stop(t + s[2] + 0.1); t += s[2] + 0.07; });
      },
      honk(pan) {
        const a = ctx(); if (!a) return;
        [0, 0.2].forEach(d => { const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'square'; o.frequency.setValueAtTime(360, t); o.frequency.linearRampToValueAtTime(300, t + 0.14); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3; o.connect(f); f.connect(g); g.connect(out(a, pan, 1)); env(a, g, t, 0.01, 0.08, 0.06, 0.06); o.start(t); o.stop(t + 0.2); });
      },
      howl() {
        const a = ctx(); if (!a) return;
        const t = a.currentTime + 0.05, o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(560, t + 0.7); o.frequency.linearRampToValueAtTime(470, t + 1.8); o.frequency.linearRampToValueAtTime(330, t + 2.4);
        lfo.frequency.value = 5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
        o.connect(g); g.connect(out(a, 0.5, 1)); env(a, g, t, 0.3, 1.6, 0.6, 0.05); o.start(t); lfo.start(t); o.stop(t + 2.6); lfo.stop(t + 2.6);
      },
      clop() { const a = ctx(); if (!a) return; [0, 0.18, 0.42, 0.6].forEach(d => { const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.04); o.connect(g); g.connect(out(a, 0, 1)); env(a, g, t, 0.003, 0.01, 0.05, 0.03); o.start(t); o.stop(t + 0.08); }); },
      // wind, and what lives in it: birds by day, crickets by night
      ambience(want) {
        const a = want && on() && P.amb ? K.audio() : null;
        if (!a) { if (amb) { const x = amb; amb = null; try { x.g.gain.setTargetAtTime(0.0001, x.a.currentTime, 0.3); setTimeout(() => { try { x.n.stop(); } catch (e) {} }, 900); } catch (e) {} } return; }
        if (amb) return;
        const n = noise(a), lp = a.createBiquadFilter(), g = a.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 420; n.connect(lp); lp.connect(g); g.connect(a.destination); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.022, a.currentTime, 1.2);
        n.start(); amb = { a, n, g, lp };
      },
      gust(k) { if (amb) try { amb.g.gain.setTargetAtTime(0.012 + 0.03 * k, amb.a.currentTime, 0.8); amb.lp.frequency.setTargetAtTime(300 + 500 * k, amb.a.currentTime, 0.8); } catch (e) {} },
      chirp(night) {
        const a = ctx(); if (!a || !P.amb) return;
        const t = a.currentTime + 0.02;
        if (night) { for (let i = 0; i < 3; i++) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 4200; o.connect(g); g.connect(out(a, 0.6, 1)); env(a, g, t + i * 0.07, 0.005, 0.02, 0.02, 0.012); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.06); } return; }
        const f = 2600 + Math.random() * 1600;
        for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) { const o = a.createOscillator(), g = a.createGain(), u = t + i * 0.11; o.frequency.setValueAtTime(f, u); o.frequency.exponentialRampToValueAtTime(f * (1.2 + Math.random() * 0.3), u + 0.07); o.connect(g); g.connect(out(a, Math.random() * 1.6 - 0.8, 1)); env(a, g, u, 0.005, 0.04, 0.03, 0.014); o.start(u); o.stop(u + 0.1); }
      }
    };
  }

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🐕 Sheepdog', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats sd-stats">
          <div class="ck-stat sd-name"><span class="ck-k" data-k="where">Field</span><b class="ck-v ck-cut" data-v="where"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="in">Penned</span><b class="ck-v" data-v="in"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="time">Time</span><b class="ck-v" data-v="time"></b></div>
        </div>
        <div class="ck-stage sd-stage"><canvas class="ck-hold" role="img" aria-label="The field"></canvas></div>
        <div class="ck-bar sd-bar">
          <button class="ck-tool" data-act="lie" aria-pressed="false">${dogIcon('lie')}Lie down</button>
          <button class="ck-tool" data-act="bark">${dogIcon('bark')}Bark<sup hidden></sup></button>
          <button class="ck-tool sd-w" data-act="come" hidden>${dogIcon('come')}Come by</button>
          <button class="ck-tool sd-w" data-act="away" hidden>${dogIcon('away')}Away</button>
          <button class="ck-tool sd-w" data-act="walk" hidden>${dogIcon('walk')}Walk up</button>
          <button class="ck-tool sd-w" data-act="stay" hidden>${dogIcon('stay')}<span data-other>Bran</span> lie</button>
          <button class="ck-tool" data-act="release" hidden>${K.icon('unlock')}Open pen</button>
        </div>`,
      head: [{ id: 'fields', icon: 'grid', title: 'Fields', run: () => fieldsSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Journal', icon: 'book', run: () => journal() },
        mode() === 'story' ? { label: D.state.d[today] ? 'Daily field: done' : 'Daily field', icon: 'calendar', run: () => startMode('daily') } : { label: 'Back to the year', icon: 'left', run: () => startStory(cur()) },
        mode() !== 'gather' ? { label: 'Gather (endless)', icon: 'refresh', run: () => startMode('gather') } : null,
        mode() !== 'meadow' ? { label: 'Free meadow', icon: 'sun', run: () => startMode('meadow') } : { label: 'Meadow season: ' + P.meadow, icon: 'palette', run: () => { const all = ['spring', 'summer', 'autumn', 'winter']; P.set('meadow', all[(all.indexOf(P.meadow) + 1) % 4]); startMode('meadow'); } },
        '-',
        { label: 'Start the field again', icon: 'restart', off: !run || mode() === 'meadow', run: () => again() }],
      help: `<p><b>Drag</b> anywhere: the dog runs there. Near means a walk, far a sprint.</p>
        <p>Sheep move <b>away</b> from the dog. Come slowly from behind and they flow together; rush them and they scatter.</p>
        <p><b>Lie down</b> lets a nervous flock settle. <b>Bark</b> moves anything, at the price of calm.</p>
        <p>Painted sheep are the ones that count. Some fields want them in order, or only them.</p>
        <p>A lamb follows its mother. A ram turns on a dog that dawdles. The black one does the opposite.</p>
        <p>Whistles send the other dog <b>around</b> the flock or <b>up</b> to it.</p>
        <p>Medals: <b>Calm</b> (few bolting sheep), <b>Quick</b> (under par), <b>Quiet</b> (no barking).</p>
        <p>Keys: arrows (with <kbd>Shift</kbd> to run), <kbd>Space</kbd> lie down, <kbd>B</kbd> bark, <kbd>1</kbd>–<kbd>4</kbd> whistles.</p>`,
      layout, save,
      pause() { heldKeys.clear(); finger = null; stick = null; synthA.ambience(false); },
      resume() { if (run && !run.over) { synthA.ambience(true); Lp.start(); } },
      close() { synthA.ambience(false); },
      back: () => false,
      keys(k, e) {
        if (/^Arrow/.test(k)) { heldKeys.add(k); shift = e.shiftKey; return true; }
        if (k === ' ') { act('lie'); return true; }
        if (k === 'b') { act('bark'); return true; }
        const w = { 1: 'come', 2: 'away', 3: 'walk', 4: 'stay' }[k];
        if (w && run && run.W.other) { act(w); return true; }
        if (k === 'r') { again(); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { diff: 'normal', ctl: 'finger', left: 0, ring: 1, way: 0, amb: 1, big: 0, grass: 1, meadow: 'summer', play: null, mode: 'story', gr: null });
    const C = F.canvas(F.q('canvas')), Lp = F.loop(frame, false), synthA = synth(F, P);
    const heldKeys = new Set(); let shift = false;
    F.on(document, 'keyup', e => { if (/^Arrow/.test(e.key)) heldKeys.delete(e.key); shift = e.shiftKey; });
    F.on(window, 'blur', () => heldKeys.clear());

    let run = null;                    // { mode, def, L, W, prev, over, gr }
    let finger = null, stick = null, oneShot = {}, acc = 0, hudT = 0;
    const cam = { x: 0, y: 0, k: 14, set: false }, view = { w: 0, h: 0, base: 14 };
    const fx = [];                     // rings, dust, sparks: { k, x, y, t, life }
    let coachQ = [], coachI = 0, bg = null, lastAmb = 0, nextChirp = 4;
    const mode = () => (run ? run.mode : P.mode || 'story');
    const cur = () => (P.mode === 'story' && P.play && P.play.id) || D.state.at || FIELDS.list[0].id;
    F.root.classList.toggle('sd-left', !!P.left);
    F.root.classList.toggle('sd-big', !!P.big);

    // ---- where the year is
    const order = () => FIELDS.list;
    const idx = id => FIELDS.list.findIndex(f => f.id === id);
    const defOf = id => FIELDS.list.find(f => f.id === id) || FIELDS.list[0];
    const reached = () => Math.max(0, idx(D.state.at || FIELDS.list[0].id));
    function unlocked(id) { const i = idx(id); if (i < 0) return false; const f = FIELDS.list[i]; if (f.finale) return D.state.choice === f.finale || Object.keys(D.state.end).length > 0; return i <= reached(); }

    // ---- a field begins
    function begin(def, m, snap) {
      F.unsheet();
      const gr = m === 'gather' ? (snap && snap.gr) || { round: 1, run: K.uid(), total: 0 } : null;
      const L = compile(def), W = create(L, { diff: P.diff, seed: m === 'daily' ? def.daily : m === 'gather' ? 'g' + gr.round : 'p' });
      run = { mode: m, def, L, W, prev: null, over: false, gr, hold: false };
      if (snap && snap.W) restore(W, snap.W);
      P.set('mode', m);
      finger = stick = null; oneShot = {}; acc = 0; fx.length = 0; cam.set = false;
      bg = null; layout();
      setupBar(); hud();
      coachQ = (L.coach || []).slice(); coachI = 0;
      F.say(L.name || 'A field');
      Lp.start(); synthA.ambience(true);
      save();
      // the story before a field, the first time
      const pre = m === 'story' && !(snap && snap.W) ? (STORY.before[def.key] || []).filter(sc => !D.state.read[sc.id]) : [];
      if (pre.length) { run.hold = true; const r0 = run; scenes(pre.slice(), () => { if (run !== r0) return; run.hold = false; acc = 0; coachNext(); Lp.start(); }); }
      else coachNext();
    }
    function startStory(id) { if (!unlocked(id)) id = D.state.at || FIELDS.list[0].id; begin(defOf(id), 'story'); }
    function startMode(m) {
      if (m === 'daily') begin(dailyDef(today), 'daily');
      else if (m === 'gather') { const gr = { round: 1, run: K.uid(), total: 0 }; begin(gatherDef(1, gr.run), 'gather', { gr }); }
      else begin(meadowDef(P.meadow), 'meadow');
    }
    function again() {
      if (!run) return;
      if (run.mode === 'gather') { begin(gatherDef(run.gr.round, run.gr.run), 'gather', { gr: run.gr }); return; }
      begin(run.def, run.mode);
    }
    // what is put away: the field at hand, with every sheep where it stands
    function save() {
      if (!run || run.over) { if (run && run.over) P.set('play', null); return; }
      const W = run.W;
      P.set('play', { id: run.def.id, mode: run.mode, gr: run.gr, day: run.def.daily || '', season: run.mode === 'meadow' ? P.meadow : '', W: snapshot(W) });
    }
    const r2 = v => Math.round(v * 100) / 100;
    function snapshot(W) {
      return { t: r2(W.t), n: W.n, barks: W.barks, bolts: W.bolts, stress: r2(W.stress), sN: W.sN, next: W.next, gate: W.gate, gates: W.gates.slice(), pts: W.pts, lost: W.lost.slice(),
        dog: [r2(W.dog.x), r2(W.dog.y)], other: W.other ? [r2(W.other.x), r2(W.other.y), W.other.cmd] : null,
        sheep: W.sheep.map(a => [r2(a.x), r2(a.y), r2(a.s), a.pen, r2(a.hx), r2(a.hy)]), wolf: W.wolf ? [r2(W.wolf.x), r2(W.wolf.y), W.wolf.mode, r2(W.wolf.t)] : null, cart: W.cart ? [r2(W.cart.s), W.cart.dir] : null };
    }
    function restore(W, s) {
      try {
        if (!s || !Array.isArray(s.sheep) || s.sheep.length !== W.sheep.length) return;
        const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
        W.t = num(s.t, 0); W.n = num(s.n, 0); W.barks = num(s.barks, 0); W.bolts = num(s.bolts, 0); W.stress = num(s.stress, 0); W.sN = num(s.sN, 0); W.next = num(s.next, 1); W.gate = num(s.gate, 0); W.pts = num(s.pts, 100);
        if (Array.isArray(s.gates)) W.gates = s.gates.slice(0, 20); if (Array.isArray(s.lost)) W.lost = s.lost.slice(0, 10).map(x => num(x, 0)).concat([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 10);
        const L = W.L, inside = (x, y) => x > 0 && y > 0 && x < L.w && y < L.h;
        if (Array.isArray(s.dog) && inside(s.dog[0], s.dog[1])) { W.dog.x = s.dog[0]; W.dog.y = s.dog[1]; }
        if (W.other && Array.isArray(s.other) && inside(s.other[0], s.other[1])) { W.other.x = s.other[0]; W.other.y = s.other[1]; if (['come', 'away', 'walk', 'lie'].includes(s.other[2])) W.other.cmd = s.other[2]; }
        s.sheep.forEach((q, i) => { const a = W.sheep[i]; if (!Array.isArray(q) || !inside(q[0], q[1])) return; a.x = q[0]; a.y = q[1]; a.s = clamp(num(q[2], 0), 0, 1); a.pen = q[3] >= 0 && q[3] < L.pens.length ? q[3] | 0 : -1; const h = hyp(num(q[4], 1), num(q[5], 0)) || 1; a.hx = num(q[4], 1) / h; a.hy = num(q[5], 0) / h; });
        if (W.wolf && Array.isArray(s.wolf)) { W.wolf.x = num(s.wolf[0], W.wolf.x); W.wolf.y = num(s.wolf[1], W.wolf.y); if (['wait', 'sneak', 'run'].includes(s.wolf[2])) W.wolf.mode = s.wolf[2]; W.wolf.t = num(s.wolf[3], 10); }
        if (W.cart && Array.isArray(s.cart)) { W.cart.s = num(s.cart[0], 0); W.cart.dir = s.cart[1] === -1 ? -1 : 1; }
        W.inN = needs(W).reduce((n, x) => n + x.have, 0);
      } catch (e) { console.warn(e); }
    }

    // ---- the buttons at the bottom
    function setupBar() {
      const two = !!run.W.other && !run.L.still;
      F.qa('.sd-w').forEach(b => { b.hidden = !two; });
      if (two) F.q('[data-other]').textContent = run.L.other.name || 'Bran';
      F.q('[data-act="release"]').hidden = run.mode !== 'meadow';
      F.root.classList.toggle('sd-two', two);
    }
    function act(name) {
      if (!run || run.over) return;
      K.audio && F.soundOn && K.audio();
      if (name === 'lie') { const d = run.W.dog; if (d.lie) { d.lie = false; } else { oneShot.lie = true; finger = null; stick = null; heldKeys.clear(); } coachEvent('lie'); }
      else if (name === 'bark') { oneShot.bark = true; }
      else if (name === 'release') { run.W.sheep.forEach(a => { if (a.pen >= 0) { a.pen = -1; a.s = 0.2; } }); F.play('slide'); }
      else { oneShot.whistle = name === 'stay' ? 'lie' : name; coachEvent('whistle'); }
      Lp.start();
    }
    F.acts({ lie: () => act('lie'), bark: () => act('bark'), come: () => act('come'), away: () => act('away'), walk: () => act('walk'), stay: () => act('stay'), release: () => act('release') });

    // ---- one line of help at a time, on the first fields
    function coachNext() {
      F.coach.done && coachI && F.coach.done();
      const c = coachQ[coachI];
      if (!c || !run || run.mode !== 'story') return;
      F.coach(c[1], 'f' + run.def.id + '-' + coachI);
    }
    function coachEvent(k) {
      const c = coachQ[coachI];
      if (!c || c[0] !== k) return;
      F.coach.done(); coachI++;
      F.later(coachNext, 900);
    }

    // ---- touch and mouse: follow the finger, or a thumb stick
    const toWorld = (px, py) => ({ x: (px - view.w / 2) / cam.k + cam.x, y: (py - view.h / 2) / (cam.k * TILT) + cam.y });
    F.off(K.drag(C.el, {
      down(p, e) {
        if (!run || run.over) return false;
        K.audio && F.soundOn && K.audio(); synthA.ambience(true);
        const lift = e && e.pointerType === 'touch' ? 34 : 0;
        if (P.ctl === 'stick' && F.touch) stick = { x0: p.x, y0: p.y, x: p.x, y: p.y };
        else finger = { x: p.x, y: p.y - lift, lift };
        Lp.start();
        return true;
      },
      move(p) { if (stick) { stick.x = p.x; stick.y = p.y; } else if (finger) { finger.x = p.x; finger.y = p.y - finger.lift; } },
      up() { finger = null; stick = null; },
      cancel() { finger = null; stick = null; }
    }));
    function input() {
      const I = { go: null, stick: null, lie: !!oneShot.lie, bark: !!oneShot.bark, whistle: oneShot.whistle || null };
      oneShot = {};
      if (finger) I.go = toWorld(finger.x, finger.y);
      else if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, m = hyp(dx, dy), R = 56; I.stick = { x: dx / Math.max(R, m) * Math.min(1, m / R), y: dy / Math.max(R, m) * Math.min(1, m / R) / TILT }; }
      else if (heldKeys.size) {
        let x = 0, y = 0; heldKeys.forEach(k => { if (k === 'ArrowLeft') x--; if (k === 'ArrowRight') x++; if (k === 'ArrowUp') y--; if (k === 'ArrowDown') y++; });
        const m = hyp(x, y); if (m) I.stick = { x: x / m * (shift ? 1 : 0.5), y: y / m * (shift ? 1 : 0.5) };
      }
      return I;
    }

    // ---- the picture loop: rules at 30 a second, pictures as often as the screen likes
    function frame(dt, t) {
      if (!run) { Lp.stop(); return; }
      const W = run.W;
      if (!run.over && !run.hold) {
        acc += dt; let n = 0;
        while (acc >= DT && n < 4) {
          run.prev = keepPrev(W, run.prev);
          step(W, input()); events(W); acc -= DT; n++;
          if (W.done || W.fail) break;
        }
        if (W.done || W.fail) { finish(); }
      }
      moveCam(dt, false);
      fx.forEach(f => { f.t += dt; }); for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t > fx[i].life) fx.splice(i, 1);
      draw(t);
      if ((hudT += dt) > 0.2) { hudT = 0; hud(); }
      if (W.wind && P.amb) synthA.gust(Math.min(1, hyp(W.wind.x, W.wind.y)));
      if ((nextChirp -= dt) < 0) { nextChirp = 3 + Math.random() * 7; if (!run.L.snow && !run.L.fog) synthA.chirp(run.L.night); }
      if (run.over && !fx.length) Lp.stop();
    }
    function keepPrev(W, prev) {
      const o = prev || { sheep: [], geese: [] };
      o.dx = W.dog.x; o.dy = W.dog.y;
      if (W.other) { o.ox = W.other.x; o.oy = W.other.y; }
      if (W.wolf) { o.wx = W.wolf.x; o.wy = W.wolf.y; }
      if (W.cart) { o.cx = W.cart.x; o.cy = W.cart.y; }
      W.sheep.forEach((a, i) => { const q = o.sheep[i] || (o.sheep[i] = {}); q.x = a.x; q.y = a.y; });
      W.geese.forEach((a, i) => { const q = o.geese[i] || (o.geese[i] = {}); q.x = a.x; q.y = a.y; });
      return o;
    }
    // what happened in a step: sounds and marks on the field
    function events(W) {
      W.ev.forEach(e => {
        const a = e.i != null ? W.sheep[e.i] : null, pan = a ? clamp((a.x - cam.x) * cam.k / (view.w || 1) * 1.6, -0.9, 0.9) : 0, vol = a ? clamp(1.25 - hyp(a.x - cam.x, a.y - cam.y) / 30, 0.15, 1) : 1;
        switch (e.k) {
          case 'bleat': synthA.bleat(a.kind, a.s, pan, vol); fx.push({ k: 'baa', i: e.i, t: 0, life: 0.9 }); break;
          case 'bolt': if (Math.random() < 0.6) synthA.bleat(a.kind, 1, pan, vol); fx.push({ k: 'dust', x: a.x, y: a.y, t: 0, life: 0.6 }); coachEvent('bolt'); break;
          case 'bark': synthA.bark(); fx.push({ k: 'ring', x: W.dog.x, y: W.dog.y, t: 0, life: 0.7, r: 17 }); coachEvent('bark'); updBark(); break;
          case 'whistle': synthA.whistle(e.w); break;
          case 'in': F.play('pop', { up: Math.min(12, W.inN) }); F.buzz(8); coachEvent('in'); { const pen = run.L.pens[0]; if (pen) fx.push({ k: 'pen', x: pen.gate.x, y: pen.gate.y, t: 0, life: 0.6 }); } break;
          case 'next': F.play('tick'); break;
          case 'honk': synthA.honk(0); break;
          case 'peck': F.play('hit'); F.buzz(12); break;
          case 'ram': synthA.bleat('ram', 1, 0, 1); break;
          case 'butt': F.play('thud'); F.buzz(20); fx.push({ k: 'dust', x: W.dog.x, y: W.dog.y, t: 0, life: 0.6 }); break;
          case 'wolf': synthA.howl(); F.flash('A wolf', 1400, 0.2); break;
          case 'wolfrun': break;
          case 'cart': synthA.clop(); break;
          case 'gate': F.play(e.ok ? 'go' : 'bad'); F.flash(e.ok ? 'Through the gate' : 'Missed the gate  −10', 1300, 0.2); break;
        }
      });
      if (W.n % 15 === 0 && run.mode === 'story') {
        const d = W.dog;
        if (hyp(d.x - run.L.dog.x, d.y - run.L.dog.y) > 4) coachEvent('move');
        if (W.sheep.some(a => a.P > 0.2)) coachEvent('near');
        if (W.sheep.some(a => a.s > 0.6)) coachEvent('upset');
      }
    }
    function updBark() { const s = F.q('[data-act="bark"] sup'); if (!run) return; s.hidden = !run.W.barks; s.textContent = run.W.barks; }

    // ---- the camera follows the dog and the sheep it works
    function focus() {
      const W = run.W, req = W.sheep.filter(a => required(W, a));
      const list = req.length ? req : W.sheep.filter(a => a.pen < 0);
      if (!list.length) return { x: W.dog.x, y: W.dog.y, sx: 0, sy: 0 };
      let x = 0, y = 0; list.forEach(a => { x += a.x; y += a.y; }); x /= list.length; y /= list.length;
      // the bulk, not the one that ran off
      const near = list.filter(a => hyp(a.x - x, a.y - y) < 16); if (near.length) { x = 0; y = 0; near.forEach(a => { x += a.x; y += a.y; }); x /= near.length; y /= near.length; }
      return { x, y };
    }
    function moveCam(dt, snap) {
      if (!run || !view.w) return;
      const W = run.W, L = run.L, d = W.dog, f = focus();
      let tx = d.x * 0.55 + f.x * 0.45, ty = d.y * 0.55 + f.y * 0.45;
      const spanX = Math.abs(d.x - f.x) + 14, spanY = Math.abs(d.y - f.y) + 14;
      let k = Math.min(view.base, (view.w - 30) / spanX, (view.h - 30) / (spanY * TILT));
      k = Math.max(view.base * 0.62, k);
      // a field that fits: no need to wander outside it
      const hw = view.w / 2 / k, hh = view.h / 2 / (k * TILT);
      tx = L.w + 4 < hw * 2 ? L.w / 2 : clamp(tx, hw - 3, L.w + 3 - hw);
      ty = L.h + 4 < hh * 2 ? L.h / 2 : clamp(ty, hh - 3.5, L.h + 3 - hh);
      if (snap || !cam.set) { cam.x = tx; cam.y = ty; cam.k = k; cam.set = true; return; }
      const s = K.still() ? 1 : 1 - Math.exp(-dt * 2.2);
      cam.x += (tx - cam.x) * s; cam.y += (ty - cam.y) * s; cam.k += (k - cam.k) * (K.still() ? 1 : 1 - Math.exp(-dt * 1.2));
    }

    function layout() {
      const st = F.q('.sd-stage'); if (!st) return;
      const w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h); view.w = w; view.h = h;
      view.base = clamp(Math.min(w, h * 1.25) / (w > 560 ? 30 : 20), 15, 30);   // a phone sees 20 m across, a wide panel about 30
      if (run) { moveCam(0, true); draw(performance.now()); }
    }

    // =========================================================================
    // Painting the field once: ground, hedges, walls, water, mud, the pen — into a picture of its own
    // =========================================================================
    const MAR = 4;
    function paintGround(L) {
      const area = (L.w + MAR * 2) * (L.h + MAR * 2) * TILT, dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const bs = Math.min(view.base * dpr * 1.1, Math.sqrt(3.6e6 / area));
      const cv = document.createElement('canvas'); cv.width = Math.ceil((L.w + MAR * 2) * bs); cv.height = Math.ceil((L.h + MAR * 2) * bs * TILT);
      const g = cv.getContext('2d'), r = K.rng('paint:' + L.seed), pal = PAL[L.snow ? 'snow' : L.season] || PAL.spring;
      const X = x => (x + MAR) * bs, Y = y => (y + MAR) * bs * TILT, S = m => m * bs;
      // beyond the wall: rougher, darker
      g.fillStyle = pal.beyond; g.fillRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < 260; i++) { g.fillStyle = K.alpha(r() < 0.5 ? pal.g[2] : pal.g[0], 0.35); const x = r() * cv.width, y = r() * cv.height; g.beginPath(); g.ellipse(x, y, S(1 + r() * 3), S(0.6 + r() * 1.6) * TILT, 0, 0, 7); g.fill(); }
      // the field: a wash, then blotches, then strokes of the brush
      g.fillStyle = pal.g[0]; g.fillRect(X(0), Y(0), S(L.w), S(L.h) * TILT);
      g.save(); g.beginPath(); g.rect(X(0), Y(0), S(L.w), S(L.h) * TILT); g.clip();
      const blots = Math.round(L.w * L.h / 30);
      for (let i = 0; i < blots; i++) {
        const x = X(r() * L.w), y = Y(r() * L.h), rr = S(2 + r() * 6), c = pal.g[r.int(4)];
        const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, K.alpha(c, 0.42)); gr.addColorStop(1, K.alpha(c, 0));
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rr, rr * TILT, 0, 0, 7); g.fill();
      }
      g.lineCap = 'round';
      const strokes = Math.round(L.w * L.h / 9), lean = L.wind ? Math.atan2(L.wind.y, L.wind.x) : -0.5;
      for (let i = 0; i < strokes; i++) {
        const x = X(r() * L.w), y = Y(r() * L.h), a = lean + (r() - 0.5) * 0.7, l = S(0.9 + r() * 1.6);
        g.strokeStyle = K.alpha(pal.g[r.int(4)], 0.16 + r() * 0.14); g.lineWidth = S(0.35 + r() * 0.45);
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 * TILT - S(0.15), x + Math.cos(a) * l, y + Math.sin(a) * l * TILT); g.stroke();
      }
      // flowers, leaves or frost
      const fl = L.season === 'winter' ? 0 : Math.round(L.w * L.h / (L.season === 'autumn' ? 18 : 22));
      for (let i = 0; i < fl; i++) { g.fillStyle = K.alpha(r.pick(pal.fl), 0.75); const x = X(r() * L.w), y = Y(r() * L.h); g.beginPath(); g.arc(x, y, S(0.07 + r() * 0.09), 0, 7); g.fill(); }
      for (let i = 0; i < L.w * L.h / 16; i++) { const x = X(r() * L.w), y = Y(r() * L.h), c = K.alpha(r() < 0.6 ? pal.g[2] : pal.g[3], 0.5); g.strokeStyle = c; g.lineWidth = S(0.07); for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + S(j * 0.18 + (r() - 0.5) * 0.1), y - S(0.35 + r() * 0.2)); g.stroke(); } }
      if (L.frost) { g.fillStyle = 'rgba(235,242,248,.28)'; g.fillRect(X(0), Y(0), S(L.w), S(L.h) * TILT); }
      // a mown lane for a trial
      if (L.course) { g.strokeStyle = 'rgba(255,255,235,.12)'; g.lineWidth = S(L.course.lane * 1.4); g.lineJoin = 'round'; g.beginPath(); L.course.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke(); }
      // the road
      if (L.road) {
        const path = () => { g.beginPath(); L.road.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); };
        g.lineJoin = 'round'; path(); g.strokeStyle = L.snow ? '#c9c4b8' : '#b59a6a'; g.lineWidth = S(L.road.w + 0.8); g.stroke();
        path(); g.strokeStyle = L.snow ? '#dcd8ce' : '#c8ad7a'; g.lineWidth = S(L.road.w); g.stroke();
        [-0.28, 0.28].forEach(o => { g.save(); g.translate(0, S(o * L.road.w) * TILT); path(); g.strokeStyle = 'rgba(90,70,40,.28)'; g.lineWidth = S(0.5); g.stroke(); g.restore(); });
        path(); g.strokeStyle = K.alpha(pal.g[2], 0.55); g.lineWidth = S(0.5); g.setLineDash([S(0.6), S(0.5)]); g.stroke(); g.setLineDash([]);
      }
      // mud and drifts
      L.mud.forEach(m => { for (let i = 0; i < 7; i++) { const a = r() * 7, d = r() * m.r * 0.5, rr = m.r * (0.45 + r() * 0.4); g.fillStyle = K.alpha(i % 2 ? '#6e5236' : '#7d5f3d', 0.75); g.beginPath(); g.ellipse(X(m.x + Math.cos(a) * d), Y(m.y + Math.sin(a) * d), S(rr), S(rr) * TILT, 0, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(150,170,180,.5)'; g.beginPath(); g.ellipse(X(m.x + (r() - 0.5) * m.r), Y(m.y + (r() - 0.5) * m.r), S(0.4 + r() * 0.6), S(0.25 + r() * 0.3), 0, 0, 7); g.fill(); } for (let i = 0; i < m.r * 4; i++) { g.fillStyle = 'rgba(60,40,25,.5)'; const x = X(m.x + (r() - 0.5) * m.r * 1.3), y = Y(m.y + (r() - 0.5) * m.r * 1.3); g.beginPath(); g.ellipse(x - S(0.06), y, S(0.05), S(0.07), 0, 0, 7); g.ellipse(x + S(0.06), y, S(0.05), S(0.07), 0, 0, 7); g.fill(); } });
      L.drifts.forEach(m => { const gr = g.createRadialGradient(X(m.x - m.r * 0.2), Y(m.y - m.r * 0.3), 0, X(m.x), Y(m.y), S(m.r)); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef3f7'); gr.addColorStop(1, 'rgba(205,218,230,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(X(m.x), Y(m.y), S(m.r * 1.1), S(m.r) * TILT, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(150,170,200,.25)'; g.beginPath(); g.ellipse(X(m.x + m.r * 0.3), Y(m.y + m.r * 0.35), S(m.r * 0.8), S(m.r * 0.35) * TILT, 0, 0, 7); g.fill(); });
      // water: banks, the stream, its light
      const water = (path, w, ice) => {
        path(); g.strokeStyle = L.snow ? '#9aa6a0' : '#5d6b3e'; g.lineWidth = S(w + 1.6); g.stroke();
        path(); g.strokeStyle = ice ? '#bcd3e0' : '#4f7f9a'; g.lineWidth = S(w); g.stroke();
        path(); g.strokeStyle = ice ? '#d8e7f0' : '#6a9bb5'; g.lineWidth = S(w * 0.6); g.stroke();
        g.setLineDash([S(0.8), S(2.2)]); path(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = S(0.16); g.stroke(); g.setLineDash([]);
      };
      L.streams.forEach(s => { const path = () => { g.beginPath(); s.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); }; g.lineJoin = 'round'; g.lineCap = 'round'; water(path, s.w, s.ice); });
      L.ponds.forEach(p => { const path = () => { g.beginPath(); g.ellipse(X(p.x), Y(p.y), S(p.r - 0.3), S(p.r - 0.3) * TILT, 0, 0, 7); }; path(); g.fillStyle = '#4f7f9a'; g.fill(); water(path, 0.6, false); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(X(p.x - p.r * 0.3), Y(p.y - p.r * 0.3), S(p.r * 0.4), S(p.r * 0.15), 0, 0, 7); g.fill(); for (let i = 0; i < 10; i++) { const a = r() * 7, x = X(p.x + Math.cos(a) * p.r), y = Y(p.y + Math.sin(a) * p.r); g.strokeStyle = '#5e7a3a'; g.lineWidth = S(0.08); for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + S(k * 0.12), y); g.lineTo(x + S(k * 0.12 + (r() - 0.5) * 0.3), y - S(0.6 + r() * 0.4)); g.stroke(); } } });
      // bridges: planks across, rails
      L.bridges.forEach(b => {
        g.save(); g.translate(X(b.x), Y(b.y)); g.scale(1, TILT); g.rotate(b.ang + PI / 2);
        const len = (L.streams[0] ? L.streams[0].w : 3) + 2.4, wd = b.r * 2;
        g.fillStyle = 'rgba(40,30,20,.3)'; g.fillRect(-S(len / 2) + S(0.4), -S(wd / 2) + S(0.3), S(len), S(wd));
        for (let x = -len / 2; x < len / 2; x += 0.45) { g.fillStyle = r() < 0.5 ? '#9b7448' : '#8a6640'; g.fillRect(S(x), -S(wd / 2), S(0.4), S(wd)); }
        g.fillStyle = '#6b4c2e'; g.fillRect(-S(len / 2), -S(wd / 2) - S(0.15), S(len), S(0.22)); g.fillRect(-S(len / 2), S(wd / 2) - S(0.07), S(len), S(0.22));
        g.restore();
      });
      // bracken
      L.bracken.forEach(b => { for (let i = 0; i < b.r * b.r * 5; i++) { const a = r() * 7, d = Math.sqrt(r()) * b.r, x = X(b.x + Math.cos(a) * d), y = Y(b.y + Math.sin(a) * d); frond(g, x, y, S(0.5 + r() * 0.4), r.pick(pal.br), r() * 0.8 - 0.4); } });
      g.restore();
      // long shadows: hedges, walls, trees, rocks (the sun is low, to the upper left)
      const SH = [0.9, 0.55];
      g.fillStyle = 'rgba(30,40,25,.22)';
      L.walls.forEach(w => { const h = w.k === 'hedge' ? 1.5 : w.k === 'fence' ? 0.5 : 0.8; g.beginPath(); g.moveTo(X(w.ax), Y(w.ay)); g.lineTo(X(w.bx), Y(w.by)); g.lineTo(X(w.bx + SH[0] * h), Y(w.by + SH[1] * h)); g.lineTo(X(w.ax + SH[0] * h), Y(w.ay + SH[1] * h)); g.closePath(); g.fill(); });
      L.trees.forEach(t => { g.fillStyle = 'rgba(30,40,25,.24)'; g.beginPath(); g.ellipse(X(t.x + t.c * 1.2), Y(t.y + t.c * 0.7), S(t.c * 1.5), S(t.c * 0.95) * TILT, 0.35, 0, 7); g.fill(); });
      L.rocks.forEach(t => { g.fillStyle = 'rgba(30,40,25,.25)'; g.beginPath(); g.ellipse(X(t.x + t.r * 0.5), Y(t.y + t.r * 0.35), S(t.r * 1.1), S(t.r * 0.8) * TILT, 0, 0, 7); g.fill(); });
      // rocks and the kiln
      L.rocks.forEach(t => { g.fillStyle = pal.stone[0]; g.beginPath(); g.ellipse(X(t.x), Y(t.y) - S(0.2), S(t.r), S(t.r) * TILT, 0, 0, 7); g.fill(); g.fillStyle = pal.stone[1]; g.beginPath(); g.ellipse(X(t.x - t.r * 0.2), Y(t.y - t.r * 0.25) - S(0.3), S(t.r * 0.6), S(t.r * 0.45) * TILT, 0, 0, 7); g.fill(); if (L.snow) { g.fillStyle = '#f4f7fa'; g.beginPath(); g.ellipse(X(t.x - t.r * 0.1), Y(t.y - t.r * 0.3) - S(0.4), S(t.r * 0.7), S(t.r * 0.35) * TILT, 0, 0, 7); g.fill(); } });
      if (L.kiln) kiln(g, X(L.kiln.x), Y(L.kiln.y), bs, pal, L.snow);
      // walls, hedges and pens, from the back to the front
      L.walls.slice().sort((a, b) => Math.min(a.ay, a.by) - Math.min(b.ay, b.by)).forEach(w => barrier(g, w, X, Y, S, bs, pal, r, L));
      L.stiles.forEach(s => { const x = X(s.x), y = Y(s.y); g.fillStyle = '#7a5a36'; g.fillRect(x - S(0.5), y - S(0.9), S(0.14), S(0.9)); g.fillRect(x + S(0.36), y - S(0.9), S(0.14), S(0.9)); g.fillStyle = '#a07a4a'; g.fillRect(x - S(0.7), y - S(0.42), S(1.4), S(0.18)); g.fillRect(x - S(0.6), y - S(0.75), S(1.2), S(0.14)); });
      L.pens.forEach(p => { const g2 = p.gate; g.save(); g.strokeStyle = '#8a6a42'; g.lineWidth = S(0.18); const ox = (g2.bx - g2.ax), oy = (g2.by - g2.ay), l = hyp(ox, oy); const hx = g2.ax + (p.nx * 0.9 - ox / l * 0.3) * l, hy = g2.ay + (p.ny * 0.9 - oy / l * 0.3) * l; g.beginPath(); g.moveTo(X(g2.ax), Y(g2.ay) - S(0.45)); g.lineTo(X(hx), Y(hy) - S(0.45)); g.moveTo(X(g2.ax), Y(g2.ay) - S(0.85)); g.lineTo(X(hx), Y(hy) - S(0.85)); g.stroke(); g.restore(); });
      return { cv, bs };
    }
    function frond(g, x, y, l, c, lean) {
      g.strokeStyle = c; g.lineWidth = Math.max(1, l * 0.12); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * lean, y - l * 0.6, x + l * (lean + 0.3), y - l); g.stroke();
      for (let k = 1; k < 4; k++) { const t = k / 4, px = x + l * (lean + 0.3) * t, py = y - l * t; g.beginPath(); g.moveTo(px, py); g.lineTo(px - l * 0.28, py + l * 0.08); g.moveTo(px, py); g.lineTo(px + l * 0.28, py + l * 0.06); g.stroke(); }
    }
    function kiln(g, x, y, bs, pal, snow) {
      const S = m => m * bs;
      g.fillStyle = 'rgba(30,40,25,.25)'; g.beginPath(); g.ellipse(x + S(2.2), y + S(1.2), S(3.6), S(2.2), 0.3, 0, 7); g.fill();
      g.fillStyle = pal.stone[2]; K.rr(g, x - S(2.4), y - S(3.4), S(4.8), S(3.6), S(0.8)); g.fill();
      g.fillStyle = pal.stone[0]; K.rr(g, x - S(2.4), y - S(4.2), S(4.8), S(3.2), S(1)); g.fill();
      g.fillStyle = pal.stone[1]; for (let i = 0; i < 9; i++) { g.fillRect(x - S(2.2) + S((i % 3) * 1.55), y - S(4) + S(Math.floor(i / 3) * 0.9), S(1.3), S(0.7)); }
      g.fillStyle = '#2d2a26'; g.beginPath(); g.moveTo(x - S(0.8), y + S(0.2)); g.lineTo(x - S(0.8), y - S(1)); g.arc(x, y - S(1), S(0.8), PI, 0); g.lineTo(x + S(0.8), y + S(0.2)); g.fill();
      if (snow) { g.fillStyle = '#f2f6f9'; K.rr(g, x - S(2.4), y - S(4.4), S(4.8), S(1), S(0.5)); g.fill(); }
    }
    function barrier(g, w, X, Y, S, bs, pal, r, L) {
      const len = hyp(w.bx - w.ax, w.by - w.ay), n = Math.max(1, Math.round(len / (w.k === 'fence' ? 1.6 : 0.55)));
      if (w.k === 'hedge') {
        for (let i = 0; i <= n; i++) { const t = i / n, x = X(w.ax + (w.bx - w.ax) * t), y = Y(w.ay + (w.by - w.ay) * t); g.fillStyle = pal.hedge[0]; g.beginPath(); g.ellipse(x, y - S(0.45), S(0.8 + r() * 0.2), S(0.75), 0, 0, 7); g.fill(); }
        for (let i = 0; i <= n; i++) { const t = i / n, x = X(w.ax + (w.bx - w.ax) * t) + S((r() - 0.5) * 0.3), y = Y(w.ay + (w.by - w.ay) * t); g.fillStyle = pal.hedge[1]; g.beginPath(); g.ellipse(x, y - S(0.85), S(0.55 + r() * 0.2), S(0.5), 0, 0, 7); g.fill(); g.fillStyle = K.alpha(pal.hedge[2], 0.8); g.beginPath(); g.ellipse(x - S(0.15), y - S(1.05), S(0.3), S(0.25), 0, 0, 7); g.fill(); }
        if (L.season === 'spring' && !L.snow) for (let i = 0; i < n; i += 2) { g.fillStyle = 'rgba(255,250,235,.85)'; g.beginPath(); g.arc(X(w.ax + (w.bx - w.ax) * i / n) + S((r() - 0.5) * 0.6), Y(w.ay + (w.by - w.ay) * i / n) - S(0.7 + r() * 0.5), S(0.09), 0, 7); g.fill(); }
      } else if (w.k === 'fence') {
        const post = (x, y) => { g.fillStyle = '#6e4f30'; g.fillRect(x - S(0.09), y - S(1.05), S(0.18), S(1.05)); g.fillStyle = '#8c6a44'; g.fillRect(x - S(0.09), y - S(1.05), S(0.18), S(0.12)); };
        g.strokeStyle = '#9a7650'; g.lineWidth = S(0.13); g.lineCap = 'butt';
        [0.45, 0.85].forEach(h => { g.beginPath(); g.moveTo(X(w.ax), Y(w.ay) - S(h)); g.lineTo(X(w.bx), Y(w.by) - S(h)); g.stroke(); });
        for (let i = 0; i <= n; i++) { const t = i / n; post(X(w.ax + (w.bx - w.ax) * t), Y(w.ay + (w.by - w.ay) * t)); }
      } else {
        for (let i = 0; i <= n; i++) {
          const t = i / n, x = X(w.ax + (w.bx - w.ax) * t), y = Y(w.ay + (w.by - w.ay) * t);
          g.fillStyle = pal.stone[2]; g.beginPath(); g.ellipse(x, y - S(0.28), S(0.42), S(0.36), 0, 0, 7); g.fill();
          g.fillStyle = pal.stone[r() < 0.5 ? 0 : 1]; g.beginPath(); g.ellipse(x, y - S(0.55), S(0.34 + r() * 0.08), S(0.26), 0, 0, 7); g.fill();
          if (L.snow) { g.fillStyle = '#f4f7fa'; g.beginPath(); g.ellipse(x, y - S(0.72), S(0.3), S(0.14), 0, 0, 7); g.fill(); }
        }
      }
    }

    // =========================================================================
    // Painting each picture
    // =========================================================================
    const lerp = (a, b, k) => a + (b - a) * k;
    function draw(t) {
      if (!run || !view.w) return;
      const W = run.W, L = run.L, g = C.clear(), k = cam.k, al = run.over ? 1 : clamp(acc / DT, 0, 1), now = (t || performance.now()) / 1000;
      if (!bg || bg.id !== L.id + L.seed || bg.base !== view.base) { const p = paintGround(L); bg = { id: L.id + L.seed, base: view.base, cv: p.cv, bs: p.bs }; }
      const X = x => (x - cam.x) * k + view.w / 2, Y = y => (y - cam.y) * k * TILT + view.h / 2;
      const pal = PAL[L.snow ? 'snow' : L.season] || PAL.spring;
      g.fillStyle = pal.beyond; g.fillRect(0, 0, view.w, view.h);
      g.drawImage(bg.cv, X(-MAR), Y(-MAR), bg.cv.width / bg.bs * k, bg.cv.height / bg.bs * k);
      const pv = run.prev, at = (a, i, list) => { const q = pv && pv[list] && pv[list][i]; return q ? [lerp(q.x, a.x, al), lerp(q.y, a.y, al)] : [a.x, a.y]; };
      // wind in the grass
      if (P.grass && !L.snow && !K.still()) grass(g, L, W, X, Y, k, now);
      // the way, when asked for
      if (P.way && !run.over) theWay(g, W, X, Y, k);
      // trial gates and the post
      if (L.course) L.course.gates.forEach((q, i) => { const done = W.gates[i]; [[q.ax, q.ay], [q.bx, q.by]].forEach(p => { const x = X(p[0]), y = Y(p[1]); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + k * 0.3, y + k * 0.12, k * 0.25, k * 0.1, 0, 0, 7); g.fill(); g.fillStyle = '#efe7d4'; g.fillRect(x - k * 0.07, y - k * 1.3, k * 0.14, k * 1.3); g.fillStyle = done === 1 ? '#3f8f4a' : done === 0 ? '#b8483a' : i === W.gate ? '#e0a21a' : '#c9c1ad'; g.beginPath(); g.moveTo(x + k * 0.07, y - k * 1.3); g.lineTo(x + k * 0.6, y - k * 1.12); g.lineTo(x + k * 0.07, y - k * 0.92); g.fill(); }); });
      // what is on the field, from the back to the front
      const items = [];
      W.sheep.forEach((a, i) => { const p = at(a, i, 'sheep'); items.push([p[1], 0, a, p[0], p[1]]); });
      W.geese.forEach((a, i) => { const p = at(a, i, 'geese'); items.push([p[1], 1, a, p[0], p[1]]); });
      { const d = W.dog, x = pv ? lerp(pv.dx, d.x, al) : d.x, y = pv ? lerp(pv.dy, d.y, al) : d.y; items.push([y, 2, d, x, y]); }
      if (W.other) { const d = W.other, x = pv && pv.ox != null ? lerp(pv.ox, d.x, al) : d.x, y = pv && pv.oy != null ? lerp(pv.oy, d.y, al) : d.y; items.push([y, 3, d, x, y]); }
      if (W.wolf && W.wolf.mode !== 'wait') { const d = W.wolf, x = pv && pv.wx != null ? lerp(pv.wx, d.x, al) : d.x, y = pv && pv.wy != null ? lerp(pv.wy, d.y, al) : d.y; items.push([y, 4, d, x, y]); }
      if (W.cart && W.cart.on) { const d = W.cart, x = pv && pv.cx > -50 ? lerp(pv.cx, d.x, al) : d.x, y = pv && pv.cy > -50 ? lerp(pv.cy, d.y, al) : d.y; items.push([y, 5, d, x, y]); }
      L.trees.forEach(tr => items.push([tr.y + 0.4, 6, tr, tr.x, tr.y]));
      L.pens.forEach((p, i) => { if (i === 0 && !L.free) items.push([p.gate.y + p.ny * 1.6 + 0.01, 7, p, p.gate.x + p.nx * 1.6 + (p.ny ? 2.9 : 0), p.gate.y + p.ny * 1.6 + (p.nx ? -2.9 : 0)]); });
      items.sort((a, b) => a[0] - b[0]);
      // the calm ring, under everything
      if (P.ring && !run.over) calmRing(g, W, X(W.dog.x + (pv ? (pv.dx - W.dog.x) * (1 - al) : 0)), Y(W.dog.y + (pv ? (pv.dy - W.dog.y) * (1 - al) : 0)), k, now);
      fx.forEach(f => { if (f.k === 'ring') { const q = f.t / f.life; g.strokeStyle = K.alpha('#fff8e6', 0.6 * (1 - q)); g.lineWidth = 3; g.beginPath(); g.ellipse(X(f.x), Y(f.y), f.r * k * easeIO(q), f.r * k * TILT * easeIO(q), 0, 0, 7); g.stroke(); } });
      items.forEach(it => {
        const x = X(it[3]), y = Y(it[4]);
        if (x < -80 || x > view.w + 80 || y < -80 || y > view.h + 80) return;
        switch (it[1]) {
          case 0: sheep(g, it[2], x, y, k, now, W); break;
          case 1: goose(g, it[2], x, y, k, now); break;
          case 2: dog(g, it[2], x, y, k, now, false); break;
          case 3: dog(g, it[2], x, y, k, now, true); break;
          case 4: wolf(g, it[2], x, y, k, now, L.night || L.dusk); break;
          case 5: cart(g, it[2], x, y, k, now); break;
          case 6: tree(g, it[2], x, y, k, pal, L, W, now); break;
          case 7: shepherd(g, x, y, k, now, L, W); break;
        }
      });
      fx.forEach(f => {
        const q = f.t / f.life;
        if (f.k === 'dust') { g.fillStyle = K.alpha(L.snow ? '#ffffff' : '#d9caa2', 0.5 * (1 - q)); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(X(f.x) + Math.cos(i * 1.7) * q * k * 1.2, Y(f.y) + Math.sin(i * 1.7) * q * k * 0.6, k * (0.2 + q * 0.4), 0, 7); g.fill(); } }
        if (f.k === 'pen') { g.strokeStyle = K.alpha('#fff3c4', 0.8 * (1 - q)); g.lineWidth = 3; g.beginPath(); g.ellipse(X(f.x), Y(f.y), k * (1 + q * 3), k * (1 + q * 3) * TILT, 0, 0, 7); g.stroke(); }
        if (f.k === 'baa') { const a = W.sheep[f.i]; if (!a) return; const p = at(a, f.i, 'sheep'), x = X(p[0] + a.hx * 0.8 * a.size), y = Y(p[1] + a.hy * 0.8 * a.size) - k * 0.9; g.strokeStyle = K.alpha('#ffffff', 0.75 * (1 - q)); g.lineWidth = 1.6; for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(x, y, k * (0.25 + j * 0.25 + q * 0.3), -1.1, -0.2); g.stroke(); } }
      });
      // weather and light
      if (L.snow) snowfall(g, now, L);
      if (L.rain) rainfall(g, now);
      if (L.fog) fog(g, X(W.dog.x), Y(W.dog.y), k, now);
      if (L.night || L.dusk) night(g, W, L, X, Y, k, now);
      // the finger, the stick, the ones off screen
      if (finger && !run.over) { const x = finger.x, y = finger.y; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 9, 9 * TILT, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
      if (stick) { g.fillStyle = 'rgba(255,255,255,.18)'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(stick.x0, stick.y0, 56, 0, 7); g.fill(); g.stroke(); const dx = stick.x - stick.x0, dy = stick.y - stick.y0, m = hyp(dx, dy), s = m > 56 ? 56 / m : 1; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(stick.x0 + dx * s, stick.y0 + dy * s, 20, 0, 7); g.fill(); }
      pointers(g, W, L, X, Y);
    }
    function grass(g, L, W, X, Y, k, now) {
      const wind = W.wind || { x: 0.25, y: -0.1 }, wm = hyp(wind.x, wind.y), r = K.rng('blades');
      const x0 = cam.x - view.w / 2 / k, y0 = cam.y - view.h / 2 / (k * TILT), cw = view.w / k, ch = view.h / (k * TILT);
      g.strokeStyle = L.season === 'autumn' ? 'rgba(236,214,150,.32)' : L.season === 'winter' ? 'rgba(205,210,180,.3)' : 'rgba(214,234,160,.34)'; g.lineWidth = Math.max(1, k * 0.07); g.lineCap = 'round';
      g.beginPath();
      // blades fixed to the ground on a grid of 3 m, so they stay put while the camera moves
      const GS = 4.5, gx0 = Math.floor(x0 / GS) * GS, gy0 = Math.floor(y0 / GS) * GS;
      for (let gy = gy0; gy < y0 + ch + GS; gy += GS) for (let gx = gx0; gx < x0 + cw + GS; gx += GS) {
        if (gx < 0 || gy < 0 || gx > L.w || gy > L.h) continue;
        const h = K.hash(gx * 131 + gy), bx = gx + (h % 450) / 100, by = gy + ((h >> 9) % 450) / 100;
        if (inC(L.mud, bx, by) || waterAt(L, bx, by) || onRoad(L, bx, by)) continue;
        const sway = Math.sin(now * (1.3 + wm) + bx * 0.35 + by * 0.2) * (0.25 + wm * 0.6) + wm * 0.4, x = X(bx), y = Y(by), l = k * 0.55;
        g.moveTo(x, y); g.quadraticCurveTo(x + (wind.x / (wm || 1)) * sway * l * 0.4, y - l * 0.6, x + (wind.x / (wm || 1)) * sway * l, y - l + Math.abs(sway) * l * 0.2);
        g.moveTo(x + k * 0.12, y); g.quadraticCurveTo(x + k * 0.12 + (wind.x / (wm || 1)) * sway * l * 0.3, y - l * 0.5, x + k * 0.12 + (wind.x / (wm || 1)) * sway * l * 0.8, y - l * 0.8);
      }
      g.stroke();
    }
    function calmRing(g, W, x, y, k, now) {
      let s = 0, n = 0; W.sheep.forEach(a => { if (a.pen < 0 && hyp(a.x - W.dog.x, a.y - W.dog.y) < 20) { s += a.s; n++; } }); s = n ? s / n : 0;
      const R = R0 * (0.7 + 0.3 * W.D.nerve * W.L.nerve) * k, c = s < 0.3 ? '#f4f1dc' : s < 0.6 ? '#f2c75a' : '#ef7b4f';
      g.strokeStyle = K.alpha(c, 0.26 + s * 0.4); g.lineWidth = 1.5; g.setLineDash([4, s < 0.3 ? 10 : 5]); g.lineDashOffset = -now * (4 + s * 20);
      g.beginPath(); g.ellipse(x, y, R, R * TILT, 0, 0, 7); g.stroke(); g.setLineDash([]);
    }
    function theWay(g, W, X, Y, k) {
      const L = W.L, f = focus(), pts = [[f.x, f.y]];
      const pen = L.pens[0]; L.via.forEach(p => pts.push([p.x, p.y]));
      if (L.course) L.course.gates.slice(W.gate).forEach(q => pts.push([q.x, q.y]));
      if (pen) pts.push([pen.out.x, pen.out.y], [pen.gate.x, pen.gate.y]);
      g.strokeStyle = 'rgba(255,250,225,.55)'; g.lineWidth = 3; g.setLineDash([2, 10]); g.lineCap = 'round';
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke(); g.setLineDash([]);
    }
    // arrows at the edge to the painted sheep and the pen, when they are out of sight
    function pointers(g, W, L, X, Y) {
      const list = [];
      W.sheep.forEach(a => { if (a.pen < 0 && (a.mark || a.stray) && required(W, a)) list.push([a.x, a.y, a.mark ? String(a.mark) : '41', a.mark ? MARK[a.mark] : '#c9a13a']); });
      if (L.pens[0] && !L.free) list.push([L.pens[0].gate.x, L.pens[0].gate.y, 'pen', '#7a5a36']);
      list.forEach(p => {
        const x = X(p[0]), y = Y(p[1]), m = 18;
        if (x > m && x < view.w - m && y > m && y < view.h - m) return;
        const cx = view.w / 2, cy = view.h / 2, dx = x - cx, dy = y - cy, s = Math.min((view.w / 2 - m) / Math.abs(dx || 1e-3), (view.h / 2 - m) / Math.abs(dy || 1e-3)), px = cx + dx * s, py = cy + dy * s, a = Math.atan2(dy, dx);
        g.save(); g.translate(px, py);
        g.fillStyle = 'rgba(20,24,18,.62)'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill();
        g.rotate(a); g.fillStyle = p[3]; g.beginPath(); g.moveTo(17, 0); g.lineTo(10, -5); g.lineTo(10, 5); g.fill(); g.rotate(-a);
        g.fillStyle = '#fff'; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
        if (p[2] === 'pen') { g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-6, -4); g.moveTo(6, 4); g.lineTo(6, -4); g.moveTo(-6, -2); g.lineTo(6, -2); g.moveTo(-6, 2); g.lineTo(6, 2); g.stroke(); } else g.fillText(p[2], 0, 1);
        g.restore();
      });
    }

    // ---- sheep: woolly, each a little different
    function sheep(g, a, x, y, k0, now, W) {
      const k = k0 * 1.15, s = a.size, ang = Math.atan2(a.hy * TILT, a.hx), hx = Math.cos(ang), hy = Math.sin(ang), len = 1.2 * s * k, wid = 0.8 * s * k;
      const black = a.kind === 'black', lamb = a.kind === 'lamb', ram = a.kind === 'ram', moving = a.spd > 0.25, hid = a.hid;
      g.globalAlpha = hid ? 0.38 : 1;
      g.fillStyle = 'rgba(25,30,20,.2)'; g.beginPath(); g.ellipse(x + k * 0.26 * s, y + k * 0.1 * s, len * 0.52, wid * 0.5, ang, 0, 7); g.fill();
      const lift = (lamb && moving ? Math.abs(Math.sin(a.leg * 2.2)) * k * 0.16 : 0) + k * 0.3 * s, by = y - lift;
      if (moving || lamb) {
        g.strokeStyle = black ? '#1e1b18' : '#3a332b'; g.lineWidth = Math.max(1.3, k * 0.08 * s); g.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const fwd = (i < 2 ? 0.28 : -0.26) * len, side = (i % 2 ? 1 : -1) * wid * 0.25, sw = moving ? Math.sin(a.leg * 2 + (i === 0 || i === 3 ? 0 : PI)) * k * 0.13 * Math.min(1, a.spd / 1.5) : 0;
          const lx = x + hx * (fwd + sw) - hy * side, ly = y + hy * (fwd + sw) * 0.5 + hx * side * 0.3;
          g.beginPath(); g.moveTo(lx, ly - lift * 0.9); g.lineTo(lx, ly); g.stroke();
        }
      }
      const base = black ? '#3d3833' : WOOL[(a.tone * 4) | 0], dark = black ? '#25211e' : K.mix(base, '#8d7b5f', 0.4), light = black ? '#57504a' : '#fffbf2';
      // a scalloped fleece: the shadowed rim first, then the wool
      const fleece = (dy, sc) => {
        g.beginPath();
        const n = lamb ? 9 : 12;
        for (let i = 0; i < n; i++) {
          const t2 = (i / n) * PI * 2, ex = Math.cos(t2) * len * 0.42 * sc, ey = Math.sin(t2) * wid * 0.4 * sc, px = x + hx * ex - hy * ey, py = by + dy + hy * ex + hx * ey;
          const rr = wid * (0.2 + ((i * 7 + (a.tone * 10 | 0)) % 3) * 0.025) * sc;
          g.moveTo(px + rr, py); g.arc(px, py, rr, 0, 7);
        }
        g.moveTo(x + len * 0.45, by + dy); g.ellipse(x, by + dy, len * 0.44 * sc, wid * 0.42 * sc, ang, 0, 7);
        g.fill();
      };
      g.fillStyle = dark; fleece(k * 0.09 * s, 1);
      g.fillStyle = base; fleece(0, 1);
      g.fillStyle = K.alpha(light, black ? 0.4 : 0.75); g.beginPath(); g.ellipse(x - hx * len * 0.06 - k * 0.03, by - k * 0.07 * s, len * 0.27, wid * 0.22, ang, 0, 7); g.fill();
      if (a.mark) { g.fillStyle = MARK[a.mark]; g.beginPath(); g.ellipse(x - hx * len * 0.1, by - k * 0.03, wid * 0.3, wid * 0.24, ang + 0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - hx * len * 0.02 + hy * wid * 0.1, by - k * 0.03 - hx * wid * 0.06, wid * 0.16, wid * 0.13, ang - 0.6, 0, 7); g.fill(); }
      // the head: down to graze, up when worried
      const down = !moving && a.down && a.s < 0.3 && a.pen < 0 ? 1 : 0, hd = len * (0.56 + down * 0.07), hxp = x + hx * hd, hyp2 = by + hy * hd + down * k * 0.06 * s;
      const face = black ? '#1d1a17' : ram ? '#5d4f42' : ['#2b2621', '#ece3d3', '#3a322b', '#d5c4aa'][a.face], hw = (lamb ? 0.36 : 0.31) * k * s;
      const back = a.s > 0.45 ? 1 : 0;
      g.fillStyle = face === '#ece3d3' ? '#cdbb9f' : face === '#d5c4aa' ? '#b8a283' : face;
      [-1, 1].forEach(sd => {
        const drop = a.stray && sd > 0 ? 0.6 : 0, spread = 1.15 - back * 0.45 + drop, ex = hxp - hx * hw * (0.35 + back * 0.3) - hy * sd * hw * 0.55, ey = hyp2 - hy * hw * (0.35 + back * 0.3) + hx * sd * hw * 0.55 * 0.7;
        g.beginPath(); g.ellipse(ex - hy * sd * hw * 0.45 * spread, ey + hx * sd * hw * 0.3 * spread, hw * 0.55, hw * 0.22, ang + sd * (PI / 2 - 0.5 + back * 0.7 - drop * 0.4), 0, 7); g.fill();
      });
      if (ram) { g.strokeStyle = '#cdb88e'; g.lineWidth = Math.max(1.8, k * 0.12); [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp - hx * hw * 0.2 - hy * sd * hw * 0.75, hyp2 - hy * hw * 0.2 + hx * sd * hw * 0.5, hw * 0.55, ang + sd * 0.3, ang + sd * 0.3 + PI * 1.5 * sd, sd < 0); g.stroke(); }); }
      g.fillStyle = face; g.beginPath(); g.ellipse(hxp + hx * hw * 0.2, hyp2 + hy * hw * 0.15, hw * 0.95, hw * 0.66, ang, 0, 7); g.fill();
      if (face === '#2b2621' || face === '#3a322b') { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(hxp + hx * hw * 0.25, hyp2 + hy * hw * 0.2 - k * 0.04, hw * 0.45, hw * 0.25, ang, 0, 7); g.fill(); }
      if (!black) { g.fillStyle = light; g.beginPath(); g.arc(hxp - hx * hw * 0.75, hyp2 - hy * hw * 0.6 - k * 0.02, hw * 0.34, 0, 7); g.fill(); }        // the woolly top-knot
      if (a.stray) { g.fillStyle = '#e4bd34'; g.beginPath(); g.arc(hxp - hx * hw * 0.3 + hy * hw * 1.1, hyp2 - hy * hw * 0.3 - hx * hw * 0.7, Math.max(1.5, k * 0.08), 0, 7); g.fill(); }
      if (W.L.night && !hid) { g.fillStyle = 'rgba(235,240,170,.9)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp + hx * hw * 0.6 - hy * sd * hw * 0.4, hyp2 + hy * hw * 0.5 + hx * sd * hw * 0.25, Math.max(1, k * 0.045), 0, 7); g.fill(); }); }
      g.globalAlpha = 1;
      if ((a.mark || a.stray) && a.pen < 0) {
        const lbl = a.mark ? String(a.mark) : '41', ty = by - wid * 0.75 - 10, tw = lbl.length > 1 ? 24 : 18;
        g.fillStyle = a.mark ? MARK[a.mark] : '#b8902a'; K.rr(g, x - tw / 2, ty - 8, tw, 16, 8); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#fff'; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lbl, x, ty + 0.5);
        if (W.L.order && a.mark === W.next) { g.strokeStyle = 'rgba(255,248,214,.9)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, len * 0.8, len * 0.8 * TILT, 0, 0, 7); g.stroke(); }
      }
      if (hid) { const pal = PAL[W.L.season] || PAL.spring; for (let i = 0; i < 4; i++) frond(g, x + (i - 1.5) * k * 0.35, y + k * 0.2, k * 0.65, pal.br[i % 3], (i - 1.5) * 0.25); }
      if (ram && a.temper > 0.35 && a.pen < 0) { g.strokeStyle = K.alpha('#ef6b4f', 0.5 + 0.4 * Math.sin(now * 12)); g.lineWidth = 2; g.beginPath(); g.moveTo(hxp - 6, hyp2 - k * 0.8); g.lineTo(hxp - 2, hyp2 - k * 1.1); g.moveTo(hxp + 6, hyp2 - k * 0.8); g.lineTo(hxp + 2, hyp2 - k * 1.1); g.stroke(); }
    }

    // ---- the dog: black and white with tan brows, one ear up; a real gait
    function dog(g, d, x, y, k0, now, old) {
      const k = k0 * 1.35;
      const ang = Math.atan2(d.hy * TILT, d.hx), hx = Math.cos(ang), hy = Math.sin(ang), lie = d.gait === 'lie', run2 = d.gait === 'sprint', trot = d.gait === 'trot';
      const crouch = d.crouch || 0, stretch = run2 ? 1.18 : 1, len = 1.0 * k * stretch, wid = 0.36 * k, lift = lie ? k * 0.08 : k * (0.4 - crouch * 0.14);
      const coat = old ? '#2a2a2c' : '#1f1d1c', white = old ? '#d9d6cf' : '#f4efe4', tan = '#b5763a';
      g.fillStyle = 'rgba(25,30,20,.3)'; g.beginPath(); g.ellipse(x + k * 0.35, y + k * 0.14, len * 0.55, wid * 0.8, ang * 0.6, 0, 7); g.fill();
      const by = y - lift, ph = d.leg * (run2 ? 1.4 : 2.2);
      if (!lie) {
        g.strokeStyle = coat; g.lineWidth = Math.max(1.4, k * 0.09); g.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const front = i < 2, sd = i % 2 ? 1 : -1;
          let sw;
          if (run2) sw = Math.sin(ph + (front ? 0 : PI) + sd * 0.25) * 0.42;            // the gallop: front pair, back pair
          else if (trot) sw = Math.sin(ph + ((front ? 0 : PI) + (sd > 0 ? PI : 0))) * 0.25;   // the trot: diagonal pairs
          else sw = d.spd > 0.2 ? Math.sin(ph + i * PI / 2) * 0.16 : 0;                  // the walk: one after the other
          const fwd = (front ? 0.34 : -0.3) * len + sw * k, side = sd * wid * (0.35 + crouch * 0.25);
          const fx2 = x + hx * fwd - hy * side, fy2 = y + hy * fwd * 0.55 + hx * side * 0.3;
          g.strokeStyle = i < 2 ? white : coat;
          g.beginPath(); g.moveTo(x + hx * (front ? 0.3 : -0.28) * len - hy * side * 0.7, by + hy * (front ? 0.3 : -0.28) * len * 0.55 + k * 0.05); g.lineTo(fx2, fy2); g.stroke();
        }
      }
      // tail: low and still when stalking, up and waving when not
      const wag = Math.sin(now * (d.spd > 1 ? 4 : 9)) * (crouch > 0.5 ? 0.1 : 0.5), tx = x - hx * len * 0.5, ty = by - hy * len * 0.5 * 0.9;
      g.strokeStyle = coat; g.lineWidth = Math.max(2, k * 0.13); g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - hx * k * 0.35 + hy * wag * k * 0.4, ty - hy * k * 0.35 - hx * wag * k * 0.3 - (crouch > 0.5 ? -k * 0.1 : k * 0.15), tx - hx * k * 0.6 + hy * wag * k * 0.6, ty - hy * k * 0.5 - hx * wag * k * 0.4 + (crouch > 0.5 ? k * 0.15 : -k * 0.05)); g.stroke();
      g.strokeStyle = white; g.lineWidth = Math.max(1.6, k * 0.1); g.beginPath(); const tt = { x: tx - hx * k * 0.6 + hy * wag * k * 0.6, y: ty - hy * k * 0.5 - hx * wag * k * 0.4 + (crouch > 0.5 ? k * 0.15 : -k * 0.05) }; g.moveTo(tt.x + hx * k * 0.1, tt.y + hy * k * 0.1); g.lineTo(tt.x, tt.y); g.stroke();
      // body
      const bl = lie ? len * 0.78 : len;
      g.fillStyle = coat; g.beginPath(); g.ellipse(x, by, bl / 2, wid / 2 * (lie ? 1.35 : 1), ang, 0, 7); g.fill();
      g.fillStyle = white; g.beginPath(); g.ellipse(x + hx * bl * 0.3, by + hy * bl * 0.3 + k * 0.05, bl * 0.2, wid * 0.42, ang, 0, 7); g.fill();     // the white chest
      if (old) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.ellipse(x - hx * bl * 0.15, by - k * 0.06, bl * 0.25, wid * 0.25, ang, 0, 7); g.fill(); }
      if (lie) { g.strokeStyle = white; g.lineWidth = Math.max(1.4, k * 0.09); [-1, 1].forEach(sd => { const sx = x + hx * bl * 0.38 - hy * sd * wid * 0.25, sy = by + hy * bl * 0.38 * 0.6 + hx * sd * wid * 0.12; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + hx * k * 0.32, sy + hy * k * 0.32 * 0.6); g.stroke(); }); }
      // head, low and forward in the stalk
      const hd = bl * (0.56 + crouch * 0.06) + (lie ? k * 0.12 : 0), hxp = x + hx * hd, hyp2 = by + hy * hd * 0.85 + crouch * k * 0.06, hr = k * 0.2;
      g.fillStyle = coat; g.beginPath(); g.arc(hxp, hyp2, hr, 0, 7); g.fill();
      g.fillStyle = white; g.beginPath(); g.ellipse(hxp + hx * hr * 0.9, hyp2 + hy * hr * 0.9 * 0.85, hr * 0.62, hr * 0.42, ang, 0, 7); g.fill();       // muzzle and blaze
      g.fillStyle = '#151312'; g.beginPath(); g.arc(hxp + hx * hr * 1.45, hyp2 + hy * hr * 1.3, Math.max(1, hr * 0.2), 0, 7); g.fill();               // nose
      if (!old) { g.fillStyle = tan; [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp + hx * hr * 0.25 - hy * sd * hr * 0.45, hyp2 + hy * hr * 0.25 + hx * sd * hr * 0.3 - hr * 0.25, Math.max(1, hr * 0.17), 0, 7); g.fill(); }); }
      // ears: one up, one down (Bran: both down)
      [-1, 1].forEach(sd => {
        const up = !old && sd < 0 && crouch < 0.6 && !lie, ex = hxp - hx * hr * 0.4 - hy * sd * hr * 0.75, ey = hyp2 - hy * hr * 0.4 + hx * sd * hr * 0.55;
        g.fillStyle = coat; g.beginPath();
        if (up) { g.moveTo(ex - hy * sd * hr * 0.3, ey - hr * 0.1); g.lineTo(ex - hx * hr * 0.2, ey - hr * 0.95); g.lineTo(ex + hx * hr * 0.45, ey - hr * 0.1); }
        else { g.ellipse(ex - hx * hr * 0.15 - hy * sd * hr * 0.2, ey + hx * sd * hr * 0.15, hr * 0.48, hr * 0.26, ang + sd * 1.2, 0, 7); }
        g.fill();
      });
      if (d.stun > 0) { g.strokeStyle = 'rgba(255,240,180,.9)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = now * 6 + i * 2.1; g.beginPath(); g.arc(hxp + Math.cos(a) * hr * 1.6, hyp2 - hr * 1.6 + Math.sin(a) * hr * 0.5, 1.6, 0, 7); g.stroke(); } }
      if (old && d.cmd && d.cmd !== 'lie' && d.cmdT) { /* a whistle heard */ }
    }
    function goose(g, a, x, y, k, now) {
      const ang = Math.atan2(a.hy * TILT, a.hx), hx = Math.cos(ang), hy = Math.sin(ang), charge = a.mode === 'charge';
      g.fillStyle = 'rgba(25,30,20,.25)'; g.beginPath(); g.ellipse(x + k * 0.2, y + k * 0.08, k * 0.35, k * 0.18, 0, 0, 7); g.fill();
      const by = y - k * 0.3;
      if (charge) { g.fillStyle = '#e9e6de'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(x - hy * sd * k * 0.35, by + hx * sd * k * 0.2, k * 0.4, k * 0.14, ang + sd * 0.9, 0, 7); g.fill(); }); }
      g.fillStyle = '#f4f2ec'; g.beginPath(); g.ellipse(x, by, k * 0.38, k * 0.22, ang, 0, 7); g.fill();
      g.fillStyle = '#d8d3c8'; g.beginPath(); g.ellipse(x - hx * k * 0.1, by + k * 0.04, k * 0.22, k * 0.12, ang, 0, 7); g.fill();
      const nx = x + hx * k * (charge ? 0.5 : 0.35), ny = by + hy * k * 0.3 - k * (charge ? 0.05 : 0.25);
      g.strokeStyle = '#f4f2ec'; g.lineWidth = Math.max(2, k * 0.12); g.lineCap = 'round'; g.beginPath(); g.moveTo(x + hx * k * 0.2, by + hy * k * 0.1); g.lineTo(nx, ny); g.stroke();
      g.fillStyle = '#e88a2e'; g.beginPath(); g.moveTo(nx + hx * k * 0.08, ny + hy * k * 0.05); g.lineTo(nx + hx * k * 0.25, ny + hy * k * 0.15); g.lineTo(nx + hx * k * 0.06 + hy * k * 0.05, ny + hy * k * 0.03 + k * 0.04); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.arc(nx, ny - k * 0.02, Math.max(0.8, k * 0.03), 0, 7); g.fill();
    }
    function wolf(g, w, x, y, k, now, dark) {
      const ang = Math.atan2(w.hy * TILT, w.hx), hx = Math.cos(ang), hy = Math.sin(ang), len = 1.25 * k, wid = 0.4 * k, by = y - k * 0.45, ph = w.leg * 2;
      g.fillStyle = 'rgba(25,30,20,.3)'; g.beginPath(); g.ellipse(x + k * 0.35, y + k * 0.14, len * 0.55, wid * 0.8, ang * 0.6, 0, 7); g.fill();
      g.strokeStyle = '#5b5752'; g.lineWidth = Math.max(1.5, k * 0.1); g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const front = i < 2, sd = i % 2 ? 1 : -1, sw = w.spd > 0.2 ? Math.sin(ph + ((front ? 0 : PI) + (sd > 0 ? PI : 0))) * 0.3 : 0, fwd = (front ? 0.36 : -0.32) * len + sw * k, side = sd * wid * 0.35; g.beginPath(); g.moveTo(x + hx * (front ? 0.3 : -0.3) * len, by + hy * (front ? 0.3 : -0.3) * len * 0.55); g.lineTo(x + hx * fwd - hy * side, y + hy * fwd * 0.55 + hx * side * 0.3); g.stroke(); }
      g.strokeStyle = '#6e6862'; g.lineWidth = Math.max(2.5, k * 0.18); g.beginPath(); g.moveTo(x - hx * len * 0.48, by - hy * len * 0.4); g.quadraticCurveTo(x - hx * len * 0.8, by - hy * len * 0.6 + k * 0.2, x - hx * len * 0.95, by - hy * len * 0.7 + k * 0.35); g.stroke();
      g.fillStyle = '#7a746c'; g.beginPath(); g.ellipse(x, by, len / 2, wid / 2, ang, 0, 7); g.fill();
      g.fillStyle = '#9c958b'; g.beginPath(); g.ellipse(x + hx * len * 0.1, by + k * 0.05, len * 0.3, wid * 0.3, ang, 0, 7); g.fill();
      const hxp = x + hx * len * 0.6, hyp2 = by + hy * len * 0.5, hr = k * 0.23;
      g.fillStyle = '#7a746c'; g.beginPath(); g.ellipse(hxp, hyp2, hr * 1.2, hr, ang, 0, 7); g.fill();
      g.fillStyle = '#5b5752'; [-1, 1].forEach(sd => { const ex = hxp - hx * hr * 0.5 - hy * sd * hr * 0.6, ey = hyp2 - hy * hr * 0.5 + hx * sd * hr * 0.4; g.beginPath(); g.moveTo(ex - hy * sd * hr * 0.2, ey); g.lineTo(ex - hx * hr * 0.1, ey - hr * 0.9); g.lineTo(ex + hx * hr * 0.4, ey); g.fill(); });
      g.fillStyle = '#2a2724'; g.beginPath(); g.arc(hxp + hx * hr * 1.2, hyp2 + hy * hr, Math.max(1, hr * 0.2), 0, 7); g.fill();
      if (dark) { g.fillStyle = 'rgba(250,220,110,.95)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(hxp + hx * hr * 0.4 - hy * sd * hr * 0.35, hyp2 + hy * hr * 0.3 + hx * sd * hr * 0.2 - hr * 0.2, Math.max(1.2, k * 0.06), 0, 7); g.fill(); }); }
    }
    function cart(g, c, x, y, k, now) {
      const ang = Math.atan2(c.hy * TILT, c.hx), hx = Math.cos(ang), hy = Math.sin(ang);
      const cx = x - hx * k * 2.2, cy = y - hy * k * 2.2;
      g.fillStyle = 'rgba(25,30,20,.3)'; g.beginPath(); g.ellipse(cx + k * 0.6, cy + k * 0.3, k * 1.8, k * 1.1, ang, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + k * 0.4, y + k * 0.2, k * 1.1, k * 0.45, ang, 0, 7); g.fill();
      // the horse
      const ph = c.leg * 2.2, by = y - k * 0.9;
      g.strokeStyle = '#3e2a1c'; g.lineWidth = Math.max(2, k * 0.13); g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const front = i < 2, sd = i % 2 ? 1 : -1, sw = Math.sin(ph + i * PI / 2) * 0.25, fwd = (front ? 0.5 : -0.5) * k + sw * k, side = sd * k * 0.2; g.beginPath(); g.moveTo(x + hx * fwd * 0.8 - hy * side, by + hy * fwd * 0.4); g.lineTo(x + hx * fwd - hy * side, y + hy * fwd * 0.5 + hx * side * 0.3); g.stroke(); }
      g.fillStyle = '#7a4f2e'; g.beginPath(); g.ellipse(x, by, k * 1.0, k * 0.36, ang, 0, 7); g.fill();
      g.fillStyle = '#7a4f2e'; g.beginPath(); g.ellipse(x + hx * k * 1.05, by + hy * k * 0.5 - k * 0.35, k * 0.4, k * 0.2, ang, 0, 7); g.fill();
      g.fillStyle = '#3e2a1c'; g.beginPath(); g.ellipse(x + hx * k * 0.6, by + hy * k * 0.3 - k * 0.2, k * 0.35, k * 0.1, ang, 0, 7); g.fill();
      // shafts and the cart, with hay
      g.strokeStyle = '#5c4026'; g.lineWidth = Math.max(1.5, k * 0.08); [-1, 1].forEach(sd => { g.beginPath(); g.moveTo(cx + hx * k * 1.1 - hy * sd * k * 0.5, cy + hy * k * 0.6 + hx * sd * k * 0.3 - k * 0.6); g.lineTo(x + hx * k * 0.3 - hy * sd * k * 0.35, by + hy * k * 0.15 + hx * sd * k * 0.2); g.stroke(); });
      g.fillStyle = '#2c241c'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(cx - hy * sd * k * 1.0, cy + hx * sd * k * 0.55 - k * 0.3, k * 0.18, k * 0.55, ang + PI / 2, 0, 7); g.fill(); });
      g.save(); g.translate(cx, cy - k * 0.8); g.rotate(ang); g.fillStyle = '#8e6a42'; g.fillRect(-k * 1.2, -k * 0.8, k * 2.4, k * 1.6); g.fillStyle = '#d9bd6a'; K.rr(g, -k * 1.1, -k * 0.75, k * 2.2, k * 1.5, k * 0.6); g.fill(); g.strokeStyle = 'rgba(160,120,40,.6)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-k * 0.9 + i * k * 0.4, -k * 0.5); g.lineTo(-k * 0.7 + i * k * 0.4, k * 0.5); g.stroke(); } g.restore();
    }
    function tree(g, t, x, y, k, pal, L, W, now) {
      const r = t.c * k, sway = K.still() ? 0 : Math.sin(now * 0.8 + t.x) * k * 0.08 * (W.wind ? 1 + hyp(W.wind.x, W.wind.y) * 2 : 1);
      g.fillStyle = '#5a4330'; g.fillRect(x - k * 0.18, y - k * 1.6, k * 0.36, k * 1.6);
      const cy = y - k * 1.4 - r * 0.7;
      const under = W.sheep.some(a => a.x > t.x - t.c && a.x < t.x + t.c && a.y < t.y + 0.2 && a.y > t.y - t.c * 2.2) || (W.dog.x > t.x - t.c && W.dog.x < t.x + t.c && W.dog.y < t.y + 0.2 && W.dog.y > t.y - t.c * 2.2);
      g.globalAlpha = under ? 0.7 : 1;
      const bare = L.season === 'winter', c = bare ? ['#5d4a3a', '#6f5a47', '#7d6852'] : L.season === 'autumn' ? ['#8a5a26', '#b5762e', '#d29a44'] : [pal.hedge[0], pal.hedge[1], pal.hedge[2]];
      if (bare) { g.strokeStyle = c[0]; g.lineWidth = Math.max(1, k * 0.1); for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * 0.35; g.beginPath(); g.moveTo(x, y - k * 1.4); g.quadraticCurveTo(x + Math.cos(a) * r * 0.5, y - k * 1.4 + Math.sin(a) * r * 0.6, x + Math.cos(a) * r + sway, y - k * 1.4 + Math.sin(a) * r * 1.2); g.stroke(); } if (L.snow) { g.fillStyle = 'rgba(244,247,250,.85)'; g.beginPath(); g.ellipse(x + sway, cy - r * 0.2, r * 0.6, r * 0.25, 0, 0, 7); g.fill(); } }
      else {
        g.fillStyle = c[0]; g.beginPath(); g.ellipse(x + sway * 0.5, cy + r * 0.15, r * 1.05, r * 0.85, 0, 0, 7); g.fill();
        [[-0.4, -0.1, 0.6], [0.35, -0.2, 0.62], [0, -0.45, 0.6], [-0.1, 0.2, 0.55]].forEach((p, i) => { g.fillStyle = c[1]; g.beginPath(); g.arc(x + p[0] * r + sway, cy + p[1] * r, r * p[2], 0, 7); g.fill(); });
        g.fillStyle = K.alpha(c[2], 0.9); [[-0.3, -0.45, 0.3], [0.15, -0.6, 0.26], [0.4, -0.35, 0.22]].forEach(p => { g.beginPath(); g.arc(x + p[0] * r + sway * 1.3, cy + p[1] * r, r * p[2], 0, 7); g.fill(); });
      }
      g.globalAlpha = 1;
    }
    // Mags at the gate: hat, coat, crook; a lantern at night
    function shepherd(g, x, y, k, now, L, W) {
      const by = y - k * 0.2;
      g.fillStyle = 'rgba(25,30,20,.3)'; g.beginPath(); g.ellipse(x + k * 0.4, y + k * 0.15, k * 0.55, k * 0.25, 0, 0, 7); g.fill();
      g.fillStyle = '#3d3a33'; g.fillRect(x - k * 0.22, by - k * 0.5, k * 0.16, k * 0.5); g.fillRect(x + k * 0.06, by - k * 0.5, k * 0.16, k * 0.5);
      g.fillStyle = '#4d5a3c'; K.rr(g, x - k * 0.38, by - k * 1.45, k * 0.76, k * 1.05, k * 0.25); g.fill();
      g.fillStyle = '#3e4a30'; g.fillRect(x - k * 0.38, by - k * 0.62, k * 0.76, k * 0.1);
      g.fillStyle = '#e2b99a'; g.beginPath(); g.arc(x, by - k * 1.62, k * 0.2, 0, 7); g.fill();
      g.fillStyle = '#5b4a35'; g.beginPath(); g.ellipse(x, by - k * 1.74, k * 0.32, k * 0.13, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, by - k * 1.8, k * 0.18, PI, 0); g.fill();
      const wave = keeperOn(W) && W.sheep.some(a => a.pen < 0 && !welcome(W, a) && hyp(a.x - L.pens[0].gate.x, a.y - L.pens[0].gate.y) < 5) ? Math.sin(now * 7) * 0.35 : 0;
      g.strokeStyle = '#7a5a36'; g.lineWidth = Math.max(1.5, k * 0.08); g.lineCap = 'round';
      const sx = x + k * 0.42, top = by - k * 2.1;
      g.beginPath(); g.moveTo(sx, by + k * 0.05); g.lineTo(sx + wave * k, top); g.arc(sx + wave * k + k * 0.15, top, k * 0.15, PI, 0); g.stroke();
      if (L.night || L.dusk) { const lx = x - k * 0.5, ly = by - k * 0.8; g.fillStyle = '#2d2a26'; g.fillRect(lx - k * 0.1, ly - k * 0.25, k * 0.2, k * 0.3); g.fillStyle = 'rgba(255,214,120,.95)'; g.beginPath(); g.arc(lx, ly - k * 0.1, k * 0.09, 0, 7); g.fill(); }
    }
    // ---- weather
    function snowfall(g, now, L) { if (K.still()) return; g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 70; i++) { const h = K.hash('fl' + i), sp = 18 + (h % 30), x = ((h % 997) / 997 * view.w + Math.sin(now * 0.7 + i) * 14 + (L.wind ? L.wind.x * now * 30 : 0)) % view.w, y = ((h >> 10) % 991 / 991 * view.h + now * sp) % view.h; g.beginPath(); g.arc((x + view.w) % view.w, y, 1 + (h % 3) * 0.6, 0, 7); g.fill(); } }
    function rainfall(g, now) { if (K.still()) return; g.strokeStyle = 'rgba(210,225,240,.35)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 70; i++) { const h = K.hash('rn' + i), x = (h % 997) / 997 * view.w, y = (((h >> 10) % 991) / 991 * view.h + now * 520) % view.h; g.moveTo(x, y); g.lineTo(x - 3, y + 11); } g.stroke(); }
    let fogCv = null;
    function fog(g, x, y, k, now) {
      const R = 13 * k;
      const gr = g.createRadialGradient(x, y, R * 0.35, x, y, R * 1.25);
      gr.addColorStop(0, 'rgba(226,230,228,0)'); gr.addColorStop(1, 'rgba(226,230,228,.86)');
      g.fillStyle = gr; g.fillRect(0, 0, view.w, view.h);
      if (!K.still()) { g.fillStyle = 'rgba(240,243,241,.18)'; for (let i = 0; i < 6; i++) { const px = ((i * 211 + now * 9) % (view.w + 300)) - 150, py = (i * 137) % view.h; g.beginPath(); g.ellipse(px, py, 160, 50, 0, 0, 7); g.fill(); } }
    }
    let darkCv = null;
    function night(g, W, L, X, Y, k, now) {
      if (!darkCv) darkCv = document.createElement('canvas');
      const dpr = C.k || 1, w = Math.ceil(view.w / 2), h = Math.ceil(view.h / 2);
      if (darkCv.width !== w || darkCv.height !== h) { darkCv.width = w; darkCv.height = h; }
      const q = darkCv.getContext('2d');
      q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h);
      q.fillStyle = L.night ? 'rgba(10,16,34,.86)' : 'rgba(40,24,40,.45)'; q.fillRect(0, 0, w, h);
      q.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => { const gr = q.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2); gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(0.6, 'rgba(0,0,0,' + a * 0.7 + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = gr; q.beginPath(); q.ellipse(x / 2, y / 2, r / 2, r / 2 * TILT, 0, 0, 7); q.fill(); };
      hole(X(W.dog.x), Y(W.dog.y), 12 * k, 0.95);
      if (W.other) hole(X(W.other.x), Y(W.other.y), 8 * k, 0.8);
      const p = L.pens[0]; if (p) hole(X(p.gate.x + p.nx * 1.6), Y(p.gate.y + p.ny * 1.6), (13 + Math.sin(now * 9) * 0.3) * k, 1);
      g.drawImage(darkCv, 0, 0, view.w, view.h);
      if (p) { const gr = g.createRadialGradient(X(p.gate.x + p.nx * 1.6), Y(p.gate.y + p.ny * 1.6), 0, X(p.gate.x + p.nx * 1.6), Y(p.gate.y + p.ny * 1.6), 7 * k); gr.addColorStop(0, 'rgba(255,200,110,.22)'); gr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, view.w, view.h); }
      // eyes in the dark: the flock gives itself away
      if (L.night) { g.fillStyle = 'rgba(220,235,160,.75)'; W.sheep.forEach(a => { if (a.hid || a.pen >= 0) return; const x = X(a.x + a.hx * 0.7 * a.size), y = Y(a.y + a.hy * 0.7 * a.size) - k * 0.4; g.fillRect(x - 2, y, 1.6, 1.6); g.fillRect(x + 1, y, 1.6, 1.6); }); }
    }

    // =========================================================================
    // The numbers at the top
    // =========================================================================
    function hud() {
      if (!run) return;
      const W = run.W, L = run.L, ns = needs(W);
      const have = ns.reduce((s, x) => s + x.have, 0), want = ns.reduce((s, x) => s + x.want, 0);
      const set = (k, v) => { const e = F.q('[data-v="' + k + '"]'); if (e.textContent !== v) e.textContent = v; }, lab = (k, v) => { const e = F.q('[data-k="' + k + '"]'); if (e.textContent !== v) e.textContent = v; };
      if (run.mode === 'story') { const p = FIELDS.parts[(L.part || 1) - 1]; lab('where', L.trial ? 'Trial' : p ? p.month : 'Field'); set('where', L.name); }
      else if (run.mode === 'daily') { lab('where', 'Daily'); set('where', new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })); }
      else if (run.mode === 'gather') { lab('where', 'Gather'); set('where', 'Round ' + run.gr.round); }
      else { lab('where', 'Meadow'); set('where', P.meadow[0].toUpperCase() + P.meadow.slice(1)); }
      if (L.course) { lab('in', 'Points'); set('in', String(Math.round(W.pts))); }
      else if (run.mode === 'meadow') { lab('in', 'Penned'); set('in', String(W.sheep.filter(a => a.pen >= 0).length)); }
      else { lab('in', L.order ? 'In order' : 'Penned'); set('in', have + '/' + want); }
      if (run.mode === 'gather') { const left = Math.max(0, gatherTime() - W.t); lab('time', 'Left'); set('time', K.clock(left * 1000)); }
      else { lab('time', 'Time'); set('time', K.clock(W.t * 1000)); }
      F.q('[data-act="lie"]').setAttribute('aria-pressed', W.dog.lie ? 'true' : 'false');
      updBark();
      C.el.setAttribute('aria-label', (L.name || 'Field') + ': ' + have + ' of ' + want + ' sheep in');
    }
    const gatherTime = () => Math.round((70 + run.W.sheep.length * 5) * run.W.D.time);

    // =========================================================================
    // The end of a field
    // =========================================================================
    function finish() {
      const W = run.W, L = run.L;
      if (run.over) return;
      if (run.mode === 'gather' && !W.done && W.t > gatherTime()) W.fail = 'time';
      run.over = true; P.set('play', null); F.coach.done();
      synthA.ambience(false);
      if (W.fail) return failed();
      if (run.mode === 'meadow') return;
      const m = medals(W), mb = bits(m), n = count(mb);
      F.play('win'); F.buzz(20);
      if (run.mode === 'daily') {
        const best = D.state.d[today], better = !best || W.t < best.t;
        D.state.d[today] = { t: better ? Math.round(W.t * 10) / 10 : best.t, m: (best ? best.m : 0) | mb }; D.save();
        K.daily(ID, K.clock(W.t * 1000), { day: today });
        return F.result({ title: 'Daily field done', stars: n, html: medalRow(m), rows: [['Time', K.clock(W.t * 1000), better && !!best], ['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]], party: n === 3, buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Sheepdog daily ' + today + ': ' + K.clock(W.t * 1000) + ' ' + '★'.repeat(n) + '☆'.repeat(3 - n) }); return false; } }, { label: 'The year', go: true, run: () => startStory(cur()) }] });
      }
      if (run.mode === 'gather') {
        const gr = run.gr; gr.total += W.inN;
        if (gr.round > D.state.gather) { D.state.gather = gr.round; D.save(); }
        F.flash('Round ' + gr.round + ' done', 1300, 0.3);
        F.later(() => { gr.round++; begin(gatherDef(gr.round, gr.run), 'gather', { gr }); }, 1400);
        return;
      }
      // the year
      const id = L.id, was = D.state.f[id], better = !was || !was.t || W.t < was.t;
      const pts = L.course ? Math.max(0, Math.round(W.pts)) : 0;
      D.state.f[id] = { m: (was ? was.m : 0) | mb, t: better ? Math.round(W.t * 10) / 10 : was.t, p: Math.max(was ? was.p : 0, pts) };
      const i = idx(id), nxt = FIELDS.list[i + 1];
      if (nxt && !nxt.finale && idx(D.state.at || '') < i + 1) D.state.at = nxt.id;
      if (L.finale) D.state.end[L.finale] = 1;
      D.save();
      const after = () => afterField(id, W);
      if (L.course) {
        const s = trialStars(pts), rival = L.course.rival, lead = pts > rival;
        return F.result({ title: L.name, stars: s, html: `<p class="sd-res">${lead ? 'Ahead of Duchess' : 'Duchess leads'} · ${rival} points</p>`, rows: [['Points', String(pts), was && pts > was.p], ['Time', K.clock(W.t * 1000)], ['Gates', W.gates.filter(x => x === 1).length + '/' + L.course.gates.length]], party: lead, buttons: [{ label: 'Again', icon: 'restart', run: () => { begin(run.def, 'story'); return false; } }, { label: 'Next', go: true, icon: 'next', run: () => { F.later(after, 60); } }] });
      }
      F.result({ title: L.name, stars: n, html: medalRow(m), rows: [['Time', K.clock(W.t * 1000), better && !!was], ['Par', K.clock(m.par * 1000)], ['Barks', String(W.barks)]], party: n === 3, buttons: [{ label: 'Again', icon: 'restart', run: () => { begin(run.def, 'story'); return false; } }, { label: 'Next', go: true, icon: 'next', run: () => { F.later(after, 60); } }] });
    }
    function medalRow(m) {
      const one = (on, name, ic) => `<span class="sd-medal${on ? ' on' : ''}">${K.icon(on ? 'check' : 'x')}${name}</span>`;
      return `<div class="sd-medals">${one(m.calm, 'Calm')}${one(m.quick, 'Quick')}${one(m.quiet, 'Quiet')}</div>`;
    }
    function failed() {
      const W = run.W, why = W.fail === 'wolf' ? 'The wolf got to the flock' : 'Out of time';
      F.play('lose');
      if (run.mode === 'gather') {
        const gr = run.gr, best = D.state.gather;
        return F.result({ title: 'The gather is over', html: `<p class="sd-res">${why}</p>`, rows: [['Rounds', String(gr.round - 1), gr.round - 1 >= best && gr.round > 1], ['Best', String(Math.max(best, gr.round - 1))]], buttons: [{ label: 'The year', run: () => { startStory(cur()); return false; } }, { label: 'Again', go: true, icon: 'restart', run: () => { startMode('gather'); return false; } }] });
      }
      F.result({ title: why, html: '', buttons: [{ label: 'Fields', run: () => { fieldsSheet(); return false; } }, { label: 'Try again', go: true, icon: 'restart', run: () => { again(); return false; } }] });
    }
    // story between the fields, then the next one
    function afterField(id, W) {
      const def = defOf(id);
      const list = (STORY.after[def.key] || []).filter(sc => !D.state.read[sc.id]);
      const go = () => {
        const i = idx(id);
        if (def.finale) { endings(def, W); return; }
        if (def.choiceAfter) { if (D.state.choice) startStory(FIELDS.list.find(f => f.finale === D.state.choice).id); else choose(); return; }
        const nx = FIELDS.list[i + 1];
        if (nx && !nx.finale) startStory(nx.id); else fieldsSheet();
      };
      scenes(list, go);
    }
    function scenes(list, done) {
      if (!list.length) { done(); return; }
      const sc = list.shift();
      scene(sc, () => scenes(list, done));
    }
    function endings(def, W) {
      const pts = Math.round(W.pts), rival = def.course ? def.course.rival : 0;
      const key = def.finale === 'national' ? (pts > rival ? 'champion' : 'second') : (W.bolts <= 2 ? 'home-calm' : 'home');
      const list = (STORY.endings[key] || []).slice();
      D.state.end[key] = 1; D.save();
      scenes(list, () => fieldsSheet());
    }
    function choose() {
      const sc = STORY.choice;
      scene(sc, null, [{ label: sc.options[0].label, run: () => pick(sc.options[0].go) }, { label: sc.options[1].label, go: true, run: () => pick(sc.options[1].go) }]);
      function pick(go) { D.state.choice = go; const f = FIELDS.list.find(x => x.finale === go); D.save(); startStory(f.id); }
    }

    // ---- a scene: a little painted picture and a few lines, one at a time
    function scene(sc, done, choices) {
      D.state.read[sc.id] = 1; D.save();
      let i = 0;
      const node = K.el('div', { class: 'sd-scene' });
      node.innerHTML = `<canvas class="sd-vig" aria-hidden="true"></canvas><div class="sd-when">${K.esc(sc.when || '')}</div><div class="sd-beat" aria-live="polite"></div><div class="sd-dots"></div>`;
      const s = F.sheet({ title: sc.title, node, stay: true, buttons: [{ label: 'Skip', run: () => { finish2(); } }, { label: 'Next', go: true, run: () => { if (i < sc.beats.length - 1) { i++; show(); return false; } if (choices) return false; finish2(); } }] });
      const btnNext = s.go, btnSkip = s.el.querySelector('.ck-sheet-foot .ck-b:not(.go)');
      let closed = false;
      function finish2() { if (closed) return; closed = true; if (s.open) s.close(); if (done) done(); }
      function show() {
        const b = sc.beats[i];
        s.q('.sd-beat').innerHTML = fmt(b);
        s.q('.sd-dots').innerHTML = sc.beats.map((x, j) => '<i' + (j === i ? ' class="on"' : '') + '></i>').join('');
        const last = i === sc.beats.length - 1;
        if (last && choices) {
          const foot = s.el.querySelector('.ck-sheet-foot'); foot.innerHTML = '';
          choices.forEach(c => foot.append(K.el('button', { type: 'button', class: 'ck-b' + (c.go ? ' go' : ''), onclick: () => { closed = true; s.close(); c.run(); } }, c.label)));
        } else if (btnNext) btnNext.querySelector('span').textContent = last ? 'On' : 'Next';
        if (btnSkip) btnSkip.hidden = last || !!choices;
      }
      show();
      vignette(s.q('.sd-vig'), sc.pic || 'farm');
      return s;
    }
    // *word* = a word the dog knows; _tone_ = how it was said
    const fmt = t => K.esc(t).replace(/\*([^*]+)\*/g, '<b>$1</b>').replace(/_([^_]+)_/g, '<i>$1</i>').replace(/\n/g, '<br>');
    function vignette(cv, pic) {
      const w = cv.clientWidth || 320, h = cv.clientHeight || 96, k = Math.min(2, window.devicePixelRatio || 1);
      cv.width = w * k; cv.height = h * k;
      const g = cv.getContext('2d'); g.scale(k, k);
      const p = String(pic).split(':'), season = p[1] || 'spring', time = p[2] || 'day', what = p[0], r = K.rng('vig:' + pic);
      const skies = { day: ['#bcd7e6', '#e8efe6'], dusk: ['#d9a08a', '#f1d6a8'], night: ['#1c2440', '#38416a'], fog: ['#d4d9d8', '#e8ebea'], snow: ['#c9d3dc', '#eef2f5'] };
      const sky = skies[time] || skies.day, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (time === 'night') { g.fillStyle = 'rgba(255,255,240,.8)'; for (let i = 0; i < 30; i++) g.fillRect(r() * w, r() * h * 0.5, 1.2, 1.2); g.fillStyle = '#f3efd8'; g.beginPath(); g.arc(w * 0.8, h * 0.25, 9, 0, 7); g.fill(); }
      else if (time !== 'fog') { g.fillStyle = time === 'dusk' ? 'rgba(255,220,160,.9)' : 'rgba(255,250,225,.9)'; g.beginPath(); g.arc(w * 0.18, h * (time === 'dusk' ? 0.62 : 0.3), 12, 0, 7); g.fill(); }
      const pal = PAL[season === 'snow' ? 'snow' : season] || PAL.spring, hills = [[0.42, pal.g[3]], [0.58, pal.g[1]], [0.74, pal.g[0]], [0.9, pal.g[2]]];
      hills.forEach((hh, j) => { g.fillStyle = time === 'night' ? K.mix(hh[1], '#1c2440', 0.6) : time === 'fog' ? K.mix(hh[1], '#e0e4e3', 0.55 - j * 0.1) : hh[1]; g.beginPath(); g.moveTo(0, h); const base = h * hh[0], amp = h * (0.1 - j * 0.015), ph = r() * 6; for (let x = 0; x <= w; x += 8) g.lineTo(x, base - Math.sin(x / w * (2 + j) + ph) * amp - Math.sin(x / 37 + ph) * 3); g.lineTo(w, h); g.fill(); });
      // the farm, a city, a showground
      const ink = time === 'night' ? '#0d1226' : '#3b3a33';
      if (what === 'farm' || what === 'kiln' || what === 'gate' || what === 'snow') {
        const x = w * 0.62, y = h * 0.66; g.fillStyle = time === 'night' ? '#2c2f45' : '#e9e1cf'; g.fillRect(x, y - 16, 34, 16); g.fillStyle = ink; g.beginPath(); g.moveTo(x - 3, y - 15); g.lineTo(x + 17, y - 28); g.lineTo(x + 37, y - 15); g.fill(); g.fillRect(x + 25, y - 30, 4, 8);
        g.fillStyle = time === 'night' ? '#f2c46a' : '#5a5a52'; g.fillRect(x + 6, y - 11, 5, 5); g.fillRect(x + 22, y - 11, 5, 5);
      }
      if (what === 'city') { g.fillStyle = K.mix(ink, sky[1], 0.35); for (let i = 0; i < 14; i++) { const bw = 10 + r() * 16, bh = 14 + r() * 40; g.fillRect(i * w / 13 - 4, h * 0.7 - bh, bw, bh + 30); } }
      if (what === 'show') { for (let i = 0; i < 4; i++) { const x = w * (0.45 + i * 0.12), y = h * 0.66; g.fillStyle = ['#e9e1cf', '#d8432f', '#e9e1cf', '#2f6fd6'][i]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y - 16); g.lineTo(x + 24, y); g.fill(); } }
      if (what === 'kiln') { const x = w * 0.3, y = h * 0.72; g.fillStyle = '#8a8a82'; K.rr(g, x, y - 18, 30, 18, 4); g.fill(); g.fillStyle = '#2d2a26'; g.beginPath(); g.arc(x + 15, y - 4, 6, PI, 0); g.fillRect(x + 9, y - 4, 12, 4); g.fill(); }
      if (what === 'snow' || season === 'snow') { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, r() * h, 1 + r(), 0, 7); g.fill(); } }
      // the dog, small, looking out
      const dx = w * 0.4, dy = h * 0.86; g.fillStyle = ink; g.beginPath(); g.ellipse(dx, dy - 7, 10, 5, 0, 0, 7); g.fill(); g.beginPath(); g.arc(dx + 10, dy - 12, 4.5, 0, 7); g.fill(); g.beginPath(); g.moveTo(dx + 8, dy - 15); g.lineTo(dx + 9, dy - 21); g.lineTo(dx + 12, dy - 15); g.fill(); g.fillRect(dx - 8, dy - 5, 2.4, 6); g.fillRect(dx + 5, dy - 5, 2.4, 6); g.lineWidth = 2.4; g.strokeStyle = ink; g.beginPath(); g.moveTo(dx - 9, dy - 8); g.quadraticCurveTo(dx - 15, dy - 12, dx - 17, dy - 6); g.stroke();
      if (what === 'farm' || what === 'gate' || what === 'show' || what === 'snow') { for (let i = 0; i < 5; i++) { const sx = w * (0.08 + i * 0.07), sy = h * (0.82 + (i % 2) * 0.05); g.fillStyle = '#f3ecdc'; g.beginPath(); g.ellipse(sx, sy, 6, 4, 0, 0, 7); g.fill(); g.fillStyle = '#2b2621'; g.beginPath(); g.arc(sx + 6, sy - 1, 2, 0, 7); g.fill(); } }
    }

    // =========================================================================
    // Sheets: the fields of the year, the journal, the settings
    // =========================================================================
    function fieldsSheet() {
      const at = reached(), here = run && run.mode === 'story' ? run.def.id : '';
      let html = '';
      FIELDS.parts.forEach((p, pi) => {
        const fs = FIELDS.list.filter(f => f.part === pi + 1);
        if (!fs.length) return;
        const got = fs.reduce((s, f) => s + (D.state.f[f.id] ? (f.course ? trialStars(D.state.f[f.id].p) : count(D.state.f[f.id].m)) : 0), 0);
        html += `<div class="sd-part"><div class="sd-ph"><b>${K.esc(p.name)}</b><span>${K.esc(p.month)} · ${got}/${fs.length * 3}</span></div><div class="ck-cells">`;
        fs.forEach((f, j) => {
          const done = D.state.f[f.id], st = done ? (f.course ? trialStars(done.p) : count(done.m)) : 0, open2 = unlocked(f.id), label = f.course ? 'T' : f.finale ? (f.finale === 'home' ? 'H' : 'N') : String(f.no || j + 1);
          if (f.finale && !open2 && !D.state.choice) return;
          html += `<button class="ck-cell${done ? ' done' : ''}" data-id="${f.id}"${f.id === here ? ' aria-current="true"' : ''}${open2 ? '' : ' disabled'} aria-label="${K.esc(f.name)}" title="${K.esc(f.name)}">${label}${done ? K.stars(st) : open2 ? '' : K.icon('lock')}</button>`;
        });
        html += '</div></div>';
      });
      const s = F.sheet({ title: 'Fields', html, full: F.touch });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b && !b.disabled) startStory(b.dataset.id); });
      const c = s.q('[aria-current]') || s.q('[data-id="' + (D.state.at || '01') + '"]'); if (c) c.scrollIntoView({ block: 'center' });
      void at;
    }
    function journal() {
      const read = STORY.all.filter(sc => D.state.read[sc.id]);
      let html = '';
      if (!read.length) html = '<div class="ck-empty">' + K.icon('book') + '<b>Nothing yet</b></div>';
      else {
        let last = '';
        read.forEach(sc => { const part = sc.part || ''; if (part !== last) { html += `<div class="sd-jh">${K.esc(part)}</div>`; last = part; } html += `<button class="ck-row" data-sc="${sc.id}"><span class="main"><span>${K.esc(sc.title)}</span><span class="sub">${K.esc(sc.when || '')}</span></span>${K.icon('next')}</button>`; });
      }
      const ends = Object.keys(D.state.end).filter(k => STORY.endingNames[k]);
      if (ends.length) html += `<div class="sd-jh">Endings</div><div class="sd-ends">${ends.map(k => '<span class="ck-chip on">' + K.esc(STORY.endingNames[k]) + '</span>').join('')}</div>`;
      const s = F.sheet({ title: 'Journal', html: '<div class="ck-list">' + html + '</div>', full: F.touch });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (!b) return; const sc = STORY.all.find(x => x.id === b.dataset.sc); if (sc) scene(sc, null); });
    }
    function settings() {
      const node = K.el('div', { class: 'sd-set' });
      const row = (label, el) => { const f = K.el('div', { class: 'ck-field' }); f.append(K.el('span', { class: 'ck-k' }, label), el); node.append(f); };
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); synthA.ambience(on && run && !run.over); } }));
      node.append(K.toggle({ label: 'Wind and birds', value: !!P.amb, onChange: on => { P.set('amb', on ? 1 : 0); synthA.ambience(on && run && !run.over); } }));
      row('Difficulty', K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); if (run && !run.over) { run.W.D = DIFF[v]; run.W.diff = v; } } }));
      row('Control', K.seg({ options: [['finger', 'Follow finger'], ['stick', 'Thumb stick']], value: P.ctl, onChange: v => P.set('ctl', v) }));
      node.append(K.toggle({ label: 'Buttons on the left', value: !!P.left, onChange: on => { P.set('left', on ? 1 : 0); F.root.classList.toggle('sd-left', on); } }));
      node.append(K.toggle({ label: 'Calm ring', value: !!P.ring, onChange: on => { P.set('ring', on ? 1 : 0); draw(); } }));
      node.append(K.toggle({ label: 'Show the way', value: !!P.way, onChange: on => { P.set('way', on ? 1 : 0); draw(); } }));
      node.append(K.toggle({ label: 'Grass in the wind', value: !!P.grass, onChange: on => { P.set('grass', on ? 1 : 0); draw(); } }));
      node.append(K.toggle({ label: 'Larger story text', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); F.root.classList.toggle('sd-big', on); } }));
      const over = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start the year over</span>' });
      over.addEventListener('click', () => F.confirm({ title: 'Start the year over?', text: 'Fields, medals, the journal and the endings are wiped.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = clean({}); D.save(); P.set('play', null); startStory(FIELDS.list[0].id); }));
      node.append(over);
      F.sheet({ title: 'Settings', node });
    }

    F.onTheme(() => draw());
    F.peek = () => ({ run, W: run && run.W, L: run && run.L, cam, view, D: D.state, P, toScreen: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + (x - cam.x) * cam.k + view.w / 2, r.top + (y - cam.y) * cam.k * TILT + view.h / 2]; } });

    // ---- open: where it was left
    loadAll().then(() => {
      if (!F.open) return;
      const was = P.play;
      if (was && was.mode === 'story' && was.id && unlocked(was.id)) begin(defOf(was.id), 'story', was);
      else if (was && was.mode === 'daily' && was.day === today) begin(dailyDef(today), 'daily', was);
      else if (was && was.mode === 'gather' && was.gr && was.gr.round > 0) begin(gatherDef(was.gr.round | 0, String(was.gr.run || 'x')), 'gather', was);
      else if (was && was.mode === 'meadow') begin(meadowDef(P.meadow), 'meadow', was);
      else startStory(D.state.at || FIELDS.list[0].id);
    }, e => { console.warn(e); F.q('.sd-stage').innerHTML = '<div class="ck-empty"><b>The fields could not load.</b></div>'; });
  }
  // little pictures for the bar
  function dogIcon(n) {
    const p = {
      lie: '<path d="M3 17h15a3 3 0 0 0 3-3v-1l-2-2h-2l-1 2H8a4 4 0 0 0-4 4z"/><path d="M19 11l-.5-2"/><path d="M4 17c-1-1-1.5-2-1-3"/>',
      bark: '<path d="M4 14v-3l3-2h4l2 2v4l-2 2H7z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>',
      come: '<path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4 4.5v5h5"/>',
      away: '<path d="M12 4a8 8 0 1 0 7.4 5"/><path d="M20 4.5v5h-5"/>',
      walk: '<path d="M12 20V5M6.5 10.5 12 5l5.5 5.5"/>',
      stay: '<path d="M5 17h14"/><path d="M8 17v-3h8v3"/><path d="M12 6v4M9.5 8h5"/>'
    }[n];
    return '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  Cade.registerWidget({
    name: 'Sheepdog',
    description: 'Herd a woolly flock with one shelter dog through a farm year: 75 fields, lambs, rams, geese, fog, snow, a wolf and the National trial',
    icon: '🐕',
    tags: 'game,arcade,sheep,herding,farm,relaxing,story,dog,trial,flock,seasons,daily,endless',
    open
  });
})();
