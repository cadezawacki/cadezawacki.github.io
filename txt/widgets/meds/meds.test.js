/* Unit tests for the Meds & Doses widget's pure model: zones and DST, every
 * schedule type's dose generation, statuses, adherence, as-needed checks,
 * supply countdowns, reminders, normalize / merge / prune and the report.
 * Also checks that the boot file (meds.js) decides like the model when the core is needed.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/meds/meds.test.js */
'use strict';
var assert = require('assert');
var M = require('./meds-core.js');
var B = require('./meds.js');

var checks = 0, failed = 0;
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var _eq = assert.strictEqual, _deq = assert.deepStrictEqual, _ok = assert.ok;
function eq(a, b, m) { checks++; _eq(a, b, m); }
function deq(a, b, m) { checks++; _deq(a, b, m); }
function ok(v, m) { checks++; _ok(v, m); }
function withTZ(tz, fn) {
  var old = process.env.TZ;
  process.env.TZ = tz;
  try { fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
}
var MIN = 6e4, HOUR = 36e5, DAY = 864e5;
var NOW_S = 1796000000;
function med(fields, id) {
  var f = fields || {};
  return M.makeMed(f, id || 'm1', f.start || '2026-01-01', 100);
}
function state(meds, cfg) {
  var s = M.emptyState();
  s.meds = meds || [];
  if (cfg) for (var k in cfg) s.cfg[k] = cfg[k];
  return s;
}
function hm(list) { return list.map(function (x) { return M.fmtMin(x.m, false) + (x.q !== 1 ? 'x' + x.q : ''); }).join(' '); }
function slotsHM(m, k) { return hm(M.slotsOn(m, k)); }
function iso(ms) { return new Date(ms).toISOString().slice(0, 16) + 'Z'; }
function roundTrip(st, now) { return M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), now || Date.UTC(2026, 5, 1)); }

// ---- day keys, formatting, parsing --------------------------------------------------------------------
test('day keys and formatting', function () {
  ok(M.isKey('2028-02-29'));
  ['2026-02-29', '2026-13-01', '2026-1-1', '', null, 5, '2026-12-08x'].forEach(function (k) { eq(M.isKey(k), false, String(k)); });
  eq(M.addDays('2026-01-31', 1), '2026-02-01');
  eq(M.addDays('2028-02-28', 1), '2028-02-29');
  eq(M.addDays('2028-03-01', -1), '2028-02-29');
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.diffDays('2026-03-09', '2026-03-07'), 2);
  eq(M.dow('2026-12-08'), 2);
  eq(M.weekStart('2026-12-08'), '2026-12-07');
  eq(M.weekStart('2026-12-06'), '2026-11-30');
  eq(M.nextMonth('2026-12-01'), '2027-01-01');
  eq(M.fmtDay('2026-12-08'), 'Tue, Dec 8');
  eq(M.fmtMD('2026-12-08', true), 'Dec 8, 2026');
  eq(M.fmtRange('2026-11-09', '2026-12-08'), 'Nov 9 – Dec 8, 2026');
  eq(M.fmtRange('2025-12-09', '2026-01-08'), 'Dec 9, 2025 – Jan 8, 2026');
  eq(M.fmtMin(0, true), '12:00 AM');
  eq(M.fmtMin(12 * 60 + 5, true), '12:05 PM');
  eq(M.fmtMin(20 * 60, true), '8:00 PM');
  eq(M.fmtMin(8 * 60 + 30, false), '08:30');
  eq(M.parseHM('8:30'), 510);
  eq(M.parseHM('8pm'), 1200);
  eq(M.parseHM('12 am'), 0);
  eq(M.parseHM('12:15 PM'), 735);
  eq(M.parseHM('2015'), 1215);
  eq(M.parseHM('25:00'), -1);
  eq(M.parseHM('13pm'), -1);
  eq(M.fmtDur(90 * MIN), '1 h 30 min');
  eq(M.fmtDur(26 * HOUR), '1 d 2 h');
  eq(M.amount('tab', 1), '1 tablet');
  eq(M.amount('tab', 0.5), '0.5 tablets');
  eq(M.amount('liq', 2.5), '2.5 mL');
  eq(M.amount('inh', 2), '2 puffs');
});

// ---- zones and DST --------------------------------------------------------------------------------------
test('local zone: DST gap moves forward, repeated time is the earlier one', function () {
  withTZ('America/New_York', function () {
    var Z = M.LOCAL;
    eq(iso(Z.at('2026-03-08', 150)), '2026-03-08T07:30Z');   // 02:30 doesn't exist → 03:30 EDT
    eq(iso(Z.at('2026-03-08', 60)), '2026-03-08T06:00Z');    // 01:00 EST
    eq(iso(Z.at('2026-11-01', 90)), '2026-11-01T05:30Z');    // 01:30 twice → the first (EDT)
    eq(iso(Z.at('2026-11-01', 180)), '2026-11-01T08:00Z');   // 03:00 EST
    eq(Z.key(Date.UTC(2026, 11, 9, 3, 0)), '2026-12-08');     // 22:00 the day before
    eq(Z.min(Date.UTC(2026, 11, 9, 3, 0)), 22 * 60);
  });
});
test('pinned zone: same rules through Intl', function () {
  var P = M.zone('Europe/Paris');
  eq(P.tz, 'Europe/Paris');
  eq(iso(P.at('2026-03-29', 150)), '2026-03-29T01:30Z');     // 02:30 skipped → 03:30 CEST
  eq(iso(P.at('2026-03-29', 120)), '2026-03-29T01:00Z');
  eq(iso(P.at('2026-10-25', 150)), '2026-10-25T00:30Z');     // 02:30 twice → CEST (earlier)
  eq(iso(P.at('2026-10-25', 210)), '2026-10-25T02:30Z');
  eq(iso(P.at('2026-07-01', 480)), '2026-07-01T06:00Z');
  eq(P.key(Date.UTC(2026, 6, 1, 22, 30)), '2026-07-02');
  eq(P.min(Date.UTC(2026, 6, 1, 22, 30)), 30);
  var T = M.zone('Asia/Kolkata');
  eq(iso(T.at('2026-01-01', 0)), '2025-12-31T18:30Z');
  eq(M.zone('Not/AZone'), M.LOCAL);
  eq(M.zone(''), M.LOCAL);
  eq(M.offsetMin('Asia/Kolkata', Date.UTC(2026, 0, 1)), 330);
  eq(M.offsetMin('America/New_York', Date.UTC(2026, 6, 1)), -240);
  eq(M.zoneLabel('America/New_York'), 'New York');
});

