/* Five Dice without a page — run with: node txt/widgets/fivedice/fivedice.test.js
 * Every box for all 7776 throws against a second, plain implementation; the joker and the further fives;
 * the chances behind the hint; whole games and the averages of the computer levels; the daily dice; what is kept. */
'use strict';
const assert = require('assert');
const F = require('./fivedice.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const sheetOf = (filled, extra) => { const s = F.newSheet(); for (const k in filled) s.box[k] = filled[k]; s.extra = extra || 0; return s; };

// the plain second way: sorted text and regular expressions
function plain2(box, dice) {
  const t = dice.slice().sort().join(''), u = [...new Set(dice)].sort().join(''), total = dice.reduce((a, b) => a + b, 0);
  const runs = n => /(.)\1{4}/.test(t) ? n <= 5 : n === 3 ? /(.)\1\1/.test(t) : n === 4 ? /(.)\1\1\1/.test(t) : false;
  switch (box) {
    case 0: case 1: case 2: case 3: case 4: case 5: return dice.filter(d => d === box + 1).length * (box + 1);
    case 6: return runs(3) || /(.)\1\1/.test(t) ? total : 0;
    case 7: return /(.)\1\1\1/.test(t) ? total : 0;
    case 8: return /^(.)\1\1(.)\2$|^(.)\3(.)\4\4$/.test(t) && t[0] !== t[4] ? 25 : 0;
    case 9: return /1234|2345|3456/.test(u) ? 30 : 0;
    case 10: return u === '12345' || u === '23456' ? 40 : 0;
    case 11: return /^(.)\1{4}$/.test(t) ? 50 : 0;
    default: return total;
  }
}

test('every box, all 7776 throws, the same as a plain second way', () => {
  let k = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) for (let d = 1; d <= 6; d++) for (let e = 1; e <= 6; e++) {
    const dice = [a, b, c, d, e];
    for (let box = 0; box < 13; box++) assert.equal(F.plain(box, dice), plain2(box, dice), dice + ' box ' + box);
    // with an empty sheet every box may be written, at its plain value
    assert.deepEqual(F.choices(F.newSheet(), dice), Array.from({ length: 13 }, (x, i) => [i, plain2(i, dice)]));
    k++;
  }
  assert.equal(k, 7776);
  assert.equal(F.plain(8, [3, 3, 3, 3, 3]), 0); assert.equal(F.plain(9, [1, 2, 3, 4, 6]), 30); assert.equal(F.plain(9, [1, 2, 3, 5, 6]), 0); assert.equal(F.plain(10, [1, 3, 4, 5, 6]), 0);
});

test('the upper bonus: 35 from 63', () => {
  assert.equal(F.total(sheetOf({ 0: 3, 1: 6, 2: 9, 3: 12, 4: 15, 5: 18 })), 63 + 35);
  assert.equal(F.total(sheetOf({ 0: 3, 1: 6, 2: 9, 3: 12, 4: 15, 5: 12 })), 57);
  assert.equal(F.bonus(sheetOf({ 5: 30, 4: 25, 3: 8 })), 35);
});

test('five of a kind: 50, then 100 more each time, the joker', () => {
  const five = [4, 4, 4, 4, 4];
  // box open: written where you like, plain values (a full house is not one without the joker)
  let s = F.newSheet();
  assert.equal(F.choices(s, five).length, 13); assert.equal(F.choices(s, five).find(x => x[0] === 8)[1], 0);
  s = F.write(s, 11, five); assert.equal(s.box[11], 50); assert.equal(s.extra, 0);
  // fours open: only there, and 100 more
  let t = F.write(s, 3, five); assert.deepEqual(F.choices(s, five), [[3, 20]]); assert.equal(t.box[3], 20); assert.equal(t.extra, 1);
  assert.equal(F.write(s, 8, five), null);
  // fours written: any open lower box at full value
  s = sheetOf({ 11: 50, 3: 8 });
  assert.deepEqual(F.choices(s, five), [[6, 20], [7, 20], [8, 25], [9, 30], [10, 40], [12, 20]]);
  t = F.write(s, 10, five); assert.equal(t.box[10], 40); assert.equal(t.extra, 1); assert.equal(F.total(t), 8 + 50 + 40 + 100);
  // lower all written: 0 in an open upper box
  s = sheetOf({ 11: 50, 3: 8, 6: 1, 7: 0, 8: 25, 9: 30, 10: 0, 12: 20 });
  assert.deepEqual(F.choices(s, five), [[0, 0], [1, 0], [2, 0], [4, 0], [5, 0]]);
  t = F.write(s, 0, five); assert.equal(t.box[0], 0); assert.equal(t.extra, 1);
  // five of a kind box crossed out with 0: the joker still, but no 100
  s = sheetOf({ 11: 0, 3: 8 });
  t = F.write(s, 8, five); assert.equal(t.box[8], 25); assert.equal(t.extra, 0);
  // not five of a kind: nothing special
  assert.equal(F.choices(sheetOf({ 11: 50 }), [4, 4, 4, 4, 2]).length, 12);
  // a written box can't be written again
  assert.equal(F.write(sheetOf({ 2: 9 }), 2, [3, 3, 3, 1, 1]), null);
});

