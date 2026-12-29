// Crows: node txt/widgets/crows/crows.test.js
// The rules, every board won through the real rules, careless players losing, chance boards, and kept data of every kind.
'use strict';
const path = require('path');
const G = require(path.join(__dirname, 'crows.js'));
const K = require(path.join(__dirname, '..', '..', 'core', 'widget-kit.js'));
let right = 0, wrong = 0;
const ok = (name, cond, more) => { if (cond) right++; else { wrong++; console.log('WRONG  ' + name + (more ? '  ' + more : '')); } };
const t0 = Date.now();
const lv = (map, rivals, extra) => Object.assign({ id: 't', map, rivals: rivals || ['home'], rounds: 3 }, extra || {});
const at = (S, x, y) => y * S.w + x;
const stepAll = (S, dirs) => G.step(S, dirs, 'fly');

// ---------------------------------------------------------------- rules
{
  const S = G.build(lv(['....2', '.....', '.....', '.d...', '1....']));
  stepAll(S, [2, 0]);
  ok('an empty beak picks up what it lands on', S.birds[0].carry && S.birds[0].carry.k === 'd' && !S.items.length);
  stepAll(S, [6, 0]);
  ok('a full beak at home banks it', !S.birds[0].carry && S.sides[0].score === 6 && S.sides[0].bank === 'd');
}
{
  const S = G.build(lv(['....2', '.....', '..X..', '.....', '1....'], ['grab'], { carry: { 1: 'd' } }));
  S.birds[0].at = at(S, 1, 3);
  const T = G.build(lv(['....2', '.....', '..X..', '.....', '1....'], ['grab'], { carry: { 1: 'd' } }));
  T.birds[0].at = at(T, 1, 3);
  const ev = stepAll(T, [2, 6]);                           // me NE to (2,2)… the rival SW to (1,3): we swap places in the air
  ok('crossing in the air is a bump: beaks swap', T.birds[0].carry && T.birds[0].carry.k === 'd' && !T.birds[1].carry && ev.meets.length === 1 && ev.meets[0].air);
  const U = G.build(lv(['....2', '.....', '..X..', '.....', '1....'], ['grab'], { carry: { 1: 'd' } }));
  U.birds[0].at = at(U, 1, 2);
  stepAll(U, [3, 0]);
  ok('landing on a crow is a bump: beaks swap', U.birds[0].carry && U.birds[0].carry.k === 'd' && !U.birds[1].carry);
}
{
  const S = G.build(lv(['....2', '.....', '.T...', '.....', '1....'], ['grab'], { carry: { 1: 'd' } }));
  S.birds[1].at = at(S, 1, 2); S.birds[0].at = at(S, 0, 2);
  stepAll(S, [3, 0]);
  ok('nobody bumps in a tree', !S.birds[0].carry && S.birds[1].carry && S.birds[1].carry.k === 'd');
}
{
  const S = G.build(lv(['3...2', '.....', '..A..', '.....', '1...4'], ['grab', 'grab', 'grab'], { carry: { 0: 'r', 1: 'b', 2: 'd' } }));
  S.birds[1].at = at(S, 3, 2); S.birds[2].at = at(S, 2, 1); S.birds[3].at = at(S, 1, 2);
  const ev = stepAll(S, [0, 7, 5, 3]);
  ok('three on one square: a squabble, everything falls around', ev.meets[0].squabble && S.birds.every(b => !b.carry) && S.items.length === 3 && S.items.every(it => it.at !== at(S, 2, 2)));
}
{
  const S = G.build(lv(['....2', '.....', '..S..', '.....', '1....'], ['home'], { carry: { 0: 'r' } }));
  S.birds[0].at = at(S, 1, 3);
  stepAll(S, [3, 0]);                                       // (2,3): right below the scarecrow
  ok('next to the scarecrow you drop it', !S.birds[0].carry && S.items.some(it => it.k === 'r' && it.at === at(S, 2, 3)));
  stepAll(S, [7, 0]); stepAll(S, [3, 0]);
  ok('…and you can’t pick it up there', !S.birds[0].carry);
  ok('the scarecrow is no way through', G.dest(S, at(S, 2, 3), 1).to === at(S, 2, 3));
}
{
  const S = G.build(lv(['....2', '.....', '.C...', '.....', '1....']));
  const m = G.dest(S, at(S, 0, 2), 3);
  ok('a chimney lifts you one square further', m.to === at(S, 2, 2) && m.via === at(S, 1, 2));
  const P = G.build(lv(['....2', 'O....', '.....', '...O.', '1....']));
  ok('in one pipe, out of the other', G.dest(P, at(P, 0, 2), 1).to === at(P, 3, 3));
}
{
  const S = G.build(lv(['....2', '.....', '.....', '.....', '1....'], ['home'], { wind: '>', rounds: 2 }));
  G.play(S, { 0: [1, 1, 0] });
  ok('the wind pushes everybody after the round', S.birds[0].at === at(S, 1, 2));
}
{
  const S = G.build(lv(['....2', '.....', '..K..', '.....', '1....'], ['home'], { wake: 2, rounds: 4 }));
  ok('the cat sleeps at first', !G.catAwake(S) && !G.scary(S, at(S, 1, 1)));
  G.play(S, { 0: [0, 0, 0] });
  ok('…and wakes in its round', G.catAwake(S) && G.scary(S, S.cat.at + 1));
}
{
  const S = G.build(lv(['....2', '.....', '.....', '.....', '1....'], ['home'], { carry: { 0: 'e' }, rounds: 1 }));
  G.play(S, { 0: [1, 0, 0] });
  ok('an egg still in the beak at the end costs 4', S.over && S.sides[0].score === -4);
  const T = G.build(lv(['....2', '.....', '.....', 'e....', '1....'], ['home'], { rounds: 1 }));
  G.play(T, { 0: [1, 0, 0] });
  ok('an empty beak must take an egg too', T.birds[0].carry && T.birds[0].carry.k === 'e');
}
{
  const S = G.build(lv(['3...2', '.....', '..M..', '..e..', '1...4'], ['home', 'home', 'home']));
  const mag = S.birds.length - 1;
  S.birds[mag].at = at(S, 2, 2);
  G.step(S, S.birds.map((b, i) => (i === mag ? 5 : 0)));
  ok('the magpie leaves eggs alone', !S.birds[mag].carry);
}
{
  const S = G.build(lv(['....2', '.....', '.....', '.....', '1....'], ['home'], { keep: 2, drop: 'rd', rounds: 3 }));
  G.play(S, { 0: [0, 0, 0] });
  ok('new loot falls from the sky up to the board’s count', S.items.length === 2);
  ok('…on free roofs', S.items.every(it => S.t[it.at] === '.' && !S.birds.some(b => b.at === it.at)));
}
{
  const a = G.build(G.LEVELS[10]), b = G.build(G.LEVELS[10]);
  for (let r = 0; r < 3; r++) { G.play(a, { 0: [r % 9, 2, 6] }); G.play(b, { 0: [r % 9, 2, 6] }); }
  ok('the same flights give the same game', JSON.stringify(a) === JSON.stringify(b));
  const S = G.build(G.LEVELS[10]), plans = JSON.stringify(S.plans);
  G.play(G.copy(S), { 0: [3, 3, 3] }); G.play(G.copy(S), { 0: [7, 7, 7] });
  ok('the rivals decide before they see your flight', JSON.stringify(G.build(G.LEVELS[10]).plans) === plans);
}
{
  const S = G.build(lv(['....2', '.....', '.....', '.....', '1....'], ['copy'], { rounds: 3 }));
  G.play(S, { 0: [1, 3, 1] });
  ok('Echo flies your last flight', JSON.stringify(S.plans[1]) === JSON.stringify([1, 3, 1]));
}

