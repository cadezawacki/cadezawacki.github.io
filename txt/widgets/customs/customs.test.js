// node txt/widgets/customs/customs.test.js — the rules, every shift, the clock, keeping
'use strict';
const G = require('./customs.js');
let right = 0, wrong = 0;
const ok = (v, label) => { if (v) { right++; console.log('ok    ' + label); } else { wrong++; console.log('WRONG ' + label); } };

// a player: policy(boat, rules, spec) → { pass, time }; plays the shift through the real clock
function play(spec, policy, diff) {
  const S = G.shift(spec, { diff: diff == null ? 1 : diff });
  let wait = null, guard = 0;
  while (!S.over && guard++ < 200000) {
    if (S.pier && wait == null) wait = policy(S.pier.b, S.rules, spec);
    if (S.pier && wait && S.t - S.pier.at >= wait.time) { G.decide(S, wait.pass); wait = null; continue; }
    G.step(S, 0.05);
    if (S.spec.endless && S.done > 60) break;
  }
  return S;
}
const hiddenIn = spec => spec.night || spec.boats.some(b => b.hold.crates.some(c => c.x));
// careful and thorough: lights every hold where something may hide, and knows what is wrong
const thorough = (b, rules, spec) => ({ pass: !G.judge(b, rules).length, time: 1.3 + (hiddenIn(spec) ? 1.5 : 0) });
const quick = (b, rules) => ({ pass: !G.judge(b, rules).length, time: 0.9 });
const careless = () => ({ pass: true, time: 0.8 });
const noTorch = (b, rules, spec) => ({ pass: !G.visible(b, rules, spec.night).length, time: 1.1 });
const slow = (b, rules) => ({ pass: !G.judge(b, rules).length, time: 5.5 });

// 1. the judge agrees with how each boat was made, in every shift
let mism = 0, n = 0;
for (let k = 1; k <= G.LEVELS; k++) { const s = G.levelSpec(k); s.boats.forEach((b, i) => { n++; const f = G.judge(b, G.rulesAt(s, i)); if (!!b.t !== !!f.length) mism++; }); }
ok(!mism, 'every one of ' + n + ' boats: a trick is found, an honest boat is clean');
// the same shift on every device
ok(JSON.stringify(G.levelSpec(9)) === JSON.stringify(G.levelSpec(9)), 'a shift is the same each time it is made');
// the new trick of each shift is in it at least twice
let fresh = 0; for (let k = 1; k <= G.LEVELS; k++) { const s = G.levelSpec(k); if (s.isNew && !/rush|night/.test(s.isNew) && s.boats.filter(b => b.t === s.isNew || (b.t && b.t === ({ ruleGoods: 'goods', ruleSeal: 'seal', ruleFlag: 'flag', ruleWeight: 'weight', ruleCount: 'count', wanted: 'wanted' })[s.isNew])).length < 2) fresh++; }
ok(!fresh, 'the new trick of each shift comes at least twice');
ok(G.levelSpec(1).boats.length <= 5 && !G.judge(G.levelSpec(1).boats[0], []).length, 'shift 1: a few boats, the first one honest');
// four signs at most, at every boat
let many = 0; for (let k = 1; k <= G.LEVELS; k++) { const s = G.levelSpec(k); s.boats.forEach((b, i) => { if (G.rulesAt(s, i).length > 4) many++; }); }
ok(!many, 'never more than four signs');

// 2. every shift can be won: a thorough player wins all 25 without a mistake, a quick one with three stars
const wins = [], threes = [];
for (let k = 1; k <= G.LEVELS; k++) { const S = play(G.levelSpec(k), thorough); if (!S.won || S.wrong || S.lost) wins.push(k + ':' + S.wrong + '/' + S.lost); const Q = play(G.levelSpec(k), quick); if (G.stars(Q) !== 3) threes.push(k + ':' + G.stars(Q) + ' ' + Q.coins + '/' + G.gold(Q.spec)); }
ok(!wins.length, 'a thorough player wins every shift without a mistake ' + wins.join(' '));
ok(!threes.length, 'a quick perfect player gets three stars everywhere ' + threes.join(' '));
// on Relaxed a slower thorough player wins too; on Hard the thorough one still does
let relaxed = 0, hard = 0;
for (let k = 1; k <= G.LEVELS; k++) { if (!play(G.levelSpec(k), (b, r, s) => ({ pass: !G.judge(b, r).length, time: 1.8 + (hiddenIn(s) ? 2 : 0) }), 0).won) relaxed++; if (!play(G.levelSpec(k), (b, r, s) => ({ pass: !G.judge(b, r).length, time: 1.1 + (hiddenIn(s) ? 1.3 : 0) }), 2).won) hard++; }
ok(!relaxed && !hard, 'Relaxed and Hard can be won, every shift (' + relaxed + ', ' + hard + ' lost)');

// 3. a careless player doesn't win the later ones
const carelessWins = []; for (let k = 2; k <= G.LEVELS; k++) if (play(G.levelSpec(k), careless).won) carelessWins.push(k);
ok(!carelessWins.length, 'passing everything loses every shift from 2 on ' + carelessWins.join(' '));
const blind = []; for (let k = 1; k <= G.LEVELS; k++) { const s = G.levelSpec(k); const S = play(s, noTorch); if (S.won) blind.push(k); }
ok(!blind.includes(11) && !blind.includes(19) && !blind.includes(25), 'without the torch shifts 11, 19 and 25 are lost (won without: ' + blind.join(',') + ')');
const slowLost = play(G.levelSpec(13), slow);
ok(slowLost.lost >= 1 && !slowLost.won, 'too slow in rush hour: boats leave and the shift is lost (' + slowLost.lost + ' left)');
let guess = 0, tries = 0; for (let k = 10; k <= G.LEVELS; k++) for (let j = 0; j < 20; j++) { const r = require('../../core/widget-kit.js').rng('x' + k + ':' + j); tries++; if (play(G.levelSpec(k), () => ({ pass: r() < 0.5, time: 1 })).won) guess++; }
ok(guess / tries < 0.05, 'guessing wins ' + Math.round(guess / tries * 100) + '% of shifts 10 to 25');

