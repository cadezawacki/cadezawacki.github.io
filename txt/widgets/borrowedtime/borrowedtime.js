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
      case 'sell': { const f = p.bag.splice(a.i, 1)[0]; p.st.sold++; S.gone = (S.gone || 0) + 1; fx.push({ k: 'sell', p: pi, f, back: valueOf(f) }); break; }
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
        if (k >= 0) { const f = p.bag.splice(k, 1)[0]; e.took = f; S.gone = (S.gone || 0) + 1; }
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
    const left = site.finds - S.P.reduce((s, q) => s + q.bag.length, 0) - (S.gone || 0);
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
    const partsLeft = site.parts - S.lifted, buried = Math.max(1, site.finds - S.P.reduce((s, q) => s + q.bag.length, 0) - (S.gone || 0));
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

  // =========================================================================
  // Drawing: the table, the linen map, wooden pieces, earth, finds and relics. All in code.
  // =========================================================================
  const INK = '#463624', LINEN = '#e8dec7', LINEN2 = '#dcd0b3', NIGHT = '#39426a', TABLE = '#5b3b25';
  const PAINT = ['#c2533a', '#3a69a6', '#cf9a2a', '#3e8a67'], SHAPES = ['disc', 'square', 'hex', 'tri'];
  const PAL = {
    bronze: ['#b47c3f', '#6b4520', '#e6b77c', '#5f9a82'], gold: ['#d6ae47', '#87661a', '#f7df8f', '#b8862c'], silver: ['#c2c6cc', '#757a83', '#f2f4f6', '#9aa1aa'],
    jade: ['#5d9d7f', '#2d5d49', '#a8d8bf', '#3f7d63'], bone: ['#e3d7bd', '#9d8e72', '#fbf5e5', '#c2b394'], clay: ['#b86b43', '#70381d', '#e5a17a', '#94502e'],
    salt: ['#ebe7de', '#aea594', '#ffffff', '#cfc7b8'], iron: ['#75706b', '#3a3734', '#a8a39c', '#57524d'], glass: ['#7db398', '#3b6b56', '#d2ecde', '#5a937a']
  };
  const TAU = Math.PI * 2;
  // a steady wobble for hand-drawn edges (the same on every device and every frame)
  const wob = (k, i) => { const r = K.rng('w' + k + ':' + i); return r() - 0.5; };

  function pathPoly(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
  // the shape of a player's piece, around 0,0 with radius r
  function shapePath(g, shape, r) {
    g.beginPath();
    if (shape === 'square') K.rr(g, -r * 0.86, -r * 0.86, r * 1.72, r * 1.72, r * 0.28);
    else if (shape === 'hex') { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; k ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
    else if (shape === 'tri') { g.moveTo(0, -r * 1.05); g.lineTo(r * 1.02, r * 0.78); g.lineTo(-r * 1.02, r * 0.78); g.closePath(); }
    else g.arc(0, 0, r, 0, TAU);
  }
  // a wooden marker (a disc of painted wood, seen from above, with its edge)
  function marker(g, x, y, r, k, letter, o) {
    o = o || {};
    const col = PAINT[k % 4], shape = SHAPES[k % 4];
    g.save(); g.translate(x, y);
    if (o.ghost) {
      g.setLineDash([3, 3]); g.lineWidth = 2; g.strokeStyle = col; shapePath(g, shape, r); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 0.28; g.fillStyle = col; g.fill(); g.restore(); return;
    }
    g.fillStyle = 'rgba(0,0,0,.32)'; g.save(); g.translate(1.2, r * 0.32); shapePath(g, shape, r); g.fill(); g.restore();
    g.save(); g.translate(0, r * 0.16); shapePath(g, shape, r); g.fillStyle = K.mix(col, '#000000', 0.38); g.fill(); g.restore();
    shapePath(g, shape, r); g.fillStyle = col; g.fill();
    // wood grain
    g.save(); shapePath(g, shape, r); g.clip(); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-r, i * r * 0.3 + wob(k, i) * 2); g.bezierCurveTo(-r * 0.3, i * r * 0.3 + 3, r * 0.3, i * r * 0.3 - 3, r, i * r * 0.3); g.stroke(); }
    const sh = g.createLinearGradient(0, -r, 0, r); sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = sh; g.fillRect(-r, -r, 2 * r, 2 * r);
    g.restore();
    if (o.ring) { g.lineWidth = 2.5; g.strokeStyle = o.ring; shapePath(g, shape, r + 3); g.stroke(); }
    if (letter && r >= 7) { g.fillStyle = '#fff8ea'; g.font = '700 ' + Math.max(12, Math.round(r * (letter.length > 1 ? 0.82 : 1.05))) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 0, shape === 'tri' ? r * 0.18 : 1); }
    g.restore();
  }
  // a standing wooden explorer: base, body, head and a wide hat
  function pawn(g, x, y, s, k, o) {
    o = o || {};
    const col = PAINT[k % 4], dk = K.mix(col, '#000000', 0.4), lt = K.mix(col, '#ffffff', 0.25);
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(s * 0.05, s * 0.06, s * 0.42, s * 0.15, 0, 0, TAU); g.fill();
    g.fillStyle = dk; g.beginPath(); g.ellipse(0, 0, s * 0.36, s * 0.13, 0, 0, TAU); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(0, -s * 0.04, s * 0.36, s * 0.13, 0, 0, TAU); g.fill();
    const bg = g.createLinearGradient(-s * 0.25, 0, s * 0.25, 0); bg.addColorStop(0, lt); bg.addColorStop(0.55, col); bg.addColorStop(1, dk);
    g.fillStyle = bg; g.beginPath(); g.moveTo(-s * 0.24, -s * 0.05); g.quadraticCurveTo(-s * 0.18, -s * 0.5, -s * 0.11, -s * 0.62); g.lineTo(s * 0.11, -s * 0.62); g.quadraticCurveTo(s * 0.18, -s * 0.5, s * 0.24, -s * 0.05); g.closePath(); g.fill();
    const hg = g.createRadialGradient(-s * 0.06, -s * 0.8, s * 0.02, 0, -s * 0.74, s * 0.18); hg.addColorStop(0, lt); hg.addColorStop(1, dk);
    g.fillStyle = hg; g.beginPath(); g.arc(0, -s * 0.74, s * 0.15, 0, TAU); g.fill();
    g.fillStyle = dk; g.beginPath(); g.ellipse(0, -s * 0.84, s * 0.27, s * 0.07, 0, 0, TAU); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(0, -s * 0.88, s * 0.14, s * 0.09, 0, Math.PI, TAU); g.fill();
    if (o.ring) { g.strokeStyle = o.ring; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -s * 0.02, s * 0.44, s * 0.17, 0, 0, TAU); g.stroke(); }
    g.restore();
  }
  // specks of a soil, seeded by the tile
  function speckle(g, x, y, w, h, soil, seed, n) {
    const r = K.rng('sp' + seed + soil), c = SOIL[soil].c;
    for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? K.mix(c, '#000000', 0.25 + r() * 0.2) : K.mix(c, '#ffffff', 0.18 + r() * 0.2); const s = 0.6 + r() * 1.5; g.fillRect(x + r() * w, y + r() * h, s, s); }
  }
  // a find's own picture, centered on x,y, about s across
  function drawFind(g, f, x, y, s, story) {
    g.save(); g.translate(x, y);
    const u = s / 2;
    if (f.c === 'relic') { const ex = f.exp && story ? story.exps.find(e => e.id === f.exp) : null, R = ex ? ex.relic : { draw: 'mask', pal: 'bronze' }; drawRelic(g, R.draw, R.pal, 0, 0, u * 0.95, [f.part], f.parts || 3, true); }
    else if (f.tool) drawTool(g, f.tool, u);
    else {
      const tone = { pot: '#b0623d', met: '#8d8a80', bone: '#e6dcc3', bead: '#3d6f9a', mark: '#9a8e76' }[f.c];
      g.lineJoin = 'round'; g.lineWidth = Math.max(1, u * 0.08); g.strokeStyle = 'rgba(40,25,10,.75)';
      if (f.c === 'pot') { pathPoly(g, [[-u * 0.8, -u * 0.35], [-u * 0.1, -u * 0.75], [u * 0.75, -u * 0.5], [u * 0.55, u * 0.3], [u * 0.1, u * 0.7], [-u * 0.65, u * 0.45]]); g.fillStyle = tone; g.fill(); g.stroke(); g.strokeStyle = '#2b1a10'; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(-u * 0.55 + i * u * 0.35, -u * 0.2); g.lineTo(-u * 0.38 + i * u * 0.35, u * 0.05); g.lineTo(-u * 0.2 + i * u * 0.35, -u * 0.2); } g.stroke(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-u * 0.6, -u * 0.5, u * 1.1, u * 0.12); }
      else if (f.c === 'met') { g.fillStyle = '#9a7a45'; g.beginPath(); g.arc(0, 0, u * 0.7, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(40,25,10,.55)'; g.beginPath(); g.arc(0, 0, u * 0.52, 0, TAU); g.stroke(); g.fillStyle = '#4a3b26'; g.fillRect(-u * 0.14, -u * 0.14, u * 0.28, u * 0.28); g.fillStyle = 'rgba(95,154,130,.55)'; g.beginPath(); g.arc(u * 0.3, u * 0.25, u * 0.2, 0, TAU); g.fill(); }
      else if (f.c === 'bone') { g.fillStyle = tone; g.beginPath(); const k = u * 0.22; [[-1, -1], [-1, 1]].forEach(() => {}); g.arc(-u * 0.62, -u * 0.18, k, 0, TAU); g.arc(-u * 0.62, u * 0.18, k, 0, TAU); g.fill(); g.beginPath(); g.arc(u * 0.62, -u * 0.18, k, 0, TAU); g.arc(u * 0.62, u * 0.18, k, 0, TAU); g.fill(); g.fillRect(-u * 0.62, -u * 0.16, u * 1.24, u * 0.32); g.strokeStyle = 'rgba(80,60,30,.6)'; g.beginPath(); g.moveTo(-u * 0.4, -u * 0.16); g.lineTo(u * 0.4, -u * 0.16); g.moveTo(-u * 0.4, u * 0.16); g.lineTo(u * 0.4, u * 0.16); g.stroke(); }
      else if (f.c === 'bead') { g.strokeStyle = '#5a4630'; g.lineWidth = Math.max(1, u * 0.06); g.beginPath(); g.arc(0, -u * 0.6, u * 0.9, Math.PI * 0.25, Math.PI * 0.75); g.stroke(); [-0.55, 0, 0.55].forEach((d, i) => { const bx = d * u, by = -u * 0.6 + Math.sqrt(0.81 - d * d) * u; const bg = g.createRadialGradient(bx - u * 0.08, by - u * 0.08, 1, bx, by, u * 0.28); bg.addColorStop(0, ['#f0c76a', '#9cc9e8', '#e9a07e'][i]); bg.addColorStop(1, ['#a86d16', '#2f5f8a', '#9a4a2a'][i]); g.fillStyle = bg; g.beginPath(); g.arc(bx, by, u * 0.26, 0, TAU); g.fill(); }); }
      else { g.fillStyle = tone; K.rr(g, -u * 0.62, -u * 0.72, u * 1.24, u * 1.44, u * 0.12); g.fill(); g.stroke(); g.strokeStyle = '#3b2e1e'; g.lineWidth = Math.max(1, u * 0.07); g.beginPath(); for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) { const bx = -u * 0.4 + i * u * 0.36, by = -u * 0.45 + row * u * 0.32; g.moveTo(bx, by); g.lineTo(bx + u * 0.16, by + (i + row) % 2 * u * 0.12); } g.stroke(); }
    }
    if (f.cond === 1) { g.strokeStyle = '#2a1a0e'; g.lineWidth = Math.max(1.2, u * 0.08); g.beginPath(); g.moveTo(u * 0.2, -u * 0.8); g.lineTo(u * 0.02, -u * 0.25); g.lineTo(u * 0.25, u * 0.05); g.lineTo(u * 0.05, u * 0.6); g.stroke(); }
    g.restore();
  }
  function drawTool(g, tool, u) {
    g.lineWidth = Math.max(1, u * 0.08); g.strokeStyle = 'rgba(40,25,10,.8)'; g.lineJoin = 'round';
    const wood = '#9a6b3c', steel = '#8f959b';
    if (tool === 'spade') { g.fillStyle = wood; g.fillRect(-u * 0.08, -u * 0.95, u * 0.16, u * 1.05); g.fillStyle = steel; pathPoly(g, [[-u * 0.38, u * 0.05], [u * 0.38, u * 0.05], [u * 0.32, u * 0.65], [0, u * 0.92], [-u * 0.32, u * 0.65]]); g.fill(); g.stroke(); g.strokeStyle = '#3b2a1a'; g.beginPath(); g.moveTo(-u * 0.08, -u * 0.6); g.lineTo(u * 0.08, -u * 0.52); g.stroke(); }
    else if (tool === 'brush') { g.fillStyle = '#e8dcc0'; g.fillRect(-u * 0.1, -u * 0.95, u * 0.2, u * 1.0); g.fillStyle = '#8a8077'; g.fillRect(-u * 0.16, 0, u * 0.32, u * 0.16); g.fillStyle = '#3d342c'; pathPoly(g, [[-u * 0.22, u * 0.16], [u * 0.22, u * 0.16], [u * 0.3, u * 0.9], [-u * 0.3, u * 0.9]]); g.fill(); g.fillStyle = '#7a2e1a'; g.font = '700 ' + Math.max(8, u * 0.32) + 'px Georgia'; g.textAlign = 'center'; g.fillText('P', 0, -u * 0.4); }
    else if (tool === 'chain') { g.strokeStyle = steel; g.lineWidth = u * 0.16; [-0.4, 0.4].forEach(d => { g.beginPath(); g.ellipse(d * u, 0, u * 0.42, u * 0.22, d * 0.6, 0, TAU); g.stroke(); }); g.fillStyle = '#c9a96a'; g.beginPath(); g.arc(0, -u * 0.55, u * 0.2, 0, TAU); g.fill(); }
    else if (tool === 'tin') { g.fillStyle = '#9b3b2c'; K.rr(g, -u * 0.75, -u * 0.45, u * 1.5, u * 0.9, u * 0.2); g.fill(); g.stroke(); g.fillStyle = '#d9b35a'; g.fillRect(-u * 0.45, -u * 0.2, u * 0.9, u * 0.4); g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(u * 0.2, -u * 0.45); g.quadraticCurveTo(u * 0.35, -u * 0.25, u * 0.5, -u * 0.45); g.stroke(); }
    else if (tool === 'pencil') { g.save(); g.rotate(-0.6); g.fillStyle = '#d9a63c'; g.fillRect(-u * 0.12, -u * 0.8, u * 0.24, u * 1.2); g.fillStyle = '#e8cfa0'; pathPoly(g, [[-u * 0.12, u * 0.4], [u * 0.12, u * 0.4], [0, u * 0.82]]); g.fill(); g.fillStyle = '#333'; pathPoly(g, [[-u * 0.04, u * 0.68], [u * 0.04, u * 0.68], [0, u * 0.82]]); g.fill(); g.restore(); }
    else if (tool === 'peg') { g.fillStyle = '#b08a5a'; pathPoly(g, [[-u * 0.18, -u * 0.9], [u * 0.18, -u * 0.9], [u * 0.12, u * 0.5], [0, u * 0.95], [-u * 0.12, u * 0.5]]); g.fill(); g.stroke(); g.fillStyle = '#b8362a'; g.fillRect(-u * 0.17, -u * 0.6, u * 0.34, u * 0.18); }
    else if (tool === 'fork') { g.strokeStyle = steel; g.lineWidth = u * 0.13; g.beginPath(); g.moveTo(0, u * 0.95); g.lineTo(0, 0); g.quadraticCurveTo(u * 0.05, -u * 0.2, u * 0.25, -u * 0.35); [-0.2, 0, 0.2, 0.4].forEach(d => { g.moveTo(d * u, -u * 0.2); g.lineTo(d * u + u * 0.15, -u * 0.9); }); g.stroke(); }
    else { g.fillStyle = '#5b3a2a'; K.rr(g, -u * 0.62, -u * 0.8, u * 1.24, u * 1.6, u * 0.1); g.fill(); g.stroke(); g.fillStyle = '#efe4c8'; g.fillRect(u * 0.42, -u * 0.72, u * 0.12, u * 1.44); g.fillStyle = '#d9b35a'; g.font = '700 ' + Math.max(8, u * 0.4) + 'px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('4', -u * 0.05, 0); }
  }
  // the edge between two pieces of a relic: a jagged line from the middle out, at angle a
  function crack(k, i, a, r) { const pts = []; for (let s = 0; s <= 6; s++) { const d = r * 1.25 * s / 6, j = s && s < 6 ? wob(k, i * 10 + s) * 0.35 : 0; pts.push([Math.cos(a + j) * d, Math.sin(a + j) * d]); } return pts; }
  // a relic, whole or in pieces: show = the pieces to draw (indexes), alone = only those, centered
  function drawRelic(g, kind, pal, x, y, r, show, parts, alone) {
    const P = PAL[pal] || PAL.bronze, n = Math.max(1, parts || 1);
    g.save(); g.translate(x, y);
    const cut = k => { const a0 = -Math.PI / 2 + k / n * TAU, a1 = -Math.PI / 2 + (k + 1) / n * TAU, e0 = crack(kind, k, a0, r), e1 = crack(kind, k + 1, a1, r); g.beginPath(); e0.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); for (let s = 1; s <= 8; s++) { const a = a0 + (a1 - a0) * s / 8; g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3); } e1.slice().reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); };
    const all = !show || show.length >= n;
    if (alone && show && show.length === 1 && n > 1) { const a = -Math.PI / 2 + (show[0] + 0.5) / n * TAU; g.translate(-Math.cos(a) * r * 0.42, -Math.sin(a) * r * 0.42); g.scale(1.15, 1.15); }
    if (!all && !alone) { g.save(); g.globalAlpha = 0.22; relicShape(g, kind, P, r, true); g.globalAlpha = 0.5; g.setLineDash([r * 0.08, r * 0.07]); g.strokeStyle = '#4a3a28'; g.lineWidth = 1; for (let e = 0; e < n; e++) { const c = crack(kind, e, -Math.PI / 2 + e / n * TAU, r * 0.85); g.beginPath(); c.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
    (all ? [-1] : show).forEach(k => { g.save(); if (k >= 0) { cut(k); g.clip(); } relicShape(g, kind, P, r); g.restore(); });
    if (!all) { g.strokeStyle = 'rgba(30,18,8,.55)'; g.lineWidth = 1; show.forEach(k => { [k, k + 1].forEach(e => { const c = crack(kind, e % n, -Math.PI / 2 + e / n * TAU, r * 0.85); g.beginPath(); c.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }); }); }
    g.restore();
  }
  function relicShape(g, kind, P, r, flat) {
    const fill = (c) => { if (flat) { g.fillStyle = '#7a6a55'; return; } const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, P[2]); gr.addColorStop(0.45, P[0]); gr.addColorStop(1, P[1]); g.fillStyle = c || gr; };
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = Math.max(1, r * 0.045); g.strokeStyle = flat ? 'transparent' : K.mix(P[1], '#000000', 0.35);
    const patina = (pts) => { if (flat || !P[3]) return; g.fillStyle = K.alpha(P[3], 0.45); pts.forEach(p => { g.beginPath(); g.ellipse(p[0] * r, p[1] * r, p[2] * r, p[2] * r * 0.7, p[0], 0, TAU); g.fill(); }); };
    switch (kind) {
      case 'lamp': {
        fill(); g.beginPath(); g.ellipse(-r * 0.1, r * 0.1, r * 0.62, r * 0.42, 0, 0, TAU); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(r * 0.35, -r * 0.12); g.quadraticCurveTo(r * 0.85, -r * 0.05, r * 0.95, r * 0.08); g.quadraticCurveTo(r * 0.85, r * 0.28, r * 0.4, r * 0.3); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.arc(-r * 0.78, -r * 0.05, r * 0.24, Math.PI * 0.4, Math.PI * 1.7); g.lineWidth = r * 0.12; g.strokeStyle = flat ? '#7a6a55' : P[1]; g.stroke(); g.lineWidth = Math.max(1, r * 0.045);
        if (!flat) { g.fillStyle = K.mix(P[1], '#000', 0.5); g.beginPath(); g.ellipse(-r * 0.1, -r * 0.05, r * 0.16, r * 0.09, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(r * 0.86, r * 0.08, r * 0.06, r * 0.05, 0, 0, TAU); g.fill(); g.strokeStyle = K.alpha(P[2], 0.7); g.beginPath(); g.ellipse(-r * 0.1, r * 0.1, r * 0.4, r * 0.25, 0, Math.PI * 0.1, Math.PI * 0.9); g.stroke(); g.fillStyle = '#1d140c'; g.beginPath(); g.ellipse(r * 0.95, -r * 0.25, r * 0.05, r * 0.12, 0, 0, TAU); g.fillStyle = 'rgba(0,0,0,0)'; }
        patina([[0.2, 0.3, 0.12], [-0.4, 0.2, 0.08]]);
        break;
      }
      case 'mask': {
        fill(); g.beginPath(); g.moveTo(0, -r * 0.95); g.bezierCurveTo(r * 0.75, -r * 0.95, r * 0.8, -r * 0.1, r * 0.62, r * 0.35); g.bezierCurveTo(r * 0.45, r * 0.85, r * 0.15, r * 0.98, 0, r * 0.98); g.bezierCurveTo(-r * 0.15, r * 0.98, -r * 0.45, r * 0.85, -r * 0.62, r * 0.35); g.bezierCurveTo(-r * 0.8, -r * 0.1, -r * 0.75, -r * 0.95, 0, -r * 0.95); g.fill(); g.stroke();
        if (!flat) {
          g.fillStyle = '#1b120a'; [[-1, 1], [1, 1.25]].forEach(e => { g.beginPath(); g.ellipse(e[0] * r * 0.3, -r * 0.18, r * 0.15 * e[1], r * 0.08 * e[1], 0, 0, TAU); g.fill(); });
          g.strokeStyle = K.mix(P[1], '#000', 0.2); g.beginPath(); g.moveTo(0, -r * 0.15); g.quadraticCurveTo(r * 0.08, r * 0.2, 0, r * 0.32); g.stroke();
          g.beginPath(); g.moveTo(-r * 0.55, -r * 0.4); g.quadraticCurveTo(-r * 0.3, -r * 0.55, -r * 0.08, -r * 0.38); g.moveTo(r * 0.55, -r * 0.4); g.quadraticCurveTo(r * 0.3, -r * 0.55, r * 0.08, -r * 0.38); g.stroke();
          g.fillStyle = '#1b120a'; g.beginPath(); g.ellipse(0, r * 0.55, r * 0.2, r * 0.05, 0, 0, TAU); g.fill();
          g.strokeStyle = K.alpha(P[2], 0.6); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-r * 0.5 + i * r * 0.25, -r * 0.72, r * 0.05, 0, TAU); g.stroke(); }
        }
        patina([[0.4, 0.5, 0.1], [-0.45, 0.1, 0.07]]);
        break;
      }
      case 'bowl': {
        fill(); g.beginPath(); g.moveTo(-r * 0.95, -r * 0.3); g.lineTo(r * 0.95, -r * 0.3); g.bezierCurveTo(r * 0.9, r * 0.35, r * 0.45, r * 0.55, r * 0.2, r * 0.58); g.lineTo(r * 0.32, r * 0.85); g.lineTo(-r * 0.32, r * 0.85); g.lineTo(-r * 0.2, r * 0.58); g.bezierCurveTo(-r * 0.45, r * 0.55, -r * 0.9, r * 0.35, -r * 0.95, -r * 0.3); g.closePath(); g.fill(); g.stroke();
        if (!flat) { g.fillStyle = K.mix(P[1], '#000', 0.45); g.beginPath(); g.ellipse(0, -r * 0.3, r * 0.95, r * 0.16, 0, 0, TAU); g.fill(); g.strokeStyle = K.mix(P[1], '#000', 0.4); g.beginPath(); for (let i = 0; i < 9; i++) { const bx = -r * 0.72 + i * r * 0.18; g.moveTo(bx, -r * 0.05); g.lineTo(bx + r * 0.09, r * 0.12); g.lineTo(bx + r * 0.18, -r * 0.05); } g.stroke(); g.strokeStyle = K.alpha(P[2], 0.55); g.beginPath(); g.moveTo(-r * 0.75, -r * 0.15); g.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.3, r * 0.4); g.stroke(); }
        patina([[0.45, 0.25, 0.1]]);
        break;
      }
      case 'figure': {
        fill(); g.beginPath(); g.arc(0, -r * 0.68, r * 0.24, 0, TAU); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-r * 0.22, -r * 0.42); g.lineTo(r * 0.22, -r * 0.42); g.lineTo(r * 0.36, r * 0.75); g.lineTo(-r * 0.36, r * 0.75); g.closePath(); g.fill(); g.stroke();
        g.lineWidth = r * 0.13; g.strokeStyle = flat ? '#7a6a55' : P[0]; g.beginPath(); g.moveTo(-r * 0.2, -r * 0.3); g.quadraticCurveTo(-r * 0.55, -r * 0.05, -r * 0.4, r * 0.25); g.moveTo(r * 0.2, -r * 0.3); g.quadraticCurveTo(r * 0.6, -r * 0.45, r * 0.55, -r * 0.8); g.stroke();
        g.lineWidth = Math.max(1, r * 0.045);
        g.fillStyle = flat ? '#7a6a55' : P[1]; g.fillRect(-r * 0.45, r * 0.75, r * 0.9, r * 0.18);
        if (!flat) { g.fillStyle = '#1b120a'; g.beginPath(); g.arc(-r * 0.08, -r * 0.7, r * 0.03, 0, TAU); g.arc(r * 0.08, -r * 0.7, r * 0.03, 0, TAU); g.fill(); g.strokeStyle = K.alpha(P[1], 0.9); g.lineWidth = Math.max(1, r * 0.03); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-r * 0.26 + i * 0.02 * r, -r * 0.1 + i * r * 0.2); g.lineTo(r * 0.26 + i * 0.03 * r, -r * 0.1 + i * r * 0.2); g.stroke(); } }
        patina([[0.1, 0.3, 0.1]]);
        break;
      }
      case 'mirror': {
        fill(); g.fillRect(-r * 0.12, r * 0.45, r * 0.24, r * 0.5); g.strokeRect(-r * 0.12, r * 0.45, r * 0.24, r * 0.5);
        g.beginPath(); g.arc(0, -r * 0.18, r * 0.72, 0, TAU); g.fill(); g.stroke();
        if (!flat) { g.strokeStyle = K.mix(P[1], '#000', 0.2); g.beginPath(); g.arc(0, -r * 0.18, r * 0.6, 0, TAU); g.stroke(); g.lineWidth = Math.max(1, r * 0.05); g.beginPath(); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; g.moveTo(Math.cos(a) * r * 0.4, -r * 0.18 + Math.sin(a) * r * 0.4); g.bezierCurveTo(Math.cos(a + 1) * r * 0.55, -r * 0.18 + Math.sin(a + 1) * r * 0.55, Math.cos(a + 2) * r * 0.1, -r * 0.18 + Math.sin(a + 2) * r * 0.1, Math.cos(a + 2.1) * r * 0.4, -r * 0.18 + Math.sin(a + 2.1) * r * 0.4); } g.stroke(); g.fillStyle = K.alpha(P[2], 0.5); g.beginPath(); g.ellipse(-r * 0.28, -r * 0.45, r * 0.16, r * 0.07, -0.6, 0, TAU); g.fill(); }
        patina([[0.4, 0.1, 0.12], [-0.3, 0.2, 0.06]]);
        break;
      }
      case 'torc': {
        g.lineWidth = r * 0.26; g.strokeStyle = flat ? '#7a6a55' : P[0]; g.beginPath(); g.arc(0, 0, r * 0.66, Math.PI * 0.62, Math.PI * 2.38); g.stroke();
        if (!flat) { g.lineWidth = Math.max(1, r * 0.05); g.strokeStyle = K.mix(P[1], '#000', 0.25); for (let k = 0; k < 22; k++) { const a = Math.PI * 0.66 + k / 22 * Math.PI * 1.68; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54); g.lineTo(Math.cos(a + 0.12) * r * 0.78, Math.sin(a + 0.12) * r * 0.78); g.stroke(); } g.strokeStyle = K.alpha(P[2], 0.6); g.beginPath(); g.arc(0, 0, r * 0.72, Math.PI * 1.1, Math.PI * 1.6); g.stroke(); }
        g.lineWidth = Math.max(1, r * 0.045); fill(); [Math.PI * 0.62, Math.PI * 0.38].forEach(a => { g.beginPath(); g.arc(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, r * 0.2, 0, TAU); g.fill(); g.stroke(); });
        break;
      }
      case 'horn': {
        fill(); g.beginPath(); g.moveTo(-r * 0.9, -r * 0.55); g.quadraticCurveTo(-r * 0.2, r * 0.9, r * 0.85, r * 0.2); g.lineTo(r * 0.9, r * 0.55); g.quadraticCurveTo(-r * 0.3, r * 1.25, -r * 0.92, -r * 0.4); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(r * 0.88, r * 0.38, r * 0.08, r * 0.18, 0.2, 0, TAU); g.fillStyle = flat ? '#7a6a55' : '#2a1a0c'; g.fill();
        if (!flat) { g.strokeStyle = PAL.gold[1]; g.lineWidth = r * 0.08; [[-0.5, 0.2], [0.05, 0.65], [0.55, 0.55]].forEach(b => { g.beginPath(); g.moveTo(b[0] * r - r * 0.06, b[1] * r - r * 0.16); g.lineTo(b[0] * r + r * 0.06, b[1] * r + r * 0.12); g.stroke(); }); }
        break;
      }
      case 'crown': {
        fill(); g.beginPath(); g.moveTo(-r * 0.9, r * 0.5); g.lineTo(-r * 0.9, -r * 0.1); for (let k = 0; k < 5; k++) { const x0 = -r * 0.9 + k * r * 0.36; g.lineTo(x0 + r * 0.18, -r * 0.75); g.lineTo(x0 + r * 0.36, -r * 0.1); } g.lineTo(r * 0.9, r * 0.5); g.closePath(); g.fill(); g.stroke();
        if (!flat) { g.fillStyle = K.mix(P[1], '#000', 0.25); g.fillRect(-r * 0.9, r * 0.18, r * 1.8, r * 0.1); ['#b8362a', '#3a6fa6', '#3f8a5f', '#b8362a', '#3a6fa6'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc(-r * 0.72 + k * r * 0.36, r * 0.34, r * 0.08, 0, TAU); g.fill(); g.fillStyle = P[2]; g.beginPath(); g.arc(-r * 0.72 + k * r * 0.36, -r * 0.62, r * 0.06, 0, TAU); g.fill(); }); }
        break;
      }
      case 'wheel': case 'case': {
        const teeth = kind === 'wheel' ? 30 : 0;
        fill(); g.beginPath();
        if (teeth) for (let k = 0; k <= teeth * 2; k++) { const a = k / (teeth * 2) * TAU, rr = k % 2 ? r * 0.84 : r * 0.95; k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        else g.arc(0, 0, r * 0.9, 0, TAU);
        g.closePath(); g.fill(); g.stroke();
        if (!flat) {
          if (teeth) { g.fillStyle = K.mix(P[1], '#000', 0.3); for (let k = 0; k < 5; k++) { const a0 = k / 5 * TAU + 0.25, a1 = a0 + TAU / 5 - 0.5; g.beginPath(); g.arc(0, 0, r * 0.66, a0, a1); g.arc(0, 0, r * 0.3, a1, a0, true); g.closePath(); g.fill(); } g.fillStyle = '#1b120a'; g.fillRect(-r * 0.1, -r * 0.1, r * 0.2, r * 0.2); }
          else { g.strokeStyle = K.mix(P[1], '#000', 0.2); g.beginPath(); g.arc(0, 0, r * 0.75, 0, TAU); g.stroke(); g.fillStyle = K.mix(P[1], '#000', 0.2); g.fillRect(-r * 0.12, -r * 0.98, r * 0.24, r * 0.14); g.font = 'italic 700 ' + Math.max(8, r * 0.36) + 'px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = K.mix(P[1], '#000', 0.35); g.fillText('I.P.', 0, -r * 0.12); g.font = Math.max(7, r * 0.2) + 'px Georgia'; g.fillText('1611', 0, r * 0.25); }
          g.strokeStyle = K.alpha(P[2], 0.6); g.lineWidth = Math.max(1, r * 0.04); g.beginPath(); g.arc(0, 0, r * 0.8, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
        }
        patina([[0.5, 0.35, 0.1], [-0.3, -0.5, 0.07]]);
        break;
      }
      case 'hand': {
        fill(); g.beginPath(); g.moveTo(0, -r * 0.98); g.lineTo(r * 0.2, -r * 0.55); g.lineTo(r * 0.07, -r * 0.5); g.lineTo(r * 0.1, r * 0.4); g.lineTo(-r * 0.1, r * 0.4); g.lineTo(-r * 0.07, -r * 0.5); g.lineTo(-r * 0.2, -r * 0.55); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, r * 0.55, r * 0.2, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.arc(0, -r * 0.2, r * 0.13, 0, TAU); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-r * 0.07, r * 0.72); g.lineTo(-r * 0.12, r * 0.98); g.lineTo(r * 0.12, r * 0.98); g.lineTo(r * 0.07, r * 0.72); g.fill(); g.stroke();
        if (!flat) { g.fillStyle = '#1b120a'; g.fillRect(-r * 0.06, r * 0.49, r * 0.12, r * 0.12); g.beginPath(); g.arc(0, -r * 0.2, r * 0.05, 0, TAU); g.fill(); }
        break;
      }
      case 'bob': {
        fill(); g.fillRect(-r * 0.05, -r * 0.98, r * 0.1, r * 0.9); g.strokeRect(-r * 0.05, -r * 0.98, r * 0.1, r * 0.9);
        g.beginPath(); g.arc(0, r * 0.3, r * 0.6, 0, TAU); g.fill(); g.stroke();
        if (!flat) { g.strokeStyle = K.mix(P[1], '#000', 0.2); g.beginPath(); g.arc(0, r * 0.3, r * 0.44, 0, TAU); g.stroke(); g.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.moveTo(Math.cos(a) * r * 0.44, r * 0.3 + Math.sin(a) * r * 0.44); g.lineTo(Math.cos(a) * r * 0.36, r * 0.3 + Math.sin(a) * r * 0.36); } g.stroke(); g.fillStyle = K.alpha(P[2], 0.55); g.beginPath(); g.ellipse(-r * 0.2, r * 0.08, r * 0.18, r * 0.08, -0.6, 0, TAU); g.fill(); }
        patina([[0.3, 0.55, 0.1]]);
        break;
      }
      case 'key': {
        fill(); g.beginPath(); g.ellipse(0, -r * 0.5, r * 0.5, r * 0.38, 0, 0, TAU); g.fill(); g.stroke();
        if (!flat) { g.fillStyle = '#1b120a'; g.beginPath(); g.ellipse(0, -r * 0.5, r * 0.26, r * 0.1, 0, 0, TAU); g.fill(); g.fillStyle = P[2]; g.beginPath(); g.arc(0, -r * 0.5, r * 0.06, 0, TAU); g.fill(); }
        fill(); g.fillRect(-r * 0.1, -r * 0.14, r * 0.2, r * 0.9); g.strokeRect(-r * 0.1, -r * 0.14, r * 0.2, r * 0.9);
        g.fillRect(-r * 0.22, r * 0.7, r * 0.44, r * 0.24); g.strokeRect(-r * 0.22, r * 0.7, r * 0.44, r * 0.24);
        if (!flat) { g.fillStyle = '#1b120a'; g.fillRect(-r * 0.08, r * 0.76, r * 0.16, r * 0.12); }
        patina([[0.25, -0.3, 0.08]]);
        break;
      }
      case 'spring': {
        g.lineWidth = r * 0.12; g.strokeStyle = flat ? '#7a6a55' : P[0]; g.beginPath();
        for (let k = 0; k <= 160; k++) { const a = k / 160 * TAU * 4.2, rr = r * (0.12 + 0.8 * k / 160); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.stroke();
        if (!flat) { g.lineWidth = Math.max(1, r * 0.035); g.strokeStyle = K.alpha(P[2], 0.75); g.beginPath(); for (let k = 0; k <= 160; k++) { const a = k / 160 * TAU * 4.2, rr = r * (0.1 + 0.8 * k / 160); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - r * 0.03) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); fill(); g.fillRect(r * 0.82, -r * 0.1, r * 0.16, r * 0.2); }
        g.lineWidth = Math.max(1, r * 0.045);
        break;
      }
    }
  }

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('borrowedtime.css');
  const ID = 'borrowedtime', STORY_URL = './txt/widgets/borrowedtime/borrowedtime-story.js';
  let STORY = null;
  const loadStory = () => (STORY ? Promise.resolve(STORY) : K.load(STORY_URL).then(() => (STORY = window.__borrowedtimeStory)));
  const SVG = {
    dig: '<path d="M12 2v9M9 11h6l-1 8-2 3-2-3z"/><path d="M10 4h4"/>', brush: '<path d="M12 2v8M9.5 10h5v2h-5z"/><path d="M9.5 12l-1 9h7l-1-9"/><path d="M11 15v5M13 15v5"/>',
    sound: '<path d="M12 2v15"/><path d="M8 21l4-4 4 4"/><path d="M5 9c2-1.5 4-1.5 7 0s5 1.5 7 0"/>', shore: '<path d="M4 4v17M20 4v17M4 8h16M4 16h16"/>',
    pump: '<path d="M7 21V9h6v12M10 9V4h7M17 4v4"/><path d="M15 15c0 1.5 1 2.5 2 2.5s2-1 2-2.5c0-1-2-3.5-2-3.5s-2 2.5-2 3.5z"/>', repair: '<path d="M14.5 5.5a4 4 0 0 0 4 5.5l-8 8a2 2 0 0 1-3-3l8-8a4 4 0 0 0-1-2.5z"/>',
    read: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h4"/>', sell: '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="9" r="5"/>', trade: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    wait: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/>', bag: '<path d="M5 9h14l-1 11H6z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>', pack: '<path d="M6 21V3M6 4h11l-2 4 2 4H6"/>',
    walk: '<path d="M8 20l2-6 3 2 1 4M10 14l1-5 3 1 2 3M11 9l-3 2-1 3"/><circle cx="12" cy="5" r="2"/>', wind: '<circle cx="8" cy="8" r="4"/><path d="M11 11l8 8M16 16l2-2M18 18l2-2"/>',
    cancel: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const ic = n => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (SVG[n] || '') + '</svg>';
  const LABEL = { dig: 'Dig', brush: 'Brush', sound: 'Sound', shore: 'Shore up', pump: 'Pump', repair: 'Repair', read: 'Read', sell: 'Sell', trade: 'Trade', wait: 'Wait', pack: 'Pack up', walk: 'Walk', wind: 'Wind back' };
  const EVN = { night: 'Nightfall', rain: 'Rain', train: 'Supply train', robbers: 'Robbers', hi: 'High tide', lo: 'Low tide', thaw: 'Thaw', brine: 'Brine' };
  const CREW = ['You', 'Bets', 'Amos', 'June'];

  function open() {
    const F = K.panel({
      id: ID, title: '⛏️ Borrowed Time', game: true, sound: true, size: [1000, 740],
      html: `
        <div class="bt-top" role="list"></div>
        <div class="ck-stage bt-stage"><canvas class="ck-hold" role="img" aria-label="Dig site"></canvas><div class="bt-say" hidden><div class="bt-who"></div><div class="bt-text"></div><div class="bt-say-btns"><button class="ck-b sm bare" data-act="skip">Skip</button><button class="ck-b sm go" data-act="more">Next</button></div></div></div>
        <div class="bt-line" aria-live="polite"></div>
        <div class="bt-order" aria-label="Who goes next"></div>
        <div class="ck-bar bt-bar"></div>`,
      head: [{ id: 'map', icon: 'grid', title: 'Expeditions', run: () => mapSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Journal', icon: 'list', run: () => journal('story') },
        { label: 'Cabinet of finds', icon: 'star', run: () => journal('cabinet') },
        { label: 'Free game', icon: 'user', run: () => freeSheet() },
        { label: D.state.d[K.dayKey()] != null ? 'Daily dig: done' : 'Daily dig', icon: 'calendar', run: () => startDaily() },
        '-',
        { label: 'Wait one hour', icon: 'restart', off: !mine(), run: () => doHuman({ k: 'wait' }) },
        { label: 'Pack up early', icon: 'next', off: !mine(), run: () => packUp() },
        { label: 'Show the odds', icon: 'eye', on: !!P.odds, run: () => { P.set('odds', P.odds ? 0 : 1); draw(); } }
      ],
      help: `<p>Every action costs hours. The marker on the track around the board shows what each player has spent. <b>Whoever has spent the least goes next</b>, so a long job lets the others go two or three times.</p>
        <p>Tap a tile to walk there, then dig. A <b>stained</b> top layer holds a find: <b>Brush</b> it out whole (two hours more), or <b>Dig</b> and chip it.</p>
        <p>An open pit shows how many finds are still buried in the eight tiles around it. <b>Sound</b> shows the depth under your tile and its neighbors. A lettered stone shows its whole row and column.</p>
        <p>Night, rain, the supply train and the robbers are on the track: they hit whoever passes them first. At nightfall, pits three deep without props cave in.</p>
        <p>At camp you can sell a small find: your marker goes back that many hours.</p>
        <p>The dig ends when the relic is complete or the season runs out. Points: finds (chipped ones are worth half), relic parts, three different kinds make a set, field notes, and one point for every three hours left.</p>`,
      layout, save, close: () => { ambience(false); },
      pause: () => ambience(false), resume: () => ambience(true),
      back: () => { if (sel) { select(null); return true; } return false; },
      keys
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => { hud(); });
    const P = K.prefs(ID, { game: null, lvl: 1, speed: 1, confirm: 1, big: 0, amb: 0, odds: 0, left: 0, free: null, at: 0 });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false);
    let S = null, setup = null, sel = null, cursor = -1, fx = [], disp = null, busy = false, thinkT = 0, Gm = null, said = [], sayDone = null, lastHuman = -1, ended = false, base = null;
    const exps = () => STORY.exps;
    const expOf = id => exps().find(e => e.id === id);
    const regOf = S2 => STORY.regions.find(r => r.id === S2.site.region) || STORY.regions[0];
    const nm = p => (p.kind === 'human' ? p.name : (STORY.chars[p.char] || {}).name || p.name);
    const human = () => (S ? S.P.findIndex(p => p.kind === 'human') : -1);
    const mine = () => S && !S.over && !busy && current(S) >= 0 && S.P[current(S)].kind === 'human';
    const speed = () => [1.6, 1, 0.5, 0][K.clamp(P.speed | 0, 0, 3)] * (K.still() ? 0 : 1);
    F.root.classList.toggle('bt-big', !!P.big); F.root.classList.toggle('bt-left', !!P.left);

    // ---- a game
    function begin(su, log, quiet) {
      F.stop(thinkT); setup = su; S = replay(su, log || []); sel = null; fx = []; busy = false; ended = false;
      disp = { t: S.P.map(p => p.t), at: S.P.map(p => p.at) };
      base = null; F.unsheet(); layout(); hud(); save();
      if (!quiet) ambience(true);
      if (S.over) { F.later(() => over(), 300); return; }
      F.later(next, 260);
    }
    function save() { if (S && setup) P.set('game', S.over ? null : { setup, log: S.log }); }
    function startExp(id, fresh) {
      const e = expOf(id) || exps()[0], kit = (D.state.pick || []).filter(k => D.state.kit.indexOf(k) >= 0).slice(0, STORY.regions[e.r].slots);
      const su = expSetup(Object.assign({}, e, { salt: (STORY.salts || {})[e.id] || 0 }), { name: 'You', kit }, K.clamp(P.lvl | 0, 0, 2));
      P.set('at', exps().indexOf(e));
      begin(su, []);
      const beats = (fresh || []).slice();
      if (!D.state.seen[e.id]) { D.state.seen[e.id] = 1; D.save(); beats.push(['note', STORY.regions[e.r].name + ' · ' + e.name + '. ' + (e.r !== (exps()[exps().indexOf(e) - 1] || {}).r ? STORY.regions[e.r].rule : e.goal.text + '.')].concat([])); e.pre.forEach(b => beats.push(b)); }
      if (beats.length) say(beats);
      if (exps().indexOf(e) === 0 && !D.state.ex[e.id]) F.coach('Tap a stained tile to walk there', 'bt-walk');
    }
    function startDaily() { const day = K.dayKey(); begin(dailySetup(day), []); F.flash('Daily dig · ' + new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), 1400, 0.3); }

    // the next turn: a robot thinks (in a moment), a person is asked
    function next() {
      if (!S || !F.open) return;
      hud();
      if (S.over) { over(); return; }
      const pi = current(S); if (pi < 0) return;
      const p = S.P[pi];
      if (p.kind === 'ai') {
        busy = true; hud();
        const S0 = S; F.stop(thinkT); thinkT = F.later(() => { if (S !== S0 || S.over || current(S) !== pi) return; const a = think(S, { seed: setup.exp || setup.daily || (setup.site && setup.site.seed) }); play(a); }, 140 + 420 * speed());
      } else {
        busy = false;
        const many = S.P.filter(q => q.kind === 'human').length > 1;
        if (many && lastHuman !== pi) F.flash(nm(p) + '’s turn', 900, 0.42);
        lastHuman = pi; hud(); draw();
      }
    }
    function play(a) {
      if (!S || S.over || current(S) < 0) return;
      const pi = current(S), p = S.P[pi], was = { t: p.t, at: p.at, x: S.site.T.map(t => t.x) };
      const out = act(S, a);
      if (!out) { if (p.kind === 'ai') play({ k: 'wait' }); return; }
      sel = null; save(); animate(out, pi, was);
    }
    function doHuman(a) { if (!mine()) return; busy = true; F.coach.done(); play(a); }
    function packUp() {
      if (!mine()) return;
      const pi = current(S), left = S.site.season - S.P[pi].t;
      F.confirm({ title: 'Pack up early?', text: 'You stop digging for this season and keep ' + Math.floor(left / 3) + ' points for the ' + left + ' hours left.', ok: 'Pack up' }).then(ok => { if (ok) doHuman({ k: 'pack' }); });
    }

    // ---- where things are
    function layout() {
      if (!S) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const site = S.site, big = Math.min(w, h);
      const tk = K.clamp(Math.round(big * 0.085), 24, 50), pad = Math.max(5, Math.round(tk * 0.25));
      let s = Math.floor(Math.min((w - 2 * tk - 2 * pad - 8) / site.w, (h - 2 * tk - 2 * pad - 8) / site.h, 78));
      // room left below the map: a tray for the relic and what is still buried
      let spare = h - (s * site.h + 2 * tk + 2 * pad + 12), tray = spare > 74 ? Math.min(124, spare - 6) : 0;
      if (!tray && h > 420 && w < h * 1.2) { s = Math.floor(Math.min(s, (h - 2 * tk - 2 * pad - 12 - 78) / site.h)); tray = 72; }
      const bw = s * site.w, bh = s * site.h, bx = Math.round((w - bw) / 2), by = Math.round((h - tray - bh) / 2) + (tray ? 2 : 0);
      const rx = bx - pad - tk / 2, ry = by - pad - tk / 2, rw = bw + 2 * pad + tk, rh = bh + 2 * pad + tk, N = site.season + 1;
      // cells per side, one on each corner
      const nx = Math.max(2, Math.round(N * rw / (2 * (rw + rh)))), ny = Math.max(2, Math.floor((N - 2 * nx) / 2)), nb = N - nx - 2 * ny;
      const pts = [];
      for (let i = 0; i < nx; i++) pts.push([rx + i * rw / nx, ry]);
      for (let i = 0; i < ny; i++) pts.push([rx + rw, ry + i * rh / ny]);
      for (let i = 0; i < nb; i++) pts.push([rx + rw - i * rw / nb, ry + rh]);
      for (let i = 0; i < ny; i++) pts.push([rx, ry + rh - i * rh / ny]);
      const gap = Math.min(rw / nx, rw / nb, rh / ny);
      Gm = { w, h, s, bw, bh, bx, by, tk, pad, rx, ry, rw, rh, N, pts, tray, cs: Math.max(14, Math.min(tk - 5, gap * 0.86)) };
      base = null; draw();
    }
    // a point on the track at hour t (fractions glide between cells)
    function onTrack(t) {
      const p = Gm.pts, k = K.clamp(Math.floor(t), 0, p.length - 1), f = K.clamp(t - k, 0, 1), a = p[k], b = p[Math.min(p.length - 1, k + 1)];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    const tileXY = i => [Gm.bx + (i % S.site.w) * Gm.s, Gm.by + ((i / S.site.w) | 0) * Gm.s];
    const tileAt = (x, y) => { const c = Math.floor((x - Gm.bx) / Gm.s), r = Math.floor((y - Gm.by) / Gm.s); return c < 0 || r < 0 || c >= S.site.w || r >= S.site.h ? -1 : r * S.site.w + c; };

    // ---- the picture
    function draw() {
      if (!S || !Gm) return;
      const g = C.clear(), site = S.site, s = Gm.s;
      if (!base) base = still();
      g.drawImage(base, 0, 0, Gm.w, Gm.h);
      const odds = P.odds && mine() ? beliefs(S, 2) : null;
      site.T.forEach((t, i) => tile(g, t, i, odds));
      // the way to where you'd walk
      if (sel && sel.k === 'walk' && sel.path) {
        g.strokeStyle = 'rgba(255,248,230,.95)'; g.lineWidth = 3; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath();
        sel.path.forEach((j, k) => { const q = tileXY(j); k ? g.lineTo(q[0] + s / 2, q[1] + s / 2) : g.moveTo(q[0] + s / 2, q[1] + s / 2); }); g.stroke(); g.setLineDash([]);
      }
      const mark = sel && sel.tile != null ? sel.tile : -1;
      if (mark >= 0) { const q = tileXY(mark); g.strokeStyle = '#ffe6a3'; g.lineWidth = 3; K.rr(g, q[0] + 2, q[1] + 2, s - 4, s - 4, 5); g.stroke(); }
      if (cursor >= 0 && cursor !== mark) { const q = tileXY(cursor); g.strokeStyle = 'rgba(255,230,163,.7)'; g.lineWidth = 2; g.setLineDash([4, 3]); K.rr(g, q[0] + 3, q[1] + 3, s - 6, s - 6, 5); g.stroke(); g.setLineDash([]); }
      // effects under the pieces: layers lifting off
      fx.forEach(e => { if (e.k === 'layer') liftFx(g, e); });
      // explorers, by tile
      const here = {};
      S.P.forEach((p, k) => { const a = disp.at[k], key = typeof a === 'number' ? a : -1; (here[key] = here[key] || []).push(k); });
      S.P.forEach((p, k) => {
        const a = disp.at[k]; let x, y;
        if (typeof a === 'number') { const q = tileXY(a), list = here[a], n = list.length, j = list.indexOf(k); x = q[0] + s / 2 + (n > 1 ? (j - (n - 1) / 2) * s * 0.26 : 0); y = q[1] + s * 0.78 + (n > 1 ? (j % 2) * s * 0.06 : 0); }
        else { x = a[0] + s / 2; y = a[1] + s * 0.78; }
        const now = !S.over && current(S) === k;
        if (!p.done || !p.packed) pawn(g, x, y, s * (n2(here, a) > 2 ? 0.62 : 0.74), k, { ring: now ? '#fff3c4' : null });
      });
      fx.forEach(e => { if (e.k === 'find') findFx(g, e); if (e.k === 'pop') popFx(g, e); });
      trackPieces(g);
      if (Gm.tray) trayDraw(g);
    }
    // under the map: the relic of this dig, its parts where they are, and what is still in the ground
    function trayDraw(g) {
      const y0 = Gm.ry + Gm.rh + Gm.tk / 2 + 10, h = Gm.h - y0 - 4, cx = Gm.w / 2;
      if (h < 50) return;
      const e = setup && setup.exp ? expOf(setup.exp) : null, R = e ? e.relic : { draw: ['mask', 'bowl', 'lamp', 'figure', 'mirror', 'torc'][K.hash(String(setup.site.seed)) % 6], pal: ['bronze', 'gold', 'silver', 'jade'][K.hash(String(setup.site.seed)) % 4], name: 'The relic' };
      const r = Math.min(h * 0.42, 46), rx = cx - r * 2.2, ry = y0 + h / 2;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(rx + 2, ry + 4, r * 1.25, r * 1.15, 0, 0, TAU); g.fill();
      g.fillStyle = '#e9dfc6'; g.beginPath(); g.ellipse(rx, ry, r * 1.22, r * 1.12, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      const got = []; S.P.forEach(p => p.bag.forEach(f => { if (f.c === 'relic') got.push(f.part); }));
      drawRelic(g, R.draw, R.pal, rx, ry, r * 0.92, got.length >= S.site.parts ? null : got, S.site.parts, false);
      const fs = Math.max(12, Math.round(Math.min(15, h * 0.17)));
      g.fillStyle = '#f3e9d2'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 ' + fs + 'px Georgia, serif';
      const tx = rx + r * 1.5, buried = S.site.T.filter(t => t.f).length;
      g.fillText(R.name, tx, ry - fs * 1.15);
      g.font = fs + 'px Georgia, serif'; g.fillStyle = 'rgba(243,233,210,.85)';
      g.fillText('Parts lifted ' + S.lifted + ' of ' + S.site.parts, tx, ry + 0.1 * fs);
      g.fillText('Still buried ' + Math.max(0, buried), tx, ry + fs * 1.35);
    }
    const n2 = (here, a) => (typeof a === 'number' && here[a] ? here[a].length : 1);
    // what does not move: the table, the linen, the track (redrawn on size and theme)
    function still() {
      const c = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(Gm.w * k); c.height = Math.round(Gm.h * k);
      const g = c.getContext('2d'); g.scale(k, k);
      const site = S.site, region = site.region;
      // the table: walnut with grain
      const tg = g.createLinearGradient(0, 0, Gm.w, Gm.h); tg.addColorStop(0, '#6a4529'); tg.addColorStop(1, '#4a2f1c');
      g.fillStyle = tg; g.fillRect(0, 0, Gm.w, Gm.h);
      const r = K.rng('table');
      for (let i = 0; i < 70; i++) { const y = r() * Gm.h; g.strokeStyle = 'rgba(' + (r() < 0.5 ? '30,16,6' : '140,96,58') + ',' + (0.12 + r() * 0.16) + ')'; g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(Gm.w * 0.3, y + (r() - 0.5) * 18, Gm.w * 0.7, y + (r() - 0.5) * 18, Gm.w, y + (r() - 0.5) * 10); g.stroke(); }
      // the linen map, a little larger than the track, with a soft shadow
      const lx = Gm.rx - Gm.tk / 2 - 6, ly = Gm.ry - Gm.tk / 2 - 6, lw = Gm.rw + Gm.tk + 12, lh = Gm.rh + Gm.tk + 12;
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = LINEN; g.fillRect(lx, ly, lw, lh); g.restore();
      g.save(); g.beginPath(); g.rect(lx, ly, lw, lh); g.clip();
      g.strokeStyle = 'rgba(120,100,70,.10)'; g.lineWidth = 1;
      for (let x = lx; x < lx + lw; x += 3) { g.beginPath(); g.moveTo(x + 0.5, ly); g.lineTo(x + 0.5, ly + lh); g.stroke(); }
      for (let y = ly; y < ly + lh; y += 3) { g.beginPath(); g.moveTo(lx, y + 0.5); g.lineTo(lx + lw, y + 0.5); g.stroke(); }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,120,80,' + (0.03 + r() * 0.05) + ')'; g.beginPath(); g.arc(lx + r() * lw, ly + r() * lh, 4 + r() * 22, 0, TAU); g.fill(); }
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(lx + 3.5, ly + 3.5, lw - 7, lh - 7); g.lineWidth = 0.6; g.strokeRect(lx + 6.5, ly + 6.5, lw - 13, lh - 13);
      // the board's own ground, printed
      g.fillStyle = K.alpha(INK, 0.08); g.fillRect(Gm.bx - 3, Gm.by - 3, Gm.bw + 6, Gm.bh + 6);
      g.strokeStyle = K.alpha(INK, 0.55); g.lineWidth = 1; g.strokeRect(Gm.bx - 3.5, Gm.by - 3.5, Gm.bw + 7, Gm.bh + 7);
      // grid letters along the edge (when there is room)
      // the track
      const cs = Gm.cs, big = F.root.classList.contains('bt-big');
      for (let k = 0; k < Gm.N; k++) {
        const q = onTrack(k), night = isNight(S, k), x = q[0] - cs / 2, y = q[1] - cs / 2;
        g.fillStyle = night ? NIGHT : k === site.season ? '#c9b78f' : '#f4ecd9'; K.rr(g, x, y, cs, cs, 3); g.fill();
        g.strokeStyle = K.alpha(INK, night ? 0.9 : 0.6); g.lineWidth = 1; g.stroke();
        if (night && !site.ev.some(e => e.at === k)) { g.fillStyle = '#e8e2c8'; g.beginPath(); g.arc(q[0] + cs * 0.06, q[1], cs * 0.2, 0, TAU); g.fill(); g.fillStyle = NIGHT; g.beginPath(); g.arc(q[0] + cs * 0.16, q[1] - cs * 0.06, cs * 0.18, 0, TAU); g.fill(); }
        const ev = site.ev.find(e => e.at === k && e.k !== 'night');
        if (ev) evIcon(g, ev.k, q[0], q[1], cs * 0.78, night);
        else if (k % 3 === 0 && k < site.season && !night) { g.fillStyle = K.alpha(INK, 0.85); g.font = '700 ' + Math.max(12, Math.round(cs * (big ? 0.55 : 0.48))) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k), q[0], q[1] + 1); }
        if (k === site.season) flagIcon(g, q[0], q[1], cs * 0.7);
        const nightEv = site.ev.find(e => e.at === k && e.k === 'night');
        if (nightEv && !ev) { g.strokeStyle = '#e8e2c8'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 2, y + cs - 3); g.lineTo(x + cs - 2, y + cs - 3); g.stroke(); }
      }
      return c;
    }
    function flagIcon(g, x, y, s) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.45); g.lineTo(x - s * 0.3, y - s * 0.45); g.stroke(); g.fillStyle = '#a83a2a'; g.beginPath(); g.moveTo(x - s * 0.28, y - s * 0.45); g.lineTo(x + s * 0.4, y - s * 0.25); g.lineTo(x - s * 0.28, y - s * 0.02); g.fill(); }
    function evIcon(g, k, x, y, s, night) {
      const ink = night ? '#efe8d2' : INK; g.save(); g.translate(x, y); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = Math.max(1.2, s * 0.09); g.lineCap = 'round'; g.lineJoin = 'round';
      if (k === 'rain' || k === 'brine') { g.beginPath(); g.arc(-s * 0.12, -s * 0.08, s * 0.2, Math.PI, 0); g.arc(s * 0.14, -s * 0.05, s * 0.16, Math.PI * 1.3, 0.2); g.lineTo(-s * 0.32, s * 0.08); g.closePath(); g.fillStyle = k === 'rain' ? '#7d93a8' : '#b9c3c0'; g.fill(); g.stroke(); g.strokeStyle = '#3b6aa6'; [-0.18, 0, 0.18].forEach(d => { g.beginPath(); g.moveTo(d * s, s * 0.18); g.lineTo(d * s - s * 0.06, s * 0.38); g.stroke(); }); }
      else if (k === 'train') { g.fillStyle = '#3a3a3a'; g.fillRect(-s * 0.4, -s * 0.12, s * 0.55, s * 0.3); g.fillRect(s * 0.05, -s * 0.32, s * 0.3, s * 0.5); g.fillRect(-s * 0.3, -s * 0.34, s * 0.1, s * 0.22); g.fillStyle = '#a83a2a'; g.beginPath(); g.arc(-s * 0.25, s * 0.25, s * 0.1, 0, TAU); g.arc(s * 0.2, s * 0.25, s * 0.1, 0, TAU); g.fill(); }
      else if (k === 'robbers') { g.fillStyle = '#2b2522'; g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.2, 0, 0, TAU); g.fill(); g.fillStyle = night ? NIGHT : '#f4ecd9'; g.beginPath(); g.ellipse(-s * 0.17, 0, s * 0.1, s * 0.07, 0, 0, TAU); g.ellipse(s * 0.17, 0, s * 0.1, s * 0.07, 0, 0, TAU); g.fill(); }
      else if (k === 'hi' || k === 'lo') { g.strokeStyle = '#2f6c96'; [-0.15, 0.12].forEach(d => { g.beginPath(); for (let i = 0; i <= 8; i++) { const xx = -s * 0.4 + i * s * 0.1, yy = d * s + Math.sin(i * 1.6) * s * 0.06; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }); g.fillStyle = '#2f6c96'; g.beginPath(); if (k === 'hi') { g.moveTo(s * 0.3, -s * 0.42); g.lineTo(s * 0.42, -s * 0.26); g.lineTo(s * 0.18, -s * 0.26); } else { g.moveTo(s * 0.3, s * 0.42); g.lineTo(s * 0.42, s * 0.26); g.lineTo(s * 0.18, s * 0.26); } g.fill(); }
      else if (k === 'thaw') { g.fillStyle = '#e0b64a'; g.beginPath(); g.arc(0, -s * 0.05, s * 0.16, 0, TAU); g.fill(); g.strokeStyle = '#e0b64a'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.24, -s * 0.05 + Math.sin(a) * s * 0.24); g.lineTo(Math.cos(a) * s * 0.36, -s * 0.05 + Math.sin(a) * s * 0.36); g.stroke(); } }
      g.restore();
    }
    // the markers on the track, a ghost where an action would take you, and who'd go before you
    function trackPieces(g) {
      const cs = Gm.cs, r = cs * 0.42, stack = {}, order = queue(S);
      S.P.forEach((p, k) => { const key = Math.round(disp.t[k] * 4); (stack[key] = stack[key] || []).push(k); });
      Object.keys(stack).forEach(key => stack[key].sort((a, b) => S.P[a].q - S.P[b].q));
      // fired events are crossed out
      S.site.ev.forEach((e, k) => { if (S.fired[k] >= 0 && e.k !== 'night') { const q = onTrack(e.at); g.strokeStyle = 'rgba(70,54,36,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(q[0] - cs * 0.36, q[1] + cs * 0.36); g.lineTo(q[0] + cs * 0.36, q[1] - cs * 0.36); g.stroke(); } });
      if (sel && sel.cost != null && current(S) >= 0) {
        const pi = current(S), t0 = S.P[pi].t, t1 = K.clamp(t0 + sel.cost, 0, S.site.season);
        g.strokeStyle = K.alpha(PAINT[pi % 4], 0.9); g.lineWidth = Math.max(3, cs * 0.18); g.lineCap = 'round'; g.beginPath();
        const a = Math.min(t0, t1), b = Math.max(t0, t1);
        for (let t = a; t <= b + 0.001; t += 0.25) { const q = onTrack(t); t === a ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
        g.stroke();
        // the ones who will go before you
        S.P.forEach((p, k) => { if (k === pi || p.done || p.t >= t1) return; const qq = onTrack(disp.t[k]); g.strokeStyle = '#fff3c4'; g.lineWidth = 2.5; g.beginPath(); g.arc(qq[0], qq[1] - 2, r + 4, 0, TAU); g.stroke(); });
      }
      Object.keys(stack).forEach(key => stack[key].forEach((k, j) => {
        const q = onTrack(disp.t[k]), p = S.P[k];
        marker(g, q[0] - j * 2, q[1] - 2 - j * Math.min(6, r * 0.5), r, k, nm(p)[0], { ring: !S.over && order[0] === k ? '#fff3c4' : null });
      }));
      // where your marker would land: lifted off the track toward the table, with the hours on it
      if (sel && sel.cost != null && current(S) >= 0) {
        const pi = current(S), t1 = K.clamp(S.P[pi].t + sel.cost, 0, S.site.season), q = onTrack(t1);
        const cx = Gm.rx + Gm.rw / 2, cy = Gm.ry + Gm.rh / 2, dx = q[0] - cx, dy = q[1] - cy;
        const side = Math.abs(dx) / Gm.rw > Math.abs(dy) / Gm.rh ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
        const room = Math.max(0, Math.min(Gm.tk * 0.9 + r, side[0] ? Math.min(q[0], Gm.w - q[0]) - r - 2 : Math.min(q[1], Gm.h - q[1]) - r - 2));
        const gx = q[0] + side[0] * room, gy = q[1] + side[1] * room;
        g.strokeStyle = K.alpha(PAINT[pi % 4], 0.95); g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(gx, gy); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#fff3c4'; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1] - 2, r * 0.55, 0, TAU); g.stroke();
        marker(g, gx, gy, r * 1.08, pi, '+' + sel.cost, { ring: '#fff3c4' });
      }
    }
    // one tile of the site
    function tile(g, t, i, odds) {
      const q = tileXY(i), s = Gm.s, x = q[0], y = q[1], site = S.site, reg = site.region, m = 1.5;
      if (t.blk) { block(g, t, i, x, y, s); return; }
      // the slab and its edge
      g.fillStyle = 'rgba(0,0,0,.28)'; K.rr(g, x + m + 1, y + m + 2, s - 2 * m, s - 2 * m, 4); g.fill();
      const surf = t.L.length ? t.L[0] : 'loam', sc = t.stele || t.camp ? '#cdbf9c' : SOIL[surf].c;
      g.fillStyle = K.mix(sc, '#000000', 0.35); K.rr(g, x + m, y + m + s * 0.04, s - 2 * m, s - 2 * m, 4); g.fill();
      g.fillStyle = sc; K.rr(g, x + m, y + m, s - 2 * m, s - 2 * m - s * 0.03, 4); g.fill();
      speckle(g, x + m + 2, y + m + 2, s - 2 * m - 4, s - 2 * m - 6, surf, i, Math.round(s * 0.5));
      if (t.rough && !t.x) roughMarks(g, reg, x, y, s, i);
      if (t.camp) { tent(g, x, y, s); return; }
      if (t.stele) { stele(g, t, x, y, s); return; }
      // the pit: the walls show each layer taken off
      if (t.x > 0) {
        // walls in perspective: the far wall in shadow, the near wall in light; each layer a band
        const n = t.x, step = Math.min(s * 0.1, s * 0.34 / n), o = k => s * 0.08 + k * step;
        const shade = [0.42, 0.3, 0.12, -0.06];                 // top, left, right, bottom
        for (let k = 0; k < n; k++) {
          const a = o(k), b = o(k + 1), soil = SOIL[t.L[k]].c, A = [x + a, y + a, x + s - a, y + s - a], Bq = [x + b, y + b, x + s - b, y + s - b];
          const walls = [[[A[0], A[1]], [A[2], A[1]], [Bq[2], Bq[1]], [Bq[0], Bq[1]]], [[A[0], A[1]], [Bq[0], Bq[1]], [Bq[0], Bq[3]], [A[0], A[3]]], [[A[2], A[1]], [A[2], A[3]], [Bq[2], Bq[3]], [Bq[2], Bq[1]]], [[A[0], A[3]], [Bq[0], Bq[3]], [Bq[2], Bq[3]], [A[2], A[3]]]];
          walls.forEach((wl, j) => { pathPoly(g, wl); g.fillStyle = shade[j] > 0 ? K.mix(soil, '#000000', shade[j] + k * 0.04) : K.mix(soil, '#ffffff', -shade[j]); g.fill(); });
          if (t.L[k] === 'peat' || t.L[k] === 'loam' || t.L[k] === 'fill') rootLines(g, x + a, y + a, s - 2 * a, step, i * 7 + k);
        }
        const ins = o(n), sz = s - 2 * ins;
        const fl = t.x < t.L.length ? t.L[t.x] : null;
        g.fillStyle = fl ? K.mix(SOIL[fl].c, '#000000', 0.12 + n * 0.03) : '#4b4743'; g.fillRect(x + ins, y + ins, sz, sz);
        if (fl) speckle(g, x + ins, y + ins, sz, sz, fl, i * 3 + t.x, Math.round(sz * 0.4));
        else { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + ins + 2, y + ins + sz * 0.4); g.lineTo(x + ins + sz - 2, y + ins + sz * 0.6); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + ins, y + ins, sz, Math.max(2, step * 0.6));
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(x + s * 0.08 + 0.5, y + s * 0.08 + 0.5, s - s * 0.16 - 1, s - s * 0.16 - 1);
        if (t.sh) { g.strokeStyle = '#8a6136'; g.lineWidth = Math.max(2, s * 0.05); g.strokeRect(x + s * 0.09, y + s * 0.09, s * 0.82, s * 0.82); g.strokeStyle = '#5a3c1e'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + s * 0.09, y + s * 0.09); g.lineTo(x + s * 0.2, y + s * 0.2); g.moveTo(x + s * 0.91, y + s * 0.09); g.lineTo(x + s * 0.8, y + s * 0.2); g.moveTo(x + s * 0.09, y + s * 0.91); g.lineTo(x + s * 0.2, y + s * 0.8); g.moveTo(x + s * 0.91, y + s * 0.91); g.lineTo(x + s * 0.8, y + s * 0.8); g.stroke(); }
      }
      // a stain on the top layer: dark earth with flecks of charcoal and rust
      if (stained(t) && !t.fl) {
        const ins = t.x > 0 ? s * 0.08 + t.x * Math.min(s * 0.1, s * 0.34 / t.x) : s * 0.12, c = [x + s / 2, y + s / 2], rr = (s / 2 - ins) * 0.8, rg = K.rng('st' + i + ':' + t.x);
        g.fillStyle = 'rgba(28,18,10,.5)'; g.beginPath(); for (let k = 0; k <= 10; k++) { const a = k / 10 * TAU, d = rr * (0.62 + rg() * 0.38); k ? g.lineTo(c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.9) : g.moveTo(c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.9); } g.closePath(); g.fill();
        for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 ? '#1a120b' : '#a5482a'; g.beginPath(); g.arc(c[0] + (rg() - 0.5) * rr * 1.3, c[1] + (rg() - 0.5) * rr * 1.2, 0.8 + rg() * s * 0.025, 0, TAU); g.fill(); }
      }
      if (t.low) { g.strokeStyle = 'rgba(47,108,150,.75)'; g.lineWidth = 1.4; g.beginPath(); for (let k = 0; k <= 6; k++) { const xx = x + s * 0.18 + k * s * 0.11, yy = y + s * 0.86 + (k % 2 ? -2 : 1); k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }
      if (t.fl) {
        const ins = t.x > 0 ? s * 0.08 : s * 0.06;
        g.fillStyle = 'rgba(58,108,146,.72)'; g.fillRect(x + ins, y + ins, s - 2 * ins, s - 2 * ins);
        g.strokeStyle = 'rgba(220,240,255,.55)'; g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { const yy = y + s * (0.32 + k * 0.18); g.beginPath(); g.moveTo(x + s * 0.22, yy); g.quadraticCurveTo(x + s * 0.4, yy - 3, x + s * 0.55, yy); g.quadraticCurveTo(x + s * 0.7, yy + 3, x + s * 0.8, yy); g.stroke(); }
      }
      if (t.lamp) { const gl = g.createRadialGradient(x + s / 2, y + s / 2, 2, x + s / 2, y + s / 2, s * 1.4); gl.addColorStop(0, 'rgba(255,214,120,.35)'); gl.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gl; g.fillRect(x - s, y - s, s * 3, s * 3); lampIcon(g, x + s * 0.2, y + s * 0.22, s * 0.3); }
      if (site.dark && !t.lamp) { g.fillStyle = 'rgba(12,10,8,.16)'; g.fillRect(x + m, y + m, s - 2 * m, s - 2 * m); }
      // the help of odds
      if (odds && diggable(t) && !t.snd) { const p = odds.p[i]; g.fillStyle = 'rgba(255,240,180,' + (p * 0.5).toFixed(2) + ')'; K.rr(g, x + 4, y + 4, s - 8, s - 8, 4); g.fill(); }
      // tags: how many finds lie around an open pit; what a sounding found
      const fs = Math.max(12, Math.round(s * (F.root.classList.contains('bt-big') ? 0.34 : 0.28)));
      if (opened(t)) { const n = count(S, i); tag(g, x + s - fs * 0.62 - 2, y + fs * 0.62 + 2, fs, String(n), n ? '#fbf3dc' : 'rgba(251,243,220,.6)'); }
      if (t.snd && diggable(t)) {
        const px = x + fs * 0.55 + 2, py = y + fs * 0.6 + 2;
        if (t.f) { const d = t.f.d - t.x + 1; peg(g, px, py, fs, '#a83a2a'); g.fillStyle = '#fff8ea'; g.font = '700 ' + Math.round(fs * 0.8) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(d), px + fs * 0.32, py - fs * 0.05); }
        else { g.strokeStyle = 'rgba(40,28,16,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px - fs * 0.25, py - fs * 0.25); g.lineTo(px + fs * 0.25, py + fs * 0.25); g.moveTo(px + fs * 0.25, py - fs * 0.25); g.lineTo(px - fs * 0.25, py + fs * 0.25); g.stroke(); }
      }
    }
    function tag(g, x, y, fs, text, bg) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(x + 1, y + 1.5, fs * 0.58, 0, TAU); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(x, y, fs * 0.58, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); g.fillStyle = INK; g.font = '700 ' + fs + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1); }
    function peg(g, x, y, fs, col) { g.strokeStyle = '#3b2a18'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - fs * 0.25, y + fs * 0.5); g.lineTo(x - fs * 0.25, y - fs * 0.5); g.stroke(); g.fillStyle = col; g.beginPath(); g.moveTo(x - fs * 0.25, y - fs * 0.5); g.lineTo(x + fs * 0.75, y - fs * 0.5); g.lineTo(x + fs * 0.6, y + fs * 0.05); g.lineTo(x + fs * 0.75, y + fs * 0.4); g.lineTo(x - fs * 0.25, y + fs * 0.4); g.closePath(); g.fill(); }
    function rootLines(g, x, y, sz, step, seed) { const r = K.rng('rt' + seed); g.strokeStyle = 'rgba(40,26,12,.55)'; g.lineWidth = 0.8; for (let k = 0; k < 2; k++) { const sx = x + r() * sz, sy = y + r() * Math.max(2, step); g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + (r() - 0.5) * 8, sy + step * 0.5, sx + (r() - 0.5) * 6, sy + step); g.stroke(); } }
    function roughMarks(g, reg, x, y, s, i) {
      const r = K.rng('rg' + i);
      for (let k = 0; k < 4; k++) {
        const px = x + s * (0.2 + r() * 0.6), py = y + s * (0.2 + r() * 0.6);
        if (reg === 'barrow') { g.fillStyle = 'rgba(250,252,255,.85)'; g.beginPath(); g.ellipse(px, py, s * 0.12, s * 0.06, 0, 0, TAU); g.fill(); }
        else if (reg === 'tide') { g.strokeStyle = 'rgba(60,90,110,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px - s * 0.08, py); g.quadraticCurveTo(px, py - 3, px + s * 0.08, py); g.stroke(); }
        else { g.fillStyle = 'rgba(70,64,58,.55)'; g.beginPath(); g.moveTo(px - s * 0.06, py + s * 0.03); g.lineTo(px, py - s * 0.05); g.lineTo(px + s * 0.07, py + s * 0.03); g.fill(); }
      }
    }
    function tent(g, x, y, s) {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(x + s * 0.12, y + s * 0.82); g.lineTo(x + s * 0.92, y + s * 0.82); g.lineTo(x + s * 0.62, y + s * 0.3); g.fill();
      g.fillStyle = '#e9dcb8'; g.beginPath(); g.moveTo(x + s * 0.1, y + s * 0.8); g.lineTo(x + s * 0.5, y + s * 0.2); g.lineTo(x + s * 0.9, y + s * 0.8); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#6b5636'; g.beginPath(); g.moveTo(x + s * 0.42, y + s * 0.8); g.lineTo(x + s * 0.5, y + s * 0.48); g.lineTo(x + s * 0.58, y + s * 0.8); g.fill();
      g.strokeStyle = INK; g.beginPath(); g.moveTo(x + s * 0.5, y + s * 0.2); g.lineTo(x + s * 0.5, y + s * 0.06); g.stroke(); g.fillStyle = '#a83a2a'; g.beginPath(); g.moveTo(x + s * 0.5, y + s * 0.06); g.lineTo(x + s * 0.68, y + s * 0.1); g.lineTo(x + s * 0.5, y + s * 0.15); g.fill();
      g.fillStyle = INK; g.font = '700 ' + Math.max(12, Math.round(s * 0.2)) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (s >= 46) g.fillText('Camp', x + s / 2, y + s * 0.97);
    }
    function stele(g, t, x, y, s) {
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + s * 0.55, y + s * 0.84, s * 0.32, s * 0.08, 0, 0, TAU); g.fill();
      const sx = x + s * 0.28, sy = y + s * 0.14, sw = s * 0.44, sh = s * 0.7;
      g.fillStyle = '#8f8a80'; g.beginPath(); g.moveTo(sx, sy + sh); g.lineTo(sx, sy + sw * 0.4); g.quadraticCurveTo(sx + sw / 2, sy - sw * 0.2, sx + sw, sy + sw * 0.4); g.lineTo(sx + sw, sy + sh); g.closePath(); g.fill();
      g.fillStyle = '#aaa59a'; g.fillRect(sx + 2, sy + sw * 0.4, sw * 0.18, sh - sw * 0.4);
      g.strokeStyle = '#4c473f'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { const yy = sy + sh * 0.32 + k * sh * 0.12; g.beginPath(); g.moveTo(sx + sw * 0.18, yy); for (let j = 1; j <= 4; j++) g.lineTo(sx + sw * (0.18 + j * 0.16), yy + (j % 2 ? -2 : 1)); g.stroke(); }
      if (t.read.length) { g.fillStyle = '#fbf3dc'; g.beginPath(); g.arc(x + s * 0.82, y + s * 0.2, s * 0.1, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + s * 0.77, y + s * 0.2); g.lineTo(x + s * 0.81, y + s * 0.25); g.lineTo(x + s * 0.88, y + s * 0.15); g.stroke(); }
    }
    function lampIcon(g, x, y, s) { g.strokeStyle = '#2b2018'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - s * 0.6); g.lineTo(x, y - s * 0.3); g.stroke(); g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(x - s * 0.22, y - s * 0.3); g.lineTo(x + s * 0.22, y - s * 0.3); g.lineTo(x + s * 0.16, y + s * 0.2); g.lineTo(x - s * 0.16, y + s * 0.2); g.closePath(); g.fill(); g.stroke(); }
    // what cannot be dug: an unfinished giant, a salt pillar, a fallen wall
    function block(g, t, i, x, y, s) {
      const reg = S.site.region, w = S.site.w, same = j => j >= 0 && S.site.T[j] && S.site.T[j].blk === t.blk;
      const l = i % w > 0 && same(i - 1), r = i % w < w - 1 && same(i + 1), u = same(i - w), d = same(i + w);
      const col = reg === 'mine' ? '#dcd6ca' : reg === 'barrow' ? '#8e959a' : reg === 'quarry' ? '#b3aa98' : '#8b7d6c';
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 3, y + 5, s - 2, s - 2);
      const x0 = x + (l ? 0 : s * 0.08), y0 = y + (u ? 0 : s * 0.08), x1 = x + s - (r ? 0 : s * 0.08), y1 = y + s - (d ? 0 : s * 0.08);
      g.fillStyle = K.mix(col, '#000000', 0.3); g.fillRect(x0, y0 + s * 0.05, x1 - x0, y1 - y0);
      g.fillStyle = col; g.fillRect(x0, y0, x1 - x0, y1 - y0 - s * 0.03);
      const rr = K.rng('bk' + i); g.strokeStyle = 'rgba(60,50,40,.45)'; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) { const px = x0 + rr() * (x1 - x0), py = y0 + rr() * (y1 - y0); g.beginPath(); g.moveTo(px, py); g.lineTo(px + 4, py + 2); g.stroke(); }
      if (reg === 'quarry' && !l && !u) { // the giant's head: brow, closed eye, nose
        g.strokeStyle = 'rgba(50,40,30,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + s * 0.5, y + s * 0.5, s * 0.3, Math.PI * 0.95, Math.PI * 2.05); g.moveTo(x + s * 0.32, y + s * 0.45); g.quadraticCurveTo(x + s * 0.4, y + s * 0.5, x + s * 0.47, y + s * 0.45); g.moveTo(x + s * 0.55, y + s * 0.45); g.quadraticCurveTo(x + s * 0.62, y + s * 0.5, x + s * 0.69, y + s * 0.45); g.moveTo(x + s * 0.5, y + s * 0.5); g.lineTo(x + s * 0.46, y + s * 0.64); g.lineTo(x + s * 0.53, y + s * 0.64); g.moveTo(x + s * 0.42, y + s * 0.74); g.lineTo(x + s * 0.58, y + s * 0.74); g.stroke();
      } else if (reg === 'mine') { g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 4; k++) { const px = x0 + rr() * (x1 - x0 - 6), py = y0 + rr() * (y1 - y0 - 8); pathPoly(g, [[px, py + 6], [px + 3, py], [px + 6, py + 6]]); g.fill(); } }
    }
    // ---- moving pictures
    function liftFx(g, e) {
      const q = tileXY(e.at), s = Gm.s, k = e.k2, ins = s * 0.1;
      g.save(); g.globalAlpha = Math.max(0, 1 - k * 1.1); g.translate(q[0] + s / 2 + k * s * 0.3, q[1] + s / 2 - k * s * 0.8); g.rotate(k * 0.35);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-s / 2 + ins + 3, -s / 2 + ins + 5, s - 2 * ins, s - 2 * ins);
      g.fillStyle = SOIL[e.soil].c; g.fillRect(-s / 2 + ins, -s / 2 + ins, s - 2 * ins, s - 2 * ins);
      g.fillStyle = K.mix(SOIL[e.soil].c, '#000', 0.35); g.fillRect(-s / 2 + ins, s / 2 - ins, s - 2 * ins, s * 0.07);
      speckle(g, -s / 2 + ins, -s / 2 + ins, s - 2 * ins, s - 2 * ins, e.soil, e.at, 12);
      g.restore();
      if (e.how === 'brush') { g.fillStyle = 'rgba(255,240,210,' + (0.5 * (1 - k)) + ')'; for (let j = 0; j < 6; j++) { const a = j + k * 4; g.beginPath(); g.arc(q[0] + s / 2 + Math.cos(a) * s * 0.4 * k, q[1] + s / 2 + Math.sin(a) * s * 0.3 * k, 1.5, 0, TAU); g.fill(); } }
    }
    function findFx(g, e) {
      const q = tileXY(e.at), s = Gm.s, k = e.k2, up = Math.min(1, k * 2.2);
      const x = q[0] + s / 2, y = q[1] + s / 2 - up * s * 0.9;
      g.save(); g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
      g.fillStyle = 'rgba(255,246,220,.9)'; g.beginPath(); g.arc(x, y, s * 0.55, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      drawFind(g, e.f, x, y, s * 0.82, STORY);
      g.restore();
    }
    function popFx(g, e) { const k = e.k2; g.save(); g.globalAlpha = 1 - k; g.fillStyle = e.col || '#fff3c4'; g.font = '700 ' + Math.max(13, Math.round(Gm.s * 0.3)) + 'px Georgia, serif'; g.textAlign = 'center'; g.fillText(e.text, e.x, e.y - k * Gm.s * 0.6); g.restore(); }

    const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    let after = null;
    // turn what happened into movement; then the next turn
    function animate(out, pi, was) {
      const p = S.P[pi], sp = speed(), from = disp.t[pi];
      out.forEach(e => {
        if (e.k === 'walk') { if (sp) fx.push({ k: 'walkfx', p: pi, path: e.path, t: 0, dur: (110 + 95 * e.path.length) * sp / 1000 }); sfx('step'); }
        if (e.k === 'layer') { if (sp) fx.push({ k: 'layer', at: e.at, soil: e.soil, how: e.how, t: 0, dur: 0.55 * Math.max(0.6, sp) }); sfx(e.how === 'brush' ? 'brush' : 'spade'); }
        if (e.k === 'find') {
          if (sp) fx.push({ k: 'find', at: e.at, f: Object.assign({ exp: setup.exp, parts: S.site.parts }, e.f), t: 0, dur: 1.2 * Math.max(0.7, sp) });
          F.later(() => { F.play(e.f.c === 'relic' ? 'win' : 'star', { loud: 0.8 }); }, 160 * sp);
          if (S.P[e.p].kind === 'human') F.say('Found ' + findName(e.f) + (e.f.cond === 2 ? ', whole' : ', chipped'));
        }
        if (e.k === 'sound') sfx('tap3');
        if (e.k === 'read') { F.play('card'); if (S.P[pi].kind === 'human') F.flash('+' + (e.first ? 3 : 1) + ' notes', 900, 0.4); }
        if (e.k === 'sell') { F.play('coin'); flashFx(pi, '−' + e.back + 'h'); }
        if (e.k === 'trade') F.play('card');
        if (e.k === 'shore' || e.k === 'repair' || e.k === 'pump') F.play(e.k === 'pump' ? 'pour' : 'thud');
        if (e.k === 'broke' && S.P[e.p].kind === 'human') F.flash('Your spade is bent: dig costs 2h more until you repair it', 1800, 0.35);
        if (e.k === 'wind') { F.play('pop'); F.flash('Three hours back', 1100, 0.4); }
        if (e.k === 'event') eventFx(e);
      });
      // the marker glides along the track
      if (sp && Math.abs(p.t - from) > 0.01) fx.push({ k: 'glide', p: pi, a: from, b: p.t, t: 0, dur: (160 + 38 * Math.abs(p.t - from)) * sp / 1000 });
      else disp.t[pi] = p.t;
      if (!sp) { disp.at[pi] = p.at; }
      sfx('clack', 0.16 * sp);
      after = () => { disp.t = S.P.map(q => q.t); disp.at = S.P.map(q => q.at); busy = false; hud(); draw(); F.later(next, 60 + 160 * sp); };
      hud();
      if (fx.length) L.start(); else { const a = after; after = null; a(); }
    }
    function flashFx(pi, text) { const q = onTrack(S.P[pi].t); fx.push({ k: 'pop', text, x: q[0], y: q[1] - 10, t: 0, dur: 0.9 }); L.start(); }
    function eventFx(e) {
      const k = e.e.k, you = S.P[e.p].kind === 'human' && S.P.filter(q => q.kind === 'human').length === 1, who = you ? 'you' : nm(S.P[e.p]), Who = you ? 'You' : who, v = (a, b) => (you ? b : a);
      const what = { night: 'Nightfall: deep pits without props cave in', rain: 'Rain: pits flood. ' + Who + ' ' + v('loses', 'lose') + ' an hour', brine: 'Brine: pits flood. ' + Who + ' ' + v('loses', 'lose') + ' an hour', thaw: 'The thaw: ice turns to mud', hi: 'High tide: the low ground floods', lo: 'Low tide: the low ground drains',
        train: 'Supply train: ' + Who + ' ' + v('gets', 'get') + ' ' + (KIT[e.e.arg] ? (S.P[e.p].kit.indexOf(e.e.arg) >= 0 && e.e.arg ? 'a ' + KIT[e.e.arg].n.toLowerCase() : 'supplies') : 'supplies'), robbers: e.e.took ? 'Robbers take ' + (you ? 'your' : who + '’s') + ' ' + findName(e.e.took).toLowerCase() : 'Robbers find nothing on ' + who }[k];
      F.flash(what, 1700, 0.3);
      F.play({ night: 'tock', rain: 'pour', brine: 'pour', thaw: 'slide', hi: 'pour', lo: 'slide', train: 'go', robbers: 'bad' }[k] || 'tick');
      if (e.hit && e.hit.length && speed()) e.hit.forEach(j => { const q = tileXY(j); fx.push({ k: 'pop', text: k === 'night' ? '▾' : '≈', col: k === 'night' ? '#ffd9a0' : '#bfe3ff', x: q[0] + Gm.s / 2, y: q[1] + Gm.s / 2, t: 0, dur: 0.9 }); });
    }
    function step(dt) {
      fx = fx.filter(e => {
        e.t += dt; const k = Math.min(1, e.t / e.dur); e.k2 = k;
        if (e.k === 'glide') disp.t[e.p] = e.a + (e.b - e.a) * ease(k);
        if (e.k === 'walkfx') { const n = e.path.length - 1, u = ease(k) * n, j = Math.min(n - 1, Math.floor(u)), f = u - j, a = tileXY(e.path[Math.max(0, j)]), b = tileXY(e.path[Math.min(n, j + 1)]); disp.at[e.p] = n ? [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] : e.path[0]; }
        return e.t < e.dur;
      });
      draw();
      if (!fx.length) { L.stop(); if (after) { const a = after; after = null; a(); } }
    }

    // ---- what you can do: the line and the bar
    function hud() {
      if (!S) return;
      const top = F.q('.bt-top'), cur = S.over ? -1 : current(S);
      top.innerHTML = S.P.map((p, k) => {
        const sc = score(S, k).total, shape = SHAPES[k % 4], col = PAINT[k % 4];
        const svg = { disc: '<circle cx="9" cy="9" r="7.5"/>', square: '<rect x="2" y="2" width="14" height="14" rx="3"/>', hex: '<path d="M9 1.5l6.5 3.75v7.5L9 16.5l-6.5-3.75v-7.5z"/>', tri: '<path d="M9 1.5l7.5 14h-15z"/>' }[shape];
        return `<button class="bt-chip" role="listitem" data-p="${k}"${k === cur ? ' aria-current="true"' : ''}${p.done ? ' data-done="1"' : ''} title="${K.esc(nm(p))}" aria-label="${K.esc(nm(p))}, ${p.t} hours, ${sc} points"><svg viewBox="0 0 18 18" aria-hidden="true"><g fill="${col}" stroke="rgba(0,0,0,.35)">${svg}</g></svg><b>${K.esc(nm(p))}</b><span class="bt-h">${p.done ? 'done' : p.t + 'h'}</span><span class="bt-pts">${sc}</span></button>`;
      }).join('');
      const q = S.over ? [] : queue(S), t0 = q.length ? S.P[q[0]].t : 0;
      F.q('.bt-order').innerHTML = q.length ? '<b>Who goes next</b>' + q.map((k, j) => '<div><svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7.5" fill="' + PAINT[k % 4] + '"/></svg>' + K.esc(nm(S.P[k])) + '<span>' + S.P[k].t + 'h' + (j ? ' · +' + (S.P[k].t - t0) : '') + '</span></div>').join('') : '';
      bar(); line();
    }
    const findName = f => { if (f.c === 'relic') { const e = setup && setup.exp ? expOf(setup.exp) : null; return e ? 'a part of the ' + e.relic.name.replace(/^The /, '') : 'a relic part'; } if (f.tool) return (STORY.tools[f.tool] || [f.tool])[0]; const r = STORY.finds[S ? S.site.region : 'quarry'] || STORY.finds.quarry; return (r[f.c] || [f.c])[0]; };
    function bar() {
      const b = F.q('.bt-bar'), cur = S.over ? -1 : current(S), p = cur >= 0 ? S.P[cur] : null, my = mine();
      if (S.over) { b.innerHTML = `<button class="ck-tool go" data-tool="result">${K.icon('star')}<span>Result</span></button><button class="ck-tool" data-tool="again">${K.icon('restart')}<span>Again</span></button><button class="ck-tool" data-tool="map">${K.icon('grid')}<span>Expeditions</span></button>`; return; }
      if (my && sel && sel.k === 'walk') { b.innerHTML = `<button class="ck-tool go" data-tool="go-walk" aria-pressed="true">${ic('walk')}<span>Walk · ${sel.cost}h</span></button><button class="ck-tool" data-tool="cancel">${ic('cancel')}<span>Cancel</span></button>`; return; }
      const o = cur >= 0 ? options(S, cur) : [], by = k => o.find(x => x.k === k);
      const tools = ['dig', 'brush', 'sound'];
      const extra = ['read', 'pump', 'shore', 'repair'].find(k => by(k)) || (by('sell') ? 'sell' : by('wind') ? 'wind' : 'wait');
      tools.push(extra);
      let h = tools.map(k => { const x = k === 'sell' ? by('sell') : by(k), cost = x ? (k === 'sell' ? '' : x.cost + 'h') : ''; return `<button class="ck-tool" data-tool="${k}"${!my || !x ? ' disabled' : ''}${sel && sel.a && sel.a.k === k ? ' aria-pressed="true"' : ''}>${ic(k)}<span>${LABEL[k]}</span><small>${cost}</small></button>`; }).join('');
      h += `<button class="ck-tool" data-tool="bag">${ic('bag')}<span>Finds</span><small>${p && p.kind === 'human' ? p.bag.length : (human() >= 0 ? S.P[human()].bag.length : '')}</small></button>`;
      b.innerHTML = h;
    }
    function line() {
      const el = F.q('.bt-line'); if (!S) return;
      if (S.over) { el.textContent = S.why === 'relic' ? 'The relic is complete. The dig is over.' : 'The season is over.'; return; }
      const cur = current(S), p = S.P[cur];
      if (!mine()) { el.innerHTML = '<span class="bt-who-now">' + K.esc(nm(p)) + '</span> ' + (busy && p.kind === 'ai' ? 'is working…' : ''); return; }
      if (sel && sel.cost != null) { el.innerHTML = preview(sel.label, sel.cost); return; }
      el.innerHTML = '<b>' + K.esc(nm(p)) + '</b> · hour ' + p.t + ' of ' + S.site.season + ' · ' + tileInfo(p.at);
    }
    // what an action does to the order: where your marker would go, who goes before you
    function preview(label, cost) {
      const pi = current(S), p = S.P[pi], t1 = K.clamp(p.t + cost, 0, S.site.season);
      const first = S.P.map((q, k) => k).filter(k => k !== pi && !S.P[k].done && S.P[k].t < t1).sort((a, b) => S.P[a].t - S.P[b].t);
      const pass = S.site.ev.filter((e, k) => S.fired[k] < 0 && e.at > p.t && e.at <= t1).map(e => EVN[e.k]);
      let h = '<b>' + K.esc(label) + '</b> · ' + (cost >= 0 ? cost + 'h' : '−' + -cost + 'h') + ' → hour ' + t1 + '. ';
      h += first.length ? 'Then ' + first.map(k => K.esc(nm(S.P[k])) + ' <span class="bt-gap">+' + (t1 - S.P[k].t) + 'h</span>').join(', ') + ' before you.' : 'You go again.';
      if (pass.length) h += ' <span class="bt-pass">You pass: ' + pass.join(', ') + '.</span>';
      return h;
    }
    function tileInfo(i) {
      const t = S.site.T[i];
      if (t.camp) return 'Camp: sell, trade, repair for 1h';
      if (t.stele) return t.read.length ? 'A lettered stone (read)' : 'A lettered stone: read it for notes';
      if (t.blk) return 'Solid stone';
      if (t.x >= t.L.length) return 'Dug to the bottom';
      let s = SOIL[top(t)].n + ', layer ' + (t.x + 1) + ' of ' + t.L.length;
      if (stained(t)) s += ' · <b>stained</b>';
      if (opened(t)) s += ' · ' + count(S, i) + ' around';
      if (t.snd) s += t.f ? ' · a find ' + (t.f.d - t.x + 1) + ' down' : ' · nothing here';
      if (t.fl) s += ' · flooded'; if (t.sh) s += ' · shored';
      return s;
    }
    function select(o) { sel = o; hud(); draw(); }
    function tool(k) {
      if (k === 'bag') { bagSheet(human() >= 0 ? human() : 0); return; }
      if (k === 'result') { over(); return; }
      if (k === 'again') { again(); return; }
      if (k === 'map') { mapSheet(); return; }
      if (k === 'cancel') { select(null); return; }
      if (k === 'go-walk') { if (sel && sel.k === 'walk') doHuman({ k: 'walk', to: sel.tile }); return; }
      if (!mine()) return;
      const pi = current(S), o = options(S, pi);
      if (k === 'sell') { sellSheet(); return; }
      const x = o.find(q => q.k === k); if (!x) return;
      const a = { k };
      if (P.confirm && !(sel && sel.a && sel.a.k === k)) { select({ k: 'act', a, cost: x.cost, label: LABEL[k], tile: S.P[pi].at }); F.play('tap'); return; }
      doHuman(a);
    }
    F.on(F.q('.bt-bar'), 'click', e => { const b = e.target.closest('[data-tool]'); if (b && !b.disabled) tool(b.dataset.tool); });
    // without confirming: the preview shows while the finger is down
    F.on(F.q('.bt-bar'), 'pointerdown', e => { const b = e.target.closest('[data-tool]'); if (!b || b.disabled || P.confirm || !mine()) return; const o = options(S, current(S)).find(q => q.k === b.dataset.tool); if (o) { sel = { k: 'act', a: { k: o.k }, cost: o.cost, label: LABEL[o.k], tile: S.P[current(S)].at }; line(); draw(); } });
    F.on(F.q('.bt-bar'), 'pointerleave pointercancel', () => { if (!P.confirm && sel && sel.k === 'act') select(null); });
    F.on(F.q('.bt-top'), 'click', e => { const b = e.target.closest('[data-p]'); if (b) bagSheet(+b.dataset.p); });
    F.on(F.panel, 'pointerdown', () => { if (P.amb && F.soundOn && !amb) ambience(true); }, { passive: true });

    function tapTile(i) {
      if (i < 0 || !S) return;
      cursor = -1;
      if (!mine()) { F.q('.bt-line').innerHTML = tileInfo(i); return; }
      const pi = current(S), p = S.P[pi];
      if (i === p.at) { select(null); F.q('.bt-line').innerHTML = '<b>Here</b> · ' + tileInfo(i); return; }
      const t = S.site.T[i];
      if (t.blk) { F.play('bad'); F.q('.bt-line').textContent = 'Solid stone: no way through.'; return; }
      const W = walks(S, p), c = W.cost[i];
      if (c >= 1e9 || c > S.site.season - p.t) { F.play('bad'); F.q('.bt-line').textContent = 'Not enough hours left to get there.'; return; }
      if (!P.confirm || (sel && sel.k === 'walk' && sel.tile === i)) { doHuman({ k: 'walk', to: i }); return; }
      F.play('tap');
      select({ k: 'walk', tile: i, cost: c, path: pathTo(W, i), label: 'Walk' });
      F.q('.bt-line').innerHTML = preview('Walk', c) + ' <span class="bt-tile">' + tileInfo(i) + '</span>';
    }
    F.off(K.drag(C.el, {
      down() { return true; },
      up(p) {
        if (p.moved || !Gm) return;
        // a marker on the track: that player's finds
        const hit = S.P.findIndex((q, k) => { const o = onTrack(disp.t[k]); return Math.hypot(o[0] - p.x, o[1] - p.y) < Gm.cs * 0.6; });
        const i = tileAt(p.x, p.y);
        if (i < 0 && hit >= 0) { bagSheet(hit); return; }
        tapTile(i);
      }
    }));
    function keys(k) {
      if (!S) return false;
      if (!F.q('.bt-say').hidden && (k === 'Enter' || k === ' ')) { sayNext(); return true; }
      const w = S.site.w, n = S.site.T.length;
      if (/^Arrow/.test(k)) { if (cursor < 0) cursor = S.P[Math.max(0, current(S))].at; const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -w, ArrowDown: w }[k], j = cursor + d; if (j >= 0 && j < n && !(d === -1 && cursor % w === 0) && !(d === 1 && cursor % w === w - 1)) cursor = j; F.q('.bt-line').innerHTML = tileInfo(cursor); draw(); return true; }
      if (k === 'Enter' || k === ' ') { if (sel && sel.k === 'act' && sel.a) { doHuman(sel.a); return true; } if (cursor >= 0) { tapTile(cursor); return true; } if (sel && sel.k === 'walk') { doHuman({ k: 'walk', to: sel.tile }); return true; } return false; }
      const map = { d: 'dig', b: 'brush', s: 'sound', r: 'read', p: 'pump', h: 'shore', m: 'repair', w: 'wait', f: 'bag' };
      if (map[k]) { tool(map[k] === 'wait' ? (options(S, current(S)).some(o => o.k === 'wait') ? 'wait' : '') : map[k]); return true; }
      return false;
    }

    // ---- words from the people on the dig, one line at a time
    function say(beats, done) {
      said = beats.slice(); sayDone = done || null;
      const box = F.q('.bt-say'); box.hidden = false; sayNext(true);
    }
    function sayNext(first) {
      const box = F.q('.bt-say');
      if (!first) F.play('card', { loud: 0.6 });
      const b = said.shift();
      if (!b) { box.hidden = true; const d = sayDone; sayDone = null; if (d) d(); else if (S && !busy && !S.over) next(); return; }
      const c = STORY.chars[b[0]] || {};
      box.dataset.who = b[0];
      box.querySelector('.bt-who').innerHTML = c.name ? '<b>' + K.esc(c.name) + '</b>' + (c.role ? ' <span>' + K.esc(c.role) + '</span>' : '') : '';
      box.querySelector('.bt-text').textContent = b[1];
      box.querySelector('[data-act="more"]').textContent = said.length ? 'Next' : 'Dig';
    }
    F.acts({ more: () => sayNext(), skip: () => { said = []; sayNext(); } });
    F.on(F.q('.bt-say'), 'click', e => { if (!e.target.closest('button')) sayNext(); });

    // ---- the end of a dig
    function over() {
      if (!S || !S.over) return;
      const me = human() >= 0 ? human() : 0, rank = ranking(S), e = setup.exp ? expOf(setup.exp) : null, sc = score(S, me);
      const rows = rank.map(k => [nm(S.P[k]) + (k === rank[0] ? ' ★' : ''), score(S, k).total + ' pts']);
      const parts = ['finds', 'relic', 'credit', 'sets', 'notes', 'time', 'debt'].filter(k => sc[k]).map(k => ({ finds: 'Finds', relic: 'Relic parts', credit: 'Most parts', sets: 'Sets', notes: 'Notes', time: 'Hours left', debt: 'Key debt' }[k] + ' ' + sc[k]));
      let html = '<p class="bt-break">' + K.esc(nm(S.P[me])) + ': ' + parts.join(' · ') + '</p>';
      let stars = null, title, buttons = [];
      const first = !ended; ended = true;
      if (e) {
        stars = starsOf(S, e.goal, me);
        html += '<p class="bt-goal">' + (goalMet(S, e.goal, me) ? '✓ ' : '✗ ') + K.esc(e.goal.text) + '</p>';
        if (first) record(e, stars, sc.total, me);
        title = stars ? e.name + ': won' : e.name + ': ' + nm(S.P[rank[0]]) + ' wins';
        const i = exps().indexOf(e), nx = exps()[i + 1];
        if (stars && e.finale) buttons.push({ label: 'Decide', go: true, run: () => { F.later(ending, 50); } });
        else if (stars && nx) buttons.push({ label: 'Next', go: true, icon: 'next', run: () => { F.later(() => onward(e, nx), 30); } });
        buttons.unshift({ label: 'Again', icon: 'restart', go: !stars, run: () => { F.later(again, 30); } });
      } else {
        const won = rank[0] === me && S.P[me].kind === 'human';
        title = S.P.filter(q => q.kind === 'human').length > 1 ? nm(S.P[rank[0]]) + ' wins' : won ? 'You win' : nm(S.P[rank[0]]) + ' wins';
        if (setup.daily && first) { const best = D.state.d[setup.daily]; if (best == null || sc.total > best) { D.state.d[setup.daily] = sc.total; D.save(); } K.daily(ID, sc.total + ' pts', { day: setup.daily, failed: !won }); }
        if (first) cabinet(me);
        buttons = [{ label: 'Again', icon: 'restart', run: () => { F.later(again, 30); } }, { label: 'Campaign', go: true, run: () => { F.later(() => startExp(exps()[K.clamp(P.at | 0, 0, exps().length - 1)].id), 30); } }];
      }
      if (first) F.play(rank[0] === me ? 'win' : 'lose');
      F.result({ title, stars, rows, html, buttons, party: rank[0] === me && first });
    }
    function record(e, stars, total, me) {
      const st = D.state;
      st.st.games++; if (stars) st.st.wins++;
      st.st.brush += S.P[me].st.brush; st.st.dig += S.P[me].st.dig;
      if (stars > (st.ex[e.id] || 0)) st.ex[e.id] = stars;
      if (stars && (st.best[e.id] == null || total > st.best[e.id])) st.best[e.id] = total;
      if (stars && e.kit && st.kit.indexOf(e.kit) < 0) { st.kit.push(e.kit); if (st.pick.length < STORY.regions[Math.min(5, e.r + 1)].slots) st.pick.push(e.kit); F.later(() => K.toast('New tool for the kit: ' + KIT[e.kit].n, 'success', 2600), 900); }
      if (stars && e.reck) { const pr = S.P[me].bag.filter(f => f.c === 'relic'); if (pr.length && pr.every(f => f.cond === 2)) st.seen['ri-' + e.reck] = 1; }
      cabinet(me, e);
      D.save();
    }
    function cabinet(me, e) {
      const st = D.state, reg = S.site.region;
      S.P[me].bag.forEach(f => { const id = f.c === 'relic' ? (e ? 'r-' + e.id : '') : f.tool ? 't-' + f.tool : 'f-' + reg + '-' + f.c; if (id) st.cab[id] = (st.cab[id] || 0) + 1; });
      D.save();
    }
    function onward(e, nx) {
      const beats = !D.state.seen[e.id + '-post'] ? e.post.slice() : [];
      D.state.seen[e.id + '-post'] = 1; D.save();
      startExp(nx.id, beats);
    }
    function again() { if (!setup) return; const su = setup; begin(su, []); }
    function ending() {
      const e = exps()[exps().length - 1];
      const post = e.post.slice(), all = ['wheel', 'hand', 'bob', 'key', 'case', 'spring'].every(k => D.state.seen['ri-' + k]);
      D.state.seen[e.id + '-post'] = 1; D.save();
      say(post, () => {
        F.sheet({ title: 'The Reckoner is whole', html: '<p class="bt-quiet">It ticks on the camp table. Sixty-one seconds a minute.</p>', stay: true,
          buttons: STORY.endings.map(en => ({ label: en.name + (en.need && !all ? ' (locked)' : ''), go: en.id === 'wind', run: () => { if (en.need && !all) { K.toast('Needs ' + en.need, 'info', 2400); return false; } D.state.end[en.id] = 1; D.save(); F.later(() => say(en.lines.concat([['note', en.title + '. ' + Object.keys(D.state.end).length + ' of ' + STORY.endings.length + ' endings found.']])), 60); } })) });
      });
    }

    // ---- sheets
    const unlocked = i => i === 0 || (D.state.ex[exps()[i - 1].id] || 0) > 0 || (D.state.ex[exps()[i].id] || 0) > 0;
    function mapSheet() {
      const cur = setup && setup.exp, total = exps().reduce((s, e) => s + (D.state.ex[e.id] || 0), 0);
      const html = '<p class="bt-quiet">' + total + ' of ' + exps().length * 3 + ' stars</p>' + STORY.regions.map((r, ri) => '<h3 class="bt-reg">' + K.esc(r.name) + ' <span>' + K.esc(r.place) + '</span></h3><div class="ck-cells bt-cells">' +
        exps().map((e, i) => ({ e, i })).filter(x => x.e.r === ri).map(({ e, i }) => { const st = D.state.ex[e.id] || 0, ok = unlocked(i); return `<button class="ck-cell${st ? ' done' : ''}" data-e="${e.id}"${e.id === cur ? ' aria-current="true"' : ''}${ok ? '' : ' disabled'} aria-label="${K.esc(e.name)}"><span class="bt-cn">${i + 1}</span>${st ? K.stars(st) : ok ? '' : K.icon('lock')}</button>`; }).join('') + '</div>').join('');
      const s = F.sheet({ title: 'Expeditions', html, full: true });
      s.body.addEventListener('click', ev => { const b = ev.target.closest('[data-e]'); if (b && !b.disabled) { s.close(); expSheet(expOf(b.dataset.e)); } });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function expSheet(e) {
      const r = STORY.regions[e.r], slots = r.slots, kit = D.state.kit;
      const riv = e.riv.map(c => { const ch = STORY.chars[c] || {}; return '<li><b>' + K.esc(ch.name || c) + '</b> · ' + K.esc(ch.role || '') + '</li>'; }).join('');
      const html = `<p class="bt-quiet">${K.esc(r.name)} · ${K.esc(r.rule)}</p><p><b>Goal:</b> ${K.esc(e.goal.text)}</p><ul class="bt-riv">${riv}</ul>` +
        (kit.length ? `<p class="bt-k">Kit · ${slots} ${slots > 1 ? 'tools' : 'tool'}</p><div class="ck-chips bt-kit">${kit.map(k => `<button class="ck-chip" data-k="${k}" aria-pressed="${D.state.pick.indexOf(k) >= 0}" title="${K.esc(KIT[k].d)}">${K.esc(KIT[k].n)}</button>`).join('')}</div><p class="bt-quiet bt-kitd"></p>` : '') +
        (D.state.best[e.id] != null ? `<p class="bt-quiet">Best: ${D.state.best[e.id]} points · ${K.stars(D.state.ex[e.id] || 0)}</p>` : '');
      const s = F.sheet({ title: (exps().indexOf(e) + 1) + '. ' + e.name, html, buttons: [{ label: D.state.ex[e.id] ? 'Dig again' : 'Start', go: true, run: () => { F.later(() => startExp(e.id), 30); } }] });
      s.body.addEventListener('click', ev => {
        const b = ev.target.closest('[data-k]'); if (!b) return;
        const k = b.dataset.k, pick = D.state.pick.filter(x => x !== k);
        if (pick.length === D.state.pick.length) { pick.push(k); while (pick.length > slots) pick.shift(); }
        D.state.pick = pick; D.save();
        s.qa('[data-k]').forEach(x => x.setAttribute('aria-pressed', pick.indexOf(x.dataset.k) >= 0));
        s.q('.bt-kitd').textContent = KIT[k].d;
      });
    }
    function bagSheet(k) {
      if (!S || !S.P[k]) return;
      const p = S.P[k], sc = score(S, k);
      const items = p.bag.map((f, i) => `<div class="bt-find"><canvas data-f="${i}" width="44" height="44"></canvas><div><b>${K.esc(findName(f))}</b><span>${f.c === 'relic' ? 'Relic part' : catName(f.c)} · ${valueOf(f)} ${valueOf(f) === 1 ? 'point' : 'points'}${f.cond === 1 ? ' · chipped' : ''}</span></div></div>`).join('');
      const kit = p.kit.length ? '<p class="bt-quiet">Kit: ' + p.kit.map(x => KIT[x].n).join(', ') + (p.wear >= 3 ? ' · spade bent' : '') + '</p>' : (p.wear >= 3 ? '<p class="bt-quiet">Spade bent</p>' : '');
      const ch = p.kind === 'ai' ? STORY.chars[p.char] : null;
      const html = (ch ? '<p class="bt-quiet">' + K.esc(ch.bio || '') + '</p>' : '') + kit +
        '<p class="bt-break">Finds ' + sc.finds + ' · Relic ' + (sc.relic + sc.credit) + ' · Sets ' + sc.sets + ' · Notes ' + sc.notes + ' · Hours left ' + sc.time + (sc.debt ? ' · Key ' + sc.debt : '') + ' = <b>' + sc.total + '</b></p>' +
        (items || '<p class="bt-quiet">No finds yet.</p>');
      const s = F.sheet({ title: nm(p) + ' · ' + p.t + 'h', html });
      s.qa('canvas[data-f]').forEach(cv => thumb(cv, Object.assign({ exp: setup.exp, parts: S.site.parts }, p.bag[+cv.dataset.f]), 44));
    }
    const catName = c => ({ pot: 'Pottery', met: 'Metal', bone: 'Bone', bead: 'Ornament', mark: 'Writing' }[c] || c);
    function thumb(cv, f, size) {
      const k = Math.min(2, window.devicePixelRatio || 1); cv.width = size * k; cv.height = size * k; cv.style.width = size + 'px'; cv.style.height = size + 'px';
      const g = cv.getContext('2d'); g.scale(k, k);
      g.fillStyle = '#efe6cf'; K.rr(g, 0, 0, size, size, 6); g.fill(); g.strokeStyle = 'rgba(70,54,36,.35)'; g.stroke();
      if (f.relicDraw) drawRelic(g, f.relicDraw, f.pal, size / 2, size / 2, size * 0.4, null, 1);
      else drawFind(g, f, size / 2, size / 2, size * 0.78, STORY);
    }
    function sellSheet() {
      const pi = current(S), p = S.P[pi], o = options(S, pi), st = S.site.stall;
      const rows = p.bag.map((f, i) => ({ f, i })).filter(x => x.f.c !== 'relic').map(({ f, i }) => `<div class="bt-find"><canvas data-f="${i}" width="44" height="44"></canvas><div><b>${K.esc(findName(f))}</b><span>${valueOf(f)} pts · ${catName(f.c)}</span></div><button class="ck-b sm" data-sell="${i}">Sell · back ${valueOf(f)}h</button>${st && o.some(x => x.k === 'trade' && x.i === i) ? `<button class="ck-b sm soft" data-trade="${i}">Trade</button>` : ''}</div>`).join('');
      const html = (st ? '<p class="bt-quiet">Teodor’s stall has ' + K.esc(findName(st).toLowerCase()) + ' (' + catName(st.c).toLowerCase() + ', 2 pts) to trade for one of yours. Selling takes an hour and gives back the find’s worth in hours.</p>' : '') + (rows || '<p class="bt-quiet">Nothing to sell.</p>');
      const s = F.sheet({ title: 'At camp', html });
      s.qa('canvas[data-f]').forEach(cv => thumb(cv, p.bag[+cv.dataset.f], 44));
      s.body.addEventListener('click', ev => { const b = ev.target.closest('[data-sell],[data-trade]'); if (!b) return; s.close(); if (b.dataset.sell != null) doHuman({ k: 'sell', i: +b.dataset.sell }); else doHuman({ k: 'trade', i: +b.dataset.trade }); });
    }
    // the cabinet: every kind of find there is, and what you have
    function catalog() {
      const out = [];
      STORY.regions.forEach(r => {
        CATS.forEach(c => { const f = STORY.finds[r.id][c]; out.push({ id: 'f-' + r.id + '-' + c, name: f[0], d: f[1], f: { c, cond: 2 }, reg: r.name }); });
        exps().filter(e => e.r === STORY.regions.indexOf(r)).forEach(e => out.push({ id: 'r-' + e.id, name: e.relic.name, d: e.relic.d, f: { relicDraw: e.relic.draw, pal: e.relic.pal }, reg: r.name, rel: 1 }));
      });
      Object.keys(STORY.tools).forEach(t => out.push({ id: 't-' + t, name: STORY.tools[t][0], d: STORY.tools[t][1], f: { c: 'met', tool: t, cond: 2 }, reg: 'Our own things' }));
      return out;
    }
    function journal(tab) {
      const s = F.sheet({ title: 'Journal', html: '<div class="bt-jtabs"></div><div class="bt-jbody"></div>', full: true });
      const tabs = K.seg({ options: [['story', 'Story'], ['people', 'People'], ['cabinet', 'Cabinet'], ['endings', 'Endings']], value: tab, cls: 'tabs', onChange: v => show(v) });
      s.q('.bt-jtabs').append(tabs);
      const body = s.q('.bt-jbody');
      const beat = b => { const c = STORY.chars[b[0]] || {}; return '<p class="bt-beat">' + (c.name ? '<b>' + K.esc(c.name) + '</b> ' : '') + K.esc(b[1]) + '</p>'; };
      function show(v) {
        if (v === 'story') {
          let h = '';
          STORY.regions.forEach((r, ri) => {
            const list = exps().filter(e => e.r === ri && D.state.seen[e.id]);
            if (!list.length) return;
            h += '<h3 class="bt-reg">' + K.esc(r.name) + '</h3>' + list.map(e => '<div class="bt-entry"><h4>' + K.esc(e.name) + '</h4>' + e.pre.map(beat).join('') + (D.state.seen[e.id + '-post'] ? e.post.map(beat).join('') : '') + '</div>').join('');
          });
          body.innerHTML = h || '<p class="bt-quiet">Nothing written yet.</p>';
        } else if (v === 'people') {
          const met = new Set(['bets', 'amos', 'june', 'parrish']);
          exps().forEach(e => { if (D.state.seen[e.id]) e.riv.forEach(c => met.add(c)); });
          body.innerHTML = '<div class="ck-list">' + Object.keys(STORY.chars).filter(c => met.has(c)).map(c => { const ch = STORY.chars[c]; return '<div class="ck-row"><div class="main"><b>' + K.esc(ch.full) + '</b> · ' + K.esc(ch.role) + '</div><div class="sub">' + K.esc(ch.bio) + '</div></div>'; }).join('') + '</div>';
        } else if (v === 'cabinet') {
          const all = catalog(), have = all.filter(x => D.state.cab[x.id]).length;
          body.innerHTML = '<p class="bt-quiet">' + have + ' of ' + all.length + ' found</p><div class="bt-cab"></div><div class="bt-cabd" aria-live="polite"></div>';
          const grid = body.querySelector('.bt-cab'); let reg = '';
          all.forEach((x, i) => {
            if (x.reg !== reg) { reg = x.reg; grid.insertAdjacentHTML('beforeend', '<h4 class="bt-cabh">' + K.esc(reg) + '</h4>'); }
            const got = !!D.state.cab[x.id];
            grid.insertAdjacentHTML('beforeend', `<button class="bt-cabi${got ? '' : ' no'}" data-i="${i}" aria-label="${got ? K.esc(x.name) : 'Not found yet'}"><canvas></canvas><span>${got ? K.esc(x.name) : '?'}</span></button>`);
            const cv = grid.lastElementChild.querySelector('canvas');
            if (got) thumb(cv, x.f, 56); else { thumb(cv, { c: 'x' }, 56); }
          });
          grid.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const x = all[+b.dataset.i]; body.querySelector('.bt-cabd').innerHTML = D.state.cab[x.id] ? '<b>' + K.esc(x.name) + '</b> ' + K.esc(x.d) + (D.state.cab[x.id] > 1 ? ' <span class="bt-quiet">×' + D.state.cab[x.id] + '</span>' : '') : 'Not found yet.'; });
        } else {
          const got = STORY.endings.filter(en => D.state.end[en.id]);
          body.innerHTML = '<p class="bt-quiet">' + got.length + ' of ' + STORY.endings.length + ' endings</p>' + got.map(en => '<div class="bt-entry"><h4>' + K.esc(en.title) + '</h4>' + en.lines.map(beat).join('') + '</div>').join('');
        }
      }
      show(tab);
    }
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="bt-form bt-set"></div>' }), box = s.q('.bt-set');
      const row = (label, node) => { const d = document.createElement('div'); d.className = 'ck-field'; if (label) { const l = document.createElement('span'); l.className = 'ck-k'; l.textContent = label; d.append(l); } d.append(node); box.append(d); };
      row('', K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); ambience(v); } }));
      row('', K.toggle({ label: 'Wind and weather', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); ambience(v); } }));
      row('Rivals', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.lvl | 0, onChange: v => { P.set('lvl', v); } }));
      row('Animation', K.seg({ options: [[0, 'Slow'], [1, 'Normal'], [2, 'Fast'], [3, 'Off']], value: P.speed | 0, onChange: v => P.set('speed', v) }));
      row('', K.toggle({ label: 'Confirm moves (tap twice)', value: !!P.confirm, onChange: v => { P.set('confirm', v ? 1 : 0); select(null); } }));
      row('', K.toggle({ label: 'Show the odds on tiles', value: !!P.odds, onChange: v => { P.set('odds', v ? 1 : 0); draw(); } }));
      row('', K.toggle({ label: 'Larger text', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('bt-big', v); base = null; layout(); } }));
      row('', K.toggle({ label: 'Buttons for the left hand', value: !!P.left, onChange: v => { P.set('left', v ? 1 : 0); F.root.classList.toggle('bt-left', v); } }));
      const sv = document.createElement('p'); sv.className = 'bt-quiet'; sv.textContent = 'Rivals: new digs use the new strength.'; box.append(sv);
      const rs = document.createElement('button'); rs.className = 'ck-b no'; rs.textContent = 'Start over'; box.append(rs);
      rs.addEventListener('click', () => { F.confirm({ title: 'Start over?', text: 'Every expedition, star, find and ending is cleared on all your devices.', ok: 'Start over', no: true }).then(ok => { if (!ok) return; D.state = clean({}); D.save(); P.set('game', null); P.set('at', 0); F.unsheet(); startExp(exps()[0].id); }); });
    }
    function freeSheet() {
      const f = Object.assign({ n: 3, seats: [['human', 'You'], ['ai', 'prue'], ['ai', 'dobbs'], ['ai', 'teodor']], size: 'm', region: 'quarry', events: true, lvl: 1, seed: '' }, P.free || {});
      if (!/^\d{4}$/.test(f.seed)) f.seed = String(1000 + Math.floor(Math.random() * 9000));
      const s = F.sheet({ title: 'Free game', html: '<div class="bt-form bt-free"></div>', buttons: [{ label: 'Share seed', icon: 'share', run: () => { K.share({ text: 'Borrowed Time · site ' + f.seed + ' · ' + STORY.regions.find(r => r.id === f.region).name + ' · ' + { s: 'small', m: 'medium', l: 'large' }[f.size] }); return false; } }, { label: 'Dig', go: true, run: () => { P.set('free', f); go(); } }] });
      const box = s.q('.bt-free');
      const row = (label, node) => { const d = document.createElement('div'); d.className = 'ck-field'; const l = document.createElement('span'); l.className = 'ck-k'; l.textContent = label; d.append(l, node); box.append(d); return d; };
      row('Players', K.seg({ options: [[2, '2'], [3, '3'], [4, '4']], value: f.n, onChange: v => { f.n = v; seatsUi(); } }));
      const seatBox = document.createElement('div'); seatBox.className = 'bt-seats'; box.append(seatBox);
      const robots = Object.keys(STORY.chars).filter(c => CHARS[c] && c !== 'plain');
      function seatsUi() {
        seatBox.innerHTML = '';
        for (let k = 0; k < f.n; k++) {
          const st = f.seats[k] || ['ai', robots[k]], b = document.createElement('button');
          b.className = 'ck-b soft bt-seat'; b.innerHTML = '<i style="background:' + PAINT[k] + '"></i>' + K.esc(st[0] === 'human' ? st[1] + ' · person' : (STORY.chars[st[1]] || {}).name + ' · robot');
          b.addEventListener('click', () => F.menu(b, CREW.map(c => ({ label: c + ' (person)', run: () => { f.seats[k] = ['human', c]; seatsUi(); } })).concat(['-']).concat(robots.map(c => ({ label: STORY.chars[c].name + ' · ' + STORY.chars[c].role.replace(/^Rivals?: /, ''), run: () => { f.seats[k] = ['ai', c]; seatsUi(); } })))));
          seatBox.append(b);
        }
      }
      seatsUi();
      row('Site', K.seg({ options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], value: f.size, onChange: v => { f.size = v; } }));
      const regs = document.createElement('div'); regs.className = 'ck-chips line';
      STORY.regions.forEach(r => { const b = document.createElement('button'); b.className = 'ck-chip'; b.textContent = r.name; b.setAttribute('aria-pressed', r.id === f.region); b.addEventListener('click', () => { f.region = r.id; [...regs.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); regs.append(b); });
      row('Region', regs);
      row('Rivals', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: f.lvl, onChange: v => { f.lvl = v; } }));
      const ev = K.toggle({ label: 'Events on the track', value: f.events, onChange: v => { f.events = v; } }); row('', ev);
      const seedRow = document.createElement('div'); seedRow.className = 'bt-seed';
      const digits = f.seed.split('').map((d, i) => K.stepper({ value: +d, min: 0, max: 9, label: 'Digit ' + (i + 1), onChange: v => { const a = f.seed.split(''); a[i] = String(v); f.seed = a.join(''); } }));
      digits.forEach(x => seedRow.append(x));
      const rnd = document.createElement('button'); rnd.className = 'ck-b sm soft'; rnd.innerHTML = K.icon('shuffle'); rnd.setAttribute('aria-label', 'Random site');
      rnd.addEventListener('click', () => { f.seed = String(1000 + Math.floor(Math.random() * 9000)); f.seed.split('').forEach((d, i) => digits[i].set(+d)); });
      seedRow.append(rnd);
      row('Site number (the same site for everyone)', seedRow);
      function go() {
        const seats = [];
        for (let k = 0; k < f.n; k++) { const st = f.seats[k] || ['ai', robots[k]]; seats.push(st[0] === 'human' ? { kind: 'human', name: st[1], char: 'you', kit: [] } : { kind: 'ai', char: st[1], lvl: f.lvl, kit: CHARS[st[1]].kit || [], name: st[1] }); }
        if (!seats.some(x => x.kind === 'human')) seats[0] = { kind: 'human', name: 'You', char: 'you', kit: [] };
        F.later(() => begin(freeSetup({ seed: 'free:' + f.seed, region: f.region, size: f.size, events: f.events, seats }), []), 30);
      }
    }

    // ---- sound: spade, brush, wooden clack; wind made from noise
    function sfx(name, after) {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      const t0 = a.currentTime + 0.005 + (after || 0);
      const noise = (f0, f1, dur, loud, q, at) => { const n = Math.ceil(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = t0 + (at || 0); src.buffer = b; fl.type = 'bandpass'; fl.Q.value = q || 1.2; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(fl); fl.connect(g); g.connect(a.destination); src.start(t); src.stop(t + dur + 0.02); };
      const tone = (type, f0, f1, dur, loud, at) => { const o = a.createOscillator(), g = a.createGain(), t = t0 + (at || 0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02); };
      try {
        if (name === 'spade') { noise(1400, 380, 0.16, 0.16, 0.9); tone('sine', 150, 60, 0.16, 0.18, 0.02); }
        else if (name === 'brush') { [0, 0.09, 0.18].forEach(d => noise(3200, 2200, 0.08, 0.05, 0.7, d)); }
        else if (name === 'step') { [0, 0.11].forEach(d => noise(700, 400, 0.04, 0.05, 1, d)); }
        else if (name === 'clack') { noise(2400, 1800, 0.03, 0.12, 2.5); tone('triangle', 760, 520, 0.05, 0.06); }
        else if (name === 'tap3') { [0, 0.12, 0.24].forEach(d => tone('sine', 1250, 1150, 0.05, 0.06, d)); }
      } catch (e) {}
    }
    let amb = null;
    function ambience(on) {
      if (amb) { try { amb.g.gain.setTargetAtTime(0.0001, amb.a.currentTime, 0.2); const x = amb; F.later(() => { try { x.src.stop(); } catch (e) {} }, 600); } catch (e) {} F.stop(amb.timer); amb = null; }
      if (!on || !P.amb || !F.soundOn || !S || F.min) return;
      const a = K.audio(); if (!a || a.state !== 'running') return;
      try {
        const n = a.sampleRate * 3, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let last = 0;
        for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
        const src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), reg = S.site.region;
        src.buffer = b; src.loop = true; fl.type = 'lowpass'; fl.frequency.value = { quarry: 520, barrow: 900, tide: 380, mine: 240, under: 300, camp: 600 }[reg] || 500;
        g.gain.value = 0.0001; src.connect(fl); fl.connect(g); g.connect(a.destination); src.start();
        g.gain.setTargetAtTime(0.05, a.currentTime, 1.2);
        amb = { a, src, g, timer: F.every(() => { if (!amb) return; const t = amb.a.currentTime; amb.g.gain.setTargetAtTime(0.025 + Math.random() * (reg === 'tide' ? 0.07 : 0.04), t, reg === 'tide' ? 1.6 : 0.9); if (reg === 'mine' && Math.random() < 0.4) K.sound('tick', { up: -12 + Math.floor(Math.random() * 6), loud: 0.3 }); if (reg === 'camp' && Math.random() < 0.25) K.sound('tap', { up: 14 + Math.floor(Math.random() * 6), loud: 0.4 }); }, 2400) };
      } catch (e) { amb = null; }
    }

    F.onTheme(() => { base = null; draw(); });
    // for tests
    F.peek = () => ({ ready: !!S, turn: S && S.turn, cur: S ? current(S) : -1, mine: mine(), busy, over: S && S.over, why: S && S.why, exp: setup && setup.exp, daily: setup && setup.daily, site: S && { w: S.site.w, h: S.site.h, season: S.site.season },
      P: S ? S.P.map(p => ({ t: p.t, at: p.at, kind: p.kind, bag: p.bag.length, done: p.done })) : [], story: !F.q('.bt-say').hidden, sel: sel && { k: sel.k, cost: sel.cost, tile: sel.tile },
      tile: i => { const r = C.el.getBoundingClientRect(), q = tileXY(i); return [r.left + q[0] + Gm.s / 2, r.top + q[1] + Gm.s / 2]; },
      plan: () => (S && !S.over ? think(S, { seed: 'peek' }) : null), opts: () => (S && current(S) >= 0 ? options(S, current(S)).map(o => o.k) : []), log: S ? S.log.length : 0 });

    // ---- go on where it was left
    loadStory().then(() => {
      if (!F.open) return;
      const was = P.game;
      if (was && was.setup && Array.isArray(was.log)) { try { begin(was.setup, was.log, true); return; } catch (e) { P.set('game', null); } }
      let at = exps().findIndex(e => !D.state.ex[e.id]); if (at < 0) at = exps().length - 1;
      startExp(exps()[at].id);
    }).catch(() => { F.q('.bt-line').textContent = 'The story file could not be loaded.'; });
  }

  Cade.registerWidget({
    name: 'Borrowed Time',
    description: 'A dig-site race on a time track: whoever has spent the least time goes next — 42 expeditions in six regions, ten rivals, a relic hidden in the wrong centuries',
    icon: '⛏️',
    tags: 'game,board game,strategy,dig,relic,ai,story,archaeology,time track,campaign,pass and play,daily,tabletop',
    open
  });
})();
