/* Node tests for the Itinerary model: node txt/widgets/itinerary/itinerary.test.js */
'use strict';
var M = require('./itinerary.js');

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) {
  checks++;
  var sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) { fails++; console.error('FAIL: ' + msg + '\n   got:      ' + sa + '\n   expected: ' + sb); }
}
function utc(s) { return Date.parse(s); }
var H = 36e5, MIN = 6e4;
var seq = 0;
function idf() { return 'x' + (++seq).toString(36); }
var NOW = utc('2026-12-08T12:00:00Z');

// A fresh state with one trip, three travelers and a main plan.
function setup(f) {
  var st = M.emptyState();
  f = f || {};
  var t = M.makeTrip(st, { n: 'Test trip', d0: f.d0 || '2027-01-10', d1: f.d1 || '2027-01-15', tz: f.tz || 'Europe/Lisbon', cur: f.cur || 'EUR' }, 'trip1', NOW);
  M.addPerson(st, 'trip1', 'Ana', 'pa', NOW);
  M.addPerson(st, 'trip1', 'Ben', 'pb', NOW);
  M.addPerson(st, 'trip1', 'Cy', 'pc', NOW);
  M.makePlan(st, 'trip1', 'Plan A', 'planA', NOW);
  return { st: st, t: t };
}
function add(st, f, id, now) { f.t = f.t || 'trip1'; f.p = f.p || 'planA'; return M.makeItem(st, f, id || idf(), now || NOW); }

// ===================================================================== time zones
(function () {
  eq(M.offsetAt('Europe/Lisbon', utc('2027-01-15T12:00:00Z')), 0, 'Lisbon winter offset 0');
  eq(M.offsetAt('Europe/Lisbon', utc('2027-07-15T12:00:00Z')), 60, 'Lisbon summer offset +60');
  eq(M.offsetAt('America/New_York', utc('2027-01-15T12:00:00Z')), -300, 'New York winter −300');
  eq(M.offsetAt('Asia/Kolkata', utc('2027-01-15T12:00:00Z')), 330, 'Kolkata +330');
  eq(M.offsetAt('Pacific/Auckland', utc('2026-12-20T12:00:00Z')), 780, 'Auckland summer +780');
  eq(M.offsetAt('Pacific/Chatham', utc('2026-12-20T12:00:00Z')), 825, 'Chatham +13:45');
  eq(M.wallToUtc('2027-07-01', '12:00', 'Europe/Lisbon'), utc('2027-07-01T11:00:00Z'), 'wall → utc Lisbon summer');
  eq(M.wallToUtc('2027-01-01', '00:00', 'Asia/Kolkata'), utc('2026-12-31T18:30:00Z'), 'wall → utc across the year boundary');
  ok(isNaN(M.wallToUtc('2027-02-30', '10:00', 'UTC')), 'invalid date → NaN');
  ok(isNaN(M.wallToUtc('2027-02-03', '25:00', 'UTC')), 'invalid time → NaN');
  eq(M.wallToUtc('2027-02-03', '10:00', 'Not/AZone'), utc('2027-02-03T10:00:00Z'), 'unknown zone falls back to UTC');
  // DST gap: 02:30 doesn't exist in New York on 8 Mar 2026 → moves forward to 03:30 EDT
  var gap = M.wallToUtc('2026-03-08', '02:30', 'America/New_York');
  eq(gap, utc('2026-03-08T07:30:00Z'), 'spring-forward gap time resolves forward');
  eq(M.utcToWall(gap, 'America/New_York').t, '03:30', 'gap time reads back as 03:30');
  // DST overlap: 01:30 happens twice on 1 Nov 2026 → the first (EDT)
  eq(M.wallToUtc('2026-11-01', '01:30', 'America/New_York'), utc('2026-11-01T05:30:00Z'), 'fall-back ambiguous time → first occurrence');
  eq(M.wallToUtc('2026-11-01', '00:30', 'America/New_York'), utc('2026-11-01T04:30:00Z'), 'before the fall-back');
  eq(M.wallToUtc('2026-11-01', '03:00', 'America/New_York'), utc('2026-11-01T08:00:00Z'), 'after the fall-back');
  // Lord Howe: a 30-minute DST shift
  eq(M.offsetAt('Australia/Lord_Howe', utc('2027-01-15T00:00:00Z')), 660, 'Lord Howe summer +11:00');
  eq(M.offsetAt('Australia/Lord_Howe', utc('2027-07-15T00:00:00Z')), 630, 'Lord Howe winter +10:30');
  var w = M.utcToWall(utc('2027-03-05T23:30:00Z'), 'Asia/Tokyo');
  eq([w.d, w.t, w.off], ['2027-03-06', '08:30', 540], 'utc → wall Tokyo crosses the date');
  // round trip every half hour through a DST week (the gap hour excepted)
  var bad = 0;
  for (var i = 0; i < 7 * 48; i++) {
    var ms = utc('2027-03-25T00:00:00Z') + i * 30 * MIN, ww = M.utcToWall(ms, 'Europe/Berlin');
    if (M.wallToUtc(ww.d, ww.t, 'Europe/Berlin') !== ms) bad++;
  }
  eq(bad, 0, 'utc → wall → utc round trip through the Berlin DST change');
  eq(M.zoneAbbr('America/New_York', utc('2027-01-15T12:00:00Z')), 'EST', 'zone abbreviation EST');
  eq(M.zoneAbbr('America/New_York', utc('2027-07-15T12:00:00Z')), 'EDT', 'zone abbreviation EDT');
  eq(M.fmtOffset(330), 'UTC+05:30', 'fmtOffset half hour');
  eq(M.fmtOffset(-300), 'UTC−05', 'fmtOffset negative');
  eq(M.zoneCity('America/Los_Angeles'), 'Los Angeles', 'zone city');
  ok(M.isZone('Europe/Lisbon') && !M.isZone('Mars/Base') && !M.isZone(''), 'isZone');
})();

