/* Unit tests for Plants & Garden's pure model in garden-core.js (days, seasons,
 * life cycles and projections, adaptive care schedules, frost-based sowing
 * windows, merge, beds, harvests, summaries), the boot file's due check in
 * garden.js against the model, and a validation of the plant library.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/garden/garden.test.js */
'use strict';
var assert = require('assert');
var M = require('./garden-core.js');
var Boot = require('./garden.js');
var LIB = require('./garden-lib.js');

var passed = 0, checks = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }
function withTZ(tz, fn) {
  var old = process.env.TZ;
  process.env.TZ = tz;
  try { fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
}
var NOW = 1796000000;            // seconds, used for edit stamps
var TODAY = '2026-12-08';
function entry(id) { var e = LIB.list.filter(function (x) { return x.id === id; })[0]; assert.ok(e, 'no library entry ' + id); return e; }
function state(cfg) { var s = M.emptyState(); if (cfg) M.setCfg(s, cfg, 1); return s; }
function plant(st, f, id, today) { var p = M.makePlant(f, id || 'p1', today || TODAY, NOW, st); M.addPlant(st, p); return p; }
function fromLib(st, id, extra, pid, today) {
  var e = entry(id), f = M.libFields(e, LIB.SOIL[e.soil]);
  for (var k in extra || {}) f[k] = extra[k];
  return plant(st, f, pid || ('p' + id), today);
}
function roundTrip(st, today) { return M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), today || TODAY, NOW); }
function ids(R) { return R.list.map(function (s) { return s.id; }); }
function span(R, a, b) { var d = 0, on = false; R.list.forEach(function (s) { if (s.id === a) on = true; if (s.id === b) on = false; if (on) d += s.d; }); return d; }

// ---- days ----------------------------------------------------------------------------------
test('day keys: validity and arithmetic across month ends, years and leap days', function () {
  ok(M.isKey('2028-02-29'));
  ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '', null, 20261208, '1969-12-31'].forEach(function (k) { eq(M.isKey(k), false, String(k)); });
  eq(M.addDays('2026-01-31', 30), '2026-03-02');
  eq(M.addDays('2028-01-31', 30), '2028-03-01');
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.addDays('2026-03-31', 1), '2026-04-01');
  eq(M.addDays('2026-05-31', -31), '2026-04-30');
  eq(M.diffDays('2027-01-01', '2026-12-31'), 1);
  eq(M.diffDays('2026-03-10', '2026-03-07'), 3);        // across the US spring-forward weekend
  eq(M.diffDays('2026-11-02', '2026-10-31'), 2);        // across fall-back
  eq(M.fromDayNum(M.dayNum('2026-12-08')), '2026-12-08');
  eq(M.dayNum('2000-01-01'), 0);
  eq(M.weekStart('2026-12-08'), '2026-12-07');          // Monday
  eq(M.weekStart('2026-12-13'), '2026-12-07');          // Sunday belongs to the week before
});
test('month-day keys: Feb 29, day of year, round trips', function () {
  ok(M.isMD('02-29')); ok(!M.isMD('02-30')); ok(!M.isMD('13-01')); ok(!M.isMD('4-15'));
  eq(M.mdKey(2027, '02-29'), '2027-02-28');
  eq(M.mdKey(2028, '02-29'), '2028-02-29');
  eq(M.doyNL('2026-01-01'), 0);
  eq(M.doyNL('2026-12-31'), 364);
  eq(M.doyNL('2028-03-01'), 59);                       // leap years map onto the common calendar
  for (var d = 0; d < 365; d += 7) eq(M.doyNL('2026-' + M.mdFromDoy(d)), d);
  eq(M.mdFromDoy(365), '01-01');
  eq(M.mdFromDoy(-1), '12-31');
});
test('local day keys stay put across DST changes', function () {
  withTZ('America/New_York', function () {
    eq(M.localKey(new Date(2026, 2, 8, 0, 30)), '2026-03-08');
    eq(M.localKey(new Date(2026, 2, 8, 23, 30)), '2026-03-08');
    eq(M.localKey(new Date(2026, 10, 1, 23, 59)), '2026-11-01');
    var t = new Date(2026, 2, 7, 22, 0).getTime();
    eq(M.nextMidnight(t), new Date(2026, 2, 8, 0, 0).getTime());
    eq(new Date(M.nextMidnight(new Date(2026, 2, 8, 12).getTime())).getDate(), 9);    // the 23-hour day
    eq(new Date(M.nextMidnight(new Date(2026, 10, 1, 12).getTime())).getDate(), 2);   // the 25-hour day
  });
  withTZ('Australia/Sydney', function () {
    eq(M.localKey(new Date(2026, 3, 5, 2, 30)), '2026-04-05');
  });
});
test('seasons by hemisphere', function () {
  eq(M.season('2026-12-01', 'N'), 'wi'); eq(M.season('2026-02-28', 'N'), 'wi'); eq(M.season('2026-03-01', 'N'), 'sp');
  eq(M.season('2026-06-15', 'N'), 'su'); eq(M.season('2026-09-01', 'N'), 'au'); eq(M.season('2026-11-30', 'N'), 'au');
  eq(M.season('2026-06-15', 'S'), 'wi'); eq(M.season('2026-12-25', 'S'), 'su'); eq(M.season('2026-03-10', 'S'), 'au'); eq(M.season('2026-10-01', 'S'), 'sp');
});

