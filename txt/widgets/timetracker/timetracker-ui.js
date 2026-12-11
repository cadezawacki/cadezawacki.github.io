/* Time Tracker — the panel. Loaded by timetracker-core.js on the first open (it reads
 * window.__cadeTimeTracker: the Model, the synced state and the data helpers).
 *
 * Layout: the timer bar (description, project, start / stop, elapsed, today and
 * week totals) sits on top of every view; below it three tabs — Track (calendar
 * strip, recent quick restarts, the day or week log grouped by day, search,
 * select-to-merge), Timesheet (projects × days, editable duration cells) and
 * Reports (range, filters, rounding, stat tiles with the trend vs the previous
 * period, stacked hours by day, hours and earnings by project, billable split,
 * earnings by client, CSV export, Markdown tables and an invoice summary) —
 * and a Manage page (clients, projects, tasks, settings, import / export).
 * Edits happen in sheets that slide over the panel; Escape closes a sheet, then
 * leaves selection / search, then closes the panel.
 *
 * Rendering: views are rebuilt only when their inputs change (a signature of
 * the data version, the view's parameters and, for live totals, the minute);
 * the running time ticks in place once a second, only while the panel is
 * visible and not minimized. Events are delegated from the panel root.
 * Keyboard (focus in the panel, not in a field): S start / stop, N new entry,
 * / search. */
