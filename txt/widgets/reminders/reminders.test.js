#!/usr/bin/env node
/* Reminders tests — run: node txt/widgets/reminders/reminders.test.js
   Covers the DOM-free parts: the doc-token spec parser (old forms unchanged), the
   quick-add natural-language parser, occurrence math (DST, month/year rollover), the
   alert engine (raise, repeat schedule and cap, Done, Snooze, Missed grouping, ext
   alerts), two devices on a fake whole-blob last-writer-wins store (claim/holdoff,
   acks clearing other devices, escalation, old clients writing without `acked`),
   the boot write gate, old-blob compatibility and the .ics export.
   Prints one summary line; exits non-zero on any failure. */
'use strict';
process.env.TZ = 'America/New_York';   // DST cases below assume US Eastern
const path = require('path');

// A fake browser global without Cade: every file must export its pure parts and stop there.
global.window = {};
const CORE = require(path.join(__dirname, 'reminders.js'));          // eager: model + engine core
const AL = require(path.join(__dirname, 'reminders-alert.js'));      // lazy: alert surfaces + alert operations
const Q = require(path.join(__dirname, 'reminders-ui.js'));          // lazy: the panel + item operations
delete global.window;
// The whole engine, as the browser has it once both lazy files are in.
const M = Object.assign({}, CORE, {
  snoozeOptions: AL.snoozeOptions, agoLabel: AL.agoLabel, hashKey: AL.hashKey, notifTag: AL.notifTag, recurLabel: Q.recurLabel,
  createEngine: (env) => Q.withItemOps(AL.withAlertOps(CORE.createEngine(env))),
});

let checks = 0;
const fails = [];
function ok(cond, name) { checks++; if (!cond) { fails.push(name); console.error('FAIL ' + name); } }
function eq(got, want, name) {
  checks++;
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { fails.push(name); console.error('FAIL ' + name + '\n   got      ' + g + '\n   expected ' + w); }
}
function D(y, mo, d, h, mi) { return new Date(y, mo - 1, d, h || 0, mi || 0).getTime(); }
function fmt(ts) { return ts == null ? null : M.dateKey(new Date(ts)) + ' ' + M.fmtHM(ts); }
const MIN = M.MIN, HOUR = M.HOUR;

// =====================================================================
// 1. Doc-token spec parser — every v2 form, unchanged
// =====================================================================
(function specParser() {
  const now = new Date(D(2026, 7, 11, 12, 0));   // Sat Jul 11 2026, 12:00
  const at = (s) => { const r = M.parseSpec(s, now); return r && r.at ? fmt(r.at) : r; };
  eq(at('2026-07-11 18:30'), '2026-07-11 18:30', 'spec: exact datetime');
  eq(at('2026-07-11T18:30'), '2026-07-11 18:30', 'spec: T separator');
  eq(at('2026-7-9 8:05'), '2026-07-09 08:05', 'spec: unpadded datetime (past stays past)');
  eq(at('2026-07-12'), '2026-07-12 09:00', 'spec: whole day → 09:00');
  eq(at('07-11 18:30'), '2026-07-11 18:30', 'spec: MM-DD this year');
  eq(at('07-10 18:30'), '2027-07-10 18:30', 'spec: MM-DD rolls to next year when past');
  eq(at('07-11 11:59'), '2026-07-11 11:59', 'spec: MM-DD within the 1-min slack stays');
  eq(at('07-11 11:58'), '2027-07-11 11:58', 'spec: MM-DD past the slack rolls');
  eq(at('18:30'), '2026-07-11 18:30', 'spec: HH:MM today');
  eq(at('11:00'), '2026-07-12 11:00', 'spec: HH:MM past → tomorrow');
  eq(at('11:59'), '2026-07-11 11:59', 'spec: HH:MM inside the 1-min slack stays today');
  eq(at('  18:30 '), '2026-07-11 18:30', 'spec: trims');
  eq(M.parseSpec('24:00', now), null, 'spec: 24:00 invalid');
  eq(M.parseSpec('9:75', now), null, 'spec: minutes > 59 invalid');
  eq(M.parseSpec('daily 08:30', now), { recur: { kind: 'daily', hh: 8, mm: 30 } }, 'spec: daily');
  eq(M.parseSpec('Daily 8:30', now), { recur: { kind: 'daily', hh: 8, mm: 30 } }, 'spec: case-insensitive');
  eq(M.parseSpec('weekdays 09:00', now), { recur: { kind: 'weekdays', hh: 9, mm: 0 } }, 'spec: weekdays');
  eq(M.parseSpec('every mon 09:00', now), { recur: { kind: 'weekly', dow: 1, hh: 9, mm: 0 } }, 'spec: every mon');
  eq(M.parseSpec('every friday 17:45', now), { recur: { kind: 'weekly', dow: 5, hh: 17, mm: 45 } }, 'spec: every friday');
  eq(M.parseSpec('every sun 7:00', now).recur.dow, 0, 'spec: sunday = 0');
  // Relative and natural forms stay out of doc tokens (they'd drift on every reload).
  ['in 20 min', 'tomorrow 9', 'tonight', 'every day 9:00', 'someday', '', 'daily'].forEach((s) => eq(M.parseSpec(s, now), null, 'spec: not a token form: ' + JSON.stringify(s)));
})();

// =====================================================================
// 2. Doc scanning (keys unchanged; datechips-written tokens)
// =====================================================================
(function scanning() {
  const now = new Date(D(2026, 7, 11, 12, 0));
  const list = [];
  M.scanText('Inbox', 'Buy milk @remind!18:30!get milk\nfoo @remind!2026-07-12\nCall @remind!daily 08:30! stand up\n@remind!2026-07-13 09:15!dentist\n@remind!someday!nope', list, now);
  eq(list.length, 4, 'scan: four valid tokens, invalid skipped');
  eq(list[0].key, 'Inbox|18:30|get milk', 'scan: key = room|spec|msg');
  eq(list[0].spec, '18:30', 'scan: spec kept for cursor placement');
  eq(list[1].msg, 'foo', 'scan: no message → rest of the line');
  eq(list[1].key, 'Inbox|2026-07-12|foo', 'scan: key with line message');
  eq(list[2].recur, { kind: 'daily', hh: 8, mm: 30 }, 'scan: recurring token');
  eq(list[2].msg, 'stand up', 'scan: message trimmed');
  eq([list[3].key, fmt(list[3].at)], ['Inbox|2026-07-13 09:15|dentist', '2026-07-13 09:15'], 'scan: datechips form YYYY-MM-DD HH:MM');
  const l2 = [];
  M.scanText('R', '@remind!2026-07-12', l2, now);
  eq(l2[0].msg, 'Reminder', 'scan: bare token → "Reminder"');
  const l3 = [];
  M.scanText('R', 'nothing to see', l3, now);
  eq(l3.length, 0, 'scan: no tokens');
})();

