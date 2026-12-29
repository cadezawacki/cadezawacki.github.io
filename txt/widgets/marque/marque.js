/* Letters of Marque — an admiralty table on a small island: each week every admiral orders ships to escort, raid or
 * salvage in three shipping lanes; the only thing anybody learns is the gazette's list of losses. A campaign of six
 * wars (the story and the engagements are in marque-story.js), a free game of two to four admirals and a series of
 * deduction puzzles with one answer each, one of them a day.
 * Rules, robots, deduction and puzzles need no page: node txt/widgets/marque/marque.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The rules. Every number is whole hulls; crowns may come in halves.
  // =========================================================================
  const TRADE = { grain: { t: 150, v: 2, m: 4, word: 'grain' }, silver: { t: 60, v: 6, m: 2, word: 'silver' }, tar: { t: 100, v: 4, m: 3, word: 'tar' } };
  const TYPE = {
    sloop: { p: 1, c: 1, cost: 8, name: 'Sloop', short: 'S' },
    frigate: { p: 2, c: 0, cost: 14, name: 'Frigate', short: 'F' },
    tender: { p: 0, c: 2, cost: 8, name: 'Tender', short: 'T' },
    line: { p: 4, c: 0, cost: 30, name: 'Ship of the line', short: 'L' }
  };
  const TYPES = ['sloop', 'frigate', 'tender', 'line'];
  const ROLES = ['Escort', 'Raid', 'Salvage'];
  const COST = { repair: 2, bribe: 3, spy: 2, outrage: 4, ransom: 3 };
  const GALE = 1, FOG = 2, OVERDUE = 2;

  // 's3f1t1L1' → ['sloop','sloop','sloop','frigate','tender','line']
  function fleetOf(code) {
    const out = [], map = { s: 'sloop', f: 'frigate', t: 'tender', L: 'line' };
    String(code || '').replace(/([sftL])(\d*)/g, (x, k, n) => { for (let i = 0; i < (n === '' ? 1 : +n); i++) out.push(map[k]); return ''; });
    return out;
  }
  const fleetCode = list => TYPES.map(t => { const n = list.filter(x => x === t).length; return n ? { sloop: 's', frigate: 'f', tender: 't', line: 'L' }[t] + n : ''; }).join('');
  const lane = d => { const T = TRADE[d.trade]; return { name: d.name, trade: d.trade, m: d.m || T.m, t: T.t, v: T.v, n: d.n || 0, ghost: d.ghost || 0 }; };

  // An order is one number per ship: lane * 3 + role (0 escort, 1 raid, 2 salvage), or 9 + lane: a ship of the line sailing there.
  function can(ship, code) {
    if (code == null || code < 0) return false;
    if (ship.t === 'line') return code >= 9 ? code - 9 !== ship.pos && code < 12 : code < 9 && ((code / 3) | 0) === ship.pos && code % 3 !== 2;
    if (code >= 9) return false;
    const r = code % 3;
    return ship.t === 'tender' ? r === 2 : ship.t === 'frigate' ? r !== 2 : true;
  }
  const power = s => Math.max(0, TYPE[s.t].p - (s.dmg ? 1 : 0));
  // What a fleet's orders put into each lane: [{ E, R, C }]
  function sums(fleet, orders) {
    const P = [0, 1, 2].map(() => ({ E: 0, R: 0, C: 0 }));
    fleet.forEach((s, i) => { const c = orders[i]; if (s.gone || c == null || c < 0 || c >= 9) return; const p = P[(c / 3) | 0], r = c % 3; if (r === 0) p.E += power(s); else if (r === 1) p.R += power(s); else p.C += TYPE[s.t].c; });
    return P;
  }

  // One lane, one week. P[a] = { E, R, C, ff: a false flag here }. → what happened, per admiral
  // Allies (the same side) sail one convoy of ln.m hulls and add their escorts; its losses are shared.
  function fight(P, ln, gale, side) {
    const n = P.length, sd = side || P.map((p, i) => i), keys = [...new Set(sd)], avail = Math.max(0, ln.m - (gale ? 1 : 0));
    const Rt = P.reduce((s, p) => s + p.R, 0);
    const o = { inc: [], Ee: [], sunk: [], beat: [], held: [], salv: [], taken: [], prize: [], share: [], repel: [], by: [], neutral: 0, wrecks: 0, Rt };
    const S = {};
    let over = 0, lost = 0;
    keys.forEach(k => {
      let E = 0, inc = 0, flag = false, by = -1, size = 0;
      for (let x = 0; x < n; x++) {
        if (sd[x] === k) { E += P[x].E; size++; }
        else if (P[x].R > 0) { inc += P[x].R; if (P[x].ff) flag = true; if (by < 0 || P[x].R > P[by].R) by = x; }
      }
      const Ee = flag ? E >> 1 : E, sunk = K.clamp(inc - Ee, 0, avail);
      S[k] = { E, inc, Ee, sunk, by, size }; over = Math.max(over, inc - Ee - avail); lost += sunk;
    });
    for (let y = 0; y < n; y++) {
      const c = S[sd[y]];
      o.inc[y] = c.inc; o.Ee[y] = c.Ee; o.by[y] = c.by; o.sunk[y] = c.sunk / c.size;
      o.beat[y] = P[y].E > 0 && c.inc > c.Ee; o.held[y] = P[y].E > 0 && c.inc > 0 && c.inc <= c.Ee;
    }
    o.neutral = ln.n ? Math.min(ln.n, Math.max(0, over)) : 0;
    o.wrecks = lost + (gale ? keys.length : 0) + o.neutral;
    o.gale = gale ? P.map((p, y) => 1 / S[sd[y]].size) : P.map(() => 0);
    for (let y = 0; y < n; y++) {
      o.taken[y] = !gale && P[y].C > 0 && o.inc[y] > o.Ee[y];
      o.salv[y] = gale || o.taken[y] || !P[y].C ? 0 : Math.min(P[y].C, o.wrecks);
    }
    for (let x = 0; x < n; x++) {
      let pr = 0;
      keys.forEach(k => { const c = S[k]; if (k !== sd[x] && c.inc > 0) pr += c.sunk * P[x].R / c.inc; });
      o.prize[x] = pr; o.share[x] = Rt ? o.neutral * P[x].R / Rt : 0;
      o.repel[x] = P[x].R > 0 && P.some((p, y) => sd[y] !== sd[x] && o.held[y]);
    }
    return o;
  }
  const sidesOf = sc => sc.adm.map((a, i) => (a.side == null ? i : a.side));

  // ---- a match: the setting (sc), the state of the fleets, a week resolved
  // sc = { seed, weeks, lanes: [lane], wx: [[0|GALE|FOG × 3] per week], f: { feature: 1 }, adm: [{ id, name, nation, human, habit, str, fleet, pos }] }
  function setUp(sc) {
    return {
      w: 0, fleets: sc.adm.map(a => fleetOf(a.fleet).map((t, i) => ({ t, dmg: 0, gone: 0, pos: t === 'line' ? (a.pos == null ? 1 : a.pos) : -1, x: (a.extra || [])[i] || null }))),
      ledger: sc.adm.map(() => ({ prize: 0, salvage: 0, loss: 0, repair: 0, cost: 0, outrage: 0, net: 0 })),
      stats: sc.adm.map(() => ({ lost: 0, took: 0, saved: 0, neutral: 0, taken: 0, lostBy: [0, 0, 0] })),
      prizes: sc.adm.map(() => []), hist: [], gaz: []
    };
  }
  const blank = () => ({ letter: -1, flag: -1, bribe: -1, spy: 0, repair: [] });
  const cloneFleets = f => f.map(l => l.map(s => Object.assign({}, s)));

  // Orders of everybody for week st.w → the state after it (a new object) and the gazette
  function resolve(sc, st, orders, extras) {
    const w = st.w, n = sc.adm.length, wx = (sc.wx[w] || [0, 0, 0]), fleets = cloneFleets(st.fleets);
    const ledger = st.ledger.map(l => Object.assign({}, l)), stats = st.stats.map(s => Object.assign({}, s, { lostBy: s.lostBy.slice() })), prizes = st.prizes.map(p => p.slice());
    extras = extras.map(x => Object.assign(blank(), x));
    // repairs first: robots mend everything, people what they chose (before the yard is open, all is mended free)
    for (let a = 0; a < n; a++) {
      if (!sc.f.repair) { fleets[a].forEach(s => { s.dmg = 0; }); extras[a].repair = []; }
      const list = sc.adm[a].human ? extras[a].repair : fleets[a].map((s, i) => i);
      list.forEach(i => { const s = fleets[a][i]; if (s && s.dmg && !s.gone) { s.dmg = 0; ledger[a].repair += COST.repair; } });
      if (extras[a].bribe >= 0) ledger[a].cost += COST.bribe;
      if (extras[a].spy) ledger[a].cost += COST.spy;
    }
    const P = sc.adm.map((x, a) => sums(fleets[a], orders[a]).map((p, L) => Object.assign(p, { ff: extras[a].flag === L }))), sides = sidesOf(sc);
    const lanes = [];
    sc.lanes.forEach((ln, L) => {
      const g = wx[L] === GALE, o = fight(P.map(p => p[L]), ln, g, sides);
      for (let a = 0; a < n; a++) {
        const doubled = extras[a].letter === L ? 2 : 1;
        ledger[a].prize += o.prize[a] * ln.v * doubled;
        ledger[a].salvage += o.salv[a] * ln.v / 2;
        ledger[a].loss += (o.sunk[a] + o.gale[a]) * ln.v;
        if (doubled === 1) ledger[a].outrage += o.share[a] * COST.outrage;
        if (extras[a].flag === L && o.repel[a]) ledger[a].outrage += COST.outrage;          // the false colors seen through
        stats[a].lost += o.sunk[a]; stats[a].lostBy[L] += o.sunk[a]; stats[a].took += o.prize[a]; stats[a].saved += o.salv[a]; stats[a].neutral += o.share[a];
      }
      // ships: beaten escorts and repelled raiders are damaged; salvors under a raid are taken
      const taken = [];
      for (let a = 0; a < n; a++) {
        fleets[a].forEach((s, i) => {
          const c = orders[a][i]; if (s.gone || c == null || c >= 9 || ((c / 3) | 0) !== L) return;
          const r = c % 3;
          if ((r === 0 && o.beat[a]) || (r === 1 && o.repel[a])) s.dmg = 1;
          if (r === 2 && o.taken[a]) {
            s.gone = 1; stats[a].taken++;
            const by = o.by[a];
            taken.push({ a, t: s.t, by }); if (by >= 0) prizes[by].push(s.t);
          }
        });
      }
      lanes.push({ o, g, fog: wx[L] === FOG, taken });
    });
    // ships of the line under way arrive
    for (let a = 0; a < n; a++) fleets[a].forEach((s, i) => { const c = orders[a][i]; if (s.t === 'line' && !s.gone && c >= 9) s.pos = c - 9; });
    for (let a = 0; a < n; a++) { const l = ledger[a]; l.net = l.prize + l.salvage - l.loss - l.repair - l.cost - l.outrage; }
    const gz = gazette(sc, st, lanes, extras, fleets, P);
    const next = { w: w + 1, fleets, ledger, stats, prizes, hist: st.hist.concat([{ orders: orders.map(x => x.slice()), extras, P: P.map(p => p.map(q => ({ E: q.E, R: q.R, C: q.C, ff: q.ff }))) }]), gaz: st.gaz.concat([gz]) };
    return next;
  }

  // What the paper prints of a week: per lane the losses (fog hides some, a bribe all), what was brought in, neutrals stopped,
  // salvors taken (by flag), the rates of the Exchange and where the great ships were seen.
  function gazette(sc, st, lanes, extras, fleets, P) {
    const w = st.w, n = sc.adm.length, prev = st.gaz[w - 1];
    const L3 = lanes.map((x, L) => {
      const ln = sc.lanes[L], o = x.o, lost = o.wrecks + ghostOf(sc, st, L, P, extras), out = { lost: lost, over: 0, came: -1, brought: o.salv.reduce((s, v) => s + v, 0), neutral: o.neutral, taken: x.taken.map(t => ({ a: t.a, t: t.t })), gale: x.g, fog: x.fog, cut: extras.some(e => e.bribe === L), rate: 2 + (o.Rt >> 1) };
      if (x.fog) {
        const r = K.rng(sc.seed + ':fog:' + w + ':' + L), others = ln.m * n + ln.n - o.wrecks;      // hulls that did come through: some may be late
        const lo = Math.max(0, OVERDUE - others), hi = Math.min(OVERDUE, lost), d = lo + r.int(Math.max(1, hi - lo + 1));
        out.lost = lost - d; out.over = OVERDUE; out.late = OVERDUE - d;
      }
      if (prev && prev.lanes[L].over) out.came = prev.lanes[L].late;
      return out;
    });
    const seen = []; for (let a = 0; a < n; a++) fleets[a].forEach(s => { if (s.t === 'line' && !s.gone) seen.push({ a, pos: s.pos }); });
    return { w, lanes: L3, seen, rates: !!sc.f.insure };
  }

  // The Quiet Lane: in some weeks the paper prints hulls nobody sank, as many as it takes for no fleet on the sea to explain them
  function ghostOf(sc, st, L, P, extras) {
    const g = sc.ghost; if (!g || g.L !== L || g.w.indexOf(st.w) < 0) return 0;
    const me = sc.adm.findIndex(a => a.human), r = me ? 0 : 1, ln = sc.lanes[L], gale = (sc.wx[st.w] || [])[L] === GALE;
    const ways = laneWays(countsOf(st.fleets[r]), -1, L).concat(laneWays(countsOf(st.fleets[r]), (st.fleets[r].find(s => s.t === 'line' && !s.gone) || {}).pos, L));
    const o = fight(P.map(p => p[L]), ln, gale, sidesOf(sc));
    for (let k = g.n || 1; k < 12; k++) {
      const lost = o.wrecks + k;
      if (!ways.some(w => fight([Object.assign({}, P[me][L], { ff: false }), { E: w.E, R: w.R, C: w.C, ff: false }], ln, gale).wrecks === lost)) return k;
    }
    return 12;
  }

  // =========================================================================
  // Reckoning: which orders of one rival agree with the paper. Per lane, the ways its ships can stand there; then the
  // ways of all three lanes that use the whole fleet.
  // =========================================================================
  // counts: { sloop, frigate, tender }, line: lane of its ship of the line acting this week (-1: none or under way)
  function laneWays(counts, line, L) {
    const out = [], ns = counts.sloop || 0, nf = counts.frigate || 0, nt = counts.tender || 0;
    for (let sE = 0; sE <= ns; sE++) for (let sR = 0; sR + sE <= ns; sR++) for (let sS = 0; sS + sR + sE <= ns; sS++)
      for (let fE = 0; fE <= nf; fE++) for (let fR = 0; fR + fE <= nf; fR++) for (let tS = 0; tS <= nt; tS++)
        for (const lr of line === L ? [0, 1] : [-1]) {
          out.push({ sE, sR, sS, fE, fR, tS, lr, E: sE + 2 * fE + (lr === 0 ? 4 : 0), R: sR + 2 * fR + (lr === 1 ? 4 : 0), C: sS + 2 * tS, u: (sE + sR + sS) * 10000 + (fE + fR) * 100 + tS });
        }
    return out;
  }
  // The rival's view of the week from the page of the paper: does this way of standing in lane L agree with it?
  // me: { E, R, C } of the reader in that lane; way: the rival's; ff: the rival flew a false flag there; g: the paper's lane; nxt: next week's paper's lane
  function agrees(ln, gale, me, way, ff, g, nxt, rates, ids) {
    ids = ids || [0, 1];
    const o = fight([Object.assign({ ff: false }, me), { E: way.E, R: way.R, C: way.C, ff }], ln, gale);
    if (rates && g.rate !== 2 + (o.Rt >> 1)) return false;
    if (g.cut) return true;
    const lost = o.wrecks;
    if (g.over) { const late = nxt && nxt.came >= 0 ? nxt.came : -1; if (late >= 0 ? lost !== g.lost + g.over - late : lost < g.lost || lost > g.lost + g.over) return false; }
    else if (lost !== g.lost) return false;
    if (o.salv[0] + o.salv[1] !== g.brought || o.neutral !== g.neutral) return false;
    const mine = g.taken.some(t => t.a === ids[0]), theirs = g.taken.filter(t => t.a === ids[1]);
    if (mine !== o.taken[0] || (theirs.length > 0) !== o.taken[1]) return false;
    if (o.taken[1] && (theirs.filter(t => t.t === 'sloop').length !== way.sS || theirs.filter(t => t.t === 'tender').length !== way.tS)) return false;
    return true;
  }
  /* The possible orders of a rival for one or more weeks in which it stood the same (a puzzle), or one week (a match).
   * weeks: [{ me: [{E,R,C} × 3], gz: paper lanes, nx: next paper lanes | null, wx: [3] }], rival: { counts, line, flag: may fly false flags }
   * → { ways: [[w0, w1, w2]], cells: per lane { 'E,R': true }, caps: per lane { C: true } } — limit: stop after that many */
  function reckon(lanes, weeks, rival, rates, limit, ids) {
    const counts = rival.counts, need = (counts.sloop || 0) * 10000 + (counts.frigate || 0) * 100 + (counts.tender || 0);
    const flags = rival.flag ? [-1, 0, 1, 2] : [-1], bad = [true, true, true], cells = [{}, {}, {}], caps = [{}, {}, {}], answers = new Set();
    const all = [0, 1, 2].map(L => laneWays(counts, rival.line, L));
    for (const fl of flags) {
      let per = all.map((ws, L) => ws.filter(way => weeks.every(k => agrees(lanes[L], k.wx[L] === GALE, k.me[L], way, fl === L, k.gz[L], k.nx ? k.nx[L] : null, rates, ids))));
      per.forEach((x, L) => { if (x.length) bad[L] = false; });
      if (per.some(x => !x.length)) per = per.map((x, L) => (x.length ? x : all[L]));
      // by what each way uses of the fleet: the distinct sums it leaves in the lane
      const by = per.map(ws => { const m = new Map(); ws.forEach(x => { let q = m.get(x.u); if (!q) m.set(x.u, q = new Map()); q.set(x.E + ',' + x.R + ',' + x.C, x); }); return m; });
      for (const [u0, q0] of by[0]) for (const [u1, q1] of by[1]) {
        const q2 = by[2].get(need - u0 - u1); if (!q2) continue;
        [q0, q1, q2].forEach((q, L) => q.forEach(x => { cells[L][x.E + ',' + x.R] = true; caps[L][x.C] = true; }));
        if (limit && answers.size > limit) continue;
        for (const a of q0.keys()) for (const b of q1.keys()) for (const c of q2.keys()) { answers.add(a + '|' + b + '|' + c); if (limit && answers.size > limit) break; }
      }
    }
    return { cells, caps, answers: [...answers], bad: [0, 1, 2].filter(L => bad[L]) };
  }
  const countsOf = (fleet, only) => { const c = { sloop: 0, frigate: 0, tender: 0 }; fleet.forEach(s => { if (!s.gone && c[s.t] != null && (!only || only(s))) c[s.t]++; }); return c; };

  // The reckoning of one week of a match for the reader `me` against rival `r` (two admirals only: exact)
  function reckonWeek(sc, st, w, me, r) {
    const h = st.hist[w], gz = st.gaz[w], nx = st.gaz[w + 1] ? st.gaz[w + 1].lanes : null;
    const before = w === 0 ? setUp(sc) : null, fleetThen = before ? before.fleets[r] : fleetAt(sc, st, w, r);
    const line = lineWay(sc, st, w, r);
    return reckon(sc.lanes, [{ me: h.P[me], gz: gz.lanes, nx, wx: sc.wx[w] || [0, 0, 0] }], { counts: countsOf(fleetThen), line, flag: !!sc.f.flag && (sc.adm[r].human || !!habitOf(sc.adm[r]).flag) }, !!gz.rates, 4, [me, r]);
  }
  // the fleet of r as it was at the start of week w (ships taken later still there)
  function fleetAt(sc, st, w, r) {
    const f = setUp(sc).fleets[r];
    for (let k = 0; k < w; k++) st.gaz[k].lanes.forEach(l => l.taken.forEach(t => { if (t.a === r) { const s = f.find(x => x.t === t.t && !x.gone); if (s) s.gone = 1; } }));
    return f;
  }
  // Where r's ship of the line acted in week w, as anybody can tell from two sightings (-1: none, or under way)
  function lineWay(sc, st, w, r) {
    const was = w === 0 ? (fleetOf(sc.adm[r].fleet).includes('line') ? (sc.adm[r].pos == null ? 1 : sc.adm[r].pos) : -1) : ((st.gaz[w - 1].seen.find(s => s.a === r) || {}).pos);
    const now = (st.gaz[w].seen.find(s => s.a === r) || {}).pos;
    return was == null || was < 0 || now == null ? -1 : was === now ? now : -1;
  }

  // =========================================================================
  // The robots. Each admiral has a habit that can be read, and a strength: how late and how sharply it sees what
  // the others did, and how surely it takes its best choice.
  // =========================================================================
  const HABITS = {
    silver: { bias: (P, sc) => sc.lanes.reduce((s, l, L) => s + (l.trade === 'silver' ? 3 * P[L].R : 0), 0) },
    revenge: { bias: (P, sc, me, st) => { const h = st.stats ? lastLoss(st, me) : -1; return h < 0 ? 0 : 2.5 * P[h].R; } },
    mirror: { plan: 'mirror' },
    random: { plan: 'random' },
    turtle: { bias: (P, sc, me, st) => { const h = lastLoss(st, me); return P.reduce((s, p, L) => s + 1.5 * p.E - 1.2 * p.R + (L === h ? p.E : 0), 0); } },
    accountant: { predict: 'mean' },
    salvor: { bias: P => P.reduce((s, p) => s + 2 * p.C - 0.6 * p.R, 0) },
    peacock: { line: 'roam' },
    alternator: { plan: 'alternate' },
    twins: { bias: (P, sc, me, st) => P.reduce((s, p) => s + (st.w % 2 ? 3 * p.E : 3 * p.R), 0) },
    masquer: { flag: true, bribe: 'raid', liar: 1 },
    reader: { predict: 'reader', bribe: 'ahead' },
    honest: { bias: P => { const e = P.map(p => p.E); return -0.8 * (Math.max(...e) - Math.min(...e)); } },
    miser: { bias: (P, sc) => P.reduce((s, p, L) => s + (sc.lanes[L].trade === 'grain' ? 1.5 * p.E : 0) - 0.5 * p.R, 0) }
  };
  const habitOf = a => HABITS[a.habit] || HABITS.accountant;
  function lastLoss(st, me) { const h = st.hist[st.hist.length - 1]; if (!h) return -1; const by = st.stats[me].lostBy, was = st.was ? st.was[me] : null; let best = -1, k = 0; for (let L = 0; L < 3; L++) { const d = by[L] - (was ? was[L] : 0); if (d > k) { k = d; best = L; } } return best; }

  // What robot `me` believes admiral y did in week w: late, blurred, and blind where the paper was bought or the colors false
  function perceive(sc, st, me, y, w) {
    const h = st.hist[w]; if (!h) return null;
    const str = sc.adm[me].str, r = K.rng(sc.seed + ':see:' + me + ':' + y + ':' + w), x = h.extras[y];
    return h.P[y].map((p, L) => {
      let E = p.E, R = p.R, C = p.C;
      if (x.bribe === L) { const b = w > 0 ? perceive(sc, st, me, y, w - 1) : null; return b ? b[L] : { E: 0, R: 0, C: 0 }; }
      if (x.flag === L) R = 0;
      if (str === 0 && r() < 0.4) { E = Math.max(0, E + (r() < 0.5 ? -1 : 1)); R = Math.max(0, R + (r() < 0.5 ? -1 : 1)); }
      return { E, R, C };
    });
  }
  // What robot `me` expects of each other admiral this week
  function expect(sc, st, me) {
    const w = st.w, str = sc.adm[me].str, lag = str === 0 ? 2 : 1, how = habitOf(sc.adm[me]).predict;
    return sc.adm.map((a, y) => {
      if (y === me) return null;
      const seen = []; for (let k = 0; k <= w - lag; k++) seen.push(perceive(sc, st, me, y, k));
      if (!seen.length) return [0, 1, 2].map(L => ({ E: 1, R: 1, C: 0 }));
      if (how === 'mean' || (how === 'reader' && seen.length > 2)) {
        const keep = how === 'reader' ? seen.slice(-3) : seen, wt = keep.map((x, i) => (how === 'reader' ? i + 1 : 1)), tot = wt.reduce((s, v) => s + v, 0);
        return [0, 1, 2].map(L => ({ E: keep.reduce((s, x, i) => s + x[L].E * wt[i], 0) / tot, R: keep.reduce((s, x, i) => s + x[L].R * wt[i], 0) / tot, C: keep.reduce((s, x, i) => s + x[L].C * wt[i], 0) / tot }));
      }
      return seen[seen.length - 1];
    });
  }
  // How good a way of standing P (per lane) is for robot me, against what it expects (X)
  function worth(sc, me, P, X, letter) {
    let v = 0;
    sc.lanes.forEach((ln, L) => {
      const all = X.map((x, y) => (y === me ? P[L] : x[L])), o = fight(all.map(p => ({ E: p.E, R: p.R, C: p.C, ff: false })), ln, false, sidesOf(sc));
      v += o.prize[me] * ln.v * (letter === L ? 2 : 1) + o.salv[me] * ln.v / 2 - o.sunk[me] * ln.v - (letter === L ? 0 : o.share[me] * COST.outrage);
      if (o.beat[me]) v -= 0.8 * P[L].E; if (o.repel[me]) v -= 0.8 * P[L].R; if (o.taken[me]) v -= 3 * P[L].C;
    });
    return v;
  }
  // Ways a robot's fleet might stand: what it did, all-in shapes, and a seeded handful of others
  function candidates(sc, st, me, r) {
    const fleet = st.fleets[me], live = fleet.map((s, i) => i).filter(i => !fleet[i].gone), out = [], seen = new Set();
    const add = o => { if (live.every(i => can(fleet[i], o[i]))) { const k = o.join(','); if (!seen.has(k)) { seen.add(k); out.push(o); } } };
    const pick = (s, want) => { if (s.t === 'line') { const c = s.pos * 3 + (want % 3 === 2 ? 0 : want % 3); return can(s, c) ? c : s.pos * 3; } if (s.t === 'tender') return ((want / 3) | 0) * 3 + 2; if (s.t === 'frigate' && want % 3 === 2) return want - 2; return want; };
    const last = st.hist.length ? st.hist[st.hist.length - 1].orders[me] : null;
    if (last) add(fleet.map((s, i) => (s.gone ? -1 : s.t === 'line' && last[i] >= 9 ? s.pos * 3 : last[i])));
    for (let c = 0; c < 9; c++) add(fleet.map(s => (s.gone ? -1 : pick(s, c))));
    for (let k = 0; k < 520; k++) add(fleet.map(s => (s.gone ? -1 : s.t === 'line' && r() < 0.12 ? 9 + [0, 1, 2].filter(x => x !== s.pos)[r.int(2)] : pick(s, r.int(9)))));
    return out;
  }
  // The robot's orders for this week → { orders, extras, claim: lane it means to hit hardest }
  function think(sc, st, me) {
    const a = sc.adm[me], H = habitOf(a), r = K.rng(sc.seed + ':think:' + me + ':' + st.w), fleet = st.fleets[me];
    const list = candidates(sc, st, me, r), X = expect(sc, st, me), ex = blank();
    const letter = sc.f.letter ? -1 : -2;
    let pickIt = null;
    if (H.plan === 'random') pickIt = list[r.int(list.length)];
    else {
      let target = null;
      if (H.plan === 'mirror' && st.w >= 2) { const y = sc.adm.findIndex((x, i) => i !== me && x.human) >= 0 ? sc.adm.findIndex((x, i) => i !== me && x.human) : (me ? 0 : 1); target = perceive(sc, st, me, y, st.w - 2); }
      if (H.plan === 'alternate' && st.w >= 2) pickIt = st.hist[st.w - 2].orders[me].map((c, i) => (fleet[i].gone ? -1 : c));
      if (pickIt && !fleet.every((s, i) => s.gone || can(s, pickIt[i]))) pickIt = null;
      if (!pickIt) {
        const scored = list.map(o => {
          const P = sums(fleet, o), lt = sc.f.letter ? topRaid(P) : -1;
          let v = worth(sc, me, P, X, lt) + (H.bias ? H.bias(P, sc, me, st) : 0);
          if (target) v -= 2.2 * P.reduce((s, p, L) => s + Math.abs(p.E - target[L].E) + Math.abs(p.R - target[L].R), 0);
          if (H.line === 'roam') v += fleet.some((s, i) => s.t === 'line' && o[i] >= 9) ? 6 : 0;
          return { o, v: v + r() * 0.01 };
        }).sort((x, y) => y.v - x.v);
        const top = a.str === 2 ? 1 : a.str === 1 ? Math.min(3, scored.length) : Math.max(1, Math.ceil(scored.length * 0.35));
        pickIt = scored[r.int(top)].o;
      }
    }
    const P = sums(fleet, pickIt), claim = topRaid(P);
    if (sc.f.letter) ex.letter = claim;
    if (sc.f.flag && H.flag && claim >= 0) ex.flag = claim;
    if (sc.f.bribe && H.bribe && st.w > 0 && ((H.bribe === 'raid' && claim >= 0 && r() < 0.6) || (H.bribe === 'ahead' && st.ledger[me].net > Math.max(...st.ledger.map((l, y) => (y === me ? -1e9 : l.net))) && r() < 0.5))) ex.bribe = claim >= 0 ? claim : r.int(3);
    return { orders: pickIt, extras: ex, claim, letter };
  }
  const topRaid = P => { let b = -1, k = 0; P.forEach((p, L) => { if (p.R > k) { k = p.R; b = L; } }); return b; };

  // A letter from a robot about the coming week: names the lane it means to hit, truly or not → { lane, true }
  function letterOf(sc, st, me, plan) {
    const a = sc.adm[me], r = K.rng(sc.seed + ':letter:' + me + ':' + st.w), honest = habitOf(a).liar ? 0 : a.honest == null ? 0.6 : a.honest;
    const real = plan.claim >= 0 ? plan.claim : r.int(3), truth = r() < honest, lane = truth ? real : [0, 1, 2].filter(x => x !== real)[r.int(2)];
    return { lane, truth };
  }
  // The spy is right two times of three
  function spyOf(sc, st, me, plan) {
    const r = K.rng(sc.seed + ':spy:' + me + ':' + st.w), real = plan.claim >= 0 ? plan.claim : 1, truth = r() < 2 / 3;
    return { lane: truth ? real : [0, 1, 2].filter(x => x !== real)[r.int(2)], truth };
  }

  // A whole match played by robots (and people's orders given by `people(sc, st, a)` → { orders, extras })
  function play(sc, people) {
    let st = setUp(sc);
    while (st.w < sc.weeks) st = step(sc, st, a => people(sc, st, a));
    return st;
  }
  function step(sc, st, human) {
    const ord = [], ext = [], plans = [];
    sc.adm.forEach((a, i) => { const p = a.human ? human(i) : think(sc, st, i); plans.push(p); ord.push(p.orders); ext.push(p.extras || blank()); });
    const was = st.stats.map(s => s.lostBy.slice());
    const nx = resolve(sc, st, ord, ext); nx.was = was;
    return nx;
  }

  // =========================================================================
  // Goals of an engagement, and the stars
  // =========================================================================
  // goal kinds: lead (ahead of every rival by `by`), net (at least x crowns), guard (at most x hulls lost in lane L),
  // prizes (at least x hulls taken), salvage (at least x hulls brought in), keep (no ship taken), clean (no neutral touched), reckon (name the rival's week k)
  function goalMet(sc, st, g, reports) {
    const me = sc.adm.findIndex(a => a.human), l = st.ledger[me], s = st.stats[me];
    switch (g.k) {
      case 'lead': return l.net >= rivalNet(sc, st, me) + (g.by || 0.5);
      case 'net': return l.net >= g.x;
      case 'guard': return s.lostBy[g.L] <= g.x;
      case 'prizes': return s.took >= g.x - 1e-9;
      case 'salvage': return s.saved >= g.x;
      case 'keep': return s.taken === 0;
      case 'clean': return s.neutral < 1e-9;
      case 'reckon': { const rp = reports && reports[g.w]; return !!rp && rp.ok; }
      case 'ghost': return !!reports && Object.keys(reports).some(k => k[0] === 'g' && reports[k].ok);
    }
    return false;
  }
  // the purse to beat: the richest other side, its admirals' ledgers together
  function rivalNet(sc, st, me) {
    const side = sidesOf(sc), by = {};
    st.ledger.forEach((l, y) => { if (side[y] !== side[me]) by[side[y]] = (by[side[y]] || 0) + l.net; });
    return Math.max(...Object.values(by));
  }
  function goalText(sc, g) {
    const ln = L => sc.lanes[L] ? sc.lanes[L].name : '';
    switch (g.k) {
      case 'lead': { const many = sc.adm.filter(a => a.side === 1).length > 1; return (g.by ? 'Finish ' + g.by + ' crowns ahead' : 'Finish ahead') + (many ? ' of all of them together' : ' on the ledger'); }
      case 'net': return 'Earn ' + g.x + ' crowns or more';
      case 'guard': return g.x ? 'Lose at most ' + K.plural(g.x, 'hull') + ' in ' + ln(g.L) : 'Lose no hull to raiders in ' + ln(g.L);
      case 'prizes': return 'Take ' + K.plural(g.x, 'prize');
      case 'salvage': return 'Bring in ' + g.x + ' wrecks';
      case 'keep': return 'Lose no ship';
      case 'clean': return 'Touch no neutral';
      case 'reckon': return 'Report their orders of week ' + (g.w + 1);
      case 'ghost': return 'Find the figure that nothing explains';
    }
    return '';
  }

  // =========================================================================
  // An engagement of the campaign as a match. extra: ships you own beyond the Admiralty's; diff: -1 relaxed … +1 hard
  // =========================================================================
  function scenario(S, e, extra, diff, tries) {
    const seed = 'marque:' + e.id + ':' + (tries || 0), f = {}, r = K.rng(seed + ':wx');
    String(e.f || '').split(' ').forEach(k => { if (k) f[k] = 1; });
    const lanes = e.lanes.map((k, L) => lane({ name: S.lanes[k].name, trade: S.lanes[k].trade, n: f.neutral && e.n ? e.n[L] : 0 }));
    const wx = [];
    for (let w = 0; w < e.weeks; w++) wx.push([0, 1, 2].map(() => { const x = r(); return f.fog && x < 0.12 ? FOG : f.gale && x < 0.12 + (e.wx || 0) ? GALE : 0; }));
    (e.gale || []).forEach(([w, L]) => { if (wx[w]) wx[w][L] = GALE; });
    (e.fog || []).forEach(([w, L]) => { if (wx[w]) wx[w][L] = FOG; });
    if (e.ghost) e.ghost.w.forEach(w => { if (wx[w]) wx[w][e.ghost.L] = 0; });
    const mine = fleetOf(e.fleet).concat((extra || []).filter(t => TYPE[t])).slice(0, 10);
    const adm = [{ id: 'you', name: 'You', nation: 'hollin', human: true, side: 0, fleet: fleetCode(mine), pos: e.pos == null ? 1 : e.pos, str: 2 }];
    e.rivals.forEach(([a, fl, str, pos]) => { const A = S.admirals[a]; adm.push({ id: a, side: 1, name: A.name, short: A.short, nation: A.nation, habit: A.habit, honest: A.honest, str: K.clamp(str + (diff || 0), 0, 2), fleet: fl, pos: pos == null ? 1 : pos }); });
    return { seed, key: e.id, weeks: e.weeks, lanes, wx, f, adm, ghost: e.ghost || null, goals: e.goals };
  }

  // =========================================================================
  // Puzzles: a rival stood the same five weeks; from your orders and five gazettes, find how. One answer, always.
  // =========================================================================
  const PUZ_LANES = [{ name: 'Grain', trade: 'grain' }, { name: 'Silver', trade: 'silver' }, { name: 'Tar', trade: 'tar' }];
  function puzzleSpec(n) {
    // what grows: the rival's fleet, then weather, fog, salvors, a ship of the line, neutrals, the Exchange
    const tier = Math.min(9, Math.floor((n - 1) / 7));
    const fleets = ['s3', 's2f1', 's3f1', 's2f1t1', 's3f1t1', 's2f2t1', 's3f1t1L1', 's2f2t1L1', 's4f1t1L1', 's3f2t1L1'];
    return { fleet: fleets[tier], mine: ['s3', 's3f1', 's3f1t1', 's3f1t1', 's4f1t1', 's3f2t1', 's4f1t1', 's4f2t1', 's4f2t1', 's4f2t1'][tier], gale: tier >= 2, fog: tier >= 4, n: tier >= 6, rates: tier >= 3 && n % 2 === 0, weeks: 5 };
  }
  // One try at an exercise (try `again` of seed): the puzzle, or null. makePuzzle tries until one fits;
  // the page does the same tries a few at a time, so the result is the same everywhere.
  function makePuzzle(seed, spec) {
    for (let again = 0; again < 400; again++) { const p = tryPuzzle(seed, spec, again); if (p) return p; }
    return null;
  }
  function tryPuzzle(seed, spec, again) {
    {
      const r = K.rng(seed + ':' + again), lanes = PUZ_LANES.map(d => lane(Object.assign({}, d, { n: spec.n && r() < 0.5 ? 1 : 0 })));
      const rf = fleetOf(spec.fleet).map(t => ({ t, pos: t === 'line' ? r.int(3) : -1 })), mf = fleetOf(spec.mine).map(t => ({ t, pos: -1 }));
      const theirs = rf.map(s => { let c; do { c = s.t === 'line' ? s.pos * 3 + r.int(2) : r.int(9); } while (!can(s, c)); return c; });
      const sc = { seed: seed + ':' + again, weeks: spec.weeks, lanes, wx: [], f: { insure: spec.rates }, adm: [{ id: 'you', human: true, fleet: spec.mine }, { id: 'r', fleet: spec.fleet, pos: (rf.find(s => s.t === 'line') || {}).pos }] };
      for (let w = 0; w < spec.weeks; w++) sc.wx.push([0, 1, 2].map(() => (spec.fog && r() < 0.16 ? FOG : spec.gale && r() < 0.14 ? GALE : 0)));
      let st = setUp(sc); const mine = [];
      for (let w = 0; w < spec.weeks; w++) {
        const o = mf.map(s => { let c; do { c = r.int(9); } while (!can(s, c)); return c; });
        mine.push(o); st = resolve(sc, st, [o, theirs], [blank(), blank()]);
      }
      // the rival's line never moved, so it acted where it stood; tell the reader
      const line = (rf.find(s => s.t === 'line') || { pos: -1 }).pos, counts = countsOf(rf);
      const weeks = st.hist.map((h, w) => ({ me: h.P[0], gz: st.gaz[w].lanes, nx: st.gaz[w + 1] ? st.gaz[w + 1].lanes : null, wx: sc.wx[w] }));
      const all = reckon(lanes, weeks, { counts, line }, spec.rates, 2);
      if (all.answers.length !== 1) return null;
      // too easy if two papers tell it all
      const two = reckon(lanes, weeks.slice(0, 2), { counts, line }, spec.rates, 3).answers.length;
      if (two < 3 && again < 300) return null;
      const truth = st.hist[0].P[1].map(p => [p.E, p.R, p.C]);
      return { sc, st, mine, theirs, truth, answer: all.answers[0], line, counts, spread: two };
    }
  }
  const puzzle = n => Object.assign(makePuzzle('marque-puzzle:' + n, puzzleSpec(n)), { n });
  const daySpec = day => puzzleSpec(15 + K.rng('marque-dsize:' + day).int(42));
  const dailyPuzzle = day => Object.assign(makePuzzle('marque-day:' + day, daySpec(day)), { day });
  const PUZZLES = 72;

  // =========================================================================
  // What is kept on every device: the campaign, the puzzles, the dailies, the journal
  // =========================================================================
  function clean(raw) {
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    raw = obj(raw);
    const o = { at: 0, st: {}, best: {}, fleet: [], gold: 0, flags: {}, read: {}, ends: {}, pz: {}, d: {}, won: 0, lost: 0 };
    o.at = K.clamp(Math.floor(raw.at) || 0, 0, 45);
    const st = obj(raw.st), best = obj(raw.best), flags = obj(raw.flags), read = obj(raw.read), ends = obj(raw.ends), pz = obj(raw.pz), d = obj(raw.d);
    Object.keys(st).forEach(k => { if (/^e\d+$/.test(k) && +st[k] > 0) o.st[k] = K.clamp(st[k] | 0, 1, 3); });
    Object.keys(best).forEach(k => { if (/^e\d+$/.test(k) && isFinite(best[k]) && best[k] !== null) o.best[k] = K.clamp(+best[k], -9999, 9999); });
    if (Array.isArray(raw.fleet)) { let line = 0; raw.fleet.forEach(t => { if (!TYPE[t] || o.fleet.length >= 6) return; if (t === 'line' && line++) return; o.fleet.push(t); }); }
    o.gold = Math.max(0, Math.min(9999, +raw.gold || 0));
    Object.keys(flags).forEach(k => { if (/^[a-z][a-z0-9_]*$/.test(k)) o.flags[k] = flags[k] ? 1 : 0; });
    Object.keys(read).forEach(k => { if (/^[a-z0-9_]+$/.test(k) && k.length < 24) o.read[k] = 1; });
    Object.keys(ends).forEach(k => { if (/^[a-z]+$/.test(k)) o.ends[k] = 1; });
    Object.keys(pz).forEach(k => { if (/^\d{1,4}$/.test(k) && +pz[k] > 0) o.pz[k] = K.clamp(pz[k] | 0, 1, 3); });
    Object.keys(d).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && +d[k] > 0).sort().slice(-400).forEach(k => { o.d[k] = K.clamp(d[k] | 0, 1, 3); });
    o.won = Math.max(0, Math.min(1e6, raw.won | 0)); o.lost = Math.max(0, Math.min(1e6, raw.lost | 0));
    return o;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const top = (x, y) => (x.at > y.at || (x.at === y.at && (x.gold >= y.gold)) ? x : y), t = top(a, b);
    const o = clean(t);
    [a, b].forEach(s => {
      Object.keys(s.st).forEach(k => { o.st[k] = Math.max(o.st[k] || 0, s.st[k]); });
      Object.keys(s.best).forEach(k => { o.best[k] = Math.max(o.best[k] == null ? -1e9 : o.best[k], s.best[k]); });
      Object.keys(s.read).forEach(k => { o.read[k] = 1; }); Object.keys(s.ends).forEach(k => { o.ends[k] = 1; });
      Object.keys(s.pz).forEach(k => { o.pz[k] = Math.max(o.pz[k] || 0, s.pz[k]); }); Object.keys(s.d).forEach(k => { o.d[k] = Math.max(o.d[k] || 0, s.d[k]); });
      o.won = Math.max(o.won, s.won); o.lost = Math.max(o.lost, s.lost);
    });
    return o;
  }

  const Game = { rivalNet, sidesOf, scenario, ghostOf, TRADE, TYPE, TYPES, ROLES, COST, GALE, FOG, OVERDUE, fleetOf, fleetCode, lane, can, power, sums, fight, setUp, blank, resolve, gazette, laneWays, agrees, reckon, reckonWeek, countsOf, fleetAt, lineWay, HABITS, habitOf, perceive, expect, worth, candidates, think, letterOf, spyOf, play, step, goalMet, goalText, puzzleSpec, daySpec, makePuzzle, tryPuzzle, puzzle, dailyPuzzle, PUZZLES, clean, merge, topRaid };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget: the admiralty table
  // =========================================================================
  Cade.loadCSS('marque.css');
  const ID = 'marque', STORY = './txt/widgets/marque/marque-story.js', SERIF = 'Georgia, "Times New Roman", Times, serif';
  const W0 = { wood: '#3b2617', wood2: '#5a3a22', paper: '#ecdfbf', paper2: '#dfcfa6', ink: '#2c2016', faint: 'rgba(44,32,22,.34)', brass: '#d8b25c', brass2: '#99702a', brass3: '#5f4413', red: '#9b2d20', iron: '#50555c', sea: '#d5d9c6' };
  const TINT = { grain: 'rgba(196,160,70,.16)', silver: 'rgba(110,130,150,.16)', tar: 'rgba(90,60,40,.14)' };
  const NAMES = { sloop: ['Wren', 'Ninepin', 'Gannet', 'Parsley', 'Tallow', 'Thimble', 'Kestrel', 'Bodkin'], frigate: ['Lantern', 'Sorrel', 'Quillon', 'Bellwether'], tender: ['Mudlark', 'Spoon', 'Dredger'], line: ['Patience', 'Arithmetic'] };
  const SPEEDS = [1.6, 1, 0.5, 0];
  const G = Game;

  function open() {
    const opts = {
      id: ID, title: '🏴‍☠️ Letters of Marque', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats mq-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Week</span><b class="ck-v" data-v="week">–</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="net">Ledger</span><b class="ck-v" data-v="net">–</b></div>
          <button class="ck-stat mq-goal" data-act="goals" type="button"><span class="ck-k" data-k="goal">Goal</span><b class="ck-v ck-cut" data-v="goal">–</b></button>
        </div>
        <div class="ck-stage mq-stage"><canvas class="ck-hold mq-board" role="img" aria-label="The admiralty table"></canvas><div class="mq-puz" hidden></div></div>
        <div class="ck-bar mq-bar"></div>`,
      head: [{ id: 'chart', icon: 'compass', title: 'Campaign', run: () => campaign() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Daily exercise' + (D.state.d[K.dayKey()] ? ': done' : ''), icon: 'calendar', run: () => startDay() },
        { label: 'Exercises', icon: 'grid', run: () => exercises() },
        { label: 'Free game', icon: 'users', run: () => freeSetup() },
        { label: 'Journal', icon: 'book', run: () => journal() },
        M && M.meta.kind !== 'puz' && M.meta.kind !== 'day' ? { label: 'Start this one again', icon: 'restart', off: !M.inputs.length, run: () => again() } : null, '-'],
      help: '', helpTitle: 'How to play',
      layout: () => layout(), save: () => save(),
      back: () => { if (sel) { pick(null); return true; } return false; },
      keys
    };
    const F = K.panel(opts);
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: G.clean, merge: G.merge }), () => hud());
    const P = K.prefs(ID, { cur: null, speed: 1, diff: 1, sheet: -1, amb: 0, big: 0 });
    const C = F.canvas(F.q('canvas')), stageEl = F.q('.mq-stage'), puzEl = F.q('.mq-puz'), barEl = F.q('.mq-bar');
    let S = null, M = null, geo = null, sel = null, drag = null, anim = null, busy = false, cache = null, cacheKey = '', shake = null;
    const L = F.loop(frame, false);
    F.root.classList.toggle('mq-big', !!P.big);

    // ---------------------------------------------------------------------
    // matches: made from a description, rebuilt by playing the kept inputs again
    // ---------------------------------------------------------------------
    const me = () => (M ? M.draft ? M.draft.a : M.sc.adm.findIndex(a => a.human) : 0);
    const humans = () => M.sc.adm.map((a, i) => (a.human ? i : -1)).filter(i => i >= 0);
    function build(meta) {
      if (meta.kind === 'camp') {
        const idx = S.eng.findIndex(e => e.id === meta.key); if (idx < 0) return null;
        const e = S.eng[idx], sc = G.scenario(S, e, meta.extra || [], meta.diff == null ? P.diff - 1 : meta.diff, meta.tries || 0);
        return sc;
      }
      if (meta.kind === 'free') return freeScenario(meta);
      return null;
    }
    function freeScenario(m) {
      const all = 'salvage sheet letter neutral gale repair line letters insure bribe flag fog spy'.split(' '), f = {};
      (m.full ? all : ['salvage', 'sheet', 'letter', 'repair', 'gale']).forEach(k => { f[k] = 1; });
      if (!m.full) f.gale = 1;
      const r = K.rng(m.seed + ':wx'), lanes = [['Long Furrow', 'grain'], ['Coin Road', 'silver'], ['Pitch Run', 'tar']].map(([name, trade], L) => G.lane({ name, trade, n: f.neutral && L === 1 ? 1 : 0 }));
      const wx = []; for (let w = 0; w < m.weeks; w++) wx.push([0, 1, 2].map(() => { const x = r(); return f.fog && x < 0.08 ? G.FOG : x < 0.2 ? G.GALE : 0; }));
      const fleets = { 2: 's3f2t1L1', 3: 's3f1t1L1', 4: 's3f1t1' };
      const adm = m.seats.map((x, i) => {
        if (x === 'you' || x === 'person') return { id: x + i, name: i ? 'Admiral ' + (i + 1) : 'You', nation: 'hollin', human: true, side: i, fleet: fleets[m.seats.length], pos: i % 3, str: 2 };
        const A = S.admirals[x];
        return { id: x, name: A.name, short: A.short, nation: A.nation, habit: A.habit, honest: A.honest, side: i, str: m.str, fleet: fleets[m.seats.length], pos: i % 3 };
      });
      return { seed: m.seed, key: 'free', weeks: m.weeks, lanes, wx, f, adm, ghost: null, goals: [{ k: 'lead' }] };
    }
    function replay(meta, inputs) {
      const sc = build(meta); if (!sc) return null;
      let st = G.setUp(sc);
      for (const inp of inputs) { if (st.w >= sc.weeks) break; st = weekOf(sc, st, inp); }
      return { meta, sc, st, inputs: inputs.slice(0, st.w), reports: {}, notes: {}, letters: [], spy: {}, draft: null, plans: null, pend: {}, rk: {} };
    }
    function save() {
      if (!M) return;
      if (M.meta.kind === 'puz' || M.meta.kind === 'day') { P.set('cur', { meta: M.meta, ans: M.ans, notes: M.notes, hints: M.hints, done: M.done }); return; }
      P.set('cur', { meta: M.meta, inputs: M.inputs, reports: M.reports, notes: M.notes, letters: M.letters, spy: M.spy, draft: M.draft, pend: M.pend, over: M.over || 0 });
    }
    function restore() {
      const c = P.cur;
      if (!c || !c.meta) return false;
      try {
        if (c.meta.kind === 'puz' || c.meta.kind === 'day') { startPuzzle(c.meta, c); return true; }
        const m = replay(c.meta, Array.isArray(c.inputs) ? c.inputs : []);
        if (!m) return false;
        Object.assign(m, { reports: c.reports || {}, notes: c.notes || {}, letters: Array.isArray(c.letters) ? c.letters : [], spy: c.spy || {}, pend: c.pend || {}, over: c.over || 0 });
        M = m; showBoard(); weekStart(c.draft);
        if (M.st.w >= M.sc.weeks) finish(true);
        return true;
      } catch (e) { console.error(e); return false; }
    }
    function start(meta) {
      M = replay(meta, []); if (!M) return;
      F.unsheet(); showBoard(); weekStart(); save();
    }

    // ---- the week: what the robots mean to do, their letters, the orders of whoever is at the table
    function weekStart(keep) {
      const sc = M.sc, st = M.st;
      if (st.w >= sc.weeks) { draw(); hud(); return; }
      // the robots think one at a time, a frame apart: none of it holds the page up
      M.plans = sc.adm.map(() => null); M.planned = false;
      const m = M, w = st.w, next = i => {
        if (M !== m || m.st.w !== w) return;
        while (i < sc.adm.length && sc.adm[i].human) i++;
        if (i < sc.adm.length) { m.plans[i] = G.think(sc, st, i); F.later(() => next(i + 1), 0); return; }
        m.planned = true; writeLetters(); hud();
      };
      F.later(() => next(0), 0);
      const hs = humans(), who = hs.find(h => !M.pend[h]);
      if (keep && keep.o && keep.a === who && Array.isArray(keep.o) && keep.o.length === st.fleets[who].length) M.draft = Object.assign({ x: G.blank(), vis: {} }, keep);
      else M.draft = freshDraft(who == null ? hs[0] : who);
      sel = null; cache = null;
      layout(); hud();
      if (M.meta.kind === 'camp' && !F.busy) coachFor();
    }
    function planAll() { if (M.planned) return; M.sc.adm.forEach((a, i) => { if (!a.human && !M.plans[i]) M.plans[i] = G.think(M.sc, M.st, i); }); M.planned = true; writeLetters(); }
    function writeLetters() {
      const sc = M.sc, st = M.st;
      if (sc.f.letters) sc.adm.forEach((a, i) => {
        if (a.human || M.letters.some(l => l.w === st.w && l.a === i)) return;
        const r = K.rng(sc.seed + ':writes:' + i + ':' + st.w);
        if (st.w === 0 || r() < 0.55) { const l = G.letterOf(sc, st, i, M.plans[i]); M.letters.push({ w: st.w, a: i, lane: l.lane, truth: l.truth, read: 0 }); }
      });
    }
    // one week, from the orders of everybody (the robots' are kept too: opening again is quick)
    function weekOf(sc, st, inp) {
      const ord = [], ext = [];
      sc.adm.forEach((a, i) => { let o = inp.o[i], x = inp.x[i]; if (!o) { const p = G.think(sc, st, i); o = p.orders; x = p.extras; } ord.push(o.slice()); ext.push(Object.assign(G.blank(), x || {})); });
      const was = st.stats.map(q => q.lostBy.slice()), nx = G.resolve(sc, st, ord, ext); nx.was = was;
      return nx;
    }
    function freshDraft(a) {
      const st = M.st, fl = st.fleets[a], last = M.inputs.length ? M.inputs[M.inputs.length - 1].o[a] : null;
      const o = fl.map((s, i) => { if (s.gone) return -1; let c = last ? last[i] : null; if (c != null && c >= 9) c = s.pos * 3; return c != null && G.can(s, c) ? c : null; });
      return { a, o, x: G.blank(), vis: {} };
    }
    const placed = () => M.draft.o.every((c, i) => c != null || M.st.fleets[M.draft.a][i].gone);

    function seal() {
      if (busy || !M || M.over || M.st.w >= M.sc.weeks) return;
      if (!placed()) { F.flash('Every ship needs orders'); F.play('bad'); return; }
      F.coach.done(); pick(null);
      const d = M.draft, x = Object.assign(G.blank(), d.x, { repair: d.x.repair.slice() });
      M.pend[d.a] = { o: d.o.slice(), x };
      F.play('thud'); sealAnim();
      const next = humans().find(h => !M.pend[h]);
      if (next != null) { save(); F.later(() => passTo(next), K.still() ? 0 : 420); return; }
      F.later(resolveWeek, K.still() ? 0 : 380);
    }
    function passTo(a) {
      M.draft = freshDraft(a); cache = null; draw();
      const name = M.sc.adm[a].name;
      F.sheet({ title: 'Orders are secret', stay: true, mid: true, html: '<p class="ck-p">Hand the device to <b>' + K.esc(name) + '</b>.</p>', buttons: [{ label: 'I am ' + name, go: true, run: () => { layout(); hud(); } }] });
      F.q('.ck-shade').classList.add('mq-veil');
    }
    function resolveWeek() {
      const sc = M.sc, st = M.st, inp = { o: {}, x: {} };
      planAll();
      Object.keys(M.pend).forEach(a => { inp.o[a] = M.pend[a].o; inp.x[a] = M.pend[a].x; });
      sc.adm.forEach((a, i) => { if (!a.human) { inp.o[i] = M.plans[i].orders; inp.x[i] = M.plans[i].extras; } });
      const nx = weekOf(sc, st, inp);
      M.inputs.push(inp); M.pend = {}; M.st = nx; M.rk = {};
      M.draft = freshDraft(humans()[0]);
      save();
      busy = true;
      runAnim(st, nx, () => { busy = false; weekStart(); gazette(nx.w - 1, true); });
    }

    // ---------------------------------------------------------------------
    // the table: where everything stands
    // ---------------------------------------------------------------------
    const myFleet = () => (M ? M.st.fleets[me()] : []);
    function extrasList() {
      if (!M || !M.draft || M.meta.kind === 'puz' || M.meta.kind === 'day') return [];
      const f = M.sc.f, out = [];
      if (f.letter) out.push('letter'); if (f.flag) out.push('flag'); if (f.bribe) out.push('bribe');
      if (f.spy) out.push('spy');
      if (f.repair && myFleet().some(s => s.dmg && !s.gone)) out.push('yard');
      return out;
    }
    function layout() {
      if (!M || M.meta.kind === 'puz' || M.meta.kind === 'day') return;
      const w = stageEl.clientWidth, h = stageEl.clientHeight; if (!w || !h) return;
      C.size(w, h); geo = makeGeo(w, h); cache = null; draw();
    }
    function makeGeo(w, h) {
      const ships = myFleet().filter(s => !s.gone).length, n = ships + extrasList().length, big = P.big ? 1.1 : 1, pad = 6, side = w > h * 1.45;
      for (let tok = Math.min(50, Math.max(w, h) / 11) * big; tok >= 24; tok -= 1) {
        const tw = Math.round(tok * 1.3), th = Math.round(tok * 0.9), head = Math.round(22 * big), lab = Math.round(15 * big);
        let dock, lanesArea;
        if (side) {
          const cols = 2, dw = cols * (tw + 6) + 14, rows = Math.ceil(n / cols);
          dock = { x: pad, y: pad, w: dw, h: h - 2 * pad, cols, rows };
          if (rows * (th + 6) + 28 > dock.h) continue;
          lanesArea = { x: pad + dw + 6, y: pad, w: w - dw - 2 * pad - 6, h: h - 2 * pad };
        } else {
          const cols = Math.max(1, Math.floor((w - 2 * pad - 14) / (tw + 6))), rows = Math.max(1, Math.ceil(n / cols)), dh = rows * (th + 6) + 24;
          dock = { x: pad, y: h - pad - dh, w: w - 2 * pad, h: dh, cols, rows };
          lanesArea = { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad - dh - 6 };
        }
        const lh = (lanesArea.h - 8) / 3, bh = lh - head - 6, bw = (lanesArea.w - 16) / 3;
        if (bh < th + lab + 8 || bw < tw + 10) continue;
        const per = Math.max(1, Math.floor((bw - 6) / (tw + 4))) * Math.max(1, Math.floor((bh - lab - 4) / (th + 4)));
        if (per < Math.min(3, ships) && tok > 26) continue;
        const lanes = [0, 1, 2].map(L => {
          const y = lanesArea.y + 4 + L * lh;
          return { x: lanesArea.x, y, w: lanesArea.w, h: lh, head, box: [0, 1, 2].map(r => ({ x: lanesArea.x + 4 + r * (bw + 4), y: y + head, w: bw, h: bh })) };
        });
        return { w, h, tok, tw, th, lab, side, dock, lanes, area: lanesArea, big };
      }
      const tok = 24, tw = 31, th = 22;
      return makeTiny(w, h, tok, tw, th);
    }
    function makeTiny(w, h, tok, tw, th) {
      const dock = { x: 4, y: h - th - 30, w: w - 8, h: th + 26, cols: 99, rows: 1 }, lh = (dock.y - 8) / 3, bw = (w - 16) / 3;
      return { w, h, tok, tw, th, lab: 13, side: false, dock, area: { x: 4, y: 4, w: w - 8, h: dock.y - 8 }, big: 1, lanes: [0, 1, 2].map(L => ({ x: 4, y: 4 + L * lh, w: w - 8, h: lh, head: 18, box: [0, 1, 2].map(r => ({ x: 8 + r * (bw + 4), y: 4 + L * lh + 18, w: bw, h: lh - 22 })) })) };
    }
    // Where each token stands now: [{ key, kind, i, x, y, box: [L, r] | 'dock' }]
    function tokens() {
      if (!geo || !M || !M.draft) return [];
      const fl = myFleet(), out = [], inBox = {}, g = geo;
      fl.forEach((s, i) => {
        if (s.gone) return;
        const c = M.draft.o[i];
        if (c == null) out.push({ key: 's' + i, kind: 'ship', i, at: 'dock' });
        else { const L = c >= 9 ? c - 9 : (c / 3) | 0, r = c >= 9 ? (M.draft.vis[i] == null ? 0 : M.draft.vis[i]) : c % 3, k = L * 3 + r; (inBox[k] = inBox[k] || []).push(i); out.push({ key: 's' + i, kind: 'ship', i, at: [L, r], sail: c >= 9 }); }
      });
      extrasList().forEach(k => { const L = k === 'letter' ? M.draft.x.letter : k === 'flag' ? M.draft.x.flag : k === 'bribe' ? M.draft.x.bribe : -1; out.push({ key: k, kind: k, at: L >= 0 ? ['lane', L] : 'dock' }); });
      // places
      let d = 0;
      out.forEach(t => {
        if (t.at === 'dock') {
          const col = d % g.dock.cols, row = (d / g.dock.cols) | 0; d++;
          t.x = g.dock.x + 8 + col * (g.tw + 6) + g.tw / 2; t.y = g.dock.y + 20 + row * (g.th + 6) + g.th / 2;
        } else if (t.at[0] === 'lane') {
          const ln = g.lanes[t.at[1]], ex = ['letter', 'flag', 'bribe'].indexOf(t.kind);
          t.x = ln.x + ln.w - 14 - ex * 26; t.y = ln.y + ln.head / 2 + 1; t.small = true;
        } else {
          const [L, r] = t.at, b = g.lanes[L].box[r], list = inBox[L * 3 + r], k = list.indexOf(t.i);
          const cols = Math.max(1, Math.floor((b.w - 6) / (g.tw + 4))), rows = Math.max(1, Math.floor((b.h - g.lab - 4) / (g.th + 4)));
          const per = cols * rows, n = list.length, sq = n > per ? (b.w - 10 - g.tw) / Math.max(1, n - 1) : g.tw + 4;
          if (n > per) { t.x = b.x + 5 + g.tw / 2 + k * sq; t.y = b.y + g.lab + 2 + (b.h - g.lab - 4) / 2; }
          else { const cc = Math.min(n, cols), col = k % cols, row = (k / cols) | 0, rr = Math.ceil(n / cols); t.x = b.x + b.w / 2 + (col - (cc - 1) / 2) * (g.tw + 4); t.y = b.y + g.lab + 2 + (b.h - g.lab - 4) / 2 + (row - (rr - 1) / 2) * (g.th + 4); }
        }
      });
      return out;
    }
    function hitToken(x, y) {
      const ts = tokens();
      for (let k = ts.length - 1; k >= 0; k--) { const t = ts[k], w = t.small ? 22 : geo.tw, h = t.small ? 20 : geo.th; if (Math.abs(x - t.x) <= w / 2 + 3 && Math.abs(y - t.y) <= h / 2 + 3) return t; }
      // a finger is wider than a small token: the nearest one within reach
      let best = null, bd = F.touch ? 24 : 0;
      ts.forEach(t => { const d = Math.hypot(x - t.x, y - t.y) - Math.min(geo.tw, geo.th) / 2; if (d < bd) { bd = d; best = t; } });
      return best;
    }
    function hitPlace(x, y) {
      if (!geo) return null;
      const d = geo.dock; if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) return { dock: true };
      for (let L = 0; L < 3; L++) {
        const ln = geo.lanes[L];
        for (let r = 0; r < 3; r++) { const b = ln.box[r]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { L, r }; }
        if (x >= ln.x && x <= ln.x + ln.w && y >= ln.y && y <= ln.y + ln.h) return { L, r: -1 };
      }
      return null;
    }

    // ---- orders given by hand
    function pick(t) { sel = t ? t.key : null; if (t) { F.play('pick'); F.buzz(5); } draw(); }
    function place(key, where) {
      if (!M.draft || busy) return false;
      const d = M.draft, fl = myFleet();
      if (key[0] === 's') {
        const i = +key.slice(1), s = fl[i];
        if (where.dock) { if (where.yard) return repairToggle(i); d.o[i] = null; F.play('slide'); after(); return true; }
        if (where.r < 0) return false;
        let c = where.L * 3 + where.r;
        if (s.t === 'line' && where.L !== s.pos) { c = 9 + where.L; d.vis[i] = where.r === 2 ? 0 : where.r; }
        if (!G.can(s, c)) { F.play('bad'); nope(key); F.flash(s.t === 'tender' ? 'A tender can only salvage' : s.t === 'frigate' ? 'A frigate can’t salvage' : 'A ship of the line can’t salvage'); return false; }
        d.o[i] = c; F.play('put', { up: where.r * 2 }); after();
        if (s.t === 'line' && c >= 9) F.flash(shipName(i) + ' sails for the ' + M.sc.lanes[where.L].name + ': a week under way');
        return true;
      }
      if (key === 'spy') return false;
      if (key === 'yard') return false;
      const k = key === 'letter' ? 'letter' : key === 'flag' ? 'flag' : 'bribe';
      d.x[k] = where.dock ? -1 : where.L; F.play(where.dock ? 'slide' : 'card'); after(); return true;
    }
    function repairToggle(i) {
      const r = M.draft.x.repair, s = myFleet()[i]; if (!s.dmg) return false;
      const k = r.indexOf(i); if (k >= 0) r.splice(k, 1); else r.push(i);
      F.play(k >= 0 ? 'slide' : 'hit'); F.flash(k >= 0 ? 'Repair called off' : shipName(i) + ' to the yard: ' + G.COST.repair + ' crowns'); after(); return true;
    }
    function after() { sel = null; cache = cacheKey === cacheSig() ? cache : null; draw(); hud(); save(); if (placed()) F.coach.done(); coachFor(); }
    function nope(key) { if (K.still()) return; shake = { key, t: 0.3 }; L.start(); }
    function shipName(i) { const fl = myFleet(), s = fl[i]; const k = fl.slice(0, i).filter(x => x.t === s.t).length, list = NAMES[s.t]; return list[k % list.length] + (k >= list.length ? ' II' : ''); }

    F.off(K.drag(C.el, {
      down(p) { if (busy || !M || !M.draft) return false; p.tok = hitToken(p.x, p.y); p.pl = hitPlace(p.x, p.y); return true; },
      move(p) {
        if (!p.tok || !p.moved) return;
        if (p.tok.kind === 'spy') return;
        drag = { key: p.tok.key, x: p.x, y: p.y - (F.touch ? geo.th * 0.8 : 0) }; sel = p.tok.key; L.start();
      },
      up(p) {
        const t = p.tok, wasDrag = drag; drag = null;
        if (wasDrag && t) {
          const at = hitPlace(wasDrag.x, wasDrag.y);
          if (at) { if (at.dock && t.kind === 'ship' && yardHit(wasDrag.x, wasDrag.y)) at.yard = true; if (!place(t.key, at)) draw(); } else { sel = null; draw(); }
          return;
        }
        // a tap
        if (t && t.kind === 'spy') { spy(); return; }
        if (t && t.kind === 'yard') { if (sel && sel[0] === 's') { repairToggle(+sel.slice(1)); } else F.flash('Pick a damaged ship, then the yard'); return; }
        if (t && (!sel || sel === t.key || t.at === 'dock' || t.kind !== 'ship' || (sel && sel[0] !== 's'))) {
          if (sel === t.key) { pick(null); return; }
          if (t.at !== 'dock' && t.at[0] === 'lane') { place(t.key, { dock: true }); return; }
          pick(t); coachFor(); return;
        }
        const at = p.pl;
        if (sel && at) { if (!place(sel, at)) draw(); return; }
        if (t) { pick(t); return; }
        if (at && at.L != null && !sel) laneInfo(at.L);
      },
      cancel() { drag = null; draw(); }
    }));
    function yardHit(x, y) { const t = tokens().find(q => q.kind === 'yard'); return t && Math.abs(x - t.x) <= geo.tw / 2 + 4 && Math.abs(y - t.y) <= geo.th / 2 + 4; }
    function laneInfo(L) {
      const ln = M.sc.lanes[L], wx = (M.sc.wx[M.st.w] || [])[L];
      F.flash(ln.name + ': ' + ln.m + ' hulls of ' + ln.trade + ' a convoy, ' + ln.t + ' t each' + (wx === G.GALE ? ' · gale' : wx === G.FOG ? ' · fog' : '') + (ln.n ? ' · ' + K.plural(ln.n, 'neutral') : ''), 2400, 0.4);
    }

    function keys(k) {
      if (!M || busy) return false;
      if (M.meta.kind === 'puz' || M.meta.kind === 'day') { if (k === 'Enter') { answerPuzzle(); return true; } if (k === 'd') { deduce(); return true; } return false; }
      const ts = tokens().filter(t => t.kind === 'ship');
      if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp' || k === 'Tab') {
        const i = ts.findIndex(t => t.key === sel), d = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1;
        const t = ts[(i < 0 ? 0 : i + d + ts.length) % ts.length]; if (t) pick(t); return true;
      }
      if (/^[1-9]$/.test(k) && sel) { const c = +k - 1; place(sel, { L: (c / 3) | 0, r: c % 3 }); return true; }
      if (k === '0' && sel) { place(sel, { dock: true }); return true; }
      if (k === 'Enter' || k === 's') { seal(); return true; }
      if (k === 'g') { gazette(); return true; }
      if (k === 'd') { deduce(); return true; }
      if (k === 'l' && M.sc.f.letters) { letters(); return true; }
      return false;
    }

    // ---------------------------------------------------------------------
    // drawing: walnut, an engraved chart, brass
    // ---------------------------------------------------------------------
    function cacheSig() { return geo ? [geo.w, geo.h, geo.tok, M && M.sc.seed, M && M.st.w, extrasList().length].join(':') : ''; }
    function draw() {
      if (!geo || !M || M.meta.kind === 'puz' || M.meta.kind === 'day') return;
      const g = C.clear(), sig = cacheSig();
      if (!cache || cacheKey !== sig) { cache = paintBack(); cacheKey = sig; }
      g.drawImage(cache, 0, 0, geo.w, geo.h);
      const ts = tokens(), d = M.draft, fl = myFleet();
      // what the picked token may go to
      if (sel && sel[0] === 's') { const s = fl[+sel.slice(1)]; geo.lanes.forEach((ln, L) => ln.box.forEach((b, r) => { const c = s.t === 'line' && L !== s.pos ? 9 + L : L * 3 + r; if (G.can(s, c) && !(s.t === 'line' && L !== s.pos && r === 2)) { g.fillStyle = 'rgba(255,236,170,.28)'; K.rr(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 7); g.fill(); } })); }
      if (sel && ['letter', 'flag', 'bribe'].includes(sel)) geo.lanes.forEach(ln => { g.fillStyle = 'rgba(255,236,170,.2)'; g.fillRect(ln.x + 2, ln.y + 1, ln.w - 4, ln.head); });
      // lane notes: rival flagships seen, last week's paper
      laneNotes(g);
      ts.forEach(t => {
        if (drag && drag.key === t.key) return;
        const sh = shake && shake.key === t.key ? Math.sin(shake.t * 60) * 3 : 0;
        drawToken(g, t, t.x + sh, t.y, sel === t.key);
      });
      if (drag) { const t = ts.find(q => q.key === drag.key); if (t) drawToken(g, Object.assign({}, t, { small: false }), drag.x, drag.y, true, true); }
      // the count in harbor
      const left = d ? d.o.filter((c, i) => c == null && !fl[i].gone).length : 0;
      g.fillStyle = W0.ink; g.font = '600 ' + Math.round(12 * geo.big) + 'px ' + SERIF; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillText(geo.dock.w < 150 ? (left ? left + ' to order' : 'HARBOR') : left ? 'HARBOR · ' + left + ' to order' : 'HARBOR · all ordered', geo.dock.x + 9, geo.dock.y + 10);
      if (anim) anim.draw(g);
      F.q('canvas').setAttribute('aria-label', describe());
    }
    function describe() {
      if (!M || !M.draft) return 'The admiralty table';
      return M.sc.lanes.map((ln, L) => ln.name + ': ' + [0, 1, 2].map(r => G.ROLES[r] + ' ' + myFleet().filter((s, i) => { const c = M.draft.o[i]; return c != null && c < 9 && c === L * 3 + r; }).map(s => G.TYPE[s.t].name).join(', ')).join('; ')).join('. ');
    }
    function paintBack() {
      const k = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas'); cv.width = Math.round(geo.w * k); cv.height = Math.round(geo.h * k);
      const g = cv.getContext('2d'); g.scale(k, k);
      const w = geo.w, h = geo.h, r = K.rng('wood:' + w + 'x' + h);
      // walnut
      g.fillStyle = W0.wood; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { const y = r() * h; g.strokeStyle = 'rgba(' + (r() < 0.5 ? '20,10,4' : '120,80,45') + ',' + (0.12 + r() * 0.16) + ')'; g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + Math.sin(x / (60 + r() * 50) + i) * 3); g.stroke(); }
      // the chart
      const cx = 2, cy = 2, cw = w - 4, ch = h - 4;
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = W0.paper; K.rr(g, cx, cy, cw, ch, 6); g.fill(); g.restore();
      const grd = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75); grd.addColorStop(0, 'rgba(255,250,230,0)'); grd.addColorStop(1, 'rgba(120,85,40,.26)');
      g.fillStyle = grd; K.rr(g, cx, cy, cw, ch, 6); g.fill();
      // the grain of the paper and its engraved sea: one small tile, repeated
      g.save(); K.rr(g, cx + 4, cy + 4, cw - 8, ch - 8, 4); g.clip(); g.fillStyle = g.createPattern(paperTile(), 'repeat'); g.fillRect(cx, cy, cw, ch); g.restore();
      g.strokeStyle = W0.faint; g.lineWidth = 1; K.rr(g, cx + 3, cy + 3, cw - 6, ch - 6, 4); g.stroke();
      g.lineWidth = 0.6; K.rr(g, cx + 5.5, cy + 5.5, cw - 11, ch - 11, 3); g.stroke();
      for (let x = cx + 12; x < cx + cw - 8; x += 12) { g.beginPath(); g.moveTo(x, cy + 3); g.lineTo(x, cy + (x % 60 < 12 ? 7 : 5)); g.moveTo(x, cy + ch - 3); g.lineTo(x, cy + ch - (x % 60 < 12 ? 7 : 5)); g.stroke(); }
      // the candle: its light moves with the hour
      const hr = new Date().getHours() + new Date().getMinutes() / 60, night = hr < 7 || hr > 19, lx = w * (0.1 + 0.8 * (((hr + 18) % 24) / 24)), lg = g.createRadialGradient(lx, -h * 0.15, 10, lx, -h * 0.15, Math.max(w, h) * 1.1);
      lg.addColorStop(0, night ? 'rgba(255,200,110,.22)' : 'rgba(255,240,200,.12)'); lg.addColorStop(0.5, 'rgba(255,210,140,.05)'); lg.addColorStop(1, night ? 'rgba(20,10,0,.22)' : 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      // lanes
      const sc = M.sc, wx = sc.wx[M.st.w] || [0, 0, 0];
      geo.lanes.forEach((ln, L) => {
        const lane = sc.lanes[L];
        g.fillStyle = TINT[lane.trade]; g.fillRect(ln.x + 2, ln.y, ln.w - 4, ln.h - 4);
        g.strokeStyle = 'rgba(44,32,22,.45)'; g.setLineDash([5, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(ln.x + 8, ln.y + ln.head - 3); g.lineTo(ln.x + ln.w - 8, ln.y + ln.head - 3); g.stroke(); g.setLineDash([]);
        const fs = Math.round(13 * geo.big);
        glyph(g, lane.trade, ln.x + 16, ln.y + ln.head / 2 - 1, fs * 1.1);
        g.fillStyle = W0.ink; g.font = '700 ' + fs + 'px ' + SERIF; g.textAlign = 'left'; g.textBaseline = 'middle';
        const title = lane.name.toUpperCase(); g.fillText(title, ln.x + 30, ln.y + ln.head / 2);
        let tx = ln.x + 34 + g.measureText(title).width;
        g.font = 'italic ' + Math.round(12 * geo.big) + 'px ' + SERIF; g.fillStyle = 'rgba(44,32,22,.8)';
        const sub = lane.m + ' × ' + lane.t + ' t' + (lane.n ? ' · ' + lane.n + ' neutral' : '');
        if (tx + g.measureText(sub).width < ln.x + ln.w - 70) { g.fillText(sub, tx, ln.y + ln.head / 2 + 1); tx += g.measureText(sub).width + 8; }
        if (wx[L]) { glyph(g, wx[L] === G.GALE ? 'gale' : 'fog', tx + 10, ln.y + ln.head / 2, fs * 1.15); g.font = 'italic 600 ' + Math.round(12 * geo.big) + 'px ' + SERIF; g.fillStyle = W0.red; const wl = wx[L] === G.GALE ? 'gale' : 'fog'; g.fillText(wl, tx + 22, ln.y + ln.head / 2 + 1); tx += 24 + g.measureText(wl).width; }
        ln.leftEnd = tx;
        ln.box.forEach((b, rr) => {
          const off = !sc.f.salvage && rr === 2;
          g.fillStyle = off ? 'rgba(80,60,30,.06)' : 'rgba(255,252,240,.34)'; K.rr(g, b.x, b.y, b.w, b.h, 7); g.fill();
          g.strokeStyle = off ? 'rgba(44,32,22,.18)' : 'rgba(44,32,22,.55)'; g.lineWidth = 1.1; K.rr(g, b.x, b.y, b.w, b.h, 7); g.stroke();
          g.strokeStyle = 'rgba(44,32,22,.22)'; g.lineWidth = 0.7; K.rr(g, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 5); g.stroke();
          const ls = Math.round(12 * geo.big); g.font = '600 ' + ls + 'px ' + SERIF; g.textAlign = 'center'; g.fillStyle = off ? 'rgba(44,32,22,.3)' : 'rgba(44,32,22,.78)';
          const label = G.ROLES[rr].toUpperCase(); g.letterSpacing = '1px'; const lw = g.measureText(label).width;
          g.fillText(label, b.x + b.w / 2 + 8, b.y + geo.lab / 2 + 3);
          glyph(g, ['escort', 'raid', 'salvage'][rr], b.x + b.w / 2 - lw / 2 - 4, b.y + geo.lab / 2 + 3, ls * 1.05, off ? 'rgba(44,32,22,.3)' : null);
          g.letterSpacing = '0px';
        });
      });
      // the harbor: a quay of planks
      const d = geo.dock;
      g.fillStyle = 'rgba(92,62,32,.18)'; K.rr(g, d.x, d.y, d.w, d.h, 7); g.fill();
      g.strokeStyle = 'rgba(70,45,20,.22)'; g.lineWidth = 1;
      for (let y = d.y + 14; y < d.y + d.h - 2; y += 9) { g.beginPath(); g.moveTo(d.x + 4, y); g.lineTo(d.x + d.w - 4, y); g.stroke(); }
      g.strokeStyle = 'rgba(44,32,22,.5)'; K.rr(g, d.x, d.y, d.w, d.h, 7); g.stroke();
      // a compass rose where the harbor has room
      if (!geo.side && d.w > 300) rose(g, d.x + d.w - 26, d.y + d.h / 2 + 4, Math.min(20, d.h / 2 - 4));
      return cv;
    }
    let tile = null;
    function paperTile() {
      if (tile) return tile;
      tile = document.createElement('canvas'); tile.width = 164; tile.height = 140;
      const g = tile.getContext('2d'), r = K.rng('paper');
      for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(90,60,20,' + (r() * 0.08) + ')'; g.fillRect(r() * 164, r() * 140, 1, 1); }
      g.strokeStyle = 'rgba(60,70,80,.09)'; g.lineWidth = 0.8;
      for (let y = 3.5; y < 140; y += 7) { g.beginPath(); for (let x = 0; x <= 164; x += 4) { const yy = y + Math.sin((x / 164) * Math.PI * 4 + y * 0.13) * 1.2; if (!x) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      return tile;
    }
    function laneNotes(g) {
      const st = M.st, sc = M.sc, last = st.gaz[st.w - 1], fs = Math.round(12 * geo.big);
      geo.lanes.forEach((ln, L) => {
        const bits = [];
        if (last) { const l = last.lanes[L]; bits.push(l.cut ? 'no report' : 'lost ' + l.lost * sc.lanes[L].t + ' t' + (l.over ? ' +' + l.over + '?' : '')); }
        const seen = (last ? last.seen : sc.adm.map((a, i) => ({ a: i, pos: fleetHas(i, 'line') ? st.fleets[i].find(s => s.t === 'line').pos : -1 }))).filter(s => s.a !== me() && s.pos === L);
        g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = 'italic ' + fs + 'px ' + SERIF; g.fillStyle = 'rgba(44,32,22,.72)';
        const right = ln.x + ln.w - 10 - (['letter', 'flag', 'bribe'].filter(k => M.draft && M.draft.x[k] === L).length) * 26;
        let x = right;
        const room = ln.leftEnd || ln.x + 160;
        seen.forEach(s => { if (x - 30 < room) return; ironShip(g, x - 14, ln.y + ln.head / 2, 26, nationColor(sc.adm[s.a].nation)); x -= 32; });
        if (bits.length) { const t = bits.join(' · '); if (x - g.measureText(t).width > room + 4) g.fillText(t, x, ln.y + ln.head / 2 + 1); else if (last && x - g.measureText(t.replace(/^lost /, '')).width > room + 4) g.fillText(t.replace(/^lost /, ''), x, ln.y + ln.head / 2 + 1); }
      });
    }
    const fleetHas = (a, t) => M.st.fleets[a].some(s => s.t === t && !s.gone);
    const nationColor = n => (S && S.nations[n] ? S.nations[n].color : '#555');

    function drawToken(g, t, x, y, picked, lifted) {
      const fl = myFleet();
      if (t.kind === 'ship') {
        const s = fl[t.i], rep = M.draft && M.draft.x.repair.indexOf(t.i) >= 0;
        plaque(g, x, y, geo.tw, geo.th, s.t, { dmg: s.dmg && !rep, rep, picked, lifted, sail: t.sail });
        if (picked && !lifted) { g.font = '600 ' + Math.round(12 * geo.big) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'top'; const n = shipName(t.i), tw2 = g.measureText(n).width + 10; g.fillStyle = 'rgba(30,20,10,.85)'; K.rr(g, x - tw2 / 2, y + geo.th / 2 + 3, tw2, 17, 8); g.fill(); g.fillStyle = '#f4e8c8'; g.fillText(n, x, y + geo.th / 2 + 5); }
        return;
      }
      const w = t.small ? 22 : geo.tw, h = t.small ? 20 : geo.th;
      g.save(); if (lifted) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10; g.shadowOffsetY = 6; }
      g.fillStyle = t.kind === 'yard' ? '#cfc3a4' : '#efe4c8'; K.rr(g, x - w / 2, y - h / 2, w, h, 5); g.fill(); g.restore();
      g.strokeStyle = picked ? '#fff2b0' : 'rgba(44,32,22,.6)'; g.lineWidth = picked ? 2.5 : 1; K.rr(g, x - w / 2, y - h / 2, w, h, 5); g.stroke();
      glyph(g, t.kind, x, y - (t.small || w < 44 ? 0 : 4), t.small ? 15 : h * 0.55);
      if (!t.small && w >= 44) { g.fillStyle = W0.ink; g.font = '600 ' + Math.max(12, Math.round(geo.th * 0.27)) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText({ letter: 'Letter', flag: 'Flag', bribe: 'Bribe', spy: 'Spy', yard: 'Yard' }[t.kind], x, y + h / 2 - 3); }
    }
    // a brass plaque with a ship on it
    function plaque(g, x, y, w, h, type, o) {
      g.save();
      if (o.lifted) { g.translate(0, -2); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 12; g.shadowOffsetY = 8; } else { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5; }
      const gr = g.createLinearGradient(x, y - h / 2, x, y + h / 2); gr.addColorStop(0, o.sail ? '#d9ccaa' : W0.brass); gr.addColorStop(1, o.sail ? '#a99d80' : W0.brass2);
      g.fillStyle = gr; K.rr(g, x - w / 2, y - h / 2, w, h, h * 0.24); g.fill(); g.restore();
      g.strokeStyle = o.picked ? '#fff3b8' : W0.brass3; g.lineWidth = o.picked ? 2.6 : 1.1; K.rr(g, x - w / 2, y - h / 2, w, h, h * 0.24); g.stroke();
      g.strokeStyle = 'rgba(255,240,190,.45)'; g.lineWidth = 0.8; K.rr(g, x - w / 2 + 2.5, y - h / 2 + 2.5, w - 5, h - 5, h * 0.18); g.stroke();
      shipGlyph(g, type, x - w * 0.06, y + h * 0.16, w * 0.66, o.sail ? 'rgba(44,32,22,.55)' : '#3a2810');
      // its guns, as pips
      const p = G.TYPE[type].p - (o.dmg ? 1 : 0), c = G.TYPE[type].c;
      g.fillStyle = '#3a2810';
      if (type === 'tender') { g.font = '700 ' + Math.max(12, Math.round(h * 0.28)) + 'px ' + SERIF; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText('S' + c, x + w / 2 - 4, y + h / 2 - 4); }
      else for (let k = 0; k < p; k++) { g.beginPath(); g.arc(x + w / 2 - 6 - (k % 2) * 5, y - h / 2 + 6 + ((k / 2) | 0) * 5, 1.9, 0, 7); g.fill(); }
      if (o.dmg) { g.strokeStyle = W0.red; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w * 0.3, y - h * 0.32); g.lineTo(x - w * 0.12, y - h * 0.05); g.lineTo(x - w * 0.22, y + h * 0.05); g.lineTo(x, y + h * 0.3); g.stroke(); }
      if (o.rep) { g.fillStyle = '#2c5a3a'; g.font = '700 12px ' + SERIF; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('yard', x - w / 2 + 4, y - h / 2 + 2); }
      if (o.sail) { g.fillStyle = 'rgba(44,32,22,.85)'; g.font = 'italic 600 12px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('under way', x, y - h / 2 - 1); }
    }
    function ironShip(g, x, y, w, color) {
      const h = w * 0.62; g.fillStyle = W0.iron; K.rr(g, x - w / 2, y - h / 2, w, h, 4); g.fill();
      shipGlyph(g, 'line', x, y + h * 0.18, w * 0.78, '#e8e2d4');
      g.fillStyle = color; g.beginPath(); g.moveTo(x + w / 2 - 2, y - h / 2); g.lineTo(x + w / 2 + 6, y - h / 2 + 3); g.lineTo(x + w / 2 - 2, y - h / 2 + 6); g.fill();
    }
    // a ship in profile; (x, y): the waterline's middle; w: its length
    function shipGlyph(g, type, x, y, w, ink) {
      const u = w / 10; g.fillStyle = ink; g.strokeStyle = ink; g.lineJoin = 'round';
      const deep = type === 'line' ? 1.5 : 1.1, bow = type === 'line' ? 4.8 : 4.6;
      g.beginPath(); g.moveTo(x - 5 * u, y - 0.6 * u); g.lineTo(x + bow * u, y - 0.9 * u); g.quadraticCurveTo(x + 4 * u, y + deep * u, x + 2.6 * u, y + deep * u); g.lineTo(x - 3.6 * u, y + deep * u); g.quadraticCurveTo(x - 4.8 * u, y + 0.6 * u, x - 5 * u, y - 0.6 * u); g.fill();
      if (type === 'line') { g.fillStyle = 'rgba(255,240,200,.75)'; for (let k = -3; k <= 3; k++) { g.fillRect(x + k * 1.05 * u - 0.25 * u, y - 0.1 * u, 0.5 * u, 0.35 * u); g.fillRect(x + k * 1.05 * u - 0.25 * u, y + 0.62 * u, 0.5 * u, 0.3 * u); } g.fillStyle = ink; }
      g.lineWidth = Math.max(1, u * 0.32);
      const mast = (mx, hgt, sq) => {
        g.beginPath(); g.moveTo(x + mx * u, y - 0.7 * u); g.lineTo(x + mx * u, y - hgt * u); g.stroke();
        for (let k = 0; k < sq; k++) { const sy = y - hgt * u + (0.5 + k * (hgt - 1.6) / sq) * u, sw = (1.9 - k * 0.15) * u * (type === 'line' ? 1.05 : 1); g.beginPath(); g.moveTo(x + mx * u - sw, sy); g.lineTo(x + mx * u + sw, sy); g.lineTo(x + mx * u + sw * 0.9, sy + (hgt - 1.8) / sq * u * 0.86); g.lineTo(x + mx * u - sw * 0.9, sy + (hgt - 1.8) / sq * u * 0.86); g.closePath(); g.fill(); }
      };
      if (type === 'sloop') { g.beginPath(); g.moveTo(x + 0.2 * u, y - 7 * u); g.lineTo(x + 0.2 * u, y - 0.8 * u); g.stroke(); g.beginPath(); g.moveTo(x + 0.4 * u, y - 6.8 * u); g.quadraticCurveTo(x + 2.6 * u, y - 3.6 * u, x + 3.6 * u, y - 1.2 * u); g.lineTo(x + 0.4 * u, y - 1.2 * u); g.fill(); g.beginPath(); g.moveTo(x - 0.1 * u, y - 6.4 * u); g.quadraticCurveTo(x - 2.4 * u, y - 3.4 * u, x - 3.8 * u, y - 1.3 * u); g.lineTo(x - 0.1 * u, y - 1.3 * u); g.fill(); }
      if (type === 'frigate') { mast(-1.7, 6.6, 2); mast(1.6, 7.2, 2); g.beginPath(); g.moveTo(x + 4.4 * u, y - 0.9 * u); g.lineTo(x + 5.6 * u, y - 2.2 * u); g.stroke(); }
      if (type === 'line') { mast(-2.6, 6.6, 3); mast(0.2, 7.6, 3); mast(2.9, 6.8, 3); }
      if (type === 'tender') { g.beginPath(); g.moveTo(x - 1.4 * u, y - 0.7 * u); g.lineTo(x - 1.4 * u, y - 5.4 * u); g.lineTo(x + 3.8 * u, y - 3.6 * u); g.stroke(); g.lineWidth = Math.max(1, u * 0.2); g.beginPath(); g.moveTo(x + 3.6 * u, y - 3.6 * u); g.lineTo(x + 3.6 * u, y - 1.6 * u); g.stroke(); g.beginPath(); g.arc(x + 3.3 * u, y - 1.3 * u, 0.45 * u, 0, Math.PI); g.stroke(); g.fillRect(x - 3.6 * u, y - 1.8 * u, 1.6 * u, 1.1 * u); }
    }
    // small engraved marks: trades, roles, weather, the extras
    function glyph(g, k, x, y, s, ink) {
      const u = s / 10, c = ink || W0.ink; g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = Math.max(1, u * 0.9); g.lineCap = 'round'; g.lineJoin = 'round';
      if (k === 'grain') { for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.5 * u, 4 * u); g.quadraticCurveTo(i * 0.4 * u, 0, i * 1.6 * u, -3.5 * u); g.stroke(); g.beginPath(); g.ellipse(i * 1.6 * u, -4 * u, 0.6 * u, 1.2 * u, i * 0.3, 0, 7); g.fill(); } g.fillRect(-1.6 * u, 0.6 * u, 3.2 * u, 1 * u); }
      if (k === 'silver') { g.beginPath(); g.moveTo(-4.4 * u, 2.6 * u); g.lineTo(4.4 * u, 2.6 * u); g.lineTo(2.8 * u, -2.2 * u); g.lineTo(-2.8 * u, -2.2 * u); g.closePath(); g.stroke(); g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1; g.beginPath(); g.moveTo(-1.6 * u, -0.6 * u); g.lineTo(1.2 * u, -0.6 * u); g.stroke(); }
      if (k === 'tar') { K.rr(g, -3 * u, -4 * u, 6 * u, 8 * u, 2.2 * u); g.stroke(); g.beginPath(); g.moveTo(-3.2 * u, -1.5 * u); g.lineTo(3.2 * u, -1.5 * u); g.moveTo(-3.2 * u, 1.5 * u); g.lineTo(3.2 * u, 1.5 * u); g.stroke(); }
      if (k === 'escort') { g.beginPath(); g.moveTo(0, -4.5 * u); g.lineTo(3.8 * u, -3 * u); g.quadraticCurveTo(3.6 * u, 2.6 * u, 0, 4.6 * u); g.quadraticCurveTo(-3.6 * u, 2.6 * u, -3.8 * u, -3 * u); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(0, -3 * u); g.lineTo(0, 3 * u); g.stroke(); }
      if (k === 'raid') { for (const sgn of [1, -1]) { g.beginPath(); g.moveTo(-3.8 * u * sgn, 3.8 * u); g.quadraticCurveTo(-0.5 * u * sgn, 0.5 * u, 3.6 * u * sgn, -4.2 * u); g.stroke(); g.beginPath(); g.moveTo(-4.4 * u * sgn, 2.2 * u); g.lineTo(-2.2 * u * sgn, 4.4 * u); g.stroke(); } }
      if (k === 'salvage') { g.beginPath(); g.moveTo(0, -4.5 * u); g.lineTo(0, 3 * u); g.stroke(); g.beginPath(); g.arc(0, -4.8 * u, 0.9 * u, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-3.6 * u, 0.6 * u); g.quadraticCurveTo(-3.4 * u, 3.8 * u, 0, 3.6 * u); g.quadraticCurveTo(3.4 * u, 3.8 * u, 3.6 * u, 0.6 * u); g.stroke(); g.beginPath(); g.moveTo(-2 * u, -2.2 * u); g.lineTo(2 * u, -2.2 * u); g.stroke(); }
      if (k === 'gale') { g.beginPath(); for (let a = 0; a < 10; a += 0.3) { const rr = 0.4 * u * a; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8 - u); } g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo((-2 + i * 1.6) * u, 3 * u); g.lineTo((-3 + i * 1.6) * u, 5 * u); g.stroke(); } }
      if (k === 'fog') { for (let i = -1; i <= 1; i++) { g.beginPath(); for (let xx = -4.5; xx <= 4.5; xx += 0.5) g.lineTo(xx * u, i * 2.6 * u + Math.sin(xx * 1.6 + i) * 0.7 * u); g.stroke(); } }
      if (k === 'letter') { g.strokeRect(-4.5 * u, -3 * u, 9 * u, 6 * u); g.beginPath(); g.moveTo(-4.5 * u, -3 * u); g.lineTo(0, 0.6 * u); g.lineTo(4.5 * u, -3 * u); g.stroke(); g.fillStyle = W0.red; g.beginPath(); g.arc(0, 0.8 * u, 1.6 * u, 0, 7); g.fill(); }
      if (k === 'flag') { g.beginPath(); g.moveTo(-3.5 * u, 4.5 * u); g.lineTo(-3.5 * u, -4.5 * u); g.stroke(); g.beginPath(); g.moveTo(-3.3 * u, -4.4 * u); g.lineTo(4.2 * u, -2.6 * u); g.lineTo(-3.3 * u, -0.6 * u); g.closePath(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.stroke(); g.beginPath(); g.moveTo(-3.3 * u, -2.5 * u); g.lineTo(1.5 * u, -2.5 * u); g.stroke(); }
      if (k === 'bribe') { for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, (2.6 - i * 2) * u, 3.6 * u, 1.3 * u, 0, 0, 7); g.globalAlpha = 0.35; g.fillStyle = '#c9a24a'; g.fill(); g.globalAlpha = 1; g.stroke(); } }
      if (k === 'spy') { g.fillRect(-1.2 * u, -1 * u, 2.4 * u, 5.4 * u); g.beginPath(); g.moveTo(0, -1.4 * u); g.quadraticCurveTo(1.6 * u, -3 * u, 0, -5 * u); g.quadraticCurveTo(-1.6 * u, -3 * u, 0, -1.4 * u); g.fillStyle = '#d68a2a'; g.fill(); }
      if (k === 'yard') { g.beginPath(); g.moveTo(-3.5 * u, 3.5 * u); g.lineTo(2 * u, -2 * u); g.stroke(); g.beginPath(); g.moveTo(0.4 * u, -3.8 * u); g.lineTo(3.8 * u, -0.4 * u); g.lineTo(2.6 * u, 0.8 * u); g.lineTo(-0.8 * u, -2.6 * u); g.closePath(); g.fill(); }
      g.restore();
    }
    function rose(g, x, y, r) {
      g.save(); g.translate(x, y); g.strokeStyle = 'rgba(44,32,22,.55)'; g.fillStyle = 'rgba(44,32,22,.55)'; g.lineWidth = 0.8;
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.stroke();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, l = k % 2 ? r * 0.55 : r * 0.95; g.beginPath(); g.moveTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + 0.35) * r * 0.18, Math.sin(a + 0.35) * r * 0.18); g.lineTo(Math.cos(a - 0.35) * r * 0.18, Math.sin(a - 0.35) * r * 0.18); g.closePath(); if (k % 2) g.stroke(); else g.fill(); }
      g.font = '700 12px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('N', 0, -r - 1); g.restore();
    }

    // ---- moving pictures: a wax seal; then the week at sea
    function sealAnim() {
      if (K.still() || !geo) return;
      const t0 = { t: 0 }; anim = { t: 0, kind: 'seal', draw(g) { const k = Math.min(1, this.t / 0.35), s = 1.6 - 0.6 * (1 - Math.pow(1 - k, 3)), a = this.t < 0.6 ? 1 : Math.max(0, 1 - (this.t - 0.6) * 4); sealMark(g, geo.w / 2, geo.h / 2, 34 * s, a); }, step(dt) { this.t += dt; return this.t < 0.85; } };
      L.start(); return t0;
    }
    function sealMark(g, x, y, r, a) {
      g.save(); g.globalAlpha = a; g.translate(x, y);
      g.fillStyle = '#8e2418'; g.beginPath(); for (let k = 0; k < 18; k++) { const ang = k / 18 * Math.PI * 2, rr = r * (k % 2 ? 0.92 : 1.04); g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); } g.closePath(); g.fill();
      g.fillStyle = '#b2382a'; g.beginPath(); g.arc(-r * 0.12, -r * 0.12, r * 0.72, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,10,5,.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * 0.62, 0, 7); g.stroke();
      // an anchor: Hollin
      g.strokeStyle = 'rgba(60,10,5,.75)'; g.lineWidth = r * 0.08; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -r * 0.38); g.lineTo(0, r * 0.36); g.moveTo(-r * 0.18, -r * 0.24); g.lineTo(r * 0.18, -r * 0.24); g.stroke();
      g.beginPath(); g.arc(0, -r * 0.44, r * 0.07, 0, 7); g.stroke();
      g.beginPath(); g.arc(0, r * 0.06, r * 0.32, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
      g.restore();
    }
    function runAnim(st, nx, done) {
      const sp = SPEEDS[P.speed] == null ? 1 : SPEEDS[P.speed];
      if (K.still() || !sp || !geo) { draw(); done(); return; }
      const gz = nx.gaz[nx.gaz.length - 1], sc = M.sc, T = 2.4 * sp, r = K.rng(sc.seed + ':anim:' + st.w);
      const lanes = geo.lanes.map((ln, L) => {
        const l = gz.lanes[L], n = sc.lanes[L].m * new Set(G.sidesOf(sc)).size + sc.lanes[L].n, lost = l.cut ? 0 : Math.min(n, l.lost), hulls = [];
        for (let k = 0; k < n; k++) hulls.push({ y: ln.y + ln.head + 6 + r() * Math.max(4, ln.h - ln.head - 18), d: r() * 0.5, sink: k < lost ? 0.35 + r() * 0.4 : -1, fog: l.fog && k >= lost && k < lost + l.over });
        return { L, ln, hulls, gale: l.gale, fog: l.fog, cut: l.cut };
      });
      let bell = false;
      anim = {
        t: 0, kind: 'week',
        step(dt) { this.t += dt / sp; if (!bell && this.t > 2.0) { bell = true; F.play('ring', { loud: 0.6 }); } lanes.forEach(x => x.hulls.forEach(h => { if (h.sink >= 0 && !h.gone && this.t / 2.4 > h.d * 0.4 + h.sink) { h.gone = true; F.play('hit', { loud: 0.5, up: -6 }); } })); return this.t < 2.4; },
        draw(g) {
          const k = this.t / 2.4;
          g.save(); g.fillStyle = 'rgba(30,20,10,.18)'; g.fillRect(0, 0, geo.w, geo.h); g.restore();
          lanes.forEach(x => {
            const ln = x.ln;
            if (x.gale) { const cx = ln.x + ln.w * (k * 1.2 - 0.1); g.save(); g.globalAlpha = 0.55; for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(60,62,70,.5)'; g.beginPath(); g.ellipse(cx + i * 22 - 40, ln.y + ln.h * 0.4 + Math.sin(i) * 8, 40, 18, 0, 0, 7); g.fill(); } g.strokeStyle = 'rgba(40,44,52,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const xx = cx - 60 + i * 9; g.beginPath(); g.moveTo(xx, ln.y + ln.h * 0.55); g.lineTo(xx - 8, ln.y + ln.h * 0.95); g.stroke(); } g.restore(); }
            if (x.fog) { g.save(); g.fillStyle = 'rgba(235,235,228,' + (0.55 * Math.sin(Math.PI * Math.min(1, k * 1.1))) + ')'; g.fillRect(ln.x + 2, ln.y, ln.w - 4, ln.h - 4); g.restore(); }
            x.hulls.forEach(h => {
              const p = K.clamp((k - h.d * 0.4) / 0.6, 0, 1), xx = ln.x + 10 + (ln.w - 20) * p;
              if (p <= 0) return;
              if (h.sink >= 0 && k > h.d * 0.4 + h.sink) {
                const z = Math.min(1, (k - h.d * 0.4 - h.sink) * 4), sx = ln.x + 10 + (ln.w - 20) * K.clamp(h.sink / 0.6, 0, 1);
                g.save(); g.globalAlpha = 1 - z; g.translate(sx, h.y + z * 6); g.rotate(z * 0.7); merchant(g, 0, 0, 16); g.restore();
                g.strokeStyle = 'rgba(44,32,22,' + (0.5 * (1 - z)) + ')'; g.lineWidth = 1; g.beginPath(); g.ellipse(sx, h.y + 4, 6 + z * 14, 2 + z * 4, 0, 0, 7); g.stroke();
                return;
              }
              if (h.fog && p > 0.4) { g.save(); g.globalAlpha = Math.max(0, 1 - (p - 0.4) * 4); merchant(g, xx, h.y, 16); g.restore(); return; }
              if (p >= 1) return;
              merchant(g, xx, h.y, 16);
            });
            if (x.cut) { g.save(); g.fillStyle = 'rgba(30,20,10,.55)'; g.font = 'italic 600 14px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('no report', ln.x + ln.w / 2, ln.y + ln.h / 2); g.restore(); }
          });
        }
      };
      anim.done = done; L.start();
    }
    function merchant(g, x, y, w) { g.fillStyle = '#3d2c1b'; shipGlyph(g, 'sloop', x, y, w, '#3d2c1b'); }
    function frame(dt) {
      let more = false;
      if (anim) { if (anim.step(dt)) more = true; else { const a = anim; anim = null; if (a.done) a.done(); } }
      if (shake) { shake.t -= dt; if (shake.t <= 0) shake = null; else more = true; }
      if (drag) more = true;
      draw();
      if (!more && !anim) L.stop();
    }
    F.onTheme(() => { cache = null; draw(); });

    // ---------------------------------------------------------------------
    // the readouts and the bar
    // ---------------------------------------------------------------------
    function bar(mode) {
      const b = mode === 'puz' ? [['sheet', 'grid', 'Sheet'], ['hint', 'hint', 'Hint'], ['list', 'list', 'Exercises'], ['answer', 'check', 'Answer', 'go']]
        : [['gazette', 'file', 'Gazette'], ['sheet', 'grid', 'Sheet']].concat(M && M.sc.f.letters ? [['letters', 'book', 'Letters']] : []).concat([['seal', 'check', 'Seal', 'go']]);
      barEl.innerHTML = b.map(x => `<button class="ck-tool${x[3] ? ' ' + x[3] : ''}" data-act="${x[0]}" type="button">${K.icon(x[1])}${x[2]}${x[0] === 'letters' ? '<sup hidden></sup>' : ''}</button>`).join('');
    }
    function hud() {
      if (!M) return;
      const puz = M.meta.kind === 'puz' || M.meta.kind === 'day';
      if (puz) {
        if (!M.pz) return;
        F.q('[data-k="what"]').textContent = M.meta.kind === 'day' ? 'Daily' : 'Exercise';
        F.q('[data-v="week"]').textContent = M.meta.kind === 'day' ? new Date(M.meta.day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : M.meta.n + ' / ' + G.PUZZLES;
        F.q('[data-k="net"]').textContent = 'Hints'; F.q('[data-v="net"]').textContent = M.hints || 'none';
        F.q('[data-k="goal"]').textContent = 'Found';
        F.q('[data-v="goal"]').textContent = M.done ? '★'.repeat(M.done) : 'not yet';
        return;
      }
      const st = M.st, sc = M.sc, a = me(), l = st.ledger[a];
      F.q('[data-k="what"]').textContent = M.meta.kind === 'camp' ? engOf(M.meta.key).title : 'Free game';
      F.q('[data-v="week"]').textContent = 'Week ' + Math.min(st.w + 1, sc.weeks) + ' of ' + sc.weeks;
      F.q('[data-k="net"]').textContent = 'Ledger'; F.q('[data-v="net"]').textContent = money(l.net);
      const g0 = (sc.goals || [])[0], ok = g0 ? G.goalMet(sc, st, g0, M.reports) : false;
      F.q('[data-k="goal"]').textContent = 'Goal' + (ok ? ' ✓' : '');
      F.q('[data-v="goal"]').textContent = g0 ? shortGoal(g0) : '';
      const seal = F.q('[data-act="seal"]'); if (seal) { seal.disabled = busy || st.w >= sc.weeks || !M.draft; seal.classList.toggle('mq-ready', !!M.draft && placed()); }
      const sup = F.q('[data-act="letters"] sup'); if (sup) { const n = M.letters.filter(x => !x.read).length; sup.hidden = !n; sup.textContent = n; }
    }
    const money = v => (v >= 0 ? '+' : '−') + K.num(Math.abs(Math.round(v * 2) / 2), 1).replace(/\.0$/, '');
    const engOf = id => S.eng.find(e => e.id === id);
    function shortGoal(g) { return { lead: 'Finish ahead', net: g.x + ' crowns', guard: 'Guard ' + (M.sc.lanes[g.L] || {}).name, prizes: g.x + ' prizes', salvage: g.x + ' wrecks', keep: 'Lose no ship', clean: 'No neutrals', reckon: 'Report week ' + (g.w + 1), ghost: 'Find the lie' }[g.k] || ''; }
    function fleetWords(c, line) { const out = []; if (c.sloop) out.push(K.plural(c.sloop, 'sloop')); if (c.frigate) out.push(K.plural(c.frigate, 'frigate')); if (c.tender) out.push(K.plural(c.tender, 'tender')); if (line) out.push('a ship of the line'); return out.join(', '); }
    function showBoard() {
      const puz = M.meta.kind === 'puz' || M.meta.kind === 'day';
      C.el.hidden = puz; puzEl.hidden = !puz; F.root.classList.toggle('mq-puzzling', puz);
      bar(puz ? 'puz' : 'table'); F.panel.querySelector('.cade-panel-title') && 0;
      if (!puz) layout(); hud();
    }
    F.acts({
      seal, gazette: () => gazette(), sheet: () => deduce(), letters: () => letters(), goals: () => goals(),
      hint: () => puzzleHint(), list: () => exercises(), answer: () => answerPuzzle()
    });
    function goals() {
      if (!M) return;
      if (M.meta.kind === 'puz' || M.meta.kind === 'day') { F.help(); return; }
      const sc = M.sc, rows = (sc.goals || []).map((g, i) => { const ok = G.goalMet(sc, M.st, g, M.reports); return `<div class="ck-row"><span class="mq-tick${ok ? ' on' : ''}">${ok ? K.icon('check') : i + 1}</span><span class="main"><span>${K.esc(G.goalText(sc, g))}</span><span class="sub">${i ? 'for a star' : 'to win'}${ok && g.k !== 'reckon' && g.k !== 'ghost' ? ' · so far, yes' : ''}</span></span></div>`; }).join('');
      const l = M.st.ledger[me()], rv = G.rivalNet(sc, M.st, me());
      const rivals = sc.adm.map((a, i) => (i === me() ? '' : `<div class="ck-row">${faceHTML(a.id)}<span class="main"><span>${K.esc(cap(a.name))}</span><span class="sub">${K.esc(fleetWords(G.countsOf(M.st.fleets[i]), fleetHas(i, 'line')))}</span></span></div>`)).join('');
      F.sheet({ title: M.meta.kind === 'camp' ? engOf(M.meta.key).title : 'Free game', html: `<div class="ck-list">${rows}</div><div class="ck-stats mq-led"><div class="ck-stat"><span class="ck-k">Your ledger</span><b class="ck-v">${money(l.net)}</b></div><div class="ck-stat"><span class="ck-k">Prizes</span><b class="ck-v">${K.num(M.st.stats[me()].took, 1).replace(/\.0$/, '')}</b></div><div class="ck-stat"><span class="ck-k">Hulls lost</span><b class="ck-v">${K.num(M.st.stats[me()].lost, 1).replace(/\.0$/, '')}</b></div></div><div class="ck-list">${rivals}</div>` + (rv < 1e9 ? '' : ''), buttons: [{ label: 'Close', go: true }] });
      paintFaces();
    }

    // ---------------------------------------------------------------------
    // the Gazette, in letterpress
    // ---------------------------------------------------------------------
    function gazette(w, fresh) {
      if (!M || M.meta.kind === 'puz' || M.meta.kind === 'day') return;
      const st = M.st, sc = M.sc;
      if (w == null) w = st.w - 1;
      if (w < 0) { F.flash('The first paper comes out after the first week'); return; }
      const gz = st.gaz[w], nxw = sc.wx[w + 1], nm = L => sc.lanes[L].name, adj = a => (S.nations[sc.adm[a].nation] || {}).adj || sc.adm[a].name;
      const rows = gz.lanes.map((l, L) => `<tr><td>${K.esc(nm(L))}<i>${sc.lanes[L].trade}</i></td>${l.cut ? '<td colspan="2" class="mq-cut">No report</td>' : `<td>${K.num(l.lost * sc.lanes[L].t)} t${l.over ? `<i>${l.over} sail overdue</i>` : ''}</td><td>${l.brought ? K.num(l.brought * sc.lanes[L].t / 2) + ' t' : '—'}</td>`}</tr>`).join('');
      const notes = [];
      gz.lanes.forEach((l, L) => {
        if (l.gale) notes.push('A gale in the ' + nm(L) + ': every convoy there lost a hull to the sea, and no salvor put out.');
        if (l.came >= 0) notes.push('Of last week’s overdue in the ' + nm(L) + ', ' + (l.came === 0 ? 'none came in' : l.came === 1 ? 'one came in' : l.came + ' came in') + '.');
        if (l.cut) return;
        l.taken.forEach(t => notes.push('Taken in the ' + nm(L) + ': a' + (/^[AEIOU]/.test(adj(t.a)) ? 'n ' : ' ') + adj(t.a) + ' ' + G.TYPE[t.t].name.toLowerCase() + ', salvaging.'));
        if (l.neutral) notes.push(l.neutral === 1 ? 'A neutral brig was stopped in the ' + nm(L) + '.' : l.neutral + ' neutral brigs were stopped in the ' + nm(L) + '.');
      });
      gz.seen.forEach(s => { if (s.a !== me()) notes.push('The ' + adj(s.a) + ' ship of the line was sighted in the ' + nm(s.pos) + '.'); });
      if (nxw) nxw.forEach((x, L) => { if (x === G.GALE) notes.push('Glass falling over the ' + nm(L) + ': a gale is expected next week.'); if (x === G.FOG) notes.push('Fog expected in the ' + nm(L) + '.'); });
      const war = M.meta.kind === 'camp' ? S.wars.findIndex(x => x.eng.includes(M.meta.key)) : 0, news = S.news[Math.max(0, war)], item = news[K.rng(sc.seed + ':news:' + w).int(news.length)];
      const led = M.st.ledger[me()], before = w === M.st.w - 1 ? (M.inputs.length > 1 ? null : null) : null;
      const net = netOfWeek(w);
      const rates = gz.rates ? `<h4>The Exchange</h4><p class="mq-rates">${gz.lanes.map((l, L) => K.esc(nm(L)) + ' <b>' + l.rate + '%</b>').join(' · ')}</p>` : '';
      const html = `<div class="mq-gz">
        <div class="mq-gz-mast"><span>No. ${214 + w + (M.meta.idx || 0) * 7}</span><b>The Tidewater Gazette</b><span>One penny</span></div>
        <div class="mq-gz-date">Week ${w + 1} · ${K.esc(M.meta.kind === 'camp' ? engOf(M.meta.key).title : 'Printed at Hollin')}</div>
        <h4>Losses at Sea</h4>
        <table><tr><th>Lane</th><th>Lost</th><th>Brought in</th></tr>${rows}</table>
        ${notes.length ? '<div class="mq-gz-notes">' + notes.map(n => '<p>' + K.esc(n) + '</p>').join('') + '</div>' : ''}
        ${rates}
        <p class="mq-gz-news">${K.esc(item)}</p>
        <div class="mq-gz-slip"><span>Your treasury this week</span><b>${money(net)} crowns</b>${dmgWords()}</div>
      </div>`;
      F.sheet({ title: 'The Gazette', full: true, html, cls: 'mq-gz-sheet', buttons: (w > 0 ? [{ label: 'Earlier', icon: 'left', run: () => { gazette(w - 1); return true; } }] : []).concat([{ label: fresh ? 'To the table' : 'Close', go: true, run: () => { if (fresh) afterPaper(); } }]), closed: how => { if (fresh && !how) afterPaper(); } });
      if (fresh) F.play('card');
    }
    function netOfWeek(w) {
      const sc = M.sc; let st = G.setUp(sc), was = 0;
      // the change of the ledger in that week: replay up to it (cheap: a few weeks)
      for (let k = 0; k <= w && k < M.inputs.length; k++) { was = st.ledger[me()].net; const inp = M.inputs[k]; st = weekOf(sc, st, inp); }
      return st.ledger[me()].net - was;
    }
    function dmgWords() { const fl = myFleet(), d = fl.map((s, i) => (s.dmg && !s.gone ? shipName(i) : '')).filter(Boolean), t = fl.map((s, i) => (s.gone ? shipName(i) : '')).filter(Boolean); return (d.length ? '<span>Damaged: ' + K.esc(d.join(', ')) + '</span>' : '') + (t.length ? '<span>Taken: ' + K.esc(t.join(', ')) + '</span>' : ''); }
    let paperDone = 0;
    function afterPaper() {
      if (paperDone === M.st.w) return; paperDone = M.st.w;
      if (M.st.w >= M.sc.weeks) { finish(); return; }
      if (M.meta.kind === 'camp' && M.meta.key === 'e3' && M.st.w === 1) F.coach('The Sheet crosses out what the rival can’t have done', 'sheet');
      else if (M.st.w === 1) F.coach('Week 2: the paper is your only clue. Seal again', 'week2');
      F.later(() => { const un = M.letters.filter(x => !x.read && x.w === M.st.w); if (un.length && !F.busy) { F.flash(un.length > 1 ? un.length + ' letters on the desk' : 'A letter from ' + cap(M.sc.adm[un[0].a].name), 2000, 0.3); F.play('flip'); } }, 250);
    }

    // ---------------------------------------------------------------------
    // the deduction sheet
    // ---------------------------------------------------------------------
    const sheetMode = () => (P.sheet >= 0 ? P.sheet : P.diff === 0 ? 0 : P.diff === 1 ? 1 : 2);     // 0 crossed for you, 1 by hand with a check, 2 by hand
    function rivalsOf(a) { const sd = G.sidesOf(M.sc); return M.sc.adm.map((x, i) => i).filter(i => sd[i] !== sd[a]); }
    function reckonFor(w, r) {
      const k = w + ':' + r + ':' + me(); if (M.rk[k]) return M.rk[k];
      const sc = M.sc, st = M.st;
      let res;
      if (sc.adm.length === 2) res = G.reckonWeek(sc, st, w, me(), r);
      else res = loose(w, r);
      M.rk[k] = res; return res;
    }
    // Three or more fleets: lane by lane, a way of rival r stays if some ways of the others explain the paper with it
    function loose(w, r) {
      const sc = M.sc, st = M.st, h = st.hist[w], gz = st.gaz[w].lanes, nx = st.gaz[w + 1] ? st.gaz[w + 1].lanes : null, a = me(), sd = G.sidesOf(sc);
      const others = sc.adm.map((x, i) => i).filter(i => i !== a && i !== r), cells = [{}, {}, {}], caps = [{}, {}, {}], bad = [];
      const waysOf = (i, L) => { const f = G.fleetAt(sc, st, w, i), lw = G.lineWay(sc, st, w, i), seen = new Map(); G.laneWays(G.countsOf(f), lw, L).forEach(x => { const key = x.E + ',' + x.R + ',' + x.C + ',' + x.sS + ',' + x.tS; if (!seen.has(key)) seen.set(key, x); }); return [...seen.values()]; };
      for (let L = 0; L < 3; L++) {
        const g = gz[L], ln = sc.lanes[L], gale = (sc.wx[w] || [])[L] === G.GALE, mine = h.P[a][L];
        const rw = waysOf(r, L), ow = others.map(i => waysOf(i, L));
        const total = ow.reduce((s, x) => s * x.length, 1);
        if (total * rw.length > 120000) { rw.forEach(x => { cells[L][x.E + ',' + x.R] = true; caps[L][x.C] = true; }); continue; }
        let any = false;
        rw.forEach(x => {
          const key = x.E + ',' + x.R;
          let ok = false;
          const rec = (k, picks) => {
            if (ok) return;
            if (k === others.length) {
              const Ps = sc.adm.map((q, i) => (i === a ? { E: mine.E, R: mine.R, C: mine.C, ff: false } : i === r ? { E: x.E, R: x.R, C: x.C, ff: false } : { E: picks[others.indexOf(i)].E, R: picks[others.indexOf(i)].R, C: picks[others.indexOf(i)].C, ff: false }));
              const o = G.fight(Ps, ln, gale, sd);
              if (st.gaz[w].rates && g.rate !== 2 + (o.Rt >> 1)) return;
              if (!g.cut) {
                const lost = o.wrecks, late = nx && nx[L].came >= 0 ? nx[L].came : -1;
                if (g.over ? (late >= 0 ? lost !== g.lost + g.over - late : lost < g.lost || lost > g.lost + g.over) : lost !== g.lost) return;
                if (o.salv.reduce((s, v) => s + v, 0) !== g.brought || o.neutral !== g.neutral) return;
                for (let i = 0; i < Ps.length; i++) if (g.taken.some(t => t.a === i) !== o.taken[i]) return;
                const tk = g.taken.filter(t => t.a === r); if (o.taken[r] && (tk.filter(t => t.t === 'sloop').length !== x.sS || tk.filter(t => t.t === 'tender').length !== x.tS)) return;
              }
              ok = true; return;
            }
            for (const y of ow[k]) { rec(k + 1, picks.concat([y])); if (ok) return; }
          };
          rec(0, []);
          if (ok) { cells[L][key] = true; caps[L][x.C] = true; any = true; }
        });
        if (!any) bad.push(L);
      }
      return { cells, caps, answers: [], ways: [], bad, loose: true };
    }
    let deduceAt = null;
    function deduce(wk, rv, lane) {
      if (!M) return;
      if (M.meta.kind === 'puz' || M.meta.kind === 'day') { if (M.pz) puzzleSheet(lane || 0); return; }
      const st = M.st, sc = M.sc;
      if (!st.hist.length) { F.flash('The sheet fills with the first paper'); return; }
      if (!sc.f.sheet && M.meta.kind === 'camp') { F.flash('The sheet comes with the third engagement'); return; }
      const w = K.clamp(wk == null ? (deduceAt ? deduceAt.w : st.w - 1) : wk, 0, st.w - 1), rs = rivalsOf(me()), r = rv == null ? (deduceAt && rs.includes(deduceAt.r) ? deduceAt.r : rs[0]) : rv, Lsel = lane == null ? (deduceAt ? deduceAt.L : 0) : lane;
      deduceAt = { w, r, L: Lsel };
      const res = reckonFor(w, r), mode = sheetMode(), fleetThen = G.fleetAt(sc, st, w, r), counts = G.countsOf(fleetThen), line = fleetThen.some(s => s.t === 'line');
      const pmax = counts.sloop + 2 * counts.frigate + (line ? 4 : 0), cmax = counts.sloop + 2 * counts.tender, lw = G.lineWay(sc, st, w, r);
      const notes = (((M.notes[w] = M.notes[w] || {})[r] = M.notes[w][r] || {})[Lsel] = M.notes[w][r][Lsel] || {});
      const truth = st.hist[w].P[r][Lsel];
      const cols = Math.min(pmax, 12);
      let grid = '<div class="mq-grid" style="--n:' + (cols + 2) + '"><span class="mq-ax">R\\E</span>';
      for (let e = 0; e <= cols; e++) grid += '<span class="mq-ax">' + e + '</span>';
      for (let rr = 0; rr <= cols; rr++) {
        grid += '<span class="mq-ax">' + rr + '</span>';
        for (let e = 0; e <= cols; e++) {
          const key = e + ',' + rr, never = e + rr > pmax, can = !!res.cells[Lsel][key], auto = mode === 0 && !can, hand = !!notes[key];
          grid += never ? '<span class="mq-void"></span>' : `<button type="button" class="mq-cell${auto ? ' x' : ''}${hand ? ' h' : ''}" data-c="${key}" aria-label="Escort ${e}, raid ${rr}${auto || hand ? ', crossed out' : ''}"></button>`;
        }
      }
      grid += '</div>';
      let capRow = '<div class="mq-caps"><span class="ck-k">Salvage</span>';
      for (let c = 0; c <= cmax; c++) { const can = !!res.caps[Lsel][c], auto = mode === 0 && !can, hand = !!notes['c' + c]; capRow += `<button type="button" class="mq-cell${auto ? ' x' : ''}${hand ? ' h' : ''}" data-c="c${c}" aria-label="Salvage ${c}">${c}</button>`; }
      capRow += '</div>';
      const left = Object.keys(res.cells[Lsel]).length, badLane = res.bad.includes(Lsel);
      const info = [K.esc(sc.adm[r].name) + ': ' + K.esc(fleetWords(counts, line))];
      if (line) info.push(lw === Lsel ? 'Their ship of the line acted here' : lw < 0 ? 'Their ship of the line was under way, or elsewhere' : 'Their ship of the line acted in the ' + K.esc(sc.lanes[lw].name));
      const mine = st.hist[w].P[me()][Lsel];
      info.push('You sent: escort ' + mine.E + ', raid ' + mine.R + ', salvage ' + mine.C);
      const g = st.gaz[w].lanes[Lsel];
      info.push('The paper: ' + (g.cut ? 'no report' : g.lost * sc.lanes[Lsel].t + ' t lost' + (g.over ? ' (+' + g.over + ' overdue)' : '') + ', ' + g.brought * sc.lanes[Lsel].t / 2 + ' t in') + (st.gaz[w].rates ? ', rate ' + g.rate + '%' : ''));
      const reckonGoal = (sc.goals || []).find(x => x.k === 'reckon' && x.w === w && !M.reports[w]), ghostGoal = (sc.goals || []).find(x => x.k === 'ghost') && !Object.keys(M.reports).some(k => k[0] === 'g' && M.reports[k].ok);
      const html = `<div class="mq-sh-top"><button class="ck-b sq sm" data-go="-1" type="button" aria-label="Earlier week"${w ? '' : ' disabled'}>${K.icon('left')}</button><b>Week ${w + 1}</b><button class="ck-b sq sm" data-go="1" type="button" aria-label="Later week"${w < st.w - 1 ? '' : ' disabled'}>${K.icon('right')}</button>
        ${rs.length > 1 ? '<span class="ck-chips mq-rv">' + rs.map(i => `<button type="button" class="ck-chip${i === r ? ' on' : ''}" data-r="${i}">${K.esc(sc.adm[i].short || sc.adm[i].name)}</button>`).join('') + '</span>' : ''}</div>
        <div class="ck-seg tabs mq-tabs" role="tablist">${sc.lanes.map((ln, L) => `<button type="button" role="tab" aria-checked="${L === Lsel}" data-l="${L}"><span>${K.esc(ln.name)}</span></button>`).join('')}</div>
        <p class="mq-sh-info">${info.join('<br>')}</p>
        ${grid}${sc.f.salvage ? capRow : ''}
        <p class="mq-sh-left">${badLane && mode === 0 ? '<b>Nothing fits.</b> No way their ships could stand explains this lane.' : mode === 0 ? (left === 1 ? 'One way left: ' + Object.keys(res.cells[Lsel])[0].replace(',', ' escort, ') + ' raid.' : left + ' ways left in this lane' + (res.loose ? ', reckoned lane by lane' : '')) : 'Tap a square to cross it out. Rows: their raiders. Columns: their escorts.'}</p>`;
      const buttons = [];
      if (mode === 1) buttons.push({ label: 'Check', icon: 'eye', run: s => { checkSheet(s, res, notes, pmax, cmax); return false; } });
      if (ghostGoal) buttons.push({ label: 'Nothing fits', icon: 'flag', run: () => { ghostReport(w, Lsel, res); return true; } });
      if (reckonGoal) buttons.push({ label: 'Report', icon: 'file', go: true, run: () => { report(w, r); return true; } });
      if (!buttons.some(b => b.go)) buttons.push({ label: 'Close', go: true });
      const s = F.sheet({ title: 'The Sheet', full: true, html, cls: 'mq-sheet', buttons });
      s.body.addEventListener('click', e => {
        const go = e.target.closest('[data-go]'), rb = e.target.closest('[data-r]'), lb = e.target.closest('[data-l]'), cb = e.target.closest('[data-c]');
        if (go && !go.disabled) { s.close(); deduce(w + +go.dataset.go, r, Lsel); return; }
        if (rb) { s.close(); deduce(w, +rb.dataset.r, Lsel); return; }
        if (lb) { s.close(); deduce(w, r, +lb.dataset.l); return; }
        if (cb && mode > 0) { const k = cb.dataset.c; if (notes[k]) delete notes[k]; else notes[k] = 1; cb.classList.toggle('h', !!notes[k]); F.play('tap'); save(); }
      });
      void truth;
    }
    function checkSheet(s, res, notes, pmax, cmax) {
      let wrong = 0, more = 0;
      s.qa('[data-c]').forEach(b => {
        const k = b.dataset.c, can = k[0] === 'c' ? !!res.caps[deduceAt.L][+k.slice(1)] : !!res.cells[deduceAt.L][k];
        b.classList.remove('bad');
        if (notes[k] && can) { wrong++; b.classList.add('bad'); }
        if (!notes[k] && !can) more++;
      });
      F.flash(wrong ? K.plural(wrong, 'cross') + ' wrong, in red' : more ? K.plural(more, 'more square') + ' can go' : 'Your sheet is right', 2200, 0.25);
      F.play(wrong ? 'bad' : 'tap');
    }
    function report(w, r) {
      const sc = M.sc, truth = M.st.hist[w].P[r], vals = sc.lanes.map(() => ({ E: 0, R: 0, C: 0 }));
      const body = K.el('div', { class: 'mq-report' });
      sc.lanes.forEach((ln, L) => {
        const row = K.el('div', { class: 'mq-rep-lane' }, [K.el('b', {}, ln.name)]);
        [['E', 'Escort'], ['R', 'Raid'], ['C', 'Salvage']].forEach(([k, label]) => { if (k === 'C' && !sc.f.salvage) return; row.append(K.el('label', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), K.stepper({ value: 0, min: 0, max: 16, onChange: v => { vals[L][k] = v; } })])); });
        body.append(row);
      });
      F.sheet({ title: 'Report week ' + (w + 1), node: body, buttons: [{ label: 'Cancel' }, { label: 'Send to the Admiralty', go: true, run: () => {
        const ok = truth.every((t, L) => t.E === vals[L].E && t.R === vals[L].R && (!sc.f.salvage || t.C === vals[L].C));
        M.reports[w] = { ok }; save(); hud();
        if (ok) { F.play('star'); F.flash('Exactly right. Rusk is impressed, and hides it'); } else { F.play('bad'); F.flash('Not quite: ' + truth.map((t, L) => sc.lanes[L].name + ' ' + t.E + '/' + t.R).join(' · '), 3600); }
      } }] });
    }
    function ghostReport(w, L, res) {
      const sc = M.sc, ok = !!sc.ghost && sc.ghost.L === L && sc.ghost.w.indexOf(w) >= 0;
      M.reports['g' + w + ':' + L] = { ok }; save(); hud();
      if (ok) { F.play('star'); F.flash('Week ' + (w + 1) + ', ' + sc.lanes[L].name + ': a hull nobody sank', 3000); }
      else { F.play('bad'); F.snack(res.bad.includes(L) ? 'That one is odd, but not the figure the Admiralty means' : 'Something fits there, look again'); }
    }

    // ---------------------------------------------------------------------
    // letters and the spy
    // ---------------------------------------------------------------------
    function letters() {
      if (!M) return;
      const list = M.letters.slice().reverse();
      if (!list.length) { F.flash('No letters yet'); return; }
      const html = list.map(l => { const a = M.sc.adm[l.a], A = S.admirals[a.id] || {}, text = (A.letters || ['The {lane}.'])[K.rng(M.sc.seed + ':lt:' + l.w + ':' + l.a).int((A.letters || [1]).length)].replace('{lane}', M.sc.lanes[l.lane].name); return `<div class="mq-letter${l.read ? '' : ' new'}">${faceHTML(a.id)}<div><span class="ck-k">Week ${l.w + 1} · ${K.esc(cap(a.name))}</span><p>${md(text)}</p></div></div>`; }).join('')
        + (M.spy && Object.keys(M.spy).length ? Object.keys(M.spy).map(k => `<div class="mq-letter">${faceHTML('dabney')}<div><span class="ck-k">Week ${+k + 1} · Fenn Dabney</span><p>${K.esc(spyText(M.spy[k]))}</p></div></div>`).join('') : '');
      M.letters.forEach(l => { l.read = 1; }); save(); hud();
      F.sheet({ title: 'Letters', html: '<div class="mq-letters">' + html + '</div>', buttons: [{ label: 'Close', go: true }] });
      paintFaces(); F.play('flip');
    }
    function spyText(s) { return 'The ' + (S.nations[M.sc.adm[s.a].nation] || {}).adj + ' raiders mean to hit hardest in the ' + M.sc.lanes[s.lane].name + '. Two times in three I’m right.'; }
    function spy() {
      const w = M.st.w;
      if (M.spy[w]) { letters(); return; }
      const rs = rivalsOf(me()), r = rs[0];
      F.confirm({ title: 'Fenn Dabney', text: 'A whisper about ' + M.sc.adm[r].name + '’s raiders this week, for ' + G.COST.spy + ' crowns?', ok: 'Pay' }).then(yes => {
        if (!yes) return;
        planAll(); const s = G.spyOf(M.sc, M.st, r, M.plans[r]); M.spy[w] = { a: r, lane: s.lane }; M.draft.x.spy = 1; save(); F.play('coin');
        F.sheet({ title: 'Fenn Dabney', html: `<div class="mq-letter">${faceHTML('dabney')}<div><p>${K.esc(spyText(M.spy[w]))}</p></div></div>`, buttons: [{ label: 'Thank you', go: true }] }); paintFaces();
      });
    }

    // ---------------------------------------------------------------------
    // the end of a match
    // ---------------------------------------------------------------------
    function finish(again) {
      const sc = M.sc, st = M.st, a = me(), met = (sc.goals || []).map(g => G.goalMet(sc, st, g, M.reports)), won = !!met[0];
      const stars = won ? 1 + (met[1] ? 1 : 0) + (met[2] ? 1 : 0) : 0, net = st.ledger[a].net;
      if (M.meta.kind === 'free') {
        const order = sc.adm.map((x, i) => i).sort((x, y) => st.ledger[y].net - st.ledger[x].net);
        const rows = order.map((i, k) => `<div class="ck-row">${faceHTML(sc.adm[i].human ? 'you' : sc.adm[i].id)}<span class="main"><span>${k + 1}. ${K.esc(sc.adm[i].name)}</span><span class="sub">${K.esc((S.admirals[sc.adm[i].id] || {}).said || 'At the table')}</span></span><b>${money(st.ledger[i].net)}</b></div>`).join('');
        if (!again) F.play(order[0] === a ? 'win' : 'lose');
        F.result({ title: sc.adm[order[0]].name + (sc.adm[order[0]].human && humans().length === 1 ? ' win' : ' wins'), html: '<div class="ck-list mq-rank">' + rows + '</div>', party: !again && sc.adm[order[0]].human, buttons: [{ label: 'New game', icon: 'users', run: () => { freeSetup(); return true; } }, { label: 'Again', go: true, icon: 'restart', run: () => { start(Object.assign({}, M.meta, { seed: 'marque-free:' + K.uid() })); } }] });
        paintFaces(); M.over = 1; save(); return;
      }
      const e = engOf(M.meta.key), idx = S.eng.indexOf(e);
      if (!M.over) {
        M.over = 1;
        if (won) {
          const firstTime = !D.state.st[e.id];
          D.state.st[e.id] = Math.max(D.state.st[e.id] || 0, stars);
          D.state.best[e.id] = Math.max(D.state.best[e.id] == null ? -1e9 : D.state.best[e.id], net);
          if (idx + 1 > D.state.at) D.state.at = idx + 1;
          if (firstTime) { D.state.gold += Math.max(0, Math.round(net / 4)) + stars * 3; st.prizes[a].forEach(t => { if (D.state.fleet.length < 6) D.state.fleet.push(t); }); }
          D.state.won++;
        } else D.state.lost++;
        D.save(); save();
        if (!again) F.play(won ? 'win' : 'lose');
      }
      const rows = (sc.goals || []).map((g, i) => `<div class="ck-row"><span class="mq-tick${met[i] ? ' on' : ''}">${met[i] ? K.icon('check') : K.icon('x')}</span><span class="main"><span>${K.esc(G.goalText(sc, g))}</span></span></div>`).join('');
      const html = `<div class="ck-list mq-goals">${rows}</div><div class="ck-stats mq-led"><div class="ck-stat"><span class="ck-k">Your ledger</span><b class="ck-v">${money(net)}</b></div><div class="ck-stat"><span class="ck-k">Theirs</span><b class="ck-v">${money(G.rivalNet(sc, st, a))}</b></div></div>`;
      const next = S.eng[idx + 1];
      F.result({ title: won ? e.title + ': won' : e.title + ': lost', stars: won ? stars : null, html, party: won && !again, stay: true,
        buttons: won ? [{ label: 'Again', icon: 'restart', run: () => { againFresh(); return true; } }, { label: next ? 'Continue' : 'The end', go: true, icon: 'next', run: () => { story(e.id + 'w', () => goOn(idx + 1)); return true; } }]
          : [{ label: 'Campaign', icon: 'compass', run: () => { campaign(); return true; } }, { label: 'Try again', go: true, icon: 'restart', run: () => { story(e.id + 'l', () => againFresh()); return true; } }] });
    }
    function againFresh() { const m = Object.assign({}, M.meta, { tries: (M.meta.tries || 0) + 1, extra: D.state.fleet.slice(), diff: P.diff - 1 }); start(m); }
    function again() { F.confirm({ title: 'Start again?', text: 'This engagement begins again from the first week.', ok: 'Start again' }).then(y => { if (y) againFresh(); }); }
    function goOn(i) {
      if (i >= S.eng.length) { campaign(); return; }
      const e = S.eng[i], war = S.wars.find(w => w.eng[0] === e.id);
      telling = true; start({ kind: 'camp', key: e.id, idx: i, tries: 0, extra: D.state.fleet.slice(), diff: P.diff - 1 }); telling = false;
      const tell = () => story(e.id, () => coachFor());
      if (war) story(war.intro, tell); else tell();
    }
    let telling = false;
    function coachFor() {
      if (!M || M.meta.kind !== 'camp' || !M.draft || F.busy || telling) return;
      const k = M.meta.key, w = M.st.w;
      if (k === 'e1' && w === 0) { if (!M.draft.o.some(c => c != null)) F.coach(sel ? 'Now tap a box: escort, raid or salvage' : 'Drag a ship into a box, or tap it and then the box', 'place'); else if (placed()) F.coach('All ordered. Seal the orders', 'seal'); }
      if (k === 'e2' && w === 0) F.coach('The tender salvages: send it where hulls will sink', 'tender');
      if (k === 'e5' && w === 0) F.coach('Drag the letter onto a lane: prizes there pay double', 'letter');
      if (k === 'e9' && M.st.fleets[me()].some(s => s.dmg)) F.coach('A damaged ship fights one gun weaker: drag it to the Yard', 'yard');
      if (k === 'e10' && w === 0) F.coach('Their ship of the line: the iron mark where it was sighted', 'line');
      if (k === 'e25' && w === 0) F.coach('The bribe on a lane: the paper prints no report there', 'bribe');
      if (k === 'e26' && w === 0) F.coach('False colors: their escort there counts half against you', 'flag');
      if (k === 'e33' && w === 0) F.coach('Tap the spy for a whisper, right two times in three', 'spy');
    }

    // ---------------------------------------------------------------------
    // the story
    // ---------------------------------------------------------------------
    const cap = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
    const md = t => K.esc(t).replace(/\*([^*]+)\*/g, '<i>$1</i>');
    function story(id, done) {
      const lines = S.scenes[id];
      if (!lines) { if (done) done(); return; }
      D.state.read[id] = 1; D.save();
      let i = 0, s = null;
      const box = K.el('div', { class: 'mq-story' });
      const finish2 = () => { if (s) s.close(); if (done) done(); };
      const show = () => {
        const x = lines[i];
        if (!x) { finish2(); return; }
        if (x.end) { D.state.ends[x.end] = 1; D.save(); const en = S.endings[x.end]; box.innerHTML = `<div class="mq-end"><span class="ck-k">An ending</span><b>${K.esc(en.name)}</b><p>${K.esc(en.text)}</p><p class="ck-dim">${Object.keys(D.state.ends).length} of ${Object.keys(S.endings).length} endings found</p></div><div class="ck-btns"><button class="ck-b go" type="button" data-a="next">Close</button></div>`; F.confetti(); F.play('win'); return; }
        if (x.ask) {
          const opts = x.ask.filter(o => !o.need || (o.need[0] === '!' ? !D.state.flags[o.need.slice(1)] : D.state.flags[o.need]));
          box.innerHTML = '<p class="mq-ask">What do you do?</p><div class="mq-opts">' + opts.map((o, k) => `<button class="ck-b${k === opts.length - 1 ? '' : ' soft'}" type="button" data-o="${x.ask.indexOf(o)}">${K.esc(o.t)}</button>`).join('') + '</div>';
          return;
        }
        const who = S.people[x[0]] || { name: x[0] }, A = S.admirals[x[0]];
        box.innerHTML = `<div class="mq-line${x[0] === '' ? ' narr' : ''}${x[0] === 'paper' ? ' paper' : ''}${x[0] === 'you' ? ' you' : ''}">${x[0] && x[0] !== 'paper' && x[0] !== '' ? faceHTML(x[0]) : ''}<div><span class="ck-k">${K.esc(cap(A ? A.name : who.name))}</span><p>${md(x[1])}</p></div></div><div class="ck-btns"><button class="ck-b bare" type="button" data-a="skip">Skip</button><button class="ck-b go" type="button" data-a="next">${i < lines.length - 1 ? 'Next' : 'Go on'}</button></div>`;
        paintFaces(box);
      };
      box.addEventListener('click', e => {
        const a = e.target.closest('[data-a]'), o = e.target.closest('[data-o]');
        if (o) { const opt = lines[i].ask[+o.dataset.o]; if (opt.set) { D.state.flags[opt.set] = 1; D.save(); } F.play('pick'); s.close(); story(opt.go, done); return; }
        if (!a) return;
        if (a.dataset.a === 'skip') { const k = lines.findIndex((y, j) => j >= i && (y.ask || y.end)); if (k >= 0) { i = k; show(); return; } finish2(); return; }
        i++; F.play('flip', { loud: 0.6 }); show();
      });
      s = F.sheet({ title: sceneTitle(id), node: box, stay: true, cls: 'mq-story-sheet', mid: false });
      show();
    }
    function sceneTitle(id) { const w = S.wars.find(x => x.intro === id); if (w) return w.name; const e = engOf(id.replace(/[wltnbdhy]$/, '')) || engOf(id); if (/^end_/.test(id)) return 'The Last Edition'; return e ? e.title : ''; }

    // ---- faces, engraved: drawn into canvases after the HTML is in
    function faceHTML(who) { return `<canvas class="mq-face" data-who="${K.esc(who)}" width="60" height="72" aria-hidden="true"></canvas>`; }
    function paintFaces(root) { (root || F.root).querySelectorAll('canvas.mq-face:not([data-done])').forEach(c => { c.dataset.done = 1; const k = Math.min(3, window.devicePixelRatio || 1); c.width = 60 * k; c.height = 72 * k; const g = c.getContext('2d'); g.scale(k, k); face(g, c.dataset.who, 60, 72); }); }
    F.on(F.root, 'transitionend animationend', () => paintFaces());
    function face(g, who, W, H) {
      const p = S.people[who] || S.admirals[who] || (who.indexOf('you') === 0 || who.indexOf('person') === 0 ? S.people.you : null), look = (p && p.look) || { face: 1, hat: 'none', hair: 1, coat: 1, age: 1 }, A = S.admirals[who];
      const col = A ? nationColor(A.nation) : who === 'rusk' || who === 'you' ? nationColor('hollin') : '#6f5a3c', ink = '#2a1d12', r = K.rng('face:' + who);
      g.save(); g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, 0, 0, 7); g.clip();
      g.fillStyle = '#eadbb6'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(42,29,18,.16)'; g.lineWidth = 0.7; for (let k = -H; k < W + H; k += 4) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k - H, H); g.stroke(); }
      const cx = W / 2, fy = H * 0.42, fw = W * (0.2 + (2 - look.face) * 0.02), fh = H * (0.2 + look.face * 0.025);
      // coat
      g.fillStyle = col; g.beginPath(); g.moveTo(cx - W * 0.48, H); g.quadraticCurveTo(cx - W * 0.42, H * 0.7, cx - W * 0.16, H * 0.66); g.lineTo(cx + W * 0.16, H * 0.66); g.quadraticCurveTo(cx + W * 0.42, H * 0.7, cx + W * 0.48, H); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.8; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(cx - W * 0.44 + k * 3, H); g.lineTo(cx - W * 0.3 + k * 2, H * 0.72); g.stroke(); }
      if (look.coat >= 2) { g.fillStyle = '#d9b25c'; g.fillRect(cx - W * 0.4, H * 0.71, W * 0.16, 3); g.fillRect(cx + W * 0.24, H * 0.71, W * 0.16, 3); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx - W * 0.4 + k * 3, H * 0.74); g.lineTo(cx - W * 0.41 + k * 3, H * 0.8); g.moveTo(cx + W * 0.26 + k * 3, H * 0.74); g.lineTo(cx + W * 0.25 + k * 3, H * 0.8); g.strokeStyle = '#d9b25c'; g.stroke(); } }
      if (look.coat === 3) { g.fillStyle = '#e9e1cc'; g.beginPath(); g.moveTo(cx - 6, H * 0.66); g.lineTo(cx, H * 0.84); g.lineTo(cx + 6, H * 0.66); g.fill(); }
      if (look.apron) { g.fillStyle = '#cbbd9a'; g.fillRect(cx - W * 0.2, H * 0.74, W * 0.4, H * 0.3); }
      g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(cx - 7, H * 0.65); g.lineTo(cx, H * 0.74); g.lineTo(cx + 7, H * 0.65); g.fill();
      // neck, head (a hood falls behind it)
      if (look.hat === 'hood') { g.fillStyle = '#4a3b2c'; g.beginPath(); g.moveTo(cx - W * 0.4, H * 0.75); g.quadraticCurveTo(cx - fw * 1.6, fy - fh * 1.5, cx, fy - fh * 1.35); g.quadraticCurveTo(cx + fw * 1.6, fy - fh * 1.5, cx + W * 0.4, H * 0.75); g.fill(); }
      g.fillStyle = '#e4c9a0'; g.fillRect(cx - 5, fy + fh * 0.7, 10, H * 0.66 - fy - fh * 0.7 + 1);
      g.beginPath(); g.ellipse(cx, fy, fw, fh, 0, 0, 7); g.fill();
      g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); g.ellipse(cx, fy, fw, fh, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(42,29,18,.3)'; g.lineWidth = 0.6; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(cx + fw * 0.35 + k, fy - fh * 0.5 + k * 3); g.lineTo(cx + fw * 0.85, fy - fh * 0.3 + k * 3); g.stroke(); }
      // hair
      const hairCol = look.age >= 2 ? '#b9b2a6' : ['#3a2a1a', '#6a4a2a', '#a27a3e', '#1f1812'][look.hair % 4];
      g.fillStyle = hairCol;
      if (look.hair === 0 && look.hat === 'none') { g.beginPath(); g.ellipse(cx, fy - fh * 0.75, fw * 0.8, fh * 0.28, 0, Math.PI, 0); g.fill(); }
      else { g.beginPath(); g.ellipse(cx, fy - fh * 0.45, fw * 1.04, fh * 0.62, 0, Math.PI, 0); g.fill(); if (look.hair >= 2) { g.fillRect(cx - fw * 1.06, fy - fh * 0.45, fw * 0.22, fh * (look.hair === 3 ? 1.5 : 0.9)); g.fillRect(cx + fw * 0.84, fy - fh * 0.45, fw * 0.22, fh * (look.hair === 3 ? 1.5 : 0.9)); } }
      // face: eyes, brows, nose, mouth
      g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 1;
      const ey = fy - fh * 0.08;
      if (look.patch) { g.fillRect(cx - fw * 0.55, ey - 2.5, 6, 5); g.beginPath(); g.moveTo(cx - fw, ey - fh * 0.5); g.lineTo(cx + fw, ey + 2); g.stroke(); } else { g.beginPath(); g.arc(cx - fw * 0.4, ey, 1.4, 0, 7); g.fill(); }
      g.beginPath(); g.arc(cx + fw * 0.4, ey, 1.4, 0, 7); g.fill();
      g.beginPath(); g.moveTo(cx - fw * 0.62, ey - 4); g.lineTo(cx - fw * 0.2, ey - 4.6); g.moveTo(cx + fw * 0.2, ey - 4.6); g.lineTo(cx + fw * 0.62, ey - 4); g.stroke();
      g.beginPath(); g.moveTo(cx + 1, ey + 1); g.lineTo(cx + 3 + look.face, ey + fh * 0.38); g.lineTo(cx, ey + fh * 0.42); g.stroke();
      g.beginPath(); g.moveTo(cx - fw * 0.32, fy + fh * 0.52); g.quadraticCurveTo(cx, fy + fh * (0.58 + (r() - 0.5) * 0.12), cx + fw * 0.32, fy + fh * 0.52); g.stroke();
      if (look.age >= 2) { g.strokeStyle = 'rgba(42,29,18,.45)'; g.beginPath(); g.moveTo(cx - fw * 0.75, ey + 3); g.lineTo(cx - fw * 0.55, ey + 6); g.moveTo(cx + fw * 0.55, ey + 6); g.lineTo(cx + fw * 0.75, ey + 3); g.stroke(); }
      if (look.glasses) { g.strokeStyle = ink; g.lineWidth = 0.9; g.beginPath(); g.arc(cx - fw * 0.4, ey, 3.6, 0, 7); g.moveTo(cx + fw * 0.4 + 3.6, ey); g.arc(cx + fw * 0.4, ey, 3.6, 0, 7); g.moveTo(cx - fw * 0.4 + 3.6, ey); g.lineTo(cx + fw * 0.4 - 3.6, ey); g.stroke(); }
      if (look.beard) { g.fillStyle = hairCol; g.beginPath(); if (look.beard === 2) { g.moveTo(cx - fw * 0.95, fy + fh * 0.05); g.quadraticCurveTo(cx - fw * 0.8, fy + fh * 1.3, cx, fy + fh * 1.25); g.quadraticCurveTo(cx + fw * 0.8, fy + fh * 1.3, cx + fw * 0.95, fy + fh * 0.05); g.quadraticCurveTo(cx + fw * 0.4, fy + fh * 0.75, cx, fy + fh * 0.7); g.quadraticCurveTo(cx - fw * 0.4, fy + fh * 0.75, cx - fw * 0.95, fy + fh * 0.05); } else { g.moveTo(cx - fw * 0.42, fy + fh * 0.42); g.quadraticCurveTo(cx, fy + fh * 0.3, cx + fw * 0.42, fy + fh * 0.42); g.quadraticCurveTo(cx, fy + fh * 0.52, cx - fw * 0.42, fy + fh * 0.42); } g.fill(); }
      // hats
      g.fillStyle = look.hat === 'circlet' ? '#d9b25c' : '#1f1812';
      const top = fy - fh * 0.85;
      if (look.hat === 'bicorne') { g.beginPath(); g.moveTo(cx - fw * 1.9, top + 3); g.quadraticCurveTo(cx, top - fh * 1.3, cx + fw * 1.9, top + 3); g.quadraticCurveTo(cx, top - fh * 0.2, cx - fw * 1.9, top + 3); g.fill(); g.fillStyle = '#d9b25c'; g.beginPath(); g.arc(cx + fw * 0.4, top - fh * 0.3, 2.2, 0, 7); g.fill(); }
      if (look.hat === 'tricorne') { g.beginPath(); g.moveTo(cx - fw * 1.5, top + 4); g.lineTo(cx - fw * 0.6, top - fh * 0.75); g.lineTo(cx + fw * 0.6, top - fh * 0.75); g.lineTo(cx + fw * 1.5, top + 4); g.quadraticCurveTo(cx, top + fh * 0.2, cx - fw * 1.5, top + 4); g.fill(); }
      if (look.hat === 'bonnet') { g.fillStyle = '#5d4a36'; g.beginPath(); g.ellipse(cx, fy - fh * 0.35, fw * 1.35, fh * 1.0, 0, Math.PI * 0.95, Math.PI * 2.05); g.fill(); g.fillStyle = '#e4c9a0'; g.beginPath(); g.ellipse(cx, fy, fw, fh, 0, 0, 7); g.fill(); g.strokeStyle = ink; g.stroke(); }
      if (look.hat === 'cap') { g.beginPath(); g.ellipse(cx, top + 2, fw * 1.1, fh * 0.42, 0, Math.PI, 0); g.fill(); g.fillRect(cx - fw * 0.2, top, fw * 1.5, 3); }
      if (look.hat === 'circlet') { g.fillRect(cx - fw * 0.95, top + fh * 0.18, fw * 1.9, 3); for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx + k * fw * 0.4 - 2.5, top + fh * 0.2); g.lineTo(cx + k * fw * 0.4, top - 3); g.lineTo(cx + k * fw * 0.4 + 2.5, top + fh * 0.2); g.fill(); } }
      if (look.hat === 'wig') { g.fillStyle = '#e8e2d6'; g.beginPath(); g.ellipse(cx, fy - fh * 0.5, fw * 1.15, fh * 0.65, 0, Math.PI, 0); g.fill(); for (const sgn of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx + sgn * fw * 1.05, fy - fh * 0.2 + k * 5, 3.2, 0, 7); g.fill(); } }
      if (look.twin) { g.globalAlpha = 0.55; g.translate(W * 0.28, 4); g.scale(0.7, 0.7); g.fillStyle = '#e4c9a0'; g.beginPath(); g.ellipse(cx, fy, fw, fh, 0, 0, 7); g.fill(); g.strokeStyle = ink; g.stroke(); g.globalAlpha = 1; }
      if (look.quill) { g.restore(); g.save(); g.strokeStyle = ink; g.lineWidth = 1.4; g.beginPath(); g.moveTo(W * 0.78, H * 0.96); g.quadraticCurveTo(W * 0.9, H * 0.6, W * 0.98, H * 0.48); g.stroke(); g.fillStyle = 'rgba(42,29,18,.7)'; g.beginPath(); g.moveTo(W * 0.98, H * 0.48); g.quadraticCurveTo(W * 0.78, H * 0.62, W * 0.84, H * 0.8); g.quadraticCurveTo(W * 0.96, H * 0.66, W * 0.98, H * 0.48); g.fill(); }
      g.restore();
      g.strokeStyle = 'rgba(42,29,18,.6)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, 0, 0, 7); g.stroke();
    }

    // ---------------------------------------------------------------------
    // the campaign: the chart that changes hands, the wars, the yard
    // ---------------------------------------------------------------------
    function campaign() {
      if (!S) return;
      const at = D.state.at, html = `<canvas class="mq-map" width="600" height="420" role="img" aria-label="The Brannock Sea"></canvas>
        <div class="ck-stats mq-led"><div class="ck-stat"><span class="ck-k">Treasury</span><b class="ck-v">${Math.round(D.state.gold)} crowns</b></div><div class="ck-stat"><span class="ck-k">Your ships</span><b class="ck-v">${K.esc(shipsWord())}</b></div><button class="ck-b sm soft" type="button" data-yard>${K.icon('cart')}Yard</button></div>
        ${S.wars.map((w, wi) => { const first = S.eng.findIndex(e => e.id === w.eng[0]); return `<div class="mq-war${first > at ? ' locked' : ''}"><div class="mq-war-h"><b>${wi + 1}. ${K.esc(w.name)}</b><span class="ck-dim">${w.eng.filter(id => D.state.st[id]).length}/${w.eng.length}</span></div><div class="ck-cells">${w.eng.map(id => { const i = S.eng.findIndex(e => e.id === id), st = D.state.st[id], lock = i > at; return `<button class="ck-cell${st ? ' done' : ''}" type="button" data-e="${i}"${M && M.meta.key === id ? ' aria-current="true"' : ''}${lock ? ' disabled' : ''} aria-label="${K.esc(S.eng[i].title)}" title="${K.esc(S.eng[i].title)}">${i + 1}${st ? K.stars(st) : lock ? K.icon('lock') : ''}</button>`; }).join('')}</div></div>`; }).join('')}`;
      const s = F.sheet({ title: 'The Campaign', full: true, html, cls: 'mq-camp', buttons: [{ label: 'Journal', icon: 'book', run: () => { journal(); return true; } }, { label: 'Play ' + (S.eng[Math.min(at, S.eng.length - 1)] || {}).title, go: true, run: () => { playAt(Math.min(at, S.eng.length - 1)); return true; } }] });
      chart(s.q('canvas'));
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (b) { s.close(); playAt(+b.dataset.e); return; } if (e.target.closest('[data-yard]')) { s.close(); yard(); } });
      const cur = s.q('[aria-current]'); if (cur && D.state.at > 6) cur.scrollIntoView({ block: 'nearest' });
    }
    function playAt(i) {
      const e = S.eng[i];
      if (M && M.meta.kind === 'camp' && M.meta.key === e.id && !M.over) return;
      const go = () => { const war = S.wars.find(w => w.eng[0] === e.id), tell = () => story(e.id, () => coachFor()); telling = true; start({ kind: 'camp', key: e.id, idx: i, tries: 0, extra: D.state.fleet.slice(), diff: P.diff - 1 }); telling = false; if (war && !D.state.read[war.intro]) story(war.intro, tell); else tell(); };
      if (M && M.inputs && M.inputs.length && !M.over && M.meta.kind !== 'puz') F.confirm({ title: 'Leave this engagement?', text: 'What was played here so far is lost.', ok: 'Leave' }).then(y => { if (y) go(); });
      else go();
    }
    function shipsWord() { const c = { sloop: 0, frigate: 0, tender: 0, line: 0 }; D.state.fleet.forEach(t => { c[t]++; }); const out = G.TYPES.filter(t => c[t]).map(t => c[t] + ' ' + G.TYPE[t].name.toLowerCase() + (c[t] > 1 ? 's' : '')); return out.length ? '+' + out.join(', ') : 'the Admiralty’s'; }
    function chart(cv) {
      const k = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 340, H = W * 0.7; cv.width = W * k; cv.height = H * k; cv.style.height = H + 'px';
      const g = cv.getContext('2d'); g.scale(k, k);
      const sx = x => x / 100 * W, sy = y => y / 70 * H, hold = {};
      Object.keys(S.lanes).forEach(id => { hold[id] = S.lanes[id].hold; });
      S.eng.forEach(e => { if (D.state.st[e.id]) e.lanes.forEach(l => { hold[l] = 'hollin'; }); });
      g.fillStyle = W0.paper; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(60,70,80,.12)'; for (let y = 4; y < H; y += 6) { g.beginPath(); for (let x = 0; x < W; x += 6) g.lineTo(x, y + Math.sin((x + y) / 11) * 1.2); g.stroke(); }
      const r = K.rng('isles');
      S.isles.forEach(([x, y, rx, ry, name]) => {
        g.fillStyle = '#d8c79d'; g.strokeStyle = W0.ink; g.lineWidth = 1;
        g.beginPath(); for (let a = 0; a < Math.PI * 2; a += 0.35) { const q = 0.82 + r() * 0.3; g.lineTo(sx(x + Math.cos(a) * rx * q), sy(y + Math.sin(a) * ry * q)); } g.closePath(); g.fill(); g.stroke();
        g.fillStyle = W0.ink; g.font = 'italic 600 12px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, sx(x), sy(y));
      });
      Object.keys(S.lanes).forEach(id => {
        const l = S.lanes[id], h = hold[id], mine = h === 'hollin';
        g.strokeStyle = nationColor(h); g.lineWidth = mine ? 4 : 2; g.setLineDash(mine ? [] : [6, 4]);
        g.beginPath(); g.moveTo(sx(l.a[0]), sy(l.a[1])); g.lineTo(sx(l.b[0]), sy(l.b[1])); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(44,32,22,.85)'; g.font = '12px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.fillText(l.name, sx((l.a[0] + l.b[0]) / 2), sy((l.a[1] + l.b[1]) / 2) - 3);
      });
      g.strokeStyle = W0.ink; g.lineWidth = 1.5; g.strokeRect(1, 1, W - 2, H - 2);
      rose(g, W - 26, H - 26, 16);
    }
    function yard() {
      const body = K.el('div', { class: 'mq-yard' });
      const paint = () => {
        body.innerHTML = `<p class="ck-p">Treasury: <b>${Math.round(D.state.gold)} crowns</b>. Ships you buy sail in every engagement from now on, beside the Admiralty’s.</p><div class="ck-list">${G.TYPES.map(t => `<div class="ck-row"><canvas class="mq-shipico" data-t="${t}" width="64" height="40" aria-hidden="true"></canvas><span class="main"><span>${G.TYPE[t].name}</span><span class="sub">${G.TYPE[t].p ? G.TYPE[t].p + ' gun' + (G.TYPE[t].p > 1 ? 's' : '') : ''}${G.TYPE[t].c ? (G.TYPE[t].p ? ', ' : '') + 'salvage ' + G.TYPE[t].c : ''} · ${D.state.fleet.filter(x => x === t).length} yours</span></span><button class="ck-b sm" type="button" data-buy="${t}"${D.state.gold < G.TYPE[t].cost || D.state.fleet.length >= 6 || (t === 'line' && D.state.fleet.includes('line')) ? ' disabled' : ''}>${G.TYPE[t].cost}</button></div>`).join('')}</div>`;
        body.querySelectorAll('canvas[data-t]').forEach(c => { const k = Math.min(3, window.devicePixelRatio || 1); c.width = 64 * k; c.height = 40 * k; const g = c.getContext('2d'); g.scale(k, k); plaque(g, 32, 20, 56, 36, c.dataset.t, {}); });
      };
      paint();
      body.addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (!b) return; const t = b.dataset.buy; if (D.state.gold < G.TYPE[t].cost) return; D.state.gold -= G.TYPE[t].cost; D.state.fleet.push(t); D.save(); F.play('coin'); paint(); });
      F.sheet({ title: 'The Yard', node: body, buttons: [{ label: 'Done', go: true }] });
    }

    // ---- the journal: what was read, who was met, how it ended
    function journal(tab) {
      tab = tab || 'story';
      const tabs = `<div class="ck-seg tabs mq-tabs" role="tablist">${[['story', 'Story'], ['adm', 'Admirals'], ['ends', 'Endings']].map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-checked="${k === tab}"><span>${l}</span></button>`).join('')}</div>`;
      let html = '';
      if (tab === 'story') {
        html = S.wars.map(w => { const ids = [w.intro].concat(...w.eng.map(id => [id, id + 'w', id + 't', id + 'n', id + 'b', id + 'd', id + 'y', id + 'h'])).filter(id => D.state.read[id] && S.scenes[id]); return ids.length ? `<div class="mq-war-h"><b>${K.esc(w.name)}</b></div><div class="ck-list">${ids.map(id => `<button class="ck-row" type="button" data-s="${id}"><span class="main"><span>${K.esc(sceneTitle(id) || id)}</span><span class="sub">${K.esc(firstLine(id))}</span></span></button>`).join('')}</div>` : ''; }).join('') || '<div class="ck-empty"><b>Nothing read yet</b></div>';
      } else if (tab === 'adm') {
        html = '<div class="mq-adms">' + Object.keys(S.admirals).map(k => { const A = S.admirals[k], met = S.eng.some(e => D.state.st[e.id] && e.rivals.some(r => r[0] === k)); return `<div class="mq-adm">${faceHTML(k)}<div><b>${K.esc(cap(A.name))}</b><span class="ck-dim">${K.esc(S.nations[A.nation].name)}</span><span>${met ? K.esc(A.said) : '—'}</span></div></div>`; }).join('') + '</div>';
      } else {
        html = '<div class="ck-list">' + Object.keys(S.endings).map(k => `<div class="ck-row"><span class="mq-tick${D.state.ends[k] ? ' on' : ''}">${D.state.ends[k] ? K.icon('check') : '?'}</span><span class="main"><span>${D.state.ends[k] ? K.esc(S.endings[k].name) : 'Not yet found'}</span><span class="sub">${D.state.ends[k] ? K.esc(S.endings[k].text) : ''}</span></span></div>`).join('') + '</div>';
      }
      const s = F.sheet({ title: 'Journal', full: true, html: tabs + html, cls: 'mq-journal' });
      paintFaces();
      s.body.addEventListener('click', e => { const t = e.target.closest('[data-t]'), sc = e.target.closest('[data-s]'); if (t) { s.close(); journal(t.dataset.t); } if (sc) { s.close(); story(sc.dataset.s, () => journal('story')); } });
    }
    function firstLine(id) { const l = (S.scenes[id] || []).find(x => Array.isArray(x)); return l ? l[1].replace(/\*/g, '').slice(0, 70) + (l[1].length > 70 ? '…' : '') : ''; }

    // ---------------------------------------------------------------------
    // settings
    // ---------------------------------------------------------------------
    function settings() {
      const body = K.el('div', { class: 'mq-set' });
      const row = (label, node) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]);
      body.append(
        K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); if (!v) ambience(false); else if (P.amb) ambience(true); } }),
        K.toggle({ label: 'Sea and timbers', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); if (v && !F.soundOn) F.setSound(true); ambience(v); } }),
        row('Strength of the rivals', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); M && M.rk && (M.rk = {}); } })),
        row('The sheet', K.seg({ options: [[-1, 'Auto'], [0, 'Crossed'], [1, 'Check'], [2, 'By hand']], value: P.sheet, onChange: v => { P.set('sheet', v); } })),
        row('A week at sea', K.seg({ options: [[0, 'Slow'], [1, 'Normal'], [2, 'Fast'], [3, 'At once']], value: P.speed, onChange: v => { P.set('speed', v); } })),
        K.toggle({ label: 'Larger print', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('mq-big', v); layout(); } }),
        K.el('div', { class: 'ck-btns' }, [K.el('button', { class: 'ck-b', type: 'button', onclick: () => F.help() }, 'How to play'), K.el('button', { class: 'ck-b no', type: 'button', onclick: () => startOver() }, 'Start over')])
      );
      F.sheet({ title: 'Settings', node: body, buttons: [{ label: 'Done', go: true }] });
    }
    function startOver() {
      F.confirm({ title: 'Start over?', text: 'The campaign, the exercises, the journal and your ships are cleared on every device.', ok: 'Start over', no: true }).then(y => {
        if (!y) return;
        D.state = G.clean({}); D.save(); P.set('cur', null); M = null; F.unsheet(); goOn(0);
      });
    }
    // the sea and the creak of the room, made on the spot
    let amb = null;
    function ambience(on) {
      if (!on || !F.soundOn) { if (amb) { amb.stop(); amb = null; } return; }
      if (amb) return;
      const a = K.audio(); if (!a) return;
      try {
        const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let last = 0;
        for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
        const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
        const gain = a.createGain(); gain.gain.value = 0.0001; gain.gain.exponentialRampToValueAtTime(0.05, a.currentTime + 1.5);
        const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 0.03; lfo.connect(lg); lg.connect(gain.gain);
        src.connect(lp); lp.connect(gain); gain.connect(a.destination); src.start(); lfo.start();
        const creak = () => { if (!amb) return; try { const o = a.createOscillator(), g2 = a.createGain(), t = a.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(48 + Math.random() * 30, t + 0.5); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = 6; g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.025, t + 0.08); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(f); f.connect(g2); g2.connect(a.destination); o.start(t); o.stop(t + 0.65); } catch (e) {} amb.t = F.later(creak, 5000 + Math.random() * 9000); };
        amb = { stop() { try { gain.gain.cancelScheduledValues(a.currentTime); gain.gain.setTargetAtTime(0.0001, a.currentTime, 0.3); src.stop(a.currentTime + 1.2); lfo.stop(a.currentTime + 1.2); } catch (e) {} if (amb && amb.t) F.stop(amb.t); } };
        amb.t = F.later(creak, 3000);
      } catch (e) { amb = null; }
    }
    F.off(() => ambience(false));
    F.on(F.root, 'pointerdown', () => { if (P.amb && F.soundOn && !amb) ambience(true); }, { passive: true });

    // ---------------------------------------------------------------------
    // the free game: two to four admirals, robots or people at one device
    // ---------------------------------------------------------------------
    function freeSetup() {
      const st = { n: 2, seats: ['you', 'varga', 'brandt', 'coyle'], str: 1, weeks: 8, full: 1 };
      const body = K.el('div', { class: 'mq-free' });
      const robots = Object.keys(S.admirals);
      const paint = () => {
        body.innerHTML = '';
        body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Admirals'), K.seg({ options: [[2, 'Two'], [3, 'Three'], [4, 'Four']], value: st.n, onChange: v => { st.n = v; paint(); } })]));
        for (let i = 1; i < st.n; i++) {
          const sel2 = K.el('select', { class: 'ck-in', 'aria-label': 'Seat ' + (i + 1) });
          sel2.innerHTML = '<option value="person">A person, at this device</option>' + robots.map(k => `<option value="${k}"${st.seats[i] === k ? ' selected' : ''}>${K.esc(S.admirals[k].name)}</option>`).join('');
          if (st.seats[i] === 'person') sel2.value = 'person';
          sel2.onchange = () => { st.seats[i] = sel2.value; };
          body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Seat ' + (i + 1)), sel2]));
        }
        body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Robots'), K.seg({ options: [[0, 'Cadet'], [1, 'Captain'], [2, 'Admiral']], value: st.str, onChange: v => { st.str = v; } })]));
        body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Weeks'), K.seg({ options: [[6, '6'], [8, '8'], [10, '10'], [12, '12']], value: st.weeks, onChange: v => { st.weeks = v; } })]));
        body.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Rules'), K.seg({ options: [[0, 'Plain'], [1, 'Everything']], value: st.full, onChange: v => { st.full = v; } })]));
      };
      paint();
      F.sheet({ title: 'Free game', node: body, buttons: [{ label: 'Cancel' }, { label: 'To sea', go: true, run: () => { start({ kind: 'free', seed: 'marque-free:' + K.uid(), seats: st.seats.slice(0, st.n), str: st.str, weeks: st.weeks, full: st.full }); } }] });
    }

    // ---------------------------------------------------------------------
    // exercises: five papers, one fleet, one answer
    // ---------------------------------------------------------------------
    function startDay() { startPuzzle({ kind: 'day', day: K.dayKey() }); }
    let building = 0;
    function startPuzzle(meta, kept) {
      const seed = meta.kind === 'day' ? 'marque-day:' + meta.day : 'marque-puzzle:' + meta.n, spec = meta.kind === 'day' ? G.daySpec(meta.day) : G.puzzleSpec(meta.n), mine = ++building;
      F.unsheet();
      M = { meta, pz: null, ans: kept && Array.isArray(kept.ans) && kept.ans.length === 3 ? kept.ans : [0, 1, 2].map(() => ({ E: 0, R: 0, C: 0 })), notes: kept && kept.notes ? kept.notes : {}, hints: kept && kept.hints || 0, done: kept && kept.done || 0, sc: null, st: null };
      C.el.hidden = true; puzEl.hidden = false; F.root.classList.add('mq-puzzling'); bar('puz');
      puzEl.innerHTML = '<div class="mq-pz"><div class="mq-gz mq-gz-small"><div class="mq-gz-mast"><span></span><b>' + (meta.kind === 'day' ? 'The Daily Exercise' : 'Exercise ' + meta.n) + '</b><span></span></div><p class="mq-pz-q">Setting the type…</p></div></div>';
      let again = 0;
      const step = () => {
        if (mine !== building || !M || M.meta !== meta) return;
        const t0 = performance.now();
        while (performance.now() - t0 < 8 && again < 400) {
          const pz = G.tryPuzzle(seed, spec, again++);
          if (pz) { M.pz = Object.assign(pz, meta.kind === 'day' ? { day: meta.day } : { n: meta.n }); M.sc = pz.sc; M.st = pz.st; showBoard(); paintPuzzle(); save(); F.coach('Find how their fleet stood all five weeks, then answer', 'puz'); return; }
        }
        if (again >= 400) { F.flash('No exercise there'); return; }
        F.later(step, 0);
      };
      F.later(step, 0);
    }
    function paintPuzzle() {
      const pz = M.pz, sc = pz.sc, st = pz.st, ln = sc.lanes;
      const weeks = st.hist.map((h, w) => {
        const gz = st.gaz[w];
        const cells = ln.map((l, L) => { const m = h.P[0][L], g = gz.lanes[L], wx = sc.wx[w][L]; return `<td><span class="mq-you">E${m.E} R${m.R} S${m.C}</span><b>${g.lost * l.t} t</b>${g.over ? `<i>${g.over} overdue</i>` : ''}${g.came >= 0 ? `<i>${g.came} came in</i>` : ''}${g.brought ? '<span>' + g.brought * l.t / 2 + ' t brought in</span>' : ''}${wx === G.GALE ? '<i>gale</i>' : wx === G.FOG ? '<i>fog</i>' : ''}${g.neutral ? `<i>${g.neutral} neutral</i>` : ''}${g.taken.map(t => `<i>${t.a ? 'their' : 'your'} ${G.TYPE[t.t].name.toLowerCase()} taken</i>`).join('')}${gz.rates ? `<i>rate ${g.rate}%</i>` : ''}</td>`; }).join('');
        return `<tr><th>${w + 1}</th>${cells}</tr>`;
      }).join('');
      const done = M.meta.kind === 'day' ? D.state.d[M.meta.day] : D.state.pz[M.meta.n];
      puzEl.innerHTML = `<div class="mq-pz">
        <div class="mq-gz mq-gz-small"><div class="mq-gz-mast"><span>Five weeks</span><b>${M.meta.kind === 'day' ? 'The Daily Exercise' : 'Exercise ' + M.meta.n}</b><span>${done ? K.stars(done) : ''}</span></div>
        <p class="mq-pz-q">The rival kept ${K.esc(fleetWords(pz.counts, pz.line >= 0))} in the same places for five weeks${pz.line >= 0 ? ', the ship of the line in the ' + K.esc(ln[pz.line].name) : ''}. Your orders and the papers:</p>
        <table class="mq-pz-t"><tr><th>Wk</th>${ln.map(l => `<th>${K.esc(l.name)}<i>${l.m} × ${l.t} t${l.n ? ' · ' + l.n + ' neutral' : ''}</i></th>`).join('')}</tr>${weeks}</table></div>
        <div class="mq-pz-ans">${ln.map((l, L) => `<div class="mq-rep-lane" data-lane="${L}"><b>${K.esc(l.name)}</b></div>`).join('')}</div></div>`;
      puzEl.querySelectorAll('[data-lane]').forEach(row => {
        const L = +row.dataset.lane;
        [['E', 'Escort'], ['R', 'Raid'], ['C', 'Salvage']].forEach(([k, label]) => row.append(K.el('label', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), K.stepper({ value: M.ans[L][k], min: 0, max: 14, onChange: v => { M.ans[L][k] = v; save(); } })])));
      });
      hud();
    }
    function answerPuzzle() {
      if (!M || !M.pz) return;
      const got = M.ans.map(a => a.E + ',' + a.R + ',' + a.C).join('|'), ok = got === M.pz.answer;
      if (!ok) { F.play('bad'); M.wrong = (M.wrong || 0) + 1; F.flash(M.wrong > 1 ? 'Not that. The Sheet can help' : 'The papers say otherwise', 2000); return; }
      const stars = Math.max(1, 3 - M.hints - (M.wrong ? 1 : 0));
      if (M.meta.kind === 'day') { D.state.d[M.meta.day] = Math.max(D.state.d[M.meta.day] || 0, stars); K.daily(ID, '★'.repeat(stars), { day: M.meta.day }); }
      else D.state.pz[M.meta.n] = Math.max(D.state.pz[M.meta.n] || 0, stars);
      D.save(); M.done = stars; save(); hud(); F.play('win');
      const next = M.meta.kind === 'day' ? null : M.meta.n + 1;
      F.result({ title: 'Found', stars, party: true, html: '<p class="ck-p">' + K.esc(M.pz.answer.split('|').map((x, L) => { const [e, r, c] = x.split(','); return M.sc.lanes[L].name + ': escort ' + e + ', raid ' + r + (c > 0 ? ', salvage ' + c : ''); }).join('. ')) + '.</p>',
        buttons: [{ label: 'Exercises', icon: 'grid', run: () => { exercises(); return true; } }].concat(next && next <= G.PUZZLES + 400 ? [{ label: 'Next', go: true, icon: 'next', run: () => { startPuzzle({ kind: 'puz', n: next }); } }] : [{ label: 'The table', go: true, run: () => { backToTable(); } }]) });
    }
    function puzzleHint() {
      if (!M.pz) return;
      M.hints++; save(); hud();
      const [a] = M.pz.answer.split('|'), L = M.hints % 3 === 1 ? 0 : M.hints % 3 === 2 ? 1 : 2, x = M.pz.answer.split('|')[L].split(',');
      void a; F.flash(M.sc.lanes[L].name + ': escort ' + x[0] + ', raid ' + x[1], 3000); F.play('tap');
    }
    function puzzleSheet(Lsel) {
      const pz = M.pz, notes = (M.notes[Lsel] = M.notes[Lsel] || {}), pmax = pz.counts.sloop + 2 * pz.counts.frigate + (pz.line >= 0 ? 4 : 0), cmax = pz.counts.sloop + 2 * pz.counts.tender;
      let grid = '<div class="mq-grid" style="--n:' + (pmax + 2) + '"><span class="mq-ax">R\\E</span>';
      for (let e = 0; e <= pmax; e++) grid += '<span class="mq-ax">' + e + '</span>';
      for (let r = 0; r <= pmax; r++) { grid += '<span class="mq-ax">' + r + '</span>'; for (let e = 0; e <= pmax; e++) grid += e + r > pmax ? '<span class="mq-void"></span>' : `<button type="button" class="mq-cell${notes[e + ',' + r] ? ' h' : ''}" data-c="${e},${r}" aria-label="Escort ${e}, raid ${r}"></button>`; }
      grid += '</div><div class="mq-caps"><span class="ck-k">Salvage</span>' + Array.from({ length: cmax + 1 }, (x, c) => `<button type="button" class="mq-cell${notes['c' + c] ? ' h' : ''}" data-c="c${c}">${c}</button>`).join('') + '</div>';
      const s = F.sheet({ title: 'The Sheet', full: true, cls: 'mq-sheet', html: `<div class="ck-seg tabs mq-tabs">${pz.sc.lanes.map((l, L) => `<button type="button" role="tab" aria-checked="${L === Lsel}" data-l="${L}"><span>${K.esc(l.name)}</span></button>`).join('')}</div><p class="mq-sh-info">Cross out what the five papers rule out. Rows: their raiders. Columns: their escorts.</p>${grid}`, buttons: [{ label: 'Close', go: true }] });
      s.body.addEventListener('click', e => { const lb = e.target.closest('[data-l]'), cb = e.target.closest('[data-c]'); if (lb) { s.close(); puzzleSheet(+lb.dataset.l); return; } if (cb) { const k = cb.dataset.c; if (notes[k]) delete notes[k]; else notes[k] = 1; cb.classList.toggle('h', !!notes[k]); F.play('tap'); save(); } });
    }
    function exercises() {
      const at = Math.max(1, ...Object.keys(D.state.pz).map(Number).concat([0])) + 1, end = Math.max(G.PUZZLES, Math.ceil((at + 6) / 6) * 6);
      const s = F.sheet({ title: 'Exercises', full: true, html: `<p class="ck-p">Five papers each. The rival never moved.</p><div class="ck-cells">${Array.from({ length: end }, (x, i) => i + 1).map(n => { const st = D.state.pz[n], lock = n > at; return `<button class="ck-cell${st ? ' done' : ''}" type="button" data-n="${n}"${lock ? ' disabled' : ''}${M && M.meta.n === n ? ' aria-current="true"' : ''}>${n}${st ? K.stars(st) : lock ? K.icon('lock') : ''}</button>`; }).join('')}</div>`,
        buttons: [{ label: 'The table', icon: 'left', run: () => { backToTable(); } }, { label: 'Daily' + (D.state.d[K.dayKey()] ? ' ✓' : ''), go: true, icon: 'calendar', run: () => { startDay(); } }] });
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) startPuzzle({ kind: 'puz', n: +b.dataset.n }); });
      const cur = s.q('[aria-current]') || s.q('[data-n="' + at + '"]'); if (cur) cur.scrollIntoView({ block: 'center' });
    }
    function backToTable() {
      F.unsheet(); M = null; P.set('cur', null);
      const i = Math.min(D.state.at, S.eng.length - 1);
      if (D.state.st[S.eng[i].id] && i === S.eng.length - 1) { start({ kind: 'camp', key: S.eng[i].id, idx: i, tries: 1, extra: D.state.fleet.slice(), diff: P.diff - 1 }); return; }
      start({ kind: 'camp', key: S.eng[i].id, idx: i, tries: 0, extra: D.state.fleet.slice(), diff: P.diff - 1 });
    }

    // ---------------------------------------------------------------------
    // tests may look; and the start
    // ---------------------------------------------------------------------
    F.peek = () => ({
      M, geo, sel, busy, anim: !!anim, data: D.state,
      token: key => { const t = tokens().find(q => q.key === key); if (!t) return null; const r = C.el.getBoundingClientRect(); return [r.left + t.x, r.top + t.y]; },
      box: (L, rr) => { const b = geo.lanes[L].box[rr], r = C.el.getBoundingClientRect(); return [r.left + b.x + b.w / 2, r.top + b.y + b.h - 8]; },
      lane: L => { const l = geo.lanes[L], r = C.el.getBoundingClientRect(); return [r.left + l.x + l.w / 2, r.top + l.y + l.head / 2]; },
      dock: () => { const d = geo.dock, r = C.el.getBoundingClientRect(); return [r.left + d.x + d.w - 40, r.top + d.y + d.h - 8]; },
      ships: () => myFleet().map((s, i) => ({ t: s.t, i, code: M.draft ? M.draft.o[i] : null, gone: s.gone, dmg: s.dmg, pos: s.pos })),
      plan: () => (planAll(), M.plans),
      journal: () => journal(), free: () => freeSetup(), yard: () => yard(), story: id => story(id),
      auto: n => { const t = G.think(M.sc, M.st, me()); t.orders.forEach((c, i) => { if (n == null || i < n) M.draft.o[i] = c; }); after(); }
    });
    K.load(STORY).then(() => {
      if (!F.open) return;
      S = window.__marqueStory;
      opts.help = S.help.map(p => '<p>' + p + '</p>').join('');
      if (!restore()) { const i = Math.min(D.state.at, S.eng.length - 1); if (i === 0 && !D.state.read.w1) goOn(0); else start({ kind: 'camp', key: S.eng[i].id, idx: i, tries: 0, extra: D.state.fleet.slice(), diff: P.diff - 1 }); }
    }).catch(e => console.error(e));
  }

  Cade.registerWidget({
    name: 'Letters of Marque',
    description: 'Commit ships to escort, raid or salvage across three lanes; the gazette’s losses are your only clue to the rival — six wars, 45 engagements, a daily deduction',
    icon: '🏴‍☠️',
    tags: 'game,strategy,ships,bluff,deduction,war,ai,story,naval,campaign,puzzle,daily,newspaper,admirals',
    open
  });
})();