(function () {
  'use strict';
  var api = window.__cadeTimeTracker, Cade = window.Cade;
  if (!api || !Cade) return;
  var M = api.Model;

  var PANEL_ID = api.panelId, TITLE = api.icon + ' ' + api.name;
  var PREFS_KEY = 'cade-timetracker-ui';
  var COLOR_NAMES = { blue: 'Blue', amber: 'Amber', purple: 'Purple', green: 'Green', pink: 'Pink', teal: 'Teal', orange: 'Orange', neutral: 'Gray' };
  var PRESETS = [['tw', 'This week'], ['lw', 'Last week'], ['tm', 'This month'], ['lm', 'Last month'], ['l30', 'Last 30 days'], ['ty', 'This year'], ['custom', 'Custom range']];
  var IDLE_OPTS = [[0, 'Off'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min'], [60, '1 hour']];
  var I = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M6 18l1.6-1.6M16.4 7.6L18 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 10v4.5M12 17.2v.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  var P = null;
  var prefs = {
    view: 'track', mode: 'day',
    rep: { preset: 'tw', from: '', to: '', cl: '', pr: '', tg: '', bill: 'all', rmode: 'none', rstep: 15, rscope: 'entry' },
    draft: { d: '', p: '', k: '' },
  };

  // ---- utils -------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function S() { return api.state(); }
  function cfg() { return S().cfg; }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function today() { return M.dayKey(nowS()); }
  function fmt() { return cfg().fmt; }
  function dur(secs) { return M.fmtDur(secs, fmt()); }
  function clock(secs) { return M.fmtClock(secs, api.h12()); }
  function money(n) { return M.fmtMoney(n, cfg().cur); }
  // "9:00–9:30 am" (one am / pm when both ends share it); e = 0 → "now".
  function span(s, e) {
    var a = clock(s), b = e ? clock(e) : 'now';
    if (e && / [ap]m$/.test(a) && a.slice(-2) === b.slice(-2)) a = a.slice(0, -3);
    return a + '–' + b;
  }
  function colorVar(col) { return 'var(--ws-' + (col || 'neutral') + '-fg)'; }
  function wk() { return cfg().wk; }
  function weekOf(k) { return M.weekStart(k, wk()); }
  // The panel can be popped out into its own window: use that window's document.
  function D() { return (P && P.el.ownerDocument) || document; }
  function W() { return D().defaultView || window; }
  function coarse() { var w = W(); return !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches); }
  function persist() { api.persist(); }
  function run() { return M.running(S()); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function hm(secs) { var d = new Date(secs * 1000); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function parseHM(v) { var m = /^(\d{1,2}):(\d{2})/.exec(String(v || '')); return m && +m[1] < 24 && +m[2] < 60 ? [+m[1], +m[2]] : null; }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (!p) return;
      if (['track', 'sheet', 'reports'].indexOf(p.view) !== -1) prefs.view = p.view;
      if (p.mode === 'week' || p.mode === 'day') prefs.mode = p.mode;
      if (p.rep && typeof p.rep === 'object') for (var k in prefs.rep) if (Object.prototype.hasOwnProperty.call(p.rep, k) && typeof p.rep[k] === typeof prefs.rep[k]) prefs.rep[k] = p.rep[k];
      if (p.draft && typeof p.draft === 'object') { prefs.draft.p = String(p.draft.p || ''); prefs.draft.k = String(p.draft.k || ''); prefs.draft.d = String(p.draft.d || '').slice(0, 200); }
    } catch (e) {}
  }
  var prefsT = 0;
  function savePrefs() {
    clearTimeout(prefsT);
    prefsT = setTimeout(function () { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }, 250);
  }
  function label(en) { return M.labelOf(S(), en); }
  function projectName(pid, kid) {
    var p = M.project(S(), pid), k = M.task(S(), kid);
    return (p ? p.n : pid ? 'Unknown project' : 'No project') + (k ? ' · ' + k.n : '');
  }
  function dot(col) { return '<span class="tt-dot" style="--tc:' + colorVar(col) + '"></span>'; }

  // Insert a Markdown block at the cursor on its own lines.
  function insertBlock(text) {
    var ed = Cade.editor;
    if (!ed) { toast('No note is open', 'error'); return false; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return false; }
    var st = ed.state, sel = st.selection.main, doc = st.doc;
    var lf = doc.lineAt(sel.from), lt = doc.lineAt(sel.to);
    var before = lf.text.slice(0, sel.from - lf.from), after = lt.text.slice(sel.to - lt.from);
    var pre = '';
    if (before.trim()) pre = '\n\n';
    else if (!before && lf.number > 1 && doc.line(lf.number - 1).text.trim()) pre = '\n';
    var ins = pre + text + (after.trim() ? '\n\n' : '\n');
    ed.dispatch({ changes: { from: sel.from, to: sel.to, insert: ins }, selection: { anchor: sel.from + ins.length }, scrollIntoView: true, userEvent: 'input' });
    toast('Inserted into the note', 'success', 1400);
    return true;
  }
  function copyText(text, what) {
    var done = function () { toast((what || 'Copied') + ' to the clipboard', 'success', 1400); };
    try { W().navigator.clipboard.writeText(text).then(done, function () { toast('Couldn’t copy', 'error'); }); } catch (e) { toast('Couldn’t copy', 'error'); }
  }
  function download(name, text, type) {
    try {
      var url = URL.createObjectURL(new Blob([text], { type: type || 'text/csv;charset=utf-8' }));
      var d = D(), a = d.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      d.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('Saved ' + name, 'success', 1800);
    } catch (e) { toast('Couldn’t save the file', 'error'); }
  }

  // ---- panel chrome -------------------------------------------------------------------
  function open(opts) {
    Cade.closeAllMenus();
    var existing = document.getElementById(PANEL_ID);
    if (existing && P) {
      if (opts && opts.entry) { openEditor(opts.entry); return; }
      close(); return;
    }
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="tt-root" tabindex="-1"><div class="tt-bar"></div><div class="tt-tabs" role="tablist" aria-label="Views"></div>' +
      '<div class="tt-main"></div><div class="tt-selbar" hidden></div><div class="tt-undo" role="status" hidden></div><div class="tt-layer"></div></div>');
    el.__cadeWidget = api.name;
    var tools = document.createElement('div');
    tools.className = 'tt-tools';
    tools.innerHTML = '<button type="button" class="tt-hbtn" data-act="search" title="Search entries (/)" aria-label="Search entries">' + I.search + '</button>' +
      '<button type="button" class="tt-hbtn" data-act="new" title="Add time (N)" aria-label="Add time">' + I.plus + '</button>' +
      '<button type="button" class="tt-hbtn" data-act="manage" title="Clients, projects &amp; settings" aria-label="Clients, projects and settings">' + I.gear + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    tools.addEventListener('click', onClick);
    var root = el.querySelector('.tt-root');
    P = {
      el: el, root: root, bar: root.querySelector('.tt-bar'), tabs: root.querySelector('.tt-tabs'), main: root.querySelector('.tt-main'),
      selbar: root.querySelector('.tt-selbar'), undoEl: root.querySelector('.tt-undo'), layer: root.querySelector('.tt-layer'), tools: tools,
      view: prefs.view, back: prefs.view, day: today(), dayWasToday: true, sheetWk: weekOf(today()), search: null, sel: null, sheet: null,
      sig: '', barSig: '', undo: null, undoT: 0, tickT: 0, descT: 0, extraRows: {}, arch: {}, archBusy: false, resizeT: 0, showArch: false,
    };
    // Minimize (–) parks the panel in the footer as a live chip (the running time).
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = function () { var r = run(); return r ? '● ' + M.fmtDur(nowS() - r.s, 'hm') + ' · ' + (r.d || label(r).project) : TITLE; };
    el._onClose = cleanup;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    root.addEventListener('focusout', onFocusOut);
    root.addEventListener('pointerover', onChartHover);
    root.addEventListener('pointerleave', hideTip, true);
    root.addEventListener('focusin', onChartFocus);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) { P.ro = new ResizeObserver(onResize); P.ro.observe(P.main); }
    P.off = api.onChange(onData);
    render();
    tick();
    api.refreshChip();
    if (opts && opts.entry) openEditor(opts.entry);
    else if (!coarse()) { try { root.focus({ preventScroll: true }); } catch (e) {} }
  }
  function cleanup() {
    if (!P) return;
    flushDesc();
    clearTimeout(P.tickT); clearTimeout(P.undoT); clearTimeout(P.resizeT);
    if (P.off) P.off();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', onResize);
    if (P.ro) P.ro.disconnect();
    P = null;
    api.refreshChip();
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function onData(why) {
    if (!P) return;
    if (P.sheet && P.sheet.kind === 'entry' && P.sheet.f.id && !M.findEntry(S(), P.sheet.f.id)) {
      closeSheet();
      toast('That entry was deleted on another device');
    }
    if (why === 'remote' && P.sel) {
      Object.keys(P.sel).forEach(function (id) { if (!M.findEntry(S(), id)) delete P.sel[id]; });
    }
    render();
  }
  function onMinimize() { if (P) { clearTimeout(P.tickT); P.tickT = 0; flushDesc(); hideTip(); } setTimeout(api.refreshChip, 0); }
  function onRestore() { if (P) { render(); tick(); } api.refreshChip(); }
  function onVis() { if (!P) return; if (D().hidden) { clearTimeout(P.tickT); P.tickT = 0; flushDesc(); } else { if (P.day !== today() && P.dayWasToday) P.day = today(); render(); tick(); } }
  function onResize() {
    if (!P || isMin()) return;
    clearTimeout(P.resizeT);
    P.resizeT = setTimeout(function () {
      if (!P || P.view !== 'reports') return;
      var w = P.main.clientWidth;
      if (w && w !== P.chartW) drawCharts();     // only the chart depends on the width
    }, 150);
  }

  // ---- live ticking: elapsed every second, totals every minute ---------------------------
  function tick() {
    if (!P) return;
    clearTimeout(P.tickT); P.tickT = 0;
    if (D().hidden || isMin()) return;
    var r = run(), now = Date.now();
    if (!r) return;
    var secs = Math.max(0, Math.floor(now / 1000) - r.s);
    var live = P.root.querySelectorAll('[data-live="run"]');
    for (var i = 0; i < live.length; i++) live[i].textContent = M.fmtDur(secs, 'hms');
    // the minute changed: refresh totals and the running row (skipped while typing in a field)
    var minute = Math.floor(now / 60000);
    if (minute !== P.minute) { P.minute = minute; if (!fieldFocused()) render(); }
    ensureTick();
  }
  // One timer, only while something runs and the panel is visible.
  function ensureTick() {
    if (!P || P.tickT || D().hidden || isMin() || !run()) return;
    P.tickT = setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
  }
  function fieldFocused() {
    var a = D().activeElement;
    return !!(P && a && P.root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }

  // ---- render ----------------------------------------------------------------------------------
  function render() {
    if (!P) return;
    renderBar();
    renderTabs();
    renderMain();
    renderSelbar();
    P.tools.querySelector('[data-act="search"]').classList.toggle('on', P.search != null);
    P.tools.querySelector('[data-act="manage"]').classList.toggle('on', P.view === 'manage');
    ensureTick();
  }
  function totalsNow() {
    var st = S(), t = today(), ws = weekOf(t), tot = M.dayTotals(st, ws, 7, nowS()), w = 0;
    for (var k in tot) if (Object.prototype.hasOwnProperty.call(tot, k)) w += tot[k];
    return { day: tot[t] || 0, week: w };
  }
  function renderBar() {
    var st = S(), r = run(), d = prefs.draft;
    var pid = r ? r.p : d.p, kid = r ? r.k : d.k, p = M.project(st, pid);
    var T = totalsNow();
    var sig = [st._v, r ? r.id + ':' + r.s : '', pid, kid, Math.floor(Date.now() / 60000), fmt()].join('|');
    if (!P.bar.firstChild) {
      P.bar.innerHTML =
        '<div class="tt-bar-row">' +
        '<input class="tt-desc" type="text" maxlength="200" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="What are you working on?" aria-label="Description">' +
        '<button type="button" class="tt-pick" data-act="pick-bar"></button>' +
        '<button type="button" class="tt-go" data-act="toggle"></button>' +
        '</div><div class="tt-bar-sub">' +
        '<span class="tt-clock" data-live="run">0:00:00</span>' +
        '<button type="button" class="tt-since" data-act="since" hidden></button>' +
        '<span class="tt-sp"></span><span class="tt-tot"></span></div>';
    }
    var desc = P.bar.querySelector('.tt-desc');
    if (D().activeElement !== desc) desc.value = r ? r.d : d.d;
    if (sig === P.barSig) return;
    P.barSig = sig;
    P.bar.classList.toggle('running', !!r);
    var pick = P.bar.querySelector('.tt-pick'), k = M.task(st, kid);
    pick.innerHTML = dot(p ? p.col : 'neutral') + '<span class="tt-pick-n">' + esc(p ? p.n : 'Project') + (k ? '<small>' + esc(k.n) + '</small>' : '') + '</span>';
    pick.classList.toggle('empty', !p);
    pick.title = p ? projectName(pid, kid) + ' — change' : 'Choose a project';
    var go = P.bar.querySelector('.tt-go');
    go.innerHTML = r ? I.stop : I.play;
    go.setAttribute('aria-label', r ? 'Stop timer (S)' : 'Start timer (S)');
    go.title = r ? 'Stop (S)' : 'Start (S)';
    var clk = P.bar.querySelector('.tt-clock');
    clk.textContent = M.fmtDur(r ? Math.max(0, nowS() - r.s) : 0, 'hms');
    var since = P.bar.querySelector('.tt-since');
    since.hidden = !r;
    if (r) { since.textContent = 'since ' + clock(r.s) + (M.dayKey(r.s) !== today() ? ' ' + M.fmtDay(M.dayKey(r.s), { noDow: true }) : ''); since.title = 'Change when it started'; }
    P.bar.querySelector('.tt-tot').innerHTML = '<span class="tt-micro">Today</span><b>' + dur(T.day) + '</b><span class="tt-micro">Week</span><b>' + dur(T.week) + '</b>';
  }
  function renderTabs() {
    var v = P.view === 'manage' ? '' : P.view;
    if (P.tabs.getAttribute('data-v') === (P.view === 'manage' ? 'manage' : v) && P.tabs.firstChild) return;
    P.tabs.setAttribute('data-v', P.view === 'manage' ? 'manage' : v);
    P.tabs.hidden = P.view === 'manage';
    P.tabs.innerHTML = [['track', 'Track'], ['sheet', 'Timesheet'], ['reports', 'Reports']].map(function (t) {
      return '<button type="button" role="tab" data-act="view" data-v="' + t[0] + '" aria-selected="' + (v === t[0]) + '">' + t[1] + '</button>';
    }).join('');
  }
  function renderMain() {
    if (P.dayWasToday && P.day !== today()) P.day = today();     // past midnight: follow the new day
    var st = S(), sig = [P.view, st._v, fmt(), prefs.mode, P.day, P.sheetWk, P.search, P.sel ? Object.keys(P.sel).sort().join(',') : '-',
      JSON.stringify(prefs.rep), Math.floor(Date.now() / 60000), P.showArch, JSON.stringify(P.extraRows), Object.keys(P.arch).join(','), wk()].join('|');
    if (sig === P.sig) return;
    var keepScroll = P.lastView === P.view ? P.main.scrollTop : 0;
    var focus = rememberFocus();
    P.sig = sig;
    P.lastView = P.view;
    var html = P.view === 'sheet' ? sheetHtml() : P.view === 'reports' ? reportsHtml() : P.view === 'manage' ? manageHtml() : trackHtml();
    P.main.innerHTML = html;
    P.main.setAttribute('data-v', P.view);
    if (P.view === 'reports') drawCharts();
    P.main.scrollTop = keepScroll;
    restoreFocus(focus);
  }
  function rememberFocus() {
    var a = D().activeElement;
    if (!a || !P.main.contains(a)) return null;
    return { sel: a.getAttribute('data-r') ? '.tt-cell[data-r="' + a.getAttribute('data-r') + '"][data-d="' + a.getAttribute('data-d') + '"]' :
      a.getAttribute('data-f') ? '[data-f="' + a.getAttribute('data-f') + '"]' : a.getAttribute('data-rf') ? '[data-rf="' + a.getAttribute('data-rf') + '"]' : null,
      start: a.selectionStart, end: a.selectionEnd };
  }
  function restoreFocus(f) {
    if (!f || !f.sel) return;
    var el = P.main.querySelector(f.sel);
    if (!el) return;
    try { el.focus({ preventScroll: true }); if (f.start != null && el.setSelectionRange) el.setSelectionRange(f.start, f.end); } catch (e) {}
  }

  // ---- Track view ------------------------------------------------------------------------------
  function trackHtml() {
    var st = S(), t = today(), ws = weekOf(P.day), now = nowS(), h = '';
    var tot = M.dayTotals(st, ws, 7, now), max = 0, wsum = 0, i;
    for (i = 0; i < 7; i++) { var v = tot[M.addDays(ws, i)]; max = Math.max(max, v); wsum += v; }
    var scale = Math.max(max, 8 * 3600);
    h += '<div class="tt-strip"><button type="button" class="tt-ib" data-act="wk-prev" aria-label="Previous week">' + I.left + '</button><div class="tt-days">';
    for (i = 0; i < 7; i++) {
      var k = M.addDays(ws, i), secs = tot[k], a = k.split('-');
      h += '<button type="button" class="tt-day' + (k === P.day ? ' sel' : '') + (k === t ? ' today' : '') + (k > t ? ' future' : '') + '" data-act="day" data-k="' + k + '" aria-pressed="' + (k === P.day) + '" aria-label="' + esc(M.fmtDay(k)) + ', ' + dur(secs) + '">' +
        '<span class="tt-dow">' + M.DOW[M.dow(k)].slice(0, 2) + '</span><span class="tt-dn">' + (+a[2]) + '</span>' +
        '<span class="tt-dbar"><i style="height:' + (secs ? Math.max(8, Math.round(secs / scale * 100)) : 0) + '%"></i></span>' +
        '<span class="tt-dh">' + (secs ? dur(secs) : '–') + '</span></button>';
    }
    h += '</div><button type="button" class="tt-ib" data-act="wk-next" aria-label="Next week">' + I.right + '</button></div>';
    // list header
    h += '<div class="tt-lhead"><div class="tt-seg" role="group" aria-label="Show">' +
      '<button type="button" data-act="mode" data-v="day" aria-pressed="' + (prefs.mode === 'day') + '">Day</button>' +
      '<button type="button" data-act="mode" data-v="week" aria-pressed="' + (prefs.mode === 'week') + '">Week</button></div>' +
      '<span class="tt-lsum">' + (prefs.mode === 'week' ? '<span class="tt-micro">Week</span><b>' + dur(wsum) + '</b>' : '<span class="tt-micro">' + (P.day === t ? 'Today' : esc(M.fmtDay(P.day, { noDow: true }))) + '</span><b>' + dur(tot[P.day] || 0) + '</b>') + '</span>' +
      '<span class="tt-sp"></span>' +
      (P.day !== t || ws !== weekOf(t) ? '<button type="button" class="tt-link" data-act="goto-today">Today</button>' : '') +
      '<button type="button" class="tt-link' + (P.sel ? ' on' : '') + '" data-act="select" aria-pressed="' + !!P.sel + '">' + (P.sel ? 'Done' : 'Select') + '</button></div>';
    if (P.search != null) {
      h += '<div class="tt-search"><span class="tt-search-ic">' + I.search + '</span><input type="search" data-f="search" value="' + esc(P.search) + '" placeholder="Search descriptions, projects, clients, #tags" aria-label="Search entries" enterkeyhint="search">' +
        '<button type="button" class="tt-ib" data-act="search-x" aria-label="Close search">' + I.x + '</button></div>';
    }
    if (P.search) return h + searchHtml();
    if (!P.sel) h += recentHtml();
    var groups = [];
    if (prefs.mode === 'week') { for (i = 6; i >= 0; i--) { var dk = M.addDays(ws, i); if (dk <= t || tot[dk]) groups.push(dk); } }
    else groups.push(P.day);
    var any = false, body = '';
    groups.forEach(function (k) {
      var pcs = M.dayPieces(st, k, now);
      if (!pcs.length && prefs.mode === 'week') return;
      any = any || pcs.length > 0;
      body += groupHtml(k, pcs, tot[k] || 0);
    });
    if (!any && prefs.mode === 'week') body = emptyHtml('week');
    return h + body;
  }
  function recentHtml() {
    var st = S(), list = M.recent(st, 4), r = run();
    if (!list.length) return '';
    return '<div class="tt-recent"><span class="tt-micro">Recent</span><div class="tt-chips">' + list.map(function (en) {
      var L = label(en), isRun = r && r.p === en.p && r.k === en.k && r.d === en.d;
      return '<button type="button" class="tt-chip' + (isRun ? ' on' : '') + '" data-act="restart" data-id="' + en.id + '" title="' + (isRun ? 'Running now' : (r ? 'Switch to this' : 'Start this')) + '" style="--tc:' + colorVar(L.color) + '"' + (isRun ? ' disabled' : '') + '>' +
        '<span class="tt-chip-play">' + I.play + '</span><span class="tt-chip-t">' + esc(en.d || L.project) + '</span>' + (en.d ? '<small>' + esc(L.project) + '</small>' : '') + '</button>';
    }).join('') + '</div></div>';
  }
  function emptyHtml(kind) {
    var st = S();
    if (!st.entries.length) {
      return '<div class="tt-empty"><b>Track your first hour</b><p>Type what you’re working on above and press <kbd>▶</kbd> (or <kbd>S</kbd>). Already did the work? Add it with <kbd>＋</kbd> or <kbd>N</kbd>.</p>' +
        '<p>Add clients, projects and hourly rates under <button type="button" class="tt-link" data-act="manage">Clients &amp; projects</button> to see earnings and timesheets.</p></div>';
    }
    if (kind === 'week') return '<div class="tt-empty"><b>Nothing logged this week</b><p>Start the timer above, or add time with <kbd>＋</kbd>.</p></div>';
    var k = P.day, t = today();
    if (k > t) return '<div class="tt-empty"><b>' + esc(M.fmtDay(k)) + ' hasn’t happened yet</b><p>You can still plan time for it with <kbd>＋</kbd>.</p></div>';
    if (M.isArchivedMonth(st, M.dayStart(k))) return '<div class="tt-empty"><b>' + esc(M.fmtDay(k)) + ' is in an archived month</b><p>Reports still count it from the monthly summary.</p></div>';
    return '<div class="tt-empty"><b>Nothing logged ' + (k === t ? 'today' : 'on ' + esc(M.fmtDay(k))) + '</b><p>' + (k === t ? 'Start the timer above, restart a recent entry, or' : 'Add the time you spent with') + ' <kbd>＋</kbd>.</p></div>';
  }
  function groupHtml(k, pcs, total) {
    var st = S(), t = today(), now = nowS();
    var ov = M.overlaps(pcs.map(function (pc) { return pc.en; }), now);
    var h = '<section class="tt-group"><div class="tt-ghead"><span class="tt-gday">' + (k === t ? 'Today' : k === M.addDays(t, -1) ? 'Yesterday' : '') +
      (k === t || k === M.addDays(t, -1) ? ' <small>' + esc(M.fmtDay(k, { noDow: true })) + '</small>' : esc(M.fmtDay(k))) + '</span><span class="tt-gtot">' + dur(total) + '</span></div>';
    if (!pcs.length) return h + emptyHtml('day') + '</section>';
    pcs.forEach(function (pc) { h += rowHtml(pc, ov[pc.en.id]); });
    return h + '</section>';
  }
  function rowHtml(pc, ovIds) {
    var st = S(), en = pc.en, L = label(en), isRun = !en.e, b = M.effBill(st, en), sel = P.sel && P.sel[en.id];
    var meta = '<span class="tt-rproj">' + esc(L.project) + '</span>' + (L.task ? ' · ' + esc(L.task) : '') + (L.client ? '<span class="tt-rcl"> · ' + esc(L.client) + '</span>' : '');
    if (en.g.length) meta += ' <span class="tt-rtags">' + en.g.map(function (g) { return '#' + esc(g); }).join(' ') + '</span>';
    var flags = '';
    if (ovIds && ovIds.length) {
      var o = M.findEntry(st, ovIds[0]);
      flags += '<span class="tt-warn" title="Overlaps ' + esc(o ? span(o.s, o.e) + ' ' + (o.d || label(o).project) : 'another entry') + '">' + I.warn + '</span>';
    }
    if (b) flags += '<span class="tt-bill" title="Billable">$</span>';
    var range = (pc.from ? '↤ ' : '') + span(pc.s, isRun ? 0 : pc.e) + (pc.to ? ' ↦' : '');
    return '<div class="tt-row' + (isRun ? ' run' : '') + (sel ? ' sel' : '') + '" data-id="' + en.id + '" style="--tc:' + colorVar(L.color) + '">' +
      (P.sel ? '<span class="tt-check" aria-hidden="true"></span>' : '') +
      '<button type="button" class="tt-rmain" data-act="row" data-id="' + en.id + '"' + (P.sel ? ' aria-pressed="' + !!sel + '"' : '') + '>' +
      '<span class="tt-rdesc' + (en.d ? '' : ' none') + '">' + esc(en.d || 'No description') + '</span>' +
      '<span class="tt-rmeta">' + flags + meta + '</span></button>' +
      '<span class="tt-rtime"><b' + (isRun ? ' data-live="run"' : '') + '>' + (isRun ? M.fmtDur(pc.secs, 'hms') : dur(pc.secs)) + '</b><small>' + range + '</small></span>' +
      (P.sel ? '' : isRun ? '<button type="button" class="tt-rplay stop" data-act="toggle" aria-label="Stop timer" title="Stop">' + I.stop + '</button>'
        : '<button type="button" class="tt-rplay" data-act="restart" data-id="' + en.id + '" aria-label="Continue this" title="Continue (starts a new entry)">' + I.play + '</button>') +
      '</div>';
  }
  function searchHtml() {
    var st = S(), list = M.search(st, P.search, 200), now = nowS();
    if (!list.length) return '<div class="tt-empty"><b>No entries match “' + esc(P.search) + '”</b><p>Search looks at descriptions, projects, tasks, clients and #tags.</p></div>';
    var total = 0, by = {}, order = [];
    list.forEach(function (en) {
      var k = M.dayKey(en.s);
      if (!by[k]) { by[k] = []; order.push(k); }
      by[k].push(en);
      total += M.lenOf(en, now);
    });
    var h = '<div class="tt-sres"><span class="tt-micro">' + plural(list.length, 'match') .replace('matchs', 'matches') + (list.length >= 200 ? ' (newest 200)' : '') + '</span><b>' + dur(total) + '</b></div>';
    order.forEach(function (k) {
      var sum = 0;
      var pcs = by[k].map(function (en) { var e = M.endOf(en, now); sum += e - en.s; return { en: en, k: k, s: en.s, e: e, secs: e - en.s, from: false, to: M.dayKey(e) !== k && e > en.s }; });
      h += '<section class="tt-group"><div class="tt-ghead"><span class="tt-gday">' + esc(M.fmtDay(k, { year: k.slice(0, 4) !== today().slice(0, 4) })) + '</span><span class="tt-gtot">' + dur(sum) + '</span></div>';
      pcs.forEach(function (pc) { h += rowHtml(pc, null); });
      h += '</section>';
    });
    return h;
  }
  function renderSelbar() {
    if (!P.sel) { P.selbar.hidden = true; return; }
    var st = S(), ids = Object.keys(P.sel), n = ids.length, anyRun = ids.some(function (id) { var e = M.findEntry(st, id); return e && !e.e; });
    P.selbar.hidden = false;
    P.selbar.innerHTML = '<span class="tt-selc"><b>' + n + '</b> selected</span><span class="tt-sp"></span>' +
      '<button type="button" class="tt-btn" data-act="sel-merge"' + (n < 2 || anyRun ? ' disabled' : '') + ' title="' + (anyRun ? 'Stop the timer before merging it' : 'Merge into the earliest entry') + '">Merge</button>' +
      '<button type="button" class="tt-btn danger" data-act="sel-del"' + (n ? '' : ' disabled') + '>Delete</button>' +
      '<button type="button" class="tt-btn" data-act="select">Done</button>';
  }

  // ---- Timesheet view --------------------------------------------------------------------------
  function sheetHtml() {
    var st = S(), k0 = P.sheetWk, t = today(), grid = M.weekGrid(st, k0, nowS()), X = M.ix(st);
    var extra = P.extraRows[k0] || [];
    extra.forEach(function (key) {
      if (grid.rows.some(function (r) { return r.key === key; })) return;
      var parts = key.split('|');
      grid.rows.push({ key: key, p: parts[0], k: parts[1], cells: [0, 0, 0, 0, 0, 0, 0], total: 0, run: false, extra: true });
    });
    var arch = M.isArchivedMonth(st, M.dayStart(k0)) || M.isArchivedMonth(st, M.dayStart(M.addDays(k0, 6)));
    var h = '<div class="tt-wnav"><button type="button" class="tt-ib" data-act="sw-prev" aria-label="Previous week">' + I.left + '</button>' +
      '<div class="tt-wlabel"><b>' + esc(M.fmtRange(k0, M.addDays(k0, 6))) + '</b><span class="tt-micro">Week total <b>' + dur(grid.total) + '</b></span></div>' +
      '<button type="button" class="tt-ib" data-act="sw-next" aria-label="Next week">' + I.right + '</button>' +
      (k0 !== weekOf(t) ? '<button type="button" class="tt-link" data-act="sw-today">This week</button>' : '') + '</div>';
    if (!grid.rows.length) {
      return h + '<div class="tt-empty"><b>An empty week</b><p>Add a row for a project, then type the hours into each day — <kbd>1:30</kbd>, <kbd>1h30</kbd>, <kbd>90m</kbd> and <kbd>1.5</kbd> all work. Timer entries show up here on their own.</p>' +
        '<button type="button" class="tt-btn primary" data-act="sheet-add">' + I.plus + 'Add a row</button></div>';
    }
    h += '<div class="tt-gridwrap"><table class="tt-grid"><thead><tr><th class="tt-gname" scope="col"><span class="tt-micro">Project</span></th>';
    grid.days.forEach(function (k) {
      h += '<th scope="col" class="' + (k === t ? 'today' : '') + '"><span class="tt-micro">' + M.DOW[M.dow(k)] + '</span><b>' + (+k.slice(8, 10)) + '</b></th>';
    });
    h += '<th scope="col" class="tt-gt"><span class="tt-micro">Total</span></th></tr></thead><tbody>';
    grid.rows.forEach(function (r) {
      var p = X.p[r.p], kk = X.k[r.k], c = p && X.c[p.c];
      h += '<tr' + (r.run ? ' class="run"' : '') + '><th class="tt-gname" scope="row" style="--tc:' + colorVar(p ? p.col : 'neutral') + '" title="' + esc(projectName(r.p, r.k) + (c ? ' — ' + c.n : '')) + '">' +
        '<span class="tt-gn">' + esc(p ? p.n : r.p ? 'Unknown project' : 'No project') + '</span>' + (kk || c ? '<small>' + esc(kk ? kk.n : c.n) + '</small>' : '') + '</th>';
      r.cells.forEach(function (secs, i) {
        var k = grid.days[i];
        h += '<td class="' + (k === t ? 'today' : '') + '"><input class="tt-cell" type="text" inputmode="text" autocomplete="off" spellcheck="false" data-r="' + esc(r.key) + '" data-d="' + k + '" value="' + (secs ? dur(secs) : '') + '" placeholder="–" aria-label="' + esc(projectName(r.p, r.k) + ', ' + M.fmtDay(k)) + '"' + (arch && M.isArchivedMonth(st, M.dayStart(k)) ? ' disabled' : '') + '></td>';
      });
      h += '<td class="tt-gt">' + dur(r.total) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><th class="tt-gname" scope="row"><span class="tt-micro">Total</span></th>';
    grid.cols.forEach(function (secs, i) { h += '<td class="' + (grid.days[i] === t ? 'today' : '') + '">' + (secs ? dur(secs) : '<span class="tt-none">–</span>') + '</td>'; });
    h += '<td class="tt-gt">' + dur(grid.total) + '</td></tr></tfoot></table></div>';
    h += '<div class="tt-acts"><button type="button" class="tt-btn" data-act="sheet-add">' + I.plus + 'Add row</button><span class="tt-sp"></span>' +
      '<button type="button" class="tt-btn" data-act="sheet-copy">Copy</button><button type="button" class="tt-btn" data-act="sheet-md">Insert table</button></div>' +
      '<p class="tt-help">Type <kbd>1:30</kbd>, <kbd>1h30</kbd>, <kbd>90m</kbd> or <kbd>1.5</kbd>; <kbd>+15m</kbd> adds to a cell, an empty cell clears it. More time extends that day’s entry or adds one after the day’s last; less trims the latest. A running timer’s time stays.</p>';
    return h;
  }
  function commitCell(input) {
    var st = S(), key = input.getAttribute('data-r'), k = input.getAttribute('data-d'), parts = key.split('|');
    var grid = M.weekGrid(st, P.sheetWk, nowS()), cur = 0, di = M.diffDays(k, P.sheetWk);
    grid.rows.forEach(function (r) { if (r.key === key) cur = r.cells[di]; });
    var raw = input.value.trim(), secs;
    if (!raw) secs = 0;
    else {
      var rel = M.parseDurationRel(raw);
      if (!rel) {
        input.classList.add('bad');
        toast('Couldn’t read “' + raw + '” — try 1:30, 90m or 1.5', 'error', 2600);
        setTimeout(function () { input.classList.remove('bad'); }, 700);
        input.value = cur ? dur(cur) : '';
        return;
      }
      secs = rel.op === '+' ? cur + rel.secs : rel.op === '-' ? Math.max(0, cur - rel.secs) : rel.secs;
    }
    if (Math.abs(secs - cur) < 30 && raw) { input.value = cur ? dur(cur) : ''; return; }
    if (secs > 86400) { toast('A day has 24 hours', 'error'); input.value = cur ? dur(cur) : ''; return; }
    var res = M.setCell(st, parts[0], parts[1], k, secs, nowS());
    if (res.err === 'archived') { toast('That month is archived — totals only', 'error', 2400); input.value = cur ? dur(cur) : ''; return; }
    if (res.changed) persist();
    if (res.total != null && Math.abs(res.total - secs) >= 60) toast('Kept ' + dur(res.total) + ' — a running timer or a whole-day entry can’t be trimmed here', 'info', 3200);
    P.sig = '';
    renderMain();
    renderBar();
  }

  // ---- Reports view ------------------------------------------------------------------------------
  function repRange() {
    var R = prefs.rep, t = today(), ws = weekOf(t), mk = M.monthOf(t);
    switch (R.preset) {
      case 'lw': return [M.addDays(ws, -7), M.addDays(ws, -1)];
      case 'tm': return [mk + '-01', M.monthEnd(mk)];
      case 'lm': var pm = M.addMonths(mk, -1); return [pm + '-01', M.monthEnd(pm)];
      case 'l30': return [M.addDays(t, -29), t];
      case 'ty': return [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'];
      case 'custom':
        var a = M.isKey(R.from) ? R.from : M.addDays(t, -6), b = M.isKey(R.to) ? R.to : t;
        if (b < a) { var x = a; a = b; b = x; }
        if (M.diffDays(b, a) > 3660) a = M.addDays(b, -3660);
        return [a, b];
      default: return [ws, M.addDays(ws, 6)];
    }
  }
  function repOpts() {
    var R = prefs.rep, rg = repRange(), o = { from: rg[0], to: rg[1], asOf: today(), bill: R.bill, round: { mode: R.rmode, step: R.rstep, scope: R.rscope } };
    if (R.cl) o.cl = [R.cl === '-' ? '' : R.cl];
    if (R.pr) o.pr = [R.pr === '-' ? '' : R.pr];
    if (R.tg) o.tg = [R.tg];
    var st = S(), extra = [], loaded = {}, need = [], mk = M.monthOf(o.from), guard = 0;
    while (mk <= M.monthOf(o.to) && guard++ < 200) {
      if (st.sum[mk]) { if (P.arch[mk]) { extra = extra.concat(P.arch[mk]); loaded[mk] = true; } else need.push(mk); }
      mk = M.addMonths(mk, 1);
    }
    o.extra = extra; o.loaded = loaded;
    if (need.length && !P.archBusy) {
      P.archBusy = true;
      api.loadArchive(need).then(function (res) {
        if (!P) return;
        P.archBusy = false;
        need.forEach(function (m) { P.arch[m] = []; });
        res.entries.forEach(function (en) { var m = M.monthOf(M.dayKey(en.s)); (P.arch[m] || (P.arch[m] = [])).push(en); });
        need.forEach(function (m) { if (!res.loaded[m]) delete P.arch[m]; P.archTried = P.archTried || {}; P.archTried[m] = true; });
        if (Object.keys(res.loaded).length) { P.sig = ''; renderMain(); }
      });
    }
    return o;
  }
  function selectHtml(rf, opts, val, lbl) {
    return '<label class="tt-fsel"><span class="tt-micro">' + lbl + '</span><select data-rf="' + rf + '">' + opts.map(function (o) {
      if (o.group) return '<optgroup label="' + esc(o.group) + '">' + o.items.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === val ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</optgroup>';
      return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function projectOptions(includeArch) {
    var st = S(), groups = [], X = M.ix(st), byC = {};
    st.projects.forEach(function (p) { if (p.arch && !includeArch) return; var c = p.c && X.c[p.c] ? p.c : ''; (byC[c] || (byC[c] = [])).push(p); });
    st.clients.forEach(function (c) { if (byC[c.id]) groups.push({ group: c.n, items: byC[c.id].map(function (p) { return [p.id, p.n + (p.arch ? ' (archived)' : '')]; }) }); });
    if (byC['']) groups.push({ group: 'No client', items: byC[''].map(function (p) { return [p.id, p.n + (p.arch ? ' (archived)' : '')]; }) });
    return groups;
  }
  function reportsHtml() {
    var st = S(), R = prefs.rep, o = repOpts(), rep = M.report(st, o, nowS()), h = '';
    P.rep = rep;
    var rounds = [['none', 'No rounding']];
    ['near', 'up'].forEach(function (m) { M.STEPS.forEach(function (s) { rounds.push([m + ':' + s, (m === 'near' ? 'Nearest ' : 'Up to ') + s + ' min']); }); });
    var tags = M.allTags(st);
    h += '<div class="tt-filters">' +
      selectHtml('preset', PRESETS, R.preset, 'Range') +
      (R.preset === 'custom' ? '<label class="tt-fsel"><span class="tt-micro">From</span><input type="date" data-rf="from" value="' + o.from + '"></label><label class="tt-fsel"><span class="tt-micro">To</span><input type="date" data-rf="to" value="' + o.to + '"></label>' : '') +
      selectHtml('cl', [['', 'All clients']].concat(st.clients.map(function (c) { return [c.id, c.n]; })).concat([['-', 'No client']]), R.cl, 'Client') +
      selectHtml('pr', [['', 'All projects']].concat(projectOptions(true)).concat([['-', 'No project']]), R.pr, 'Project') +
      (tags.length ? selectHtml('tg', [['', 'All tags']].concat(tags.map(function (t) { return [t, '#' + t]; })), R.tg, 'Tag') : '') +
      selectHtml('bill', [['all', 'All time'], ['b', 'Billable'], ['nb', 'Non-billable']], R.bill, 'Billable') +
      selectHtml('round', rounds, R.rmode === 'none' ? 'none' : R.rmode + ':' + R.rstep, 'Rounding') +
      (R.rmode !== 'none' ? selectHtml('rscope', [['entry', 'Each entry'], ['total', 'Each line total']], R.rscope, 'Round') : '') +
      '</div>';
    var filtered = R.cl || R.pr || R.tg || R.bill !== 'all';
    h += '<div class="tt-rrange"><b>' + esc(M.fmtRange(rep.from, rep.to)) + '</b>' + (rep.prev ? '<span>vs ' + esc(M.fmtRange(rep.prev.from, rep.prev.to)) + (rep.prev.part ? ' (same days)' : '') + '</span>' : '') +
      (filtered ? '<button type="button" class="tt-link" data-act="rep-clear">Clear filters</button>' : '') + '</div>';
    if (rep.approx.length) h += '<p class="tt-note">' + I.warn + '<span>' + rep.approx.map(function (m) { return esc(M.MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4)); }).join(', ') + ' ' + (rep.approx.length > 1 ? 'are' : 'is') + ' archived on another device: monthly totals only (no tags, no per-entry rounding).</span></p>';
    if (!rep.total && !rep.raw) {
      return h + '<div class="tt-empty"><b>No time in this range' + (filtered ? ' with these filters' : '') + '</b><p>Pick another range' + (filtered ? ', clear the filters,' : '') + ' or track some time first.</p></div>';
    }
    // stat tiles
    var days = rep.ndays, active = Object.keys(rep.days).filter(function (k) { return rep.days[k].total > 0; }).length;
    h += '<div class="tt-tiles">' +
      tile('Total', dur(rep.total), rep.delta && rep.delta.total, rep.prev ? 'vs ' + dur(rep.prev.total) : '', rep.round.mode !== 'none' ? 'raw ' + dur(rep.raw) : '') +
      tile('Billable', dur(rep.bill), undefined, rep.total ? pct(rep.bill / rep.total) + ' of the time' : '', '') +
      tile('Earnings', money(rep.amount), rep.delta && rep.delta.amount, rep.prev ? 'vs ' + money(rep.prev.amount) : '', '') +
      tile('Daily average', dur(active ? rep.total / active : 0), undefined, plural(active, 'active day') + (days > active ? ' of ' + days : ''), '') +
      '</div>';
    // hours by day (stacked)
    var bks = M.buckets(rep, wk());
    var unit = bks[0] ? bks[0].unit : 'day';
    h += '<section class="tt-card"><div class="tt-chead"><span class="tt-micro">Hours by ' + unit + '</span><span class="tt-chint">stacked by project</span></div>' +
      '<div class="tt-chart" data-chart="days" role="img" aria-label="Hours by ' + unit + ', stacked by project"></div>' + legendHtml(rep) + '</section>';
    // by project: bar table (the table view of both charts)
    var maxP = 0; rep.projects.forEach(function (x) { maxP = Math.max(maxP, x.secs); });
    var X = M.ix(st);
    h += '<section class="tt-card"><div class="tt-chead"><span class="tt-micro">By project</span><span class="tt-chint">hours · billable · earnings</span></div><div class="tt-bars">';
    rep.projects.forEach(function (x) {
      var p = X.p[x.p], c = p && X.c[p.c], tasks = Object.keys(x.tasks).filter(function (k) { return k && x.tasks[k] > 0; });
      h += '<div class="tt-brow" style="--tc:' + colorVar(p ? p.col : 'neutral') + '"><div class="tt-blabel"><span class="tt-bn">' + esc(p ? p.n : x.p ? 'Unknown project' : 'No project') + '</span>' +
        (c ? '<small>' + esc(c.n) + '</small>' : '') + '</div>' +
        '<div class="tt-btrack" title="' + esc((p ? p.n : 'No project') + ': ' + dur(x.secs) + ', billable ' + dur(x.bill)) + '"><i style="width:' + (maxP ? Math.max(1.5, x.secs / maxP * 100) : 0) + '%"></i></div>' +
        '<b class="tt-bv">' + dur(x.secs) + '</b><span class="tt-bv2">' + (x.bill ? dur(x.bill) : '<span class="tt-none">–</span>') + '</span><span class="tt-bv3">' + (x.amount ? money(x.amount) : '<span class="tt-none">–</span>') + '</span></div>';
      if (tasks.length) {
        tasks.sort(function (a, b) { return x.tasks[b] - x.tasks[a]; }).forEach(function (k) {
          h += '<div class="tt-brow sub"><div class="tt-blabel"><span class="tt-bn">' + esc(X.k[k] ? X.k[k].n : 'Task') + '</span></div><div class="tt-btrack"><i style="width:' + (maxP ? Math.max(1, x.tasks[k] / maxP * 100) : 0) + '%"></i></div><b class="tt-bv">' + dur(x.tasks[k]) + '</b><span class="tt-bv2"></span><span class="tt-bv3"></span></div>';
        });
      }
    });
    h += '<div class="tt-brow tot"><div class="tt-blabel"><span class="tt-bn">Total</span></div><div class="tt-btrack"></div><b class="tt-bv">' + dur(rep.total) + '</b><span class="tt-bv2">' + dur(rep.bill) + '</span><span class="tt-bv3">' + money(rep.amount) + '</span></div>';
    h += '</div></section>';
    // billable split (tall segmented bar)
    var bShare = rep.total ? rep.bill / rep.total : 0;
    h += '<section class="tt-card"><div class="tt-chead"><span class="tt-micro">Billable vs non-billable</span></div>' +
      '<div class="tt-split" role="img" aria-label="Billable ' + dur(rep.bill) + ' (' + pct(bShare) + '), non-billable ' + dur(rep.nonBill) + '">' +
      (rep.bill ? '<span class="b" style="flex-grow:' + rep.bill + '" tabindex="0" data-tip="Billable · ' + dur(rep.bill) + ' · ' + pct(bShare) + '">' + (bShare >= 0.16 ? pct(bShare) : '') + '</span>' : '') +
      (rep.nonBill ? '<span class="n" style="flex-grow:' + rep.nonBill + '" tabindex="0" data-tip="Non-billable · ' + dur(rep.nonBill) + ' · ' + pct(1 - bShare) + '">' + (1 - bShare >= 0.16 ? pct(1 - bShare) : '') + '</span>' : '') +
      '</div><div class="tt-legend"><span><i class="sw b"></i>Billable <b>' + dur(rep.bill) + '</b></span><span><i class="sw n"></i>Non-billable <b>' + dur(rep.nonBill) + '</b></span></div></section>';
    // earnings by client
    var earners = rep.clients.filter(function (c) { return c.amount > 0; });
    if (earners.length) {
      var maxA = earners[0].amount;
      earners.forEach(function (c) { maxA = Math.max(maxA, c.amount); });
      h += '<section class="tt-card"><div class="tt-chead"><span class="tt-micro">Earnings by client</span><span class="tt-chint">billable hours × rate</span></div><div class="tt-bars money">';
      earners.forEach(function (c) {
        var cl = X.c[c.c];
        h += '<div class="tt-brow"><div class="tt-blabel"><span class="tt-bn">' + esc(cl ? cl.n : 'No client') + '</span><small>' + dur(c.bill) + ' billable</small></div>' +
          '<div class="tt-btrack"><i style="width:' + Math.max(1.5, c.amount / maxA * 100) + '%"></i></div><b class="tt-bv">' + money(c.amount) + '</b></div>';
      });
      h += '</div></section>';
    }
    h += '<div class="tt-acts wrap"><button type="button" class="tt-btn" data-act="rep-csv">Export CSV</button><button type="button" class="tt-btn" data-act="rep-md">Insert table</button>' +
      '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="rep-invoice">Invoice summary</button></div>';
    return h;
  }
  function tile(lbl, value, delta, sub, sub2) {
    var d = '';
    if (delta != null && isFinite(delta)) {
      var up = delta > 0.0005, down = delta < -0.0005;
      d = '<span class="tt-delta' + (up ? ' up' : down ? ' down' : '') + '">' + (up ? '▲ ' : down ? '▼ ' : '') + (up || down ? Math.round(Math.abs(delta) * 100) + '%' : 'same') + '</span>';
    } else if (delta === null) d = '<span class="tt-delta up">new</span>';
    return '<div class="tt-tile"><span class="tt-micro">' + lbl + '</span><b class="tt-tv">' + value + '</b><span class="tt-tsub">' + d + esc(sub) + (sub2 ? ' · ' + esc(sub2) : '') + '</span></div>';
  }
  function legendHtml(rep) {
    var X = M.ix(S()), list = rep.projects.slice(0, 8);
    return '<div class="tt-legend">' + list.map(function (x) {
      var p = X.p[x.p];
      return '<span><i class="sw" style="background:' + colorVar(p ? p.col : 'neutral') + '"></i>' + esc(p ? p.n : 'No project') + '</span>';
    }).join('') + (rep.projects.length > 8 ? '<span>+' + (rep.projects.length - 8) + ' more</span>' : '') + '</div>';
  }
  // Stacked columns in SVG, drawn at the container's pixel width.
  function drawCharts() {
    var box = P.main.querySelector('[data-chart="days"]');
    if (!box || !P.rep) return;
    var rep = P.rep, X = M.ix(S()), bks = M.buckets(rep, wk());
    P.chartW = P.main.clientWidth;
    var CW = Math.max(240, Math.floor(box.clientWidth || 320)), H = 168, padL = 30, padB = 20, padT = 8, plotW = CW - padL - 4, plotH = H - padB - padT;
    var max = 0;
    bks.forEach(function (b) { max = Math.max(max, b.total); });
    var hours = max / 3600, step = hours <= 4 ? 1 : hours <= 8 ? 2 : hours <= 16 ? 4 : hours <= 40 ? 10 : hours <= 80 ? 20 : hours <= 200 ? 50 : 100;
    var top = Math.max(step, Math.ceil(hours / step) * step), n = bks.length, band = plotW / n, bw = Math.max(3, Math.min(24, band * 0.62));
    var order = rep.projects.map(function (x) { return x.p; });
    var svg = '<svg width="' + CW + '" height="' + H + '" viewBox="0 0 ' + CW + ' ' + H + '" class="tt-svg">';
    for (var g = 0; g <= top; g += step) {
      var y = padT + plotH - g / top * plotH;
      svg += '<line x1="' + padL + '" x2="' + (CW - 2) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="tt-gl"/><text x="' + (padL - 6) + '" y="' + (y + 3.5).toFixed(1) + '" class="tt-ax" text-anchor="end">' + g + 'h</text>';
    }
    var every = Math.ceil(n / Math.max(1, Math.floor(plotW / 34))), t = today();
    bks.forEach(function (b, i) {
      var x = padL + band * i + (band - bw) / 2, y0 = padT + plotH, segs = order.filter(function (p) { return b.parts[p] > 0; });
      var hTot = b.total / 3600 / top * plotH, yTop = y0 - hTot;
      segs.forEach(function (pid, j) {
        var hh = b.parts[pid] / 3600 / top * plotH, last = j === segs.length - 1;
        var yy = y0 - hh, gap = last ? 0 : 2, drawH = Math.max(0, hh - gap);
        var p = X.p[pid], col = colorVar(p ? p.col : 'neutral');
        if (last) {
          var r = Math.min(4, drawH, bw / 2);
          svg += '<path d="M' + x.toFixed(1) + ' ' + y0.toFixed(1) + 'V' + (yy + r).toFixed(1) + 'Q' + x.toFixed(1) + ' ' + yy.toFixed(1) + ' ' + (x + r).toFixed(1) + ' ' + yy.toFixed(1) +
            'H' + (x + bw - r).toFixed(1) + 'Q' + (x + bw).toFixed(1) + ' ' + yy.toFixed(1) + ' ' + (x + bw).toFixed(1) + ' ' + (yy + r).toFixed(1) + 'V' + y0.toFixed(1) + 'Z" style="fill:' + col + '"/>';
        } else if (drawH > 0.3) {
          svg += '<rect x="' + x.toFixed(1) + '" y="' + (yy + gap).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + drawH.toFixed(1) + '" style="fill:' + col + '"/>';
        }
        y0 = yy;
      });
      void yTop;
      if (i % every === 0 || n <= 8) {
        var lbl = b.unit === 'day' ? (n <= 8 ? M.DOW[M.dow(b.key)].slice(0, 2) + ' ' + (+b.key.slice(8)) : String(+b.key.slice(8))) : b.unit === 'week' ? (+b.key.slice(5, 7)) + '/' + (+b.key.slice(8)) : M.MON[+b.key.slice(5, 7) - 1];
        var cur = b.unit === 'day' ? b.key === t : b.from <= t && b.to >= t;
        svg += '<text x="' + (padL + band * i + band / 2).toFixed(1) + '" y="' + (H - 5) + '" class="tt-ax' + (cur ? ' cur' : '') + '" text-anchor="middle">' + lbl + '</text>';
      }
      svg += '<rect class="tt-hit" x="' + (padL + band * i).toFixed(1) + '" y="' + padT + '" width="' + band.toFixed(1) + '" height="' + plotH + '" data-b="' + i + '" tabindex="0" focusable="true"/>';
    });
    svg += '</svg><div class="tt-tip" hidden></div>';
    box.innerHTML = svg;
    box.__bks = bks;
  }
  function tipFor(target) {
    var box = target.closest && target.closest('[data-chart]');
    if (box && target.classList.contains('tt-hit')) {
      var b = box.__bks[+target.getAttribute('data-b')], X = M.ix(S()), rows = '';
      var title = b.unit === 'day' ? M.fmtDay(b.key) : b.unit === 'week' ? 'Week of ' + M.fmtDay(b.key, { noDow: true }) : M.MON[+b.key.slice(5, 7) - 1] + ' ' + b.key.slice(0, 4);
      Object.keys(b.parts).sort(function (x, y) { return b.parts[y] - b.parts[x]; }).forEach(function (pid) {
        var p = X.p[pid];
        rows += '<div class="tt-tiprow"><i style="background:' + colorVar(p ? p.col : 'neutral') + '"></i><b>' + dur(b.parts[pid]) + '</b><span>' + esc(p ? p.n : 'No project') + '</span></div>';
      });
      return { box: box, html: '<div class="tt-tiphead"><b>' + dur(b.total) + '</b> ' + esc(title) + '</div>' + (rows || '<div class="tt-tiprow"><span>Nothing logged</span></div>') };
    }
    return null;
  }
  function showTip(target) {
    var t = tipFor(target);
    if (!t) { hideTip(); return; }
    var tip = t.box.querySelector('.tt-tip');
    tip.innerHTML = t.html;
    tip.hidden = false;
    // beside the column (right of it, or left when there's no room) so the bars stay visible
    var br = t.box.getBoundingClientRect(), r = target.getBoundingClientRect(), w = tip.offsetWidth;
    var left = r.right - br.left + 4;
    if (left + w > br.width) left = r.left - br.left - w - 4;
    tip.style.left = Math.max(0, Math.min(br.width - w, left)) + 'px';
    tip.style.top = '0px';
    var prev = t.box.querySelector('.tt-hit.on');
    if (prev) prev.classList.remove('on');
    target.classList.add('on');
  }
  function hideTip(e) {
    if (!P) return;
    if (e && e.target && e.target.classList && !e.target.classList.contains('tt-chart') && e.type === 'pointerleave' && e.target !== P.root) return;
    var tips = P.root.querySelectorAll('.tt-tip');
    for (var i = 0; i < tips.length; i++) tips[i].hidden = true;
    var on = P.root.querySelectorAll('.tt-hit.on');
    for (i = 0; i < on.length; i++) on[i].classList.remove('on');
  }
  function onChartHover(e) {
    if (e.target.classList && e.target.classList.contains('tt-hit')) showTip(e.target);
    else if (!(e.target.closest && e.target.closest('.tt-tip'))) { if (P.root.querySelector('.tt-hit.on')) hideTip(); }
  }
  function onChartFocus(e) { if (e.target.classList && e.target.classList.contains('tt-hit')) showTip(e.target); }

  // ---- Manage view --------------------------------------------------------------------------------
  function manageHtml() {
    var st = S(), X = M.ix(st), t = today(), monthFrom = M.monthOf(t) + '-01';
    var rep = M.report(st, { from: monthFrom, to: M.monthEnd(M.monthOf(t)), prev: false }, nowS()), monthBy = {};
    rep.projects.forEach(function (x) { monthBy[x.p] = x.secs; });
    var h = '<div class="tt-mhead"><button type="button" class="tt-back" data-act="manage-x">' + I.left + '<span>Back</span></button><b>Clients &amp; projects</b></div>';
    h += '<div class="tt-acts"><button type="button" class="tt-btn" data-act="client-new">' + I.plus + 'Client</button><button type="button" class="tt-btn primary" data-act="project-new">' + I.plus + 'Project</button><span class="tt-sp"></span>' +
      '<label class="tt-tog"><input type="checkbox" data-f="showArch"' + (P.showArch ? ' checked' : '') + '><span>Show archived</span></label></div>';
    if (!st.clients.length && !st.projects.length) {
      h += '<div class="tt-empty"><b>No clients or projects yet</b><p>Projects give your time a color and a place in reports. Put them under a client to set an hourly rate once for all of them; a project or a task can override it.</p></div>';
    }
    var byC = {};
    st.projects.forEach(function (p) { var c = p.c && X.c[p.c] ? p.c : ''; (byC[c] || (byC[c] = [])).push(p); });
    var groups = st.clients.map(function (c) { return { c: c, ps: byC[c.id] || [] }; });
    if (byC['']) groups.push({ c: null, ps: byC[''] });
    h += '<div class="tt-tree">';
    groups.forEach(function (g) {
      var c = g.c;
      if (c && c.arch && !P.showArch) return;
      var ps = g.ps.filter(function (p) { return P.showArch || !p.arch; });
      h += '<div class="tt-cgroup' + (c && c.arch ? ' arch' : '') + '"><div class="tt-crow">' +
        (c ? '<button type="button" class="tt-cname" data-act="client-edit" data-id="' + c.id + '"><b>' + esc(c.n) + '</b><small>' + clientMeta(c) + '</small></button>'
          : '<span class="tt-cname"><b>No client</b></span>') +
        (c ? '<button type="button" class="tt-ib" data-act="project-new" data-c="' + c.id + '" aria-label="Add a project for ' + esc(c.n) + '" title="Add a project">' + I.plus + '</button>' : '') + '</div>';
      if (!ps.length) h += '<p class="tt-none-row">No projects' + (c ? ' — add one with ＋' : '') + '</p>';
      ps.forEach(function (p) {
        var tk = M.tasksOf(st, p.id).filter(function (k) { return !k.arch; }).length;
        h += '<button type="button" class="tt-prow' + (p.arch ? ' arch' : '') + '" data-act="project-edit" data-id="' + p.id + '" style="--tc:' + colorVar(p.col) + '">' + dot(p.col) +
          '<span class="tt-pn"><b>' + esc(p.n) + '</b><small>' + projectMeta(p, tk) + '</small></span><span class="tt-pm">' + (monthBy[p.id] ? dur(monthBy[p.id]) : '<span class="tt-none">–</span>') + '</span></button>';
      });
      h += '</div>';
    });
    h += '</div><p class="tt-help foot">The right column is this month’s time.</p>';
    // settings
    var L = api.local();
    h += '<div class="tt-sec"><span class="tt-micro">Settings</span></div><div class="tt-form">' +
      formRow('Week starts on', '<select data-cfg="wk"><option value="1"' + (wk() === 1 ? ' selected' : '') + '>Monday</option><option value="0"' + (wk() === 0 ? ' selected' : '') + '>Sunday</option></select>') +
      formRow('Show durations as', '<select data-cfg="fmt"><option value="hm"' + (fmt() === 'hm' ? ' selected' : '') + '>1:30 (hours:minutes)</option><option value="dec"' + (fmt() === 'dec' ? ' selected' : '') + '>1.50 (decimal hours)</option></select>') +
      formRow('Currency symbol', '<input type="text" data-cfg="cur" maxlength="4" value="' + esc(cfg().cur) + '" class="sm">') +
      formRow('Default hourly rate', '<input type="text" inputmode="decimal" data-cfg="rate" value="' + (cfg().rate || '') + '" placeholder="0" class="sm">', 'Used when no client, project or task sets one.') +
      formRow('New projects are', '<select data-cfg="bill"><option value="1"' + (cfg().bill ? ' selected' : '') + '>Billable</option><option value="0"' + (!cfg().bill ? ' selected' : '') + '>Non-billable</option></select>', 'Unless the client or the project says otherwise.') +
      formRow('Ask about idle time after', '<select data-local="idle">' + IDLE_OPTS.map(function (o) { return '<option value="' + o[0] + '"' + (L.idle === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>',
        'This device only, for timers started here. Counts activity in Cade.txt — turn it off if you track work done in other apps.') +
      '</div>';
    // data
    var size = M.sizeOf(st), arch = Object.keys(st.sum).sort();
    h += '<div class="tt-sec"><span class="tt-micro">Data</span></div><div class="tt-acts wrap"><button type="button" class="tt-btn" data-act="csv-all">Export all (CSV)</button>' +
      '<button type="button" class="tt-btn" data-act="csv-import">Import CSV…</button><input type="file" class="tt-file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden></div>' +
      '<div class="tt-meter" title="Synced data size"><span class="tt-micro">Synced data</span><span class="tt-mtrack"><i style="width:' + Math.min(100, size / M.SYNC_BUDGET * 100).toFixed(1) + '%"></i></span><b>' + Math.round(size / 1024) + ' KB</b><small>of ' + Math.round(M.SYNC_BUDGET / 1024) + ' KB</small></div>' +
      '<p class="tt-help">' + st.entries.length + ' entries sync across your devices. Past the limit the oldest months (never the last three) move into this device’s archive, and the synced data keeps monthly totals' +
      (arch.length ? ' — archived: ' + esc(arch.map(function (m) { return M.MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4); }).join(', ')) : '') + '. Import reads this export and similar files (Client, Project, Task, Description, Tags, Start date / time, End or Duration).</p>';
    return h;
  }
  function clientMeta(c) {
    var bits = [];
    if (c.rate != null) bits.push(money(c.rate) + '/h');
    if (c.bill === 0) bits.push('non-billable');
    if (c.arch) bits.push('archived');
    return esc(bits.join(' · ') || 'default rate');
  }
  function projectMeta(p, tk) {
    var st = S(), bits = [];
    bits.push(money(M.projectRate(st, p)) + '/h' + (p.rate != null ? '' : ' (inherited)'));
    if (!M.projBill(st, p)) bits.push('non-billable');
    if (tk) bits.push(plural(tk, 'task'));
    if (p.arch) bits.push('archived');
    return esc(bits.join(' · '));
  }
  function formRow(lbl, ctl, hint) {
    return '<label class="tt-frow"><span class="tt-flabel">' + lbl + (hint ? '<small>' + hint + '</small>' : '') + '</span>' + ctl + '</label>';
  }

  // ---- sheets ---------------------------------------------------------------------------------------
  function openSheet(sh) {
    P.sheet = sh;
    renderSheet();
    var f = P.layer.querySelector('[autofocus]') || P.layer.querySelector('.tt-sheet input:not([type=hidden]), .tt-sheet select, .tt-sheet button');
    // touch: focus the sheet itself (no on-screen keyboard), so Escape and focus stay in the panel
    if (!f || (coarse() && sh.kind !== 'pick')) f = P.layer.querySelector('.tt-sheet');
    try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeSheet() {
    if (!P || !P.sheet) return;
    P.sheet = null;
    P.layer.innerHTML = '';
    P.layer.classList.remove('on');
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function renderSheet() {
    var sh = P.sheet;
    if (!sh) { closeSheet(); return; }
    var body = '', title = '', foot = '';
    if (sh.kind === 'entry') { var r = entrySheet(sh); title = r[0]; body = r[1]; foot = r[2]; }
    else if (sh.kind === 'pick') { title = sh.title || 'Project'; body = pickBody(sh); }
    else if (sh.kind === 'since') { var s2 = sinceSheet(sh); title = s2[0]; body = s2[1]; foot = s2[2]; }
    else if (sh.kind === 'client') { var c2 = clientSheet(sh); title = c2[0]; body = c2[1]; foot = c2[2]; }
    else if (sh.kind === 'project') { var p2 = projectSheet(sh); title = p2[0]; body = p2[1]; foot = p2[2]; }
    else if (sh.kind === 'invoice') { var i2 = invoiceSheet(sh); title = i2[0]; body = i2[1]; foot = i2[2]; }
    else if (sh.kind === 'import') { var m2 = importSheet(sh); title = m2[0]; body = m2[1]; foot = m2[2]; }
    P.layer.innerHTML = '<div class="tt-scrim" data-act="sheet-x"></div><div class="tt-sheet tt-sh-' + sh.kind + '" tabindex="-1" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="tt-shead"><b>' + esc(title) + '</b><button type="button" class="tt-ib" data-act="sheet-x" aria-label="Close">' + I.x + '</button></div>' +
      '<div class="tt-sbody">' + body + '</div>' + (foot ? '<div class="tt-sfoot">' + foot + '</div>' : '') + '</div>';
    P.layer.classList.add('on');
  }

  // entry editor
  function newEntryForm() {
    var st = S(), k = P.day || today(), t = today(), now = nowS(), s, e;
    if (M.isArchivedMonth(st, M.dayStart(k))) k = t;
    var pcs = M.dayPieces(st, k, now).filter(function (pc) { return pc.en.e; });
    var lastEnd = 0;
    pcs.forEach(function (pc) { lastEnd = Math.max(lastEnd, pc.e); });
    if (k === t) {
      e = Math.floor(now / 300) * 300;
      s = lastEnd && lastEnd < e ? lastEnd : e - 3600;
      if (s < M.dayStart(k)) s = M.dayStart(k);
      if (e - s < 300) { s = e - 1800; }
    } else {
      s = lastEnd && lastEnd < M.dayStart(M.addDays(k, 1)) - 3600 ? lastEnd : M.atLocal(k, 9, 0, 0);
      e = s + 3600;
    }
    var d = prefs.draft;
    return { id: null, d: '', p: d.p && M.project(st, d.p) ? d.p : '', k: d.p && M.project(st, d.p) ? d.k : '', g: '', b: '', date: M.dayKey(s), st: hm(s), et: hm(e), dur: dur(e - s), run: false, err: '', last: 'et', s0: s, e0: e };
  }
  function entryForm(en) {
    return { id: en.id, d: en.d, p: en.p, k: en.k, g: en.g.join(', '), b: en.b == null ? '' : en.b ? '1' : '0', date: M.dayKey(en.s), st: hm(en.s), et: en.e ? hm(en.e) : '',
      dur: en.e ? M.fmtDur(en.e - en.s, fmt() === 'dec' ? 'dec' : 'hm') : '', run: !en.e, err: '', last: 'et', s0: en.s, e0: en.e, splitAt: en.e ? hm(en.s + Math.round((en.e - en.s) / 120) * 60) : hm(nowS()) };
  }
  function openEditor(id) {
    var en = id ? M.findEntry(S(), id) : null;
    if (id && !en) { toast('That entry is gone'); return; }
    if (en && M.isArchivedMonth(S(), en.s)) { toast('That month is archived — totals only'); return; }
    openSheet({ kind: 'entry', f: en ? entryForm(en) : newEntryForm() });
  }
  function formTimes(f) {
    var st2 = parseHM(f.st);
    if (!M.isKey(f.date) || !st2) return null;
    var s = M.atLocal(f.date, st2[0], st2[1], 0);
    if (f.s0 && hm(f.s0) === f.st && M.dayKey(f.s0) === f.date) s = f.s0;          // keep the seconds when untouched
    if (f.run) return { s: s, e: 0 };
    var e = null;
    if (f.last === 'dur') { var dsec = M.parseDuration(f.dur); if (dsec != null) e = s + dsec; }
    if (e == null) {
      var et = parseHM(f.et);
      if (!et) return null;
      e = M.atLocal(f.date, et[0], et[1], 0);
      if (f.e0 && hm(f.e0) === f.et && f.s0 === s) e = f.e0;
      if (e <= s) e = M.atLocal(M.addDays(f.date, 1), et[0], et[1], 0);
    }
    return { s: s, e: e };
  }
  function entrySheet(sh) {
    var f = sh.f, st = S(), en = f.id ? M.findEntry(st, f.id) : null;
    var title = f.run ? 'Running timer' : f.id ? 'Edit entry' : 'Add time';
    var ti = formTimes(f), b = '';
    b += '<label class="tt-field"><span class="tt-micro">Description</span><input type="text" data-f="d" maxlength="200" value="' + esc(f.d) + '" placeholder="What did you work on?" autocomplete="off"' + (f.id ? '' : ' autofocus') + '></label>';
    b += '<div class="tt-field"><span class="tt-micro">Project</span><button type="button" class="tt-pickfield" data-act="pick-form">' + pickLabel(f.p, f.k) + I.down + '</button></div>';
    var tags = M.allTags(st).slice(0, 8);
    b += '<label class="tt-field"><span class="tt-micro">Tags</span><input type="text" data-f="g" value="' + esc(f.g) + '" placeholder="design, meeting" autocomplete="off"></label>';
    if (tags.length) {
      var have = M.cleanTags(f.g).map(function (x) { return x.toLowerCase(); });
      b += '<div class="tt-tagsug">' + tags.map(function (t) { return '<button type="button" class="tt-tag' + (have.indexOf(t.toLowerCase()) !== -1 ? ' on' : '') + '" data-act="tag-toggle" data-v="' + esc(t) + '">#' + esc(t) + '</button>'; }).join('') + '</div>';
    }
    var pj = M.project(st, f.p), def = pj && M.projBill(st, pj) ? 'yes' : 'no';
    b += '<div class="tt-field"><span class="tt-micro">Billable</span><div class="tt-seg wide" role="group">' +
      [['', 'Default (' + def + ')'], ['1', 'Billable'], ['0', 'Non-billable']].map(function (o) {
        return '<button type="button" data-act="bill" data-v="' + o[0] + '" aria-pressed="' + (f.b === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div></div>';
    b += '<div class="tt-times' + (f.run ? ' run' : '') + '">' +
      '<label class="tt-field"><span class="tt-micro">Date</span><input type="date" data-f="date" value="' + esc(f.date) + '"' + (f.run ? '' : '') + '></label>' +
      '<label class="tt-field"><span class="tt-micro">Start</span><input type="time" data-f="st" value="' + esc(f.st) + '"></label>' +
      (f.run ? '<div class="tt-field"><span class="tt-micro">Running for</span><b class="tt-runfor" data-live="run">' + M.fmtDur(Math.max(0, nowS() - (ti ? ti.s : f.s0)), 'hms') + '</b></div>'
        : '<label class="tt-field"><span class="tt-micro">End</span><input type="time" data-f="et" value="' + esc(f.et) + '"></label>' +
          '<label class="tt-field"><span class="tt-micro">Duration</span><input type="text" data-f="dur" value="' + esc(f.dur) + '" placeholder="1h30" autocomplete="off" spellcheck="false"></label>') +
      '</div>';
    var info = '';
    if (ti && !f.run) {
      info = M.fmtDurWords(ti.e - ti.s) + ' · ' + span(ti.s, ti.e) + (M.dayKey(ti.e - 1) !== M.dayKey(ti.s) ? ' (next day — split across both days in daily views)' : '');
      if (f.last === 'dur' && M.parseDuration(f.dur) == null && f.dur.trim()) info = 'Couldn’t read that duration — try 1:30, 1h30, 90m or 1.5';
    }
    b += '<p class="tt-finfo" data-info>' + esc(info) + '</p>';
    if (ti) {
      var others = st.entries.filter(function (x) { return x.id !== f.id; });
      var probe = { id: '__probe', s: ti.s, e: ti.e || nowS() };
      var ov = M.overlaps(others.filter(function (x) { return M.endOf(x, nowS()) > probe.s && x.s < probe.e; }).concat([probe]), nowS())['__probe'];
      if (ov && ov.length) {
        var o = M.findEntry(st, ov[0]);
        b += '<p class="tt-note">' + I.warn + '<span>Overlaps ' + esc((o.d || label(o).project) + ' (' + span(o.s, o.e) + ')') + (ov.length > 1 ? ' and ' + (ov.length - 1) + ' more' : '') + '.</span></p>';
      }
    }
    if (f.err) b += '<p class="tt-err" role="alert">' + esc(f.err) + '</p>';
    if (en) {
      b += '<div class="tt-splitrow"><span class="tt-micro">Split at</span><input type="time" data-f="splitAt" value="' + esc(f.splitAt) + '"><button type="button" class="tt-btn" data-act="e-split">Split</button>' +
        (en.e ? '<button type="button" class="tt-btn" data-act="e-dup">Duplicate</button>' : '') + '</div>';
    }
    var foot = (en ? '<button type="button" class="tt-btn danger" data-act="e-del">' + (f.run ? 'Discard' : 'Delete') + '</button>' : '') + '<span class="tt-sp"></span>' +
      (f.run ? '<button type="button" class="tt-btn" data-act="e-stop">' + I.stop + 'Stop</button>' : '') +
      '<button type="button" class="tt-btn primary" data-act="e-save">' + (f.id ? 'Save' : 'Add') + '</button>';
    return [title, b, foot];
  }
  function pickLabel(pid, kid) {
    var p = M.project(S(), pid);
    return dot(p ? p.col : 'neutral') + '<span class="tt-pl">' + esc(projectName(pid, kid)) + '</span>';
  }
  function saveEntry() {
    var sh = P.sheet, f = sh.f, st = S(), ti = formTimes(f), now = nowS();
    if (!ti) { f.err = 'Check the date and times.'; renderSheet(); return; }
    var fields = { d: f.d, p: f.p, k: f.k, g: f.g, b: f.b === '' ? null : f.b };
    if (f.run) {
      if (ti.s > now) { f.err = 'A running timer can’t start in the future.'; renderSheet(); return; }
      fields.s = ti.s;
      M.updateEntry(st, f.id, fields, now);
      persist(); closeSheet(); toast('Saved', 'success', 1000);
      return;
    }
    var bad = M.checkRange(st, ti.s, ti.e);
    if (!bad && ti.e === ti.s) bad = 'range';
    if (bad) {
      f.err = bad === 'archived' ? M.MON[+M.dayKey(ti.s).slice(5, 7) - 1] + ' ' + M.dayKey(ti.s).slice(0, 4) + ' is archived (totals only) — entries can’t be added there.' :
        bad === 'long' ? 'That’s longer than an entry can be.' : 'The end has to come after the start.';
      renderSheet(); return;
    }
    fields.s = ti.s; fields.e = ti.e;
    var res = f.id ? M.updateEntry(st, f.id, fields, now) : M.addEntry(st, fields, now);
    if (!res) { f.err = 'Couldn’t save that entry.'; renderSheet(); return; }
    if (!f.id) { P.day = M.dayKey(ti.s); if (prefs.mode === 'day' && P.view !== 'track') {} }
    persist(); closeSheet();
    toast(f.id ? 'Saved' : 'Added ' + dur(ti.e - ti.s), 'success', 1200);
  }

  // project picker (used by the timer bar, the editor and the timesheet)
  function pickBody(sh) {
    var st = S(), q = (sh.q || '').toLowerCase(), X = M.ix(st), items = [], h = '';
    h += '<div class="tt-search in"><span class="tt-search-ic">' + I.search + '</span><input type="search" data-f="pickq" value="' + esc(sh.q || '') + '" placeholder="Find a project or task" autocomplete="off" aria-label="Find a project or task" autofocus></div>';
    var byC = {};
    st.projects.forEach(function (p) { if (p.arch) return; var c = p.c && X.c[p.c] ? p.c : ''; (byC[c] || (byC[c] = [])).push(p); });
    var groups = st.clients.filter(function (c) { return byC[c.id]; }).map(function (c) { return { name: c.n, ps: byC[c.id] }; });
    if (byC['']) groups.push({ name: st.clients.length ? 'No client' : '', ps: byC[''] });
    if (!sh.noNone && (!q || 'no project'.indexOf(q) !== -1)) items.push({ p: '', k: '', html: dot('neutral') + '<span class="tt-on">No project</span>', group: '' });
    groups.forEach(function (g) {
      g.ps.forEach(function (p) {
        var tasks = M.tasksOf(st, p.id).filter(function (k) { return !k.arch; });
        var pHit = !q || (p.n + ' ' + g.name).toLowerCase().indexOf(q) !== -1;
        var tHits = tasks.filter(function (k) { return pHit || k.n.toLowerCase().indexOf(q) !== -1; });
        if (pHit || tHits.length) items.push({ p: p.id, k: '', html: dot(p.col) + '<span class="tt-on">' + esc(p.n) + '</span>', group: g.name });
        tHits.forEach(function (k) { items.push({ p: p.id, k: k.id, html: '<span class="tt-sub">' + esc(k.n) + '</span>', group: g.name, sub: true }); });
      });
    });
    sh.items = items;
    var cur = sh.p + '|' + sh.k, lastG = null;
    h += '<div class="tt-plist" role="listbox">';
    items.forEach(function (it, i) {
      if (it.group !== lastG && it.group) h += '<div class="tt-pgroup tt-micro">' + esc(it.group) + '</div>';
      lastG = it.group;
      h += '<button type="button" role="option" class="tt-popt' + (it.sub ? ' sub' : '') + (it.p + '|' + it.k === cur ? ' on' : '') + (i === (sh.hi || 0) && q ? ' hi' : '') + '" data-act="pick" data-i="' + i + '" aria-selected="' + (it.p + '|' + it.k === cur) + '">' + it.html + '</button>';
    });
    if (!items.length) h += '<p class="tt-none-row">No project matches “' + esc(sh.q) + '”.</p>';
    h += '</div><button type="button" class="tt-btn wide" data-act="pick-newproject">' + I.plus + (q ? 'Create project “' + esc(sh.q) + '”' : 'New project') + '</button>';
    return h;
  }
  function openPicker(target, p, k, opts) {
    opts = opts || {};
    var parent = P.sheet && P.sheet.kind !== 'pick' ? P.sheet : null;
    openSheet({ kind: 'pick', target: target, p: p || '', k: k || '', q: '', parent: parent, title: opts.title, noNone: opts.noNone });
  }
  function picked(it) {
    var sh = P.sheet, st = S(), now = nowS();
    if (sh.target === 'bar') {
      var r = run();
      if (r) { M.updateEntry(st, r.id, { p: it.p, k: it.k }, now); persist(); }
      else { prefs.draft.p = it.p; prefs.draft.k = it.k; savePrefs(); P.barSig = ''; renderBar(); }
      closeSheet();
    } else if (sh.target === 'form' && sh.parent) {
      sh.parent.f.p = it.p; sh.parent.f.k = it.k;
      P.sheet = sh.parent; renderSheet();
    } else if (sh.target === 'sheet-row') {
      var key = it.p + '|' + it.k, arr = P.extraRows[P.sheetWk] || (P.extraRows[P.sheetWk] = []);
      if (arr.indexOf(key) === -1) arr.push(key);
      closeSheet(); P.sig = ''; renderMain();
      var cell = P.main.querySelector('.tt-cell[data-r="' + key + '"][data-d="' + (M.diffDays(today(), P.sheetWk) >= 0 && M.diffDays(today(), P.sheetWk) < 7 ? today() : P.sheetWk) + '"]');
      if (cell) { try { cell.focus(); } catch (e) {} }
    } else if (sh.target === 'project-of-new') {
      closeSheet();
    }
  }

  // start time adjust
  function sinceSheet(sh) {
    var r = run();
    if (!r) return ['Started', '<p class="tt-help">The timer isn’t running.</p>', ''];
    var now = nowS(), b = '<p class="tt-help">Forgot to start on time? Move the start back — the time already counted moves with it.</p><div class="tt-chips quick">';
    [5, 10, 15, 30, 45, 60].forEach(function (m) { b += '<button type="button" class="tt-chip plain" data-act="since-ago" data-v="' + m + '">' + (m < 60 ? m + ' min ago' : '1 hour ago') + '</button>'; });
    b += '</div><div class="tt-times"><label class="tt-field"><span class="tt-micro">Date</span><input type="date" data-f="sdate" value="' + M.dayKey(r.s) + '"></label>' +
      '<label class="tt-field"><span class="tt-micro">Started at</span><input type="time" data-f="stime" value="' + hm(r.s) + '"></label></div>';
    var prev = null;
    S().entries.forEach(function (en) { if (en.e && en.e <= now && en.id !== r.id && (!prev || en.e > prev.e)) prev = en; });
    if (prev) b += '<button type="button" class="tt-btn wide" data-act="since-prev">Start when the last entry ended (' + clock(prev.e) + ')</button>';
    return ['When did it start?', b, '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="since-save">Save</button>'];
  }
  function setRunStart(s) {
    var r = run(), now = nowS();
    if (!r) return;
    if (s > now) { toast('That’s in the future', 'error'); return; }
    M.updateEntry(S(), r.id, { s: s }, now);
    persist(); closeSheet();
    toast('Started ' + clock(s) + ' — ' + M.fmtDurWords(now - s) + ' so far', 'success', 1600);
  }

  // clients & projects
  function billSelect(name, val, def) {
    return '<select data-f="' + name + '"><option value=""' + (val == null ? ' selected' : '') + '>Default (' + def + ')</option><option value="1"' + (val === 1 ? ' selected' : '') + '>Billable</option><option value="0"' + (val === 0 ? ' selected' : '') + '>Non-billable</option></select>';
  }
  function clientSheet(sh) {
    var st = S(), c = sh.id ? M.client(st, sh.id) : null, f = sh.f;
    var b = '<label class="tt-field"><span class="tt-micro">Name</span><input type="text" data-f="n" maxlength="60" value="' + esc(f.n) + '" placeholder="Client name" autofocus></label>' +
      '<div class="tt-row2"><label class="tt-field"><span class="tt-micro">Hourly rate (' + esc(cfg().cur) + ')</span><input type="text" inputmode="decimal" data-f="rate" value="' + esc(f.rate) + '" placeholder="' + (cfg().rate || 0) + ' (default)"></label>' +
      '<label class="tt-field"><span class="tt-micro">Billable</span>' + billSelect('bill', f.bill, cfg().bill ? 'yes' : 'no') + '</label></div>' +
      '<p class="tt-help">Projects of this client use its rate and billable setting unless they set their own.</p>';
    if (f.err) b += '<p class="tt-err" role="alert">' + esc(f.err) + '</p>';
    var foot = '';
    if (c) {
      var np = st.projects.filter(function (p) { return p.c === c.id; }).length, ne = M.entryCount(st, 'c', c.id);
      foot += np || ne ? '<button type="button" class="tt-btn" data-act="client-arch">' + (c.arch ? 'Unarchive' : 'Archive') + '</button>' : '<button type="button" class="tt-btn danger" data-act="client-del">Delete</button>';
    }
    foot += '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="client-save">' + (c ? 'Save' : 'Add client') + '</button>';
    return [c ? 'Client' : 'New client', b, foot];
  }
  function projectSheet(sh) {
    var st = S(), p = sh.id ? M.project(st, sh.id) : null, f = sh.f;
    var cl = M.client(st, f.c), defBill = cl && cl.bill != null ? (cl.bill ? 'yes' : 'no') : cfg().bill ? 'yes' : 'no';
    var defRate = cl && cl.rate != null ? cl.rate : cfg().rate || 0;
    var b = '<label class="tt-field"><span class="tt-micro">Name</span><input type="text" data-f="n" maxlength="60" value="' + esc(f.n) + '" placeholder="Project name"' + (p ? '' : ' autofocus') + '></label>' +
      '<label class="tt-field"><span class="tt-micro">Client</span><select data-f="c"><option value="">No client</option>' + st.clients.filter(function (c) { return !c.arch || c.id === f.c; }).map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === f.c ? ' selected' : '') + '>' + esc(c.n) + '</option>';
      }).join('') + '</select></label>' +
      '<div class="tt-field"><span class="tt-micro">Color</span><div class="tt-swatches" role="radiogroup" aria-label="Color">' + M.COLORS.map(function (c) {
        return '<button type="button" class="tt-sw' + (f.col === c ? ' on' : '') + '" data-act="color" data-v="' + c + '" role="radio" aria-checked="' + (f.col === c) + '" aria-label="' + COLOR_NAMES[c] + '" title="' + COLOR_NAMES[c] + '" style="--tc:' + colorVar(c) + '"></button>';
      }).join('') + '</div></div>' +
      '<div class="tt-row2"><label class="tt-field"><span class="tt-micro">Hourly rate (' + esc(cfg().cur) + ')</span><input type="text" inputmode="decimal" data-f="rate" value="' + esc(f.rate) + '" placeholder="' + defRate + ' (' + (cl && cl.rate != null ? 'client' : 'default') + ')"></label>' +
      '<label class="tt-field"><span class="tt-micro">Billable</span>' + billSelect('bill', f.bill, defBill) + '</label></div>';
    if (p) {
      var tasks = M.tasksOf(st, p.id);
      b += '<div class="tt-sec in"><span class="tt-micro">Tasks</span><small>optional — a task may set its own rate</small></div><div class="tt-tasks">';
      tasks.forEach(function (k) {
        b += '<div class="tt-trow' + (k.arch ? ' arch' : '') + '"><input type="text" data-task="n" data-id="' + k.id + '" value="' + esc(k.n) + '" maxlength="60" aria-label="Task name">' +
          '<input type="text" inputmode="decimal" data-task="rate" data-id="' + k.id + '" value="' + (k.rate == null ? '' : k.rate) + '" placeholder="rate" aria-label="Task rate" class="sm">' +
          '<button type="button" class="tt-ib" data-act="task-' + (M.entryCount(st, 'k', k.id) ? (k.arch ? 'unarch' : 'arch') : 'del') + '" data-id="' + k.id + '" title="' + (M.entryCount(st, 'k', k.id) ? (k.arch ? 'Unarchive' : 'Archive') : 'Delete') + '" aria-label="' + (M.entryCount(st, 'k', k.id) ? (k.arch ? 'Unarchive task' : 'Archive task') : 'Delete task') + '">' + (k.arch ? '↺' : I.x) + '</button></div>';
      });
      b += '<div class="tt-trow add"><input type="text" data-f="newTask" maxlength="60" placeholder="New task" aria-label="New task name"><button type="button" class="tt-btn" data-act="task-add">Add</button></div></div>';
    }
    if (f.err) b += '<p class="tt-err" role="alert">' + esc(f.err) + '</p>';
    var foot = '';
    if (p) foot += M.entryCount(st, 'p', p.id) ? '<button type="button" class="tt-btn" data-act="project-arch">' + (p.arch ? 'Unarchive' : 'Archive') + '</button>' : '<button type="button" class="tt-btn danger" data-act="project-del">Delete</button>';
    foot += '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="project-save">' + (p ? 'Save' : 'Add project') + '</button>';
    return [p ? 'Project' : 'New project', b, foot];
  }

  // invoice summary
  function invoiceSheet() {
    var st = S(), rep = P.rep, inv = M.invoice(st, rep), b = '';
    b += '<p class="tt-help">' + esc(M.fmtRange(rep.from, rep.to)) + ' · ' + esc(M.roundLabel(rep.round)) + ' · billable time × rate. Change the range, filters and rounding in Reports.</p>';
    var any = false;
    inv.forEach(function (c) {
      if (!c.lines.length) return;
      any = true;
      b += '<div class="tt-inv"><div class="tt-invh"><b>' + esc(c.name) + '</b><span>' + money(c.amount) + '</span></div><table class="tt-invt"><thead><tr><th>Item</th><th>Hours</th><th>Rate</th><th>Amount</th></tr></thead><tbody>' +
        c.lines.map(function (l) { return '<tr><td>' + esc(l.label) + '</td><td>' + M.fmtDur(l.secs, 'dec') + '</td><td>' + money(l.rate) + '</td><td>' + money(l.amount) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td>Total</td><td>' + M.fmtDur(c.secs, 'dec') + '</td><td></td><td>' + money(c.amount) + '</td></tr></tfoot></table>' +
        (c.nonBill ? '<p class="tt-help">Plus ' + dur(c.nonBill) + ' non-billable.</p>' : '') + '</div>';
    });
    if (!any) b += '<div class="tt-empty"><b>No billable time here</b><p>Mark clients or projects billable and give them a rate under Clients &amp; projects.</p></div>';
    var foot = any ? '<button type="button" class="tt-btn" data-act="inv-copy">Copy</button><span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="inv-md">Insert into note</button>' : '';
    return ['Invoice summary', b, foot];
  }
  function importSheet(sh) {
    var r = sh.res, b = '';
    if (r.err) {
      b = '<p class="tt-err">' + (r.err === 'format' ? 'This file doesn’t look like a time log — it needs a date or start column, and an end or duration.' : 'The file is empty.') + '</p>';
      return ['Import', b, '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="sheet-x">OK</button>'];
    }
    b += '<div class="tt-tiles two"><div class="tt-tile"><span class="tt-micro">Added</span><b class="tt-tv">' + r.added + '</b><span class="tt-tsub">entries</span></div>' +
      '<div class="tt-tile"><span class="tt-micro">Skipped</span><b class="tt-tv">' + r.skipped + '</b><span class="tt-tsub">already here</span></div></div>';
    var made = [];
    if (r.created.clients) made.push(plural(r.created.clients, 'client'));
    if (r.created.projects) made.push(plural(r.created.projects, 'project'));
    if (r.created.tasks) made.push(plural(r.created.tasks, 'task'));
    if (made.length) b += '<p class="tt-help">Created ' + made.join(', ') + '.</p>';
    if (r.bad.length) b += '<p class="tt-note">' + I.warn + '<span>Couldn’t read line' + (r.bad.length > 1 ? 's ' : ' ') + r.bad.slice(0, 12).join(', ') + (r.bad.length > 12 ? '…' : '') + '.</span></p>';
    return ['Import', b, (r.added ? '<button type="button" class="tt-btn" data-act="import-undo">Undo import</button>' : '') + '<span class="tt-sp"></span><button type="button" class="tt-btn primary" data-act="sheet-x">Done</button>'];
  }
  function doImport(text) {
    var st = S(), before = {}, now = nowS();
    st.entries.forEach(function (e) { before[e.id] = 1; });
    var cBefore = st.clients.map(function (c) { return c.id; }), pBefore = st.projects.map(function (p) { return p.id; }), kBefore = st.tasks.map(function (k) { return k.id; });
    var res = M.importCSV(st, text, now);
    if (res.added) persist();
    res.undo = {
      entries: st.entries.filter(function (e) { return !before[e.id]; }).map(function (e) { return e.id; }),
      clients: st.clients.filter(function (c) { return cBefore.indexOf(c.id) === -1; }).map(function (c) { return c.id; }),
      projects: st.projects.filter(function (p) { return pBefore.indexOf(p.id) === -1; }).map(function (p) { return p.id; }),
      tasks: st.tasks.filter(function (k) { return kBefore.indexOf(k.id) === -1; }).map(function (k) { return k.id; }),
    };
    openSheet({ kind: 'import', res: res });
  }

  // ---- undo bar -------------------------------------------------------------------------------------
  function offerUndo(msg, snap, drop) {
    clearTimeout(P.undoT);
    P.undo = { snap: snap, drop: drop || [] };
    P.undoEl.hidden = false;
    P.undoEl.innerHTML = '<span>' + esc(msg) + '</span><button type="button" data-act="undo">Undo</button>';
    P.undoT = setTimeout(function () { if (P) { P.undo = null; P.undoEl.hidden = true; } }, 7000);
  }

  // ---- actions --------------------------------------------------------------------------------------
  function toggleTimer() {
    var st = S(), r = run(), now = nowS();
    flushDesc();
    if (r) {
      M.stopTimer(st, now);
      persist();
      haptic(12);
      toast('Stopped · ' + dur(now - r.s) + ' on ' + (r.d || label(r).project), 'success', 1600);
    } else {
      var d = prefs.draft, desc = P.bar.querySelector('.tt-desc');
      if (desc) d.d = desc.value;
      M.startTimer(st, { d: d.d, p: d.p && M.project(st, d.p) ? d.p : '', k: d.k }, now, api.dev());
      d.d = ''; d.p = ''; d.k = ''; savePrefs();
      persist();
      haptic(12);
    }
    P.barSig = '';
    render();
  }
  function restartEntry(id) {
    var st = S(), was = run(), en = M.findEntry(st, id), now = nowS();
    if (!en) return;
    flushDesc();
    M.restart(st, id, now, api.dev());
    persist();
    haptic(10);
    toast(was ? 'Switched to ' + (en.d || label(en).project) + ' · stopped ' + (was.d || label(was).project) + ' at ' + clock(now) : 'Started ' + (en.d || label(en).project), 'success', 1800);
  }
  function flushDesc() {
    if (!P || !P.descT) return;
    clearTimeout(P.descT); P.descT = 0;
    var desc = P.bar && P.bar.querySelector('.tt-desc'), r = run();
    if (desc && r && desc.value !== r.d) { M.updateEntry(S(), r.id, { d: desc.value }, nowS()); persist(); }
  }
  function setView(v) {
    if (v === P.view) return;
    flushDesc();
    if (v !== 'manage') { prefs.view = v; savePrefs(); }
    else P.back = P.view;
    P.view = v;
    P.sel = null;
    hideTip();
    P.main.scrollTop = 0;
    render();
  }
  function deleteEntries(ids) {
    var st = S(), snap = M.snapshot(st, ids), now = nowS();
    ids.forEach(function (id) { M.removeEntry(st, id, now); });
    persist();
    offerUndo(snap.length === 1 ? 'Deleted “' + (snap[0].d || label(snap[0]).project) + '”' : 'Deleted ' + snap.length + ' entries', snap);
  }

  // A rebuilt view or sheet can drop the focus to <body>; keep it in the panel so
  // Escape and the shortcuts keep working.
  function onClick(e) {
    handleClick(e);
    var a = P && D().activeElement;
    if (P && (!a || a === D().body)) {
      var to = P.sheet ? P.layer.querySelector('.tt-sheet') : P.root;
      try { if (to) to.focus({ preventScroll: true }); } catch (x) {}
    }
  }
  function handleClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    // a tap on empty space in the list ends selection mode
    if (!t && P && P.sel && P.main.contains(e.target) && !e.target.closest('.tt-row')) { P.sel = null; render(); return; }
    if (!t || !P || (t.disabled)) return;
    var act = t.getAttribute('data-act'), id = t.getAttribute('data-id'), v = t.getAttribute('data-v'), st = S(), now = nowS(), sh = P.sheet;
    switch (act) {
      // header
      case 'search':
        if (P.view !== 'track') setView('track');
        if (P.search == null) { P.search = ''; render(); focusSearch(); } else { P.search = null; render(); }
        break;
      case 'search-x': P.search = null; render(); break;
      case 'new': openEditor(null); break;
      case 'manage': setView(P.view === 'manage' ? P.back || 'track' : 'manage'); break;
      case 'manage-x': setView(P.back && P.back !== 'manage' ? P.back : 'track'); break;
      case 'view': setView(v); break;
      // bar
      case 'toggle': toggleTimer(); break;
      case 'pick-bar': { var r0 = run(); openPicker('bar', r0 ? r0.p : prefs.draft.p, r0 ? r0.k : prefs.draft.k); break; }
      case 'since': openSheet({ kind: 'since' }); break;
      case 'since-ago': setRunStart(now - (+v) * 60); break;
      case 'since-prev': {
        var prev = null;
        st.entries.forEach(function (en) { if (en.e && en.e <= now && en.id !== (run() || {}).id && (!prev || en.e > prev.e)) prev = en; });
        if (prev) setRunStart(prev.e);
        break;
      }
      case 'since-save': {
        var dIn = P.layer.querySelector('[data-f="sdate"]'), tIn = P.layer.querySelector('[data-f="stime"]'), hmv = parseHM(tIn && tIn.value);
        if (!dIn || !M.isKey(dIn.value) || !hmv) { toast('Check the date and time', 'error'); break; }
        var rr = run(), s = M.atLocal(dIn.value, hmv[0], hmv[1], 0);
        if (rr && hm(rr.s) === tIn.value && M.dayKey(rr.s) === dIn.value) { closeSheet(); break; }
        setRunStart(s);
        break;
      }
      // track
      case 'wk-prev': case 'wk-next': P.day = M.addDays(P.day, act === 'wk-prev' ? -7 : 7); P.dayWasToday = false; render(); break;
      case 'day': P.day = t.getAttribute('data-k'); P.dayWasToday = P.day === today(); if (prefs.mode === 'week') { prefs.mode = 'day'; savePrefs(); } render(); break;
      case 'goto-today': P.day = today(); P.dayWasToday = true; render(); break;
      case 'mode': prefs.mode = v; savePrefs(); render(); break;
      case 'select': P.sel = P.sel ? null : {}; render(); break;
      case 'row':
        if (P.sel) { if (P.sel[id]) delete P.sel[id]; else P.sel[id] = 1; haptic(5); render(); }
        else openEditor(id);
        break;
      case 'restart': restartEntry(id); break;
      case 'sel-merge': {
        var ids = Object.keys(P.sel), snap = M.snapshot(st, ids), m = M.mergeEntries(st, ids, now);
        if (!m) { toast('Those entries can’t be merged', 'error'); break; }
        persist(); P.sel = null;
        offerUndo('Merged ' + snap.length + ' entries into ' + dur(m.e - m.s), snap);
        render();
        break;
      }
      case 'sel-del': { var ids2 = Object.keys(P.sel); P.sel = null; deleteEntries(ids2); render(); break; }
      case 'undo':
        if (P.undo) { P.undo.drop.forEach(function (x) { M.removeEntry(st, x, now); }); M.restoreEntries(st, P.undo.snap, now); persist(); P.undo = null; P.undoEl.hidden = true; clearTimeout(P.undoT); toast('Restored', 'success', 1000); }
        break;
      // timesheet
      case 'sw-prev': P.sheetWk = M.addDays(P.sheetWk, -7); render(); break;
      case 'sw-next': P.sheetWk = M.addDays(P.sheetWk, 7); render(); break;
      case 'sw-today': P.sheetWk = weekOf(today()); render(); break;
      case 'sheet-add': openPicker('sheet-row', '', '', { title: 'Add a row' }); break;
      case 'sheet-md': insertBlock(M.mdSheet(st, M.weekGrid(st, P.sheetWk, now))); break;
      case 'sheet-copy': copyText(M.mdSheet(st, M.weekGrid(st, P.sheetWk, now)), 'Timesheet copied'); break;
      // reports
      case 'rep-clear': prefs.rep.cl = ''; prefs.rep.pr = ''; prefs.rep.tg = ''; prefs.rep.bill = 'all'; savePrefs(); render(); break;
      case 'rep-csv': {
        var o = repOpts(), filt = M.makeFilter(st, o), r0s = M.dayStart(o.from), r1s = M.dayStart(M.addDays(o.to, 1));
        var list = st.entries.concat(o.extra || []).filter(function (en) { return en.e && en.e > r0s && en.s < r1s && filt(en); });
        if (!list.length) { toast('Nothing to export in this range', 'info'); break; }
        download('time-' + o.from + '_to_' + o.to + '.csv', M.toCSV(st, list, o.round));
        break;
      }
      case 'rep-md': if (P.rep) insertBlock(M.mdReport(st, P.rep)); break;
      case 'rep-invoice': if (P.rep) openSheet({ kind: 'invoice' }); break;
      case 'inv-md': if (P.rep && insertBlock(M.mdInvoice(st, P.rep, M.invoice(st, P.rep)))) closeSheet(); break;
      case 'inv-copy': if (P.rep) copyText(M.mdInvoice(st, P.rep, M.invoice(st, P.rep)), 'Invoice summary copied'); break;
      // sheets
      case 'sheet-x':
        if (sh && sh.kind === 'pick' && sh.parent) { P.sheet = sh.parent; renderSheet(); }
        else closeSheet();
        break;
      case 'pick': { var it = sh && sh.items && sh.items[+t.getAttribute('data-i')]; if (it) picked(it); break; }
      case 'pick-form': openPicker('form', sh.f.p, sh.f.k); break;
      case 'pick-newproject': {
        var name = sh.q || '';
        openSheet({ kind: 'project', id: null, f: { n: name, c: '', col: M.nextColor(st), rate: '', bill: null, err: '' }, after: { target: sh.target, parent: sh.parent } });
        break;
      }
      case 'bill': if (sh && sh.f) { sh.f.b = v; renderSheet(); } break;
      case 'tag-toggle': if (sh && sh.f) {
        var tags = M.cleanTags(sh.f.g), low = tags.map(function (x) { return x.toLowerCase(); }), at = low.indexOf(v.toLowerCase());
        if (at === -1) tags.push(v); else tags.splice(at, 1);
        sh.f.g = tags.join(', '); renderSheet();
      } break;
      case 'e-save': saveEntry(); break;
      case 'e-stop': {
        var rs = run();
        if (rs && rs.id === sh.f.id) { sh.f.run = false; var ti = formTimes(sh.f); M.updateEntry(st, rs.id, { d: sh.f.d, p: sh.f.p, k: sh.f.k, g: sh.f.g, b: sh.f.b === '' ? null : sh.f.b, s: ti ? ti.s : rs.s }, now); M.stopTimer(st, now); persist(); closeSheet(); toast('Stopped', 'success', 1000); }
        break;
      }
      case 'e-del': { var did = sh.f.id; closeSheet(); deleteEntries([did]); break; }
      case 'e-dup': { var dup = M.duplicateEntry(st, sh.f.id, now); if (dup) { persist(); closeSheet(); toast('Duplicated — placed right after', 'success', 1500); } else toast('Couldn’t duplicate that', 'error'); break; }
      case 'e-split': {
        var en0 = M.findEntry(st, sh.f.id), sp = parseHM(sh.f.splitAt);
        if (!en0 || !sp) break;
        var cand = M.atLocal(M.dayKey(en0.s), sp[0], sp[1], 0);
        if (cand <= en0.s) cand = M.atLocal(M.addDays(M.dayKey(en0.s), 1), sp[0], sp[1], 0);
        var snapS = M.snapshot(st, [en0.id]), parts = M.splitEntry(st, en0.id, cand, now);
        if (!parts) { sh.f.err = 'Pick a time between the start and the end.'; renderSheet(); break; }
        persist(); closeSheet();
        offerUndo('Split at ' + clock(cand), snapS, [parts[1].id]);
        break;
      }
      // manage
      case 'client-new': openSheet({ kind: 'client', id: null, f: { n: '', rate: '', bill: null, err: '' } }); break;
      case 'client-edit': { var c = M.client(st, id); if (c) openSheet({ kind: 'client', id: id, f: { n: c.n, rate: c.rate == null ? '' : String(c.rate), bill: c.bill, err: '' } }); break; }
      case 'client-save': {
        var cf = sh.f;
        if (!M.cleanText(cf.n, 60)) { cf.err = 'Give the client a name.'; renderSheet(); break; }
        if (sh.id) M.updateClient(st, sh.id, { n: cf.n, rate: cf.rate, bill: cf.bill }, now); else M.addClient(st, { n: cf.n, rate: cf.rate, bill: cf.bill }, now);
        persist(); closeSheet();
        break;
      }
      case 'client-arch': { var ca = M.client(st, sh.id); if (ca) { M.updateClient(st, ca.id, { arch: !ca.arch }, now); persist(); closeSheet(); } break; }
      case 'client-del': M.removeClient(st, sh.id, now); persist(); closeSheet(); break;
      case 'project-new': openSheet({ kind: 'project', id: null, f: { n: '', c: t.getAttribute('data-c') || '', col: M.nextColor(st), rate: '', bill: null, err: '' } }); break;
      case 'project-edit': { var pp = M.project(st, id); if (pp) openSheet({ kind: 'project', id: id, f: { n: pp.n, c: pp.c, col: pp.col, rate: pp.rate == null ? '' : String(pp.rate), bill: pp.bill, err: '' } }); break; }
      case 'color': if (sh && sh.f) { sh.f.col = v; renderSheet(); } break;
      case 'project-save': {
        var pf = sh.f;
        if (!M.cleanText(pf.n, 60)) { pf.err = 'Give the project a name.'; renderSheet(); break; }
        var pr;
        if (sh.id) pr = M.updateProject(st, sh.id, { n: pf.n, c: pf.c, col: pf.col, rate: pf.rate, bill: pf.bill }, now);
        else pr = M.addProject(st, { n: pf.n, c: pf.c, col: pf.col, rate: pf.rate, bill: pf.bill }, now);
        persist();
        if (!sh.id && sh.after && pr) {
          // created from a picker: use it right away
          P.sheet = { kind: 'pick', target: sh.after.target, parent: sh.after.parent, p: '', k: '', q: '' };
          picked({ p: pr.id, k: '' });
          if (P.sheet && P.sheet.kind === 'pick') closeSheet();
        } else if (!sh.id && pr) { openSheet({ kind: 'project', id: pr.id, f: { n: pr.n, c: pr.c, col: pr.col, rate: pr.rate == null ? '' : String(pr.rate), bill: pr.bill, err: '' } }); toast('Project added — add tasks if you like', 'success', 1600); }
        else closeSheet();
        break;
      }
      case 'project-arch': { var pa = M.project(st, sh.id); if (pa) { M.updateProject(st, pa.id, { arch: !pa.arch }, now); persist(); closeSheet(); } break; }
      case 'project-del': M.removeProject(st, sh.id, now); persist(); closeSheet(); break;
      case 'task-add': {
        var inp = P.layer.querySelector('[data-f="newTask"]');
        if (inp && M.cleanText(inp.value, 60)) { M.addTask(st, { p: sh.id, n: inp.value }, now); persist(); renderSheet(); var ni = P.layer.querySelector('[data-f="newTask"]'); if (ni) ni.focus(); }
        break;
      }
      case 'task-del': M.removeTask(st, id, now); persist(); renderSheet(); break;
      case 'task-arch': M.updateTask(st, id, { arch: true }, now); persist(); renderSheet(); break;
      case 'task-unarch': M.updateTask(st, id, { arch: false }, now); persist(); renderSheet(); break;
      case 'csv-all': {
        if (!st.entries.some(function (en) { return en.e; })) { toast('Nothing to export yet'); break; }
        download('time-tracker-' + today() + '.csv', M.toCSV(st, st.entries));
        break;
      }
      case 'csv-import': { var fi = P.main.querySelector('.tt-file'); if (fi) { fi.value = ''; fi.click(); } break; }
      case 'import-undo': {
        var u = sh.res.undo;
        u.entries.forEach(function (x) { M.removeEntry(st, x, now); });
        u.tasks.forEach(function (x) { M.removeTask(st, x, now); });
        u.projects.forEach(function (x) { M.removeProject(st, x, now); });
        u.clients.forEach(function (x) { M.removeClient(st, x, now); });
        persist(); closeSheet(); toast('Import undone', 'success', 1200);
        break;
      }
    }
  }
  function focusSearch() {
    var s = P.main.querySelector('[data-f="search"]');
    if (s) { try { s.focus(); } catch (e) {} }
  }
  function onInput(e) {
    var t = e.target, f = t.getAttribute('data-f'), sh = P && P.sheet;
    if (!P) return;
    if (t.classList.contains('tt-desc')) {
      var r = run();
      if (r) { clearTimeout(P.descT); P.descT = setTimeout(flushDesc, 800); }
      else { prefs.draft.d = t.value; savePrefs(); }
      return;
    }
    if (f === 'search') { P.search = t.value; P.sig = ''; renderMain(); return; }
    if (f === 'pickq' && sh) { sh.q = t.value; sh.hi = 0; var list = P.layer.querySelector('.tt-sbody'); renderSheet(); var q = P.layer.querySelector('[data-f="pickq"]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } void list; return; }
    if (sh && sh.f && f && Object.prototype.hasOwnProperty.call(sh.f, f)) {
      sh.f[f] = t.value;
      if (sh.kind === 'entry') {
        if (f === 'dur') sh.f.last = 'dur';
        if (f === 'et') sh.f.last = 'et';
        updateEntryInfo();
      }
    }
  }
  // Live feedback in the editor without rebuilding it (so typing isn't interrupted).
  function updateEntryInfo() {
    var sh = P.sheet, f = sh.f, ti = formTimes(f), info = P.layer.querySelector('[data-info]');
    if (!info) return;
    var txt = '';
    if (f.last === 'dur' && f.dur.trim() && M.parseDuration(f.dur) == null) txt = 'Couldn’t read that duration — try 1:30, 1h30, 90m or 1.5';
    else if (ti && !f.run) {
      txt = M.fmtDurWords(ti.e - ti.s) + ' · ' + span(ti.s, ti.e) + (M.dayKey(ti.e - 1) !== M.dayKey(ti.s) ? ' (next day — split across both days in daily views)' : '');
      if (f.last === 'dur') { var et = P.layer.querySelector('[data-f="et"]'); if (et) { et.value = hm(ti.e); f.et = hm(ti.e); } }
      else { var du = P.layer.querySelector('[data-f="dur"]'); if (du && D().activeElement !== du) { du.value = dur(ti.e - ti.s); f.dur = du.value; } }
    }
    info.textContent = txt;
  }
  function onChange(e) {
    var t = e.target, st = S(), now = nowS();
    if (!P) return;
    if (t.classList.contains('tt-cell')) { commitCell(t); return; }
    var rf = t.getAttribute('data-rf');
    if (rf) {
      var R = prefs.rep;
      if (rf === 'round') {
        if (t.value === 'none') R.rmode = 'none';
        else { var parts = t.value.split(':'); R.rmode = parts[0]; R.rstep = +parts[1]; }
      } else if (rf === 'preset') {
        if (t.value === 'custom' && R.preset !== 'custom') { var rg = repRange(); R.from = rg[0]; R.to = rg[1]; }
        R.preset = t.value;
      } else R[rf] = t.value;
      savePrefs(); P.sig = ''; renderMain();
      return;
    }
    var c = t.getAttribute('data-cfg');
    if (c) {
      var patch = {};
      patch[c] = c === 'wk' || c === 'bill' ? +t.value : t.value;
      M.setCfg(st, patch, now);
      persist();
      if (c === 'wk') P.sheetWk = weekOf(P.sheetWk);
      P.barSig = ''; P.sig = ''; render();
      return;
    }
    if (t.getAttribute('data-local') === 'idle') { api.local().idle = +t.value; api.saveLocal(); return; }
    if (t.getAttribute('data-f') === 'showArch') { P.showArch = t.checked; render(); return; }
    if (t.classList.contains('tt-file')) {
      var file = t.files && t.files[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) { toast('That file is too big (8 MB max)', 'error'); return; }
      var rd = new FileReader();
      rd.onload = function () { if (P) doImport(String(rd.result || '')); };
      rd.onerror = function () { toast('Couldn’t read the file', 'error'); };
      rd.readAsText(file);
      return;
    }
    var tk = t.getAttribute('data-task');
    if (tk && P.sheet) {
      var patch2 = {};
      patch2[tk] = t.value;
      if (tk === 'n' && !M.cleanText(t.value, 60)) { renderSheet(); return; }
      M.updateTask(st, t.getAttribute('data-id'), patch2, now);
      persist();
      return;
    }
    var sh = P.sheet, f = t.getAttribute('data-f');
    if (sh && sh.f && f && (f === 'c' || f === 'bill')) {
      sh.f[f] = f === 'bill' ? M.tri(t.value) : t.value;
      if (f === 'c') renderSheet();
    }
    if (sh && sh.kind === 'entry' && (f === 'date' || f === 'st' || f === 'et')) { renderSheet(); }
  }
  function onFocusOut(e) {
    if (!P) return;
    if (e.target.classList && e.target.classList.contains('tt-desc')) flushDesc();
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key, sh = P.sheet;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();   // typing here must not reach the editor's shortcuts
      if (t.classList.contains('tt-desc')) {
        if (k === 'Enter' && !e.isComposing) { e.preventDefault(); if (run()) { flushDesc(); t.blur(); } else toggleTimer(); }
        else if (k === 'Escape') { e.preventDefault(); t.blur(); }
        return;
      }
      if (t.classList.contains('tt-cell')) {
        var mv = k === 'Enter' || k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0;
        if (k === 'Escape') { e.preventDefault(); t.blur(); P.sig = ''; renderMain(); return; }
        if (mv) {
          e.preventDefault();
          var cells = [].slice.call(P.main.querySelectorAll('.tt-cell[data-d="' + t.getAttribute('data-d') + '"]')), i = cells.indexOf(t), next = cells[i + mv];
          var key = next ? next.getAttribute('data-r') : null, d = t.getAttribute('data-d');
          if (t.value !== t.defaultValue) commitCell(t);
          var nx = key ? P.main.querySelector('.tt-cell[data-r="' + key + '"][data-d="' + d + '"]') : null;
          if (nx) { nx.focus(); nx.select(); } else t.blur();
        }
        return;
      }
      if (t.getAttribute('data-f') === 'pickq' && sh) {
        var n = (sh.items || []).length;
        if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); sh.hi = Math.max(0, Math.min(n - 1, (sh.hi || 0) + (k === 'ArrowDown' ? 1 : -1))); sh.q = t.value; renderSheet(); var q = P.layer.querySelector('[data-f="pickq"]'); if (q) q.focus(); var hi = P.layer.querySelector('.tt-popt.hi'); if (hi) hi.scrollIntoView({ block: 'nearest' }); return; }
        if (k === 'Enter') { e.preventDefault(); var it = sh.items && sh.items[sh.q ? sh.hi || 0 : 0]; if (it && sh.q) picked(it); return; }
      }
      if (k === 'Enter' && tag === 'INPUT' && sh && !e.isComposing) {
        var f = t.getAttribute('data-f');
        if (f === 'newTask') { e.preventDefault(); onClick({ target: P.layer.querySelector('[data-act="task-add"]') }); return; }
        if (t.getAttribute('data-task')) { e.preventDefault(); t.blur(); return; }
        var prim = P.layer.querySelector('.tt-sfoot .primary');
        if (prim && t.type !== 'search') { e.preventDefault(); if (sh.kind === 'entry' && sh.f) { t.dispatchEvent(new Event('change', { bubbles: true })); } prim.click(); }
        return;
      }
      if (k === 'Escape') {
        e.preventDefault();
        if (t.getAttribute('data-f') === 'search' && !sh) { P.search = null; render(); P.root.focus(); return; }
        if (sh) { onClick({ target: P.layer.querySelector('.tt-shead [data-act="sheet-x"]') }); return; }
        t.blur();
      }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (sh) onClick({ target: P.layer.querySelector('.tt-shead [data-act="sheet-x"]') });
      else if (P.sel) { P.sel = null; render(); }
      else if (P.search != null) { P.search = null; render(); }
      else if (P.view === 'manage') setView(P.back || 'track');
      else close();
      return;
    }
    if (sh) return;
    var lk = k.length === 1 ? k.toLowerCase() : k;
    if (lk === 's') { e.preventDefault(); e.stopPropagation(); toggleTimer(); }
    else if (lk === 'n') { e.preventDefault(); e.stopPropagation(); openEditor(null); }
    else if (lk === '/') { e.preventDefault(); e.stopPropagation(); if (P.view !== 'track') setView('track'); if (P.search == null) P.search = ''; render(); focusSearch(); }
  }

  api.ui = { open: open, close: close };
})();
