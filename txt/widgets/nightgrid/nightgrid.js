/* The Night Grid: keep a little town lit through a stormy night. What the town will want rolls in from the right
 * as a glowing hill; the line of what your plants make must stay on it. Coal is strong but slow, gas is quick
 * but dear, the dam answers at once until its lake runs low, the battery pours while held and fills from what is
 * too much. Wind and sun come and go. Lightning trips plants, lines fall, halftime boils every kettle at once.
 * The rules and the robot operator run in node: node txt/widgets/nightgrid/nightgrid.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = x => x * x * (3 - 2 * x);
  const DT = 0.05, AHEAD = 12, BEHIND = 4, WARN = 1.6, TRIP = 3, TOL = 3;   // TOL: a small shortfall the wires carry
  // the plants: what they give, how long they need, what a second of them costs
  const UNIT = {
    coal: { out: 40, warm: 10, ramp: 1.2, cost: 0.2, name: 'Coal' },
    gas: { out: 20, warm: 2, ramp: 0.35, cost: 1, name: 'Gas' },
    gas2: { out: 20, warm: 2, ramp: 0.35, cost: 1, name: 'Gas' },
    dam: { out: 25, warm: 0, ramp: 0.25, cost: 0, name: 'Dam' },
    diesel: { out: 10, warm: 0, ramp: 0.3, cost: 0.6, name: 'Diesel' },
    batt: { out: 25, name: 'Battery' }
  };
  const ORDER = ['diesel', 'coal', 'gas', 'gas2', 'dam', 'batt'];
  const W = [0.2, 0.15, 0.18, 0.12, 0.19, 0.16];            // the six districts' shares, left to right
  const SHED = [3, 1, 5, 0, 4, 2];                           // who goes dark first
  const DIFF = { easy: { strain: 0.6, trip: 1.5 }, normal: { strain: 1, trip: 1 }, hard: { strain: 1.45, trip: 0.7 } };
  // the improvements of the endless storm
  const UPS = {
    batt: { name: 'Bigger battery', icon: 'batt' }, gas2: { name: 'Second gas turbine', icon: 'gas' }, boiler: { name: 'Warmer boiler', icon: 'coal' },
    lake: { name: 'Deeper lake', icon: 'dam' }, line: { name: 'Thicker lines', icon: 'line' }, quick: { name: 'Quick-start gas', icon: 'gas' }, wind: { name: 'More wind wheels', icon: 'wind' }
  };

  // keys [[t, v] …]: a smooth line through them
  function curve(keys, t) {
    if (!keys || !keys.length) return 0;
    if (t <= keys[0][0]) return keys[0][1];
    let lo = 0, hi = keys.length - 1;
    if (t >= keys[hi][0]) return keys[hi][1];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (keys[m][0] <= t) lo = m; else hi = m; }
    const a = keys[lo], b = keys[hi];
    return a[1] + (b[1] - a[1]) * smooth((t - a[0]) / Math.max(1e-9, b[0] - a[0]));
  }

  // ---------------------------------------------------------------------------------------------------------
  // A night made from a few numbers: an evening hill, kettles, weather, storm. Used for the later levels,
  // the endless storm and the daily.
  // ---------------------------------------------------------------------------------------------------------
  function make(seed, o) {
    const r = K.rng(String(seed)), len = o.len || 60, base = o.base || 25, peak = o.peak || 60;
    const pa = o.peakAt != null ? o.peakAt : len * 0.55, pw = o.peakW || len * 0.3;
    const wob = []; for (let i = 0; i <= len / 3 + 2; i++) wob.push((r() * 2 - 1) * (o.wobble == null ? 0.05 : o.wobble));
    const spikes = (o.spikes || []).slice();
    for (let i = 0; i < (o.kettles || 0); i++) spikes.push([6 + r() * (len - 12), o.kettleH || 18, 1.5 + r() * 2]);
    const hill = t => { const d = Math.abs(t - pa) / (pw / 2); return d >= 1 ? 0 : smooth(1 - d); };
    const rise = t => smooth(clamp(t / Math.max(1, o.rise || 4), 0, 1));
    const dem = [];
    for (let t = 0; t <= len + 0.01; t += 0.5) {
      let v = (o.start != null ? o.start + (base - o.start) * rise(t) : base) + (peak - base) * hill(t);
      if (o.tail) v += (o.tail - base) * smooth(clamp((t - len * 0.75) / (len * 0.25), 0, 1));
      const x = t / 3, i = Math.floor(x); v *= 1 + wob[i] + (wob[i + 1] - wob[i]) * smooth(x - i);
      spikes.forEach(s => { const e = Math.abs(t - s[0]) - s[2] / 2; if (e < 0.8) v += s[1] * (e <= 0 ? 1 : smooth(1 - e / 0.8)); });
      dem.push([+t.toFixed(2), Math.max(1, Math.round(v * 10) / 10)]);
    }
    const n = { len, dem, plants: o.plants || ['coal', 'gas', 'dam', 'batt'], coins: o.coins || 60, lake: o.lake || 10, cap: o.cap || 100, ev: [], start: o.startOn || {}, stars: o.stars };
    if (o.wind) {
      const w = [[0, o.wind]], gusts = [];
      for (let i = 0; i < (o.gusts || 0); i++) gusts.push(5 + (len - 12) * (i + 0.3 + r() * 0.4) / (o.gusts || 1));
      gusts.forEach(g => { w.push([g - 1, o.wind]); w.push([g, 0]); w.push([g + 2.5 + r() * 2, 0]); w.push([g + 4.5 + r() * 2, o.wind]); });
      w.sort((a, b) => a[0] - b[0]); n.wind = w; n.windMax = o.windMax || 20;
    }
    if (o.sun) { n.sun = [[0, o.sun], [len * 0.12, o.sun], [len * 0.4, 0]]; n.sunMax = 25; }
    const at = [];
    const free = () => { for (let k = 0; k < 40; k++) { const t = 8 + r() * (len - 16); if (at.every(x => Math.abs(x - t) > 7)) { at.push(t); return +t.toFixed(1); } } return null; };
    for (let i = 0; i < (o.bolts || 0); i++) { const t = free(); if (t != null) n.ev.push({ t, k: 'bolt', u: o.boltAt || 'coal' }); }
    for (let i = 0; i < (o.lines || 0); i++) { const t = free(); if (t != null) n.ev.push({ t, k: 'line', d: r.int(6) }); }
    n.ev.sort((a, b) => a.t - b.t);
    if (o.black) n.black = 1;
    return n;
  }

  // ---------------------------------------------------------------------------------------------------------
  // The nights. Each brings one new thing; the first five are short.
  // ---------------------------------------------------------------------------------------------------------
  const LEVELS = [
    { name: 'Dusk', len: 22, plants: ['gas'], coins: 40, coach: 'Tap gas before the glowing hill arrives', key: 'gas',
      dem: [[0, 2], [3, 2], [5, 17], [15, 18], [17, 3], [22, 2]] },
    { name: 'The dam', len: 26, plants: ['gas', 'dam'], coins: 40, lake: 7, coach: 'The dam is instant, but the lake runs low', key: 'dam',
      dem: [[0, 2], [4, 2], [6, 17], [12, 18], [13.5, 39], [17, 40], [18.5, 18], [23, 17], [24.5, 3], [26, 3]] },
    { name: 'Slow coal', len: 32, plants: ['coal', 'gas'], coins: 50, coach: 'Coal needs ten seconds. Start it early', key: 'coal',
      dem: [[0, 3], [3, 3], [5, 17], [12, 18], [15, 54], [26, 56], [28, 18], [32, 16]] },
    { name: 'Battery', len: 28, plants: ['coal', 'batt'], coins: 30, cap: 120, start: { coal: 1 }, coach: 'Hold the battery to pour it out', key: 'batt',
      dem: [[0, 34], [4, 34], [5, 58], [7.5, 58], [8.5, 28], [13, 28], [14, 58], [16.5, 58], [17.5, 28], [22, 28], [23, 59], [25.5, 59], [26.5, 36], [28, 36]] },
    { name: 'Free wind', len: 30, plants: ['gas', 'dam'], coins: 40, lake: 8, coach: 'The green band is free wind', key: 'wind',
      wind: [[0, 0.9], [10, 0.9], [12, 0.05], [21, 0.05], [23, 0.9], [30, 0.9]], windMax: 20,
      dem: [[0, 16], [8, 18], [12, 20], [20, 22], [24, 34], [30, 36]] },
    { name: 'Sunset', len: 40, plants: ['coal', 'gas', 'batt'], coins: 50, coach: 'The sun is going down', key: 'sun',
      sun: [[0, 1], [4, 1], [16, 0]], sunMax: 25, dem: [[0, 20], [6, 22], [14, 38], [18, 52], [30, 54], [34, 46], [40, 42]] },
    { name: 'Halftime', len: 45, plants: ['coal', 'gas', 'dam', 'batt'], coins: 40, start: { coal: 1 }, lake: 8, coach: 'Halftime: every kettle in town at once', key: 'half',
      dem: [[0, 36], [10, 40], [18, 42], [19.5, 82], [27, 84], [28.5, 48], [36, 50], [40, 46], [45, 40]] },
    { name: 'Lightning', len: 45, plants: ['coal', 'gas', 'batt'], coins: 40, start: { coal: 1 }, coach: 'Tap a struck plant to reset it', key: 'bolt',
      dem: [[0, 34], [8, 40], [16, 46], [26, 50], [34, 44], [45, 38]], ev: [{ t: 17, k: 'bolt', u: 'coal' }, { t: 33, k: 'bolt', u: 'coal' }] },
    { name: 'Fallen line', len: 45, plants: ['coal', 'gas', 'dam', 'batt'], coins: 40, start: { coal: 1 }, coach: 'Drag the broken wire ends together', key: 'line',
      dem: [[0, 34], [10, 42], [18, 52], [30, 54], [38, 44], [45, 40]], ev: [{ t: 12, k: 'line', d: 2 }, { t: 30, k: 'line', d: 4 }] },
    { name: 'Gusts', len: 45, plants: ['coal', 'gas', 'dam', 'batt'], coins: 50, lake: 8, coach: 'Too much wind stops the wheels', key: 'gust',
      wind: [[0, 1], [7, 1], [8, 0], [12, 0], [13, 1], [24, 1], [25, 0], [31, 0], [32, 1], [45, 1]], windMax: 20,
      dem: [[0, 30], [10, 38], [22, 48], [34, 52], [45, 44]] }
  ];
  // from here on: made from numbers, each with a thought of its own
  const LATER = [
    ['Everybody home', { len: 55, base: 30, peak: 92, peakAt: 32, peakW: 26, start: 22, coins: 60 }],
    ['Little lake', { len: 50, base: 40, peak: 50, kettles: 5, kettleH: 22, lake: 4, coins: 50, startOn: { coal: 1 } }],
    ['Two turbines', { len: 50, base: 30, peak: 68, kettles: 3, kettleH: 16, plants: ['coal', 'gas', 'gas2', 'batt'], coins: 80 }],
    ['Frost', { len: 55, base: 64, peak: 78, start: 50, coins: 90, wobble: 0.06, plants: ['coal', 'gas', 'gas2', 'batt'], startOn: { coal: 1 } }],
    ['Eclipse', { len: 50, base: 44, peak: 76, peakAt: 27, peakW: 28, sun: 1, coins: 50, eclipse: 1 }],
    ['Extra time', { len: 60, base: 40, peak: 52, spikes: [[20, 36, 3.5], [44, 38, 4]], coins: 55, startOn: { coal: 1 } }],
    ['Storm front', { len: 55, base: 38, peak: 62, bolts: 2, lines: 1, coins: 55, startOn: { coal: 1 } }],
    ['Still air', { len: 55, base: 32, peak: 75, kettles: 2, coins: 35, plants: ['coal', 'gas', 'dam', 'batt'] }],
    ['Heat', { len: 55, base: 62, peak: 72, bolts: 1, boltAt: 'gas', coins: 70, startOn: { coal: 1 } }],
    ['Black start', { len: 60, base: 30, peak: 56, start: 30, black: 1, plants: ['diesel', 'coal', 'gas', 'batt'], coins: 70, stars: [0.9, 0.93] }],
    ['Windy evening', { len: 55, base: 38, peak: 92, wind: 1, windMax: 25, gusts: 3, coins: 60 }],
    ['Double bolt', { len: 55, base: 40, peak: 70, bolts: 3, coins: 55, startOn: { coal: 1 } }],
    ['Kettle night', { len: 55, base: 38, peak: 62, kettles: 7, kettleH: 26, coins: 55, plants: ['coal', 'gas', 'dam', 'batt'] }],
    ['Broken town', { len: 55, base: 36, peak: 70, lines: 3, coins: 55, startOn: { coal: 1 } }],
    ['Thin purse', { len: 55, base: 34, peak: 80, kettles: 2, coins: 30 }],
    ['Sleet', { len: 60, base: 54, peak: 86, wind: 0.8, gusts: 4, bolts: 1, coins: 60 }],
    ['Late peak', { len: 55, base: 26, peak: 90, peakAt: 44, peakW: 16, coins: 55 }],
    ['Two hills', { len: 60, base: 28, peak: 30, spikes: [[18, 44, 9], [44, 46, 9]], coins: 60 }],
    ['Long night', { len: 75, base: 44, peak: 88, kettles: 4, bolts: 2, lines: 2, wind: 0.7, gusts: 3, coins: 70 }],
    ['Final match', { len: 75, base: 46, peak: 72, spikes: [[24, 34, 4], [52, 38, 4], [66, 30, 3]], bolts: 2, lines: 1, wind: 0.6, gusts: 2, coins: 100, plants: ['coal', 'gas', 'gas2', 'dam', 'batt'] }]
  ];
  const COACH = { 'Two turbines': ['A second gas turbine', 'gas2'], 'Black start': ['All dark. Diesel first, then the rest', 'black'], 'Eclipse': ['An eclipse is coming', 'eclipse'] };
  LATER.forEach((x, i) => {
    const n = make('level:' + (LEVELS.length + 1), x[1]);
    if (x[1].eclipse) n.sun = [[0, 1], [20, 1], [24, 0], [30, 0], [34, 1], [44, 1], [50, 0.4]], n.sunMax = 25;
    n.name = x[0]; if (COACH[x[0]]) { n.coach = COACH[x[0]][0]; n.key = COACH[x[0]][1]; }
    LEVELS.push(n);
  });
  LEVELS.forEach((n, i) => { n.n = i + 1; n.ev = n.ev || []; });
  const COUNT = LEVELS.length;

  // the endless storm: night k of a run, harder each time
  function endless(seed, k, ups) {
    const r = K.rng('endless:' + seed + ':' + k), u = ups || {};
    const o = { len: 40, base: 26 + k * 4 + r.int(6), peak: 50 + k * 7 + r.int(10), kettles: 1 + (k >> 1), kettleH: 14 + k * 2, bolts: k >= 2 ? 1 + (k >> 2) : 0, lines: k >= 3 ? 1 + (k >> 3) : 0,
      wind: k >= 1 ? 0.6 + r() * 0.4 : 0, gusts: k >= 2 ? 1 + (k >> 2) : 0, coins: 60 + k * 6, plants: ['coal', 'gas'].concat(u.gas2 ? ['gas2'] : [], ['dam', 'batt']) };
    const n = make('endless:' + seed + ':' + k, o); n.name = 'Night ' + (k + 1); n.endless = 1; n.k = k; n.ev = n.ev || [];
    return n;
  }
  function daily(day) {
    const r = K.rng('nightgrid-daily:' + day);
    const n = make('daily:' + day, { len: 60, base: 28 + r.int(12), peak: 62 + r.int(16), kettles: 2 + r.int(3), kettleH: 14 + r.int(7), bolts: 1 + r.int(2), lines: r.int(2), wind: r() < 0.6 ? 0.8 : 0, gusts: 2, coins: 55, sun: r() < 0.3 ? 1 : 0 });
    n.name = 'Daily storm'; n.day = day; n.ev = n.ev || [];
    return n;
  }

  // ---------------------------------------------------------------------------------------------------------
  // The rules
  // ---------------------------------------------------------------------------------------------------------
  function newNight(spec, o) {
    o = o || {};
    const ups = o.ups || {}, dk = DIFF[o.diff] || DIFF.normal;
    const S = { spec, t: 0, len: spec.len, coins: spec.coins, ups, dk, units: {}, batt: null, dist: [], strain: 0, relight: 0,
      served: 0, total: 0, TOT: 0, over: null, fx: [], hist: [], steady: 0, combo: 0, offband: 0, bonus: 0, waste: 0, ev: spec.ev.map(e => Object.assign({}, e)), darkFor: 0, lake: 1, S: 0, D: 0 };
    const plants = spec.plants.concat(ups.gas2 && spec.plants.indexOf('gas2') < 0 && spec.plants.indexOf('gas') >= 0 ? ['gas2'] : []);
    ORDER.forEach(id => {
      if (plants.indexOf(id) < 0) return;
      if (id === 'batt') { const cap = (spec.cap || 100) * (ups.batt ? 1.7 : 1); S.batt = { e: cap * (spec.batt0 == null ? 1 : spec.batt0), cap, hold: false, p: 0, in: 0 }; return; }
      const on = spec.start && spec.start[id];
      S.units[id] = { id, st: on ? 'on' : 'off', k: 0, p: on ? UNIT[id].out : 0, trip: 0, was: '' };
    });
    S.lakeCap = (spec.lake || 10) * (ups.lake ? 1.7 : 1);
    for (let i = 0; i < 6; i++) S.dist.push({ lit: !spec.black, broken: false, at: 0 });
    for (let t = 0; t < spec.len; t += DT) S.TOT += demandAt(S, t) * DT;
    return S;
  }
  const warmOf = (S, id) => (id === 'coal' && S.ups.boiler ? 6.5 : (id === 'gas' || id === 'gas2') && S.ups.quick ? 0.8 : UNIT[id].warm);
  const outOf = id => UNIT[id].out;
  function demandAt(S, t) { return curve(S.spec.dem, t); }
  function freeAt(S, t) {
    const sp = S.spec;
    return (sp.wind ? curve(sp.wind, t) * ((sp.windMax || 20) + (S.ups.wind ? 10 : 0)) : 0) + (sp.sun ? curve(sp.sun, t) * (sp.sunMax || 25) : 0);
  }
  const litShare = S => S.dist.reduce((s, d, i) => s + (d.lit ? W[i] : 0), 0);
  // what is committed now, as it will be at time τ (no battery): the dotted line ahead
  function promised(S, tau) {
    let v = freeAt(S, tau);
    Object.keys(S.units).forEach(id => {
      const u = S.units[id], dt = tau - S.t;
      if (u.st === 'on') v += id === 'dam' ? (S.lake * S.lakeCap > dt ? outOf(id) : 0) : outOf(id);
      else if (u.st === 'warm' && dt >= warmOf(S, id) - u.k) v += outOf(id);
    });
    return v;
  }
  // a touch: { k: 'tap', u } · { k: 'hold', on } · { k: 'fix', d } · { k: 'start' }
  function act(S, a) {
    if (S.over) return false;
    if (a.k === 'hold') { if (S.batt) S.batt.hold = !!a.on; return !!S.batt; }
    if (a.k === 'fix') { const d = S.dist[a.d]; if (!d || !d.broken) return false; d.broken = false; d.at = S.t; S.relight = Math.max(S.relight, 0.6); S.fx.push({ k: 'fixed', d: a.d }); return true; }
    if (a.k !== 'tap') return false;
    const u = S.units[a.u]; if (!u) return false;
    if (u.st === 'trip') { u.st = u.was; u.trip = 0; if (u.st === 'on') u.p = outOf(u.id) * 0.6; S.fx.push({ k: 'reset', u: u.id }); return true; }
    if (u.st === 'off') {
      if (S.spec.black && u.id !== 'diesel' && !(S.units.diesel && S.units.diesel.st === 'on') && supplyNow(S) < 5) { S.fx.push({ k: 'nospark', u: u.id }); return false; }
      if (u.id === 'dam' && S.lake <= 0.01) { S.fx.push({ k: 'empty', u: u.id }); return false; }
      if (UNIT[u.id].cost && S.coins <= 0) { S.fx.push({ k: 'broke', u: u.id }); return false; }
      u.st = warmOf(S, u.id) > 0 ? 'warm' : 'on'; u.k = 0; S.fx.push({ k: 'start', u: u.id });
    } else { u.st = 'off'; u.k = 0; S.fx.push({ k: 'stop', u: u.id }); }
    return true;
  }
  function supplyNow(S) { return Object.keys(S.units).reduce((s, id) => s + S.units[id].p, 0) + freeAt(S, S.t) + (S.batt ? S.batt.p : 0); }
  function step(S, dt) {
    dt = dt || DT;
    if (S.over) return;
    const t = S.t, sp = S.spec;
    // the storm
    S.ev.forEach(e => {
      if (e.done) return;
      if (e.k === 'bolt' && !e.aim && t >= e.t - WARN) {
        const run = id => S.units[id] && (S.units[id].st === 'on' || S.units[id].st === 'warm');
        e.aim = run(e.u) ? e.u : Object.keys(S.units).filter(run).sort((a, b) => outOf(b) - outOf(a))[0] || '-';
        S.fx.push({ k: 'warn', u: e.aim });
      }
      if (t < e.t) return;
      e.done = true;
      if (e.k === 'bolt') { const u = S.units[e.aim]; if (u && (u.st === 'on' || u.st === 'warm')) { u.was = u.st; u.st = 'trip'; u.trip = TRIP * S.dk.trip; u.p = 0; S.fx.push({ k: 'bolt', u: u.id }); } else S.fx.push({ k: 'bolt', u: '' }); }
      if (e.k === 'line') { const d = S.dist[e.d]; d.broken = true; d.lit = false; d.at = t; S.fx.push({ k: 'line', d: e.d }); }
    });
    // the plants
    let costs = 0;
    Object.keys(S.units).forEach(id => {
      const u = S.units[id], U = UNIT[id];
      if (u.st === 'warm') { u.k += dt; if (u.k >= warmOf(S, id)) { u.st = 'on'; S.fx.push({ k: 'ready', u: id }); } }
      if (u.st === 'trip') { u.trip -= dt; if (u.trip <= 0) { u.st = 'off'; u.k = 0; S.fx.push({ k: 'lost', u: id }); } }
      if (id === 'dam' && u.st === 'on' && S.lake <= 0) { u.st = 'off'; S.fx.push({ k: 'empty', u: id }); }
      const want = u.st === 'on' ? U.out : 0;
      u.p = want > u.p ? Math.min(want, u.p + U.out / U.ramp * dt) : Math.max(want, u.p - U.out / 0.3 * dt);
      if (id === 'dam' && u.p > 0) S.lake = Math.max(0, S.lake - (u.p / U.out) * dt / S.lakeCap);
      if (u.st === 'on' || u.st === 'warm') costs += U.cost * dt;
    });
    S.coins = Math.max(0, S.coins - costs);
    if (S.coins <= 0) Object.keys(S.units).forEach(id => { const u = S.units[id]; if (UNIT[id].cost >= 0.5 && (u.st === 'on' || u.st === 'warm')) { u.st = 'off'; S.fx.push({ k: 'broke', u: id }); } });
    // the town
    const dem = demandAt(S, t), D = dem * litShare(S);
    let sup = freeAt(S, t); Object.keys(S.units).forEach(id => { sup += S.units[id].p; });
    const B = S.batt;
    if (B) {
      B.p = 0; B.in = 0;
      const gap = D - sup;
      if (B.hold) { if (B.e > 0) { B.p = Math.min(UNIT.batt.out, B.e / dt); B.e -= B.p * dt; } }
      else if (gap < 0 && B.e < B.cap) { B.in = Math.min(-gap, 30, (B.cap - B.e) / dt / 0.9); B.e += B.in * 0.9 * dt; }
    }
    const S0 = sup + (B ? B.p - B.in : 0);
    S.S = S0 + (B ? B.in : 0); S.D = D; S.dem = dem;
    // short: windows flicker, then a district goes dark
    const frac = D > 0 ? (D - S0 - TOL) / D : 0;
    if (frac > 0.03) S.strain += dt * (frac - 0.03) * 5 * S.dk.strain * (S.ups.line ? 0.65 : 1);
    else S.strain = Math.max(0, S.strain - dt * 0.7);
    if (S.strain >= 1) {
      const d = SHED.find(i => S.dist[i].lit);
      if (d != null) { S.dist[d].lit = false; S.dist[d].at = t; S.fx.push({ k: 'dark', d }); }
      S.strain = 0.25;
    }
    // room to spare: the next dark district comes back
    const back = SHED.slice().reverse().find(i => !S.dist[i].lit && !S.dist[i].broken);
    if (back != null && S0 + (B && S.batt.hold ? Math.min(UNIT.batt.out - B.p, B.e / dt) : 0) - D >= dem * W[back] * 0.9 && S.strain < 0.3) {
      S.relight += dt;
      if (S.relight >= 0.8) { S.dist[back].lit = true; S.dist[back].at = t; S.relight = 0; S.fx.push({ k: 'light', d: back }); }
    } else S.relight = Math.max(0, S.relight - dt);
    // too much: money burns
    const over = S0 - D - (0.12 * D + 3);
    if (over > 0) { const w = over * 0.1 * dt; S.coins = Math.max(0, S.coins - w); S.waste += w; S.wasting = over; } else S.wasting = 0;
    // in the band: a steady hand earns a coin now and then
    if (D > 0 && Math.abs(S0 - D) <= 0.12 * D + 2 && S.strain < 0.05) {
      S.offband = 0; S.steady += dt;
      if (S.steady >= 4) { S.steady -= 4; S.combo++; const c = Math.min(S.combo, 3); S.coins += c; S.bonus += c; S.fx.push({ k: 'bonus', n: c, combo: S.combo }); }
    } else { S.offband += dt; if (S.offband > 0.6) { if (S.combo) S.fx.push({ k: 'break' }); S.combo = 0; S.steady = 0; } }
    S.served += Math.min(S0 + TOL, D) * dt; S.total += dem * dt;
    S.hist.push([t, S0, D, frac > 0.03 ? 1 : over > 0 ? 2 : 0]);
    if (S.hist.length > (BEHIND + 1) / DT) S.hist.shift();
    S.t = +(t + dt).toFixed(4);
    // the end
    const need = (sp.stars || [0.88, 0.95])[0];
    S.darkFor = S.dist.every(d => !d.lit) ? S.darkFor + dt : 0;
    if ((S.served + (S.TOT - S.total)) / S.TOT < need - 1e-9 || (!sp.black && S.darkFor > 2)) { S.over = 'dark'; S.fx.push({ k: 'over' }); return; }
    if (S.t >= sp.len - 1e-6) { S.over = 'dawn'; S.fx.push({ k: 'dawn' }); }
  }
  const lit = S => (S.total > 0 ? S.served / S.total : 1);
  function stars(S, gold) {
    if (S.over !== 'dawn') return 0;
    const th = S.spec.stars || [0.88, 0.95], l = lit(S);
    if (l < th[0]) return 0;
    if (l < th[1]) return 1;
    return gold != null && Math.round(S.coins) >= gold ? 3 : 2;
  }

  // ---------------------------------------------------------------------------------------------------------
  // The robot operator: looks at the true night ahead and plays it well. For the tests and the gold coins.
  // ---------------------------------------------------------------------------------------------------------
  function robot(S, o) {
    o = o || {};
    const out = [], t = S.t, U = S.units, maxOver = (a, b, f) => { let m = -1e9; for (let x = a; x <= b; x += 0.25) m = Math.max(m, f(x)); return m; };
    const need = x => demandAt(S, x) * (o.blind ? 1 : 1) - freeAt(S, x);
    const runs = id => U[id] && (U[id].st === 'on' || U[id].st === 'warm');
    S.ev.forEach(e => { if (e.k === 'line' && e.done && S.dist[e.d].broken && t - e.t > 0.5) out.push({ k: 'fix', d: e.d }); });
    Object.keys(U).forEach(id => { if (U[id].st === 'trip' && U[id].trip < TRIP * S.dk.trip - 0.4) out.push({ k: 'tap', u: id }); });
    if (U.diesel && U.diesel.st === 'off' && !(runs('coal') && U.coal.st === 'on')) out.push({ k: 'tap', u: 'diesel' });
    if (U.diesel && U.diesel.st === 'on' && U.coal && U.coal.st === 'on' && U.coal.p >= 39 && need(t) < 40 + (runs('gas') ? 20 : 0) - 4) out.push({ k: 'tap', u: 'diesel' });
    const cw = U.coal ? warmOf(S, 'coal') : 0;
    if (U.coal) {
      if (U.coal.st === 'off' && maxOver(t + cw, t + cw + 6, need) >= 27) out.push({ k: 'tap', u: 'coal' });
      else if (U.coal.st === 'on' && maxOver(t, t + cw + 3, need) < 27) out.push({ k: 'tap', u: 'coal' });
    }
    const coalAt = x => (U.coal && ((U.coal.st === 'on' && (x - t < 0.3 || maxOver(x, x + cw + 3, need) >= 27)) || (U.coal.st === 'warm' && x - t >= cw - U.coal.k)) ? 40 : 0) + (U.diesel && U.diesel.st === 'on' ? 10 : 0);
    ['gas', 'gas2'].forEach((id, j) => {
      if (!U[id]) return;
      const other = x => (j === 1 && runs('gas') ? 20 : 0), gw = warmOf(S, id);
      const rest = x => need(x) - coalAt(x) - other(x);
      if (U[id].st === 'off' && maxOver(t + gw, t + gw + 0.75, rest) > 6 + (S.batt ? 3 : 0) && S.coins > 3) out.push({ k: 'tap', u: id });
      else if (U[id].st === 'on' && maxOver(t, t + gw + 1.5, rest) < 5 ) out.push({ k: 'tap', u: id });
    });
    if (U.dam) {
      const r = need(t + 0.3) - coalAt(t) - (runs('gas') ? (U.gas.st === 'on' ? U.gas.p : 0) : 0) - (runs('gas2') && U.gas2.st === 'on' ? U.gas2.p : 0) - (S.batt && S.batt.e > 20 ? 12 : 0);
      if (U.dam.st === 'off' && r > 9 && S.lake > 0.05) out.push({ k: 'tap', u: 'dam' });
      else if (U.dam.st === 'on' && r < 4) out.push({ k: 'tap', u: 'dam' });
    }
    if (S.batt) { const gap = S.D - S.S + (S.batt.p || 0) - (S.batt.in || 0); out.push({ k: 'hold', on: S.batt.e > 1 && (S.batt.hold ? gap > 4 : gap > 9) }); }
    return out;
  }
  // a whole night by the robot → the night at dawn (or dark)
  function autoplay(spec, o) {
    const S = newNight(spec, o);
    let guard = 0;
    while (!S.over && guard++ < 100000) { robot(S, o).forEach(a => { if (a.k !== 'hold' || !!S.batt.hold !== a.on) act(S, a); }); step(S); S.fx.length = 0; }
    return S;
  }
  // the coins for a third star: four fifths of what the robot keeps (worked out once for the levels: GOLDS; the test checks them)
  const goldOf = S => Math.round(S.coins * 0.8);
  const GOLDS = [20,16,9,29,23,16,11,15,15,11,22,36,12,0,10,37,44,1,24,13,0,36,7,39,1,13,6,5,16,4];
  const gold = spec => (spec.n && GOLDS[spec.n - 1] != null ? GOLDS[spec.n - 1] : goldOf(autoplay(spec, {})));

  // ---------------------------------------------------------------------------------------------------------
  // What is kept: { at: next night to play, st: { night: stars }, best: { night: coins }, eb: endless best, d: { day: [stars, coins] } }
  // (an older version kept forty nights with a town fund and a journal: stars of nights that remain stay)
  // ---------------------------------------------------------------------------------------------------------
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d);
    const o = { at: 1, st: {}, best: {}, eb: raw.v === 2 ? num(raw.eb, 0, 9999, 0) : 0, d: {} };
    Object.keys(raw.st || {}).forEach(k => { if (/^\d+$/.test(k) && +k >= 1 && +k <= COUNT) { const v = num(raw.st[k], 0, 3, 0); if (v) o.st[k] = v; } });
    Object.keys(raw.best || {}).forEach(k => { if (/^\d+$/.test(k) && +k >= 1 && +k <= COUNT && raw.v === 2) o.best[k] = num(raw.best[k], 0, 1e6, 0); });
    const top = Object.keys(o.st).reduce((m, k) => Math.max(m, +k), 0);
    o.at = clamp(Math.max(num(raw.at, 1, 999, 1), top + 1), 1, COUNT);
    if (raw.v === 2) Object.keys(raw.d || {}).forEach(k => { const v = raw.d[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) o.d[k] = [num(v[0], 0, 3, 0), num(v[1], 0, 1e6, 0)]; });
    o.v = 2;
    return o;
  }
  function merge(a, b) {
    const o = clean({ v: 2, at: Math.max(a.at, b.at), eb: Math.max(a.eb, b.eb) });
    [a, b].forEach(x => {
      Object.keys(x.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, x.st[k]); });
      Object.keys(x.best).forEach(k => { o.best[k] = Math.max(o.best[k] || 0, x.best[k]); });
      Object.keys(x.d).forEach(k => { const y = o.d[k]; if (!y || x.d[k][0] > y[0] || (x.d[k][0] === y[0] && x.d[k][1] > y[1])) o.d[k] = x.d[k].slice(); });
    });
    return o;
  }

  const Game = { DT, AHEAD, BEHIND, WARN, TRIP, UNIT, ORDER, W, SHED, DIFF, UPS, LEVELS, COUNT, curve, make, endless, daily, newNight, act, step, demandAt, freeAt, promised, warmOf, litShare,
    lit, stars, robot, autoplay, gold, goldOf, GOLDS, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================================================
  // The widget
  // =========================================================================================================
  Cade.loadCSS('nightgrid.css');
  const ID = 'nightgrid';
  const TONE = { coal: '#ff8a3d', gas: '#5aa8ff', gas2: '#5aa8ff', dam: '#3ccbe6', batt: '#9ee35e', diesel: '#d9ab6c' };
  const LABEL = { coal: 'Coal', gas: 'Gas', gas2: 'Gas', dam: 'Dam', batt: 'Battery', diesel: 'Diesel' };
  const HILL = '#ff7eb0', FREE = '#46d6a0', LINE = '#eef7ff', SHORT = '#ff5b4d', WASTE = '#ffc23d';
  const ROMAN = ['coal', 'gas', 'gas2', 'dam', 'diesel'];

  function open() {
    let G = null, R = null, town = null, parts = [], shake = 0, flashA = 0, bolt = null, wire = null, press = {}, keyHold = false, ptrHold = null, bot = null;
    const F = K.panel({
      id: ID, title: '💡 The Night Grid', game: true, sound: true, size: [780, 700],
      html: '<div class="ck-stage ng-stage"><canvas class="ck-hold" role="img" aria-label="A town at night. The glowing hill is what it wants, the bright line is what your plants make"></canvas></div>',
      head: [{ id: 'levels', icon: 'grid', title: 'Nights', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Endless storm', icon: 'bolt', run: () => startEndless() },
        { label: D.state.d[K.dayKey()] ? 'Daily storm: done' : 'Daily storm', icon: 'calendar', run: () => startDaily() },
        { label: 'Restart this night', icon: 'restart', run: () => again() }],
      help: '<p>Keep the bright line on the glowing hill: the hill is what the town wants.</p><p>Below it, windows flicker and districts go dark. Far above it, coins burn.</p>' +
        '<p>Coal is strong but needs ten seconds. Gas is quick but costs coins. The dam is instant until its lake is empty.</p><p>Hold the battery to pour it out; it refills from what is too much.</p>' +
        '<p>Tap a struck plant to reset it. Drag a broken wire’s ends together. Keys: 1–6 for the plants.</p>',
      layout: () => place(), save: () => D.save(), pause: () => { if (G) G.hold = true; }, resume: () => { if (G) G.hold = false; kick(); },
      back: () => { if (G && G.run && !G.S.over && !G.paused) { setPause(true); return true; } return false; },
      keys(k) {
        if (!G || !R) return false;
        if (G.S.over && G.endTap) { G.endTap(); return true; }
        const i = '123456'.indexOf(k);
        if (i >= 0 && R.tiles[i]) { if (R.tiles[i].id !== 'batt') tapPlant(R.tiles[i].id); return true; }
        if (k === 'f') { const d = G.S.dist.findIndex(x => x.broken); if (d >= 0) fix(d); return true; }
        if (k === ' ' || k === 'p' || k === 'Enter') { if (!G.run) begin(); else setPause(!G.paused); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => {});
    const P = K.prefs(ID, { diff: 'normal', calm: 0, last: null });
    if (!DIFF[P.diff]) P.set('diff', 'normal');
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    const kick = () => L.start();

    // ---- nights
    function setUp(spec, mode, extra) {
      F.unsheet();
      const S = Game.newNight(spec, { diff: P.diff, ups: extra && extra.ups });
      G = Object.assign({ spec, mode, S, run: false, acc: 0, paused: false, hold: false, hitstop: 0, slow: 0, flick: 0, dawn: 0, darkAt: 0, endTap: null, fx: [] }, extra || {});
      parts = []; bolt = null; wire = null; keyHold = false; ptrHold = null; bot = null;
      if (mode === 'level') P.set('last', { mode, n: spec.n }); else if (mode === 'daily') P.set('last', { mode, day: spec.day });
      if (mode === 'daily' && !G.gold) { bot = { S: Game.newNight(spec, {}) }; }
      place();
      if (spec.coach) F.coach(spec.coach, spec.key, { at: 'top' }); else F.coach.done();
      draw(performance.now());
    }
    const startLevel = n => setUp(LEVELS[clamp(n, 1, COUNT) - 1], 'level', { gold: Game.gold(LEVELS[clamp(n, 1, COUNT) - 1]) });
    const startDaily = () => setUp(daily(K.dayKey()), 'daily', {});
    function startEndless(run) {
      run = run || { seed: K.uid(), k: 0, ups: {} };
      setUp(endless(run.seed, run.k, run.ups), 'endless', { endless: run, ups: run.ups });
    }
    function again() {
      if (!G) return startLevel(D.state.at);
      if (G.mode === 'endless') return G.S.over === 'dawn' ? null : startEndless();
      if (G.mode === 'daily') return startDaily();
      startLevel(G.spec.n);
    }
    function begin() { if (!G || G.run || G.S.over) return; G.run = true; kick(); }
    function setPause(on) { if (!G) return; G.paused = !!on; if (!on) kick(); draw(performance.now()); }

    // ---- what a finger does
    function tapPlant(id) {
      if (!G || G.S.over) return;
      begin();
      const u = G.S.units[id], was = u && u.st;
      const ok = Game.act(G.S, { k: 'tap', u: id });
      press[id] = performance.now();
      eat();
      if (ok) F.play(was === 'trip' ? 'clear' : was === 'off' ? 'tap' : 'tock', { up: was === 'off' ? 2 : 0 });
      else F.play('bad');
      kick();
    }
    function holdBatt(on) {
      if (!G || !G.S.batt || G.S.over) return;
      if (on) begin();
      if (!!G.S.batt.hold === !!on) return;
      Game.act(G.S, { k: 'hold', on });
      press.batt = performance.now();
      if (on) { F.play('pour', { loud: 0.7 }); if (G.spec.key === 'batt') F.coach.done(); }
      kick();
    }
    function fix(d) {
      if (!G || !Game.act(G.S, { k: 'fix', d })) return;
      eat();
      F.play('clear'); G.hitstop = 0.06;
      const e = R.poles; burst((e[d] + e[d + 1]) / 2, R.wireY, '#bfe3ff', 16);
    }
    K.drag(C.el, {
      many: true,
      down(p) {
        if (!G || !R) return;
        if (G.S.over) { if (G.endTap) G.endTap(); return; }
        if (G.paused) { setPause(false); return; }
        const t = R.tiles.find(b => p.x >= b.x - 3 && p.x <= b.x + b.w + 3 && p.y >= b.y - 3 && p.y <= b.y + b.h + 3);
        if (t) { p.tile = t.id; if (t.id === 'batt') { ptrHold = p.id; holdBatt(true); } else tapPlant(t.id); return; }
        const end = wireEnd(p.x, p.y);
        if (end) { wire = { d: end.d, side: end.side, x: p.x, y: p.y }; begin(); kick(); return; }
        begin();
      },
      move(p) { if (wire && !p.tile) { wire.x = p.x; wire.y = p.y; const o = otherEnd(wire); if (o && Math.hypot(o[0] - p.x, o[1] - p.y) < 30) { const d = wire.d; wire = null; fix(d); } } },
      up(p) {
        if (p.tile === 'batt' && ptrHold === p.id) { ptrHold = null; if (!keyHold) holdBatt(false); }
        if (wire && !p.tile) { const o = otherEnd(wire), d = wire.d; wire = null; if (o && Math.hypot(o[0] - p.x, o[1] - p.y) < 56) fix(d); }
      },
      cancel(p) { if (p.tile === 'batt' && ptrHold === p.id) { ptrHold = null; if (!keyHold) holdBatt(false); } wire = null; }
    });
    const bkey = e => {
      if (!G || !R || F.busy || F.min || e.repeat || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
      const i = R.tiles.findIndex(b => b.id === 'batt');
      if (i < 0 || (e.key !== 'b' && e.key !== String(i + 1))) return;
      if (e.type === 'keydown') { keyHold = true; holdBatt(true); } else { keyHold = false; if (ptrHold == null) holdBatt(false); }
    };
    F.on(document, 'keydown keyup', bkey);
    // the ends of a broken wire, where the finger may take them
    function wireEnds(d) {
      const a = R.poles[d], b = R.poles[d + 1], y = R.wireY, sag = Math.min(R.townH * 0.22, 34);
      return [[a + (b - a) * 0.22, y + sag], [b - (b - a) * 0.22, y + sag]];
    }
    function wireEnd(x, y) {
      let best = null;
      G.S.dist.forEach((z, d) => { if (!z.broken) return; wireEnds(d).forEach((e, side) => { const k = Math.hypot(e[0] - x, e[1] - y); if (k < 46 && (!best || k < best.k)) best = { d, side, k }; }); });
      return best;
    }
    const otherEnd = w => (G.S.dist[w.d] && G.S.dist[w.d].broken ? wireEnds(w.d)[1 - w.side] : null);

    // ---- time
    function frame(dt, now) {
      if (!G) return L.stop();
      const S = G.S;
      if (G.run && !G.paused && !G.hold && !S.over) {
        let k = dt * (G.slow > 0 && !K.still() ? 0.55 : 1);
        if (G.hitstop > 0) { G.hitstop -= dt; k = 0; }
        G.acc += k;
        let n = 0;
        while (G.acc >= DT && !S.over && n++ < 6) { G.acc -= DT; Game.step(S); eat(); }
        G.slow = S.strain > 0.72 && S.strain < 1 ? 0.3 : Math.max(0, G.slow - dt);
        if (bot) for (let i = 0; i < 25 && !bot.S.over; i++) { Game.robot(bot.S).forEach(a => { if (a.k !== 'hold' || !!bot.S.batt.hold !== a.on) Game.act(bot.S, a); }); Game.step(bot.S); bot.S.fx.length = 0; }
        if (G.spec.key && /^(wind|sun|gust|half|eclipse)$/.test(G.spec.key) && S.t > 9) F.coach.done();
      }
      if (S.over === 'dawn') G.dawn = Math.min(1, G.dawn + dt / 0.9);
      shake = Math.max(0, shake - dt * 30); flashA = Math.max(0, flashA - dt * 2.4); if (bolt) { bolt.t -= dt; if (bolt.t <= 0) bolt = null; }
      parts = parts.filter(q => (q.life -= dt) > 0);
      parts.forEach(q => { if (q.to) { const k = 1 - q.life / q.max; q.x = q.x0 + (q.to[0] - q.x0) * k * k; q.y = q.y0 + (q.to[1] - q.y0) * k * k - Math.sin(k * 3.14) * 30; } else { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g == null ? 260 : q.g) * dt; } });
      draw(now);
      const busy = (G.run && !S.over && !G.paused) || parts.length || shake || flashA || bolt || wire || (S.over === 'dawn' && G.dawn < 1) || Object.keys(press).some(id => now - press[id] < 260) || (S.over === 'dark' && now - G.darkAt < 900);
      if (!busy) L.stop();
    }
    // what the rules said happened: sound, dust, numbers
    function eat() {
      const S = G.S, sp = G.spec;
      S.fx.forEach(f => {
        const tile = f.u && R.tiles.find(b => b.id === f.u);
        if (f.k === 'start') { if (sp.key && (sp.key === f.u || (sp.key === 'black' && f.u === 'diesel'))) F.coach.done(); }
        else if (f.k === 'ready') { F.play('go', { loud: 0.7 }); if (tile) burst(tile.x + tile.w / 2, tile.y + tile.h * 0.4, TONE[f.u], 10); }
        else if (f.k === 'dark') { F.play('thud', { loud: 1.4 }); F.buzz(20); G.hitstop = 0.06; shake = K.still() ? 0 : 5; const z = town.d[f.d]; burst(z.cx, z.top + 10, '#9fd0ff', 14); }
        else if (f.k === 'light') { F.play('pop', { up: 5 }); }
        else if (f.k === 'bonus') { F.play('coin', { up: Math.min(10, f.combo * 2) }); fly(f.n); }
        else if (f.k === 'warn') { F.play('roll', { loud: 0.6 }); thunder(0.1, 0.12); }
        else if (f.k === 'bolt') {
          thunder(0, 0.4); F.play('hit', { loud: 1.2 }); G.hitstop = 0.08; shake = K.still() ? 0 : 9; flashA = P.calm || K.still() ? 0 : 0.9;
          const t = f.u && R.tiles.find(b => b.id === f.u);
          bolt = { t: 0.35, pts: zig(t ? t.x + t.w / 2 : R.scene.x + R.scene.w * 0.6, t ? t.y + 6 : R.groundY) };
          if (t) burst(t.x + t.w / 2, t.y + t.h / 2, '#fff6a0', 18);
        }
        else if (f.k === 'reset') { if (sp.key === 'bolt') F.coach.done(); }
        else if (f.k === 'lost') { F.play('bad'); }
        else if (f.k === 'line') { F.play('hit'); thunder(0, 0.2); shake = K.still() ? 0 : 4; const e = wireEnds(f.d); burst((e[0][0] + e[1][0]) / 2, R.wireY, '#cfe8ff', 18); }
        else if (f.k === 'fixed') { if (sp.key === 'line') F.coach.done(); }
        else if (f.k === 'nospark') { F.flash('Diesel first', 900, 0.62); }
        else if (f.k === 'empty') { F.play('bad'); }
        else if (f.k === 'broke') { F.flash('Out of coins', 900, 0.62); F.play('bad'); }
        else if (f.k === 'break') { }
        else if (f.k === 'over') { G.darkAt = performance.now(); lost(); }
        else if (f.k === 'dawn') { won(); }
      });
      S.fx.length = 0;
      // money burning: little coins fall off the line now and then
      if (S.wasting > 0 && R && Math.random() < Math.min(0.5, S.wasting / 40)) { const y = yOf(S.S); parts.push({ x: R.nowX + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 60, life: 0.8, max: 0.8, c: WASTE, s: 2.5, coin: 1 }); }
    }
    function burst(x, y, c, n) { if (K.still()) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 160; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.35 + Math.random() * 0.35, max: 0.7, c, s: 1.5 + Math.random() * 2 }); } }
    function fly(n) { const x = R.nowX, y = yOf(G.S.S); parts.push({ x0: x, y0: y, x, y, to: [R.coinX, R.hudY], life: 0.7, max: 0.7, c: '#ffd34d', s: 5, text: '+' + n }); }
    function zig(x, y) { const pts = [[x + (Math.random() - 0.5) * 60, R.scene.y]], n = 7; for (let i = 1; i <= n; i++) pts.push([x + (i < n ? (Math.random() - 0.5) * 40 : 0), R.scene.y + (y - R.scene.y) * i / n]); return pts; }
    function thunder(after, loud) {
      if (!F.soundOn) return;
      const ac = K.audio(); if (!ac) return;
      try {
        const len = Math.floor(ac.sampleRate * 1.6), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
        let v = 0; for (let i = 0; i < len; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = v * 6; }
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t0 = ac.currentTime + after;
        s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 240; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(loud, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.5);
        s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t0); s.stop(t0 + 1.6);
      } catch (e) {}
    }

    // ---- the end of a night
    function lost() {
      F.play('lose'); F.buzz(40); shake = K.still() ? 0 : 7;
      F.coach.done();
      const S = G.S;
      if (G.mode === 'endless') {
        const nights = G.endless.k, best = Math.max(D.state.eb, nights), nb = nights > D.state.eb;
        D.state.eb = best; D.save();
        G.endText = ['The storm won', K.plural(nights, 'night') + (nb ? ' · new best' : ' · best ' + best)];
      } else G.endText = ['Lights out', 'Tap to try again'];
      G.endTap = () => { if (performance.now() - G.darkAt > 350) again(); };
      kick();
    }
    function won() {
      const S = G.S, lit = Math.round(Game.lit(S) * 100), coins = Math.round(S.coins);
      F.play('win'); F.coach.done();
      G.endTap = null;
      const show = fn => F.later(fn, K.still() ? 60 : 700);
      if (G.mode === 'endless') {
        const run = G.endless, left = Object.keys(UPS).filter(k => !run.ups[k]), r = K.rng(run.seed + ':pick:' + run.k), pick = r.shuffle(left).slice(0, 3);
        D.state.eb = Math.max(D.state.eb, run.k + 1); D.save();
        const pickSheet = () => {
          const next = up => startEndless({ seed: run.seed, k: run.k + 1, ups: Object.assign({}, run.ups, up ? { [up]: 1 } : {}) });
          const s = F.sheet({ mid: true, cls: 'ng-picks', title: 'Night ' + (run.k + 1) + ' survived', stay: true,
            html: '<div class="ng-pick">' + (pick.length ? pick.map(k => '<button class="ck-b" data-up="' + k + '">' + K.icon(k === 'boiler' ? 'flame' : k === 'line' ? 'link' : k === 'lake' ? 'layers' : 'bolt') + '<span>' + K.esc(UPS[k].name) + '</span></button>').join('') : '<button class="ck-b go" data-up="">Next night</button>') + '</div>' });
          s.qa('[data-up]').forEach(b => b.addEventListener('click', () => { F.play('star'); next(b.dataset.up); }));
        };
        G.endTap = () => { if (!F.busy) pickSheet(); };
        return show(pickSheet);
      }
      const g = G.gold != null ? G.gold : bot && bot.S.over ? Game.goldOf(bot.S) : Math.max(1, Math.round(G.spec.coins * 0.3)), st = Game.stars(S, g);
      if (G.mode === 'daily') {
        const day = G.spec.day, was = D.state.d[day], better = !was || st > was[0] || (st === was[0] && coins > was[1]);
        if (better) D.state.d[day] = [st, coins];
        D.save(); K.daily(ID, '★'.repeat(st) + '☆'.repeat(3 - st) + ' ' + coins + ' coins');
        G.endTap = () => { if (!F.busy) startLevel(D.state.at); };
        return show(() => F.result({ title: 'Daily storm', stars: st, rows: [['Lit', lit + '%'], ['Coins', coins + ' / ' + g, better && !!was], ['Streak', K.plural(K.streak(D.state.d).cur, 'day')]], party: st === 3,
          buttons: [{ label: 'Again', icon: 'restart', run: () => { startDaily(); return false; } }, { label: 'Nights', go: true, run: () => { startLevel(D.state.at); return false; } }] }));
      }
      const n = G.spec.n, was = D.state.st[n] || 0, bestWas = D.state.best[n];
      D.state.st[n] = Math.max(was, st);
      if (st && (bestWas == null || coins > bestWas)) D.state.best[n] = coins;
      if (st && n === D.state.at && n < COUNT) D.state.at = n + 1;
      D.save();
      const next = n < COUNT ? [{ label: 'Next', go: true, run: () => { startLevel(n + 1); return false; } }] : [{ label: 'Endless storm', go: true, run: () => { startEndless(); return false; } }];
      G.endTap = () => { if (!F.busy) startLevel(st && n < COUNT ? n + 1 : n); };
      show(() => F.result({ title: G.spec.name, stars: st, rows: [['Lit', lit + '%'], ['Coins', coins + ' / ' + g, st > 0 && bestWas != null && coins > bestWas]], party: st === 3 && was < 3,
        buttons: [{ label: 'Again', icon: 'restart', run: () => { startLevel(n); return false; } }].concat(next) }));
    }

    // ---- sheets
    function levels() {
      const st = D.state, top = st.at;
      const cells = LEVELS.map(l => { const n = l.n, open = n <= top; return '<button class="ck-cell' + (st.st[n] ? ' done' : '') + '"' + (G && G.mode === 'level' && G.spec.n === n ? ' aria-current="true"' : '') + (open ? '' : ' disabled') + ' data-n="' + n + '"><b>' + n + '</b>' + (st.st[n] ? K.stars(st.st[n]) : '') + '</button>'; }).join('');
      const today = st.d[K.dayKey()];
      const s = F.sheet({ title: 'Nights', html: '<div class="ng-modes"><button class="ck-b" data-m="endless">' + K.icon('bolt') + '<span>Endless storm</span>' + (st.eb ? '<em>best ' + st.eb + '</em>' : '') + '</button><button class="ck-b" data-m="daily">' + K.icon('calendar') + '<span>Daily storm</span>' + (today ? '<em>' + '★'.repeat(today[0]) + '</em>' : '') + '</button></div><div class="ck-cells ng-cells">' + cells + '</div>' });
      s.qa('[data-n]').forEach(b => b.addEventListener('click', () => startLevel(+b.dataset.n)));
      s.qa('[data-m]').forEach(b => b.addEventListener('click', () => (b.dataset.m === 'daily' ? startDaily() : startEndless())));
    }
    function settings() {
      const box = K.el('div', { class: 'ng-set' });
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      const seg = K.seg({ options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); if (G) G.S.dk = DIFF[v]; } });
      box.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), seg]));
      box.append(K.toggle({ label: 'No lightning flashes', value: !!P.calm, onChange: v => P.set('calm', v ? 1 : 0) }));
      F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Start over', no: true, run: () => { F.confirm({ title: 'Start over?', text: 'All stars and bests go.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = Game.clean({}); D.save(); startLevel(1); }); } }, { label: 'Done', go: true }] });
    }

    // ---- where things are
    function place() {
      const w = F.w || C.el.parentNode.clientWidth, h = F.h || C.el.parentNode.clientHeight;
      const st = C.el.parentNode, W0 = st.clientWidth || w, H0 = st.clientHeight || h;
      C.size(W0, H0);
      if (!G) return;
      const ids = ORDER.filter(id => id === 'batt' ? !!G.S.batt : !!G.S.units[id]), n = ids.length, side = W0 > H0 * 1.3 && W0 > 560;
      const tiles = [];
      let scene;
      if (side) {
        const tw = clamp(W0 * 0.15, 92, 132), gap = 8, th = Math.min(118, (H0 - 12 - gap * (n - 1)) / n), y0 = (H0 - (th * n + gap * (n - 1))) / 2;
        ids.forEach((id, i) => tiles.push({ id, x: W0 - tw - 6, y: y0 + i * (th + gap), w: tw, h: th }));
        scene = { x: 0, y: 0, w: W0 - tw - 14, h: H0 };
      } else {
        const gap = 8, th = clamp(H0 * 0.14, 74, 108), tw = Math.min(150, (W0 - 12 - gap * (n - 1)) / n), x0 = (W0 - (tw * n + gap * (n - 1))) / 2;
        ids.forEach((id, i) => tiles.push({ id, x: x0 + i * (tw + gap), y: H0 - th - 6, w: tw, h: th }));
        scene = { x: 0, y: 0, w: W0, h: H0 - th - 14 };
      }
      const hudY = scene.y + 22, top = scene.y + 46, groundY = scene.y + scene.h - 4;
      const townH = clamp(scene.h * 0.3, 64, 230), base = groundY - townH * 0.78;
      const vmax = Math.max(24, G.spec.dem.reduce((m, k) => Math.max(m, k[1]), 0) * 1.25);
      R = { W: W0, H: H0, side, tiles, scene, hudY, top, base, groundY, townH, vmax, nowX: scene.x + scene.w * 0.24, coinX: scene.x + 30, wireY: groundY - townH * 0.36 };
      R.pps = (scene.x + scene.w - R.nowX) / AHEAD;
      // the town: six districts of houses, a pole between each
      const r = K.rng('wickett'), poles = [], d = [], x0 = scene.x + scene.w * 0.02, x1 = scene.x + scene.w * 0.99;
      let x = x0; poles.push(x);
      W.forEach((wt, i) => {
        const dw = (x1 - x0) * wt, b = [], u = clamp(townH / 16, 3.5, 8);
        let bx = x + 2;
        while (bx < x + dw - 8) {
          const bw = Math.min(x + dw - 2 - bx, u * (4 + r.int(5))), bh = townH * (0.32 + r() * 0.55) * (i === 2 ? 1.12 : 1), roof = r.int(3);
          const wins = [];
          for (let wy = groundY - bh + u * 1.2; wy < groundY - u * 1.6; wy += u * 1.7) for (let wx = bx + u * 0.8; wx < bx + bw - u * 0.9; wx += u * 1.5) wins.push({ x: wx, y: wy, w: u * 0.75, h: u * 0.95, r: r(), tone: r.int(4) });
          b.push({ x: bx, w: bw, h: bh, roof, chim: r() < 0.5 ? bx + bw * (0.2 + r() * 0.6) : 0 });
          wins.forEach(q => (d[i] = d[i] || { wins: [] }).wins.push(q));
          bx += bw + u * (0.3 + r() * 0.8);
        }
        d[i] = Object.assign(d[i] || { wins: [] }, { x, w: dw, cx: x + dw / 2, b, top: groundY - Math.max(...b.map(q => q.h)) });
        x += dw; poles.push(x);
      });
      const stars = []; for (let i = 0; i < 60; i++) stars.push([scene.x + r() * scene.w, scene.y + r() * (base - scene.y), r()]);
      const hills = []; for (let i = 0; i <= 24; i++) hills.push(groundY - townH * (0.55 + 0.25 * Math.sin(i * 0.7) * Math.sin(i * 0.23 + 1)));
      town = { d, stars, hills, turb: [0.07, 0.15, 0.23].map(k => ({ x: scene.x + scene.w * k, y: groundY - townH * 0.98, s: clamp(townH * 0.16, 9, 26) })), spin: 0 };
      R.poles = poles;
      kick();
    }
    const yOf = v => R.base - clamp(v / R.vmax, -0.05, 1.08) * (R.base - R.top);
    const xOf = t => R.nowX + (t - viewT()) * R.pps;
    const viewT = () => G.S.t + (G.run && !G.S.over ? G.acc : 0);

    // ---- the picture
    function draw(now) {
      if (!G || !R) return;
      const g = C.g, S = G.S, sec = now / 1000, col = K.colors();
      g.setTransform(C.k, 0, 0, C.k, 0, 0);
      g.clearRect(0, 0, R.W, R.H);
      g.save();
      if (shake) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      sky(g, sec);
      hill(g, sec);
      townDraw(g, sec);
      g.restore();
      tiles(g, now, col);
      if (bolt) { g.strokeStyle = 'rgba(245,248,255,' + clamp(bolt.t * 4, 0, 1).toFixed(3) + ')'; g.lineWidth = 2.4; g.beginPath(); bolt.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
      if (flashA > 0) { g.fillStyle = 'rgba(220,228,255,' + (flashA * 0.35).toFixed(3) + ')'; g.fillRect(0, 0, R.W, R.H); }
      parts.forEach(q => {
        g.globalAlpha = clamp(q.life / q.max * 1.6, 0, 1);
        if (q.text) { g.fillStyle = q.c; g.font = '800 16px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.text, q.x, q.y); }
        else { g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.s, 0, 7); g.fill(); }
      });
      g.globalAlpha = 1;
      hud(g, col);
      if (G.paused && !S.over) banner(g, col, 'Paused', 'Tap to go on');
      if (S.over === 'dawn' && G.dawn >= 1 && !F.busy && G.endTap) banner(g, col, 'Dawn', 'Tap for the next night');
      if (S.over === 'dark' && G.endText) banner(g, col, G.endText[0], G.endText[1] + (G.mode === 'endless' ? ' · tap to try again' : ''));
    }
    function sky(g, sec) {
      const sc = R.scene, S = G.S, p = clamp(viewT() / S.len, 0, 1), dawn = Math.max(G.dawn, smooth(clamp((p - 0.9) / 0.1, 0, 1)) * 0.35);
      const sun = G.spec.sun ? curve(G.spec.sun, viewT()) : 0, storm = stormAt(viewT());
      const sk = g.createLinearGradient(0, sc.y, 0, R.groundY);
      sk.addColorStop(0, K.mix(K.mix('#070b1d', '#3a4f86', dawn), '#2b3f6e', sun * 0.6));
      sk.addColorStop(0.7, K.mix(K.mix(K.mix('#121a3a', '#c9768a', dawn), '#2a2f40', storm * 0.5), '#cf7a48', sun * 0.5));
      sk.addColorStop(1, K.mix(K.mix('#1d2444', '#f2a66b', dawn), '#f0a050', sun * 0.6));
      g.fillStyle = sk; g.fillRect(sc.x, sc.y, sc.w, sc.h + 14);
      const sv = (1 - dawn) * (1 - sun) * (1 - storm * 0.8);
      town.stars.forEach(s => { g.fillStyle = 'rgba(230,236,255,' + (sv * (0.25 + 0.6 * s[2] * (K.still() ? 1 : 0.7 + 0.3 * Math.sin(sec * 2 + s[2] * 40)))).toFixed(3) + ')'; g.fillRect(s[0], s[1], s[2] > 0.85 ? 2 : 1.2, s[2] > 0.85 ? 2 : 1.2); });
      // the moon walks over the night: how far it has gone is how far the night has gone
      const mx = sc.x + sc.w * (0.08 + 0.84 * p), my = R.top + (R.base - R.top) * (0.42 - 0.38 * Math.sin(p * Math.PI)), mr = clamp(sc.w * 0.026, 8, 16);
      g.fillStyle = 'rgba(255,248,220,' + (0.9 - dawn * 0.6) + ')'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
      g.fillStyle = K.mix('#121a3a', '#c9768a', dawn); g.beginPath(); g.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, 7); g.fill();
      if (sun > 0.02) { const sy = R.groundY - (R.base - R.top) * 0.5 * sun, sx = sc.x + sc.w * 0.12, srr = clamp(sc.w * 0.05, 14, 30), ecl = G.spec.key === 'eclipse' || G.spec.name === 'Eclipse';
        const gr = g.createRadialGradient(sx, sy, 0, sx, sy, srr * 3); gr.addColorStop(0, 'rgba(255,190,90,' + (0.5 * sun) + ')'); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gr; g.fillRect(sx - srr * 3, sy - srr * 3, srr * 6, srr * 6);
        g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(sx, sy, srr, 0, 7); g.fill(); }
      if (G.spec.name === 'Eclipse') { const t = viewT(), k = t > 19 && t < 35 ? smooth(clamp(Math.min(t - 19, 35 - t) / 4, 0, 1)) : 0; if (k > 0) { const sx = sc.x + sc.w * 0.12, srr = clamp(sc.w * 0.05, 14, 30), sy = R.groundY - (R.base - R.top) * 0.5; g.fillStyle = '#0b0f1e'; g.beginPath(); g.arc(sx + srr * 2.2 * (1 - k), sy, srr * 1.02, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,230,180,' + (0.8 * k) + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, srr * 1.06, 0, 7); g.stroke(); } }
      // far hills and the wind wheels on them
      g.fillStyle = K.mix('#101630', '#4a3b58', dawn); g.beginPath(); g.moveTo(sc.x, R.groundY);
      town.hills.forEach((y, i) => g.lineTo(sc.x + sc.w * i / 24, y)); g.lineTo(sc.x + sc.w, R.groundY); g.fill();
      // rain in a storm
      if (storm > 0.1) {
        const n = Math.round(storm * 90); g.strokeStyle = 'rgba(170,190,230,.22)'; g.lineWidth = 1; g.beginPath();
        for (let i = 0; i < n; i++) { const xx = sc.x + ((i * 53.7 + (K.still() ? 0 : sec * 90)) % sc.w), yy = sc.y + ((i * 31.3 + (K.still() ? 0 : sec * 520)) % (R.groundY - sc.y)); g.moveTo(xx, yy); g.lineTo(xx - 3, yy + 9); }
        g.stroke();
      }
    }
    function stormAt(t) { const ev = G.spec.ev || []; return ev.length ? 0.35 + 0.65 * ev.reduce((m, e) => Math.max(m, 1 - Math.abs(t - e.t) / 8), 0) : G.spec.wind && G.spec.wind.some(k => k[1] === 0) ? 0.25 : 0; }

    function hill(g, sec) {
      const S = G.S, t = viewT(), t0 = t - (R.nowX - R.scene.x) / R.pps, t1 = t + AHEAD, step = 0.1, sc = R.scene;
      // the glowing hill: what the town will want
      g.save(); g.beginPath(); g.rect(sc.x, sc.y, sc.w, R.groundY - sc.y); g.clip();
      // dark districts want nothing: the hill is what the lit ones want; the whole town's wish is a faint line above
      const ls = Game.litShare(S), pts = [], full = [];
      for (let x = t0; x <= t1 + step; x += step) { const v = Game.demandAt(S, x); pts.push([xOf(x), yOf(v * ls)]); full.push([xOf(x), yOf(v)]); }
      if (ls < 0.999) { g.setLineDash([2, 5]); g.strokeStyle = 'rgba(255,170,210,.55)'; g.lineWidth = 1.5; g.beginPath(); full.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.setLineDash([]); }
      const gr = g.createLinearGradient(0, R.top, 0, R.base); gr.addColorStop(0, 'rgba(255,100,160,.5)'); gr.addColorStop(1, 'rgba(150,90,220,.16)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(pts[0][0], R.base + R.townH); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(pts[pts.length - 1][0], R.base + R.townH); g.fill();
      // the band of what is right: a little above the hill is fine too
      g.strokeStyle = 'rgba(255,140,190,.25)'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      g.strokeStyle = HILL; g.lineWidth = 2.2; g.stroke();
      // free power from wind and sun: a green band at the foot
      if (G.spec.wind || G.spec.sun) {
        g.fillStyle = 'rgba(70,214,160,.45)'; g.beginPath(); g.moveTo(xOf(t0), R.base + R.townH);
        for (let x = t0; x <= t1 + step; x += step) g.lineTo(xOf(x), yOf(Game.freeAt(S, x)));
        g.lineTo(xOf(t1 + step), R.base + R.townH); g.fill();
        g.strokeStyle = FREE; g.lineWidth = 1.5; g.beginPath(); for (let x = t0; x <= t1 + step; x += step) { const X = xOf(x), Y = yOf(Game.freeAt(S, x)); x === t0 ? g.moveTo(X, Y) : g.lineTo(X, Y); } g.stroke();
      }
      // the past, darker
      g.fillStyle = 'rgba(5,8,20,.32)'; g.fillRect(sc.x, sc.y, R.nowX - sc.x, R.groundY - sc.y);
      // what is promised ahead: plants on, plants warming (a step where the coal comes in)
      g.setLineDash([5, 6]); g.strokeStyle = 'rgba(238,247,255,.6)'; g.lineWidth = 2; g.beginPath();
      for (let x = t; x <= t1 + step; x += step) { const X = xOf(x), Y = yOf(Game.promised(S, x) + (S.batt && S.batt.hold ? S.batt.p : 0)); x === t ? g.moveTo(X, Y) : g.lineTo(X, Y); }
      g.stroke(); g.setLineDash([]);
      Object.keys(S.units).forEach(id => { const u = S.units[id]; if (u.st !== 'warm') return; const x = xOf(t + Game.warmOf(S, id) - u.k), y = yOf(Game.promised(S, t + Game.warmOf(S, id) - u.k + 0.01)); mini(g, id, x, y - 14, 9, TONE[id]); });
      // the line you made
      const H = S.hist;
      g.lineCap = 'round'; g.lineWidth = 4;
      for (let i = 1; i < H.length; i++) {
        const a = H[i - 1], b = H[i]; g.strokeStyle = b[3] === 1 ? SHORT : b[3] === 2 ? WASTE : LINE;
        g.beginPath(); g.moveTo(xOf(a[0]), yOf(a[1])); g.lineTo(xOf(b[0]), yOf(b[1])); g.stroke();
      }
      g.lineCap = 'butt';
      // the pen, now
      const y = yOf(S.S || 0), short = S.strain > 0.05, glow = 8 + Math.min(4, S.combo) * 3;
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(R.nowX, R.top - 8); g.lineTo(R.nowX, R.groundY); g.stroke();
      const pg = g.createRadialGradient(R.nowX, y, 0, R.nowX, y, glow * 2.2); pg.addColorStop(0, short ? 'rgba(255,90,77,.7)' : 'rgba(220,240,255,.75)'); pg.addColorStop(1, 'rgba(220,240,255,0)');
      g.fillStyle = pg; g.beginPath(); g.arc(R.nowX, y, glow * 2.2, 0, 7); g.fill();
      g.fillStyle = short ? SHORT : '#ffffff'; g.beginPath(); g.arc(R.nowX, y, 5.5, 0, 7); g.fill();
      if (S.combo > 0) { g.fillStyle = '#ffd34d'; g.font = '800 14px ' + K.colors().font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('×' + S.combo, R.nowX + 12, y - 14); }
      g.restore();
    }

    function townDraw(g, sec) {
      const S = G.S, t = viewT(), dark = '#0b0f1f', dawn = G.dawn, rising = Game.demandAt(S, t + 0.8) - Game.demandAt(S, t - 1.5);
      const flick = S.strain > 0.05 && !K.still();
      if (G.spec.wind) {
        const w = curve(G.spec.wind, t), ahead = curve(G.spec.wind, t + 1.6);
        if (!K.still()) town.spin += (w > 0.05 ? w * 7 : 0) * 0.016;
        town.turb.forEach((tb, i) => {
          g.strokeStyle = '#7f8db8'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tb.x, tb.y); g.lineTo(tb.x, tb.y + tb.s * 2.6); g.stroke();
          g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 3; k++) { const a = town.spin + i * 1.1 + k * 2.094; g.moveTo(tb.x, tb.y); g.lineTo(tb.x + Math.cos(a) * tb.s, tb.y + Math.sin(a) * tb.s); } g.stroke();
          g.fillStyle = w < 0.05 ? (((sec * 2) | 0) % 2 ? '#ff4b3a' : '#5a1512') : '#ff4b3a'; g.beginPath(); g.arc(tb.x, tb.y, 2, 0, 7); g.fill();
        });
        // a gust coming: clouds race in
        if (ahead < 0.05 && w > 0.05 && !K.still()) { g.fillStyle = 'rgba(160,170,200,.18)'; for (let i = 0; i < 4; i++) { const cx = R.scene.x + ((sec * 400 + i * 160) % (R.scene.w + 200)) - 100; g.beginPath(); g.ellipse(cx, R.top + 20 + i * 18, 60, 9, 0, 0, 7); g.fill(); } }
      }
      town.d.forEach((z, i) => {
        const d = S.dist[i], since = (t - d.at) * 1000;
        g.fillStyle = K.mix(dark, '#3a3550', dawn * 0.6);
        z.b.forEach(b => {
          const y = R.groundY - b.h;
          if (b.roof === 1) { g.beginPath(); g.moveTo(b.x, y + b.w * 0.18); g.lineTo(b.x + b.w / 2, y - b.w * 0.12); g.lineTo(b.x + b.w, y + b.w * 0.18); g.lineTo(b.x + b.w, R.groundY); g.lineTo(b.x, R.groundY); g.fill(); }
          else g.fillRect(b.x, y, b.w, b.h);
          if (b.chim) { g.fillRect(b.chim, y - 7, 4, 8); if (rising > 10 && d.lit && !K.still()) { const k = (sec * 0.8 + b.chim) % 1; g.fillStyle = 'rgba(230,235,245,' + (0.35 * (1 - k)).toFixed(3) + ')'; g.beginPath(); g.arc(b.chim + 2 + k * 6, y - 10 - k * 16, 2 + k * 5, 0, 7); g.fill(); g.fillStyle = K.mix(dark, '#3a3550', dawn * 0.6); } }
        });
        // windows: lit as the district is fed; flicker when it is short; going dark one by one
        const share = d.lit ? (S.D > 0 ? clamp(S.S / S.D, 0, 1) : 1) : 0;
        z.wins.forEach(q => {
          let on = d.lit ? q.r < 0.25 + 0.6 * share : since < q.r * 500 && !K.still();
          if (d.lit && since < 900 && q.r * 900 > since) on = false;
          if (on && flick && d.lit && ((sec * 14 + q.r * 9) | 0) % 5 === 0) on = false;
          if (!on) return;
          g.fillStyle = q.tone === 0 ? '#bcd6ff' : q.tone === 1 ? '#ffc067' : '#ffd685';
          g.fillRect(q.x, q.y, q.w, q.h);
        });
        if (!d.lit && !d.broken) { const q = z.wins[(i * 7) % Math.max(1, z.wins.length)]; if (q && since > 1200) { g.fillStyle = 'rgba(255,190,90,' + (0.5 + 0.3 * Math.sin(sec * 9 + i)) + ')'; g.fillRect(q.x + q.w * 0.35, q.y + q.h * 0.4, q.w * 0.3, q.h * 0.5); } }
      });
      // the ground, the poles and the wire that feeds them
      g.fillStyle = K.mix('#05070f', '#2a2436', dawn * 0.5); g.fillRect(R.scene.x, R.groundY, R.scene.w, 18);
      g.strokeStyle = '#4d5878'; g.lineWidth = 2;
      R.poles.forEach(x => { g.beginPath(); g.moveTo(x, R.groundY); g.lineTo(x, R.wireY - 6); g.moveTo(x - 5, R.wireY - 4); g.lineTo(x + 5, R.wireY - 4); g.stroke(); });
      g.lineWidth = 1.6;
      S.dist.forEach((d, i) => {
        const a = R.poles[i], b = R.poles[i + 1], y = R.wireY - 4;
        g.strokeStyle = d.lit ? 'rgba(150,175,230,.75)' : 'rgba(110,120,150,.6)';
        if (!d.broken) { g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo((a + b) / 2, y + 10, b, y); g.stroke(); return; }
        const e = wireEnds(i), held = wire && wire.d === i, pulse = 0.5 + 0.5 * Math.sin(sec * 8);
        [[a, e[0]], [b, e[1]]].forEach((s, k) => {
          const end = held && wire.side === k ? [wire.x, wire.y] : s[1];
          g.strokeStyle = '#d7e4ff'; g.beginPath(); g.moveTo(s[0], y); g.quadraticCurveTo((s[0] + end[0]) / 2, end[1], end[0], end[1]); g.stroke();
          g.fillStyle = 'rgba(160,220,255,' + (0.25 + 0.35 * pulse).toFixed(3) + ')'; g.beginPath(); g.arc(end[0], end[1], 14 + pulse * 4, 0, 7); g.fill();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(end[0], end[1], 4, 0, 7); g.fill();
          if (!K.still() && Math.random() < 0.3) parts.push({ x: end[0], y: end[1], vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 80, life: 0.3, max: 0.3, c: '#bfe6ff', s: 1.4 });
        });
      });
    }
    // the plants, big, at the thumb
    function tiles(g, now, col) {
      const S = G.S, sec = now / 1000;
      const warn = {}; S.ev.forEach(e => { if (e.k === 'bolt' && e.aim && !e.done) warn[e.aim] = 1; });
      R.tiles.forEach((b, i) => {
        const id = b.id, u = S.units[id], B = id === 'batt' ? S.batt : null, tone = TONE[id], pt = now - (press[id] || -1e9);
        const sq = pt < 240 && !K.still() ? 1 - 0.08 * Math.sin(pt / 240 * Math.PI) : 1, held = B && B.hold;
        const st = u ? u.st : held ? 'on' : 'off', lit = st === 'on' || (B && B.e > 1);
        g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2); g.scale(held ? 0.94 : sq, held ? 0.94 : sq);
        if (st === 'trip' && !K.still()) g.translate(Math.sin(sec * 60) * 2, 0);
        const x = -b.w / 2, y = -b.h / 2;
        const bg = g.createLinearGradient(0, y, 0, y + b.h); bg.addColorStop(0, st === 'trip' ? '#5a1f1c' : '#1d2338'); bg.addColorStop(1, st === 'trip' ? '#3a1210' : '#131828');
        g.fillStyle = bg; K.rr(g, x, y, b.w, b.h, 14); g.fill();
        g.lineWidth = st === 'on' || held ? 2.5 : 1.5;
        g.strokeStyle = warn[id] && ((sec * 6) | 0) % 2 ? '#fff6a0' : st === 'on' || held ? tone : st === 'warm' ? K.alpha(tone, 0.6) : st === 'trip' ? SHORT : 'rgba(150,165,200,.28)';
        K.rr(g, x, y, b.w, b.h, 14); g.stroke();
        const ix = 0, iy = y + b.h * 0.42, s = Math.min(b.w * 0.3, b.h * 0.3);
        // a ring: warming up, or the seconds left to reset a struck plant
        if (st === 'warm') { const k = u.k / Game.warmOf(S, id); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 4; g.beginPath(); g.arc(ix, iy, s * 1.25, 0, 7); g.stroke(); g.strokeStyle = tone; g.beginPath(); g.arc(ix, iy, s * 1.25, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.stroke(); }
        if (st === 'trip') { const k = u.trip / (TRIP * S.dk.trip); g.strokeStyle = SHORT; g.lineWidth = 4; g.beginPath(); g.arc(ix, iy, s * 1.25, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.stroke(); }
        icon(g, id, ix, iy, s, st, sec, B, u);
        g.fillStyle = st === 'off' && !B ? 'rgba(220,228,245,.62)' : '#eef3ff'; g.font = '700 ' + (b.h < 84 ? 12 : 13) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        const word = st === 'trip' ? 'Tap!' : u && u.st === 'off' && id === 'dam' && S.lake <= 0.01 ? 'Empty' : LABEL[id];
        g.fillText(word, 0, y + b.h - 9);
        if (F.touch === false && b.w > 70) { g.fillStyle = 'rgba(220,228,245,.4)'; g.font = '600 11px ' + col.font; g.textAlign = 'left'; g.fillText(String(i + 1), x + 8, y + 15); }
        g.restore();
      });
    }
    function icon(g, id, x, y, s, st, sec, B, u) {
      const on = st === 'on', tone = TONE[id], dim = 'rgba(160,170,200,.55)', c = on ? tone : st === 'warm' ? K.mix('#8a90a8', tone, 0.5) : st === 'trip' ? '#ff9a90' : dim;
      g.save(); g.translate(x, y);
      if (id === 'coal') {
        g.fillStyle = c; g.fillRect(-s * 0.9, -s * 0.1, s * 1.8, s * 0.9); g.fillRect(s * 0.25, -s * 0.95, s * 0.38, s * 0.9);
        g.fillStyle = on ? '#ffe2b0' : 'rgba(0,0,0,.35)'; for (let i = 0; i < 3; i++) g.fillRect(-s * 0.7 + i * s * 0.42, s * 0.2, s * 0.24, s * 0.26);
        if (on || st === 'warm') for (let i = 0; i < 3; i++) { const k = K.still() ? 0.4 : (sec * (on ? 0.9 : 0.4) + i / 3) % 1; g.fillStyle = 'rgba(210,215,230,' + ((on ? 0.45 : 0.25) * (1 - k)).toFixed(3) + ')'; g.beginPath(); g.arc(s * 0.44 + k * s * 0.5, -s * 1.05 - k * s * 0.8, s * (0.14 + k * 0.3), 0, 7); g.fill(); }
      } else if (id === 'gas' || id === 'gas2') {
        g.strokeStyle = c; g.lineWidth = Math.max(2, s * 0.13); g.beginPath(); g.arc(0, 0, s * 0.85, 0, 7); g.stroke();
        const a = on && !K.still() ? sec * 14 : st === 'warm' && !K.still() ? sec * 5 * (u.k / 2) : 0; g.fillStyle = c;
        for (let k = 0; k < 5; k++) { g.save(); g.rotate(a + k * 1.2566); g.beginPath(); g.ellipse(s * 0.36, 0, s * 0.36, s * 0.13, 0.5, 0, 7); g.fill(); g.restore(); }
        g.beginPath(); g.arc(0, 0, s * 0.14, 0, 7); g.fill();
        if (id === 'gas2') { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '800 ' + Math.round(s * 0.5) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2', s * 0.95, -s * 0.8); }
      } else if (id === 'dam') {
        const lake = G.S.lake; g.fillStyle = 'rgba(60,203,230,.22)'; g.fillRect(-s * 1.05, -s * 0.8, s * 0.95, s * 1.6);
        g.fillStyle = K.alpha('#3ccbe6', 0.85); g.fillRect(-s * 1.05, -s * 0.8 + s * 1.6 * (1 - lake), s * 0.95, s * 1.6 * lake);
        g.fillStyle = on ? '#c8d3ea' : dim; g.beginPath(); g.moveTo(-s * 0.1, -s * 0.9); g.lineTo(s * 0.25, -s * 0.9); g.lineTo(s * 0.55, s * 0.8); g.lineTo(-s * 0.1, s * 0.8); g.fill();
        if (on) for (let i = 0; i < 4; i++) { const k = K.still() ? 0.5 : (sec * 2.2 + i / 4) % 1; g.fillStyle = 'rgba(190,235,255,' + (0.8 * (1 - k)).toFixed(3) + ')'; g.fillRect(s * 0.6 + i * s * 0.12, -s * 0.2 + k * s, s * 0.08, s * 0.32); }
      } else if (id === 'batt') {
        const k = B.e / B.cap, held = B.hold;
        g.strokeStyle = held ? tone : 'rgba(210,220,240,.75)'; g.lineWidth = Math.max(2, s * 0.12); K.rr(g, -s * 0.55, -s * 0.85, s * 1.1, s * 1.75, s * 0.14); g.stroke();
        g.fillStyle = g.strokeStyle; g.fillRect(-s * 0.22, -s * 1.02, s * 0.44, s * 0.16);
        g.fillStyle = k < 0.15 ? SHORT : tone; const fh = (s * 1.55) * k; g.fillRect(-s * 0.42, s * 0.77 - fh, s * 0.84, fh);
        if (B.in > 0.5 && !K.still()) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; const yy = s * 0.3 - ((sec * 1.5) % 1) * s * 0.8; g.beginPath(); g.moveTo(-s * 0.2, yy + s * 0.15); g.lineTo(0, yy); g.lineTo(s * 0.2, yy + s * 0.15); g.stroke(); }
        if (held) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(s * 0.12, -s * 0.5); g.lineTo(-s * 0.2, s * 0.05); g.lineTo(0, s * 0.05); g.lineTo(-s * 0.12, s * 0.55); g.lineTo(s * 0.22, -s * 0.05); g.lineTo(0, -s * 0.05); g.fill(); }
      } else if (id === 'diesel') {
        g.fillStyle = c; K.rr(g, -s * 0.9, -s * 0.45, s * 1.8, s * 1.1, s * 0.15); g.fill(); g.fillRect(-s * 0.55, -s * 0.85, s * 0.3, s * 0.45);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(s * 0.3, s * 0.1, s * 0.3, 0, 7); g.fill();
        if (on && !K.still()) { const k = (sec * 2) % 1; g.fillStyle = 'rgba(200,200,210,' + (0.5 * (1 - k)).toFixed(3) + ')'; g.beginPath(); g.arc(-s * 0.4, -s * 1 - k * s * 0.6, s * (0.12 + k * 0.25), 0, 7); g.fill(); }
      }
      if (st === 'trip') { g.fillStyle = '#fff6a0'; g.beginPath(); g.moveTo(s * 0.2, -s * 1.1); g.lineTo(-s * 0.35, s * 0.1); g.lineTo(0, s * 0.1); g.lineTo(-s * 0.2, s * 1.1); g.lineTo(s * 0.4, -s * 0.15); g.lineTo(s * 0.05, -s * 0.15); g.fill(); }
      g.restore();
    }
    // a small sign of a plant on the hill: where the warming coal will come in
    function mini(g, id, x, y, r, tone) { g.fillStyle = 'rgba(10,14,30,.75)'; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill(); g.strokeStyle = tone; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.stroke(); icon(g, id, x, y, r * 0.75, 'on', 0, null, null); }
    function hud(g, col) {
      const S = G.S, y = R.hudY, gold = G.gold != null ? G.gold : null, rich = gold != null && Math.round(S.coins) >= gold;
      g.font = '800 17px ' + col.font; g.textBaseline = 'middle';
      // coins
      const cx = R.scene.x + 18; g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(cx, y, 8, 0, 7); g.fill(); g.fillStyle = '#b8860b'; g.font = '800 10px ' + col.font; g.textAlign = 'center'; g.fillText('¢', cx, y + 0.5);
      g.font = '800 17px ' + col.font; g.textAlign = 'left'; g.fillStyle = rich ? '#ffd34d' : '#eef3ff'; g.fillText(String(Math.round(S.coins)), cx + 14, y);
      if (rich) { const w = g.measureText(String(Math.round(S.coins))).width; star(g, cx + 14 + w + 10, y, 6); }
      R.coinX = cx;
      // lights: how much of the town has been lit, a window that is itself as full
      const l = Game.lit(S), lx = R.scene.x + R.scene.w - 16, txt = Math.floor(l * 100) + '%';
      g.textAlign = 'right'; g.fillStyle = l < 0.9 ? SHORT : l < 0.97 ? '#ffd685' : '#eef3ff'; g.fillText(txt, lx - 22, y);
      g.fillStyle = 'rgba(255,214,133,.25)'; g.fillRect(lx - 14, y - 8, 14, 16); g.fillStyle = '#ffd685'; g.fillRect(lx - 14, y + 8 - 16 * clamp((l - 0.8) / 0.2, 0, 1), 14, 16 * clamp((l - 0.8) / 0.2, 0, 1));
      g.strokeStyle = '#0b0f1f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx - 7, y - 8); g.lineTo(lx - 7, y + 8); g.moveTo(lx - 14, y); g.lineTo(lx, y); g.stroke();
      // the night's name, small, in the middle
      g.textAlign = 'center'; g.font = '600 13px ' + col.font; g.fillStyle = 'rgba(220,228,245,.7)';
      g.fillText(G.mode === 'level' ? G.spec.n + ' · ' + G.spec.name : G.spec.name, R.scene.x + R.scene.w / 2, y);
      if (!G.run && !S.over && !F.q('.ck-coach')) { g.fillStyle = 'rgba(238,243,255,.85)'; g.font = '700 14px ' + col.font; g.fillText('Tap a plant to begin', R.scene.x + R.scene.w / 2, R.top + 14); }
    }
    function star(g, x, y, r) { g.fillStyle = '#ffd34d'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); }
    function banner(g, col, a, b) {
      const cy = R.top + (R.base - R.top) * 0.45, w = Math.min(R.scene.w - 24, 320);
      g.fillStyle = 'rgba(8,10,22,.82)'; K.rr(g, R.scene.x + R.scene.w / 2 - w / 2, cy - 38, w, 76, 16); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = '800 22px ' + col.font; g.fillText(a, R.scene.x + R.scene.w / 2, cy - 11);
      g.fillStyle = 'rgba(220,228,245,.8)'; g.font = '600 14px ' + col.font; g.fillText(b, R.scene.x + R.scene.w / 2, cy + 17);
    }

    F.onTheme(() => draw(performance.now()));
    F.peek = () => ({ G, S: G && G.S, R, D: D.state, P,
      tile: id => { const r = C.el.getBoundingClientRect(), b = R.tiles.find(x => x.id === id); return [r.left + b.x + b.w / 2, r.top + b.y + b.h / 2]; },
      ends: d => { const r = C.el.getBoundingClientRect(); return wireEnds(d).map(e => [r.left + e[0], r.top + e[1]]); },
      sky: () => { const r = C.el.getBoundingClientRect(); return [r.left + R.scene.x + R.scene.w / 2, r.top + R.top + 30]; },
      robot: n => { for (let i = 0; i < (n || 1) && !G.S.over; i++) { begin(); Game.robot(G.S).forEach(a => { if (a.k === 'hold') { if (!!G.S.batt.hold !== a.on) Game.act(G.S, a); } else Game.act(G.S, a); }); Game.step(G.S); eat(); } draw(performance.now()); },
      run: n => { begin(); for (let i = 0; i < (n || 1) && !G.S.over; i++) { Game.step(G.S); eat(); } draw(performance.now()); },
      level: n => startLevel(n), endless: () => startEndless(), daily: () => startDaily() });

    // ---- where it was left: the night it was on, from its start
    const last = P.last;
    if (last && last.mode === 'daily' && last.day === K.dayKey()) startDaily();
    else if (last && last.mode === 'level' && last.n >= 1 && last.n <= D.state.at) startLevel(last.n);
    else startLevel(D.state.at);
  }

  Cade.registerWidget({
    name: 'The Night Grid',
    description: 'Keep a little town lit through a stormy night: start coal early, bridge with gas, the dam and the battery',
    icon: '💡',
    tags: 'game,arcade,strategy,electricity,storm,power grid,battery,weather,night,levels,daily,endless',
    open
  });
})();