// ---------------------------------------------------------------- every board
let ids = {};
G.LEVELS.forEach((l, i) => {
  ok('board ' + (i + 1) + ' has its own id', !ids[l.id]); ids[l.id] = 1;
  ok('board ' + (i + 1) + ' is square-ish and small', l.map.every(r => r.length === l.map[0].length) && l.map[0].length >= 5 && l.map[0].length <= 6 && l.map.length <= 6);
  const S = G.replay(l, l.sol || []), st = G.standing(S);
  ok('board ' + (i + 1) + ' (' + l.name + ') is won by its flights, with three stars', S.over && st.win && G.stars(l, S) === 3, st.mine + ' vs ' + st.best);
  ok('board ' + (i + 1) + ': two stars ask less than three', l.s && l.s[0] < l.s[1] && l.s[0] >= 1);
});
// careless players: one who never moves, one who flies by chance
let stay = 0, luck = 0, tries = 0;
G.LEVELS.forEach((l, i) => {
  if (i < 3) return;
  const S = G.build(l); while (!S.over) G.play(S, G.humanBirds(S).reduce((o, b) => { o[b] = [0, 0, 0]; return o; }, {}));
  if (G.standing(S).win) stay++;
  if (i < 9) return;
  for (let k = 0; k < 6; k++) {
    const r = K.rng(l.id + k), T = G.build(l);
    while (!T.over) G.play(T, G.humanBirds(T).reduce((o, b) => { o[b] = [r.int(9), r.int(9), r.int(9)]; return o; }, {}));
    tries++; if (G.standing(T).win) luck++;
  }
});
ok('staying at home wins no board from 4 on', stay === 0, stay + ' won');
ok('flying by chance hardly wins from board 10 on', luck <= tries * 0.05, luck + ' of ' + tries);
// the first boards are quick
ok('boards 1 to 3 are three rounds', G.LEVELS.slice(0, 3).every(l => l.rounds === 3));
ok('a game is at most six rounds', G.LEVELS.every(l => l.rounds >= 3 && l.rounds <= 6));

