/* Unit tests for the Countdowns widget's pure model: day keys, zones and DST,
 * occurrences (yearly / monthly / weekly), workdays, count-up, units and
 * sentences, archive rules and home order, live lines, reminders, and the
 * synced blob's normalize / merge.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/countdowns/countdowns.test.js */
'use strict';
var assert = require('assert');
var M = require('./countdowns.js');

var checks = 0, failed = 0;
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function withTZ(tz, fn) {
  var old = process.env.TZ;
  process.env.TZ = tz;
  try { fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
}
var H = 36e5, D = 864e5;
var NOWS = 1796000000;   // a "now" in seconds for edit stamps
var CFG = { we: 'ss', u: 0 };
function card(f, id) { return M.makeCard(f, id || 'c1', 100, '2026-12-08'); }
function utc(s) { return Date.parse(s); }
function st(cards, cfg) { var s = M.emptyState(); s.cards = cards; if (cfg) s.cfg = cfg; return s; }
// Brute-force weekday count over (a, b].
function bruteWeekdays(a, b, we) {
  var n = 0;
  for (var k = M.addDays(a, 1); k <= b; k = M.addDays(k, 1)) if (we.indexOf(M.dow(k)) === -1) n++;
  return n;
}

// ---- day keys -----------------------------------------------------------------------------
test('keys: validity, arithmetic, leap years, weekdays', function () {
  ok(M.isKey('2026-12-08'));
  ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '26-10-14', '', null, 20261014, '2026-12-08x', '0999-01-01'].forEach(function (k) {
    eq(M.isKey(k), false, String(k));
  });
  ok(M.isKey('2028-02-29')); ok(M.isKey('2000-02-29')); eq(M.isKey('1900-02-29'), false); eq(M.isKey('2100-02-29'), false);
  eq(M.isLeap(2024), true); eq(M.isLeap(2100), false); eq(M.isLeap(2000), true);
  eq(M.dim(2027, 2), 28); eq(M.dim(2028, 2), 29); eq(M.dim(2026, 4), 30);
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.addDays('2028-02-28', 1), '2028-02-29');
  eq(M.addDays('2028-03-01', -1), '2028-02-29');
  eq(M.diffDays('2027-01-01', '2026-12-31'), 1);
  eq(M.diffDays('2028-03-01', '2028-02-01'), 29);
  eq(M.diffDays('2027-03-01', '2027-02-01'), 28);
  eq(M.diffDays('2026-03-09', '2026-03-07'), 2);   // across a US DST change: still 2 days
  eq(M.dow('2026-12-08'), 2);                        // Tuesday
  eq(M.dow('1970-01-01'), 4);
  eq(M.dow('1925-06-15'), 1);                        // a Monday, before 1970
  eq(M.fmtDate('2026-12-08'), 'Tue, Dec 8');
  eq(M.fmtDate('2027-01-02', true), 'Sat, Jan 2, 2027');
  eq(M.fmtDateShort('2027-01-02', true), 'Jan 2, 2027');
  eq(M.fmtTime('08:05', true), '8:05 AM'); eq(M.fmtTime('00:30', true), '12:30 AM');
  eq(M.fmtTime('12:00', true), '12:00 PM'); eq(M.fmtTime('23:59', true), '11:59 PM');
  eq(M.fmtTime('08:05', false), '08:05'); eq(M.fmtTime('8:05', false), '');
  [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111, 112, 113].forEach(function (n, i) {
    eq(M.ordinal(n), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th', '112th', '113th'][i]);
  });
});

test('ymd: calendar differences with month ends and leap days', function () {
  eq(M.ymd('2026-01-31', '2026-03-01'), { y: 0, m: 1, d: 1 });   // Jan 31 + 1 month = Feb 28
  eq(M.ymd('2026-01-15', '2026-01-15'), { y: 0, m: 0, d: 0 });
  eq(M.ymd('2024-02-29', '2025-02-28'), { y: 1, m: 0, d: 0 });   // a Feb 29 year ends on Feb 28
  eq(M.ymd('2024-02-29', '2028-02-29'), { y: 4, m: 0, d: 0 });
  eq(M.ymd('2020-05-10', '2026-12-08'), { y: 6, m: 6, d: 28 });
  eq(M.ymd('2026-12-08', '2026-12-01'), { y: 0, m: 0, d: 0 });   // backwards → zero
  eq(M.ymdWords({ y: 1, m: 0, d: 3 }), '1 year, 3 days');
  eq(M.ymdWords({ y: 0, m: 0, d: 0 }), '0 days');
  eq(M.weeksWords(37), '5 weeks, 2 days'); eq(M.weeksWords(7), '1 week'); eq(M.weeksWords(6), '6 days'); eq(M.weeksWords(0), '0 days');
  eq(M.hmWords(5 * H + 20 * 60e3 + 59e3), '5h 20m'); eq(M.hmWords(26 * H), '1d 2h 0m'); eq(M.hmWords(30e3), '0m');
  eq(M.dhms(-(D + 3723e3)), { d: 1, h: 1, m: 2, s: 3 });
});

