/* Reminders panel — loaded by reminders.js on first open (with reminders-ui.css), next to
 * reminders-alert.js, whose `host` it gets (engine, snooze menu, chime test, notifications).
 *
 * Pure parts (exported for node tests):
 *   parseQuick(text, nowTs)  the quick-add box's natural language: "call mom at 6pm",
 *                            "in 20 min stretch", "tomorrow 9 standup", "fri 17:00 submit report",
 *                            "every mon 9:00 review", "weekdays 8:30 meds", "dec 24 10am wrap gifts"…
 *                            → { msg, at } or { msg, recur }, with past: true when an explicit
 *                            date can't roll forward. These relative forms live ONLY here: what
 *                            gets stored is an absolute time (or a daily / weekdays / weekly rule).
 *   toICS(rem, nowTs)        one reminder as an .ics calendar file with a VALARM, so the OS
 *                            calendar can ring it while the app is closed.
 *   withItemOps(engine)      the engine's panel operations: updateItem, deleteItem, restoreItem,
 *                            past (the last 24 h with each one's fate), dismissPast.
 *
 * The panel: a "Next" readout, quick add (live preview, chips, a picker), then Needs attention,
 * Today, Tomorrow, This week, Later, Recurring and a collapsible Past 24h. Managed reminders edit
 * inline (message, time, recurrence) and delete with Undo; doc reminders open their room with the
 * cursor on the token; every row can go to the calendar as .ics. Settings: sound + volume (Test),
 * repeat interval, cross-device escalation, system notifications (state, Enable, Send test),
 * vibration. Escape closes menus and editors first, then the panel. Classes are prefixed rmp-. */
