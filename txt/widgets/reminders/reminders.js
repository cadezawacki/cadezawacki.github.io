/* Reminders: the boot half, parsed at every app start. One alarm engine for doc
   tokens `@remind!<when>!<message>` (no message = the rest of the line), managed
   reminders (synced blob `reminders` = { items: [{ id, at, recur, msg, done,
   snoozeOf?, room?, from? }] }; older clients drop the optional fields) and 🔔
   calendar events. <when>, local time: `2026-07-11 18:30` · `2026-07-11` (09:00)
   · `07-11 18:30` · `18:30` · `daily 08:30` · `weekdays 09:00` · `every mon 09:00`.
   Keys: doc `room|spec|msg`, managed `m:<id>`, calendar `cal:<id>`, recurring +
   `@YYYY-MM-DD`. A one-shot due while every copy was closed fires up to 12 h
   late, marked missed.

   STORAGE: local `cade-reminders-fired` (30 d), `-dismissed`, `-acked`, `-active`
   (unacknowledged alerts, kept across reloads), `-settings`. Synced blob
   `reminders-fired` = { fired, acked } (48 h / 300 each), apart from the items
   since blobs are whole-blob last-writer-wins; every write is the union of all
   this device has seen, and none goes out before the boot pull lands (the write
   gate). Older clients write `fired` only; a copy without our acks gets them back.
   CROSS-DEVICE: the device in use fires at once and claims the key; a background
   one holds it HOLDOFF_MS first. An ack anywhere clears every device; a fire that
   nobody acknowledges escalates elsewhere after `settings.escalate` minutes.

   FILES: this one is the model, engine, timer, footer chip, notification-click
   routes and the CadeAlerts stub. reminders-alert.js + .css (lazy, precached):
   all that renders or makes noise, and the CadeAlerts API docs; it loads when
   anything is due or raised. reminders-ui.js + .css: the panel, on open. */
