/* Node tests for the Time Tracker model (timetracker-core.js) and the boot file's
 * running-timer check (timetracker.js): node txt/widgets/timetracker/timetracker.test.js
 * Runs in a zone with daylight saving time so midnight / DST splits are exercised. */
'use strict';
process.env.TZ = 'America/New_York';
var M = require('./timetracker-core.js');
var Boot = require('./timetracker.js');

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) {
  checks++;
  var A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) { fails++; console.error('FAIL: ' + msg + '\n   got:      ' + A + '\n   expected: ' + B); }
}
function at(k, h, m, s) { return M.atLocal(k, h, m || 0, s || 0); }
var NOW = at('2026-12-08', 15, 0);   // Tue Dec 8 2026, 3 pm

// ---------------------------------------------------------------- durations
(function () {
  var P = M.parseDuration;
  eq(P('1h30'), 5400, '1h30');
  eq(P('1h 30m'), 5400, '1h 30m');
  eq(P('1 h 30 min'), 5400, '1 h 30 min');
  eq(P('1hr30min'), 5400, '1hr30min');
  eq(P('90m'), 5400, '90m');
  eq(P('90 min'), 5400, '90 min');
  eq(P('90'), 5400, 'bare 90 = minutes');
  eq(P('8'), 8 * 3600, 'bare 8 = hours');
  eq(P('24'), 24 * 3600, 'bare 24 = hours');
  eq(P('25'), 25 * 60, 'bare 25 = minutes');
  eq(P('1.5'), 5400, '1.5 hours');
  eq(P('1,5'), 5400, '1,5 hours (comma decimal)');
  eq(P('.25'), 900, '.25 hours');
  eq(P('0.75h'), 2700, '0.75h');
  eq(P('1:30'), 5400, '1:30');
  eq(P('0:45'), 2700, '0:45');
  eq(P('1:30:15'), 5415, '1:30:15');
  eq(P('2 hours 15 minutes'), 8100, 'words');
  eq(P('45s'), 45, '45s');
  eq(P('1m30'), 90, '1m30 = 90 s');
  eq(P('  2H  '), 7200, 'case + spaces');
  eq(P(1.25), 4500, 'number = hours');
  eq(P('0'), 0, 'zero');
  eq(P(''), null, 'empty');
  eq(P('abc'), null, 'garbage');
  eq(P('1x'), null, 'bad unit');
  eq(P('30m 1h'), null, 'units out of order');
  eq(P('1h 2h'), null, 'repeated unit');
  eq(P('-1h'), null, 'negative');
  eq(P('1:75'), null, 'bad minutes');
  eq(P('5000h'), null, 'over the cap');
  eq(M.parseDurationRel('+30m'), { op: '+', secs: 1800 }, 'rel +');
  eq(M.parseDurationRel('-0:15'), { op: '-', secs: 900 }, 'rel -');
  eq(M.parseDurationRel('2h'), { op: '', secs: 7200 }, 'rel none');
  eq(M.parseDurationRel('+x'), null, 'rel bad');
  eq(M.fmtDur(5400), '1:30', 'fmt hm');
  eq(M.fmtDur(5429), '1:30', 'fmt hm rounds down');
  eq(M.fmtDur(5430), '1:31', 'fmt hm rounds half up');
  eq(M.fmtDur(5400, 'dec'), '1.50', 'fmt dec');
  eq(M.fmtDur(3725, 'hms'), '1:02:05', 'fmt hms');
  eq(M.fmtDur(-5), '0:00', 'fmt negative clamps');
  eq(M.fmtDurWords(2700), '45 min', 'words min');
  eq(M.fmtDurWords(5400), '1 h 30 min', 'words h min');
  eq(M.fmtDurWords(7200), '2 h', 'words h');
})();

// ---------------------------------------------------------------- rounding
(function () {
  var R = M.roundSecs;
  var near15 = M.normRound({ mode: 'near', step: 15 }), up15 = M.normRound({ mode: 'up', step: 15 });
  eq(R(7 * 60, near15), 0, 'nearest 15: 7 min → 0');
  eq(R(7.5 * 60, near15), 900, 'nearest 15: 7.5 min → 15 (half up)');
  eq(R(22 * 60, near15), 900, 'nearest 15: 22 → 15');
  eq(R(23 * 60, near15), 1800, 'nearest 15: 23 → 30');
  eq(R(1, up15), 900, 'up 15: 1 s → 15 min');
  eq(R(900, up15), 900, 'up 15: exact stays');
  eq(R(901, up15), 1800, 'up 15: just over');
  eq(R(0, up15), 0, 'up: zero stays zero');
  eq(R(7 * 60, M.normRound({ mode: 'up', step: 6 })), 720, 'up 6: 7 → 12');
  eq(R(14 * 60, M.normRound({ mode: 'near', step: 5 })), 900, 'nearest 5: 14 → 15');
  eq(R(12 * 60, M.normRound({ mode: 'near', step: 10 })), 600, 'nearest 10: 12 → 10');
  eq(R(44 * 60, M.normRound({ mode: 'near', step: 30 })), 2700 - 900, 'nearest 30: 44 → 30');
  eq(R(46 * 60, M.normRound({ mode: 'near', step: 30 })), 3600, 'nearest 30: 46 → 60');
  eq(R(1234, M.normRound({ mode: 'none' })), 1234, 'none');
  eq(M.normRound({ mode: 'up', step: 7 }).step, 15, 'bad step falls back to 15');
  eq(M.normRound({ mode: 'weird' }).mode, 'none', 'bad mode → none');
  eq(M.roundLabel({ mode: 'up', step: 6 }), 'Up to 6 min', 'label');
})();

