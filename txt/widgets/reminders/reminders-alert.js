/* Reminders — alert surfaces. Loaded by reminders.js (with reminders-alert.css)
   the moment anything is due to alert or comes back unacknowledged after a
   reload, on the first CadeAlerts call, on a notification click, or with the
   panel. Everything here renders or makes noise; scheduling, claims and sync stay
   in reminders.js, which replays the ring that brought this file in (chime and
   system notification) and re-arms the repeats.

   ALERTS: a persistent card (top right on desktop, a bottom sheet above the
   footer on a phone, folded into the panel while that is open) that never takes
   focus; it is focusable with its own keys (D done, S snooze, O open, Shift+D
   done all, Esc back to the editor). Until acknowledged: a synthesized chime
   (Web Audio; reminders.js unlocks it on the first gesture) and vibration repeat
   every N minutes up to RING_CAP rings; the title alternates with "⏰ message"
   while the tab is hidden or unfocused; a favicon dot; navigator.setAppBadge.
   System notifications go through ServiceWorkerRegistration.showNotification
   (Chrome for Android has no Notification constructor), with Done / Snooze
   10 min actions. sw.js routes clicks on them (data.kind 'cade-reminder') back as
   { type: 'cade-reminder-action', action, key } messages, or opens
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
         action, data, tag }; it is re-dispatched here as a
         `cade-notification-click` window event for anyone else listening.
     The object itself lives in reminders.js: until this file is in, raise() queues
     (and returns the id at once), clear() drops a queued raise, notify() waits.

   Pure parts (node tests): snoozeOptions, agoLabel, hashKey, notifTag, and
   withAlertOps(engine), the engine's alert operations on top of the core (done, done
   all, snooze, resolve, and CadeAlerts' raiseExt / clearExt). */