// ---- zones ----------------------------------------------------------------------------------
test('zones: wall clock → instant, DST gaps and overlaps, odd offsets', function () {
  eq(M.validZone('Europe/Lisbon'), true); eq(M.validZone('Mars/Olympus'), false); eq(M.validZone(''), false); eq(M.validZone('<x>'), false);
  eq(M.wallToMs('2027-01-02', '08:00', 'Europe/Lisbon'), utc('2027-01-02T08:00:00Z'));
  eq(M.wallToMs('2026-07-01', '08:00', 'Europe/Lisbon'), utc('2026-07-01T07:00:00Z'));
  eq(M.wallToMs('2026-12-24', '18:30', 'Asia/Kolkata'), utc('2026-12-24T13:00:00Z'));
  eq(M.wallToMs('2026-12-24', '', 'Asia/Kathmandu'), utc('2026-12-23T18:15:00Z'));     // +5:45, all day = midnight
  // New York spring forward (Mar 8 2026, 2:00 → 3:00): 2:30 doesn't exist → 3:30 EDT
  eq(M.wallToMs('2026-03-08', '02:30', 'America/New_York'), utc('2026-03-08T07:30:00Z'));
  eq(M.wallToMs('2026-03-08', '01:59', 'America/New_York'), utc('2026-03-08T06:59:00Z'));
  eq(M.wallToMs('2026-03-08', '03:00', 'America/New_York'), utc('2026-03-08T07:00:00Z'));
  // fall back (Nov 1 2026, 2:00 → 1:00): 1:30 happens twice → the first (EDT)
  eq(M.wallToMs('2026-11-01', '01:30', 'America/New_York'), utc('2026-11-01T05:30:00Z'));
  eq(M.wallToMs('2026-11-01', '02:30', 'America/New_York'), utc('2026-11-01T07:30:00Z'));
  // Santiago springs forward at midnight: the day starts at 01:00
  eq(M.wallToMs('2026-09-06', '', 'America/Santiago'), utc('2026-09-06T04:00:00Z'));
  eq(M.dayIn('America/Santiago', utc('2026-09-06T04:00:00Z')), '2026-09-06');
  // Lord Howe: a 30-minute DST shift
  eq(M.offsetAt('Australia/Lord_Howe', utc('2026-01-15T00:00:00Z')), 660);
  eq(M.offsetAt('Australia/Lord_Howe', utc('2026-07-15T00:00:00Z')), 630);
  eq(M.dayIn('Pacific/Kiritimati', utc('2026-12-31T10:00:00Z')), '2027-01-01');      // UTC+14
  eq(M.dayIn('Pacific/Pago_Pago', utc('2027-01-01T10:00:00Z')), '2026-12-31');       // UTC−11
  eq(M.fmtOffset(330), 'GMT+5:30'); eq(M.fmtOffset(-300), 'GMT−5'); eq(M.fmtOffset(0), 'GMT');
  eq(M.zoneCity('America/Argentina/Buenos_Aires'), 'Buenos Aires'); eq(M.zoneCity('Etc/UTC'), 'UTC'); eq(M.zoneCity(''), '');
});

test('zones: floating cards follow the device clock (TZ env)', function () {
  withTZ('America/New_York', function () {
    eq(M.wallToMs('2026-03-08', '02:30', ''), utc('2026-03-08T07:30:00Z'));
    eq(M.wallToMs('2026-11-01', '01:30', ''), utc('2026-11-01T05:30:00Z'));
    eq(M.dayIn('', utc('2026-12-09T03:00:00Z')), '2026-12-08');
    eq(M.offsetAt('', utc('2026-07-01T12:00:00Z')), -240);
  });
  withTZ('Asia/Tokyo', function () {
    eq(M.dayIn('', utc('2026-12-09T03:00:00Z')), '2026-12-09');
    eq(M.wallToMs('2027-01-01', '', ''), utc('2026-12-31T15:00:00Z'));
  });
});

test('DST: d h m s is real elapsed time, day counts are calendar days', function () {
  var c = card({ t: 'Brunch', d: '2026-03-09', tm: '12:00', tz: 'America/New_York', un: 's' });
  var now = M.wallToMs('2026-03-07', '12:00', 'America/New_York');
  var s = M.status(c, now);
  eq(s.kind, 'future'); eq(s.days, 2); eq(s.ms, 47 * H);
  eq(M.display(c, s, CFG).segs.map(function (x) { return x.n + x.u; }).join(' '), '1d 23h 00m 00s');
  var c2 = card({ t: 'Brunch', d: '2026-11-02', tm: '12:00', tz: 'America/New_York', un: 's' });
  var s2 = M.status(c2, M.wallToMs('2026-10-31', '12:00', 'America/New_York'));
  eq(s2.days, 2); eq(s2.ms, 49 * H);
  // the same thing for a floating card on a device in London (Mar 29 2026)
  withTZ('Europe/London', function () {
    var c3 = card({ t: 'X', d: '2026-03-30', tm: '09:00' });
    var s3 = M.status(c3, new Date(2026, 2, 28, 9, 0).getTime());
    eq(s3.days, 2); eq(s3.ms, 47 * H);
  });
});

test('time zones: a card’s “today” is the date where it happens', function () {
  var ny = card({ t: 'New Year in Tokyo', d: '2027-01-01', tz: 'Asia/Tokyo', un: 's' });
  var now = utc('2026-12-31T15:00:00Z');            // midnight in Tokyo, 10 am in New York
  eq(M.status(ny, now).kind, 'today');
  eq(M.status(ny, now - 1000).kind, 'future');
  eq(M.status(ny, now - 1000).ms, 1000);
  withTZ('America/New_York', function () {
    var fl = card({ t: 'New Year here', d: '2027-01-01' });
    var s = M.status(fl, now);
    eq(s.kind, 'future'); eq(s.days, 1); eq(s.ms, 14 * H);
  });
  // a Lisbon trip at 08:00 Lisbon time, seen from Los Angeles
  var trip = card({ t: 'Lisbon trip', d: '2027-01-02', tm: '08:00', tz: 'Europe/Lisbon' });
  var s2 = M.status(trip, utc('2027-01-01T23:30:00Z'));   // Jan 1 15:30 in LA, Jan 1 23:30 in Lisbon
  eq(s2.kind, 'future'); eq(s2.days, 1); eq(s2.ms, 8.5 * H);
  eq(M.status(trip, utc('2027-01-02T00:30:00Z')).kind, 'today');   // still Jan 1 in LA, but Jan 2 in Lisbon
  eq(M.whenLine(trip, '2027-01-02', true, true), 'Sat, Jan 2, 2027 · 8:00 AM Lisbon');
  eq(M.whenLine(card({ d: '2027-01-02', tz: 'Europe/Lisbon' }), '2027-01-02', true), 'Sat, Jan 2 · Lisbon');
});