// ---------------------------------------------------------------- day keys & midnight splits
(function () {
  eq(M.dayKey(at('2026-12-08', 23, 59, 59)), '2026-12-08', 'dayKey late');
  eq(M.dayKey(at('2026-12-09', 0, 0)), '2026-12-09', 'dayKey midnight');
  eq(M.addDays('2026-12-31', 1), '2027-01-01', 'addDays over year');
  eq(M.weekStart('2026-12-08', 1), '2026-12-07', 'week starts Monday');
  eq(M.weekStart('2026-12-08', 0), '2026-12-06', 'week starts Sunday');
  eq(M.weekStart('2026-12-06', 1), '2026-11-30', 'Sunday → previous Monday');
  var s = at('2026-12-07', 22, 0), e = at('2026-12-08', 2, 30);
  var ps = M.splitDays(s, e);
  eq(ps.map(function (p) { return [p.k, p.e - p.s]; }), [['2026-12-07', 7200], ['2026-12-08', 9000]], 'split at midnight');
  eq(M.splitDays(s, s), [], 'empty span');
  var multi = M.splitDays(at('2026-12-01', 12, 0), at('2026-12-04', 6, 0));
  eq(multi.map(function (p) { return p.k; }), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'], 'multi-day split');
  eq(multi[1].e - multi[1].s, 86400, 'a full day');
  // DST: Nov 1 2026 is 25 hours long in New York, Mar 8 2026 is 23
  var fall = M.splitDays(at('2026-10-31', 23, 0), at('2026-11-02', 1, 0));
  eq(fall.map(function (p) { return [p.k, p.e - p.s]; }), [['2026-10-31', 3600], ['2026-11-01', 25 * 3600], ['2026-11-02', 3600]], 'fall back day is 25 h');
  var spring = M.splitDays(at('2026-03-07', 23, 0), at('2026-03-09', 1, 0));
  eq(spring.map(function (p) { return [p.k, p.e - p.s]; }), [['2026-03-07', 3600], ['2026-03-08', 23 * 3600], ['2026-03-09', 3600]], 'spring forward day is 23 h');
  eq(M.fmtRange('2026-12-07', '2026-12-13'), 'Dec 7–13, 2026', 'range same month');
  eq(M.fmtRange('2026-11-30', '2026-12-06'), 'Nov 30 – Dec 6, 2026', 'range two months');
  eq(M.fmtClock(at('2026-12-08', 9, 5), false), '09:05', 'clock 24h');
  eq(M.fmtClock(at('2026-12-08', 21, 5), true), '9:05 pm', 'clock 12h');
})();

// ---------------------------------------------------------------- fixture
function fixture() {
  var st = M.emptyState(), t = NOW - 1000;
  M.setCfg(st, { rate: 50, cur: '$' }, t);
  var acme = M.addClient(st, { n: 'Acme Co', rate: 100 }, t, 'cAcme');
  var nadir = M.addClient(st, { n: 'Nadir Labs', bill: false }, t, 'cNadir');
  var web = M.addProject(st, { n: 'Website', c: acme.id, col: 'blue' }, t, 'pWeb');
  var app = M.addProject(st, { n: 'App', c: acme.id, col: 'green', rate: 120 }, t, 'pApp');
  var res = M.addProject(st, { n: 'Research', c: nadir.id, col: 'purple' }, t, 'pRes');
  var own = M.addProject(st, { n: 'Admin', col: 'amber', bill: false }, t, 'pAdm');
  var design = M.addTask(st, { p: app.id, n: 'Design', rate: 150 }, t, 'kDes');
  var build = M.addTask(st, { p: app.id, n: 'Build' }, t, 'kBld');
  return { st: st, acme: acme, nadir: nadir, web: web, app: app, res: res, adm: own, design: design, build: build };
}
function add(st, p, k, s, e, d, g, b) {
  var f = { s: s, e: e, p: p || '', k: k || '', d: d || '', g: g || [] };
  if (b != null) f.b = b;
  return M.addEntry(st, f, NOW - 500);
}

// ---------------------------------------------------------------- rates & billable overrides
(function () {
  var F = fixture(), st = F.st;
  var e1 = add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0));
  var e2 = add(st, 'pApp', '', at('2026-12-07', 10, 0), at('2026-12-07', 11, 0));
  var e3 = add(st, 'pApp', 'kDes', at('2026-12-07', 11, 0), at('2026-12-07', 12, 0));
  var e4 = add(st, 'pApp', 'kBld', at('2026-12-07', 13, 0), at('2026-12-07', 14, 0));
  var e5 = add(st, 'pRes', '', at('2026-12-07', 14, 0), at('2026-12-07', 15, 0));
  var e6 = add(st, 'pAdm', '', at('2026-12-07', 15, 0), at('2026-12-07', 16, 0));
  var e7 = add(st, '', '', at('2026-12-07', 16, 0), at('2026-12-07', 16, 30), 'misc');
  var e8 = add(st, 'pWeb', '', at('2026-12-07', 17, 0), at('2026-12-07', 18, 0), 'goodwill', [], false);
  eq(M.effRate(st, e1), 100, 'client rate');
  eq(M.effRate(st, e2), 120, 'project overrides client');
  eq(M.effRate(st, e3), 150, 'task overrides project');
  eq(M.effRate(st, e4), 120, 'task without rate inherits project');
  eq(M.effRate(st, e5), 50, 'default rate');
  eq(M.effBill(st, e1), true, 'billable by default');
  eq(M.effBill(st, e5), false, 'client non-billable');
  eq(M.effBill(st, e6), false, 'project non-billable');
  eq(M.effBill(st, e7), false, 'no project → non-billable');
  eq(M.effBill(st, e8), false, 'entry override');
  M.updateProject(st, 'pRes', { bill: true }, NOW);
  eq(M.effBill(st, e5), true, 'project billable overrides client non-billable');
  var rep = M.report(st, { from: '2026-12-07', to: '2026-12-07' }, NOW);
  // billable: web 1h×100 + app 1h×120 + design 1h×150 + build 1h×120 + research 1h×50 = 540
  eq(rep.amount, 540, 'earnings with overrides');
  eq(rep.total, 7.5 * 3600, 'total hours');
  eq(rep.bill, 5 * 3600, 'billable hours');
  eq(rep.nonBill, 2.5 * 3600, 'non-billable hours');
  var byP = {}; rep.projects.forEach(function (x) { byP[x.p] = x; });
  eq(byP.pApp.amount, 390, 'project amount sums its tasks');
  eq(byP.pWeb.secs, 7200, 'project secs includes non-billable entry');
  eq(byP.pWeb.bill, 3600, 'project billable secs');
  eq(rep.clients.filter(function (c) { return c.c === 'cAcme'; })[0].amount, 490, 'client amount');
  var inv = M.invoice(st, rep);
  var acme = inv.filter(function (c) { return c.c === 'cAcme'; })[0];
  eq(acme.lines.map(function (l) { return [l.label, l.secs, l.rate, l.amount]; }),
    [['App', 3600, 120, 120], ['App · Build', 3600, 120, 120], ['App · Design', 3600, 150, 150], ['Website', 3600, 100, 100]], 'invoice lines');
  eq(acme.amount, 490, 'invoice client total');
  eq(acme.nonBill, 3600, 'invoice notes non-billable time');
  var md = M.mdInvoice(st, rep, inv);
  ok(md.indexOf('**Acme Co**') !== -1 && md.indexOf('| App · Design | 1.00 | $150.00 | $150.00 |') !== -1, 'invoice markdown rows');
  ok(md.indexOf('| **Total** | **4.00** |  | **$490.00** |') !== -1, 'invoice markdown total');
})();