// =====================================================================
// 3. Occurrence math, labels, small helpers
// =====================================================================
(function occurrences() {
  const sat = new Date(D(2026, 7, 11, 12, 0));
  const daily = { kind: 'daily', hh: 13, mm: 0 }, wk = { kind: 'weekdays', hh: 9, mm: 0 }, mon = { kind: 'weekly', dow: 1, hh: 9, mm: 0 };
  eq(fmt(M.nextOccurrence(daily, sat)), '2026-07-11 13:00', 'occ: daily later today');
  eq(fmt(M.nextOccurrence({ kind: 'daily', hh: 12, mm: 0 }, sat)), '2026-07-12 12:00', 'occ: strictly after now');
  eq(fmt(M.nextOccurrence(wk, sat)), '2026-07-13 09:00', 'occ: weekdays skip the weekend');
  eq(fmt(M.nextOccurrence({ kind: 'weekly', dow: 6, hh: 12, mm: 0 }, sat)), '2026-07-18 12:00', 'occ: weekly same day, time passed → next week');
  eq(fmt(M.nextOccurrence(mon, sat)), '2026-07-13 09:00', 'occ: weekly');
  eq(M.occurrenceOn(wk, sat), null, 'occ: weekdays not on Saturday');
  eq(M.occurrenceOn(mon, sat), null, 'occ: weekly not on another day');
  eq(M.recentOccurrences({ kind: 'daily', hh: 8, mm: 0 }, sat).map(fmt), ['2026-07-11 08:00'], 'occ: recent = today');
  eq(M.recentOccurrences(daily, sat).map(fmt), ['2026-07-10 13:00'], 'occ: recent = yesterday');
  eq(M.recentOccurrences({ kind: 'daily', hh: 23, mm: 0 }, new Date(D(2026, 7, 11, 0, 30))).map(fmt), ['2026-07-10 23:00'], 'occ: recent across midnight');
  // Month / year rollover
  eq(fmt(M.nextOccurrence({ kind: 'daily', hh: 9, mm: 0 }, new Date(D(2026, 12, 31, 23, 0)))), '2027-01-01 09:00', 'occ: year rollover');
  eq(fmt(M.nextOccurrence({ kind: 'weekdays', hh: 9, mm: 0 }, new Date(D(2027, 1, 29, 18, 0)))), '2027-02-01 09:00', 'occ: Fri → Mon across a month');
  // DST (US Eastern): wall clock survives the switch
  const spring = M.nextOccurrence({ kind: 'daily', hh: 9, mm: 0 }, new Date(D(2026, 3, 7, 10, 0)));
  eq([fmt(spring), (spring - D(2026, 3, 7, 9, 0)) / HOUR], ['2026-03-08 09:00', 23], 'occ: spring forward keeps 09:00 (23 h day)');
  const fall = M.nextOccurrence({ kind: 'daily', hh: 9, mm: 0 }, new Date(D(2026, 10, 31, 10, 0)));
  eq([fmt(fall), (fall - D(2026, 10, 31, 9, 0)) / HOUR], ['2026-11-01 09:00', 25], 'occ: fall back keeps 09:00 (25 h day)');
  const gap = M.occurrenceOn({ kind: 'daily', hh: 2, mm: 30 }, new Date(D(2026, 3, 8)));
  ok(gap != null && gap > D(2026, 3, 8, 1, 59) && gap < D(2026, 3, 8, 4, 0), 'occ: a time inside the spring gap still lands that night');
  eq(M.recurLabel(mon), 'every Mon 09:00', 'label: recur');
  eq(M.recurLabel({ kind: 'weekdays', hh: 8, mm: 5 }), 'weekdays 08:05', 'label: weekdays');
  eq(M.normRecur({ kind: 'weekly', dow: 9, hh: 30, mm: -1 }), { kind: 'weekly', hh: 23, mm: 0, dow: 6 }, 'normRecur clamps');
  eq(M.normRecur({ kind: 'hourly' }), null, 'normRecur rejects unknown kinds');
  // Calendar 🔔
  const cal = M.calOccurrences({ events: [
    { id: 'e1', date: '2026-07-11', start: '14:00', notify: 10, title: 'Dentist' },
    { id: 'e2', date: '2026-07-11', start: '15:00', notify: 0, title: 'Call' },
    { id: 'e3', date: '2026-07-11', start: '15:00', title: 'No bell' },
    { id: 'e4', date: 'soon', start: '15:00', notify: 5 },
  ] });
  eq(cal.map((c) => [c.key, fmt(c.at), c.msg]), [['cal:e1', '2026-07-11 13:50', '🗓 Dentist at 14:00 (in 10 min)'], ['cal:e2', '2026-07-11 15:00', '🗓 Call at 15:00']], 'calendar: 🔔 events only, lead time applied');
  // Labels
  const n = D(2026, 12, 8, 14, 0);
  eq([M.dayLabel(D(2026, 12, 8, 20), n), M.dayLabel(D(2026, 12, 9, 1), n), M.dayLabel(D(2026, 12, 7, 23), n), M.dayLabel(D(2026, 12, 11), n), M.dayLabel(D(2027, 1, 4), n)],
    ['Today', 'Tomorrow', 'Yesterday', 'Fri 11 Dec', 'Mon 4 Jan 2027'], 'labels: day');
  eq([M.relLabel(-1), M.relLabel(30 * 1000), M.relLabel(23 * MIN), M.relLabel(125 * MIN), M.relLabel(3 * M.DAY_MS)], ['now', 'in <1 min', 'in 23 min', 'in 2 h 5 min', 'in 3 days'], 'labels: relative');
  eq([M.countdownLabel(20 * 1000), M.countdownLabel(22.5 * MIN)], ['<1m', '23m'], 'labels: chip countdown');
  // Snooze menu targets
  eq(M.snoozeOptions(n).map((o) => o.id + ' ' + fmt(o.at)), ['5m 2026-12-08 14:05', '10m 2026-12-08 14:10', '30m 2026-12-08 14:30', '1h 2026-12-08 15:00', '3h 2026-12-08 17:00', 'eve 2026-12-08 18:00', 'tom 2026-12-09 09:00'], 'snooze: options');
  ok(!M.snoozeOptions(D(2026, 12, 8, 17, 45)).some((o) => o.id === 'eve'), 'snooze: no "this evening" within 30 min of 18:00');
  // Settings, maps, items
  eq(M.normalizeSettings({ sound: 'kazoo', volume: 250, repeat: 3, escalate: 'x', notify: 0 }), { sound: 'glass', volume: 100, repeat: 2, escalate: 3, notify: false, vibrate: true }, 'settings: normalize garbage');
  eq(M.normalizeSettings({ repeat: 0, escalate: 0, volume: 0, sound: 'off' }), { sound: 'off', volume: 0, repeat: 0, escalate: 0, notify: true, vibrate: true }, 'settings: zeros are real choices');
  const map = { a: n - 1000, b: n - 3 * M.DAY_MS, c: n - 2000, d: 'x', e: -4 };
  eq(Object.keys(M.pruneTsMap(M.normalizeTsMap(map), M.SYNC_MS, 1, n)), ['a'], 'maps: prune by age, then newest-first cap');
  eq(M.normalizeItem({ id: 'a b!', at: 5, msg: 'x', snoozeOf: 'm:z', room: 'Inbox', extra: 1 }), { id: 'ab', at: 5, recur: null, msg: 'x', done: false, snoozeOf: 'm:z', room: 'Inbox' }, 'items: sanitize, keep optional fields');
  eq(M.normalizeItem({ id: 'a', msg: 'no time' }), null, 'items: no at/recur → dropped');
  eq(M.normalizeItem({ id: 'a', at: 5, recur: { kind: 'daily', hh: 9, mm: 0 } }).at, null, 'items: recurring has no at');
  const man = M.normalizeManaged({ items: [{ id: 'a', at: n }, { id: 'a', at: n + 1 }, { id: 'old', at: n - 8 * M.DAY_MS, done: true }, { id: 'oldr', recur: { kind: 'daily', hh: 9, mm: 0 }, done: true }] }, n);
  eq(man.items.map((i) => i.id), ['a', 'oldr'], 'items: dedupe ids, drop week-old done one-shots');
  eq(M.hashKey('Inbox|18:30|milk'), M.hashKey('Inbox|18:30|milk'), 'hashKey stable');
  ok(M.hashKey('a') !== M.hashKey('b') && /^cade-rem-/.test(M.notifTag('x')), 'notifTag');
})();