test('the chances behind the hint add up, and agree with counting', () => {
  assert.equal(F.HANDS.length, 252); assert.equal(F.KEEPS.length, 462);
  for (const nx of F.NEXT) assert(Math.abs(nx.reduce((s, x) => s + x[1], 0) - 1) < 1e-12);
  // rolling all five: each multiset as often as among the 7776
  const seen = new Map();
  for (let i = 0; i < 7776; i++) { const d = [0, 1, 2, 3, 4].map(k => 1 + Math.floor(i / Math.pow(6, k)) % 6), c = F.counts(d).join(); seen.set(c, (seen.get(c) || 0) + 1); }
  const all = F.NEXT[F.KEEPS.findIndex(k => k.every(v => v === 0))];
  for (const [h, p] of all) assert(Math.abs(p - seen.get(F.HANDS[h].join()) / 7776) < 1e-12);
  // a large straight in hand with the box open: write it, don't roll
  assert.equal(F.advise(F.newSheet(), [2, 3, 4, 5, 6], 2).write, 10);
  // five of a kind with its box open: write 50
  assert.equal(F.advise(F.newSheet(), [6, 6, 6, 6, 6], 2).write, 11);
  // four sixes late with only sixes and chance open: keep the sixes
  const a = F.advise(sheetOf({ 0: 3, 1: 6, 2: 9, 3: 12, 4: 15, 6: 20, 7: 20, 8: 25, 9: 30, 10: 40, 11: 50 }), [6, 6, 1, 6, 6], 2);
  assert.deepEqual(a.keep, [true, true, false, true, true]);
  // the exact value of one roll of one die for sixes: keeping four sixes, 1 in 6 for the fifth (and its 100)
  const P = F.plan(sheetOf({ 0: 3, 1: 6, 2: 9, 3: 12, 4: 15, 6: 20, 7: 20, 8: 25, 9: 30, 10: 40, 11: 50, 12: 20 }), true);
  const keep4 = F.KEEPS.findIndex(k => k[6] === 4 && k.reduce((s, v) => s + v, 0) === 4);
  assert(Math.abs(P.KV[1][keep4] - (24 + 6 / 6 + 100 / 6)) < 1e-9);
});

function play(level, seed, daily) {
  const r = K.rng(seed); let s = F.newSheet();
  for (let t = 0; t < 13; t++) {
    const P = level >= 2 ? F.plan(s, level === 2) : null;
    let dice = [0, 1, 2, 3, 4].map(i => (daily ? F.dailyDie(daily, t, 0, i) : 1 + r.int(6))), left = 2;
    for (;;) {
      const a = F.cpuStep(s, dice, left, level, r, P);
      if (a.write != null) { const n2 = F.write(s, a.write, dice); assert(n2, 'a box that may be written'); s = n2; break; }
      assert(left > 0 && a.keep.length === 5);
      dice = dice.map((d, i) => (a.keep[i] ? d : daily ? F.dailyDie(daily, t, 3 - left, i) : 1 + r.int(6))); left--;
    }
    assert.equal(s.box.filter(v => v >= 0).length, t + 1);
  }
  assert(F.done(s));
  return F.total(s);
}
test('the computer: whole games, each level better than the one below, the hint about 240 alone', () => {
  const avg = (lv, g) => { let t = 0; for (let i = 0; i < g; i++) t += play(lv, 'L' + lv + '-' + i); return t / g; };
  const a1 = avg(1, 400), a2 = avg(2, 400), a3 = avg(3, 1000);
  console.log('     averages alone: easy ' + a1.toFixed(1) + ', medium ' + a2.toFixed(1) + ', hard (the hint) ' + a3.toFixed(1));
  assert(a1 < a2 - 20 && a2 < a3 - 15); assert(a3 >= 230);
  // head to head on the same seeds: hard beats medium beats easy
  const duel = (x, y, g) => { let w = 0; for (let i = 0; i < g; i++) { const p = play(x, 'd' + i), q = play(y, 'd' + i); if (p > q) w++; } return w / g; };
  const h2 = duel(3, 2, 200), m1 = duel(2, 1, 200);
  console.log('     the same seeds: hard beats medium in ' + Math.round(h2 * 100) + '%, medium beats easy in ' + Math.round(m1 * 100) + '%');
  assert(h2 > 0.6 && m1 > 0.6);
});