// ---------------------------------------------------------------- report aggregation, rounding, filters, trend
(function () {
  var F = fixture(), st = F.st;
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 9, 7), 'a', ['call']);         // 7 min
  add(st, 'pWeb', '', at('2026-12-07', 9, 10), at('2026-12-07', 9, 32), 'b', ['dev']);         // 22 min
  add(st, 'pApp', 'kBld', at('2026-12-08', 22, 0), at('2026-12-09', 1, 0), 'late', ['dev']);   // crosses midnight
  add(st, 'pRes', '', at('2026-12-09', 10, 0), at('2026-12-09', 11, 0));
  add(st, 'pWeb', '', at('2026-11-30', 9, 0), at('2026-11-30', 11, 0));                        // previous week
  var base = { from: '2026-12-07', to: '2026-12-13' };
  var rep = M.report(st, base, NOW + 86400 * 3);
  eq(rep.total, 7 * 60 + 22 * 60 + 3 * 3600 + 3600, 'week total');
  eq(rep.days['2026-12-08'].total, 7200, 'midnight piece on the 8th');
  eq(rep.days['2026-12-09'].total, 3600 + 3600, 'midnight piece + research on the 9th');
  eq(rep.days['2026-12-09'].parts, { pApp: 3600, pRes: 3600 }, 'stacked parts by project');
  var sumDays = 0; Object.keys(rep.days).forEach(function (k) { sumDays += rep.days[k].total; });
  eq(sumDays, rep.total, 'days add up to the total');
  eq(rep.n, 4, 'entry count');
  eq(rep.tags.map(function (t) { return [t.tag, t.secs]; }), [['dev', 22 * 60 + 3 * 3600], ['', 3600], ['call', 420]], 'by tag');
  eq(rep.prev.total, 7200, 'previous period total');
  ok(Math.abs(rep.delta.total - (rep.total - 7200) / 7200) < 1e-9, 'trend vs previous period');
  // a week in progress compares with the same days of the week before
  add(st, 'pWeb', '', at('2026-12-03', 9, 0), at('2026-12-03', 10, 0));                        // Thu of last week
  var mid = M.report(st, Object.assign({ asOf: '2026-12-08' }, base), NOW);
  eq([mid.prev.from, mid.prev.to, mid.prev.part], ['2026-11-30', '2026-12-01', true], 'to-date comparison range');
  eq(mid.prev.total, 7200, 'to-date comparison leaves out the rest of last week');
  eq(M.report(st, base, NOW).prev.total, 7200 + 3600, 'whole previous week without asOf');
  var mon = M.report(st, { from: '2026-12-01', to: '2026-12-31' }, NOW);
  eq([mon.prev.from, mon.prev.to], ['2026-11-01', '2026-11-30'], 'a calendar month compares with the previous month');
  var monTD = M.report(st, { from: '2026-12-01', to: '2026-12-31', asOf: '2026-12-08' }, NOW);
  eq([monTD.prev.from, monTD.prev.to], ['2026-11-01', '2026-11-08'], 'month to date vs the same days of last month');
  eq(M.report(st, { from: '2026-01-01', to: '2026-12-31' }, NOW).prev.from, '2025-01-01', 'a year compares with the previous year');
  // rounding per entry piece: 7→15, 22→30, 2h→2h, 1h→1h, 1h→1h (up to 15)
  var up = M.report(st, Object.assign({ round: { mode: 'up', step: 15 } }, base), NOW + 86400 * 3);
  eq(up.total, 900 + 1800 + 7200 + 3600 + 3600, 'rounded up per entry');
  eq(up.raw, rep.total, 'raw total unchanged by rounding');
  var sumUp = 0; Object.keys(up.days).forEach(function (k) { sumUp += up.days[k].total; });
  eq(sumUp, up.total, 'rounded days add up');
  // rounding totals: Website 29 min → 30 (nearest 15)
  var tot = M.report(st, Object.assign({ round: { mode: 'near', step: 15, scope: 'total' } }, base), NOW + 86400 * 3);
  var web = tot.projects.filter(function (x) { return x.p === 'pWeb'; })[0];
  eq(web.secs, 1800, 'line total rounded');
  eq(web.raw, 29 * 60, 'line raw kept');
  // filters
  eq(M.report(st, Object.assign({ pr: ['pRes'] }, base), NOW).total, 3600, 'project filter');
  eq(M.report(st, Object.assign({ cl: ['cAcme'] }, base), NOW + 86400 * 3).total, 29 * 60 + 3 * 3600, 'client filter');
  eq(M.report(st, Object.assign({ tg: ['CALL'] }, base), NOW).total, 420, 'tag filter (case-insensitive)');
  eq(M.report(st, Object.assign({ bill: 'nb' }, base), NOW + 86400 * 3).total, 3600, 'non-billable filter (Nadir)');
  eq(M.report(st, Object.assign({ q: 'late' }, base), NOW + 86400 * 3).total, 3 * 3600, 'search filter');
  // a range that clips an entry
  eq(M.report(st, { from: '2026-12-08', to: '2026-12-08' }, NOW).total, 7200, 'clipped to the range');
  // running entry counts up to now
  M.startTimer(st, { p: 'pWeb' }, NOW - 600, 'dev1');
  eq(M.report(st, { from: '2026-12-08', to: '2026-12-08', prev: false }, NOW).total, 7200 + 600, 'running entry counts to now');
  // buckets
  var b = M.buckets(rep, 1);
  eq(b.length, 7, 'seven day buckets');
  eq(b[1].total, 7200, 'bucket total');
  var long = M.report(st, { from: '2026-01-01', to: '2026-12-31', prev: false }, NOW);
  var lb = M.buckets(long, 1);
  eq(lb[0].unit, 'month', 'a year buckets by month');
  eq(lb.length, 12, 'twelve months');
  var md = M.mdReport(st, rep);
  ok(md.indexOf('| Project | Client | Hours | Billable | Amount |') !== -1, 'markdown report header');
  ok(md.indexOf('| ---: |') !== -1, 'numbers right-aligned');
  ok(/\| \*\*Total\*\* \|  \| \*\*4:29\*\* \|/.test(md), 'markdown report total');
})();

// ---------------------------------------------------------------- overlaps
(function () {
  var F = fixture(), st = F.st;
  var a = add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0));
  var b = add(st, 'pWeb', '', at('2026-12-07', 9, 30), at('2026-12-07', 9, 45));
  var c = add(st, 'pApp', '', at('2026-12-07', 9, 40), at('2026-12-07', 11, 0));
  var d = add(st, 'pApp', '', at('2026-12-07', 11, 0), at('2026-12-07', 12, 0));   // touches c, no overlap
  var o = M.overlaps(st.entries, NOW);
  eq(o[a.id].sort(), [b.id, c.id].sort(), 'a overlaps b and c');
  eq(o[b.id].sort(), [a.id, c.id].sort(), 'b overlaps a and c');
  ok(!o[d.id], 'touching is not overlapping');
  var r = M.startTimer(st, { p: 'pWeb' }, at('2026-12-07', 11, 30), 'x');
  var o2 = M.overlaps(st.entries, at('2026-12-07', 11, 50));
  eq(o2[r.id], [d.id], 'running entry overlaps up to now');
})();

