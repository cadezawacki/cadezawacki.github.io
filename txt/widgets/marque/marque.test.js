// Letters of Marque: rules, captains, puzzles and kept data, without a page.   node txt/widgets/marque/marque.test.js
'use strict';
const G = require('./marque.js');
const K = require('../../core/widget-kit.js');
let right = 0, wrong = 0;
const ok = (v, label) => { if (v) { right++; console.log('ok    ' + label); } else { wrong++; console.log('WRONG ' + label); } };
const t0 = Date.now();
const { GUARD: Gd, RAID: Rd, SALV: Sv } = G;

// ---- the rules
{
  const r = G.resolve([1, 2, 3], [['s', 's'], ['s']], [[[2, Gd], [0, Rd]], [[2, Rd]]]);
  ok(r.lanes[2].take[1] === 0 && r.gain[0] === 1 + 1 && r.lanes[0].take[0] === 1, 'a guard as strong as the raid sinks it (a coin), a raid on no guard takes the cargo');
  const r2 = G.resolve([1, 2, 3], [['f'], ['s', 's']], [[[1, Rd]], [[1, Gd], [0, Sv]]]);
  ok(r2.lanes[1].take[0] === 1 && r2.gain[0] === 2 && r2.gain[1] === 0, 'a frigate beats one guard');
  const r3 = G.resolve([1, 2, 3], [['s', 't'], ['s']], [[[0, Gd], [0, Gd]], [[0, Rd]]]);
  ok(r3.lanes[0].lifted[0] === 1 && r3.gain[0] === 2, 'a tender salvages whatever it was told (a sunk raider: one coin)');
  const r4 = G.resolve([1, 2, 3], [['c'], ['s']], [[[0, Rd]], [[2, Rd]]]);
  ok(r4.pos[0][0][0] === 2 && r4.lanes[2].take[1] === 0 && r4.moved[0].length === 1, 'a cutter rushes to the lane that is raided');
  const r5 = G.resolve([1, 2, 3], [['x'], ['s', 's']], [[[2, Gd]], [[2, Gd], [2, Gd]]]);
  ok(r5.lanes[2].take[0] === 1 && r5.sunk.some(q => q[0] === 0), 'a fireship beats two guards and burns');
  const r6 = G.resolve([1, 2, 3], [['l'], ['s', 's']], [[[1, Gd]], [[1, Gd], [0, Sv]]]);
  const s6 = G.seen([['l'], ['s', 's']], r6, 0);
  ok(s6[1].startsWith('s0') && s6[0].startsWith('|'), 'a lookout sees an idle guard in its lane; an idle salvager elsewhere stays unseen');
  const r7 = G.resolve([1, 2, 3], [['s'], ['s']], [[[0, Rd]], [[1, Gd]]], [1, 0]);
  ok(r7.gain[0] === 2 && r7.read[0] === 1, '“Read you!” doubles a round that was won');
  const r8 = G.resolve([1, 2, 3], [['s'], ['s']], [[[0, Gd]], [[1, Rd]]], [1, 0]);
  ok(r8.gain[1] === 4 && r8.read[0] === -1, 'and doubles the rival’s when it was lost');
  ok(G.placements(['s', 's', 'f']).length === 45 * 9 && new Set(G.placements(['s', 's', 'f']).map(o => G.canon(['s', 's', 'f'], o))).size === 405, 'every placement once, ships of a type alike');
}

