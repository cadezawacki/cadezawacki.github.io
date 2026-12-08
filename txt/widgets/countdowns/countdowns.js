/* Countdowns for Cade.txt — big cards counting down to (or up from) the dates
 * that matter: trips, birthdays ("turns 30"), anniversaries, paydays, the
 * weekend, "days since I quit".
 *
 * A card has a title, an emoji, a color (the app's pastel workspace palette),
 * a date with an optional time and time zone, a repeat (once, yearly,
 * monthly, weekly), a direction (count down, or count up "since") and how to
 * show the count: auto, days, weeks + days, ticking d h m s, or workdays
 * left; "only count weekdays" skips the weekend in day counts.
 *
 * TIME. Dates are 'YYYY-MM-DD' keys; day arithmetic runs on them through UTC,
 * so DST and travel never shift a day. A card without a zone floats: it means
 * the date (and time) wherever you are. A card with an IANA zone means the
 * wall clock there: its "today" is the date in that zone, and its instant is
 * found with Intl (a time skipped by a DST jump moves forward by the gap; a
 * repeated one is the first). Day counts are calendar days; d h m s is real
 * elapsed time, so a spring-forward night makes 47 hours of two days.
 *
 * OCCURRENCES. A repeating card counts to its next occurrence on or after
 * today (never before its own date): yearly keeps the month and day (Feb 29
 * falls on Feb 28 in other years), monthly keeps the day (the 31st becomes the
 * last day of shorter months), weekly keeps the weekday. On the day the card
 * says "today" — all day, even after its time — and moves on the next day. A
 * one-off countdown that has passed is archived automatically (it keeps
 * counting "days ago" until deleted, or turns into a count-up).
 *
 * STORAGE. Cade.syncedBlob('countdowns') is whole-blob last-write-wins in core,
 * so this module merges per card: a card's content and its pin / order carry
 * separate edit times (u, pu); deletions leave tombstones; the settings have
 * their own. A local shadow copy catches edits that a remote copy overwrote
 * while the widget wasn't loaded. Blob shape (v1):
 *   { v: 1, cfg: { we: 'ss' | 'fs' | 's', u },
 *     cards: [ { id, t, e, col, d: 'YYYY-MM-DD', tm: 'HH:MM' | '', tz, rep: 'n' | 'y' | 'm' | 'w',
 *                up: 0 | 1, un: 'auto' | 'd' | 'w' | 's' | 'wd', wdo: 0 | 1, yk: 'age' | 'anniv' | '',
 *                rem: 0 | 1, pin: 0 | 1, o, c, u, pu } ],
 *     gone: { <id>: secs } }
 *
 * LIVE LINES. "Insert live line" writes `🏖️ 12 days until Lisbon trip @countdown!<id>`
 * into the note. While this module is loaded it rewrites the text before such
 * a tag in the open note when the day changes, on a room switch and when a
 * card is edited (one small edit through Cade.roomsApi.write, so it is undoable).
 *
 * REMINDERS. "Remind me on the day" shows a notification (when the browser
 * allows them) at 9:00 on the day — or at the event's time if that is earlier
 * — while the app is open; otherwise a toast. The panel also shows a gentle
 * note about what is today and tomorrow.
 *
 * FILES. This entry holds the DOM-free Model (exported for countdowns.test.js),
 * the background work (reminders, live lines) and the registration; the panel
 * and the focus view live in countdowns-ui.js (+ countdowns.css), loaded on the
 * first open. So the module stays cheap if it is loaded at boot.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5, HOUR = 36e5, MIN = 6e4;
    var MAX_CARDS = 200;
    var GONE_KEEP = 400 * 86400;            // tombstones kept (seconds)
    var PALETTE = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple', 'gray'];
    var UNITS = ['auto', 'd', 'w', 's', 'wd'];
    var REPEATS = ['n', 'y', 'm', 'w'];
    var YKINDS = ['age', 'anniv', ''];
    var WEEKENDS = { ss: [0, 6], fs: [5, 6], s: [0] };
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
    var MARK = '@countdown!';
    var MARK_RE = /@countdown!([A-Za-z0-9_-]{1,24})/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }
    function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }

    // ---- day keys ------------------------------------------------------------
    function utcOf(y, mo, d) { var t = new Date(0); t.setUTCFullYear(y, mo - 1, d); return t.getTime(); }
    // A key's UTC midnight in ms (NaN when it isn't a real date).
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1000 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
      var t = utcOf(y, mo, d);
      return new Date(t).getUTCDate() === d ? t : NaN;
    }
    function fromMs(t) {
      var d = new Date(t);
      return pad4(d.getUTCFullYear()) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function keyOf(y, mo, d) { return pad4(y) + '-' + p2(mo) + '-' + p2(d); }
    function isKey(k) { return !isNaN(toMs(k)); }
    function ymdOf(k) { return { y: +k.slice(0, 4), m: +k.slice(5, 7), d: +k.slice(8, 10) }; }
    function addDays(k, n) { return fromMs(toMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }   // a − b
    function dow(k) { return ((Math.floor(toMs(k) / DAY) + 4) % 7 + 7) % 7; }  // 1970-01-01 was a Thursday
    function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
    function dim(y, m) { return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
    function isTime(s) { return typeof s === 'string' && TIME_RE.test(s); }
    // Month m (1-12) of year y plus `n` months, day clamped to that month.
    function addMonthsClamp(y, m, d, n) {
      var idx = y * 12 + (m - 1) + n, yy = Math.floor(idx / 12), mm = idx - yy * 12 + 1;
      return keyOf(yy, mm, Math.min(d, dim(yy, mm)));
    }

    // ---- zones ----------------------------------------------------------------
    // '' = floating (the device's own clock). Offsets are minutes east of UTC.
    var dtfs = {};
    function dtf(tz) {
      if (own(dtfs, tz)) return dtfs[tz];
      var f = null;
      try {
        f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric',
          day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      } catch (e) { f = null; }
      dtfs[tz] = f;
      return f;
    }
    function validZone(tz) { return typeof tz === 'string' && tz.length > 0 && tz.length < 64 && /^[A-Za-z0-9_+\/-]+$/.test(tz) && !!dtf(tz); }
    function partsIn(tz, ms) {
      if (!tz) {
        var l = new Date(ms);
        return { y: l.getFullYear(), m: l.getMonth() + 1, d: l.getDate(), h: l.getHours(), mi: l.getMinutes(), s: l.getSeconds() };
      }
      var f = dtf(tz);
      if (!f) return partsIn('', ms);
      var parts = f.formatToParts(new Date(ms)), v = {};
      for (var i = 0; i < parts.length; i++) v[parts[i].type] = parts[i].value;
      return { y: +v.year, m: +v.month, d: +v.day, h: +v.hour % 24, mi: +v.minute, s: +v.second };
    }
    function offsetAt(tz, ms) {
      if (!tz || !dtf(tz)) return -new Date(ms).getTimezoneOffset();
      var p = partsIn(tz, ms);
      var asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
      return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / MIN);
    }
    function dayIn(tz, ms) { var p = partsIn(tz, ms); return keyOf(p.y, p.m, p.d); }
    // Wall-clock date + 'HH:MM' in a zone → UTC ms. Skipped times (a DST gap)
    // move forward by the gap; repeated ones (fall back) take the first.
    function wallToMs(k, hhmm, tz) {
      var t0 = toMs(k);
      if (isNaN(t0)) return NaN;
      var h = 0, mi = 0;
      if (isTime(hhmm)) { h = +hhmm.slice(0, 2); mi = +hhmm.slice(3, 5); }
      var guess = t0 + h * HOUR + mi * MIN;
      var oA = offsetAt(tz, guess - DAY), oB = offsetAt(tz, guess + DAY);
      var tA = guess - oA * MIN, tB = guess - oB * MIN;
      var okA = offsetAt(tz, tA) === oA, okB = offsetAt(tz, tB) === oB;
      if (okA && okB) return Math.min(tA, tB);
      if (okA) return tA;
      if (okB) return tB;
      return tA;
    }
    function zoneCity(tz) {
      if (!tz) return '';
      if (tz === 'UTC' || tz === 'Etc/UTC' || tz === 'Etc/GMT') return 'UTC';
      var s = tz.split('/').pop().replace(/_/g, ' ');
      return s;
    }
    function fmtOffset(min) {
      if (!min) return 'GMT';
      var a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
      return 'GMT' + (min < 0 ? '−' : '+') + h + (m ? ':' + p2(m) : '');
    }

    // ---- formatting -------------------------------------------------------------
    function fmtTime(hhmm, h12) {
      if (!isTime(hhmm)) return '';
      var h = +hhmm.slice(0, 2), m = hhmm.slice(3, 5);
      if (!h12) return hhmm;
      return (h % 12 || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM');
    }
    // 'Sat, Jan 2' · with the year: 'Sat, Jan 2, 2027'.
    function fmtDate(k, year) {
      if (!isKey(k)) return '';
      var o = ymdOf(k);
      return DOW[dow(k)] + ', ' + MON[o.m - 1] + ' ' + o.d + (year ? ', ' + o.y : '');
    }
    function fmtDateShort(k, year) {
      if (!isKey(k)) return '';
      var o = ymdOf(k);
      return MON[o.m - 1] + ' ' + o.d + (year ? ', ' + o.y : '');
    }
    function ordinal(n) {
      var t = n % 100, s = t >= 11 && t <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
      return n + s;
    }

    // ---- small sanitizers ----------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/@countdown!/gi, '@countdown ').replace(/\s+/g, ' ').trim(), max);
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }
    function num(v, def) { return typeof v === 'number' && isFinite(v) ? v : def; }
    function flag(v) { return v === true || v === 1 || v === '1'; }
    function hash(s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h.toString(36);
    }
    function sortObj(o) {
      var out = {}, ks = Object.keys(o).sort();
      for (var i = 0; i < ks.length; i++) out[ks[i]] = o[ks[i]];
      return out;
    }

    // ---- weekdays ---------------------------------------------------------------------
    function weekendOf(cfg) { return WEEKENDS[cfg && cfg.we] || WEEKENDS.ss; }
    // Days k with a < k ≤ b that aren't weekend days (0 when b ≤ a).
    function weekdaysBetween(a, b, we) {
      var n = diffDays(b, a);
      if (!(n > 0)) return 0;
      we = we || WEEKENDS.ss;
      var full = Math.floor(n / 7), c = full * (7 - we.length), w = dow(a);
      for (var i = full * 7 + 1; i <= n; i++) if (we.indexOf((w + i) % 7) === -1) c++;
      return c;
    }
    // Workdays left: today (when it is one) up to the day before the event.
    function workdaysLeft(today, occ, we) { return weekdaysBetween(addDays(today, -1), addDays(occ, -1), we); }

    // Calendar difference from → to (from ≤ to): whole years, months, then days,
    // with month ends clamped (Jan 31 + 1 month = Feb 28).
    function ymd(from, to) {
      if (!(toMs(from) <= toMs(to))) return { y: 0, m: 0, d: 0 };
      var a = ymdOf(from), b = ymdOf(to);
      var months = (b.y - a.y) * 12 + (b.m - a.m);
      if (months > 0 && addMonthsClamp(a.y, a.m, a.d, months) > to) months--;
      var anchor = addMonthsClamp(a.y, a.m, a.d, months);
      return { y: Math.floor(months / 12), m: months % 12, d: diffDays(to, anchor) };
    }
    function ymdWords(o) {
      var p = [];
      if (o.y) p.push(plural(o.y, 'year'));
      if (o.m) p.push(plural(o.m, 'month'));
      if (o.d || !p.length) p.push(plural(o.d, 'day'));
      return p.join(', ');
    }
    function weeksWords(n) {
      var w = Math.floor(n / 7), d = n % 7, p = [];
      if (w) p.push(plural(w, 'week'));
      if (d || !w) p.push(plural(d, 'day'));
      return p.join(', ');
    }
    function dhms(ms) {
      var s = Math.max(0, Math.floor(Math.abs(ms) / 1000));
      return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
    }
    function hmWords(ms) {
      var t = dhms(ms), p = [];
      if (t.d) p.push(t.d + 'd');
      if (t.d || t.h) p.push(t.h + 'h');
      p.push(t.m + 'm');
      return p.join(' ');
    }

    // ---- occurrences --------------------------------------------------------------------
    // Yearly: the month/day in year y (Feb 29 → Feb 28 in other years).
    function yearlyIn(base, y) { var o = ymdOf(base); return keyOf(y, o.m, Math.min(o.d, dim(y, o.m))); }
    // The occurrence on or after `today` (and never before the card's own date);
    // null for a one-off that has passed.
    function nextOcc(card, today) {
      var d = card.d;
      if (!isKey(d) || !isKey(today)) return null;
      var from = today > d ? today : d, f = ymdOf(from), c;
      switch (card.rep) {
        case 'y':
          c = yearlyIn(d, f.y);
          return c >= from ? c : yearlyIn(d, f.y + 1);
        case 'm':
          var day = ymdOf(d).d;
          c = keyOf(f.y, f.m, Math.min(day, dim(f.y, f.m)));
          return c >= from ? c : addMonthsClamp(f.y, f.m, day, 1);
        case 'w':
          return addDays(from, (dow(d) - dow(from) + 7) % 7);
        default:
          return today > d ? null : d;
      }
    }
    // The occurrence before `occ` (null when that would be before the card's date).
    function prevOcc(card, occ) {
      var d = card.d, o = ymdOf(occ), p = null;
      if (card.rep === 'y') p = yearlyIn(d, o.y - 1);
      else if (card.rep === 'm') p = addMonthsClamp(o.y, o.m, ymdOf(d).d, -1);
      else if (card.rep === 'w') p = addDays(occ, -7);
      return p && p >= d ? p : null;
    }
    function targetMs(card, k) { return wallToMs(k || card.d, card.tm, card.tz); }
    function yearNumber(card, occ) {
      if (card.rep !== 'y' || !card.yk) return 0;
      var n = +occ.slice(0, 4) - +card.d.slice(0, 4);
      return n > 0 ? n : 0;
    }

    // Where a card stands at `now`:
    //   kind  'future' (counting down) · 'today' (its day) · 'past' (a one-off
    //         that has gone) · 'up' (counting up) · 'soon' (a count-up not started)
    //   today the date in the card's zone · occ the occurrence counted to/from
    //   days  calendar days away (future / soon), since (up), ago (past); 0 today
    //   ms    target − now (negative once it has passed) · at the target instant
    //   n     the year number (age / anniversary) for yearly cards, else 0
    //   prog  share of the wait done (0–1, null when unknown)
    function status(card, now) {
      var today = dayIn(card.tz, now), at, occ, r;
      if (card.up) {
        at = targetMs(card, card.d);
        if (today < card.d) r = { kind: 'soon', occ: card.d, days: diffDays(card.d, today) };
        else r = { kind: 'up', occ: card.d, days: diffDays(today, card.d) };
      } else {
        occ = nextOcc(card, today);
        if (occ === null) { occ = card.d; at = targetMs(card, occ); r = { kind: 'past', occ: occ, days: diffDays(today, occ) }; }
        else {
          at = targetMs(card, occ);
          r = { kind: occ === today ? 'today' : 'future', occ: occ, days: diffDays(occ, today) };
        }
      }
      r.today = today;
      r.at = at;
      r.ms = at - now;
      r.timed = isTime(card.tm);
      r.n = card.up ? 0 : yearNumber(card, r.occ);
      r.prog = null;
      if (r.kind === 'future') {
        var prev = prevOcc(card, r.occ), from = prev ? targetMs(card, prev) : (card.c ? card.c * 1000 : NaN);
        if (from < at) r.prog = Math.max(0, Math.min(1, (now - from) / (at - from)));
      }
      return r;
    }
    // Round-number days and whole years of a count-up ('100 days', '2 years').
    function milestone(card, st) {
      if (st.kind !== 'up' || st.days <= 0) return '';
      var a = ymdOf(card.d), t = ymdOf(st.today), yrs = t.y - a.y;
      if (yrs > 0 && yearlyIn(card.d, t.y) === st.today) return plural(yrs, 'year');
      if (st.days % 100 === 0) return st.days + ' days';
      return '';
    }

    // ---- what to show ------------------------------------------------------------------------
    // → { segs: [{ n, u }], label, words, tick }
    //   segs  the big value (u = a unit letter after the number, '' for one plain number)
    //   label the micro-label under it · words for sentences ("12 days")
    //   tick  true when the value changes every second
    function display(card, st, cfg, opts) {
      var un = card.un, we = weekendOf(cfg), coarse = opts && opts.coarse, n, t;
      if (coarse && un === 's') un = 'd';
      if (st.kind === 'today') {
        var lbl = 'It’s today';
        if (st.timed) lbl = st.ms > 0 ? 'in ' + hmWords(st.ms) : 'it’s on';
        return { segs: [{ n: 'Today', u: '' }], label: lbl, words: 'today', tick: false };
      }
      if (st.kind === 'past') {
        return { segs: [{ n: String(st.days), u: '' }], label: st.days === 1 ? 'day ago' : 'days ago', words: plural(st.days, 'day') + ' ago', tick: false };
      }
      var up = st.kind === 'up';
      if (un === 's') {
        t = dhms(st.ms);
        return {
          segs: [{ n: String(t.d), u: 'd' }, { n: p2(t.h), u: 'h' }, { n: p2(t.m), u: 'm' }, { n: p2(t.s), u: 's' }],
          label: up ? 'so far' : 'to go', words: hmWords(st.ms), tick: true,
        };
      }
      if (un === 'wd') {
        n = up ? weekdaysBetween(addDays(st.occ, -1), addDays(st.today, -1), we) : workdaysLeft(st.today, st.occ, we);
        return { segs: [{ n: String(n), u: '' }], label: up ? (n === 1 ? 'workday' : 'workdays') : (n === 1 ? 'workday left' : 'workdays left'), words: plural(n, 'workday'), tick: false };
      }
      if (un === 'w') {
        var w = Math.floor(st.days / 7), d = st.days % 7, segs = [];
        if (w) segs.push({ n: String(w), u: 'w' });
        if (d || !w) segs.push({ n: String(d), u: 'd' });
        return { segs: segs, label: up ? 'since' : 'to go', words: weeksWords(st.days), tick: false };
      }
      // auto / days
      if (card.wdo) {
        n = up ? weekdaysBetween(st.occ, st.today, we) : weekdaysBetween(st.today, st.occ, we);
        return { segs: [{ n: String(n), u: '' }], label: n === 1 ? 'weekday' : 'weekdays', words: plural(n, 'weekday'), tick: false };
      }
      if (un === 'auto' && up && st.days === 0 && st.timed && st.ms <= 0) {
        t = dhms(st.ms);
        return { segs: [{ n: String(t.h), u: 'h' }, { n: p2(t.m), u: 'm' }], label: 'so far', words: hmWords(st.ms), tick: false };
      }
      if (un === 'auto' && st.kind === 'future' && st.days === 1 && !up) {
        return { segs: [{ n: '1', u: '' }], label: 'day · tomorrow', words: '1 day', tick: false };
      }
      return { segs: [{ n: String(st.days), u: '' }], label: st.days === 1 ? 'day' : 'days', words: plural(st.days, 'day'), tick: false };
    }

    function yearSuffix(card, st) {
      if (!st.n) return '';
      return card.yk === 'age' ? 'turns ' + st.n : ordinal(st.n) + ' anniversary';
    }
    // "12 days until Lisbon trip" · "Mom’s birthday is today! (turns 60)" ·
    // "152 days since I quit" · "Lisbon trip was 3 days ago".
    function phrase(card, st, cfg, opts) {
      var title = card.t || 'Countdown', ys = yearSuffix(card, st), dsp = display(card, st, cfg, opts);
      var tail = ys ? ' (' + ys + ')' : '';
      switch (st.kind) {
        case 'today': return title + ' is today!' + tail;
        case 'past': return title + ' was ' + dsp.words;
        case 'up': return dsp.words + ' since ' + title;
        default: return dsp.words + ' until ' + title + tail;
      }
    }
    // "Sat, Jan 2, 2027 · 8:00 AM Lisbon"
    function whenLine(card, occ, h12, year) {
      var s = fmtDate(occ, year);
      if (isTime(card.tm)) s += ' · ' + fmtTime(card.tm, h12);
      if (card.tz) s += (isTime(card.tm) ? ' ' : ' · ') + zoneCity(card.tz);
      return s;
    }
    function repeatLabel(card) {
      var d = ymdOf(card.d);
      switch (card.rep) {
        case 'y': return 'Every year on ' + MON[d.m - 1] + ' ' + d.d;
        case 'm': return d.d >= 29 ? 'Every month on the ' + ordinal(d.d) + ' (or the last day)' : 'Every month on the ' + ordinal(d.d);
        case 'w': return 'Every ' + DOWL[dow(card.d)];
        default: return 'Once';
      }
    }
    // List / quote / heading markers at the start of a line.
    var PRE_RE = /^(\s*(?:(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d{1,9}[.)]\s+|#{1,6}\s+|>\s?)\s*)*)/;
    // A live line always starts with a glyph that can't pass for a list or
    // heading marker, so the next refresh finds the same prefix.
    function lineLead(card) {
      var e = card.e;
      return e && !PRE_RE.exec(e + ' x')[1].length ? e : '⏳';
    }
    function lineBody(card, now, cfg, live) {
      var st = status(card, now), lead = live ? lineLead(card) : card.e;
      return (lead ? lead + ' ' : '') + phrase(card, st, cfg, { coarse: live });
    }
    function liveLine(card, now, cfg) { return lineBody(card, now, cfg, true) + ' ' + MARK + card.id; }
    // Plain words for “Insert text”: “12 days until Lisbon trip”.
    function plainLine(card, now, cfg) { return phrase(card, status(card, now), cfg, {}); }
    function shareText(card, now, cfg, h12) {
      var st = status(card, now);
      return lineBody(card, now, cfg, false) + ' — ' + whenLine(card, st.occ, h12, true);
    }

    // Rewrite every live line in `text` (outside ``` fences): the part before
    // the tag is the card's sentence; list / quote / heading markers before it
    // and anything after the tag are kept. Unknown ids are left alone.
    function refreshText(text, st, now) {
      if (typeof text !== 'string' || text.indexOf(MARK) === -1) return { text: text, changed: 0 };
      var lines = text.split('\n'), changed = 0, fence = false, byId = {};
      st.cards.forEach(function (c) { byId[c.id] = c; });
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (/^\s*```/.test(line)) { fence = !fence; continue; }
        if (fence || line.length > 2000 || line.indexOf(MARK) === -1) continue;
        var m = MARK_RE.exec(line);
        if (!m || !own(byId, m[1])) continue;
        var pre = PRE_RE.exec(line)[1];
        if (pre.length > m.index) pre = '';
        var nl = pre + lineBody(byId[m[1]], now, st.cfg, true) + ' ' + m[0] + line.slice(m.index + m[0].length);
        if (nl !== line) { lines[i] = nl; changed++; }
      }
      return { text: changed ? lines.join('\n') : text, changed: changed };
    }
    function hasLines(text) { return typeof text === 'string' && MARK_RE.test(text); }
    // Editor changes that turn `a` into `b` when only whole lines changed in
    // place (what refreshText does): one change per line, trimmed to the part
    // that differs so a caret elsewhere on the line stays put. Null if the
    // line counts differ.
    function lineChanges(a, b) {
      var la = a.split('\n'), lb = b.split('\n'), out = [], pos = 0;
      if (la.length !== lb.length) return null;
      for (var i = 0; i < la.length; i++) {
        var x = la[i], y = lb[i];
        if (x !== y) {
          var p = 0, n = Math.min(x.length, y.length);
          while (p < n && x.charCodeAt(p) === y.charCodeAt(p)) p++;
          var q = 0;
          while (q < n - p && x.charCodeAt(x.length - 1 - q) === y.charCodeAt(y.length - 1 - q)) q++;
          // never split a surrogate pair
          if (p > 0 && /[\ud800-\udbff]/.test(x.charAt(p - 1))) p--;
          if (q > 0 && /[\udc00-\udfff]/.test(x.charAt(x.length - q))) q--;
          out.push({ from: pos + p, to: pos + x.length - q, insert: y.slice(p, y.length - q) });
        }
        pos += x.length + 1;
      }
      return out;
    }

    // Where a line lands: on the cursor's line when it is blank, else after it.
    // → { from, to, insert, cursor } (cursor = offset of the end inside insert).
    function insertPlan(lineText, lineFrom, lineTo, block) {
      if (!/\S/.test(lineText)) return { from: lineFrom, to: lineTo, insert: block, cursor: block.length };
      return { from: lineTo, to: lineTo, insert: '\n' + block, cursor: 1 + block.length };
    }

    // ---- home: sections and order ---------------------------------------------------------------
    function byOrder(a, b) { return a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function byTitle(a, b) { var x = a.t.toLowerCase(), y = b.t.toLowerCase(); return x < y ? -1 : x > y ? 1 : (a.id < b.id ? -1 : 1); }
    // → { pinned, upcoming, counting, past } of { card, st }. Pinned keep their
    // order; upcoming soonest first (today on top); count-ups newest first; past
    // most recent first. A pinned one-off that has passed is archived anyway.
    function sections(st, now) {
      var out = { pinned: [], upcoming: [], counting: [], past: [] };
      st.cards.forEach(function (c) {
        var s = status(c, now), x = { card: c, st: s };
        if (s.kind === 'past') out.past.push(x);
        else if (c.pin) out.pinned.push(x);
        else if (s.kind === 'up') out.counting.push(x);
        else out.upcoming.push(x);
      });
      out.pinned.sort(function (a, b) { return byOrder(a.card, b.card); });
      out.upcoming.sort(function (a, b) {
        return (a.st.occ < b.st.occ ? -1 : a.st.occ > b.st.occ ? 1 : 0) || (a.st.at - b.st.at) || byTitle(a.card, b.card);
      });
      out.counting.sort(function (a, b) { return a.st.days - b.st.days || byTitle(a.card, b.card); });
      out.past.sort(function (a, b) { return a.st.days - b.st.days || byTitle(a.card, b.card); });
      return out;
    }
    // A flat order for paging through cards (the focus view): as on the home screen.
    function flatOrder(st, now) {
      var s = sections(st, now);
      return s.pinned.concat(s.upcoming, s.counting, s.past).map(function (x) { return x.card.id; });
    }

    // The gentle note at the top of the panel: today's and tomorrow's events,
    // and count-up milestones reached today. → [{ id, e, text, when: 'today' | 'tomorrow' }]
    function notes(st, now) {
      var out = [];
      st.cards.forEach(function (c) {
        var s = status(c, now), ys = yearSuffix(c, s), ms;
        if (s.kind === 'today') out.push({ id: c.id, e: c.e, when: 'today', text: c.t + (ys ? ' — ' + ys : '') });
        else if (s.kind === 'future' && s.days === 1) out.push({ id: c.id, e: c.e, when: 'tomorrow', text: c.t + (ys ? ' — ' + ys : '') });
        else if (s.kind === 'up' && s.days === 0) out.push({ id: c.id, e: c.e, when: 'today', text: c.t + ' — day one' });
        else if (s.kind === 'soon' && s.days === 1) out.push({ id: c.id, e: c.e, when: 'tomorrow', text: c.t + ' — day one' });
        else if ((ms = milestone(c, s))) out.push({ id: c.id, e: c.e, when: 'today', text: ms + ' since ' + c.t });
      });
      out.sort(function (a, b) { return (a.when === b.when ? 0 : a.when === 'today' ? -1 : 1); });
      return out;
    }

    // ---- reminders ---------------------------------------------------------------------------
    // 9:00 on the day in the card's zone, or its time when that is earlier.
    function remindAt(card, occ) {
      var t = isTime(card.tm) && card.tm < '09:00' ? card.tm : '09:00';
      return wallToMs(occ, t, card.tz);
    }
    function remKey(card, occ) { return card.id + '|' + occ; }
    // Reminders due now (on the day, at or after the reminder time, not yet fired).
    // → [{ key, id, title: '🎂 Mom’s birthday is today', body: 'Sat, Jan 2 · turns 60' }]
    function dueReminders(st, now, fired, h12) {
      var out = [];
      st.cards.forEach(function (c) {
        if (!c.rem) return;
        var s = status(c, now), occ, what;
        if (s.kind === 'today') { occ = s.occ; what = ' is today'; }
        else if (s.kind === 'up' && s.days === 0) { occ = c.d; what = ' starts today'; }
        else return;
        var k = remKey(c, occ);
        if (fired && own(fired, k)) return;
        if (now < remindAt(c, occ)) return;
        var ys = yearSuffix(c, s), body = whenLine(c, occ, h12, false) + (ys ? ' · ' + ys : '');
        out.push({ key: k, id: c.id, title: (c.e ? c.e + ' ' : '') + c.t + what, body: body });
      });
      return out;
    }
    // The next moment a reminder falls due (ms), or 0 when none is coming.
    // Reminders already due are dueReminders' business.
    function nextReminder(st, now) {
      var best = 0;
      st.cards.forEach(function (c) {
        if (!c.rem) return;
        var today = dayIn(c.tz, now), occ = c.up ? (today <= c.d ? c.d : null) : nextOcc(c, today);
        if (!occ) return;
        var at = remindAt(c, occ);
        if (at <= now) {
          if (c.up || c.rep === 'n') return;
          occ = nextOcc(c, addDays(occ, 1));
          at = remindAt(c, occ);
        }
        if (at > now && (!best || at < best)) best = at;
      });
      return best;
    }
    // The next local midnight after `now` (for refreshing day counts).
    function nextMidnight(now) {
      var d = new Date(now);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    }

    // ---- normalize: never trust the blob's shape -----------------------------------------------
    function emptyState() { return { cfg: { we: 'ss', u: 0 }, cards: [], gone: {} }; }
    function normCard(r, i, nowS) {
      if (!isObj(r) || !isKey(r.d)) return null;
      var t = cleanText(r.t, 80) || 'Countdown';
      var c = {
        id: typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : 'c' + hash(t + '|' + r.d + '|' + i),
        t: t,
        e: cleanText(r.e, 16),
        col: PALETTE.indexOf(r.col) !== -1 ? r.col : 'teal',
        d: r.d,
        tm: isTime(r.tm) ? r.tm : '',
        tz: validZone(r.tz) ? r.tz : '',
        rep: REPEATS.indexOf(r.rep) !== -1 ? r.rep : 'n',
        up: flag(r.up),
        un: UNITS.indexOf(r.un) !== -1 ? r.un : 'auto',
        wdo: flag(r.wdo),
        yk: YKINDS.indexOf(r.yk) !== -1 ? r.yk : '',
        rem: flag(r.rem),
        pin: flag(r.pin),
        o: num(r.o, i),
        c: ts(r.c) || nowS || 0,
        u: ts(r.u), pu: ts(r.pu),
      };
      if (c.rep !== 'y') c.yk = '';
      if (c.un !== 'auto' && c.un !== 'd') c.wdo = false;
      return c;
    }
    function normalize(raw, nowS) {
      var out = emptyState(), k;
      if (!isObj(raw)) return out;
      if (isObj(raw.cfg)) {
        out.cfg.we = own(WEEKENDS, raw.cfg.we) ? raw.cfg.we : 'ss';
        out.cfg.u = ts(raw.cfg.u);
      }
      if (isObj(raw.gone)) {
        for (k in raw.gone) {
          if (!own(raw.gone, k) || !ID_RE.test(k)) continue;
          var g = ts(raw.gone[k]);
          if (g && (!nowS || g >= nowS - GONE_KEEP)) out.gone[k] = g;
        }
      }
      var list = Array.isArray(raw.cards) ? raw.cards : [], seen = {};
      for (var i = 0; i < list.length && i < 1000; i++) {
        var c = normCard(list[i], i, nowS);
        if (!c) continue;
        if (own(out.gone, c.id) && out.gone[c.id] >= Math.max(c.u, c.pu)) continue;
        if (own(seen, c.id)) {
          var at = seen[c.id];
          if (c.u > out.cards[at].u) out.cards[at] = c;
          continue;
        }
        seen[c.id] = out.cards.length;
        out.cards.push(c);
      }
      out.cards.sort(byOrder);
      if (out.cards.length > MAX_CARDS) out.cards.length = MAX_CARDS;
      return out;
    }
    function serCard(c) {
      return {
        id: c.id, t: c.t, e: c.e, col: c.col, d: c.d, tm: c.tm, tz: c.tz, rep: c.rep,
        up: c.up ? 1 : 0, un: c.un, wdo: c.wdo ? 1 : 0, yk: c.yk, rem: c.rem ? 1 : 0,
        pin: c.pin ? 1 : 0, o: c.o, c: c.c, u: c.u, pu: c.pu,
      };
    }
    function serialize(st) {
      return { v: 1, cfg: { we: st.cfg.we, u: st.cfg.u }, cards: st.cards.map(serCard), gone: sortObj(st.gone) };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }

    // ---- merge: newest edit wins per card and part; ties go to `remote` -----------------------
    function cloneCard(c) { var o = {}; for (var k in c) if (own(c, k)) o[k] = c[k]; return o; }
    function mergeCard(a, b) {
      var c = cloneCard(a.u > b.u ? a : b), p = a.pu > b.pu ? a : b;
      c.pin = p.pin; c.o = p.o;
      c.u = Math.max(a.u, b.u); c.pu = Math.max(a.pu, b.pu);
      c.c = a.c && b.c ? Math.min(a.c, b.c) : a.c || b.c;
      return c;
    }
    function merge(local, remote) {
      var out = emptyState();
      var cf = local.cfg.u > remote.cfg.u ? local.cfg : remote.cfg;
      out.cfg = { we: cf.we, u: cf.u };
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      var L = {}, R = {}, ids = [];
      local.cards.forEach(function (c) { L[c.id] = c; ids.push(c.id); });
      remote.cards.forEach(function (c) { R[c.id] = c; if (!own(L, c.id)) ids.push(c.id); });
      ids.forEach(function (id) {
        var a = own(L, id) ? L[id] : null, b = own(R, id) ? R[id] : null;
        var c = a && b ? mergeCard(a, b) : cloneCard(a || b);
        if (own(out.gone, id) && out.gone[id] >= Math.max(c.u, c.pu)) return;
        out.cards.push(c);
      });
      out.cards.sort(byOrder);
      if (out.cards.length > MAX_CARDS) out.cards.length = MAX_CARDS;
      return out;
    }

    // ---- edits (mutate; stamp edit times in seconds) -------------------------------------------
    function applyFields(c, f) {
      if (f.t != null) c.t = cleanText(f.t, 80) || c.t || 'Countdown';
      if (f.e != null) c.e = cleanText(f.e, 16);
      if (f.col != null && PALETTE.indexOf(f.col) !== -1) c.col = f.col;
      if (f.d != null && isKey(f.d)) c.d = f.d;
      if (f.tm != null) c.tm = isTime(f.tm) ? f.tm : '';
      if (f.tz != null) c.tz = validZone(f.tz) ? f.tz : '';
      if (f.rep != null && REPEATS.indexOf(f.rep) !== -1) c.rep = f.rep;
      if (f.up != null) c.up = !!f.up;
      if (f.un != null && UNITS.indexOf(f.un) !== -1) c.un = f.un;
      if (f.wdo != null) c.wdo = !!f.wdo;
      if (f.yk != null && YKINDS.indexOf(f.yk) !== -1) c.yk = f.yk;
      if (f.rem != null) c.rem = !!f.rem;
      if (c.rep !== 'y') c.yk = '';
      if (c.un !== 'auto' && c.un !== 'd') c.wdo = false;
    }
    function makeCard(f, id, nowS, today) {
      var c = { id: id, t: 'Countdown', e: '', col: 'teal', d: today || '', tm: '', tz: '', rep: 'n', up: false, un: 'auto',
        wdo: false, yk: '', rem: false, pin: false, o: 0, c: nowS, u: nowS, pu: nowS };
      applyFields(c, f || {});
      return isKey(c.d) ? c : null;
    }
    function updateCard(c, f, nowS) { applyFields(c, f); c.u = nowS; }
    function findCard(st, id) { for (var i = 0; i < st.cards.length; i++) if (st.cards[i].id === id) return st.cards[i]; return null; }
    function removeCard(st, id, nowS) {
      st.cards = st.cards.filter(function (c) { return c.id !== id; });
      st.gone[id] = nowS;
    }
    function topPinOrder(st) { var top = -1; st.cards.forEach(function (c) { if (c.pin && c.o > top) top = c.o; }); return Math.floor(top) + 1; }
    function setPin(st, id, on, nowS) {
      var c = findCard(st, id);
      if (!c || c.pin === !!on) return false;
      if (on) c.o = topPinOrder(st);
      c.pin = !!on; c.pu = nowS;
      st.cards.sort(byOrder);
      return true;
    }
    // New order for the pinned ids (0, 1, 2…); only cards whose place changed get a new stamp.
    function setPinOrder(st, ids, nowS) {
      ids.forEach(function (id, i) {
        var c = findCard(st, id);
        if (c && c.o !== i) { c.o = i; c.pu = nowS; }
      });
      st.cards.sort(byOrder);
    }
    function setCfg(st, patch, nowS) {
      if (patch.we != null && own(WEEKENDS, patch.we)) st.cfg.we = patch.we;
      st.cfg.u = nowS;
    }

    return {
      DAY: DAY, PALETTE: PALETTE, UNITS: UNITS, REPEATS: REPEATS, WEEKENDS: WEEKENDS, DOW: DOW, MON: MON, MAX_CARDS: MAX_CARDS, MARK: MARK,
      toMs: toMs, fromMs: fromMs, isKey: isKey, isTime: isTime, addDays: addDays, diffDays: diffDays, dow: dow, isLeap: isLeap, dim: dim,
      validZone: validZone, partsIn: partsIn, offsetAt: offsetAt, dayIn: dayIn, wallToMs: wallToMs, zoneCity: zoneCity, fmtOffset: fmtOffset,
      fmtTime: fmtTime, fmtDate: fmtDate, fmtDateShort: fmtDateShort, ordinal: ordinal, plural: plural, cleanText: cleanText,
      weekdaysBetween: weekdaysBetween, workdaysLeft: workdaysLeft, weekendOf: weekendOf, ymd: ymd, ymdWords: ymdWords, weeksWords: weeksWords,
      dhms: dhms, hmWords: hmWords,
      nextOcc: nextOcc, prevOcc: prevOcc, targetMs: targetMs, status: status, milestone: milestone, display: display,
      yearSuffix: yearSuffix, phrase: phrase, whenLine: whenLine, repeatLabel: repeatLabel, lineBody: lineBody, liveLine: liveLine, plainLine: plainLine, lineChanges: lineChanges,
      shareText: shareText, refreshText: refreshText, hasLines: hasLines, insertPlan: insertPlan,
      sections: sections, flatOrder: flatOrder, notes: notes,
      remindAt: remindAt, dueReminders: dueReminders, nextReminder: nextReminder, nextMidnight: nextMidnight,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge,
      makeCard: makeCard, updateCard: updateCard, findCard: findCard, removeCard: removeCard,
      setPin: setPin, setPinOrder: setPinOrder, setCfg: setCfg,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Data, background work and registration
  // =========================================================================
  var Cade = window.Cade;
  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/countdowns/';
  var SHADOW_KEY = 'cade-countdowns-shadow';
  var LOCAL_KEY = 'cade-countdowns-local';    // this device: { live, note, fired }
  var NAME = 'Countdowns';

  var blob = null, state = null, local = null, subs = [];
  var remT = 0, dayT = 0, lineT = 0, lineTries = 0, bgOn = false;

  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }

  // ---- device-local prefs -------------------------------------------------
  function loadLocal() {
    var l = null;
    try { l = JSON.parse(Cade.store.get(LOCAL_KEY) || 'null'); } catch (e) {}
    local = { live: true, note: '', fired: {} };
    if (l && typeof l === 'object') {
      if (typeof l.live === 'boolean') local.live = l.live;
      if (typeof l.note === 'string') local.note = l.note.slice(0, 40);
      if (l.fired && typeof l.fired === 'object') {
        var cutoff = Date.now() - 40 * 864e5;
        for (var k in l.fired) if (Object.prototype.hasOwnProperty.call(l.fired, k) && l.fired[k] > cutoff) local.fired[k] = l.fired[k];
      }
    }
  }
  function saveLocal() { try { Cade.store.set(LOCAL_KEY, JSON.stringify(local)); } catch (e) {} }

  // ---- synced blob + shadow -------------------------------------------------
  function load() {
    var ns = nowS(), shadow = null;
    blob = Cade.syncedBlob('countdowns', { onChange: onRemote });
    var cur = Model.normalize(blob.get(), ns);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, ns), cur) : cur;
    // A remote copy replaced this device's data while the widget wasn't loaded: put the local edits back.
    if (shadow && !Model.same(state, cur)) persist();
  }
  function saveShadow(ser) { try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {} }
  function persist() {
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    saveShadow(ser);
    rearm();
  }
  function onRemote(data) {
    var remote = Model.normalize(data, nowS());
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote);
    if (!Model.same(state, remote)) persist();
    else { saveShadow(Model.serialize(state)); rearm(); }
    emit('remote');
  }
  function emit(why) { subs.slice().forEach(function (fn) { try { fn(why); } catch (e) { console.warn(e); } }); }
  function onChange(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }

  function h12() {
    try {
      var o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      return o.hourCycle ? o.hourCycle === 'h12' || o.hourCycle === 'h11' : !!o.hour12;
    } catch (e) { return true; }
  }

  // ---- reminders ---------------------------------------------------------------
  function notifyOk() { try { return !!window.Notification && Notification.permission === 'granted'; } catch (e) { return false; } }
  function checkReminders() {
    clearTimeout(remT); remT = 0;
    if (!state) return;
    var now = Date.now(), due = Model.dueReminders(state, now, local.fired, h12());
    if (due.length) {
      var any = false;
      due.forEach(function (r) {
        var shown = false;
        if (notifyOk()) {
          // Through the shared CadeAlerts API when present: service-worker notifications work on
          // Android (the constructor throws there) and a tap brings Cade.txt forward.
          var CA = window.CadeAlerts;
          if (CA && typeof CA.notify === 'function') {
            try {
              Promise.resolve(CA.notify(r.title, { body: r.body, tag: 'cade-countdowns-' + r.key, data: { kind: 'cade-countdowns' },
                onClick: function () { open(); } })).catch(function () {});
              shown = true;
            } catch (e) {}
          }
          if (!shown) { try { new Notification(r.title, { body: r.body, tag: 'cade-countdowns-' + r.key }); shown = true; } catch (e) {} }
        }
        if (!shown && !document.hidden) { toast(r.title + ' · ' + r.body, 'info', 5000); shown = true; }
        // Nothing could be shown (a hidden tab without notifications): try again when it is visible.
        if (shown) { local.fired[r.key] = now; any = true; }
      });
      if (any) { saveLocal(); emit('reminder'); }
    }
    var next = Model.nextReminder(state, now);
    if (next) remT = setTimeout(checkReminders, Math.max(1000, Math.min(next - now + 500, 6 * 3600e3)));
  }

  // ---- live lines in the open note -----------------------------------------------
  // → Promise of the number of lines changed (0 when nothing to do / not possible).
  // A room goes through roomsApi.write (compare-and-swap, one undo step). The
  // local, unsynced note has no room name, so it gets the same minimal edit
  // straight on the editor (the text was read in this same tick).
  function writeOpen(room, before, after) {
    var ra = Cade.roomsApi;
    if (room && ra && typeof ra.write === 'function') return ra.write(room, after, { reason: 'countdowns', base: before });
    var ed = Cade.editor, err = function (code) { var e = new Error(code); e.code = code; return Promise.reject(e); };
    if (!ed) return err('no-editor');
    if (ed.state.readOnly) return err('read-only');
    if (ed.state.doc.toString() !== before) return err('conflict');
    var ch = Model.lineChanges(before, after);
    if (!ch) return err('conflict');
    ed.dispatch({ changes: ch, userEvent: 'input.countdowns', scrollIntoView: false });
    return Promise.resolve();
  }
  function refreshOpenNote(force) {
    var ra = Cade.roomsApi;
    if (!state || !state.cards.length) return Promise.resolve(0);
    if (!force && !local.live) return Promise.resolve(0);
    var room = '';
    try { room = (ra && ra.activeRoom()) || ''; } catch (e) {}
    var text = null;
    try { text = Cade.editor ? Cade.editor.state.doc.toString() : null; } catch (e) {}
    if (text == null || !Model.hasLines(text)) return Promise.resolve(0);
    var r = Model.refreshText(text, state, Date.now());
    if (!r.changed) return Promise.resolve(0);
    return writeOpen(room, text, r.text).then(function () { lineTries = 0; return r.changed; }, function (err) {
      var code = err && err.code;
      if ((code === 'busy' || code === 'conflict') && lineTries < 4) { lineTries++; scheduleLines(1500 * lineTries); }
      return 0;
    });
  }
  function scheduleLines(ms) {
    clearTimeout(lineT);
    lineT = setTimeout(function () { lineT = 0; refreshOpenNote(false); }, ms || 600);
  }
  function armDay() {
    clearTimeout(dayT);
    var ms = Model.nextMidnight(Date.now()) - Date.now() + 2000;
    dayT = setTimeout(function () { dayT = 0; refreshOpenNote(false); emit('day'); checkReminders(); armDay(); }, Math.max(2000, Math.min(ms, 6 * 3600e3)));
  }
  function onRoomSwitched() { lineTries = 0; scheduleLines(700); }
  var lastVisDay = '';
  function onVis() {
    if (document.hidden) return;
    var d = Model.dayIn('', Date.now());
    if (d !== lastVisDay) { lastVisDay = d; scheduleLines(800); }
    checkReminders();
  }
  // Background work runs only while there is something to do (any card).
  function rearm() {
    var want = !!(state && state.cards.length);
    if (want && !bgOn) {
      bgOn = true;
      lastVisDay = Model.dayIn('', Date.now());
      document.addEventListener('cade-room-switched', onRoomSwitched);
      document.addEventListener('visibilitychange', onVis);
      armDay();
    } else if (!want && bgOn) {
      bgOn = false;
      document.removeEventListener('cade-room-switched', onRoomSwitched);
      document.removeEventListener('visibilitychange', onVis);
      clearTimeout(dayT); dayT = 0; clearTimeout(lineT); lineT = 0;
    }
    checkReminders();
  }

  // ---- the panel (countdowns-ui.js, loaded on first open) ------------------------
  var uiLoad = null;
  function loadUI() {
    if (api.ui) return Promise.resolve();
    if (uiLoad) return uiLoad;
    if (!document.getElementById('cdw-css')) {
      var l = document.createElement('link');
      l.id = 'cdw-css'; l.rel = 'stylesheet'; l.href = BASE + 'countdowns.css';
      document.head.appendChild(l);
    }
    uiLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'countdowns-ui.js';
      s.async = true;
      s.onload = function () { api.ui ? resolve() : reject(new Error('ui missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).catch(function (e) { uiLoad = null; throw e; });
    return uiLoad;
  }
  function open() {
    if (!state) load();
    loadUI().then(function () { api.ui.open(); }, function () { toast('Couldn’t load Countdowns — check the connection', 'error', 3000); });
  }
  function close() { if (api.ui) api.ui.close(); }

  var api = {
    Model: Model, base: BASE, name: NAME,
    state: function () { return state; },
    persist: persist,
    local: function () { return local; },
    saveLocal: saveLocal,
    onChange: onChange,
    h12: h12,
    refreshOpenNote: refreshOpenNote,
    checkReminders: checkReminders,
    ui: null,
  };
  window.__cadeCountdowns = api;

  loadLocal();
  load();
  rearm();
  if (state.cards.length) scheduleLines(2500);   // loaded at boot: bring the open note's lines up to date

  Cade.registerWidget({
    name: NAME,
    description: 'Big cards counting down to (or up from) dates that matter — trips, birthdays, paydays; synced',
    icon: '⌛',
    tags: 'countdown,countdowns,count down,days until,days since,count up,birthday,anniversary,vacation,trip,event,deadline,payday,weekend,new year,timer,date,until,since,age',
    open: open,
    close: close,
  });
})();
