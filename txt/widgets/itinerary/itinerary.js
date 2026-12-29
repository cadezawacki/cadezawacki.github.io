/* Itinerary for Cade.txt — day-by-day trip plans with times, bookings,
 * addresses and map links, alternative plans and proposals you can compare,
 * vote on and choose, a budget with settle-up, and a "today" mode.
 *
 * Trips hold PLANS. The trip's main plan is what Today, exports and the
 * budget default to; the others are proposals ("Plan B: mountains") until one
 * is chosen, which archives the rest. Inside a plan, a PROPOSAL GROUP offers
 * alternative OPTIONS for one day or a time slot; choosing an option moves its
 * items into the plan and archives the other options. Options are stored as
 * plans with a group id (`g`), so items, metrics and comparisons work the same.
 *
 * Times: an item stores LOCAL wall times plus IANA zones — start `d s z`,
 * end `ed e ez` — exactly as on a ticket. Instants come from Intl (no tz
 * data shipped): wallToUtc() picks the first occurrence of an ambiguous
 * fall-back time and moves a spring-forward gap time forward. When an item
 * has an end time but no end date, the end is the first instant at or after
 * the start (d−1 … d+2), so overnight flights and date-line crossings just
 * work. A day is the item's local start date; lodging and other multi-day
 * items also show on the days they span (stay) and end on (check-out,
 * arrival, drop-off).
 *
 * Storage: Cade.syncedBlob('itinerary') (core: whole-blob last-write-wins),
 * so this module merges per entity: trips, travelers, plans, groups, items
 * and votes each carry an edit time `u` (ms); the newest copy wins and
 * deletions leave tombstones in `gone` (kept 180 days). Merging a newer
 * remote copy pushes back only if it added something. Attachments are file
 * bytes in Cade.idbStore on the device that added them (only their names
 * sync). The blob is compact (short keys, empty fields dropped) and the UI
 * shows its size against the 256 KB sync cap. Blob shape (v1):
 *   { v: 1,
 *     trips:  [ { id, n, dst, d0, d1, tz, cur, em, col, main, nt, u, c,
 *                 ppl: [ { id, n, col, u } ] } ],
 *     plans:  [ { id, t, n, o, a, g, src, nt, u } ],       g: group id for an option
 *     groups: [ { id, t, p, n, d, s, e, win, u } ],        a proposal for a day / slot of plan p
 *     items:  [ { id, t, p, k, ti, d, s, z, ed, e, ez, l: { n, a, o }, l2, cf, no,
 *                 c, pb, sp: [ids], ln: [urls], at: [ { id, n, s, y } ], nt, o, src, u } ],
 *     votes:  [ [ setId, personId, [ranked option ids], u ] ],   setId: trip id (plans) or group id
 *     gone:   { <id>: ms } }
 *
 * Map links: OpenStreetMap search URLs and geo: / maps app URLs (no keys).
 * Coordinates: optional Open-Meteo geocoding (keyless, CORS) on request —
 * "Geocoding by Open-Meteo.com" (CC BY 4.0, data from GeoNames CC BY 4.0).
 *
 * The Model below is DOM-free and unit-tested by itinerary.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5, MIN = 6e4, HOUR = 36e5;
    var GONE_KEEP = 180 * DAY;
    var MAX_TRIPS = 200, MAX_PLANS = 600, MAX_GROUPS = 400, MAX_ITEMS = 6000, MAX_PPL = 24, MAX_DAYS = 90, MAX_VOTES = 4000;
    var SYNC_CAP = 256 * 1024;
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var HM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
    var CUR_RE = /^[A-Z]{3}$/;
    var hasOwn = Object.prototype.hasOwnProperty;
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var PALETTE = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple', 'neutral'];

    var KINDS = ['flight', 'train', 'bus', 'car', 'lodging', 'activity', 'meal', 'transit', 'note'];
    // move: has a from → to; def: assumed minutes when there's no end time
    var KIND = {
      flight:   { label: 'Flight', icon: '✈️', col: 'blue', cat: 'transport', move: 1, def: 120, endWord: 'Arrive' },
      train:    { label: 'Train', icon: '🚆', col: 'purple', cat: 'transport', move: 1, def: 120, endWord: 'Arrive' },
      bus:      { label: 'Bus', icon: '🚌', col: 'teal', cat: 'transport', move: 1, def: 90, endWord: 'Arrive' },
      car:      { label: 'Car or rental', icon: '🚗', col: 'orange', cat: 'transport', move: 1, def: 120, endWord: 'Drop-off' },
      lodging:  { label: 'Lodging', icon: '🏨', col: 'pink', cat: 'lodging', def: 0, endWord: 'Check-out' },
      activity: { label: 'Activity', icon: '🎟️', col: 'green', cat: 'activities', def: 90, endWord: 'Ends' },
      meal:     { label: 'Meal or reservation', icon: '🍽️', col: 'amber', cat: 'food', def: 75, endWord: 'Ends' },
      transit:  { label: 'Transit', icon: '🚇', col: 'neutral', cat: 'transport', move: 1, def: 30, endWord: 'Arrive' },
      note:     { label: 'Note', icon: '📝', col: 'neutral', cat: 'other', def: 0, endWord: 'Ends' },
    };
    var CATS = [
      { id: 'transport', label: 'Transport', col: 'blue' },
      { id: 'lodging', label: 'Lodging', col: 'pink' },
      { id: 'food', label: 'Food', col: 'amber' },
      { id: 'activities', label: 'Activities', col: 'green' },
      { id: 'other', label: 'Other', col: 'neutral' },
    ];
    var FREE_MIN = 120, TIGHT_MIN = 15, BOARD_MIN = 60;   // free-time block, tight connection, boarding buffer (minutes)
    var DAY_FROM = 8 * 60, DAY_TO = 22 * 60;              // free time only counts between 08:00 and 22:00 local

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }

    // ---- day keys ('YYYY-MM-DD', arithmetic through UTC so DST never shifts a day) ----
    function keyMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
      var t = Date.UTC(y, mo - 1, d);
      return new Date(t).getUTCDate() === d ? t : NaN;
    }
    function msKey(t) {
      var d = new Date(t);
      return pad4(d.getUTCFullYear()) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function isKey(k) { return !isNaN(keyMs(k)); }
    function isHM(s) { return typeof s === 'string' && HM_RE.test(s); }
    function addDays(k, n) { return msKey(keyMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((keyMs(a) - keyMs(b)) / DAY); }
    function hmMin(s) { var m = HM_RE.exec(s || ''); return m ? +m[1] * 60 + +m[2] : NaN; }
    function minHM(n) { n = ((Math.round(n) % 1440) + 1440) % 1440; return p2(Math.floor(n / 60)) + ':' + p2(n % 60); }
    function localKey(d) { return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }

    // ---- time zones (Intl; formatters cached per zone) ----
    var fmtCache = {}, abbrCache = {};
    function dtf(tz) {
      if (typeof tz !== 'string' || !tz || tz.length > 64) return null;
      if (own(fmtCache, tz)) return fmtCache[tz];
      var f = null;
      try {
        f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      } catch (e) { f = null; }
      fmtCache[tz] = f;
      return f;
    }
    function isZone(tz) { return !!dtf(tz); }
    // Minutes east of UTC that `tz` is at instant `ms`.
    function offsetAt(tz, ms) {
      var f = dtf(tz);
      if (!f || !isFinite(ms)) return 0;
      var parts = f.formatToParts(new Date(ms)), v = {};
      for (var i = 0; i < parts.length; i++) v[parts[i].type] = parts[i].value;
      var wall = Date.UTC(+v.year, +v.month - 1, +v.day, (+v.hour) % 24, +v.minute, +v.second);
      return Math.round((wall - Math.floor(ms / 1000) * 1000) / MIN);
    }
    // A local wall time ('YYYY-MM-DD', 'HH:MM') in `tz` → UTC ms. An ambiguous
    // time (clocks fell back) is its first occurrence; a time in a gap (clocks
    // sprang forward) keeps the earlier offset, landing just after the gap.
    var w2u = {}, w2uN = 0;
    function wallToUtc(dk, hm, tz) {
      var ck = dk + ' ' + hm + ' ' + tz;
      if (own(w2u, ck)) return w2u[ck];
      if (w2uN > 4000) { w2u = {}; w2uN = 0; }
      w2uN++;
      return (w2u[ck] = wallToUtc0(dk, hm, tz));
    }
    function wallToUtc0(dk, hm, tz) {
      var t = keyMs(dk), mm = hm ? hmMin(hm) : 0;
      if (isNaN(t) || isNaN(mm)) return NaN;
      if (!dtf(tz)) tz = 'UTC';
      var wall = t + mm * MIN;
      var o1 = offsetAt(tz, wall - DAY), o2 = offsetAt(tz, wall + DAY);
      var c1 = wall - o1 * MIN, c2 = wall - o2 * MIN;
      var ok1 = offsetAt(tz, c1) === o1, ok2 = offsetAt(tz, c2) === o2;
      if (ok1 && ok2) return Math.min(c1, c2);
      if (ok1) return c1;
      if (ok2) return c2;
      return c1;
    }
    // UTC ms → local wall time in `tz`.
    function utcToWall(ms, tz) {
      if (!dtf(tz)) tz = 'UTC';
      var off = offsetAt(tz, ms), w = new Date(ms + off * MIN);
      return { d: msKey(w.getTime()), t: p2(w.getUTCHours()) + ':' + p2(w.getUTCMinutes()), min: w.getUTCHours() * 60 + w.getUTCMinutes(), off: off };
    }
    function fmtOffset(min) {
      var s = min < 0 ? '−' : '+', a = Math.abs(min);
      return 'UTC' + s + p2(Math.floor(a / 60)) + (a % 60 ? ':' + p2(a % 60) : '');
    }
    // Short zone name at an instant ("EST", "GMT+1"); falls back to the UTC offset.
    function zoneAbbr(tz, ms) {
      if (!dtf(tz)) return '';
      var f = abbrCache[tz];
      if (f === undefined) {
        try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short', hour: 'numeric' }); } catch (e) { f = null; }
        abbrCache[tz] = f;
      }
      if (f) {
        try {
          var p = f.formatToParts(new Date(ms));
          for (var i = 0; i < p.length; i++) if (p[i].type === 'timeZoneName') return p[i].value;
        } catch (e) {}
      }
      return fmtOffset(offsetAt(tz, ms));
    }
    // The last path segment, readable: "America/Los_Angeles" → "Los Angeles".
    function zoneCity(tz) { return String(tz || '').split('/').pop().replace(/_/g, ' '); }

    // ---- formatting ----
    function fmtDay(k, opts) {
      var t = keyMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t), o = opts || {};
      return (o.noDow ? '' : DOW[d.getUTCDay()] + ' ') + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (o.year ? ' ' + d.getUTCFullYear() : '');
    }
    function fmtRange(a, b) {
      var ta = keyMs(a), tb = keyMs(b);
      if (isNaN(ta)) return '';
      if (isNaN(tb) || a === b) return fmtDay(a, { year: true });
      var da = new Date(ta), db = new Date(tb);
      if (da.getUTCFullYear() !== db.getUTCFullYear()) return fmtDay(a, { noDow: true, year: true }) + ' – ' + fmtDay(b, { noDow: true, year: true });
      if (da.getUTCMonth() !== db.getUTCMonth()) return da.getUTCDate() + ' ' + MON[da.getUTCMonth()] + ' – ' + db.getUTCDate() + ' ' + MON[db.getUTCMonth()] + ' ' + db.getUTCFullYear();
      return da.getUTCDate() + '–' + db.getUTCDate() + ' ' + MON[db.getUTCMonth()] + ' ' + db.getUTCFullYear();
    }
    function fmtTime(hm, h12) {
      var n = hmMin(hm);
      if (isNaN(n)) return '';
      if (!h12) return hm;
      var h = Math.floor(n / 60), m = n % 60;
      return (h % 12 || 12) + ':' + p2(m) + (h < 12 ? ' am' : ' pm');
    }
    function fmtDur(min) {
      min = Math.round(min);
      if (!isFinite(min)) return '';
      var neg = min < 0;
      min = Math.abs(min);
      var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60, out = [];
      if (d) out.push(d + 'd');
      if (h) out.push(h + 'h');
      if (m || !out.length) out.push(m + 'm');
      return (neg ? '−' : '') + out.join(' ');
    }
    function fmtCountdown(ms) {
      if (!(ms > 0)) return 'now';
      var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
      if (d) return d + 'd ' + h + 'h';
      if (h) return h + 'h ' + p2(m) + 'm';
      return m + 'm ' + p2(x) + 's';
    }
    var moneyFmt = {};
    function curDigits(cur) {
      if (!CUR_RE.test(cur || '')) return 2;
      try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits; } catch (e) { return 2; }
    }
    function fmtMoney(minor, cur, opts) {
      cur = CUR_RE.test(cur || '') ? cur : 'USD';
      var dg = curDigits(cur), o = opts || {}, v = (minor || 0) / Math.pow(10, dg);
      var key = cur + (o.whole ? 'w' : '') + (o.locale || '');
      var f = moneyFmt[key];
      if (f === undefined) {
        try {
          f = new Intl.NumberFormat(o.locale || 'en-US', { style: 'currency', currency: cur, minimumFractionDigits: o.whole ? 0 : dg, maximumFractionDigits: o.whole ? 0 : dg });
        } catch (e) { f = null; }
        moneyFmt[key] = f;
      }
      if (f) return f.format(v);
      return cur + ' ' + v.toFixed(o.whole ? 0 : dg);
    }
    // "12.50", "12,50", "1,234.56", "1.234,56", "1,234,567", "€ 40" → minor units (NaN when unreadable).
    function parseMoney(s, cur) {
      var dg = curDigits(cur);
      s = String(s == null ? '' : s).replace(/[^\d.,\-]/g, '');
      if (!s) return 0;
      var neg = s.charAt(0) === '-';
      s = s.replace(/-/g, '');
      var dots = s.split('.').length - 1, coms = s.split(',').length - 1, intPart = s, frac = '';
      if (dots && coms) {                       // both: the later one is the decimal mark
        var dec = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
        intPart = s.slice(0, dec).replace(/[.,]/g, ''); frac = s.slice(dec + 1);
      } else if (dots + coms === 1) {           // one mark: "1,234" is thousands, "12,50" decimals
        var at = Math.max(s.indexOf('.'), s.indexOf(',')), tail = s.slice(at + 1);
        if (tail.length === 3 && dg !== 3 && at > 0) intPart = s.replace(/[.,]/g, '');
        else { intPart = s.slice(0, at); frac = tail; }
      } else if (dots + coms > 1) intPart = s.replace(/[.,]/g, '');   // "1.234.567"
      if (!/^\d*$/.test(intPart) || !/^\d*$/.test(frac)) return NaN;
      var v = Math.round(parseFloat((intPart || '0') + '.' + (frac || '0')) * Math.pow(10, dg));
      if (!isFinite(v) || v > 1e12) return NaN;
      return neg ? -v : v;
    }
    function fmtKm(km) {
      if (!(km >= 0)) return '';
      if (km < 1) return Math.round(km * 1000 / 10) * 10 + ' m';
      if (km < 10) return km.toFixed(1) + ' km';
      return Math.round(km).toLocaleString('en-US') + ' km';
    }

    // ---- sanitizers ----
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
      return cut(s, max || 2000);
    }
    function ts(v) { v = typeof v === 'number' ? Math.floor(v) : typeof v === 'string' ? Math.floor(+v) : 0; return v > 0 && isFinite(v) ? v : 0; }
    function okId(v) { return typeof v === 'string' && ID_RE.test(v); }
    function num(v, lo, hi) { v = +v; return isFinite(v) && v >= lo && v <= hi ? v : NaN; }
    function intMinor(v) { v = Math.round(+v); return isFinite(v) && Math.abs(v) <= 1e12 ? v : 0; }
    function cleanUrl(u) {
      u = cleanText(u, 600);
      if (!u) return '';
      if (!/^[a-z][a-z0-9+.-]*:/i.test(u) && /^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) u = 'https://' + u;
      return /^https?:\/\/[^\s]+$/i.test(u) ? u : '';
    }
    function cleanLoc(l) {
      if (l == null) return null;
      if (typeof l === 'string') l = { n: l };
      if (!isObj(l)) return null;
      var o = { n: cleanText(l.n, 200) }, a = num(l.a, -90, 90), lo = num(l.o, -180, 180);
      if (!isNaN(a) && !isNaN(lo) && l.a !== null && l.o !== null && l.a !== '' && l.o !== '') { o.a = Math.round(a * 1e5) / 1e5; o.o = Math.round(lo * 1e5) / 1e5; }
      return o.n || own(o, 'a') ? o : null;
    }
    function hasCoords(l) { return !!l && typeof l.a === 'number' && typeof l.o === 'number'; }

    // ---- state ----
    function emptyState() { return { v: 1, trips: {}, plans: {}, groups: {}, items: {}, votes: {}, gone: {} }; }

    function normPerson(p, seen) {
      if (!isObj(p) || !okId(p.id) || own(seen, p.id)) return null;
      seen[p.id] = 1;
      return { id: p.id, n: cleanText(p.n, 40) || 'Traveler', col: PALETTE.indexOf(p.col) !== -1 ? p.col : 'teal', u: ts(p.u) };
    }
    function normTrip(t) {
      if (!isObj(t) || !okId(t.id)) return null;
      var d0 = isKey(t.d0) ? t.d0 : '', d1 = isKey(t.d1) ? t.d1 : d0;
      if (!d0) return null;
      if (d1 < d0) d1 = d0;
      if (diffDays(d1, d0) > MAX_DAYS - 1) d1 = addDays(d0, MAX_DAYS - 1);
      var seen = {}, ppl = [];
      (Array.isArray(t.ppl) ? t.ppl : []).forEach(function (p) { if (ppl.length < MAX_PPL) { var q = normPerson(p, seen); if (q) ppl.push(q); } });
      return {
        id: t.id, n: cleanText(t.n, 80) || 'Trip', dst: cleanText(t.dst, 160), d0: d0, d1: d1,
        tz: isZone(t.tz) ? t.tz : 'UTC', cur: CUR_RE.test(t.cur || '') ? t.cur : 'USD',
        em: cleanText(t.em, 12) || '🧭', col: PALETTE.indexOf(t.col) !== -1 ? t.col : 'teal',
        main: okId(t.main) ? t.main : '', nt: cleanNote(t.nt, 2000), u: ts(t.u), c: ts(t.c), ppl: ppl,
      };
    }
    function normPlan(p) {
      if (!isObj(p) || !okId(p.id) || !okId(p.t)) return null;
      return { id: p.id, t: p.t, n: cleanText(p.n, 60) || 'Plan', o: isFinite(+p.o) ? +p.o : 0, a: p.a ? 1 : 0,
        g: okId(p.g) ? p.g : '', src: okId(p.src) ? p.src : '', nt: cleanNote(p.nt, 600), u: ts(p.u) };
    }
    function normGroup(g) {
      if (!isObj(g) || !okId(g.id) || !okId(g.t) || !okId(g.p) || !isKey(g.d)) return null;
      var s = isHM(g.s) ? g.s : '', e = s && isHM(g.e) ? g.e : '';
      return { id: g.id, t: g.t, p: g.p, n: cleanText(g.n, 60), d: g.d, s: s, e: e, win: okId(g.win) ? g.win : '', u: ts(g.u) };
    }
    function normItem(it) {
      if (!isObj(it) || !okId(it.id) || !okId(it.t) || !okId(it.p)) return null;
      var k = KINDS.indexOf(it.k) !== -1 ? it.k : 'activity';
      var d = isKey(it.d) ? it.d : '';
      var o = {
        id: it.id, t: it.t, p: it.p, k: k, ti: cleanText(it.ti, 120), d: d,
        s: d && isHM(it.s) ? it.s : '', z: isZone(it.z) ? it.z : '',
        ed: d && isKey(it.ed) && it.ed >= addDays(d, -1) && diffDays(it.ed, d) <= MAX_DAYS ? it.ed : '',
        e: d && isHM(it.e) ? it.e : '', ez: isZone(it.ez) ? it.ez : '',
        l: cleanLoc(it.l), l2: KIND[k].move ? cleanLoc(it.l2) : null,
        cf: cleanText(it.cf, 60), no: cleanText(it.no, 60), c: intMinor(it.c), pb: okId(it.pb) ? it.pb : '',
        sp: [], ln: [], at: [], nt: cleanNote(it.nt, 2000), o: isFinite(+it.o) ? +it.o : 0, src: okId(it.src) ? it.src : '', u: ts(it.u),
      };
      if (o.c < 0) o.c = 0;
      if (Array.isArray(it.sp)) it.sp.forEach(function (x) { if (okId(x) && o.sp.indexOf(x) === -1 && o.sp.length < MAX_PPL) o.sp.push(x); });
      if (Array.isArray(it.ln)) it.ln.forEach(function (x) { var u = cleanUrl(x); if (u && o.ln.indexOf(u) === -1 && o.ln.length < 6) o.ln.push(u); });
      if (Array.isArray(it.at)) it.at.forEach(function (a) {
        if (isObj(a) && okId(a.id) && o.at.length < 8) o.at.push({ id: a.id, n: cleanText(a.n, 80) || 'file', s: Math.max(0, Math.floor(+a.s) || 0), y: cleanText(a.y, 80) });
      });
      if (k === 'lodging' && o.ed && o.ed <= d) o.ed = '';
      return o;
    }

    // Raw (synced, possibly older/newer code, possibly hostile) → clean state.
    function normalize(raw, nowMs) {
      var st = emptyState(), now = nowMs || Date.now();
      if (!isObj(raw)) return st;
      if (isObj(raw.gone)) for (var g in raw.gone) if (own(raw.gone, g) && okId(g)) { var gt = ts(raw.gone[g]); if (gt && now - gt < GONE_KEEP) st.gone[g] = gt; }
      function take(arr, fn, into, max) {
        if (!Array.isArray(arr)) return;
        for (var i = 0; i < arr.length && Object.keys(into).length < max; i++) {
          var x = fn(arr[i]);
          if (!x || own(into, x.id)) continue;
          if (own(st.gone, x.id) && st.gone[x.id] >= x.u) continue;
          into[x.id] = x;
        }
      }
      take(raw.trips, normTrip, st.trips, MAX_TRIPS);
      take(raw.plans, normPlan, st.plans, MAX_PLANS);
      take(raw.groups, normGroup, st.groups, MAX_GROUPS);
      take(raw.items, normItem, st.items, MAX_ITEMS);
      if (Array.isArray(raw.votes)) raw.votes.forEach(function (v) {
        if (!Array.isArray(v) || !okId(v[0]) || !okId(v[1]) || !Array.isArray(v[2])) return;
        if (Object.keys(st.votes).length >= MAX_VOTES) return;
        var r = [];
        v[2].forEach(function (x) { if (okId(x) && r.indexOf(x) === -1 && r.length < 12) r.push(x); });
        st.votes[v[0] + '|' + v[1]] = { s: v[0], p: v[1], r: r, u: ts(v[3]) };
      });
      for (var tid in st.trips) if (own(st.trips, tid)) {
        var t = st.trips[tid];
        t.ppl = t.ppl.filter(function (p) { return !(own(st.gone, p.id) && st.gone[p.id] >= p.u); });
      }
      cascade(st);
      return st;
    }
    // Drop what hangs off something that no longer exists.
    function cascade(st) {
      var k;
      for (k in st.plans) if (own(st.plans, k) && !own(st.trips, st.plans[k].t)) delete st.plans[k];
      for (k in st.groups) if (own(st.groups, k)) { var g = st.groups[k]; if (!own(st.trips, g.t) || !own(st.plans, g.p)) delete st.groups[k]; }
      for (k in st.plans) if (own(st.plans, k) && st.plans[k].g && !own(st.groups, st.plans[k].g)) delete st.plans[k];
      for (k in st.items) if (own(st.items, k)) { var it = st.items[k]; if (!own(st.trips, it.t) || !own(st.plans, it.p)) delete st.items[k]; }
      for (k in st.votes) if (own(st.votes, k)) { var v = st.votes[k]; if (!own(st.trips, v.s) && !own(st.groups, v.s)) delete st.votes[k]; }
      // the main plan is never archived (two devices choosing at once): same rule everywhere, so all converge
      for (k in st.trips) if (own(st.trips, k)) { var m = st.trips[k].main; if (m && own(st.plans, m) && st.plans[m].a && !st.plans[m].g) st.plans[m].a = 0; }
    }

    // ---- serialize (compact: empty fields dropped, stable order) ----
    function sortedVals(o) { return Object.keys(o).sort().map(function (k) { return o[k]; }); }
    function compactLoc(l) { if (!l) return undefined; var o = { n: l.n }; if (hasCoords(l)) { o.a = l.a; o.o = l.o; } return o; }
    function serialize(st) {
      var out = { v: 1, trips: [], plans: [], groups: [], items: [], votes: [], gone: {} };
      sortedVals(st.trips).forEach(function (t) {
        var o = { id: t.id, n: t.n, d0: t.d0, d1: t.d1, tz: t.tz, cur: t.cur, em: t.em, col: t.col, u: t.u };
        if (t.dst) o.dst = t.dst;
        if (t.main) o.main = t.main;
        if (t.nt) o.nt = t.nt;
        if (t.c) o.c = t.c;
        o.ppl = t.ppl.map(function (p) { return { id: p.id, n: p.n, col: p.col, u: p.u }; });
        out.trips.push(o);
      });
      sortedVals(st.plans).forEach(function (p) {
        var o = { id: p.id, t: p.t, n: p.n, o: p.o, u: p.u };
        if (p.a) o.a = 1;
        if (p.g) o.g = p.g;
        if (p.src) o.src = p.src;
        if (p.nt) o.nt = p.nt;
        out.plans.push(o);
      });
      sortedVals(st.groups).forEach(function (g) {
        var o = { id: g.id, t: g.t, p: g.p, n: g.n, d: g.d, u: g.u };
        if (g.s) { o.s = g.s; if (g.e) o.e = g.e; }
        if (g.win) o.win = g.win;
        out.groups.push(o);
      });
      sortedVals(st.items).forEach(function (it) {
        var o = { id: it.id, t: it.t, p: it.p, k: it.k, ti: it.ti, o: it.o, u: it.u };
        ['d', 's', 'z', 'ed', 'e', 'ez', 'cf', 'no', 'pb', 'nt', 'src'].forEach(function (f) { if (it[f]) o[f] = it[f]; });
        if (it.c) o.c = it.c;
        if (it.l) o.l = compactLoc(it.l);
        if (it.l2) o.l2 = compactLoc(it.l2);
        if (it.sp.length) o.sp = it.sp.slice();
        if (it.ln.length) o.ln = it.ln.slice();
        if (it.at.length) o.at = it.at.map(function (a) { var x = { id: a.id, n: a.n, s: a.s }; if (a.y) x.y = a.y; return x; });
        out.items.push(o);
      });
      Object.keys(st.votes).sort().forEach(function (k) { var v = st.votes[k]; out.votes.push([v.s, v.p, v.r.slice(), v.u]); });
      Object.keys(st.gone).sort().forEach(function (k) { out.gone[k] = st.gone[k]; });
      return out;
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    function clone(st) { return normalize(serialize(st), Date.now()); }
    function sizeOf(st) { return JSON.stringify(serialize(st)).length; }
    // Drop tombstones older than the keep window.
    function prune(st, now) {
      for (var k in st.gone) if (own(st.gone, k) && now - st.gone[k] >= GONE_KEEP) delete st.gone[k];
    }

    // ---- merge: newest edit wins per entity; ties go to `remote` (b); tombstones win ties ----
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    function pick(a, b) { return !a ? b : !b ? a : a.u > b.u ? a : b; }
    function merge(local, remote) {
      var out = emptyState(), k;
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      function dead(x) { return own(out.gone, x.id) && out.gone[x.id] >= x.u; }
      ['trips', 'plans', 'groups', 'items'].forEach(function (coll) {
        var A = local[coll], B = remote[coll], ids = {};
        for (k in A) if (own(A, k)) ids[k] = 1;
        for (k in B) if (own(B, k)) ids[k] = 1;
        for (k in ids) {
          var a = own(A, k) ? A[k] : null, b = own(B, k) ? B[k] : null, w = copy(pick(a, b));
          if (dead(w)) continue;
          if (coll === 'trips' && !(a && b)) w.ppl = w.ppl.filter(function (p) { return !dead(p); });
          if (coll === 'trips' && a && b) {
            // travelers merge on their own: newest edit per person, tombstones drop
            var P = {}, order = [];
            a.ppl.concat(b.ppl).forEach(function (p) {
              if (!own(P, p.id)) order.push(p.id);
              P[p.id] = pick(own(P, p.id) ? P[p.id] : null, p);
            });
            var winOrder = w.ppl.map(function (p) { return p.id; });
            order.sort(function (x, y) {
              var ix = winOrder.indexOf(x), iy = winOrder.indexOf(y);
              return (ix === -1 ? 999 : ix) - (iy === -1 ? 999 : iy);
            });
            w.ppl = order.map(function (id) { return copy(P[id]); }).filter(function (p) { return !dead(p); }).slice(0, MAX_PPL);
          }
          out[coll][k] = w;
        }
      });
      var vk = {};
      for (k in local.votes) if (own(local.votes, k)) vk[k] = 1;
      for (k in remote.votes) if (own(remote.votes, k)) vk[k] = 1;
      for (k in vk) {
        var va = own(local.votes, k) ? local.votes[k] : null, vb = own(remote.votes, k) ? remote.votes[k] : null;
        out.votes[k] = copy(pick(va, vb));
      }
      cascade(out);
      return out;
    }

    // ---- lookups ----
    function vals(o) { var r = []; for (var k in o) if (own(o, k)) r.push(o[k]); return r; }
    function tripPlans(st, tid) {   // top-level plans (not options), by order
      return vals(st.plans).filter(function (p) { return p.t === tid && !p.g; }).sort(byOrder);
    }
    function byOrder(a, b) { return a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function mainPlan(st, tid) {
      var t = st.trips[tid];
      if (!t) return null;
      if (t.main && own(st.plans, t.main) && st.plans[t.main].t === tid && !st.plans[t.main].g) return st.plans[t.main];
      var ps = tripPlans(st, tid), open = ps.filter(function (p) { return !p.a; });
      return open[0] || ps[0] || null;
    }
    function planItems(st, pid) { return vals(st.items).filter(function (it) { return it.p === pid; }); }
    function groupsOf(st, pid) {
      return vals(st.groups).filter(function (g) { return g.p === pid; }).sort(function (a, b) {
        return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.s || '') < (b.s || '') ? -1 : (a.s || '') > (b.s || '') ? 1 : a.id < b.id ? -1 : 1;
      });
    }
    function options(st, gid) { return vals(st.plans).filter(function (p) { return p.g === gid; }).sort(byOrder); }
    function person(t, id) { for (var i = 0; i < t.ppl.length; i++) if (t.ppl[i].id === id) return t.ppl[i]; return null; }
    function tripDays(t) {
      var out = [], n = Math.min(MAX_DAYS, diffDays(t.d1, t.d0) + 1);
      for (var i = 0; i < n; i++) out.push(addDays(t.d0, i));
      return out;
    }
    function todayIn(t, now) { return utcToWall(now, t.tz).d; }
    function tripStatus(t, now) {
      var k = todayIn(t, now);
      return k < t.d0 ? 'upcoming' : k > t.d1 ? 'past' : 'current';
    }
    function sortTrips(st, now) {
      var cur = [], up = [], past = [];
      vals(st.trips).forEach(function (t) { var s = tripStatus(t, now); (s === 'current' ? cur : s === 'upcoming' ? up : past).push(t); });
      cur.sort(function (a, b) { return a.d1 < b.d1 ? -1 : a.d1 > b.d1 ? 1 : 0; });
      up.sort(function (a, b) { return a.d0 < b.d0 ? -1 : a.d0 > b.d0 ? 1 : a.n < b.n ? -1 : 1; });
      past.sort(function (a, b) { return a.d1 > b.d1 ? -1 : a.d1 < b.d1 ? 1 : 0; });
      return { current: cur, upcoming: up, past: past };
    }

    // ---- item times ----
    function zoneOf(it, t) { return it.z || (t && t.tz) || 'UTC'; }
    function endZoneOf(it, t) { return it.ez || zoneOf(it, t); }
    // { s, e: UTC ms or null, sd, ed: local start / end day keys, sz, ez, err, auto }
    function times(it, t) {
      var sz = zoneOf(it, t), ez = endZoneOf(it, t);
      var r = { s: null, e: null, sd: it.d || '', ed: it.d || '', sz: sz, ez: ez, err: '', auto: false };
      if (!it.d) return r;
      if (it.s) r.s = wallToUtc(it.d, it.s, sz);
      if (it.k === 'lodging') {
        r.ed = it.ed && it.ed > it.d ? it.ed : addDays(it.d, 1);
        if (it.e) r.e = wallToUtc(r.ed, it.e, ez);
        if (r.s != null && r.e != null && r.e < r.s) r.err = 'Check-out is before check-in';
        return r;
      }
      if (it.e) {
        if (it.ed) r.e = wallToUtc(it.ed, it.e, ez);
        else if (r.s != null) {
          var best = null;
          for (var k = -1; k <= 2; k++) {
            var c = wallToUtc(addDays(it.d, k), it.e, ez);
            if (c >= r.s && (best == null || c < best)) best = c;
          }
          r.e = best; r.auto = true;
        } else r.e = wallToUtc(it.d, it.e, ez);
        if (r.s != null && r.e != null && r.e < r.s) r.err = 'Ends before it starts';
        r.ed = r.e != null ? utcToWall(r.e, ez).d : it.d;
      } else if (it.ed && it.ed > it.d) r.ed = it.ed;
      return r;
    }
    function durMin(it, t) { var r = times(it, t); return r.s != null && r.e != null ? Math.round((r.e - r.s) / MIN) : NaN; }
    // Arrival day relative to departure day, in local dates (+1, −1 …).
    function dayShift(it, t) { var r = times(it, t); return r.e != null && it.d ? diffDays(r.ed, it.d) : 0; }

    // ---- days: bucket a plan's items (rows: start / stay / end) ----
    function rowSortTime(r) { return r.role === 'end' ? r.tm.e : r.tm.s; }
    function buildDays(st, t, pid, extraItems) {
      var keys = tripDays(t), map = {}, ideas = [], i;
      keys.forEach(function (k, j) { map[k] = { key: k, idx: j + 1, out: false, rows: [], stays: [], ends: [] }; });
      function day(k) {
        if (!own(map, k)) map[k] = { key: k, idx: 0, out: true, rows: [], stays: [], ends: [] };
        return map[k];
      }
      var items = (extraItems || planItems(st, pid));
      items.forEach(function (it) {
        if (!it.d) { ideas.push(it); return; }
        var tm = times(it, t);
        day(it.d).rows.push({ it: it, role: 'start', tm: tm });
        var span = tm.ed > it.d ? Math.min(MAX_DAYS, diffDays(tm.ed, it.d)) : 0;
        for (var j = 1; j < span; j++) day(addDays(it.d, j)).stays.push({ it: it, role: 'stay', tm: tm });
        if (span) day(tm.ed).ends.push({ it: it, role: 'end', tm: tm });
      });
      var out = Object.keys(map).sort().map(function (k) {
        var d = map[k];
        d.rows.sort(function (a, b) { return a.it.o - b.it.o || ((a.tm.s || 0) - (b.tm.s || 0)) || (a.it.id < b.it.id ? -1 : 1); });
        d.stays.sort(function (a, b) { return (a.tm.s || 0) - (b.tm.s || 0); });
        d.ends.sort(function (a, b) { return (a.tm.e || 0) - (b.tm.e || 0); });
        // end rows go before the first timed start row that begins at or after them
        d.ends.forEach(function (er) {
          if (er.tm.e == null) { d.rows.unshift(er); return; }
          for (i = 0; i < d.rows.length; i++) {
            var x = d.rows[i], xt = rowSortTime(x);
            if (x.role === 'start' && xt != null && xt >= er.tm.e) break;
          }
          d.rows.splice(i, 0, er);
        });
        d.rows = d.stays.concat(d.rows);
        delete d.stays; delete d.ends;
        return d;
      });
      ideas.sort(byOrder);
      return { days: out, ideas: ideas };
    }
    // Where an item's journey starts / ends (for distances).
    function fromLoc(it) { return it.l || it.l2 || null; }
    function toLoc(it) { return KIND[it.k].move && it.l2 ? it.l2 : it.l; }
    function haversineKm(a, b) {
      if (!hasCoords(a) || !hasCoords(b)) return NaN;
      var R = 6371.0088, rad = Math.PI / 180;
      var dLa = (b.a - a.a) * rad, dLo = (b.o - a.o) * rad;
      var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.a * rad) * Math.cos(b.a * rad) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    function sameish(a, b) {
      if (!a || !b) return true;
      var d = haversineKm(a, b);
      if (!isNaN(d)) return d < 0.3;
      return cleanText(a.n, 200).toLowerCase() === cleanText(b.n, 200).toLowerCase();
    }
    // Interval a row occupies for gap / overlap checks (null = not on the clock).
    function rowSpan(row, t) {
      var it = row.it, tm = row.tm;
      if (row.role === 'stay' || it.k === 'note') return null;
      if (row.role === 'end') return tm.e == null ? null : { s: tm.e, e: tm.e, hard: true, loc: toLoc(it), at: toLoc(it), zone: tm.ez };
      if (tm.s == null) return null;
      if (it.k === 'lodging') return { s: tm.s, e: tm.s, hard: true, loc: it.l, at: it.l, zone: tm.sz };
      var multi = tm.e != null && tm.ed > it.d;   // runs past midnight: its end shows on a later day
      var e = tm.e != null && !multi ? tm.e : tm.s + KIND[it.k].def * MIN;
      // a rental picked up today is still with you: the next stop is measured from the pick-up, not the drop-off
      return { s: tm.s, e: multi ? tm.s : e, hard: tm.e != null && !multi, loc: multi && it.k === 'car' ? fromLoc(it) : toLoc(it), at: fromLoc(it), zone: tm.sz, kind: it.k };
    }
    // Per row: what lies between it and the previous row on the clock.
    // joins[i] = { overlap, tight, free, km, order } or null.
    function analyzeDay(rows, t) {
      var joins = rows.map(function () { return null; }), prev = null, prevEnd = 0, prevHard = false, prevStart = 0;
      for (var i = 0; i < rows.length; i++) {
        var sp = rowSpan(rows[i], t);
        if (!sp) continue;
        if (prev) {
          var j = {};
          if (sp.s < prevStart) j.order = true;
          if (sp.s < prevEnd && prevHard) {
            j.overlap = Math.round((Math.min(prevEnd, Math.max(sp.e, sp.s + MIN)) - sp.s) / MIN) || 1;
            if (sp.e <= sp.s) j.during = true;   // a point in time (check-out, arrival) inside the item above
          }
          else {
            var gap = Math.round((sp.s - prevEnd) / MIN);
            if (gap >= 0) {
              var need = sp.kind === 'flight' ? BOARD_MIN : TIGHT_MIN;
              if (gap < need && !sameish(prev.loc, sp.at) && rows[i].role === 'start') j.tight = gap;
              var w0 = utcToWall(prevEnd, sp.zone), w1 = utcToWall(sp.s, sp.zone);
              var a = w0.d < w1.d ? 0 : w0.min, b = w1.d > w0.d ? 1440 : w1.min;
              var free = Math.min(b, DAY_TO) - Math.max(a, DAY_FROM);
              if (gap >= FREE_MIN && free >= FREE_MIN) j.free = gap;
            }
          }
          var km = haversineKm(prev.loc, sp.at);
          if (km >= 0.1) j.km = km;
          if (j.order || j.overlap || j.tight != null || j.free || j.km) joins[i] = j;
        }
        if (!prev || sp.e > prevEnd) { prevEnd = sp.e; prevHard = sp.hard; }
        prevStart = Math.max(prevStart, sp.s);
        prev = sp;
      }
      return joins;
    }

    // ---- metrics + comparison ----
    function isTravel(it, t) {
      if (!KIND[it.k].move) return false;
      var d = durMin(it, t);
      return d >= 0 && (it.k !== 'car' || d <= 16 * 60);   // a long car span is a rental, not a drive
    }
    function busyMin(it, t) {
      if (it.k === 'note' || it.k === 'lodging') return 0;
      var d = durMin(it, t);
      if (d >= 0 && d <= 16 * 60) return d;
      return KIND[it.k].def;
    }
    function metrics(st, t, pid) {
      var items = planItems(st, pid), built = buildDays(st, t, pid, items);
      var m = { cost: 0, travel: 0, activities: 0, meals: 0, stops: 0, items: items.length, km: 0, days: 0, busyAvg: 0, stopsAvg: 0, freeAvg: 0, busiest: 0, pace: 'relaxed', open: 0, ideas: built.ideas.length };
      items.forEach(function (it) {
        m.cost += it.c || 0;
        if (isTravel(it, t)) m.travel += durMin(it, t);
        if (it.k === 'activity') m.activities++;
        if (it.k === 'meal') m.meals++;
      });
      var tripDayKeys = {}, nDays = 0, busy = 0, stops = 0, free = 0, lastLoc = null;
      tripDays(t).forEach(function (k) { tripDayKeys[k] = 1; });
      built.days.forEach(function (d) {
        var b = 0, s = 0, f = 0;
        d.rows.forEach(function (r) { if (r.role === 'start' && r.it.k !== 'note' && r.it.k !== 'lodging') { b += busyMin(r.it, t); s++; } });
        analyzeDay(d.rows, t).forEach(function (j) { if (j && j.free) f += j.free; });
        d.rows.forEach(function (r) {
          if (r.role !== 'start') return;
          var a = fromLoc(r.it), z = toLoc(r.it);
          if (lastLoc && a) { var km = haversineKm(lastLoc, a); if (km >= 0) m.km += km; }
          if (KIND[r.it.k].move && a && z) { var k2 = haversineKm(a, z); if (k2 >= 0) m.km += k2; }
          if (z && hasCoords(z)) lastLoc = z; else if (a && hasCoords(a)) lastLoc = a;
        });
        if (own(tripDayKeys, d.key) || s) { nDays++; busy += b; stops += s; free += f; if (b > m.busiest) m.busiest = b; }
      });
      m.days = nDays;
      m.stops = stops;
      m.busyAvg = nDays ? busy / nDays / 60 : 0;      // hours a day on the clock
      m.stopsAvg = nDays ? stops / nDays : 0;
      m.freeAvg = nDays ? free / nDays / 60 : 0;
      m.score = m.busyAvg + 0.75 * m.stopsAvg;
      m.pace = m.score < 5 ? 'relaxed' : m.score < 8.5 ? 'moderate' : 'busy';
      m.km = Math.round(m.km);
      m.open = groupsOf(st, pid).filter(function (g) { return !g.win; }).length;
      return m;
    }
    // Letters and digits of any script stay; punctuation, symbols and spaces collapse (ES2017-safe: no \p{…}).
    var NON_WORD = /[\s!-\/:-@\[-`{-~\u00a1-\u00bf\u00d7\u00f7\u2000-\u2bff\u3000-\u303f\ufe10-\ufe6f\uff01-\uff0f\uff1a-\uff20\ud800-\udfff\ufe0f\u200d]+/g;
    function normTitle(s) { return String(s || '').toLowerCase().replace(NON_WORD, ' ').trim(); }
    function rootId(it) { return it.src || it.id; }
    // Day-by-day differences between plans a and b:
    // [{ key, rows: [{ st: 'same' | 'changed' | 'a' | 'b' | 'moved', a, b, what: [...] }] }]
    function diffPlans(st, t, aId, bId) {
      var A = planItems(st, aId), B = planItems(st, bId), usedB = {}, pairs = [];
      function sig(it) { return it.k + '|' + normTitle(it.ti); }
      function take(test) {
        A.forEach(function (a) {
          if (a.__m) return;
          for (var i = 0; i < B.length; i++) {
            var b = B[i];
            if (usedB[b.id] || !test(a, b)) continue;
            usedB[b.id] = 1; a.__m = 1; pairs.push([a, b]);
            return;
          }
        });
      }
      A = A.map(function (x) { var c = copy(x); c.__m = 0; return c; });
      take(function (a, b) { return rootId(a) === rootId(b) && a.d === b.d; });
      take(function (a, b) { return sig(a) === sig(b) && a.d === b.d; });
      take(function (a, b) { return rootId(a) === rootId(b); });
      take(function (a, b) { return sig(a) === sig(b) && normTitle(a.ti) !== ''; });
      var days = {};
      function add(k, row) { k = k || ''; (days[k] = days[k] || []).push(row); }
      pairs.forEach(function (p) {
        var a = p[0], b = p[1], what = [];
        if (a.d !== b.d) { add(a.d, { st: 'moved', a: a, b: b, what: ['day'] }); add(b.d, { st: 'moved', a: a, b: b, what: ['day'], here: 'b' }); return; }
        if (a.s !== b.s || a.e !== b.e || a.ed !== b.ed) what.push('time');
        if ((a.c || 0) !== (b.c || 0)) what.push('cost');
        if (normTitle(a.ti) !== normTitle(b.ti) || a.k !== b.k) what.push('title');
        if ((a.l && a.l.n) !== (b.l && b.l.n) || (a.l2 && a.l2.n) !== (b.l2 && b.l2.n)) what.push('place');
        add(a.d, { st: what.length ? 'changed' : 'same', a: a, b: b, what: what });
      });
      A.forEach(function (a) { if (!a.__m) add(a.d, { st: 'a', a: a, b: null, what: [] }); });
      B.forEach(function (b) { if (!usedB[b.id]) add(b.d, { st: 'b', a: null, b: b, what: [] }); });
      var keys = Object.keys(days).sort(function (x, y) { return x === '' ? 1 : y === '' ? -1 : x < y ? -1 : x > y ? 1 : 0; });
      return keys.map(function (k) {
        var rows = days[k].sort(function (x, y) {
          var ix = x.a || x.b, iy = y.a || y.b;
          var sx = (x.here === 'b' ? x.b : ix).s || '99:99', sy = (y.here === 'b' ? y.b : iy).s || '99:99';
          return sx < sy ? -1 : sx > sy ? 1 : 0;
        });
        rows.forEach(function (r) { if (r.a) delete r.a.__m; });
        var same = rows.every(function (r) { return r.st === 'same'; });
        return { key: k, rows: rows, same: same };
      });
    }

    // ---- votes (rank; Borda count) ----
    function voteKey(setId, pid) { return setId + '|' + pid; }
    function getVote(st, setId, pid) { var v = st.votes[voteKey(setId, pid)]; return v ? v.r.slice() : []; }
    function setVote(st, setId, pid, ranking, now) {
      var r = [];
      (ranking || []).forEach(function (x) { if (okId(x) && r.indexOf(x) === -1 && r.length < 12) r.push(x); });
      st.votes[voteKey(setId, pid)] = { s: setId, p: pid, r: r, u: now };
    }
    // Tap an option in a person's ranking: unranked → appended; ranked → removed.
    function toggleRank(st, setId, pid, optId, now) {
      var r = getVote(st, setId, pid), i = r.indexOf(optId);
      if (i === -1) r.push(optId); else r.splice(i, 1);
      setVote(st, setId, pid, r, now);
      return r;
    }
    function tally(st, setId, optIds, ppl) {
      var n = optIds.length, rows = optIds.map(function (id, i) { return { id: id, pts: 0, first: 0, voters: 0, o: i }; }), by = {};
      rows.forEach(function (r) { by[r.id] = r; });
      var voted = 0;
      ppl.forEach(function (p) {
        var r = getVote(st, setId, p.id).filter(function (x) { return own(by, x); });
        if (!r.length) return;
        voted++;
        r.forEach(function (x, i) { by[x].pts += n - i; by[x].voters++; if (i === 0) by[x].first++; });
      });
      var ranked = rows.slice().sort(function (a, b) { return b.pts - a.pts || b.first - a.first || a.o - b.o; });
      var lead = ranked[0] && ranked[0].pts > 0 ? ranked[0] : null;
      var tie = !!(lead && ranked[1] && ranked[1].pts === lead.pts && ranked[1].first === lead.first);
      return { rows: rows, ranked: ranked, lead: tie ? null : lead, tie: tie, voted: voted, of: ppl.length };
    }

    // ---- budget ----
    function splitEven(amount, ids) {
      var n = ids.length, out = {};
      if (!n) return out;
      var base = Math.floor(amount / n), rem = amount - base * n;
      ids.forEach(function (id, i) { out[id] = base + (i < rem ? 1 : 0); });
      return out;
    }
    function budget(st, t, pid) {
      var ids = t.ppl.map(function (p) { return p.id; });
      var res = { total: 0, byCat: {}, people: [], settle: [], unpaid: 0, perPerson: 0, count: 0 };
      CATS.forEach(function (c) { res.byCat[c.id] = 0; });
      var paid = {}, share = {}, owe = {};
      ids.forEach(function (id) { paid[id] = 0; share[id] = 0; owe[id] = 0; });
      planItems(st, pid).forEach(function (it) {
        if (!(it.c > 0)) return;
        res.total += it.c; res.count++;
        res.byCat[KIND[it.k].cat] += it.c;
        var among = it.sp.filter(function (x) { return ids.indexOf(x) !== -1; });
        if (!among.length) among = ids.slice();
        among.sort(function (a, b) { return ids.indexOf(a) - ids.indexOf(b); });
        var sh = splitEven(it.c, among);
        for (var k in sh) if (own(sh, k)) share[k] += sh[k];
        if (it.pb && ids.indexOf(it.pb) !== -1) {
          paid[it.pb] += it.c;
          for (k in sh) if (own(sh, k)) owe[k] += sh[k];
        } else res.unpaid += it.c;
      });
      res.people = t.ppl.map(function (p) { return { id: p.id, n: p.n, paid: paid[p.id], share: share[p.id], bal: paid[p.id] - owe[p.id] }; });
      res.perPerson = ids.length ? Math.round(res.total / ids.length) : res.total;
      res.settle = settleUp(res.people);
      return res;
    }
    // Fewest-ish transfers: the biggest debtor pays the biggest creditor, repeat.
    function settleUp(people) {
      var deb = [], cred = [], out = [];
      people.forEach(function (p, i) { if (p.bal < 0) deb.push({ id: p.id, v: -p.bal, i: i }); else if (p.bal > 0) cred.push({ id: p.id, v: p.bal, i: i }); });
      var sorter = function (a, b) { return b.v - a.v || a.i - b.i; };
      while (deb.length && cred.length) {
        deb.sort(sorter); cred.sort(sorter);
        var d = deb[0], c = cred[0], amt = Math.min(d.v, c.v);
        out.push({ from: d.id, to: c.id, amt: amt });
        d.v -= amt; c.v -= amt;
        if (!d.v) deb.shift();
        if (!c.v) cred.shift();
      }
      return out;
    }

    // ---- edits (mutate; stamp `u` with ms) ----
    function maxO(list) { var m = -1; list.forEach(function (x) { if (x.o > m) m = x.o; }); return m; }
    function makeTrip(st, f, id, now) {
      var t = normTrip({ id: id, n: f.n, dst: f.dst, d0: f.d0, d1: f.d1, tz: f.tz, cur: f.cur, em: f.em, col: f.col, nt: f.nt, u: now, c: now, ppl: f.ppl || [] });
      if (!t) return null;
      st.trips[id] = t;
      return t;
    }
    function updateTrip(st, id, f, now) {
      var t = st.trips[id];
      if (!t) return null;
      var raw = copy(t);
      ['n', 'dst', 'd0', 'd1', 'tz', 'cur', 'em', 'col', 'nt'].forEach(function (k) { if (f[k] != null) raw[k] = f[k]; });
      raw.u = now;
      var n = normTrip(raw);
      if (!n) return null;
      n.ppl = t.ppl;
      st.trips[id] = n;
      return n;
    }
    function tombstone(st, id, now) { st.gone[id] = Math.max(now, st.gone[id] || 0); }
    function deleteTrip(st, id, now) {
      if (!own(st.trips, id)) return;
      vals(st.items).forEach(function (it) { if (it.t === id) { delete st.items[it.id]; tombstone(st, it.id, now); } });
      vals(st.groups).forEach(function (g) { if (g.t === id) { delete st.groups[g.id]; tombstone(st, g.id, now); } });
      vals(st.plans).forEach(function (p) { if (p.t === id) { delete st.plans[p.id]; tombstone(st, p.id, now); } });
      delete st.trips[id];
      tombstone(st, id, now);
      cascade(st);
    }
    function addPerson(st, tid, name, id, now, col) {
      var t = st.trips[tid];
      if (!t || t.ppl.length >= MAX_PPL || !okId(id)) return null;
      var p = { id: id, n: cleanText(name, 40) || 'Traveler', col: PALETTE.indexOf(col) !== -1 ? col : PALETTE[t.ppl.length % PALETTE.length], u: now };
      t.ppl.push(p);
      return p;
    }
    function renamePerson(st, tid, pid, name, now) {
      var t = st.trips[tid], p = t && person(t, pid);
      if (!p) return;
      p.n = cleanText(name, 40) || p.n; p.u = now;
    }
    function removePerson(st, tid, pid, now) {
      var t = st.trips[tid];
      if (!t) return;
      t.ppl = t.ppl.filter(function (p) { return p.id !== pid; });
      tombstone(st, pid, now);
      for (var k in st.votes) if (own(st.votes, k) && st.votes[k].p === pid) delete st.votes[k];
    }
    function makePlan(st, tid, name, id, now, extra) {
      if (!own(st.trips, tid)) return null;
      var sib = extra && extra.g ? options(st, extra.g) : tripPlans(st, tid);
      var p = normPlan({ id: id, t: tid, n: name, o: maxO(sib) + 1, u: now, g: extra && extra.g, src: extra && extra.src, nt: extra && extra.nt });
      st.plans[id] = p;
      if (!p.g) { var t = st.trips[tid]; if (!t.main || !own(st.plans, t.main)) { t.main = id; t.u = now; } }
      return p;
    }
    function renamePlan(st, id, name, now) { var p = st.plans[id]; if (p) { p.n = cleanText(name, 60) || p.n; p.u = now; } }
    function setPlanNote(st, id, nt, now) { var p = st.plans[id]; if (p) { p.nt = cleanNote(nt, 600); p.u = now; } }
    function deletePlan(st, id, now) {
      var p = st.plans[id];
      if (!p) return;
      groupsOf(st, id).forEach(function (g) { deleteGroup(st, g.id, now); });
      planItems(st, id).forEach(function (it) { delete st.items[it.id]; tombstone(st, it.id, now); });
      delete st.plans[id];
      tombstone(st, id, now);
      var t = st.trips[p.t];
      if (t && t.main === id && !p.g) { var m = mainPlan(st, p.t); t.main = m ? m.id : ''; t.u = now; if (m && m.a) { m.a = 0; m.u = now; } }
      cascade(st);
    }
    // Promote a plan to main; the trip's other plans are archived (kept).
    function choosePlan(st, tid, pid, now) {
      var t = st.trips[tid], p = st.plans[pid];
      if (!t || !p || p.t !== tid || p.g) return false;
      t.main = pid; t.u = now;
      tripPlans(st, tid).forEach(function (q) {
        var a = q.id === pid ? 0 : 1;
        if (q.a !== a || q.id === pid) { q.a = a; q.u = now; }   // the chosen one is always stamped
      });
      return true;
    }
    function setArchived(st, pid, on, now) { var p = st.plans[pid]; if (p && p.a !== (on ? 1 : 0)) { p.a = on ? 1 : 0; p.u = now; } }
    function cloneItem(it, id, pid, now) {
      var c = copy(it);
      c.id = id; c.p = pid; c.u = now; c.src = it.src || it.id;
      return c;
    }
    // Copy a plan with its items and open proposals; returns the new plan.
    function duplicatePlan(st, pid, idFn, now, name) {
      var p = st.plans[pid];
      if (!p) return null;
      var np = makePlan(st, p.t, name || (p.n + ' (copy)'), idFn(), now, { g: p.g, src: p.src || p.id, nt: p.nt });
      planItems(st, pid).forEach(function (it) { var c = cloneItem(it, idFn(), np.id, now); st.items[c.id] = c; });
      groupsOf(st, pid).forEach(function (g) {
        if (g.win) return;
        var ng = { id: idFn(), t: g.t, p: np.id, n: g.n, d: g.d, s: g.s, e: g.e, win: '', u: now };
        st.groups[ng.id] = ng;
        options(st, g.id).forEach(function (o) {
          var no = { id: idFn(), t: o.t, n: o.n, o: o.o, a: o.a, g: ng.id, src: o.src || o.id, nt: o.nt, u: now };
          st.plans[no.id] = no;
          planItems(st, o.id).forEach(function (it) { var c = cloneItem(it, idFn(), no.id, now); st.items[c.id] = c; });
        });
      });
      return np;
    }
    // A proposal for a day (or a time slot of it) in plan `pid`, with `n` empty options.
    function makeGroup(st, pid, f, idFn, now) {
      var p = st.plans[pid];
      if (!p || p.g || !isKey(f.d)) return null;
      var g = normGroup({ id: idFn(), t: p.t, p: pid, n: f.n, d: f.d, s: f.s, e: f.e, u: now });
      st.groups[g.id] = g;
      var names = f.names && f.names.length ? f.names : ['Option 1', 'Option 2'];
      names.forEach(function (nm) { makePlan(st, p.t, nm, idFn(), now, { g: g.id }); });
      return g;
    }
    function updateGroup(st, gid, f, now) {
      var g = st.groups[gid];
      if (!g) return;
      var n = normGroup({ id: g.id, t: g.t, p: g.p, n: f.n != null ? f.n : g.n, d: f.d || g.d, s: f.s != null ? f.s : g.s, e: f.e != null ? f.e : g.e, win: g.win, u: now });
      if (n) st.groups[gid] = n;
    }
    function deleteGroup(st, gid, now) {
      options(st, gid).forEach(function (o) {
        planItems(st, o.id).forEach(function (it) { delete st.items[it.id]; tombstone(st, it.id, now); });
        delete st.plans[o.id]; tombstone(st, o.id, now);
      });
      delete st.groups[gid];
      tombstone(st, gid, now);
      for (var k in st.votes) if (own(st.votes, k) && st.votes[k].s === gid) delete st.votes[k];
    }
    // Choose an option: its items join the parent plan; the other options are archived.
    function chooseOption(st, gid, oid, now) {
      var g = st.groups[gid], o = st.plans[oid];
      if (!g || !o || o.g !== gid || g.win) return false;
      var t = st.trips[g.t];
      planItems(st, oid).sort(function (a, b) { return (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) || ((a.s || '') < (b.s || '') ? -1 : (a.s || '') > (b.s || '') ? 1 : a.o - b.o); }).forEach(function (it) {
        it.p = g.p; it.u = now;
        if (!it.d) it.d = g.d;
        placeByTime(st, t, it, now);
      });
      options(st, gid).forEach(function (q) { var a = q.id === oid ? 0 : 1; if (q.a !== a) { q.a = a; q.u = now; } });
      g.win = oid; g.u = now;
      return true;
    }
    function makeItem(st, f, id, now) {
      var t = st.trips[f.t];
      if (!t || !own(st.plans, f.p)) return null;
      var raw = copy(f);
      raw.id = id; raw.u = now;
      var it = normItem(raw);
      if (!it) return null;
      st.items[id] = it;
      placeByTime(st, t, it, now);
      return it;
    }
    function updateItem(st, id, f, now) {
      var it = st.items[id];
      if (!it) return null;
      var t = st.trips[it.t], raw = copy(it), retime = false;
      for (var k in f) if (own(f, k) && k !== 'id' && k !== 't' && k !== 'u') {
        if ((k === 'd' || k === 's') && f[k] !== it[k]) retime = true;
        raw[k] = f[k];
      }
      if (!own(st.plans, raw.p) || st.plans[raw.p].t !== it.t) raw.p = it.p;
      if (raw.p !== it.p) retime = true;
      raw.u = now;
      var n = normItem(raw);
      if (!n) return null;
      st.items[id] = n;
      if (retime) placeByTime(st, t, n, now);
      return n;
    }
    function deleteItem(st, id, now) {
      if (!own(st.items, id)) return;
      delete st.items[id];
      tombstone(st, id, now);
    }
    function dayStarts(st, t, pid, key, exceptId) {
      return planItems(st, pid).filter(function (x) { return x.d === key && x.id !== exceptId; }).sort(function (a, b) { return a.o - b.o || (a.id < b.id ? -1 : 1); });
    }
    // Order value that puts `it` among the day's items by its start time
    // (after the last timed item that starts no later; untimed items keep their places).
    function placeByTime(st, t, it, now) {
      var list = dayStarts(st, t, it.p, it.d, it.id);
      if (!list.length) { it.o = 0; return; }
      var me = it.d && it.s ? times(it, t).s : null;
      if (me == null) { it.o = maxO(list) + 1; return; }
      var after = -1;
      list.forEach(function (x, i) { var s = x.s ? times(x, t).s : null; if (s != null && s <= me) after = i; });
      if (after === -1) {
        var firstTimed = -1;
        list.forEach(function (x, i) { if (firstTimed === -1 && x.s) firstTimed = i; });
        var at = firstTimed === -1 ? list.length : firstTimed;
        it.o = at === 0 ? list[0].o - 1 : at >= list.length ? maxO(list) + 1 : (list[at - 1].o + list[at].o) / 2;
      } else it.o = after === list.length - 1 ? list[after].o + 1 : (list[after].o + list[after + 1].o) / 2;
      if (!isFinite(it.o) || Math.abs(it.o) > 1e9 || list.some(function (x) { return x.o === it.o; })) reflow(st, t, it.p, it.d, now, it);
    }
    // Renumber a day's order 0, 1, 2 … (only re-stamps items whose value changed).
    function reflow(st, t, pid, key, now, pending) {
      var list = dayStarts(st, t, pid, key, pending ? pending.id : null);
      if (pending) {
        var i = 0;
        while (i < list.length && list[i].o <= pending.o) i++;
        list.splice(i, 0, pending);
      }
      list.forEach(function (x, j) { if (x.o !== j) { x.o = j; x.u = now; } });
    }
    // Drag & drop: move to day `key` ('' = ideas), before item `beforeId` (null = at the end).
    function moveItem(st, id, key, beforeId, now) {
      var it = st.items[id];
      if (!it) return false;
      var t = st.trips[it.t];
      if (key && !isKey(key)) return false;
      if (key !== it.d) {
        if (key && it.d && it.ed) it.ed = addDays(it.ed, diffDays(key, it.d));
        if (!key) { it.ed = ''; }
        it.d = key;
        if (!key) { it.s = ''; it.e = ''; }
      }
      var list = key ? dayStarts(st, t, it.p, key, id) : planItems(st, it.p).filter(function (x) { return !x.d && x.id !== id; }).sort(byOrder);
      var at = beforeId ? list.map(function (x) { return x.id; }).indexOf(beforeId) : -1;
      if (at === -1) at = list.length;
      list.splice(at, 0, it);
      list.forEach(function (x, j) { if (x.o !== j || x === it) { x.o = j; x.u = now; } });
      return true;
    }
    // Sort a day by start time (untimed items stay right after the item they followed).
    function sortDay(st, t, pid, key, now) {
      var list = dayStarts(st, t, pid, key), groups = [], cur = null;
      list.forEach(function (x) {
        if (x.s || !cur) { cur = { lead: x, items: [x] }; groups.push(cur); } else cur.items.push(x);
      });
      groups.sort(function (a, b) {
        var sa = a.lead.s ? times(a.lead, t).s : -Infinity, sb = b.lead.s ? times(b.lead, t).s : -Infinity;
        return sa - sb;
      });
      var j = 0;
      groups.forEach(function (g) { g.items.forEach(function (x) { if (x.o !== j) { x.o = j; x.u = now; } j++; }); });
    }

    // Undo: make `st` equal to the snapshot `snap` again, stamping every entity it
    // brings back or changes as a new edit (so the undo syncs like any other edit).
    function revertTo(st, snap, now) {
      ['trips', 'plans', 'groups', 'items'].forEach(function (coll) {
        var A = st[coll], B = snap[coll], k;
        for (k in A) if (own(A, k) && !own(B, k)) { delete A[k]; tombstone(st, k, now); }
        for (k in B) if (own(B, k)) {
          if (own(A, k) && JSON.stringify(A[k]) === JSON.stringify(B[k])) continue;
          var x = copy(B[k]);
          x.u = Math.max(now, (st.gone[k] || 0) + 1);
          if (coll === 'trips') x.ppl.forEach(function (p) { p.u = Math.max(now, (st.gone[p.id] || 0) + 1); delete st.gone[p.id]; });
          delete st.gone[k];
          A[k] = x;
        }
      });
      var k2;
      for (k2 in st.votes) if (own(st.votes, k2) && !own(snap.votes, k2)) st.votes[k2] = { s: st.votes[k2].s, p: st.votes[k2].p, r: [], u: now };
      for (k2 in snap.votes) if (own(snap.votes, k2)) {
        if (own(st.votes, k2) && JSON.stringify(st.votes[k2].r) === JSON.stringify(snap.votes[k2].r)) continue;
        st.votes[k2] = { s: snap.votes[k2].s, p: snap.votes[k2].p, r: snap.votes[k2].r.slice(), u: now };
      }
      cascade(st);
    }

    // ---- places: links + geocoding ----
    function osmUrl(l) {
      if (!l) return '';
      if (hasCoords(l)) return 'https://www.openstreetmap.org/?mlat=' + l.a + '&mlon=' + l.o + '#map=16/' + l.a + '/' + l.o;
      return l.n ? 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(l.n) : '';
    }
    // "Open in Maps": geo: URI (Android and most desktop map apps), or the
    // https map link iOS and macOS hand to their maps app.
    function mapsAppUrl(l, apple) {
      if (!l) return '';
      var label = l.n || '';
      if (apple) return 'https://maps.apple.com/?q=' + encodeURIComponent(label || (l.a + ',' + l.o)) + (hasCoords(l) ? '&ll=' + l.a + ',' + l.o : '');
      if (hasCoords(l)) return 'geo:' + l.a + ',' + l.o + '?q=' + l.a + ',' + l.o + (label ? '(' + encodeURIComponent(label) + ')' : '');
      return label ? 'geo:0,0?q=' + encodeURIComponent(label) : '';
    }
    // "38.7223, -9.1393" (or "38.7223 -9.1393") → { a, o }.
    function parseLatLon(s) {
      var m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(String(s || ''));
      if (!m) return null;
      var a = +m[1], o = +m[2];
      return a >= -90 && a <= 90 && o >= -180 && o <= 180 ? { a: a, o: o } : null;
    }
    // Search strings to try (the geocoder knows place names, not streets): the
    // parts without house numbers or postcodes, the town (usually last but the
    // country) first.
    function geoQueries(text) {
      var s = cleanText(text, 200), out = [];
      if (!s) return out;
      var parts = s.split(/\s*,\s*/).map(function (q) {
        return q.replace(/\b[A-Z]{0,2}\d[\d-]*[A-Z]{0,2}\b/g, '').replace(/\s+/g, ' ').trim();
      }).filter(function (q) { return q.length >= 2; }).reverse();
      if (parts.length >= 3) parts.push(parts.shift());
      parts.forEach(function (q) { if (out.indexOf(q) === -1) out.push(q); });
      return out.slice(0, 3);
    }
    function parseGeocode(json) {
      var res = json && Array.isArray(json.results) ? json.results : [];
      return res.slice(0, 8).map(function (r) {
        var a = num(r.latitude, -90, 90), o = num(r.longitude, -180, 180);
        if (isNaN(a) || isNaN(o)) return null;
        var parts = [cleanText(r.name, 80), cleanText(r.admin1, 60), cleanText(r.country, 60)].filter(Boolean);
        return { n: cleanText(r.name, 80), label: parts.join(', '), a: Math.round(a * 1e5) / 1e5, o: Math.round(o * 1e5) / 1e5, tz: isZone(r.timezone) ? r.timezone : '', cc: cleanText(r.country_code, 4) };
      }).filter(Boolean);
    }
    // Pins → SVG coordinates (equirectangular, scaled for the middle latitude).
    function projectPins(pts, w, h, pad) {
      var ok = pts.filter(hasCoords);
      if (!ok.length) return { pts: pts.map(function () { return null; }), km: 0, px: 0 };
      var minA = Infinity, maxA = -Infinity, minO = Infinity, maxO = -Infinity;
      ok.forEach(function (p) { minA = Math.min(minA, p.a); maxA = Math.max(maxA, p.a); minO = Math.min(minO, p.o); maxO = Math.max(maxO, p.o); });
      if (maxO - minO > 180) {   // spans the antimeridian: shift western longitudes east
        minO = Infinity; maxO = -Infinity;
        ok.forEach(function (p) { var o = p.o < 0 ? p.o + 360 : p.o; minO = Math.min(minO, o); maxO = Math.max(maxO, o); });
      }
      var wrap = maxO > 180;
      var kx = Math.cos(((minA + maxA) / 2) * Math.PI / 180);
      var sx = (maxO - minO) * kx, sy = maxA - minA;
      var scale = Math.min(sx > 1e-9 ? (w - 2 * pad) / sx : Infinity, sy > 1e-9 ? (h - 2 * pad) / sy : Infinity);
      if (!isFinite(scale)) scale = 1e5;
      var cx = (w - sx * scale) / 2, cy = (h - sy * scale) / 2;
      var out = pts.map(function (p) {
        if (!hasCoords(p)) return null;
        var o = wrap && p.o < 0 ? p.o + 360 : p.o;
        return { x: Math.round((cx + (o - minO) * kx * scale) * 10) / 10, y: Math.round((cy + (maxA - p.a) * scale) * 10) / 10 };
      });
      // a scale bar: a round number of km near a quarter of the width
      var kmPerPx = 111.32 / scale, target = (w / 4) * kmPerPx, nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000], km = nice[0];
      nice.forEach(function (n) { if (n <= target) km = n; });
      return { pts: out, km: km, px: Math.round(km / kmPerPx) };
    }

    // ---- today ----
    // Where the travelers probably are: the zone of the last thing that started.
    function currentZone(st, t, pid, now) {
      var best = null, zone = t.tz;
      planItems(st, pid).forEach(function (it) {
        var tm = times(it, t);
        if (tm.s == null || tm.s > now) return;
        if (best == null || tm.s > best) { best = tm.s; zone = tm.e != null && tm.e <= now ? tm.ez : tm.sz; }
      });
      return zone;
    }
    // { day: key, idx, zone, now: [rows], next: row, later: [rows], done: [rows], tonight: item }
    function today(st, t, pid, now) {
      var zone = currentZone(st, t, pid, now), key = utcToWall(now, zone).d;
      var built = buildDays(st, t, pid), day = null;
      built.days.forEach(function (d) { if (d.key === key) day = d; });
      var res = { day: key, idx: day ? day.idx : 0, zone: zone, cur: [], next: null, later: [], done: [], tonight: null, untimed: [] };
      var events = [];
      planItems(st, pid).forEach(function (it) {
        if (!it.d || it.k === 'note') return;
        var tm = times(it, t);
        var long = it.k === 'lodging' || (tm.s != null && tm.e != null && tm.e - tm.s > 16 * HOUR);
        if (long) {   // lodging, rentals: check-in / pick-up and check-out / drop-off are the moments
          if (tm.s != null) events.push({ it: it, role: 'start', at: tm.s, end: tm.s, tm: tm });
          if (tm.e != null) events.push({ it: it, role: 'end', at: tm.e, end: tm.e, tm: tm });
          if (it.k === 'lodging' && it.d <= key && tm.ed > key) res.tonight = it;
          return;
        }
        if (tm.s == null) { if (it.d === key) res.untimed.push(it); return; }
        var end = tm.e != null ? tm.e : tm.s + KIND[it.k].def * MIN;
        events.push({ it: it, role: 'start', at: tm.s, end: end, tm: tm });
      });
      events.sort(function (a, b) { return a.at - b.at || a.end - b.end; });
      events.forEach(function (ev) {
        var evDay = utcToWall(ev.at, ev.role === 'end' ? ev.tm.ez : ev.tm.sz).d;
        if (ev.role === 'start' && ev.at <= now && now < ev.end) res.cur.push(ev);
        else if (ev.at > now) {
          if (!res.next) res.next = ev;
          else if (evDay === key) res.later.push(ev);
        } else if (evDay === key) res.done.push(ev);
      });
      return res;
    }

    // ---- outputs: Markdown / plain text / .ics ----
    function placeText(it) {
      var a = it.l && it.l.n, b = it.l2 && it.l2.n;
      if (KIND[it.k].move && a && b) return a + ' → ' + b;
      return a || b || '';
    }
    function titleOf(it) {
      var ti = it.ti || '';
      if (KIND[it.k].move && !ti) ti = placeText(it) || KIND[it.k].label;
      return ti || KIND[it.k].label;
    }
    // "08:30–10:05", "08:30 WET → 14:05 EST (+1)" for zone-crossing trips.
    function timeText(it, t, h12, role) {
      var tm = times(it, t);
      if (role === 'end') return it.e ? fmtTime(it.e, h12) : '';
      if (!it.s) return '';
      var s = fmtTime(it.s, h12);
      if (!it.e || it.k === 'lodging') return s;
      var cross = tm.sz !== tm.ez && tm.s != null && tm.e != null && offsetAt(tm.sz, tm.s) !== offsetAt(tm.ez, tm.e);
      var shift = dayShift(it, t), sh = shift ? ' (' + (shift > 0 ? '+' : '−') + Math.abs(shift) + ')' : '';
      if (cross) return s + ' ' + zoneAbbr(tm.sz, tm.s) + ' → ' + fmtTime(it.e, h12) + ' ' + zoneAbbr(tm.ez, tm.e) + sh;
      return s + '–' + fmtTime(it.e, h12) + sh;
    }
    function mdEsc(s) { return String(s).replace(/([\\`*_[\]<>|])/g, '\\$1'); }
    function itemLines(st, t, it, role, o) {
      var h12 = o.h12, tm = times(it, t), K = KIND[it.k], md = o.md;
      var B = md ? function (x) { return '**' + x + '**'; } : function (x) { return x; };
      var E = md ? mdEsc : function (x) { return x; };
      if (role === 'stay') return [(md ? '- ' : '• ') + K.icon + ' ' + (it.k === 'lodging' ? 'Staying at ' : 'Continues: ') + E(titleOf(it))];
      if (role === 'end') {
        var tt = timeText(it, t, h12, 'end');
        return [(md ? '- ' : '• ') + (tt ? B(tt) + ' ' : '') + K.icon + ' ' + K.endWord + ': ' + E(titleOf(it)) + (KIND[it.k].move && it.l2 && it.l2.n ? ' — ' + E(it.l2.n) : '')];
      }
      var time = timeText(it, t, h12);
      var head = (md ? '- ' : '• ') + (time ? B(time) + ' ' : '') + K.icon + ' ' + E(titleOf(it));
      var bits = [];
      if (it.no) bits.push(E(it.no));
      var d = durMin(it, t);
      if (K.move && d > 0) bits.push(fmtDur(d));
      if (it.k === 'lodging') { var nights = diffDays(tm.ed, it.d); bits.push(nights + (nights === 1 ? ' night' : ' nights') + (it.e ? ', check-out ' + fmtDay(tm.ed, { noDow: true }) + ' ' + fmtTime(it.e, h12) : ', check-out ' + fmtDay(tm.ed, { noDow: true }))); }
      if (it.cf) bits.push('Conf. ' + (md ? '`' + it.cf.replace(/`/g, '') + '`' : it.cf));
      if (it.c) bits.push(fmtMoney(it.c, t.cur) + (it.pb && person(t, it.pb) ? ' (paid by ' + E(person(t, it.pb).n) + ')' : ''));
      if (bits.length) head += ' — ' + bits.join(' · ');
      var lines = [head], ind = md ? '  - ' : '    ';
      var place = placeText(it);
      if (place) {
        var link = osmUrl(it.l2 && !it.l ? it.l2 : it.l);
        lines.push(ind + '📍 ' + (md && link && !(K.move && it.l && it.l2) ? '[' + E(place) + '](' + link + ')' : E(place)));
      }
      if (tm.err) lines.push(ind + '⚠️ ' + tm.err);
      it.ln.forEach(function (u) { lines.push(ind + '🔗 ' + (md ? '<' + u + '>' : u)); });
      if (it.nt) it.nt.split('\n').forEach(function (ln) { if (ln.trim()) lines.push(ind + E(ln)); });
      return lines;
    }
    function tripHeader(st, t, pid, o) {
      var md = o.md, lines = [];
      var p = st.plans[pid], m = mainPlan(st, t.id);
      lines.push((md ? '## ' : '') + t.em + ' ' + t.n + (p && m && p.id !== m.id ? ' — ' + p.n : ''));
      var sub = fmtRange(t.d0, t.d1) + ' · ' + (diffDays(t.d1, t.d0) + 1) + ' days';
      if (t.dst) sub = t.dst + ' · ' + sub;
      if (t.ppl.length) sub += ' · ' + t.ppl.map(function (x) { return x.n; }).join(', ');
      lines.push(md ? '*' + mdEsc(sub) + '*' : sub);
      return lines;
    }
    function render(st, tid, pid, o) {
      o = o || {};
      var t = st.trips[tid];
      if (!t) return '';
      pid = pid || (mainPlan(st, tid) || {}).id;
      if (!pid) return '';
      var md = !!o.md, lines = o.day ? [] : tripHeader(st, t, pid, o);
      var built = buildDays(st, t, pid);
      built.days.forEach(function (d) {
        if (o.day && d.key !== o.day) return;
        if (!d.rows.length && !o.day && !o.empty) return;
        if (lines.length) lines.push('');
        var label = (d.out ? '' : 'Day ' + d.idx + ' · ') + fmtDay(d.key);
        lines.push(md ? (o.day ? '### ' + t.em + ' ' + mdEsc(t.n) + ' — ' + label : '### ' + label) : label.toUpperCase());
        if (!d.rows.length) lines.push(md ? '- *Nothing planned yet*' : '• Nothing planned yet');
        d.rows.forEach(function (r) { lines = lines.concat(itemLines(st, t, r.it, r.role, o)); });
        groupsOf(st, pid).forEach(function (g) {
          if (g.win || g.d !== d.key) return;
          lines.push((md ? '- ' : '• ') + '🗳️ Open proposal' + (g.n ? ' “' + g.n + '”' : '') + ': ' + options(st, g.id).filter(function (x) { return !x.a; }).map(function (x) { return x.n; }).join(' / '));
        });
      });
      if (!o.day && built.ideas.length) {
        lines.push('');
        lines.push(md ? '### Ideas' : 'IDEAS');
        built.ideas.forEach(function (it) { lines = lines.concat(itemLines(st, t, it, 'start', o)); });
      }
      if (!o.day) {
        var b = budget(st, t, pid);
        if (b.total) {
          lines.push('');
          lines.push((md ? '**Budget:** ' : 'Budget: ') + fmtMoney(b.total, t.cur) + (t.ppl.length > 1 ? ' · ' + fmtMoney(b.perPerson, t.cur) + ' per person' : ''));
          b.settle.forEach(function (s) { lines.push((md ? '- ' : '• ') + person(t, s.from).n + ' pays ' + person(t, s.to).n + ' ' + fmtMoney(s.amt, t.cur)); });
        }
      }
      return lines.join('\n') + '\n';
    }
    function toMarkdown(st, tid, pid, o) { o = copy(o || {}); o.md = true; return render(st, tid, pid, o); }
    function toText(st, tid, pid, o) { o = copy(o || {}); o.md = false; return render(st, tid, pid, o); }

    // iCalendar (RFC 5545): UTC times, escaped text, lines folded at 75 octets, CRLF.
    function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    function utf8Len(ch) { var c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
    function icsFold(line) {
      var out = [], cur = '', n = 0, limit = 75;
      for (var i = 0; i < line.length; i++) {
        var ch = line.charAt(i), cp = line.charCodeAt(i);
        if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < line.length) { ch = line.slice(i, i + 2); i++; }
        var len = utf8Len(ch);
        if (n + len > limit) { out.push(cur); cur = ' '; n = 1; limit = 75; }
        cur += ch; n += len;
      }
      out.push(cur);
      return out.join('\r\n');
    }
    function icsUtc(ms) {
      var d = new Date(ms);
      return pad4(d.getUTCFullYear()) + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + 'T' + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds()) + 'Z';
    }
    function icsDate(k) { return k.replace(/-/g, ''); }
    function toICS(st, tid, pid, o) {
      o = o || {};
      var t = st.trips[tid];
      if (!t) return '';
      pid = pid || (mainPlan(st, tid) || {}).id;
      var now = o.now || Date.now(), L = [];
      L.push('BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cade.txt//Itinerary//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'X-WR-CALNAME:' + icsEsc(t.em + ' ' + t.n));
      var items = planItems(st, pid).filter(function (it) { return it.d && (!o.day || it.d === o.day); })
        .sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o; });
      items.forEach(function (it) {
        var tm = times(it, t), K = KIND[it.k];
        L.push('BEGIN:VEVENT');
        L.push('UID:' + it.id + '-' + t.id + '@itinerary.cade');
        L.push('DTSTAMP:' + icsUtc(now));
        if (tm.s != null) {
          var end = tm.e != null && tm.e > tm.s ? tm.e : tm.s + (K.def || 30) * MIN;
          L.push('DTSTART:' + icsUtc(tm.s), 'DTEND:' + icsUtc(end));
        } else {
          var last = tm.ed > it.d ? tm.ed : it.d;
          L.push('DTSTART;VALUE=DATE:' + icsDate(it.d), 'DTEND;VALUE=DATE:' + icsDate(addDays(last, it.k === 'lodging' ? 0 : 1)));
        }
        L.push('SUMMARY:' + icsEsc(K.icon + ' ' + titleOf(it) + (it.no ? ' (' + it.no + ')' : '')));
        var place = placeText(it);
        if (place) L.push('LOCATION:' + icsEsc(place));
        var gl = hasCoords(it.l) ? it.l : hasCoords(it.l2) ? it.l2 : null;
        if (gl) L.push('GEO:' + gl.a + ';' + gl.o);
        var desc = [];
        desc.push(K.label + (it.no ? ' · ' + it.no : ''));
        if (tm.s != null && tm.sz !== tm.ez) desc.push('Local times: ' + timeText(it, t, false));
        if (it.cf) desc.push('Confirmation: ' + it.cf);
        if (it.c) desc.push('Cost: ' + fmtMoney(it.c, t.cur) + (it.pb && person(t, it.pb) ? ', paid by ' + person(t, it.pb).n : ''));
        if (it.nt) desc.push(it.nt);
        it.ln.forEach(function (u) { desc.push(u); });
        var map = osmUrl(it.l || it.l2);
        if (map) desc.push('Map: ' + map);
        L.push('DESCRIPTION:' + icsEsc(desc.join('\n')));
        if (it.ln[0]) L.push('URL:' + it.ln[0]);
        L.push('CATEGORIES:' + icsEsc(K.label));
        L.push('TRANSP:' + (it.k === 'lodging' || it.k === 'note' ? 'TRANSPARENT' : 'OPAQUE'));
        L.push('END:VEVENT');
      });
      L.push('END:VCALENDAR');
      return L.map(icsFold).join('\r\n') + '\r\n';
    }

    // ---- example trip (original, made up) ----
    function example(st, idFn, now, startKey, tz) {
      var tid = idFn(), t = makeTrip(st, { n: 'Coast & hills', dst: 'Lisbon, Porto', d0: startKey, d1: addDays(startKey, 5), tz: 'Europe/Lisbon', cur: 'EUR', em: '🌊', col: 'blue' }, tid, now);
      if (!t) return null;
      var ana = addPerson(st, tid, 'Ana', idFn(), now, 'teal').id, ben = addPerson(st, tid, 'Ben', idFn(), now, 'orange').id, cy = addPerson(st, tid, 'Cy', idFn(), now, 'purple').id;
      var A = makePlan(st, tid, 'Plan A: coast road', idFn(), now).id;
      var day = function (n) { return addDays(startKey, n); };
      var add = function (pid, f) { f.t = tid; f.p = pid; return makeItem(st, f, idFn(), now); };
      var home = isZone(tz) ? tz : 'America/New_York';
      add(A, { k: 'flight', ti: 'Morning flight to Lisbon', no: 'XA 102', d: day(0), s: '07:40', z: 'Europe/London', e: '10:15', ez: 'Europe/Lisbon', l: { n: 'London Heathrow', a: 51.47, o: -0.4543 }, l2: { n: 'Lisbon Airport', a: 38.7742, o: -9.1342 }, cf: 'QX7Y2P', c: 38400, pb: ana });
      add(A, { k: 'lodging', ti: 'Casa do Largo', d: day(0), s: '15:00', ed: day(3), e: '10:00', l: { n: 'Largo do Carmo, Lisbon', a: 38.7122, o: -9.1407 }, cf: 'HB-55120', c: 54000, pb: ben });
      add(A, { k: 'meal', ti: 'Lunch by the river', d: day(0), s: '12:30', e: '14:00', l: { n: 'Cais do Sodré, Lisbon', a: 38.7057, o: -9.1445 }, c: 7200, pb: cy });
      add(A, { k: 'activity', ti: 'Tile museum', d: day(1), s: '10:00', e: '12:00', l: { n: 'Rua da Madre de Deus 4, Lisbon', a: 38.7247, o: -9.1136 }, c: 2400, pb: ana });
      add(A, { k: 'meal', ti: 'Dinner in Alfama', d: day(1), s: '19:30', e: '21:30', l: { n: 'Alfama, Lisbon', a: 38.7118, o: -9.1302 }, cf: 'T-88', c: 13500, pb: ben });
      add(A, { k: 'car', ti: 'Rental car', no: 'Compact', d: day(2), s: '09:00', ed: day(4), e: '18:00', l: { n: 'Lisbon Airport', a: 38.7742, o: -9.1342 }, l2: { n: 'Porto Airport', a: 41.2481, o: -8.6814 }, c: 21000, pb: cy });
      add(A, { k: 'activity', ti: 'Cliffs at Cabo da Roca', d: day(2), s: '11:00', e: '12:30', l: { n: 'Cabo da Roca', a: 38.7804, o: -9.4989 } });
      add(A, { k: 'activity', ti: 'Beach afternoon', d: day(2), s: '13:00', e: '17:00', l: { n: 'Praia do Guincho', a: 38.7333, o: -9.4733 } });
      add(A, { k: 'lodging', ti: 'Quinta da Ribeira', d: day(3), s: '16:00', ed: day(5), e: '10:00', l: { n: 'Porto', a: 41.1496, o: -8.611 }, c: 36000, pb: ana });
      add(A, { k: 'activity', ti: 'Coastal drive north', d: day(3), s: '11:00', e: '15:00', l: { n: 'Nazaré', a: 39.6012, o: -9.0701 }, l2: null });
      add(A, { k: 'activity', ti: 'Port cellars tour', d: day(4), s: '15:00', e: '16:30', l: { n: 'Vila Nova de Gaia', a: 41.1336, o: -8.6174 }, c: 4500, pb: ben });
      add(A, { k: 'flight', ti: 'Home', no: 'XA 377', d: day(5), s: '12:10', z: 'Europe/Lisbon', e: '15:05', ez: home, l: { n: 'Porto Airport', a: 41.2481, o: -8.6814 }, l2: { n: 'Home' }, c: 41000, pb: ana });
      add(A, { k: 'note', ti: 'Ask about late check-out', d: day(5) });
      add(A, { k: 'activity', ti: 'Day trip to a palace town', l: { n: 'Sintra', a: 38.8029, o: -9.3817 } });
      var counter = 0;
      var B = duplicatePlan(st, A, idFn, now + (++counter), 'Plan B: mountains').id;
      // Plan B swaps the coast for the hills on days 2–3
      planItems(st, B).forEach(function (it) {
        if (it.ti === 'Cliffs at Cabo da Roca' || it.ti === 'Beach afternoon' || it.ti === 'Coastal drive north') deleteItem(st, it.id, now);
        if (it.ti === 'Dinner in Alfama') updateItem(st, it.id, { s: '20:00', e: '22:00' }, now);
      });
      add(B, { k: 'activity', ti: 'Hike the ridge trail', d: day(2), s: '10:00', e: '15:00', l: { n: 'Serra da Estrela', a: 40.3217, o: -7.6114 }, c: 3000, pb: cy });
      add(B, { k: 'meal', ti: 'Mountain cheese lunch', d: day(2), s: '14:30', e: '15:30', l: { n: 'Manteigas', a: 40.4022, o: -7.5394 }, c: 6000, pb: ben });
      add(B, { k: 'activity', ti: 'River valley vineyards', d: day(3), s: '12:30', e: '15:00', l: { n: 'Pinhão', a: 41.1897, o: -7.5464 }, c: 9000, pb: ana });
      // A proposal for one afternoon in plan A
      var g = makeGroup(st, A, { n: 'Afternoon in Lisbon', d: day(1), s: '13:00', e: '18:00', names: ['Castle & viewpoints', 'Riverside bikes'] }, idFn, now);
      var op = options(st, g.id);
      add(op[0].id, { k: 'activity', ti: 'Castle walls', d: day(1), s: '14:00', e: '16:00', l: { n: 'Castelo de São Jorge', a: 38.7139, o: -9.1335 }, c: 4500 });
      add(op[0].id, { k: 'activity', ti: 'Sunset viewpoint', d: day(1), s: '17:00', e: '18:00', l: { n: 'Miradouro da Senhora do Monte', a: 38.7194, o: -9.1325 } });
      add(op[1].id, { k: 'activity', ti: 'Bike to Belém', d: day(1), s: '14:00', e: '17:30', l: { n: 'Belém', a: 38.6975, o: -9.2063 }, c: 4800 });
      setVote(st, tid, ana, [A, B], now);
      setVote(st, tid, ben, [B, A], now);
      setVote(st, g.id, cy, [op[1].id, op[0].id], now);
      return t;
    }

    return {
      DAY: DAY, MIN: MIN, HOUR: HOUR, KINDS: KINDS, KIND: KIND, CATS: CATS, PALETTE: PALETTE, SYNC_CAP: SYNC_CAP,
      MAX_TRIPS: MAX_TRIPS, MAX_ITEMS: MAX_ITEMS, MAX_PPL: MAX_PPL, MAX_DAYS: MAX_DAYS, GONE_KEEP: GONE_KEEP,
      FREE_MIN: FREE_MIN, TIGHT_MIN: TIGHT_MIN,
      // dates + time zones
      keyMs: keyMs, msKey: msKey, isKey: isKey, isHM: isHM, addDays: addDays, diffDays: diffDays, hmMin: hmMin, minHM: minHM, localKey: localKey,
      isZone: isZone, offsetAt: offsetAt, wallToUtc: wallToUtc, utcToWall: utcToWall, fmtOffset: fmtOffset, zoneAbbr: zoneAbbr, zoneCity: zoneCity,
      // formatting
      fmtDay: fmtDay, fmtRange: fmtRange, fmtTime: fmtTime, fmtDur: fmtDur, fmtCountdown: fmtCountdown, fmtMoney: fmtMoney, parseMoney: parseMoney,
      curDigits: curDigits, fmtKm: fmtKm, cleanText: cleanText, cleanNote: cleanNote, cleanUrl: cleanUrl, cleanLoc: cleanLoc, hasCoords: hasCoords,
      // state
      emptyState: emptyState, normalize: normalize, serialize: serialize, merge: merge, same: same, clone: clone, sizeOf: sizeOf, prune: prune,
      // lookups
      tripPlans: tripPlans, mainPlan: mainPlan, planItems: planItems, groupsOf: groupsOf, options: options, person: person, tripDays: tripDays,
      todayIn: todayIn, tripStatus: tripStatus, sortTrips: sortTrips, vals: vals,
      // times + days
      times: times, durMin: durMin, dayShift: dayShift, buildDays: buildDays, analyzeDay: analyzeDay, haversineKm: haversineKm,
      fromLoc: fromLoc, toLoc: toLoc, placeText: placeText, titleOf: titleOf, timeText: timeText,
      // comparison, votes, budget
      metrics: metrics, diffPlans: diffPlans, getVote: getVote, setVote: setVote, toggleRank: toggleRank, tally: tally,
      budget: budget, settleUp: settleUp, splitEven: splitEven,
      // edits
      makeTrip: makeTrip, updateTrip: updateTrip, deleteTrip: deleteTrip, addPerson: addPerson, renamePerson: renamePerson, removePerson: removePerson,
      makePlan: makePlan, renamePlan: renamePlan, setPlanNote: setPlanNote, deletePlan: deletePlan, choosePlan: choosePlan, setArchived: setArchived,
      duplicatePlan: duplicatePlan, makeGroup: makeGroup, updateGroup: updateGroup, deleteGroup: deleteGroup, chooseOption: chooseOption,
      makeItem: makeItem, updateItem: updateItem, deleteItem: deleteItem, moveItem: moveItem, sortDay: sortDay, placeByTime: placeByTime,
      revertTo: revertTo,
      // places
      osmUrl: osmUrl, mapsAppUrl: mapsAppUrl, parseLatLon: parseLatLon, geoQueries: geoQueries, parseGeocode: parseGeocode, projectPins: projectPins,
      // today + outputs
      currentZone: currentZone, today: today, toMarkdown: toMarkdown, toText: toText, toICS: toICS, icsFold: icsFold, icsEsc: icsEsc,
      example: example,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('itinerary.css');

  var PANEL_ID = 'itinerary-panel';
  var TITLE = '✈️ Itinerary';
  var PREFS_KEY = 'cade-itinerary-prefs';
  var ATT_PREFIX = 'cade-itinerary-att:';
  var GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
  var ATT_MAX = 10 * 1024 * 1024;
  var K = Model.KIND;
  var EMOJIS = ['🧭', '🌊', '🏔️', '🏙️', '🏝️', '🎿', '🏕️', '🚗', '✈️', '🚆', '🍷', '🎭', '🌸', '🗼', '🌋', '🐘', '🎒', '🛶'];
  var CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF', 'MXN', 'BRL', 'CNY', 'HKD', 'SGD', 'KRW', 'INR', 'THB', 'ZAR', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'ILS', 'AED'];
  var REGION_CUR = { US: 'USD', GB: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', MX: 'MXN', BR: 'BRL', CN: 'CNY', HK: 'HKD', SG: 'SGD', KR: 'KRW', IN: 'INR', TH: 'THB', ZA: 'ZAR', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', TR: 'TRY', IL: 'ILS', AE: 'AED',
    DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', LU: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR', LT: 'EUR', HR: 'EUR', MT: 'EUR', CY: 'EUR' };
  var FALLBACK_ZONES = ['UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu', 'America/Toronto', 'America/Vancouver', 'America/Mexico_City', 'America/Sao_Paulo', 'America/Buenos_Aires', 'Europe/London', 'Europe/Lisbon', 'Europe/Dublin', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Zurich', 'Europe/Vienna', 'Europe/Stockholm', 'Europe/Athens', 'Europe/Istanbul', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Nairobi', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Perth', 'Australia/Sydney', 'Pacific/Auckland'];
  var IS_APPLE = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent || '');

  var blob = null, state = null, P = null;
  var prefs = { h12: null, tid: '', tabs: {} };
  var saveT = 0, unsaved = false, sizeWarned = false;
  var fakeNow = null, fakeAt = 0;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowMs() { return fakeNow != null ? fakeNow + (Date.now() - fakeAt) : Date.now(); }
  function newId() { return Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 8); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function deviceZone() { try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; return Model.isZone(z) ? z : 'UTC'; } catch (e) { return 'UTC'; } }
  function lang() { try { return navigator.language || 'en-US'; } catch (e) { return 'en-US'; } }
  function h12() {
    if (prefs.h12 != null) return prefs.h12;
    try { return /h1[12]/.test(new Intl.DateTimeFormat(lang(), { hour: 'numeric' }).resolvedOptions().hourCycle || ''); } catch (e) { return false; }
  }
  function guessCur() { var m = /[-_]([A-Za-z]{2})\b/.exec(lang()); return (m && REGION_CUR[m[1].toUpperCase()]) || 'USD'; }
  function trip() { return P && P.tid ? state.trips[P.tid] : null; }
  function T(hm) { return Model.fmtTime(hm, h12()); }
  function money(t, v, whole) { return Model.fmtMoney(v, t.cur, { whole: whole }); }
  function moneyShort(t, v) { var u = Math.pow(10, Model.curDigits(t.cur)); return Model.fmtMoney(v, t.cur, { whole: v % u === 0 || Math.abs(v) >= 100 * u }); }
  function zoneList() {
    try { if (Intl.supportedValuesOf) { var z = Intl.supportedValuesOf('timeZone'); if (z && z.length) return z.indexOf('UTC') === -1 ? ['UTC'].concat(z) : z; } } catch (e) {}
    return FALLBACK_ZONES;
  }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p && typeof p === 'object') {
        if (typeof p.h12 === 'boolean') prefs.h12 = p.h12;
        if (typeof p.tid === 'string') prefs.tid = p.tid;
        if (p.tabs && typeof p.tabs === 'object') prefs.tabs = p.tabs;
      }
    } catch (e) {}
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function relDays(n) {
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    var a = Math.abs(n), s = a < 14 ? plural(a, 'day') : a < 60 ? plural(Math.round(a / 7), 'week') : a < 730 ? plural(Math.round(a / 30.4), 'month') : plural(Math.round(a / 365), 'year');
    return n > 0 ? 'in ' + s : s + ' ago';
  }

  // ---- data: synced blob, debounced writes, merge on remote ----------------------------------
  function load() {
    blob = Cade.syncedBlob('itinerary', { onChange: onRemote });
    state = Model.normalize(blob.get(), nowMs());
    Model.prune(state, nowMs());
  }
  function persist() {
    unsaved = true;
    clearTimeout(saveT);
    saveT = setTimeout(flush, 400);
  }
  function flush() {
    clearTimeout(saveT); saveT = 0;
    if (!unsaved || !state) return;
    unsaved = false;
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    if (!sizeWarned && JSON.stringify(ser).length > Model.SYNC_CAP * 2.4) {
      sizeWarned = true;
      toast('Your trips are getting large for sync — tidy up old plans (⋯ → Storage)', 'error', 5000);
    }
  }
  // A newer copy from another device: merge ours in and push back only if that added something.
  function onRemote(data) {
    var remote = Model.normalize(data, nowMs());
    state = state ? Model.merge(state, remote) : remote;
    if (!Model.same(state, remote)) persist();
    refreshSoon();
  }
  function refreshSoon() {
    if (!P) return;
    if (P.sheet && P.sheet.type === 'item' && P.sheet.id && !state.items[P.sheet.id]) { closeSheet(); toast('That item was deleted on another device'); }
    if (P.drag || P.sheet) { P.dirty = true; return; }
    render();
  }
  // Undo: snapshot before a change, then offer it in the snackbar.
  function withUndo(msg, fn) {
    var snap = Model.clone(state);
    var r = fn();
    if (r === false) return false;
    persist();
    showSnack(msg, snap);
    return r;
  }
  function showSnack(msg, snap) {
    if (!P) return;
    clearTimeout(P.snackT);
    P.undo = snap || null;
    P.snack.innerHTML = '<span>' + esc(msg) + '</span>' + (snap ? '<button type="button" class="it-snack-b" data-act="undo">Undo</button>' : '');
    P.snack.classList.add('on');
    P.snackT = setTimeout(hideSnack, snap ? 7000 : 2600);
  }
  function hideSnack() { if (!P) return; clearTimeout(P.snackT); P.snack.classList.remove('on'); P.undo = null; }
  function undo() {
    if (!P || !P.undo) return;
    Model.revertTo(state, P.undo, nowMs());
    P.undo = null;
    persist();
    hideSnack();
    toast('Undone', 'info', 1200);
    render();
  }

  // ---- keyed patching: replace only children whose HTML changed -----------------------------
  function patch(box, list) {
    var have = {}, i, c;
    for (i = 0; i < box.children.length; i++) { c = box.children[i]; if (c.__k) have[c.__k] = c; }
    var want = list.map(function (x) {
      var el = have[x.k];
      if (el && el.__h === x.h) { delete have[x.k]; return el; }
      var tmp = document.createElement('div');
      tmp.innerHTML = x.h;
      el = tmp.firstElementChild || document.createElement('div');
      el.__k = x.k; el.__h = x.h;
      return el;
    });
    for (var k in have) if (Object.prototype.hasOwnProperty.call(have, k) && have[k].parentNode === box) box.removeChild(have[k]);
    for (i = 0; i < box.children.length; i++) if (!box.children[i].__k) { box.removeChild(box.children[i]); i--; }
    want.forEach(function (el, j) { if (box.children[j] !== el) box.insertBefore(el, box.children[j] || null); });
  }
  function setHtml(el, h) { if (el.__h !== h) { el.innerHTML = h; el.__h = h; } }

  // ---- rendering: trips list -------------------------------------------------------------------
  function tripWhen(t, now) {
    var today = Model.todayIn(t, now), st = Model.tripStatus(t, now);
    if (st === 'current') return { cls: 'now', txt: 'Day ' + (Model.diffDays(today, t.d0) + 1) + ' of ' + (Model.diffDays(t.d1, t.d0) + 1) };
    if (st === 'upcoming') return { cls: 'up', txt: relDays(Model.diffDays(t.d0, today)) };
    return { cls: 'past', txt: relDays(Model.diffDays(t.d1, today)).replace(/^yesterday$/, 'ended yesterday') };
  }
  function tripCard(t, now) {
    var w = tripWhen(t, now), plans = Model.tripPlans(state, t.id).filter(function (p) { return !p.a; }).length;
    var nextTxt = '';
    if (w.cls === 'now') {
      var m = Model.mainPlan(state, t.id), td = m ? Model.today(state, t, m.id, now) : null;
      if (td && td.next) nextTxt = 'Next: ' + Model.titleOf(td.next.it) + ' · ' + Model.fmtCountdown(td.next.at - now);
    }
    return '<button type="button" class="it-tcard it-c-' + t.col + (w.cls === 'past' ? ' past' : '') + '" data-act="open-trip" data-id="' + esc(t.id) + '">' +
      '<span class="it-cover" aria-hidden="true">' + esc(t.em) + '</span>' +
      '<span class="it-tc-main"><span class="it-tc-name">' + esc(t.n) + '</span>' +
      '<span class="it-tc-sub">' + esc((t.dst ? t.dst + ' · ' : '') + Model.fmtRange(t.d0, t.d1)) + '</span>' +
      (nextTxt ? '<span class="it-tc-next">' + esc(nextTxt) + '</span>' : '') + '</span>' +
      '<span class="it-tc-side"><span class="it-when ' + w.cls + '">' + esc(w.txt) + '</span>' +
      '<span class="it-tc-meta">' + [t.ppl.length ? plural(t.ppl.length, 'traveler') : '', plans > 1 ? plans + ' plans' : ''].filter(Boolean).join(' · ') + '</span></span></button>';
  }
  function renderTrips() {
    var now = nowMs(), s = Model.sortTrips(state, now), h = '';
    var n = s.current.length + s.upcoming.length + s.past.length;
    if (!n) {
      h = '<div class="it-empty"><div class="it-empty-ic" aria-hidden="true">✈️</div>' +
        '<div class="it-empty-t">Plan a trip, day by day</div>' +
        '<p>Add flights, stays, reservations and ideas with their own local times — then sketch a Plan B, compare the two, let everyone vote and pick one.</p>' +
        '<div class="it-empty-acts"><button type="button" class="it-btn primary" data-act="new-trip">New trip</button>' +
        '<button type="button" class="it-btn" data-act="example">Try an example</button></div>' +
        '<ul class="it-tips"><li><b>Time zones</b> — flights show local times at both ends and the real duration.</li>' +
        '<li><b>Proposals</b> — offer options for a day or an afternoon and vote on them.</li>' +
        '<li><b>Today</b> — during the trip, see what’s now and what’s next.</li></ul></div>';
    } else {
      [['Now', s.current], ['Upcoming', s.upcoming], ['Past', s.past]].forEach(function (g) {
        if (!g[1].length) return;
        var list = g[1], more = '';
        if (g[0] === 'Past' && list.length > 6 && !P.allPast) { more = '<button type="button" class="it-link" data-act="all-past">Show all ' + list.length + ' past trips</button>'; list = list.slice(0, 6); }
        h += '<section class="it-sec"><h3 class="it-lbl">' + g[0] + '</h3><div class="it-tlist">' + list.map(function (t) { return tripCard(t, now); }).join('') + '</div>' + more + '</section>';
      });
      h += '<div class="it-foot"><button type="button" class="it-btn primary wide" data-act="new-trip">＋ New trip</button></div>';
    }
    setHtml(P.top, '');
    P.top.hidden = true;
    P.view = 'trips';
    setHtml(P.body, '<div class="it-trips">' + h + '</div>');
  }

  // ---- rendering: trip ---------------------------------------------------------------------------
  function curPlan(t) {
    var p = P.pid && state.plans[P.pid];
    if (!p || p.t !== t.id || p.g) { p = Model.mainPlan(state, t.id); P.pid = p ? p.id : ''; }
    return p;
  }
  function tabsFor(t) {
    var tabs = [['plan', 'Plan']];
    if (Model.tripStatus(t, nowMs()) === 'current') tabs.unshift(['today', 'Today']);
    tabs.push(['compare', 'Compare'], ['budget', 'Budget']);
    return tabs;
  }
  function renderTrip() {
    var t = trip();
    if (!t) { P.view = 'trips'; return renderTrips(); }
    var tabs = tabsFor(t);
    if (!tabs.some(function (x) { return x[0] === P.tab; })) P.tab = 'plan';
    var top = '<div class="it-bar">' +
      '<button type="button" class="it-ib it-back" data-act="back" aria-label="All trips" title="All trips">‹</button>' +
      '<span class="it-cover sm it-c-' + t.col + '" aria-hidden="true">' + esc(t.em) + '</span>' +
      '<button type="button" class="it-bar-t" data-act="edit-trip" title="Edit trip"><b>' + esc(t.n) + '</b><small>' + esc([Model.fmtRange(t.d0, t.d1), t.ppl.length ? plural(t.ppl.length, 'traveler') : '', t.dst].filter(Boolean).join(' · ')) + '</small></button>' +
      '<button type="button" class="it-ib" data-act="trip-menu" aria-label="Trip actions" title="Share, export, print…">⋯</button></div>' +
      '<div class="it-tabs" role="tablist">' + tabs.map(function (x) {
        return '<button type="button" role="tab" class="it-tab' + (P.tab === x[0] ? ' on' : '') + '" aria-selected="' + (P.tab === x[0]) + '" data-act="tab" data-tab="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    P.top.hidden = false;
    setHtml(P.top, top);
    if (P.view !== 'trip' || P.shown !== t.id + '/' + P.tab) {
      P.view = 'trip';
      P.shown = t.id + '/' + P.tab;
      P.body.innerHTML = ''; P.body.__h = null;
      P.body.scrollTop = 0;
    }
    if (P.tab === 'plan') renderPlan(t);
    else if (P.tab === 'today') renderToday(t);
    else if (P.tab === 'compare') renderCompare(t);
    else renderBudget(t);
  }

  // plan chips (Plan / Budget tabs)
  function planChips(t, act) {
    var ps = Model.tripPlans(state, t.id), main = Model.mainPlan(state, t.id), cur = curPlan(t);
    var open = ps.filter(function (p) { return !p.a; }), arch = ps.filter(function (p) { return p.a; });
    var shown = P.showArch ? ps : open;
    if (cur && cur.a && !P.showArch) shown = shown.concat([cur]);
    var h = '<div class="it-chips" role="tablist" aria-label="Plans">' + shown.map(function (p) {
      var on = cur && p.id === cur.id, isMain = main && p.id === main.id;
      return '<button type="button" role="tab" aria-selected="' + on + '" class="it-chip' + (on ? ' on' : '') + (p.a ? ' arch' : '') + '" data-act="' + act + '" data-id="' + esc(p.id) + '" title="' + esc(p.n + (isMain ? ' — main plan' : p.a ? ' — archived' : ' — proposal')) + '">' +
        (isMain ? '<span class="it-star" aria-label="main plan">★</span>' : '') + esc(p.n) + '</button>';
    }).join('');
    if (arch.length) h += '<button type="button" class="it-chip ghost" data-act="show-arch">' + (P.showArch ? 'Hide archived' : arch.length + ' archived') + '</button>';
    h += '<button type="button" class="it-chip add" data-act="new-plan" aria-label="New plan" title="New plan (blank or a copy)">＋</button></div>';
    return h;
  }
  function planBar(t, p) {
    var main = Model.mainPlan(state, t.id), m = Model.metrics(state, t, p.id);
    var stats = '<span class="it-pstats">' + [m.cost ? moneyShort(t, m.cost) : '', m.travel ? Model.fmtDur(m.travel) + ' travel' : '', m.items ? m.pace : ''].filter(Boolean).map(esc).join(' · ') + '</span>';
    if (p.a) return '<div class="it-pbar arch"><span class="it-badge">Archived</span>' + stats + '<span class="it-sp"></span>' +
      '<button type="button" class="it-btn sm" data-act="restore-plan" data-id="' + esc(p.id) + '">Restore</button>' +
      '<button type="button" class="it-ib sm" data-act="plan-menu" aria-label="Plan actions">⋯</button></div>';
    if (main && p.id !== main.id) {
      var tl = Model.tally(state, t.id, Model.tripPlans(state, t.id).filter(function (x) { return !x.a; }).map(function (x) { return x.id; }), t.ppl);
      return '<div class="it-pbar prop"><span class="it-badge vio">Proposal</span>' + stats + '<span class="it-sp"></span>' +
        '<button type="button" class="it-btn sm" data-act="go-compare">Compare' + (tl.voted ? ' · ' + tl.voted + '/' + tl.of + ' voted' : ' & vote') + '</button>' +
        '<button type="button" class="it-btn sm primary" data-act="choose-plan" data-id="' + esc(p.id) + '">Choose this plan</button>' +
        '<button type="button" class="it-ib sm" data-act="plan-menu" aria-label="Plan actions">⋯</button></div>';
    }
    return '<div class="it-pbar"><span class="it-badge acc">Main plan</span>' + stats + '<span class="it-sp"></span>' +
      '<button type="button" class="it-ib sm" data-act="plan-menu" aria-label="Plan actions" title="Rename, duplicate, propose…">⋯</button></div>';
  }
  function timeCell(r, t) {
    var it = r.it, tm = r.tm, home = t.tz;
    if (r.role === 'stay') return '<span class="it-time stay" aria-hidden="true">·</span>';
    if (r.role === 'end') {
      var zoneEnd = tm.ez !== home && tm.e != null && Model.offsetAt(tm.ez, tm.e) !== Model.offsetAt(home, tm.e);
      return '<span class="it-time">' + (it.e ? '<b>' + esc(T(it.e)) + '</b>' + (zoneEnd ? '<em>' + esc(Model.zoneAbbr(tm.ez, tm.e)) + '</em>' : '') : '<b class="dim">–</b>') + '</span>';
    }
    if (!it.s) return '<span class="it-time"><b class="dim">' + (it.k === 'note' ? '' : 'any') + '</b></span>';
    var zoneS = tm.s != null && tm.sz !== home && Model.offsetAt(tm.sz, tm.s) !== Model.offsetAt(home, tm.s);
    var endSame = it.e && it.k !== 'lodging' && tm.ed === it.d;
    var zoneE = endSame && tm.ez !== tm.sz && Model.offsetAt(tm.ez, tm.e) !== Model.offsetAt(tm.sz, tm.s);
    return '<span class="it-time"><b>' + esc(T(it.s)) + '</b>' + (zoneS ? '<em>' + esc(Model.zoneAbbr(tm.sz, tm.s)) + '</em>' : '') +
      (endSame ? '<i>' + esc(T(it.e)) + (zoneE ? ' ' + esc(Model.zoneAbbr(tm.ez, tm.e)) : '') + '</i>' : '') + '</span>';
  }
  function subLine(r, t) {
    var it = r.it, tm = r.tm, bits = [];
    if (r.role === 'stay') return '';
    if (r.role === 'end') {
      if (K[it.k].move && it.l2 && it.l2.n) bits.push(it.l2.n);
      else if (it.l && it.l.n && it.k !== 'lodging') bits.push(it.l.n);
      var d = Model.durMin(it, t);
      if (K[it.k].move && d > 0 && d < 24 * 60) bits.push(Model.fmtDur(d));
      return bits.map(esc).join(' · ');
    }
    var place = Model.placeText(it);
    if (place && place !== it.ti) bits.push(place);
    if (it.no) bits.push(it.no);
    var dm = Model.durMin(it, t);
    if (K[it.k].move && dm > 0) bits.push(Model.fmtDur(dm));
    var shift = Model.dayShift(it, t);
    if (it.e && it.k !== 'lodging' && shift) bits.push((K[it.k].move ? 'arrives ' : 'ends ') + T(it.e) + (tm.ez !== tm.sz ? ' ' + Model.zoneAbbr(tm.ez, tm.e) : '') + ' ' + (shift > 0 ? '+' : '−') + Math.abs(shift) + 'd');
    if (it.k === 'lodging') { var nn = Model.diffDays(tm.ed, it.d); bits.push(plural(nn, 'night')); }
    if (it.cf) bits.push('#' + it.cf);
    if (it.at.length) bits.push('📎 ' + it.at.length);
    return bits.map(esc).join(' · ');
  }
  function rowHtml(r, t, j, opt) {
    var it = r.it, k = it.k, role = r.role, warn = r.tm.err;
    var title = role === 'stay' ? (k === 'lodging' ? 'Staying at ' : 'Continues: ') + Model.titleOf(it) :
      role === 'end' ? K[k].endWord + ' · ' + Model.titleOf(it) : Model.titleOf(it);
    var cls = 'it-row it-k-' + K[k].col + (role !== 'start' ? ' ' + role : '') + (warn ? ' warn' : '') + (j && j.order ? ' order' : '') + (opt && opt.now === it.id ? ' now' : '');
    var drag = role === 'start' && !(opt && opt.noDrag);
    var sub = subLine(r, t);
    return '<div class="' + cls + '" data-id="' + esc(it.id) + '" data-role="' + role + '" tabindex="0" role="button" aria-label="' + esc(title) + '">' +
      (drag ? '<span class="it-grip" data-drag aria-hidden="true" title="Drag to move"></span>' : '<span class="it-grip off" aria-hidden="true"></span>') +
      timeCell(r, t) +
      '<span class="it-kic" aria-hidden="true">' + K[k].icon + '</span>' +
      '<span class="it-rt"><span class="it-ti">' + esc(title) + '</span>' + (sub ? '<span class="it-sub">' + sub + '</span>' : '') +
      (warn ? '<span class="it-sub warn">⚠ ' + esc(warn) + '</span>' : '') + '</span>' +
      (role === 'start' && it.c ? '<span class="it-cost">' + esc(moneyShort(t, it.c)) + '</span>' : '') + '</div>';
  }
  function joinHtml(j) {
    if (!j) return '';
    var parts = [], cls = 'it-join';
    if (j.overlap) { cls += ' over'; parts.push('<b>⚠ ' + (j.during ? 'Clashes with the item above' : 'Overlaps by ' + esc(Model.fmtDur(j.overlap))) + '</b>'); }
    else if (j.tight != null) { cls += ' tight'; parts.push('<b>' + (j.tight > 0 ? 'Tight · ' + esc(Model.fmtDur(j.tight)) + ' to get there' : 'Back to back · no time to get there') + '</b>'); }
    else if (j.free) { cls += ' free'; parts.push('<b>Free time · ' + esc(Model.fmtDur(j.free)) + '</b>'); }
    if (j.order && !j.overlap) parts.push('<span>out of time order</span>');
    if (j.km) parts.push('<span>' + esc(Model.fmtKm(j.km)) + '</span>');
    if (!parts.length) return '';
    return '<div class="' + cls + '">' + parts.join('<i>·</i>') + '</div>';
  }
  function rowsHtml(rows, t, opt) {
    var joins = Model.analyzeDay(rows, t), h = '';
    rows.forEach(function (r, i) { h += joinHtml(joins[i]) + rowHtml(r, t, joins[i], opt); });
    return h;
  }
  function dayStats(d, t) {
    var cost = 0, n = 0;
    d.rows.forEach(function (r) { if (r.role === 'start') { n++; cost += r.it.c || 0; } });
    return [n ? plural(n, 'item') : '', cost ? moneyShort(t, cost) : ''].filter(Boolean).join(' · ');
  }
  function groupHtml(g, t) {
    var ops = Model.options(state, g.id), slot = g.s ? T(g.s) + (g.e ? '–' + T(g.e) : '') : 'all day';
    if (g.win) {
      var w = state.plans[g.win], others = ops.filter(function (o) { return o.id !== g.win; });
      return '<div class="it-prop done" data-gid="' + esc(g.id) + '"><span class="it-prop-ic" aria-hidden="true">✓</span>' +
        '<span class="it-prop-t">Decided' + (g.n ? ' · ' + esc(g.n) : '') + ': <b>' + esc(w ? w.n : 'an option') + '</b></span>' +
        (others.length ? '<button type="button" class="it-link" data-act="group-menu" data-gid="' + esc(g.id) + '">' + plural(others.length, 'other option') + '</button>' : '') + '</div>';
    }
    var open = ops.filter(function (o) { return !o.a; });
    var sel = P.optSel[g.id] && state.plans[P.optSel[g.id]] && !state.plans[P.optSel[g.id]].a ? P.optSel[g.id] : (open[0] && open[0].id);
    var tl = Model.tally(state, g.id, open.map(function (o) { return o.id; }), t.ppl);
    var h = '<div class="it-prop" data-gid="' + esc(g.id) + '">' +
      '<div class="it-prop-h"><span class="it-prop-ic" aria-hidden="true">🗳️</span><span class="it-prop-t"><b>' + esc(g.n || 'Proposal') + '</b><small>' + esc(slot + ' · ' + plural(open.length, 'option') + (tl.voted ? ' · ' + tl.voted + '/' + tl.of + ' voted' : '')) + '</small></span>' +
      '<button type="button" class="it-ib sm" data-act="group-menu" data-gid="' + esc(g.id) + '" aria-label="Proposal actions">⋯</button></div>' +
      '<div class="it-otabs" role="tablist">' + open.map(function (o) {
        var m = Model.metrics(state, t, o.id), lead = tl.lead && tl.lead.id === o.id;
        return '<button type="button" role="tab" aria-selected="' + (o.id === sel) + '" class="it-otab' + (o.id === sel ? ' on' : '') + '" data-act="opt-sel" data-gid="' + esc(g.id) + '" data-id="' + esc(o.id) + '">' +
          '<b>' + esc(o.n) + (lead ? ' <span class="it-lead" title="Leading the vote">★</span>' : '') + '</b><small>' + esc(plural(m.items, 'item') + (m.cost ? ' · ' + moneyShort(t, m.cost) : '')) + '</small></button>';
      }).join('') + '<button type="button" class="it-otab add" data-act="opt-add" data-gid="' + esc(g.id) + '" aria-label="Add an option">＋</button></div>';
    if (sel) {
      var built = Model.buildDays(state, t, sel), rows = [];
      built.days.forEach(function (d) { rows = rows.concat(d.rows); });
      rows = rows.concat(built.ideas.map(function (it) { return { it: it, role: 'start', tm: Model.times(it, t) }; }));
      h += '<div class="it-prop-b">' + (rows.length ? rowsHtml(rows, t, { noDrag: true }) : '<div class="it-none">Nothing in this option yet.</div>') +
        '<div class="it-prop-f"><button type="button" class="it-link" data-act="add-item" data-key="' + esc(g.d) + '" data-pid="' + esc(sel) + '">＋ Add to “' + esc(state.plans[sel].n) + '”</button><span class="it-sp"></span>' +
        '<button type="button" class="it-btn sm" data-act="go-compare" data-set="' + esc(g.id) + '">Compare & vote</button>' +
        '<button type="button" class="it-btn sm primary" data-act="choose-opt" data-gid="' + esc(g.id) + '" data-id="' + esc(sel) + '">Choose</button></div></div>';
    }
    return h + '</div>';
  }
  function dayHtml(d, t, groups, nowInfo) {
    var stats = dayStats(d, t), isToday = nowInfo && nowInfo.day === d.key;
    var gh = groups.filter(function (g) { return g.d === d.key; }).map(function (g) { return groupHtml(g, t); }).join('');
    var mapBtn = d.rows.filter(function (r) { return r.role === 'start' && (Model.hasCoords(Model.fromLoc(r.it)) || Model.hasCoords(Model.toLoc(r.it))); }).length >= 2;
    return '<section class="it-day' + (d.out ? ' out' : '') + (isToday ? ' today' : '') + '" data-key="' + d.key + '">' +
      '<header class="it-dh"><span class="it-dnum">' + (d.out ? 'Outside trip' : 'Day ' + d.idx) + '</span><span class="it-ddate">' + esc(Model.fmtDay(d.key)) + (isToday ? ' <span class="it-badge acc">Today</span>' : '') + '</span>' +
      '<span class="it-dstats">' + esc(stats) + '</span>' +
      (mapBtn ? '<button type="button" class="it-ib sm" data-act="day-map" data-key="' + d.key + '" aria-label="Map of the day" title="Map of the day">⌖</button>' : '') +
      '<button type="button" class="it-ib sm" data-act="day-menu" data-key="' + d.key + '" aria-label="Day actions" title="Propose, sort, insert…">⋯</button>' +
      '<button type="button" class="it-ib sm acc" data-act="add-item" data-key="' + d.key + '" aria-label="Add to ' + esc(Model.fmtDay(d.key)) + '" title="Add to this day">＋</button></header>' +
      '<div class="it-rows" data-key="' + d.key + '">' + (d.rows.length ? rowsHtml(d.rows, t, nowInfo) : '<button type="button" class="it-none add" data-act="add-item" data-key="' + d.key + '">Nothing planned — add something</button>') + '</div>' +
      gh + '</section>';
  }
  function renderPlan(t) {
    var p = curPlan(t);
    if (!p) {
      setHtml(P.body, '<div class="it-empty sm"><p>This trip has no plan yet.</p><button type="button" class="it-btn primary" data-act="new-plan-blank">Start a plan</button></div>');
      return;
    }
    if (!P.body.querySelector('.it-days')) {
      P.body.innerHTML = '<div class="it-plan"><div class="it-phead"></div><div class="it-days"></div><div class="it-ideas"></div></div>';
      P.body.__h = null;
    }
    var now = nowMs(), main = Model.mainPlan(state, t.id), nowInfo = null;
    if (main && p.id === main.id && Model.tripStatus(t, now) === 'current') {
      var td = Model.today(state, t, p.id, now);
      nowInfo = { day: td.day, now: td.cur.length ? td.cur[0].it.id : '' };
    }
    setHtml(P.body.querySelector('.it-phead'), planChips(t, 'plan-sel') + planBar(t, p));
    var built = Model.buildDays(state, t, p.id), groups = Model.groupsOf(state, p.id);
    patch(P.body.querySelector('.it-days'), built.days.map(function (d) { return { k: d.key, h: dayHtml(d, t, groups, nowInfo) }; }));
    var ih = '<section class="it-day ideas" data-key="">' +
      '<header class="it-dh"><span class="it-dnum">Ideas</span><span class="it-ddate">not scheduled yet</span><span class="it-dstats"></span>' +
      '<button type="button" class="it-ib sm acc" data-act="add-item" data-key="" aria-label="Add an idea" title="Add an idea">＋</button></header>' +
      '<div class="it-rows" data-key="">' + (built.ideas.length ? built.ideas.map(function (it) { return rowHtml({ it: it, role: 'start', tm: Model.times(it, t) }, t, null); }).join('') :
      '<div class="it-none">Drop things here you might do, then drag them onto a day.</div>') + '</div></section>';
    setHtml(P.body.querySelector('.it-ideas'), ih);
  }


  // ---- rendering: today ---------------------------------------------------------------------------
  function placeLinks(l, cls) {
    if (!l || !(l.n || Model.hasCoords(l))) return '';
    var osm = Model.osmUrl(l), app = Model.mapsAppUrl(l, IS_APPLE);
    return '<span class="it-plinks ' + (cls || '') + '">' +
      (osm ? '<a class="it-pl" href="' + esc(osm) + '" target="_blank" rel="noopener">Map</a>' : '') +
      (app ? '<a class="it-pl" href="' + esc(app) + '" target="_blank" rel="noopener">Open in Maps</a>' : '') + '</span>';
  }
  function evCard(ev, t, kind, now) {
    var it = ev.it, tm = ev.tm, end = ev.role === 'end';
    var title = end ? K[it.k].endWord + ' · ' + Model.titleOf(it) : Model.titleOf(it);
    var when = end ? (it.e ? T(it.e) : '') : Model.timeText(it, t, h12());
    var loc = end ? Model.toLoc(it) : Model.fromLoc(it);
    var extra = '';
    if (kind === 'now') {
      var span = ev.end - ev.at, done = Math.max(0, Math.min(1, span > 0 ? (now - ev.at) / span : 1));
      extra = '<div class="it-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(done * 100) + '"><i style="width:' + (done * 100).toFixed(1) + '%"></i></div>' +
        '<div class="it-td-left" data-left="' + ev.end + '">' + esc(Model.fmtCountdown(ev.end - now)) + ' left</div>';
    }
    return '<div class="it-td-card ' + kind + ' it-k-' + K[it.k].col + '" data-id="' + esc(it.id) + '" data-act="open-item" role="button" tabindex="0">' +
      '<div class="it-td-row"><span class="it-kic" aria-hidden="true">' + K[it.k].icon + '</span><span class="it-rt"><span class="it-ti">' + esc(title) + '</span>' +
      '<span class="it-sub">' + esc([when, end ? '' : (it.no || ''), it.cf ? '#' + it.cf : ''].filter(Boolean).join(' · ')) + '</span></span></div>' +
      (loc && loc.n ? '<div class="it-td-loc">📍 ' + esc(Model.placeText(it) || loc.n) + '</div>' : '') + placeLinks(loc) + extra + '</div>';
  }
  function renderToday(t) {
    var p = Model.mainPlan(state, t.id), now = nowMs();
    if (!p) { setHtml(P.body, '<div class="it-empty sm"><p>No plan yet.</p></div>'); return; }
    var td = Model.today(state, t, p.id, now), w = Model.utcToWall(now, td.zone);
    var h = '<div class="it-today"><div class="it-td-h"><span class="it-lbl">' + esc((td.idx ? 'Day ' + td.idx + ' of ' + (Model.diffDays(t.d1, t.d0) + 1) + ' · ' : '') + Model.fmtDay(td.day)) + '</span>' +
      '<span class="it-td-clock" title="' + esc(td.zone) + '">' + esc(T(w.t) + ' · ' + Model.zoneCity(td.zone)) + '</span></div>';
    if (td.cur.length) h += '<div class="it-lbl it-td-l">Now</div>' + td.cur.map(function (ev) { return evCard(ev, t, 'now', now); }).join('');
    if (td.next) {
      var nd = Model.utcToWall(td.next.at, td.next.role === 'end' ? td.next.tm.ez : td.next.tm.sz).d;
      h += '<div class="it-lbl it-td-l">Next' + (nd !== td.day ? ' · ' + esc(Model.fmtDay(nd)) : '') + '</div>' +
        '<div class="it-count" aria-live="off"><span class="it-count-v" data-at="' + td.next.at + '">' + esc(Model.fmtCountdown(td.next.at - now)) + '</span><span class="it-count-l">until it starts</span></div>' +
        evCard(td.next, t, 'next', now);
    } else if (!td.cur.length) h += '<div class="it-none">Nothing else on the clock for this trip.</div>';
    if (td.later.length) h += '<div class="it-lbl it-td-l">Later today</div><div class="it-td-list">' + td.later.map(function (ev) {
      return rowHtml({ it: ev.it, role: ev.role, tm: ev.tm }, t, null, { noDrag: true });
    }).join('') + '</div>';
    if (td.untimed.length) h += '<div class="it-lbl it-td-l">Any time today</div><div class="it-td-list">' + td.untimed.map(function (it) {
      return rowHtml({ it: it, role: 'start', tm: Model.times(it, t) }, t, null, { noDrag: true });
    }).join('') + '</div>';
    var props = Model.groupsOf(state, p.id).filter(function (g) { return !g.win && g.d === td.day; });
    if (props.length) h += '<div class="it-lbl it-td-l">Still to decide</div>' + props.map(function (g) {
      var ops = Model.options(state, g.id).filter(function (o) { return !o.a; });
      return '<div class="it-prop done"><span class="it-prop-ic" aria-hidden="true">🗳️</span><span class="it-prop-t"><b>' + esc(g.n || 'Proposal') + '</b> · ' +
        esc((g.s ? T(g.s) + (g.e ? '–' + T(g.e) : '') : 'all day') + ' · ' + ops.map(function (o) { return o.n; }).join(' or ')) + '</span>' +
        '<button type="button" class="it-link" data-act="go-compare" data-set="' + esc(g.id) + '">Vote</button></div>';
    }).join('');
    if (td.tonight) {
      var lt = td.tonight, ltm = Model.times(lt, t);
      h += '<div class="it-lbl it-td-l">Tonight</div><div class="it-td-card tonight it-k-' + K.lodging.col + '" data-id="' + esc(lt.id) + '" data-act="open-item" role="button" tabindex="0">' +
        '<div class="it-td-row"><span class="it-kic" aria-hidden="true">' + K.lodging.icon + '</span><span class="it-rt"><span class="it-ti">' + esc(Model.titleOf(lt)) + '</span>' +
        '<span class="it-sub">' + esc([ltm.ed ? 'Check-out ' + Model.fmtDay(ltm.ed) + (lt.e ? ' · ' + T(lt.e) : '') : '', lt.cf ? '#' + lt.cf : ''].filter(Boolean).join(' · ')) + '</span></span></div>' +
        (lt.l && lt.l.n ? '<div class="it-td-loc">📍 ' + esc(Model.placeText(lt) || lt.l.n) + '</div>' : '') + placeLinks(lt.l) + '</div>';
    }
    if (td.done.length) h += '<details class="it-done"><summary class="it-lbl">Earlier today · ' + td.done.length + '</summary><div class="it-td-list">' + td.done.map(function (ev) {
      return rowHtml({ it: ev.it, role: ev.role, tm: ev.tm }, t, null, { noDrag: true });
    }).join('') + '</div></details>';
    h += '<div class="it-foot"><button type="button" class="it-btn wide" data-act="tab" data-tab="plan">See the whole plan</button></div></div>';
    var open = P.body.querySelector('details.it-done[open]');
    setHtml(P.body, h);
    if (open) { var d = P.body.querySelector('details.it-done'); if (d) d.open = true; }
  }
  // Cheap 1 s update of the countdowns (no re-render).
  function tickToday() {
    if (!P || P.tab !== 'today' || P.view !== 'trip') return;
    var now = nowMs(), stale = false;
    P.body.querySelectorAll('[data-at]').forEach(function (el) {
      var at = +el.getAttribute('data-at');
      if (at <= now) stale = true; else el.textContent = Model.fmtCountdown(at - now);
    });
    P.body.querySelectorAll('[data-left]').forEach(function (el) {
      var at = +el.getAttribute('data-left');
      if (at <= now) stale = true; else el.textContent = Model.fmtCountdown(at - now) + ' left';
    });
    if (stale) render();
  }

  // ---- rendering: compare + vote -------------------------------------------------------------------
  function cmpSets(t) {
    var main = Model.mainPlan(state, t.id), sets = [{ id: t.id, label: 'Whole plans', opts: Model.tripPlans(state, t.id).filter(function (p) { return !p.a; }) }];
    Model.tripPlans(state, t.id).forEach(function (p) {
      if (p.a) return;
      Model.groupsOf(state, p.id).forEach(function (g) {
        if (g.win) return;
        sets.push({ id: g.id, label: (g.n || 'Proposal') + ' · ' + Model.fmtDay(g.d, { noDow: true }) + (main && p.id !== main.id ? ' (' + p.n + ')' : ''), opts: Model.options(state, g.id).filter(function (o) { return !o.a; }), g: g });
      });
    });
    return sets;
  }
  function renderCompare(t) {
    var sets = cmpSets(t), set = null;
    sets.forEach(function (s) { if (s.id === P.cmpSet) set = s; });
    if (!set) { set = sets[0]; P.cmpSet = set.id; }
    var ids = (P.cmpIds[set.id] || []).filter(function (id) { return set.opts.some(function (o) { return o.id === id; }); });
    if (ids.length < 2) ids = set.opts.slice(0, 3).map(function (o) { return o.id; });
    P.cmpIds[set.id] = ids;
    var h = '<div class="it-cmp">';
    if (sets.length > 1) h += '<div class="it-chips scroll" role="tablist" aria-label="What to compare">' + sets.map(function (s) {
      return '<button type="button" role="tab" aria-selected="' + (s.id === set.id) + '" class="it-chip' + (s.id === set.id ? ' on' : '') + '" data-act="cmp-set" data-id="' + esc(s.id) + '">' + (s.g ? '🗳️ ' : '') + esc(s.label) + '</button>';
    }).join('') + '</div>';
    if (set.opts.length < 2) {
      h += '<div class="it-empty sm"><div class="it-empty-ic" aria-hidden="true">⚖️</div><div class="it-empty-t">Nothing to compare yet</div>' +
        '<p>Make a second plan — a blank one or a copy of this one to riff on — then compare cost, travel time and pace, and vote.</p>' +
        '<div class="it-empty-acts"><button type="button" class="it-btn primary" data-act="dup-plan">Duplicate the main plan</button><button type="button" class="it-btn" data-act="new-plan-blank">Blank plan</button></div>' +
        '<p class="it-hint">For one day or an afternoon, use a day’s ⋯ → “Propose alternatives”.</p></div></div>';
      setHtml(P.body, h);
      return;
    }
    if (set.opts.length > 2) h += '<div class="it-pick"><span class="it-lbl">Show</span>' + set.opts.map(function (o) {
      var on = ids.indexOf(o.id) !== -1;
      return '<button type="button" class="it-tog' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="cmp-pick" data-id="' + esc(o.id) + '">' + esc(o.n) + '</button>';
    }).join('') + '</div>';
    var cols = ids.map(function (id) { return state.plans[id]; }), ms = cols.map(function (p) { return Model.metrics(state, t, p.id); });
    var main = Model.mainPlan(state, t.id), isPlans = set.id === t.id;
    var best = function (vals, low) { var b = low ? Math.min.apply(null, vals) : Math.max.apply(null, vals); return vals.map(function (v) { return v === b && vals.some(function (x) { return x !== b; }); }); };
    var row = function (label, vals, fmt, low, tip) {
      var bs = low == null ? vals.map(function () { return false; }) : best(vals, low);
      return '<tr><th scope="row">' + esc(label) + (tip ? ' <span class="it-i" title="' + esc(tip) + '">i</span>' : '') + '</th>' + vals.map(function (v, i) { return '<td class="' + (bs[i] ? 'best' : '') + '">' + fmt(v, i) + '</td>'; }).join('') + '</tr>';
    };
    var paceOrder = { relaxed: 0, moderate: 1, busy: 2 };
    h += '<div class="it-tblw"><table class="it-cmpt"><thead><tr><th></th>' + cols.map(function (p) {
      var tag = isPlans && main && p.id === main.id ? '<span class="it-star" title="main plan">★</span> ' : '';
      return '<th scope="col"><button type="button" class="it-colh" data-act="' + (isPlans ? 'plan-open' : 'opt-open') + '" data-id="' + esc(p.id) + '" title="Open">' + tag + esc(p.n) + '</button></th>';
    }).join('') + '</tr></thead><tbody>' +
      row('Total cost', ms.map(function (m) { return m.cost; }), function (v) { return v ? esc(moneyShort(t, v)) : '<span class="dim">–</span>'; }, true) +
      (t.ppl.length > 1 ? row('Per person', ms.map(function (m) { return Math.round(m.cost / t.ppl.length); }), function (v) { return v ? esc(moneyShort(t, v)) : '<span class="dim">–</span>'; }, true) : '') +
      row('Travel time', ms.map(function (m) { return m.travel; }), function (v) { return v ? esc(Model.fmtDur(v)) : '<span class="dim">–</span>'; }, true, 'Flights, trains, buses, drives and transit with start and end times') +
      row('Distance', ms.map(function (m) { return m.km; }), function (v) { return v ? esc(Model.fmtKm(v)) : '<span class="dim">–</span>'; }, true, 'As the crow flies between places with coordinates') +
      row('Activities', ms.map(function (m) { return m.activities; }), function (v) { return String(v); }, null) +
      row('Meals', ms.map(function (m) { return m.meals; }), function (v) { return String(v); }, null) +
      row('Pace', ms.map(function (m) { return paceOrder[m.pace]; }), function (v, i) {
        var m = ms[i];
        return '<span class="it-pace p' + v + '">' + esc(m.pace) + '</span><small>' + esc(m.busyAvg.toFixed(1) + ' h · ' + m.stopsAvg.toFixed(1) + ' stops a day') + '</small>';
      }, null, 'Hours on the clock plus stops per day: relaxed, moderate or busy') +
      row('Free time', ms.map(function (m) { return Math.round(m.freeAvg * 10) / 10; }), function (v) { return v ? esc(v.toFixed(1) + ' h a day') : '<span class="dim">–</span>'; }, false, 'Gaps of 2 hours or more between 8 am and 10 pm') +
      (isPlans ? row('Open proposals', ms.map(function (m) { return m.open; }), function (v) { return v ? String(v) : '<span class="dim">–</span>'; }, null) : '') +
      '</tbody></table></div>';
    // votes
    var tl = Model.tally(state, set.id, set.opts.map(function (o) { return o.id; }), t.ppl);
    h += '<div class="it-lbl it-sec-l">Votes <span class="it-hint">tap in order of preference — 1st, 2nd…</span></div>';
    if (!t.ppl.length) h += '<div class="it-none">Add travelers to the trip to record their votes. <button type="button" class="it-link" data-act="edit-trip">Edit trip</button></div>';
    else h += '<div class="it-votes">' + t.ppl.map(function (pp) {
      var r = Model.getVote(state, set.id, pp.id);
      return '<div class="it-vrow"><span class="it-who it-c-' + pp.col + '" title="' + esc(pp.n) + '">' + esc(pp.n) + '</span><span class="it-vopts">' + set.opts.map(function (o) {
        var i = r.indexOf(o.id);
        return '<button type="button" class="it-vopt' + (i === 0 ? ' first' : i > 0 ? ' ranked' : '') + '" aria-pressed="' + (i !== -1) + '" data-act="vote" data-set="' + esc(set.id) + '" data-who="' + esc(pp.id) + '" data-id="' + esc(o.id) + '">' +
          (i !== -1 ? '<span class="it-rank">' + (i + 1) + '</span>' : '') + esc(o.n) + '</button>';
      }).join('') + '</span></div>';
    }).join('') + '</div>';
    var maxPts = Math.max.apply(null, tl.rows.map(function (r) { return r.pts; }).concat([1]));
    h += '<div class="it-tally">' + tl.ranked.map(function (r) {
      var o = state.plans[r.id];
      return '<div class="it-trow' + (tl.lead && tl.lead.id === r.id ? ' lead' : '') + '"><span class="it-tname">' + esc(o.n) + '</span><span class="it-tbar"><i style="width:' + (r.pts / maxPts * 100).toFixed(1) + '%"></i></span>' +
        '<span class="it-tpts">' + plural(r.pts, 'pt') + (r.first ? ' · ' + r.first + ' first' : '') + '</span></div>';
    }).join('') + '<div class="it-tnote">' + esc(tl.voted ? tl.voted + ' of ' + tl.of + ' voted' + (tl.tie ? ' · tied' : tl.lead ? ' · ' + state.plans[tl.lead.id].n + ' leads' : '') : 'No votes yet') + '</div></div>';
    var pickId = tl.lead ? tl.lead.id : (P.cmpChoose && ids.indexOf(P.cmpChoose) !== -1 ? P.cmpChoose : ids[0]);
    var pick = state.plans[pickId];
    var already = isPlans && main && pick && pick.id === main.id;
    var chAttr = function (id) { return ' data-act="' + (isPlans ? 'choose-plan' : 'choose-opt') + '" data-id="' + esc(id) + '"' + (isPlans ? '' : ' data-gid="' + esc(set.id) + '"'); };
    var alts = cols.filter(function (p) { return p.id !== pickId && !(isPlans && main && p.id === main.id); });
    h += '<div class="it-choose">' + (already
      ? '<span class="it-hint">“' + esc(pick.n) + '” is the main plan' + (tl.lead && tl.lead.id === pick.id ? ' and leads the vote' : '') + '.</span>' + (alts.length ? '<span class="it-or">Switch to</span>' : '')
      : '<button type="button" class="it-btn primary wide"' + chAttr(pickId) + '>Choose “' + esc(pick.n) + '”</button>' + (alts.length ? '<span class="it-or">or</span>' : '')) +
      alts.map(function (p) { return '<button type="button" class="it-btn sm"' + chAttr(p.id) + '>' + esc(p.n) + '</button>'; }).join('') + '</div>';
    if (isPlans) h += '<p class="it-hint">Choosing makes it the main plan; the others are archived, not deleted.</p>';
    // day-by-day diff (first two shown)
    var a = cols[0], b = cols[1];
    if (P.cmpDiff && P.cmpDiff.length === 2 && ids.indexOf(P.cmpDiff[0]) !== -1 && ids.indexOf(P.cmpDiff[1]) !== -1) { a = state.plans[P.cmpDiff[0]]; b = state.plans[P.cmpDiff[1]]; }
    h += '<div class="it-lbl it-sec-l">Day by day</div>';
    if (cols.length > 2) h += '<div class="it-pick">' + [[cols[0], cols[1]], [cols[0], cols[2]], [cols[1], cols[2]]].map(function (pr) {
      var on = pr[0].id === a.id && pr[1].id === b.id;
      return '<button type="button" class="it-tog' + (on ? ' on' : '') + '" data-act="cmp-diff" data-a="' + esc(pr[0].id) + '" data-b="' + esc(pr[1].id) + '">' + esc(pr[0].n) + ' vs ' + esc(pr[1].n) + '</button>';
    }).join('') + '</div>';
    var diff = Model.diffPlans(state, t, a.id, b.id);
    h += '<div class="it-diff"><div class="it-dleg"><span class="it-dk a">−</span> only in ' + esc(a.n) + '<span class="it-dk b">+</span> only in ' + esc(b.n) + '<span class="it-dk c">~</span> changed</div>';
    if (!diff.length) h += '<div class="it-none">Both are empty.</div>';
    diff.forEach(function (d) {
      var label = d.key ? Model.fmtDay(d.key) : 'Ideas', idx = d.key ? Model.diffDays(d.key, t.d0) + 1 : 0;
      h += '<div class="it-dday' + (d.same ? ' same' : '') + '"><div class="it-ddh"><b>' + (idx >= 1 && d.key <= t.d1 ? 'Day ' + idx + ' · ' : '') + esc(label) + '</b>' + (d.same ? '<span class="it-hint">same in both</span>' : '') + '</div>';
      if (!d.same) h += d.rows.map(function (r) {
        var it = r.st === 'b' ? r.b : r.a, mark = r.st === 'a' ? 'a' : r.st === 'b' ? 'b' : r.st === 'same' ? 's' : 'c';
        var sym = { a: '−', b: '+', c: '~', s: '=' }[mark], det = '';
        if (r.st === 'changed') det = r.what.map(function (w) {
          if (w === 'time') return (r.a.s ? T(r.a.s) : 'any time') + ' → ' + (r.b.s ? T(r.b.s) : 'any time');
          if (w === 'cost') return moneyShort(t, r.a.c || 0) + ' → ' + moneyShort(t, r.b.c || 0);
          if (w === 'title') return '“' + Model.titleOf(r.a) + '” → “' + Model.titleOf(r.b) + '”';
          return 'place changed';
        }).join(' · ');
        if (r.st === 'moved') { var other = r.here === 'b' ? r.a : r.b; it = r.here === 'b' ? r.b : r.a; mark = r.here === 'b' ? 'b' : 'a'; sym = r.here === 'b' ? '+' : '−'; det = (r.here === 'b' ? 'moved here from ' : 'moved to ') + (other.d ? Model.fmtDay(other.d) : 'ideas') + ' in ' + (r.here === 'b' ? a.n : b.n); }
        return '<div class="it-drow ' + mark + '"><span class="it-dk ' + mark + '">' + sym + '</span><span class="it-dtime">' + esc(it.s ? T(it.s) : '') + '</span><span class="it-kic sm" aria-hidden="true">' + K[it.k].icon + '</span>' +
          '<span class="it-rt"><span class="it-ti">' + esc(Model.titleOf(it)) + '</span>' + (det ? '<span class="it-sub">' + esc(det) + '</span>' : '') + '</span></div>';
      }).join('');
      h += '</div>';
    });
    h += '</div></div>';
    setHtml(P.body, h);
  }

  // ---- rendering: budget ---------------------------------------------------------------------------
  function renderBudget(t) {
    var p = curPlan(t);
    if (!p) { setHtml(P.body, '<div class="it-empty sm"><p>No plan yet.</p></div>'); return; }
    var b = Model.budget(state, t, p.id), h = '<div class="it-budget">' + planChips(t, 'plan-sel');
    h += '<div class="it-reads"><div class="it-read"><span class="it-lbl">Total</span><b>' + esc(money(t, b.total)) + '</b><small>' + esc(plural(b.count, 'cost')) + '</small></div>' +
      (t.ppl.length > 1 ? '<div class="it-read"><span class="it-lbl">Per person</span><b>' + esc(money(t, b.perPerson)) + '</b><small>' + esc(plural(t.ppl.length, 'traveler')) + '</small></div>' : '') +
      '<div class="it-read"><span class="it-lbl">No payer</span><b class="' + (b.unpaid ? 'warn' : 'dim') + '">' + (b.unpaid ? esc(money(t, b.unpaid)) : '–') + '</b><small>' + (b.unpaid ? 'set “paid by”' : 'all assigned') + '</small></div></div>';
    if (!b.total) {
      h += '<div class="it-empty sm"><div class="it-empty-ic" aria-hidden="true">💶</div><div class="it-empty-t">No costs yet</div><p>Add a cost and who paid to any booking — the budget adds them up by category and works out who owes whom.</p></div></div>';
      setHtml(P.body, h);
      return;
    }
    h += '<div class="it-lbl it-sec-l">By category</div><div class="it-cats">' + Model.CATS.map(function (c) {
      var v = b.byCat[c.id];
      if (!v) return '';
      return '<div class="it-cat"><span class="it-cname">' + esc(c.label) + '</span><span class="it-cbar it-k-' + c.col + '"><i style="width:' + (v / b.total * 100).toFixed(1) + '%"></i></span><span class="it-cval">' + esc(money(t, v)) + '</span></div>';
    }).join('') + '</div>';
    if (t.ppl.length) {
      h += '<div class="it-lbl it-sec-l">Per traveler <span class="it-i" title="Paid: what they put down. Share: their part of every cost. Balance: paid minus their part of the costs that have a payer.">i</span></div>' +
        '<div class="it-tblw"><table class="it-ppl"><thead><tr><th></th><th scope="col">Paid</th><th scope="col">Share</th><th scope="col">Balance</th></tr></thead><tbody>' +
        b.people.map(function (pp) {
          var per = Model.person(t, pp.id);
          return '<tr><th scope="row"><span class="it-who it-c-' + (per ? per.col : 'teal') + '">' + esc(pp.n) + '</span></th><td>' + (pp.paid ? esc(money(t, pp.paid)) : '<span class="dim">–</span>') + '</td><td>' + esc(money(t, pp.share)) + '</td>' +
            '<td class="' + (pp.bal > 0 ? 'pos' : pp.bal < 0 ? 'neg' : '') + '">' + (pp.bal ? (pp.bal > 0 ? '+' : '−') + esc(money(t, Math.abs(pp.bal))) : '<span class="dim">–</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      h += '<div class="it-lbl it-sec-l">Settle up</div>';
      if (!b.settle.length) h += '<div class="it-none">Everyone’s even.</div>';
      else h += '<div class="it-settle">' + b.settle.map(function (s) {
        return '<div class="it-srow"><span class="it-who">' + esc(Model.person(t, s.from).n) + '</span><span class="it-arrow" aria-label="pays">→</span><span class="it-who">' + esc(Model.person(t, s.to).n) + '</span><b>' + esc(money(t, s.amt)) + '</b></div>';
      }).join('') + '</div>';
      h += '<div class="it-row-acts"><button type="button" class="it-btn sm" data-act="copy-settle">Copy settle-up</button>' +
        '<button type="button" class="it-btn sm" data-act="open-split">Open Split the Bill</button></div>';
    }
    h += '<p class="it-hint">Costs in ' + esc(t.cur) + '. Open proposals and archived plans aren’t counted.</p></div>';
    setHtml(P.body, h);
  }


  // ---- sheets ----------------------------------------------------------------------------------------
  function openSheet(sh) {
    if (!P) return;
    P.sheet = sh;
    P.sheetFocus = document.activeElement;
    renderSheet(true);
  }
  function closeSheet() {
    if (!P || !P.sheet) return;
    if (P.sheet.geoAbort) try { P.sheet.geoAbort.abort(); } catch (e) {}
    P.sheet = null;
    P.sheetEl.innerHTML = '';
    P.sheetEl.hidden = true;
    P.el.classList.remove('it-has-sheet');
    var f = P.sheetFocus;
    P.sheetFocus = null;
    if (P.dirty) render();
    if (!f || !f.isConnected || !P.el.contains(f)) f = P.body;   // keep keyboard focus in the panel (Escape chain)
    if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function renderSheet(first) {
    var sh = P.sheet;
    if (!sh) return;
    var inner = sh.type === 'item' ? itemSheet(sh) : sh.type === 'trip' ? tripSheet(sh) : sh.type === 'menu' ? menuSheet(sh) :
      sh.type === 'prompt' ? promptSheet(sh) : sh.type === 'map' ? mapSheet(sh) : sh.type === 'settings' ? settingsSheet(sh) : '';
    var scrollEl = P.sheetEl.querySelector('.it-sh-b'), keep = scrollEl ? scrollEl.scrollTop : 0;
    var ae = !first && P.sheetEl.contains(document.activeElement) ? document.activeElement : null;
    var aeSel = ae && (ae.name ? '[name="' + cssEsc(ae.name) + '"]' : ae.getAttribute('data-act') ? '[data-act="' + cssEsc(ae.getAttribute('data-act')) + '"]' + (ae.getAttribute('data-i') ? '[data-i="' + cssEsc(ae.getAttribute('data-i')) + '"]' : '') : '.it-sheet');
    P.sheetEl.innerHTML = '<div class="it-scrim" data-act="sheet-close"></div><div class="it-sheet ' + (sh.type === 'menu' ? 'menu' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(sh.title || '') + '" tabindex="-1">' + inner + '</div>';
    P.sheetEl.hidden = false;
    P.el.classList.add('it-has-sheet');
    var b = P.sheetEl.querySelector('.it-sh-b');
    if (b && !first) b.scrollTop = keep;
    if (ae) { var back = P.sheetEl.querySelector(aeSel) || P.sheetEl.querySelector('.it-sheet'); try { back.focus({ preventScroll: true }); } catch (e) {} }
    if (first) {
      var foc = P.sheetEl.querySelector('[data-autofocus]');
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      try { (foc && !coarse ? foc : P.sheetEl.querySelector('.it-sheet')).focus({ preventScroll: true }); } catch (e) {}
    }
    if (sh.type === 'item') updateItemHint();
  }
  function sheetHead(title, sub) {
    return '<div class="it-sh-h"><div class="it-sh-t"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
      '<button type="button" class="it-ib" data-act="sheet-close" aria-label="Close">×</button></div>';
  }
  function menu(title, items, sub) {
    openSheet({ type: 'menu', title: title, sub: sub, items: items.filter(Boolean) });
  }
  function menuSheet(sh) {
    return sheetHead(sh.title, sh.sub) + '<div class="it-sh-b"><div class="it-menu">' + sh.items.map(function (m, i) {
      if (m === '-') return '<div class="it-msep"></div>';
      return '<button type="button" class="it-mi' + (m.danger ? ' danger' : '') + '" data-act="menu-pick" data-i="' + i + '"' + (m.disabled ? ' disabled' : '') + '>' +
        '<span class="it-mic" aria-hidden="true">' + (m.icon || '') + '</span><span class="it-mtx"><b>' + esc(m.label) + '</b>' + (m.desc ? '<small>' + esc(m.desc) + '</small>' : '') + '</span></button>';
    }).join('') + '</div></div>';
  }
  function ask(title, fields, onOk, okLabel) {
    openSheet({ type: 'prompt', title: title, fields: fields, onOk: onOk, ok: okLabel || 'Save' });
  }
  function promptSheet(sh) {
    return sheetHead(sh.title) + '<form class="it-sh-b it-form" data-form="prompt">' + sh.fields.map(function (f, i) {
      return '<label class="it-f"><span class="it-lbl">' + esc(f.label) + '</span><input name="f' + i + '" type="' + (f.type || 'text') + '" value="' + esc(f.value || '') + '"' +
        (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + (i === 0 ? ' data-autofocus' : '') + ' maxlength="' + (f.max || 80) + '"></label>';
    }).join('') + '<div class="it-err" hidden></div></form>' +
      '<div class="it-sh-f"><span class="it-sp"></span><button type="button" class="it-btn" data-act="sheet-close">Cancel</button><button type="button" class="it-btn primary" data-act="prompt-ok">' + esc(sh.ok) + '</button></div>';
  }

  // ---- item sheet ----
  function planOptionsHtml(t, sel) {
    var h = '';
    Model.tripPlans(state, t.id).forEach(function (p) {
      h += '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.n + (p.a ? ' (archived)' : '')) + '</option>';
      Model.groupsOf(state, p.id).forEach(function (g) {
        if (g.win) return;
        Model.options(state, g.id).forEach(function (o) {
          if (o.a) return;
          h += '<option value="' + esc(o.id) + '"' + (o.id === sel ? ' selected' : '') + '>   ↳ ' + esc((g.n || 'Proposal') + ': ' + o.n) + '</option>';
        });
      });
    });
    return h;
  }
  function locField(sh, which, label, ph) {
    var l = sh.f[which], g = sh.geo[which];
    var coords = l && Model.hasCoords(l) ? '<span class="it-coord">📍 ' + l.a.toFixed(4) + ', ' + l.o.toFixed(4) + '<button type="button" class="it-x" data-act="geo-clear" data-which="' + which + '" aria-label="Forget coordinates">×</button></span>' : '';
    var res = '';
    if (g) {
      if (g.busy) res = '<div class="it-geo"><span class="it-hint">Searching…</span></div>';
      else if (g.err) res = '<div class="it-geo"><span class="it-hint">' + esc(g.err) + '</span></div>';
      else if (g.list) res = '<div class="it-geo">' + (g.list.length ? g.list.map(function (r, i) {
        return '<button type="button" class="it-geo-r" data-act="geo-pick" data-which="' + which + '" data-i="' + i + '"><b>' + esc(r.label) + '</b><small>' + esc(r.a.toFixed(3) + ', ' + r.o.toFixed(3) + (r.tz ? ' · ' + r.tz : '')) + '</small></button>';
      }).join('') : '<span class="it-hint">No places found — try the town’s name, or type coordinates like 38.72, -9.14.</span>') + '</div>';
    }
    return '<div class="it-f"><span class="it-lbl">' + esc(label) + '</span><div class="it-inrow"><input name="' + which + '" value="' + esc(l ? l.n : '') + '" placeholder="' + esc(ph) + '" autocomplete="off" maxlength="200">' +
      '<button type="button" class="it-btn sm" data-act="geo" data-which="' + which + '" title="Look up coordinates (Open-Meteo)">Find</button></div>' + coords +
      (l && (l.n || Model.hasCoords(l)) ? placeLinks(l, 'inline') : '') + res + '</div>';
  }
  function itemSheet(sh) {
    var t = trip(), f = sh.f, k = f.k, KD = K[k], move = !!KD.move, edit = !!sh.id;
    var showEnd = k === 'lodging' || k === 'car' || !!f.ed || sh.showEnd;
    var L = { flight: ['Flight no.', 'Depart', 'Arrive'], train: ['Train no.', 'Depart', 'Arrive'], bus: ['Line or company', 'Depart', 'Arrive'], car: ['Car or company', 'Pick-up', 'Drop-off'],
      lodging: ['', 'Check-in', 'Check-out'], transit: ['Line or mode', 'Leave', 'Arrive'], meal: ['', 'Time', 'Until'], activity: ['', 'Start', 'End'], note: ['', 'Time', 'Until'] }[k];
    var ph = { flight: 'e.g. XA 102 to Lisbon', train: 'e.g. Fast train to Porto', bus: 'e.g. Bus to the coast', car: 'e.g. Rental car', lodging: 'e.g. Casa do Largo', activity: 'e.g. Tile museum', meal: 'e.g. Dinner in Alfama', transit: 'e.g. Metro to the old town', note: 'e.g. Buy museum pass' }[k];
    var h = sheetHead(edit ? 'Edit ' + KD.label.toLowerCase() : 'Add ' + KD.label.toLowerCase(), f.d ? 'Day ' + (Model.diffDays(f.d, t.d0) + 1) + ' · ' + Model.fmtDay(f.d) : 'Idea — not scheduled');
    h += '<form class="it-sh-b it-form" data-form="item" autocomplete="off">';
    if (edit) {
      var q = [];
      var ol = Model.fromLoc(f), dl = Model.toLoc(f);
      if (ol && (ol.n || Model.hasCoords(ol))) q.push('<a class="it-q" href="' + esc(Model.osmUrl(ol)) + '" target="_blank" rel="noopener">🗺️ Map</a>');
      if (ol && (ol.n || Model.hasCoords(ol))) q.push('<a class="it-q" href="' + esc(Model.mapsAppUrl(ol, IS_APPLE)) + '" target="_blank" rel="noopener">🧭 Open in Maps</a>');
      if (move && dl && dl !== ol && (dl.n || Model.hasCoords(dl))) q.push('<a class="it-q" href="' + esc(Model.osmUrl(dl)) + '" target="_blank" rel="noopener">🏁 Destination</a>');
      if (f.cf) q.push('<button type="button" class="it-q" data-act="copy" data-text="' + esc(f.cf) + '">📋 Copy #' + esc(f.cf) + '</button>');
      f.ln.forEach(function (u) { var host = u.replace(/^https?:\/\//, '').split('/')[0]; q.push('<a class="it-q" href="' + esc(u) + '" target="_blank" rel="noopener">🔗 ' + esc(host) + '</a>'); });
      if (q.length) h += '<div class="it-quick">' + q.join('') + '</div>';
    }
    h += '<div class="it-kinds" role="radiogroup" aria-label="Kind">' + Model.KINDS.map(function (x) {
      return '<button type="button" role="radio" aria-checked="' + (x === k) + '" class="it-kind it-k-' + K[x].col + (x === k ? ' on' : '') + '" data-act="kind" data-k="' + x + '" title="' + esc(K[x].label) + '"><span aria-hidden="true">' + K[x].icon + '</span><small>' + esc(K[x].label.split(' ')[0]) + '</small></button>';
    }).join('') + '</div>';
    h += '<label class="it-f"><span class="it-lbl">' + (k === 'lodging' ? 'Name' : 'Title') + '</span><input name="ti" value="' + esc(f.ti) + '" placeholder="' + esc(ph) + '" maxlength="120" data-autofocus></label>';
    if (move) h += '<div class="it-f2">' + locField(sh, 'l', k === 'car' ? 'Pick-up place' : 'From', k === 'flight' ? 'Airport or city' : 'Station, stop or address') +
      locField(sh, 'l2', k === 'car' ? 'Drop-off place' : 'To', k === 'flight' ? 'Airport or city' : 'Station, stop or address') + '</div>';
    else if (k !== 'note' || (f.l && f.l.n)) h += locField(sh, 'l', k === 'lodging' ? 'Address' : 'Place or address', 'Address, venue or town');
    var zph = 'Trip zone · ' + Model.zoneCity(t.tz);
    h += '<div class="it-f3"><label class="it-f"><span class="it-lbl">Date</span><input type="date" name="d" value="' + esc(f.d) + '"></label>' +
      '<label class="it-f"><span class="it-lbl">' + esc(L[1]) + '</span><input type="time" name="s" value="' + esc(f.s) + '"></label>' +
      '<label class="it-f"><span class="it-lbl">Time zone</span><input name="z" list="it-zones" value="' + esc(f.z) + '" placeholder="' + esc(zph) + '" spellcheck="false"></label></div>';
    h += '<div class="it-f3">' + (showEnd ? '<label class="it-f"><span class="it-lbl">' + esc(L[2]) + ' date</span><input type="date" name="ed" value="' + esc(f.ed) + '"></label>' : '<div class="it-f"><span class="it-lbl">&nbsp;</span><button type="button" class="it-link" data-act="show-end">Ends another day?</button></div>') +
      '<label class="it-f"><span class="it-lbl">' + esc(L[2]) + (k === 'lodging' || k === 'car' ? ' time' : '') + '</span><input type="time" name="e" value="' + esc(f.e) + '"></label>' +
      (move ? '<label class="it-f"><span class="it-lbl">Arrival zone</span><input name="ez" list="it-zones" value="' + esc(f.ez) + '" placeholder="Same as departure" spellcheck="false"></label>' : '<div></div>') + '</div>';
    h += '<div class="it-thint" aria-live="polite"></div>';
    h += '<div class="it-f2"><label class="it-f"><span class="it-lbl">' + (k === 'meal' ? 'Reservation #' : 'Confirmation #') + '</span><input name="cf" value="' + esc(f.cf) + '" maxlength="60" spellcheck="false"></label>' +
      (L[0] ? '<label class="it-f"><span class="it-lbl">' + esc(L[0]) + '</span><input name="no" value="' + esc(f.no) + '" maxlength="60"></label>' : '<div></div>') + '</div>';
    var dg = Model.curDigits(t.cur), cv = f.c ? (f.c / Math.pow(10, dg)).toFixed(dg) : '';
    h += '<div class="it-f2"><label class="it-f"><span class="it-lbl">Cost (' + esc(t.cur) + ')</span><input name="c" inputmode="decimal" value="' + esc(sh.costRaw != null ? sh.costRaw : cv) + '" placeholder="0"></label>' +
      '<label class="it-f"><span class="it-lbl">Paid by</span><select name="pb"><option value="">Nobody yet</option>' + t.ppl.map(function (pp) {
        return '<option value="' + esc(pp.id) + '"' + (pp.id === f.pb ? ' selected' : '') + '>' + esc(pp.n) + '</option>';
      }).join('') + '</select></label></div>';
    if (t.ppl.length > 1) {
      var all = !f.sp.length;
      h += '<div class="it-f"><span class="it-lbl">Split between</span><div class="it-split">' + t.ppl.map(function (pp) {
        var on = all || f.sp.indexOf(pp.id) !== -1;
        return '<button type="button" class="it-tog' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="split" data-id="' + esc(pp.id) + '">' + esc(pp.n) + '</button>';
      }).join('') + '</div></div>';
    }
    h += '<label class="it-f"><span class="it-lbl">Links <small>one per line</small></span><textarea name="ln" rows="2" placeholder="https://…">' + esc(f.ln.join('\n')) + '</textarea></label>';
    h += '<div class="it-f"><span class="it-lbl">Attachments <small>kept on this device</small></span><div class="it-atts">' + f.at.map(function (a) {
      var here = sh.attHere && sh.attHere[a.id];
      return '<span class="it-att' + (here === false ? ' away' : '') + '"><button type="button" class="it-att-o" data-act="att-open" data-id="' + esc(a.id) + '" title="' + (here === false ? 'Added on another device' : 'Open') + '">📎 ' + esc(a.n) + ' <small>' + esc(fmtBytes(a.s)) + '</small></button>' +
        '<button type="button" class="it-x" data-act="att-del" data-id="' + esc(a.id) + '" aria-label="Remove ' + esc(a.n) + '">×</button></span>';
    }).join('') + (f.at.length < 8 ? '<button type="button" class="it-btn sm" data-act="att-add">Attach file…</button>' : '') + '</div></div>';
    h += '<label class="it-f"><span class="it-lbl">Notes</span><textarea name="nt" rows="3" maxlength="2000" placeholder="Seat, gate, what to bring…">' + esc(f.nt) + '</textarea></label>';
    h += '<label class="it-f"><span class="it-lbl">In plan</span><select name="p">' + planOptionsHtml(t, f.p) + '</select></label>';
    h += '<div class="it-err" hidden></div></form>';
    h += '<div class="it-sh-f">' + (edit ? '<button type="button" class="it-btn danger" data-act="item-del">Delete</button>' : '') + '<span class="it-sp"></span>' +
      '<button type="button" class="it-btn" data-act="sheet-close">Cancel</button><button type="button" class="it-btn primary" data-act="item-save">' + (edit ? 'Save' : 'Add') + '</button></div>';
    return h;
  }
  function fmtBytes(n) { return n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function readItemForm() {
    var sh = P && P.sheet, fm = P && P.sheetEl.querySelector('form[data-form="item"]');
    if (!sh || sh.type !== 'item' || !fm) return;
    var f = sh.f, E = fm.elements, v = function (n) { return E[n] ? E[n].value : null; };
    f.ti = v('ti') != null ? v('ti') : f.ti;
    ['l', 'l2'].forEach(function (w) {
      if (!E[w]) return;
      var txt = E[w].value, old = f[w], ll = Model.parseLatLon(txt);
      if (ll) f[w] = { n: '', a: ll.a, o: ll.o };
      else f[w] = txt || (old && Model.hasCoords(old)) ? { n: txt, a: old && old.a, o: old && old.o } : null;
      if (f[w] && f[w].a == null) { delete f[w].a; delete f[w].o; }
    });
    ['d', 's', 'z', 'ed', 'e', 'ez', 'cf', 'no', 'pb', 'nt', 'p'].forEach(function (n) { if (E[n]) f[n] = E[n].value.trim ? E[n].value.trim() : E[n].value; });
    if (E.ln) f.ln = E.ln.value.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (E.c) sh.costRaw = E.c.value;
  }
  function itemDraft() {
    var sh = P.sheet, f = sh.f, t = trip();
    var tmp = JSON.parse(JSON.stringify(f));
    tmp.id = 'draft'; tmp.t = t.id; tmp.p = tmp.p || P.pid;
    return Model.normalize({ trips: [Model.serialize({ trips: (function () { var o = {}; o[t.id] = t; return o; })(), plans: {}, groups: {}, items: {}, votes: {}, gone: {} }).trips[0]], plans: [{ id: tmp.p, t: t.id, n: 'x' }], items: [tmp] }, nowMs()).items.draft;
  }
  function updateItemHint() {
    var box = P && P.sheetEl.querySelector('.it-thint');
    if (!box) return;
    readItemForm();
    var f = P.sheet.f, t = trip(), msg = [], warn = false;
    if (f.z && !Model.isZone(f.z)) { msg.push('Unknown time zone “' + f.z + '”'); warn = true; }
    if (f.ez && !Model.isZone(f.ez)) { msg.push('Unknown arrival zone “' + f.ez + '”'); warn = true; }
    var it = !warn && f.d ? itemDraft() : null;
    if (it) {
      var tm = Model.times(it, t);
      if (tm.s != null) msg.push(Model.zoneCity(tm.sz) + ' ' + Model.fmtOffset(Model.offsetAt(tm.sz, tm.s)));
      if (tm.err) { msg.push(tm.err); warn = true; }
      else if (tm.s != null && tm.e != null) {
        var d = Math.round((tm.e - tm.s) / 6e4), sh = Model.diffDays(tm.ed, it.d);
        if (it.k === 'lodging') msg.push(plural(Model.diffDays(tm.ed, it.d), 'night'));
        else msg.push(Model.fmtDur(d) + (sh ? ' · ' + (K[it.k].move ? 'arrives ' : 'ends ') + Model.fmtDay(tm.ed) + ' (' + (sh > 0 ? '+' : '−') + Math.abs(sh) + ')' : ''));
        if (tm.ez !== tm.sz) msg.push('arrival ' + Model.zoneCity(tm.ez) + ' ' + Model.fmtOffset(Model.offsetAt(tm.ez, tm.e)));
      } else if (it.k === 'lodging') msg.push(plural(Model.diffDays(tm.ed, it.d), 'night'));
    } else if (!f.d && !warn) msg.push('No date: it goes to Ideas until you schedule it');
    box.textContent = msg.join(' · ');
    box.classList.toggle('warn', warn);
  }
  function itemDefaults(t, key, pid) {
    var z = '';
    if (key) {   // the zone you're in at the end of that day so far
      var rows = (Model.buildDays(state, t, pid).days.filter(function (d) { return d.key === key; })[0] || { rows: [] }).rows;
      rows.forEach(function (r) { if (r.role !== 'stay' && r.tm.ez && r.tm.ez !== t.tz) z = r.tm.ez; else if (r.role !== 'stay') z = r.tm.ez === t.tz ? '' : z; });
    }
    return { k: P.lastKind || 'activity', ti: '', d: key || '', s: '', z: z, ed: '', e: '', ez: '', l: null, l2: null, cf: '', no: '', c: 0, pb: '', sp: [], ln: [], at: [], nt: '', p: pid };
  }
  function openItem(id, key, pid) {
    var t = trip();
    if (!t) return;
    var it = id ? state.items[id] : null;
    if (id && !it) return;
    var f = it ? JSON.parse(JSON.stringify(it)) : itemDefaults(t, key, pid || P.pid);
    var sh = { type: 'item', id: id || '', f: f, geo: {}, title: it ? 'Edit item' : 'Add item', attHere: {} };
    openSheet(sh);
    if (f.at.length && Cade.idbStore) f.at.forEach(function (a) {
      Cade.idbStore.get(ATT_PREFIX + a.id).then(function (v) { if (P && P.sheet === sh) { sh.attHere[a.id] = !!(v && v.b); readItemForm(); renderSheet(); } }, function () {});
    });
  }
  function saveItem() {
    var sh = P.sheet, t = trip();
    readItemForm();
    var f = sh.f, err = '';
    var cost = Model.parseMoney(sh.costRaw != null ? sh.costRaw : '', t.cur);
    if (isNaN(cost) || cost < 0) err = 'That cost doesn’t look like a number.';
    if (f.z && !Model.isZone(f.z)) err = 'Unknown time zone “' + f.z + '” — pick one from the list, like Europe/Lisbon.';
    if (f.ez && !Model.isZone(f.ez)) err = 'Unknown arrival zone “' + f.ez + '”.';
    if (!err && !Model.cleanText(f.ti, 120) && !(f.l && f.l.n) && !(f.l2 && f.l2.n) && f.k === 'note') err = 'Give the note a title.';
    var box = P.sheetEl.querySelector('.it-err');
    if (err) { box.textContent = err; box.hidden = false; return; }
    f.c = cost || 0;
    if (f.sp.length === t.ppl.length) f.sp = [];
    if (f.z === t.tz) f.z = '';
    if (f.ez && f.ez === (f.z || t.tz)) f.ez = '';
    if (!K[f.k].move) f.ez = '';
    P.lastKind = f.k;
    var id = sh.id, was = id ? state.items[id] : null, isNew = !id;
    var ok = withUndo(isNew ? 'Added “' + Model.titleOf(f) + '”' : 'Saved', function () {
      var data = JSON.parse(JSON.stringify(f));
      if (isNew) { data.t = t.id; return Model.makeItem(state, data, newId(), nowMs()) || false; }
      return Model.updateItem(state, id, data, nowMs()) || false;
    });
    if (!ok) { box.textContent = 'Couldn’t save that.'; box.hidden = false; return; }
    if (ok.p !== P.pid && state.plans[ok.p] && !state.plans[ok.p].g && (!was || was.p === P.pid)) toast('Saved to “' + state.plans[ok.p].n + '”', 'info', 2000);
    closeSheet();
    render();
    flashRow(ok.id);
  }
  function flashRow(id) {
    if (!P) return;
    var el = P.body.querySelector('.it-row[data-id="' + cssEsc(id) + '"][data-role="start"]') || P.body.querySelector('.it-row[data-id="' + cssEsc(id) + '"]');
    if (!el) return;
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 1200);
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function deleteItemNow() {
    var sh = P.sheet, it = state.items[sh.id];
    if (!it) return closeSheet();
    withUndo('Deleted “' + Model.titleOf(it) + '”', function () { Model.deleteItem(state, it.id, nowMs()); });
    closeSheet();
    render();
  }
  // Open-Meteo geocoding (only on request; degrades to typed coordinates offline).
  function geoLookup(which, text, onDone) {
    var qs = Model.geoQueries(text);
    if (!qs.length) { onDone({ err: 'Type a town or place name first.' }); return null; }
    if (Cade.net && Cade.net.online === false) { onDone({ err: 'You’re offline — type coordinates like 38.72, -9.14 instead.' }); return null; }
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, i = 0, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    (function next() {
      if (i >= qs.length) { clearTimeout(tm); onDone({ list: [] }); return; }
      var q = qs[i++];
      fetch(GEOCODE + '?count=6&language=en&format=json&name=' + encodeURIComponent(q), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { var list = Model.parseGeocode(j); if (list.length) { clearTimeout(tm); onDone({ list: list }); } else next(); })
        .catch(function (e) { clearTimeout(tm); if (e && e.name === 'AbortError' && !(P && P.sheet)) return; onDone({ err: 'Couldn’t reach the place search — type coordinates like 38.72, -9.14 instead.' }); });
    })();
    return ctl;
  }
  function geoFind(which) {
    readItemForm();
    var sh = P.sheet, l = sh.f[which];
    sh.geo[which] = { busy: true };
    renderSheet();
    sh.geoAbort = geoLookup(which, l ? l.n : '', function (res) {
      if (!P || P.sheet !== sh) return;
      sh.geo[which] = res;
      readItemForm();
      renderSheet();
    });
  }
  function geoPick(which, i) {
    readItemForm();
    var sh = P.sheet, r = sh.geo[which] && sh.geo[which].list && sh.geo[which].list[i], t = trip();
    if (!r) return;
    var cur = sh.f[which];
    sh.f[which] = { n: cur && cur.n ? cur.n : r.label, a: r.a, o: r.o };
    delete sh.geo[which];
    if (r.tz) {
      var zf = which === 'l2' && K[sh.f.k].move ? 'ez' : 'z';
      var have = sh.f[zf] || (zf === 'ez' ? (sh.f.z || t.tz) : t.tz);
      if (r.tz !== have && !sh.f[zf]) { sh.f[zf] = r.tz === (zf === 'ez' ? (sh.f.z || t.tz) : t.tz) ? '' : r.tz; if (sh.f[zf]) toast('Time zone set to ' + r.tz, 'info', 2200); }
    }
    renderSheet();
  }
  function attAdd() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.multiple = true;
    inp.addEventListener('change', function () {
      var sh = P && P.sheet;
      if (!sh || sh.type !== 'item') return;
      readItemForm();
      [].slice.call(inp.files || []).forEach(function (file) {
        if (sh.f.at.length >= 8) return;
        if (file.size > ATT_MAX) { toast('“' + file.name + '” is over 10 MB', 'error', 2500); return; }
        var a = { id: newId(), n: Model.cleanText(file.name, 80) || 'file', s: file.size, y: Model.cleanText(file.type, 80) };
        sh.f.at.push(a);
        sh.attHere[a.id] = true;
        Cade.idbStore.set(ATT_PREFIX + a.id, { n: a.n, y: a.y, b: file }).then(function (durable) {
          if (!durable) toast('Couldn’t store “' + a.n + '” on this device', 'error', 2500);
        }, function () { toast('Couldn’t store “' + a.n + '”', 'error', 2500); });
      });
      renderSheet();
    });
    inp.click();
  }
  function attOpen(id) {
    Cade.idbStore.get(ATT_PREFIX + id).then(function (v) {
      if (!v || !v.b) { toast('That file was attached on another device', 'info', 2500); return; }
      var url = URL.createObjectURL(v.b), a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      if (!/^(image|text|application\/pdf)/.test(v.y || '')) a.download = v.n || 'file';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }, function () { toast('Couldn’t open that file', 'error'); });
  }
  // Remove stored files no item points at any more (on open, quietly).
  function attSweep() {
    if (!Cade.idbStore || !Cade.idbStore.keys) return;
    Cade.idbStore.keys().then(function (keys) {
      var used = {};
      Model.vals(state.items).forEach(function (it) { it.at.forEach(function (a) { used[a.id] = 1; }); });
      keys.forEach(function (k) { if (k.indexOf(ATT_PREFIX) === 0 && !used[k.slice(ATT_PREFIX.length)] && !(P && P.sheet && P.sheet.f && P.sheet.f.at && P.sheet.f.at.some(function (a) { return ATT_PREFIX + a.id === k; }))) Cade.idbStore.remove(k); });
    }, function () {});
  }

  // ---- trip sheet ----
  function openTrip(id) {
    var t = id ? state.trips[id] : null;
    var d0 = Model.addDays(Model.localKey(new Date(nowMs())), 14);
    var f = t ? { n: t.n, dst: t.dst, d0: t.d0, d1: t.d1, tz: t.tz, cur: t.cur, em: t.em, col: t.col, nt: t.nt } :
      { n: '', dst: '', d0: d0, d1: Model.addDays(d0, 4), tz: deviceZone(), cur: guessCur(), em: '🧭', col: 'teal', nt: '' };
    var ppl = t ? t.ppl.map(function (p) { return { id: p.id, n: p.n, col: p.col }; }) : [{ id: newId(), n: 'Me', col: 'teal', fresh: true }];
    openSheet({ type: 'trip', id: id || '', f: f, ppl: ppl, title: t ? 'Edit trip' : 'New trip' });
  }
  function tripSheet(sh) {
    var f = sh.f, edit = !!sh.id;
    var h = sheetHead(edit ? 'Edit trip' : 'New trip') + '<form class="it-sh-b it-form" data-form="trip" autocomplete="off">';
    h += '<div class="it-f"><span class="it-lbl">Cover</span><div class="it-emojis">' + EMOJIS.map(function (e) {
      return '<button type="button" class="it-emo' + (e === f.em ? ' on' : '') + '" data-act="emoji" data-e="' + e + '" aria-label="Cover ' + e + '">' + e + '</button>';
    }).join('') + '<input name="em" class="it-emo-in" value="' + esc(EMOJIS.indexOf(f.em) === -1 ? f.em : '') + '" placeholder="✎" maxlength="12" aria-label="Your own emoji"></div>' +
      '<div class="it-swatches" role="radiogroup" aria-label="Color">' + Model.PALETTE.map(function (c) {
        return '<button type="button" role="radio" aria-checked="' + (c === f.col) + '" class="it-sw it-c-' + c + (c === f.col ? ' on' : '') + '" data-act="color" data-c="' + c + '" aria-label="' + c + '"></button>';
      }).join('') + '</div></div>';
    h += '<label class="it-f"><span class="it-lbl">Trip name</span><input name="n" value="' + esc(f.n) + '" placeholder="e.g. Coast & hills" maxlength="80" data-autofocus></label>';
    h += '<label class="it-f"><span class="it-lbl">Destinations</span><input name="dst" value="' + esc(f.dst) + '" placeholder="e.g. Lisbon, Porto" maxlength="160"></label>';
    h += '<div class="it-f2"><label class="it-f"><span class="it-lbl">First day</span><input type="date" name="d0" value="' + esc(f.d0) + '" required></label>' +
      '<label class="it-f"><span class="it-lbl">Last day</span><input type="date" name="d1" value="' + esc(f.d1) + '" required></label></div>';
    h += '<div class="it-f2"><div class="it-f"><span class="it-lbl">Main time zone</span><div class="it-inrow"><input name="tz" list="it-zones" value="' + esc(f.tz) + '" spellcheck="false">' +
      '<button type="button" class="it-btn sm" data-act="trip-zone" title="Find the zone of the first destination">Find</button></div>' + (sh.zoneMsg ? '<span class="it-hint">' + esc(sh.zoneMsg) + '</span>' : '') + '</div>' +
      '<label class="it-f"><span class="it-lbl">Currency</span><select name="cur">' + (CURRENCIES.indexOf(f.cur) === -1 ? '<option>' + esc(f.cur) + '</option>' : '') + CURRENCIES.map(function (c) {
        return '<option' + (c === f.cur ? ' selected' : '') + '>' + c + '</option>';
      }).join('') + '</select></label></div>';
    h += '<div class="it-f"><span class="it-lbl">Travelers</span><div class="it-ppl-ed">' + sh.ppl.map(function (p, i) {
      return '<div class="it-ppl-r"><span class="it-dot it-c-' + p.col + '" aria-hidden="true"></span><input name="pp' + i + '" value="' + esc(p.n) + '" maxlength="40" aria-label="Traveler name">' +
        (sh.ppl.length > 1 ? '<button type="button" class="it-x" data-act="ppl-del" data-i="' + i + '" aria-label="Remove ' + esc(p.n) + '">×</button>' : '') + '</div>';
    }).join('') + (sh.ppl.length < Model.MAX_PPL ? '<button type="button" class="it-btn sm" data-act="ppl-add">＋ Add traveler</button>' : '') + '</div></div>';
    h += '<label class="it-f"><span class="it-lbl">Notes</span><textarea name="nt" rows="2" maxlength="2000" placeholder="Visas, insurance, emergency numbers…">' + esc(f.nt) + '</textarea></label>';
    h += '<div class="it-err" hidden></div>';
    if (edit) h += '<div class="it-dz"><button type="button" class="it-btn danger" data-act="trip-del">Delete trip</button></div>';
    h += '</form><div class="it-sh-f"><span class="it-sp"></span><button type="button" class="it-btn" data-act="sheet-close">Cancel</button><button type="button" class="it-btn primary" data-act="trip-save">' + (edit ? 'Save' : 'Create trip') + '</button></div>';
    return h;
  }
  function readTripForm() {
    var sh = P.sheet, fm = P.sheetEl.querySelector('form[data-form="trip"]');
    if (!fm) return;
    var E = fm.elements, f = sh.f;
    ['n', 'dst', 'd0', 'd1', 'tz', 'cur', 'nt'].forEach(function (k) { if (E[k]) f[k] = E[k].value.trim(); });
    if (E.em && E.em.value.trim()) f.em = E.em.value.trim();
    sh.ppl.forEach(function (p, i) { if (E['pp' + i]) p.n = E['pp' + i].value; });
  }
  function saveTrip() {
    readTripForm();
    var sh = P.sheet, f = sh.f, err = '';
    if (!Model.isKey(f.d0)) err = 'Pick the first day.';
    else if (!Model.isKey(f.d1)) err = 'Pick the last day.';
    else if (f.d1 < f.d0) err = 'The last day is before the first.';
    else if (Model.diffDays(f.d1, f.d0) >= Model.MAX_DAYS) err = 'Trips can be up to ' + Model.MAX_DAYS + ' days.';
    else if (!Model.isZone(f.tz)) err = 'Unknown time zone “' + f.tz + '”.';
    if (err) { var box = P.sheetEl.querySelector('.it-err'); box.textContent = err; box.hidden = false; return; }
    if (!Model.cleanText(f.n, 80)) f.n = (f.dst.split(',')[0] || 'Trip').trim() || 'Trip';
    var now = nowMs(), id = sh.id;
    if (!id) {
      id = newId();
      Model.makeTrip(state, f, id, now);
      sh.ppl.forEach(function (p) { if (Model.cleanText(p.n, 40)) Model.addPerson(state, id, p.n, p.id, now, p.col); });
      Model.makePlan(state, id, 'Plan A', newId(), now);
      persist();
      closeSheet();
      openTripView(id, 'plan');
      showSnack('Trip created — add the first booking with ＋');
      return;
    }
    withUndo('Trip saved', function () {
      var t = Model.updateTrip(state, id, f, now);
      if (!t) return false;
      var keep = {};
      sh.ppl.forEach(function (p) {
        keep[p.id] = 1;
        var cur = Model.person(t, p.id);
        if (!cur) { if (Model.cleanText(p.n, 40)) Model.addPerson(state, id, p.n, p.id, now, p.col); }
        else if (Model.cleanText(p.n, 40) && cur.n !== Model.cleanText(p.n, 40)) Model.renamePerson(state, id, p.id, p.n, now);
      });
      t.ppl.slice().forEach(function (p) { if (!keep[p.id]) Model.removePerson(state, id, p.id, now); });
      return true;
    });
    closeSheet();
    render();
  }
  function tripZoneFind() {
    readTripForm();
    var sh = P.sheet, q = (sh.f.dst || sh.f.n || '').split(',')[0];
    sh.zoneMsg = 'Searching…';
    renderSheet();
    geoLookup('trip', q, function (res) {
      if (!P || P.sheet !== sh) return;
      readTripForm();
      var r = res.list && res.list.filter(function (x) { return x.tz; })[0];
      if (r) { sh.f.tz = r.tz; sh.zoneMsg = r.label + ' · ' + r.tz; }
      else sh.zoneMsg = res.err || 'No place found — type a zone like Europe/Lisbon.';
      renderSheet();
    });
  }

  // ---- map of a day (SVG pins, no tiles) ----
  function mapSheet(sh) {
    var t = trip(), d = Model.buildDays(state, t, sh.pid).days.filter(function (x) { return x.key === sh.key; })[0];
    var pins = [];
    var pin = function (loc, it, lab, hm) {
      if (!Model.hasCoords(loc)) return;
      var last = pins[pins.length - 1];
      if (last && last.loc.a === loc.a && last.loc.o === loc.o) return;   // same spot as the previous pin
      pins.push({ loc: loc, it: it, lab: lab, hm: hm || '' });
    };
    (d ? d.rows : []).forEach(function (r) {
      var it = r.it, k = K[it.k], a = Model.fromLoc(it), b = Model.toLoc(it), sameDay = r.tm && r.tm.ed === sh.key;
      if (r.role === 'stay') { if (it.k === 'lodging') pin(it.l, it, Model.titleOf(it)); return; }
      if (r.role === 'end') { pin(k.move ? b : a, it, k.endWord + ' · ' + Model.titleOf(it), it.e); return; }
      pin(a, it, Model.titleOf(it) + (k.move && b && b !== a ? ' · ' + (it.k === 'car' ? 'pick-up' : 'depart') : ''), it.s);
      if (k.move && b && b !== a && (sameDay || !r.tm || !r.tm.ed)) pin(b, it, (b.n || Model.titleOf(it)) + ' · ' + k.endWord.toLowerCase(), it.e);
    });
    var W = 360, Hh = 230, pr = Model.projectPins(pins.map(function (p) { return p.loc; }), W, Hh, 26);
    var pts = pr.pts, svg = '<svg class="it-map" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Pins for ' + esc(Model.fmtDay(sh.key)) + '">';
    svg += '<rect x="0" y="0" width="' + W + '" height="' + Hh + '" class="it-map-bg"/>';
    var path = pts.filter(Boolean).map(function (p) { return p.x + ',' + p.y; }).join(' ');
    if (pts.filter(Boolean).length > 1) svg += '<polyline points="' + path + '" class="it-map-line"/>';
    pts.forEach(function (p, i) {
      if (!p) return;
      svg += '<g class="it-pin it-k-' + K[pins[i].it.k].col + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="10"/><text x="' + p.x + '" y="' + (p.y + 3.5) + '">' + (i + 1) + '</text></g>';
    });
    if (pr.px) svg += '<g class="it-scale"><line x1="12" y1="' + (Hh - 12) + '" x2="' + (12 + pr.px) + '" y2="' + (Hh - 12) + '"/><text x="12" y="' + (Hh - 17) + '">' + esc(Model.fmtKm(pr.km)) + '</text></g>';
    svg += '</svg>';
    var list = '<ol class="it-pins">' + pins.map(function (p, i) {
      var km = i ? Model.haversineKm(pins[i - 1].loc, p.loc) : NaN;
      return '<li><span class="it-pn">' + (i + 1) + '</span><span class="it-rt"><span class="it-ti">' + esc(p.lab) + '</span><span class="it-sub">' + esc([p.hm ? T(p.hm) : '', km >= 0.05 ? Model.fmtKm(km) + ' from ' + (i) : ''].filter(Boolean).join(' · ')) + '</span></span>' + placeLinks(p.loc, 'inline') + '</li>';
    }).join('') + '</ol>';
    return sheetHead('Map · ' + Model.fmtDay(sh.key), 'Pins only — positions as the crow flies') + '<div class="it-sh-b">' + (pins.length ? svg + list : '<div class="it-none">No places with coordinates this day. Use “Find” on an address to add them.</div>') + '</div>';
  }

  // ---- settings / storage ----
  function settingsSheet(sh) {
    var raw = JSON.stringify(Model.serialize(state)).length, n = Model.vals(state.trips).length, items = Model.vals(state.items).length;
    var est = sh.gz != null ? sh.gz : null, pct = est != null ? Math.min(100, est / (Model.SYNC_CAP * 0.74) * 100) : null;
    return sheetHead('Itinerary settings') + '<div class="it-sh-b"><div class="it-form">' +
      '<div class="it-f"><span class="it-lbl">Clock</span><div class="it-seg" role="radiogroup">' +
      [['auto', 'Automatic'], ['12', '12-hour'], ['24', '24-hour']].map(function (o) {
        var on = (o[0] === 'auto' && prefs.h12 == null) || (o[0] === '12' && prefs.h12 === true) || (o[0] === '24' && prefs.h12 === false);
        return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-act="clock" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="it-f"><span class="it-lbl">Sync storage</span><div class="it-meter"><i style="width:' + (pct == null ? 0 : pct.toFixed(1)) + '%"></i></div>' +
      '<span class="it-hint">' + esc(plural(n, 'trip') + ' · ' + plural(items, 'item') + ' · ' + fmtBytes(raw) + ' of data' + (est != null ? ' → about ' + fmtBytes(est) + ' synced of ' + fmtBytes(Math.round(Model.SYNC_CAP * 0.74)) + ' available' : '')) + '</span>' +
      '<span class="it-hint">Attachments stay on the device that added them and don’t count.</span></div>' +
      '<div class="it-row-acts"><button type="button" class="it-btn sm" data-act="tidy">Tidy past trips</button><button type="button" class="it-btn sm" data-act="example">Add the example trip</button></div>' +
      '<p class="it-hint">“Tidy” removes archived plans and options from trips that have ended.</p>' +
      '<p class="it-hint">Place search: Geocoding by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0).</p></div></div>';
  }
  function measureSync(sh) {
    var json = JSON.stringify({ ts: Date.now(), data: Model.serialize(state) });
    if (typeof CompressionStream !== 'function') { sh.gz = Math.round(json.length / 4); return renderSheet(); }
    try {
      var cs = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
      new Response(cs).arrayBuffer().then(function (b) { if (P && P.sheet === sh) { sh.gz = Math.round(b.byteLength * 4 / 3 + 40); renderSheet(); } }, function () {});
    } catch (e) {}
  }
  function tidy() {
    var now = nowMs(), n = 0;
    withUndo('Tidied past trips', function () {
      Model.vals(state.trips).forEach(function (t) {
        if (Model.tripStatus(t, now) !== 'past') return;
        Model.tripPlans(state, t.id).forEach(function (p) { if (p.a) { Model.deletePlan(state, p.id, now); n++; } });
        Model.vals(state.plans).forEach(function (o) { if (o.t === t.id && o.g && o.a) { Model.deletePlan(state, o.id, now); n++; } });
      });
      if (!n) return false;
    });
    if (!n) toast('Nothing to tidy', 'info');
    closeSheet();
    render();
  }

  // ---- actions --------------------------------------------------------------------------------------
  function openTripView(id, tab) {
    var t = state.trips[id];
    if (!t) return;
    P.tid = id; P.pid = ''; P.view = 'trip'; P.shown = '';
    P.tab = tab || prefs.tabs[id] || (Model.tripStatus(t, nowMs()) === 'current' ? 'today' : 'plan');
    prefs.tid = id; savePrefs();
    render();
  }
  function goBack() {
    P.tid = ''; P.view = 'trips'; P.shown = '';
    prefs.tid = ''; savePrefs();
    render();
    P.body.scrollTop = 0;
  }
  function setTab(tab) {
    P.tab = tab;
    var t = trip();
    if (t) { prefs.tabs[t.id] = tab; savePrefs(); }
    render();
  }
  function choosePlan(id) {
    var t = trip(), p = state.plans[id];
    if (!t || !p) return;
    withUndo('“' + p.n + '” is now the main plan — others archived', function () { return Model.choosePlan(state, t.id, id, nowMs()); });
    P.pid = id;
    haptic(15);
    if (P.tab === 'compare') P.tab = 'plan';
    render();
  }
  function chooseOpt(gid, oid) {
    var o = state.plans[oid];
    if (!o) return;
    withUndo('Chose “' + o.n + '”', function () { return Model.chooseOption(state, gid, oid, nowMs()); });
    haptic(15);
    if (P.tab === 'compare') P.tab = 'plan';
    render();
  }
  function newPlanMenu() {
    var t = trip(), cur = curPlan(t);
    menu('New plan', [
      cur ? { icon: '⧉', label: 'Copy of “' + cur.n + '”', desc: 'Riff on it: same items, change what you like', run: function () { dupPlan(cur.id); } } : null,
      { icon: '＋', label: 'Blank plan', desc: 'Start from nothing', run: blankPlan },
    ]);
  }
  function nextPlanName(t) {
    var n = Model.tripPlans(state, t.id).length;
    return 'Plan ' + String.fromCharCode(65 + Math.min(25, n));
  }
  function blankPlan() {
    var t = trip();
    ask('New plan', [{ label: 'Name', value: nextPlanName(t) + ': ', max: 60 }], function (v) {
      var p = Model.makePlan(state, t.id, v[0].replace(/:\s*$/, ''), newId(), nowMs());
      persist(); P.pid = p.id; P.tab = 'plan'; render();
    }, 'Create');
  }
  function dupPlan(id) {
    var t = trip(), src = state.plans[id || (Model.mainPlan(state, t.id) || {}).id];
    if (!src) return;
    var base = src.n.replace(/^Plan [A-Z](:\s*|$)/, '');
    ask('Duplicate “' + src.n + '”', [{ label: 'Name of the copy', value: nextPlanName(t) + (base ? ': ' + base : ''), max: 60 }], function (v) {
      var p = Model.duplicatePlan(state, src.id, newId, nowMs(), v[0]);
      persist(); P.pid = p.id; P.tab = 'plan'; render();
      showSnack('Copied — change anything, then compare');
    }, 'Duplicate');
  }
  function planMenu() {
    var t = trip(), p = curPlan(t), main = Model.mainPlan(state, t.id);
    if (!p) return;
    var isMain = main && p.id === main.id, count = Model.tripPlans(state, t.id).length;
    menu(p.n, [
      { icon: '✏️', label: 'Rename', run: function () { ask('Rename plan', [{ label: 'Name', value: p.n, max: 60 }], function (v) { Model.renamePlan(state, p.id, v[0], nowMs()); persist(); render(); }); } },
      { icon: '⧉', label: 'Duplicate', desc: 'Copy it to riff on', run: function () { dupPlan(p.id); } },
      !isMain ? { icon: '★', label: 'Choose this plan', desc: 'Make it the main plan; archive the others', run: function () { choosePlan(p.id); } } : null,
      !isMain && !p.a ? { icon: '🗄️', label: 'Archive', run: function () { withUndo('Archived “' + p.n + '”', function () { Model.setArchived(state, p.id, true, nowMs()); }); P.pid = ''; render(); } } : null,
      p.a ? { icon: '↩️', label: 'Restore as a proposal', run: function () { Model.setArchived(state, p.id, false, nowMs()); persist(); render(); } } : null,
      { icon: '🗳️', label: 'Propose alternatives for a day…', desc: 'Options for one day or an afternoon, to vote on', run: function () { pickDayForProposal(p.id); } },
      '-',
      { icon: '📋', label: 'Insert this plan into the note', run: function () { insertNote(Model.toMarkdown(state, t.id, p.id, { h12: h12() })); } },
      { icon: '🗑️', label: 'Delete plan', danger: true, disabled: count < 2, desc: count < 2 ? 'A trip keeps at least one plan' : '', run: function () {
        withUndo('Deleted “' + p.n + '”', function () { Model.deletePlan(state, p.id, nowMs()); });
        P.pid = ''; render();
      } },
    ]);
  }
  function pickDayForProposal(pid) {
    var t = trip();
    menu('Propose alternatives for…', Model.tripDays(t).map(function (k, i) {
      return { icon: String(i + 1), label: Model.fmtDay(k), run: function () { proposeAsk(pid, k); } };
    }));
  }
  function proposeAsk(pid, key, slot) {
    ask(slot ? 'Propose a time slot' : 'Propose alternatives', [
      { label: 'What’s it about?', value: slot ? 'Afternoon' : 'Day ' + (Model.diffDays(key, trip().d0) + 1), max: 60 },
      slot ? { label: 'From', type: 'time', value: '13:00' } : null,
      slot ? { label: 'Until', type: 'time', value: '18:00' } : null,
      { label: 'Option 1', value: 'Option 1', max: 60 },
      { label: 'Option 2', value: 'Option 2', max: 60 },
    ].filter(Boolean), function (v) {
      var f = { n: v[0], d: key, names: slot ? [v[3], v[4]] : [v[1], v[2]] };
      if (slot) { f.s = v[1]; f.e = v[2]; }
      var g = Model.makeGroup(state, pid, f, newId, nowMs());
      if (!g) return;
      persist();
      P.optSel[g.id] = Model.options(state, g.id)[0].id;
      P.pid = pid; P.tab = 'plan';
      render();
      var el = P.body.querySelector('.it-prop[data-gid="' + cssEsc(g.id) + '"]');
      if (el) try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      showSnack('Proposal added — fill each option, then vote');
    }, 'Create');
  }
  function dayMenu(key) {
    var t = trip(), p = curPlan(t);
    menu(Model.fmtDay(key), [
      { icon: '＋', label: 'Add to this day', run: function () { openItem('', key); } },
      { icon: '🗳️', label: 'Propose alternatives for this day', desc: 'Two or more options to vote on', run: function () { proposeAsk(p.id, key); } },
      { icon: '🕑', label: 'Propose for a time slot…', desc: 'e.g. the afternoon', run: function () { proposeAsk(p.id, key, true); } },
      { icon: '↕️', label: 'Sort by time', run: function () { withUndo('Sorted by time', function () { Model.sortDay(state, t, p.id, key, nowMs()); }); render(); } },
      { icon: '⌖', label: 'Map of the day', run: function () { openSheet({ type: 'map', key: key, pid: p.id, title: 'Map' }); } },
      '-',
      { icon: '📋', label: 'Insert this day into the note', run: function () { insertNote(Model.toMarkdown(state, t.id, p.id, { day: key, h12: h12() })); } },
      { icon: '📅', label: 'Export this day (.ics)', run: function () { downloadICS(t, p.id, key); } },
    ]);
  }
  function groupMenu(gid) {
    var t = trip(), g = state.groups[gid];
    if (!g) return;
    var ops = Model.options(state, gid), sel = P.optSel[gid] && state.plans[P.optSel[gid]] ? state.plans[P.optSel[gid]] : ops.filter(function (o) { return !o.a; })[0];
    if (g.win) {
      menu('Decided: ' + (state.plans[g.win] ? state.plans[g.win].n : ''), ops.filter(function (o) { return o.id !== g.win; }).map(function (o) {
        var n = Model.planItems(state, o.id).length;
        return { icon: '🗄️', label: o.n, desc: plural(n, 'item') + ' · archived', disabled: true };
      }).concat(['-', { icon: '🗑️', label: 'Forget the other options', danger: true, desc: 'The chosen items stay in the plan', run: function () {
        withUndo('Proposal removed', function () { Model.deleteGroup(state, gid, nowMs()); }); render();
      } }]));
      return;
    }
    menu(g.n || 'Proposal', [
      { icon: '✏️', label: 'Rename or change the time', run: function () {
        ask('Proposal', [{ label: 'Name', value: g.n, max: 60 }, { label: 'From (empty = all day)', type: 'time', value: g.s }, { label: 'Until', type: 'time', value: g.e }], function (v) {
          Model.updateGroup(state, gid, { n: v[0], s: v[1], e: v[1] ? v[2] : '' }, nowMs()); persist(); render();
        });
      } },
      { icon: '＋', label: 'Add an option', run: function () { addOption(gid); } },
      sel ? { icon: '✏️', label: 'Rename “' + sel.n + '”', run: function () { ask('Rename option', [{ label: 'Name', value: sel.n, max: 60 }], function (v) { Model.renamePlan(state, sel.id, v[0], nowMs()); persist(); render(); }); } } : null,
      sel ? { icon: '⧉', label: 'Duplicate “' + sel.n + '”', run: function () { var o = Model.duplicatePlan(state, sel.id, newId, nowMs(), sel.n + ' (copy)'); persist(); P.optSel[gid] = o.id; render(); } } : null,
      sel && ops.filter(function (o) { return !o.a; }).length > 1 ? { icon: '🗑️', label: 'Delete “' + sel.n + '”', danger: true, run: function () { withUndo('Option deleted', function () { Model.deletePlan(state, sel.id, nowMs()); }); P.optSel[gid] = ''; render(); } } : null,
      '-',
      { icon: '⚖️', label: 'Compare & vote', run: function () { P.cmpSet = gid; setTab('compare'); } },
      { icon: '🗑️', label: 'Delete the whole proposal', danger: true, run: function () { withUndo('Proposal deleted', function () { Model.deleteGroup(state, gid, nowMs()); }); render(); } },
    ]);
  }
  function addOption(gid) {
    var g = state.groups[gid];
    if (!g) return;
    ask('New option', [{ label: 'Name', value: 'Option ' + (Model.options(state, gid).length + 1), max: 60 }], function (v) {
      var o = Model.makePlan(state, g.t, v[0], newId(), nowMs(), { g: gid });
      persist(); P.optSel[gid] = o.id; render();
    }, 'Add');
  }
  function tripMenu() {
    var t = trip(), p = curPlan(t) || Model.mainPlan(state, t.id), pid = p && p.id;
    menu(t.em + ' ' + t.n, [
      { icon: '✏️', label: 'Edit trip', desc: 'Name, dates, travelers, time zone, currency', run: function () { openTrip(t.id); } },
      '-',
      { icon: '📋', label: 'Insert itinerary into the note', desc: p ? p.n + ' as Markdown' : '', run: function () { insertNote(Model.toMarkdown(state, t.id, pid, { h12: h12() })); } },
      { icon: '📅', label: 'Export calendar (.ics)', desc: 'Every dated item, in UTC', run: function () { downloadICS(t, pid); } },
      { icon: '🖨️', label: 'Print', run: function () { printTrip(t, pid); } },
      { icon: '📤', label: 'Share as text', desc: 'For travel mates', run: function () { shareText(t, pid); } },
      { icon: '🧳', label: 'Packing list', desc: 'Opens Packing Lists', run: function () {
        flush();
        var ok = false;
        try { ok = Cade.runCommand('Packing Lists'); } catch (e) {}
        if (ok === false) toast('Packing Lists isn’t available here', 'info', 2200);
      } },
      '-',
      { icon: '🗑️', label: 'Delete trip', danger: true, run: function () {
        withUndo('Deleted “' + t.n + '”', function () { Model.deleteTrip(state, t.id, nowMs()); });
        goBack();
      } },
    ]);
  }
  function globalMenu() {
    menu('Itinerary', [
      { icon: '＋', label: 'New trip', run: function () { openTrip(''); } },
      { icon: '🌊', label: 'Add the example trip', desc: 'Two plans, a proposal and some votes', run: addExample },
      { icon: '⚙️', label: 'Settings & storage', run: function () { var sh = { type: 'settings', title: 'Settings' }; openSheet(sh); measureSync(sh); } },
    ]);
  }
  function addExample() {
    var d0 = Model.addDays(Model.localKey(new Date(nowMs())), 10);
    var t = Model.example(state, newId, nowMs(), d0, deviceZone());
    if (!t) return;
    persist();
    if (P.sheet) closeSheet();
    openTripView(t.id, 'plan');
  }

  // ---- outputs ----
  function insertNote(md) {
    var ed = Cade.editor;
    if (!ed) { toast('Open a note first', 'info'); return; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var blank = function (s) { return s != null && !/\S/.test(s); }, block = md.replace(/\n+$/, ''), plan;
    if (blank(line.text)) {
      var pre = prev != null && !blank(prev) ? '\n' : '', post = next != null && !blank(next) ? '\n' : '';
      plan = { from: line.from, to: line.to, insert: pre + block + post, cursor: pre.length + block.length };
    } else plan = { from: line.to, to: line.to, insert: '\n\n' + block + (next != null && !blank(next) ? '\n' : ''), cursor: 2 + block.length };
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.itinerary' });
    if (P && P.sheet) closeSheet();
    toast('Inserted into the note — Ctrl+Z to undo', 'success', 2000);
  }
  function slug(s) { return Model.cleanText(s, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip'; }
  function downloadICS(t, pid, day) {
    var ics = Model.toICS(state, t.id, pid, { day: day, now: Date.now() });
    if (!/BEGIN:VEVENT/.test(ics)) { toast('No dated items to export yet', 'info'); return; }
    var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = slug(t.n) + (day ? '-' + day : '') + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    if (P && P.sheet) closeSheet();
    toast('Calendar file saved — open it to add the events', 'success', 2200);
  }
  function copyText(text, okMsg) {
    var ok = function () { toast(okMsg || 'Copied', 'success', 1500); };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { toast('Couldn’t copy', 'error'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
  }
  function shareText(t, pid) {
    var text = Model.toText(state, t.id, pid, { h12: h12() });
    if (P && P.sheet) closeSheet();
    if (typeof navigator.share === 'function') navigator.share({ title: t.em + ' ' + t.n, text: text }).catch(function (e) { if (e && e.name !== 'AbortError') copyText(text, 'Copied as text'); });
    else copyText(text, 'Copied as text');
  }
  function printHtml(t, pid) {
    var built = Model.buildDays(state, t, pid), b = Model.budget(state, t, pid), p = state.plans[pid], hh = h12();
    var css = 'body{font:12px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1c1917;margin:24px}h1{font-size:20px;margin:0 0 2px}' +
      '.sub{color:#78716c;margin:0 0 16px}h2{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#57534e;border-bottom:1px solid #e2e0dc;padding-bottom:3px;margin:18px 0 4px;break-after:avoid}' +
      'table{border-collapse:collapse;width:100%}table.day{table-layout:fixed}td{padding:4px 6px 4px 0;vertical-align:top;border-bottom:1px solid #f0efee}td.t{width:150px;font-variant-numeric:tabular-nums;font-weight:600}' +
      'td.i{width:24px}td.c{width:88px;text-align:right;font-variant-numeric:tabular-nums}.s{color:#78716c;font-size:11px}.dim{color:#a8a29e}tr{break-inside:avoid}' +
      '.foot{margin-top:24px;color:#a8a29e;font-size:10px}';
    var h = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(t.n) + '</title><style>' + css + '</style></head><body>' +
      '<h1>' + esc(t.em + ' ' + t.n) + '</h1><p class="sub">' + esc([t.dst, Model.fmtRange(t.d0, t.d1), t.ppl.map(function (x) { return x.n; }).join(', '), p ? p.n : ''].filter(Boolean).join(' · ')) + '</p>';
    built.days.forEach(function (d) {
      h += '<h2>' + esc((d.out ? '' : 'Day ' + d.idx + ' · ') + Model.fmtDay(d.key)) + '</h2>';
      if (!d.rows.length) { h += '<p class="dim">Nothing planned</p>'; return; }
      h += '<table class="day">' + d.rows.map(function (r) {
        var it = r.it, role = r.role;
        var ti = role === 'stay' ? (it.k === 'lodging' ? 'Staying at ' : 'Continues: ') + Model.titleOf(it) : role === 'end' ? K[it.k].endWord + ': ' + Model.titleOf(it) : Model.titleOf(it);
        var time = role === 'stay' ? '' : role === 'end' ? (it.e ? Model.fmtTime(it.e, hh) : '') : Model.timeText(it, t, hh);
        var sub = [Model.placeText(it), it.no, it.cf ? 'Conf. ' + it.cf : '', it.nt].filter(Boolean).join(' · ');
        time = time.replace(/ (?=(am|pm|a\.m\.|p\.m\.)(\W|$))/gi, '\u00a0').replace(/–/g, '–\u200b');   // wrap at the dash, not inside "10:15 am"
        return '<tr' + (role === 'stay' ? ' class="dim"' : '') + '><td class="t">' + esc(time) + '</td><td class="i">' + K[it.k].icon + '</td><td><b>' + esc(ti) + '</b>' + (role === 'start' && sub ? '<div class="s">' + esc(sub) + '</div>' : '') + '</td>' +
          '<td class="c">' + (role === 'start' && it.c ? esc(money(t, it.c)) : '') + '</td></tr>';
      }).join('') + '</table>';
    });
    if (built.ideas.length) h += '<h2>Ideas</h2><table>' + built.ideas.map(function (it) { return '<tr><td class="i">' + K[it.k].icon + '</td><td>' + esc(Model.titleOf(it)) + '</td></tr>'; }).join('') + '</table>';
    if (b.total) h += '<h2>Budget</h2><p>' + esc(money(t, b.total) + (t.ppl.length > 1 ? ' · ' + money(t, b.perPerson) + ' per person' : '')) + '</p>' +
      b.settle.map(function (s) { return '<div>' + esc(Model.person(t, s.from).n + ' pays ' + Model.person(t, s.to).n + ' ' + money(t, s.amt)) + '</div>'; }).join('');
    h += '<p class="foot">Times are local to each place.</p></body></html>';
    return h;
  }
  function printTrip(t, pid) {
    if (P && P.sheet) closeSheet();
    var fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true');
    fr.setAttribute('data-cade-layer', '');   // (on this widget's own link, too)
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(fr);
    var d = fr.contentDocument || fr.contentWindow.document;
    d.open(); d.write(printHtml(t, pid)); d.close();
    setTimeout(function () {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Couldn’t open the print dialog', 'error'); }
      setTimeout(function () { fr.remove(); }, 60000);
    }, 120);
  }

  // ---- events ---------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    if (P.justDragged) { P.justDragged = false; return; }
    var a = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!a || !P.el.contains(a)) {
      var row = e.target.closest && e.target.closest('.it-row[data-id]');
      if (row && P.el.contains(row)) { openItem(row.getAttribute('data-id')); }
      return;
    }
    var act = a.getAttribute('data-act'), id = a.getAttribute('data-id'), t = trip();
    if (a.tagName === 'A') return;
    switch (act) {
      case 'sheet-close': closeSheet(); break;
      case 'menu-pick': { var m = P.sheet && P.sheet.items[+a.getAttribute('data-i')]; if (m && m.run && !m.disabled) { closeSheet(); m.run(); } break; }
      case 'prompt-ok': {
        var fm = P.sheetEl.querySelector('form[data-form="prompt"]'), sh = P.sheet, vals = sh.fields.map(function (f, i) { return fm.elements['f' + i].value.trim(); });
        if (!vals[0] && sh.fields[0].type !== 'time') { var eb = fm.querySelector('.it-err'); eb.textContent = 'Give it a name.'; eb.hidden = false; return; }
        closeSheet(); sh.onOk(vals); break;
      }
      case 'undo': undo(); break;
      case 'new-trip': openTrip(''); break;
      case 'example': addExample(); break;
      case 'all-past': P.allPast = true; render(); break;
      case 'open-trip': openTripView(id); break;
      case 'back': goBack(); break;
      case 'edit-trip': openTrip(P.tid); break;
      case 'trip-menu': tripMenu(); break;
      case 'head-menu': globalMenu(); break;
      case 'tab': setTab(a.getAttribute('data-tab')); break;
      case 'plan-sel': P.pid = id; render(); break;
      case 'plan-open': P.pid = id; setTab('plan'); break;
      case 'opt-open': { var op = state.plans[id]; if (op) { P.optSel[op.g] = id; var gg = state.groups[op.g]; if (gg) P.pid = gg.p; setTab('plan'); } break; }
      case 'show-arch': P.showArch = !P.showArch; render(); break;
      case 'new-plan': newPlanMenu(); break;
      case 'new-plan-blank': blankPlan(); break;
      case 'dup-plan': dupPlan(); break;
      case 'plan-menu': planMenu(); break;
      case 'restore-plan': Model.setArchived(state, id, false, nowMs()); persist(); render(); break;
      case 'choose-plan': choosePlan(id); break;
      case 'choose-opt': chooseOpt(a.getAttribute('data-gid'), id); break;
      case 'go-compare': P.cmpSet = a.getAttribute('data-set') || (t && t.id); setTab('compare'); break;
      case 'add-item': openItem('', a.getAttribute('data-key') || '', a.getAttribute('data-pid') || ''); break;
      case 'open-item': openItem(a.getAttribute('data-id')); break;
      case 'day-menu': dayMenu(a.getAttribute('data-key')); break;
      case 'day-map': openSheet({ type: 'map', key: a.getAttribute('data-key'), pid: P.pid, title: 'Map' }); break;
      case 'group-menu': groupMenu(a.getAttribute('data-gid')); break;
      case 'opt-sel': P.optSel[a.getAttribute('data-gid')] = id; render(); break;
      case 'opt-add': addOption(a.getAttribute('data-gid')); break;
      case 'cmp-set': P.cmpSet = id; render(); break;
      case 'cmp-pick': {
        var ids = (P.cmpIds[P.cmpSet] || []).slice(), i = ids.indexOf(id);
        if (i === -1) { ids.push(id); if (ids.length > 3) ids.shift(); } else if (ids.length > 2) ids.splice(i, 1); else { toast('Compare at least two', 'info', 1400); break; }
        P.cmpIds[P.cmpSet] = ids; P.cmpDiff = null; render(); break;
      }
      case 'cmp-diff': P.cmpDiff = [a.getAttribute('data-a'), a.getAttribute('data-b')]; render(); break;
      case 'vote': Model.toggleRank(state, a.getAttribute('data-set'), a.getAttribute('data-who'), id, nowMs()); persist(); haptic(6); render(); break;
      case 'copy-settle': {
        var b = Model.budget(state, t, curPlan(t).id);
        copyText(b.settle.map(function (s) { return Model.person(t, s.from).n + ' pays ' + Model.person(t, s.to).n + ' ' + money(t, s.amt); }).join('\n') || 'Everyone’s even', 'Settle-up copied');
        break;
      }
      case 'open-split': { var ok2 = false; try { ok2 = Cade.runCommand('Split the Bill'); } catch (x) {} if (ok2 === false) toast('Split the Bill isn’t available here', 'info'); break; }
      // item sheet
      case 'kind': readItemForm(); P.sheet.f.k = a.getAttribute('data-k'); if (!K[P.sheet.f.k].move) P.sheet.f.l2 = null; renderSheet(); break;
      case 'show-end': readItemForm(); P.sheet.showEnd = true; renderSheet(); break;
      case 'split': {
        readItemForm();
        var f = P.sheet.f, all = t.ppl.map(function (x) { return x.id; }), sp = f.sp.length ? f.sp.slice() : all.slice(), j = sp.indexOf(id);
        if (j === -1) sp.push(id); else if (sp.length > 1) sp.splice(j, 1);
        f.sp = sp.length === all.length ? [] : all.filter(function (x) { return sp.indexOf(x) !== -1; });
        renderSheet(); break;
      }
      case 'geo': geoFind(a.getAttribute('data-which')); break;
      case 'geo-pick': geoPick(a.getAttribute('data-which'), +a.getAttribute('data-i')); break;
      case 'geo-clear': { readItemForm(); var w = a.getAttribute('data-which'), l = P.sheet.f[w]; if (l) { delete l.a; delete l.o; } renderSheet(); break; }
      case 'att-add': attAdd(); break;
      case 'att-open': attOpen(id); break;
      case 'att-del': readItemForm(); P.sheet.f.at = P.sheet.f.at.filter(function (x) { return x.id !== id; }); renderSheet(); break;
      case 'copy': copyText(a.getAttribute('data-text'), 'Copied'); break;
      case 'item-save': saveItem(); break;
      case 'item-del': deleteItemNow(); break;
      // trip sheet
      case 'emoji': readTripForm(); P.sheet.f.em = a.getAttribute('data-e'); var ei = P.sheetEl.querySelector('input[name="em"]'); if (ei) ei.value = ''; renderSheet(); break;
      case 'color': readTripForm(); P.sheet.f.col = a.getAttribute('data-c'); renderSheet(); break;
      case 'ppl-add': readTripForm(); P.sheet.ppl.push({ id: newId(), n: '', col: Model.PALETTE[P.sheet.ppl.length % Model.PALETTE.length], fresh: true }); renderSheet(); { var ins = P.sheetEl.querySelectorAll('.it-ppl-r input'); if (ins.length) ins[ins.length - 1].focus(); } break;
      case 'ppl-del': readTripForm(); P.sheet.ppl.splice(+a.getAttribute('data-i'), 1); renderSheet(); break;
      case 'trip-zone': tripZoneFind(); break;
      case 'trip-save': saveTrip(); break;
      case 'trip-del': { var tid = P.sheet.id, tt = state.trips[tid]; closeSheet(); if (tt) { withUndo('Deleted “' + tt.n + '”', function () { Model.deleteTrip(state, tid, nowMs()); }); goBack(); } break; }
      // settings
      case 'clock': { var v = a.getAttribute('data-v'); prefs.h12 = v === 'auto' ? null : v === '12'; savePrefs(); renderSheet(); P.dirty = true; break; }
      case 'tidy': tidy(); break;
    }
  }
  function onKey(e) {
    if (!P) return;
    var k = e.key;
    if (k === 'Escape') {
      if (P.drag) { e.preventDefault(); e.stopPropagation(); cancelDrag(); return; }
      if (P.sheet) { e.preventDefault(); e.stopPropagation(); closeSheet(); return; }
      if (P.snack.classList.contains('on')) { hideSnack(); }
      e.preventDefault(); e.stopPropagation();
      if (P.view === 'trip') goBack(); else close();
      return;
    }
    if (P.sheet) {
      if (k === 'Enter' && (e.ctrlKey || e.metaKey)) {
        var save = P.sheetEl.querySelector('[data-act="item-save"], [data-act="trip-save"], [data-act="prompt-ok"]');
        if (save) { e.preventDefault(); save.click(); }
      } else if (k === 'Enter' && e.target.tagName === 'INPUT' && P.sheet.type === 'prompt') { e.preventDefault(); P.sheetEl.querySelector('[data-act="prompt-ok"]').click(); }
      return;
    }
    var row = e.target.closest && e.target.closest('.it-row[data-id]');
    if (row && (k === 'Enter' || k === ' ')) { e.preventDefault(); openItem(row.getAttribute('data-id')); return; }
    if (row && e.altKey && (k === 'ArrowUp' || k === 'ArrowDown') && row.getAttribute('data-role') === 'start' && row.closest('.it-rows')) { e.preventDefault(); keyMove(row.getAttribute('data-id'), k === 'ArrowUp' ? -1 : 1); return; }
    var card = e.target.closest && e.target.closest('[data-act="open-item"]');
    if (card && (k === 'Enter' || k === ' ')) { e.preventDefault(); card.click(); }
  }
  // Alt+↑ / Alt+↓: move an item up or down, across days at the edges.
  function keyMove(id, dir) {
    var t = trip(), it = state.items[id];
    if (!t || !it) return;
    var built = Model.buildDays(state, t, it.p), keys = built.days.map(function (d) { return d.key; }).concat(['']);
    var list = function (key) { return key ? (built.days.filter(function (d) { return d.key === key; })[0] || { rows: [] }).rows.filter(function (r) { return r.role === 'start'; }).map(function (r) { return r.it.id; }) : built.ideas.map(function (x) { return x.id; }); };
    var key = it.d, ids = list(key), i = ids.indexOf(id), toKey = key, before = null;
    if (dir < 0 && i > 0) before = ids[i - 1];
    else if (dir > 0 && i < ids.length - 1) before = ids[i + 2] || null;
    else {
      var ki = keys.indexOf(key) + dir;
      if (ki < 0 || ki >= keys.length) return;
      toKey = keys[ki];
      var other = list(toKey);
      before = dir > 0 ? (other[0] || null) : null;
    }
    Model.moveItem(state, id, toKey, before, nowMs());
    persist();
    render();
    var el = P.body.querySelector('.it-rows .it-row[data-id="' + cssEsc(id) + '"][data-role="start"]');
    if (el) { el.focus(); try { el.scrollIntoView({ block: 'nearest' }); } catch (x) {} }
  }
  function onInput(e) {
    if (!P || !P.sheet) return;
    if (P.sheet.type === 'item' && /^(d|s|e|ed|z|ez)$/.test(e.target.name || '')) updateItemHint();
  }
  function onChange(e) {
    if (!P || !P.sheet) return;
    if (P.sheet.type === 'item' && e.target.name === 'p') readItemForm();
  }

  // ---- drag & drop (grip captures the pointer; drop on any day or Ideas) ----
  function onPointerDown(e) {
    if (!P || P.drag || P.sheet) return;
    var g = e.target && e.target.closest ? e.target.closest('[data-drag]') : null;
    if (!g || (e.button && e.button !== 0)) return;
    var row = g.closest('.it-row');
    if (!row || !row.closest('.it-rows')) return;
    e.preventDefault();
    var plan = P.body.querySelector('.it-plan');
    if (!plan) return;
    if (!P.ind || !P.ind.isConnected) { P.ind = document.createElement('div'); P.ind.className = 'it-ind'; }
    plan.appendChild(P.ind);
    P.drag = { id: row.getAttribute('data-id'), row: row, g: g, pid: e.pointerId, y0: e.clientY, y: e.clientY, s0: P.body.scrollTop, target: null, raf: 0, moved: false };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    row.classList.add('lift');
    P.el.classList.add('it-dragging');
    g.addEventListener('pointermove', onDragMove);
    g.addEventListener('pointerup', onDragEnd);
    g.addEventListener('pointercancel', onDragEnd);
    P.drag.raf = requestAnimationFrame(dragFrame);
    haptic(8);
  }
  function onDragMove(e) {
    var d = P && P.drag;
    if (!d || e.pointerId !== d.pid) return;
    e.preventDefault();
    d.y = e.clientY;
    if (Math.abs(d.y - d.y0) > 4) d.moved = true;
  }
  // one rAF loop while dragging: auto-scroll near the edges, follow the pointer, find the drop spot
  function dragFrame() {
    var d = P && P.drag;
    if (!d) return;
    var br = P.body.getBoundingClientRect(), edge = 40;
    if (d.y < br.top + edge) P.body.scrollTop -= Math.ceil((br.top + edge - d.y) / 4);
    else if (d.y > br.bottom - edge) P.body.scrollTop += Math.ceil((d.y - br.bottom + edge) / 4);
    d.row.style.transform = 'translateY(' + (d.y - d.y0 + (P.body.scrollTop - d.s0)) + 'px)';
    findDrop(d);
    d.raf = requestAnimationFrame(dragFrame);
  }
  function findDrop(d) {
    var secs = P.body.querySelectorAll('.it-plan .it-day[data-key]'), best = null, bestDist = Infinity, y = d.y;
    for (var i = 0; i < secs.length; i++) {
      var r = secs[i].getBoundingClientRect(), dist = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (dist < bestDist) { bestDist = dist; best = secs[i]; }
    }
    if (!best) return;
    var rowsBox = best.querySelector('.it-rows'), rows = [].slice.call(rowsBox.querySelectorAll(':scope > .it-row[data-role="start"]')).filter(function (x) { return x !== d.row; });
    var before = null, lineY;
    for (var j = 0; j < rows.length; j++) {
      var rr = rows[j].getBoundingClientRect();
      if (y < rr.top + rr.height / 2) { before = rows[j]; lineY = rr.top; break; }
    }
    if (!before) { var last = rows[rows.length - 1]; lineY = last ? last.getBoundingClientRect().bottom : rowsBox.getBoundingClientRect().top + 4; }
    d.target = { key: best.getAttribute('data-key'), before: before ? before.getAttribute('data-id') : null };
    var pr = P.ind.parentNode.getBoundingClientRect();
    P.ind.style.transform = 'translateY(' + Math.round(lineY - pr.top - 1) + 'px)';
    P.ind.classList.add('on');
    secs.forEach(function (s) { s.classList.toggle('drop', s === best); });
  }
  function endDrag() {
    var d = P && P.drag;
    if (!d) return null;
    P.drag = null;
    cancelAnimationFrame(d.raf);
    d.g.removeEventListener('pointermove', onDragMove);
    d.g.removeEventListener('pointerup', onDragEnd);
    d.g.removeEventListener('pointercancel', onDragEnd);
    try { d.g.releasePointerCapture(d.pid); } catch (x) {}
    d.row.classList.remove('lift');
    d.row.style.transform = '';
    P.el.classList.remove('it-dragging');
    if (P.ind) P.ind.classList.remove('on');
    P.body.querySelectorAll('.it-day.drop').forEach(function (s) { s.classList.remove('drop'); });
    return d;
  }
  function cancelDrag() { endDrag(); if (P && P.dirty) render(); }
  function onDragEnd(e) {
    var d = endDrag();
    if (!d) return;
    if (e.type === 'pointerup' && d.moved && d.target) {
      P.justDragged = true;
      setTimeout(function () { if (P) P.justDragged = false; }, 0);
      var it = state.items[d.id], tg = d.target;
      if (it && !(tg.key === it.d && tg.before === nextStartId(it))) {
        var label = tg.key ? 'Moved to ' + Model.fmtDay(tg.key) : 'Moved to Ideas';
        withUndo(tg.key === it.d ? 'Moved' : label, function () { return Model.moveItem(state, d.id, tg.key, tg.before, nowMs()); });
        haptic(10);
      }
    }
    render();
    if (e.type === 'pointerup' && d.moved) flashRow(d.id);
  }
  function nextStartId(it) {
    var t = trip(), list = it.d ? Model.buildDays(state, t, it.p).days.filter(function (x) { return x.key === it.d; })[0] : null;
    var ids = list ? list.rows.filter(function (r) { return r.role === 'start'; }).map(function (r) { return r.it.id; }) : Model.buildDays(state, t, it.p).ideas.map(function (x) { return x.id; });
    var i = ids.indexOf(it.id);
    return i !== -1 && i < ids.length - 1 ? ids[i + 1] : null;
  }

  // ---- render + ticks ---------------------------------------------------------------------------------
  function render() {
    if (!P) return;
    if (isMin() || document.hidden) { P.dirty = true; return; }
    P.dirty = false;
    if (P.view === 'trip' && trip()) renderTrip(); else renderTrips();
    P.el.setAttribute('data-view', P.view === 'trip' ? P.tab : 'trips');
    // keep the selected chip of a scrolling chip row in view
    P.body.querySelectorAll('.it-chips.scroll').forEach(function (row) {
      var on = row.querySelector('.on');
      if (!on) return;
      var rb = row.getBoundingClientRect(), ob = on.getBoundingClientRect();
      if (ob.right > rb.right) row.scrollLeft += ob.right - rb.right + 12;
      else if (ob.left < rb.left) row.scrollLeft -= rb.left - ob.left + 12;
    });
    scheduleTick();
  }
  function scheduleTick() {
    if (!P) return;
    clearTimeout(P.tickT); P.tickT = 0;
    if (document.hidden || isMin()) return;
    if (P.view === 'trip' && P.tab === 'today') P.tickT = setTimeout(function () { if (!P) return; tickToday(); scheduleTick(); }, 1000 - (nowMs() % 1000) + 8);
    else P.tickT = setTimeout(function () { if (P) refreshSoon(); }, 60000 - (nowMs() % 60000) + 50);
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) { clearTimeout(P.tickT); P.tickT = 0; flush(); }
    else if (!isMin()) render();
  }
  function onMinimize() { if (!P) return; clearTimeout(P.tickT); P.tickT = 0; if (P.drag) endDrag(); flush(); }
  function onRestore() { if (P) render(); }

  // ---- open / close -----------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    endDrag();
    if (P.sheet && P.sheet.geoAbort) try { P.sheet.geoAbort.abort(); } catch (e) {}
    clearTimeout(P.tickT); clearTimeout(P.snackT);
    document.removeEventListener('visibilitychange', onVis);
    flush();
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    if (!state) load();
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="it-wrap"><div class="it-top" hidden></div><div class="it-body" tabindex="-1"></div><div class="it-sheets" hidden></div><div class="it-snack" role="status" aria-live="polite"></div></div>');
    var tools = document.createElement('div');
    tools.className = 'it-tools';
    tools.innerHTML = '<button type="button" class="it-hbtn" data-act="head-menu" title="New trip, example, settings" aria-label="Itinerary menu">⋯</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var dl = document.createElement('datalist');
    dl.id = 'it-zones';
    el.appendChild(dl);
    P = {
      el: el, top: el.querySelector('.it-top'), body: el.querySelector('.it-body'), sheetEl: el.querySelector('.it-sheets'), snack: el.querySelector('.it-snack'),
      view: 'trips', tid: '', pid: '', tab: 'plan', shown: '', sheet: null, drag: null, dirty: false, undo: null, ind: null,
      optSel: {}, cmpSet: '', cmpIds: {}, cmpDiff: null, showArch: false, allPast: false, lastKind: '', tickT: 0, snackT: 0,
    };
    // fill the zone list after first paint (400+ options)
    setTimeout(function () { if (P && !dl.firstChild) dl.innerHTML = zoneList().map(function (z) { return '<option value="' + esc(z) + '">'; }).join(''); }, 60);
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    if (prefs.tid && state.trips[prefs.tid]) openTripView(prefs.tid);
    else render();
    setTimeout(attSweep, 3000);
  }
  window.addEventListener('pagehide', flush);

  // For tests and other modules: the model, a fake clock, and the live state.
  window.__cadeItinerary = {
    Model: Model,
    state: function () { if (!state) load(); return state; },
    persist: function () { persist(); flush(); },
    render: function () { render(); },
    setNow: function (ms) { fakeNow = ms == null ? null : +ms; fakeAt = Date.now(); if (P) render(); },
    now: nowMs,
    open: function (tid, tab) { if (!P) open(); if (tid) openTripView(tid, tab); },
    close: close,
  };

  Cade.registerWidget({
    name: 'Itinerary',
    description: 'Day-by-day trip plans with local times, bookings & map links — Plan A vs B, votes, budget, today mode; synced',
    icon: '✈️',
    tags: 'itinerary,trip,travel,vacation,holiday,plan,plans,proposal,vote,flight,hotel,lodging,booking,reservation,schedule,time zone,map,budget,split,ics,calendar,today,countdown',
    open: open,
    close: close,
  });
})();