// ---------------------------------------------------------------- timer: start, quick switch, stop, adjust
(function () {
  var F = fixture(), st = F.st;
  var a = M.startTimer(st, { p: 'pWeb', d: 'Homepage' }, NOW - 3600, 'dev1');
  eq(M.running(st).id, a.id, 'running');
  eq(a.dv, 'dev1', 'started on dev1');
  var b = M.startTimer(st, { p: 'pApp', k: 'kDes', d: 'Icons' }, NOW, 'dev1');
  eq(a.e, NOW, 'quick switch stops the current one now');
  eq(a.dv, '', 'stopped entries forget the device');
  eq(M.running(st).id, b.id, 'new one runs');
  eq(b.k, 'kDes', 'task kept');
  var c = M.startTimer(st, { p: 'pRes', s: NOW - 600 }, NOW + 60, 'dev1');
  eq(b.e, NOW - 600 > b.s ? NOW - 600 : b.s, 'switching "10 min ago" stops the current one at that time');
  ok(!M.findEntry(st, b.id) || b.e > b.s, 'a zero-length switched entry is dropped');
  eq(c.s, NOW - 600, 'started in the past');
  M.updateEntry(st, c.id, { s: NOW - 1200 }, NOW + 60);
  eq(c.s, NOW - 1200, 'adjust a running start');
  M.updateEntry(st, c.id, { s: NOW + 9999 }, NOW + 60);
  eq(c.s, NOW + 60, 'a running start can’t be in the future');
  var stopped = M.stopTimer(st, NOW + 120);
  eq(stopped.e, NOW + 120, 'stop');
  ok(!M.running(st), 'nothing running');
  eq(M.stopTimer(st, NOW), null, 'stop with nothing running');
  var r = M.restart(st, a.id, NOW + 200, 'dev2');
  eq([r.p, r.d, r.e], ['pWeb', 'Homepage', 0], 'restart from a recent entry');
  var rec = M.recent(st, 5).map(function (x) { return x.d; });
  eq(rec[0], 'Homepage', 'recent newest first');
  eq(rec.filter(function (d) { return d === 'Homepage'; }).length, 1, 'recent is distinct');
})();

// ---------------------------------------------------------------- split, merge, duplicate
(function () {
  var F = fixture(), st = F.st;
  var a = add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 11, 0), 'work', ['x']);
  var parts = M.splitEntry(st, a.id, at('2026-12-07', 10, 15), NOW);
  eq([parts[0].s, parts[0].e, parts[1].s, parts[1].e], [at('2026-12-07', 9, 0), at('2026-12-07', 10, 15), at('2026-12-07', 10, 15), at('2026-12-07', 11, 0)], 'split times');
  eq([parts[1].p, parts[1].d, parts[1].g], ['pWeb', 'work', ['x']], 'split copies fields');
  eq(M.splitEntry(st, a.id, at('2026-12-07', 9, 0), NOW), null, 'split at the start is refused');
  var c = add(st, 'pWeb', '', at('2026-12-07', 13, 0), at('2026-12-07', 13, 30), '', ['y']);
  var m = M.mergeEntries(st, [parts[1].id, parts[0].id, c.id], NOW);
  eq(m.id, parts[0].id, 'merge keeps the earliest');
  eq(m.e - m.s, 2.5 * 3600, 'merge sums covered time without the gap');
  eq(m.g, ['x', 'y'], 'merge unions tags');
  eq(st.entries.length, 1, 'merged entries removed');
  ok(st.gone[c.id] > 0, 'merged-away entries leave tombstones');
  var o1 = add(st, 'pApp', '', at('2026-12-08', 9, 0), at('2026-12-08', 10, 0));
  var o2 = add(st, 'pApp', '', at('2026-12-08', 9, 30), at('2026-12-08', 10, 30), 'second');
  var m2 = M.mergeEntries(st, [o1.id, o2.id], NOW);
  eq(m2.e - m2.s, 1.5 * 3600, 'overlapping time counted once');
  eq(m2.d, 'second', 'first non-empty description');
  var r = M.startTimer(st, { p: 'pApp' }, NOW, 'd');
  eq(M.mergeEntries(st, [m2.id, r.id], NOW), null, 'a running entry can’t be merged');
  var dup = M.duplicateEntry(st, m2.id, NOW);
  eq([dup.s, dup.e - dup.s, dup.p], [m2.e, m2.e - m2.s, 'pApp'], 'duplicate goes right after');
  eq(M.duplicateEntry(st, r.id, NOW), null, 'running entries aren’t duplicated');
  // undo: snapshot, delete, restore — the restored copy outlives its tombstone in a merge
  var snap = M.snapshot(st, [dup.id, m2.id]);
  var other = M.clone(st, NOW);
  M.removeEntry(st, dup.id, NOW + 5);
  M.updateEntry(st, m2.id, { d: 'changed' }, NOW + 5);
  M.restoreEntries(st, snap, NOW + 5);
  eq([M.findEntry(st, dup.id).s, M.findEntry(st, m2.id).d], [dup.s, 'second'], 'undo restores deleted and edited entries');
  var gone = M.clone(other, NOW); M.removeEntry(gone, dup.id, NOW + 5);
  ok(!!M.findEntry(M.merge(gone, st, NOW + 6), dup.id), 'restored entry survives a merge with the deletion');
  // split a running entry: the second part keeps running
  var sp = M.splitEntry(st, r.id, NOW + 600, NOW + 1200);
  eq([sp[0].e, sp[1].e, sp[1].dv], [NOW + 600, 0, 'd'], 'split running');
})();