// ===================================================================== item times: flights
(function () {
  var S = setup({ tz: 'Europe/Lisbon' }), st = S.st, t = S.t;
  // London → Lisbon, both on UTC+0 in January
  var f1 = add(st, { k: 'flight', d: '2027-01-10', s: '07:40', z: 'Europe/London', e: '10:15', ez: 'Europe/Lisbon' });
  eq(M.durMin(f1, t), 155, 'LHR → LIS 2h35');
  // New York → Lisbon overnight: no end date given → arrives next day
  var f2 = add(st, { k: 'flight', d: '2027-01-10', s: '18:00', z: 'America/New_York', e: '06:30', ez: 'Europe/Lisbon' });
  eq(M.durMin(f2, t), 450, 'JFK → LIS overnight 7h30');
  eq(M.dayShift(f2, t), 1, 'arrives the next day');
  ok(/\(\+1\)/.test(M.timeText(f2, t, false)), 'time text marks +1: ' + M.timeText(f2, t, false));
  ok(/EST/.test(M.timeText(f2, t, false)) && /→/.test(M.timeText(f2, t, false)), 'zone-crossing time text shows both zones');
  // Auckland → Honolulu across the date line, same calendar date, earlier clock
  var f3 = add(st, { k: 'flight', d: '2026-12-20', s: '23:00', z: 'Pacific/Auckland', e: '09:30', ez: 'Pacific/Honolulu' });
  eq(M.durMin(f3, t), 570, 'AKL → HNL 9h30 across the date line');
  eq(M.dayShift(f3, t), 0, 'AKL 23:00 → HNL 09:30 same date');
  // Departing after midnight in Auckland: you land the day before
  var f4 = add(st, { k: 'flight', d: '2026-12-21', s: '01:00', z: 'Pacific/Auckland', e: '11:30', ez: 'Pacific/Honolulu' });
  eq(M.durMin(f4, t), 570, 'AKL 01:00 → HNL 11:30 the previous day: 9h30');
  eq(M.dayShift(f4, t), -1, 'lands the day before it left');
  ok(/\(−1\)/.test(M.timeText(f4, t, false)), 'time text marks −1');
  // Honolulu → Tokyo: lands the next day
  var f5 = add(st, { k: 'flight', d: '2026-12-20', s: '14:00', z: 'Pacific/Honolulu', e: '18:00', ez: 'Asia/Tokyo' });
  eq(M.durMin(f5, t), 540, 'HNL → NRT 9h');
  eq(M.dayShift(f5, t), 1, 'HNL → NRT +1 day');
  // Explicit arrival date wins
  var f6 = add(st, { k: 'flight', d: '2027-01-10', s: '22:00', z: 'Asia/Singapore', ed: '2027-01-11', e: '05:00', ez: 'Europe/London' });
  eq(M.durMin(f6, t), 15 * 60, 'SIN → LHR with explicit date 15h');
  // An event through the spring-forward night loses an hour
  var ev = add(st, { k: 'activity', d: '2026-03-07', s: '22:00', z: 'America/New_York', ed: '2026-03-08', e: '10:00' });
  eq(M.durMin(ev, t), 11 * 60, '22:00 → 10:00 across spring-forward is 11h');
  // A night bus through the fall-back night gains one
  var bus = add(st, { k: 'bus', d: '2026-10-25', s: '00:30', z: 'Europe/Berlin', e: '04:30' });
  eq(M.durMin(bus, t), 5 * 60, '00:30 → 04:30 across fall-back is 5h');
  // An end before the start (explicit dates) is reported
  var badf = add(st, { k: 'train', d: '2027-01-12', s: '10:00', ed: '2027-01-12', e: '09:00' });
  ok(M.times(badf, t).err !== '', 'ends before it starts is flagged');
  // Same-day event with no zone uses the trip's zone
  var a = add(st, { k: 'activity', d: '2027-07-01', s: '10:00', e: '12:00' });
  eq(M.times(a, t).s, utc('2027-07-01T09:00:00Z'), 'item without a zone uses the trip zone (Lisbon summer)');
  eq(M.durMin(a, t), 120, 'two hours');
  // an evening meal past midnight rolls to the next day
  var late = add(st, { k: 'meal', d: '2027-01-11', s: '23:00', e: '01:00' });
  eq(M.durMin(late, t), 120, '23:00–01:00 is two hours');
})();

// ===================================================================== day bucketing
(function () {
  var S = setup({ d0: '2027-01-10', d1: '2027-01-15' }), st = S.st, t = S.t;
  var hotel = add(st, { k: 'lodging', ti: 'Hotel', d: '2027-01-10', s: '15:00', ed: '2027-01-13', e: '11:00' }, 'hotel');
  add(st, { k: 'meal', ti: 'Breakfast', d: '2027-01-13', s: '09:00', e: '10:00' }, 'bf');
  add(st, { k: 'meal', ti: 'Lunch', d: '2027-01-13', s: '12:00', e: '13:00' }, 'lu');
  add(st, { k: 'activity', ti: 'Idea', l: { n: 'Somewhere' } }, 'idea');
  add(st, { k: 'activity', ti: 'Before', d: '2027-01-08', s: '10:00' }, 'before');
  var built = M.buildDays(st, t, 'planA');
  var byKey = {};
  built.days.forEach(function (d) { byKey[d.key] = d; });
  eq(Object.keys(byKey).length, 7, 'six trip days + one outside day');
  ok(byKey['2027-01-08'].out === true && byKey['2027-01-10'].out === false, 'outside days are flagged');
  eq(byKey['2027-01-10'].idx, 1, 'day index');
  eq(byKey['2027-01-10'].rows.map(function (r) { return r.it.id + ':' + r.role; }), ['hotel:start'], 'check-in on day 1');
  eq(byKey['2027-01-11'].rows.map(function (r) { return r.role; }), ['stay'], 'stay on day 2');
  eq(byKey['2027-01-12'].rows.map(function (r) { return r.role; }), ['stay'], 'stay on day 3');
  eq(byKey['2027-01-13'].rows.map(function (r) { return r.it.id + ':' + r.role; }), ['bf:start', 'hotel:end', 'lu:start'], 'check-out 11:00 sits between breakfast and lunch');
  eq(byKey['2027-01-14'].rows.length, 0, 'nothing after check-out');
  eq(built.ideas.map(function (x) { return x.id; }), ['idea'], 'undated items are ideas');
  // lodging without a check-out date is one night
  var one = add(st, { k: 'lodging', ti: 'Inn', d: '2027-01-14' }, 'inn');
  eq(M.times(one, t).ed, '2027-01-15', 'one night by default');
  built = M.buildDays(st, t, 'planA');
  var d15 = built.days.filter(function (d) { return d.key === '2027-01-15'; })[0];
  eq(d15.rows.map(function (r) { return r.it.id + ':' + r.role; }), ['inn:end'], 'untimed check-out on the next day');
  // an overnight flight shows its arrival on the next day
  add(st, { k: 'flight', ti: 'Red-eye', d: '2027-01-14', s: '22:00', e: '06:00', z: 'Europe/Lisbon', ez: 'Europe/Lisbon' }, 'redeye');
  built = M.buildDays(st, t, 'planA');
  d15 = built.days.filter(function (d) { return d.key === '2027-01-15'; })[0];
  eq(d15.rows.map(function (r) { return r.it.id + ':' + r.role; }), ['inn:end', 'redeye:end'], 'untimed check-out first, then the 06:00 arrival');
  ok(d15.rows.some(function (r) { return r.it.id === 'redeye' && r.role === 'end'; }), 'red-eye arrival on the next day');
  // a 3-day rental shows pick-up, two middle days, drop-off
  add(st, { k: 'car', ti: 'Rental', d: '2027-01-10', s: '09:00', ed: '2027-01-13', e: '17:00' }, 'car');
  built = M.buildDays(st, t, 'planA');
  var roles = built.days.map(function (d) { var r = d.rows.filter(function (x) { return x.it.id === 'car'; })[0]; return r ? r.role : '-'; });
  eq(roles.slice(1, 6), ['start', 'stay', 'stay', 'end', '-'], 'rental spans days');
  eq(M.metrics(st, t, 'planA').travel, 8 * 60, 'a 3-day rental is not travel time; the red-eye is');
  // placeByTime: a new 07:00 item goes before breakfast; an untimed one goes last
  var early = add(st, { k: 'activity', ti: 'Run', d: '2027-01-13', s: '07:00', e: '08:00' }, 'run');
  var loose = add(st, { k: 'note', ti: 'Call home', d: '2027-01-13' }, 'call');
  built = M.buildDays(st, t, 'planA');
  var d13 = built.days.filter(function (d) { return d.key === '2027-01-13'; })[0];
  eq(d13.rows.filter(function (r) { return r.role === 'start'; }).map(function (r) { return r.it.id; }), ['run', 'bf', 'lu', 'call'], 'new items are placed by time; untimed at the end');
  // moving: drag lunch before the run (out of order), then onto another day
  M.moveItem(st, 'lu', '2027-01-13', 'run', NOW + 1);
  built = M.buildDays(st, t, 'planA');
  d13 = built.days.filter(function (d) { return d.key === '2027-01-13'; })[0];
  eq(d13.rows.filter(function (r) { return r.role === 'start'; }).map(function (r) { return r.it.id; }), ['lu', 'run', 'bf', 'call'], 'drag reorders within a day');
  var j = M.analyzeDay(d13.rows, t);
  ok(d13.rows.some(function (r, i) { return j[i] && j[i].order; }), 'out-of-order is flagged');
  M.sortDay(st, t, 'planA', '2027-01-13', NOW + 2);
  built = M.buildDays(st, t, 'planA');
  d13 = built.days.filter(function (d) { return d.key === '2027-01-13'; })[0];
  eq(d13.rows.filter(function (r) { return r.role === 'start'; }).map(function (r) { return r.it.id; }), ['run', 'bf', 'call', 'lu'], 'sort by time keeps the untimed note right after the item it followed');
  M.moveItem(st, 'hotel', '2027-01-11', null, NOW + 3);
  eq([st.items.hotel.d, st.items.hotel.ed], ['2027-01-11', '2027-01-14'], 'moving lodging keeps its nights');
  M.moveItem(st, 'call', '', null, NOW + 4);
  eq([st.items.call.d, st.items.call.s], ['', ''], 'moving to ideas clears the date');
  M.moveItem(st, 'idea', '2027-01-12', null, NOW + 5);
  eq(st.items.idea.d, '2027-01-12', 'an idea dragged onto a day is scheduled');
  ok(st.items.idea.u === NOW + 5, 'moved item is stamped');
})();

