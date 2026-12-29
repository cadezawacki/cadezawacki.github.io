/* On Camera — a press photographer's career through a tiny viewfinder: pan, zoom, focus, choose the
 * shutter, catch the half second that matters. Every event is a scene that is a pure function of time
 * (and of the flashes you fired), so the desk judges your frames exactly, the album redraws them from a
 * few numbers, and a robot photographer in the test proves every assignment can make the front page.
 * Rules without a page: node txt/widgets/oncamera/oncamera.test.js
 * Data: oncamera-events.js (48 assignments), oncamera-story.js (letters, journal, endings), oncamera-art.js (drawing).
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
  const U = 450, FW = 480, FH = 320;
  const SPEEDS = [15, 30, 60, 125, 250, 500, 1000];
  const LENS = {
    kit: { name: '35–70 zoom', z0: 1, z1: 2.2, n: 3.5, pan: 1, shake: 0 },
    long: { name: '300 long lens', z0: 2.5, z1: 7, n: 5.6, pan: 0.55, shake: 1 },
    wide: { name: '24 wide', z0: 0.62, z1: 1, n: 2.8, pan: 1.15, shake: 0 },
    fast: { name: '180 f/2.8', z0: 3, z1: 4.6, n: 2.8, pan: 0.62, shake: 0.7 }
  };
  const GEAR = {
    long: { name: 'Long lens', say: 'Reach across the field. Shallow focus, slow to swing, shaky at slow speeds.' },
    flash: { name: 'Flash', say: 'Light up to 7 m away and freeze it. People notice.' },
    fast: { name: 'Fast film', say: 'ISO 1600: four stops more light, and grain.' },
    motor: { name: 'Motor drive', say: 'Burst of three frames, no waiting for the wind-on. Eats film.' },
    ladder: { name: 'Stepladder', say: 'Stand above the crowd. Takes two seconds to climb or step down.' },
    body2: { name: 'Second body', say: 'A second camera with the other lens: switch at once, and a second roll.' },
    wide: { name: 'Wide lens', say: 'Everything in, deep focus, a fast aperture. Subjects come out small.' },
    fastlens: { name: '180 f/2.8', say: 'A fast long lens for the dark. Heavy, and the focus is razor thin.' },
    af: { name: 'Autofocus body', say: 'Tap the viewfinder to focus there. It hunts for half a second.' }
  };
  const DIFF = [
    { name: 'Relaxed', speed: 0.85, dof: 1.6, win: 1.4, tips: 1, extra: 4 },
    { name: 'Normal', speed: 1, dof: 1, win: 1, tips: 1, extra: 0 },
    { name: 'Hard', speed: 1.12, dof: 0.72, win: 0.8, tips: 0, extra: -2 }
  ];
  const PAN = 900;                                    // the fastest swing, units per second at zoom 1
  const ease = u => u * u * (3 - 2 * u);
  const clamp = K.clamp;

  // =========================================================================
  // Building an event: the assignment's make(H) gets the helpers and returns its cast and moments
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

  // A scene: the event's definition, made for one run (seed), one difficulty and the flashes fired in it
  function build(E, seed, diff) {
    const H = helpers(E.id, seed | 0), d = E.make(H), D = DIFF[diff == null ? 1 : diff];
    const S = Object.assign({ W: 1800, hc: 1.6, len: 50, lv: 14, iso: 0, frames: 12, cy: [-160, 200], start: { x: 900, y: 0, z: 1, f: 0.1 }, set: [], cast: [], moments: [], haze: 0.25, sky: 'day', lens: ['kit'], gear: [] }, d);
    S.id = E.id; S.seed = seed | 0; S.diff = diff == null ? 1 : diff; S.D = D; S.E = E; S.fl = [];
    S.frames = Math.max(6, S.frames + D.extra);
    S.byId = {}; S.cast.forEach(A => { S.byId[A.id] = A; A.p.sort((a, b) => a[0] - b[0]); A.a.sort((a, b) => a[0] - b[0]); A.f.sort((a, b) => a[0] - b[0]); });
    S.mo = {}; S.moments.forEach(m => { S.mo[m.id] = m; });
    S.order = S.cast.slice();                                         // drawn far to near; sorted again each frame
    return S;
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
    plate: { w: 0.45, h: 0.05 }, crate: { w: 1.4, h: 1.1 }, chess: { w: 1.2, h: 0.85 }, cup: { w: 0.45, h: 0.6 }, lantern: { w: 0.5, h: 0.7 }, clock: { w: 1.2, h: 4.4 }, veil: { w: 1.8, h: 4.6 }, kite: { w: 1, h: 1.2 }, sign: { w: 1.1, h: 1.9 },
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
  // Exposure, focus, motion: what a frame with these settings records
  // =========================================================================
  const lvAt = (S, t) => { if (!S.lvT || t == null) return S.lv; const sg = seg(S.lvT, t); return sg[0][1] + (sg[1][1] - sg[0][1]) * sg[2]; };
  function exposure(S, sh) {
    const lens = LENS[sh.L] || LENS.kit, tt = 1 / SPEEDS[sh.s], need = Math.sqrt(tt * Math.pow(2, lvAt(S, sh.t) + (sh.iso || 0)));
    const N = clamp(need, lens.n, 22), ev = need < lens.n ? -2 * Math.log2(lens.n / need) : need > 22 ? 2 * Math.log2(need / 22) : 0;
    return { N, ev, tt, tol: 0.0106 * N / (sh.z * sh.z) * S.D.dof, shake: lens.shake ? 0.2 * tt * sh.z * lens.shake : 0 };
  }
  const FLASH_M = 7;
  function momentAt(S, id, t) {
    const m = S.mo[id]; if (!m) return 0;
    const hw = (m.w || 0.6) / 2 * S.D.win, dt = Math.abs(t - m.t);
    return dt <= hw ? 1 - 0.35 * dt / hw : dt < hw + 1 ? 0.2 : 0;
  }
  const area = b => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
  const cut = (a, b) => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
  const shrink = (b, k) => { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = (b.x1 - b.x0) * k / 2, h = (b.y1 - b.y0) * k / 2; return { x0: cx - w, x1: cx + w, y0: cy - h, y1: cy + h }; };

  // Everything about one frame: per actor where it is, how sharp, how hidden; then the editor's marks
  function look(S, sh) {
    const t = sh.t, fw = FW / sh.z, fh = FH / sh.z, F = { x0: sh.x - fw / 2, y0: sh.y - fh / 2, x1: sh.x + fw / 2, y1: sh.y + fh / 2 }, ex = exposure(S, sh);
    const seen = {}, list = [];
    S.cast.forEach(A => {
      const s = state(S, A, t); if (!s.on) return;
      const b = boxOf(S, A, s, t), a = area(b) || 1e-6, inF = area(cut(b, F)) / a;
      if (inF <= 0 && !(A.id in (S.want ? keyset(S) : {}))) return;
      const lit = sh.fl && s.d <= FLASH_M * Math.pow(2, (sh.iso || 0) / 4);
      const blur = Math.abs(1 / s.d - sh.f) / ex.tol, tt = lit ? Math.min(ex.tt, 1 / 1000) : ex.tt;
      const vx = s.vx - (sh.vx || 0), vy = s.vy - (sh.vy || 0), smear = (Math.hypot(vx, vy) * tt * sh.z / FH + ex.shake) / 0.004;
      const o = { A, s, b, inF, blur, smear, sharp: clamp(1 - (Math.max(blur, smear) - 1) / 2, 0, 1), lit, hidden: 0, headHidden: 0 };
      seen[A.id] = o; list.push(o);
    });
    list.sort((a, b) => b.s.d - a.s.d);
    // how much of each is hidden by what is nearer (boxes, a little smaller than the shapes)
    list.forEach(o => {
      const a = area(o.b) || 1e-6, hb = o.b.hx0 != null ? { x0: o.b.hx0, y0: o.b.hy0, x1: o.b.hx1, y1: o.b.hy1 } : null, ha = hb ? area(hb) : 1;
      let hid = 0, hh = 0;
      list.forEach(n => { if (n === o || n.s.d >= o.s.d - 0.25 || THIN[n.A.k] || n.A.thin || n.A.part === o.A.id || o.A.part === n.A.id) return; const nb = shrink(n.b, PEOPLE[n.A.k] ? 0.78 : 0.92); hid += area(cut(o.b, nb)) / a; if (hb) hh += area(cut(hb, nb)) / ha; });
      o.hidden = clamp(hid, 0, 1); o.headHidden = clamp(hh, 0, 1);
    });
    return { F, ex, seen, list, fw, fh };
  }
  const keyset = S => { if (!S._keys) { S._keys = {}; [S.want, S.scoop, S.clue].forEach(w => w && (w.in || [w.who]).forEach(i => { S._keys[i] = 1; })); } return S._keys; };

  // the editor's marks for one want ({ m, in, face, not }) → { subj, sharp, mom, comp, clear, light, total, met }
  function marks(S, sh, L, want) {
    const ids = want.in || [], got = ids.map(i => L.seen[i]).filter(Boolean), F = L.F, fw = L.fw, fh = L.fh;
    const N = v => clamp(v, 0, 1);
    if (!ids.length) return null;
    const pres = ids.map(i => { const o = L.seen[i]; return o ? N((o.inF - 0.35) / 0.55) * N(1 - Math.max(0, o.hidden - 0.15) * 1.6) : 0; });
    let ux0 = 1e9, uy0 = 1e9, ux1 = -1e9, uy1 = -1e9;
    got.forEach(o => { ux0 = Math.min(ux0, o.b.x0); uy0 = Math.min(uy0, o.b.y0); ux1 = Math.max(ux1, o.b.x1); uy1 = Math.max(uy1, o.b.y1); });
    const uh = got.length ? (Math.min(uy1, F.y1) - Math.max(uy0, F.y0)) / fh : 0, uw = got.length ? (Math.min(ux1, F.x1) - Math.max(ux0, F.x0)) / fw : 0;
    const size = N((Math.max(uh, uw * 0.8) - (want.min || 0.12)) / 0.22 + 0.3);
    const faces = (want.face || []).map(i => { const o = L.seen[i]; if (!o || o.b.hx0 == null) return 0; const f = o.s.face === 'c' ? 1 : o.s.face === 'a' ? 0 : 0.6, inside = o.b.hy0 >= F.y0 - 1 && o.b.hx0 >= F.x0 - 1 && o.b.hx1 <= F.x1 + 1 && o.b.hy1 <= F.y1 + 1 ? 1 : 0; return f * inside * N(1 - o.headHidden * 1.5); });
    const presence = pres.reduce((a, b) => a + b, 0) / ids.length, faceV = faces.length ? faces.reduce((a, b) => a + b, 0) / faces.length : 1;
    const subj = (faces.length ? 0.6 * presence + 0.4 * faceV : presence) * (0.55 + 0.45 * size);
    const sharp = ids.map(i => (L.seen[i] ? L.seen[i].sharp : 0)).reduce((a, b) => Math.min(a, b), 1);
    const mom = want.m ? momentAt(S, want.m, sh.t) : 1;
    // composition: thirds, heads cut, a horizon through the middle, a subject lost in the frame
    let comp = 0;
    if (got.length) {
      const cx = ((ux0 + ux1) / 2 - F.x0) / fw, th = Math.max(0, 1 - Math.min(Math.abs(cx - 1 / 3), Math.abs(cx - 2 / 3)) / 0.16), mid = 0.72 * Math.max(0, 1 - Math.abs(cx - 0.5) / 0.14);
      comp = Math.max(th, mid, 0.25);
      if (got.some(o => PEOPLE[o.A.k] && o.b.hy0 < F.y0 - 0.5 && o.b.hy1 > F.y0)) comp -= 0.45;          // a head cut off at the top
      if (got.some(o => o.b.hx0 != null && (o.b.hx1 > F.x1 + 1 || o.b.hx0 < F.x0 - 1) && o.inF > 0.3)) comp -= 0.25;
      const hy = (0 - F.y0) / fh; if (S.horizon && hy > 0.43 && hy < 0.57) comp -= 0.25;
      if ((uy0 - F.y0) / fh > 0.5 && uh < 0.4) comp -= 0.2;                                                  // a sky full of nothing
      comp = N(comp);
    }
    // clear: nobody in front, nobody the desk did not want
    const bad = (want.not || []).filter(i => { const o = L.seen[i]; return o && o.inF > 0.3 && (o.b.y1 - o.b.y0) / fh > 0.08; });
    const walk = L.list.filter(o => o.A.bl && o.inF > 0.2 && got.some(g => o.s.d < g.s.d && area(cut(o.b, g.b)) > 0));
    let clear = 1 - Math.max(0, ...got.map(o => o.hidden)) * 1.4 - walk.length * 0.5 - bad.length * 0.8;
    clear = N(clear);
    // light: the subjects lit by the flash are right; everything else as the meter says
    const ev = got.length && got.every(o => o.lit) ? 0 : L.ex.ev, aev = Math.abs(ev);
    const light = aev <= 0.7 ? 1 : aev <= 1.5 ? 0.6 : aev <= 2.5 ? 0.25 : 0;
    const total = Math.round(25 * subj + 20 * sharp + 25 * mom + 10 * comp + 10 * clear + 10 * light);
    const met = presence >= 0.7 && sharp >= 0.5 && mom >= 0.5 && !bad.length && faceV >= 0.5 && size > 0.35;
    return { subj, sharp, mom, comp, clear, light, total, met, bad: bad.map(o => o.A.id), walk: walk.length, ev };
  }

  // The desk's verdict on a frame: marks, the story bonus, Dot, and the words a headline can use
  function judge(S, sh) {
    const L = look(S, sh, S.ladder), w = marks(S, sh, L, S.want) || { subj: 0, sharp: 0, mom: 0, comp: 0, clear: 0, light: 0, total: 0, met: false, bad: [] };
    const sc = S.scoop ? marks(S, sh, L, S.scoop) : null, story = !!(sc && sc.mom >= 0.5 && sc.subj >= 0.55 && sc.sharp >= 0.45);
    let total = Math.min(100, w.total + (story ? 10 : 0)), verdict = w.met && total >= 70 ? 'front' : total >= 45 && (w.mom >= 0.5 || w.subj >= 0.6) ? 'inside' : 'spike', why = 'want';
    if (story && sc.total + 10 >= 75 && verdict !== 'front') { verdict = 'front'; why = 'scoop'; total = Math.max(total, Math.min(100, sc.total + 10)); }
    // Dot in the back: in the frame, big enough to tell, not a blur, doing her thing
    let clue = false;
    if (S.clue) { const o = L.seen[S.clue.who]; clue = !!(o && o.inF > 0.8 && (o.b.y1 - o.b.y0) / L.fh > 0.07 && o.blur < 2.6 && o.hidden < 0.5 && (!S.clue.m || momentAt(S, S.clue.m, sh.t) > 0)); }
    const dot = !!(L.seen.dot && L.seen.dot.inF > 0.6 && (L.seen.dot.b.y1 - L.seen.dot.b.y0) / L.fh > 0.05);
    const tok = {};
    Object.keys(L.seen).forEach(i => { const o = L.seen[i]; if (o.inF > 0.5 && o.hidden < 0.6) tok['in:' + i] = 1; if (o.sharp > 0.5) tok['sharp:' + i] = 1; if (o.s.face === 'c' && o.b.hy0 != null && o.headHidden < 0.5) tok['face:' + i] = 1; if (o.hidden > 0.5) tok['block:' + i] = 1; if (o.b.hy0 != null && o.b.hy0 < L.F.y0 && o.b.hy1 > L.F.y0) tok['cut:' + i] = 1; });
    S.moments.forEach(m => { if (momentAt(S, m.id, sh.t) >= 0.5) tok['m:' + m.id] = 1; });
    Object.assign(tok, S.extra || {});
    if (story) tok.scoop = 1; if (clue) tok.clue = 1; if (dot) tok.dot = 1; if (sh.fl) tok.flash = 1; if (w.sharp < 0.4) tok.soft = 1; if (L.ex.ev < -1.5) tok.dark = 1; if (w.bad.length) tok.not = 1; if (w.walk) tok.walk = 1; if (verdict === 'front') tok.front = 1;
    const stars = verdict === 'front' ? (total >= 88 ? 3 : 2) : verdict === 'inside' ? 1 : 0;
    return { marks: w, scoop: sc, story, total, verdict, why, stars, clue, dot, tok, ev: L.ex.ev, N: L.ex.N };
  }
  // the first headline whose words all hold: [['m:save in:keeper !in:ref', 'Headline', 'Caption'] …]
  function headline(S, j) {
    const list = (S.heads || []).concat(S.E.heads || []), ok = c => !c || c.split(' ').every(w => (w[0] === '!' ? !j.tok[w.slice(1)] : !!j.tok[w]));
    const h = list.find(x => ok(x[0])) || ['', S.E.title, S.E.place];
    return { head: h[1], cap: h[2] };
  }

  // =========================================================================
  // The robot photographer: what a perfect frame of the wanted moment would be
  // =========================================================================
  function aim(S, want, t, lensId, off) {
    const lens = LENS[lensId], boxes = want.in.map(i => { const A = S.byId[i]; return A && boxOf(S, A, state(S, A, t), t); }).filter(Boolean);
    if (!boxes.length) return null;
    const u = boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    const w = u.x1 - u.x0, h = u.y1 - u.y0, z = clamp(Math.min(FH * 0.62 / h, FW * 0.8 / w), lens.z0, lens.z1), fw = FW / z, fh = FH / z;
    const cx = (u.x0 + u.x1) / 2, cy = (u.y0 + u.y1) / 2 - fh * 0.04;
    const f = want.in.reduce((a, i) => a + 1 / state(S, S.byId[i], t).d, 0) / want.in.length;
    const v = want.in.map(i => state(S, S.byId[i], t)).reduce((a, s) => [a[0] + s.vx / want.in.length, a[1] + s.vy / want.in.length], [0, 0]);
    const ox = w < fw * 0.5 ? (off || 0) * fw / 6 : 0;
    return { x: clamp(cx + ox, fw / 2, S.W - fw / 2), y: clamp(cy, S.cy[0], S.cy[1]), z, f, vx: v[0], vy: v[1] };
  }
  // → { shot, j } the best frame the robot finds near the wanted moment, with every lens and speed the event allows
  // the same scene seen from the stepladder
  function lift(S) { if (!S._lad) { S._lad = Object.assign({}, S, { hc: S.hc + 1.3, _keys: null, _lad: null }); } S._lad.fl = S.fl; S._lad.allFl = S.allFl; return S._lad; }
  function robot(S, opt) {
    opt = opt || {};
    const want = opt.scoop ? S.scoop : opt.clue ? { m: S.clue.m, in: [S.clue.who] } : S.want, m = S.mo[want.m], lenses = S.lens.concat(S.gear.includes('long') ? ['long'] : []).concat(S.gear.includes('wide') ? ['wide'] : []).concat(S.gear.includes('fastlens') ? ['fast'] : []);
    let best = null;
    const times = m ? (opt.quick ? [m.t, m.t - m.w * 0.3] : [m.t, m.t - m.w * 0.2, m.t + m.w * 0.2, m.t - m.w * 0.4, m.t + m.w * 0.4]) : [S.len / 2];
    const isos = [S.iso].concat(S.gear.includes('fast') ? [4] : []);
    const ups = S.gear.includes('ladder') ? [0, 1] : [0];
    for (const up of ups) for (const t of times) for (const L of lenses) for (const iso of isos) for (const fl of (S.gear.includes('flash') && !S.quiet ? [0, 1] : [0])) for (let s = 0; s < SPEEDS.length; s++) for (const pan of [1, 0]) for (const off of (opt.quick ? [0] : [0, 1, -1])) {
      const sS = up ? lift(S) : S, a = aim(sS, want, t, L, off); if (!a) continue;
      const shot = { t, x: a.x, y: a.y, z: a.z, f: a.f, s, L, iso, fl, vx: pan ? a.vx : 0, vy: 0 };
      if (up) shot.hc = 1;
      sS.fl = fl ? [{ t, x: a.x }] : [];
      const j = judge(sS, shot);
      const v = opt.clue ? (j.clue ? 1000 : 0) + marks(sS, shot, look(sS, shot), want).total : opt.scoop ? (j.story ? 1000 : 0) + j.total : j.total;
      sS.fl = [];
      if (!best || v > best.v) best = { shot, j, v };
    }
    return best;
  }
  // can a photographer standing at the start swing there in time? (seconds needed, seconds there are)
  function reach(S, shot) {
    const st = S.start, dist = Math.hypot(shot.x - st.x, shot.y - st.y), slow = Math.min(...[LENS[shot.L].pan, 1]);
    return { need: dist / (PAN * slow / Math.max(1, (st.z + shot.z) / 2)) + Math.abs(Math.log2(shot.z / st.z)) * 0.6 + 0.5, have: shot.t };
  }

  // =========================================================================
  // What is kept. Rolls are only numbers: the album draws them again.
  // { at: next assignment, done: { id: { st, v (verdict), sc, pick, seed, diff, roll: [shots], fl: [flashes] } }, clues: { id: 1 }, letters: { id: time }, choice, ending }
  // =========================================================================
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);
  function cleanShot(x) {
    if (!x || typeof x !== 'object') return null;
    const o = { t: num(x.t, 0, 600, 0), x: num(x.x, -2000, 20000, 0), y: num(x.y, -2000, 2000, 0), z: num(x.z, 0.3, 10, 1), f: num(x.f, 0, 1, 0.1), s: num(x.s | 0, 0, SPEEDS.length - 1, 3), L: LENS[x.L] ? x.L : 'kit', iso: num(x.iso, 0, 6, 0), fl: x.fl ? 1 : 0, vx: num(x.vx, -5000, 5000, 0), vy: num(x.vy, -5000, 5000, 0) };
    return o;
  }
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: Math.max(0, Math.floor(num(raw.at, 0, 999, 0))), done: {}, clues: {}, letters: {}, seen: {}, choice: typeof raw.choice === 'string' ? raw.choice.slice(0, 12) : '', ending: typeof raw.ending === 'string' ? raw.ending.slice(0, 12) : '', u: num(raw.u, 0, 1e13, 0) };
    Object.keys(raw.done || {}).forEach(id => {
      const d = raw.done[id]; if (!/^[a-z0-9]{2,16}$/.test(id) || !d || typeof d !== 'object') return;
      const roll = (Array.isArray(d.roll) ? d.roll : []).slice(0, 40).map(cleanShot).filter(Boolean);
      o.done[id] = { st: num(d.st | 0, 0, 3, 0), v: ['front', 'inside', 'spike'].includes(d.v) ? d.v : 'spike', sc: num(d.sc, 0, 100, 0), pick: num(d.pick | 0, 0, Math.max(0, roll.length - 1), 0), seed: num(d.seed | 0, 0, 1e6, 0), diff: num(d.diff | 0, 0, 2, 1), roll, fl: (Array.isArray(d.fl) ? d.fl : []).slice(0, 40).map(f => ({ t: num(f && f.t, 0, 600, 0), x: num(f && f.x, -2000, 20000, 0) })), when: num(d.when, 0, 1e13, 0), tk: typeof d.tk === 'string' ? d.tk.split(' ').filter(w => /^(clue|dot|scoop|flash)$/.test(w)).join(' ') : '' };
    });
    ['clues', 'letters', 'seen'].forEach(k => Object.keys(raw[k] || {}).forEach(id => { if (/^[a-z0-9_]{2,24}$/.test(id) && raw[k][id]) o[k][id] = num(raw[k][id], 0, 1e13, 1); }));
    return o;
  }
  function merge(a, b) {
    const o = clean({}), better = (x, y) => (!x ? y : !y ? x : y.st > x.st || (y.st === x.st && (y.sc > x.sc || (y.sc === x.sc && y.when > x.when))) ? y : x);
    o.at = Math.max(a.at, b.at);
    new Set(Object.keys(a.done).concat(Object.keys(b.done))).forEach(id => { o.done[id] = better(a.done[id], b.done[id]); });
    ['clues', 'letters', 'seen'].forEach(k => { o[k] = Object.assign({}, a[k]); Object.keys(b[k]).forEach(id => { o[k][id] = Math.max(o[k][id] || 0, b[k][id]); }); });
    const newer = (a.u || 0) >= (b.u || 0) ? a : b; o.choice = newer.choice || a.choice || b.choice; o.ending = newer.ending || a.ending || b.ending; o.u = Math.max(a.u || 0, b.u || 0);
    return o;
  }

  const Game = { U, FW, FH, SPEEDS, LENS, GEAR, DIFF, PAN, DIMS, helpers, build, state, place, skeleton, angles, boxOf, exposure, lvAt, momentAt, look, marks, judge, headline, aim, robot, reach, lift, clean, merge, cleanShot, sgnOf, PEOPLE };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__OnCameraRules = Game;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('oncamera.css');
  const ID = 'oncamera', BASE = './txt/widgets/oncamera/';
  const FILES = ['oncamera-events.js', 'oncamera-story.js', 'oncamera-art.js'];
  let LIB = null;
  const loadAll = () => (LIB ? Promise.resolve(LIB) : Promise.all(FILES.map(f => K.load(BASE + f))).then(() => (LIB = { EV: window.__OnCameraEvents, ST: window.__OnCameraStory, ART: window.__OnCameraArt })));
  const FMAX = 1 / 1.2;                                   // the nearest focus: 1.2 m
  const speedTxt = s => '1/' + SPEEDS[s];
  const fTxt = N => 'f' + (N >= 10 ? Math.round(N) : (Math.round(N * 10) / 10));
  const dTxt = f => (f < 0.012 ? '∞' : 1 / f >= 10 ? Math.round(1 / f) + ' m' : (Math.round(10 / f) / 10) + ' m');

  // ---- drawing a scene into a context: far to near, with the depth of field as layers of lower resolution
  const layers = [null, null, null, null];
  function layer(n, w, h) { let c = layers[n]; if (!c) c = layers[n] = document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
  let noise = null;
  function grainPattern(g) {
    if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 96; const x = noise.getContext('2d'), d = x.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { const v = NR() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
    return g.createPattern(noise, 'repeat');
  }
  // V: { k: device pixels per unit, L, T (the top left, in units), w, h (device pixels) }; o: { dof: { f, tol }, photo: { tt, vx, vy, flash, ev, iso }, anim }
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
    const ph = o.photo, dof = o.dof;
    let cur = 0, lc = null, flashed = false;
    const lvl = d => { if (!dof) return 0; const b = Math.abs(1 / d - dof.f) / dof.tol; return b < 1.15 ? 0 : b < 2.4 ? 1 : b < 4.5 ? 2 : 3; };
    const flush = () => { if (cur > 0 && lc) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.drawImage(lc, 0, 0, lc.width, lc.height, 0, 0, V.w, V.h); } };
    const X = { S, t, ta, R, k: V.k, low: V.k < 0.9 };
    for (const it of list) {
      if (ph && ph.flash && !flashed && it.d <= ph.flash) { flush(); cur = 0; lc = null; flashed = true; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,' + clamp(0.35 + Math.max(0, -ph.ev) * 0.16, 0.35, 0.85) + ')'; g.fillRect(0, 0, V.w, V.h); }
      const n = lvl(it.d);
      if (n !== cur) { flush(); cur = n; lc = null; if (n) { lc = layer(n, Math.max(2, Math.ceil(V.w / (1 << n))), Math.max(2, Math.ceil(V.h / (1 << n)))); const c = lc.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, lc.width, lc.height); } }
      const c = n ? lc.getContext('2d') : g, k = V.k / (n ? (1 << n) : 1);
      X.k = k; X.low = k < 0.9;
      ART.tintAt(S, it.d);
      // motion in a photograph: the subject smears along its way, the background along the pan
      let sx = 0, sy = 0;
      if (ph) { if (it.A) { const tt = ph.flash && it.d <= ph.flash ? Math.min(ph.tt, 0.001) : ph.tt; sx = (it.s.vx - ph.vx) * tt; sy = (it.s.vy - ph.vy) * tt; } else if (it.d < 5e4) { sx = -ph.vx * ph.tt; sy = -ph.vy * ph.tt; } }
      const copies = ph ? Math.min(7, Math.ceil(Math.hypot(sx, sy) * k / 1.6)) : 1;
      for (let q = 0; q < Math.max(1, copies); q++) {
        const f = copies > 1 ? q / (copies - 1) - 0.5 : 0;
        c.setTransform(k, 0, 0, k, (-R.L + sx * f) * k, (-R.T + sy * f) * k);
        c.globalAlpha = copies > 1 ? Math.min(1, 1.7 / copies) : 1;
        if (it.e) ART.set(c, it.e, X); else ART.actor(c, it.A, it.s, X);
      }
      c.globalAlpha = 1;
    }
    flush();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (S.weather) ART.weather(g, S, V, t);
    if (ph) {
      if (ph.ev < -0.3 && !ph.flash) { g.fillStyle = 'rgba(8,8,12,' + clamp(1 - Math.pow(2, ph.ev * 0.62), 0, 0.93) + ')'; g.fillRect(0, 0, V.w, V.h); }
      if (ph.ev > 0.4) { g.fillStyle = 'rgba(255,252,240,' + clamp(ph.ev * 0.2, 0, 0.75) + ')'; g.fillRect(0, 0, V.w, V.h); }
      g.globalAlpha = clamp(0.07 + (ph.iso || 0) * 0.035 + Math.max(0, -ph.ev) * 0.04, 0, 0.4); g.fillStyle = grainPattern(g); g.save(); g.translate((t * 977) % 96, (t * 613) % 96); g.fillRect(-96, -96, V.w + 192, V.h + 192); g.restore(); g.globalAlpha = 1;
      const v = g.createRadialGradient(V.w / 2, V.h / 2, Math.min(V.w, V.h) * 0.35, V.w / 2, V.h / 2, Math.max(V.w, V.h) * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = v; g.fillRect(0, 0, V.w, V.h);
    }
  }
  // one frame of film, drawn at w × h device pixels
  function photo(S, sh, w, h, into) {
    const c = into || document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), ex = exposure(S, sh), fw = FW / sh.z;
    const k = w / fw, V = { k, L: sh.x - fw / 2, T: sh.y - FH / sh.z / 2, w, h };
    S.fl = S.allFl.filter(f => f.t <= sh.t + 1e-6);
    const lit = sh.fl ? FLASH_M * Math.pow(2, (sh.iso || 0) / 4) : 0;
    render(g, V, S, sh.t, { dof: { f: sh.f, tol: ex.tol }, photo: { tt: ex.tt, vx: sh.vx, vy: sh.vy, flash: lit, ev: ex.ev, iso: sh.iso } });
    if (sh.fl) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, w, h); }
    S.fl = S.allFl.slice();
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

  // ---- the sounds: made here, nothing to load
  function Sounds(F, P) {
    let amb = null, buf = null;
    const on = () => F.soundOn, ac = () => (on() ? K.audio() : null);
    const noiseBuf = a => { if (!buf) { buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.6 + (NR() * 2 - 1) * 0.4; d[i] = b; } } return buf; };
    const env = (a, g, t, att, len, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
    function nz(type, f0, f1, len, peak, q, after) { const a = ac(); if (!a) return; const t = a.currentTime + (after || 0), s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf(a); fl.type = type; fl.Q.value = q || 0.9; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len); env(a, g, t, Math.min(0.02, len / 4), len, peak); s.connect(fl); fl.connect(g); g.connect(a.destination); s.start(t, NR()); s.stop(t + len + 0.05); }
    function tone(type, f0, f1, len, peak, after, vib) { const a = ac(); if (!a) return; const t = a.currentTime + (after || 0), o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.04; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + len); } env(a, g, t, 0.01, len, peak); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + len + 0.05); }
    const fx = {
      shutter() { nz('highpass', 3000, 2400, 0.035, 0.22, 0.7); tone('square', 180, 90, 0.05, 0.06); nz('bandpass', 1800, 900, 0.05, 0.12, 2, 0.045); },
      wind(fast) { if (fast) { nz('bandpass', 2500, 2000, 0.06, 0.05, 3); return; } for (let i = 0; i < 6; i++) nz('bandpass', 2200 + i * 80, 1900, 0.022, 0.07, 4, 0.06 + i * 0.065); },
      flash() { tone('sine', 2400, 5200, 0.25, 0.03); },
      swap() { nz('bandpass', 900, 600, 0.08, 0.08, 2); nz('bandpass', 1300, 1000, 0.06, 0.08, 3, 0.4); },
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
      applause() { for (let i = 0; i < 18; i++) nz('bandpass', 1500 + NR() * 1500, 1200, 0.03, 0.04, 1.2, i * 0.07 + NR() * 0.05); }
    };
    // the background: crowd, wind, rain or the sea, loud as the scene says
    const AMB = { crowd: ['bandpass', 650, 0.6], hall: ['bandpass', 420, 1.2], wind: ['lowpass', 420, 0.5], rain: ['highpass', 1900, 0.5], sea: ['lowpass', 320, 0.6], night: ['lowpass', 260, 0.8], street: ['bandpass', 380, 0.5] };
    function ambient(kind) {
      stopAmb();
      const a = ac(); if (!a || !P.amb || !AMB[kind]) return;
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), k = AMB[kind];
      s.buffer = noiseBuf(a); s.loop = true; f.type = k[0]; f.frequency.value = k[1]; f.Q.value = k[2]; g.gain.value = 0.0001;
      s.connect(f); f.connect(g); g.connect(a.destination); s.start();
      amb = { s, g, a, kind };
    }
    function level(v) { if (amb) try { amb.g.gain.setTargetAtTime(Math.max(0.0001, v * 0.12), amb.a.currentTime, 0.25); } catch (e) {} }
    function stopAmb() { if (amb) { const x = amb; amb = null; try { x.g.gain.setTargetAtTime(0.0001, x.a.currentTime, 0.08); x.s.stop(x.a.currentTime + 0.4); } catch (e) {} } }
    F.off(stopAmb);
    return { fx: n => { if (on() && fx[n]) try { fx[n](); } catch (e) {} }, ambient, level, stopAmb, get amb() { return amb; } };
  }

  const HELP = `<p><b>Aim</b> by dragging the scene. <b>Wide</b> and <b>Tele</b> zoom; the ring under the viewfinder <b>focuses</b>: turn it until the two halves of the circle line up.</p>
    <p>The desk line at the top says what they want. Things give a sign before they happen: a look, a wobble, heads turning. Then it lasts half a second.</p>
    <p><b>Faster shutter</b> freezes motion but opens the lens: less is sharp in front and behind. Slow speeds blur what moves, unless you swing with it.</p>
    <p>The film is short and winding on takes a moment. When the event ends, pick your frame from the contact sheet and send it to the desk.</p>
    <p>Keys: arrows aim, + and − zoom, [ and ] focus, , and . shutter speed, space shoots, F flash, B the bag.</p>`;

  function open() {
    const F = K.panel({
      id: ID, title: '📷 On Camera', game: true, sound: true, size: [980, 720],
      html: `
        <div class="oc-top"><div class="oc-desk"><b data-v="title"></b><span data-v="desk"></span></div>
          <div class="oc-cnt"><span class="ck-k">Time</span><b data-v="clock">0:00</b></div><div class="oc-cnt"><span class="ck-k">Film</span><b data-v="left">0</b></div></div>
        <div class="ck-stage"><canvas class="ck-hold" role="img" aria-label="Viewfinder"></canvas></div>
        <div class="oc-card" hidden><div class="oc-card-t"></div><div class="oc-card-d"></div><div class="oc-card-h" hidden></div><div class="oc-card-r"><div class="oc-card-g"></div><button class="ck-b go" data-act="go">${K.icon('play')}<span>Start</span></button></div></div>
        <div class="ck-bar oc-deck">
          <button class="ck-tool" data-act="speed" aria-label="Shutter speed">${K.icon('timer')}<span data-v="speed">1/250</span></button>
          <button class="ck-tool" data-zoom="-1" aria-label="Zoom out">${K.icon('zoomout')}<span>Wide</span></button>
          <button class="ck-tool" data-zoom="1" aria-label="Zoom in">${K.icon('zoomin')}<span>Tele</span></button>
          <button class="ck-tool" data-act="bag" aria-label="Camera bag">${K.icon('bag')}<span data-v="bag">Bag</span></button>
          <button class="oc-shutter" data-act="shoot" aria-label="Shutter"><i></i></button>
        </div>`,
      head: [{ id: 'album', icon: 'image', title: 'Album', run: () => album() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Assignments', icon: 'list', run: () => career() },
        { label: 'Letters and journal', icon: 'book', run: () => letters() },
        { label: isDaily() ? 'Back to the career' : 'Today’s assignment', icon: 'calendar', off: !LIB || D.state.at < 2, run: () => (isDaily() ? begin(D.state.at) : daily()) },
        { label: 'Finish the roll', icon: 'check', off: !G || G.phase !== 'live', run: () => finish() }],
      help: HELP, helpTitle: 'How to shoot',
      layout: () => layout(), save: () => saveGame(), pause: () => { held = true; snd.stopAmb(); }, resume: () => { held = false; if (G && G.phase !== 'over') { snd.ambient(G.S.amb); L.start(); } },
      back: () => false,
      keys(k) { return keyDown(k); }
    });
    if (!F) return;
    F.root.classList.add('oc-load');
    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { amb: 1, diff: 1, pan: 'drag', hand: 'r', grid: 0, big: 0, game: null, daily: null });
    const snd = Sounds(F, P), C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    const vfc = document.createElement('canvas'), pc = document.createElement('canvas');
    let G = null, held = false, lay = null, idle = 0, zoomDir = 0, zoomT = 0, keyPan = [0, 0], stick = null, blackout = 0, lastTip = '', pFrame = 0;

    loadAll().then(() => { F.root.classList.remove('oc-load'); resumeOrBegin(); }, () => { F.q('[data-v="desk"]').textContent = 'The event did not load. Close and open again while online.'; });

    // ---- an assignment from the list (or today's)
    const EVS = () => LIB.EV.list;
    const isDaily = () => !!(G && G.daily);
    function begin(i, o) {
      o = o || {};
      i = clamp(i, 0, EVS().length - 1);
      const E = EVS()[i], seed = o.seed != null ? o.seed : (D.state.done[E.id] ? 1 + (Date.now() % 997) : 0), diff = P.diff;
      const S = build(E, seed, o.daily ? 1 : diff); S.allFl = [];
      const lens0 = S.lens[0];
      G = { i, E, S, seed, daily: o.daily || '', phase: 'ready', t: 0, ta: 0, shots: [], left: S.frames, wind: 0, swap: 0, climb: 0, ladder: 0, burst: 0, cues: {},
        cam: { x: S.start.x, y: S.start.y, z: clamp(S.start.z, LENS[lens0].z0, LENS[lens0].z1), f: S.start.f, s: 4, L: lens0, fl: 0, iso: S.iso, af: 0 }, vx: 0, vy: 0, px: S.start.x, py: S.start.y };
      if (o.resume) Object.assign(G, o.resume);
      G.S.fl = G.S.allFl = (o.resume && o.resume.fl) || [];
      F.unsheet(); card(); hud(); layout(); snd.stopAmb();
      if (G.phase === 'live') snd.ambient(S.amb);
      L.start(); idle = 0;
    }
    function resumeOrBegin() {
      const g = P.game;
      if (g && g.id) { const i = EVS().findIndex(e => e.id === g.id); if (i >= 0 && (i <= D.state.at || g.daily)) { try { begin(i, { seed: g.seed, daily: g.daily, resume: { phase: g.phase === 'live' ? 'live' : 'ready', t: g.t || 0, shots: (g.shots || []).map(cleanShot).filter(Boolean), left: g.left, cam: Object.assign({}, G ? G.cam : {}, g.cam || {}), fl: (g.fl || []).map(f => ({ t: +f.t || 0, x: +f.x || 0 })), ladder: g.ladder ? 1 : 0 } }); if (G) { G.cam = Object.assign({ x: G.S.start.x, y: 0, z: 1, f: 0.1, s: 4, L: G.S.lens[0], fl: 0, iso: G.S.iso }, g.cam); fixCam(); } return; } catch (e) { console.error(e); } } }
      begin(Math.min(D.state.at, EVS().length - 1));
    }
    function saveGame() {
      if (!G || !LIB) return;
      if (G.phase === 'over') { P.set('game', null); return; }
      P.set('game', { id: G.E.id, seed: G.seed, daily: G.daily, phase: G.phase, t: Math.round(G.t * 100) / 100, left: G.left, shots: G.shots, fl: G.S.allFl, cam: G.cam, ladder: G.ladder });
    }
    function fixCam() { const c = G.cam, l = LENS[c.L], S = G.S, fw = FW / c.z, fh = FH / c.z; c.z = clamp(c.z, l.z0, l.z1); c.x = clamp(c.x, Math.min(S.W / 2, fw / 2), Math.max(S.W / 2, S.W - fw / 2)); c.y = clamp(c.y, S.cy[0], S.cy[1]); c.f = clamp(c.f, 0, FMAX); }

    // the card over the scene before it starts: what, where, which gear
    function card() {
      const c = F.q('.oc-card'), E = G.E, part = LIB.EV.parts[E.part - 1];
      c.hidden = G.phase !== 'ready';
      if (c.hidden) return;
      c.querySelector('.oc-card-t').innerHTML = K.esc(G.daily ? 'Today' : part.paper) + '<b>' + K.esc(E.title) + '</b>';
      c.querySelector('.oc-card-d').textContent = E.brief;
      const hint = c.querySelector('.oc-card-h'); hint.hidden = G.i !== 0 || !!G.daily || !!D.state.done[E.id]; hint.textContent = LIB.ST.firstHint || '';
      const gear = gearList();
      c.querySelector('.oc-card-g').innerHTML = gear.map(x => '<span class="ck-chip">' + K.esc(x) + '</span>').join('') + '<span class="ck-chip">' + K.plural(G.S.frames, 'frame') + '</span>' + (G.S.iso ? '<span class="ck-chip">ISO ' + ISO(G.S.iso) + '</span>' : '');
    }
    const ISO = s => Math.round(100 * Math.pow(2, s));
    function gearList() { const S = G.S; return [LENS[S.lens[0]].name].concat(S.lens.slice(1).map(l => LENS[l].name)).concat(S.gear.map(g => GEAR[g].name)); }
    function go() {
      if (!G || G.phase !== 'ready') return;
      G.phase = 'live'; G.t = 0; F.q('.oc-card').hidden = true; snd.ambient(G.S.amb); snd.fx('bell'); F.coach.done();
      if (G.i === 0 && !G.daily) F.coach('Turn the ring under the viewfinder until the circle lines up', 'focus');
      hud(); L.start();
    }

    // ---- the camera's controls
    function shoot(burstNo) {
      if (!G || G.phase === 'over') return;
      if (G.phase === 'ready') go();
      if (G.left <= 0) { F.flash('Out of film', 900, 0.3); snd.fx('thud'); return; }
      if (G.wind > 0 && !burstNo) { snd.fx('thud'); return; }
      if (G.swap > 0 || G.climb > 0) { F.flash(G.swap > 0 ? 'Changing lens' : 'On the ladder', 700, 0.3); return; }
      const c = G.cam, sh = { t: Math.round(G.t * 1000) / 1000, x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10, z: Math.round(c.z * 1000) / 1000, f: Math.round(c.f * 10000) / 10000, s: c.s, L: c.L, iso: c.iso, fl: c.fl ? 1 : 0, vx: Math.round(G.vx), vy: Math.round(G.vy) };
      if (G.ladder) sh.hc = 1;
      G.shots.push(sh); G.left--;
      if (sh.fl) { G.S.allFl.push({ t: sh.t, x: c.x }); G.S.fl = G.S.allFl; snd.fx('flash'); }
      snd.fx('shutter'); F.buzz(8); blackout = K.still() ? 0 : 0.07;
      const motor = G.S.gear.includes('motor') && G.burst;
      G.wind = motor ? 0.13 : 0.55; F.later(() => snd.fx('wind', motor), 60);
      if (motor && (burstNo || 0) < 2 && G.left > 0) G.burstQ = { n: (burstNo || 0) + 1, at: G.t + 0.13 };
      if (G.i === 0) { F.coach.done(); if (G.shots.length === 1) F.coach('The event ends on its own. Then pick your best frame', 'roll'); }
      hud(); saveGame();
      if (G.left <= 0) F.later(() => { if (G && G.phase === 'live' && G.left <= 0) finish(); }, 1500);
    }
    function setSpeed(s) { G.cam.s = clamp(s, 0, SPEEDS.length - 1); hud(); }
    function zoomBy(f) { G.cam.z *= f; fixCam(); idle = 0; L.start(); }
    function lensTo(id) {
      if (G.cam.L === id) return;
      const two = G.S.gear.includes('body2');
      G.cam.L = id; G.swap = two ? 0.25 : 2.0; G.cam.z = clamp(G.cam.z, LENS[id].z0, LENS[id].z1); fixCam(); snd.fx('swap'); hud();
      if (!two) F.flash('Changing lens…', 1200, 0.3);
    }
    function bag() {
      const S = G.S, c = G.cam, lenses = S.lens.concat(S.gear.includes('long') ? ['long'] : [], S.gear.includes('wide') ? ['wide'] : [], S.gear.includes('fastlens') ? ['fast'] : []);
      const items = lenses.map(l => ({ label: LENS[l].name, icon: 'camera', on: c.L === l, run: () => lensTo(l) }));
      if (S.gear.includes('flash')) items.push('-', { label: 'Flash', icon: 'flash', on: !!c.fl, run: () => { c.fl = c.fl ? 0 : 1; hud(); } });
      if (S.gear.includes('fast')) items.push({ label: 'Fast film (ISO 1600)', icon: 'layers', on: c.iso === 4, off: G.shots.length > 0 && c.iso !== 4, run: () => { if (G.shots.length) { F.flash('Change film between rolls', 1200, 0.3); return; } c.iso = c.iso === 4 ? S.iso : 4; hud(); } });
      if (S.gear.includes('motor')) items.push({ label: 'Motor drive: bursts of 3', icon: 'bolt', on: !!G.burst, run: () => { G.burst = G.burst ? 0 : 1; hud(); } });
      if (S.gear.includes('ladder')) items.push({ label: G.ladder ? 'Step down' : 'Climb the stepladder', icon: 'up', run: () => { G.ladder = G.ladder ? 0 : 1; G.climb = 2; F.flash(G.ladder ? 'Climbing…' : 'Stepping down…', 1300, 0.3); hud(); } });
      F.menu(F.q('[data-act="bag"]'), items);
    }
    F.acts({
      go: () => go(), shoot: () => shoot(), bag: () => bag(),
      speed: b => F.menu(b, SPEEDS.map((v, i) => ({ label: speedTxt(i) + (i === G.cam.s ? '' : ''), on: i === G.cam.s, run: () => setSpeed(i) }))).then(() => {})
    });
    // the zoom buttons: held, they zoom on; a tap is one step
    F.qa('[data-zoom]').forEach(b => {
      F.on(b, 'pointerdown', e => { if (e.button) return; zoomDir = +b.dataset.zoom; zoomT = performance.now(); idle = 0; L.start(); });
      F.on(b, 'pointerup pointercancel pointerleave', () => { if (!zoomDir) return; if (performance.now() - zoomT < 200) zoomBy(Math.pow(1.18, zoomDir)); zoomDir = 0; });
      F.on(b, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoomBy(Math.pow(1.18, +b.dataset.zoom)); } });
    });

    // ---- fingers on the scene: aim (grab or stick), the ring focuses, two fingers pinch
    let lt = null;
    const fingers = new Map();
    const inRing = p => lay && p.y >= lay.ry - 6 && p.y <= lay.ry + lay.rh + 10;
    F.off(K.drag(C.el, {
      many: true,
      down(p) { if (!G) return false; idle = 0; L.start(); p.kind = inRing(p) ? 'ring' : 'aim'; p.cx = G.cam.x; p.cy = G.cam.y; p.cf = G.cam.f; p.lx = p.x; p.ly = p.y; fingers.set(p.id, p);
        const aims = [...fingers.values()].filter(q => q.kind === 'aim'); if (aims.length === 2) { aims.forEach(q => { q.kind = 'pinch'; }); lt = { d: Math.hypot(aims[0].x - aims[1].x, aims[0].y - aims[1].y), z: G.cam.z }; }
        if (p.kind === 'aim' && P.pan === 'stick') stick = { x: p.x, y: p.y, dx: 0, dy: 0, id: p.id };
        if (p.kind === 'ring') F.coach.done();
        return true; },
      move(p) {
        if (!G) return; idle = 0;
        const c = G.cam;
        if (p.kind === 'ring') { const k = ringScale(); c.f = clamp(p.cf + (p.dx) / k, 0, FMAX); return; }
        if (p.kind === 'pinch') { const two = [...fingers.values()].filter(q => q.kind === 'pinch'); if (two.length === 2 && lt) { const d = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y); c.z = lt.z * d / Math.max(20, lt.d); fixCam(); } return; }
        if (P.pan === 'stick') { if (stick && stick.id === p.id) { stick.dx = p.x - stick.x; stick.dy = p.y - stick.y; } return; }
        const k = lay.vw / (FW / c.z), slow = G.swap > 0 ? 0 : LENS[c.L].pan;
        c.x -= (p.x - p.lx) / k * Math.min(1, slow + 0.25); c.y -= (p.y - p.ly) / k * Math.min(1, slow + 0.25); p.lx = p.x; p.ly = p.y; fixCam();
        if (G.i === 0) F.coach.done();
      },
      up(p) {
        fingers.delete(p.id); if (stick && stick.id === p.id) stick = null; if (p.kind === 'pinch') lt = null;
        if (!G || p.moved) return;
        if (p.kind === 'aim' && G.S.gear.includes('af') && lay && p.x > lay.vx && p.x < lay.vx + lay.vw && p.y > lay.vy && p.y < lay.vy + lay.vh) autofocus(p.x, p.y);
      },
      cancel(p) { fingers.delete(p.id); if (stick && stick.id === p.id) stick = null; lt = null; }
    }));
    F.on(C.el, 'wheel', e => { if (!G) return; e.preventDefault(); idle = 0; L.start(); const r = C.el.getBoundingClientRect(), y = e.clientY - r.top; if (inRing({ y })) G.cam.f = clamp(G.cam.f - e.deltaY / ringScale() * 0.5, 0, FMAX); else zoomBy(Math.pow(1.0018, -e.deltaY)); }, { passive: false });
    const ringScale = () => lay.vw * 1.25 / FMAX * (0.7 + 0.3 * G.cam.z);
    // the autofocus body: what is under the finger, after a short hunt
    function autofocus(px, py) {
      const c = G.cam, k = lay.vw / (FW / c.z), wx = c.x + (px - lay.vx - lay.vw / 2) / k, wy = c.y + (py - lay.vy - lay.vh / 2) / k;
      const d = depthAt(wx, wy); G.af = { to: 1 / d, t: 0.5 };
    }
    function depthAt(wx, wy) {
      let best = null;
      G.S.cast.forEach(A => { const s = state(G.S, A, G.t); if (!s.on) return; const b = boxOf(G.S, A, s, G.t); if (wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1 && (!best || s.d < best)) best = s.d; });
      if (best) return best;
      if (wy > 2) return clamp(G.S.hc * U / wy, 1.2, 400);
      return G.S.far || 400;
    }

    function keyDown(k) {
      if (!G) return false;
      idle = 0; L.start();
      const c = G.cam, step = 40 / c.z;
      if (k === 'ArrowLeft') { c.x -= step; fixCam(); return true; }
      if (k === 'ArrowRight') { c.x += step; fixCam(); return true; }
      if (k === 'ArrowUp') { c.y -= step; fixCam(); return true; }
      if (k === 'ArrowDown') { c.y += step; fixCam(); return true; }
      if (k === '+' || k === '=') { zoomBy(1.12); return true; }
      if (k === '-' || k === '_') { zoomBy(1 / 1.12); return true; }
      if (k === '[') { c.f = clamp(c.f + 0.004 / Math.max(0.6, c.z * 0.5), 0, FMAX); return true; }
      if (k === ']') { c.f = clamp(c.f - 0.004 / Math.max(0.6, c.z * 0.5), 0, FMAX); return true; }
      if (k === ',') { setSpeed(c.s - 1); return true; }
      if (k === '.') { setSpeed(c.s + 1); return true; }
      if (k === ' ' || k === 'Enter') { if (G.phase === 'over') return false; shoot(); return true; }
      if (k === 'f' && G.S.gear.includes('flash')) { c.fl = c.fl ? 0 : 1; hud(); return true; }
      if (k === 'b') { bag(); return true; }
      return false;
    }

    // ---- time
    function step(dt) {
      if (!G) { L.stop(); return; }
      const S = G.S, c = G.cam, sp = S.D.speed;
      G.ta += dt;
      if (zoomDir) { c.z *= Math.pow(1.8, zoomDir * dt); fixCam(); idle = 0; }
      if (stick) { const m = Math.hypot(stick.dx, stick.dy), r = 54, v = PAN * LENS[c.L].pan / c.z * Math.min(1, m / r); if (m > 4) { c.x += stick.dx / m * v * dt; c.y += stick.dy / m * v * dt * 0.7; fixCam(); } idle = 0; }
      if (G.af) { G.af.t -= dt; c.f += (G.af.to - c.f) * Math.min(1, dt * 7) * (0.6 + 0.4 * Math.sin(G.ta * 30)); if (G.af.t <= 0) { c.f = G.af.to; G.af = null; } }
      const rawx = (c.x - G.px) / Math.max(dt, 0.001), rawy = (c.y - G.py) / Math.max(dt, 0.001), k = Math.min(1, dt / 0.07);
      G.vx += (rawx / sp - G.vx) * k; G.vy += (rawy / sp - G.vy) * k; G.px = c.x; G.py = c.y;
      if (blackout > 0) blackout -= dt;
      if (G.phase === 'live') {
        const de = G.freeze ? 0 : dt * sp; G.t += de;
        G.wind = Math.max(0, G.wind - de); G.swap = Math.max(0, G.swap - de);
        if (G.climb > 0) { G.climb = Math.max(0, G.climb - de); }
        if (G.burstQ && G.t >= G.burstQ.at) { const n = G.burstQ.n; G.burstQ = null; shoot(n); }
        cues();
        snd.level(crowdLevel());
        if (G.t >= S.len) { finish(); return; }
        if ((G.ta * 4 | 0) !== ((G.ta - dt) * 4 | 0)) hud();
      } else if (G.phase === 'ready') { idle += dt; if (idle > 25) { draw(); L.stop(); return; } }
      draw();
    }
    // a scene's own sounds and the desk's tips, when their time comes
    function cues() {
      const S = G.S, t = G.t;
      S.moments.forEach(m => {
        const tipOn = S.D.tips && P.diff !== 2 && m.tip && (m.id === S.want.m || (S.scoop && m.id === S.scoop.m));
        if (m.cue != null && t >= m.cue && !G.cues['c' + m.id]) { G.cues['c' + m.id] = 1; if (m.csnd) snd.fx(m.csnd); if (tipOn) { lastTip = m.tip; G.tipT = 3.2; hud(); } }
        if (t >= m.t && !G.cues['m' + m.id]) { G.cues['m' + m.id] = 1; if (m.snd) snd.fx(m.snd); }
      });
      (S.sounds || []).forEach((s, i) => { if (t >= s[0] && !G.cues['s' + i]) { G.cues['s' + i] = 1; snd.fx(s[1]); } });
      if (G.tipT > 0) { G.tipT -= 1 / 60; if (G.tipT <= 0) { lastTip = ''; hud(); } }
    }
    function crowdLevel() { const S = G.S, t = G.t; let v = S.ambLv == null ? 0.35 : S.ambLv; S.moments.forEach(m => { if (m.loud) { const d = t - m.t; if (d > -1 && d < 3) v += m.loud * (d < 0 ? (1 + d) : Math.max(0, 1 - d / 3)); } }); return clamp(v, 0, 1.4); }

    // ---- the end of the event: the contact sheet
    function finish() {
      if (!G || G.phase !== 'live') return;
      G.phase = 'over'; snd.stopAmb(); hud(); saveGame(); L.stop(); draw();
      if (!G.shots.length) { F.result({ title: 'No frames', html: '<p class="ck-p">' + K.esc(LIB.EV.parts[G.E.part - 1].editor) + ': “' + K.esc(LIB.ST.blank(G.E.part)) + '”</p>', buttons: [{ label: 'Try again', go: true, icon: 'restart', run: () => { again(); } }] }); return; }
      contact();
    }
    function again() { begin(G.i, { daily: G.daily, seed: G.daily ? G.seed : 1 + (Date.now() % 997) }); }
    function judgeAll(S, shots) {
      return shots.map(sh => { S.fl = S.allFl.filter(f => f.t <= sh.t + 1e-6); const sS = sh.hc ? withLadder(S) : S, j = judge(sS, sh); S.fl = S.allFl.slice(); return j; });
    }
    const withLadder = S => lift(S);
    const VERD = { front: 'Front page', inside: 'Inside page', spike: 'Spiked' };
    const bar = v => '<i class="oc-m"><i style="width:' + Math.round(clamp(v, 0, 1) * 100) + '%"></i></i>';
    function contact(pre) {
      const S = G.S, shots = G.shots, js = judgeAll(S, shots);
      let pick = pre != null ? pre : js.reduce((b, j, i) => (j.total > js[b].total ? i : b), 0);
      const wrapN = K.el('div', { class: 'oc-contact' }), big = K.el('canvas', { class: 'oc-big' }), info = K.el('div', { class: 'oc-marks' }), strip = K.el('div', { class: 'oc-strip' });
      wrapN.append(big, info, strip);
      const s = F.sheet({ title: 'Contact sheet · ' + G.E.title, node: wrapN, full: true, stay: true, buttons: [{ label: 'Shoot again', icon: 'restart', run: () => { again(); } }, { label: 'Send to the desk', icon: 'right', go: true, run: () => { desk(js[pick], shots[pick], pick, js); } }] });
      const cells = shots.map((sh, i) => { const b = K.el('button', { type: 'button', class: 'oc-frame', 'aria-label': 'Frame ' + (i + 1) }); b.innerHTML = '<canvas></canvas><span>' + (i + 1) + '</span>'; b.onclick = () => { pick = i; show(); }; strip.append(b); return b; });
      function show() {
        cells.forEach((b, i) => b.setAttribute('aria-pressed', i === pick ? 'true' : 'false'));
        const j = js[pick], m = j.marks, ww = wrapN.clientWidth || 340, hmax = Math.max(130, (F.root.clientHeight || 700) - 230), side = ww > 480 && hmax * 1.5 < ww * 0.62, w = Math.min(side ? ww * 0.55 : ww, 620, hmax * 1.5 * (side ? 1.25 : 1)), dpr = Math.min(2, window.devicePixelRatio || 1);
        wrapN.classList.toggle('side', side);
        big.style.width = w + 'px'; big.style.height = Math.round(w / 1.5) + 'px';
        const sh = shots[pick]; photo(sh.hc ? withLadder(S) : S, sh, Math.round(w * dpr), Math.round(w / 1.5 * dpr), big);
        const rows = [['Subjects', m.subj], ['Sharp', m.sharp], ['Moment', m.mom], ['Composition', m.comp], ['Clear', m.clear], ['Light', m.light]];
        info.innerHTML = '<div class="oc-verdict"><b class="v-' + j.verdict + '">' + VERD[j.verdict] + '</b><span>' + j.total + '</span>' + (j.story ? '<em>' + K.esc(LIB.ST.scoopWord) + '</em>' : '') + '</div>' +
          rows.map(r => '<div class="oc-row"><span>' + r[0] + '</span>' + bar(r[1]) + '</div>').join('') +
          '<div class="oc-set">' + K.esc(speedTxt(sh.s) + ' · ' + fTxt(j.N) + ' · ' + dTxt(sh.f) + ' · ' + LENS[sh.L].name + (sh.fl ? ' · flash' : '') + ' · ' + (Math.round(sh.t * 10) / 10) + ' s') + '</div>';
      }
      // the small ones, one per picture so nothing waits long
      let n = 0; const dpr = Math.min(2, window.devicePixelRatio || 1);
      const next = () => { if (!s.open || n >= cells.length) return; const cv = cells[n].querySelector('canvas'), sh = shots[n]; cv.style.width = '96px'; cv.style.height = '64px'; photo(sh.hc ? withLadder(S) : S, sh, Math.round(96 * dpr), Math.round(64 * dpr), cv); if (js[n].verdict === 'front') cells[n].classList.add('best'); n++; F.later(next, 16); };
      F.later(() => { show(); next(); }, 30);
    }

    // ---- the desk: the verdict, the front page, letters that follow
    function desk(j, sh, pick, js) {
      const E = G.E, id = E.id, S = G.S, part = LIB.EV.parts[E.part - 1];
      const clueHere = S.clue && js.some(x => x.clue);
      const rec = { st: j.stars, v: j.verdict, sc: j.total, pick, seed: G.seed, diff: S.diff, roll: G.shots.slice(), fl: S.allFl.slice(), when: Date.now(), tk: ['clue', 'dot', 'scoop', 'flash'].filter(k => j.tok[k]).join(' ') };
      let newBest = false, unlocked = false;
      if (G.daily) {
        const prev = P.daily && P.daily.day === G.daily ? P.daily.sc : -1;
        if (j.total > prev) P.set('daily', { day: G.daily, sc: j.total, id, rec });
        K.daily(ID, j.total + ' · ' + VERD[j.verdict], { day: G.daily, failed: j.verdict === 'spike' });
      } else {
        const old = D.state.done[id];
        if (!old || j.stars > old.st || (j.stars === old.st && j.total > old.sc)) { D.state.done[id] = rec; newBest = !!old; }
        if (j.verdict !== 'spike' && D.state.at <= G.i) { D.state.at = G.i + 1; unlocked = true; }
        if (clueHere) D.state.clues[id] = Date.now();
        if (E.final && j.verdict !== 'spike') D.state.choice = j.tok.clue ? 'expose' : 'print';
        D.state.u = Date.now();
      }
      const mail = G.daily ? [] : LIB.ST.mail(D.state, LIB.EV, id, j);
      mail.forEach(l => { if (!D.state.letters[l]) D.state.letters[l] = Date.now(); });
      if (!G.daily) D.save();
      P.set('game', null);
      const say = (E.say && E.say[j.verdict]) || LIB.ST.verdict(E.part, j.verdict), hd = headline(S, j);
      const page = K.el('canvas', { class: 'oc-page' }), quote = K.el('div');
      quote.insertAdjacentHTML('beforeend', '<p class="oc-say"><b>' + K.esc(part.editor) + ':</b> “' + K.esc(j.why === 'scoop' && E.say && E.say.scoop ? E.say.scoop : say) + '”</p>');
      const last = G.i === EVS().length - 1;
      const buttons = [{ label: 'Again', icon: 'restart', run: () => { again(); } }];
      if (!G.daily && j.verdict !== 'spike' && !last) buttons.push({ label: 'Next', icon: 'next', go: true, run: () => { begin(G.i + 1); } });
      else if (G.daily) buttons.push({ label: 'Career', go: true, run: () => { begin(D.state.at); } });
      else if (last && j.verdict !== 'spike') buttons.push({ label: 'The end', go: true, run: () => { ending(); return false; } });
      else buttons.push({ label: 'Contact sheet', go: true, run: () => { contact(pick); } });
      F.unsheet();
      const s = F.result({ cls: 'oc-res', title: VERD[j.verdict] + (j.why === 'scoop' ? ' · ' + LIB.ST.scoopWord : ''), stars: j.stars, html: '', rows: [['Score', j.total, newBest], ['Frame', pick + 1 + ' of ' + G.shots.length]], buttons, party: j.verdict === 'front', stay: true });
      s.body.prepend(page, quote.firstChild);
      F.play(j.verdict === 'front' ? 'win' : j.verdict === 'inside' ? 'star' : 'lose');
      F.later(() => {                                                                  // in a wide window the words stand beside the page
        const room = (s.body.clientWidth || 340) - 32, side = getComputedStyle(s.body).display === 'grid', high = (s.body.closest('.ck-shade') || s.body).clientHeight - 150;
        frontPage(page, { E, S: sh.hc ? withLadder(S) : S, sh, hd, part, j }, Math.round(side ? Math.max(210, Math.min(room * 0.58, high / 1.18)) : Math.min(room, 520)));
      }, 20);
      if (mail.length) F.later(() => F.snack(mail.length > 1 ? mail.length + ' letters came' : 'A letter came', 'Read', () => letters(mail[0])), 900);
      if (unlocked && LIB.EV.list[G.i + 1] && LIB.EV.list[G.i + 1].part !== E.part) F.later(() => F.flash(LIB.EV.parts[E.part].paper, 2200, 0.2), 400);
    }
    // the page as printed: masthead, headline that fits, the picture in dots, a caption that says what it shows
    function frontPage(cv, o, w) {
      const dpr = Math.min(2, window.devicePixelRatio || 1), h = Math.round(w * 1.18);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const paper = '#eee6d3', ink = '#1d1b18', red = o.part.red || '#b3302a', pad = Math.round(w * 0.045), cw = w - pad * 2;
      g.fillStyle = paper; g.fillRect(0, 0, w, h);
      // masthead
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let fs = Math.round(w * 0.085); g.font = '900 ' + fs + 'px Georgia, "Times New Roman", serif'; while (g.measureText(o.part.paper).width > cw && fs > 12) { fs--; g.font = '900 ' + fs + 'px Georgia, serif'; }
      g.fillText(o.part.paper, w / 2, pad + fs * 0.85);
      let y = pad + fs * 1.05;
      g.fillStyle = red; g.fillRect(pad, y, cw, 2.2); y += 5;
      g.fillStyle = ink; g.font = '600 ' + Math.max(12, Math.round(w * 0.026)) + 'px Georgia, serif';
      g.textAlign = 'left'; g.fillText(o.part.motto || '', pad, y + 12); g.textAlign = 'right'; g.fillText(LIB.ST.dateline(o.E, o.part), w - pad, y + 12);
      y += 18; g.fillRect(pad, y, cw, 1); y += 8;
      // the headline, as large as fits on two lines
      g.textAlign = 'left'; g.fillStyle = ink;
      let hs = Math.round(w * 0.088), lines; do { g.font = '800 ' + hs + 'px Georgia, serif'; lines = wrap(g, o.hd.head, cw); hs--; } while ((lines.length > 2 || lines.some(l => g.measureText(l).width > cw)) && hs > 14);
      lines.forEach(l => { y += hs * 1.02; g.fillText(l, pad, y); }); y += hs * 0.35;
      // the picture
      const ph = Math.round(cw / 1.5), src = photo(o.S, o.sh, Math.round(cw * 1.4), Math.round(ph * 1.4));
      g.fillStyle = '#e4dccb'; g.fillRect(pad, y, cw, ph);
      halftone(g, src, pad, y, cw, ph, Math.max(2.6, w / 150), ink);
      g.strokeStyle = ink; g.lineWidth = 0.8; g.strokeRect(pad, y, cw, ph); y += ph + 6;
      // caption
      g.font = 'italic 600 ' + Math.max(12, Math.round(w * 0.03)) + 'px Georgia, serif'; g.fillStyle = ink;
      const cap = wrap(g, o.hd.cap + ' ' + LIB.ST.credit, cw); cap.slice(0, 3).forEach(l => { y += Math.max(13, w * 0.036); g.fillText(l, pad, y); });
      // the rest of the page, as far as there is room: other news of the day in short columns
      const line = Math.max(13, w * 0.036), room = h - pad - y - 16, others = room < line ? [] : LIB.ST.others(o.E, o.part), col = (cw - 12) / 2;
      if (others.length) { y += 10; g.fillStyle = ink; g.fillRect(pad, y, cw, 1); y += 6; }
      others.slice(0, 2).forEach((txt, i) => {
        const x = pad + i * (col + 12); let yy = y;
        g.font = '700 ' + Math.max(12, Math.round(w * 0.031)) + 'px Georgia, serif'; g.fillStyle = ink;
        wrap(g, txt, col).slice(0, Math.min(2, Math.floor(room / line))).forEach(l => { yy += line; g.fillText(l, x, yy); });
        g.fillStyle = 'rgba(29,27,24,.32)'; for (let r = 0; yy + 9 < h - pad; r++) { yy += 7; g.fillRect(x, yy, col * (r % 5 === 4 ? 0.6 : 1), 3); }
      });
      g.fillStyle = 'rgba(80,60,30,.06)'; for (let i = 0; i < 40; i++) { g.fillRect((i * 97) % w, (i * 173) % h, 2, 2); }
      return cv;
    }

    // ---- the album: every printed page, drawn again from its numbers
    function album(only) {
      if (!LIB) return;
      const done = EVS().map((E, i) => ({ E, i, r: D.state.done[E.id] })).filter(x => x.r && x.r.v !== 'spike' && x.r.roll.length);
      if (P.daily && P.daily.rec) { const E = EVS().find(e => e.id === P.daily.id); if (E) done.push({ E, i: EVS().indexOf(E), r: P.daily.rec, day: P.daily.day }); }
      if (!done.length) { F.sheet({ title: 'Album', html: '<div class="ck-empty">' + K.esc(LIB.ST.emptyAlbum) + '</div>' }); return; }
      const grid = K.el('div', { class: 'oc-album' });
      const s = F.sheet({ title: 'Album · ' + K.plural(done.length, 'page'), node: grid, full: true });
      const cells = done.map(x => { const b = K.el('button', { type: 'button', class: 'oc-alb', 'aria-label': x.E.title }); b.innerHTML = '<canvas></canvas><span>' + K.esc(x.E.title) + '</span>' + (x.r.st ? K.stars(x.r.st) : ''); b.onclick = () => pageView(x); grid.append(b); return b; });
      let n = 0;
      const next = () => { if (!s.open || n >= cells.length) return; const x = done[n]; try { const S = rebuild(x.E, x.r), sh = x.r.roll[x.r.pick], j = judgeRoll(S, x.r)[x.r.pick]; frontPage(cells[n].querySelector('canvas'), { E: x.E, S: sh.hc ? withLadder(S) : S, sh, hd: headline(S, j), part: LIB.EV.parts[x.E.part - 1], j }, 150); } catch (e) { console.error(e); } n++; F.later(next, 30); };
      F.later(next, 40);
    }
    function rebuild(E, r) { const S = build(E, r.seed, r.diff); S.allFl = r.fl.slice(); S.fl = S.allFl; return S; }
    function judgeRoll(S, r) { return judgeAll(S, r.roll); }
    function pageView(x) {
      const S = rebuild(x.E, x.r), js = judgeRoll(S, x.r), sh = x.r.roll[x.r.pick], j = js[x.r.pick], part = LIB.EV.parts[x.E.part - 1];
      const box = K.el('div', { class: 'oc-pv' }), cv = K.el('canvas', { class: 'oc-page' });
      box.append(cv);
      const s = F.sheet({ title: x.E.title, node: box, full: true, buttons: [{ label: 'Contact sheet', icon: 'grid', run: () => { rollView(x, S, js); return false; } }, { label: 'Share', icon: 'share', go: true, run: () => { share(cv, x.E); return false; } }] });
      F.later(() => frontPage(cv, { E: x.E, S: sh.hc ? withLadder(S) : S, sh, hd: headline(S, j), part, j }, Math.min((s.body.clientWidth || 340) - 32, 560)), 20);
    }
    // every frame of a roll, large, so that a sharp eye can look into the back of them
    function rollView(x, S, js) {
      const box = K.el('div', { class: 'oc-roll' });
      const s = F.sheet({ title: x.E.title + ' · the roll', node: box, full: true });
      const w = Math.min(560, (box.clientWidth || 340)), dpr = Math.min(2, window.devicePixelRatio || 1);
      let n = 0;
      const next = () => { if (!s.open || n >= x.r.roll.length) return; const sh = x.r.roll[n], cv = K.el('canvas'), fig = K.el('figure', { class: n === x.r.pick ? 'on' : '' }); cv.style.width = '100%'; fig.append(cv, K.el('figcaption', {}, (n + 1) + (n === x.r.pick ? ' · printed' : '') + ' · ' + js[n].total)); box.append(fig); photo(sh.hc ? withLadder(S) : S, sh, Math.round(w * dpr), Math.round(w / 1.5 * dpr), cv); n++; F.later(next, 20); };
      F.later(next, 30);
    }
    function share(cv, E) {
      if (!cv.toBlob) return;
      cv.toBlob(b => { if (!b) return; const name = 'on-camera-' + E.id + '.png'; try { const f = new File([b], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { K.share({ title: E.title, files: [f] }); return; } } catch (e) {} K.give(b, name); }, 'image/png');
    }

    // ---- the career: parts and their assignments
    function career() {
      if (!LIB) return;
      const at = D.state.at, rows = LIB.EV.parts.map((p, pi) => '<h3 class="oc-part">' + K.esc(p.paper) + '<small>' + K.esc(p.editor) + '</small></h3>' + EVS().map((E, i) => {
        if (E.part !== pi + 1) return '';
        const r = D.state.done[E.id], lock = i > at;
        return '<button class="ck-row" data-i="' + i + '"' + (lock ? ' disabled' : '') + (G && G.i === i && !G.daily ? ' aria-current="true"' : '') + '><span class="oc-no">' + (i + 1) + '</span><span class="main">' + (lock ? K.icon('lock') + ' ' : '') + K.esc(E.title) + '<span class="sub">' + K.esc(E.place) + (r ? ' · ' + VERD[r.v] : '') + '</span></span>' + (r && r.st ? K.stars(r.st) : '') + '</button>';
      }).join('')).join('');
      const s = F.sheet({ title: 'Assignments · ' + Object.values(D.state.done).filter(r => r.v !== 'spike').length + ' of ' + EVS().length, html: '<div class="ck-list oc-career">' + rows + '</div>', full: true });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !b.disabled) begin(+b.dataset.i); });
      const here = s.q('[aria-current]') || s.q('[data-i="' + Math.min(at, EVS().length - 1) + '"]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function daily() {
      const day = K.dayKey(), n = K.dayNo(day), open = Math.min(D.state.at, EVS().length);
      const i = n % Math.max(1, open);
      begin(i, { daily: day, seed: 5000 + n });
    }

    // ---- letters and the journal
    function letters(first) {
      if (!LIB) return;
      const ST = LIB.ST, got = Object.keys(D.state.letters).filter(k => ST.letters[k]).sort((a, b) => D.state.letters[b] - D.state.letters[a] || (ST.letters[b].o || 0) - (ST.letters[a].o || 0));
      const tabs = K.seg({ cls: 'tabs', options: [['mail', 'Letters'], ['dot', ST.journalTitle(D.state)], ['notes', 'Notes']], value: 'mail', onChange: v => fill(v) });
      const body = K.el('div', { class: 'oc-letters' }), node = K.el('div', {}, [tabs, body]);
      F.sheet({ title: 'Letters and journal', node, full: true });
      function fill(v) {
        if (v === 'mail') body.innerHTML = got.length ? got.map(k => { const l = ST.letters[k]; return '<article class="oc-letter' + (k === first ? ' new' : '') + '"><h4>' + K.esc(l.from) + '</h4>' + l.text.map(p => '<p>' + K.esc(p) + '</p>').join('') + '</article>'; }).join('') : '<div class="ck-empty">' + K.esc(ST.noMail) + '</div>';
        else if (v === 'dot') body.innerHTML = ST.journal(D.state, LIB.EV, id => { try { const S = build(EVS().find(e => e.id === id), 0, 1); return S.clue ? S.clue.note : ''; } catch (e) { return ''; } }).map(p => '<article class="oc-letter"><h4>' + K.esc(p[0]) + '</h4><p>' + K.esc(p[1]) + '</p></article>').join('');
        else body.innerHTML = ST.notes(D.state, LIB.EV).map(p => '<article class="oc-letter"><h4>' + K.esc(p[0]) + '</h4><p>' + K.esc(p[1]) + '</p></article>').join('');
        const n = body.querySelector('.new'); if (n) n.scrollIntoView({ block: 'start' });
      }
      fill('mail');
    }
    function ending() {
      const ST = LIB.ST, e = ST.ending(D.state, LIB.EV);
      if (D.state.ending !== e.id) { D.state.ending = e.id; D.state.u = Date.now(); D.state.letters['end_' + e.id] = Date.now(); D.save(); }
      F.unsheet();
      F.sheet({ title: e.title, html: '<div class="oc-letters">' + e.text.map(p => '<p>' + K.esc(p) + '</p>').join('') + '</div>', full: true, buttons: [{ label: 'Album', icon: 'image', run: () => { album(); return false; } }, { label: 'Close', go: true }] });
      F.confetti();
    }

    // ---- settings
    function settings() {
      const box = K.el('div', { class: 'oc-settings' }), row = (label, node) => { const f = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(f); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); if (on && G && G.phase === 'live') snd.ambient(G.S.amb); if (!on) snd.stopAmb(); } }));
      box.append(K.toggle({ label: 'Crowd, wind and weather', value: !!P.amb, onChange: on => { P.set('amb', on ? 1 : 0); if (!on) snd.stopAmb(); } }));
      row('Difficulty', K.seg({ options: DIFF.map((d, i) => [i, d.name]), value: P.diff, onChange: v => { P.set('diff', v); if (G && G.phase === 'ready' && !G.daily) begin(G.i, { seed: G.seed }); } }));
      box.append(K.el('p', { class: 'oc-hint' }, LIB ? LIB.ST.diffSay : ''));
      row('Aim by', K.seg({ options: [['drag', 'Dragging'], ['stick', 'A stick']], value: P.pan, onChange: v => P.set('pan', v) }));
      row('Shutter button', K.seg({ options: [['r', 'Right hand'], ['l', 'Left hand']], value: P.hand, onChange: v => { P.set('hand', v); F.root.classList.toggle('oc-left', v === 'l'); } }));
      box.append(K.toggle({ label: 'Thirds grid in the viewfinder', value: !!P.grid, onChange: on => { P.set('grid', on ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); F.root.classList.toggle('oc-bigtext', on); draw(); } }));
      const over = K.el('button', { type: 'button', class: 'ck-b no full', html: K.icon('trash') + '<span>Start over</span>' });
      over.onclick = () => F.confirm({ title: 'Start over?', text: 'Every assignment, page, letter and clue goes. The settings stay.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = clean({ u: Date.now() }); D.save(); P.set('game', null); P.set('daily', null); begin(0); });
      box.append(over);
      F.sheet({ title: 'Settings', node: box });
    }
    F.root.classList.toggle('oc-left', P.hand === 'l'); F.root.classList.toggle('oc-bigtext', !!P.big);

    // ---- the numbers around the viewfinder
    function hud() {
      if (!G || !LIB) return;
      const S = G.S, E = G.E;
      F.q('[data-v="title"]').textContent = (G.daily ? 'Today' : (G.i + 1) + '.') + ' ' + E.title;
      const desk = F.q('[data-v="desk"]'); desk.textContent = lastTip || S.want.txt || E.brief; desk.classList.toggle('tip', !!lastTip);
      F.q('[data-v="clock"]').textContent = K.clock(Math.max(0, (S.len - G.t) / S.D.speed) * 1000);
      F.q('[data-v="left"]').textContent = G.left;
      F.q('[data-v="speed"]').textContent = speedTxt(G.cam.s);
      F.q('[data-v="bag"]').textContent = G.cam.fl ? 'Flash' : G.burst ? 'Burst' : 'Bag';
      F.q('[data-act="shoot"]').disabled = G.phase === 'over';
      F.q('[data-act="shoot"]').classList.toggle('wait', G.wind > 0.05 || G.swap > 0 || G.climb > 0);
      C.el.setAttribute('aria-label', 'Viewfinder: ' + E.title + '. ' + speedTxt(G.cam.s) + ', focus ' + dTxt(G.cam.f));
    }

    // ---- where things are: the viewfinder as large as the room allows, the ring under it
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      F.root.classList.toggle('oc-short', F.root.classList.contains('ck-wide') && F.root.clientHeight < 560);   // a phone on its side: the card floats over the picture
      if (!w || !h || !G) return;
      C.size(w, h);
      const rh = Math.max(44, Math.min(60, h * 0.1)), info = 22, pad = 8;
      let vw = Math.min(w - pad * 2, (h - rh - info - pad * 3) * 1.5);
      vw = Math.max(160, Math.min(vw, 900)); const vh = vw / 1.5;
      const vx = (w - vw) / 2, total = vh + info + pad + rh, vy = Math.max(pad, (h - total) * (F.root.classList.contains('ck-wide') ? 0.5 : 0.22));
      lay = { w, h, vx, vy, vw, vh, iy: vy + vh, ih: info, ry: vy + vh + info + pad, rh };
      const dpr = C.k;
      vfc.width = Math.round(vw * dpr); vfc.height = Math.round(vh * dpr);
      pc.width = Math.max(8, Math.round(w / 5)); pc.height = Math.max(8, Math.round(h / 5));
      draw();
    }

    // ---- the picture: the dim world around, the sharp little window, the ring
    function draw() {
      if (!G || !lay || !LIB) return;
      const g = C.clear(), S = G.S, c = G.cam, l = lay, dpr = C.k, col = K.colors();
      const t = G.phase === 'ready' ? 0 : G.t, anim = G.phase === 'ready' ? G.ta : G.t;
      const SS = G.ladder && !G.climb ? withLadder(S) : S;
      // around: the same scene at the eye's scale, small and soft, dim
      const kp = l.vw / FW * 0.55;
      if ((pFrame++ & 1) === 0 || G.phase !== 'live') {
        const pg = pc.getContext('2d'), sc = pc.width / l.w;
        pg.setTransform(1, 0, 0, 1, 0, 0); pg.clearRect(0, 0, pc.width, pc.height);
        render(pg, { k: kp * sc, L: c.x - (l.vx + l.vw / 2) / kp, T: c.y - (l.vy + l.vh / 2) / kp, w: pc.width, h: pc.height }, SS, t, { anim });
      }
      g.save(); g.imageSmoothingEnabled = true; g.drawImage(pc, 0, 0, l.w, l.h);
      g.fillStyle = 'rgba(6,8,12,.56)'; g.fillRect(0, 0, l.w, l.h);
      // the eyepiece
      g.fillStyle = '#0b0c0e'; K.rr(g, l.vx - 6, l.vy - 6, l.vw + 12, l.vh + l.ih + 10, 10); g.fill();
      // through the lens
      const ex = exposure(SS, { L: c.L, s: c.s, iso: c.iso, z: c.z });
      const vg = vfc.getContext('2d'), kv = vfc.width / (FW / c.z);
      vg.setTransform(1, 0, 0, 1, 0, 0); vg.clearRect(0, 0, vfc.width, vfc.height);
      render(vg, { k: kv, L: c.x - FW / c.z / 2, T: c.y - FH / c.z / 2, w: vfc.width, h: vfc.height }, SS, t, { dof: { f: c.f, tol: ex.tol }, anim });
      g.drawImage(vfc, l.vx, l.vy, l.vw, l.vh);
      // the split image: the middle circle, its halves apart when the middle is out of focus
      const r = l.vh * 0.1, cx = l.vx + l.vw / 2, cy = l.vy + l.vh / 2, dc = depthAt(c.x, c.y), off = clamp((1 / dc - c.f) / ex.tol, -7, 7) * l.vh * 0.012;
      g.save(); g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.closePath(); g.clip(); g.drawImage(vfc, (l.vw / 2 - r + off) * dpr, (l.vh / 2 - r) * dpr, 2 * r * dpr, 2 * r * dpr, cx - r, cy - r, 2 * r, 2 * r); g.restore();
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI); g.closePath(); g.clip(); g.drawImage(vfc, (l.vw / 2 - r - off) * dpr, (l.vh / 2 - r) * dpr, 2 * r * dpr, 2 * r * dpr, cx - r, cy - r, 2 * r, 2 * r); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 1.9, 0, 6.283); g.stroke();
      // frame lines and the thirds
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; const m = 10, q = 22;
      [[l.vx + m, l.vy + m, 1, 1], [l.vx + l.vw - m, l.vy + m, -1, 1], [l.vx + m, l.vy + l.vh - m, 1, -1], [l.vx + l.vw - m, l.vy + l.vh - m, -1, -1]].forEach(p => { g.beginPath(); g.moveTo(p[0] + p[2] * q, p[1]); g.lineTo(p[0], p[1]); g.lineTo(p[0], p[1] + p[3] * q); g.stroke(); });
      if (P.grid) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(l.vx + l.vw * i / 3, l.vy); g.lineTo(l.vx + l.vw * i / 3, l.vy + l.vh); g.moveTo(l.vx, l.vy + l.vh * i / 3); g.lineTo(l.vx + l.vw, l.vy + l.vh * i / 3); g.stroke(); } }
      // a sign at the edge where something is about to happen out of view
      flicker(g, SS, t);
      if (blackout > 0) { g.fillStyle = '#000'; g.fillRect(l.vx, l.vy, l.vw, l.vh); }
      if (G.swap > 0) { g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(l.vx, l.vy, l.vw, l.vh); }
      if (G.climb > 0) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(l.vx, l.vy, l.vw, l.vh); }
      // the information under the picture: speed, aperture, the meter, the focus distance, the frames
      const big = P.big ? 1.2 : 1, fs = Math.round(12 * big), led = '#a9f27a', iy = l.iy + l.ih / 2 + 1;
      g.font = '700 ' + fs + 'px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle'; g.fillStyle = led; g.textAlign = 'left';
      g.fillText(speedTxt(c.s) + '  ' + fTxt(ex.N), l.vx + 4, iy);
      g.textAlign = 'right'; g.fillText((c.fl ? '⚡ ' : '') + dTxt(c.f) + '  ' + G.left, l.vx + l.vw - 4, iy);
      // the meter: a needle between − and +
      const mw = Math.min(110, l.vw * 0.28), mx = l.vx + l.vw / 2 - mw / 2, ev = c.fl ? 0 : ex.ev;
      g.fillStyle = 'rgba(169,242,122,.35)'; for (let i = -2; i <= 2; i++) g.fillRect(mx + mw / 2 + i * mw / 5 - 0.5, iy - 4, 1, 8);
      g.fillStyle = Math.abs(ev) > 1.5 ? '#ff6a4d' : led; const nx = mx + mw / 2 + clamp(ev, -2.5, 2.5) / 2.5 * mw / 2; g.fillRect(nx - 1.5, iy - 6, 3, 12);
      g.textAlign = 'center'; g.fillStyle = 'rgba(169,242,122,.7)'; g.fillText('−', mx - 6, iy); g.fillText('+', mx + mw + 6, iy);
      if (G.phase === 'live' && G.wind > 0.05) { g.fillStyle = '#ffb347'; g.fillRect(l.vx + 4, l.iy + l.ih - 3, (l.vw - 8) * (1 - G.wind / 0.55), 2); }
      ring(g, col);
      g.restore();
    }
    // the focus ring: a band of numbers that moves under the finger; the bracket is what will be sharp
    function ring(g, col) {
      const l = lay, c = G.cam, k = ringScale(), x0 = l.vx, w = l.vw, y = l.ry, h = l.rh, mid = x0 + w / 2;
      const SS = G.S, ex = exposure(SS, { L: c.L, s: c.s, iso: c.iso, z: c.z });
      g.save(); K.rr(g, x0, y, w, h, 10); g.fillStyle = '#16181b'; g.fill(); g.clip();
      g.fillStyle = '#202327'; for (let x = x0 + ((-c.f * k) % 6 + 6) % 6; x < x0 + w; x += 6) g.fillRect(x, y + h - 12, 3, 12);
      const tol = ex.tol, a = mid + (Math.min(FMAX, c.f + tol) - c.f) * k, b = mid + (Math.max(0, c.f - tol) - c.f) * k;
      g.fillStyle = 'rgba(255,179,71,.22)'; g.fillRect(Math.min(a, b), y + 4, Math.abs(a - b), h - 18);
      const fs = Math.round((P.big ? 14 : 12.5));
      g.font = '700 ' + fs + 'px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let lx = 1e9; [1.2, 1.5, 2, 3, 5, 10, 20, 50].concat([1e9]).forEach(d => { const x = mid + (1 / d - c.f) * k; if (x < x0 - 30 || x > x0 + w + 30) return; g.fillStyle = '#e9e4d8'; if (lx - x > 26) { g.fillText(d > 1e8 ? '∞' : String(d), x, y + h * 0.36); lx = x; } g.fillRect(x - 0.5, y + h * 0.62, 1, 6); });
      for (let d = 1.2; d < 80; d *= 1.12) { const x = mid + (1 / d - c.f) * k; if (x > x0 && x < x0 + w) { g.fillStyle = 'rgba(233,228,216,.35)'; g.fillRect(x - 0.5, y + h * 0.66, 1, 3); } }
      g.restore();
      g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(mid - 6, y - 1); g.lineTo(mid + 6, y - 1); g.lineTo(mid, y + 7); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(mid - 0.5, y + 6, 1, h - 6);
    }
    function flicker(g, S, t) {
      if (G.phase !== 'live') return;
      const l = lay, c = G.cam, kv = l.vw / (FW / c.z);
      S.moments.forEach(m => {
        if (m.cue == null || t < m.cue || t > m.t + 0.3 || !(m.id === S.want.m || (S.scoop && m.id === S.scoop.m))) return;
        const who = S.byId[(m.who || [])[0]]; if (!who) return;
        const s = state(S, who, t); if (!s.on) return;
        const px = l.vx + l.vw / 2 + (s.x - c.x) * kv, py = l.vy + l.vh / 2 + ((S.hc - s.z) * U / s.d - 0.8 * U / s.d - c.y) * kv;
        if (px > l.vx && px < l.vx + l.vw && py > l.vy && py < l.vy + l.vh) return;
        const a = Math.atan2(py - (l.vy + l.vh / 2), px - (l.vx + l.vw / 2)), beat = 0.45 + 0.45 * Math.sin(G.ta * 14);
        const ex = clamp(l.vx + l.vw / 2 + Math.cos(a) * l.vw, l.vx + 14, l.vx + l.vw - 14), ey = clamp(l.vy + l.vh / 2 + Math.sin(a) * l.vh, l.vy + 14, l.vy + l.vh - 14);
        g.save(); g.translate(ex, ey); g.rotate(a); g.globalAlpha = beat; g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -9); g.lineTo(-2, 0); g.lineTo(-6, 9); g.closePath(); g.fill(); g.restore();
        // and a glow in the dim world where it is
        const gx = clamp(px, 0, l.w), gy = clamp(py, 0, l.h), rg = g.createRadialGradient(gx, gy, 0, gx, gy, 60); rg.addColorStop(0, 'rgba(255,240,200,' + (0.25 * beat) + ')'); rg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = rg; g.fillRect(gx - 60, gy - 60, 120, 120);
      });
    }
    F.onTheme(() => draw());

    F.peek = () => ({ G, lay, D: D.state, P, judge: sh => judge(G.S, sh), robot: md => robot(G.S, md === 'scoop' ? { scoop: true } : md === 'clue' ? { clue: true } : {}), go, shoot, finish, begin, letters, ending, settings, album, lib: () => !!LIB,
      at: (x, y) => { const r = C.el.getBoundingClientRect(); return [r.left + x, r.top + y]; } });
  }

  Cade.registerWidget({
    name: 'On Camera',
    description: 'A press photographer’s career through a tiny viewfinder: focus, freeze the decisive moment, make the front page',
    icon: '📷',
    tags: 'game,arcade,photography,news,camera,story,newspaper,career,focus,moment,journalism',
    open
  });
})();