// 4. the clock: a full queue costs a heart, an empty one brings the next boat at once
{
  const S = G.shift(G.levelSpec(5));
  let lostAt = null; for (let i = 0; i < 400 && !S.lost; i++) G.step(S, 0.1);
  ok(S.lost === 1 && S.hearts === 2 && S.queue.length === G.CAP, 'nobody at the counter: the queue fills and the first in line leaves');
  const Q = G.shift(G.levelSpec(5)); const id0 = Q.pier.b.id; G.decide(Q, !G.judge(Q.pier.b, Q.rules).length); G.decide(Q, !G.judge(Q.pier.b, Q.rules).length);
  ok(Q.pier && Q.pier.b.id === id0 + 2 && Q.t === 0, 'a quick counter: the next boat docks at once');
  void lostAt;
}
// mistakes: a heart and a coin, three and it is over
{
  const S = G.shift(G.levelSpec(4)); let k = 0;
  while (!S.over && k++ < 20) G.decide(S, !!G.judge(S.pier.b, S.rules).length);
  ok(S.over && !S.won && S.wrong === 3 && G.stars(S) === 0, 'three wrong stamps end the shift');
}
// coins: a streak of five pays two more, quick pays one more
{
  const S = G.shift(G.levelSpec(20)); let c = 0; for (let i = 0; i < 5; i++) { const r = G.decide(S, !G.judge(S.pier.b, S.rules).length); c += r.gain; if (i === 4) ok(r.combo === 2, 'the fifth right stamp in a row pays a streak bonus'); }
  ok(S.coins === c && S.streak === 5, 'coins add up');
}
// endless: it goes on, faster, with new tricks and signs
{
  const S = play(G.endlessSpec('t'), quick);
  ok(S.done > 60 && !S.over && S.spec.events.length >= 6 && new Set(S.spec.boats.map(b => b.t)).size >= 10, 'endless: 60 boats, new signs and tricks, no end for a perfect player');
  const T = play(G.endlessSpec('t2'), careless);
  ok(T.over && T.done < 20, 'endless: passing everything ends it soon (' + T.done + ' boats)');
}
// daily: the same for everybody on a day, different the next
ok(JSON.stringify(G.dailySpec('2026-12-29')) === JSON.stringify(G.dailySpec('2026-12-29')) && JSON.stringify(G.dailySpec('2026-12-29')) !== JSON.stringify(G.dailySpec('2026-12-30')), 'the daily shift is the same all day, new the next');
ok(play(G.dailySpec('2026-12-29'), thorough).won, 'the daily shift can be won');

// 5. keeping: broken and old data
const c0 = G.clean(null), c1 = G.clean('x'), c2 = G.clean({ lv: { 1: 3, 2: 9, 30: 2, x: 1, 3: 'a' }, coins: { 1: 12, 2: -4 }, best: 'NaN', d: { '2026-12-29': 7, bad: 3 } });
ok(JSON.stringify(c0) === JSON.stringify({ lv: {}, coins: {}, best: 0, d: {} }) && JSON.stringify(c1) === JSON.stringify(c0), 'nothing and nonsense become an empty start');
ok(c2.lv[1] === 3 && c2.lv[2] === 3 && !c2.lv[30] && !c2.lv[3] && c2.coins[1] === 12 && !c2.coins[2] && c2.best === 0 && c2.d['2026-12-29'] === 7 && !c2.d.bad, 'broken values are mended or dropped');
const old = G.clean({ day: 30, money: 140, standing: 70, flags: { a: 1 }, done: { 1: { ok: 7, n: 8, held: 0, st: 3 }, 2: { st: 1 }, 26: { st: 2 }, 31: { st: 3 } }, log: [{ d: 1, s: 'x' }], end: null, endings: {}, best: 41, d: { '2026-12-28': 9 } });
ok(old.lv[1] === 3 && old.lv[2] === 1 && !old.lv[26] && !old.lv[31] && old.best === 41 && old.d['2026-12-28'] === 9 && !('money' in old), 'the old story: stars of days 1–25 stay, the best and the dailies too, the rest falls away');
ok(G.unlocked(old) === 3, 'the old progress opens the next shift');
const m = G.merge({ lv: { 1: 2, 3: 1 }, coins: { 1: 9 }, best: 5, d: { '2026-12-29': 4 } }, { lv: { 1: 3, 2: 2 }, coins: { 1: 7, 2: 3 }, best: 9, d: { '2026-12-29': 6 } });
ok(m.lv[1] === 3 && m.lv[2] === 2 && m.lv[3] === 1 && m.coins[1] === 9 && m.coins[2] === 3 && m.best === 9 && m.d['2026-12-29'] === 6, 'two devices: the better of each');
ok(JSON.stringify(G.merge(m, c2)) === JSON.stringify(G.merge(c2, m)), 'merging is the same both ways');

console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
if (wrong) process.exitCode = 1;