// ---- occurrences ---------------------------------------------------------------------------------
test('yearly: next occurrence, Feb 29, age and anniversaries', function () {
  var b = card({ t: 'Mom’s birthday', d: '1966-03-14', rep: 'y', yk: 'age' });
  eq(M.nextOcc(b, '2026-12-08'), '2027-03-14');
  eq(M.nextOcc(b, '2027-03-14'), '2027-03-14');
  eq(M.nextOcc(b, '2027-03-15'), '2028-03-14');
  eq(M.prevOcc(b, '2027-03-14'), '2026-03-14');
  var s = M.status(b, utc('2026-12-08T12:00:00Z'));
  eq(s.n, 61); eq(M.yearSuffix(b, s), 'turns 61');
  var leap = card({ t: 'Leapling', d: '2000-02-29', rep: 'y', yk: 'age' });
  eq(M.nextOcc(leap, '2026-12-08'), '2027-02-28');
  eq(M.nextOcc(leap, '2027-03-01'), '2028-02-29');
  eq(M.nextOcc(leap, '2028-02-29'), '2028-02-29');
  eq(M.nextOcc(leap, '2028-03-01'), '2029-02-28');
  eq(M.prevOcc(leap, '2029-02-28'), '2028-02-29');
  eq(M.status(leap, utc('2027-02-28T12:00:00Z')).kind, 'today');
  eq(M.status(leap, utc('2027-02-28T12:00:00Z')).n, 27);
  // a yearly date in the future: the first occurrence is the date itself; no "turns 0"
  var fut = card({ t: 'Wedding', d: '2027-06-12', rep: 'y', yk: 'anniv' });
  eq(M.nextOcc(fut, '2026-12-08'), '2027-06-12');
  eq(M.status(fut, utc('2026-12-08T12:00:00Z')).n, 0);
  eq(M.prevOcc(fut, '2027-06-12'), null);
  eq(M.status(fut, utc('2030-06-12T12:00:00Z')).n, 3);
  eq(M.yearSuffix(fut, M.status(fut, utc('2030-06-01T12:00:00Z'))), '3rd anniversary');
  var plain = card({ t: 'New Year', d: '2027-01-01', rep: 'y', yk: 'age' });
  eq(plain.yk, 'age');
  eq(M.status(plain, utc('2029-12-08T12:00:00Z')).n, 3);
  eq(card({ d: '2027-01-01', rep: 'n', yk: 'age' }).yk, '');   // a year label only on yearly cards
  // across years with Dec 31 / Jan 1
  var eve = card({ d: '2020-12-31', rep: 'y' });
  eq(M.nextOcc(eve, '2026-12-31'), '2026-12-31'); eq(M.nextOcc(eve, '2027-01-01'), '2027-12-31');
});

test('monthly: day clamped to short months, leap Februaries', function () {
  var pay = card({ t: 'Rent', d: '2026-01-31', rep: 'm' });
  eq(M.nextOcc(pay, '2026-02-01'), '2026-02-28');
  eq(M.nextOcc(pay, '2026-03-01'), '2026-03-31');
  eq(M.nextOcc(pay, '2026-04-01'), '2026-04-30');
  eq(M.nextOcc(pay, '2026-04-30'), '2026-04-30');
  eq(M.nextOcc(pay, '2026-05-01'), '2026-05-31');
  eq(M.nextOcc(pay, '2028-02-01'), '2028-02-29');
  eq(M.nextOcc(pay, '2026-12-08'), '2026-12-31');
  eq(M.nextOcc(pay, '2027-01-01'), '2027-01-31');
  eq(M.prevOcc(pay, '2026-03-31'), '2026-02-28');
  eq(M.prevOcc(pay, '2026-01-31'), null);
  eq(M.nextOcc(pay, '2025-06-01'), '2026-01-31');          // before its first date
  var fif = card({ t: 'Payday', d: '2026-01-15', rep: 'm' });
  eq(M.nextOcc(fif, '2026-12-16'), '2027-01-15');
  eq(M.nextOcc(fif, '2026-12-15'), '2026-12-15');
  eq(M.repeatLabel(fif), 'Every month on the 15th');
  eq(M.repeatLabel(pay), 'Every month on the 31st (or the last day)');
});

test('weekly: same weekday, today counts', function () {
  var fri = card({ t: 'Weekend', d: '2026-12-04', tm: '17:00', rep: 'w' });   // a Friday
  eq(M.nextOcc(fri, '2026-12-08'), '2026-12-11');
  eq(M.nextOcc(fri, '2026-12-11'), '2026-12-11');
  eq(M.nextOcc(fri, '2026-12-12'), '2026-12-18');
  eq(M.nextOcc(fri, '2026-11-01'), '2026-12-04');
  eq(M.prevOcc(fri, '2026-12-11'), '2026-12-04');
  eq(M.prevOcc(fri, '2026-12-04'), null);
  eq(M.repeatLabel(fri), 'Every Friday');
  withTZ('Europe/Berlin', function () {
    var s = M.status(fri, new Date(2026, 11, 11, 18, 0).getTime());   // Friday 18:00, after the time
    eq(s.kind, 'today'); ok(s.ms < 0);
    var s2 = M.status(fri, new Date(2026, 11, 12, 0, 1).getTime());   // Saturday → next Friday
    eq(s2.kind, 'future'); eq(s2.occ, '2026-12-18'); eq(s2.days, 6);
    // progress: from last Friday 17:00 to this Friday 17:00
    var s3 = M.status(fri, new Date(2026, 11, 8, 5, 0).getTime());
    ok(Math.abs(s3.prog - 84 / 168) < 1e-9, 'half the week gone');
  });
});

