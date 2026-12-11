/* People for Cade.txt — a light personal CRM for keeping in touch.
 *
 * A card per person: name, an initials avatar on a pastel tint (or a small
 * photo), how you know them, tags, phones / emails / addresses / links (tap to
 * call, write or open), a birthday and other dates, gift ideas, notes, private
 * notes that never leave this device, and a timeline of interactions (talked,
 * met, messaged, or a plain note).
 *
 * Keep in touch: a cadence per person (week, 2 weeks, month, quarter, year).
 * A person is due one interval after the last talk / meeting / message (a plain
 * note doesn't count), or from the day the cadence was set when nothing is
 * logged yet. Months add calendar months (31 Jan + 1 month = 28 Feb). A snooze
 * pushes the due day to the snooze date; logging a contact clears it.
 * Upcoming: birthdays and dates in the next 30 days, with the age or years when
 * the year is known. A 29 Feb date falls on 28 Feb in common years.
 *
 * Dates are 'YYYY-MM-DD' strings, or '--MM-DD' when the year is unknown (the
 * vCard 4 form). Day arithmetic runs on the strings through UTC, so time zones
 * and DST never shift a day.
 *
 * Storage: Cade.syncedBlob('people') — end-to-end encrypted with the sync key
 * on the server; whole-blob last-write-wins in core, so this module merges per
 * person: profile fields carry an edit time (u), the keep-in-touch state its
 * own (ku), each timeline entry its own (u) with per-entry tombstones (xg),
 * and deleted people leave a tombstone (gone) unless edited after the delete.
 * Device-only (Cade.store / Cade.idbStore, never synced): private notes, full
 * size photos and view prefs. A synced photo is only a tiny thumbnail (pic),
 * and only while all thumbnails together stay small.
 * Blob shape (v1, empty fields are left out):
 *   { v: 1, people: [ { id, name, how, tags: [..], ph|em|ad|ln: [[label, value]],
 *       bd: 'YYYY-MM-DD' | '--MM-DD', dt: [[label, date]], gifts: [[text, 0|1]],
 *       note, pic, c, u, cad: 'w'|'2w'|'m'|'q'|'y', ks, snz, ku,
 *       ev: [{ id, k: 't'|'m'|'x'|'n', d, n, u }], xg: { eventId: secs } } ],
 *     gone: { personId: secs } }
 *
 * vCard import reads 2.1 / 3.0 / 4.0 (folded lines, quoted-printable, item
 * groups with labels, several TEL / EMAIL / ADR / URL, BDAY in every common
 * form, ANNIVERSARY / X-ABDATE, CATEGORIES, inline PHOTO); export writes 3.0.
 *
 * The Model below is DOM-free and unit-tested by people.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var MAX_PEOPLE = 1500, MAX_EVENTS = 300, MAX_TAGS = 12, MAX_FIELDS = 10, MAX_DATES = 10, MAX_GIFTS = 40;
    var NAME_MAX = 80, HOW_MAX = 120, NOTE_MAX = 4000, EV_NOTE_MAX = 500, VAL_MAX = 300, LABEL_MAX = 24, TAG_MAX = 24, GIFT_MAX = 160;
    var PIC_MAX = 4000;                 // one synced thumbnail (data URL characters)
    var GONE_KEEP = 400 * 86400;        // tombstones kept (seconds)
    var UPCOMING_DAYS = 30;
    var PALETTE = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple'];
    var CADENCES = [
      { k: 'w', label: 'Every week', short: 'Week', days: 7 },
      { k: '2w', label: 'Every 2 weeks', short: '2 weeks', days: 14 },
      { k: 'm', label: 'Every month', short: 'Month', months: 1 },
      { k: 'q', label: 'Every quarter', short: 'Quarter', months: 3 },
      { k: 'y', label: 'Every year', short: 'Year', months: 12 },
    ];
    var CAD = {};
    CADENCES.forEach(function (c) { CAD[c.k] = c; });
    var KINDS = {
      t: { label: 'Talked', icon: '📞', counts: true },
      m: { label: 'Met', icon: '☕', counts: true },
      x: { label: 'Messaged', icon: '💬', counts: true },
      n: { label: 'Note', icon: '📝', counts: false },
    };
    var KIND_ORDER = ['t', 'm', 'x', 'n'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var MD_RE = /^--(\d{2})-(\d{2})$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
    var PIC_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return ('000' + n).slice(-4); }

    // ---- dates -----------------------------------------------------------------
    function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
    function monthLen(y, m) { return m === 2 ? (isLeap(y) ? 29 : 28) : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
    function mkKey(y, m, d) { return pad4(y) + '-' + p2(m) + '-' + p2(d); }
    // A full key's UTC midnight in ms (NaN when it isn't a real date).
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1000 || mo < 1 || mo > 12 || d < 1 || d > monthLen(y, mo)) return NaN;
      return Date.UTC(y, mo - 1, d);
    }
    function fromMs(t) {
      var d = new Date(t);
      return mkKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    function isKey(k) { return !isNaN(toMs(k)); }
    function addDays(k, n) { return fromMs(toMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }
    function addMonths(k, n) {
      var m = KEY_RE.exec(k);
      var t = +m[1] * 12 + (+m[2] - 1) + n, y = Math.floor(t / 12), mo = t % 12 + 1;
      return mkKey(y, mo, Math.min(+m[3], monthLen(y, mo)));
    }
    function localKey(d) { d = d == null ? new Date() : new Date(+d); return mkKey(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
    function dow(k) { return new Date(toMs(k)).getUTCDay(); }

    // A date value: a full key, or '--MM-DD' for a month and day without a year.
    function isMD(v) {
      var m = typeof v === 'string' ? MD_RE.exec(v) : null;
      return !!m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= monthLen(2000, +m[1]);
    }
    function isDateVal(v) { return isKey(v) || isMD(v); }
    function dateParts(v) {
      var m;
      if ((m = KEY_RE.exec(v)) && isKey(v)) return { y: +m[1], m: +m[2], d: +m[3] };
      if ((m = MD_RE.exec(v)) && isMD(v)) return { y: 0, m: +m[1], d: +m[2] };
      return null;
    }
    function dateFrom(y, m, d) {
      y = +y || 0; m = +m || 0; d = +d || 0;
      if (m < 1 || m > 12 || d < 1) return '';
      if (y) return y >= 1000 && y <= 9999 && d <= monthLen(y, m) ? mkKey(y, m, d) : '';
      return d <= monthLen(2000, m) ? '--' + p2(m) + '-' + p2(d) : '';
    }
    // Lenient parse: 1985-04-12, 19850412, 1985-4-2, --0412, --04-12, 04-12,
    // 1985-04-12T00:00:00Z, 19850412T000000. A year before 1700 means "unknown"
    // (the 1604 placeholder some address books write for a hidden year).
    function parseDate(s) {
      if (s == null) return '';
      s = String(s).trim();
      var m;
      if ((m = /^(\d{4})-?(\d{2})-?(\d{2})(?:T[\d:.,+\-Z]*)?$/i.exec(s)) || (m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T[\d:.,+\-Z]*)?$/i.exec(s))) {
        return dateFrom(+m[1] < 1700 ? 0 : +m[1], m[2], m[3]);
      }
      if ((m = /^-{1,2}(\d{2})-?(\d{2})(?:T[\d:.,+\-Z]*)?$/i.exec(s)) || (m = /^(\d{1,2})-(\d{1,2})$/.exec(s))) return dateFrom(0, m[1], m[2]);
      return '';
    }

    function fmtKey(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (year ? ' ' + d.getUTCFullYear() : '');
    }
    function fmtDay(k) { var t = toMs(k); return isNaN(t) ? '' : DOW[new Date(t).getUTCDay()] + ' ' + fmtKey(k); }
    function fmtVal(v) {
      var p = dateParts(v);
      return p ? p.d + ' ' + MON[p.m - 1] + (p.y ? ' ' + p.y : '') : '';
    }
    // How long ago a day was, in words: today, yesterday, 3 days, 2 weeks, 4 months, 2 years.
    function ago(days) {
      if (days <= 0) return days === 0 ? 'today' : 'in ' + plural(-days, 'day');
      if (days === 1) return 'yesterday';
      if (days < 14) return days + ' days ago';
      if (days < 60) return Math.floor(days / 7) + ' weeks ago';
      if (days < 730) return Math.floor(days / 30.44) + ' months ago';
      return Math.floor(days / 365.25) + ' years ago';
    }
    // Compact: 3d, 2w, 4mo, 2y.
    function agoShort(days) {
      if (days <= 0) return days === 0 ? 'today' : '';
      if (days < 14) return days + 'd';
      if (days < 60) return Math.floor(days / 7) + 'w';
      if (days < 730) return Math.floor(days / 30.44) + 'mo';
      return Math.floor(days / 365.25) + 'y';
    }
    function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
    function ordinal(n) {
      var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }

    // ---- small sanitizers --------------------------------------------------------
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
      var s = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]+/g, ' ')
        .replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
      return cut(s, max || NOTE_MAX);
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }
    function hash(s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h;
    }
    function sortObj(o) {
      var out = {}, ks = Object.keys(o).sort();
      for (var i = 0; i < ks.length; i++) out[ks[i]] = o[ks[i]];
      return out;
    }
    // Case- and accent-insensitive form for search and matching.
    function fold(s) {
      s = String(s == null ? '' : s);
      if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return s.toLowerCase();
    }
    function digits(s) { return String(s == null ? '' : s).replace(/\D+/g, ''); }

    function cleanTag(t) {
      return cut(cleanText(t, 64).replace(/^#+/, '').toLowerCase().replace(/[,;]+/g, ' ').replace(/\s+/g, ' ').trim(), TAG_MAX);
    }
    function normTags(list) {
      if (typeof list === 'string') list = list.split(/[,;]+/);
      if (!Array.isArray(list)) return [];
      var out = [], seen = {};
      for (var i = 0; i < list.length && out.length < MAX_TAGS; i++) {
        var t = cleanTag(list[i]);
        if (t && !own(seen, t)) { seen[t] = 1; out.push(t); }
      }
      return out;
    }
    // Contact entries: [[label, value]] (objects {l, v} accepted); empty and duplicate values dropped.
    function normFields(list, kind) {
      if (!Array.isArray(list)) return [];
      var out = [], seen = {};
      for (var i = 0; i < list.length && out.length < MAX_FIELDS; i++) {
        var e = list[i], l, v;
        if (Array.isArray(e)) { l = e[0]; v = e[1]; } else if (isObj(e)) { l = e.l != null ? e.l : e.label; v = e.v != null ? e.v : e.value; } else { l = ''; v = e; }
        v = cleanText(v, VAL_MAX);
        if (!v) continue;
        var key = kind === 'ph' ? digits(v) || fold(v) : fold(v);
        if (own(seen, key)) continue;
        seen[key] = 1;
        out.push([cleanText(l, LABEL_MAX).toLowerCase(), v]);
      }
      return out;
    }
    function normDates(list) {
      if (!Array.isArray(list)) return [];
      var out = [];
      for (var i = 0; i < list.length && out.length < MAX_DATES; i++) {
        var e = list[i], l, d;
        if (Array.isArray(e)) { l = e[0]; d = e[1]; } else if (isObj(e)) { l = e.l != null ? e.l : e.label; d = e.d != null ? e.d : e.date; } else continue;
        d = isDateVal(d) ? d : parseDate(d);
        if (d) out.push([cleanText(l, LABEL_MAX) || 'Date', d]);
      }
      return out;
    }
    function normGifts(list) {
      if (!Array.isArray(list)) return [];
      var out = [];
      for (var i = 0; i < list.length && out.length < MAX_GIFTS; i++) {
        var e = list[i], t, done;
        if (Array.isArray(e)) { t = e[0]; done = e[1]; } else if (isObj(e)) { t = e.t; done = e.done; } else { t = e; done = 0; }
        t = cleanText(t, GIFT_MAX);
        if (t) out.push([t, done === 1 || done === true ? 1 : 0]);
      }
      return out;
    }
    function normEvent(r) {
      if (!isObj(r) || !own(KINDS, r.k) || !isKey(r.d)) return null;
      return {
        id: typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : 'e' + hash(r.k + r.d + String(r.n || '') + String(r.u || '')).toString(36),
        k: r.k, d: r.d, n: cleanNote(r.n, EV_NOTE_MAX), u: ts(r.u),
      };
    }
    function byEvent(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.u - a.u || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function normGone(g, nowS) {
      var out = {};
      if (!isObj(g)) return out;
      for (var k in g) {
        if (!own(g, k) || !ID_RE.test(k)) continue;
        var t = ts(g[k]);
        if (t && (!nowS || t >= nowS - GONE_KEEP)) out[k] = t;
      }
      return out;
    }
    function validPic(s) { return typeof s === 'string' && s.length <= PIC_MAX && PIC_RE.test(s) ? s : ''; }

    // ---- normalize: never trust the blob's shape -----------------------------------
    function emptyState() { return { people: [], gone: {} }; }
    function normPerson(r, i, nowS) {
      if (!isObj(r)) return null;
      var name = cleanText(r.name, NAME_MAX) || 'Unnamed';
      var p = {
        id: typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : 'p' + hash(name + '|' + i).toString(36),
        name: name, how: cleanText(r.how, HOW_MAX), tags: normTags(r.tags),
        ph: normFields(r.ph, 'ph'), em: normFields(r.em, 'em'), ad: normFields(r.ad, 'ad'), ln: normFields(r.ln, 'ln'),
        bd: isDateVal(r.bd) ? r.bd : parseDate(r.bd), dt: normDates(r.dt), gifts: normGifts(r.gifts),
        note: cleanNote(r.note), pic: validPic(r.pic),
        c: ts(r.c), u: ts(r.u),
        cad: typeof r.cad === 'string' && own(CAD, r.cad) ? r.cad : '', ks: isKey(r.ks) ? r.ks : '', snz: isKey(r.snz) ? r.snz : '', ku: ts(r.ku),
        ev: [], xg: normGone(r.xg, nowS),
      };
      var seen = {};
      if (Array.isArray(r.ev)) {
        for (var j = 0; j < r.ev.length && j < 2000; j++) {
          var e = normEvent(r.ev[j]);
          if (!e || (own(p.xg, e.id) && p.xg[e.id] >= e.u)) continue;
          if (own(seen, e.id)) { var at = seen[e.id]; if (e.u > p.ev[at].u) p.ev[at] = e; continue; }
          seen[e.id] = p.ev.length;
          p.ev.push(e);
        }
      }
      p.ev.sort(byEvent);
      if (p.ev.length > MAX_EVENTS) p.ev.length = MAX_EVENTS;
      return p;
    }
    function lastEdit(p) {
      var t = Math.max(p.u, p.ku), k;
      for (var i = 0; i < p.ev.length; i++) if (p.ev[i].u > t) t = p.ev[i].u;
      for (k in p.xg) if (own(p.xg, k) && p.xg[k] > t) t = p.xg[k];
      return t;
    }
    function byName(a, b) {
      var x = fold(a.name), y = fold(b.name);
      return x < y ? -1 : x > y ? 1 : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }
    function normalize(raw, nowS) {
      var out = emptyState();
      if (!isObj(raw)) return out;
      out.gone = normGone(raw.gone, nowS);
      var list = Array.isArray(raw.people) ? raw.people : [], seen = {};
      for (var i = 0; i < list.length && i < 5000; i++) {
        var p = normPerson(list[i], i, nowS);
        if (!p) continue;
        if (own(out.gone, p.id) && out.gone[p.id] >= lastEdit(p)) continue;
        if (own(seen, p.id)) { var at = seen[p.id]; out.people[at] = mergePerson(out.people[at], p); continue; }
        seen[p.id] = out.people.length;
        out.people.push(p);
      }
      out.people.sort(byName);
      if (out.people.length > MAX_PEOPLE) out.people.length = MAX_PEOPLE;
      return out;
    }

    function serPerson(p) {
      var o = { id: p.id, name: p.name };
      if (p.how) o.how = p.how;
      if (p.tags.length) o.tags = p.tags.slice();
      ['ph', 'em', 'ad', 'ln'].forEach(function (k) { if (p[k].length) o[k] = p[k].map(function (e) { return [e[0], e[1]]; }); });
      if (p.bd) o.bd = p.bd;
      if (p.dt.length) o.dt = p.dt.map(function (e) { return [e[0], e[1]]; });
      if (p.gifts.length) o.gifts = p.gifts.map(function (e) { return [e[0], e[1]]; });
      if (p.note) o.note = p.note;
      if (p.pic) o.pic = p.pic;
      if (p.c) o.c = p.c;
      o.u = p.u;
      if (p.cad) o.cad = p.cad;
      if (p.ks) o.ks = p.ks;
      if (p.snz) o.snz = p.snz;
      if (p.ku) o.ku = p.ku;
      if (p.ev.length) o.ev = p.ev.map(function (e) { var x = { id: e.id, k: e.k, d: e.d, u: e.u }; if (e.n) x.n = e.n; return x; });
      if (Object.keys(p.xg).length) o.xg = sortObj(p.xg);
      return o;
    }
    function serialize(st) {
      var ps = st.people.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      return { v: 1, people: ps.map(serPerson), gone: sortObj(st.gone) };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }

    // ---- merge: newest edit wins per part / per timeline entry; ties go to `remote` ----
    function clonePerson(p) {
      var c = {}, k;
      for (k in p) if (own(p, k)) c[k] = p[k];
      c.tags = p.tags.slice();
      ['ph', 'em', 'ad', 'ln', 'dt', 'gifts'].forEach(function (f) { c[f] = p[f].map(function (e) { return e.slice(); }); });
      c.ev = p.ev.map(function (e) { return { id: e.id, k: e.k, d: e.d, n: e.n, u: e.u }; });
      c.xg = {};
      for (k in p.xg) if (own(p.xg, k)) c.xg[k] = p.xg[k];
      return c;
    }
    function mergePerson(a, b) {
      var h = clonePerson(a.u > b.u ? a : b), k;
      var kp = a.ku > b.ku ? a : b;
      h.cad = kp.cad; h.ks = kp.ks; h.snz = kp.snz; h.ku = kp.ku;
      h.c = a.c && b.c ? Math.min(a.c, b.c) : a.c || b.c;
      h.xg = {};
      [a.xg, b.xg].forEach(function (g) { for (var x in g) if (own(g, x) && !(h.xg[x] >= g[x])) h.xg[x] = g[x]; });
      var evs = {};
      [a.ev, b.ev].forEach(function (list) {
        list.forEach(function (e) { if (!own(evs, e.id) || e.u >= evs[e.id].u) evs[e.id] = e; });
      });
      h.ev = [];
      for (k in evs) {
        if (!own(evs, k)) continue;
        if (own(h.xg, k) && h.xg[k] >= evs[k].u) continue;
        var e = evs[k];
        h.ev.push({ id: e.id, k: e.k, d: e.d, n: e.n, u: e.u });
      }
      h.ev.sort(byEvent);
      if (h.ev.length > MAX_EVENTS) h.ev.length = MAX_EVENTS;
      return h;
    }
    function merge(local, remote) {
      var out = emptyState();
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      var L = {}, R = {}, ids = [];
      local.people.forEach(function (p) { L[p.id] = p; ids.push(p.id); });
      remote.people.forEach(function (p) { R[p.id] = p; if (!own(L, p.id)) ids.push(p.id); });
      for (var i = 0; i < ids.length; i++) {
        var k = ids[i], a = own(L, k) ? L[k] : null, b = own(R, k) ? R[k] : null;
        var p = a && b ? mergePerson(a, b) : clonePerson(a || b);
        if (own(out.gone, k) && out.gone[k] >= lastEdit(p)) continue;
        out.people.push(p);
      }
      out.people.sort(byName);
      if (out.people.length > MAX_PEOPLE) out.people.length = MAX_PEOPLE;
      return out;
    }

    // ---- edits (mutate; stamp edit times in seconds) ------------------------------------
    function findPerson(st, id) { for (var i = 0; i < st.people.length; i++) if (st.people[i].id === id) return st.people[i]; return null; }
    function applyFields(p, f) {
      if (f.name != null) p.name = cleanText(f.name, NAME_MAX) || p.name || 'Unnamed';
      if (f.how != null) p.how = cleanText(f.how, HOW_MAX);
      if (f.tags != null) p.tags = normTags(f.tags);
      if (f.ph != null) p.ph = normFields(f.ph, 'ph');
      if (f.em != null) p.em = normFields(f.em, 'em');
      if (f.ad != null) p.ad = normFields(f.ad, 'ad');
      if (f.ln != null) p.ln = normFields(f.ln, 'ln');
      if (f.bd != null) p.bd = isDateVal(f.bd) ? f.bd : parseDate(f.bd);
      if (f.dt != null) p.dt = normDates(f.dt);
      if (f.gifts != null) p.gifts = normGifts(f.gifts);
      if (f.note != null) p.note = cleanNote(f.note);
      if (f.pic != null) p.pic = validPic(f.pic);
    }
    function makePerson(f, id, nowS, today) {
      var p = { id: id, name: 'Unnamed', how: '', tags: [], ph: [], em: [], ad: [], ln: [], bd: '', dt: [], gifts: [], note: '', pic: '',
        c: nowS, u: nowS, cad: '', ks: '', snz: '', ku: 0, ev: [], xg: {} };
      applyFields(p, f || {});
      if (f && f.cad && own(CAD, f.cad)) { p.cad = f.cad; p.ks = today; p.ku = nowS; }
      return p;
    }
    function updatePerson(p, f, nowS) { applyFields(p, f); p.u = nowS; }
    function addPerson(st, p) {
      st.people.push(p);
      st.people.sort(byName);
      delete st.gone[p.id];
    }
    function removePerson(st, id, nowS) {
      st.people = st.people.filter(function (p) { return p.id !== id; });
      st.gone[id] = nowS;
    }
    function setCadence(p, cad, today, nowS) {
      cad = own(CAD, cad) ? cad : '';
      if (cad === p.cad) return false;
      p.cad = cad; p.ks = cad ? today : ''; p.snz = ''; p.ku = nowS;
      return true;
    }
    function snooze(p, until, nowS) { p.snz = isKey(until) ? until : ''; p.ku = nowS; }
    function addEvent(p, f, id, nowS) {
      var e = normEvent({ id: id, k: f.k, d: f.d, n: f.n, u: nowS });
      if (!e) return null;
      p.ev.push(e);
      p.ev.sort(byEvent);
      if (p.ev.length > MAX_EVENTS) p.ev.length = MAX_EVENTS;
      if (KINDS[e.k].counts && p.snz) { p.snz = ''; p.ku = nowS; }
      delete p.xg[e.id];
      return e;
    }
    function removeEvent(p, id, nowS) {
      var n = p.ev.length;
      p.ev = p.ev.filter(function (e) { return e.id !== id; });
      if (p.ev.length === n) return false;
      p.xg[id] = nowS;
      return true;
    }
    function addGift(p, text, nowS) {
      var t = cleanText(text, GIFT_MAX);
      if (!t || p.gifts.length >= MAX_GIFTS) return false;
      p.gifts.push([t, 0]); p.u = nowS;
      return true;
    }
    function toggleGift(p, i, nowS) { if (!p.gifts[i]) return false; p.gifts[i][1] = p.gifts[i][1] ? 0 : 1; p.u = nowS; return true; }
    function removeGift(p, i, nowS) { if (!p.gifts[i]) return false; p.gifts.splice(i, 1); p.u = nowS; return true; }

    // ---- keep in touch ---------------------------------------------------------------------
    function addInterval(k, cad) {
      var c = CAD[cad];
      return c.days ? addDays(k, c.days) : addMonths(k, c.months);
    }
    // The newest talk / meeting / message on or before today ('' if none).
    function lastContact(p, today) {
      for (var i = 0; i < p.ev.length; i++) {
        var e = p.ev[i];
        if (KINDS[e.k].counts && e.d <= today) return e.d;
      }
      return '';
    }
    // { on, last, due, eff, over, snoozed, state } — over > 0: days overdue, 0: due
    // today, < 0: due in -over days. eff is the due day after any snooze.
    function dueInfo(p, today) {
      var last = lastContact(p, today);
      if (!p.cad) return { on: false, last: last, due: '', eff: '', over: 0, snoozed: '', state: 'off' };
      var due = last ? addInterval(last, p.cad) : (p.ks && p.ks <= today ? p.ks : today);
      var eff = p.snz && p.snz > due ? p.snz : due;
      var over = diffDays(today, eff);
      return { on: true, last: last, due: due, eff: eff, over: over, snoozed: p.snz > today ? p.snz : '', far: over < -180,
        state: over >= 0 ? 'due' : over >= -7 ? 'soon' : 'ok' };
    }
    // Due people, most overdue first (then by name).
    function dueList(people, today) {
      var out = [];
      people.forEach(function (p) { var i = dueInfo(p, today); if (i.on && i.over >= 0) out.push({ p: p, info: i }); });
      out.sort(function (a, b) { return b.info.over - a.info.over || byName(a.p, b.p); });
      return out;
    }
    function nextDue(people, today) {
      var best = null;
      people.forEach(function (p) {
        var i = dueInfo(p, today);
        if (i.on && i.over < 0 && (!best || i.eff < best.info.eff || (i.eff === best.info.eff && byName(p, best.p) < 0))) best = { p: p, info: i };
      });
      return best;
    }
    function dueWords(info) {
      if (!info.on) return '';
      if (info.over > 0) return (info.over < 14 ? plural(info.over, 'day') : info.over < 60 ? plural(Math.floor(info.over / 7), 'week') : plural(Math.floor(info.over / 30.44), 'month')) + ' overdue';
      if (info.over === 0) return 'due today';
      if (info.snoozed) return 'snoozed until ' + fmtDay(info.snoozed);
      return 'due ' + (info.over === -1 ? 'tomorrow' : info.over > -14 ? 'in ' + plural(-info.over, 'day') : fmtKey(info.eff, info.far));
    }

    // ---- dates ahead -------------------------------------------------------------------------
    // The next time a date comes round on or after today: { key, days, years }.
    // years: the age / anniversary reached that day (null when the year is unknown).
    // A full date still in the future is that day itself.
    function nextOcc(v, today) {
      var p = dateParts(v), t = dateParts(today);
      if (!p || !t) return null;
      if (p.y && v > today) return { key: v, days: diffDays(v, today), years: 0 };
      var occ = function (y) { return mkKey(y, p.m, Math.min(p.d, monthLen(y, p.m))); };
      var k = occ(t.y);
      if (k < today) k = occ(t.y + 1);
      return { key: k, days: diffDays(k, today), years: p.y ? +k.slice(0, 4) - p.y : null };
    }
    function upcoming(people, today, win) {
      win = win == null ? UPCOMING_DAYS : win;
      var out = [];
      people.forEach(function (p) {
        var add = function (v, label, kind) {
          var o = nextOcc(v, today);
          if (o && o.days <= win) out.push({ p: p, kind: kind, label: label, key: o.key, days: o.days, years: o.years, val: v });
        };
        if (p.bd) add(p.bd, 'Birthday', 'bd');
        p.dt.forEach(function (d) { add(d[1], d[0], 'dt'); });
      });
      out.sort(function (a, b) { return a.days - b.days || byName(a.p, b.p) || (a.kind < b.kind ? -1 : 1); });
      return out;
    }
    function occWords(o) {
      var lead = '';
      if (o.kind === 'bd') lead = o.years ? 'turns ' + o.years : o.years === 0 ? 'born' : 'birthday';
      else lead = o.label.toLowerCase() + (o.years ? ' · ' + plural(o.years, 'year') : '');
      return lead;
    }
    function whenWords(days) { return days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'; }

    // ---- look ------------------------------------------------------------------------------
    function chars(s) { return Array.from ? Array.from(s) : s.split(''); }
    function initials(name) {
      var words = String(name || '').replace(/[()"“”'‘’.,]/g, ' ').trim().split(/\s+/).filter(function (w) { return /[^\-–—_&+\/|:;!?*#@~]/.test(w); });
      if (!words.length) return '?';
      var first = chars(words[0])[0] || '', last = words.length > 1 ? chars(words[words.length - 1])[0] || '' : '';
      return (first + last).toUpperCase();
    }
    function colorFor(p) { return PALETTE[hash(p.id) % PALETTE.length]; }
    function tagColor(t) { return PALETTE[hash('#' + t) % PALETTE.length]; }

    // ---- search / filter / sort -------------------------------------------------------------
    // Every word must match somewhere; '#word' must match a tag. Ranked: name start,
    // name word start, name, tag, how you know them, then the rest.
    function search(people, q, opts) {
      opts = opts || {};
      var toks = fold(q).split(/\s+/).filter(Boolean), out = [];
      if (opts.tag) people = people.filter(function (p) { return p.tags.indexOf(opts.tag) !== -1; });
      if (!toks.length) return people.slice();
      people.forEach(function (p) {
        var name = fold(p.name), how = fold(p.how), tags = p.tags, score = 0, ok = true;
        var rest = null;
        for (var i = 0; i < toks.length && ok; i++) {
          var t = toks[i], s = 0;
          if (t.charAt(0) === '#') {
            var tt = t.slice(1);
            s = tags.some(function (g) { return g.indexOf(tt) === 0; }) ? 30 : 0;
            if (!tt) s = tags.length ? 1 : 0;
          } else {
            if (name.indexOf(t) === 0) s = 100;
            else if ((' ' + name).indexOf(' ' + t) !== -1 || (name.indexOf('-' + t) !== -1)) s = 60;
            else if (name.indexOf(t) !== -1) s = 40;
            else if (tags.some(function (g) { return g.indexOf(t) === 0; })) s = 30;
            else if (how.indexOf(t) !== -1) s = 20;
            else {
              if (rest === null) {
                var bits = [];
                ['em', 'ad', 'ln'].forEach(function (k) { p[k].forEach(function (e) { bits.push(e[1]); }); });
                p.gifts.forEach(function (g) { bits.push(g[0]); });
                p.dt.forEach(function (d) { bits.push(d[0]); });
                bits.push(p.note);
                if (opts.priv && opts.priv[p.id]) bits.push(opts.priv[p.id]);
                p.ev.forEach(function (e) { if (e.n) bits.push(e.n); });
                rest = fold(bits.join('\n'));
              }
              var dg = digits(t);
              if (rest.indexOf(t) !== -1) s = 10;
              else if (dg.length >= 3 && dg.length === t.replace(/[\s()+\-.]/g, '').length && p.ph.some(function (e) { return digits(e[1]).indexOf(dg) !== -1; })) s = 15;
            }
          }
          if (!s) ok = false; else score += s;
        }
        if (ok) out.push({ p: p, s: score });
      });
      out.sort(function (a, b) { return b.s - a.s || byName(a.p, b.p); });
      return out.map(function (x) { return x.p; });
    }
    // by: 'name' | 'last' (longest since a talk first; never first) | 'due' (most overdue first; no cadence last).
    function sortPeople(list, by, today) {
      var a = list.slice();
      if (by === 'last') {
        var L = {};
        a.forEach(function (p) { L[p.id] = lastContact(p, today); });
        a.sort(function (x, y) { var lx = L[x.id], ly = L[y.id]; return lx < ly ? -1 : lx > ly ? 1 : byName(x, y); });
      } else if (by === 'due') {
        var D = {};
        a.forEach(function (p) { var i = dueInfo(p, today); D[p.id] = i.on ? i.over : -1e9; });
        a.sort(function (x, y) { return D[y.id] - D[x.id] || byName(x, y); });
      } else a.sort(byName);
      return a;
    }
    function allTags(people) {
      var n = {};
      people.forEach(function (p) { p.tags.forEach(function (t) { n[t] = (n[t] || 0) + 1; }); });
      return Object.keys(n).map(function (t) { return { tag: t, n: n[t] }; })
        .sort(function (a, b) { return b.n - a.n || (a.tag < b.tag ? -1 : 1); });
    }

    // ---- links -------------------------------------------------------------------------------
    function hrefFor(kind, v) {
      v = String(v || '').trim();
      if (kind === 'ph') { var d = v.replace(/[^\d+*#,;]/g, ''); return d.replace(/[^\d]/g, '').length >= 2 ? 'tel:' + d : ''; }
      if (kind === 'em') return /^[^\s@<>"]+@[^\s@<>"]+$/.test(v) ? 'mailto:' + v : '';
      if (kind === 'ad') return v ? 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(v) : '';
      if (kind === 'ln') {
        if (/^https?:\/\/[^\s<>"]+$/i.test(v)) return v;
        if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:[/?#][^\s<>"]*)?$/i.test(v)) return 'https://' + v;
        return '';
      }
      return '';
    }
    function linkText(v) { return String(v).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''); }

    // ---- vCard --------------------------------------------------------------------------------
    // Bytes from quoted-printable, then text in the given charset (UTF-8 by default).
    function qpBytes(s) {
      var out = [];
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c === '=' && /^[0-9A-Fa-f]{2}$/.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
        else if (c === '=' && i === s.length - 1) { /* stray soft break */ }
        else {
          var code = s.charCodeAt(i);
          if (code < 128) out.push(code);
          else { var enc = unescape(encodeURIComponent(c)); for (var j = 0; j < enc.length; j++) out.push(enc.charCodeAt(j)); }
        }
      }
      return out;
    }
    function utf8(bytes) {
      var s = '';
      for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      try { return decodeURIComponent(escape(s)); } catch (e) { return s; }   // not UTF-8: read as Latin-1
    }
    function decodeBytes(bytes, charset) {
      charset = String(charset || 'utf-8').toLowerCase();
      if (charset !== 'utf-8' && charset !== 'utf8' && typeof TextDecoder !== 'undefined') {
        try { return new TextDecoder(charset).decode(new Uint8Array(bytes)); } catch (e) {}
      }
      return utf8(bytes);
    }
    function qpDecode(s, charset) { return decodeBytes(qpBytes(s), charset); }

    // Logical lines: RFC folding (newline + space / tab) and 2.1 quoted-printable soft breaks.
    function unfold(text) {
      var lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'), out = [], qp = false;
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        if (qp && out.length) {
          out[out.length - 1] = out[out.length - 1].slice(0, -1) + ln.replace(/^[ \t]/, '');
        } else if ((ln.charAt(0) === ' ' || ln.charAt(0) === '\t') && out.length) {
          out[out.length - 1] += ln.slice(1);
        } else out.push(ln);
        var cur = out[out.length - 1] || '', colon = splitAt(cur, ':');
        qp = colon > 0 && /QUOTED-PRINTABLE/i.test(cur.slice(0, colon)) && /=$/.test(cur);
      }
      return out.filter(function (l) { return /\S/.test(l); });
    }
    // Index of the first `ch` outside double quotes (-1 if none).
    function splitAt(s, ch) {
      var q = false;
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c === '"') q = !q;
        else if (c === ch && !q) return i;
      }
      return -1;
    }
    function splitQuoted(s, ch) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c === '"') { q = !q; continue; }
        if (c === ch && !q) { out.push(cur); cur = ''; } else cur += c;
      }
      out.push(cur);
      return out;
    }
    // Split a value on an unescaped separator (keeping escapes for unesc).
    function splitEsc(s, ch) {
      var out = [], cur = '';
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c === '\\' && i + 1 < s.length) { cur += c + s.charAt(i + 1); i++; }
        else if (c === ch) { out.push(cur); cur = ''; }
        else cur += c;
      }
      out.push(cur);
      return out;
    }
    function unesc(s) {
      return s.replace(/\\([\\;,:nN])/g, function (m, c) { return c === 'n' || c === 'N' ? '\n' : c; });
    }
    function parseLine(line) {
      var at = splitAt(line, ':');
      if (at < 0) return null;
      var head = splitQuoted(line.slice(0, at), ';'), value = line.slice(at + 1);
      var name = head[0].trim(), group = '', dot = name.lastIndexOf('.');
      if (dot !== -1) { group = name.slice(0, dot).toLowerCase(); name = name.slice(dot + 1); }
      var params = { types: [] };
      for (var i = 1; i < head.length; i++) {
        var p = head[i].trim(), eq = p.indexOf('='), k, v;
        if (!p) continue;
        if (eq === -1) { k = /^(QUOTED-PRINTABLE|BASE64|B|8BIT|7BIT)$/i.test(p) ? 'ENCODING' : 'TYPE'; v = p; }
        else { k = p.slice(0, eq).trim().toUpperCase(); v = p.slice(eq + 1).trim(); }
        if (k === 'TYPE') v.split(',').forEach(function (t) { t = t.trim().toLowerCase(); if (t) params.types.push(t); });
        else params[k] = v;
      }
      return { group: group, name: name.toUpperCase(), params: params, value: value };
    }
    // The decoded components of a structured value: [[component values]].
    function components(prop) {
      var qp = /^quoted-printable$/i.test(prop.params.ENCODING || ''), cs = prop.params.CHARSET;
      return splitEsc(prop.value, ';').map(function (part) {
        return splitEsc(part, ',').map(function (x) { return unesc(qp ? qpDecode(x, cs) : x).replace(/\r\n?/g, '\n'); });
      });
    }
    function textValue(prop) {
      var qp = /^quoted-printable$/i.test(prop.params.ENCODING || '');
      return unesc(qp ? qpDecode(prop.value, prop.params.CHARSET) : prop.value).replace(/\r\n?/g, '\n');
    }
    var TYPE_LABEL = { cell: 'mobile', mobile: 'mobile', iphone: 'mobile', home: 'home', work: 'work', fax: 'fax', main: 'main',
      pager: 'pager', other: 'other', school: 'school' };
    function labelOf(prop, labels) {
      if (prop.group && labels[prop.group]) return labels[prop.group];
      var types = prop.params.types, fax = types.indexOf('fax') !== -1;
      for (var i = 0; i < types.length; i++) {
        var t = types[i];
        if (fax && t !== 'fax') continue;
        if (own(TYPE_LABEL, t)) return TYPE_LABEL[t];
      }
      for (i = 0; i < types.length; i++) {
        if (!/^(pref|voice|internet|x400|text|msg|video|bbs|modem|car|isdn|pcs|intl|dom|postal|parcel|x-.*)$/.test(types[i])) return cleanText(types[i], LABEL_MAX);
      }
      return '';
    }
    function cleanAbLabel(s) {
      var m = /^_\$!<(.*)>!\$_$/.exec(s);
      return cleanText(m ? m[1] : s, LABEL_MAX);
    }
    function formatAdr(c) {
      var get = function (i) { return (c[i] || []).join(', ').replace(/\n+/g, ', ').trim(); };
      var street = get(2), ext = get(1), city = get(3), region = get(4), code = get(5), country = get(6), box = get(0);
      var line2 = [region, code].filter(Boolean).join(' ');
      return [box, street, ext, city, line2, country].filter(Boolean).join(', ');
    }
    // Parse every card in a .vcf text → [{ name, how, tags, ph, em, ad, ln, bd, dt, note, photo }].
    function parseVCards(text) {
      var lines = unfold(text), cards = [], cur = null;
      var finish = function () {
        if (!cur) return;
        var c = cur;
        cur = null;
        var labels = c.labels, items = c.items;
        var name = c.fn || c.n || '';
        var card = { name: '', how: '', tags: [], ph: [], em: [], ad: [], ln: [], bd: c.bd || '', dt: [], note: c.note || '', photo: c.photo || '' };
        items.forEach(function (it) {
          var lab = it.group && labels[it.group] ? labels[it.group] : it.label;
          if (it.k === 'dt') card.dt.push([lab ? lab.charAt(0).toUpperCase() + lab.slice(1) : 'Date', it.v]);
          else card[it.k].push([lab || '', it.v]);
        });
        if (!name) name = c.org || (card.em[0] && card.em[0][1]) || (card.ph[0] && card.ph[0][1]) || '';
        card.name = cleanText(name, NAME_MAX);
        card.how = c.how != null ? c.how : [c.title, c.org && name !== c.org ? c.org : ''].filter(Boolean).join(' · ');
        card.how = cleanText(card.how, HOW_MAX);
        card.tags = normTags(c.cats);
        card.ph = normFields(card.ph, 'ph'); card.em = normFields(card.em, 'em'); card.ad = normFields(card.ad, 'ad'); card.ln = normFields(card.ln, 'ln');
        card.dt = normDates(card.dt);
        card.note = cleanNote(card.note);
        if (card.name) cards.push(card);
      };
      for (var i = 0; i < lines.length; i++) {
        var pr = parseLine(lines[i]);
        if (!pr) continue;
        var nm = pr.name, val;
        if (nm === 'BEGIN' && /^vcard$/i.test(pr.value.trim())) { finish(); cur = { labels: {}, items: [], cats: [] }; continue; }
        if (nm === 'END' && /^vcard$/i.test(pr.value.trim())) { finish(); continue; }
        if (!cur) continue;
        switch (nm) {
          case 'FN': cur.fn = cleanText(textValue(pr), NAME_MAX); break;
          case 'N':
            var nc = components(pr), part = function (k) { return (nc[k] || []).join(' ').trim(); };
            cur.n = [part(3), part(1), part(2), part(0), part(4)].filter(Boolean).join(' ');
            break;
          case 'TEL':
            val = textValue(pr).replace(/^tel:/i, '').trim();
            if (val) cur.items.push({ k: 'ph', v: val, label: labelOf(pr, {}), group: pr.group });
            break;
          case 'EMAIL':
            val = textValue(pr).replace(/^mailto:/i, '').trim();
            if (val) cur.items.push({ k: 'em', v: val, label: labelOf(pr, {}).replace(/^(internet)$/, ''), group: pr.group });
            break;
          case 'ADR':
            val = formatAdr(components(pr));
            if (val) cur.items.push({ k: 'ad', v: val, label: labelOf(pr, {}), group: pr.group });
            break;
          case 'URL':
          case 'X-SOCIALPROFILE':
            val = textValue(pr).trim();
            if (val) cur.items.push({ k: 'ln', v: val, label: nm === 'URL' ? labelOf(pr, {}) : (pr.params.types[0] || 'social'), group: pr.group });
            break;
          case 'BDAY':
            if (!/^text$/i.test(pr.params.VALUE || '')) {
              val = textValue(pr).trim();
              if (pr.params['X-APPLE-OMIT-YEAR'] && val.indexOf(pr.params['X-APPLE-OMIT-YEAR']) === 0) val = '--' + val.slice(4).replace(/^-/, '');
              cur.bd = parseDate(val);
            }
            break;
          case 'ANNIVERSARY':
          case 'X-ANNIVERSARY':
            val = parseDate(textValue(pr));
            if (val) cur.items.push({ k: 'dt', v: val, label: 'anniversary', group: '' });
            break;
          case 'X-ABDATE':
            val = textValue(pr).trim();
            if (pr.params['X-APPLE-OMIT-YEAR'] && val.indexOf(pr.params['X-APPLE-OMIT-YEAR']) === 0) val = '--' + val.slice(4).replace(/^-/, '');
            val = parseDate(val);
            if (val) cur.items.push({ k: 'dt', v: val, label: 'date', group: pr.group });
            break;
          case 'X-ABLABEL': if (pr.group) cur.labels[pr.group] = cleanAbLabel(textValue(pr)); break;
          case 'NOTE': cur.note = (cur.note ? cur.note + '\n\n' : '') + textValue(pr); break;
          case 'ORG': cur.org = cleanText((components(pr)[0] || []).join(', '), 60); break;
          case 'TITLE': cur.title = cleanText(textValue(pr), 60); break;
          case 'CATEGORIES': components(pr).forEach(function (c) { cur.cats = cur.cats.concat(c); }); break;
          case 'X-CADE-HOW': cur.how = textValue(pr); break;
          case 'PHOTO':
            val = pr.value.trim();
            if (/^data:image\//i.test(val)) cur.photo = val.replace(/\s+/g, '');
            else if (/^(b|base64)$/i.test(pr.params.ENCODING || '')) {
              var ty = (pr.params.types[0] || 'jpeg').replace(/^image\//, '');
              cur.photo = 'data:image/' + (ty === 'jpg' ? 'jpeg' : ty) + ';base64,' + val.replace(/\s+/g, '');
            }
            break;
        }
      }
      finish();
      return cards;
    }

    function vEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
    // Fold at 75 octets without splitting a UTF-8 sequence or a surrogate pair.
    function foldLine(line) {
      var out = [], cur = '', n = 0, limit = 75;
      var cs = chars(line);
      for (var i = 0; i < cs.length; i++) {
        var c = cs[i], b = unescape(encodeURIComponent(c)).length;
        if (n + b > limit) { out.push(cur); cur = ''; n = 1; limit = 75; }
        cur += c; n += b;
      }
      out.push(cur);
      return out.join('\r\n ');
    }
    var EXPORT_TYPE = { ph: { mobile: 'CELL', home: 'HOME', work: 'WORK', fax: 'FAX', pager: 'PAGER', main: 'MAIN' },
      em: { home: 'HOME', work: 'WORK' }, ad: { home: 'HOME', work: 'WORK' }, ln: { home: 'HOME', work: 'WORK' } };
    var EXPORT_PROP = { ph: 'TEL', em: 'EMAIL', ad: 'ADR', ln: 'URL' };
    // vCard 3.0 for a list of people. photos: optional { id: dataURL }.
    function toVCard(people, photos) {
      var out = [];
      people.forEach(function (p) {
        var L = ['BEGIN:VCARD', 'VERSION:3.0'], item = 0;
        L.push('FN:' + vEsc(p.name));
        var words = p.name.split(/\s+/), fam = words.length > 1 ? words.pop() : '';
        L.push('N:' + vEsc(fam) + ';' + vEsc(words.join(' ')) + ';;;');
        ['ph', 'em', 'ad', 'ln'].forEach(function (k) {
          p[k].forEach(function (e) {
            var lab = e[0], prop = EXPORT_PROP[k], v = k === 'ad' ? ';;' + vEsc(e[1]) + ';;;;' : k === 'ln' ? e[1] : vEsc(e[1]);
            var ty = EXPORT_TYPE[k][lab];
            if (k === 'em') ty = 'INTERNET' + (ty ? ',' + ty : '');
            if (!lab || EXPORT_TYPE[k][lab]) L.push(prop + (ty ? ';TYPE=' + ty : '') + ':' + v);
            else { item++; L.push('item' + item + '.' + prop + (ty ? ';TYPE=' + ty : '') + ':' + v, 'item' + item + '.X-ABLabel:' + vEsc(lab)); }
          });
        });
        if (p.bd) L.push('BDAY:' + p.bd);
        p.dt.forEach(function (d) { item++; L.push('item' + item + '.X-ABDATE:' + d[1], 'item' + item + '.X-ABLabel:' + vEsc(d[0])); });
        if (p.tags.length) L.push('CATEGORIES:' + p.tags.map(vEsc).join(','));
        if (p.how) L.push('X-CADE-HOW:' + vEsc(p.how));
        if (p.note) L.push('NOTE:' + vEsc(p.note));
        var ph = photos && photos[p.id] || p.pic, m = ph && /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(ph);
        if (m) L.push('PHOTO;ENCODING=b;TYPE=' + m[1].toUpperCase() + ':' + m[2]);
        L.push('END:VCARD');
        out.push(L.map(foldLine).join('\r\n'));
      });
      return out.length ? out.join('\r\n') + '\r\n' : '';
    }

    // ---- import ------------------------------------------------------------------------------
    // An existing person a card describes: the same name, or a shared email / phone
    // number (the last 9 digits). An index makes a big import linear.
    function nameKey(s) { return fold(s).replace(/\s+/g, ' ').trim(); }
    function makeIndex(people) {
      var ix = { name: {}, em: {}, ph: {} };
      people.forEach(function (p) { indexPerson(ix, p); });
      return ix;
    }
    function indexPerson(ix, p) {
      var k = nameKey(p.name);
      if (!own(ix.name, k)) ix.name[k] = p;
      p.em.forEach(function (e) { var x = fold(e[1]); if (!own(ix.em, x)) ix.em[x] = p; });
      p.ph.forEach(function (e) { var d = digits(e[1]); if (d.length >= 7 && !own(ix.ph, d.slice(-9))) ix.ph[d.slice(-9)] = p; });
    }
    function matchPerson(people, card, ix) {
      ix = ix || makeIndex(people);
      var k = nameKey(card.name), i;
      if (own(ix.name, k)) return ix.name[k];
      for (i = 0; i < card.em.length; i++) { var x = fold(card.em[i][1]); if (own(ix.em, x)) return ix.em[x]; }
      for (i = 0; i < card.ph.length; i++) { var d = digits(card.ph[i][1]); if (d.length >= 7 && own(ix.ph, d.slice(-9))) return ix.ph[d.slice(-9)]; }
      return null;
    }
    // Fold a card into an existing person: missing details are added, nothing is removed.
    function absorb(p, card) {
      var changed = false;
      ['ph', 'em', 'ad', 'ln'].forEach(function (k) {
        var next = normFields(p[k].concat(card[k] || []), k);
        if (next.length !== p[k].length) { p[k] = next; changed = true; }
      });
      if (!p.bd && card.bd) { p.bd = card.bd; changed = true; }
      if (!p.how && card.how) { p.how = card.how; changed = true; }
      var tags = normTags(p.tags.concat(card.tags || []));
      if (tags.length !== p.tags.length) { p.tags = tags; changed = true; }
      (card.dt || []).forEach(function (d) {
        if (!p.dt.some(function (x) { return x[1] === d[1]; }) && p.dt.length < MAX_DATES) { p.dt.push([d[0], d[1]]); changed = true; }
      });
      if (card.note && p.note.indexOf(card.note) === -1) { p.note = cleanNote(p.note ? p.note + '\n\n' + card.note : card.note); changed = true; }
      return changed;
    }
    // → { added: [ids], updated: [ids], same: n }
    function importCards(st, cards, nowS, today, mkId) {
      var res = { added: [], updated: [], same: 0 }, ix = makeIndex(st.people), seen = {};
      cards.forEach(function (card) {
        if (!card || !card.name) return;
        var p = matchPerson(st.people, card, ix);
        if (p) {
          if (absorb(p, card)) { p.u = nowS; indexPerson(ix, p); if (!own(seen, p.id)) { seen[p.id] = 1; res.updated.push(p.id); } }
          else res.same++;
          return;
        }
        if (st.people.length >= MAX_PEOPLE) return;
        p = makePerson({ name: card.name, how: card.how, tags: card.tags, ph: card.ph, em: card.em, ad: card.ad, ln: card.ln, bd: card.bd, dt: card.dt, note: card.note }, mkId(), nowS, today);
        st.people.push(p);
        delete st.gone[p.id];
        indexPerson(ix, p);
        seen[p.id] = 1;
        res.added.push(p.id);
      });
      st.people.sort(byName);
      return res;
    }
    // A JSON backup: everything synced plus this device's private notes.
    function toJSON(st, priv, nowIso) {
      var s = serialize(st), pv = {};
      st.people.forEach(function (p) { if (priv && priv[p.id]) pv[p.id] = priv[p.id]; });
      return { app: 'cade-people', v: 1, exported: nowIso || '', people: s.people, gone: s.gone, private: pv };
    }
    // Restore a backup into st: same ids merge (newest edit wins), new ids are added —
    // also people deleted here since, so a backup can bring them back.
    function importJSON(st, obj, nowS) {
      if (!isObj(obj) || !Array.isArray(obj.people)) return null;
      var inc = normalize({ people: obj.people }, nowS), res = { added: [], updated: [], same: 0, priv: {} };
      inc.people.forEach(function (q) {
        var p = findPerson(st, q.id);
        if (p) {
          var m = mergePerson(p, q);
          if (JSON.stringify(serPerson(m)) !== JSON.stringify(serPerson(p))) {
            st.people[st.people.indexOf(p)] = m;
            res.updated.push(q.id);
          } else res.same++;
        } else if (st.people.length < MAX_PEOPLE) {
          if (own(st.gone, q.id)) { q.u = Math.max(q.u, nowS); delete st.gone[q.id]; }
          addPerson(st, q);
          res.added.push(q.id);
        }
      });
      st.people.sort(byName);
      if (isObj(obj.private)) {
        for (var k in obj.private) if (own(obj.private, k) && ID_RE.test(k) && findPerson(st, k)) { var t = cleanNote(obj.private[k]); if (t) res.priv[k] = t; }
      }
      return res;
    }

    // ---- text for the note ----------------------------------------------------------------------
    function cardText(p, today) {
      var L = ['**' + p.name + '**' + (p.how ? ' — ' + p.how : '')];
      if (p.tags.length) L.push('- Tags: ' + p.tags.map(function (t) { return '#' + t.replace(/\s+/g, '-'); }).join(' '));
      var lab = function (l, d) { return l ? l.charAt(0).toUpperCase() + l.slice(1) : d; };
      p.ph.forEach(function (e) { L.push('- ' + lab(e[0], 'Phone') + ': ' + e[1]); });
      p.em.forEach(function (e) { L.push('- ' + (e[0] ? lab(e[0]) + ' email' : 'Email') + ': ' + e[1]); });
      p.ad.forEach(function (e) { L.push('- ' + (e[0] ? lab(e[0]) + ' address' : 'Address') + ': ' + e[1]); });
      p.ln.forEach(function (e) { L.push('- ' + lab(e[0], 'Link') + ': ' + e[1]); });
      if (p.bd) L.push('- Birthday: ' + fmtVal(p.bd));
      p.dt.forEach(function (d) { L.push('- ' + d[0] + ': ' + fmtVal(d[1])); });
      var info = dueInfo(p, today);
      if (info.last) L.push('- Last in touch: ' + fmtKey(info.last, true));
      if (info.on) L.push('- Keep in touch: ' + CAD[p.cad].label.toLowerCase() + ' (' + dueWords(info) + ')');
      var open = p.gifts.filter(function (g) { return !g[1]; }).map(function (g) { return g[0]; });
      if (open.length) L.push('- Gift ideas: ' + open.join('; '));
      if (p.note) L.push('', p.note);
      return L.join('\n');
    }
    function digestText(st, today) {
      var due = dueList(st.people, today), up = upcoming(st.people, today), L = [];
      if (due.length) {
        L.push('**Keep in touch**');
        due.forEach(function (x) { L.push('- [ ] ' + x.p.name + ' — ' + dueWords(x.info)); });
      }
      if (up.length) {
        if (L.length) L.push('');
        L.push('**Coming up**');
        up.forEach(function (o) { L.push('- ' + fmtDay(o.key) + ' — ' + o.p.name + ': ' + occWords(o)); });
      }
      return L.join('\n');
    }
    // Where to put a block at the cursor line: on a blank line, in place (blank lines
    // kept around it); otherwise after the line with one blank line between.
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
      MAX_PEOPLE: MAX_PEOPLE, PIC_MAX: PIC_MAX, UPCOMING_DAYS: UPCOMING_DAYS, PALETTE: PALETTE, CADENCES: CADENCES, CAD: CAD,
      KINDS: KINDS, KIND_ORDER: KIND_ORDER, MON: MON, MONTHS: MONTHS, DOW: DOW,
      toMs: toMs, isKey: isKey, isMD: isMD, isDateVal: isDateVal, dateParts: dateParts, dateFrom: dateFrom, parseDate: parseDate,
      addDays: addDays, addMonths: addMonths, diffDays: diffDays, localKey: localKey, dow: dow, isLeap: isLeap,
      fmtKey: fmtKey, fmtDay: fmtDay, fmtVal: fmtVal, ago: ago, agoShort: agoShort, plural: plural, ordinal: ordinal,
      cleanText: cleanText, cleanNote: cleanNote, cleanTag: cleanTag, normTags: normTags, normFields: normFields, fold: fold, digits: digits, validPic: validPic,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge, mergePerson: mergePerson, lastEdit: lastEdit,
      findPerson: findPerson, makePerson: makePerson, updatePerson: updatePerson, addPerson: addPerson, removePerson: removePerson,
      setCadence: setCadence, snooze: snooze, addEvent: addEvent, removeEvent: removeEvent, addGift: addGift, toggleGift: toggleGift, removeGift: removeGift,
      addInterval: addInterval, lastContact: lastContact, dueInfo: dueInfo, dueList: dueList, nextDue: nextDue, dueWords: dueWords,
      nextOcc: nextOcc, upcoming: upcoming, occWords: occWords, whenWords: whenWords,
      initials: initials, colorFor: colorFor, tagColor: tagColor, search: search, sortPeople: sortPeople, allTags: allTags, byName: byName,
      hrefFor: hrefFor, linkText: linkText,
      qpDecode: qpDecode, unfold: unfold, parseVCards: parseVCards, toVCard: toVCard, foldLine: foldLine,
      matchPerson: matchPerson, makeIndex: makeIndex, importCards: importCards, toJSON: toJSON, importJSON: importJSON,
      cardText: cardText, digestText: digestText, insertPlan: insertPlan,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('people.css');

  var PANEL_ID = 'people-panel';
  var TITLE = '👥 People';
  var PRIV_KEY = 'cade-people-private';     // device-only private notes { id: text }
  var PREFS_KEY = 'cade-people-prefs';      // device-only view prefs
  var PHOTO_IDX = 'cade-people-photos';     // ids that have a device photo
  var PHOTO_PFX = 'cade-people-photo:';     // Cade.idbStore key of a device photo (256px JPEG)
  var PIC_BUDGET = 48000;                   // all synced thumbnails together (characters)
  var LIST_CAP = 120, EV_CAP = 20;
  var COMMON_TAGS = ['family', 'friends', 'work', 'neighbors', 'school'];
  var SNOOZES = [['3 days', 3], ['1 week', 7], ['2 weeks', 14], ['1 month', 'm']];
  var LABELS = {
    ph: ['mobile', 'home', 'work', 'other'], em: ['personal', 'work', 'other'],
    ad: ['home', 'work', 'other'], ln: ['web', 'social', 'work', 'other'],
  };
  var FIELD_NAMES = { ph: 'phone', em: 'email', ad: 'address', ln: 'link' };
  var SVG = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
    snooze: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>',
    msg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V16.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 4.5H7A1.5 1.5 0 0 0 5.5 6v12A1.5 1.5 0 0 0 7 19.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5z"/><path d="M13.5 4.5v5h5M9 13h6M9 16h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  };

  var blob = null, state = null, priv = {}, photos = {}, photoIdx = {}, P = null;
  var prefs = { sort: 'name' };

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.localKey(new Date()); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function newId(pfx) { return (pfx || 'p') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function find(id) { return id ? Model.findPerson(state, id) : null; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function cap1(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function getJSON(k) { try { return JSON.parse(Cade.store.get(k) || 'null'); } catch (e) { return null; } }
  function setJSON(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) {} }
  function doc() { return (P && P.el.ownerDocument) || document; }   // a popped-out panel lives in another window
  function typing() {
    var a = doc().activeElement;
    return !!(P && a && P.el.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(button|checkbox|radio|file)$/i.test(a.type))) && !a.classList.contains('pp-q'));
  }

  // ---- data: synced blob + device-only bits -------------------------------------------------
  function load() {
    blob = Cade.syncedBlob('people', { onChange: onRemote });
    state = Model.normalize(blob.get(), nowS());
    var pv = getJSON(PRIV_KEY);
    priv = {};
    if (pv && typeof pv === 'object') for (var k in pv) if (Object.prototype.hasOwnProperty.call(pv, k) && typeof pv[k] === 'string') priv[k] = pv[k];
    var ix = getJSON(PHOTO_IDX);
    photoIdx = {};
    if (Array.isArray(ix)) ix.forEach(function (id) { if (typeof id === 'string') photoIdx[id] = 1; });
    var pr = getJSON(PREFS_KEY);
    if (pr && /^(name|last|due)$/.test(pr.sort)) prefs.sort = pr.sort;
    pruneLocal();
  }
  function persist() { try { blob.set(Model.serialize(state)); } catch (e) {} }
  function savePriv() { setJSON(PRIV_KEY, priv); }
  function savePrefs() { setJSON(PREFS_KEY, prefs); }
  function savePhotoIdx() { setJSON(PHOTO_IDX, Object.keys(photoIdx)); }
  // A newer copy from another device: merge ours in (newest edit per part / per
  // timeline entry) and push back only if that added something.
  function onRemote(data) {
    var remote = Model.normalize(data, nowS());
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote);
    if (!Model.same(state, remote)) persist();
    pruneLocal();
    refreshSoon();
  }
  // Someone deleted on another device: drop this device's private note and photo for them.
  function pruneLocal() {
    var gone = state.gone, k, dp = false;
    for (k in priv) if (Object.prototype.hasOwnProperty.call(priv, k) && gone[k] && !find(k)) { delete priv[k]; dp = true; }
    if (dp) savePriv();
    Object.keys(photoIdx).forEach(function (id) { if (gone[id] && !find(id)) removePhoto(id); });
  }
  function refreshSoon() {
    if (!P) return;
    if ((P.view === 'person' || (P.view === 'edit' && P.form && P.form.id)) && !find(P.pid)) {
      P.view = 'home'; P.form = null; P.pid = null;
      toast('That person was deleted on another device');
    }
    if (isMin() || document.hidden || P.view === 'edit' || typing()) { P.dirty = true; return; }
    render();
  }

  // ---- photos (device-side; a tiny thumbnail may ride along in the synced blob) ---------------
  function loadPhotos() {
    if (!Cade.idbStore) return;
    Object.keys(photoIdx).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(photos, id)) return;
      photos[id] = null;
      Cade.idbStore.get(PHOTO_PFX + id).then(function (v) {
        if (typeof v === 'string' && /^data:image\//.test(v)) { photos[id] = v; paintAvatars(id); }
        else { delete photoIdx[id]; savePhotoIdx(); }
      }, function () {});
    });
  }
  function photoOf(p) { return photos[p.id] || p.pic || ''; }
  function paintAvatars(id) {
    if (!P) return;
    var p = find(id);
    if (!p) return;
    var els = P.el.querySelectorAll('[data-av="' + id + '"]');
    for (var i = 0; i < els.length; i++) els[i].innerHTML = avInner(p);
  }
  function readImage(src) {
    return new Promise(function (res, rej) {
      var url = typeof src === 'string' ? src : URL.createObjectURL(src), img = new Image();
      img.onload = function () { if (typeof src !== 'string') URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { if (typeof src !== 'string') URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }
  function squareJpeg(img, size, q) {
    var c = document.createElement('canvas'), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(w, h);
    c.width = c.height = size;
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', q);
  }
  function picBudgetLeft(exceptId) {
    var used = 0;
    state.people.forEach(function (p) { if (p.id !== exceptId) used += p.pic.length; });
    return PIC_BUDGET - used;
  }
  // Store a photo for a person: full size on this device, a thumbnail in sync if it fits.
  function setPhoto(id, img, quiet) {
    var p = find(id);
    if (!p || !img) return Promise.resolve(false);
    var full = squareJpeg(img, 256, 0.85), thumb = squareJpeg(img, 64, 0.72);
    if (thumb.length > Model.PIC_MAX) thumb = squareJpeg(img, 48, 0.6);
    var synced = thumb.length <= Model.PIC_MAX && thumb.length <= picBudgetLeft(id);
    photos[id] = full; photoIdx[id] = 1; savePhotoIdx();
    var put = Cade.idbStore ? Cade.idbStore.set(PHOTO_PFX + id, full) : Promise.resolve(false);
    p = find(id);
    if (p) { Model.updatePerson(p, { pic: synced ? thumb : '' }, nowS()); persist(); }
    if (!quiet && !synced) toast('Photo kept on this device only — sync space for photos is full', 'info', 3200);
    return put.then(function () { return true; }, function () { return true; });
  }
  function removePhoto(id) {
    delete photos[id]; delete photoIdx[id]; savePhotoIdx();
    try { if (Cade.idbStore) Cade.idbStore.remove(PHOTO_PFX + id); } catch (e) {}
    var p = find(id);
    if (p && p.pic) { Model.updatePerson(p, { pic: '' }, nowS()); persist(); }
  }

  // ---- rendering helpers -------------------------------------------------------------------
  function avInner(p) {
    var src = photoOf(p);
    return src ? '<img alt="" src="' + esc(src) + '" draggable="false">' : esc(Model.initials(p.name));
  }
  function av(p, cls) {
    return '<span class="pp-av pp-c-' + Model.colorFor(p) + (cls ? ' ' + cls : '') + '" data-av="' + p.id + '" aria-hidden="true">' + avInner(p) + '</span>';
  }
  function tagChip(t, act, on) {
    var inner = esc(t);
    if (act) return '<button type="button" class="pp-tag pp-c-' + Model.tagColor(t) + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(t) + '" aria-pressed="' + !!on + '">' + inner + '</button>';
    return '<span class="pp-tag pp-c-' + Model.tagColor(t) + '">' + inner + '</span>';
  }
  function seg(act, opts, cur, label) {
    return '<div class="pp-seg" role="group"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + opts.map(function (o) {
      var on = String(cur) === String(o[0]);
      return '<button type="button" data-act="' + act + '" data-v="' + esc(o[0]) + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '"' + (o[2] ? ' title="' + esc(o[2]) + '"' : '') + '>' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function cadOpts() { return [['', 'Off', 'No keep-in-touch reminder']].concat(Model.CADENCES.map(function (c) { return [c.k, c.short, c.label]; })); }
  function secHead(label, count, extra) {
    return '<div class="pp-sh"><span class="pp-ml">' + esc(label) + '</span>' + (count != null ? '<span class="pp-cnt">' + count + '</span>' : '') + '<span class="pp-sp"></span>' + (extra || '') + '</div>';
  }
  function lastWords(p, t) {
    var l = Model.lastContact(p, t);
    return l ? Model.agoShort(Model.diffDays(t, l)) : '–';
  }

  // ---- home -----------------------------------------------------------------------------------
  function renderTags() {
    if (!P) return;
    var tags = Model.allTags(state.people), box = P.tagsEl;
    if (P.tag && !tags.some(function (x) { return x.tag === P.tag; })) P.tag = '';
    if (!tags.length || P.view !== 'home') { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<button type="button" class="pp-tag all' + (P.tag ? '' : ' on') + '" data-act="tag" data-v="" aria-pressed="' + !P.tag + '">All</button>' +
      tags.map(function (x) { return tagChip(x.tag, 'tag', P.tag === x.tag); }).join('');
  }
  function personRow(p, t, opts) {
    opts = opts || {};
    var info = Model.dueInfo(p, t), meta = [], right = '';
    if (opts.due && P.logged && P.logged.pid === p.id) {
      meta.push('logged a talk today', 'next ' + esc(Model.dueWords(info)));
    } else if (opts.due) {
      meta.push('<span class="pp-warn">' + esc(Model.dueWords(info)) + '</span>', esc(Model.CAD[p.cad].label.toLowerCase()));
    } else if (opts.occ) {
      var o = opts.occ;
      meta.push((o.kind === 'bd' ? '🎂 ' : '✦ ') + esc(Model.occWords(o)));
      right = '<span class="pp-when' + (o.days === 0 ? ' now' : '') + '"><b>' + esc(o.days === 0 ? 'Today' : Model.fmtDay(o.key)) + '</b><i>' + esc(o.days === 0 ? '' : Model.whenWords(o.days)) + '</i></span>';
    } else {
      if (p.how) meta.push(esc(p.how));
      if (p.tags.length) meta.push(p.tags.map(esc).join(', '));
      if (!meta.length && (p.ph[0] || p.em[0])) meta.push(esc((p.ph[0] || p.em[0])[1]));
      var lw = lastWords(p, t);
      right = '<span class="pp-last' + (info.on && info.over > 0 ? ' late' : '') + '" title="' + esc(info.last ? 'Last in touch ' + Model.fmtKey(info.last, true) + (info.on ? ' · ' + Model.dueWords(info) : '') : 'Nothing logged yet') + '">' +
        (info.on && info.over > 0 ? '<i class="pp-dot" aria-hidden="true"></i>' : '') + esc(lw) + '</span>';
    }
    var main = '<button type="button" class="pp-rmain" data-act="open" data-id="' + p.id + '">' + av(p) +
      '<span class="pp-tx"><span class="pp-nm">' + esc(p.name) + '</span>' + (meta.length ? '<span class="pp-mt">' + meta.join('<i> · </i>') + '</span>' : '') + '</span>' + right + '</button>';
    var acts = '';
    if (opts.due) {
      var lg = P.logged && P.logged.pid === p.id;
      if (lg) {
        acts = '<span class="pp-done">' + SVG.check + 'Logged</span><button type="button" class="pp-link" data-act="undo">Undo</button>';
      } else {
        acts = '<button type="button" class="pp-btn pp-log" data-act="log" data-id="' + p.id + '" title="Log a talk today — resets the clock">' + SVG.check + '<span>Talked</span></button>' +
          '<button type="button" class="pp-ib' + (P.snzOpen === p.id ? ' on' : '') + '" data-act="snz-open" data-id="' + p.id + '" title="Snooze" aria-label="Snooze ' + esc(p.name) + '" aria-expanded="' + (P.snzOpen === p.id) + '">' + SVG.snooze + '</button>';
      }
    }
    var snz = opts.due && P.snzOpen === p.id && !(P.logged && P.logged.pid === p.id) ? snoozeHtml(p) : '';
    return '<div class="pp-row' + (opts.due ? ' due' : '') + (opts.occ && opts.occ.days === 0 ? ' now' : '') + '" data-id="' + p.id + '">' + main + (acts ? '<span class="pp-acts">' + acts + '</span>' : '') + '</div>' + snz;
  }
  function snoozeHtml(p) {
    return '<div class="pp-snz" role="group" aria-label="Snooze ' + esc(p.name) + '"><span class="pp-ml">Snooze</span>' +
      SNOOZES.map(function (s) { return '<button type="button" class="pp-chip" data-act="snz" data-id="' + p.id + '" data-v="' + s[1] + '">' + s[0] + '</button>'; }).join('') +
      (p.snz && p.snz > P.today ? '<button type="button" class="pp-chip" data-act="snz" data-id="' + p.id + '" data-v="0">Clear</button>' : '') + '</div>';
  }
  function emptyHtml() {
    return '<div class="pp-empty"><div class="pp-empty-ic" aria-hidden="true">👥</div>' +
      '<p><b>Keep the people who matter close.</b> Add someone, set how often you want to be in touch, and their birthdays show up here.</p>' +
      '<div class="pp-row-btns"><button type="button" class="pp-btn primary" data-act="qa-open">' + SVG.plus + 'Add a person</button>' +
      '<button type="button" class="pp-btn" data-act="import">Import contacts</button></div>' +
      '<p class="pp-fine">Import reads .vcf files from your phone’s or computer’s address book.</p></div>';
  }
  function homeHtml() {
    var t = P.today, ppl = state.people;
    if (!ppl.length) return emptyHtml();
    var q = P.q.trim(), h = '';
    if (q || P.tag) {
      var res = Model.search(ppl, q, { tag: P.tag, priv: priv });
      h += secHead(q ? 'Results' : '#' + P.tag, res.length);
      if (res.length) h += '<div class="pp-list">' + res.slice(0, P.showAll ? 2000 : LIST_CAP).map(function (p) { return personRow(p, t); }).join('') + '</div>';
      if (res.length > LIST_CAP && !P.showAll) h += '<button type="button" class="pp-more" data-act="show-all">Show all ' + res.length + '</button>';
      if (q && !res.some(function (p) { return Model.fold(p.name) === Model.fold(q); })) {
        h += '<button type="button" class="pp-addq" data-act="add-q">' + SVG.plus + '<span>Add “' + esc(Model.cleanText(q, 80)) + '”</span></button>';
      } else if (!res.length) h += '<div class="pp-none">Nobody here yet.</div>';
      return h;
    }
    // Due
    var due = Model.dueList(ppl, t), anyCad = ppl.some(function (p) { return p.cad; });
    if (P.logged) {
      var lp = find(P.logged.pid);
      if (lp && !due.some(function (x) { return x.p.id === lp.id; })) due.unshift({ p: lp, info: Model.dueInfo(lp, t) });
    }
    if (anyCad) {
      h += secHead('Due', due.length || null);
      if (due.length) h += '<div class="pp-list">' + due.map(function (x) { return personRow(x.p, t, { due: true }); }).join('') + '</div>';
      else {
        var nx = Model.nextDue(ppl, t);
        h += '<div class="pp-calm">' + SVG.check + '<span>All caught up' + (nx ? ' · next: <button type="button" class="pp-link" data-act="open" data-id="' + nx.p.id + '">' + esc(nx.p.name) + '</button> ' + esc(Model.dueWords(nx.info).replace(/^due /, '')) : '') + '</span></div>';
      }
    }
    // Upcoming
    var up = Model.upcoming(ppl, t);
    if (up.length) {
      h += secHead('Next 30 days', null);
      h += '<div class="pp-list">' + up.map(function (o) { return personRow(o.p, t, { occ: o }); }).join('') + '</div>';
    }
    // Everyone
    var sorted = Model.sortPeople(ppl, prefs.sort, t);
    h += secHead('Everyone', ppl.length, seg('sort', [['name', 'Name'], ['last', 'Last talked', 'Longest since you were in touch first'], ['due', 'Overdue']], prefs.sort, 'Sort'));
    h += '<div class="pp-list">' + sorted.slice(0, P.showAll ? 5000 : LIST_CAP).map(function (p) { return personRow(p, t); }).join('') + '</div>';
    if (sorted.length > LIST_CAP && !P.showAll) h += '<button type="button" class="pp-more" data-act="show-all">Show all ' + sorted.length + '</button>';
    return h;
  }

  // ---- person -----------------------------------------------------------------------------------
  function fieldRows(p, k) {
    return p[k].map(function (e, i) {
      var href = Model.hrefFor(k, e[1]), lab = e[0] ? cap1(e[0]) : cap1(FIELD_NAMES[k]);
      var val = k === 'ln' ? Model.linkText(e[1]) : e[1];
      var ext = k === 'ad' || k === 'ln' ? ' target="_blank" rel="noopener noreferrer"' : '';
      var sms = k === 'ph' && href ? '<a class="pp-ib" href="sms:' + esc(href.slice(4)) + '" title="Message" aria-label="Message ' + esc(e[1]) + '">' + SVG.msg + '</a>' : '';
      return '<div class="pp-fld">' + (href ? '<a class="pp-fmain" href="' + esc(href) + '"' + ext + '>' : '<span class="pp-fmain">') +
        '<span class="pp-ml">' + esc(lab) + '</span><span class="pp-fv">' + esc(val) + '</span>' + (href ? '</a>' : '</span>') +
        sms + '<button type="button" class="pp-ib" data-act="copy" data-k="' + k + '" data-i="' + i + '" title="Copy" aria-label="Copy ' + esc(lab) + '">' + SVG.copy + '</button></div>';
    }).join('');
  }
  function dateRow(icon, label, v, t) {
    var o = Model.nextOcc(v, t), words = '';
    if (o) {
      var occ = { kind: label === 'Birthday' ? 'bd' : 'dt', label: label, years: o.years };
      var w = Model.occWords(occ);
      words = (o.years != null && w ? w + ' ' : '') + Model.whenWords(o.days);
      if (o.days > 30) words = (o.years != null && w ? w + ' on ' : 'next ') + Model.fmtDay(o.key);
    }
    return '<div class="pp-fld' + (o && o.days <= 30 ? ' soon' : '') + '"><span class="pp-fmain"><span class="pp-ml">' + icon + ' ' + esc(label) + '</span>' +
      '<span class="pp-fv">' + esc(Model.fmtVal(v)) + '<i>' + esc(words) + '</i></span></span></div>';
  }
  function eventHtml(e, t) {
    var K = Model.KINDS[e.k], d = Model.diffDays(t, e.d);
    return '<li class="pp-ev k-' + e.k + '"><span class="pp-ev-ic" aria-hidden="true">' + K.icon + '</span><span class="pp-ev-tx">' +
      '<span class="pp-ev-h"><b>' + esc(K.label) + '</b><span>' + esc(Model.fmtKey(e.d, e.d.slice(0, 4) !== t.slice(0, 4)) + ' · ' + Model.ago(d)) + '</span></span>' +
      (e.n ? '<span class="pp-ev-n">' + esc(e.n) + '</span>' : '') + '</span>' +
      '<button type="button" class="pp-ib sm" data-act="ev-del" data-e="' + e.id + '" title="Remove" aria-label="Remove this entry">' + SVG.x + '</button></li>';
  }
  function personHtml() {
    var p = find(P.pid), t = P.today;
    if (!p) return '';
    var info = Model.dueInfo(p, t), h = '';
    h += '<div class="pp-top"><button type="button" class="pp-back" data-act="home">' + SVG.back + '<span>People</span></button><span class="pp-sp"></span>' +
      '<button type="button" class="pp-ib" data-act="ins-card" title="Insert this card into the note" aria-label="Insert this card into the note">' + SVG.note + '</button>' +
      '<button type="button" class="pp-btn" data-act="edit">Edit</button></div>';
    h += '<div class="pp-hero"><button type="button" class="pp-avbtn" data-act="photo" title="' + (photoOf(p) ? 'Change photo' : 'Add a photo') + '" aria-label="' + (photoOf(p) ? 'Change photo' : 'Add a photo') + '">' + av(p, 'big') + '</button>' +
      '<div class="pp-hero-tx"><div class="pp-hero-nm">' + esc(p.name) + '</div>' + (p.how ? '<div class="pp-hero-how">' + esc(p.how) + '</div>' : '') +
      (p.tags.length ? '<div class="pp-tagrow">' + p.tags.map(function (x) { return tagChip(x, 'tag-go', false); }).join('') + '</div>' : '') +
      (photoOf(p) ? '<button type="button" class="pp-link sm" data-act="photo-rm">Remove photo</button>' : '') + '</div></div>';
    // log
    h += '<div class="pp-quick">' + Model.KIND_ORDER.filter(function (k) { return Model.KINDS[k].counts; }).map(function (k, i) {
      var K = Model.KINDS[k];
      return '<button type="button" class="pp-btn' + (i === 0 ? ' primary' : '') + '" data-act="qlog" data-v="' + k + '" title="Log: ' + K.label.toLowerCase() + ' today"><span aria-hidden="true">' + K.icon + '</span>' + esc(K.label) + '</button>';
    }).join('') + '</div>';
    // keep in touch
    var stat = '';
    if (info.on) {
      stat = '<span class="' + (info.over >= 0 ? 'pp-warn' : '') + '">' + esc(cap1(Model.dueWords(info))) + '</span>';
    } else stat = '<span>No reminder</span>';
    stat += '<i> · </i>' + (info.last ? 'last in touch ' + esc(Model.ago(Model.diffDays(t, info.last))) : 'nothing logged yet');
    h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Keep in touch</span><span class="pp-sp"></span>' +
      (info.on ? '<button type="button" class="pp-link sm' + (P.snzOpen === p.id ? ' on' : '') + '" data-act="snz-open" data-id="' + p.id + '" aria-expanded="' + (P.snzOpen === p.id) + '">' + SVG.snooze + (info.snoozed ? 'Snoozed' : 'Snooze') + '</button>' : '') + '</div>' +
      seg('cad', cadOpts(), p.cad, 'How often') + '<div class="pp-kstat">' + stat + '</div>' + (P.snzOpen === p.id && info.on ? snoozeHtml(p) : '') + '</section>';
    // contact
    if (p.ph.length || p.em.length || p.ad.length || p.ln.length) {
      h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Contact</span></div>' + fieldRows(p, 'ph') + fieldRows(p, 'em') + fieldRows(p, 'ad') + fieldRows(p, 'ln') + '</section>';
    }
    // dates
    if (p.bd || p.dt.length) {
      h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Dates</span></div>' + (p.bd ? dateRow('🎂', 'Birthday', p.bd, t) : '') +
        p.dt.map(function (d) { return dateRow('✦', d[0], d[1], t); }).join('') + '</section>';
    }
    if (!p.ph.length && !p.em.length && !p.ad.length && !p.ln.length && !p.bd && !p.dt.length) {
      h += '<button type="button" class="pp-addq" data-act="edit">' + SVG.plus + '<span>Add a phone, email, birthday…</span></button>';
    }
    // gifts
    h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Gift ideas</span>' + (p.gifts.length ? '<span class="pp-cnt">' + p.gifts.filter(function (g) { return !g[1]; }).length + '</span>' : '') + '</div>' +
      (p.gifts.length ? '<ul class="pp-gifts">' + p.gifts.map(function (g, i) {
        return '<li class="' + (g[1] ? 'given' : '') + '"><button type="button" class="pp-chk" data-act="gift-tog" data-i="' + i + '" aria-pressed="' + !!g[1] + '" title="' + (g[1] ? 'Given — tap to undo' : 'Mark as given') + '">' + (g[1] ? SVG.check : '') + '</button>' +
          '<span class="pp-gt">' + esc(g[0]) + '</span><button type="button" class="pp-ib sm" data-act="gift-del" data-i="' + i + '" aria-label="Remove gift idea" title="Remove">' + SVG.x + '</button></li>';
      }).join('') + '</ul>' : '') +
      '<div class="pp-inl"><input type="text" class="pp-in" data-k="gift" maxlength="160" placeholder="Add a gift idea…" enterkeyhint="done" aria-label="New gift idea"><button type="button" class="pp-btn" data-act="gift-add">Add</button></div></section>';
    // notes
    h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Notes</span></div>' +
      '<textarea class="pp-ta" data-k="note" rows="3" maxlength="4000" placeholder="Partner’s and kids’ names, what they’re up to, things to ask about…" aria-label="Notes">' + esc(p.note) + '</textarea>' +
      '<div class="pp-sh"><span class="pp-ml">' + SVG.lock + 'Private notes</span><span class="pp-sp"></span><span class="pp-fine">only on this device</span></div>' +
      '<textarea class="pp-ta" data-k="priv" rows="2" maxlength="4000" placeholder="Never synced or shared" aria-label="Private notes (this device only)">' + esc(priv[p.id] || '') + '</textarea></section>';
    // timeline
    var evs = p.ev, shown = P.evAll ? evs : evs.slice(0, EV_CAP);
    h += '<section class="pp-card"><div class="pp-sh"><span class="pp-ml">Timeline</span>' + (evs.length ? '<span class="pp-cnt">' + evs.length + '</span>' : '') + '</div>' +
      '<div class="pp-evf">' + seg('ev-kind', Model.KIND_ORDER.map(function (k) { return [k, Model.KINDS[k].icon + ' ' + Model.KINDS[k].label]; }), P.evKind, 'Kind') +
      '<div class="pp-inl pp-evrow"><input type="text" class="pp-in pp-evn" data-k="ev-n" maxlength="500" placeholder="' + (P.evKind === 'n' ? 'Note' : 'What did you talk about? (optional)') + '" enterkeyhint="done" aria-label="Note">' +
      '<input type="date" class="pp-in pp-date" data-k="ev-d" value="' + esc(P.evDate || t) + '" max="' + Model.addDays(t, 366) + '" aria-label="Date">' +
      '<span class="pp-sp"></span><button type="button" class="pp-btn" data-act="ev-add">Add to timeline</button></div></div>' +
      (evs.length ? '<ul class="pp-tl">' + shown.map(function (e) { return eventHtml(e, t); }).join('') + '</ul>' : '<div class="pp-none">Nothing logged yet.</div>') +
      (evs.length > shown.length ? '<button type="button" class="pp-more" data-act="ev-all">Show all ' + evs.length + '</button>' : '') + '</section>';
    // delete
    h += P.delAsk === p.id ?
      '<div class="pp-confirm" role="alert"><span class="pp-ctx">Delete <b>' + esc(p.name) + '</b> from all your devices?</span>' +
        '<span class="pp-cbtns"><button type="button" class="pp-btn" data-act="del-no">Keep</button><button type="button" class="pp-btn danger" data-act="del-yes">Delete</button></span></div>' :
      '<div class="pp-foot"><button type="button" class="pp-link danger" data-act="del">Delete person…</button></div>';
    return h;
  }

  // ---- edit form ------------------------------------------------------------------------------
  function formFrom(p) {
    var parts = function (v) { var d = v && Model.dateParts(v); return d ? { m: String(d.m), d: String(d.d), y: d.y ? String(d.y) : '' } : { m: '', d: '', y: '' }; };
    var f = { id: p ? p.id : null, name: p ? p.name : '', how: p ? p.how : '', tags: p ? p.tags.join(', ') : '', cad: p ? p.cad : '' };
    ['ph', 'em', 'ad', 'ln'].forEach(function (k) { f[k] = p ? p[k].map(function (e) { return [e[0], e[1]]; }) : []; });
    var b = parts(p && p.bd);
    f.bm = b.m; f.bd = b.d; f.by = b.y;
    f.dt = p ? p.dt.map(function (d) { var x = parts(d[1]); return { l: d[0], m: x.m, d: x.d, y: x.y }; }) : [];
    if (!p) { f.ph.push(['mobile', '']); f.em.push(['', '']); }
    return f;
  }
  function monthSel(key, cur) {
    return '<select class="pp-in pp-mon" data-f="' + key + '" aria-label="Month"><option value="">Month</option>' +
      Model.MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (String(i + 1) === String(cur) ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>';
  }
  function dateTrio(pfx, m, d, y) {
    return monthSel(pfx + 'm', m) +
      '<input type="text" inputmode="numeric" class="pp-in pp-day" data-f="' + pfx + 'd" value="' + esc(d) + '" maxlength="2" placeholder="Day" aria-label="Day">' +
      '<input type="text" inputmode="numeric" class="pp-in pp-yr" data-f="' + pfx + 'y" value="' + esc(y) + '" maxlength="4" placeholder="Year" aria-label="Year (optional)">';
  }
  function editHtml() {
    var f = P.form, h = '', isNew = !f.id;
    h += '<div class="pp-top"><button type="button" class="pp-back" data-act="f-cancel">' + SVG.back + '<span>' + (isNew ? 'People' : 'Cancel') + '</span></button>' +
      '<span class="pp-top-t">' + (isNew ? 'New person' : 'Edit') + '</span><span class="pp-sp"></span><button type="button" class="pp-btn primary" data-act="f-save">Save</button></div>';
    h += '<div class="pp-form">';
    h += '<label class="pp-lab"><span class="pp-ml">Name</span><input type="text" class="pp-in" data-f="name" value="' + esc(f.name) + '" maxlength="80" autocomplete="off" placeholder="Full name"></label>';
    h += '<label class="pp-lab"><span class="pp-ml">How you know them</span><input type="text" class="pp-in" data-f="how" value="' + esc(f.how) + '" maxlength="120" placeholder="e.g. college roommate, met at the climbing gym"></label>';
    var tagSet = Model.normTags(f.tags), sugg = Model.allTags(state.people).map(function (x) { return x.tag; });
    COMMON_TAGS.forEach(function (t) { if (sugg.indexOf(t) === -1) sugg.push(t); });
    h += '<label class="pp-lab"><span class="pp-ml">Tags</span><input type="text" class="pp-in" data-f="tags" value="' + esc(f.tags) + '" placeholder="family, friends, work…"></label>' +
      '<div class="pp-tagrow">' + sugg.slice(0, 14).map(function (t) { return tagChip(t, 'f-tag', tagSet.indexOf(t) !== -1); }).join('') + '</div>';
    ['ph', 'em', 'ad', 'ln'].forEach(function (k) {
      var name = FIELD_NAMES[k];
      h += '<div class="pp-fs"><span class="pp-ml">' + cap1(name) + (k === 'ad' ? 'es' : 's') + '</span>' + f[k].map(function (e, i) {
        var type = k === 'ph' ? 'tel' : k === 'em' ? 'email' : k === 'ln' ? 'url' : 'text';
        return '<div class="pp-frow"><input type="text" class="pp-in pp-flab" data-f="' + k + '.' + i + '.0" value="' + esc(e[0]) + '" list="pp-l-' + k + '" maxlength="24" placeholder="Label" aria-label="' + cap1(name) + ' label">' +
          '<input type="' + type + '" class="pp-in" data-f="' + k + '.' + i + '.1" value="' + esc(e[1]) + '" maxlength="300" placeholder="' + cap1(name) + '" aria-label="' + cap1(name) + '"' + (type === 'tel' ? ' inputmode="tel"' : '') + '>' +
          '<button type="button" class="pp-ib" data-act="f-rm" data-k="' + k + '" data-i="' + i + '" aria-label="Remove ' + name + '" title="Remove">' + SVG.x + '</button></div>';
      }).join('') + '<button type="button" class="pp-link" data-act="f-add" data-k="' + k + '">' + SVG.plus + 'Add ' + (k === 'ad' || k === 'em' ? 'an ' : 'a ') + name + '</button>' +
        '<datalist id="pp-l-' + k + '">' + LABELS[k].map(function (l) { return '<option value="' + l + '">'; }).join('') + '</datalist></div>';
    });
    h += '<div class="pp-fs"><span class="pp-ml">Birthday</span><div class="pp-frow">' + dateTrio('b', f.bm, f.bd, f.by) + '</div></div>';
    h += '<div class="pp-fs"><span class="pp-ml">Other dates</span>' + f.dt.map(function (d, i) {
      return '<div class="pp-dblock"><div class="pp-frow"><input type="text" class="pp-in" data-f="dt.' + i + '.l" value="' + esc(d.l) + '" list="pp-l-dt" maxlength="24" placeholder="Label, e.g. Anniversary" aria-label="Date label">' +
        '<button type="button" class="pp-ib" data-act="f-rm" data-k="dt" data-i="' + i + '" aria-label="Remove date" title="Remove">' + SVG.x + '</button></div>' +
        '<div class="pp-frow">' + dateTrio('dt.' + i + '.', d.m, d.d, d.y) + '<span class="pp-ibsp" aria-hidden="true"></span></div></div>';
    }).join('') + '<button type="button" class="pp-link" data-act="f-add" data-k="dt">' + SVG.plus + 'Add a date</button>' +
      '<datalist id="pp-l-dt"><option value="Anniversary"><option value="Name day"><option value="First met"><option value="Graduation"></datalist></div>';
    h += '<div class="pp-fs"><span class="pp-ml">Keep in touch</span>' + seg('f-cad', cadOpts(), f.cad, 'How often') + '</div>';
    h += '<div class="pp-row-btns end"><button type="button" class="pp-btn" data-act="f-cancel">Cancel</button><button type="button" class="pp-btn primary" data-act="f-save">Save</button></div>';
    h += '</div>';
    return h;
  }
  function formDate(y, m, d, what) {
    if (!m && !d && !y) return '';
    var v = Model.dateFrom(y, m, d);
    if (!v) throw new Error(what + ' isn’t a real date — check the month, day and year');
    return v;
  }
  function saveForm() {
    var f = P.form;
    if (!f) return;
    var name = Model.cleanText(f.name, 80);
    if (!name) { toast('Give them a name', 'error'); focusField('name'); return; }
    var fields;
    try {
      fields = {
        name: name, how: f.how, tags: f.tags, ph: f.ph, em: f.em, ad: f.ad, ln: f.ln,
        bd: formDate(f.by, f.bm, f.bd, 'The birthday'),
        dt: f.dt.map(function (d) { return [d.l || 'Date', formDate(d.y, d.m, d.d, '“' + (d.l || 'Date') + '”')]; }).filter(function (d) { return d[1]; }),
      };
    } catch (e) { toast(e.message, 'error', 3200); return; }
    var ns = nowS(), p;
    if (f.id) {
      p = find(f.id);
      if (!p) { toast('That person was deleted on another device', 'error'); go('home'); return; }
      Model.updatePerson(p, fields, ns);
      Model.setCadence(p, f.cad, P.today, ns);
    } else {
      p = Model.makePerson(fields, newId(), ns, P.today);
      if (f.cad) Model.setCadence(p, f.cad, P.today, ns);
      Model.addPerson(state, p);
    }
    state.people.sort(Model.byName);
    persist();
    P.form = null;
    openPerson(p.id);
    toast(f.id ? 'Saved' : 'Added ' + p.name, 'success', 1400);
  }
  function focusField(name) {
    var el = P.main.querySelector('[data-f="' + name + '"]');
    if (el) try { el.focus(); } catch (e) {}
  }

  // ---- sheets: quick add, data, import --------------------------------------------------------
  function qaHtml() {
    var s = P.qa, sugg = Model.allTags(state.people).map(function (x) { return x.tag; });
    COMMON_TAGS.forEach(function (t) { if (sugg.indexOf(t) === -1) sugg.push(t); });
    return '<div class="pp-sh-h"><b>Add a person</b><span class="pp-sp"></span><button type="button" class="pp-ib" data-act="sheet-x" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
      '<input type="text" class="pp-in" data-qa="name" value="' + esc(s.name) + '" maxlength="80" placeholder="Name" autocomplete="off" enterkeyhint="done" aria-label="Name">' +
      '<input type="text" class="pp-in" data-qa="how" value="' + esc(s.how) + '" maxlength="120" placeholder="How you know them (optional)" enterkeyhint="done" aria-label="How you know them">' +
      '<div class="pp-tagrow">' + sugg.slice(0, 10).map(function (t) { return tagChip(t, 'qa-tag', s.tags.indexOf(t) !== -1); }).join('') + '</div>' +
      '<div class="pp-sh"><span class="pp-ml">Keep in touch</span></div>' + seg('qa-cad', cadOpts(), s.cad, 'How often') +
      '<div class="pp-row-btns end"><button type="button" class="pp-btn" data-act="qa-open-new">Add &amp; open</button><button type="button" class="pp-btn primary" data-act="qa-add">Add</button></div>' +
      '<p class="pp-fine">Enter adds and keeps this open for the next one.' + (s.added.length ? ' Added: ' + s.added.map(esc).join(', ') + '.' : '') + '</p>';
  }
  function dataHtml() {
    var n = state.people.length, size = 0;
    try { size = JSON.stringify(Model.serialize(state)).length; } catch (e) {}
    var photosN = Object.keys(photoIdx).length;
    return '<div class="pp-sh-h"><b>Import, export &amp; sync</b><span class="pp-sp"></span><button type="button" class="pp-ib" data-act="sheet-x" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
      '<div class="pp-menu">' +
      '<button type="button" class="pp-mi" data-act="import"><b>Import contacts…</b><span>A .vcf file from your address book, or a People backup (.json)</span></button>' +
      '<button type="button" class="pp-mi" data-act="exp-vcf"' + (n ? '' : ' disabled') + '><b>Export as vCard</b><span>' + (P.q || P.tag ? 'The people shown now' : 'Everyone') + ' — opens in any address book</span></button>' +
      '<button type="button" class="pp-mi" data-act="exp-json"' + (n ? '' : ' disabled') + '><b>Back up as JSON</b><span>Everything, timelines and private notes included</span></button>' +
      '<button type="button" class="pp-mi" data-act="ins-digest"' + (n ? '' : ' disabled') + '><b>Insert “Due &amp; coming up” into the note</b><span>A checklist of who’s due and the next 30 days</span></button>' +
      '</div>' +
      '<div class="pp-stats"><span><span class="pp-ml">People</span><b>' + n + '</b></span><span><span class="pp-ml">Synced data</span><b>' + (size < 1024 ? size + ' B' : Math.round(size / 1024) + ' KB') + '</b></span>' +
      '<span><span class="pp-ml">Device photos</span><b>' + photosN + '</b></span></div>' +
      (size > 900000 ? '<p class="pp-fine pp-warn">This is getting large for sync — very long notes or timelines may stop it from syncing.</p>' : '') +
      '<p class="pp-fine">' + SVG.lock + ' People syncs across your devices end-to-end encrypted with your sync key (without sync it stays on this device). Private notes and full-size photos never leave this device; a small thumbnail of a photo syncs while there’s room.</p>';
  }
  function impHtml() {
    var im = P.imp, f = Model.fold(im.filter || '').trim(), sel = 0, shown = 0, rows = '';
    im.cards.forEach(function (c, i) { if (im.sel[i]) sel++; });
    im.cards.forEach(function (c, i) {
      if (f && Model.fold(c.name + ' ' + (c.em[0] ? c.em[0][1] : '') + ' ' + c.tags.join(' ')).indexOf(f) === -1) return;
      if (shown >= 300) return;
      shown++;
      var m = im.match[i], meta = [];
      if (c.ph[0]) meta.push(c.ph[0][1]);
      if (c.em[0]) meta.push(c.em[0][1]);
      if (c.bd) meta.push('🎂 ' + Model.fmtVal(c.bd));
      rows += '<label class="pp-irow"><input type="checkbox" data-imp="' + i + '"' + (im.sel[i] ? ' checked' : '') + '><span class="pp-tx"><span class="pp-nm">' + esc(c.name) + '</span>' +
        '<span class="pp-mt">' + esc(meta.join(' · ') || c.how || '—') + '</span></span>' + (m ? '<span class="pp-badge" title="Adds missing details to ' + esc(m) + '">update</span>' : '') + '</label>';
    });
    return '<div class="pp-sh-h"><b>Import ' + im.cards.length + ' contact' + (im.cards.length === 1 ? '' : 's') + '</b><span class="pp-sp"></span><button type="button" class="pp-ib" data-act="sheet-x" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
      (im.cards.length > 8 ? '<input type="search" class="pp-in" data-imp-q="1" value="' + esc(im.filter || '') + '" placeholder="Filter…" aria-label="Filter contacts">' : '') +
      '<div class="pp-sh"><button type="button" class="pp-link sm" data-act="imp-all">Select all</button><button type="button" class="pp-link sm" data-act="imp-none">None</button><span class="pp-sp"></span><span class="pp-fine">' + sel + ' selected</span></div>' +
      '<div class="pp-ilist">' + (rows || '<div class="pp-none">No match.</div>') + '</div>' +
      '<div class="pp-row-btns end"><button type="button" class="pp-btn" data-act="sheet-x">Cancel</button><button type="button" class="pp-btn primary" data-act="imp-go"' + (sel ? '' : ' disabled') + '>Import ' + sel + '</button></div>' +
      '<p class="pp-fine">People already here (same name, email or phone) get the missing details added; nothing is overwritten.</p>';
  }
  function openSheet(kind) {
    P.sheetKind = kind;
    if (kind === 'qa' && !P.qa) P.qa = { name: '', how: '', tags: [], cad: '', added: [] };
    renderSheet();
    P.sheet.hidden = false;
    P.el.classList.add('pp-sheet-open');
    P.sheet.scrollTop = 0;
    var first = P.sheet.querySelector(kind === 'qa' ? '[data-qa="name"]' : kind === 'imp' ? '[data-imp-q], [data-act="imp-go"]' : '.pp-mi');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function renderSheet() {
    if (!P || !P.sheetKind) return;
    P.sheet.innerHTML = '<div class="pp-sheet-in" role="dialog" aria-modal="true">' + (P.sheetKind === 'qa' ? qaHtml() : P.sheetKind === 'imp' ? impHtml() : dataHtml()) + '</div>';
  }
  function closeSheet() {
    if (!P || !P.sheetKind) return false;
    var was = P.sheetKind;
    P.sheetKind = '';
    P.sheet.hidden = true;
    P.sheet.innerHTML = '';
    P.el.classList.remove('pp-sheet-open');
    if (was === 'qa') P.qa = null;
    if (was === 'imp') P.imp = null;
    if (P.dirty) render();
    try { (P.view === 'home' ? P.qEl : P.root).focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function quickAdd(open) {
    var s = P.qa;
    var name = Model.cleanText(s.name, 80);
    if (!name) { toast('Type a name first', 'error'); var el = P.sheet.querySelector('[data-qa="name"]'); if (el) el.focus(); return; }
    var ns = nowS(), p = Model.makePerson({ name: name, how: s.how, tags: s.tags }, newId(), ns, P.today);
    if (s.cad) Model.setCadence(p, s.cad, P.today, ns);
    Model.addPerson(state, p);
    persist();
    haptic(8);
    if (open) { closeSheet(); openPerson(p.id); toast('Added ' + p.name, 'success', 1400); return; }
    s.added.push(p.name);
    s.name = ''; s.how = '';
    P.dirty = true;
    renderSheet();
    var n = P.sheet.querySelector('[data-qa="name"]');
    if (n) n.focus();
    toast('Added ' + p.name, 'success', 1200);
  }

  // ---- import / export ----------------------------------------------------------------------------
  function pickImport() { P.file.value = ''; P.file.click(); }
  function onFile() {
    var file = P.file.files && P.file.files[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { toast('That file is too big to import', 'error'); return; }
    var rd = new FileReader();
    rd.onload = function () { handleImportText(String(rd.result || ''), file.name); };
    rd.onerror = function () { toast('Couldn’t read that file', 'error'); };
    rd.readAsText(file);
  }
  function handleImportText(text, name) {
    if (!P) return;
    var trimmed = text.replace(/^﻿/, '').trim();
    if (/^[{[]/.test(trimmed) || /\.json$/i.test(name || '')) {
      var obj = null;
      try { obj = JSON.parse(trimmed); } catch (e) {}
      var res = obj && Model.importJSON(state, obj, nowS());
      if (!res) { toast('That JSON isn’t a People backup', 'error', 2600); return; }
      for (var k in res.priv) if (Object.prototype.hasOwnProperty.call(res.priv, k) && !priv[k]) priv[k] = res.priv[k];
      savePriv(); persist(); closeSheet(); go('home');
      toast('Backup restored — ' + res.added.length + ' added, ' + res.updated.length + ' updated', 'success', 2600);
      return;
    }
    var cards = Model.parseVCards(text);
    if (!cards.length) { toast('No contacts found in that file', 'error', 2400); return; }
    var ix = Model.makeIndex(state.people);
    var match = cards.map(function (c) { var m = Model.matchPerson(state.people, c, ix); return m ? m.name : ''; });
    var sel = {};
    cards.forEach(function (c, i) { sel[i] = cards.length <= 60; });
    P.imp = { cards: cards, sel: sel, match: match, filter: '' };
    openSheet('imp');
  }
  function doImport() {
    var im = P.imp;
    if (!im) return;
    var chosen = [], idx = [];
    im.cards.forEach(function (c, i) { if (im.sel[i]) { chosen.push(c); idx.push(i); } });
    if (!chosen.length) return;
    var res = Model.importCards(state, chosen, nowS(), P.today, function () { return newId(); });
    persist();
    // Photos from the file: added people (and found ones without a photo) get them.
    var jobs = [], ix = Model.makeIndex(state.people);
    chosen.forEach(function (c) {
      if (!c.photo || jobs.length >= 200) return;
      var p = Model.matchPerson(state.people, c, ix);
      if (p && !photoOf(p)) jobs.push([p.id, c.photo]);
    });
    closeSheet();
    go('home');
    toast('Imported — ' + res.added.length + ' added' + (res.updated.length ? ', ' + res.updated.length + ' updated' : '') + (res.same ? ', ' + res.same + ' unchanged' : ''), 'success', 2600);
    (function next(i) {
      if (i >= jobs.length) { if (jobs.length && P) render(); return; }
      readImage(jobs[i][1]).then(function (img) { return setPhoto(jobs[i][0], img, true); }, function () {}).then(function () { next(i + 1); });
    })(0);
  }
  function download(name, text, type) {
    try {
      var b = new Blob([text], { type: type }), url = URL.createObjectURL(b), a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      return true;
    } catch (e) { toast('Couldn’t save the file', 'error'); return false; }
  }
  function shownPeople() { return P.q.trim() || P.tag ? Model.search(state.people, P.q.trim(), { tag: P.tag, priv: priv }) : state.people.slice(); }
  function exportVcf(list) {
    var ids = list.map(function (p) { return p.id; }).filter(function (id) { return photoIdx[id]; });
    var get = function (id) { return photos[id] ? Promise.resolve(photos[id]) : Cade.idbStore ? Cade.idbStore.get(PHOTO_PFX + id).catch(function () { return null; }) : Promise.resolve(null); };
    Promise.all(ids.map(get)).then(function (vals) {
      var map = {};
      ids.forEach(function (id, i) { if (typeof vals[i] === 'string') map[id] = vals[i]; });
      var name = list.length === 1 ? list[0].name.replace(/[^\w\- ]+/g, '').trim() || 'contact' : 'people-' + P.today;
      if (download(name + '.vcf', Model.toVCard(list, map), 'text/vcard')) toast('Exported ' + Model.plural(list.length, 'contact'), 'success', 1800);
    });
  }
  function exportJson() {
    var data = Model.toJSON(state, priv, new Date().toISOString());
    if (download('people-backup-' + P.today + '.json', JSON.stringify(data, null, 1), 'application/json')) toast('Backup saved — keep it somewhere safe; it includes private notes', 'success', 2800);
  }
  function insertText(text, what) {
    var ed = Cade.editor;
    if (!ed) return;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    if (!text) { toast('Nothing to insert', 'info'); return; }
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = Model.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.people' });
    toast(what + ' inserted — Ctrl+Z to undo', 'success', 1800);
  }
  function copyText(s) {
    var done = function () { toast('Copied', 'success', 1000); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(done, function () { fallbackCopy(s) && done(); }); return; }
    } catch (e) {}
    if (fallbackCopy(s)) done();
  }
  function fallbackCopy(s) {
    var ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok;
  }

  // ---- render / navigation ----------------------------------------------------------------------
  function render() {
    if (!P) return;
    P.dirty = false;
    var a = doc().activeElement, key = null;
    if (a && P.main.contains(a)) key = { act: a.getAttribute('data-act'), id: a.getAttribute('data-id'), v: a.getAttribute('data-v'), i: a.getAttribute('data-i'), k: a.getAttribute('data-k') };
    var top = P.main.scrollTop, view = P.view;
    P.bar.hidden = view !== 'home' || !state.people.length;
    renderTags();
    P.main.innerHTML = view === 'person' ? personHtml() : view === 'edit' ? editHtml() : homeHtml();
    if (P.shown === view + ':' + (P.pid || '')) P.main.scrollTop = top; else P.main.scrollTop = 0;
    P.shown = view + ':' + (P.pid || '');
    if (key && key.act) {
      var sel = '[data-act="' + key.act + '"]' + (key.id ? '[data-id="' + key.id + '"]' : '') + (key.v != null ? '[data-v="' + key.v + '"]' : '') + (key.i != null ? '[data-i="' + key.i + '"]' : '') + (key.k ? '[data-k="' + key.k + '"]' : '');
      var el = null;
      try { el = P.main.querySelector(sel); } catch (e) {}
      if (el) try { el.focus({ preventScroll: true }); } catch (e) {}
    }
    loadPhotos();
  }
  function go(view) {
    P.view = view;
    P.snzOpen = null; P.delAsk = null; P.evAll = false; P.showAll = false;
    if (view === 'home') { P.pid = null; P.form = null; }
    render();
    if (view === 'home' && P.qEl && P.q) try { P.qEl.focus({ preventScroll: true }); } catch (e) {}
    else try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function openPerson(id) {
    if (!find(id)) return;
    flushText();
    P.pid = id; P.evKind = 't'; P.evDate = '';
    go('person');
  }
  function openEdit(id) {
    var p = id ? find(id) : null;
    P.form = formFrom(p);
    if (p) P.pid = p.id;
    go('edit');
    if (!p) setTimeout(function () { focusField('name'); }, 30);
  }

  // ---- text fields that save as you type (debounced) ----------------------------------------------
  function flushText() {
    if (!P) return;
    clearTimeout(P.textT); P.textT = 0;
    var d = P.textDraft;
    P.textDraft = null;
    if (!d) return;
    if (d.k === 'priv') {
      var v = Model.cleanNote(d.v);
      if ((priv[d.id] || '') !== v) { if (v) priv[d.id] = v; else delete priv[d.id]; savePriv(); }
      return;
    }
    var p = find(d.id);
    if (p && p.note !== Model.cleanNote(d.v)) { Model.updatePerson(p, { note: d.v }, nowS()); persist(); }
  }

  // ---- actions -------------------------------------------------------------------------------------
  function logTalk(id, kind) {
    var p = find(id);
    if (!p) return;
    var e = Model.addEvent(p, { k: kind || 't', d: P.today, n: '' }, newId('e'), nowS());
    persist();
    haptic(10);
    return e;
  }
  function onClick(e) {
    if (!P) return;
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v'), i = +b.getAttribute('data-i'), k = b.getAttribute('data-k');
    var p = P.pid ? find(P.pid) : null, ns = nowS(), f = P.form;
    switch (act) {
      // header + home
      case 'qa-open': openSheet('qa'); break;
      case 'more': if (P.sheetKind === 'data') closeSheet(); else openSheet('data'); break;
      case 'sheet-x': closeSheet(); break;
      case 'tag': P.tag = P.tag === v ? '' : v; P.showAll = false; render(); break;
      case 'tag-go': P.tag = v; P.q = ''; P.qEl.value = ''; go('home'); break;
      case 'q-clear': P.q = ''; P.qEl.value = ''; P.qX.hidden = true; render(); P.qEl.focus(); break;
      case 'sort': prefs.sort = v; savePrefs(); render(); break;
      case 'show-all': P.showAll = true; render(); break;
      case 'open': openPerson(id); break;
      case 'log': {
        var ev = logTalk(id, 't');
        if (ev) {
          clearTimeout(P.loggedT);
          P.logged = { pid: id, eid: ev.id };
          P.snzOpen = null;
          P.loggedT = setTimeout(function () { if (P) { P.logged = null; if (typing()) P.dirty = true; else render(); } }, 6000);
          render();
        }
        break;
      }
      case 'undo':
        if (P.logged) {
          var lp = find(P.logged.pid);
          if (lp && Model.removeEvent(lp, P.logged.eid, ns)) persist();
          P.logged = null; clearTimeout(P.loggedT);
          render();
        }
        break;
      case 'snz-open': P.snzOpen = P.snzOpen === id ? null : id; render(); break;
      case 'snz': {
        var sp = find(id);
        if (sp) {
          var until = v === '0' ? '' : v === 'm' ? Model.addMonths(P.today, 1) : Model.addDays(P.today, +v);
          Model.snooze(sp, until, ns);
          persist();
          P.snzOpen = null;
          render();
          toast(until ? 'Snoozed until ' + Model.fmtDay(until) : 'Snooze cleared', 'success', 1500);
        }
        break;
      }
      case 'add-q':
        P.qa = { name: Model.cleanText(P.q, 80), how: '', tags: P.tag ? [P.tag] : [], cad: '', added: [] };
        openSheet('qa');
        break;
      case 'import': closeSheet(); pickImport(); break;
      // quick add sheet
      case 'qa-tag': if (P.qa) { var at = P.qa.tags.indexOf(v); if (at === -1) P.qa.tags.push(v); else P.qa.tags.splice(at, 1); renderSheet(); } break;
      case 'qa-cad': if (P.qa) { P.qa.cad = v; renderSheet(); } break;
      case 'qa-add': quickAdd(false); break;
      case 'qa-open-new': quickAdd(true); break;
      // data sheet
      case 'exp-vcf': closeSheet(); exportVcf(shownPeople()); break;
      case 'exp-json': closeSheet(); exportJson(); break;
      case 'ins-digest': closeSheet(); insertText(Model.digestText(state, P.today), '“Due & coming up”'); break;
      // import sheet
      case 'imp-all': case 'imp-none':
        if (P.imp) {
          var fq = Model.fold(P.imp.filter || '').trim();
          P.imp.cards.forEach(function (c, j) { if (!fq || Model.fold(c.name + ' ' + (c.em[0] ? c.em[0][1] : '') + ' ' + c.tags.join(' ')).indexOf(fq) !== -1) P.imp.sel[j] = act === 'imp-all'; });
          renderSheet();
        }
        break;
      case 'imp-go': doImport(); break;
      // person
      case 'home': flushText(); go('home'); break;
      case 'edit': flushText(); openEdit(P.pid); break;
      case 'ins-card': if (p) insertText(Model.cardText(p, P.today), p.name + '’s card'); break;
      case 'photo': P.photoFor = P.pid; P.photo.value = ''; P.photo.click(); break;
      case 'photo-rm': if (p) { removePhoto(p.id); render(); } break;
      case 'qlog': if (p) { logTalk(p.id, v); render(); toast('Logged: ' + Model.KINDS[v].label.toLowerCase() + ' today', 'success', 1400); } break;
      case 'cad': if (p && Model.setCadence(p, v, P.today, ns)) { persist(); P.snzOpen = null; render(); } break;
      case 'ev-kind': P.evKind = v; render(); break;
      case 'ev-add': addEventFromForm(); break;
      case 'ev-del': if (p && Model.removeEvent(p, b.getAttribute('data-e'), ns)) { persist(); render(); } break;
      case 'ev-all': P.evAll = true; render(); break;
      case 'gift-add': addGiftFromInput(); break;
      case 'gift-tog': if (p && Model.toggleGift(p, i, ns)) { persist(); render(); } break;
      case 'gift-del': if (p && Model.removeGift(p, i, ns)) { persist(); render(); } break;
      case 'copy': if (p && p[k] && p[k][i]) copyText(p[k][i][1]); break;
      case 'del': P.delAsk = P.pid; render(); { var cf = P.main.querySelector('.pp-confirm'); if (cf && cf.scrollIntoView) cf.scrollIntoView({ block: 'nearest' }); } break;
      case 'del-no': P.delAsk = null; render(); break;
      case 'del-yes':
        if (p) {
          Model.removePerson(state, p.id, ns);
          persist();
          if (priv[p.id]) { delete priv[p.id]; savePriv(); }
          if (photoIdx[p.id]) removePhoto(p.id);
          toast('Deleted ' + p.name, 'info', 1600);
          go('home');
        }
        break;
      // edit form
      case 'f-cancel': if (f && f.id) openPerson(f.id); else go('home'); break;
      case 'f-save': saveForm(); break;
      case 'f-add':
        if (f) {
          if (k === 'dt') f.dt.push({ l: '', m: '', d: '', y: '' });
          else f[k].push([k === 'ph' ? 'mobile' : '', '']);
          render();
          var ins = P.main.querySelectorAll(k === 'dt' ? '[data-f^="dt."][data-f$=".l"]' : '[data-f^="' + k + '."][data-f$=".1"]');
          if (ins.length) try { ins[ins.length - 1].focus(); } catch (x) {}
        }
        break;
      case 'f-rm': if (f && f[k]) { f[k].splice(i, 1); render(); } break;
      case 'f-tag':
        if (f) {
          var ts = Model.normTags(f.tags), ti = ts.indexOf(v);
          if (ti === -1) ts.push(v); else ts.splice(ti, 1);
          f.tags = ts.join(', ');
          render();
        }
        break;
      case 'f-cad': if (f) { f.cad = v; render(); } break;
    }
  }
  function addEventFromForm() {
    var p = find(P.pid);
    if (!p) return;
    var dEl = P.main.querySelector('[data-k="ev-d"]'), nEl = P.main.querySelector('[data-k="ev-n"]');
    var d = dEl && Model.isKey(dEl.value) ? dEl.value : P.today;
    var ev = Model.addEvent(p, { k: P.evKind || 't', d: d, n: nEl ? nEl.value : '' }, newId('e'), nowS());
    if (!ev) return;
    persist();
    P.evDate = '';
    haptic(8);
    render();
    toast('Added to the timeline', 'success', 1200);
  }
  function addGiftFromInput() {
    var p = find(P.pid), el = P.main.querySelector('[data-k="gift"]');
    if (!p || !el) return;
    if (Model.addGift(p, el.value, nowS())) {
      persist();
      render();
      var n = P.main.querySelector('[data-k="gift"]');
      if (n) try { n.focus(); } catch (e) {}
    }
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, k;
    if (t === P.qEl) {
      P.q = t.value; P.showAll = false; P.qX.hidden = !t.value;
      clearTimeout(P.qT);
      P.qT = setTimeout(function () { if (P && P.view === 'home') render(); }, 90);
      return;
    }
    if ((k = t.getAttribute('data-f')) && P.form) {
      var parts = k.split('.'), f = P.form;
      if (parts.length === 1) f[k] = t.value;
      else if (parts[0] === 'dt') { if (f.dt[+parts[1]]) f.dt[+parts[1]][parts[2]] = t.value; }
      else if (f[parts[0]] && f[parts[0]][+parts[1]]) f[parts[0]][+parts[1]][+parts[2]] = t.value;
      return;
    }
    if ((k = t.getAttribute('data-qa')) && P.qa) { P.qa[k] = t.value; return; }
    if (t.getAttribute('data-imp-q') && P.imp) {
      P.imp.filter = t.value;
      var pos = t.selectionStart;
      renderSheet();
      var q = P.sheet.querySelector('[data-imp-q]');
      if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) {} }
      return;
    }
    k = t.getAttribute('data-k');
    if ((k === 'note' || k === 'priv') && P.pid) {
      P.textDraft = { id: P.pid, k: k, v: t.value };
      clearTimeout(P.textT);
      P.textT = setTimeout(flushText, 700);
    } else if (k === 'ev-d') P.evDate = t.value;
  }
  function onChange(e) {
    var t = e.target;
    if (!P) return;
    if (t.getAttribute('data-imp') != null && P.imp) {
      P.imp.sel[+t.getAttribute('data-imp')] = t.checked;
      var top = P.sheet.querySelector('.pp-ilist'), st = top ? top.scrollTop : 0, idx = t.getAttribute('data-imp');
      renderSheet();
      var l2 = P.sheet.querySelector('.pp-ilist');
      if (l2) l2.scrollTop = st;
      var cb = P.sheet.querySelector('[data-imp="' + idx + '"]');
      if (cb) try { cb.focus({ preventScroll: true }); } catch (x) {}
    } else if (t === P.photo) {
      var file = t.files && t.files[0], id = P.photoFor || P.pid;
      if (!file || !id) return;
      readImage(file).then(function (img) { return setPhoto(id, img); }).then(function () { if (P) render(); }, function () { toast('Couldn’t read that image', 'error'); });
    } else if (t === P.file) onFile();
  }
  function onFocusOut(e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-k');
    if (P && (k === 'note' || k === 'priv')) {
      flushText();
      if (P.dirty) setTimeout(function () { if (P && P.dirty && !typing()) render(); }, 0);
    }
  }
  function onKey(e) {
    if (!P || isMin()) return;   // parked in the dock: keys belong to the editor
    var t = e.target, tag = t.tagName, k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (closeSheet()) return;
      if (t === P.qEl && P.qEl.value) { P.q = ''; P.qEl.value = ''; P.qX.hidden = true; render(); return; }
      if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && t !== P.qEl) { t.blur(); try { P.root.focus({ preventScroll: true }); } catch (x) {} return; }
      if (P.snzOpen || P.delAsk) { P.snzOpen = null; P.delAsk = null; render(); return; }
      if (P.view === 'edit') { if (P.form && P.form.id) openPerson(P.form.id); else go('home'); return; }
      if (P.view === 'person') { flushText(); go('home'); return; }
      if (P.tag) { P.tag = ''; render(); return; }
      close();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation(); // typing here must not reach the editor's shortcuts
      if (k !== 'Enter' || e.isComposing || tag !== 'INPUT') return;
      if (t.getAttribute('data-qa')) { e.preventDefault(); quickAdd(e.ctrlKey || e.metaKey); }
      else if (t.getAttribute('data-k') === 'gift') { e.preventDefault(); addGiftFromInput(); }
      else if (t.getAttribute('data-k') === 'ev-n') { e.preventDefault(); addEventFromForm(); }
      else if (t.getAttribute('data-f') && P.view === 'edit' && t.type !== 'checkbox') { e.preventDefault(); saveForm(); }
      else if (t === P.qEl) {
        e.preventDefault();
        var first = P.main.querySelector('.pp-rmain[data-act="open"], .pp-addq');
        if (first) first.click();
      }
      return;
    }
    if (k === '/' && !e.ctrlKey && !e.metaKey && P.view === 'home' && !P.sheetKind && !P.bar.hidden) {
      e.preventDefault(); e.stopPropagation(); P.qEl.focus();
    }
  }

  // ---- day rollover, visibility, minimize ------------------------------------------------------
  function scheduleTick() {
    if (!P) return;
    clearTimeout(P.tick); P.tick = 0;
    if (document.hidden || isMin()) return;
    var n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
    P.tick = setTimeout(wake, Math.max(1000, Math.min(next - n, 6 * 3600e3)));
  }
  function wake() {
    if (!P || document.hidden || isMin()) return;
    var t = today();
    if (t !== P.today) { P.today = t; P.dirty = true; }
    if (P.dirty && P.view !== 'edit' && !typing()) render();
    scheduleTick();
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) { clearTimeout(P.tick); P.tick = 0; flushText(); }
    else wake();
  }
  function onMinimize() { if (!P) return; clearTimeout(P.tick); P.tick = 0; flushText(); }

  // ---- open / close ------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    flushText();
    clearTimeout(P.tick); clearTimeout(P.textT); clearTimeout(P.qT); clearTimeout(P.loggedT);
    document.removeEventListener('visibilitychange', onVis);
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
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="pp" tabindex="-1">' +
        '<div class="pp-bar"><div class="pp-search">' + SVG.search +
          '<input type="search" class="pp-q" placeholder="Search people, tags, notes…" aria-label="Search people" autocomplete="off" enterkeyhint="search">' +
          '<button type="button" class="pp-ib sm" data-act="q-clear" aria-label="Clear search" title="Clear" hidden>' + SVG.x + '</button></div>' +
          '<div class="pp-tags" role="group" aria-label="Filter by tag"></div></div>' +
        '<div class="pp-main"></div>' +
        '<div class="pp-sheet" hidden></div>' +
        '<input type="file" class="pp-file" accept=".vcf,.vcard,text/vcard,text/x-vcard,.json,application/json" hidden>' +
        '<input type="file" class="pp-photo" accept="image/*" hidden>' +
      '</div>');
    var tools = document.createElement('div');
    tools.className = 'pp-tools';
    tools.innerHTML = '<button type="button" class="pp-hbtn" data-act="qa-open" title="Add a person" aria-label="Add a person">' + SVG.plus + '</button>' +
      '<button type="button" class="pp-hbtn" data-act="more" title="Import, export &amp; sync" aria-label="Import, export and sync">' + SVG.more + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // controls, not a drag handle
    var root = el.querySelector('.pp');
    P = {
      el: el, root: root, bar: root.querySelector('.pp-bar'), tagsEl: root.querySelector('.pp-tags'), main: root.querySelector('.pp-main'), sheet: root.querySelector('.pp-sheet'),
      qEl: root.querySelector('.pp-q'), qX: root.querySelector('[data-act="q-clear"]'), file: root.querySelector('.pp-file'), photo: root.querySelector('.pp-photo'),
      view: 'home', pid: null, form: null, q: '', tag: '', today: today(), shown: '', showAll: false, snzOpen: null, delAsk: null, logged: null,
      evKind: 't', evDate: '', evAll: false, sheetKind: '', qa: null, imp: null, photoFor: null, dirty: false,
      tick: 0, textT: 0, textDraft: null, qT: 0, loggedT: 0,
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', wake);
    // Tapping outside an open sheet (on the dimmed panel) closes it.
    P.sheet.addEventListener('click', function (e) { if (e.target === P.sheet) closeSheet(); });
    document.addEventListener('visibilitychange', onVis);
    render();
    scheduleTick();
    if (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) {
      setTimeout(function () { if (P && !P.bar.hidden) try { P.qEl.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
  }

  Cade.registerWidget({
    name: 'People',
    description: 'Keep in touch — who’s due for a call, birthdays coming up, notes, gift ideas and a timeline; vCard import',
    icon: '👥',
    tags: 'people,contacts,crm,personal crm,keep in touch,friends,family,birthday,birthdays,anniversary,reminder,call,catch up,relationships,network,vcard,vcf,address book,gift ideas,notes',
    open: open,
    close: close,
  });
})();