// ---- schedules -----------------------------------------------------------------------------------------
test('daily: fixed times, month and year ends, per-time amounts', function () {
  var m = med({ form: 'tab', dose: 1, start: '2026-01-30', s: { t: 'daily', ts: [{ m: 1200, q: 2 }, { m: 480, q: 1 }, { m: 480, q: 0.5 }] } });
  eq(slotsHM(m, '2026-01-29'), '');                       // before the start
  eq(slotsHM(m, '2026-01-31'), '08:00x1.5 20:00x2');      // duplicate minutes add up, sorted
  eq(slotsHM(m, '2026-02-01'), '08:00x1.5 20:00x2');
  var st = state([m]);
  var sl = M.expand(st, '2026-12-31', '2027-01-01', M.zone('UTC'));
  deq(sl.map(function (s) { return s.id; }), ['m1.2612310800', 'm1.2612312000', 'm1.2701010800', 'm1.2701012000']);
  eq(sl[0].nx, sl[1].p);
  eq(sl[3].nx, Date.UTC(2027, 0, 2, 8));                   // looks one day ahead
  var ended = med({ start: '2026-01-01', end: '2026-01-02', s: { t: 'daily', ts: [480] } });
  eq(M.expand(state([ended]), '2026-01-01', '2026-01-05', M.zone('UTC')).length, 2);
});
test('daily across DST transitions (local zone)', function () {
  withTZ('America/New_York', function () {
    var m = med({ start: '2026-03-01', s: { t: 'daily', ts: [90, 150, 480] } });
    var st = state([m]);
    var spring = M.expand(st, '2026-03-08', '2026-03-08');
    deq(spring.map(function (s) { return iso(s.p); }), ['2026-03-08T06:30Z', '2026-03-08T07:30Z', '2026-03-08T12:00Z']);
    // 01:30 EST then "02:30" → 03:30 EDT: one hour of real time
    eq(spring[1].p - spring[0].p, HOUR);
    var fall = M.expand(st, '2026-11-01', '2026-11-01');
    eq(fall.length, 3);                                     // a repeated hour doesn't double a dose
    deq(fall.map(function (s) { return iso(s.p); }), ['2026-11-01T05:30Z', '2026-11-01T07:30Z', '2026-11-01T13:00Z']);
    var dayBefore = M.expand(st, '2026-10-31', '2026-10-31');
    eq(dayBefore[2].p, Date.UTC(2026, 9, 31, 12));          // 08:00 EDT
    eq(fall[2].p, Date.UTC(2026, 10, 1, 13));               // 08:00 EST — still 8 on the wall
  });
});
test('every N hours: wall clock, across days and DST', function () {
  withTZ('America/New_York', function () {
    var m = med({ start: '2026-03-07', s: { t: 'hours', n: 8, m: 360, q: 2 } });
    eq(slotsHM(m, '2026-03-07'), '06:00x2 14:00x2 22:00x2');
    eq(slotsHM(m, '2026-03-08'), '06:00x2 14:00x2 22:00x2');
    var sl = M.expand(state([m]), '2026-03-07', '2026-03-08');
    eq(sl[3].p - sl[2].p, 7 * HOUR);                        // spring-forward night: 7 real hours
    var five = med({ start: '2026-01-01', s: { t: 'hours', n: 5, m: 360 } });
    eq(slotsHM(five, '2026-01-01'), '06:00 11:00 16:00 21:00');
    eq(slotsHM(five, '2026-01-02'), '02:00 07:00 12:00 17:00 22:00');
    eq(slotsHM(five, '2026-01-03'), '03:00 08:00 13:00 18:00 23:00');
    eq(slotsHM(five, '2025-12-31'), '');
    var day2 = med({ start: '2026-01-01', s: { t: 'hours', n: 36, m: 1200 } });
    eq(slotsHM(day2, '2026-01-01'), '20:00');
    eq(slotsHM(day2, '2026-01-02'), '');
    eq(slotsHM(day2, '2026-01-03'), '08:00');
    eq(slotsHM(day2, '2026-01-04'), '20:00');
  });
});
test('specific weekdays across a month end', function () {
  var m = med({ start: '2026-01-01', s: { t: 'week', days: [5, 1, 3, 3], ts: [540] } });
  deq(M.schedAt(m, '2026-02-01').days, [1, 3, 5]);
  var got = [];
  for (var k = '2026-01-28'; k <= '2026-02-04'; k = M.addDays(k, 1)) if (M.slotsOn(m, k).length) got.push(k);
  deq(got, ['2026-01-28', '2026-01-30', '2026-02-02', '2026-02-04']);
  eq(M.daysText([1, 2, 3, 4, 5]), 'Weekdays');
  eq(M.daysText([0, 6]), 'Weekends');
  eq(M.daysText([0, 1, 3]), 'Mon, Wed, Sun');
});
test('every N days through a leap day and month end', function () {
  var m = med({ start: '2028-02-25', s: { t: 'ndays', n: 2, a: '2028-02-27', ts: [480] } });
  var got = [];
  for (var k = '2028-02-25'; k <= '2028-03-05'; k = M.addDays(k, 1)) if (M.slotsOn(m, k).length) got.push(k);
  deq(got, ['2028-02-27', '2028-02-29', '2028-03-02', '2028-03-04']);
  var m3 = med({ start: '2026-01-29', s: { t: 'ndays', n: 3, ts: [480] } });
  got = [];
  for (k = '2026-01-29'; k <= '2026-02-10'; k = M.addDays(k, 1)) if (M.slotsOn(m3, k).length) got.push(k);
  deq(got, ['2026-01-29', '2026-02-01', '2026-02-04', '2026-02-07', '2026-02-10']);
});
test('cycles: 21 on / 7 off', function () {
  var m = med({ start: '2026-01-01', s: { t: 'cycle', on: 21, off: 7, ts: [1260] } });
  var on = 0, offDays = [];
  for (var i = 0; i < 56; i++) { var k = M.addDays('2026-01-01', i); if (M.slotsOn(m, k).length) on++; else offDays.push(i); }
  eq(on, 42);
  deq(offDays, [21, 22, 23, 24, 25, 26, 27, 49, 50, 51, 52, 53, 54, 55]);
  eq(M.slotsOn(m, '2026-01-29').length, 1);                 // day 28 = day 1 of cycle 2
  var anchored = med({ start: '2026-01-10', s: { t: 'cycle', on: 3, off: 2, a: '2026-01-08', ts: [480] } });
  eq(M.slotsOn(anchored, '2026-01-10').length, 1);          // day 2 of a cycle that began before the start
  eq(M.slotsOn(anchored, '2026-01-11').length, 0);
  eq(M.slotsOn(anchored, '2026-01-13').length, 1);
});
test('taper: dose changes by date range, boundaries and hold', function () {
  var s = { t: 'taper', a: '2026-03-01', steps: [{ d: 3, ts: [{ m: 480, q: 4 }, { m: 1200, q: 4 }] }, { d: 2, ts: [{ m: 480, q: 2 }] }, { d: 2, ts: [{ m: 480, q: 1 }] }] };
  var m = med({ start: '2026-03-01', s: s });
  eq(slotsHM(m, '2026-02-28'), '');
  eq(slotsHM(m, '2026-03-01'), '08:00x4 20:00x4');
  eq(slotsHM(m, '2026-03-03'), '08:00x4 20:00x4');
  eq(slotsHM(m, '2026-03-04'), '08:00x2');
  eq(slotsHM(m, '2026-03-05'), '08:00x2');
  eq(slotsHM(m, '2026-03-06'), '08:00');
  eq(slotsHM(m, '2026-03-07'), '08:00');
  eq(slotsHM(m, '2026-03-08'), '');
  eq(M.taperEnd(M.schedAt(m, '2026-03-01')), '2026-03-07');
  var st = M.taperStep(M.schedAt(m, '2026-03-01'), '2026-03-04');
  deq([st.i, st.from, st.to], [1, '2026-03-04', '2026-03-05']);
  var held = med({ start: '2026-03-01', s: { t: 'taper', a: '2026-03-01', steps: s.steps, hold: 1 } });
  eq(slotsHM(held, '2026-04-30'), '08:00');
  eq(M.schedText(m, M.schedAt(m, '2026-03-01'), false), 'Taper from Mar 1: 8 tablets/day × 3 d → 2 tablets/day × 2 d → 1 tablet/day × 2 d');
});
test('as needed: no slots; schedule text', function () {
  var m = med({ form: 'tab', s: { t: 'prn', q: 2, gap: 240, max: 8 } });
  eq(M.slotsOn(m, '2026-06-01').length, 0);
  eq(M.schedText(m, M.schedAt(m, '2026-06-01'), true), 'As needed · 2 tablets · at least 4 h apart · max 8 tablets / 24 h');
  var d = med({ form: 'liq', s: { t: 'daily', ts: [{ m: 480, q: 5 }, { m: 1200, q: 5 }] } });
  eq(M.schedText(d, M.schedAt(d, '2026-06-01'), true), '5 mL at 8:00 AM, 8:00 PM, daily');
});
test('normSched clamps and defaults', function () {
  deq(M.normSched({ t: 'hours', n: 0, m: 9999 }, '2026-01-01', 1), { t: 'hours', n: 1, m: 1439, a: '2026-01-01', q: 1 });
  deq(M.normSched({ t: 'bogus' }, '2026-01-01', 2), { t: 'daily', ts: [{ m: 480, q: 2 }] });
  deq(M.normSched({ t: 'week', days: [] }, '2026-01-01', 1).days, [1, 3, 5]);
  eq(M.normSched({ t: 'cycle', on: -5, off: 'x' }, '2026-01-01', 1).on, 1);
  eq(M.normSched({ t: 'daily', ts: ['8:00 pm', '07:15'] }, '2026-01-01', 1).ts[1].m, 1200);
  eq(M.normTimes(new Array(30).fill(0).map(function (x, i) { return i * 10; }), 1).length, M.MAX_TIMES);
});