// ---- workdays -------------------------------------------------------------------------------------
test('workdays: weekdays only and workdays left, all weekend kinds', function () {
  var we = M.WEEKENDS.ss;
  eq(M.weekdaysBetween('2026-12-07', '2026-12-12', we), 4);   // (Mon, Sat] = Tue–Fri
  eq(M.workdaysLeft('2026-12-07', '2026-12-12', we), 5);      // [Mon, Sat) = Mon–Fri
  eq(M.workdaysLeft('2026-12-11', '2026-12-12', we), 1);      // Friday: today is the last one
  eq(M.workdaysLeft('2026-12-12', '2026-12-14', we), 0);      // Saturday → Monday
  eq(M.workdaysLeft('2026-12-08', '2026-12-08', we), 0);
  eq(M.weekdaysBetween('2026-12-12', '2026-12-07', we), 0);   // backwards
  eq(M.weekdaysBetween('2026-12-07', '2026-12-21', M.WEEKENDS.fs), 10);
  eq(M.weekdaysBetween('2026-12-05', '2026-12-12', M.WEEKENDS.s), 6);
  var rnd = 12345;
  function r(n) { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; }
  ['ss', 'fs', 's'].forEach(function (k) {
    for (var i = 0; i < 150; i++) {
      var a = M.addDays('2026-01-01', r(400)), b = M.addDays(a, r(60) - 5);
      eq(M.weekdaysBetween(a, b, M.WEEKENDS[k]), b > a ? bruteWeekdays(a, b, M.WEEKENDS[k]) : 0, k + ' ' + a + '→' + b);
    }
  });
  // in a card: units 'wd' and "only count weekdays"
  var trip = card({ t: 'Vacation', d: '2026-12-19', un: 'wd' });          // a Saturday
  var now = utc('2026-12-08T12:00:00Z');                                  // Tuesday
  withTZ('UTC', function () {
    var s = M.status(trip, now), dsp = M.display(trip, s, CFG);
    eq(dsp.segs[0].n, '9'); eq(dsp.label, 'workdays left');               // Tue–Fri, Mon–Fri
    eq(M.phrase(trip, s, CFG), '9 workdays until Vacation');
    trip.un = 'auto'; trip.wdo = true;
    dsp = M.display(trip, s, CFG);
    eq(dsp.segs[0].n, '8'); eq(dsp.label, 'weekdays');                    // Wed … Fri the 18th
    eq(M.phrase(trip, s, CFG), '8 weekdays until Vacation');
    eq(M.display(trip, s, { we: 'fs' }).segs[0].n, '7');                  // Fri–Sat weekend: Wed, Thu, Sun–Thu
    eq(card({ d: '2026-12-19', un: 'w', wdo: true }).wdo, false);         // weekdays only with auto / days
  });
});

// ---- count up --------------------------------------------------------------------------------------
test('count up: since, not started yet, workdays, milestones', function () {
  withTZ('UTC', function () {
    var q = card({ t: 'Quit smoking', e: '🚭', d: '2026-08-30', up: true });
    var s = M.status(q, utc('2026-12-08T12:00:00Z'));
    eq(s.kind, 'up'); eq(s.days, 100);
    eq(M.phrase(q, s, CFG), '100 days since Quit smoking');
    eq(M.milestone(q, s), '100 days');
    eq(M.milestone(q, M.status(q, utc('2026-12-09T12:00:00Z'))), '');
    eq(M.milestone(q, M.status(q, utc('2027-08-30T12:00:00Z'))), '1 year');
    eq(M.milestone(q, M.status(q, utc('2026-08-30T12:00:00Z'))), '');   // day one is not a milestone
    var soon = M.status(card({ t: 'New job', d: '2026-12-14', up: true }), utc('2026-12-08T12:00:00Z'));
    eq(soon.kind, 'soon'); eq(soon.days, 6);
    eq(M.phrase(card({ t: 'New job', d: '2026-12-14', up: true }), soon, CFG), '6 days until New job');
    var job = card({ t: 'New job', d: '2026-11-30', up: true, un: 'wd' });   // a Monday
    var sj = M.status(job, utc('2026-12-08T12:00:00Z'));                   // Tuesday a week later
    eq(M.display(job, sj, CFG).segs[0].n, '6');                            // Mon–Fri + Mon (today in progress)
    eq(M.display(job, sj, CFG).label, 'workdays');
    var jw = card({ t: 'New job', d: '2026-11-30', up: true, wdo: true });
    eq(M.display(jw, M.status(jw, utc('2026-12-08T12:00:00Z')), CFG).segs[0].n, '6');   // Tue–Fri + Mon, Tue
    var born = card({ t: 'Baby', d: '2026-12-08', tm: '04:10', up: true });
    var sb = M.status(born, utc('2026-12-08T09:40:30Z'));
    eq(sb.kind, 'up'); eq(sb.days, 0);
    eq(M.display(born, sb, CFG).segs, [{ n: '5', u: 'h' }, { n: '30', u: 'm' }]);
    eq(M.phrase(born, sb, CFG), '5h 30m since Baby');
    var up2 = card({ t: 'Moved', d: '2024-12-01', up: true, un: 'w' });
    eq(M.display(up2, M.status(up2, utc('2026-12-08T12:00:00Z')), CFG).segs, [{ n: '105', u: 'w' }, { n: '2', u: 'd' }]);
    var up3 = card({ t: 'Moved', d: '2026-12-08', tm: '06:00', up: true, un: 's' });
    var d3 = M.display(up3, M.status(up3, utc('2026-12-09T07:02:03Z')), CFG);
    eq(d3.segs.map(function (x) { return x.n + x.u; }).join(' '), '1d 01h 02m 03s'); eq(d3.label, 'so far'); eq(d3.tick, true);
  });
});

