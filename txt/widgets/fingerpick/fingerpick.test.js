/* Finger Chooser without a page — run with: node txt/widgets/fingerpick/fingerpick.test.js
 * A fair choice (every finger as likely, teams as even as they can be), the surface's times (quiet for
 * 2 s, then 1.5 s of countdown), fingers added or lifted on the way, the choice staying until the next
 * finger, the mode kept. */
'use strict';
const assert = require('assert');
const P = require('./fingerpick.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const seq = list => { let i = 0; return () => list[i++ % list.length]; };

test('a fair whole number: every value as likely, the uneven top of the 32 bits thrown away', () => {
  assert.equal(P.fair(3, seq([0xFFFFFFFF, 7])), 1, 'numbers past the last whole multiple of 3 are not used');
  assert.equal(P.fair(5, seq([0xFFFFFFFF, 0xFFFFFFFE, 0xFFFFFFFD, 0xFFFFFFFC, 9])), 4, 'the top 4294967296 % 5 values are thrown away');
  const count = [0, 0, 0, 0, 0, 0, 0], N = 70000;
  for (let i = 0; i < N; i++) count[P.fair(7)]++;
  count.forEach(c => assert(Math.abs(c - N / 7) < N / 7 * 0.05, 'uneven: ' + count));
});

test('pick one among five: each finger chosen as often, never more than were asked for', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], won = {}, N = 25000;
  for (let i = 0; i < N; i++) { const r = P.choose(ids, { mode: 'one', k: 1 }); assert.equal(r.win.length, 1); won[r.win[0]] = (won[r.win[0]] || 0) + 1; }
  ids.forEach(id => assert(Math.abs(won[id] - N / 5) < N / 5 * 0.06, JSON.stringify(won)));
  const two = P.choose(ids, { mode: 'one', k: 2 }); assert.equal(two.win.length, 2); assert.notEqual(two.win[0], two.win[1]);
  assert.equal(P.choose(['a', 'b'], { mode: 'one', k: 3 }).win.length, 1, 'somebody is always left out');
});

test('order: everyone a number, each place as likely for each finger', () => {
  const ids = ['a', 'b', 'c', 'd'], first = {}, N = 20000;
  for (let i = 0; i < N; i++) { const r = P.choose(ids, { mode: 'order' }); assert.deepEqual(Object.values(r.rank).sort(), [1, 2, 3, 4]); const f = ids.find(id => r.rank[id] === 1); first[f] = (first[f] || 0) + 1; }
  ids.forEach(id => assert(Math.abs(first[id] - N / 4) < N / 4 * 0.06, JSON.stringify(first)));
});

test('teams: as even as can be, which team is short is random', () => {
  for (let t = 2; t <= 4; t++) for (let k = t; k <= 10; k++) {
    const ids = [...Array(k).keys()].map(String), r = P.choose(ids, { mode: 'teams', t }), size = Array(t).fill(0);
    ids.forEach(id => size[r.team[id]]++);
    assert(Math.max(...size) - Math.min(...size) <= 1 && Math.min(...size) >= 1, t + ' teams of ' + k + ': ' + size);
  }
  const short = [0, 0, 0];
  for (let i = 0; i < 6000; i++) { const r = P.choose(['a', 'b', 'c', 'd', 'e'], { mode: 'teams', t: 3 }), s = [0, 0, 0]; Object.values(r.team).forEach(x => s[x]++); short[s.indexOf(1)]++; }
  short.forEach(c => assert(c > 1700, 'the short team: ' + short));
});

test('the surface: 2 s quiet, then 1.5 s of countdown, then the choice', () => {
  const S = P.fresh({ mode: 'one', k: 1 });
  assert.equal(S.phase, 'idle');
  P.add(S, 'a', 10, 10, 0); assert.equal(S.phase, 'wait'); assert.equal(P.tick(S, 5000), null, 'one finger alone: nothing to choose');
  P.add(S, 'b', 90, 10, 1000); P.add(S, 'c', 50, 90, 1500);
  assert.deepEqual(S.fingers.map(f => f.c), [0, 1, 2], 'each its own color');
  assert.equal(P.tick(S, 3400), null); assert.equal(P.tick(S, 3500), 'count'); assert.equal(S.phase, 'count');
  assert.equal(P.tick(S, 4900), null); assert.equal(P.tick(S, 5000), 'chosen');
  assert.equal(S.phase, 'done'); assert.equal(S.result.win.length, 1); assert(['a', 'b', 'c'].includes(S.result.win[0]));
});