// =====================================================================
// 4. Quick-add parser (reminders-ui.js)
// =====================================================================
(function quickAdd() {
  function P(text, nowTs) {
    const r = Q.parseQuick(text, nowTs);
    if (!r) return null;
    const o = { msg: r.msg };
    if (r.recur) o.recur = r.recur; else o.at = fmt(r.at);
    if (r.past) o.past = true;
    return o;
  }
  const now = D(2026, 12, 8, 14, 0);   // Tue Dec 8 2026, 14:00
  // The examples from the brief
  eq(P('call mom at 6pm', now), { msg: 'call mom', at: '2026-12-08 18:00' }, 'nl: call mom at 6pm');
  eq(Q.parseQuick('in 20 min stretch', now), { msg: 'stretch', at: now + 20 * MIN }, 'nl: in 20 min (absolute)');
  eq(M.relLabel(Q.parseQuick('in 20 min stretch', now + 700).at - (now + 700)), 'in 20 min', 'nl: a sub-second start never reads "in 21 min"');
  eq(P('tomorrow 9 standup', now), { msg: 'standup', at: '2026-12-09 09:00' }, 'nl: tomorrow 9');
  eq(P('fri 17:00 submit report', now), { msg: 'submit report', at: '2026-12-11 17:00' }, 'nl: fri 17:00');
  eq(P('every mon 9:00 review', now), { msg: 'review', recur: { kind: 'weekly', hh: 9, mm: 0, dow: 1 } }, 'nl: every mon');
  eq(P('weekdays 8:30 meds', now), { msg: 'meds', recur: { kind: 'weekdays', hh: 8, mm: 30 } }, 'nl: weekdays');
  eq(P('dec 24 10am wrap gifts', now), { msg: 'wrap gifts', at: '2026-12-24 10:00' }, 'nl: dec 24 10am');
  // Past times roll forward
  eq(P('at 9:00 standup', now), { msg: 'standup', at: '2026-12-09 09:00' }, 'nl: past clock time → tomorrow');
  eq(P('dec 1 pay rent', now), { msg: 'pay rent', at: '2027-12-01 09:00' }, 'nl: past month-day → next year');
  eq(P('tue 10:00 sync', now), { msg: 'sync', at: '2026-12-15 10:00' }, 'nl: today’s weekday, time passed → next week');
  eq(P('tue 15:00 sync', now), { msg: 'sync', at: '2026-12-08 15:00' }, 'nl: today’s weekday, still ahead');
  eq(P('next tue plan', now), { msg: 'plan', at: '2026-12-15 09:00' }, 'nl: next <today> = a week out');
  eq(P('today 13:00 x', now), { msg: 'x', at: '2026-12-09 13:00' }, 'nl: today + past time → tomorrow');
  eq(P('2026-12-01 audit', now), { msg: 'audit', at: '2026-12-01 09:00', past: true }, 'nl: explicit past date is flagged, not moved');
  eq(P('tonight call dad', now), { msg: 'call dad', at: '2026-12-08 20:00' }, 'nl: tonight');
  eq(P('tonight call dad', D(2026, 12, 8, 21, 0)), { msg: 'call dad', at: '2026-12-09 20:00' }, 'nl: tonight after 20:00 → tomorrow night');
  // 12 am / pm and friends
  eq(P('12am backup', now), { msg: 'backup', at: '2026-12-09 00:00' }, 'nl: 12am = midnight');
  eq(P('12pm lunch', D(2026, 12, 8, 9, 0)), { msg: 'lunch', at: '2026-12-08 12:00' }, 'nl: 12pm = noon');
  eq(P('12:30am check', now), { msg: 'check', at: '2026-12-09 00:30' }, 'nl: 12:30am');
  eq(P('midnight deploy', now), { msg: 'deploy', at: '2026-12-09 00:00' }, 'nl: midnight');
  eq(P('noon walk', D(2026, 12, 8, 9, 0)), { msg: 'walk', at: '2026-12-08 12:00' }, 'nl: noon');
  eq(P('6p pizza', now), { msg: 'pizza', at: '2026-12-08 18:00' }, 'nl: short meridiem');
  eq(P('at 7.30pm call', now), { msg: 'call', at: '2026-12-08 19:30' }, 'nl: dotted time');
  eq(P('at 5 call', now), { msg: 'call', at: '2026-12-08 17:00' }, 'nl: bare "at 5" → soonest 5 o’clock');
  eq(P('at 1 nap', now), { msg: 'nap', at: '2026-12-09 01:00' }, 'nl: bare "at 1" after 13:00 → 01:00');
  eq(P('remind me to buy milk at 5', now), { msg: 'buy milk', at: '2026-12-08 17:00' }, 'nl: "remind me to" stripped');
  eq(P('Call Mom At 6PM', now), { msg: 'Call Mom', at: '2026-12-08 18:00' }, 'nl: case kept in the message');
  eq(P('café at 6pm', now), { msg: 'café', at: '2026-12-08 18:00' }, 'nl: non-ASCII message');
  eq(P('sit in the sun at 5pm', now), { msg: 'sit in the sun', at: '2026-12-08 17:00' }, 'nl: "sun" as a word is not Sunday');
  eq(P('sun 10:00 brunch', now), { msg: 'brunch', at: '2026-12-13 10:00' }, 'nl: "sun 10:00" is Sunday');
  eq(P('i wed her at 6pm', now), { msg: 'i wed her', at: '2026-12-08 18:00' }, 'nl: "wed" as a word');
  eq(P('sat 9 market', now), { msg: 'market', at: '2026-12-12 09:00' }, 'nl: sat + bare hour');
  // Relative
  eq(Q.parseQuick('in 1h30m laundry', now).at, now + 90 * MIN, 'nl: in 1h30m');
  eq(Q.parseQuick('in half an hour tea', now).at, now + 30 * MIN, 'nl: half an hour');
  eq(Q.parseQuick('+10m oven', now), { msg: 'oven', at: now + 10 * MIN }, 'nl: +10m');
  eq(P('in 2 days at 9 pay rent', now), { msg: 'pay rent', at: '2026-12-10 09:00' }, 'nl: in 2 days at 9');
  eq(P('in 1 week review', now), { msg: 'review', at: '2026-12-15 14:00' }, 'nl: in 1 week keeps the time of day');
  // Recurrence variants
  eq(P('every day 7:15 vitamins', now), { msg: 'vitamins', recur: { kind: 'daily', hh: 7, mm: 15 } }, 'nl: every day');
  eq(P('daily stretch', now), { msg: 'stretch', recur: { kind: 'daily', hh: 9, mm: 0 } }, 'nl: daily defaults to 09:00');
  eq(P('every fri 5 drinks', now), { msg: 'drinks', recur: { kind: 'weekly', hh: 17, mm: 0, dow: 5 } }, 'nl: bare 5 after a rule → 17:00');
  eq(P('mondays 8 gym', now), { msg: 'gym', recur: { kind: 'weekly', hh: 8, mm: 0, dow: 1 } }, 'nl: "mondays"');
  // Dates
  eq(P('feb 29 leap', now), { msg: 'leap', at: '2028-02-29 09:00' }, 'nl: Feb 29 → next leap year');
  eq(P('3/4 dentist', now), { msg: 'dentist', at: '2027-03-04 09:00' }, 'nl: m/d rolls to next year');
  eq(P('24 dec 18:00 party', now), { msg: 'party', at: '2026-12-24 18:00' }, 'nl: day-month');
  eq(P('2/30 nope', now), null, 'nl: invalid date');
  // Nothing to schedule
  eq(Q.parseQuick('buy 2 apples', now), null, 'nl: no time → null');
  eq(Q.parseQuick('   ', now), null, 'nl: blank → null');
  // Month / year rollover
  const nye = D(2026, 12, 31, 23, 30);
  eq(P('tomorrow 9 brunch', nye), { msg: 'brunch', at: '2027-01-01 09:00' }, 'nl: tomorrow across the year');
  eq(P('in 45 min toast', nye), { msg: 'toast', at: '2027-01-01 00:15' }, 'nl: minutes across the year');
  eq(P('jan 2 9am dentist', nye), { msg: 'dentist', at: '2027-01-02 09:00' }, 'nl: month-day next year');
  eq(P('in 2 days x', nye), { msg: 'x', at: '2027-01-02 23:30' }, 'nl: days across the year');
  eq(P('tomorrow 8 x', D(2027, 1, 31, 10, 0)), { msg: 'x', at: '2027-02-01 08:00' }, 'nl: tomorrow across a month');
  // DST (US Eastern)
  const pre = D(2026, 3, 7, 10, 0);   // Sat before spring forward
  const t1 = Q.parseQuick('tomorrow 9 x', pre).at;
  eq([fmt(t1), (t1 - D(2026, 3, 7, 9, 0)) / HOUR], ['2026-03-08 09:00', 23], 'nl dst: tomorrow 9 keeps the wall clock');
  eq(P('in 1 day x', pre).at, '2026-03-08 10:00', 'nl dst: in 1 day = same wall time');
  eq(P('in 24 h x', pre).at, '2026-03-08 11:00', 'nl dst: in 24 h = absolute');
  eq(P('in 1 h x', D(2026, 3, 8, 1, 30)).at, '2026-03-08 03:30', 'nl dst: in 1 h across the gap');
  const fallT = Q.parseQuick('in 1 day x', D(2026, 10, 31, 10, 0)).at;
  eq([fmt(fallT), (fallT - D(2026, 10, 31, 10, 0)) / HOUR], ['2026-11-01 10:00', 25], 'nl dst: fall back 25 h day');
  // Message cleanup
  eq(Q.cleanMsg('remind me to  call  bob at', []), 'call bob', 'cleanMsg: leading phrase and trailing connector');
})();