// ---- units & sentences -------------------------------------------------------------------------------
test('units: auto, days, weeks + days, d h m s, today, tomorrow, past', function () {
  withTZ('Europe/Lisbon', function () {
    var now = new Date(2026, 11, 8, 10, 0, 0).getTime();
    var c = card({ t: 'Lisbon trip', e: '🏖️', d: '2027-01-14' });
    var s = M.status(c, now);
    eq(s.days, 37);
    eq(M.display(c, s, CFG), { segs: [{ n: '37', u: '' }], label: 'days', words: '37 days', tick: false });
    eq(M.phrase(c, s, CFG), '37 days until Lisbon trip');
    c.un = 'd'; eq(M.display(c, s, CFG).words, '37 days');
    c.un = 'w';
    eq(M.display(c, s, CFG).segs, [{ n: '5', u: 'w' }, { n: '2', u: 'd' }]);
    eq(M.phrase(c, s, CFG), '5 weeks, 2 days until Lisbon trip');
    c.un = 's';
    eq(M.display(c, s, CFG).segs.map(function (x) { return x.n + x.u; }).join(' '), '36d 14h 00m 00s');
    eq(M.phrase(c, s, CFG), '36d 14h 0m until Lisbon trip');
    eq(M.phrase(c, s, CFG, { coarse: true }), '37 days until Lisbon trip');   // live lines stay day-sized
    c.un = 'auto';
    var t = card({ t: 'Dentist', d: '2026-12-09', tm: '15:00' });
    var st1 = M.status(t, now);
    eq(M.display(t, st1, CFG).label, 'day · tomorrow');
    eq(M.phrase(t, st1, CFG), '1 day until Dentist');
    var today = card({ t: 'Party', d: '2026-12-08', tm: '20:00' });
    var s2 = M.status(today, now);
    eq(s2.kind, 'today');
    eq(M.display(today, s2, CFG).segs[0].n, 'Today'); eq(M.display(today, s2, CFG).label, 'in 10h 0m');
    eq(M.phrase(today, s2, CFG), 'Party is today!');
    var s3 = M.status(today, new Date(2026, 11, 8, 22, 0).getTime());
    eq(s3.kind, 'today'); eq(M.display(today, s3, CFG).label, 'it’s on');   // after the time, still today
    eq(M.display(card({ d: '2026-12-08' }), M.status(card({ d: '2026-12-08' }), now), CFG).label, 'It’s today');
    var past = card({ t: 'Concert', d: '2026-12-05' });
    var s4 = M.status(past, now);
    eq(s4.kind, 'past'); eq(s4.days, 3);
    eq(M.display(past, s4, CFG).label, 'days ago');
    eq(M.phrase(past, s4, CFG), 'Concert was 3 days ago');
    eq(M.phrase(card({ t: 'Concert', d: '2026-12-07' }), M.status(card({ t: 'Concert', d: '2026-12-07' }), now), CFG), 'Concert was 1 day ago');
    var bday = card({ t: 'Mom’s birthday', e: '🎂', d: '1966-12-08', rep: 'y', yk: 'age' });
    eq(M.phrase(bday, M.status(bday, now), CFG), 'Mom’s birthday is today! (turns 60)');
    var bday2 = card({ t: 'Sam’s birthday', d: '1996-12-20', rep: 'y', yk: 'age' });
    eq(M.phrase(bday2, M.status(bday2, now), CFG), '12 days until Sam’s birthday (turns 30)');
    var ann = card({ t: 'Anniversary', d: '2016-12-10', rep: 'y', yk: 'anniv' });
    eq(M.phrase(ann, M.status(ann, now), CFG), '2 days until Anniversary (10th anniversary)');
    eq(M.lineBody(bday2, now, CFG, false), '12 days until Sam’s birthday (turns 30)');
    eq(M.lineBody(c, now, CFG, false), '🏖️ 37 days until Lisbon trip');
    eq(M.shareText(c, now, CFG, true), '🏖️ 37 days until Lisbon trip — Thu, Jan 14, 2027');
    var tz = card({ t: 'Launch', e: '🚀', d: '2027-01-14', tm: '09:30', tz: 'America/New_York' });
    eq(M.shareText(tz, now, CFG, true), '🚀 37 days until Launch — Thu, Jan 14, 2027 · 9:30 AM New York');
  });
});

test('progress: share of the wait since creation', function () {
  withTZ('UTC', function () {
    var c = M.makeCard({ t: 'Trip', d: '2026-12-31' }, 'p', Math.floor(utc('2026-12-01T00:00:00Z') / 1000), '2026-12-01');
    var s = M.status(c, utc('2026-12-16T00:00:00Z'));
    ok(Math.abs(s.prog - 0.5) < 1e-9);
    eq(M.status(c, utc('2026-12-31T05:00:00Z')).prog, null);   // its day: no bar
  });
});

// ---- archive rules and home order --------------------------------------------------------------------
test('archive: past one-offs only; today stays all day; home order', function () {
  withTZ('UTC', function () {
    var now = utc('2026-12-08T21:00:00Z');
    var cards = [
      card({ t: 'Gone', d: '2026-12-01' }, 'a'),
      card({ t: 'Later', d: '2027-03-01' }, 'b'),
      card({ t: 'Soon', d: '2026-12-10' }, 'c'),
      card({ t: 'Tonight', d: '2026-12-08', tm: '18:00' }, 'd'),           // passed hours ago, still today
      card({ t: 'Weekly', d: '2026-01-02', rep: 'w' }, 'e'),
      card({ t: 'Since', d: '2026-01-01', up: true }, 'f'),
      card({ t: 'Pinned later', d: '2027-05-01' }, 'g'),
      card({ t: 'Pinned gone', d: '2026-11-01' }, 'h'),
      card({ t: 'Same day b', d: '2026-12-10', tm: '09:00' }, 'i'),
      card({ t: 'Yesterday', d: '2026-12-07' }, 'j'),
      card({ t: 'Since newer', d: '2026-11-01', up: true }, 'k'),
    ];
    var s = st(cards);
    M.setPin(s, 'g', true, 5); M.setPin(s, 'h', true, 5); M.setPin(s, 'f', true, 5);
    var sec = M.sections(s, now);
    eq(sec.pinned.map(function (x) { return x.card.id; }), ['g', 'f']);
    eq(sec.upcoming.map(function (x) { return x.card.id; }), ['d', 'c', 'i', 'e', 'b']);   // same day: all day (midnight) before 09:00
    eq(sec.counting.map(function (x) { return x.card.id; }), ['k']);
    eq(sec.past.map(function (x) { return x.card.id; }), ['j', 'a', 'h']);
    eq(M.flatOrder(s, now), ['g', 'f', 'd', 'c', 'i', 'e', 'b', 'k', 'j', 'a', 'h']);
    // the next day "Tonight" is archived
    eq(M.status(cards[3], utc('2026-12-09T00:00:01Z')).kind, 'past');
  });
});