(function () {
  'use strict';
  var MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  var DOW3 = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  var MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var NUM_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'forty five': 45, 'forty-five': 45, couple: 2, few: 3 };
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function lowerAscii(s) { return s.replace(/[A-Z]/g, function (c) { return c.toLowerCase(); }); }

  // =====================================================================
  // Quick-add parser
  // =====================================================================
  var RE = {
    daily: /\b(?:every\s*day|everyday|daily|each\s+day)\b/g,
    weekdays: /\b(?:(?:on\s+|every\s+)?weekdays|every\s+weekday|each\s+weekday|mon(?:day)?\s*(?:-|–|to)\s*fri(?:day)?)\b/g,
    weekly: /\b(?:every|each)\s+(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b|\b(sun|mon|tues|wednes|thurs|fri|satur)days\b/g,
    rel: /(?:\bin\s+|(?:^|\s)\+\s*)(an?|one|two|three|four|five|ten|fifteen|twenty|thirty|forty[\s-]five|half\s+an?|a\s+couple\s+of|a\s+few|couple|few|\d+(?:\.\d+)?)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?|w)(?![a-z])(?:\s*(?:and\s+)?(\d+)\s*(minutes?|mins?|m)(?![a-z]))?/g,
    dayword: /\b(day\s+after\s+tomorrow|today|tonight|tomorrow|tmrw|tmr|tomorow|tommorow)\b/g,
    md: new RegExp('\\b' + MONTH_RE + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![:.]\\d)(?:,?\\s+(\\d{4})\\b)?', 'g'),
    dm: new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MONTH_RE + '\\b\\.?(?:,?\\s+(\\d{4})\\b)?', 'g'),
    iso: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
    slash: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/g,
    dow: /\b(?:(next|this|on|coming)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)\b/g,
    mer: /(?:(?:\bat|@)\s*)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/g,
    merShort: /(?:(?:\bat|@)\s*)?\b(\d{1,2})(?:[:.](\d{2}))?([ap])\b/g,
    colon: /(?:(?:\bat|@)\s*)?\b(\d{1,2}):(\d{2})\b/g,
    at: /(?:\bat|@)\s*(\d{1,2})\b(?![:.]\d)/g,
    noon: /\b(?:at\s+)?(noon|midday|midnight|eod|end\s+of\s+(?:the\s+)?day)\b/g,
    tod: /\b(?:(?:this|in\s+the)\s+)?(morning|afternoon|evening|night)\b/g,
  };
  var TOD_HOURS = { morning: 9, afternoon: 15, evening: 18, night: 20 };

  function parseQuick(text, nowTs) {
    text = String(text == null ? '' : text);
    if (!text.trim()) return null;
    var lo = lowerAscii(text);
    var now = new Date(nowTs);
    var spans = [];
    function free(a, b) { for (var i = 0; i < spans.length; i++) if (a < spans[i][1] && b > spans[i][0]) return false; return true; }
    // First free match of `re` that `fn` accepts (fn returns a value, or false to skip).
    function take(re, fn) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(lo))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        var lead = m[0].length - m[0].replace(/^\s+/, '').length;   // a leading space some patterns eat
        var a = m.index + lead, b = m.index + m[0].length;
        if (free(a, b)) {
          var r = fn(m, a, b);
          if (r !== false && r != null) { spans.push([a, b]); r._end = b; r._start = a; return r; }
        }
      }
      return null;
    }
    // ---- recurrence ----
    var recur = take(RE.daily, function () { return { kind: 'daily' }; }) ||
      take(RE.weekdays, function () { return { kind: 'weekdays' }; }) ||
      take(RE.weekly, function (m) { return { kind: 'weekly', dow: DOW3.indexOf((m[1] || m[2]).slice(0, 3)) }; });
    // ---- relative ----
    var rel = recur ? null : take(RE.rel, function (m) {
      var w = m[1].replace(/\s+/g, ' ');
      var n = /^half/.test(w) ? 0.5 : (NUM_WORDS[w.replace(/^a /, '').replace(/ of$/, '')] || parseFloat(w));
      if (!(n > 0) || n > 1000) return false;
      var u = m[2].charAt(0);
      var ms = u === 'm' ? n * MIN : u === 'h' ? n * HOUR : 0;
      if (m[3]) ms += (+m[3]) * MIN;
      return { unit: u, n: n, ms: ms };
    });
    // ---- date ----
    var date = null;
    if (!recur && !(rel && (rel.unit === 'm' || rel.unit === 'h'))) {
      date = take(RE.dayword, function (m) {
        var w = m[1].replace(/\s+/g, ' ');
        var add = w === 'today' || w === 'tonight' ? 0 : w === 'day after tomorrow' ? 2 : 1;
        return { y: now.getFullYear(), mo: now.getMonth(), d: now.getDate() + add, kind: w === 'tonight' ? 'tonight' : (add ? 'fixed' : 'today') };
      }) ||
      take(RE.iso, function (m) {
        var y = +m[1], mo = +m[2] - 1, d = +m[3];
        if (!validDate(y, mo, d)) return false;
        return { y: y, mo: mo, d: d, kind: 'fixed' };
      }) ||
      take(RE.md, function (m) { return monthDay(MONTHS[m[1].slice(0, 3)], +m[2], m[3]); }) ||
      take(RE.dm, function (m) { return monthDay(MONTHS[m[2].slice(0, 3)], +m[1], m[3]); }) ||
      take(RE.slash, function (m) {
        var mo = +m[1] - 1, d = +m[2], y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null;
        if (!y) return monthDay(mo, d, null);
        if (!validDate(y, mo, d)) return false;
        return { y: y, mo: mo, d: d, kind: 'fixed' };
      }) ||
      take(RE.dow, function (m, a, b) {
        var w = m[2], full = w.length > 4 && /day$/.test(w);
        // Abbreviations only as dates: after on/next/this, at the start, or before a time.
        // "sun", "sat" and "wed" are also words, so they need the time right after them.
        var word = /^(?:sun|sat|wed)$/.test(w);
        if (!full && !m[1] && !(a === 0 && !word) && !(word ? /^\s*\d/ : /^\s*(?:at\s+)?\d/).test(lo.slice(b))) return false;
        var dow = DOW3.indexOf(w.slice(0, 3));
        var add = (dow - now.getDay() + 7) % 7;
        if (m[1] === 'next' && add === 0) add = 7;
        return { y: now.getFullYear(), mo: now.getMonth(), d: now.getDate() + add, kind: 'dow' };
      });
    }
    function monthDay(mo, d, yr) {
      var y = yr ? +yr : now.getFullYear();
      if (yr && (y < 2000 || y > 2200)) return false;
      if (mo === 1 && d === 29 && !yr) {   // Feb 29 with no year: the next one that exists
        for (y = now.getFullYear(); y < now.getFullYear() + 9; y++) {
          if (validDate(y, 1, 29) && new Date(y, 2, 1).getTime() > now.getTime()) return { y: y, mo: 1, d: 29, kind: 'fixed' };
        }
        return false;
      }
      if (!validDate(y, mo, d)) return false;
      return { y: y, mo: mo, d: d, kind: yr ? 'fixed' : 'year' };
    }
    // ---- time ----
    var time = take(RE.mer, function (m) { return merTime(+m[1], m[2], m[3].charAt(0)); }) ||
      take(RE.merShort, function (m) { return merTime(+m[1], m[2], m[3]); }) ||
      take(RE.colon, function (m) {
        var h = +m[1], mi = +m[2];
        if (h > 23 || mi > 59) return false;
        return { h: h, m: mi, kind: 'clock' };
      }) ||
      take(RE.noon, function (m) {
        var w = m[1];
        if (w === 'midnight') return { h: 0, m: 0, kind: 'midnight' };
        if (/^e/.test(w)) return { h: 17, m: 0, kind: 'clock' };
        return { h: 12, m: 0, kind: 'clock' };
      }) ||
      take(RE.at, function (m) { var h = +m[1]; return h > 23 ? false : { h: h, m: 0, kind: 'bare' }; });
    // A bare number right after a date or rule is its hour: "tomorrow 9", "every mon 9 review".
    if (!time && (date || recur)) {
      var anchor = (date || recur)._end;
      var bm = /^(\s+(?:at\s+)?)(\d{1,2})(?![\d:.\/a-z])/.exec(lo.slice(anchor));
      if (bm && +bm[2] <= 23) {
        spans.push([anchor + bm[0].length - bm[0].replace(/^\s+/, '').length, anchor + bm[0].length]);
        time = { h: +bm[2], m: 0, kind: 'bare' };
      }
    }
    var tod = time ? null : take(RE.tod, function (m) { return { h: TOD_HOURS[m[1]], m: 0, kind: 'clock' }; });
    if (tod) time = tod;
    function merTime(h, mi, ap) {
      mi = mi ? +mi : 0;
      if (h > 23 || mi > 59) return false;
      if (h >= 1 && h <= 12) h = (h % 12) + (ap === 'p' ? 12 : 0);
      else if (h === 0 && ap === 'p') h = 12;
      return { h: h, m: mi, kind: 'clock' };
    }
    function datedHour(t) {   // "tomorrow 5" means 17:00; "tomorrow 9" 09:00
      if (t.kind !== 'bare') return t.h;
      return t.h >= 1 && t.h <= 6 ? t.h + 12 : t.h;
    }

    var out = { msg: cleanMsg(text, spans) };
    var nt = now.getTime();
    if (recur) {
      var hh = time ? datedHour(time) : 9, mm = time ? time.m : 0;
      out.recur = { kind: recur.kind, hh: hh, mm: mm };
      if (recur.kind === 'weekly') out.recur.dow = recur.dow;
      return out;
    }
    if (rel && (rel.unit === 'm' || rel.unit === 'h')) { out.at = Math.floor((nt + rel.ms) / 1000) * 1000; return out; }   // floor: "in 20 min" never reads "in 21 min"
    if (rel) {   // days / weeks: by the calendar (wall clock survives DST), at a given time or now's
      var days = rel.unit === 'w' ? Math.round(rel.n * 7) : Math.round(rel.n);
      var bh = time ? datedHour(time) : now.getHours(), bmi = time ? time.m : now.getMinutes();
      out.at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, bh, bmi, time ? 0 : now.getSeconds()).getTime();
      return out;
    }
    if (date) {
      var h, mi2;
      if (time) { h = datedHour(time); mi2 = time.m; }
      else if (date.kind === 'tonight') { h = 20; mi2 = 0; }
      else if (date.kind === 'today') { h = now.getHours() + 1; mi2 = 0; }
      else { h = 9; mi2 = 0; }
      var at = new Date(date.y, date.mo, date.d, h, mi2).getTime();
      if (at <= nt) {
        if (date.kind === 'year') { at = new Date(date.y + 1, date.mo, date.d, h, mi2).getTime(); }
        else if (date.kind === 'dow') { at = new Date(date.y, date.mo, date.d + 7, h, mi2).getTime(); }
        else if (date.kind === 'today' || date.kind === 'tonight') { at = new Date(date.y, date.mo, date.d + 1, h, mi2).getTime(); }
        else out.past = true;
      }
      out.at = at;
      return out;
    }
    if (time) {
      var y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
      var cands = [];
      if (time.kind === 'bare' && time.h >= 1 && time.h <= 12) cands = [time.h % 12, (time.h % 12) + 12];
      else cands = [time.h];
      var best = null;
      for (var dd = 0; dd <= 1 && best == null; dd++) {
        cands.forEach(function (ch) {
          var ts = new Date(y, mo, d + dd, ch, time.m).getTime();
          if (ts > nt && (best == null || ts < best)) best = ts;
        });
      }
      out.at = best;
      return out;
    }
    return null;
  }
  function validDate(y, mo, d) {
    if (!(mo >= 0 && mo <= 11) || !(d >= 1 && d <= 31)) return false;
    var dt = new Date(y, mo, d);
    return dt.getMonth() === mo && dt.getDate() === d;
  }
  function cleanMsg(text, spans) {
    spans = spans.slice().sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    spans.forEach(function (s) { if (s[0] > pos) out += text.slice(pos, s[0]); out += ' '; pos = Math.max(pos, s[1]); });
    out += text.slice(pos);
    out = out.replace(/\s+/g, ' ').trim();
    out = out.replace(/^(?:please\s+)?remind\s+me\s+(?:to\s+|about\s+|that\s+|of\s+)?/i, '');
    out = out.replace(/^reminder\s*:\s*/i, '');
    var prev;
    do {
      prev = out;
      out = out.replace(/^(?:to|at|on|in|by|for|@|,|-|–|—|:)(?:\s+|$)/i, '').replace(/(?:^|\s+)(?:at|on|in|by|for|from|@|,|-|–|—|:)$/i, '').trim();
      out = out.replace(/\s+([,.;:!?])/g, '$1').replace(/^[,.;:\-–—]+\s*|\s*[,;:\-–—]+$/g, '').trim();
    } while (out !== prev);
    return out;
  }

  // =====================================================================
  // .ics export (RFC 5545) — one event with a display alarm at its time
  // =====================================================================
  function icsEsc(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function utcStamp(ts) {
    var d = new Date(ts);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + 'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function localStamp(ts) {
    var d = new Date(ts);
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + pad2(d.getMinutes()) + '00';
  }
  function utf8Len(ch) { var c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
  // Fold to 75 octets per line (continuations start with a space), never inside a character.
  function foldLine(line) {
    var out = [], cur = '', n = 0, limit = 75;
    Array.from(line).forEach(function (ch) {
      var l = utf8Len(ch);
      if (n + l > limit) { out.push(cur); cur = ' '; n = 1; limit = 75; }
      cur += ch; n += l;
    });
    out.push(cur);
    return out.join('\r\n');
  }
  function nextRecurStart(rec, nowTs) {
    var now = new Date(nowTs);
    for (var i = 0; i < 9; i++) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      var dw = day.getDay();
      if (rec.kind === 'weekdays' && (dw === 0 || dw === 6)) continue;
      if (rec.kind === 'weekly' && dw !== rec.dow) continue;
      var ts = new Date(day.getFullYear(), day.getMonth(), day.getDate(), rec.hh, rec.mm).getTime();
      if (ts > nowTs) return ts;
    }
    return null;
  }
  var BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function hashStr(s) { var h = 0x811c9dc5; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function toICS(rem, nowTs) {
    nowTs = nowTs || Date.now();
    var msg = String(rem.msg || 'Reminder');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cade.txt//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + hashStr((rem.key || '') + '|' + msg) + '-' + hashStr(String(rem.at || JSON.stringify(rem.recur))) + '@cade.txt',
      'DTSTAMP:' + utcStamp(nowTs)];
    if (rem.recur) {
      // Floating local time, so it keeps ringing at the same wall-clock time across DST.
      var st = nextRecurStart(rem.recur, nowTs) || nowTs;
      lines.push('DTSTART:' + localStamp(st));
      var rule = rem.recur.kind === 'daily' ? 'FREQ=DAILY' : rem.recur.kind === 'weekdays' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : 'FREQ=WEEKLY;BYDAY=' + BYDAY[rem.recur.dow];
      lines.push('RRULE:' + rule);
    } else {
      lines.push('DTSTART:' + utcStamp(rem.at));
    }
    lines.push('DURATION:PT15M', 'SUMMARY:' + icsEsc(msg),
      'DESCRIPTION:' + icsEsc('Reminder from Cade.txt' + (rem.room && rem.room !== '(local)' ? ' (' + rem.room + ')' : '')),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(msg), 'TRIGGER:PT0S', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR');
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  // A doc-token style label for a recurrence ("daily 08:30", "every Mon 09:00").
  function recurLabel(rec) {
    var t = pad2(rec.hh) + ':' + pad2(rec.mm);
    if (rec.kind === 'daily') return 'daily ' + t;
    if (rec.kind === 'weekdays') return 'weekdays ' + t;
    return 'every ' + DOW_NAMES[rec.dow] + ' ' + t;
  }

  // =====================================================================
  // The engine's item operations, on top of reminders.js's core (idempotent)
  // =====================================================================
  function withItemOps(E) {
    if (E.past) return E;
    var x = E._x, M = x.M, K = M.KEYS;
    function find(id) { return E.items().filter(function (it) { return it.id === id; })[0] || null; }
    // A schedule change gets a fresh id: occurrence keys carry the id, so the edited
    // reminder can ring even where the old one already did (fired keys can't be unset).
    E.updateItem = function (id, patch) {
      var it = find(id);
      if (!it) return null;
      var sched = ('at' in patch && patch.at !== it.at) || ('recur' in patch && JSON.stringify(M.normRecur(patch.recur)) !== JSON.stringify(it.recur));
      if (!sched) { x.mutate({ t: 'patch', id: id, patch: patch }); return find(id); }
      var n = M.normalizeItem(Object.assign({}, it, patch, { id: M.newId(), done: false, from: x.now() }));
      if (!n) return null;
      if (n.recur) n.at = null;
      x.mutate({ t: 'del', id: id }, { t: 'add', item: n });
      return n;
    };
    // Deleting a reminder that is ringing is a dismissal of it.
    E.deleteItem = function (id) {
      var it = find(id);
      if (!it) return null;
      x.mutate({ t: 'del', id: id });
      var keys = Object.keys(E._state().alerts).filter(function (k) { return k === 'm:' + id || k.indexOf('m:' + id + '@') === 0; });
      if (keys.length) E.ack(keys);
      return it;
    };
    E.restoreItem = function (it) {
      var n = M.normalizeItem(it);
      if (n) x.mutate({ t: 'add', item: n });
      return n;
    };
    function dismissed() { return M.normalizeTsMap(M.parseJSON(x.store.get(K.dismissed), {})); }
    E.dismissPast = function (key) {
      var d = dismissed(), t = x.now();
      d[key] = t;
      x.store.set(K.dismissed, JSON.stringify(M.pruneTsMap(d, 25 * HOUR, 200, t)));
    };
    // The last 24 h, newest first, each with its fate: snoozed, done, active, rang or missed.
    E.past = function (t) {
      t = t == null ? x.now() : t;
      var nd = new Date(t), dis = dismissed(), st = E._state(), snoozed = {}, rows = [];
      st.items.forEach(function (it) { if (it.snoozeOf) snoozed[it.snoozeOf] = it.at; });
      function add(r) {
        if (r.at == null || r.at > t || r.at <= t - DAY || dis[r.key]) return;
        delete r.snoozeOf; delete r.done;
        r.status = snoozed[r.key] ? 'snoozed' : st.acked[r.key] ? 'done' : st.alerts[r.key] ? 'active' : E.isFired(r.key) ? 'rang' : 'missed';
        if (snoozed[r.key]) r.snoozedTo = snoozed[r.key];
        rows.push(r);
      }
      x.sources().forEach(function (s) {
        if (s.recur) M.recentOccurrences(s.recur, nd).forEach(function (at) { if (!(s.from && at < s.from)) add(x.occ(s, at)); });
        else add(x.occ(s, s.at));
      });
      rows.sort(function (a, b) { return b.at - a.at; });
      return rows.slice(0, 60);
    };
    return E;
  }

  var Q = { parseQuick: parseQuick, cleanMsg: cleanMsg, toICS: toICS, foldLine: foldLine, icsEsc: icsEsc, nextRecurStart: nextRecurStart, recurLabel: recurLabel, withItemOps: withItemOps };
  if (typeof module !== 'undefined' && module.exports) module.exports = Q;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // The panel
  // =====================================================================
  var Cade = window.Cade;
  var P = null;   // open panel state
  var ICO = {
    more: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.1"/><circle cx="8" cy="8" r="1.1"/><circle cx="12.5" cy="8" r="1.1"/></svg>',
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>',
    snooze: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8.5" r="5.5"/><path d="M8 5.5v3l2 1.5"/></svg>',
    open: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5H3.5v9h9V10"/><path d="M9 3h4v4M13 3L7.5 8.5"/></svg>',
    x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>',
    gear: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/><circle cx="5.5" cy="4.5" r="1.7" fill="currentColor"/><circle cx="10.5" cy="8" r="1.7" fill="currentColor"/><circle cx="7" cy="11.5" r="1.7" fill="currentColor"/></svg>',
    chev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6.5L8 9.5l3-3"/></svg>',
    cal: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/></svg>',
    edit: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3l2.5 2.5L6 12.5H3.5V10z"/></svg>',
    trash: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>',
  };
  var UI_KEY = 'cade-reminders-ui';

  function open(host) {
    var H = host, M = H.M, E = withItemOps(H.engine), esc = H.esc;
    if (P && P.el && P.el.isConnected) {
      if (Cade.isMinimized && Cade.isMinimized(P.el) && Cade.restorePanel) Cade.restorePanel(P.el);
      renderAll(true);
      try { P.q.focus({ preventScroll: true }); } catch (e) {}
      return;
    }
    var el = Cade.mkPanel(H.PANEL_ID, '⏰ Reminders',
      '<div class="rmp">' +
        '<div class="rmp-top">' +
          '<div class="rmp-next" aria-live="polite"></div>' +
          '<div class="rmp-add">' +
            '<div class="rmp-qrow"><input type="text" class="rmp-q" maxlength="300" autocomplete="off" enterkeyhint="done" spellcheck="false" aria-label="New reminder" aria-describedby="rmp-prev" placeholder="Remind me… e.g. “call mom at 6pm”">' +
            '<button type="button" class="rmp-btn rmp-pri rmp-addbtn" data-act="add" disabled>Add</button></div>' +
            '<div class="rmp-prev" id="rmp-prev"></div>' +
            '<div class="rmp-chips" role="group" aria-label="Quick times"></div>' +
            '<div class="rmp-pick" hidden></div>' +
          '</div>' +
        '</div>' +
        '<div class="rmp-main" tabindex="-1"></div>' +
        '<div class="rmp-foot"><button type="button" class="rmp-btn rmp-sm" data-act="insert" title="Insert an @remind! token at the cursor">Insert reminder in note</button>' +
          '<span class="rmp-hint">Rings while the app is open on any device</span></div>' +
      '</div>');
    var tools = document.createElement('div');
    tools.className = 'rmp-tools';
    tools.innerHTML = '<button type="button" class="rmp-hbtn" data-act="settings" aria-pressed="false" title="Alert settings" aria-label="Alert settings">' + ICO.gear + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var ui = {};
    try { ui = JSON.parse(Cade.store.get(UI_KEY) || '{}') || {}; } catch (e) {}
    P = {
      el: el, H: H, main: el.querySelector('.rmp-main'), next: el.querySelector('.rmp-next'), q: el.querySelector('.rmp-q'),
      prev: el.querySelector('.rmp-prev'), chips: el.querySelector('.rmp-chips'), pick: el.querySelector('.rmp-pick'),
      addBtn: el.querySelector('.rmp-addbtn'), tools: tools,
      view: 'list', chip: null, edit: null, more: null, pastOpen: !!ui.past, rows: [], sig: '', nsig: '', stale: false,
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-restore', function () { renderAll(true); });
    H.onRefresh(function () { if (P && !(Cade.isMinimized && Cade.isMinimized(P.el))) renderAll(false); });
    renderChips();
    renderPick();
    updatePreview();
    renderAll(true);
    H.refresh();   // the alert card folds into the panel while it's open
    try { P.q.focus({ preventScroll: true }); } catch (e) {}

    // ---------------------------------------------------------------
    function cleanup() {
      H.onRefresh(null);
      closeMore(true);
      H.closeMenu(true);
      P = null;
      setTimeout(H.refresh, 0);   // the alert card comes back out of the panel
    }
    function close() {
      if (!P) return;
      var p = P.el;
      p.remove();
      cleanup();
      try { if (window.editor) window.editor.focus(); } catch (e) {}
    }
    function saveUI() { try { Cade.store.set(UI_KEY, JSON.stringify({ past: P.pastOpen ? 1 : 0 })); } catch (e) {} }
    function now() { return H.now(); }

    // ---- quick add ----
    function chipDefs(t) {
      var d = new Date(t), out = [
        { id: '10m', label: '+10m', at: t + 10 * MIN },
        { id: '30m', label: '+30m', at: t + 30 * MIN },
        { id: '1h', label: '+1h', at: t + HOUR },
      ];
      var tonight = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20, 0).getTime();
      if (tonight - t >= 15 * MIN) out.push({ id: 'tonight', label: 'Tonight', at: tonight });
      var tom = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0).getTime();
      out.push({ id: 'tom', label: 'Tomorrow ' + H.fmtTime(tom), at: tom });
      out.push({ id: 'pick', label: 'Pick…' });
      return out;
    }
    function renderChips() {
      P.chips.innerHTML = chipDefs(now()).map(function (c) {
        return '<button type="button" class="rmp-chip' + (P.chip === c.id ? ' on' : '') + '" data-chip="' + c.id + '" aria-pressed="' + (P.chip === c.id) + '">' + esc(c.label) + '</button>';
      }).join('');
      if (P.chip && !chipDefs(now()).some(function (c) { return c.id === P.chip; })) P.chip = null;
    }
    function renderPick() {
      var d = new Date(now() + 30 * MIN);
      d.setSeconds(0, 0);
      P.pick.innerHTML = '<label class="rmp-fl"><span class="rmp-ml">Repeat</span><select class="rmp-sel" data-f="prec">' + recurOptions('') + '</select></label>' +
        '<label class="rmp-fl rmp-grow" data-show="once"><span class="rmp-ml">When</span><input type="datetime-local" class="rmp-in" data-f="pdt" value="' + dtValue(d.getTime()) + '"></label>' +
        '<label class="rmp-fl rmp-grow" data-show="recur" hidden><span class="rmp-ml">At</span><input type="time" class="rmp-in" data-f="ptm" value="09:00"></label>';
    }
    function recurOptions(sel) {
      return [['', 'Once'], ['daily', 'Daily'], ['weekdays', 'Weekdays']].concat(DOW_NAMES.map(function (n, i) { return ['w' + i, 'Every ' + n]; }))
        .map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === sel ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    }
    function dtValue(ts) {
      var d = new Date(ts);
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    function recurFrom(sel, tm) {
      if (!sel) return null;
      var p = String(tm || '09:00').split(':');
      var r = { hh: Math.min(23, +p[0] || 0), mm: Math.min(59, +p[1] || 0) };
      if (sel === 'daily' || sel === 'weekdays') r.kind = sel; else { r.kind = 'weekly'; r.dow = +sel.slice(1); }
      return r;
    }
    function pickWhen() {
      var sel = P.pick.querySelector('[data-f="prec"]').value;
      if (sel) return { recur: recurFrom(sel, P.pick.querySelector('[data-f="ptm"]').value) };
      var v = P.pick.querySelector('[data-f="pdt"]').value, ts = v ? new Date(v).getTime() : NaN;
      return isFinite(ts) ? { at: ts, past: ts <= now() } : null;
    }
    // What would be added right now: { msg, at | recur, past? } or null.
    function draft() {
      var text = P.q.value, t = now();
      if (P.chip === 'pick') { var w = pickWhen(); return w ? Object.assign({ msg: text.trim() }, w) : null; }
      if (P.chip) {
        var c = chipDefs(t).filter(function (x) { return x.id === P.chip; })[0];
        return c ? { msg: text.trim(), at: c.at } : null;
      }
      var p = parseQuick(text, t);
      return p && (p.at || p.recur) ? p : null;
    }
    function describe(d) {
      if (!d) return '';
      if (d.recur) return '↻ ' + recurText(d.recur);
      var t = now();
      return H.whenLabel(d.at) + (d.at > t ? ' · ' + M.relLabel(d.at - t) : '');
    }
    // "Every Mon at 9:00 AM" / "Weekdays at 08:30" (the locale's clock, unlike the token syntax)
    function recurText(rec) {
      var k = rec.kind === 'daily' ? 'Daily' : rec.kind === 'weekdays' ? 'Weekdays' : 'Every ' + DOW_NAMES[rec.dow];
      return k + ' at ' + H.fmtTime(new Date(2000, 0, 3, rec.hh, rec.mm).getTime());
    }
    function updatePreview() {
      var text = P.q.value.trim(), d = draft(), html = '', ok = false;
      if (d && d.past) html = '<span class="rmp-pv-bad">That time has passed — pick a later one</span>';
      else if (d) {
        ok = true;
        html = '<span class="rmp-pv-when">' + esc(describe(d)) + '</span>' + (d.msg ? '<span class="rmp-pv-msg">' + esc(d.msg) + '</span>' : '<span class="rmp-pv-dim">“Reminder”</span>');
      } else if (text) html = '<span class="rmp-pv-dim">Add a time: “at 6pm”, “in 20 min”, “tomorrow 9”, “every mon 9:00” — or tap a chip</span>';
      else html = '<span class="rmp-pv-dim">Try “stretch in 20 min” or “weekdays 8:30 meds”</span>';
      P.prev.innerHTML = html;
      P.prev.classList.toggle('ok', ok);
      P.addBtn.disabled = !ok;
    }
    function addFromDraft() {
      var d = draft();
      if (!d || d.past) { updatePreview(); return; }
      var it = E.addItem({ msg: d.msg || 'Reminder', at: d.at || null, recur: d.recur || null });
      if (!it) return;
      P.q.value = '';
      P.chip = null;
      renderChips();
      P.pick.hidden = true;
      updatePreview();
      H.refresh();
      H.toast('Reminder set · ' + describe(d), 'success', 1800);
      try { P.q.focus({ preventScroll: true }); } catch (e) {}
    }

    // ---- render ----
    function renderAll(force) {
      if (!P) return;
      renderNext();
      if (P.view === 'settings') { if (force) renderSettings(); return; }
      if (P.edit || P.more) { P.stale = true; return; }
      renderList(force);
    }
    function renderNext() {
      var t = now(), nx = E.next(t), al = E.alerts(), html;
      if (al.length) {
        html = '<div class="rmp-ml rmp-warn">Needs attention</div><div class="rmp-nv"><span class="rmp-nm">' + esc(al.length === 1 ? al[0].msg : al.length + ' reminders') + '</span></div>' +
          (nx ? '<div class="rmp-ns">Then: ' + esc(nx.msg) + ' · ' + esc(H.whenLabel(nx.at)) + '</div>' : '');
      } else if (nx) {
        html = '<div class="rmp-ml">Next</div><div class="rmp-nv"><span class="rmp-nm">' + esc(nx.msg) + '</span><span class="rmp-nr">' + esc(M.relLabel(nx.at - t)) + '</span></div>' +
          '<div class="rmp-ns">' + esc(H.whenLabel(nx.at)) + (srcLabel(nx) ? ' · ' + esc(srcLabel(nx)) : '') + (nx.recur ? ' · ↻ ' + esc(recurText(nx.recur)) : '') + '</div>';
      } else html = '<div class="rmp-ml">Next</div><div class="rmp-nv"><span class="rmp-nm rmp-dim">Nothing scheduled</span></div>';
      if (html !== P.nsig) { P.nsig = html; P.next.innerHTML = html; }
    }
    function srcLabel(r) {
      if (r.kind === 'cal') return 'Calendar';
      if (r.room && r.room !== '(local)') return r.room;
      if (r.kind === 'doc') return 'this note';
      return '';
    }
    function rowSig(r) { return [r.key, r.at, r.msg, r.room || '', r.status || '', r.recur ? recurLabel(r.recur) : '', r.snoozeOf ? 1 : 0].join('|'); }
    function renderList(force) {
      var t = now(), nd = new Date(t);
      var alerts = E.alerts(), up = E.upcoming(t), past = E.past(t);
      var tomorrow0 = new Date(nd.getFullYear(), nd.getMonth(), nd.getDate() + 1).getTime();
      var day2 = tomorrow0 + DAY, week = new Date(nd.getFullYear(), nd.getMonth(), nd.getDate() + 7).getTime();
      var g = { today: [], tomorrow: [], week: [], later: [], recur: [] };
      up.forEach(function (r) {
        if (r.recur) { g.recur.push(r); if (r.at < tomorrow0) g.today.push(r); return; }
        if (r.at < tomorrow0) g.today.push(r);
        else if (r.at < day2) g.tomorrow.push(r);
        else if (r.at < week) g.week.push(r);
        else g.later.push(r);
      });
      var minute = Math.floor(t / MIN);
      var sig = [minute, P.pastOpen, alerts.map(function (a) { return a.key + a.missed + a.elsewhere; }).join(','),
        up.map(rowSig).join(';'), past.map(rowSig).join(';')].join('#');
      if (!force && !P.stale && sig === P.sig) return;
      P.sig = sig;
      P.stale = false;
      P.rows = [];
      var html = '';
      if (alerts.length) {
        html += sec('attn', 'Needs attention', alerts.length, alerts.map(attnRow).join(''), 'rmp-sec-warn');
      }
      if (g.today.length || up.length) html += sec('today', 'Today', g.today.length, g.today.map(function (r) { return upRow(r, 'time'); }).join('') || '<div class="rmp-empty-row">Nothing else today</div>');
      if (g.tomorrow.length) html += sec('tomorrow', 'Tomorrow', g.tomorrow.length, g.tomorrow.map(function (r) { return upRow(r, 'time'); }).join(''));
      if (g.week.length) html += sec('week', 'This week', g.week.length, g.week.map(function (r) { return upRow(r, 'dow'); }).join(''));
      if (g.later.length) html += sec('later', 'Later', g.later.length, g.later.map(function (r) { return upRow(r, 'date'); }).join(''));
      if (g.recur.length) html += sec('recur', 'Recurring', g.recur.length, g.recur.map(recurRow).join(''));
      if (!up.length && !alerts.length) {
        html += '<div class="rmp-empty"><b>Nothing scheduled.</b> Type “stretch in 20 min” or “every mon 9:00 review” above, ' +
          'or write <code>@remind!18:30!call mom</code> in any note. Alerts stay on screen and chime until you tap Done or Snooze.</div>';
      }
      if (past.length) {
        html += '<section class="rmp-sec rmp-past' + (P.pastOpen ? ' open' : '') + '">' +
          '<button type="button" class="rmp-sh rmp-sh-btn" data-act="past" aria-expanded="' + P.pastOpen + '"><span>Past 24h</span><span class="rmp-n">' + past.length + '</span>' + ICO.chev + '</button>' +
          (P.pastOpen ? '<div class="rmp-rows">' + past.map(pastRow).join('') + '</div>' : '') + '</section>';
      }
      html += '<p class="rmp-note">Reminders ring while Cade.txt is open on any of your devices. For an alarm when it’s closed, use ⋯ → <b>Add to calendar (.ics)</b>.</p>';
      var st = P.main.scrollTop, ae = document.activeElement, fk = null;
      if (ae && P.main.contains(ae)) fk = { act: ae.getAttribute('data-act'), key: ae.getAttribute('data-k') };
      P.main.innerHTML = html;
      P.main.scrollTop = st;
      if (fk && fk.key) {
        var again = P.main.querySelector('[data-k="' + cssEsc(fk.key) + '"][data-act="' + (fk.act || 'row') + '"]');
        if (again) again.focus({ preventScroll: true });
      }
    }
    function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }
    function sec(id, title, n, body, cls) {
      return '<section class="rmp-sec ' + (cls || '') + '" data-sec="' + id + '"><h3 class="rmp-sh"><span>' + esc(title) + '</span><span class="rmp-n">' + n + '</span></h3><div class="rmp-rows">' + body + '</div></section>';
    }
    function addRow(r) { P.rows.push(r); return P.rows.length - 1; }
    function timeCol(r, mode) {
      var d = new Date(r.at);
      var top = H.fmtTime(r.at), sub = '';
      if (mode === 'dow') sub = DOW_NAMES[d.getDay()] + ' ' + d.getDate();
      else if (mode === 'date') sub = d.getDate() + ' ' + M.MON_NAMES[d.getMonth()] + (d.getFullYear() !== new Date(now()).getFullYear() ? ' ' + d.getFullYear() : '');
      return '<span class="rmp-t"><b>' + esc(top) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</span>';
    }
    function chips(r) {
      var out = [];
      var s = srcLabel(r);
      if (r.kind === 'cal') out.push('<span class="rmp-tag rmp-tag-cal">Calendar</span>');
      else if (s && r.kind === 'doc') out.push('<span class="rmp-tag rmp-tag-doc" title="From a note">' + esc(s) + '</span>');
      else if (s) out.push('<span class="rmp-tag">' + esc(s) + '</span>');
      if (r.snoozeOf) out.push('<span class="rmp-tag rmp-tag-snz">Snoozed</span>');
      return out.join('');
    }
    function upRow(r, mode) {
      var i = addRow(r), t = now();
      var meta = chips(r) + (r.recur ? '<span class="rmp-rec">↻ ' + esc(recurText(r.recur)) + '</span>' : '') +
        (mode === 'time' && r.at - t < 12 * HOUR ? '<span class="rmp-rel">' + esc(M.relLabel(r.at - t)) + '</span>' : '');
      return '<div class="rmp-row" data-i="' + i + '">' +
        '<button type="button" class="rmp-rb" data-act="row" data-i="' + i + '" data-k="' + esc(r.key) + '" title="' + esc(rowTitle(r)) + '">' + timeCol(r, mode) +
          '<span class="rmp-x"><span class="rmp-m">' + esc(r.msg) + '</span>' + (meta ? '<span class="rmp-s">' + meta + '</span>' : '') + '</span></button>' +
        '<button type="button" class="rmp-ib" data-act="more" data-i="' + i + '" data-k="' + esc(r.key) + '" aria-haspopup="menu" aria-label="More for ' + esc(r.msg) + '">' + ICO.more + '</button></div>';
    }
    function rowTitle(r) { return r.kind === 'm' ? 'Edit' : r.kind === 'cal' ? 'Open Calendar' : 'Open in the note'; }
    function recurRow(r) {
      var i = addRow(r);
      return '<div class="rmp-row" data-i="' + i + '">' +
        '<button type="button" class="rmp-rb" data-act="row" data-i="' + i + '" data-k="rec:' + esc(r.key) + '" title="' + esc(rowTitle(r)) + '">' +
          '<span class="rmp-t rmp-t-rec"><b>' + esc(H.fmtTime(new Date(2000, 0, 3, r.recur.hh, r.recur.mm).getTime())) + '</b><i>' + esc(r.recur.kind === 'daily' ? 'Daily' : r.recur.kind === 'weekdays' ? 'Mon–Fri' : DOW_NAMES[r.recur.dow]) + '</i></span>' +
          '<span class="rmp-x"><span class="rmp-m">' + esc(r.msg) + '</span><span class="rmp-s">' + chips(r) + '<span class="rmp-rel">next ' + esc(H.whenLabel(r.at)) + '</span></span></span></button>' +
        '<button type="button" class="rmp-ib" data-act="more" data-i="' + i + '" data-k="rec:' + esc(r.key) + '" aria-haspopup="menu" aria-label="More for ' + esc(r.msg) + '">' + ICO.more + '</button></div>';
    }
    function attnRow(a) {
      var i = addRow(a);
      var due = a.ext ? (a.body || '') : (a.missed ? 'missed · ' + H.whenLabel(a.at) : (a.elsewhere ? 'due ' + H.fmtTime(a.at) + ' · also on another device' : 'due now · ' + H.fmtTime(a.at)));
      return '<div class="rmp-row rmp-attn" data-i="' + i + '">' +
        '<span class="rmp-t"><b>' + esc(a.ext ? (a.icon || '🔔') : H.fmtTime(a.at)) + '</b></span>' +
        '<span class="rmp-x"><span class="rmp-m">' + esc(a.msg) + '</span><span class="rmp-s">' + (a.ext ? (a.source ? '<span class="rmp-tag">' + esc(a.source) + '</span>' : '') : chips(a)) + '<span class="rmp-rel">' + esc(due) + '</span></span></span>' +
        '<span class="rmp-acts">' +
          '<button type="button" class="rmp-btn rmp-sm rmp-ok" data-act="adone" data-i="' + i + '" data-k="' + esc(a.key) + '">' + ICO.check + '<span>' + esc((a.ext && a.doneLabel) || 'Done') + '</span></button>' +
          (a.ext && !(a.cbs && a.cbs.onSnooze) ? '' : '<button type="button" class="rmp-btn rmp-sm" data-act="asnooze" data-i="' + i + '" data-k="' + esc(a.key) + '" aria-haspopup="menu">' + ICO.snooze + '<span>' + esc((a.ext && a.snoozeLabel) || 'Snooze') + '</span></button>') +
        '</span></div>';
    }
    function pastRow(r) {
      var i = addRow(r);
      var st = r.status, label = st === 'snoozed' ? '→ ' + H.fmtTime(r.snoozedTo) : st === 'done' ? 'done' : st === 'active' ? 'ringing' : st === 'rang' ? 'rang' : 'missed';
      return '<div class="rmp-row rmp-prow" data-i="' + i + '">' +
        '<span class="rmp-t"><b>' + esc(H.fmtTime(r.at)) + '</b></span>' +
        '<span class="rmp-x"><span class="rmp-m">' + esc(r.msg) + '</span><span class="rmp-s">' + chips(r) + '</span></span>' +
        '<span class="rmp-st rmp-st-' + st + '">' + esc(label) + '</span>' +
        '<button type="button" class="rmp-ib" data-act="dismiss" data-i="' + i + '" data-k="p:' + esc(r.key) + '" aria-label="Hide ' + esc(r.msg) + ' from this list" title="Hide">' + ICO.x + '</button></div>';
    }

    // ---- inline edit (managed items) ----
    function startEdit(i) {
      var r = P.rows[i];
      if (!r || r.kind !== 'm') return;
      var it = E.items().filter(function (x) { return x.id === r.id; })[0];
      if (!it) return;
      closeMore(true);
      P.edit = { id: it.id, i: i };
      var rowEl = P.main.querySelector('.rmp-row[data-i="' + i + '"]');
      if (!rowEl) return;
      var sel = it.recur ? (it.recur.kind === 'weekly' ? 'w' + it.recur.dow : it.recur.kind) : '';
      var dt = dtValue(it.at || (now() + 30 * MIN));
      var tm = it.recur ? M.pad2(it.recur.hh) + ':' + M.pad2(it.recur.mm) : '09:00';
      var form = document.createElement('div');
      form.className = 'rmp-edit';
      form.setAttribute('data-i', String(i));
      form.innerHTML = '<label class="rmp-fl"><span class="rmp-ml">Message</span><input type="text" class="rmp-in" data-f="emsg" maxlength="300" value="' + esc(it.msg) + '"></label>' +
        '<div class="rmp-erow"><label class="rmp-fl"><span class="rmp-ml">Repeat</span><select class="rmp-sel" data-f="erec">' + recurOptions(sel) + '</select></label>' +
          '<label class="rmp-fl rmp-grow" data-show="once"' + (sel ? ' hidden' : '') + '><span class="rmp-ml">When</span><input type="datetime-local" class="rmp-in" data-f="edt" value="' + dt + '"></label>' +
          '<label class="rmp-fl rmp-grow" data-show="recur"' + (sel ? '' : ' hidden') + '><span class="rmp-ml">At</span><input type="time" class="rmp-in" data-f="etm" value="' + tm + '"></label></div>' +
        '<div class="rmp-eacts"><button type="button" class="rmp-btn rmp-pri rmp-sm" data-act="esave">Save</button><button type="button" class="rmp-btn rmp-sm" data-act="ecancel">Cancel</button>' +
          '<span class="rmp-eerr" role="alert"></span><button type="button" class="rmp-btn rmp-sm rmp-danger" data-act="edel">' + ICO.trash + '<span>Delete</span></button></div>';
      rowEl.replaceWith(form);
      var inp = form.querySelector('[data-f="emsg"]');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    function endEdit() {
      P.edit = null;
      renderAll(true);
    }
    function saveEdit(form) {
      var id = P.edit.id;
      var msg = form.querySelector('[data-f="emsg"]').value.trim() || 'Reminder';
      var sel = form.querySelector('[data-f="erec"]').value, patch = { msg: msg };
      if (sel) { patch.recur = recurFrom(sel, form.querySelector('[data-f="etm"]').value); patch.at = null; }
      else {
        var v = form.querySelector('[data-f="edt"]').value, ts = v ? new Date(v).getTime() : NaN;
        var it = E.items().filter(function (x) { return x.id === id; })[0];
        if (!isFinite(ts)) { form.querySelector('.rmp-eerr').textContent = 'Pick a date and time'; return; }
        if (ts <= now() && !(it && it.at === ts)) { form.querySelector('.rmp-eerr').textContent = 'That time has passed'; return; }
        patch.at = ts; patch.recur = null;
      }
      E.updateItem(id, patch);
      P.edit = null;
      H.refresh();
      renderAll(true);
      H.toast('Saved', 'success', 1400);
    }
    function deleteRow(r) {
      if (!r || r.kind !== 'm') return;
      var it = E.deleteItem(r.id);
      P.edit = null;
      H.refresh();
      renderAll(true);
      if (it) showUndo('Deleted “' + clip(it.msg, 32) + '”', function () { E.restoreItem(it); H.refresh(); });
    }
    function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
    function showUndo(text, fn) {
      var box = document.getElementById('toast-container') || document.body;
      var t = document.createElement('div');
      t.className = 'toast rmp-undo';
      t.setAttribute('role', 'status');
      t.innerHTML = '<span>' + esc(text) + '</span><button type="button" class="rmp-undo-btn">Undo</button>';
      box.appendChild(t);
      var gone = false;
      function remove() { if (gone) return; gone = true; t.style.animation = 'toastOut 200ms ease forwards'; setTimeout(function () { t.remove(); }, 200); }
      t.querySelector('button').addEventListener('click', function () { if (gone) return; fn(); remove(); H.toast('Restored', 'success', 1400); });
      setTimeout(remove, 7000);
    }

    // ---- row menu (⋯) ----
    function closeMore(silent) {
      if (!P || !P.more) return;
      var m = P.more;
      P.more = null;
      m.el.remove();
      m.off();
      if (!silent && m.anchor.isConnected) m.anchor.focus({ preventScroll: true });
      if (P.stale) renderAll(false);
    }
    function openMore(btn, i) {
      if (P.more && P.more.anchor === btn) { closeMore(); return; }
      closeMore(true);
      H.closeMenu(true);
      var r = P.rows[i];
      if (!r) return;
      var items = [];
      if (r.kind === 'm') items.push(['edit', ICO.edit, 'Edit']);
      if (r.kind === 'doc') items.push(['goto', ICO.open, 'Open in the note']);
      if (r.kind === 'cal') items.push(['goto', ICO.open, 'Open Calendar']);
      if (r.kind === 'm' && r.room) items.push(['goto', ICO.open, 'Open ' + r.room]);
      items.push(['ics', ICO.cal, 'Add to calendar (.ics)']);
      if (r.kind === 'm') items.push(['del', ICO.trash, 'Delete']);
      var doc = btn.ownerDocument || document;
      var m = doc.createElement('div');
      m.className = 'rmd-menu rmp-more';
      m.setAttribute('role', 'menu');
      m.innerHTML = items.map(function (x) { return '<button type="button" role="menuitem" class="rmd-mi' + (x[0] === 'del' ? ' rmp-mi-danger' : '') + '" data-m="' + x[0] + '"><span class="rmp-mil">' + x[1] + esc(x[2]) + '</span></button>'; }).join('');
      doc.body.appendChild(m);
      var rc = btn.getBoundingClientRect(), w = doc.defaultView || window;
      var left = Math.max(8, Math.min(w.innerWidth - m.offsetWidth - 8, rc.right - m.offsetWidth));
      var top = rc.bottom + 4;
      if (top + m.offsetHeight > w.innerHeight - 8) top = Math.max(8, rc.top - m.offsetHeight - 4);
      m.style.left = left + 'px'; m.style.top = top + 'px';
      var outside = function (e) { if (P && P.more && !m.contains(e.target) && e.target !== btn && !btn.contains(e.target)) closeMore(true); };
      doc.addEventListener('pointerdown', outside, true);
      P.more = { el: m, anchor: btn, i: i, off: function () { doc.removeEventListener('pointerdown', outside, true); } };
      m.addEventListener('keydown', function (e) {
        var list = [].slice.call(m.querySelectorAll('.rmd-mi')), k = list.indexOf(doc.activeElement);
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMore(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); list[(k + 1) % list.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); list[(k - 1 + list.length) % list.length].focus(); }
        else if (e.key === 'Tab') closeMore(true);
        e.stopPropagation();
      });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-m]');
        if (!b) return;
        var act = b.getAttribute('data-m');
        closeMore(true);
        if (act === 'edit') startEdit(i);
        else if (act === 'goto') goRow(r);
        else if (act === 'ics') downloadICS(r);
        else if (act === 'del') deleteRow(r);
      });
      var first = m.querySelector('.rmd-mi');
      if (first) first.focus({ preventScroll: true });
    }
    function goRow(r) {
      if (r.kind === 'cal') { try { Cade.runCommand('Calendar Events'); } catch (e) {} return; }
      if (r.kind === 'doc' || r.room) H.gotoToken(r.room, r.spec || null, r.msg);
    }
    function downloadICS(r) {
      var rem = { key: r.base || r.key, msg: r.msg, room: r.room };
      if (r.recur) rem.recur = r.recur; else rem.at = r.at;
      var txt = toICS(rem, now());
      try {
        var blob = new Blob([txt], { type: 'text/calendar;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = (String(r.msg || 'reminder').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'reminder') + '.ics';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        H.toast('Calendar file saved — open it to add the alarm', 'success', 2800);
      } catch (e) { H.toast('Couldn’t create the calendar file', 'error', 2400); }
    }

    // ---- settings ----
    function seg(key, opts, cur, label) {
      return '<div class="rmp-seg" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
        var on = String(o[0]) === String(cur);
        return '<button type="button" class="rmp-sgb' + (on ? ' on' : '') + '" data-set="' + key + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div>';
    }
    function renderSettings() {
      var s = E.settings(), perm = H.perm();
      var permLabel = { granted: 'Allowed', denied: 'Blocked', 'default': 'Not enabled', unsupported: 'Not available here' }[perm] || perm;
      var permCls = { granted: 'ok', denied: 'bad', 'default': 'warn' }[perm] || 'dim';
      var html = '<div class="rmp-set">' +
        '<div class="rmp-setrow"><div class="rmp-ml">Sound</div>' + seg('sound', [['off', 'Off'], ['glass', 'Glass'], ['bell', 'Bell'], ['marimba', 'Marimba']], s.sound, 'Sound') + '</div>' +
        '<div class="rmp-setrow"><div class="rmp-ml">Volume <span class="rmp-val">' + s.volume + '%</span></div>' +
          '<div class="rmp-vol"><input type="range" min="0" max="100" step="5" value="' + s.volume + '" data-f="vol" aria-label="Volume"' + (s.sound === 'off' ? ' disabled' : '') + '>' +
          '<button type="button" class="rmp-btn rmp-sm" data-act="test-sound">Test</button></div></div>' +
        '<div class="rmp-setrow"><div class="rmp-ml">Repeat until done</div>' + seg('repeat', [[0, 'Off'], [1, '1 min'], [2, '2 min'], [5, '5 min'], [10, '10 min']], s.repeat, 'Repeat interval') +
          '<p class="rmp-help">Chime and notify again at this interval, up to ' + M.RING_CAP + ' times; then the alert stays on screen quietly.</p></div>' +
        '<div class="rmp-setrow"><div class="rmp-ml">Other devices</div>' + seg('escalate', [[0, 'Off'], [1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']], s.escalate, 'Cross-device escalation') +
          '<p class="rmp-help">When a reminder rang on another device and nobody answered it within this time, ring here too.</p></div>' +
        '<div class="rmp-setrow"><div class="rmp-ml">System notifications <span class="rmp-pill rmp-pill-' + permCls + '">' + esc(permLabel) + '</span></div>' +
          '<div class="rmp-setacts">' +
            (perm === 'default' ? '<button type="button" class="rmp-btn rmp-pri rmp-sm" data-act="perm">Enable</button>' : '') +
            (perm === 'granted' ? '<button type="button" class="rmp-btn rmp-sm" data-act="test-notify">Send test notification</button>' : '') +
            '<label class="rmp-tog"><input type="checkbox" data-f="notify"' + (s.notify ? ' checked' : '') + (perm !== 'granted' ? ' disabled' : '') + '><span>Notify when the app is in the background</span></label>' +
          '</div>' +
          (perm === 'denied' ? '<p class="rmp-help">Blocked in this browser’s site settings. Alerts still show in the app with sound.</p>' : '') +
          (perm === 'unsupported' ? '<p class="rmp-help">This browser has no system notifications here (on iPhone, add Cade.txt to the Home Screen first).</p>' : '') +
        '</div>' +
        '<div class="rmp-setrow"><label class="rmp-tog"><input type="checkbox" data-f="vibrate"' + (s.vibrate ? ' checked' : '') + '><span>Vibrate (phones)</span></label></div>' +
        '<p class="rmp-note">In-app reminders ring only while Cade.txt is open on one of your devices. For alarms when it’s closed, add a reminder to your calendar (⋯ → Add to calendar).</p>' +
        '<div class="rmp-setfoot"><button type="button" class="rmp-btn rmp-sm" data-act="settings">Done</button></div>' +
        '</div>';
      P.main.innerHTML = html;
    }
    function setView(v) {
      P.view = v;
      var b = P.tools.querySelector('[data-act="settings"]');
      b.setAttribute('aria-pressed', String(v === 'settings'));
      b.classList.toggle('on', v === 'settings');
      P.sig = '';
      if (v === 'settings') renderSettings(); else renderAll(true);
      try { P.main.scrollTop = 0; P.main.focus({ preventScroll: true }); } catch (e) {}
    }

    // ---- events ----
    function onClick(e) {
      if (!P) return;
      var chip = e.target.closest('[data-chip]');
      if (chip) {
        var id = chip.getAttribute('data-chip');
        P.chip = P.chip === id ? null : id;
        P.pick.hidden = P.chip !== 'pick';
        if (P.chip === 'pick') renderPick();
        renderChips();
        updatePreview();
        if (P.chip === 'pick') { var f = P.pick.querySelector('[data-f="pdt"]'); if (f) f.focus(); } else P.q.focus({ preventScroll: true });
        return;
      }
      var b = e.target.closest('[data-act], [data-set]');
      if (!b || !P.el.contains(b)) return;
      if (b.hasAttribute('data-set')) {
        var key = b.getAttribute('data-set'), v = b.getAttribute('data-v'), patch = {};
        patch[key] = key === 'sound' ? v : +v;
        E.setSettings(patch);
        H.refresh();
        renderSettings();
        var again = P.main.querySelector('[data-set="' + key + '"][data-v="' + v + '"]');
        if (again) again.focus({ preventScroll: true });
        if (key === 'sound' && v !== 'off') H.chime();
        return;
      }
      var act = b.getAttribute('data-act'), i = +b.getAttribute('data-i'), r = P.rows[i];
      switch (act) {
        case 'add': addFromDraft(); break;
        case 'insert': if (H.insertToken()) H.toast('Inserted — edit the time and message in the note', 'success', 2200); break;
        case 'settings': setView(P.view === 'settings' ? 'list' : 'settings'); break;
        case 'past': P.pastOpen = !P.pastOpen; saveUI(); renderAll(true); var pb = P.main.querySelector('[data-act="past"]'); if (pb) pb.focus({ preventScroll: true }); break;
        case 'row':
          if (!r) break;
          if (r.kind === 'm') startEdit(i); else goRow(r);
          break;
        case 'more': openMore(b, i); break;
        case 'adone': if (r) { H.done(r.key); } break;
        case 'asnooze': if (r) H.snoozeMenu(b, r.key); break;
        case 'dismiss': if (r) { E.dismissPast(r.key); renderAll(true); } break;
        case 'esave': saveEdit(b.closest('.rmp-edit')); break;
        case 'ecancel': endEdit(); break;
        case 'edel': { var er = P.rows[P.edit && P.edit.i]; deleteRow(er); break; }
        case 'test-sound': if (!H.chime()) H.toast('Sound is blocked until you tap somewhere in the app', 'error', 2600); break;
        case 'perm': H.requestPerm().then(function () { if (P && P.view === 'settings') renderSettings(); }); break;
        case 'test-notify': H.testNotify().then(function (ok) { H.toast(ok ? 'Test notification sent' : 'Couldn’t show a notification', ok ? 'success' : 'error', 2200); }); break;
      }
    }
    function onInput(e) {
      var t = e.target;
      if (t === P.q) { updatePreview(); return; }
      var f = t.getAttribute('data-f');
      if (f === 'vol') {
        E.setSettings({ volume: +t.value });
        var lab = P.main.querySelector('.rmp-val');
        if (lab) lab.textContent = t.value + '%';
      } else if (f === 'pdt' || f === 'ptm') updatePreview();
    }
    function onChange(e) {
      var t = e.target, f = t.getAttribute('data-f');
      if (f === 'vol') H.chime();
      else if (f === 'notify' || f === 'vibrate') { var p = {}; p[f] = t.checked; E.setSettings(p); }
      else if (f === 'prec' || f === 'erec') {
        var box = f === 'prec' ? P.pick : t.closest('.rmp-edit');
        var once = !t.value;
        box.querySelector('[data-show="once"]').hidden = !once;
        box.querySelector('[data-show="recur"]').hidden = once;
        if (f === 'prec') updatePreview();
      } else if (f === 'pdt' || f === 'ptm') updatePreview();
    }
    function onKey(e) {
      if (!P) return;
      if (Cade.isMinimized && Cade.isMinimized(P.el)) return;
      var t = e.target, tag = t.tagName, k = e.key;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        e.stopPropagation();   // typing here must not reach the editor's shortcuts
        if (k === 'Enter' && !e.isComposing) {
          if (t === P.q || (P.chip === 'pick' && P.pick.contains(t))) { e.preventDefault(); addFromDraft(); return; }
          var ef = t.closest('.rmp-edit');
          if (ef && tag === 'INPUT') { e.preventDefault(); saveEdit(ef); return; }
        }
        if (k === 'Escape') {
          e.preventDefault();
          if (P.edit) { endEdit(); return; }
          if (P.chip) { P.chip = null; P.pick.hidden = true; renderChips(); updatePreview(); return; }
          if (t === P.q) {   // the add box: clear what's typed, then close
            if (P.q.value) { P.q.value = ''; updatePreview(); } else close();
            return;
          }
          t.blur();
          try { P.main.focus({ preventScroll: true }); } catch (x) {}
        }
        return;
      }
      if (k === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (H.menuOpen()) H.closeMenu();
        else if (P.more) closeMore();
        else if (P.edit) endEdit();
        else if (P.chip) { P.chip = null; P.pick.hidden = true; renderChips(); updatePreview(); }
        else if (P.view === 'settings') setView('list');
        else close();
      }
    }
  }

  window.__remindersUI = { open: open, Q: Q };
})();
