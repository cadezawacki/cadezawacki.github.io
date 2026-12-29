/* Borrowed Time — a dig-site race on a time track. Each walk, dig, brush or repair costs hours; whoever has spent
 * the least time always goes next (a tie: whoever got there last). Finds lie under layers of soil: a stained top layer
 * holds one (or a root), opened pits count the finds still buried around them, soundings and steles tell depths.
 * Night, rain, the supply train and the robbers lie on the track and hit whoever passes them first.
 * Campaign (42 expeditions in six regions, story in borrowedtime-story.js), free game, a daily dig, pass and play.
 * Rules, sites and robots need no page: node txt/widgets/borrowedtime/borrowedtime.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The ground
  // =========================================================================
  // h: hours to dig a layer with the spade; frost: one more at night
  const SOIL = {
    loam: { n: 'Loam', h: 1, c: '#7b5a3c' }, sand: { n: 'Sand', h: 1, c: '#cdab70' }, clay: { n: 'Clay', h: 2, c: '#a8643e' },
    gravel: { n: 'Gravel', h: 2, c: '#8e877c' }, rock: { n: 'Rock', h: 3, c: '#6c6967' }, chips: { n: 'Stone chips', h: 1, c: '#bdb4a5' },
    peat: { n: 'Peat', h: 1, c: '#4f3e2e' }, ice: { n: 'Ice', h: 2, c: '#c3d9e3', frost: 1 }, mud: { n: 'Mud', h: 1, c: '#6a5b48' },
    silt: { n: 'Silt', h: 1, c: '#8b8f78' }, shell: { n: 'Shell bed', h: 2, c: '#d6ccb3' }, salt: { n: 'Rock salt', h: 2, c: '#e0dacd' },
    brick: { n: 'Brick fill', h: 2, c: '#9d5a45' }, pave: { n: 'Paving', h: 3, c: '#a09888' }, void: { n: 'Cellar void', h: 1, c: '#2e2925', void: 1 },
    rubble: { n: 'Rubble', h: 2, c: '#877866' }, ash: { n: 'Ash', h: 1, c: '#5f5a55' }, fill: { n: 'Camp fill', h: 1, c: '#a7926c' }
  };
  // top, middle and deep soils of each region; rough: share of ground that is slow to walk; extra rules
  const REGION = {
    quarry: { soils: [['chips', 'loam', 'chips'], ['clay', 'gravel', 'loam'], ['rock', 'gravel', 'rock']], rough: 0.18, ground: 'Spoil heaps' },
    barrow: { soils: [['peat', 'ice', 'peat'], ['ice', 'gravel', 'peat'], ['clay', 'rock', 'ice']], rough: 0.42, ground: 'Snow' },
    tide: { soils: [['silt', 'sand', 'silt'], ['shell', 'silt', 'sand'], ['clay', 'rock', 'shell']], rough: 0.22, ground: 'Wet sand' },
    mine: { soils: [['salt', 'gravel', 'salt'], ['salt', 'clay', 'salt'], ['rock', 'salt', 'rock']], rough: 0.12, ground: 'Loose salt' },
    under: { soils: [['brick', 'loam', 'brick'], ['pave', 'void', 'loam'], ['brick', 'rock', 'pave']], rough: 0.2, ground: 'Rubble' },
    camp: { soils: [['fill', 'ash', 'fill'], ['fill', 'loam', 'sand'], ['sand', 'clay', 'loam']], rough: 0.1, ground: 'Tent lines' }
  };
  const REGIONS = Object.keys(REGION);
  // kinds of small finds; three different ones make a set
  const CATS = ['pot', 'met', 'bone', 'bead', 'mark'];
  // the kit: tools that change a cost
  const KIT = {
    brush: { n: 'Fine brush', d: 'Brushing costs one hour less' },
    pick: { n: 'Hammer-pick', d: 'Rock costs one hour less to dig' },
    rod: { n: 'Sounding rod', d: 'A sounding reaches all eight neighbors' },
    pump: { n: 'Hand pump', d: 'Pumping takes one hour' },
    props: { n: 'Timber props', d: 'Shoring takes one hour' },
    lantern: { n: 'Storm lantern', d: 'No extra hour at night or in the dark' },
    mule: { n: 'Pack mule', d: 'Rough ground costs one hour a step' },
    key: { n: 'The winding key', d: 'Once a dig: take back three hours (it costs two points)' }
  };
  const SUPPLY = ['brush', 'pick', 'rod', 'pump', 'props', 'lantern', 'mule'];

  // =========================================================================
  // A site from a description: { seed, region, w, h, dep:[a,b], minors, parts, steles, blocks, lows, roots, lamps,
  //   season, events: 'auto' | [[hour, kind, arg]], robbers, rain, relic, tool }
  // =========================================================================
  function makeSite(o) {
    const reg = REGION[o.region] ? o.region : 'quarry', R = REGION[reg], w = K.clamp(o.w | 0 || 7, 4, 10), h = K.clamp(o.h | 0 || 7, 4, 12);
    const r = K.rng('bt-site:' + o.seed + ':' + reg + ':' + w + 'x' + h + ':' + (o.salt || 0));
    const n = w * h, season = K.clamp(o.season | 0 || 48, 20, 80), dep = o.dep || [2, 4];
    const T = [];
    for (let i = 0; i < n; i++) T.push({ L: [], x: 0, f: null, root: -1, sh: 0, fl: 0, snd: 0, blk: 0, camp: 0, stele: 0, read: [], lamp: 0, low: 0, rough: 0, vd: 0, got: null });
    const xy = i => [i % w, (i / w) | 0], at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x);
    // camp on an edge, the middle of the bottom row
    const camp = at((w / 2) | 0, h - 1); T[camp].camp = 1;
    const near = (i, j, d) => { const a = xy(i), b = xy(j); return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) <= d; };
    const free = () => { for (let k = 0; k < 400; k++) { const i = r.int(n); if (!T[i].camp && !T[i].blk && !T[i].stele && !near(i, camp, 1)) return i; } return -1; };
    // blocks (unfinished giants, pillars, salt walls): lines of 1 to 3 that never cut the site in two
    for (let b = 0; b < (o.blocks | 0); b++) {
      const i = free(); if (i < 0) break;
      const len = 1 + r.int(3), dx = r() < 0.5 ? 1 : 0, p = xy(i), cells = [];
      for (let k = 0; k < len; k++) { const j = at(p[0] + dx * k, p[1] + (1 - dx) * k); if (j < 0 || T[j].camp || T[j].blk || near(j, camp, 1)) break; cells.push(j); }
      cells.forEach(j => { T[j].blk = 1 + b; });
      if (!connected(T, w, h, camp)) cells.forEach(j => { T[j].blk = 0; });
    }
    for (let s = 0; s < (o.steles | 0); s++) { const i = free(); if (i >= 0) T[i].stele = 1; }
    for (let s = 0; s < (o.lamps | 0); s++) { const i = free(); if (i >= 0) T[i].lamp = 1; }
    // soil: deeper in the middle, the region's soils by depth
    const cx = (w - 1) / 2, cy = (h - 1) / 2;
    T.forEach((t, i) => {
      if (t.blk || t.stele) return;
      const p = xy(i), mid = 1 - Math.max(Math.abs(p[0] - cx) / (cx + 0.5), Math.abs(p[1] - cy) / (cy + 0.5));
      const d = t.camp ? 1 : K.clamp(Math.round(dep[0] + (dep[1] - dep[0]) * (mid * 0.75 + r() * 0.5)), dep[0], dep[1]);
      for (let k = 0; k < d; k++) { const band = R.soils[Math.min(2, Math.floor(k * 3 / Math.max(3, d)))]; t.L.push(band[r.int(band.length)]); }
      if (!t.camp && r() < R.rough) t.rough = 1;
    });
    // low ground (tide), from one side
    if (o.lows) { const order = T.map((t, i) => i).filter(i => !T[i].camp && T[i].L.length).sort((a, b) => xy(a)[0] - xy(b)[0] + (r() - 0.5) * 2.5); order.slice(0, o.lows | 0).forEach(i => { T[i].low = 1; }); }
    // finds: relic parts deep and apart, small finds anywhere, deeper is worth more
    const dig = T.map((t, i) => i).filter(i => T[i].L.length && !T[i].camp);
    const parts = K.clamp(o.parts | 0 || 3, 1, 6), minors = K.clamp(o.minors | 0 || 8, 0, dig.length - parts - 1);
    const taken = new Set();
    for (let k = 0; k < parts; k++) {
      let best = -1, bs = -1;
      for (let q = 0; q < 30; q++) {
        const i = dig[r.int(dig.length)]; if (taken.has(i)) continue;
        let s = T[i].L.length * 2 + r() * 2; taken.forEach(j => { if (near(i, j, 1)) s -= 6; else if (near(i, j, 2)) s -= 2; });
        if (s > bs) { bs = s; best = i; }
      }
      if (best < 0) break;
      taken.add(best);
      const t = T[best]; t.f = { id: 'p' + k, c: 'relic', part: k, v: 5, d: Math.max(Math.min(1, t.L.length - 1), t.L.length - 1 - r.int(2)) };
    }
    const cats = [];
    for (let k = 0; k < minors; k++) cats.push(CATS[(k + r.int(5)) % 5]);
    let tool = o.tool || '';
    for (let k = 0; k < minors; k++) {
      let i = -1; for (let q = 0; q < 60 && i < 0; q++) { const j = dig[r.int(dig.length)]; if (!taken.has(j)) i = j; }
      if (i < 0) break;
      taken.add(i);
      const t = T[i], d = r.int(t.L.length);
      t.f = { id: 'm' + k, c: cats[k], v: 1 + (d >= 2 ? 1 : 0) + (d >= 3 || r() < 0.2 ? 1 : 0), d };
      if (tool && d >= 1) { t.f.tool = tool; t.f.c = 'met'; t.f.v = 2; tool = ''; }
    }
    // roots: stains with nothing under them
    for (let k = 0; k < (o.roots | 0); k++) { for (let q = 0; q < 30; q++) { const i = dig[r.int(dig.length)], t = T[i]; if (t.f || t.root >= 0) continue; t.root = r.int(Math.min(3, t.L.length)); break; } }
    // the track: nights, then events
    const nights = [];
    for (let d = 0; d * 24 < season; d++) { const a = d * 24 + 17, b = Math.min(season, d * 24 + 23); if (a < season) nights.push([a, b]); }
    let ev = [];
    if (Array.isArray(o.events)) ev = o.events.map(e => ({ at: e[0] | 0, k: e[1], arg: e[2] || '' }));
    else {
      const spot = (a, b) => { for (let q = 0; q < 20; q++) { const t = a + r.int(Math.max(1, b - a)); if (!ev.some(e => Math.abs(e.at - t) < 2) && !nights.some(nn => nn[0] === t)) return t; } return a; };
      const sup = r.shuffle(SUPPLY.slice());
      ev.push({ at: spot(Math.round(season * 0.18), Math.round(season * 0.3)), k: 'train', arg: sup[0] });
      ev.push({ at: spot(Math.round(season * 0.55), Math.round(season * 0.68)), k: 'train', arg: sup[1] });
      if (o.rain !== 0) for (let k = 0; k < (o.rain || 1); k++) ev.push({ at: spot(Math.round(season * 0.25), Math.round(season * 0.8)), k: 'rain' });
      for (let k = 0; k < (o.robbers == null ? 1 : o.robbers); k++) ev.push({ at: spot(Math.round(season * 0.35), Math.round(season * 0.85)), k: 'robbers' });
      if (reg === 'tide' && o.lows) for (let t = 6; t < season; t += 12) { ev.push({ at: t, k: 'hi' }); if (t + 6 < season) ev.push({ at: t + 6, k: 'lo' }); }
      if (reg === 'barrow') ev.push({ at: spot(Math.round(season * 0.4), Math.round(season * 0.6)), k: 'thaw' });
      if (reg === 'mine') ev.push({ at: spot(Math.round(season * 0.3), Math.round(season * 0.75)), k: 'brine' });
    }
    nights.forEach(nn => ev.push({ at: nn[0], k: 'night' }));
    ev = ev.filter(e => e.at > 0 && e.at < season).sort((a, b) => a.at - b.at);
    if (reg === 'tide' && o.lows) T.forEach(t => { if (t.low) t.fl = 0; });
    // a dealer's stall at camp: one small find to trade for
    const stall = { id: 's0', c: CATS[r.int(5)], v: 2, d: 0, cond: 2 };
    return { w, h, region: reg, season, nights, ev, T, camp, parts, finds: parts + minors, relic: o.relic || '', dark: reg === 'mine', stall };
  }
  function connected(T, w, h, from) {
    const seen = new Set([from]), q = [from];
    while (q.length) { const i = q.pop(), x = i % w, y = (i / w) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const a = x + d[0], b = y + d[1]; if (a < 0 || b < 0 || a >= w || b >= h) return; const j = b * w + a; if (!T[j].blk && !seen.has(j)) { seen.add(j); q.push(j); } }); }
    return T.every((t, i) => t.blk || seen.has(i));
  }

  // =========================================================================
  // A game: { site, P: players, seq, turn, over, why, log }
  // seats: [{ kind: 'human'|'ai', char, name, lvl: 0|1|2, kit: [] }]
  // =========================================================================
  function newGame(setup) {
    const site = makeSite(setup.site || {});
    const seats = (setup.seats || []).slice(0, 4);
    const P = seats.map((s, k) => ({
      seat: k, kind: s.kind === 'human' ? 'human' : 'ai', char: s.char || '', name: String(s.name || 'Player ' + (k + 1)).slice(0, 24), lvl: K.clamp(s.lvl | 0, 0, 2),
      at: site.camp, t: 0, q: seats.length - k, wear: 0, kit: (s.kit || []).filter(x => KIT[x]).slice(0, 4), bag: [], notes: 0, done: 0, wound: 0, st: { brush: 0, dig: 0, chip: 0, sound: 0, whole: 0, sold: 0, shore: 0 }, style: s.style || null
    }));
    return { site, P, seq: seats.length, turn: 0, over: false, why: '', log: [], fired: site.ev.map(() => -1), lifted: 0 };
  }
  const current = S => { let best = -1; S.P.forEach((p, i) => { if (p.done) return; if (best < 0 || p.t < S.P[best].t || (p.t === S.P[best].t && p.q > S.P[best].q)) best = i; }); return best; };
  // the order of the players from now on (who comes after whom, if nobody moved)
  const queue = S => S.P.map((p, i) => i).filter(i => !S.P[i].done).sort((a, b) => S.P[a].t - S.P[b].t || S.P[b].q - S.P[a].q);
  const nbrs = (S, i, eight) => { const w = S.site.w, h = S.site.h, x = i % w, y = (i / w) | 0, out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; if (!eight && dx && dy) continue; const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < w && b < h) out.push(b * w + a); } return out; };
  const top = t => (t.x < t.L.length ? t.L[t.x] : '');
  const diggable = t => !t.blk && !t.stele && !t.camp && t.x < t.L.length;
  const stained = t => diggable(t) && ((t.f && t.f.d === t.x) || t.root === t.x);
  const count = (S, i) => nbrs(S, i, true).reduce((s, j) => s + (S.site.T[j].f ? 1 : 0), 0);   // finds still buried around
  const opened = t => t.x > 0 || (!t.L.length && !t.blk);
  const isNight = (S, t) => S.site.nights.some(n => t >= n[0] && t < n[1]);
  const has = (p, k) => p.kit.indexOf(k) >= 0;
  const lit = (S, p) => { const w = S.site.w, x = p.at % w, y = (p.at / w) | 0; return has(p, 'lantern') || S.site.T[p.at].camp || S.site.T.some((t, j) => t.lamp && Math.abs(j % w - x) <= 2 && Math.abs(((j / w) | 0) - y) <= 2); };
  // the extra hour of work at night or in the dark
  const extra = (S, p) => (has(p, 'lantern') ? 0 : (isNight(S, p.t) ? 1 : 0) + (S.site.dark && !lit(S, p) ? 1 : 0));
  // half-hours to step onto a tile (0: no way)
  function stepCost(S, p, j) {
    const t = S.site.T[j];
    if (t.blk) return 0;
    let c = t.rough && !has(p, 'mule') ? 2 : 1;
    if (t.x >= 2) c += 1;
    if (t.fl) c = Math.max(c, 2);
    return c;
  }
  // the cheapest walk from where p stands to every tile → { cost: hours [], prev: [] }; two easy steps make an hour
  function walks(S, p) {
    const n = S.site.T.length, half = new Array(n).fill(1e9), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    half[p.at] = 0;
    for (;;) {
      let i = -1; for (let k = 0; k < n; k++) if (!done[k] && half[k] < 1e9 && (i < 0 || half[k] < half[i])) i = k;
      if (i < 0) break;
      done[i] = true;
      nbrs(S, i, false).forEach(j => { const c = stepCost(S, p, j); if (!c) return; if (half[i] + c < half[j]) { half[j] = half[i] + c; prev[j] = i; } });
    }
    return { cost: half.map(v => (v >= 1e9 ? 1e9 : Math.ceil(v / 2))), prev };
  }
  const pathTo = (W, j) => { const out = []; for (let i = j; i >= 0; i = W.prev[i]) out.unshift(i); return out; };
  const digCost = (S, p, t) => { const s = SOIL[top(t)]; let c = s.h + (s.frost && isNight(S, p.t) ? 1 : 0); if (s.h >= 3 && has(p, 'pick')) c--; if (p.wear >= 3) c += 2; return Math.max(1, c + extra(S, p)); };
  const brushCost = (S, p, t) => { const s = SOIL[top(t)]; return Math.max(1, s.h + (s.frost && isNight(S, p.t) ? 1 : 0) + (has(p, 'brush') ? 1 : 2) + extra(S, p)); };
  const valueOf = f => (f.c === 'relic' ? (f.cond === 2 ? 5 : 2) : f.cond === 2 ? f.v : Math.floor(f.v / 2));

  // what p could do now: [{ k, cost, … }]; walks are not listed (any tile: walkCost)
  function options(S, pi) {
    const p = S.P[pi], t = S.site.T[p.at], left = S.site.season - p.t, out = [];
    const add = (k, cost, o) => { if (cost <= left) out.push(Object.assign({ k, cost }, o || {})); };
    if (diggable(t) && !t.fl) { add('dig', digCost(S, p, t)); add('brush', brushCost(S, p, t)); }
    if (!t.blk && !t.camp && t.L.length && nbrs(S, p.at, false).concat([p.at]).some(j => diggable(S.site.T[j]) && !S.site.T[j].snd)) add('sound', 2 + extra(S, p));
    if (t.x >= 2 && !t.sh && t.x < t.L.length) add('shore', (has(p, 'props') ? 1 : 2) + extra(S, p));
    if (t.fl) add('pump', (has(p, 'pump') ? 1 : 2) + extra(S, p));
    if (p.wear > 0) add('repair', t.camp ? 1 : 2);
    if (t.stele && t.read.indexOf(pi) < 0) add('read', 2 + extra(S, p));
    if (t.camp) p.bag.forEach((f, i) => { if (f.c !== 'relic') { add('sell', 1, { i, back: valueOf(f) }); if (S.site.stall && f.c !== S.site.stall.c) add('trade', 1, { i }); } });
    if (has(p, 'key') && !p.wound && p.t >= 3) out.push({ k: 'wind', cost: -3 });
    add('wait', 1);
    out.push({ k: 'pack', cost: left });
    return out;
  }
  // the hours an action costs (a walk: { k: 'walk', to })
  function costOf(S, pi, a) {
    const p = S.P[pi];
    if (a.k === 'walk') { const W = walks(S, p); return W.cost[a.to] >= 1e9 ? -1 : W.cost[a.to]; }
    const o = options(S, pi).find(x => x.k === a.k && (x.i == null || x.i === a.i));
    return o ? (a.k === 'sell' ? 1 - o.back : o.cost) : -1;
  }
  const legal = (S, pi, a) => { if (S.over || pi !== current(S) || !a) return false; if (a.k === 'walk') { const c = costOf(S, pi, a); return a.to !== S.P[pi].at && c > 0 && c <= S.site.season - S.P[pi].t; } return costOf(S, pi, a) > -1e9 && options(S, pi).some(x => x.k === a.k && (x.i == null || x.i === a.i)); };

  // Play a: → what happened, for the pictures: [{ k, … }]
  function act(S, a) {
    const pi = current(S), fx = [];
    if (pi < 0 || !legal(S, pi, a)) return null;
    const p = S.P[pi], site = S.site, t = site.T[p.at], t0 = p.t;
    let cost = costOf(S, pi, a);
    const lift = (how) => {
      const soil = top(t), f = t.f && t.f.d === t.x ? t.f : null;
      if (SOIL[soil].void) t.vd = 1;
      t.x++;
      fx.push({ k: 'layer', at: p.at, soil, how });
      if (f) {
        f.cond = how === 'brush' ? 2 : 1;
        if (how !== 'brush') p.st.chip++;
        if (how === 'brush') { p.notes++; p.st.whole++; }
        t.f = null; t.got = f.c; p.bag.push(f);
        if (f.c === 'relic') S.lifted++;
        fx.push({ k: 'find', at: p.at, f, p: pi });
      }
      if (SOIL[soil].h >= 2 && how === 'dig' && !(SOIL[soil].h >= 3 && has(p, 'pick'))) { p.wear++; if (p.wear === 3) fx.push({ k: 'broke', p: pi }); }
    };
    switch (a.k) {
      case 'walk': { const W = walks(S, p); fx.push({ k: 'walk', p: pi, path: pathTo(W, a.to) }); p.at = a.to; break; }
      case 'dig': p.st.dig++; lift('dig'); break;
      case 'brush': p.st.brush++; lift('brush'); break;
      case 'sound': p.st.sound++; nbrs(S, p.at, has(p, 'rod')).concat([p.at]).forEach(j => { if (diggable(site.T[j])) site.T[j].snd = 1; }); fx.push({ k: 'sound', at: p.at }); break;
      case 'shore': t.sh = 1; p.st.shore++; fx.push({ k: 'shore', at: p.at }); break;
      case 'pump': t.fl = 0; fx.push({ k: 'pump', at: p.at }); break;
      case 'repair': p.wear = 0; fx.push({ k: 'repair', p: pi }); break;
      case 'read': {
        const first = !t.read.length; t.read.push(pi); p.notes += first ? 3 : 1;
        const x0 = p.at % site.w, y0 = (p.at / site.w) | 0;
        site.T.forEach((u, j) => { if ((j % site.w === x0 || ((j / site.w) | 0) === y0) && diggable(u)) u.snd = 1; });
        fx.push({ k: 'read', at: p.at, first }); break;
      }
      case 'sell': { const f = p.bag.splice(a.i, 1)[0]; p.st.sold++; fx.push({ k: 'sell', p: pi, f, back: valueOf(f) }); break; }
      case 'trade': { const f = p.bag.splice(a.i, 1)[0], g = site.stall; g.cond = 2; p.bag.push(g); site.stall = Object.assign({}, f); fx.push({ k: 'trade', p: pi, f, g }); break; }
      case 'wind': p.wound = 1; fx.push({ k: 'wind', p: pi }); break;
      case 'pack': fx.push({ k: 'pack', p: pi }); break;
    }
    p.t = Math.max(0, t0 + cost);
    if (a.k === 'pack') { p.done = 1; p.packed = 1; }
    p.q = ++S.seq;
    // what lies on the track between where p was and where p is now
    if (p.t > t0) site.ev.forEach((e, k) => { if (S.fired[k] < 0 && e.at > t0 && e.at <= p.t) { S.fired[k] = pi; fire(S, e, pi, fx); } });
    if (p.t >= site.season) p.done = 1;
    S.turn++; S.log.push(a.k === 'walk' ? { k: 'walk', to: a.to } : a.i != null ? { k: a.k, i: a.i } : { k: a.k });
    if (S.lifted >= site.parts) { S.over = true; S.why = 'relic'; }
    else if (S.P.every(q => q.done)) { S.over = true; S.why = 'season'; }
    if (S.over) fx.push({ k: 'over', why: S.why });
    return fx;
  }
  function fire(S, e, pi, fx) {
    const site = S.site, p = S.P[pi], hit = [];
    switch (e.k) {
      case 'night':                                   // deep pits without props cave in by a layer
        site.T.forEach((t, j) => { if (t.x >= 3 && t.x < t.L.length && (!t.sh || t.vd)) { t.x--; t.L[t.x] = 'rubble'; t.vd = 0; hit.push(j); } }); break;
      case 'rain': site.T.forEach((t, j) => { if (t.x >= 2) { t.fl = 1; hit.push(j); } }); p.t = Math.min(site.season, p.t + 1); break;
      case 'brine': site.T.forEach((t, j) => { if (t.x >= 2 && !t.sh) { t.fl = 1; hit.push(j); } }); p.t = Math.min(site.season, p.t + 1); break;
      case 'thaw': site.T.forEach((t, j) => { if (diggable(t) && top(t) === 'ice') { t.L[t.x] = 'mud'; hit.push(j); if (t.x >= 1) t.fl = 1; } }); break;
      case 'hi': site.T.forEach((t, j) => { if (t.low) { t.fl = 1; hit.push(j); } }); if (site.T[p.at].low) p.t = Math.min(site.season, p.t + 1); break;
      case 'lo': site.T.forEach((t, j) => { if (t.low) { t.fl = 0; hit.push(j); } }); break;
      case 'train': if (!has(p, e.arg)) p.kit.push(e.arg); else p.notes += 2; site.stall = { id: 's' + S.turn, c: CATS[(S.turn + e.at) % 5], v: 2, d: 0, cond: 2 }; break;
      case 'robbers': {
        if (site.T[p.at].camp) break;
        let k = -1; p.bag.forEach((f, i) => { if (f.c !== 'relic' && (k < 0 || valueOf(f) < valueOf(p.bag[k]))) k = i; });
        if (k >= 0) { const f = p.bag.splice(k, 1)[0]; e.took = f; }
        break;
      }
    }
    fx.push({ k: 'event', e, p: pi, hit });
  }

  // =========================================================================
  // Points
  // =========================================================================
  function sets(bag) {
    const c = CATS.map(k => bag.filter(f => f.c === k).length);
    let k = 0; while (c.reduce((s, x) => s + Math.min(x, k + 1), 0) >= 3 * (k + 1)) k++;
    return k;
  }
  function score(S, pi) {
    const p = S.P[pi], minors = p.bag.filter(f => f.c !== 'relic'), parts = p.bag.filter(f => f.c === 'relic');
    const most = S.P.map(q => q.bag.filter(f => f.c === 'relic').length), mine = most[pi], top2 = Math.max.apply(null, most);
    const o = {
      finds: minors.reduce((s, f) => s + valueOf(f), 0),
      relic: parts.reduce((s, f) => s + valueOf(f), 0),
      credit: mine > 0 && mine === top2 && most.filter(x => x === top2).length === 1 ? 3 : 0,
      sets: sets(minors) * 3,
      notes: p.notes,
      time: Math.floor((S.site.season - p.t) / 3),
      debt: p.wound ? -2 : 0
    };
    o.total = o.finds + o.relic + o.credit + o.sets + o.notes + o.time + o.debt;
    return o;
  }
  // the winner(s): highest total; a tie goes to the one with fewer hours spent
  function ranking(S) { return S.P.map((p, i) => ({ i, s: score(S, i).total, t: p.t })).sort((a, b) => b.s - a.s || a.t - b.t).map(x => x.i); }

  // the second star of an expedition: { k, n }
  function goalMet(S, goal, pi) {
    const p = S.P[pi], parts = p.bag.filter(f => f.c === 'relic'), n = goal.n || 1, sc = score(S, pi).total;
    const rest = S.P.map((q, j) => (j === pi ? -1e9 : score(S, j).total));
    switch (goal.k) {
      case 'brush': return p.st.whole >= n;
      case 'read': return S.site.T.every(t => !t.stele || t.read.indexOf(pi) >= 0);
      case 'parts': return parts.length >= n;
      case 'sell': return p.st.sold >= n;
      case 'shore': return p.st.shore >= n;
      case 'intact': return parts.length > 0 && parts.every(f => f.cond === 2);
      case 'notes': return p.notes >= n;
      case 'sets': return sets(p.bag.filter(f => f.c !== 'relic')) >= n;
      case 'nochip': return p.bag.length > 0 && p.st.chip === 0;
      case 'relic': return S.why === 'relic';
      case 'margin': return sc - Math.max.apply(null, rest) >= n;
      case 'time': return S.site.season - p.t >= n;
    }
    return false;
  }
  // stars for the player in seat pi: a win, the goal, and a clear win (5 points; 5 more than a margin goal)
  function starsOf(S, goal, pi) {
    if (ranking(S)[0] !== pi) return 0;
    const sc = score(S, pi).total, rest = Math.max.apply(null, S.P.map((q, j) => (j === pi ? -1e9 : score(S, j).total)));
    return 1 + (goal && goalMet(S, goal, pi) ? 1 : 0) + (sc - rest >= (goal && goal.k === 'margin' ? goal.n + 5 : 5) ? 1 : 0);
  }

  // =========================================================================
  // The robots. They know only what is on the table: stains, numbers, soundings.
  // =========================================================================
  // play styles: brush (0 never … 1 always), weights for relic parts, small finds, soundings, steles, notes, following, others' pits, selling
  const CHARS = {
    prue: { brush: 1, sound: 1.2, kit: ['brush'] },
    dobbs: { brush: 0, sound: 0.4, pace: 1.25, kit: ['pick'] },
    teodor: { brush: 0.5, minor: 1.35, relic: 0.8, sell: 1, kit: ['mule'] },
    mina: { brush: 0.5, follow: 1.5 },
    kroo: { brush: 0.7, stele: 2.2, sound: 1.3 },
    sisters: { brush: 0.6, sound: 2.2, kit: ['rod'] },
    hob: { brush: 0.15, pits: 1.5, stain: 1.25 },
    pike: { brush: 0.8, relic: 1.8, minor: 0.55, kit: ['props'] },
    nye: { brush: 0.5, kit: ['lantern'] },
    stranger: { brush: 0.6, follow: 1.2 },
    plain: { brush: 0.5 }
  };
  // what is known of each tile: p = chance it still holds a find, ps = chance it is in the top layer, known = the depth is known
  function beliefs(S, lvl) {
    const site = S.site, T = site.T, n = T.length, p = new Array(n).fill(0), ps = new Array(n).fill(0), fixed = new Array(n).fill(false);
    const roots = T.some(t => t.root >= 0) || site.region === 'tide' || site.region === 'under' || site.region === 'camp';
    let known = 0, unknown = 0;
    T.forEach((t, i) => {
      if (!diggable(t)) { fixed[i] = true; return; }
      if (t.snd) { fixed[i] = true; p[i] = t.f ? 1 : 0; ps[i] = t.f && t.f.d === t.x ? 1 : 0; known += p[i]; return; }
      if (stained(t)) { p[i] = roots ? 0.72 : 1; ps[i] = p[i]; if (!roots) { fixed[i] = true; known++; } return; }
      unknown++;
    });
    const left = site.finds - S.P.reduce((s, q) => s + q.bag.length, 0) - (S.robbed || 0);
    const prior = K.clamp((left - known) / Math.max(1, unknown), 0.02, 0.95);
    T.forEach((t, i) => { if (!fixed[i] && !stained(t)) p[i] = prior; });
    if (lvl >= 1) {
      const cons = [];
      T.forEach((t, i) => { if (opened(t) && !t.blk) cons.push([count(S, i), nbrs(S, i, true)]); });
      for (let round = 0; round < (lvl >= 2 ? 6 : 2); round++) {
        cons.forEach(c => {
          let fixedSum = 0, free = 0; c[1].forEach(j => { if (fixed[j]) fixedSum += p[j]; else free += p[j]; });
          const want = c[0] - fixedSum, adj = c[1].filter(j => !fixed[j]);
          if (!adj.length) return;
          if (want <= 0.001) { adj.forEach(j => { p[j] = 0; ps[j] = 0; fixed[j] = lvl >= 2; }); return; }
          if (want >= adj.length - 0.001) { adj.forEach(j => { p[j] = 1; if (stained(T[j])) ps[j] = 1; }); return; }
          const k = want / Math.max(0.001, free);
          adj.forEach(j => { p[j] = K.clamp(p[j] * (lvl >= 2 ? k : (1 + k) / 2), 0, 1); if (stained(T[j])) ps[j] = p[j]; });
        });
      }
    }
    return { p, ps };
  }
  // the robot's choice for the player whose turn it is
  function think(S, opt) {
    const pi = current(S); if (pi < 0) return null;
    const p = S.P[pi], site = S.site, T = site.T, lvl = p.lvl, ch = Object.assign({}, CHARS.plain, CHARS[p.char] || {}, p.style || {});
    const r = K.rng('bt-ai:' + (opt && opt.seed || '') + ':' + S.turn + ':' + pi), noise = [0.6, 0.4, 0.03][lvl];
    const B = beliefs(S, lvl), W = walks(S, p), left = site.season - p.t;
    const partsLeft = site.parts - S.lifted, buried = Math.max(1, site.finds - S.P.reduce((s, q) => s + q.bag.length, 0));
    const fr = partsLeft / buried, mineParts = p.bag.filter(f => f.c === 'relic').length;
    const relicV = (5 + (lvl >= 1 ? 2 : 0) + (mineParts >= 1 ? 1 : 0)) * (ch.relic || 1), minorV = 2.1 * (ch.minor || 1);
    const V = d => (d >= 2 ? fr * 1.4 : fr * 0.6) * relicV + (1 - Math.min(1, d >= 2 ? fr * 1.4 : fr * 0.6)) * minorV;
    const hourV = 1 / 3;                                // what an hour left over is worth at the end
    const others = S.P.map((q, j) => j).filter(j => j !== pi && !S.P[j].done);
    const leader = (() => { let b = -1, bs = -1; S.P.forEach((q, j) => { if (j === pi) return; const s = q.bag.length * 2 + q.notes; if (s > bs || (q.kind === 'human' && s === bs)) { bs = s; b = j; } }); return b; })();
    const crossing = (hours) => {                       // what the track does to me if I spend these hours
      let v = 0, at = p.t, to = p.t + hours;
      site.ev.forEach((e, k) => {
        if (S.fired[k] >= 0 || e.at <= at || e.at > to || lvl === 0) return;
        if (e.k === 'robbers') { const m = p.bag.filter(f => f.c !== 'relic').map(valueOf).sort((a, b) => a - b); if (m.length && !T[p.at].camp) v -= m[0]; }
        if (e.k === 'train') v += has(p, e.arg) ? 2 : 2.2;
        if (e.k === 'rain' || e.k === 'brine') v -= 0.4;
      });
      return v;
    };
    const plans = [];
    const plan = (to, step, gain, hours) => {
      if (hours <= 0) return;
      const walk = to === p.at ? 0 : W.cost[to]; const all = walk + hours;
      if (walk >= 1e9 || all > left) return;
      let g = gain + crossing(to === p.at ? (step.cost || hours) : walk);
      // somebody who goes before me is closer to it
      if (lvl >= 2 && walk > 0 && stained(T[to])) others.forEach(j => { const q = S.P[j]; if (q.t + Math.abs((q.at % site.w) - (to % site.w)) + Math.abs(((q.at / site.w) | 0) - ((to / site.w) | 0)) < p.t + walk) g *= 0.6; });
      if (ch.follow && leader >= 0) { const q = S.P[leader]; if (Math.abs((q.at % site.w) - (to % site.w)) + Math.abs(((q.at / site.w) | 0) - ((to / site.w) | 0)) <= 2) g *= ch.follow; }
      let rate = g / all; rate *= 1 + noise * (r() - 0.5) * 2;
      plans.push({ a: to === p.at ? step : { k: 'walk', to }, rate, to });
    };
    const opts = options(S, pi), here = k => opts.find(o => o.k === k);
    // the ground: each tile worth working
    T.forEach((t, i) => {
      if (!diggable(t) || B.p[i] < 0.04) return;
      const dc = digCost(S, p, t), bc = brushCost(S, p, t), pump = t.fl ? (has(p, 'pump') ? 1 : 2) : 0, rest = t.L.length - t.x;
      let mult = 1; if (ch.pits && t.x > 0) mult *= ch.pits; if (ch.stain && stained(t)) mult *= ch.stain;
      const step = t.fl ? { k: 'pump', cost: pump } : null;
      if (B.ps[i] > 0.05) {
        const v = V(t.f && t.snd ? t.f.d : t.x) * mult, gBrush = B.ps[i] * (v + 1), gDig = B.ps[i] * v * 0.42;
        const wantBrush = lvl === 0 ? r() < ch.brush * 0.8 : ch.brush >= 1 ? true : ch.brush <= 0 ? false : gBrush / (bc + pump) * (1 + (ch.brush - 0.5) * 0.8) > gDig / (dc + pump);
        plan(i, step || { k: wantBrush ? 'brush' : 'dig', cost: wantBrush ? bc : dc }, wantBrush ? gBrush : gDig, (wantBrush ? bc : dc) + pump);
      } else {
        // dig down to it: the layers above it, then brush; an empty tile shows itself after a layer or two (or by the numbers)
        const d = t.snd && t.f ? t.f.d : t.x + Math.max(1, (rest - 1) / 2), layers = Math.max(1, d - t.x), v = V(d) * mult, q = B.p[i];
        const hours = pump + (lvl === 0 ? dc + bc * 0.5 : q * (layers * dc + bc * 0.7) + (1 - q) * Math.min(rest, TUNE.empty) * dc);
        const gain = q * v + (t.x === 0 && lvl >= 1 ? TUNE.open * nbrs(S, i, true).filter(j => diggable(T[j]) && !T[j].snd && !opened(T[j])).length : 0);
        plan(i, step || { k: 'dig', cost: dc }, gain, hours * (ch.pace ? 1 / ch.pace : 1));
      }
    });
    // soundings, steles, camp
    if (lvl >= 1 || r() < 0.3) T.forEach((t, i) => {
      if (t.blk || t.camp || !t.L.length) return;
      const zone = nbrs(S, i, has(p, 'rod')).concat([i]).filter(j => diggable(T[j]) && !T[j].snd);
      if (!zone.length) return;
      const info = zone.reduce((s, j) => s + B.p[j] * (1 - B.p[j]) * V(2), 0) * TUNE.sound * (ch.sound || 1);
      plan(i, { k: 'sound', cost: 2 + extra(S, p) }, info, 2 + extra(S, p) + 1.2);
    });
    T.forEach((t, i) => {
      if (!t.stele || t.read.indexOf(pi) >= 0) return;
      const x0 = i % site.w, y0 = (i / site.w) | 0, line = T.map((u, j) => j).filter(j => (j % site.w === x0 || ((j / site.w) | 0) === y0) && diggable(T[j]) && !T[j].snd);
      const gain = ((t.read.length ? 1 : 3) * (ch.stele || 1)) + line.reduce((s, j) => s + B.p[j] * (1 - B.p[j]) * V(2), 0) * 0.5;
      plan(i, { k: 'read', cost: 2 }, gain, 2 + extra(S, p));
    });
    // selling buys hours back: worth it when the hours earn more than the find
    if (p.bag.some(f => f.c !== 'relic')) {
      const best = p.bag.map((f, i) => ({ f, i })).filter(x => x.f.c !== 'relic').sort((a, b) => valueOf(a.f) - valueOf(b.f))[0];
      const setLoss = sets(p.bag.filter(f => f.c !== 'relic')) > sets(p.bag.filter((f, i) => f.c !== 'relic' && i !== best.i)) ? 3 : 0;
      const gain = valueOf(best.f) * 0.75 * (ch.sell ? 1.6 : 1) - valueOf(best.f) - setLoss;
      if (left < 14 || ch.sell) plan(site.camp, { k: 'sell', i: best.i, cost: 1 }, gain + valueOf(best.f) * 0.75, 1);
      if (ch.sell && site.stall && T[p.at].camp) {
        const mine = p.bag.filter(f => f.c !== 'relic'), k = mine.findIndex(f => f.c !== site.stall.c && mine.filter(g => g.c === f.c).length > 1);
        if (k >= 0) { const i = p.bag.indexOf(mine[k]); const after = mine.filter((f, j) => j !== k).concat([site.stall]); if (sets(after) > sets(mine)) plan(p.at, { k: 'trade', i, cost: 1 }, 3.2, 1); }
      }
    }
    // here: shore before night, pump, mend the spade
    const th = T[p.at];
    if (here('shore')) { const nf = site.nights.find(n => n[0] > p.t); if (nf && nf[0] - p.t <= 5 && th.x >= 2 && B.p[p.at] > 0.25 && lvl >= 1 && ch.brush > 0) plan(p.at, { k: 'shore' }, 2.2 * B.p[p.at] * (ch.relic || 1), here('shore').cost); }
    if (here('repair') && p.wear >= 3) plan(p.at, { k: 'repair' }, 2.4, here('repair').cost);
    if (here('wind') && left < 12) plans.push({ a: { k: 'wind' }, rate: 0.5 });
    plans.sort((a, b) => b.rate - a.rate);
    const floor = lvl === 0 ? 0.16 : hourV * TUNE.floor;
    for (const b of plans) {
      if (b.rate < floor && !(lvl === 0 && left > 6)) break;
      const a = b.a;
      if (a.k === 'walk') return { k: 'walk', to: a.to };
      if (options(S, pi).some(o => o.k === a.k && (a.i == null || o.i === a.i))) return a.i != null ? { k: a.k, i: a.i } : { k: a.k };
    }
    return { k: 'pack' };
  }
  const TUNE = { empty: 2, open: 0.15, sound: 0.3, floor: 0.9 };
  // a whole game between robots (for tests and for setting par) → the final state
  function playOut(S, o) {
    for (let guard = 0; guard < 2000 && !S.over; guard++) {
      const pi = current(S); if (pi < 0) break;
      const a = (o && o.brain && o.brain(S, pi)) || think(S, o);
      if (!act(S, a)) { if (!act(S, { k: 'wait' })) act(S, { k: 'pack' }); }
    }
    return S;
  }
  // a saved game: its setup and what was done
  function replay(setup, log) {
    const S = newGame(setup);
    (log || []).forEach(a => { if (!S.over) { if (!act(S, a)) act(S, current(S) >= 0 && costOf(S, current(S), { k: 'wait' }) > 0 ? { k: 'wait' } : { k: 'pack' }); } });
    return S;
  }

  // =========================================================================
  // Setups: an expedition of the campaign, a free game, the daily dig
  // =========================================================================
  const LVL = { relaxed: 0, normal: 1, hard: 2 };
  // exp: an entry of the story's list; you: { name, kit }; level: 0 … 2
  function expSetup(exp, you, level) {
    const site = Object.assign({ seed: exp.id, salt: exp.salt || 0 }, exp.site);
    const seats = [{ kind: 'human', name: (you && you.name) || 'You', kit: (you && you.kit) || [], char: 'you' }];
    (exp.riv || []).forEach(c => seats.push({ kind: 'ai', char: c, lvl: K.clamp(level + (exp.boss && c === exp.boss ? 1 : 0) - (exp.easy ? 1 : 0), 0, 2), kit: (CHARS[c] && CHARS[c].kit) || [], name: c }));
    if (exp.first === 'them') seats.push(seats.shift());
    return { site, seats, exp: exp.id };
  }
  function freeSetup(o) {
    const sizes = { s: [6, 6, 8, 2, 34], m: [7, 8, 12, 3, 44], l: [8, 10, 17, 4, 56] }, z = sizes[o.size] || sizes.m, reg = REGION[o.region] ? o.region : 'quarry';
    const site = { seed: String(o.seed || 'free'), region: reg, w: z[0], h: z[1], dep: [2, o.size === 'l' ? 5 : 4], minors: z[2], parts: z[3], season: z[4], steles: o.size === 's' ? 1 : 2,
      blocks: reg === 'quarry' || reg === 'mine' ? 2 : 0, lows: reg === 'tide' ? Math.round(z[0] * z[1] * 0.3) : 0, roots: reg === 'tide' || reg === 'under' || reg === 'camp' ? 3 : 0, lamps: reg === 'mine' ? 3 : 0, robbers: o.events === false ? 0 : 1, rain: o.events === false ? 0 : 1 };
    if (o.events === false) site.events = [];
    return { site, seats: o.seats, free: true };
  }
  function dailySetup(day) {
    const r = K.rng('bt-daily:' + day), reg = REGIONS[r.int(REGIONS.length)], riv = r.shuffle(Object.keys(CHARS).filter(c => c !== 'plain' && c !== 'stranger')).slice(0, 2);
    const s = freeSetup({ seed: 'daily:' + day, region: reg, size: 'm', seats: [] });
    s.seats = [{ kind: 'human', name: 'You', char: 'you', kit: [] }].concat(riv.map(c => ({ kind: 'ai', char: c, lvl: 1, kit: CHARS[c].kit || [], name: c })));
    s.daily = day;
    return s;
  }

  // =========================================================================
  // What is kept on all devices
  // =========================================================================
  const EMPTY = () => ({ ex: {}, best: {}, cab: {}, kit: [], pick: [], end: {}, seen: {}, d: {}, st: { games: 0, wins: 0, brush: 0, dig: 0 } });
  function clean(raw) {
    const o = EMPTY(); raw = raw && typeof raw === 'object' ? raw : {};
    const okId = k => /^[a-z0-9_-]{1,40}$/i.test(k);
    if (raw.ex && typeof raw.ex === 'object') Object.keys(raw.ex).forEach(k => { if (okId(k)) o.ex[k] = K.clamp(raw.ex[k] | 0, 0, 3); });
    if (raw.best && typeof raw.best === 'object') Object.keys(raw.best).forEach(k => { const v = +raw.best[k]; if (okId(k) && isFinite(v)) o.best[k] = Math.round(K.clamp(v, -99, 999)); });
    if (raw.cab && typeof raw.cab === 'object') Object.keys(raw.cab).forEach(k => { if (okId(k) && raw.cab[k]) o.cab[k] = K.clamp(raw.cab[k] | 0, 1, 9999); });
    if (Array.isArray(raw.kit)) o.kit = raw.kit.filter(k => KIT[k]).filter((k, i, a) => a.indexOf(k) === i);
    if (Array.isArray(raw.pick)) o.pick = raw.pick.filter(k => o.kit.indexOf(k) >= 0).slice(0, 3);
    if (raw.end && typeof raw.end === 'object') Object.keys(raw.end).forEach(k => { if (okId(k) && raw.end[k]) o.end[k] = 1; });
    if (raw.seen && typeof raw.seen === 'object') Object.keys(raw.seen).forEach(k => { if (okId(k) && raw.seen[k]) o.seen[k] = 1; });
    if (raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(k => { const v = +raw.d[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && isFinite(v)) o.d[k] = Math.round(K.clamp(v, -99, 999)); });
    if (raw.st && typeof raw.st === 'object') Object.keys(o.st).forEach(k => { o.st[k] = Math.max(0, raw.st[k] | 0); });
    return o;
  }
  function merge(a, b) {
    const o = EMPTY();
    ['ex', 'cab'].forEach(f => [a, b].forEach(x => Object.keys(x[f]).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, x[f][k]); })));
    ['best', 'd'].forEach(f => [a, b].forEach(x => Object.keys(x[f]).forEach(k => { o[f][k] = o[f][k] == null ? x[f][k] : Math.max(o[f][k], x[f][k]); })));
    ['end', 'seen'].forEach(f => [a, b].forEach(x => Object.keys(x[f]).forEach(k => { o[f][k] = 1; })));
    o.kit = Object.keys(KIT).filter(k => a.kit.indexOf(k) >= 0 || b.kit.indexOf(k) >= 0);
    o.pick = (a.pick.length >= b.pick.length ? a.pick : b.pick).slice();
    Object.keys(o.st).forEach(k => { o.st[k] = Math.max(a.st[k] || 0, b.st[k] || 0); });
    return o;
  }

  const Game = { goalMet, starsOf, TUNE, SOIL, REGION, REGIONS, CATS, KIT, SUPPLY, CHARS, LVL, makeSite, newGame, current, queue, options, costOf, legal, act, walks, pathTo, score, ranking, sets, beliefs, think, playOut, replay, expSetup, freeSetup, dailySetup, clean, merge, stained, count, opened, diggable, top, isNight, valueOf, digCost, brushCost, extra };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