// ---- notes & reminders ------------------------------------------------------------------------------------
test('notes: today, tomorrow and count-up milestones', function () {
  withTZ('UTC', function () {
    var now = utc('2026-12-08T10:00:00Z');
    var s = st([
      card({ t: 'Mom’s birthday', e: '🎂', d: '1966-12-08', rep: 'y', yk: 'age' }, 'a'),
      card({ t: 'Dentist', d: '2026-12-09', tm: '15:00' }, 'b'),
      card({ t: 'Far', d: '2027-12-09' }, 'c'),
      card({ t: 'Quit', d: '2026-08-30', up: true }, 'd'),
      card({ t: 'Gym', d: '2026-12-08', up: true }, 'e'),
    ]);
    eq(M.notes(s, now), [
      { id: 'a', e: '🎂', when: 'today', text: 'Mom’s birthday — turns 60' },
      { id: 'd', e: '', when: 'today', text: '100 days since Quit' },
      { id: 'e', e: '', when: 'today', text: 'Gym — day one' },
      { id: 'b', e: '', when: 'tomorrow', text: 'Dentist' },
    ]);
  });
});

test('reminders: 9:00 on the day (or earlier), once, in the card’s zone', function () {
  withTZ('America/Chicago', function () {
    var bd = card({ t: 'Mom’s birthday', e: '🎂', d: '1966-12-08', rep: 'y', yk: 'age', rem: true }, 'a');
    var early = card({ t: 'Flight', d: '2026-12-08', tm: '07:30', rem: true }, 'b');
    var off = card({ t: 'Quiet', d: '2026-12-08' }, 'c');
    var s = st([bd, early, off]);
    var at = function (h, m) { return new Date(2026, 11, 8, h, m).getTime(); };
    eq(M.dueReminders(s, at(7, 0), {}, true).length, 0);
    var d1 = M.dueReminders(s, at(7, 30), {}, true);
    eq(d1.map(function (r) { return r.key; }), ['b|2026-12-08']);
    eq(d1[0].title, 'Flight is today'); eq(d1[0].body, 'Tue, Dec 8 · 7:30 AM');
    var fired = {}; fired[d1[0].key] = 1;
    eq(M.dueReminders(s, at(8, 59), fired, true).length, 0);
    var d2 = M.dueReminders(s, at(9, 0), fired, true);
    eq(d2.length, 1); eq(d2[0].title, '🎂 Mom’s birthday is today'); eq(d2[0].body, 'Tue, Dec 8 · turns 60');
    eq(M.dueReminders(s, at(23, 0), {}, true).length, 2);   // opened late on the day: still shown
    eq(M.dueReminders(s, new Date(2026, 11, 9, 9, 0).getTime(), {}, true).length, 0);   // not the day after
    eq(M.nextReminder(s, at(7, 0)), at(7, 30));
    eq(M.nextReminder(s, at(8, 0)), at(9, 0));
    eq(M.nextReminder(s, at(10, 0)), new Date(2027, 11, 8, 9, 0).getTime());   // the birthday next year
    eq(M.nextReminder(s, new Date(2026, 10, 1, 12, 0).getTime()), at(7, 30));
    // a zoned card reminds at 9:00 there
    var tk = card({ t: 'Tokyo call', d: '2026-12-10', tm: '20:00', tz: 'Asia/Tokyo', rem: true }, 'd');
    eq(M.remindAt(tk, '2026-12-10'), utc('2026-12-10T00:00:00Z'));
    var cu = card({ t: 'Start', d: '2026-12-08', up: true, rem: true }, 'e');
    eq(M.dueReminders(st([cu]), at(9, 5), {}, true)[0].title, 'Start starts today');
    eq(M.nextReminder(st([cu]), at(9, 5)), 0);
  });
});

// ---- live lines -------------------------------------------------------------------------------------------
test('live lines: insert, refresh, prefixes kept, fences and unknown ids skipped', function () {
  withTZ('UTC', function () {
    var t0 = utc('2026-12-08T10:00:00Z'), t1 = utc('2026-12-09T10:00:00Z');
    var c = card({ t: 'Lisbon trip', e: '🏖️', d: '2026-12-20' }, 'k3f9');
    var s = st([c]);
    var line = M.liveLine(c, t0, CFG);
    eq(line, '🏖️ 12 days until Lisbon trip @countdown!k3f9');
    var doc = ['# Plans', '', line, '- [ ] ' + line + ' (book hotel)', '  > ' + line, '```', line, '```', 'x @countdown!zzz y', '3. ' + line].join('\n');
    var r = M.refreshText(doc, s, t1);
    eq(r.changed, 4);
    var L = r.text.split('\n');
    eq(L[2], '🏖️ 11 days until Lisbon trip @countdown!k3f9');
    eq(L[3], '- [ ] 🏖️ 11 days until Lisbon trip @countdown!k3f9 (book hotel)');
    eq(L[4], '  > 🏖️ 11 days until Lisbon trip @countdown!k3f9');
    eq(L[6], line);                                // inside a code fence: untouched
    eq(L[8], 'x @countdown!zzz y');                // unknown card: untouched
    eq(L[9], '3. 🏖️ 11 days until Lisbon trip @countdown!k3f9');
    eq(M.refreshText(r.text, s, t1).changed, 0);   // idempotent
    eq(M.refreshText('nothing here', s, t1), { text: 'nothing here', changed: 0 });
    // user edits before the tag are replaced; the day it happens
    var r2 = M.refreshText('Trip! 99 days until whatever @countdown!k3f9', s, utc('2026-12-20T08:00:00Z'));
    eq(r2.text, '🏖️ Lisbon trip is today! @countdown!k3f9');
    // a card whose emoji looks like a list marker gets ⏳ so the prefix stays stable
    var dash = card({ t: '> Launch', e: '-', d: '2026-12-20' }, 'dash');
    var s2 = st([dash]);
    var l1 = M.liveLine(dash, t0, CFG);
    eq(l1, '⏳ 12 days until > Launch @countdown!dash');
    var l2 = M.refreshText('- ' + l1, s2, utc('2026-12-20T08:00:00Z')).text;
    eq(l2, '- ⏳ > Launch is today! @countdown!dash');
    eq(M.refreshText(l2, s2, utc('2026-12-20T09:00:00Z')).changed, 0);
    // d h m s cards write whole days in live lines
    var ss = card({ t: 'Exam', d: '2026-12-20', tm: '09:00', un: 's' }, 'ex');
    eq(M.liveLine(ss, t0, CFG), '⏳ 12 days until Exam @countdown!ex');
    ok(M.hasLines('a @countdown!ex')); eq(M.hasLines('a @countdown ex'), false);
    // titles can't smuggle a tag in
    eq(card({ t: 'x @countdown!abc', d: '2026-12-20' }).t, 'x @countdown abc');
  });
});