// ---- schedule versions ----------------------------------------------------------------------------------
test('editing a schedule keeps history on the old one', function () {
  var st = state([]);
  var m = M.addMed(st, { name: 'A', start: '2026-05-01', s: { t: 'daily', ts: [480] } }, 'a1', '2026-05-01', NOW_S);
  // no records yet: the schedule is simply replaced
  M.updateMed(st, 'a1', { s: { t: 'daily', ts: [540] } }, '2026-05-10', '2026-05-10', NOW_S + 1);
  m = M.findMed(st, 'a1');
  eq(m.sv.length, 1);
  eq(slotsHM(m, '2026-05-02'), '09:00');
  var sl = M.expand(st, '2026-05-02', '2026-05-02', M.zone('UTC'))[0];
  M.take(st, sl, sl.p, 1, '', NOW_S + 2);
  M.updateMed(st, 'a1', { name: 'A2', s: { t: 'daily', ts: [600, 1200] } }, '2026-05-11', '2026-05-10', NOW_S + 3);
  m = M.findMed(st, 'a1');
  eq(m.name, 'A2');
  eq(m.sv.length, 2);
  eq(slotsHM(m, '2026-05-10'), '09:00');
  eq(slotsHM(m, '2026-05-11'), '10:00 20:00');
  // same schedule again: no new version
  M.updateMed(st, 'a1', { s: { t: 'daily', ts: [600, 1200] } }, '2026-05-12', '2026-05-12', NOW_S + 4);
  eq(M.findMed(st, 'a1').sv.length, 2);
  // a change starting the same day as a later version replaces it
  M.updateMed(st, 'a1', { s: { t: 'daily', ts: [660] } }, '2026-05-11', '2026-05-12', NOW_S + 5);
  m = M.findMed(st, 'a1');
  eq(m.sv.length, 2);
  eq(slotsHM(m, '2026-05-20'), '11:00');
  eq(slotsHM(m, '2026-05-05'), '09:00');
});

test('a med added today owes only doses still in their window', function () {
  var Z = M.zone('UTC');
  var c = Date.UTC(2026, 11, 8, 13, 30) / 1000;              // added at 1:30 PM
  var m = M.makeMed({ name: 'N', start: '2026-12-08', s: { t: 'daily', ts: [480, 750, 1200] } }, 'n1', '2026-12-08', c);
  var st = state([m]);
  // 8:00 AM was over, 12:30 PM is still inside the 60-min late window, 8:00 PM is ahead
  deq(M.expand(st, '2026-12-08', '2026-12-09', Z).map(function (s) { return s.id; }),
    ['n1.2612081230', 'n1.2612082000', 'n1.2612090800', 'n1.2612091230', 'n1.2612092000']);
  // a backdated start keeps them all
  m.start = '2026-12-07';
  eq(M.expand(st, '2026-12-08', '2026-12-08', Z).length, 3);
  eq(M.expand(st, '2026-12-07', '2026-12-07', Z).length, 3);
  // a start in the future is untouched by the cut
  var f = M.makeMed({ start: '2026-12-10', s: { t: 'daily', ts: [480] } }, 'f1', '2026-12-08', c);
  eq(M.expand(state([f]), '2026-12-10', '2026-12-10', Z).length, 1);
  // the report lists a schedule change but not the first schedule
  var r = M.addMed(state([]), { name: 'R', start: '2026-05-05', s: { t: 'daily', ts: [480] } }, 'r1', '2026-05-05', NOW_S);
  var rs = state([r]);
  var sl = M.expand(rs, '2026-05-06', '2026-05-06', Z)[0];
  M.take(rs, sl, sl.p, 1, '', NOW_S + 1);
  M.updateMed(rs, 'r1', { s: { t: 'daily', ts: [540] } }, '2026-05-10', '2026-05-10', NOW_S + 2);
  var rep = M.report(rs, '2026-05-01', '2026-05-31', Date.UTC(2026, 5, 1), Z);
  deq(rep.meds[0].changes.map(function (x) { return x.f; }), ['2026-05-10']);
});

// ---- statuses -------------------------------------------------------------------------------------------
test('status: upcoming, due, late, missed, snoozed, taken, skipped', function () {
  var cfg = { early: 30, late: 60 };
  var p = Date.UTC(2026, 5, 1, 8), slot = { id: 'm1.2606010800', m: 'm1', k: '2026-06-01', h: 480, q: 1, p: p, nx: p + 12 * HOUR };
  eq(M.status(slot, null, p - 31 * MIN, cfg), 'upcoming');
  eq(M.status(slot, null, p - 30 * MIN, cfg), 'due');
  eq(M.status(slot, null, p + 60 * MIN, cfg), 'due');
  eq(M.status(slot, null, p + 61 * MIN, cfg), 'late');
  eq(M.missAt(slot, cfg), p + 11.5 * HOUR);                     // next dose (20:00) minus the early window
  eq(M.status(slot, null, p + 11.5 * HOUR - 1, cfg), 'late');
  eq(M.status(slot, null, p + 11.5 * HOUR, cfg), 'missed');
  eq(M.missAt({ p: p, nx: 0 }, cfg), p + 12 * HOUR);           // once a day: 12 hours
  eq(M.missAt({ p: p, nx: p + HOUR }, cfg), p + 60 * MIN);      // never earlier than the late window
  eq(M.status(slot, { st: 'z', t: p + 20 * MIN }, p + 10 * MIN, cfg), 'snoozed');
  eq(M.status(slot, { st: 'z', t: p + 20 * MIN }, p + 21 * MIN, cfg), 'due');
  eq(M.status(slot, { st: 't', t: p }, p + 13 * HOUR, cfg), 'taken');
  eq(M.status(slot, { st: 's', t: p }, p, cfg), 'skipped');
  deq(M.timing({ st: 't', t: p + 15 * MIN, p: p }, cfg), { d: 15, c: 'on' });
  deq(M.timing({ st: 't', t: p - 45 * MIN, p: p }, cfg), { d: -45, c: 'early' });
  deq(M.timing({ st: 't', t: p + 90 * MIN, p: p }, cfg), { d: 90, c: 'late' });
});

