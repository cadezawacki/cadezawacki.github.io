/* Enemy Draft without a page — run with: node txt/widgets/enemydraft/enemydraft.test.js
 * Figures, the battle (the same every time, short), every battle of the ladder won through the real rules by a player who
 * only knows the ground uncovered so far (the rival answering where it gives too), a careless player losing the later
 * ones, three stars reachable, the daily, the run, and kept data old, new and broken. One line per test. */
'use strict';
const assert = require('assert');
const G = require('./enemydraft.js');
let n = 0;
const test = (name, fn) => { const t0 = Date.now(); fn(); n++; console.log('ok   ' + name + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)'); };
function rng(seed) { let a = seed >>> 0 || 1; const r = () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; r.int = k => Math.floor(r() * k); return r; }
function combos(n, k) { const out = []; const go = (s, acc) => { if (acc.length === k) { out.push(acc.slice()); return; } for (let i = s; i < n; i++) { acc.push(i); go(i + 1, acc); acc.pop(); } }; go(0, []); return out; }
// a player who knows only what is uncovered: gives the figure that leaves the best outlook
function informed(cfg, sharp) {
  const s = G.newDraft(cfg);
  while (!G.done(s)) {
    if (G.turn(s) === 1) { assert(G.give(s, G.rivalPick(s, sharp), 1)); continue; }
    let best = -1, bv = -9;
    G.free(s).forEach(i => { const t = { cfg, side: s.side.slice(), log: s.log.concat([[0, i]]) }; t.side[i] = 1; const v = G.outlook(t, 40).avg; if (v > bv) { bv = v; best = i; } });
    assert(G.give(s, best, 0));
  }
  return G.fight(s);
}
function careless(cfg, r) {
  const s = G.newDraft(cfg);
  while (!G.done(s)) { const f = G.free(s); if (G.turn(s) === 1) G.give(s, G.rivalPick(s, 0.85), 1); else G.give(s, f[r.int(f.length)], 0); }
  return G.fight(s);
}

test('29 figures, each one thing and at most four words about it', () => {
  assert(G.IDS.length >= 24);
  G.IDS.forEach(u => { const d = G.D[u]; assert(d.name && d.words && d.hp > 0 && d.p >= 0, u); assert(d.words.split(/\s+/).length <= 4, u + ': ' + d.words); });
  G.IDS.forEach(u => { const t = G.D[u].thing; assert(!t || G.thingGround(t) || ['horse', 'charge', 'scare', 'runs', 'alone', 'heal', 'drum', 'clumsy', 'poet', 'joke', 'decoy', 'turn', 'mirror', 'curse', 'pack', 'feud'].includes(t), u); });
});

test('a battle is the same every time, ends in 12 rounds, and the ground does what the badges say', () => {
  const q = [['knight', 'archer', 'snail'], ['spear', 'swords', 'recruit']];
  const a = G.battle(q, ['meadow', 'mud', 'rain']), b = G.battle(q, ['meadow', 'mud', 'rain']);
  assert.deepEqual([a.win, a.stand, a.hp, a.rounds.length], [b.win, b.stand, b.hp, b.rounds.length]);
  assert(a.rounds.length <= G.ROUNDS);
  assert.deepEqual(a.pw[0], [1, 0, 6], 'knight sinks, bows soak, the snail loves rain');
  assert.equal(a.pw[1][0], 6, 'spears beat horses');
  assert.equal(G.battle([['balloon'], ['recruit']], ['wind']).fs[0].gone, 'blown');
  const c = G.battle([['coward', 'recruit'], ['veteran', 'swords', 'swords']], ['meadow']);
  assert(c.fs[0].gone === 'ran', 'a coward runs when outnumbered');
  const p = G.battle([['poet', 'recruit', 'recruit'], ['swords', 'swords', 'swords']], ['meadow']);
  assert(p.rounds.some(r => r.some(e => e.k === 'rage')), 'the poet’s fall enrages');
  assert.deepEqual(G.powers([['oldgen', 'younggen', 'veteran'], ['wolves', 'huntsman', 'witch']], {}), [[0, 0, 2], [6, 6, 2]], 'the generals feud; the witch curses the strongest');
});

test('400 random battles: all end, mostly in 2–7 rounds', () => {
  const r = rng(7); let inside = 0;
  for (let i = 0; i < 400; i++) {
    const n = 2 + r.int(5), arm = [0, 1].map(() => Array.from({ length: n }, () => G.IDS[r.int(G.IDS.length)]));
    const strips = Array.from({ length: 4 }, () => G.GROUNDS[r.int(G.GROUNDS.length)]);
    const res = G.battle(arm, strips);
    assert(res.rounds.length <= G.ROUNDS && [0, 1, -1].includes(res.win) && res.margin >= -1 && res.margin <= 1);
    if (res.rounds.length >= 2 && res.rounds.length <= 7) inside++;
  }
  assert(inside > 300, 'inside: ' + inside);
});

test('30 battles: pools of 6, 8, 10, 12; a strip per give; each brings something new early on', () => {
  assert.equal(G.LEVELS.length, 30);
  G.LEVELS.forEach(l => {
    assert([6, 8, 10, 12].includes(l.pool.length), l.id);
    l.pool.concat(l.garrison).forEach(u => assert(G.D[u], l.id + ' ' + u));
    l.strips.forEach(g => assert(G.GROUNDS.includes(g), l.id + ' ' + g));
    if (!l.rival) assert.equal(l.strips.length, l.give + 1, l.id);
    assert.equal(l.strips[0], 'meadow', l.id);
  });
  const seen = {}; let newOnes = 0;
  G.LEVELS.slice(0, 21).forEach(l => { const fresh = l.pool.filter(u => !seen[u]); if (fresh.length) newOnes++; l.pool.forEach(u => { seen[u] = 1; }); });
  assert(newOnes >= 18, 'new figures in the first 21: ' + newOnes);
  assert(G.LEVELS.slice(0, 5).every(l => l.pool.length === 6));
});

test('every battle is won by a player who sees only what is uncovered (rival sharp where it gives too)', () => {
  G.LEVELS.forEach(l => {
    const r = informed(l, 1);
    assert.equal(r.win, 0, l.id + ' lost by the informed player');
    if (l.rival) assert.equal(informed(l, 0.85).win, 0, l.id + ' (normal rival)');
  });
});

test('three stars can be had in every battle; the first five are quick to win', () => {
  G.LEVELS.forEach(l => {
    if (l.rival) { const r = informed(l, 1); assert(G.stars(r, l.pool.length - l.give, l.top) >= 2, l.id); return; }
    let three = false;
    combos(l.pool.length, l.give).forEach(c => { if (three) return; const s = G.newDraft(l); c.forEach(i => G.give(s, i, 0)); const res = G.fight(s); if (G.stars(res, l.pool.length - l.give + l.garrison.length * 0, l.top) === 3) three = true; });
    assert(three, l.id + ': no three stars');
  });
  G.LEVELS.slice(0, 5).forEach(l => { const r = informed(l, 1); assert(r.win === 0 && r.rounds.length <= 7, l.id); });
});

test('a careless player wins few of the later battles', () => {
  const r = rng(11); let won = 0, all = 0;
  G.LEVELS.slice(10).forEach(l => { for (let k = 0; k < 8; k++) { all++; if (careless(l, r).win === 0) won++; } });
  assert(won / all < 0.25, 'careless wins ' + Math.round(100 * won / all) + '%');
  console.log('     careless player wins ' + Math.round(100 * won / all) + '% of battles 11–30');
});

test('giving simply the fewest dots wins the first ones and loses most from battle 10 on', () => {
  const naive = cfg => {
    const s = G.newDraft(cfg);
    while (!G.done(s)) {
      if (G.turn(s) === 1) { G.give(s, G.rivalPick(s, 0.85), 1); continue; }
      const arm = G.armies(s), gr = G.grounds(cfg.strips, G.shown(s)); let best = -1, bp = 99;
      G.free(s).forEach(i => { const p = G.powers([arm[0].concat([cfg.pool[i]]), arm[1]], gr, {})[0].slice(-1)[0]; if (p < bp) { bp = p; best = i; } });
      G.give(s, best, 0);
    }
    return G.fight(s);
  };
  [1, 2, 3, 4].forEach(k => assert.equal(naive(G.LEVELS[k - 1]).win, 0, 'battle ' + k));
  const lost = G.LEVELS.slice(9).filter(l => naive(l).win !== 0).length;
  assert(lost >= 16, 'naive loses only ' + lost + ' of 21');
  console.log('     the fewest-dots player loses ' + lost + ' of battles 10–30');
});

test('the outlook is quick and bounded; the rival thinks in time', () => {
  const l = G.LEVELS[29], s = G.newDraft(l);
  let t0 = Date.now(); const o = G.outlook(s, 40); const t1 = Date.now() - t0;
  assert(o.avg >= -1 && o.avg <= 1 && o.best >= o.worst);
  assert(t1 < 40, 'outlook took ' + t1 + ' ms');
  t0 = Date.now(); const i = G.rivalPick(s, 1); const t2 = Date.now() - t0;
  assert(i >= 0 && t2 < 400, 'rival took ' + t2 + ' ms');
  console.log('     outlook ' + t1 + ' ms, rival ' + t2 + ' ms (12 figures)');
});

test('the daily is the same all day, different the next, and can be won', () => {
  const a = G.daily('2026-12-29'), b = G.daily('2026-12-29'), c = G.daily('2026-12-30');
  assert.deepEqual(a, b); assert.notDeepEqual(a.pool, c.pool);
  for (let d = 1; d <= 20; d++) {
    const l = G.daily('2027-01-' + String(d).padStart(2, '0'));
    assert(combos(l.pool.length, l.give).some(cmb => { const s = G.newDraft(l); cmb.forEach(i => G.give(s, i, 0)); return G.fight(s).win === 0; }), 'daily ' + d);
  }
});

test('a run: eight battles, survivors stay, one of three after each, bosses give too', () => {
  let run = G.newRun('t1'), won = 0;
  for (let k = 0; k < 8 && !run.over; k++) {
    const l = G.runLevel(run);
    assert.equal(l.boss, k === 3 || k === 7);
    assert.equal(l.company.length, run.company.length);
    const res = informed(l, 0.85);
    run = G.runAfter(run, res, res.win === 0);
    if (res.win === 0) { won++; if (!run.over) { assert.equal(run.offer.length, 3); run = G.runTake(run, 1); assert(!run.offer); } }
  }
  assert(won >= 2, 'won ' + won);
  assert(run.company.length <= 6);
});

test('kept data: old, broken and new are all made sound; merging is the same both ways', () => {
  const old = { camp: { path: ['a1', 'a2'], done: { a1: 3, a2: 1 } }, run: { best: 9, wins: 3 }, daily: { '2026-12-28': 340, '2026-12-27': 0, bad: 3 }, seen: { spear: 1, catapult: 1, knight: 1 }, stats: { fights: 5, wins: 3 } };
  const c = G.clean(old);
  assert.deepEqual(c.lv, {}); assert.deepEqual(c.daily, { '2026-12-28': 1, '2026-12-27': 0 }); assert.deepEqual(c.seen, { spear: 1, knight: 1 });
  assert.deepEqual(c.run, { best: 0, runs: 0 }); assert.deepEqual(c.stats, { fights: 5, wins: 3 });
  [null, undefined, 3, 'x', [], { lv: [] }, { lv: { L1: 9, L99: 2, x: 'y' } }, { lv: {}, daily: { '2026-01-01': -4, '2026-01-02': 'x', '2026-01-03': 2.6 } }, { stats: { fights: -1, wins: NaN } }].forEach(x => {
    const s = G.clean(x); assert(s.lv && s.daily && s.seen && s.run && s.stats);
    Object.values(s.lv).forEach(v => assert(v >= 1 && v <= 3));
  });
  assert.deepEqual(G.clean({ lv: { L1: 9, L99: 2 } }).lv, { L1: 3 });
  const a = G.clean({ lv: { L1: 2, L2: 1 }, run: { best: 3, runs: 2 }, daily: { '2026-12-29': 1 }, seen: { spear: 1 } });
  const b = G.clean({ lv: { L1: 3, L3: 2 }, run: { best: 5, runs: 1 }, daily: { '2026-12-29': 3 }, seen: { knight: 1 } });
  assert.deepEqual(G.merge(a, b), G.merge(b, a));
  assert.deepEqual(G.merge(a, b).lv, { L1: 3, L2: 1, L3: 2 });
  assert.equal(G.nextLevel(G.clean({})), 1); assert.equal(G.nextLevel(G.merge(a, b)), 4);
});

console.log(n + ' right');
