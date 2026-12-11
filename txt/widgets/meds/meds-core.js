/* Meds & Doses for Cade.txt — the core: the DOM-free model, sync and merge,
 * reminders and the time-zone watch. A medication schedule, one-tap dose
 * check-off, refill countdowns, charts and a printable history to show a
 * doctor. It is a personal log, not medical advice.
 *
 * MEDICATIONS carry a name, strength + unit, a form (tablet, capsule, liquid
 * in mL, drops, inhaler puffs, injection, patch, cream), an optional pill
 * color and shape for recognition, instructions, prescriber, pharmacy, Rx
 * number, start / end dates and notes. Supplements and over-the-counter
 * medicines are medications too (kind: rx | otc | sup).
 *
 * SCHEDULES (one per medication, versioned by the date a change starts, so
 * editing a schedule never rewrites history):
 *   daily  { ts: [{ m: minute of day, q: amount }] }           fixed times
 *   hours  { n: every N hours, m: first dose minute, a: day 1 } wall clock
 *   week   { days: [0..6], ts }                                specific weekdays
 *   ndays  { n, a, ts }                                         every N days from a
 *   cycle  { on, off, a, ts }                                   e.g. 21 on / 7 off
 *   taper  { a, steps: [{ d: days, ts }], hold }                dose changes by date range
 *   prn    { q, gap: min minutes apart, max: amount per 24 h }  as needed
 *
 * TIME. Days are 'YYYY-MM-DD' keys and day arithmetic runs on them through
 * UTC, so DST and travel never shift a day. Dose times are wall-clock minutes
 * in the schedule's zone: the device's own (floating — 8:00 is 8:00 wherever
 * you are) or a pinned IANA zone ("keep interval timing" while traveling).
 * A time skipped by a DST jump moves forward by the gap; a repeated one is
 * the first. "Every N hours" counts on that wall clock too, so 6/14/22 stays
 * 6/14/22 across DST (one interval that night is an hour shorter or longer).
 *
 * DOSES. A scheduled slot's id is `<med>.<YYMMDDhhmm>` (its day and wall time),
 * so the same slot is the same record on every device and in every zone.
 * A slot is upcoming, due (from `early` minutes before to `late` minutes
 * after), late, then missed once the next dose of that medication comes up
 * (or 12 h later); taken / skipped / snoozed come from its log record.
 * As-needed doses get their own ids. Adherence = taken ÷ (taken + skipped +
 * missed); doses still pending don't count yet.
 *
 * SUPPLY is derived, never a stored counter (so two devices logging doses
 * can't fight over it): the last "set count" event, plus refills since,
 * minus every dose taken since. The countdown walks the schedule forward
 * (so cycles and tapers count right); as-needed meds use the last 14 days.
 *
 * STORAGE. Cade.syncedBlob('meds') — encrypted with the sync key on the
 * server; the copy in this browser's storage is plain. Core is whole-blob
 * last-write-wins, so this module merges: medications per record (newest
 * edit wins, deletions leave tombstones), dose and supply records per id.
 * Old history is trimmed (two years, less if the blob nears its size cap).
 * Blob shape (v1):
 *   { v: 1, cfg: { early, late, tz, hide, nag, rem, u },
 *     meds: [ { id, name, kind, str, su, form, color, shape, dose, ins: [..], it,
 *               pr, ph, rx, start, end, notes, sv: [{ f, s }], rd, rl, rem, arch, c, u } ],
 *     gone: { <medId>: secs },
 *     log: { <id>: 'st|t|p|q|u|note' },   st: t taken · s skipped · z snoozed (t = until) · x cleared;
 *                                         t / p in base-36 minutes, u in base-36 seconds
 *     fills: { <id>: 'k|t|q|u|note' } }   k: r refill (adds q) · s set count (= q) · x deleted
 *
 * FILES.
 *   meds.js       the boot file, the only part loaded at app start: registers the
 *                 widget and loads this file only when it has work to do (see there);
 *   meds-core.js  this file: the Model (exported for meds.test.js), the synced blob,
 *                 reminders while the app is open and the time-zone watch. It keeps
 *                 the boot file's flag ('cade-meds-bg': { on, at, z }) current;
 *   meds-ui.js    the panel (+ meds.css), loaded on the first open.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5, HOUR = 36e5, MIN = 6e4;
    var KEEP_DAYS = 730, MIN_KEEP_DAYS = 90, BUDGET = 200 * 1024;
    var GONE_KEEP = 400 * 86400;
    var MAX_MEDS = 80, MAX_TIMES = 12, MAX_STEPS = 12, MAX_VERSIONS = 24, NOTE_MAX = 1000, REC_NOTE_MAX = 200;
    var hasOwn = Object.prototype.hasOwnProperty;
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var ID_RE = /^[a-z0-9]{2,12}$/;
    var REC_ID_RE = /^([a-z0-9]{2,12})\.([a-z0-9]{1,16})$/;
    var SLOT_RE = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/;

    var FORMS = {
      tab: { label: 'Tablet', one: 'tablet', many: 'tablets' },
      cap: { label: 'Capsule', one: 'capsule', many: 'capsules' },
      liq: { label: 'Liquid', one: 'mL', many: 'mL' },
      drop: { label: 'Drops', one: 'drop', many: 'drops' },
      inh: { label: 'Inhaler', one: 'puff', many: 'puffs' },
      inj: { label: 'Injection', one: 'injection', many: 'injections' },
      patch: { label: 'Patch', one: 'patch', many: 'patches' },
      cream: { label: 'Cream', one: 'application', many: 'applications' },
      other: { label: 'Other', one: 'dose', many: 'doses' },
    };
    var FORM_ORDER = ['tab', 'cap', 'liq', 'drop', 'inh', 'inj', 'patch', 'cream', 'other'];
    var KINDS = { rx: 'Prescription', otc: 'Over the counter', sup: 'Supplement' };
    // Physical pill colors (for the pill glyph) and the app palette family that tints the UI around it.
    var COLORS = {
      white: { label: 'White', hex: '#f4f3ef', cat: 'neutral' },
      yellow: { label: 'Yellow', hex: '#f1cf4e', cat: 'amber' },
      orange: { label: 'Orange', hex: '#ef8f45', cat: 'orange' },
      pink: { label: 'Pink', hex: '#ef98bd', cat: 'pink' },
      red: { label: 'Red', hex: '#d65a55', cat: 'red' },
      purple: { label: 'Purple', hex: '#9b80df', cat: 'purple' },
      blue: { label: 'Blue', hex: '#5f9fd8', cat: 'blue' },
      teal: { label: 'Teal', hex: '#41b3a6', cat: 'teal' },
      green: { label: 'Green', hex: '#62b878', cat: 'green' },
      brown: { label: 'Brown', hex: '#9d6e4a', cat: 'amber' },
      gray: { label: 'Gray', hex: '#a6a6a2', cat: 'neutral' },
    };
    var COLOR_ORDER = ['white', 'yellow', 'orange', 'pink', 'red', 'purple', 'blue', 'teal', 'green', 'brown', 'gray'];
    var SHAPES = { round: 'Round', oval: 'Oval', capsule: 'Capsule', oblong: 'Oblong', square: 'Square', diamond: 'Diamond' };
    var SHAPE_ORDER = ['round', 'oval', 'capsule', 'oblong', 'square', 'diamond'];
    var UNITS = ['mg', 'mcg', 'g', 'mL', 'mg/mL', 'mg/5 mL', 'IU', 'units', '%', 'mcg/dose'];
    var INSTR = {
      food: 'With food', empty: 'On an empty stomach', water: 'With a full glass of water', bed: 'At bedtime',
      nocrush: 'Don’t crush or chew', alcohol: 'Avoid alcohol', sun: 'Avoid sun', upright: 'Stay upright for 30 min',
    };
    var INSTR_ORDER = ['food', 'empty', 'water', 'bed', 'nocrush', 'alcohol', 'sun', 'upright'];
    var SKIP_REASONS = ['Side effects', 'Felt fine', 'Ran out', 'Doctor’s advice', 'Forgot', 'Felt unwell'];
    var TYPES = {
      daily: 'Every day', hours: 'Every N hours', week: 'Some weekdays', ndays: 'Every N days',
      cycle: 'Cycle (on / off)', taper: 'Taper (changing dose)', prn: 'As needed',
    };
    var TYPE_ORDER = ['daily', 'hours', 'week', 'ndays', 'cycle', 'taper', 'prn'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var DEFAULT_CFG = { early: 30, late: 60, tz: '', hide: 0, nag: 1, rem: 1, u: 0 };

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }
    function b36(n) { return Math.max(0, Math.floor(n)).toString(36); }
    function unb36(s) { var n = parseInt(s, 36); return isFinite(n) && n >= 0 ? n : NaN; }

    // ---- day keys ------------------------------------------------------------------
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
      var t = Date.UTC(y, mo - 1, d);
      return new Date(t).getUTCDate() === d ? t : NaN;
    }
    function fromMs(t) {
      var d = new Date(t);
      return pad4(d.getUTCFullYear()) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function isKey(k) { return !isNaN(toMs(k)); }
    function addDays(k, n) { return fromMs(toMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }
    function dowMs(t) { return ((Math.floor(t / DAY) + 4) % 7 + 7) % 7; }
    function dow(k) { return dowMs(toMs(k)); }
    function weekStart(k) { return addDays(k, -((dow(k) + 6) % 7)); }   // Monday
    function monthStart(k) { return k.slice(0, 8) + '01'; }
    function localKey(d) { return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }

    // ---- zones: the device's own (floating) or a pinned IANA zone ---------------------------
    var fmtCache = {}, zoneCache = {};
    function dtf(tz) {
      if (own(fmtCache, tz)) return fmtCache[tz];
      var f = null;
      try {
        f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
      } catch (e) { f = null; }
      fmtCache[tz] = f;
      return f;
    }
    function validZone(tz) { return typeof tz === 'string' && tz.length > 0 && tz.length < 64 && /^[A-Za-z0-9_+\-\/]+$/.test(tz) && !!dtf(tz); }
    function zparts(ms, tz) {
      var ps = dtf(tz).formatToParts(new Date(ms)), o = {};
      for (var i = 0; i < ps.length; i++) o[ps[i].type] = ps[i].value;
      var h = +o.hour;
      return { y: +o.year, mo: +o.month, d: +o.day, h: h === 24 ? 0 : h, mi: +o.minute, s: +o.second };
    }
    function zoff(ms, tz) {
      var p = zparts(ms, tz);
      return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
    }
    var LOCAL = {
      tz: '',
      key: function (ms) { return localKey(new Date(ms)); },
      min: function (ms) { var d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); },
      at: function (k, m) {
        var d = new Date(toMs(k));
        return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), Math.floor(m / 60), m % 60, 0, 0).getTime();
      },
    };
    // A zone adapter: key(ms) → its day, min(ms) → its minute of day, at(day, minute) → the instant
    // (a time in a DST gap moves forward by the gap; a repeated time is the earlier one).
    function zone(tz) {
      if (!tz || !validZone(tz)) return LOCAL;
      if (own(zoneCache, tz)) return zoneCache[tz];
      var z = {
        tz: tz,
        key: function (ms) { var p = zparts(ms, tz); return pad4(p.y) + '-' + p2(p.mo) + '-' + p2(p.d); },
        min: function (ms) { var p = zparts(ms, tz); return p.h * 60 + p.mi; },
        at: function (k, m) {
          var naive = toMs(k) + m * MIN, oB = zoff(naive - DAY, tz), oA = zoff(naive + DAY, tz), best = null;
          [oB, oA].forEach(function (o) {
            var t = naive - o;
            if (zoff(t, tz) === o && (best === null || t < best)) best = t;
          });
          return best !== null ? best : naive - oB;
        },
      };
      zoneCache[tz] = z;
      return z;
    }
    // Offset of a zone (minutes east of UTC) at an instant; '' = the device's own.
    function offsetMin(tz, ms) {
      if (!tz || !validZone(tz)) return -new Date(ms).getTimezoneOffset();
      return Math.round(zoff(ms, tz) / MIN);
    }
    function zoneLabel(tz) {
      if (!tz) return '';
      var s = tz.split('/').pop().replace(/_/g, ' ');
      return s === 'UTC' || s === 'GMT' ? 'UTC' : s;
    }

    // ---- formatting -----------------------------------------------------------------------
    function fmtMin(m, h12) {
      m = ((Math.round(m) % 1440) + 1440) % 1440;
      var h = Math.floor(m / 60), mi = m % 60;
      if (!h12) return p2(h) + ':' + p2(mi);
      return (h % 12 || 12) + ':' + p2(mi) + (h < 12 ? ' AM' : ' PM');
    }
    function parseHM(s) {
      var m = /^\s*(\d{1,2})(?::?(\d{2}))?\s*([ap])?\.?m?\.?\s*$/i.exec(String(s == null ? '' : s));
      if (!m) return -1;
      var h = +m[1], mi = m[2] ? +m[2] : 0, ap = m[3] ? m[3].toLowerCase() : '';
      if (mi > 59) return -1;
      if (ap) { if (h < 1 || h > 12) return -1; h = h % 12 + (ap === 'p' ? 12 : 0); }
      if (h > 23) return -1;
      return h * 60 + mi;
    }
    function fmtDay(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return DOW[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '');
    }
    function fmtMD(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '');
    }
    function fmtRange(a, b) {
      if (a === b) return fmtMD(a, true);
      var same = a.slice(0, 4) === b.slice(0, 4);
      return fmtMD(a, !same) + ' – ' + fmtMD(b, true);
    }
    function fmtDur(ms) {
      var m = Math.round(Math.abs(ms) / MIN);
      if (m < 60) return m + ' min';
      var h = Math.floor(m / 60), r = m % 60;
      if (h < 24) return h + ' h' + (r ? ' ' + r + ' min' : '');
      var d = Math.floor(h / 24), rh = h % 24;
      return d + ' d' + (rh ? ' ' + rh + ' h' : '');
    }
    function round2(n) { return Math.round(n * 100) / 100; }
    function fmtNum(n) { n = round2(n); return n === Math.floor(n) ? String(n) : String(n).replace(/^0\./, '0.'); }
    function unitWord(form, q) { var f = FORMS[form] || FORMS.other; return q === 1 ? f.one : f.many; }
    function amount(form, q) { return fmtNum(q) + ' ' + unitWord(form, q); }

    // ---- sanitizers ---------------------------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanNote(v, max) {
      if (v == null || typeof v === 'object') return '';
      var s = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return cut(s, max || NOTE_MAX);
    }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (v === '') return def;
      v = Math.round(+v);
      return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    function clampQ(v, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (v === '') return def;
      v = round2(+v);
      return isFinite(v) && v > 0 ? Math.min(v, 9999) : def;
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }

    // ---- schedules ---------------------------------------------------------------------------------
    function normTimes(arr, defQ) {
      var by = {}, out = [];
      if (Array.isArray(arr)) {
        for (var i = 0; i < arr.length && i < 48; i++) {
          var x = arr[i], m, q;
          if (isObj(x)) { m = x.m; q = x.q; } else { m = x; q = defQ; }
          if (typeof m === 'string' && /:/.test(m)) m = parseHM(m);
          m = clampInt(m, -1, 1439, -1);
          if (m < 0) continue;
          q = clampQ(q, defQ || 1);
          if (own(by, m)) by[m].q = round2(by[m].q + q);
          else { by[m] = { m: m, q: q }; out.push(by[m]); }
        }
      }
      out.sort(function (a, b) { return a.m - b.m; });
      if (out.length > MAX_TIMES) out.length = MAX_TIMES;
      return out.length ? out : [{ m: 480, q: defQ || 1 }];
    }
    function normSched(s, start, defQ) {
      s = isObj(s) ? s : {};
      var t = own(TYPES, s.t) ? s.t : 'daily', a = isKey(s.a) ? s.a : start;
      defQ = clampQ(defQ, 1);
      switch (t) {
        case 'hours': return { t: t, n: clampInt(s.n, 1, 72, 8), m: clampInt(s.m, 0, 1439, 480), a: a, q: clampQ(s.q, defQ) };
        case 'week': {
          var seen = {}, days = [];
          (Array.isArray(s.days) ? s.days : []).forEach(function (d) {
            d = clampInt(d, -1, 6, -1);
            if (d >= 0 && !seen[d]) { seen[d] = 1; days.push(d); }
          });
          days.sort(function (x, y) { return x - y; });
          return { t: t, days: days.length ? days : [1, 3, 5], ts: normTimes(s.ts, defQ) };
        }
        case 'ndays': return { t: t, n: clampInt(s.n, 2, 365, 2), a: a, ts: normTimes(s.ts, defQ) };
        case 'cycle': return { t: t, on: clampInt(s.on, 1, 365, 21), off: clampInt(s.off, 1, 365, 7), a: a, ts: normTimes(s.ts, defQ) };
        case 'taper': {
          var steps = (Array.isArray(s.steps) ? s.steps : []).slice(0, MAX_STEPS).filter(isObj).map(function (st) {
            return { d: clampInt(st.d, 1, 365, 7), ts: normTimes(st.ts, defQ) };
          });
          if (!steps.length) steps = [{ d: 7, ts: [{ m: 480, q: defQ }] }];
          return { t: t, a: a, steps: steps, hold: s.hold === 1 || s.hold === true ? 1 : 0 };
        }
        case 'prn': return { t: t, q: clampQ(s.q, defQ), gap: clampInt(s.gap, 0, 4320, 240), max: s.max === '' ? 0 : round2(Math.max(0, Math.min(9999, +s.max || 0))) };
        default: return { t: 'daily', ts: normTimes(s.ts, defQ) };
      }
    }
    function sameSched(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function isPrn(med, k) { var s = schedAt(med, k); return !!s && s.t === 'prn'; }
    function schedAt(med, k) {
      var sv = med.sv, v = sv[0];
      for (var i = 1; i < sv.length; i++) if (sv[i].f <= k) v = sv[i];
      return v ? v.s : null;
    }
    function curSched(med, today) { return schedAt(med, today); }
    // The taper step a day falls in → { i, from, to, ts } or null (before / after).
    function taperStep(s, k) {
      var off = diffDays(k, s.a);
      if (!(off >= 0)) return null;
      var from = 0;
      for (var i = 0; i < s.steps.length; i++) {
        if (off < from + s.steps[i].d) return { i: i, from: addDays(s.a, from), to: addDays(s.a, from + s.steps[i].d - 1), ts: s.steps[i].ts };
        from += s.steps[i].d;
      }
      if (s.hold) { var l = s.steps.length - 1; return { i: l, from: addDays(s.a, from - s.steps[l].d), to: '', ts: s.steps[l].ts, held: true }; }
      return null;
    }
    function taperEnd(s) { var n = 0; s.steps.forEach(function (x) { n += x.d; }); return addDays(s.a, n - 1); }
    // Wall-clock doses on one day → [{ m, q }] (sorted, unique minutes).
    function slotsOn(med, k) {
      if (k < med.start || (med.end && k > med.end)) return [];
      var s = schedAt(med, k);
      if (!s) return [];
      var off;
      switch (s.t) {
        case 'daily': return s.ts;
        case 'week': return s.days.indexOf(dow(k)) !== -1 ? s.ts : [];
        case 'ndays': off = diffDays(k, s.a); return off >= 0 && off % s.n === 0 ? s.ts : [];
        case 'cycle': off = diffDays(k, s.a); return off >= 0 && off % (s.on + s.off) < s.on ? s.ts : [];
        case 'taper': { var st = taperStep(s, k); return st ? st.ts : []; }
        case 'hours': {
          off = diffDays(k, s.a);
          if (!(off >= 0)) return [];
          var step = s.n * 60, base = off * 1440, out = [];
          // first dose at or after this day's start on the naive (wall) timeline
          var j = base <= s.m ? 0 : Math.ceil((base - s.m) / step);
          for (var x = s.m + j * step; x < base + 1440; x += step) out.push({ m: x - base, q: s.q });
          return out;
        }
        default: return [];
      }
    }
    function slotId(m, k, h) {
      return m + '.' + k.slice(2, 4) + k.slice(5, 7) + k.slice(8, 10) + p2(Math.floor(h / 60)) + p2(h % 60);
    }
    function parseId(id) {
      var r = typeof id === 'string' ? REC_ID_RE.exec(id) : null;
      if (!r) return null;
      var s = SLOT_RE.exec(r[2]);
      if (!s) return { m: r[1], k: '', h: -1 };
      var k = '20' + s[1] + '-' + s[2] + '-' + s[3], h = +s[4] * 60 + +s[5];
      if (!isKey(k) || h > 1439) return null;
      return { m: r[1], k: k, h: h };
    }

    // ---- records (dose log + supply events) ------------------------------------------------------
    function parseRec(id, v) {
      var pid = parseId(id);
      if (!pid || typeof v !== 'string') return null;
      var f = v.split('|');
      if (f.length < 5) return null;
      var st = f[0];
      if (st !== 't' && st !== 's' && st !== 'z' && st !== 'x') return null;
      var t = unb36(f[1]), p = f[2] ? unb36(f[2]) : 0, q = clampQ(f[3], 1), u = unb36(f[4]);
      if (isNaN(t) || isNaN(p) || isNaN(u) || !u) return null;
      return { id: id, m: pid.m, k: pid.k, h: pid.h, st: st, t: t * MIN, p: p * MIN, q: q, u: u, r: cleanNote(f.slice(5).join('|'), REC_NOTE_MAX) };
    }
    function serRec(r) {
      return [r.st, b36(r.t / MIN), r.p ? b36(r.p / MIN) : '', fmtNum(r.q), b36(r.u)].join('|') + (r.r ? '|' + r.r : '');
    }
    function parseFill(id, v) {
      var pid = parseId(id);
      if (!pid || pid.k || typeof v !== 'string') return null;
      var f = v.split('|');
      if (f.length < 4) return null;
      var k = f[0];
      if (k !== 'r' && k !== 's' && k !== 'x') return null;
      var t = unb36(f[1]), u = unb36(f[3]), q = round2(+f[2]);
      if (isNaN(t) || isNaN(u) || !u || !isFinite(q) || q < 0) return null;
      return { id: id, m: pid.m, k: k, t: t * MIN, q: Math.min(q, 99999), u: u, r: cleanNote(f.slice(4).join('|'), REC_NOTE_MAX) };
    }
    function serFill(f) { return [f.k, b36(f.t / MIN), fmtNum(f.q), b36(f.u)].join('|') + (f.r ? '|' + f.r : ''); }

    // ---- normalize: never trust the blob's shape ------------------------------------------------------
    function emptyState() { return { cfg: copy(DEFAULT_CFG), meds: [], gone: {}, log: {}, fills: {} }; }
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    function normCfg(c) {
      var o = copy(DEFAULT_CFG);
      if (!isObj(c)) return o;
      o.early = clampInt(c.early, 0, 240, 30);
      o.late = clampInt(c.late, 5, 480, 60);
      o.tz = validZone(c.tz) ? c.tz : '';
      o.hide = c.hide === 1 || c.hide === true ? 1 : 0;
      o.nag = c.nag === 0 || c.nag === false ? 0 : 1;
      o.rem = c.rem === 0 || c.rem === false ? 0 : 1;
      o.u = ts(c.u);
      return o;
    }
    function normMed(r, today) {
      if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
      var start = isKey(r.start) ? r.start : today;
      var form = own(FORMS, r.form) ? r.form : 'tab';
      var dose = clampQ(r.dose, 1);
      var m = {
        id: r.id,
        name: cleanText(r.name, 60) || 'Medication',
        kind: own(KINDS, r.kind) ? r.kind : 'rx',
        str: cleanText(r.str, 24), su: cleanText(r.su, 16),
        form: form,
        color: own(COLORS, r.color) ? r.color : '',
        shape: own(SHAPES, r.shape) ? r.shape : '',
        dose: dose,
        ins: (Array.isArray(r.ins) ? r.ins : []).filter(function (x, i, a) { return own(INSTR, x) && a.indexOf(x) === i; }),
        it: cleanText(r.it, 200), pr: cleanText(r.pr, 80), ph: cleanText(r.ph, 80), rx: cleanText(r.rx, 40),
        start: start,
        end: isKey(r.end) && r.end >= start ? r.end : '',
        notes: cleanNote(r.notes),
        sv: [],
        rd: clampInt(r.rd, 0, 120, 7),
        rl: r.rl === '' || r.rl == null ? -1 : clampInt(r.rl, -1, 99, -1),
        rem: r.rem === 0 || r.rem === false ? 0 : 1,
        arch: r.arch === 1 || r.arch === true ? 1 : 0,
        c: ts(r.c), u: ts(r.u),
      };
      var byF = {};
      (Array.isArray(r.sv) ? r.sv : []).forEach(function (v) {
        if (!isObj(v)) return;
        var f = isKey(v.f) ? v.f : start;
        byF[f] = { f: f, s: normSched(v.s, start, dose) };   // a later duplicate wins
      });
      Object.keys(byF).sort().forEach(function (f) { m.sv.push(byF[f]); });
      if (!m.sv.length) m.sv.push({ f: start, s: normSched(isObj(r.s) ? r.s : null, start, dose) });
      if (m.sv.length > MAX_VERSIONS) m.sv = m.sv.slice(-MAX_VERSIONS);
      return m;
    }
    function byName(a, b) {
      var x = a.name.toLowerCase(), y = b.name.toLowerCase();
      return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    }
    function normalize(raw, nowMs) {
      var out = emptyState(), k, now = nowMs || Date.now(), nowS = Math.floor(now / 1000), today = LOCAL.key(now);
      if (!isObj(raw)) return out;
      out.cfg = normCfg(raw.cfg);
      if (isObj(raw.gone)) {
        for (k in raw.gone) {
          if (!own(raw.gone, k) || !ID_RE.test(k)) continue;
          var g = ts(raw.gone[k]);
          if (g && g >= nowS - GONE_KEEP) out.gone[k] = g;
        }
      }
      var list = Array.isArray(raw.meds) ? raw.meds : [], seen = {};
      for (var i = 0; i < list.length && i < 500; i++) {
        var m = normMed(list[i], today);
        if (!m || (own(out.gone, m.id) && out.gone[m.id] >= m.u)) continue;
        if (own(seen, m.id)) { if (m.u > out.meds[seen[m.id]].u) out.meds[seen[m.id]] = m; continue; }
        seen[m.id] = out.meds.length;
        out.meds.push(m);
      }
      out.meds.sort(byName);
      if (out.meds.length > MAX_MEDS) out.meds.length = MAX_MEDS;
      if (isObj(raw.log)) {
        for (k in raw.log) {
          if (!own(raw.log, k)) continue;
          var r = parseRec(k, raw.log[k]);
          if (r && !own(out.gone, r.m)) out.log[k] = r;
        }
      }
      if (isObj(raw.fills)) {
        for (k in raw.fills) {
          if (!own(raw.fills, k)) continue;
          var f = parseFill(k, raw.fills[k]);
          if (f && !own(out.gone, f.m)) out.fills[k] = f;
        }
      }
      prune(out, now);
      return out;
    }

    // ---- pruning: two years of history, less if the blob nears its size cap ----------------------------
    function recTime(r) { return r.p || r.t; }
    function prune(st, now) {
      var keep = now - KEEP_DAYS * DAY, floor = now - MIN_KEEP_DAYS * DAY, ids = Object.keys(st.log), size = 0, i, id;
      ids.forEach(function (x) { size += x.length + serRec(st.log[x]).length + 6; });
      Object.keys(st.fills).forEach(function (x) { size += x.length + serFill(st.fills[x]).length + 6; });
      size += JSON.stringify({ cfg: st.cfg, meds: st.meds, gone: st.gone }).length;
      ids.sort(function (a, b) { return recTime(st.log[a]) - recTime(st.log[b]); });
      var cutoff = -Infinity;
      for (i = 0; i < ids.length; i++) {
        var r = st.log[ids[i]], t = recTime(r);
        if (t >= keep && (size <= BUDGET || t >= floor)) break;
        cutoff = t;
        size -= ids[i].length + serRec(r).length + 6;
      }
      if (cutoff === -Infinity) return;
      // Keep supply right: a med whose count base is older than the cut gets a "set count" at the cut.
      var cutT = Math.floor(cutoff / MIN) * MIN + MIN, made = {};
      st.meds.forEach(function (m) {
        var n = onHand(st, m.id, cutT);
        if (n == null) return;
        var fid = m.id + '.s' + b36(cutT / MIN);
        made[fid] = 1;
        if (!own(st.fills, fid)) st.fills[fid] = { id: fid, m: m.id, k: 's', t: cutT, q: Math.max(0, n), u: 1, r: '' };
      });
      for (i = 0; i < ids.length; i++) {
        id = ids[i];
        if (recTime(st.log[id]) > cutoff) break;
        delete st.log[id];
      }
      for (id in st.fills) if (own(st.fills, id) && st.fills[id].t < cutT && !made[id]) delete st.fills[id];
    }

    function serMed(m) {
      return {
        id: m.id, name: m.name, kind: m.kind, str: m.str, su: m.su, form: m.form, color: m.color, shape: m.shape, dose: m.dose,
        ins: m.ins.slice(), it: m.it, pr: m.pr, ph: m.ph, rx: m.rx, start: m.start, end: m.end, notes: m.notes,
        sv: m.sv.map(function (v) { return { f: v.f, s: copy(v.s) }; }), rd: m.rd, rl: m.rl, rem: m.rem, arch: m.arch, c: m.c, u: m.u,
      };
    }
    function sortedMap(o, fn) { var out = {}, ks = Object.keys(o).sort(); for (var i = 0; i < ks.length; i++) out[ks[i]] = fn(o[ks[i]]); return out; }
    function serialize(st) {
      return {
        v: 1, cfg: copy(st.cfg), meds: st.meds.map(serMed), gone: sortedMap(st.gone, function (x) { return x; }),
        log: sortedMap(st.log, serRec), fills: sortedMap(st.fills, serFill),
      };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }

    // ---- merge: newest edit wins per record; ties settle the same way on every device -------------------
    function pick(a, b, ser) {
      if (a.u !== b.u) return a.u > b.u ? a : b;
      return ser(a) >= ser(b) ? a : b;
    }
    function medKey(m) { return JSON.stringify(serMed(m)); }
    function merge(local, remote) {
      var out = emptyState(), k;
      out.cfg = copy(pick(local.cfg, remote.cfg, JSON.stringify));
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      var L = {}, ids = [], R = {};
      local.meds.forEach(function (m) { L[m.id] = m; ids.push(m.id); });
      remote.meds.forEach(function (m) { R[m.id] = m; if (!own(L, m.id)) ids.push(m.id); });
      ids.forEach(function (id) {
        var m = own(L, id) && own(R, id) ? pick(L[id], R[id], medKey) : (L[id] || R[id]);
        if (own(out.gone, id) && out.gone[id] >= m.u) return;
        out.meds.push(normMed(serMed(m), m.start));
      });
      out.meds.sort(byName);
      [['log', serRec], ['fills', serFill]].forEach(function (pair) {
        var name = pair[0], a = local[name], b = remote[name];
        for (k in a) if (own(a, k)) out[name][k] = own(b, k) ? pick(a[k], b[k], pair[1]) : a[k];
        for (k in b) if (own(b, k) && !own(a, k)) out[name][k] = b[k];
        for (k in out[name]) if (own(out[name], k) && own(out.gone, out[name][k].m)) delete out[name][k];
        for (k in out[name]) if (own(out[name], k)) out[name][k] = copy(out[name][k]);
      });
      return out;
    }

    // ---- edits ----------------------------------------------------------------------------------------
    function findMed(st, id) { for (var i = 0; i < st.meds.length; i++) if (st.meds[i].id === id) return st.meds[i]; return null; }
    function makeMed(fields, id, today, nowS) {
      var r = copy(fields || {});
      r.id = id; r.c = nowS; r.u = nowS;
      if (!isKey(r.start)) r.start = today;
      if (r.s && !r.sv) r.sv = [{ f: r.start, s: r.s }];
      return normMed(r, today);
    }
    function addMed(st, fields, id, today, nowS) {
      var m = makeMed(fields, id, today, nowS);
      if (!m) return null;
      delete st.gone[m.id];
      st.meds.push(m);
      st.meds.sort(byName);
      return m;
    }
    function hasRecords(st, mid) { for (var k in st.log) if (own(st.log, k) && st.log[k].m === mid && st.log[k].st !== 'x') return true; return false; }
    // Change a med's details; a new schedule starts on `eff` (older days keep the old one).
    function updateMed(st, id, fields, eff, today, nowS) {
      var m = findMed(st, id);
      if (!m) return null;
      var r = serMed(m), k;
      for (k in fields) if (own(fields, k) && k !== 'id' && k !== 's' && k !== 'sv' && k !== 'c' && k !== 'u') r[k] = fields[k];
      var next = normMed(r, today);
      if (fields.s) {
        var s = normSched(fields.s, next.start, next.dose);
        eff = isKey(eff) ? eff : today;
        if (!hasRecords(st, id) || eff <= next.start || eff <= next.sv[0].f) next.sv = [{ f: next.start, s: s }];
        else if (!sameSched(schedAt(next, eff), s)) {
          next.sv = next.sv.filter(function (v) { return v.f < eff; });
          next.sv.push({ f: eff, s: s });
          if (next.sv.length > MAX_VERSIONS) next.sv = next.sv.slice(-MAX_VERSIONS);
        }
      }
      next.c = m.c; next.u = nowS;
      st.meds[st.meds.indexOf(m)] = next;
      st.meds.sort(byName);
      return next;
    }
    function removeMed(st, id, nowS) {
      st.meds = st.meds.filter(function (m) { return m.id !== id; });
      st.gone[id] = nowS;
      var k;
      for (k in st.log) if (own(st.log, k) && st.log[k].m === id) delete st.log[k];
      for (k in st.fills) if (own(st.fills, k) && st.fills[k].m === id) delete st.fills[k];
    }
    // Stop (archive): no doses after today — or after yesterday when nothing is logged today.
    function setArchived(st, id, on, today, nowS) {
      var m = findMed(st, id);
      if (!m) return null;
      m.arch = on ? 1 : 0;
      if (on) {
        var any = false;
        for (var k in st.log) if (own(st.log, k) && st.log[k].m === id && st.log[k].k === today && st.log[k].st !== 'x') any = true;
        var end = any ? today : addDays(today, -1);
        if (!m.end || m.end > end) m.end = end < m.start ? m.start : end;
      } else if (m.end && m.end < today) m.end = '';
      m.u = nowS;
      return m;
    }
    function setCfg(st, patch, nowS) {
      var c = st.cfg, r = copy(c), k;
      for (k in patch) if (own(patch, k)) r[k] = patch[k];
      st.cfg = normCfg(r);
      st.cfg.u = nowS;
      return st.cfg;
    }
    function minute(ms) { return Math.floor(ms / MIN) * MIN; }
    function setRec(st, slot, st2, at, q, note, nowS) {
      var r = { id: slot.id, m: slot.m, k: slot.k, h: slot.h, st: st2, t: minute(at), p: slot.p ? minute(slot.p) : 0, q: clampQ(q, slot.q || 1), u: nowS, r: cleanNote(note, REC_NOTE_MAX) };
      var old = st.log[slot.id];
      if (old && old.u >= nowS) r.u = old.u + 1;   // two edits in one second: the later still wins
      st.log[slot.id] = r;
      return r;
    }
    function take(st, slot, at, q, note, nowS) { return setRec(st, slot, 't', at, q != null ? q : slot.q, note, nowS); }
    function skip(st, slot, reason, at, nowS) { return setRec(st, slot, 's', at, slot.q, reason, nowS); }
    function snooze(st, slot, until, nowS) { return setRec(st, slot, 'z', until, slot.q, '', nowS); }
    function clearRec(st, id, nowS) {
      var r = st.log[id];
      if (!r) return null;
      var c = copy(r);
      c.st = 'x'; c.r = ''; c.u = Math.max(nowS, r.u + 1);
      st.log[id] = c;
      return c;
    }
    // Put a record back the way it was (undo): a fresh edit time so it wins everywhere.
    function restoreRec(st, prev, id, nowS) {
      var cur = st.log[id];
      if (!prev) return clearRec(st, id, nowS);
      var r = copy(prev);
      r.u = Math.max(nowS, cur ? cur.u + 1 : 0);
      st.log[id] = r;
      return r;
    }
    function rid(rand) {
      var s = '';
      for (var i = 0; i < 3; i++) s += Math.floor((rand ? rand() : Math.random()) * 36).toString(36);
      return s;
    }
    function takePrn(st, mid, at, q, note, nowS, rand) {
      var id = mid + '.p' + b36(at / MIN) + rid(rand);
      var r = { id: id, m: mid, k: '', h: -1, st: 't', t: minute(at), p: 0, q: clampQ(q, 1), u: nowS, r: cleanNote(note, REC_NOTE_MAX) };
      st.log[id] = r;
      return r;
    }
    function editRec(st, id, f, nowS) {
      var r = st.log[id];
      if (!r) return null;
      var c = copy(r);
      if (f.t != null) c.t = minute(f.t);
      if (f.q != null) c.q = clampQ(f.q, c.q);
      if (f.r != null) c.r = cleanNote(f.r, REC_NOTE_MAX);
      if (f.st != null && /^[tszx]$/.test(f.st)) c.st = f.st;
      c.u = Math.max(nowS, r.u + 1);
      st.log[id] = c;
      return c;
    }
    function addFill(st, mid, kind, at, q, note, nowS, rand) {
      var id = mid + '.f' + b36(at / MIN) + rid(rand);
      var f = { id: id, m: mid, k: kind === 's' ? 's' : 'r', t: minute(at), q: Math.max(0, Math.min(99999, round2(+q || 0))), u: nowS, r: cleanNote(note, REC_NOTE_MAX) };
      st.fills[id] = f;
      return f;
    }
    function removeFill(st, id, nowS) {
      var f = st.fills[id];
      if (!f) return null;
      var c = copy(f);
      c.k = 'x'; c.u = Math.max(nowS, f.u + 1);
      st.fills[id] = c;
      return c;
    }

    // ---- dose slots over a range ---------------------------------------------------------------------------
    // → slots sorted by planned time: { id, m, k, h, q, p, nx } (nx = the same med's next planned time, 0 if none soon).
    function expand(st, fromK, toK, Z, mid) {
      Z = Z || LOCAL;
      var out = [], t0 = toMs(fromK), t1 = toMs(toK) + DAY;
      if (!(t0 <= t1 - DAY)) return out;
      st.meds.forEach(function (med) {
        if (mid && med.id !== mid) return;
        if (med.end && med.end < fromK) return;
        // A med added today doesn't owe the doses that were already over when it was added
        // (ones still in their due window count). Backdate its start to log earlier doses.
        var cut = med.c && med.start >= Z.key(med.c * 1000) ? med.c * 1000 - st.cfg.late * MIN : 0;
        var list = [];
        for (var t = t0; t <= t1; t += DAY) {
          var k = fromMs(t);
          if (k < med.start) continue;
          if (med.end && k > med.end) break;
          var sl = slotsOn(med, k);
          for (var i = 0; i < sl.length; i++) if (!cut || Z.at(k, sl[i].m) >= cut) list.push({ id: slotId(med.id, k, sl[i].m), m: med.id, k: k, h: sl[i].m, q: sl[i].q, p: Z.at(k, sl[i].m), nx: 0 });
        }
        list.sort(function (a, b) { return a.p - b.p; });
        for (var j = 0; j < list.length; j++) {
          if (list[j].k > toK) break;
          list[j].nx = j + 1 < list.length ? list[j + 1].p : 0;
          out.push(list[j]);
        }
      });
      out.sort(function (a, b) { return a.p - b.p || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0); });
      return out;
    }
    function missAt(slot, cfg) {
      var a = slot.p + 12 * HOUR;
      if (slot.nx) a = Math.min(a, slot.nx - cfg.early * MIN);
      return Math.max(a, slot.p + cfg.late * MIN);
    }
    // taken · skipped · snoozed · upcoming · due · late · missed
    function status(slot, rec, now, cfg) {
      if (rec) {
        if (rec.st === 't') return 'taken';
        if (rec.st === 's') return 'skipped';
        if (rec.st === 'z' && rec.t > now) return 'snoozed';
      }
      if (now < slot.p - cfg.early * MIN) return 'upcoming';
      if (now <= slot.p + cfg.late * MIN) return 'due';
      if (now < missAt(slot, cfg)) return 'late';
      return 'missed';
    }
    function isFinal(s) { return s === 'taken' || s === 'skipped' || s === 'missed'; }
    // Timing of a taken dose against its planned time → { d: minutes (+ late), c: 'early' | 'on' | 'late' }.
    function timing(rec, cfg) {
      if (!rec || rec.st !== 't' || !rec.p) return null;
      var d = Math.round((rec.t - rec.p) / MIN);
      return { d: d, c: d < -cfg.early ? 'early' : d > cfg.late ? 'late' : 'on' };
    }
    function liveRec(st, id) { var r = st.log[id]; return r && r.st !== 'x' ? r : null; }
    function emptyTally() { return { taken: 0, skipped: 0, missed: 0, pending: 0, on: 0, early: 0, late: 0, final: 0 }; }
    function addTally(t, s, tm) {
      if (s === 'taken') { t.taken++; t.final++; if (tm) t[tm.c]++; }
      else if (s === 'skipped') { t.skipped++; t.final++; }
      else if (s === 'missed') { t.missed++; t.final++; }
      else t.pending++;
    }
    function pct(t) { return t.final ? t.taken / t.final : null; }
    // A day's look: every slot with its record and status, records that no longer match a slot, and as-needed doses.
    function dayView(st, k, now, Z) {
      Z = Z || LOCAL;
      var slots = expand(st, k, k, Z), seen = {}, out = { k: k, slots: [], extra: [], prn: [], tally: emptyTally() };
      slots.forEach(function (sl) {
        var rec = liveRec(st, sl.id), s = status(sl, rec, now, st.cfg), tm = timing(rec, st.cfg);
        seen[sl.id] = 1;
        addTally(out.tally, s, tm);
        out.slots.push({ slot: sl, rec: rec, s: s, tm: tm });
      });
      for (var id in st.log) {
        if (!own(st.log, id) || seen[id]) continue;
        var r = st.log[id];
        if (r.st === 'x') continue;
        if (r.h >= 0) { if (r.k === k && (r.st === 't' || r.st === 's')) out.extra.push(r); }
        else if (r.st === 't' && Z.key(r.t) === k) out.prn.push(r);
      }
      out.extra.sort(function (a, b) { return a.h - b.h; });
      out.prn.sort(function (a, b) { return a.t - b.t; });
      return out;
    }
    // Per-day tallies over a range → { 'YYYY-MM-DD': tally }.
    function tallies(st, fromK, toK, now, Z, mid) {
      var out = {}, slots = expand(st, fromK, toK, Z, mid);
      slots.forEach(function (sl) {
        var rec = liveRec(st, sl.id), s = status(sl, rec, now, st.cfg);
        addTally(out[sl.k] || (out[sl.k] = emptyTally()), s, timing(rec, st.cfg));
      });
      return out;
    }
    function sumTallies(map, fromK, toK) {
      var t = emptyTally();
      for (var k in map) {
        if (!own(map, k) || k < fromK || k > toK) continue;
        for (var f in t) if (own(t, f)) t[f] += map[k][f];
      }
      return t;
    }
    // Adherence per week (Monday) or month → [{ k, to, label, taken, final, pct }].
    function adherenceSeries(st, fromK, toK, now, Z, mid, unit) {
      var map = tallies(st, fromK, toK, now, Z, mid), out = [];
      var k = unit === 'm' ? monthStart(fromK) : weekStart(fromK);
      while (k <= toK) {
        var nk = unit === 'm' ? nextMonth(k) : addDays(k, 7), end = addDays(nk, -1);
        var t = sumTallies(map, k < fromK ? fromK : k, end > toK ? toK : end);
        out.push({ k: k, to: end, label: unit === 'm' ? MON[+k.slice(5, 7) - 1] + (k.slice(5, 7) === '01' ? ' ’' + k.slice(2, 4) : '') : fmtMD(k), taken: t.taken, final: t.final, missed: t.missed, skipped: t.skipped, pct: pct(t) });
        k = nk;
      }
      return out;
    }
    function nextMonth(k) {
      var y = +k.slice(0, 4), m = +k.slice(5, 7);
      return m === 12 ? pad4(y + 1) + '-01-01' : pad4(y) + '-' + p2(m + 1) + '-01';
    }
    // Taken scheduled doses in a range → [{ k, p, t, d (minutes late, − early), m, id }].
    function timingPoints(st, fromK, toK, mid) {
      var out = [];
      for (var id in st.log) {
        if (!own(st.log, id)) continue;
        var r = st.log[id];
        if (r.st !== 't' || !r.p || r.h < 0 || r.k < fromK || r.k > toK || (mid && r.m !== mid)) continue;
        out.push({ id: id, m: r.m, k: r.k, p: r.p, t: r.t, d: Math.round((r.t - r.p) / MIN) });
      }
      out.sort(function (a, b) { return a.p - b.p; });
      return out;
    }
    function median(arr) {
      if (!arr.length) return null;
      var a = arr.slice().sort(function (x, y) { return x - y; }), h = Math.floor(a.length / 2);
      return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
    }

    // ---- as needed ------------------------------------------------------------------------------------
    function takenRecs(st, mid, from, to) {
      var out = [];
      for (var id in st.log) {
        if (!own(st.log, id)) continue;
        var r = st.log[id];
        if (r.m === mid && r.st === 't' && r.t > from && r.t <= to) out.push(r);
      }
      out.sort(function (a, b) { return a.t - b.t; });
      return out;
    }
    // Before logging q at `at`: the gap since the last dose and the rolling 24-hour total.
    // → { last, since, gapOk, gapAt, total, maxOk, maxAt, okAt, warn: [...] }
    function prnCheck(st, med, at, q, s) {
      s = s || curSched(med, LOCAL.key(at)) || {};
      var gap = s.t === 'prn' ? s.gap : 0, max = s.t === 'prn' ? s.max : 0;
      var recent = takenRecs(st, med.id, at - DAY, at), all = takenRecs(st, med.id, -Infinity, at);
      var last = all.length ? all[all.length - 1] : null, since = last ? at - last.t : null;
      var total = q;
      recent.forEach(function (r) { total += r.q; });
      total = round2(total);
      var gapAt = last && gap ? last.t + gap * MIN : at, gapOk = !last || !gap || since >= gap * MIN;
      var maxOk = !max || total <= max + 1e-9, maxAt = at;
      if (!maxOk) {
        // the earliest moment enough of the last 24 hours' doses have dropped out
        var over = total - max;
        for (var i = 0; i < recent.length; i++) {
          over -= recent[i].q;
          if (over <= 1e-9) { maxAt = recent[i].t + DAY; break; }
        }
        if (over > 1e-9) maxAt = Infinity;
      }
      var warn = [];
      if (!gapOk) warn.push('gap');
      if (!maxOk) warn.push('max');
      return { last: last, since: since, gap: gap, max: max, gapOk: gapOk, gapAt: gapAt, total: total, maxOk: maxOk, maxAt: maxAt, okAt: Math.max(gapAt, maxAt), warn: warn };
    }
    // The rolling 24-hour total as a step series over [from, to] → [{ t, v }] (v holds until the next point).
    function rolling24(st, mid, from, to) {
      var ev = [];
      takenRecs(st, mid, from - DAY, to).forEach(function (r) { ev.push({ t: r.t, d: r.q }); if (r.t + DAY <= to) ev.push({ t: r.t + DAY, d: -r.q }); });
      ev.sort(function (a, b) { return a.t - b.t || a.d - b.d; });
      var v = 0, out = [], i = 0;
      for (; i < ev.length && ev[i].t <= from; i++) v += ev[i].d;
      out.push({ t: from, v: round2(v) });
      for (; i < ev.length; i++) {
        v = round2(v + ev[i].d);
        if (out[out.length - 1].t === ev[i].t) out[out.length - 1].v = v;
        else out.push({ t: ev[i].t, v: v });
      }
      return out;
    }
    function maxIn24(st, mid, from, to) {
      var best = 0;
      rolling24(st, mid, from, to).forEach(function (p) { if (p.v > best) best = p.v; });
      return best;
    }
    // As-needed use per day → { 'YYYY-MM-DD': { n, q } }.
    function prnDaily(st, mid, fromK, toK, Z) {
      Z = Z || LOCAL;
      var out = {}, recs = takenRecs(st, mid, Z.at(fromK, 0) - 1, Z.at(addDays(toK, 1), 0) - 1);
      recs.forEach(function (r) {
        if (r.h >= 0) return;
        var k = Z.key(r.t), d = out[k] || (out[k] = { n: 0, q: 0 });
        d.n++; d.q = round2(d.q + r.q);
      });
      return out;
    }

    // ---- supply --------------------------------------------------------------------------------------------
    function fillsOf(st, mid) {
      var out = [];
      for (var id in st.fills) if (own(st.fills, id) && st.fills[id].m === mid && st.fills[id].k !== 'x') out.push(st.fills[id]);
      out.sort(function (a, b) { return a.t - b.t || (a.k === b.k ? 0 : a.k === 's' ? -1 : 1); });
      return out;
    }
    // On hand at an instant: the last count, plus refills since, minus doses taken since. null = not tracked.
    function onHand(st, mid, at) {
      var ev = fillsOf(st, mid), base = null, baseT = -Infinity, i;
      for (i = 0; i < ev.length && ev[i].t <= at; i++) if (ev[i].k === 's') { base = ev[i].q; baseT = ev[i].t; }
      if (base == null) {
        if (!ev.length || ev[0].t > at) return null;
        base = 0; baseT = ev[0].t - 1;
      }
      var n = base;
      for (i = 0; i < ev.length && ev[i].t <= at; i++) if (ev[i].k === 'r' && ev[i].t > baseT) n += ev[i].q;
      takenRecs(st, mid, baseT, at).forEach(function (r) { n -= r.q; });
      return round2(n);
    }
    function lastFill(st, mid, kind) {
      var ev = fillsOf(st, mid), best = null;
      ev.forEach(function (f) { if (!kind || f.k === kind) best = f; });
      return best;
    }
    // Supply over time as a step series → [{ t, v }] (null when not tracked).
    function supplySeries(st, mid, from, to) {
      var ev = fillsOf(st, mid);
      if (!ev.length || ev[0].t > to) return null;
      var start = Math.max(from, ev[0].t), v = onHand(st, mid, start), out = [{ t: start, v: v }];
      var ch = [];
      ev.forEach(function (f) { if (f.t > start && f.t <= to) ch.push({ t: f.t, f: f }); });
      takenRecs(st, mid, start, to).forEach(function (r) { ch.push({ t: r.t, r: r }); });
      ch.sort(function (a, b) { return a.t - b.t || (a.f ? -1 : 1); });
      ch.forEach(function (c) {
        if (c.f) v = c.f.k === 's' ? c.f.q : round2(v + c.f.q);
        else v = round2(v - c.r.q);
        if (out[out.length - 1].t === c.t) out[out.length - 1].v = v; else out.push({ t: c.t, v: v });
      });
      return out;
    }
    // Days of supply left at the current schedule.
    // → null (not tracked) | { n, days, out: day it runs out | '', until: last scheduled day when it lasts, perDay, prn }
    function forecast(st, med, now, Z) {
      Z = Z || LOCAL;
      var n = onHand(st, med.id, now);
      if (n == null) return null;
      var today = Z.key(now), s = curSched(med, today), res = { n: n, days: 0, out: '', until: '', perDay: 0, prn: false };
      if (!s || med.arch || (med.end && med.end < today)) { res.until = med.end || today; res.days = Infinity; return res; }
      if (s.t === 'prn') {
        res.prn = true;
        var used = 0;
        takenRecs(st, med.id, now - 14 * DAY, now).forEach(function (r) { used += r.q; });
        res.perDay = round2(used / 14);
        if (n <= 0) { res.out = today; return res; }
        if (!res.perDay) { res.days = Infinity; return res; }
        res.days = Math.floor(n / (used / 14));
        res.out = addDays(today, res.days);
        return res;
      }
      // The scheduled amount per day over the next four weeks (for "uses N a day").
      var perDay = 0, k, d, i;
      for (d = 0, k = today; d < 28; d++, k = addDays(k, 1)) slotsOn(med, k).forEach(function (x) { perDay += x.q; });
      res.perDay = round2(perDay / 28);
      // Walk the schedule forward until the supply can't cover a dose, or the course ends.
      var left = n, last = '', end = addDays(today, 400), lastS = med.sv[med.sv.length - 1].s;
      if (med.end && med.end < end) end = med.end;
      if (lastS.t === 'taper' && !lastS.hold && taperEnd(lastS) < end) end = taperEnd(lastS);
      if (lastS.t === 'prn' && med.sv[med.sv.length - 1].f < end) end = addDays(med.sv[med.sv.length - 1].f, -1);
      for (d = 0, k = today; k <= end; d++, k = addDays(k, 1)) {
        var sl = slotsOn(med, k);
        for (i = 0; i < sl.length; i++) {
          var r = liveRec(st, slotId(med.id, k, sl[i].m));
          if (r && (r.st === 't' || r.st === 's')) continue;
          var p = Z.at(k, sl[i].m);
          if (p < now && now >= missAt({ p: p, nx: 0 }, st.cfg)) continue;   // long past and not taken: it won't be
          if (left + 1e-9 < sl[i].q) { res.out = k; res.days = d; return res; }
          left = round2(left - sl[i].q);
          last = k;
        }
      }
      res.days = Infinity;
      res.until = k > addDays(today, 400) ? '' : (last || today);
      return res;
    }
    function refillDue(med, fc) { return !!fc && med.rd > 0 && !med.arch && fc.days !== Infinity && fc.days <= med.rd; }

    // ---- reminders (shown while the app is open) ---------------------------------------------------------------
    // Due now and not shown yet → [{ key, at, kind: 'dose' | 'late', slot, med }]. `fired`: { key: ms }.
    function dueReminders(st, now, fired, Z) {
      if (!st.cfg.rem) return [];
      Z = Z || LOCAL;
      var today = Z.key(now), out = [], late = st.cfg.late * MIN, grace = Math.max(late, 15 * MIN);
      expand(st, addDays(today, -1), today, Z).forEach(function (sl) {
        var med = findMed(st, sl.m);
        if (!med || !med.rem || med.arch) return;
        var r = liveRec(st, sl.id);
        if (r && r.st !== 'z') return;
        var snz = r && r.st === 'z', at = snz ? r.t : sl.p, key = sl.id + (snz ? '@' + b36(r.t / MIN) : '');
        if (snz && r.t > now) return;
        if (at <= now && now < at + grace && !fired[key]) { out.push({ key: key, at: at, kind: 'dose', slot: sl, med: med }); return; }
        var lateAt = sl.p + late;
        if (st.cfg.nag && !snz && lateAt <= now && now < missAt(sl, st.cfg) && !fired[sl.id + '!'] && !(fired[key] && fired[key] >= lateAt)) {
          out.push({ key: sl.id + '!', at: lateAt, kind: 'late', slot: sl, med: med });
        }
      });
      return out;
    }
    // The next moment a reminder could be due (ms) or 0.
    function nextReminder(st, now, Z) {
      if (!st.cfg.rem) return 0;
      Z = Z || LOCAL;
      var today = Z.key(now), best = 0, late = st.cfg.late * MIN;
      expand(st, today, addDays(today, 1), Z).forEach(function (sl) {
        var med = findMed(st, sl.m);
        if (!med || !med.rem || med.arch) return;
        var r = liveRec(st, sl.id);
        if (r && r.st !== 'z') return;
        var at = r ? r.t : sl.p;
        [at, r ? 0 : (st.cfg.nag ? sl.p + late : 0)].forEach(function (x) { if (x > now && (!best || x < best)) best = x; });
      });
      return best;
    }
    function refillReminders(st, now, fired, Z) {
      Z = Z || LOCAL;
      var today = Z.key(now), out = [];
      st.meds.forEach(function (m) {
        if (m.arch || !m.rem) return;
        var key = 'rf.' + m.id + '.' + today;
        if (fired[key]) return;
        var fc = forecast(st, m, now, Z);
        if (refillDue(m, fc)) out.push({ key: key, med: m, fc: fc });
      });
      return out;
    }

    // Is there background work (dose or refill reminders) for any medication? `fromK` is the
    // earliest day that still matters (late follow-ups look back a day; the boot file passes the
    // day before yesterday to allow for a pinned zone). meds.js scans the raw blob the same way.
    function bgWanted(st, fromK) {
      return st.meds.some(function (m) {
        if (m.arch || !m.rem || (m.end && m.end < fromK)) return false;
        if (st.cfg.rem) {
          for (var j = m.sv.length - 1; j >= 0; j--) {
            if (m.sv[j].s.t !== 'prn') return true;
            if (m.sv[j].f <= fromK) break;
          }
        }
        return m.rd > 0 && fillsOf(st, m.id).length > 0;
      });
    }

    // ---- text -------------------------------------------------------------------------------------------
    function medLabel(m) { return m.name + (m.str ? ' ' + m.str + (m.su ? ' ' + m.su : '') : ''); }
    function timesText(ts, form, h12, oneQ) {
      var same = ts.every(function (x) { return x.q === ts[0].q; });
      if (same) return (oneQ === false ? '' : amount(form, ts[0].q) + ' at ') + ts.map(function (x) { return fmtMin(x.m, h12); }).join(', ');
      return ts.map(function (x) { return amount(form, x.q) + ' at ' + fmtMin(x.m, h12); }).join(', ');
    }
    function daysText(days) {
      var s = days.join(',');
      if (s === '1,2,3,4,5') return 'Weekdays';
      if (s === '0,6') return 'Weekends';
      return days.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }).map(function (d) { return DOW[d]; }).join(', ');
    }
    function schedText(med, s, h12) {
      if (!s) return '';
      var f = med.form;
      switch (s.t) {
        case 'daily': return timesText(s.ts, f, h12) + ', daily';
        case 'week': return timesText(s.ts, f, h12) + ' · ' + daysText(s.days);
        case 'ndays': return timesText(s.ts, f, h12) + ' · every ' + s.n + ' days from ' + fmtMD(s.a);
        case 'cycle': return timesText(s.ts, f, h12) + ' · ' + s.on + ' days on, ' + s.off + ' off (from ' + fmtMD(s.a) + ')';
        case 'hours': return amount(f, s.q) + ' every ' + (s.n === 1 ? 'hour' : s.n + ' hours') + ' from ' + fmtMin(s.m, h12);
        case 'taper': return 'Taper from ' + fmtMD(s.a) + ': ' + s.steps.map(function (st) {
          var tot = 0; st.ts.forEach(function (x) { tot += x.q; });
          return amount(f, round2(tot)) + '/day × ' + st.d + ' d';
        }).join(' → ') + (s.hold ? ', then hold' : '');
        case 'prn': return 'As needed · ' + amount(f, s.q) + (s.gap ? ' · at least ' + fmtDur(s.gap * MIN) + ' apart' : '') + (s.max ? ' · max ' + amount(f, s.max) + ' / 24 h' : '');
      }
      return '';
    }
    function instrText(m) {
      var a = m.ins.map(function (x) { return INSTR[x]; });
      if (m.it) a.push(m.it);
      return a.join(' · ');
    }

    // ---- the doctor report -------------------------------------------------------------------------------------
    function inRange(m, fromK, toK) { return m.start <= toK && (!m.end || m.end >= fromK); }
    function report(st, fromK, toK, now, Z, opts) {
      Z = Z || LOCAL;
      opts = opts || {};
      var h12 = !!opts.h12, from = Z.at(fromK, 0), to = Math.min(now, Z.at(addDays(toK, 1), 0) - 1);
      var slots = expand(st, fromK, toK, Z), per = {}, overall = emptyTally(), deltas = [], missedList = [];
      slots.forEach(function (sl) {
        var rec = liveRec(st, sl.id), s = status(sl, rec, now, st.cfg), tm = timing(rec, st.cfg);
        var p = per[sl.m] || (per[sl.m] = { t: emptyTally(), reasons: {}, deltas: [] });
        addTally(p.t, s, tm);
        addTally(overall, s, tm);
        if (tm) { p.deltas.push(tm.d); deltas.push(tm.d); }
        if (s === 'skipped') { var why = rec.r || 'No reason given'; p.reasons[why] = (p.reasons[why] || 0) + 1; }
        if (s === 'skipped' || s === 'missed') missedList.push({ k: sl.k, h: sl.h, m: sl.m, s: s, r: rec ? rec.r : '' });
      });
      var meds = [], prn = [], notes = [];
      st.meds.forEach(function (m) {
        var s = schedAt(m, toK < m.start ? m.start : (m.end && m.end < toK ? m.end : toK));
        var hasPrn = takenRecs(st, m.id, from - 1, to).some(function (r) { return r.h < 0; });
        if (!per[m.id] && !hasPrn && !inRange(m, fromK, toK)) return;
        var p = per[m.id] || { t: emptyTally(), reasons: {}, deltas: [] };
        var changes = m.sv.filter(function (v, i) { return i > 0 && v.f > fromK && v.f <= toK; }).map(function (v) { return { f: v.f, text: schedText(m, v.s, h12) }; });
        meds.push({
          id: m.id, name: medLabel(m), kind: m.kind, form: m.form, sched: schedText(m, s, h12), changes: changes,
          instr: instrText(m), pr: m.pr, ph: m.ph, rx: m.rx, start: m.start, end: m.end, notes: m.notes, prn: !!s && s.t === 'prn',
          tally: p.t, pct: pct(p.t), med: median(p.deltas), reasons: p.reasons,
        });
        if (hasPrn || (s && s.t === 'prn')) {
          var recs = takenRecs(st, m.id, from - 1, to).filter(function (r) { return r.h < 0; }), days = {}, total = 0, soon = 0, over = 0, prev = takenRecs(st, m.id, from - DAY * 30, from - 1).pop();
          var ps = s && s.t === 'prn' ? s : null;
          recs.forEach(function (r) {
            days[Z.key(r.t)] = 1;
            total += r.q;
            if (ps && ps.gap && prev && r.t - prev.t < ps.gap * MIN) soon++;
            if (ps && ps.max) { var sum = 0; takenRecs(st, m.id, r.t - DAY, r.t).forEach(function (x) { sum += x.q; }); if (sum > ps.max + 1e-9) over++; }
            prev = r;
          });
          prn.push({ id: m.id, name: medLabel(m), form: m.form, doses: recs.length, total: round2(total), days: Object.keys(days).length,
            most: maxIn24(st, m.id, from, to), max: ps ? ps.max : 0, gap: ps ? ps.gap : 0, soon: soon, over: over });
        }
        if (opts.notes !== false && m.notes) notes.push({ k: '', m: m.id, name: m.name, text: m.notes });
      });
      if (opts.notes !== false) {
        Object.keys(st.log).sort().forEach(function (id) {
          var r = st.log[id];
          if (r.st !== 't' || !r.r) return;
          var k = r.k || Z.key(r.t), m = findMed(st, r.m);
          if (k < fromK || k > toK || !m) return;
          notes.push({ k: k, t: r.t, m: r.m, name: m.name, text: r.r });
        });
        notes.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : (a.t || 0) - (b.t || 0); });
      }
      missedList.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : a.h - b.h; });
      var weeks = adherenceSeries(st, fromK, toK, now, Z, null, 'w');
      return { from: fromK, to: toK, days: diffDays(toK, fromK) + 1, made: now, h12: h12, overall: overall, pct: pct(overall), med: median(deltas),
        meds: meds, prn: prn, weeks: weeks, missed: missedList, notes: notes, early: st.cfg.early, late: st.cfg.late };
    }
    function pctText(p) { return p == null ? '–' : Math.round(p * 100) + '%'; }
    function mdCell(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n+/g, ' '); }
    function signedMin(d) { return d == null ? '–' : (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(Math.round(d)) + ' min'; }
    function reportMd(rep) {
      var L = [], h12 = rep.h12;
      var byId = {};
      rep.meds.forEach(function (m) { byId[m.id] = m; });
      L.push('## Medication report · ' + fmtRange(rep.from, rep.to));
      L.push('');
      L.push('_From my Meds & Doses log on ' + fmtMD(LOCAL.key(rep.made), true) + ' — a personal record, not medical advice._');
      L.push('');
      var o = rep.overall;
      if (o.final) {
        L.push('**Adherence:** ' + pctText(rep.pct) + ' — ' + o.taken + ' of ' + o.final + ' scheduled doses taken' +
          (o.missed ? ' · ' + o.missed + ' missed' : '') + (o.skipped ? ' · ' + o.skipped + ' skipped' : '') +
          (o.taken ? ' · ' + Math.round(o.on / o.taken * 100) + '% on time (within ' + rep.early + ' min early / ' + rep.late + ' min late)' : ''));
        L.push('');
      }
      var sched = rep.meds.filter(function (m) { return !m.prn || m.tally.final; });
      if (rep.meds.length) {
        L.push('### Medications');
        L.push('');
        L.push('| Medication | Schedule | Instructions | Adherence |');
        L.push('|:--|:--|:--|--:|');
        rep.meds.forEach(function (m) {
          var sch = m.sched + m.changes.map(function (c) { return ' (from ' + fmtMD(c.f) + ': ' + c.text + ')'; }).join('');
          var dates = m.end ? ' · ' + fmtMD(m.start) + ' – ' + fmtMD(m.end) : m.start > rep.from ? ' · since ' + fmtMD(m.start) : '';
          L.push('| ' + mdCell(m.name + (m.kind === 'sup' ? ' (supplement)' : m.kind === 'otc' ? ' (OTC)' : '')) + ' | ' + mdCell(sch + dates) + ' | ' + mdCell(m.instr || '–') + ' | ' +
            (m.tally.final ? pctText(m.pct) + ' (' + m.tally.taken + '/' + m.tally.final + ')' : m.prn ? 'as needed' : '–') + ' |');
        });
        L.push('');
        var det = rep.meds.filter(function (m) { return m.pr || m.ph || m.rx; });
        if (det.length) {
          L.push('| Medication | Prescriber | Pharmacy | Rx # |');
          L.push('|:--|:--|:--|:--|');
          det.forEach(function (m) { L.push('| ' + mdCell(m.name) + ' | ' + mdCell(m.pr || '–') + ' | ' + mdCell(m.ph || '–') + ' | ' + mdCell(m.rx || '–') + ' |'); });
          L.push('');
        }
      }
      if (sched.some(function (m) { return m.tally.taken; })) {
        L.push('### Dose timing');
        L.push('');
        L.push('| Medication | Taken | On time | Early | Late | Typical |');
        L.push('|:--|--:|--:|--:|--:|--:|');
        sched.forEach(function (m) {
          var t = m.tally;
          if (!t.taken) return;
          L.push('| ' + mdCell(m.name) + ' | ' + t.taken + ' | ' + t.on + ' | ' + t.early + ' | ' + t.late + ' | ' + signedMin(m.med) + ' |');
        });
        L.push('');
      }
      if (rep.prn.length) {
        L.push('### As-needed use');
        L.push('');
        L.push('| Medication | Doses | Total | Days used | Most in 24 h | Limit | Too soon | Over limit |');
        L.push('|:--|--:|--:|--:|--:|--:|--:|--:|');
        rep.prn.forEach(function (p) {
          L.push('| ' + mdCell(p.name) + ' | ' + p.doses + ' | ' + amount(p.form, p.total) + ' | ' + p.days + ' of ' + rep.days + ' | ' + amount(p.form, p.most) + ' | ' +
            (p.max ? amount(p.form, p.max) : '–') + (p.gap ? ', ' + fmtDur(p.gap * MIN) + ' apart' : '') + ' | ' + (p.gap ? p.soon : '–') + ' | ' + (p.max ? p.over : '–') + ' |');
        });
        L.push('');
      }
      if (rep.weeks.length > 1 && o.final) {
        L.push('### Week by week');
        L.push('');
        L.push('| Week of | Taken | Scheduled | Adherence |');
        L.push('|:--|--:|--:|--:|');
        rep.weeks.forEach(function (w) { if (w.final) L.push('| ' + fmtMD(w.k) + ' | ' + w.taken + ' | ' + w.final + ' | ' + pctText(w.pct) + ' |'); });
        L.push('');
      }
      if (rep.missed.length) {
        L.push('### Missed and skipped doses');
        L.push('');
        var show = rep.missed.slice(-30);
        if (rep.missed.length > show.length) L.push('_The last ' + show.length + ' of ' + rep.missed.length + '._');
        show.forEach(function (x) {
          var m = byId[x.m];
          L.push('- ' + fmtDay(x.k) + ' ' + fmtMin(x.h, h12) + ' · ' + (m ? m.name : 'Medication') + ' — ' + (x.s === 'missed' ? 'missed' : 'skipped' + (x.r ? ': ' + x.r.replace(/\s+/g, ' ') : '')));
        });
        L.push('');
      }
      if (rep.notes.length) {
        L.push('### Notes');
        L.push('');
        rep.notes.forEach(function (n) { L.push('- ' + (n.k ? fmtMD(n.k) + ' · ' : '') + n.name + ': ' + n.text.replace(/\s+/g, ' ')); });
        L.push('');
      }
      if (!rep.meds.length) L.push('_No medications in this period._');
      return L.join('\n').replace(/\n+$/, '');
    }

    // Where a block lands in the note: on the cursor's line when it is blank, else after it,
    // with a blank line on either side → { from, to, insert, cursor }.
    function insertPlan(lineText, lineFrom, lineTo, prevText, nextText, block) {
      var blank = function (s) { return s != null && !/\S/.test(s); };
      if (blank(lineText)) {
        var pre = prevText != null && !blank(prevText) ? '\n' : '';
        var post = nextText != null && !blank(nextText) ? '\n' : '';
        return { from: lineFrom, to: lineTo, insert: pre + block + post, cursor: pre.length + block.length };
      }
      var tail = nextText != null && !blank(nextText) ? '\n' : '';
      return { from: lineTo, to: lineTo, insert: '\n\n' + block + tail, cursor: 2 + block.length };
    }

    return {
      DAY: DAY, HOUR: HOUR, MIN: MIN, KEEP_DAYS: KEEP_DAYS, BUDGET: BUDGET, MAX_MEDS: MAX_MEDS, MAX_TIMES: MAX_TIMES, MAX_STEPS: MAX_STEPS,
      FORMS: FORMS, FORM_ORDER: FORM_ORDER, KINDS: KINDS, COLORS: COLORS, COLOR_ORDER: COLOR_ORDER, SHAPES: SHAPES, SHAPE_ORDER: SHAPE_ORDER,
      UNITS: UNITS, INSTR: INSTR, INSTR_ORDER: INSTR_ORDER, SKIP_REASONS: SKIP_REASONS, TYPES: TYPES, TYPE_ORDER: TYPE_ORDER, DOW: DOW, MON: MON,
      toMs: toMs, fromMs: fromMs, isKey: isKey, addDays: addDays, diffDays: diffDays, dow: dow, weekStart: weekStart, monthStart: monthStart, nextMonth: nextMonth,
      localKey: localKey, zone: zone, LOCAL: LOCAL, validZone: validZone, offsetMin: offsetMin, zoneLabel: zoneLabel,
      fmtMin: fmtMin, parseHM: parseHM, fmtDay: fmtDay, fmtMD: fmtMD, fmtRange: fmtRange, fmtDur: fmtDur, fmtNum: fmtNum, round2: round2,
      unitWord: unitWord, amount: amount, cleanText: cleanText, cleanNote: cleanNote,
      normTimes: normTimes, normSched: normSched, sameSched: sameSched, schedAt: schedAt, curSched: curSched, isPrn: isPrn, taperStep: taperStep, taperEnd: taperEnd,
      slotsOn: slotsOn, slotId: slotId, parseId: parseId, parseRec: parseRec, serRec: serRec, parseFill: parseFill, serFill: serFill,
      emptyState: emptyState, normMed: normMed, normalize: normalize, prune: prune, serialize: serialize, same: same, merge: merge,
      findMed: findMed, makeMed: makeMed, addMed: addMed, updateMed: updateMed, removeMed: removeMed, setArchived: setArchived, setCfg: setCfg, hasRecords: hasRecords,
      take: take, skip: skip, snooze: snooze, clearRec: clearRec, restoreRec: restoreRec, takePrn: takePrn, editRec: editRec, addFill: addFill, removeFill: removeFill,
      expand: expand, missAt: missAt, status: status, isFinal: isFinal, timing: timing, liveRec: liveRec, dayView: dayView, tallies: tallies, sumTallies: sumTallies,
      emptyTally: emptyTally, pct: pct, adherenceSeries: adherenceSeries, timingPoints: timingPoints, median: median,
      takenRecs: takenRecs, prnCheck: prnCheck, rolling24: rolling24, maxIn24: maxIn24, prnDaily: prnDaily,
      fillsOf: fillsOf, onHand: onHand, lastFill: lastFill, supplySeries: supplySeries, forecast: forecast, refillDue: refillDue,
      dueReminders: dueReminders, nextReminder: nextReminder, refillReminders: refillReminders, bgWanted: bgWanted,
      medLabel: medLabel, timesText: timesText, daysText: daysText, schedText: schedText, instrText: instrText,
      report: report, reportMd: reportMd, pctText: pctText, signedMin: signedMin, insertPlan: insertPlan,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined' || window.__cadeMeds) return;

  // =========================================================================
  // Data and background reminders. The widget itself is registered by the
  // boot file, meds.js, which loads this file.
  // =========================================================================
  var Cade = window.Cade, boot = window.__cadeMedsBoot;
  var BASE = (boot && boot.base) || (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/meds/';
  var NAME = 'Meds & Doses', ICON = '💊';
  var SHADOW_KEY = 'cade-meds-shadow';
  var LOCAL_KEY = 'cade-meds-local';   // this device: { zone, fired, ask, travel, view, … }
  var FLAG_KEY = 'cade-meds-bg';       // read by meds.js at start: { on: 1, at: ms the core is next needed, z: zone } | { on: 0 }
  var MAX_WAIT = 6 * 3600e3;

  var blob = null, state = null, local = null, subs = [], rev = 0;
  var remT = 0, flushT = 0, dirty = false, bgOn = false;

  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2200); } catch (e) {} }
  // in the panel's status bar when it's in view, else an app toast
  function say(m, ms) { if (!(api.ui && api.ui.say(m, ms))) toast(m, 'info', ms); }
  function deviceZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function zoneNow() { return Model.zone(state ? state.cfg.tz : ''); }
  function h12() {
    try {
      var o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      return o.hourCycle ? o.hourCycle === 'h12' || o.hourCycle === 'h11' : !!o.hour12;
    } catch (e) { return true; }
  }

  // ---- device-local state ------------------------------------------------------------
  function loadLocal() {
    var l = null;
    try { l = JSON.parse(Cade.store.get(LOCAL_KEY) || 'null'); } catch (e) {}
    var o = { zone: '', fired: {}, ask: 0, travel: null, view: 'today', notes: 1 };
    if (l && typeof l === 'object') {
      if (typeof l.zone === 'string') o.zone = l.zone.slice(0, 64);
      if (l.ask === 1) o.ask = 1;
      if (typeof l.view === 'string' && /^(today|meds|history|charts|report)$/.test(l.view)) o.view = l.view;
      if (l.notes === 0) o.notes = 0;
      if (l.travel && typeof l.travel === 'object' && typeof l.travel.from === 'string' && typeof l.travel.to === 'string') o.travel = { from: l.travel.from, to: l.travel.to };
      if (l.fired && typeof l.fired === 'object') {
        var cutoff = Date.now() - 3 * 864e5;
        for (var k in l.fired) if (Object.prototype.hasOwnProperty.call(l.fired, k) && +l.fired[k] > cutoff) o.fired[k] = +l.fired[k];
      }
    }
    local = o;
  }
  function saveLocal() { try { Cade.store.set(LOCAL_KEY, JSON.stringify(local)); } catch (e) {} }

  // ---- synced blob + local shadow --------------------------------------------------------
  function load() {
    var now = Date.now(), shadow = null;
    blob = Cade.syncedBlob('meds', { onChange: onRemote });
    var cur = Model.normalize(blob.get(), now);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, now), cur) : cur;
    // A remote copy replaced this device's data while the widget wasn't loaded: put the local edits back.
    if (shadow && !Model.same(state, cur)) { dirty = true; flush(); }
  }
  function flush() {
    clearTimeout(flushT); flushT = 0;
    if (!dirty || !state) return;
    dirty = false;
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {}
  }
  // After any edit: count a revision (the panel caches on it), write soon, re-arm reminders.
  function commit() {
    rev++;
    dirty = true;
    clearTimeout(flushT);
    flushT = setTimeout(flush, 350);
    rearm();
    clearHandledAlerts();
  }
  function onRemote(data) {
    var remote = Model.normalize(data, Date.now());
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote);
    rev++;
    if (!Model.same(state, remote)) { dirty = true; flush(); }
    else { try { Cade.store.set(SHADOW_KEY, JSON.stringify(Model.serialize(state))); } catch (e) {} }
    rearm();
    emit('remote');
  }
  function emit(why) { subs.slice().forEach(function (fn) { try { fn(why); } catch (e) { console.warn(e); } }); }
  function onChange(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }

  // ---- travel: the device's zone changed ------------------------------------------------------
  // Until the person chooses, doses keep following the schedule's zone setting (floating = the
  // new local clock). "Keep interval timing" pins the schedule to the zone it ran in before.
  function scheduled() { return state.meds.some(function (m) { return !m.arch && Model.curSched(m, Model.LOCAL.key(Date.now())).t !== 'prn'; }); }
  function checkZone() {
    var cur = deviceZone();
    if (!cur || !state) return;
    if (!local.zone) { local.zone = cur; saveLocal(); return; }
    if (local.zone === cur) return;
    var now = Date.now(), prev = local.zone;
    local.zone = cur;
    if (state.cfg.tz && state.cfg.tz === cur) {
      // back in the zone the schedule was pinned to: following the clock is the same thing now
      Model.setCfg(state, { tz: '' }, nowS());
      local.travel = null;
      saveLocal();
      commit();
      say('Back on ' + Model.zoneLabel(cur) + ' time — doses follow the clock again', 4000);
      emit('zone');
      return;
    }
    var from = state.cfg.tz || prev;
    var sameClock = Model.offsetMin(from, now) === Model.offsetMin(cur, now) && Model.offsetMin(from, now + 182 * 864e5) === Model.offsetMin(cur, now + 182 * 864e5);
    local.travel = sameClock || !scheduled() ? null : { from: from, to: cur };
    saveLocal();
    if (local.travel) {
      // with the panel in view its banner asks; otherwise a nudge to open it
      if (!(api.ui && api.ui.isOpen())) toast('Your time zone changed — open ' + NAME + ' to choose how doses follow', 'info', 6000);
      emit('zone');
    }
  }
  function resolveTravel(keepInterval) {
    var t = local.travel;
    local.travel = null;
    saveLocal();
    if (t && keepInterval) { Model.setCfg(state, { tz: t.from }, nowS()); commit(); }
    else if (t && state.cfg.tz) { Model.setCfg(state, { tz: '' }, nowS()); commit(); }
    else rearm();
    emit('zone');
  }

  // ---- reminders (only while the app is open) ----------------------------------------------------
  function notifyPerm() { try { return window.Notification ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; } }
  function askPermission() {
    local.ask = 1;
    saveLocal();
    try {
      var r = Notification.requestPermission(function () { emit('perm'); });
      if (r && r.then) r.then(function () { emit('perm'); }, function () { emit('perm'); });
    } catch (e) { emit('perm'); }
  }
  function reminderText(due, refills) {
    var hide = !!state.cfg.hide, hm = h12(), title, body = [], tag, line = '';
    if (due.length) {
      var late = due.every(function (d) { return d.kind === 'late'; });
      var fresh = function (d) { return d.kind === 'dose' && d.at === d.slot.p; };
      var same = due.every(function (d) { return fresh(d) && d.at === due[0].at; });
      var at = Model.fmtMin(Model.LOCAL.min(due[0].slot.p), hm);
      tag = 'cade-meds-dose';
      if (hide) {
        title = late ? 'A dose is still due' : 'Medication reminder';
        body.push(due.length === 1 ? 'A dose is due' + (fresh(due[0]) ? ' at ' + at : '') + '.' : due.length + ' doses are due.');
      } else {
        title = due.length === 1 ? (late ? 'Still due: ' : 'Time for ') + Model.medLabel(due[0].med) :
          late ? due.length + ' doses still due' : same ? 'Time for your ' + at + ' doses' : due.length + ' doses due';
        due.forEach(function (d) {
          var ins = d.med.ins.length ? ' · ' + Model.INSTR[d.med.ins[0]].toLowerCase() : '', t = Model.fmtMin(Model.LOCAL.min(d.slot.p), hm);
          body.push((due.length > 1 ? Model.medLabel(d.med) + ' — ' : '') + Model.amount(d.med.form, d.slot.q) + (fresh(d) ? ' at ' + t : ' (planned ' + t + ')') + ins);
        });
        // one line for the panel's status bar or a toast
        if (due.length > 1) line = title + ' — ' + due.map(function (d) { return d.med.name; }).join(', ');
      }
    }
    if (refills.length) {
      tag = tag || 'cade-meds-refill';
      if (!title) title = hide ? 'A medication is running low' : 'Refill soon: ' + refills.map(function (r) { return r.med.name; }).join(', ');
      if (!hide) refills.forEach(function (r) { body.push(r.med.name + ' — ' + (r.fc.days === 0 ? 'runs out today' : r.fc.days + ' day' + (r.fc.days === 1 ? '' : 's') + ' left')); });
      else if (!due.length) body.push('Open ' + NAME + ' to see which.');
    }
    return { title: title, body: body.join('\n'), tag: tag, line: line };
  }
  // A system notification. Pages on Chrome for Android can't construct one, so it goes through the
  // service worker when there is one, else the constructor; onFail runs if neither works.
  function sysNotify(title, opts, onOpen, onFail) {
    function direct() {
      try {
        var n = new Notification(title, opts);
        n.onclick = function () { try { window.focus(); } catch (x) {} onOpen(); try { n.close(); } catch (x) {} };
      } catch (e) { onFail(); }
    }
    var sw = navigator.serviceWorker;
    if (!sw) return direct();
    (sw.controller ? sw.ready : sw.getRegistration()).then(function (reg) {
      if (reg && reg.showNotification) return reg.showNotification(title, opts);
      direct();
    }).catch(direct);
  }
  // The shared alert card (chime, repeats until acknowledged), when the app has one.
  // Raised cards are remembered so checking the doses off anywhere (the panel, another
  // device) clears the card and its system notification.
  var raised = {};
  function raiseAlert(due, txt) {
    var CA = window.CadeAlerts, slots = due.map(function (d) { return d.slot; });
    if (!CA || typeof CA.raise !== 'function' || !slots.length) return false;
    try {
      var id = 'meds:' + slots.map(function (s) { return s.id; }).join(',');
      CA.raise({ id: id, icon: ICON, title: txt.title, body: txt.body, source: NAME, doneLabel: 'Mark taken',
        onDone: function () { delete raised[id]; mark(slots, 't', 0); },
        // CadeAlerts passes the snooze-until time (ms); a bare minute count is accepted too.
        onSnooze: function (v) {
          delete raised[id];
          v = +v;
          var min = v > 1e11 ? Math.max(1, Math.round((v - Date.now()) / 6e4)) : v > 0 ? v : 10;
          mark(slots, 'z', min);
        },
        onOpen: function () { open(true); } });
      raised[id] = slots;
      return true;
    } catch (e) { return false; }
  }
  function clearHandledAlerts() {
    var CA = window.CadeAlerts;
    if (!CA || typeof CA.clear !== 'function' || !state) return;
    Object.keys(raised).forEach(function (id) {
      var open = raised[id].some(function (sl) { var r = Model.liveRec(state, sl.id); return !(r && (r.st === 't' || r.st === 's')); });
      if (!open) { delete raised[id]; try { CA.clear(id); } catch (e) {} }
    });
  }
  // From an alert card: take (now) or snooze the doses it named, unless they were dealt with since.
  function mark(slots, st, min) {
    var now = Date.now(), ns = nowS(), n = 0;
    slots.forEach(function (sl) {
      var r = Model.liveRec(state, sl.id);
      if (r && (r.st === 't' || r.st === 's')) return;
      if (st === 't') Model.take(state, sl, now, sl.q, '', ns); else Model.snooze(state, sl, now + min * 6e4, ns);
      n++;
    });
    if (n) { commit(); emit('alert'); }
  }
  function writeFlag(on, at) {
    var f = JSON.stringify(on ? { on: 1, at: Math.round(at), z: deviceZone() } : { on: 0 });
    try { if (Cade.store.get(FLAG_KEY) !== f) Cade.store.set(FLAG_KEY, f); } catch (e) {}
  }
  function flagOn() { try { return !!JSON.parse(Cade.store.get(FLAG_KEY) || 'null').on; } catch (e) { return false; } }
  function fromK() { return Model.addDays(Model.LOCAL.key(Date.now()), -2); }
  function checkReminders() {
    clearTimeout(remT); remT = 0;
    if (!state || !bgOn) return;
    checkZone();
    var now = Date.now(), z = zoneNow(), hr = new Date(now).getHours(), missed = false;
    // another tab of the app may have shown these already: read the shared fired list fresh
    try { var l = JSON.parse(Cade.store.get(LOCAL_KEY) || 'null'); if (l && l.fired) for (var k in l.fired) if (!local.fired[k]) local.fired[k] = +l.fired[k]; } catch (e) {}
    // refill nudges wait for daytime; doses don't
    var due = Model.dueReminders(state, now, local.fired, z), refills = hr >= 8 && hr < 21 ? Model.refillReminders(state, now, local.fired, z) : [];
    if (due.length || refills.length) {
      var txt = reminderText(due, refills), shown = false;
      var line = '💊 ' + (txt.line || txt.title + (txt.body ? ' — ' + txt.body.split('\n')[0] : ''));
      var inApp = function () { return !!(api.ui && api.ui.notify(line)) || (!document.hidden && (toast(line, 'info', 9000), true)); };
      var alerted = shown = raiseAlert(due, txt);
      if (notifyPerm() === 'granted') {
        sysNotify('💊 ' + txt.title, { body: txt.body, tag: txt.tag, renotify: true, data: { url: window.location.href.split('#')[0] } },
          function () { open(true); }, function () { if (!alerted) inApp(); });
        shown = true;
      }
      if (!shown) shown = inApp();
      // Nothing could be shown (a hidden tab without notifications): try again when it's visible.
      if (shown) {
        due.concat(refills).forEach(function (d) { local.fired[d.key] = now; });
        saveLocal();
        try { if (Cade.haptic) Cade.haptic(60); } catch (e) {}
        emit('reminder');
      } else missed = true;
    }
    var next = Model.nextReminder(state, now, z), at = Math.min(next || now + MAX_WAIT, now + MAX_WAIT);
    // the boot file loads the core again by then after a reload (at once if something is still unshown)
    writeFlag(1, missed ? now : at);
    remT = setTimeout(checkReminders, Math.max(1000, at - now + 400));
  }
  function onVis() { if (!document.hidden) checkReminders(); else flush(); }
  // Background work runs only while there is something to remind about.
  function rearm() {
    var want = !!(state && Model.bgWanted(state, fromK()));
    // checkReminders sets the time; until then a newly needed core is needed at once
    if (!want) writeFlag(0); else if (!flagOn()) writeFlag(1, Date.now());
    if (want && !bgOn) {
      bgOn = true;
      document.addEventListener('visibilitychange', onVis);
    } else if (!want && bgOn) {
      bgOn = false;
      document.removeEventListener('visibilitychange', onVis);
      clearTimeout(remT); remT = 0;
    }
    if (bgOn) {
      clearTimeout(remT);
      remT = setTimeout(checkReminders, 250);   // coalesce bursts of edits
    }
  }

  // ---- the panel (meds-ui.js, loaded on first open) ------------------------------------------------
  // The panel's stylesheet, resolved once it applies (or fails, or after 4 s): the panel is
  // drawn only after it, so it never shows unstyled. Not in the manifest's css (startup cost).
  function loadCss(id, file) {
    return new Promise(function (resolve) {
      var href = new URL(BASE + file, location.href).href;
      var l = document.getElementById(id) || [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (x) { return x.href === href; })[0];
      var t = setTimeout(resolve, 4000);
      var done = function () { clearTimeout(t); resolve(); };
      if (l) { if (l.sheet) done(); else { l.addEventListener('load', done); l.addEventListener('error', done); } return; }
      l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet'; l.href = href;
      l.onload = l.onerror = done;
      document.head.appendChild(l);
    });
  }
  var uiLoad = null;
  function loadUI() {
    if (api.ui) return Promise.resolve();
    if (uiLoad) return uiLoad;
    var css = loadCss('meds-css', 'meds.css');
    uiLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'meds-ui.js';
      s.async = true;
      s.onload = function () { api.ui ? resolve() : reject(new Error('ui missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).then(function () { return css; }).catch(function (e) { uiLoad = null; throw e; });
    return uiLoad;
  }
  function open(keep) {
    if (!state) load();
    loadUI().then(function () { api.ui.open(keep === true); }, function () { toast('Couldn’t load ' + NAME + ' — check the connection', 'error', 3000); });
  }
  function close() { if (api.ui) api.ui.close(); }

  var api = {
    Model: Model, base: BASE, name: NAME, icon: ICON, open: open, close: close,
    state: function () { return state; },
    rev: function () { return rev; },
    commit: commit, flush: flush,
    local: function () { return local; }, saveLocal: saveLocal,
    onChange: onChange, emit: emit,
    h12: h12, zone: zoneNow, deviceZone: deviceZone,
    checkZone: checkZone, resolveTravel: resolveTravel,
    notifyPerm: notifyPerm, askPermission: askPermission, sysNotify: sysNotify,
    checkReminders: checkReminders,
    ui: null,
  };
  window.__cadeMeds = api;

  loadLocal();
  load();
  rearm();
  window.addEventListener('pagehide', flush);
})();