// =====================================================================
// 5. .ics export
// =====================================================================
(function ics() {
  const now = D(2026, 12, 8, 14, 0);
  const one = Q.toICS({ key: 'm:abc', msg: 'Wrap gifts, tape; bows', at: D(2026, 12, 24, 10, 0), room: 'Inbox' }, now);
  ok(/\r\n$/.test(one) && !/[^\r]\n/.test(one), 'ics: CRLF line endings');
  const lines = one.split('\r\n');
  eq(lines.slice(0, 2), ['BEGIN:VCALENDAR', 'VERSION:2.0'], 'ics: header');
  ok(lines.includes('DTSTART:20261224T150000Z'), 'ics: one-shot DTSTART in UTC (10:00 EST)');
  ok(lines.includes('DTSTAMP:20261208T190000Z'), 'ics: DTSTAMP');
  ok(lines.includes('SUMMARY:Wrap gifts\\, tape\\; bows'), 'ics: text escaped');
  ok(lines.includes('DESCRIPTION:Reminder from Cade.txt (Inbox)'), 'ics: description names the room');
  const a = lines.indexOf('BEGIN:VALARM'), z = lines.indexOf('END:VALARM');
  ok(a > 0 && z > a && lines.slice(a, z).includes('ACTION:DISPLAY') && lines.slice(a, z).includes('TRIGGER:PT0S'), 'ics: VALARM at start');
  eq(lines.filter((l) => /^(BEGIN|END):VEVENT$/.test(l)).length, 2, 'ics: one VEVENT');
  ok(/^UID:[a-z0-9]+-[a-z0-9]+@cade\.txt$/.test(lines.find((l) => /^UID:/.test(l))), 'ics: UID');
  eq(Q.toICS({ key: 'm:abc', msg: 'Wrap gifts, tape; bows', at: D(2026, 12, 24, 10, 0) }, now + 5000).split('\r\n').find((l) => /^UID/.test(l)), lines.find((l) => /^UID/.test(l)), 'ics: UID stable across exports');
  const rec = Q.toICS({ key: 'm:r', msg: 'Review', recur: { kind: 'weekly', dow: 1, hh: 9, mm: 0 } }, now).split('\r\n');
  ok(rec.includes('RRULE:FREQ=WEEKLY;BYDAY=MO') && rec.includes('DTSTART:20261214T090000'), 'ics: weekly rule, floating local start');
  ok(Q.toICS({ msg: 'm', recur: { kind: 'weekdays', hh: 8, mm: 30 } }, now).includes('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'), 'ics: weekdays rule');
  ok(Q.toICS({ msg: 'm', recur: { kind: 'daily', hh: 8, mm: 30 } }, now).includes('RRULE:FREQ=DAILY\r\n'), 'ics: daily rule');
  // Folding: ≤ 75 octets per physical line, never inside a character, unfolds to the original
  const long = 'Pick up 🎁 for Zoë — ' + 'très important; '.repeat(12) + '🎄'.repeat(30);
  const f = Q.toICS({ msg: long, at: D(2026, 12, 24, 10, 0) }, now);
  ok(f.split('\r\n').every((l) => Buffer.byteLength(l, 'utf8') <= 75), 'ics: folded to 75 octets');
  ok(!/�/.test(Buffer.from(f, 'utf8').toString('utf8')) && f.split('\r\n').every((l) => !/[\uD800-\uDBFF]$/.test(l)), 'ics: no split characters');
  const unfolded = f.replace(/\r\n /g, '');
  ok(unfolded.includes('SUMMARY:' + Q.icsEsc(long) + '\r\n'), 'ics: unfolds to the original summary');
})();