(function () {
  'use strict';
  var MIN = 60 * 1000, HOUR = 60 * MIN;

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
  function agoLabel(ms) {   // "just now", "25 min ago", "2 h ago", "yesterday"…
    if (ms < MIN) return 'just now';
    var m = Math.floor(ms / MIN);
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' h ago';
    var d = Math.floor(h / 24);
    return d === 1 ? 'a day ago' : d + ' days ago';
  }
  // Short stable hash (FNV-1a) — notification tags for long occurrence keys.
  function hashKey(s) {
    s = String(s);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + s.length.toString(36);
  }
  function notifTag(key) { return 'cade-rem-' + hashKey(key); }

  // The engine's alert operations (idempotent): done, done all, snooze, resolve, CadeAlerts.
  function withAlertOps(E) {
    if (E.snooze) return E;
    var x = E._x, M = x.M;
    // What a key refers to, from the live sources (for actions on keys we hold no alert for).
    function resolve(key) {
      var t = x.now(), same = function (o) { return o.key === key; };
      return x.due(t).filter(same)[0] || E.upcoming(t).filter(same)[0] || null;
    }
    // Snooze: a managed one-shot at `until` (snoozeOf = the original key) plus an ack of the original.
    function snooze(key, until, fallback) {
      var e = x.ext[key];
      if (e) {
        E.ack([key]);
        try { e.cbs.onSnooze && e.cbs.onSnooze(until); } catch (err) {}
        return null;
      }
      var a = E.alert(key) || fallback || resolve(key) || { msg: 'Reminder' };
      var it = M.normalizeItem({ id: M.newId(), at: Math.round(until), msg: a.msg, done: false, recur: null, snoozeOf: key, room: a.room && a.room !== '(local)' ? a.room : null });
      x.mutate({ t: 'add', item: it });
      E.ack([key]);
      return it;
    }
    function done(key) {
      var e = x.ext[key];
      E.ack([key]);
      if (e) { try { e.cbs.onDone && e.cbs.onDone(); } catch (err) {} }
      return true;
    }
    function doneAll() {
      var list = E.alerts(), exts = list.filter(function (a) { return a.ext; });
      E.ack(list.map(function (a) { return a.key; }));
      exts.forEach(function (e) { try { e.cbs.onDone && e.cbs.onDone(); } catch (err) {} });
      return list.length;
    }
    // CadeAlerts: memory only, never in the synced maps.
    function raiseExt(def) {
      def = def || {};
      var id = String(def.id || M.newId()).slice(0, 80);
      var k = 'ext:' + id, old = x.ext[k], t = x.now();
      x.ext[k] = {
        key: k, ext: true, extId: id, at: old ? old.at : (+def.at || t), raisedAt: old ? old.raisedAt : t,
        msg: String(def.title || 'Alert').slice(0, 200), body: String(def.body || '').slice(0, 300), icon: def.icon ? String(def.icon).slice(0, 8) : '🔔',
        source: def.source ? String(def.source).slice(0, 60) : null, missed: false, elsewhere: false,
        doneLabel: def.doneLabel ? String(def.doneLabel).slice(0, 24) : null, snoozeLabel: def.snoozeLabel ? String(def.snoozeLabel).slice(0, 24) : null,
        rings: old ? old.rings : 0, lastRing: old ? old.lastRing : 0,
        cbs: { onDone: def.onDone, onSnooze: def.onSnooze, onOpen: def.onOpen },
      };
      x.changed('alerts');
      return id;
    }
    function clearExt(id) {
      var k = 'ext:' + id;
      if (!x.ext[k]) return false;
      delete x.ext[k];
      x.cleared([k], 'here');
      x.changed('alerts');
      return true;
    }
    E.resolve = resolve; E.snooze = snooze; E.done = done; E.doneAll = doneAll; E.raiseExt = raiseExt; E.clearExt = clearExt;
    return E;
  }

  var AL = { snoozeOptions: snoozeOptions, agoLabel: agoLabel, hashKey: hashKey, notifTag: notifTag, withAlertOps: withAlertOps };
  if (typeof module !== 'undefined' && module.exports) module.exports = AL;
  var C = typeof window !== 'undefined' && window.__remindersCore;
  if (!C || window.__remindersAlert) return;

  // =====================================================================
  // Browser (C: what reminders.js shares)
  // =====================================================================
  var Cade = window.Cade, M = C.M, RA = Cade.roomsApi, PANEL_ID = C.PANEL_ID, RING_CAP = M.RING_CAP;
  var engine = withAlertOps(C.engine);
  var now = C.now, fmtTime = C.fmtTime, whenLabel = C.whenLabel, toast = C.toast, deviceActive = C.deviceActive;
  var schedule = C.schedule, refresh = C.refresh, openPanel = C.openPanel, pad2 = M.pad2, dayDiff = M.dayDiff;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function quiet() {}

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
  // Escalation: chime, vibration, title, favicon dot, app badge
  // =====================================================================
  var audio = C.audio, chimes = 0;   // the context reminders.js unlocked on the first gesture, if any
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
  function hasActivation() { try { return !navigator.userActivation || navigator.userActivation.hasBeenActive; } catch (e) { return true; } }
  function chime(kind, volume, reps, level) {
    if (!kind || kind === 'off' || !(volume > 0)) return false;
    var c = audioCtx(hasActivation());
    if (!c) return false;
    chimes++;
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
        C.idleSuspend(((reps || 1) * span + m.decay + 1) * 1000);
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
  window.addEventListener('blur', function () { titleFlash(); });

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
  // Any 'cade-*' click: a window event for every listener, then the callbacks notify() was given.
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

  // Clicks on reminder notifications: from sw.js as messages, or as #remind=<action>:<key> on a
  // window it had to open (reminders.js forwards both here).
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
  function onMessage(d) {
    if (d.type === 'cade-reminder-action') applyAction(d.action, d.key);
    else routeClick(d.kind, d.action, d.data, d.tag);
  }
  function takeHashAction(delay) {
    var m = /[#&]remind=([^&]*)/.exec(location.hash || '');
    if (!m) return;
    var raw = m[1], i = raw.indexOf(':');
    var action = decodeURIComponent(i === -1 ? raw : raw.slice(0, i)), key = i === -1 ? '' : decodeURIComponent(raw.slice(i + 1));
    try {
      var h = (location.hash || '').replace(/[#&]remind=[^&]*/, '').replace(/^&/, '#');
      window.history.replaceState(null, '', location.pathname + location.search + (h && h !== '#' ? h : ''));   // (bare `history` is CodeMirror's here)
    } catch (e) {}
    setTimeout(function () { applyAction(action, key); }, delay || 0);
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
  // Everything the panel (reminders-ui.js) needs, in one place.
  var host = {
    M: M, engine: engine, PANEL_ID: PANEL_ID, now: now, esc: esc, fmtTime: fmtTime, whenLabel: whenLabel,
    refresh: schedule, onRefresh: C.onRefresh,
    done: actDone, doneAll: actDoneAll, snooze: actSnooze, snoozeMenu: openSnoozeMenu, closeMenu: closeMenu, menuOpen: function () { return !!menu.el; },
    openSource: openSource, gotoToken: gotoToken, insertToken: insertToken, toast: toast,
    chime: function () { var s = engine.settings(); return chime(s.sound === 'off' ? 'glass' : s.sound, s.volume || 60, 1, 1); },
    perm: notifPerm, requestPerm: requestPerm, testNotify: testNotify, hasSW: function () { return !!navigator.serviceWorker; },
  };

  // Panel open: re-render after doc edits (debounced), and only while it's open.
  var rerenderT = null;
  Cade.onEditorUpdate(function (u) {
    if (!u.docChanged || !document.getElementById(PANEL_ID)) return;
    clearTimeout(rerenderT);
    rerenderT = setTimeout(schedule, 800);
  });

  window.__remindersAlert = {
    render: function (list) { renderCard(list); titleFlash(list); updateBadges(list.length); },
    ring: ring, cleared: closeNotifs, message: onMessage, hash: takeHashAction, notify: notify, host: host, applyAction: applyAction,
    raise: function (def) { var id = engine.raiseExt(def); schedule(); return id; },
    clear: function (id) { var ok = engine.clearExt(String(id)); if (ok) refresh(); return ok; },
    chimes: function () { return chimes; },
  };
})();
