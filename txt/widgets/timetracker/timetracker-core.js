/* Time Tracker for Cade.txt — the core (timetracker-core.js): the model, sync
 * and background work. Start and stop timers per client, project and task; a day / week log, a weekly timesheet grid, reports with charts,
 * rounding, earnings, CSV in and out, and Markdown tables for the note.
 *
 * DATA. Clients → projects (a color from the app's pastel workspace palette)
 * → optional tasks. Rates and "billable" are set per client and overridden
 * per project (and the rate per task); the effective rate of an entry is
 * task ?? project ?? client ?? default rate, its billable flag is the entry's
 * own override ?? project ?? client ?? default (time with no project is
 * non-billable unless marked). Entries are { s, e } instants in SECONDS; the
 * running timer is the one entry with e = 0, so it is just a start timestamp:
 * it survives reloads and travels to other devices like any other edit.
 * Days are local 'YYYY-MM-DD' keys; an entry that crosses midnight is cut
 * into per-day pieces for every daily view, total and chart (and rounding
 * applies to each piece), so day sums always equal project sums.
 *
 * SYNC. Cade.syncedBlob('timetracker') is whole-blob last-write-wins in
 * core, so this module merges itself: every client, project, task and entry
 * is a record with an edit time (u); a merge keeps the newer copy of each
 * record (ties broken by content, so merge(a, b) = merge(b, a)), deletions
 * leave tombstones (gone: { id: secs }, kept 180 days), settings have their
 * own edit time. A local shadow copy restores edits that a remote copy
 * replaced while the module wasn't loaded. RUNNING-TIMER CONFLICTS: if two
 * devices start timers before seeing each other's, the merge finds two
 * running entries; both are kept, and the older one is stopped at the newer
 * one's start (its edit time becomes the newer of the two, so every device
 * computes the same result and stale "still running" copies lose).
 *
 * COMPACT STORAGE. Entries serialize as short arrays [id, start, length,
 * edited, project, task, description, tags, billable, device] with trailing
 * defaults dropped. When the blob passes ~180 KB of JSON (the core caps a
 * synced blob at 256 KB after compression and encryption), the oldest months
 * — never the current month or the two before it — are archived: their
 * entries move into Cade.idbStore on this device ('timetracker-arch-YYYY-MM',
 * full detail) and the synced blob keeps a monthly summary per project and
 * task (seconds, billable seconds, count, plus seconds per day). Another
 * device that receives a summary files its own copies of that month's
 * entries into its archive the same way. Reports read the archive when this
 * device has it and fall back to the summaries (approximate: no tags, no
 * per-entry rounding) when it doesn't. Archived months are read-only.
 *
 * FILES. timetracker.js is a small boot file (the only part loaded at app
 * start): it registers the widget and loads this core only when there is
 * work — a timer running at startup, a synced copy from another device with a
 * running timer, or the panel being opened. This file holds the DOM-free
 * Model (exported for timetracker.test.js), the data layer, the footer chip
 * for the running timer and idle detection. It keeps a tiny flag
 * ('cade-timetracker-run') in step with the running timer for the boot file.
 * The panel lives in timetracker-ui.js (+ timetracker.css), loaded on the
 * first open.
 *
 * IDLE. While a timer started on THIS device runs, pointer, key, wheel and
 * visibility events stamp the last activity (saved every 30 s, so a closed
 * tab or a sleeping laptop counts too). The first activity after N idle
 * minutes (device setting, default 15, 0 = off) asks: keep the idle time,
 * discard it (stop at the idle start and continue from the return), split it
 * into its own entry (to assign elsewhere), or stop at the idle start.
 *
 * Blob shape (v1):
 *   { v: 1, cfg: { wk, cur, rate, bill, fmt, u },
 *     cl: [[id, name, rate|null, bill 0|1|2, arch 0|1, u]],
 *     pr: [[id, clientId, name, color, rate|null, bill 0|1|2, arch 0|1, u]],
 *     tk: [[id, projectId, name, rate|null, arch 0|1, u]],
 *     en: [[id, s, len|-1 running, u, p, k, d, 'tag,tag', bill 0|1|2, dev]],
 *     gone: { id: secs }, sum: { 'YYYY-MM': { a, r: [[p, k, secs, billSecs, n]], d: [secs per day] } } }
 *   (bill: 0 = inherit, 1 = billable, 2 = non-billable)
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var HOUR = 3600;
    var MAX_DUR = 999 * HOUR;
    var GONE_KEEP = 180 * 86400, GONE_MAX = 3000;
    var SYNC_BUDGET = 180000;          // serialized JSON characters kept in the synced blob
    var KEEP_MONTHS = 3;               // the current month and the two before it are never archived
    var MAX_CLIENTS = 200, MAX_PROJECTS = 500, MAX_TASKS = 1500, MAX_TAGS = 8;
    var NAME_MAX = 60, DESC_MAX = 200, TAG_MAX = 24;
    var COLORS = ['blue', 'amber', 'purple', 'green', 'pink', 'teal', 'orange', 'neutral'];
    var STEPS = [5, 6, 10, 15, 30];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var MONTH_RE = /^(\d{4})-(\d{2})$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function int(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return NaN;
      v = +v;
      return isFinite(v) ? Math.floor(v) : NaN;
    }
    function ts(v) { v = int(v); return v > 0 ? v : 0; }
    function validId(v) { return typeof v === 'string' && ID_RE.test(v); }
    function refId(v) { return validId(v) ? v : ''; }
    var idSeq = 0;
    function newId(prefix) {
      idSeq = (idSeq + 1) % 1296;
      return prefix + Date.now().toString(36) + idSeq.toString(36) + Math.random().toString(36).slice(2, 5);
    }

    // ---- day keys (local time) ------------------------------------------------
    function keyParts(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return null;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || mo < 1 || mo > 12 || d < 1) return null;
      return new Date(Date.UTC(y, mo - 1, d)).getUTCDate() === d ? [y, mo, d] : null;
    }
    function isKey(k) { return !!keyParts(k); }
    function localKey(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function dayKey(secs) { return localKey(new Date(secs * 1000)); }
    // Local wall-clock time on a day → seconds (a time skipped by DST resolves forward).
    function atLocal(k, h, mi, s) {
      var a = keyParts(k);
      return a ? Math.floor(new Date(a[0], a[1] - 1, a[2], h || 0, mi || 0, s || 0).getTime() / 1000) : NaN;
    }
    function dayStart(k) { return atLocal(k, 0, 0, 0); }
    function utcMs(k) { var a = keyParts(k); return a ? Date.UTC(a[0], a[1] - 1, a[2]) : NaN; }
    function fromUtc(t) {
      var d = new Date(t);
      return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function addDays(k, n) { return fromUtc(utcMs(k) + n * 864e5); }
    function diffDays(a, b) { return Math.round((utcMs(a) - utcMs(b)) / 864e5); }
    function dow(k) { return new Date(utcMs(k)).getUTCDay(); }
    function weekStart(k, wk) { return addDays(k, -((dow(k) - (wk == null ? 1 : wk) + 7) % 7)); }
    function monthOf(k) { return String(k).slice(0, 7); }
    function addMonths(mk, n) {
      var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1 + n;
      y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
      return y + '-' + p2(m + 1);
    }
    function monthEnd(mk) { return addDays(addMonths(mk, 1) + '-01', -1); }
    function daysIn(mk) { return +monthEnd(mk).slice(8, 10); }
    function fmtDay(k, opt) {
      var a = keyParts(k);
      if (!a) return '';
      var d = new Date(Date.UTC(a[0], a[1] - 1, a[2]));
      opt = opt || {};
      return (opt.noDow ? '' : DOW[d.getUTCDay()] + ' ') + MON[a[1] - 1] + ' ' + a[2] + (opt.year ? ', ' + a[0] : '');
    }
    function fmtRange(a, b) {
      var A = keyParts(a), B = keyParts(b);
      if (!A || !B) return '';
      if (a === b) return MON[A[1] - 1] + ' ' + A[2] + ', ' + A[0];
      if (A[0] === B[0] && A[1] === B[1]) return MON[A[1] - 1] + ' ' + A[2] + '–' + B[2] + ', ' + A[0];
      if (A[0] === B[0]) return MON[A[1] - 1] + ' ' + A[2] + ' – ' + MON[B[1] - 1] + ' ' + B[2] + ', ' + A[0];
      return MON[A[1] - 1] + ' ' + A[2] + ', ' + A[0] + ' – ' + MON[B[1] - 1] + ' ' + B[2] + ', ' + B[0];
    }
    // Clock time of an instant: '09:05' (24 h) or '9:05 am'.
    function fmtClock(secs, h12) {
      var d = new Date(secs * 1000), h = d.getHours(), m = p2(d.getMinutes());
      if (!h12) return p2(h) + ':' + m;
      return ((h % 12) || 12) + ':' + m + (h < 12 ? ' am' : ' pm');
    }
    // Pieces of [s, e) cut at local midnights: [{ k, s, e }].
    function splitDays(s, e) {
      var out = [];
      if (!(e > s)) return out;
      var k = dayKey(s), guard = 0;
      while (guard++ < 1200) {
        var nk = addDays(k, 1), ns = dayStart(nk), pe = Math.min(e, ns);
        if (pe > s) out.push({ k: k, s: s, e: pe });
        if (e <= ns) break;
        s = ns; k = nk;
      }
      return out;
    }

    // ---- durations --------------------------------------------------------------
    var UNITS = { h: 3, hr: 3, hrs: 3, hour: 3, hours: 3, m: 2, min: 2, mins: 2, minute: 2, minutes: 2, s: 1, sec: 1, secs: 1, second: 1, seconds: 1 };
    var MULT = { 3: 3600, 2: 60, 1: 1 };
    function capDur(x) { return x >= 0 && x <= MAX_DUR ? x : null; }
    // '1h30', '1h 30m', '90m', '1.5' (hours), '1,5', '1:30', '1:30:15', '45 min', '2 hours'.
    // A bare whole number is hours up to 24 and minutes above ('8' = 8 h, '90' = 90 min).
    function parseDuration(v) {
      if (typeof v === 'number') return isFinite(v) && v >= 0 ? capDur(Math.round(v * 3600)) : null;
      var s = String(v == null ? '' : v).trim().toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
      if (!s) return null;
      var m = /^(\d{1,4}):([0-5]?\d)(?::([0-5]?\d))?$/.exec(s);
      if (m) return capDur(+m[1] * 3600 + +m[2] * 60 + (+m[3] || 0));
      m = /^(\d+(?:\.\d*)?|\.\d+)$/.exec(s);
      if (m) {
        var n = parseFloat(m[1]);
        return capDur(Math.round(m[1].indexOf('.') !== -1 || n <= 24 ? n * 3600 : n * 60));
      }
      var re = /(\d+(?:\.\d+)?|\.\d+)\s*([a-z]*)\s*/g, pos = 0, total = 0, last = 4, x;
      while ((x = re.exec(s)) && x.index === pos) {
        pos = re.lastIndex;
        var rank;
        if (!x[2]) {
          if (last === 3) rank = 2; else if (last === 2) rank = 1; else return null;
        } else if (own(UNITS, x[2])) rank = UNITS[x[2]];
        else return null;
        if (rank >= last) return null;
        last = rank;
        total += parseFloat(x[1]) * MULT[rank];
      }
      if (pos !== s.length || last === 4) return null;
      return capDur(Math.round(total));
    }
    // '+30m' / '-0:15' / '2h' → { op: '+' | '-' | '', secs } (null when unreadable).
    function parseDurationRel(v) {
      var s = String(v == null ? '' : v).trim(), op = '';
      if (/^[+\-−]/.test(s)) { op = s.charAt(0) === '+' ? '+' : '-'; s = s.slice(1); }
      var secs = parseDuration(s);
      return secs == null ? null : { op: op, secs: secs };
    }
    // 'hm' → 1:30 (nearest minute) · 'dec' → 1.50 · 'hms' → 1:30:05
    function fmtDur(secs, fmt) {
      secs = Math.max(0, Math.round(+secs || 0));
      if (fmt === 'dec') return (secs / 3600).toFixed(2);
      if (fmt === 'hms') return Math.floor(secs / 3600) + ':' + p2(Math.floor(secs % 3600 / 60)) + ':' + p2(secs % 60);
      var mins = Math.round(secs / 60);
      return Math.floor(mins / 60) + ':' + p2(mins % 60);
    }
    // Short human form: '45 min', '1 h 30 min', '2 h'.
    function fmtDurWords(secs) {
      var mins = Math.round(Math.max(0, secs) / 60), h = Math.floor(mins / 60), m = mins % 60;
      if (!h) return m + ' min';
      return h + ' h' + (m ? ' ' + m + ' min' : '');
    }

    // ---- rounding (reports and invoices only; raw data never changes) -------------
    function normRound(r) {
      r = r || {};
      var mode = r.mode === 'near' || r.mode === 'up' ? r.mode : 'none';
      var step = STEPS.indexOf(+r.step) !== -1 ? +r.step : 15;
      return { mode: mode, step: step, scope: r.scope === 'total' ? 'total' : 'entry' };
    }
    function roundSecs(secs, r) {
      if (!r || r.mode === 'none' || !(r.step > 0)) return secs;
      var st = r.step * 60;
      if (r.mode === 'up') return Math.ceil(secs / st - 1e-9) * st;
      return Math.round(secs / st) * st;
    }
    function roundLabel(r) {
      r = normRound(r);
      return r.mode === 'none' ? 'No rounding' : (r.mode === 'up' ? 'Up to ' : 'Nearest ') + r.step + ' min' + (r.scope === 'total' ? ' (totals)' : '');
    }

    // ---- sanitizers -------------------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanTag(v) { return cleanText(String(v == null ? '' : v).replace(/^#+/, '').replace(/[,;]/g, ' '), TAG_MAX); }
    function cleanTags(v) {
      var list = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;]/) : [];
      var out = [], seen = {};
      for (var i = 0; i < list.length && out.length < MAX_TAGS; i++) {
        var t = cleanTag(list[i]), lk = t.toLowerCase();
        if (t && !seen[lk]) { seen[lk] = 1; out.push(t); }
      }
      return out;
    }
    function rateIn(v) {
      if (v == null || v === '' || typeof v === 'boolean' || typeof v === 'object') return null;
      var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^\d.\-]/g, ''));
      return isFinite(n) && n >= 0 ? Math.min(1e7, Math.round(n * 100) / 100) : null;
    }
    // null (inherit) · 1 · 0, from anything a form or a CSV might hold.
    function tri(v) {
      if (v == null || v === '') return null;
      if (v === true || v === 1) return 1;
      if (v === false || v === 0) return 0;
      var s = String(v).trim().toLowerCase();
      if (s === '1' || s === 'yes' || s === 'y' || s === 'true' || s === 'billable') return 1;
      if (s === '0' || s === 'no' || s === 'n' || s === 'false' || s === 'non-billable' || s === 'nonbillable') return 0;
      return null;
    }
    function triIn(v) { return v === 1 ? 1 : v === 2 ? 0 : null; }
    function triOut(b) { return b == null ? 0 : b ? 1 : 2; }
    function cleanDev(v) { return typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) ? v : ''; }
    function byName(a, b) {
      var x = a.n.toLowerCase(), y = b.n.toLowerCase();
      return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    }
    function byStart(a, b) { return a.s - b.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }

    // ---- state -------------------------------------------------------------------------
    function emptyState() {
      return { cfg: { wk: 1, cur: '$', rate: 0, bill: 1, fmt: 'hm', u: 0 }, clients: [], projects: [], tasks: [], entries: [], gone: {}, sum: {}, _v: 1 };
    }
    function touch(st) { st._v = (st._v || 0) + 1; }
    function ix(st) {
      if (st._ix && st._ix.v === st._v) return st._ix;
      var o = { v: st._v, c: {}, p: {}, k: {}, e: {}, run: null }, i;
      for (i = 0; i < st.clients.length; i++) o.c[st.clients[i].id] = st.clients[i];
      for (i = 0; i < st.projects.length; i++) o.p[st.projects[i].id] = st.projects[i];
      for (i = 0; i < st.tasks.length; i++) o.k[st.tasks[i].id] = st.tasks[i];
      for (i = 0; i < st.entries.length; i++) { var en = st.entries[i]; o.e[en.id] = en; if (!en.e) o.run = en; }
      st._ix = o;
      return o;
    }
    function running(st) { return ix(st).run; }
    function findEntry(st, id) { return id && own(ix(st).e, id) ? ix(st).e[id] : null; }
    function client(st, id) { return id && own(ix(st).c, id) ? ix(st).c[id] : null; }
    function project(st, id) { return id && own(ix(st).p, id) ? ix(st).p[id] : null; }
    function task(st, id) { return id && own(ix(st).k, id) ? ix(st).k[id] : null; }
    function tasksOf(st, pid) { return st.tasks.filter(function (k) { return k.p === pid; }); }
    function endOf(en, nowS) { return en.e || Math.max(en.s, nowS || 0); }
    function lenOf(en, nowS) { return endOf(en, nowS) - en.s; }

    // Effective settings of an entry.
    function effRate(st, en) {
      var X = ix(st), k = en.k && X.k[en.k], p = en.p && X.p[en.p], c = p && p.c && X.c[p.c];
      if (k && k.rate != null) return k.rate;
      if (p && p.rate != null) return p.rate;
      if (c && c.rate != null) return c.rate;
      return st.cfg.rate || 0;
    }
    function projBill(st, p) {
      var c = p && p.c && client(st, p.c);
      if (p && p.bill != null) return !!p.bill;
      if (c && c.bill != null) return !!c.bill;
      return !!st.cfg.bill;
    }
    function effBill(st, en) {
      if (en.b != null) return !!en.b;
      var p = en.p && project(st, en.p);
      return p ? projBill(st, p) : false;
    }
    function projectRate(st, p) {
      var c = p && p.c && client(st, p.c);
      return p && p.rate != null ? p.rate : c && c.rate != null ? c.rate : st.cfg.rate || 0;
    }
    function nextColor(st) {
      var used = {};
      st.projects.forEach(function (p) { if (!p.arch) used[p.col] = (used[p.col] || 0) + 1; });
      var best = COLORS[0], n = Infinity;
      for (var i = 0; i < COLORS.length - 1; i++) if ((used[COLORS[i]] || 0) < n) { n = used[COLORS[i]] || 0; best = COLORS[i]; }
      return best;
    }

    // ---- normalize / serialize ---------------------------------------------------------
    function normCfg(c) {
      var o = emptyState().cfg;
      if (!isObj(c)) return o;
      o.wk = c.wk === 0 || c.wk === '0' ? 0 : 1;
      o.cur = cleanText(c.cur, 4) || '$';
      o.rate = rateIn(c.rate) || 0;
      o.bill = c.bill === 0 || c.bill === false ? 0 : 1;
      o.fmt = c.fmt === 'dec' ? 'dec' : 'hm';
      o.u = ts(c.u);
      return o;
    }
    function normClient(a) {
      if (!Array.isArray(a) || !validId(a[0])) return null;
      return { id: a[0], n: cleanText(a[1], NAME_MAX) || 'Client', rate: rateIn(a[2]), bill: triIn(a[3]), arch: a[4] === 1, u: ts(a[5]) };
    }
    function normProject(a) {
      if (!Array.isArray(a) || !validId(a[0])) return null;
      return { id: a[0], c: refId(a[1]), n: cleanText(a[2], NAME_MAX) || 'Project', col: COLORS.indexOf(a[3]) !== -1 ? a[3] : 'blue',
        rate: rateIn(a[4]), bill: triIn(a[5]), arch: a[6] === 1, u: ts(a[7]) };
    }
    function normTask(a) {
      if (!Array.isArray(a) || !validId(a[0]) || !validId(a[1])) return null;
      return { id: a[0], p: a[1], n: cleanText(a[2], NAME_MAX) || 'Task', rate: rateIn(a[3]), arch: a[4] === 1, u: ts(a[5]) };
    }
    function normEntry(a) {
      if (!Array.isArray(a) || !validId(a[0])) return null;
      var s = int(a[1]), len = int(a[2]);
      if (!(s > 0) || !(len >= -1) || len > MAX_DUR) return null;
      return { id: a[0], s: s, e: len === -1 ? 0 : s + len, u: ts(a[3]), p: refId(a[4]), k: refId(a[5]), d: cleanText(a[6], DESC_MAX),
        g: cleanTags(a[7]), b: triIn(a[8]), dv: len === -1 ? cleanDev(a[9]) : '' };
    }
    function serClient(c) { return [c.id, c.n, c.rate, triOut(c.bill), c.arch ? 1 : 0, c.u]; }
    function serProject(p) { return [p.id, p.c, p.n, p.col, p.rate, triOut(p.bill), p.arch ? 1 : 0, p.u]; }
    function serTask(k) { return [k.id, k.p, k.n, k.rate, k.arch ? 1 : 0, k.u]; }
    function serEntry(en) {
      var a = [en.id, en.s, en.e ? en.e - en.s : -1, en.u, en.p, en.k, en.d, en.g.join(','), triOut(en.b), en.e ? '' : en.dv];
      while (a.length > 4 && (a[a.length - 1] === '' || a[a.length - 1] === 0)) a.pop();
      return a;
    }
    function normSum(o, mk) {
      if (!isObj(o) || !MONTH_RE.test(mk)) return null;
      var r = [], d = [], i, n = daysIn(mk);
      if (Array.isArray(o.r)) {
        for (i = 0; i < o.r.length && r.length < 2000; i++) {
          var x = o.r[i];
          if (!Array.isArray(x)) continue;
          var secs = ts(x[2]);
          if (!secs) continue;
          r.push([refId(x[0]), refId(x[1]), secs, Math.min(secs, ts(x[3])), ts(x[4])]);
        }
      }
      for (i = 0; i < n; i++) d.push(Array.isArray(o.d) ? ts(o.d[i]) : 0);
      return { a: ts(o.a), r: r, d: d };
    }

    function pickNewer(a, b, ser) {
      if (a.u !== b.u) return a.u > b.u ? a : b;
      return JSON.stringify(ser(a)) >= JSON.stringify(ser(b)) ? a : b;
    }

    // Shared cleanup after load / merge: tombstones, dangling references, archived
    // months, running-timer conflicts, order, pruning.
    function finish(st, nowS) {
      var gone = st.gone, k;
      var alive = function (x) { return !(own(gone, x.id) && gone[x.id] >= x.u); };
      st.clients = st.clients.filter(alive).sort(byName).slice(0, MAX_CLIENTS);
      st.projects = st.projects.filter(alive).sort(byName).slice(0, MAX_PROJECTS);
      st.tasks = st.tasks.filter(alive).sort(byName).slice(0, MAX_TASKS);
      st.entries = st.entries.filter(alive);
      st._ix = null; touch(st);
      var X = ix(st);
      // A record deleted elsewhere: drop references to it (same result on every device).
      st.projects.forEach(function (p) { if (p.c && !X.c[p.c] && own(gone, p.c)) p.c = ''; });
      st.tasks = st.tasks.filter(function (t) { return X.p[t.p] || !own(gone, t.p); });
      st._ix = null; X = ix(st);
      st.entries.forEach(function (en) {
        if (en.p && !X.p[en.p] && own(gone, en.p)) { en.p = ''; en.k = ''; }
        if (en.k && !X.k[en.k] && own(gone, en.k)) en.k = '';
      });
      // Archived months: those entries leave the synced data (the app files them in its archive).
      var drop = [];
      if (Object.keys(st.sum).length) {
        st.entries = st.entries.filter(function (en) {
          if (en.e && own(st.sum, monthOf(dayKey(en.s)))) { drop.push(en); return false; }
          return true;
        });
      }
      st._drop = (st._drop || []).concat(drop);
      resolveRunning(st);
      st.entries.sort(byStart);
      // prune tombstones
      var ks = Object.keys(gone), cutoff = (nowS || 0) - GONE_KEEP;
      for (var i = 0; i < ks.length; i++) { k = ks[i]; if (gone[k] < cutoff) delete gone[k]; }
      ks = Object.keys(gone);
      if (ks.length > GONE_MAX) {
        ks.sort(function (a, b) { return gone[a] - gone[b]; });
        for (i = 0; i < ks.length - GONE_MAX; i++) delete gone[ks[i]];
      }
      st._ix = null; touch(st);
      return st;
    }
    // Two or more running entries (timers started on two devices before they saw
    // each other): keep them all, stop each older one at the next one's start.
    function resolveRunning(st) {
      var run = st.entries.filter(function (en) { return !en.e; }).sort(byStart), changed = false;
      for (var i = 0; i < run.length - 1; i++) {
        var a = run[i], b = run[i + 1];
        a.e = Math.max(a.s, b.s);
        a.u = Math.max(a.u, b.u);
        a.dv = '';
        changed = true;
      }
      if (changed) { st._ix = null; touch(st); }
      return changed;
    }

    function normalize(raw, nowS) {
      var st = emptyState(), i, x, seen;
      if (!isObj(raw)) return st;
      st.cfg = normCfg(raw.cfg);
      if (isObj(raw.gone)) {
        for (var g in raw.gone) if (own(raw.gone, g) && validId(g) && ts(raw.gone[g])) st.gone[g] = ts(raw.gone[g]);
      }
      function take(list, norm, into, max) {
        seen = {};
        if (!Array.isArray(list)) return;
        for (i = 0; i < list.length && into.length < max; i++) {
          x = norm(list[i]);
          if (!x) continue;
          if (own(seen, x.id)) { var at = seen[x.id]; if (x.u > into[at].u) into[at] = x; continue; }
          seen[x.id] = into.length;
          into.push(x);
        }
      }
      take(raw.cl, normClient, st.clients, MAX_CLIENTS * 2);
      take(raw.pr, normProject, st.projects, MAX_PROJECTS * 2);
      take(raw.tk, normTask, st.tasks, MAX_TASKS * 2);
      take(raw.en, normEntry, st.entries, 200000);
      if (isObj(raw.sum)) {
        for (var mk in raw.sum) {
          if (!own(raw.sum, mk)) continue;
          var sm = normSum(raw.sum[mk], mk);
          if (sm) st.sum[mk] = sm;
        }
      }
      return finish(st, nowS);
    }

    function serialize(st) {
      var sum = {}, ks = Object.keys(st.sum).sort(), gone = {}, gk = Object.keys(st.gone).sort(), i;
      for (i = 0; i < ks.length; i++) sum[ks[i]] = st.sum[ks[i]];
      for (i = 0; i < gk.length; i++) gone[gk[i]] = st.gone[gk[i]];
      var c = st.cfg;
      return {
        v: 1,
        cfg: { wk: c.wk, cur: c.cur, rate: c.rate, bill: c.bill, fmt: c.fmt, u: c.u },
        cl: st.clients.map(serClient), pr: st.projects.map(serProject), tk: st.tasks.map(serTask),
        en: st.entries.map(serEntry), gone: gone, sum: sum,
      };
    }
    function sizeOf(st) { return JSON.stringify(serialize(st)).length; }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    function clone(st, nowS) { return normalize(JSON.parse(JSON.stringify(serialize(st))), nowS); }
    // The entries a merge / load moved out of the synced data (archived months): the app files them.
    function takeDropped(st) { var d = st._drop || []; st._drop = []; return d; }

    // ---- merge: newest edit per record; commutative -------------------------------------
    function copy(o) { var r = {}; for (var k in o) if (own(o, k)) r[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; return r; }
    function mergeList(a, b, ser) {
      var map = {}, order = [], i, x;
      for (i = 0; i < a.length; i++) { map[a[i].id] = a[i]; order.push(a[i].id); }
      for (i = 0; i < b.length; i++) {
        x = b[i];
        if (own(map, x.id)) map[x.id] = pickNewer(map[x.id], x, ser);
        else { map[x.id] = x; order.push(x.id); }
      }
      return order.map(function (id) { return copy(map[id]); });
    }
    function merge(local, remote, nowS) {
      var out = emptyState(), k;
      out.cfg = copy(local.cfg.u !== remote.cfg.u ? (local.cfg.u > remote.cfg.u ? local.cfg : remote.cfg)
        : JSON.stringify(local.cfg) >= JSON.stringify(remote.cfg) ? local.cfg : remote.cfg);
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      out.clients = mergeList(local.clients, remote.clients, serClient);
      out.projects = mergeList(local.projects, remote.projects, serProject);
      out.tasks = mergeList(local.tasks, remote.tasks, serTask);
      out.entries = mergeList(local.entries, remote.entries, serEntry);
      [local.sum, remote.sum].forEach(function (s) {
        for (k in s) {
          if (!own(s, k)) continue;
          var cur = out.sum[k];
          if (!cur || s[k].a > cur.a || (s[k].a === cur.a && JSON.stringify(s[k]) > JSON.stringify(cur))) out.sum[k] = s[k];
        }
      });
      out._drop = (local._drop || []).concat(remote._drop || []);
      return finish(out, nowS);
    }

    // ---- clients / projects / tasks -----------------------------------------------------
    function addClient(st, f, nowS, id) {
      if (st.clients.length >= MAX_CLIENTS) return null;
      var c = { id: id || newId('c'), n: cleanText(f.n, NAME_MAX) || 'Client', rate: rateIn(f.rate), bill: tri(f.bill), arch: false, u: nowS };
      st.clients.push(c); st.clients.sort(byName); touch(st);
      return c;
    }
    function updateClient(st, id, f, nowS) {
      var c = client(st, id);
      if (!c) return null;
      if ('n' in f) c.n = cleanText(f.n, NAME_MAX) || c.n;
      if ('rate' in f) c.rate = rateIn(f.rate);
      if ('bill' in f) c.bill = tri(f.bill);
      if ('arch' in f) c.arch = !!f.arch;
      c.u = nowS; st.clients.sort(byName); touch(st);
      return c;
    }
    function removeClient(st, id, nowS) {
      st.clients = st.clients.filter(function (c) { return c.id !== id; });
      st.projects.forEach(function (p) { if (p.c === id) { p.c = ''; p.u = nowS; } });
      st.gone[id] = nowS; st._ix = null; touch(st);
    }
    function addProject(st, f, nowS, id) {
      if (st.projects.length >= MAX_PROJECTS) return null;
      var p = { id: id || newId('p'), c: f.c && client(st, f.c) ? f.c : '', n: cleanText(f.n, NAME_MAX) || 'Project',
        col: COLORS.indexOf(f.col) !== -1 ? f.col : nextColor(st), rate: rateIn(f.rate), bill: tri(f.bill), arch: false, u: nowS };
      st.projects.push(p); st.projects.sort(byName); touch(st);
      return p;
    }
    function updateProject(st, id, f, nowS) {
      var p = project(st, id);
      if (!p) return null;
      if ('n' in f) p.n = cleanText(f.n, NAME_MAX) || p.n;
      if ('c' in f) p.c = f.c && client(st, f.c) ? f.c : '';
      if ('col' in f && COLORS.indexOf(f.col) !== -1) p.col = f.col;
      if ('rate' in f) p.rate = rateIn(f.rate);
      if ('bill' in f) p.bill = tri(f.bill);
      if ('arch' in f) p.arch = !!f.arch;
      p.u = nowS; st.projects.sort(byName); touch(st);
      return p;
    }
    function removeProject(st, id, nowS) {
      var tk = {};
      st.tasks = st.tasks.filter(function (k) { if (k.p === id) { tk[k.id] = 1; st.gone[k.id] = nowS; return false; } return true; });
      st.projects = st.projects.filter(function (p) { return p.id !== id; });
      st.entries.forEach(function (en) { if (en.p === id) { en.p = ''; en.k = ''; en.u = nowS; } });
      st.gone[id] = nowS; st._ix = null; touch(st);
    }
    function addTask(st, f, nowS, id) {
      if (st.tasks.length >= MAX_TASKS || !project(st, f.p)) return null;
      var k = { id: id || newId('k'), p: f.p, n: cleanText(f.n, NAME_MAX) || 'Task', rate: rateIn(f.rate), arch: false, u: nowS };
      st.tasks.push(k); st.tasks.sort(byName); touch(st);
      return k;
    }
    function updateTask(st, id, f, nowS) {
      var k = task(st, id);
      if (!k) return null;
      if ('n' in f) k.n = cleanText(f.n, NAME_MAX) || k.n;
      if ('rate' in f) k.rate = rateIn(f.rate);
      if ('arch' in f) k.arch = !!f.arch;
      k.u = nowS; st.tasks.sort(byName); touch(st);
      return k;
    }
    function removeTask(st, id, nowS) {
      st.tasks = st.tasks.filter(function (k) { return k.id !== id; });
      st.entries.forEach(function (en) { if (en.k === id) { en.k = ''; en.u = nowS; } });
      st.gone[id] = nowS; st._ix = null; touch(st);
    }
    function entryCount(st, kind, id) {
      var n = 0, X = ix(st);
      st.entries.forEach(function (en) {
        if (kind === 'p' ? en.p === id : kind === 'k' ? en.k === id : en.p && X.p[en.p] && X.p[en.p].c === id) n++;
      });
      return n;
    }
    function setCfg(st, f, nowS) {
      var c = st.cfg;
      if ('wk' in f) c.wk = +f.wk === 0 ? 0 : 1;
      if ('cur' in f) c.cur = cleanText(f.cur, 4) || '$';
      if ('rate' in f) c.rate = rateIn(f.rate) || 0;
      if ('bill' in f) c.bill = f.bill ? 1 : 0;
      if ('fmt' in f) c.fmt = f.fmt === 'dec' ? 'dec' : 'hm';
      c.u = nowS; touch(st);
    }

    // ---- entries ---------------------------------------------------------------------------
    function isArchivedMonth(st, secs) { return own(st.sum, monthOf(dayKey(secs))); }
    // '' when [s, e) can be saved; else 'range' | 'long' | 'archived'.
    function checkRange(st, s, e) {
      if (!(s > 0) || !(e >= s)) return 'range';
      if (e - s > MAX_DUR) return 'long';
      if (isArchivedMonth(st, s)) return 'archived';
      return '';
    }
    function applyFields(st, en, f) {
      if ('p' in f) {
        en.p = f.p && project(st, f.p) ? f.p : '';
        if (!('k' in f)) { var t0 = task(st, en.k); if (!t0 || t0.p !== en.p) en.k = ''; }
      }
      if ('k' in f) { var t = task(st, f.k); en.k = t && t.p === en.p ? t.id : ''; }
      if ('d' in f) en.d = cleanText(f.d, DESC_MAX);
      if ('g' in f) en.g = cleanTags(f.g);
      if ('b' in f) en.b = tri(f.b);
    }
    function blank(id, s, e, nowS) { return { id: id || newId('e'), s: s, e: e, u: nowS, p: '', k: '', d: '', g: [], b: null, dv: '' }; }
    function insert(st, en) { st.entries.push(en); st.entries.sort(byStart); st._ix = null; touch(st); return en; }
    function addEntry(st, f, nowS, id) {
      var s = int(f.s), e = int(f.e);
      if (checkRange(st, s, e) || e === s) return null;
      var en = blank(id, s, e, nowS);
      applyFields(st, en, f);
      return insert(st, en);
    }
    function updateEntry(st, id, f, nowS) {
      var en = findEntry(st, id);
      if (!en) return null;
      if (isArchivedMonth(st, en.s)) return null;
      if ('s' in f || 'e' in f) {
        var s = 's' in f ? int(f.s) : en.s;
        if (!en.e) {
          if (!(s > 0)) return null;
          en.s = Math.min(s, nowS);
        } else {
          var e = 'e' in f ? int(f.e) : en.e;
          if (checkRange(st, s, e)) return null;
          en.s = s; en.e = e;
        }
      }
      applyFields(st, en, f);
      en.u = nowS;
      st.entries.sort(byStart); touch(st);
      return en;
    }
    function removeEntry(st, id, nowS) {
      var n = st.entries.length;
      st.entries = st.entries.filter(function (en) { return en.id !== id; });
      if (st.entries.length === n) return false;
      st.gone[id] = nowS; st._ix = null; touch(st);
      return true;
    }
    // Undo: put entry copies back as they were (a deleted one comes back with an edit
    // time newer than its tombstone, so it also returns on the other devices).
    function snapshot(st, ids) {
      return ids.map(function (id) { return findEntry(st, id); }).filter(Boolean).map(function (en) { var c = copy(en); c.g = en.g.slice(); return c; });
    }
    function restoreEntries(st, copies, nowS) {
      copies.forEach(function (c) {
        var u = Math.max(nowS, (st.gone[c.id] || 0) + 1), en = findEntry(st, c.id);
        delete st.gone[c.id];
        if (en) { for (var k in c) if (own(c, k)) en[k] = Array.isArray(c[k]) ? c[k].slice() : c[k]; en.u = u; }
        else { var x = copy(c); x.g = c.g.slice(); x.u = u; st.entries.push(x); }
      });
      st.entries.sort(byStart); st._ix = null; touch(st);
      resolveRunning(st);
    }
    function fieldsOf(en) { return { p: en.p, k: en.k, d: en.d, g: en.g.slice(), b: en.b }; }
    // Start a timer; a running one stops where the new one starts (quick switch).
    function startTimer(st, f, nowS, dv, id) {
      var s = f && f.s != null && int(f.s) > 0 ? Math.min(int(f.s), nowS) : nowS;
      var r = running(st);
      if (r) {
        r.e = Math.max(r.s, s); r.dv = ''; r.u = nowS;
        if (r.e === r.s) { removeEntry(st, r.id, nowS); }
      }
      var en = blank(id, s, 0, nowS);
      en.dv = cleanDev(dv);
      applyFields(st, en, f || {});
      return insert(st, en);
    }
    function stopTimer(st, nowS, at) {
      var r = running(st);
      if (!r) return null;
      var e = at != null ? int(at) : nowS;
      r.e = Math.max(r.s, Math.min(isFinite(e) ? e : nowS, nowS));
      r.dv = ''; r.u = nowS; touch(st);
      return r;
    }
    function restart(st, id, nowS, dv) {
      var en = findEntry(st, id);
      return en ? startTimer(st, fieldsOf(en), nowS, dv) : null;
    }
    // A copy placed right after the original (same length).
    function duplicateEntry(st, id, nowS) {
      var en = findEntry(st, id);
      if (!en || !en.e) return null;
      var len = en.e - en.s, f = fieldsOf(en);
      f.s = en.e; f.e = en.e + len;
      if (checkRange(st, f.s, f.e)) return null;
      return addEntry(st, f, nowS);
    }
    // Cut an entry in two at `at` (a running one keeps running as the second part).
    function splitEntry(st, id, at, nowS) {
      var en = findEntry(st, id);
      at = int(at);
      if (!en || !(at > en.s) || !(at < endOf(en, nowS)) || isArchivedMonth(st, en.s)) return null;
      var b = blank(null, at, en.e, nowS), f = fieldsOf(en);
      applyFields(st, b, f);
      if (!en.e) { b.dv = en.dv; en.dv = ''; }
      en.e = at; en.u = nowS;
      insert(st, b);
      return [en, b];
    }
    // Merge stopped entries into the earliest one: it keeps its start and the time
    // they cover together (gaps aren't added, overlaps aren't counted twice).
    function mergeEntries(st, ids, nowS) {
      var list = [], i;
      for (i = 0; i < ids.length; i++) { var en = findEntry(st, ids[i]); if (en && list.indexOf(en) === -1) list.push(en); }
      if (list.length < 2) return null;
      for (i = 0; i < list.length; i++) if (!list[i].e || isArchivedMonth(st, list[i].s)) return null;
      list.sort(byStart);
      var keep = list[0], covered = 0, curS = keep.s, curE = keep.e, tags = keep.g.slice(), desc = keep.d;
      for (i = 1; i < list.length; i++) {
        var x = list[i];
        if (x.s > curE) { covered += curE - curS; curS = x.s; curE = x.e; } else if (x.e > curE) curE = x.e;
        tags = cleanTags(tags.concat(x.g));
        if (!desc && x.d) desc = x.d;
      }
      covered += curE - curS;
      keep.e = keep.s + covered; keep.g = tags; keep.d = desc; keep.u = nowS;
      for (i = 1; i < list.length; i++) removeEntry(st, list[i].id, nowS);
      touch(st);
      return keep;
    }
    // Idle time: 'keep' | 'discard' (stop at idleFrom, continue from `back`) |
    // 'split' (the idle span becomes its own entry, the timer continues from `back`) |
    // 'stop' (stop at idleFrom). → { changed, run, idle } or null.
    function resolveIdle(st, action, idleFrom, back, nowS, opt) {
      var r = running(st);
      opt = opt || {};
      if (!r) return null;
      idleFrom = Math.max(r.s, Math.min(int(idleFrom), nowS));
      back = Math.max(idleFrom, Math.min(int(back) || nowS, nowS));
      if (action === 'keep' || !(back > idleFrom || action === 'stop')) return { changed: false, run: r, idle: null };
      var f = fieldsOf(r), dv = r.dv, idle = null, run = null;
      if (action === 'stop') {
        r.e = idleFrom; r.dv = ''; r.u = nowS;
        if (r.e === r.s) removeEntry(st, r.id, nowS);
        touch(st);
        return { changed: true, run: null, idle: null };
      }
      if (idleFrom === r.s) {
        if (action === 'discard') { r.s = back; r.u = nowS; st.entries.sort(byStart); touch(st); return { changed: true, run: r, idle: null }; }
        removeEntry(st, r.id, nowS);
      } else {
        r.e = idleFrom; r.dv = ''; r.u = nowS;
      }
      if (action === 'split') {
        idle = blank(null, idleFrom, back, nowS);
        applyFields(st, idle, { p: opt.p || '', d: opt.d != null ? opt.d : 'Away from the computer' });
        insert(st, idle);
      }
      run = blank(null, back, 0, nowS);
      run.dv = dv;
      applyFields(st, run, f);
      insert(st, run);
      return { changed: true, run: run, idle: idle };
    }

    // ---- queries ------------------------------------------------------------------------------
    // Day pieces of the entries that touch [r0, r1), newest first:
    // [{ en, k, s, e, secs, from: started an earlier day, to: runs into a later day }]
    function piecesIn(st, r0, r1, nowS, list) {
      var out = [];
      list = list || st.entries;
      for (var i = 0; i < list.length; i++) {
        var en = list[i], e = endOf(en, nowS);
        if (e <= r0 || en.s >= r1) continue;
        if (e === en.s) { if (en.s >= r0 && en.s < r1) out.push({ en: en, k: dayKey(en.s), s: en.s, e: e, secs: 0, from: false, to: false }); continue; }
        var ps = splitDays(Math.max(en.s, r0), Math.min(e, r1));
        for (var j = 0; j < ps.length; j++) {
          out.push({ en: en, k: ps[j].k, s: ps[j].s, e: ps[j].e, secs: ps[j].e - ps[j].s, from: ps[j].s > en.s, to: ps[j].e < e });
        }
      }
      out.sort(function (a, b) { return b.s - a.s || (a.en.id < b.en.id ? 1 : -1); });
      return out;
    }
    function dayPieces(st, k, nowS) { return piecesIn(st, dayStart(k), dayStart(addDays(k, 1)), nowS); }
    function dayTotals(st, k0, n, nowS) {
      var out = {}, i;
      for (i = 0; i < n; i++) out[addDays(k0, i)] = 0;
      piecesIn(st, dayStart(k0), dayStart(addDays(k0, n)), nowS).forEach(function (pc) { if (own(out, pc.k)) out[pc.k] += pc.secs; });
      return out;
    }
    // Overlapping entries among `list` (running ones end now): { id: [ids it overlaps] }.
    function overlaps(list, nowS) {
      var a = [], out = {}, active = [], i, j;
      for (i = 0; i < list.length; i++) { var en = list[i], e = endOf(en, nowS); if (e > en.s) a.push({ id: en.id, s: en.s, e: e }); }
      a.sort(function (x, y) { return x.s - y.s; });
      for (i = 0; i < a.length; i++) {
        var x = a[i];
        active = active.filter(function (y) { return y.e > x.s; });
        for (j = 0; j < active.length; j++) {
          (out[x.id] || (out[x.id] = [])).push(active[j].id);
          (out[active[j].id] || (out[active[j].id] = [])).push(x.id);
        }
        active.push(x);
      }
      return out;
    }
    // Distinct recent (project, task, description) combos, newest first.
    function recent(st, n) {
      var seen = {}, out = [], X = ix(st);
      for (var i = st.entries.length - 1; i >= 0 && out.length < n; i--) {
        var en = st.entries[i];
        if (!en.p && !en.d) continue;
        var p = en.p && X.p[en.p];
        if (p && p.arch) continue;
        var key = en.p + '|' + en.k + '|' + en.d.toLowerCase();
        if (own(seen, key)) continue;
        seen[key] = 1;
        out.push(en);
      }
      return out;
    }
    function labelOf(st, en) {
      var p = project(st, en.p), k = task(st, en.k), c = p && client(st, p.c);
      return { project: p ? p.n : en.p ? 'Unknown project' : 'No project', task: k ? k.n : '', client: c ? c.n : '', color: p ? p.col : 'neutral' };
    }
    function search(st, q, limit) {
      var terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), out = [];
      if (!terms.length) return out;
      for (var i = st.entries.length - 1; i >= 0 && out.length < (limit || 200); i--) {
        var en = st.entries[i], L = labelOf(st, en);
        var hay = (en.d + ' ' + L.project + ' ' + L.task + ' ' + L.client + ' ' + en.g.map(function (t) { return '#' + t; }).join(' ')).toLowerCase();
        var ok = true;
        for (var j = 0; j < terms.length; j++) if (hay.indexOf(terms[j]) === -1) { ok = false; break; }
        if (ok) out.push(en);
      }
      return out;
    }
    function allTags(st) {
      var count = {}, name = {};
      st.entries.forEach(function (en) { en.g.forEach(function (t) { var l = t.toLowerCase(); count[l] = (count[l] || 0) + 1; name[l] = name[l] || t; }); });
      return Object.keys(count).sort(function (a, b) { return count[b] - count[a] || (a < b ? -1 : 1); }).map(function (l) { return name[l]; });
    }

    // ---- filters -------------------------------------------------------------------------------
    // f: { cl: [clientIds, '' = no client], pr: [projectIds, '' = no project], tg: [tags], bill: 'all' | 'b' | 'nb', q }
    function makeFilter(st, f) {
      f = f || {};
      var X = ix(st), cl = f.cl && f.cl.length ? f.cl : null, pr = f.pr && f.pr.length ? f.pr : null;
      var tg = f.tg && f.tg.length ? f.tg.map(function (t) { return String(t).toLowerCase(); }) : null;
      var terms = f.q ? String(f.q).toLowerCase().split(/\s+/).filter(Boolean) : null;
      return function (en) {
        if (pr && pr.indexOf(en.p) === -1) return false;
        if (cl) { var p = en.p && X.p[en.p]; if (cl.indexOf(p ? p.c : '') === -1) return false; }
        if (tg) { var hit = false; for (var i = 0; i < en.g.length; i++) if (tg.indexOf(en.g[i].toLowerCase()) !== -1) { hit = true; break; } if (!hit) return false; }
        if (f.bill === 'b' && !effBill(st, en)) return false;
        if (f.bill === 'nb' && effBill(st, en)) return false;
        if (terms) {
          var L = labelOf(st, en), hay = (en.d + ' ' + L.project + ' ' + L.task + ' ' + L.client + ' ' + en.g.join(' ')).toLowerCase();
          for (var j = 0; j < terms.length; j++) if (hay.indexOf(terms[j]) === -1) return false;
        }
        return true;
      };
    }

    // ---- weekly timesheet grid ------------------------------------------------------------------
    function rowKey(p, k) { return (p || '') + '|' + (k || ''); }
    function weekGrid(st, k0, nowS, f) {
      var days = [], i, rows = {}, order = [], filt = makeFilter(st, f);
      for (i = 0; i < 7; i++) days.push(addDays(k0, i));
      var list = st.entries.filter(filt);
      piecesIn(st, dayStart(k0), dayStart(addDays(k0, 7)), nowS, list).forEach(function (pc) {
        var key = rowKey(pc.en.p, pc.en.k), r = rows[key];
        if (!r) { r = rows[key] = { key: key, p: pc.en.p, k: pc.en.k, cells: [0, 0, 0, 0, 0, 0, 0], total: 0, run: false }; order.push(key); }
        var di = diffDays(pc.k, k0);
        if (di >= 0 && di < 7) { r.cells[di] += pc.secs; r.total += pc.secs; }
        if (!pc.en.e) r.run = true;
      });
      var out = order.map(function (k) { return rows[k]; });
      var X = ix(st);
      out.sort(function (a, b) {
        var pa = X.p[a.p], pb = X.p[b.p];
        var na = (pa ? pa.n : '\uffff') + '|' + (X.k[a.k] ? X.k[a.k].n : ''), nb = (pb ? pb.n : '\uffff') + '|' + (X.k[b.k] ? X.k[b.k].n : '');
        return na.toLowerCase() < nb.toLowerCase() ? -1 : na.toLowerCase() > nb.toLowerCase() ? 1 : 0;
      });
      var cols = [0, 0, 0, 0, 0, 0, 0], total = 0;
      out.forEach(function (r) { for (var j = 0; j < 7; j++) cols[j] += r.cells[j]; total += r.total; });
      return { days: days, rows: out, cols: cols, total: total };
    }
    // Set a timesheet cell (one project/task on one day) to `secs`. More time extends the
    // row's last entry that day when that stays clear of other entries, else adds an entry
    // after the day's last one (from 9:00). Less time trims the row's latest pieces first
    // (a running entry is never trimmed). → { total, changed } — total is what the cell holds now.
    function setCell(st, p, k, key, secs, nowS) {
      secs = Math.max(0, Math.min(86400, Math.round(secs)));
      var D0 = dayStart(key), D1 = dayStart(addDays(key, 1));
      if (isArchivedMonth(st, D0)) return { total: null, changed: false, err: 'archived' };
      var mine = function (en) { return (en.p || '') === (p || '') && (en.k || '') === (k || ''); };
      var all = piecesIn(st, D0, D1, nowS), row = all.filter(function (pc) { return mine(pc.en); });
      var cur = 0;
      row.forEach(function (pc) { cur += pc.secs; });
      if (secs === cur) return { total: cur, changed: false };
      var changed = false;
      if (secs > cur) {
        var add = secs - cur, lastEnd = 0, i;
        for (i = 0; i < all.length; i++) lastEnd = Math.max(lastEnd, Math.min(all[i].e, D1));
        // extend the row's last stopped entry of the day when nothing follows it
        var last = null;
        row.forEach(function (pc) { if (pc.en.e && pc.en.e <= D1 && (!last || pc.en.e > last.e)) last = pc.en; });
        if (last && last.e === lastEnd && last.e + add <= D1 && last.e - last.s + add <= MAX_DUR) {
          last.e += add; last.u = nowS; touch(st);
          return { total: secs, changed: true };
        }
        var start = Math.max(atLocal(key, 9, 0, 0), lastEnd || 0);
        if (start + add > D1) start = D1 - add;
        if (start < D0) start = D0;
        var en = blank(null, start, start + add, nowS);
        applyFields(st, en, { p: p, k: k });
        insert(st, en);
        return { total: secs, changed: true };
      }
      var need = cur - secs;
      row.sort(function (a, b) { return b.e - a.e || b.s - a.s; });
      for (var j = 0; j < row.length && need > 0; j++) {
        var pc = row[j], x = pc.en;
        if (!x.e || pc.secs <= 0) continue;
        var cutBy = Math.min(need, pc.secs);
        if (x.s >= D0 && x.e <= D1) {
          if (cutBy >= x.e - x.s) removeEntry(st, x.id, nowS);
          else { x.e -= cutBy; x.u = nowS; }
        } else if (x.e <= D1) { x.e -= cutBy; x.u = nowS; }               // started an earlier day
        else if (x.s >= D0) { x.s += cutBy; x.u = nowS; }                 // runs into the next day
        else continue;                                                    // spans the whole day
        need -= cutBy; changed = true;
      }
      if (changed) { st.entries.sort(byStart); st._ix = null; touch(st); }
      return { total: secs + need, changed: changed };
    }

    // ---- reports -----------------------------------------------------------------------------------
    // o: { from, to (inclusive day keys), cl, pr, tg, bill, q, round, extra: [archived entries],
    //      loaded: { 'YYYY-MM': true } (archive months present in extra), prev: true }
    function report(st, o, nowS) {
      o = o || {};
      var from = o.from, to = o.to, rnd = normRound(o.round);
      var r0 = dayStart(from), r1 = dayStart(addDays(to, 1));
      var filt = makeFilter(st, o), X = ix(st);
      var res = { from: from, to: to, round: rnd, total: 0, raw: 0, bill: 0, nonBill: 0, amount: 0, n: 0,
        projects: [], clients: [], tags: [], days: {}, lines: [], approx: [], count: 0 };
      var P = {}, C = {}, T = {}, L = {}, seen = {};
      var list = o.extra && o.extra.length ? st.entries.concat(o.extra) : st.entries;
      function proj(pid) {
        if (!P[pid]) {
          var pp = X.p[pid];
          P[pid] = { p: pid, c: pp ? pp.c : '', secs: 0, raw: 0, bill: 0, amount: 0, n: 0, tasks: {} };
        }
        return P[pid];
      }
      function line(pid, kid, b, rate) {
        var key = pid + '|' + kid + '|' + (b ? 1 : 0) + '|' + rate;
        return L[key] || (L[key] = { p: pid, k: kid, b: b, rate: rate, raw: 0, secs: 0, n: 0 });
      }
      function addDay(k, pid, secs) {
        var d = res.days[k] || (res.days[k] = { total: 0, parts: {} });
        d.total += secs; d.parts[pid] = (d.parts[pid] || 0) + secs;
      }
      for (var i = 0; i < list.length; i++) {
        var en = list[i], e = endOf(en, nowS);
        if (e <= r0 || en.s >= r1 || !filt(en)) continue;
        var b = effBill(st, en), rate = effRate(st, en), ps = splitDays(Math.max(en.s, r0), Math.min(e, r1));
        if (!ps.length) continue;
        var pr = proj(en.p || ''), ln = line(en.p || '', en.k || '', b, rate);
        if (!seen[en.id]) { seen[en.id] = 1; pr.n++; ln.n++; res.count++; }
        for (var j = 0; j < ps.length; j++) {
          var raw = ps[j].e - ps[j].s, secs = rnd.scope === 'entry' ? roundSecs(raw, rnd) : raw;
          ln.raw += raw; ln.secs += secs; pr.raw += raw;
          addDay(ps[j].k, en.p || '', secs);
          var tags = en.g.length ? en.g : [''];
          for (var t = 0; t < tags.length; t++) { var tk = tags[t].toLowerCase(); T[tk] = T[tk] || { tag: tags[t], secs: 0 }; T[tk].secs += secs; }
        }
      }
      // Archived months this device has no detail for: the synced monthly summaries.
      if (o.sums !== false && !(o.tg && o.tg.length) && !o.q) {
        var mk = monthOf(from), endMk = monthOf(to), guard = 0;
        while (mk <= endMk && guard++ < 600) {
          var sm = st.sum[mk];
          if (sm && !(o.loaded && o.loaded[mk])) {
            var monthSecs = 0, inRange = 0;
            sm.d.forEach(function (x, di) { monthSecs += x; var kk = mk + '-' + p2(di + 1); if (kk >= from && kk <= to) inRange += x; });
            if (inRange > 0 && monthSecs > 0) {
              res.approx.push(mk);
              var frac = inRange / monthSecs;
              sm.r.forEach(function (row) {
                var fake = { p: row[0], k: row[1], g: [], d: '', b: null };
                if (!filt(fake)) return;
                var pp = X.p[row[0]], rate2 = effRate(st, fake);
                var bs = Math.round(row[3] * frac), ns = Math.round((row[2] - row[3]) * frac);
                [[bs, true], [ns, false]].forEach(function (pair) {
                  if (!pair[0]) return;
                  if (o.bill === 'b' && !pair[1]) return;
                  if (o.bill === 'nb' && pair[1]) return;
                  var l2 = line(row[0], row[1], pair[1], rate2);
                  l2.raw += pair[0]; l2.secs += pair[0];
                  proj(row[0]).raw += pair[0];
                });
                sm.d.forEach(function (x, di) {
                  var kk = mk + '-' + p2(di + 1);
                  if (kk >= from && kk <= to && x) addDay(kk, row[0], Math.round(x * row[2] / monthSecs));
                });
                if (pp) proj(row[0]).n += row[4];
              });
            }
          }
          mk = addMonths(mk, 1);
        }
      }
      // Totals come from the lines (so rounding totals rounds each project / task line).
      Object.keys(L).forEach(function (key) {
        var l = L[key];
        if (rnd.scope === 'total') l.secs = roundSecs(l.raw, rnd);
        l.amount = l.b ? Math.round(l.secs / 3600 * l.rate * 100) / 100 : 0;
        var pr2 = proj(l.p), kk = l.k || '';
        pr2.secs += l.secs; pr2.amount += l.amount;
        if (l.b) pr2.bill += l.secs;
        pr2.tasks[kk] = (pr2.tasks[kk] || 0) + l.secs;
        res.total += l.secs; res.raw += l.raw; res.amount += l.amount;
        if (l.b) res.bill += l.secs; else res.nonBill += l.secs;
        res.lines.push(l);
      });
      res.amount = Math.round(res.amount * 100) / 100;
      res.projects = Object.keys(P).map(function (k) { var x = P[k]; x.amount = Math.round(x.amount * 100) / 100; return x; })
        .filter(function (x) { return x.secs > 0 || x.raw > 0; })
        .sort(function (a, b) { return b.secs - a.secs || (a.p < b.p ? -1 : 1); });
      res.projects.forEach(function (x) {
        var c = C[x.c] || (C[x.c] = { c: x.c, secs: 0, bill: 0, amount: 0 });
        c.secs += x.secs; c.bill += x.bill; c.amount = Math.round((c.amount + x.amount) * 100) / 100;
      });
      res.clients = Object.keys(C).map(function (k) { return C[k]; }).sort(function (a, b) { return b.secs - a.secs; });
      res.tags = Object.keys(T).map(function (k) { return T[k]; }).sort(function (a, b) { return b.secs - a.secs; });
      res.n = res.count;
      res.ndays = diffDays(to, from) + 1;
      if (o.prev !== false) {
        // A range still in progress (o.asOf = today, inside it) compares with the same
        // number of days at the start of the previous period, not the whole of it.
        // Whole calendar months and years compare with the previous month / year.
        var len = res.ndays, pf = addDays(from, -len), pt = addDays(from, -1), part = false, fm = monthOf(from);
        if (from === fm + '-01' && to === monthEnd(fm)) { pf = addMonths(fm, -1) + '-01'; pt = monthEnd(addMonths(fm, -1)); }
        else if (from.slice(5) === '01-01' && to === from.slice(0, 4) + '-12-31') { pf = (+from.slice(0, 4) - 1) + '-01-01'; pt = (+from.slice(0, 4) - 1) + '-12-31'; }
        if (o.asOf && isKey(o.asOf) && o.asOf >= from && o.asOf < to) {
          var cut = addDays(pf, diffDays(o.asOf, from));
          if (cut < pt) pt = cut;
          part = true;
        }
        var q = {}; for (var kq in o) if (own(o, kq)) q[kq] = o[kq];
        q.from = pf; q.to = pt; q.prev = false;
        var pv = report(st, q, nowS);
        res.prev = { from: pf, to: pt, part: part, total: pv.total, bill: pv.bill, amount: pv.amount };
        res.delta = { total: pct(res.total, pv.total), bill: pct(res.bill, pv.bill), amount: pct(res.amount, pv.amount) };
      }
      return res;
    }
    function pct(cur, prev) { return prev > 0 ? (cur - prev) / prev : cur > 0 ? null : 0; }
    // Chart buckets for a report: day (≤ 35 days), week (≤ 26 weeks) or month.
    function buckets(rep, wk) {
      var n = rep.ndays || diffDays(rep.to, rep.from) + 1, unit = n <= 35 ? 'day' : n <= 182 ? 'week' : 'month', out = [], map = {};
      for (var i = 0; i < n; i++) {
        var k = addDays(rep.from, i), key = unit === 'day' ? k : unit === 'week' ? weekStart(k, wk) : monthOf(k);
        if (!map[key]) { map[key] = { key: key, unit: unit, from: k, to: k, total: 0, parts: {} }; out.push(map[key]); }
        var b = map[key], d = rep.days[k];
        b.to = k;
        if (d) { b.total += d.total; for (var p in d.parts) if (own(d.parts, p)) b.parts[p] = (b.parts[p] || 0) + d.parts[p]; }
      }
      return out;
    }
    // Invoice-ready summary per client: billable lines (hours × rate), rounded per the report.
    function invoice(st, rep) {
      var X = ix(st), by = {}, out = [];
      rep.lines.forEach(function (l) {
        var p = X.p[l.p], cid = p ? p.c : '';
        var c = by[cid] || (by[cid] = { c: cid, name: cid && X.c[cid] ? X.c[cid].n : 'No client', lines: [], secs: 0, amount: 0, nonBill: 0 });
        if (!l.b) { c.nonBill += l.secs; return; }
        if (!l.secs) return;
        var k = X.k[l.k];
        c.lines.push({ p: l.p, k: l.k, label: (p ? p.n : 'No project') + (k ? ' · ' + k.n : ''), secs: l.secs, rate: l.rate, amount: l.amount });
        c.secs += l.secs; c.amount = Math.round((c.amount + l.amount) * 100) / 100;
      });
      Object.keys(by).forEach(function (k) {
        var c = by[k];
        c.lines.sort(function (a, b) { return a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1; });
        if (c.lines.length || c.nonBill) out.push(c);
      });
      out.sort(function (a, b) { return b.amount - a.amount || b.secs - a.secs; });
      return out;
    }

    // ---- money / markdown ------------------------------------------------------------------------
    function fmtMoney(n, cur) {
      n = Math.round((+n || 0) * 100) / 100;
      var neg = n < 0, s = Math.abs(n).toFixed(2), parts = s.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (neg ? '−' : '') + (cur == null ? '$' : cur) + parts.join('.');
    }
    function mdCell(s) { return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' '); }
    function mdTable(head, rows, right) {
      var out = ['| ' + head.map(mdCell).join(' | ') + ' |', '|' + head.map(function (h, i) { return right && right[i] ? ' ---: ' : ' --- '; }).join('|') + '|'];
      rows.forEach(function (r) { out.push('| ' + r.map(mdCell).join(' | ') + ' |'); });
      return out.join('\n');
    }
    function mdReport(st, rep) {
      var fmt = st.cfg.fmt, cur = st.cfg.cur, X = ix(st), money = rep.amount > 0;
      var head = ['Project', 'Client', 'Hours', 'Billable'].concat(money ? ['Amount'] : []);
      var rows = rep.projects.map(function (x) {
        var p = X.p[x.p], c = p && X.c[p.c];
        return [p ? p.n : x.p ? 'Unknown project' : 'No project', c ? c.n : '', fmtDur(x.secs, fmt), fmtDur(x.bill, fmt)].concat(money ? [fmtMoney(x.amount, cur)] : []);
      });
      rows.push(['**Total**', '', '**' + fmtDur(rep.total, fmt) + '**', '**' + fmtDur(rep.bill, fmt) + '**'].concat(money ? ['**' + fmtMoney(rep.amount, cur) + '**'] : []));
      var title = '**Time report** · ' + fmtRange(rep.from, rep.to) + (rep.round.mode !== 'none' ? ' · ' + roundLabel(rep.round).toLowerCase() : '');
      return title + '\n\n' + mdTable(head, rows, [false, false, true, true, true]);
    }
    function mdSheet(st, grid) {
      var fmt = st.cfg.fmt, X = ix(st);
      var head = ['Project'].concat(grid.days.map(function (k) { var a = keyParts(k); return DOW[dow(k)] + ' ' + a[1] + '/' + a[2]; })).concat(['Total']);
      var rows = grid.rows.map(function (r) {
        var p = X.p[r.p], k = X.k[r.k];
        return [(p ? p.n : 'No project') + (k ? ' · ' + k.n : '')].concat(r.cells.map(function (c) { return c ? fmtDur(c, fmt) : '–'; })).concat([fmtDur(r.total, fmt)]);
      });
      rows.push(['**Total**'].concat(grid.cols.map(function (c) { return c ? '**' + fmtDur(c, fmt) + '**' : '–'; })).concat(['**' + fmtDur(grid.total, fmt) + '**']));
      var right = [false]; for (var i = 0; i < 8; i++) right.push(true);
      return '**Timesheet** · week of ' + fmtDay(grid.days[0], { year: true }) + '\n\n' + mdTable(head, rows, right);
    }
    function mdInvoice(st, rep, inv) {
      var cur = st.cfg.cur, out = [];
      inv.forEach(function (c) {
        if (!c.lines.length) return;
        var rows = c.lines.map(function (l) { return [l.label, fmtDur(l.secs, 'dec'), fmtMoney(l.rate, cur), fmtMoney(l.amount, cur)]; });
        rows.push(['**Total**', '**' + fmtDur(c.secs, 'dec') + '**', '', '**' + fmtMoney(c.amount, cur) + '**']);
        out.push('**' + c.name + '** · ' + fmtRange(rep.from, rep.to) + (rep.round.mode !== 'none' ? ' · ' + roundLabel(rep.round).toLowerCase() : '') +
          '\n\n' + mdTable(['Item', 'Hours', 'Rate', 'Amount'], rows, [false, true, true, true]));
      });
      return out.join('\n\n');
    }

    // ---- CSV -----------------------------------------------------------------------------------------
    var CSV_HEAD = ['Client', 'Project', 'Task', 'Description', 'Tags', 'Billable', 'Start date', 'Start time', 'End date', 'End time', 'Duration', 'Hours', 'Rate', 'Amount'];
    function csvCell(v) {
      v = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;        // no formulas when opened in a spreadsheet
      return /[",;\r\n]|^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }
    function hms(secs) { var d = new Date(secs * 1000); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }
    function toCSV(st, entries, round) {
      var rnd = normRound(round), X = ix(st), rows = [];
      var head = CSV_HEAD.slice();
      if (rnd.mode !== 'none') head.splice(12, 0, 'Rounded hours');
      rows.push(head.map(csvCell).join(','));
      entries.slice().sort(byStart).forEach(function (en) {
        if (!en.e) return;
        var p = X.p[en.p], k = X.k[en.k], c = p && X.c[p.c], len = en.e - en.s, b = effBill(st, en), rate = effRate(st, en);
        var paid = rnd.mode !== 'none' ? roundSecs(len, rnd) : len;
        var r = [c ? c.n : '', p ? p.n : '', k ? k.n : '', en.d, en.g.join(', '), b ? 'Yes' : 'No', dayKey(en.s), hms(en.s), dayKey(en.e), hms(en.e),
          fmtDur(len, 'hms'), (len / 3600).toFixed(2)];
        if (rnd.mode !== 'none') r.push((paid / 3600).toFixed(2));
        r.push(rate ? rate.toFixed(2) : '', b && rate ? (Math.round(paid / 3600 * rate * 100) / 100).toFixed(2) : '');
        rows.push(r.map(csvCell).join(','));
      });
      return rows.join('\r\n') + '\r\n';
    }
    function parseCSV(text) {
      text = String(text || '').replace(/^\uFEFF/, '');
      var first = text.split(/\r?\n/)[0] || '', counts = { ',': 0, ';': 0, '\t': 0 }, q = false;
      for (var c = 0; c < first.length; c++) {
        var ch = first.charAt(c);
        if (ch === '"') q = !q; else if (!q && own(counts, ch)) counts[ch]++;
      }
      var delim = counts['\t'] > counts[','] && counts['\t'] >= counts[';'] ? '\t' : counts[';'] > counts[','] ? ';' : ',';
      var rows = [], row = [], cell = '', inQ = false, i = 0, n = text.length;
      while (i < n) {
        var x = text.charAt(i);
        if (inQ) {
          if (x === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i += 2; continue; } inQ = false; i++; continue; }
          cell += x; i++; continue;
        }
        if (x === '"' && cell === '') { inQ = true; i++; continue; }
        if (x === delim) { row.push(cell); cell = ''; i++; continue; }
        if (x === '\r' || x === '\n') {
          row.push(cell); cell = '';
          if (row.length > 1 || row[0] !== '') rows.push(row);
          row = [];
          i += x === '\r' && text.charAt(i + 1) === '\n' ? 2 : 1;
          continue;
        }
        cell += x; i++;
      }
      if (cell !== '' || row.length) { row.push(cell); if (row.length > 1 || row[0] !== '') rows.push(row); }
      return rows;
    }
    var SYN = {
      client: ['client', 'customer', 'client name'], project: ['project', 'project name'], task: ['task', 'task name'],
      desc: ['description', 'desc', 'note', 'notes', 'title', 'entry', 'details'], tags: ['tags', 'tag', 'labels', 'label'],
      bill: ['billable', 'bill'], sdate: ['start date', 'date', 'day', 'started date'], stime: ['start time', 'start', 'from', 'started', 'begin'],
      edate: ['end date', 'finished date'], etime: ['end time', 'end', 'to', 'stop', 'finished'],
      dur: ['duration', 'time', 'length', 'duration (h:mm:ss)', 'duration (h)'], hours: ['hours', 'hours (decimal)', 'decimal hours', 'duration (decimal)'],
      rate: ['rate', 'hourly rate', 'rate (hourly)', 'billable rate'],
    };
    function headerMap(h) {
      var m = {};
      h.forEach(function (name, i) {
        var l = String(name).trim().toLowerCase();
        for (var k in SYN) if (own(SYN, k) && !own(m, k) && SYN[k].indexOf(l) !== -1) { m[k] = i; break; }
      });
      return m;
    }
    function parseDateKey(s) {
      s = String(s || '').trim();
      var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s);
      var k = null;
      if (m) k = m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]);
      else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/.exec(s))) k = (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + p2(+m[1]) + '-' + p2(+m[2]);
      else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(s))) k = m[3] + '-' + p2(+m[2]) + '-' + p2(+m[1]);
      return k && isKey(k) ? k : null;
    }
    // → [h, m, s] or null; '9:05', '09:05:30', '9:05 pm', '9pm', '2026-12-07 09:05' (time part).
    function parseTimeOfDay(s) {
      s = String(s || '').trim().toLowerCase();
      var dm = /^\d{4}-\d{1,2}-\d{1,2}[t\s]+(.+)$/.exec(s);
      if (dm) s = dm[1];
      var m = /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?(?:\.\d+)?\s*(am|pm|a|p)?$/.exec(s);
      if (!m || (!m[2] && !m[4])) return null;
      var h = +m[1], mi = +(m[2] || 0), sc = +(m[3] || 0);
      if (m[4]) { if (h < 1 || h > 12) return null; h = h % 12 + (m[4].charAt(0) === 'p' ? 12 : 0); }
      return h < 24 && mi < 60 && sc < 60 ? [h, mi, sc] : null;
    }
    function findNamed(list, name, test) {
      var l = name.toLowerCase();
      for (var i = 0; i < list.length; i++) if (list[i].n.toLowerCase() === l && (!test || test(list[i]))) return list[i];
      return null;
    }
    // Import entries from CSV text (this module's export, or similar files with Client /
    // Project / Task / Description / Tags / Billable / Start date / Start time / End … /
    // Duration columns). Missing clients, projects and tasks are created; rows that match an
    // existing entry (same start, end, project and description) are skipped.
    // → { added, skipped, bad: [line numbers], created: { clients, projects, tasks }, err }
    function importCSV(st, text, nowS) {
      var rows = parseCSV(text), res = { added: 0, skipped: 0, bad: [], created: { clients: 0, projects: 0, tasks: 0 }, err: '' };
      if (rows.length < 2) { res.err = 'empty'; return res; }
      var H = headerMap(rows[0]);
      if (!own(H, 'sdate') && !own(H, 'stime')) { res.err = 'format'; return res; }
      var have = {}, chain = {}, madeP = {}, madeK = {};
      st.entries.forEach(function (en) { have[en.s + '|' + en.e + '|' + en.p + '|' + en.d.toLowerCase()] = 1; });
      function get(r, k) { if (!own(H, k)) return ''; var v = String(r[H[k]] == null ? '' : r[H[k]]).trim(); return v.charAt(0) === "'" && /^'[=+\-@]/.test(v) ? v.slice(1) : v; }
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        var sk = parseDateKey(get(r, 'sdate')) || parseDateKey(get(r, 'stime'));
        if (!sk) { res.bad.push(i + 1); continue; }
        var stt = parseTimeOfDay(get(r, 'stime')), s;
        var dur = parseDuration(get(r, 'dur'));
        if (dur == null) dur = parseDuration(get(r, 'hours'));
        if (stt) s = atLocal(sk, stt[0], stt[1], stt[2]);
        else s = Math.max(atLocal(sk, 9, 0, 0), chain[sk] || 0);
        var e = null, ett = parseTimeOfDay(get(r, 'etime'));
        if (ett) {
          var ek = parseDateKey(get(r, 'edate')) || parseDateKey(get(r, 'etime')) || sk;
          e = atLocal(ek, ett[0], ett[1], ett[2]);
          if (e < s && !parseDateKey(get(r, 'edate'))) e = atLocal(addDays(ek, 1), ett[0], ett[1], ett[2]);
        } else if (dur != null) e = s + dur;
        if (e == null || checkRange(st, s, e) || e === s) { res.bad.push(i + 1); continue; }
        chain[sk] = e;
        var cn = cleanText(get(r, 'client'), NAME_MAX), pn = cleanText(get(r, 'project'), NAME_MAX), kn = cleanText(get(r, 'task'), NAME_MAX);
        var rate = rateIn(get(r, 'rate')), cl = null, pj = null, tk = null;
        if (cn) {
          cl = findNamed(st.clients, cn);
          if (!cl) { cl = addClient(st, { n: cn }, nowS); if (cl) res.created.clients++; }
        }
        if (pn) {
          pj = findNamed(st.projects, pn, function (p) { return cl ? p.c === cl.id : true; });
          if (!pj) {
            pj = addProject(st, { n: pn, c: cl ? cl.id : '', rate: rate }, nowS);
            if (pj) { res.created.projects++; madeP[pj.id] = 1; }
          }
        }
        if (pj && kn) {
          tk = findNamed(st.tasks, kn, function (t) { return t.p === pj.id; });
          if (!tk) {
            tk = addTask(st, { p: pj.id, n: kn, rate: rate != null && rate !== projectRate(st, pj) ? rate : null }, nowS);
            if (tk) { res.created.tasks++; madeK[tk.id] = 1; }
          }
        }
        var d = cleanText(get(r, 'desc'), DESC_MAX), pid = pj ? pj.id : '';
        var key = s + '|' + e + '|' + pid + '|' + d.toLowerCase();
        if (have[key]) { res.skipped++; continue; }
        have[key] = 1;
        var f = { s: s, e: e, p: pid, k: tk ? tk.id : '', d: d, g: get(r, 'tags') };
        var bv = tri(get(r, 'bill'));
        var en = addEntry(st, f, nowS);
        if (!en) { res.bad.push(i + 1); continue; }
        if (bv != null && !!bv !== effBill(st, en)) en.b = bv;
        res.added++;
      }
      touch(st);
      return res;
    }

    // ---- compact storage ----------------------------------------------------------------------------
    function summarize(st, list) {
      var rows = {}, d = [];
      list.forEach(function (en) {
        var len = en.e - en.s, key = en.p + '|' + en.k, r = rows[key] || (rows[key] = [en.p, en.k, 0, 0, 0]);
        r[2] += len; if (effBill(st, en)) r[3] += len; r[4]++;
        splitDays(en.s, en.e).forEach(function (pc) {
          if (monthOf(pc.k) !== monthOf(dayKey(en.s))) return;
          var di = +pc.k.slice(8, 10) - 1;
          d[di] = (d[di] || 0) + pc.e - pc.s;
        });
      });
      return { r: Object.keys(rows).sort().map(function (k) { return rows[k]; }), d: d };
    }
    // Over budget: move whole old months out of the synced data into summaries, oldest
    // first. → { archived: { 'YYYY-MM': [entries] }, size }
    function compact(st, budget, nowS) {
      budget = budget || SYNC_BUDGET;
      var out = {}, size = sizeOf(st);
      if (size <= budget) return { archived: out, size: size };
      var cutoff = addMonths(monthOf(dayKey(nowS)), -(KEEP_MONTHS - 1)), months = {};
      st.entries.forEach(function (en) { var mk = monthOf(dayKey(en.s)); if (en.e && mk < cutoff) months[mk] = 1; });
      var list = Object.keys(months).sort();
      for (var i = 0; i < list.length && size > budget; i++) {
        var mk = list[i], take = [];
        st.entries = st.entries.filter(function (en) { if (en.e && monthOf(dayKey(en.s)) === mk) { take.push(en); return false; } return true; });
        var sm = summarize(st, take), n = daysIn(mk), d = [];
        for (var j = 0; j < n; j++) d.push(sm.d[j] || 0);
        st.sum[mk] = { a: nowS, r: sm.r, d: d };
        out[mk] = take;
        st._ix = null; touch(st);
        size = sizeOf(st);
      }
      return { archived: out, size: size };
    }

    return {
      COLORS: COLORS, STEPS: STEPS, DOW: DOW, MON: MON, SYNC_BUDGET: SYNC_BUDGET, MAX_DUR: MAX_DUR, CSV_HEAD: CSV_HEAD,
      // time
      dayKey: dayKey, dayStart: dayStart, atLocal: atLocal, addDays: addDays, diffDays: diffDays, dow: dow, weekStart: weekStart,
      monthOf: monthOf, addMonths: addMonths, monthEnd: monthEnd, daysIn: daysIn, isKey: isKey, fmtDay: fmtDay, fmtRange: fmtRange,
      fmtClock: fmtClock, splitDays: splitDays,
      // durations, rounding, money
      parseDuration: parseDuration, parseDurationRel: parseDurationRel, fmtDur: fmtDur, fmtDurWords: fmtDurWords,
      normRound: normRound, roundSecs: roundSecs, roundLabel: roundLabel, fmtMoney: fmtMoney, rateIn: rateIn, tri: tri,
      cleanText: cleanText, cleanTags: cleanTags,
      // state
      emptyState: emptyState, normalize: normalize, serialize: serialize, sizeOf: sizeOf, same: same, clone: clone, merge: merge,
      takeDropped: takeDropped, resolveRunning: resolveRunning, ix: ix, touch: touch,
      running: running, findEntry: findEntry, client: client, project: project, task: task, tasksOf: tasksOf, endOf: endOf, lenOf: lenOf,
      effRate: effRate, effBill: effBill, projBill: projBill, projectRate: projectRate, nextColor: nextColor, labelOf: labelOf,
      // edits
      addClient: addClient, updateClient: updateClient, removeClient: removeClient,
      addProject: addProject, updateProject: updateProject, removeProject: removeProject,
      addTask: addTask, updateTask: updateTask, removeTask: removeTask, entryCount: entryCount, setCfg: setCfg,
      checkRange: checkRange, isArchivedMonth: isArchivedMonth, addEntry: addEntry, updateEntry: updateEntry, removeEntry: removeEntry,
      startTimer: startTimer, stopTimer: stopTimer, restart: restart, duplicateEntry: duplicateEntry, splitEntry: splitEntry,
      mergeEntries: mergeEntries, resolveIdle: resolveIdle, snapshot: snapshot, restoreEntries: restoreEntries,
      // queries
      piecesIn: piecesIn, dayPieces: dayPieces, dayTotals: dayTotals, overlaps: overlaps, recent: recent, search: search, allTags: allTags,
      makeFilter: makeFilter, weekGrid: weekGrid, setCell: setCell, report: report, buckets: buckets, invoice: invoice,
      mdTable: mdTable, mdReport: mdReport, mdSheet: mdSheet, mdInvoice: mdInvoice,
      toCSV: toCSV, parseCSV: parseCSV, importCSV: importCSV, parseDateKey: parseDateKey, parseTimeOfDay: parseTimeOfDay,
      summarize: summarize, compact: compact,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined' || window.__cadeTimeTracker) return;

  // =========================================================================
  // Data and background work (footer chip, idle detection). The widget itself
  // is registered by the boot file, timetracker.js, which loads this file.
  // =========================================================================
  var Cade = window.Cade, boot = window.__cadeTimeTrackerBoot;
  var BASE = (boot && boot.base) || (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/timetracker/';
  var NAME = 'Time Tracker', ICON = '⌚', PANEL_ID = 'timetracker-panel';
  var SHADOW_KEY = 'cade-timetracker-shadow';
  var DEV_KEY = 'cade-timetracker-dev';        // this device's id (who started the running timer)
  var ACT_KEY = 'cade-timetracker-act';        // last activity, ms (idle detection across reloads)
  var LOCAL_KEY = 'cade-timetracker-local';    // device settings: { idle: minutes }
  var RUN_KEY = 'cade-timetracker-run';        // start (secs) of the running timer, '' when none: read by the boot file
  var ARCH = 'timetracker-arch-';

  var blob = null, state = null, dev = '', local = { idle: 15 }, subs = [];
  var saveT = 0, chipEl = null, chipT = 0, runMark = null;
  var lastAct = Date.now(), actSaved = 0, idleOn = false, idleBusy = false;

  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function panelEl() { return document.getElementById(PANEL_ID); }
  function isMin(p) { return !!(p && Cade.isMinimized && Cade.isMinimized(p)); }

  function loadLocal() {
    try {
      var l = JSON.parse(Cade.store.get(LOCAL_KEY) || 'null');
      if (l && typeof l.idle === 'number' && l.idle >= 0 && l.idle <= 240) local.idle = Math.round(l.idle);
    } catch (e) {}
    try { dev = Cade.store.get(DEV_KEY) || ''; } catch (e) {}
    if (!/^[a-z0-9]{1,12}$/.test(dev)) {
      dev = Math.random().toString(36).slice(2, 10) || 'dev';
      try { Cade.store.set(DEV_KEY, dev); } catch (e) {}
    }
  }
  function saveLocal() { try { Cade.store.set(LOCAL_KEY, JSON.stringify(local)); } catch (e) {} armIdle(); }

  // ---- synced blob + shadow + archive ------------------------------------------------
  function load() {
    var ns = nowS(), shadow = null;
    blob = Cade.syncedBlob('timetracker', { onChange: onRemote });
    var cur = Model.normalize(blob.get(), ns);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, ns), cur, ns) : cur;
    fileDropped();
    // A remote copy replaced this device's data while the module wasn't loaded: put the local edits back.
    if (shadow && !Model.same(state, cur)) persistNow();
    markRun();
  }
  function saveShadow(ser) { try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {} markRun(); }
  // The boot file's hint: is a timer running? (so a reload loads this file at once)
  function markRun() {
    var r = state && Model.running(state), v = r ? String(r.s) : '';
    if (v === runMark) return;
    runMark = v;
    try { if (v) Cade.store.set(RUN_KEY, v); else if (Cade.store.remove) Cade.store.remove(RUN_KEY); else Cade.store.set(RUN_KEY, ''); } catch (e) {}
  }
  function persistNow() {
    clearTimeout(saveT); saveT = 0;
    if (!state) return;
    if (Model.sizeOf(state) > Model.SYNC_BUDGET) {
      var r = Model.compact(state, Model.SYNC_BUDGET, nowS());
      var months = Object.keys(r.archived);
      if (months.length) { saveArchive(r.archived); toast('Archived ' + months.length + ' old month' + (months.length > 1 ? 's' : '') + ' to keep sync small', 'info', 3000); }
    }
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    saveShadow(ser);
  }
  // Every edit: write soon (debounced), tell the panel, refresh the chip and idle watch.
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(persistNow, 300);
    emit('local');
    refreshChip();
    armIdle();
  }
  function flush() { if (saveT) persistNow(); try { Cade.store.set(ACT_KEY, String(lastAct)); } catch (e) {} }
  // A newer copy from another device: merge ours in and push back only if that added something.
  function onRemote(data) {
    var ns = nowS(), remote = Model.normalize(data, ns);
    Model.takeDropped(remote);
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote, ns);
    fileDropped();
    if (!Model.same(state, remote)) { clearTimeout(saveT); saveT = setTimeout(persistNow, 300); }
    else saveShadow(Model.serialize(state));
    markRun();
    emit('remote');
    refreshChip();
    armIdle();
  }
  function fileDropped() {
    var d = Model.takeDropped(state);
    if (!d.length) return;
    var by = {};
    d.forEach(function (en) { var mk = Model.monthOf(Model.dayKey(en.s)); (by[mk] || (by[mk] = [])).push(en); });
    saveArchive(by);
  }
  // Archive months live in IndexedDB on this device, merged by id (newer edit wins).
  function saveArchive(by) {
    var idb = Cade.idbStore;
    if (!idb) return Promise.resolve();
    return Promise.all(Object.keys(by).map(function (mk) {
      return Promise.resolve(idb.get(ARCH + mk)).catch(function () { return null; }).then(function (old) {
        var map = {};
        var oldSt = old && old.en ? Model.normalize({ en: old.en }, 0) : null;
        if (oldSt) oldSt.entries.forEach(function (en) { map[en.id] = en; });
        by[mk].forEach(function (en) { if (!map[en.id] || en.u >= map[en.id].u) map[en.id] = en; });
        var tmp = Model.emptyState();
        tmp.entries = Object.keys(map).map(function (k) { return map[k]; });
        return idb.set(ARCH + mk, { v: 1, en: Model.serialize(tmp).en });
      });
    })).catch(function (e) { console.warn('timetracker: archive write failed', e); });
  }
  // → Promise of { entries, loaded: { mk: true } } for the archived months asked for.
  function loadArchive(months) {
    var idb = Cade.idbStore, out = { entries: [], loaded: {} };
    if (!idb || !months.length) return Promise.resolve(out);
    return Promise.all(months.map(function (mk) {
      return Promise.resolve(idb.get(ARCH + mk)).then(function (v) {
        if (!v || !v.en) return;
        var tmp = Model.normalize({ en: v.en }, 0);
        out.loaded[mk] = true;
        out.entries = out.entries.concat(tmp.entries);
      }, function () {});
    })).then(function () { return out; });
  }
  function emit(why) { subs.slice().forEach(function (fn) { try { fn(why); } catch (e) { console.warn(e); } }); }
  function onChange(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }

  // ---- footer chip: the running timer while the panel is closed -----------------------------
  function colorVar(col) { return 'var(--ws-' + (col || 'neutral') + '-fg)'; }
  function chipText(r) {
    if (!r) return ICON + ' ' + NAME;
    var L = Model.labelOf(state, r);
    return Model.fmtDur(nowS() - r.s, 'hm') + ' · ' + (r.d || L.project);
  }
  function refreshChip() {
    clearTimeout(chipT); chipT = 0;
    var r = state && Model.running(state), p = panelEl();
    // Minimized panel: the core's footer chip is ours to label.
    if (p && isMin(p) && p.__dockChip) p.__dockChip.textContent = (r ? '● ' : '') + chipText(r);
    var footer = document.querySelector('.footer');
    var want = !!r && !p && footer;
    if (!want) { if (chipEl) { chipEl.remove(); chipEl = null; } }
    else {
      if (!chipEl || !chipEl.isConnected) {
        chipEl = document.createElement('button');
        chipEl.type = 'button';
        chipEl.className = 'footer-timer-chip cade-footer-min tt-fchip';
        chipEl.addEventListener('click', function () { open(); });
        var after = document.getElementById('reminders-chip');
        if (after && after.parentNode === footer) after.after(chipEl); else footer.insertBefore(chipEl, footer.querySelector('.footer-spacer'));
      }
      var L = Model.labelOf(state, r);
      chipEl.innerHTML = '<span aria-hidden="true" style="display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;flex:none;background:' + colorVar(L.color) + '"></span>';
      chipEl.appendChild(document.createTextNode(chipText(r)));
      chipEl.title = 'Time Tracker — ' + L.project + (L.client ? ' · ' + L.client : '') + ', started ' + Model.fmtClock(r.s, h12()) + '. Open Time Tracker';
    }
    // Tick at the next minute of elapsed time while something shows it.
    if (r && !document.hidden && (chipEl || (p && isMin(p)))) {
      var ms = 60000 - ((Date.now() - r.s * 1000) % 60000) + 40;
      chipT = setTimeout(refreshChip, Math.max(1000, ms));
    }
  }
  function h12() {
    try {
      var o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      return o.hourCycle ? o.hourCycle === 'h12' || o.hourCycle === 'h11' : !!o.hour12;
    } catch (e) { return true; }
  }

  // ---- idle detection (a timer started on this device) ---------------------------------------
  function idleMs() { return local.idle * 60000; }
  function onAct() {
    var t = Date.now();
    if (!idleBusy && t - lastAct >= idleMs()) idleFound(lastAct, t);
    lastAct = t;
    if (t - actSaved > 30000) { actSaved = t; try { Cade.store.set(ACT_KEY, String(t)); } catch (e) {} }
  }
  function onVisAct() {
    if (document.hidden) { try { Cade.store.set(ACT_KEY, String(lastAct)); } catch (e) {} return; }
    onAct();
  }
  var ACT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
  function armIdle() {
    var r = state && Model.running(state);
    var want = !!(r && r.dv === dev && local.idle > 0);
    if (want && !idleOn) {
      idleOn = true;
      // Away since before this page loaded (a closed tab, a sleeping laptop): the stored stamp.
      var saved = 0;
      try { saved = +Cade.store.get(ACT_KEY) || 0; } catch (e) {}
      lastAct = saved > r.s * 1000 && saved < Date.now() ? saved : Date.now();
      ACT_EVENTS.forEach(function (ev) { window.addEventListener(ev, onAct, { passive: true, capture: true }); });
      document.addEventListener('visibilitychange', onVisAct);
    } else if (!want && idleOn) {
      idleOn = false;
      ACT_EVENTS.forEach(function (ev) { window.removeEventListener(ev, onAct, { passive: true, capture: true }); });
      document.removeEventListener('visibilitychange', onVisAct);
    }
  }
  function idleFound(from, back) {
    var r = Model.running(state);
    if (!r || r.dv !== dev) return;
    from = Math.max(from, r.s * 1000);
    if (back - from < idleMs()) return;
    idleBusy = true;
    var fromS = Math.floor(from / 1000), backS = Math.floor(back / 1000), hh = h12();
    var away = Model.fmtDurWords(backS - fromS), L = Model.labelOf(state, r);
    var html = '<div style="line-height:1.5">No activity from <b>' + Model.fmtClock(fromS, hh) + '</b> to <b>' + Model.fmtClock(backS, hh) + '</b> while <b>' +
      Cade.escapeHtml(r.d || L.project) + '</b> was running.</div>' +
      '<div style="margin-top:8px;color:var(--text-muted);font-size:12px">Keep counts it. Discard stops the timer at ' + Model.fmtClock(fromS, hh) +
      ' and continues from ' + Model.fmtClock(backS, hh) + '. Split makes the idle time its own entry so you can assign it.</div>';
    var ask = window.CadeDialog && window.CadeDialog.confirm ? window.CadeDialog.confirm({
      title: 'You were away ' + away, html: html, width: 460, cancelValue: 'keep',
      buttons: [
        { label: 'Stop at ' + Model.fmtClock(fromS, hh), value: 'stop', kind: 'ghost', left: true },
        { label: 'Split', value: 'split', kind: 'ghost' },
        { label: 'Discard', value: 'discard', kind: 'ghost' },
        { label: 'Keep', value: 'keep', kind: 'primary' },
      ],
    }) : Promise.resolve(window.confirm('You were away ' + away + '. Discard the idle time?') ? 'discard' : 'keep');
    ask.then(function (act) {
      idleBusy = false;
      lastAct = Date.now();
      var res = Model.resolveIdle(state, act || 'keep', fromS, backS, nowS(), {});
      if (res && res.changed) {
        persist();
        if (act === 'split' && res.idle) openEntry(res.idle.id);
        else toast(act === 'stop' ? 'Stopped at ' + Model.fmtClock(fromS, hh) : 'Idle time discarded', 'success', 1800);
      }
    }, function () { idleBusy = false; });
  }

  // ---- the panel (timetracker-ui.js, loaded on first open) ---------------------------------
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
    var css = loadCss('tt-css', 'timetracker.css');
    uiLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'timetracker-ui.js';
      s.async = true;
      s.onload = function () { api.ui ? resolve() : reject(new Error('ui missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).then(function () { return css; }).catch(function (e) { uiLoad = null; throw e; });
    return uiLoad;
  }
  function open() {
    if (!state) load();
    var p = panelEl();
    if (p && isMin(p) && Cade.restorePanel) { Cade.restorePanel(p); return; }
    loadUI().then(function () { api.ui.open(); }, function () { toast('Couldn’t load Time Tracker — check the connection', 'error', 3000); });
  }
  function openEntry(id) {
    loadUI().then(function () { api.ui.open({ entry: id }); }, function () {});
  }
  function close() { if (api.ui) api.ui.close(); }

  var api = {
    Model: Model, base: BASE, name: NAME, icon: ICON, panelId: PANEL_ID,
    state: function () { return state; },
    dev: function () { return dev; },
    local: function () { return local; },
    saveLocal: saveLocal,
    persist: persist, flush: flush,
    onChange: onChange,
    loadArchive: loadArchive,
    refreshChip: refreshChip,
    h12: h12,
    open: open, close: close, openEntry: openEntry,
    ui: null,
  };
  window.__cadeTimeTracker = api;

  loadLocal();
  load();
  refreshChip();
  armIdle();
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) flush(); else refreshChip();
  });
})();
