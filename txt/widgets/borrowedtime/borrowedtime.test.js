/* Borrowed Time without a page — run with: node txt/widgets/borrowedtime/borrowedtime.test.js
 * The rules (costs, stains, numbers, soundings, the order on the track, events), every campaign expedition won by a
 * strong player against its rivals, hundreds of robot games (they end, no dead ends, seats even, stronger beats weaker),
 * the story's references, saved games played back, and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const G = require('./borrowedtime.js');
const ST = require('./borrowedtime-story.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + 's)' : '')); };
const robots = ['prue', 'dobbs', 'teodor', 'mina', 'kroo', 'sisters', 'hob', 'pike', 'nye'];
const seat = (c, lvl) => ({ kind: 'ai', char: c, lvl, kit: G.CHARS[c].kit || [], name: c });
// a tiny hand-made site for rule checks
function tiny(o) {
  const S = G.newGame({ site: Object.assign({ seed: 'tiny', region: 'quarry', w: 4, h: 4, dep: [3, 3], minors: 3, parts: 1, season: 40, events: [], rain: 0, robbers: 0 }, o || {}), seats: [seat('plain', 1), seat('plain', 1)] });
  return S;
}

test('a site is the same from the same seed, and every find sits in a real layer', () => {
  for (const r of G.REGIONS) {
    const a = G.makeSite({ seed: 'x', region: r, w: 7, h: 8, minors: 12, parts: 3, steles: 2, blocks: 2, lows: 10, roots: 3, lamps: 3 }), b = G.makeSite({ seed: 'x', region: r, w: 7, h: 8, minors: 12, parts: 3, steles: 2, blocks: 2, lows: 10, roots: 3, lamps: 3 });
    assert.deepEqual(a, b);
    assert.equal(a.T.filter(t => t.f && t.f.c === 'relic').length, 3);
    a.T.forEach(t => { if (t.f) { assert(t.f.d >= 0 && t.f.d < t.L.length); assert(!t.camp && !t.blk && !t.stele); } t.L.forEach(s => assert(G.SOIL[s], s)); });
    assert(a.T[a.camp].camp);
  }
});

test('costs: dig by hardness, brush two more, night one more, a bent spade two more', () => {
  const S = tiny(), p = S.P[0], t = S.site.T[5];
  t.L = ['loam', 'clay', 'rock']; t.x = 0; p.at = 5;
  assert.equal(G.digCost(S, p, t), 1); assert.equal(G.brushCost(S, p, t), 3);
  t.x = 2; assert.equal(G.digCost(S, p, t), 3); p.kit.push('pick'); assert.equal(G.digCost(S, p, t), 2);
  p.t = 18; assert(G.isNight(S, 18)); assert.equal(G.digCost(S, p, t), 3); p.kit.push('lantern'); assert.equal(G.digCost(S, p, t), 2);
  p.wear = 3; assert.equal(G.digCost(S, p, t), 4);
});

test('a stained layer holds the find; the spade chips it, the brush does not', () => {
  for (const how of ['dig', 'brush']) {
    const S = tiny(), t = S.site.T[5], pi = G.current(S), p = S.P[pi];
    S.site.T.forEach(u => { u.f = null; }); t.L = ['loam', 'loam', 'loam']; t.f = { id: 'm', c: 'pot', v: 3, d: 1 }; p.at = 5;
    assert(!G.stained(t));
    G.act(S, { k: 'dig' }); assert(G.stained(t), 'the layer with the find shows a stain');
    // the other player's turn may come between: play until it is this one's again
    while (G.current(S) !== pi) G.act(S, { k: 'wait' });
    G.act(S, { k: how }); assert.equal(p.bag.length, 1);
    assert.equal(p.bag[0].cond, how === 'brush' ? 2 : 1); assert.equal(G.valueOf(p.bag[0]), how === 'brush' ? 3 : 1);
  }
});

test('an opened pit counts the finds still buried around it', () => {
  const S = tiny(); S.site.T.forEach(u => { u.f = null; });
  S.site.T[0].f = { c: 'pot', v: 1, d: 2 }; S.site.T[2].f = { c: 'met', v: 1, d: 2 }; S.site.T[10].f = { c: 'bone', v: 1, d: 2 };
  assert.equal(G.count(S, 1), 2); assert.equal(G.count(S, 5), 3); assert.equal(G.count(S, 15), 1);
});

test('sounding and steles show what is under', () => {
  const S = tiny(), pi = G.current(S); S.P[pi].at = 5;
  G.act(S, { k: 'sound' });
  [1, 4, 5, 6, 9].forEach(i => assert(S.site.T[i].snd || !G.diggable(S.site.T[i])));
  assert(!S.site.T[0].snd);
  const S2 = G.newGame({ site: { seed: 'stele', region: 'quarry', w: 6, h: 6, minors: 6, parts: 1, steles: 1, events: [] }, seats: [seat('plain', 1), seat('plain', 1)] });
  const st = S2.site.T.findIndex(t => t.stele), q = G.current(S2); S2.P[q].at = st;
  G.act(S2, { k: 'read' }); assert.equal(S2.P[q].notes, 3);
  S2.site.T.forEach((t, j) => { if ((j % 6 === st % 6 || ((j / 6) | 0) === ((st / 6) | 0)) && G.diggable(t)) assert(t.snd); });
});

test('whoever has spent the least goes next; on a tie, whoever got there last', () => {
  const S = tiny(); S.P[0].at = 5; S.P[1].at = 6;
  assert.equal(G.current(S), 0);
  G.act(S, { k: 'wait' }); assert.equal(G.current(S), 1);            // 1 at 0h
  G.act(S, { k: 'wait' }); assert.equal(G.current(S), 1);            // both at 1h: 1 came last
  G.act(S, { k: 'dig' }); assert.equal(G.current(S), 0);
  assert.deepEqual(G.queue(S), [0, 1]);
});

test('the track: nightfall caves in deep pits without props, rain floods, robbers take the cheapest find, the train brings a tool', () => {
  const S = tiny({ events: [[3, 'rain'], [4, 'robbers'], [5, 'train', 'pump']], season: 30 }), pi = G.current(S), p = S.P[pi], t = S.site.T[5];
  S.site.T.forEach(u => { u.f = null; }); t.L = ['loam', 'loam', 'loam', 'loam']; t.x = 2; p.at = 5;
  p.bag = [{ c: 'pot', v: 3, cond: 2 }, { c: 'bead', v: 1, cond: 2 }];
  G.act(S, { k: 'pack' });
  assert(t.fl, 'rain floods'); assert.equal(p.bag.length, 1); assert.equal(p.bag[0].c, 'pot'); assert(p.kit.indexOf('pump') >= 0);
  const S2 = tiny(), q = G.current(S2), u = S2.site.T[9], v = S2.site.T[10];
  u.L = ['loam', 'loam', 'loam', 'loam']; u.x = 3; v.L = ['loam', 'loam', 'loam', 'loam']; v.x = 3; v.sh = 1; S2.P[q].at = 9;
  G.act(S2, { k: 'pack' });
  assert.equal(u.x, 2); assert.equal(u.L[2], 'rubble'); assert.equal(v.x, 3, 'props hold');
});

test('selling at camp buys hours back; packing up ends your season', () => {
  const S = tiny(), pi = G.current(S), p = S.P[pi];
  p.t = 10; S.P[1 - pi].t = 20; p.at = S.site.camp; p.bag = [{ c: 'pot', v: 3, cond: 2 }];
  G.act(S, { k: 'sell', i: 0 }); assert.equal(p.t, 8); assert.equal(p.bag.length, 0);
});

test('points: chipped finds half, relic parts, most parts, sets, notes, hours left', () => {
  const S = tiny(), p = S.P[0];
  p.bag = [{ c: 'pot', v: 3, cond: 2 }, { c: 'met', v: 3, cond: 1 }, { c: 'bone', v: 2, cond: 2 }, { c: 'relic', part: 0, v: 5, cond: 2 }]; p.notes = 2; p.t = 31;
  const s = G.score(S, 0);
  assert.deepEqual([s.finds, s.relic, s.credit, s.sets, s.notes, s.time], [6, 5, 3, 3, 2, 3]);
  assert.equal(G.sets([{ c: 'pot' }, { c: 'pot' }, { c: 'met' }, { c: 'met' }, { c: 'bone' }, { c: 'bead' }]), 2); assert.equal(G.sets([{ c: 'pot' }, { c: 'pot' }, { c: 'pot' }, { c: 'met' }, { c: 'bone' }, { c: 'bead' }]), 1);
});

test('the story: people, rivals, relics, tools, goals and kit all exist; lines are short', () => {
  const ids = new Set();
  assert.equal(ST.regions.length, 6); assert(ST.exps.length >= 40);
  let words = 0, longest = 0;
  const lines = b => b.forEach(x => { assert(ST.chars[x[0]], 'speaker ' + x[0]); const w = x[1].split(/\s+/).length; words += w; longest = Math.max(longest, w); assert(w <= 62, 'too long: ' + x[1]); });
  ST.exps.forEach((e, i) => {
    assert(!ids.has(e.id)); ids.add(e.id);
    assert(ST.regions[e.r] && e.site.region === ST.regions[e.r].id);
    assert(e.riv.length >= 1 && e.riv.length <= 3); e.riv.forEach(c => { assert(ST.chars[c], c); assert(G.CHARS[c], c); });
    assert(['brush', 'read', 'parts', 'sell', 'shore', 'intact', 'notes', 'sets', 'nochip', 'relic', 'time', 'margin'].indexOf(e.goal.k) >= 0, e.goal.k);
    if (e.goal.k === 'read') assert(e.site.steles > 0, e.id + ' has stones to read');
    if (e.kit) assert(G.KIT[e.kit], e.kit);
    if (e.site.tool) assert(ST.tools[e.site.tool], e.site.tool);
    assert(e.relic && e.relic.name && e.relic.d && G.REGION[e.site.region]);
    assert(['lamp', 'mask', 'bowl', 'figure', 'mirror', 'torc', 'horn', 'crown', 'wheel', 'hand', 'bob', 'key', 'case', 'spring'].indexOf(e.relic.draw) >= 0, e.relic.draw);
    assert(['bronze', 'gold', 'silver', 'jade', 'bone', 'clay', 'salt', 'iron', 'glass'].indexOf(e.relic.pal) >= 0, e.relic.pal);
    assert(e.site.w <= 8, 'fits a phone'); lines(e.pre); lines(e.post);
    if (e.boss) assert(e.riv.indexOf(e.boss) >= 0);
  });
  assert.equal(ST.exps.filter(e => e.reck).length, 6);
  ST.regions.forEach(r => { assert(ST.finds[r.id]); G.CATS.forEach(c => assert(ST.finds[r.id][c] && ST.finds[r.id][c].length === 2)); assert.equal(ST.exps.filter(e => e.site.region === r.id).length, 7); });
  assert.deepEqual(Object.keys(G.KIT).filter(k => !ST.exps.some(e => e.kit === k)), [], 'every tool can be earned');
  ST.endings.forEach(en => lines(en.lines));
  Object.keys(ST.chars).forEach(c => { if (c !== 'note') assert(ST.chars[c].name && ST.chars[c].bio, c); });
  const people = Object.keys(G.CHARS).filter(c => c !== 'plain'); assert(people.length >= 10);
  console.log('     ' + ST.exps.length + ' expeditions, ' + words + ' words of story, longest line ' + longest + ' words');
});

test('every expedition can be won: a strong player beats its rivals at Normal', () => {
  const lost = [];
  ST.exps.forEach(e => {
    const su = G.expSetup(Object.assign({}, e, { salt: ST.salts[e.id] || 0 }), { kit: [] }, 1);
    su.seats[0].kind = 'ai'; su.seats[0].lvl = 2; su.seats[0].char = 'plain';
    const S = G.playOut(G.newGame(su), { seed: 'c' });
    if (!G.starsOf(S, e.goal, 0)) lost.push(e.id);
  });
  assert.deepEqual(lost, []);
});

test('300 robot games: they always end, never get stuck, and no seat wins far more than its share', () => {
  const wins = { 2: [0, 0], 3: [0, 0, 0], 4: [0, 0, 0, 0] }; let stuck = 0, slow = 0, turns = 0;
  for (let g = 0; g < 300; g++) {
    // the same rivals sit in every order, so a strong character cannot hide in one seat
    const np = 2 + g % 3, j = g / 3 | 0, rot = j % np, seats = [];
    for (let k = 0; k < np; k++) seats.push(seat(robots[((j / np | 0) + k * 4) % 9], 1));
    const sts = seats.slice(rot).concat(seats.slice(0, rot));
    const S = G.newGame(G.freeSetup({ seed: 'g' + g, region: G.REGIONS[g % 6], size: ['s', 'm', 'l'][(g / 6 | 0) % 3], events: g % 7 !== 0, seats: sts }));
    for (let guard = 0; guard < 1500 && !S.over; guard++) {
      const t0 = Date.now(), a = G.think(S, { seed: g }); slow = Math.max(slow, Date.now() - t0);
      if (!G.act(S, a)) { stuck++; G.act(S, { k: 'pack' }); }
    }
    assert(S.over, 'game ' + g + ' ended');
    turns += S.turn; wins[np][G.ranking(S)[0]]++;
  }
  assert.equal(stuck, 0, 'robots always chose a legal move');
  assert(slow < 400, 'a robot decides in ' + slow + 'ms');
  [2, 3, 4].forEach(np => { const w = wins[np], fair = w.reduce((a, b) => a + b, 0) / np; w.forEach(x => assert(x < fair * 1.6, np + ' players: ' + w.join('/'))); });
  console.log('     wins by seat: 2p ' + wins[2].join('/') + ', 3p ' + wins[3].join('/') + ', 4p ' + wins[4].join('/') + '; ' + (turns / 300).toFixed(0) + ' turns a game; slowest decision ' + slow + 'ms');
});

test('stronger beats weaker: Hard over Normal, Normal over Relaxed', () => {
  const duel = (a, b, N) => { let w = 0; for (let g = 0; g < N; g++) { const f = g % 2, lv = f ? [b, a] : [a, b]; const S = G.playOut(G.newGame(G.freeSetup({ seed: 'd' + g, region: G.REGIONS[g % 6], size: ['s', 'm', 'l'][g % 3], seats: [seat('plain', lv[0]), seat('plain', lv[1])] })), { seed: g }); if (G.ranking(S)[0] === (f ? 1 : 0)) w++; } return w / N; };
  const hn = duel(2, 1, 90), ne = duel(1, 0, 90);
  console.log('     Hard beats Normal ' + Math.round(hn * 100) + '%, Normal beats Relaxed ' + Math.round(ne * 100) + '%');
  assert(hn > 0.55 && ne > 0.6);
});

test('a saved game played back is the same game', () => {
  const e = ST.exps[20], su = G.expSetup(Object.assign({}, e, { salt: ST.salts[e.id] }), { kit: ['brush'] }, 1);
  const S = G.newGame(JSON.parse(JSON.stringify(su))); S.P[0].kind = 'ai';
  for (let k = 0; k < 40 && !S.over; k++) G.act(S, G.think(S, { seed: 'r' }));
  const R = G.replay(su, JSON.parse(JSON.stringify(S.log)));
  assert.deepEqual(R.P.map(p => [p.t, p.at, p.bag.length, p.notes]), S.P.map(p => [p.t, p.at, p.bag.length, p.notes]));
  assert.deepEqual(R.site.T.map(t => t.x), S.site.T.map(t => t.x));
  assert.doesNotThrow(() => G.replay(su, [{ k: 'nonsense' }, { k: 'walk', to: -4 }, null, { k: 'sell', i: 99 }]));
});

test('the daily dig is one site for everybody', () => {
  assert.deepEqual(G.dailySetup('2026-12-29'), G.dailySetup('2026-12-29'));
  assert.notDeepEqual(G.newGame(G.dailySetup('2026-12-29')).site.T, G.newGame(G.dailySetup('2026-12-30')).site.T);
  for (let d = 1; d <= 10; d++) { const S = G.newGame(G.dailySetup('2027-01-' + String(d).padStart(2, '0'))); S.P[0].kind = 'ai'; S.P[0].lvl = 1; G.playOut(S, {}); assert(S.over); }
});

test('two devices: the best of both, whoever is first; broken data gives a clean start', () => {
  const a = G.clean({ ex: { q1: 2, q2: 1, 'bad id!': 3 }, best: { q1: 20 }, cab: { 'r-q1': 1, 'f-quarry-pot': 3 }, kit: ['brush', 'laser'], pick: ['brush', 'pick'], end: { wind: 1 }, seen: { q1: 1 }, d: { '2026-12-28': 14, nope: 3 }, st: { games: 4, wins: 2 } });
  const b = G.clean({ ex: { q1: 3, q3: 1 }, best: { q1: 18, q3: 9 }, cab: { 'r-q1': 2 }, kit: ['props'], pick: [], end: { hide: 1 }, seen: { q2: 1 }, d: { '2026-12-28': 16 }, st: { games: 5 } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, a));
  assert.deepEqual(m.ex, { q1: 3, q2: 1, q3: 1 }); assert.equal(m.best.q1, 20); assert.deepEqual(m.kit, ['brush', 'props']); assert.equal(m.d['2026-12-28'], 16); assert.equal(m.cab['r-q1'], 2);
  assert.deepEqual(a.pick, ['brush']);
  [null, 5, 'x', [], { ex: 'no', kit: 7, st: null, cab: [1, 2] }].forEach(x => { const c = G.clean(x); assert.deepEqual(Object.keys(c).sort(), ['best', 'cab', 'd', 'end', 'ex', 'kit', 'pick', 'seen', 'st']); });
});

console.log(n + ' right');