// ===================================================================== gaps and overlaps
(function () {
  var S = setup(), st = S.st, t = S.t;
  var A = { n: 'Museum', a: 38.7247, o: -9.1136 }, B = { n: 'Belém', a: 38.6975, o: -9.2063 };
  add(st, { k: 'activity', ti: 'One', d: '2027-01-11', s: '10:00', e: '12:00', l: A }, 'o1');
  add(st, { k: 'activity', ti: 'Two', d: '2027-01-11', s: '11:30', e: '13:00', l: A }, 'o2');
  add(st, { k: 'activity', ti: 'Three', d: '2027-01-11', s: '16:00', e: '17:00', l: A }, 'o3');
  add(st, { k: 'activity', ti: 'Four', d: '2027-01-11', s: '17:05', e: '18:00', l: B }, 'o4');
  add(st, { k: 'meal', ti: 'Dinner', d: '2027-01-11', s: '19:00', l: B }, 'o5');
  add(st, { k: 'activity', ti: 'Show', d: '2027-01-11', s: '20:00', e: '22:00', l: B }, 'o6');
  var d = M.buildDays(st, t, 'planA').days.filter(function (x) { return x.key === '2027-01-11'; })[0];
  var j = M.analyzeDay(d.rows, t), ids = d.rows.map(function (r) { return r.it.id; });
  eq(ids, ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'], 'rows in time order');
  eq(j[1] && j[1].overlap, 30, '10–12 and 11:30–13 overlap 30 min');
  eq(j[2] && j[2].free, 180, '13:00 → 16:00 is three hours free');
  eq(j[3] && j[3].tight, 5, '5 min to get across town is tight');
  ok(j[3] && j[3].km > 7 && j[3].km < 10, 'distance between places ≈ 8 km: ' + (j[3] && j[3].km));
  ok(!(j[5] && j[5].overlap), 'no end time → no overlap claim');
  ok(!(j[4] && j[4].tight), 'same place → not tight');
  // night gaps are not "free time"
  var S2 = setup(), st2 = S2.st;
  add(st2, { k: 'activity', ti: 'Late', d: '2027-01-11', s: '00:30', e: '01:00' });
  add(st2, { k: 'activity', ti: 'Early', d: '2027-01-11', s: '05:00', e: '06:00' });
  var d2 = M.buildDays(st2, S2.t, 'planA').days.filter(function (x) { return x.key === '2027-01-11'; })[0];
  ok(!M.analyzeDay(d2.rows, S2.t).some(function (x) { return x && x.free; }), 'gaps at night are not free time');
  // flights want a boarding buffer
  var S3 = setup(), st3 = S3.st;
  add(st3, { k: 'transit', ti: 'Taxi', d: '2027-01-11', s: '08:00', e: '08:30', l: { n: 'Hotel', a: 38.71, o: -9.14 }, l2: { n: 'Airport', a: 38.774, o: -9.134 } });
  add(st3, { k: 'flight', ti: 'Out', d: '2027-01-11', s: '09:00', e: '11:00', l: { n: 'Airport', a: 38.774, o: -9.134 }, l2: { n: 'Porto', a: 41.24, o: -8.68 } });
  var d3 = M.buildDays(st3, S3.t, 'planA').days.filter(function (x) { return x.key === '2027-01-11'; })[0];
  var j3 = M.analyzeDay(d3.rows, S3.t);
  ok(!(j3[1] && j3[1].tight != null), 'taxi ends at the airport: not tight (same place)');
  var S4 = setup(), st4 = S4.st;
  add(st4, { k: 'meal', ti: 'Breakfast', d: '2027-01-11', s: '08:00', e: '08:30', l: { n: 'Hotel', a: 38.71, o: -9.14 } });
  add(st4, { k: 'flight', ti: 'Out', d: '2027-01-11', s: '09:00', e: '11:00', l: { n: 'Airport', a: 38.774, o: -9.134 } });
  var d4 = M.buildDays(st4, S4.t, 'planA').days.filter(function (x) { return x.key === '2027-01-11'; })[0];
  eq(M.analyzeDay(d4.rows, S4.t)[1].tight, 30, '30 min before a flight from elsewhere is tight');
  // a point in time (check-out) inside a timed activity clashes, rather than "overlaps by 1 min"
  var S5 = setup(), st5 = S5.st;
  add(st5, { k: 'lodging', ti: 'Inn', d: '2027-01-10', s: '15:00', ed: '2027-01-11', e: '11:00' }, 'inn');
  add(st5, { k: 'activity', ti: 'Drive', d: '2027-01-11', s: '09:30', e: '14:00' }, 'drv');
  var d5 = M.buildDays(st5, S5.t, 'planA').days.filter(function (x) { return x.key === '2027-01-11'; })[0];
  var j5 = M.analyzeDay(d5.rows, S5.t), ci5 = d5.rows.findIndex(function (r) { return r.role === 'end'; });
  ok(ci5 > 0 && j5[ci5] && j5[ci5].overlap && j5[ci5].during, 'check-out during a drive is a clash');
  ok(!(j[1] && j[1].during), 'a real overlap is not a point clash');
})();

// ===================================================================== comparison metrics + diff
(function () {
  var S = setup({ d0: '2027-01-10', d1: '2027-01-12' }), st = S.st, t = S.t;
  add(st, { k: 'flight', ti: 'In', d: '2027-01-10', s: '08:00', e: '10:00', c: 20000, l: { n: 'X', a: 40, o: -8 }, l2: { n: 'Y', a: 41, o: -8 } }, 'in');
  add(st, { k: 'activity', ti: 'Museum', d: '2027-01-11', s: '10:00', e: '12:00', c: 1500 }, 'mus');
  add(st, { k: 'meal', ti: 'Lunch', d: '2027-01-11', s: '12:30', e: '13:30', c: 3000 }, 'lun');
  add(st, { k: 'activity', ti: 'Beach', d: '2027-01-12', s: '10:00', e: '16:00' }, 'bea');
  var mA = M.metrics(st, t, 'planA');
  eq(mA.cost, 24500, 'total cost');
  eq(mA.travel, 120, 'travel time is the flight');
  eq(mA.activities, 2, 'two activities');
  eq(mA.meals, 1, 'one meal');
  eq(mA.days, 3, 'three days');
  ok(Math.abs(mA.busyAvg - (2 + 3 + 6) / 3) < 1e-9, 'busy hours per day: ' + mA.busyAvg);
  eq(mA.pace, 'relaxed', 'relaxed pace');
  ok(mA.km >= 110 && mA.km <= 112, 'flight distance ≈ 111 km: ' + mA.km);
  var B = M.duplicatePlan(st, 'planA', idf, NOW + 10, 'Plan B');
  eq(M.planItems(st, B.id).length, 4, 'duplicate copies every item');
  ok(M.planItems(st, B.id).every(function (x) { return x.src && st.items[x.src]; }), 'copies remember their source');
  eq(M.tripPlans(st, 'trip1').map(function (p) { return p.n; }), ['Plan A', 'Plan B'], 'plans in order');
  // busy up Plan B
  var bItems = M.planItems(st, B.id), byTi = {};
  bItems.forEach(function (x) { byTi[x.ti] = x; });
  M.updateItem(st, byTi.Lunch.id, { s: '13:00', e: '14:00' }, NOW + 11);
  M.deleteItem(st, byTi.Beach.id, NOW + 11);
  M.moveItem(st, byTi.Museum.id, '2027-01-12', null, NOW + 12);
  for (var i = 0; i < 6; i++) add(st, { p: B.id, k: 'activity', ti: 'Stop ' + i, d: '2027-01-11', s: M.minHM(8 * 60 + i * 120), e: M.minHM(9 * 60 + 45 + i * 120), c: 1000 });
  for (i = 0; i < 4; i++) add(st, { p: B.id, k: 'activity', ti: 'Later ' + i, d: '2027-01-12', s: M.minHM(13 * 60 + i * 120), e: M.minHM(14 * 60 + 45 + i * 120) });
  var mB = M.metrics(st, t, B.id);
  eq(mB.cost, 24500 + 6000, 'Plan B cost');
  eq(mB.pace, 'busy', 'Plan B is busy: score ' + mB.score.toFixed(2));
  eq(mB.activities, 11, 'Plan B activities');
  var diff = M.diffPlans(st, t, 'planA', B.id), flat = {};
  diff.forEach(function (d) { d.rows.forEach(function (r) { var k = (r.a || r.b).ti; flat[k] = (flat[k] ? flat[k] + ',' : '') + r.st; }); });
  eq(flat.In, 'same', 'unchanged flight');
  eq(flat.Lunch, 'changed', 'lunch time changed');
  eq(flat.Beach, 'a', 'beach only in A');
  eq(flat['Stop 0'], 'b', 'new stops only in B');
  eq(flat.Museum, 'moved,moved', 'museum moved days (shown on both)');
  var lunchRow = null;
  diff.forEach(function (d) { d.rows.forEach(function (r) { if (r.a && r.a.ti === 'Lunch') lunchRow = r; }); });
  eq(lunchRow.what, ['time'], 'what changed: time');
  ok(diff[0].same === true && diff[0].key === '2027-01-10', 'day 1 identical');
  // proposals of a day compare as plans too
  var g = M.makeGroup(st, 'planA', { d: '2027-01-11', s: '14:00', e: '18:00', n: 'Afternoon' }, idf, NOW);
  var ops = M.options(st, g.id);
  eq(ops.length, 2, 'a proposal starts with two options');
  add(st, { p: ops[0].id, k: 'activity', ti: 'Castle', d: '2027-01-11', s: '14:00', e: '16:00', c: 900 });
  add(st, { p: ops[1].id, k: 'activity', ti: 'Bikes', d: '2027-01-11', s: '14:00', e: '17:30', c: 2400 });
  eq(M.metrics(st, t, ops[1].id).cost, 2400, 'option cost');
  eq(M.metrics(st, t, 'planA').open, 1, 'one open proposal in plan A');
  eq(M.metrics(st, t, 'planA').cost, 24500, 'open options do not count toward the plan');
})();

// ===================================================================== choose plan / option
(function () {
  var S = setup(), st = S.st, t = S.t;
  add(st, { k: 'activity', ti: 'Thing', d: '2027-01-11', s: '10:00' }, 'thing');
  var B = M.duplicatePlan(st, 'planA', idf, NOW + 1, 'Plan B');
  var C = M.makePlan(st, 'trip1', 'Plan C', 'planC', NOW + 1);
  eq(M.mainPlan(st, 'trip1').id, 'planA', 'first plan is main');
  ok(M.choosePlan(st, 'trip1', B.id, NOW + 2), 'choose plan B');
  eq(st.trips.trip1.main, B.id, 'B is main');
  eq(M.mainPlan(st, 'trip1').id, B.id, 'mainPlan follows');
  eq([st.plans.planA.a, st.plans[B.id].a, st.plans.planC.a], [1, 0, 1], 'others archived, kept');
  eq(st.plans.planA.u, NOW + 2, 'archive is stamped');
  eq(M.planItems(st, 'planA').length, 1, 'archived plan keeps its items');
  ok(!M.choosePlan(st, 'trip1', 'nope', NOW), 'unknown plan rejected');
  M.setArchived(st, 'planA', false, NOW + 3);
  eq(st.plans.planA.a, 0, 'restore an archived plan');
  M.deletePlan(st, B.id, NOW + 4);
  ok(!st.plans[B.id] && st.gone[B.id] === NOW + 4, 'deleted plan is tombstoned');
  eq(M.mainPlan(st, 'trip1').id, 'planA', 'main falls back to an open plan');
  ok(M.planItems(st, B.id).length === 0, 'its items are gone');
  // options
  var g = M.makeGroup(st, 'planA', { d: '2027-01-12', n: 'Day 3' }, idf, NOW + 5);
  var ops = M.options(st, g.id);
  add(st, { p: ops[0].id, k: 'activity', ti: 'Hike', d: '2027-01-12', s: '09:00', e: '12:00' }, 'hike');
  add(st, { p: ops[1].id, k: 'activity', ti: 'Spa', d: '2027-01-12', s: '10:00', e: '13:00' }, 'spa');
  add(st, { p: ops[1].id, k: 'meal', ti: 'Picnic', d: '2027-01-12' }, 'picnic');
  add(st, { k: 'meal', ti: 'Breakfast', d: '2027-01-12', s: '08:00', e: '08:45' }, 'bf2');
  // a duplicate copies the open proposal with its options and items
  var D = M.duplicatePlan(st, 'planA', idf, NOW + 6, 'Plan D');
  var dg = M.groupsOf(st, D.id);
  eq(dg.length, 1, 'duplicate copies open proposals');
  eq(M.options(st, dg[0].id).map(function (o) { return M.planItems(st, o.id).length; }), [1, 2], 'with their options and items');
  ok(M.chooseOption(st, g.id, ops[1].id, NOW + 7), 'choose option 2');
  eq([st.items.spa.p, st.items.picnic.p, st.items.hike.p], ['planA', 'planA', ops[0].id], 'winner items join the plan; loser keeps its own');
  eq(st.groups[g.id].win, ops[1].id, 'group decided');
  eq([st.plans[ops[0].id].a, st.plans[ops[1].id].a], [1, 0], 'losing option archived');
  var d = M.buildDays(st, t, 'planA').days.filter(function (x) { return x.key === '2027-01-12'; })[0];
  eq(d.rows.map(function (r) { return r.it.id; }), ['bf2', 'spa', 'picnic'], 'promoted items are placed by time');
  ok(!M.chooseOption(st, g.id, ops[0].id, NOW + 8), 'a decided group cannot be chosen again');
  eq(M.metrics(st, t, 'planA').open, 0, 'no open proposals left');
  M.deleteGroup(st, g.id, NOW + 9);
  ok(!st.plans[ops[0].id] && !st.items.hike && st.items.spa, 'deleting a decided proposal drops its archived options, not the promoted items');
})();

// ===================================================================== votes
(function () {
  var S = setup(), st = S.st, t = S.t;
  M.makePlan(st, 'trip1', 'Plan B', 'planB', NOW);
  M.makePlan(st, 'trip1', 'Plan C', 'planC', NOW);
  var opts = ['planA', 'planB', 'planC'];
  M.toggleRank(st, 'trip1', 'pa', 'planB', NOW);
  M.toggleRank(st, 'trip1', 'pa', 'planA', NOW);
  eq(M.getVote(st, 'trip1', 'pa'), ['planB', 'planA'], 'ranking in tap order');
  M.toggleRank(st, 'trip1', 'pa', 'planB', NOW);
  eq(M.getVote(st, 'trip1', 'pa'), ['planA'], 'tapping again unranks');
  M.setVote(st, 'trip1', 'pa', ['planB', 'planA'], NOW);
  M.setVote(st, 'trip1', 'pb', ['planA', 'planB'], NOW);
  var r = M.tally(st, 'trip1', opts, t.ppl);
  eq(r.rows.map(function (x) { return x.pts; }), [5, 5, 0], 'Borda points');
  ok(r.tie && !r.lead, 'a tie has no leader');
  M.setVote(st, 'trip1', 'pc', ['planB'], NOW);
  r = M.tally(st, 'trip1', opts, t.ppl);
  eq(r.lead && r.lead.id, 'planB', 'B leads');
  eq([r.voted, r.of], [3, 3], 'three of three voted');
  eq(r.rows[1].first, 2, 'two first choices for B');
  M.removePerson(st, 'trip1', 'pc', NOW + 1);
  r = M.tally(st, 'trip1', opts, st.trips.trip1.ppl);
  ok(r.tie, 'a removed traveler’s vote no longer counts');
  ok(!st.votes['trip1|pc'], 'their vote is dropped');
  M.setVote(st, 'trip1', 'pa', ['planZ', 'planA', 'planA'], NOW);
  eq(M.tally(st, 'trip1', opts, st.trips.trip1.ppl).rows[0].first, 2, 'unknown and repeated ids are ignored');
})();

// ===================================================================== budget + settle-up
(function () {
  eq(M.splitEven(100, ['a', 'b', 'c']), { a: 34, b: 33, c: 33 }, 'even split hands out the remainder');
  var S = setup({ cur: 'EUR' }), st = S.st, t = S.t;
  add(st, { k: 'lodging', ti: 'Hotel', d: '2027-01-10', c: 30000, pb: 'pa' });                // 100 each
  add(st, { k: 'meal', ti: 'Dinner', d: '2027-01-11', c: 9000, pb: 'pb' });                   // 30 each
  add(st, { k: 'activity', ti: 'Tour', d: '2027-01-11', c: 4000, pb: 'pc', sp: ['pb', 'pc'] }); // 20 Ben, 20 Cy
  add(st, { k: 'flight', ti: 'Flight', d: '2027-01-10', c: 10000 });                          // no payer
  var b = M.budget(st, t, 'planA');
  eq(b.total, 53000, 'total');
  eq(b.byCat, { transport: 10000, lodging: 30000, food: 9000, activities: 4000, other: 0 }, 'by category');
  eq(b.unpaid, 10000, 'unassigned');
  eq(b.people.map(function (p) { return [p.id, p.paid, p.bal]; }), [['pa', 30000, 17000], ['pb', 9000, -6000], ['pc', 4000, -11000]], 'balances');
  eq(b.people.map(function (p) { return p.share; }), [16334, 18333, 18333], 'cost per traveler (incl. unassigned)');
  eq(b.settle, [{ from: 'pc', to: 'pa', amt: 11000 }, { from: 'pb', to: 'pa', amt: 6000 }], 'settle up');
  var sum = 0; b.people.forEach(function (p) { sum += p.bal; });
  eq(sum, 0, 'balances sum to zero');
  eq(M.settleUp([{ id: 'a', bal: 500 }, { id: 'b', bal: 300 }, { id: 'c', bal: -400 }, { id: 'd', bal: -400 }]).length, 3, 'four people, three transfers');
  eq(M.settleUp([{ id: 'a', bal: 0 }, { id: 'b', bal: 0 }]), [], 'nothing to settle');
  eq(M.fmtMoney(123456, 'EUR'), '€1,234.56', 'format EUR');
  eq(M.fmtMoney(5000, 'JPY'), '¥5,000', 'format JPY (no decimals)');
  eq(M.parseMoney('12.50', 'EUR'), 1250, 'parse 12.50');
  eq(M.parseMoney('12,5', 'EUR'), 1250, 'parse 12,5');
  eq(M.parseMoney('1,234.56', 'USD'), 123456, 'parse 1,234.56');
  eq(M.parseMoney('1.234,56', 'EUR'), 123456, 'parse 1.234,56');
  eq(M.parseMoney('1,234', 'USD'), 123400, 'parse 1,234 as thousands');
  eq(M.parseMoney('1,234,567', 'USD'), 123456700, 'parse 1,234,567');
  eq(M.parseMoney('€ 40', 'EUR'), 4000, 'parse with symbol');
  eq(M.parseMoney('5000', 'JPY'), 5000, 'parse JPY');
  eq(M.parseMoney('', 'USD'), 0, 'empty is zero');
  ok(isNaN(M.parseMoney('1.2.3,4,5', 'USD')) || M.parseMoney('1.2.3,4,5', 'USD') >= 0, 'garbage does not throw');
})();

// ===================================================================== .ics
function parseICS(text) {
  var errs = [];
  if (!/\r\n$/.test(text)) errs.push('does not end with CRLF');
  var phys = text.split('\r\n');
  phys.pop();
  phys.forEach(function (l, i) {
    if (/[\r\n]/.test(l)) errs.push('bare CR/LF in line ' + i);
    if (Buffer.byteLength(l, 'utf8') > 75) errs.push('line ' + i + ' is ' + Buffer.byteLength(l, 'utf8') + ' octets');
  });
  // unfold
  var lines = [];
  phys.forEach(function (l) { if (/^[ \t]/.test(l)) lines[lines.length - 1] += l.slice(1); else lines.push(l); });
  var stack = [], events = [], cur = null;
  lines.forEach(function (l) {
    var m = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(l);
    if (!m) { errs.push('bad content line: ' + l); return; }
    var name = m[1], val = m[3];
    if (name === 'BEGIN') { stack.push(val); if (val === 'VEVENT') cur = { props: {} }; return; }
    if (name === 'END') { if (stack.pop() !== val) errs.push('mismatched END:' + val); if (val === 'VEVENT') { events.push(cur); cur = null; } return; }
    if (cur) cur.props[name] = { params: m[2], value: val };
  });
  if (stack.length) errs.push('unclosed ' + stack.join(','));
  if (lines[0] !== 'BEGIN:VCALENDAR') errs.push('first line');
  ['VERSION:2.0', 'PRODID:'].forEach(function (p) { if (!lines.some(function (l) { return l.indexOf(p) === 0; })) errs.push('missing ' + p); });
  events.forEach(function (e, i) {
    ['UID', 'DTSTAMP', 'DTSTART'].forEach(function (p) { if (!e.props[p]) errs.push('event ' + i + ' missing ' + p); });
    var s = e.props.DTSTART, en = e.props.DTEND;
    if (s && !/^(\d{8}T\d{6}Z|\d{8})$/.test(s.value)) errs.push('event ' + i + ' DTSTART format ' + s.value);
    if (en && s && en.value <= s.value) errs.push('event ' + i + ' DTEND not after DTSTART');
    if (s && /VALUE=DATE/.test(s.params) !== /^\d{8}$/.test(s.value)) errs.push('event ' + i + ' DATE param mismatch');
    for (var k in e.props) {
      if (/[^\\][;,]/.test(e.props[k].value) && ['SUMMARY', 'LOCATION', 'DESCRIPTION'].indexOf(k) !== -1) {
        // an unescaped ; or , in TEXT
        if (/(^|[^\\])[;,]/.test(e.props[k].value)) errs.push('event ' + i + ' ' + k + ' has an unescaped separator');
      }
    }
  });
  return { errs: errs, events: events };
}
function unescText(v) { return v.replace(/\\n/gi, '\n').replace(/\\([;,\\])/g, '$1'); }
(function () {
  var S = setup(), st = S.st, t = S.t;
  add(st, { k: 'flight', ti: 'Home, finally; at last', no: 'XA 377', d: '2027-01-15', s: '22:00', z: 'America/New_York', e: '10:15', ez: 'Europe/Lisbon', l: { n: 'JFK', a: 40.6413, o: -73.7781 }, l2: { n: 'Lisbon' }, cf: 'ABC123', c: 41000, pb: 'pa', nt: 'Seat 23A\nBring snacks, water; a book', ln: ['https://example.com/booking?id=1&x=2'] }, 'fl');
  add(st, { k: 'lodging', ti: 'Casa', d: '2027-01-10', ed: '2027-01-13', l: { n: 'Rua Nova 12, Lisboa' } }, 'lod');
  add(st, { k: 'activity', ti: 'Museu de Arte Antiga — a long title with accents: ção, ü, 日本語, emoji 🎟️ to force folding across multibyte characters', d: '2027-01-11', s: '10:00' }, 'act');
  add(st, { k: 'note', ti: 'Undated idea' }, 'idea');
  var ics = M.toICS(st, 'trip1', 'planA', { now: NOW });
  var p = parseICS(ics);
  eq(p.errs, [], 'valid iCalendar structure');
  eq(p.events.length, 3, 'three dated items become events (ideas are skipped)');
  var fl = p.events.filter(function (e) { return /^fl-/.test(e.props.UID.value); })[0];
  eq(fl.props.DTSTART.value, '20270116T030000Z', 'flight start in UTC');
  eq(fl.props.DTEND.value, '20270116T101500Z', 'flight end in UTC (next day)');
  eq(unescText(fl.props.SUMMARY.value), '✈️ Home, finally; at last (XA 377)', 'summary unescapes');
  ok(/Seat 23A\nBring snacks, water; a book/.test(unescText(fl.props.DESCRIPTION.value)), 'description keeps newlines and separators');
  eq(fl.props.GEO.value, '40.6413;-73.7781', 'GEO');
  eq(fl.props.DTSTAMP.value, '20261208T120000Z', 'DTSTAMP');
  var lod = p.events.filter(function (e) { return /^lod-/.test(e.props.UID.value); })[0];
  eq([lod.props.DTSTART.params, lod.props.DTSTART.value, lod.props.DTEND.value], [';VALUE=DATE', '20270110', '20270113'], 'untimed lodging is all-day check-in → check-out');
  var act = p.events.filter(function (e) { return /^act-/.test(e.props.UID.value); })[0];
  eq(act.props.DTEND.value, '20270111T113000Z', 'no end time → default duration');
  ok(ics.split('\r\n').some(function (l) { return l.charAt(0) === ' '; }), 'long lines were folded');
  eq(M.icsFold('X'.repeat(80)).split('\r\n').map(function (l) { return l.length; }), [75, 6], 'fold at 75 octets with a leading space');
  var folded = M.icsFold('SUMMARY:' + '日本語'.repeat(20)).split('\r\n');
  ok(folded.every(function (l) { return Buffer.byteLength(l, 'utf8') <= 75; }), 'multibyte folding stays within 75 octets');
  eq(folded.map(function (l, i) { return i ? l.slice(1) : l; }).join(''), 'SUMMARY:' + '日本語'.repeat(20), 'folding never splits a character');
  eq(M.icsEsc('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne', 'text escaping');
  var one = parseICS(M.toICS(st, 'trip1', 'planA', { now: NOW, day: '2027-01-11' }));
  eq(one.events.length, 1, 'one day export');
})();

// ===================================================================== merge + sync
(function () {
  var base = setup().st;
  add(base, { k: 'activity', ti: 'Shared', d: '2027-01-11', s: '10:00' }, 'sh', NOW);
  add(base, { k: 'meal', ti: 'To delete', d: '2027-01-11', s: '12:00' }, 'del', NOW);
  var A = M.normalize(M.serialize(base), NOW), B = M.normalize(M.serialize(base), NOW);
  eq(M.same(A, B), true, 'serialize → normalize round trip');
  // device A: edits "Shared" late, adds an item, renames Ben
  M.updateItem(A, 'sh', { ti: 'Shared (A)' }, NOW + 2000);
  add(A, { k: 'activity', ti: 'From A', d: '2027-01-12' }, 'fa', NOW + 2000);
  M.renamePerson(A, 'trip1', 'pb', 'Benjamin', NOW + 2000);
  // device B: edits "Shared" earlier, deletes an item, adds a traveler, renames the trip, votes
  M.updateItem(B, 'sh', { ti: 'Shared (B)' }, NOW + 1000);
  M.deleteItem(B, 'del', NOW + 1000);
  add(B, { k: 'activity', ti: 'From B', d: '2027-01-13' }, 'fb', NOW + 1000);
  M.addPerson(B, 'trip1', 'Dee', 'pd', NOW + 1000);
  M.updateTrip(B, 'trip1', { n: 'Renamed on B' }, NOW + 1000);
  M.setVote(B, 'trip1', 'pd', ['planA'], NOW + 1000);
  var AB = M.merge(A, B), BA = M.merge(B, A);
  eq(M.same(AB, BA), true, 'merge is symmetric');
  eq(AB.items.sh.ti, 'Shared (A)', 'newest edit wins per item');
  ok(!AB.items.del && AB.gone.del === NOW + 1000, 'deletion travels with a tombstone');
  ok(AB.items.fa && AB.items.fb, 'additions on both sides kept');
  eq(AB.trips.trip1.ppl.map(function (p) { return p.n; }), ['Ana', 'Benjamin', 'Cy', 'Dee'], 'travelers merge per person');
  eq(AB.trips.trip1.n, 'Renamed on B', 'trip fields: newest wins');
  eq(M.getVote(AB, 'trip1', 'pd'), ['planA'], 'votes merge');
  eq(M.same(M.merge(AB, AB), AB), true, 'merge is idempotent');
  eq(M.same(M.merge(AB, A), AB), true, 'merging an older copy changes nothing');
  // an older edit does not resurrect a deleted item; a newer one does
  var C = M.normalize(M.serialize(base), NOW);
  M.updateItem(C, 'del', { ti: 'edited before the delete' }, NOW + 500);
  ok(!M.merge(AB, C).items.del, 'older edit loses to the tombstone');
  var D = M.normalize(M.serialize(base), NOW);
  M.updateItem(D, 'del', { ti: 'edited after the delete' }, NOW + 5000);
  eq(M.merge(AB, D).items.del.ti, 'edited after the delete', 'newer edit wins over an older delete');
  // trip deleted on one side, item added on the other → the orphan is dropped
  var E = M.normalize(M.serialize(base), NOW), F = M.normalize(M.serialize(base), NOW);
  M.deleteTrip(E, 'trip1', NOW + 3000);
  add(F, { k: 'activity', ti: 'Orphan', d: '2027-01-11' }, 'orph', NOW + 4000);
  var EF = M.merge(E, F);
  ok(!EF.trips.trip1 && !EF.items.orph && !EF.plans.planA, 'deleted trip takes its plans and late items with it');
  ok(EF.gone.trip1 && EF.gone.sh && EF.gone.planA, 'tombstones for the trip, its plans and items');
  // removed traveler stays removed
  var G = M.normalize(M.serialize(AB), NOW), I = M.normalize(M.serialize(AB), NOW);
  M.removePerson(G, 'trip1', 'pd', NOW + 6000);
  ok(!M.merge(G, I).trips.trip1.ppl.some(function (p) { return p.id === 'pd'; }), 'a removed traveler is not merged back');
  // choose-plan on two devices: the newest choice wins, the main plan is never archived
  var J = M.normalize(M.serialize(AB), NOW);
  M.makePlan(J, 'trip1', 'Plan B', 'planB', NOW + 7000);
  var K = M.normalize(M.serialize(J), NOW), L = M.normalize(M.serialize(J), NOW);
  M.choosePlan(K, 'trip1', 'planB', NOW + 8000);
  M.choosePlan(L, 'trip1', 'planA', NOW + 8001);
  var KL = M.merge(K, L);
  eq(KL.trips.trip1.main, 'planA', 'later choice wins');
  eq(M.mainPlan(KL, 'trip1').id, 'planA', 'main plan resolved');
  eq(KL.plans.planA.a, 0, 'main plan is not archived');
  // normalize: hostile and junk input
  var junk = M.normalize({ trips: [{ id: 'bad id!', d0: '2027-01-01' }, { id: 'ok', d0: 'nope' }, { id: 'ok2', d0: '2027-01-01', d1: '2026-01-01', tz: 'Nope/Nope', cur: 'euro', ppl: [{ id: 'p1', n: 'x'.repeat(300) }, { id: 'p1' }] }],
    plans: [{ id: 'pl', t: 'ok2' }, { id: 'pl2', t: 'missing' }], items: [{ id: 'i1', t: 'ok2', p: 'pl', k: 'spaceship', d: '2027-13-01', s: '99:00', c: -5, ln: ['javascript:alert(1)', 'example.com/x'], l: { n: 'X', a: 200, o: 0 } }],
    votes: [['ok2', 'p1', ['pl', 'pl', 5]], 'junk'], gone: { 'z': 'NaN' } }, NOW);
  eq(Object.keys(junk.trips), ['ok2'], 'invalid trips dropped');
  eq([junk.trips.ok2.d1, junk.trips.ok2.tz, junk.trips.ok2.cur, junk.trips.ok2.ppl.length, junk.trips.ok2.ppl[0].n.length], ['2027-01-01', 'UTC', 'USD', 1, 40], 'trip fields cleaned');
  eq(Object.keys(junk.plans), ['pl'], 'plans of missing trips dropped');
  var ji = junk.items.i1;
  eq([ji.k, ji.d, ji.s, ji.c, ji.ln, ji.l], ['activity', '', '', 0, ['https://example.com/x'], { n: 'X' }], 'item fields cleaned');
  eq(M.getVote(junk, 'ok2', 'p1'), ['pl'], 'votes cleaned');
  eq(M.normalize(null, NOW).trips, {}, 'null → empty');
  eq(M.normalize('garbage', NOW).items, {}, 'string → empty');
  // tombstones expire
  var P = M.normalize(M.serialize(AB), NOW);
  M.prune(P, NOW + 1000 + M.GONE_KEEP);
  ok(!P.gone.del, 'old tombstones are pruned');
  // undo: revertTo restores and re-stamps, so the undo syncs
  var U = M.normalize(M.serialize(AB), NOW), snap = M.clone(U);
  M.choosePlan(U, 'trip1', 'planA', NOW + 9000);
  M.deleteItem(U, 'sh', NOW + 9000);
  M.setVote(U, 'trip1', 'pa', ['planA'], NOW + 9000);
  M.revertTo(U, snap, NOW + 9500);
  ok(U.items.sh && U.items.sh.u === NOW + 9500 && !U.gone.sh, 'undo brings the deleted item back, stamped');
  eq(M.getVote(U, 'trip1', 'pa'), M.getVote(snap, 'trip1', 'pa'), 'undo restores votes');
  var other = M.normalize(M.serialize(AB), NOW);
  M.deleteItem(other, 'sh', NOW + 9000);
  ok(M.merge(other, U).items.sh, 'the undone delete wins over the stale delete elsewhere');
})();

// ===================================================================== outputs, places, today
(function () {
  var st = M.emptyState(), n = 0;
  var t = M.example(st, function () { return 'e' + (++n); }, NOW, '2027-02-01', 'America/New_York');
  ok(t && M.tripPlans(st, t.id).length === 2, 'example has two plans');
  var size = M.sizeOf(st);
  ok(size < 40000, 'example is small: ' + size + ' bytes');
  // a multi-day rental picked up on day 3: the next stop is measured from the pick-up, not the drop-off
  var d3 = M.buildDays(st, t, M.mainPlan(st, t.id).id).days[2], j3 = M.analyzeDay(d3.rows, t);
  var ci = d3.rows.findIndex(function (r) { return r.it.ti === 'Cliffs at Cabo da Roca'; });
  ok(ci > 0 && j3[ci] && j3[ci].km > 20 && j3[ci].km < 50, 'rental → cliffs distance from the pick-up: ' + (j3[ci] && j3[ci].km));
  var md = M.toMarkdown(st, t.id, null, { h12: false });
  ok(/^## 🌊 Coast & hills/.test(md), 'markdown title');
  ok(/### Day 1 · Mon 1 Feb/.test(md), 'markdown day heading: ' + md.split('\n')[2]);
  ok(/\*\*07:40 GMT → 10:15 GMT\*\* ✈️ Morning flight to Lisbon/.test(md) || /\*\*07:40–10:15\*\* ✈️ Morning flight to Lisbon/.test(md), 'flight line');
  ok(/Conf\. `QX7Y2P`/.test(md), 'confirmation number');
  ok(/\[Largo do Carmo, Lisbon\]\(https:\/\/www\.openstreetmap\.org\/\?mlat=38\.7122&mlon=-9\.1407/.test(md), 'map link');
  ok(/🏨 Staying at Casa do Largo/.test(md), 'stay rows');
  ok(/Check-out: Casa do Largo/.test(md), 'check-out rows');
  ok(/🗳️ Open proposal “Afternoon in Lisbon”: Castle & viewpoints \/ Riverside bikes/.test(md), 'open proposals listed');
  ok(/### Ideas/.test(md) && /Day trip to a palace town/.test(md), 'ideas section');
  ok(/\*\*Budget:\*\* €/.test(md) && / pays /.test(md), 'budget + settle-up');
  var day = M.toMarkdown(st, t.id, null, { day: '2027-02-02' });
  ok(/^### 🌊 Coast & hills — Day 2 · Tue 2 Feb/.test(day) && !/Day 3/.test(day), 'one day markdown');
  var txt = M.toText(st, t.id, null, { h12: true });
  ok(/DAY 1 · MON 1 FEB/.test(txt) && /7:40 am/.test(txt) && !/\*\*/.test(txt), 'plain text');
  // map links
  eq(M.osmUrl({ n: 'Rua Nova 12, Lisboa' }), 'https://www.openstreetmap.org/search?query=Rua%20Nova%2012%2C%20Lisboa', 'OSM search URL');
  eq(M.mapsAppUrl({ n: 'Cafe', a: 38.7, o: -9.1 }), 'geo:38.7,-9.1?q=38.7,-9.1(Cafe)', 'geo: URI with coordinates');
  eq(M.mapsAppUrl({ n: 'Cafe Nova' }), 'geo:0,0?q=Cafe%20Nova', 'geo: URI search');
  ok(/^https:\/\/maps\.apple\.com\/\?q=Cafe&ll=38\.7,-9\.1$/.test(M.mapsAppUrl({ n: 'Cafe', a: 38.7, o: -9.1 }, true)), 'maps app https link');
  eq(M.parseLatLon('38.7223, -9.1393'), { a: 38.7223, o: -9.1393 }, 'parse coordinates');
  eq(M.parseLatLon('95, 10'), null, 'reject bad latitude');
  eq(M.geoQueries('Rua da Madre de Deus 4, 1900-312 Lisbon, Portugal'), ['Lisbon', 'Rua da Madre de Deus', 'Portugal'], 'geocode queries');
  eq(M.geoQueries('Largo do Carmo, Lisbon'), ['Lisbon', 'Largo do Carmo'], 'street, town');
  eq(M.geoQueries('Porto'), ['Porto'], 'single place');
  var g = M.parseGeocode({ results: [{ name: 'Lisbon', latitude: 38.72509, longitude: -9.1498, timezone: 'Europe/Lisbon', admin1: 'Lisbon', country: 'Portugal', country_code: 'PT' }, { name: 'Bad', latitude: 'x' }] });
  eq(g, [{ n: 'Lisbon', label: 'Lisbon, Lisbon, Portugal', a: 38.72509, o: -9.1498, tz: 'Europe/Lisbon', cc: 'PT' }], 'parse geocoding results');
  eq(M.parseGeocode(null), [], 'no results');
  var pr = M.projectPins([{ a: 38.7, o: -9.2 }, { a: 38.8, o: -9.1 }, null, { n: 'no coords' }], 300, 200, 20);
  ok(pr.pts[0].x >= 20 && pr.pts[0].x <= 280 && pr.pts[1].y < pr.pts[0].y && pr.pts[2] === null && pr.pts[3] === null, 'projected pins');
  ok(pr.km > 0 && pr.px > 0, 'scale bar');
  var wrap = M.projectPins([{ a: -36.8, o: 174.8 }, { a: 21.3, o: -157.9 }], 300, 200, 20);
  ok(Math.abs(wrap.pts[0].x - wrap.pts[1].x) < 200, 'antimeridian-spanning pins stay close');
  eq(M.haversineKm({ a: 0, o: 0 }, { a: 0, o: 1 }).toFixed(1), '111.2', 'haversine one degree');
  // today mode with a fake clock: day 2 at 11:00 Lisbon (UTC+0 in February)
  var pid = M.mainPlan(st, t.id).id;
  var td = M.today(st, t, pid, utc('2027-02-02T11:00:00Z'));
  eq([td.day, td.idx, td.zone], ['2027-02-02', 2, 'Europe/Lisbon'], 'today: day 2 in Lisbon');
  eq(td.cur.map(function (e) { return e.it.ti; }), ['Tile museum'], 'now: the museum');
  eq(td.next && td.next.it.ti, 'Dinner in Alfama', 'next: dinner');
  eq(td.next.at - utc('2027-02-02T11:00:00Z'), (8 * 60 + 30) * MIN, 'countdown to dinner');
  eq(td.tonight && td.tonight.ti, 'Casa do Largo', 'tonight: the guesthouse');
  eq(M.fmtCountdown(td.next.at - utc('2027-02-02T11:00:00Z')), '8h 30m', 'countdown text');
  eq(M.fmtCountdown(95 * 1000), '1m 35s', 'short countdown with seconds');
  // before the trip: next is the first flight
  var pre = M.today(st, t, pid, utc('2027-01-31T12:00:00Z'));
  eq(pre.next && pre.next.it.ti, 'Morning flight to Lisbon', 'before the trip: next is the first flight');
  eq(M.tripStatus(t, utc('2027-01-31T12:00:00Z')), 'upcoming', 'status upcoming');
  eq(M.tripStatus(t, utc('2027-02-03T12:00:00Z')), 'current', 'status current');
  eq(M.tripStatus(t, utc('2027-02-07T12:00:00Z')), 'past', 'status past');
  var srt = M.sortTrips(st, utc('2027-02-03T12:00:00Z'));
  eq(srt.current.length, 1, 'sorted into current');
  // during the rental: it is not "now" all day, pick-up / drop-off are the moments
  var td3 = M.today(st, t, pid, utc('2027-02-03T18:00:00Z'));
  ok(!td3.cur.some(function (e) { return e.it.k === 'car'; }), 'a multi-day rental is not "now" all day');
  // the arrival zone follows the flight home
  var home = M.today(st, t, pid, utc('2027-02-06T23:00:00Z'));
  eq(home.zone, 'America/New_York', 'after the flight home, today is in the home zone');
  // the example's proposal in plan A
  var gs = M.groupsOf(st, pid);
  eq(gs.length, 1, 'one open proposal');
  var tl = M.tally(st, gs[0].id, M.options(st, gs[0].id).map(function (o) { return o.id; }), t.ppl);
  eq(tl.lead && tl.lead.id, M.options(st, gs[0].id)[1].id, 'the proposal vote leader');
  // fmt helpers
  eq(M.fmtDur(155), '2h 35m', 'fmtDur');
  eq(M.fmtDur(1500), '1d 1h', 'fmtDur days');
  eq(M.fmtDur(0), '0m', 'fmtDur zero');
  eq(M.fmtTime('00:05', true), '12:05 am', '12-hour midnight');
  eq(M.fmtTime('12:30', true), '12:30 pm', '12-hour noon');
  eq(M.fmtRange('2027-02-01', '2027-02-06'), '1–6 Feb 2027', 'date range');
  eq(M.fmtRange('2027-01-30', '2027-02-02'), '30 Jan – 2 Feb 2027', 'date range across months');
  eq(M.fmtKm(0.42), '420 m', 'fmtKm meters');
  eq(M.cleanUrl('example.com/a'), 'https://example.com/a', 'cleanUrl adds https');
  eq(M.cleanUrl('javascript:alert(1)'), '', 'cleanUrl rejects scripts');
  // 256 KB budget: a big state stays under the cap after compaction?
  var big = M.emptyState(), k = 0;
  var idg = function () { return 'b' + (++k).toString(36); };
  for (var i = 0; i < 10; i++) M.example(big, idg, NOW, M.addDays('2027-03-01', i * 10), 'America/New_York');
  ok(M.sizeOf(big) < M.SYNC_CAP, 'ten example trips fit the sync cap: ' + M.sizeOf(big));
})();

console.log((fails ? 'itinerary: FAILED ' + fails + ' of ' : 'itinerary: ok — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