test('a finger added or lifted starts the quiet time again, also during the countdown; moving does not', () => {
  const S = P.fresh({ mode: 'order' });
  P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0);
  P.move(S, 'a', 30, 30); assert.equal(P.tick(S, 2000), 'count');
  P.add(S, 'c', 0, 0, 2500); assert.equal(S.phase, 'wait'); assert.equal(P.tick(S, 4000), null);
  assert.equal(P.tick(S, 4500), 'count');
  P.lift(S, 'c', 5000); assert.equal(S.phase, 'wait'); assert.equal(P.tick(S, 6500), null); assert.equal(P.tick(S, 7000), 'count');
  P.lift(S, 'b', 7200); P.lift(S, 'a', 7300); assert.equal(S.phase, 'idle');
});

test('the choice stays when the fingers go, and goes with the next finger; colors start over', () => {
  const S = P.fresh({ mode: 'teams', t: 2 });
  P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0); P.add(S, 'c', 0, 0, 0);
  P.tick(S, 2000); P.tick(S, 3500); assert.equal(S.phase, 'done');
  P.lift(S, 'a', 4000); P.lift(S, 'b', 4000); assert.equal(S.phase, 'done'); assert.equal(S.shown.length, 3);
  P.cancel(S); assert.equal(S.phase, 'done', 'the system taking fingers does not take the choice');
  P.add(S, 'd', 5, 5, 5000); assert.equal(S.phase, 'wait'); assert.equal(S.result, null); assert.equal(S.shown, null);
  assert.deepEqual(S.fingers.map(f => f.c), [0]);
});

test('fingers still down after the choice play again with a new finger', () => {
  const S = P.fresh({ mode: 'one', k: 1 });
  P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0); P.tick(S, 2000); P.tick(S, 3500);
  P.add(S, 'c', 0, 0, 4000); assert.equal(S.fingers.length, 3); assert.deepEqual(S.fingers.map(f => f.c), [0, 1, 2]);
  assert.equal(P.tick(S, 6000), 'count');
});

test('the system taking the fingers starts again quietly; at most ten fingers', () => {
  const S = P.fresh();
  P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0); P.tick(S, 2000); P.cancel(S);
  assert.equal(S.phase, 'idle'); assert.equal(S.fingers.length, 0); assert.equal(P.tick(S, 9000), null);
  for (let i = 0; i < 12; i++) P.add(S, 'f' + i, i, i, 0);
  assert.equal(S.fingers.length, 10); assert.equal(new Set(S.fingers.map(f => f.c)).size, 10);
  assert.equal(P.lift(S, 'nobody', 0), false);
});

test('how many fingers each mode needs; Space hurries only when there are enough', () => {
  assert.deepEqual([{ mode: 'one', k: 1 }, { mode: 'one', k: 3 }, { mode: 'order' }, { mode: 'teams', t: 2 }, { mode: 'teams', t: 4 }].map(m => P.need(P.clean(m))), [2, 4, 2, 2, 4]);
  const S = P.fresh({ mode: 'one', k: 2 });
  P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0); assert.equal(P.hurry(S, 10), false);
  P.add(S, 'c', 0, 0, 20); assert.equal(P.hurry(S, 30), true); assert.equal(S.phase, 'count'); assert.equal(P.tick(S, 1530), 'chosen'); assert.equal(S.result.win.length, 2);
});

test('the mode: kept clean; changing it restarts the quiet time but leaves a choice alone', () => {
  assert.deepEqual(P.clean(null), { mode: 'one', k: 1, t: 2 });
  assert.deepEqual(P.clean({ mode: 'all', k: 9, t: 1 }), { mode: 'one', k: 3, t: 2 });
  assert.deepEqual(P.clean({ mode: 'teams', k: '2', t: 4 }), { mode: 'teams', k: 2, t: 4 });
  const S = P.fresh(); P.add(S, 'a', 0, 0, 0); P.add(S, 'b', 0, 0, 0);
  P.mode(S, { mode: 'teams', t: 3 }, 1500); assert.equal(P.tick(S, 2500), null, 'three teams need three fingers');
  P.add(S, 'c', 0, 0, 2600); assert.equal(P.tick(S, 4600), 'count'); P.tick(S, 6100);
  P.mode(S, { mode: 'order' }, 7000); assert.equal(S.phase, 'done'); assert.equal(S.m.mode, 'order');
});

console.log(n + ' right');