// ---------------------------------------------------------------- idle: keep / discard / split / stop
(function () {
  function setup() {
    var F = fixture();
    var r = M.startTimer(F.st, { p: 'pWeb', d: 'Coding', g: ['dev'] }, NOW - 7200, 'dev1');
    return { st: F.st, r: r };
  }
  var idleFrom = NOW - 3600, back = NOW - 600;
  var A = setup();
  var k = M.resolveIdle(A.st, 'keep', idleFrom, back, NOW);
  eq([k.changed, A.r.e], [false, 0], 'keep changes nothing');
  var B = setup();
  var d = M.resolveIdle(B.st, 'discard', idleFrom, back, NOW);
  eq([B.r.e, d.run.s, d.run.e, d.run.p, d.run.d, d.run.dv], [idleFrom, back, 0, 'pWeb', 'Coding', 'dev1'], 'discard: stop at idle start, continue from return');
  eq(M.report(B.st, { from: '2026-12-08', to: '2026-12-08', prev: false }, NOW).total, 3600 + 600, 'discarded time is gone');
  var C = setup();
  var s = M.resolveIdle(C.st, 'split', idleFrom, back, NOW);
  eq([C.r.e, s.idle.s, s.idle.e, s.idle.p, s.run.s], [idleFrom, idleFrom, back, '', back], 'split: idle span becomes its own entry');
  eq(s.idle.d, 'Away from the computer', 'idle entry description');
  eq(M.report(C.st, { from: '2026-12-08', to: '2026-12-08', prev: false }, NOW).total, 7200, 'split keeps the time');
  var C2 = setup();
  var s2 = M.resolveIdle(C2.st, 'split', idleFrom, back, NOW, { p: 'pAdm', d: 'Meeting' });
  eq([s2.idle.p, s2.idle.d], ['pAdm', 'Meeting'], 'split to a chosen project');
  var D = setup();
  var st2 = M.resolveIdle(D.st, 'stop', idleFrom, back, NOW);
  eq([D.r.e, st2.run, !!M.running(D.st)], [idleFrom, null, false], 'stop at idle start');
  var E = setup();
  var e2 = M.resolveIdle(E.st, 'discard', NOW - 9999, back, NOW);
  eq([e2.run.id, e2.run.s], [E.r.id, back], 'idle since before the start: the timer just restarts at the return');
  eq(M.resolveIdle(M.emptyState(), 'discard', 1, 2, NOW), null, 'nothing running');
})();

// ---------------------------------------------------------------- weekly grid math
(function () {
  var F = fixture(), st = F.st;
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 30));
  add(st, 'pWeb', '', at('2026-12-09', 13, 0), at('2026-12-09', 14, 0));
  add(st, 'pApp', 'kDes', at('2026-12-07', 11, 0), at('2026-12-07', 12, 0));
  add(st, 'pApp', 'kDes', at('2026-12-10', 23, 0), at('2026-12-11', 1, 0));   // crosses midnight
  add(st, 'pRes', '', at('2026-12-06', 10, 0), at('2026-12-06', 11, 0));      // the Sunday before
  var g = M.weekGrid(st, '2026-12-07', NOW);
  eq(g.days[0], '2026-12-07', 'grid days');
  eq(g.rows.map(function (r) { return r.key; }), ['pApp|kDes', 'pWeb|'], 'rows sorted by project, outside rows excluded');
  eq(g.rows[0].cells, [3600, 0, 0, 3600, 3600, 0, 0], 'midnight split in cells');
  eq(g.rows[1].cells, [5400, 0, 3600, 0, 0, 0, 0], 'row cells');
  eq(g.cols, [9000, 0, 3600, 3600, 3600, 0, 0], 'column totals');
  eq(g.total, 5 * 3600 + 1800, 'grand total');
  eq(M.weekGrid(st, '2026-12-07', NOW, { pr: ['pWeb'] }).total, 9000, 'filtered grid');
  // increase: extends the row's last entry when it is the day's last one
  var r1 = M.setCell(st, 'pWeb', '', '2026-12-09', 2 * 3600, NOW);
  eq(r1, { total: 7200, changed: true }, 'set cell up');
  var wk = M.weekGrid(st, '2026-12-07', NOW);
  eq(wk.rows[1].cells[2], 7200, 'cell now 2:00');
  eq(st.entries.filter(function (e) { return M.dayKey(e.s) === '2026-12-09'; }).length, 1, 'extended, no new entry');
  // increase where something follows: a new entry after the day's last entry
  var r2 = M.setCell(st, 'pWeb', '', '2026-12-07', 2 * 3600, NOW);
  eq(r2.total, 7200, 'Monday web to 2:00');
  var mon = st.entries.filter(function (e) { return e.p === 'pWeb' && M.dayKey(e.s) === '2026-12-07'; });
  eq(mon.length, 2, 'a new entry when extending would overlap');
  eq(mon[1].s, at('2026-12-07', 12, 0), 'placed after the day’s last entry');
  eq(M.overlaps(st.entries, NOW), {}, 'grid edits make no overlaps');
  // a new row on an empty day starts at 9:00
  M.setCell(st, 'pRes', '', '2026-12-12', 1800, NOW);
  var sat = st.entries.filter(function (e) { return e.p === 'pRes' && M.dayKey(e.s) === '2026-12-12'; })[0];
  eq([sat.s, sat.e - sat.s], [at('2026-12-12', 9, 0), 1800], 'new row from 9:00');
  // decrease trims the latest first, deletes when emptied
  var r3 = M.setCell(st, 'pWeb', '', '2026-12-07', 3600, NOW);
  eq(r3, { total: 3600, changed: true }, 'set cell down');
  var mon2 = st.entries.filter(function (e) { return e.p === 'pWeb' && M.dayKey(e.s) === '2026-12-07'; });
  eq(mon2.map(function (e) { return e.e - e.s; }), [3600], 'latest removed, earlier trimmed');
  // cross-midnight entry: Friday's 1 h piece can be trimmed from its end
  var r4 = M.setCell(st, 'pApp', 'kDes', '2026-12-11', 1800, NOW);
  eq(r4.total, 1800, 'trim the carried-in piece');
  eq(M.weekGrid(st, '2026-12-07', NOW).rows[0].cells.slice(3, 5), [3600, 1800], 'Thursday piece untouched');
  // to zero
  M.setCell(st, 'pRes', '', '2026-12-12', 0, NOW);
  eq(st.entries.filter(function (e) { return e.p === 'pRes' && M.dayKey(e.s) === '2026-12-12'; }).length, 0, 'zero deletes');
  // a running entry is never trimmed
  M.startTimer(st, { p: 'pAdm' }, NOW - 3600, 'd');
  var r5 = M.setCell(st, 'pAdm', '', '2026-12-08', 600, NOW);
  eq(r5.total, 3600, 'running time stays (clamped)');
  eq(M.setCell(st, 'pAdm', '', '2026-12-08', 3600, NOW).changed, false, 'no-op');
  var md = M.mdSheet(st, M.weekGrid(st, '2026-12-07', NOW));
  ok(md.indexOf('| Project | Mon 12/7 | Tue 12/8 |') !== -1, 'timesheet markdown header');
  ok(md.indexOf('| App · Design | 1:00 | – | – | 1:00 | 0:30 | – | – | 2:30 |') !== -1, 'timesheet markdown row');
})();