(function () {
  'use strict';

  var MIN = 60 * 1000, HOUR = 60 * MIN, DAY_MS = 24 * HOUR;
  var GRACE_MS = 12 * HOUR, HOLDOFF_MS = 2 * MIN, MISSED_MS = 2 * MIN, RING_CAP = 10;
  var SYNC_MS = 48 * HOUR, SYNC_MAX = 300, ALERT_TTL = 7 * DAY_MS;
  var KEYS = {
    fired: 'cade-reminders-fired', dismissed: 'cade-reminders-dismissed', acked: 'cade-reminders-acked',
    active: 'cade-reminders-active', settings: 'cade-reminders-settings', since: 'cade-reminders-since',
  };
  var DOW = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TOKEN_RE = /@remind!([^!\n]{3,40})(?:!([^\n]*))?/g;
  var SOUNDS = ['glass', 'bell', 'marimba', 'off'], REPEATS = [0, 1, 2, 5, 10], ESCALATES = [0, 1, 3, 5, 10];
  var DEFAULTS = { sound: 'glass', volume: 70, repeat: 2, escalate: 3, notify: true, vibrate: true };

  // =====================================================================
  // Model (DOM-free)
  // =====================================================================
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseJSON(s, dflt) { try { var v = JSON.parse(s); return v == null ? dflt : v; } catch (e) { return dflt; } }

  // Doc-token spec → { at } (one-shot) or { recur: { kind, hh, mm, dow? } }, else null. Forms unchanged from v2.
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
    function given(k) { return s[k] != null && s[k] !== ''; }
    function pick(k, list) { return given(k) && list.indexOf(+s[k]) !== -1 ? +s[k] : DEFAULTS[k]; }
    return {
      sound: SOUNDS.indexOf(s.sound) !== -1 ? s.sound : DEFAULTS.sound,
      volume: given('volume') && isFinite(+s.volume) ? Math.max(0, Math.min(100, Math.round(+s.volume))) : DEFAULTS.volume,
      repeat: pick('repeat', REPEATS), escalate: pick('escalate', ESCALATES),
      notify: s.notify == null ? DEFAULTS.notify : !!s.notify, vibrate: s.vibrate == null ? DEFAULTS.vibrate : !!s.vibrate,
    };
  }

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

  // =====================================================================
  // Engine: the alert state machine. All I/O comes through `env`: now(), store
  // {get,set}, itemsBlob / firedBlob {get,set}, calData(), docs() (scanned tokens),
  // isActive() (the device the user is on), canWrite() (false until the boot-time
  // sync settles; writes queue), onRing(alerts, info), onCleared(keys, why),
  // onChange(what). reminders-alert.js and reminders-ui.js add their operations
  // through `_x` (withAlertOps, withItemOps).
  // =====================================================================
  function createEngine(env) {
    var store = env.store, noop = function () {};
    var onRing = env.onRing || noop, onCleared = env.onCleared || noop, onChange = env.onChange || noop;
    function now() { return env.now ? env.now() : Date.now(); }
    function canWrite() { return env.canWrite ? !!env.canWrite() : true; }

    var items = [];
    var pendingOps = [];          // item edits waiting for canWrite()
    var pendingPub = false;       // a fired/acked publish waiting for canWrite()
    var firedLocal = normalizeTsMap(parseJSON(store.get(KEYS.fired), {}));
    var syncedFired = {};
    var acked = pruneTsMap(normalizeTsMap(parseJSON(store.get(KEYS.acked), {})), SYNC_MS, SYNC_MAX, now());
    var holds = {};               // key → {heldAt}
    var alerts = {};              // key → persistent alert record
    var ext = {};                 // 'ext:<id>' → CadeAlerts alert (memory only)
    var settings = normalizeSettings(parseJSON(store.get(KEYS.settings), {}));
    var since = +store.get(KEYS.since) || 0;
    if (!since) { since = now(); store.set(KEYS.since, String(since)); }

    function saveFiredLocal() {
      firedLocal = pruneTsMap(firedLocal, 30 * DAY_MS, 500, now());
      store.set(KEYS.fired, JSON.stringify(firedLocal));
    }
    function saveAcked() {
      acked = pruneTsMap(acked, SYNC_MS, SYNC_MAX, now());
      store.set(KEYS.acked, JSON.stringify(acked));
    }
    function saveAlerts() {
      store.set(KEYS.active, JSON.stringify(Object.keys(alerts).map(function (k) { return alerts[k]; })
        .sort(function (a, b) { return b.raisedAt - a.raisedAt; }).slice(0, 50)));
    }
    function isFired(k) { return !!(firedLocal[k] || syncedFired[k] || acked[k]); }

    // ---- items: edits apply at once, then write (or queue until the gate opens) ----
    function applyOp(op) {
      if (op.t === 'add') { if (!items.some(function (x) { return x.id === op.item.id; })) items.push(op.item); }
      else if (op.t === 'del') items = items.filter(function (x) { return x.id !== op.id; });
      else if (op.t === 'patch') items = items.map(function (x) { return x.id === op.id ? normalizeItem(Object.assign({}, x, op.patch)) || x : x; });
    }
    function mutate() {
      var ops = [].slice.call(arguments);
      ops.forEach(applyOp);
      if (canWrite()) writeItems(); else pendingOps = pendingOps.concat(ops);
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
        delete holds[k];   // shown to the user elsewhere already: never show it here as new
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
      // Repair: an older client wrote this copy without our acks; put them back (converges).
      if (!legacy && data && Object.keys(acked).some(function (k) { return !(k in incA); })) publishFired();
    }
    function publishFired() {
      if (!canWrite()) { pendingPub = true; return; }
      pendingPub = false;
      absorbFired(env.firedBlob.get(), true);           // fired from the freshest copy (no repair recursion)
      var curA = normalizeTsMap((env.firedBlob.get() || {}).acked);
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

    // ---- occurrences: everything schedulable as {base, at | recur, msg, kind, ...} ----
    function sources() {
      var out = (env.docs ? env.docs() : []).map(function (r) {
        return { base: r.key, at: r.at, recur: r.recur, msg: r.msg, kind: 'doc', room: r.room, spec: r.spec };
      });
      items.forEach(function (it) {
        out.push({ base: 'm:' + it.id, at: it.at, recur: it.recur, from: it.from, done: it.done, msg: it.msg, kind: 'm', id: it.id, room: it.room || null, snoozeOf: it.snoozeOf || null });
      });
      calOccurrences(env.calData ? env.calData() : null).forEach(function (c) {
        out.push({ base: c.key, at: c.at, msg: c.msg, kind: 'cal', calId: c.calId });
      });
      return out;
    }
    function occ(s, at) {
      var o = Object.assign({}, s, { at: at });
      o.key = s.recur ? s.base + '@' + dateKey(new Date(at)) : s.base;
      return o;
    }
    function dueOccurrences(t) {
      var nd = new Date(t), out = [];
      sources().forEach(function (s) {
        if (s.recur) recentOccurrences(s.recur, nd).forEach(function (at) { if (t - at < GRACE_MS && !(s.from && at < s.from)) out.push(occ(s, at)); });
        else if (s.at && s.at <= t && s.at > t - GRACE_MS) out.push(occ(s, s.at));
      });
      return out;
    }
    function upcoming(t) {
      t = t == null ? now() : t;
      var nd = new Date(t), rows = [];
      sources().forEach(function (s) {
        var at = s.recur ? nextOccurrence(s.recur, nd) : s.at;
        if (at && at > t && (s.recur || (s.kind === 'm' ? !s.done : !isFired(s.base)))) rows.push(occ(s, at));
      });
      rows.sort(function (a, b) { return a.at - b.at; });
      return rows.slice(0, 300);
    }

    // ---- alerts ----
    // `seenAt`: when a running copy first saw it due (the hold start, or the other device's
    // fire); a reminder is "missed" only if no copy of the app was there when it came due.
    function raise(o, t, elsewhere, seenAt) {
      return (alerts[o.key] = {
        key: o.key, at: o.at, msg: o.msg || 'Reminder', kind: o.kind, room: o.room || null, id: o.id || null,
        spec: o.spec || null, calId: o.calId || null, recur: !!o.recur, snoozeOf: o.snoozeOf || null,
        raisedAt: t, missed: (seenAt || t) - o.at > MISSED_MS, elsewhere: !!elsewhere, rings: 0, lastRing: 0,
      });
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
      var seen = {}, raised = [], changedFired = false, changedAlerts = false, escAt = null;
      var escMs = settings.escalate * MIN;
      dueOccurrences(t).forEach(function (o) {
        var k = o.key;
        if (seen[k]) return;
        seen[k] = 1;
        if (alerts[k] || acked[k]) { delete holds[k]; return; }
        if (isFired(k)) {
          delete holds[k];
          // Fired elsewhere (or by an older version here before `since`) and still unacknowledged.
          var sf = syncedFired[k];
          if (escMs && sf && sf >= since && t - sf < GRACE_MS) {
            if (t - sf >= escMs) { raised.push(raise(o, t, true, sf)); changedAlerts = true; }
            else if (escAt == null || sf + escMs < escAt) escAt = sf + escMs;
          }
          return;
        }
        if (o.kind === 'm' && o.done && !o.recur) return;   // marked done before it rang
        var go = active;
        if (!go) {   // a background device holds it, in case the device in use claims it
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
        if (items.some(function (x) { return x.id === a.id && !x.done; })) mutate({ t: 'patch', id: a.id, patch: { done: true } });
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

    // An acknowledgement (Done, Snooze, delete): clears the alert here and, through `acked`, everywhere.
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
      ack([key]);
      if (e) { try { e.cbs.onDone && e.cbs.onDone(); } catch (err) {} }
      return true;
    }
    function addItem(f) {
      var it = normalizeItem({ id: newId(), at: f.at, recur: f.recur, msg: f.msg, done: false, room: f.room, snoozeOf: f.snoozeOf, from: now() });
      if (it) mutate({ t: 'add', item: it });
      return it;
    }

    // ---- boot ----
    absorbItems(env.itemsBlob.get());
    absorbFired(env.firedBlob.get(), false);
    (function () {
      // Recent local fires re-enter the union, so a stale writer elsewhere can't erase our claims.
      var cutoff = now() - SYNC_MS;
      Object.keys(firedLocal).forEach(function (k) { if (firedLocal[k] >= cutoff && !syncedFired[k]) syncedFired[k] = firedLocal[k]; });
      var list = parseJSON(store.get(KEYS.active), []);
      if (Array.isArray(list)) list.forEach(function (a) {
        if (!a || typeof a.key !== 'string' || acked[a.key] || !(+a.at > 0)) return;
        var r = raise({ key: a.key, at: +a.at, msg: String(a.msg || 'Reminder').slice(0, 300), kind: a.kind || 'm', room: a.room, id: a.id,
          spec: a.spec, calId: a.calId, recur: a.recur, snoozeOf: a.snoozeOf }, +a.raisedAt || now(), a.elsewhere);
        r.missed = !!a.missed; r.rings = +a.rings || 0; r.lastRing = +a.lastRing || 0;
      });
    })();

    return {
      check: check, nextWake: function () { return nextWake(now(), null); },
      absorbItems: function (d) { absorbItems(d); onChange('items'); },
      absorbFired: function (d) { absorbFired(d, false); onChange('fired'); },
      flush: flush,
      alerts: allAlerts, alert: function (k) { return alerts[k] || ext[k] || null; },
      ack: ack, done: done, addItem: addItem,
      items: function () { return items.slice(); },
      upcoming: upcoming, next: function (t) { return upcoming(t)[0] || null; },
      isFired: isFired, isAcked: function (k) { return !!acked[k]; },
      settings: function () { return Object.assign({}, settings); },
      setSettings: function (p) { settings = normalizeSettings(Object.assign({}, settings, p)); store.set(KEYS.settings, JSON.stringify(settings)); return Object.assign({}, settings); },
      _state: function () { return { firedLocal: firedLocal, syncedFired: syncedFired, acked: acked, holds: holds, alerts: alerts, ext: ext, items: items, pendingOps: pendingOps, pendingPub: pendingPub, since: since }; },
      _x: { M: M, mutate: mutate, due: dueOccurrences, sources: sources, occ: occ, ext: ext, now: now, store: store, changed: function (w) { onChange(w); }, cleared: function (k, why) { onCleared(k, why); } },
    };
  }

  var M = {
    MIN: MIN, HOUR: HOUR, DAY_MS: DAY_MS, GRACE_MS: GRACE_MS, HOLDOFF_MS: HOLDOFF_MS, SYNC_MS: SYNC_MS, SYNC_MAX: SYNC_MAX,
    MISSED_MS: MISSED_MS, RING_CAP: RING_CAP, KEYS: KEYS, DEFAULTS: DEFAULTS, SOUNDS: SOUNDS, REPEATS: REPEATS, ESCALATES: ESCALATES,
    DOW: DOW, DOW_NAMES: DOW_NAMES, MON_NAMES: MON_NAMES,
    pad2: pad2, dateKey: dateKey, parseJSON: parseJSON, parseSpec: parseSpec, occurrenceOn: occurrenceOn, nextOccurrence: nextOccurrence,
    recentOccurrences: recentOccurrences, normRecur: normRecur, normalizeItem: normalizeItem, normalizeManaged: normalizeManaged,
    normalizeTsMap: normalizeTsMap, pruneTsMap: pruneTsMap, scanText: scanText, calOccurrences: calOccurrences,
    normalizeSettings: normalizeSettings, newId: newId, fmtHM: fmtHM, dayDiff: dayDiff, dayLabel: dayLabel, relLabel: relLabel,
    countdownLabel: countdownLabel, createEngine: createEngine,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =====================================================================
  // Browser
  // =====================================================================
  var Cade = window.Cade;
  Cade.loadCSS('reminders.css');
  var BASE = (typeof Cade.baseURL === 'function' && Cade.baseURL()) || './txt/widgets/reminders/';
  var store = Cade.store, RA = Cade.roomsApi, PANEL_ID = 'reminders-panel';
  function quiet() {}
  var clockOffset = 0;   // test hook (__remindersTest)
  function now() { return Date.now() + clockOffset; }
  function fmtTime(ts) { try { return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return fmtHM(ts); } }
  function whenLabel(ts) { return dayLabel(ts, now()) + ' ' + fmtTime(ts); }
  function toast(m, type, ms) { try { Cade.showToast(m, type || 'info', ms || 2400); } catch (e) {} }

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

  var A = null;   // reminders-alert.js, once loaded
  var pend = { ring: null, raise: {}, clear: [] };   // what waits for it
  engine = createEngine({
    now: now, store: store, itemsBlob: itemsBlob, firedBlob: firedBlob,
    calData: function () { try { return calBlob.get(); } catch (e) { return null; } },
    docs: collectDoc, isActive: deviceActive, canWrite: function () { return writeReady; },
    onRing: function (list, info) {
      if (A) { A.ring(list, info); return; }
      var p = pend.ring;   // played the moment the alert module is in
      pend.ring = !p ? { list: list, info: info } : {
        list: p.list.concat(list.filter(function (a) { return p.list.indexOf(a) < 0; })),
        info: { repeat: p.info.repeat || info.repeat, fresh: p.info.fresh.concat(info.fresh) },
      };
      loadAlert().catch(quiet);
    },
    onCleared: function (keys) { if (A) A.cleared(keys); else if (alertLoad) pend.clear = pend.clear.concat(keys); },
  });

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
  setInterval(schedule, 30 * 1000);
  setTimeout(schedule, 2000);
  try { document.addEventListener('visibilitychange', schedule); window.addEventListener('focus', schedule); } catch (e) {}

  var uiRefresh = null;
  function refresh() {
    var list = engine.alerts();
    updateChip(list);
    if (A) A.render(list); else if (list.length) loadAlert().catch(quiet);
    if (uiRefresh) { try { uiRefresh(); } catch (e) { console.error(e); } }
  }

  // ---- lazy files: a script resolves once it has run, a stylesheet once applied (nothing shows unstyled) ----
  function load(file) {
    return new Promise(function (resolve, reject) {
      var css = /\.css$/.test(file), el = document.createElement(css ? 'link' : 'script');
      if (css) { el.rel = 'stylesheet'; el.href = BASE + file; } else { el.src = BASE + file; el.async = true; }
      el.onload = resolve;
      el.onerror = function () { el.remove(); reject(new Error('load failed: ' + file)); };
      document.head.appendChild(el);
    });
  }
  var alertLoad = null, uiLoad = null;
  function loadAlert() {
    if (A) return Promise.resolve(A);
    return alertLoad || (alertLoad = Promise.all([load('reminders-alert.css').catch(quiet), load('reminders-alert.js')]).then(function () {
      var mod = window.__remindersAlert;
      if (!mod) throw new Error('reminders-alert.js missing');
      Object.keys(pend.raise).forEach(function (id) { engine.raiseExt(pend.raise[id]); });
      pend.raise = {};
      try { engine.check(); } catch (e) { console.error(e); }   // their first ring joins the pending one
      A = mod;
      var p = pend;
      pend = { ring: null, raise: {}, clear: [] };
      if (p.clear.length) A.cleared(p.clear);
      if (p.ring) A.ring(p.ring.list, p.ring.info);   // the ring that brought it in: chime + notification now
      schedule();                                    // the card, title, badges; re-arms the repeats
      return A;
    }).catch(function (e) { alertLoad = null; throw e; }));
  }
  function loadUI() {
    if (window.__remindersUI) return Promise.resolve(window.__remindersUI);
    return uiLoad || (uiLoad = Promise.all([load('reminders-ui.css').catch(quiet), load('reminders-ui.js')]).then(function () {
      if (!window.__remindersUI) throw new Error('reminders-ui.js missing');
      return window.__remindersUI;
    }).catch(function (e) { uiLoad = null; throw e; }));
  }
  function openPanel() {
    try { Cade.closeAllMenus(); } catch (e) {}
    Promise.all([loadAlert(), loadUI()]).then(function (r) { r[1].open(r[0].host); }, function () {
      toast('Couldn’t load Reminders — check the connection', 'error', 3000);
    });
  }

  // ---- audio: unlocked on the first gesture (Safari needs that) for the chime, then let sleep ----
  var audio = { ctx: null, idleT: null };
  function idleSuspend(ms) {
    clearTimeout(audio.idleT);
    audio.idleT = setTimeout(function () { try { if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(quiet); } catch (e) {} }, ms || 3000);
  }
  function unlockAudio() {
    if (engine.settings().sound === 'off') return;
    var AC = window.AudioContext || window.webkitAudioContext, c = audio.ctx;
    try { if (!c && AC) c = audio.ctx = new AC(); } catch (e) {}
    if (!c) { offUnlock(); return; }
    try { var s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } catch (e) {}
    var done = function () { if (c.state === 'running') { offUnlock(); idleSuspend(1500); } };
    try { if (c.state !== 'running') c.resume().then(done, quiet); else done(); } catch (e) {}
  }
  function offUnlock() { window.removeEventListener('pointerdown', unlockAudio, true); window.removeEventListener('keydown', unlockAudio, true); }
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);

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

  // ---- notification clicks: from sw.js as messages, or as #remind=<action>:<key> on a window it opened ----
  function routeClick(kind, action, data, tag) {   // any 'cade-*' kind: a window event, then notify()'s callbacks
    data = data || {};
    action = action || 'open';
    tag = tag || data.tag || null;
    try { window.dispatchEvent(new CustomEvent('cade-notification-click', { detail: { kind: kind, action: action, data: data, tag: tag } })); } catch (e) {}
    return A ? A.runCb(kind, action, data, tag) : false;
  }
  var lastActs = {};
  function applyAction(action, key) {
    action = String(action || 'open');
    var sig = action + '\n' + key, t = Date.now();
    if (lastActs[sig] && t - lastActs[sig] < 15000) return;   // the hash and the message both arrive on a fresh window
    lastActs[sig] = t;
    loadAlert().then(function (a) { a.act(action, key); }, function () {
      if (action === 'done' && key) { engine.done(key); schedule(); }
    });
  }
  try {
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data;
      if (!d) return;
      if (d.type === 'cade-reminder-action') applyAction(d.action, d.key);
      else if (d.type === 'cade-notification-click') routeClick(d.kind, d.action, d.data, d.tag);
    });
  } catch (e) {}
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

  // ---- other modules' alerts (API: reminders-alert.js). Until that file is in, raise() queues
  //      and returns the id, clear() drops a queued raise, notify() waits; each brings it in. ----
  window.CadeAlerts = {
    raise: function (def) {
      if (A) return A.raise(def);
      var id = String((def && def.id) || newId()).slice(0, 80);
      pend.raise[id] = Object.assign({}, def, { id: id });
      loadAlert().catch(quiet);
      return id;
    },
    clear: function (id) {
      if (A) return A.clear(id);
      var had = Object.prototype.hasOwnProperty.call(pend.raise, String(id));   // nothing else of theirs can show yet
      delete pend.raise[String(id)];
      return had;
    },
    notify: function (title, opts) { return loadAlert().then(function (a) { return a.notify(title, opts); }, function () { return false; }); },
  };
  // What reminders-alert.js shares.
  window.__remindersCore = {
    M: M, engine: engine, PANEL_ID: PANEL_ID, now: now, fmtTime: fmtTime, whenLabel: whenLabel, toast: toast,
    deviceActive: deviceActive, schedule: schedule, refresh: refresh, openPanel: openPanel,
    routeClick: routeClick, applyAction: applyAction, audio: audio, idleSuspend: idleSuspend,
    onRefresh: function (fn) { uiRefresh = fn; },
  };
  window.__remindersOpen = function () { openPanel(); };
  // Test hook (harmless in production): shift the module's clock and run the engine.
  window.__remindersTest = {
    advance: function (ms) { clockOffset += +ms || 0; schedule(); return now(); },
    setNow: function (ts) { clockOffset = (+ts || Date.now()) - Date.now(); schedule(); return now(); },
    check: schedule, engine: engine, applyAction: applyAction, openGate: openGate, docCache: docCache, loadAlert: loadAlert,
    stats: function () { return { chimes: A ? A.chimes() : 0, lastWake: lastWake, writeReady: writeReady, alertLoaded: !!A }; },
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
  refresh();   // restored alerts show at once (that loads the alert module)
  // Nothing to alert: clear an app badge a closed session may have left.
  if (!engine.alerts().length) { try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(quiet); } catch (e) {} }
})();
