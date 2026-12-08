/* Note Charts engine — DOM-free. Pulls records out of note text with small
 * extraction rules, buckets and aggregates them, and draws the result as
 * monospace text charts. Shared by the Note Charts builder (notecharts.js)
 * and the ```chart editor plugin (plugins/chart-blocks); module.exports for
 * the node tests, window.__cadeNoteCharts in the browser.
 *
 * ── The ```chart block ─────────────────────────────────────────────────────
 *   ```chart
 *   title: Weight
 *   source: Health log            this note (default), a note name, several
 *                                 ("A, B"), or a glob ("2026-*"); quote names
 *                                 that hold a comma
 *   section: Weigh-ins            only lines under headings containing this
 *   rule: <date>: <number:kg>     one or more extraction rules (see below)
 *   filter: kg > 0                field = != > < >= <= ~ (contains) !~ value
 *   per: week                     auto | day | week | month | quarter | year | none
 *   agg: avg                      auto | sum | avg | count | min | max | last |
 *                                 first | median | cum (running total) | rate (% truthy)
 *   range: last 90 days           all | last N days/weeks/months/years | this/last
 *                                 week/month/quarter/year | ytd | 2026 | 2026-03 |
 *                                 since <date> | until <date> | <date>..<date>
 *   series: category              split into one series per value of a field
 *   x: date / y: kg               which fields to plot (defaults: first date, first number)
 *   fill: auto                    0 | prev | none | <number> — empty buckets
 *   smooth: 7                     moving average over N buckets
 *   goal: 70                      goal line / progress target
 *   type: line                    line | bar | hbar | stacked | spark | histogram |
 *                                 heatmap | scatter | progress | stats | table
 *   style: braille                line: braille | box | blocks | area
 *   width: auto                   or a fixed number of columns (e.g. 60)
 *   height: 8                     plot rows (auto adds a row or two so ticks
 *                                 sit on even rows)
 *   zero: auto                    yes | no — start the value axis at zero
 *   dates: auto                   mdy | dmy — how to read 3/4/2026
 *   weekstart: mon                mon | sun (week buckets, heatmap rows)
 *   sort: value                   value | asc | label | none (categories)
 *   limit: 12                     at most N categories (the rest → "other")
 *   bins: 10                      histogram bins
 *   ```
 *   Keys are case-insensitive and have friendly aliases (from: → source, by: →
 *   series, every: → per, target: → goal, chart: → type …). Lines starting
 *   with # or // are comments. Unknown keys are kept and reported.
 *
 * ── Extraction rules ─────────────────────────────────────────────────────────
 *   rule:      a pattern with placeholders, matched anywhere in a line:
 *              <date> <time> <datetime> <number> <money> <percent> <duration>
 *              <word> <text> <tag> and enum lists <good|ok|bad> (map to numbers
 *              with <bad=1|ok=2|good=3:mood>). Name a field with <type:name>
 *              (<number:kg>, <word:category>); <time?> is optional. Literal
 *              text matches loosely: any spacing around punctuation, case
 *              ignored, - matches – and —. \< writes a literal <.
 *   regex:     a raw regular expression; named groups become fields.
 *   table:     markdown tables — "table: Date, Weight" picks columns by header
 *              (empty or * takes every column).
 *   kv:        "key: value" lines → rows of { date, key, value }; list keys to
 *              keep ("kv: weight, mood") or leave empty for all.
 *   checklist: "- [x] item" lines → rows of { date, item, done }; optional text
 *              keeps only matching items.
 *   Rows without a date of their own take the nearest date above them: a
 *   heading or a line holding only a date, else a note named like a date.
 *   A heading that is a year ("# 2025") sets the year for yearless dates;
 *   otherwise a yearless date takes the year that keeps it closest to the
 *   previous date (the first one: not more than two weeks in the future).
 *   Fenced code blocks are skipped (so chart blocks never chart themselves).
 *
 * ── Numbers ──────────────────────────────────────────────────────────────────
 *   Signs (- + −), thousands commas, decimal commas (1,5), k / m / b suffixes
 *   written right after the digits (2.5k, 1.2m), units (70.2 kg, 5km, 12°C),
 *   currency ($12.50, €4, 12 USD, (5.00) is negative), percents, durations
 *   (1h30, 1h 30m, 90 min, 45s, 1:30 = h:mm) in minutes, times in minutes
 *   after midnight. Dates: 2026-12-08, 12/8/2026 (US order unless the first
 *   number is over 12 or "dates: dmy"), 8.12.2026 (day first), 12/8, Dec 8,
 *   Dec 8th 2026, 8 December, Tue, Dec 8, Dec 2026.
 *
 * Days are local calendar days held as integer day numbers (days since
 * 1970-01-01, computed through UTC), so bucketing never shifts across DST. */
