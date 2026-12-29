// Letters of Marque: the rules, the robots, the exercises and the story, in node.  node txt/widgets/marque/marque.test.js
const G = require('./marque.js');
const S = require('./marque-story.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const ok = (c, m) => { if (!c) throw new Error(m || 'failed'); };
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || 'not equal') + ': ' + x + ' vs ' + y); };

// ---- a player that sees this week's robot orders (exactly what they will do) and picks the best answer
function score(sc, st, nx, me) {
  const l = nx.ledger, mine = l[me].net, best = G.rivalNet(sc, nx, me);
  let v = (mine - best) + mine * 0.3;
  for (const g of sc.goals || []) {
    if (g.k === 'guard') v -= 6 * Math.max(0, nx.stats[me].lostBy[g.L] - st.stats[me].lostBy[g.L]) * (nx.stats[me].lostBy[g.L] > g.x ? 3 : 1);
    if (g.k === 'clean') v -= 30 * (nx.stats[me].neutral - st.stats[me].neutral);
    if (g.k === 'keep') v -= 30 * (nx.stats[me].taken - st.stats[me].taken);
    if (g.k === 'prizes') v += 2 * (nx.stats[me].took - st.stats[me].took);
    if (g.k === 'salvage') v += 3 * (nx.stats[me].saved - st.stats[me].saved);
    if (g.k === 'net') v += 0.5 * mine;
  }
  return v;
}
function extrasFor(sc, st, me, o) {
  const x = G.blank(), P = G.sums(st.fleets[me], o);
  if (sc.f.letter) x.letter = G.topRaid(P);
  if (sc.f.repair) x.repair = st.fleets[me].map((s, i) => (s.dmg && !s.gone ? i : -1)).filter(i => i >= 0);
  return x;
}
function oracle(sc, st, me) {
  const r = K.rng(sc.seed + ':o:' + st.w), others = sc.adm.map((a, i) => (i === me ? null : G.think(sc, st, i)));
  let best = null, bv = -1e9;
  for (const o of G.candidates(sc, st, me, r)) {
    const ord = sc.adm.map((a, i) => (i === me ? o : others[i].orders)), ext = sc.adm.map((a, i) => (i === me ? extrasFor(sc, st, me, o) : others[i].extras));
    const v = score(sc, st, G.resolve(sc, st, ord, ext), me);
    if (v > bv) { bv = v; best = { orders: o, extras: ext[me] }; }
  }
  return best;
}
function playWith(sc, bot) {
  let st = G.setUp(sc); const reports = {};
  while (st.w < sc.weeks) st = G.step(sc, st, a => bot(sc, st, a));
  (sc.goals || []).forEach(g => { if (g.k === 'reckon') reports[g.w] = { ok: true }; if (g.k === 'ghost') reports['g' + g.w + ':' + g.L] = { ok: true }; });
  return { st, met: (sc.goals || []).map(g => G.goalMet(sc, st, g, reports)) };
}
const lanes3 = [{ name: 'A', trade: 'grain' }, { name: 'B', trade: 'silver' }, { name: 'C', trade: 'tar' }].map(G.lane);
const duel = (seed, h1, s1, h2, s2, f, weeks) => ({ seed, weeks: weeks || 8, lanes: lanes3, wx: Array.from({ length: weeks || 8 }, () => [0, 0, 0]), f: f || { letter: 1, salvage: 1 }, adm: [{ id: 'a', habit: h1, str: s1, fleet: 's3f1t1' }, { id: 'b', habit: h2, str: s2, fleet: 's3f1t1' }] });
const t0 = Date.now();