// ---- records, take / undo ---------------------------------------------------------------------------------
test('take, skip, snooze, undo and the day view', function () {
  var m = med({ name: 'Day', start: '2026-06-01', s: { t: 'daily', ts: [480, 1200] } }, 'd1');
  var p = med({ name: 'Pain', start: '2026-06-01', s: { t: 'prn', q: 1, gap: 240, max: 4 } }, 'p1');
  var st = state([m, p]), U = M.zone('UTC');
  var sl = M.expand(st, '2026-06-02', '2026-06-02', U);
  eq(sl.length, 2);
  var at = Date.UTC(2026, 5, 2, 8, 12, 33);
  var r = M.take(st, sl[0], at, null, 'with breakfast', NOW_S);
  eq(r.t, Date.UTC(2026, 5, 2, 8, 12));                         // minute resolution
  eq(r.q, 1);
  M.takePrn(st, 'p1', Date.UTC(2026, 5, 2, 10), 1, '', NOW_S, function () { return 0.5; });
  var dv = M.dayView(st, '2026-06-02', Date.UTC(2026, 5, 2, 21, 30), U);
  deq(dv.slots.map(function (x) { return x.s; }), ['taken', 'late']);
  eq(dv.slots[0].tm.d, 12);
  eq(dv.prn.length, 1);
  deq([dv.tally.taken, dv.tally.pending, dv.tally.final], [1, 1, 1]);
  var prev = st.log[sl[1].id] || null;
  M.skip(st, sl[1], 'Side effects', Date.UTC(2026, 5, 2, 21, 40), NOW_S + 1);
  eq(M.dayView(st, '2026-06-02', Date.UTC(2026, 5, 2, 22), U).slots[1].s, 'skipped');
  M.restoreRec(st, prev, sl[1].id, NOW_S + 1);                    // undo in the same second still wins
  eq(st.log[sl[1].id].st, 'x');
  ok(st.log[sl[1].id].u > NOW_S + 1);
  eq(M.dayView(st, '2026-06-02', Date.UTC(2026, 5, 2, 22), U).slots[1].s, 'late');
  M.snooze(st, sl[1], Date.UTC(2026, 5, 2, 22, 30), NOW_S + 5);
  eq(M.dayView(st, '2026-06-02', Date.UTC(2026, 5, 2, 22), U).slots[1].s, 'snoozed');
  M.clearRec(st, sl[0].id, NOW_S + 6);
  eq(M.dayView(st, '2026-06-02', Date.UTC(2026, 5, 2, 8, 15), U).slots[0].s, 'due');
  eq(M.dayView(st, '2026-06-03', Date.UTC(2026, 5, 3, 7), U).slots[0].s, 'upcoming');
  // a record whose slot moved off the schedule shows as an extra
  M.take(st, { id: 'd1.2606030900', m: 'd1', k: '2026-06-03', h: 540, q: 1, p: Date.UTC(2026, 5, 3, 9) }, Date.UTC(2026, 5, 3, 9), 1, '', NOW_S + 7);
  eq(M.dayView(st, '2026-06-03', Date.UTC(2026, 5, 3, 10), U).extra.length, 1);
  var e = M.editRec(st, 'd1.2606030900', { t: Date.UTC(2026, 5, 3, 9, 30), q: 2, r: 'late breakfast' }, NOW_S + 8);
  deq([e.q, e.r, e.t], [2, 'late breakfast', Date.UTC(2026, 5, 3, 9, 30)]);
});
test('record ids and encoding round-trip', function () {
  deq(M.parseId('ab3.2612080800'), { m: 'ab3', k: '2026-12-08', h: 480 });
  deq(M.parseId('ab3.pxyz12'), { m: 'ab3', k: '', h: -1 });
  eq(M.parseId('ab3.2613080800'), null);                         // month 13
  eq(M.parseId('AB.2612080800'), null);
  eq(M.parseId('ab3.2612082460'), null);
  var r = { id: 'ab3.2612080800', m: 'ab3', k: '2026-12-08', h: 480, st: 't', t: Date.UTC(2026, 11, 8, 8, 7), p: Date.UTC(2026, 11, 8, 8), q: 1.5, u: NOW_S, r: 'note | with pipe' };
  var back = M.parseRec(r.id, M.serRec(r));
  deq(back, r);
  eq(M.parseRec(r.id, 'q|1|2|1|1'), null);
  eq(M.parseRec(r.id, 't|1|2'), null);
  var f = { id: 'ab3.fk2x9', m: 'ab3', k: 'r', t: Date.UTC(2026, 11, 8, 9), q: 30, u: NOW_S, r: '' };
  deq(M.parseFill(f.id, M.serFill(f)), f);
  eq(M.parseFill('ab3.2612080800', M.serFill(f)), null);       // a slot id isn't a fill
});

// ---- adherence math ---------------------------------------------------------------------------------------
test('adherence: per day, week and month; pending doesn’t count', function () {
  var U = M.zone('UTC');
  var m = med({ start: '2026-06-01', s: { t: 'daily', ts: [480, 1200] } }, 'a1');
  var st = state([m]);
  // June 1–14: take every morning dose, evening doses on even days, skip June 3 evening
  M.expand(st, '2026-06-01', '2026-06-14', U).forEach(function (sl) {
    var day = +sl.k.slice(8);
    if (day === 14 && sl.h === 1200) return;                       // still to come
    if (sl.h === 480 || day % 2 === 0) M.take(st, sl, sl.p + 10 * MIN, null, '', NOW_S);
    else if (day === 3) M.skip(st, sl, 'Felt fine', sl.p, NOW_S);
  });
  var now = Date.UTC(2026, 5, 14, 12);                               // June 14 noon: the 20:00 dose is pending
  var map = M.tallies(st, '2026-06-01', '2026-06-14', now, U);
  deq([map['2026-06-02'].taken, map['2026-06-02'].final], [2, 2]);
  deq([map['2026-06-01'].taken, map['2026-06-01'].missed], [1, 1]);
  deq([map['2026-06-03'].skipped, map['2026-06-03'].missed], [1, 0]);
  deq([map['2026-06-14'].taken, map['2026-06-14'].pending, map['2026-06-14'].final], [1, 1, 1]);
  var t = M.sumTallies(map, '2026-06-01', '2026-06-14');
  // 14 mornings + evenings on 2,4,…,12 (6; the 14th is pending) = 20 taken; 6 odd evenings → 1 skipped + 6 missed? (1,5,7,9,11,13 missed; 3 skipped)
  deq([t.taken, t.skipped, t.missed, t.pending, t.final], [20, 1, 6, 1, 27]);
  eq(Math.round(M.pct(t) * 1000), 741);
  eq(t.on, 20);
  var wk = M.adherenceSeries(st, '2026-06-01', '2026-06-14', now, U, null, 'w');
  deq(wk.map(function (w) { return w.k; }), ['2026-06-01', '2026-06-08']);   // June 1 2026 is a Monday
  deq(wk.map(function (w) { return [w.taken, w.final]; }), [[10, 14], [10, 13]]);
  var mo = M.adherenceSeries(st, '2026-05-20', '2026-06-14', now, U, null, 'm');
  deq(mo.map(function (x) { return [x.k, x.final, x.pct === null]; }), [['2026-05-01', 0, true], ['2026-06-01', 27, false]]);
  eq(M.adherenceSeries(st, '2026-06-01', '2026-06-14', now, U, 'zz', 'w')[0].final, 0);   // another med
  var pts = M.timingPoints(st, '2026-06-01', '2026-06-14');
  eq(pts.length, 20);
  eq(pts[0].d, 10);
  eq(M.median([5, 1, 3]), 3);
  eq(M.median([4, 1, 3, 2]), 2.5);
  eq(M.median([]), null);
});

// ---- as needed ---------------------------------------------------------------------------------------------
test('PRN: minimum interval and max per 24 h', function () {
  var m = med({ form: 'tab', start: '2026-06-01', s: { t: 'prn', q: 2, gap: 240, max: 6 } }, 'p1');
  var st = state([m]), h = function (d, hr, mi) { return Date.UTC(2026, 5, d, hr, mi || 0); };
  var c = M.prnCheck(st, m, h(1, 8), 2);
  deq([c.gapOk, c.maxOk, c.total, c.warn.length], [true, true, 2, 0]);
  M.takePrn(st, 'p1', h(1, 8), 2, '', NOW_S);
  c = M.prnCheck(st, m, h(1, 10), 2);
  deq([c.gapOk, c.maxOk, c.total], [false, true, 4]);
  eq(c.gapAt, h(1, 12));
  deq(c.warn, ['gap']);
  M.takePrn(st, 'p1', h(1, 12), 2, '', NOW_S);
  M.takePrn(st, 'p1', h(1, 16), 2, '', NOW_S);
  c = M.prnCheck(st, m, h(1, 20, 30), 2);                        // 8 > 6
  deq([c.gapOk, c.maxOk, c.total], [true, false, 8]);
  eq(c.maxAt, h(2, 8));                                          // once the 08:00 dose drops out
  eq(c.okAt, h(2, 8));
  c = M.prnCheck(st, m, h(1, 20, 30), 4);                        // 10 − 6 = 4 → two doses must drop
  eq(c.maxAt, h(2, 12));
  c = M.prnCheck(st, m, h(1, 20, 30), 7);                        // a single dose over the max: never
  eq(c.maxAt, Infinity);
  c = M.prnCheck(st, m, h(2, 8, 1), 2);                          // exactly 24 h later the 08:00 dose is out
  deq([c.maxOk, c.total], [true, 6]);
  var ser = M.rolling24(st, 'p1', h(1, 0), h(2, 23));
  deq(ser.map(function (x) { return [iso(x.t).slice(8, 16), x.v]; }),
    [['01T00:00', 0], ['01T08:00', 2], ['01T12:00', 4], ['01T16:00', 6], ['02T08:00', 4], ['02T12:00', 2], ['02T16:00', 0]]);
  eq(M.maxIn24(st, 'p1', h(1, 0), h(2, 23)), 6);
  var daily = M.prnDaily(st, 'p1', '2026-06-01', '2026-06-02', M.zone('UTC'));
  deq(daily['2026-06-01'], { n: 3, q: 6 });
  eq(daily['2026-06-02'], undefined);
  // the rolling series starts with what was already inside the window
  eq(M.rolling24(st, 'p1', h(1, 13), h(1, 14))[0].v, 4);
});