// ---- captains: the player who has read the habit wins every one; a careless one loses the later ones
function game(cap, who, diff, seed, extra) {
  const m = G.match(Object.assign({ kind: 'cap', cap, seed, diff }, extra)), r = K.rng('p:' + seed);
  while (!m.over) {
    const th = G.captainOrders(m);
    const mine = who === 'reader' ? G.bestAgainst(m, th) : m.fleets[0].map(() => [r.int(3), r.int(3)]);
    if (who === 'reader' && m.round >= 1) m.bet[0] = 1;
    G.play(m, [mine, th]);
    if (m.round > 9) break;
  }
  return m;
}
{
  let all = 0, n = 0, worst = 99, rounds = [];
  G.CAPTAINS.forEach((c, i) => [0, 1, 2].forEach(d => { for (let k = 0; k < 2; k++) { const m = game(c, 'reader', d, 'c' + i + d + k, { n: i + 1 }); n++; if (m.over === 'won') all++; rounds.push(m.round); } }));
  ok(all === n, 'who reads the captain right wins every match: ' + all + ' of ' + n);
  const lazy = []; G.CAPTAINS.slice(9).forEach((c, i) => { let w = 0; for (let k = 0; k < 12; k++) if (game(c, 'random', 1, 'r' + i + ':' + k, { n: i + 10 }).over === 'won') w++; lazy.push(w); });
  ok(Math.max(...lazy) <= 6 && lazy.reduce((a, b) => a + b, 0) / (lazy.length * 12) < 0.3, 'a careless player wins few matches against captains 10–24: ' + lazy.join(' ') + ' of 12 each');
  const turtle = G.CAPTAINS.slice(2).map((c, i) => { let w = 0; for (let k = 0; k < 6; k++) { const m = G.match({ kind: 'cap', n: i + 3, cap: c, seed: 't' + k, diff: 1 }); while (!m.over) G.play(m, [m.fleets[0].map((t, j) => [j % 3, Gd]), G.captainOrders(m)]); if (m.over === 'won') w++; } return w; });
  ok(turtle.every(w => w === 0), 'guarding everything every round wins against no captain from 3 on');
  const first = []; for (let k = 0; k < 40; k++) { const m = game(G.CAPTAINS[0], 'random', 1, 'f' + k, { n: 1 }); first.push(m.over === 'won'); }
  ok(first.filter(Boolean).length >= 8, 'but the first captain is beaten by chance too, now and then: ' + first.filter(Boolean).length + ' of 40');
  let len = 0, ends = true; for (let k = 0; k < 60; k++) { const m = game(G.CAPTAINS[k % 24], 'random', k % 3, 'e' + k, { n: k % 24 + 1 }); len = Math.max(len, m.round); ends = ends && !!m.over; }
  ok(ends && len <= 9, 'every match ends, in at most nine rounds');
  // the same moves, the same match (that is how a match is kept)
  const a = G.match({ kind: 'cap', n: 7, cap: G.CAPTAINS[6], seed: 'same', diff: 1 }), b = G.match({ kind: 'cap', n: 7, cap: G.CAPTAINS[6], seed: 'same', diff: 1 }), r = K.rng('mv');
  const inputs = []; while (!a.over) { const mine = a.fleets[0].map(() => [r.int(3), r.int(3)]), th = G.captainOrders(a); inputs.push([mine, th]); G.play(a, [mine, th]); }
  inputs.forEach(x => G.play(b, x));
  ok(K.same(a.score, b.score) && G.captainOrders(G.match({ kind: 'cap', n: 7, cap: G.CAPTAINS[6], seed: 'same', diff: 1 })).join() === inputs[0][1].join(), 'a match played again from its moves comes out the same');
  // a fireship burns once
  const f = G.match({ kind: 'cap', n: 10, cap: G.CAPTAINS[9], seed: 'fire', diff: 1 }), xi = f.fleets[0].indexOf('x');
  const o = f.fleets[0].map((t, i) => (i === xi ? [0, Rd] : [1, Gd])); G.play(f, [o, G.captainOrders(f)]);
  ok(f.gone[0].includes(xi) && !G.afloat(f, 0).includes(xi), 'the fireship is gone for the rest of the match');
  ok(G.dailyCaptain('2026-12-29').name === G.dailyCaptain('2026-12-29').name && G.madeCaptain('x', 12).r.length >= 4, 'the daily captain is the same for everybody; endless captains grow');
}

// ---- puzzles: one answer each, found from the losses
{
  let unique = 0, answer = 0, wrongNo = 0;
  for (let n = 1; n <= G.PUZZLES; n++) {
    const spec = G.puzzleSpec(n), seed = 'marque-pz:' + n, full = G.tryPuzzle(seed, spec, G.PZ_K[n - 1]), p = G.puzzle(n);
    if (full && full.answer === p.answer) unique++;
    if (G.check(p, p.theirs)) answer++;
    const other = p.theirs.map((q, i) => (i ? q : [(q[0] + 1) % 3, q[1]]));
    if (!G.check(p, other)) wrongNo++;
  }
  ok(unique === G.PUZZLES, 'all ' + G.PUZZLES + ' puzzles have exactly one answer, and the stored try is it');
  ok(answer === G.PUZZLES && wrongNo === G.PUZZLES, 'the answer is taken, a ship in the wrong lane is not');
}

// ---- what is kept
{
  const c0 = G.clean({});
  ok(c0.at === 1 && c0.v === 2, 'nothing kept: the first captain');
  const junk = [null, 5, 'x', [], { at: 'no', st: 4, pz: [1], d: null }, { v: 2, at: 999, st: { 3: 9, 30: 2, x: 1 } }];
  ok(junk.every(j => { try { const c = G.clean(j); return c.at >= 1 && c.at <= 24; } catch (e) { return false; } }), 'broken data makes a sound state');
  const old = G.clean({ at: 20, st: { e1: 3, e2: 2 }, pz: { 3: 2, 70: 1 }, d: { '2026-12-28': 2 }, gold: 30, read: { w1: 1 }, fleet: ['line'], won: 7 });
  ok(old.at === 11 && !Object.keys(old.st).length && old.pz[3] === 2 && !old.pz[70] && old.d['2026-12-28'] === 2 && old.won === 7 && old.gold == null, 'the old campaign: as far up the ladder, puzzles 1–60 and dailies kept, the rest falls away');
  const a = { v: 2, at: 5, st: { 1: 3, 2: 1 }, pz: { 4: 1 }, d: {}, best: 3 }, b = { v: 2, at: 3, st: { 2: 3 }, pz: { 4: 3 }, d: { '2026-12-01': 1 }, best: 5 };
  const m1 = G.merge(a, b), m2 = G.merge(b, a);
  ok(K.same(m1, m2) && m1.at === 5 && m1.st[2] === 3 && m1.pz[4] === 3 && m1.best === 5, 'two devices merge to the better of each, either way round');
}
console.log((Date.now() - t0) + ' ms');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
if (wrong) process.exitCode = 1;
