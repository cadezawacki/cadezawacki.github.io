/* Reminders v3 — one alarm engine for three sources, with alerts that are hard to miss.

   SOURCES
   1. DOC TOKENS: `@remind!<when>!<message>` anywhere in a document (the
      datechips plugin writes these too). The message part is optional; without
      it the rest of the line is the message.
   2. MANAGED REMINDERS: added from the panel. They live in the synced blob
      `Cade.syncedBlob('reminders')` as { items: [{ id, at, recur, msg, done,
      snoozeOf?, room?, from? }] } — no document is touched. Optional fields:
      `snoozeOf` (the occurrence key a snooze came from), `room` (the doc room it
      came from) and `from` (recurring: when it was set up, so a daily 08:30 added
      at 20:00 doesn't ring for this morning). Older clients drop them; fine.
   3. CALENDAR: events in `Cade.syncedBlob('calendar')` with a 🔔 (`notify` =
      minutes before start). Read-only here.

   <when> forms for doc tokens (local time; unchanged, and nothing relative here):
     2026-07-11 18:30      exact datetime ("T" also works)
     2026-07-11            whole day → 09:00
     07-11 18:30           this year (rolls to next year if past)
     18:30                 today, or tomorrow if already past
     daily 08:30 · weekdays 09:00 · every mon 09:00     recurring
   Natural phrases ("in 20 min", "tomorrow 9", "every mon 9:00 review") belong to
   the panel's quick-add box only (reminders-ui.js), which stores absolute times.

   OCCURRENCE KEYS (unchanged): doc `room|spec|msg`, managed `m:<id>`, calendar
   `cal:<id>`; recurring ones append `@YYYY-MM-DD`. One-shots missed while every
   copy of the app was closed still fire up to 12 h late (GRACE_MS), marked
   missed; recurring ones fire for their own day (yesterday's too, inside grace).

   STORAGE
   - `cade-reminders-fired` (local, key → ts, 30 d / 500): what fired here or
     was seen fired elsewhere. `cade-reminders-dismissed` (local, 25 h / 200):
     Past-24h rows hidden with ✕.
   - synced blob `reminders-fired`: { fired: {key: ts}, acked: {key: ts} }, each
     map pruned 48 h / 300. It is a SEPARATE blob from the items because blobs
     are whole-blob last-writer-wins: a claim must never carry an item list. Every
     write sends the UNION of all maps this device has seen, absorbed first, so a
     stale overwrite can only lose what the prune rule would drop anyway. Older
     clients only know `fired` and write it back without `acked`; when such a
     copy arrives, any device that knows acks missing from it republishes them
     (a repair write), and its own acks stay in `cade-reminders-acked` (local).
   - `cade-reminders-active` (local): unacknowledged alerts on this device, so a
     reload keeps them. `cade-reminders-settings` (local): sound, volume, repeat,
     cross-device escalation, notifications, vibration.

   CROSS-DEVICE (first alert unchanged): the device the user is ON (tab visible
   and window focused) fires a due reminder at once and publishes its key; a
   background device holds it for HOLDOFF_MS, and if the key turns up meanwhile it
   is absorbed silently, otherwise it fires anyway (dedupe never eats a reminder).
   NEW: an acknowledgement (Done, Snooze) anywhere lands in `acked` and clears the
   alert card, title, badges and system notifications on every device. And if an
   occurrence was fired elsewhere but nobody acknowledges it within the
   escalation threshold (default 3 min), every other open device raises it too,
   labeled as also alerting elsewhere. Snooze = a new managed one-shot item
   (`snoozeOf` set) plus an ack of the original, so it syncs, shows in Upcoming
   and can be edited or deleted like any other reminder.

   ALERTS: a persistent card (top right on desktop, a bottom sheet above the
   footer on a phone) that never takes focus; it is focusable with its own keys
   (D done, S snooze, O open, Shift+D done all, Esc back to the editor). Until
   acknowledged: a synthesized chime (Web Audio; unlocked on the first gesture)
   and vibration repeat every N minutes up to RING_CAP rings; the title
   alternates with "⏰ message" while the tab is hidden or unfocused; a favicon
   dot; navigator.setAppBadge(count); the footer chip turns into a warm pill.
   System notifications go through ServiceWorkerRegistration.showNotification
   (Chrome for Android has no Notification constructor), with Done / Snooze
   10 min actions. sw.js routes clicks on them (data.kind 'cade-reminder') back
   here as { type: 'cade-reminder-action', action, key } messages, or opens
   txt.html#remind=<action>:<key> when no window is open.

   HONEST LIMITATION: a static web app cannot wake a closed device. Reminders
   ring while the app is open somewhere; "Add to calendar (.ics)" in the panel
   hands one to the OS calendar, whose alarm rings even when the app is closed.

   SHARED ALERT API (for other modules; feature-detect it):
     window.CadeAlerts.raise({ id, icon, title, body, source, onDone, onSnooze?, onOpen?,
                               doneLabel?, snoozeLabel? }) → id
         Shows the alert in the same card, with the same chime, repeats, title,
         badges and system notification. `source` is a short label (string) shown
         as a chip. Done (labeled `doneLabel`, e.g. "Mark taken") calls onDone();
         Snooze (offered only with onSnooze; labeled `snoozeLabel`) calls
         onSnooze(untilTs); Open (offered only with onOpen) calls onOpen(). Raising
         the same id again updates that card in place (no duplicate, no re-chime).
         Alerts are local to this device and not persisted (raise again after a
         reload if still due). The notification buttons route back to these
         callbacks (key 'ext:<id>').
     window.CadeAlerts.clear(id)          removes the card row and closes its system
         notification (e.g. a dose checked off in the caller's own panel).
     window.CadeAlerts.notify(title, opts) → Promise<boolean>
         SW-safe system notification: reg.showNotification when a service worker
         is active (actions allowed), else the Notification constructor without
         actions. `opts.data.kind` should start with 'cade-' (default
         'cade-alert'); `opts.onClick(data)` runs on a click on the body and
         `opts.onAction(action, data)` on an action button, matched by tag (else
         kind) while this page lives. sw.js focuses (or opens) txt.html for every
         'cade-*' notification and posts { type: 'cade-notification-click', kind,
         action, data, tag }; the page re-dispatches it as a
         `cade-notification-click` window event for anyone else listening.

   FILES: reminders.js (this, eager: model, engine, alert card, chip, chime,
   notifications), reminders.css (eager), reminders-ui.js + reminders-ui.css (the
   panel, quick-add parser and .ics, loaded on first open), reminders.test.js. */
