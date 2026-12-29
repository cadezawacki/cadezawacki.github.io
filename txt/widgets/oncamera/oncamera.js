/* On Camera — a snapping game of quick eyes. A crowded event plays in front of you; drag to aim, the camera
 * focuses by itself on what is under the ring, tap to shoot. Three little pictures on top are the wished shots;
 * each announces itself, then lasts about half a second. Every event is a scene that is a pure function of time,
 * so each shot is judged exactly on the spot, the album redraws a front page from a few numbers, and a robot
 * photographer in the test proves every wish can be caught.
 * Rules without a page: node txt/widgets/oncamera/oncamera.test.js
 * Data: oncamera-events.js (the events), oncamera-art.js (the drawing).
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let nr = null; const NR = () => (nr || (nr = K.rng('oncamera:noise')))();  // grain and crowd noise only

  // =========================================================================
  // The optics. Panorama units: U per meter at one meter; the frame at zoom 1 is FW × FH units.
  // The horizon is y = 0; a foot on the ground at distance d sits at y = (camera height − z) · U / d.
  // =========================================================================
  const U = 450, FW = 480, FH = 320, ZMIN = 0.65, ZMAX = 7, ZOOMS = [1, 2.5, 6];
  const DIFF = [
    { name: 'Relaxed', win: 1.5, af: 1.5, dof: 1.35, warp: 2.2, slow: 0.5, fair: 1.3 },
    { name: 'Normal', win: 1, af: 1, dof: 1, warp: 2.6, slow: 0.62, fair: 1 },
    { name: 'Hard', win: 0.72, af: 0.75, dof: 0.8, warp: 3, slow: 0.85, fair: 0.8 }
  ];
  const PTS = [0, 100, 200, 300], SURPRISE = 500, QN = ['', 'Good', 'Great', 'Perfect'];
  // the events in the order they are played: measured (subject size, window, swing between wishes), then two easier, one wilder
  const ORDER = ['balloons', 'centennial', 'wedding', 'diner', 'whale', 'pancakes', 'lanterns', 'jazz', 'parade',
    'bridge', 'carnival', 'getaway', 'liner', 'flood', 'pigs', 'pumpkin', 'bakery', 'storm', 'fireworks', 'warehouse',
    'ostrich', 'snow', 'rocket', 'dogshow', 'champs', 'ducks', 'football', 'rex', 'chess', 'goose', 'swim', 'skate',
    'ballgame', 'cycle', 'summit', 'ribbon', 'dock', 'regatta', 'election', 'marathon', 'derby', 'eclipse', 'airshow',
    'verdict', 'shootout', 'splash'];
  const IDS = {}; ORDER.forEach((id, i) => { IDS[id] = i + 1; });
  const ease = u => u * u * (3 - 2 * u);
  const clamp = K.clamp;

  // =========================================================================
  // Building an event: the event's make(H) gets the helpers and returns its cast and moments
  // =========================================================================
  const SKIN = ['#f3cfb0', '#e5b48e', '#c98d62', '#a56b45', '#7a4a2e', '#55331f'];
  const HAIR = ['#2a1c13', '#4b2f1d', '#7b4a24', '#b8894a', '#dcc27c', '#8e8a86', '#191919', '#b4502a', '#e8e2d6'];
  const CLOTH = ['#d9472b', '#2f6db5', '#e9b33a', '#3f8f5a', '#7a4ca0', '#f0ece2', '#25303a', '#c25b8c', '#4fa6b8', '#9a5a33', '#e57b39', '#6b7f3a', '#b9c4cc', '#8f2f3a'];
  const PANTS = ['#2a3140', '#4a3a2c', '#1f2a33', '#5c6470', '#6d5136', '#30343a', '#8a8f96'];

  function helpers(id, seed) {
    const r = K.rng('oncamera:' + id + ':' + seed), H = { r, seed };
    H.s = seed ? Math.round((r() * 3 - 1.5) * 10) / 10 : 0;          // a whole event a little earlier or later
    H.j = a => (seed ? (r() * 2 - 1) * a : 0);                         // a little jitter (none on the first run)
    H.pick = l => l[r.int(l.length)];
    H.look = o => { o = o || {}; return { c: [o.shirt || H.pick(o.shirts || CLOTH), o.pants || H.pick(PANTS), o.hair || H.pick(HAIR), o.skin || H.pick(SKIN)], hat: o.hat === undefined ? (r() < (o.hats || 0.15) ? H.pick(['cap', 'beanie', 'brim']) : null) : o.hat }; };
    // one actor: H.a('mayor', 'person', { p: [[t, x, d, z?, arc?, ease?] …], a: [[t, act, arg?] …], f: [[t, 'c'|'a'|'l'|'r'|'m'] …], … })
    H.a = (aid, k, o) => {
      const look = o.c ? { c: o.c, hat: o.hat || null } : H.look(o);
      return Object.assign({ id: aid, k, h: k === 'kid' ? 1.2 : 1.72, s: 1, ph: r() * 6.28, p: [[0, 0, 10]], a: [[0, 'stand']], f: [[0, 'c']] }, o, { c: look.c, hat: o.hat !== undefined ? o.hat : look.hat });
    };
    // somebody crossing close to the camera: the classic ruined frame
    H.walker = (aid, t0, x0, x1, d, speed, o) => { const dur = Math.abs(x1 - x0) / (speed * U / d); return H.a(aid, (o && o.k) || 'person', Object.assign({ p: [[t0, x0, d], [t0 + dur, x1, d]], a: [[0, 'walk']], f: [[0, 'm']], bl: 1, on: [t0 - 0.1, t0 + dur + 0.1] }, o || {})); };
    // a band of people; face 'a' (watching away from us) or 'c'; cheer windows; turn: [[t, x toward]]
    H.crowd = o => {
      const out = [], n = o.n || 20;
      for (let i = 0; i < n; i++) {
        const d = o.d0 + (o.d1 - o.d0) * (o.rows ? (i % o.rows) / Math.max(1, o.rows - 1) : r());
        let x = o.x0 + (o.x1 - o.x0) * ((i + 0.2 + r() * 0.6) / n);
        (o.gap ? (typeof o.gap[0] === 'number' ? [o.gap] : o.gap) : []).forEach(gp => { if (x > gp[0] && x < gp[1]) x = x < (gp[0] + gp[1]) / 2 ? gp[0] - r() * 12 : gp[1] + r() * 12; });
        const kid = r() < (o.kids || 0.12), look = H.look({ hats: o.hats, shirts: o.shirts });
        const acts = [[0, o.seat ? 'sit' : o.act || 'stand']], faces = [[0, o.face || 'a']];
        (o.cheer || []).forEach(w => { const late = r() * 0.5; acts.push([w[0] + late, w[2] || (r() < 0.7 ? 'cheer' : 'clap')], [w[1] + r() * 0.6, o.seat ? 'sit' : o.act || 'stand']); });
        (o.turn || []).forEach(w => { faces.push([w[0] + r() * 0.5, w[1] < x ? 'l' : 'r']); if (w[2]) faces.push([w[2] + r() * 0.5, o.face || 'a']); });
        acts.sort((a, b) => a[0] - b[0]); faces.sort((a, b) => a[0] - b[0]);
        out.push(Object.assign({ id: (o.id || 'crowd') + i, k: kid ? 'kid' : 'person', h: kid ? 1.1 + r() * 0.25 : 1.58 + r() * 0.3, s: 1, ph: r() * 6.28, c: look.c, hat: look.hat, p: [[0, x, d]], a: acts, f: faces, crowd: 1, prop: o.props && r() < o.props[1] ? o.props[0] : null }, o.extra || {}));
      }
      return out;
    };
    return H;
  }

  // ---- where an actor is at time t
  function seg(keys, t) {
    if (t <= keys[0][0]) return [keys[0], keys[0], 0];
    for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return [a, b, (t - a[0]) / Math.max(1e-6, b[0] - a[0])]; }
    const l = keys[keys.length - 1]; return [l, l, 0];
  }
  function place(A, t) {
    const sg = seg(A.p, t), a = sg[0], b = sg[1], u = sg[2], e = b[5] ? ease(u) : u;
    return { x: a[1] + (b[1] - a[1]) * e, d: a[2] + (b[2] - a[2]) * e, z: (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * e + (b[4] || 0) * 4 * u * (1 - u) };
  }
  const last = (list, t) => { let o = list[0]; for (let i = 1; i < list.length && list[i][0] <= t; i++) o = list[i]; return o; };
  // → { x, d, z, act, tau, arg, face, vx, vy (units per second on the screen), on }
  function state(S, A, t) {
    const p = place(A, t);
    let act = last(A.a, t), face = last(A.f, t)[1], name = act[1], tau = t - act[0], arg = act[2];
    if (A.on && (t < A.on[0] || t > A.on[1])) return { on: false, x: p.x, d: p.d, z: p.z };
    // the usher: after a flash in a quiet hall he comes and stands in front of you
    if (A.usher && S.fl.length) {
      const f = S.fl.filter(f => t - f.t > 1.2 && t - f.t < 13).pop();
      if (f) { const k = t - f.t, out = k < 3.2 ? ease((k - 1.2) / 2) : k > 10.5 ? 1 - ease((k - 10.5) / 2.5) : 1; p.x += (f.x - p.x) * out; p.d += (2.6 - p.d) * out; name = out > 0.02 && out < 0.98 ? 'walk' : out >= 0.98 ? 'stop' : name; face = out >= 0.98 ? 'c' : f.x > p.x ? 'r' : 'l'; tau = k; }
    }
    if (A.shy && S.fl.some(f => t - f.t >= 0 && t - f.t < 1.8)) { name = 'glare'; face = 'c'; tau = 0.5; }
    const q = place(A, t + 0.03), o = place(A, t - 0.03), hc = S.hc;
    const vx = (q.x - o.x) / 0.06, vy = ((hc - q.z) * U / q.d - (hc - o.z) * U / o.d) / 0.06;
    if (face === 'm' || !face) face = Math.abs(vx) > 4 ? (vx < 0 ? 'l' : 'r') : 'c';
    return { on: true, x: p.x, d: p.d, z: p.z, act: name, tau, arg, face, vx, vy };
  }

  // =========================================================================
  // Bodies: a small skeleton for people, a box for everything else (meters, y up, x toward the facing)
  // =========================================================================
  const DIMS = {   // w, h, head [x forward, y, r] for faces
    dog: { w: 0.95, h: 0.62, head: [0.42, 0.5, 0.13] }, pig: { w: 1.1, h: 0.7, head: [0.5, 0.42, 0.16] }, goose: { w: 0.7, h: 0.85, head: [0.22, 0.8, 0.07] },
    cat: { w: 0.5, h: 0.32, head: [0.2, 0.3, 0.08] }, ostrich: { w: 1.4, h: 2.4, head: [0.45, 2.3, 0.12] }, pelican: { w: 0.9, h: 0.8 }, duck: { w: 0.16, h: 0.14 },
    ball: { w: 0.24, h: 0.24 }, pancake: { w: 0.3, h: 0.06 }, pumpkin: { w: 1.5, h: 1.1 }, cake: { w: 0.7, h: 1.0 }, lectern: { w: 0.7, h: 1.15 }, scale: { w: 1.8, h: 1.0 },
    table: { w: 1.8, h: 0.78 }, ribbon: { w: 3.2, h: 1.1 }, float: { w: 7, h: 3.4 }, car: { w: 4.2, h: 1.45 }, van: { w: 5, h: 2.2 }, truck: { w: 8, h: 3 }, bus: { w: 11, h: 3.2 },
    boat: { w: 5, h: 1.6 }, eight: { w: 17, h: 1.2 }, ferry: { w: 40, h: 12 }, liner: { w: 140, h: 38 }, balloon: { w: 16, h: 21 }, rocket: { w: 4, h: 52 }, crane: { w: 3, h: 30 },
    rex: { w: 9, h: 4.2 }, whale: { w: 13, h: 4 }, capsule: { w: 4, h: 3.4 }, chute: { w: 22, h: 18 }, jet: { w: 14, h: 4 }, ramp: { w: 6, h: 2.2 }, goalnet: { w: 7.3, h: 2.44 },
    plate: { w: 0.45, h: 0.05 }, bird: { w: 0.32, h: 0.24 }, hatfly: { w: 0.42, h: 0.22 }, toyballoon: { w: 0.42, h: 0.52 }, crate: { w: 1.4, h: 1.1 }, chess: { w: 1.2, h: 0.85 }, cup: { w: 0.45, h: 0.6 }, lantern: { w: 0.5, h: 0.7 }, clock: { w: 1.2, h: 4.4 }, veil: { w: 1.8, h: 4.6 }, kite: { w: 1, h: 1.2 }, sign: { w: 1.1, h: 1.9 },
    tape: { w: 3, h: 1.2 }, hurdle: { w: 1.3, h: 0.7 }, wave: { w: 18, h: 6 }, plow: { w: 7, h: 3.2 }, press: { w: 7, h: 3.6 }, bike: { w: 1.8, h: 1.1 }, shovel: { w: 0.3, h: 1.3 },
    burst: { w: 30, h: 30 }, roof: { w: 9, h: 3 }, bridge: { w: 40, h: 14 }, stool: { w: 0.5, h: 0.7 }, horse: { w: 2.3, h: 2.3, head: [1.1, 2.1, 0.25] }, gantry: { w: 9, h: 70 }, flare: { w: 0.4, h: 0.4 }
  };
  const PEOPLE = { person: 1, kid: 1 };
  const THIN = { tape: 1, ribbon: 1, hurdle: 1, goalnet: 1, kite: 1, flare: 1, burst: 1, chute: 1, veil: 1 };   // things you see through

  // the angles of a pose: a1 from straight down (forward / outward), a2 the bend at the elbow or knee
  function angles(A, s, t) {
    const n = s.act, u = s.tau, ph = t * 6.5 + A.ph, P = { lift: 0, rot: 0, lean: 0, nod: 0, aN: [0.1, 0.15], aF: [0.08, 0.15], lN: [0.03, 0], lF: [-0.03, 0], prop: A.prop };
    const sw = Math.sin(ph), bob = Math.sin(t * 2.1 + A.ph) * 0.02;
    switch (n) {
      case 'walk': { const k = Math.sin(ph * 1.1); P.lN = [0.42 * k, -0.25 - 0.25 * Math.max(0, -k)]; P.lF = [-0.42 * k, -0.25 - 0.25 * Math.max(0, k)]; P.aN = [-0.35 * k, 0.3]; P.aF = [0.35 * k, 0.3]; P.lift = -0.015 * Math.abs(k); break; }
      case 'run': { const k = Math.sin(ph * 1.9); P.lN = [0.85 * k, -0.4 - 0.9 * Math.max(0, -k)]; P.lF = [-0.85 * k, -0.4 - 0.9 * Math.max(0, k)]; P.aN = [-0.8 * k, 1.4]; P.aF = [0.8 * k, 1.4]; P.lean = 0.22; P.lift = 0.05 * Math.abs(Math.cos(ph * 1.9)); break; }
      case 'wave': P.aN = [2.5 + 0.25 * Math.sin(u * 9), 0.45]; break;
      case 'cheer': P.aN = [2.75 + 0.12 * Math.sin(u * 11 + A.ph), 0.2]; P.aF = [2.75 + 0.12 * Math.sin(u * 11 + 1 + A.ph), 0.2]; P.lift = 0.06 * Math.abs(Math.sin(u * 7 + A.ph)); break;
      case 'jump': { const k = Math.abs(Math.sin(u * Math.PI / 0.62)); P.lift = 0.38 * k; P.aN = [2.6, 0.2]; P.aF = [2.6, 0.2]; P.lN = [0.3 * k, -0.6 * k]; P.lF = [0.1, -0.7 * k]; break; }
      case 'clap': { const k = 0.5 + 0.5 * Math.sin(u * 16); P.aN = [1.15, 0.6 + 0.5 * k]; P.aF = [1.15, 0.6 + 0.5 * k]; break; }
      case 'point': P.aN = [1.6, 0]; P.aF = [0.15, 0.3]; break;
      case 'speak': P.aN = [0.9 + 0.25 * Math.sin(u * 3), 0.9 + 0.3 * Math.sin(u * 2.3)]; P.nod = 0.04 * Math.sin(u * 5); break;
      case 'hold': P.aN = [2.95, 0.15]; P.aF = [2.95, 0.15]; P.lift = 0.02 * Math.sin(u * 6); break;
      case 'carry': P.aN = [1.0, 0.9]; P.aF = [1.0, 0.9]; break;
      case 'crouch': P.lift = -0.3; P.lN = [1.0, -1.7]; P.lF = [0.8, -1.5]; P.lean = 0.45; P.aN = [0.9, 0.6]; P.aF = [0.7, 0.6]; break;
      case 'ready': P.lift = -0.16; P.lN = [0.55, -0.9]; P.lF = [0.35, -0.8]; P.lean = 0.3; P.aN = [0.8, 0.6]; P.aF = [0.8, 0.6]; P.lift += 0.03 * Math.sin(u * 8); break;
      case 'dive': { const k = clamp(u / 0.32, 0, 1); P.rot = 1.35 * ease(k); P.lift = 0.45 * Math.sin(Math.min(1, u / 0.6) * Math.PI) ; P.aN = [2.9, 0.05]; P.aF = [2.8, 0.1]; P.lN = [-0.3, -0.4]; P.lF = [0.2, -0.2]; break; }
      case 'fall': { const k = clamp(u / 0.5, 0, 1); P.rot = (s.arg && s.arg.back ? -1.5 : 1.5) * ease(k); P.aN = [1.8 + k, 0.3]; P.aF = [2.2, 0.4]; P.lN = [0.4 * k, -0.3]; P.lF = [-0.2, -0.2]; break; }
      case 'lie': P.rot = 1.52; P.aN = [2.6, 0.2]; P.aF = [0.2, 0.2]; break;
      case 'slip': { const k = clamp(u / 0.35, 0, 1); P.rot = -1.2 * ease(k); P.lN = [1.6 * k, -0.2]; P.lF = [1.2 * k, -0.4]; P.aN = [2.4, 0.4]; P.aF = [2.0, 0.6]; P.lift = 0.25 * Math.sin(k * Math.PI); break; }
      case 'sit': P.lift = -0.42; P.lN = [1.52, -1.52]; P.lF = [1.45, -1.45]; P.aN = [0.4, 0.8]; P.aF = [0.3, 0.8]; P.lift += bob * 0.3; break;
      case 'kneel': P.lift = -0.4; P.lN = [1.45, -1.45]; P.lF = [0.05, -1.62]; P.aN = [1.2, 0.5]; P.aF = [0.9, 0.7]; break;
      case 'kick': { const k = clamp(u / 0.3, 0, 1); P.lN = [-0.6 + 2.1 * ease(k), -0.9 * (1 - k)]; P.aF = [0.9, 0.2]; P.aN = [-0.5, 0.2]; P.lean = -0.15 * k; break; }
      case 'throw': { const k = clamp(u / 0.35, 0, 1); P.aN = [-2.4 + 4.0 * ease(k), 0.3]; P.aF = [1.0, 0.4]; P.lean = 0.25 * k; break; }
      case 'swing': { const k = clamp(u / 0.28, 0, 1); P.aN = [0.9 + 1.9 * (1 - k), 0.4 + 0.6 * k]; P.aF = [0.8 + 1.9 * (1 - k), 0.5]; P.lean = 0.1; P.lN = [0.25, -0.3]; break; }
      case 'bow': P.lean = 0.85; P.aN = [0.2, 0.2]; P.aF = [0.2, 0.2]; break;
      case 'dance': P.aN = [2.2 + 0.6 * sw, 0.6]; P.aF = [1.2 - 0.6 * sw, 0.9]; P.lift = 0.06 * Math.abs(sw); P.lN = [0.3 * sw, -0.3]; P.lF = [-0.3 * sw, -0.3]; break;
      case 'glare': P.aN = [2.2, 2.1]; P.nod = -0.1; break;
      case 'shoot': P.aN = [1.75, 2.45]; P.aF = [1.6, 2.5]; P.prop = 'camera'; break;
      case 'row': { const k = Math.sin(u * 4.5); P.lift = -0.45; P.lN = [1.4, -1.0 - 0.5 * k]; P.lF = [1.4, -1.0 - 0.5 * k]; P.aN = [1.3 + 0.4 * k, 0.4 - 0.3 * k]; P.aF = [1.3 + 0.4 * k, 0.4 - 0.3 * k]; P.lean = 0.3 * k; break; }
      case 'flip': { const k = clamp(u / 0.25, 0, 1); P.aN = [1.0 + 1.3 * Math.sin(k * Math.PI), 0.4]; P.aF = [0.6, 0.6]; break; }
      case 'lift': P.aN = [1.4, 0.2]; P.aF = [1.4, 0.2]; P.lean = 0.2; P.lift = -0.06; break;
      case 'feed': P.lean = 0.5; P.aN = [1.1, 0.2]; P.aF = [0.3, 0.3]; break;
      case 'write': P.aN = [0.7, 1.7]; P.aF = [0.6, 1.5]; P.nod = 0.25; P.prop = P.prop || 'notebook'; break;
      case 'reach': P.aN = [1.25, 0.1]; P.lean = 0.25; break;
      case 'tug': P.aN = [2.6, 0.6]; P.lift = -0.05 * Math.abs(Math.sin(u * 5)); break;
      case 'dig': { const k = Math.sin(u * 3.5); P.lean = 0.45 + 0.2 * k; P.aN = [1.0 + 0.4 * k, 0.6]; P.aF = [0.9 + 0.4 * k, 0.9]; P.prop = 'shovel'; break; }
      case 'wade': P.aN = [1.2 + 0.4 * sw, 0.6]; P.aF = [1.2 - 0.4 * sw, 0.6]; break;
      case 'play': P.aN = [1.3, 1.6]; P.aF = [1.2, 1.7]; P.nod = -0.12 + 0.05 * Math.sin(u * 4); break;
      case 'drum': { const k = Math.sin(u * 12); P.aN = [1.0 + 0.35 * k, 1.1]; P.aF = [1.0 - 0.35 * k, 1.1]; break; }
      case 'stop': P.aN = [1.55, 1.45]; break;                    // the palm toward you
      case 'swim': P.lift = -1.15; P.aN = [2.5 + 1.2 * sw, 0.3]; P.aF = [0.6 - 1.0 * sw, 0.3]; P.lean = 1.2; break;
      case 'hug': P.aN = [1.35, 1.2]; P.aF = [1.35, 1.2]; P.lean = 0.12; break;
      case 'look': P.nod = -0.25; break;
      default: P.aN[0] += bob; P.aF[0] -= bob;
    }
    return P;
  }
  // forward kinematics → joints in meters around the feet (x toward the facing, y up); side: true when seen in profile
  function skeleton(A, s, t) {
    const P = angles(A, s, t), h = A.h, side = s.face === 'l' || s.face === 'r';
    const L = { th: 0.245 * h, sn: 0.245 * h, to: 0.3 * h, ne: 0.045 * h, hr: 0.066 * h, ua: 0.18 * h, fa: 0.17 * h, sw: 0.105 * h, hw: 0.055 * h };
    const hip = [0, 0.51 * h + P.lift * h / 1.72 + 0.02 * h];
    const R = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];   // turned forward by a
    const rot = P.rot, lean = P.lean;
    const at = (base, len, a) => [base[0] + Math.sin(a) * len, base[1] - Math.cos(a) * len];
    const J = {};
    const sh = [0, L.to]; const neckTop = [0, L.to + L.ne];
    let shoulder = R(sh[0], sh[1], lean), head = R(0, L.to + L.ne + L.hr, lean + P.nod);
    if (side) {
      J.aN = [shoulder, at(shoulder, L.ua, P.aN[0] + lean), null]; J.aN[2] = at(J.aN[1], L.fa, P.aN[0] + P.aN[1] + lean);
      J.aF = [shoulder, at(shoulder, L.ua, P.aF[0] + lean), null]; J.aF[2] = at(J.aF[1], L.fa, P.aF[0] + P.aF[1] + lean);
      const hp = [0, 0];
      J.lN = [hp, at(hp, L.th, P.lN[0]), null]; J.lN[2] = at(J.lN[1], L.sn, P.lN[0] + P.lN[1]);
      J.lF = [hp, at(hp, L.th, P.lF[0]), null]; J.lF[2] = at(J.lF[1], L.sn, P.lF[0] + P.lF[1]);
    } else {
      const arm = (a, sgn) => { const o1 = a[0] > 2 ? a[0] - 0.22 : a[0] * 0.42 + 0.1, o2 = o1 - a[1] * 1.15; const s0 = R(sgn * L.sw, L.to - 0.02 * h, lean); const e = [s0[0] + sgn * Math.sin(o1) * L.ua, s0[1] - Math.cos(o1) * L.ua]; return [s0, e, [e[0] + sgn * Math.sin(o2) * L.fa, e[1] - Math.cos(o2) * L.fa]]; };
      const leg = (a, sgn) => { const s0 = [sgn * L.hw, 0], f = Math.max(0.35, Math.cos(a[0]) * 0.5 + Math.cos(a[0] + a[1]) * 0.5), k = [s0[0] + sgn * 0.02 * h, -L.th * (0.55 + 0.45 * Math.cos(a[0]))]; return [s0, k, [sgn * (L.hw + 0.03 * h * Math.abs(Math.sin(a[0]))), -(L.th + L.sn) * f]]; };
      J.aN = arm(P.aN, 1); J.aF = arm(P.aF, -1); J.lN = leg(P.lN, 1); J.lF = leg(P.lF, -1);
      shoulder = R(0, L.to, lean);
    }
    // the whole body turns about the hip (dives, falls)
    const T = p => { const q = R(p[0], p[1], rot); return [q[0] + hip[0], q[1] + hip[1]]; };
    const out = { side, hr: L.hr, P, h };
    ['aN', 'aF', 'lN', 'lF'].forEach(k => { out[k] = J[k].map(T); });
    out.hip = T([0, 0]); out.sh = T(shoulder); out.head = T(head); out.neck = T(R(neckTop[0], neckTop[1], lean));
    // a body seen from the front has no forward: mirror nothing; in profile x is toward the facing
    return out;
  }
  const sgnOf = face => (face === 'l' ? -1 : 1);

  // the box of an actor on the panorama (units): { x0, y0, x1, y1, hx0 … (the head), d }
  function boxOf(S, A, s, t) {
    const sc = U / s.d, fy = (S.hc - s.z) * sc, X = s.x;
    if (PEOPLE[A.k]) {
      const sk = skeleton(A, s, t), dir = sgnOf(s.face), w = 0.06 * A.h;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const add = (p, r) => { const px = X + p[0] * dir * sc, py = fy - p[1] * sc; x0 = Math.min(x0, px - r); x1 = Math.max(x1, px + r); y0 = Math.min(y0, py - r); y1 = Math.max(y1, py + r); };
      ['aN', 'aF', 'lN', 'lF'].forEach(k => sk[k].forEach(p => add(p, w * sc)));
      add(sk.hip, 0.13 * A.h * sc); add(sk.sh, 0.12 * A.h * sc); add(sk.head, sk.hr * 1.15 * sc);
      if (A.hat) add([sk.head[0], sk.head[1] + sk.hr * 1.4], sk.hr * sc);
      const hx = X + sk.head[0] * dir * sc, hy = fy - sk.head[1] * sc, hr = sk.hr * 1.1 * sc;
      return { x0, y0, x1, y1, hx0: hx - hr, hy0: hy - hr, hx1: hx + hr, hy1: hy + hr, d: s.d, sk };
    }
    const m = DIMS[A.k] || { w: 1, h: 1 }, w = m.w * A.s * sc, h = m.h * A.s * sc, b = { x0: X - w / 2, x1: X + w / 2, y0: fy - h, y1: fy, d: s.d };
    if (m.head) { const dir = sgnOf(s.face), hx = X + m.head[0] * A.s * dir * sc, hy = fy - m.head[1] * A.s * sc, hr = m.head[2] * A.s * sc; Object.assign(b, { hx0: hx - hr, hy0: hy - hr, hx1: hx + hr, hy1: hy + hr }); }
    return b;
  }

  // =========================================================================
  // A scene: the event made for one run (seed) and one difficulty, with its added gag and its three wishes
  // =========================================================================
  function build(E, seed, diff) {
    const H = helpers(E.id, seed | 0), d = E.make(H), D = DIFF[diff == null ? 1 : diff] || DIFF[1];
    const S = Object.assign({ W: 1800, hc: 1.6, len: 34, cy: [-160, 200], start: { x: 900, y: 0, z: 1, f: 0.1 }, set: [], cast: [], moments: [], haze: 0.25 }, d);
    S.id = E.id; S.seed = seed | 0; S.diff = diff == null ? 1 : diff; S.D = D; S.E = E; S.fl = [];
    S.byId = {}; S.cast.forEach(A => { S.byId[A.id] = A; });
    S.mo = {}; S.moments.forEach(m => { S.mo[m.id] = m; });
    if (FIX[E.id]) FIX[E.id](S);
    addGag(S, H);
    S.cast.forEach(A => { A.p.sort((a, b) => a[0] - b[0]); A.a.sort((a, b) => a[0] - b[0]); A.f.sort((a, b) => a[0] - b[0]); });
    // the three wishes, in the order they happen
    S.wishes = [['want', S.want], ['scoop', S.scoop], ['gag', S.gagWish]].filter(x => x[1] && S.mo[x[1].m]).map(x => Object.assign({ key: x[0] }, x[1]));
    S.wishes.sort((a, b) => S.mo[a.m].t - S.mo[b.m].t);
    const wm = {}; S.wishes.forEach(w => { wm[w.m] = 1; });
    S.extras = S.moments.filter(m => !wm[m.id] && m.who && m.who.length);              // nobody asked for these
    // the event runs from a little before the first sign to a little after the last moment
    const ms = S.wishes.map(w => S.mo[w.m]);
    S.t0 = Math.max(0, Math.min(...ms.map(m => (m.cue != null ? m.cue : m.t - 2))) - 1.6);
    S.t1 = Math.min(S.len + 4, Math.max(...ms.map(m => m.t + (m.w || 0.6) / 2 * D.win)) + 1.4);
    // the camera starts near the first gag, a little away from where the big thing will be
    const hA = S.byId[S.gag.host], hx = hA ? state(S, hA, S.t0).x : S.start.x;
    S.cam0 = { x: clamp(hx + (hx - S.start.x) * 0.25, FW / 2, S.W - FW / 2), y: S.start.y };
    const ww = S.wishes.find(w => w.key === 'want'), wa = ww && aim(S, ww, S.mo[ww.m].t);
    if (wa && Math.abs(wa.x - S.cam0.x) < FW * 0.6) {                                   // not already pointed at the big thing
      const dir = S.cam0.x >= wa.x ? 1 : -1, x = clamp(hx + dir * FW * 0.38, FW / 2, S.W - FW / 2);
      if (Math.abs(wa.x - x) > Math.abs(wa.x - S.cam0.x)) S.cam0.x = x;
    }
    S.order = S.cast.slice();
    return S;
  }
  // a few events seen from a little higher (the crowd was in the way), and wishes made fair
  const FIX = {
    derby: S => { S.hc += 1.3; }, dock: S => { S.hc += 1.3; }, cycle: S => { S.hc += 1.3; }, election: S => { S.hc += 1.3; }, whale: S => { S.hc += 1.3; },
    bridge: S => { S.want = Object.assign({}, S.want, { in: ['bridge'], face: [] }); },
    splash: S => { S.scoop = Object.assign({}, S.scoop, { min: 0.05 }); }
  };
  const keyset = S => { if (!S._keys) { S._keys = {}; [S.want, S.scoop, S.gagWish].forEach(w => w && (w.in || []).forEach(i => { S._keys[i] = 1; })); S.moments.forEach(m => (m.who || []).forEach(i => { S._keys[i] = 1; })); } return S._keys; };

  // ---- the gag: something small that goes wrong in the quiet stretch before the big moment
  const GAGS = { bird: { csnd: 'coo', snd: 'flap' }, hat: { csnd: 'whoosh', snd: 'oops' }, balloon: { csnd: 'squeak', snd: 'oops' } };
  function addGag(S, H) {
    const r = H.r, used = keyset(S);
    const busy = [S.want, S.scoop].filter(Boolean).map(w => S.mo[w.m]).filter(Boolean).map(m => [m.cue != null ? m.cue : m.t - 2, m.t + (m.w || 0.6)]);
    busy.sort((a, b) => a[0] - b[0]);
    // just before the first sign if there is room, else in the first quiet stretch, else after the last
    const free = t => busy.every(v => t + 2.4 < v[0] - 0.5 || t - 2.2 > v[1] + 0.3);
    let tg = busy.length ? busy[0][0] - 3.4 : 8;
    if (tg < 4 || !free(tg)) { tg = null; for (let t = 4.5; t < S.len - 2.5; t += 0.25) if (free(t)) { tg = t; break; } }
    if (tg == null) tg = Math.max(...busy.map(v => v[1])) + 2.6;
    tg = Math.round(tg * 100) / 100;
    // who: somebody standing in the open, not part of anything else, a little to the side of where the camera starts
    const tall = A => { const s = state(S, A, tg); if (!s.on) return null; const sk = skeleton(A, s, tg); return { s, top: sk.head[1] + sk.hr * 1.1, hand: sk.head[1] - 0.25 * A.h }; };
    const cand = S.cast.filter(A => PEOPLE[A.k] && !used[A.id] && !A.on && !A.bl && A.p.length === 1 && A.p[0][2] >= 4.5 && A.p[0][2] <= 26 && A.p[0][1] > 140 && A.p[0][1] < S.W - 140 && !A.prop)
      .map(A => { const st = tall(A); if (!st) return null; const b = boxOf(S, A, st.s, tg); let cover = 0;
        S.cast.forEach(B => { if (B === A) return; const s2 = state(S, B, tg); if (!s2.on || s2.d >= st.s.d - 0.2) return; const o = boxOf(S, B, s2, tg); const w = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0), h = Math.min(b.hy1 + (b.hy1 - b.hy0) * 4, o.y1) - Math.max(b.y0 - (b.y1 - b.y0) * 0.6, o.y0); if (w > 0 && h > 0) cover += w * h / ((b.x1 - b.x0) * (b.y1 - b.y0)); });
        const dx = Math.abs(A.p[0][1] - S.start.x), fy = (S.hc - st.s.z - st.top) * U / st.s.d;
        return { A, st, S, sx: S.start.x, r, cost: Math.abs(dx - 330) + cover * 900 + (fy < S.cy[0] - FH * 0.4 || fy > S.cy[1] + FH * 0.4 ? 5000 : 0) + r() * 60 }; })
      .filter(Boolean).sort((a, b) => a.cost - b.cost);
    const kinds = Object.keys(GAGS).filter(k => k !== 'bird' || (!S.quiet && !(S.night > 0.3)));
    const kind = kinds[r.int(kinds.length)];
    const list = cand.filter(c => c.cost < 2500).slice(0, 6);
    const extra = () => { const x = clamp(S.start.x + (r() < 0.5 ? -1 : 1) * 330, 150, S.W - 150), d = Math.max(6, S.hc * U / (S.cy[1] + FH * 0.25)) + r() * 1.5;      // nobody fits: a passer-by stops nearby
      const A = H.a('gaghost', 'person', { p: [[0, x, d]], a: [[0, 'stand']], f: [[0, 'c']] }); S.cast.push(A); S.byId[A.id] = A; return { A, st: tall(A), S, sx: S.start.x, r }; };
    for (let n = 0; n <= list.length; n++) {
      const host = n < list.length ? list[n] : extra(), A = host.A, keep = { a: A.a.slice(), f: A.f.slice(), hat: A.hat, hatC: A.hatC };
      put(host, kind, tg);
      // can it be caught? if not, the next one
      const w = { m: 'gag', in: ['gagx', A.id], min: 0.1 }, m = S.mo.gag, sh0 = aimAt(S, w, m.t);
      if (n === list.length || (sh0 && grade(S, sh0, look(S, sh0), w).q >= 2)) break;
      S.cast.pop(); delete S.byId.gagx; S.moments.pop(); delete S.mo.gag; Object.assign(A, keep); delete A.hatOff; delete A.hatWob; S._keys = null;
    }
  }
  function put(host, kind, tg) {
    const A = host.A, s = host.st.s, x = s.x, d = s.d, top = s.z + host.st.top, side = x < host.sx ? 1 : -1, r = host.r;
    let G0, m;
    if (kind === 'bird') {
      G0 = { id: 'gagx', k: 'bird', h: 0.3, s: 1.45, ph: r() * 6, c: [r() < 0.5 ? '#8a8f9a' : '#9a8a7a'], p: [[tg - 1.7, x - side * 260, d, top + 4], [tg, x, d, top, 0, 1], [tg + 1.5, x, d, top], [tg + 2.8, x + side * 300, d, top + 6]], a: [[0, 'fly'], [tg, 'sit'], [tg + 1.5, 'fly']], f: [[0, side > 0 ? 'r' : 'l'], [tg + 1.5, side > 0 ? 'r' : 'l']] };
      A.a.push([tg + 0.05, 'stand'], [tg + 1.05, 'glare'], [tg + 1.9, 'stand']);
      m = { id: 'gag', gag: kind, t: tg + 0.55, w: 1.0, cue: tg - 1.6, who: ['gagx'], csnd: GAGS[kind].csnd };
    } else if (kind === 'hat') {
      if (!A.hat) { A.hat = r() < 0.5 ? 'brim' : 'cap'; A.hatC = A.hatC || ['#2a3140', '#8f2f3a', '#3f6f5a', '#b8a27a'][r.int(4)]; }
      A.hatOff = tg - 0.25; A.hatWob = tg - 1.3;
      G0 = { id: 'gagx', k: 'hatfly', h: 0.3, s: 1.35, ph: 0, c: [A.hatC || '#2a3140'], hk: A.hat, p: [[0, x, d, top - 0.08], [tg - 0.25, x, d, top - 0.08], [tg + 1.4, x + side * 2.4 * U / d, d, s.z, 2.6]], a: [[0, 'stand']], f: [[0, 'c']], on: [tg - 0.26, tg + 4] };
      A.a.push([tg - 0.15, 'reach'], [tg + 0.9, 'point'], [tg + 1.9, 'stand']); A.f.push([tg - 0.2, side > 0 ? 'r' : 'l'], [tg + 2.4, 'c']);
      m = { id: 'gag', gag: kind, t: tg + 0.25, w: 0.85, cue: tg - 1.3, who: ['gagx'], csnd: GAGS[kind].csnd };
    } else {
      const c = ['#d9472b', '#e9b33a', '#2f6db5', '#c25b8c', '#3f8f5a'][r.int(5)], hx = x + 0.22 * U / d;
      G0 = { id: 'gagx', k: 'toyballoon', h: 0.4, s: 1.2, ph: r() * 6, c: [c], hold: tg - 0.1, hand: s.z + host.st.hand, p: [[0, hx, d, top + 0.25], [tg - 0.1, hx, d, top + 0.25], [tg + 3.2, hx + side * 1.5 * U / d, d, top + 7]], a: [[0, 'stand']], f: [[0, 'c']] };
      A.a.push([tg + 0.05, 'hold'], [tg + 1.6, 'look'], [tg + 2.8, 'stand']); A.f.push([tg, 'c']);
      m = { id: 'gag', gag: kind, t: tg + 0.6, w: 0.9, cue: tg - 1.1, who: ['gagx'], csnd: GAGS[kind].csnd };
    }
    A.a.sort((a, b) => a[0] - b[0]); A.f.sort((a, b) => a[0] - b[0]);
    const T = host.S;
    T.cast.push(G0); T.byId[G0.id] = G0;
    T.moments.push(m); T.mo.gag = m;
    T.gag = { kind, host: A.id, t: tg };
    T.gagWish = { m: 'gag', in: ['gagx', A.id], min: 0.1 };
    T._keys = null;
  }
  function aimAt(S, w, t) { const a = aim(S, w, t); return a && { t, x: a.x, y: a.y, z: a.z, f: a.f }; }

  // =========================================================================
  // What a shot records: per actor where it is, how sharp, how hidden; then each wish is graded
  // =========================================================================
  const tolOf = (S, z) => 0.05 / (z * z) * S.D.dof;               // how far from the focus (in 1/m) is still sharp
  function momentAt(S, id, t) {
    const m = S.mo[id]; if (!m) return 0;
    const hw = (m.w || 0.6) / 2 * S.D.win, dt = Math.abs(t - m.t);
    return dt <= hw ? 1 - 0.35 * dt / hw : 0;
  }
  const area = b => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
  const cut = (a, b) => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
  const shrink = (b, k) => { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = (b.x1 - b.x0) * k / 2, h = (b.y1 - b.y0) * k / 2; return { x0: cx - w, x1: cx + w, y0: cy - h, y1: cy + h }; };
  function look(S, sh) {
    const t = sh.t, fw = FW / sh.z, fh = FH / sh.z, F = { x0: sh.x - fw / 2, y0: sh.y - fh / 2, x1: sh.x + fw / 2, y1: sh.y + fh / 2 }, tol = tolOf(S, sh.z);
    const seen = {}, list = [], keys = keyset(S);
    S.cast.forEach(A => {
      const s = state(S, A, t); if (!s.on) return;
      const b = boxOf(S, A, s, t), a = area(b) || 1e-6, inF = area(cut(b, F)) / a;
      if (inF <= 0 && !keys[A.id]) return;
      const blur = Math.abs(1 / s.d - sh.f) / tol;
      const o = { A, s, b, inF, blur, sharp: clamp(1 - (blur - 1) / 2, 0, 1), hidden: 0, headHidden: 0 };
      seen[A.id] = o; list.push(o);
    });
    list.sort((a, b) => b.s.d - a.s.d);
    list.forEach(o => {
      const a = area(o.b) || 1e-6, hb = o.b.hx0 != null ? { x0: o.b.hx0, y0: o.b.hy0, x1: o.b.hx1, y1: o.b.hy1 } : null, ha = hb ? area(hb) : 1;
      let hid = 0, hh = 0;
      list.forEach(n => { if (n === o || n.s.d >= o.s.d - 0.25 || THIN[n.A.k] || n.A.thin || n.A.part === o.A.id || o.A.part === n.A.id || n.A.k === 'toyballoon' || n.A.k === 'bird' || n.A.k === 'hatfly') return; const nb = shrink(n.b, PEOPLE[n.A.k] ? 0.78 : 0.92); hid += area(cut(o.b, nb)) / a; if (hb) hh += area(cut(hb, nb)) / ha; });
      o.hidden = clamp(hid, 0, 1); o.headHidden = clamp(hh, 0, 1);
    });
    return { F, seen, list, fw, fh, tol };
  }
  // one wish against one shot → { q: 0 … 3, why: 'early' | 'late' | 'blur' | 'miss' | '', … }
  function grade(S, sh, L, w) {
    const ids = w.in || [], F = L.F, fw = L.fw, fh = L.fh, N = v => clamp(v, 0, 1), m = S.mo[w.m];
    const got = ids.map(i => L.seen[i]).filter(Boolean);
    const pres = ids.map(i => { const o = L.seen[i]; return o ? N((o.inF - 0.35) / 0.55) * N(1 - Math.max(0, o.hidden - 0.15) * 1.6) : 0; });
    let ux0 = 1e9, uy0 = 1e9, ux1 = -1e9, uy1 = -1e9;
    got.forEach(o => { ux0 = Math.min(ux0, o.b.x0); uy0 = Math.min(uy0, o.b.y0); ux1 = Math.max(ux1, o.b.x1); uy1 = Math.max(uy1, o.b.y1); });
    const uh = got.length ? (Math.min(uy1, F.y1) - Math.max(uy0, F.y0)) / fh : 0, uw = got.length ? (Math.min(ux1, F.x1) - Math.max(ux0, F.x0)) / fw : 0;
    const size = N((Math.max(uh, uw * 0.8) - (w.min || 0.12)) / 0.22 + 0.3);
    const faces = (w.face || []).map(i => { const o = L.seen[i]; if (!o || o.b.hx0 == null) return 0; const f = o.s.face === 'c' ? 1 : o.s.face === 'a' ? 0 : 0.6, inside = o.b.hy0 >= F.y0 - 1 && o.b.hx0 >= F.x0 - 1 && o.b.hx1 <= F.x1 + 1 && o.b.hy1 <= F.y1 + 1 ? 1 : 0; return f * inside * N(1 - o.headHidden * 1.5); });
    const presence = pres.reduce((a, b) => a + b, 0) / Math.max(1, ids.length), faceV = faces.length ? faces.reduce((a, b) => a + b, 0) / faces.length : 1;
    const sharp = ids.map(i => (L.seen[i] ? L.seen[i].sharp : 0)).reduce((a, b) => Math.min(a, b), 1);
    const hw = (m.w || 0.6) / 2 * S.D.win, dt = sh.t - m.t, there = presence >= 0.6 && size > 0.3;
    let cx = 0.5, cutTop = false;
    if (got.length) { cx = ((ux0 + ux1) / 2 - F.x0) / fw; cutTop = got.some(o => PEOPLE[o.A.k] && o.b.hy0 < F.y0 - 0.5 && o.b.hy1 > F.y0); }
    let q = 0, why = '';
    if (there && sharp >= 0.5 && Math.abs(dt) <= hw) {
      const k = Math.abs(dt) / hw, framed = cx > 0.14 && cx < 0.86 && !cutTop && size > 0.6;
      q = k <= 0.38 && sharp >= 0.85 && faceV >= 0.75 && framed ? 3 : k <= 0.72 && sharp >= 0.65 ? 2 : 1;
    } else if (there && Math.abs(dt) <= hw) why = 'blur';
    else if (there && dt < 0 && dt > -hw - 2.5) why = 'early';
    else if (there && dt > 0 && dt < hw + 2.5) why = 'late';
    else why = got.length && presence > 0.2 && size <= 0.3 ? 'small' : 'miss';
    return { q, why, presence, sharp, size, faceV, dt };
  }
  // a shot → { ws: [grade per wish], n (wishes in it), pts, surprise, stamp, tok (words a headline can use) }
  function judge(S, sh) {
    const L = look(S, sh), ws = S.wishes.map(w => grade(S, sh, L, w)), n = ws.filter(x => x.q).length;
    const pts = ws.reduce((a, x) => a + PTS[x.q], 0) * (n >= 2 ? 2 : 1);
    const surprise = S.extras.find(m => { const o = L.seen[m.who[0]]; return o && o.inF > 0.8 && (o.b.y1 - o.b.y0) / L.fh > 0.07 && o.sharp > 0.4 && o.hidden < 0.5 && momentAt(S, m.id, sh.t) > 0; });
    const best = ws.reduce((a, x) => Math.max(a, x.q), 0);
    const rank = { blur: 4, early: 3, late: 3, small: 2, miss: 1 };
    const why = best ? '' : ws.map(x => x.why).sort((a, b) => (rank[b] || 0) - (rank[a] || 0))[0] || 'miss';
    const tok = {};
    Object.keys(L.seen).forEach(i => { const o = L.seen[i]; if (o.inF > 0.5 && o.hidden < 0.6) tok['in:' + i] = 1; if (o.sharp > 0.5) tok['sharp:' + i] = 1; if (o.s.face === 'c' && o.b.hy0 != null && o.headHidden < 0.5) tok['face:' + i] = 1; if (o.hidden > 0.5) tok['block:' + i] = 1; if (o.b.hy0 != null && o.b.hy0 < L.F.y0 && o.b.hy1 > L.F.y0) tok['cut:' + i] = 1; });
    S.moments.forEach(m => { if (momentAt(S, m.id, sh.t) >= 0.5) tok['m:' + m.id] = 1; });
    S.wishes.forEach((w, i) => { if (ws[i].q) tok[w.key === 'want' ? 'front' : w.key] = 1; });
    const iw = S.wishes.findIndex(w => w.key === 'want');
    if (iw >= 0 && ws[iw].why === 'blur') tok.soft = 1;
    if (surprise) { tok.clue = 1; tok.surprise = 1; }
    if (L.seen.dot && L.seen.dot.inF > 0.6) tok.dot = 1;
    return { ws, n, pts, surprise: surprise ? surprise.id : '', best, why, tok };
  }
  // the first headline whose words all hold: [['m:save in:keeper !in:ref', 'Headline', 'Caption'] …]; a caught gag before the plain one
  const GAGHEAD = {
    bird: [['Pigeon Takes the Best Seat', 'A pigeon found a perch at %p and stayed for the good part.'], ['A Visitor From Above', '%p, from the bird’s point of view.']],
    hat: [['Hat Leaves Early', 'A hat set out on its own at %p, its owner close behind.'], ['Gone With the Wind', 'One hat fewer at %p.']],
    balloon: [['Balloon Makes a Break for It', 'A balloon left %p early, by the most direct route.'], ['Up, Up and Away', 'A balloon slips its string at %p.']]
  };
  function headline(S, j) {
    const list = S.E.heads || [], ok = c => !c || c.split(' ').every(w => (w[0] === '!' ? !j.tok[w.slice(1)] : !!j.tok[w]));
    let h = list.find(x => x[0] && ok(x[0]));
    if (!h && j.tok.gag && S.gag) { const g = GAGHEAD[S.gag.kind][S.seed % 2]; h = ['', g[0], g[1].replace('%p', S.E.place || 'the event')]; }
    if (!h) h = list.find(x => !x[0]) || ['', S.E.title, S.E.place];
    return { head: h[1], cap: h[2] };
  }
  // the stars of a run: the wanted picture; all three; all three and good ones
  function starsOf(S, best) {
    const iw = S.wishes.findIndex(w => w.key === 'want');
    if (iw < 0 || !best[iw]) return 0;
    if (!best.every(q => q > 0)) return 1;
    return best.reduce((a, b) => a + b, 0) >= 7 ? 3 : 2;
  }
  // a run's score from the best grade of each wish, the best double and a surprise
  const scoreOf = (best, dbl, sur) => best.reduce((a, q) => a + PTS[q], 0) + (dbl || 0) + (sur ? SURPRISE : 0);

  // =========================================================================
  // The robot photographer: where a good frame of a wish is, and whether it is caught there
  // =========================================================================
  function aim(S, w, t) {
    const boxes = (w.in || []).map(i => { const A = S.byId[i], s = A && state(S, A, t); return s && s.on && boxOf(S, A, s, t); }).filter(Boolean);
    if (!boxes.length) return null;
    const u = boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    const bw = u.x1 - u.x0, bh = u.y1 - u.y0, z = clamp(Math.min(FH * 0.62 / bh, FW * 0.78 / bw), ZMIN, ZMAX), fh = FH / z;
    const f = w.in.reduce((a, i) => a + 1 / state(S, S.byId[i], t).d, 0) / w.in.length;
    return { x: (u.x0 + u.x1) / 2, y: clamp((u.y0 + u.y1) / 2 - fh * 0.04, S.cy[0], S.cy[1]), z, f, t };
  }
  // the robot's shot of wish i at its peak (and the grade)
  function robot(S, i) {
    const w = S.wishes[i], m = S.mo[w.m]; let best = null;
    for (const dt of [0, -0.08, 0.08, -0.16]) for (const zk of [1, 0.8, 0.62]) {
      const a = aim(S, w, m.t + dt); if (!a) continue;
      const sh = { t: m.t + dt, x: a.x, y: a.y, z: clamp(a.z * zk, ZMIN, ZMAX), f: a.f }, j = judge(S, sh), q = j.ws[i].q;
      if (!best || q > best.q) best = { sh, j, q };
      if (q === 3) return best;
    }
    return best;
  }
  // what the autofocus finds under the middle of the frame: the nearest thing there, or the ground
  function depthAt(S, t, wx, wy, rad, far) {
    const r = rad || 0; let best = null, bv = 0;
    S.cast.forEach(A => {
      const s = state(S, A, t); if (!s.on || THIN[A.k] || A.thin) return; const b = boxOf(S, A, s, t);
      const w = Math.min(b.x1, wx + r) - Math.max(b.x0, wx - r), h = Math.min(b.y1, wy + r) - Math.max(b.y0, wy - r);
      if (w < 0 || h < 0) return;
      const v = (Math.max(w, 0.5) * Math.max(h, 0.5)) / Math.max(1, (2 * r) * (2 * r)) + 1 / s.d;     // the most of the ring, then the nearest
      if (v > bv) { bv = v; best = s.d; }
    });
    if (best) return best;
    if (r && !far) { const d2 = depthAt(S, t, wx, wy, r * 4, true); if (d2 < 400) return d2; }      // nothing under the ring: what is close by
    return wy > 4 ? clamp(S.hc * U / wy, 1.2, 400) : 400;
  }

  // =========================================================================
  // What is kept: { done: { id: { st, sc, seed, diff, shot (the front page), when } }, fair (best), daily: { day: score }, u }
  // =========================================================================
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function cleanShot(x) {
    if (!x || typeof x !== 'object') return null;
    return { t: num(x.t, 0, 600, 0), x: num(x.x, -2000, 20000, 0), y: num(x.y, -2000, 2000, 0), z: num(x.z, ZMIN, ZMAX, 1), f: num(x.f, 0, 1, 0.1) };
  }
  function clean(raw) {
    raw = obj(raw);
    const o = { done: {}, fair: Math.floor(num(raw.fair, 0, 1e6, 0)), daily: {}, u: num(raw.u, 0, 1e13, 0) };
    const done = obj(raw.done);
    Object.keys(done).forEach(id => {
      const d = obj(done[id]); if (!IDS[id] || !Object.keys(d).length) return;           // events that are gone fall away
      const old = Array.isArray(d.roll);                                                    // the first version kept a roll and a pick
      const shot = cleanShot(old ? d.roll[num(d.pick | 0, 0, Math.max(0, d.roll.length - 1), 0)] : d.shot);
      o.done[id] = { st: num(d.st | 0, 0, 3, 0), sc: old ? 0 : Math.floor(num(d.sc, 0, 1e6, 0)), seed: num(d.seed | 0, 0, 1e6, 0), diff: num(d.diff | 0, 0, 2, 1), shot, when: num(d.when, 0, 1e13, 0) };
    });
    const daily = obj(raw.daily);
    Object.keys(daily).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-60).forEach(k => { o.daily[k] = Math.floor(num(daily[k], 0, 1e6, 0)); });
    return o;
  }
  function merge(a, b) {
    const o = clean({}), better = (x, y) => (!x ? y : !y ? x : y.st > x.st || (y.st === x.st && (y.sc > x.sc || (y.sc === x.sc && y.when > x.when))) ? y : x);
    new Set(Object.keys(a.done).concat(Object.keys(b.done))).forEach(id => { o.done[id] = better(a.done[id], b.done[id]); });
    o.fair = Math.max(a.fair, b.fair);
    new Set(Object.keys(a.daily).concat(Object.keys(b.daily))).forEach(k => { o.daily[k] = Math.max(a.daily[k] || 0, b.daily[k] || 0); });
    o.u = Math.max(a.u || 0, b.u || 0);
    return o;
  }
  // how far one may go: every event up to three past the last one with a star
  function unlockedCount(st) { let n = 0; ORDER.forEach((id, i) => { if (st.done[id] && st.done[id].st > 0) n = i + 1; }); return Math.min(ORDER.length, n + 3); }
  const eventsOf = EV => ORDER.map(id => EV.list.find(E => E.id === id)).filter(Boolean);

  const Game = { U, FW, FH, ZMIN, ZMAX, ZOOMS, DIFF, PTS, SURPRISE, ORDER, DIMS, helpers, build, state, place, skeleton, angles, boxOf, tolOf, momentAt, look, grade, judge, headline, starsOf, scoreOf, aim, robot, depthAt, clean, merge, cleanShot, unlocked: unlockedCount, eventsOf, sgnOf, PEOPLE, QN };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__OnCameraRules = Game;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('oncamera.css');
  const ID = 'oncamera', BASE = './txt/widgets/oncamera/';
  const FILES = ['oncamera-events.js', 'oncamera-art.js'];
  let LIB = null;
  const loadAll = () => (LIB ? Promise.resolve(LIB) : Promise.all(FILES.map(f => K.load(BASE + f))).then(() => (LIB = { EV: window.__OnCameraEvents, ART: window.__OnCameraArt, list: eventsOf(window.__OnCameraEvents) })));
  const STAMP = { early: 'Too early', late: 'Too late', blur: 'Blurry', small: 'Too far', miss: 'Missed' };

  // ---- drawing a scene into a context: far to near, with what is out of focus as layers of lower resolution
  const layers = [null, null, null, null];
  function layer(n, w, h) { let c = layers[n]; if (!c) c = layers[n] = document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
  // V: { k: device pixels per unit, L, T (the top left, in units), w, h (device pixels) }; o: { dof: { f, tol }, anim }
  function render(g, V, S, t, o) {
    const ART = LIB.ART, ta = o.anim == null ? t : o.anim, R = { L: V.L, T: V.T, R: V.L + V.w / V.k, B: V.T + V.h / V.k };
    if (S.nightT) { const sg = seg(S.nightT, t); S.night = sg[0][1] + (sg[1][1] - sg[0][1]) * sg[2]; }   // the dark comes and goes (an eclipse)
    const list = [];
    S.set.forEach((e, i) => list.push({ d: e[1].d || 1e5, e, i }));
    S.cast.forEach(A => {
      const s = state(S, A, t); if (!s.on) return;
      const sc = U / s.d, m = DIMS[A.k], rx = (m ? Math.max(m.w, m.h) * A.s : A.h * 1.2) * sc + 8, fy = (S.hc - s.z) * sc;
      if (s.x + rx < R.L || s.x - rx > R.R || fy + 20 < R.T || fy - rx * 2 > R.B) return;
      list.push({ d: s.d, A, s });
    });
    list.sort((a, b) => b.d - a.d || (a.e && b.e ? a.i - b.i : 0));
    const dof = o.dof;
    let cur = 0, lc = null;
    const lvl = d => { if (!dof) return 0; const b = Math.abs(1 / d - dof.f) / dof.tol; return b < 1.15 ? 0 : b < 2.4 ? 1 : b < 4.5 ? 2 : 3; };
    const flush = () => { if (cur > 0 && lc) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.drawImage(lc, 0, 0, lc.width, lc.height, 0, 0, V.w, V.h); } };
    const X = { S, t, ta, R, k: V.k, low: V.k < 0.9 };
    for (const it of list) {
      const n = lvl(it.d);
      if (n !== cur) { flush(); cur = n; lc = null; if (n) { lc = layer(n, Math.max(2, Math.ceil(V.w / (1 << n))), Math.max(2, Math.ceil(V.h / (1 << n)))); const c = lc.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, lc.width, lc.height); } }
      const c = n ? lc.getContext('2d') : g, k = V.k / (n ? (1 << n) : 1);
      X.k = k; X.low = k < 0.9;
      ART.tintAt(S, it.d);
      c.setTransform(k, 0, 0, k, -R.L * k, -R.T * k);
      if (it.e) ART.set(c, it.e, X); else ART.actor(c, it.A, it.s, X);
    }
    flush();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (S.weather) ART.weather(g, S, V, t);
  }
  // one shot, drawn at w × h device pixels, as sharp as it was taken
  function photo(S, sh, w, h, into) {
    const c = into || document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), fw = FW / sh.z, k = w / fw;
    render(g, { k, L: sh.x - fw / 2, T: sh.y - FH / sh.z / 2, w, h }, S, sh.t, { dof: { f: sh.f, tol: tolOf(S, sh.z) } });
    return c;
  }
  // the photo as a newspaper prints it: dots of ink on paper
  function halftone(g, src, x, y, w, h, cell, ink) {
    const cw = Math.max(4, Math.round(w / cell)), ch = Math.max(4, Math.round(h / cell)), s = document.createElement('canvas'); s.width = cw; s.height = ch;
    const sg = s.getContext('2d'); sg.imageSmoothingEnabled = true; sg.drawImage(src, 0, 0, cw, ch);
    const d = sg.getImageData(0, 0, cw, ch).data, cx = w / cw, cy = h / ch;
    g.fillStyle = ink;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const p = (j * cw + i) * 4, lum = (d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11) / 255, r = Math.sqrt(1 - Math.pow(lum, 0.85)) * cx * 0.72;
      if (r < 0.25) continue;
      g.beginPath(); g.arc(x + (i + 0.5 + (j % 2) * 0.5) * cx, y + (j + 0.5) * cy, r, 0, 6.2832); g.fill();
    }
  }
  function wrap(g, text, max) { const out = []; let line = ''; String(text).split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
  // the page as printed: masthead, the headline that fits, the picture in dots, a caption that says what it shows
  function frontPage(cv, o, w) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), h = Math.round(w * 1.12);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const part = LIB.EV.parts[(o.S.E.part || 1) - 1] || LIB.EV.parts[0], paper = '#eee6d3', ink = '#1d1b18', red = part.red || '#b3302a', pad = Math.round(w * 0.045), cw = w - pad * 2;
    g.fillStyle = paper; g.fillRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    let fs = Math.round(w * 0.085); g.font = '900 ' + fs + 'px Georgia, "Times New Roman", serif'; while (g.measureText(part.paper).width > cw && fs > 12) { fs--; g.font = '900 ' + fs + 'px Georgia, serif'; }
    g.fillText(part.paper, w / 2, pad + fs * 0.85);
    let y = pad + fs * 1.05;
    g.fillStyle = red; g.fillRect(pad, y, cw, 2.2); y += 5;
    const small = Math.max(12, Math.round(w * 0.028));
    g.fillStyle = ink; g.font = '600 ' + small + 'px Georgia, serif'; const plc = (o.S.E.place || '').split(',').pop().trim(), dw = g.measureText(o.date || '').width;
    if (g.measureText(plc).width + dw + 10 < cw) { g.textAlign = 'left'; g.fillText(plc, pad, y + small); g.textAlign = 'right'; g.fillText(o.date || '', w - pad, y + small); }
    else { g.textAlign = 'center'; g.fillText(o.date || '', w / 2, y + small); }
    y += small + 6; g.fillRect(pad, y, cw, 1); y += 6;
    g.textAlign = 'left';
    let hs = Math.round(w * 0.09), lines; do { g.font = '800 ' + hs + 'px Georgia, serif'; lines = wrap(g, o.hd.head, cw); hs--; } while ((lines.length > 2 || lines.some(l => g.measureText(l).width > cw)) && hs > 14);
    lines.forEach(l => { y += hs * 1.02; g.fillText(l, pad, y); }); y += hs * 0.35;
    const ph = Math.round(cw / 1.5);
    g.fillStyle = '#e4dccb'; g.fillRect(pad, y, cw, ph);
    if (o.sh) halftone(g, photo(o.S, o.sh, Math.round(cw * 1.4), Math.round(ph * 1.4)), pad, y, cw, ph, Math.max(2.4, w / 160), ink);
    g.strokeStyle = ink; g.lineWidth = 0.8; g.strokeRect(pad, y, cw, ph); y += ph + 4;
    const line = Math.max(13, small * 1.2);
    g.font = 'italic 600 ' + small + 'px Georgia, serif'; g.fillStyle = ink;
    wrap(g, o.hd.cap, cw).slice(0, 2).forEach(l => { y += line; g.fillText(l, pad, y); });
    y += 8; g.fillRect(pad, y, cw, 1); y += 6;
    const col = (cw - 12) / 2;
    for (let i = 0; i < 2; i++) { let yy = y; g.fillStyle = 'rgba(29,27,24,.32)'; for (let r = 0; yy + 9 < h - pad; r++) { yy += 7; g.fillRect(pad + i * (col + 12), yy, col * (r % 5 === 4 ? 0.6 : 1), 3); } }
    return cv;
  }

  // ---- the sounds: made here, nothing to load; a sound can come from the left or the right
  function Sounds(F, P) {
    let amb = null, buf = null, pan = 0;
    const on = () => F.soundOn, ac = () => (on() ? K.audio() : null);
    const out = a => { if (!pan || !a.createStereoPanner) return a.destination; const p = a.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(a.destination); return p; };
    const noiseBuf = a => { if (!buf) { buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.6 + (NR() * 2 - 1) * 0.4; d[i] = b; } } return buf; };
    const env = (a, g, t, att, len, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
    function nz(type, f0, f1, len, peak, q, after) { const a = ac(); if (!a) return; const t = a.currentTime + (after || 0), s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf(a); fl.type = type; fl.Q.value = q || 0.9; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len); env(a, g, t, Math.min(0.02, len / 4), len, peak); s.connect(fl); fl.connect(g); g.connect(out(a)); s.start(t, NR()); s.stop(t + len + 0.05); }
    function tone(type, f0, f1, len, peak, after, vib) { const a = ac(); if (!a) return; const t = a.currentTime + (after || 0), o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.04; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + len); } env(a, g, t, 0.01, len, peak); o.connect(g); g.connect(out(a)); o.start(t); o.stop(t + len + 0.05); }
    const fx = {
      shutter() { nz('highpass', 3000, 2400, 0.035, 0.22, 0.7); tone('square', 180, 90, 0.05, 0.06); nz('bandpass', 1800, 900, 0.05, 0.12, 2, 0.045); },
      lock() { tone('sine', 2600, 2600, 0.03, 0.05); tone('sine', 3400, 3400, 0.025, 0.04, 0.035); },
      good(up) { const f = 523 * Math.pow(2, Math.min(12, up || 0) / 12); tone('triangle', f, f, 0.12, 0.12); tone('triangle', f * 1.5, f * 1.5, 0.18, 0.1, 0.08); },
      perfect(up) { const f = 659 * Math.pow(2, Math.min(12, up || 0) / 12); [1, 1.26, 1.5, 2].forEach((k, i) => tone('triangle', f * k, f * k, 0.22, 0.1, i * 0.055)); },
      miss() { tone('sine', 150, 90, 0.16, 0.12); },
      stamp() { nz('lowpass', 900, 200, 0.08, 0.2, 0.7); },
      coo() { tone('sine', 420, 380, 0.22, 0.08, 0, 9); tone('sine', 440, 360, 0.3, 0.08, 0.3, 9); },
      flap() { for (let i = 0; i < 6; i++) nz('bandpass', 900, 700, 0.04, 0.07, 1.4, i * 0.06); },
      whoosh() { nz('bandpass', 400, 1400, 0.7, 0.12, 0.7); },
      squeak() { tone('sine', 1300, 1700, 0.12, 0.05); tone('sine', 1500, 1900, 0.1, 0.05, 0.14); },
      oops() { tone('triangle', 520, 380, 0.18, 0.06); },
      cheer() { nz('bandpass', 700, 1100, 1.6, 0.14, 0.6); nz('bandpass', 1500, 1800, 1.2, 0.06, 0.8, 0.1); },
      gasp() { nz('bandpass', 1400, 600, 0.9, 0.12, 0.8); },
      ooh() { nz('bandpass', 400, 700, 1.0, 0.08, 1.5); },
      whistle() { tone('sine', 2900, 2900, 0.45, 0.06, 0, 32); },
      honk() { tone('sawtooth', 380, 300, 0.2, 0.06); tone('sawtooth', 360, 280, 0.24, 0.06, 0.26); },
      bark() { tone('square', 620, 380, 0.08, 0.05); tone('square', 600, 360, 0.09, 0.05, 0.16); },
      splash() { nz('lowpass', 3000, 300, 0.7, 0.18, 0.7); },
      boom() { tone('sine', 70, 38, 1.3, 0.3); nz('lowpass', 900, 120, 1.4, 0.2, 0.7); },
      crack() { nz('highpass', 4000, 3000, 0.04, 0.25, 0.7); },
      bell() { tone('sine', 880, 880, 1.2, 0.07); tone('sine', 1320, 1320, 0.9, 0.04); },
      horn() { tone('sawtooth', 220, 220, 0.6, 0.05); tone('sawtooth', 277, 277, 0.6, 0.04); },
      engine() { tone('sawtooth', 60, 90, 1.6, 0.08); nz('lowpass', 500, 300, 1.6, 0.12, 0.7); },
      pop() { nz('bandpass', 1200, 400, 0.4, 0.2, 0.7); for (let i = 0; i < 5; i++) nz('highpass', 5000, 4000, 0.03, 0.05, 0.7, 0.25 + i * 0.07); },
      crash() { nz('bandpass', 900, 300, 0.6, 0.2, 0.6); nz('highpass', 3000, 2000, 0.3, 0.08, 0.7, 0.05); },
      thud() { tone('sine', 120, 50, 0.3, 0.25); },
      applause() { for (let i = 0; i < 18; i++) nz('bandpass', 1500 + NR() * 1500, 1200, 0.03, 0.04, 1.2, i * 0.07 + NR() * 0.05); },
      page() { nz('bandpass', 2400, 1200, 0.25, 0.1, 0.8); nz('bandpass', 1800, 900, 0.2, 0.08, 0.8, 0.18); }
    };
    const AMB = { crowd: ['bandpass', 650, 0.6], hall: ['bandpass', 420, 1.2], wind: ['lowpass', 420, 0.5], rain: ['highpass', 1900, 0.5], sea: ['lowpass', 320, 0.6], night: ['lowpass', 260, 0.8], street: ['bandpass', 380, 0.5] };
    function ambient(kind) {
      stopAmb();
      const a = ac(); if (!a || !P.amb) return;
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), k = AMB[kind] || AMB.crowd;
      s.buffer = noiseBuf(a); s.loop = true; f.type = k[0]; f.frequency.value = k[1]; f.Q.value = k[2]; g.gain.value = 0.0001;
      s.connect(f); f.connect(g); g.connect(a.destination); s.start();
      amb = { s, g, a };
      try { g.gain.setTargetAtTime(0.03, a.currentTime, 0.4); } catch (e) {}
    }
    function stopAmb() { if (amb) { const x = amb; amb = null; try { x.g.gain.setTargetAtTime(0.0001, x.a.currentTime, 0.08); x.s.stop(x.a.currentTime + 0.4); } catch (e) {} } }
    F.off(stopAmb);
    return { fx: (n, p, arg) => { if (on() && fx[n]) try { pan = p || 0; fx[n](arg); } catch (e) {} pan = 0; }, ambient, stopAmb };
  }

  const HELP = `<p><b>Drag</b> to aim, <b>tap</b> to shoot. The camera focuses on what is under the ring: solid ring, sharp picture.</p>
    <p>The three pictures on top are the shots to get. Each gives a sign first; an arrow at the edge points to one out of view.</p>
    <p>Hit the moment itself for <b>Perfect</b>. Two wishes in one picture count double. Some surprises nobody asked for count even more.</p>
    <p><b>Zoom</b>, a pinch or the wheel brings things closer. Keys: arrows aim, space shoots, Z zooms.</p>`;

  function open() {
    const F = K.panel({
      id: ID, title: '📷 On Camera', game: true, sound: true, size: [900, 700],
      html: `
        <div class="oc-top"><div class="oc-wishes"></div><div class="oc-score"><b data-v="score">0</b><span data-v="sub"></span></div><div class="oc-time"><i></i></div></div>
        <div class="ck-stage oc-stage"><canvas class="ck-hold" role="img" aria-label="Viewfinder"></canvas></div>
        <div class="ck-bar oc-bar">
          <button class="ck-tool" data-act="zoom" aria-label="Zoom">${K.icon('zoomin')}<span data-v="zoom">1×</span></button>
          <button class="oc-shutter" data-act="shoot" aria-label="Shoot"><i></i></button>
          <span class="oc-gap"></span>
        </div>`,
      head: [{ id: 'lv', icon: 'grid', title: 'Events', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Album', icon: 'image', off: !LIB, run: () => album() },
        { label: 'Fair: endless', icon: 'timer', off: !LIB, run: () => fair() },
        { label: 'Today’s event', icon: 'calendar', off: !LIB, run: () => today() },
        { label: 'Start this event again', icon: 'restart', off: !G, run: () => again() }],
      help: HELP, helpTitle: 'How to play',
      layout: () => layout(), pause: () => { held = true; snd.stopAmb(); }, resume: () => { held = false; if (G && G.phase === 'live') { snd.ambient(G.S.amb); Lp.start(); } },
      keys(k) { return keyDown(k); }
    });
    if (!F) return;
    F.root.classList.add('oc-load');
    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { diff: 1, amb: 1 });
    const snd = Sounds(F, P), cv = F.q('.oc-stage canvas'), ctx = cv.getContext('2d'), Lp = F.loop(step, false);
    const wishBox = F.q('.oc-wishes'), scoreEl = F.q('[data-v="score"]'), subEl = F.q('[data-v="sub"]'), timeEl = F.q('.oc-time i');
    let G = null, held = false, lay = null, DPR = 1, keyPan = [0, 0];
    const fingers = new Map(); let pinch = null, tap = null, fling = [0, 0];

    loadAll().then(() => { F.root.classList.remove('oc-load'); begin(Math.max(0, firstOpen())); }, () => { subEl.textContent = 'Did not load. Close and open again while online.'; });

    const EVS = () => LIB.list;
    const day = () => K.dayKey();
    // the first event without a star, as far as is open
    function firstOpen() { const st = D.state, n = unlockedCount(st); for (let i = 0; i < n; i++) if (!(st.done[ORDER[i]] && st.done[ORDER[i]].st > 0)) return i; return Math.min(n, EVS().length) - 1; }

    // ---- an event: built, its three wishes drawn small, the camera where the first one will be
    function begin(i, o) {
      o = o || {};
      i = clamp(i, 0, EVS().length - 1);
      const E = EVS()[i], seed = o.seed != null ? o.seed : (D.state.done[E.id] ? 1 + (Date.now() % 997) : 0), diff = o.mode === 'daily' ? 1 : P.diff;
      const S = build(E, seed, diff);
      const keep = o.fair || null;
      G = { i, E, S, seed, mode: o.mode || 'event', phase: 'live', t: S.t0, ta: 0, hold: 0, cool: 0, kick: 0, blink: 0, streak: keep ? keep.streak : 0,
        cam: { x: S.cam0.x, y: S.cam0.y, z: 1, f: 1 / depthAt(S, S.t0, S.cam0.x, S.cam0.y), ft: 0, lock: false }, best: S.wishes.map(() => 0), dbl: 0, sur: '', shots: [], top: null, score: 0, flies: [], cues: {}, fair: keep };
      F.unsheet(); thumbs(); layout(); hud();
      snd.ambient(S.amb); Lp.start();
      if (!keep) F.coach('Drag to aim, tap to shoot', 'aim', { at: 'top' });
    }
    function again() { if (!G) return; if (G.mode === 'fair') return fair(); begin(G.i, { mode: G.mode, seed: G.mode === 'daily' ? G.seed : 1 + (Date.now() % 997) }); }
    function next() { if (!G) return; const n = Math.min(unlockedCount(D.state), EVS().length); begin(G.i + 1 < n ? G.i + 1 : firstOpen()); }

    // the wishes on top: a small picture of each at its moment
    function thumbs() {
      const S = G.S; wishBox.innerHTML = '';
      S.wishes.forEach((w, i) => {
        const b = K.el('button', { type: 'button', class: 'oc-wish', 'data-i': i, 'aria-label': 'Wish ' + (i + 1) }), c = K.el('canvas');
        b.append(c, K.el('i', { class: 'oc-q' })); wishBox.append(b);
        b.onclick = () => peekWish(i);
      });
      G.thumbs = S.wishes.map(() => null);
      requestAnimationFrame(() => { if (G && G.S === S) drawThumbs(); });
    }
    function drawThumbs() {
      const S = G.S, bs = F.qa('.oc-wish');
      S.wishes.forEach((w, i) => {
        const b = bs[i]; if (!b) return; const c = b.querySelector('canvas'), r = b.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = Math.max(30, Math.round(r.width)), H = Math.max(20, Math.round(r.height)); c.width = W * dpr; c.height = H * dpr;
        const m = S.mo[w.m], a = aim(S, w, m.t), z = clamp(a.z * 1.15, 1, ZMAX * 1.4), fw = Math.max(FW / z, (FH / z) * W / H);
        render(c.getContext('2d'), { k: c.width / fw, L: a.x - fw / 2, T: a.y - fw * H / W / 2, w: c.width, h: c.height }, S, m.t, { anim: m.t });
        G.thumbs[i] = c;
      });
      hud();
    }
    function peekWish(i) { const b = F.qa('.oc-wish')[i]; if (!b) return; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }

    // ---- the camera
    const tolNow = () => tolOf(G.S, G.cam.z), ringR = () => Math.max(14, Math.min(26, lay.vh * 0.075));
    function fixCam() { const c = G.cam, S = G.S, fw = FW / c.z; c.z = clamp(c.z, ZMIN, ZMAX); c.x = clamp(c.x, Math.min(S.W / 2, fw / 2), Math.max(S.W / 2, S.W - fw / 2)); c.y = clamp(c.y, S.cy[0], S.cy[1]); }
    function zoomTo(z) { if (!G) return; G.cam.z = clamp(z, ZMIN, ZMAX); fixCam(); hud(); Lp.start(); }
    function zoomStep() { const z = G.cam.z, i = ZOOMS.findIndex(v => v > z + 0.05); zoomTo(i < 0 ? ZOOMS[0] : ZOOMS[i]); snd.fx('lock'); }
    // a shot: judged at once; the picture flies off with its stamp, the points fly to the score
    function shoot(at) {
      if (!G || G.phase !== 'live' || G.cool > 0 || F.busy) return;
      const S = G.S, c = G.cam, sh = { t: Math.round((at != null ? at : G.t) * 1000) / 1000, x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10, z: Math.round(c.z * 1000) / 1000, f: Math.round(c.f * 10000) / 10000 };
      const j = judge(S, sh), before = G.score;
      j.ws.forEach((x, i) => { if (x.q > G.best[i]) G.best[i] = x.q; });
      if (j.n >= 2) G.dbl = Math.max(G.dbl, j.pts / 2);
      if (j.surprise) G.sur = j.surprise;
      G.score = scoreOf(G.best, G.dbl, G.sur);
      const gain = G.score - before, iw = S.wishes.findIndex(w => w.key === 'want'), rank = (iw >= 0 ? j.ws[iw].q * 1000 : 0) + j.pts + (j.surprise ? 400 : 0);
      if (!G.top || rank > G.top.rank) G.top = { sh, j, rank };
      G.shots.push(sh); G.last = j; G.cool = 0.16; G.kick = 1; G.blink = 1;
      // the picture: what was in the frame, at once
      const l = lay, pw = Math.round(l.vw * 0.5 * DPR), ph = Math.round(l.vh * 0.5 * DPR), img = document.createElement('canvas'); img.width = pw; img.height = ph;
      const kp = pw / (FW / c.z);
      render(img.getContext('2d'), { k: kp, L: c.x - pw / 2 / kp, T: c.y - ph / 2 / kp, w: pw, h: ph }, S, G.t, { dof: { f: c.f, tol: tolNow() }, anim: G.t });
      const word = j.best ? QN[j.best] + (j.n >= 2 ? ' ×2' : '') : STAMP[j.why] || 'Missed';
      G.flies.push({ img, t0: performance.now(), word, good: j.best, sur: !!j.surprise });
      if (G.flies.length > 4) G.flies.shift();
      snd.fx('shutter');
      if (j.best) { G.streak++; snd.fx(j.best === 3 ? 'perfect' : 'good', 0, G.streak); if (j.best === 3 && !K.still()) G.hold = 0.07; F.coach.done(); }
      else { G.streak = 0; F.later(() => snd.fx('miss'), 90); }
      if (gain > 0) points('+' + K.num(gain), j.best === 3);
      j.ws.forEach((x, i) => { if (x.q) { const b = F.qa('.oc-wish')[i]; if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } } });
      if (G.mode === 'fair') { const add = j.ws.reduce((a, x, i) => a + (x.q && !G.paid[i] ? [0, 4, 6, 8][x.q] : 0), 0); j.ws.forEach((x, i) => { if (x.q) G.paid[i] = 1; }); if (add) { G.fair.left += add * S.D.fair; points('+' + Math.round(add * S.D.fair) + ' s', false, true); } }
      F.say(word); hud(); Lp.start();
      if (G.best.every(q => q === 3)) F.later(() => { if (G && G.phase === 'live' && G.best.every(q => q === 3)) end(); }, 900);
    }
    function points(text, big, time) {
      const n = K.el('div', { class: 'oc-pts' + (big ? ' big' : '') + (time ? ' time' : '') }, text), R = F.root.getBoundingClientRect(), l = lay, st = F.q('.oc-stage').getBoundingClientRect();
      const from = [st.left - R.left + l.vx + l.vw / 2, st.top - R.top + l.vy + l.vh * 0.42], to = scoreEl.getBoundingClientRect();
      F.root.append(n); n.style.left = from[0] + 'px'; n.style.top = from[1] + 'px';
      const tx = to.left - R.left + to.width / 2 - from[0], ty = to.top - R.top + to.height / 2 - from[1];
      F.tween(650, k => { const a = Math.min(1, k * 1.6), b = Math.max(0, (k - 0.35) / 0.65); n.style.transform = 'translate(-50%,-50%) translate(' + tx * b + 'px,' + (ty * b - 26 * a * (1 - b)) + 'px) scale(' + (1.25 - 0.5 * b) + ')'; n.style.opacity = String(1 - Math.max(0, (k - 0.85) / 0.15)); }, () => { n.remove(); scoreEl.classList.remove('bump'); void scoreEl.offsetWidth; scoreEl.classList.add('bump'); });
    }

    // ---- fingers on the scene: drag aims (and flings), a tap shoots, two fingers zoom
    K.drag(cv, {
      many: true,
      down(p) {
        if (!G || F.busy) return false;
        fingers.set(p.id, p); fling = [0, 0];
        if (fingers.size === 1) tap = { t: G.t, at: performance.now() };
        else { tap = null; const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: G.cam.z }; }
        if (F.soundOn) { try { K.audio(); } catch (e) {} } return true;
      },
      move(p) {
        if (!G) return; const f = fingers.get(p.id); if (!f) return;
        if (fingers.size >= 2 && pinch) { const [a, b] = [...fingers.values()]; zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); return; }
        const kv = lay.vw / (FW / G.cam.z), lx = f.lx == null ? p.x0 : f.lx, ly = f.ly == null ? p.y0 : f.ly;
        G.cam.x -= (p.x - lx) / kv; G.cam.y -= (p.y - ly) / kv; f.lx = p.x; f.ly = p.y; fixCam(); Lp.start();
      },
      up(p) {
        fingers.delete(p.id);
        if (fingers.size < 2) pinch = null;
        if (!G) return;
        if (!p.moved && !p.lost && tap && performance.now() - tap.at < 450 && !fingers.size) shoot(tap.t);
        else if (p.moved && !fingers.size && !K.still()) { const kv = lay.vw / (FW / G.cam.z); fling = [-p.vx / kv, -p.vy / kv]; }
        if (!fingers.size) tap = null;
      }
    });
    cv.addEventListener('wheel', e => { if (!G) return; e.preventDefault(); zoomTo(G.cam.z * Math.pow(1.0018, -e.deltaY)); }, { passive: false });
    F.acts({ shoot: () => shoot(), zoom: () => zoomStep() });
    function keyDown(k) {
      if (!G) return false;
      const step = 70 / G.cam.z;
      if (k === ' ' || k === 'Enter') { shoot(); return true; }
      if (k === 'ArrowLeft') { G.cam.x -= step; } else if (k === 'ArrowRight') { G.cam.x += step; } else if (k === 'ArrowUp') { G.cam.y -= step; } else if (k === 'ArrowDown') { G.cam.y += step; }
      else if (k === 'z' || k === '+' || k === '=') { zoomStep(); return true; } else if (k === '-' || k === 'x') { zoomTo(G.cam.z / 1.6); return true; }
      else if (k === 'r') { again(); return true; } else if (k === 'n' && G.phase === 'over') { next(); return true; }
      else return false;
      fixCam(); Lp.start(); return true;
    }

    // ---- time: fast while nothing is coming, slow when a moment is close and in view
    function inView(S, w, t) {
      const A = S.byId[w.in[0]]; if (!A) return false; const s = state(S, A, t); if (!s.on) return false;
      const b = boxOf(S, A, s, t), c = G.cam, fw = FW / c.z / 2, fh = FH / c.z / 2, x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2;
      return Math.abs(x - c.x) < fw && Math.abs(y - c.y) < fh;
    }
    function rate() {
      const S = G.S, t = G.t; let live = false, near = false;
      S.wishes.forEach((w, i) => {
        const m = S.mo[w.m], hw = (m.w || 0.6) / 2 * S.D.win, c = m.cue != null ? m.cue : m.t - 1.5;
        if (t > c - 0.7 && t < m.t + hw + 0.4) live = true;
        if (G.best[i] < 3 && Math.abs(t - m.t) < hw + 0.12 && inView(S, w, t)) near = true;
      });
      return near && !K.still() ? S.D.slow : live ? 1 : S.D.warp;
    }
    function step(dt) {
      if (!G || !lay) { Lp.stop(); return; }
      const S = G.S, now = performance.now();
      G.ta += dt;
      if (G.phase === 'live' && !held) {
        if (G.hold > 0) G.hold -= dt; else G.t += dt * rate();
        G.cool = Math.max(0, G.cool - dt);
        // the autofocus: what is under the ring gets sharp within a third of a second
        const c = G.cam, ft = 1 / depthAt(S, G.t, c.x, c.y, ringR() / (lay.vw / (FW / c.z))), tol = tolNow(), was = c.lock;
        c.ft = ft; c.f += (ft - c.f) * Math.min(1, dt * 11 * S.D.af); if (Math.abs(ft - c.f) < tol * 0.05) c.f = ft;
        c.lock = Math.abs(ft - c.f) < tol * 0.4;
        if (c.lock && !was) snd.fx('lock');
        if (fling[0] || fling[1]) { c.x += fling[0] * dt; c.y += fling[1] * dt; fling = fling.map(v => (Math.abs(v) < 8 ? 0 : v * Math.pow(0.02, dt))); fixCam(); }
        cues();
        if (G.mode === 'fair') { G.fair.left -= dt; if (G.fair.left <= 0) { G.fair.left = 0; end(); } }
        if (G.phase === 'live' && G.t >= S.t1) { if (G.mode === 'fair') nextFair(); else end(); }
      }
      G.kick = Math.max(0, G.kick - dt * 7); G.blink = Math.max(0, G.blink - dt * 9);
      G.flies = G.flies.filter(f => now - f.t0 < 1500);
      draw(); if (G.phase === 'live' && (G.ta * 4 | 0) !== G.lastHud) { G.lastHud = G.ta * 4 | 0; hud(); }
      if (!(G.phase === 'live' || G.flies.length > 0 || G.kick > 0 || G.blink > 0)) Lp.stop();
    }
    // each wish gives its sign once: a sound from its side; a moment's own sound when it comes
    function cues() {
      const S = G.S, t = G.t, c = G.cam;
      S.wishes.forEach((w, i) => {
        const m = S.mo[w.m], k = 'c' + i, k2 = 's' + i, A = S.byId[(m.who || w.in)[0]] || S.byId[w.in[0]];
        const side = A ? clamp((state(S, A, t).x - c.x) / (FW / c.z), -1, 1) : 0;
        if (m.cue != null && t >= m.cue && !G.cues[k]) { G.cues[k] = 1; snd.fx(m.csnd || 'ooh', side * 0.8); }
        if (t >= m.t && !G.cues[k2]) { G.cues[k2] = 1; if (m.snd) snd.fx(m.snd, side * 0.6); }
      });
    }
    function end() {
      if (!G || G.phase !== 'live') return;
      G.phase = 'over'; snd.stopAmb(); hud();
      const g = G;
      F.later(() => { if (G === g) result(); }, K.still() ? 0 : 420);
    }

    // ---- Fair: events back to back against a clock that every caught wish winds up again
    function fair() {
      if (!LIB) return;
      const pool = EVS().map((E, i) => i), r = K.rng('fair' + Date.now());
      const f = { left: 30 * DIFF[P.diff].fair, total: 0, n: 0, streak: 0, order: r.shuffle(pool), at: 0 };
      begin(f.order[0], { mode: 'fair', fair: f, seed: 1 + r.int(900) }); G.paid = {};
      F.coach('Every wish caught adds time', 'fair', { at: 'top' });
    }
    function nextFair() {
      const f = G.fair; f.total += G.score; f.n += G.best.filter(q => q).length; f.streak = G.streak; f.at = (f.at + 1) % f.order.length;
      snd.fx('page'); begin(f.order[f.at], { mode: 'fair', fair: f, seed: 1 + (Date.now() % 900) }); G.paid = {};
    }
    // ---- today's event: the same for everybody that day
    function today() { if (!LIB) return; const n = K.dayNo(day()), list = EVS(); begin(3 + (n * 7919) % (list.length - 3), { mode: 'daily', seed: 1 + (n % 997) }); }

    // ---- the end: the best picture on a front page with the headline it deserves
    function result() {
      const S = G.S, E = G.E, st = starsOf(S, G.best), sc = G.score;
      let title, rows = [], btns = [], newBest = false;
      if (G.mode === 'fair') {
        const f = G.fair; f.total += sc; f.n += G.best.filter(q => q).length;
        newBest = f.total > D.state.fair; if (newBest) { D.state.fair = f.total; D.save(); }
        title = 'Fair is over'; rows = [['Wishes', String(f.n)], ['Score', K.num(f.total), newBest], ['Best', K.num(D.state.fair)]];
        btns = [{ label: 'Events', icon: 'grid', run: () => { F.later(() => levels(), 0); } }, { label: 'Again', icon: 'restart', go: true, run: () => { F.later(fair, 0); } }];
      } else if (G.mode === 'daily') {
        const k = day(), old = D.state.daily[k] || 0; newBest = sc > old; if (newBest) { D.state.daily[k] = sc; D.save(); }
        K.daily(ID, K.num(Math.max(sc, old)), st ? undefined : { failed: true });
        title = 'Today'; rows = [['Score', K.num(sc), newBest && old > 0], ['Best today', K.num(Math.max(sc, old))]];
        btns = [{ label: 'Again', icon: 'restart', run: () => { F.later(again, 0); } }, { label: 'Events', icon: 'grid', go: true, run: () => { F.later(() => begin(firstOpen()), 0); } }];
      } else {
        const rec = D.state.done[E.id], better = !rec || st > rec.st || (st === rec.st && sc > rec.sc);
        newBest = !!rec && sc > rec.sc;
        if (better || !rec) D.state.done[E.id] = { st: Math.max(st, rec ? rec.st : 0), sc: Math.max(sc, rec ? rec.sc : 0), seed: G.seed, diff: S.diff, shot: G.top ? G.top.sh : (rec && rec.shot) || null, when: Date.now() };
        else if (sc > rec.sc) rec.sc = sc;
        D.state.u = Date.now(); D.save();
        title = E.title; rows = [['Score', K.num(sc), newBest], ['Best', K.num(Math.max(sc, rec ? rec.sc : 0))]];
        const last = G.i + 1 >= EVS().length;
        btns = st ? [{ label: 'Again', icon: 'restart', run: () => { F.later(again, 0); } }, { label: last ? 'Fair' : 'Next', icon: 'next', go: true, run: () => { F.later(last ? fair : next, 0); } }]
          : [{ label: 'Events', icon: 'grid', run: () => { F.later(levels, 0); } }, { label: 'Again', icon: 'restart', go: true, run: () => { F.later(again, 0); } }];
      }
      const sh = G.top ? G.top.sh : { t: G.t, x: G.cam.x, y: G.cam.y, z: G.cam.z, f: G.cam.f }, j = G.top ? G.top.j : judge(S, sh), hd = headline(S, j);
      const wide = F.w > F.h * 1.15 && F.h < 520, pw = Math.round(wide ? clamp((F.h - 196) / 1.12, 120, 250) : clamp(Math.min(F.w - 56, (F.h - 260) / 1.12), 160, 300));
      const html = '<div class="oc-end' + (wide ? ' side' : '') + '"><canvas class="oc-page" role="img" aria-label="' + K.esc(hd.head) + '"></canvas><div class="oc-end-r">' + (G.mode === 'event' || G.mode === 'daily' ? K.stars(st) : '') +
        '<div class="ck-stats">' + rows.map(x => '<div class="ck-stat"><span class="ck-k">' + K.esc(x[0]) + '</span><b class="ck-v">' + K.esc(x[1]) + (x[2] ? '<em>new best</em>' : '') + '</b></div>').join('') + '</div></div></div>';
      const s = F.result({ title, html, buttons: btns, party: st === 3 && G.mode === 'event', cls: 'oc-res' });
      const c = s.q('.oc-page'); if (c) frontPage(c, { S, sh, hd, date: dateOf() }, pw);
      snd.fx('page');
    }
    const dateOf = () => { const d = new Date(); return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };

    // ---- the events: numbers and stars; Fair and Today on top
    function levels() {
      if (!LIB) return;
      const st = D.state, n = unlockedCount(st), cells = EVS().map((E, i) => { const r = st.done[E.id], lock = i >= n; return '<button type="button" class="ck-cell oc-cell' + (r && r.st ? ' done' : '') + '"' + (lock ? ' disabled' : '') + (G && G.mode === 'event' && G.i === i ? ' aria-current="true"' : '') + ' data-i="' + i + '" aria-label="' + K.esc((i + 1) + ', ' + E.title + (r ? ', ' + r.st + ' stars' : '')) + '"><b>' + (i + 1) + '</b>' + (lock ? K.icon('lock') : '<span class="oc-st">' + [1, 2, 3].map(k => '<i class="' + (r && r.st >= k ? 'on' : '') + '"></i>').join('') + '</span>') + '</button>'; }).join('');
      const total = Object.values(st.done).reduce((a, r) => a + r.st, 0);
      const s = F.sheet({ title: 'Events · ' + total + ' of ' + EVS().length * 3 + ' stars', full: true, html:
        '<div class="ck-btns oc-modes"><button type="button" class="ck-b" data-m="fair">' + K.icon('timer') + '<span>Fair' + (st.fair ? ' · ' + K.num(st.fair) : '') + '</span></button><button type="button" class="ck-b" data-m="today">' + K.icon('calendar') + '<span>Today' + (st.daily[day()] ? ' · ' + K.num(st.daily[day()]) : '') + '</span></button><button type="button" class="ck-b" data-m="album">' + K.icon('image') + '<span>Album</span></button></div>' +
        '<div class="ck-cells oc-cells">' + cells + '</div>' });
      s.qa('.oc-cell').forEach(b => { b.onclick = () => { s.close(); begin(+b.dataset.i); }; });
      s.q('[data-m="fair"]').onclick = () => { s.close(); fair(); };
      s.q('[data-m="today"]').onclick = () => { s.close(); today(); };
      s.q('[data-m="album"]').onclick = () => { s.close(); album(); };
    }
    // ---- the album: every front page, drawn again from its numbers
    function album() {
      if (!LIB) return;
      const st = D.state, list = EVS().filter(E => st.done[E.id] && st.done[E.id].st > 0 && st.done[E.id].shot);
      const s = F.sheet({ title: 'Album', full: true, html: list.length ? '<div class="oc-album">' + list.map((E, k) => '<button type="button" class="oc-pg" data-k="' + k + '" aria-label="' + K.esc(E.title) + '"><canvas></canvas></button>').join('') + '</div>' : '<div class="ck-empty">Your front pages will be here.</div>' });
      const pages = s.qa('.oc-pg'), w = Math.floor(Math.min(220, ((s.body.clientWidth || F.w) - 40) / 2));
      const one = k => { if (!s.open || k >= list.length) return; const E = list[k], r = st.done[E.id], S = build(E, r.seed, r.diff), j = judge(S, r.shot); frontPage(pages[k].querySelector('canvas'), { S, sh: r.shot, hd: headline(S, j), date: new Date(r.when || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) }, w); F.later(() => one(k + 1), 16); };
      one(0);
      pages.forEach((b, k) => { b.onclick = () => { const E = list[k], r = st.done[E.id], S = build(E, r.seed, r.diff), j = judge(S, r.shot), big = Math.round(clamp(Math.min(F.w - 48, (F.h - 140) / 1.12), 160, 420)); const v = F.sheet({ title: E.title, mid: true, html: '<canvas class="oc-page"></canvas>' }); frontPage(v.q('canvas'), { S, sh: r.shot, hd: headline(S, j), date: new Date(r.when || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) }, big); }; });
    }
    // ---- settings
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="ck-field"><span class="ck-k">Difficulty</span><div data-x="diff"></div></div><div class="ck-fields oc-set"><div data-x="amb"></div><button type="button" class="ck-b no" data-x="wipe">' + K.icon('trash') + '<span>Start over</span></button></div>' });
      s.q('[data-x="diff"]').append(K.seg({ options: DIFF.map((d, i) => [i, d.name]), value: P.diff, onChange: v => { P.set('diff', +v); } }));
      s.q('[data-x="amb"]').append(K.toggle({ label: 'Crowd sound', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); if (v && G && G.phase === 'live') snd.ambient(G.S.amb); else snd.stopAmb(); } }));
      s.q('[data-x="wipe"]').onclick = () => F.confirm({ title: 'Start over?', text: 'All stars, scores and front pages go.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); s.close(); begin(0); });
    }

    // ---- the bar on top: the wishes and how they stand, the score, the time
    function hud() {
      if (!G) return;
      const S = G.S, t = G.t, bs = F.qa('.oc-wish');
      S.wishes.forEach((w, i) => {
        const b = bs[i]; if (!b) return; const m = S.mo[w.m], hw = (m.w || 0.6) / 2 * S.D.win, q = G.best[i], c = m.cue != null ? m.cue : m.t - 1.5;
        b.classList.toggle('live', G.phase === 'live' && t >= c && t <= m.t + hw && q < 1);
        b.classList.toggle('gone', !q && (t > m.t + hw || G.phase === 'over'));
        b.classList.toggle('got', q > 0);
        b.querySelector('.oc-q').innerHTML = q ? [1, 2, 3].map(k => '<i class="' + (q >= k ? 'on' : '') + '"></i>').join('') : '';
        b.setAttribute('aria-label', 'Wish ' + (i + 1) + (q ? ': ' + QN[q] : ''));
      });
      if (G.mode === 'fair') { scoreEl.textContent = String(Math.ceil(G.fair.left)); subEl.textContent = 's'; }
      else { scoreEl.textContent = K.num(G.score); const r = D.state.done[G.E.id]; subEl.textContent = G.mode === 'daily' ? 'today' : r && r.sc ? 'best ' + K.num(r.sc) : ''; }
      F.q('.oc-score').classList.toggle('low', G.mode === 'fair' && G.fair.left < 6);
      timeEl.style.width = (G.mode === 'fair' ? clamp(G.fair.left / 40, 0, 1) : clamp((t - S.t0) / (S.t1 - S.t0), 0, 1)) * 100 + '%';
      F.q('[data-v="zoom"]').textContent = (Math.round(G.cam.z * 10) / 10) + '×';
    }

    // ---- where things are: the frame as large as the room allows, the scene all around it
    function layout() {
      const st = F.q('.oc-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      DPR = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const pad = w < 420 ? 8 : 16;
      let vw = Math.min(w - pad * 2, (h - pad * 2) * 1.5); vw = Math.max(120, Math.min(vw, 820)); const vh = vw / 1.5;
      lay = { w, h, vw, vh, vx: (w - vw) / 2, vy: Math.max(pad, (h - vh) * 0.42) };
      if (G && G.thumbs) requestAnimationFrame(() => { if (G) drawThumbs(); });
      draw();
    }

    // ---- the picture: the scene, dim outside the frame lines; the ring; signs at the edges; shots flying off
    function draw() {
      if (!G || !lay || !LIB) return;
      const S = G.S, c = G.cam, l = lay, g = ctx, kv = l.vw / (FW / c.z), sx = G.kick ? (Math.sin(G.ta * 90) * 2.5 * G.kick) : 0;
      const cx = l.vx + l.vw / 2 + sx, cy = l.vy + l.vh / 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      render(g, { k: kv * DPR, L: c.x - cx / kv, T: c.y - cy / kv, w: cv.width, h: cv.height }, S, G.t, { dof: { f: c.f, tol: tolNow() }, anim: G.t });
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      // outside the frame: dim
      g.fillStyle = 'rgba(6,8,12,.52)'; const x0 = l.vx + sx, y0 = l.vy, x1 = x0 + l.vw, y1 = y0 + l.vh;
      g.fillRect(0, 0, l.w, y0); g.fillRect(0, y1, l.w, l.h - y1); g.fillRect(0, y0, x0, l.vh); g.fillRect(x1, y0, l.w - x1, l.vh);
      // frame lines
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; const q = Math.min(26, l.vw * 0.06);
      [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(p => { g.beginPath(); g.moveTo(p[0] + p[2] * q, p[1]); g.lineTo(p[0], p[1]); g.lineTo(p[0], p[1] + p[3] * q); g.stroke(); });
      // the ring: hollow while it hunts, solid when what is under it is sharp
      const rr = ringR();
      g.lineWidth = c.lock ? 3 : 1.5; g.strokeStyle = c.lock ? '#ffd166' : 'rgba(255,255,255,.8)';
      g.beginPath(); if (c.lock) g.arc(cx, cy, rr, 0, 6.2832); else { for (let a = 0; a < 4; a++) { const a0 = a * Math.PI / 2 + G.ta * 3; g.moveTo(cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr); g.arc(cx, cy, rr, a0, a0 + 0.9); } } g.stroke();
      if (c.lock) { g.fillStyle = '#ffd166'; g.beginPath(); g.arc(cx, cy, 2.5, 0, 6.2832); g.fill(); }
      if (G.phase === 'live') signs(g, kv, cx, cy);
      if (G.blink > 0) { g.fillStyle = 'rgba(255,255,255,' + (G.blink * 0.85) + ')'; g.fillRect(x0, y0, l.vw, l.vh); }
      flies(g);
      if (G.phase === 'over') { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, l.w, l.h); }
    }
    // a wish about to happen out of view: its little picture at the edge, pointing the way
    function signs(g, kv, cx, cy) {
      const S = G.S, t = G.t, l = lay;
      S.wishes.forEach((w, i) => {
        if (G.best[i] > 0) return;
        const m = S.mo[w.m], hw = (m.w || 0.6) / 2 * S.D.win, c0 = m.cue != null ? m.cue : m.t - 1.5;
        if (t < c0 || t > m.t + hw) return;
        const a = aimCache(S, w, i, t); if (!a) return;
        const px = cx + (a.x - G.cam.x) * kv, py = cy + (a.y - G.cam.y) * kv;
        if (px > l.vx && px < l.vx + l.vw && py > l.vy && py < l.vy + l.vh) return;
        const ang = Math.atan2(py - cy, px - cx), r = 22, pulse = 1 + 0.08 * Math.sin(G.ta * 12);
        const ex = clamp(px, r + 6, l.w - r - 6), ey = clamp(py, r + 6, l.h - r - 6);
        g.save(); g.translate(ex, ey);
        g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(Math.cos(ang) * (r + 12), Math.sin(ang) * (r + 12)); g.lineTo(Math.cos(ang + 0.5) * r, Math.sin(ang + 0.5) * r); g.lineTo(Math.cos(ang - 0.5) * r, Math.sin(ang - 0.5) * r); g.closePath(); g.fill();
        g.scale(pulse, pulse); g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fillStyle = '#ffd166'; g.fill(); g.save(); g.beginPath(); g.arc(0, 0, r - 3, 0, 6.2832); g.clip();
        const th = G.thumbs && G.thumbs[i]; if (th) { const hh = (r - 3) * 2, ww = hh * th.width / th.height; g.drawImage(th, -ww / 2, -hh / 2, ww, hh); } g.restore();
        g.restore();
      });
    }
    function aimCache(S, w, i, t) { const k = Math.round(t * 20); G.ac = G.ac || {}; const o = G.ac[i]; if (o && o.k === k) return o.a; const a = aim(S, w, t); G.ac[i] = { k, a }; return a; }
    // the shots: a white blink, then the picture shrinks below the frame with its stamp and goes
    function flies(g) {
      const l = lay, now = performance.now(), room = l.h - (l.vy + l.vh), below = room > l.vh * 0.38 + 16;
      G.flies.forEach((f, n) => {
        const u = (now - f.t0) / 1000, k = ease(clamp(u / 0.22, 0, 1)), sc = 1 - k * (below ? 0.62 : 0.66), w = l.vw * sc, h = l.vh * sc;
        const tx = l.vx + (below ? l.vw * 0.2 : l.vw * 0.17) + (G.flies.length - 1 - n) * -8, ty = below ? l.vy + l.vh + room / 2 : l.vy + l.vh - l.vh * 0.17;
        const x = l.vx + l.vw / 2 + (tx - l.vx - l.vw / 2) * k, y = l.vy + l.vh / 2 + (ty - l.vy - l.vh / 2) * k, a = u > 1.15 ? Math.max(0, 1 - (u - 1.15) / 0.3) : 1;
        if (a <= 0) return;
        g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(-0.06 * k);
        g.fillStyle = '#f6f2e8'; g.fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
        g.drawImage(f.img, -w / 2, -h / 2, w, h);
        if (u > 0.12) {
          const s2 = 1 + Math.max(0, 0.6 - (u - 0.12) * 5), fs = Math.max(13, Math.min(22, w * 0.13));
          g.rotate(-0.12); g.scale(s2, s2); g.font = '900 ' + fs + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          const tw = g.measureText(f.word.toUpperCase()).width + 14, col = f.good === 3 ? '#e0a10b' : f.good ? '#2f9e5a' : '#c4352a';
          g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(-tw / 2, -fs * 0.75, tw, fs * 1.5); g.strokeStyle = col; g.lineWidth = 2.5; g.strokeRect(-tw / 2, -fs * 0.75, tw, fs * 1.5);
          g.fillStyle = col; g.fillText(f.word.toUpperCase(), 0, 1);
          if (f.sur) { g.fillStyle = '#7a3fb5'; g.font = '900 ' + Math.round(fs * 0.8) + 'px system-ui, sans-serif'; g.fillText('SURPRISE!', 0, fs * 1.45); }
        }
        g.restore();
      });
    }
    F.onTheme(() => draw());

    F.peek = () => ({ G, lay, D: D.state, P, begin, shoot, end, fair, today, levels, album, settings, lib: () => !!LIB, list: () => LIB && LIB.list.map(E => E.id),
      robot: i => robot(G.S, i), screen: (wx, wy) => { const kv = lay.vw / (FW / G.cam.z), r = cv.getBoundingClientRect(); return [r.left + lay.vx + lay.vw / 2 + (wx - G.cam.x) * kv, r.top + lay.vy + lay.vh / 2 + (wy - G.cam.y) * kv]; } });
  }

  Cade.registerWidget({
    name: 'On Camera',
    description: 'Aim a tiny viewfinder at a crowded event and snap the goose biting the mayor before the moment is gone',
    icon: '📷',
    tags: 'game,arcade,photography,camera,snap,timing,newspaper,front page,reflex',
    open
  });
})();