test('the daily dice: the same for everybody, not by what is held', () => {
  const a = [0, 1, 2, 3, 4].map(i => F.dailyDie('2026-12-29', 3, 1, i)), b = [0, 1, 2, 3, 4].map(i => F.dailyDie('2026-12-29', 3, 1, i));
  assert.deepEqual(a, b);
  assert.notDeepEqual([0, 1, 2, 3, 4].map(i => F.dailyDie('2026-12-30', 3, 1, i)), a);
  // spread over 1–6 evenly enough
  const c = [0, 0, 0, 0, 0, 0, 0]; for (let t = 0; t < 13; t++) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) for (let d = 0; d < 40; d++) c[F.dailyDie('2026-01-' + d, t, r, i)]++;
  for (let f = 1; f <= 6; f++) assert(Math.abs(c[f] / 7800 - 1 / 6) < 0.02, 'face ' + f);
  assert.equal(play(3, 'x', '2026-12-29'), play(3, 'y', '2026-12-29'));       // the same play on the same day: the same score
  assert.equal(F.today(new Date(2026, 0, 5)), '2026-01-05');
});

test('the game at hand is read back soundly, nonsense gives nothing', () => {
  assert.equal(F.cleanGame(null), null); assert.equal(F.cleanGame({ players: [] }), null);
  assert.equal(F.cleanGame({ mode: 'cpu', players: [{}, {}] }), null);                       // the computer must be there
  assert.equal(F.cleanGame({ mode: 'daily', players: [{}] }), null);                          // a daily needs its day
  const g = F.cleanGame({ mode: 'pass', players: [{ name: '  Ana   Bo  ', sheet: { box: [3, 99, -1, 'x', null, 18, 50, 0, 25, 30, 40, 50, 30], extra: 99 } }, { name: '' }], turn: 7, dice: [1, 2, 3, 9, 5], rolls: 2 });
  assert.equal(g.players[0].name, 'Ana Bo'); assert.equal(g.players[1].name, 'Player 2');
  assert.deepEqual(g.players[0].sheet.box, [3, 10, -1, -1, -1, 18, 30, 0, 25, 30, 40, 50, 30]); assert.equal(g.players[0].sheet.extra, 12);
  assert.equal(g.turn, 1); assert.equal(g.dice, null); assert.equal(g.rolls, 0);
  const h = F.cleanGame({ mode: 'solo', players: [{ sheet: { box: [3, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1] } }], dice: [2, 2, 3, 4, 5], rolls: 1, held: [1, 0, 0, 0, 0], last: { p: 0, b: 0, dice: [1, 1, 1, 2, 3], rolls: 3 } });
  assert.deepEqual(h.held, [true, false, false, false, false]); assert.equal(h.last, null);   // rolled since: nothing to undo
  const u = F.cleanGame({ mode: 'solo', players: [{ sheet: { box: [3, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1] } }], last: { p: 0, b: 0, dice: [1, 1, 1, 2, 3], rolls: 3 } });
  assert.equal(u.last.b, 0);
});

test('two devices: games add up, whoever is first; days keep the best; nonsense is thrown out', () => {
  const a = F.clean({ n: { phone: [10, 2300, 280, 1, 2, 0], 'x y': [5] }, d: { '2026-12-28': 230, bad: 5 } });
  const b = F.clean({ n: { phone: [11, 2510, 280], desk: [3, 700, 260, 0, 0, 0, 2, 1, 0] }, d: { '2026-12-28': 210, '2026-12-29': 250 } });
  const m = F.merge(a, b);
  assert.deepEqual(m, F.merge(b, a)); assert.deepEqual(m, F.merge(m, a));
  assert.deepEqual(m.n.phone, [11, 2510, 280, 1, 2, 0, 0, 0, 0, 0, 0, 0]); assert.equal(m.n['x y'], undefined);
  assert.deepEqual(m.d, { '2026-12-28': 230, '2026-12-29': 250 });
  const t = F.totals(m); assert.equal(t[0], 14); assert.equal(t[1], 3210); assert.equal(t[2], 280); assert.equal(t[6], 2);
  assert.deepEqual(F.clean('x'), { n: {}, d: {} }); assert.equal(F.clean({ n: { d: [1, 1, 5000] } }).n.d[2], 1575);
});

console.log(n + ' right');
