/* Packing Lists for Cade.txt — smart, reusable packing checklists.
 *
 * A trip (destination, dates, travelers, trip types, activities, how you get
 * there, carry-on only…) generates a categorized list from the built-in
 * suggestions in packing-rules.js (loaded on demand) and the user's own
 * templates. Quantities scale with nights and travelers (socks = nights + 1,
 * capped at 7 with laundry, 5 carry-on only), carry-on lists flag liquids, and
 * the weather adds rain / cold / heat items: the Open-Meteo forecast for the
 * destination when the trip is within 16 days, the same dates last year when
 * it is further out (the Weather widget's provider, CC BY 4.0), and offline a
 * month + hemisphere guess.
 *
 * Checklist: per-traveler items, packed / still to buy / leave out, custom
 * items, reorder, collapsible categories with progress, a "before you leave
 * the house" list; insert into the note as a markdown checklist or share it.
 *
 * Storage: Cade.syncedBlob('packing'). Core sync is whole-blob last-write-wins,
 * so this module merges: every item carries its own edit times — one for its
 * content (name, quantity, category, traveler, order) and one for its status —
 * so two people checking items off on two phones at once both win. Deleted
 * items, trips and templates leave tombstones. A local shadow copy catches
 * edits a remote copy overwrote while the widget wasn't loaded. Blob shape v1:
 *   { v: 1,
 *     trips: [ { id, u, c, nm, d: { n, lat, lon, cc, ct }, s, e, p: [[id, name, kind]], ty, ac,
 *                go, co, ld, in, cl, sm, tp, wx, it: [ { i, r, n, c, q, w, o, u, s, su, g, t, mq, ue, nt, d } ] } ],
 *     tpls: [ { id, nm, u, au, ty, ac, it: [ { r, n, c, q, p, k, sc } ] } ],
 *     sug: { <ruleId>: [on, u] }, gone: { <tripOrTemplateId>: secs } }
 *
 * The Model below is DOM-free and unit-tested by packing.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var MAX_TRIPS = 40, MAX_ITEMS = 400, MAX_PPL = 12, MAX_TPLS = 40, MAX_TPL_ITEMS = 300, MAX_NIGHTS = 90, MAX_QTY = 999;
    var ITEM_GONE_KEEP = 45 * 86400, GONE_KEEP = 400 * 86400;
    var NAME_MAX = 60, NOTE_MAX = 120, TRIP_NAME_MAX = 60;
    var KINDS = { a: 'Adult', k: 'Kid', b: 'Baby' };
    var PALETTE = ['teal', 'blue', 'pink', 'amber', 'purple', 'green', 'orange'];
    var GOS = ['fly', 'drive', 'train'];
    var CLIMATES = ['auto', 'n', 's', 't', 'd'];
    var STATUSES = ['', 'p', 'b', 'x'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    var RS = null, RULE = {}, CATI = {}, CATS = [], TYPE = {}, ACT = {};
    function use(R) {
      RS = R; RULE = {}; CATI = {}; TYPE = {}; ACT = {};
      R.RULES.forEach(function (r) { RULE[r.id] = r; });
      CATS = R.CATS.map(function (c, i) { CATI[c[0]] = i; return { id: c[0], label: c[1], icon: c[2] }; });
      R.TYPES.forEach(function (t) { TYPE[t[0]] = t; });
      R.ACTS.forEach(function (a) { ACT[a[0]] = a; });
    }
    function rules() { return RS ? RS.RULES : []; }
    function rule(id) { return own(RULE, id) ? RULE[id] : null; }

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }

    // ---- day keys ------------------------------------------------------------
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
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
    function localKey(d) { d = d == null ? new Date() : new Date(+d); return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function minK(a, b) { return a < b ? a : b; }
    function maxK(a, b) { return a > b ? a : b; }
    // The same date a year earlier / later (Feb 29 → Feb 28).
    function shiftYear(k, dy) {
      var y = +k.slice(0, 4) + dy, md = k.slice(5);
      if (md === '02-29') md = '02-28';
      return pad4(y) + '-' + md;
    }
    function monthOf(k) { return +k.slice(5, 7); }

    function fmtDM(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '');
    }
    function fmtDay(k) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return DOW[d.getUTCDay()] + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
    }
    // "Dec 20 – 25" · "Dec 30 – Jan 3" · years when not this year's.
    function fmtRange(s, e, today) {
      if (!isKey(s)) return '';
      if (!isKey(e) || e === s) return fmtDM(s, today && s.slice(0, 4) !== today.slice(0, 4));
      var yr = !today || s.slice(0, 4) !== today.slice(0, 4) || e.slice(0, 4) !== s.slice(0, 4);
      if (s.slice(0, 4) !== e.slice(0, 4)) return fmtDM(s, true) + ' – ' + fmtDM(e, true);
      if (s.slice(0, 7) === e.slice(0, 7)) return fmtDM(s) + ' – ' + (+e.slice(8)) + (yr ? ', ' + s.slice(0, 4) : '');
      return fmtDM(s) + ' – ' + fmtDM(e, yr);
    }
    function nights(trip) { return Math.max(0, Math.min(MAX_NIGHTS, diffDays(trip.e, trip.s) || 0)); }
    function nightsLabel(n) { return n === 0 ? 'Day trip' : n + ' night' + (n === 1 ? '' : 's'); }
    function plural(n, w, pl) { return n + ' ' + (n === 1 ? w : (pl || w + 's')); }
    function countdown(trip, today) {
      if (trip.s > today) { var d = diffDays(trip.s, today); return d === 1 ? 'tomorrow' : 'in ' + d + ' days'; }
      if (trip.e >= today) { var n = diffDays(today, trip.s) + 1, all = diffDays(trip.e, trip.s) + 1; return all === 1 ? 'today' : 'day ' + n + ' of ' + all; }
      return 'past';
    }
    function phase(trip, today) { return trip.e < today ? 'past' : trip.s <= today ? 'now' : 'soon'; }

    // ---- sanitizers ------------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      v = Math.floor(+v);
      return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    function num(v, lo, hi) {
      if (typeof v !== 'number' && typeof v !== 'string') return null;
      if (v === '') return null;
      v = +v;
      return isFinite(v) && v >= lo && v <= hi ? v : null;
    }
    function flag(v) { return v === true || v === 1 || v === '1'; }
    function hash(s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h.toString(36);
    }
    function slug(s) {
      var t = String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
      return (t || 'x') + '-' + hash(String(s || '').toLowerCase()).slice(0, 4);
    }
    function sortObj(o) {
      var out = {}, ks = Object.keys(o).sort();
      for (var i = 0; i < ks.length; i++) out[ks[i]] = o[ks[i]];
      return out;
    }
    function listOf(v, valid, max) {
      var out = [], seen = {};
      if (!Array.isArray(v)) return out;
      for (var i = 0; i < v.length && out.length < (max || 40); i++) {
        var x = v[i];
        if (typeof x !== 'string' || own(seen, x) || (valid && !valid(x))) continue;
        seen[x] = 1; out.push(x);
      }
      return out;
    }
    function lower(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim(); }
    // Monotonic edit stamps: two edits in one second still order correctly.
    function bump(prev, nowS) { return Math.max(nowS, (prev || 0) + 1); }
    function round4(x) { return Math.round(x * 1e4) / 1e4; }

    // ---- travelers -------------------------------------------------------------
    function defaultName(kind, nth) { return KINDS[kind] + ' ' + nth; }
    // counts { a, k, b } (+ optional names by position) → [{ id, n, k }]
    function makeTravelers(counts, names) {
      var out = [], i, id = 1;
      ['a', 'k', 'b'].forEach(function (kind) {
        var c = clampInt(counts[kind], 0, MAX_PPL, 0);
        for (i = 0; i < c && out.length < MAX_PPL; i++) {
          var nm = names && names[kind] && cleanText(names[kind][i], 24);
          out.push({ id: 't' + id++, n: nm || defaultName(kind, i + 1), k: kind });
        }
      });
      if (!out.length) out.push({ id: 't1', n: defaultName('a', 1), k: 'a' });
      return out;
    }
    // Keep existing travelers (and their ids) when counts change.
    function resizeTravelers(old, counts, names) {
      var out = [], used = {}, maxId = 0;
      old.forEach(function (p) { var m = /^t(\d+)$/.exec(p.id); if (m) maxId = Math.max(maxId, +m[1]); });
      ['a', 'k', 'b'].forEach(function (kind) {
        var c = clampInt(counts[kind], 0, MAX_PPL, 0), have = old.filter(function (p) { return p.k === kind; });
        for (var i = 0; i < c && out.length < MAX_PPL; i++) {
          var p = have[i] ? { id: have[i].id, n: have[i].n, k: kind } : { id: 't' + (++maxId), n: defaultName(kind, i + 1), k: kind };
          var nm = names && names[kind] && cleanText(names[kind][i], 24);
          if (nm) p.n = nm;
          used[p.id] = 1;
          out.push(p);
        }
      });
      if (!out.length) out.push(old[0] && old[0].k === 'a' ? { id: old[0].id, n: old[0].n, k: 'a' } : { id: 't' + (++maxId), n: defaultName('a', 1), k: 'a' });
      return out;
    }
    function counts(p) {
      var c = { a: 0, k: 0, b: 0 };
      p.forEach(function (x) { c[x.k]++; });
      return c;
    }
    function travelersLabel(p) {
      var c = counts(p), out = [];
      if (c.a) out.push(plural(c.a, 'adult'));
      if (c.k) out.push(plural(c.k, 'kid'));
      if (c.b) out.push(plural(c.b, 'baby', 'babies'));
      return out.join(' · ');
    }
    function traveler(trip, id) { for (var i = 0; i < trip.p.length; i++) if (trip.p[i].id === id) return trip.p[i]; return null; }
    function travelerIndex(trip, id) { for (var i = 0; i < trip.p.length; i++) if (trip.p[i].id === id) return i; return -1; }
    function travelerColor(trip, id) { var i = travelerIndex(trip, id); return i < 0 ? 'gray' : PALETTE[i % PALETTE.length]; }
    function initials(name) {
      var w = String(name || '?').trim().split(/\s+/);
      if (w.length > 1 && /^\d+$/.test(w[w.length - 1])) return (w[0].charAt(0) + w[w.length - 1]).toUpperCase();
      return (w[0] || '?').charAt(0).toUpperCase();
    }

    // ---- climate & weather ---------------------------------------------------------
    // Units: the model works in °C and km/h; `unit` 'F' only changes labels.
    function deg(c, unit) { var n = Math.round(unit === 'F' ? c * 9 / 5 + 32 : c); return n < 0 ? '\u2212' + -n : String(n); } // a real minus sign
    function fmtT(c, unit) { return deg(c, unit) + (unit === 'F' ? '°F' : '°C'); }
    function fmtT0(c, unit) { return deg(c, unit) + '°'; }
    function destKey(d) { return d && d.lat != null && d.lon != null ? (+d.lat).toFixed(2) + ',' + (+d.lon).toFixed(2) : ''; }

    // Climate class: n north · s south (seasons flipped) · t tropical · d hot desert.
    function climate(trip) {
      if (trip.cl && trip.cl !== 'auto') return { cl: trip.cl, src: 'set' };
      var d = trip.d || {}, text = lower((d.n || '') + ' ' + (d.ct || '') + ' ' + (trip.nm || ''));
      var kw = RS ? RS.CLIMATE : {};
      var hit = function (cl) {
        var list = kw[cl] || [];
        for (var i = 0; i < list.length; i++) {
          var w = list[i];
          var at = text.indexOf(w);
          if (at !== -1 && (at === 0 || !/[a-z]/.test(text.charAt(at - 1))) && !/[a-z]/.test(text.charAt(at + w.length) || ' ')) return true;
        }
        return false;
      };
      if (hit('d')) return { cl: 'd', src: 'name' };
      if (d.lat != null) {
        var lat = +d.lat;
        return { cl: Math.abs(lat) < 23.5 ? 't' : lat < 0 ? 's' : 'n', src: 'coords', lat: lat };
      }
      if (hit('t')) return { cl: 't', src: 'name' };
      if (hit('s')) return { cl: 's', src: 'name' };
      return { cl: 'n', src: 'guess' };
    }
    function season(month, cl) {
      var m = cl === 's' ? ((month + 5) % 12) + 1 : month;
      return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall';
    }
    function midKey(trip) { return addDays(trip.s, Math.floor(nights(trip) / 2)); }
    // Month + hemisphere hints for when there's no forecast.
    function seasonWx(trip) {
      var c = climate(trip), mk = midKey(trip), m = monthOf(mk), mn = MONTH_NAMES[m - 1], f = {}, why = {};
      var lat = c.lat != null ? Math.abs(c.lat) : null;
      var se = season(m, c.cl), label;
      if (c.cl === 't') {
        f.heat = f.sun = f.rain = f.tropic = 1;
        why.heat = why.sun = 'Tropical heat'; why.rain = 'Tropical showers are likely'; why.tropic = 'Tropical destination';
        label = 'Tropical';
      } else if (c.cl === 'd') {
        if (season(m, 'n') === 'winter') { f.sun = f.cool = 1; why.sun = 'Desert sun'; why.cool = 'Cool desert nights in ' + mn; label = 'Desert · mild'; }
        else { f.heat = f.sun = 1; why.heat = 'Desert heat in ' + mn; why.sun = 'Desert sun'; label = 'Desert · hot'; }
      } else {
        label = se.charAt(0).toUpperCase() + se.slice(1);
        if (se === 'winter') {
          // no coordinates (offline, typed name): lean warm, but not hand warmers for a beach week
          var ty = trip.ty || [], beachy = ty.indexOf('beach') !== -1 || ty.indexOf('cruise') !== -1;
          f.cool = 1; why.cool = mn + ' is winter there';
          if (lat != null ? lat >= 33 : !beachy) { f.cold = 1; why.cold = why.cool; }
          if (lat != null ? lat >= 45 : !beachy) { f.freeze = 1; why.freeze = 'Winter: it may freeze'; }
        } else if (se === 'summer') {
          f.sun = 1; why.sun = mn + ' is summer there';
          if (lat != null && lat < 40) { f.heat = 1; why.heat = 'Summer heat'; }
          if (lat != null && lat >= 60) { f.cool = 1; why.cool = 'Cool northern summer'; }
        } else {
          f.cool = f.rain = 1; why.cool = mn + ' is ' + se + ' there'; why.rain = se === 'spring' ? 'Spring showers' : 'Fall showers';
        }
      }
      return { src: 'season', flags: f, why: why, label: label + (c.src === 'guess' ? ' (guess)' : ''), cl: c.cl, season: se };
    }

    var RAIN_CODES = { 51: 1, 53: 1, 55: 1, 56: 1, 57: 1, 61: 1, 63: 1, 65: 1, 66: 1, 67: 1, 80: 1, 81: 1, 82: 1, 95: 1, 96: 1, 99: 1 };
    var SNOW_CODES = { 71: 1, 73: 1, 75: 1, 77: 1, 85: 1, 86: 1 };
    function arr(a, i) { return Array.isArray(a) && a[i] != null && isFinite(+a[i]) ? +a[i] : null; }
    // Open-Meteo daily arrays → a compact summary kept on the trip (synced).
    function summarizeWx(daily, src, fetchedS, trip) {
      daily = daily || {};
      var t = Array.isArray(daily.time) ? daily.time : [], n = 0;
      var lo = null, hi = null, rd = 0, sd = 0, sn = 0, wd = null, uv = null, pp = null, days = [];
      for (var i = 0; i < t.length && i < 40; i++) {
        var k = typeof t[i] === 'string' ? t[i].slice(0, 10) : '';
        if (!isKey(k)) continue;
        var tx = arr(daily.temperature_2m_max, i), tn = arr(daily.temperature_2m_min, i), p = arr(daily.precipitation_probability_max, i);
        var ps = arr(daily.precipitation_sum, i), s = arr(daily.snowfall_sum, i), w = arr(daily.wind_speed_10m_max, i);
        var u = arr(daily.uv_index_max, i), code = arr(daily.weather_code, i);
        if (tx == null && tn == null) continue;
        n++;
        if (tx != null) hi = hi == null ? tx : Math.max(hi, tx);
        if (tn != null) lo = lo == null ? tn : Math.min(lo, tn);
        var wet = (p != null && p >= 50) || (ps != null && ps >= 2) || (code != null && RAIN_CODES[code] && (p == null || p >= 40));
        if (wet) rd++;
        if ((s != null && s > 0.2) || (code != null && SNOW_CODES[code])) { sd++; sn += s || 0; }
        if (w != null) wd = wd == null ? w : Math.max(wd, w);
        if (u != null) uv = uv == null ? u : Math.max(uv, u);
        if (p != null) pp = pp == null ? p : Math.max(pp, p);
        if (days.length < 16) days.push([k, code == null ? -1 : code, tx == null ? null : Math.round(tx), tn == null ? null : Math.round(tn), p == null ? -1 : p, wet ? 1 : 0]);
      }
      if (!n) return null;
      var wx = { src: src === 'hist' ? 'hist' : 'fc', f: fetchedS || 0, n: n, lo: Math.round(lo * 10) / 10, hi: Math.round(hi * 10) / 10, rd: rd, sd: sd,
        sn: Math.round(sn * 10) / 10, wd: wd == null ? null : Math.round(wd), uv: uv == null ? null : Math.round(uv * 10) / 10, pp: pp, days: days };
      if (trip) { wx.ts = trip.s; wx.te = trip.e; wx.dk = destKey(trip.d); }
      return wx;
    }
    // Is the stored weather still about this trip (same dates and place)?
    function wxFits(trip) {
      var w = trip.wx;
      return !!(w && w.n && w.ts === trip.s && w.te === trip.e && w.dk === destKey(trip.d));
    }
    function wxFlags(wx, unit) {
      var f = {}, why = {}, fc = wx.src === 'fc', n = wx.n;
      if (wx.rd > 0) {
        f.rain = 1;
        // wet days counted from the model's rain totals can all sit under 50% odds: say "showers possible" then
        var likely = wx.pp == null || wx.pp >= 50, wd = likely ? 'Rain likely ' : 'Showers possible ';
        why.rain = fc ? (wx.rd >= n ? wd + 'every day' : wd + wx.rd + ' of ' + plural(n, 'day')) : 'Rained ' + wx.rd + ' of ' + n + ' days last year';
      }
      if (wx.sd > 0) { f.snow = 1; why.snow = fc ? 'Snow in the forecast' : 'It snowed then last year'; }
      if (wx.lo != null && wx.lo <= 14) { f.cool = 1; why.cool = (fc ? 'Lows of ' : 'Lows last year: ') + fmtT(wx.lo, unit); }
      if (wx.lo != null && wx.lo <= 5) { f.cold = 1; why.cold = why.cool; }
      if (wx.lo != null && wx.lo <= -2) { f.freeze = 1; why.freeze = why.cool; }
      if (wx.hi != null && wx.hi >= 28) { f.heat = 1; why.heat = (fc ? 'Highs of ' : 'Highs last year: ') + fmtT(wx.hi, unit); }
      if ((wx.uv != null && wx.uv >= 6) || (wx.hi != null && wx.hi >= 26)) { f.sun = 1; why.sun = wx.uv != null && wx.uv >= 6 ? 'UV index up to ' + Math.round(wx.uv) : 'Warm and sunny'; }
      if (wx.wd != null && wx.wd >= 40) { f.wind = 1; why.wind = 'Wind up to ' + (unit === 'F' ? Math.round(wx.wd * 0.621) + ' mph' : wx.wd + ' km/h'); }
      return { flags: f, why: why };
    }
    // What decides the weather items: the stored forecast / last year's data when it
    // fits the trip, else the seasonal guess. Tropical coordinates add 'tropic'.
    function wxInfo(trip, unit) {
      var info;
      if (wxFits(trip)) {
        var w = wxFlags(trip.wx, unit);
        info = { src: trip.wx.src, flags: w.flags, why: w.why, wx: trip.wx };
      } else info = seasonWx(trip);
      var c = climate(trip);
      if (c.cl === 't' && !info.flags.tropic) { info.flags.tropic = 1; info.why.tropic = 'Tropical destination'; }
      return info;
    }
    // Short chip text: "☔ 12–17° · rain 2 of 5 days".
    function wxLabel(trip, unit) {
      var info = wxInfo(trip, unit), f = info.flags, w = info.wx;
      var ic = f.snow ? '❄️' : f.rain ? '☔' : f.heat ? '🔥' : f.cold ? '🧣' : f.sun ? '☀️' : f.cool ? '🍂' : '⛅';
      if (w) {
        var t = fmtT0(w.lo, unit) + '–' + fmtT0(w.hi, unit);
        var bits = [t];
        if (w.sd) bits.push('snow');
        else if (w.rd) bits.push(w.src === 'fc' ? (w.pp == null || w.pp >= 50 ? 'rain ' : 'showers ') + w.rd + '/' + w.n + ' days' : 'wet ' + w.rd + '/' + w.n);
        return { icon: ic, text: bits.join(' · '), src: w.src, note: w.src === 'fc' ? 'Forecast' : 'Last year on these dates' };
      }
      return { icon: ic, text: info.label, src: 'season', note: 'Seasonal guess — no forecast yet' };
    }
    // What to fetch for a trip, if anything: the forecast covers today + 15 days;
    // further out, the same dates last year (at most a month of them).
    function wxPlan(trip, today) {
      if (!isKey(trip.s) || !isKey(trip.e) || trip.e < today) return null;
      var horizon = addDays(today, 15);
      if (trip.s <= horizon) return { kind: 'fc', from: maxK(trip.s, today), to: minK(trip.e, horizon) };
      return { kind: 'hist', from: shiftYear(trip.s, -1), to: shiftYear(minK(trip.e, addDays(trip.s, 30)), -1) };
    }
    function needsWx(trip, today, nowS) {
      var plan = wxPlan(trip, today);
      if (!plan) return false;
      if (!wxFits(trip) || trip.wx.src !== plan.kind) return true;
      return nowS - (trip.wx.f || 0) > (plan.kind === 'fc' ? 6 * 3600 : 7 * 86400);
    }

    // ---- generation context -----------------------------------------------------
    function ctx(trip, opts) {
      opts = opts || {};
      var n = nights(trip), c = counts(trip.p), types = {}, acts = {}, f = {};
      trip.ty.forEach(function (t) { types[t] = 1; });
      trip.ac.forEach(function (a) { acts[a] = 1; });
      var info = wxInfo(trip, opts.unit);
      f[trip.go] = 1;
      if (trip.in) f.intl = 1;
      if (trip.co) f.carry = 1; else f.bags = 1;
      if (trip.co && trip.go === 'fly') f.liq = 1;
      if (trip.ld) f.laundry = 1;
      if (n >= 1) f.night = 1;
      if (n >= 3) f.n3 = 1;
      if (n >= 5) f.n5 = 1;
      if (n >= 7) f.long = 1;
      if (c.k) f.kids = 1;
      if (c.b) f.baby = 1;
      if (types.business || acts.work) f.work = 1;
      if ((trip.co && n >= 5) || (trip.ld && n >= 7)) f.wash = 1;
      return {
        n: n, d: n + 1, A: c.a, K: c.k, B: c.b, P: c.a + c.k + c.b, PK: c.a + c.k,
        cap: trip.co ? 5 : trip.ld ? 7 : 14, laundry: !!trip.ld, carry: !!trip.co,
        types: types, acts: acts, f: f, wx: info.flags, why: info.why, wxSrc: info.src, kinds: c,
      };
    }
    // false, or why the rule applies: 'base' · 't' · 'a' · 'w:<flag>'
    function ruleMatch(r, c) {
      var i;
      if (r.x) for (i = 0; i < r.x.length; i++) if (!c.f[r.x[i]]) return false;
      if (r.nx) for (i = 0; i < r.nx.length; i++) if (c.f[r.nx[i]]) return false;
      if (r.nt) for (i = 0; i < r.nt.length; i++) if (c.types[r.nt[i]]) return false;
      if (r.nw) for (i = 0; i < r.nw.length; i++) if (c.wx[r.nw[i]]) return false;
      if (r.nc && c.f.carry) return false;
      if (r.per === 's' && r.k && !hasKind(c, r.k)) return false;
      if (!r.t && !r.a && !r.w) return 'base';
      if (r.t) for (i = 0; i < r.t.length; i++) if (c.types[r.t[i]]) return 't';
      if (r.a) for (i = 0; i < r.a.length; i++) if (c.acts[r.a[i]]) return 'a';
      if (r.w) for (i = 0; i < r.w.length; i++) if (c.wx[r.w[i]]) return 'w:' + r.w[i];
      return false;
    }
    function hasKind(c, kinds) {
      for (var i = 0; i < kinds.length; i++) if (c.kinds[kinds.charAt(i)]) return true;
      return false;
    }
    function ruleQty(r, c, p) {
      var q = typeof r.q === 'function' ? r.q(c, p) : r.q;
      q = Math.floor(+q);
      return isFinite(q) ? Math.max(0, Math.min(MAX_QTY, q)) : 1;
    }
    function ruleNotes(r, c) {
      var out = [];
      if (r.liq && c.f.liq) out.push('≤100 ml');
      if (r.nf && c.f.fly) out.push(r.nf);
      var tip = typeof r.tip === 'function' ? r.tip(c) : r.tip;
      if (tip) out.push(tip);
      return out;
    }
    function ruleOn(r, sug) { return sug && own(sug, r.id) ? !!sug[r.id].on : !r.off; }

    // Human-readable "when" of a rule (the Suggestions list).
    function ruleWhen(r) {
      var bits = [];
      (r.t || []).forEach(function (t) { if (TYPE[t]) bits.push(TYPE[t][1]); });
      (r.a || []).forEach(function (a) { if (ACT[a]) bits.push(ACT[a][1]); });
      (r.w || []).forEach(function (w) { if (RS && RS.WX[w]) bits.push(RS.WX[w][1].toLowerCase() + ' weather'); });
      var extra = { intl: 'abroad', fly: 'flying', drive: 'driving', train: 'by train', carry: 'carry-on only', bags: 'checked bags', liq: 'flying carry-on',
        laundry: 'with laundry', night: 'overnight', n3: '3+ nights', n5: '5+ nights', long: 'a week or more', work: 'work', wash: 'long or carry-on trips' };
      var x = (r.x || []).map(function (k) { return extra[k] || k; });
      var who = r.k === 'b' ? 'babies' : r.k === 'k' ? 'kids' : r.k === 'kb' ? 'kids & babies' : r.k === 'a' ? (r.per === 'p' ? 'each adult' : '') : '';
      var out = bits.length ? bits.join(', ') : 'Every trip';
      if (x.length) out += ' · ' + x.join(', ');
      if (r.per === 'p' && who) out += ' · ' + (who === 'each adult' ? who : 'each of the ' + who);
      else if (r.per === 'p') out += ' · per person';
      else if (who && who !== 'each adult') out += ' · with ' + who;
      return out;
    }

    // ---- generate: rules + templates → candidate items ---------------------------------
    // opts: { sug, tpls (all templates; the trip's picks and auto ones apply), unit }
    // → { items: [{ i, r, t, n, c, q, w, o, why, wf, notes }], ctx }
    function generate(trip, opts) {
      opts = opts || {};
      var c = ctx(trip, opts), out = [], byId = {}, seen = {};
      function push(g) {
        if (own(byId, g.i)) return;
        var key = lower(g.n) + '|' + g.w;
        if (own(seen, key)) return;
        seen[key] = 1; byId[g.i] = g; out.push(g);
      }
      function fromRule(r, m, kinds, nameOver, catOver, tplId) {
        var why = '', wf = '';
        if (m && m.indexOf('w:') === 0) { wf = m.slice(2); why = c.why[wf] || ''; }
        var notes = ruleNotes(r, c);
        if (r.per === 'p' || kinds) {
          var ks = kinds || r.k || 'ak';
          trip.p.forEach(function (p, pi) {
            if (ks.indexOf(p.k) === -1) return;
            var q = ruleQty(r, c, p);
            if (q > 0) push({ i: 'r.' + r.id + '.' + p.id, r: r.id, t: tplId || '', n: nameOver || r.n, c: catOver || r.c, q: q, w: p.id, o: r.i * 10 + pi, why: why, wf: wf, notes: notes });
          });
        } else {
          var q1 = ruleQty(r, c, null);
          if (q1 > 0) push({ i: 'r.' + r.id + '.s', r: r.id, t: tplId || '', n: nameOver || r.n, c: catOver || r.c, q: q1, w: '', o: r.i * 10, why: why, wf: wf, notes: notes });
        }
      }
      if (trip.sm) {
        rules().forEach(function (r) {
          if (!ruleOn(r, opts.sug)) return;
          var m = ruleMatch(r, c);
          if (m) fromRule(r, m, null, '', '', '');
        });
      }
      var tpls = (opts.tpls || []).filter(function (t) { return t.au || trip.tp.indexOf(t.id) !== -1; });
      tpls.forEach(function (tpl, ti) {
        tpl.it.forEach(function (x, xi) {
          var r = x.r ? rule(x.r) : null;
          var shared = x.p !== 'p';
          if (r) {
            if (!shared) fromRule(r, 'tpl', x.k || 'ak', x.n || '', x.c || '', tpl.id);
            else if (r.per !== 'p') fromRule(r, 'tpl', null, x.n || '', x.c || '', tpl.id);
            else {
              // A shared entry of a per-person suggestion: one item for the group.
              push({ i: 'r.' + r.id + '.s', r: r.id, t: tpl.id, n: x.n || r.n, c: x.c || r.c, q: Math.max(1, ruleQty(r, c, null)), w: '', o: r.i * 10, why: '', wf: '', notes: ruleNotes(r, c) });
            }
            return;
          }
          var name = cleanText(x.n, NAME_MAX);
          if (!name) return;
          var q = x.q || 1;
          if (x.sc) q = Math.max(1, Math.min(MAX_QTY, Math.round(q * Math.max(1, c.n))));
          var base = 't.' + tpl.id + '.' + slug(name) + '.', o = 30000 + ti * 1000 + xi * 10;
          if (shared) push({ i: base + 's', r: '', t: tpl.id, n: name, c: x.c || 'misc', q: q, w: '', o: o, why: '', wf: '', notes: [] });
          else {
            trip.p.forEach(function (p, pi) {
              if ((x.k || 'ak').indexOf(p.k) === -1) return;
              push({ i: base + p.id, r: '', t: tpl.id, n: name, c: x.c || 'misc', q: q, w: p.id, o: o + pi, why: '', wf: '', notes: [] });
            });
          }
        });
      });
      // A template entry of a suggestion keeps the suggestion's own (scaled)
      // quantity unless the template fixed one.
      tpls.forEach(function (tpl) {
        tpl.it.forEach(function (x) {
          if (!x.r || !x.q || !rule(x.r)) return;
          var fixed = Math.max(1, Math.min(MAX_QTY, x.sc ? Math.round(x.q * Math.max(1, c.n)) : x.q));
          out.forEach(function (g) { if (g.r === x.r && (x.p === 'p') === !!g.w) g.q = fixed; });
        });
      });
      return { items: out, ctx: c };
    }

    // Merge a fresh generation into the trip's items. New suggestions are added,
    // quantities follow unless edited by hand, and suggestions that no longer apply
    // go away unless they were checked, marked or edited. Items the user deleted
    // stay deleted. → { added, removed, updated } (ids)
    function applyGenerated(trip, gen, nowS) {
      var res = { added: [], removed: [], updated: [] }, want = {};
      gen.items.forEach(function (g) { want[g.i] = g; });
      gen.items.forEach(function (g) {
        var it = trip.it[g.i];
        if (it && it.d === 1) return;
        if (!it || it.d) {
          if (liveCount(trip) >= MAX_ITEMS) return;
          trip.it[g.i] = {
            i: g.i, r: g.r || '', t: g.t || '', n: g.r ? '' : g.n, c: g.r ? (g.c !== (rule(g.r) || {}).c ? g.c : '') : g.c,
            q: g.q, w: g.w, o: g.o, u: bump(it && it.u, nowS), s: '', su: it ? it.su || 0 : 0, g: 1, mq: 0, ue: 0, nt: '', d: 0,
          };
          if (g.r && g.n !== (rule(g.r) || {}).n) trip.it[g.i].n = g.n;
          res.added.push(g.i);
          return;
        }
        if (!it.mq && it.q !== g.q) { it.q = g.q; it.u = bump(it.u, nowS); res.updated.push(g.i); }
      });
      Object.keys(trip.it).forEach(function (id) {
        var it = trip.it[id];
        if (it.d || !it.g || own(want, id)) return;
        if (it.s || it.mq || it.ue) return;
        trip.it[id] = { i: id, d: 2, u: bump(it.u, nowS), s: '', su: it.su || 0 };
        res.removed.push(id);
      });
      return res;
    }
    function liveCount(trip) { var n = 0; for (var k in trip.it) if (own(trip.it, k) && !trip.it[k].d) n++; return n; }

    // Notes for the rows: the generation's why / notes by item id.
    function annotate(trip, opts) {
      var gen = generate(trip, opts), map = {};
      gen.items.forEach(function (g) { map[g.i] = { why: g.why, wf: g.wf, notes: g.notes }; });
      return map;
    }

    // ---- trips --------------------------------------------------------------------
    function newTrip(f, id, nowS, today) {
      var s = isKey(f.s) ? f.s : addDays(today, 7), e = isKey(f.e) && f.e >= s ? f.e : addDays(s, 3);
      if (diffDays(e, s) > MAX_NIGHTS) e = addDays(s, MAX_NIGHTS);
      var t = {
        id: id, u: nowS, c: nowS, nm: cleanText(f.nm, TRIP_NAME_MAX), d: normDest(f.d), s: s, e: e,
        p: Array.isArray(f.p) && f.p.length ? f.p.slice(0, MAX_PPL) : makeTravelers({ a: 1 }),
        ty: listOf(f.ty, function (x) { return own(TYPE, x); }), ac: listOf(f.ac, function (x) { return own(ACT, x); }),
        go: GOS.indexOf(f.go) !== -1 ? f.go : 'fly', co: !!f.co, ld: !!f.ld, in: !!f.in,
        cl: CLIMATES.indexOf(f.cl) !== -1 ? f.cl : 'auto', sm: f.sm !== false, tp: listOf(f.tp, function (x) { return ID_RE.test(x); }),
        wx: null, it: {},
      };
      return t;
    }
    function updateTrip(trip, f, nowS) {
      if (f.nm != null) trip.nm = cleanText(f.nm, TRIP_NAME_MAX);
      if (f.d !== undefined) {
        var nd = normDest(f.d);
        trip.d = nd;
      }
      if (isKey(f.s)) trip.s = f.s;
      if (isKey(f.e)) trip.e = f.e;
      if (trip.e < trip.s) trip.e = trip.s;
      if (diffDays(trip.e, trip.s) > MAX_NIGHTS) trip.e = addDays(trip.s, MAX_NIGHTS);
      if (Array.isArray(f.p) && f.p.length) trip.p = f.p.slice(0, MAX_PPL);
      if (f.ty) trip.ty = listOf(f.ty, function (x) { return own(TYPE, x); });
      if (f.ac) trip.ac = listOf(f.ac, function (x) { return own(ACT, x); });
      if (GOS.indexOf(f.go) !== -1) trip.go = f.go;
      if (f.co != null) trip.co = !!f.co;
      if (f.ld != null) trip.ld = !!f.ld;
      if (f.in != null) trip.in = !!f.in;
      if (CLIMATES.indexOf(f.cl) !== -1) trip.cl = f.cl;
      if (f.sm != null) trip.sm = !!f.sm;
      if (f.tp) trip.tp = listOf(f.tp, function (x) { return ID_RE.test(x); });
      trip.u = bump(trip.u, nowS);
    }
    function normDest(d) {
      if (typeof d === 'string') d = { n: d };
      if (!isObj(d)) return null;
      var n = cleanText(d.n, 80);
      if (!n) return null;
      var o = { n: n }, lat = num(d.lat, -90, 90), lon = num(d.lon, -180, 180);
      if (lat != null && lon != null) { o.lat = Math.round(lat * 1e4) / 1e4; o.lon = Math.round(lon * 1e4) / 1e4; }
      var cc = typeof d.cc === 'string' && /^[A-Za-z]{2}$/.test(d.cc) ? d.cc.toUpperCase() : '';
      if (cc) o.cc = cc;
      var ct = cleanText(d.ct, 60);
      if (ct) o.ct = ct;
      return o;
    }
    function tripName(trip) { return trip.nm || (trip.d && trip.d.n) || 'Trip'; }
    function findTrip(st, id) { for (var i = 0; i < st.trips.length; i++) if (st.trips[i].id === id) return st.trips[i]; return null; }
    function removeTrip(st, id, nowS) {
      st.trips = st.trips.filter(function (t) { return t.id !== id; });
      st.gone[id] = bump(st.gone[id], nowS);
    }
    // Upcoming (soonest first), then past (latest first).
    function sortTrips(list, today) {
      return list.slice().sort(function (a, b) {
        var pa = a.e < today, pb = b.e < today;
        if (pa !== pb) return pa ? 1 : -1;
        if (pa) return a.s < b.s ? 1 : a.s > b.s ? -1 : (a.id < b.id ? -1 : 1);
        return a.s < b.s ? -1 : a.s > b.s ? 1 : (a.id < b.id ? -1 : 1);
      });
    }

    // ---- items ----------------------------------------------------------------------
    function resolveName(it) { var r = it.r && rule(it.r); return it.n || (r && r.n) || humanize(it.r || it.i); }
    function resolveCat(it) {
      var c = it.c || (it.r && rule(it.r) ? rule(it.r).c : '');
      return own(CATI, c) ? c : 'misc';
    }
    function humanize(id) {
      var s = String(id || 'item').replace(/^[rt]\./, '').split('.')[0].replace(/[-_]+/g, ' ');
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    function liveItems(trip) {
      var out = [];
      for (var k in trip.it) if (own(trip.it, k) && !trip.it[k].d) out.push(trip.it[k]);
      return out;
    }
    function setStatus(trip, id, st, nowS) {
      var it = trip.it[id];
      if (!it || it.d || STATUSES.indexOf(st) === -1) return false;
      it.s = st;
      it.su = bump(it.su, nowS);
      return true;
    }
    // Tap: to pack / to buy → packed; packed → to pack. Left-out stays left out.
    function toggle(trip, id, nowS) {
      var it = trip.it[id];
      if (!it || it.d) return null;
      var st = it.s === 'p' ? '' : 'p';
      setStatus(trip, id, st, nowS);
      return st;
    }
    function maxOrder(trip, cat) {
      var m = -10;
      liveItems(trip).forEach(function (it) { if (resolveCat(it) === cat && it.o > m) m = it.o; });
      return m;
    }
    function addItem(trip, f, id, nowS) {
      if (liveCount(trip) >= MAX_ITEMS) return null;
      var name = cleanText(f.n, NAME_MAX);
      if (!name) return null;
      var cat = own(CATI, f.c) ? f.c : guessCat(name);
      var w = f.w && traveler(trip, f.w) ? f.w : '';
      var it = { i: id, r: '', t: '', n: name, c: cat, q: clampInt(f.q, 1, MAX_QTY, 1), w: w, o: Math.floor(maxOrder(trip, cat)) + 10,
        u: nowS, s: STATUSES.indexOf(f.s) !== -1 ? f.s : '', su: f.s ? nowS : 0, g: 0, mq: 0, ue: 1, nt: cleanText(f.nt, NOTE_MAX), d: 0 };
      trip.it[id] = it;
      return it;
    }
    function editItem(trip, id, f, nowS) {
      var it = trip.it[id];
      if (!it || it.d) return false;
      var changed = false;
      if (f.n != null) {
        var name = cleanText(f.n, NAME_MAX);
        if (name && name !== resolveName(it)) {
          var r = it.r && rule(it.r);
          it.n = r && r.n === name ? '' : name; it.ue = 1; changed = true;
        }
      }
      if (f.c != null && own(CATI, f.c) && f.c !== resolveCat(it)) {
        var r2 = it.r && rule(it.r);
        it.c = r2 && r2.c === f.c ? '' : f.c;
        it.o = Math.floor(maxOrder(trip, f.c)) + 10;
        it.ue = 1; changed = true;
      }
      if (f.q != null) {
        var q = clampInt(f.q, 1, MAX_QTY, it.q);
        if (q !== it.q) { it.q = q; it.mq = 1; changed = true; }
      }
      if (f.w != null) {
        var w = f.w && traveler(trip, f.w) ? f.w : '';
        if (w !== it.w) { it.w = w; it.ue = 1; changed = true; }
      }
      if (f.nt != null) {
        var nt = cleanText(f.nt, NOTE_MAX);
        if (nt !== (it.nt || '')) { it.nt = nt; it.ue = 1; changed = true; }
      }
      if (changed) it.u = bump(it.u, nowS);
      return changed;
    }
    function deleteItem(trip, id, nowS) {
      var it = trip.it[id];
      if (!it || it.d) return false;
      trip.it[id] = { i: id, d: 1, u: bump(it.u, nowS), s: '', su: it.su || 0 };
      return true;
    }
    // Uncheck everything (statuses back to "to pack"; "to buy" / "leave out" stay).
    function resetChecks(trip, nowS) {
      var n = 0;
      liveItems(trip).forEach(function (it) { if (it.s === 'p') { it.s = ''; it.su = bump(it.su, nowS); n++; } });
      return n;
    }
    // Move `id` to position `to` among `ids` (one category's items in shown
    // order): only the moved item gets a new order key, unless the gap is used up.
    function moveItem(trip, id, ids, to, nowS) {
      var it = trip.it[id];
      if (!it || it.d) return false;
      var list = ids.filter(function (x) { return x !== id && trip.it[x] && !trip.it[x].d; });
      to = Math.max(0, Math.min(list.length, to));
      var prev = to > 0 ? trip.it[list[to - 1]] : null, next = to < list.length ? trip.it[list[to]] : null;
      var o;
      if (prev && next) o = (prev.o + next.o) / 2;
      else if (prev) o = prev.o + 10;
      else if (next) o = next.o - 10;
      else o = 0;
      if (prev && next && !(next.o - prev.o > 0.002)) {
        list.splice(to, 0, id);
        list.forEach(function (x, i) { var t = trip.it[x]; if (t.o !== i * 10) { t.o = i * 10; t.u = bump(t.u, nowS); } });
        return true;
      }
      o = round4(o);
      if (o === it.o) return false;
      it.o = o;
      it.u = bump(it.u, nowS);
      return true;
    }
    function itemMatches(it, who, show) {
      var w = it.w;
      if (who === 's' && w) return false;
      if (who && who !== 's' && w !== who) return false;
      if (show === 'todo' && (it.s === 'p' || it.s === 'x')) return false;
      if (show === 'buy' && it.s !== 'b') return false;
      return true;
    }
    // The checklist, by category. → { cats: [{ id, label, icon, items, done, total, buy, out }], done, total, buy, out }
    function view(trip, who, show) {
      var by = {}, res = { cats: [], done: 0, total: 0, buy: 0, out: 0 };
      liveItems(trip).forEach(function (it) {
        var w = it.w && traveler(trip, it.w) ? it.w : '';
        var v = { i: it.i, r: it.r, name: resolveName(it), cat: resolveCat(it), q: it.q, w: w, s: it.s, o: it.o, nt: it.nt || '', g: it.g };
        if (!itemMatches(v, who, show)) return;
        (by[v.cat] || (by[v.cat] = [])).push(v);
      });
      CATS.forEach(function (c) {
        var list = by[c.id];
        if (!list || !list.length) return;
        list.sort(function (a, b) { return a.o - b.o || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0); });
        var g = { id: c.id, label: c.label, icon: c.icon, items: list, done: 0, total: 0, buy: 0, out: 0 };
        list.forEach(function (v) {
          if (v.s === 'x') { g.out++; return; }
          g.total++;
          if (v.s === 'p') g.done++;
          if (v.s === 'b') g.buy++;
        });
        res.cats.push(g);
        if (c.id !== 'house') { res.done += g.done; res.total += g.total; }
        res.buy += g.buy; res.out += g.out;
      });
      return res;
    }
    function progress(trip, who) {
      var v = view(trip, who || '', 'all');
      return { done: v.done, total: v.total, buy: v.buy, out: v.out, pct: v.total ? v.done / v.total : 0 };
    }

    // A category for a typed item: keywords, then the built-in suggestions' names.
    var GUESS = [
      ['tech', /charg|cable|adapter|laptop|camera|headphone|earbud|phone|kindle|e-?reader|tablet|ipad|batter|power ?bank|usb|drone|console|speaker|tripod|gopro|lens/],
      ['docs', /passport|ticket|visa|licen[cs]e|wallet|cash|money|insurance|\bid\b|boarding|reservation|itinerary|card/],
      ['baby', /diaper|nappy|pacifier|onesie|stroller|formula|bib\b|bibs|crib|swaddle/],
      ['health', /pills?\b|meds?\b|medic|vitamin|bandage|plaster|first.?aid|inhaler|aspirin|ibuprofen|tylenol|allerg|thermometer|epipen/],
      ['toiletries', /repellent|bug spray|mosquito|shampoo|soap|tooth|deodorant|razor|lotion|cream|comb|brush|makeup|perfume|cologne|sunscreen|floss|lip|contacts|hair|nail|tweezer|tampon|pad\b/],
      ['clothes', /shirt|tee\b|pants|jeans|dress|sock|jacket|coat|shoe|boot|sandal|hat\b|cap\b|sweater|hoodie|shorts|skirt|underwear|bra\b|tie\b|belt|scarf|glove|pajama|swimsuit|bikini|trunks|leggings|blazer|suit\b|vest|cardigan|sneaker/],
      ['kids', /toy|crayon|lego|puzzle|coloring|stuffed|teddy|kids?\b/],
      ['gear', /tent|stove|rope|goggles|board|racket|ball|rod\b|bike|helmet|mat\b|snorkel|fins|wetsuit|skis?\b|poles|harness|binocular|towel|warmers?\b|heat ?packs?|thermos|flask|headlamp|flashlight|lantern|carabiner|cooler/],
      ['travel', /snack|pillow|book|magazine|gum|mints|water bottle|neck|eye mask|earplug|luggage|cooler/],
      ['house', /lock |plants?|trash|thermostat|mail|unplug|lights?|oven|fridge|alarm/],
    ];
    function guessCat(name) {
      var s = lower(name), i;
      for (i = 0; i < GUESS.length; i++) if (GUESS[i][1].test(s)) return GUESS[i][0];
      // the last word is usually the thing itself ("hand warmers", "beach towel"): try it first
      var words = s.split(/[^a-z0-9]+/).filter(function (w) { return w.length > 3; }).reverse();
      // best-matching suggestion name: whole words count double ("glasses" → Glasses & case, not Sunglasses),
      // the last word a little extra ("camp pillow" → Camp pillow, "hand warmers" not → hand cream)
      var rs = rules(), res = words.map(function (w) { return new RegExp('\\b' + w + '\\b'); }), best = null, top = 0;
      for (i = 0; i < rs.length; i++) {
        var rn = lower(rs[i].n), sc = 0;
        for (var j = 0; j < words.length; j++) {
          var m = res[j].test(rn) ? 2 : rn.indexOf(words[j]) !== -1 ? 1 : 0;
          if (m) sc += m + (j === 0 ? 0.5 : 0);
        }
        if (sc > top) { top = sc; best = rs[i]; }
      }
      return best ? best.c : 'misc';
    }

    // ---- templates --------------------------------------------------------------------
    // Save a trip's list (everything but "leave out") as a reusable template. Items
    // from built-in suggestions keep their rule (quantities re-scale on use);
    // per-traveler copies fold into one entry with the traveler kinds that had it.
    function makeTemplate(trip, name, id, nowS) {
      var groups = {}, order = [];
      liveItems(trip).forEach(function (it) {
        if (it.s === 'x') return;
        var r = it.r && rule(it.r), nm = resolveName(it), cat = resolveCat(it);
        var key = (r ? 'r:' + r.id : 'n:' + lower(nm)) + '|' + cat;
        var g = groups[key];
        if (!g) {
          g = groups[key] = { r: r ? r.id : '', n: r ? (it.n || '') : nm, c: r ? (cat !== r.c ? cat : '') : cat, q: r && !it.mq ? 0 : it.q, kinds: {}, shared: false, o: it.o, ci: CATI[cat] };
          order.push(key);
        }
        var p = it.w && traveler(trip, it.w);
        if (p) g.kinds[p.k] = 1; else g.shared = true;
        if (!(r && !it.mq) && it.q > g.q) g.q = it.q;
      });
      var items = order.map(function (k) { return groups[k]; }).sort(function (a, b) { return a.ci - b.ci || a.o - b.o; }).slice(0, MAX_TPL_ITEMS);
      return {
        id: id, nm: cleanText(name, TRIP_NAME_MAX) || tripName(trip), u: nowS, au: false, ty: trip.ty.slice(), ac: trip.ac.slice(),
        it: items.map(function (g) {
          var ks = ['a', 'k', 'b'].filter(function (k) { return g.kinds[k]; }).join('');
          var x = { p: ks && !g.shared ? 'p' : ks ? 'p' : 's', k: ks || '' };
          if (g.shared && ks) { x.p = 's'; x.k = ''; }
          if (g.r) x.r = g.r;
          if (g.n) x.n = g.n;
          if (g.c) x.c = g.c;
          if (g.q) x.q = g.q;
          return normTplItem(x);
        }).filter(Boolean),
      };
    }
    function normTplItem(x) {
      if (!isObj(x)) return null;
      var r = typeof x.r === 'string' && /^[a-z0-9-]{1,30}$/.test(x.r) ? x.r : '';
      var n = cleanText(x.n, NAME_MAX);
      if (!r && !n) return null;
      var o = { p: x.p === 'p' ? 'p' : 's', k: typeof x.k === 'string' ? ['a', 'k', 'b'].filter(function (k) { return x.k.indexOf(k) !== -1; }).join('') : '' };
      if (o.p === 'p' && !o.k) o.k = 'ak';
      if (o.p === 's') o.k = '';
      if (r) o.r = r;
      if (n) o.n = n;
      if (typeof x.c === 'string' && own(CATI, x.c)) o.c = x.c;
      var q = clampInt(x.q, 0, MAX_QTY, 0);
      if (q) o.q = q;
      if (flag(x.sc) && q) o.sc = 1;
      return o;
    }
    function tplItemName(x) { var r = x.r && rule(x.r); return x.n || (r && r.n) || humanize(x.r); }
    function tplItemCat(x) { var r = x.r && rule(x.r); var c = x.c || (r && r.c) || 'misc'; return own(CATI, c) ? c : 'misc'; }
    function findTpl(st, id) { for (var i = 0; i < st.tpls.length; i++) if (st.tpls[i].id === id) return st.tpls[i]; return null; }
    function removeTpl(st, id, nowS) {
      st.tpls = st.tpls.filter(function (t) { return t.id !== id; });
      st.gone[id] = bump(st.gone[id], nowS);
      st.trips.forEach(function (t) { var i = t.tp.indexOf(id); if (i !== -1) t.tp.splice(i, 1); });
    }
    function setSug(st, id, on, nowS) { st.sug[id] = { on: !!on, u: bump(st.sug[id] && st.sug[id].u, nowS) }; }

    // ---- normalize / serialize ------------------------------------------------------------
    function emptyState() { return { trips: [], tpls: [], sug: {}, gone: {} }; }
    // Items are stored compactly: a suggestion's id says its rule and traveler
    // ('r.<rule>.<t1|s>'), so those are only written when they differ; generated
    // items are the ones with an 'r.' / 't.' id; edit times are seconds after
    // the trip's creation (`base`).
    var RID_RE = /^r\.([a-z0-9-]{1,30})\.(t\d{1,3}|s)$/;
    function normItem(r, nowS, base) {
      if (!isObj(r) || typeof r.i !== 'string' || !ID_RE.test(r.i)) return null;
      base = base || 0;
      var u = r.u == null ? base : ts(base + (+r.u || 0)), su = r.su ? ts(base + (+r.su || 0)) : 0;
      var d = r.d === 1 || r.d === 2 ? r.d : 0;
      if (d) {
        if (u && nowS && u < nowS - ITEM_GONE_KEEP) return null;
        return { i: r.i, d: d, u: u, s: '', su: su };
      }
      var m = RID_RE.exec(r.i);
      var rid = typeof r.r === 'string' && /^[a-z0-9-]{1,30}$/.test(r.r) ? r.r : m ? m[1] : '';
      var w = typeof r.w === 'string' ? r.w : m && m[2] !== 's' ? m[2] : '';
      var it = {
        i: r.i, r: rid, t: typeof r.t === 'string' && ID_RE.test(r.t) ? r.t : '', n: cleanText(r.n, NAME_MAX),
        c: typeof r.c === 'string' && /^[a-z]{1,12}$/.test(r.c) ? r.c : '', q: clampInt(r.q, 1, MAX_QTY, 1),
        w: /^t\d{1,3}$/.test(w) ? w : '', o: typeof r.o === 'number' && isFinite(r.o) ? round4(r.o) : 0,
        u: u, s: STATUSES.indexOf(r.s) !== -1 ? r.s : '', su: su, g: /^[rt]\./.test(r.i) ? 1 : 0, mq: flag(r.mq) ? 1 : 0, ue: flag(r.ue) ? 1 : 0,
        nt: cleanText(r.nt, NOTE_MAX), d: 0,
      };
      if (!it.r && !it.n) it.n = 'Item';
      return it;
    }
    function normWx(w) {
      if (!isObj(w)) return null;
      var n = clampInt(w.n, 0, 40, 0), lo = num(w.lo, -90, 70), hi = num(w.hi, -90, 70);
      if (!n || lo == null || hi == null) return null;
      var o = { src: w.src === 'hist' ? 'hist' : 'fc', f: ts(w.f), n: n, lo: lo, hi: hi, rd: clampInt(w.rd, 0, 40, 0), sd: clampInt(w.sd, 0, 40, 0),
        sn: num(w.sn, 0, 9999) || 0, wd: num(w.wd, 0, 500), uv: num(w.uv, 0, 30), pp: num(w.pp, 0, 100), days: [] };
      if (isKey(w.ts)) o.ts = w.ts;
      if (isKey(w.te)) o.te = w.te;
      o.dk = typeof w.dk === 'string' && /^-?\d+\.\d\d,-?\d+\.\d\d$/.test(w.dk) ? w.dk : '';
      if (Array.isArray(w.days)) {
        w.days.slice(0, 16).forEach(function (d) {
          if (!Array.isArray(d) || !isKey(d[0])) return;
          o.days.push([d[0], clampInt(d[1], -1, 99, -1), num(d[2], -90, 70), num(d[3], -90, 70), clampInt(d[4], -1, 100, -1), d[5] ? 1 : 0]);
        });
      }
      return o;
    }
    function normTrip(r, nowS, today) {
      if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
      var s = isKey(r.s) ? r.s : today, e = isKey(r.e) && r.e >= s ? r.e : s;
      if (diffDays(e, s) > MAX_NIGHTS) e = addDays(s, MAX_NIGHTS);
      var p = [], seen = {};
      (Array.isArray(r.p) ? r.p : []).forEach(function (x) {
        if (p.length >= MAX_PPL) return;
        var id = Array.isArray(x) ? x[0] : isObj(x) ? x.id : null, n = Array.isArray(x) ? x[1] : isObj(x) ? x.n : '', k = Array.isArray(x) ? x[2] : isObj(x) ? x.k : '';
        if (typeof id !== 'string' || !/^t\d{1,3}$/.test(id) || own(seen, id)) return;
        seen[id] = 1;
        k = own(KINDS, k) ? k : 'a';
        p.push({ id: id, n: cleanText(n, 24) || KINDS[k], k: k });
      });
      if (!p.length) p.push({ id: 't1', n: 'Adult 1', k: 'a' });
      var t = {
        id: r.id, u: ts(r.u), c: ts(r.c), nm: cleanText(r.nm, TRIP_NAME_MAX), d: normDest(r.d), s: s, e: e, p: p,
        ty: listOf(r.ty, function (x) { return own(TYPE, x); }), ac: listOf(r.ac, function (x) { return own(ACT, x); }),
        go: GOS.indexOf(r.go) !== -1 ? r.go : 'fly', co: flag(r.co), ld: flag(r.ld), in: flag(r.in),
        cl: CLIMATES.indexOf(r.cl) !== -1 ? r.cl : 'auto', sm: r.sm == null ? true : flag(r.sm),
        tp: listOf(r.tp, function (x) { return ID_RE.test(x); }), wx: normWx(r.wx), it: {},
      };
      var list = Array.isArray(r.it) ? r.it : isObj(r.it) ? Object.keys(r.it).map(function (k) { return r.it[k]; }) : [];
      var live = 0;
      for (var i = 0; i < list.length && i < MAX_ITEMS * 3; i++) {
        var it = normItem(list[i], nowS, t.c);
        if (!it) continue;
        var prev = own(t.it, it.i) ? t.it[it.i] : null;
        if (prev) { t.it[it.i] = mergeItem(prev, it); continue; }
        if (!it.d && live >= MAX_ITEMS) continue;
        if (!it.d) live++;
        t.it[it.i] = it;
      }
      return t;
    }
    function normTpl(r, nowS) {
      if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
      var items = (Array.isArray(r.it) ? r.it : []).slice(0, MAX_TPL_ITEMS).map(normTplItem).filter(Boolean);
      return {
        id: r.id, nm: cleanText(r.nm, TRIP_NAME_MAX) || 'Template', u: ts(r.u), au: flag(r.au),
        ty: listOf(r.ty, function (x) { return own(TYPE, x); }), ac: listOf(r.ac, function (x) { return own(ACT, x); }), it: items,
      };
    }
    function normalize(raw, nowS, today) {
      var out = emptyState(), k, i;
      today = today || localKey();
      if (!isObj(raw)) return out;
      if (isObj(raw.gone)) {
        for (k in raw.gone) {
          if (!own(raw.gone, k) || !ID_RE.test(k)) continue;
          var g = ts(raw.gone[k]);
          if (g && (!nowS || g >= nowS - GONE_KEEP)) out.gone[k] = g;
        }
      }
      var seen = {};
      (Array.isArray(raw.trips) ? raw.trips : []).slice(0, MAX_TRIPS * 2).forEach(function (x) {
        var t = normTrip(x, nowS, today);
        if (!t || (own(out.gone, t.id) && out.gone[t.id] >= t.u)) return;
        if (own(seen, t.id)) { out.trips[seen[t.id]] = mergeTrip(out.trips[seen[t.id]], t); return; }
        seen[t.id] = out.trips.length;
        out.trips.push(t);
      });
      out.trips = capTrips(out.trips, today);
      seen = {};
      (Array.isArray(raw.tpls) ? raw.tpls : []).slice(0, MAX_TPLS * 2).forEach(function (x) {
        var t = normTpl(x, nowS);
        if (!t || (own(out.gone, t.id) && out.gone[t.id] >= t.u)) return;
        if (own(seen, t.id)) { if (t.u > out.tpls[seen[t.id]].u) out.tpls[seen[t.id]] = t; return; }
        seen[t.id] = out.tpls.length;
        out.tpls.push(t);
      });
      out.tpls.sort(byTpl);
      if (out.tpls.length > MAX_TPLS) out.tpls.length = MAX_TPLS;
      if (isObj(raw.sug)) {
        for (k in raw.sug) {
          if (!own(raw.sug, k) || !/^[a-z0-9-]{1,30}$/.test(k)) continue;
          var v = raw.sug[k], on, u;
          if (Array.isArray(v)) { on = flag(v[0]); u = ts(v[1]); }
          else if (isObj(v)) { on = flag(v.on); u = ts(v.u); }
          else continue;
          out.sug[k] = { on: on, u: u };
        }
      }
      for (i = 0; i < out.trips.length; i++) out.trips[i].tp = out.trips[i].tp.filter(function (id) { return !own(out.gone, id); });
      return out;
    }
    function byTpl(a, b) { var x = a.nm.toLowerCase(), y = b.nm.toLowerCase(); return x < y ? -1 : x > y ? 1 : (a.id < b.id ? -1 : 1); }
    // Too many trips: drop the oldest past ones first.
    function capTrips(list, today) {
      list = sortTrips(list, today);
      if (list.length > MAX_TRIPS) list.length = MAX_TRIPS;
      return list;
    }

    function serItem(it, base) {
      var o = { i: it.i };
      if (it.u !== base) o.u = it.u - base;
      if (it.d) {
        o.d = it.d;
        if (it.su) o.su = it.su - base;
        return o;
      }
      var m = RID_RE.exec(it.i);
      if (it.r && !(m && m[1] === it.r)) o.r = it.r;
      if (it.t) o.t = it.t;
      if (it.n) o.n = it.n;
      if (it.c) o.c = it.c;
      o.q = it.q;
      if (m ? it.w !== (m[2] === 's' ? '' : m[2]) : it.w) o.w = it.w;
      o.o = it.o;
      if (it.s) o.s = it.s;
      if (it.su) o.su = it.su - base;
      if (it.mq) o.mq = 1;
      if (it.ue) o.ue = 1;
      if (it.nt) o.nt = it.nt;
      return o;
    }
    function serTrip(t) {
      var o = { id: t.id, u: t.u, c: t.c };
      if (t.nm) o.nm = t.nm;
      if (t.d) o.d = t.d;
      o.s = t.s; o.e = t.e;
      o.p = t.p.map(function (p) { return [p.id, p.n, p.k]; });
      o.ty = t.ty.slice(); o.ac = t.ac.slice(); o.go = t.go;
      if (t.co) o.co = 1;
      if (t.ld) o.ld = 1;
      if (t.in) o.in = 1;
      if (t.cl !== 'auto') o.cl = t.cl;
      o.sm = t.sm ? 1 : 0;
      if (t.tp.length) o.tp = t.tp.slice();
      if (t.wx) o.wx = t.wx;
      o.it = Object.keys(t.it).sort().map(function (k) { return serItem(t.it[k], t.c); });
      return o;
    }
    function serTpl(t) { return { id: t.id, nm: t.nm, u: t.u, au: t.au ? 1 : 0, ty: t.ty.slice(), ac: t.ac.slice(), it: t.it.map(function (x) { return x; }) }; }
    function serialize(st) {
      var sug = {};
      Object.keys(st.sug).sort().forEach(function (k) { sug[k] = [st.sug[k].on ? 1 : 0, st.sug[k].u]; });
      var trips = st.trips.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      var tpls = st.tpls.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      return { v: 1, trips: trips.map(serTrip), tpls: tpls.map(serTpl), sug: sug, gone: sortObj(st.gone) };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }

    // ---- merge: per item (content and status separately), per trip, per template ------
    function itemContentKey(it) { return JSON.stringify([it.d, it.r, it.t, it.n, it.c, it.q, it.w, it.o, it.g, it.mq, it.ue, it.nt]); }
    function cloneItem(it) { var c = {}; for (var k in it) if (own(it, k)) c[k] = it[k]; return c; }
    function newer(a, b, ta, tb, key) {
      if (ta !== tb) return ta > tb ? a : b;
      return key(a) >= key(b) ? a : b;
    }
    function mergeItem(a, b) {
      var c = newer(a, b, a.u || 0, b.u || 0, itemContentKey);
      var s = newer(a, b, a.su || 0, b.su || 0, function (x) { return x.s || ''; });
      var out = cloneItem(c);
      if (out.d) {
        // Checked (or marked) after it was deleted: it comes back.
        var other = c === a ? b : a;
        if (!other.d && (other.su || 0) > out.u) out = cloneItem(other);
        else { out.s = ''; out.su = Math.max(a.su || 0, b.su || 0); return out; }
      }
      out.s = s.d ? '' : s.s || '';
      out.su = s.su || 0;
      return out;
    }
    function tripSettingsKey(t) { return JSON.stringify([t.nm, t.d, t.s, t.e, t.p, t.ty, t.ac, t.go, t.co, t.ld, t.in, t.cl, t.sm, t.tp]); }
    function mergeTrip(a, b) {
      var base = newer(a, b, a.u, b.u, tripSettingsKey);
      var t = {};
      for (var k in base) if (own(base, k)) t[k] = base[k];
      t.p = base.p.map(function (p) { return { id: p.id, n: p.n, k: p.k }; });
      t.ty = base.ty.slice(); t.ac = base.ac.slice(); t.tp = base.tp.slice();
      t.c = Math.min(a.c || b.c, b.c || a.c);
      var wa = a.wx, wb = b.wx;
      t.wx = !wa ? wb : !wb ? wa : newer(wa, wb, wa.f || 0, wb.f || 0, function (w) { return JSON.stringify(w); });
      t.it = {};
      var ids = {};
      Object.keys(a.it).forEach(function (x) { ids[x] = 1; });
      Object.keys(b.it).forEach(function (x) { ids[x] = 1; });
      Object.keys(ids).forEach(function (id) {
        var x = own(a.it, id) ? a.it[id] : null, y = own(b.it, id) ? b.it[id] : null;
        t.it[id] = x && y ? mergeItem(x, y) : cloneItem(x || y);
      });
      return t;
    }
    function merge(local, remote, today) {
      var out = emptyState(), k;
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      var L = {}, R = {}, ids = [];
      local.trips.forEach(function (t) { L[t.id] = t; ids.push(t.id); });
      remote.trips.forEach(function (t) { R[t.id] = t; if (!own(L, t.id)) ids.push(t.id); });
      ids.forEach(function (id) {
        var a = own(L, id) ? L[id] : null, b = own(R, id) ? R[id] : null;
        var t = a && b ? mergeTrip(a, b) : mergeTrip(a || b, a || b);
        if (own(out.gone, id) && out.gone[id] >= t.u) return;
        out.trips.push(t);
      });
      out.trips = capTrips(out.trips, today || localKey());
      var TL = {}, TR = {}, tids = [];
      local.tpls.forEach(function (t) { TL[t.id] = t; tids.push(t.id); });
      remote.tpls.forEach(function (t) { TR[t.id] = t; if (!own(TL, t.id)) tids.push(t.id); });
      tids.forEach(function (id) {
        var a = own(TL, id) ? TL[id] : null, b = own(TR, id) ? TR[id] : null;
        var t = a && b ? newer(a, b, a.u, b.u, function (x) { return JSON.stringify(serTpl(x)); }) : a || b;
        if (own(out.gone, id) && out.gone[id] >= t.u) return;
        out.tpls.push(cloneTpl(t));
      });
      out.tpls.sort(byTpl);
      if (out.tpls.length > MAX_TPLS) out.tpls.length = MAX_TPLS;
      [local.sug, remote.sug].forEach(function (sg) {
        for (k in sg) {
          if (!own(sg, k)) continue;
          var cur = out.sug[k], v = sg[k];
          if (!cur || v.u > cur.u || (v.u === cur.u && v.on && !cur.on)) out.sug[k] = { on: v.on, u: v.u };
        }
      });
      out.trips.forEach(function (t) { t.tp = t.tp.filter(function (id) { return !own(out.gone, id); }); });
      return out;
    }
    function cloneTpl(t) { return { id: t.id, nm: t.nm, u: t.u, au: t.au, ty: t.ty.slice(), ac: t.ac.slice(), it: t.it.map(function (x) { var c = {}; for (var k in x) if (own(x, k)) c[k] = x[k]; return c; }) }; }

    // ---- export ----------------------------------------------------------------------------
    function mdEsc(s) { return String(s).replace(/([\\`*_[\]])/g, '\\$1').replace(/^([#>+-])/, '\\$1'); }
    function whoName(trip, w) { var p = w && traveler(trip, w); return p ? p.n : ''; }
    function metaLines(trip, today, unit) {
      var bits = [travelersLabel(trip.p)];
      var ty = trip.ty.map(function (t) { return TYPE[t] ? TYPE[t][1] : t; });
      if (ty.length) bits.push(ty.join(', '));
      var how = { fly: 'Flying', drive: 'Driving', train: 'By train' }[trip.go] + (trip.co ? ', carry-on only' : '');
      bits.push(how);
      var w = wxLabel(trip, unit);
      return { meta: bits.join(' · '), wx: w.icon + ' ' + w.text + ' (' + w.note.toLowerCase() + ')' };
    }
    // opts: { who, show, today, unit, text: true for plain text (☐ / ☑) }
    function exportList(trip, opts) {
      opts = opts || {};
      var today = opts.today || localKey(), who = opts.who || '', show = opts.show || 'all', text = !!opts.text;
      var v = view(trip, who, show), lines = [];
      var title = tripName(trip) + ' · ' + fmtRange(trip.s, trip.e, today) + ' (' + nightsLabel(nights(trip)).toLowerCase() + ')';
      var sub = show === 'buy' ? 'Still to buy' : who ? (who === 's' ? 'Shared items' : whoName(trip, who) + '’s items') : '';
      var m = metaLines(trip, today, opts.unit);
      if (text) {
        lines.push('🧳 ' + title + (sub ? ' — ' + sub : ''));
        lines.push(m.meta);
        lines.push(m.wx);
      } else {
        lines.push('### 🧳 ' + mdEsc(title) + (sub ? ' — ' + sub : ''));
        lines.push(mdEsc(m.meta) + '  ');
        lines.push(mdEsc(m.wx));
      }
      if (trip.co && trip.go === 'fly' && show !== 'buy') {
        lines.push('');
        lines.push((text ? '' : '> ') + 'Carry-on liquids: 100 ml (3.4 oz) max per container, all in one clear 1-liter bag per person.');
      }
      var any = false;
      v.cats.forEach(function (c) {
        var items = c.items.filter(function (it) { return it.s !== 'x'; });
        if (!items.length) return;
        any = true;
        lines.push('');
        lines.push(text ? c.icon + ' ' + c.label.toUpperCase() + ' (' + c.done + '/' + c.total + ')' : '**' + c.icon + ' ' + mdEsc(c.label) + '** · ' + c.done + '/' + c.total);
        items.forEach(function (it) {
          var s = (it.q > 1 ? it.name + ' ×' + it.q : it.name);
          var extra = [];
          if (it.w && !who) extra.push(whoName(trip, it.w));
          if (it.s === 'b' && show !== 'buy') extra.push('to buy');
          if (it.nt) extra.push(it.nt);
          var tail = extra.length ? ' — ' + extra.join(' · ') : '';
          lines.push(text ? (it.s === 'p' ? '☑ ' : '☐ ') + s + tail : '- [' + (it.s === 'p' ? 'x' : ' ') + '] ' + mdEsc(s) + mdEsc(tail));
        });
      });
      if (!any) { lines.push(''); lines.push(show === 'buy' ? 'Nothing left to buy.' : 'Nothing to pack here.'); }
      return lines.join('\n');
    }
    function toMarkdown(trip, opts) { var o = {}; for (var k in opts || {}) o[k] = opts[k]; o.text = false; return exportList(trip, o); }
    function toText(trip, opts) { var o = {}; for (var k in opts || {}) o[k] = opts[k]; o.text = true; return exportList(trip, o); }

    // Where a block lands in the note: on the cursor's line when it is blank,
    // else after it, with a blank line on either side.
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

    // °F where the locale's region uses it.
    function unitFor(lang) {
      var m = /[-_]([A-Za-z]{2})\b/.exec(String(lang || ''));
      return m && /^(US|LR|MM|BS|BZ|KY|PW|FM|MH)$/i.test(m[1]) ? 'F' : 'C';
    }
    function regionOf(lang) { var m = /[-_]([A-Za-z]{2})\b/.exec(String(lang || '')); return m ? m[1].toUpperCase() : ''; }

    return {
      use: use, rules: rules, rule: rule, cats: function () { return CATS; }, CATI: function () { return CATI; },
      KINDS: KINDS, PALETTE: PALETTE, MAX_TRIPS: MAX_TRIPS, MAX_ITEMS: MAX_ITEMS, MAX_PPL: MAX_PPL, MAX_TPLS: MAX_TPLS, MAX_NIGHTS: MAX_NIGHTS,
      NAME_MAX: NAME_MAX, NOTE_MAX: NOTE_MAX, MAX_QTY: MAX_QTY,
      toMs: toMs, fromMs: fromMs, isKey: isKey, addDays: addDays, diffDays: diffDays, localKey: localKey, shiftYear: shiftYear,
      fmtDM: fmtDM, fmtDay: fmtDay, fmtRange: fmtRange, nights: nights, nightsLabel: nightsLabel, countdown: countdown, phase: phase, plural: plural,
      cleanText: cleanText, slug: slug, lower: lower,
      makeTravelers: makeTravelers, resizeTravelers: resizeTravelers, counts: counts, travelersLabel: travelersLabel, traveler: traveler,
      travelerColor: travelerColor, initials: initials,
      climate: climate, season: season, seasonWx: seasonWx, summarizeWx: summarizeWx, wxFits: wxFits, wxFlags: wxFlags, wxInfo: wxInfo,
      wxLabel: wxLabel, wxPlan: wxPlan, needsWx: needsWx, destKey: destKey, fmtT: fmtT, fmtT0: fmtT0,
      ctx: ctx, ruleMatch: ruleMatch, ruleOn: ruleOn, ruleWhen: ruleWhen, generate: generate, applyGenerated: applyGenerated, annotate: annotate,
      newTrip: newTrip, updateTrip: updateTrip, normDest: normDest, tripName: tripName, findTrip: findTrip, removeTrip: removeTrip, sortTrips: sortTrips,
      resolveName: resolveName, resolveCat: resolveCat, liveItems: liveItems, liveCount: liveCount, setStatus: setStatus, toggle: toggle,
      addItem: addItem, editItem: editItem, deleteItem: deleteItem, resetChecks: resetChecks, moveItem: moveItem, view: view, progress: progress,
      guessCat: guessCat,
      makeTemplate: makeTemplate, normTplItem: normTplItem, tplItemName: tplItemName, tplItemCat: tplItemCat, findTpl: findTpl, removeTpl: removeTpl,
      setSug: setSug,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge, mergeItem: mergeItem, mergeTrip: mergeTrip,
      toMarkdown: toMarkdown, toText: toText, insertPlan: insertPlan, unitFor: unitFor, regionOf: regionOf,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('packing.css');

  var PANEL_ID = 'packing-panel';
  var TITLE = '🧳 Packing Lists';
  var RULES_URL = Cade.asset('packing-rules.js'); // resolve now, while the loader's context is ours
  var SHADOW_KEY = 'cade-packing-shadow';
  var PREFS_KEY = 'cade-packing-ui';
  var FORECAST = 'https://api.open-meteo.com/v1/forecast';
  var ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
  var GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
  var BLOB_WARN = 200000;
  var STATUS_LABEL = { '': 'To pack', p: 'Packed', b: 'To buy', x: 'Leave out' };
  var GO = [['fly', 'Flying', '✈️'], ['drive', 'Driving', '🚗'], ['train', 'Train or bus', '🚆']];
  var CLIMATE_OPTS = [['auto', 'Auto'], ['n', 'Northern'], ['s', 'Southern'], ['t', 'Tropical'], ['d', 'Desert']];

  var blob = null, state = null, U = null, rulesReady = null, saveT = 0, warned = false;
  var prefs = { col: {}, show: 'all', who: {} };

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.localKey(); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function unit() { return Model.unitFor(navigator.language || ''); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function isMin() { return !!(U && Cade.isMinimized && Cade.isMinimized(U.el)); }
  function offline() {
    try { if (Cade.net && Cade.net.online === false) return true; } catch (e) {}
    return navigator.onLine === false;
  }
  function coarse() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function trip() { return U && U.tripId ? Model.findTrip(state, U.tripId) : null; }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p && typeof p === 'object') {
        if (p.col && typeof p.col === 'object') prefs.col = p.col;
        if (p.who && typeof p.who === 'object') prefs.who = p.who;
        if (p.show === 'todo' || p.show === 'buy' || p.show === 'all') prefs.show = p.show;
      }
    } catch (e) {}
  }
  function savePrefs() {
    // forget filters / folds of trips that no longer exist
    var ids = {};
    if (state) state.trips.forEach(function (t) { ids[t.id] = 1; });
    Object.keys(prefs.col).forEach(function (k) { if (!ids[k]) delete prefs.col[k]; });
    Object.keys(prefs.who).forEach(function (k) { if (!ids[k]) delete prefs.who[k]; });
    try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  // ---- rules (lazy) ------------------------------------------------------------------------
  function loadRules() {
    if (window.__PackingRules) { Model.use(window.__PackingRules); return Promise.resolve(); }
    if (rulesReady) return rulesReady;
    rulesReady = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = RULES_URL;
      s.onload = function () {
        if (window.__PackingRules) { Model.use(window.__PackingRules); resolve(); }
        else { rulesReady = null; reject(new Error('rules')); }
      };
      s.onerror = function () { rulesReady = null; s.remove(); reject(new Error('Couldn’t load the packing suggestions')); };
      document.head.appendChild(s);
    });
    return rulesReady;
  }

  // ---- data: synced blob + local shadow ----------------------------------------------------
  function localBlob() {
    var KEY = 'cade-packing-local';
    return {
      get: function () { try { return JSON.parse(Cade.store.get(KEY) || 'null'); } catch (e) { return null; } },
      set: function (v) { try { Cade.store.set(KEY, JSON.stringify(v)); } catch (e) {} },
    };
  }
  function load() {
    var ns = nowS(), t0 = today(), shadow = null;
    try { blob = typeof Cade.syncedBlob === 'function' ? Cade.syncedBlob('packing', { onChange: onRemote }) : localBlob(); } catch (e) { blob = localBlob(); }
    var cur = Model.normalize(blob.get(), ns, t0);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, ns, t0), cur, t0) : cur;
    // A remote copy replaced this device's data while the widget wasn't loaded: put the local edits back.
    if (shadow && !Model.same(state, cur)) persistNow();
  }
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(persistNow, 350);
  }
  function persistNow() {
    clearTimeout(saveT); saveT = 0;
    if (!state || !blob) return;
    var ser = Model.serialize(state), json = JSON.stringify(ser);
    try { blob.set(ser); } catch (e) {}
    try { Cade.store.set(SHADOW_KEY, json); } catch (e) {}
    if (json.length > BLOB_WARN && !warned) {
      warned = true;
      toast('Your packing lists are getting big — delete old trips to keep them syncing', 'error', 4200);
    }
  }
  function onRemote(data) {
    var ns = nowS(), t0 = today();
    var remote = Model.normalize(data, ns, t0);
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote, t0);
    if (!Model.same(state, remote)) persist();
    else { try { Cade.store.set(SHADOW_KEY, JSON.stringify(Model.serialize(state))); } catch (e) {} }
    refreshSoon();
  }
  function refreshSoon() {
    if (!U) return;
    if (U.tripId && !trip() && (U.view === 'trip' || U.view === 'form')) {
      closeSheet();
      U.view = 'home'; U.tripId = null; U.form = null;
      toast('That trip was deleted on another device');
    }
    if (U.view === 'tpl' && !Model.findTpl(state, U.tplId)) { U.view = 'tpls'; toast('That template was deleted on another device'); }
    if (U.sheet === 'item' && (!trip() || !trip().it[U.sheetId] || trip().it[U.sheetId].d)) closeSheet();
    if (isMin() || document.hidden || U.drag || U.view === 'form' || U.view === 'tpl' || typing()) { U.dirty = true; return; }
    render(true);
  }
  function typing() {
    var a = document.activeElement;
    return !!(U && a && U.el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.closest('.pk-bar'));
  }
  function sug() { return state.sug; }
  function genOpts() { return { sug: state.sug, tpls: state.tpls, unit: unit() }; }
  // Re-run the suggestions on a trip → { added, removed, updated }
  function regenerate(t) {
    var res = Model.applyGenerated(t, Model.generate(t, genOpts()), nowS());
    U && (U.ann = null);
    return res;
  }
  function nameOf(t, id) { var it = t.it[id]; return it ? Model.resolveName(it) : ''; }
  function changeSummary(t, res, lead) {
    var a = res.added.length, r = res.removed.length, u = res.updated.length;
    if (!a && !r && !u) return '';
    var bits = [];
    if (a) bits.push(a <= 2 ? 'added ' + res.added.map(function (id) { return nameOf(t, id); }).join(', ') : 'added ' + a + ' items');
    if (r) bits.push('removed ' + r);
    if (u) bits.push(Model.plural(u, 'quantity', 'quantities') + ' updated');
    var s = bits.join(' · ');
    return (lead ? lead + ': ' : '') + s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---- weather (Open-Meteo, like the Weather widget) ---------------------------------------
  function req(url, body, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms || 15000) : 0;
    if (U && ctrl) U.ctrls.push(ctrl);
    var opts = { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined };
    if (body) { opts.method = 'POST'; opts.body = body; opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' }; }
    return fetch(url, opts).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function geocode(q, count) {
    q = String(q || '').split(',')[0].trim();
    if (q.length < 2) return Promise.resolve([]);
    var lang = ((navigator.language || 'en').split('-')[0] || 'en').toLowerCase();
    return req(GEOCODE + '?name=' + encodeURIComponent(q) + '&count=' + (count || 6) + '&language=' + lang + '&format=json', null, 10000).then(function (d) {
      return (d && d.results || []).map(function (r) {
        // "Portland" + "Oregon, United States" (a region that only repeats the name, like "Lisbon District", is dropped)
        var reg = r.admin1 && r.admin1.toLowerCase().indexOf(String(r.name).toLowerCase()) !== 0 ? r.admin1 : '';
        return Model.normDest({ n: r.name, lat: r.latitude, lon: r.longitude, cc: r.country_code || '', ct: [reg, r.country].filter(Boolean).join(', ') });
      }).filter(function (x) { return x && x.lat != null; });
    });
  }
  function ensureCoords(t) {
    if (!t.d) return Promise.reject(new Error('Add a destination for a forecast'));
    if (t.d.lat != null) return Promise.resolve(t.d);
    return geocode(t.d.n, 1).then(function (list) {
      if (!list.length) throw new Error('Couldn’t find “' + t.d.n + '” on the map');
      var d = list[0];
      var cur = Model.findTrip(state, t.id);
      if (cur && cur.d && cur.d.lat == null) {
        cur.d = { n: cur.d.n, lat: d.lat, lon: d.lon };
        if (d.cc) cur.d.cc = d.cc;
        if (d.ct) cur.d.ct = d.ct;
        cur.u = Math.max(nowS(), cur.u + 1);
      }
      return cur ? cur.d : d;
    });
  }
  var DAILY_FC = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,uv_index_max';
  var DAILY_HIST = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max';
  function fetchWx(t, manual) {
    if (!U || U.wxBusy[t.id]) return;
    var plan = Model.wxPlan(t, today());
    if (!plan) { if (manual) toast('This trip is over — no forecast to check'); return; }
    if (!t.d) { if (manual) toast('Add a destination to get its forecast', 'info', 2400); return; }
    if (offline()) { if (manual) toast('You’re offline — using seasonal hints for now', 'info', 2400); return; }
    U.wxBusy[t.id] = true;
    U.wxTried[t.id] = true;
    paintWx();
    var id = t.id;
    ensureCoords(t).then(function (d) {
      var base = 'latitude=' + d.lat + '&longitude=' + d.lon + '&timezone=auto&start_date=' + plan.from + '&end_date=' + plan.to +
        '&temperature_unit=celsius&wind_speed_unit=kmh&precipitation_unit=mm';
      return plan.kind === 'fc' ? req(FORECAST, base + '&daily=' + DAILY_FC) : req(ARCHIVE + '?' + base + '&daily=' + DAILY_HIST);
    }).then(function (j) {
      var cur = Model.findTrip(state, id);
      if (!cur || !U) return;
      var wx = Model.summarizeWx(j && j.daily, plan.kind, nowS(), cur);
      if (!wx) throw new Error('No weather data for those dates');
      cur.wx = wx;
      var res = regenerate(cur);
      persist();
      var msg = changeSummary(cur, res, plan.kind === 'fc' ? 'Forecast' : 'Last year’s weather');
      if (msg) toast(msg, 'success', 3200);
      else if (manual) toast('Weather checked — your list already fits', 'success', 2000);
    }).catch(function (e) {
      if (e && e.name === 'AbortError' && !U) return;
      if (manual) toast((e && e.message && !/^HTTP|Failed to fetch|NetworkError|abort/i.test(e.message) ? e.message : 'Couldn’t get the weather') + ' — using seasonal hints', 'error', 3000);
    }).then(function () {
      if (!U) return;
      delete U.wxBusy[id];
      if (U.view === 'trip' && U.tripId === id) render(true);
      else if (U.view === 'home') render(true);
    });
  }
  function autoWx(t) {
    if (!t || !U || U.wxTried[t.id] || !t.d || offline()) return;
    if (Model.needsWx(t, today(), nowS())) fetchWx(t, false);
  }
  function wxIcon(code) {
    if (code == null || code < 0) return '·';
    if (code === 0) return '☀️';
    if (code <= 2) return '🌤️';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 95) return '⛈️';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '🌨️';
    if (code >= 61 && code <= 67) return '🌧️';
    return '🌦️';
  }

  // ---- rendering ------------------------------------------------------------------------------
  // re-rendering removes the focused control; keep focus inside the panel so its keys (Escape) still work
  function hadFocus() { return !!U && U.el.contains(document.activeElement); }
  function refocus(had) {
    if (!had || !U || U.el.contains(document.activeElement)) return;
    park();
  }
  function park() { // leave a text field without leaving the panel
    var t = U.sheet && !U.sheetEl.hidden ? U.sheetCard : U.main;
    t.setAttribute('tabindex', '-1');
    try { t.focus({ preventScroll: true }); } catch (e) {}
  }
  function render(keepScroll) {
    if (!U) return;
    U.dirty = false;
    var had = hadFocus();
    var top = U.main.scrollTop, who = U.main.querySelector('.pk-who'), whoX = who ? who.scrollLeft : 0;
    var v = U.view;
    if (v === 'trip' && !trip()) v = U.view = 'home';
    var html = v === 'trip' ? tripHtml() : v === 'form' ? formHtml() : v === 'tpls' ? tplsHtml() : v === 'tpl' ? tplHtml() : v === 'sug' ? sugHtml() : homeHtml();
    U.main.innerHTML = html;
    renderBar();
    U.el.setAttribute('data-view', v);
    if (keepScroll) U.main.scrollTop = top;
    who = U.main.querySelector('.pk-who');
    if (who) { // the travelers row scrolls sideways: keep its place, and the chosen one in view
      who.scrollLeft = whoX;
      var on = who.querySelector('.pk-wchip.on');
      if (on) {
        var r = on.getBoundingClientRect(), wr = who.getBoundingClientRect();
        if (r.left < wr.left) who.scrollLeft -= wr.left - r.left + 12;
        else if (r.right > wr.right) who.scrollLeft += r.right - wr.right + 12;
      }
    }
    if (U.anim) {
      var a = U.main.querySelector(U.anim);
      if (a) { a.classList.remove('pk-pop'); void a.offsetWidth; a.classList.add('pk-pop'); }
      U.anim = null;
    }
    refocus(had);
  }
  function renderBar() {
    var v = U.view, h = '';
    if (v === 'home') h = '<button type="button" class="pk-btn primary wide" data-act="new">＋ New trip</button>';
    else if (v === 'trip') {
      h = U.reorder
        ? '<span class="pk-bar-hint">Drag ⠿ to reorder, or use the arrow keys</span><button type="button" class="pk-btn primary" data-act="reorder-done">Done</button>'
        : '<form class="pk-add" data-act-form="add"><input class="pk-in pk-add-in" type="text" maxlength="' + Model.NAME_MAX + '" placeholder="Add an item…" ' +
          'aria-label="Add an item" enterkeyhint="done" autocomplete="off" autocapitalize="sentences"><button type="submit" class="pk-btn primary">Add</button></form>';
    } else if (v === 'form') {
      h = '<button type="button" class="pk-btn" data-act="form-cancel">Cancel</button><button type="button" class="pk-btn primary grow" data-act="form-save">' +
        (U.form && U.form.id ? 'Save & update list' : 'Create packing list') + '</button>';
    } else if (v === 'tpls') h = '<button type="button" class="pk-btn primary wide" data-act="tpl-new">＋ New template</button>';
    else if (v === 'tpl') h = '<button type="button" class="pk-btn" data-act="tpl-del">Delete</button><button type="button" class="pk-btn primary grow" data-act="tpl-use">Use for a new trip</button>';
    // keep a half-typed item across re-renders
    var keep = U.bar.querySelector('.pk-add-in'), val = keep ? keep.value : '', had = keep && document.activeElement === keep;
    if (U.barHtml !== h) { U.bar.innerHTML = h; U.barHtml = h; }
    var inp = U.bar.querySelector('.pk-add-in');
    if (inp && val && !inp.value) { inp.value = val; if (had) inp.focus(); }
    U.bar.hidden = !h;
  }

  function avatar(t, w, big) {
    var p = w && Model.traveler(t, w);
    if (!p) return '';
    return '<span class="pk-av pk-c-' + Model.travelerColor(t, w) + (big ? ' big' : '') + '" title="' + esc(p.n) + '" aria-hidden="true">' + esc(Model.initials(p.n)) + '</span>';
  }
  function tripIcon(t) {
    var ty = t.ty[0], R = window.__PackingRules;
    if (ty && R) for (var i = 0; i < R.TYPES.length; i++) if (R.TYPES[i][0] === ty) return R.TYPES[i][2];
    return '🧳';
  }
  function ring(pct, label) {
    return '<span class="pk-ring' + (pct >= 1 ? ' all' : '') + '" style="--p:' + Math.min(1, pct).toFixed(3) + '" role="img" aria-label="' + esc(label) + '"><b>' + Math.round(pct * 100) + '<small>%</small></b></span>';
  }

  // home ----------------------------------------------------------------------------------------
  function tripCard(t, td) {
    var pr = Model.progress(t), n = Model.nights(t), w = Model.wxLabel(t, unit());
    var sub = [Model.fmtRange(t.s, t.e, td), Model.nightsLabel(n)];
    var cd = Model.countdown(t, td);
    if (cd !== 'past') sub.push(cd);
    var meta = [Model.travelersLabel(t.p)];
    if (Model.phase(t, td) !== 'past') meta.push(w.icon + ' ' + w.text);
    if (pr.buy) meta.push('🛒 ' + pr.buy + ' to buy');
    return '<button type="button" class="pk-trip' + (Model.phase(t, td) === 'now' ? ' now' : '') + '" data-act="trip" data-id="' + esc(t.id) + '">' +
      '<span class="pk-trip-ic" aria-hidden="true">' + tripIcon(t) + '</span>' +
      '<span class="pk-trip-tx"><span class="pk-trip-n">' + esc(Model.tripName(t)) + '</span>' +
      '<span class="pk-trip-m">' + esc(sub.join(' · ')) + '</span><span class="pk-trip-m2">' + esc(meta.join(' · ')) + '</span></span>' +
      ring(pr.pct, pr.done + ' of ' + pr.total + ' packed') + '</button>';
  }
  function homeHtml() {
    var td = today(), list = Model.sortTrips(state.trips, td);
    var up = list.filter(function (t) { return t.e >= td; }), past = list.filter(function (t) { return t.e < td; });
    var h = '';
    if (!list.length) {
      h += '<div class="pk-empty"><div class="pk-empty-ic" aria-hidden="true">🧳</div><div class="pk-empty-t">Plan your first trip</div>' +
        '<p>Pick where, when and who’s going. You’ll get a list that fits: clothes by the night, the weather there, and what to do before you leave the house.</p></div>';
    }
    if (up.length) h += '<div class="pk-sec">Upcoming</div><div class="pk-trips">' + up.map(function (t) { return tripCard(t, td); }).join('') + '</div>';
    else if (list.length) h += '<div class="pk-sec">Upcoming</div><div class="pk-none">No trips coming up.</div>';
    if (past.length) {
      h += '<button type="button" class="pk-sec pk-fold" data-act="past" aria-expanded="' + !!U.pastOpen + '">Past trips <span class="pk-num">' + past.length + '</span><span class="pk-chev" aria-hidden="true">▾</span></button>';
      if (U.pastOpen) h += '<div class="pk-trips past">' + past.map(function (t) { return tripCard(t, td); }).join('') + '</div>';
    }
    var on = Model.rules().filter(function (r) { return Model.ruleOn(r, state.sug); }).length;
    h += '<div class="pk-sec">Lists</div><div class="pk-rows">' +
      '<button type="button" class="pk-row" data-act="tpls"><span class="pk-row-ic" aria-hidden="true">📑</span><span class="pk-row-t">My templates</span>' +
        '<span class="pk-row-v">' + state.tpls.length + '</span><span class="pk-row-go" aria-hidden="true">›</span></button>' +
      '<button type="button" class="pk-row" data-act="sug"><span class="pk-row-ic" aria-hidden="true">✓</span><span class="pk-row-t">Built-in suggestions</span>' +
        '<span class="pk-row-v">' + on + ' on</span><span class="pk-row-go" aria-hidden="true">›</span></button></div>';
    return h;
  }

  // trip ----------------------------------------------------------------------------------------
  function annotations(t) {
    var key = Model.serialize({ trips: [t], tpls: [], sug: {}, gone: {} }).trips[0];
    var k = JSON.stringify([key.s, key.e, key.p, key.ty, key.ac, key.go, key.co, key.ld, key.in, key.cl, key.sm, key.tp, key.d, key.wx && key.wx.f]);
    if (U.ann && U.annKey === k) return U.ann;
    U.annKey = k;
    U.ann = Model.annotate(t, genOpts());
    return U.ann;
  }
  function whoFilter(t) {
    var w = prefs.who[t.id] || '';
    if (t.p.length < 2 || (w && w !== 's' && !Model.traveler(t, w))) w = ''; // one traveler: nothing to filter
    return w;
  }
  function collapsed(t, g) {
    var c = prefs.col[t.id];
    if (c && c[g.id] != null) return !!c[g.id];
    return g.total > 0 && g.done === g.total && !g.buy && !U.reorder;
  }
  function rowHtml(t, it, ann) {
    var a = ann[it.i] || {}, sub = [];
    if (a.why) sub.push('<span class="pk-why">' + esc((window.__PackingRules.WX[a.wf] || ['☁'])[0] + ' ' + a.why) + '</span>');
    (a.notes || []).forEach(function (n) { sub.push('<span class="pk-tip' + (n === '≤100 ml' ? ' liq' : '') + '">' + esc(n === '≤100 ml' ? '💧 ≤100 ml' : n) + '</span>'); });
    if (it.nt) sub.push('<span class="pk-tip">' + esc(it.nt) + '</span>');
    if (it.s === 'b') sub.unshift('<span class="pk-tag buy">to buy</span>');
    if (it.s === 'x') sub.unshift('<span class="pk-tag out">left out</span>');
    var who = it.w ? Model.traveler(t, it.w) : null;
    var label = it.name + (it.q > 1 ? ', ' + it.q : '') + (who ? ', ' + who.n : '') + ' — ' + STATUS_LABEL[it.s || ''];
    return '<div class="pk-it s-' + (it.s || 'n') + '" data-id="' + esc(it.i) + '">' +
      '<button type="button" class="pk-ck" data-act="tog" data-id="' + esc(it.i) + '" aria-pressed="' + (it.s === 'p') + '" aria-label="' + esc(label) + '"' + (it.s === 'x' ? ' disabled' : '') + '>' +
        '<span class="pk-box" aria-hidden="true"></span></button>' +
      '<button type="button" class="pk-it-tx" data-act="item" data-id="' + esc(it.i) + '" aria-label="Edit ' + esc(it.name) + '">' +
        '<span class="pk-it-l"><span class="pk-it-n">' + esc(it.name) + '</span>' + (it.q > 1 ? '<span class="pk-q">×' + it.q + '</span>' : '') + '</span>' +
        (sub.length ? '<span class="pk-it-sub">' + sub.join('') + '</span>' : '') + '</button>' +
      avatar(t, it.w) +
      (U.reorder ? '<button type="button" class="pk-grip" data-drag="1" data-id="' + esc(it.i) + '" aria-label="Move ' + esc(it.name) + ' (arrow keys)">⠿</button>' : '') +
    '</div>';
  }
  function catHtml(t, g, ann) {
    var shut = collapsed(t, g), complete = g.total > 0 && g.done === g.total;
    var pct = g.total ? g.done / g.total : 0;
    var label = g.id === 'house' ? g.label : g.label;
    return '<section class="pk-cat' + (complete ? ' done' : '') + (g.id === 'house' ? ' house' : '') + '" data-cat="' + g.id + '">' +
      '<button type="button" class="pk-cat-h" data-act="cat" data-cat="' + g.id + '" aria-expanded="' + !shut + '">' +
        '<span class="pk-cat-ic" aria-hidden="true">' + g.icon + '</span><span class="pk-cat-n">' + esc(label) + '</span>' +
        (g.buy ? '<span class="pk-tag buy">' + g.buy + ' to buy</span>' : '') +
        '<span class="pk-cat-ct"><b>' + g.done + '</b>/' + g.total + '</span>' +
        '<span class="pk-mini" aria-hidden="true"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></span>' +
        '<span class="pk-chev" aria-hidden="true">▾</span></button>' +
      (shut ? '' : '<div class="pk-cat-b">' + g.items.map(function (it) { return rowHtml(t, it, ann); }).join('') + '</div>') +
    '</section>';
  }
  function progHtml(t, v) {
    var pct = v.total ? v.done / v.total : 0;
    return '<div class="pk-prog-n"><b class="pk-num">' + v.done + '</b><span>/' + v.total + '</span></div>' +
      '<div class="pk-prog-r"><div class="pk-prog-l"><span class="pk-micro">' + (pct >= 1 && v.total ? 'All packed' : 'Packed') + '</span>' +
      (v.buy ? '<span class="pk-tag buy">🛒 ' + v.buy + ' to buy</span>' : '') + (v.out ? '<span class="pk-micro faint">' + v.out + ' left out</span>' : '') + '</div>' +
      '<div class="pk-track" aria-hidden="true"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></div></div>';
  }
  function wxChipHtml(t) {
    var w = Model.wxLabel(t, unit()), busy = U.wxBusy[t.id];
    return '<button type="button" class="pk-chip wx' + (w.src === 'season' ? ' guess' : '') + (busy ? ' busy' : '') + '" data-act="wx" title="' + esc(w.note) + '">' +
      '<span aria-hidden="true">' + w.icon + '</span> ' + esc(busy ? 'Checking the weather…' : w.text) + '</button>';
  }
  function paintWx() {
    if (!U || U.view !== 'trip') return;
    var t = trip(), c = U.main.querySelector('.pk-chip.wx');
    if (t && c) c.outerHTML = wxChipHtml(t);
  }
  function tripHtml() {
    var t = trip(), td = today(), n = Model.nights(t), who = whoFilter(t), show = prefs.show;
    var v = Model.view(t, who, show), ann = annotations(t), all = Model.view(t, who, 'all');
    var dest = t.d, sub = [Model.fmtRange(t.s, t.e, td), Model.nightsLabel(n)], cd = Model.countdown(t, td);
    if (cd !== 'past') sub.push(cd);
    var chips = [wxChipHtml(t)];
    chips.push('<span class="pk-chip">' + esc(Model.travelersLabel(t.p)) + '</span>');
    var go = GO.filter(function (g) { return g[0] === t.go; })[0];
    chips.push('<span class="pk-chip">' + go[2] + ' ' + (t.co ? 'carry-on only' : go[1].toLowerCase()) + '</span>');
    if (t.in) chips.push('<span class="pk-chip">🌍 abroad</span>');
    var h = '<div class="pk-thead">' +
      '<div class="pk-trow"><button type="button" class="pk-back" data-act="home" aria-label="All trips" title="All trips">‹</button>' +
        '<div class="pk-ttl"><span class="pk-ttl-n">' + esc(Model.tripName(t)) + '</span>' +
        (dest && dest.ct && dest.ct !== Model.tripName(t) ? '<span class="pk-ttl-s">' + esc(dest.ct) + '</span>' : '') + '</div>' +
        '<button type="button" class="pk-ib" data-act="menu" aria-label="Trip menu" title="Edit, share, insert…">⋯</button></div>' +
      '<div class="pk-tmeta">' + esc(sub.join(' · ')) + '</div>' +
      '<div class="pk-chips">' + chips.join('') + '</div>' +
      '<div class="pk-prog">' + progHtml(t, all) + '</div></div>';
    // filters
    var whoChips = '<button type="button" class="pk-wchip' + (!who ? ' on' : '') + '" data-act="who" data-v="" aria-pressed="' + !who + '">Everyone</button>';
    if (t.p.length > 1) {
      t.p.forEach(function (p) {
        whoChips += '<button type="button" class="pk-wchip' + (who === p.id ? ' on' : '') + '" data-act="who" data-v="' + p.id + '" aria-pressed="' + (who === p.id) + '">' + avatar(t, p.id) + esc(p.n) + '</button>';
      });
    }
    whoChips += '<button type="button" class="pk-wchip' + (who === 's' ? ' on' : '') + '" data-act="who" data-v="s" aria-pressed="' + (who === 's') + '">Shared</button>';
    h += '<div class="pk-filters">' + (t.p.length > 1 ? '<div class="pk-who" role="group" aria-label="Whose items">' + whoChips + '</div>' : '') +
      '<div class="pk-seg" role="group" aria-label="Show">' + [['all', 'All'], ['todo', 'To pack'], ['buy', 'To buy']].map(function (o) {
        return '<button type="button" data-act="show" data-v="' + o[0] + '" class="' + (show === o[0] ? 'on' : '') + '" aria-pressed="' + (show === o[0]) + '">' + o[1] +
          (o[0] === 'buy' && all.buy ? ' <span class="pk-num">' + all.buy + '</span>' : '') + '</button>';
      }).join('') + '</div></div>';
    if (t.co && t.go === 'fly' && show !== 'buy') {
      h += '<div class="pk-note"><span aria-hidden="true">💧</span><span>Carry-on liquids: 100 ml (3.4 oz) max per container, all in one clear 1-liter bag per person.</span></div>';
    }
    if (!v.cats.length) {
      h += '<div class="pk-none">' + (show === 'buy' ? 'Nothing left to buy. 🎉' : show === 'todo' && Model.liveCount(t) ? 'All packed here. 🎉' :
        Model.liveCount(t) ? 'Nothing here for this filter.' : 'This list is empty — add items below, or turn on smart suggestions under ⋯ → Edit trip.') + '</div>';
    }
    h += '<div class="pk-cats">' + v.cats.map(function (g) { return catHtml(t, g, ann); }).join('') + '</div>';
    if (v.cats.length) h += '<div class="pk-foot">Tap an item to edit it, assign it or mark it to buy.</div>';
    return h;
  }
  // After a check: update the row, its category and the totals in place.
  function paintToggle(id) {
    var t = trip();
    if (!t) return;
    var it = t.it[id], row = U.main.querySelector('.pk-it[data-id="' + cssEsc(id) + '"]');
    if (!it || !row) { render(true); return; }
    var who = whoFilter(t), v = Model.view(t, who, prefs.show), all = Model.view(t, who, 'all');
    var vi = null;
    all.cats.forEach(function (g) { g.items.forEach(function (x) { if (x.i === id) vi = x; }); });
    if (!vi) { render(true); return; }
    var tmp = document.createElement('div');
    tmp.innerHTML = rowHtml(t, vi, annotations(t));
    var nrow = tmp.firstChild;
    row.parentNode.replaceChild(nrow, row);
    if (it.s === 'p') { var b = nrow.querySelector('.pk-box'); if (b) { b.classList.add('pk-pop'); } }
    var gAll = null;
    all.cats.forEach(function (g) { if (g.id === vi.cat) gAll = g; });
    var sec = U.main.querySelector('.pk-cat[data-cat="' + vi.cat + '"]');
    if (sec && gAll) {
      var ct = sec.querySelector('.pk-cat-ct'), mini = sec.querySelector('.pk-mini i');
      if (ct) ct.innerHTML = '<b>' + gAll.done + '</b>/' + gAll.total;
      if (mini) mini.style.width = (gAll.total ? gAll.done / gAll.total * 100 : 0).toFixed(1) + '%';
      var complete = gAll.total > 0 && gAll.done === gAll.total;
      if (complete && !sec.classList.contains('done')) { sec.classList.add('done', 'pk-cheer'); }
      else if (!complete) sec.classList.remove('done', 'pk-cheer');
    }
    var pr = U.main.querySelector('.pk-prog');
    if (pr) pr.innerHTML = progHtml(t, all);
    void v;
  }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }

  // trip form ----------------------------------------------------------------------------------
  function formFrom(t) {
    var td = today();
    if (t) {
      var c = Model.counts(t.p), names = { a: [], k: [], b: [] };
      t.p.forEach(function (p) { names[p.k].push(p.n); });
      return { id: t.id, dest: t.d ? JSON.parse(JSON.stringify(t.d)) : null, text: t.d ? t.d.n : '', nm: t.nm, s: t.s, e: t.e, cnt: c, names: names,
        ty: t.ty.slice(), ac: t.ac.slice(), go: t.go, co: t.co, ld: t.ld, in: t.in, inSet: true, cl: t.cl, sm: t.sm, tp: t.tp.slice(), more: t.cl !== 'auto' };
    }
    // a new trip: start from the last trip's travelers
    var last = state.trips.slice().sort(function (a, b) { return b.c - a.c; })[0];
    var cnt = last ? Model.counts(last.p) : { a: 1, k: 0, b: 0 }, nm2 = { a: [], k: [], b: [] };
    if (last) last.p.forEach(function (p) { nm2[p.k].push(p.n); });
    var s = Model.addDays(td, 7);
    return { id: null, dest: null, text: '', nm: '', s: s, e: Model.addDays(s, 3), cnt: cnt, names: nm2, ty: [], ac: [], go: last ? last.go : 'fly',
      co: false, ld: false, in: false, inSet: false, cl: 'auto', sm: true, tp: state.tpls.filter(function (x) { return x.au; }).map(function (x) { return x.id; }), more: false };
  }
  function chipsHtml(act, list, sel) {
    return list.map(function (x) {
      var on = sel.indexOf(x[0]) !== -1;
      return '<button type="button" class="pk-tchip' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '" aria-pressed="' + on + '"><span aria-hidden="true">' + x[2] + '</span> ' + esc(x[1]) + '</button>';
    }).join('');
  }
  function toggleRow(f, key, title, hint) {
    var on = !!f[key];
    return '<button type="button" class="pk-tog' + (on ? ' on' : '') + '" data-act="f-tog" data-v="' + key + '" role="switch" aria-checked="' + on + '">' +
      '<span class="pk-tog-tx"><span class="pk-tog-t">' + esc(title) + '</span><span class="pk-tog-h">' + esc(hint) + '</span></span><span class="pk-sw" aria-hidden="true"></span></button>';
  }
  function stepper(kind, label, v, min) {
    return '<div class="pk-stp"><span class="pk-micro">' + label + '</span><div class="pk-stp-c">' +
      '<button type="button" class="pk-ib" data-act="f-cnt" data-k="' + kind + '" data-v="-1" aria-label="Fewer ' + label.toLowerCase() + '"' + (v <= min ? ' disabled' : '') + '>−</button>' +
      '<b class="pk-num" aria-live="polite">' + v + '</b>' +
      '<button type="button" class="pk-ib" data-act="f-cnt" data-k="' + kind + '" data-v="1" aria-label="More ' + label.toLowerCase() + '">+</button></div></div>';
  }
  function nightsTxt(f) {
    if (!Model.isKey(f.s) || !Model.isKey(f.e)) return '';
    if (f.e < f.s) return 'Return is before departure';
    return Model.nightsLabel(Math.min(Model.MAX_NIGHTS, Model.diffDays(f.e, f.s)));
  }
  function formHtml() {
    var f = U.form, R = window.__PackingRules;
    var h = '<div class="pk-trow"><button type="button" class="pk-back" data-act="form-cancel" aria-label="Back">‹</button><div class="pk-ttl"><span class="pk-ttl-n">' +
      (f.id ? 'Edit trip' : 'New trip') + '</span></div></div>';
    h += '<label class="pk-lbl" for="pk-dest">Where to?</label><div class="pk-dest">' +
      '<input id="pk-dest" class="pk-in" data-f="text" type="text" value="' + esc(f.text) + '" placeholder="City, park or region" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="80">' +
      '<div class="pk-sugg" role="listbox" hidden></div>' +
      '<div class="pk-dest-s">' + destSub(f) + '</div></div>';
    h += '<div class="pk-dates"><label class="pk-date"><span class="pk-micro">Leave</span><input class="pk-in" type="date" data-f="s" value="' + f.s + '"></label>' +
      '<span class="pk-arrow" aria-hidden="true">→</span><label class="pk-date"><span class="pk-micro">Return</span><input class="pk-in" type="date" data-f="e" value="' + f.e + '"' + (Model.isKey(f.s) ? ' min="' + f.s + '"' : '') + '></label>' +
      '<span class="pk-nights" aria-live="polite">' + esc(nightsTxt(f)) + '</span></div>';
    h += '<div class="pk-lbl">Who’s going</div><div class="pk-stps">' + stepper('a', 'Adults', f.cnt.a, f.cnt.k + f.cnt.b ? 0 : 1) + stepper('k', 'Kids', f.cnt.k, 0) + stepper('b', 'Babies', f.cnt.b, 0) + '</div>';
    var names = '';
    ['a', 'k', 'b'].forEach(function (k) {
      for (var i = 0; i < f.cnt[k]; i++) {
        var v = f.names[k][i] || '';
        names += '<input class="pk-in pk-name" type="text" data-name="' + k + '" data-i="' + i + '" value="' + esc(v) + '" placeholder="' + esc(Model.KINDS[k] + ' ' + (i + 1)) + '" maxlength="24" aria-label="' + esc(Model.KINDS[k] + ' ' + (i + 1)) + ' name">';
      }
    });
    if (f.cnt.a + f.cnt.k + f.cnt.b > 1) h += '<div class="pk-names">' + names + '</div>';
    h += '<div class="pk-lbl">Trip type</div><div class="pk-tchips">' + chipsHtml('f-ty', R.TYPES, f.ty) + '</div>';
    h += '<div class="pk-lbl">Activities</div><div class="pk-tchips">' + chipsHtml('f-ac', R.ACTS, f.ac) + '</div>';
    h += '<div class="pk-lbl">Getting there</div><div class="pk-seg full" role="group" aria-label="Getting there">' + GO.map(function (g) {
      return '<button type="button" data-act="f-go" data-v="' + g[0] + '" class="' + (f.go === g[0] ? 'on' : '') + '" aria-pressed="' + (f.go === g[0]) + '"><span aria-hidden="true">' + g[2] + '</span> ' + g[1] + '</button>';
    }).join('') + '</div>';
    h += '<div class="pk-lbl">Luggage & more</div><div class="pk-togs">' +
      toggleRow(f, 'co', 'Carry-on only', 'Fewer clothes; liquids ≤100 ml in one clear bag') +
      toggleRow(f, 'ld', 'Laundry there', 'Pack a week’s worth of clothes at most') +
      toggleRow(f, 'in', 'International', 'Passports, plug adapters, local currency') + '</div>';
    h += '<div class="pk-lbl">Start from</div><div class="pk-togs">' + toggleRow(f, 'sm', 'Smart suggestions', 'Built-in items for this kind of trip, scaled to it') + '</div>';
    if (state.tpls.length) {
      h += '<div class="pk-tchips tpls">' + state.tpls.map(function (x) {
        var on = f.tp.indexOf(x.id) !== -1 || x.au;
        return '<button type="button" class="pk-tchip' + (on ? ' on' : '') + '" data-act="f-tp" data-v="' + esc(x.id) + '" aria-pressed="' + on + '"' + (x.au ? ' disabled title="Added to every list"' : '') + '>' +
          '<span aria-hidden="true">📑</span> ' + esc(x.nm) + (x.au ? ' · always' : '') + '</button>';
      }).join('') + '</div>';
    } else h += '<div class="pk-help">Your own templates show up here once you save a list as one.</div>';
    h += '<button type="button" class="pk-link" data-act="f-more" aria-expanded="' + !!f.more + '">' + (f.more ? '▾' : '▸') + ' More options</button>';
    if (f.more) {
      h += '<label class="pk-lbl" for="pk-nm">Trip name</label><input id="pk-nm" class="pk-in" type="text" data-f="nm" value="' + esc(f.nm) + '" placeholder="' + esc(f.text || 'Defaults to the destination') + '" maxlength="60">' +
        '<div class="pk-lbl">Weather hints when offline</div><div class="pk-seg full" role="group">' + CLIMATE_OPTS.map(function (o) {
          return '<button type="button" data-act="f-cl" data-v="' + o[0] + '" class="' + (f.cl === o[0] ? 'on' : '') + '" aria-pressed="' + (f.cl === o[0]) + '">' + o[1] + '</button>';
        }).join('') + '</div><div class="pk-help">Auto works out the hemisphere and climate from the destination. With a connection, the forecast (or last year’s weather on those dates) decides instead.</div>';
    }
    return h;
  }
  function destSub(f) {
    var d = f.dest;
    if (d && d.lat != null) return '<span aria-hidden="true">📍</span> ' + esc([d.ct, d.lat.toFixed(2) + ', ' + d.lon.toFixed(2)].filter(Boolean).join(' · '));
    if (f.text && f.text.trim()) return offline() ? 'Offline — seasonal weather hints until you’re back online' : 'Pick a match for the forecast, or keep typing';
    return 'Optional — the forecast needs it';
  }

  // templates --------------------------------------------------------------------------------------
  function tplsHtml() {
    var h = '<div class="pk-trow"><button type="button" class="pk-back" data-act="home" aria-label="Back">‹</button><div class="pk-ttl"><span class="pk-ttl-n">My templates</span></div></div>';
    h += '<p class="pk-help">Save any trip’s list as a template from its ⋯ menu, then start new trips from it. Items from the built-in suggestions keep scaling with nights and travelers.</p>';
    if (!state.tpls.length) h += '<div class="pk-none">No templates yet.</div>';
    else {
      h += '<div class="pk-rows">' + state.tpls.map(function (x) {
        return '<button type="button" class="pk-row" data-act="tpl" data-id="' + esc(x.id) + '"><span class="pk-row-ic" aria-hidden="true">📑</span>' +
          '<span class="pk-row-t">' + esc(x.nm) + (x.au ? ' <span class="pk-tag">every list</span>' : '') + '</span>' +
          '<span class="pk-row-v">' + Model.plural(x.it.length, 'item') + '</span><span class="pk-row-go" aria-hidden="true">›</span></button>';
      }).join('') + '</div>';
    }
    h += '<div class="pk-sec">Built in</div><div class="pk-rows"><button type="button" class="pk-row" data-act="sug"><span class="pk-row-ic" aria-hidden="true">✓</span>' +
      '<span class="pk-row-t">Built-in suggestions</span><span class="pk-row-go" aria-hidden="true">›</span></button></div>';
    return h;
  }
  function tplHtml() {
    var x = Model.findTpl(state, U.tplId), R = window.__PackingRules;
    if (!x) return '';
    var h = '<div class="pk-trow"><button type="button" class="pk-back" data-act="tpls" aria-label="Back">‹</button><div class="pk-ttl"><span class="pk-ttl-n">Template</span></div></div>';
    h += '<label class="pk-lbl" for="pk-tnm">Name</label><input id="pk-tnm" class="pk-in" type="text" data-tf="nm" value="' + esc(x.nm) + '" maxlength="60">';
    h += '<div class="pk-togs">' + '<button type="button" class="pk-tog' + (x.au ? ' on' : '') + '" data-act="t-au" role="switch" aria-checked="' + !!x.au + '">' +
      '<span class="pk-tog-tx"><span class="pk-tog-t">Add to every new list</span><span class="pk-tog-h">For the things you always bring</span></span><span class="pk-sw" aria-hidden="true"></span></button></div>';
    h += '<div class="pk-lbl">Fills in trip type</div><div class="pk-tchips">' + chipsHtml('t-ty', R.TYPES, x.ty) + '</div>';
    h += '<div class="pk-lbl">and activities</div><div class="pk-tchips">' + chipsHtml('t-ac', R.ACTS, x.ac) + '</div>';
    var by = {};
    x.it.forEach(function (it, i) { var c = Model.tplItemCat(it); (by[c] || (by[c] = [])).push({ it: it, i: i }); });
    h += '<div class="pk-lbl">Items <span class="pk-num">' + x.it.length + '</span></div>';
    if (!x.it.length) h += '<div class="pk-none">No items yet — add some below.</div>';
    Model.cats().forEach(function (c) {
      var list = by[c.id];
      if (!list) return;
      h += '<div class="pk-tcat"><div class="pk-tcat-h"><span aria-hidden="true">' + c.icon + '</span> ' + esc(c.label) + '</div>' + list.map(function (o) {
        var it = o.it, auto = it.r && !it.q;
        var qty = auto ? '<button type="button" class="pk-qauto" data-act="t-q" data-i="' + o.i + '" data-v="fix" title="Scaled to each trip — tap to fix a number">auto</button>'
          : '<span class="pk-qs"><button type="button" class="pk-ib sm" data-act="t-q" data-i="' + o.i + '" data-v="-1" aria-label="Less">−</button><b class="pk-num">' + it.q + '</b>' +
            '<button type="button" class="pk-ib sm" data-act="t-q" data-i="' + o.i + '" data-v="1" aria-label="More">+</button></span>';
        return '<div class="pk-trowi"><span class="pk-trowi-n">' + esc(Model.tplItemName(it)) + '</span>' + qty +
          (auto ? '' : '<button type="button" class="pk-mini-t' + (it.sc ? ' on' : '') + '" data-act="t-sc" data-i="' + o.i + '" aria-pressed="' + !!it.sc + '" title="Multiply by the number of nights">/night</button>') +
          '<button type="button" class="pk-mini-t' + (it.p === 'p' ? ' on' : '') + '" data-act="t-p" data-i="' + o.i + '" aria-pressed="' + (it.p === 'p') + '" title="One for each traveler, or one shared">' + (it.p === 'p' ? 'each' : 'shared') + '</button>' +
          '<button type="button" class="pk-ib sm" data-act="t-x" data-i="' + o.i + '" aria-label="Remove ' + esc(Model.tplItemName(it)) + '">×</button></div>';
      }).join('') + '</div>';
    });
    h += '<form class="pk-add inline" data-act-form="tpl-add"><input class="pk-in" type="text" maxlength="' + Model.NAME_MAX + '" placeholder="Add an item…" aria-label="Add an item to the template" autocomplete="off">' +
      '<button type="submit" class="pk-btn">Add</button></form>';
    return h;
  }

  // suggestions ---------------------------------------------------------------------------------------
  function sugHtml() {
    var h = '<div class="pk-trow"><button type="button" class="pk-back" data-act="' + (U.sugBack || 'home') + '" aria-label="Back">‹</button><div class="pk-ttl"><span class="pk-ttl-n">Built-in suggestions</span></div></div>';
    h += '<p class="pk-help">Turn items on or off for every new list. On a trip, ⋯ → Update list applies the change.</p>';
    h += '<input class="pk-in pk-sug-q" type="search" placeholder="Search suggestions…" aria-label="Search suggestions" value="' + esc(U.sugQ || '') + '" autocomplete="off">';
    h += '<div class="pk-sug-list">' + sugListHtml() + '</div>';
    h += '<button type="button" class="pk-link" data-act="sug-reset">Reset all to the defaults</button>';
    return h;
  }
  function sugListHtml() {
    var q = Model.lower(U.sugQ || ''), by = {};
    Model.rules().forEach(function (r) {
      if (q && Model.lower(r.n).indexOf(q) === -1 && Model.lower(Model.ruleWhen(r)).indexOf(q) === -1) return;
      (by[r.c] || (by[r.c] = [])).push(r);
    });
    var h = '';
    Model.cats().forEach(function (c) {
      var list = by[c.id];
      if (!list) return;
      h += '<div class="pk-tcat"><div class="pk-tcat-h"><span aria-hidden="true">' + c.icon + '</span> ' + esc(c.label) + '</div>' + list.map(function (r) {
        var on = Model.ruleOn(r, state.sug);
        return '<button type="button" class="pk-sugr' + (on ? ' on' : '') + '" data-act="sug-t" data-id="' + r.id + '" role="switch" aria-checked="' + on + '">' +
          '<span class="pk-tog-tx"><span class="pk-tog-t">' + esc(r.n) + '</span><span class="pk-tog-h">' + esc(Model.ruleWhen(r)) + '</span></span><span class="pk-sw" aria-hidden="true"></span></button>';
      }).join('') + '</div>';
    });
    return h || '<div class="pk-none">No suggestions match.</div>';
  }

  // ---- sheets (inside the panel) -------------------------------------------------------------------------
  function openSheet(kind, id) {
    U.sheet = kind; U.sheetId = id || null; U.arm = null;
    renderSheet();
    U.sheetEl.hidden = false;
    U.el.classList.add('pk-sheet-open');
    fitSheet();
    var card = U.sheetEl.querySelector('.pk-sheet-card');
    if (card) {
      card.scrollTop = 0;
      var f = card.querySelector('[data-autofocus]');
      if (f && !coarse()) f.focus();
      else { card.setAttribute('tabindex', '-1'); try { card.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  function closeSheet() {
    if (!U || !U.sheet) return false;
    var had = hadFocus();
    flushItemText();
    U.sheet = null; U.sheetId = null; U.arm = null;
    U.sheetEl.hidden = true;
    U.sheetCard.innerHTML = '';
    U.el.classList.remove('pk-sheet-open');
    if (U.dirty) render(true);
    refocus(had);
    return true;
  }
  function renderSheet() {
    var k = U.sheet, h = '';
    if (k === 'item') h = itemSheetHtml();
    else if (k === 'menu') h = menuSheetHtml();
    else if (k === 'wx') h = wxSheetHtml();
    else if (k === 'save-tpl') h = saveTplHtml();
    else if (k === 'del-trip') h = delTripHtml();
    var had = hadFocus();
    U.sheetCard.innerHTML = h;
    fitSheet();
    refocus(had);
  }
  function fitSheet() { // a divider over the pinned actions only when the sheet scrolls
    if (!U || U.sheetEl.hidden) return;
    U.sheetCard.classList.toggle('pk-scrolls', U.sheetCard.scrollHeight > U.sheetCard.clientHeight + 1);
  }
  function sheetHead(title) {
    return '<div class="pk-sh-h"><span class="pk-sh-t">' + title + '</span><button type="button" class="pk-ib" data-act="sheet-x" aria-label="Close">×</button></div>';
  }
  function itemSheetHtml() {
    var t = trip(), it = t && t.it[U.sheetId];
    if (!it || it.d) return '';
    var name = Model.resolveName(it), cat = Model.resolveCat(it), ann = annotations(t)[it.i] || {};
    var h = sheetHead('Item');
    h += '<label class="pk-lbl" for="pk-it-n">Name</label><input id="pk-it-n" class="pk-in" type="text" data-if="n" value="' + esc(name) + '" maxlength="' + Model.NAME_MAX + '">';
    h += '<div class="pk-grid2"><div><span class="pk-lbl">Quantity</span><div class="pk-qs big">' +
      '<button type="button" class="pk-ib" data-act="it-q" data-v="-1" aria-label="Fewer"' + (it.q <= 1 ? ' disabled' : '') + '>−</button>' +
      '<input class="pk-in pk-qin" type="text" inputmode="numeric" pattern="[0-9]*" data-if="q" value="' + it.q + '" aria-label="Quantity">' +
      '<button type="button" class="pk-ib" data-act="it-q" data-v="1" aria-label="More">+</button></div></div>' +
      '<div><label class="pk-lbl" for="pk-it-c">Category</label><select id="pk-it-c" class="pk-in" data-if="c">' + Model.cats().map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === cat ? ' selected' : '') + '>' + c.icon + ' ' + esc(c.label) + '</option>';
      }).join('') + '</select></div></div>';
    h += '<span class="pk-lbl">Whose</span><div class="pk-who wrap">' +
      '<button type="button" class="pk-wchip' + (!it.w ? ' on' : '') + '" data-act="it-w" data-v="" aria-pressed="' + !it.w + '">Shared</button>' +
      t.p.map(function (p) {
        return '<button type="button" class="pk-wchip' + (it.w === p.id ? ' on' : '') + '" data-act="it-w" data-v="' + p.id + '" aria-pressed="' + (it.w === p.id) + '">' + avatar(t, p.id) + esc(p.n) + '</button>';
      }).join('') + '</div>';
    h += '<span class="pk-lbl">Status</span><div class="pk-seg full st" role="group" aria-label="Status">' + ['', 'p', 'b', 'x'].map(function (s) {
      return '<button type="button" data-act="it-s" data-v="' + s + '" class="st-' + (s || 'n') + (it.s === s ? ' on' : '') + '" aria-pressed="' + (it.s === s) + '">' + STATUS_LABEL[s] + '</button>';
    }).join('') + '</div>';
    h += '<label class="pk-lbl" for="pk-it-nt">Note</label><input id="pk-it-nt" class="pk-in" type="text" data-if="nt" value="' + esc(it.nt || '') + '" placeholder="Optional — e.g. “the blue one”" maxlength="' + Model.NOTE_MAX + '">';
    var info = [];
    if (ann.why) info.push((window.__PackingRules.WX[ann.wf] || ['☁'])[0] + ' ' + ann.why);
    (ann.notes || []).forEach(function (n) { info.push(n === '≤100 ml' ? '💧 Carry-on liquid: 100 ml max' : n); });
    if (it.r) info.push(it.g ? 'From the built-in suggestions' : '');
    else if (!it.g) info.push('Added by hand');
    if (it.t) { var tp = Model.findTpl(state, it.t); if (tp) info.push('From your template “' + tp.nm + '”'); }
    info = info.filter(Boolean);
    if (info.length) h += '<div class="pk-info">' + info.map(esc).join('<br>') + '</div>';
    h += '<div class="pk-sh-foot"><button type="button" class="pk-btn danger' + (U.arm === 'del' ? ' solid' : '') + '" data-act="it-del">' + (U.arm === 'del' ? 'Tap again to delete' : 'Delete') + '</button>' +
      '<span class="pk-sp"></span><button type="button" class="pk-btn primary" data-act="sheet-x">Done</button></div>';
    return h;
  }
  function menuRow(act, icon, label, hint, cls) {
    return '<button type="button" class="pk-mrow' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"><span class="pk-mrow-ic" aria-hidden="true">' + icon + '</span>' +
      '<span class="pk-tog-tx"><span class="pk-tog-t">' + esc(label) + '</span>' + (hint ? '<span class="pk-tog-h">' + esc(hint) + '</span>' : '') + '</span></button>';
  }
  function scopeLabel(t) {
    var w = whoFilter(t), bits = [];
    bits.push(!w ? 'everyone' : w === 's' ? 'shared items' : (Model.traveler(t, w) || {}).n + '’s items');
    bits.push(prefs.show === 'buy' ? 'still to buy' : prefs.show === 'todo' ? 'all items' : 'all items');
    return bits.join(' · ');
  }
  function menuSheetHtml() {
    var t = trip();
    if (!t) return '';
    var canShare = typeof navigator.share === 'function';
    return sheetHead(esc(Model.tripName(t))) + '<div class="pk-menu">' +
      menuRow('m-edit', '✏️', 'Edit trip details', 'Dates, travelers, trip type, activities') +
      menuRow('m-update', '↻', 'Update list', 'Re-check suggestions and the weather') +
      menuRow('m-insert', '⤓', 'Insert into the note', 'A markdown checklist · ' + scopeLabel(t)) +
      (canShare ? menuRow('m-share', '↗', 'Share as text', scopeLabel(t)) : '') +
      menuRow('m-copy', '⧉', 'Copy as text', scopeLabel(t)) +
      menuRow('m-reorder', '⇅', 'Reorder items', 'Drag items within their category') +
      menuRow('m-tpl', '📑', 'Save as a template', 'Reuse this list for future trips') +
      menuRow('m-reset', '○', 'Uncheck everything', 'Start packing again (to-buy and left-out stay)') +
      menuRow('m-del', '🗑', 'Delete trip', '', 'danger') + '</div>';
  }
  function wxSheetHtml() {
    var t = trip();
    if (!t) return '';
    var info = Model.wxInfo(t, unit()), w = info.wx, lab = Model.wxLabel(t, unit()), un = unit();
    var h = sheetHead('Weather · ' + esc(Model.tripName(t)));
    h += '<div class="pk-wxh"><span class="pk-wxh-ic" aria-hidden="true">' + lab.icon + '</span><span class="pk-tog-tx"><span class="pk-tog-t">' + esc(lab.text) + '</span><span class="pk-tog-h">' +
      esc(lab.note + (w && w.f ? ' · checked ' + agoS(w.f) : '')) + '</span></span></div>';
    if (w && w.days.length) {
      h += '<div class="pk-days">' + w.days.map(function (d) {
        var k = w.src === 'hist' ? Model.shiftYear(d[0], 1) : d[0];
        return '<div class="pk-day' + (d[5] ? ' wet' : '') + '"><span class="pk-day-d">' + esc(Model.fmtDay(k)) + '</span><span class="pk-day-i" aria-hidden="true">' + wxIcon(d[1]) + '</span>' +
          '<span class="pk-day-t pk-num">' + (d[2] == null ? '–' : Model.fmtT0(d[2], un)) + ' <small>' + (d[3] == null ? '–' : Model.fmtT0(d[3], un)) + '</small></span>' +
          '<span class="pk-day-p pk-num">' + (d[4] >= 0 ? d[4] + '%' : d[5] ? 'wet' : '') + '</span></div>';
      }).join('') + '</div>';
      if (w.src === 'hist') h += '<p class="pk-help">The trip is more than two weeks away, so this is what the weather did on the same dates last year. The real forecast replaces it once the trip is within range.</p>';
    } else {
      h += '<p class="pk-help">No forecast yet — ' + (offline() ? 'you’re offline, so the list uses ' : 'the list uses ') + 'a seasonal guess for ' + esc(Model.fmtDM(t.s)) + ' in the ' +
        ({ n: 'northern hemisphere', s: 'southern hemisphere', t: 'tropics', d: 'desert' }[Model.climate(t).cl]) + '.</p>';
    }
    // cool / cold / freeze share one reason ("Lows of …"): show only the strongest
    var flags = Object.keys(info.flags).filter(function (f) {
      return !((f === 'cool' && (info.flags.cold || info.flags.freeze)) || (f === 'cold' && info.flags.freeze));
    });
    if (flags.length) {
      h += '<div class="pk-lbl">What it adds</div><div class="pk-wxf">' + flags.map(function (f) {
        var x = window.__PackingRules.WX[f];
        return x ? '<span class="pk-tag wx-' + f + '">' + x[0] + ' ' + esc(info.why[f] || x[1]) + '</span>' : '';
      }).join('') + '</div>';
    }
    h += '<div class="pk-sh-foot"><span class="pk-attr">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)</span><span class="pk-sp"></span>' +
      '<button type="button" class="pk-btn primary" data-act="wx-refresh"' + (U.wxBusy[t.id] ? ' disabled' : '') + '>' + (U.wxBusy[t.id] ? 'Checking…' : 'Check now') + '</button></div>';
    return h;
  }
  function agoS(s) {
    var d = nowS() - s;
    if (d < 90) return 'just now';
    if (d < 3600) return Math.round(d / 60) + ' min ago';
    if (d < 86400) return Math.round(d / 3600) + ' h ago';
    return Math.round(d / 86400) + ' d ago';
  }
  function saveTplHtml() {
    var t = trip();
    if (!t) return '';
    var n = Model.makeTemplate(t, 'x', 'x', nowS()).it.length; // an item per traveler collapses to one entry
    return sheetHead('Save as a template') +
      '<label class="pk-lbl" for="pk-stn">Template name</label><input id="pk-stn" class="pk-in" type="text" data-sf="nm" value="' + esc((U.saveNm != null ? U.saveNm : Model.tripName(t) + ' list')) + '" maxlength="60" data-autofocus>' +
      '<div class="pk-togs"><button type="button" class="pk-tog' + (U.saveAu ? ' on' : '') + '" data-act="st-au" role="switch" aria-checked="' + !!U.saveAu + '">' +
      '<span class="pk-tog-tx"><span class="pk-tog-t">Add to every new list</span><span class="pk-tog-h">For the things you always bring</span></span><span class="pk-sw" aria-hidden="true"></span></button></div>' +
      '<p class="pk-help">Saves ' + Model.plural(n, 'item') + ' (left-out items are skipped). Built-in suggestions keep scaling with each trip’s nights and travelers; per-traveler items stay per traveler.</p>' +
      '<div class="pk-sh-foot"><button type="button" class="pk-btn" data-act="sheet-x">Cancel</button><span class="pk-sp"></span><button type="button" class="pk-btn primary" data-act="st-save">Save template</button></div>';
  }
  function delTripHtml() {
    var t = trip();
    if (!t) return '';
    return sheetHead('Delete this trip?') + '<p class="pk-help">“' + esc(Model.tripName(t)) + '” and its checklist go away on all your devices. Templates you saved from it stay.</p>' +
      '<div class="pk-sh-foot"><button type="button" class="pk-btn" data-act="sheet-x">Keep it</button><span class="pk-sp"></span><button type="button" class="pk-btn danger solid" data-act="del-yes">Delete trip</button></div>';
  }

  // ---- actions --------------------------------------------------------------------------------------
  function go(view, extra) {
    closeSheet();
    U.view = view;
    U.reorder = false;
    for (var k in extra || {}) U[k] = extra[k];
    render();
    U.main.scrollTop = 0;
    if (view === 'trip') autoWx(trip());
  }
  function openTrip(id) {
    if (!Model.findTrip(state, id)) return;
    U.tripId = id; U.ann = null;
    go('trip');
  }
  function newTrip() {
    if (state.trips.length >= Model.MAX_TRIPS) { toast('That’s ' + Model.MAX_TRIPS + ' trips — delete an old one first', 'error', 2600); return; }
    U.form = formFrom(null);
    go('form');
    if (!coarse()) { var i = U.main.querySelector('#pk-dest'); if (i) i.focus(); }
  }
  function editTrip() {
    var t = trip();
    if (!t) return;
    U.form = formFrom(t);
    go('form');
  }
  function formCancel() {
    var f = U.form;
    U.form = null;
    if (f && f.id && Model.findTrip(state, f.id)) { U.tripId = f.id; go('trip'); }
    else go('home');
  }
  function syncNames() {
    if (!U || !U.form) return;
    var inputs = U.main.querySelectorAll('.pk-name');
    for (var i = 0; i < inputs.length; i++) {
      var k = inputs[i].getAttribute('data-name'), j = +inputs[i].getAttribute('data-i');
      U.form.names[k][j] = inputs[i].value;
    }
  }
  function formSave() {
    var f = U.form;
    if (!f) return;
    syncNames();
    if (!Model.isKey(f.s) || !Model.isKey(f.e)) { toast('Pick the dates', 'error'); return; }
    if (f.e < f.s) { toast('The return date is before the departure', 'error', 2200); return; }
    var text = Model.cleanText(f.text, 80);
    var dest = f.dest && f.dest.n === text ? f.dest : text ? { n: text } : null;
    var names = { a: f.names.a.slice(0, f.cnt.a), k: f.names.k.slice(0, f.cnt.k), b: f.names.b.slice(0, f.cnt.b) };
    var fields = { nm: f.nm || '', d: dest, s: f.s, e: f.e, ty: f.ty, ac: f.ac, go: f.go, co: f.co, ld: f.ld, in: f.in, cl: f.cl, sm: f.sm,
      tp: f.tp.filter(function (id) { return !!Model.findTpl(state, id); }) };
    var ns = nowS(), t, res;
    if (f.id) {
      t = Model.findTrip(state, f.id);
      if (!t) { toast('That trip no longer exists', 'error'); go('home'); return; }
      fields.p = Model.resizeTravelers(t.p, f.cnt, names);
      Model.updateTrip(t, fields, ns);
      res = regenerate(t);
      persist();
      U.form = null; U.tripId = t.id;
      var msg = changeSummary(t, res, 'Updated');
      toast(msg || 'Saved — the list already fits', 'success', 2600);
      if (t.wx && !Model.wxFits(t)) U.wxTried[t.id] = false;
    } else {
      fields.p = Model.makeTravelers(f.cnt, names);
      t = Model.newTrip(fields, newId('p'), ns, today());
      res = regenerate(t);
      state.trips.push(t);
      persist();
      U.form = null; U.tripId = t.id;
      toast('Packing list ready — ' + Model.plural(Model.liveCount(t), 'item'), 'success', 2200);
    }
    U.ann = null;
    go('trip');
  }
  function toggleItem(id) {
    var t = trip();
    if (!t) return;
    var st = Model.toggle(t, id, nowS());
    if (st == null) return;
    persist();
    haptic(st === 'p' ? 10 : 5);
    paintToggle(id);
  }
  function itemEdit(fields) {
    var t = trip();
    if (!t || !U.sheetId) return;
    if (Model.editItem(t, U.sheetId, fields, nowS())) {
      persist();
      U.ann = null;
      render(true);
    }
  }
  function itemStatus(s) {
    var t = trip();
    if (!t || !U.sheetId) return;
    if (Model.setStatus(t, U.sheetId, s, nowS())) { persist(); render(true); renderSheet(); }
  }
  // Name / note / quantity typed in the item sheet: saved shortly after typing stops.
  function flushItemText() {
    if (!U) return;
    clearTimeout(U.textT); U.textT = 0;
    var d = U.textDraft;
    U.textDraft = null;
    if (!d) return;
    var t = trip();
    if (!t || !t.it[d.id] || t.it[d.id].d) return;
    var f = {};
    f[d.f] = d.v;
    if (d.f === 'n' && !Model.cleanText(d.v, Model.NAME_MAX)) return;
    if (d.f === 'q' && !(+d.v >= 1)) return;
    if (Model.editItem(t, d.id, f, nowS())) { persist(); render(true); }
  }
  function addFromBar(input) {
    var t = trip(), v = Model.cleanText(input.value, Model.NAME_MAX);
    if (!t || !v) return;
    var w = whoFilter(t);
    var it = Model.addItem(t, { n: v, w: w && w !== 's' ? w : '', s: prefs.show === 'buy' ? 'b' : '' }, newId('c'), nowS());
    if (!it) { toast('That list is full (' + Model.MAX_ITEMS + ' items)', 'error'); return; }
    input.value = '';
    persist();
    var cat = Model.cats().filter(function (c) { return c.id === it.c; })[0];
    if (prefs.col[t.id] && prefs.col[t.id][it.c]) { prefs.col[t.id][it.c] = 0; savePrefs(); }
    U.anim = '.pk-it[data-id="' + cssEsc(it.i) + '"]';
    render(true);
    var row = U.main.querySelector(U.anim || '.pk-it[data-id="' + cssEsc(it.i) + '"]') || U.main.querySelector('.pk-it[data-id="' + cssEsc(it.i) + '"]');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    toast('Added to ' + (cat ? cat.label : 'the list') + ' — tap it to change', 'success', 1600);
  }
  function insertList() {
    var t = trip(), ed = Cade.editor;
    if (!t || !ed) return;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var text = Model.toMarkdown(t, { who: whoFilter(t), show: prefs.show === 'buy' ? 'buy' : 'all', today: today(), unit: unit() });
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = Model.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.packing' });
    closeSheet();
    toast('Checklist inserted — Ctrl+Z to undo', 'success', 1800);
  }
  function exportText(t) { return Model.toText(t, { who: whoFilter(t), show: prefs.show === 'buy' ? 'buy' : 'all', today: today(), unit: unit() }); }
  function copyText(text) {
    var ok = function () { toast('Copied as text', 'success', 1500); };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { toast('Couldn’t copy', 'error'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }
  function shareList() {
    var t = trip();
    if (!t) return;
    var text = exportText(t);
    closeSheet();
    if (typeof navigator.share === 'function') {
      navigator.share({ title: 'Packing list · ' + Model.tripName(t), text: text }).catch(function (e) { if (e && e.name !== 'AbortError') copyText(text); });
    } else copyText(text);
  }
  function updateList() {
    var t = trip();
    if (!t) return;
    closeSheet();
    var res = regenerate(t);
    persist();
    render(true);
    var msg = changeSummary(t, res, 'Updated');
    if (!offline() && t.d && Model.wxPlan(t, today())) {
      U.wxTried[t.id] = false;
      if (msg) toast(msg, 'success', 2600);
      fetchWx(t, !msg);
    } else toast(msg || 'Your list is up to date', msg ? 'success' : 'info', 2400);
  }
  function saveTemplate() {
    var t = trip();
    if (!t) return;
    if (state.tpls.length >= Model.MAX_TPLS) { toast('That’s ' + Model.MAX_TPLS + ' templates — delete one first', 'error', 2400); return; }
    var inp = U.sheetCard.querySelector('[data-sf="nm"]');
    var name = Model.cleanText(inp ? inp.value : U.saveNm, 60) || Model.tripName(t) + ' list';
    var tpl = Model.makeTemplate(t, name, newId('k'), nowS());
    tpl.au = !!U.saveAu;
    state.tpls.push(tpl);
    persist();
    U.saveNm = null; U.saveAu = false;
    closeSheet();
    toast('Saved template “' + tpl.nm + '” — pick it under Start from on a new trip', 'success', 2800);
  }
  function deleteTrip() {
    var t = trip();
    if (!t) return;
    var name = Model.tripName(t);
    Model.removeTrip(state, t.id, nowS());
    persist();
    savePrefs();
    U.tripId = null;
    go('home');
    toast('Deleted “' + name + '”', 'info', 1800);
  }
  function tplEdit(fn) {
    var x = Model.findTpl(state, U.tplId);
    if (!x) return;
    fn(x);
    x.u = Math.max(nowS(), x.u + 1);
    persist();
  }
  function tplUse() {
    var x = Model.findTpl(state, U.tplId);
    if (!x) return;
    var f = formFrom(null);
    if (f.tp.indexOf(x.id) === -1) f.tp.push(x.id);
    x.ty.forEach(function (v) { if (f.ty.indexOf(v) === -1) f.ty.push(v); });
    x.ac.forEach(function (v) { if (f.ac.indexOf(v) === -1) f.ac.push(v); });
    U.form = f;
    go('form');
  }

  // ---- destination search (form) ------------------------------------------------------------------
  function destInput(v) {
    var f = U.form;
    f.text = v;
    if (f.dest && f.dest.n !== v) f.dest = null;
    var sub = U.main.querySelector('.pk-dest-s');
    if (sub) sub.innerHTML = destSub(f);
    clearTimeout(U.destT);
    if (U.destCtrl) { try { U.destCtrl.abort(); } catch (e) {} U.destCtrl = null; }
    var q = v.trim();
    if (q.length < 2 || offline()) { showSugg([]); return; }
    U.destT = setTimeout(function () {
      geocode(q, 6).then(function (list) {
        if (!U || !U.form || U.form.text !== v) return;
        U.sugg = list; U.suggSel = list.length ? 0 : -1;
        showSugg(list);
      }, function () { showSugg([]); });
    }, 300);
  }
  function showSugg(list) {
    var box = U && U.main.querySelector('.pk-sugg');
    if (!box) return;
    U.sugg = list;
    if (!list.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = list.map(function (d, i) {
      return '<button type="button" class="pk-sg' + (i === U.suggSel ? ' sel' : '') + '" role="option" data-act="dest-pick" data-i="' + i + '" aria-selected="' + (i === U.suggSel) + '">' +
        '<span class="pk-sg-n">' + esc(d.n) + '</span><span class="pk-sg-s">' + esc(d.ct || '') + '</span></button>';
    }).join('');
    box.hidden = false;
  }
  function pickDest(i) {
    var d = U.sugg && U.sugg[i], f = U.form;
    if (!d || !f) return;
    f.dest = d; f.text = d.n;
    if (!f.inSet && d.cc) {
      var reg = Model.regionOf(navigator.language || '');
      if (reg) f.in = reg !== d.cc;
    }
    U.sugg = []; showSugg([]);
    var keep = U.main.scrollTop;
    render();
    U.main.scrollTop = keep;
  }

  // ---- events --------------------------------------------------------------------------------------
  function onClick(e) {
    if (!U) return;
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !U.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id'), t = trip(), f = U.form, i, x;
    if (b.tagName === 'FORM') return;
    switch (act) {
      // navigation
      case 'home': go('home'); break;
      case 'new': newTrip(); break;
      case 'trip': openTrip(id); break;
      case 'past': U.pastOpen = !U.pastOpen; render(true); break;
      case 'tpls': go('tpls'); break;
      case 'sug': U.sugBack = U.view === 'tpls' ? 'tpls' : 'home'; U.sugQ = ''; go('sug'); break;
      case 'tpl': U.tplId = id; go('tpl'); break;
      // trip view
      case 'tog': toggleItem(id); break;
      case 'item': if (!U.reorder) openSheet('item', id); break;
      case 'cat':
        if (!t) break;
        var g = Model.view(t, whoFilter(t), prefs.show).cats.filter(function (c) { return c.id === b.getAttribute('data-cat'); })[0];
        if (!g) break;
        var col = prefs.col[t.id] || (prefs.col[t.id] = {});
        col[g.id] = collapsed(t, g) ? 0 : 1;
        savePrefs();
        render(true);
        break;
      case 'who': if (t) { prefs.who[t.id] = v || ''; savePrefs(); render(true); } break;
      case 'show': prefs.show = v; savePrefs(); render(true); break;
      case 'menu': openSheet('menu'); break;
      case 'wx': openSheet('wx'); if (t) autoWx(t); break;
      case 'wx-refresh': if (t) { U.wxTried[t.id] = false; fetchWx(t, true); renderSheet(); } break;
      case 'reorder-done': U.reorder = false; render(true); break;
      // menu
      case 'm-edit': editTrip(); break;
      case 'm-update': updateList(); break;
      case 'm-insert': insertList(); break;
      case 'm-share': shareList(); break;
      case 'm-copy': if (t) { closeSheet(); copyText(exportText(t)); } break;
      case 'm-reorder': closeSheet(); U.reorder = true; render(true); toast('Drag ⠿ to move items within a category', 'info', 2000); break;
      case 'm-tpl': U.saveNm = null; U.saveAu = false; openSheet('save-tpl'); break;
      case 'm-reset':
        if (t) { var n = Model.resetChecks(t, nowS()); persist(); closeSheet(); render(true); toast(n ? 'Unchecked ' + Model.plural(n, 'item') : 'Nothing was checked', 'info', 1600); }
        break;
      case 'm-del': openSheet('del-trip'); break;
      case 'del-yes': deleteTrip(); break;
      case 'st-au': U.saveAu = !U.saveAu; var nmI = U.sheetCard.querySelector('[data-sf="nm"]'); if (nmI) U.saveNm = nmI.value; renderSheet(); break;
      case 'st-save': saveTemplate(); break;
      case 'sheet-x': closeSheet(); break;
      // item sheet
      case 'it-q':
        if (t && t.it[U.sheetId]) { flushItemText(); itemEdit({ q: Math.max(1, t.it[U.sheetId].q + (+v)) }); renderSheet(); }
        break;
      case 'it-w': flushItemText(); itemEdit({ w: v || '' }); renderSheet(); break;
      case 'it-s': flushItemText(); itemStatus(v || ''); break;
      case 'it-del':
        if (U.arm !== 'del') { U.arm = 'del'; renderSheet(); break; }
        if (t && Model.deleteItem(t, U.sheetId, nowS())) {
          var nm = Model.resolveName({ r: '', n: '', i: U.sheetId });
          void nm;
          persist(); U.textDraft = null; closeSheet(); render(true); toast('Deleted', 'info', 1200);
        }
        break;
      // form
      case 'form-cancel': formCancel(); break;
      case 'form-save': formSave(); break;
      case 'dest-pick': pickDest(+b.getAttribute('data-i')); break;
      case 'f-cnt':
        if (f) {
          syncNames();
          var k = b.getAttribute('data-k');
          f.cnt[k] = Math.max(0, Math.min(Model.MAX_PPL, f.cnt[k] + (+v)));
          if (f.cnt.a + f.cnt.k + f.cnt.b > Model.MAX_PPL) f.cnt[k]--;
          if (!f.cnt.a && !f.cnt.k && !f.cnt.b) f.cnt.a = 1;
          render(true);
        }
        break;
      case 'f-ty': case 'f-ac':
        if (f) {
          var arr = act === 'f-ty' ? f.ty : f.ac, at = arr.indexOf(v);
          if (at === -1) arr.push(v); else arr.splice(at, 1);
          b.classList.toggle('on', at === -1);
          b.setAttribute('aria-pressed', String(at === -1));
          if (act === 'f-ty' && v === 'roadtrip' && at === -1 && f.go !== 'drive') { f.go = 'drive'; render(true); }
        }
        break;
      case 'f-go': if (f) { f.go = v; render(true); } break;
      case 'f-tog':
        if (f) { f[v] = !f[v]; if (v === 'in') f.inSet = true; b.classList.toggle('on', f[v]); b.setAttribute('aria-checked', String(f[v])); }
        break;
      case 'f-tp':
        if (f) {
          i = f.tp.indexOf(v);
          if (i === -1) {
            f.tp.push(v);
            x = Model.findTpl(state, v);
            if (x) {
              x.ty.forEach(function (y) { if (f.ty.indexOf(y) === -1) f.ty.push(y); });
              x.ac.forEach(function (y) { if (f.ac.indexOf(y) === -1) f.ac.push(y); });
            }
          } else f.tp.splice(i, 1);
          syncNames();
          render(true);
        }
        break;
      case 'f-more': if (f) { syncNames(); f.more = !f.more; render(true); } break;
      case 'f-cl': if (f) { f.cl = v; render(true); } break;
      // templates
      case 'tpl-new':
        if (state.tpls.length >= Model.MAX_TPLS) { toast('That’s ' + Model.MAX_TPLS + ' templates — delete one first', 'error', 2400); break; }
        x = { id: newId('k'), nm: 'My template', u: nowS(), au: false, ty: [], ac: [], it: [] };
        state.tpls.push(x); persist();
        U.tplId = x.id; go('tpl');
        var tn = U.main.querySelector('#pk-tnm');
        if (tn && !coarse()) { tn.focus(); tn.select(); }
        break;
      case 'tpl-use': tplUse(); break;
      case 'tpl-del':
        x = Model.findTpl(state, U.tplId);
        if (!x) break;
        if (U.arm !== 'tpl-del') { U.arm = 'tpl-del'; b.textContent = 'Tap again'; b.classList.add('danger', 'solid'); break; }
        Model.removeTpl(state, x.id, nowS()); persist(); U.arm = null; go('tpls'); toast('Deleted template “' + x.nm + '”', 'info', 1800);
        break;
      case 't-au': tplEdit(function (y) { y.au = !y.au; }); render(true); break;
      case 't-ty': case 't-ac':
        tplEdit(function (y) {
          var a2 = act === 't-ty' ? y.ty : y.ac, j = a2.indexOf(v);
          if (j === -1) a2.push(v); else a2.splice(j, 1);
        });
        render(true);
        break;
      case 't-q':
        tplEdit(function (y) {
          var it = y.it[+b.getAttribute('data-i')];
          if (!it) return;
          if (v === 'fix') it.q = 1;
          else it.q = Math.max(1, Math.min(Model.MAX_QTY, (it.q || 1) + (+v)));
        });
        render(true);
        break;
      case 't-sc': tplEdit(function (y) { var it = y.it[+b.getAttribute('data-i')]; if (it) { if (it.sc) delete it.sc; else { it.sc = 1; if (!it.q) it.q = 1; } } }); render(true); break;
      case 't-p':
        tplEdit(function (y) {
          var it = y.it[+b.getAttribute('data-i')];
          if (!it) return;
          if (it.p === 'p') { it.p = 's'; it.k = ''; } else { it.p = 'p'; it.k = 'ak'; }
        });
        render(true);
        break;
      case 't-x': tplEdit(function (y) { y.it.splice(+b.getAttribute('data-i'), 1); }); render(true); break;
      // suggestions
      case 'sug-t':
        var r = Model.rule(id);
        if (r) {
          var on = !Model.ruleOn(r, state.sug);
          Model.setSug(state, id, on, nowS());
          persist();
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', String(on));
        }
        break;
      case 'sug-reset':
        if (U.arm !== 'sug-reset') { U.arm = 'sug-reset'; b.textContent = 'Tap again to reset every suggestion'; break; }
        U.arm = null;
        var ns = nowS();
        Model.rules().forEach(function (r2) { if (state.sug[r2.id] && state.sug[r2.id].on !== !r2.off) Model.setSug(state, r2.id, !r2.off, ns); });
        persist(); render(true); toast('Suggestions reset', 'success', 1400);
        break;
    }
  }
  function onSubmit(e) {
    var fm = e.target;
    if (!U || !fm || !fm.getAttribute) return;
    var k = fm.getAttribute('data-act-form');
    if (!k) return;
    e.preventDefault();
    var inp = fm.querySelector('input');
    if (k === 'add') { addFromBar(inp); if (!coarse()) inp.focus(); }
    else if (k === 'tpl-add') {
      var v = Model.cleanText(inp.value, Model.NAME_MAX);
      if (!v) return;
      tplEdit(function (y) { if (y.it.length < 300) y.it.push(Model.normTplItem({ n: v, c: Model.guessCat(v), p: 's' })); });
      render(true);
      var ni = U.main.querySelector('[data-act-form="tpl-add"] input');
      if (ni && !coarse()) ni.focus();
    }
  }
  function onInput(e) {
    if (!U) return;
    var t = e.target, k;
    if (U.form && (k = t.getAttribute('data-f'))) {
      if (k === 'text') { destInput(t.value); return; }
      U.form[k] = t.value;
      if (k === 's' || k === 'e') {
        if (k === 's' && Model.isKey(t.value)) {
          var en = U.main.querySelector('[data-f="e"]');
          if (en) en.min = t.value;
          if (U.form.e < t.value) { U.form.e = Model.addDays(t.value, Model.diffDays(U.form.e, U.form.s) > 0 ? 0 : 0); if (en) en.value = U.form.e; }
        }
        var nn = U.main.querySelector('.pk-nights');
        if (nn) nn.textContent = nightsTxt(U.form);
      }
      return;
    }
    if (t.hasAttribute('data-name') && U.form) { U.form.names[t.getAttribute('data-name')][+t.getAttribute('data-i')] = t.value; return; }
    if ((k = t.getAttribute('data-if')) && k !== 'c') {
      U.textDraft = { id: U.sheetId, f: k, v: t.value };
      clearTimeout(U.textT);
      U.textT = setTimeout(flushItemText, 600);
      return;
    }
    if (t.getAttribute('data-tf') === 'nm') {
      clearTimeout(U.tplT);
      var val = t.value;
      U.tplT = setTimeout(function () { if (U) tplEdit(function (y) { y.nm = Model.cleanText(val, 60) || 'Template'; }); }, 500);
      return;
    }
    if (t.getAttribute('data-sf') === 'nm') { U.saveNm = t.value; return; }
    if (t.classList.contains('pk-sug-q')) {
      U.sugQ = t.value;
      var list = U.main.querySelector('.pk-sug-list');
      if (list) list.innerHTML = sugListHtml();
    }
  }
  function onChange(e) {
    if (!U) return;
    var t = e.target;
    if (t.getAttribute('data-if') === 'c') { flushItemText(); itemEdit({ c: t.value }); return; }
    if (t.getAttribute('data-if')) flushItemText();
    if (t.getAttribute('data-f') === 's' || t.getAttribute('data-f') === 'e') {
      var nn = U.main.querySelector('.pk-nights');
      if (nn && U.form) nn.textContent = nightsTxt(U.form);
    }
  }
  function onFocusOut(e) {
    if (!U) return;
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-if')) flushItemText();
    if (t.getAttribute && t.getAttribute('data-f') === 'text') setTimeout(function () { if (U && U.form && !U.main.contains(document.activeElement && document.activeElement.closest && document.activeElement.closest('.pk-sugg'))) showSugg([]); }, 200);
    if (t.getAttribute && t.getAttribute('data-tf') === 'nm') { clearTimeout(U.tplT); var val = t.value; tplEdit(function (y) { y.nm = Model.cleanText(val, 60) || 'Template'; }); }
    if (U.dirty && !typing() && U.view !== 'form' && U.view !== 'tpl') setTimeout(function () { if (U && U.dirty && !typing()) render(true); }, 250);
  }
  function onKey(e) {
    if (!U || isMin()) return; // parked in the dock: keys belong to the editor
    var t = e.target, tag = t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation(); // typing here must not reach the editor's shortcuts
      if (t.getAttribute('data-f') === 'text' && U.sugg && U.sugg.length) {
        if (k === 'ArrowDown' || k === 'ArrowUp') {
          e.preventDefault();
          U.suggSel = Math.max(0, Math.min(U.sugg.length - 1, (U.suggSel || 0) + (k === 'ArrowDown' ? 1 : -1)));
          showSugg(U.sugg);
          return;
        }
        if (k === 'Enter' && !e.isComposing) { e.preventDefault(); pickDest(U.suggSel >= 0 ? U.suggSel : 0); return; }
        if (k === 'Escape') { e.preventDefault(); showSugg([]); return; }
      }
      if (k === 'Enter' && tag === 'INPUT' && !e.isComposing) {
        if (t.getAttribute('data-if')) { e.preventDefault(); flushItemText(); park(); return; }
        if (t.getAttribute('data-sf') === 'nm') { e.preventDefault(); saveTemplate(); return; }
        if (t.getAttribute('data-f') && U.view === 'form' && t.type !== 'date') { e.preventDefault(); park(); return; }
      }
      if (k === 'Escape') {
        e.preventDefault();
        if (U.sheet) { closeSheet(); return; }
        if (t.value && t.closest('.pk-add')) { t.value = ''; return; }
        park();
      }
      return;
    }
    if (t.classList && t.classList.contains('pk-grip') && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); e.stopPropagation();
      keyMove(t.getAttribute('data-id'), k === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (U.sheet) { closeSheet(); return; }
      if (U.reorder) { U.reorder = false; render(true); return; }
      if (U.view === 'form') { formCancel(); return; }
      if (U.view === 'tpl') { go('tpls'); return; }
      if (U.view === 'tpls' || U.view === 'sug') { go(U.view === 'sug' ? U.sugBack || 'home' : 'home'); return; }
      close();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
  }
  function catIds(t, cat) {
    var g = Model.view(t, whoFilter(t), prefs.show).cats.filter(function (c) { return c.id === cat; })[0];
    return g ? g.items.map(function (x) { return x.i; }) : [];
  }
  function keyMove(id, d) {
    var t = trip();
    if (!t || !t.it[id]) return;
    var cat = Model.resolveCat(t.it[id]), ids = catIds(t, cat), at = ids.indexOf(id);
    if (at < 0 || at + d < 0 || at + d >= ids.length) return;
    if (Model.moveItem(t, id, ids, at + d, nowS())) {
      persist();
      render(true);
      var g = U.main.querySelector('.pk-grip[data-id="' + cssEsc(id) + '"]');
      if (g) g.focus();
    }
  }

  // ---- drag to reorder (the grip captures the pointer) ----
  function onPointerDown(e) {
    if (!U) return;
    var g = e.target && e.target.closest ? e.target.closest('[data-drag]') : null;
    if (!g || !U.reorder || U.drag || (e.button && e.button !== 0)) return;
    var row = g.closest('.pk-it'), list = row && row.parentNode;
    if (!list) return;
    e.preventDefault();
    var rows = [].slice.call(list.querySelectorAll('.pk-it')), from = rows.indexOf(row);
    var pitch = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.offsetHeight;
    U.drag = { g: g, row: row, rows: rows, from: from, to: from, y0: e.clientY, s0: U.main.scrollTop, pitch: pitch || 48, pid: e.pointerId };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    row.classList.add('lift');
    U.el.classList.add('pk-dragging');
    g.addEventListener('pointermove', onDragMove);
    g.addEventListener('pointerup', onDragEnd);
    g.addEventListener('pointercancel', onDragEnd);
    haptic(8);
  }
  function onDragMove(e) {
    var d = U && U.drag;
    if (!d || e.pointerId !== d.pid) return;
    e.preventDefault();
    var mr = U.main.getBoundingClientRect();
    if (e.clientY < mr.top + 28) U.main.scrollTop -= 8;
    else if (e.clientY > mr.bottom - 28) U.main.scrollTop += 8;
    var dy = e.clientY - d.y0 + (U.main.scrollTop - d.s0);
    var to = Math.max(0, Math.min(d.rows.length - 1, d.from + Math.round(dy / d.pitch)));
    d.row.style.transform = 'translateY(' + dy + 'px)';
    if (to === d.to) return;
    d.to = to;
    d.rows.forEach(function (r, i) {
      if (r === d.row) return;
      var s = d.from < to && i > d.from && i <= to ? -d.pitch : to < d.from && i >= to && i < d.from ? d.pitch : 0;
      r.style.transform = s ? 'translateY(' + s + 'px)' : '';
    });
    haptic(4);
  }
  function endDrag() {
    var d = U && U.drag;
    if (!d) return null;
    U.drag = null;
    d.g.removeEventListener('pointermove', onDragMove);
    d.g.removeEventListener('pointerup', onDragEnd);
    d.g.removeEventListener('pointercancel', onDragEnd);
    try { d.g.releasePointerCapture(d.pid); } catch (x) {}
    U.el.classList.remove('pk-dragging');
    return d;
  }
  function onDragEnd(e) {
    var d = endDrag();
    if (!d) return;
    if (e.type === 'pointerup' && d.to !== d.from) {
      var t = trip(), id = d.row.getAttribute('data-id');
      var ids = d.rows.map(function (r) { return r.getAttribute('data-id'); });
      if (t && Model.moveItem(t, id, ids, d.to, nowS())) persist();
    }
    render(true);
  }

  // ---- lifecycle -------------------------------------------------------------------------------------
  function onVis() {
    if (!U) return;
    if (document.hidden) { flushItemText(); if (saveT) persistNow(); }
    else if (U.dirty && !typing() && U.view !== 'form' && U.view !== 'tpl') render(true);
  }
  function onMinimize() {
    if (!U) return;
    flushItemText();
    if (saveT) persistNow();
    if (U.drag) { endDrag(); U.dirty = true; }
  }
  function onRestore() { if (U && U.dirty && !typing()) render(true); }
  function onNet() {
    if (!U || offline()) return;
    var t = trip();
    if (U.view === 'trip' && t) { U.wxTried[t.id] = false; autoWx(t); }
  }
  function cleanup() {
    if (!U) return;
    flushItemText();
    endDrag();
    clearTimeout(U.destT); clearTimeout(U.textT); clearTimeout(U.tplT);
    U.ctrls.forEach(function (c) { try { c.abort(); } catch (e) {} });
    if (U.destCtrl) { try { U.destCtrl.abort(); } catch (e) {} }
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('online', onNet);
    if (U.netOff) { try { U.netOff(); } catch (e) {} }
    if (saveT) persistNow();
    U = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    var existing = document.getElementById(PANEL_ID);
    if (existing) {
      if (Cade.isMinimized && Cade.isMinimized(existing) && Cade.restorePanel) { Cade.restorePanel(existing); return; }
      close();
      return;
    }
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="pk-root" tabindex="-1"><div class="pk-main" tabindex="-1"><div class="pk-none">Loading…</div></div><div class="pk-bar" hidden></div>' +
      '<div class="pk-sheet" hidden><div class="pk-sheet-bg" data-act="sheet-x"></div><div class="pk-sheet-card" role="dialog" aria-modal="true" aria-label="Details"></div></div></div>');
    U = {
      el: el, main: el.querySelector('.pk-main'), bar: el.querySelector('.pk-bar'), sheetEl: el.querySelector('.pk-sheet'), sheetCard: el.querySelector('.pk-sheet-card'),
      view: 'home', tripId: null, tplId: null, form: null, sheet: null, sheetId: null, arm: null, reorder: false, drag: null, dirty: false,
      ann: null, annKey: '', anim: null, pastOpen: false, wxBusy: {}, wxTried: {}, ctrls: [], sugg: [], suggSel: -1, sugQ: '', barHtml: null,
      textT: 0, textDraft: null, destT: 0, destCtrl: null, tplT: 0, netOff: null, saveNm: null, saveAu: false,
    };
    var mine = U;
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('submit', onSubmit);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onNet);
    try { if (Cade.net && Cade.net.on) U.netOff = Cade.net.on(function (on) { if (on) onNet(); }); } catch (e) {}
    loadRules().then(function () {
      if (U !== mine) return;
      if (!state) load();
      // reopen where you were: the trip that's on now / coming next, when there is one
      var td = today(), up = Model.sortTrips(state.trips, td).filter(function (t) { return t.e >= td; });
      if (up.length === 1) { U.tripId = up[0].id; U.view = 'trip'; }
      render();
      if (U.view === 'trip') autoWx(trip());
    }, function (err) {
      if (U !== mine) return;
      U.main.innerHTML = '<div class="pk-none">' + esc(err && err.message || 'Couldn’t load') + '<br><button type="button" class="pk-btn" data-act="retry">Try again</button></div>';
      U.main.querySelector('[data-act="retry"]').addEventListener('click', function () { close(); open(); });
    });
  }

  Cade.registerWidget({
    name: 'Packing Lists',
    description: 'Smart packing checklists from trip, travelers & forecast — check off together, templates, insert into the note',
    icon: '🧳',
    tags: 'packing,packing list,pack,trip,travel,vacation,holiday,luggage,suitcase,carry-on,checklist,travel checklist,weather,forecast,beach,camping,ski,business trip,road trip,family,kids,baby,template',
    open: open,
    close: close,
  });
})();
