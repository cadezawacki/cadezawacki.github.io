// Note Charts engine tests — run with: node notecharts.test.js
'use strict';
var NC = require('./notecharts-engine.js');

var checks = 0, failures = [];
function ok(cond, msg) { checks++; if (!cond) failures.push(msg); }
function eq(a, b, msg) {
  checks++;
  var sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) failures.push(msg + '\n      got:      ' + sa + '\n      expected: ' + sb);
}
function near(a, b, msg, tol) { checks++; if (!(Math.abs(a - b) <= (tol || 1e-9))) failures.push(msg + ' — got ' + a + ', expected ' + b); }

var T = NC.dn(2026, 12, 8);   // a Tuesday
var iso = NC.isoOf;
function rowsOf(ex, keys) { return ex.rows.map(function (r) { var o = {}; keys.forEach(function (k) { o[k] = r[k]; }); return o; }); }
function rule(src) { return [{ kind: 'pattern', src: src }]; }
function run(spec, text, cols, today) {
  return NC.run(spec, function () { return text; }, { cols: cols || 60, today: today || T, thisName: 'Log' });
}

// ── calendar ───────────────────────────────────────────────────────────────
eq(iso(T), '2026-12-08', 'dn/isoOf');
eq(NC.dow(T), 2, 'Dec 8 2026 is a Tuesday');
eq(NC.dow(NC.dn(1970, 1, 1)), 4, 'day 0 is a Thursday');
ok(isNaN(NC.dn(2026, 2, 30)), 'Feb 30 is invalid');
ok(isNaN(NC.dn(2026, 13, 1)), 'month 13 is invalid');
eq(iso(NC.dn(2028, 2, 29)), '2028-02-29', 'leap day');
eq(NC.ymd(NC.dn(2026, 3, 8)), { y: 2026, m: 3, d: 8 }, 'ymd round trip on a US DST day');
// DST-safe: consecutive local days are always one apart, whatever the zone
var dstDays = [[2026, 3, 8], [2026, 3, 9], [2026, 3, 29], [2026, 3, 30], [2026, 11, 1], [2026, 11, 2], [2026, 10, 25], [2026, 10, 26]];
for (var di = 0; di < dstDays.length; di += 2) {
  var a0 = NC.dn.apply(null, dstDays[di]), a1 = NC.dn.apply(null, dstDays[di + 1]);
  eq(a1 - a0, 1, 'one day across DST ' + dstDays[di].join('-'));
}
// local "today" from a timestamp (late evening must not roll into tomorrow)
eq(iso(NC.todayOf(new Date(2026, 2, 8, 23, 59).getTime())), '2026-03-08', 'todayOf late on a DST day');
eq(iso(NC.todayOf(new Date(2026, 10, 1, 0, 30).getTime())), '2026-11-01', 'todayOf just after midnight on a DST day');

// week starts
eq(iso(NC.bucketOf(T, 'week', 1)), '2026-12-07', 'Monday week start');
eq(iso(NC.bucketOf(T, 'week', 0)), '2026-12-06', 'Sunday week start');
eq(iso(NC.bucketOf(NC.dn(2026, 12, 6), 'week', 1)), '2026-11-30', 'Sunday belongs to the previous Monday week');
eq(iso(NC.bucketOf(NC.dn(2026, 12, 6), 'week', 0)), '2026-12-06', 'Sunday starts a Sunday week');
eq(iso(NC.bucketOf(NC.dn(2027, 1, 1), 'week', 1)), '2026-12-28', 'week across New Year');
// month / quarter / year
eq(iso(NC.bucketOf(NC.dn(2026, 2, 28), 'month')), '2026-02-01', 'month bucket');
eq(iso(NC.bucketOf(NC.dn(2026, 8, 15), 'quarter')), '2026-07-01', 'quarter bucket');
eq(iso(NC.bucketOf(NC.dn(2026, 8, 15), 'year')), '2026-01-01', 'year bucket');
eq(iso(NC.nextBucket(NC.dn(2026, 1, 1), 'month')), '2026-02-01', 'next month');
eq(iso(NC.nextBucket(NC.dn(2026, 12, 1), 'month')), '2027-01-01', 'next month over the year');
eq(iso(NC.nextBucket(NC.dn(2026, 10, 1), 'quarter')), '2027-01-01', 'next quarter');
eq(iso(NC.addMonths(NC.dn(2026, 1, 31), 1)), '2026-02-28', 'month end clamps (Jan 31 + 1 month)');
eq(iso(NC.addMonths(NC.dn(2028, 1, 31), 1)), '2028-02-29', 'month end clamps in a leap year');
eq(iso(NC.addMonths(NC.dn(2026, 3, 31), -1)), '2026-02-28', 'month end clamps backwards');
eq(NC.bucketCount(NC.dn(2026, 1, 1), NC.dn(2026, 12, 31), 'month', 1), 12, 'twelve months');
eq(NC.bucketCount(NC.dn(2026, 11, 30), NC.dn(2026, 12, 13), 'week', 1), 2, 'two Monday weeks');
eq(NC.bucketCount(NC.dn(2026, 11, 30), NC.dn(2026, 12, 13), 'week', 0), 3, 'three Sunday weeks');
eq(NC.fmtBucket(NC.dn(2026, 12, 1), 'month', T), 'Dec', 'month label this year');
eq(NC.fmtBucket(NC.dn(2025, 12, 1), 'month', T), 'Dec 2025', 'month label last year');
eq(NC.fmtBucket(NC.dn(2026, 10, 1), 'quarter', T), 'Q4 2026', 'quarter label');
eq(NC.fmtBucket(NC.dn(2025, 3, 4), 'day', T), 'Mar 4, 2025', 'day label with year');