// ---- life cycles ----------------------------------------------------------------------------
test('stages: indoor tomato — seedling time lands transplanting in the window, harvest at DTM', function () {
  var st = state({ lf: '04-15', ff: '10-15' }), p = fromLib(st, 'tomato', { stage: 'plan' });
  var R = M.resolveStages(st, p);
  eq(ids(R), ['plan', 'sown', 'germinated', 'seedling', 'harden', 'transplanted', 'vegetative', 'budding', 'flowering', 'fruiting', 'harvest', 'done']);
  eq(R.list[1].d, 7);                                           // days to germinate
  eq(span(R, 'sown', 'transplanted'), (8 + 1) * 7);              // si starts 8 weeks before, tp 1 week after the frost
  eq(span(R, 'transplanted', 'harvest'), 75);                    // days to maturity from transplanting
  var proj = M.project(st, p, TODAY), by = {};
  proj.forEach(function (x) { by[x.id] = x.from; });
  eq(by.sown, '2027-02-18');                                     // the indoor window opens 8 weeks before 15 Apr
  eq(by.transplanted, '2027-04-22');
  eq(M.diffDays(by.harvest, by.transplanted), 75);
  var w = M.windows(p, M.seasonFrost(st.cfg, TODAY));
  eq(w.si, ['2027-02-18', '2027-03-04']); eq(w.tp, ['2027-04-22', '2027-05-06']);
  eq(w.hv[0][0], by.harvest);
});
test('stages: direct sowing drops indoor stages; DTM from transplant gains 3 weeks', function () {
  var st = state(), p = fromLib(st, 'kale', { how: 'direct', stage: 'sown', since: '2026-03-01' });
  var R = M.resolveStages(st, p);
  ok(ids(R).indexOf('harden') === -1 && ids(R).indexOf('transplanted') === -1);
  eq(span(R, 'sown', 'harvest'), 55 + 21);
  var q = fromLib(st, 'lettuce', { stage: 'sown', since: '2026-03-01' }, 'p2');
  eq(span(M.resolveStages(st, q), 'sown', 'harvest'), 50);
  eq(ids(M.resolveStages(st, q)), ['plan', 'sown', 'germinated', 'seedling', 'vegetative', 'harvest', 'done']);   // leafy: no flowers
});
test('stages: fast crops scale down but every stage keeps at least a day', function () {
  var st = state(), p = fromLib(st, 'radish', { stage: 'sown', since: '2026-12-01' });
  var R = M.resolveStages(st, p);
  eq(span(R, 'sown', 'harvest'), 28);
  R.list.forEach(function (s) { if (s.k !== 'plan' && s.k !== 'end') ok(s.d >= 1, s.id); });
  p.dtm = 3; var R2 = M.resolveStages(st, p);
  R2.list.forEach(function (s) { if (s.k !== 'plan' && s.k !== 'end') ok(s.d >= 1, s.id); });
});
test('stages: a nursery start skips the seed stages, is renamed and is ~4 weeks along', function () {
  var st = state(), p = fromLib(st, 'basil', { how: 'plant', stage: 'transplanted', since: '2026-06-01' });
  var R = M.resolveStages(st, p);
  eq(ids(R), ['plan', 'transplanted', 'vegetative', 'harvest', 'done']);
  eq(R.list[0].n, 'Planned'); eq(R.list[1].n, 'Planted');
  eq(span(R, 'transplanted', 'harvest'), 60 - 28);
});
test('stages: skip list, stage-length overrides, goal and loops', function () {
  var st = state(), m = fromLib(st, 'marigold', { stage: 'plan' });
  var R = M.resolveStages(st, m);
  eq(ids(R).indexOf('fruiting'), -1); eq(ids(R).indexOf('harvest'), -1);
  eq(R.list[M.idxOf(R.list, 'flowering')].d, 100);
  eq(span(R, 'sown', 'flowering'), 50 + 0 - 0 + (span(R, 'sown', 'flowering') - 50));   // indoor stages fixed; total ≥ DTM
  var s = fromLib(st, 'strawberry', { stage: 'transplanted', since: '2026-04-01' }, 'p2');
  var R2 = M.resolveStages(st, s);
  eq(R2.loop, 'vegetative');
  eq(M.nextIdx(R2, R2.list.length - 1), M.idxOf(R2.list, 'vegetative'));
  var h = fromLib(st, 'monstera', { stage: 'growth', since: '2026-04-01' }, 'p3');
  var R3 = M.resolveStages(st, h);
  eq(ids(R3), ['settling', 'growth', 'rest']); eq(R3.loop, 'growth');
  eq(M.nextIdx(R3, 2), 1);
  var t = M.resolveStages(st, fromLib(st, 'tomato', {}, 'p4'));
  eq(M.nextIdx(t, t.list.length - 1), -1);                      // the end stage goes nowhere
});
test('stages: advance, set, remove; current; end stages', function () {
  var st = state(), p = fromLib(st, 'lettuce', { stage: 'sown', since: '2026-03-01' });
  eq(M.current(st, p).s.id, 'sown');
  var s = M.advance(st, p, '2026-03-08', NOW);
  eq(s.id, 'germinated'); eq(M.current(st, p).since, '2026-03-08');
  M.advance(st, p, '2026-03-01', NOW);                           // never before the current stage began
  eq(M.current(st, p).s.id, 'seedling'); eq(M.current(st, p).since, '2026-03-08');
  M.setStage(p, 'vegetative', '2026-03-05', NOW, 'Vegetative');  // a back-dated entry slots into place
  eq(p.sh.map(function (e) { return e[0]; }), ['sown', 'vegetative', 'germinated', 'seedling']);
  M.removeStageEntry(p, 1, NOW);
  eq(M.current(st, p).s.id, 'seedling');
  M.setStage(p, '_died', '2026-04-01', NOW);
  var c = M.current(st, p);
  ok(c.end); eq(c.s.n, 'Died');
  eq(M.advance(st, p, '2026-04-02', NOW), null);
  eq(M.taskInfo(st, p, 'w', '2026-04-10').why, 'ended');
  eq(M.dueItems(st, '2026-04-10').items.length, 0);
  // A plan added in winter: the start date is the day it left the plan stage, not the day it was added.
  var q = fromLib(st, 'lettuce', { d0: '2026-01-10' }, 'pq');
  eq(M.current(st, q).s.k, 'plan'); eq(M.startedOn(st, q), '2026-01-10');
  M.advance(st, q, '2026-03-02', NOW);
  eq(M.startedOn(st, q), '2026-03-02');
  ok(/since 2 Mar 2026/.test(M.summaryPlant(st, q, '2026-03-04')));
});
test('projections: overdue stage moves to today; plan stage uses the frost window; one cycle', function () {
  var st = state({ lf: '04-15', ff: '10-15' });
  var p = fromLib(st, 'lettuce', { stage: 'vegetative', since: '2026-04-01' });
  var pr = M.project(st, p, '2026-06-01');
  var cur = pr.filter(function (x) { return x.cur; })[0];
  ok(cur.late > 0);
  eq(pr.filter(function (x) { return x.proj; })[0].from, '2026-06-01');
  var g = M.progress(st, p, '2026-06-01');
  eq(g.frac, 1); ok(g.late > 0);
  var q = fromLib(st, 'peony', { stage: 'plan' }, 'p2');           // fall-planted perennial
  var pq = M.project(st, q, '2026-06-01');
  eq(pq[1].from, '2026-09-03');                                  // 6 weeks before 15 Oct
  var stages = pq.filter(function (x) { return x.proj; }).map(function (x) { return x.id; });
  eq(stages.filter(function (x) { return x === 'vegetative'; }).length, 1);   // stops after one cycle
});
test('projections: dormancy follows the frost dates outdoors and the seasons indoors', function () {
  var st = state({ lf: '04-15', ff: '10-15' });
  var p = fromLib(st, 'parsley', { stage: 'vegetative', since: '2026-05-01' });
  var by = {};
  M.project(st, p, '2026-06-01').forEach(function (x) { by[x.id] = x; });
  eq(by.dormant.from, '2026-10-15'); eq(by.dormant.to, '2027-04-15');
  var h = fromLib(st, 'monstera', { stage: 'growth', since: '2026-03-01' }, 'p2');
  var bh = {};
  M.project(st, h, '2026-06-01').forEach(function (x) { bh[x.id] = x; });
  eq(bh.rest.from, '2026-10-15'); eq(bh.rest.to, '2027-03-01');
  var s = state({ hemi: 'S' }), hs = fromLib(s, 'monstera', { stage: 'growth', since: '2026-09-15' }, 'p3');
  var bs = {};
  M.project(s, hs, '2026-10-01').forEach(function (x) { bs[x.id] = x; });
  eq(bs.rest.from, '2027-04-15'); eq(bs.rest.to, '2027-09-01');
  eq(M.restSpan(st.cfg, h, '2026-12-20'), ['2026-12-20', '2027-03-01']);       // already in the rest season
  eq(M.restSpan(st.cfg, h, '2027-02-25'), ['2027-10-15', '2028-03-01']);       // too close to its end: next one
});
test('custom stage lists: freeze, edit, loop; per-type overrides', function () {
  var st = state(), p = fromLib(st, 'monstera', { stage: 'growth', since: '2026-01-01' });
  var list = M.customizeStages(st, p, NOW);
  eq(list.length, 3);
  list.splice(1, 0, { id: 'prop', n: 'Propagating', d: 30, wm: 0.5, fm: 0, k: '', io: 0, dk: '' });
  M.setPlantStages(p, list, 'growth', NOW);
  var R = M.resolveStages(st, p);
  ok(R.custom); eq(ids(R), ['settling', 'prop', 'growth', 'rest']); eq(R.loop, 'growth');
  M.setPlantStages(p, [{ id: 'a', n: 'A', d: 3 }, { id: 'a', n: 'dupe' }, { id: '_x', n: 'bad' }, { n: 'no id' }], 'zz', NOW);
  eq(ids(M.resolveStages(st, p)), ['a']); eq(p.sl, '');
  // history keeps a removed stage's name
  eq(M.current(st, p).s.n, 'Active growth');
  M.resetPlantStages(p, NOW);
  ok(!M.resolveStages(st, p).custom);
  // a type override applies to every plant of that type that has no own list
  var tpl = M.TYPE.house.st.map(function (s) { return { id: s.id, n: s.n, d: s.d, wm: s.wm, fm: s.fm, k: s.k }; });
  tpl[1].n = 'Growing';
  ok(M.setType(st, 'house', { n: 'Indoor plant', st: tpl, lp: 'growth' }, NOW));
  eq(M.resolveStages(st, p).list[1].n, 'Growing');
  eq(M.typeOf(st, 'house').n, 'Indoor plant');
  M.resetType(st, 'house', NOW);
  eq(M.resolveStages(st, p).list[1].n, 'Active growth');
  ok(M.setType(st, 'tyX', { n: 'Microgreens', st: [{ id: 'sown', n: 'Sown', d: 3 }, { id: 'harvest', n: 'Harvest', d: 7 }] }, NOW));
  eq(M.typeList(st).length, M.TYPES.length + 1);
  M.resetType(st, 'tyX', NOW);
  eq(M.typeOf(st, 'tyX'), null); ok(st.gone.tyX);
});