// ---- supply ------------------------------------------------------------------------------------------------
test('supply: counts, refills, doses, countdown', function () {
  var U = M.zone('UTC');
  var m = med({ form: 'tab', start: '2026-06-01', rd: 5, s: { t: 'daily', ts: [{ m: 480, q: 1 }, { m: 1200, q: 2 }] } }, 's1');
  var st = state([m]);
  eq(M.onHand(st, 's1', Date.UTC(2026, 5, 10)), null);
  eq(M.forecast(st, m, Date.UTC(2026, 5, 10), U), null);
  M.addFill(st, 's1', 's', Date.UTC(2026, 5, 1, 7), 30, '', NOW_S);
  M.expand(st, '2026-06-01', '2026-06-03', U).forEach(function (sl) { M.take(st, sl, sl.p, null, '', NOW_S); });   // 9 tablets
  eq(M.onHand(st, 's1', Date.UTC(2026, 5, 4)), 21);
  eq(M.onHand(st, 's1', Date.UTC(2026, 5, 1, 7)), 30);
  M.addFill(st, 's1', 'r', Date.UTC(2026, 5, 3, 12), 60, 'pharmacy', NOW_S);
  eq(M.onHand(st, 's1', Date.UTC(2026, 5, 4)), 81);
  eq(M.lastFill(st, 's1', 'r').q, 60);
  // countdown on June 4, 06:00: 81 tablets at 3 a day → 27 days (June 4 … June 30), out on July 1
  var fc = M.forecast(st, m, Date.UTC(2026, 5, 4, 6), U);
  deq([fc.n, fc.days, fc.out], [81, 27, '2026-07-01']);
  eq(fc.perDay, 3);
  eq(M.refillDue(m, fc), false);
  M.addFill(st, 's1', 's', Date.UTC(2026, 5, 4, 7), 10, 'recount', NOW_S);       // a count resets the base
  fc = M.forecast(st, m, Date.UTC(2026, 5, 4, 7, 30), U);
  deq([fc.n, fc.days, fc.out], [10, 3, '2026-06-07']);           // 3+3+3 = 9, the 4th day's 08:00 needs 1 → 10 covers 3 days and a morning
  eq(M.refillDue(m, fc), true);
  // taking today's morning dose moves the count but not the run-out
  var sl = M.expand(st, '2026-06-04', '2026-06-04', U)[0];
  M.take(st, sl, Date.UTC(2026, 5, 4, 8), null, '', NOW_S);
  fc = M.forecast(st, m, Date.UTC(2026, 5, 4, 9), U);
  deq([fc.n, fc.out], [9, '2026-06-07']);
  var ser = M.supplySeries(st, 's1', Date.UTC(2026, 5, 1), Date.UTC(2026, 5, 4, 12));
  eq(ser[0].v, 30);
  eq(ser[ser.length - 1].v, 9);
  ok(ser.some(function (x) { return x.v === 81; }));
  // a deleted fill no longer counts
  var rf = M.lastFill(st, 's1', 'r');
  M.removeFill(st, rf.id, NOW_S + 1);
  eq(M.onHand(st, 's1', Date.UTC(2026, 5, 4, 6)), 21);
  // refills without any count start from zero
  var m2 = med({ start: '2026-06-01', s: { t: 'daily', ts: [480] } }, 's2');
  st.meds.push(m2);
  M.addFill(st, 's2', 'r', Date.UTC(2026, 5, 1, 7), 14, '', NOW_S);
  eq(M.onHand(st, 's2', Date.UTC(2026, 5, 1, 7)), 14);
});
test('supply countdown follows cycles, tapers and as-needed use', function () {
  var U = M.zone('UTC');
  var cyc = med({ start: '2026-06-01', s: { t: 'cycle', on: 21, off: 7, ts: [480] } }, 'c1');
  var st = state([cyc]);
  M.addFill(st, 'c1', 's', Date.UTC(2026, 5, 1, 0), 25, '', NOW_S);
  var fc = M.forecast(st, cyc, Date.UTC(2026, 5, 1, 1), U);
  // 21 pills in the first cycle, 7 off days, then 4 more → out on day 32 (July 3)
  deq([fc.out, fc.days], ['2026-07-03', 32]);
  var tp = med({ start: '2026-06-01', s: { t: 'taper', a: '2026-06-01', steps: [{ d: 2, ts: [{ m: 480, q: 2 }] }, { d: 2, ts: [{ m: 480, q: 1 }] }] } }, 't1');
  st.meds.push(tp);
  M.addFill(st, 't1', 's', Date.UTC(2026, 5, 1, 0), 10, '', NOW_S);
  fc = M.forecast(st, tp, Date.UTC(2026, 5, 1, 1), U);
  deq([fc.days, fc.until, fc.out], [Infinity, '2026-06-04', '']);   // enough to finish the course
  M.addFill(st, 't1', 's', Date.UTC(2026, 5, 1, 0, 30), 3, '', NOW_S);
  fc = M.forecast(st, tp, Date.UTC(2026, 5, 1, 1), U);
  deq([fc.days, fc.out], [1, '2026-06-02']);
  var prn = med({ start: '2026-05-01', s: { t: 'prn', q: 1, gap: 0, max: 0 } }, 'n1');
  st.meds.push(prn);
  M.addFill(st, 'n1', 's', Date.UTC(2026, 4, 1), 40, '', NOW_S);
  for (var i = 0; i < 14; i++) M.takePrn(st, 'n1', Date.UTC(2026, 4, 18 + i, 9), 2, '', NOW_S);   // 2 a day for 14 days
  fc = M.forecast(st, prn, Date.UTC(2026, 4, 31, 12), U);
  deq([fc.n, fc.perDay, fc.days, fc.prn], [12, 2, 6, true]);
  var stopped = med({ start: '2026-01-01', end: '2026-02-01', s: { t: 'daily', ts: [480] } }, 'x1');
  st.meds.push(stopped);
  M.addFill(st, 'x1', 's', Date.UTC(2026, 0, 1), 5, '', NOW_S);
  eq(M.forecast(st, stopped, Date.UTC(2026, 5, 1), U).days, Infinity);
});