// ---------------------------------------------------------------------------------------------
test('the trades and the ships are what the rules say', () => {
  eq([G.TRADE.grain.t, G.TRADE.silver.t, G.TRADE.tar.t], [150, 60, 100]);
  eq(G.fleetOf('s3f1t1L1'), ['sloop', 'sloop', 'sloop', 'frigate', 'tender', 'line']);
  eq(G.fleetCode(G.fleetOf('s2f2t1')), 's2f2t1');
  const sl = { t: 'sloop', dmg: 0 }, tn = { t: 'tender', dmg: 0 }, fr = { t: 'frigate', dmg: 0 }, li = { t: 'line', dmg: 0, pos: 1 };
  ok(G.can(sl, 2) && G.can(sl, 0) && G.can(sl, 1), 'a sloop does all three');
  ok(G.can(tn, 5) && !G.can(tn, 3) && !G.can(tn, 4), 'a tender only salvages');
  ok(!G.can(fr, 2) && G.can(fr, 7), 'a frigate never salvages');
  ok(G.can(li, 3) && G.can(li, 4) && !G.can(li, 0) && !G.can(li, 5) && G.can(li, 9) && !G.can(li, 10), 'the ship of the line acts where it is, or sails');
  eq(G.power({ t: 'frigate', dmg: 1 }), 1);
});
test('a fight: raiders against escorts, the convoy, the salvors', () => {
  const ln = G.lane({ name: 'A', trade: 'grain' });
  const o = G.fight([{ E: 1, R: 0, C: 0, ff: false }, { E: 0, R: 3, C: 1, ff: false }], ln, 0, [0, 1]);
  eq(o.sunk, [2, 0], 'three guns against one sink two'); eq(o.wrecks, 2); eq(o.salv, [0, 1], 'one salvor brings in one'); eq(o.prize, [0, 2]); ok(o.beat[0] && !o.taken[1]);
  const g = G.fight([{ E: 1, R: 2, C: 1, ff: false }, { E: 2, R: 2, C: 2, ff: false }], ln, 1, [0, 1]);
  eq(g.sunk, [1, 0], 'a gale takes one hull of the most'); eq(g.wrecks, 3, 'and one of every convoy to the sea'); eq(g.salv, [0, 0], 'no salvor puts out in a gale'); ok(g.repel[0] && g.held[1]);
  const f = G.fight([{ E: 3, R: 0, C: 0, ff: false }, { E: 0, R: 3, C: 0, ff: true }], ln, 0, [0, 1]);
  eq(f.Ee, [1, 0], 'false colors halve the escort'); eq(f.sunk, [2, 0]);
  const t = G.fight([{ E: 0, R: 2, C: 0, ff: false }, { E: 0, R: 0, C: 2, ff: false }], ln, 0, [0, 1]);
  ok(t.taken[1], 'salvors in a lane where the other side raids freely are taken');
  const al = G.fight([{ E: 1, R: 0, C: 0 }, { E: 1, R: 0, C: 0 }, { E: 0, R: 4, C: 0 }], ln, 0, [0, 0, 1]);
  eq(al.sunk[0] + al.sunk[1], 2, 'allies sail one convoy and share its losses');
});
test('a week resolved: ledgers add up, the paper prints what happened', () => {
  for (let i = 0; i < 25; i++) {
    const sc = duel('w' + i, 'accountant', 1, 'random', 1, { salvage: 1, letter: 1, repair: 1, neutral: 1 });
    sc.lanes = lanes3.map((l, L) => Object.assign({}, l, { n: L === 1 ? 1 : 0 }));
    let st = G.setUp(sc);
    while (st.w < sc.weeks) {
      const nx = G.step(sc, st, null), h = nx.hist[nx.hist.length - 1], gz = nx.gaz[nx.gaz.length - 1];
      nx.ledger.forEach(l => { ok(Math.abs(l.net - (l.prize + l.salvage - l.loss - l.repair - l.cost - l.outrage)) < 1e-6, 'net = parts'); ok(Number.isFinite(l.net)); });
      gz.lanes.forEach((l, L) => {
        const o = G.fight(h.P.map(p => p[L]), sc.lanes[L], sc.wx[st.w][L] === G.GALE, G.sidesOf(sc));
        if (!l.cut && !l.fog) { eq(l.lost, o.wrecks, 'the paper prints every hull lost'); eq(l.brought, o.salv.reduce((s, v) => s + v, 0)); eq(l.neutral, o.neutral); }
        eq(l.rate, 2 + (o.Rt >> 1), 'the insurance rate follows the raiders');
      });
      st = nx;
    }
  }
});
test('the sheet never crosses out what really happened (two admirals)', () => {
  let weeks = 0;
  for (const e of S.eng.filter(x => x.rivals.length === 1 && /sheet/.test(feat(x))).slice(0, 14)) {
    const sc = G.scenario(S, e, [], 0, 0), r = playWith(sc, (s, st, a) => (a === 0 ? oracle(s, st, a) : G.think(s, st, a))), st = r.st;
    for (let w = 0; w < st.w; w++) {
      const res = G.reckonWeek(sc, st, w, 0, 1), truth = st.hist[w].P[1];
      truth.forEach((t, L) => { if (!res.bad.includes(L)) { ok(res.cells[L][t.E + ',' + t.R], e.id + ' week ' + (w + 1) + ' lane ' + L + ' crossed out the truth'); ok(res.caps[L][t.C], 'salvage crossed out'); } });
      ok(!res.bad.length || (sc.ghost && sc.ghost.w.includes(w)) || sc.f.fog, e.id + ': nothing fits only where something nobody did sank hulls');
      weeks++;
    }
  }
  ok(weeks > 40, 'looked at ' + weeks + ' weeks');
});
const tr = p => p.truth.map(x => x.join(',')).join('|');
function feat(e) { const w = S.wars.find(x => x.eng.includes(e.id)); return (w ? w.f || '' : '') + ' ' + (e.f || ''); }
test('the lost lane: a figure nothing explains, where the story says', () => {
  for (const e of S.eng.filter(x => (x.goals || []).some(g => g.k === 'ghost'))) {
    const sc = G.scenario(S, e, [], 0, 0); ok(sc.ghost && sc.ghost.w.length, e.id + ' has a ghost');
    const r = playWith(sc, (s, st, a) => (a === 0 ? oracle(s, st, a) : G.think(s, st, a)));
    const hit = sc.ghost.w.filter(w => w < r.st.w && G.reckonWeek(sc, r.st, w, 0, 1).bad.includes(sc.ghost.L));
    ok(hit.length > 0, e.id + ': the sheet finds the ghost in some week');
  }
});
test('72 exercises and a week of dailies: each has exactly one answer', () => {
  const seen = new Set();
  for (let i = 1; i <= G.PUZZLES; i++) {
    const p = G.puzzle(i); ok(p, 'exercise ' + i);
    const all = G.reckon(p.sc.lanes, p.st.hist.map((h, w) => ({ me: h.P[0], gz: p.st.gaz[w].lanes, nx: p.st.gaz[w + 1] ? p.st.gaz[w + 1].lanes : null, wx: p.sc.wx[w] })), { counts: p.counts, line: p.line }, !!p.st.gaz[0].rates, 3);
    eq(all.answers.length, 1, 'exercise ' + i + ' has one answer'); eq(all.answers[0], p.answer); eq(p.answer, tr(p), 'the answer is how the rival stood');
    seen.add(p.answer + p.counts.sloop);
  }
  ok(seen.size > 50, 'they differ');
  for (let d = 1; d <= 7; d++) { const day = '2027-01-0' + d, p = G.dailyPuzzle(day); ok(p && p.answer === tr(p), 'daily ' + day); eq(G.dailyPuzzle(day).answer, p.answer, 'the same day, the same puzzle'); }
});
test('the exercises get harder', () => {
  const a = G.puzzleSpec(1), z = G.puzzleSpec(G.PUZZLES);
  ok(!a.gale && !a.fog && z.gale && z.fog && z.n, 'weather and neutrals come later'); ok(G.fleetOf(z.fleet).length > G.fleetOf(a.fleet).length, 'the rival grows');
});
test('robots end their games, every habit, every strength', () => {
  for (const h of Object.keys(G.HABITS)) for (let s = 0; s <= 2; s++) {
    const st = G.play(duel('end' + h + s, h, s, 'honest', 1, { salvage: 1, letter: 1, repair: 1, line: 1, insure: 1, bribe: 1, flag: 1, fog: 1, letters: 1, spy: 1 }));
    eq(st.w, 8, h + ' ends'); ok(st.ledger.every(l => Number.isFinite(l.net)), h + ' keeps books');
  }
});
test('a stronger robot beats a weaker one with the same habit', () => {
  for (const h of ['accountant', 'silver', 'reader', 'turtle']) {
    let w = 0; const N = 24;
    for (let i = 0; i < N; i++) { const st = G.play(duel('sb' + i + h, h, 2, h, 0)); if (st.ledger[0].net > st.ledger[1].net) w++; }
    ok(w >= N * 0.7, h + ': ' + w + ' of ' + N);
  }
});
test('every habit beats random play', () => {
  for (const h of Object.keys(G.HABITS).filter(h => h !== 'random')) {
    let w = 0; const N = 16;
    for (let i = 0; i < N; i++) { const st = G.play(duel('vr' + i + h, h, 1, 'random', 1)); if (st.ledger[0].net > st.ledger[1].net) w++; }
    ok(w >= N * 0.6, h + ': ' + w + ' of ' + N);
  }
});
test('all 45 engagements can be won', () => {
  const lost = [];
  for (const e of S.eng) {
    let won = false;
    for (let t = 0; t < 3 && !won; t++) { const sc = G.scenario(S, e, [], 0, t); won = playWith(sc, (s, st, a) => (a === sc.adm.findIndex(x => x.human) ? oracle(s, st, a) : G.think(s, st, a))).met[0]; }
    if (!won) lost.push(e.id);
  }
  eq(lost, [], 'not won');
});
test('the same engagement plays the same way twice', () => {
  const e = S.eng[20], bot = (s, st, a) => G.think(s, st, a), a = G.play(G.scenario(S, e, [], 0, 0), bot), b = G.play(G.scenario(S, e, [], 0, 0), bot);
  eq(a.ledger, b.ledger); eq(a.gaz, b.gaz);
});
test('the campaign: 6 wars, 45 engagements, goals that read', () => {
  eq(S.wars.length, 6); eq(S.eng.length, 45);
  const ids = new Set(S.eng.map(e => e.id));
  S.wars.forEach(w => w.eng.forEach(id => ok(ids.has(id), w.id + ' names ' + id)));
  eq(S.wars.reduce((s, w) => s + w.eng.length, 0), 45, 'every engagement in one war');
  for (const e of S.eng) {
    const sc = G.scenario(S, e, ['sloop'], 0, 0);
    ok(sc.weeks >= 2 && sc.adm.length === e.rivals.length + 1, e.id);
    e.lanes.forEach(l => ok(S.lanes[l], e.id + ' lane ' + l));
    e.rivals.forEach(r => ok(S.admirals[r[0]], e.id + ' rival ' + r[0]));
    sc.goals.forEach(g => ok(G.goalText(sc, g).length > 3, e.id + ' goal ' + g.k));
  }
  const rivals = new Set(S.eng.flatMap(e => e.rivals.map(r => r[0]))); ok(rivals.size >= 10, rivals.size + ' rivals meet you');
  ok(S.eng.filter(e => e.rivals.length > 1).length >= 8, 'several against two or three');
});
test('every story reference exists', () => {
  const who = k => k === '' || k === 'paper' || S.people[k] || S.admirals[k];
  for (const id in S.scenes) S.scenes[id].forEach((x, i) => {
    if (Array.isArray(x)) { ok(who(x[0]), id + ' line ' + i + ': who is ' + x[0]); ok(typeof x[1] === 'string' && x[1].length); return; }
    if (x.ask) x.ask.forEach(o => { ok(S.scenes[o.go], id + ' goes to ' + o.go); if (o.need) ok(/^!?[a-z]+$/.test(o.need)); });
    else if (x.end) ok(S.endings[x.end], id + ' ends in ' + x.end);
    else throw new Error(id + ': a line of nothing');
  });
  S.wars.forEach(w => ok(S.scenes[w.intro], w.id + ' intro'));
  S.eng.forEach(e => { ok(S.scenes[e.id], e.id + ' has a scene'); ok(S.scenes[e.id + 'w'] || true); });
  const reached = new Set(); Object.values(S.scenes).forEach(l => l.forEach(x => { if (x.end) reached.add(x.end); }));
  eq([...reached].sort(), Object.keys(S.endings).sort(), 'every ending can be reached');
  Object.values(S.admirals).forEach(a => { ok(S.nations[a.nation], a.name); ok(G.HABITS[a.habit], a.name + ' habit'); ok(a.letters.length >= 3 && a.letters.every(l => l.includes('{lane}')), a.name + ' letters'); });
  ok(S.help.length >= 4 && S.help.length <= 8, 'help in 4 to 8 lines');
});
test('the story keeps its own words', () => {
  const all = JSON.stringify(S);
  ['Elara', 'Thorne', 'Blackwood', 'Raven', 'Evergreen', 'Whispering', 'colour', 'harbour', 'armour', 'honour', 'favour', 'grey'].forEach(w => ok(!new RegExp('\\b' + w, 'i').test(all), 'no ' + w));
  let words = 0;
  for (const id in S.scenes) { let run = 0; S.scenes[id].forEach(x => { if (Array.isArray(x)) { const k = x[1].split(/\s+/).length; ok(k <= 60, id + ' says ' + k + ' words at once'); words += k; } }); void run; }
  ok(words > 4000, words + ' words of story');
});
test('broken kept data never breaks the game', () => {
  const bad = [null, undefined, 7, 'x', [], { at: 'x', st: 5, best: [], fleet: ['line', 'boat', 3, 'line'], gold: -4, flags: 'y', read: null, ends: 9, pz: { a: 'b', 3: 99 }, d: [], won: NaN }, { at: 999, st: { e1: 7, e2: -1, zz: 'q' }, gold: 1e12 }];
  bad.forEach(b => {
    const c = G.clean(b);
    ok(Number.isInteger(c.at) && c.at >= 0 && c.at <= 45, 'at'); ok(Array.isArray(c.fleet) && c.fleet.every(t => G.TYPE[t]) && c.fleet.length <= 6, 'fleet');
    ok(c.gold >= 0 && c.gold < 1e6, 'gold'); Object.values(c.st).forEach(v => ok(v >= 1 && v <= 3, 'stars'));
    ok(c.fleet.filter(t => t === 'line').length <= 1, 'one ship of the line');
    eq(G.clean(c), c, 'clean twice is clean once');
    const sc = G.scenario(S, S.eng[Math.min(c.at, 44)], c.fleet, 0, 0); ok(sc.adm[0].fleet.length > 0);
  });
  const m = G.merge(G.clean({ at: 3, st: { e1: 2 }, pz: { 1: 1 } }), G.clean({ at: 5, st: { e1: 3, e4: 1 }, pz: { 2: 2 } }));
  eq(m.at, 5); eq(m.st, { e1: 3, e4: 1 }); eq(Object.keys(m.pz).length, 2);
  ok(JSON.stringify(G.clean({ at: 45, st: Object.fromEntries(S.eng.map(e => [e.id, 3])), pz: Object.fromEntries(Array.from({ length: 400 }, (x, i) => [i + 1, 3])), read: Object.fromEntries(Object.keys(S.scenes).map(k => [k, 1])) })).length < 190000, 'kept data stays small');
});
test('a scenario survives impossible orders without breaking', () => {
  const sc = G.scenario(S, S.eng[30], [], 0, 0), st = G.setUp(sc);
  const nx = G.resolve(sc, st, sc.adm.map((a, i) => st.fleets[i].map(() => 99)), sc.adm.map(() => Object.assign(G.blank(), { letter: 7, bribe: -3, repair: [99, 'x'] })));
  ok(nx.w === 1 && nx.ledger.every(l => Number.isFinite(l.net)));
});
console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
console.log(n + ' right');