// ---------------------------------------------------------------- the boot file's running check
(function () {
  var F = fixture(), st = F.st;
  ok(!Boot.isRunning(null) && !Boot.isRunning({}) && !Boot.isRunning({ en: 'x' }), 'no data: nothing running');
  ok(!Boot.isRunning(M.serialize(st)), 'empty state: nothing running');
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0), 'done');
  ok(!Boot.isRunning(JSON.parse(JSON.stringify(M.serialize(st)))), 'stopped entries only');
  M.startTimer(st, { p: 'pApp', d: 'run' }, NOW - 60, 'devx');
  ok(Boot.isRunning(JSON.parse(JSON.stringify(M.serialize(st)))), 'a running timer in the synced blob');
  M.stopTimer(st, NOW);
  ok(!Boot.isRunning(JSON.parse(JSON.stringify(M.serialize(st)))), 'stopped again');
  M.startTimer(st, {}, NOW - 30, 'devx');
  ok(Boot.isRunning(M.serialize(st)), 'a bare running timer (no project or description)');
  eq(Boot.RUN_KEY, 'cade-timetracker-run', 'boot flag key');
})();

// ---------------------------------------------------------------- serialization & normalize
(function () {
  var F = fixture(), st = F.st;
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0), 'one, two', ['a', 'b'], false);
  M.startTimer(st, { p: 'pApp', k: 'kBld', d: 'run' }, NOW - 60, 'devx');
  var ser = M.serialize(st);
  var back = M.normalize(JSON.parse(JSON.stringify(ser)), NOW);
  ok(M.same(st, back), 'serialize → normalize round trip');
  var en = ser.en.filter(function (a) { return a[6] === 'one, two'; })[0];
  eq(en.length, 9, 'trailing defaults dropped');
  eq(en[8], 2, 'non-billable stored as 2');
  var run = ser.en.filter(function (a) { return a[2] === -1; })[0];
  eq(run[9], 'devx', 'running entry keeps its device');
  var minimal = M.serialize((function () { var s = M.emptyState(); add(s, '', '', at('2026-12-07', 9, 0), at('2026-12-07', 9, 30)); return s; })()).en[0];
  eq(minimal.length, 4, 'a bare entry is 4 values');
  // garbage in
  var g = M.normalize({ cfg: { wk: 'x', cur: { a: 1 }, rate: -5, fmt: 'zz' }, cl: [null, ['bad id!', 'x'], ['c1', '  Name\n ', 'oops', 7]],
    pr: [['p1', 'c1', '', 'chartreuse'], 'junk'], tk: [['k1', 'nope', 'T']], en: [['e1', 'x', 10], ['e2', 1700000000, 99999999], ['e3', 1700000000, 60, 5, 'p1', '', 'ok', 'a,,b', 9]],
    gone: { 'e9': 'z', 'zz': 1700000000 } }, NOW);
  eq(g.cfg, { wk: 1, cur: '$', rate: 0, bill: 1, fmt: 'hm', u: 0 }, 'cfg defaults');
  eq(g.clients.map(function (c) { return [c.id, c.n, c.rate, c.bill]; }), [['c1', 'Name', null, null]], 'clients sanitized');
  eq(g.projects.map(function (p) { return [p.n, p.col]; }), [['Project', 'blue']], 'projects sanitized');
  eq(g.entries.map(function (e) { return [e.id, e.g, e.b]; }), [['e3', ['a', 'b'], null]], 'entries sanitized');
  eq(M.normalize(null, NOW).entries, [], 'null → empty');
  eq(M.cleanTags('#urgent, Urgent; client-x,' + 'a'.repeat(40)), ['urgent', 'client-x', 'a'.repeat(24)], 'tags cleaned and deduped');
  // checkRange
  eq(M.checkRange(st, 100, 50), 'range', 'end before start');
  eq(M.checkRange(st, 100, 100 + 1000 * 3600), 'long', 'too long');
  eq(M.addEntry(st, { s: 100, e: 100 }, NOW), null, 'zero-length manual entry refused');
})();

// ---------------------------------------------------------------- merge
(function () {
  var F = fixture(), base = F.st;
  var e1 = add(base, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0), 'base');
  var A = M.clone(base, NOW), B = M.clone(base, NOW);
  // A edits e1 later than B; B adds an entry; A deletes Research; B renames Website earlier than A's edit to it
  M.updateEntry(B, e1.id, { d: 'from B' }, NOW + 10);
  M.updateEntry(A, e1.id, { d: 'from A' }, NOW + 20);
  var eb = add(B, 'pRes', '', at('2026-12-08', 9, 0), at('2026-12-08', 10, 0), 'B only');
  M.removeProject(A, 'pRes', NOW + 30);
  M.updateProject(B, 'pWeb', { n: 'Web site' }, NOW + 5);
  M.updateProject(A, 'pWeb', { col: 'pink' }, NOW + 6);
  var AB = M.merge(A, B, NOW + 40), BA = M.merge(B, A, NOW + 40);
  ok(M.same(AB, BA), 'merge is commutative');
  eq(M.findEntry(AB, e1.id).d, 'from A', 'newest edit wins');
  ok(!M.project(AB, 'pRes'), 'deleted project stays deleted');
  eq(M.findEntry(AB, eb.id).p, '', 'an entry on a deleted project loses the reference');
  eq([M.project(AB, 'pWeb').n, M.project(AB, 'pWeb').col], ['Website', 'pink'], 'project record: newest whole record wins');
  // delete vs. older edit: tombstone wins; delete vs. newer edit: edit wins
  var C = M.clone(AB, NOW + 40), D = M.clone(AB, NOW + 40);
  M.removeEntry(C, e1.id, NOW + 50);
  M.updateEntry(D, e1.id, { d: 'old edit' }, NOW + 45);
  ok(!M.findEntry(M.merge(C, D, NOW + 60), e1.id), 'tombstone beats an older edit');
  var E = M.clone(AB, NOW + 40), G = M.clone(AB, NOW + 40);
  M.removeEntry(E, e1.id, NOW + 50);
  M.updateEntry(G, e1.id, { d: 'newer edit' }, NOW + 55);
  eq(M.findEntry(M.merge(E, G, NOW + 60), e1.id).d, 'newer edit', 'a newer edit beats the tombstone');
  // idempotent
  ok(M.same(M.merge(AB, AB, NOW + 40), AB), 'merge with itself changes nothing');
  // cfg: newer wins
  var H = M.clone(AB, NOW), I = M.clone(AB, NOW);
  M.setCfg(H, { cur: '€' }, NOW + 70); M.setCfg(I, { wk: 0 }, NOW + 80);
  eq([M.merge(H, I, NOW).cfg.cur, M.merge(H, I, NOW).cfg.wk], ['$', 0], 'settings: newer copy wins');
})();