// ---- reminders ---------------------------------------------------------------------------------------------
test('reminders: due once, follow-up when late, snooze, never twice', function () {
  var U = M.zone('UTC');
  var m = med({ name: 'Rem', start: '2026-06-01', s: { t: 'daily', ts: [480, 1200] } }, 'r1');
  var off = med({ name: 'Quiet', start: '2026-06-01', rem: 0, s: { t: 'daily', ts: [480] } }, 'r2');
  var st = state([m, off]), fired = {};
  var p = Date.UTC(2026, 5, 2, 8);
  eq(M.nextReminder(st, p - HOUR, U), p);
  eq(M.dueReminders(st, p - MIN, fired, U).length, 0);
  var due = M.dueReminders(st, p + 2 * MIN, fired, U);
  deq(due.map(function (d) { return [d.key, d.kind]; }), [['r1.2606020800', 'dose']]);
  fired[due[0].key] = p + 2 * MIN;
  eq(M.dueReminders(st, p + 5 * MIN, fired, U).length, 0);       // never twice (also after a reload: `fired` is stored)
  eq(M.nextReminder(st, p + 5 * MIN, U), p + HOUR);              // the follow-up
  due = M.dueReminders(st, p + 61 * MIN, fired, U);
  deq(due.map(function (d) { return [d.key, d.kind]; }), [['r1.2606020800!', 'late']]);
  fired[due[0].key] = p + 61 * MIN;
  eq(M.dueReminders(st, p + 2 * HOUR, fired, U).length, 0);
  // opened long after: no stale burst (yesterday's doses are past their windows)
  eq(M.dueReminders(st, Date.UTC(2026, 5, 3, 7, 50), {}, U).length, 0);
  deq(M.dueReminders(st, Date.UTC(2026, 5, 3, 8, 5), {}, U).map(function (d) { return d.key; }), ['r1.2606030800']);
  // snooze makes a new reminder at its end
  var sl = M.expand(st, '2026-06-02', '2026-06-02', U, 'r1')[1];
  M.snooze(st, sl, sl.p + 15 * MIN, NOW_S);
  eq(M.dueReminders(st, sl.p + 5 * MIN, fired, U).length, 0);
  eq(M.nextReminder(st, sl.p + 5 * MIN, U), sl.p + 15 * MIN);
  due = M.dueReminders(st, sl.p + 16 * MIN, fired, U);
  eq(due.length, 1);
  ok(/@/.test(due[0].key));
  // taken: nothing more
  M.take(st, sl, sl.p + 17 * MIN, null, '', NOW_S + 1);
  eq(M.dueReminders(st, sl.p + 90 * MIN, {}, U).length, 0);
  st.cfg.rem = 0;
  eq(M.dueReminders(st, p + 2 * MIN, {}, U).length, 0);
  eq(M.nextReminder(st, p - HOUR, U), 0);
});
test('refill reminders once a day', function () {
  var U = M.zone('UTC');
  var m = med({ start: '2026-06-01', rd: 7, s: { t: 'daily', ts: [480] } }, 'f1');
  var st = state([m]);
  M.addFill(st, 'f1', 's', Date.UTC(2026, 5, 1), 5, '', NOW_S);
  var r = M.refillReminders(st, Date.UTC(2026, 5, 1, 9), {}, U);
  eq(r.length, 1);
  eq(r[0].key, 'rf.f1.2026-06-01');
  var fired = {}; fired[r[0].key] = 1;
  eq(M.refillReminders(st, Date.UTC(2026, 5, 1, 15), fired, U).length, 0);
  eq(M.refillReminders(st, Date.UTC(2026, 5, 2, 9), fired, U).length, 1);
  m.rd = 0;
  eq(M.refillReminders(st, Date.UTC(2026, 5, 2, 9), {}, U).length, 0);
});

// ---- normalize / serialize / merge ----------------------------------------------------------------------------
test('normalize survives garbage and round-trips', function () {
  var now = Date.UTC(2026, 5, 10);
  deq(M.normalize(null, now), M.emptyState());
  var junk = M.normalize({ cfg: { early: 'x', late: -4, tz: 'Mars/Base', hide: 'yes' }, meds: [null, 5, { id: 'BAD' }, { id: 'ok1', name: ' <b>x</b> ', form: 'zzz', sv: 'no' }, { id: 'ok1', name: 'dup', u: 0 }],
    gone: { ok9: 'abc', 'bad id': 5 }, log: { 'ok1.2606010800': 'z|zz', 'nope': 't|1|1|1|1' }, fills: { 'ok1.fab': 'r|1|-3|1' } }, now);
  eq(junk.meds.length, 1);
  eq(junk.meds[0].form, 'tab');
  eq(junk.meds[0].name, '<b>x</b>');
  deq(junk.cfg, { early: 30, late: 5, tz: '', hide: 0, nag: 1, rem: 1, u: 0 });
  deq(junk.gone, {});
  deq(junk.log, {});
  deq(junk.fills, {});
  var st = state([med({ name: 'Round', str: '10', su: 'mg', color: 'blue', shape: 'oval', ins: ['food', 'food', 'zzz'], start: '2026-06-01', s: { t: 'week', days: [1, 4], ts: [480] } }, 'w1')], { early: 15, tz: 'Europe/Paris', u: 5 });
  deq(st.meds[0].ins, ['food']);
  var sl = M.expand(st, '2026-06-01', '2026-06-01', M.zone('Europe/Paris'))[0];
  M.take(st, sl, sl.p + 3 * MIN, null, 'ok', NOW_S);
  M.takePrn(st, 'w1', Date.UTC(2026, 5, 2, 12), 1, '', NOW_S);
  M.addFill(st, 'w1', 'r', Date.UTC(2026, 5, 1), 30, '', NOW_S);
  var back = roundTrip(st, now);
  ok(M.same(st, back));
  eq(back.cfg.tz, 'Europe/Paris');
  eq(back.log[sl.id].t, sl.p + 3 * MIN);
});
test('merge: per-record, tombstones, ties settle the same on both sides', function () {
  var now = Date.UTC(2026, 5, 10);
  var base = state([med({ name: 'A', start: '2026-06-01', s: { t: 'daily', ts: [480] } }, 'a1'), med({ name: 'B', start: '2026-06-01', s: { t: 'daily', ts: [480] } }, 'b1')]);
  var A = roundTrip(base, now), B = roundTrip(base, now), U = M.zone('UTC');
  // device A: edits med A, takes the June 2 dose of a1; device B: deletes med B, takes June 3, edits cfg
  M.updateMed(A, 'a1', { name: 'A (new)' }, '2026-06-05', '2026-06-05', NOW_S + 10);
  var a2 = M.expand(A, '2026-06-02', '2026-06-02', U, 'a1')[0];
  M.take(A, a2, a2.p, null, '', NOW_S + 11);
  var b3 = M.expand(B, '2026-06-03', '2026-06-03', U, 'a1')[0];
  M.take(B, b3, b3.p + 5 * MIN, null, '', NOW_S + 12);
  M.removeMed(B, 'b1', NOW_S + 13);
  M.setCfg(B, { late: 90 }, NOW_S + 14);
  // both touched the June 4 dose: the later edit wins
  var a4 = M.expand(A, '2026-06-04', '2026-06-04', U, 'a1')[0];
  M.skip(A, a4, 'Ran out', a4.p, NOW_S + 20);
  M.take(B, a4, a4.p, null, '', NOW_S + 21);
  // device A took a dose of med B before it was deleted on B (older than the delete)
  var bb = M.expand(A, '2026-06-02', '2026-06-02', U, 'b1')[0];
  M.take(A, bb, bb.p, null, '', NOW_S + 5);
  var x = M.merge(A, B), y = M.merge(B, A);
  ok(M.same(x, y), 'merge is symmetric');
  deq(x.meds.map(function (m) { return m.name; }), ['A (new)']);
  eq(x.cfg.late, 90);
  eq(x.log[a2.id].st, 't');
  eq(x.log[b3.id].st, 't');
  eq(x.log[a4.id].st, 't');
  ok(!x.log[bb.id], 'records of a deleted med go with it');
  ok(x.gone.b1);
  // a med edited AFTER its deletion elsewhere comes back
  var C = roundTrip(base, now);
  M.updateMed(C, 'b1', { name: 'B again' }, '2026-06-05', '2026-06-05', NOW_S + 30);
  eq(M.merge(x, C).meds.length, 2);
  // an undo (tombstone) beats the older taken record from the other device
  var D = roundTrip(x, now);
  M.clearRec(D, a2.id, NOW_S + 40);
  eq(M.merge(x, D).log[a2.id].st, 'x');
  eq(M.merge(D, x).log[a2.id].st, 'x');
  // identical edit times: content decides, the same on both sides
  var E = roundTrip(base, now), F = roundTrip(base, now);
  M.take(E, a2, a2.p, null, 'e', NOW_S + 50);
  M.take(F, a2, a2.p, null, 'f', NOW_S + 50);
  eq(M.merge(E, F).log[a2.id].r, M.merge(F, E).log[a2.id].r);
  // fills merge by id too
  var G = roundTrip(base, now), H = roundTrip(base, now);
  M.addFill(G, 'a1', 'r', Date.UTC(2026, 5, 2), 30, '', NOW_S, function () { return 0.1; });
  M.addFill(H, 'a1', 'r', Date.UTC(2026, 5, 3), 20, '', NOW_S, function () { return 0.2; });
  eq(Object.keys(M.merge(G, H).fills).length, 2);
});
test('prune: two years, a size budget, supply kept right', function () {
  var U = M.zone('UTC');
  var meds = [];
  for (var i = 0; i < 8; i++) meds.push(med({ name: 'M' + i, start: '2023-01-01', s: { t: 'daily', ts: [420, 720, 1020, 1320] } }, 'mm' + i));
  var st = state(meds);
  st.meds.forEach(function (m) { M.addFill(st, m.id, 's', Date.UTC(2023, 0, 1), 10000, '', NOW_S); });
  // three years × 8 meds × 4 doses ≈ 35k records, far over the budget
  M.expand(st, '2023-06-01', '2026-05-31', U).forEach(function (sl) { M.take(st, sl, sl.p, null, '', NOW_S); });
  var now = Date.UTC(2026, 5, 1);
  var before = M.onHand(st, 'mm0', now);
  M.prune(st, now);
  var size = JSON.stringify(M.serialize(st)).length;
  ok(size <= M.BUDGET + 4096, 'within budget: ' + size);
  var oldest = Infinity;
  for (var k in st.log) oldest = Math.min(oldest, st.log[k].p || st.log[k].t);
  ok(oldest >= now - 731 * DAY && oldest < now - 90 * DAY, 'trimmed to fit: ' + new Date(oldest).toISOString());
  eq(M.onHand(st, 'mm0', now), before);
  // never below 90 days, even over the budget
  var heavy = [];
  for (i = 0; i < 24; i++) heavy.push(med({ name: 'H' + i, start: '2025-01-01', s: { t: 'hours', n: 3, m: 0 } }, 'hh' + i));
  var hs = state(heavy);
  M.expand(hs, '2025-12-01', '2026-05-31', U).forEach(function (sl) { M.take(hs, sl, sl.p, null, '', NOW_S); });
  M.prune(hs, now);
  oldest = Infinity;
  for (k in hs.log) oldest = Math.min(oldest, hs.log[k].p);
  ok(oldest >= now - 90 * DAY - DAY && oldest <= now - 89 * DAY, 'floor of 90 days: ' + new Date(oldest).toISOString());
  // light use keeps two years
  var light = state([med({ name: 'L', start: '2023-01-01', s: { t: 'daily', ts: [480] } }, 'l1')]);
  M.expand(light, '2023-06-01', '2026-05-31', U).forEach(function (sl) { M.take(light, sl, sl.p, null, '', NOW_S); });
  M.prune(light, now);
  oldest = Infinity;
  for (k in light.log) oldest = Math.min(oldest, light.log[k].p);
  eq(M.diffDays(U.key(now), U.key(oldest)), M.KEEP_DAYS);
});
test('stopping and deleting medications', function () {
  var U = M.zone('UTC');
  var st = state([]);
  M.addMed(st, { name: 'S', start: '2026-06-01', s: { t: 'daily', ts: [480, 1200] } }, 's1', '2026-06-01', NOW_S);
  M.setArchived(st, 's1', true, '2026-06-05', NOW_S + 1);
  eq(M.findMed(st, 's1').end, '2026-06-04');                     // nothing logged today: stops yesterday
  M.setArchived(st, 's1', false, '2026-06-05', NOW_S + 2);
  eq(M.findMed(st, 's1').end, '');
  var sl = M.expand(st, '2026-06-05', '2026-06-05', U)[0];
  M.take(st, sl, sl.p, null, '', NOW_S + 3);
  M.setArchived(st, 's1', true, '2026-06-05', NOW_S + 4);
  eq(M.findMed(st, 's1').end, '2026-06-05');
  M.removeMed(st, 's1', NOW_S + 5);
  eq(st.meds.length, 0);
  eq(Object.keys(st.log).length, 0);
  ok(st.gone.s1);
  ok(!M.hasRecords(st, 's1'));
});

