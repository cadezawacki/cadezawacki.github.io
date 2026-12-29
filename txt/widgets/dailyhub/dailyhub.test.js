/* Unit tests for the Daily Hub widget's pure model: local days and midnight
 * rollover, time zones, streak math, the per-day history encoding, the shared
 * log, every adapter's reading of its widget's stored state (fixtures in the
 * exact shapes those widgets write — several produced by the widgets' own
 * engines), the synced-state merge, the combined streak and the heatmap.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/dailyhub/dailyhub.test.js */
'use strict';
var assert = require('assert');
var path = require('path');
var M = require('./dailyhub.js');

var checks = 0, failed = 0;
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); }
}
function ok(v, msg) { checks++; assert.ok(v, msg); }
function eq(a, b, msg) { checks++; assert.strictEqual(a, b, msg); }
function deq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function withTZ(tz, fn) {
  var old = process.env.TZ;
  process.env.TZ = tz;
  try { fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
}
function W(name) { return require(path.join(__dirname, '..', name)); }   // another widget's engine (no window: UI skipped)

var T = '2026-12-08';   // a Tuesday
// an env over a fake Cade.store: values are what the widgets JSON.stringify into it
function env(store, today, log) {
  return { today: today || T, log: M.normLog(log || null), json: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? JSON.parse(JSON.stringify(store[k])) : null; } };
}
function read(id, store, today, log) { return M.readOne(M.BY_ID[id], env(store, today, log)); }
function vmap(days) { var o = {}; Object.keys(days).forEach(function (k) { o[k] = days[k].v; }); return o; }

// =====================================================================================
// day keys, local days, time zones
// =====================================================================================
test('keys: validity and arithmetic across months, years, leap days', function () {
  ok(M.isKey('2026-12-08'));
  ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '26-12-08', '', null, 20261208, '2026-12-08x', '1969-12-31', '2400-01-01'].forEach(function (k) {
    eq(M.isKey(k), false, String(k));
  });
  ok(M.isKey('2028-02-29'));
  eq(M.addDays('2026-12-31', 1), '2027-01-01');
  eq(M.addDays('2028-02-28', 1), '2028-02-29');
  eq(M.addDays('2028-03-01', -1), '2028-02-29');
  eq(M.addDays(T, -400), '2025-11-03');
  eq(M.diffDays('2027-01-01', '2026-12-31'), 1);
  eq(M.diffDays(T, '2026-01-01'), 341);                 // Word Guess day number
  eq(M.diffDays(T, '2024-01-01'), 1072);                // Word Ladder day number (2024 is a leap year)
  eq(M.dow(T), 2);                                       // Tuesday
  eq(M.dow('2026-03-01'), 0);                            // Sunday
  eq(M.fromNum(M.toNum(T)), T);
  eq(M.toNum('1970-01-02'), 1);
});

test('days: the local calendar day of a moment, in different time zones', function () {
  var at = Date.UTC(2026, 11, 8, 4, 30);               // 04:30 UTC on Dec 8
  withTZ('America/Los_Angeles', function () { eq(M.dayKey(new Date(at)), '2026-12-07'); });   // 20:30 the day before
  withTZ('America/New_York', function () { eq(M.dayKey(new Date(at)), '2026-12-07'); });      // 23:30 the day before
  withTZ('UTC', function () { eq(M.dayKey(new Date(at)), T); });
  withTZ('Asia/Kolkata', function () { eq(M.dayKey(new Date(at)), T); });                    // 10:00
  withTZ('Pacific/Kiritimati', function () { eq(M.dayKey(new Date(at)), T); });              // UTC+14: 18:30
  withTZ('Pacific/Pago_Pago', function () { eq(M.dayKey(new Date(at)), '2026-12-07'); });     // UTC-11: 17:30 the day before
  // the same local wall time gives the same key whatever the zone
  ['America/Los_Angeles', 'Europe/Berlin', 'Australia/Adelaide'].forEach(function (tz) {
    withTZ(tz, function () { eq(M.dayKey(new Date(2026, 11, 8, 0, 0, 0)), T, tz); eq(M.dayKey(new Date(2026, 11, 8, 23, 59, 59, 999)), T, tz); });
  });
});

test('midnight rollover: the next local midnight, including DST days', function () {
  withTZ('America/New_York', function () {
    var a = new Date(2026, 11, 8, 23, 59, 59, 0);
    eq(M.msToMidnight(a), 1000);
    eq(M.dayKey(new Date(a.getTime() + M.msToMidnight(a))), '2026-12-09');
    eq(M.msToMidnight(new Date(2026, 11, 8, 0, 0, 0)), 864e5);
    // spring forward (Mar 8, 2026): that day is 23 hours long
    eq(M.msToMidnight(new Date(2026, 2, 8, 0, 0, 0)), 23 * 36e5);
    // fall back (Nov 1, 2026): 25 hours
    eq(M.msToMidnight(new Date(2026, 10, 1, 0, 0, 0)), 25 * 36e5);
    var mid = new Date(2026, 2, 8, 12, 0, 0);
    eq(M.dayKey(new Date(mid.getTime() + M.msToMidnight(mid))), '2026-03-09');
    eq(M.dayKey(new Date(mid.getTime() + M.msToMidnight(mid) - 1)), '2026-03-08');
  });
  withTZ('Asia/Kolkata', function () {                    // +05:30, no DST
    var a = new Date(Date.UTC(2026, 11, 8, 18, 0));       // 23:30 local
    eq(M.msToMidnight(a), 30 * 6e4);
  });
  withTZ('Australia/Lord_Howe', function () {             // a 30-minute DST shift (Oct 4, 2026)
    eq(M.msToMidnight(new Date(2026, 9, 4, 0, 0, 0)), 23.5 * 36e5);
  });
});

