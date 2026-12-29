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
  const hyp = Math.hypot, clamp = K.clamp, PI = Math.PI;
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
    let best = { d: 1e9, x: 0, y: 0, i: 0, t: 0 };
    for (let i = 1; i < pts.length; i++) {
      const n = segNear(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      if (n.d < best.d) best = { d: n.d, x: n.x, y: n.y, i: i - 1, t: n.t };
    }
    return best;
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
      coach: def.coach || null, tip: def.tip || '', free: !!def.free, limit: def.limit || 0, bot: def.bot || {}, gate: null, seed: def.seed || def.id, title: def.title || '', marks: 0
    };
    const wall = (ax, ay, bx, by, k) => L.walls.push({ ax, ay, bx, by, k });
    const B = L.border;
    wall(0, 0, L.w, 0, B); wall(L.w, 0, L.w, L.h, B); wall(L.w, L.h, 0, L.h, B); wall(0, L.h, 0, 0, B);
    const poly = (list, k) => (list || []).forEach(p => { for (let i = 2; i < p.length; i += 2) wall(p[i - 2], p[i - 1], p[i], p[i + 1], k); });
    poly(def.hedges, 'hedge'); poly(def.walls, 'wall'); poly(def.fences, 'fence');
    (def.streams || (def.stream ? [def.stream] : [])).forEach(s => { L.streams.push({ pts: s.pts, w: s.w || 3, ice: !!s.ice }); (s.bridges || []).forEach(b => { const n = lineNear(s.pts, b[0], b[1]), a = s.pts[n.i], c = s.pts[n.i + 1]; L.bridges.push({ x: n.x, y: n.y, r: b[2] || 1.7, ang: Math.atan2(c[1] - a[1], c[0] - a[0]) }); }); });
    const circ = (list, to) => (list || []).forEach(c => to.push({ x: c[0], y: c[1], r: c[2] || 3 }));
    circ(def.ponds, L.ponds); circ(def.mud, L.mud); circ(def.drifts, L.drifts); circ(def.bracken, L.bracken); circ(def.trees, L.trees); circ(def.rocks, L.rocks);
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
      if (n.d < s.w / 2 + (pad || 0)) { if (inC(L.bridges, x, y)) return null; return n; }
    }
    return null;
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
  function step(W, I) {
    I = I || {};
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
    if (all && !L.free && (!L.course || W.gate >= L.course.gates.length)) { W.done = true; W.ev.push({ k: 'done' }); }
    if (L.course && W.t > L.course.time / D.time) { W.done = true; W.timeout = true; W.pts = Math.max(0, W.pts - 20); W.ev.push({ k: 'done' }); }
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
    if (d.stun > 0) { d.stun -= DT; d.vx *= 0.9; d.vy *= 0.9; }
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
  function sheepMove(W) {
    const L = W.L, D = W.D, S = W.sheep, d = W.dog, o = W.other, n = S.length, r = W.r;
    const nerve = D.nerve * (L.frost ? 0.85 : 1) * (L.hot ? 0.85 : 1);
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
      const feel = (t, R, k, g2) => {
        const dx = a.x - t.x, dy = a.y - t.y, q = hyp(dx, dy) || 0.01;
        if (wind && wm > 0.01) { const al = (dx * wind.x + dy * wind.y) / (q * wm); R *= 1 + 0.95 * wm * Math.max(0, al) - 0.3 * wm * Math.max(0, -al); }
        if (q >= R) return;
        const p = 1 - q / R, ap = Math.max(0, ((t.vx || 0) * dx + (t.vy || 0) * dy) / q);
        fx += dx / q * p * k; fy += dy / q * p * k;
        gain += p * p * (0.16 + 1.5 * ap / 8 + ((t.spd || 0) > 6.4 ? 0.5 : 0)) * k * (g2 == null ? 1 : g2);
        if (p * k > P) P = p * k;
      };
      if (a.pen < 0) {
        const kd = d.lie ? 0.45 : d.spd < 0.2 ? 0.8 : 1;
        if (a.kind === 'black' && a.s < 0.5) {                // the black one: comes to a standing dog, leaves a lying one
          const dx = d.x - a.x, dy = d.y - a.y, q = hyp(dx, dy) || 1;
          if (d.lie && q < 16) { fx -= dx / q * 0.6; fy -= dy / q * 0.6; P = Math.max(P, 0.35); }
          else if (!d.lie && q < 14 && q > 3) { fx += dx / q * 0.5; fy += dy / q * 0.5; P = Math.max(P, 0.3); }
          if (q < 3.5 && d.spd > 4) feel(d, R0 * nerve * sight * look, 1);
          else if (q < 2.2) feel(d, 3, 1, 0.2);
        } else feel(d, R0 * (0.7 + 0.3 * nerve) * (1 + 0.5 * a.s) * sight * look, kd, d.lie ? 0 : 1);
        if (o) feel(o, R0 * 0.9 * sight * look, o.lie ? 0.45 : 0.9, o.lie ? 0 : 0.8);
        if (W.wolf && W.wolf.mode !== 'wait') feel(W.wolf, 15 * sight, 1.4, 1.6);
        if (W.cart && W.cart.on) feel(W.cart, 7, 1.2, 0.9);
        for (const g of W.geese) if (g.mode === 'charge') feel(g, 6, 0.6, 0.6);
        if (keep && !welcome(W, a)) feel({ x: keep.x + L.pens[0].nx * 1.2, y: keep.y + L.pens[0].ny * 1.2, vx: 0, vy: 0 }, 5.2, 1.3, 0.05);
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
          const dx = cx - a.x, dy = cy - a.y, q = hyp(dx, dy) || 1, wc = (0.22 + 1.1 * Math.min(1, P * 2.2) * (1 - panic)) * Math.min(1, q / 3);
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
        if (L.hot && P < 0.1 && a.pen < 0 && L.trees.length) { const b = nearest(L.trees, a.x, a.y); if (b && b.d > b.c.r + 1.2 && b.d < 26) { const sx2 = b.c.x + 1.2 - a.x, sy2 = b.c.y + 0.8 - a.y, q = hyp(sx2, sy2) || 1; tx += sx2 / q * 0.7; ty += sy2 / q * 0.7; } }
        // number 41 goes to the old kiln when nobody watches
        if (a.stray && L.kiln && a.pen < 0 && P < 0.05 && hyp(d.x - a.x, d.y - a.y) > 16) { const dx = L.kiln.x - a.x, dy = L.kiln.y - a.y, q = hyp(dx, dy) || 1; if (q > 2.5) { tx += dx / q * 1.4; ty += dy / q * 1.4; } }
        // the water frightens them: away from the banks, except at a bridge
        if (L.streams.length) { const wa = waterAt(L, a.x, a.y, 2.2); if (wa) { const dx = a.x - wa.x, dy = a.y - wa.y, q = hyp(dx, dy) || 1; tx += dx / q * 0.9; ty += dy / q * 0.9; } }
        // at a gate they file in rather than pile up on the posts
        if (a.pen < 0 && P > 0.05) for (let k = 0; k < L.pens.length; k++) {
          const p = L.pens[k], g = p.gate, gx = g.x - a.x, gy = g.y - a.y, q = hyp(gx, gy);
          if (q < 6 && q > 0.3 && (a.x - g.x) * p.nx + (a.y - g.y) * p.ny > 0 && -(tx * p.nx + ty * p.ny) > 0.05 && !(k === 0 && keep && !welcome(W, a))) { tx += gx / q * 1.1; ty += gy / q * 1.1; }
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
    const solid = list => { for (const c of list) { const dx = b.x - c.x, dy = b.y - c.y, q = hyp(dx, dy); if (q < c.r + rad && q > 0.001) { b.x = c.x + dx / q * (c.r + rad); b.y = c.y + dy / q * (c.r + rad); } } };
    solid(L.trees); solid(L.rocks);
    if (!dog) {
      solid(L.ponds);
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
      if (L.course) L.course.gates.forEach((g, i) => { const prev = i ? L.course.gates[i - 1] : { x: L.course.pts[0][0], y: L.course.pts[0][1] }, dx = g.x - prev.x, dy = g.y - prev.y, l = hyp(dx, dy) || 1; way.push({ x: g.x - dx / l * 5, y: g.y - dy / l * 5 }, { x: g.x + dx / l * 6, y: g.y + dy / l * 6, gate: i }); });
      if (pen) way.push({ x: pen.out.x, y: pen.out.y, out: 1 }, { x: pen.gate.x - pen.nx * 2, y: pen.gate.y - pen.ny * 2, last: 1 });
      M.ways[key] = way;
    }
    const reach = L.bot.reach || 5;
    if (M.t % 4 === 1 || !M.kd) group.forEach(a => {
      if (a.k == null) a.k = 0;
      while (a.k < way.length - 1) {
        const p = way[a.k], nx = way[a.k + 1], q = hyp(a.x - p.x, a.y - p.y);
        const past = ((a.x - p.x) * (nx.x - p.x) + (a.y - p.y) * (nx.y - p.y)) > 0 && !wallBetween(L, a.x, a.y, p.x, p.y) && !(p.out && q > 3);
        if (q < reach || past || (p.gate != null && W.gate > p.gate)) a.k++; else break;
      }
      if (a.k > 0 && wallBetween(L, a.x, a.y, way[a.k].x, way[a.k].y) && !wallBetween(L, a.x, a.y, way[a.k - 1].x, way[a.k - 1].y) && way[a.k - 1].gate == null) a.k--;    // stuck on the wrong side of a fence
    });
    M.kd = 1;
    let lag = 1e9; group.forEach(a => { if (a.k == null) a.k = 0; });
    group.forEach(a => { if (a.k < lag) lag = a.k; });
    const behind = group.filter(a => a.k === lag);
    const mx = med(behind.map(a => a.x)), my = med(behind.map(a => a.y));
    let core = behind.filter(a => hyp(a.x - mx, a.y - my) < 14); if (!core.length) core = behind;
    let cx = 0, cy = 0; core.forEach(a => { cx += a.x; cy += a.y; }); cx /= core.length; cy /= core.length;
    let far = null, fd = 0; behind.forEach(a => { const q = hyp(a.x - cx, a.y - cy); if (q > fd) { fd = q; far = a; } });
    const R = R0 * (0.7 + 0.3 * W.D.nerve), spread = Math.sqrt(core.length) * 1.1 + 2;
    const T = way[lag];
    M.inside = !!T.last;
    const tdx = T.x - cx, tdy = T.y - cy, tq = hyp(tdx, tdy) || 1, ux = tdx / tq, uy = tdy / tq;
    let P, close = false;
    const avg = core.reduce((s, a) => s + a.s, 0) / core.length;
    // lie down when they are upset
    if (M.rest > 0) { M.rest--; I.lie = true; return I; }
    if (avg > 0.55 && hyp(d.x - cx, d.y - cy) < R * 1.3) { M.rest = 30; I.lie = true; return I; }
    if (far && fd > spread + 6 && !(far.hid && L.bot.skipHid)) {
      // fetch the one that is out: from beyond it, toward the others
      const ox = far.x - cx, oy = far.y - cy, q = hyp(ox, oy) || 1;
      P = { x: far.x + ox / q * R * 0.7, y: far.y + oy / q * R * 0.7 }; close = hyp(d.x - far.x, d.y - far.y) < R * 1.1;
      if (far.hid && hyp(d.x - far.x, d.y - far.y) < R) P = { x: far.x + ox / q * 1.5, y: far.y + oy / q * 1.5 };
    } else {
      const back = (M.inside ? R * 0.4 : R * (L.bot.push || 0.6)) + spread * 0.4;
      P = { x: cx - ux * back, y: cy - uy * back }; close = true;
    }
    P.x = clamp(P.x, 1, L.w - 1); P.y = clamp(P.y, 1, L.h - 1);
    // around the flock, not through it
    const dcx = d.x - cx, dcy = d.y - cy, dq = hyp(dcx, dcy) || 1, pcx = P.x - cx, pcy = P.y - cy, pq = hyp(pcx, pcy) || 1;
    const angle = Math.acos(clamp((dcx * pcx + dcy * pcy) / (dq * pq), -1, 1));
    let goal = P;
    if (angle > 0.9 && dq < R * 1.6 + spread) {
      const side = dcx * pcy - dcy * pcx > 0 ? 1 : -1, a0 = Math.atan2(dcy, dcx) + side * 0.8, rr = Math.max(R * 1.25 + spread, dq);
      const g2 = { x: clamp(cx + Math.cos(a0) * rr, 1, L.w - 1), y: clamp(cy + Math.sin(a0) * rr, 1, L.h - 1) };
      if (!wallBetween(L, cx, cy, g2.x, g2.y)) goal = g2;
    }
    const nav = route(W, M, d, goal);
    const gd = hyp(nav.x - d.x, nav.y - d.y);
    // slowly when it is close to them
    if (close && goal === P && hyp(d.x - cx, d.y - cy) < R * 1.4 + spread) { const k = Math.min(gd, L.bot.slow || 2.6); I.go = { x: d.x + (nav.x - d.x) / (gd || 1) * k, y: d.y + (nav.y - d.y) / (gd || 1) * k }; }
    else I.go = nav;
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
  function astar(L, from, to) {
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
    const G = L.grid, idx = (x, y) => y * cw + x, sx = clamp(Math.floor(from.x / S2), 0, cw - 1), sy = clamp(Math.floor(from.y / S2), 0, ch - 1), ex = clamp(Math.floor(to.x / S2), 0, cw - 1), ey = clamp(Math.floor(to.y / S2), 0, ch - 1);
    const g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    // a small heap of [cost, cell]
    const hk = [], hv = [];
    const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
    const pop = () => { const v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } } return v; };
    g[idx(sx, sy)] = 0; push(0, idx(sx, sy));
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
    if (lv > 3 && r() < 0.45) { const y = h * (0.5 + r() * 0.15), gap = w * (0.3 + r() * 0.4); def.hedges = [[0, y, gap - 3.5, y], [gap + 3.5, y, w, y]]; def.via = [[gap, y + 5], [gap, y - 5]]; }
    if (lv > 5 && r() < 0.3) def.wind = [r() - 0.5, r() - 0.5];
    if (lv > 6 && r() < 0.25) def.fog = true;
    def.need = lv > 2 && r() < 0.5 ? 'marked' : 'all';
    if (lv > 7 && r() < 0.3) { def.need = 'marked'; def.order = true; }
    // keep the field clear of things lying in a flock or on the pen
    const pr = [pen.x - 4, pen.y - 4, pen.x + pen.w + 4, pen.y + pen.h + 4], off = c => !(c[0] > pr[0] - c[2] && c[0] < pr[2] + c[2] && c[1] > pr[1] - c[2] && c[1] < pr[3] + c[2]) && def.flock.every(f => hyp(c[0] - f.x, c[1] - f.y) > f.r + c[2] + 2) && hyp(c[0] - def.dog[0], c[1] - def.dog[1]) > c[2] + 2;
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
  //@@PAGE@@
})();