// ---------------------------------------------------------------- boards of chance
{
  let fine = 0, bad = '';
  for (let d = 0; d < 40; d++) {
    const day = K.dayOf(K.dayNo('2026-12-01') + d), l = G.dailyLevel(day), r = K.rng(day);
    try {
      const S = G.build(l);
      if (JSON.stringify(G.dailyLevel(day)) !== JSON.stringify(l)) throw new Error('not the same twice');
      while (!S.over) G.play(S, { 0: [r.int(9), r.int(9), r.int(9)] });
      if (S.sides.filter(x => !x.neutral).length !== 4 || S.round !== 5) throw new Error('odd game');
      fine++;
    } catch (e) { bad = day + ': ' + e.message; }
  }
  ok('forty dailies are made and played to the end', fine === 40, bad);
  const free = G.build(G.gen('party'), { humans: 3 });
  ok('a free game for three people has three people and a rival', free.sides.filter(s => s.human).length === 3 && free.sides.length === 4 && Object.keys(free.plans).length === 1);
}

// ---------------------------------------------------------------- kept data
{
  const old = { at: 17, st: { a1: 3, a2: 2, s5: 1 }, found: { a1: 1 }, read: { 'a1:b': 1 }, ch: { ch1: ['keep', 1] }, met: { gorse: 1 }, d: { '2026-12-29': 2 }, wins: { free: 4 } };
  const c = G.clean(old);
  ok('old data becomes a sound new state', c.v === 2 && !Object.keys(c.st).length && !Object.keys(c.d).length && c.free === 0);
  ok('stars of boards that exist stay', G.clean({ v: 2, st: { l1: 3, l2: 2, l99: 3, a1: 3 } }).st.l2 === 2 && !G.clean({ st: { l99: 3 } }).st.l99);
  [null, undefined, 7, 'x', [], { st: 5 }, { st: { l1: 'x', l2: -1, l3: 9, l4: 2.7 } }, { v: 2, d: { 'x': 3, '2026-01-01': 'a' }, free: 1e9 }].forEach((x, k) => {
    let c2; try { c2 = G.clean(x); } catch (e) { c2 = null; }
    ok('broken data ' + k + ' is taken', c2 && typeof c2.st === 'object' && c2.free >= 0 && Object.values(c2.st).every(v => v >= 1 && v <= 3));
  });
  const a = { v: 2, st: { l1: 3, l2: 1 }, d: { '2026-12-28': 5 }, free: 4 }, b = { v: 2, st: { l2: 2, l3: 1 }, d: { '2026-12-28': 9, '2026-12-29': 1 }, free: 2 };
  const canon = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((x, q) => { x[q] = v[q]; return x; }, {}) : v));
  ok('two devices merge to the better of both', canon(G.merge(a, b)) === canon(G.merge(b, a)) && G.merge(a, b).st.l2 === 2 && G.merge(a, b).d['2026-12-28'] === 9 && G.merge(a, b).free === 4);
  ok('the next board to play is the first not won', G.unlocked({ l1: 1, l2: 3 }) === 2 && G.unlocked({}) === 0);
}
{
  const S = G.build(G.LEVELS[4]); G.play(S, { 0: [1, 1, 1] });
  const good = JSON.parse(JSON.stringify({ v: 2, mode: 'level', idx: 4, S }));
  ok('a game left on goes on', !!G.cleanGame(good) && G.cleanGame(good).S.round === 1);
  ok('a game of the old version is let go', G.cleanGame({ mode: 'camp', idx: 3, S: { t: [], birds: [], items: [], sides: [] } }) === null);
  const broken = [null, 5, {}, { v: 2 }, { v: 2, mode: 'level', idx: 99, S }, { v: 2, mode: 'x', S }, Object.assign({}, good, { S: Object.assign({}, S, { t: [] }) }), Object.assign({}, good, { S: Object.assign({}, S, { birds: [{ at: 999, side: 0 }] }) })];
  ok('broken kept games are let go without a crash', broken.every(x => { try { return G.cleanGame(x) === null; } catch (e) { return false; } }));
}

console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : '') + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
if (wrong) process.exitCode = 1;