test('months: grids start on Sunday or Monday, cover the month, and step across years', function () {
  var g = M.monthGrid('2026-02', 0);                     // Feb 2026 starts on a Sunday: exactly 4 rows
  eq(g.length, 4);
  eq(g[0][0].key, '2026-02-01');
  eq(g[3][6].key, '2026-02-28');
  var gm = M.monthGrid('2026-02', 1);                    // Monday start: Jan 26 … Mar 8
  eq(gm[0][0].key, '2026-01-26');
  eq(gm[0][0].inMonth, false);
  eq(gm[0][6].key, '2026-02-01');
  eq(gm.length, 5);
  eq(gm[gm.length - 1][6].key, '2026-03-01');
  var d = M.monthGrid('2026-12', 0), cells = [].concat.apply([], d);
  eq(cells.filter(function (c) { return c.inMonth; }).length, 31);
  eq(cells.length % 7, 0);
  d.forEach(function (row) { eq(M.dow(row[0].key), 0); });
  eq(M.daysInMonth('2028-02'), 29);
  eq(M.daysInMonth('2026-02'), 28);
  eq(M.shiftMonth('2026-12', 1), '2027-01');
  eq(M.shiftMonth('2026-01', -1), '2025-12');
  eq(M.shiftMonth('2026-05', -17), '2024-12');
  deq(M.weekdays(1).slice(0, 2), ['Mon', 'Tue']);
  eq(M.fmtDay(T, true), 'Tue, Dec 8');
  eq(M.fmtMonth('2026-12'), 'December 2026');
});

test('formatting: times, points, weights, stars', function () {
  eq(M.fmtSecs(0), '0:00');
  eq(M.fmtSecs(65), '1:05');
  eq(M.fmtSecs(3725), '1:02:05');
  eq(M.fmtMs(95999), '1:35');
  eq(M.fmtInt(1234567), '1,234,567');
  eq(M.fmtRace(83.456), '1:23.46');
  eq(M.fmtRace(9.5), '0:09.50');
  eq(M.fmtLb(3.456), '3.46 lb');
  eq(M.fmtLb(12.34), '12.3 lb');
  eq(M.stars(2), '★★☆');
  eq(M.stars(9), '★★★');
});

// =====================================================================================
// streaks
// =====================================================================================
function set(keys, v) { var o = {}; keys.forEach(function (k) { o[k] = v == null ? 2 : v; }); return o; }
function run(last, n) { var out = []; for (var i = 0; i < n; i++) out.push(M.addDays(last, -i)); return out; }

test('streaks: current (today or still alive from yesterday), best, gaps', function () {
  deq(M.streaks({}, T), { cur: 0, best: 0, last: '' });
  eq(M.streaks(set([T]), T).cur, 1);
  eq(M.streaks(set(run(T, 5)), T).cur, 5);
  eq(M.streaks(set(run('2026-12-07', 4)), T).cur, 4);         // today still open: yesterday's run is alive
  eq(M.streaks(set(run('2026-12-06', 4)), T).cur, 0);         // a missed day breaks it
  var s = M.streaks(set(run('2026-11-20', 9).concat(run(T, 3))), T);
  eq(s.cur, 3); eq(s.best, 9); eq(s.last, T);
  // across months, years and DST dates (keys, not hours)
  eq(M.streaks(set(run('2027-01-02', 6)), '2027-01-02').cur, 6);
  eq(M.streaks(set(run('2026-03-10', 5)), '2026-03-10').cur, 5);
  // value thresholds: a failed day (1) breaks a solve streak but counts as "played"
  var mixed = set(run(T, 3)); mixed['2026-12-07'] = 1;
  eq(M.streaks(mixed, T, 2).cur, 1);
  eq(M.streaks(mixed, T, 1).cur, 3);
  // a miss today ends the solve streak at once (Word Guess and Chess Puzzles reset theirs too)
  var miss = set(run('2026-12-07', 4)); miss[T] = 1;
  eq(M.streaks(miss, T).cur, 0); eq(M.streaks(miss, T).best, 4); eq(M.streaks(miss, T, 1).cur, 5);
  // future days (another device ahead in time) count toward best only
  var fut = set(['2026-12-09', '2026-12-10', '2026-12-11']);
  eq(M.streaks(fut, T).cur, 0); eq(M.streaks(fut, T).best, 3);
  // junk is ignored
  eq(M.streaks({ 'nope': 2, '2026-02-30': 2, '2026-12-08': 'x' }, T).best, 0);
});