(function (root) {
  'use strict';

  // =========================================================================
  // small utilities
  // =========================================================================
  var DAY = 864e5;
  var hasOwn = Object.prototype.hasOwnProperty;
  function own(o, k) { return hasOwn.call(o, k); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rep(ch, n) { var s = ''; n = n | 0; while (n-- > 0) s += ch; return s; }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  function hash(s) {
    s = String(s);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h.toString(36) + s.length.toString(36);
  }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s_\-.:()*`'"“”‘’\[\]]+/g, ''); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fill(n, v) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = v; return a; }

  // Display width of a code point in a monospace font (0 combining, 2 wide).
  function cpW(c) {
    if (c === 0x200d || (c >= 0x300 && c <= 0x36f) || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0x1f3fb && c <= 0x1f3ff) || c === 0x20e3) return 0;
    if ((c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0x303e) || (c >= 0x3041 && c <= 0x33ff) ||
        (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff) || (c >= 0xa000 && c <= 0xa4cf) ||
        (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) ||
        (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1f64f) ||
        (c >= 0x1f680 && c <= 0x1f6ff) || (c >= 0x1f900 && c <= 0x1f9ff) || (c >= 0x1fa70 && c <= 0x1faff) ||
        (c >= 0x20000 && c <= 0x3fffd)) return 2;
    return 1;
  }
  function strW(s) {
    s = String(s);
    var w = 0;
    for (var i = 0; i < s.length; i++) { var c = s.codePointAt(i); if (c > 0xffff) i++; w += cpW(c); }
    return w;
  }
  // Cut to a display width, ending in … when shortened.
  function fitW(s, w) {
    s = String(s);
    if (w <= 0) return '';
    if (strW(s) <= w) return s;
    var out = '', used = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.codePointAt(i), ch = String.fromCodePoint(c), cw = cpW(c);
      if (c > 0xffff) i++;
      if (used + cw > w - 1) break;
      out += ch; used += cw;
    }
    return out + '…';
  }
  function padR(s, w) { s = String(s); return s + rep(' ', w - strW(s)); }
  function padL(s, w) { s = String(s); return rep(' ', w - strW(s)) + s; }

  // =========================================================================
  // calendar days (integer day numbers through UTC: DST-safe)
  // =========================================================================
  var MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var MON_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dn(y, m, d) {
    if (!(y >= 1000 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return NaN;
    var t = Date.UTC(y, m - 1, d), x = new Date(t);
    return x.getUTCDate() === d ? Math.round(t / DAY) : NaN;
  }
  function ymd(n) { var x = new Date(Math.floor(n) * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; }
  function dow(n) { return ((Math.floor(n) + 4) % 7 + 7) % 7; }   // 0 = Sunday; day 0 was a Thursday
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(n) { var a = ymd(n); return a.y + '-' + p2(a.m) + '-' + p2(a.d); }
  // Today's LOCAL calendar date as a day number.
  function todayOf(now) { var x = now == null ? new Date() : new Date(+now); return dn(x.getFullYear(), x.getMonth() + 1, x.getDate()); }
  function monthLen(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function addMonths(n, k) {
    var a = ymd(n), mm = a.m - 1 + k, y = a.y + Math.floor(mm / 12);
    mm = ((mm % 12) + 12) % 12 + 1;
    return dn(y, mm, Math.min(a.d, monthLen(y, mm)));
  }
  var PERS = ['day', 'week', 'month', 'quarter', 'year'];
  function bucketOf(n, per, ws) {
    n = Math.floor(n);
    var a;
    switch (per) {
      case 'week': return n - ((dow(n) - (ws == null ? 1 : ws) + 7) % 7);
      case 'month': a = ymd(n); return dn(a.y, a.m, 1);
      case 'quarter': a = ymd(n); return dn(a.y, a.m - (a.m - 1) % 3, 1);
      case 'year': a = ymd(n); return dn(a.y, 1, 1);
      default: return n;
    }
  }
  function nextBucket(b, per) {
    switch (per) {
      case 'week': return b + 7;
      case 'month': return addMonths(b, 1);
      case 'quarter': return addMonths(b, 3);
      case 'year': return addMonths(b, 12);
      default: return b + 1;
    }
  }
  function bucketCount(a, b, per, ws) {
    if (b < a) return 0;
    if (per === 'day' || per === 'none') return b - a + 1;
    if (per === 'week') return Math.floor((bucketOf(b, 'week', ws) - bucketOf(a, 'week', ws)) / 7) + 1;
    var A = ymd(a), B = ymd(b), months = (B.y - A.y) * 12 + (B.m - A.m);
    if (per === 'month') return months + 1;
    if (per === 'quarter') return Math.floor((B.y * 12 + B.m - 1) / 3) - Math.floor((A.y * 12 + A.m - 1) / 3) + 1;
    return B.y - A.y + 1;
  }
  function fmtDay(n, withYear) { var a = ymd(n); return MON_NAMES[a.m - 1] + ' ' + a.d + (withYear ? ', ' + a.y : ''); }
  function fmtBucket(b, per, today) {
    var a = ymd(b), ty = today != null ? ymd(today).y : a.y;
    switch (per) {
      case 'week': return fmtDay(b, a.y !== ty);
      case 'month': return MON_NAMES[a.m - 1] + (a.y !== ty ? ' ' + a.y : '');
      case 'quarter': return 'Q' + ((a.m - 1) / 3 + 1) + ' ' + a.y;
      case 'year': return String(a.y);
      default: return fmtDay(b, a.y !== ty);
    }
  }

  // =========================================================================
  // regex fragments for the placeholders (no capturing groups inside)
  // =========================================================================
  var MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  var WD = '(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,?\\s+';
  var ORD = '(?:st|nd|rd|th)?';
  var D_ALTS = [
    '\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}',
    '\\d{1,2}[-/.]\\d{1,2}[-/.](?:\\d{4}|\\d{2})',
    '\\d{1,2}-(?:' + MON + ')-(?:\\d{4}|\\d{2})',
    '(?:' + MON + ')\\.?\\s+\\d{4}',
    '(?:' + WD + ')?(?:' + MON + ')\\.?\\s+\\d{1,2}' + ORD + '(?:,?\\s+\\d{4})?',
    '(?:' + WD + ')?\\d{1,2}' + ORD + '\\s+(?:of\\s+)?(?:' + MON + ')\\.?(?:,?\\s+\\d{4})?',
    '\\d{1,2}/\\d{1,2}'
  ];
  var F_DATE = '\\b(?:' + D_ALTS.join('|') + ')(?!\\d|[/.-]\\d)';
  var F_TIME_NB = '(?:\\d{1,2}(?::\\d{2}(?::\\d{2})?)?\\s*[ap]\\.?m\\.?(?![a-z])|\\d{1,2}:\\d{2}(?::\\d{2})?(?!\\d))';
  var F_TIME = '\\b' + F_TIME_NB;
  var F_DATETIME = F_DATE + '(?:(?:T|\\s*,\\s*|\\s+)(?:at\\s+)?' + F_TIME_NB + ')?';
  var NUM_CORE = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+,\\d{1,2}(?!\\d|,\\d)|\\d+(?:\\.\\d+)?|\\.\\d+';
  var CUR = '[$€£¥₹]';
  var CODES = 'usd|eur|gbp|cad|aud|jpy|chf|inr';
  var UNIT = '%|°[cf]?|[a-zµ][a-z/²³]{0,9}';
  var F_NUMBER = '[-+−]?(?:' + CUR + '\\s?)?[-−]?(?:' + NUM_CORE + ')(?:(?:k|mn|m|bn|b)(?![a-z]))?(?:\\s?(?:' + UNIT + '))?';
  var F_MONEY = '\\(?[-−]?\\s?(?:' + CUR + '|(?:' + CODES + ')\\s?)?\\s?[-−]?(?:' + NUM_CORE + ')(?:k(?![a-z]))?(?:\\s?(?:' + CODES + '|dollars?|euros?|pounds?|bucks)\\b)?\\)?';
  var F_PERCENT = '[-+−]?(?:' + NUM_CORE + ')\\s?(?:%|percent\\b|pct\\b)';
  var F_DUR = '(?:\\d+(?:\\.\\d+)?\\s*h(?:ours?|rs?|r)?\\.?(?:\\s*\\d{1,2}(?:\\s*m(?:in(?:ute)?s?)?\\.?)?(?:\\s*\\d{1,2}\\s*s(?:ec(?:ond)?s?)?)?)?' +
    '|\\d+(?:\\.\\d+)?\\s*m(?:in(?:ute)?s?)?\\.?(?:\\s*\\d{1,2}\\s*s(?:ec(?:ond)?s?)?)?' +
    '|\\d+(?:\\.\\d+)?\\s*s(?:ec(?:ond)?s?)?' +
    '|\\d{1,3}:\\d{2}(?::\\d{2})?)(?![a-z\\d])';
  var F_WORD = '[^\\s,;:!?()\\[\\]{}"“”<>|]+';
  var F_TAG = '#[^\\s#,;:!?()\\[\\]{}"“”<>|]+';

  function full(f) { return new RegExp('^\\s*(?:' + f + ')\\s*$', 'i'); }
  var DATE_FULL = full(F_DATE), TIME_FULL = full(F_TIME), DT_FULL = full(F_DATETIME), PCT_FULL = full(F_PERCENT),
    DUR_FULL = full(F_DUR), MONEY_FULL = full(F_MONEY);
  var DATE_G = new RegExp(F_DATE, 'gi'), TIME_1 = new RegExp(F_TIME_NB, 'i'), DATE_PREFIX = new RegExp('^\\s*' + F_DATE, 'i');
  var MON_FULL = new RegExp('^(?:' + MON + ')\\.?$', 'i');
  // A line that is just a date: "2026-12-08", "## Tue, Dec 8", "**Dec 8:**"
  var DATE_LINE = new RegExp('^\\s*(?:[-*+>]\\s+)?(?:\\*\\*|__)?\\s*(' + F_DATE + ')\\s*(?:\\*\\*|__)?\\s*:?\\s*$', 'i');

  // =========================================================================
  // value parsing
  // =========================================================================
  function monthNum(w) {
    w = String(w).toLowerCase();
    if (!MON_FULL.test(w)) return 0;
    return MON3.indexOf(w.slice(0, 3)) + 1;
  }
  function parts(y, m, d) { return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y: y, m: m, d: d } : null; }
  // The y/m/d of a date string; y is null for a yearless date.
  function parseDateParts(raw, order) {
    var s = String(raw).toLowerCase().replace(/\s+/g, ' ').trim(), m, a, b, y, mo;
    s = s.replace(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,? /, '');
    if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return parts(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})([-\/.])(\d{1,2})[-\/.](\d{4}|\d{2})(?!\d)/.exec(s))) {
      a = +m[1]; b = +m[3]; y = +m[4];
      if (m[4].length === 2) y += y < 70 ? 2000 : 1900;
      var dmy = order === 'dmy' || (order !== 'mdy' && (m[2] === '.' || a > 12));
      return dmy ? parts(y, b, a) : parts(y, a, b);
    }
    if ((m = /^(\d{1,2})-([a-z]+)-(\d{4}|\d{2})(?!\d)/.exec(s)) && (mo = monthNum(m[2]))) return parts(+m[3] + (m[3].length === 2 ? 2000 : 0), mo, +m[1]);
    if ((m = /^([a-z]+)\.? (\d{4})(?!\d)/.exec(s)) && (mo = monthNum(m[1]))) return parts(+m[2], mo, 1);
    if ((m = /^([a-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?(?!\d)/.exec(s)) && (mo = monthNum(m[1]))) return parts(m[3] ? +m[3] : null, mo, +m[2]);
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]+)\.?(?:,? (\d{4}))?/.exec(s)) && (mo = monthNum(m[2]))) return parts(m[3] ? +m[3] : null, mo, +m[1]);
    if ((m = /^(\d{1,2})\/(\d{1,2})(?![\d\/])/.exec(s))) {
      a = +m[1]; b = +m[2];
      return (order === 'dmy' || (order !== 'mdy' && a > 12)) ? parts(null, b, a) : parts(null, a, b);
    }
    return null;
  }
  var partsCache = new Map();
  function datePartsCached(raw, order) {
    var k = order + '|' + raw;
    if (partsCache.has(k)) return partsCache.get(k);
    var p = parseDateParts(raw, order);
    if (partsCache.size > 20000) partsCache.clear();
    partsCache.set(k, p);
    return p;
  }
  // A date's day number in context (ctx: { today, yearHint, last }). Yearless
  // dates: the year heading, else the year closest to the previous date, else
  // this year unless that is more than two weeks ahead.
  function resolveDate(p, ctx) {
    if (!p) return NaN;
    var n = NaN, k, c;
    if (p.y != null) n = dn(p.y, p.m, p.d);
    else if (ctx.yearHint) n = dn(ctx.yearHint, p.m, p.d);
    else if (isNum(ctx.last)) {
      var ly = ymd(ctx.last).y;
      for (k = -1; k <= 1; k++) {
        c = dn(ly + k, p.m, p.d);
        if (isNum(c) && (!isNum(n) || Math.abs(c - ctx.last) < Math.abs(n - ctx.last))) n = c;
      }
    } else {
      var ty = ymd(ctx.today).y;
      for (k = 0; k <= 4 && !isNum(n); k++) {
        c = dn(ty - k, p.m, p.d);
        if (isNum(c) && c <= ctx.today + 14) n = c;
      }
    }
    if (isNum(n)) ctx.last = n;
    return n;
  }
  // First date in free text (headings), resolved in context.
  function findDate(text, ctx, order) {
    DATE_G.lastIndex = 0;
    var m = DATE_G.exec(String(text));
    if (!m) return NaN;
    return resolveDate(datePartsCached(m[0], order), ctx);
  }
  function parseTime(raw) {
    var m = /^\s*(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(?:([ap])\.?m\.?)?\s*$/i.exec(String(raw));
    if (!m) return NaN;
    var h = +m[1], mi = m[2] ? +m[2] : 0, se = m[3] ? +m[3] : 0;
    if (m[4]) { if (h < 1 || h > 12) return NaN; h = h % 12 + (m[4].toLowerCase() === 'p' ? 12 : 0); }
    else if (!m[2]) return NaN;
    if (h > 24 || mi > 59 || se > 59) return NaN;
    return h * 60 + mi + se / 60;
  }
  function parseDur(raw) {
    var s = String(raw).toLowerCase().trim(), m = /^(\d{1,3}):(\d{2})(?::(\d{2}))?$/.exec(s);
    if (m) return +m[1] * 60 + +m[2] + (m[3] ? +m[3] / 60 : 0);
    var re = /(\d+(?:\.\d+)?)\s*(h(?:ours?|rs?|r)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)?/g, tot = 0, prev = '', any = false;
    while ((m = re.exec(s))) {
      if (!m[0]) { re.lastIndex++; continue; }
      var v = +m[1], u = (m[2] || '').charAt(0);
      if (!u) u = prev === 'h' ? 'm' : prev === 'm' ? 's' : 'm';
      tot += u === 'h' ? v * 60 : u === 's' ? v / 60 : v;
      prev = u; any = true;
    }
    return any ? tot : NaN;
  }
  var CUR_OF = { usd: '$', dollar: '$', dollars: '$', bucks: '$', cad: '$', aud: '$', eur: '€', euro: '€', euros: '€', gbp: '£', pound: '£', pounds: '£', jpy: '¥', inr: '₹', chf: 'CHF ' };
  var NUM_PARSE = /^(\()?\s*([-+−])?\s*([$€£¥₹])?\s*([-+−])?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)(\s*)(.*?)\s*(\))?$/;
  var UNIT_OK = /^(?:%|°[cf]?|[a-zµ][a-z\/²³]{0,11})?$/i;
  // { v, unit, cur } or null.
  function parseNum(raw) {
    var s = String(raw).trim(), cur = '', cm = /^(usd|eur|gbp|cad|aud|jpy|chf|inr)\s*/i.exec(s);
    if (cm) { cur = CUR_OF[cm[1].toLowerCase()] || ''; s = s.slice(cm[0].length); }
    var m = NUM_PARSE.exec(s);
    if (!m) return null;
    var core = m[5], v;
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(core)) v = +core.replace(/,/g, '');
    else if (/^\d+,\d{1,2}$/.test(core)) v = +core.replace(',', '.');
    else if (core.indexOf(',') >= 0) return null;
    else v = +core;
    if (!isFinite(v)) return null;
    var neg = m[2] === '-' || m[2] === '−' || m[4] === '-' || m[4] === '−';
    if (m[1] && m[8]) neg = true;
    else if (m[1] || m[8]) return null;
    var rest = m[7], mult = 1, sm = !m[6] && /^(k|mn|m|bn|b)(?![a-z])/i.exec(rest);
    if (sm) { var k = sm[1].toLowerCase(); mult = k === 'k' ? 1e3 : k.charAt(0) === 'm' ? 1e6 : 1e9; rest = rest.slice(sm[1].length).trim(); }
    var unit = rest.replace(/[.,;:!?]+$/, '').trim(), uc = /^(usd|eur|gbp|cad|aud|jpy|chf|inr|dollars?|euros?|pounds?|bucks)$/i.exec(unit);
    if (uc) { cur = cur || CUR_OF[uc[1].toLowerCase()] || ''; unit = ''; }
    if (!UNIT_OK.test(unit)) return null;
    return { v: (neg ? -1 : 1) * v * mult, unit: unit, cur: m[3] || cur };
  }
  function parsePct(raw) { var n = parseNum(String(raw).replace(/\s*(?:%|percent|pct)\s*$/i, '')); return n ? n.v : NaN; }

  // Guess the type of a loose value (table cells, kv values, regex groups).
  function sniff(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    if (PCT_FULL.test(s)) return 'percent';
    // "30m" in a note is minutes far more often than millions or meters
    if (/[a-z]/i.test(s) && DUR_FULL.test(s) && !/^\d+\.\d+\s*m$/i.test(s)) return 'duration';
    var n = parseNum(s);
    if (n) return n.cur ? 'money' : 'number';
    if (DATE_FULL.test(s)) return 'date';
    if (DT_FULL.test(s)) return 'datetime';
    if (TIME_FULL.test(s)) return 'time';
    if (/^(?:yes|no|true|false|done|y|n|✓|✔|✗|x)$/i.test(s)) return 'bool';
    return 'text';
  }
  function cleanText(s) { return String(s).replace(/^\s*(?:[-*+•]\s+)?(?:\[[ xX✓✔-]\]\s+)?/, '').replace(/\s+/g, ' ').trim(); }
  // A raw capture → typed value (ctx for dates). NaN/null = not a valid value.
  function typed(f, raw, ctx, order, unitTally) {
    if (raw == null) return null;
    var n;
    switch (f.type) {
      case 'date': return resolveDate(datePartsCached(raw, order), ctx);
      case 'datetime': {
        var d = resolveDate(datePartsCached(raw, order), ctx);
        if (!isNum(d)) return NaN;
        var tm = TIME_1.exec(String(raw).replace(DATE_PREFIX, ''));
        var mins = tm ? parseTime(tm[0]) : 0;
        return d + (isNum(mins) ? mins / 1440 : 0);
      }
      case 'time': return parseTime(raw);
      case 'number': case 'money':
        n = parseNum(raw);
        if (!n) return NaN;
        if (unitTally) { var u = f.type === 'money' ? n.cur : n.unit; if (u) unitTally[u] = (unitTally[u] || 0) + 1; }
        return n.v;
      case 'percent': return parsePct(raw);
      case 'duration': return parseDur(raw);
      case 'word': return String(raw).replace(/[.,;:!?]+$/, '');
      case 'tag': return String(raw).replace(/^#/, '');
      case 'enum': case 'enumnum': {
        var key = String(raw).trim().toLowerCase();
        for (var i = 0; i < f.alts.length; i++) if (f.alts[i].k === key) return f.type === 'enumnum' ? f.alts[i].v : f.alts[i].label;
        return NaN;
      }
      case 'bool': return /^(?:yes|true|done|y|✓|✔|x|1)$/i.test(String(raw).trim()) ? 1 : 0;
      default: return cleanText(raw);
    }
  }
  var NUM_T = { number: 1, money: 1, percent: 1, duration: 1, enumnum: 1, bool: 1, time: 1 };
  var DATE_T = { date: 1, datetime: 1 };
  var CAT_T = { word: 1, text: 1, tag: 1, enum: 1, auto: 1 };

  // =========================================================================
  // pattern rules
  // =========================================================================
  var TYPE_ALIAS = {
    date: 'date', day: 'date', d: 'date',
    time: 'time', clock: 'time',
    datetime: 'datetime', timestamp: 'datetime', when: 'datetime',
    number: 'number', num: 'number', n: 'number', int: 'number', integer: 'number', float: 'number', decimal: 'number',
    count: 'number', qty: 'number', amount: 'number', value: 'number', score: 'number',
    money: 'money', price: 'money', cost: 'money', currency: 'money', spent: 'money',
    percent: 'percent', pct: 'percent', '%': 'percent',
    duration: 'duration', dur: 'duration', elapsed: 'duration', mins: 'duration', minutes: 'duration', hours: 'duration',
    word: 'word', category: 'word', cat: 'word', kind: 'word',
    text: 'text', note: 'text', desc: 'text', description: 'text', label: 'text', title: 'text', item: 'text', rest: 'text', any: 'text',
    tag: 'tag', hashtag: 'tag'
  };
  var FRAG = { date: F_DATE, datetime: F_DATETIME, time: F_TIME, number: F_NUMBER, money: F_MONEY, percent: F_PERCENT, duration: F_DUR, word: F_WORD, tag: F_TAG };
  var NEEDS_DIGIT = { date: 1, datetime: 1, time: 1, number: 1, money: 1, percent: 1, duration: 1 };

  function cleanName(s) { return String(s).replace(/[^\w\u00c0-\uffff %#-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }
  function parseEnum(src) {
    var alts = [], num = false;
    String(src).split('|').forEach(function (a) {
      a = a.trim();
      if (!a) return;
      var eq = /^(.*?)\s*=\s*([-+]?\d+(?:\.\d+)?)$/.exec(a), label = eq ? eq[1] : a;
      if (eq) num = true;
      alts.push({ label: label, k: label.toLowerCase(), v: eq ? +eq[2] : NaN });
    });
    if (num) alts.forEach(function (a, i) { if (!isNum(a.v)) a.v = i + 1; });
    return { alts: alts, num: num };
  }
  // "<type[:name][?]>" / "<name:type>" / "<a|b|c[:name]>" → field spec.
  function parsePlaceholder(inner) {
    var s = String(inner).trim(), opt = false;
    if (/\?$/.test(s)) { opt = true; s = s.slice(0, -1).trim(); }
    var ci = s.lastIndexOf(':'), a = ci >= 0 ? s.slice(0, ci).trim() : s, b = ci >= 0 ? s.slice(ci + 1).trim() : '';
    var f = { opt: opt, type: 'auto', name: '' }, en = null;
    if (a.indexOf('|') >= 0) { en = parseEnum(a); f.name = b || 'choice'; }
    else if (b.indexOf('|') >= 0) { en = parseEnum(b); f.name = a || 'choice'; }
    else if (own(TYPE_ALIAS, a.toLowerCase())) { f.type = TYPE_ALIAS[a.toLowerCase()]; f.name = b || a.toLowerCase(); }
    else if (b && own(TYPE_ALIAS, b.toLowerCase())) { f.type = TYPE_ALIAS[b.toLowerCase()]; f.name = a; }
    else { f.type = 'auto'; f.name = a || b || 'value'; }
    if (en) { f.type = en.num ? 'enumnum' : 'enum'; f.alts = en.alts; }
    f.name = cleanName(f.name) || f.type;
    return f;
  }
  function tokenizeRule(src) {
    var toks = [], lit = '', i = 0;
    function flush() { if (lit) { toks.push({ lit: lit }); lit = ''; } }
    while (i < src.length) {
      var c = src.charAt(i);
      if (c === '\\' && i + 1 < src.length) { lit += src.charAt(i + 1); i += 2; continue; }
      if (c === '<') {
        var j = src.indexOf('>', i + 1), inner = j > i + 1 ? src.slice(i + 1, j) : '';
        if (inner && inner.length <= 300 && inner.indexOf('<') < 0 && /^[^\s]/.test(inner)) {
          flush(); toks.push({ ph: inner }); i = j + 1; continue;
        }
      }
      lit += c; i++;
    }
    flush();
    return toks;
  }
  var DASHES = '[-–—−]';
  function punctRe(c) {
    if (c === '-' || c === '–' || c === '—' || c === '−') return DASHES;
    if (c === '"' || c === '“' || c === '”') return '["“”]';
    if (c === '\'' || c === '‘' || c === '’') return '[\'‘’]';
    return escRe(c);
  }
  var WORDCH = /[A-Za-z0-9\u00c0-\uffff]/;
  var SEP_REQ = '(?:\\s*[:=,;|·–—]\\s*|\\s+-\\s+|\\s+)', SEP_OPT = '(?:\\s*[:=,;|·–—]\\s*|\\s+-\\s+|\\s*)';
  function enumFrag(f) {
    return '(?:' + f.alts.map(function (a) { return a.label; }).sort(function (x, y) { return y.length - x.length; }).map(function (l) {
      return (WORDCH.test(l.charAt(0)) ? '\\b' : '') + escRe(l) + (WORDCH.test(l.charAt(l.length - 1)) ? '\\b' : '');
    }).join('|') + ')';
  }
  // Compile "<date>: <number:kg>" → { re, fields, … } (or { error }).
  function compilePattern(src) {
    src = String(src == null ? '' : src).trim();
    var out = { kind: 'pattern', src: src, fields: [], error: '', need: [], digit: false, cache: new Map() };
    if (!src) { out.error = 'Write a rule, e.g. <date>: <number>'; return out; }
    var toks = tokenizeRule(src), items = [];
    toks.forEach(function (t) {
      if (t.ph != null) { items.push({ k: 'ph', f: parsePlaceholder(t.ph) }); return; }
      Array.from(t.lit).forEach(function (c) {
        if (/\s/.test(c)) { if (!items.length || items[items.length - 1].k !== 's') items.push({ k: 's' }); }
        else items.push({ k: WORDCH.test(c) ? 'w' : 'p', c: c });
      });
    });
    while (items.length && items[0].k === 's') items.shift();
    while (items.length && items[items.length - 1].k === 's') items.pop();
    var phs = items.filter(function (it) { return it.k === 'ph'; });
    if (!phs.length) { out.error = 'Add a placeholder such as <number> or <date>'; return out; }
    if (phs.length > 20) { out.error = 'Too many placeholders (20 at most)'; return out; }
    // last placeholder that is a text/auto field with nothing but space/punctuation after it is greedy
    var lastPh = -1, i;
    for (i = 0; i < items.length; i++) if (items[i].k === 'ph') lastPh = i;
    var tailLit = false;
    for (i = lastPh + 1; i < items.length; i++) if (items[i].k === 'w' || items[i].k === 'p') tailLit = true;
    var pieces = [], seen = {}, wordRun = '';
    function ws(p) { pieces.push(p); }
    function endWord() { if (wordRun.length >= 2) out.need.push(wordRun.toLowerCase()); wordRun = ''; }
    for (i = 0; i < items.length; i++) {
      var it = items[i], prev = items[i - 1], next = items[i + 1];
      if (it.k === 's') {
        endWord();
        var opt = (prev && prev.f && prev.f.opt) || (next && next.f && next.f.opt);
        if (prev && next && prev.k === 'w' && next.k === 'w') ws('\\s+');
        // a space between fields also takes a separator: "Dec 8: 70", "Dec 8 – 70", "coffee, 3"
        else if (prev && next && !opt && prev.k !== 'p' && next.k !== 'p' && (prev.k === 'ph' || next.k === 'ph')) pieces.push(prev.k === 'ph' && next.k === 'ph' ? SEP_REQ : SEP_OPT);
        else ws('\\s*');
        continue;
      }
      if (it.k === 'w') { wordRun += it.c; pieces.push(escRe(it.c)); continue; }
      endWord();
      if (it.k === 'p') {
        var bullet = i === 0 && /^[-*+•]$/.test(it.c) && next && next.k === 's';
        ws('\\s*'); pieces.push(bullet ? '[-*+•]' : punctRe(it.c)); ws('\\s*');
        continue;
      }
      var f = it.f, frag;
      if (f.type === 'enum' || f.type === 'enumnum') frag = enumFrag(f);
      else if (FRAG[f.type]) frag = FRAG[f.type];
      else frag = i === lastPh && !tailLit ? '\\S.*' : '\\S.*?';
      if (NEEDS_DIGIT[f.type] && !f.opt) out.digit = true;
      var name = f.name, k = 2;
      while (own(seen, norm(name))) name = f.name + k++;
      seen[norm(name)] = 1;
      f.name = name;
      out.fields.push(f);
      pieces.push('(' + frag + ')' + (f.opt ? '?' : ''));
    }
    endWord();
    // merge whitespace runs: \s* + \s* → \s*, anything with \s+ → \s+
    var body = '', pend = null;
    pieces.forEach(function (p) {
      if (p === '\\s*' || p === '\\s+') { pend = pend === '\\s+' || p === '\\s+' ? '\\s+' : '\\s*'; return; }
      if (pend) { body += pend; pend = null; }
      body += p;
    });
    try { out.re = new RegExp(body, 'i'); } catch (e) { out.error = 'This rule can’t be compiled: ' + e.message; return out; }
    try { out.reD = new RegExp(body, 'id'); } catch (e) { out.reD = null; }
    out.body = body;
    return out;
  }
  function compileRegex(src) {
    src = String(src == null ? '' : src).trim();
    var out = { kind: 'regex', src: src, fields: [], error: '', need: [], digit: false, cache: new Map() };
    if (!src) { out.error = 'Write a regular expression with named groups, e.g. (?<date>\\d{4}-\\d\\d-\\d\\d)\\D+(?<value>\\d+)'; return out; }
    var body = src, flags = 'i', m = /^\/([\s\S]*)\/([a-z]*)$/.exec(src);
    if (m) { body = m[1]; flags = m[2].replace(/[gyd]/g, ''); }
    try { out.re = new RegExp(body, flags); } catch (e) { out.error = 'Invalid regular expression: ' + e.message; return out; }
    try { out.reD = new RegExp(body, flags + 'd'); } catch (e) { out.reD = null; }
    var names = [], nre = /\(\?<([A-Za-z_$][\w$]*)>/g, nm;
    while ((nm = nre.exec(body))) names.push(nm[1]);
    if (names.length) {
      out.named = true;
      out.fields = names.map(function (n) { return { name: n, type: /date|^day$|when/i.test(n) ? 'date' : 'auto', opt: true }; });
    } else {
      var count = 0;
      try { count = new RegExp(body + '|', flags).exec('').length - 1; } catch (e) {}
      if (!count) { out.error = 'Add a capture group, e.g. (?<value>\\d+)'; return out; }
      for (var i = 1; i <= Math.min(count, 20); i++) out.fields.push({ name: 'field' + i, type: 'auto', opt: true });
    }
    return out;
  }
  function compileRule(r) {
    var kind = r.kind || 'pattern';
    if (kind === 'regex') return compileRegex(r.src);
    if (kind === 'pattern') return compilePattern(r.src);
    var out = { kind: kind, src: String(r.src || '').trim(), fields: [], error: '', cache: null };
    var list = out.src && out.src !== '*' ? out.src.split(/\s*[,;]\s*/).filter(Boolean) : [];
    if (kind === 'table') { out.cols = list.map(norm); out.colNames = list; }
    else if (kind === 'kv') { out.keys = list.map(norm); out.fields = [{ name: 'key', type: 'word' }, { name: 'value', type: 'auto' }]; }
    else if (kind === 'checklist') { out.match = out.src && out.src !== '*' ? out.src.toLowerCase() : ''; out.fields = [{ name: 'item', type: 'text' }, { name: 'done', type: 'bool' }]; }
    return out;
  }
  var ruleCache = new Map();
  function ruleFor(r) {
    var k = (r.kind || 'pattern') + '\u0001' + r.src;
    var c = ruleCache.get(k);
    if (c) return c;
    c = compileRule(r);
    if (ruleCache.size > 200) ruleCache.clear();
    ruleCache.set(k, c);
    return c;
  }
  // Raw captures of a line (cached by line text) or null.
  function execRule(cr, line) {
    var c = cr.cache.get(line);
    if (c !== undefined) return c;
    var res = null;
    if (cr.re && (!cr.digit || /\d/.test(line))) {
      var ok = true;
      if (cr.need.length) {
        var low = line.toLowerCase();
        for (var i = 0; i < cr.need.length && ok; i++) if (low.indexOf(cr.need[i]) < 0) ok = false;
      }
      if (ok) {
        var m = cr.re.exec(line);
        if (m) {
          res = [];
          if (cr.named && m.groups) for (var j = 0; j < cr.fields.length; j++) res.push(m.groups[cr.fields[j].name]);
          else for (var g = 1; g <= cr.fields.length; g++) res.push(m[g]);
        }
      }
    }
    if (cr.cache.size > 30000) cr.cache.clear();
    cr.cache.set(line, res);
    return res;
  }
  // Match spans of one line for highlighting: [{ from, to, field }] (or null).
  function matchSpans(r, line) {
    var cr = r.re ? r : ruleFor(r);
    if (!cr.re) return null;
    var re = cr.reD || cr.re, m = re.exec(line);
    if (!m) return null;
    var spans = [{ from: m.index, to: m.index + m[0].length, field: -1 }];
    for (var g = 0; g < cr.fields.length; g++) {
      var v = cr.named && m.groups ? m.groups[cr.fields[g].name] : m[g + 1];
      if (v == null) continue;
      var at = -1;
      if (m.indices) at = cr.named && m.indices.groups ? (m.indices.groups[cr.fields[g].name] || [-1])[0] : (m.indices[g + 1] || [-1])[0];
      if (at < 0) at = line.indexOf(v, m.index);
      if (at >= 0) spans.push({ from: at, to: at + v.length, field: g });
    }
    return spans;
  }

  // =========================================================================
  // extraction
  // =========================================================================
  var KV_RE = /^\s*(?:[-*+•]\s+)?(?:\*\*|__)?([A-Za-z\u00c0-\uffff][\w\u00c0-\uffff ./()&'’-]{0,39}?)(?:\*\*|__)?\s*(?::|=)\s*(?:\*\*|__)?\s*(\S.*?)\s*$/;
  var CHECK_RE = /^\s*(?:[-*+•]|\d+[.)])\s+\[([ xX✓✔*-])\]\s+(.*?)\s*$/;
  var TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
  function splitRow(t) {
    var s = t.trim(), cells = [], cur = '';
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|' && s.charAt(s.length - 2) !== '\\') s = s.slice(0, -1);
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === '\\' && s.charAt(i + 1) === '|') { cur += '|'; i++; continue; }
      if (c === '|') { cells.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    cells.push(cur.trim());
    return cells;
  }
  function sectionHit(title, want) { return title.toLowerCase().indexOf(want) >= 0; }
  function addField(out, f) {
    var k = norm(f.name);
    if (own(out.byName, k)) return out.byName[k];
    var c = { name: f.name, type: f.type, alts: f.alts, units: {}, opt: f.opt };
    out.byName[k] = c;
    out.fields.push(c);
    return c;
  }

  // text → { rows, fields, stats[], lines, … } for a list of rules ({ kind, src }).
  function extract(text, rules, o) {
    o = o || {};
    var order = o.order || 'auto', today = isNum(o.today) ? o.today : todayOf();
    var lines = String(text == null ? '' : text).split(/\r?\n/);
    var crs = rules.map(ruleFor);
    var out = { rows: [], fields: [], byName: {}, stats: [], lines: lines.length, scanned: 0, unmatched: 0, unmatchedLines: [], matchedLines: 0, kinds: {} };
    var statOf = new Map();
    crs.forEach(function (cr) {
      var st = { kind: cr.kind, src: cr.src, matched: 0, error: cr.error };
      out.stats.push(st);
      if (!statOf.has(cr)) statOf.set(cr, st);
      if (cr.error) return;
      out.kinds[cr.kind] = 1;
      cr.fields.forEach(function (f) { if (cr.kind !== 'kv' && cr.kind !== 'checklist') addField(out, f); });
    });
    var countUnmatched = !!(out.kinds.pattern || out.kinds.regex);
    var ctx = { today: today, yearHint: 0, last: null };
    var cdate = NaN, cdLevel = 9, roomDate = NaN, sec = '', want = o.section ? String(o.section).toLowerCase().trim() : '', inSec = !want, secLevel = 0;
    if (o.name) {
      var nd = findDate(o.name, { today: today, yearHint: 0, last: null }, order);
      if (isNum(nd)) cdate = roomDate = nd;
      var ny = /^\s*((?:19|20)\d{2})\s*$/.exec(o.name);
      if (ny) ctx.yearHint = +ny[1];
    }
    var fence = false, tbl = null, usesDateCtx = false;
    var autoRaw = {};      // field name → [raw strings] (typed after the scan)
    var tableRules = crs.filter(function (c) { return c.kind === 'table' && !c.error; });
    var lineRules = crs.filter(function (c) { return c.kind !== 'table' && !c.error; });
    var srcName = o.name || '';
    function pushRow(row, i) {
      row._i = i; row._src = srcName; row._sec = sec;
      if (!own(row, 'date') || !isNum(row.date)) {
        if (isNum(cdate)) { row.date = cdate; usesDateCtx = true; }
      }
      out.rows.push(row);
    }
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i];
      if (t.charCodeAt(0) === 96 && t.lastIndexOf('```', 0) === 0) { fence = !fence; tbl = null; continue; }
      if (fence || t.length > 1000) continue;
      var trimmed = t.trim();
      if (!trimmed) { tbl = null; continue; }
      if (t.charCodeAt(0) === 35) {
        var h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(t);
        if (h) {
          tbl = null;
          var lvl = h[1].length, title = h[2];
          if (want) {
            if (inSec && lvl <= secLevel) inSec = false;
            if (!inSec && sectionHit(title, want)) { inSec = true; secLevel = lvl; }
          }
          sec = title;
          var yh = /^\s*(?:\*\*)?((?:19|20)\d{2})(?:\*\*)?(?:\s+[A-Za-z].*)?$/.exec(title);
          if (yh && !DATE_FULL.test(title)) { ctx.yearHint = +yh[1]; ctx.last = null; }
          else {
            var hd = findDate(title, ctx, order);
            if (isNum(hd)) { cdate = hd; cdLevel = lvl; }
            else if (lvl <= cdLevel) { cdate = roomDate; cdLevel = 9; }
          }
          continue;
        }
      }
      if (!inSec) continue;
      out.scanned++;
      // markdown tables: a header row, a --- separator, then data rows
      if (trimmed.charAt(0) === '|') {
        if (TABLE_SEP.test(trimmed)) { if (tbl && !tbl.ready) tbl.ready = true; continue; }
        if (!tbl || !tbl.ready) {
          tbl = { head: splitRow(trimmed), ready: false };
          if (tableRules.length) continue;
        } else if (tableRules.length) {
          var cells = splitRow(trimmed), hit = false;
          for (var tr = 0; tr < tableRules.length && !hit; tr++) {
            var row = tableRow(tableRules[tr], tbl.head, cells, out, autoRaw);
            if (row) { hit = true; statOf.get(tableRules[tr]).matched++; pushRow(row, i); out.matchedLines++; }
          }
          if (hit) continue;
        }
      } else tbl = null;
      // line rules (first match wins)
      var matched = false;
      for (var r = 0; r < lineRules.length && !matched; r++) {
        var cr = lineRules[r], rowL = null;
        if (cr.kind === 'pattern' || cr.kind === 'regex') {
          var caps = execRule(cr, t);
          if (!caps) continue;
          rowL = {};
          var bad = false, save = ctx.last;
          for (var fi = 0; fi < cr.fields.length; fi++) {
            var f = cr.fields[fi], raw = caps[fi], fo = out.byName[norm(f.name)];
            if (raw == null) { rowL[fo.name] = null; continue; }
            if (f.type === 'auto') { rowL[fo.name] = raw; (autoRaw[fo.name] || (autoRaw[fo.name] = [])).push(raw); continue; }
            var v = typed(f, raw, ctx, order, fo.units);
            if (typeof v === 'number' && !isFinite(v)) { bad = true; break; }
            rowL[fo.name] = v;
          }
          if (bad) { ctx.last = save; rowL = null; continue; }
        } else if (cr.kind === 'kv') {
          var kv = KV_RE.exec(t);
          if (!kv || /^(?:https?|ftp|mailto|file)$/i.test(kv[1]) || /^\/\//.test(kv[2])) continue;
          var kn = norm(kv[1]);
          if (cr.keys.length && cr.keys.indexOf(kn) < 0) continue;
          rowL = { key: kv[1].trim(), value: kv[2] };
          (autoRaw.__kv || (autoRaw.__kv = [])).push(rowL);
        } else if (cr.kind === 'checklist') {
          var ck = CHECK_RE.exec(t);
          if (!ck) continue;
          if (cr.match && ck[2].toLowerCase().indexOf(cr.match) < 0) continue;
          rowL = { item: ck[2], done: /[xX✓✔*]/.test(ck[1]) ? 1 : 0 };
        }
        if (rowL) { matched = true; statOf.get(cr).matched++; pushRow(rowL, i); out.matchedLines++; }
      }
      if (matched) continue;
      // a line that only holds a date sets the context date
      if (trimmed.length < 60 && /\d/.test(trimmed)) {
        var dl = DATE_LINE.exec(t);
        if (dl) { var ld = resolveDate(datePartsCached(dl[1], order), ctx); if (isNum(ld)) { cdate = ld; cdLevel = 7; } continue; }
      }
      if (countUnmatched && trimmed.charAt(0) !== '|') {
        out.unmatched++;
        if (out.unmatchedLines.length < 2000) out.unmatchedLines.push(i);
      }
    }
    // kv: one field list for all keys; values typed per key
    if (out.kinds.kv) {
      addField(out, { name: 'key', type: 'word' });
      var vf = addField(out, { name: 'value', type: 'number' }), byKey = {}, kvRows = autoRaw.__kv || [];
      addField(out, { name: 'text', type: 'text' });
      kvRows.forEach(function (rw) { var k = norm(rw.key); (byKey[k] || (byKey[k] = [])).push(rw); });
      out.kvKeys = Object.keys(byKey).length;
      var kvTypes = {};
      out.kvTypes = {};
      Object.keys(byKey).forEach(function (k) {
        var list = byKey[k], ty = majorityType(list.map(function (rw) { return rw.value; })), tally = {};
        if (NUM_T[ty]) kvTypes[ty] = 1;
        list.forEach(function (rw) {
          var raw = rw.value;
          rw.text = cleanText(raw);
          var v = NUM_T[ty] ? typed({ type: ty }, raw, ctx, order, tally) : NaN;
          rw.value = isNum(v) ? v : null;
        });
        var bu = '', bn = 0, tot = 0;
        for (var u in tally) { vf.units[u] = (vf.units[u] || 0) + tally[u]; tot += tally[u]; if (tally[u] > bn) { bn = tally[u]; bu = u; } }
        out.kvTypes[k] = { type: ty, unit: ty === 'money' ? '' : bn * 2 >= tot && tot ? bu : '', cur: ty === 'money' ? bu || '$' : '' };
      });
      delete autoRaw.__kv;
      // every key agrees (e.g. one key, or all durations): the value takes that type
      var kts = Object.keys(kvTypes);
      if (kts.length === 1 && kts[0] !== 'bool') vf.type = kts[0];
    }
    if (out.kinds.checklist) { addField(out, { name: 'item', type: 'text' }); addField(out, { name: 'done', type: 'bool' }); }
    // auto fields: pick the type most values agree on, then convert
    Object.keys(autoRaw).forEach(function (name) {
      var f = out.byName[norm(name)], ty = majorityType(autoRaw[name]);
      f.type = ty === 'bool' ? 'text' : ty;
      var c2 = { today: today, yearHint: 0, last: null };
      out.rows.forEach(function (rw) {
        if (!own(rw, f.name) || typeof rw[f.name] !== 'string') return;
        var v = typed(f, rw[f.name], c2, order, f.units);
        rw[f.name] = typeof v === 'number' && !isFinite(v) ? null : v;
      });
    });
    if (usesDateCtx && !own(out.byName, 'date')) addField(out, { name: 'date', type: 'date' }).ctx = true;
    addField(out, { name: 'section', type: 'text' }).implicit = true;
    out.fields.forEach(function (f) {
      var best = '', n = 0, tot = 0;
      for (var u in f.units) { tot += f.units[u]; if (f.units[u] > n) { n = f.units[u]; best = u; } }
      f.unit = f.type === 'money' ? '' : (n * 2 >= tot && tot ? best : '');
      if (f.type === 'money') f.cur = best || '$';
    });
    out.rows.forEach(function (rw) { rw.section = rw._sec; });
    return out;
  }
  function majorityType(vals) {
    var tally = {}, n = 0, best = 'text', bn = 0;
    vals.forEach(function (v) { var t = sniff(v); if (!t) return; n++; tally[t] = (tally[t] || 0) + 1; });
    if (!n) return 'text';
    // numbers absorb money / percent when mixed
    if (tally.money && tally.number) { tally.money += tally.number; delete tally.number; }
    for (var t in tally) if (tally[t] > bn) { bn = tally[t]; best = t; }
    return bn >= n * 0.6 ? best : 'text';
  }
  function tableRow(cr, head, cells, out, autoRaw) {
    var names = head.map(function (h) { return cleanName(h.replace(/[*_`]/g, '')) || 'col'; });
    var keys = names.map(norm), idx = [];
    if (cr.cols.length) {
      for (var i = 0; i < cr.cols.length; i++) {
        var at = keys.indexOf(cr.cols[i]);
        if (at < 0) for (var j = 0; j < keys.length && at < 0; j++) if (keys[j].indexOf(cr.cols[i]) === 0) at = j;
        if (at < 0) return null;
        idx.push(at);
      }
    } else for (var k = 0; k < names.length; k++) idx.push(k);
    var row = {}, any = false;
    idx.forEach(function (c, n) {
      var name = cr.cols.length ? cr.colNames[n].trim() : names[c];
      var f = addField(out, { name: name, type: 'auto' }), raw = cells[c] == null ? '' : cells[c].replace(/[*_`]/g, '').trim();
      if (raw === '' || raw === '-' || raw === '—') { row[f.name] = null; return; }
      row[f.name] = raw; any = true;
      (autoRaw[f.name] || (autoRaw[f.name] = [])).push(raw);
    });
    return any ? row : null;
  }

  // =========================================================================
  // the ```chart spec
  // =========================================================================
  var KEY_ALIAS = {
    title: 'title', name: 'title', heading: 'title', caption: 'title',
    source: 'source', sources: 'source', from: 'source', room: 'source', rooms: 'source', note: 'source', notes: 'source', in: 'source',
    section: 'section', under: 'section', heading_: 'section',
    rule: 'rule', rules: 'rule', pattern: 'rule', match: 'rule', extract: 'rule',
    regex: 'regex', regexp: 'regex', re: 'regex',
    table: 'table', tables: 'table', columns: 'table',
    kv: 'kv', keys: 'kv', 'key value': 'kv', 'key-value': 'kv', 'key: value': 'kv', fields: 'kv',
    checklist: 'checklist', checkboxes: 'checklist', checks: 'checklist', todos: 'checklist', tasks: 'checklist',
    dates: 'dates', 'date order': 'dates', 'date format': 'dates',
    filter: 'filter', where: 'filter', only: 'filter',
    x: 'x', y: 'y', value: 'y', plot: 'y',
    series: 'series', group: 'series', 'group by': 'series', split: 'series', by: 'series', color: 'series',
    per: 'per', bucket: 'per', every: 'per', interval: 'per', each: 'per', granularity: 'per',
    agg: 'agg', aggregate: 'agg', stat: 'agg', fn: 'agg', how: 'agg', calc: 'agg',
    range: 'range', period: 'range', dates_: 'range', span: 'range', window_: 'range',
    fill: 'fill', gaps: 'fill', missing: 'fill',
    smooth: 'smooth', smoothing: 'smooth', 'moving average': 'smooth', ma: 'smooth', avg: 'smooth', window: 'smooth',
    goal: 'goal', target: 'goal',
    type: 'type', chart: 'type', kind: 'type', view: 'type',
    style: 'style', mode: 'style', look: 'style',
    width: 'width', cols: 'width', columns_: 'width',
    height: 'height', rows: 'height',
    bins: 'bins', buckets: 'bins',
    sort: 'sort', order: 'sort',
    limit: 'limit', top: 'limit', max: 'limit',
    weekstart: 'weekstart', 'week start': 'weekstart', 'week starts': 'weekstart', 'week starts on': 'weekstart', week: 'weekstart',
    zero: 'zero', 'from zero': 'zero', baseline: 'zero'
  };
  var PER_ALIAS = { auto: 'auto', day: 'day', days: 'day', daily: 'day', d: 'day', week: 'week', weeks: 'week', weekly: 'week', w: 'week',
    month: 'month', months: 'month', monthly: 'month', m: 'month', quarter: 'quarter', quarters: 'quarter', quarterly: 'quarter', q: 'quarter',
    year: 'year', years: 'year', yearly: 'year', annual: 'year', annually: 'year', y: 'year', none: 'none', raw: 'none', each: 'none', entry: 'none', point: 'none' };
  var AGG_ALIAS = { auto: 'auto', sum: 'sum', total: 'sum', add: 'sum', avg: 'avg', average: 'avg', mean: 'avg', count: 'count', n: 'count', entries: 'count',
    min: 'min', minimum: 'min', lowest: 'min', max: 'max', maximum: 'max', highest: 'max', last: 'last', latest: 'last', first: 'first', earliest: 'first',
    median: 'median', cum: 'cum', cumulative: 'cum', running: 'cum', 'running total': 'cum', rate: 'rate', percent: 'rate', pct: 'rate', '%': 'rate' };
  var TYPE_NAMES = { line: 'line', lines: 'line', bar: 'bar', bars: 'bar', column: 'bar', columns: 'bar', vbar: 'bar', hbar: 'hbar', barh: 'hbar',
    horizontal: 'hbar', 'horizontal bars': 'hbar', ranking: 'hbar', stacked: 'stacked', stack: 'stacked', 'stacked bars': 'stacked', spark: 'spark', sparkline: 'spark',
    sparklines: 'spark', histogram: 'histogram', hist: 'histogram', distribution: 'histogram', heatmap: 'heatmap', calendar: 'heatmap', heat: 'heatmap',
    scatter: 'scatter', dots: 'scatter', points: 'scatter', progress: 'progress', gauge: 'progress', meter: 'progress', stats: 'stats', summary: 'stats',
    table: 'table', list: 'table', area: 'line', 'area chart': 'line', 'line chart': 'line', 'bar chart': 'bar', goal: 'progress' };
  var STYLE_NAMES = { braille: 'braille', dots: 'braille', box: 'box', lines: 'box', ascii: 'box', blocks: 'blocks', block: 'blocks', columns: 'blocks', area: 'area', filled: 'area' };
  var TYPES = ['line', 'bar', 'hbar', 'stacked', 'spark', 'histogram', 'heatmap', 'scatter', 'progress', 'stats', 'table'];
  var THIS_NAMES = { 'this': 1, 'this note': 1, here: 1, current: 1, '.': 1, 'this room': 1, self: 1 };
  function parseList(s) {
    var out = [], re = /\s*(?:"([^"]*)"|“([^”]*)”|([^,]+))\s*(?:,|$)/g, m;
    s = String(s || '');
    while ((m = re.exec(s)) && m[0]) {
      var v = (m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] || '').trim();
      if (v) out.push(v);
      if (re.lastIndex >= s.length) break;
    }
    return out;
  }
  function isThis(name) { return own(THIS_NAMES, String(name).trim().toLowerCase()); }
  function blankSpec() {
    return { title: '', sources: [], section: '', rules: [], dates: '', filters: [], x: '', y: '', series: '', per: '', agg: '', range: '',
      fill: '', smooth: 0, goal: null, type: '', style: '', width: 0, height: 0, bins: 0, sort: '', limit: 0, weekstart: '', zero: null,
      extra: [], comments: [], errors: [] };
  }
  function intIn(v, lo, hi) { var n = parseInt(String(v).replace(/[^\d-]/g, ''), 10); return isNum(n) ? clamp(n, lo, hi) : NaN; }
  // Block text (with or without its ``` fences) → normalized spec.
  function parseSpec(text) {
    var s = blankSpec(), lines = String(text == null ? '' : text).split(/\r?\n/);
    if (lines.length && /^\s*```/.test(lines[0])) {
      var info = lines.shift().replace(/^\s*```\s*chart\b\s*/i, '').trim();
      if (info && info.indexOf('```') < 0) s.title = info.replace(/^["“]|["”]$/g, '');
      if (lines.length && /^\s*```/.test(lines[lines.length - 1])) lines.pop();
    }
    lines.forEach(function (raw, ln) {
      var t = raw.trim();
      if (!t) return;
      if (t.charAt(0) === '#' || t.slice(0, 2) === '//') { s.comments.push(t); return; }
      var ci = t.indexOf(':');
      var key = ci > 0 ? t.slice(0, ci).trim().toLowerCase().replace(/\s+/g, ' ') : '', val = ci > 0 ? t.slice(ci + 1).trim() : '';
      if (ci <= 0 || key.indexOf('<') >= 0) {
        if (t.indexOf('<') >= 0) { s.rules.push({ kind: 'pattern', src: t }); return; }
        s.errors.push('Line ' + (ln + 1) + ': write “key: value”');
        s.extra.push([t, null]);
        return;
      }
      var k = own(KEY_ALIAS, key) ? KEY_ALIAS[key] : null, n;
      if (!k) { s.extra.push([t.slice(0, ci).trim(), val]); s.errors.push('Unknown key “' + t.slice(0, ci).trim() + '”'); return; }
      switch (k) {
        case 'title': s.title = val; break;
        case 'source': s.sources = parseList(val).map(function (x) { return isThis(x) ? 'this' : x; }); break;
        case 'section': s.section = val; break;
        case 'rule': if (val) s.rules.push({ kind: 'pattern', src: val }); break;
        case 'regex': case 'table': case 'kv': case 'checklist': s.rules.push({ kind: k, src: val }); break;
        case 'dates': {
          var dv = val.toLowerCase().replace(/[^a-z]/g, '');
          s.dates = /^(?:dmy|dm|eu|uk|intl|international|daymonth|dayfirst)$/.test(dv) ? 'dmy' : /^(?:mdy|md|us|monthday|monthfirst)$/.test(dv) ? 'mdy' : '';
          if (!s.dates && dv && dv !== 'auto') s.errors.push('dates: use mdy or dmy');
          break;
        }
        case 'filter': if (val) { s.filters.push(val); if (!parseFilter(val)) s.errors.push('Can’t read filter “' + val + '”'); } break;
        case 'x': s.x = val; break;
        case 'y': s.y = val; break;
        case 'series': s.series = /^(?:none|no|off|-)$/i.test(val) ? '' : val; break;
        case 'per': n = PER_ALIAS[val.toLowerCase()]; if (n) s.per = n === 'auto' ? '' : n; else if (val) s.errors.push('per: use day, week, month, quarter, year or none'); break;
        case 'agg': n = AGG_ALIAS[val.toLowerCase()]; if (n) s.agg = n === 'auto' ? '' : n; else if (val) s.errors.push('agg: use sum, avg, count, min, max, last, median, cum or rate'); break;
        case 'range': s.range = /^(?:all|any|everything|all time)$/i.test(val) ? '' : val; if (s.range && !parseRange(s.range, 20000)) s.errors.push('Can’t read range “' + val + '”'); break;
        case 'fill': {
          var fv = val.toLowerCase();
          if (/^(?:0|zero|zeros|zeroes)$/.test(fv)) s.fill = '0';
          else if (/^(?:prev|previous|carry|last|forward|hold)$/.test(fv)) s.fill = 'prev';
          else if (/^(?:none|no|gaps?|off|skip)$/.test(fv)) s.fill = 'none';
          else if (/^[-+]?\d+(?:\.\d+)?$/.test(fv)) s.fill = String(+fv);
          else if (fv && fv !== 'auto') s.errors.push('fill: use 0, prev or none');
          break;
        }
        case 'smooth': n = intIn(val, 0, 365); if (/^(?:off|no|none)$/i.test(val)) n = 0; if (isNum(n)) s.smooth = n; else s.errors.push('smooth: a number of buckets, e.g. 7'); break;
        case 'goal': { var gn = parseNum(val.replace(/^(?:at least|>=?)\s*/i, '')); if (gn) s.goal = gn.v; else if (val) s.errors.push('goal: a number'); break; }
        case 'type': n = TYPE_NAMES[val.toLowerCase()]; if (n) { s.type = n; if (/^area/i.test(val) && !s.style) s.style = 'area'; } else if (val) s.errors.push('Unknown chart type “' + val + '”'); break;
        case 'style': n = STYLE_NAMES[val.toLowerCase()]; if (n) s.style = n; else if (val) s.errors.push('style: braille, box, blocks or area'); break;
        case 'width': s.width = /^(?:auto|fit|full)$/i.test(val) ? 0 : intIn(val, 16, 240) || 0; break;
        case 'height': s.height = /^auto$/i.test(val) ? 0 : intIn(val, 2, 40) || 0; break;
        case 'bins': s.bins = intIn(val, 2, 60) || 0; break;
        case 'sort': {
          var sv = val.toLowerCase();
          s.sort = /^(?:label|name|alpha|a-z|az|abc)$/.test(sv) ? 'label' : /^(?:none|off|order|as is|first seen)$/.test(sv) ? 'none' : /^(?:asc|ascending|low|lowest)$/.test(sv) ? 'asc' : sv ? 'value' : '';
          break;
        }
        case 'limit': s.limit = intIn(val, 1, 200) || 0; break;
        case 'weekstart': s.weekstart = /^sun/i.test(val) ? 'sun' : /^mon/i.test(val) ? 'mon' : ''; break;
        case 'zero': s.zero = /^(?:yes|y|true|on|1|always)$/i.test(val) ? true : /^(?:no|n|false|off|0|never|auto)$/i.test(val) ? (/auto/i.test(val) ? null : false) : null; break;
      }
    });
    return s;
  }
  function quoteName(n) { return /[,"]|^\s|\s$/.test(n) ? '"' + n.replace(/"/g, '') + '"' : n; }
  function fmtGoal(v) { return String(Math.round(v * 1e6) / 1e6); }
  // Spec → block body (canonical key order, only what is set).
  function serializeSpec(s, fenced) {
    var L = [];
    function kv(k, v) { L.push(k + ': ' + v); }
    if (s.title) kv('title', s.title);
    if (s.sources && s.sources.length) kv('source', s.sources.map(function (n) { return isThis(n) ? 'this note' : quoteName(n); }).join(', '));
    if (s.section) kv('section', s.section);
    (s.rules || []).forEach(function (r) { var k = r.kind === 'pattern' || !r.kind ? 'rule' : r.kind; L.push((k + ': ' + (r.src || '')).replace(/\s+$/, '')); });
    if (s.dates) kv('dates', s.dates);
    (s.filters || []).forEach(function (f) { kv('filter', f); });
    if (s.x) kv('x', s.x);
    if (s.y) kv('y', s.y);
    if (s.series) kv('series', s.series);
    if (s.per) kv('per', s.per);
    if (s.agg) kv('agg', s.agg);
    if (s.range) kv('range', s.range);
    if (s.fill) kv('fill', s.fill);
    if (s.smooth) kv('smooth', s.smooth);
    if (s.goal != null && isNum(s.goal)) kv('goal', fmtGoal(s.goal));
    if (s.type) kv('type', s.type);
    if (s.style) kv('style', s.style);
    if (s.width) kv('width', s.width);
    if (s.height) kv('height', s.height);
    if (s.bins) kv('bins', s.bins);
    if (s.sort) kv('sort', s.sort);
    if (s.limit) kv('limit', s.limit);
    if (s.weekstart) kv('weekstart', s.weekstart);
    if (s.zero === true) kv('zero', 'yes'); else if (s.zero === false) kv('zero', 'no');
    (s.extra || []).forEach(function (e) { L.push(e[1] == null ? e[0] : e[0] + ': ' + e[1]); });
    (s.comments || []).forEach(function (c) { L.push(c); });
    var body = L.join('\n');
    return fenced ? '```chart\n' + body + '\n```' : body;
  }
  var specCache = new Map();
  function specFor(text) {
    var c = specCache.get(text);
    if (c) return c;
    c = parseSpec(text);
    if (specCache.size > 100) specCache.clear();
    specCache.set(text, c);
    return c;
  }

  // =========================================================================
  // ranges and filters
  // =========================================================================
  var UNIT_DAYS = { day: 1, week: 7 };
  // "last 30 days" … → { a, b } inclusive day numbers (±Infinity for open ends) or null.
  function parseRange(str, today, order) {
    var s = String(str || '').toLowerCase().trim().replace(/\s+/g, ' '), m, a, b;
    if (!s || /^(?:all|any|everything|all time)$/.test(s)) return { a: -Infinity, b: Infinity };
    var T = today;
    if (s === 'today') return { a: T, b: T };
    if (s === 'yesterday') return { a: T - 1, b: T - 1 };
    if (s === 'ytd' || s === 'year to date') s = 'this year';
    if (s === 'mtd' || s === 'month to date') s = 'this month';
    if ((m = /^(?:the )?(?:last|past|previous|prev) (\d+) ?(day|week|month|quarter|year)s?$/.exec(s)) ||
        (m = /^(\d+) ?(day|week|month|quarter|year)s?(?: ago)?$/.exec(s))) {
      var k = +m[1], u = m[2];
      if (!(k >= 1 && k <= 5000)) return null;
      if (UNIT_DAYS[u]) return { a: T - k * UNIT_DAYS[u] + 1, b: T };
      return { a: addMonths(T, -k * (u === 'month' ? 1 : u === 'quarter' ? 3 : 12)) + 1, b: T };
    }
    if ((m = /^(?:this|current) (week|month|quarter|year)$/.exec(s))) { a = bucketOf(T, m[1], 1); return { a: a, b: nextBucket(a, m[1]) - 1 }; }
    if ((m = /^(?:last|previous|prev|past) (week|month|quarter|year)$/.exec(s))) { b = bucketOf(T, m[1], 1) - 1; return { a: bucketOf(b, m[1], 1), b: b }; }
    if ((m = /^((?:19|20)\d{2})$/.exec(s))) return { a: dn(+m[1], 1, 1), b: dn(+m[1], 12, 31) };
    if ((m = /^((?:19|20)\d{2})-(\d{1,2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) { a = dn(+m[1], +m[2], 1); return { a: a, b: addMonths(a, 1) - 1 }; }
    var mp = parseDateParts(s, order);
    if (mp && /^[a-z]+\.? \d{4}$/.test(s)) { a = dn(mp.y, mp.m, 1); return { a: a, b: addMonths(a, 1) - 1 }; }
    var ctx = { today: T, yearHint: 0, last: null };
    function one(x) {
      x = x.trim();
      if (x === 'today' || x === 'now') return T;
      if (x === 'yesterday') return T - 1;
      var r = /^(\d+) ?(day|week|month|year)s? ago$/.exec(x);
      if (r) return UNIT_DAYS[r[2]] ? T - r[1] * UNIT_DAYS[r[2]] : addMonths(T, -r[1] * (r[2] === 'month' ? 1 : 12));
      if (!DATE_FULL.test(x)) return NaN;
      return resolveDate(parseDateParts(x, order), ctx);
    }
    if ((m = /^(?:since|from|after|starting) (.+)$/.exec(s))) { a = one(m[1]); return isNum(a) ? { a: a, b: Infinity } : null; }
    if ((m = /^(?:until|till|before|to|through|thru|up to) (.+)$/.exec(s))) { b = one(m[1]); return isNum(b) ? { a: -Infinity, b: b } : null; }
    if ((m = /^(.+?) ?(?:\.\.|…| to | - | – | — |→) ?(.+)$/.exec(s))) {
      a = one(m[1]); b = one(m[2]);
      if (isNum(a) && isNum(b)) return a <= b ? { a: a, b: b } : { a: b, b: a };
      return null;
    }
    var d1 = one(s);
    return isNum(d1) ? { a: d1, b: d1 } : null;
  }
  var FILTER_RE = /^\s*(.+?)\s*(!=|>=|<=|==|=|>|<|!~|~|\bis not\b|\bisn['’]t\b|\bis\b|\bnot contains\b|\bcontains\b|\bhas\b|\bin\b)\s*(.*?)\s*$/i;
  function parseFilter(src) {
    var s = String(src || '').trim(), m = FILTER_RE.exec(s);
    if (!m) {
      var neg = /^(?:not|no|!)\s*(.+)$/i.exec(s);
      if (/^[\w\u00c0-\uffff -]+$/.test(s)) return { field: neg ? neg[1].trim() : s, op: neg ? 'falsy' : 'truthy', vals: [] };
      return null;
    }
    var op = m[2].toLowerCase().replace(/[’']/g, '');
    op = op === '==' || op === 'is' || op === 'in' ? '=' : op === 'is not' || op === 'isnt' ? '!=' : op === 'contains' || op === 'has' ? '~' : op === 'not contains' ? '!~' : op;
    var vals = m[3].replace(/^["“']|["”']$/g, '').split(/\s*\|\s*|\s*,\s*|\s+or\s+/i).filter(function (v) { return v !== ''; });
    if (!m[1] || (!vals.length && op !== '=' && op !== '!=')) return null;
    return { field: m[1].replace(/^["“']|["”']$/g, ''), op: op, vals: vals };
  }
  function findField(fields, name) {
    var k = norm(name), i;
    if (!k) return null;
    for (i = 0; i < fields.length; i++) if (norm(fields[i].name) === k) return fields[i];
    for (i = 0; i < fields.length; i++) if (norm(fields[i].name).indexOf(k) === 0) return fields[i];
    if (k === 'note' || k === 'source' || k === 'room') return { name: '_src', type: 'word', implicit: true };
    return null;
  }
  function filterFn(flt, fields, today, order, notes) {
    var f = findField(fields, flt.field);
    if (!f) { notes.push({ t: 'error', m: 'No field “' + flt.field + '” to filter on' }); return null; }
    var name = f.name, op = flt.op, numeric = NUM_T[f.type] || DATE_T[f.type];
    var targets = flt.vals.map(function (v) {
      if (DATE_T[f.type]) { var r = parseRange(v, today, order); return r ? (isNum(r.a) ? r.a : r.b) : NaN; }
      if (NUM_T[f.type]) {
        var en = null;
        if (f.alts) f.alts.forEach(function (a) { if (a.k === v.toLowerCase()) en = a.v; });
        if (en != null) return en;
        var n = f.type === 'duration' ? parseDur(v) : parsePct(v);
        return isNum(n) ? n : NaN;
      }
      return v.toLowerCase();
    });
    return function (row) {
      var v = row[name];
      if (op === 'truthy') return !!v && v !== '0';
      if (op === 'falsy') return !v || v === '0';
      if (v == null || v === '') return op === '!=' || op === '!~' ? targets.length > 0 : (op === '=' && !targets.length);
      if (numeric) {
        var x = +v;
        switch (op) {
          case '=': return targets.some(function (t) { return Math.abs(x - t) < 1e-9; });
          case '!=': return targets.every(function (t) { return Math.abs(x - t) >= 1e-9; });
          case '>': return x > targets[0];
          case '<': return x < targets[0];
          case '>=': return x >= targets[0];
          case '<=': return x <= targets[0];
          default: return String(v).indexOf(String(flt.vals[0])) >= 0 ? op === '~' : op === '!~';
        }
      }
      var sv = String(v).toLowerCase();
      switch (op) {
        case '=': return targets.indexOf(sv) >= 0;
        case '!=': return targets.indexOf(sv) < 0;
        case '~': return targets.some(function (t) { return sv.indexOf(t) >= 0; });
        case '!~': return targets.every(function (t) { return sv.indexOf(t) < 0; });
        case '>': return sv > targets[0];
        case '<': return sv < targets[0];
        case '>=': return sv >= targets[0];
        case '<=': return sv <= targets[0];
      }
      return true;
    };
  }

  // =========================================================================
  // transform: filter → x / y / series → buckets → aggregate → fill → smooth
  // =========================================================================
  function Acc() { this.n = 0; this.nv = 0; this.sum = 0; this.min = Infinity; this.max = -Infinity; this.first = null; this.last = null; this.truthy = 0; this.vals = []; this.minX = null; this.maxX = null; this.lastX = null; }
  Acc.prototype.add = function (v, x) {
    this.n++;
    if (v == null || !isFinite(v)) return;
    this.nv++; this.sum += v;
    if (v < this.min) { this.min = v; this.minX = x; }
    if (v > this.max) { this.max = v; this.maxX = x; }
    if (this.first == null) this.first = v;
    this.last = v; this.lastX = x;
    if (v) this.truthy++;
    this.vals.push(v);
  };
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; }), h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  }
  function aggVal(acc, agg) {
    if (!acc) return null;
    switch (agg) {
      case 'count': return acc.n;
      case 'sum': case 'cum': return acc.nv ? acc.sum : null;
      case 'avg': return acc.nv ? acc.sum / acc.nv : null;
      case 'min': return acc.nv ? acc.min : null;
      case 'max': return acc.nv ? acc.max : null;
      case 'first': return acc.first;
      case 'last': return acc.last;
      case 'median': return median(acc.vals);
      case 'rate': return acc.nv ? acc.truthy / acc.nv * 100 : null;
    }
    return acc.nv ? acc.sum / acc.nv : null;
  }
  var ADDITIVE = { sum: 1, count: 1, cum: 1 };
  function autoAgg(fy, ex, type) {
    if (!fy) return 'count';
    if (fy.type === 'bool' || fy.name === 'done') return type === 'line' || type === 'spark' ? 'rate' : 'sum';
    if (type === 'progress' || type === 'histogram') return 'sum';
    if (fy.type === 'money' || fy.type === 'duration') return 'sum';
    return 'avg';
  }
  function plotCols(cols) { return Math.max(8, cols - 9); }
  function maxBucketsFor(type, cols) {
    var P = plotCols(cols);
    switch (type) {
      case 'line': case 'scatter': return P * 2;
      case 'bar': case 'stacked': case 'spark': return P;
      case 'hbar': case 'table': return 24;
      case 'heatmap': return 100000;
      default: return P;
    }
  }
  function autoPer(xs, lo, hi, maxB, ws) {
    var g = 1;
    if (xs.length > 2) {
      var gaps = [];
      for (var i = 1; i < xs.length; i++) if (xs[i] > xs[i - 1]) gaps.push(xs[i] - xs[i - 1]);
      g = median(gaps) || 1;
    }
    var start = g >= 80 ? 3 : g >= 25 ? 2 : g >= 6 ? 1 : 0;
    for (var k = start; k < PERS.length; k++) if (bucketCount(lo, hi, PERS[k], ws) <= maxB) return PERS[k];
    return 'year';
  }
  // ex: extraction result; o: { today, cols, order } → chart data.
  function transform(ex, spec, o) {
    var D = transform0(ex, spec, o);
    // kv series keep their own value type (sleep in hours, steps as counts)
    if (D.fs && D.fs.name === 'key' && ex.kvTypes && D.agg !== 'count' && D.agg !== 'rate')
      D.series.forEach(function (s) { var t = ex.kvTypes[norm(s.name)]; if (t && NUM_T[t.type]) s.yInfo = { type: t.type, unit: t.unit, cur: t.cur, name: s.name }; });
    return D;
  }
  function transform0(ex, spec, o) {
    o = o || {};
    var today = isNum(o.today) ? o.today : todayOf(), ws = spec.weekstart === 'sun' ? 0 : 1, cols = o.cols || 60, order = o.order || spec.dates || 'auto';
    var type = spec.type || 'line', fields = ex.fields, notes = [], i;
    var D = { type: type, kind: 'none', notes: notes, series: [], buckets: [], labels: [], raw: [], points: [], per: '', agg: '', today: today, ws: ws, count: 0 };
    function field(name, what) {
      if (!name) return null;
      var f = findField(fields, name);
      if (!f) notes.push({ t: 'error', m: 'No field “' + name + '” for ' + what + (fields.length ? ' — fields: ' + fields.filter(function (x) { return !x.implicit; }).map(function (x) { return x.name; }).join(', ') : '') });
      return f;
    }
    var fx = field(spec.x, 'x'), fy = field(spec.y, 'y'), fs = field(spec.series, 'series');
    if (!fx && !spec.x) for (i = 0; i < fields.length && !fx; i++) if (DATE_T[fields[i].type]) fx = fields[i];
    // no dates: bars, tables and progress read better per category
    if (!fx && !spec.x && /^(?:bar|hbar|stacked|progress|table)$/.test(type))
      for (i = 0; i < fields.length && !fx; i++) if (CAT_T[fields[i].type] && !fields[i].implicit && fields[i] !== fs && !(ex.kinds && ex.kinds.kv && fields[i].name === 'text')) fx = fields[i];
    if (!fy && !spec.y) {
      if (ex.kinds && ex.kinds.kv) fy = findField(fields, 'value');
      else if (ex.kinds && ex.kinds.checklist && !ex.kinds.pattern) fy = findField(fields, 'done');
      for (i = 0; i < fields.length && !fy; i++) if (NUM_T[fields[i].type] && fields[i] !== fx && fields[i].type !== 'time') fy = fields[i];
    }
    if (!fs && !spec.series && ex.kinds && ex.kinds.kv && ex.kvKeys > 1 && !(fx && fx.name === 'key')) fs = findField(fields, 'key');
    var rows = ex.rows;
    (spec.filters || []).forEach(function (src) {
      var flt = parseFilter(src);
      if (!flt) { notes.push({ t: 'error', m: 'Can’t read filter “' + src + '”' }); return; }
      var fn = filterFn(flt, fields, today, order, notes);
      if (fn) rows = rows.filter(fn);
    });
    var xt = fx ? fx.type : '';
    var kind = !fx ? 'seq' : DATE_T[xt] ? 'time' : NUM_T[xt] ? 'num' : 'cat';
    if (type === 'histogram') kind = 'dist';
    else if (type === 'scatter') kind = kind === 'cat' ? 'cat' : 'xy';
    else if (kind === 'num') kind = 'xy';
    if (type === 'heatmap' && kind !== 'time') notes.push({ t: 'error', m: 'A heatmap needs dates — add <date> to the rule' });
    var range = null;
    if (spec.range) {
      range = parseRange(spec.range, today, order);
      if (!range) notes.push({ t: 'error', m: 'Can’t read range “' + spec.range + '”' });
    }
    if (range && fx && DATE_T[xt]) rows = rows.filter(function (r) { var x = r[fx.name]; return isNum(x) && x >= range.a && x < range.b + 1; });
    var agg = spec.agg || autoAgg(fy, ex, type);
    var yName = fy ? fy.name : '';
    function yv(r) { if (!fy) return 1; var v = r[yName]; return isNum(v) ? v : null; }
    function sk(r) { if (!fs) return ''; var v = r[fs.name]; return v == null || v === '' ? '—' : String(v); }
    D.kind = kind; D.fx = fx; D.fy = fy; D.fs = fs; D.agg = agg; D.range = range; D.count = rows.length;
    D.yInfo = { type: fy ? fy.type : 'count', unit: fy ? fy.unit || '' : '', cur: fy ? fy.cur || '' : '', name: fy ? fy.name : 'entries' };
    if (agg === 'count') D.yInfo = { type: 'count', unit: '', cur: '', name: 'entries' };
    if (agg === 'rate') D.yInfo = { type: 'percent', unit: '', cur: '', name: (fy ? fy.name : '') + ' rate' };
    if (!rows.length) { D.empty = true; return D; }

    // series order: by weight; extras merged into "other" (additive) or dropped
    function seriesOrder(keys, weight, maxS) {
      var names = Object.keys(keys).sort(function (a, b) { return weight[b] - weight[a] || (a < b ? -1 : 1); });
      if (!fs || names.length <= maxS) return { keep: names, other: false };
      var keep = names.slice(0, maxS - (ADDITIVE[agg] ? 1 : 0));
      if (!ADDITIVE[agg]) notes.push({ t: 'info', m: (names.length - keep.length) + ' smaller series hidden' });
      return { keep: keep, other: !!ADDITIVE[agg] };
    }
    var maxS = type === 'spark' || type === 'progress' || type === 'stats' ? 12 : 8;
    var disp = {};
    function skey(r) { var s = sk(r), k = s.toLowerCase(); if (!own(disp, k)) disp[k] = s; return k; }

    if (kind === 'dist') {
      rows.forEach(function (r) { var v = yv(r); if (v != null) D.raw.push({ v: v, x: fx ? r[fx.name] : null }); });
      if (!D.raw.length) D.empty = true;
      return D;
    }
    if (kind === 'xy') {
      var wts = {}, keys = {};
      rows.forEach(function (r, n) {
        var x = fx ? r[fx.name] : n + 1, y = yv(r);
        if (!isNum(x) || y == null) return;
        var k = skey(r); keys[k] = 1; wts[k] = (wts[k] || 0) + 1;
        D.points.push({ x: x, y: y, s: k });
      });
      var so = seriesOrder(keys, wts, maxS), idx = {};
      so.keep.forEach(function (k, n) { idx[k] = n; D.series.push({ name: fs ? disp[k] : D.yInfo.name, key: k }); });
      if (so.other) D.series.push({ name: 'other', key: '\u0000other' });
      D.points = D.points.filter(function (p) { if (own(idx, p.s)) { p.s = idx[p.s]; return true; } if (so.other) { p.s = D.series.length - 1; return true; } return false; });
      D.xInfo = fx ? { type: fx.type, unit: fx.unit || '', name: fx.name } : { type: 'number', unit: '', name: '#' };
      if (!D.points.length) D.empty = true;
      return D;
    }
    if (kind === 'cat') {
      var cats = {}, corder = [], cw = {}, skeys = {}, sw = {};
      rows.forEach(function (r) {
        var xv = r[fx.name];
        if (xv == null || xv === '') return;
        var c = String(xv).trim(), ck = c.toLowerCase(), k = skey(r), v = yv(r);
        if (!own(cats, ck)) { cats[ck] = { name: c, acc: {}, all: new Acc() }; corder.push(ck); }
        var C = cats[ck];
        (C.acc[k] || (C.acc[k] = new Acc())).add(v, r._i);
        C.all.add(v, r._i);
        skeys[k] = 1; sw[k] = (sw[k] || 0) + Math.abs(v == null ? 1 : v);
      });
      var so2 = seriesOrder(skeys, sw, maxS);
      corder.forEach(function (ck) { cw[ck] = aggVal(cats[ck].all, agg === 'cum' ? 'sum' : agg); });
      if (spec.sort === 'label') corder.sort(function (a, b) { return cats[a].name.localeCompare(cats[b].name); });
      else if (spec.sort === 'asc') corder.sort(function (a, b) { return (cw[a] || 0) - (cw[b] || 0); });
      else if (spec.sort !== 'none') corder.sort(function (a, b) { return (cw[b] || 0) - (cw[a] || 0); });
      var lim = spec.limit || (type === 'bar' || type === 'stacked' ? Math.max(3, Math.floor(plotCols(cols) / 3)) : 15);
      var rest = corder.length > lim ? corder.slice(lim - (ADDITIVE[agg] ? 1 : 0)) : [];
      if (rest.length) {
        corder = corder.slice(0, lim - (ADDITIVE[agg] ? 1 : 0));
        if (ADDITIVE[agg]) {
          var O = { name: 'other', acc: {}, all: new Acc() };
          rest.forEach(function (ck) {
            var C = cats[ck];
            Object.keys(C.acc).forEach(function (k) { var A = O.acc[k] || (O.acc[k] = new Acc()); C.acc[k].vals.forEach(function (v) { A.add(v); }); A.n += C.acc[k].n - C.acc[k].nv; });
          });
          cats['\u0000other'] = O; corder.push('\u0000other');
        } else notes.push({ t: 'info', m: rest.length + ' more categories not shown' });
      }
      D.labels = corder.map(function (ck) { return cats[ck].name; });
      D.buckets = corder;
      var sk2 = so2.keep.slice();
      if (so2.other) sk2.push('\u0000other');
      D.series = sk2.map(function (k) {
        var keysIn = k === '\u0000other' ? Object.keys(skeys).filter(function (x) { return so2.keep.indexOf(x) < 0; }) : [k];
        var vals = corder.map(function (ck) {
          var A = null;
          keysIn.forEach(function (kk) { var a = cats[ck].acc[kk]; if (!a) return; if (!A) A = new Acc(); a.vals.forEach(function (v) { A.add(v); }); A.n += a.n - a.nv; });
          return aggVal(A, agg === 'cum' ? 'sum' : agg);
        });
        return { name: fs ? (k === '\u0000other' ? 'other' : disp[k]) : D.yInfo.name, key: k, values: vals };
      });
      rows.forEach(function (r) { var v = yv(r); if (v != null) D.raw.push({ v: v, x: null, s: skey(r) }); });
      finishTotals(D, rows, yv, skey, fs, agg);
      return D;
    }
    // time / seq
    var pts = [];
    if (kind === 'seq') {
      rows.forEach(function (r, n) { pts.push({ x: n, v: yv(r), s: skey(r), i: r._i }); });
    } else {
      rows.forEach(function (r) { var x = r[fx.name]; if (isNum(x)) pts.push({ x: Math.floor(x), v: yv(r), s: skey(r), i: r._i, fx: x }); });
      pts.sort(function (a, b) { return a.x - b.x || a.i - b.i; });
    }
    if (!pts.length) { D.empty = true; notes.push({ t: 'info', m: 'No rows have a date' }); return D; }
    var dmin = pts[0].x, dmax = pts[pts.length - 1].x, per, buckets = [], bidx;
    if (kind === 'seq') {
      per = 'none';
      var perSeries = {};
      pts.forEach(function (p) { var k = p.s; p.x = perSeries[k] = own(perSeries, k) ? perSeries[k] + 1 : 0; });
      var nmax = 0;
      for (var k0 in perSeries) nmax = Math.max(nmax, perSeries[k0] + 1);
      for (i = 0; i < nmax; i++) buckets.push(i);
      bidx = function (x) { return x; };
      D.labels = buckets.map(function (b) { return '#' + (b + 1); });
    } else {
      var lo = range && isNum(range.a) ? range.a : dmin, hi = range && isNum(range.b) ? range.b : dmax;
      if (range && isNum(range.b) && hi > Math.max(today, dmax)) hi = Math.max(today, dmax);
      if (type === 'heatmap') per = 'day';
      else if (spec.per && spec.per !== 'none') per = spec.per;
      else if (spec.per === 'none') per = 'day';
      else {
        var xs = [];
        pts.forEach(function (p) { if (!xs.length || xs[xs.length - 1] !== p.x) xs.push(p.x); });
        per = autoPer(xs, lo, hi, maxBucketsFor(type, cols), ws);
      }
      if (per !== 'day' && type === 'heatmap') per = 'day';
      while (bucketCount(lo, hi, per, ws) > 20000 && per !== 'year') { per = PERS[PERS.indexOf(per) + 1]; notes.push({ t: 'info', m: 'Too many buckets — grouped per ' + per }); }
      var b0 = bucketOf(lo, per, ws), b1 = bucketOf(hi, per, ws), map = {};
      for (var b = b0; b <= b1; b = nextBucket(b, per)) { map[b] = buckets.length; buckets.push(b); }
      bidx = function (x) { var bb = bucketOf(x, per, ws); return own(map, bb) ? map[bb] : -1; };
      D.labels = buckets.map(function (bb) { return fmtBucket(bb, per, today); });
      pts = pts.filter(function (p) { return p.x >= lo && p.x <= hi; });
    }
    D.per = per; D.buckets = buckets;
    var accs = {}, weights = {}, skeys2 = {};
    pts.forEach(function (p) {
      var bi = bidx(p.x);
      if (bi < 0) return;
      var arr = accs[p.s] || (accs[p.s] = []);
      (arr[bi] || (arr[bi] = new Acc())).add(p.v, p.fx != null ? p.fx : p.x);
      skeys2[p.s] = 1;
      weights[p.s] = (weights[p.s] || 0) + Math.abs(p.v == null ? 1 : p.v);
      if (p.v != null) D.raw.push({ v: p.v, x: p.fx != null ? p.fx : p.x, s: p.s });
    });
    var so3 = seriesOrder(skeys2, weights, maxS);
    var keys3 = so3.keep.slice();
    if (so3.other) {
      var oth = [];
      Object.keys(accs).forEach(function (k) {
        if (so3.keep.indexOf(k) >= 0) return;
        accs[k].forEach(function (A, bi) { if (!A) return; var T = oth[bi] || (oth[bi] = new Acc()); A.vals.forEach(function (v) { T.add(v); }); T.n += A.n - A.nv; });
      });
      accs['\u0000other'] = oth; keys3.push('\u0000other'); disp['\u0000other'] = 'other';
    }
    var fillMode = spec.fill || (ADDITIVE[agg] ? '0' : 'none');
    if (type === 'heatmap') fillMode = 'none';
    D.series = keys3.map(function (k) {
      var arr = accs[k] || [], vals = new Array(buckets.length), j, prev = null;
      for (j = 0; j < buckets.length; j++) vals[j] = aggVal(arr[j], agg);
      if (kind !== 'seq') {
        for (j = 0; j < vals.length; j++) {
          if (vals[j] != null) { prev = vals[j]; continue; }
          if (fillMode === '0') vals[j] = agg === 'cum' ? null : 0;
          else if (fillMode === 'prev') vals[j] = prev;
          else if (fillMode !== 'none' && isNum(+fillMode)) vals[j] = +fillMode;
        }
      }
      if (agg === 'cum') { var run = 0, started = false; for (j = 0; j < vals.length; j++) { if (vals[j] != null) { run += vals[j]; started = true; } vals[j] = started ? run : null; } }
      if (spec.smooth > 1) {
        var w = spec.smooth, out = new Array(vals.length);
        for (j = 0; j < vals.length; j++) {
          var s = 0, c = 0;
          for (var q = Math.max(0, j - w + 1); q <= j; q++) if (vals[q] != null) { s += vals[q]; c++; }
          out[j] = c && vals[j] != null ? s / c : (c && fillMode !== 'none' ? s / c : null);
        }
        vals = out;
      }
      return { name: fs ? disp[k] : D.yInfo.name, key: k, values: vals, acc: arr };
    });
    finishTotals(D, pts.map(function (p) { return p; }), function (p) { return p.v; }, function (p) { return p.s; }, fs, agg, true);
    return D;
  }
  // Whole-range aggregate per series (progress, stats).
  function finishTotals(D, items, yv, skf, fs, agg, isPt) {
    var all = new Acc(), per = {};
    items.forEach(function (it) {
      var v = yv(it), x = isPt ? (it.fx != null ? it.fx : it.x) : (D.fx ? it[D.fx.name] : null);
      all.add(v, x);
      var k = isPt ? it.s : skf(it);
      (per[k] || (per[k] = new Acc())).add(v, x);
    });
    var a2 = agg === 'cum' ? 'sum' : agg;
    D.total = aggVal(all, a2); D.totalAcc = all;
    D.series.forEach(function (s) {
      var A = per[s.key];
      if (s.key === '\u0000other') {
        A = new Acc();
        Object.keys(per).forEach(function (k) { if (!D.series.some(function (x) { return x.key === k; })) per[k].vals.forEach(function (v) { A.add(v); }); });
      }
      s.total = aggVal(A, a2); s.all = A || new Acc();
    });
  }

  // =========================================================================
  // number formatting and axis ticks
  // =========================================================================
  function trimNum(x, d) { return String(+x.toFixed(d)); }
  function group(s) {
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }
  function fmtNum(v, compact, dec) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v), s;
    if (compact && a >= 1e9) s = trimNum(a / 1e9, a >= 1e11 ? 0 : 1) + 'B';
    else if (compact && a >= 1e6) s = trimNum(a / 1e6, a >= 1e8 ? 0 : 1) + 'M';
    else if (compact && a >= 1e4) s = trimNum(a / 1e3, a >= 1e5 ? 0 : 1) + 'k';
    else {
      var d = dec != null ? dec : a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 1 : 2;
      s = group(trimNum(a, d));
    }
    if (s === '0' || /^0(?:\.0+)?$/.test(s)) return '0';
    return (v < 0 ? '-' : '') + s;
  }
  function fmtDur(m, compact) {
    if (m == null || !isFinite(m)) return '–';
    var neg = m < 0; m = Math.abs(m);
    var s;
    if (m === 0) s = '0';
    else if (m < 1) s = Math.round(m * 60) + 's';
    else if (m < 60) s = trimNum(m, m < 10 ? 1 : 0) + 'm';
    else {
      var h = Math.floor(m / 60), mm = Math.round(m - h * 60);
      if (mm === 60) { h++; mm = 0; }
      s = compact && h >= 10 ? trimNum(m / 60, h >= 100 ? 0 : 1) + 'h' : h + 'h' + (mm ? (compact ? p2(mm) : ' ' + mm + 'm') : '');
    }
    return (neg ? '-' : '') + s;
  }
  function fmtClock(m) {
    if (!isFinite(m)) return '–';
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return Math.floor(m / 60) + ':' + p2(m % 60);
  }
  // A value as the y field shows it (yInfo: { type, unit, cur }).
  function fmtVal(v, yi, compact, dec) {
    if (v == null || !isFinite(v)) return '–';
    yi = yi || {};
    switch (yi.type) {
      case 'money':
        var md = dec != null ? dec : Math.abs(v) < 100 && Math.round(v * 100) % 100 ? 2 : 0;
        return (v < 0 ? '-' : '') + (yi.cur || '$') + (md === 2 && !(compact && Math.abs(v) >= 1e4) ? group(Math.abs(v).toFixed(2)) : fmtNum(Math.abs(v), compact, md));
      case 'percent': return fmtNum(v, compact, dec != null ? dec : Math.abs(v) < 10 ? 1 : 0) + '%';
      case 'duration': return fmtDur(v, compact);
      case 'time': return fmtClock(v);
      case 'count': return fmtNum(v, compact, dec != null ? dec : Math.round(v) === v ? 0 : 1);
      default: return fmtNum(v, compact, dec) + (yi.unit && !compact ? (/^[%°]/.test(yi.unit) ? '' : ' ') + yi.unit : '');
    }
  }
  // Labels for a column of values with one precision (money: all cents or none).
  function fmtAll(vals, yi, compact) {
    var dec = null;
    if (yi && yi.type === 'money') {
      var mx = 0, frac = false;
      vals.forEach(function (v) { if (v != null && isFinite(v)) { mx = Math.max(mx, Math.abs(v)); if (Math.round(v * 100) % 100) frac = true; } });
      dec = mx < 100 && frac ? 2 : 0;
    }
    return vals.map(function (v) { return fmtVal(v, yi, compact, dec); });
  }
  function niceNum(x, round) {
    if (!(x > 0)) return 1;
    var e = Math.floor(Math.log10(x)), f = x / Math.pow(10, e), nf;
    if (round) nf = f < 1.5 ? 1 : f < 2.25 ? 2 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10;
    else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * Math.pow(10, e);
  }
  var DUR_STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360, 480, 720, 1440];
  function niceScale(lo, hi, n, yi) {
    if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
    if (hi === lo) { var d = Math.abs(lo) * 0.1 || 1; lo -= d; hi += d; if (lo < 0 && lo + d >= 0) lo = 0; }
    n = Math.max(2, n);
    var step = niceNum((hi - lo) / (n - 1), true);
    if (yi && yi.type === 'duration' && step >= 1) for (var i = 0; i < DUR_STEPS.length; i++) if (DUR_STEPS[i] >= step) { step = DUR_STEPS[i]; break; }
    var nlo = Math.floor(lo / step + 1e-9) * step, nhi = Math.ceil(hi / step - 1e-9) * step;
    if (nhi === nlo) nhi = nlo + step;
    var dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (Math.abs(step / Math.pow(10, Math.floor(Math.log10(step) + 1e-9)) - 2.5) < 1e-9 ? 1 : 0));
    return { lo: +nlo.toFixed(10), hi: +nhi.toFixed(10), step: step, dec: Math.min(dec, 6) };
  }
  function tickLabel(v, sc, yi) {
    if (Math.abs(v) < sc.step * 1e-6) v = 0;
    var big = Math.max(Math.abs(sc.lo), Math.abs(sc.hi)) >= 1e4;
    if (yi && yi.type === 'duration') return fmtDur(v, true);
    if (yi && yi.type === 'time') return fmtClock(v);
    var s = big ? fmtNum(v, true) : group(v.toFixed(sc.dec));
    if (yi && yi.type === 'money') return (v < 0 ? '-' : '') + (yi.cur || '$') + s.replace('-', '');
    if (yi && yi.type === 'percent') return s + '%';
    return s;
  }

  // =========================================================================
  // text grid with per-cell classes (for colored live rendering)
  // =========================================================================
  function Grid(w, h) {
    this.w = w; this.h = h; this.c = []; this.k = [];
    for (var y = 0; y < h; y++) { this.c.push(fill(w, ' ')); this.k.push(fill(w, '')); }
  }
  Grid.prototype.set = function (x, y, ch, cls) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.c[y][x] = ch; this.k[y][x] = cls || '';
  };
  Grid.prototype.get = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y][x]; };
  // Write text at x (wide characters take two cells); returns the next x.
  Grid.prototype.text = function (x, y, s, cls, maxX) {
    s = String(s); maxX = maxX == null ? this.w : Math.min(maxX, this.w);
    for (var i = 0; i < s.length; i++) {
      var cp = s.codePointAt(i), ch = String.fromCodePoint(cp), w = cpW(cp);
      if (cp > 0xffff) i++;
      if (w === 0) { if (x > 0 && y >= 0 && y < this.h) this.c[y][x - 1] += ch; continue; }
      if (x + w > maxX) break;
      this.set(x, y, ch, cls);
      if (w === 2) this.set(x + 1, y, '', cls);
      x += w;
    }
    return x;
  };
  Grid.prototype.addRow = function () { this.c.push(fill(this.w, ' ')); this.k.push(fill(this.w, '')); this.h++; return this.h - 1; };
  Grid.prototype.out = function () {
    var lines = [], marks = [];
    for (var y = 0; y < this.h; y++) {
      var row = this.c[y], kr = this.k[y], last = row.length - 1;
      while (last >= 0 && row[last] === ' ') last--;
      var s = '', runCls = '', runFrom = 0;
      for (var x = 0; x <= last; x++) {
        var cls = row[x] === ' ' ? '' : kr[x];
        if (cls !== runCls) {
          if (runCls) marks.push([y, runFrom, s.length, runCls]);
          runCls = cls; runFrom = s.length;
        }
        s += row[x];
      }
      if (runCls) marks.push([y, runFrom, s.length, runCls]);
      lines.push(s);
    }
    return { lines: lines, marks: marks };
  };

  // =========================================================================
  // renderers
  // =========================================================================
  var EIGHTHS_UP = ' ▁▂▃▄▅▆▇█';
  var EIGHTHS_RIGHT = ' ▏▎▍▌▋▊▉█';
  var SHADES = ['█', '▓', '▒', '░', '▚', '▞', '▙', '▟'];
  var SPARK = '▁▂▃▄▅▆▇█';
  var BR = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
  function sCls(i) { return 's' + (i % 8); }
  // zero on the value axis: "zero: yes/no", else when the data sits near it
  function autoZero(D, spec) {
    if (spec.zero === true || spec.zero === false) return spec.zero;
    var r = seriesRange(D, false, null);
    return (r.lo >= 0 && r.lo <= (r.hi - r.lo) * 0.5) || (r.hi <= 0 && -r.hi <= (r.hi - r.lo) * 0.5);
  }
  function seriesRange(D, includeZero, goal) {
    var lo = Infinity, hi = -Infinity;
    D.series.forEach(function (s) { s.values.forEach(function (v) { if (v != null && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }); });
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (includeZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (goal != null && isFinite(goal)) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
    return { lo: lo, hi: hi };
  }
  // y axis: { sc, ticks [{ v, row, label }], lw }
  // Picks a nice scale whose ticks land on evenly spaced rows: tries a few
  // tick counts and, unless the height is fixed, a height within +3/-1 rows.
  function yAxis(lo, hi, H, yi, rowsPerCell, fixedH) {
    var n0 = H >= 12 ? 6 : H >= 8 ? 5 : H >= 5 ? 4 : H >= 3 ? 3 : 2;
    var sc = niceScale(lo, hi, n0, yi), dhs = fixedH ? [0] : [0, 1, -1, 2, 3], ns = [n0, n0 - 1, n0 + 1];
    search:
    for (var a = 0; a < dhs.length; a++) {
      var h = H + dhs[a];
      if (h < 3) continue;
      for (var b = 0; b < ns.length; b++) {
        if (ns[b] < 2) continue;
        var s2 = niceScale(lo, hi, ns[b], yi), k = Math.round((s2.hi - s2.lo) / s2.step);
        if (k >= 1 && k <= h - 1 && (h - 1) % k === 0) { sc = s2; H = h; break search; }
      }
    }
    var ticks = [], used = {}, lw = 0, rpc = rowsPerCell || 1, S = H * rpc;
    for (var v = sc.lo, kk = 0; v <= sc.hi + sc.step * 1e-6 && kk < 50; v = sc.lo + sc.step * ++kk) {
      var sub = Math.round((sc.hi - v) / (sc.hi - sc.lo) * (S - 1)), row = Math.floor(sub / rpc);
      if (used[row]) continue;
      used[row] = 1;
      var lab = tickLabel(v, sc, yi);
      ticks.push({ v: v, row: row, label: lab });
      lw = Math.max(lw, strW(lab));
    }
    return { sc: sc, ticks: ticks, lw: lw, H: H };
  }
  function drawYAxis(g, ax, H, top) {
    var col = ax.lw + 1, rows = {};
    ax.ticks.forEach(function (t) { rows[t.row] = t; });
    for (var r = 0; r < H; r++) {
      var t = rows[r];
      if (t) g.text(ax.lw - strW(t.label), top + r, t.label, 'lb');
      g.set(col, top + r, t ? '┤' : '│', 'ax');
    }
  }
  // x labels for time buckets: the finest calendar unit whose labels fit.
  function timeLabels(D, n, P, posOf) {
    var per = D.per, today = D.today, ws = D.ws, b = D.buckets, start = Math.max(0, PERS.indexOf(per === 'none' ? 'day' : per));
    function fmtAt(i, unit, first) {
      var a = ymd(b[i]), ty = ymd(today).y;
      switch (unit) {
        case 'day': case 'week': return (a.m === 1 && a.d <= 7 && a.y !== ty) || (first && a.y !== ty) ? MON_NAMES[a.m - 1] + ' ' + a.d + ' ’' + String(a.y).slice(2) : MON_NAMES[a.m - 1] + ' ' + a.d;
        case 'month': return a.m === 1 || (first && a.y !== ty) ? MON_NAMES[a.m - 1] + ' ’' + String(a.y).slice(2) : MON_NAMES[a.m - 1];
        case 'quarter': return 'Q' + ((a.m - 1) / 3 + 1) + ' ’' + String(a.y).slice(2);
        default: return String(a.y);
      }
    }
    function tryUnit(u) {
      var unit = PERS[u], out = [];
      for (var i = 0; i < n; i++) {
        var bb = per === 'none' ? b[i] : b[i], prev = i ? b[i - 1] : null;
        var boundary = i === 0 ? bucketOf(bb, unit, ws) === bb : bucketOf(bb, unit, ws) !== bucketOf(prev, unit, ws);
        if (u === start) boundary = true;
        if (boundary) out.push({ i: i, pos: posOf(i), text: fmtAt(i, unit, !out.length) });
      }
      return out;
    }
    function fits(list) {
      for (var k = 0; k < list.length; k++) {
        var w = strW(list[k].text);
        if (list[k].pos + w > P) return false;
        if (k + 1 < list.length && list[k].pos + w + 1 > list[k + 1].pos) return false;
      }
      return true;
    }
    for (var u = start; u < PERS.length; u++) {
      var list = tryUnit(u);
      if (list.length >= 2 && fits(list)) return list;
      if (list.length >= 2 && list.length > 2) {
        // keep every k-th label when the boundaries are too dense
        for (var step = 2; step <= 6; step++) {
          var thin = list.filter(function (_, k) { return k % step === 0; });
          if (thin.length >= 2 && fits(thin)) return thin;
        }
      }
    }
    var ends = [{ i: 0, pos: posOf(0), text: fmtBucket(b[0], per === 'none' ? 'day' : per, today) }];
    if (n > 1) {
      var lt = fmtBucket(b[n - 1], per === 'none' ? 'day' : per, today), lp = Math.min(posOf(n - 1), P - strW(lt));
      if (lp > strW(ends[0].text) + 1) ends.push({ i: n - 1, pos: lp, text: lt });
    }
    return ends.filter(function (e) { return e.pos + strW(e.text) <= P; });
  }
  function catLabels(D, n, posOf, slot) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var t = fitW(D.labels[i], Math.max(1, slot - 1));
      out.push({ i: i, pos: posOf(i), text: t, tick: false });
    }
    return out;
  }
  function seqLabels(n, P, posOf) {
    var out = [{ i: 0, pos: posOf(0), text: '1' }];
    if (n > 1) { var t = String(n), p = Math.min(posOf(n - 1), P - t.length); if (p > 2) out.push({ i: n - 1, pos: p, text: t }); }
    return out;
  }
  function drawXAxis(g, x0, y, P, labels) {
    g.set(x0 - 1, y, '└', 'ax');
    for (var x = 0; x < P; x++) g.set(x0 + x, y, '─', 'ax');
    labels.forEach(function (l) {
      if (l.tick !== false) g.set(x0 + clamp(l.tick != null ? l.tick : l.pos, 0, P - 1), y, '┬', 'ax');
      g.text(x0 + l.pos, y + 1, l.text, 'lb');
    });
  }
  function legend(g, D, glyphs, goal, yi) {
    var items = [];
    if (D.series.length > 1) D.series.forEach(function (s, i) { items.push({ g: glyphs ? glyphs[i % glyphs.length] : '●', t: s.name, c: sCls(i) }); });
    if (goal != null) items.push({ g: '┄', t: 'goal ' + fmtVal(goal, yi), c: 'gl' });
    if (!items.length) return;
    var y = g.addRow(), x = 0;
    items.forEach(function (it) {
      var w = strW(it.g) + 1 + strW(it.t) + 2;
      if (x > 0 && x + w - 2 > g.w) { y = g.addRow(); x = 0; }
      x = g.text(x, y, it.g, it.c);
      x = g.text(x + 1, y, fitW(it.t, g.w - x - 1), 'lb') + 2;
    });
  }
  function posLinear(n, P) { return function (i) { return n <= 1 ? Math.floor((P - 1) / 2) : Math.round(i * (P - 1) / (n - 1)); }; }

  function rLine(D, spec, L) {
    var style = spec.style || 'braille';
    if (style === 'box') return rBoxLine(D, spec, L);
    if (style === 'blocks') return rBlocks(D, spec, L);
    var H = L.height, goal = spec.goal;
    var rg = seriesRange(D, autoZero(D, spec), goal);
    var ax = yAxis(rg.lo, rg.hi, H, D.yInfo, 4, L.fixedH), sc = ax.sc;
    H = ax.H;
    var x0 = ax.lw + 2, P = Math.max(4, L.cols - x0), n = D.buckets.length;
    var g = new Grid(L.cols, H + 2), WD = P * 2, HD = H * 4;
    var posD = posLinear(n, WD);
    var bits = D.series.map(function () { return new Uint8Array(P * H); });
    var cnt = D.series.map(function () { return new Uint16Array(P * H); });
    function dot(si, x, y) {
      if (x < 0 || y < 0 || x >= WD || y >= HD) return;
      var c = (y >> 2) * P + (x >> 1), bit = BR[y & 3][x & 1];
      if (!(bits[si][c] & bit)) { bits[si][c] |= bit; cnt[si][c]++; }
    }
    function yOf(v) { return Math.round((sc.hi - v) / (sc.hi - sc.lo) * (HD - 1)); }
    D.series.forEach(function (s, si) {
      var px = null, py = null, top = style === 'area' ? new Int16Array(WD).fill(-1) : null;
      function put(x, y) { dot(si, x, y); if (top && x >= 0 && x < WD && (top[x] < 0 || y < top[x])) top[x] = y; }
      for (var i = 0; i < n; i++) {
        var v = s.values[i];
        if (v == null || !isFinite(v)) continue;
        var x = posD(i), y = yOf(v);
        if (px == null) put(x, y);
        else {
          // Bresenham from the previous point (gaps are bridged)
          var dx = Math.abs(x - px), dy = -Math.abs(y - py), sx = px < x ? 1 : -1, sy = py < y ? 1 : -1, err = dx + dy, cx = px, cy = py;
          for (var k = 0; k < 10000; k++) { put(cx, cy); if (cx === x && cy === y) break; var e2 = 2 * err; if (e2 >= dy) { err += dy; cx += sx; } if (e2 <= dx) { err += dx; cy += sy; } }
        }
        px = x; py = y;
      }
      if (top) for (var xx = 0; xx < WD; xx++) if (top[xx] >= 0) for (var yy = top[xx]; yy < HD; yy++) dot(si, xx, yy);
    });
    var goalRow = goal != null && isFinite(goal) ? Math.floor(yOf(goal) / 4) : -1;
    for (var r = 0; r < H; r++) {
      for (var c = 0; c < P; c++) {
        var idx = r * P + c, b = 0, best = -1, bc = 0;
        for (var si = 0; si < bits.length; si++) { b |= bits[si][idx]; if (cnt[si][idx] > bc) { bc = cnt[si][idx]; best = si; } }
        if (b) g.set(x0 + c, r, String.fromCharCode(0x2800 + b), sCls(best));
        else if (r === goalRow) g.set(x0 + c, r, '┄', 'gl');
      }
    }
    drawYAxis(g, ax, H, 0);
    var labs = D.kind === 'time' ? timeLabels(D, n, P, function (i) { return Math.floor(posD(i) / 2); }) : seqLabels(n, P, function (i) { return Math.floor(posD(i) / 2); });
    drawXAxis(g, x0, H, P, labs);
    legend(g, D, null, goal != null && isFinite(goal) ? goal : null, D.yInfo);
    return g.out();
  }
  // Resample a series to P columns (linear interpolation over non-null points).
  function resample(vals, P) {
    var pts = [];
    vals.forEach(function (v, i) { if (v != null && isFinite(v)) pts.push([i, v]); });
    var out = fill(P, null), n = vals.length;
    if (!pts.length) return out;
    if (n <= 1 || pts.length === 1) { for (var c = 0; c < P; c++) out[c] = pts[0][1]; return out; }
    if (n > P) {
      // average the buckets that fall in each column
      for (var c2 = 0; c2 < P; c2++) {
        var a = Math.floor(c2 * n / P), b = Math.max(a + 1, Math.floor((c2 + 1) * n / P)), s = 0, k = 0;
        for (var j = a; j < b; j++) if (vals[j] != null && isFinite(vals[j])) { s += vals[j]; k++; }
        out[c2] = k ? s / k : null;
      }
      // bridge gaps
      var lastV = null;
      for (var q = 0; q < P; q++) { if (out[q] == null) out[q] = lastV; else lastV = out[q]; }
      return out;
    }
    var p = 0;
    for (var c3 = 0; c3 < P; c3++) {
      var x = c3 * (n - 1) / (P - 1);
      while (p < pts.length - 2 && pts[p + 1][0] < x) p++;
      var A = pts[p], B = pts[Math.min(p + 1, pts.length - 1)];
      if (x <= pts[0][0]) out[c3] = x < pts[0][0] - 0.5 ? null : pts[0][1];
      else if (x >= pts[pts.length - 1][0]) out[c3] = x > pts[pts.length - 1][0] + 0.5 ? null : pts[pts.length - 1][1];
      else out[c3] = B[0] === A[0] ? A[1] : A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0]);
    }
    return out;
  }
  function rBoxLine(D, spec, L) {
    var H = Math.max(2, L.height), goal = spec.goal, rg = seriesRange(D, autoZero(D, spec), goal), ax = yAxis(rg.lo, rg.hi, H, D.yInfo, 1, L.fixedH), sc = ax.sc;
    H = ax.H;
    var x0 = ax.lw + 2, P = Math.max(4, L.cols - x0), n = D.buckets.length, g = new Grid(L.cols, H + 2);
    var goalRow = goal != null && isFinite(goal) ? Math.round((sc.hi - goal) / (sc.hi - sc.lo) * (H - 1)) : -1;
    if (goalRow >= 0) for (var c0 = 0; c0 < P; c0++) g.set(x0 + c0, goalRow, '┄', 'gl');
    D.series.forEach(function (s, si) {
      var vals = resample(s.values, P), cls = sCls(si);
      var ys = vals.map(function (v) { return v == null ? null : Math.round((sc.hi - v) / (sc.hi - sc.lo) * (H - 1)); });
      for (var c = 0; c < P; c++) {
        var cur = ys[c], prev = c > 0 ? ys[c - 1] : null, y;
        if (cur == null) continue;
        if (prev == null || prev === cur) { g.set(x0 + c, cur, '─', cls); continue; }
        if (cur < prev) { g.set(x0 + c, prev, '╯', cls); g.set(x0 + c, cur, '╭', cls); for (y = cur + 1; y < prev; y++) g.set(x0 + c, y, '│', cls); }
        else { g.set(x0 + c, prev, '╮', cls); g.set(x0 + c, cur, '╰', cls); for (y = prev + 1; y < cur; y++) g.set(x0 + c, y, '│', cls); }
      }
    });
    drawYAxis(g, ax, H, 0);
    var pos = posLinear(n, P);
    drawXAxis(g, x0, H, P, D.kind === 'time' ? timeLabels(D, n, P, pos) : seqLabels(n, P, pos));
    legend(g, D, null, goal != null && isFinite(goal) ? goal : null, D.yInfo);
    return g.out();
  }
  function rBlocks(D, spec, L) {
    var H = L.height, goal = spec.goal, rg = seriesRange(D, autoZero(D, spec), goal);
    if (D.series.length > 1) return rSmallMultiples(D, spec, L);
    var ax = yAxis(rg.lo, rg.hi, H, D.yInfo, 8, L.fixedH), sc = ax.sc, x0 = ax.lw + 2, P = Math.max(4, L.cols - x0), n = D.buckets.length;
    H = ax.H;
    var g = new Grid(L.cols, H + 2), vals = resample(D.series[0].values, P), S = H * 8;
    var goalRow = goal != null && isFinite(goal) ? H - 1 - Math.floor(clamp(Math.round((goal - sc.lo) / (sc.hi - sc.lo) * S), 0, S - 1) / 8) : -1;
    var z8 = Math.round(Math.round((0 - sc.lo) / (sc.hi - sc.lo) * S) / 8) * 8;
    if (goalRow >= 0) for (var c0 = 0; c0 < P; c0++) g.set(x0 + c0, goalRow, '┄', 'gl');
    for (var c = 0; c < P; c++) if (vals[c] != null) paintColumn(g, x0 + c, 1, H, vals[c], sc, z8, 's0');
    drawYAxis(g, ax, H, 0);
    var pos = posLinear(n, P);
    drawXAxis(g, x0, H, P, D.kind === 'time' ? timeLabels(D, n, P, pos) : seqLabels(n, P, pos));
    legend(g, D, null, goal != null && isFinite(goal) ? goal : null, D.yInfo);
    return g.out();
  }
  function rSmallMultiples(D, spec, L) {
    var lw = Math.min(16, Math.max.apply(null, D.series.map(function (s) { return strW(s.name); })));
    var g = new Grid(L.cols, 0);
    D.series.forEach(function (s, si) {
      var y = g.addRow(), vals = s.values.filter(function (v) { return v != null; });
      var last = vals.length ? vals[vals.length - 1] : null, tail = ' ' + fmtVal(last, s.yInfo || D.yInfo, true);
      var W = Math.max(4, L.cols - lw - 1 - strW(tail));
      g.text(0, y, padR(fitW(s.name, lw), lw), 'lb');
      sparkInto(g, lw + 1, y, s.values, W, sCls(si), spec.zero === true);
      g.text(lw + 1 + Math.min(W, s.values.length > W ? W : s.values.length), y, tail, 'lb');
    });
    return g.out();
  }
  function sparkInto(g, x, y, values, W, cls, zero) {
    var vals = values.length > W ? resample(values, W) : values, lo = Infinity, hi = -Infinity;
    vals.forEach(function (v) { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } });
    if (zero) lo = Math.min(lo, 0);
    vals.forEach(function (v, i) {
      if (v == null || !isFinite(v)) return;
      var lv = hi === lo ? 3 : Math.round((v - lo) / (hi - lo) * 7);
      g.set(x + i, y, SPARK.charAt(clamp(lv, 0, 7)), cls);
    });
    return Math.min(W, vals.length);
  }
  function rSpark(D, spec, L) {
    if (D.kind === 'cat') return rHbar(D, spec, L);
    var multi = D.series.length > 1, lw = multi ? Math.min(Math.floor(L.cols / 3), Math.max.apply(null, D.series.map(function (s) { return strW(s.name); }))) : 0;
    var g = new Grid(L.cols, 0);
    D.series.forEach(function (s, si) {
      var vals = s.values.filter(function (v) { return v != null && isFinite(v); });
      if (!vals.length) return;
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), last = vals[vals.length - 1], yi = s.yInfo || D.yInfo;
      var tail = '  ' + fmtVal(last, yi) + '  ' + fmtVal(lo, yi, true) + '–' + fmtVal(hi, yi, true);
      if (L.cols - lw - strW(tail) < 12) tail = ' ' + fmtVal(last, yi, true);
      var W = Math.max(4, L.cols - (multi ? lw + 1 : 0) - strW(tail)), y = g.addRow(), x = 0;
      if (multi) { g.text(0, y, padR(fitW(s.name, lw), lw), 'lb'); x = lw + 1; }
      var used = sparkInto(g, x, y, s.values, W, sCls(si), spec.zero === true);
      g.text(x + used, y, tail, 'lb');
    });
    return g.out();
  }
  // One vertical bar of width bw at x: up from the zero line (z8, in eighths
  // from the bottom, a whole cell) with an eighth-block top; down for negatives.
  function paintColumn(g, x, bw, H, v, sc, z8, cls) {
    var S = H * 8, top = clamp(Math.round((v - sc.lo) / (sc.hi - sc.lo) * S), 0, S);
    // a value that is not zero always shows at least an eighth
    if (v > 0 && top <= z8) top = Math.min(S, z8 + 1);
    else if (v < 0 && top >= z8) top = Math.max(0, z8 - 1);
    for (var r = 0; r < H; r++) {
      var cb = (H - 1 - r) * 8, ch = '';
      if (v >= 0) { if (cb >= z8 && top > cb) ch = top - cb >= 8 ? '█' : EIGHTHS_UP.charAt(top - cb); }
      else if (cb < z8 && top < cb + 8) { var e = cb + 8 - Math.max(top, cb); ch = e >= 6 ? '█' : e >= 3 ? '▀' : e >= 1 ? '▔' : ''; }
      if (ch) for (var w = 0; w < bw; w++) g.set(x + w, r, ch, cls);
    }
    return top;
  }
  // vertical bars (grouped when there are several series)
  function rBar(D, spec, L) {
    var H = L.height, goal = spec.goal, n = D.buckets.length, ns = D.series.length;
    if (D.kind === 'time' && n > plotCols(L.cols)) D = compress(D, plotCols(L.cols));
    n = D.buckets.length;
    var rg = seriesRange(D, true, goal), ax = yAxis(rg.lo, rg.hi, H, D.yInfo, 8, L.fixedH), sc = ax.sc;
    H = ax.H;
    var x0 = ax.lw + 2, P = Math.max(4, L.cols - x0);
    var slot = Math.max(1, Math.floor(P / Math.max(1, n)));
    if (ns > 1 && slot - (slot >= 3 ? 1 : 0) < ns) return rStacked(D, spec, L, true);
    var gap = slot >= 3 ? 1 : 0, bw = Math.max(1, Math.min(ns > 1 ? 3 : 6, Math.floor((slot - gap) / ns)));
    var g = new Grid(L.cols, H + 2), S = H * 8;
    var z8 = Math.round((0 - sc.lo) / (sc.hi - sc.lo) * S);
    z8 = Math.round(z8 / 8) * 8;
    var goalRow = goal != null && isFinite(goal) ? H - 1 - Math.floor(clamp(Math.round((goal - sc.lo) / (sc.hi - sc.lo) * S), 0, S - 1) / 8) : -1;
    if (goalRow >= 0) for (var c0 = 0; c0 < P; c0++) g.set(x0 + c0, goalRow, '┄', 'gl');
    var showVals = n * ns <= 16 && gap > 0;
    var labs = showVals ? D.series.map(function (sr) { return fmtAll(sr.values, D.yInfo, true); }) : null;
    // values over the bars: all of them or none (a few labels read as a highlight)
    // (a bar that reaches the top has no room for one; the axis reads it)
    if (labs && labs.some(function (ls, si) {
      return ls.some(function (l, i) {
        var v = D.series[si].values[i];
        return v != null && isFinite(v) && v > 0 && strW(l) > bw && Math.round((v - sc.lo) / (sc.hi - sc.lo) * S) <= (H - 1) * 8;
      });
    })) showVals = false;
    var used = Math.min(P, n * slot);
    for (var i = 0; i < n; i++) {
      for (var si = 0; si < ns; si++) {
        var v = D.series[si].values[i];
        if (v == null || !isFinite(v)) continue;
        var bx = x0 + i * slot + si * bw, top = paintColumn(g, bx, bw, H, v, sc, z8, sCls(si));
        if (showVals && v >= 0 && top > 0) {
          // the value just above the bar, when it fits in the bar's slot
          var lab = labs[si][i], labRow = H - 1 - Math.floor((top - 1) / 8) - 1;
          if (strW(lab) <= bw && labRow >= 0) g.text(bx + Math.floor((bw - strW(lab)) / 2), labRow, lab, 'lb');
        }
      }
    }
    drawYAxis(g, ax, H, 0);
    var posOf = function (k) { return k * slot; };
    var labs = D.kind === 'time' ? timeLabels(D, n, used, posOf) : D.kind === 'seq' ? seqLabels(n, used, posOf) : catLabels(D, n, posOf, slot);
    if (D.kind === 'cat' && slot < 3) labs = labs.filter(function (l, k) { return k % Math.ceil(3 / slot) === 0; });
    drawXAxis(g, x0, H, P, labs);
    legend(g, D, null, goal != null && isFinite(goal) ? goal : null, D.yInfo);
    return g.out();
  }
  // Merge adjacent buckets so they fit in P columns (bars).
  function compress(D, P) {
    var n = D.buckets.length, k = Math.ceil(n / P), C = {}, i;
    for (var key in D) if (own(D, key)) C[key] = D[key];
    C.buckets = []; C.labels = [];
    for (i = 0; i < n; i += k) { C.buckets.push(D.buckets[i]); C.labels.push(D.labels[i]); }
    var add = ADDITIVE[D.agg] && D.agg !== 'cum';
    C.series = D.series.map(function (s) {
      var vals = [];
      for (var j = 0; j < n; j += k) {
        var sum = 0, c = 0, last = null;
        for (var q = j; q < Math.min(n, j + k); q++) if (s.values[q] != null) { sum += s.values[q]; c++; last = s.values[q]; }
        vals.push(!c ? null : D.agg === 'cum' || D.agg === 'last' ? last : add ? sum : sum / c);
      }
      var o = {}; for (var kk in s) o[kk] = s[kk];
      o.values = vals;
      return o;
    });
    C.notes = D.notes.concat([{ t: 'info', m: k + ' ' + D.per + 's per bar' }]);
    return C;
  }
  function itemsOf(D) {
    // rows for horizontal charts: [{ label, vals[] }]
    var out = [];
    for (var i = 0; i < D.buckets.length; i++) {
      var vals = D.series.map(function (s) { return s.values[i]; });
      if (D.kind === 'time' && vals.every(function (v) { return v == null; })) continue;
      out.push({ label: D.labels[i], vals: vals });
    }
    if (D.kind === 'time' && out.length > 40) out = out.slice(out.length - 40);
    return out;
  }
  function rHbar(D, spec, L) {
    var items = itemsOf(D), ns = D.series.length, goal = spec.goal;
    if (!items.length) return { lines: [], marks: [] };
    var lo = 0, hi = 0;
    items.forEach(function (it) { it.vals.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    if (goal != null && isFinite(goal)) hi = Math.max(hi, goal);
    if (hi === lo) hi = lo + 1;
    var lw = Math.min(Math.max(3, Math.floor(L.cols * 0.32)), Math.max.apply(null, items.map(function (it) { return strW(it.label); })));
    var raw = [];
    items.forEach(function (it) { it.vals.forEach(function (v) { raw.push(v); }); });
    var vals = fmtAll(raw, D.yInfo), vi = 0;
    var vw = Math.max.apply(null, vals.map(strW)), W = Math.max(4, L.cols - lw - 2 - vw - 1);
    // with negatives the zero line sits inside the track: [left | right]
    var neg = lo < 0, WL = neg ? Math.max(1, Math.round(-lo / (hi - lo) * (W - 1))) : 0, WR = neg ? W - 1 - WL : W;
    var scale = Math.max(neg ? -lo / WL : 0, hi / Math.max(1, WR)) || 1;
    var g = new Grid(L.cols, 0), x0 = lw + 2, zx = x0 + WL;   // zx: the first cell right of zero
    var gc = goal != null && isFinite(goal) && goal >= 0 ? Math.min(W - 1, (neg ? WL + 1 : 0) + Math.round(goal / scale) - 1) : -1;
    items.forEach(function (it) {
      it.vals.forEach(function (v, si) {
        var y = g.addRow();
        if (si === 0) g.text(0, y, padR(fitW(it.label, lw), lw), 'lb');
        g.set(lw + 1, y, '│', 'ax');
        if (neg) g.set(zx, y, '│', 'ax');
        var cls = sCls(si), glyph = ns > 1 ? SHADES[si % SHADES.length] : '█';
        if (v != null && isFinite(v) && v !== 0) {
          var e = Math.round(Math.abs(v) / scale * 8), full = Math.floor(e / 8), part = e % 8;
          if (v > 0) {
            var bx = neg ? zx + 1 : x0;
            for (var k = 0; k < full; k++) g.set(bx + k, y, glyph, cls);
            if (part && glyph === '█') g.set(bx + full, y, EIGHTHS_RIGHT.charAt(part), cls);
            else if (part >= 4) g.set(bx + full, y, glyph, cls);
          } else {
            var cells = Math.max(1, Math.round(e / 8));
            for (var k2 = 0; k2 < cells; k2++) g.set(zx - 1 - k2, y, glyph, cls);
          }
        }
        if (gc >= 0 && g.get(x0 + gc, y) === ' ') g.set(x0 + gc, y, '┊', 'gl');
        var lab = vals[vi++];
        g.text(x0 + W + 1 + vw - strW(lab), y, lab, 'lb');
      });
    });
    legend(g, D, ns > 1 ? SHADES : null, goal != null && isFinite(goal) ? goal : null, D.yInfo);
    return g.out();
  }
  function rStacked(D, spec, L, vertical) {
    var ns = D.series.length;
    if (vertical || (D.kind === 'time' && D.buckets.length > 12)) {
      var H = L.height, n0 = D.buckets.length;
      if (n0 > plotCols(L.cols)) D = compress(D, plotCols(L.cols));
      var n = D.buckets.length, tots = [];
      for (var i = 0; i < n; i++) { var t = 0; D.series.forEach(function (s) { var v = s.values[i]; if (v > 0) t += v; }); tots.push(t); }
      var hi = Math.max.apply(null, tots.concat([spec.goal || 0, 0])) || 1;
      var ax = yAxis(0, hi, H, D.yInfo, 1, L.fixedH), sc = ax.sc, x0 = ax.lw + 2, P = Math.max(4, L.cols - x0);
      H = ax.H;
      var slot = Math.max(1, Math.floor(P / Math.max(1, n))), gap = slot >= 3 ? 1 : 0, bw = Math.max(1, Math.min(5, slot - gap));
      var g = new Grid(L.cols, H + 2);
      for (i = 0; i < n; i++) {
        var segs = [], acc = 0;
        D.series.forEach(function (s, si) { var v = s.values[i]; if (v > 0) { segs.push({ a: acc, b: acc + v, si: si }); acc += v; } });
        for (var r = 0; r < H; r++) {
          var lo = (H - 1 - r) / H * sc.hi, hiC = (H - r) / H * sc.hi, best = -1, bc = 0, cov = 0;
          segs.forEach(function (sg) { var o = Math.max(0, Math.min(sg.b, hiC) - Math.max(sg.a, lo)); cov += o; if (o > bc) { bc = o; best = sg.si; } });
          if (best >= 0 && cov >= (hiC - lo) * 0.5) for (var w = 0; w < bw; w++) g.set(x0 + i * slot + w, r, SHADES[best % SHADES.length], sCls(best));
        }
      }
      drawYAxis(g, ax, H, 0);
      var posOf = function (k) { return k * slot; }, used = Math.min(P, n * slot);
      drawXAxis(g, x0, H, P, D.kind === 'time' ? timeLabels(D, n, used, posOf) : D.kind === 'seq' ? seqLabels(n, used, posOf) : catLabels(D, n, posOf, slot));
      legend(g, D, SHADES, null, D.yInfo);
      return g.out();
    }
    var items = itemsOf(D);
    if (!items.length) return { lines: [], marks: [] };
    var totals = items.map(function (it) { return it.vals.reduce(function (a, v) { return a + (v > 0 ? v : 0); }, 0); });
    var max = Math.max.apply(null, totals) || 1;
    var lw2 = Math.min(Math.max(3, Math.floor(L.cols * 0.3)), Math.max.apply(null, items.map(function (it) { return strW(it.label); })));
    var tl = fmtAll(totals, D.yInfo), vw = Math.max.apply(null, tl.map(strW));
    var W = Math.max(4, L.cols - lw2 - 2 - vw - 1), g2 = new Grid(L.cols, 0);
    items.forEach(function (it, k) {
      var y = g2.addRow();
      g2.text(0, y, padR(fitW(it.label, lw2), lw2), 'lb');
      g2.set(lw2 + 1, y, '│', 'ax');
      // largest-remainder split of the row's cells across the series
      var cellsTot = Math.round(totals[k] / max * W), parts = [], used = 0;
      it.vals.forEach(function (v, si) { var e = v > 0 ? v / (totals[k] || 1) * cellsTot : 0; parts.push({ si: si, n: Math.floor(e), r: e - Math.floor(e) }); used += Math.floor(e); });
      parts.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (p) { if (used < cellsTot) { p.n++; used++; } });
      var x = lw2 + 2;
      parts.forEach(function (p) { for (var q = 0; q < p.n; q++) g2.set(x++, y, SHADES[p.si % SHADES.length], sCls(p.si)); });
      g2.text(lw2 + 2 + W + 1 + vw - strW(tl[k]), y, tl[k], 'lb');
    });
    legend(g2, D, SHADES, null, D.yInfo);
    return g2.out();
  }
  function rHistogram(D, spec, L) {
    var vals = D.raw.map(function (r) { return r.v; });
    if (!vals.length) return { lines: [], marks: [] };
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), k = spec.bins || clamp(Math.ceil(Math.log2(vals.length) + 1), 4, 12);
    var step = niceNum((hi - lo) / k || 1, true), start = Math.floor(lo / step) * step, nb = Math.max(1, Math.ceil((hi - start) / step + 1e-9));
    if (start + nb * step <= hi) nb++;
    nb = Math.min(nb, 60);
    var counts = fill(nb, 0);
    vals.forEach(function (v) { counts[clamp(Math.floor((v - start) / step + 1e-9), 0, nb - 1)]++; });
    var yi = D.yInfo, labels = counts.map(function (_, i) { return fmtVal(start + i * step, yi, true) + '–' + fmtVal(start + (i + 1) * step, yi, true); });
    var H = { kind: 'cat', buckets: labels, labels: labels, series: [{ name: 'count', values: counts }], yInfo: { type: 'count' }, notes: D.notes };
    return rHbar(H, {}, L);
  }
  function rHeatmap(D, spec, L) {
    if (D.kind !== 'time') return { lines: [], marks: [] };
    var byDay = {}, lastData = -Infinity, firstData = Infinity;
    D.buckets.forEach(function (b, i) {
      var t = null;
      D.series.forEach(function (s) { var v = s.values[i]; if (v != null) t = (t || 0) + v; });
      if (t != null) { byDay[b] = t; lastData = Math.max(lastData, b); firstData = Math.min(firstData, b); }
    });
    var ws = D.ws, today = D.today, hasA = D.range && isFinite(D.range.a);
    var end = D.range && isFinite(D.range.b) ? Math.min(D.range.b, Math.max(today, lastData)) : (lastData >= today - 60 ? today : lastData);
    if (!isFinite(end)) end = today;
    var labW = 4, room = Math.max(4, L.cols - labW);
    var start = hasA ? D.range.a : isFinite(firstData) ? firstData : end;
    var want = Math.floor((bucketOf(end, 'week', ws) - bucketOf(start, 'week', ws)) / 7) + 1;
    var weeks = hasA ? Math.max(1, want) : Math.max(want, Math.min(8, Math.floor(room / 2)));
    var cw = weeks <= Math.floor(room / 2) ? 2 : 1;
    weeks = Math.min(weeks, Math.floor(room / cw));
    var w0 = bucketOf(end, 'week', ws) - (weeks - 1) * 7, first = hasA ? Math.max(D.range.a, w0) : w0;
    var pos = [];
    for (var d = first; d <= end; d++) if (byDay[d] > 0) pos.push(byDay[d]);
    pos.sort(function (a, b) { return a - b; });
    function q(p) { return pos.length ? pos[Math.min(pos.length - 1, Math.floor(p * (pos.length - 1)))] : 0; }
    var th = [q(0.25), q(0.5), q(0.75)];
    var hmW = labW + weeks * cw, g = new Grid(L.cols, 9);
    var names = ws === 1 ? ['Mon', '', 'Wed', '', 'Fri', '', ''] : ['', 'Mon', '', 'Wed', '', 'Fri', ''];
    names.forEach(function (nm, r) { if (nm) g.text(0, r + 1, nm, 'lb'); });
    var lastLab = -10;
    for (var c = 0; c < weeks; c++) {
      var wk = w0 + c * 7, x = labW + c * cw;
      for (var r = 0; r < 7; r++) {
        var day = wk + r;
        if (day < first || day > end) continue;
        var v = byDay[day], lvl = !(v > 0) ? 0 : v <= th[0] ? 1 : v <= th[1] ? 2 : v <= th[2] ? 3 : 4;
        var ch = lvl === 0 ? '·' : '░▒▓█'.charAt(lvl - 1);
        g.set(x, r + 1, ch, 'h' + lvl);
        if (cw === 2 && lvl) g.set(x + 1, r + 1, ch, 'h' + lvl);
      }
      // month label over the week that holds the 1st (or the first column)
      for (var dd = 0; dd < 7; dd++) {
        var a = ymd(wk + dd);
        if (a.d === 1 || (c === 0 && dd === 0 && a.d <= 7)) {
          var lab = MON_NAMES[a.m - 1] + (a.m === 1 ? ' ’' + String(a.y).slice(2) : '');
          if (x >= lastLab + 1 && x + strW(lab) <= Math.min(L.cols, hmW + 2)) { g.text(x, 0, lab, 'lb'); lastLab = x + strW(lab); }
          break;
        }
      }
    }
    var y = 8, daysWith = 0, best = 0;
    for (var e = first; e <= end; e++) if (byDay[e] > 0) { daysWith++; best = Math.max(best, byDay[e]); }
    var legendText = daysWith + ' day' + (daysWith === 1 ? '' : 's') + (best ? ' · best ' + fmtVal(best, D.yInfo, true) : '');
    var x3 = g.text(0, y, fitW(legendText, Math.max(0, L.cols - 13)), 'lb');
    var lx = Math.max(x3 + 2, hmW - 15);
    if (lx + 15 <= L.cols) {
      lx = g.text(lx, y, 'less ', 'lb');
      ['·', '░', '▒', '▓', '█'].forEach(function (ch, i) { lx = g.text(lx, y, ch, 'h' + i); });
      g.text(lx, y, ' more', 'lb');
    }
    return g.out();
  }
  function rScatter(D, spec, L) {
    var H = L.height, pts = D.points;
    if (!pts.length) return { lines: [], marks: [] };
    var xlo = Infinity, xhi = -Infinity, ylo = Infinity, yhi = -Infinity;
    pts.forEach(function (p) { xlo = Math.min(xlo, p.x); xhi = Math.max(xhi, p.x); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y); });
    if (spec.zero === true) { ylo = Math.min(0, ylo); yhi = Math.max(0, yhi); }
    var ax = yAxis(ylo, yhi, H, D.yInfo, 4, L.fixedH), sc = ax.sc;
    H = ax.H;
    var x0 = ax.lw + 2, P = Math.max(4, L.cols - x0), WD = P * 2, HD = H * 4;
    var isDate = D.xInfo && DATE_T[D.xInfo.type], xs = isDate ? { lo: xlo, hi: xhi === xlo ? xlo + 1 : xhi } : niceScale(xlo, xhi, Math.max(2, Math.floor(P / 10)), D.xInfo);
    var bits = new Uint8Array(P * H), who = new Int8Array(P * H).fill(-1);
    pts.forEach(function (p) {
      var x = Math.round((p.x - xs.lo) / (xs.hi - xs.lo) * (WD - 1)), y = Math.round((sc.hi - p.y) / (sc.hi - sc.lo) * (HD - 1));
      if (x < 0 || x >= WD || y < 0 || y >= HD) return;
      var c = (y >> 2) * P + (x >> 1);
      bits[c] |= BR[y & 3][x & 1];
      who[c] = p.s;
    });
    var g = new Grid(L.cols, H + 2);
    for (var r = 0; r < H; r++) for (var c = 0; c < P; c++) { var b = bits[r * P + c]; if (b) g.set(x0 + c, r, String.fromCharCode(0x2800 + b), sCls(who[r * P + c])); }
    drawYAxis(g, ax, H, 0);
    var labs = [];
    if (isDate) {
      var lt = fmtDay(xlo), rt = fmtDay(xhi);
      labs.push({ pos: 0, text: lt });
      if (P - strW(rt) > strW(lt) + 1) labs.push({ pos: P - strW(rt), text: rt, tick: P - 1 });
    } else {
      var last = -10;
      for (var v = xs.lo, k = 0; v <= xs.hi + xs.step * 1e-6 && k < 40; v = xs.lo + xs.step * ++k) {
        var t = tickLabel(v, xs, D.xInfo), p = Math.round((v - xs.lo) / (xs.hi - xs.lo) * (P - 1)), lp = Math.min(p, P - strW(t));
        if (lp > last + 1) { labs.push({ pos: lp, text: t, tick: p }); last = lp + strW(t); }
      }
    }
    drawXAxis(g, x0, H, P, labs);
    legend(g, D, null, null, D.yInfo);
    return g.out();
  }
  function rProgress(D, spec, L) {
    var goal = spec.goal, g = new Grid(L.cols, 0);
    // yes/no values (a checklist): one bar, and the goal is every item done
    var overall = false;
    if ((goal == null || !isFinite(goal)) && D.yInfo && D.yInfo.type === 'bool' && D.series.length === 1 && D.totalAcc && D.totalAcc.n) { goal = D.totalAcc.n; overall = true; }
    if (goal == null || !isFinite(goal) || goal === 0) {
      var y0 = g.addRow();
      g.text(0, y0, fitW('Total ' + fmtVal(D.total, D.yInfo) + ' — add “goal: …” to see progress', L.cols), 'lb');
      return g.out();
    }
    var rows = overall ? [{ name: '', v: D.total, cls: 's0' }] : D.kind === 'cat' ? itemsOf(D).map(function (it) { var t = null; it.vals.forEach(function (v) { if (v != null) t = (t || 0) + v; }); return { name: it.label, v: t, cls: 's0' }; })
      : D.series.length > 1 ? D.series.map(function (s, i) { return { name: s.name, v: s.total, cls: sCls(i) }; }) : [{ name: '', v: D.total, cls: 's0' }];
    var lw = Math.min(Math.floor(L.cols / 3), Math.max.apply(null, rows.map(function (r) { return strW(r.name); })));
    var labs = fmtAll(rows.map(function (r) { return r.v == null ? 0 : r.v; }).concat([goal]), D.yInfo, true), gl = labs.pop();
    var pcts = rows.map(function (r) { return Math.round((r.v || 0) / goal * 100) + '%'; });
    var pw = Math.max.apply(null, pcts.map(strW)), vw = Math.max.apply(null, labs.map(strW));
    rows.forEach(function (row, i) {
      var y = g.addRow(), v = row.v == null ? 0 : row.v, f = clamp(v / goal, 0, 1), done = v >= goal;
      var tail = ' ' + padL(pcts[i], pw) + '  ' + padL(labs[i], vw) + ' / ' + gl + (done ? ' ✓' : '  ');
      var x = 0;
      if (lw) { g.text(0, y, padR(fitW(row.name, lw), lw), 'lb'); x = lw + 1; }
      var W = Math.max(6, L.cols - x - strW(tail)), e = Math.round(f * W * 8), full = Math.floor(e / 8), part = e % 8;
      for (var k = 0; k < W; k++) g.set(x + k, y, k < full ? '█' : k === full && part ? EIGHTHS_RIGHT.charAt(part) : '░', k < full || (k === full && part) ? row.cls : 'ax');
      g.text(x + W, y, tail, done ? 'ok' : 'lb');
    });
    return g.out();
  }
  function rStats(D, spec, L) {
    var yi = D.yInfo, ser = D.series.length > 1 ? D.series : [{ name: '', all: D.totalAcc || new Acc(), total: D.total, values: D.series[0] ? D.series[0].values : [] }];
    function when(x) { return x == null || !isNum(x) || !D.fx || !DATE_T[D.fx.type] ? '' : fmtDay(x); }
    var rowsDef = [
      ['entries', function (s) { return String(s.all.n); }],
      ['total', function (s) { return fmtVal(s.all.nv ? s.all.sum : null, s.yInfo || yi); }],
      ['average', function (s) { return fmtVal(s.all.nv ? s.all.sum / s.all.nv : null, s.yInfo || yi); }],
      ['median', function (s) { return fmtVal(median(s.all.vals), s.yInfo || yi); }],
      ['lowest', function (s) { return s.all.nv ? fmtVal(s.all.min, s.yInfo || yi) + (when(s.all.minX) ? ' · ' + when(s.all.minX) : '') : '–'; }],
      ['highest', function (s) { return s.all.nv ? fmtVal(s.all.max, s.yInfo || yi) + (when(s.all.maxX) ? ' · ' + when(s.all.maxX) : '') : '–'; }],
      ['latest', function (s) { return s.all.nv ? fmtVal(s.all.last, s.yInfo || yi) + (when(s.all.lastX) ? ' · ' + when(s.all.lastX) : '') : '–'; }],
      ['change', function (s) {
        if (s.all.nv < 2) return '–';
        var d = s.all.last - s.all.first, pc = s.all.first ? d / Math.abs(s.all.first) * 100 : null;
        return (d > 0 ? '+' : d < 0 ? '' : '±') + fmtVal(d, s.yInfo || yi) + (pc != null && isFinite(pc) ? ' (' + (pc > 0 ? '+' : '') + fmtNum(pc, false, Math.abs(pc) < 10 ? 1 : 0) + '%)' : '');
      }]
    ];
    if (spec.goal != null && isFinite(spec.goal)) rowsDef.push(['goal', function (s) { var t = s.total; return fmtVal(spec.goal, yi) + (t != null ? ' · ' + Math.round(t / spec.goal * 100) + '%' : ''); }]);
    var lw = 8, g = new Grid(L.cols, 0), colW = Math.max(10, Math.floor((L.cols - lw - 1) / ser.length));
    var showN = Math.max(1, Math.min(ser.length, Math.floor((L.cols - lw - 1) / 10)));
    if (ser.length > 1) {
      var yh = g.addRow();
      ser.slice(0, showN).forEach(function (s, i) { g.text(lw + 1 + i * colW, yh, fitW(s.name, colW - 1), sCls(i)); });
    }
    rowsDef.forEach(function (rd) {
      var y = g.addRow();
      g.text(0, y, rd[0], 'lb');
      ser.slice(0, showN).forEach(function (s, i) { g.text(lw + 1 + i * colW, y, fitW(rd[1](s), colW - 1), ''); });
    });
    var y2 = g.addRow();
    g.text(0, y2, 'trend', 'lb');
    ser.slice(0, showN).forEach(function (s, i) {
      var vals = (s.values || []).filter(function (v) { return v != null; });
      if (vals.length > 1) sparkInto(g, lw + 1 + i * colW, y2, vals, Math.min(colW - 1, 24), sCls(i), false);
      else g.text(lw + 1 + i * colW, y2, '–', '');
    });
    return g.out();
  }
  function rTable(D, spec, L) {
    var items = itemsOf(D), ns = D.series.length;
    if (!items.length) return { lines: [], marks: [] };
    var head = [D.kind === 'time' ? (D.per === 'day' || D.per === 'none' ? 'date' : D.per) : D.fx ? D.fx.name : '#'];
    D.series.forEach(function (s) { head.push(s.name); });
    if (ns > 1 && ADDITIVE[D.agg]) head.push('total');
    // a table is read for exact figures: money keeps its cents in every row
    // of a column when any row has them
    var tot = items.map(function (it) { var t = 0; it.vals.forEach(function (v) { if (v != null) t += v; }); return t; });
    function col(vals, yi) {
      if (!yi || yi.type !== 'money') return vals.map(function (v) { return fmtVal(v, yi); });
      var frac = vals.some(function (v) { return v != null && isFinite(v) && Math.round(Math.abs(v) * 100) % 100; });
      return vals.map(function (v) { return fmtVal(v, yi, false, frac ? 2 : 0); });
    }
    var cols = D.series.map(function (sr, si) { return col(items.map(function (it) { return it.vals[si]; }), sr.yInfo || D.yInfo); });
    var totCol = ns > 1 && ADDITIVE[D.agg] ? col(tot, D.yInfo) : null;
    var rows = items.map(function (it, i) {
      var r = [it.label];
      cols.forEach(function (c) { r.push(c[i]); });
      if (totCol) r.push(totCol[i]);
      return r;
    });
    var widths = head.map(function (h, c) { return Math.max(strW(h), Math.max.apply(null, rows.map(function (r) { return strW(r[c]); }))); });
    while (widths.reduce(function (a, b) { return a + b + 2; }, 0) > L.cols && widths[0] > 6) widths[0]--;
    var g = new Grid(L.cols, 0), y = g.addRow(), x = 0;
    head.forEach(function (h, c) { var t = fitW(h, widths[c]); x = g.text(c ? x + widths[c] - strW(t) : x, y, t, c && c <= ns ? sCls(c - 1) : 'lb') + 2; if (!c) x = widths[0] + 2; });
    var yr = g.addRow();
    var tw = Math.min(L.cols, widths.reduce(function (a, b) { return a + b + 2; }, 0) - 2);
    for (var k = 0; k < tw; k++) g.set(k, yr, '─', 'ax');
    rows.forEach(function (r) {
      var yy = g.addRow(), xx = 0;
      r.forEach(function (cell, c) {
        var t = fitW(cell, widths[c]);
        if (!c) { g.text(0, yy, t, 'lb'); xx = widths[0] + 2; }
        else { g.text(xx + widths[c] - strW(t), yy, t, ''); xx += widths[c] + 2; }
      });
    });
    return g.out();
  }
  var RENDER = { line: rLine, bar: rBar, hbar: rHbar, stacked: function (D, s, L) { return rStacked(D, s, L, false); }, spark: rSpark, histogram: rHistogram,
    heatmap: rHeatmap, scatter: rScatter, progress: rProgress, stats: rStats, table: rTable };
  var DEF_H = { line: 8, bar: 8, scatter: 8, stacked: 8 };

  function render(D, spec, o) {
    var type = TYPES.indexOf(spec.type) >= 0 ? spec.type : 'line';
    var cols = clamp(o && o.cols ? o.cols : 60, 16, 240), H = spec.height || DEF_H[type] || 8;
    var L = { cols: cols, height: H, fixedH: !!spec.height };
    if (D.empty) return { lines: [], marks: [], empty: true };
    var kind = D.kind;
    if (type === 'line' && kind === 'cat') type = 'bar';
    if ((type === 'line' || type === 'bar' || type === 'spark') && kind === 'xy') type = 'scatter';
    if (type === 'heatmap' && kind !== 'time') return { lines: [], marks: [], empty: true };
    var out = RENDER[type](D, spec, L);
    out.type = type;
    return out;
  }

  // =========================================================================
  // run: spec text + sources → rendered chart (with caches)
  // =========================================================================
  function globRe(g) { return new RegExp('^' + g.split('*').map(escRe).join('.*') + '$', 'i'); }
  // spec sources → concrete note names (o.thisName for "this", o.rooms for globs)
  function resolveSources(spec, o) {
    var list = spec.sources && spec.sources.length ? spec.sources : ['this'], out = [], seen = {};
    list.forEach(function (n) {
      if (isThis(n)) { var t = o.thisName || 'this'; if (!seen[t]) { seen[t] = 1; out.push({ name: t, isThis: true }); } return; }
      if (n.indexOf('*') >= 0) {
        var re = globRe(n);
        (o.rooms || []).forEach(function (r) { if (re.test(r) && !seen[r]) { seen[r] = 1; out.push({ name: r, isThis: r === o.thisName }); } });
        return;
      }
      if (!seen[n]) {
        var real = n;
        (o.rooms || []).some(function (r) { if (r.toLowerCase() === n.toLowerCase()) { real = r; return true; } return false; });
        if (!seen[real]) { seen[real] = 1; out.push({ name: real, isThis: real === o.thisName }); }
      }
    });
    return out.slice(0, 400);
  }
  var exCache = new Map();
  function extractCached(name, text, rules, o) {
    var key = name + '\u0001' + rules.map(function (r) { return r.kind + ':' + r.src; }).join('\u0002') + '\u0001' + (o.section || '') + '\u0001' + (o.order || '') + '\u0001' + o.today;
    var c = exCache.get(key);
    if (c && c.text === text) return c.ex;
    var ex = extract(text, rules, { name: name, today: o.today, order: o.order, section: o.section });
    exCache.set(key, { text: text, ex: ex });
    if (exCache.size > 60) exCache.delete(exCache.keys().next().value);
    return ex;
  }
  function mergeEx(list) {
    if (list.length === 1) return list[0];
    var out = { rows: [], fields: [], byName: {}, stats: [], lines: 0, scanned: 0, unmatched: 0, unmatchedLines: [], matchedLines: 0, kinds: {}, kvKeys: 0 };
    list.forEach(function (ex) {
      ex.fields.forEach(function (f) { if (!own(out.byName, norm(f.name))) { out.byName[norm(f.name)] = f; out.fields.push(f); } });
      Array.prototype.push.apply(out.rows, ex.rows);
      out.lines += ex.lines; out.scanned += ex.scanned; out.unmatched += ex.unmatched; out.matchedLines += ex.matchedLines;
      for (var k in ex.kinds) out.kinds[k] = 1;
      out.kvKeys = Math.max(out.kvKeys, ex.kvKeys || 0);
      if (ex.kvTypes) { out.kvTypes = out.kvTypes || {}; for (var kt in ex.kvTypes) if (!own(out.kvTypes, kt)) out.kvTypes[kt] = ex.kvTypes[kt]; }
      ex.stats.forEach(function (s, i) { if (!out.stats[i]) out.stats[i] = { kind: s.kind, src: s.src, matched: 0, error: s.error }; out.stats[i].matched += s.matched; });
    });
    return out;
  }
  // specText: the block body; get(name) → text (string), undefined (loading) or null (missing).
  // o: { cols, now|today, thisName, rooms } → { status, title, lines, marks, text, meta, spec, data }
  // the widest a chart grows on its own (wider reads worse); "width:" overrides
  var AUTO_MAX = { line: 120, bar: 120, scatter: 120, heatmap: 120, stacked: 100, histogram: 80, hbar: 80, progress: 72, spark: 80, stats: 72, table: 72 };
  function run(specText, get, o) {
    o = o || {};
    var spec = typeof specText === 'string' ? specFor(specText) : specText;
    var today = isNum(o.today) ? o.today : todayOf(o.now);
    var cols = clamp(spec.width || Math.min(o.cols || 60, o.maxAuto === false ? 240 : AUTO_MAX[spec.type || 'line'] || 120), 16, 240);
    var res = { status: 'ok', title: spec.title, lines: [], marks: [], text: '', spec: spec, meta: { rows: 0, unmatched: 0, sources: [], missing: [], pending: [], notes: [] }, cols: cols };
    if (!spec.rules.length) { res.status = 'empty'; res.message = 'Add a rule, e.g. “rule: <date>: <number>”'; return res; }
    var errs = [];
    spec.rules.forEach(function (r) { var cr = ruleFor(r); if (cr.error) errs.push(cr.error); });
    if (errs.length === spec.rules.length) { res.status = 'error'; res.message = errs[0]; return res; }
    var srcs = resolveSources(spec, o), exs = [];
    if (!srcs.length) { res.status = 'error'; res.message = 'No note matches “' + spec.sources.join(', ') + '”'; return res; }
    srcs.forEach(function (s) {
      var t = get(s.name, s.isThis);
      if (t === undefined) { res.meta.pending.push(s.name); return; }
      if (t === null) { res.meta.missing.push(s.name); return; }
      res.meta.sources.push(s.name);
      exs.push(extractCached(s.name, t, spec.rules, { today: today, order: spec.dates || 'auto', section: spec.section }));
    });
    if (!exs.length) {
      res.status = res.meta.pending.length ? 'loading' : 'error';
      res.message = res.meta.pending.length ? 'Loading ' + res.meta.pending.join(', ') + '…' : 'No note named “' + res.meta.missing.join('”, “') + '”';
      return res;
    }
    var ex = mergeEx(exs);
    var D = transform(ex, spec, { today: today, cols: cols, order: spec.dates || 'auto' });
    var out = render(D, spec, { cols: cols });
    res.data = D; res.ex = ex;
    res.meta.rows = ex.rows.length; res.meta.unmatched = ex.unmatched; res.meta.per = D.per; res.meta.agg = D.agg; res.meta.kind = D.kind;
    res.meta.notes = D.notes.concat(errs.map(function (e) { return { t: 'error', m: e }; })).concat(spec.errors.map(function (e) { return { t: 'warn', m: e }; }));
    if (out.empty || !out.lines.length) {
      res.status = 'nodata';
      var err = D.notes.filter(function (n) { return n.t === 'error'; })[0];
      res.message = err ? err.m : ex.rows.length ? 'No rows in range' : 'No lines match the rule yet';
      return res;
    }
    res.lines = out.lines; res.marks = out.marks; res.type = out.type;
    res.text = out.lines.join('\n');
    return res;
  }
  // The plain text a chart bakes to (title line + chart).
  function bakeText(res) {
    var t = res.title ? res.title + '\n' : '';
    return t + (res.lines || []).join('\n');
  }
  function summary(res, o) {
    var m = res.meta || {}, bits = [];
    o = o || {};
    if (res.status === 'ok' || res.status === 'nodata') {
      bits.push(m.rows + ' row' + (m.rows === 1 ? '' : 's'));
      if (m.per && m.kind === 'time') bits.push('per ' + m.per);
      if (m.agg) bits.push(m.agg === 'cum' ? 'running total' : m.agg === 'rate' ? '% done' : m.agg);
      if (m.unmatched && o.unmatched !== false) bits.push(m.unmatched + ' unmatched');
    }
    return bits.join(' · ');
  }

  // HTML for a rendered chart: one span per run of the same class and glyph
  // family (b braille, k blocks, x box drawing), so a view can even out a
  // fallback font's widths with letter-spacing per family. pfx: class prefix.
  // glyph families, so the view can even out fallback-font widths: braille,
  // box lines, blocks; full blocks (f) and eighth blocks (e) get their own, so
  // a fill or a hairline shadow can close the seams some fonts leave
  function famOf(n) { return n === 0x2588 ? 'f' : (n >= 0x2581 && n <= 0x258f) ? 'e' : n >= 0x2800 && n <= 0x28ff ? 'b' : n >= 0x2580 && n <= 0x259f ? 'k' : n >= 0x2500 && n <= 0x257f ? 'x' : ''; }
  function escH(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function toHTML(lines, marks, pfx) {
    pfx = pfx || 'nc-';
    var byRow = [];
    (marks || []).forEach(function (m) { (byRow[m[0]] || (byRow[m[0]] = [])).push(m); });
    return (lines || []).map(function (line, r) {
      var cls = [], i, out = '', cur = null, buf = '';
      (byRow[r] || []).forEach(function (m) { for (var j = m[1]; j < m[2] && j < line.length; j++) cls[j] = m[3]; });
      function flush() {
        if (!buf) return;
        var c = cur.split('|'), names = [];
        if (c[0]) names.push(pfx + c[0]);
        if (c[1]) names.push(pfx + 'f' + c[1]);
        out += names.length ? '<span class="' + names.join(' ') + '">' + escH(buf) + '</span>' : escH(buf);
        buf = '';
      }
      for (i = 0; i < line.length; i++) {
        var ch = line.charAt(i), key = (cls[i] || '') + '|' + (ch === ' ' ? '' : famOf(line.charCodeAt(i)));
        if (key !== cur) { flush(); cur = key; }
        buf += ch;
      }
      flush();
      return out;
    }).join('\n');
  }

  // =========================================================================
  // starter templates (sample data is generated around today)
  // =========================================================================
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); s ^= s >>> 16; return (s >>> 0) / 4294967296; }; }
  var TEMPLATES = [
    { id: 'weight', name: 'Weight log', icon: '⚖', blurb: '2026-12-08: 71.4 kg — weekly average with a goal line',
      spec: { title: 'Weight', rules: [{ kind: 'pattern', src: '<date>: <number:kg>' }], per: 'week', agg: 'avg', range: 'last 6 months', type: 'line', goal: 70 },
      sample: function (T) { var r = rng(7), L = ['## Weigh-ins']; for (var d = 120; d >= 0; d -= 1 + Math.floor(r() * 2)) L.push(isoOf(T - d) + ': ' + (76 - (120 - d) * 0.045 + (r() - 0.5) * 1.2).toFixed(1) + ' kg'); return L.join('\n'); } },
    { id: 'words', name: 'Daily word counts', icon: '✍', blurb: 'Dec 8 — 1,240 words — a bar per day, 1,000-word goal',
      spec: { title: 'Words written', rules: [{ kind: 'pattern', src: '<date> - <number:words> words' }], per: 'day', agg: 'sum', range: 'last 30 days', type: 'bar', goal: 1000 },
      sample: function (T) { var r = rng(3), L = ['## Writing log']; for (var d = 34; d >= 0; d--) if (r() > 0.22) L.push(fmtDay(T - d) + ' - ' + group(String(Math.round(400 + r() * 1300))) + ' words'); return L.join('\n'); } },
    { id: 'spending', name: 'Spending by category', icon: '💳', blurb: '2026-12-08 groceries $54.20 — totals per category',
      spec: { title: 'Spending this month', rules: [{ kind: 'pattern', src: '<date> <word:category> <money:amount>' }], x: 'category', agg: 'sum', range: 'this month', type: 'hbar' },
      sample: function (T) {
        var r = rng(11), cats = [['groceries', 60], ['coffee', 5], ['rent', 0], ['transport', 18], ['dining', 35], ['books', 22]], L = ['## Spending'], m0 = bucketOf(T, 'month', 1);
        L.push(isoOf(m0) + ' rent $1,450.00');
        for (var d = m0; d <= T; d++) cats.forEach(function (c) { if (c[1] && r() < 0.35) L.push(isoOf(d) + ' ' + c[0] + ' $' + (c[1] * (0.4 + r())).toFixed(2)); });
        return L.join('\n');
      } },
    { id: 'mood', name: 'Mood 1–5', icon: '🙂', blurb: 'Dec 8 mood 4 — a 7-day moving average',
      spec: { title: 'Mood', rules: [{ kind: 'pattern', src: '<date> mood <number:mood>' }], per: 'day', agg: 'avg', range: 'last 60 days', smooth: 7, type: 'line', zero: false },
      sample: function (T) { var r = rng(5), L = ['## Journal']; for (var d = 64; d >= 0; d--) if (r() > 0.15) L.push(fmtDay(T - d) + ' mood ' + clamp(Math.round(3 + Math.sin(d / 9) * 1.2 + (r() - 0.5) * 1.6), 1, 5)); return L.join('\n'); } },
    { id: 'habits', name: 'Habit checks', icon: '✅', blurb: 'Checklists under date headings — a calendar heatmap',
      spec: { title: 'Habits done', rules: [{ kind: 'checklist', src: '' }], agg: 'sum', type: 'heatmap', range: 'last 26 weeks' },
      sample: function (T) {
        var r = rng(9), L = [], hab = ['Walk', 'Read 20 min', 'Stretch', 'No sugar'];
        for (var d = 182; d >= 0; d--) { if (r() < 0.12) continue; L.push('## ' + isoOf(T - d)); hab.forEach(function (h, i) { L.push('- [' + (r() < 0.75 - i * 0.12 ? 'x' : ' ') + '] ' + h); }); L.push(''); }
        return L.join('\n');
      } },
    { id: 'runs', name: 'Run distances', icon: '🏃', blurb: '- Dec 8 run 5.2 km in 28:40 — weekly totals vs a 20 km goal',
      spec: { title: 'Kilometers per week', rules: [{ kind: 'pattern', src: '<date> run <number:km> km' }], per: 'week', agg: 'sum', range: 'last 16 weeks', type: 'bar', goal: 20 },
      sample: function (T) { var r = rng(13), L = ['## Runs']; for (var d = 115; d >= 0; d--) if (r() < 0.42) { var km = 3 + r() * 9; L.push('- ' + fmtDay(T - d) + ' run ' + km.toFixed(1) + ' km in ' + Math.floor(km * 5.6) + ':' + p2(Math.floor(r() * 60))); } return L.join('\n'); } },
    { id: 'sleep', name: 'Sleep hours', icon: '🌙', blurb: 'sleep: 7h 20m under each day — key: value lines',
      spec: { title: 'Sleep', rules: [{ kind: 'kv', src: 'sleep' }], per: 'day', agg: 'avg', range: 'last 30 days', type: 'spark' },
      sample: function (T) { var r = rng(17), L = []; for (var d = 32; d >= 0; d--) { L.push('## ' + fmtDay(T - d)); L.push('sleep: ' + (5 + Math.floor(r() * 4)) + 'h ' + p2(Math.floor(r() * 60)) + 'm'); L.push('steps: ' + group(String(Math.round(3000 + r() * 9000)))); L.push(''); } return L.join('\n'); } }
  ];
  function templateSpec(id) {
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) {
      var s = blankSpec(), t = TEMPLATES[i].spec;
      for (var k in t) if (own(t, k)) s[k] = Array.isArray(t[k]) ? t[k].map(function (r) { return typeof r === 'object' ? { kind: r.kind, src: r.src } : r; }) : t[k];
      s.sources = ['this'];
      return s;
    }
    return null;
  }

  var NC = {
    version: 1,
    // dates
    dn: dn, ymd: ymd, dow: dow, isoOf: isoOf, todayOf: todayOf, addMonths: addMonths, bucketOf: bucketOf, nextBucket: nextBucket, bucketCount: bucketCount,
    fmtDay: fmtDay, fmtBucket: fmtBucket, parseDateParts: parseDateParts, resolveDate: resolveDate, findDate: findDate, parseRange: parseRange,
    // values
    parseNum: parseNum, parseDur: parseDur, parseTime: parseTime, parsePct: parsePct, sniff: sniff,
    // rules + extraction
    parsePlaceholder: parsePlaceholder, compilePattern: compilePattern, compileRegex: compileRegex, compileRule: compileRule, ruleFor: ruleFor,
    matchSpans: matchSpans, extract: extract, parseFilter: parseFilter, findField: findField,
    // spec
    parseSpec: parseSpec, serializeSpec: serializeSpec, blankSpec: blankSpec, specFor: specFor, parseList: parseList, isThis: isThis,
    TYPES: TYPES, KEY_ALIAS: KEY_ALIAS,
    // transform + render
    transform: transform, render: render, run: run, bakeText: bakeText, summary: summary, resolveSources: resolveSources, toHTML: toHTML,
    niceScale: niceScale, fmtNum: fmtNum, fmtVal: fmtVal, fmtDur: fmtDur, strW: strW, fitW: fitW, Grid: Grid, hash: hash, norm: norm,
    TEMPLATES: TEMPLATES, templateSpec: templateSpec,
    _clearCaches: function () { ruleCache.clear(); exCache.clear(); specCache.clear(); partsCache.clear(); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NC;
  if (typeof window !== 'undefined') window.__cadeNoteCharts = NC;
})(this);
