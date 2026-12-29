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
    { id: 'old', name: 'Old Town', kind: 'homes', mw: 19, feeder: 'A', homes: 1 },
    { id: 'market', name: 'Bakery Row', kind: 'market', mw: 9, feeder: 'A' },
    { id: 'hosp', name: 'County Hospital', kind: 'hospital', mw: 5, feeder: 'B', crit: 1 },
    { id: 'water', name: 'Waterworks', kind: 'water', mw: 4, feeder: 'B', crit: 1 },
    { id: 'stadium', name: 'Ferris Field', kind: 'stadium', mw: 1, feeder: 'C' },
    { id: 'river', name: 'Riverside', kind: 'homes', mw: 15, feeder: 'C', homes: 1, tram: 1 },
    { id: 'hill', name: 'Hillside', kind: 'homes', mw: 18, feeder: 'D', homes: 1 },
    { id: 'garnet', name: 'Garnet Street', kind: 'homes', mw: 3, feeder: 'D', homes: 1, vip: 1 },
    { id: 'north', name: 'Northgate', kind: 'homes', mw: 9, feeder: 'D', homes: 1, grown: 'north' },
    { id: 'mill', name: 'The Cannery', kind: 'mill', mw: 10, feeder: 'E' },
    { id: 'sub9', name: 'Substation 9', kind: 'ghost', mw: 0.8, feeder: 'E' }
  ];
  const DIST = {}; DISTRICTS.forEach(d => { DIST[d.id] = d; });
  const SHED = ['stadium', 'mill', 'north', 'river', 'hill', 'market', 'old', 'garnet', 'sub9', 'water', 'hosp'];
  // lines: feeders A–E from the town bus, and the lines of the plants out of town
  const LINES = {
    A: { name: 'Feeder A', cap: 52, fix: 55, exp: 1 }, B: { name: 'Feeder B', cap: 22, fix: 45, exp: 0.6 }, C: { name: 'Feeder C', cap: 36, fix: 55, exp: 1.1 },
    D: { name: 'Feeder D', cap: 56, fix: 60, exp: 1.3 }, E: { name: 'Feeder E', cap: 30, fix: 50, exp: 0.9 },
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
      battMode: 'auto', calOn: !!st.cal, calDown: 0, price: def.price || 140, budget: Math.round((def.budget || 40000) * dif.money),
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
    const until = st.coalUntil == null ? LEN : st.coalUntil;            // the plan the day shift left
    if (coal === 'on') { U.coal.st = 'on'; U.coal.p = st.coalP || 30; U.coal.bars = [[-60, until]]; }
    else if (typeof coal === 'number') { U.coal.st = 'warm'; U.coal.w = coal; U.coal.bars = [[-60, until]]; }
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
    (def.events || []).forEach((e, i) => { if (e.t <= 0) { S.fired[i] = 1; event(S, e); } });
    (st.faults || []).forEach(id => { S.lines[id].fault = true; });
    // the day shift hands over a settled grid: if the first half hour would be short, it leaves Peaker A running until 17:30,
    // then the Calder line open, then Peaker B
    if (!S.black) {
      const short30 = () => {
        let worst = -1e9;
        for (let t = 0; t <= 30; t += 5) {
          const on = id => U[id] && U[id].st === 'on' && !U[id].tripped ? spec.units[id].max : 0;
          const c = (U.nuc.st === 'on' ? spec.units.nuc.max : 0) + (U.coal.st === 'on' ? Math.max(U.coal.p, spec.units.coal.max * 0.8) : U.coal.st === 'warm' && U.coal.w <= t ? spec.units.coal.min : 0) + on('gasA') + on('gasB')
            + Math.min(spec.units.hydro.max, Math.max(0, S.lake - S.floor * LAKE)) * 0.9 + spec.units.wind.max * windPower(S.wx.wind(t), spec.units.wind.cut || 56) + solarAt(S, t)
            + Math.min(spec.units.batt.max, S.soc * 2) + (S.calOn && calLive(S) ? spec.units.cal.max : 0);
          worst = Math.max(worst, trueTotal(S, t) + 3 - c);
        }
        return worst > 0;
      };
      const hand = id => { const u = U[id]; if (!u || u.tripped || u.st !== 'off') return false; u.st = 'on'; u.p = spec.units[id].max; u.onAt = -30; u.bars = [[-30, 30]]; S.handover = (S.handover || 0) + 1; return true; };
      if (short30()) hand('gasA');
      if (short30() && calLive(S) && !S.calOn) { S.calOn = true; S.calUntil = 30; }
      if (short30()) hand('gasB');
    }
    // the day shift hands over a settled grid: the dam already at the output the evening asks of it
    refresh(S); if (U.hydro.st === 'on' && S.lake > S.floor * LAKE + 10) { U.hydro.p = Math.min(spec.units.hydro.max, Math.max(12, S.now.short + 8)); refresh(S); }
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
      v += d.mw * sp.insul * (0.009 * Math.max(0, 55 - T) + 0.02 * Math.max(0, T - 75) * (t < H(23) ? 1 : 0.55));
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
      case 'cal': S.calOn = !!o.on; S.calUntil = null; return true;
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
    if (h.st === 'on' && bus) { const room = Math.max(0, S.lake - S.floor * LAKE) * 60; put('hydro', Math.max(0, Math.min(h.p - sp.hydro.down, room)), Math.min(sp.hydro.max, h.p + sp.hydro.up, room), S.lake > 0.85 * LAKE ? 10 : 60); }   // a full lake would spill: its water is the cheapest
    if (bus && !S.lines.ridge.fault && !S.lines.ridge.trip && S.windOff <= 0) put('wind', 0, S.wx.wind(t) >= S.spec.windCut ? 0 : windPower(S.wx.wind(t), S.spec.windCut) * sp.wind.max, -2);
    if (bus) put('solar', 0, solarAt(S, t), -1);
    const cal = bus && S.calOn && calLive(S) && !S.blackCal;
    if (cal) put('cal', 0, sp.cal.max, S.price);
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
    let exp = 0;
    if (cal && left < 0) { exp = Math.min(-left, sp.cal.max); left += exp; }           // what is left over is sold to Calder
    const imp = (p.cal || 0) - exp;
    const supply = gen - Math.max(0, charge) + Math.max(0, -charge) - exp;
    out.gen = supply; out.short = Math.max(0, left); out.extra = Math.max(0, -left); out.parts = p; out.charge = charge; out.imp = imp;
    // fast reserve: what could be added within a minute or two
    let res = 0;
    ['coal', 'gasA', 'gasB', 'diesel', 'hydro'].forEach(id => { if (rng[id]) res += Math.min(rng[id][1], (p[id] || 0) + (sp[id].up || 0) * 2) - (p[id] || 0); });
    if (rng.cal) res += rng.cal[1] - (p.cal || 0);
    res += Math.max(0, give + Math.min(0, -charge > 0 ? charge : 0)) - (charge < 0 ? -charge : 0);
    out.res = Math.max(0, res);
    let cap = 0; Object.keys(rng).forEach(id => { cap += rng[id][1]; }); out.cap = cap + give;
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
    if (S.calUntil != null && t >= S.calUntil) { S.calUntil = null; S.calOn = false; S.news.push({ k: 'calend' }); }   // the day shift's arrangement with Calder runs out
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
      const hz = (storm * storm * 0.002 + ice * 0.0016) * L.exp * (L.plant ? S.spec.hardP : S.spec.hardF) * dif.fault * (def.faultMul || 1);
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
    if (S.critMax > (def.backup || dif.backup)) { S.fail = 'crit'; end(S); return; }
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
      case 'keep': return S.goalBad <= 10;
      case 'reserve': return S.resLow <= 5;
      case 'lake': return S.lake >= g.min * LAKE - 0.01;
      case 'spill': return S.lake <= g.max * LAKE + 0.01;
      case 'nuke': return !S.nukeTrip;
      case 'noimport': return S.impMWh < 0.5;
      case 'restore': return S.goalBad === 0 && S.t >= g.by;
      case 'sub9': return S.sub9Dark <= 10;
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
      case 'spill': return 'Bring Pike Lake down to ' + Math.round(g.max * 100) + '% by morning';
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
    const allow = S.def.allow || 0.05;              // the share of the town's night that may go dark
    if (!S.fail && share > allow) S.fail = 'dark';
    const ok = !S.fail, goal = goalMet(S);
    let stars = 0;
    if (ok) { stars = 1; if (goal && share <= allow * 0.3) stars = 2; if (goal && share <= allow * 0.06 && S.cost <= S.budget) stars = 3; }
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
    if (U.hydro.st !== 'off' && !S.lines.dam.fault) { const room = Math.max(0, S.lake - S.floor * LAKE); c += Math.min(sp.hydro.max, room / Math.max(1, (t - S.t) / 60 + 1.5)); }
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
      if (need && !S.ties[tie]) {
        // through the neighbor, with as many of the dead feeder's districts as it can carry
        const dead = down(a) ? a : b, live = dead === a ? b : a, room = LINES[live].cap * 0.92 - (S.now.line[live] || 0);
        const ds = S.spec.dists.filter(d => d.feeder === dead && S.dist[d.id].on).sort((x, y) => S.shed.indexOf(y.id) - S.shed.indexOf(x.id));
        let sum = 0; const off = [];
        ds.forEach(d => { const v = demandOf(S, d, t, { truth: 1 }) * 1.3; if (sum + v <= room || d.crit) sum += v; else off.push(d.id); });
        if (room > 1 && (off.length < ds.length || !ds.length)) { off.forEach(id => out.push({ k: 'switch', d: id, on: false })); out.push({ k: 'tie', id: tie, on: true }); }
      }
      if (!need && S.ties[tie]) out.push({ k: 'tie', id: tie, on: false });
    });
    // tie overloaded: let something go before the feeder trips
    FEEDERS.forEach(f => { if ((S.lines[f].ovl || 0) >= 2) { const id = S.shed.find(x => DIST[x] && S.dist[x].lit && S.dist[x].fedBy === f && !DIST[x].crit); if (id) out.push({ k: 'switch', d: id, on: false }); } });
    // commitment: look ahead; what is missing at the forecast's high edge plus a reserve
    const margin = x => Math.max(10, x * 0.12) + (S.def.goal && S.def.goal.k === 'reserve' && t + 30 >= S.def.goal.from && t < S.def.goal.to ? S.def.goal.mw : 0);
    const order3 = ['coal', 'gasA', 'gasB', 'diesel'].filter(id => U[id] && !U[id].tripped);
    // water: keep in the lake what the later hours will need when everything else is running
    const st0 = S.def.start || {}, base = Math.max(st0.floor == null ? 0.15 : st0.floor, S.def.goal && S.def.goal.k === 'lake' ? S.def.goal.min + 0.02 : 0);
    if (t % 10 === 0 && U.hydro.st !== 'off') {
      const others = k => (U.nuc.st === 'on' ? sp.nuc.max : 0) + order3.reduce((c, id) => c + sp[id].max, 0) + (S.lines.ridge.fault ? 0 : windForecast(S, k).lo) + solarAt(S, k) * 0.8 + (calLive(S) && !S.blackCal ? sp.cal.max : 0) + sp.batt.max * 0.5;
      let need = 0; for (let k = t + 40; k < LEN; k += 10) need += Math.max(0, forecast(S, k).mid + 4 - others(k)) * 10 / 60;
      const v = Math.round(clamp(base + need * 1.1 / LAKE, base, 0.9) * 100) / 100;
      if (Math.abs(v - S.floor) >= 0.02) out.push({ k: 'floor', v });
    }
    const gap = (when, extra) => forecast(S, when).hi + margin(forecast(S, when).hi) - planned(S, when, extra) - (S.battMode === 'auto' ? Math.min(sp.batt.max, S.soc * 60) * (S.soc > sp.batt.mwh * 0.3 ? 1 : 0) : 0) - (S.calOn && calLive(S) && !S.blackCal ? sp.cal.max * 0.7 : 0);
    // a plan that ends while the hours after it still need the unit: carry it on
    order3.forEach(id => { const u = U[id], b = u.bars.find(x => x[0] <= t && x[1] > t); if (!b || b[1] >= LEN || b[1] - t > 20 || u.st === 'off') return;
      let worst = -1e9; for (let k = b[1] - t; k <= b[1] - t + 120 && t + k < LEN; k += 10) worst = Math.max(worst, gap(t + k)); if (worst > -S.spec.units[id].max * 0.5) out.push({ k: 'plan', u: id, bars: u.bars.filter(x => x !== b).concat([[b[0], LEN]]) }); });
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
    const g0 = S.def.goal, resWin = g0 && g0.k === 'reserve' && t + 25 >= g0.from && t < g0.to;
    if (!S.calOn && (gap(t + 5) > 0 || S.price < sp.gasA.cost || resWin || S.now.res < 6)) out.push({ k: 'cal', on: true });
    if (resWin && S.now.res < g0.mw + 3) { const id = ['gasA', 'gasB', 'diesel'].find(x => U[x] && !U[x].tripped && U[x].st === 'off' && !wants(U[x], t)); if (id) out.push({ k: 'plan', u: id, bars: [[t, Math.min(LEN, g0.to + 10)]] }); }
    // an appeal when the next half hour is short even so
    if (S.dr.left > 0 && t >= S.dr.back) { let worst = -1e9; for (let k = 10; k <= 40; k += 10) worst = Math.max(worst, forecast(S, Math.min(LEN - 1, t + k)).hi - S.now.cap + 2); if (worst > 0) out.push({ k: 'dr' }); }
    // back on: districts in the dark when there is room for them
    const fedNow = feed(S), dark = S.spec.dists.filter(d => !S.dist[d.id].on && fedNow[d.feeder] && (S.now.line[fedNow[d.feeder]] || 0) + demandOf(S, d, t, { truth: 1 }) * 1.3 < LINES[fedNow[d.feeder]].cap);
    dark.sort((a, b) => (b.crit || 0) - (a.crit || 0));
    for (const d of dark) { const need = demandOf(S, d, t, { truth: 1 }) * 1.25 + 1.5; if (S.now.res > need || d.crit) { out.push({ k: 'switch', d: d.id, on: true }); break; } }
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
      start: { coal: r() < 0.5 ? 'cold' : 60 + r.int(100), lake: 0.25 + r() * 0.6, soc: 0.2 + r() * 0.6 }, price: 120 + r.int(160), budget: 36000 + r.int(16) * 1000, err: 0.04 + r() * 0.04, events: [],
      allow: stormy ? 0.1 : 0.05
    };
    if (r() < 0.45) def.events.push({ t: 60 + r.int(600), k: 'trip', u: r() < 0.6 ? 'coal' : 'gasA' });
    if (r() < 0.35) def.events.push({ t: 60 + r.int(600), k: 'calder', len: 60 + r.int(180) });
    if (r() < 0.3) def.events.push({ t: 30 + r.int(700), k: 'fault', line: r.pick(FEEDERS) });
    if (r() < 0.25) def.game = { kick: H(19.5), half: H(20.3), end: H(21.2), extra: r() < 0.4 ? 30 : 0 };
    if (r() < 0.3) def.goal = r.pick([{ k: 'keep', d: 'garnet' }, { k: 'reserve', mw: 10, from: H(18), to: H(21) }, { k: 'lake', min: 0.2 }, { k: 'noimport' }, { k: 'nuke' }]);
    return def;
  }
  const DAILY_TOWN = { up: { gasB: 1, batt2: 1, diesel: 1, mast: 1 }, flags: {} };
  // a made night is kept only if a careful operator can carry it; else it is eased, step by step
  function fair(def, town) {
    for (let k = 0; k < 6; k++) {
      const S = autoplay(def, { town, diff: 'normal' });
      if (S.result.ok) { def.budget = Math.max(def.budget, Math.ceil(S.result.cost * 1.12 / 1000) * 1000); return def; }
      if (def.events.length) def.events.pop();
      else { def.weather.storm = def.weather.storm.map(p => [p[0], p[1] * 0.6]); def.weather.ice = 0; def.start.lake = Math.min(0.9, def.start.lake + 0.15); def.err *= 0.7; }
    }
    return def;
  }
  const endless = (n, town) => fair(makeNight('endless:' + n, { title: 'Endless night ' + n }), town || DAILY_TOWN);
  const daily = day => fair(Object.assign(makeNight('daily:' + day, { title: 'The daily storm' }), { daily: day, id: 'd:' + day }), DAILY_TOWN);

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
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('nightgrid.css');
  const ID = 'nightgrid', STORY_URL = './txt/widgets/nightgrid/nightgrid-story.js';
  const INK = { paper: '#efe6d1', paper2: '#e6dbc2', grid: 'rgba(110,88,50,.16)', grid2: 'rgba(110,88,50,.32)', red: '#b0261c', blue: '#1d4f8f', pencil: 'rgba(70,60,40,.22)', text: '#3b3326', faint: '#7a6d55', amber: '#c27a12', green: '#2d7a3a' };
  const SAFE = { red: '#a3460a', blue: '#1a56b0', amber: '#7a3fb0' };
  const LANE_NAME = { coal: 'No. Two', gasA: 'Peaker A', gasB: 'Peaker B', diesel: 'Diesel' };
  const UNIT_ORDER = ['nuc', 'coal', 'gasA', 'gasB', 'diesel', 'hydro', 'wind', 'solar', 'batt', 'cal'];

  function open() {
    const F = K.panel({
      id: ID, title: '💡 The Night Grid', game: true, sound: true, size: [1000, 740],
      html: `
        <div class="ck-stage ng-stage"><canvas class="ck-hold" role="img" aria-label="The town and the desk"></canvas>
          <div class="ng-call" hidden role="button" tabindex="0"><i class="ng-av"></i><div class="ng-txt"><b></b><span></span></div><em></em></div>
          <div class="ng-load" hidden>Wickett at dusk…</div></div>
        <div class="ng-side"><div class="ng-goal"></div><ol class="ng-log"></ol></div>
        <div class="ck-bar">
          <button class="ck-tool go" data-act="run">${K.icon('play')}<span>Run</span></button>
          <button class="ck-tool" data-act="speed">${K.icon('clock')}<span>1×</span></button>
          <button class="ck-tool" data-act="units">${K.icon('bolt')}<span>Plants</span></button>
          <button class="ck-tool" data-act="grid">${K.icon('route')}<span>Lines</span></button>
          <button class="ck-tool" data-act="appeal">${K.icon('bell')}<span>Appeal</span><sup></sup></button>
        </div>`,
      head: [{ id: 'journal', icon: 'book', title: 'Journal', run: () => journal() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Nights', icon: 'moon', run: () => nightsSheet() },
        { label: 'Endless nights', icon: 'refresh', run: () => startEndless() },
        { label: D.state.d[K.dayKey()] ? 'Daily storm: done' : 'Daily storm', icon: 'calendar', run: () => startDaily() },
        G && G.mode !== 'story' ? { label: 'Back to the story', icon: 'left', run: () => startStory(D.state.at > 40 ? 40 : D.state.at) } : null,
        { label: 'Restart this night', icon: 'restart', run: () => restartNight() }],
      help: `<p>Keep Wickett lit from 17:00 to 07:00. <b>Red</b> on the chart is the town's demand ahead, with the forecast band; <b>blue</b> is what your plants will give.</p>
        <p>Slow plants need a head start: Number Two warms for three hours, the peakers for twelve minutes. <b>Tap or drag in a lane</b> to plan a run; drag its ends to move it; tap it to clear it.</p>
        <p>The needle is the frequency. Short of power it falls below 60 Hz and relays switch districts off; with too much it rises and plants trip.</p>
        <p><b>Plants</b>: battery, the lake you keep, Calder. <b>Lines</b>: crews, ties, the order in which districts go. <b>Appeal</b> asks the town to save for an hour and a half.</p>
        <p>Tap a district in the town to switch it. The hospital and the waterworks may never stay dark.</p>
        <p>Pause any time: every order works while paused.</p>`,
      layout, save, pause: () => hold(true), resume: () => hold(false),
      back: () => { if (drag) { drag = null; draw(); return true; } return false; },
      keys(k) {
        if (!G || !G.S) return false;
        if (k === ' ' || k === 'p') { acts.run(); return true; }
        const a = { s: 'speed', u: 'units', l: 'grid', a: 'appeal', j: null }[k];
        if (a) { acts[a](); return true; }
        if (k === 'j') { journal(); return true; }
        if (k === 'ArrowRight' && !G.running) { stepMinutes(10); return true; }
        if (k === 'Enter' && G.call) { nextCall(); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { game: null, diff: 'normal', amb: 1, pause: 1, calm: 0, safe: 0, big: 0, speed: 1 });
    const C = F.canvas(F.q('canvas')), L = F.loop(frame, false);
    let ST = null, G = null, R = null, TW = null, drag = null, pin = null, lastNews = 0, chartData = null, fx = { flash: 0, bolt: null, sparks: [] };
    const callEl = F.q('.ng-call'), logEl = F.q('.ng-log'), goalEl = F.q('.ng-goal');
    F.q('.ng-load').hidden = false;

    // ---- the story file, then the night where it was left
    K.load(STORY_URL).then(() => {
      if (!F.open) return;
      ST = window.__nightgridStory;
      F.q('.ng-load').hidden = true;
      const was = P.game;
      try {
        if (was && was.mode === 'story' && was.n >= 1 && was.n <= 40) begin({ mode: 'story', n: was.n }, was);
        else if (was && was.mode === 'endless' && was.n >= 1) begin({ mode: 'endless', n: was.n }, was);
        else if (was && was.mode === 'daily' && was.day === K.dayKey()) begin({ mode: 'daily', day: was.day }, was);
        else startStory(Math.min(40, D.state.at));
      } catch (e) { console.warn(e); startStory(Math.min(40, D.state.at)); }
    }, () => { F.q('.ng-load').textContent = 'The story could not be loaded.'; });

    // =====================================================================
    // A night
    // =====================================================================
    const nightDef = o => (o.mode === 'story' ? ST.nights[o.n - 1] : o.mode === 'endless' ? endless(o.n) : daily(o.day));
    const townFor = o => (o.mode === 'daily' ? DAILY_TOWN : D.state.town);
    function begin(o, was) {
      const def = nightDef(o);
      F.unsheet(); stopRun();
      G = { mode: o.mode, n: o.n || 0, day: o.day || '', def, flips: {}, running: false, speed: P.speed || 1, acc: 0, queue: [], call: null, heard: {}, per: {}, seen: 0, newSeason: false };
      const log = was && Array.isArray(was.log) ? was.log : [], t = was && was.t > 0 ? Math.min(LEN, was.t) : 0;
      G.S = replay(def, { town: townFor(o), diff: P.diff }, log, t);
      G.S.news = []; G.per = perNow();
      // the calls of what is past were heard
      (def.calls || []).forEach((c, i) => { if (callT(c) < G.S.t) G.heard[i] = 1; });
      logEl.innerHTML = '';
      goalEl.innerHTML = def.goal ? '<span class="ck-k">Tonight</span><b>' + K.esc(goalText(def.goal)) + '</b>' : '<span class="ck-k">Tonight</span><b>Keep the town lit</b>';
      if (o.mode === 'story' && G.S.t === 0 && !(was && was.introDone)) {
        const s = ST.seasons[def.season - 1];
        if (s && ST.nights.findIndex(x => x.season === def.season) === o.n - 1) G.queue.push({ who: 'season', text: s.name + ' · ' + s.title, season: s });
        (def.intro || []).forEach(x => G.queue.push({ who: x[0], text: x[1] }));
      }
      if (def.goal && !G.queue.length) F.flash(goalText(def.goal), 2200, 0.32);
      buildTown(); layout(); hud(); save();
      if (G.queue.length) nextCall(); else coachNow();
      if (G.S.over) finished();
    }
    function startStory(n) { begin({ mode: 'story', n: clamp(n, 1, 40) }); }
    function startEndless() { begin({ mode: 'endless', n: D.state.ex }); }
    function startDaily() { begin({ mode: 'daily', day: K.dayKey() }); }
    function restartNight() {
      if (!G) return;
      const was = { mode: G.mode, n: G.n, day: G.day, log: G.S.log.slice(), t: G.S.t, introDone: 1 };
      begin({ mode: G.mode, n: G.n, day: G.day }, { introDone: 1 });
      F.snack('Back to 17:00', 'Undo', () => begin({ mode: was.mode, n: was.n, day: was.day }, was));
    }
    function save() { if (G && G.S && !G.S.over) P.set('game', { mode: G.mode, n: G.n, day: G.day, log: G.S.log, t: G.S.t, introDone: 1 }); }
    const callT = c => (typeof c[0] === 'string' ? minOf(c[0]) : c[0]);

    // ---- running
    function run(on) {
      if (!G || !G.S || G.S.over) return;
      G.running = on; F.coach.done();
      if (on) { audioUp(); L.start(); } else { ambience(false); draw(); }
      hud();
    }
    function stopRun() { if (G) G.running = false; ambience(false); }
    function hold(on) { if (on) ambience(false); else if (G && G.running) audioUp(); }
    function stepMinutes(n) { for (let i = 0; i < n && G.S && !G.S.over; i++) tick(); chartData = null; draw(); hud(); }
    const acts = {
      run() { if (!G || !G.S) return; if (G.S.over) { finished(); return; } if (G.call) { nextCall(); return; } run(!G.running); F.play('tap'); },
      speed() { if (!G) return; G.speed = G.speed >= 4 ? 1 : G.speed * 2; P.set('speed', G.speed); F.play('tick'); hud(); },
      units() { unitsSheet(); },
      grid() { gridSheet(); },
      appeal() {
        if (!G || !G.S) return;
        if (give({ k: 'dr' })) { F.play('ring'); F.snack('On the radio at ' + clockOf(G.S.t + 10) + ': ' + Math.round(G.S.spec.drPct * 100) + '% less for 90 minutes'); radio('june', pickLine('appeal')); }
        else F.flash(G.S.dr.left ? 'One appeal at a time' : 'No appeals left tonight', 1400, 0.3);
      }
    };
    F.acts(acts);
    // an order from the player: applied, kept, shown
    function give(o) {
      if (!G || !G.S || G.S.over) return false;
      const ok = order(G.S, o);
      if (ok) { chartData = null; save(); hud(); draw(); }
      return ok;
    }

    // one minute of the night, with what it brings
    function tick() {
      const S = G.S; step(S);
      G.per = perNow();
      S.news.splice(0).forEach(news);
      const def = G.def;
      (def.calls || []).forEach((c, i) => { if (!G.heard[i] && callT(c) <= S.t) { G.heard[i] = 1; G.queue.push({ who: c[1], text: c[2] }); } });
      if (G.queue.length && !G.call) { if (P.pause) run(false); nextCall(); }
      if (S.t % 30 === 0) save();
      if (S.over) { run(false); F.later(finished, 500); }
    }
    function perNow() { const S = G.S, out = {}; S.spec.dists.forEach(d => { out[d.id] = S.dist[d.id].lit ? demandOf(S, d, Math.min(S.t, LEN - 1), { truth: 1, dr: 1 }) : 0; }); return out; }
    // what happens, said by the people it happens to
    function news(n) {
      const S = G.S, line = n.line ? LINES[n.line].name : '', dn = n.d ? DIST[n.d].name : '', un = n.u ? S.spec.units[n.u].name : '';
      const k = n.k;
      if (k === 'shed') { F.play('thud'); F.buzz(20); spark(n.d); log('Relay: ' + dn + ' off'); if (!G.firstShed) { G.firstShed = 1; F.coach('Tap a dark district to switch it back on when there is room', 'shed'); } }
      else if (k === 'fault') { F.play('hit'); radio('teo', pickLine('fault').replace('{line}', line)); spark(null, n.line); }
      else if (k === 'fixed') { F.play('go'); log(line + ' repaired'); radio('teo', pickLine('fixed').replace('{line}', line), true); }
      else if (k === 'online') { F.play('go'); log(un + ' on the grid'); }
      else if (k === 'calend') { F.play('tock'); log('The day shift\'s Calder purchase ended at 17:30'); }
      else if (k === 'trip') { F.play('bad'); radio('mags', pickLine('trip').replace('{unit}', un)); }
      else if (k === 'over') { F.play('bad'); radio('mags', pickLine('over').replace('{unit}', un)); }
      else if (k === 'cutout') { radio('june', pickLine('cutout')); }
      else if (k === 'calder') { F.play('bad'); radio('royce', pickLine('calder')); }
      else if (k === 'price') { radio('royce', pickLine('price').replace('{v}', '$' + n.v)); }
      else if (k === 'overload') { F.play('thud'); radio('teo', pickLine('overload').replace('{line}', line)); }
      else if (k === 'blackout') { F.play('lose'); radio('mags', pickLine('blackout')); fx.flash = 1; }
      else if (k === 'dr') log('The appeal is on: the town saves');
      else if (k === 'drEnd') log('The appeal is over');
      else if (k === 'lake') radio('hank', pickLine('lake'));
    }
    const lineRng = K.rng('lines');
    function pickLine(k) { const l = (ST.radio && ST.radio[k]) || ['…']; return l[lineRng.int(l.length)]; }
    function radio(who, text, quiet) {
      log((ST.people[who] ? ST.people[who].name.split(' ')[0] + ': ' : '') + text);
      if (quiet) return;
      G.queue.push({ who, text, radio: 1 });
      if (!G.call) { if (P.pause) run(false); nextCall(); }
    }
    function log(text) {
      const li = document.createElement('li'); li.innerHTML = '<i>' + clockOf(G.S.t) + '</i> ' + K.esc(text); logEl.prepend(li);
      while (logEl.children.length > 30) logEl.lastChild.remove();
    }

    // ---- calls: one line at a time, over the sky
    function nextCall() {
      const c = G.queue.shift();
      if (!c) { G.call = null; callEl.hidden = true; coachNow(); hud(); return; }
      G.call = c;
      const who = ST.people[c.who], av = callEl.querySelector('.ng-av');
      if (c.who === 'season') { av.textContent = ''; av.style.background = ''; callEl.classList.add('season'); callEl.querySelector('b').textContent = c.season.name; callEl.querySelector('span').textContent = c.season.title; }
      else {
        callEl.classList.remove('season');
        av.textContent = who ? who.name.split(' ').map(x => x[0]).join('').slice(0, 2) : '·';
        av.style.background = who ? K.hues[who.hue % 12] : '#777';
        callEl.querySelector('b').textContent = who ? who.name + (who.role ? ' · ' + who.role : '') : '';
        callEl.querySelector('span').textContent = c.text;
        if (!c.radio) log((who ? who.name.split(' ')[0] + ': ' : '') + c.text);
      }
      callEl.querySelector('em').textContent = G.queue.length ? G.queue.length + ' more' : '';
      callEl.hidden = false; callEl.classList.remove('in'); void callEl.offsetWidth; callEl.classList.add('in');
      F.say(callEl.textContent);
      if (c.radio || c.who !== 'season') F.play('card');
      hud();
    }
    F.on(callEl, 'click', () => { F.play('tap'); nextCall(); });
    // the first night teaches by doing, one line at a time
    function coachNow() {
      if (!G || G.mode !== 'story' || G.n !== 1 || G.call) return;
      const S = G.S;
      if (!S.units.gasA.bars.length && S.t < 120) F.coach('Red climbs over blue near 17:40: tap the Peaker A lane at 17:30', 'plan');
      else if (!G.running && S.t < 30) F.coach('Press Run. You can pause and plan at any time', 'run');
    }

    // ---- the end of a night
    function finished() {
      if (!G || !G.S || !G.S.over || F.busy) return;
      const S = G.S, r = S.result, def = G.def;
      P.set('game', null);
      if (G.mode === 'story') {
        if (r.ok) {
          D.state.st[G.n] = Math.max(D.state.st[G.n] || 0, r.stars);
          D.state.best[G.n] = D.state.best[G.n] == null ? r.cost : Math.min(D.state.best[G.n], r.cost);
          D.save();
        }
      } else if (G.mode === 'endless' && r.ok) { D.state.eb += r.stars; if (G.n >= D.state.ex) D.state.ex = G.n + 1; D.save(); }
      else if (G.mode === 'daily') {
        const was = D.state.d[G.day], v = [r.ok ? r.stars : 0, r.cost];
        if (!was || v[0] > was[0] || (v[0] === was[0] && v[1] < was[1])) { D.state.d[G.day] = v; D.save(); }
        K.daily(ID, r.ok ? '★'.repeat(r.stars) + ' $' + K.num(Math.round(r.cost / 100) * 100) : 'dark', r.ok ? { day: G.day } : { failed: true, day: G.day });
      }
      F.play(r.ok ? 'win' : 'lose');
      const why = { crit: 'The hospital or the waterworks sat in the dark too long.', dark: 'Too much of the town went without power.' }[r.fail] || '';
      const k$ = v => '$' + (v / 1000).toFixed(v < 100000 ? 1 : 0) + 'k';
      const rows = [['Lit', (100 - r.share * 100).toFixed(1) + '%'], ['Cost', k$(r.cost) + ' / ' + Math.round(r.budget / 1000) + 'k'], def.goal ? ['Goal', r.goal ? 'met' : 'missed'] : ['Dark', r.darkMin ? K.plural(Math.round(r.darkMin), 'min') : 'none']];
      const next = G.mode === 'story' ? [{ label: r.ok ? 'Morning' : 'Try again', go: true, icon: r.ok ? 'sun' : 'restart', run: () => { if (r.ok) morning(); else begin({ mode: 'story', n: G.n }, { introDone: 1 }); } }]
        : G.mode === 'endless' ? [{ label: r.ok ? 'Next night' : 'Again', go: true, run: () => { begin({ mode: 'endless', n: r.ok ? G.n + 1 : G.n }); } }]
          : [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'The Night Grid, daily storm ' + G.day + ': ' + (r.ok ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) + ' $' + K.num(r.cost) : 'the town went dark') }); return false; } }, { label: 'Story', go: true, run: () => { startStory(Math.min(40, D.state.at)); } }];
      if (!r.ok && G.mode === 'story' && P.diff !== 'relaxed') next.unshift({ label: 'Relaxed', run: () => { P.set('diff', 'relaxed'); begin({ mode: 'story', n: G.n }, { introDone: 1 }); } });
      F.result({ title: r.ok ? (G.mode === 'story' ? def.title + ': morning' : 'Morning') : 'The night got away', stars: r.ok ? r.stars : 0, html: why ? '<p class="ck-p">' + why + '</p>' : '', rows, party: r.ok && r.stars === 3, buttons: next });
    }
    // between nights: what people say, a choice, then the money
    function morning() {
      const def = G.def, n = G.n, lines = (def.win || []).slice();
      const fund0 = D.state.town.fund, r = G.S.result;
      if (D.state.at <= n) {
        const gain = 3000 + Math.max(-8000, Math.round((r.budget - r.cost) * 0.4 / 100) * 100);
        D.state.town.fund = fund0 + gain; D.state.at = n + 1;
        (def.gives || []).forEach(f => { D.state.town.flags[f] = 1; });
        D.state.town.flags.sub9d = (D.state.town.flags.sub9d || 0) + r.sub9Dark;
        D.save(); G.gain = gain;
      } else G.gain = 0;
      showLines(lines, () => talk(def, () => n >= 40 ? finale() : shop(n + 1)));
    }
    function showLines(lines, done) {
      if (!lines.length) { done(); return; }
      let i = 0;
      const s = F.sheet({ title: 'Morning', stay: true, html: '<div class="ng-lines"></div>', buttons: [{ label: 'Next', go: true, run: () => { i++; if (i >= lines.length) { s.close(); done(); return false; } show(); return false; } }] });
      const show = () => { const x = lines[i], who = ST.people[x[0]]; s.q('.ng-lines').innerHTML = person(x[0]) + '<p>' + K.esc(x[1]) + '</p>'; s.go.querySelector('span').textContent = i < lines.length - 1 ? 'Next' : 'Go on'; };
      show();
    }
    const person = id => { const p = ST.people[id]; return p ? '<div class="ng-who"><i class="ng-av" style="background:' + K.hues[p.hue % 12] + '">' + K.esc(p.name.split(' ').map(x => x[0]).join('').slice(0, 2)) + '</i><b>' + K.esc(p.name) + '</b><span>' + K.esc(p.role || '') + '</span></div>' : ''; };
    function talk(def, done) {
      const t = def.talk, key = 'talk' + G.n;
      if (!t || D.state.town.flags[key]) { done(); return; }
      const s = F.sheet({ title: 'A word', stay: true, html: person(t.who) + '<p class="ng-q">' + K.esc(t.q) + '</p>', buttons: t.a.map((a, i) => ({ label: a.l, go: i === 0, run: () => { choose(t, i); s.close(); showLines(a.say || [], done); return false; } })) });
    }
    function choose(t, i) {
      const a = t.a[i], town = D.state.town;
      town.flags['talk' + G.n] = i + 1;
      Object.keys(a.fx || {}).forEach(k => { if (AXES.includes(k)) town.ax[k] = (town.ax[k] || 0) + a.fx[k]; else if (k === 'fund') town.fund += a.fx[k]; else town.flags[k] = a.fx[k]; });
      D.save();
    }
    // the town fund: what to build before the next night
    function shop(next) {
      const town = D.state.town, list = UPGRADES.filter(u => !u.after || town.up[u.after]);
      const html = () => '<div class="ng-fund"><span class="ck-k">Town fund</span><b>$' + K.num(town.fund) + '</b>' + (G.gain ? '<em>' + (G.gain >= 0 ? '+' : '−') + '$' + K.num(Math.abs(G.gain)) + ' last night</em>' : '') + '</div><div class="ck-list">' +
        list.map(u => '<div class="ck-row"><div class="main"><b>' + K.esc(u.name) + '</b><span class="sub">' + K.esc(u.say) + '</span></div>' + (town.up[u.id] ? '<span class="ng-have">' + K.icon('check') + 'Built</span>' : '<button class="ck-b sm' + (town.fund >= u.price ? ' soft' : '') + '" data-buy="' + u.id + '"' + (town.fund >= u.price ? '' : ' disabled') + '>$' + K.num(u.price) + '</button>') + '</div>').join('') + '</div>';
      const s = F.sheet({ title: 'Before the night', stay: true, full: true, html: html(), buttons: [{ label: 'Night ' + next + ': ' + ST.nights[next - 1].title, go: true, icon: 'moon', run: () => { s.close(); startStory(next); return false; } }] });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-buy]'); if (!b) return;
        const u = UPG[b.dataset.buy]; if (!u || town.up[u.id] || town.fund < u.price) return;
        town.fund -= u.price; town.up[u.id] = 1; Object.keys(u.fx || {}).forEach(k => { town.ax[k] = (town.ax[k] || 0) + u.fx[k]; });
        D.save(); F.play('coin'); s.body.innerHTML = html();
      });
    }
    function finale() {
      const id = ending(D.state.town, D.state.st), e = ST.endings[id], gal = D.state.town.flags.gallery || 'keep', coda = ST.coda[gal] || '';
      D.state.end = id; D.save();
      F.confetti();
      F.sheet({ title: e.title, stay: true, full: true, html: '<div class="ng-ending">' + e.text.map(p => '<p>' + K.esc(p) + '</p>').join('') + (coda ? '<p>' + K.esc(coda) + '</p>' : '') + '</div>', buttons: [{ label: 'Nights', run: () => { nightsSheet(); } }, { label: 'Endless nights', go: true, run: () => { startEndless(); } }] });
    }

    // =====================================================================
    // Sheets: plants, lines, a district, settings, journal, nights
    // =====================================================================
    function unitsSheet() {
      if (!G || !G.S) return;
      const s = F.sheet({ title: 'Plants', full: true, html: '<div class="ng-units"></div>' });
      const fill = () => {
        const S = G.S, sp = S.spec.units;
        s.q('.ng-units').innerHTML = UNIT_ORDER.filter(id => S.units[id]).map(id => {
          const u = S.units[id], x = sp[id], p = u.p || 0;
          let stat = '', ctl = '';
          if (x.lane) {
            stat = u.tripped ? 'Out for the night' : u.st === 'on' ? (wants(u, S.t) ? 'On · ' : 'Winding down · ') + p.toFixed(1) + ' of ' + x.max + ' MW' : u.st === 'warm' ? 'Warming · on the grid at ' + clockOf(S.t + u.w) : (u.bars.find(b => b[0] > S.t) ? 'Planned from ' + clockOf(u.bars.find(b => b[0] > S.t)[0]) : 'Off') + ' · ' + x.max + ' MW, ' + (x.warm >= 60 ? x.warm / 60 + ' h' : x.warm + ' min') + ' to start';
            ctl = u.tripped ? '' : (u.st === 'off' && !wants(u, S.t)) ? '<button class="ck-b sm soft" data-on="' + id + '">Start now</button>' : '<button class="ck-b sm" data-off="' + id + '">Stop</button>';
          } else if (id === 'nuc') stat = u.st === 'on' ? x.max + ' MW, always. It cannot follow the load' : 'Tripped: out for the night';
          else if (id === 'hydro') {
            stat = (u.st === 'on' ? p.toFixed(1) + ' MW' : u.st === 'warm' ? 'Opening the gates' : 'Stopped') + ' · lake ' + Math.round(S.lake / LAKE * 100) + '%';
            ctl = u.st === 'off' ? '<button class="ck-b sm soft" data-hydro="1">Start</button>' : '';
          } else if (id === 'wind') { const v = S.wx.wind(Math.min(S.t, LEN - 1)); stat = (S.lines.ridge.fault ? 'Ridge line down' : S.windOff > 0 ? 'Stopped for the gale' : p.toFixed(1) + ' MW') + ' · ' + Math.round(v) + ' mph'; }
          else if (id === 'solar') stat = p > 0.05 ? p.toFixed(1) + ' MW' : 'Dark';
          else if (id === 'batt') stat = (u.p > 0.05 ? 'Giving ' + u.p.toFixed(1) + ' MW' : u.p < -0.05 ? 'Charging ' + (-u.p).toFixed(1) + ' MW' : 'Idle') + ' · ' + Math.round(S.soc / x.mwh * 100) + '% of ' + x.mwh + ' MWh';
          else if (id === 'cal') stat = !calOk(S) ? 'Line down' : S.calOn ? (u.p > 0.05 ? 'Buying ' + u.p.toFixed(1) + ' MW' : u.p < -0.05 ? 'Selling ' + (-u.p).toFixed(1) + ' MW' : 'Ready') + ' · $' + S.price + '/MWh' : 'Not buying · $' + S.price + '/MWh';
          return '<div class="ck-row ng-u" data-u="' + id + '"><i class="ng-lamp ' + lampOf(id) + '">' + x.short + '</i><div class="main"><b>' + K.esc(x.name) + '</b><span class="sub">' + stat + '</span></div>' + ctl + '</div>' +
            (id === 'batt' ? '<div class="ng-ctl" data-c="batt"></div>' : id === 'hydro' ? '<div class="ng-ctl" data-c="floor"></div>' : id === 'cal' ? '<div class="ng-ctl" data-c="cal"></div>' : '');
        }).join('');
        const S2 = G.S;
        s.q('[data-c="batt"]').append(K.seg({ label: 'Battery', options: [['auto', 'Auto'], ['charge', 'Charge'], ['spend', 'Spend'], ['hold', 'Hold']], value: S2.battMode, onChange: v => { give({ k: 'batt', mode: v }); fill(); } }));
        const fl = s.q('[data-c="floor"]'); fl.innerHTML = '<span>Keep the lake above</span>'; fl.append(K.stepper({ label: 'Lake floor', value: Math.round(S2.floor * 100), min: 0, max: 90, step: 5, show: v => v + '%', onChange: v => { give({ k: 'floor', v: v / 100 }); } }));
        s.q('[data-c="cal"]').append(K.toggle({ label: 'Buy from Calder when short', value: S2.calOn, onChange: on => { give({ k: 'cal', on }); fill(); } }));
      };
      fill();
      s.body.addEventListener('click', e => {
        const on = e.target.closest('[data-on]'), off = e.target.closest('[data-off]'), hy = e.target.closest('[data-hydro]');
        if (on) { give({ k: 'plan', u: on.dataset.on, bars: G.S.units[on.dataset.on].bars.concat([[G.S.t, LEN]]) }); F.play('go'); fill(); }
        if (off) { const u = G.S.units[off.dataset.off]; give({ k: 'plan', u: off.dataset.off, bars: u.bars.filter(b => b[1] <= G.S.t).concat(u.bars.filter(b => b[0] < G.S.t && b[1] > G.S.t).map(b => [b[0], G.S.t + 1])) }); F.play('put'); fill(); }
        if (hy) { if (!give({ k: 'start', u: 'hydro' })) F.flash('The bus is dead: start the diesel first', 1600, 0.3); fill(); }
      });
    }
    const calOk = S => !S.lines.cal.fault && !S.lines.cal.trip && S.calDown <= S.t && !S.blackCal;
    function lampOf(id) {
      const S = G.S, u = S.units[id];
      if (!u) return 'off';
      if (u.tripped || (id === 'nuc' && u.st !== 'on')) return 'bad';
      if (id === 'wind') return S.lines.ridge.fault ? 'bad' : S.windOff > 0 ? 'warn' : u.p > 0.2 ? 'on' : 'off';
      if (id === 'hydro') return S.lines.dam.fault ? 'bad' : u.st === 'warm' ? 'warm' : u.st !== 'on' ? 'off' : u.p > 0.2 ? 'on' : 'idle';
      if (id === 'cal') return !calOk(S) ? 'bad' : !S.calOn ? 'off' : Math.abs(u.p) > 0.2 ? 'on' : 'idle';
      if (id === 'batt') return S.soc < 0.5 ? 'warn' : Math.abs(u.p) > 0.2 ? 'on' : 'idle';
      if (id === 'solar') return u.p > 0.2 ? 'on' : 'off';
      return u.st === 'on' ? 'on' : u.st === 'warm' ? 'warm' : 'off';
    }
    function gridSheet() {
      if (!G || !G.S) return;
      const s = F.sheet({ title: 'Lines', full: true, html: '<div class="ng-grid"></div>' });
      const fill = () => {
        const S = G.S, fed = feed(S);
        const st = id => { const l = S.lines[id]; return l.fault ? (l.crew ? 'Crew at work · ' + Math.max(1, Math.round(l.fix / (1 - 0.55 * S.wx.storm(Math.min(S.t, LEN - 1))))) + ' min' : 'Fault') : l.trip ? (l.cool > 0 ? 'Tripped · reset in ' + l.cool + ' min' : 'Tripped') : 'In service'; };
        const btn = id => { const l = S.lines[id]; return l.fault && !l.crew ? '<button class="ck-b sm soft" data-crew="' + id + '"' + (S.crewsOut >= S.spec.crews ? ' disabled' : '') + '>Send crew</button>' : l.trip ? '<button class="ck-b sm soft" data-reset="' + id + '"' + (l.cool > 0 ? ' disabled' : '') + '>Reset</button>' : ''; };
        const bad = id => S.lines[id].fault || S.lines[id].trip;
        let h = '<div class="ng-crews">' + K.icon('users') + '<span>Crews free: <b>' + (S.spec.crews - S.crewsOut) + ' of ' + S.spec.crews + '</b></span></div><div class="ck-list">';
        FEEDERS.forEach((f, i) => {
          const ds = S.spec.dists.filter(d => d.feeder === f), load = S.now.line[f] || 0, cap = LINES[f].cap;
          h += '<div class="ck-row ng-line' + (bad(f) ? ' bad' : '') + '"><i class="ng-pip">' + f + '</i><div class="main"><b>' + LINES[f].name + ' <span class="ng-st">' + st(f) + '</span></b><span class="sub">' + ds.map(d => K.esc(d.name)).join(', ') + '</span>' +
            '<span class="ng-cap"><i style="width:' + clamp(load / cap * 100, 0, 100) + '%"' + (load > cap ? ' class="over"' : '') + '></i></span><span class="sub">' + load.toFixed(1) + ' of ' + cap + ' MW' + (fed[f] && fed[f] !== f ? ' · fed through ' + fed[f] : '') + '</span></div>' + btn(f) + '</div>';
          if (i < TIES.length) { const t = TIES[i]; h += '<div class="ng-tie"></div>'; }
        });
        ['ridge', 'dam', 'cal'].forEach(id => { h += '<div class="ck-row ng-line' + (bad(id) ? ' bad' : '') + '"><i class="ng-pip">' + K.icon(id === 'ridge' ? 'flag' : id === 'dam' ? 'layers' : 'globe') + '</i><div class="main"><b>' + LINES[id].name + ' <span class="ng-st">' + st(id) + '</span></b><span class="sub">' + (id === 'ridge' ? 'Hobb Ridge wind' : id === 'dam' ? 'Pike Dam' : 'The neighbor') + '</span></div>' + btn(id) + '</div>'; });
        h += '</div><h4 class="ng-h">When power runs short, relays switch off first</h4><ol class="ng-shed">' + S.shed.map((id, i) => '<li><span>' + (i + 1) + '.</span><b>' + K.esc(DIST[id].name) + (DIST[id].crit ? ' <em>never for long</em>' : '') + '</b><button class="ck-b sm sq bare" data-up="' + i + '" aria-label="Earlier"' + (i ? '' : ' disabled') + '>' + K.icon('up') + '</button><button class="ck-b sm sq bare" data-down="' + i + '" aria-label="Later"' + (i < S.shed.length - 1 ? '' : ' disabled') + '>' + K.icon('down') + '</button></li>').join('') + '</ol>';
        s.q('.ng-grid').innerHTML = h;
        s.qa('.ng-tie').forEach((el, i) => { const t = TIES[i]; el.append(K.toggle({ label: 'Tie ' + t[0] + '–' + t[1] + (S.ties[t] ? ': closed' : ': open'), value: S.ties[t], onChange: on => { give({ k: 'tie', id: t, on }); F.play(on ? 'put' : 'pick'); fill(); } })); });
      };
      fill();
      s.body.addEventListener('click', e => {
        const c = e.target.closest('[data-crew]'), r = e.target.closest('[data-reset]'), up = e.target.closest('[data-up]'), dn = e.target.closest('[data-down]');
        if (c && give({ k: 'crew', line: c.dataset.crew })) { F.play('go'); radio('teo', pickLine('crew').replace('{line}', LINES[c.dataset.crew].name), true); }
        if (r && give({ k: 'reset', line: r.dataset.reset })) F.play('put');
        if (up || dn) { const i = +(up || dn).dataset[up ? 'up' : 'down'], j = up ? i - 1 : i + 1, l = G.S.shed.slice(); [l[i], l[j]] = [l[j], l[i]]; give({ k: 'shed', list: l }); }
        if (c || r || up || dn) fill();
      });
    }
    function districtSheet(id) {
      const S = G.S, d = DIST[id], z = S.dist[id], k = S.shed.indexOf(id) + 1;
      const why = !z.lit ? (z.on ? (S.lines[d.feeder].fault ? 'Dark: ' + LINES[d.feeder].name + ' is down' : S.lines[d.feeder].trip ? 'Dark: ' + LINES[d.feeder].name + ' tripped' : 'Dark') : z.why === 'you' ? 'Switched off by you' : z.why === 'blackout' ? 'Dark since the blackout' : 'Switched off by a relay') : 'Lit · ' + (G.per[id] || 0).toFixed(1) + ' MW';
      const house = (ST.houses || []).filter(h => h.d === id && unlocked(h.night)).pop();
      const s = F.sheet({ title: d.name, html: '<p class="ng-dst' + (z.lit ? '' : ' bad') + '">' + why + '</p><p class="ck-p">' + LINES[d.feeder].name + ' · ' + (k ? 'number ' + k + ' to go when power runs short' : '') + (d.crit ? ' · may not stay dark' : '') + '</p>' + (house ? '<div class="ng-house"><b>' + K.esc(house.title) + '</b><p>' + K.esc(house.text) + '</p></div>' : ''),
        buttons: [z.on ? { label: 'Switch off', no: true, run: () => { give({ k: 'switch', d: id, on: false }); F.play('thud'); } } : { label: 'Switch on', go: true, run: () => { if (!give({ k: 'switch', d: id, on: true })) F.flash('Nothing to feed it yet', 1400, 0.3); else F.play('go'); } }] });
      return s;
    }
    const unlocked = n => G.mode !== 'story' ? n < D.state.at : n <= Math.max(G.n, D.state.at - 1);
    function settings() {
      const box = K.el('div', { class: 'ng-set' });
      const row = (label, node) => { const r = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]); box.append(r); };
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); if (!on) ambience(false); else if (G && G.running) audioUp(); } }));
      box.append(K.toggle({ label: 'Hum of the grid and rain', value: !!P.amb, onChange: on => { P.set('amb', on ? 1 : 0); if (!on) ambience(false); else if (G && G.running) audioUp(); } }));
      row('Difficulty', K.seg({ label: 'Difficulty', options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); redo(); } }));
      box.append(K.el('p', { class: 'ck-p ng-diff' }, ''));
      box.append(K.toggle({ label: 'Pause when someone calls', value: !!P.pause, onChange: on => P.set('pause', on ? 1 : 0) }));
      box.append(K.toggle({ label: 'Calm pictures: no flashes', value: !!P.calm, onChange: on => { P.set('calm', on ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Color-safe chart and lamps', value: !!P.safe, onChange: on => { P.set('safe', on ? 1 : 0); draw(); } }));
      box.append(K.toggle({ label: 'Larger numbers', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); layout(); } }));
      const dif = () => { box.querySelector('.ng-diff').textContent = { relaxed: 'Steadier forecasts, patient relays, more money.', normal: 'As the town is.', hard: 'Wider forecasts, quick relays, tight money.' }[P.diff]; };
      dif();
      function redo() { dif(); if (G && G.S && !G.S.over) { const log = G.S.log.slice(), t = G.S.t; G.S = replay(G.def, { town: townFor(G), diff: P.diff }, log, t); G.S.news = []; chartData = null; hud(); draw(); } }
      const s = F.sheet({ title: 'Settings', node: box, buttons: [{ label: 'Start over', no: true, run: () => { F.confirm({ title: 'Start over?', text: 'All nights, stars and the town fund go back to the first evening.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = clean({}); D.save(); P.set('game', null); startStory(1); }); } }, { label: 'Done', go: true }] });
      return s;
    }
    function journal(tab) {
      const box = K.el('div', { class: 'ng-journal' }), body = K.el('div', { class: 'ng-jbody' });
      const tabs = K.seg({ cls: 'tabs', label: 'Journal', options: [['calls', 'Calls'], ['notes', 'Notebook'], ['windows', 'Windows'], ['nights', 'Nights']], value: tab || 'calls', onChange: v => fill(v) });
      box.append(tabs, body);
      const reached = G && G.mode === 'story' ? Math.max(G.n, D.state.at - 1) : D.state.at - 1;
      function fill(v) {
        let h = '';
        if (v === 'calls') {
          for (let n = Math.max(1, reached); n >= 1; n--) {
            const x = ST.nights[n - 1]; if (!x) continue;
            const seen = n < D.state.at, lines = (x.intro || []).concat(seen ? (x.calls || []).map(c => [c[1], c[2]]).concat(x.win || []) : (x.calls || []).filter((c, i) => G && G.mode === 'story' && G.n === n && G.heard[i]).map(c => [c[1], c[2]]));
            h += '<details' + (n === reached ? ' open' : '') + '><summary><b>' + n + '. ' + K.esc(x.title) + '</b><span>' + K.esc(x.date || '') + '</span></summary>' + lines.map(l => '<p><b>' + K.esc((ST.people[l[0]] || { name: '' }).name.split(' ')[0]) + '</b> ' + K.esc(l[1]) + '</p>').join('') + '</details>';
          }
        } else if (v === 'notes') {
          const pages = ST.notebook.filter(p => p.night <= reached);
          h = pages.length ? pages.map(p => '<div class="ng-page"><b>' + K.esc(p.title) + '</b>' + p.text.split('\n').map(t => '<p>' + K.esc(t) + '</p>').join('') + '</div>').join('') : '<p class="ck-empty">Nothing yet.</p>';
        } else if (v === 'windows') {
          const hs = ST.houses.filter(p => p.night <= reached);
          h = hs.length ? hs.map(p => '<div class="ng-house"><b>' + K.esc(p.title) + '</b><span class="ck-k">' + K.esc(DIST[p.d].name) + '</span><p>' + K.esc(p.text) + '</p></div>').join('') : '<p class="ck-empty">Nothing yet.</p>';
        } else {
          h = '<div class="ck-cells ng-cells">' + ST.nights.map((x, i) => { const n = i + 1, st = D.state.st[n], lock = n > D.state.at; return '<button class="ck-cell' + (st ? ' done' : '') + '" data-n="' + n + '"' + (lock ? ' disabled' : '') + (G && G.mode === 'story' && G.n === n ? ' aria-current="true"' : '') + ' aria-label="Night ' + n + '">' + n + (st ? K.stars(st) : lock ? K.icon('lock') : '') + '</button>'; }).join('') + '</div>';
        }
        body.innerHTML = h;
      }
      fill(tab || 'calls');
      const s = F.sheet({ title: 'Journal', node: box, full: true });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { s.close(); startStory(+b.dataset.n); } });
      return s;
    }
    const nightsSheet = () => journal('nights');

    // =====================================================================
    // Pictures
    // =====================================================================
    const big = () => (P.big ? 1.18 : 1);
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const wide = w > h * 1.45, nl = G && G.S ? lanes(G.S).length : 3, laneH = (F.touch ? 30 : 24) - (h < 480 ? 4 : 0);
      const deskH = Math.round(clamp(h * 0.14, h < 480 ? 92 : 100, 112) * (P.big ? 1.12 : 1));
      R = { w, h, wide, laneH };
      if (!wide) {
        const th = Math.round(clamp(h * (h < 520 ? 0.3 : 0.37), 110, Math.min(330, Math.max(150, w * 0.6))));
        R.town = { x: 0, y: 0, w, h: th }; R.desk = { x: 0, y: th, w, h: deskH };
        R.chart = { x: 0, y: th + deskH + 6, w, h: h - th - deskH - 6 };
      } else {
        const lw = Math.round(w * 0.52);
        R.town = { x: 0, y: 0, w: lw, h: h - deskH }; R.desk = { x: 0, y: h - deskH, w: lw, h: deskH };
        R.chart = { x: lw + 8, y: 0, w: w - lw - 8, h };
      }
      const c = R.chart, lh = nl * laneH + 20;
      R.plot = { x: c.x + 46, y: c.y + 8, w: c.w - 46 - 10, h: Math.max(60, c.h - lh - 12) };
      R.lanes = { x: R.plot.x, y: R.plot.y + R.plot.h + 18, w: R.plot.w, h: nl * laneH };
      buildTown(); chartData = null; draw();
    }
    const tx = t => R.plot.x + t / LEN * R.plot.w, xt = x => clamp((x - R.plot.x) / R.plot.w * LEN, 0, LEN);

    // ---- the town: silhouettes made once per size, windows lit by the load
    function buildTown() {
      if (!R || !G || !G.S) return;
      const r = R.town, S = G.S, u = Math.max(1.6, Math.min(r.h / 68, r.w / 140)), rng = K.rng('wickett');
      const ids = ['old', 'market', 'hosp', 'water', 'garnet', 'hill', 'north', 'river', 'stadium', 'mill', 'sub9'].filter(id => S.dist[id]);
      const wt = { old: 1.25, market: 0.85, hosp: 0.8, water: 0.55, garnet: 0.7, hill: 1.1, north: 0.85, river: 1.15, stadium: 1.05, mill: 0.95, sub9: 0.42 };
      const x0 = r.x + r.w * 0.2, x1 = r.x + r.w * 0.97, sum = ids.reduce((s, id) => s + wt[id], 0);
      const base = x => r.y + r.h * 0.8 - r.h * 0.11 * smooth(clamp((x - (r.x + r.w * 0.38)) / (r.w * 0.16), 0, 1)) * (1 - smooth(clamp((x - (r.x + r.w * 0.6)) / (r.w * 0.14), 0, 1)));
      const segs = [], blds = [], wins = [], lamps = [], extra = {};
      let x = x0;
      ids.forEach(id => {
        const w = (x1 - x0) * wt[id] / sum, a = x, b = x + w; segs.push({ id, a, b }); x = b;
        const R2 = K.rng('d:' + id), add = (bx, bw, bh, roof, o) => {
          const by = base(bx + bw / 2), top = by - bh, bl = { x: bx, w: bw, y: top, h: bh, roof, id, back: o && o.back };
          blds.push(bl);
          if (o && o.nowin) return bl;
          const ww = u * 1.25, wh = u * 1.6, gx = u * 2.5, gy = u * 3.1, cols = Math.max(1, Math.floor((bw - u) / gx)), rows = Math.max(1, Math.floor((bh - u * 2.2) / gy));
          for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
            if (R2() < (o && o.sparse || 0.18)) continue;
            wins.push({ id, x: bx + (bw - cols * gx) / 2 + i * gx + (gx - ww) / 2, y: top + u * 1.6 + j * gy, w: ww, h: wh, r: R2(), r2: R2(), tone: o && o.tone != null ? o.tone : R2() < 0.16 ? 1 : 0 });
          }
          return bl;
        };
        if (id === 'old') { let q = a; while (q < b - u * 3) { const bw = u * (3.5 + R2() * 3); add(q, Math.min(bw, b - q), u * (7 + R2() * 6), 'gable'); q += bw + u * 0.3; } const cx = a + (b - a) * 0.55; extra.steeple = { x: cx, y: base(cx) - u * 26, w: u * 3.2, base: base(cx) }; add(cx - u * 1.6, u * 3.2, u * 17, 'flat', { sparse: 0.7, tone: 0 }); }
        else if (id === 'market') { let q = a; while (q < b - u * 3) { const bw = u * (4.5 + R2() * 2); add(q, Math.min(bw, b - q), u * (8 + R2() * 3), 'flat', { tone: 3 }); q += bw + u * 0.2; } }
        else if (id === 'hosp') { add(a + u, b - a - u * 2, u * 15, 'flat', { tone: 2, sparse: 0.08 }); extra.cross = { x: (a + b) / 2, y: base((a + b) / 2) - u * 17.5 }; }
        else if (id === 'water') { const cx = (a + b) / 2; extra.tower = { x: cx, base: base(cx), u }; add(a + u * 0.5, (b - a) * 0.45, u * 6, 'flat', { tone: 2 }); }
        else if (id === 'garnet') { let q = a + u; while (q < b - u * 5) { const bw = u * (6 + R2() * 2.5); add(q, Math.min(bw, b - q), u * (8 + R2() * 2), 'gable', { sparse: 0.3 }); q += bw + u * 1.2; } }
        else if (id === 'hill' || id === 'north') { let q = a; while (q < b - u * 3) { const bw = u * (id === 'north' ? 5 : 3.6 + R2() * 2.4); add(q, Math.min(bw, b - q), u * (id === 'north' ? 6.5 : 5.5 + R2() * 4), id === 'north' ? 'flat' : 'gable'); q += bw + u * (id === 'north' ? 0.8 : 0.4); } }
        else if (id === 'river') { let q = a; while (q < b - u * 4) { const bw = u * (5 + R2() * 3); add(q, Math.min(bw, b - q), u * (11 + R2() * 9), 'flat'); q += bw + u * 0.5; } }
        else if (id === 'stadium') { const m = u * 1.2; add(a + m, b - a - m * 2, u * 6, 'bowl', { nowin: 1 }); extra.masts = [0.12, 0.38, 0.62, 0.88].map(k => { const mx = a + m + (b - a - m * 2) * k; return { x: mx, base: base(mx), top: base(mx) - u * 17 }; }); }
        else if (id === 'mill') { add(a + u * 0.5, b - a - u * 4, u * 9, 'saw', { sparse: 0.25, tone: 2 }); const cx = b - u * 2.6; extra.millStack = { x: cx, base: base(cx), top: base(cx) - u * 20 }; add(cx - u * 0.9, u * 1.8, u * 20, 'flat', { nowin: 1 }); }
        else if (id === 'sub9') { const cx = (a + b) / 2; extra.sub9 = { x: cx, base: base(cx), a, b, u }; }
        for (let q = a + u * 2; q < b - u; q += u * 6.5) lamps.push({ id, x: q, y: base(q) + u * 0.6 });
      });
      // the plant by the river, the dam and its lake, the ridge
      const px = r.x + r.w * 0.155, dam = { a: r.x + r.w * 0.015, b: r.x + r.w * 0.11 };
      TW = { u, segs, blds, wins, lamps, extra, base, plant: { x: px, base: base(px), u }, dam, turbines: [0.72, 0.8, 0.88, 0.95].map((k, i) => ({ x: r.x + r.w * k, y: r.y + r.h * (0.34 + (i % 2) * 0.03), h: u * (10 + (i % 2) * 2) })), stars: Array.from({ length: 70 }, () => ({ x: r.x + rng() * r.w, y: r.y + rng() * r.h * 0.5, s: rng() })) };
      // the static picture: far hills, ridge, town in silhouette, foreground
      const k = C.k, off = TW.off = document.createElement('canvas'); off.width = Math.round(r.w * k); off.height = Math.round(r.h * k);
      const g = off.getContext('2d'); g.setTransform(k, 0, 0, k, -r.x * k, -r.y * k);
      // far hills and Hobb Ridge
      g.fillStyle = '#141a2e'; g.beginPath(); g.moveTo(r.x, r.y + r.h * 0.62);
      for (let i = 0; i <= 24; i++) { const xx = r.x + r.w * i / 24, k2 = i / 24; g.lineTo(xx, r.y + r.h * (0.6 - 0.18 * smooth(clamp((k2 - 0.55) / 0.3, 0, 1)) + 0.03 * ((i * 7) % 5) / 5 - 0.08 * smooth(clamp(1 - k2 / 0.2, 0, 1)))); }
      g.lineTo(r.x + r.w, r.y + r.h); g.lineTo(r.x, r.y + r.h); g.fill();
      TW.turbines.forEach(t => { g.strokeStyle = '#2a3350'; g.lineWidth = Math.max(1, u * 0.45); g.beginPath(); g.moveTo(t.x, t.y + t.h); g.lineTo(t.x, t.y); g.stroke(); });
      // the dam: a wall between two shoulders of hill
      const da = dam.a, db = dam.b, dy = r.y + r.h * 0.52;
      g.fillStyle = '#0f1424'; g.beginPath(); g.moveTo(r.x, r.y + r.h * 0.36); g.lineTo(da, dy - u * 2); g.lineTo(da, r.y + r.h); g.lineTo(r.x, r.y + r.h); g.fill();
      g.beginPath(); g.moveTo(db, dy - u * 1); g.quadraticCurveTo(db + u * 8, dy - u * 6, db + u * 22, base(db + u * 22) - u * 2); g.lineTo(db + u * 22, r.y + r.h); g.lineTo(db, r.y + r.h); g.fill();
      g.fillStyle = '#1b2236'; g.beginPath(); g.moveTo(da, dy); g.lineTo(db, dy); g.lineTo(db - u * 2, r.y + r.h * 0.78); g.lineTo(da + u * 2, r.y + r.h * 0.78); g.closePath(); g.fill();
      g.strokeStyle = '#2b3550'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { const yy = dy + (r.h * 0.26) * i / 4; g.beginPath(); g.moveTo(da + u * 2 * i / 4, yy); g.lineTo(db - u * 2 * i / 4, yy); g.stroke(); }
      // Number Two: boiler house, turbine hall, chimney
      const pb = TW.plant.base; g.fillStyle = '#0c101c';
      g.fillRect(px - u * 6, pb - u * 10, u * 8, u * 10); g.fillRect(px + u * 2, pb - u * 6, u * 6, u * 6); g.fillRect(px - u * 9.5, pb - u * 25, u * 2.4, u * 25);
      TW.plant.stack = { x: px - u * 8.3, top: pb - u * 25 };
      // buildings, back to front
      blds.forEach(b => {
        g.fillStyle = b.back ? '#111727' : '#0a0e19';
        if (b.roof === 'gable') { g.beginPath(); g.moveTo(b.x, b.y + b.h); g.lineTo(b.x, b.y + u * 1.5); g.lineTo(b.x + b.w / 2, b.y - u * 1.8); g.lineTo(b.x + b.w, b.y + u * 1.5); g.lineTo(b.x + b.w, b.y + b.h); g.fill(); }
        else if (b.roof === 'saw') { g.beginPath(); g.moveTo(b.x, b.y + b.h); g.lineTo(b.x, b.y + u * 2); const n = Math.max(3, Math.round(b.w / (u * 3.2))); for (let i = 0; i < n; i++) { const xa = b.x + b.w * i / n, xb = b.x + b.w * (i + 1) / n; g.lineTo(xa + (xb - xa) * 0.8, b.y - u * 0.8); g.lineTo(xb, b.y + u * 2); } g.lineTo(b.x + b.w, b.y + b.h); g.fill(); }
        else if (b.roof === 'bowl') { g.beginPath(); g.moveTo(b.x, b.y + b.h); g.lineTo(b.x + u * 2, b.y); g.lineTo(b.x + b.w - u * 2, b.y); g.lineTo(b.x + b.w, b.y + b.h); g.fill(); }
        else g.fillRect(b.x, b.y, b.w, b.h + u);
      });
      const ex = TW.extra;
      if (ex.steeple) { g.beginPath(); g.moveTo(ex.steeple.x - u * 1.6, ex.steeple.base - u * 17); g.lineTo(ex.steeple.x, ex.steeple.y); g.lineTo(ex.steeple.x + u * 1.6, ex.steeple.base - u * 17); g.fill(); }
      if (ex.tower) { const t = ex.tower; g.strokeStyle = '#0a0e19'; g.lineWidth = Math.max(1, u * 0.5); g.beginPath(); g.moveTo(t.x - u * 2.5, t.base); g.lineTo(t.x - u * 1.6, t.base - u * 12); g.moveTo(t.x + u * 2.5, t.base); g.lineTo(t.x + u * 1.6, t.base - u * 12); g.moveTo(t.x - u * 2.2, t.base - u * 4); g.lineTo(t.x + u * 2.2, t.base - u * 8); g.moveTo(t.x + u * 2.2, t.base - u * 4); g.lineTo(t.x - u * 2.2, t.base - u * 8); g.stroke(); K.rr(g, t.x - u * 3.4, t.base - u * 17, u * 6.8, u * 5.5, u * 1.6); g.fill(); g.beginPath(); g.moveTo(t.x - u * 3.4, t.base - u * 15.6); g.lineTo(t.x, t.base - u * 19); g.lineTo(t.x + u * 3.4, t.base - u * 15.6); g.fill(); }
      if (ex.masts) ex.masts.forEach(m => { g.strokeStyle = '#0a0e19'; g.lineWidth = Math.max(1, u * 0.5); g.beginPath(); g.moveTo(m.x, m.base); g.lineTo(m.x, m.top); g.stroke(); g.fillRect(m.x - u * 1.4, m.top - u * 1.2, u * 2.8, u * 1.4); });
      if (ex.sub9) { const s = ex.sub9; g.fillStyle = '#0a0e19'; g.fillRect(s.x - u * 3, s.base - u * 4, u * 2.2, u * 4); g.fillRect(s.x + u * 0.6, s.base - u * 3.2, u * 2.2, u * 3.2); g.strokeStyle = '#1d2438'; g.lineWidth = 1; g.beginPath(); for (let q = s.a + u; q < s.b - u * 0.5; q += u * 1.1) { g.moveTo(q, s.base); g.lineTo(q, s.base - u * 2.4); } g.moveTo(s.a + u, s.base - u * 2.4); g.lineTo(s.b - u, s.base - u * 2.4); g.stroke(); g.beginPath(); g.moveTo(s.x - u * 2, s.base - u * 4); g.lineTo(s.x - u * 2, s.base - u * 9); g.lineTo(s.x + u * 2, s.base - u * 9); g.lineTo(s.x + u * 2, s.base - u * 3.2); g.stroke(); }
      // the ground the town stands on, the river below it, the hill we watch from
      g.fillStyle = '#080b14'; g.beginPath(); g.moveTo(r.x + r.w * 0.1, r.y + r.h); for (let xx = r.x + r.w * 0.1; xx <= r.x + r.w + 1; xx += 4) g.lineTo(xx, base(xx) + u * 0.5); g.lineTo(r.x + r.w, r.y + r.h); g.fill();
      TW.river = { y: r.y + r.h * 0.86, h: r.h * 0.07 };
      g.fillStyle = '#04060c'; g.beginPath(); g.moveTo(r.x, r.y + r.h); g.lineTo(r.x, r.y + r.h * 0.95); g.quadraticCurveTo(r.x + r.w * 0.3, r.y + r.h * 0.92, r.x + r.w * 0.6, r.y + r.h * 0.97); g.quadraticCurveTo(r.x + r.w * 0.85, r.y + r.h * 1.0, r.x + r.w, r.y + r.h * 0.95); g.lineTo(r.x + r.w, r.y + r.h); g.fill();
    }

    function drawTown(g, now) {
      const r = R.town, S = G.S, u = TW.u, t = Math.min(S.t, LEN - 1), def = G.def, wx = S.wx, storm = wx.storm(t), sec = now / 1000;
      const litLoad = Object.keys(G.per).reduce((s, k) => s + G.per[k], 0), glow = clamp(litLoad / 110, 0, 1);
      g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      // sky: the town's glow lifts the horizon; a storm grays it; the sun lingers in summer
      const sun = sunAt(def, t), sky = g.createLinearGradient(0, r.y, 0, r.y + r.h * 0.8);
      sky.addColorStop(0, K.mix('#050818', '#2c3a63', sun * 0.8)); sky.addColorStop(0.6, K.mix(K.mix('#0d1430', '#3a2f3f', glow * 0.5), '#2a2f3c', storm * 0.6));
      sky.addColorStop(1, K.mix(K.mix('#141a33', '#5a3d34', glow * 0.75), '#c46a3a', sun * 0.7));
      g.fillStyle = sky; g.fillRect(r.x, r.y, r.w, r.h);
      // stars, brighter when the town is dark
      const sv = (1 - sun) * (1 - storm) * (0.35 + 0.65 * (1 - glow));
      if (sv > 0.05) TW.stars.forEach(s => { g.fillStyle = 'rgba(230,236,255,' + (sv * (0.3 + 0.7 * s.s)).toFixed(3) + ')'; g.fillRect(s.x, s.y, s.s > 0.85 ? 1.6 : 1, s.s > 0.85 ? 1.6 : 1); });
      // clouds drift with the wind
      if (storm > 0.05) { const v = wx.wind(t); g.fillStyle = 'rgba(30,34,46,' + (0.35 + storm * 0.5).toFixed(3) + ')'; for (let i = 0; i < 7; i++) { const cx = r.x + ((i * 97 + sec * v * 0.6) % (r.w + 160)) - 80, cy = r.y + r.h * (0.06 + (i % 3) * 0.08); g.beginPath(); g.ellipse(cx, cy, 60 + i * 9, 14 + (i % 3) * 5, 0, 0, 7); g.fill(); } }
      if (fx.flash > 0 && !P.calm) { g.fillStyle = 'rgba(200,210,255,' + (fx.flash * 0.5).toFixed(3) + ')'; g.fillRect(r.x, r.y, r.w, r.h); }
      // the lake behind the dam, its level the lake's
      const lk = clamp(S.lake / LAKE, 0, 1), dy = r.y + r.h * 0.52, ly = dy + u * 3 - lk * u * 6;
      g.fillStyle = '#0d1838'; g.fillRect(r.x, ly, TW.dam.a - r.x + 2, r.y + r.h * 0.62 - ly);
      g.fillStyle = 'rgba(160,180,230,.25)'; g.fillRect(r.x, ly, TW.dam.a - r.x, 1);
      g.drawImage(TW.off, r.x, r.y, r.w, r.h);
      // Hobb Ridge: blades turn with the wind they use
      const wp = (S.units.wind.p || 0) / S.spec.units.wind.max;
      TW.turbines.forEach((tb, i) => {
        const a = (G.blade || 0) + i * 1.3, len = tb.h * 0.55;
        g.strokeStyle = '#3a4566'; g.lineWidth = Math.max(1, u * 0.35);
        g.beginPath(); for (let k = 0; k < 3; k++) { const b = a + k * 2.094; g.moveTo(tb.x, tb.y); g.lineTo(tb.x + Math.cos(b) * len, tb.y + Math.sin(b) * len); } g.stroke();
        const on = ((sec * 0.75) % 2) < 0.18; g.fillStyle = on ? '#ff3b30' : '#5a1512'; g.beginPath(); g.arc(tb.x, tb.y - u * 0.3, Math.max(1.3, u * 0.5), 0, 7); g.fill();
        if (on) { g.fillStyle = 'rgba(255,60,40,.22)'; g.beginPath(); g.arc(tb.x, tb.y - u * 0.3, u * 2.2, 0, 7); g.fill(); }
      });
      G.wp = wp;
      // the dam: white water when it runs
      const hp = (S.units.hydro.p || 0) / S.spec.units.hydro.max;
      if (hp > 0.02) { const fx2 = (TW.dam.a + TW.dam.b) / 2; for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(190,215,255,' + (0.15 + hp * 0.3).toFixed(3) + ')'; const yy = r.y + r.h * 0.78 + ((sec * 30 + i * 9) % (u * 8)); g.fillRect(fx2 - u * 2 + i * u * 0.7, yy, u * 0.4, u * 1.6); } }
      g.fillStyle = S.lines.dam.fault ? '#ff5a4a' : '#ffd27a'; [0.25, 0.5, 0.75].forEach(k => g.fillRect(TW.dam.a + (TW.dam.b - TW.dam.a) * k - 1, dy - 1.5, 2, 2));
      // Number Two: a glow while it warms, steam when it runs, a red light on the stack
      const cu = S.units.coal, st = TW.plant.stack;
      if (cu.st === 'warm') { const p = 0.5 + 0.5 * Math.sin(sec * 3); g.fillStyle = 'rgba(255,140,60,' + (0.25 + p * 0.3).toFixed(3) + ')'; g.beginPath(); g.arc(st.x + u * 1.2, st.top, u * 2, 0, 7); g.fill(); }
      if (cu.st === 'on' && cu.p > 0.5) for (let i = 0; i < 9; i++) { const k = ((sec * 0.25 + i / 9) % 1), v = wx.wind(t); g.fillStyle = 'rgba(170,175,190,' + (0.22 * (1 - k)).toFixed(3) + ')'; g.beginPath(); g.arc(st.x + u * 1.2 + k * (u * 6 + v * u * 0.5), st.top - k * u * 14, u * (1.4 + k * 4), 0, 7); g.fill(); }
      g.fillStyle = ((sec * 0.75 + 0.4) % 2) < 0.18 ? '#ff3b30' : '#5a1512'; g.fillRect(st.x + u * 0.8, st.top - 1, 2, 2);
      // windows: lit as the district uses power; going dark one by one when it falls
      const tn = now;
      TW.wins.forEach(wn => {
        const z = S.dist[wn.id], d = DIST[wn.id]; if (!z) return;
        const flip = G.flips[wn.id] || { lit: z.lit, at: -1e9 };
        const ratio = (G.per[wn.id] || 0) / Math.max(0.5, d.mw), frac = d.kind === 'hospital' ? 0.82 : d.kind === 'water' ? 0.55 : d.kind === 'market' ? clamp(ratio * 0.9, 0.12, 0.9) : clamp((ratio - 0.18) * 1.35, 0.08, 0.93);
        let on = wn.r < frac;
        const since = tn - flip.at, fade = 700 * (K.still() ? 0 : 1);
        if (!flip.lit) on = on && since < wn.r2 * fade; else if (since < wn.r2 * fade * 1.4) on = on && ((since / 60) | 0) % 3 !== 1 && since > wn.r2 * fade;
        if (!on) return;
        let c = wn.tone === 2 ? '#dfeeff' : wn.tone === 3 ? '#ffc067' : '#ffd685';
        if (wn.tone === 1 && t < H(24)) c = (Math.floor(sec * 3 + wn.r * 10) % 4) ? '#a9c6ff' : '#cfe0ff';
        g.fillStyle = c; g.fillRect(wn.x, wn.y, wn.w, wn.h);
      });
      // street lamps and their halos
      const lampsOn = sun < 0.4;
      TW.lamps.forEach(l => { const z = S.dist[l.id]; if (!z || !z.lit || !lampsOn) return; const gr = g.createRadialGradient(l.x, l.y - u, 0, l.x, l.y - u, u * 3); gr.addColorStop(0, 'rgba(255,176,80,.34)'); gr.addColorStop(1, 'rgba(255,176,80,0)'); g.fillStyle = gr; g.fillRect(l.x - u * 3, l.y - u * 4, u * 6, u * 6); g.fillStyle = '#ffc070'; g.fillRect(l.x - 0.8, l.y - u * 1.2, 1.6, 1.6); });
      const ex = TW.extra;
      if (ex.cross && S.dist.hosp) { const lit = S.dist.hosp.lit; g.fillStyle = lit ? '#ff5d57' : '#4a1d1c'; const c = ex.cross, s = u * 0.9; g.fillRect(c.x - s * 0.4, c.y - s * 1.3, s * 0.8, s * 2.6); g.fillRect(c.x - s * 1.3, c.y - s * 0.4, s * 2.6, s * 0.8); }
      if (ex.masts && S.dist.stadium && S.dist.stadium.lit && (G.per.stadium || 0) > 2) ex.masts.forEach(m => { g.fillStyle = 'rgba(235,245,255,.09)'; g.beginPath(); g.moveTo(m.x - u * 1.2, m.top); g.lineTo(m.x + u * 1.2, m.top); g.lineTo(m.x + u * 5, m.base); g.lineTo(m.x - u * 5, m.base); g.fill(); const gr = g.createRadialGradient(m.x, m.top, 0, m.x, m.top, u * 5); gr.addColorStop(0, 'rgba(240,248,255,.55)'); gr.addColorStop(1, 'rgba(240,248,255,0)'); g.fillStyle = gr; g.fillRect(m.x - u * 5, m.top - u * 5, u * 10, u * 10); g.fillStyle = '#fff'; g.fillRect(m.x - u * 1.3, m.top - u * 1.1, u * 2.6, u * 1.2); });
      if (ex.tower && S.dist.water) { g.fillStyle = S.dist.water.lit ? (((sec * 0.6) % 2) < 0.2 ? '#ff3b30' : '#5a1512') : '#2a0d0c'; g.fillRect(ex.tower.x - 1, ex.tower.base - u * 19.4, 2, 2); }
      if (ex.sub9 && S.dist.sub9) { const s = ex.sub9; const on = S.dist.sub9.lit, b = on ? 0.5 + 0.5 * Math.sin(sec * 1.7 + Math.sin(sec * 0.37) * 2) : 0; g.fillStyle = 'rgba(140,200,255,' + (0.25 + b * 0.6).toFixed(3) + ')'; g.beginPath(); g.arc(s.x, s.base - u * 9.4, u * (0.6 + b * 0.5), 0, 7); g.fill(); }
      if (ex.millStack && S.dist.mill && S.dist.mill.lit && (G.per.mill || 0) > 6) for (let i = 0; i < 5; i++) { const k = ((sec * 0.2 + i / 5) % 1); g.fillStyle = 'rgba(160,165,180,' + (0.16 * (1 - k)).toFixed(3) + ')'; g.beginPath(); g.arc(ex.millStack.x + k * u * 5, ex.millStack.top - k * u * 10, u * (1 + k * 3), 0, 7); g.fill(); }
      // the river: lit windows shimmer in it
      const rv = TW.river;
      TW.segs.forEach(sg => { const z = S.dist[sg.id]; if (!z || !z.lit) return; const n = Math.max(1, Math.round((sg.b - sg.a) / (u * 5))); for (let i = 0; i < n; i++) { const xx = sg.a + (i + 0.5) * (sg.b - sg.a) / n, j = Math.sin(sec * 2 + i * 1.7 + xx) * u * 0.6; g.fillStyle = 'rgba(255,200,110,' + (0.08 + 0.06 * Math.sin(sec * 3 + i)).toFixed(3) + ')'; g.fillRect(xx + j, rv.y + u, u * 0.7, rv.h * (0.5 + 0.5 * ((i * 37) % 7) / 7)); } });
      // the tram along Riverside
      if (S.dist.river && S.dist.river.lit && (t < H(24.5) || t > H(29.5))) { const sg = TW.segs.find(x => x.id === 'river'); if (sg) { const k = (sec * 0.07) % 2, p = k < 1 ? k : 2 - k, xx = sg.a + (sg.b - sg.a - u * 6) * smooth(p); const yy = TW.base(xx) - u * 2.2; g.fillStyle = '#1c2236'; g.fillRect(xx, yy, u * 6, u * 2.2); g.fillStyle = '#ffe2a0'; for (let i = 0; i < 4; i++) g.fillRect(xx + u * (0.6 + i * 1.4), yy + u * 0.5, u * 0.9, u * 0.8); if (((sec * 2) | 0) % 7 === 0) { g.fillStyle = 'rgba(160,210,255,.8)'; g.fillRect(xx + u * 3, yy - u * 2.4, 1.5, 1.5); } } }
      // sparks where a relay opened
      fx.sparks.forEach(s => { g.fillStyle = 'rgba(170,220,255,' + clamp(s.t * 2, 0, 1).toFixed(3) + ')'; g.beginPath(); g.arc(s.x, s.y, u * (0.6 + (1 - s.t) * 2), 0, 7); g.fill(); });
      // rain and lightning
      if (storm > 0.08 && !K.still()) {
        const n = Math.round(storm * 140), v = wx.wind(t), sl = clamp(v / 40, 0.1, 1.2), ice = wx.ice(t) > 0.3;
        g.strokeStyle = ice ? 'rgba(220,230,255,.35)' : 'rgba(170,190,230,.28)'; g.lineWidth = 1; g.beginPath();
        for (let i = 0; i < n; i++) { const xx = r.x + ((i * 53.7 + sec * 60 * sl) % r.w), yy = r.y + ((i * 31.3 + sec * (ice ? 220 : 520)) % r.h), l = ice ? 3 : 9; g.moveTo(xx, yy); g.lineTo(xx - l * sl, yy + l); }
        g.stroke();
      }
      if (fx.bolt && !P.calm) { g.strokeStyle = 'rgba(235,240,255,' + clamp(fx.bolt.t * 4, 0, 1).toFixed(3) + ')'; g.lineWidth = 1.6; g.beginPath(); fx.bolt.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
      // labels for what is dark
      g.font = '600 ' + Math.round(11 * big() + 1) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      TW.segs.forEach(sg => {
        const z = S.dist[sg.id]; if (!z || z.lit) return;
        const lab = z.why === 'you' ? 'OFF' : z.why === 'relay' ? 'RELAY' : z.why === 'blackout' ? 'DARK' : 'LINE', cx = (sg.a + sg.b) / 2, yy = TW.base(cx) + u * 3.6;
        g.fillStyle = 'rgba(10,12,20,.75)'; const w = g.measureText(lab).width + 8; K.rr(g, cx - w / 2, yy - 11, w, 14, 3); g.fill();
        g.fillStyle = '#ff8d80'; g.fillText(lab, cx, yy);
      });
      if (pin && pin.id && S.dist[pin.id]) { const sg = TW.segs.find(x => x.id === pin.id); if (sg) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([3, 3]); g.strokeRect(sg.a + 1, r.y + r.h * 0.3, sg.b - sg.a - 2, TW.base((sg.a + sg.b) / 2) - r.y - r.h * 0.3); g.setLineDash([]); } }
      g.restore();
    }

    // ---- the desk: needle, numbers, lamps
    function drawDesk(g, now) {
      const r = R.desk, S = G.S, col = K.colors(), b = big(), mono = col.mono;
      const bg = g.createLinearGradient(0, r.y, 0, r.y + r.h); bg.addColorStop(0, '#24262a'); bg.addColorStop(1, '#17181b');
      g.fillStyle = bg; g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = '#3b3a35'; g.fillRect(r.x, r.y, r.w, 1.5);
      // the frequency: a cream dial, red beyond the relays
      const gw = Math.min(r.h * 1.5, r.w * 0.3), cx = r.x + 8 + gw / 2, cy = r.y + r.h * 0.74, rad = Math.min(gw / 2 - 2, r.h * 0.6);
      const ang = f => Math.PI * (1 + clamp((f - 59) / 2, 0, 1));
      g.fillStyle = '#ece2c8'; g.beginPath(); g.arc(cx, cy, rad, Math.PI, 0); g.closePath(); g.fill();
      g.strokeStyle = '#8a7a4e'; g.lineWidth = 2; g.stroke();
      const dif = S.dif;
      g.lineWidth = rad * 0.12; g.strokeStyle = P.safe ? '#7a3fb0' : '#c0392b'; g.beginPath(); g.arc(cx, cy, rad * 0.86, ang(59), ang(dif.fast)); g.stroke(); g.beginPath(); g.arc(cx, cy, rad * 0.86, ang(dif.high), ang(61)); g.stroke();
      g.strokeStyle = '#c98a1a'; g.beginPath(); g.arc(cx, cy, rad * 0.86, ang(dif.fast), ang(dif.slow)); g.stroke();
      g.strokeStyle = '#4a4233'; g.lineWidth = 1;
      for (let f = 59; f <= 61.001; f += 0.25) { const a = ang(f), l = Math.abs(f - Math.round(f)) < 0.01 ? 0.22 : 0.12; g.beginPath(); g.moveTo(cx + Math.cos(a) * rad * 0.97, cy + Math.sin(a) * rad * 0.97); g.lineTo(cx + Math.cos(a) * rad * (0.97 - l), cy + Math.sin(a) * rad * (0.97 - l)); g.stroke(); }
      g.fillStyle = '#4a4233'; g.font = '600 ' + Math.round(9.5 * b + 2.5) + 'px ' + mono; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('60', cx, cy - rad * 0.55);
      const shown = G.needle == null ? S.f : G.needle, a = ang(shown || 59);
      g.strokeStyle = '#1b1712'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * rad * 0.9, cy + Math.sin(a) * rad * 0.9); g.stroke();
      g.fillStyle = '#6b5a2c'; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill();
      g.fillStyle = (S.f < dif.slow || S.f > dif.high - 0.15) && S.f > 0 ? '#ff9b6a' : '#e8dcc0';
      g.font = '700 ' + Math.round(12 * b + 1) + 'px ' + mono; g.textBaseline = 'alphabetic';
      g.fillText(S.f > 0 ? (shown || 0).toFixed(2) + ' Hz' : 'DEAD', cx, r.y + r.h - 4);
      // the numbers: three columns, two rows, then the lamps
      const n = S.now, x0 = r.x + gw + 16, w = r.x + r.w - x0 - 8, cols = 3, cw = w / cols, lab = Math.round(12 * b), val = Math.round(15 * b + 1), rowH = lab + val + 6;
      const cells = [
        ['TIME', clockOf(S.t), ''], ['LOAD', n.load.toFixed(1), 'MW'], ['RESERVE', n.res.toFixed(1), 'MW', n.res < 3 ? '#ff8d80' : n.res < 8 ? '#f3b54a' : null],
        ['COST', '$' + (S.cost / 1000).toFixed(1) + 'k', '/' + Math.round(S.budget / 1000) + 'k', S.cost > S.budget ? '#f3b54a' : null], ['LAKE', Math.round(S.lake / LAKE * 100) + '%', S.floor > 0 ? '≥' + Math.round(S.floor * 100) : ''], ['BATTERY', Math.round(S.soc / S.spec.units.batt.mwh * 100) + '%', battWord(S)]];
      cells.forEach((c, i) => {
        const cx2 = x0 + (i % cols) * cw, cy2 = r.y + 7 + Math.floor(i / cols) * rowH;
        g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = '#a39a84'; g.font = '600 ' + lab + 'px ' + col.font; g.fillText(c[0], cx2, cy2);
        g.fillStyle = c[3] || '#efe6cf'; g.font = '700 ' + val + 'px ' + mono; g.fillText(c[1], cx2, cy2 + lab + 2);
        const vw = g.measureText(c[1]).width; g.font = '500 ' + lab + 'px ' + col.font;
        if (c[2] && vw + 4 + g.measureText(c[2]).width < cw - 4) { g.fillStyle = '#a39a84'; g.fillText(c[2], cx2 + vw + 4, cy2 + lab + 2 + (val - lab) * 0.6); }
      });
      // the lamps: a lettered pill per plant; with color-safe on, a shape too
      const ids = UNIT_ORDER.filter(id => S.units[id]), lh = Math.round(16 * b + 2), ly = r.y + r.h - lh / 2 - 6, lw = Math.min(40, w / ids.length);
      R.lamps = [];
      ids.forEach((id, i) => {
        const x = x0 + i * lw + lw / 2, st = lampOf(id), blink = st === 'warm' && ((now / 450) | 0) % 2 === 0;
        const c = { on: '#4ed16a', idle: '#2f7a40', warm: '#f2a93b', warn: '#f2a93b', bad: '#ff4b3a', off: '#3a3c40' }[st], pw = lw - 4;
        g.fillStyle = blink ? '#5a4320' : c;
        if (st !== 'off' && st !== 'idle' && !P.calm) { g.save(); g.shadowColor = c; g.shadowBlur = 6; }
        K.rr(g, x - pw / 2, ly - lh / 2, pw, lh, lh / 2); g.fill();
        if (st !== 'off' && st !== 'idle' && !P.calm) g.restore();
        g.fillStyle = st === 'off' ? '#9c9685' : st === 'idle' ? '#d8f0dc' : '#101010'; g.font = '700 ' + Math.round(12 * b) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle';
        let label = S.spec.units[id].short;
        if (P.safe) label = (st === 'bad' ? '✕' : st === 'warm' || st === 'warn' ? '◷' : st === 'on' ? '●' : st === 'idle' ? '○' : '') + label;
        g.fillText(label, x, ly + 0.5, pw - 2);
        R.lamps.push({ id, x, y: ly, r: Math.max(lh, lw / 2) });
      });
    }
    const battWord = S => (S.battMode === 'auto' ? 'auto' : S.battMode);

    // ---- the chart paper: demand behind and ahead, the plants' line, the lanes
    function chartNumbers() {
      if (chartData && chartData.t === G.S.t) return chartData;
      const S = G.S, fut = [];
      for (let t = S.t; t <= LEN; t += 10) { const tt = Math.min(LEN - 1, t), f = forecast(S, tt), cap = planned(S, tt) + (S.calOn && calOk(S) ? S.spec.units.cal.max : 0) + Math.min(S.spec.units.batt.max, S.soc * 60); fut.push({ t: tt, lo: f.lo, hi: f.hi, mid: f.mid, cap }); }
      let top = 20; S.hist.forEach(h => { top = Math.max(top, h.d, h.cap); }); fut.forEach(f => { top = Math.max(top, f.hi, f.cap); });
      chartData = { t: S.t, fut, top: Math.ceil(top * 1.08 / 20) * 20 };
      return chartData;
    }
    function drawChart(g, now) {
      const c = R.chart, p = R.plot, S = G.S, col = K.colors(), b = big(), cd = chartNumbers(), ink = P.safe ? Object.assign({}, INK, SAFE) : INK;
      g.fillStyle = INK.paper; K.rr(g, c.x + 2, c.y, c.w - 4, c.h - 2, 6); g.fill();
      g.fillStyle = INK.paper2; g.fillRect(c.x + 2, c.y, 38, c.h - 2);
      const yv = v => p.y + p.h - v / cd.top * p.h;
      // hours and megawatts
      g.lineWidth = 1; g.font = '500 ' + Math.round(10 * b + 2) + 'px ' + col.mono; g.textBaseline = 'middle';
      for (let h = 0; h <= LEN; h += 60) { g.strokeStyle = (h / 60) % 2 ? INK.grid : INK.grid2; g.beginPath(); g.moveTo(tx(h), p.y); g.lineTo(tx(h), R.lanes.y + R.lanes.h); g.stroke(); }
      g.fillStyle = INK.text; g.textAlign = 'center';
      for (let h = 0; h <= LEN; h += 120) g.fillText(clockOf(h).slice(0, 2), tx(h), p.y + p.h + 9);
      const step2 = cd.top > 120 ? 40 : 20;
      g.textAlign = 'right';
      for (let v = 0; v <= cd.top; v += step2) { g.strokeStyle = INK.grid; g.beginPath(); g.moveTo(p.x, yv(v)); g.lineTo(p.x + p.w, yv(v)); g.stroke(); if (v && yv(v) > p.y + 14) g.fillText(v, p.x - 5, yv(v)); }
      g.save(); g.fillStyle = INK.faint; g.font = '600 ' + Math.round(9 * b + 3) + 'px ' + col.font; g.textAlign = 'left'; g.fillText('MW', c.x + 7, p.y + 2); g.restore();
      // the night's goal window and known moments
      const def = G.def;
      if (def.goal && def.goal.from != null) { g.fillStyle = 'rgba(194,122,18,.12)'; g.fillRect(tx(def.goal.from), p.y, tx(def.goal.to == null ? LEN : def.goal.to) - tx(def.goal.from), p.h); }
      const marks = [];
      if (def.game) marks.push([def.game.kick, 'kickoff'], [def.game.half, 'halftime']);
      if (def.eclipse) marks.push([def.eclipse[1], 'eclipse']);
      (def.marks || []).forEach(m => marks.push([typeof m[0] === 'string' ? minOf(m[0]) : m[0], m[1]]));
      g.font = '600 ' + Math.round(9 * b + 3) + 'px ' + col.font; g.textAlign = 'left'; g.textBaseline = 'top';
      marks.forEach((m, i) => { g.strokeStyle = 'rgba(110,88,50,.45)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(tx(m[0]), p.y); g.lineTo(tx(m[0]), p.y + p.h); g.stroke(); g.setLineDash([]); g.fillStyle = INK.faint; g.fillText(m[1], tx(m[0]) + 3, p.y + 2 + (i % 2) * 13); });
      g.save(); g.beginPath(); g.rect(p.x, p.y - 2, p.w, p.h + 2); g.clip();
      // ahead: the forecast band (pencil), its middle (dashed red), the plants (dashed blue), gaps (amber)
      const fut = cd.fut;
      if (fut.length > 1) {
        g.fillStyle = INK.pencil; g.beginPath(); fut.forEach((f, i) => (i ? g.lineTo(tx(f.t), yv(f.hi)) : g.moveTo(tx(f.t), yv(f.hi)))); for (let i = fut.length - 1; i >= 0; i--) g.lineTo(tx(fut[i].t), yv(fut[i].lo)); g.closePath(); g.fill();
        if (P.safe) { g.save(); g.clip(); g.strokeStyle = 'rgba(70,60,40,.25)'; for (let x = p.x - p.h; x < p.x + p.w; x += 6) { g.beginPath(); g.moveTo(x, p.y + p.h); g.lineTo(x + p.h, p.y); g.stroke(); } g.restore(); }
        // where demand may pass the plants
        g.fillStyle = P.safe ? 'rgba(122,63,176,.35)' : 'rgba(214,120,20,.38)';
        for (let i = 1; i < fut.length; i++) { const a = fut[i - 1], z = fut[i]; if (a.hi > a.cap || z.hi > z.cap) { g.beginPath(); g.moveTo(tx(a.t), yv(Math.max(a.hi, a.cap))); g.lineTo(tx(z.t), yv(Math.max(z.hi, z.cap))); g.lineTo(tx(z.t), yv(Math.min(z.hi, z.cap))); g.lineTo(tx(a.t), yv(Math.min(a.hi, a.cap))); g.closePath(); g.fill(); } }
        g.setLineDash([5, 4]); g.lineWidth = 1.6; g.strokeStyle = ink.red; g.beginPath(); fut.forEach((f, i) => (i ? g.lineTo(tx(f.t), yv(f.mid)) : g.moveTo(tx(f.t), yv(f.mid)))); g.stroke();
        g.strokeStyle = ink.blue; g.lineWidth = 2; g.beginPath(); fut.forEach((f, i) => (i ? g.lineTo(tx(f.t), yv(f.cap)) : g.moveTo(tx(f.t), yv(f.cap)))); g.stroke(); g.setLineDash([]);
      }
      // behind: what the town wanted (red), what it got, what the plants could (blue)
      const hs = S.hist;
      if (hs.length > 1) {
        g.fillStyle = 'rgba(176,38,28,.18)'; g.beginPath(); hs.forEach((h, i) => (i ? g.lineTo(tx(i), yv(h.d)) : g.moveTo(tx(i), yv(h.d)))); for (let i = hs.length - 1; i >= 0; i--) g.lineTo(tx(i), yv(hs[i].l)); g.closePath(); g.fill();
        g.strokeStyle = ink.blue; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < hs.length; i += 3) { let m = 0, c = 0; for (let j = Math.max(0, i - 6); j <= Math.min(hs.length - 1, i + 6); j++) { m += hs[j].cap; c++; } const y = yv(m / c); i ? g.lineTo(tx(i), y) : g.moveTo(tx(i), y); } if (hs.length > 1) g.lineTo(tx(hs.length - 1), yv(hs[hs.length - 1].cap)); g.stroke();
        g.strokeStyle = ink.red; g.lineWidth = 2.2; g.beginPath(); hs.forEach((h, i) => (i ? g.lineTo(tx(i), yv(h.d)) : g.moveTo(tx(i), yv(h.d)))); g.stroke();
      }
      g.restore();
      // now
      g.strokeStyle = '#2b2418'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tx(S.t), p.y - 2); g.lineTo(tx(S.t), R.lanes.y + R.lanes.h); g.stroke();
      g.fillStyle = '#2b2418'; g.beginPath(); g.moveTo(tx(S.t) - 4, p.y - 4); g.lineTo(tx(S.t) + 4, p.y - 4); g.lineTo(tx(S.t), p.y + 2); g.fill();
      // the legend, small, top right
      g.font = '600 ' + Math.round(9 * b + 3) + 'px ' + col.font; g.textAlign = 'right'; g.textBaseline = 'top';
      const lx = p.x + p.w - 2; g.fillStyle = ink.blue; g.fillText('plants', lx, p.y + 2); const pw = g.measureText('plants').width; g.fillStyle = ink.red; g.fillText('demand', lx - pw - 10, p.y + 2);
      // a pinned moment
      if (pin && pin.t != null) {
        const f = cd.fut.find(x => x.t >= pin.t) || null, h = S.hist[Math.round(pin.t)], x = tx(pin.t);
        g.strokeStyle = 'rgba(43,36,24,.6)'; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(x, p.y); g.lineTo(x, p.y + p.h); g.stroke(); g.setLineDash([]);
        const lines = [clockOf(pin.t)].concat(h ? ['demand ' + h.d.toFixed(1), 'plants ' + h.cap.toFixed(1)] : f ? ['demand ' + f.lo.toFixed(0) + '–' + f.hi.toFixed(0), 'plants ' + f.cap.toFixed(1)] : []);
        g.font = '600 ' + Math.round(10 * b + 2) + 'px ' + col.mono; const bw = Math.max.apply(null, lines.map(l => g.measureText(l).width)) + 14, bx = clamp(x + 8, p.x, p.x + p.w - bw), by = p.y + 22;
        g.fillStyle = 'rgba(43,36,24,.9)'; K.rr(g, bx, by, bw, lines.length * 15 + 8, 5); g.fill(); g.fillStyle = '#f5ecd6'; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, bx + 7, by + 5 + i * 15));
      }
      // the lanes of the units that can be planned
      const ln = R.lanes, ids = lanes(S);
      R.laneIds = ids;
      ids.forEach((id, i) => {
        const y = ln.y + i * R.laneH, u = S.units[id], sp = S.spec.units[id], hgt = R.laneH - 8;
        g.fillStyle = i % 2 ? 'rgba(110,88,50,.05)' : 'rgba(110,88,50,.1)'; g.fillRect(p.x, y, p.w, R.laneH - 2);
        g.fillStyle = INK.text; g.font = '600 ' + Math.round(10 * b + 2) + 'px ' + col.font; g.textAlign = 'right'; g.textBaseline = 'middle';
        g.fillText(F.touch || R.plot.x - R.chart.x < 60 ? sp.short === 'C' ? 'No.2' : sp.short === 'D' ? 'Dsl' : 'Pk ' + sp.short : LANE_NAME[id], p.x - 5, y + R.laneH / 2 - 1);
        const bars = drag && drag.u === id && drag.bars ? drag.bars : u.bars;
        bars.forEach(bar => {
          const s0 = Math.max(0, bar[0]), e0 = Math.min(LEN, bar[1]), on = startOf2(S, id, bar), x0 = tx(s0), x1 = tx(e0), xo = tx(clamp(on, s0, e0));
          if (x1 <= x0) return;
          // warming: hatched; on the grid: ink
          g.fillStyle = 'rgba(194,122,18,.25)'; g.fillRect(x0, y + 4, xo - x0, hgt);
          g.save(); g.beginPath(); g.rect(x0, y + 4, xo - x0, hgt); g.clip(); g.strokeStyle = 'rgba(160,90,10,.6)'; g.lineWidth = 1; for (let x = x0 - hgt; x < xo; x += 5) { g.beginPath(); g.moveTo(x, y + 4 + hgt); g.lineTo(x + hgt, y + 4); g.stroke(); } g.restore();
          g.fillStyle = ink.blue; g.globalAlpha = bar[1] <= S.t ? 0.35 : 0.85; g.fillRect(xo, y + 4, x1 - xo, hgt); g.globalAlpha = 1;
          if (bar[1] > S.t) { g.fillStyle = '#2b2418'; [s0 > S.t ? x0 : null, x1].forEach(x => { if (x == null) return; K.rr(g, x - 3, y + 2, 6, hgt + 4, 3); g.fill(); }); }
        });
        if (u.tripped) { g.fillStyle = INK.red; g.textAlign = 'left'; g.fillText('out for the night', p.x + 6, y + R.laneH / 2); }
      });
      // what a finger is doing in a lane: lifted above it
      if (drag && drag.u && drag.bars) {
        const y = ln.y + R.laneIds.indexOf(drag.u) * R.laneH, bar = drag.bars[drag.bi] || drag.bars[drag.bars.length - 1];
        if (bar) {
          const on = startOf2(S, drag.u, bar), text = (bar[0] > S.t ? clockOf(bar[0]) + ' start · ' : '') + 'on ' + clockOf(Math.max(on, bar[0])) + ' · off ' + (bar[1] >= LEN ? '07:00' : clockOf(bar[1]));
          g.font = '700 ' + Math.round(11 * b + 1) + 'px ' + col.mono; const w = g.measureText(text).width + 16, x = clamp(drag.x - w / 2, c.x + 4, c.x + c.w - w - 4), yy = Math.max(p.y + 4, y - (F.touch ? 62 : 34));
          g.fillStyle = 'rgba(29,79,143,.95)'; K.rr(g, x, yy, w, 22, 6); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + 8, yy + 11);
        }
      }
    }
    // when this bar's unit would be on the grid
    function startOf2(S, id, bar) {
      const u = S.units[id], s = S.spec.units[id];
      if (bar[0] <= S.t && bar[1] > S.t) { if (u.st === 'on') return bar[0] + (u.onAt != null && u.onAt > bar[0] ? u.onAt - bar[0] : 0); if (u.st === 'warm') return S.t + u.w; }
      if (bar[1] <= S.t) return u.onAt != null && u.onAt >= bar[0] && u.onAt < bar[1] ? u.onAt : bar[0];
      const from = Math.max(S.t, bar[0]);
      return from + (id === 'coal' && from - u.stopAt < 240 ? s.hot : s.warm);
    }

    function draw() {
      if (!R || !G || !G.S || !TW) return;
      const g = C.clear(), now = performance.now();
      drawTown(g, now); drawDesk(g, now); drawChart(g, now);
    }
    // ---- the loop: the night runs; things move
    function frame(dt) {
      if (!G || !G.S) { L.stop(); return; }
      const S = G.S;
      if (G.running && !G.call && !F.busy && !S.over) {
        G.acc += dt * 2 * G.speed;
        let n = 0; while (G.acc >= 1 && n < 12 && !S.over && G.running && !G.call) { G.acc -= 1; tick(); n++; }
        if (n) { chartData = null; hud(); }
      }
      // the needle follows the frequency with a little inertia and a tremble
      const target = S.f > 0 ? S.f + (G.running ? (Math.sin(performance.now() / 270) * 0.012 + Math.sin(performance.now() / 113) * 0.006) : 0) : 59;
      G.needle = G.needle == null ? target : G.needle + (target - G.needle) * Math.min(1, dt * 6);
      G.blade = (G.blade || 0) + dt * (G.wp || 0) * 3.2;
      fx.flash = Math.max(0, fx.flash - dt * 3);
      if (fx.bolt) { fx.bolt.t -= dt; if (fx.bolt.t <= 0) fx.bolt = null; }
      fx.sparks = fx.sparks.filter(s => (s.t -= dt) > 0);
      const storm = S.wx.storm(Math.min(S.t, LEN - 1));
      if (G.running && storm > 0.5 && !P.calm && !K.still() && Math.random() < storm * dt * 0.35) lightning();
      ambUpdate();
      draw();
      const moving = (G.running && !G.call && !S.over) || fx.flash > 0 || fx.bolt || fx.sparks.length || drag || Object.keys(G.flips).some(k => performance.now() - G.flips[k].at < 1500);
      if (!moving) L.stop();
    }
    function lightning() {
      const r = R.town, x = r.x + r.w * (0.15 + Math.random() * 0.8), pts = [[x, r.y]];
      let y = r.y, xx = x; while (y < r.y + r.h * 0.6) { y += r.h * (0.05 + Math.random() * 0.08); xx += (Math.random() - 0.5) * r.w * 0.06; pts.push([xx, y]); }
      fx.bolt = { pts, t: 0.25 }; fx.flash = 1; thunder(0.4 + Math.random() * 1.6);
    }
    function spark(id, line) {
      let x, y;
      if (id) { const sg = TW && TW.segs.find(s => s.id === id); if (!sg) return; x = (sg.a + sg.b) / 2; y = TW.base(x) - TW.u * 3; }
      else if (line && TW) { const f = LINES[line].plant ? null : TW.segs.find(s => DIST[s.id].feeder === line); if (f) { x = (f.a + f.b) / 2; y = TW.base(x) - TW.u * 6; } else if (line === 'ridge') { x = TW.turbines[1].x; y = TW.turbines[1].y + TW.turbines[1].h; } else { x = TW.dam.b; y = R.town.y + R.town.h * 0.55; } }
      if (x == null) return; fx.sparks.push({ x, y, t: 0.6 }); if (!P.calm) fx.flash = Math.max(fx.flash, 0.35); L.start();
    }

    // watch for districts going dark or coming back: their windows fade one by one
    function hud() {
      if (!G || !G.S) return;
      const S = G.S;
      G.flips = G.flips || {};
      if (!G.per || !Object.keys(G.per).length) G.per = perNow();
      Object.keys(S.dist).forEach(id => { const z = S.dist[id], f = G.flips[id]; if (!f) G.flips[id] = { lit: z.lit, at: -1e9 }; else if (f.lit !== z.lit) { G.flips[id] = { lit: z.lit, at: performance.now() }; L.start(); } });
      const run = F.q('[data-act="run"]');
      run.innerHTML = K.icon(G.running ? 'pause' : 'play') + '<span>' + (S.over ? 'Done' : G.running ? 'Pause' : 'Run') + '</span>';
      run.classList.toggle('go', !G.running && !S.over);
      F.q('[data-act="speed"] span').textContent = G.speed + '×';
      const ap = F.q('[data-act="appeal"]'); ap.querySelector('sup').textContent = S.dr.left; ap.querySelector('sup').hidden = !S.dr.left; ap.disabled = !S.dr.left || S.t < S.dr.back || S.over;
      ap.setAttribute('aria-pressed', S.t >= S.dr.from && S.t < S.dr.until ? 'true' : 'false');
      const bad = Object.keys(S.lines).some(id => S.lines[id].fault || S.lines[id].trip);
      F.q('[data-act="grid"]').classList.toggle('ng-alert', bad);
      C.el.setAttribute('aria-label', clockOf(S.t) + ', ' + S.f.toFixed(2) + ' hertz, load ' + S.now.load.toFixed(0) + ' megawatts, reserve ' + S.now.res.toFixed(0) + (S.spec.dists.filter(d => !S.dist[d.id].lit).length ? ', dark: ' + S.spec.dists.filter(d => !S.dist[d.id].lit).map(d => d.name).join(', ') : ''));
      if (!L.on) draw();
    }

    // ---- fingers and the mouse
    const regionAt = (x, y) => !R ? null : y >= R.lanes.y - 4 && y < R.lanes.y + R.lanes.h + 4 && x >= R.chart.x ? 'lane' : x >= R.chart.x && y >= R.chart.y && y < R.lanes.y - 4 && x >= R.plot.x ? 'plot' : x < R.town.x + R.town.w && y < R.town.y + R.town.h ? 'town' : x < R.desk.x + R.desk.w && y >= R.desk.y && y < R.desk.y + R.desk.h ? 'desk' : null;
    const snap = t => Math.round(t / 10) * 10;
    F.off(K.drag(C.el, {
      down(p) {
        if (!G || !G.S || G.S.over) return false;
        p.where = regionAt(p.x, p.y);
        if (p.where === 'lane') {
          const i = clamp(Math.floor((p.y - R.lanes.y) / R.laneH), 0, R.laneIds.length - 1), id = R.laneIds[i], u = G.S.units[id], t = xt(p.x), S = G.S;
          if (u.tripped) return false;
          const near = 16 / R.plot.w * LEN;
          let mode = 'new', bi = -1;
          u.bars.forEach((b, k) => { if (b[1] <= S.t) return; if (b[0] > S.t && Math.abs(t - b[0]) < near) { mode = 'start'; bi = k; } else if (Math.abs(t - b[1]) < near && mode === 'new') { mode = 'end'; bi = k; } else if (t > b[0] && t < b[1] && mode === 'new') { mode = 'bar'; bi = k; } });
          drag = { u: id, mode, bi, t0: Math.max(S.t, snap(t)), x: p.x, bars: null };
          if (mode === 'new') { drag.bars = u.bars.concat([[drag.t0, LEN]]).sort((a, b) => a[0] - b[0]); drag.bi = drag.bars.findIndex(b => b[0] === drag.t0); }
          F.buzz(6); L.start(); draw();
          return true;
        }
        return p.where === 'town' || p.where === 'plot' || p.where === 'desk';
      },
      move(p) {
        if (p.where === 'plot') { pin = { t: snap(xt(p.x)) }; draw(); return; }
        if (!drag) return;
        const S = G.S, t = clamp(snap(xt(p.x)), 0, LEN), u = S.units[drag.u];
        drag.x = p.x;
        if (drag.mode === 'new') { const s = Math.max(S.t, Math.min(drag.t0, t)), e = Math.max(drag.t0, t); drag.bars = u.bars.concat([[s, Math.abs(t - drag.t0) < 10 ? LEN : Math.max(e, s + 10)]]).sort((a, b) => a[0] - b[0]); drag.bi = drag.bars.findIndex(b => b[0] === s); }
        else if (drag.mode === 'start') { drag.bars = u.bars.map((b, k) => (k === drag.bi ? [clamp(t, S.t, b[1] - 10), b[1]] : b.slice())); }
        else if (drag.mode === 'end') { drag.bars = u.bars.map((b, k) => (k === drag.bi ? [b[0], clamp(t, Math.max(b[0], S.t) + 10, LEN)] : b.slice())); }
        draw();
      },
      up(p) {
        if (p.where === 'plot') { pin = p.moved ? pin : { t: snap(xt(p.x)) }; draw(); F.later(() => { pin = null; draw(); }, 2600); return; }
        if (p.where === 'town' && !p.moved) { const sg = TW && TW.segs.find(s => p.x >= s.a && p.x < s.b); if (sg) { pin = { id: sg.id }; draw(); const s = districtSheet(sg.id); F.later(() => { pin = null; draw(); }, 50); } else if (p.x < R.town.x + R.town.w * 0.2) unitsSheet(); return; }
        if (p.where === 'desk' && !p.moved) { unitsSheet(); return; }
        if (!drag) return;
        const S = G.S, id = drag.u, u = S.units[id], was = u.bars.map(b => b.slice());
        let bars = drag.bars;
        if (drag.mode === 'bar' && !p.moved) {
          // a tap on a plan clears what is ahead of it
          const b = u.bars[drag.bi]; bars = u.bars.filter((x, k) => k !== drag.bi).concat(b[0] < S.t ? [[b[0], S.t + 1]] : []);
          drag = null;
          if (give({ k: 'plan', u: id, bars })) { F.play('put'); F.snack(LANE_NAME[id] + ': plan cleared', 'Undo', () => give({ k: 'plan', u: id, bars: was })); }
          draw(); return;
        }
        drag = null;
        if (bars && give({ k: 'plan', u: id, bars })) { F.play('pick'); F.coach.done(); if (G.n === 1 && G.mode === 'story') F.later(coachNow, 400); }
        draw();
      },
      cancel() { drag = null; pin = null; draw(); }
    }));
    F.on(C.el, 'mousemove', e => { if (F.touch || drag) return; const r = C.el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; C.el.style.cursor = regionAt(x, y) === 'lane' ? 'col-resize' : regionAt(x, y) === 'town' || regionAt(x, y) === 'desk' ? 'pointer' : 'default'; });

    // =====================================================================
    // Sound: a hum that follows the frequency, rain, thunder
    // =====================================================================
    let amb = null, noiseBuf = null;
    function audioUp() { if (F.soundOn && P.amb) ambience(true); }
    function noiseOf(a) { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }
    function ambience(on) {
      if (!on) { if (amb) { const a = amb; amb = null; try { a.out.gain.setTargetAtTime(0.0001, a.ac.currentTime, 0.15); setTimeout(() => { try { a.stop.forEach(n => n.stop()); a.out.disconnect(); } catch (e) {} }, 700); } catch (e) {} } return; }
      if (amb || !F.soundOn || !P.amb) return;
      const ac = K.audio(); if (!ac) return;
      try {
        const out = ac.createGain(); out.gain.value = 0.0001; out.connect(ac.destination);
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(), hg = ac.createGain(), lp = ac.createBiquadFilter();
        o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = 120; o2.frequency.value = 180; lp.type = 'lowpass'; lp.frequency.value = 420; hg.gain.value = 0.018;
        o1.connect(hg); o2.connect(lp); lp.connect(hg); hg.connect(out);
        const rn = ac.createBufferSource(), bp = ac.createBiquadFilter(), rg = ac.createGain(); rn.buffer = noiseOf(ac); rn.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6; rg.gain.value = 0; rn.connect(bp); bp.connect(rg); rg.connect(out);
        o1.start(); o2.start(); rn.start();
        out.gain.setTargetAtTime(1, ac.currentTime, 0.4);
        amb = { ac, out, o1, o2, hg, rg, stop: [o1, o2, rn] };
      } catch (e) { amb = null; }
    }
    function ambUpdate() {
      if (!amb || !G || !G.S) return;
      const S = G.S, f = S.f > 0 ? S.f : 0, t = amb.ac.currentTime, storm = S.wx.storm(Math.min(S.t, LEN - 1));
      try {
        amb.o1.frequency.setTargetAtTime(Math.max(20, f * 2), t, 0.2); amb.o2.frequency.setTargetAtTime(Math.max(30, f * 3), t, 0.2);
        amb.hg.gain.setTargetAtTime(f > 0 ? 0.012 + Math.min(0.03, Math.abs(60 - f) * 0.03) : 0, t, 0.3);
        amb.rg.gain.setTargetAtTime(storm * 0.07, t, 0.5);
      } catch (e) {}
    }
    function thunder(after) {
      if (!F.soundOn || !P.amb) return;
      const ac = K.audio(); if (!ac) return;
      try { const s = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(), t0 = ac.currentTime + after; s.buffer = noiseOf(ac); lp.type = 'lowpass'; lp.frequency.value = 180; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4); s.connect(lp); lp.connect(g); g.connect(ac.destination); s.start(t0); s.stop(t0 + 2.5); } catch (e) {}
    }
    F.off(() => ambience(false));

    F.onTheme(() => draw());
    F.peek = () => ({ G, S: G && G.S, R, TW, D: D.state, laneAt: (id, t) => { const r = C.el.getBoundingClientRect(), i = R.laneIds.indexOf(id); return [r.left + tx(t), r.top + R.lanes.y + i * R.laneH + R.laneH / 2]; }, townAt: id => { const r = C.el.getBoundingClientRect(), sg = TW.segs.find(s => s.id === id); return [r.left + (sg.a + sg.b) / 2, r.top + TW.base((sg.a + sg.b) / 2) - TW.u * 4]; }, step: n => stepMinutes(n || 1), robot: () => robot(G.S).forEach(o => give(o)),
      auto: n => { for (let i = 0; i < (n || 1) && !G.S.over; i++) { robot(G.S).forEach(o => give(o)); tick(); } chartData = null; draw(); hud(); }, night: n => { D.state.at = Math.max(D.state.at, n); startStory(n); } });
  }

  Cade.registerWidget({
    name: 'The Night Grid',
    description: 'Keep a river town\'s lights on from dusk to dawn through forty stormy nights: forecast the peak, warm the coal in time, mind the frequency',
    icon: '💡',
    tags: 'game,simulation,strategy,electricity,storm,management,story,daily,power grid,dispatcher,frequency,battery,weather,night,endless',
    open
  });
})();
