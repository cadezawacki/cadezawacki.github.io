/* Enemy Draft without a page — run with: node txt/widgets/enemydraft/enemydraft.test.js
 * The battle rules (the same every time, always over within the minute), the figures (none far too strong or useless),
 * drafting minds (a thinking draft beats a random one clearly), every campaign battle won by its stored picks played
 * through the real rules with the rival answering, every reference in the story, dailies, runs, and kept data. */
'use strict';
const assert = require('assert');
const G = require('./enemydraft.js');
const S = require('./enemydraft-story.js');
let n = 0;
const test = (name, fn) => { const t0 = Date.now(); fn(); n++; console.log('ok   ' + name + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)'); };
// a small seeded random for the test's own choices
function rng(seed) { let a = seed >>> 0 || 1; const r = () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; r.int = k => Math.floor(r() * k); return r; }
const randomDraft = (c, r) => { const s = G.newDraft(c); for (let w = G.turn(s); w; w = G.turn(s)) { const f = G.free(s); G.give(s, f[r.int(f.length)], w); } return s; };
const cfgOf = (r, theme) => ({ pool: G.randPool(r2(r), 12, theme), field: G.randField(r2(r), theme), foe: 6, shown: 1, seed: 't' + r.int(1e9) });
// the engine's own rng from a number, for randPool/randField
const K = { rng: s => { const r = rng(s); r.pick = a => a[r.int(a.length)]; r.shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = r.int(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }; return r; } };
function r2(r) { return K.rng(r.int(1e9) + 1); }

test('52 figures, each with a place, three facts and a picture name', () => {
  assert(G.UNITS.length >= 48, 'figures: ' + G.UNITS.length);
  G.UNITS.forEach(u => { const d = G.DEF[u]; assert(d.name && d.label && d.facts.length === 3 && d.hp > 0 && d.atk >= 0, u); assert(['front', 'flank', 'mid', 'back'].includes(d.want), u); d.facts.forEach(f => assert(f.length <= 70, u + ': ' + f)); });
  assert.equal(G.GROUNDS.length, 8); assert.equal(G.SKIES.length, 8);
});

test('a battle is the same every time and keeps to its limits', () => {
  const f = G.makeField(['meadow', 'road', 'river', 'mud', 'forest', 'hill'], 'rain', 0);
  const q = [['spear', 'archer', 'knight', 'cook', 'drummer', 'moths'], ['lancer', 'xbow', 'giant', 'witch', 'lantern', 'swords']];
  const a = G.battle(q, f, { rec: true }), b = G.battle(q, f, { rec: true });
  assert.deepEqual([a.win, a.t, a.left, a.frac], [b.win, b.t, b.left, b.frac]);
  assert.equal(JSON.stringify(a.frames[a.frames.length - 1]), JSON.stringify(b.frames[b.frames.length - 1]));
  assert(a.t <= 60.01 && (a.win === 0 || a.win === 1));
  const lines = G.decided(a, ['Your', 'Their']);
  assert(lines.length >= 1 && lines.length <= 3 && lines.every(x => typeof x === 'string' && x.length > 5));
});

test('300 random battles on random fields all end within the minute, most in 15–50 seconds', () => {
  const r = rng(7); let inside = 0, caps = 0;
  for (let i = 0; i < 300; i++) {
    const c = cfgOf(r, r.int(6)), s = randomDraft(c, r), res = G.battle(G.squads(s), c.field, {});
    assert(res.t <= 60.01, 'too long'); if (res.t >= 15 && res.t <= 50) inside++; if (res.t >= 59.9) caps++;
  }
  assert(inside >= 200, 'inside 15–50s: ' + inside); assert(caps <= 20, 'ran to the limit: ' + caps);
});

test('no figure far too strong or useless: each wins 25–75% of the random battles it is in', () => {
  const r = rng(11), seen = {}, won = {};
  for (let i = 0; i < 700; i++) {
    const c = cfgOf(r, 5), s = randomDraft(c, r), q = G.squads(s), res = G.battle(q, c.field, { fast: true });
    q.forEach((side, k) => side.forEach(u => { seen[u] = (seen[u] || 0) + 1; if (res.win === k) won[u] = (won[u] || 0) + 1; }));
  }
  const bad = G.UNITS.filter(u => seen[u] >= 20).map(u => [u, (won[u] || 0) / seen[u]]).filter(x => x[1] < 0.25 || x[1] > 0.75);
  assert(!bad.length, bad.map(x => x[0] + ' ' + Math.round(x[1] * 100) + '%').join(', '));
});

test('a thinking draft beats a random one clearly', () => {
  const r = rng(5); let good = 0, rand = 0; const N = 12;
  for (let i = 0; i < N; i++) {
    const c = cfgOf(r, i % 6);
    const s = G.newDraft(c);
    for (let w = G.turn(s); w; w = G.turn(s)) G.give(s, G.choose(s, 'you', { tries: 1 }), w);
    if (G.battle(G.squads(s), c.field, {}).win === 0) good++;
    if (G.battle(G.squads(randomDraft(c, r)), c.field, {}).win === 0) rand++;
  }
  assert(good - rand >= N * 0.3, 'thinking ' + good + ' vs random ' + rand + ' of ' + N);
});

test('the campaign: 6 lands, 50+ battles, every one reachable and at least 8 to a land', () => {
  const ids = Object.keys(S.nodes), inRows = [];
  assert.equal(S.lands.length, 6); assert(ids.length >= 50, 'battles: ' + ids.length);
  S.lands.forEach((l, i) => { const k = [].concat.apply([], l.rows); assert(k.length >= 8, l.name); k.forEach(id => { assert(S.nodes[id], 'no node ' + id); assert.equal(S.nodes[id].land, i); inRows.push(id); }); });
  assert.equal(new Set(inRows).size, ids.length, 'every battle in one row');
  assert(S.nodes[S.start]);
});

test('every story reference exists', () => {
  const people = S.people, units = G.DEF;
  Object.keys(S.letters).forEach(k => { const l = S.letters[k]; assert(people[l.from], k + ' from ' + l.from); assert(l.text.split(/\s+/).length <= 60, k + ' is long'); });
  Object.keys(S.nodes).forEach(id => {
    const nd = S.nodes[id];
    nd.pre.concat(nd.post).forEach(x => assert(S.letters[x], id + ' letter ' + x));
    nd.pool.split(' ').forEach(u => assert(units[u], id + ' figure ' + u));
    assert.equal(nd.strips.length, 6, id);
    nd.strips.forEach(t => { const m = /^([a-z]+)(?:\+([a-z]+)(\d)?)?$/.exec(t); assert(m && G.GROUND_NAME[m[1]] && (!m[2] || G.FEAT_NAME[m[2]]), id + ' strip ' + t); });
    assert(G.SKY_NAME[nd.sky], id + ' sky'); assert(['duchy', 'towns', 'both'].includes(nd.favor), id + ' favor');
    if (nd.ending) assert(S.endings[nd.ending], id + ' ending');
    if (nd.need) assert(S.needs[nd.need], id + ' need');
    const nf = nd.foe || 6; assert(nd.pool.split(' ').length >= nf * 2, id + ' pool too small');
  });
  Object.keys(S.endings).forEach(e => S.endings[e].letters.forEach(x => assert(S.letters[x], e + ' ' + x)));
  assert(Object.keys(S.endings).length >= 5);
  S.order.forEach(x => assert(S.letters[x]));
  const all = JSON.stringify(S);
  ['Elara', 'Thorne', 'Blackwood', 'Raven', 'Evergreen', 'Whispering', 'Shadowmere', 'tapestry'].forEach(w => assert(!all.includes(w), 'stock word ' + w));
});

test('every campaign battle is won by its stored picks at Normal, the rival answering as in play', () => {
  const t0 = Date.now(), slow = [];
  Object.keys(S.nodes).forEach(id => {
    const nd = S.nodes[id], cfg = G.nodeCfg(id, nd);
    assert(nd.sol, 'no stored picks for ' + id);
    const p = G.playPicks(cfg, nd.sol, 'normal');
    assert(p, id + ': a stored pick is not possible');
    assert.equal(p.res.win, 0, id + ' lost'); assert(G.goalMet(cfg.goal, p.res), id + ': goal not met');
  });
  assert(Date.now() - t0 < 25000);
});

test('a daily is the same for everyone on a day and differs from day to day', () => {
  const a = G.daily('2026-12-29'), b = G.daily('2026-12-29'), c = G.daily('2026-12-30');
  assert.deepEqual(a.pool, b.pool); assert.deepEqual(a.field, b.field); assert.equal(a.pool.length, 12);
  assert(JSON.stringify(a.pool) + JSON.stringify(a.field) !== JSON.stringify(c.pool) + JSON.stringify(c.field));
  const s = randomDraft(a, rng(3)); const res = G.battle(G.squads(s), a.field, {});
  assert(G.dailyScore(res) >= 0);
});

test('a run: twelve battles, wounded survivors, relics, bosses, and an end', () => {
  const r = rng(9);
  for (const rung of [1, 8, 20]) {
    let run = G.newRun(rung, 'seed' + rung), guard = 0;
    while (!run.over && guard++ < 30) {
      const c = G.runCfg(run);
      assert(c.pool.length >= 8 && c.foe < c.pool.length, 'pool');
      const s = G.newDraft(c);
      for (let w = G.turn(s); w; w = G.turn(s)) G.give(s, w === 'you' ? G.choose(s, 'you', { tries: 1 }) : G.free(s)[r.int(G.free(s).length)], w);
      const q = G.squads(s), mine = run.company.map(x => x.u).concat(q[0]);
      const res = G.battle([mine, q[1].concat(c.extra)], c.field, { boost: c.boost, relics: run.relics, wounds: [run.company.map(x => x.hp).concat(q[0].map(() => 1)), []] });
      run = G.runAfter(run, c, mine, res, res.win === 0);
      run.company.forEach(x => assert(x.hp > 0 && x.hp <= 1 && G.DEF[x.u]));
      assert(run.company.length <= 8);
      if (run.offer && run.offer.length) { assert(run.offer.length <= 3); run = Object.assign({}, run, { relics: run.relics.concat([run.offer[0]]), offer: null }); }
    }
    assert(run.over === 'won' || run.over === 'lost', 'run ended');
  }
  assert(G.BOSSES[3] && G.BOSSES[7] && G.BOSSES[11]);
});

test('broken data does not crash: unknown figures, junk nodes, junk saves', () => {
  const f = G.makeField(['meadow'], 'nope', 0);
  const res = G.battle([['spear', 'nobody', null], ['archer']], f, {});
  assert(res.win === 0 || res.win === 1);
  const odd = G.battle([['knight'], ['spear', 'giant']], { strips: [{ g: 'lava' }, null, { g: 'river', f: { k: 'dragon' } }], sky: 'purple' }, { rec: true });
  assert(odd.win === 0 || odd.win === 1);
  const c = G.nodeCfg('x', { pool: 'spear what archer', strips: ['lava', 'river+dragon', 7], sky: 'purple' });
  assert.equal(c.pool.length, 2); assert.equal(c.field.strips.length, 6); assert.equal(c.field.strips[0].g, 'meadow');
  assert.equal(G.playPicks(c, [99], 'normal'), null);
  const e = G.clean(null), j = G.clean({ camp: 'x', run: { best: 'lots' }, daily: { bad: 5, '2026-12-01': -3, '2026-12-02': 410 }, seen: { spear: 1, dragon: 1 }, stats: 7 });
  assert.deepEqual(e.camp.path, []); assert.deepEqual(j.daily, { '2026-12-02': 410 }); assert.deepEqual(Object.keys(j.seen), ['spear']); assert.equal(j.run.best, 1);
});

test('two devices that meet keep the same thing whichever way round', () => {
  const a = G.clean({ camp: { path: ['a1', 'a2'], done: { a1: 2, a2: 1 }, read: { 'a1.1': 1 } }, daily: { '2026-12-01': 300 }, run: { best: 4, wins: 1 } });
  const b = G.clean({ camp: { path: ['a1', 'a2', 'a3b'], done: { a1: 3, a3b: 1 }, end: { even: 1 } }, daily: { '2026-12-01': 500, '2026-12-02': 100 }, stats: { fights: 9, wins: 4 } });
  const x = G.merge(a, b), y = G.merge(b, a);
  assert.deepEqual(x, y); assert.deepEqual(x.camp.path, ['a1', 'a2', 'a3b']); assert.equal(x.camp.done.a1, 3); assert.equal(x.daily['2026-12-01'], 500); assert.equal(x.run.best, 4);
  assert.deepEqual(G.merge(G.clean(x), x), x);
});

console.log(n + ' right');