test('inferRun: a widget streak of n ending on a day fills those days in', function () {
  var d = { '2026-12-05': { v: 1, r: 'X/6' }, '2026-12-06': { v: 2, r: '4/6' } };
  M.inferRun(d, '2026-12-07', 4);
  deq(Object.keys(d).sort(), ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07']);
  eq(d['2026-12-05'].v, 2);                 // upgraded, result kept
  eq(d['2026-12-05'].r, 'X/6');
  eq(d['2026-12-06'].r, '4/6');
  var e = {};
  M.inferRun(e, 'bad', 3); M.inferRun(e, T, 0); M.inferRun(e, T, -2); M.inferRun(e, T, 'x');
  deq(e, {});
  M.inferRun(e, T, 1e9);
  eq(Object.keys(e).length, M.KEEP);       // capped
});

// =====================================================================================
// per-day history encoding and the shared log
// =====================================================================================
test('history: encode / decode round-trips, trims to the window, merges by max', function () {
  var m = { '2026-12-01': 2, '2026-12-03': 1, '2026-12-08': 2 };
  var s = M.encodeDays(m, T);
  eq(s, '2026-12-01:20100002');
  deq(M.decodeDays(s), m);
  eq(M.encodeDays({}, T), '');
  // older than KEEP days are dropped; tomorrow (a device ahead) is kept; values clamp
  var old = {}; old[M.addDays(T, -M.KEEP)] = 2; old[M.addDays(T, -M.KEEP + 1)] = 2; old['2026-12-09'] = 5;
  var e = M.decodeDays(M.encodeDays(old, T));
  deq(Object.keys(e).sort(), [M.addDays(T, -M.KEEP + 1), '2026-12-09']);
  eq(e['2026-12-09'], 2);
  ['', null, 5, '2026-12-01', '2026-12-01:', '2026-12-01:0123', '2026-02-30:22', 'x:22'].forEach(function (bad) { deq(M.decodeDays(bad), {}, String(bad)); });
  deq(M.mergeDays({ a: 1, b: 2 }, { a: 2, b: 1, c: 1 }), { a: 2, b: 2, c: 1 });
  // a year of history stays small
  var y = {}; for (var i = 0; i < 400; i++) y[M.addDays(T, -i)] = i % 3 ? 2 : 1;
  ok(M.encodeDays(y, T).length <= 411);
});

test('log: normalize entries the widgets write, trim old ones', function () {
  var raw = {
    wordle: { '2026-12-07': { r: 'X/6', f: 1 }, '2026-12-08': { r: '3/6' }, 'bad': { r: '1' } },
    prompts: { '2026-12-08': { r: 'lucid' } },
    sudoku: { '2026-12-08': '4:12' },
    redline: { '2026-12-08': { r: 83.4 } },
    'Bad Id': { '2026-12-08': { r: 'x' } },
    crossword: 'nope'
  };
  var L = M.normLog(raw);
  deq(L.wordle, { '2026-12-07': { v: 1, r: 'X/6' }, '2026-12-08': { v: 2, r: '3/6' } });
  deq(L.sudoku['2026-12-08'], { v: 2, r: '4:12' });
  eq(L.redline['2026-12-08'].r, '83.4');
  eq(L['Bad Id'], undefined);
  eq(L.crossword, undefined);
  deq(M.normLog(null), {});
  var cut = M.trimLog({ wordle: { '2024-01-01': { r: '2/6' }, '2026-12-08': { r: '3/6' } }, x: 5 }, T);
  deq(cut, { wordle: { '2026-12-08': { r: '3/6' } } });
  eq(M.trimLog({ wordle: { '2026-12-08': { r: '3/6' } } }, T), null);
  eq(M.trimLog(null, T), null);
});

// =====================================================================================
// adapters — one per widget, fed what that widget writes
// =====================================================================================
test('crossword: stats + progress + prefs (cade-xword-*)', function () {
  var none = read('crossword', {});
  eq(none.st, 'none'); deq(none.days, {});
  var store = {
    'cade-xword-stats': { solved: 31, tot: 3120000, best: 41000, streak: 3, max: 7, last: T, assisted: 2 },
    'cade-xword-progress': { 140: { d: 1, t: 96400, a: 0, u: 1796000000000 }, 12: { g: 'AB#  C    D    E    F   G', m: '0000000000000000000000000', t: 4000, d: 0, a: 0, u: 1 } },
    'cade-xword-prefs': { idx: 140, date: T, day: T }
  };
  var s = read('crossword', store);
  eq(s.st, 'done'); eq(s.r, '1:36'); eq(s.own.best, 7);
  deq(Object.keys(s.days).sort(), ['2026-12-06', '2026-12-07', T]);
  // in progress: today's slot has letters, stats not yet updated
  var p = read('crossword', {
    'cade-xword-stats': { solved: 30, streak: 2, max: 7, last: '2026-12-07' },
    'cade-xword-progress': { 140: { g: 'CR#  A    T              ', m: '0000000000000000000000000', t: 38000, d: 0, a: 0, u: 1 } },
    'cade-xword-prefs': { idx: 140, date: T, day: T }
  });
  eq(p.st, 'progress'); eq(p.r, '0:38');
  eq(p.days[T], undefined); eq(p.days['2026-12-07'].v, 2);
  // revealed (assisted) today's: tried, not solved
  var r = read('crossword', { 'cade-xword-progress': { 140: { d: 2, t: 120000, a: 3, u: 1 } }, 'cade-xword-prefs': { idx: 140, date: T } });
  eq(r.st, 'failed'); eq(M.chipLabel(M.BY_ID.crossword, r), 'Revealed'); eq(r.days[T].v, 1);
  // the puzzle open is an archive day: not today's
  eq(read('crossword', { 'cade-xword-progress': { 140: { d: 1, t: 1 } }, 'cade-xword-prefs': { idx: 140, date: '2026-12-01' } }).st, 'none');
  // the hook's log alone (stats from an older streak, random puzzle open)
  var l = read('crossword', { 'cade-xword-prefs': { idx: 3, date: '' } }, T, { crossword: { '2026-12-08': { r: '1:12' }, '2026-12-02': { r: '0:58' } } });
  eq(l.st, 'done'); eq(l.r, '1:12'); eq(l.days['2026-12-02'].r, '0:58');
});

test('cryptogram: daily days + the daily slot (cade-cryptogram-*), via its own normStats', function () {
  var E = W('cryptogram/cryptogram.js');
  var stats = E.normStats({
    diff: { medium: { played: 9, solved: 8, bestT: 94, bestS: 1210, clean: 3 } },
    daily: { streak: 2, best: 6, last: T, days: { '2026-11-30': { t: 140, s: 900, h: 1 }, '2026-12-07': { t: 99, s: 1100, h: 0 }, '2026-12-08': { t: 151, s: 1020, h: 2 } } },
    total: { played: 9, solved: 8, hints: 4 }
  });
  var s = read('cryptogram', { 'cade-cryptogram-stats': stats });
  eq(s.st, 'done'); eq(s.r, '2:31'); eq(s.note, '1,020 pts · 2 hints');
  eq(s.days['2026-11-30'].r, '2:20 · 900 pts');
  eq(s.own.best, 6);
  eq(M.streaks(vmap(s.days), T).cur, 2);
  // an unfinished daily slot for today (medium: 1 given letter)
  var slot = { desc: { kind: 'daily', diff: 'medium', qi: 41, seed: 12345, date: T }, g: { Q: 'E', X: 'T', M: 'A' }, hints: [], checks: 0, wrong: {}, t: 2000, done: false, score: 0, at: 1 };
  var p = read('cryptogram', { 'cade-cryptogram-daily': slot });
  eq(p.st, 'progress'); eq(p.r, '0:02');
  slot.g = { Q: 'E' }; slot.t = 1500;      // only the given letter, barely opened
  eq(read('cryptogram', { 'cade-cryptogram-daily': slot }).st, 'none');
  slot.desc.date = '2026-12-07'; slot.t = 90000;
  eq(read('cryptogram', { 'cade-cryptogram-daily': slot }).st, 'none');   // yesterday's slot
  eq(M.BY_ID.cryptogram.what(T), 'Medium quote');
  eq(M.BY_ID.cryptogram.what('2026-12-06'), 'Easy quote');                 // Sunday
  eq(M.BY_ID.cryptogram.what('2026-12-11'), 'Hard quote');                 // Friday
});

test('wordle: today\'s game + daily stats (cade-wordle-state / -stats) + its log', function () {
  var day = M.diffDays(T, M.WORDLE_EPOCH);
  var stats = { daily: { played: 40, wins: 38, streak: 5, maxStreak: 12, dist: [0, 3, 12, 14, 7, 2], lastWinDay: day }, practice: { played: 3, wins: 3, streak: 3, maxStreak: 3, dist: [0, 0, 1, 2, 0, 0], lastWinDay: null } };
  var won = read('wordle', {
    'cade-wordle-state': { daily: { day: day, guesses: ['crane', 'sloth', 'minty'], status: 'won', hard: false, counted: true }, practice: null },
    'cade-wordle-stats': stats
  });
  eq(won.st, 'done'); eq(won.r, '3/6'); eq(won.own.best, 12);
  deq(Object.keys(won.days).sort(), run(T, 5).sort());
  var lost = read('wordle', { 'cade-wordle-state': { daily: { day: day, guesses: ['a', 'b', 'c', 'd', 'e', 'f'], status: 'lost', hard: true, counted: true } } });
  eq(lost.st, 'failed'); eq(lost.r, 'X/6*'); eq(lost.days[T].v, 1); eq(M.chipLabel(M.BY_ID.wordle, lost), 'Missed');
  var prog = read('wordle', { 'cade-wordle-state': { daily: { day: day, guesses: ['crane', 'sloth'], status: 'play', hard: false, counted: false } } });
  eq(prog.st, 'progress'); eq(prog.note, '2 guesses');
  // yesterday's game still in the slot: today is not started
  eq(read('wordle', { 'cade-wordle-state': { daily: { day: day - 1, guesses: ['crane'], status: 'won' } } }).st, 'none');
  // a fresh daily (no guesses yet)
  eq(read('wordle', { 'cade-wordle-state': { daily: { day: day, guesses: [], status: 'play' } } }).st, 'none');
  // older days from the log (written by the hook), streak from the stats
  var lg = { wordle: { '2026-11-20': { r: '4/6' }, '2026-11-21': { r: 'X/6', f: 1 } } };
  var h = read('wordle', { 'cade-wordle-stats': stats }, T, lg);
  eq(h.days['2026-11-20'].v, 2); eq(h.days['2026-11-21'].v, 1);
});

test('sudoku: the daily slot + daily stats (cade-sudoku-save / -stats)', function () {
  var puz = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
  var sol = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  var slot = { mode: 'daily', level: 'medium', date: T, puz: puz, sol: sol, val: sol, notes: new Array(82).join('0,').slice(0, -1), t: 312400, mis: 1, hints: 0, hl: '', done: 1, rev: 0 };
  var st = { daily: { p: 12, w: 11, tot: 4000000, best: 250000, streak: 4, max: 9, last: T }, easy: { p: 3, w: 3 } };
  var s = read('sudoku', { 'cade-sudoku-save': { cur: 'daily', slots: { daily: slot } }, 'cade-sudoku-stats': st });
  eq(s.st, 'done'); eq(s.r, '5:12'); eq(s.note, 'Medium · 1 mistake'); eq(s.own.best, 9);
  eq(M.streaks(vmap(s.days), T).cur, 4);
  var p = JSON.parse(JSON.stringify(slot)); p.done = 0; p.val = puz.replace('0', '4'); p.t = 61000;
  var ps = read('sudoku', { 'cade-sudoku-save': { cur: 'daily', slots: { daily: p } } });
  eq(ps.st, 'progress'); eq(ps.r, '1:01');
  var fresh = JSON.parse(JSON.stringify(p)); fresh.val = puz; fresh.t = 0;
  eq(read('sudoku', { 'cade-sudoku-save': { slots: { daily: fresh } } }).st, 'none');
  var rev = JSON.parse(JSON.stringify(slot)); rev.rev = 1;
  var rs = read('sudoku', { 'cade-sudoku-save': { slots: { daily: rev } } });
  eq(rs.st, 'failed'); eq(M.chipLabel(M.BY_ID.sudoku, rs), 'Revealed');
  eq(M.BY_ID.sudoku.what(T), 'Easy today');           // Tuesday
  eq(M.BY_ID.sudoku.what('2026-12-12'), 'Expert today'); // Saturday
});

test('flowlines: daily records + parked boards (cade-flowlines-save), via its own engine', function () {
  var E = W('flowlines/flowlines.js');
  var sv = E.newSave();
  E.record(sv, 'd2026-12-06', 7, 7, 0, 64);
  E.record(sv, 'd2026-12-07', 9, 7, 1, 80);
  E.record(sv, 'd' + T, 6, 6, 0, 41);
  sv = E.normSave(JSON.parse(JSON.stringify(sv)));
  var s = read('flowlines', { 'cade-flowlines-save': sv });
  eq(s.st, 'done'); eq(s.r, '0:41'); eq(s.note, '★★★ · 6 moves');
  eq(M.streaks(vmap(s.days), T).cur, E.streak(sv, T));
  eq(s.days['2026-12-07'].r.indexOf('★'), 0);
  // in progress: the live board, or a parked one
  var p = E.newSave(); p.cur = 'd' + T; p.prog = { id: 'd' + T, paths: [[0, 1, 2], []], moves: 1, last: 0, hints: 0, t: 12 };
  eq(read('flowlines', { 'cade-flowlines-save': E.normSave(JSON.parse(JSON.stringify(p))) }).st, 'progress');
  var q = E.newSave(); q.wip['d' + T] = { id: 'd' + T, paths: [[], [5, 6, 7]], moves: 1, last: 1, hints: 0, t: 30 };
  eq(read('flowlines', { 'cade-flowlines-save': q }).st, 'progress');
  eq(read('flowlines', { 'cade-flowlines-save': E.newSave() }).st, 'none');
  eq(M.BY_ID.flowlines.what(T), '7×7 today');
});

test('wordladder: three ladders a day (cade-wordladder-save), via its own record()', function () {
  var E = W('wordladder/wordladder.js');
  var tn = M.diffDays(T, M.LADDER_EPOCH);
  eq(tn, E.dayNumber(new Date(2026, 11, 8, 12)));
  var sv = E.newSave();
  function ladder(day, solved) {
    var g = E.normGame({ n: 4, start: 'cold', end: 'warm', par: 4, day: day, diff: 'daily', rungs: solved ? ['cold', 'cord', 'card', 'ward', 'warm'] : ['cold', 'cord'], hints: 0, time: 48.2, done: true, solved: solved });
    ok(g, 'a valid game');
    E.record(sv, 'daily', g);
  }
  ladder(tn - 2, true); ladder(tn - 1, true); ladder(tn, true);
  sv = E.normSave(JSON.parse(JSON.stringify(sv)));
  var s = read('wordladder', { 'cade-wordladder-save': sv });
  eq(s.st, 'done'); eq(s.r, '1/3'); eq(s.note, '1 ladder · 2 left'); eq(s.own.best, 3);
  eq(M.streaks(vmap(s.days), T).cur, E.liveStreak(sv, tn));
  // a 5-letter ladder under way and a 3-letter one failed: in progress
  var sv2 = E.newSave();
  sv2.daily.done[tn + ':3'] = { m: 9, p: 3, h: 2, ok: false, t: 80 };
  sv2.games.daily[5] = { n: 5, start: 'stone', end: 'shore', par: 2, day: tn, diff: 'daily', rungs: ['stone', 'store'], hints: 0, undos: 0, time: 9, done: false, solved: false };
  var p = read('wordladder', { 'cade-wordladder-save': E.normSave(JSON.parse(JSON.stringify(sv2))) });
  eq(p.st, 'progress'); eq(p.r, '0/3');
  // all three tried, none solved
  var sv3 = E.newSave();
  [3, 4, 5].forEach(function (n) { sv3.daily.done[tn + ':' + n] = { m: 9, p: 3, h: 0, ok: false, t: 80 }; });
  var f = read('wordladder', { 'cade-wordladder-save': sv3 });
  eq(f.st, 'failed'); eq(f.days[T].v, 1); eq(M.chipLabel(M.BY_ID.wordladder, f), 'Not solved');
});

test('wordsearch: daily best times + the resumable game (cade-wordsearch-*)', function () {
  var E = W('wordsearch/wordsearch.js');
  var sv = E.normSave({ v: 1, best: { medium: 143 }, bestClean: {}, daily: { '2026-12-06': 160, '2026-12-07': 143, '2026-12-08': 201 }, cpu: {} });
  var s = read('wordsearch', { 'cade-wordsearch-save': sv });
  eq(s.st, 'done'); eq(s.r, '3:21');
  eq(M.streaks(vmap(s.days), T).cur, E.streak(sv.daily, E.dayNum(new Date(2026, 11, 8))));
  var game = { v: 1, pz: { v: 1, size: 12, level: 'medium', seed: 99, grid: 'ABC', words: [], theme: 'fruit', title: 'Daily · Fruit' }, mode: 'daily', found: [1, 0, 1, 0, 0, 1, 0, 0], hints: [0, 0, 0, 0, 0, 0, 0, 0], t: 63.4, penalty: 0, nHints: 0, misses: 1, day: T };
  var p = read('wordsearch', { 'cade-wordsearch-game': game });
  eq(p.st, 'progress'); eq(p.r, '3/8'); eq(p.note, '3 words found');
  game.mode = 'solo';
  eq(read('wordsearch', { 'cade-wordsearch-game': game }).st, 'none');
});

test('chesspuzzles: daily results + streak (cade-chesspuzzles-save), via its own settle()', function () {
  var H = W('chesspuzzles/chesspuzzles.js');
  var sv = H.newSave();
  H.settle(sv, { id: 4, rating: 900 }, 'daily', true, true, '2026-12-05');
  H.settle(sv, { id: 9, rating: 900 }, 'daily', false, false, '2026-12-06');
  H.settle(sv, { id: 12, rating: 900 }, 'daily', true, false, '2026-12-07');
  H.settle(sv, { id: 15, rating: 900 }, 'daily', true, true, T);
  sv = H.normSave(JSON.parse(JSON.stringify(sv)), 200);
  var s = read('chesspuzzles', { 'cade-chesspuzzles-save': sv });
  eq(s.st, 'done'); eq(s.r, 'Clean');
  eq(s.days['2026-12-06'].v, 1); eq(s.days['2026-12-07'].r, 'With help');
  eq(M.streaks(vmap(s.days), T).cur, sv.dailyStreak);
  eq(s.own.best, sv.bestDaily);
  var f = H.newSave(); H.settle(f, { id: 1 }, 'daily', false, false, T);
  var fs = read('chesspuzzles', { 'cade-chesspuzzles-save': f });
  eq(fs.st, 'failed'); eq(fs.r, ''); eq(M.chipLabel(M.BY_ID.chesspuzzles, fs), 'Missed');
  eq(M.streaks(vmap(fs.days), T).cur, 0);
});

test('prompts: only the log knows (Word of the Day writes it when today\'s word shows)', function () {
  eq(read('prompts', {}).st, 'none');
  eq(M.chipLabel(M.BY_ID.prompts, read('prompts', {})), 'Not yet');
  var s = read('prompts', {}, T, { prompts: { '2026-12-08': { r: 'lucid' }, '2026-12-07': { r: 'ardent' } } });
  eq(s.st, 'done'); eq(s.r, 'lucid'); eq(M.chipLabel(M.BY_ID.prompts, s), 'Seen');
  eq(M.streaks(vmap(s.days), T).cur, 2);
});

test('crawler: daily records in the roster + the daily run (cade-crawler-*), via its own recordDaily()', function () {
  var E = W('crawler/crawler-engine.js');
  var R = E.newRoster();
  E.recordDaily(R, { date: '2026-12-07', cls: 'knight' }, 1240, 7);
  E.recordDaily(R, { date: T, cls: 'mage' }, 880, 5);
  E.recordDaily(R, { date: T, cls: 'mage' }, 1520, 9);
  R = JSON.parse(JSON.stringify(R));
  var s = read('crawler', { 'cade-crawler-roster': R });
  eq(s.st, 'done'); eq(s.r, '1,520 pts'); eq(s.note, 'floor 9 · 2 tries');
  eq(s.days['2026-12-07'].r, '1,240 pts');
  var runSnap = { v: 1, mode: 'daily', daily: { date: T, seed: 7, cls: 'mage', mod: 'dark' }, depth: 4, w: 2, h: 1, t: '00', seen: '00' };
  var p = read('crawler', { 'cade-crawler-run-daily': runSnap });
  eq(p.st, 'progress'); eq(p.note, 'floor 4');
  var both = read('crawler', { 'cade-crawler-roster': R, 'cade-crawler-run-daily': runSnap });
  eq(both.st, 'done'); ok(/a run is going/.test(both.note));
  runSnap.daily.date = '2026-12-07';
  eq(read('crawler', { 'cade-crawler-run-daily': runSnap }).st, 'none');
});

test('deckbuilder: daily delves in the stats + a daily run (cade-deckbuilder-*), via its own normStats()', function () {
  var E = W('deckbuilder/deckbuilder.js');
  var st = E.normStats({ runs: 9, wins: 2, daily: { '2026-12-07': { score: 3100, won: false, floor: 11 }, '2026-12-08': { score: 5400, won: true, floor: 16 } } });
  var s = read('deckbuilder', { 'cade-deckbuilder-stats': st });
  eq(s.st, 'done'); eq(s.r, '5,400 pts'); eq(s.note, 'Cleared all three acts');
  var p = read('deckbuilder', { 'cade-deckbuilder-run': { seed: 5, daily: T, act: 2, floor: 7, over: false } });
  eq(p.st, 'progress'); eq(p.note, 'Act 2 · floor 7');
  eq(read('deckbuilder', { 'cade-deckbuilder-run': { seed: 5, daily: '', act: 2, floor: 7 } }).st, 'none');
});

test('fishing / redline / streetheat: the extra game dailies, via their own saves', function () {
  var F = W('fishing/fishing.js'), fs = F.newSave(); fs.daily['2026-12-07'] = 9.87; fs.daily[T] = 14.2;
  var f = read('fishing', { 'cade-fishing-save': F.normSave(JSON.parse(JSON.stringify(fs))) });
  eq(f.st, 'done'); eq(f.r, '14.2 lb'); eq(f.days['2026-12-07'].r, '9.87 lb');
  var R = W('redline/redline.js'), rs = R.newSave(); rs.best.daily = { d: T, t: 83.456 };
  var r = read('redline', { 'cade-redline-save': R.normSave(JSON.parse(JSON.stringify(rs))) });
  eq(r.st, 'done'); eq(r.r, '1:23.46');
  rs.best.daily = { d: '2026-12-07', t: 90 };
  var r2 = read('redline', { 'cade-redline-save': rs }, T, { redline: { '2026-12-01': { r: '1:31.00' } } });
  eq(r2.st, 'none'); eq(r2.days['2026-12-07'].v, 2); eq(r2.days['2026-12-01'].r, '1:31.00');
  rs.best.daily = { d: T, t: null };
  eq(read('redline', { 'cade-redline-save': rs }).st, 'none');
  var S = W('streetheat/streetheat.js'), ss = S.newSave();
  ss.daily = { d: T, best: 1840, type: 'drift' };
  eq(read('streetheat', { 'cade-streetheat-save': S.normSave(JSON.parse(JSON.stringify(ss))) }).r, '1,840 pts');
  ss.daily = { d: T, best: 142, type: 'speedtrap' };
  eq(read('streetheat', { 'cade-streetheat-save': ss }).r, '142 km/h');
  ss.daily = { d: T, best: 71.2, type: 'sprint' };
  eq(read('streetheat', { 'cade-streetheat-save': ss }).r, '1:11.20');
  ss.daily = { d: T, best: null, type: 'sprint' };
  eq(read('streetheat', { 'cade-streetheat-save': ss }).st, 'none');
});

test('autocomplete: the daily round + its streak (cade-autocomplete-save), via its own settleSolo()', function () {
  var E = W('autocomplete/autocomplete.js'), sv = E.newSave();
  ['2026-12-06', '2026-12-07', T].forEach(function (d, i) { E.settleSolo(sv, { score: 400 + i * 100, bestStreak: 3, perfects: 1, answered: 10, acc: 0.8, daily: true, date: d }); });
  sv = E.normSave(JSON.parse(JSON.stringify(sv)));
  var s = read('autocomplete', { 'cade-autocomplete-save': sv });
  eq(s.st, 'done'); eq(s.r, '600 pts');
  eq(M.streaks(vmap(s.days), T).cur, 3);
  eq(read('autocomplete', { 'cade-autocomplete-save': sv }, '2026-12-09').st, 'none');
});

test('tinyfarm: the daily gift day number + streak (cade-tinyfarm-save), via its own claimDaily()', function () {
  var E = W('tinyfarm/tinyfarm.js'), H = 36e5;
  var tzo = 300;                                                     // UTC-5: local = UTC - 5 h
  var t0 = Date.UTC(2026, 11, 6, 15) , s = E.newSave(t0, 7, tzo);
  E.claimDaily(s, t0);                                               // Dec 6, 10:00 local
  E.claimDaily(s, Date.UTC(2026, 11, 7, 23));                        // Dec 7, 18:00 local
  E.claimDaily(s, Date.UTC(2026, 11, 9, 2));                         // Dec 8, 21:00 local (Dec 9 in UTC)
  s = E.normSave(JSON.parse(JSON.stringify(s)), Date.UTC(2026, 11, 9, 2));
  var r = read('tinyfarm', { 'cade-tinyfarm-save': s });
  eq(r.st, 'done'); eq(M.chipLabel(M.BY_ID.tinyfarm, r), 'Claimed'); eq(r.r, 'day 3');
  deq(Object.keys(r.days).sort(), ['2026-12-06', '2026-12-07', T]);
  eq(r.own.best, 3);
  ok(H);
});

test('adapters: every one survives junk and empty stores', function () {
  var junk = {};
  ['cade-xword-stats', 'cade-xword-progress', 'cade-xword-prefs', 'cade-cryptogram-stats', 'cade-cryptogram-daily', 'cade-wordle-state', 'cade-wordle-stats',
    'cade-sudoku-save', 'cade-sudoku-stats', 'cade-flowlines-save', 'cade-wordladder-save', 'cade-wordsearch-save', 'cade-wordsearch-game',
    'cade-chesspuzzles-save', 'cade-crawler-roster', 'cade-crawler-run-daily', 'cade-deckbuilder-stats', 'cade-deckbuilder-run', 'cade-fishing-save',
    'cade-redline-save', 'cade-streetheat-save', 'cade-autocomplete-save', 'cade-tinyfarm-save'].forEach(function (k, i) {
    junk[k] = [5, 'x', [], { daily: 7, slots: 'x', days: null, best: 'q', stats: [] }, { daily: { days: 5, '2026-12-08': 'x' } }][i % 5];
  });
  M.ADAPTERS.forEach(function (a) {
    [{}, junk].forEach(function (st) {
      var r = read(a.id, st);
      ok(['none', 'progress', 'done', 'failed'].indexOf(r.st) >= 0, a.id);
      ok(r.days && typeof r.days === 'object', a.id);
      eq(typeof M.chipLabel(a, r), 'string');
      eq(typeof a.what(T), 'string');
    });
  });
  // a throwing store read is contained
  var boom = M.readOne(M.BY_ID.wordle, { today: T, log: {}, json: function () { throw new Error('x'); } });
  eq(boom.st, 'none');
  // ids are unique folder names, commands are set
  var ids = M.ADAPTERS.map(function (a) { return a.id; });
  eq(ids.length, new Set(ids).size);
  M.ADAPTERS.forEach(function (a) { ok(a.name && a.title && a.icon, a.id); });
  // each one opens the widget of that name
  var mods = {};
  JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules.forEach(function (e) { mods[e.id] = e; });
  M.ADAPTERS.forEach(function (a) { ok(mods[a.id], a.id + ' is in the manifest'); eq(mods[a.id].name, a.name); });
});

test('readOne: the log and today\'s status fold together', function () {
  // log says done today though the widget's slot looks in progress → done, with the log's result
  var day = M.diffDays(T, M.WORDLE_EPOCH);
  var s = read('wordle', { 'cade-wordle-state': { daily: { day: day, guesses: ['crane'], status: 'play' } } }, T, { wordle: { '2026-12-08': { r: '2/6' } } });
  eq(s.st, 'done'); eq(s.r, '2/6');
  // log says failed today, nothing else → failed
  var f = read('wordle', {}, T, { wordle: { '2026-12-08': { r: 'X/6', f: 1 } } });
  eq(f.st, 'failed'); eq(f.r, 'X/6');
  // a solved day beats a failed one for the same date
  var m = read('chesspuzzles', { 'cade-chesspuzzles-save': { daily: { '2026-12-07': 'failed' } } }, T, { chesspuzzles: { '2026-12-07': { r: 'Clean' } } });
  eq(m.days['2026-12-07'].v, 2); eq(m.days['2026-12-07'].r, 'Clean');
  // the hub's today is the widget's today: at 00:00 the old day is yesterday
  var y = read('wordsearch', { 'cade-wordsearch-save': { daily: { '2026-12-08': 150 } } }, '2026-12-09');
  eq(y.st, 'none'); eq(y.days[T].v, 2);
});

// =====================================================================================
// synced state, settings, aggregation
// =====================================================================================
function statusesFrom(store, today, log) { return M.readAll(env(store, today, log)); }

test('state: normalize / serialize round-trip, junk, unknown ids kept', function () {
  var s = M.normalize({ v: 1, t: 1790000000, vis: { deckbuilder: true, prompts: false, 'Bad!': true, crawler: 'x' }, order: ['wordle', 'nope', 'wordle', 'sudoku', 5], wk: 1,
    hist: { wordle: '2026-12-06:212', future: '2026-12-08:2', crossword: 'junk', 'BAD ID': '2026-12-08:2' } }, T);
  eq(s.t, 1790000000); eq(s.wk, 1);
  deq(s.vis, { deckbuilder: true, prompts: false });
  deq(s.order, ['wordle', 'nope', 'sudoku']);
  deq(s.hist.wordle, { '2026-12-06': 2, '2026-12-07': 1, '2026-12-08': 2 });
  deq(s.hist.future, { '2026-12-08': 2 });                 // a newer client's daily survives
  eq(s.hist.crossword, undefined);
  var back = M.normalize(JSON.parse(JSON.stringify(M.serialize(s, T))), T);
  ok(M.same(s, back, T));
  deq(M.normalize(null, T), M.emptyState());
  deq(M.normalize('x', T), M.emptyState());
  // old history is pruned on load
  var old = M.normalize({ hist: { wordle: M.addDays(T, -500) + ':22' } }, T);
  eq(old.hist.wordle, undefined);
});

test('merge: union of days, newest settings win (ties to remote)', function () {
  var a = M.normalize({ t: 100, vis: { prompts: false }, order: ['sudoku'], wk: 0, hist: { wordle: '2026-12-01:21', sudoku: '2026-12-05:2' } }, T);
  var b = M.normalize({ t: 200, vis: { fishing: true }, order: ['wordle'], wk: 1, hist: { wordle: '2026-12-01:12', flowlines: '2026-12-08:2' } }, T);
  var m = M.merge(a, b);
  deq(m.hist.wordle, { '2026-12-01': 2, '2026-12-02': 2 });
  deq(m.hist.sudoku, { '2026-12-05': 2 });
  deq(m.hist.flowlines, { '2026-12-08': 2 });
  deq(m.vis, { fishing: true }); deq(m.order, ['wordle']); eq(m.wk, 1); eq(m.t, 200);
  var m2 = M.merge(b, a);                                  // older remote: local settings stay
  deq(m2.vis, { fishing: true });
  deq(M.serialize(m, T).hist, M.serialize(m2, T).hist);    // history merge is symmetric
  var tie = M.merge(M.normalize({ t: 5, wk: 0 }, T), M.normalize({ t: 5, wk: 1 }, T));
  eq(tie.wk, 1);
  ok(!M.same(m, b, T));                                    // ours added days: push back
  ok(M.same(M.merge(b, b), b, T));
});

test('absorb: what the widgets know flows into the history once', function () {
  var st = M.emptyState();
  var sts = statusesFrom({ 'cade-wordsearch-save': { daily: { '2026-12-07': 143, '2026-12-08': 201 } }, 'cade-chesspuzzles-save': { daily: { '2026-12-08': 'failed' } } });
  ok(M.absorb(st, sts, T));
  deq(st.hist.wordsearch, { '2026-12-07': 2, '2026-12-08': 2 });
  deq(st.hist.chesspuzzles, { '2026-12-08': 1 });
  ok(!M.absorb(st, sts, T));                               // nothing new the second time
  // a widget that forgot (reset) never erases the history
  ok(!M.absorb(st, statusesFrom({}), T));
  eq(st.hist.wordsearch['2026-12-07'], 2);
  // days outside the window are ignored
  var far = {}; far.x = { days: {} }; far.x.days[M.addDays(T, -M.KEEP)] = { v: 2 }; far.x.days['2027-06-01'] = { v: 2 };
  ok(!M.absorb(st, far, T));
});

test('settings: order, move, visibility defaults (core shown, extras once played)', function () {
  var all = M.orderIds([]);
  eq(all.length, M.ADAPTERS.length);
  eq(all[0], 'crossword');
  var o = M.orderIds(['wordle', 'bogus', 'wordle', 'sudoku']);
  deq(o.slice(0, 2), ['wordle', 'sudoku']); eq(o.length, M.ADAPTERS.length);
  var mv = M.moveId(o, 'sudoku', -1);
  deq(mv.slice(0, 2), ['sudoku', 'wordle']);
  deq(M.moveId(mv, 'sudoku', -1).slice(0, 2), ['sudoku', 'wordle']);   // already first
  var last = mv[mv.length - 1];
  eq(M.moveId(mv, last, 1)[mv.length - 1], last);
  var s = M.emptyState();
  ok(M.isShown(s, 'wordle', T)); ok(!M.isShown(s, 'deckbuilder', T));
  s.hist.deckbuilder = { '2026-11-20': 2 };
  ok(M.isShown(s, 'deckbuilder', T));                        // played in the last 30 days
  s.hist.deckbuilder = { '2026-10-01': 2 };
  ok(!M.isShown(s, 'deckbuilder', T));
  ok(M.isShown(s, 'fishing', T, { fishing: { st: 'progress' } }));
  s.vis.wordle = false; s.vis.redline = true;
  ok(!M.isShown(s, 'wordle', T)); ok(M.isShown(s, 'redline', T));
  ok(!M.isShown(s, 'bogus', T));
  var ids = M.shownIds(s, T, {});
  eq(ids.indexOf('wordle'), -1); ok(ids.indexOf('redline') > 0);
});

test('combined streak: days with at least one shown daily, solved or tried', function () {
  var s = M.emptyState();
  s.hist.wordle = { '2026-12-05': 2, '2026-12-06': 1, '2026-12-08': 2 };
  s.hist.sudoku = { '2026-12-07': 2, '2026-12-08': 2, '2026-11-01': 2 };
  s.hist.fishing = { '2026-12-04': 2 };
  var c = M.combined(s, ['wordle', 'sudoku'], T);
  eq(c.cur, 4); eq(c.best, 4);                                // Dec 5–8 (a lost Word Guess still counts as a daily played)
  eq(c.days[T], 2); eq(c.days['2026-12-06'], 1);
  eq(c.total, 5);
  eq(M.combined(s, ['wordle', 'sudoku', 'fishing'], T).cur, 5); // a shown extra extends it
  eq(M.combined(s, [], T).cur, 0);
  eq(M.combined(s, ['wordle', 'sudoku'], '2026-12-10').cur, 0); // two quiet days end it
  // per-daily: solved days only, best never below the widget's own best
  var d = M.dailyStats(s, 'wordle', T, 6);
  eq(d.cur, 1); eq(d.best, 6); eq(d.total, 2); eq(d.tried, 1);
  eq(M.dailyStats(s, 'sudoku', T, 0).cur, 2);
  eq(M.dailyStats(s, 'nope', T, 0).best, 0);
});

test('today count and the heatmap aggregation', function () {
  var sts = { a: { st: 'done' }, b: { st: 'failed' }, c: { st: 'progress' }, d: { st: 'none' } };
  deq(M.todayCount(sts, ['a', 'b', 'c', 'd']), { done: 2, solved: 1, total: 4 });
  deq(M.todayCount(sts, []), { done: 0, solved: 0, total: 0 });
  eq(M.heatLevel(0, 9), 0); eq(M.heatLevel(1, 9), 1); eq(M.heatLevel(3, 9), 2); eq(M.heatLevel(6, 9), 3); eq(M.heatLevel(9, 9), 4); eq(M.heatLevel(12, 9), 4); eq(M.heatLevel(2, 0), 1);
  var counts = { '2026-12-01': 9, '2026-12-02': 3, '2026-12-08': 1, '2026-11-30': 4, '2027-01-01': 2 };
  var h = M.monthHeat(counts, '2026-12', 0, 9, T), cells = [].concat.apply([], h);
  var by = {}; cells.forEach(function (c) { by[c.key] = c; });
  eq(by['2026-12-01'].lvl, 4); eq(by['2026-12-02'].lvl, 2); eq(by[T].lvl, 1); ok(by[T].today);
  ok(by['2026-12-09'].future); ok(!by['2026-12-07'].future);
  eq(by['2026-11-30'].inMonth, false); eq(by['2026-11-30'].n, 4);  // spill-over days carry counts but sit outside the month
  deq(M.monthTotals(counts, '2026-12'), { active: 3, total: 13 });
  deq(M.monthTotals(counts, '2026-11'), { active: 1, total: 4 });
  eq(M.monthCount({ '2026-12-01': 2, '2026-12-02': 1, '2026-11-02': 2 }, '2026-12', 2), 1);
  eq(M.monthCount({ '2026-12-01': 2, '2026-12-02': 1 }, '2026-12', 1), 2);
});

test('end to end: stores → statuses → history → combined + heat', function () {
  var day = M.diffDays(T, M.WORDLE_EPOCH);
  var store = {
    'cade-wordle-state': { daily: { day: day, guesses: ['crane', 'slate', 'plate', 'elate'], status: 'won', hard: false, counted: true } },
    'cade-wordle-stats': { daily: { played: 3, wins: 3, streak: 3, maxStreak: 3, dist: [0, 0, 0, 3, 0, 0], lastWinDay: day } },
    'cade-wordsearch-save': { daily: { '2026-12-07': 140 } },
    'cade-chesspuzzles-save': { daily: { '2026-12-08': 'failed', '2026-12-06': 'clean' }, dailyStreak: 0, bestDaily: 1, lastDaily: '2026-12-06' }
  };
  var log = { prompts: { '2026-12-08': { r: 'lucid' } } };
  var st = M.emptyState(), sts = statusesFrom(store, T, log);
  M.absorb(st, sts, T);
  var ids = M.shownIds(st, T, sts);
  eq(ids.length, 10);                                        // the core dailies
  deq(M.todayCount(sts, ids), { done: 3, solved: 2, total: 10 });
  var c = M.combined(st, ids, T);
  eq(c.cur, 3); eq(c.days[T], 3); eq(c.days['2026-12-07'], 2); eq(c.days['2026-12-06'], 2);
  var cell = [].concat.apply([], M.monthHeat(c.days, '2026-12', 1, ids.length, T)).filter(function (x) { return x.key === T; })[0];
  eq(cell.n, 3); eq(cell.lvl, 2);
  // the history survives a sync round trip and a merge with an empty device
  var other = M.normalize(JSON.parse(JSON.stringify(M.serialize(st, T))), T);
  ok(M.same(M.merge(M.emptyState(), other), other, T));
});

test('registration: the widget registers under its manifest name', function () {
  var css = [], widget = null;
  global.window = { Cade: { loadCSS: function (p) { css.push(p); }, registerWidget: function (w) { widget = w; } } };
  var file = require.resolve('./dailyhub.js');
  delete require.cache[file];
  require(file);
  delete global.window;
  deq(css, ['dailyhub.css']);
  eq(widget.name, 'Daily Hub');
  eq(widget.icon, '📆');
  ok(widget.description.length <= 110);
  ok(/daily/.test(widget.tags));
  eq(typeof widget.open, 'function');
});

console.log((failed ? 'FAILED (' + failed + ') — ' : 'dailyhub: ok — ') + checks + ' checks');
if (failed) process.exitCode = 1;