// ---------------------------------------------------------------- merge: running-timer conflict
(function () {
  var F = fixture(), base = F.st;
  var A = M.clone(base, NOW), B = M.clone(base, NOW), Z = M.clone(base, NOW);
  var ra = M.startTimer(A, { p: 'pWeb', d: 'on laptop' }, NOW - 600, 'laptop');
  var rb = M.startTimer(B, { p: 'pApp', d: 'on phone' }, NOW - 300, 'phone');
  var AB = M.merge(A, B, NOW), BA = M.merge(B, A, NOW);
  ok(M.same(AB, BA), 'conflict resolution is commutative');
  var x = M.findEntry(AB, ra.id), y = M.findEntry(AB, rb.id);
  eq([x.s, x.e, x.dv], [NOW - 600, NOW - 300, ''], 'older timer stopped at the newer one’s start');
  eq([y.e, y.dv], [0, 'phone'], 'newer timer keeps running');
  eq(M.running(AB).id, rb.id, 'one running entry');
  eq(x.u, Math.max(ra.u, rb.u), 'stopped copy carries the newer edit time');
  // a third device still holding the old "running" copy of A's timer converges to the same
  var A2 = M.merge(Z, A, NOW);
  var all = M.merge(A2, AB, NOW + 1);
  eq(M.findEntry(all, ra.id).e, NOW - 300, 'stale running copy loses');
  ok(M.same(M.merge(all, B, NOW + 1), all), 'stable under more merges');
  // three-way: three devices, three timers
  var C = M.clone(base, NOW);
  var rc = M.startTimer(C, { p: 'pRes' }, NOW - 100, 'tablet');
  var ABC = M.merge(AB, C, NOW), CBA = M.merge(C, M.merge(B, A, NOW), NOW);
  ok(M.same(ABC, CBA), 'three-way commutative');
  eq([M.findEntry(ABC, rb.id).e, M.running(ABC).id], [NOW - 100, rc.id], 'chain of stops');
  // after resolution, the device that lost keeps editing: its later edit survives
  M.updateEntry(A, ra.id, { d: 'renamed' }, NOW + 5);
  var later = M.merge(A, AB, NOW + 6);
  eq([M.findEntry(later, ra.id).d, M.findEntry(later, ra.id).e], ['renamed', NOW - 300], 'later edit kept, still stopped');
  // stopping on one device before seeing the other: no conflict, both kept as they are
  var P = M.clone(base, NOW), Q = M.clone(base, NOW);
  var rp = M.startTimer(P, { p: 'pWeb' }, NOW - 600, 'p'); M.stopTimer(P, NOW - 200);
  var rq = M.startTimer(Q, { p: 'pApp' }, NOW - 300, 'q');
  var PQ = M.merge(P, Q, NOW);
  eq([M.findEntry(PQ, rp.id).e, M.running(PQ).id], [NOW - 200, rq.id], 'already stopped stays as it was');
})();

// ---------------------------------------------------------------- CSV round trip & import
(function () {
  var F = fixture(), st = F.st;
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 15), 'Homepage, "hero" section', ['design', 'urgent']);
  add(st, 'pApp', 'kDes', at('2026-12-07', 23, 30), at('2026-12-08', 0, 45), 'Late icons');
  add(st, 'pApp', 'kBld', at('2026-12-08', 9, 0), at('2026-12-08', 9, 50), '=SUM(A1)');
  add(st, 'pRes', '', at('2026-12-08', 11, 0), at('2026-12-08', 12, 0), '- bullet');
  add(st, 'pWeb', '', at('2026-12-08', 13, 0), at('2026-12-08', 13, 20), 'freebie', [], false);
  add(st, '', '', at('2026-12-08', 14, 0), at('2026-12-08', 14, 30), 'no project');
  M.startTimer(st, { p: 'pWeb' }, NOW - 60, 'd');
  var csv = M.toCSV(st, st.entries);
  var lines = csv.trim().split('\r\n');
  eq(lines[0], M.CSV_HEAD.join(','), 'csv header');
  eq(lines.length, 7, 'running entry not exported');
  ok(csv.indexOf('"Homepage, ""hero"" section"') !== -1, 'quotes escaped');
  ok(csv.indexOf("'=SUM(A1)") !== -1, 'formula guarded');
  ok(csv.indexOf('Acme Co,App,Design,Late icons,,Yes,2026-12-07,23:30:00,2026-12-08,00:45:00,1:15:00,1.25,150.00,187.50') !== -1, 'csv row with task rate');
  var rows = M.parseCSV(csv);
  eq(rows.length, 7, 'parse back');
  eq(rows[1][3], 'Homepage, "hero" section', 'unquoted');
  var dst = M.emptyState();
  M.setCfg(dst, { rate: 50 }, NOW);
  var res = M.importCSV(dst, csv, NOW);
  eq([res.added, res.skipped, res.bad, res.err], [6, 0, [], ''], 'import counts');
  eq(res.created, { clients: 2, projects: 3, tasks: 2 }, 'created clients, projects, tasks');
  function sig(s) {
    return s.entries.filter(function (e) { return e.e; }).map(function (e) {
      var L = M.labelOf(s, e);
      return [e.s, e.e, L.client, L.project, L.task, e.d, e.g.join('|'), M.effBill(s, e), M.effRate(s, e)].join(' ~ ');
    }).sort();
  }
  // Research's client (Nadir) is non-billable; after import its project is billable with b=0 overrides → same effective billable
  eq(sig(dst), sig(st), 'CSV round trip keeps every entry, label, billable flag and rate');
  var again = M.importCSV(dst, csv, NOW);
  eq([again.added, again.skipped], [0, 6], 're-import skips duplicates');
  // rounding column
  var rcsv = M.toCSV(st, st.entries, { mode: 'up', step: 15 });
  ok(rcsv.split('\r\n')[0].indexOf('Hours,Rounded hours,Rate') !== -1, 'rounded hours column');
  ok(rcsv.indexOf(',0.83,1.00,120.00,120.00') !== -1, 'rounded amount');
  // other shapes: semicolons, US dates, durations, am/pm, BOM, CRLF inside quotes
  var other = '﻿Date;Project;Notes;Duration;Start\r\n12/1/2026;Garden;"line one\nline two";1h30;9:15 am\r\n2026-12-02;Garden;No start;45m;\r\n2026-12-02;Garden;Second;0:30;\r\nnot a date;Garden;x;1h;\r\n';
  var o = M.emptyState(), r2 = M.importCSV(o, other, NOW);
  eq([r2.added, r2.bad], [3, [5]], 'flexible import');
  var garden = o.entries.map(function (e) { return [M.dayKey(e.s), M.fmtClock(e.s), e.e - e.s, e.d]; });
  eq(garden, [['2026-12-01', '09:15', 5400, 'line one line two'], ['2026-12-02', '09:00', 2700, 'No start'], ['2026-12-02', '09:45', 1800, 'Second']], 'rows placed and chained from 9:00');
  eq(M.importCSV(M.emptyState(), 'a,b\n1,2', NOW).err, 'format', 'unknown format');
  eq(M.parseDateKey('2026-02-30'), null, 'bad date');
  eq(M.parseTimeOfDay('12:30 am'), [0, 30, 0], '12:30 am');
  eq(M.parseTimeOfDay('7pm'), [19, 0, 0], '7pm');
  eq(M.parseCSV('a,b\n"x\ny",z\n'), [['a', 'b'], ['x\ny', 'z']], 'newline inside quotes');
  eq(M.parseCSV('a\tb\n1\t2'), [['a', 'b'], ['1', '2']], 'tab separated');
})();