test('plainLine and lineChanges (the minimal edit for the open note)', function () {
  withTZ('UTC', function () {
    var t0 = utc('2026-12-08T10:00:00Z');
    eq(M.plainLine(card({ t: 'Lisbon trip', e: '🏖️', d: '2026-12-20' }), t0, CFG), '12 days until Lisbon trip');
    eq(M.plainLine(card({ t: 'Quit', e: '🌱', d: '2026-11-28', up: true }), t0, CFG), '10 days since Quit');
  });
  function apply(text, ch) {   // changes are in original coordinates, non-overlapping, ascending
    for (var i = ch.length - 1; i >= 0; i--) text = text.slice(0, ch[i].from) + ch[i].insert + text.slice(ch[i].to);
    return text;
  }
  var a = '# x\n🏖️ 12 days until Lisbon @countdown!a\nkeep\n- 🎂 Mom is today! @countdown!b\n';
  var b = '# x\n🏖️ 11 days until Lisbon @countdown!a\nkeep\n- 🎂 1 day until Mom @countdown!b\n';
  var ch = M.lineChanges(a, b);
  eq(ch.length, 2);
  eq(apply(a, ch), b);
  eq(ch[0], { from: 4 + '🏖️ 1'.length, to: 4 + '🏖️ 12'.length, insert: '1' });   // only the digit
  eq(M.lineChanges(a, a), []);
  eq(M.lineChanges('a\nb', 'a'), null);
  // emoji boundaries: a change between two astral characters never splits a pair
  var x = '🎂🎉 3', y = '🎂🎆 3', cx = M.lineChanges(x, y);
  eq(apply(x, cx), y);
  ok(cx[0].insert.length % 2 === 0 && cx[0].from % 2 === 0, 'whole surrogate pairs');
  var x2 = '😀 2 days', y2 = '😁 2 days', c2 = M.lineChanges(x2, y2);
  eq(apply(x2, c2), y2); eq(c2[0].from, 0); eq(c2[0].insert, '😁');
  // randomized: apply(a, lineChanges(a, b)) === b for same-line-count edits
  var alpha = ['a', 'b', ' ', '1', '2', '🎂', '🎉', 'é', '@'], bad = null;
  for (var k = 0; k < 400 && !bad; k++) {
    var lines = [], lines2 = [];
    for (var j = 0; j < 1 + (k % 5); j++) {
      var u = '', v;
      for (var q = 0; q < (k * 7 + j * 3) % 9; q++) u += alpha[(k * 31 + j * 17 + q * 13) % alpha.length];
      v = (k + j) % 3 ? u.slice(0, (k + j) % (u.length + 1)) + alpha[(k + j) % alpha.length] + u.slice(((k + j) % (u.length + 1)) + (k % 2)) : u;
      lines.push(u); lines2.push(v);
    }
    var A = lines.join('\n'), B = lines2.join('\n'), C = M.lineChanges(A, B);
    if (apply(A, C) !== B) bad = [A, B];
  }
  eq(bad, null, 'randomized lineChanges round trip');
});

test('insertPlan: a live line on a blank line, else after the cursor line', function () {
  eq(M.insertPlan('', 10, 10, 'L'), { from: 10, to: 10, insert: 'L', cursor: 1 });
  eq(M.insertPlan('   ', 10, 13, 'L'), { from: 10, to: 13, insert: 'L', cursor: 1 });
  eq(M.insertPlan('text', 0, 4, 'L'), { from: 4, to: 4, insert: '\nL', cursor: 2 });
});

// ---- blob: normalize / serialize / merge --------------------------------------------------------------------
test('normalize: junk in, sane cards out', function () {
  var n = M.normalize({
    cfg: { we: 'xx', u: 'nope' },
    cards: [
      { id: 'ok1', t: '  Trip  ', d: '2027-01-02', tm: '25:00', tz: 'Not/AZone', rep: 'q', un: 'zz', col: 'neon', up: 'yes', pin: 1, o: 3, u: 50 },
      { id: 'bad date', t: 'X', d: '2027-02-30' },
      null, 'str', 5,
      { t: 'No id', d: '2027-01-03', yk: 'age', rep: 'y', un: 'w', wdo: 1 },
      { id: 'ok1', t: 'Older dup', d: '2027-01-02', u: 10 },
      { id: 'gone1', t: 'Deleted', d: '2027-01-02', u: 5 },
      { id: 'back', t: 'Edited after delete', d: '2027-01-02', u: 90 },
    ],
    gone: { gone1: 20, back: 30, 'bad id!': 40 },
  }, 0);
  eq(n.cfg, { we: 'ss', u: 0 });
  eq(n.cards.map(function (c) { return c.id; }).length, 3);
  var a = M.findCard(n, 'ok1');
  eq([a.t, a.tm, a.tz, a.rep, a.un, a.col, a.up, a.pin, a.o], ['Trip', '', '', 'n', 'auto', 'teal', false, true, 3]);
  var b = n.cards.filter(function (c) { return c.t === 'No id'; })[0];
  ok(/^c[0-9a-z]+$/.test(b.id)); eq(b.yk, 'age'); eq(b.wdo, false);
  ok(M.findCard(n, 'back')); eq(M.findCard(n, 'gone1'), null);
  eq(n.gone, { gone1: 20, back: 30 });
  eq(M.normalize(null, 0), M.emptyState());
  eq(M.normalize({ cards: 'x' }, 0).cards, []);
  // round trip
  var s = st([card({ t: 'A', e: '🎂', d: '1990-05-01', tm: '07:15', tz: 'Europe/Lisbon', rep: 'y', yk: 'age', un: 'w', rem: true }, 'a')]);
  M.setPin(s, 'a', true, 7);
  eq(M.normalize(JSON.parse(JSON.stringify(M.serialize(s))), 0), s);
  ok(M.same(s, M.normalize(M.serialize(s), 0)));
  // old tombstones are pruned
  eq(M.normalize({ gone: { x: 1000 } }, 1000 + 401 * 86400).gone, {});
});

