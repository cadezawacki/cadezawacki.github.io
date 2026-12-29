/* Letters of Marque — a bluffing duel at sea. Three lanes of merchant traffic; drag your ships into a lane: in front they
 * guard your merchant, across they raid the rival's, behind they salvage the wrecks. The last drop starts the round: both
 * fleets act at once, gold flies to the two chests. What is left on the water tells where the rival's ships were;
 * every captain has a habit to crack. A ladder of captains, endless, the daily captain, two at one device, 60 puzzles.
 * Rules, captains and puzzles need no page: node txt/widgets/marque/marque.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules
  // =========================================================================
  const GUARD = 0, RAID = 1, SALV = 2;
  // p: power as guard or raider, s: wrecks it lifts as salvager, only: the one job it does
  const TYPE = {
    s: { p: 1, s: 1, name: 'Sloop' },
    f: { p: 2, s: 1, name: 'Frigate' },
    t: { p: 0, s: 2, name: 'Tender', only: SALV },
    c: { p: 1, s: 0, name: 'Cutter', only: GUARD },             // goes to where the raid against you is strongest
    x: { p: 3, s: 0, name: 'Fireship', only: RAID },            // burns after its raid: once a match
    l: { p: 1, s: 1, name: 'Lookout', sees: true }              // you see every rival ship in its lane
  };
  const fleetOf = code => String(code || '').split('').filter(t => TYPE[t]);
  const roleOf = (t, r) => (TYPE[t].only != null ? TYPE[t].only : r);
  const WRECK = { m: 2, s: 1 };                                 // what a wreck is worth to a salvager: a merchant, a ship

  // fleets: [[types], [types]]; orders: [[[lane, role] per ship], …]; bets: [bool, bool] ("Read you!")
  function resolve(vals, fleets, orders, bets) {
    const lanes = [0, 1, 2].map(() => ({ G: [0, 0], R: [0, 0], S: [0, 0], raid: [[], []], guard: [[], []], salv: [[], []], wrecks: [], take: [0, 0], coins: [0, 0], lifted: [0, 0] }));
    const pos = [[], []];
    for (let s = 0; s < 2; s++) fleets[s].forEach((t, i) => { const o = orders[s][i] || [0, GUARD]; pos[s][i] = [K.clamp(o[0] | 0, 0, 2), roleOf(t, K.clamp(o[1] | 0, 0, 2))]; });
    for (let s = 0; s < 2; s++) fleets[s].forEach((t, i) => {
      const [L, r] = pos[s][i], ln = lanes[L], T = TYPE[t];
      if (t === 'c') return;
      if (r === RAID) { ln.R[s] += T.p; ln.raid[s].push(i); } else if (r === GUARD) { ln.G[s] += T.p; ln.guard[s].push(i); } else { ln.S[s] += T.s; ln.salv[s].push(i); }
    });
    // cutters: each to the lane where the rival's raid outweighs your guard the most (else where it was put)
    const moved = [[], []];
    for (let s = 0; s < 2; s++) fleets[s].forEach((t, i) => {
      if (t !== 'c') return;
      const o = 1 - s; let best = pos[s][i][0], gap = 0;
      for (let L = 0; L < 3; L++) { const d = lanes[L].R[o] - lanes[L].G[s]; if (d > gap) { gap = d; best = L; } }
      if (best !== pos[s][i][0]) moved[s].push(i);
      pos[s][i][0] = best; lanes[best].G[s] += 1; lanes[best].guard[s].push(i);
    });
    const sunk = [];
    lanes.forEach((ln, L) => {
      for (let s = 0; s < 2; s++) {
        const o = 1 - s; if (!ln.R[s]) continue;
        if (ln.R[s] > ln.G[o]) {
          ln.take[s] = 1; ln.coins[s] += vals[L]; ln.wrecks.push({ side: o, kind: 'm' });
          ln.raid[s].forEach(i => { if (fleets[s][i] === 'x') { ln.wrecks.push({ side: s, kind: 's', i }); sunk.push([s, i]); } });
        } else {
          ln.coins[o] += ln.raid[s].length;
          ln.raid[s].forEach(i => { ln.wrecks.push({ side: s, kind: 's', i }); sunk.push([s, i]); });
        }
      }
      const W = ln.wrecks.map(w => WRECK[w.kind]).sort((a, b) => b - a), c0 = ln.S[0], c1 = ln.S[1];
      if (c0 + c1 && W.length) {
        const V = W.slice(0, c0 + c1).reduce((a, b) => a + b, 0);
        if (c0 && c1) { ln.lifted[0] = Math.floor(V * c0 / (c0 + c1)); ln.lifted[1] = Math.floor(V * c1 / (c0 + c1)); }
        else { const s = c0 ? 0 : 1; ln.lifted[s] = W.slice(0, c0 + c1).reduce((a, b) => a + b, 0); }
        ln.coins[0] += ln.lifted[0]; ln.coins[1] += ln.lifted[1];
      }
    });
    const base = [0, 1].map(s => lanes.reduce((a, ln) => a + ln.coins[s], 0)), gain = base.slice(), read = [0, 0];
    for (let s = 0; s < 2; s++) if (bets && bets[s]) { const o = 1 - s; if (base[s] > base[o]) { gain[s] += base[s]; read[s] = 1; } else { gain[o] += base[o]; read[s] = -1; } }
    return { pos, lanes, gain, base, read, sunk, moved };
  }

  // What side s saw of the other side: per lane the rival ships that showed themselves (raiders always; guards where s
  // raided; salvagers where there were wrecks; all of them beside a lookout), and the coins per lane.
  function seen(fleets, res, s) {
    const o = 1 - s;
    return res.lanes.map((ln, L) => {
      const look = fleets[s].some((t, i) => TYPE[t].sees && res.pos[s][i][0] === L);
      const out = [];
      fleets[o].forEach((t, i) => {
        const [l, r] = res.pos[o][i]; if (l !== L) return;
        if (look || r === RAID || (r === GUARD && ln.R[s] > 0) || (r === SALV && ln.wrecks.length)) out.push([t, r]);
      });
      return out.sort().map(x => x.join('')).join(',') + '|' + ln.coins.join(',');
    });
  }
  // Only the losses (the puzzles): wrecks by side and kind, coins by side, per lane
  const losses = res => res.lanes.map(ln => ln.wrecks.map(w => w.side + w.kind).sort().join('') + '|' + ln.coins.join(','));

  // Every way to place a fleet, once for ships of the same type: [[lane, role] per ship]
  function placements(fleet) {
    const slots = []; for (let L = 0; L < 3; L++) for (let r = 0; r < 3; r++) slots.push([L, r]);
    const groups = {}; fleet.forEach((t, i) => { (groups[t] = groups[t] || []).push(i); });
    const keys = Object.keys(groups), out = [];
    const opts = t => slots.filter(q => TYPE[t].only == null || q[1] === TYPE[t].only);
    const multi = (n, m, from) => { if (!n) return [[]]; const r = []; for (let k = from; k < m; k++) multi(n - 1, m, k).forEach(x => r.push([k].concat(x))); return r; };
    const per = keys.map(t => multi(groups[t].length, opts(t).length, 0).map(c => c.map(k => opts(t)[k])));
    const walk = (g, acc) => {
      if (g === keys.length) { out.push(acc.slice()); return; }
      per[g].forEach(c => { const a = acc.slice(); groups[keys[g]].forEach((i, j) => { a[i] = c[j]; }); walk(g + 1, a); });
    };
    walk(0, new Array(fleet.length));
    return out;
  }
  // The same placement whatever order the ships of one type were put in
  const canon = (fleet, ord) => fleet.map((t, i) => t + (TYPE[t].only != null ? ord[i][0] + '' + TYPE[t].only : ord[i][0] + '' + ord[i][1])).sort().join(' ');

  // =========================================================================
  // Captains: a habit each (what they do, from what happened before)
  // =========================================================================
  const byValue = vals => [0, 1, 2].sort((a, b) => vals[b] - vals[a] || a - b);
  // slots in order of wish → orders; ships with one job take the first slot of that job; the strongest take the first slots
  function fill(fleet, slots, vals) {
    const n = fleet.length, out = new Array(n), used = [];
    fleet.forEach((t, i) => {
      const only = TYPE[t].only; if (only == null) return;
      const k = slots.findIndex((q, j) => !used[j] && q[1] === only);
      if (k >= 0) { used[k] = 1; out[i] = [slots[k][0], only]; } else out[i] = [only === SALV ? (slots[0] || [byValue(vals)[0]])[0] : byValue(vals)[0], only];
    });
    const rest = fleet.map((t, i) => i).filter(i => !out[i]).sort((a, b) => TYPE[fleet[b]].p - TYPE[fleet[a]].p || a - b);
    rest.forEach(i => { const k = slots.findIndex((q, j) => !used[j]); if (k >= 0) { used[k] = 1; out[i] = slots[k].slice(); } else out[i] = (slots[0] || [byValue(vals)[0], RAID]).slice(); });
    return out;
  }
  const rep = (q, n) => Array.from({ length: n }, () => q.slice());
  // h: [{ vals, orders: [mine, theirs] (as this captain sees the world: index 0 = the captain), res }]
  function lastOf(h) { return h[h.length - 1]; }
  function hurtLane(h) {   // where the rival earned most from the captain in the last round
    const l = lastOf(h); if (!l) return -1;
    let best = -1, most = 0;
    l.res.lanes.forEach((ln, L) => { if (ln.coins[1] > most) { most = ln.coins[1]; best = L; } });
    return best;
  }
  function foeRaidLane(h) { const l = lastOf(h); if (!l) return -1; let best = -1, k = 0; l.res.lanes.forEach((ln, L) => { if (ln.R[1] > k) { k = ln.R[1]; best = L; } }); return best; }
  function foeGuardLanes(h) { const l = lastOf(h); return l ? l.res.lanes.map(ln => ln.G[1] > 0) : [false, false, false]; }
  const HABITS = {
    gull(c) { const r = byValue(c.vals); return rep([r[0], RAID], 3); },
    hoard(c) { const r = byValue(c.vals); return [[r[1], RAID], [r[0], GUARD], [r[0], GUARD]]; },
    circle(c) { const L = c.round % 3; return [[L, RAID], [L, RAID], [(L + 1) % 3, GUARD]]; },
    revenge(c) { const r = byValue(c.vals), L = hurtLane(c.h), A = L < 0 ? r[0] : L; return [[A, RAID], [A, RAID], [r[0] === A ? r[1] : r[0], GUARD]]; },
    copy(c) {
      const l = lastOf(c.h); if (!l) return HABITS.gull(c);
      return c.foe.map((t, i) => ({ t, o: l.res.pos[1][i] })).sort((a, b) => TYPE[b.t].p - TYPE[a.t].p).map(x => x.o.slice());
    },
    shy(c) {
      const r = byValue(c.vals), g = foeGuardLanes(c.h), A = r.find(L => !g[L]), F = foeRaidLane(c.h);
      const a = A == null ? r[2] : A, d = F < 0 ? r[0] : F;
      return [[a, RAID], [d, GUARD], [a, RAID]];
    },
    salvor(c) { const r = byValue(c.vals), F = foeRaidLane(c.h), sL = F < 0 ? r[0] : F; return [[r[2], RAID], [sL, SALV], [r[0], GUARD], [r[2], RAID]]; },
    tit(c) { const r = byValue(c.vals), F = foeRaidLane(c.h), d = F < 0 ? r[0] : F, a = r.find(L => L !== d); return [[a, RAID], [d, GUARD], [d, GUARD]]; },
    twins(c) { return c.round % 2 ? HABITS.hoard(c) : HABITS.gull(c); },
    smart(c) {   // the best answer to your last round, as if you did it again
      const l = lastOf(c.h); if (!l) return HABITS.hoard(c);
      const foeOrd = l.res.pos[1].map(q => q.slice()); let best = null, bv = -1e9;
      placements(c.fleet).forEach(o => { const r = resolve(c.vals, [c.fleet, c.foe], [o, foeOrd]); const v = r.gain[0] - r.gain[1]; if (v > bv) { bv = v; best = o; } });
      return { orders: best };
    },
    switch(c) { const list = ['gull', 'circle', 'tit']; return HABITS[list[Math.floor(c.round / 2) % 3]](c); }
  };
  // The captain's orders for this round. c: { habit, fleet, foe, vals, round, h, rng, stray (0 … 1), hard }
  function think(c) {
    let habit = c.habit;
    if (c.stray && c.rng() < c.stray) habit = c.hard ? 'smart' : null;
    if (!habit) { return c.fleet.map(t => [c.rng.int(3), roleOf(t, c.rng.int(3))]); }
    const w = HABITS[habit](c);
    if (w.orders) return w.orders;
    // ships beyond the habit's own stay home and guard, the richest first
    const r = byValue(c.vals);
    let slots = w.concat([[r[0], GUARD], [r[1], GUARD], [r[2], GUARD], [r[0], GUARD], [r[1], GUARD], [r[2], GUARD]]);
    // nobody raided them last round: then every guard goes raiding too, where the habit raids
    const l = lastOf(c.h);
    if (l && l.res.lanes.every(ln => !ln.R[1])) { const A = (w.find(q => q[1] === RAID) || [r[0]])[0]; slots = slots.map(q => (q[1] === GUARD ? [A, RAID] : q)); }
    return fill(c.fleet, slots, c.vals);
  }
  // a history entry turned around, so that index 0 is the captain
  const flip = e => ({ vals: e.vals, orders: [e.orders[1], e.orders[0]], res: turn(e.res) });
  function turn(res) {
    return { pos: [res.pos[1], res.pos[0]], gain: [res.gain[1], res.gain[0]], base: [res.base[1], res.base[0]], read: [res.read[1], res.read[0]],
      lanes: res.lanes.map(ln => ({ G: [ln.G[1], ln.G[0]], R: [ln.R[1], ln.R[0]], S: [ln.S[1], ln.S[0]], take: [ln.take[1], ln.take[0]], coins: [ln.coins[1], ln.coins[0]], wrecks: ln.wrecks.map(w => Object.assign({}, w, { side: 1 - w.side })) })) };
  }

  // =========================================================================
  // The ladder. f: your fleet, r: the captain's, to: first to, v: the three cargo values the lanes draw from
  // =========================================================================
  const CAPTAINS = [
    { name: 'Gull', habit: 'gull', r: 'ss', f: 'sss', to: 8, v: [1, 2, 3], look: [0, 0] },
    { name: 'Barnacle Bess', habit: 'hoard', r: 'sss', f: 'sss', to: 8, v: [1, 2, 3], look: [1, 1] },
    { name: 'Old Compass', habit: 'circle', r: 'sss', f: 'ssf', to: 12, v: [1, 2, 3], look: [2, 2], new: 'f' },
    { name: 'Grudge', habit: 'revenge', r: 'sssf', f: 'ssf', to: 12, v: [1, 2, 4], look: [3, 3] },
    { name: 'Polly', habit: 'copy', r: 'sssf', f: 'sft', to: 12, v: [1, 2, 3], look: [4, 4], new: 't' },
    { name: 'Mouse', habit: 'shy', r: 'sssf', f: 'ssft', to: 12, v: [1, 2, 4], look: [5, 0] },
    { name: 'Magpie', habit: 'salvor', r: 'sstff', f: 'ssfc', to: 14, v: [1, 2, 3], look: [0, 1], new: 'c' },
    { name: 'Iron Ned', habit: 'tit', r: 'ssff', f: 'sfct', to: 14, v: [1, 2, 4], look: [1, 2] },
    { name: 'The Twins', habit: 'twins', r: 'sssff', f: 'ssfc', to: 14, v: [2, 2, 4], look: [2, 3] },
    { name: 'Smoky Sal', habit: 'gull', r: 'sssfx', f: 'sfcx', to: 14, v: [1, 2, 4], look: [3, 4], new: 'x' },
    { name: 'Hookhand', habit: 'revenge', r: 'ssffx', f: 'ssfx', to: 14, v: [1, 3, 4], look: [4, 0] },
    { name: 'Lantern Lou', habit: 'copy', r: 'ssffc', f: 'sfcl', to: 14, v: [1, 2, 4], look: [5, 1], new: 'l' },
    { name: 'Widow Squall', habit: 'shy', r: 'sssffc', f: 'sflt', to: 14, v: [2, 3, 4], look: [0, 2] },
    { name: 'Rumbold', habit: 'switch', r: 'sssff', f: 'sfcl', to: 14, v: [1, 2, 4], look: [1, 3] },
    { name: 'Crabbe', habit: 'shy', r: 'sfffxt', f: 'ssfcx', to: 16, v: [1, 3, 4], look: [2, 4] },
    { name: 'Mister Tide', habit: 'circle', r: 'sssffx', f: 'sfclx', to: 16, v: [2, 3, 4], look: [3, 0] },
    { name: 'Bones', habit: 'tit', r: 'ssffcx', f: 'ssfcl', to: 16, v: [1, 2, 4], look: [4, 1] },
    { name: 'Saltwhistle', habit: 'smart', r: 'sssf', f: 'ssfc', to: 14, v: [1, 2, 3], look: [5, 2] },
    { name: 'The Duchess', habit: 'twins', r: 'sssffc', f: 'sfclt', to: 16, v: [1, 3, 4], look: [0, 3] },
    { name: 'Black Wick', habit: 'revenge', r: 'sssffx', f: 'sfcxl', to: 16, v: [2, 3, 4], look: [1, 4] },
    { name: 'Quartermaine', habit: 'switch', r: 'sssffc', f: 'ssfcl', to: 16, v: [1, 2, 4], look: [2, 0] },
    { name: 'Mother Brine', habit: 'smart', r: 'ssffc', f: 'sfcxl', to: 16, v: [1, 3, 4], look: [3, 1] },
    { name: 'Copperjaw', habit: 'copy', r: 'sssffcx', f: 'ssfclx', to: 16, v: [2, 3, 4], look: [4, 2] },
    { name: 'The Admiral', habit: 'smart', r: 'ssffcx', f: 'ssfclx', to: 18, v: [1, 3, 4], look: [5, 3] }
  ];

  const STRAY = [0, 0.12, 0.25];      // Relaxed, Normal, Hard: how often a captain leaves the habit
  // The cargo values of round k of a match (the same everywhere)
  function valsOf(seed, k, v) { return K.rng(seed + ':v' + k).shuffle(v.slice()); }

  // A match: { kind, n, seed, fleets, habit, to, diff, round, score, hist, bets, used, over }
  function match(o) {
    const cap = o.cap || {};
    return { kind: o.kind, n: o.n || 0, seed: String(o.seed), name: cap.name || o.name || '', habit: cap.habit || null, look: cap.look || [0, 0],
      fleets: [fleetOf(o.f || cap.f), fleetOf(o.r || cap.r)], v: (cap.v || o.v || [1, 2, 3]).slice(), to: Math.max(4, (o.to || cap.to || 8) - (o.diff === 0 && o.kind !== 'two' ? 2 : 0)),
      diff: o.diff == null ? 1 : o.diff, round: 0, score: [0, 0], hist: [], bet: [0, 0], betUsed: [0, 0], gone: [[], []], over: null, two: o.kind === 'two' };
  }
  const valsNow = m => valsOf(m.seed, m.round, m.v);
  // the ships that still sail this match (a fireship burns once)
  const afloat = (m, s) => m.fleets[s].map((t, i) => i).filter(i => !m.gone[s].includes(i));
  // the captain's orders (for every ship, also gone ones: they stay out of it)
  function captainOrders(m) {
    const live = afloat(m, 1), fleet = live.map(i => m.fleets[1][i]), foe = afloat(m, 0).map(i => m.fleets[0][i]);
    const rng = K.rng(m.seed + ':c' + m.round);
    const h = m.hist.map(e => flip({ vals: e.vals, orders: e.orders, res: liveRes(m, e) }));
    const stray = m.kind === 'cap' && m.n <= 3 ? 0 : STRAY[m.diff] || 0;   // the first captains keep to their habit
    const ord = think({ habit: m.habit, fleet, foe, vals: valsNow(m), round: m.round, h, rng, stray, hard: m.diff >= 2 });
    const out = m.fleets[1].map(() => null); live.forEach((i, k) => { out[i] = ord[k]; });
    return out;
  }
  // a past round in terms of the ships that sail now (indexes shift when a fireship has burned)
  function liveRes(m, e) {
    const map = s => afloat(m, s).map(i => e.res.pos[s][i] || [0, GUARD]);
    return Object.assign({}, e.res, { pos: [map(0), map(1)] });
  }
  // Play one round: orders of both (null for gone ships) → the result, the match moved on
  function play(m, orders) {
    const vals = valsNow(m), live = [afloat(m, 0), afloat(m, 1)];
    const fl = [live[0].map(i => m.fleets[0][i]), live[1].map(i => m.fleets[1][i])];
    const ord = [live[0].map(i => orders[0][i] || [0, GUARD]), live[1].map(i => orders[1][i] || [0, GUARD])];
    const bets = [m.bet[0] && !m.betUsed[0], m.bet[1] && !m.betUsed[1]];
    const r = resolve(vals, fl, ord, bets);
    // back to whole-fleet indexes
    const pos = [0, 1].map(s => { const p = m.fleets[s].map(() => null); live[s].forEach((i, k) => { p[i] = r.pos[s][k]; }); return p; });
    const full = Object.assign({}, r, { pos, sunk: r.sunk.map(([s, k]) => [s, live[s][k]]), moved: r.moved.map((l, s) => l.map(k => live[s][k])),
      lanes: r.lanes.map(ln => Object.assign({}, ln, { raid: ln.raid.map((l, s) => l.map(k => live[s][k])), guard: ln.guard.map((l, s) => l.map(k => live[s][k])), salv: ln.salv.map((l, s) => l.map(k => live[s][k])), wrecks: ln.wrecks.map(w => (w.i == null ? w : Object.assign({}, w, { i: live[w.side][w.i] }))) })) });
    full.seen = [seenFull(m, fl, r, 0), seenFull(m, fl, r, 1)];
    m.hist.push({ vals, orders: [orders[0].slice(), orders[1].slice()], res: full });
    for (let s = 0; s < 2; s++) { m.score[s] += r.gain[s]; if (bets[s]) m.betUsed[s] = 1; m.bet[s] = 0; }
    full.sunk.forEach(([s, i]) => { if (m.fleets[s][i] === 'x' && !m.gone[s].includes(i)) m.gone[s].push(i); });
    m.round++;
    m.over = overOf(m);
    return full;
  }
  function seenFull(m, fl, r, s) { return seen(fl, r, s); }
  function overOf(m) {
    const [a, b] = m.score;
    if ((a >= m.to || b >= m.to) && a !== b) return a > b ? 'won' : 'lost';
    if (m.round >= 6 && a !== b) return a > b ? 'won' : 'lost';
    if (m.round >= 9) return 'draw';
    return null;
  }
  // stars: a win; won by six or more; a "Read you!" that paid
  const starsOf = m => (m.over !== 'won' ? 0 : 1 + (m.score[0] - m.score[1] >= 6 ? 1 : 0) + (m.hist.some(e => e.res.read[0] > 0) ? 1 : 0));

  // The answer that knows the captain's habit: the best orders against what the captain will do
  function bestAgainst(m, theirs) {
    const vals = valsNow(m), live = [afloat(m, 0), afloat(m, 1)], fl = live.map((l, s) => l.map(i => m.fleets[s][i]));
    const th = live[1].map(i => theirs[i]);
    let best = null, bv = -1e9;
    placements(fl[0]).forEach(o => { const r = resolve(vals, fl, [o, th]); const v = r.gain[0] - r.gain[1] * 0.9; if (v > bv) { bv = v; best = o; } });
    const out = m.fleets[0].map(() => null); live[0].forEach((i, k) => { out[i] = best[k]; });
    return out;
  }

  // =========================================================================
  // Puzzles: the rival stood the same way every round; from your rounds and what was lost, find where. One answer.
  // =========================================================================
  const PUZZLES = 60;
  function puzzleSpec(n) {
    const tier = Math.min(9, Math.floor((n - 1) / 6));
    return { r: ['ss', 'sss', 'ssf', 'sss', 'ssf', 'sssf', 'ssff', 'sssf', 'sstf', 'ssff'][tier], f: ['ss', 'ss', 'sss', 'ssf', 'ssf', 'sss', 'ssf', 'ssff', 'ssff', 'sssf'][tier], rounds: tier < 2 ? 2 : tier < 6 ? 3 : 4, v: [1, 2, 3] };
  }
  function tryPuzzle(seed, spec, k, known) {
    const r = K.rng(seed + ':' + k), rf = fleetOf(spec.r), mf = fleetOf(spec.f);
    const theirs = rf.map(t => [r.int(3), roleOf(t, r.int(3))]);
    const rounds = [];
    for (let w = 0; w < spec.rounds; w++) { const vals = r.shuffle(spec.v.slice()), mine = mf.map(t => [r.int(3), roleOf(t, r.int(3))]); rounds.push({ vals, mine, res: resolve(vals, [mf, rf], [mine, theirs]) }); }
    if (known) return { seed, k, r: rf, f: mf, theirs, rounds, answer: canon(rf, theirs) };
    const sig = rounds.map(x => losses(x.res).join('/')).join('#');
    const all = placements(rf).filter(o => rounds.map(x => losses(resolve(x.vals, [mf, rf], [x.mine, o])).join('/')).join('#') === sig);
    const keys = new Set(all.map(o => canon(rf, o)));
    if (keys.size !== 1) return null;
    // not given away by the first round alone
    const one = new Set(placements(rf).filter(o => losses(resolve(rounds[0].vals, [mf, rf], [rounds[0].mine, o])).join('/') === losses(rounds[0].res).join('/')).map(o => canon(rf, o))).size;
    if (one < 3) return null;
    return { seed, k, r: rf, f: mf, theirs, rounds, answer: canon(rf, theirs) };
  }
  function makePuzzle(seed, spec, from) { for (let k = from || 0; k < from + 600; k++) { const p = tryPuzzle(seed, spec, k); if (p) return p; } return null; }
  // the try that works for each puzzle, found once (node marque.test.js checks them): the page needs one try
  const PZ_K = [6, 11, 8, 11, 4, 31, 0, 6, 28, 11, 8, 5, 6, 9, 6, 60, 7, 1, 0, 5, 5, 6, 5, 7, 8, 12, 5, 21, 2, 16, 4, 5, 10, 5, 25, 3, 4, 1, 14, 25, 27, 4, 17, 3, 21, 6, 3, 5, 1, 7, 2, 25, 9, 8, 26, 5, 27, 15, 18, 6];
  const puzzle = n => { const spec = puzzleSpec(n), seed = 'marque-pz:' + n; return PZ_K[n - 1] != null ? Object.assign(tryPuzzle(seed, spec, PZ_K[n - 1], true), { n }) : Object.assign(makePuzzle(seed, spec, 0), { n }); };
  const check = (p, ord) => canon(p.r, ord) === p.answer;

  // The daily captain and endless: captains made from a seed
  const HAB = ['gull', 'hoard', 'circle', 'revenge', 'copy', 'shy', 'salvor', 'tit', 'twins', 'switch'];
  const NAMES = ['Gristle', 'Fennick', 'Mabbot', 'Sorrel', 'Tamsin', 'Oakum', 'Pike', 'Lark', 'Haddock', 'Rook', 'Bramble', 'Cobb', 'Dory', 'Wexley', 'Nettle', 'Prudence'];
  function madeCaptain(seed, level) {
    const r = K.rng(seed), lv = Math.min(level, 8);
    const rf = ['ss', 'sss', 'ssf', 'ssf', 'sssf', 'ssff', 'sffc', 'sffx', 'sffcx'][lv], mf = ['sss', 'ssf', 'ssf', 'ssfc', 'ssfc', 'sfcl', 'ssfcl', 'ssfcx', 'sfclx'][lv];
    return { name: r.pick(NAMES), habit: level > 6 && r() < 0.3 ? 'smart' : r.pick(HAB), r: rf, f: mf, to: 8, v: r.pick([[1, 2, 3], [1, 2, 4], [2, 2, 4], [1, 3, 4]]), look: [r.int(6), r.int(5)] };
  }
  const dailyCaptain = day => madeCaptain('marque-day:' + day, 4);

  // =========================================================================
  // What is kept on every device
  // =========================================================================
  function clean(raw) {
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    raw = obj(raw);
    const o = { v: 2, at: 1, st: {}, pz: {}, d: {}, best: 0, won: 0, lost: 0 };
    const st = obj(raw.st), pz = obj(raw.pz), d = obj(raw.d);
    if (raw.v === 2) {
      o.at = K.clamp(Math.floor(raw.at) || 1, 1, CAPTAINS.length);
      Object.keys(st).forEach(k => { if (/^\d{1,2}$/.test(k) && +k >= 1 && +k <= CAPTAINS.length && +st[k] > 0) o.st[k] = K.clamp(st[k] | 0, 1, 3); });
      o.best = K.clamp(Math.floor(raw.best) || 0, 0, 9999);
    } else {
      // the old campaign (45 engagements): as far up the ladder as it went, without stars
      const at = Math.floor(raw.at) || 0;
      o.at = K.clamp(1 + Math.floor(at * CAPTAINS.length / 45), 1, CAPTAINS.length);
    }
    Object.keys(pz).forEach(k => { if (/^\d{1,2}$/.test(k) && +k >= 1 && +k <= PUZZLES && +pz[k] > 0) o.pz[k] = K.clamp(pz[k] | 0, 1, 3); });
    Object.keys(d).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && +d[k] > 0).sort().slice(-400).forEach(k => { o.d[k] = K.clamp(d[k] | 0, 1, 3); });
    o.won = K.clamp(Math.floor(raw.won) || 0, 0, 1e6); o.lost = K.clamp(Math.floor(raw.lost) || 0, 0, 1e6);
    return o;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const o = clean(a);
    o.at = Math.max(a.at, b.at); o.best = Math.max(a.best, b.best); o.won = Math.max(a.won, b.won); o.lost = Math.max(a.lost, b.lost);
    ['st', 'pz', 'd'].forEach(f => Object.keys(b[f]).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, b[f][k]); }));
    return o;
  }

  const Game = { GUARD, RAID, SALV, TYPE, WRECK, fleetOf, roleOf, resolve, seen, losses, placements, canon, fill, HABITS, think, flip, CAPTAINS, STRAY, valsOf, match, valsNow, afloat, captainOrders, play, overOf, starsOf, bestAgainst,
    PUZZLES, puzzleSpec, tryPuzzle, makePuzzle, puzzle, check, PZ_K, madeCaptain, dailyCaptain, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The page: the sea
  // =========================================================================
  Cade.loadCSS('marque.css');
  const ID = 'marque', G = Game;
  const SEA = { deep: '#123c4f', mid: '#1b5a6c', light: '#2a7486', foam: 'rgba(225,245,240,.5)', line: 'rgba(225,245,240,.16)' };
  const SIDE = [{ hull: '#1f8f84', dark: '#11564f', sail: '#f3efe2', flag: '#36d1c0', coin: '#3fd9c6' }, { hull: '#b8432f', dark: '#6e2216', sail: '#3a2a27', flag: '#f0e4d0', coin: '#ff8a6e' }];
  const SKIN = ['#f1c9a5', '#dba77d', '#b97a52', '#8d5a3b', '#e8b98f', '#c98f63'];
  const HATS = ['#2b2b33', '#5a2e1d', '#23384f', '#7a1f1f', '#3d4a2a'];
  const ROLE_ICON = ['guard', 'raid', 'salv'];
  const COACH_NEW = { f: 'Frigate: hits twice as hard', t: 'Tender: lifts two wrecks', c: 'Cutter: rushes to where they raid', x: 'Fireship: beats two guards, once', l: 'Lookout: sees every ship in its lane' };

  function open() {
    const F = K.panel({
      id: ID, title: '🏴‍☠️ Letters of Marque', game: true, sound: true, size: [560, 760],
      html: `
        <div class="ck-stage mq-stage"><canvas class="ck-hold mq-c" role="img" aria-label="Three lanes of sea"></canvas></div>
        <div class="ck-bar mq-bar"><button class="ck-tool mq-read" data-act="read" type="button" aria-pressed="false">${K.icon('eye')}<span>Read you!</span></button><button class="ck-tool mq-clear" data-act="clear" type="button" hidden>${K.icon('restart')}<span>Clear</span></button></div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Captains', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D.state.d[K.dayKey()] ? 'Daily captain: beaten' : 'Daily captain', icon: 'calendar', run: () => startDaily() },
        { label: 'Endless' + (D.state.best ? ' (best ' + D.state.best + ')' : ''), icon: 'trophy', run: () => startEndless() },
        { label: 'Two players', icon: 'users', run: () => startTwo() },
        { label: 'Puzzles', icon: 'search', run: () => levels('pz') }, '-'],
      help: `<p>Drag your ships onto a lane. <b>In front</b> of your merchant they guard it, <b>across</b> (the rival’s half) they raid, <b>behind</b> they salvage wrecks.</p>
        <p>A raid takes the cargo if it is stronger than the guards; otherwise the raiders sink and the guards earn a coin each.</p>
        <p>Salvagers turn wrecks in their lane into coins. The last ship you drop starts the round.</p>
        <p>The wrecks and outlines left on the water show where the rival was. Know their habit? <b>Read you!</b> doubles your round, or theirs.</p>`,
      layout: () => layout(), save: () => save(),
      back: () => { if (drag) { drag = null; draw(); return true; } return false; },
      keys
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: G.clean, merge: G.merge }), () => {});
    const P = K.prefs(ID, { cur: null, diff: 1, run: null });
    if (![0, 1, 2].includes(P.diff)) P.set('diff', 1);
    const C = F.canvas(F.q('canvas')), stage = F.q('.mq-stage'), readBtn = F.q('.mq-read');
    const L = F.loop(frame, false);
    let M = null, meta = null, inputs = [], side = 0, plan = [], drag = null, fx = null, marks = [], geo = null, pass = false;
    let shown = [0, 0], pops = [], splashes = [], shake = 0, hold = 0, lastT = 0, idle = 0, PZ = null, pzRound = 0, pzTries = 0, pzRes = null, pzDone = false, tip = -1, chestPulse = [0, 0], streak = 0;

    // ---------------------------------------------------------------------
    // matches
    // ---------------------------------------------------------------------
    function makeMatch(mt) {
      if (mt.kind === 'cap') { const cap = G.CAPTAINS[mt.n - 1]; return cap ? G.match({ kind: 'cap', n: mt.n, cap, seed: 'cap' + mt.n + ':' + mt.t, diff: P.diff }) : null; }
      if (mt.kind === 'day') return G.match({ kind: 'day', cap: G.dailyCaptain(mt.day), seed: 'day:' + mt.day, diff: 1 });
      if (mt.kind === 'end') return G.match({ kind: 'end', n: mt.k, cap: G.madeCaptain('marque-end:' + mt.run + ':' + mt.k, mt.k), seed: 'end:' + mt.run + ':' + mt.k, diff: P.diff });
      if (mt.kind === 'two') return G.match({ kind: 'two', f: 'ssfc', r: 'ssfc', to: 10, v: [1, 2, 4], seed: 'two:' + mt.t, name: 'Red', diff: 1 });
      return null;
    }
    function start(mt, keep) {
      if (mt) delete mt.p0;
      F.unsheet(); PZ = null; pzDone = false; F.root.classList.remove('mq-pz');
      meta = mt; M = makeMatch(mt); if (!M) { meta = { kind: 'cap', n: D.state.at, t: Date.now() % 1e6 }; M = makeMatch(meta); }
      inputs = [];
      (keep || []).forEach(x => { if (M.over) return; M.bet = [x[2] ? 1 : 0, x[3] ? 1 : 0]; G.play(M, [x[0], x[1]]); inputs.push(x); });
      marks = []; M.hist.slice(-2).forEach((e, k, a) => addMarks(e.res, M.round - a.length + k));
      shown = M.score.slice(); fx = null; side = 0; pass = false; drag = null; tip = -1;
      freshPlan(); layout(); hud(); save();
      if (M.over) { M = null; meta = null; nextUp(); return; }
      coachNow();
    }
    function freshPlan() { plan = M.fleets[side].map(() => null); }
    function save() {
      if (PZ) { P.set('cur', { pz: PZ.n, plan: plan.slice() }); return; }
      if (!M || M.over || !meta) { P.set('cur', null); return; }
      P.set('cur', { meta, inputs });
    }
    function startCap(n) { start({ kind: 'cap', n: K.clamp(n, 1, G.CAPTAINS.length), t: Date.now() % 1e6 }); }
    function startDaily() { start({ kind: 'day', day: K.dayKey() }); }
    function startTwo() { start({ kind: 'two', t: Date.now() % 1e6 }); }
    function startEndless(cont) {
      let run = P.run;
      if (!cont || !run) { run = { id: Date.now() % 1e7, k: 1 }; P.set('run', run); }
      start({ kind: 'end', run: run.id, k: run.k });
    }
    function nextUp() { startCap(D.state.at); }

    // ---------------------------------------------------------------------
    // where things are
    // ---------------------------------------------------------------------
    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      C.size(w, h);
      const wide = w > h * 1.25, hud = PZ ? (wide ? 50 : 62) : (wide ? 52 : 64);
      let sea, dock;
      if (wide) { const dw = Math.round(K.clamp(w * 0.16, 96, 150)); dock = { x: 0, y: hud, w: dw, h: h - hud }; sea = { x: dw, y: hud, w: w - dw, h: h - hud }; }
      else { const dh = Math.round(K.clamp(h * 0.13, 74, 104)); sea = { x: 0, y: hud, w, h: h - hud - dh }; dock = { x: 0, y: h - dh, w, h: dh }; }
      const lanes = [0, 1, 2].map(i => ({ x: sea.x, y: sea.y + i * sea.h / 3, w: sea.w, h: sea.h / 3, M: sea.x + sea.w * 0.5 }));
      const sw = Math.min(sea.w / 6.6, sea.h / 3 / 2 * 0.98, 84);
      geo = { w, h, wide, hud, sea, dock, lanes, sw };
      draw();
    }
    const rowY = (L, r) => geo.lanes[L].y + geo.lanes[L].h * (r ? 0.76 : 0.3);
    // the place of ship k of n in a lane, for side s doing role
    function slot(s, L, role, k, n) {
      const ln = geo.lanes[L], sw = geo.sw, half = ln.w / 2 - sw * 0.55;
      if (role === G.RAID) {
        const o = 1 - s, step = Math.min(sw * 0.95, (half - sw * 0.9) / Math.max(1, Math.ceil(n / 2) - 1 || 1));
        const dir = (k % 2 ? 1 : -1) * (s ? 1 : -1), j = Math.floor(k / 2);
        return { x: ln.M + dir * (sw * 1.05 + j * step), y: rowY(L, o) + (o ? -1 : 1) * ln.h * 0.14 };
      }
      const step = Math.min(sw * 0.98, (half - sw * 1.15) / Math.max(1, n - 1));
      const dir = role === G.GUARD ? 1 : -1;
      return { x: ln.M + dir * (sw * 1.2 + k * step), y: rowY(L, s) };
    }
    // the job a drop at x, y gives a ship of side s: [lane, role] or null
    function zoneAt(x, y, s) {
      const sea = geo.sea; if (x < sea.x || x > sea.x + sea.w || y < sea.y || y > sea.y + sea.h) return null;
      const L = K.clamp(Math.floor((y - sea.y) / (sea.h / 3)), 0, 2), ln = geo.lanes[L], row = y - ln.y < ln.h / 2 ? 0 : 1;
      return row !== s ? [L, G.RAID] : [L, x < ln.M ? G.SALV : G.GUARD];
    }
    function dockSpots(s) {
      const live = (PZ ? PZ.r.map((t, i) => i) : G.afloat(M, s)), n = live.length, d = geo.dock, out = {};
      const size = geo.wide ? Math.min(d.w * 0.62, (d.h - 10) / n * 0.8, geo.sw * 1.3) : Math.min(d.w / n * 0.72, d.h * 0.72, geo.sw * 1.35);
      live.forEach((i, k) => { out[i] = geo.wide ? { x: d.x + d.w / 2, y: d.y + (d.h) * (k + 0.5) / n + size * 0.15, size } : { x: d.x + d.w * (k + 0.5) / n, y: d.y + d.h * 0.58, size }; });
      return out;
    }
    const fleetNow = () => (PZ ? PZ.r : M.fleets[side]);
    // where a placed ship of the current player stands
    function placedAt(i) {
      const s = PZ ? 1 : side, o = plan[i]; if (!o) return null;
      const fl = fleetNow(), role = G.roleOf(fl[i], o[1]), same = plan.map((q, j) => (q && q[0] === o[0] && G.roleOf(fl[j], q[1]) === role ? j : -1)).filter(j => j >= 0);
      return slot(s, o[0], role, same.indexOf(i), same.length);
    }

    // ---------------------------------------------------------------------
    // the hand
    // ---------------------------------------------------------------------
    function hitShip(x, y) {
      if (!geo) return -1;
      const fl = fleetNow(), spots = dockSpots(PZ ? 1 : side), r = geo.sw * 0.6;
      let best = -1, bd = 1e9;
      fl.forEach((t, i) => {
        const p = plan[i] ? placedAt(i) : spots[i]; if (!p) return;
        const rr = plan[i] ? r : Math.max(r, p.size * 0.6), d = Math.hypot(x - p.x, (y - p.y + geo.sw * 0.15) * 1.2);
        if (d < Math.max(rr, 26) && d < bd) { bd = d; best = i; }
      });
      return best;
    }
    const canPlace = () => (PZ ? !pzDone : M && !M.over && !fx && !pass);
    F.off(K.drag(C.el, {
      down(p) {
        idle = 0; if (!K.still()) L.start();
        if (PZ && p.y < geo.hud) { const c = pzChips().find(q => p.x >= q.x - 3 && p.x <= q.x + q.w + 3); if (c) { pzRound = c.k; F.play('tap'); draw(); } return false; }
        if (fx) { fx.skip = true; return false; }
        if (pass) { pass = false; freshPlan(); draw(); hud(); F.play('slide'); return false; }
        if (!canPlace()) return false;
        const i = hitShip(p.x, p.y);
        if (i < 0) { laneTip(p.x, p.y); return false; }
        tip = -1;
        drag = { i, x: p.x, y: p.y, lift: p.pointerType === 'mouse' || !F.touch ? 0 : geo.sw * 0.55, was: plan[i] };
        F.play('pick'); F.buzz(5); L.start(); return true;
      },
      move(p) { if (!drag) return; drag.x = p.x; drag.y = p.y; L.start(); },
      up(p) {
        if (!drag) return;
        const d = drag; drag = null;
        if (!p.moved) { if (d.was) { plan[d.i] = null; F.play('slide'); after(); } else { bob(d.i); } return; }
        const z = zoneAt(p.x, p.y - d.lift, PZ ? 1 : side);
        if (z) put(d.i, z); else { plan[d.i] = null; F.play('slide'); after(); }
      },
      cancel() { drag = null; draw(); }
    }));
    let bobs = {};
    function bob(i) { bobs[i] = 0.35; F.play('tap'); coach('Drag your ships onto the water', 'drag'); L.start(); }
    function put(i, z) {
      const fl = fleetNow(); plan[i] = [z[0], G.roleOf(fl[i], z[1])];
      const n = plan.filter(Boolean).length;
      F.play('put', { up: n * 2 }); F.buzz(8);
      const at = placedAt(i); if (at) splash(at.x, at.y);
      after();
    }
    function after() {
      draw(); hud(); save();
      if (PZ) { pzEval(); hud(); return; }
      const live = G.afloat(M, side);
      if (live.every(i => plan[i])) {
        if (F.coach) F.coach.done();
        F.later(() => { if (!M || fx || pass) return; if (!live.every(i => plan[i])) return; commit(); }, K.still() ? 0 : 170);
      } else coachNow();
    }
    function keys(k) {
      if (fx) { fx.skip = true; return true; }
      if (pass) { pass = false; freshPlan(); draw(); return true; }
      if (k === 'r' && !PZ) { readToggle(); return true; }
      if (/^[1-9]$/.test(k) && canPlace()) {
        const fl = fleetNow(), i = fl.findIndex((t, j) => !plan[j] && (PZ || !M.gone[side].includes(j))); if (i < 0) return true;
        const n = +k - 1, s = PZ ? 1 : side; put(i, [Math.floor(n / 3), [G.GUARD, G.RAID, G.SALV][n % 3]]); return true;
      }
      if ((k === 'Backspace' || k === 'undo') && canPlace()) { const j = plan.map((q, i) => (q ? i : -1)).filter(i => i >= 0).pop(); if (j != null) { plan[j] = null; after(); } return true; }
      return false;
    }
    function readToggle() {
      if (!M || M.over || fx || M.betUsed[side]) return;
      M.bet[side] = M.bet[side] ? 0 : 1; F.play(M.bet[side] ? 'flip' : 'tap'); hud(); draw();
    }
    F.acts({ read: () => readToggle(), clear: () => { if (!PZ || pzDone || !plan.some(Boolean)) return; plan = plan.map(() => null); F.play('slide'); after(); } });

    // what the rival can have had in a lane last round (Relaxed shows it after each round)
    function laneTip(x, y) {
      const z = zoneAt(x, y, 0); tip = z && M && M.hist.length && !M.two && tip !== z[0] ? z[0] : -1;
      if (tip >= 0) F.play('tap'); draw();
    }
    let tipCache = null;
    function maybes(L) {
      const e = M.hist[M.hist.length - 1]; if (!e) return [];
      const key = M.round + ':' + L; if (tipCache && tipCache.key === key) return tipCache.list;
      const live = [G.afloat(M, 0), G.afloat(M, 1)].map((l, s) => l.filter(i => e.res.pos[s][i]));
      const fl = live.map((l, s) => l.map(i => M.fleets[s][i])), mine = live[0].map(i => e.res.pos[0][i]);
      const want = e.res.seen[0].join('#'), out = new Set();
      G.placements(fl[1]).forEach(o => {
        const r = G.resolve(e.vals, fl, [mine, o]); if (G.seen(fl, r, 0).join('#') !== want) return;
        const here = fl[1].map((t, k) => (r.pos[1][k][0] === L ? t + r.pos[1][k][1] : '')).filter(Boolean).sort().join(',');
        out.add(here);
      });
      const list = [...out].sort((a, b) => a.length - b.length).slice(0, 4).map(s => (s ? s.split(',').map(x => [x[0], +x[1]]) : []));
      tipCache = { key, list, more: out.size > 4 };
      return list;
    }

    // ---------------------------------------------------------------------
    // a round
    // ---------------------------------------------------------------------
    function commit() {
      if (M.two && side === 0) {
        meta.p0 = plan.slice(); side = 1; pass = true; freshPlan(); hud(); draw(); F.play('card'); return;
      }
      const mine = M.two ? meta.p0 : plan.slice(), theirs = M.two ? plan.slice() : G.captainOrders(M);
      const bets = M.bet.slice(), was = M.score.slice();
      const res = G.play(M, [mine, theirs]);
      inputs.push([mine, theirs, bets[0], bets[1]]); delete meta.p0;
      side = 0; freshPlan(); tipCache = null; tip = -1;
      battle(res, was);
      save(); hud();
    }
    function addMarks(res, round) {
      marks = marks.filter(m => m.round >= round - 1);
      res.lanes.forEach((ln, L) => {
        let k = 0;
        ln.wrecks.forEach(w => { marks.push({ round, L, side: w.side, kind: w.kind, k: k++ }); });
      });
      if (M.two) return;                       // two at one device: both saw the whole fight
      const s1 = res.seen[0];
      M.fleets[1].forEach((t, i) => {
        const o = res.pos[1][i]; if (!o) return;
        if (!s1[o[0]].split('|')[0].split(',').includes(t + o[1])) return;
        if (res.sunk.some(q => q[0] === 1 && q[1] === i)) return;
        marks.push({ round, L: o[0], side: 1, ghost: t, role: o[1], i });
      });
    }

    // The fight, all three lanes at once: about two and a half seconds, a tap ends it
    function battle(res, was) {
      const actors = [], coins = [], booms = [], T = { show: 0.0, sail: 0.4, hit: 1.05, salv: 1.55, end: 2.35 };
      const vis = (s, i) => s === 0 || M.two || (res.seen[0][res.pos[1][i][0]].split('|')[0].split(',').includes(M.fleets[1][i] + res.pos[1][i][1]));
      const sunkSet = new Set(res.sunk.map(q => q[0] + ':' + q[1]));
      const lastPlan = M.hist[M.hist.length - 1].orders;
      for (let s = 0; s < 2; s++) {
        const groups = {};
        M.fleets[s].forEach((t, i) => { const o = res.pos[s][i]; if (!o) return; const k = o[0] + ':' + o[1]; (groups[k] = groups[k] || []).push(i); });
        Object.keys(groups).forEach(key => {
          const [Ln, role] = key.split(':').map(Number), list = groups[key];
          list.forEach((i, k) => {
            const t = M.fleets[s][i], at = slot(s, Ln, role, k, list.length), moved = res.moved[s].includes(i);
            const from = moved ? slot(s, lastPlan[s][i][0], G.GUARD, 0, 1) : at;
            const a = { s, i, t, L: Ln, role, x0: from.x, y0: from.y, x1: at.x, y1: at.y, show: s === 0 ? -1 : T.show + Math.random() * 0.15, vis: vis(s, i), sink: sunkSet.has(s + ':' + i) ? T.hit + 0.05 : 0, moved, mt: moved ? [0.15, 0.7] : null };
            const ln = res.lanes[Ln];
            if (role === G.RAID) { const o = 1 - s, my = rowY(Ln, o); a.strike = { x: geo.lanes[Ln].M + (at.x < geo.lanes[Ln].M ? -0.62 : 0.62) * geo.sw, y: my + (o ? -0.12 : 0.12) * geo.lanes[Ln].h }; }
            if (role === G.GUARD && ln.R[1 - s] > 0) a.fire = true;
            if (role === G.SALV && ln.lifted[s] > 0) a.salv = true;
            if (t === 'x' && role === G.RAID) a.burn = true;
            actors.push(a);
          });
        });
      }
      // merchants: taken ones sink, gold flies to the raider's chest
      const merch = [];
      res.lanes.forEach((ln, Ln) => {
        for (let s = 0; s < 2; s++) merch.push({ s, L: Ln, x: geo.lanes[Ln].M, y: rowY(Ln, s), sink: ln.take[1 - s] ? T.hit + 0.08 : 0 });
        const any = ln.R[0] || ln.R[1];
        if (any) booms.push({ L: Ln, t: T.hit, x: geo.lanes[Ln].M, y: geo.lanes[Ln].y + geo.lanes[Ln].h / 2 });
        for (let s = 0; s < 2; s++) {
          const o = 1 - s;
          if (ln.take[s]) for (let c = 0; c < M.hist[M.hist.length - 1].vals[Ln]; c++) coins.push({ s, t: T.hit + 0.15 + c * 0.07, x: geo.lanes[Ln].M, y: rowY(Ln, o) });
          else if (ln.R[s]) actors.filter(a => a.s === s && a.L === Ln && a.role === G.RAID).forEach((a, c) => coins.push({ s: o, t: T.hit + 0.25 + c * 0.08, x: a.strike.x, y: a.strike.y }));
          for (let c = 0; c < ln.lifted[s]; c++) coins.push({ s, t: T.salv + 0.35 + c * 0.07, x: geo.lanes[Ln].M + (s ? 1 : -1) * 0.2 * geo.sw, y: geo.lanes[Ln].y + geo.lanes[Ln].h / 2 });
        }
      });
      // "Read you!": the doubled part comes from the middle, a moment later
      for (let s = 0; s < 2; s++) { const extra = res.gain[s] - res.base[s]; for (let c = 0; c < extra; c++) coins.push({ s, t: T.end - 0.25 + c * 0.05, x: geo.sea.x + geo.sea.w / 2, y: geo.sea.y + geo.sea.h / 2, big: true }); }
      coins.forEach(c => { c.x0 = c.x; c.y0 = c.y; });
      const dur = Math.max(T.end, ...coins.map(c => c.t + 0.55)) + 0.15;
      fx = { t: 0, T, actors, merch, coins, booms, res, was, dur, hit: false, salv: false, skip: false, landed: [0, 0] };
      streak = 0; shown = was.slice();
      F.play('go');
      if (K.still()) { fx.skip = true; }
      L.start();
    }
    function endBattle() {
      const res = fx.res; fx = null; shown = M.score.slice();
      if (!K.still()) [0, 1].forEach(s => { if (res.gain[s]) pops.push({ s, text: '+' + res.gain[s], t: 1.1 }); });
      addMarks(res, M.round - 1);
      const g = res.gain;
      if (res.read[0] > 0) { F.flash('Read you! ×2', 1200, 0.42); F.play('combo'); }
      else if (res.read[0] < 0) { F.flash('Misread: theirs ×2', 1200, 0.42); F.play('bad'); }
      else if (res.read[1] > 0 && M.two) { F.flash('Red read you! ×2', 1200, 0.42); }
      F.say('You ' + g[0] + ', ' + (M.two ? 'Red' : M.name) + ' ' + g[1] + '. ' + M.score[0] + ' to ' + M.score[1]);
      hud(); draw(); save();
      if (M.over) { F.later(() => finish(), K.still() ? 0 : 450); return; }
      if (P.diff === 0 && !M.two) { tip = -2; }
      coachNow();
    }

    // ---------------------------------------------------------------------
    // the end of a match
    // ---------------------------------------------------------------------
    function finish() {
      const m = M, mt = meta, won = m.over === 'won', stars = G.starsOf(m);
      M = m; P.set('cur', null);
      const sc = m.score[0] + ' – ' + m.score[1];
      if (m.two) {
        const t = m.over === 'draw' ? 'A draw' : won ? 'Teal wins' : 'Red wins';
        F.play('win'); F.result({ title: t, rows: [['Score', sc]], party: m.over !== 'draw', buttons: [{ label: 'Again', go: true, icon: 'restart', run: () => { startTwo(); return false; } }] });
        return;
      }
      if (won) D.state.won++; else D.state.lost++;
      if (mt.kind === 'cap') {
        let best = false;
        if (won) { best = stars > (D.state.st[mt.n] || 0); D.state.st[mt.n] = Math.max(D.state.st[mt.n] || 0, stars); if (mt.n >= D.state.at && mt.n < G.CAPTAINS.length) D.state.at = mt.n + 1; }
        D.save();
        const next = won && mt.n < G.CAPTAINS.length ? [{ label: 'Next', go: true, icon: 'next', run: () => { startCap(mt.n + 1); return false; } }] : [];
        F.play(won ? 'win' : 'lose');
        F.result({ title: won ? m.name + ' beaten' : m.name + ' wins', stars: won ? stars : null, rows: [['Score', sc, best && stars === 3]], party: won && stars >= 2,
          buttons: [{ label: 'Again', icon: 'restart', go: !next.length, run: () => { startCap(mt.n); return false; } }].concat(next) });
      } else if (mt.kind === 'day') {
        if (won) { D.state.d[mt.day] = Math.max(D.state.d[mt.day] || 0, stars); K.daily(ID, sc, { day: mt.day }); } else K.daily(ID, sc, { day: mt.day, failed: true });
        D.save(); F.play(won ? 'win' : 'lose');
        const streakN = K.streak(D.state.d).cur;
        F.result({ title: won ? 'Daily captain beaten' : m.name + ' wins', stars: won ? stars : null, rows: [['Score', sc], ['Streak', K.plural(streakN, 'day')]], party: won,
          buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Letters of Marque ' + mt.day + ': ' + sc + (won ? ' ' + '★'.repeat(stars) + '☆'.repeat(3 - stars) : '') }); return false; } },
            { label: won ? 'Captains' : 'Again', go: true, run: () => { if (won) nextUp(); else startDaily(); return false; } }] });
      } else if (mt.kind === 'end') {
        const run = P.run || { id: mt.run, k: mt.k };
        if (won) { run.k = mt.k + 1; P.set('run', run); F.play('win'); F.result({ title: 'Captain ' + mt.k + ' beaten', rows: [['Score', sc], ['In a row', mt.k, mt.k > D.state.best]], buttons: [{ label: 'Next captain', go: true, icon: 'next', run: () => { startEndless(true); return false; } }] }); if (mt.k > D.state.best) { D.state.best = mt.k; D.save(); } }
        else { P.set('run', null); D.save(); F.play('lose'); F.result({ title: m.name + ' ends the run', rows: [['Captains beaten', mt.k - 1], ['Best', D.state.best]], buttons: [{ label: 'New run', go: true, icon: 'restart', run: () => { startEndless(); return false; } }] }); }
      }
    }

    // ---------------------------------------------------------------------
    // puzzles: where did the rival stand? Place their ships until every round comes out the same
    // ---------------------------------------------------------------------
    function startPuzzle(n, kept) {
      F.unsheet(); M = null; meta = null; fx = null; pass = false; drag = null; tip = -1;
      PZ = G.puzzle(n); pzRound = 0; pzTries = 0; pzDone = false; pzRes = null;
      plan = PZ.r.map((t, i) => (kept && kept[i] && Array.isArray(kept[i]) ? [K.clamp(kept[i][0] | 0, 0, 2), G.roleOf(t, K.clamp(kept[i][1] | 0, 0, 2))] : null));
      F.root.classList.add('mq-pz'); layout(); pzEval(true); hud(); save();
      coach('Place their ships so every round matches', 'pz');
    }
    function pzEval(quiet) {
      if (!PZ) return;
      if (!plan.every(Boolean)) { pzRes = null; draw(); return; }
      pzRes = PZ.rounds.map(x => G.losses(G.resolve(x.vals, [PZ.f, PZ.r], [x.mine, plan])).join('/') === G.losses(x.res).join('/'));
      if (quiet) { draw(); return; }
      pzTries++;
      if (pzRes.every(Boolean)) {
        pzDone = true; F.play('win'); F.coach.done();
        const st = pzTries <= 1 ? 3 : pzTries <= 3 ? 2 : 1, n = PZ.n;
        const better = st > (D.state.pz[n] || 0); D.state.pz[n] = Math.max(D.state.pz[n] || 0, st); D.save();
        P.set('cur', null);
        F.later(() => F.result({ title: 'Puzzle ' + n + ' solved', stars: st, rows: [['Tries', pzTries, better && st === 3]], party: st === 3,
          buttons: [{ label: 'Captains', run: () => { nextUp(); return false; } }].concat(n < G.PUZZLES ? [{ label: 'Next', go: true, icon: 'next', run: () => { startPuzzle(n + 1); return false; } }] : []) }), 380);
      } else { const bad = pzRes.indexOf(false); pzRound = bad; F.play('bad'); shake = 0.2; L.start(); }
      draw();
    }

    // ---------------------------------------------------------------------
    // sheets
    // ---------------------------------------------------------------------
    function levels(tab) {
      const caps = () => '<div class="ck-cells mq-cells">' + G.CAPTAINS.map((c, k) => {
        const n = k + 1, st = D.state.st[n], locked = n > D.state.at;
        return `<button class="ck-cell${st ? ' done' : ''}" data-n="${n}"${meta && meta.kind === 'cap' && meta.n === n ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc(c.name)}"><span>${n}</span>${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
      }).join('') + '</div>';
      const pzs = () => '<div class="ck-cells mq-cells">' + Array.from({ length: G.PUZZLES }, (x, k) => k + 1).map(n => {
        const st = D.state.pz[n], open = n <= 1 + Object.keys(D.state.pz).length + 2;
        return `<button class="ck-cell${st ? ' done' : ''}" data-p="${n}"${PZ && PZ.n === n ? ' aria-current="true"' : ''}${open ? '' : ' disabled'} aria-label="Puzzle ${n}"><span>${n}</span>${st ? K.stars(st) : ''}</button>`;
      }).join('') + '</div>';
      const s = F.sheet({ title: 'Captains', html: '<div class="mq-tabs"></div><div class="mq-list"></div>' });
      const list = s.q('.mq-list');
      const show = v => { list.innerHTML = v === 'pz' ? pzs() : caps(); const here = list.querySelector('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' }); };
      s.q('.mq-tabs').append(K.seg({ options: [['cap', 'Captains'], ['pz', 'Puzzles']], value: tab || 'cap', onChange: show }));
      show(tab || 'cap');
      list.addEventListener('click', e => { const b = e.target.closest('[data-n],[data-p]'); if (!b || b.disabled) return; if (b.dataset.p) startPuzzle(+b.dataset.p); else startCap(+b.dataset.n); });
    }
    function settings() {
      const body = K.el('div', { class: 'mq-set' });
      body.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', +v); } })]));
      F.sheet({ title: 'Settings', node: body, buttons: [{ label: 'Start over', no: true, run: () => { startOver(); return false; } }, { label: 'Done', go: true }] });
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'All captains, stars and puzzles are forgotten.', ok: 'Start over', no: true }).then(y => {
        if (!y) return; D.state = G.clean({ v: 2 }); D.save(); P.set('cur', null); P.set('run', null); F.unsheet(); startCap(1);
      });
    }

    function coachNow() {
      if (!M || M.over || PZ) return;
      if (M.round === 0 && !plan.some(Boolean)) {
        if (meta.kind === 'cap' && meta.n === 1) { coach('Drag your ships onto the water', 'drag'); return; }
        const nw = meta.kind === 'cap' && G.CAPTAINS[meta.n - 1].new; if (nw) { coach(COACH_NEW[nw], 'new' + nw); return; }
      }
      if (M.round >= 1 && !M.two && marks.some(m => m.side === 1)) { coach('Red outlines show where they were', 'clue'); return; }
      if (M.round >= 2 && !M.two && !M.betUsed[0]) coach('Know their habit? Press Read you!', 'read', true);
    }
    function coach(text, key, top) { F.coach(text, key, top ? { at: 'top' } : undefined); }

    // ---------------------------------------------------------------------
    // what the bar says
    // ---------------------------------------------------------------------
    function hud() {
      const on = M && !PZ;
      readBtn.hidden = !on;
      if (on) {
        const used = M.betUsed[side], b = !!M.bet[side];
        readBtn.disabled = used || !!fx || M.over != null;
        readBtn.setAttribute('aria-pressed', b ? 'true' : 'false');
        readBtn.classList.toggle('mq-on', b);
        readBtn.querySelector('span').textContent = used ? 'Read used' : b ? 'Reading! ×2' : 'Read you!';
      }
      const clr = F.q('.mq-clear'); clr.hidden = !PZ; if (PZ) clr.disabled = pzDone || !plan.some(Boolean);
      C.el.setAttribute('aria-label', PZ ? 'Puzzle ' + PZ.n + ': place ' + PZ.r.length + ' rival ships' : M ? 'You ' + M.score[0] + ', ' + (M.two ? 'Red' : M.name) + ' ' + M.score[1] + ', first to ' + M.to + '. Round ' + (M.round + 1) : 'Sea');
    }

    // ---------------------------------------------------------------------
    // moving pictures
    // ---------------------------------------------------------------------
    function splash(x, y) { if (K.still()) return; for (let k = 0; k < 10; k++) splashes.push({ x, y: y + geo.sw * 0.12, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 90, t: 0.45 }); L.start(); }
    function frame(dt, t) {
      lastT = t;
      if (hold > 0) { hold -= dt; draw(); return; }
      let busy = !!drag || !!fx || splashes.length > 0 || pops.length > 0 || shake > 0 || chestPulse.some(v => v > 0);
      Object.keys(bobs).forEach(i => { bobs[i] -= dt; if (bobs[i] <= 0) delete bobs[i]; else busy = true; });
      if (fx) {
        const was = fx.t;
        if (!window.__hold) fx.t += fx.skip ? 10 : dt;
        if (was < fx.T.sail && fx.t >= fx.T.sail && !fx.skip) F.play('slide');
        if (was < fx.T.hit && fx.t >= fx.T.hit) { if (fx.booms.length) { F.play('hit'); F.play('thud', { after: 0.05 }); if (!fx.skip) { shake = 0.25; hold = 0.06; F.buzz(20); } } }
        fx.coins.forEach(c => {
          const k = (fx.t - c.t) / 0.55;
          if (k >= 1 && !c.done) { c.done = true; shown[c.s]++; chestPulse[c.s] = 0.25; if (!fx.skip) { streak++; F.play('coin', { up: Math.min(14, streak) }); } }
        });
        if (fx.t >= fx.dur) { if (fx.skip) F.play('coin'); endBattle(); }
      }
      chestPulse = chestPulse.map(v => Math.max(0, v - dt));
      pops = pops.filter(p => (p.t -= dt) > 0);
      splashes = splashes.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; return s.t > 0; });
      if (shake > 0) shake = Math.max(0, shake - dt);
      draw();
      // the sea moves for a while after each touch, then lies still until the next
      idle = busy ? 0 : idle + dt;
      if (!busy && (K.still() || PZ || idle > 6)) L.stop();
    }
    let COL = null;
    const cols = () => COL || (COL = K.colors());           // read once, again when the theme changes
    F.onTheme(() => { COL = null; draw(); });

    function draw() {
      if (!geo) return;
      const g = C.clear(), { w, h } = geo, now = K.still() ? 0 : (lastT || 0) / 1000;
      g.save();
      if (shake > 0) g.translate((Math.random() - 0.5) * 8 * shake / 0.25, (Math.random() - 0.5) * 6 * shake / 0.25);
      sea(g, now);
      if (PZ) drawPuzzle(g, now); else if (M) drawMatch(g, now);
      splashes.forEach(s => { g.fillStyle = 'rgba(230,250,245,' + Math.min(1, s.t * 2.4) + ')'; g.beginPath(); g.arc(s.x, s.y, 2.2, 0, 7); g.fill(); });
      g.restore();
      if (PZ) hudPuzzle(g); else if (M) hudMatch(g);
      if (pass) curtain(g);
    }

    function sea(g, now) {
      const { sea: s, lanes, dock } = geo;
      const bg = g.createLinearGradient(0, s.y, 0, s.y + s.h); bg.addColorStop(0, SEA.mid); bg.addColorStop(1, SEA.deep);
      g.fillStyle = bg; g.fillRect(s.x, s.y, s.w, s.h);
      lanes.forEach((ln, L) => {
        // the two halves: yours a little lighter
        g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(ln.x, ln.y, ln.w, ln.h / 2);
        if (L) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(ln.x, ln.y - 1.5, ln.w, 3); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(ln.x, ln.y + 1.5, ln.w, 1); }
        // waves drift past: the merchants sail on
        g.strokeStyle = SEA.line; g.lineWidth = 1.4;
        const sp = 26, off = (now * 18) % sp;
        for (let r = 0; r < 4; r++) {
          const y = ln.y + ln.h * (0.14 + r * 0.24);
          g.beginPath();
          for (let x = ln.x - sp + ((r % 2 ? off * 0.7 : off) * -1 + sp) % sp; x < ln.x + ln.w + sp; x += sp * 2.2) { g.moveTo(x, y); g.quadraticCurveTo(x + sp * 0.35, y - 3, x + sp * 0.7, y); }
          g.stroke();
        }
        // where a drop goes: shield ahead, hook behind, swords across
        const dragging = !!drag, a = dragging ? 0.22 : 0.1, s0 = PZ ? 1 : side;
        const icon = (k, x, y, al) => { g.globalAlpha = al; roleGlyph(g, k, x, y, geo.sw * 0.42, '#e8f4f0'); g.globalAlpha = 1; };
        icon(G.GUARD, ln.x + ln.w * 0.9, rowY(L, s0), a); icon(G.SALV, ln.x + ln.w * 0.1, rowY(L, s0), a); icon(G.RAID, ln.x + ln.w * (s0 ? 0.9 : 0.9), rowY(L, 1 - s0), a);
      });
      if (drag) {
        const fl = fleetNow(), z = zoneAt(drag.x, drag.y - drag.lift, PZ ? 1 : side);
        if (z) {
          const ln = lanes[z[0]], s0 = PZ ? 1 : side, row = z[1] === G.RAID ? 1 - s0 : s0, role = G.roleOf(fl[drag.i], z[1]);
          const x0 = z[1] === G.RAID ? ln.x : z[1] === G.SALV ? ln.x : ln.M, x1 = z[1] === G.RAID ? ln.x + ln.w : z[1] === G.SALV ? ln.M : ln.x + ln.w;
          g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x0, ln.y + row * ln.h / 2, x1 - x0, ln.h / 2);
          g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([6, 5]); g.lineWidth = 1.5; g.strokeRect(x0 + 2, ln.y + row * ln.h / 2 + 2, x1 - x0 - 4, ln.h / 2 - 4); g.setLineDash([]);
          if (role !== z[1]) { g.globalAlpha = 0.5; }
          roleGlyph(g, role, z[1] === G.SALV ? ln.x + ln.w * 0.1 : ln.x + ln.w * 0.9, ln.y + row * ln.h / 2 + ln.h / 4, geo.sw * 0.5, '#ffffff'); g.globalAlpha = 1;
        }
      }
      // the harbor
      const dg = g.createLinearGradient(dock.x, dock.y, dock.x, dock.y + dock.h); dg.addColorStop(0, '#5b4230'); dg.addColorStop(1, '#3e2c1f');
      g.fillStyle = dg; g.fillRect(dock.x, dock.y, dock.w, dock.h);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
      if (geo.wide) for (let x = dock.x + 14; x < dock.x + dock.w; x += 18) { g.beginPath(); g.moveTo(x, dock.y); g.lineTo(x, dock.y + dock.h); g.stroke(); }
      else for (let y = dock.y + 12; y < dock.y + dock.h; y += 16) { g.beginPath(); g.moveTo(dock.x, y); g.lineTo(dock.x + dock.w, y); g.stroke(); }
    }

    function drawMatch(g, now) {
      const { lanes, sw } = geo, R = M.hist[M.hist.length - 1];
      // what is left on the water from the last two rounds
      drawMarks(g, now);
      // merchants with their cargo
      const vals = fx ? M.hist[M.hist.length - 1].vals : G.valsNow(M);
      lanes.forEach((ln, L) => {
        for (let s = 0; s < 2; s++) {
          const m = fx ? fx.merch.find(q => q.s === s && q.L === L) : null, k = m && m.sink ? K.clamp((fx.t - m.sink) / 0.7, 0, 1) : 0;
          merchant(g, ln.M, rowY(L, s) + Math.sin(now * 1.6 + L + s * 2) * 1.5, sw * 1.05, s, vals[L], k);
        }
        // the value of the lane, once, between the two merchants
        coinBadge(g, ln.M, ln.y + ln.h / 2, Math.max(11, sw * 0.24), vals[L]);
      });
      if (fx) drawFight(g, now);
      else {
        // your ships where you put them (in two players: only the one who places)
        const fl = M.fleets[side], spots = dockSpots(side);
        fl.forEach((t, i) => {
          if (M.gone[side].includes(i) || (drag && drag.i === i)) return;
          const p = plan[i] ? placedAt(i) : spots[i]; if (!p) return;
          const b = bobs[i] ? Math.sin(bobs[i] * 30) * 4 : 0;
          if (!plan[i]) { dockSlot(g, p.x, p.y, p.size); ship(g, p.x, p.y + b, p.size, t, side, { dock: true }); }
          else ship(g, p.x, p.y + Math.sin(now * 2 + i) * 1.2, sw, t, side, {});
        });
        if (M.gone[side].length) M.gone[side].forEach(i => { const p = spots[i]; if (p) { g.globalAlpha = 0.3; dockSlot(g, p.x, p.y, p.size); g.globalAlpha = 1; } });
        if (drag) { const sz = sw * 1.15; ship(g, drag.x, drag.y - drag.lift, sz, M.fleets[side][drag.i], side, { lifted: true }); }
        if (tip >= 0) drawTip(g, tip); else if (tip === -2 && M.hist.length) [0, 1, 2].forEach(Ln => drawTip(g, Ln, true));
      }
    }
    function dockSlot(g, x, y, size) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x, y + size * 0.16, size * 0.55, size * 0.16, 0, 0, 7); g.fill(); }
    function drawMarks(g, now) {
      const counts = {};
      marks.forEach(m => {
        const age = (M ? M.round : 0) - 1 - m.round, a = age <= 0 ? 0.85 : 0.4, ln = geo.lanes[m.L];
        if (m.ghost) {
          const key = m.L + ':' + m.role + ':' + m.round, k = counts[key] = (counts[key] || 0) + 1;
          const n = marks.filter(q => q.ghost && q.L === m.L && q.role === m.role && q.round === m.round).length;
          const p = slot(1, m.L, m.role, k - 1, n);
          ship(g, p.x, p.y, geo.sw * (age <= 0 ? 0.85 : 0.7), m.ghost, 1, { ghost: age <= 0 ? 0.8 : 0.32 });
        } else {
          const x = ln.M + (m.side ? 1 : -1) * geo.sw * (0.5 + m.k * 0.45) + (m.round % 2 ? 6 : -6), y = rowY(m.L, m.side) + geo.sw * 0.3;
          wreck(g, x, y + Math.sin(now + m.k) * 1, geo.sw * 0.7, m.side, m.kind, a);
        }
      });
    }
    function drawTip(g, L, small) {
      const list = maybes(L); if (!list.length || (list.length === 1 && !list[0].length)) return;   // nothing could have been there
      const ln = geo.lanes[L], sz = Math.max(20, geo.sw * 0.5), rowH = sz * 0.95, wbox = Math.min(ln.w * 0.62, Math.max(...list.map(r => r.length), 1) * sz * 1.05 + 22);
      const hbox = Math.min(ln.h * 0.48, rowH * list.length + 10), x = ln.x + ln.w - wbox - 6, y = ln.y + ln.h / 2 + 2;
      if (small) { g.globalAlpha = 0.85; }
      g.fillStyle = 'rgba(14,30,38,.86)'; K.rr(g, x, y, wbox, hbox, 8); g.fill();
      g.strokeStyle = SIDE[1].coin; g.lineWidth = 1; g.stroke();
      list.forEach((r, k) => {
        const yy = y + 6 + rowH * (k + 0.55); if (yy > y + hbox) return;
        if (!r.length) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(x + 10, yy); g.lineTo(x + 28, yy); g.stroke(); return; }
        r.forEach((q, j) => { const xx = x + 12 + j * sz * 1.05 + sz / 2; ship(g, xx, yy + sz * 0.12, sz * 0.9, q[0], 1, {}); roleGlyph(g, q[1], xx + sz * 0.34, yy - sz * 0.32, sz * 0.36, '#ffffff'); });
      });
      g.globalAlpha = 1;
    }
    function drawFight(g, now) {
      const T = fx.T, t = fx.t, sw = geo.sw;
      fx.actors.forEach(a => {
        if (!a.vis) return;
        let x = a.x1, y = a.y1, al = 1, tilt = 0, sink = 0;
        if (a.show >= 0) al = K.clamp((t - a.show) / 0.3, 0, 1);
        if (a.mt) { const k = ease(K.clamp((t - a.mt[0]) / (a.mt[1] - a.mt[0]), 0, 1)); x = a.x0 + (a.x1 - a.x0) * k; y = a.y0 + (a.y1 - a.y0) * k; }
        if (a.strike) { const k = ease(K.clamp((t - T.sail) / (T.hit - T.sail), 0, 1)); x += (a.strike.x - x) * k * 0.85; y += (a.strike.y - y) * k * 0.85; }
        if (a.salv) { const k = ease(K.clamp((t - T.salv) / 0.45, 0, 1)); x += (geo.lanes[a.L].M + (a.s ? 1 : -1) * sw * 0.55 - x) * k * 0.7; y += (geo.lanes[a.L].y + geo.lanes[a.L].h / 2 - y) * k * 0.5; }
        if (a.sink) { const k = K.clamp((t - a.sink) / 0.75, 0, 1); tilt = k * (a.s ? -0.5 : 0.5); sink = k; }
        y += Math.sin(now * 2 + a.i) * 1.2;
        if (al <= 0) return;
        ship(g, x, y, sw, a.t, a.s, { alpha: al, tilt, sink, burn: a.burn && t > T.hit - 0.2 });
        if (a.fire && t > T.hit - 0.15 && t < T.hit + 0.3) muzzle(g, x + (a.s ? -1 : 1) * 0 + sw * 0.1, y - sw * 0.05, a.s);
        if (a.salv && t > T.salv + 0.25 && t < T.salv + 0.6) { g.fillStyle = 'rgba(255,220,120,.8)'; g.beginPath(); g.arc(x, y - sw * 0.45, 3 + 3 * Math.sin((t - T.salv) * 20), 0, 7); g.fill(); }
      });
      // smoke and flashes where they met
      fx.booms.forEach(b => {
        const k = (t - b.t) / 0.9; if (k < 0 || k > 1) return;
        for (let j = 0; j < 5; j++) { const r = sw * (0.25 + k * 0.5) * (0.7 + (j % 3) * 0.2), ang = j * 1.3; g.fillStyle = 'rgba(230,230,225,' + (0.55 * (1 - k)) + ')'; g.beginPath(); g.arc(b.x + Math.cos(ang) * sw * 0.6 * (0.4 + k), b.y + Math.sin(ang) * sw * 0.3 - k * sw * 0.3, r, 0, 7); g.fill(); }
        if (k < 0.18) { g.fillStyle = 'rgba(255,214,120,' + (1 - k / 0.18) + ')'; g.beginPath(); g.arc(b.x, b.y, sw * 0.5, 0, 7); g.fill(); }
      });
      // coins on their way to the chests
      fx.coins.forEach(c => {
        const k = (t - c.t) / 0.55; if (k < 0 || k >= 1) { if (k < 0 && k > -0.4 && !c.big) { g.globalAlpha = 0.6; coin(g, c.x0, c.y0 - (k + 0.4) * 20, 6); g.globalAlpha = 1; } return; }
        const ch = chestAt(c.s), e = ease(k), x = c.x0 + (ch.x - c.x0) * e, y = c.y0 + (ch.y - c.y0) * e - Math.sin(k * Math.PI) * 50;
        coin(g, x, y, c.big ? 8 : 6.5);
      });
    }
    function muzzle(g, x, y, s) { g.fillStyle = 'rgba(255,200,90,.9)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(240,240,235,.6)'; g.beginPath(); g.arc(x + (s ? -8 : 8), y - 4, 7, 0, 7); g.fill(); }
    const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

    // the bar on top: two chests, the captain between them
    function chestAt(s) { const w = geo.w; return { x: s ? w - 34 : 34, y: geo.hud / 2 + 2 }; }
    function hudMatch(g) {
      const { w, hud } = geo, col = cols();
      g.fillStyle = col.dark ? '#1d2328' : '#e9e4d6'; g.fillRect(0, 0, w, hud);
      g.fillStyle = col.dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; g.fillRect(0, hud - 1, w, 1);
      for (let s = 0; s < 2; s++) {
        const c = chestAt(s), pulse = chestPulse[s] > 0 ? 1 + chestPulse[s] * 0.8 : 1, bet = M.bet[s] && !M.betUsed[s] && (s === side || !M.two);
        chest(g, c.x, c.y + 2, 30 * pulse, s, bet);
        const v = shown[s], tx = s ? c.x - 26 : c.x + 26;
        g.textBaseline = 'middle'; g.font = '700 22px ' + col.font; const vw = g.measureText(v).width; g.font = '600 13px ' + col.font; const tw = g.measureText('/' + M.to).width;
        const x0 = s ? tx - vw - tw - 2 : tx;
        g.textAlign = 'left'; g.fillStyle = col.text; g.font = '700 22px ' + col.font; g.fillText(v, x0, c.y - 6);
        g.fillStyle = col.muted; g.font = '600 13px ' + col.font; g.fillText('/' + M.to, x0 + vw + 2, c.y - 3);
        // how near the target: a bar of coins
        const bw = Math.min(w * 0.24, 120), bx = s ? tx - bw : tx, by = c.y + 12, k = K.clamp(v / M.to, 0, 1);
        g.fillStyle = K.alpha(col.text, 0.14); K.rr(g, bx, by, bw, 6, 3); g.fill();
        g.fillStyle = s ? SIDE[1].hull : SIDE[0].hull; K.rr(g, s ? bx + bw * (1 - k) : bx, by, bw * k, 6, 3); g.fill();
      }
      pops.forEach(p => { const c = chestAt(p.s), k = 1 - p.t / 1.1; g.globalAlpha = Math.min(1, p.t * 2.5); g.fillStyle = SIDE[p.s].coin; g.font = '800 18px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.text, c.x, hud + 16 + k * 10); g.globalAlpha = 1; });
      // the captain: a face and a name; dots for the rounds
      const cx = w / 2, cy = hud * 0.42, r = Math.min(17, hud * 0.3);
      if (M.two) { g.fillStyle = col.text; g.font = '700 15px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(side ? 'Red' : 'Teal', cx, cy); }
      else face(g, cx, cy, r, M.look, M.name, mood());
      g.fillStyle = col.muted; g.font = '600 12px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const label = M.two ? '' : M.name; if (label) g.fillText(label.length > 16 ? label.slice(0, 15) + '…' : label, cx, hud - 5);
      // round dots under the face
      if (!M.two) for (let k = 0; k < 6; k++) { const x = cx + r + 10 + (k % 3) * 7, y = cy - 5 + Math.floor(k / 3) * 8; g.fillStyle = k < M.round ? K.alpha(col.text, 0.75) : K.alpha(col.text, 0.18); g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
    }
    function mood() { const e = M.hist[M.hist.length - 1]; if (!e || fx) return 0; return e.res.gain[1] > e.res.gain[0] ? 1 : e.res.gain[1] < e.res.gain[0] ? -1 : 0; }
    function curtain(g) {
      const col = cols(); g.fillStyle = 'rgba(10,20,26,.94)'; g.fillRect(0, 0, geo.w, geo.h);
      ship(g, geo.w / 2, geo.h / 2 - 30, 80, 'f', 1, {});
      g.fillStyle = '#fff'; g.font = '700 22px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Red’s turn', geo.w / 2, geo.h / 2 + 40);
      g.font = '500 15px ' + col.font; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Teal looks away · tap', geo.w / 2, geo.h / 2 + 68);
    }

    // ---------------------------------------------------------------------
    // the puzzle screen
    // ---------------------------------------------------------------------
    function drawPuzzle(g, now) {
      const { lanes, sw } = geo, x = PZ.rounds[pzRound];
      lanes.forEach((ln, L) => {
        for (let s = 0; s < 2; s++) merchant(g, ln.M, rowY(L, s), sw * 1.05, s, x.vals[L], x.res.lanes[L].take[1 - s] ? 0.55 : 0);
        coinBadge(g, ln.M, ln.y + ln.h / 2, Math.max(11, sw * 0.24), x.vals[L]);
        // what was lost here this round
        let k = 0;
        x.res.lanes[L].wrecks.forEach(w => { if (w.kind === 's') { wreck(g, ln.M + (w.side ? 1 : -1) * sw * (0.55 + k * 0.45), rowY(L, w.side) + sw * 0.32, sw * 0.7, w.side, 's', 0.9); k++; } });
        for (let s = 0; s < 2; s++) {
          const c = x.res.lanes[L].coins[s]; if (!c) continue;
          const cx = s ? ln.x + ln.w - 26 : ln.x + 26, cy = ln.y + ln.h / 2;
          coin(g, cx, cy, 9); g.fillStyle = s ? SIDE[1].coin : SIDE[0].coin; g.font = '700 14px ' + cols().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+' + c, cx, cy + (s ? 18 : -18));
        }
      });
      // your ships of that round
      const groups = {};
      PZ.f.forEach((t, i) => { const o = x.mine[i], r = G.roleOf(t, o[1]); (groups[o[0] + ':' + r] = groups[o[0] + ':' + r] || []).push(i); });
      Object.keys(groups).forEach(kk => { const [Ln, r] = kk.split(':').map(Number); groups[kk].forEach((i, k) => { const p = slot(0, Ln, r, k, groups[kk].length); ship(g, p.x, p.y, sw * 0.92, PZ.f[i], 0, { alpha: 0.95 }); }); });
      // the rival's, as you think they were
      const spots = dockSpots(1);
      PZ.r.forEach((t, i) => {
        if (drag && drag.i === i) return;
        const p = plan[i] ? placedAt(i) : spots[i];
        if (!plan[i]) { dockSlot(g, p.x, p.y, p.size); ship(g, p.x, p.y, p.size, t, 1, { dock: true }); } else ship(g, p.x, p.y, sw, t, 1, {});
      });
      if (drag) ship(g, drag.x, drag.y - drag.lift, sw * 1.15, PZ.r[drag.i], 1, { lifted: true });
    }
    function pzChips() {
      const n = PZ.rounds.length, w = Math.min(64, (geo.w - 120) / n), x0 = geo.w / 2 - (n * w) / 2;
      return PZ.rounds.map((r, k) => ({ x: x0 + k * w, y: 8, w: w - 6, h: geo.hud - 16, k }));
    }
    function hudPuzzle(g) {
      const { w, hud } = geo, col = cols();
      g.fillStyle = col.dark ? '#1d2328' : '#e9e4d6'; g.fillRect(0, 0, w, hud);
      g.fillStyle = col.text; g.font = '700 15px ' + col.font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('#' + PZ.n, 12, hud / 2);
      pzChips().forEach(c => {
        const on = c.k === pzRound, ok = pzRes ? pzRes[c.k] : null;
        g.fillStyle = on ? col.accent : K.alpha(col.text, 0.1); K.rr(g, c.x, c.y, c.w, c.h, 8); g.fill();
        g.fillStyle = on ? '#fff' : col.text; g.font = '700 15px ' + col.font; g.textAlign = 'center'; g.fillText(c.k + 1, c.x + c.w / 2 - (ok == null ? 0 : 8), c.y + c.h / 2);
        if (ok != null) { g.strokeStyle = on ? '#fff' : ok ? col.success : col.error; g.lineWidth = 2.4; g.beginPath(); const cx = c.x + c.w / 2 + 10, cy = c.y + c.h / 2; if (ok) { g.moveTo(cx - 5, cy); g.lineTo(cx - 1, cy + 4); g.lineTo(cx + 6, cy - 5); } else { g.moveTo(cx - 4, cy - 4); g.lineTo(cx + 4, cy + 4); g.moveTo(cx + 4, cy - 4); g.lineTo(cx - 4, cy + 4); } g.stroke(); }
      });
      g.fillStyle = col.muted; g.font = '600 12px ' + col.font; g.textAlign = 'right'; g.fillText(pzTries ? K.plural(pzTries, 'try', 'tries') : '', w - 12, hud / 2);
    }
    // ---------------------------------------------------------------------
    // pictures, all drawn here
    // ---------------------------------------------------------------------
    function ship(g, x, y, len, t, s, o) {
      const S = SIDE[s], L = len;
      g.save(); g.translate(x, y);
      if (o.ghost) g.globalAlpha = o.ghost;
      else if (o.alpha != null) g.globalAlpha = o.alpha;
      if (o.sink) { g.globalAlpha *= 1 - o.sink * 0.9; g.translate(0, o.sink * L * 0.35); }
      if (o.tilt) g.rotate(o.tilt);
      if (s) g.scale(-1, 1);              // the rival sails the other way round, so that both bows show where they go
      g.scale(1, 1);
      if (o.lifted) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, L * 0.42, L * 0.45, L * 0.1, 0, 0, 7); g.fill(); g.scale(1.06, 1.06); }
      const big = t === 'f' ? 1.12 : t === 't' ? 1.05 : t === 'c' ? 0.92 : 1;
      g.scale(big, big);
      const hl = L * 0.5, hh = L * 0.17;
      if (o.ghost) { g.setLineDash([4, 3]); g.strokeStyle = S.coin; g.lineWidth = 1.6; }
      // hull
      g.beginPath();
      if (t === 't') { g.moveTo(-hl, -hh * 0.2); g.lineTo(hl, -hh * 0.2); g.lineTo(hl * 0.8, hh); g.lineTo(-hl * 0.85, hh); g.closePath(); }
      else if (t === 'c') { g.moveTo(-hl * 0.9, -hh * 0.3); g.lineTo(hl * 1.05, -hh * 0.35); g.quadraticCurveTo(hl * 0.6, hh, 0, hh * 0.9); g.lineTo(-hl * 0.8, hh * 0.8); g.closePath(); }
      else { g.moveTo(-hl, -hh * 0.5); g.lineTo(hl * 0.95, -hh * 0.4); g.quadraticCurveTo(hl * 0.75, hh * 1.05, hl * 0.1, hh); g.lineTo(-hl * 0.75, hh); g.closePath(); }
      if (o.ghost) g.stroke(); else { g.fillStyle = t === 'x' ? '#2a211d' : S.hull; g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-hl * 0.8, hh * 0.35, hl * 1.6, hh * 0.25); }
      if (!o.ghost && t === 'f') { g.fillStyle = 'rgba(255,240,200,.85)'; for (let k = -2; k <= 2; k++) g.fillRect(k * hl * 0.3 - 2, -hh * 0.05, 4, 3.5); }
      // masts and sails
      const sail = (mx, top, wd, tri) => {
        g.beginPath();
        if (tri) { g.moveTo(mx, -hh * 0.6); g.lineTo(mx, -top); g.lineTo(mx + wd, -hh * 0.6); g.closePath(); }
        else { g.moveTo(mx - wd / 2, -top); g.quadraticCurveTo(mx + wd * 0.1, -top * 0.62, mx - wd / 2, -hh * 0.8); g.lineTo(mx + wd / 2, -hh * 0.8); g.quadraticCurveTo(mx + wd * 0.75, -top * 0.62, mx + wd / 2, -top); g.closePath(); }
        if (o.ghost) g.stroke(); else { g.fillStyle = t === 'x' ? '#4a2f22' : S.sail; g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke(); }
        g.strokeStyle = o.ghost ? S.coin : '#3a2a1e'; g.lineWidth = 1.5; if (!o.ghost) { g.beginPath(); g.moveTo(mx, -hh * 0.4); g.lineTo(mx, -top - 4); g.stroke(); }
      };
      const tall = L * 0.62;
      if (t === 's' || t === 'l') sail(0, tall, L * 0.42);
      else if (t === 'f') { sail(-hl * 0.42, tall * 0.92, L * 0.34); sail(hl * 0.3, tall, L * 0.38); }
      else if (t === 'c') { sail(-hl * 0.25, tall * 1.02, L * 0.55, true); }
      else if (t === 'x') sail(0, tall * 0.9, L * 0.4);
      else if (t === 't') { // a crane with a hook
        g.strokeStyle = o.ghost ? S.coin : '#3a2a1e'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-hl * 0.3, -hh * 0.2); g.lineTo(-hl * 0.3, -tall * 0.8); g.lineTo(hl * 0.55, -tall * 0.55); g.stroke();
        g.lineWidth = 1.2; g.beginPath(); g.moveTo(hl * 0.55, -tall * 0.55); g.lineTo(hl * 0.55, -tall * 0.22); g.stroke();
        g.beginPath(); g.arc(hl * 0.55, -tall * 0.16, L * 0.05, 0, Math.PI); g.stroke();
        if (!o.ghost) { g.fillStyle = S.sail; g.fillRect(-hl * 0.75, -hh * 0.9, hl * 0.4, hh * 0.7); }
      }
      if (t === 'l') { // a crow's nest and a spyglass
        g.fillStyle = o.ghost ? 'transparent' : '#3a2a1e'; g.fillRect(-L * 0.07, -tall - 9, L * 0.14, 6);
        g.strokeStyle = o.ghost ? S.coin : '#d8c07a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(L * 0.04, -tall - 7); g.lineTo(L * 0.2, -tall - 12); g.stroke();
      }
      // flags: a pennant for you, a square with a cross for the rival
      if (!o.ghost) {
        const fx0 = t === 'f' ? hl * 0.3 : t === 'c' ? -hl * 0.25 : t === 't' ? -hl * 0.3 : 0, ft = (t === 'c' ? tall * 1.02 : t === 't' ? tall * 0.8 : tall) + 4;
        g.fillStyle = S.flag;
        if (s === 0) { g.beginPath(); g.moveTo(fx0, -ft); g.lineTo(fx0 - L * 0.2, -ft + 3.5); g.lineTo(fx0, -ft + 7); g.closePath(); g.fill(); }
        else { g.fillRect(fx0 - L * 0.15, -ft, L * 0.15, L * 0.11); g.strokeStyle = '#2a1a16'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(fx0 - L * 0.13, -ft + 1.5); g.lineTo(fx0 - L * 0.02, -ft + L * 0.11 - 1.5); g.moveTo(fx0 - L * 0.02, -ft + 1.5); g.lineTo(fx0 - L * 0.13, -ft + L * 0.11 - 1.5); g.stroke(); }
      }
      if (t === 'x' && !o.ghost) { // flames that wait
        const f = o.burn ? 1.8 : 0.8, now = K.still() ? 0 : (lastT || 0) / 140;
        for (let k = 0; k < 3; k++) { g.fillStyle = k % 2 ? 'rgba(255,170,40,.95)' : 'rgba(255,90,30,.9)'; g.beginPath(); const fx1 = (k - 1) * hl * 0.45; g.moveTo(fx1 - 5 * f, -hh * 0.5); g.quadraticCurveTo(fx1, -hh * 0.5 - (10 + 4 * Math.sin(now + k)) * f, fx1 + 5 * f, -hh * 0.5); g.fill(); }
      }
      g.setLineDash([]);
      g.restore();
    }
    function roleGlyph(g, r, x, y, s, color) {
      g.save(); g.translate(x, y); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = Math.max(1.6, s * 0.12); g.lineCap = 'round'; g.lineJoin = 'round';
      if (r === G.GUARD) { g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(s * 0.42, -s * 0.32); g.quadraticCurveTo(s * 0.4, s * 0.25, 0, s * 0.52); g.quadraticCurveTo(-s * 0.4, s * 0.25, -s * 0.42, -s * 0.32); g.closePath(); g.stroke(); }
      else if (r === G.RAID) { g.beginPath(); g.moveTo(-s * 0.42, -s * 0.42); g.lineTo(s * 0.42, s * 0.42); g.moveTo(s * 0.42, -s * 0.42); g.lineTo(-s * 0.42, s * 0.42); g.moveTo(-s * 0.48, s * 0.18); g.lineTo(-s * 0.18, s * 0.48); g.moveTo(s * 0.48, s * 0.18); g.lineTo(s * 0.18, s * 0.48); g.stroke(); }
      else { g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(0, s * 0.28); g.arc(-s * 0.22, s * 0.28, s * 0.22, 0, Math.PI * 0.95); g.stroke(); g.beginPath(); g.arc(0, -s * 0.5, s * 0.1, 0, 7); g.stroke(); }
      g.restore();
    }
    function merchant(g, x, y, L, s, val, sink) {
      g.save(); g.translate(x, y + sink * L * 0.35); if (sink) { g.rotate(sink * (s ? -0.45 : 0.45)); g.globalAlpha = 1 - sink * 0.85; }
      if (s) g.scale(-1, 1);
      const hl = L * 0.5, hh = L * 0.2;
      g.beginPath(); g.moveTo(-hl, -hh * 0.6); g.lineTo(hl * 0.92, -hh * 0.6); g.quadraticCurveTo(hl * 0.8, hh * 1.1, 0, hh); g.quadraticCurveTo(-hl * 0.9, hh, -hl, -hh * 0.6); g.closePath();
      g.fillStyle = '#7a5532'; g.fill(); g.fillStyle = s ? SIDE[1].hull : SIDE[0].hull; g.fillRect(-hl * 0.92, -hh * 0.6, hl * 1.84, hh * 0.32);
      // the cargo: one crate for each coin it is worth
      const cw = Math.min(L * 0.17, L * 0.7 / Math.max(1, val));
      for (let k = 0; k < val; k++) { const cx = -hl * 0.55 + k * cw * 1.1; g.fillStyle = '#c99a52'; g.fillRect(cx, -hh * 0.6 - cw * 0.85, cw, cw * 0.85); g.strokeStyle = '#6b4a22'; g.lineWidth = 1; g.strokeRect(cx + 0.5, -hh * 0.6 - cw * 0.85 + 0.5, cw - 1, cw * 0.85 - 1); }
      g.strokeStyle = '#3a2a1e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hl * 0.45, -hh * 0.6); g.lineTo(hl * 0.45, -L * 0.62); g.stroke();
      g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(hl * 0.45, -L * 0.6); g.quadraticCurveTo(hl * 0.95, -L * 0.42, hl * 0.45, -hh * 0.9); g.closePath(); g.fill();
      g.restore();
      if (sink > 0 && sink < 1) for (let k = 0; k < val; k++) coin(g, x + (k - val / 2) * 9, y - sink * 30 - k * 4, 5);
    }
    function wreck(g, x, y, L, s, kind, a) {
      g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(s ? 0.35 : -0.35);
      g.fillStyle = kind === 'm' ? '#6a4a2c' : SIDE[s].dark;
      g.beginPath(); g.moveTo(-L * 0.4, -L * 0.04); g.lineTo(L * 0.1, -L * 0.1); g.lineTo(L * 0.02, L * 0.08); g.lineTo(-L * 0.35, L * 0.1); g.closePath(); g.fill();
      g.strokeStyle = kind === 'm' ? '#c99a52' : SIDE[s].hull; g.lineWidth = 2; g.beginPath(); g.moveTo(-L * 0.05, -L * 0.08); g.lineTo(L * 0.18, -L * 0.36); g.stroke();
      g.fillStyle = kind === 'm' ? '#c99a52' : SIDE[s].hull; g.fillRect(L * 0.2, -L * 0.02, L * 0.12, L * 0.08); g.fillRect(-L * 0.55, L * 0.02, L * 0.1, L * 0.06);
      g.restore();
    }
    function coin(g, x, y, r) { g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#a77a1c'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, 7); g.fill(); }
    function coinBadge(g, x, y, r, v) {
      coin(g, x, y, r); g.fillStyle = '#5b3f0c'; g.font = '800 ' + Math.round(r * 1.15) + 'px ' + cols().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, x, y + 1);
    }
    function chest(g, x, y, s, side0, glow) {
      g.save(); g.translate(x, y);
      if (glow) { g.fillStyle = 'rgba(255,215,90,.35)'; g.beginPath(); g.arc(0, 0, s * 0.75, 0, 7); g.fill(); }
      g.fillStyle = SIDE[side0].dark; K.rr(g, -s * 0.45, -s * 0.1, s * 0.9, s * 0.42, 3); g.fill();
      g.fillStyle = SIDE[side0].hull; g.beginPath(); g.moveTo(-s * 0.45, -s * 0.08); g.quadraticCurveTo(0, -s * 0.5, s * 0.45, -s * 0.08); g.closePath(); g.fill();
      g.fillStyle = '#f2c14e'; g.fillRect(-s * 0.07, -s * 0.12, s * 0.14, s * 0.16);
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.strokeRect(-s * 0.45, -s * 0.1, s * 0.9, s * 0.42);
      g.restore();
    }
    // a captain: skin, hat, a beard or a patch; smug when ahead in the last round, cross when behind
    function face(g, x, y, r, look, name, md) {
      const h = Math.abs(K.hash(name || 'x') | 0);
      g.save(); g.translate(x, y);
      g.fillStyle = SKIN[look[0] % SKIN.length]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      if (h % 3 === 0) { g.fillStyle = HATS[(h >> 3) % HATS.length]; g.beginPath(); g.arc(0, r * 0.35, r * 0.95, 0.15, Math.PI - 0.15); g.fill(); }   // a beard
      // eyes
      g.fillStyle = '#1e1a18'; g.beginPath(); g.arc(-r * 0.36, -r * 0.08, r * 0.11, 0, 7); g.fill();
      if (h % 4 === 1) { g.fillRect(r * 0.18, -r * 0.24, r * 0.38, r * 0.3); g.strokeStyle = '#1e1a18'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-r * 0.9, -r * 0.55); g.lineTo(r * 0.9, 0); g.stroke(); }
      else { g.beginPath(); g.arc(r * 0.36, -r * 0.08, r * 0.11, 0, 7); g.fill(); }
      // mouth
      g.strokeStyle = '#4a2a20'; g.lineWidth = 1.6; g.beginPath();
      if (md > 0) g.arc(0, r * 0.22, r * 0.3, 0.2, Math.PI - 0.2); else if (md < 0) g.arc(0, r * 0.62, r * 0.3, Math.PI + 0.35, -0.35); else { g.moveTo(-r * 0.25, r * 0.38); g.lineTo(r * 0.25, r * 0.38); }
      g.stroke();
      if (h % 5 === 2) { g.strokeStyle = '#3a2a1e'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-r * 0.4, r * 0.25); g.quadraticCurveTo(0, r * 0.05, r * 0.4, r * 0.25); g.stroke(); }   // a moustache
      // hat
      const hc = HATS[look[1] % HATS.length];
      g.fillStyle = hc;
      const style = look[1] % 3;
      if (style === 0) { g.beginPath(); g.moveTo(-r * 1.25, -r * 0.45); g.quadraticCurveTo(0, -r * 1.75, r * 1.25, -r * 0.45); g.quadraticCurveTo(0, -r * 0.8, -r * 1.25, -r * 0.45); g.fill(); }
      else if (style === 1) { g.beginPath(); g.ellipse(0, -r * 0.62, r * 1.2, r * 0.42, 0, Math.PI, 0); g.fill(); g.fillStyle = '#d9b24a'; g.beginPath(); g.arc(0, -r * 0.82, r * 0.14, 0, 7); g.fill(); }
      else { g.beginPath(); g.arc(0, -r * 0.35, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill(); g.fillRect(r * 0.6, -r * 0.55, r * 0.6, r * 0.18); }
      g.restore();
    }

    F.peek = () => ({ M, meta, plan, side, fx: !!fx, pass, PZ: PZ ? { n: PZ.n, answer: PZ.answer, r: PZ.r, theirs: PZ.theirs } : null, pzRes, pzDone, data: D.state, geo,
      // a point on the page for tests: ship i in the dock, or the middle of a zone
      ship: i => { const r = C.el.getBoundingClientRect(), p = plan[i] ? placedAt(i) : dockSpots(PZ ? 1 : side)[i]; return p ? [r.left + p.x, r.top + p.y] : null; },
      zone: (L, role, s) => { const r = C.el.getBoundingClientRect(), ln = geo.lanes[L], me = s == null ? (PZ ? 1 : side) : s, row = role === G.RAID ? 1 - me : me; return [r.left + (role === G.GUARD ? ln.x + ln.w * 0.78 : role === G.SALV ? ln.x + ln.w * 0.2 : ln.x + ln.w * 0.3), r.top + ln.y + ln.h * (row ? 0.75 : 0.25)]; },
      reader: () => (M && !M.two ? G.bestAgainst(M, G.captainOrders(M)) : null),
      skip: () => { if (fx) fx.skip = true; },
      // for pictures and tests: start something, drop a ship without a hand
      cap: n => startCap(n), puzzle: n => startPuzzle(n), two: () => startTwo(), daily: () => startDaily(), endless: () => startEndless(),
      drop: (i, L, r) => { if (canPlace()) put(i, [L, r]); }, levels: tab => levels(tab), settings: () => settings() });

    // ---- go on where it was left
    const cur = P.cur;
    if (cur && cur.pz && cur.pz >= 1 && cur.pz <= G.PUZZLES) startPuzzle(cur.pz | 0, Array.isArray(cur.plan) ? cur.plan : null);
    else if (cur && cur.meta && ['cap', 'day', 'end', 'two'].includes(cur.meta.kind) && Array.isArray(cur.inputs)) { try { start(cur.meta, cur.inputs.filter(x => Array.isArray(x) && Array.isArray(x[0]) && Array.isArray(x[1]))); } catch (e) { P.set('cur', null); nextUp(); } }
    else nextUp();
    if (!K.still()) L.start();
  }

  Cade.registerWidget({
    name: 'Letters of Marque',
    description: 'Drag ships into three sea lanes to guard, raid or salvage, read each rival captain’s habit from the wrecks, and win the gold',
    icon: '🏴‍☠️',
    tags: 'game,strategy,ships,bluff,deduction,naval,pirates,duel,puzzle,daily,two players',
    open
  });
})();