// ── dates ──────────────────────────────────────────────────────────────────
var DATES = [
  ['2026-12-08', 'auto', { y: 2026, m: 12, d: 8 }],
  ['2026/12/08', 'auto', { y: 2026, m: 12, d: 8 }],
  ['2026.12.8', 'auto', { y: 2026, m: 12, d: 8 }],
  ['12/8/2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['12/8/2026', 'dmy', { y: 2026, m: 8, d: 12 }],
  ['13/8/2026', 'auto', { y: 2026, m: 8, d: 13 }],
  ['8.12.2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['12/8/26', 'auto', { y: 2026, m: 12, d: 8 }],
  ['12/8', 'auto', { y: null, m: 12, d: 8 }],
  ['12/8', 'dmy', { y: null, m: 8, d: 12 }],
  ['25/12', 'auto', { y: null, m: 12, d: 25 }],
  ['Dec 8', 'auto', { y: null, m: 12, d: 8 }],
  ['dec. 8', 'auto', { y: null, m: 12, d: 8 }],
  ['December 8th', 'auto', { y: null, m: 12, d: 8 }],
  ['Dec 8th 2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['December 8, 2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['8 December', 'auto', { y: null, m: 12, d: 8 }],
  ['8th of December 2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['8-Dec-2026', 'auto', { y: 2026, m: 12, d: 8 }],
  ['08-dec-26', 'auto', { y: 2026, m: 12, d: 8 }],
  ['Tue, Dec 8', 'auto', { y: null, m: 12, d: 8 }],
  ['Tuesday, December 8th', 'auto', { y: null, m: 12, d: 8 }],
  ['Dec 2026', 'auto', { y: 2026, m: 12, d: 1 }],
  ['Sept 3', 'auto', { y: null, m: 9, d: 3 }]
];
DATES.forEach(function (t) { eq(NC.parseDateParts(t[0], t[1]), t[2], 'date “' + t[0] + '” (' + t[1] + ')'); });
eq(NC.parseDateParts('hello', 'auto'), null, 'not a date');
eq(NC.parseDateParts('Foo 8', 'auto'), null, 'not a month name');
// yearless resolution
var ctx = { today: T, yearHint: 0, last: null };
eq(iso(NC.resolveDate({ y: null, m: 12, d: 20 }, ctx)), '2026-12-20', 'yearless date up to two weeks ahead stays this year');
ctx = { today: T, yearHint: 0, last: null };
eq(iso(NC.resolveDate({ y: null, m: 12, d: 28 }, ctx)), '2025-12-28', 'yearless date further ahead is last year');
ctx = { today: T, yearHint: 0, last: null };
eq(iso(NC.resolveDate({ y: null, m: 3, d: 4 }, ctx)), '2026-03-04', 'yearless past date is this year');
ctx = { today: T, yearHint: 2024, last: null };
eq(iso(NC.resolveDate({ y: null, m: 3, d: 4 }, ctx)), '2024-03-04', 'year hint wins');
ctx = { today: T, yearHint: 0, last: null };
eq(iso(NC.resolveDate({ y: null, m: 2, d: 29 }, ctx)), '2024-02-29', 'Feb 29 finds a leap year');

// ── numbers, money, percent, duration, time ─────────────────────────────────
var NUMS = [
  ['12', 12, ''], ['-3.5', -3.5, ''], ['+4', 4, ''], ['−2', -2, ''], ['1,234', 1234, ''], ['1,234.56', 1234.56, ''],
  ['1,5', 1.5, ''], ['12,50', 12.5, ''], ['.5', 0.5, ''], ['2.5k', 2500, ''], ['1.2m', 1200000, ''], ['3bn', 3e9, ''],
  ['70.2 kg', 70.2, 'kg'], ['5km', 5, 'km'], ['12°C', 12, '°C'], ['45%', 45, '%'], ['12 apples', 12, 'apples']
];
NUMS.forEach(function (t) { var n = NC.parseNum(t[0]); ok(n && Math.abs(n.v - t[1]) < 1e-9 && n.unit === t[2], 'number “' + t[0] + '” → ' + JSON.stringify(n)); });
var MONEY = [['$12.50', 12.5, '$'], ['€4', 4, '€'], ['£1,200', 1200, '£'], ['12 USD', 12, '$'], ['(5.00)', -5, ''], ['-$5', -5, '$'], ['$1.2k', 1200, '$'], ['€4,50', 4.5, '€']];
MONEY.forEach(function (t) { var n = NC.parseNum(t[0]); ok(n && Math.abs(n.v - t[1]) < 1e-9 && n.cur === t[2], 'money “' + t[0] + '” → ' + JSON.stringify(n)); });
eq(NC.parseNum('abc'), null, 'not a number');
eq(NC.parseNum('1e3'), null, 'exponents are not numbers');
near(NC.parsePct('45%'), 45, 'percent'); near(NC.parsePct('12.5 percent'), 12.5, 'percent word');
var DURS = [['1h30', 90], ['1h 30m', 90], ['1 h 30 min', 90], ['90 min', 90], ['45s', 0.75], ['1:30', 90], ['2 hours', 120], ['1.5h', 90], ['2h15m', 135], ['30m', 30], ['1 hr', 60], ['25 minutes', 25]];
DURS.forEach(function (t) { near(NC.parseDur(t[0]), t[1], 'duration “' + t[0] + '”'); });
var TIMES = [['7:30', 450], ['7:30 am', 450], ['7pm', 1140], ['19:05', 1145], ['12am', 0], ['12:15 pm', 735], ['12 p.m.', 720]];
TIMES.forEach(function (t) { near(NC.parseTime(t[0]), t[1], 'time “' + t[0] + '”'); });
var SNIFF = [['12', 'number'], ['70.2 kg', 'number'], ['$4', 'money'], ['45%', 'percent'], ['1h30', 'duration'], ['90 min', 'duration'], ['Dec 8', 'date'],
  ['7:30 am', 'time'], ['yes', 'bool'], ['hello world', 'text'], ['2026-12-08 07:30', 'datetime']];
SNIFF.forEach(function (t) { eq(NC.sniff(t[0]), t[1], 'sniff “' + t[0] + '”'); });

// ── placeholders ───────────────────────────────────────────────────────────
eq(NC.parsePlaceholder('number:kg'), { opt: false, type: 'number', name: 'kg' }, '<number:kg>');
eq(NC.parsePlaceholder('kg:number'), { opt: false, type: 'number', name: 'kg' }, '<kg:number> (name first)');
eq(NC.parsePlaceholder('category').type, 'word', '<category> is a word');
eq(NC.parsePlaceholder('amount').type, 'number', '<amount> is a number');
eq(NC.parsePlaceholder('price').type, 'money', '<price> is money');
eq(NC.parsePlaceholder('item').type, 'text', '<item> is text');
eq(NC.parsePlaceholder('time?'), { opt: true, type: 'time', name: 'time' }, 'optional <time?>');
var en = NC.parsePlaceholder('bad=1|ok=2|good=3:mood');
eq([en.type, en.name, en.alts.map(function (a) { return a.v; })], ['enumnum', 'mood', [1, 2, 3]], 'numeric enum');
eq(NC.parsePlaceholder('yes|no').type, 'enum', 'plain enum');
eq(NC.parsePlaceholder('frobnicate').type, 'auto', 'unknown name is auto-typed');

// ── pattern rules: every placeholder type ───────────────────────────────────
function ex1(src, text, keys, o) { return rowsOf(NC.extract(text, rule(src), o || { today: T }), keys); }
var D1 = NC.dn(2026, 12, 1), D2 = NC.dn(2026, 12, 2), D3 = NC.dn(2026, 12, 3);
eq(ex1('<date>: <number:kg>', '2026-12-01: 70.5 kg\n2026-12-02 : 70.1kg\n- 2026-12-03:   69.9 KG\nnothing here', ['date', 'kg']),
  [{ date: D1, kg: 70.5 }, { date: D2, kg: 70.1 }, { date: D3, kg: 69.9 }], 'date + number with loose spacing, bullets and unit case');
eq(ex1('<date> <number> coffees', 'Dec 1: 3 coffees\nDec 2 - 2 Coffees\nDec 3 – 1 coffees', ['date', 'number']),
  [{ date: D1, number: 3 }, { date: D2, number: 2 }, { date: D3, number: 1 }], 'a space between fields takes : - – separators');
eq(ex1('<date> <number>', 'Dec 1 -3', ['number']), [{ number: -3 }], 'a dash glued to digits stays a minus sign');
eq(ex1('<date> <word:category> <money:amount>', '2026-12-01 groceries $54.20\n2026-12-01 coffee €4,50\n2026-12-02 rent (1,450.00)', ['category', 'amount']),
  [{ category: 'groceries', amount: 54.2 }, { category: 'coffee', amount: 4.5 }, { category: 'rent', amount: -1450 }], 'money: symbols, decimal commas, accounting negatives');
eq(ex1('<date> <word:category> $<number>', '2026-12-01 Books $12.99', ['category', 'number']), [{ category: 'Books', number: 12.99 }], 'literal $ before a number');
eq(ex1('- <text> (<number> min)', '- warmup (10 min)\n- easy intervals (25 min)\n- cool down (8 MIN)', ['text', 'number']),
  [{ text: 'warmup', number: 10 }, { text: 'easy intervals', number: 25 }, { text: 'cool down', number: 8 }], 'text + number in parentheses');
eq(ex1('<date> slept <duration:sleep>', 'Dec 1 slept 7h 20m\nDec 2 slept 6:50\nDec 3 slept 480 min', ['sleep']),
  [{ sleep: 440 }, { sleep: 410 }, { sleep: 480 }], 'durations in minutes');
eq(ex1('<date> tests <percent>', 'Dec 1 tests 45%\nDec 2 tests 52.5 %\nDec 3 tests 60 percent', ['percent']),
  [{ percent: 45 }, { percent: 52.5 }, { percent: 60 }], 'percents');
eq(ex1('<date> <time> woke', 'Dec 1 07:30 woke\nDec 2 6:45 am woke\nDec 3 7pm woke', ['time']),
  [{ time: 450 }, { time: 405 }, { time: 1140 }], 'times in minutes after midnight');
eq(NC.extract('2026-12-01T07:30 run 5\n2026-12-02 at 6:00 pm run 6', rule('<datetime> run <number>'), { today: T }).rows.map(function (r) { return r.datetime; }),
  [D1 + 450 / 1440, D2 + 1080 / 1440], 'datetimes (ISO T and “at”)');
eq(ex1('<date> mood <bad=1|ok=2|good=3:mood> <tag>', 'Dec 1 mood good #home\nDec 2 mood BAD #work\nDec 3 mood ok #home\nDec 4 mood meh #home', ['mood', 'tag']),
  [{ mood: 3, tag: 'home' }, { mood: 1, tag: 'work' }, { mood: 2, tag: 'home' }], 'numeric enum and tags (unknown enum value does not match)');
eq(ex1('<date> <yes|no:went>', 'Dec 1 yes\nDec 2 no', ['went']), [{ went: 'yes' }, { went: 'no' }], 'plain enum keeps the label');
eq(ex1('<date> <word> <number>', 'Dec 1 lunch, 12', ['word', 'number']), [{ word: 'lunch', number: 12 }], 'words stop at punctuation');
eq(ex1('<date> note \\<<word>>', 'Dec 1 note <yes>', ['word']), [{ word: 'yes' }], 'escaped literal <');
eq(ex1('<date> <time?> woke', 'Dec 1 woke\nDec 2 6:00 woke', ['time']), [{ time: null }, { time: 360 }], 'optional placeholder');
eq(ex1('<date> <auto>', 'Dec 1 3\nDec 2 4', ['auto']), [{ auto: 3 }, { auto: 4 }], 'auto fields are typed by majority');
var cp = NC.compilePattern('<date> run <number:km> km');
ok(cp.need.indexOf('run') >= 0 && cp.need.indexOf('km') >= 0, 'literal words become prefilters');
ok(cp.digit, 'numeric rules need a digit');
ok(NC.compilePattern('no placeholders').error, 'a rule without placeholders is an error');
ok(NC.compilePattern('').error, 'an empty rule is an error');
eq(NC.matchSpans({ kind: 'pattern', src: '<date>: <number>' }, 'x 2026-12-01: 5 y').map(function (s) { return [s.from, s.to, s.field]; }),
  [[2, 17, -1], [2, 12, 0], [14, 17, 1]], 'match spans for highlighting (a word after a number is its unit)');

// unmatched lines and per-rule stats
var exU = NC.extract('# Log\n2026-12-01: 70\nnot a weigh-in\n\n```\n2026-12-04: 1\n```\n2026-12-02: 71', rule('<date>: <number>'), { today: T });
eq(exU.rows.length, 2, 'fenced code is skipped');
eq(exU.unmatched, 1, 'one unmatched line (headings and blanks do not count)');
eq(exU.unmatchedLines, [2], 'unmatched line index');
eq(exU.stats[0].matched, 2, 'rule stats count matches');

// raw regex
var exR = NC.extract('ran 5km on 2026-11-02\nran 7.5km on 2026-11-04', [{ kind: 'regex', src: 'ran (?<km>[\\d.]+)km on (?<day>\\S+)' }], { today: T });
eq(rowsOf(exR, ['km', 'day']), [{ km: 5, day: NC.dn(2026, 11, 2) }, { km: 7.5, day: NC.dn(2026, 11, 4) }], 'regex named groups, typed by majority');
eq(rowsOf(NC.extract('a=1 b=2', [{ kind: 'regex', src: 'a=(\\d) b=(\\d)' }], { today: T }), ['field1', 'field2']), [{ field1: 1, field2: 2 }], 'numbered groups');
ok(NC.compileRule({ kind: 'regex', src: '(' }).error, 'a broken regex reports an error');

// context dates, headings, sections, years
eq(rowsOf(NC.extract('## Dec 1\nran 5\n## Dec 2\nran 6\n**Dec 3**\nran 7', rule('ran <number>'), { today: T }), ['date', 'number']),
  [{ date: D1, number: 5 }, { date: D2, number: 6 }, { date: D3, number: 7 }], 'rows take the date of the heading or date line above');
eq(rowsOf(NC.extract('# 2025\n## Mar 3\nran 5', rule('ran <number>'), { today: T }), ['date']), [{ date: NC.dn(2025, 3, 3) }], 'a year heading sets the year');
eq(rowsOf(NC.extract('# Food\nDec 1 12\n# Runs\nDec 1 5\nDec 2 6\n# Other\nDec 3 99', rule('<date> <number>'), { today: T, section: 'runs' }), ['number']),
  [{ number: 5 }, { number: 6 }], 'section filter');
eq(rowsOf(NC.extract('Dec 30: 1\nDec 31: 2\nJan 1: 3\nJan 2: 4', rule('<date>: <number>'), { today: NC.dn(2027, 1, 3) }), ['date']).map(function (r) { return iso(r.date); }),
  ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'], 'yearless dates across New Year stay in order');
eq(rowsOf(NC.extract('ran 5', rule('ran <number>'), { today: T, name: '2026-11-20' }), ['date']), [{ date: NC.dn(2026, 11, 20) }], 'a note named like a date dates its rows');

// ── tables ─────────────────────────────────────────────────────────────────
var TBL = '| Date | Weight | Note |\n|---|---:|---|\n| 2026-12-01 | 70.5 | ok |\n| 2026-12-02 | 70,1 | meh \\| fine |\n\n| a | b |\n|-|-|\n| 1 | 2 |';
var exT = NC.extract(TBL, [{ kind: 'table', src: 'Date, Weight' }], { today: T });
eq(rowsOf(exT, ['Date', 'Weight']), [{ Date: D1, Weight: 70.5 }, { Date: D2, Weight: 70.1 }], 'table columns picked by header');
eq(exT.fields.filter(function (f) { return !f.implicit; }).map(function (f) { return f.name + ':' + f.type; }), ['Date:date', 'Weight:number'], 'table columns are typed');
var exT2 = NC.extract(TBL, [{ kind: 'table', src: '' }], { today: T });
eq(exT2.rows.length, 3, 'empty table rule takes every table (|-|-| separators too)');
eq(exT2.rows[1].Note, 'meh | fine', 'escaped pipes stay in the cell');
eq(rowsOf(NC.extract('| Day | Kms |\n| --- | --- |\n| Dec 1 | 5 |', [{ kind: 'table', src: 'day, km' }], { today: T }), ['day', 'km']),
  [{ day: D1, km: 5 }], 'table headers match loosely (case, prefix); fields take the rule’s names');

// ── key: value ─────────────────────────────────────────────────────────────
var KV = '## Dec 1\nsleep: 7h 20m\nsteps: 8,200\nmood: good\n## Dec 2\nsleep: 6h\nSteps = 10k\n**Weight**: 70 kg';
var exK = NC.extract(KV, [{ kind: 'kv', src: '' }], { today: T });
eq(rowsOf(exK, ['date', 'key', 'value']), [
  { date: D1, key: 'sleep', value: 440 }, { date: D1, key: 'steps', value: 8200 }, { date: D1, key: 'mood', value: null },
  { date: D2, key: 'sleep', value: 360 }, { date: D2, key: 'Steps', value: 10000 }, { date: D2, key: 'Weight', value: 70 }], 'kv rows, typed per key');
eq(exK.kvTypes.sleep.type, 'duration', 'kv key type: duration');
eq(exK.kvTypes.weight.unit, 'kg', 'kv key unit');
var exK2 = NC.extract(KV, [{ kind: 'kv', src: 'sleep' }], { today: T });
eq(exK2.rows.length, 2, 'kv key list keeps only those keys');
eq(NC.findField(exK2.fields, 'value').type, 'duration', 'one key: the value field takes its type');

// ── checklists ─────────────────────────────────────────────────────────────
var CK = '# 2025\n## Mar 3\n- [x] Walk\n- [ ] Read\n* [X] Stretch\n1. [x] Floss\n## Mar 4\n- [x] Walk';
eq(rowsOf(NC.extract(CK, [{ kind: 'checklist', src: '' }], { today: T }), ['date', 'item', 'done']), [
  { date: NC.dn(2025, 3, 3), item: 'Walk', done: 1 }, { date: NC.dn(2025, 3, 3), item: 'Read', done: 0 }, { date: NC.dn(2025, 3, 3), item: 'Stretch', done: 1 },
  { date: NC.dn(2025, 3, 3), item: 'Floss', done: 1 }, { date: NC.dn(2025, 3, 4), item: 'Walk', done: 1 }], 'checklist rows');
eq(NC.extract(CK, [{ kind: 'checklist', src: 'walk' }], { today: T }).rows.length, 2, 'checklist text filter');
var rc = run('checklist:\ntype: stats', CK);
eq(rc.status, 'ok', 'checklist stats run');
var rcd = run('checklist:\nper: day\ntype: table', CK);
eq(rcd.lines, ['date         done', '─────────────────', 'Mar 3, 2025     3', 'Mar 4, 2025     1'], 'checklist completions per day');

// ── spec parse / serialize ─────────────────────────────────────────────────
var SPEC = '```chart Weekly weight\nFrom: "Health, 2026", Log\nBy: category\nEvery: week\nTarget: 70\nchart: bars\n# a comment\nrule: <date>: <number:kg>\n<date> - <number:kg>\nfoo: bar\nzero: no\nwidth: 72\ndates: dmy\nweek starts: sunday\n```';
var sp = NC.parseSpec(SPEC);
eq(sp.title, 'Weekly weight', 'title from the info string');
eq(sp.sources, ['Health, 2026', 'Log'], 'quoted source names keep commas');
eq([sp.series, sp.per, sp.goal, sp.type, sp.width, sp.dates, sp.weekstart, sp.zero], ['category', 'week', 70, 'bar', 72, 'dmy', 'sun', false], 'aliases');
eq(sp.rules, [{ kind: 'pattern', src: '<date>: <number:kg>' }, { kind: 'pattern', src: '<date> - <number:kg>' }], 'a bare line with <…> is a rule');
eq(sp.comments, ['# a comment'], 'comments kept');
eq(sp.errors, ['Unknown key “foo”'], 'unknown keys reported');
var ser = NC.serializeSpec(sp, true);
eq(ser.split('\n')[0], '```chart', 'fenced output');
eq(JSON.stringify(NC.parseSpec(ser)), JSON.stringify(sp), 'parse → serialize → parse round trip');
eq(NC.serializeSpec(NC.parseSpec(ser), true), ser, 'serialize is stable');
var sp2 = NC.parseSpec('source: this note\nrule: <date>: <number>\nper: monthly\nagg: average\nrange: last 90 days\nfill: previous\nsmooth: 7\ntype: area\nstyle: area\nheight: 10\nzero: yes');
eq([sp2.sources, sp2.per, sp2.agg, sp2.range, sp2.fill, sp2.smooth, sp2.style, sp2.height, sp2.zero], [['this'], 'month', 'avg', 'last 90 days', 'prev', 7, 'area', 10, true], 'more aliases');
eq(NC.serializeSpec(sp2), 'source: this note\nrule: <date>: <number>\nper: month\nagg: avg\nrange: last 90 days\nfill: prev\nsmooth: 7\ntype: line\nstyle: area\nheight: 10\nzero: yes', 'canonical serialization');
ok(NC.parseSpec('per: fortnightly').errors.length === 1, 'bad per is reported');
ok(NC.parseSpec('range: someday').errors.length === 1, 'bad range is reported');
ok(NC.parseSpec('type: pie').errors.length === 1, 'unknown chart type is reported');
['table', 'kv', 'checklist', 'regex'].forEach(function (k) {
  var s0 = NC.blankSpec(); s0.rules = [{ kind: k, src: k === 'regex' ? '(?<n>\\d+)' : 'a, b' }];
  eq(NC.parseSpec(NC.serializeSpec(s0)).rules, s0.rules, 'round trip of a ' + k + ' rule');
});
NC.TEMPLATES.forEach(function (t) {
  var s1 = NC.templateSpec(t.id), txt = NC.serializeSpec(s1, true);
  eq(NC.serializeSpec(NC.parseSpec(txt), true), txt, 'template “' + t.id + '” round trips');
  eq(NC.parseSpec(txt).errors, [], 'template “' + t.id + '” parses cleanly');
});

// ── ranges and filters ─────────────────────────────────────────────────────
var RANGES = [
  ['today', '2026-12-08', '2026-12-08'], ['yesterday', '2026-12-07', '2026-12-07'], ['last 30 days', '2026-11-09', '2026-12-08'],
  ['past 7 days', '2026-12-02', '2026-12-08'], ['last 2 weeks', '2026-11-25', '2026-12-08'], ['last 6 months', '2026-06-09', '2026-12-08'],
  ['this week', '2026-12-07', '2026-12-13'], ['last week', '2026-11-30', '2026-12-06'], ['this month', '2026-12-01', '2026-12-31'],
  ['last month', '2026-11-01', '2026-11-30'], ['this quarter', '2026-10-01', '2026-12-31'], ['this year', '2026-01-01', '2026-12-31'],
  ['last year', '2025-01-01', '2025-12-31'], ['2026', '2026-01-01', '2026-12-31'], ['2026-02', '2026-02-01', '2026-02-28'],
  ['Mar 2026', '2026-03-01', '2026-03-31'], ['2026-11-01..2026-11-15', '2026-11-01', '2026-11-15'], ['Nov 1 - Nov 15', '2026-11-01', '2026-11-15'],
  ['2026-11-03', '2026-11-03', '2026-11-03']
];
RANGES.forEach(function (t) { var r = NC.parseRange(t[0], T, 'auto'); eq(r && [iso(r.a), iso(r.b)], [t[1], t[2]], 'range “' + t[0] + '”'); });
var rs = NC.parseRange('since 2026-11-01', T, 'auto');
eq([iso(rs.a), rs.b], ['2026-11-01', Infinity], 'since');
var ru = NC.parseRange('until Nov 1', T, 'auto');
eq([ru.a, iso(ru.b)], [-Infinity, '2026-11-01'], 'until');
eq(NC.parseRange('someday', T, 'auto'), null, 'bad range');
eq(NC.parseFilter('kg > 70'), { field: 'kg', op: '>', vals: ['70'] }, 'filter >');
eq(NC.parseFilter('category is food or drink'), { field: 'category', op: '=', vals: ['food', 'drink'] }, 'filter is … or …');
eq(NC.parseFilter('note contains gym').op, '~', 'filter contains');
eq(NC.parseFilter('not done'), { field: 'done', op: 'falsy', vals: [] }, 'filter falsy');
var SP = '2026-12-01 food $10\n2026-12-01 drink $4\n2026-12-02 food $20\n2026-12-03 fun $50';
eq(run('rule: <date> <word:cat> <money:amt>\nfilter: cat != fun\nagg: sum\ntype: stats', SP).data.total, 34, 'filter !=');
eq(run('rule: <date> <word:cat> <money:amt>\nfilter: amt >= 10\nagg: sum\ntype: stats', SP).data.total, 80, 'filter >= on money');
eq(run('rule: <date> <word:cat> <money:amt>\nfilter: date < Dec 2\nagg: sum\ntype: stats', SP).data.total, 14, 'filter on dates');
eq(run('rule: <date> <word:cat> <money:amt>\nfilter: cat ~ oo\nagg: sum\ntype: stats', SP).data.total, 30, 'filter contains');
ok(run('rule: <date> <word:cat> <money:amt>\nfilter: nope = 1', SP).meta.notes.some(function (n) { return n.t === 'error'; }), 'filter on a missing field reports');

// ── aggregation and bucketing ──────────────────────────────────────────────
function series(spec, text, today) {
  var ex = NC.extract(text, NC.parseSpec(spec).rules, { today: today || T });
  var D = NC.transform(ex, NC.parseSpec(spec), { today: today || T, cols: 60 });
  return D;
}
var WK = '2026-11-30: 1\n2026-12-01: 2\n2026-12-06: 3\n2026-12-07: 4\n2026-12-08: 5';
var Dw = series('rule: <date>: <number>\nper: week\nagg: sum', WK);
eq(Dw.buckets.map(iso), ['2026-11-30', '2026-12-07'], 'Monday weeks');
eq(Dw.series[0].values, [6, 9], 'weekly sums (Sunday in the Monday week)');
var Dws = series('rule: <date>: <number>\nper: week\nagg: sum\nweekstart: sun', WK);
eq(Dws.buckets.map(iso), ['2026-11-29', '2026-12-06'], 'Sunday weeks');
eq(Dws.series[0].values, [3, 12], 'weekly sums with Sunday starts');
var MO = '2026-01-31: 1\n2026-02-01: 2\n2026-02-28: 3\n2026-03-01: 4\n2026-03-31: 5';
var Dm = series('rule: <date>: <number>\nper: month\nagg: sum', MO);
eq(Dm.series[0].values, [1, 5, 9], 'month ends land in the right month');
eq(series('rule: <date>: <number>\nper: month\nagg: avg', MO).series[0].values, [1, 2.5, 4.5], 'avg');
eq(series('rule: <date>: <number>\nper: month\nagg: count', MO).series[0].values, [1, 2, 2], 'count');
eq(series('rule: <date>: <number>\nper: month\nagg: min', MO).series[0].values, [1, 2, 4], 'min');
eq(series('rule: <date>: <number>\nper: month\nagg: max', MO).series[0].values, [1, 3, 5], 'max');
eq(series('rule: <date>: <number>\nper: month\nagg: last', MO).series[0].values, [1, 3, 5], 'last');
eq(series('rule: <date>: <number>\nper: month\nagg: first', MO).series[0].values, [1, 2, 4], 'first');
eq(series('rule: <date>: <number>\nper: month\nagg: median', MO).series[0].values, [1, 2.5, 4.5], 'median');
eq(series('rule: <date>: <number>\nper: month\nagg: cum', MO).series[0].values, [1, 6, 15], 'cumulative');
eq(series('rule: <date>: <number>\nper: quarter\nagg: sum', MO).series[0].values, [15], 'quarter');
eq(series('rule: <date>: <number>\nper: year\nagg: sum', MO + '\n2027-01-01: 10', NC.dn(2027, 1, 2)).series[0].values, [15, 10], 'years');
var GAP = '2026-12-01: 2\n2026-12-04: 8';
eq(series('rule: <date>: <number>\nper: day\nagg: sum', GAP).series[0].values, [2, 0, 0, 8], 'sums fill gaps with 0');
eq(series('rule: <date>: <number>\nper: day\nagg: avg', GAP).series[0].values, [2, null, null, 8], 'averages leave gaps');
eq(series('rule: <date>: <number>\nper: day\nagg: avg\nfill: prev', GAP).series[0].values, [2, 2, 2, 8], 'fill prev');
eq(series('rule: <date>: <number>\nper: day\nagg: sum\nfill: none', GAP).series[0].values, [2, null, null, 8], 'fill none');
eq(series('rule: <date>: <number>\nper: day\nagg: avg\nfill: 5', GAP).series[0].values, [2, 5, 5, 8], 'fill a number');
eq(series('rule: <date>: <number>\nper: day\nagg: sum\nsmooth: 2', GAP).series[0].values, [2, 1, 0, 4], 'moving average');
var Dr = series('rule: <date>: <number>\nper: day\nagg: sum\nrange: last 7 days', '2026-11-01: 100\n2026-12-03: 1\n2026-12-08: 2');
eq([iso(Dr.buckets[0]), iso(Dr.buckets[Dr.buckets.length - 1]), Dr.series[0].values.reduce(function (a, b) { return a + b; }, 0)], ['2026-12-02', '2026-12-08', 3], 'range limits rows and buckets');
var Ds = series('rule: <date> <word:cat> <number>\nseries: cat\nper: day\nagg: sum', '2026-12-01 a 1\n2026-12-01 b 5\n2026-12-02 a 2');
eq(Ds.series.map(function (s) { return [s.name, s.values]; }), [['b', [5, 0]], ['a', [1, 2]]], 'series split, heaviest first');
var Dc = series('rule: <date> <word:cat> <number>\nx: cat\nagg: sum', '2026-12-01 a 1\n2026-12-01 b 5\n2026-12-02 a 2\n2026-12-02 c 1');
eq([Dc.kind, Dc.labels, Dc.series[0].values], ['cat', ['b', 'a', 'c'], [5, 3, 1]], 'categories sorted by value');
eq(series('rule: <date> <word:cat> <number>\nx: cat\nagg: sum\nsort: label', '2026-12-01 b 5\n2026-12-02 a 2').labels, ['a', 'b'], 'sort by label');
var many = []; for (var mi = 0; mi < 20; mi++) many.push('2026-12-01 c' + mi + ' ' + (20 - mi));
var Dl = series('rule: <date> <word:cat> <number>\nx: cat\nagg: sum\nlimit: 4\ntype: hbar', many.join('\n'));
eq([Dl.labels.length, Dl.labels[3], Dl.series[0].values[3]], [4, 'other', 17 + 16 + 15 + 14 + 13 + 12 + 11 + 10 + 9 + 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1], 'limit merges the rest into “other”');
eq(series('rule: <date>: <number>', '2026-01-15: 1\n2026-02-14: 2\n2026-03-16: 3\n2026-04-15: 4').per, 'month', 'auto per picks months for monthly data');
eq(series('rule: <date>: <number>', '2026-01-01: 1\n2026-06-01: 2\n2026-12-01: 3').per, 'quarter', 'auto per picks quarters for sparse data');
eq(series('rule: <date>: <number>', '2026-12-01: 1\n2026-12-02: 2\n2026-12-03: 3').per, 'day', 'auto per picks days for daily data');
eq(series('rule: <date> <money:amt>', '2026-12-01 $3').agg, 'sum', 'auto agg: money sums');
eq(series('rule: <date> <number:kg>', '2026-12-01 3').agg, 'avg', 'auto agg: numbers average');
eq(series('rule: <date> ran', '2026-12-01 ran').agg, 'count', 'auto agg: no number counts');
var Dk = series('kv: sleep, steps\nper: day', '## Dec 1\nsleep: 7h\nsteps: 9000\n## Dec 2\nsleep: 6h\nsteps: 4000');
eq(Dk.series.map(function (s) { return [s.name, s.yInfo.type]; }), [['steps', 'number'], ['sleep', 'duration']], 'kv series keep their own types');

// ── formatting ─────────────────────────────────────────────────────────────
eq([NC.fmtNum(1234), NC.fmtNum(12345, true), NC.fmtNum(0.5), NC.fmtNum(1234567, true), NC.fmtNum(-2.25)], ['1,234', '12.3k', '0.5', '1.2M', '-2.25'], 'fmtNum');
eq([NC.fmtDur(90), NC.fmtDur(45), NC.fmtDur(600, true), NC.fmtDur(125, true)], ['1h 30m', '45m', '10h', '2h05'], 'fmtDur');
eq([NC.fmtVal(12.5, { type: 'money', cur: '€' }), NC.fmtVal(1450, { type: 'money', cur: '$' }), NC.fmtVal(70.24, { type: 'number', unit: 'kg' }), NC.fmtVal(45, { type: 'percent' }), NC.fmtVal(450, { type: 'time' })],
  ['€12.50', '$1,450', '70.2 kg', '45%', '7:30'], 'fmtVal');
eq(NC.niceScale(0, 1750, 5), { lo: 0, hi: 2000, step: 500, dec: 0 }, 'nice scale');
eq(NC.niceScale(70.2, 76.6, 5), { lo: 70, hi: 78, step: 2, dec: 0 }, 'nice scale off zero');
eq(NC.niceScale(-7, 12, 5), { lo: -10, hi: 15, step: 5, dec: 0 }, 'nice scale across zero');
eq([NC.niceScale(0, 0.8, 5).dec, NC.niceScale(0, 0.9, 4).dec], [1, 2], 'decimals follow the step (0.2 → 1, 0.25 → 2)');
eq([NC.strW('abc'), NC.strW('日本'), NC.strW('✓'), NC.strW('😀')], [3, 4, 1, 2], 'display widths');
eq(NC.fitW('groceries', 5), 'groc…', 'fitW');

// ── renderers: exact output for small cases ────────────────────────────────
var SEQ = '1\n2\n3\n4\n5\n6\n7\n8';
eq(run('rule: <number>\ntype: spark', SEQ, 30).lines, ['▁▂▃▄▅▆▇█  8  1–8'], 'spark');
eq(run('rule: <word:fruit> <number>\ntype: hbar', 'apple 4\npear 2\nfig 1', 24).lines,
  ['apple │███████████████ 4', 'pear  │███████▌        2', 'fig   │███▊            1'], 'hbar');
eq(run('rule: <word:item> <number:delta>\ntype: hbar', 'up 4\ndown -2', 24).lines,
  ['up   │     │█████████  4', 'down │█████│          -2'], 'hbar with negatives');
eq(run('rule: <word:day> <number>\ntype: bar\nheight: 4', 'mon 4\ntue 2\nwed 1\nthu 3', 24).lines,
  ['5 ┤▂▂▂▂  3', '  │████ ▃▃▃▃  2', '  │████ ████ ▅▅▅▅  1', '0 ┤████ ████ ████ ▆▆▆▆', '  └─────────────────────', '   mon  thu  tue  wed'], 'bar (categories, value labels)');
var LN = '2026-12-01: 1\n2026-12-02: 3\n2026-12-03: 2\n2026-12-04: 4';
eq(run('rule: <date>: <number>\ntype: line\nheight: 3\nper: day', LN, 20).lines,
  ['4 ┤     ⣀⡀      ⢀⡠⠔⠊', '2 ┤ ⣀⠤⠒⠉ ⠈⠉⠑⠒⠢⠔⠊⠁', '0 ┤⠉', '  └┬──────────┬─────', '   Dec 1      Dec 3'], 'braille line');
eq(run('rule: <date>: <number>\ntype: line\nstyle: box\nheight: 3\nper: day', LN, 20).lines,
  ['4 ┤              ╭──', '2 ┤ ╭────────────╯', '0 ┤─╯', '  └┬──────────┬─────', '   Dec 1      Dec 3'], 'box line');
eq(run('rule: <number>\nagg: sum\ntype: progress\ngoal: 100', '20\n30', 30).lines, ['███████░░░░░░░ 50%  50 / 100'], 'progress');
eq(run('rule: <number>\nagg: sum\ntype: progress\ngoal: 40', '20\n30', 30).lines, ['██████████████ 125%  50 / 40 ✓'], 'progress past the goal');
eq(run('rule: <date>: <number>\nper: day\ntype: table', '2026-12-01: 1\n2026-12-02: 3', 20).lines, ['date   number', '─────────────', 'Dec 1       1', 'Dec 2       3'], 'table');
eq(run('checklist:\ntype: progress', '- [x] a\n- [ ] b\n- [x] c\n- [x] d', 30).lines, ['████████████▊░░░░ 75%  3 / 4'], 'checklist progress: the goal is every item');
eq(run('rule: <word:item> <money:cost>\nx: item\ntype: table', 'rent $1,450\nfood $115.95\ntea $9.75', 30).lines,
  ['item       cost', '───────────────', 'rent  $1,450.00', 'food    $115.95', 'tea       $9.75'], 'table money keeps cents in every row');
eq(run('rule: <date>: <number>\ntype: stats', '2026-12-01: 1\n2026-12-02: 3\n2026-12-03: 2', 30).lines,
  ['entries  3', 'total    6', 'average  2', 'median   2', 'lowest   1 · Dec 1', 'highest  3 · Dec 2', 'latest   2 · Dec 3', 'change   +1 (+100%)', 'trend    ▁█▅'], 'stats');
eq(run('rule: <number>\ntype: histogram\nbins: 2', '1\n2\n3\n4\n4', 24).lines, ['0–2 │████████▌         1', '2–4 │█████████████████ 2', '4–6 │█████████████████ 2'], 'histogram');
eq(run('rule: <date>: <number>\ntype: heatmap\nrange: last 2 weeks', '2026-12-01: 1\n2026-12-02: 3\n2026-12-07: 2\n2026-12-08: 4', 40).lines,
  ['      Dec', 'Mon   · ▒▒', '      ░░██', 'Wed · ▓▓', '    · ·', 'Fri · ·', '    · ·', '    · ·', '4 days · best 4  less ·░▒▓█ more'], 'heatmap');
eq(run('rule: <word:who> <word:what> <number>\nx: who\nseries: what\ntype: stacked', 'ann tea 2\nann coffee 3\nbob tea 1', 30).lines,
  ['ann │██████████████▓▓▓▓▓▓▓▓▓ 5', 'bob │▓▓▓▓▓                   1', '█ coffee  ▓ tea'], 'stacked (horizontal)');
eq(run('rule: <number:a> <number:b>\nx: a\ntype: scatter\nheight: 3', '1 1\n2 4\n3 9', 20).lines,
  ['10 ┤           ⠐', ' 5 ┤        ⡀', ' 0 ┤    ⠄', '   └┬───────┬──────┬', '    0       2      4'], 'scatter');
// marks: classes over the right spans
var rm = run('rule: <word:fruit> <number>\ntype: hbar', 'apple 4\npear 2', 24);
ok(rm.marks.some(function (m) { return m[0] === 0 && m[3] === 's0' && rm.lines[0].slice(m[1], m[2]).indexOf('█') === 0; }), 'bars are marked with a series class');
ok(rm.marks.some(function (m) { return m[3] === 'ax'; }), 'axes are marked');

// ── width limits ───────────────────────────────────────────────────────────
var BIG = [];
for (var bi = 0; bi < 200; bi++) BIG.push(iso(T - bi) + ' ' + ['food', 'rent', 'fun', 'travel', 'gifts', 'books', 'coffee', 'misc', 'pets', 'kids'][bi % 10] + ' ' + (bi % 17 + 1) + ' $' + (10 + (bi * 37) % 90));
var BIGT = BIG.join('\n');
var TYPES = ['line', 'bar', 'hbar', 'stacked', 'spark', 'histogram', 'heatmap', 'scatter', 'progress', 'stats', 'table'];
[16, 24, 40, 60, 100].forEach(function (cols) {
  TYPES.forEach(function (ty) {
    ['', '\nseries: cat'].forEach(function (extra) {
      var r = run('rule: <date> <word:cat> <number:n> <money:amt>\ntype: ' + ty + '\ngoal: 50' + extra, BIGT, cols);
      ok(r.status === 'ok', ty + extra + ' at ' + cols + ' cols renders (' + r.status + ' ' + (r.message || '') + ')');
      var wide = r.lines.filter(function (l) { return NC.strW(l) > cols; });
      ok(!wide.length, ty + extra + ' fits ' + cols + ' cols: ' + JSON.stringify(wide[0]));
    });
  });
});
['braille', 'box', 'blocks', 'area'].forEach(function (st) {
  var r = run('rule: <date> <word:cat> <number:n>\ntype: line\nstyle: ' + st, BIGT, 30);
  ok(r.lines.every(function (l) { return NC.strW(l) <= 30; }), 'line style ' + st + ' fits 30 cols');
});
var fw = run('rule: <date>: <number>\ntype: line\nwidth: 40', LN, 100);
ok(fw.cols === 40 && fw.lines.every(function (l) { return NC.strW(l) <= 40; }), 'a fixed width wins over the available width');
var fw2 = run('rule: <date>: <number>\ntype: line\nwidth: 120', LN, 50);
ok(fw2.lines.some(function (l) { return NC.strW(l) > 50; }), 'a fixed width may be wider than the view (it scrolls)');
var hh = run('rule: <date>: <number>\ntype: line\nheight: 5\nper: day', LN, 40);
eq(hh.lines.length, 5 + 2, 'a fixed height is kept');

// ── run: statuses, sources, bake ───────────────────────────────────────────
eq(run('type: line', 'x').status, 'empty', 'no rule → empty');
eq(run('rule: <date>: <number>', 'nothing').status, 'nodata', 'no matches → nodata');
eq(run('rule: (', 'x').status, 'error', 'broken rule → error');
var calls = [];
var rl = NC.run('source: A, B\nrule: <date>: <number>\nagg: sum\ntype: stats', function (n) { calls.push(n); return n === 'A' ? '2026-12-01: 1' : undefined; }, { today: T, rooms: ['A', 'B'] });
eq([rl.status, rl.meta.pending, rl.data.total], ['ok', ['B'], 1], 'renders what is loaded, reports what is pending');
var rmiss = NC.run('source: Nope\nrule: <date>: <number>', function () { return null; }, { today: T, rooms: ['A'] });
eq(rmiss.status, 'error', 'missing note → error');
var rg = NC.run('source: 2026-*\nrule: ran <number>\nagg: sum\ntype: stats', function (n) { return n === '2026-12-01' ? 'ran 5' : 'ran 7'; }, { today: T, rooms: ['2026-12-01', '2026-12-02', 'Other'] });
eq([rg.meta.sources, rg.data.total], [['2026-12-01', '2026-12-02'], 12], 'globs match note names; note names date their rows');
eq(NC.resolveSources(NC.parseSpec('source: this note, log'), { thisName: 'Here', rooms: ['Log', 'Here'] }).map(function (s) { return s.name; }), ['Here', 'Log'], 'this note + case-insensitive names');
var bk = run('title: Fruit\nrule: <word:fruit> <number>\ntype: hbar', 'apple 4\npear 2', 24);
eq(NC.bakeText(bk), 'Fruit\napple │███████████████ 4\npear  │███████▌        2', 'bake text');
eq(NC.summary(run('rule: <date>: <number>\nper: day', LN + '\nnoise')), '4 rows · per day · avg · 1 unmatched', 'summary');

// templates render with their own samples
NC.TEMPLATES.forEach(function (t) {
  var r = run(NC.serializeSpec(NC.templateSpec(t.id), true), t.sample(T), 60);
  ok(r.status === 'ok' && r.lines.length > 0, 'template “' + t.id + '” renders its sample');
  ok(r.meta.unmatched === 0 || t.id === 'runs' || t.id === 'words' || t.id === 'weight' || t.id === 'mood' || t.id === 'spending', 'template “' + t.id + '” sample has no stray lines');
});

// ── performance: a 5,000-line note ─────────────────────────────────────────
NC._clearCaches();
var PL = [], words = ['groceries', 'coffee', 'rent', 'books', 'dining'];
for (var pi = 0; pi < 5000; pi++) {
  var d = T - Math.floor(pi / 4);
  if (pi % 50 === 0) PL.push('## Week of ' + iso(d));
  else if (pi % 4 === 0) PL.push(iso(d) + ': ' + (70 + (pi % 13) / 10).toFixed(1) + ' kg');
  else if (pi % 4 === 1) PL.push(iso(d) + ' ' + words[pi % 5] + ' $' + (pi % 90 + 0.5).toFixed(2));
  else if (pi % 4 === 2) PL.push('- [' + (pi % 3 ? 'x' : ' ') + '] habit ' + (pi % 7));
  else PL.push('Some ordinary prose about the day, nothing to extract here at all ' + pi);
}
var PT = PL.join('\n');
var specs = [
  'rule: <date>: <number:kg>\nper: week\ntype: line',
  'rule: <date> <word:category> <money:amount>\nseries: category\nper: month\ntype: stacked',
  'rule: <date> <word:category> <money:amount>\nx: category\ntype: hbar',
  'checklist:\ntype: heatmap',
  'rule: <date> <word:category> <money:amount>\ntype: table\nper: month'
];
var times = specs.map(function (s) {
  NC._clearCaches();
  var t0 = process.hrtime.bigint();
  var r = run(s, PT, 80);
  var ms = Number(process.hrtime.bigint() - t0) / 1e6;
  ok(r.status === 'ok', 'perf spec renders: ' + s.split('\n')[0] + ' (' + r.status + ')');
  return ms;
});
var cold = Math.max.apply(null, times);
var t1 = process.hrtime.bigint();
for (var rep = 0; rep < 20; rep++) run(specs[0], PT, 80);
var warm = Number(process.hrtime.bigint() - t1) / 1e6 / 20;
// an edit: one changed line re-extracts (the per-line rule cache makes it cheap)
var PT2 = PT.replace('70.1 kg', '70.2 kg');
var t2 = process.hrtime.bigint();
run(specs[0], PT2, 80);
var edit = Number(process.hrtime.bigint() - t2) / 1e6;
ok(cold < 400, '5,000 lines extract + render cold in < 400 ms (took ' + cold.toFixed(1) + ' ms)');
ok(warm < 20, 'unchanged text re-renders from cache in < 20 ms (took ' + warm.toFixed(2) + ' ms)');
ok(edit < 150, 'an edited 5,000-line note re-renders in < 150 ms (took ' + edit.toFixed(1) + ' ms)');

// ── report ─────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(failures.length + ' of ' + checks + ' checks failed:');
  failures.forEach(function (f) { console.error('  ✗ ' + f); });
  process.exit(1);
}
console.log('notecharts: ok — ' + checks + ' checks (5,000 lines: cold ' + cold.toFixed(0) + ' ms worst, cached ' + warm.toFixed(1) + ' ms, after an edit ' + edit.toFixed(0) + ' ms)');