// ---------------------------------------------------------------- compact storage
(function () {
  var F = fixture(), st = F.st;
  // three busy months long ago plus recent work
  ['2026-06', '2026-07', '2026-08'].forEach(function (mk) {
    for (var d = 1; d <= 28; d++) {
      var k = mk + '-' + (d < 10 ? '0' : '') + d;
      for (var h = 9; h < 17; h++) add(st, h % 2 ? 'pWeb' : 'pApp', h % 2 ? '' : 'kDes', at(k, h, 0), at(k, h, 50), 'Some fairly long description number ' + h, ['tag' + (h % 3)]);
    }
  });
  add(st, 'pWeb', '', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0), 'recent');
  var before = M.report(st, { from: '2026-06-01', to: '2026-06-30', prev: false }, NOW);
  var size0 = M.sizeOf(st);
  ok(size0 > 50000, 'fixture is big (' + size0 + ')');
  var r = M.compact(st, 40000, NOW);
  eq(Object.keys(r.archived), ['2026-06', '2026-07'], 'oldest months archived until under budget');
  ok(r.size <= 40000 && r.size === M.sizeOf(st), 'under budget');
  eq(r.archived['2026-06'].length, 28 * 8, 'archived entries handed back');
  eq(Object.keys(st.sum), ['2026-06', '2026-07'], 'summaries kept');
  var after = M.report(st, { from: '2026-06-01', to: '2026-06-30', prev: false }, NOW);
  eq([after.total, after.bill, after.amount], [before.total, before.bill, before.amount], 'summary report matches the detail');
  eq(after.approx, ['2026-06'], 'marked approximate');
  var half = M.report(st, { from: '2026-06-01', to: '2026-06-14', prev: false }, NOW);
  eq(half.total, 14 * 8 * 50 * 60, 'partial month from per-day totals');
  var withArch = M.report(st, { from: '2026-06-01', to: '2026-06-30', prev: false, extra: r.archived['2026-06'], loaded: { '2026-06': true } }, NOW);
  eq([withArch.total, withArch.approx, withArch.tags.length], [before.total, [], 3], 'archive detail replaces the summary');
  eq(M.checkRange(st, at('2026-06-10', 9, 0), at('2026-06-10', 10, 0)), 'archived', 'archived months are read-only');
  eq(M.setCell(st, 'pWeb', '', '2026-06-10', 3600, NOW).err, 'archived', 'grid refuses archived months');
  ok(M.compact(st, 40000, NOW).size <= 40000, 'second compact is a no-op');
  // another device still holding June entries: the merge files them away
  var other = M.clone(F.st, NOW);
  var stale = M.emptyState();
  stale.projects = other.projects; stale.clients = other.clients; stale.tasks = other.tasks;
  M.addEntry(stale, { s: at('2026-06-03', 9, 0), e: at('2026-06-03', 10, 0), p: 'pWeb' }, NOW);
  var merged = M.merge(stale, st, NOW);
  var dropped = M.takeDropped(merged);
  eq(dropped.length, 1, 'stale entry in an archived month is handed back for the archive');
  ok(!merged.entries.some(function (e) { return M.monthOf(M.dayKey(e.s)) === '2026-06'; }), 'no entries left in archived months');
  eq(M.takeDropped(merged).length, 0, 'taken once');
  ok(M.same(M.normalize(M.serialize(st), NOW), st), 'summaries survive serialization');
})();

// ---------------------------------------------------------------- clients, projects, tasks
(function () {
  var F = fixture(), st = F.st;
  var e = add(st, 'pApp', 'kDes', at('2026-12-07', 9, 0), at('2026-12-07', 10, 0));
  M.removeTask(st, 'kDes', NOW);
  eq(M.findEntry(st, e.id).k, '', 'removing a task clears it from entries');
  M.removeClient(st, 'cAcme', NOW);
  eq(M.project(st, 'pApp').c, '', 'removing a client leaves its projects without one');
  eq(M.effRate(st, e), 120, 'project rate still applies');
  M.updateProject(st, 'pApp', { rate: '' }, NOW);
  eq(M.effRate(st, e), 50, 'cleared rate falls back to the default');
  M.updateEntry(st, e.id, { p: 'pWeb' }, NOW);
  eq(M.findEntry(st, e.id).p, 'pWeb', 'move to another project');
  M.updateEntry(st, e.id, { k: 'kBld' }, NOW);
  eq(M.findEntry(st, e.id).k, '', 'a task from another project is refused');
  eq(M.entryCount(st, 'p', 'pWeb'), 1, 'entry count');
  M.updateProject(st, 'pWeb', { arch: true }, NOW);
  eq(M.recent(st, 5).length, 0, 'archived projects leave recent');
  eq(M.nextColor(st), 'blue', 'next color: the least used (archived projects free theirs)');
  eq(M.search(st, 'acme', 10).length, 0, 'search by client name (client gone)');
  eq(M.search(st, 'website', 10).length, 1, 'search by project');
  eq(M.allTags(M.emptyState()), [], 'no tags');
  eq(M.fmtMoney(1234567.891, '€'), '€1,234,567.89', 'money');
  eq(M.rateIn('$85.50'), 85.5, 'rate from text');
  eq(M.tri('No'), 0, 'tri no');
})();

// ---------------------------------------------------------------- day lists
(function () {
  var F = fixture(), st = F.st;
  add(st, 'pWeb', '', at('2026-12-07', 22, 0), at('2026-12-08', 1, 0));
  add(st, 'pApp', '', at('2026-12-08', 9, 0), at('2026-12-08', 9, 0) + 1800);
  var r = M.startTimer(st, { p: 'pRes' }, NOW - 120, 'd');
  var day = M.dayPieces(st, '2026-12-08', NOW);
  eq(day.map(function (p) { return [p.en.p, p.secs, p.from, p.to]; }), [['pRes', 120, false, false], ['pApp', 1800, false, false], ['pWeb', 3600, true, false]], 'day pieces newest first');
  var tot = M.dayTotals(st, '2026-12-07', 7, NOW);
  eq([tot['2026-12-07'], tot['2026-12-08'], tot['2026-12-09']], [7200, 3600 + 1800 + 120, 0], 'day totals');
  eq(M.dayPieces(st, '2026-12-08', r.s)[0].secs, 0, 'just-started timer listed at zero');
})();

console.log('timetracker: ' + (fails ? fails + ' FAILED of ' : 'ok — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