// ---- the report -------------------------------------------------------------------------------------------------
test('report builder and Markdown', function () {
  var U = M.zone('UTC');
  var a = med({ name: 'Metformin', str: '500', su: 'mg', form: 'tab', ins: ['food'], pr: 'Dr. Lee', ph: 'Corner Pharmacy', rx: 'RX-1', start: '2026-05-01', s: { t: 'daily', ts: [480, 1200] } }, 'a1');
  var b = med({ name: 'Pain relief', str: '200', su: 'mg', form: 'tab', kind: 'otc', start: '2026-05-01', s: { t: 'prn', q: 1, gap: 360, max: 3 } }, 'b1');
  var c = med({ name: 'Vitamin D', kind: 'sup', form: 'cap', start: '2026-05-01', notes: 'Winter only', s: { t: 'week', days: [1], ts: [540] } }, 'c1');
  var st = state([a, b, c]);
  M.expand(st, '2026-06-01', '2026-06-14', U).forEach(function (sl) {
    var day = +sl.k.slice(8);
    if (sl.m === 'a1' && day === 5 && sl.h === 1200) M.skip(st, sl, 'Side effects', sl.p, NOW_S);
    else if (sl.m === 'a1' && day === 9 && sl.h === 480) { /* missed */ }
    else M.take(st, sl, sl.p + (sl.h === 480 ? 20 : -40) * MIN, null, day === 3 && sl.h === 480 ? 'Felt dizzy' : '', NOW_S);
  });
  M.takePrn(st, 'b1', Date.UTC(2026, 5, 2, 9), 1, '', NOW_S);
  M.takePrn(st, 'b1', Date.UTC(2026, 5, 2, 12), 1, '', NOW_S);     // too soon (6 h minimum)
  M.takePrn(st, 'b1', Date.UTC(2026, 5, 2, 20), 2, '', NOW_S);     // 4 in 24 h: over the max of 3
  var now = Date.UTC(2026, 5, 15, 12);
  var rep = M.report(st, '2026-06-01', '2026-06-14', now, U, { h12: true });
  eq(rep.days, 14);
  deq([rep.overall.taken, rep.overall.skipped, rep.overall.missed, rep.overall.final], [26 + 2, 1, 1, 30]);
  var met = rep.meds.filter(function (m) { return m.id === 'a1'; })[0];
  deq([met.tally.taken, met.tally.final, met.tally.on, met.tally.early], [26, 28, 13, 13]);
  eq(met.reasons['Side effects'], 1);
  eq(rep.prn.length, 1);
  deq([rep.prn[0].doses, rep.prn[0].total, rep.prn[0].days, rep.prn[0].most, rep.prn[0].soon, rep.prn[0].over], [3, 4, 1, 4, 1, 1]);
  deq(rep.weeks.map(function (w) { return [w.k, w.taken, w.final]; }), [['2026-06-01', 14, 15], ['2026-06-08', 14, 15]]);
  eq(rep.missed.length, 2);
  var md = M.reportMd(rep);
  ok(/^## Medication report · Jun 1 – Jun 14, 2026/.test(md), md.split('\n')[0]);
  ok(md.indexOf('**Adherence:** 93% — 28 of 30 scheduled doses taken · 1 missed · 1 skipped') !== -1, md);
  ok(md.indexOf('| Metformin 500 mg | 1 tablet at 8:00 AM, 8:00 PM, daily | With food | 93% (26/28) |') !== -1);
  ok(md.indexOf('| Vitamin D (supplement) |') !== -1);
  ok(md.indexOf('| Pain relief 200 mg (OTC) | As needed · 1 tablet · at least 6 h apart · max 3 tablets / 24 h | – | as needed |') !== -1);
  ok(md.indexOf('| Metformin 500 mg | Dr. Lee | Corner Pharmacy | RX-1 |') !== -1);
  ok(md.indexOf('| Pain relief 200 mg | 3 | 4 tablets | 1 of 14 | 4 tablets | 3 tablets, 6 h apart | 1 | 1 |') !== -1, md);
  ok(md.indexOf('- Fri, Jun 5 8:00 PM · Metformin 500 mg — skipped: Side effects') !== -1);
  ok(md.indexOf('- Tue, Jun 9 8:00 AM · Metformin 500 mg — missed') !== -1);
  ok(md.indexOf('- Jun 3 · Metformin: Felt dizzy') !== -1);
  ok(md.indexOf('- Vitamin D: Winter only') !== -1);
  ok(md.indexOf('| Jun 1 | 14 | 15 | 93% |') !== -1, md);
  // the median timing for Metformin: half +20, half −40 → −10
  eq(met.med, -10);
  ok(md.indexOf('| Metformin 500 mg | 26 | 13 | 13 | 0 | −10 min |') !== -1);
  // pipes in names can't break the table
  M.updateMed(st, 'c1', { name: 'D | 3' }, '2026-06-20', '2026-06-20', NOW_S + 1);
  ok(M.reportMd(M.report(st, '2026-06-01', '2026-06-14', now, U)).indexOf('| D \\| 3 (supplement) |') !== -1);
  var none = M.reportMd(M.report(state([]), '2026-06-01', '2026-06-14', now, U));
  ok(/No medications in this period/.test(none));
  // without notes
  ok(M.reportMd(M.report(st, '2026-06-01', '2026-06-14', now, U, { notes: false })).indexOf('### Notes') === -1);
});
test('insertPlan keeps blank lines around the block', function () {
  var p = M.insertPlan('text', 0, 4, null, null, 'B');
  deq([p.from, p.insert], [4, '\n\nB']);
  p = M.insertPlan('', 5, 5, 'a', 'b', 'B');
  eq(p.insert, '\nB\n');
});

// ---- the boot file: when the core is needed ------------------------------------------------------------
test('boot scan agrees with the model on when reminders need the core', function () {
  var F = '2026-12-06';   // the day before yesterday
  function both(st, expect, label) {
    var ser = JSON.parse(JSON.stringify(M.serialize(st)));
    eq(M.bgWanted(st, F), expect, 'model: ' + label);
    eq(B.needsCore(ser, F), expect, 'boot: ' + label);
  }
  var daily = { name: 'A', start: '2026-01-01', s: { t: 'daily', ts: [480] } };
  var prn = { name: 'P', start: '2026-01-01', s: { t: 'prn', q: 1, gap: 240, max: 4 } };
  both(state([]), false, 'no meds');
  eq(B.needsCore(null, F), false);
  eq(B.needsCore({ meds: 'x' }, F), false);
  both(state([med(daily)]), true, 'a daily med');
  both(state([med(Object.assign({ arch: 1 }, daily))]), false, 'stopped');
  both(state([med(Object.assign({ rem: 0 }, daily))]), false, 'reminders off for it');
  both(state([med(daily)], { rem: 0 }), false, 'dose reminders off');
  both(state([med(Object.assign({ end: '2026-06-30' }, daily))]), false, 'ended months ago');
  both(state([med(Object.assign({ end: '2026-12-07' }, daily))]), true, 'ended yesterday: a late follow-up can still come');
  both(state([med(prn)]), false, 'as needed, no supply');
  var sp = state([med(prn, 'p1')]);
  var fid = M.addFill(sp, 'p1', 's', Date.UTC(2026, 11, 1), 20, '', NOW_S).id;
  both(sp, true, 'as needed with a supply count: refill nudges');
  sp.meds[0].rd = 0;
  both(sp, false, 'refill nudges off');
  sp.meds[0].rd = 7;
  M.removeFill(sp, fid, NOW_S + 1);
  both(sp, false, 'count deleted');
  var sc = state([med(daily, 'c1')], { rem: 0 });
  M.addFill(sc, 'c1', 'r', Date.UTC(2026, 11, 1), 30, '', NOW_S);
  both(sc, true, 'dose reminders off, refill nudges on');
  // schedule versions: only those in effect from fromK on count
  var v = med(daily, 'v1');
  v.sv.push({ f: '2026-06-01', s: M.normSched({ t: 'prn', q: 1 }, '2026-06-01', 1) });
  both(state([v]), false, 'switched to as needed in June');
  v.sv.push({ f: '2027-01-05', s: M.normSched({ t: 'daily', ts: [540] }, '2027-01-05', 1) });
  both(state([v]), true, 'back on a schedule next month');
  var w = med(prn, 'w1');
  w.sv.push({ f: '2026-12-07', s: M.normSched({ t: 'daily', ts: [540] }, '2026-12-07', 1) });
  w.sv.push({ f: '2026-12-08', s: M.normSched({ t: 'prn', q: 1 }, '2026-12-08', 1) });
  both(state([w]), true, 'scheduled yesterday only');
  // raw shapes the model normalizes
  ok(B.needsCore({ meds: [{ id: 'a', rem: false, sv: [{ f: '2026-01-01', s: { t: 'daily' } }] }] }, F) === false);
  ok(B.needsCore({ meds: [{ id: 'a', arch: true, sv: [{ f: '2026-01-01', s: { t: 'daily' } }] }] }, F) === false);
  ok(B.needsCore({ cfg: { rem: false }, meds: [{ id: 'a', sv: [{ f: '2026-01-01', s: { t: 'daily' } }] }] }, F) === false);
  // many random states: the two always agree
  var seed = 7, seen = {};
  function rnd(n) { seed = (seed * 16807) % 2147483647; return Math.floor(seed / 2147483647 * n); }
  var types = ['daily', 'hours', 'week', 'ndays', 'cycle', 'taper', 'prn'], ends = ['', '2026-03-01', '2026-12-05', '2026-12-06', '2026-12-09'];
  for (var n = 0; n < 300; n++) {
    var list = [], st = state([], { rem: rnd(4) ? 1 : 0 });
    for (var i = 0, c = rnd(4); i < c; i++) {
      var id = 'r' + n + 'x' + i, t = types[rnd(types.length)];
      var m = med({ name: id, start: '2026-01-01', end: ends[rnd(ends.length)], rem: rnd(4) ? 1 : 0, arch: rnd(5) ? 0 : 1, rd: rnd(3) ? 7 : 0, s: { t: t, ts: [480] } }, id);
      if (rnd(2)) m.sv.push({ f: ['2026-06-01', '2026-12-06', '2026-12-07', '2027-02-01'][rnd(4)], s: M.normSched({ t: types[rnd(types.length)], ts: [600] }, '2026-06-01', 1) });
      m.sv.sort(function (a, b) { return a.f < b.f ? -1 : 1; });
      list.push(m);
      st.meds = list;
      if (rnd(3) === 0) { var f = M.addFill(st, id, rnd(2) ? 's' : 'r', Date.UTC(2026, 10, 1 + rnd(20)), 10, '', NOW_S); if (rnd(4) === 0) M.removeFill(st, f.id, NOW_S + 1); }
    }
    var nst = roundTrip(st, Date.UTC(2026, 11, 8, 12)), want = M.bgWanted(nst, F);
    eq(B.needsCore(JSON.parse(JSON.stringify(M.serialize(nst))), F), want, 'random state ' + n);
    seen[want] = (seen[want] || 0) + 1;
  }
  ok(seen.true > 50 && seen.false > 50, JSON.stringify(seen));   // both outcomes well covered
});
test('boot plan: when to load the core', function () {
  var now = Date.UTC(2026, 11, 8, 15), Z = 'America/New_York', F = '2026-12-06', H = 36e5;
  var active = M.serialize(state([med({ start: '2026-01-01', s: { t: 'daily', ts: [480] } })]));
  eq(B.plan(null, null, now, Z, F), -1);                                   // cold start, no meds
  eq(B.plan({ on: 0 }, M.serialize(state([])), now, Z, F), -1);
  eq(B.plan(null, active, now, Z, F), 0);                                  // no flag yet: the scan decides
  eq(B.plan({ on: 0 }, active, now, Z, F), 0);                             // a stale "off" flag loses to the scan
  eq(B.plan({ on: 1, at: now + 3 * H, z: Z }, null, now, Z, F), 3 * H - B.MARGIN);
  eq(B.plan({ on: 1, at: now + 60e3, z: Z }, null, now, Z, F), 0);         // inside the margin
  eq(B.plan({ on: 1, at: now - H, z: Z }, null, now, Z, F), 0);            // passed while closed
  eq(B.plan({ on: 1, at: now + 3 * H, z: 'Europe/Paris' }, null, now, Z, F), 0);   // traveled
  eq(B.plan({ on: 1, at: now + 30 * H, z: Z }, null, now, Z, F), 6 * H);   // never waits longer than 6 h
  eq(B.plan({ on: 1, z: Z }, null, now, Z, F), 0);
  eq(B.FLAG_KEY, 'cade-meds-bg');
});

console.log((process.exitCode ? 'meds: FAILED (' + failed + ' failing) — ' : 'meds: ok — ') + checks + ' checks');
