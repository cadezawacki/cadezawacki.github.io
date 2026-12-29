/* The Night Grid — run the electricity of Wickett, a river town, from 17:00 to 07:00 through forty nights
 * in five seasons. Demand follows habits and weather, the forecast band narrows as the hour comes, and
 * slow units must be started early. Frequency is the pulse: off 60 Hz, relays trip districts and units.
 * The rules, the robot operator and the scoring need no page: node txt/widgets/nightgrid/nightgrid.test.js
 * Nights, story and journal are in nightgrid-story.js.
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const LEN = 840, T0 = 17 * 60;                       // one night: 840 minutes from 17:00
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pad = n => (n < 10 ? '0' : '') + n;
  const clockOf = t => { const m = ((T0 + Math.round(t)) % 1440 + 1440) % 1440; return pad((m / 60) | 0) + ':' + pad(m % 60); };
  const minOf = hhmm => { const p = String(hhmm).split(':'); let m = (+p[0]) * 60 + (+p[1] || 0) - T0; if (m < -120) m += 1440; return m; };
  const smooth = x => x * x * (3 - 2 * x);
  // keys [[t, v] …]: a smooth line through them (no trig: the same digits on every device)
  function curve(keys, t) {
    if (!keys || !keys.length) return 0;
    if (typeof keys === 'number') return keys;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i], k = (t - a[0]) / Math.max(1e-9, b[0] - a[0]); return a[1] + (b[1] - a[1]) * smooth(k); }
    return keys[keys.length - 1][1];
  }
  // a wandering value in −1 … 1, the same for the same seed
  function noise(seed, step) {
    const r = K.rng(seed), v = []; for (let i = 0; i <= LEN / step + 2; i++) v.push(r() * 2 - 1);
    return t => { const x = clamp(t, 0, LEN) / step, i = Math.floor(x); return v[i] + (v[i + 1] - v[i]) * smooth(x - i); };
  }
  const H = h => (h - 17) * 60;                        // an hour of the clock as a minute of the night (h may pass 24)

  // ---- the town: what is used how, hour by hour (1 = the district's nominal load)
  const PROFILE = {
    homes: [[H(17), 0.80], [H(18), 1], [H(19), 1.02], [H(20), 0.95], [H(21), 0.86], [H(22), 0.74], [H(23), 0.62], [H(24), 0.52], [H(25), 0.46], [H(26), 0.43], [H(27), 0.42], [H(28), 0.45], [H(29), 0.55], [H(30), 0.76], [H(31), 0.9]],
    market: [[H(17), 1], [H(18), 0.92], [H(19), 0.6], [H(20), 0.32], [H(21), 0.25], [H(27), 0.25], [H(27.5), 0.85], [H(28), 0.95], [H(30), 0.95], [H(31), 1]],
    hospital: [[H(17), 0.95], [H(20), 1], [H(23), 0.9], [H(27), 0.85], [H(30), 0.95], [H(31), 1]],
    water: [[H(17), 0.8], [H(18), 1], [H(20), 1], [H(21), 0.75], [H(23), 0.5], [H(28), 0.55], [H(29), 0.85], [H(30), 1], [H(31), 1]],
    mill: [[H(17), 0.55], [H(21.5), 0.55], [H(22.2), 1], [H(29.8), 1], [H(30.5), 0.6]],
    stadium: [[0, 0.3], [LEN, 0.3]], ghost: [[0, 1], [LEN, 1]]
  };
  // the districts: nominal MW, kind, the line that feeds it; crit: may never stay dark
  const DISTRICTS = [
    { id: 'old', name: 'Old Town', kind: 'homes', mw: 16, feeder: 'A', homes: 1 },
    { id: 'market', name: 'Bakery Row', kind: 'market', mw: 8, feeder: 'A' },
    { id: 'hosp', name: 'County Hospital', kind: 'hospital', mw: 5, feeder: 'B', crit: 1 },
    { id: 'water', name: 'Waterworks', kind: 'water', mw: 4, feeder: 'B', crit: 1 },
    { id: 'stadium', name: 'Ferris Field', kind: 'stadium', mw: 1, feeder: 'C' },
    { id: 'river', name: 'Riverside', kind: 'homes', mw: 12, feeder: 'C', homes: 1, tram: 1 },
    { id: 'hill', name: 'Hillside', kind: 'homes', mw: 15, feeder: 'D', homes: 1 },
    { id: 'garnet', name: 'Garnet Street', kind: 'homes', mw: 3, feeder: 'D', homes: 1, vip: 1 },
    { id: 'north', name: 'Northgate', kind: 'homes', mw: 9, feeder: 'D', homes: 1, grown: 'north' },
    { id: 'mill', name: 'The Cannery', kind: 'mill', mw: 9, feeder: 'E' },
    { id: 'sub9', name: 'Substation 9', kind: 'ghost', mw: 0.8, feeder: 'E' }
  ];
  const DIST = {}; DISTRICTS.forEach(d => { DIST[d.id] = d; });
  const SHED = ['stadium', 'mill', 'north', 'river', 'hill', 'market', 'old', 'garnet', 'sub9', 'water', 'hosp'];
  // lines: feeders A–E from the town bus, and the lines of the plants out of town
  const LINES = {
    A: { name: 'Feeder A', cap: 34, fix: 55, exp: 1 }, B: { name: 'Feeder B', cap: 20, fix: 45, exp: 0.6 }, C: { name: 'Feeder C', cap: 30, fix: 55, exp: 1.1 },
    D: { name: 'Feeder D', cap: 36, fix: 60, exp: 1.3 }, E: { name: 'Feeder E', cap: 24, fix: 50, exp: 0.9 },
    ridge: { name: 'Ridge line', fix: 90, exp: 1.6, plant: 'wind' }, dam: { name: 'Dam line', fix: 80, exp: 1, plant: 'hydro' }, cal: { name: 'Calder line', fix: 100, exp: 1.2, plant: 'cal' }
  };
  const FEEDERS = ['A', 'B', 'C', 'D', 'E'], TIES = ['AB', 'BC', 'CD', 'DE'];
  // the plants. cost: dollars per MWh; warm: minutes from the order to the grid
  const UNITS = {
    nuc: { name: 'Brask share', short: 'N', kind: 'nuclear', max: 18, cost: 14 },
    coal: { name: 'Number Two', short: 'C', kind: 'coal', max: 45, min: 18, warm: 180, hot: 70, up: 0.5, down: 1.5, cost: 34, start: 2500, lane: 1 },
    gasA: { name: 'Peaker A', short: 'A', kind: 'gas', max: 16, min: 4, warm: 12, up: 3, down: 4, cost: 120, start: 400, lane: 1 },
    gasB: { name: 'Peaker B', short: 'B', kind: 'gas', max: 16, min: 4, warm: 12, up: 3, down: 4, cost: 120, start: 400, lane: 1, need: 'gasB' },
    diesel: { name: 'Dam diesel', short: 'D', kind: 'diesel', max: 3, min: 0.5, warm: 5, up: 3, down: 3, cost: 240, start: 50, lane: 1, need: 'diesel', black: 1 },
    hydro: { name: 'Pike Dam', short: 'H', kind: 'hydro', max: 24, up: 8, down: 8, cost: 0, warm: 6 },
    wind: { name: 'Hobb Ridge', short: 'W', kind: 'wind', max: 30 },
    solar: { name: 'Solar', short: 'S', kind: 'solar', max: 12 },
    batt: { name: 'Battery', short: 'Bt', kind: 'battery', max: 8, mwh: 24 },
    cal: { name: 'Calder line', short: 'L', kind: 'import', max: 16 }
  };
  const LAKE = 200;                                    // MWh in a full Pike Lake
  const UPGRADES = [
    { id: 'gasB', name: 'Peaker B', price: 30000, say: 'A second gas peaker: 16 MW in twelve minutes.', fx: { fossil: 1 } },
    { id: 'batt2', name: 'Battery, second rack', price: 26000, say: 'Battery to 16 MW and 48 MWh.', fx: { green: 1 } },
    { id: 'batt3', name: 'Battery, third rack', price: 30000, after: 'batt2', say: 'Battery to 24 MW and 72 MWh.', fx: { green: 1 } },
    { id: 'mast', name: 'Weather mast on Hobb Ridge', price: 12000, say: 'The forecast holds five hours out instead of three.' },
    { id: 'hardF', name: 'Harden the feeders', price: 16000, say: 'Storms fault the town feeders far less often.' },
    { id: 'hardP', name: 'Harden the plant lines', price: 16000, say: 'Ridge, dam and Calder lines hold better in storms.' },
    { id: 'crew3', name: 'A third line crew', price: 10000, say: 'Three crews on the road instead of two.', fx: { people: 1 } },
    { id: 'insul', name: 'Insulation program', price: 22000, say: 'Heating and cooling loads a quarter lower.', fx: { people: 1, green: 1 } },
    { id: 'appeal', name: 'Save-power program', price: 9000, say: 'Appeals cut 12% instead of 8%, three a night.', fx: { people: 1 } },
    { id: 'roof', name: 'Rooftop solar', price: 18000, say: 'Ten more megawatts of sun on long evenings.', fx: { green: 1 } },
    { id: 'repower', name: 'Repower Hobb Ridge', price: 24000, say: 'Wind to 40 MW; it runs in gales up to 62 mph.', fx: { green: 1 } },
    { id: 'cal2', name: 'Second Calder circuit', price: 20000, say: 'Import up to 26 MW.', fx: { calder: 1 } },
    { id: 'fast', name: 'Fast-start kit for Number Two', price: 16000, say: 'Number Two warms in two hours instead of three.', fx: { fossil: 1 } },
    { id: 'diesel', name: 'Black-start diesel at the dam', price: 8000, say: 'A small diesel that can wake a dead grid.' }
  ];
  const UPG = {}; UPGRADES.forEach(u => { UPG[u.id] = u; });
  const DIFF = {
    relaxed: { err: 0.6, fast: 59.0, slow: 59.5, slowMin: 14, high: 60.9, backup: 20, money: 1.4, fix: 0.7, fault: 0.6 },
    normal: { err: 1, fast: 59.3, slow: 59.7, slowMin: 8, high: 60.6, backup: 10, money: 1, fix: 1, fault: 1 },
    hard: { err: 1.4, fast: 59.45, slow: 59.8, slowMin: 5, high: 60.45, backup: 6, money: 0.8, fix: 1.2, fault: 1.3 }
  };

  // ---- what the town has become: sizes of everything
  function townSpec(town) {
    const up = (town && town.up) || {}, fl = (town && town.flags) || {};
    const units = JSON.parse(JSON.stringify(UNITS));
    if (up.batt2) { units.batt.max = 16; units.batt.mwh = 48; }
    if (up.batt3) { units.batt.max = 24; units.batt.mwh = 72; }
    if (up.roof) units.solar.max = 22;
    if (up.repower) units.wind.max = 40;
    if (up.cal2) units.cal.max = 26;
    if (up.fast) units.coal.warm = 120;
    const has = { gasB: !!up.gasB, diesel: !!(up.diesel || fl.diesel) };
    const dists = DISTRICTS.filter(d => !d.grown || fl[d.grown]).map(d => Object.assign({}, d));
    if (fl.cannery) dists.forEach(d => { if (d.id === 'mill') d.mw = 14; });
    return { units, has, dists, crews: up.crew3 ? 3 : 2, horizon: up.mast ? 300 : 180, insul: up.insul ? 0.75 : 1, drPct: up.appeal ? 0.12 : 0.08, drUses: up.appeal ? 3 : 2,
      hardF: up.hardF ? 0.35 : 1, hardP: up.hardP ? 0.35 : 1, windCut: up.repower ? 62 : 55 };
  }

  // =========================================================================
  // One night
  // =========================================================================
  // def: a night (see nightgrid-story.js). o: { town, diff, seed }
  function newNight(def, o) {
    o = o || {};
    const spec = townSpec(o.town), dif = DIFF[o.diff] || DIFF.normal, seed = 'ng:' + (o.seed || def.id);
    const st = def.start || {}, W = def.weather || {};
    const S = {
      def, spec, dif, diffName: o.diff || 'normal', seed, t: 0, f: 60, over: false, fail: '', log: [],
      units: {}, soc: (st.soc == null ? 0.5 : st.soc) * spec.units.batt.mwh, lake: (st.lake == null ? 0.6 : st.lake) * LAKE, floor: st.floor == null ? 0.15 : st.floor,
      battMode: 'auto', calOn: st.cal !== false, calDown: 0, price: def.price || 140, budget: Math.round((def.budget || 40000) * dif.money),
      dist: {}, lines: {}, ties: {}, crewsOut: 0, shed: SHED.filter(id => spec.dists.some(d => d.id === id)),
      dr: { left: spec.drUses, until: -1, from: -1, back: -1 }, low: 0, windOff: 0, cost: 0, fuel: 0, imp: 0, exp: 0, starts: 0,
      want: 0, unserved: 0, darkMin: 0, critDark: {}, critMax: 0, nukeTrip: false, impMWh: 0, minRes: 1e9, resLow: 0, goalBad: 0,
      hist: [], said: [], news: [], fired: {}, black: false, sub9Dark: 0, overMin: 0, lastF: 60
    };
    Object.keys(spec.units).forEach(id => {
      const u = spec.units[id];
      if (u.need && !spec.has[u.need]) return;
      S.units[id] = { id, st: 'off', p: 0, w: 0, bars: [], stopAt: -1e9, tripped: false };
    });
    const U = S.units;
    U.nuc.st = st.nuc === false ? 'off' : 'on'; U.nuc.p = U.nuc.st === 'on' ? spec.units.nuc.max : 0;
    U.hydro.st = 'on'; U.wind.st = 'on'; U.solar.st = 'on'; U.batt.st = 'on'; U.cal.st = 'on';
    // Number Two: cold, already warming (minutes left), or on at some output
    const coal = st.coal == null ? 'cold' : st.coal;
    if (coal === 'on') { U.coal.st = 'on'; U.coal.p = st.coalP || 30; U.coal.bars = [[-60, LEN]]; }
    else if (typeof coal === 'number') { U.coal.st = 'warm'; U.coal.w = coal; U.coal.bars = [[-60, LEN]]; }
    if (st.gasA) { U.gasA.st = 'on'; U.gasA.p = 8; U.gasA.bars = [[-30, st.gasA === true ? LEN : st.gasA]]; }
    spec.dists.forEach(d => { S.dist[d.id] = { on: true, why: '', lit: true, back: -100, dark: 0 }; });
    Object.keys(LINES).forEach(id => { S.lines[id] = { fault: false, crew: false, fix: 0, trip: false, cool: 0 }; });
    TIES.forEach(id => { S.ties[id] = false; });
    // the weather, true and forecast
    const gust = noise(seed + ':gust', 40), dn = noise(seed + ':dem', 75), wn = noise(seed + ':wfc', 90);
    S.err = (def.err == null ? 0.05 : def.err) * dif.err;
    S.wx = {
      temp: t => curve(W.temp || 50, t), storm: t => clamp(curve(W.storm || 0, t), 0, 1), ice: t => curve(W.ice || 0, t),
      windFc: t => Math.max(0, curve(W.windFc || W.wind || 10, t) + (W.windFc ? 0 : wn(t) * 3)),
      wind: t => Math.max(0, curve(W.wind || 10, t) + gust(t) * (2 + 9 * clamp(curve(W.storm || 0, t), 0, 1))),
      cloud: t => clamp(curve(W.cloud || 0, t), 0, 1), dem: dn
    };
    // when the storm may fault each line: rolls drawn once, compared with the hazard of the moment
    const rr = K.rng(seed + ':faults');
    S.rolls = {}; Object.keys(LINES).forEach(id => { const a = new Float64Array(LEN + 1); for (let i = 0; i <= LEN; i++) a[i] = rr(); S.rolls[id] = a; });
    if (st.black) blackout(S, 'start');
    (st.faults || []).forEach(id => { S.lines[id].fault = true; });
    if (st.calDown) S.calDown = st.calDown;
    refresh(S);
    return S;
  }

  // ---- sun and wind
  function sunAt(def, t) {
    const ss = def.sunset == null ? 60 : def.sunset, sr = def.sunrise == null ? 900 : def.sunrise;
    let s = Math.min(clamp((ss - t) / 100, 0, 1), 1) ;
    if (t > (ss + sr) / 2) s = clamp((t - sr) / 120, 0, 1);
    s = smooth(s);
    if (def.eclipse) { const e = def.eclipse, k = t < e[0] || t > e[2] ? 0 : t < e[1] ? (t - e[0]) / (e[1] - e[0]) : (e[2] - t) / (e[2] - e[1]); s *= 1 - 0.93 * smooth(clamp(k, 0, 1)); }
    return s;
  }
  const dark = (def, t) => sunAt(def, t) < 0.25 || (def.eclipse && t > def.eclipse[0] + 10 && t < def.eclipse[2] - 10 && sunAt(def, t) < 0.4);
  function windPower(v, cut) { if (v < 6 || v >= cut) return 0; if (v >= 30) return 1; return smooth((v - 6) / 24); }

  // ---- demand: one district at minute t, as the town wants it (dr: appeals count)
  function demandOf(S, d, t, how) {
    const def = S.def, wx = S.wx, T = wx.temp(t), sp = S.spec;
    let v = d.mw * curve(PROFILE[d.kind], t);
    if (d.homes) {
      v += d.mw * sp.insul * (0.012 * Math.max(0, 55 - T) + 0.016 * Math.max(0, T - 75) * (t < H(23) ? 1 : 0.55));
      if (def.holiday) v *= curve(def.holiday, t);
    }
    if (d.kind === 'market' && def.ovens) v += curve(def.ovens, t);
    if (d.kind === 'water' && T > 80) v *= 1.15;
    if (d.tram && (t < H(24.5) || t > H(29.5))) v += 1.5 * (def.trams || 1);
    if (d.kind === 'ghost') v = d.mw * (1 + 2.6 * curve(def.weather && def.weather.storm || 0, t) * (def.wetGround == null ? 1 : def.wetGround)) * (def.ghost || 1);
    if (d.kind === 'mill' && def.mill) v *= curve(def.mill, t);
    if (dark(def, t)) v += 0.35;
    const g = def.game;
    if (g) {
      const end = g.end + (how && how.truth && g.extra ? g.extra : 0);
      if (d.kind === 'stadium' && t > g.kick - 45 && t < end + 25) v += g.mw || 5;
      if (d.homes && t > g.kick && t < end) v *= 1.03;
      if ((d.homes || d.kind === 'water') && t > g.half && t < g.half + 16) v *= d.kind === 'water' ? 1.35 : 1.1;
    }
    (def.loads || []).forEach(l => { if (l.d === d.id && t >= l.from && t < l.to && (!l.surprise || (how && how.truth))) v += l.mw; });
    if (how && how.truth && S.spikes) S.spikes.forEach(x => { if (x.d === d.id && t >= x.from && t < x.to) v += x.mw; });
    if (how && how.dr && (d.homes || d.kind === 'market')) { const r = S.dr; if (t >= r.from && t < r.until) v *= 1 - sp.drPct; else if (t >= r.until && t < r.back) v *= 1 + 0.035; }
    return Math.max(0, v);
  }
  // the whole town as it truly is at minute t, every district on
  function trueTotal(S, t) { let s = 0; S.spec.dists.forEach(d => { s += demandOf(S, d, t, { truth: 1 }); }); return s * (1 + S.wx.dem(t) * S.err); }
  // what the forecast says at minute `now` about minute t: { mid, lo, hi }
  function forecast(S, t, now) {
    now = now == null ? S.t : now;
    let base = 0; S.spec.dists.forEach(d => { base += demandOf(S, d, t, { dr: 1 }); });
    const q = clamp((t - now) / S.spec.horizon, 0, 1), mid = base * (1 + S.wx.dem(t) * S.err * (1 - q)), band = base * S.err * (q * 1.15 + 0.004);
    return { mid, lo: mid - band, hi: mid + band };
  }
  function windForecast(S, t, now) {
    now = now == null ? S.t : now;
    const q = clamp((t - now) / S.spec.horizon, 0, 1), fc = S.wx.windFc(t), tr = S.wx.wind(t), mid = fc + (tr - fc) * (1 - q), band = (2.5 + 0.22 * fc) * q;
    const mw = S.spec.units.wind.max, cut = S.spec.windCut, P = v => windPower(v, cut) * mw;
    const lo = Math.max(0, mid - band), hi = mid + band, ps = [P(lo), P(mid), P(hi)];
    if (lo < 30 && hi > 30) ps.push(P(30)); if (lo < cut && hi >= cut) ps.push(0);
    return { v: mid, vlo: lo, vhi: hi, mid: P(mid), lo: Math.min.apply(null, ps), hi: Math.max.apply(null, ps) };
  }
  const solarAt = (S, t) => S.spec.units.solar.max * sunAt(S.def, t) * (1 - 0.75 * S.wx.cloud(t));

  // ---- orders: everything the player does is one of these, kept with its minute (a night replays from them)
  // { k: 'plan', u, bars: [[from, to] …] } · { k: 'batt', mode } · { k: 'floor', v } · { k: 'cal', on } · { k: 'dr' }
  // { k: 'switch', d, on } · { k: 'tie', id, on } · { k: 'crew', line } · { k: 'reset', line } · { k: 'shed', list } · { k: 'start', u }
  function order(S, o) {
    if (S.over || !o || typeof o !== 'object') return false;
    const ok = apply(S, o);
    if (ok) { S.log.push([S.t, o]); refresh(S); }
    return ok;
  }
  function apply(S, o) {
    const U = S.units;
    switch (o.k) {
      case 'plan': {
        const u = U[o.u], sp = S.spec.units[o.u]; if (!u || !sp || !sp.lane || !Array.isArray(o.bars)) return false;
        // what is past stays as it was; a bar that has begun keeps its start
        const bars = o.bars.filter(b => Array.isArray(b) && b.length === 2 && isFinite(b[0]) && isFinite(b[1])).map(b => [Math.round(b[0]), Math.round(clamp(b[1], 0, LEN))]).filter(b => b[1] > b[0] && b[1] > S.t).sort((a, b) => a[0] - b[0]);
        const merged = []; bars.forEach(b => { const l = merged[merged.length - 1]; if (l && b[0] <= l[1]) l[1] = Math.max(l[1], b[1]); else merged.push(b.slice()); });
        merged.forEach(b => { if (b[0] < S.t) b[0] = S.t; });
        const keep = u.bars.filter(b => b[1] <= S.t), cur = u.bars.find(b => b[0] < S.t && b[1] > S.t);
        if (cur && merged.length && merged[0][0] <= S.t) merged[0][0] = cur[0];
        u.bars = keep.concat(merged); return true;
      }
      case 'batt': if (!['auto', 'charge', 'spend', 'hold'].includes(o.mode)) return false; S.battMode = o.mode; return true;
      case 'floor': S.floor = clamp(+o.v || 0, 0, 0.95); return true;
      case 'cal': S.calOn = !!o.on; return true;
      case 'dr': { const r = S.dr; if (r.left <= 0 || S.t < r.back) return false; r.left--; r.from = S.t + 10; r.until = S.t + 100; r.back = S.t + 160; S.cost += 600; return true; }
      case 'switch': {
        const d = S.dist[o.d]; if (!d) return false;
        if (o.on) { if (d.on) return false; if (S.black && !busAlive(S)) return false; d.on = true; d.why = ''; d.back = S.t; }
        else { if (!d.on) return false; d.on = false; d.why = 'you'; }
        return true;
      }
      case 'tie': if (!(o.id in S.ties)) return false; S.ties[o.id] = !!o.on; return true;
      case 'crew': {
        const l = S.lines[o.line]; if (!l || !l.fault || l.crew || S.crewsOut >= S.spec.crews) return false;
        l.crew = true; l.fix = LINES[o.line].fix * S.dif.fix; S.crewsOut++; S.cost += 300; return true;
      }
      case 'reset': { const l = S.lines[o.line]; if (!l || !l.trip || l.cool > 0) return false; l.trip = false; return true; }
      case 'shed': { if (!Array.isArray(o.list)) return false; const have = S.shed.slice().sort().join(); if (o.list.slice().sort().join() !== have) return false; S.shed = o.list.slice(); return true; }
      case 'start': {                                  // the dam after a blackout
        const u = U[o.u]; if (!u || o.u !== 'hydro' || u.st !== 'off' || !S.lines.dam || S.lines.dam.fault) return false;
        if (!busAlive(S)) return false; u.st = 'warm'; u.w = S.spec.units.hydro.warm; return true;
      }
    }
    return false;
  }
  const lanes = S => Object.keys(S.units).filter(id => S.spec.units[id].lane);
  const wants = (u, t) => u.bars.some(b => b[0] <= t && t < b[1]);
  // is there a live source on the town bus?
  function busAlive(S) {
    const U = S.units;
    return ['diesel', 'hydro', 'coal', 'gasA', 'gasB', 'nuc'].some(id => U[id] && U[id].st === 'on') || (S.calOn && calLive(S) && !S.blackCal);
  }
  const calLive = S => !S.lines.cal.fault && !S.lines.cal.trip && S.calDown <= S.t;
  function blackout(S, why) {
    S.black = true;
    Object.keys(S.units).forEach(id => { const u = S.units[id]; if (['wind', 'solar', 'batt', 'cal'].includes(id)) { u.p = 0; return; } if (u.st === 'on' || u.st === 'warm') { u.st = 'off'; u.p = 0; u.stopAt = S.t; } });
    S.units.nuc.tripped = true;
    Object.keys(S.dist).forEach(id => { const d = S.dist[id]; if (d.on) { d.on = false; d.why = 'blackout'; } });
    S.blackCal = true;                                 // after a collapse Calder does not take us back by itself
    if (why !== 'start') S.news.push({ k: 'blackout' });
  }

  // which districts are fed this minute: own feeder, or through a closed tie from a healthy neighbor
  function feed(S) {
    const ok = id => { const l = S.lines[id]; return !l.fault && !l.trip; }, via = {};
    FEEDERS.forEach(id => { via[id] = ok(id) ? id : null; });
    for (let pass = 0; pass < 4; pass++) TIES.forEach(t => { if (!S.ties[t]) return; const a = t[0], b = t[1]; if (!via[a] && via[b]) via[a] = via[b]; else if (!via[b] && via[a]) via[b] = via[a]; });
    return via;
  }

  // ---- the balance of one minute: who makes how much. → { load, gen, short, extra, cap, res, parts }
  function dispatch(S, load, t, commit) {
    const U = S.units, sp = S.spec.units, bus = busAlive(S), out = { load, parts: {} };
    const rng = {};                                     // [lo, hi, cost] per source
    const put = (id, lo, hi, cost) => { rng[id] = [lo, Math.max(lo, hi), cost]; };
    if (U.nuc.st === 'on') put('nuc', sp.nuc.max, sp.nuc.max, 0);
    ['coal', 'gasA', 'gasB', 'diesel'].forEach(id => {
      const u = U[id]; if (!u || u.st !== 'on') return; const s = sp[id], w = wants(u, t);
      if (w) put(id, Math.max(s.min, u.p - s.down), Math.min(s.max, u.p + s.up), s.cost);
      else { const v = Math.max(0, u.p - s.down * 2); put(id, v, v, s.cost); }
    });
    const h = U.hydro;
    if (h.st === 'on' && bus) { const room = Math.max(0, S.lake - S.floor * LAKE) * 60; put('hydro', Math.max(0, Math.min(h.p - sp.hydro.down, room)), Math.min(sp.hydro.max, h.p + sp.hydro.up, room), 60); }
    if (bus && !S.lines.ridge.fault && !S.lines.ridge.trip && S.windOff <= 0) put('wind', 0, S.wx.wind(t) >= S.spec.windCut ? 0 : windPower(S.wx.wind(t), S.spec.windCut) * sp.wind.max, -2);
    if (bus) put('solar', 0, solarAt(S, t), -1);
    const cal = bus && S.calOn && calLive(S) && !S.blackCal;
    // the battery: what it may give (+) or take (−) this minute
    const bmax = sp.batt.max, give = Math.min(bmax, S.soc * 60), take = Math.min(bmax, (sp.batt.mwh - S.soc) * 60);
    let lo = 0, need = load;
    Object.keys(rng).forEach(id => { lo += rng[id][0]; });
    let charge = 0;
    if (bus && S.battMode === 'charge') charge = take;
    if (bus && S.battMode === 'spend') charge = -give;
    need = load + charge;
    const order2 = Object.keys(rng).sort((a, b) => rng[a][2] - rng[b][2]);
    let gen = 0; const p = {};
    order2.forEach(id => { p[id] = rng[id][0]; gen += p[id]; });
    let left = need - gen;
    for (const id of order2) { if (left <= 0) break; const add = Math.min(left, rng[id][1] - p[id]); if (add > 0) { p[id] += add; gen += add; left -= add; } }
    // auto battery: last before Calder when short; soaks up what must run when there is too much
    if (bus && S.battMode === 'auto') {
      if (left > 0) { const g = Math.min(left, give); charge = -g; left -= g; }
      else if (left < 0) { const g = Math.min(-left, take); charge = g; left += g; }
      // cheap hours: fill from Number Two's or the nuclear share's room
      if (left <= 0 && charge >= 0 && !(p.gasA > 0.01) && !(p.gasB > 0.01) && S.soc < sp.batt.mwh * 0.98) {
        const room = (rng.coal ? rng.coal[1] - p.coal : 0), g = Math.min(take - charge, room, bmax * 0.6);
        if (g > 0) { p.coal += g; gen += g; charge += g; }
      }
    }
    let imp = 0;
    if (cal) { const m = sp.cal.max; if (left > 0) { imp = Math.min(left, m); left -= imp; } else if (left < 0) { imp = Math.max(left, -m); left -= imp; } }
    const supply = gen - Math.max(0, charge) + Math.max(0, -charge) + imp;
    out.gen = supply; out.short = Math.max(0, left); out.extra = Math.max(0, -left); out.parts = p; out.charge = charge; out.imp = imp;
    // fast reserve: what could be added within a minute or two
    let res = 0;
    ['coal', 'gasA', 'gasB', 'diesel', 'hydro'].forEach(id => { if (rng[id]) res += Math.min(rng[id][1], (p[id] || 0) + (sp[id].up || 0) * 2) - (p[id] || 0); });
    res += Math.max(0, give + Math.min(0, -charge > 0 ? charge : 0)) - (charge < 0 ? -charge : 0);
    if (cal) res += Math.max(0, sp.cal.max - Math.max(0, imp));
    out.res = Math.max(0, res);
    let cap = 0; Object.keys(rng).forEach(id => { cap += rng[id][1]; }); out.cap = cap + give + (cal ? sp.cal.max : 0);
    if (commit) {
      Object.keys(p).forEach(id => { U[id].p = p[id]; });
      ['coal', 'gasA', 'gasB', 'diesel', 'hydro', 'nuc', 'wind', 'solar'].forEach(id => { if (U[id] && !(id in p)) U[id].p = 0; });
      U.batt.p = -charge; U.cal.p = imp;
    }
    return out;
  }

  // ---- what hangs on the bus now, district by district
  function loads(S, t) {
    const via = feed(S), out = { per: {}, total: 0, want: 0, line: {} };
    FEEDERS.forEach(f => { out.line[f] = 0; });
    const k = 1 + S.wx.dem(t) * S.err;
    S.spec.dists.forEach(d => {
      const x = S.dist[d.id], v = demandOf(S, d, t, { truth: 1, dr: 1 }) * k * (1 + 0.5 * clamp(1 - (t - x.back) / 20, 0, 1));
      const fed = via[d.feeder], lit = x.on && !!fed && (!S.black || busAlive(S));
      x.lit = lit; x.fedBy = fed;
      out.want += demandOf(S, d, t, { truth: 1 }) * k;
      out.per[d.id] = lit ? v : 0;
      if (lit) { out.total += v; out.line[fed] += v; }
    });
    return out;
  }

  // ---- after an order or a minute: the numbers of now, for the eyes
  function refresh(S) {
    const t = Math.min(S.t, LEN - 1), L = loads(S, t), d = dispatch(S, L.total, t, false);
    S.now = { load: L.total, want: L.want, gen: d.gen, short: d.short, extra: d.extra, res: d.res, cap: d.cap, parts: d.parts, line: L.line, imp: d.imp, charge: d.charge };
  }

  // ---- one minute
  function step(S) {
    if (S.over) return;
    const t = S.t, U = S.units, sp = S.spec.units, def = S.def, dif = S.dif;
    // things that happen tonight
    (def.events || []).forEach((e, i) => { if (e.t === t && !S.fired[i]) { S.fired[i] = 1; event(S, e); } });
    // units start and stop by their bars
    lanes(S).forEach(id => {
      const u = U[id], s = sp[id], w = wants(u, t);
      if (w && u.st === 'off' && !u.tripped && (busAlive(S) || s.black)) { u.st = 'warm'; u.w = id === 'coal' && t - u.stopAt < 240 ? s.hot : s.warm; S.starts++; S.cost += s.start; }
      if (!w && u.st === 'warm') u.st = 'off';
      if (u.st === 'warm' && (busAlive(S) || s.black)) { u.w--; if (u.w <= 0) { u.st = 'on'; u.p = s.min; u.onAt = t; S.news.push({ k: 'online', u: id }); } }
      if (!w && u.st === 'on' && u.p <= 0.01) { u.st = 'off'; u.p = 0; u.stopAt = t; }
    });
    if (U.hydro.st === 'warm') { U.hydro.w--; if (U.hydro.w <= 0) { U.hydro.st = 'on'; U.hydro.p = 0; S.news.push({ k: 'online', u: 'hydro' }); } }
    // the wind farm stops in a gale and waits for it to ease
    const v = S.wx.wind(t);
    if (v >= S.spec.windCut) { if (S.windOff <= 0 && U.wind.p > 0.5) S.news.push({ k: 'cutout' }); S.windOff = 15; } else if (v < S.spec.windCut - 10 && S.windOff > 0) S.windOff--;
    // storms fault lines
    const storm = S.wx.storm(t), ice = S.wx.ice(t);
    Object.keys(LINES).forEach(id => {
      const l = S.lines[id], L = LINES[id];
      if (l.fault) { if (l.crew) { l.fix -= 1 - 0.55 * storm; if (l.fix <= 0) { l.fault = false; l.crew = false; S.crewsOut--; S.news.push({ k: 'fixed', line: id }); } } return; }
      if (l.cool > 0) l.cool--;
      const hz = (storm * storm * 0.0028 + ice * 0.004) * L.exp * (L.plant ? S.spec.hardP : S.spec.hardF) * dif.fault * (def.faultMul || 1);
      if (hz > 0 && S.rolls[id][t] < hz) fault(S, id);
    });
    // what the town takes, what the plants give
    if (S.dr.from === t) S.news.push({ k: 'dr' });
    let L = loads(S, t), d;
    for (let pass = 0; pass < 12; pass++) {
      d = dispatch(S, L.total, t, false);
      S.f = 60 + 10 * (d.gen - L.total) / Math.max(1, L.total);
      if (!busAlive(S)) S.f = 0;
      if (S.f >= dif.fast || !busAlive(S)) break;
      if (!shedOne(S, 'relay')) { if (S.f < 57.6) { blackout(S, 'collapse'); L = loads(S, t); d = dispatch(S, L.total, t, false); S.f = 0; } break; }
      L = loads(S, t);
    }
    if (busAlive(S) && L.total > 0) {
      if (S.f < dif.slow) { S.low++; if (S.low >= dif.slowMin) { S.low = 0; shedOne(S, 'relay'); L = loads(S, t); d = dispatch(S, L.total, t, false); S.f = 60 + 10 * (d.gen - L.total) / Math.max(1, L.total); } } else S.low = 0;
      // too much: units trip, the smallest first; the nuclear share last
      let guard = 0;
      while (S.f > dif.high && guard++ < 4) {
        const trip = ['gasA', 'gasB', 'diesel', 'coal', 'nuc'].find(id => U[id] && U[id].st === 'on' && U[id].p > 0.1);
        if (!trip) break;
        U[trip].st = 'off'; U[trip].p = 0; U[trip].stopAt = t; U[trip].bars = U[trip].bars.map(b => (b[0] <= t && b[1] > t ? [b[0], t] : b)).filter(b => b[1] > b[0]);
        if (trip === 'nuc') { U.nuc.tripped = true; S.nukeTrip = true; }
        S.news.push({ k: 'over', u: trip });
        d = dispatch(S, L.total, t, false); S.f = 60 + 10 * (d.gen - L.total) / Math.max(1, L.total);
      }
      if (S.f > 60.25) S.overMin++;
    } else if (busAlive(S)) S.f = 60;
    d = dispatch(S, L.total, t, true);
    // feeders that carry too much for five minutes trip
    FEEDERS.forEach(f => { const l = S.lines[f], cap = LINES[f].cap; if (L.line[f] > cap) { l.ovl = (l.ovl || 0) + 1; if (l.ovl >= 5) { l.trip = true; l.cool = 10; l.ovl = 0; S.news.push({ k: 'overload', line: f }); } } else l.ovl = Math.max(0, (l.ovl || 0) - 1); });
    // money, water, charge
    let cost = 0;
    Object.keys(d.parts).forEach(id => { cost += d.parts[id] * (id === 'nuc' ? sp.nuc.cost : sp[id] && sp[id].cost || 0) / 60; });
    S.fuel += cost;
    if (d.imp > 0) { cost += d.imp * S.price / 60; S.impMWh += d.imp / 60; } else if (d.imp < 0) cost += d.imp * 18 / 60;
    S.cost += cost;
    S.lake = Math.max(0, S.lake - (U.hydro.p || 0) / 60 + (def.inflow || 0) / 60);
    S.soc = clamp(S.soc + (d.charge > 0 ? d.charge * 0.92 : d.charge) / 60, 0, sp.batt.mwh);
    // who sat in the dark
    const want = L.want / 60; S.want += want;
    let darkNow = 0;
    S.spec.dists.forEach(x => {
      const z = S.dist[x.id], w = demandOf(S, x, t, { truth: 1 }) / 60;
      if (!z.lit) {
        S.unserved += w; z.dark++; darkNow++; if (x.id === 'sub9') S.sub9Dark++;
        if (x.crit) { S.critDark[x.id] = (S.critDark[x.id] || 0) + 1; S.critMax = Math.max(S.critMax, S.critDark[x.id]); }
      } else if (x.crit) S.critDark[x.id] = 0;
    });
    if (darkNow) S.darkMin += darkNow;
    if (t > 20 && d.res < S.minRes) S.minRes = d.res;
    goalTick(S, t, d);
    S.hist.push({ d: L.want, l: L.total, s: d.gen, cap: d.cap, f: S.f, r: d.res, w: d.parts.wind || 0, dark: darkNow });
    S.lastF = S.f;
    // a hospital on its own diesel holds for minutes only
    if (S.critMax > dif.backup) { S.fail = 'crit'; end(S); return; }
    S.t++;
    if (S.dr.from > 0 && S.t === S.dr.until) S.news.push({ k: 'drEnd' });
    if (S.t >= LEN) end(S); else refresh(S);
  }
  function shedOne(S, why) {
    const fed = feed(S), lit = id => { const z = S.dist[id]; return z && z.on && fed[DIST[id].feeder]; };
    let id = S.shed.find(x => lit(x) && !DIST[x].crit);
    if (!id) id = S.shed.find(x => lit(x));
    if (!id) return false;
    S.dist[id].on = false; S.dist[id].why = why; S.news.push({ k: 'shed', d: id }); return true;
  }
  function fault(S, id) {
    const l = S.lines[id]; if (l.fault) return;
    l.fault = true; l.crew = false; l.trip = false; S.news.push({ k: 'fault', line: id });
  }
  function event(S, e) {
    const U = S.units;
    switch (e.k) {
      case 'trip': { const u = U[e.u]; if (u && u.st !== 'off') { u.st = 'off'; u.p = 0; u.stopAt = S.t; if (e.long) u.tripped = true; u.bars = u.bars.map(b => (b[0] <= S.t && b[1] > S.t ? [b[0], S.t] : b)).filter(b => b[1] > b[0]); S.news.push({ k: 'trip', u: e.u }); } break; }
      case 'fault': fault(S, e.line); break;
      case 'calder': S.calDown = S.t + (e.len || 120); S.news.push({ k: 'calder' }); break;
      case 'price': S.price = e.v; S.news.push({ k: 'price', v: e.v }); break;
      case 'spike': (S.spikes = S.spikes || []).push({ d: e.d, from: S.t, to: S.t + (e.len || 30), mw: e.mw }); break;
      case 'lake': S.lake = Math.max(0, S.lake - e.mwh); S.news.push({ k: 'lake' }); break;
      case 'diesel': S.spec.has.diesel = true; if (!U.diesel) U.diesel = { id: 'diesel', st: 'off', p: 0, w: 0, bars: [], stopAt: -1e9, tripped: false }; break;
    }
  }
  // ---- the night's own goal
  function goalTick(S, t, d) {
    const g = S.def.goal; if (!g) return;
    const inWin = t >= (g.from || 0) && t < (g.to == null ? LEN : g.to);
    if (g.k === 'keep' && inWin && !S.dist[g.d].lit) S.goalBad++;
    if (g.k === 'reserve' && inWin && d.res < g.mw) S.resLow++;
    if (g.k === 'restore' && t === g.by && !S.dist[g.d].lit) S.goalBad = 1;
  }
  function goalMet(S) {
    const g = S.def.goal; if (!g) return true;
    switch (g.k) {
      case 'keep': return S.goalBad === 0;
      case 'reserve': return S.resLow <= 5;
      case 'lake': return S.lake >= g.min * LAKE - 0.01;
      case 'nuke': return !S.nukeTrip;
      case 'noimport': return S.impMWh < 0.5;
      case 'restore': return S.goalBad === 0 && S.t >= g.by;
      case 'sub9': return S.sub9Dark === 0;
      case 'cost': return S.cost <= g.max;
    }
    return true;
  }
  function goalText(g) {
    if (!g) return '';
    const win = (g.from != null ? ' ' + clockOf(g.from) + '–' + clockOf(g.to == null ? LEN : g.to) : '');
    switch (g.k) {
      case 'keep': return 'Keep ' + DIST[g.d].name + ' lit' + (win || ' all night');
      case 'reserve': return 'Hold ' + g.mw + ' MW of fast reserve' + win;
      case 'lake': return 'Keep Pike Lake at ' + Math.round(g.min * 100) + '% or more';
      case 'nuke': return 'Keep the Brask share running';
      case 'noimport': return 'Buy nothing from Calder';
      case 'restore': return 'Light ' + DIST[g.d].name + ' by ' + clockOf(g.by);
      case 'sub9': return 'Keep Substation 9 fed all night';
      case 'cost': return 'Spend at most $' + K.num(g.max);
    }
    return '';
  }
  function end(S) {
    S.over = true;
    const share = S.want > 0 ? S.unserved / S.want : 0;
    if (!S.fail && share > 0.08) S.fail = 'dark';
    const ok = !S.fail, goal = goalMet(S);
    let stars = 0;
    if (ok) { stars = 1; if (goal && S.darkMin <= 30 * 1) stars = 2; if (goal && S.darkMin === 0 && S.cost <= S.budget) stars = 3; }
    S.result = { ok, fail: S.fail, stars, goal, cost: Math.round(S.cost), budget: S.budget, unserved: +(S.unserved).toFixed(1), share, darkMin: S.darkMin, lake: S.lake / LAKE, imp: S.impMWh, minRes: S.minRes === 1e9 ? 0 : S.minRes, sub9Dark: S.sub9Dark, dr: S.spec.drUses - S.dr.left, t: S.t };
    refresh(S);
  }
  // a whole night from its orders → the night at minute `upto` (or its end)
  function replay(def, o, log, upto) {
    const S = newNight(def, o); upto = upto == null ? LEN : upto;
    let i = 0; const L = (log || []).filter(x => Array.isArray(x) && x.length === 2 && isFinite(x[0])).sort((a, b) => a[0] - b[0]);
    while (!S.over && S.t < upto) { while (i < L.length && L[i][0] <= S.t) { order(S, L[i][1]); i++; } if (S.t >= upto) break; step(S); }
    while (!S.over && i < L.length && L[i][0] <= S.t) { order(S, L[i][1]); i++; }
    return S;
  }

  // =========================================================================
  // The robot operator: what a sensible person would do with what the desk shows
  // =========================================================================
  // capacity that will be there at minute t by the plans of now (forecast wind and sun)
  function planned(S, t, extra) {
    const U = S.units, sp = S.spec.units; let c = 0;
    if (U.nuc.st === 'on') c += sp.nuc.max;
    lanes(S).forEach(id => { const u = U[id], s = sp[id]; if (u.tripped) return; const add = extra && extra[id];
      const online = (u.st === 'on' && wants(u, t)) || ((u.st === 'warm' || u.st === 'off') && (wants(u, t) || add) && startOf(S, id, add) <= t);
      if (online) c += s.max; });
    if (U.hydro.st !== 'off' && !S.lines.dam.fault && S.lake > (S.floor + 0.03) * LAKE) c += sp.hydro.max;
    if (!S.lines.ridge.fault) c += windForecast(S, t).lo;
    c += solarAt(S, t) * 0.8;
    return c;
  }
  // when unit id would be on the grid, starting from its bar or now
  function startOf(S, id, add) {
    const u = S.units[id], s = S.spec.units[id];
    if (u.st === 'on') return S.t;
    if (u.st === 'warm') return S.t + u.w;
    const b = add ? [S.t] : u.bars.find(x => x[1] > S.t);
    if (!b) return 1e9;
    const from = Math.max(S.t, b[0]);
    return from + (id === 'coal' && from - u.stopAt < 240 ? s.hot : s.warm);
  }
  function robot(S) {
    const out = [], U = S.units, sp = S.spec.units, t = S.t;
    if (S.over) return out;
    const lead = (id) => (id === 'coal' && t - U.coal.stopAt < 240 ? sp.coal.hot : sp[id].warm);
    // black start: diesel, then the dam, then the town district by district
    if (S.black && !busAlive(S)) { if (U.diesel && !wants(U.diesel, t)) out.push({ k: 'plan', u: 'diesel', bars: [[t, LEN]] }); return out; }
    if (S.black && U.hydro.st === 'off' && !S.lines.dam.fault) out.push({ k: 'start', u: 'hydro' });
    // lines: crews to what is faulted (critical feeders first), ties around what is dead, resets
    const crit = f => S.spec.dists.some(d => d.feeder === f && d.crit);
    const faulted = Object.keys(S.lines).filter(id => S.lines[id].fault && !S.lines[id].crew).sort((a, b) => (crit(b) ? 2 : LINES[b].plant ? 1 : 0) - (crit(a) ? 2 : LINES[a].plant ? 1 : 0));
    let free = S.spec.crews - S.crewsOut;
    faulted.forEach(id => { if (free > 0) { out.push({ k: 'crew', line: id }); free--; } });
    Object.keys(S.lines).forEach(id => { const l = S.lines[id]; if (l.trip && l.cool <= 0) out.push({ k: 'reset', line: id }); });
    const down = f => S.lines[f].fault || S.lines[f].trip;
    TIES.forEach(tie => {
      const a = tie[0], b = tie[1], need = down(a) !== down(b);
      if (need && !S.ties[tie]) { const dead = down(a) ? a : b, live = dead === a ? b : a, sum = (S.now.line[live] || 0) + S.spec.dists.filter(d => d.feeder === dead).reduce((s, d) => s + demandOf(S, d, t, { truth: 1 }), 0);
        if (sum < LINES[live].cap * 0.97 || crit(dead)) out.push({ k: 'tie', id: tie, on: true }); }
      if (!need && S.ties[tie]) out.push({ k: 'tie', id: tie, on: false });
    });
    // tie overloaded: let something go before the feeder trips
    FEEDERS.forEach(f => { if ((S.lines[f].ovl || 0) >= 2) { const id = S.shed.find(x => DIST[x] && S.dist[x].lit && S.dist[x].fedBy === f && !DIST[x].crit); if (id) out.push({ k: 'switch', d: id, on: false }); } });
    // commitment: look ahead; what is missing at the forecast's high edge plus a reserve
    const margin = x => Math.max(10, x * 0.12) + (S.def.goal && S.def.goal.k === 'reserve' && t + 30 >= S.def.goal.from && t < S.def.goal.to ? S.def.goal.mw : 0);
    if (S.def.goal && S.def.goal.k === 'lake' && S.floor < S.def.goal.min) out.push({ k: 'floor', v: S.def.goal.min + 0.02 });
    const gap = (when, extra) => forecast(S, when).hi + margin(forecast(S, when).hi) - planned(S, when, extra) - (S.battMode === 'auto' ? Math.min(sp.batt.max, S.soc * 60) * (S.soc > sp.batt.mwh * 0.3 ? 1 : 0) : 0) - (S.calOn && calLive(S) && !S.blackCal ? sp.cal.max * 0.7 : 0);
    const order3 = ['coal', 'gasA', 'gasB', 'diesel'].filter(id => U[id] && !U[id].tripped);
    for (const id of order3) {
      const u = U[id]; if (u.st !== 'off' || wants(u, t) || u.bars.some(b => b[0] > t)) continue;
      const L = lead(id); let worst = -1e9;
      for (let k = L; k <= Math.min(LEN - t - 1, L + (id === 'coal' ? 240 : 40)); k += 10) worst = Math.max(worst, gap(t + k));
      if (id === 'diesel' && worst < 15) continue;
      if (worst > 0) { out.push({ k: 'plan', u: id, bars: [[t, LEN]] }); break; }
    }
    // let units go when the next hours do not need them: gas after an hour of room, coal when it is only in the way
    for (const id of ['gasB', 'gasA', 'diesel']) {
      const u = U[id]; if (!u || u.st !== 'on' || !wants(u, t) || t - (u.onAt || 0) < 40) continue;
      let worst = -1e9; for (let k = 0; k <= 90; k += 10) worst = Math.max(worst, gap(Math.min(LEN - 1, t + k), null) + sp[id].max);
      if (worst < sp[id].max - 3 && S.now.res > sp[id].max + 6) { out.push({ k: 'plan', u: id, bars: [] }); break; }
    }
    if (U.coal.st === 'on' && wants(U.coal, t)) {
      // must-run over the trough: nuclear and coal at minimum against the lowest forecast
      let lowest = 1e9; for (let k = 0; k <= 60; k += 10) lowest = Math.min(lowest, forecast(S, Math.min(LEN - 1, t + k)).lo);
      const must = (U.nuc.st === 'on' ? sp.nuc.max : 0) + sp.coal.min, soak = Math.min(sp.batt.max, (sp.batt.mwh - S.soc) * 60) + (S.calOn && calLive(S) ? sp.cal.max : 0);
      if (must - soak > lowest - 1) out.push({ k: 'plan', u: 'coal', bars: [] });
    }
    // the battery: spend it on the peak when gas would run anyway? keep it simple: auto
    if (S.battMode !== 'auto') out.push({ k: 'batt', mode: 'auto' });
    if (!S.calOn && gap(t + 5) > 0) out.push({ k: 'cal', on: true });
    // an appeal when the next half hour is short even so
    if (S.dr.left > 0 && t >= S.dr.back) { let worst = -1e9; for (let k = 10; k <= 40; k += 10) worst = Math.max(worst, forecast(S, Math.min(LEN - 1, t + k)).hi - S.now.cap + 2); if (worst > 0) out.push({ k: 'dr' }); }
    // back on: districts in the dark when there is room for them
    const dark = S.spec.dists.filter(d => !S.dist[d.id].on && S.dist[d.id].why !== 'you' && !(S.lines[d.feeder].fault || S.lines[d.feeder].trip) || (!S.dist[d.id].on && S.dist[d.id].why === 'you' && d.crit));
    dark.sort((a, b) => (b.crit || 0) - (a.crit || 0));
    for (const d of dark) { const need = demandOf(S, d, t, { truth: 1 }) * 1.5 + 3; if (S.now.res > need || d.crit) { out.push({ k: 'switch', d: d.id, on: true }); break; } }
    return out;
  }
  // a whole night by the robot (or by nobody) → the night at its end
  function autoplay(def, o, lazy) {
    const S = newNight(def, o);
    while (!S.over) { if (!lazy) robot(S).forEach(x => order(S, x)); step(S); }
    return S;
  }
  // the robot's choices between nights: upgrades in a sensible order, as far as the fund goes
  const ROBOT_BUYS = ['gasB', 'batt2', 'diesel', 'crew3', 'mast', 'hardF', 'insul', 'appeal', 'fast', 'hardP', 'batt3', 'repower', 'roof', 'cal2'];

  // =========================================================================
  // Endless nights and the daily storm: made from a seed
  // =========================================================================
  const SEASON_WX = [
    { name: 'Autumn', temp: [52, 38], sunset: 65, sunrise: 860 }, { name: 'Winter', temp: [28, 8], sunset: -25, sunrise: 900 },
    { name: 'Thaw', temp: [48, 34], sunset: 140, sunrise: 830 }, { name: 'Summer', temp: [94, 72], sunset: 210, sunrise: 760 }, { name: 'Late autumn', temp: [40, 26], sunset: 30, sunrise: 880 }
  ];
  function makeNight(seed, o) {
    o = o || {};
    const r = K.rng('night:' + seed), s = o.season != null ? o.season : r.int(5), w = SEASON_WX[s];
    const hot = s === 3, t0 = w.temp[0] + (r() * 10 - 5), t1 = w.temp[1] + (r() * 10 - 5);
    const stormy = r() < 0.6, sPeak = 120 + r.int(500), sLen = 120 + r.int(300), sMax = stormy ? 0.45 + r() * 0.5 : r() * 0.25;
    const storm = [[0, 0], [Math.max(1, sPeak - sLen / 2), 0.05], [sPeak, sMax], [Math.min(LEN - 1, sPeak + sLen / 2), 0.1], [LEN, 0]];
    const wb = 8 + r.int(14), wind = [[0, wb], [sPeak, wb + sMax * 50], [LEN, wb + r.int(10)]];
    const def = {
      id: 'x:' + seed, title: o.title || 'A ' + w.name.toLowerCase() + ' night', season: s + 1, made: true, sunset: w.sunset, sunrise: w.sunrise,
      weather: { temp: [[0, t0], [H(20), (t0 * 2 + t1) / 3], [H(29), t1], [LEN, t1 + 3]], wind, storm, ice: !hot && t1 < 33 && stormy && r() < 0.5 ? [[0, 0], [sPeak - 60, 0], [sPeak, 1], [sPeak + 120, 0]] : 0, cloud: r() * 0.8 },
      start: { coal: r() < 0.5 ? 'cold' : 60 + r.int(100), lake: 0.25 + r() * 0.6, soc: 0.2 + r() * 0.6 }, price: 120 + r.int(160), budget: 36000 + r.int(16) * 1000, err: 0.04 + r() * 0.04, events: []
    };
    if (r() < 0.45) def.events.push({ t: 60 + r.int(600), k: 'trip', u: r() < 0.6 ? 'coal' : 'gasA' });
    if (r() < 0.35) def.events.push({ t: 60 + r.int(600), k: 'calder', len: 60 + r.int(180) });
    if (r() < 0.3) def.events.push({ t: 30 + r.int(700), k: 'fault', line: r.pick(FEEDERS) });
    if (r() < 0.25) def.game = { kick: H(19.5), half: H(20.3), end: H(21.2), extra: r() < 0.4 ? 30 : 0 };
    if (r() < 0.3) def.goal = r.pick([{ k: 'keep', d: 'garnet' }, { k: 'reserve', mw: 10, from: H(18), to: H(21) }, { k: 'lake', min: 0.2 }, { k: 'noimport' }, { k: 'nuke' }]);
    return def;
  }
  const endless = n => makeNight('endless:' + n, { title: 'Endless night ' + n });
  const daily = day => Object.assign(makeNight('daily:' + day, { title: 'The daily storm' }), { daily: day, id: 'd:' + day });
  const DAILY_TOWN = { up: { gasB: 1, batt2: 1, diesel: 1, mast: 1 }, flags: {} };

  // =========================================================================
  // What is kept, on all devices
  // =========================================================================
  // { at: night reached, st: { night: stars }, best: { night: cost }, town: { up, flags, fund, ax }, seen: { journal ids },
  //   end: ending id, ex: endless reached, eb: endless stars, d: { day: [stars, cost] }, n: notes read }
  const AXES = ['people', 'green', 'fossil', 'calder', 'lake'];
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d);
    const o = { at: num(raw.at, 1, 41, 1), st: {}, best: {}, town: { up: {}, flags: {}, fund: 0, ax: {} }, seen: {}, end: typeof raw.end === 'string' ? raw.end.slice(0, 20) : '', ex: num(raw.ex, 1, 99999, 1), eb: num(raw.eb, 0, 99999, 0), d: {} };
    Object.keys(raw.st || {}).forEach(k => { if (/^\d+$/.test(k) && +k >= 1 && +k <= 40) o.st[k] = num(raw.st[k], 1, 3, 1); });
    Object.keys(raw.best || {}).forEach(k => { if (/^\d+$/.test(k) && +k <= 40 && raw.best[k] >= 0) o.best[k] = num(raw.best[k], 0, 1e7, 0); });
    const t = raw.town && typeof raw.town === 'object' ? raw.town : {};
    Object.keys(t.up || {}).forEach(k => { if (UPG[k] && t.up[k]) o.town.up[k] = 1; });
    Object.keys(t.flags || {}).forEach(k => { if (/^[a-z0-9]{1,16}$/i.test(k) && (typeof t.flags[k] === 'number' || typeof t.flags[k] === 'string')) o.town.flags[k] = typeof t.flags[k] === 'string' ? t.flags[k].slice(0, 16) : num(t.flags[k], -999, 999, 0); });
    o.town.fund = num(t.fund, -100000, 1e7, 20000);
    if (!t.fund && t.fund !== 0) o.town.fund = 20000;
    AXES.forEach(a => { o.town.ax[a] = num((t.ax || {})[a], -99, 99, 0); });
    Object.keys(raw.seen || {}).forEach(k => { if (/^[\w:.-]{1,40}$/.test(k) && raw.seen[k]) o.seen[k] = 1; });
    Object.keys(raw.d || {}).forEach(k => { const v = raw.d[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) o.d[k] = [num(v[0], 0, 3, 0), num(v[1], 0, 1e7, 0)]; });
    return o;
  }
  // two devices: the one further along brings its town; stars and journal are the best of both
  function merge(a, b) {
    const far = (a.at > b.at || (a.at === b.at && Object.keys(a.town.up).length >= Object.keys(b.town.up).length)) ? a : b, o = clean(JSON.parse(JSON.stringify(far)));
    [a, b].forEach(x => {
      Object.keys(x.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, x.st[k]); });
      Object.keys(x.best).forEach(k => { o.best[k] = o.best[k] == null ? x.best[k] : Math.min(o.best[k], x.best[k]); });
      Object.keys(x.seen).forEach(k => { o.seen[k] = 1; });
      Object.keys(x.d).forEach(k => { const y = o.d[k]; if (!y || x.d[k][0] > y[0] || (x.d[k][0] === y[0] && x.d[k][1] < y[1])) o.d[k] = x.d[k].slice(); });
      o.ex = Math.max(o.ex, x.ex); o.eb = Math.max(o.eb, x.eb); if (!o.end && x.end) o.end = x.end;
    });
    return o;
  }
  // the ending, by what the town became
  function ending(town, stars) {
    const ax = town.ax || {}, up = town.up || {}, total = Object.keys(stars || {}).reduce((s, k) => s + stars[k], 0);
    const green = (ax.green || 0) + (up.batt2 ? 1 : 0) + (up.batt3 ? 1 : 0) + (up.roof ? 1 : 0) + (up.repower ? 1 : 0) + (up.insul ? 1 : 0);
    const fossil = (ax.fossil || 0) + (up.gasB ? 1 : 0) + (up.fast ? 1 : 0);
    if (total < 70 || (ax.calder || 0) >= 3) return 'calder';
    if ((ax.lake || 0) >= 3 && green >= fossil) return 'lake';
    if (green >= fossil + 2 && (ax.people || 0) >= 2) return 'lamp';
    if (fossil > green) return 'iron';
    return 'steady';
  }

  const Game = { LEN, T0, H, clockOf, minOf, curve, noise, PROFILE, DISTRICTS, DIST, SHED, LINES, FEEDERS, TIES, UNITS, LAKE, UPGRADES, UPG, DIFF, townSpec,
    newNight, step, order, replay, forecast, windForecast, solarAt, sunAt, windPower, demandOf, trueTotal, dispatch, busAlive, feed, lanes, wants, startOf, planned,
    robot, autoplay, ROBOT_BUYS, makeNight, endless, daily, DAILY_TOWN, SEASON_WX, clean, merge, ending, goalText, goalMet, AXES };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  //@@UI@@
})();