// =====================================================================
// Fakes for the engine: a store, and a whole-blob last-writer-wins cloud
// =====================================================================
function clone(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
function fakeStore(init) {
  const m = Object.assign({}, init || {});
  return { get: (k) => (k in m ? m[k] : null), set: (k, v) => { m[k] = String(v); }, m };
}
// Like Cade.syncedBlob: set() stamps the local copy and pushes it whole; a pull adopts a
// strictly newer server copy (and calls onChange); a newer local copy is pushed back.
function makeCloud() {
  return {
    blobs: {}, writes: 0,
    write(id, data, ts, n) { this.blobs[id] = { data: clone(data), ts, n: n || ++writeSeq }; this.writes++; },
  };
}
let devSeq = 0, writeSeq = 0;
// Copies are ordered by (time, write order): same-millisecond writes still have a winner.
function newer(a, b) { return !b || a.ts > b.ts || (a.ts === b.ts && a.n > b.n); }
function makeDevice(cloud, clock, opt) {
  opt = opt || {};
  const seq = ++devSeq;
  const store = fakeStore(opt.store);
  const copies = {}, dirty = {};
  const ids = ['reminders', 'reminders-fired'];
  if (opt.synced !== false) ids.forEach((id) => { if (cloud.blobs[id]) copies[id] = clone(cloud.blobs[id]); });
  const dev = { name: opt.name || 'dev' + seq, store, copies, active: opt.active !== false, writable: opt.writable !== false, docs: opt.docs || [], cal: null, rings: [], cleared: [] };
  function blob(id) {
    return {
      get: () => clone(copies[id] ? copies[id].data : null),
      set: (v) => { copies[id] = { data: clone(v), ts: clock.t, n: ++writeSeq }; dirty[id] = true; },
    };
  }
  dev.engine = M.createEngine({
    now: () => clock.t, store,
    itemsBlob: blob('reminders'), firedBlob: blob('reminders-fired'),
    calData: () => dev.cal, docs: () => dev.docs,
    isActive: () => dev.active, canWrite: () => dev.writable,
    onRing: (list, info) => dev.rings.push({ t: clock.t, keys: list.map((a) => a.key), repeat: info.repeat, fresh: info.fresh.length }),
    onCleared: (keys, why) => dev.cleared.push({ keys: keys.slice(), why }),
  });
  dev.push = () => ids.forEach((id) => {
    if (!dirty[id]) return;
    delete dirty[id];
    if (newer(copies[id], cloud.blobs[id])) cloud.write(id, copies[id].data, copies[id].ts, copies[id].n);
  });
  dev.pull = () => ids.forEach((id) => {
    const s = cloud.blobs[id];
    if (!s) return;
    const mine = copies[id];
    if (newer(s, mine)) {
      copies[id] = clone(s);
      if (id === 'reminders') dev.engine.absorbItems(clone(s.data)); else dev.engine.absorbFired(clone(s.data));
    } else if (newer(mine, s)) dirty[id] = true;   // server holds an older copy: put ours back
  });
  dev.sync = () => { dev.push(); dev.pull(); dev.push(); };
  dev.check = () => dev.engine.check();
  dev.ringKeys = () => dev.rings.reduce((a, r) => a.concat(r.keys), []);
  return dev;
}
function syncAll() { const devs = Array.from(arguments); for (let i = 0; i < 3; i++) devs.forEach((d) => d.sync()); }

// =====================================================================
// 6. Alert state machine (one device)
// =====================================================================
(function stateMachine() {
  const clock = { t: D(2026, 12, 8, 9, 0) };
  const cloud = makeCloud();
  const A = makeDevice(cloud, clock, { name: 'A' });
  const E = A.engine;
  eq(E.settings(), M.DEFAULTS, 'engine: default settings');
  const it = E.addItem({ at: D(2026, 12, 8, 9, 30), msg: 'Stretch' });
  ok(it && it.id && !it.done, 'engine: addItem');
  const key = 'm:' + it.id;
  eq(A.copies.reminders.data.items.map((x) => x.id), [it.id], 'engine: item written to the synced blob');
  eq(E.upcoming().map((r) => r.key), [key], 'engine: upcoming');
  eq(E.check(), D(2026, 12, 8, 9, 30), 'engine: next wake = due time');
  eq(A.rings.length, 0, 'engine: nothing rings early');
  clock.t = D(2026, 12, 8, 9, 30);
  E.check();
  eq(A.rings, [{ t: clock.t, keys: [key], repeat: false, fresh: 1 }], 'engine: rings at the due time');
  const al = E.alert(key);
  ok(al && !al.missed && al.rings === 1 && !al.elsewhere, 'engine: alert raised, not missed');
  ok(E.items()[0].done === true, 'engine: managed one-shot flagged done when it rings');
  eq(A.copies['reminders-fired'].data.fired[key], clock.t, 'engine: fired key published');
  eq(E.nextWake(), D(2026, 12, 8, 9, 32), 'engine: next ring in `repeat` (2) minutes');
  clock.t += MIN; E.check();
  eq(A.rings.length, 1, 'engine: no ring between repeats');
  clock.t += MIN; E.check();
  eq(A.rings.length, 2, 'engine: second ring after 2 min');
  ok(A.rings[1].repeat === true && A.rings[1].fresh === 0, 'engine: repeat ring flagged');
  for (let i = 0; i < 20; i++) { clock.t += 2 * MIN; E.check(); }
  eq(A.rings.length, M.RING_CAP, 'engine: rings stop at the cap (10)');
  eq(E.alerts().length, 1, 'engine: the card stays after the cap');
  eq(E.nextWake(), null, 'engine: nothing left to wake for');
  E.done(key);
  eq(E.alerts().length, 0, 'engine: Done clears the alert');
  ok(E.isAcked(key), 'engine: Done acks');
  eq(A.cleared[A.cleared.length - 1], { keys: [key], why: 'here' }, 'engine: cleared here');
  ok(A.copies['reminders-fired'].data.acked[key] > 0, 'engine: ack published');
  clock.t += 5 * MIN; E.check();
  eq(E.alerts().length, 0, 'engine: acked alert never comes back');

  // Snooze → a managed one-shot that rings again
  clock.t = D(2026, 12, 8, 10, 0);
  const it2 = E.addItem({ at: clock.t, msg: 'Water plants', room: 'Garden' });
  E.check();
  const k2 = 'm:' + it2.id;
  ok(!!E.alert(k2), 'snooze: ringing');
  const snz = E.snooze(k2, D(2026, 12, 8, 10, 10));
  ok(snz && snz.snoozeOf === k2 && snz.msg === 'Water plants' && snz.room === 'Garden' && fmt(snz.at) === '2026-12-08 10:10', 'snooze: item with snoozeOf, same message and room');
  ok(!E.alert(k2) && E.isAcked(k2), 'snooze: original acked and cleared');
  const up = E.upcoming().filter((r) => r.snoozeOf === k2);
  eq(up.map((r) => r.key), ['m:' + snz.id], 'snooze: shows in upcoming');
  eq(E.past().filter((r) => r.key === k2).map((r) => [r.status, fmt(r.snoozedTo)]), [['snoozed', '2026-12-08 10:10']], 'snooze: past row says snoozed until');
  clock.t = D(2026, 12, 8, 10, 10);
  const before = A.rings.length;
  E.check();
  eq(A.rings.slice(before).map((r) => r.keys), [['m:' + snz.id]], 'snooze: rings again at the new time');
  E.doneAll();
  eq(E.alerts().length, 0, 'doneAll clears');

  // Item edits
  clock.t = D(2026, 12, 8, 11, 0);
  const it3 = E.addItem({ at: D(2026, 12, 8, 15, 0), msg: 'Call bank' });
  const same = E.updateItem(it3.id, { msg: 'Call the bank' });
  ok(same.id === it3.id && same.msg === 'Call the bank', 'edit: message-only keeps the id');
  const moved = E.updateItem(it3.id, { at: D(2026, 12, 8, 16, 0) });
  ok(moved.id !== it3.id && !E.items().some((x) => x.id === it3.id) && fmt(moved.at) === '2026-12-08 16:00', 'edit: schedule change → fresh id');
  const rec = E.updateItem(moved.id, { recur: { kind: 'daily', hh: 7, mm: 0 } });
  ok(rec.recur && rec.at === null, 'edit: to recurring drops at');
  const gone = E.deleteItem(rec.id);
  ok(gone && !E.items().some((x) => x.id === rec.id), 'delete');
  ok(E.restoreItem(gone) && E.items().some((x) => x.id === rec.id), 'undo delete restores the same item');
  E.deleteItem(rec.id);
  // Deleting a ringing reminder dismisses it
  const it4 = E.addItem({ at: clock.t, msg: 'Now' });
  E.check();
  ok(!!E.alert('m:' + it4.id), 'delete-ringing: raised');
  E.deleteItem(it4.id);
  ok(!E.alert('m:' + it4.id) && E.isAcked('m:' + it4.id), 'delete-ringing: acked');
  // Past 24 h and its ✕
  const pastKeys = E.past().map((r) => r.key);
  ok(pastKeys.includes(key) && E.past().find((r) => r.key === key).status === 'done', 'past: done row');
  E.dismissPast(key);
  ok(!E.past().some((r) => r.key === key), 'past: dismissed row hidden');
  ok(JSON.parse(A.store.get(M.KEYS.dismissed))[key] > 0, 'past: dismissed in cade-reminders-dismissed');

  // Repeat off
  E.setSettings({ repeat: 0 });
  eq(JSON.parse(A.store.get(M.KEYS.settings)).repeat, 0, 'settings persisted');
  const it5 = E.addItem({ at: clock.t + MIN, msg: 'Once' });
  clock.t += MIN; E.check();
  const n5 = A.rings.length;
  clock.t += 10 * MIN; E.check();
  eq(A.rings.length, n5, 'repeat off: one ring only');
  // Reload keeps the alert (and its ring count)
  const A2 = M.createEngine({ now: () => clock.t, store: A.store, itemsBlob: { get: () => A.copies.reminders.data, set() {} }, firedBlob: { get: () => A.copies['reminders-fired'].data, set() {} }, docs: () => [], isActive: () => true });
  const back = A2.alert('m:' + it5.id);
  ok(back && back.rings === 1, 'reload: alert restored from cade-reminders-active');
  ok(!A2.alert(key), 'reload: acked alerts are not restored');
  const r2 = [];
  const A3 = M.createEngine({ now: () => clock.t, store: A.store, itemsBlob: { get: () => A.copies.reminders.data, set() {} }, firedBlob: { get: () => A.copies['reminders-fired'].data, set() {} }, docs: () => [], isActive: () => true, onRing: (l) => r2.push(l) });
  A3.check();
  eq(r2.length, 0, 'reload: no duplicate ring of an alert that already rang');
  // Old alerts expire quietly
  clock.t += 8 * M.DAY_MS; A3.check();
  eq(A3.alerts().length, 0, 'TTL: week-old alerts expire');
})();

(function missedAndSources() {
  // Launch at 12:00 with things that came due while every copy was closed
  const clock = { t: D(2026, 12, 8, 12, 0) };
  const cloud = makeCloud();
  cloud.write('reminders', { items: [
    { id: 'early', at: D(2026, 12, 8, 7, 0), msg: 'Early' },
    { id: 'justnow', at: D(2026, 12, 8, 11, 58), msg: 'Just now' },
    { id: 'tooold', at: D(2026, 12, 7, 23, 0), msg: 'Too old' },
    { id: 'daily', recur: { kind: 'daily', hh: 8, mm: 0 }, msg: 'Meds' },
    { id: 'later', at: D(2026, 12, 8, 18, 0), msg: 'Later' },
  ] }, 1);
  const docs = [];
  M.scanText('Inbox', 'standup @remind!daily 11:59!standup', docs, new Date(clock.t));
  const A = makeDevice(cloud, clock, { docs });
  A.cal = { events: [{ id: 'ev', date: '2026-12-08', start: '12:05', notify: 5, title: 'Lunch' }] };
  A.check();
  const list = A.engine.alerts();
  eq(list.map((a) => [a.key, a.missed]), [
    ['m:justnow', false],
    ['Inbox|daily 11:59|standup@2026-12-08', false],
    ['cal:ev', false],
    ['m:early', true],
    ['m:daily@2026-12-08', true],
  ], 'missed: due now first, then missed (each by time); >12 h old never fires');
  eq(A.rings.length, 1, 'missed: one combined ring');
  clock.t += 2 * MIN; A.check();
  eq(A.rings[1].keys.sort(), ['Inbox|daily 11:59|standup@2026-12-08', 'cal:ev', 'm:justnow'].sort(), 'missed: repeats skip missed alerts');
  // Next day the recurring doc token fires under a new key
  A.engine.doneAll();
  clock.t = D(2026, 12, 9, 11, 59); A.check();
  ok(!!A.engine.alert('Inbox|daily 11:59|standup@2026-12-09'), 'recurring: next day, new key');
})();

(function backgroundAndFrom() {
  // One device, tab in the background: it holds for HOLDOFF_MS, then rings — on time, not "missed"
  const T = D(2026, 12, 8, 9, 0);
  const clock = { t: T - MIN };
  const A = makeDevice(makeCloud(), clock, { active: false });
  const it = A.engine.addItem({ at: T, msg: 'Background' });
  const k = 'm:' + it.id;
  clock.t = T; A.check();
  ok(!A.engine.alert(k) && A.engine._state().holds[k], 'background: holds first');
  eq(A.engine.nextWake(), T + M.HOLDOFF_MS, 'background: wakes when the holdoff ends');
  clock.t = T + M.HOLDOFF_MS + 20 * 1000; A.check();
  const a = A.engine.alert(k);
  ok(a && !a.missed, 'background: rings after the holdoff, not marked missed');
  clock.t += 2 * MIN; A.check();
  eq(A.ringKeys().length, 2, 'background: repeats like any other');
  // A tab that wasn't running when it came due: missed
  const B = makeDevice(makeCloud(), clock, { active: false });
  const it2 = B.engine.addItem({ at: clock.t - 30 * MIN, msg: 'While closed' });
  B.check();
  clock.t += M.HOLDOFF_MS; B.check();
  ok(B.engine.alert('m:' + it2.id).missed, 'closed when due → missed');
  // Recurring items don't ring for slots before they were set up
  const C = makeDevice(makeCloud(), { t: D(2026, 12, 8, 20, 0) }, {});
  const cc = C.engine;
  const r = cc.addItem({ recur: { kind: 'daily', hh: 8, mm: 30 }, msg: 'Meds' });
  ok(r.from === D(2026, 12, 8, 20, 0), 'from: stamped on new recurring items');
  C.check();
  ok(!cc.alerts().length && !cc.past().some((x) => x.id === r.id), 'from: this morning’s slot neither rings nor shows as missed');
  const C2 = makeDevice(makeCloud(), { t: D(2026, 12, 9, 8, 30) }, { store: C.store.m });
  C2.engine.absorbItems({ items: cc.items() });
  C2.check();
  ok(!!C2.engine.alert('m:' + r.id + '@2026-12-09'), 'from: the next slot rings');
  ok(M.normalizeItem({ id: 'x', at: 5, from: 9 }).from === undefined && M.normalizeItem({ id: 'x', recur: { kind: 'daily', hh: 1, mm: 0 }, from: 9 }).from === 9, 'from: kept on recurring items only');
  eq([M.agoLabel(20 * 1000), M.agoLabel(25 * MIN), M.agoLabel(2 * HOUR + 5 * MIN), M.agoLabel(30 * HOUR), M.agoLabel(3 * M.DAY_MS)], ['just now', '25 min ago', '2 h ago', 'a day ago', '3 days ago'], 'agoLabel');
})();

(function extAlerts() {
  const clock = { t: D(2026, 12, 8, 8, 0) };
  const A = makeDevice(makeCloud(), clock);
  const E = A.engine;
  const calls = [];
  E.raiseExt({ id: 'dose-1', icon: '💊', title: 'Vitamin D', body: '1 tablet', source: 'Meds', doneLabel: 'Mark taken', snoozeLabel: 'Later', onDone: () => calls.push('done'), onSnooze: (t) => calls.push('snooze ' + fmt(t)) });
  E.check();
  let a = E.alert('ext:dose-1');
  ok(a && a.ext && a.doneLabel === 'Mark taken' && a.snoozeLabel === 'Later' && a.source === 'Meds' && a.icon === '💊', 'ext: raised with labels');
  eq(A.rings.map((r) => r.keys), [['ext:dose-1']], 'ext: rings like a reminder');
  E.raiseExt({ id: 'dose-1', title: 'Vitamin D (2nd)', doneLabel: 'Mark taken', onDone: () => calls.push('done2') });
  E.check();
  eq([E.alerts().length, E.alert('ext:dose-1').msg, A.rings.length], [1, 'Vitamin D (2nd)', 1], 'ext: same id updates in place, no re-chime');
  clock.t += 2 * MIN; E.check();
  eq(A.rings.length, 2, 'ext: repeats on the shared schedule');
  E.done('ext:dose-1');
  eq([calls, E.alerts().length], [['done2'], 0], 'ext: Done calls the latest onDone');
  ok(!E.isAcked('ext:dose-1'), 'ext: never written to the synced maps');
  E.raiseExt({ id: 'dose-2', title: 'B12', onSnooze: (t) => calls.push('snooze ' + fmt(t)) });
  const items0 = E.items().length;
  eq(E.snooze('ext:dose-2', D(2026, 12, 8, 8, 30)), null, 'ext: snooze returns no item');
  eq([calls[1], E.items().length], ['snooze 2026-12-08 08:30', items0], 'ext: snooze hands the time to the caller');
  E.raiseExt({ id: 'dose-3', title: 'Iron' });
  ok(E.clearExt('dose-3') && !E.alert('ext:dose-3'), 'ext: clear removes it');
  eq(A.cleared[A.cleared.length - 1], { keys: ['ext:dose-3'], why: 'here' }, 'ext: clear reports the key (closes its notification)');
  ok(!E.clearExt('nope'), 'ext: clear of an unknown id is a no-op');
  eq(A.copies['reminders-fired'] || null, null, 'ext: nothing published');
})();

// =====================================================================
// 7. Two devices on the LWW cloud
// =====================================================================
(function twoDevices() {
  const T = D(2026, 12, 8, 9, 0);
  const clock = { t: T - 10 * MIN };
  const cloud = makeCloud();
  const A = makeDevice(cloud, clock, { name: 'A', active: true });
  const B = makeDevice(cloud, clock, { name: 'B', active: false });
  const it = A.engine.addItem({ at: T, msg: 'Standup' });
  const key = 'm:' + it.id;
  syncAll(A, B);
  eq(B.engine.items().map((x) => x.id), [it.id], '2dev: item synced');
  // Claim: A (in use) fires at once; B (background) holds
  clock.t = T;
  A.check(); B.check();
  eq([A.ringKeys(), B.ringKeys()], [[key], []], '2dev: active device fires, background holds');
  ok(!!B.engine._state().holds[key], '2dev: B holding');
  syncAll(A, B);
  ok(!B.engine._state().holds[key] && B.engine.isFired(key), '2dev: claim absorbed, hold dropped');
  clock.t = T + 2 * MIN; B.check();
  eq(B.ringKeys(), [], '2dev: no duplicate after the holdoff');
  // Escalation: unacknowledged for 3 min → B raises it too, labeled elsewhere
  clock.t = T + 3 * MIN; B.check();
  const ba = B.engine.alert(key);
  ok(ba && ba.elsewhere && B.ringKeys().length === 1, '2dev: escalates after the threshold, marked elsewhere');
  ok(!ba.missed, '2dev: an escalated alert is not "missed" (it rang on time elsewhere), so it repeats');
  clock.t = T + 5 * MIN; B.check();
  eq(B.ringKeys().length, 2, '2dev: escalated alert repeats');
  // Ack on A clears B
  A.engine.done(key);
  syncAll(A, B);
  ok(!B.engine.alert(key), '2dev: Done on A clears B');
  ok(B.cleared.some((c) => c.why === 'elsewhere' && c.keys.includes(key)), '2dev: B told why (elsewhere → close notifications)');
  clock.t += 10 * MIN; A.check(); B.check();
  ok(!A.engine.alert(key) && !B.engine.alert(key), '2dev: stays cleared');

  // Snooze on B clears A, and A sees the snooze item
  const it2 = A.engine.addItem({ at: clock.t, msg: 'Laundry' });
  const k2 = 'm:' + it2.id;
  A.active = false; B.active = true;
  syncAll(A, B);
  A.check(); B.check();
  ok(B.engine.alert(k2) && !A.engine.alert(k2), '2dev: B (now active) fires, A holds');
  syncAll(A, B);
  clock.t += 3 * MIN; A.check();
  ok(A.engine.alert(k2) && A.engine.alert(k2).elsewhere, '2dev: A escalates');
  const sn = B.engine.snooze(k2, clock.t + 10 * MIN);
  syncAll(A, B);
  ok(!A.engine.alert(k2), '2dev: snooze on B clears A');
  ok(A.engine.upcoming().some((r) => r.key === 'm:' + sn.id && r.snoozeOf === k2), '2dev: snooze item visible on A');
  clock.t += 10 * MIN; A.check(); B.check();
  eq([!!A.engine.alert('m:' + sn.id), !!B.engine.alert('m:' + sn.id)], [false, true], '2dev: snoozed reminder fires once, on the active device');
  syncAll(A, B);
  B.engine.done('m:' + sn.id);
  syncAll(A, B);

  // Both in the background: both hold, and both fire after the holdoff (dedupe never eats a reminder)
  A.active = B.active = false;
  const it3 = A.engine.addItem({ at: clock.t + MIN, msg: 'Both away' });
  syncAll(A, B);
  clock.t += MIN; A.check(); B.check();
  ok(!A.engine.alert('m:' + it3.id) && !B.engine.alert('m:' + it3.id), '2dev: both hold');
  clock.t += M.HOLDOFF_MS; A.check();
  syncAll(A, B);   // A's claim lands before B's next tick
  B.check();
  eq([!!A.engine.alert('m:' + it3.id), B.engine.alert('m:' + it3.id)], [true, null], '2dev: first to fire claims it; the other absorbs');
  A.engine.done('m:' + it3.id);
  syncAll(A, B);

  // Escalation off
  B.engine.setSettings({ escalate: 0 });
  A.active = true;
  const it4 = A.engine.addItem({ at: clock.t + MIN, msg: 'No escalate' });
  syncAll(A, B);
  clock.t += MIN; A.check(); B.check(); syncAll(A, B);
  clock.t += 20 * MIN; B.check();
  ok(A.engine.alert('m:' + it4.id) && !B.engine.alert('m:' + it4.id), '2dev: escalation off → only the first device');
  A.engine.done('m:' + it4.id);
  syncAll(A, B);
  B.engine.setSettings({ escalate: 3 });

  // A device that starts after the fire never escalates it (the `since` guard)
  const it5 = A.engine.addItem({ at: clock.t + MIN, msg: 'Before C' });
  syncAll(A, B);
  clock.t += MIN; A.check(); syncAll(A, B);
  clock.t += MIN;
  const C = makeDevice(cloud, clock, { name: 'C', active: false });
  clock.t += 10 * MIN; C.check();
  ok(!C.engine.alert('m:' + it5.id), '2dev: a newly started device does not escalate older fires');
  A.engine.done('m:' + it5.id);
  syncAll(A, B, C);
})();

(function oldClients() {
  const T = D(2026, 12, 8, 9, 0);
  const clock = { t: T - 10 * MIN };
  const cloud = makeCloud();
  const A = makeDevice(cloud, clock, { name: 'A', active: true });
  const B = makeDevice(cloud, clock, { name: 'B', active: false });
  const C = makeDevice(cloud, clock, { name: 'C', active: false });
  const it = A.engine.addItem({ at: T, msg: 'Pay rent' });
  const key = 'm:' + it.id;
  syncAll(A, B, C);
  clock.t = T; A.check(); syncAll(A, B, C);
  A.engine.done(key);
  A.sync(); B.sync();   // C misses this copy
  ok(B.engine.isAcked(key), 'old: B saw the ack');
  // A v2 client unions `fired` and writes the blob back without `acked`
  clock.t += 30 * 1000;
  const v2 = clone(cloud.blobs['reminders-fired'].data);
  v2.fired['Inbox|18:00|v2 token'] = clock.t;
  cloud.write('reminders-fired', { fired: v2.fired }, clock.t);
  ok(!('acked' in cloud.blobs['reminders-fired'].data), 'old: the server copy lost `acked`');
  C.pull();
  clock.t = T + 4 * MIN; C.check();
  ok(!!C.engine.alert(key), 'old: C (never saw the ack) escalates the unacked fire');
  B.pull();
  ok(!B.engine.alert(key), 'old: B keeps its local ack, no resurrection');
  B.push();
  ok(cloud.blobs['reminders-fired'].data.acked && cloud.blobs['reminders-fired'].data.acked[key] > 0, 'old: B repairs the server copy');
  ok(cloud.blobs['reminders-fired'].data.fired['Inbox|18:00|v2 token'] > 0, 'old: the v2 client’s claim survives the repair');
  C.pull();
  ok(!C.engine.alert(key) && C.cleared.some((c) => c.why === 'elsewhere'), 'old: repair clears C');
  clock.t += 5 * MIN; A.check(); B.check(); C.check();
  ok(!A.engine.alert(key) && !B.engine.alert(key) && !C.engine.alert(key), 'old: converged, nothing ringing');
  // Prune: two days later the ack ages out of the synced map, and the occurrence is long past grace
  clock.t = T + 49 * HOUR;
  const it2 = A.engine.addItem({ at: clock.t, msg: 'Fresh' });
  A.check(); syncAll(A, B, C);
  B.check(); C.check();
  const srv = cloud.blobs['reminders-fired'].data;
  ok(!(key in srv.acked) && !(key in srv.fired), 'old: acked/fired pruned after 48 h');
  ok(![A, B, C].some((d) => d.engine.alert(key)), 'old: a pruned key never resurrects (outside the 12 h grace)');
  ok(srv.fired['m:' + it2.id] > 0, 'old: fresh claims still flow');
  // Pre-split clients kept `fired` on the items blob
  const legacy = makeCloud();
  legacy.write('reminders', { items: [{ id: 'leg', at: T + 49 * HOUR, msg: 'Legacy', done: false }], fired: { 'm:leg': T + 49 * HOUR } }, 1);
  const L = makeDevice(legacy, clock);
  L.check();
  ok(L.engine.isFired('m:leg') && !L.engine.alert('m:leg'), 'old: legacy `fired` on the items blob is honored');
  // A v2 device's local fired map
  const docs = [];
  M.scanText('Inbox', 'milk @remind!' + M.fmtHM(clock.t) + '!milk', docs, new Date(clock.t));
  const V = makeDevice(makeCloud(), clock, { docs, store: { [M.KEYS.fired]: JSON.stringify({ [docs[0].key]: clock.t - 1000 }) } });
  V.check();
  ok(!V.engine.alert(docs[0].key), 'old: v2 local cade-reminders-fired still dedupes');
  eq(V.copies['reminders-fired'] ? Object.keys(V.copies['reminders-fired'].data.fired) : [], [], 'old: nothing published without a new fire');
  V.engine.addItem({ at: clock.t, msg: 'x' }); V.check();
  ok(V.copies['reminders-fired'].data.fired[docs[0].key] > 0, 'old: recent local fires re-enter the synced union');
  // Garbage in the synced maps
  const G = makeCloud();
  G.write('reminders-fired', { fired: { a: 'x', b: -1, '': 5 }, acked: [1, 2] }, 1);
  const g = makeDevice(G, clock);
  ok(!g.engine.isFired('a') && !g.engine.isFired('b'), 'old: garbage map values ignored');
  // Items blob written by us still reads in a v2-shaped normalizer (extra fields ignored)
  const ours = A.copies.reminders.data.items[0];
  ok(['id', 'at', 'recur', 'msg', 'done'].every((k) => k in ours), 'old: items keep the v2 shape');
})();

(function writeGate() {
  const T = D(2026, 12, 8, 9, 0);
  const clock = { t: T - 5 * MIN };
  const cloud = makeCloud();
  const A = makeDevice(cloud, clock, { name: 'A' });
  A.engine.addItem({ at: T + HOUR, msg: 'From A' });
  A.sync();
  // A fresh device boots offline-first: its first writes must wait for the first pull
  const D2 = makeDevice(cloud, clock, { name: 'fresh', synced: false, writable: false });
  const mine = D2.engine.addItem({ at: T + 2 * HOUR, msg: 'From the fresh device' });
  eq(D2.copies.reminders || null, null, 'gate: nothing written before the sync settles');
  eq(D2.engine._state().pendingOps.length, 1, 'gate: op queued');
  D2.pull();
  eq(D2.engine.items().map((x) => x.msg).sort(), ['From A', 'From the fresh device'], 'gate: queued op rides on the pulled copy');
  D2.writable = true;
  D2.engine.flush();
  D2.push();
  eq(cloud.blobs.reminders.data.items.map((x) => x.msg).sort(), ['From A', 'From the fresh device'], 'gate: flush writes the union, nothing clobbered');
  // A fire while gated publishes on flush
  D2.writable = false;
  const it = D2.engine.addItem({ at: T, msg: 'Gated fire' });
  clock.t = T; D2.check();
  ok(D2.engine._state().pendingPub, 'gate: publish pending');
  D2.writable = true; D2.engine.flush();
  ok(D2.copies['reminders-fired'].data.fired['m:' + it.id] === T, 'gate: claim published on flush');
  ok(mine, 'gate: addItem returned the item');
})();

(function bootSplit() {
  // The eager file holds the engine core only; the lazy files add their operations, once.
  const env = () => ({ now: () => D(2026, 12, 8, 9, 0), store: fakeStore(), itemsBlob: { get: () => null, set() {} }, firedBlob: { get: () => null, set() {} }, docs: () => [] });
  const core = CORE.createEngine(env());
  ['check', 'ack', 'addItem', 'upcoming', 'next', 'alerts', 'absorbFired', 'absorbItems', 'flush', 'settings'].forEach((f) => ok(typeof core[f] === 'function', 'core engine has ' + f));
  ['done', 'snooze', 'doneAll', 'raiseExt', 'clearExt', 'resolve', 'past', 'updateItem', 'deleteItem', 'dismissPast'].forEach((f) => ok(!(f in core), 'core engine leaves ' + f + ' to the lazy files'));
  ['snoozeOptions', 'agoLabel', 'notifTag', 'recurLabel'].forEach((f) => ok(!(f in CORE), 'eager file leaves ' + f + ' out'));
  const snz = AL.withAlertOps(core);
  ok(snz === core && AL.withAlertOps(core).snooze === core.snooze, 'withAlertOps: adds to the same engine, once');
  ok(Q.withItemOps(core) === core && typeof core.past === 'function', 'withItemOps: adds the panel operations');
  // A CadeAlerts alert raised through the lazily added operation rings through the core.
  const rings = [];
  const e2 = AL.withAlertOps(CORE.createEngine(Object.assign(env(), { onRing: (l) => rings.push(l.map((a) => a.key)) })));
  e2.raiseExt({ id: 'x', title: 'Lazy', onDone() {} });
  e2.check();
  eq(rings, [['ext:x']], 'ext alert added by the lazy ops rings via the core check');
  // Boot weight: the eager file stays small (the alert surfaces and the panel load on demand).
  const fs = require('fs');
  const kb = fs.statSync(path.join(__dirname, 'reminders.js')).size / 1024;
  ok(kb < 42, 'eager reminders.js is ' + kb.toFixed(1) + ' KB (budget 42 KB)');
})();

// =====================================================================
const line = fails.length ? 'reminders: FAILED ' + fails.length + ' of ' + checks + ' checks' : 'reminders: ok — ' + checks + ' checks';
console.log(line);
process.exit(fails.length ? 1 : 0);
