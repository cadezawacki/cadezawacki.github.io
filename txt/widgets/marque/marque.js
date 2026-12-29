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
  function fight(P, ln, gale) {
    const n = P.length, Rt = P.reduce((s, p) => s + p.R, 0), avail = Math.max(0, ln.m - (gale ? 1 : 0));
    const o = { inc: [], Ee: [], sunk: [], beat: [], held: [], salv: [], taken: [], prize: [], share: [], repel: [], neutral: 0, wrecks: 0, Rt };
    let over = 0;
    for (let y = 0; y < n; y++) {
      const inc = Rt - P[y].R, flag = P.some((p, x) => x !== y && p.R > 0 && p.ff), Ee = flag ? P[y].E >> 1 : P[y].E;
      o.inc[y] = inc; o.Ee[y] = Ee;
      o.sunk[y] = K.clamp(inc - Ee, 0, avail); over = Math.max(over, inc - Ee - avail);
      o.beat[y] = P[y].E > 0 && inc > Ee; o.held[y] = P[y].E > 0 && inc > 0 && inc <= Ee;
    }
    o.neutral = ln.n ? Math.min(ln.n, Math.max(0, over)) : 0;
    o.wrecks = o.sunk.reduce((s, x) => s + x, 0) + (gale ? n : 0) + o.neutral;
    for (let y = 0; y < n; y++) {
      o.taken[y] = !gale && P[y].C > 0 && o.inc[y] > o.Ee[y];
      o.salv[y] = gale || o.taken[y] || !P[y].C ? 0 : Math.min(P[y].C, o.wrecks);
    }
    for (let x = 0; x < n; x++) {
      let pr = 0;
      for (let y = 0; y < n; y++) if (y !== x && o.inc[y] > 0) pr += o.sunk[y] * P[x].R / o.inc[y];
      o.prize[x] = pr; o.share[x] = Rt ? o.neutral * P[x].R / Rt : 0;
      o.repel[x] = P[x].R > 0 && P.some((p, y) => y !== x && o.held[y]);
    }
    return o;
  }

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
    // repairs first: robots mend everything, people what they chose
    for (let a = 0; a < n; a++) {
      const list = sc.adm[a].human ? extras[a].repair : fleets[a].map((s, i) => i);
      list.forEach(i => { const s = fleets[a][i]; if (s && s.dmg && !s.gone) { s.dmg = 0; ledger[a].repair += COST.repair; } });
      if (extras[a].bribe >= 0) ledger[a].cost += COST.bribe;
      if (extras[a].spy) ledger[a].cost += COST.spy;
    }
    const P = sc.adm.map((x, a) => sums(fleets[a], orders[a]).map((p, L) => Object.assign(p, { ff: extras[a].flag === L })));
    const lanes = [];
    sc.lanes.forEach((ln, L) => {
      const g = wx[L] === GALE, o = fight(P.map(p => p[L]), ln, g);
      for (let a = 0; a < n; a++) {
        const doubled = extras[a].letter === L ? 2 : 1;
        ledger[a].prize += o.prize[a] * ln.v * doubled;
        ledger[a].salvage += o.salv[a] * ln.v / 2;
        ledger[a].loss += (o.sunk[a] + (g ? 1 : 0)) * ln.v;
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
            let by = -1; for (let x = 0; x < n; x++) if (x !== a && P[x][L].R > 0 && (by < 0 || P[x][L].R > P[by][L].R)) by = x;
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
      const ln = sc.lanes[L], o = x.o, lost = o.wrecks + ln.ghost, out = { lost: lost, over: 0, came: -1, brought: o.salv.reduce((s, v) => s + v, 0), neutral: o.neutral, taken: x.taken.map(t => ({ a: t.a, t: t.t })), gale: x.g, fog: x.fog, cut: extras.some(e => e.bribe === L), rate: 2 + (o.Rt >> 1) };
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
    const flags = rival.flag ? [-1, 0, 1, 2] : [-1], found = [];
    for (const fl of flags) {
      const per = [0, 1, 2].map(L => laneWays(counts, rival.line, L).filter(way => weeks.every(k => agrees(lanes[L], k.wx[L] === GALE, k.me[L], way, fl === L, k.gz[L], k.nx ? k.nx[L] : null, rates, ids))));
      const by2 = new Map(); per[2].forEach(x => { const l = by2.get(x.u); if (l) l.push(x); else by2.set(x.u, [x]); });
      for (const a of per[0]) for (const b of per[1]) {
        const rest = need - a.u - b.u, c = by2.get(rest);
        if (c) for (const z of c) { found.push([a, b, z, fl]); if (limit && found.length >= limit) return pack(found); }
      }
    }
    return pack(found);
  }
  function pack(found) {
    const cells = [{}, {}, {}], caps = [{}, {}, {}], answers = new Set();
    found.forEach(f => { for (let L = 0; L < 3; L++) { cells[L][f[L].E + ',' + f[L].R] = true; caps[L][f[L].C] = true; } answers.add(f.slice(0, 3).map(x => x.E + ',' + x.R + ',' + x.C).join('|')); });
    return { ways: found, cells, caps, answers: [...answers] };
  }
  const countsOf = (fleet, only) => { const c = { sloop: 0, frigate: 0, tender: 0 }; fleet.forEach(s => { if (!s.gone && c[s.t] != null && (!only || only(s))) c[s.t]++; }); return c; };

  // The reckoning of one week of a match for the reader `me` against rival `r` (two admirals only: exact)
  function reckonWeek(sc, st, w, me, r) {
    const h = st.hist[w], gz = st.gaz[w], nx = st.gaz[w + 1] ? st.gaz[w + 1].lanes : null;
    const before = w === 0 ? setUp(sc) : null, fleetThen = before ? before.fleets[r] : fleetAt(sc, st, w, r);
    const line = lineWay(sc, st, w, r);
    return reckon(sc.lanes, [{ me: h.P[me], gz: gz.lanes, nx, wx: sc.wx[w] || [0, 0, 0] }], { counts: countsOf(fleetThen), line, flag: !!sc.f.flag && habitOf(sc.adm[r]).flag }, !!gz.rates, 200000, [me, r]);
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
      const all = X.map((x, y) => (y === me ? P[L] : x[L])), o = fight(all.map(p => ({ E: p.E, R: p.R, C: p.C, ff: false })), ln, false);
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
      case 'lead': return st.ledger.every((x, y) => y === me || l.net >= x.net + (g.by || 0) + (g.by ? 0 : 0.5));
      case 'net': return l.net >= g.x;
      case 'guard': return s.lostBy[g.L] <= g.x;
      case 'prizes': return s.took >= g.x - 1e-9;
      case 'salvage': return s.saved >= g.x;
      case 'keep': return s.taken === 0;
      case 'clean': return s.neutral < 1e-9;
      case 'reckon': { const rp = reports && reports[g.w]; return !!rp && rp.ok; }
    }
    return false;
  }
  function goalText(sc, g) {
    const ln = L => sc.lanes[L] ? sc.lanes[L].name : '';
    switch (g.k) {
      case 'lead': return g.by ? 'Finish ' + g.by + ' crowns ahead' : 'Finish ahead on the ledger';
      case 'net': return 'Earn ' + g.x + ' crowns or more';
      case 'guard': return g.x ? 'Lose at most ' + K.plural(g.x, 'hull') + ' in ' + ln(g.L) : 'Lose no hull to raiders in ' + ln(g.L);
      case 'prizes': return 'Take ' + K.plural(g.x, 'prize');
      case 'salvage': return 'Bring in ' + g.x + ' wrecks';
      case 'keep': return 'Lose no ship';
      case 'clean': return 'Touch no neutral';
      case 'reckon': return 'Report their orders of week ' + (g.w + 1);
    }
    return '';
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
  function makePuzzle(seed, spec) {
    for (let again = 0; again < 400; again++) {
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
      const all = reckon(lanes, weeks, { counts, line }, spec.rates, 0);
      if (all.answers.length !== 1) continue;
      // too easy if two papers tell it all
      const two = reckon(lanes, weeks.slice(0, 2), { counts, line }, spec.rates, 0).answers.length;
      if (two < 3 && again < 300) continue;
      const truth = st.hist[0].P[1].map(p => [p.E, p.R, p.C]);
      return { sc, st, mine, theirs, truth, answer: all.answers[0], line, counts, spread: two };
    }
    return null;
  }
  const puzzle = n => Object.assign(makePuzzle('marque-puzzle:' + n, puzzleSpec(n)), { n });
  const dailyPuzzle = day => Object.assign(makePuzzle('marque-day:' + day, puzzleSpec(15 + K.rng('marque-dsize:' + day).int(42))), { day });
  const PUZZLES = 72;

  // =========================================================================
  // What is kept on every device: the campaign, the puzzles, the dailies, the journal
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: 0, st: {}, best: {}, fleet: [], gold: 0, flags: {}, read: {}, ends: {}, pz: {}, d: {}, won: 0, lost: 0 };
    o.at = Math.max(0, Math.floor(raw.at) || 0);
    Object.keys(raw.st || {}).forEach(k => { if (/^[a-z0-9]+$/.test(k)) o.st[k] = K.clamp(raw.st[k] | 0, 1, 3); });
    Object.keys(raw.best || {}).forEach(k => { if (/^[a-z0-9]+$/.test(k) && isFinite(raw.best[k])) o.best[k] = +raw.best[k]; });
    if (Array.isArray(raw.fleet)) o.fleet = raw.fleet.filter(t => TYPE[t]).slice(0, 12);
    o.gold = Math.max(0, Math.min(9999, +raw.gold || 0));
    Object.keys(raw.flags || {}).forEach(k => { if (/^[a-z0-9_]+$/.test(k)) o.flags[k] = raw.flags[k] ? 1 : 0; });
    Object.keys(raw.read || {}).forEach(k => { if (/^[a-z0-9_]+$/.test(k)) o.read[k] = 1; });
    Object.keys(raw.ends || {}).forEach(k => { if (/^[a-z0-9_]+$/.test(k)) o.ends[k] = 1; });
    Object.keys(raw.pz || {}).forEach(k => { if (/^\d+$/.test(k)) o.pz[k] = K.clamp(raw.pz[k] | 0, 1, 3); });
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k)) o.d[k] = K.clamp(raw.d[k] | 0, 1, 3); });
    o.won = Math.max(0, raw.won | 0); o.lost = Math.max(0, raw.lost | 0);
    return o;
  }
  function merge(a, b) {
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

  const Game = { TRADE, TYPE, TYPES, ROLES, COST, GALE, FOG, OVERDUE, fleetOf, fleetCode, lane, can, power, sums, fight, setUp, blank, resolve, gazette, laneWays, agrees, reckon, reckonWeek, countsOf, fleetAt, lineWay, HABITS, habitOf, perceive, expect, worth, candidates, think, letterOf, spyOf, play, step, goalMet, goalText, puzzleSpec, makePuzzle, puzzle, dailyPuzzle, PUZZLES, clean, merge, topRaid };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;
  window.__marqueGame = Game;
  // ---- the page part follows in marque-ui (same file, below)
  //@@UI@@
})();