test('merge: per card and part, tombstones, ties go to remote', function () {
  var base = st([card({ t: 'Trip', d: '2027-01-02' }, 'a'), card({ t: 'Bday', d: '1990-05-01', rep: 'y' }, 'b')]);
  var A = M.normalize(M.serialize(base), 0), B = M.normalize(M.serialize(base), 0);
  // A edits the trip's title (t=200); B pins it (t=300) and edits Bday (t=250)
  M.updateCard(M.findCard(A, 'a'), { t: 'Lisbon trip' }, 200);
  M.setPin(B, 'a', true, 300);
  M.updateCard(M.findCard(B, 'b'), { e: '🎂' }, 250);
  // A adds a card, B deletes nothing yet
  A.cards.push(M.makeCard({ t: 'New', d: '2027-02-02' }, 'n', 260, '2026-12-08'));
  var m1 = M.merge(A, B), m2 = M.merge(B, A);
  ok(M.same(m1, m2), 'merge is symmetric when stamps differ');
  var ma = M.findCard(m1, 'a');
  eq([ma.t, ma.pin, ma.u, ma.pu], ['Lisbon trip', true, 200, 300]);
  eq(M.findCard(m1, 'b').e, '🎂');
  ok(M.findCard(m1, 'n'));
  // delete on B after A's edit → gone; an edit after the delete brings it back
  var B2 = M.normalize(M.serialize(m1), 0);
  M.removeCard(B2, 'a', 400);
  eq(M.findCard(M.merge(m1, B2), 'a'), null);
  var A2 = M.normalize(M.serialize(m1), 0);
  M.updateCard(M.findCard(A2, 'a'), { t: 'Back' }, 500);
  eq(M.findCard(M.merge(A2, B2), 'a').t, 'Back');
  // ties: remote wins
  var X = M.normalize(M.serialize(base), 0), Y = M.normalize(M.serialize(base), 0);
  M.updateCard(M.findCard(X, 'a'), { t: 'Local' }, 700);
  M.updateCard(M.findCard(Y, 'a'), { t: 'Remote' }, 700);
  eq(M.findCard(M.merge(X, Y), 'a').t, 'Remote');
  // settings: newest wins
  M.setCfg(X, { we: 'fs' }, 800);
  eq(M.merge(X, Y).cfg.we, 'fs'); eq(M.merge(Y, X).cfg.we, 'fs');
  // creation time: the earliest
  var p = M.findCard(X, 'a'), q = M.findCard(Y, 'a');
  p.c = 50; q.c = 70;
  eq(M.findCard(M.merge(X, Y), 'a').c, 50);
});

test('pins: order, drag result, stamps only on moved cards', function () {
  var s = st([card({ d: '2027-01-01' }, 'a'), card({ d: '2027-01-02' }, 'b'), card({ d: '2027-01-03' }, 'c')]);
  M.setPin(s, 'a', true, 10); M.setPin(s, 'b', true, 11); M.setPin(s, 'c', true, 12);
  eq(s.cards.filter(function (c) { return c.pin; }).map(function (c) { return c.id + c.o; }), ['a0', 'b1', 'c2']);
  M.setPinOrder(s, ['c', 'a', 'b'], 20);
  eq(s.cards.map(function (c) { return c.id; }), ['c', 'a', 'b']);
  eq(s.cards.map(function (c) { return c.pu; }), [20, 20, 20]);
  M.setPinOrder(s, ['c', 'b', 'a'], 30);
  eq(M.findCard(s, 'c').pu, 20); eq(M.findCard(s, 'a').pu, 30);
  eq(M.setPin(s, 'c', true, 40), false);   // already pinned
  M.setPin(s, 'c', false, 41);
  eq(M.findCard(s, 'c').pin, false); eq(M.findCard(s, 'c').pu, 41);
  M.setPin(s, 'c', true, 42);
  eq(M.findCard(s, 'c').o, 3);             // re-pinned after the others (b 1, a 2)
});

test('edits: makeCard and updateCard validate fields', function () {
  eq(M.makeCard({ t: 'x', d: 'nope' }, 'z', 1, 'bad'), null);
  var c = M.makeCard({ t: '', d: '2027-01-01', col: 'pink', tm: '7:00', un: 's', rep: 'm' }, 'z', 1, '2026-12-08');
  eq([c.t, c.col, c.tm, c.un, c.rep, c.u, c.pu, c.c], ['Countdown', 'pink', '', 's', 'm', 1, 1, 1]);
  M.updateCard(c, { tm: '07:00', tz: 'Europe/Paris', col: 'nope', d: '2027-02-30', rep: 'y', yk: 'anniv' }, 9);
  eq([c.tm, c.tz, c.col, c.d, c.rep, c.yk, c.u], ['07:00', 'Europe/Paris', 'pink', '2027-01-01', 'y', 'anniv', 9]);
  M.updateCard(c, { tz: 'Bogus/Zone', rep: 'n' }, 10);
  eq([c.tz, c.yk], ['', '']);
});

console.log((process.exitCode ? 'countdowns: FAILED — ' + failed + ' test(s) failed, ' : 'countdowns: ok — ') + checks + ' checks');