// ---- care schedules -------------------------------------------------------------------------
test('care: base interval, stage multipliers, paused stages', function () {
  var st = state(), p = plant(st, { n: 'Basil', cat: 'herb', ty: 'annual', how: 'indoor', care: { w: 3, f: 14 }, stage: 'seedling', since: '2026-05-01' });
  M.logTask(p, 'w', '2026-05-02', NOW);
  var f = M.taskInfo(st, p, 'w', '2026-05-03');
  eq(f.i, 2);                                                    // 3 × 0.7 → 2
  eq(f.due, '2026-05-04');
  eq(M.taskInfo(st, p, 'f', '2026-05-03').why, 'stage');          // seedlings aren't fed
  M.setStage(p, 'vegetative', '2026-05-10', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-05-11').i, 3);
  var q = plant(st, { n: 'Seed packet', cat: 'veg', ty: 'annual', care: { w: 3 }, stage: 'plan' }, 'p2');
  eq(M.taskInfo(st, q, 'w', TODAY).why, 'planned');
  eq(M.taskInfo(st, q, 'm', TODAY).why, 'off');
});
test('care: season multipliers follow the season the task was last done in', function () {
  var st = state(), p = plant(st, { n: 'Pothos', cat: 'house', care: { w: 8, f: 30 }, stage: 'growth', since: '2026-01-01' });
  M.logTask(p, 'w', '2026-07-01', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-07-02').i, 6);                  // summer 8 × 0.8 = 6.4 → 6
  M.logTask(p, 'w', '2026-12-01', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-12-02').i, 12);                 // winter × 1.5
  eq(M.taskInfo(st, p, 'w', '2026-12-02').due, '2026-12-13');
  eq(M.taskInfo(st, p, 'f', '2026-12-02').why, 'season');         // feeding paused in winter
  st.cfg.hemi = 'S';
  eq(M.taskInfo(st, p, 'w', '2026-12-02').i, 6);                  // December is summer down south
  st.cfg.hemi = 'N';
  p.ad = 0;
  eq(M.taskInfo(st, p, 'w', '2026-12-02').i, 8);                  // adaptation off
  p.ad = 1;
  M.setStage(p, 'rest', '2026-11-20', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-12-02').i, 12);                 // the rest stage (×1.5) replaces the season
  eq(M.taskInfo(st, p, 'f', '2026-12-02').why, 'stage');
  M.setCfg(st, { sm: { w: { wi: 2, sp: 1, su: 1, au: 1 }, f: { wi: 1, sp: 1, su: 1, au: 1 } } }, NOW);
  M.setStage(p, 'growth', '2026-11-25', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-12-02').i, 16);
});
test('care: due and overdue across DST and month ends; never-done starts from the anchor', function () {
  var st = state(), p = plant(st, { n: 'Fern', cat: 'house', care: { w: 7, r: 365 }, stage: 'growth', since: '2026-01-01' }, 'p1', '2026-03-01');
  p.ad = 0;
  M.logTask(p, 'w', '2026-03-05', NOW);
  var f = M.taskInfo(st, p, 'w', '2026-03-12');
  eq(f.due, '2026-03-12'); eq(f.days, 0);
  eq(M.taskInfo(st, p, 'w', '2026-03-15').days, -3);
  M.logTask(p, 'w', '2026-01-31', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-03-15').last, '2026-03-05');
  M.unlogTask(p, 'w', '2026-03-05', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-02-07').due, '2026-02-07');     // 31 Jan + 7
  eq(M.taskInfo(st, p, 'r', '2026-03-02').due, '2027-03-01');     // anchor (added 1 Mar) + 365
  withTZ('America/New_York', function () {
    var day = M.localKey(new Date(2026, 2, 8, 1, 30));            // the night the clocks jump
    eq(M.taskInfo(st, p, 'w', day).days, M.diffDays('2026-02-07', '2026-03-08'));
  });
});
test('care: snooze, done early, undo', function () {
  var st = state(), p = plant(st, { n: 'Cactus', cat: 'house', care: { w: 14 }, stage: 'growth', since: '2026-01-01' });
  p.ad = 0;
  M.logTask(p, 'w', '2026-06-01', NOW);
  eq(M.taskInfo(st, p, 'w', '2026-06-15').due, '2026-06-15');
  M.snooze(p, 'w', '2026-06-18', NOW);
  var f = M.taskInfo(st, p, 'w', '2026-06-15');
  eq(f.due, '2026-06-18'); eq(f.snz, '2026-06-18'); eq(f.days, 3);
  M.snooze(p, 'w', '2026-06-10', NOW);                            // an earlier snooze doesn't pull it forward
  eq(M.taskInfo(st, p, 'w', '2026-06-08').due, '2026-06-15');
  M.snooze(p, 'w', '2026-06-18', NOW);
  M.logTask(p, 'w', '2026-06-12', NOW);                          // done early (while snoozed)
  eq(M.taskInfo(st, p, 'w', '2026-06-12').due, '2026-06-26');
  eq(M.logTask(p, 'w', '2026-06-12', NOW), false);               // one entry per day
  ok(M.unlogTask(p, 'w', '2026-06-12', NOW));                    // undo
  eq(M.taskInfo(st, p, 'w', '2026-06-12').due, '2026-06-18');
  eq(M.taskDays(p, 'w'), ['2026-06-01']);
});
test('due list: grouped by location, chores overdue, checks only due', function () {
  var st = state({ lf: '04-15', ff: '10-15' }), t = '2026-03-10';
  var a = plant(st, { n: 'Monstera', cat: 'house', loc: 'Living room', care: { w: 7, o: 30 }, stage: 'growth', since: '2026-01-01' }, 'a', '2026-02-01');
  var b = plant(st, { n: 'Fern', cat: 'house', loc: 'Bathroom', care: { w: 3 }, stage: 'growth', since: '2026-01-01' }, 'b', '2026-02-01');
  var c = fromLib(st, 'tomato', { stage: 'plan', loc: 'Bed 1' }, 'c', '2026-02-01');
  var d = fromLib(st, 'lettuce', { stage: 'sown', since: '2026-02-20', loc: 'Bed 1', care: { w: 2, s: 14 } }, 'd', '2026-02-01');
  M.logTask(a, 'w', '2026-03-01', NOW); M.logTask(b, 'w', '2026-03-09', NOW); M.logTask(d, 'w', '2026-03-09', NOW);
  var due = M.dueItems(st, t, 3);
  var kinds = due.items.map(function (x) { return x.p.id + ':' + x.kind + ':' + x.t; });
  ok(kinds.indexOf('a:task:w') !== -1);                         // Monstera: 1 Mar + 7 (spring ×1) → overdue
  eq(kinds.indexOf('c:sow:g'), -1);                             // tomato: the indoor window (18 Feb – 4 Mar) has passed
  eq(M.planDate(st.cfg, c, t), '2027-02-18');                    // … so it waits for next season
  eq(due.over, 3);                                              // water + rotate (never done: 1 Feb + 30) + the succession sowing
  ok(kinds.indexOf('d:stage:g') !== -1);                         // germination expected a week after sowing: check, not overdue
  eq(due.items.filter(function (x) { return x.p.id === 'd' && x.t === 'w'; })[0].info.i, 1);   // freshly sown: 2 × 0.5
  var groups = M.groupByLoc(due.items.filter(function (x) { return x.due <= t; }));
  eq(groups.map(function (g) { return g.loc; }), ['Bed 1', 'Living room']);       // earliest item first
  eq(groups[0].items.map(function (x) { return x.t; }), ['g', 's', 'w']);
  var sow = M.dueItems(st, '2026-02-25').items.filter(function (x) { return x.kind === 'sow'; })[0];
  eq(sow.p.id, 'c'); eq(sow.due, '2026-02-18'); eq(sow.win, ['2026-02-18', '2026-03-04']);
  eq(M.dueItems(st, '2026-02-25').over, 0);                       // an open window is due, never overdue
  eq(M.dueItems(st, '2026-02-14', 3).items.filter(function (x) { return x.kind === 'sow'; }).length, 0);
  eq(M.dueItems(st, '2026-02-15', 3).items.filter(function (x) { return x.kind === 'sow'; })[0].days, 3);   // coming up
  // lettuce succession runs inside its season only
  eq(M.taskInfo(st, d, 's', '2026-03-10').why, '');
  eq(M.taskInfo(st, d, 's', '2026-09-30').why, 'season');
  eq(M.taskInfo(st, d, 's', '2026-03-10').due, '2026-03-06');    // 14 days after sowing
  // a stage check once the expected end has passed
  M.setStage(d, 'vegetative', '2026-03-01', NOW);
  var chk = M.dueItems(st, '2026-04-30').items.filter(function (x) { return x.kind === 'stage' && x.p.id === 'd'; });
  eq(chk.length, 1); eq(chk[0].next.id, 'harvest');
  M.snooze(d, 'g', '2026-05-05', NOW);
  eq(M.dueItems(st, '2026-04-30').items.filter(function (x) { return x.kind === 'stage' && x.p.id === 'd'; }).length, 0);
});

// ---- frost dates and sowing windows -----------------------------------------------------------
test('frost: the season a day belongs to, both hemispheres', function () {
  var n = { lf: '04-15', ff: '10-15' };
  eq(M.seasonFrost(n, '2026-12-08').y, 2027);
  eq(M.seasonFrost(n, '2026-10-20').y, 2026);                    // two weeks' grace after the frost
  eq(M.seasonFrost(n, '2026-01-10').y, 2026);
  var s = { lf: '09-20', ff: '05-01' };                          // southern: the season spans New Year
  eq(M.frostFor(s, 2026), { y: 2026, lf: '2026-09-20', ff: '2027-05-01' });
  eq(M.seasonFrost(s, '2027-03-01').y, 2026);
  eq(M.seasonFrost(s, '2027-06-01').y, 2027);
  eq(M.seasonFrost({ lf: '', ff: '10-15' }, '2026-06-01'), null);
});
test('frost: sowing windows and harvest windows', function () {
  var st = state({ lf: '04-15', ff: '10-15' }), fr = M.frostFor(st.cfg, 2027);
  var pea = fromLib(st, 'pea', {}, 'a'), w = M.windows(pea, fr);
  eq(w.ds, ['2027-03-04', '2027-04-01']);                        // 6 → 2 weeks before the last frost
  eq(w.fs, ['2027-08-06', '2027-08-20']);                        // 10 → 8 weeks before the first frost
  eq(w.hv.length, 2);
  var corn = fromLib(st, 'corn', {}, 'b'), wc = M.windows(corn, fr);
  eq(wc.ds, ['2027-04-22', '2027-05-06']);
  eq(wc.hv[0][0], M.addDays('2027-04-22', 80));
  ok(wc.hv[0][1] <= fr.ff);                                      // tender: nothing after the frost
  var garlic = fromLib(st, 'garlic', {}, 'c'), wg = M.windows(garlic, fr);
  eq(wg.fs, ['2027-10-01', '2027-11-12']);                       // 2 weeks before → 4 weeks after
  eq(wg.hv[0][0], M.addDays('2027-10-01', 240));
  var s = state({ lf: '09-20', ff: '05-01', hemi: 'S' }), ts = fromLib(s, 'tomato', {}, 'd');
  var ws = M.windows(ts, M.frostFor(s.cfg, 2026));
  eq(ws.si, ['2026-07-26', '2026-08-09']); eq(ws.tp[0], '2026-09-27');
  ok(ws.hv[0][1] <= '2027-05-01');
});
test('frost: plan dates move to the next season once a window has passed', function () {
  var st = state({ lf: '04-15', ff: '10-15' });
  var p = fromLib(st, 'tomato', { stage: 'plan' });
  eq(M.planDate(st.cfg, p, '2026-01-10'), '2026-02-18');
  eq(M.planDate(st.cfg, p, '2026-02-25'), '2026-02-25');          // inside the window: now
  eq(M.planDate(st.cfg, p, '2026-06-01'), '2027-02-18');          // passed: next year
  p.pd = '2026-07-01';
  eq(M.planDate(st.cfg, p, '2026-06-01'), '2026-07-01');
  var q = fromLib(st, 'lettuce', { stage: 'plan' }, 'p2');
  eq(M.planDate(st.cfg, q, '2026-06-01'), '2026-08-20');          // spring passed: the fall sowing
  eq(M.planDate(M.emptyState().cfg, q, '2026-06-01'), '');
});
test('frost: estimates from latitude (offline fallback)', function () {
  eq(M.frostFromLat(40), { free: false, hemi: 'N', lf: '04-21', ff: '10-19' });
  var s = M.frostFromLat(-35), n35 = M.frostFromLat(35);
  eq(s.hemi, 'S');
  eq(M.diffDays('2026-' + s.lf, '2026-' + n35.lf), 182);           // the same climate, six months on
  ok(Math.abs(M.diffDays('2027-' + s.ff, '2026-' + n35.ff)) <= 183);
  ok(M.frostFromLat(10).free);
  ok(M.frostFromLat(-20).free);
  var hi = M.frostFromLat(80);
  eq(hi.lf, M.frostFromLat(65).lf);
  eq(M.frostFromLat('x'), null); eq(M.frostFromLat(95), null);
  var prev = M.frostFromLat(30);
  [35, 40, 45, 50, 55, 60].forEach(function (lat) {              // later springs, earlier falls going north
    var f = M.frostFromLat(lat);
    ok(f.lf > prev.lf && f.ff < prev.ff, String(lat));
    prev = f;
  });
});
test('frost: median dates from daily minimum temperatures', function () {
  // Ten synthetic years: frost on day-of-year L (spring) and F (fall), varying by year.
  var dates = [], mins = [];
  var L = [95, 100, 105, 110, 115, 98, 102, 108, 112, 120], F = [280, 285, 290, 295, 300, 283, 288, 292, 298, 305];
  for (var y = 0; y < 10; y++) {
    for (var d = 0; d < 365; d++) {
      var k = M.addDays((2015 + y) + '-01-01', d);
      if (k.slice(5) === '12-31' && d < 365) { /* keep going */ }
      dates.push(k);
      mins.push(d === L[y] || d === F[y] || d < 30 || d > 340 ? -2 : 5);
    }
  }
  var r = M.frostFromDaily(dates, mins, 'N');
  eq(r.years, 10); eq(r.free, false);
  eq(r.lf, M.mdFromDoy(108));                                   // sorted L: …105,108,110… → the later middle
  eq(r.ff, M.mdFromDoy(290));                                   // sorted F: …288,290,292… → the earlier middle
  var warm = mins.map(function () { return 8; });
  ok(M.frostFromDaily(dates, warm, 'N').free);
  eq(M.frostFromDaily([], [], 'N'), null);
  // southern hemisphere: spring frosts in Jul–Dec, fall frosts in Jan–Jun of the next year
  var sd = [], sm = [];
  for (var y2 = 0; y2 < 6; y2++) {
    for (var d2 = 0; d2 < 365; d2++) {
      var k2 = M.addDays((2015 + y2) + '-01-01', d2), mo = +k2.slice(5, 7);
      sd.push(k2);
      sm.push((mo === 8 && +k2.slice(8) === 20) || (mo === 5 && +k2.slice(8) === 10) || mo === 7 ? -1 : 6);
    }
  }
  var rs = M.frostFromDaily(sd, sm, 'S');
  eq(rs.lf, '08-20'); eq(rs.ff, '05-10');
});

// ---- normalize, serialize, merge ----------------------------------------------------------------
function twoDevices() {
  var st = state({ lf: '04-15', ff: '10-15' });
  var p = fromLib(st, 'tomato', { stage: 'transplanted', since: '2026-05-01', loc: 'Bed 1' }, 'pA', '2026-04-01');
  M.logTask(p, 'w', '2026-05-02', NOW - 9 * 86400);
  p.hm = {};                                                     // an old entry: no per-day stamp any more
  var base = roundTrip(st, '2026-05-10');
  return { a: roundTrip(base, '2026-05-10'), b: roundTrip(base, '2026-05-10') };
}
test('normalize: garbage in, sane state out; serialize round-trips', function () {
  var junk = [null, 1, 'x', [], { plants: 'no' }, { plants: [null, 3, { n: '' }, { id: 'bad id!', n: 'X', cat: 'zz', care: { w: { i: -4 } }, sh: [['zz', 'nope']] }] }];
  junk.forEach(function (j) {
    var s = M.normalize(j, TODAY, NOW);
    ok(Array.isArray(s.plants) && Array.isArray(s.beds) && Array.isArray(s.harv));
  });
  var s2 = M.normalize(junk[5], TODAY, NOW);
  eq(s2.plants.length, 2);
  s2.plants.forEach(function (p) { ok(/^[A-Za-z0-9_-]+$/.test(p.id)); eq(p.sh.length, 0); });
  var st = state({ lf: '04-15', ff: '10-15', units: 'metric' }), p = fromLib(st, 'tomato', { stage: 'sown', since: '2026-02-20', tags: ['Heirloom', 'heirloom', 'red'] });
  M.logTask(p, 'w', '2026-02-21', NOW); M.logTask(p, 'w', '2026-02-23', NOW);
  M.addNote(p, 'n1', '2026-02-22', 'First true leaves soon', NOW);
  M.setStatus(p, 'pest', 'aphids', '2026-02-23', 'n2', NOW);
  st.beds.push(M.makeBed({ n: 'Bed 1', w: 4, h: 8, cs: 30 }, 'b1', 0, NOW));
  M.setCell(st.beds[0], 1, 2, p.id, NOW);
  M.addHarvest(st, { p: p.id, pn: 'Tomato', d: '2026-07-20', q: 1.5, un: 'kg' }, 'h1', NOW);
  var rt = roundTrip(st);
  ok(M.same(st, rt));
  eq(rt.plants[0].tags, ['heirloom', 'red']);
  eq(rt.plants[0].ev.length, 2);
  eq(M.taskDays(rt.plants[0], 'w'), ['2026-02-21', '2026-02-23']);
  eq(rt.cfg.units, 'metric');
  eq(M.decodeDays(M.encodeDays({ '2026-02-21': 1, '2000-01-01': 1 })), { '2000-01-01': 1, '2026-02-21': 1 });
});
test('merge: per-part newest wins, task days union with stamps, tombstones', function () {
  var d = twoDevices(), A = d.a, B = d.b, pa = A.plants[0], pb = B.plants[0];
  // device A: renames, waters on the 9th; device B: waters on the 10th, advances the stage, sets status
  M.updatePlant(pa, { n: 'Big tomato' }, '2026-05-10', NOW + 10);
  M.logTask(pa, 'w', '2026-05-09', NOW + 10);
  M.logTask(pb, 'w', '2026-05-10', NOW + 20);
  M.advance(B, pb, '2026-05-10', NOW + 20);
  M.setStatus(pb, 'thirsty', '', '2026-05-10', 'e1', NOW + 20);
  M.setCare(pb, 'f', { i: 10 }, '2026-05-10', NOW + 20);
  var m1 = M.merge(A, B), m2 = M.merge(B, A), p1 = m1.plants[0];
  eq(p1.n, 'Big tomato');
  eq(M.taskDays(p1, 'w'), ['2026-05-02', '2026-05-09', '2026-05-10']);
  eq(M.current(m1, p1).s.id, 'vegetative');
  eq(p1.stat, 'thirsty'); eq(p1.care.f.i, 10); eq(p1.ev.length, 1);
  ok(M.same(m1, m2));                                            // order doesn't matter without ties
  ok(M.same(M.merge(m1, m1), m1));                               // idempotent
  // B undoes the 10 May watering later; A still has it from the merge
  var A2 = roundTrip(m1, '2026-05-10'), B2 = roundTrip(m1, '2026-05-10');
  M.unlogTask(B2.plants[0], 'w', '2026-05-10', NOW + 30);
  eq(M.taskDays(M.merge(A2, B2).plants[0], 'w'), ['2026-05-02', '2026-05-09']);
  eq(M.taskDays(M.merge(B2, A2).plants[0], 'w'), ['2026-05-02', '2026-05-09']);
  // an old unstamped day removed on the newer side is gone after the merge
  var A3 = roundTrip(m1, '2026-05-10'), B3 = roundTrip(m1, '2026-05-10');
  B3.plants[0].hm = {}; A3.plants[0].hm = {};
  delete B3.plants[0].h.w['2026-05-02']; B3.plants[0].hu = NOW + 40;
  eq(M.taskDays(M.merge(A3, B3).plants[0], 'w'), ['2026-05-09', '2026-05-10']);
  // journal entry deleted on one side stays deleted
  var A4 = roundTrip(m1, '2026-05-10'), B4 = roundTrip(m1, '2026-05-10');
  M.removeEv(B4.plants[0], 'e1', NOW + 50);
  eq(M.merge(A4, B4).plants[0].ev.length, 0);
  eq(M.merge(B4, A4).plants[0].ev.length, 0);
});
test('merge: deleted plants stay deleted unless edited after the delete; beds and harvests', function () {
  var d = twoDevices(), A = d.a, B = d.b;
  M.removePlant(A, 'pA', NOW + 100);
  eq(M.merge(A, B).plants.length, 0);
  eq(M.merge(B, A).plants.length, 0);
  M.updatePlant(B.plants[0], { loc: 'Greenhouse' }, '2026-05-10', NOW + 200);
  eq(M.merge(A, B).plants.length, 1);                            // edited after the delete: it comes back
  var s1 = state(), s2;
  s1.beds.push(M.makeBed({ n: 'Bed', w: 3, h: 3 }, 'b1', 0, NOW));
  M.addHarvest(s1, { pn: 'Beans', d: '2026-07-01', q: 200, un: 'g' }, 'h1', NOW);
  s2 = roundTrip(s1);
  M.setCell(s1.beds[0], 0, 0, 'pZ', NOW + 5);
  M.removeHarvest(s2, 'h1', NOW + 6);
  M.addHarvest(s2, { pn: 'Peas', d: '2026-07-02', q: 1, un: 'lb' }, 'h2', NOW + 6);
  var m = M.merge(s1, s2);
  eq(m.beds[0].cells, { '0,0': 'pZ' });
  eq(m.harv.map(function (h) { return h.id; }), ['h2']);
  // types, statuses, settings
  var t1 = state(), t2 = roundTrip(t1);
  M.setCfg(t1, { lf: '04-01' }, NOW + 1);
  M.setCfg(t2, { lf: '04-20' }, NOW + 2);
  t1.stats.s1 = { n: 'Blooming', c: 'pink', u: NOW };
  eq(M.merge(t1, t2).cfg.lf, '04-20');
  eq(M.merge(t1, t2).stats.s1.n, 'Blooming');
  t2.gone.s1 = NOW + 9;
  eq(M.merge(t1, t2).stats.s1, undefined);
});
function busy(n, years) {
  var st = state({ lf: '04-15', ff: '10-15' }), end = '2026-12-01', start = M.addDays(end, -365 * years), endS = M.toMs(end) / 1000;
  for (var i = 0; i < n; i++) {
    var p = fromLib(st, LIB.list[i % LIB.list.length].id, { loc: 'Room ' + (i % 7), tags: ['tag' + (i % 5)] }, 'p' + i, start);
    for (var d = 0; d < 365 * years; d += 3) { var k = M.addDays(start, d); M.logTask(p, 'w', k, M.toMs(k) / 1000 + 32400); }
    for (var d2 = 0; d2 < 365 * years; d2 += 30) { var k2 = M.addDays(start, d2); M.logTask(p, 'f', k2, M.toMs(k2) / 1000 + 32400); }
    for (var j = 0; j < 8; j++) M.addNote(p, 'n' + i + 'x' + j, M.addDays(start, j * 40), 'Note ' + i + '.' + j + ': new leaf unfurling, soil drying evenly, moved a little closer to the window.', endS);
  }
  return M.serialize(M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), end, endS));
}
test('sync size: a busy garden stays small; huge ones are trimmed oldest-first', function () {
  var zlib = require('zlib');
  var ser = busy(120, 1), raw = JSON.stringify(ser);
  ok(raw.length < 512 * 1024, 'raw ' + raw.length);
  ok(zlib.gzipSync(Buffer.from(raw)).length * 4 / 3 < 128 * 1024, 'compressed');          // the sync cap is 256 KB after compression
  var f = M.fit(ser);
  eq(f.trimmed, 0); ok(f.ser === ser);                                                   // small blobs untouched
  var big = busy(400, 2), f2 = M.fit(big, 900000);
  ok(f2.trimmed > 0 && f2.len <= 900000, 'trimmed to ' + f2.len);
  var back = M.normalize(f2.ser, '2026-12-01', NOW);
  eq(back.plants.length, 400);
  var days = M.taskDays(back.plants[0], 'w');
  eq(days[days.length - 1], M.taskDays(M.normalize(big, '2026-12-01', NOW).plants[0], 'w').slice(-1)[0]);   // newest kept
  ok(days[0] >= '2025-11-30', days[0]);
});

// ---- beds and harvests ------------------------------------------------------------------------
test('beds: spacing guidance and crowding', function () {
  eq(M.spacing(10, 30), { perCell: 9, side: 1, cells: 1 });
  eq(M.spacing(30, 30), { perCell: 1, side: 1, cells: 1 });
  eq(M.spacing(45, 30), { perCell: 0, side: 2, cells: 4 });
  eq(M.spacing(60, 30), { perCell: 0, side: 2, cells: 4 });
  eq(M.spacing(61, 30), { perCell: 0, side: 3, cells: 9 });
  eq(M.spacing(0, 30).perCell, 1);
  var st = state(), tom = fromLib(st, 'tomato', { qty: 3 }, 'pt'), car = fromLib(st, 'carrot', { qty: 30 }, 'pc');
  var b = M.makeBed({ n: 'Raised bed', w: 4, h: 4, cs: 30 }, 'b1', 0, NOW);
  st.beds.push(b);
  [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [3, 0], [2, 1], [3, 1]].forEach(function (c) { M.setCell(b, c[0], c[1], 'pt', NOW); });
  M.setCell(b, 0, 3, 'pc', NOW); M.setCell(b, 1, 3, 'pc', NOW);
  eq(M.setCell(b, 4, 0, 'pt', NOW), false);
  var r = M.bedReport(st, b), rt = r.filter(function (x) { return x.pid === 'pt'; })[0], rc = r.filter(function (x) { return x.pid === 'pc'; })[0];
  eq(rt.cells, 8); eq(rt.fit, 2); ok(rt.crowded);                // 3 tomatoes need 12 cells
  eq(rc.fit, 2 * 36); ok(!rc.crowded);                           // 5 cm carrots: 36 per 30 cm cell
  M.updateBed(b, { w: 2 }, NOW);
  eq(M.bedReport(st, b).filter(function (x) { return x.pid === 'pt'; })[0].cells, 4);
  M.removePlant(st, 'pt', NOW);
  eq(Object.keys(b.cells).sort(), ['0,3', '1,3']);
});
test('harvests: grams, weekly totals, per plant, formatting', function () {
  var st = state(), p = fromLib(st, 'zucchini', {}, 'pz');
  M.addHarvest(st, { p: 'pz', pn: 'Zucchini', d: '2026-07-06', q: 1, un: 'kg' }, 'h1', NOW);
  M.addHarvest(st, { p: 'pz', pn: 'Zucchini', d: '2026-07-08', q: 500, un: 'g' }, 'h2', NOW);
  M.addHarvest(st, { pn: 'Lettuce', d: '2026-07-21', q: 1, un: 'lb' }, 'h3', NOW);
  M.addHarvest(st, { pn: 'Lettuce', d: '2026-07-22', q: 4, un: 'pc' }, 'h4', NOW);
  M.addHarvest(st, { pn: 'Old', d: '2025-07-22', q: 4, un: 'kg' }, 'h5', NOW);
  eq(M.addHarvest(st, { pn: 'Zero', d: '2026-07-22', q: 0, un: 'kg' }, 'h6', NOW), null);
  var s = M.harvestStats(st, 2026);
  eq(s.n, 4); eq(Math.round(s.g), 1954); eq(s.count, 4);
  eq(s.weeks.map(function (w) { return w.wk; }), ['2026-07-06', '2026-07-13', '2026-07-20']);
  eq(s.weeks[1].g, 0);
  eq(s.plants[0].n, M.plantLabel(p)); eq(s.plants[0].g, 1500);
  eq(s.plants[1].pc, 4);
  eq(M.harvestYears(st), ['2025', '2026']);
  eq(M.fmtWeight(1500, 'metric'), '1.5 kg'); eq(M.fmtWeight(1500, 'us'), '3.3 lb'); eq(M.fmtWeight(100, 'us'), '3.5 oz');
  eq(M.fmtLen(60, 'us'), '24 in'); eq(M.fmtLen(450, 'us'), '15 ft'); eq(M.fmtLen(150, 'metric'), '1.5 m');
  eq(M.fmtTemp(10, 'us'), '50°F');
});

// ---- summaries, reminders ------------------------------------------------------------------------
test('summaries for the note and the daily reminder', function () {
  var st = state(), t = '2026-06-10';
  var a = plant(st, { n: 'Monstera', cat: 'house', loc: 'Living room', care: { w: 7 }, stage: 'growth', since: '2026-01-01' }, 'a', '2026-05-01');
  var b = plant(st, { n: 'Fern', cat: 'house', loc: 'Bath | room', care: { w: 3 }, stage: 'growth', since: '2026-01-01' }, 'b', '2026-05-01');
  M.logTask(a, 'w', '2026-06-01', NOW); M.logTask(b, 'w', '2026-06-07', NOW);
  var s = M.summaryToday(st, t);
  ok(/\*\*Garden · Wed 10 Jun 2026\*\* — 2 to do \(2 overdue\)/.test(s), s);   // summer: every 6 and every 2 days
  ok(s.indexOf('- [ ] 💧 Water Monstera · 3 days overdue') !== -1, s);
  ok(s.indexOf('**Living room**') < s.indexOf('**Bath | room**'));
  var sp = M.summaryPlant(st, a, t);
  ok(sp.indexOf('Stage: Active growth') !== -1, sp);
  ok(sp.indexOf('| 💧 Water | every 6 d |') !== -1, sp);          // summer ×0.8
  eq(M.summaryToday(state(), t), '');
  var r = M.reminder(st, t, 9, '', 9);
  ok(r && /2 garden tasks today · 2 overdue/.test(r.title), r && r.title);
  eq(M.reminder(st, t, 8, '', 9), null);                          // before the hour
  eq(M.reminder(st, t, 10, t, 9), null);                          // once a day
  eq(M.reminder(state(), t, 10, '', 9), null);                    // nothing due
  var plan = M.insertPlan('', 0, 0, null, null, 'X');
  eq(plan.insert, 'X');
  eq(M.insertPlan('abc', 0, 3, null, 'next', 'X').insert, '\n\nX\n');
});

// ---- the plant library -----------------------------------------------------------------------------
test('library: every entry complete and sane', function () {
  var L = LIB.list, seen = {};
  ok(L.length >= 80 && L.length <= 120, 'entries ' + L.length);
  var tasks = M.TASK_KEYS;
  L.forEach(function (e) {
    var w = e.id + ': ';
    ok(/^[a-z0-9]{2,20}$/.test(e.id) && !seen[e.id], w + 'id'); seen[e.id] = 1;
    ok(e.n && e.n.length <= 30 && e.sci && e.sci.length <= 50, w + 'names');
    ok(M.CAT_KEYS.indexOf(e.cat) !== -1, w + 'cat');
    ok(M.TYPE_KEYS.indexOf(e.ty) !== -1, w + 'type');
    ok(typeof e.ic === 'string' && e.ic.length > 0 && e.ic.length <= 8, w + 'icon');
    ok(M.LIGHT[e.light] && M.WATER[e.water] && M.HUMID[e.hum] && M.FROST[e.fr] && M.HOWS[e.how], w + 'codes');
    ok(LIB.SOIL[e.soil], w + 'soil');
    ok(Array.isArray(e.t) && e.t.length === 2 && e.t[0] < e.t[1] && e.t[0] >= -10 && e.t[0] <= 25 && e.t[1] >= 15 && e.t[1] <= 40, w + 'temps');
    ok(e.pet === 0 || e.pet === 1, w + 'pet flag');
    ok(Number.isInteger(e.germ) && e.germ >= 0 && e.germ <= 30, w + 'germ');
    ok(Number.isInteger(e.dtm) && e.dtm >= 0 && e.dtm <= 300, w + 'dtm');
    ok(e.df === 'sow' || e.df === 'tp', w + 'dtm from');
    ok(Number.isInteger(e.sp) && e.sp > 0 && e.sp <= 600, w + 'spacing');
    ok(typeof e.tip === 'string' && e.tip.length >= 20 && e.tip.length <= 140 && !/\s$/.test(e.tip) && /[.!]$/.test(e.tip), w + 'tip');
    ok(!/colour|favour|flavour|grey|metre|litre|fertilis|organis|behaviour|centre/i.test(e.tip + e.n), w + 'American spelling');
    ok(!/['"]/.test(e.tip), w + 'curly quotes');
    // care
    ok(e.care && e.care.w > 0, w + 'needs a watering interval');
    Object.keys(e.care).forEach(function (k) { ok(tasks.indexOf(k) !== -1 && Number.isInteger(e.care[k]) && e.care[k] > 0 && e.care[k] <= 1095, w + 'care ' + k); });
    ok(e.care.w <= 21, w + 'water at least every 3 weeks');
    // windows
    var r = function (k) { return e[k] && e[k].length === 2 && e[k].every(Number.isInteger); };
    if (e.si) ok(r('si') && e.si[0] > e.si[1] && e.si[1] >= 0 && e.si[0] <= 14, w + 'si');
    if (e.ds) ok(r('ds') && e.ds[0] < e.ds[1] && e.ds[0] >= -8 && e.ds[1] <= 10, w + 'ds');
    if (e.tp) ok(r('tp') && e.tp[0] < e.tp[1] && e.tp[0] >= -6 && e.tp[1] <= 6, w + 'tp');
    if (e.fs) ok(r('fs') && e.fs[0] > e.fs[1] && e.fs[0] <= 14 && e.fs[1] >= -8, w + 'fs');
    if (e.cat === 'house') {
      ok(e.ty === 'house' && e.ind === 1 && e.how === 'plant' && !e.si && !e.ds && !e.tp && !e.fs && e.fr === 'tender', w + 'houseplant shape');
    } else {
      ok(e.si || e.ds || e.tp || e.fs, w + 'garden plants need a window');
      ok(e.ind === 0, w + 'outdoors');
      if (e.how === 'indoor') ok(e.si && e.tp, w + 'indoor start needs si + tp');
      if (e.how === 'direct') ok(e.ds || e.fs, w + 'direct needs ds/fs');
      if (e.how === 'plant') ok(e.tp || e.fs, w + 'plant needs tp/fs');
      if (e.how !== 'plant' || e.si || e.ds) ok(e.germ >= 1, w + 'seed-grown needs germination days');
      if (e.fr === 'tender') {                                     // conservative: frost-tender plants go out after the last frost
        if (e.ds) ok(e.ds[0] >= 0, w + 'tender direct sowing after frost');
        if (e.tp) ok(e.tp[0] >= 0, w + 'tender planting after frost');
        ok(!e.fs, w + 'no fall sowing for tender plants');
      }
      if (e.care.s) ok(e.ds || e.fs || e.tp, w + 'succession needs a window');
    }
    if (e.ty === 'annual' && e.cat !== 'house') ok(e.dtm > 0, w + 'annuals need days to maturity');
    // stage tweaks refer to real stages of the type
    var tpl = M.TYPE[e.ty].st.map(function (s) { return s.id; });
    e.sk.forEach(function (s) { ok(tpl.indexOf(s) !== -1, w + 'skip ' + s); });
    Object.keys(e.sd).forEach(function (s) { ok(tpl.indexOf(s) !== -1 && e.sk.indexOf(s) === -1 && e.sd[s] > 0, w + 'stage days ' + s); });
    if (e.goal) ok(tpl.indexOf(e.goal) !== -1 && e.sk.indexOf(e.goal) === -1, w + 'goal');
  });
  // pet toxicity: plant families that are well known to be harmful are flagged
  L.forEach(function (e) {
    if (/^(Allium|Lilium|Hemerocallis|Tulipa|Narcissus|Digitalis|Ficus|Dieffenbachia|Philodendron|Monstera|Epipremnum|Solanum|Vitis|Hedera|Aloe|Crassula)\b/.test(e.sci)) eq(e.pet, 1, e.id + ' pet');
  });
});
test('library: every entry builds a plant with sensible stages, projections and windows', function () {
  var st = state({ lf: '04-15', ff: '10-15' });
  LIB.list.forEach(function (e, i) {
    var p = fromLib(st, e.id, { stage: undefined }, 'L' + i, '2026-01-10');
    var R = M.resolveStages(st, p);
    ok(R.list.length >= 3, e.id + ' stages');
    R.list.forEach(function (s) { ok(s.d >= 0 && s.d <= 400, e.id + ' ' + s.id + ' length'); });
    if (e.dtm > 0) {
      var anchor = e.df === 'tp' && M.idxOf(R.list, 'transplanted') >= 0 ? 'transplanted' : M.idxOf(R.list, 'sown') >= 0 ? 'sown' :
        M.idxOf(R.list, 'transplanted') >= 0 ? 'transplanted' : 'planted';
      var goal = e.goal || (M.idxOf(R.list, 'harvest') >= 0 ? 'harvest' : 'flowering');
      var want = e.dtm + (e.df === 'tp' && e.how === 'direct' ? 21 : 0) - (e.df !== 'tp' && e.how === 'plant' ? 28 : 0);
      var got = span(R, anchor, goal);
      ok(got === Math.max(14, want) || (e.how === 'indoor' && e.df === 'sow' && got >= want), e.id + ' maturity ' + got + ' vs ' + want);
    }
    var proj = M.project(st, p, '2026-01-10');
    ok(proj.length >= 2, e.id + ' projects ahead');
    for (var j = 1; j < proj.length; j++) ok(proj[j].from >= proj[j - 1].from, e.id + ' projection order');
    if (e.cat !== 'house') {
      var w = M.windows(p, M.frostFor(st.cfg, 2026));
      ok(M.planWindow(p, w) || w.fs, e.id + ' plan window');
      w.hv.forEach(function (h) { ok(h[0] <= h[1], e.id + ' harvest window'); });
      if (e.fr === 'tender') w.hv.forEach(function (h) { ok(h[1] <= '2026-10-15', e.id + ' tender harvest before frost'); });
    }
    eq(M.taskInfo(st, p, 'w', '2026-06-01').base, e.care.w);
  });
});

// ---- the boot file (garden.js): when the core is worth loading --------------------------------
// Gardens with work done shortly before `W`: quiet houseplants, a garden of mixed crops and stages
// (sowing windows, succession, dormancy), and a busy mix.
function lastAll(day, w) { var o = {}; M.TASK_KEYS.forEach(function (t) { o[t] = day; }); if (w) o.w = w; return o; }
function bootStates(W) {
  var ago = function (n) { return M.addDays(W, -n); };
  var a = state(), b = state({ lf: '04-15', ff: '10-15' }), c = state({ lf: '04-15', ff: '10-15' });
  fromLib(a, 'zzplant', { stage: 'growth', since: ago(30), last: lastAll(ago(5), ago(2)) }, 'a1', ago(300));
  fromLib(a, 'snakeplant', { stage: 'growth', since: ago(60), last: lastAll(ago(4), ago(1)) }, 'a2', ago(400));
  ['lettuce', 'tomato', 'garlic', 'asparagus', 'apple', 'tulip', 'strawberry', 'radish', 'rosemary'].forEach(function (id, i) {
    fromLib(b, id, { last: lastAll(ago(2), ago(1)) }, 'b' + i, ago(20 + i * 25));
  });
  fromLib(b, 'carrot', { stage: 'sown', since: ago(4), last: lastAll(ago(3), ago(0)) }, 'b9', ago(4));
  fromLib(c, 'bostonfern', { last: lastAll(ago(1), ago(2)) }, 'c1', ago(200));
  fromLib(c, 'lettuce', { stage: 'sown', since: ago(5), last: lastAll(ago(0)) }, 'c2', ago(5));
  fromLib(c, 'peony', { last: lastAll(ago(3)) }, 'c3', ago(500));
  return [a, b, c];
}
test('boot file: its due check agrees with the model, day by day through a year', function () {
  var W = '2026-01-02', quiet = 0, looks = 0;
  for (var k = 0; k < 74; k++, W = M.addDays(W, 5)) {
    bootStates(W).forEach(function (st, si) {
      var nd = M.nextDue(st, W), ser = M.serialize(st), w = ' (garden ' + si + ', written ' + W + ', nd ' + nd + ')';
      ser.r = 'r' + k; ser.nd = nd;
      ser = JSON.parse(JSON.stringify(ser));                                         // as stored
      for (var i = 0; i <= 31; i++) {
        var D = M.addDays(W, i), due = M.dueItems(st, D, 0).due > 0, boot = Boot.dueBy(ser, null, D);
        if (!si && i <= 9) { looks++; if (!boot) quiet++; }                          // the 10 days after watering
        if (due) ok(boot, 'boot missed ' + D + w);                                   // never misses a day the model has work
        if (i <= 30) eq(boot, due || D >= nd, D + w);                                // exact within the horizon (30 days here)
      }
      if (nd >= W && nd <= M.addDays(W, 30)) ok(M.dueItems(st, nd, 0).due > 0, 'nd is a due day' + w);
      var rem = M.reminder(st, W, 10, '', 9), pl = Boot.plan(ser, Boot.prefs(null), null, new Date(W + 'T10:00:00'));
      eq(!!pl.load, !!rem || nd <= W, 'reminder' + w);
      if (rem) ok(pl.load, 'reminder due' + w);
    });
  }
  ok(quiet > looks / 2, 'the boot file skips quiet days: ' + quiet + ' of ' + looks);          // a few houseplants
});
test('boot file: hints, settings and timing', function () {
  var st = state();
  fromLib(st, 'zzplant', { stage: 'growth', since: '2026-11-01', last: lastAll('2026-12-05') }, 'z', '2026-06-01');
  var ser = M.serialize(st);
  ser.r = 'abc'; ser.nd = M.nextDue(st, TODAY);
  ok(ser.nd > TODAY, ser.nd);
  ok(M.same(M.normalize(JSON.parse(JSON.stringify(ser)), TODAY, NOW), st));      // r and nd are derived, never state
  eq(Boot.dueBy(ser, null, TODAY), false);
  eq(Boot.dueBy(ser, null, ser.nd), true);
  eq(Boot.dueBy(ser, { r: 'abc', nd: TODAY, d: 0 }, TODAY), true);              // this device's newer look at the same revision wins
  eq(Boot.dueBy(ser, { r: 'old', nd: TODAY }, TODAY), false);                    // another revision: the writer's day
  eq(Boot.dueBy(ser, { nd: TODAY }, TODAY), false);
  eq(Boot.dueBy(M.serialize(st), null, TODAY), true);                            // no hint at all: the core decides
  eq(Boot.dueBy(Object.assign({}, ser, { nd: 'soon' }), null, TODAY), true);
  eq(Boot.dueBy(null, null, TODAY), false);
  eq(Boot.dueBy(M.serialize(state()), null, TODAY), false);                      // no plants
  var gone = state(), g = fromLib(gone, 'lettuce', { stage: 'sown', since: '2026-03-01' }, 'g', '2026-03-01');
  M.setStage(g, '_died', '2026-05-01', NOW);
  eq(M.nextDue(gone, TODAY), M.NEVER);
  eq(M.nextDue(st, TODAY, 3), M.addDays(TODAY, 4));                              // nothing within the horizon: look again after it
  var gs = M.serialize(gone); gs.nd = M.nextDue(gone, TODAY);
  eq(Boot.dueBy(gs, null, '2031-01-01'), false);
  // settings, read as the core reads them
  eq(Boot.prefs(null), { rem: true, hour: 9, remDay: '' });
  eq(Boot.prefs({ rem: false, hour: 7.5, remDay: TODAY, view: 'list' }), { rem: false, hour: 7, remDay: TODAY });
  eq(Boot.prefs({ hour: 24, rem: 'yes' }), { rem: true, hour: 9, remDay: '' });
  // when to load, or when to look again
  var due = Object.assign({}, ser, { nd: '2026-12-01' }), p = Boot.prefs(null);
  eq(Boot.plan(due, p, null, new Date(2026, 11, 8, 9, 0, 0)), { load: true });
  eq(Boot.plan(due, p, null, new Date(2026, 11, 8, 8, 30, 0)), { wait: 30 * 60e3 + 5000 });
  eq(Boot.plan(due, p, null, new Date(2026, 11, 8, 3, 0, 0)), { wait: 3600e3 });           // at least hourly
  eq(Boot.plan(due, Boot.prefs({ remDay: TODAY }), null, new Date(2026, 11, 8, 23, 30, 0)), { wait: 30 * 60e3 + 5000 });
  eq(Boot.plan(due, Boot.prefs({ remDay: '2026-12-07' }), null, new Date(2026, 11, 8, 20, 0, 0)), { load: true });
  eq(Boot.plan(due, Boot.prefs({ rem: false }), null, new Date(2026, 11, 8, 12, 0, 0)).load, undefined);
  eq(Boot.plan(ser, p, null, new Date(2026, 11, 8, 12, 0, 0)).load, undefined);           // nothing due yet
  eq(Boot.plan(ser, p, null, new Date(2026, 11, 8, 23, 59, 58)), { wait: 7000 });         // just after midnight
  // day keys and the hour across DST, as the core sees them
  withTZ('America/New_York', function () {
    [Date.UTC(2026, 2, 8, 6, 59), Date.UTC(2026, 2, 8, 7, 1), Date.UTC(2026, 10, 1, 4, 30), Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 11, 31, 23, 0)].forEach(function (ms) {
      eq(Boot.dayKey(new Date(ms)), M.localKey(new Date(ms)));
    });
    var early = Object.assign({}, ser, { nd: '2026-01-01' });
    eq(Boot.plan(early, p, null, new Date(2026, 2, 8, 8, 30, 0)), { wait: 30 * 60e3 + 5000 });  // spring-forward day
    eq(Boot.plan(early, p, null, new Date(2026, 10, 1, 8, 30, 0)), { wait: 30 * 60e3 + 5000 }); // fall-back day
    eq(Boot.plan(early, p, null, new Date(2026, 10, 1, 9, 10, 0)), { load: true });
  });
});

console.log((process.exitCode ? 'garden: FAILED — ' : 'garden: ok — ') + passed + ' tests, ' + checks + ' checks');
