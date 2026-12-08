/* Unit tests for the Interval Trainer's pure model: durations, routine
 * expansion into a flat timeline, totals, the run state machine (start /
 * pause / resume / skip / back / stop) on a fake clock with big jumps, cue
 * scheduling (3-2-1, halfway, next-up, catch-up), history / streak math,
 * blob normalize / merge, builder moves and the note summary.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/intervals/intervals.test.js */
'use strict';
var assert = require('assert');
var M = require('./intervals.js');

var checks = 0;
function test(name, fn) {
  try { fn(); checks++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var eq = assert.strictEqual, deq = assert.deepStrictEqual;
function iv(k, d, n, note) { return { k: k, d: d, n: n || '', note: note || '' }; }
function grp(r, items, o) { o = o || {}; return { t: 'g', r: r, s: o.s || 1, sr: o.sr || 0, skip: !!o.skip, items: items }; }
function routine(blocks, id) { return M.normRoutine({ id: id || 'r1', name: 'Test', blocks: blocks }, 100); }
function kinds(tl) { return tl.steps.map(function (s) { return s.k; }).join(','); }
function B(id) { return M.builtins().filter(function (r) { return r.id === id; })[0]; }
var NOW = 1797000000;   // seconds, 11 Dec 2026

// ---- durations ---------------------------------------------------------------------------
test('parseDur: clock, units, microwave digits, junk', function () {
  eq(M.parseDur('1:30'), 90);
  eq(M.parseDur('0:05'), 5);
  eq(M.parseDur('1.30'), 90);
  eq(M.parseDur('1.3'), 90);          // one digit after the separator = tens of seconds
  eq(M.parseDur('1:02:05'), 3725);
  eq(M.parseDur('45'), 45);
  eq(M.parseDur('90'), 90);
  eq(M.parseDur('130'), 90);          // microwave: 1 min 30 s
  eq(M.parseDur('2000'), 1200);
  eq(M.parseDur('2m'), 120);
  eq(M.parseDur('1m30s'), 90);
  eq(M.parseDur('1 min 5 sec'), 65);
  eq(M.parseDur('45s'), 45);
  eq(M.parseDur('1h'), 3600);
  eq(M.parseDur('2h'), M.MAX_D);      // capped
  eq(M.parseDur('99:59'), 5999);
  eq(M.parseDur(' 20 '), 20);
  ['', 'abc', '1:2:3:4', '-5', 'm', '1.5.5', null, undefined].forEach(function (s) { assert.ok(isNaN(M.parseDur(s)), String(s)); });
});

test('formatting: clock, short, totals, spoken', function () {
  eq(M.fmtClock(0), '0:00');
  eq(M.fmtClock(75), '1:15');
  eq(M.fmtClock(3725), '1:02:05');
  eq(M.fmtClock(59.6), '1:00');
  eq(M.fmtShort(20), '20s');
  eq(M.fmtShort(120), '2m');
  eq(M.fmtShort(90), '1:30');
  eq(M.fmtTotal(45), '45s');
  eq(M.fmtTotal(24 * 60), '24m');
  eq(M.fmtTotal(102 * 60), '1h 42m');
  eq(M.fmtTotal(120 * 60), '2h');
  eq(M.secsWords(12), '12 seconds');
  eq(M.secsWords(1), '1 second');
  eq(M.secsWords(65), '1 minute 5 seconds');
  eq(M.secsWords(120), '2 minutes');
});

// ---- blocks ----------------------------------------------------------------------------------
test('normalize blocks: clamps, defaults, nested groups flatten, empty groups', function () {
  var bs = M.normBlocks([
    { k: 'nope', d: 0, n: '  Burpees\n  ', note: 'x'.repeat(500) },
    { k: 'rest', d: '45' },
    { t: 'g', r: 500, s: 0, sr: -4, skip: 'yes', items: [{ k: 'work', d: 99999 }, { t: 'g', items: [{ k: 'rest', d: 5 }] }] },
    { t: 'g', r: 3, items: [] },
    null, 7, 'x',
  ]);
  eq(bs.length, 3);
  deq(bs[0], { t: 'i', k: 'work', d: 1, n: 'Burpees', note: 'x'.repeat(M.NOTE_MAX) });
  eq(bs[1].d, 45);
  eq(bs[2].r, M.MAX_ROUNDS); eq(bs[2].s, 1); eq(bs[2].sr, 0); eq(bs[2].skip, true);
  eq(bs[2].items.length, 2); eq(bs[2].items[0].d, M.MAX_D); eq(bs[2].items[1].k, 'rest');
  eq(M.normBlocks([{ t: 'g', items: [] }], true).length, 1);     // the builder keeps an emptied group
  var many = []; for (var i = 0; i < 100; i++) many.push(iv('work', 5));
  eq(M.normBlocks(many).length, M.MAX_BLOCKS);
  eq(M.normBlocks([grp(1, many)])[0].items.length, M.MAX_ITEMS);
  eq(M.normRoutine({ id: 'bad id!', blocks: [] }), null);
  eq(M.normRoutine({ id: 'r', name: '', blocks: [] }).name, 'Routine');
  eq(M.normRoutine({ id: 'r', icon: '', blocks: [] }).icon, '⏱');
});

// ---- expansion -------------------------------------------------------------------------------
test('expand: Tabata 20/10 is 8 rounds, 4:00, rounds numbered', function () {
  var tl = M.expand(B('b-tabata'));
  eq(tl.steps.length, 16);
  eq(tl.total, 240000);
  eq(tl.lead, 0);
  eq(kinds(tl), 'work,rest,work,rest,work,rest,work,rest,work,rest,work,rest,work,rest,work,rest');
  eq(tl.steps[0].at, 0); eq(tl.steps[1].at, 20000); eq(tl.steps[15].at, 230000);
  eq(tl.steps[14].r, 8); eq(tl.steps[14].R, 8); eq(tl.steps[14].s, 1); eq(tl.steps[14].S, 1); eq(tl.steps[14].g, 0);
  eq(M.totalSecs(B('b-tabata')), 240);
});

test('expand: the get-ready lead-in comes first and shifts everything', function () {
  var tl = M.expand(B('b-tabata'), { lead: 10 });
  eq(tl.steps.length, 17);
  eq(tl.steps[0].k, 'prep'); eq(tl.steps[0].d, 10); eq(tl.steps[0].at, 0);
  eq(tl.steps[1].at, 10000);
  eq(tl.total, 250000); eq(tl.lead, 10000);
  eq(M.expand(routine([]), { lead: 10 }).steps.length, 0);      // nothing to get ready for
  eq(M.expand(B('b-tabata'), { lead: 999 }).lead, 60000);       // capped
});

test('expand: sets, set rest replaces the trailing rest, skip the last rest', function () {
  var items = [iv('work', 20, 'A'), iv('rest', 10)];
  var tl = M.expand(routine([grp(2, items, { s: 3, sr: 60 })]));
  eq(kinds(tl), 'work,rest,work,set,work,rest,work,set,work,rest,work,rest');
  eq(tl.total, (20 * 6 + 10 * 4 + 60 * 2) * 1000);
  eq(tl.steps[3].s, 1); eq(tl.steps[3].S, 3);
  tl = M.expand(routine([grp(2, items, { s: 3, sr: 60, skip: true })]));
  eq(kinds(tl), 'work,rest,work,set,work,rest,work,set,work,rest,work');
  // no set rest: the round's own rest stays between sets
  tl = M.expand(routine([grp(2, items, { s: 2 })]));
  eq(kinds(tl), 'work,rest,work,rest,work,rest,work,rest');
  // several trailing rests all go; a leading rest never does
  tl = M.expand(routine([grp(2, [iv('rest', 5), iv('work', 10), iv('rest', 5), iv('rest', 7)], { skip: true })]));
  eq(kinds(tl), 'rest,work,rest,rest,rest,work');
});

test('expand: warm-up, groups and cool-down in order; built-in totals', function () {
  var tl = M.expand(B('b-hiit'));
  eq(tl.steps.length, 21);
  eq(tl.steps[0].k, 'warm'); eq(tl.steps[0].n, 'Easy pace');
  eq(tl.steps[19].k, 'work'); eq(tl.steps[19].r, 10);
  eq(tl.steps[20].k, 'cool');
  eq(tl.total / 1000, 180 + 10 * 60 - 30 + 180);
  var totals = {};
  M.builtins().forEach(function (r) { totals[r.id] = M.totalSecs(r); });
  deq(totals, { 'b-tabata': 240, 'b-hiit': 930, 'b-emom': 720, 'b-circuit': 1740, 'b-stretch': 515, 'b-run': 1710, 'b-plank': 480 });
  var ps = M.phaseSums(M.expand(B('b-circuit'), { lead: 10 }));
  deq(ps, { warm: 120, work: 960, rest: 420, cool: 120, set: 120, prep: 10 });
  var ids = M.builtins().map(function (r) { return r.id; });
  eq(ids.length, 7);
  ids.forEach(function (id) { assert.ok(M.isBuiltin(id)); });
  assert.ok(!M.isBuiltin('r123'));
});

test('expand: caps the step count; describe and exercises', function () {
  var big = [], i;
  for (i = 0; i < 40; i++) big.push(iv('work', 5));
  var tl = M.expand(routine([grp(99, big, { s: 20 })]));
  eq(tl.steps.length, M.MAX_STEPS);
  eq(tl.cut, true);
  eq(M.expand(B('b-tabata')).cut, false);
  eq(M.describe(B('b-tabata')), '8 × 20s/10s');
  eq(M.describe(B('b-hiit')), '10 × 30s/30s');
  eq(M.describe(B('b-circuit')), '8 exercises · 3 sets');
  eq(M.describe(B('b-emom')), '4 rounds · 3 exercises');
  eq(M.describe(routine([grp(3, [iv('work', 40), iv('work', 20)])])), '3 rounds · 2 exercises');
  eq(M.describe(routine([grp(1, [iv('work', 40), iv('rest', 20)])])), '40s/20s');
  eq(M.describe(B('b-plank')), '17 intervals');
  eq(M.describe(routine([iv('work', 5)])), '1 interval');
  eq(M.describe(routine([grp(2, [iv('work', 5)]), grp(3, [iv('work', 5)])])), '2 groups · 5 intervals');
  deq(M.exercises(B('b-emom')), ['Squats ×12', 'Push-ups ×10', 'Sit-ups ×15']);
  deq(M.exercises(B('b-circuit'), 3), ['Jumping jacks', 'Squats', 'Push-ups', '…']);
  deq(M.exercises(B('b-tabata')), []);
});

// ---- run state machine ---------------------------------------------------------------------------
function tab(lead) { return M.expand(B('b-tabata'), { lead: lead || 0 }); }

test('run: start and read the view from timestamps', function () {
  var tl = tab(10), run = M.newRun(tl), t0 = 5e6;
  eq(run.status, 'ready');
  var v = M.view(tl, run, t0);
  eq(v.i, 0); eq(v.left, 10000); eq(v.step.k, 'prep');
  assert.ok(M.start(tl, run, t0));
  assert.ok(!M.start(tl, run, t0));                 // only once
  v = M.view(tl, run, t0 + 4000);
  eq(v.i, 0); eq(v.left, 6000); eq(v.remaining, 246000);
  v = M.view(tl, run, t0 + 10000);
  eq(v.i, 1); eq(v.step.k, 'work'); eq(v.left, 20000); eq(v.frac, 0); eq(v.next.k, 'rest');
  v = M.view(tl, run, t0 + 33000);
  eq(v.i, 2); eq(v.left, 7000); eq(v.elapsed, 23000); eq(v.plan, 240000);
  assert.ok(Math.abs(M.view(tl, run, t0 + 15000).frac - 0.25) < 1e-9);
});

test('run: pause holds the position through any wait; resume continues', function () {
  var tl = tab(), run = M.newRun(tl), t = 1e6;
  M.start(tl, run, t);
  assert.ok(M.pause(tl, run, t + 12000));
  eq(run.status, 'paused');
  eq(M.posAt(tl, run, t + 12000 + 3600e3), 12000);    // an hour later: unchanged
  assert.ok(!M.pause(tl, run, t + 13000));
  assert.ok(M.resume(tl, run, t + 60000));
  eq(M.posAt(tl, run, t + 61000), 13000);
  eq(M.activeMs(run, t + 61000), 13000);              // pauses don't count
  assert.ok(M.toggle(tl, run, t + 62000)); eq(run.status, 'paused');
  assert.ok(M.toggle(tl, run, t + 70000)); eq(run.status, 'running');
  eq(M.posAt(tl, run, t + 70000), 14000);
});

test('run: a big jump (locked phone) lands on the right step and credits every step crossed', function () {
  var tl = tab(), run = M.newRun(tl), t = 2e6;
  M.start(tl, run, t);
  M.update(tl, run, t + 250);
  assert.ok(!M.update(tl, run, t + 107000));          // 3½ rounds later
  var v = M.view(tl, run, t + 107000);
  eq(v.i, 6); eq(v.step.k, 'work'); eq(v.left, 3000);
  eq(run.ran.slice(0, 6).join(','), '20000,10000,20000,10000,20000,10000');
  eq(run.ran[6], 17000); eq(run.ran[7], 0);
  // throttled ticks in between change nothing
  var run2 = M.newRun(tl);
  M.start(tl, run2, t);
  for (var k = 1; k <= 107; k++) M.update(tl, run2, t + k * 1000);
  deq(run2.ran, run.ran);
});

test('run: a jump past the end finishes at the real end time', function () {
  var tl = tab(10), run = M.newRun(tl), t = 3e6;
  M.start(tl, run, t);
  M.pause(tl, run, t + 30000);
  M.resume(tl, run, t + 90000);                       // a minute paused
  assert.ok(M.update(tl, run, t + 3600e3));          // came back an hour later
  eq(run.status, 'done');
  eq(run.ended, t + 60000 + 250000);
  eq(run.active, 250000);
  eq(M.posAt(tl, run, t + 9e6), 250000);
  eq(M.completion(tl, run), 1);
  eq(M.workDone(tl, run), 160);
  assert.ok(!M.update(tl, run, t + 9e6));            // only once
  assert.ok(!M.pause(tl, run, t + 9e6));
  assert.ok(!M.skip(tl, run, t + 9e6));
  assert.ok(!M.back(tl, run, t + 9e6));
  assert.ok(!M.stop(tl, run, t + 9e6));
});

test('run: skip goes to the next step and only credits time really run', function () {
  var tl = tab(), run = M.newRun(tl), t = 4e6;
  M.start(tl, run, t);
  assert.ok(M.skip(tl, run, t + 5000));               // 5 s into the first work
  var v = M.view(tl, run, t + 5000);
  eq(v.i, 1); eq(v.left, 10000);
  eq(run.ran[0], 5000); eq(run.skips, 1);
  M.update(tl, run, t + 15000);                        // the rest runs out
  eq(M.view(tl, run, t + 15000).i, 2);
  eq(run.ran[1], 10000);
  eq(M.activeMs(run, t + 15000), 15000);
  // skip while paused moves the paused position
  M.pause(tl, run, t + 16000);
  assert.ok(M.skip(tl, run, t + 20000));
  eq(run.status, 'paused');
  eq(M.posAt(tl, run, t + 99999), 50000);
  M.resume(tl, run, t + 30000);
  eq(M.view(tl, run, t + 31000).i, 3);
  eq(M.view(tl, run, t + 31000).left, 9000);
});

test('run: back restarts the step, or goes to the previous one right after a start', function () {
  var tl = tab(), run = M.newRun(tl), t = 5e6;
  M.start(tl, run, t);
  M.back(tl, run, t + 1000);                            // first step: restart it
  eq(M.posAt(tl, run, t + 1000), 0);
  M.update(tl, run, t + 26000);                         // 25 s run: in the first rest, 5 s in
  assert.ok(M.back(tl, run, t + 26000));
  eq(M.view(tl, run, t + 26000).i, 1);                  // restarted the rest
  eq(M.view(tl, run, t + 26000).left, 10000);
  assert.ok(M.back(tl, run, t + 27000));               // 1 s in: back to the work before it
  eq(M.view(tl, run, t + 27000).i, 0);
  eq(M.view(tl, run, t + 27000).left, 20000);
  eq(run.ran[0], 20000); eq(run.ran[1], 6000);          // credit never exceeds a step
  M.update(tl, run, t + 47000);
  eq(run.ran[0], 20000);
  eq(M.activeMs(run, t + 47000), 47000);
});

test('run: skip from the last step ends it; stop ends it early', function () {
  var tl = tab(), run = M.newRun(tl), t = 6e6;
  M.start(tl, run, t);
  M.skip(tl, run, t);                                   // let's skip a lot
  for (var k = 0; k < 13; k++) M.skip(tl, run, t + 1000);
  eq(M.view(tl, run, t + 1000).i, 14);
  M.update(tl, run, t + 21000);                         // last work runs out
  eq(M.view(tl, run, t + 21000).i, 15);
  assert.ok(M.skip(tl, run, t + 23000));               // skip the last rest
  eq(run.status, 'done');
  eq(run.ended, t + 23000);
  eq(run.ran[15], 2000);
  assert.ok(M.completion(tl, run) < 0.2);
  // stop
  var r2 = M.newRun(tl);
  assert.ok(!M.stop(tl, r2, t));                       // nothing to stop yet
  M.start(tl, r2, t);
  assert.ok(M.stop(tl, r2, t + 60000));
  eq(r2.status, 'stopped'); eq(r2.ended, t + 60000); eq(r2.active, 60000);
  eq(M.completion(tl, r2), 0.25);
  eq(M.workDone(tl, r2), 40);
  // stop while paused keeps the active time
  var r3 = M.newRun(tl);
  M.start(tl, r3, t); M.pause(tl, r3, t + 10000);
  assert.ok(M.stop(tl, r3, t + 99000));
  eq(r3.active, 10000);
  assert.ok(!M.resume(tl, r3, t + 99000));
});

test('run: before the start, skip/back move the starting point; empty routines finish at once', function () {
  var tl = tab(), run = M.newRun(tl), t = 7e6;
  M.skip(tl, run, t); M.skip(tl, run, t);
  eq(M.view(tl, run, t).i, 2);
  M.back(tl, run, t);
  eq(M.view(tl, run, t).i, 1);
  run.pos = tl.steps[15].at;
  assert.ok(!M.skip(tl, run, t));                     // can't skip past the end before starting
  run.pos = tl.steps[1].at;
  M.start(tl, run, t);
  eq(M.view(tl, run, t + 1000).i, 1);
  eq(M.view(tl, run, t + 1000).left, 9000);
  var empty = M.expand(routine([])), r = M.newRun(empty);
  M.start(empty, r, t);
  eq(r.status, 'done');
  eq(M.completion(empty, r), 0);
  // the clock stepping backwards never credits anything
  var r4 = M.newRun(tl);
  M.start(tl, r4, t);
  M.update(tl, r4, t + 5000);
  M.update(tl, r4, t + 2000);
  eq(r4.ran[0], 5000);
  eq(M.posAt(tl, r4, t - 50000), 0);
});

// ---- cues ------------------------------------------------------------------------------------------
function types(cs) { return cs.map(function (c) { return c.type + (c.n ? c.n : '') + '@' + c.pos; }).join(' '); }

test('cues: 3-2-1, halfway on long work, next-up in rests', function () {
  var tl = M.expand(routine([iv('work', 20, 'A'), iv('rest', 10), iv('rest', 8), iv('rest', 7), iv('work', 3), iv('work', 19)]));
  eq(types(M.stepCues(tl, 0)), 'start@0 half@10000 count3@17000 count2@18000 count1@19000');
  eq(types(M.stepCues(tl, 1)), 'start@20000 next@25000 count3@27000 count2@28000 count1@29000');
  eq(types(M.stepCues(tl, 2)), 'start@30000 next@34000 count3@35000 count2@36000 count1@37000');
  eq(types(M.stepCues(tl, 3)), 'start@38000 count3@42000 count2@43000 count1@44000');   // too short for next-up
  eq(types(M.stepCues(tl, 4)), 'start@45000 count2@46000 count1@47000');                // 3 would be the start
  eq(types(M.stepCues(tl, 5)), 'start@48000 count3@64000 count2@65000 count1@66000');   // 19 s: no halfway
  eq(types(M.stepCues(tl, 0, { count: false, half: false })), 'start@0');
  eq(types(M.stepCues(tl, 1, { next: false, count: false })), 'start@20000');
  var long = M.expand(routine([iv('rest', 60), iv('work', 45)]));
  eq(types(M.stepCues(long, 0)).split(' ')[1], 'next@50000');                            // 10 s before the end at most
  eq(types(M.stepCues(long, 1)).split(' ')[1], 'half@82000');
  var last = M.expand(routine([iv('rest', 30)]));
  eq(types(M.stepCues(last, 0)), 'start@0 count3@27000 count2@28000 count1@29000');      // nothing comes next
});

test('cues: windows are (from, to]; the first start needs from < 0; the end fires once', function () {
  var tl = tab(10);
  eq(types(M.cuesBetween(tl, -1, 0)), 'start@0');
  eq(types(M.cuesBetween(tl, 0, 4999)), '');
  eq(types(M.cuesBetween(tl, 0, 5000)), 'next@5000');
  eq(types(M.cuesBetween(tl, 6900, 10000)), 'count3@7000 count2@8000 count1@9000 start@10000');
  eq(types(M.cuesBetween(tl, 10000, 10000)), '');
  var all = M.cuesBetween(tl, -1, tl.total);
  var n = {};
  all.forEach(function (c) { n[c.type] = (n[c.type] || 0) + 1; });
  deq(n, { start: 17, half: 8, next: 8, count: 51, end: 1 });   // the last rest has nothing next
  eq(all[all.length - 1].type, 'end');
  eq(types(M.cuesBetween(tl, tl.total, tl.total + 5000)), '');
  var pos = all.map(function (c) { return c.pos; });
  deq(pos.slice().sort(function (a, b) { return a - b; }), pos);
});

test('cues: halfway counts — a 20 s work gets one', function () {
  var tl = tab();
  var halves = M.cuesBetween(tl, -1, tl.total).filter(function (c) { return c.type === 'half'; });
  eq(halves.length, 0 + 8 * 0 + (M.stepCues(tl, 0).some(function (c) { return c.type === 'half'; }) ? 8 : 0));
  eq(halves.length, 8);
  eq(halves[0].pos, 10000);
});

test('catch-up: ticks fire in time; a big jump drops stale cues and announces the step once', function () {
  var tl = tab(10);
  deq(M.catchUp(tl, 9500, 10200, 1500).map(function (c) { return c.type; }), ['start']);
  var f = M.catchUp(tl, 5000, 107000, 1500);           // locked from 5 s to 107 s
  eq(types(f), 'start@107000');
  eq(f[0].late, true); eq(f[0].i, 7); eq(f[0].left, 13000);
  f = M.catchUp(tl, 5000, 117200, 1500);
  eq(types(f), 'start@117200 count3@117000');           // a slightly late beep still plays
  f = M.catchUp(tl, 110500, 120300, 1500);             // the start itself is within reach
  eq(types(f), 'count1@119000 start@120000');
  eq(f[1].late, undefined);
  f = M.catchUp(tl, 5000, tl.total, 1500);             // came back right at the end
  eq(types(f), 'count1@249000 end@250000');
  f = M.catchUp(tl, 5000, tl.total, 500);
  eq(types(f), 'end@250000');
  f = M.catchUp(tl, 5000, 7200, 1500);                 // nothing skipped: no announcement
  eq(types(f), 'count3@7000');
});

test('cue text: phases, names, last round, short rests, set rests, late', function () {
  var tl = M.expand(routine([iv('warm', 60, 'Easy pace'), grp(3, [iv('work', 20), iv('rest', 5)], { s: 2, sr: 30 }), iv('cool', 60)]), { lead: 10 });
  function say(i, extra) { var c = { type: 'start', i: i }; for (var k in extra || {}) c[k] = extra[k]; return M.cueText(tl, c); }
  eq(say(0), 'Get ready. First up: Easy pace');
  eq(say(1), 'Warm-up. Easy pace');
  eq(say(2), 'Work');
  eq(say(3), 'Rest. Next: Work');
  eq(tl.steps[6].k, 'work'); eq(say(6), 'Work');                 // round 3 of set 1: not the last round overall
  eq(tl.steps[7].k, 'set'); eq(say(7), 'Set 1 of 2 done. Rest');
  eq(tl.steps[12].r, 3); eq(tl.steps[12].s, 2); eq(say(12), 'Last round. Work');
  eq(say(tl.steps.length - 1), 'Cool-down');
  eq(say(3, { late: true, left: 3200 }), 'Rest. Next: Work. 4 seconds left');
  eq(M.cueText(tl, { type: 'half', i: 2 }), 'Halfway');
  eq(M.cueText(tl, { type: 'next', i: 7 }), 'Next up: Work');
  eq(M.cueText(tl, { type: 'count', i: 2, n: 3 }), '');
  eq(M.cueText(tl, { type: 'end', i: tl.steps.length }), 'Workout complete. Nice work!');
  var run = M.expand(B('b-run'));
  eq(M.cueText(run, { type: 'start', i: 2 }), 'Walk');
  eq(M.cueText(run, { type: 'next', i: 2 }), 'Next up: Run');
});

// ---- days, history, streaks ---------------------------------------------------------------------
function entry(day, pct, extra) {
  var e = { id: 'e' + day.replace(/-/g, '') + (extra && extra.id || ''), at: M.toMs(day) + 12 * 3600e3, day: day, rid: 'b-tabata', n: 'Tabata', dur: 240, plan: 240, w: 160, pct: pct, done: pct >= 100 ? 1 : 0 };
  for (var k in extra || {}) if (k !== 'id') e[k] = extra[k];
  return M.normEntry(e);
}

test('days: keys, weeks, month grid', function () {
  assert.ok(M.isKey('2028-02-29')); assert.ok(!M.isKey('2026-02-29')); assert.ok(!M.isKey('2026-1-1'));
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.diffDays('2027-01-01', '2026-12-25'), 7);
  eq(M.dow('2026-12-08'), 2);                           // a Tuesday
  eq(M.weekStart('2026-12-08', 1), '2026-12-07');
  eq(M.weekStart('2026-12-08', 0), '2026-12-06');
  eq(M.fmtDay('2026-12-08', true), 'Tue 8 Dec 2026');
  var g = M.monthGrid(2026, 11, 1);
  eq(g.length, 5);
  eq(g[0][0].k, '2026-11-30'); eq(g[0][0].inMonth, false); eq(g[0][1].k, '2026-12-01');
  eq(g[4][6].k, '2027-01-03');
  g = M.monthGrid(2026, 1, 0);                            // Feb 2026 starts on a Sunday
  eq(g.length, 4); eq(g[0][0].k, '2026-02-01'); eq(g[3][6].k, '2026-02-28');
  g = M.monthGrid(2026, 7, 1);                            // Aug 2026: six rows
  eq(g.length, 6);
  eq(M.localKey(new Date(2026, 11, 8, 23, 59)), '2026-12-08');
});

test('history: streaks follow counted days; today is pending', function () {
  var log = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06', '2026-12-07'].map(function (d) { return entry(d, 100); });
  deq(M.streak(log, '2026-12-08'), { cur: 3, best: 3, today: false });
  log.push(entry('2026-12-08', 60));
  deq(M.streak(log, '2026-12-08'), { cur: 4, best: 4, today: true });
  deq(M.streak(log, '2026-12-10'), { cur: 0, best: 4, today: false });
  var weak = [entry('2026-12-07', 49), entry('2026-12-06', 100)];
  deq(M.streak(weak, '2026-12-08'), { cur: 0, best: 1, today: false });  // under half doesn't count
  deq(M.streak([], '2026-12-08'), { cur: 0, best: 0, today: false });
  eq(M.counts(entry('2026-12-01', 50)), true);
  eq(M.counts(entry('2026-12-01', 49)), false);
  eq(M.weekCount(log, '2026-12-08', 1), 2);              // Mon 7 + Tue 8
  eq(M.weekCount(log, '2026-12-08', 0), 3);              // Sun 6 + Mon 7 + Tue 8
  var two = [entry('2026-12-08', 100), entry('2026-12-08', 20, { id: 'b', dur: 60 }), entry('2026-11-30', 100)];
  var ds = M.dayStats(two);
  eq(ds['2026-12-08'].n, 2); eq(ds['2026-12-08'].secs, 300); eq(ds['2026-12-08'].ok, true);
  deq(M.monthTotals(two, '2026-12'), { n: 2, secs: 300 });
  deq(M.monthTotals(two, '2026-10'), { n: 0, secs: 0 });
});

test('history: an entry from a finished or stopped run', function () {
  var tl = tab(10), run = M.newRun(tl), t = new Date(2026, 11, 8, 18, 5).getTime();
  M.start(tl, run, t);
  M.update(tl, run, t + 400000);
  var e = M.entryFromRun(tl, run, { id: 'w1', rid: 'b-tabata', name: 'Tabata 20/10', nowS: NOW });
  deq(e, { id: 'w1', at: t, day: '2026-12-08', rid: 'b-tabata', n: 'Tabata 20/10', dur: 240, plan: 240, w: 160, pct: 100, done: 1, u: NOW });
  var r2 = M.newRun(tl);
  M.start(tl, r2, t);
  M.stop(tl, r2, t + 70000);
  e = M.entryFromRun(tl, r2, { id: 'w2', rid: 'b-tabata', name: 'Tabata 20/10', nowS: NOW });
  eq(e.done, 0); eq(e.pct, 25); eq(e.dur, 60); eq(e.w, 40);   // the 10 s get-ready isn't training time
  var r3 = M.newRun(tl);                                     // skipping the get-ready: nothing to take off
  M.start(tl, r3, t); M.skip(tl, r3, t + 2000); M.stop(tl, r3, t + 32000);
  eq(M.trainMs(tl, r3), 30000);
  eq(M.normEntry({ id: 'x', at: 0 }), null);
  eq(M.normEntry({ id: 'x', at: 5, pct: 900 }).pct, 100);
});

// ---- synced blob ---------------------------------------------------------------------------------
function st(routines, log, gone) { var s = M.emptyState(); s.routines = routines || []; s.log = log || []; s.gone = gone || {}; return s; }
function R(id, name, u, o) { var r = M.normRoutine({ id: id, name: name, blocks: [iv('work', 30)], o: o || 0, c: 10 }, 10); r.u = u; return r; }

test('blob: normalize / serialize round trip, junk, built-in ids, tombstones, caps', function () {
  var raw = {
    v: 1,
    routines: [{ id: 'r1', name: 'Mine', icon: '🔥', blocks: [{ k: 'work', d: 20 }, { t: 'g', r: 2, items: [{ k: 'rest', d: 5, n: 'Breathe' }] }], u: NOW - 50, o: 1, c: 40 },
      { id: 'r1', name: 'Dupe', blocks: [], u: NOW }, { id: 'b-tabata', name: 'Sneaky', blocks: [] }, { id: 'r2', name: 'Deleted', blocks: [], u: NOW - 200 }, 'junk'],
    log: [entry('2026-12-01', 100), entry('2026-12-02', 30), { id: 'bad' }, entry('2026-12-01', 100)],
    gone: { r2: NOW - 100, old: NOW - 500 * 86400, 'bad key!': NOW },
  };
  var s = M.normalize(raw, NOW);
  eq(s.routines.length, 1); eq(s.routines[0].name, 'Mine'); eq(s.routines[0].blocks[1].items[0].n, 'Breathe');
  eq(s.log.length, 2); eq(s.log[0].day, '2026-12-02');      // newest first
  deq(s.gone, { r2: NOW - 100 });                             // 'old' expired, bad key dropped
  var back = M.normalize(JSON.parse(JSON.stringify(M.serialize(s))), NOW);
  assert.ok(M.same(s, back));
  deq(M.serialize(back).routines[0].blocks, [{ k: 'work', d: 20 }, { t: 'g', r: 2, s: 1, sr: 0, skip: 0, items: [{ k: 'rest', d: 5, n: 'Breathe' }] }]);
  eq(M.normalize(null, NOW).routines.length, 0);
  eq(M.normalize({ routines: 'x', log: 5 }, NOW).log.length, 0);
  var lots = []; for (var i = 0; i < M.MAX_LOG + 20; i++) lots.push({ id: 'e' + i, at: 1e12 + i * 1000, day: '2026-01-01' });
  var capped = M.normalize({ log: lots }, NOW);
  eq(capped.log.length, M.MAX_LOG); eq(capped.log[0].id, 'e' + (M.MAX_LOG + 19));
});

test('merge: newest routine edit wins, ties go to remote, tombstones beat older edits', function () {
  var a = st([R('r1', 'Local new', 200), R('r2', 'Only local', 50), R('r3', 'Tie local', 70)]);
  var b = st([R('r1', 'Remote old', 100), R('r3', 'Tie remote', 70), R('r4', 'Only remote', 60)]);
  var m = M.merge(a, b);
  deq(m.routines.map(function (r) { return r.name; }).sort(), ['Local new', 'Only local', 'Only remote', 'Tie remote']);
  // deleted on one device, edited earlier on the other → stays deleted
  var del = st([R('r2', 'x', 50)], [], {});
  var gone = st([], [], { r2: 80 });
  eq(M.merge(del, gone).routines.length, 0);
  eq(M.merge(gone, del).routines.length, 0);
  // edited after the deletion → back
  var later = st([R('r2', 'Edited later', 90)]);
  eq(M.merge(gone, later).routines[0].name, 'Edited later');
  eq(M.merge(later, gone).gone.r2, 80);
  // merge doesn't share objects with its inputs
  var mm = M.merge(a, b);
  mm.routines[0].blocks[0].d = 999;
  eq(a.routines[0].blocks[0].d === 999 || b.routines[0].blocks[0].d === 999, false);
});

test('merge: the log is a union by id; deletions travel; same result both ways', function () {
  var e1 = entry('2026-12-01', 100), e2 = entry('2026-12-02', 100), e3 = entry('2026-12-03', 40);
  var a = st([], [e1, e2]), b = st([], [e2, e3]);
  var ab = M.merge(a, b), ba = M.merge(b, a);
  deq(ab.log.map(function (e) { return e.day; }), ['2026-12-03', '2026-12-02', '2026-12-01']);
  assert.ok(M.same(ab, ba));
  var c = st([], [e1, e2, e3]);
  M.removeEntry(c, e2.id, NOW);
  eq(c.log.length, 2); eq(c.gone[e2.id], NOW);
  var back = M.merge(ab, c);
  deq(back.log.map(function (e) { return e.day; }), ['2026-12-03', '2026-12-01']);
  assert.ok(M.same(M.merge(c, ab), back));
  eq(M.removeEntry(c, 'nope', NOW), false);
  // merging the result again changes nothing (idempotent)
  assert.ok(M.same(M.merge(back, back), back));
});

test('putRoutine / removeRoutine / fit', function () {
  var s = st([R('r1', 'One', 10, 0)]);
  var x = M.putRoutine(s, M.normRoutine({ id: 'r2', name: 'Two', blocks: [iv('work', 5)] }, 1), NOW);
  eq(x.o, 1); eq(x.c, NOW); eq(x.u, NOW); eq(s.routines.length, 2);
  var ed = M.cloneRoutine(s.routines[0]); ed.name = 'One (edited)';
  M.putRoutine(s, ed, NOW + 5);
  eq(s.routines[0].name, 'One (edited)'); eq(s.routines[0].o, 0); eq(s.routines[0].c, 10); eq(s.routines[0].u, NOW + 5);
  assert.ok(M.removeRoutine(s, 'r1', NOW + 6));
  eq(s.gone.r1, NOW + 6);
  M.putRoutine(s, ed, NOW + 7);                          // saved again (undo): the tombstone goes
  eq(s.gone.r1, undefined);
  var big = st([], []);
  for (var i = 0; i < 400; i++) big.log.push(entry(M.addDays('2025-01-01', i), 100));
  big.log.sort(function (a, b) { return b.at - a.at; });
  var size = JSON.stringify(M.serialize(big)).length;
  var dropped = M.fit(big, Math.floor(size / 2));
  assert.ok(dropped > 0);
  assert.ok(JSON.stringify(M.serialize(big)).length <= size / 2);
  eq(big.log[0].day, M.addDays('2025-01-01', 399));      // the newest are kept
  eq(M.fit(big, 1e9), 0);
});

// ---- builder moves ---------------------------------------------------------------------------------
function names(bs) {
  return bs.map(function (b) { return b.t === 'g' ? '[' + b.items.map(function (x) { return x.n; }).join(' ') + ']' : b.n; }).join(' ');
}
function sample() { return M.normBlocks([iv('warm', 5, 'A'), grp(2, [iv('work', 5, 'B'), iv('rest', 5, 'C')]), iv('cool', 5, 'D')], true); }

test('builder: moveTo between the top level and groups', function () {
  var bs = sample();
  deq(M.moveTo(bs, [0], 1, 1), [0, 1]);                  // A into the group, between B and C
  eq(names(bs), '[B A C] D');
  bs = sample();
  deq(M.moveTo(bs, [1, 0], -1, 3), [3]);                 // B out to the very end
  eq(names(bs), 'A [C] D B');
  bs = sample();
  deq(M.moveTo(bs, [1, 1], 1, 0), [1, 0]);               // C before B (same list)
  eq(names(bs), 'A [C B] D');
  bs = sample();
  deq(M.moveTo(bs, [0], -1, 3), [2]);                    // A to the end (index counted before the move)
  eq(names(bs), '[B C] D A');
  bs = sample();
  deq(M.moveTo(bs, [1], -1, 0), [0]);                    // the group first
  eq(names(bs), '[B C] A D');
  bs = sample();
  eq(M.moveTo(bs, [1], 1, 0), null);                     // no nesting
  eq(M.moveTo(bs, [0], 2, 0), null);                     // D isn't a group
  eq(M.moveTo(bs, [9], -1, 0), null);
  eq(names(bs), 'A [B C] D');
});

test('builder: moveStep walks in reading order, in and out of groups', function () {
  var bs = sample();
  deq(M.moveStep(bs, [0], 1), [0, 0]);                   // A steps into the group
  eq(names(bs), '[A B C] D');
  deq(M.moveStep(bs, [0, 0], -1), [0]);                  // and back out
  eq(names(bs), 'A [B C] D');
  deq(M.moveStep(bs, [2], -1), [1, 2]);                  // D steps into the group from below
  eq(names(bs), 'A [B C D]');
  deq(M.moveStep(bs, [1, 2], 1), [2]);                   // and out below it
  deq(M.moveStep(bs, [1, 0], 1), [1, 1]);                // within the group
  eq(names(bs), 'A [C B] D');
  deq(M.moveStep(bs, [1], -1), [0]);                     // a group swaps with its neighbor
  eq(names(bs), '[C B] A D');
  eq(M.moveStep(bs, [0], -1), null);
  eq(M.moveStep(bs, [2], 1), null);
  eq(M.removeAt(bs, [0, 0]).n, 'C');
  eq(names(bs), '[B] A D');
  eq(M.getAt(bs, [0, 5]), null);
});

// ---- the note summary ------------------------------------------------------------------------------
test('summary text and where it lands in the note', function () {
  var e = entry('2026-12-08', 100, { n: 'Tabata 20/10' });
  eq(M.summaryText(e, { time: '6:05 pm', streak: 3, exercises: ['Squats', 'Push_ups'] }),
    '**Workout · Tabata 20/10** — Tue 8 Dec 2026, 6:05 pm\n- Time: 4:00 · finished ✓\n- Work: 2:40\n- Exercises: Squats, Push\\_ups\n- Streak: 3 days');
  var s = entry('2026-12-08', 42, { n: 'My *best*', dur: 100 });
  eq(M.summaryText(s), '**Workout · My \\*best\\*** — Tue 8 Dec 2026\n- Time: 1:40 (planned 4:00) · stopped at 42%\n- Work: 2:40');
  function apply(doc, pos, block) {
    var starts = [0], lines = doc.split('\n'), i, n = 0;
    for (i = 0; i < lines.length - 1; i++) starts.push(starts[i] + lines[i].length + 1);
    for (i = 0; i < lines.length; i++) if (pos >= starts[i] && pos <= starts[i] + lines[i].length) { n = i; break; }
    var p = M.insertPlan(lines[n], starts[n], starts[n] + lines[n].length, n ? lines[n - 1] : null, n < lines.length - 1 ? lines[n + 1] : null, block);
    return doc.slice(0, p.from) + p.insert + doc.slice(p.to);
  }
  eq(apply('', 0, 'B'), 'B');
  eq(apply('a', 1, 'B'), 'a\n\nB');
  eq(apply('a\n\nb', 2, 'B'), 'a\n\nB\n\nb');
  eq(apply('a\nb', 0, 'B'), 'a\n\nB\n\nb');
});

console.log((process.exitCode ? 'intervals: FAILED — ' : 'intervals: ok — ') + checks + ' checks');