(function () {
  'use strict';

  var MIN = 60 * 1000, HOUR = 60 * MIN, DAY_MS = 24 * HOUR;
  var GRACE_MS = 12 * HOUR;
  var HOLDOFF_MS = 2 * MIN;
  var SYNC_MS = 48 * HOUR, SYNC_MAX = 300;
  var MISSED_MS = 2 * MIN;
  var RING_CAP = 10;
  var ALERT_TTL = 7 * DAY_MS;
  var ESC_WINDOW_MS = GRACE_MS;
  var FIRED_KEY = 'cade-reminders-fired';
  var DISMISSED_KEY = 'cade-reminders-dismissed';
  var ACKED_KEY = 'cade-reminders-acked';
  var ACTIVE_KEY = 'cade-reminders-active';
  var SETTINGS_KEY = 'cade-reminders-settings';
  var SINCE_KEY = 'cade-reminders-since';
  var DOW = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TOKEN_RE = /@remind!([^!\n]{3,40})(?:!([^\n]*))?/g;
  var SOUNDS = ['glass', 'bell', 'marimba', 'off'];
  var REPEATS = [0, 1, 2, 5, 10];
  var ESCALATES = [0, 1, 3, 5, 10];
  var DEFAULTS = { sound: 'glass', volume: 70, repeat: 2, escalate: 3, notify: true, vibrate: true };

  // =====================================================================
  // Model (DOM-free; exported for node tests)
  // =====================================================================
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseJSON(s, dflt) { try { var v = JSON.parse(s); return v == null ? dflt : v; } catch (e) { return dflt; } }

  // Doc-token spec → {at} for one-shots, {recur:{kind,hh,mm,dow?}} for recurring, null otherwise.
  // Every form here is unchanged from v2 (datechips writes "YYYY-MM-DD[ HH:MM]").
  function parseSpec(spec, nowDate) {
    spec = String(spec || '').trim().toLowerCase();
    var now = nowDate || new Date();
    var m;
    if ((m = /^daily\s+(\d{1,2}):(\d{2})$/.exec(spec))) return { recur: { kind: 'daily', hh: +m[1], mm: +m[2] } };
    if ((m = /^weekdays\s+(\d{1,2}):(\d{2})$/.exec(spec))) return { recur: { kind: 'weekdays', hh: +m[1], mm: +m[2] } };
    if ((m = /^every\s+(sun|mon|tue|wed|thu|fri|sat)[a-z]*\s+(\d{1,2}):(\d{2})$/.exec(spec))) {
      return { recur: { kind: 'weekly', dow: DOW[m[1]], hh: +m[2], mm: +m[3] } };
    }
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})[ t](\d{1,2}):(\d{2})$/.exec(spec))) {
      return { at: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() };
    }
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(spec))) {
      return { at: new Date(+m[1], +m[2] - 1, +m[3], 9, 0).getTime() };
    }
    if ((m = /^(\d{1,2})-(\d{1,2})[ t](\d{1,2}):(\d{2})$/.exec(spec))) {
      var d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +m[3], +m[4]);
      if (d.getTime() < now.getTime() - 60000) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2], +m[3], +m[4]);
      return { at: d.getTime() };
    }
    if ((m = /^(\d{1,2}):(\d{2})$/.exec(spec))) {
      if (+m[1] > 23 || +m[2] > 59) return null;
      var t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2]);
      if (t.getTime() < now.getTime() - 60000) t = new Date(t.getTime() + 24 * 3600 * 1000);
      return { at: t.getTime() };
    }
    return null;
  }

  // The occurrence of a recurrence on the calendar day of `day`, or null if it doesn't run that day.
  function occurrenceOn(rec, day) {
    var dow = day.getDay();
    if (rec.kind === 'weekdays' && (dow === 0 || dow === 6)) return null;
    if (rec.kind === 'weekly' && dow !== rec.dow) return null;
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), rec.hh, rec.mm).getTime();
  }
  // The next occurrence strictly after now (within 8 days), for display and scheduling.
  function nextOccurrence(rec, now) {
    for (var i = 0; i < 8; i++) {
      var occ = occurrenceOn(rec, new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
      if (occ != null && occ > now.getTime()) return occ;
    }
    return null;
  }
  // Occurrences that landed within the last 24 h (yesterday's and/or today's slot).
  function recentOccurrences(rec, now) {
    var out = [];
    for (var i = -1; i <= 0; i++) {
      var occ = occurrenceOn(rec, new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
      if (occ != null && occ <= now.getTime() && occ > now.getTime() - DAY_MS) out.push(occ);
    }
    return out;
  }
  function recurLabel(rec) {
    var t = pad2(rec.hh) + ':' + pad2(rec.mm);
    if (rec.kind === 'daily') return 'daily ' + t;
    if (rec.kind === 'weekdays') return 'weekdays ' + t;
    return 'every ' + DOW_NAMES[rec.dow] + ' ' + t;
  }
  function normRecur(r) {
    if (!r || typeof r !== 'object' || !/^(daily|weekdays|weekly)$/.test(r.kind)) return null;
    var rec = { kind: r.kind, hh: Math.max(0, Math.min(23, +r.hh || 0)), mm: Math.max(0, Math.min(59, +r.mm || 0)) };
    if (rec.kind === 'weekly') rec.dow = Math.max(0, Math.min(6, +r.dow || 0));
    return rec;
  }

  // ---- managed items ----
  function normalizeItem(it) {
    if (!it || typeof it !== 'object') return null;
    var id = String(it.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    if (!id) return null;
    var rec = normRecur(it.recur);
    var at = rec ? null : (+it.at || null);
    if (!rec && !at) return null;
    var out = { id: id, at: at, recur: rec, msg: String(it.msg || '').slice(0, 300), done: !!it.done };
    if (it.snoozeOf) out.snoozeOf = String(it.snoozeOf).slice(0, 400);
    if (it.room) out.room = String(it.room).slice(0, 100);
    if (rec && +it.from > 0) out.from = +it.from;   // recurring: no occurrences before it was set up
    return out;
  }
  function normalizeManaged(data, now) {
    var out = { items: [] }, seen = {};
    if (data && Array.isArray(data.items)) {
      data.items.forEach(function (it) {
        var n = normalizeItem(it);
        if (n && !seen[n.id]) { seen[n.id] = 1; out.items.push(n); }
      });
    }
    // Memory care: drop done one-shots older than 7 days; cap at 500.
    var cutoff = (now || Date.now()) - 7 * DAY_MS;
    out.items = out.items.filter(function (it) { return !(it.done && !it.recur && it.at && it.at < cutoff); }).slice(0, 500);
    return out;
  }

  // ---- key → ts maps (fired / acked / dismissed) ----
  function normalizeTsMap(m) {
    var out = {};
    if (m && typeof m === 'object' && !Array.isArray(m)) {
      Object.keys(m).forEach(function (k) {
        var ts = +m[k];
        if (k && isFinite(ts) && ts > 0) out[k] = ts;
      });
    }
    return out;
  }
  function pruneTsMap(f, maxAge, max, now) {
    var cutoff = (now || Date.now()) - maxAge;
    var keys = Object.keys(f).filter(function (k) { return f[k] >= cutoff; })
      .sort(function (a, b) { return f[b] - f[a]; }).slice(0, max);
    var out = {};
    keys.forEach(function (k) { out[k] = f[k]; });
    return out;
  }

  // ---- doc scanning ----
  function scanText(room, text, list, nowDate) {
    if (!text || text.indexOf('@remind!') === -1) return;
    TOKEN_RE.lastIndex = 0;
    var m;
    while ((m = TOKEN_RE.exec(text)) !== null) {
      var parsed = parseSpec(m[1], nowDate);
      if (!parsed) continue;
      var msg = (m[2] || '').trim();
      if (!msg) {
        var ls = text.lastIndexOf('\n', m.index) + 1;
        var le = text.indexOf('\n', m.index);
        if (le === -1) le = text.length;
        msg = (text.slice(ls, m.index) + ' ' + text.slice(m.index + m[0].length, le)).trim() || 'Reminder';
      }
      list.push({
        room: room, msg: msg, spec: m[1].trim(),
        at: parsed.at || null, recur: parsed.recur || null,
        key: room + '|' + m[1].trim() + '|' + msg,
      });
    }
  }
  // Calendar 🔔 events → [{key, at, msg, calId}].
  function calOccurrences(data) {
    var out = [];
    var evs = data && Array.isArray(data.events) ? data.events : [];
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (!e || e.notify == null || !e.date || !e.start) continue;
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(e.date));
      var t = /^(\d{1,2}):(\d{2})$/.exec(String(e.start));
      if (!m || !t) continue;
      var startTs = new Date(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]).getTime();
      var at = startTs - (Math.max(0, +e.notify) * 60 * 1000);
      out.push({
        key: 'cal:' + e.id, at: at, calId: e.id,
        msg: '🗓 ' + String(e.title || 'Event') + ' at ' + String(e.start) + (+e.notify > 0 ? ' (in ' + (+e.notify) + ' min)' : ''),
      });
    }
    return out;
  }

  // ---- settings ----
  function normalizeSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    var o = {};
    o.sound = SOUNDS.indexOf(s.sound) !== -1 ? s.sound : DEFAULTS.sound;
    var v = +s.volume;
    o.volume = isFinite(v) && s.volume !== null && s.volume !== '' ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULTS.volume;
    o.repeat = REPEATS.indexOf(+s.repeat) !== -1 && s.repeat !== null && s.repeat !== '' ? +s.repeat : DEFAULTS.repeat;
    o.escalate = ESCALATES.indexOf(+s.escalate) !== -1 && s.escalate !== null && s.escalate !== '' ? +s.escalate : DEFAULTS.escalate;
    o.notify = s.notify == null ? DEFAULTS.notify : !!s.notify;
    o.vibrate = s.vibrate == null ? DEFAULTS.vibrate : !!s.vibrate;
    return o;
  }

  // ---- snooze targets ----
  function snoozeOptions(nowTs) {
    var n = new Date(nowTs);
    var out = [
      { id: '5m', label: '5 min', at: nowTs + 5 * MIN },
      { id: '10m', label: '10 min', at: nowTs + 10 * MIN },
      { id: '30m', label: '30 min', at: nowTs + 30 * MIN },
      { id: '1h', label: '1 hour', at: nowTs + HOUR },
      { id: '3h', label: '3 hours', at: nowTs + 3 * HOUR },
    ];
    var eve = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 18, 0).getTime();
    if (eve - nowTs >= 30 * MIN) out.push({ id: 'eve', label: 'This evening', hint: '18:00', at: eve });
    var tom = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 9, 0).getTime();
    out.push({ id: 'tom', label: 'Tomorrow', hint: '09:00', at: tom });
    return out;
  }

  // Short stable hash (FNV-1a) — notification tags for long occurrence keys.
  function hashKey(s) {
    s = String(s);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + s.length.toString(36);
  }
  function notifTag(key) { return 'cade-rem-' + hashKey(key); }
  function newId() { return 'r' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }

  // ---- labels ----
  function fmtHM(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function dayDiff(a, b) {   // calendar days from b to a
    var da = new Date(a), db = new Date(b);
    return Math.round((new Date(da.getFullYear(), da.getMonth(), da.getDate()) - new Date(db.getFullYear(), db.getMonth(), db.getDate())) / DAY_MS);
  }
  function dayLabel(ts, nowTs) {
    var dd = dayDiff(ts, nowTs), d = new Date(ts);
    if (dd === 0) return 'Today';
    if (dd === 1) return 'Tomorrow';
    if (dd === -1) return 'Yesterday';
    var s = DOW_NAMES[d.getDay()] + ' ' + d.getDate() + ' ' + MON_NAMES[d.getMonth()];
    if (d.getFullYear() !== new Date(nowTs).getFullYear()) s += ' ' + d.getFullYear();
    return s;
  }
  function relLabel(ms) {   // "in 23 min", "in 2 h 5 min", "in 3 days"
    if (ms < 0) return 'now';
    if (ms < MIN) return 'in <1 min';
    var m = Math.ceil(ms / MIN);
    if (m < 60) return 'in ' + m + ' min';
    var h = Math.floor(m / 60), mm = m % 60;
    if (h < 24) return 'in ' + h + ' h' + (mm ? ' ' + mm + ' min' : '');
    var d = Math.round(ms / DAY_MS);
    return 'in ' + d + (d === 1 ? ' day' : ' days');
  }
  function countdownLabel(ms) { return ms < MIN ? '<1m' : Math.ceil(ms / MIN) + 'm'; }
  function agoLabel(ms) {   // "just now", "25 min ago", "2 h ago", "yesterday"…
    if (ms < MIN) return 'just now';
    var m = Math.floor(ms / MIN);
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' h ago';
    var d = Math.floor(h / 24);
    return d === 1 ? 'a day ago' : d + ' days ago';
  }

  // =====================================================================
  // Engine — the alert state machine. All I/O comes through `env`:
  //   now(), store {get,set}, itemsBlob / firedBlob {get,set}, calData(),
  //   docs() → scanned tokens, isActive() → the device the user is on,
  //   canWrite() → false until the boot-time sync settles (writes queue),
  //   onRing(alerts, info), onCleared(keys, why), onChange(what).
  // =====================================================================
  function createEngine(env) {
    var store = env.store;
    var noop = function () {};
    var onRing = env.onRing || noop, onCleared = env.onCleared || noop, onChange = env.onChange || noop;
    function now() { return env.now ? env.now() : Date.now(); }
    function canWrite() { return env.canWrite ? !!env.canWrite() : true; }

    var items = [];
    var pendingOps = [];          // item mutations waiting for canWrite()
    var pendingPub = false;       // a fired/acked publish waiting for canWrite()
    var firedLocal = normalizeTsMap(parseJSON(store.get(FIRED_KEY), {}));
    var syncedFired = {};
    var acked = pruneTsMap(normalizeTsMap(parseJSON(store.get(ACKED_KEY), {})), SYNC_MS, SYNC_MAX, now());
    var holds = {};               // key → {heldAt}
    var alerts = {};              // key → persistent alert record
    var ext = {};                 // 'ext:<id>' → CadeAlerts alert (memory only)
    var settings = normalizeSettings(parseJSON(store.get(SETTINGS_KEY), {}));
    var since = +store.get(SINCE_KEY) || 0;
    if (!since) { since = now(); store.set(SINCE_KEY, String(since)); }

    function saveFiredLocal() {
      firedLocal = pruneTsMap(firedLocal, 30 * DAY_MS, 500, now());
      store.set(FIRED_KEY, JSON.stringify(firedLocal));
    }
    function saveAcked() {
      acked = pruneTsMap(acked, SYNC_MS, SYNC_MAX, now());
      store.set(ACKED_KEY, JSON.stringify(acked));
    }
    function saveAlerts() {
      var list = Object.keys(alerts).map(function (k) { return alerts[k]; })
        .sort(function (a, b) { return b.raisedAt - a.raisedAt; }).slice(0, 50);
      store.set(ACTIVE_KEY, JSON.stringify(list));
    }
    function isFired(k) { return !!(firedLocal[k] || syncedFired[k] || acked[k]); }

    // ---- items ----
    function applyOp(op) {
      var i;
      if (op.t === 'add') { if (!items.some(function (x) { return x.id === op.item.id; })) items.push(op.item); }
      else if (op.t === 'del') items = items.filter(function (x) { return x.id !== op.id; });
      else if (op.t === 'patch') {
        for (i = 0; i < items.length; i++) if (items[i].id === op.id) {
          var n = normalizeItem(Object.assign({}, items[i], op.patch));
          if (n) items[i] = n;
        }
      }
    }
    function mutate(op) {
      applyOp(op);
      if (canWrite()) writeItems(); else pendingOps.push(op);
    }
    function writeItems() { env.itemsBlob.set({ items: items.map(function (it) { return Object.assign({}, it); }) }); }
    function absorbItems(data) {
      items = normalizeManaged(data, now()).items;
      pendingOps.forEach(applyOp);   // queued local edits ride on top of whatever arrived
      absorbFired(data, true);       // back-compat: pre-split clients kept `fired` on this blob
    }

    // ---- fired / acked ----
    function absorbFired(data, legacy) {
      var incF = normalizeTsMap(data && data.fired);
      var incA = legacy ? {} : normalizeTsMap(data && data.acked);
      var changedLocal = false, changedAck = false, cleared = [];
      Object.keys(incF).forEach(function (k) {
        if (!(syncedFired[k] >= incF[k])) syncedFired[k] = incF[k];
        if (!firedLocal[k]) { firedLocal[k] = incF[k]; changedLocal = true; }
        delete holds[k];   // shown to the user elsewhere already — never show it here as new
      });
      Object.keys(incA).forEach(function (k) {
        if (!(acked[k] >= incA[k])) { acked[k] = incA[k]; changedAck = true; }
        if (!firedLocal[k]) { firedLocal[k] = incA[k]; changedLocal = true; }
        delete holds[k];
        if (alerts[k]) { delete alerts[k]; cleared.push(k); }
      });
      syncedFired = pruneTsMap(syncedFired, SYNC_MS, SYNC_MAX, now());
      if (changedLocal) saveFiredLocal();
      if (changedAck) saveAcked();
      if (cleared.length) { saveAlerts(); onCleared(cleared, 'elsewhere'); onChange('alerts'); }
      // Repair: an older client wrote this copy without our acks — put them back so
      // devices that only learn from the server still see them (converges: a copy
      // that already carries them triggers nothing).
      if (!legacy && data && Object.keys(acked).some(function (k) { return !(k in incA); })) publishFired();
    }
    function publishFired() {
      if (!canWrite()) { pendingPub = true; return; }
      pendingPub = false;
      absorbFired(env.firedBlob.get(), true);           // fired from the freshest copy (no repair recursion)
      var cur = env.firedBlob.get();
      var curA = normalizeTsMap(cur && cur.acked);
      Object.keys(curA).forEach(function (k) {
        if (!(acked[k] >= curA[k])) acked[k] = curA[k];
        if (alerts[k]) { delete alerts[k]; onCleared([k], 'elsewhere'); }
      });
      syncedFired = pruneTsMap(syncedFired, SYNC_MS, SYNC_MAX, now());
      acked = pruneTsMap(acked, SYNC_MS, SYNC_MAX, now());
      env.firedBlob.set({ fired: Object.assign({}, syncedFired), acked: Object.assign({}, acked) });
    }
    function flush() {
      if (!canWrite()) return;
      if (pendingOps.length) { pendingOps = []; writeItems(); }
      if (pendingPub) publishFired();
    }

    // ---- occurrences ----
    function dueOccurrences(t) {
      var nd = new Date(t), out = [];
      function recurring(base, rec, extra, from) {
        recentOccurrences(rec, nd).forEach(function (occ) {
          if (t - occ < GRACE_MS && !(from && occ < from)) out.push(Object.assign({ key: base + '@' + dateKey(new Date(occ)), at: occ, recur: true }, extra));
        });
      }
      (env.docs ? env.docs() : []).forEach(function (r) {
        var extra = { kind: 'doc', msg: r.msg, room: r.room, spec: r.spec };
        if (r.recur) recurring(r.key, r.recur, extra);
        else if (r.at && r.at <= t && r.at > t - GRACE_MS) out.push(Object.assign({ key: r.key, at: r.at }, extra));
      });
      items.forEach(function (it) {
        var extra = { kind: 'm', msg: it.msg, id: it.id, room: it.room || null, snoozeOf: it.snoozeOf || null };
        if (it.recur) recurring('m:' + it.id, it.recur, extra, it.from);
        else if (it.at && it.at <= t && it.at > t - GRACE_MS) out.push(Object.assign({ key: 'm:' + it.id, at: it.at, done: it.done }, extra));
      });
      calOccurrences(env.calData ? env.calData() : null).forEach(function (c) {
        if (c.at <= t && c.at > t - GRACE_MS) out.push({ key: c.key, at: c.at, msg: c.msg, kind: 'cal', calId: c.calId });
      });
      return out;
    }
    function upcoming(t) {
      t = t == null ? now() : t;
      var nd = new Date(t), rows = [];
      (env.docs ? env.docs() : []).forEach(function (r) {
        if (r.recur) {
          var nx = nextOccurrence(r.recur, nd);
          if (nx) rows.push({ key: r.key + '@' + dateKey(new Date(nx)), base: r.key, at: nx, msg: r.msg, kind: 'doc', room: r.room, spec: r.spec, recur: r.recur });
        } else if (r.at && r.at > t && !isFired(r.key)) rows.push({ key: r.key, at: r.at, msg: r.msg, kind: 'doc', room: r.room, spec: r.spec });
      });
      items.forEach(function (it) {
        if (it.recur) {
          var nx = nextOccurrence(it.recur, nd);
          if (nx) rows.push({ key: 'm:' + it.id + '@' + dateKey(new Date(nx)), base: 'm:' + it.id, at: nx, msg: it.msg, kind: 'm', id: it.id, recur: it.recur, room: it.room || null });
        } else if (!it.done && it.at && it.at > t) rows.push({ key: 'm:' + it.id, at: it.at, msg: it.msg, kind: 'm', id: it.id, room: it.room || null, snoozeOf: it.snoozeOf || null });
      });
      calOccurrences(env.calData ? env.calData() : null).forEach(function (c) {
        if (c.at > t && !isFired(c.key)) rows.push({ key: c.key, at: c.at, msg: c.msg, kind: 'cal', calId: c.calId });
      });
      rows.sort(function (a, b) { return a.at - b.at; });
      return rows.slice(0, 300);
    }
    function past(t) {
      t = t == null ? now() : t;
      var nd = new Date(t), dismissed = normalizeTsMap(parseJSON(store.get(DISMISSED_KEY), {}));
      var snoozed = {};
      items.forEach(function (it) { if (it.snoozeOf) snoozed[it.snoozeOf] = it.at; });
      var rows = [];
      function add(r) {
        if (r.at == null || r.at > t || r.at <= t - DAY_MS || dismissed[r.key]) return;
        r.status = snoozed[r.key] ? 'snoozed' : acked[r.key] ? 'done' : alerts[r.key] ? 'active' : isFired(r.key) ? 'rang' : 'missed';
        if (snoozed[r.key]) r.snoozedTo = snoozed[r.key];
        rows.push(r);
      }
      (env.docs ? env.docs() : []).forEach(function (r) {
        if (r.recur) recentOccurrences(r.recur, nd).forEach(function (occ) { add({ key: r.key + '@' + dateKey(new Date(occ)), at: occ, msg: r.msg, kind: 'doc', room: r.room, spec: r.spec, recur: r.recur }); });
        else add({ key: r.key, at: r.at, msg: r.msg, kind: 'doc', room: r.room, spec: r.spec });
      });
      items.forEach(function (it) {
        if (it.recur) recentOccurrences(it.recur, nd).forEach(function (occ) { if (!(it.from && occ < it.from)) add({ key: 'm:' + it.id + '@' + dateKey(new Date(occ)), at: occ, msg: it.msg, kind: 'm', id: it.id, recur: it.recur }); });
        else add({ key: 'm:' + it.id, at: it.at, msg: it.msg, kind: 'm', id: it.id, room: it.room || null });
      });
      calOccurrences(env.calData ? env.calData() : null).forEach(function (c) { add({ key: c.key, at: c.at, msg: c.msg, kind: 'cal', calId: c.calId }); });
      rows.sort(function (a, b) { return b.at - a.at; });
      return rows.slice(0, 60);
    }

    // ---- alerts ----
    // `seenAt`: when a running copy first saw it due (the hold start, or the other device's
    // fire) — a reminder is "missed" only if no copy of the app was there when it came due.
    function raise(o, t, elsewhere, seenAt) {
      var a = {
        key: o.key, at: o.at, msg: o.msg || 'Reminder', kind: o.kind, room: o.room || null, id: o.id || null,
        spec: o.spec || null, calId: o.calId || null, recur: !!o.recur, snoozeOf: o.snoozeOf || null,
        raisedAt: t, missed: (seenAt || t) - o.at > MISSED_MS, elsewhere: !!elsewhere, rings: 0, lastRing: 0,
      };
      alerts[o.key] = a;
      return a;
    }
    function allAlerts() {
      var list = Object.keys(alerts).map(function (k) { return alerts[k]; })
        .concat(Object.keys(ext).map(function (k) { return ext[k]; }));
      list.sort(function (a, b) { return (a.missed - b.missed) || (a.at - b.at) || (a.key < b.key ? -1 : 1); });
      return list;
    }
    function ringable(a, t) {
      if (!a.rings) return true;
      var rep = settings.repeat * MIN;
      return !!rep && !a.missed && a.rings < RING_CAP && t >= a.lastRing + rep;
    }

    // The tick: claims, holds, escalations and rings. Returns the next moment it needs to run.
    function check() {
      var t = now();
      var active = env.isActive ? !!env.isActive() : true;
      var occs = dueOccurrences(t);
      var seen = {}, raised = [], changedFired = false, changedAlerts = false, escAt = null;
      var escMs = settings.escalate * MIN;
      occs.forEach(function (o) {
        var k = o.key;
        if (seen[k]) return;
        seen[k] = 1;
        if (alerts[k] || acked[k]) { delete holds[k]; return; }
        if (isFired(k)) {
          delete holds[k];
          // Fired elsewhere (or by an older version here before `since`) and still unacknowledged.
          var sf = syncedFired[k];
          if (escMs && sf && sf >= since && t - sf < ESC_WINDOW_MS) {
            if (t - sf >= escMs) { raised.push(raise(o, t, true, sf)); changedAlerts = true; }
            else if (escAt == null || sf + escMs < escAt) escAt = sf + escMs;
          }
          return;
        }
        if (o.kind === 'm' && o.done && !o.recur) return;   // marked done before it rang
        var go = active;
        if (!go) {
          if (!holds[k]) holds[k] = { heldAt: t };
          else if (t - holds[k].heldAt >= HOLDOFF_MS) go = true;
        }
        if (!go) return;
        var seenAt = holds[k] ? holds[k].heldAt : t;
        delete holds[k];
        raised.push(raise(o, t, false, seenAt));
        firedLocal[k] = t; syncedFired[k] = t;
        changedFired = changedAlerts = true;
      });
      Object.keys(holds).forEach(function (k) { if (!seen[k]) delete holds[k]; });   // edited away / no longer due
      // Managed one-shots get their done flag when they ring (calendar keys own no item).
      raised.forEach(function (a) {
        if (a.elsewhere || a.kind !== 'm' || a.recur) return;
        var it = items.filter(function (x) { return x.id === a.id; })[0];
        if (it && !it.done) mutate({ t: 'patch', id: a.id, patch: { done: true } });
      });
      // Expire forgotten alerts quietly (local only).
      Object.keys(alerts).forEach(function (k) { if (t - alerts[k].raisedAt > ALERT_TTL) { delete alerts[k]; changedAlerts = true; } });
      if (changedFired) { saveFiredLocal(); publishFired(); }
      // Rings: the first one at once, then every `repeat` minutes up to RING_CAP (missed: once).
      var ring = allAlerts().filter(function (a) { return ringable(a, t); });
      if (ring.length) {
        var info = { repeat: ring.some(function (a) { return a.rings > 0; }), fresh: ring.filter(function (a) { return !a.rings; }) };
        ring.forEach(function (a) { a.rings++; a.lastRing = t; });
        changedAlerts = true;
        onRing(ring, info);
      }
      if (changedAlerts) { saveAlerts(); onChange('alerts'); }
      return nextWake(t, escAt);
    }
    function nextWake(t, escAt) {
      var best = escAt == null ? Infinity : escAt;
      Object.keys(holds).forEach(function (k) { best = Math.min(best, holds[k].heldAt + HOLDOFF_MS); });
      var rep = settings.repeat * MIN;
      if (rep) allAlerts().forEach(function (a) { if (a.rings && !a.missed && a.rings < RING_CAP) best = Math.min(best, a.lastRing + rep); });
      var up = upcoming(t);
      if (up.length) best = Math.min(best, up[0].at);
      return best === Infinity ? null : Math.max(best, t);
    }

    function ack(keys) {
      var t = now(), cleared = [], synced = false;
      keys.forEach(function (k) {
        if (!k) return;
        if (ext[k]) { delete ext[k]; cleared.push(k); return; }
        if (k.indexOf('ext:') === 0) return;   // CadeAlerts never touch the synced maps
        if (alerts[k]) { delete alerts[k]; cleared.push(k); }
        acked[k] = t;
        if (!firedLocal[k]) firedLocal[k] = t;
        if (!syncedFired[k]) syncedFired[k] = t;
        delete holds[k];
        synced = true;
      });
      saveAlerts();
      if (synced) { saveFiredLocal(); saveAcked(); publishFired(); }
      onCleared(keys.slice(), 'here');
      onChange('alerts');
      return cleared;
    }
    function done(key) {
      var e = ext[key];
      if (e) { ack([key]); try { e.cbs.onDone && e.cbs.onDone(); } catch (err) {} return true; }
      ack([key]);
      return true;
    }
    function doneAll() {
      var list = allAlerts();
      var exts = list.filter(function (a) { return a.ext; });
      ack(list.map(function (a) { return a.key; }));
      exts.forEach(function (e) { try { e.cbs.onDone && e.cbs.onDone(); } catch (err) {} });
      return list.length;
    }
    // Snooze: a managed one-shot at `until` (snoozeOf = the original key) plus an ack of the original.
    function snooze(key, until, fallback) {
      var e = ext[key];
      if (e) {
        ack([key]);
        try { e.cbs.onSnooze && e.cbs.onSnooze(until); } catch (err) {}
        return null;
      }
      var a = alerts[key] || fallback || resolve(key) || { msg: 'Reminder' };
      var it = normalizeItem({ id: newId(), at: Math.round(until), msg: a.msg, done: false, recur: null, snoozeOf: key, room: a.room && a.room !== '(local)' ? a.room : null });
      mutate({ t: 'add', item: it });
      ack([key]);
      return it;
    }
    // What a key refers to, from the live sources (for actions on keys we hold no alert for).
    function resolve(key) {
      var t = now();
      var occ = dueOccurrences(t).filter(function (o) { return o.key === key; })[0];
      if (occ) return occ;
      return upcoming(t).filter(function (r) { return r.key === key; })[0] || null;
    }

    // ---- items API (the panel) ----
    function addItem(f) {
      var it = normalizeItem({ id: newId(), at: f.at, recur: f.recur, msg: f.msg, done: false, room: f.room, snoozeOf: f.snoozeOf, from: now() });
      if (!it) return null;
      mutate({ t: 'add', item: it });
      return it;
    }
    // A schedule change gets a fresh id: occurrence keys carry the id, so the edited
    // reminder can ring even where the old one already did (fired keys can't be unset).
    function updateItem(id, patch) {
      var it = items.filter(function (x) { return x.id === id; })[0];
      if (!it) return null;
      var sched = ('at' in patch && patch.at !== it.at) || ('recur' in patch && JSON.stringify(normRecur(patch.recur)) !== JSON.stringify(it.recur));
      var merged = Object.assign({}, it, patch);
      if (sched) {
        var n = normalizeItem(Object.assign(merged, { id: newId(), done: false, from: now() }));
        if (!n) return null;
        if (n.recur) n.at = null;
        applyOp({ t: 'del', id: id });
        pendingOps.push({ t: 'del', id: id });
        mutate({ t: 'add', item: n });
        if (canWrite()) pendingOps = pendingOps.filter(function (op) { return !(op.t === 'del' && op.id === id); });
        return n;
      }
      mutate({ t: 'patch', id: id, patch: patch });
      return items.filter(function (x) { return x.id === id; })[0] || null;
    }
    function deleteItem(id) {
      var it = items.filter(function (x) { return x.id === id; })[0];
      if (!it) return null;
      mutate({ t: 'del', id: id });
      // Deleting a reminder that is ringing is a dismissal of it.
      var keys = Object.keys(alerts).filter(function (k) { return k === 'm:' + id || k.indexOf('m:' + id + '@') === 0; });
      if (keys.length) ack(keys);
      return it;
    }
    function restoreItem(it) {
      var n = normalizeItem(it);
      if (n) mutate({ t: 'add', item: n });
      return n;
    }
    function dismissPast(key) {
      var d = normalizeTsMap(parseJSON(store.get(DISMISSED_KEY), {}));
      d[key] = now();
      store.set(DISMISSED_KEY, JSON.stringify(pruneTsMap(d, 25 * HOUR, 200, now())));
    }

    // ---- CadeAlerts (memory only) ----
    function raiseExt(def) {
      def = def || {};
      var id = String(def.id || newId()).slice(0, 80);
      var k = 'ext:' + id, old = ext[k], t = now();
      ext[k] = {
        key: k, ext: true, extId: id, at: old ? old.at : (+def.at || t), raisedAt: old ? old.raisedAt : t,
        msg: String(def.title || 'Alert').slice(0, 200), body: String(def.body || '').slice(0, 300), icon: def.icon ? String(def.icon).slice(0, 8) : '🔔',
        source: def.source ? String(def.source).slice(0, 60) : null, missed: false, elsewhere: false,
        doneLabel: def.doneLabel ? String(def.doneLabel).slice(0, 24) : null, snoozeLabel: def.snoozeLabel ? String(def.snoozeLabel).slice(0, 24) : null,
        rings: old ? old.rings : 0, lastRing: old ? old.lastRing : 0,
        cbs: { onDone: def.onDone, onSnooze: def.onSnooze, onOpen: def.onOpen },
      };
      onChange('alerts');
      return id;
    }
    function clearExt(id) {
      var k = 'ext:' + id;
      if (!ext[k]) return false;
      delete ext[k];
      onCleared([k], 'here');
      onChange('alerts');
      return true;
    }

    // ---- boot ----
    absorbItems(env.itemsBlob.get());
    absorbFired(env.firedBlob.get(), false);
    (function () {
      // Recent local fires re-enter the union, so a stale writer elsewhere can't erase our claims.
      var cutoff = now() - SYNC_MS;
      Object.keys(firedLocal).forEach(function (k) { if (firedLocal[k] >= cutoff && !syncedFired[k]) syncedFired[k] = firedLocal[k]; });
      var list = parseJSON(store.get(ACTIVE_KEY), []);
      if (Array.isArray(list)) list.forEach(function (a) {
        if (!a || typeof a.key !== 'string' || acked[a.key] || !(+a.at > 0)) return;
        alerts[a.key] = {
          key: a.key, at: +a.at, msg: String(a.msg || 'Reminder').slice(0, 300), kind: a.kind || 'm', room: a.room || null, id: a.id || null,
          spec: a.spec || null, calId: a.calId || null, recur: !!a.recur, snoozeOf: a.snoozeOf || null,
          raisedAt: +a.raisedAt || now(), missed: !!a.missed, elsewhere: !!a.elsewhere, rings: +a.rings || 0, lastRing: +a.lastRing || 0,
        };
      });
    })();

    return {
      check: check, nextWake: function () { return nextWake(now(), null); },
      absorbItems: function (d) { absorbItems(d); onChange('items'); },
      absorbFired: function (d) { absorbFired(d, false); onChange('fired'); },
      flush: flush,
      alerts: allAlerts, alert: function (k) { return alerts[k] || ext[k] || null; },
      ack: ack, done: done, doneAll: doneAll, snooze: snooze, resolve: resolve,
      items: function () { return items.slice(); },
      addItem: addItem, updateItem: updateItem, deleteItem: deleteItem, restoreItem: restoreItem,
      upcoming: upcoming, past: past, next: function (t) { return upcoming(t)[0] || null; },
      dismissPast: dismissPast,
      isFired: isFired, isAcked: function (k) { return !!acked[k]; },
      settings: function () { return Object.assign({}, settings); },
      setSettings: function (p) { settings = normalizeSettings(Object.assign({}, settings, p)); store.set(SETTINGS_KEY, JSON.stringify(settings)); return Object.assign({}, settings); },
      raiseExt: raiseExt, clearExt: clearExt,
      _state: function () { return { firedLocal: firedLocal, syncedFired: syncedFired, acked: acked, holds: holds, alerts: alerts, ext: ext, items: items, pendingOps: pendingOps, pendingPub: pendingPub, since: since }; },
    };
  }

  var M = {
    MIN: MIN, HOUR: HOUR, DAY_MS: DAY_MS, GRACE_MS: GRACE_MS, HOLDOFF_MS: HOLDOFF_MS, SYNC_MS: SYNC_MS, SYNC_MAX: SYNC_MAX,
    MISSED_MS: MISSED_MS, RING_CAP: RING_CAP, DEFAULTS: DEFAULTS, SOUNDS: SOUNDS, REPEATS: REPEATS, ESCALATES: ESCALATES,
    DOW: DOW, DOW_NAMES: DOW_NAMES, MON_NAMES: MON_NAMES,
    KEYS: { fired: FIRED_KEY, dismissed: DISMISSED_KEY, acked: ACKED_KEY, active: ACTIVE_KEY, settings: SETTINGS_KEY, since: SINCE_KEY },
    pad2: pad2, dateKey: dateKey, parseSpec: parseSpec, occurrenceOn: occurrenceOn, nextOccurrence: nextOccurrence,
    recentOccurrences: recentOccurrences, recurLabel: recurLabel, normRecur: normRecur, normalizeItem: normalizeItem,
    normalizeManaged: normalizeManaged, normalizeTsMap: normalizeTsMap, pruneTsMap: pruneTsMap, scanText: scanText,
    calOccurrences: calOccurrences, normalizeSettings: normalizeSettings, snoozeOptions: snoozeOptions, hashKey: hashKey,
    notifTag: notifTag, newId: newId, fmtHM: fmtHM, dayDiff: dayDiff, dayLabel: dayLabel, relLabel: relLabel,
    countdownLabel: countdownLabel, agoLabel: agoLabel, createEngine: createEngine,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // Browser glue
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('reminders.css');
  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/reminders/';
  var store = Cade.store;
  var RA = Cade.roomsApi;
  var PANEL_ID = 'reminders-panel';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function quiet() {}
  var clockOffset = 0;   // test hook (__remindersTest.advance)
  function now() { return Date.now() + clockOffset; }
  function fmtTime(ts) { try { return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return fmtHM(ts); } }
  function whenLabel(ts) { var t = now(); return dayLabel(ts, t) + ' ' + fmtTime(ts); }

  // ---- doc scan cache: the open room by document identity, others by modified stamp (+ a TTL) ----
  var ROOM_TTL = 2 * MIN, ACTIVE_TTL = 10 * MIN;
  var docCache = { act: null, rooms: {} };
  function collectDoc() {
    var t = Date.now(), nd = new Date(now()), list = [], act = null;
    try { act = RA.activeRoom(); } catch (e) {}
    var actName = act || '(local)';
    try {
      var doc = window.editor && window.editor.state && window.editor.state.doc;
      var c = docCache.act;
      if (doc && !(c && c.doc === doc && c.room === actName && t - c.t < ACTIVE_TTL)) {
        var l = [];
        scanText(actName, doc.toString(), l, nd);
        docCache.act = c = { doc: doc, room: actName, t: t, list: l };
      }
      if (c) list = list.concat(c.list);
    } catch (e) {}
    try {
      var names = RA.list(), keep = {};
      names.forEach(function (r) {
        if (r === act) return;
        keep[r] = 1;
        var rev = 0;
        try { rev = RA.modifiedAt(r) || 0; } catch (e) {}
        var e = docCache.rooms[r];
        if (!e || e.rev !== rev || t - e.t >= ROOM_TTL) {
          var l = [];
          scanText(r, store.get('cade-room-cache:' + r), l, nd);
          docCache.rooms[r] = e = { rev: rev, t: t, list: l };
        }
        if (e.list.length) list = list.concat(e.list);
      });
      Object.keys(docCache.rooms).forEach(function (r) { if (!keep[r]) delete docCache.rooms[r]; });
    } catch (e) {}
    var seen = {}, out = [];
    list.forEach(function (r) { if (!seen[r.key]) { seen[r.key] = 1; out.push(r); } });
    return out;
  }
  document.addEventListener('cade-room-switched', function () { docCache.act = null; docCache.rooms = {}; });

  // ---- write gate: let the boot-time pull land before any automatic write (whole-blob LWW) ----
  var writeReady = !(store.get('cade-sync-key') && store.get('cade-firebase-url'));
  var blobSeen = { items: false, fired: false };
  function openGate() { if (writeReady) return; writeReady = true; if (engine) { engine.flush(); schedule(); } }
  if (!writeReady) setTimeout(openGate, 6000);

  var engine = null;
  var firedBlob = Cade.syncedBlob('reminders-fired', {
    onChange: function (data) {
      blobSeen.fired = true;
      if (engine) { engine.absorbFired(data); if (blobSeen.items) openGate(); schedule(); }
    },
  });
  var itemsBlob = Cade.syncedBlob('reminders', {
    onChange: function (data) {
      blobSeen.items = true;
      if (engine) { engine.absorbItems(data); if (blobSeen.fired) openGate(); schedule(); }
    },
  });
  // Read-only: passing no onChange leaves the calendar module's handler alone.
  var calBlob = Cade.syncedBlob('calendar');

  // ACTIVE = the device the user is on (tab visible AND window focused).
  function deviceActive() {
    try {
      var vs = document.visibilityState;
      if (vs && vs !== 'visible') return false;
      if (typeof document.hasFocus === 'function') return !!document.hasFocus();
      return true;
    } catch (e) { return true; }
  }

  engine = createEngine({
    now: now,
    store: store,
    itemsBlob: itemsBlob,
    firedBlob: firedBlob,
    calData: function () { try { return calBlob.get(); } catch (e) { return null; } },
    docs: collectDoc,
    isActive: deviceActive,
    canWrite: function () { return writeReady; },
    onRing: function (list, info) { ring(list, info); },
    onCleared: function (keys) { closeNotifs(keys); },
    onChange: function () { dirty = true; },
  });
  var dirty = true;

  // ---- scheduling: a timer to the next due moment, a slow safety poll, and visibility/focus re-checks ----
  var wakeT = null, lastWake = null;
  function schedule() {
    var nw = null;
    try { nw = engine.check(); } catch (e) { console.error('reminders check failed', e); }
    lastWake = nw;
    refresh();
    arm(nw);
  }
  function arm(nw) {
    clearTimeout(wakeT);
    wakeT = null;
    var t = now(), target = nw;
    var nx = engine.next(t);
    if (nx && nx.at - t <= HOUR && nx.at > t) {   // footer countdown changes on whole minutes
      var left = nx.at - t, m = Math.ceil(left / MIN);
      var tick = nx.at - (m - 1) * MIN;
      if (left < MIN) tick = nx.at;
      if (target == null || tick < target) target = tick;
    }
    if (target == null) return;
    wakeT = setTimeout(schedule, Math.max(250, Math.min(target - t + 40, 6 * HOUR)));
  }
  setInterval(schedule, 30 * 1000);
  setTimeout(schedule, 2000);
  try { document.addEventListener('visibilitychange', function () { schedule(); titleFlash(); }); } catch (e) {}
  try { window.addEventListener('focus', function () { schedule(); titleFlash(); }); } catch (e) {}
  try { window.addEventListener('blur', function () { titleFlash(); }); } catch (e) {}

  // ---- surfaces ----
  var uiRefresh = null;
  function refresh() {
    var list = engine.alerts();
    renderCard(list);
    updateChip(list);
    titleFlash(list);
    updateBadges(list.length);
    if (uiRefresh) { try { uiRefresh(); } catch (e) { console.error(e); } }
    dirty = false;
  }

  // =====================================================================
  // Alert card
  // =====================================================================
  var ICON = {
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>',
    snooze: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8.5" r="5.5"/><path d="M8 5.5v3l2 1.5"/><path d="M3 2.5l-1.5 1.5M13 2.5l1.5 1.5"/></svg>',
    open: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5H3.5v9h9V10"/><path d="M9 3h4v4M13 3L7.5 8.5"/></svg>',
    caret: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5L8 10l3.5-3.5"/></svg>',
  };
  var card = { host: null, el: null, sr: null, list: [], sig: '', sheetH: -1 };
  function ensureCard() {
    if (card.host && card.host.isConnected) return card;
    var host = document.createElement('div');
    host.id = 'rmd-alerts';
    host.className = 'rmd-host';
    host.innerHTML = '<div class="rmd-sr" aria-live="assertive" aria-atomic="true"></div>' +
      '<section class="rmd-card" tabindex="0" role="region" aria-label="Reminder alerts" hidden></section>';
    // In the body's flex column right before the find bar (like the panel dock): on a
    // phone the card hangs above the footer and follows the keyboard with no measuring.
    var fp = document.getElementById('find-panel');
    if (fp && fp.parentNode === document.body) document.body.insertBefore(host, fp); else document.body.appendChild(host);
    card.host = host;
    card.el = host.querySelector('.rmd-card');
    card.sr = host.querySelector('.rmd-sr');
    card.el.addEventListener('click', onCardClick);
    card.el.addEventListener('keydown', onCardKey);
    host.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    return card;
  }
  function srcChip(a) {
    if (a.ext) return a.source ? '<span class="rmd-src">' + esc(a.source) + '</span>' : '';
    if (a.kind === 'cal') return '<button type="button" class="rmd-src rmd-src-btn" data-act="open" data-i="IDX">Calendar</button>';
    if (a.kind === 'doc' && !(a.room && a.room !== '(local)')) return '<button type="button" class="rmd-src rmd-src-btn" data-act="open" data-i="IDX" title="Show it in the note">Note</button>';
    if (a.room && a.room !== '(local)') return '<button type="button" class="rmd-src rmd-src-btn" data-act="open" data-i="IDX" title="Open ' + esc(a.room) + '">' + esc(a.room) + '</button>';
    if (a.snoozeOf) return '<span class="rmd-src">Snoozed</span>';
    return '';
  }
  // "missed · 25 min ago", kept current in place (no re-render that would close a menu).
  function agoSpan(at, pre) { return '<span class="rmd-when" data-ago="' + at + '" data-pre="' + esc(pre) + '">' + esc(pre + agoLabel(now() - at)) + '</span>'; }
  function tickAgo() {
    var els = card.el ? card.el.querySelectorAll('[data-ago]') : [];
    for (var i = 0; i < els.length; i++) {
      var tx = els[i].getAttribute('data-pre') + agoLabel(now() - +els[i].getAttribute('data-ago'));
      if (els[i].textContent !== tx) els[i].textContent = tx;
    }
  }
  function dueText(a) {
    if (a.ext) return a.body || '';
    if (a.missed) return 'missed · ' + agoLabel(now() - a.at);
    return a.elsewhere ? 'due ' + fmtTime(a.at) : 'now';
  }
  function renderCard(list) {
    drawCard(list);
    // Phone: lift the toast stack above the bottom sheet so neither hides the other.
    var phone = !!(window.matchMedia && window.matchMedia('(max-width: 599px)').matches);
    var on = phone && list.length > 0 && !card.host.classList.contains('rmd-docked') && !card.el.hidden;
    var h = on ? card.el.offsetHeight : 0;
    document.body.classList.toggle('rmd-sheet', on);
    if (h !== card.sheetH) { card.sheetH = h; document.body.style.setProperty('--rmd-sheet-h', h + 'px'); }
  }
  function drawCard(list) {
    var c = ensureCard();
    var sig = list.map(function (a) { return [a.key, a.missed, a.elsewhere, a.msg, a.body || '', a.source || '', a.icon || '', a.doneLabel || '', a.snoozeLabel || '', a.ext ? !!a.cbs.onSnooze + '' + !!a.cbs.onOpen : ''].join('|'); }).join('\n');
    card.list = list;
    if (list.length) {   // desktop: sit below the menubar and the formatting toolbar, whichever is lower
      var top = 0;
      ['.menubar', '#mobile-toolbar'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (!el) return;
        var r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < 160 && r.bottom > top && getComputedStyle(el).visibility !== 'hidden') top = r.bottom;
      });
      c.host.style.setProperty('--rmd-top', Math.round(top + 8) + 'px');
    }
    // With the Reminders panel on screen its "Needs attention" rows are the card: one place to act.
    var docked = panelShown();
    if (docked && !c.host.classList.contains('rmd-docked') && menu.el && c.el.contains(menu.anchor)) closeMenu(true);
    c.host.classList.toggle('rmd-docked', docked);
    c.host.classList.toggle('rmd-on', list.length > 0);
    c.host.classList.toggle('rmd-ringing', list.some(function (a) { return !a.missed && a.rings < RING_CAP; }));
    if (sig === card.sig) { tickAgo(); return; }
    card.sig = sig;
    var ae = document.activeElement, focusInfo = null;
    if (ae && c.el.contains(ae)) {
      var row = ae.closest('[data-k]');
      focusInfo = { act: ae.getAttribute('data-act'), k: row ? row.getAttribute('data-k') : null, card: ae === c.el };
    }
    closeMenu(true);
    if (!list.length) { c.el.hidden = true; c.el.innerHTML = ''; if (focusInfo) focusEditor(); return; }
    var html = '';
    if (list.length === 1) {
      var a = list[0];
      var label = a.ext ? 'Alert' : (a.missed ? 'Missed reminder' : 'Reminder');
      var meta = [];
      var chip = srcChip(a).replace(/IDX/g, '0');
      if (chip) meta.push(chip);
      if (!a.ext && a.missed) meta.push(agoSpan(a.at, dayDiff(a.at, now()) ? whenLabel(a.at) + ' · ' : ''));
      if (a.elsewhere) meta.push('<span class="rmd-else">also alerting on another device</span>');
      if (a.ext && a.body) meta.push('<span class="rmd-when">' + esc(a.body) + '</span>');
      html = '<div class="rmd-head" data-k="' + esc(a.key) + '"><span class="rmd-ico" aria-hidden="true">' + esc(a.ext ? a.icon : '⏰') + '</span>' +
        '<span class="rmd-ml">' + esc(label) + (a.ext ? '' : ' · <b>' + esc(a.missed ? 'missed' : (a.elsewhere ? 'unanswered' : 'now')) + '</b>') + '</span>' +
        '<span class="rmd-due">' + esc(a.ext ? '' : fmtTime(a.at)) + '</span></div>' +
        '<div class="rmd-msg">' + esc(a.msg) + '</div>' +
        (meta.length ? '<div class="rmd-meta">' + meta.join('') + '</div>' : '') +
        '<div class="rmd-acts" data-k="' + esc(a.key) + '">' +
          '<button type="button" class="rmd-btn rmd-pri" data-act="done" data-i="0">' + ICON.check + '<span>' + esc(doneLabel(a)) + '</span></button>' +
          (a.ext && !a.cbs.onSnooze ? '' : '<button type="button" class="rmd-btn" data-act="snooze" data-i="0" aria-haspopup="menu">' + ICON.snooze + '<span>' + esc(snoozeLabel(a)) + '</span>' + ICON.caret + '</button>') +
          (canOpen(a) ? '<button type="button" class="rmd-btn rmd-ghost" data-act="open" data-i="0">' + ICON.open + '<span>Open</span></button>' : '') +
        '</div>';
    } else {
      var nowRows = '', missRows = '';
      list.forEach(function (a, i) {
        var chip = srcChip(a).replace(/IDX/g, String(i));
        var r = '<div class="rmd-row" data-k="' + esc(a.key) + '">' +
          '<span class="rmd-rt">' + esc(a.ext ? a.icon : fmtTime(a.at)) + '</span>' +
          '<div class="rmd-rx"><div class="rmd-rmsg" title="' + esc(a.msg) + '">' + esc(a.msg) + '</div>' +
            '<div class="rmd-rmeta">' + chip + (a.missed && !a.ext ? agoSpan(a.at, 'missed · ') : '<span class="rmd-when">' + esc(dueText(a)) + '</span>') + (a.elsewhere ? '<span class="rmd-else">also elsewhere</span>' : '') + '</div></div>' +
          '<div class="rmd-racts">' +
            '<button type="button" class="rmd-ib rmd-ib-done" data-act="done" data-i="' + i + '" aria-label="' + esc(doneLabel(a) + ': ' + a.msg) + '" title="' + esc(doneLabel(a)) + '">' + ICON.check + '</button>' +
            (a.ext && !a.cbs.onSnooze ? '' : '<button type="button" class="rmd-ib" data-act="snooze" data-i="' + i + '" aria-haspopup="menu" aria-label="' + esc(snoozeLabel(a) + ': ' + a.msg) + '" title="' + esc(snoozeLabel(a)) + '">' + ICON.snooze + '</button>') +
            (canOpen(a) ? '<button type="button" class="rmd-ib" data-act="open" data-i="' + i + '" aria-label="Open: ' + esc(a.msg) + '" title="Open">' + ICON.open + '</button>' : '') +
          '</div></div>';
        if (a.missed) missRows += r; else nowRows += r;
      });
      var nNow = list.filter(function (a) { return !a.missed; }).length;
      html = '<div class="rmd-head"><span class="rmd-ico" aria-hidden="true">⏰</span>' +
        '<span class="rmd-ml"><b>' + list.length + '</b> ' + (list.some(function (a) { return a.ext; }) ? 'alerts' : 'reminders') + (nNow && nNow < list.length ? ' · ' + nNow + ' now' : '') + '</span>' +
        '<button type="button" class="rmd-btn rmd-sm" data-act="doneall">' + ICON.check + '<span>Done all</span></button></div>' +
        '<div class="rmd-rows">' +
          (nowRows ? (missRows ? '<div class="rmd-gl">Now</div>' : '') + nowRows : '') +
          (missRows ? '<div class="rmd-gl rmd-gl-miss">Missed</div>' + missRows : '') +
        '</div>';
    }
    html += '<div class="rmd-keys" aria-hidden="true"><kbd>D</kbd> done · <kbd>S</kbd> snooze · <kbd>O</kbd> open' + (list.length > 1 ? ' · <kbd>⇧D</kbd> all' : '') + ' · <kbd>Esc</kbd> back</div>';
    c.el.innerHTML = html;
    c.el.hidden = false;
    c.el.setAttribute('aria-label', list.length === 1 ? 'Reminder: ' + list[0].msg : list.length + ' reminders');
    if (focusInfo) {
      var sel = null;
      if (focusInfo.k) {
        var rows = c.el.querySelectorAll('[data-k]');
        for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-k') === focusInfo.k) { sel = rows[i].querySelector('[data-act="' + (focusInfo.act || 'done') + '"]'); break; }
      }
      (sel || c.el).focus({ preventScroll: true });
    }
  }
  function panelShown() {
    var p = document.getElementById(PANEL_ID);
    return !!(p && !(Cade.isMinimized && Cade.isMinimized(p)));
  }
  function onPanelState(e) { if (e.target && e.target.id === PANEL_ID) setTimeout(refresh, 0); }
  document.addEventListener('cade-panel-minimize', onPanelState);
  document.addEventListener('cade-panel-restore', onPanelState);
  function doneLabel(a) { return (a.ext && a.doneLabel) || 'Done'; }
  function snoozeLabel(a) { return (a.ext && a.snoozeLabel) || 'Snooze'; }
  function canOpen(a) {
    if (a.ext) return typeof a.cbs.onOpen === 'function';
    return a.kind === 'cal' || a.kind === 'doc' || !!(a.room && a.room !== '(local)');
  }
  function alertAt(i) { return card.list[+i] || null; }
  function onCardClick(e) {
    var b = e.target.closest('[data-act]');
    if (!b || !card.el.contains(b)) return;
    var act = b.getAttribute('data-act'), a = alertAt(b.getAttribute('data-i'));
    e.stopPropagation();
    if (act === 'doneall') { actDoneAll(); return; }
    if (!a) return;
    if (act === 'done') actDone(a.key);
    else if (act === 'snooze') openSnoozeMenu(b, a.key);
    else if (act === 'open') openSource(a);
  }
  function rowOf(el) {
    var r = el && el.closest && el.closest('[data-k]');
    var k = r ? r.getAttribute('data-k') : null;
    for (var i = 0; i < card.list.length; i++) if (card.list[i].key === k) return { a: card.list[i], i: i, row: r };
    return card.list.length ? { a: card.list[0], i: 0, row: card.el.querySelector('[data-k]') } : null;
  }
  function onCardKey(e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT')) { e.stopPropagation(); return; }
    var k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (menu.el) closeMenu(); else focusEditor();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var r = rowOf(t);
    if (!r) return;
    var handled = true;
    if (k === 'D' || (k === 'd' && e.shiftKey)) actDoneAll();
    else if (k === 'd') actDone(r.a.key);
    else if (k === 's' || k === 'S') {
      var sb = (r.row && r.row.querySelector('[data-act="snooze"]')) || card.el.querySelector('[data-act="snooze"]');
      if (sb) openSnoozeMenu(sb, r.a.key); else handled = false;
    } else if (k === 'o' || k === 'O') { if (canOpen(r.a)) openSource(r.a); else handled = false; }
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      var btns = [].slice.call(card.el.querySelectorAll('.rmd-row [data-act="done"]'));
      if (!btns.length) { handled = false; } else {
        var idx = btns.indexOf(r.row ? r.row.querySelector('[data-act="done"]') : null);
        idx = k === 'ArrowDown' ? Math.min(btns.length - 1, idx + 1) : Math.max(0, idx - 1);
        btns[idx].focus();
      }
    } else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  function focusEditor() { try { if (window.editor) window.editor.focus(); else if (document.activeElement) document.activeElement.blur(); } catch (e) {} }
  function announce(text) {
    var c = ensureCard();
    c.sr.textContent = '';
    setTimeout(function () { c.sr.textContent = text; }, 60);
    setTimeout(function () { if (c.sr.textContent === text) c.sr.textContent = ''; }, 8000);
  }

  // ---- snooze menu (shared by the card and the panel) ----
  var menu = { el: null, anchor: null, key: null, off: null };
  function closeMenu(silent) {
    if (!menu.el) return;
    var a = menu.anchor;
    menu.el.remove();
    if (menu.off) menu.off();
    menu.el = menu.anchor = menu.key = menu.off = null;
    if (!silent && a && a.isConnected) { try { a.focus({ preventScroll: true }); } catch (e) {} }
  }
  function openSnoozeMenu(anchor, key, onPick) {
    if (menu.el && menu.anchor === anchor) { closeMenu(); return; }
    closeMenu(true);
    var doc = anchor.ownerDocument || document;
    var t = now(), opts = snoozeOptions(t);
    var el = doc.createElement('div');
    el.className = 'rmd-menu';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', 'Snooze until');
    el.innerHTML = '<div class="rmd-menu-ml">Snooze until</div>' + opts.map(function (o) {
      return '<button type="button" role="menuitem" class="rmd-mi" data-at="' + o.at + '"><span>' + esc(o.label) + '</span><span class="rmd-mi-t">' + esc(fmtTime(o.at)) + '</span></button>';
    }).join('') +
      '<button type="button" role="menuitem" class="rmd-mi" data-custom="1"><span>Custom…</span><span class="rmd-mi-t">pick</span></button>' +
      '<div class="rmd-mcustom" hidden><input type="datetime-local" class="rmd-min" aria-label="Snooze until"><button type="button" class="rmd-btn rmd-pri rmd-sm" data-set="1">Set</button></div>';
    doc.body.appendChild(el);
    menu.el = el; menu.anchor = anchor; menu.key = key;
    // Position: under the anchor, or above when there's no room; clamped to the viewport.
    var w = doc.defaultView || window, r = anchor.getBoundingClientRect(), mw = el.offsetWidth, mh = el.offsetHeight;
    var vw = w.innerWidth, vh = w.innerHeight;
    var left = Math.max(8, Math.min(vw - mw - 8, r.right - mw));
    var top = r.bottom + 6;
    if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 6);
    el.style.left = left + 'px'; el.style.top = top + 'px';
    function pick(at) {
      closeMenu(true);
      if (onPick) onPick(at); else actSnooze(key, at);
    }
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-at')) pick(+b.getAttribute('data-at'));
      else if (b.hasAttribute('data-custom')) {
        var box = el.querySelector('.rmd-mcustom'), inp = el.querySelector('.rmd-min');
        box.hidden = false;
        var d = new Date(now() + HOUR); d.setSeconds(0, 0);
        inp.value = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
        inp.focus();
      } else if (b.hasAttribute('data-set')) {
        var v = el.querySelector('.rmd-min').value, ts = v ? new Date(v).getTime() : NaN;
        if (!isFinite(ts) || ts <= now()) { el.querySelector('.rmd-min').setAttribute('aria-invalid', 'true'); return; }
        pick(ts);
      }
    });
    el.addEventListener('keydown', function (e) {
      var items = [].slice.call(el.querySelectorAll('.rmd-mi'));
      var i = items.indexOf(doc.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); return; }
      if (e.target.tagName === 'INPUT') {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); el.querySelector('[data-set]').click(); }
        return;
      }
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Tab') { closeMenu(true); }
      e.stopPropagation();
    });
    var outside = function (e) { if (menu.el && !menu.el.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) closeMenu(true); };
    doc.addEventListener('pointerdown', outside, true);
    menu.off = function () { doc.removeEventListener('pointerdown', outside, true); };
    var first = el.querySelector('.rmd-mi');
    if (first) first.focus({ preventScroll: true });
  }

  // ---- actions ----
  function actDone(key) { engine.done(key); schedule(); }
  function actDoneAll() { var n = engine.doneAll(); schedule(); if (n > 1) toast('Cleared ' + n + ' reminders', 'success', 1800); }
  function actSnooze(key, at) {
    var a = engine.alert(key);
    engine.snooze(key, at);
    schedule();
    toast('Snoozed' + (a ? ' “' + clip(a.msg, 40) + '”' : '') + ' until ' + whenLabel(at), 'success', 2600);
  }
  function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function toast(m, type, ms) { try { Cade.showToast(m, type || 'info', ms || 2400); } catch (e) {} }

  // Open a reminder's source: its doc room (cursor on the token), Calendar, or the panel.
  function openSource(a) {
    if (!a) return;
    if (a.ext) { try { a.cbs.onOpen && a.cbs.onOpen(); } catch (e) {} return; }
    if (a.kind === 'cal') { try { Cade.runCommand('Calendar Events'); } catch (e) {} return; }
    if (a.kind === 'doc' || (a.room && a.room !== '(local)')) { gotoToken(a.room, a.spec || null, a.msg); return; }
    openPanel();
  }
  function gotoToken(room, spec, msg) {
    var act = null;
    try { act = RA.activeRoom(); } catch (e) {}
    var p;
    if (room && room !== '(local)' && room !== act) p = Cade.focusRoom ? Cade.focusRoom(room) : Promise.resolve(RA.switchRoom(room));
    else p = Promise.resolve(true);
    Promise.resolve(p).then(function () {
      setTimeout(function () { placeCursor(spec, msg); }, 150);
    }, quiet);
  }
  function placeCursor(spec, msg) {
    var ed = window.editor;
    if (!ed) return;
    try {
      var text = ed.state.doc.toString(), pos = -1;
      if (spec) {
        var needle = '@remind!' + spec, from = 0, i;
        while ((i = text.indexOf(needle, from)) !== -1) {
          if (pos === -1) pos = i;
          var le = text.indexOf('\n', i);
          if (msg && text.slice(i, le === -1 ? text.length : le).indexOf(msg) !== -1) { pos = i; break; }
          from = i + needle.length;
        }
      }
      if (pos === -1 && msg) pos = text.indexOf(msg);
      if (pos === -1) { ed.focus(); return; }
      var CM = Cade.CM || {};
      var tx = { selection: { anchor: pos, head: pos + (spec ? ('@remind!' + spec).length : 0) } };
      if (CM.EditorView && CM.EditorView.scrollIntoView) tx.effects = CM.EditorView.scrollIntoView(pos, { y: 'center' });
      else tx.scrollIntoView = true;
      ed.dispatch(tx);
      ed.focus();
    } catch (e) {}
  }

  // =====================================================================
  // Escalation: chime, vibration, title, favicon dot, app badge, footer chip
  // =====================================================================
  var audio = { ctx: null, idleT: null, chimes: 0 };
  var MOTIFS = {
    // Each: notes [freq, start s], partials [ratio, level], decay s, a pause before the echo.
    glass: { notes: [[1046.5, 0], [1318.5, 0.13], [1568, 0.26]], partials: [[1, 1], [2, 0.16], [3, 0.05]], decay: 1.25, gap: 0.75 },
    bell: { notes: [[659.25, 0], [523.25, 0.42]], partials: [[1, 1], [2.76, 0.2], [5.4, 0.07]], decay: 1.9, gap: 0.9 },
    marimba: { notes: [[440, 0], [554.37, 0.12], [659.25, 0.24], [880, 0.36]], partials: [[1, 1], [4, 0.1], [9.2, 0.03]], decay: 0.6, gap: 0.55 },
  };
  function audioCtx(create) {
    if (audio.ctx) return audio.ctx;
    if (!create) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audio.ctx = new AC(); } catch (e) { audio.ctx = null; }
    return audio.ctx;
  }
  function idleSuspend(ms) {
    clearTimeout(audio.idleT);
    audio.idleT = setTimeout(function () { try { if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(quiet); } catch (e) {} }, ms || 3000);
  }
  function hasActivation() { try { return !navigator.userActivation || navigator.userActivation.hasBeenActive; } catch (e) { return true; } }
  // First gesture: create and unlock the context inside it (Safari needs that), then let it sleep.
  function unlockAudio() {
    if (engine.settings().sound === 'off') return;
    var c = audioCtx(true);
    if (!c) { offUnlock(); return; }
    try { var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
    var done = function () { if (c.state === 'running') { offUnlock(); idleSuspend(1500); } };
    try { if (c.state !== 'running') c.resume().then(done, quiet); else done(); } catch (e) {}
  }
  function offUnlock() { window.removeEventListener('pointerdown', unlockAudio, true); window.removeEventListener('keydown', unlockAudio, true); }
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);

  function chime(kind, volume, reps, level) {
    if (!kind || kind === 'off' || !(volume > 0)) return false;
    var c = audioCtx(hasActivation());
    if (!c) return false;
    audio.chimes++;
    var m = MOTIFS[kind] || MOTIFS.glass;
    var go = function () {
      try {
        var t0 = c.currentTime + 0.04, span = m.notes[m.notes.length - 1][1] + m.gap;
        var master = c.createGain();
        master.gain.value = Math.pow(volume / 100, 2) * 0.55 * (level || 1);
        master.connect(c.destination);
        for (var r = 0; r < (reps || 1); r++) {
          var base = t0 + r * span;
          m.notes.forEach(function (n) {
            m.partials.forEach(function (p) {
              var o = c.createOscillator(), g = c.createGain(), st = base + n[1], dec = m.decay / (p[0] > 1.5 ? 2 : 1);
              o.type = 'sine';
              o.frequency.value = n[0] * p[0];
              g.gain.setValueAtTime(0.0001, st);
              g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.32 * p[1]), st + 0.012);
              g.gain.exponentialRampToValueAtTime(0.0001, st + dec);
              o.connect(g); g.connect(master);
              o.start(st); o.stop(st + dec + 0.05);
            });
          });
        }
        idleSuspend(((reps || 1) * span + m.decay + 1) * 1000);
      } catch (e) {}
    };
    try { if (c.state !== 'running') c.resume().then(go, quiet); else go(); } catch (e) { return false; }
    return true;
  }

  function ring(list, info) {
    var s = engine.settings();
    var firstRing = Math.min.apply(null, list.map(function (a) { return a.rings; }));
    // Sensible escalation: a touch louder over the first few rings, never jarring.
    chime(s.sound, s.volume, 2, Math.min(1, 0.8 + 0.07 * Math.max(0, firstRing - 1)));
    if (s.vibrate) {
      try {
        var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (coarse && navigator.vibrate && hasActivation()) navigator.vibrate([180, 90, 180, 90, 360]);
      } catch (e) {}
    }
    if (info.fresh.length) announce((info.fresh.length === 1 ? 'Reminder: ' : info.fresh.length + ' reminders: ') + info.fresh.map(function (a) { return a.msg; }).join('; '));
    if (s.notify && !deviceActive()) {
      list.slice(0, 5).forEach(function (a) { showAlertNotif(a, a.rings > 1); });
    }
  }

  var flash = { t: null, base: '', text: '', shown: false, list: [] };
  function titleFlash(list) {
    if (list) flash.list = list;
    list = flash.list;
    var want = list.length > 0 && !deviceActive();
    flash.text = list.length === 1 ? '⏰ ' + clip(list[0].msg, 60) : '⏰ ' + list.length + ' reminders';
    if (want && !flash.t) { flash.base = document.title; flash.t = setInterval(flashTick, 1200); flashTick(); }
    else if (!want && flash.t) {
      clearInterval(flash.t); flash.t = null;
      if (flash.shown && document.title === flash.text) document.title = flash.base;
      flash.shown = false;
    }
  }
  function flashTick() {
    if (flash.shown) {
      if (document.title === flash.text) document.title = flash.base;   // else the app retitled: keep its title
      else flash.base = document.title;
      flash.shown = false;
    } else {
      if (document.title !== flash.text) flash.base = document.title;
      document.title = flash.text;
      flash.shown = true;
    }
  }

  var fav = { on: null, link: null, orig: null, url: null };
  function favLink() {
    if (fav.link && fav.link.isConnected) return fav.link;
    var l = document.querySelector('link[rel~="icon"]');
    if (l) { fav.orig = l.getAttribute('href'); fav.link = l; return l; }
    l = document.createElement('link');
    l.rel = 'icon';
    l.id = 'rmd-favicon';
    fav.orig = './favicon.ico';
    document.head.appendChild(l);
    fav.link = l;
    return l;
  }
  function drawFav(img) {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    if (img) { try { g.drawImage(img, 0, 0, 64, 64); } catch (e) { img = null; } }
    if (!img) {
      g.fillStyle = '#111110';
      roundRect(g, 0, 0, 64, 64, 12); g.fill();
      g.fillStyle = '#0f9598'; g.font = '600 44px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('C', 32, 35);
    }
    g.beginPath(); g.arc(48, 16, 14, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(48, 16, 11, 0, Math.PI * 2); g.fillStyle = '#e8862a'; g.fill();
    return c.toDataURL('image/png');
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function setFavDot(on) {
    if (on === fav.on) return;
    fav.on = on;
    var l = favLink();
    if (!on) { l.setAttribute('href', fav.orig || './favicon.ico'); return; }
    if (fav.url) { l.setAttribute('href', fav.url); return; }
    var img = new Image();
    img.onload = function () { fav.url = drawFav(img); if (fav.on) l.setAttribute('href', fav.url); };
    img.onerror = function () { fav.url = drawFav(null); if (fav.on) l.setAttribute('href', fav.url); };
    img.src = fav.orig || './favicon.ico';
  }
  var badgeN = -1;
  function updateBadges(n) {
    if (n === badgeN) return;
    badgeN = n;
    setFavDot(n > 0);
    try {
      if (n > 0 && navigator.setAppBadge) navigator.setAppBadge(n).catch(quiet);
      else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(quiet);
    } catch (e) {}
  }

  var chipState = '';
  function updateChip(list) {
    var el = document.getElementById('reminders-chip');
    if (!el) return;
    if (!el.__rmd) {
      el.__rmd = 1;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
    }
    var t = now(), n = list.length, nx = engine.next(t), cls = '', text = '⏰', tip;
    if (n) {
      cls = 'rmd-chip-alert';
      text = '⏰ ' + n;
      tip = n === 1 ? 'Reminder: ' + list[0].msg : n + ' reminders need attention';
    } else if (nx && nx.at - t <= HOUR) {
      cls = 'rmd-chip-soon';
      text = '⏰ ' + countdownLabel(nx.at - t);
      tip = 'Next: ' + nx.msg + ' · ' + whenLabel(nx.at) + ' (' + relLabel(nx.at - t) + ')';
    } else tip = nx ? 'Reminders · next: ' + nx.msg + ' · ' + whenLabel(nx.at) : 'Reminders · nothing scheduled';
    var st = cls + '\n' + text + '\n' + tip;
    if (st === chipState) return;
    chipState = st;
    el.textContent = text;
    el.title = tip;
    el.setAttribute('aria-label', tip);
    el.classList.toggle('rmd-chip-alert', cls === 'rmd-chip-alert');
    el.classList.toggle('rmd-chip-soon', cls === 'rmd-chip-soon');
  }

  // =====================================================================
  // System notifications (service-worker first)
  // =====================================================================
  var icons = null;
  function notifIcons() {
    if (icons) return icons;
    icons = { icon: undefined, badge: undefined };
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 192;
      var g = c.getContext('2d');
      g.fillStyle = '#111110'; roundRect(g, 0, 0, 192, 192, 36); g.fill();
      g.fillStyle = '#0f9598'; g.font = '600 112px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('C', 96, 104);
      g.beginPath(); g.arc(150, 44, 30, 0, Math.PI * 2); g.fillStyle = '#e8862a'; g.fill();
      icons.icon = c.toDataURL('image/png');
      // Badge: a white bell on transparent (Android masks it to one color).
      var b = document.createElement('canvas');
      b.width = b.height = 96;
      var h = b.getContext('2d');
      h.fillStyle = '#fff';
      h.beginPath();
      h.moveTo(48, 12); h.bezierCurveTo(30, 12, 24, 28, 24, 44); h.lineTo(24, 60); h.lineTo(14, 72); h.lineTo(82, 72); h.lineTo(72, 60);
      h.lineTo(72, 44); h.bezierCurveTo(72, 28, 66, 12, 48, 12); h.closePath(); h.fill();
      h.beginPath(); h.arc(48, 80, 9, 0, Math.PI * 2); h.fill();
      icons.badge = b.toDataURL('image/png');
    } catch (e) {}
    return icons;
  }
  function notifPerm() { try { return window.Notification ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; } }
  function swReg() {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return Promise.resolve(null);
      return navigator.serviceWorker.getRegistration().then(function (r) { return r && r.active ? r : null; }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  var plainNotifs = {};   // tag → Notification (constructor fallback, so we can close them)
  // Callbacks of notify() callers, routed when a click comes back: by tag, else by kind.
  var notifCbs = { byTag: {}, byKind: {}, order: [] };
  function rememberCbs(tag, kind, cb) {
    if (!cb.onClick && !cb.onAction) return;
    if (tag) {
      if (!notifCbs.byTag[tag]) notifCbs.order.push(tag);
      notifCbs.byTag[tag] = cb;
      while (notifCbs.order.length > 120) delete notifCbs.byTag[notifCbs.order.shift()];
    }
    if (kind) notifCbs.byKind[kind] = cb;
  }
  function routeClick(kind, action, data, tag) {
    data = data || {};
    action = action || 'open';
    tag = tag || data.tag || null;
    try { window.dispatchEvent(new CustomEvent('cade-notification-click', { detail: { kind: kind, action: action, data: data, tag: tag } })); } catch (e) {}
    var cb = (tag && notifCbs.byTag[tag]) || (kind && notifCbs.byKind[kind]);
    if (!cb) return false;
    try {
      if (action === 'open') { if (cb.onClick) cb.onClick(data); else if (cb.onAction) cb.onAction(action, data); }
      else if (cb.onAction) cb.onAction(action, data); else if (cb.onClick) cb.onClick(data);
    } catch (e) { console.error(e); }
    return true;
  }
  function notify(title, opts) {
    opts = Object.assign({}, opts || {});
    var cb = { onClick: typeof opts.onClick === 'function' ? opts.onClick : null, onAction: typeof opts.onAction === 'function' ? opts.onAction : null };
    delete opts.onClick; delete opts.onAction;
    if (notifPerm() !== 'granted') return Promise.resolve(false);
    var ic = notifIcons();
    if (!opts.icon && ic.icon) opts.icon = ic.icon;
    if (!opts.badge && ic.badge) opts.badge = ic.badge;
    var data = Object.assign({}, opts.data || {});
    if (!/^cade-/.test(String(data.kind || ''))) data.kind = 'cade-alert';
    if (opts.tag && !data.tag) data.tag = opts.tag;
    opts.data = data;
    if (opts.renotify && !opts.tag) delete opts.renotify;
    rememberCbs(opts.tag, data.kind, cb);
    function fallback() {
      try {
        var o = Object.assign({}, opts);
        delete o.actions;
        var n = new Notification(title, o);
        if (o.tag) plainNotifs[o.tag] = n;
        n.onclick = function () {
          try { window.focus(); } catch (e) {}
          try { n.close(); } catch (e) {}
          if (data.kind === 'cade-reminder') applyAction('open', data.key);
          else routeClick(data.kind, 'open', data, o.tag);
        };
        return true;
      } catch (e) { return false; }
    }
    return swReg().then(function (reg) {
      if (reg && reg.showNotification) return reg.showNotification(title, opts).then(function () { return true; }, fallback);
      return fallback();
    }, fallback);
  }
  function showAlertNotif(a, repeat) {
    var body = a.ext ? (a.body || '') : (a.missed ? 'Missed · was due ' + whenLabel(a.at) : (a.elsewhere ? 'Due ' + fmtTime(a.at) + ' · not answered on your other device' : 'Due now · ' + fmtTime(a.at)));
    var src = a.ext ? a.source : (a.kind === 'cal' ? 'Calendar' : (a.room && a.room !== '(local)' ? a.room : ''));
    if (src) body += (body ? ' · ' : '') + src;
    var actions = [{ action: 'done', title: doneLabel(a) }];
    if (!a.ext || a.cbs.onSnooze) actions.push({ action: 'snooze10', title: a.ext && a.snoozeLabel ? a.snoozeLabel + ' · 10 min' : 'Snooze 10 min' });
    return notify((a.ext ? (a.icon || '🔔') : '⏰') + ' ' + clip(a.msg, 90), {
      body: body, tag: notifTag(a.key), renotify: !!repeat, requireInteraction: true, silent: false,
      timestamp: a.at, actions: actions, data: { kind: 'cade-reminder', key: a.key },
    });
  }
  function closeNotifs(keys) {
    var tags = keys.map(notifTag);
    tags.forEach(function (t) { var n = plainNotifs[t]; if (n) { try { n.close(); } catch (e) {} delete plainNotifs[t]; } });
    swReg().then(function (reg) {
      if (!reg || !reg.getNotifications) return;
      tags.forEach(function (t) { reg.getNotifications({ tag: t }).then(function (l) { l.forEach(function (n) { n.close(); }); }, quiet); });
    });
  }
  function requestPerm() {
    try {
      if (!window.Notification) return Promise.resolve('unsupported');
      return new Promise(function (res) {
        var p = Notification.requestPermission(function (r) { res(r); });
        if (p && p.then) p.then(res, function () { res(notifPerm()); });
      });
    } catch (e) { return Promise.resolve(notifPerm()); }
  }
  function testNotify() {
    return notify('⏰ Test reminder', {
      body: 'Notifications work here. Try the Done and Snooze buttons.', tag: 'cade-rem-test', renotify: true,
      requireInteraction: false, actions: [{ action: 'done', title: 'Done' }, { action: 'snooze10', title: 'Snooze 10 min' }],
      data: { kind: 'cade-reminder', key: 'test' },
    });
  }

  // Clicks on our notifications come back from sw.js as messages, or as #remind=<action>:<key>
  // on a window it had to open.
  var lastActs = {};
  function applyAction(action, key) {
    action = String(action || 'open');
    var sig = action + '\n' + key, t = Date.now();
    if (lastActs[sig] && t - lastActs[sig] < 15000) return;   // the hash and the message both arrive on a fresh window
    lastActs[sig] = t;
    try { window.dispatchEvent(new CustomEvent('cade-notification-click', { detail: { kind: 'cade-reminder', action: action, data: { kind: 'cade-reminder', key: key || null }, tag: key ? notifTag(key) : null } })); } catch (e) {}
    if (!key || key === 'test') { if (action === 'open' && !engine.alerts().length) openPanel(); return; }
    if (action === 'done') { actDone(key); toast('Marked done', 'success', 1600); }
    else if (action === 'snooze10') actSnooze(key, now() + 10 * MIN);
    else {
      schedule();
      var c = ensureCard();
      if (!c.el.hidden) { try { c.el.focus({ preventScroll: true }); } catch (e) {} c.host.classList.add('rmd-nudge'); setTimeout(function () { c.host.classList.remove('rmd-nudge'); }, 900); }
      else openPanel();
    }
  }
  try {
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data;
      if (!d) return;
      if (d.type === 'cade-reminder-action') applyAction(d.action, d.key);
      else if (d.type === 'cade-notification-click') routeClick(d.kind, d.action, d.data, d.tag);
    });
  } catch (e) {}
  // A window opened by a notification click arrives as txt.html#remind=<action>:<key>.
  function takeHashAction(delay) {
    var m = /[#&]remind=([^&]*)/.exec(location.hash || '');
    if (!m) return;
    var raw = m[1], i = raw.indexOf(':');
    var action = decodeURIComponent(i === -1 ? raw : raw.slice(0, i)), key = i === -1 ? '' : decodeURIComponent(raw.slice(i + 1));
    try {
      var h = (location.hash || '').replace(/[#&]remind=[^&]*/, '').replace(/^&/, '#');
      window.history.replaceState(null, '', location.pathname + location.search + (h && h !== '#' ? h : ''));   // (bare `history` is CodeMirror's here)
    } catch (e) {}
    setTimeout(function () { applyAction(action, key); }, delay);
  }
  takeHashAction(1500);   // after the boot-time sync has had a moment
  window.addEventListener('hashchange', function () { takeHashAction(0); });

  // =====================================================================
  // Panel (lazy: reminders-ui.js + reminders-ui.css on first open)
  // =====================================================================
  var uiLoad = null;
  function loadUI() {
    if (window.__remindersUI) return Promise.resolve(window.__remindersUI);
    if (uiLoad) return uiLoad;
    uiLoad = new Promise(function (resolve, reject) {
      try { if (window.__loadCSSOnce) window.__loadCSSOnce(BASE + 'reminders-ui.css'); } catch (e) {}
      var s = document.createElement('script');
      s.src = BASE + 'reminders-ui.js';
      s.async = true;
      s.onload = function () { if (window.__remindersUI) resolve(window.__remindersUI); else reject(new Error('ui missing')); };
      s.onerror = function () { reject(new Error('load failed')); };
      document.head.appendChild(s);
    }).catch(function (e) { uiLoad = null; throw e; });
    return uiLoad;
  }
  function openPanel() {
    try { Cade.closeAllMenus(); } catch (e) {}
    loadUI().then(function (ui) { ui.open(host); }, function () { toast('Couldn’t load Reminders — check the connection', 'error', 3000); });
  }
  function insertToken() {
    try {
      var d = new Date(now() + 30 * MIN);
      d.setSeconds(0, 0);
      var spec = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      var ins = '@remind!' + spec + '! ';
      var sel = window.editor.state.selection.main;
      window.editor.dispatch({ changes: { from: sel.from, to: sel.to, insert: ins }, selection: { anchor: sel.from + ins.length } });
      window.editor.focus();
      return true;
    } catch (e) { return false; }
  }
  // Everything the panel needs, in one place.
  var host = {
    M: M, engine: engine, PANEL_ID: PANEL_ID, now: now, esc: esc, fmtTime: fmtTime, whenLabel: whenLabel,
    refresh: schedule,
    onRefresh: function (fn) { uiRefresh = fn; },
    done: actDone, doneAll: actDoneAll, snooze: actSnooze, snoozeMenu: openSnoozeMenu, closeMenu: closeMenu, menuOpen: function () { return !!menu.el; },
    openSource: openSource, gotoToken: gotoToken, insertToken: insertToken, toast: toast,
    chime: function () { var s = engine.settings(); return chime(s.sound === 'off' ? 'glass' : s.sound, s.volume || 60, 1, 1); },
    perm: notifPerm, requestPerm: requestPerm, testNotify: testNotify, hasSW: function () { return !!navigator.serviceWorker; },
  };

  window.__remindersOpen = function () { openPanel(); };
  window.CadeAlerts = {
    raise: function (def) { var id = engine.raiseExt(def); schedule(); return id; },
    clear: function (id) { var ok = engine.clearExt(String(id)); if (ok) refresh(); return ok; },
    notify: notify,
  };
  // Test hook (harmless in production): shift the module's clock and run the engine.
  window.__remindersTest = {
    advance: function (ms) { clockOffset += +ms || 0; schedule(); return now(); },
    setNow: function (ts) { clockOffset = (+ts || Date.now()) - Date.now(); schedule(); return now(); },
    check: schedule, engine: engine, stats: function () { return { chimes: audio.chimes, lastWake: lastWake, writeReady: writeReady }; },
    applyAction: applyAction, openGate: openGate, docCache: docCache,
  };

  // Panel open: re-render after doc edits (debounced), and only while it's open.
  var rerenderT = null;
  Cade.onEditorUpdate(function (u) {
    if (!u.docChanged || !uiRefresh || !document.getElementById(PANEL_ID)) return;
    clearTimeout(rerenderT);
    rerenderT = setTimeout(schedule, 800);
  });

  Cade.registerWidget({
    name: 'Reminders',
    description: 'Alerts you can’t miss from @remind! tokens and a synced reminder manager: chime, repeat, snooze, recurring',
    icon: '⏰',
    tags: 'remind,reminder,alarm,alert,notification,time,schedule,recurring,snooze',
    open: function () { openPanel(); },
    _test: { engine: engine, parseSpec: parseSpec, collectDoc: collectDoc, deviceActive: deviceActive },
  });
  refresh();   // restored alerts show at once
})();
