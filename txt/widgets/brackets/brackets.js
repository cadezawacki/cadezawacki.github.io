/* Brackets — a tournament organizer for Cade.txt: single and double elimination, round
 * robin (with groups and a playoff) and Swiss, with a live share link for players and
 * spectators.
 *
 * Engine: brackets-engine.js (pure, unit-tested by brackets.test.js), loaded on first open.
 * Structures are derived from the seeding and the results, so an edit re-propagates on
 * its own; an edit that changes who reaches later matches is shown first ("this clears
 * N later results") and undo puts everything back in one step.
 *
 * Storage: Cade.syncedBlob('brackets') holds every tournament. The core syncs the blob
 * whole (last write wins), so this module merges: every participant, result, schedule
 * slot, Swiss round, the seeding and the settings carry their own stamp from a hybrid
 * logical clock (Lamport time above the wall clock); a newer copy from another device
 * is merged entry by entry (newest stamp wins), cleared results and deleted players are
 * stamped tombstones, and a deleted tournament leaves a stamp that beats older edits.
 * A local shadow copy (Cade.store) catches edits a remote copy replaced while this
 * widget wasn't loaded. Writes are debounced and flushed on pagehide / close. A meter
 * shows the blob's size against the core's 256 KB sync cap.
 *
 * Live share (PartyNet, ../partynet/partynet.js, loaded on demand): "Share live" makes
 * a party in the organizer's own Sync database (game 'brackets', host-authoritative).
 * The organizer's device publishes a compact public view (names, teams, seeding,
 * results, times, courts — no ratings, stamps or other tournaments), throttled.
 * Viewers open txt.html?widget=brackets#party=… and join as spectators with no name
 * ("Viewer N"); they can follow a participant and, when the organizer allows it, report
 * a score — an intent the organizer approves. Without Sync, live sharing is explained
 * and a static read-only share link (#bk=…, the public view, deflated) and Markdown
 * still work offline. PartyNet caps a party at 16 members, so the host lets go of
 * viewers who have been away a while, and a viewer turned away as "full" falls back to
 * reading the published view directly (read-only, not counted).
 *
 * UI: home (tournaments, archive, watching, share codes, backup), a new-tournament form,
 * and a tournament with tabs — Bracket (SVG drawn once per structure, then patched per
 * match; pan, pinch, Ctrl+wheel zoom, fit, path highlight), Matches (virtualized, "up
 * now" first, filter by participant), Standings (round robin groups / Swiss, Buchholz
 * and Sonneborn–Berger), Players (paste, reorder by drag, random or rating seeding,
 * teams, withdraw). Sheets: result entry, details, live sharing, export, participant.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  Cade.loadCSS('brackets.css');
  var ENGINE_URL = Cade.asset('brackets-engine.js');
  var NET_URL = Cade.asset('../partynet/partynet.js');
  var GAME = 'brackets', PANEL_ID = 'brackets-panel', NAME = 'Brackets', ICON = '🏅', TITLE = ICON + ' ' + NAME;
  var K_SHADOW = 'cade-brackets-shadow', K_LIVE = 'cade-brackets-live', K_REPORTS = 'cade-brackets-reports', K_WATCHED = 'cade-brackets-watched', K_UI = 'cade-brackets-ui';
  var SS_WATCH = 'cade-brackets-watch', SS_VIEW = 'cade-brackets-view', SS_FOLLOW = 'cade-brackets-follow-';
  var VIEWER_ROOM = 12, AWAY_KICK = 90000;
  var E = null, PN = null;
  var DATA = null, blob = null, saveT = 0;
  var CACHE = {};        // tid → { T, B }
  var HIST = {};         // tid → { list, pos } (this session)
  var HOSTS = {};        // tid → live host session
  var U = null;          // the open panel
  var W = null;          // the spectator session (live link or share code)

  // ---------------------------------------------------------------- loading
  var scriptP = {};
  function loadScript(url, name) {
    if (window[name]) return Promise.resolve(window[name]);
    if (!scriptP[url]) {
      scriptP[url] = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = url; sc.async = true;
        sc.onload = function () { if (window[name]) res(window[name]); else rej(new Error(name + ' missing')); };
        sc.onerror = function () { rej(new Error('Could not load ' + url)); };
        document.head.appendChild(sc);
      }).catch(function (e) { delete scriptP[url]; throw e; });
    }
    return scriptP[url];
  }
  function loadEngine() { return loadScript(ENGINE_URL, '__BracketsEngine').then(function (x) { E = x; return x; }); }
  function loadNet() { return loadScript(NET_URL, '__PartyNet').then(function (x) { PN = x; return x; }); }

  // ---------------------------------------------------------------- small helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2400); } catch (e) { /* ignore */ } }
  function sget(k, d) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function sset(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function fine() { try { return matchMedia('(pointer: fine)').matches; } catch (e) { return true; } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function fmtDate(d) {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
    try { return new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return d; }
  }
  function kb(n) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB'; }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function download(name, data, type) {
    var b = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' });
    var url = URL.createObjectURL(b), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function fileSafe(s) { return String(s || 'tournament').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'tournament'; }
  var IC = {
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>', back: '<path d="M15 18l-6-6 6-6"/>', chev: '<path d="M9 18l6-6-6-6"/>',
    bracket: '<path d="M3 5h6v6H3M3 13h6v6H3M9 8h4v8H9M13 12h8"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    podium: '<path d="M3 21h18M5 21v-8h4v8M10 21V8h4v13M15 21v-5h4v5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 13h6M9 17h6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    check: '<path d="M20 6L9 17l-5-5"/>', star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
    archive: '<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>', trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>', sort: '<path d="M3 6h18M6 12h12M10 18h4"/>',
    paste: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>', pencil: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>', table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>'
  };
  function icon(n, sz) { return '<svg class="bk-i" width="' + (sz || 16) + '" height="' + (sz || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }
  function btn(a, label, o) {
    o = o || {};
    return '<button type="button" class="bk-btn' + (o.cls ? ' ' + o.cls : '') + '" data-a="' + a + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + (o.dis ? ' disabled' : '') +
      (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '') + '>' + (o.icon ? icon(o.icon, o.isz || 16) : '') + (label ? '<span>' + label + '</span>' : '') + '</button>';
  }
  function ib(a, ic, label, o) {
    o = o || {};
    return '<button type="button" class="bk-ib' + (o.cls ? ' ' + o.cls : '') + '" data-a="' + a + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + (o.dis ? ' disabled' : '') +
      ' aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon(ic, o.sz || 18) + (o.badge ? '<span class="bk-badge">' + esc(o.badge) + '</span>' : '') + '</button>';
  }
  function seg(k, opts, cur) {
    return '<div class="bk-seg" role="group">' + opts.map(function (o) {
      return '<button type="button" data-a="seg" data-k="' + k + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function stepper(k, val, lo, hi, label) {
    return '<div class="bk-step" role="group" aria-label="' + esc(label) + '"><button type="button" data-a="step" data-k="' + k + '" data-v="-1" aria-label="Fewer"' + (val <= lo ? ' disabled' : '') + '>−</button>' +
      '<span class="bk-stepv">' + esc(val) + '</span><button type="button" data-a="step" data-k="' + k + '" data-v="1" aria-label="More"' + (val >= hi ? ' disabled' : '') + '>+</button></div>';
  }
  function toggle(k, on, label, hint) {
    return '<label class="bk-tog"><span class="bk-togl"><span>' + esc(label) + '</span>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span>' +
      '<input type="checkbox" data-in="' + k + '"' + (on ? ' checked' : '') + '><span class="bk-sw" aria-hidden="true"></span></label>';
  }

  // ---------------------------------------------------------------- data
  function loadData() {
    if (DATA) return;
    blob = Cade.syncedBlob('brackets', { onChange: onRemote });
    var cur = E.normBlob(blob.get()), sh = sget(K_SHADOW, null);
    DATA = sh ? E.mergeBlob(E.normBlob(sh), cur) : cur;
    seeAll(DATA);
    if (sh && !E.sameBlob(DATA, cur)) persistNow();
  }
  function seeAll(d) { var k; for (k in d.t) E.see(d.t[k].u); for (k in d.g) E.see(d.g[k]); }
  function persist() { clearTimeout(saveT); saveT = setTimeout(persistNow, 450); }
  function persistNow() {
    clearTimeout(saveT); saveT = 0;
    if (!DATA) return;
    try { blob.set(DATA); } catch (e) { /* ignore */ }
    sset(K_SHADOW, DATA);
  }
  function onRemote(data) {
    if (!E) return;
    var remote = E.normBlob(data);
    seeAll(remote);
    var merged = DATA ? E.mergeBlob(DATA, remote) : remote;
    var changed = !DATA || !E.sameBlob(merged, DATA);
    DATA = merged;
    if (!E.sameBlob(merged, remote)) persist(); else sset(K_SHADOW, DATA);
    if (!changed) return;
    CACHE = {};
    Object.keys(HOSTS).forEach(function (tid) { var T = DATA.t[tid]; if (T) publishLive(T); });
    if (U && U.mode === 'tour' && !DATA.t[U.tid]) { toast('That tournament was deleted on another device'); setMode('home'); return; }
    refreshSoon();
  }
  function tours() { return DATA ? Object.keys(DATA.t).map(function (k) { return DATA.t[k]; }) : []; }
  function getT(tid) { return DATA && DATA.t[tid] || null; }
  function getB(T) {
    if (!T) return null;
    var c = CACHE[T.id];
    if (c && c.T === T && c.u === T.u && c.rev === (T.__rev || 0)) return c.B;
    var B = E.build(T);
    CACHE[T.id] = { T: T, u: T.u, rev: T.__rev || 0, B: B };
    return B;
  }
  function touched(T) {
    Object.defineProperty(T, '__rev', { value: (T.__rev || 0) + 1, writable: true, configurable: true, enumerable: false });
    delete CACHE[T.id];
    persist();
    publishLive(T);
  }
  function hist(tid) { return HIST[tid] || (HIST[tid] = { list: [], pos: 0 }); }
  function edit(T, patch, label, quiet) {
    var before = E.capture(T, patch);
    E.apply(T, patch);
    var h = hist(T.id);
    h.list.length = h.pos;
    h.list.push({ l: label || 'edit', b: before, a: E.clone(patch) });
    if (h.list.length > 120) h.list.shift();
    h.pos = h.list.length;
    touched(T);
    if (!quiet) refresh();
  }
  function undo(T) {
    var h = hist(T.id);
    if (!h.pos) { toast('Nothing to undo'); return; }
    var e = h.list[--h.pos];
    E.apply(T, e.b);
    touched(T); refresh();
    toast('Undone: ' + e.l, 'info', 1800);
  }
  function redo(T) {
    var h = hist(T.id);
    if (h.pos >= h.list.length) { toast('Nothing to redo'); return; }
    var e = h.list[h.pos++];
    E.apply(T, e.a);
    touched(T); refresh();
    toast('Redone: ' + e.l, 'info', 1800);
  }
  function addT(T) { DATA.t[T.id] = T; touched(T); }
  function deleteT(T) {
    var h = HOSTS[T.id];
    if (h) stopLive(T.id, true);
    E.removeT(DATA, T.id);
    delete HIST[T.id]; delete CACHE[T.id];
    persist();
  }
  function uiPrefs() { var p = sget(K_UI, {}) || {}; return typeof p === 'object' ? p : {}; }
  function setPref(k, v) { var p = uiPrefs(); p[k] = v; sset(K_UI, p); }

  // ---------------------------------------------------------------- live: host
  function liveMap() { var m = sget(K_LIVE, {}) || {}; return typeof m === 'object' ? m : {}; }
  function setLive(tid, payload) { var m = liveMap(); if (payload) m[tid] = payload; else delete m[tid]; sset(K_LIVE, m); }
  function payloadOf(party) { var u = PN.joinUrl(party, 'x'); return u.slice(u.indexOf('#party=') + 7); }
  function linkOf(party) { return PN.joinUrl(party, location.origin + location.pathname); }
  function reportsOf(tid) { var m = sget(K_REPORTS, {}) || {}; return Array.isArray(m[tid]) ? m[tid] : []; }
  function setReports(tid, list) { var m = sget(K_REPORTS, {}) || {}; if (list && list.length) m[tid] = list.slice(-60); else delete m[tid]; sset(K_REPORTS, m); }
  function startLive(T, local) {
    return loadNet().then(function () {
      var h = PN.hosting(), db = local ? 'local' : h.db;
      if (!db) { toast('Live sharing needs Sync'); return; }
      var party = PN.newParty({ game: GAME, db: db });
      setLive(T.id, payloadOf(party));
      connectHost(T.id, party);
    }).catch(function () { toast('Couldn’t load live sharing — check your connection', 'error'); });
  }
  function connectHost(tid, party) {
    var old = HOSTS[tid];
    if (old && old.party.id === party.id && !old.s.closed) return old;
    if (old) { try { old.s.close(); } catch (e) { /* ignore */ } }
    var T = getT(tid);
    var x = HOSTS[tid] = { tid: tid, party: party, s: null, status: 'connecting', roster: [], pubT: 0, err: '' };
    var mine = function (f) { return function () { if (HOSTS[tid] === x) return f.apply(null, arguments); return undefined; }; };
    try {
      x.s = PN.connect({
        party: party, role: 'host', name: 'Organizer', mode: 'host', listen: 'own', throttle: 250,
        meta: { max: PN.MAX_PLAYERS, title: T ? T.m.t : NAME },
        onStatus: mine(function (st) { x.status = st; refreshSoon(); }),
        onRoster: mine(function (list) { x.roster = list; pruneViewers(x); refreshSoon(); }),
        onError: mine(function (code) { x.err = code; x.status = 'offline'; refreshSoon(); if (code === 'busy') toast('This tournament is shared from another tab', 'error', 3500); }),
        onEnd: mine(function () { delete HOSTS[tid]; setLive(tid, null); refreshSoon(); }),
        onIntent: function (it, pl) { return HOSTS[tid] === x ? hostIntent(x, it, pl) : 'closed'; }
      });
    } catch (e) { delete HOSTS[tid]; setLive(tid, null); toast('Couldn’t start sharing', 'error'); return null; }
    x.s.start().then(function () {
      if (HOSTS[tid] !== x) return;
      var t = getT(tid);
      if (t) publishLive(t, true);
      refreshSoon();
    }, function (e) { if (HOSTS[tid] === x) { x.err = e && e.code === 'busy' ? 'busy' : 'error'; refreshSoon(); } });
    return x;
  }
  function publishLive(T, now) {
    var x = HOSTS[T.id];
    if (!x || !x.s || x.s.closed) return;
    clearTimeout(x.pubT);
    x.pubT = setTimeout(function () {
      if (!x.s || x.s.closed) return;
      try { x.s.setState(E.publicView(T), { now: !!now }); }
      catch (e) { toast('This tournament is too big to share live', 'error'); }
    }, now ? 0 : 120);
  }
  function stopLive(tid, quiet) {
    var x = HOSTS[tid];
    delete HOSTS[tid];
    setLive(tid, null);
    setReports(tid, null);
    if (x && x.s) x.s.end().then(function () { if (!quiet) toast('Stopped sharing — the link no longer works'); }, function () { /* ignore */ });
    refreshSoon();
  }
  function watchers(x) { return x ? x.roster.filter(function (p) { return !p.host && !p.left && p.on; }) : []; }
  // PartyNet parties hold 16 members, and a viewer who closed the page still holds a
  // seat: make room by letting go of viewers who have been away for a while.
  function pruneViewers(x) {
    var list = x.roster.filter(function (p) { return !p.host && !p.left; });
    if (list.length < VIEWER_ROOM) return;
    var now = Date.now();
    list.filter(function (p) { return !p.on && now - (p.at || 0) > AWAY_KICK; })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); })
      .slice(0, list.length - VIEWER_ROOM + 2)
      .forEach(function (p) { x.s.kick(p.id); });
  }
  function hostIntent(x, it, pl) {
    if (it.type !== 'report') return false;
    var T = getT(x.tid);
    if (!T) return 'gone';
    if (!T.m.rep) return 'reports off';
    var d = it.data || {}, B = getB(T), M = B.mi[d.m];
    if (!M) return 'no match';
    if (M.st !== 'ready' && M.st !== 'live') return M.st === 'done' ? 'already done' : 'not ready';
    if (d.a !== M.a || d.b !== M.b) return 'players changed';
    var w = d.w === 'a' || d.w === 'b' || (d.w === 'd' && !M.elim) ? d.w : null;
    if (!w) return 'invalid';
    var num = function (v) { return v == null || v === '' || !isFinite(+v) ? null : Math.max(0, Math.min(9999, Math.round(+v * 100) / 100)); };
    var rep = { k: it.key, m: d.m, a: d.a, b: d.b, sa: num(d.sa), sb: num(d.sb), w: w, by: PN.cleanName(d.by || '') || pl.name || 'Viewer', at: Date.now() };
    var list = reportsOf(x.tid).filter(function (r) { return r.k !== rep.k; });
    list.push(rep);
    setReports(x.tid, list);
    if (U) { toast('Score report from ' + rep.by + ' — ' + M.code, 'info', 3000); refreshSoon(); }
    return true;
  }
  function reconnectHosts() {
    var m = liveMap(), ids = Object.keys(m);
    if (!ids.length) return;
    loadNet().then(function () {
      ids.forEach(function (tid) {
        var p = PN.decodeLink(m[tid], GAME);
        if (!p || !getT(tid)) { setLive(tid, null); if (p && PN.hostHere(p)) { try { var s = PN.connect({ party: p, role: 'host', name: 'Organizer', mode: 'host' }); s.start().then(function () { s.end(); }); } catch (e) { /* ignore */ } } return; }
        if (!PN.hostHere(p)) { setLive(tid, null); return; }
        if (PN.inUse(p, PN.HOST)) return;   // another tab of this browser is sharing it
        connectHost(tid, p);
      });
    }).catch(function () { /* offline: try next time */ });
  }
  function closeHosts() {
    Object.keys(HOSTS).forEach(function (tid) { var x = HOSTS[tid]; clearTimeout(x.pubT); try { x.s.flush(); x.s.close(); } catch (e) { /* ignore */ } });
    HOSTS = {};
  }

  // ---------------------------------------------------------------- live: spectator
  function watchedList() { var a = sget(K_WATCHED, []); return Array.isArray(a) ? a.filter(function (w) { return w && typeof w.p === 'string'; }) : []; }
  function noteWatched(payload, title) {
    var list = watchedList().filter(function (w) { return w.p !== payload; });
    list.unshift({ p: payload, t: title || 'Live tournament', at: Date.now() });
    sset(K_WATCHED, list.slice(0, 8));
  }
  function dropWatched(payload) { sset(K_WATCHED, watchedList().filter(function (w) { return w.p !== payload; })); }
  function watchParty(party) {
    // The organizer opening their own link where no other tab is sharing it: open the
    // tournament (sharing resumes). With another tab sharing it, watch it like anyone.
    var m = liveMap();
    for (var tid in m) {
      var p = PN.decodeLink(m[tid], GAME);
      if (p && p.id === party.id && getT(tid) && !PN.inUse(p, PN.HOST)) { reconnectHosts(); openTour(tid); return; }
    }
    stopWatch();
    var w = W = { party: party, s: null, V: null, T: null, B: null, status: 'connecting', roster: [], ended: false, peek: null, tab: '', follow: null, live: true, t0: Date.now(), tries: 0, sent: {} };
    try { w.follow = JSON.parse(ssGet(SS_FOLLOW + party.id) || 'null'); } catch (e) { w.follow = null; }
    ssSet(SS_WATCH, payloadOf(party));
    ssDel(SS_VIEW);
    setMode('watch');
    joinWatch(w);
  }
  function joinWatch(w) {
    var mine = function (f) { return function () { if (W === w) return f.apply(null, arguments); return undefined; }; };
    try {
      w.s = PN.connect({
        party: w.party, role: 'guest', name: PN.knownPid(w.party) ? null : 'Viewer', mode: 'host', listen: 'own',
        onStatus: mine(function (st) { w.status = st; refreshSoon(); }),
        onRoster: mine(function (list) { w.roster = list; autoName(w); refreshSoon(); }),
        onState: mine(function (v) { gotView(w, v); }),
        onEnd: mine(function () { w.ended = true; ssDel(SS_WATCH); dropWatched(payloadOf(w.party)); refreshSoon(); }),
        onKicked: mine(function () { if (w.tries++ < 3) setTimeout(function () { if (W === w && !w.ended) joinWatch(w); }, 400); }),
        onError: mine(function (code) { if (code === 'full' || code === 'locked') startPeek(w); else { w.status = 'offline'; refreshSoon(); } })
      });
      w.s.start().catch(function () { if (W === w) { w.status = 'offline'; refreshSoon(); } });
    } catch (e) { showMsg('bad'); }
  }
  function autoName(w) {
    if (!w.s || w.named) return;
    var me = w.roster.filter(function (p) { return p.me; })[0];
    if (!me) return;
    w.named = true;
    if (!/^(Viewer|Player)$/.test(me.name)) return;
    var others = w.roster.filter(function (p) { return !p.host; }).sort(function (a, b) { return (a.joined || 0) - (b.joined || 0); });
    var n = others.indexOf(me) + 1;
    if (n > 0 && typeof w.s.rename === 'function') w.s.rename('Viewer ' + n);
  }
  function gotView(w, v) {
    var T = E.fromView(v);
    if (!T) return;
    w.V = v; w.T = T; w.B = E.build(T);
    if (!w.noted && w.party) { w.noted = true; noteWatched(payloadOf(w.party), T.m.t); }
    refreshSoon();
  }
  // Turned away (full): read the published view directly, without a seat.
  function startPeek(w) {
    if (w.s) { try { w.s.close(); } catch (e) { /* ignore */ } }
    w.s = null; w.peek = { offs: [] }; w.status = 'connecting';
    var P = w.party, lastV = 0;
    var take = function (val) {
      if (W !== w || !val || typeof val.h !== 'string' || +val.v <= lastV) return;
      var v = +val.v;
      PN.open(P, 'state', val.h).then(function (env) { if (W === w && env && v > lastV) { lastV = v; w.status = 'online'; gotView(w, env.s); } });
    };
    if (P.db === 'local') {
      var key = 'cade-pn-L-' + P.id + '/';
      var poll = function () { try { take(JSON.parse(localStorage.getItem(key + 'state') || 'null')); if (localStorage.getItem(key + 'tomb')) { w.ended = true; refreshSoon(); } } catch (e) { /* ignore */ } };
      poll();
      var t = setInterval(poll, 1000);
      w.peek.offs.push(function () { clearInterval(t); });
    } else {
      PN.ownRoot(P.db).then(function (root) {
        if (W !== w) return;
        var node = root.child(PN.nodePath(P));
        var h1 = node.child('state').on('value', function (s) { take(s.val()); }, function () { /* denied */ });
        var h2 = node.child('tomb').on('value', function (s) { if (s.val()) { w.ended = true; refreshSoon(); } }, function () { /* denied */ });
        w.peek.offs.push(function () { node.child('state').off('value', h1); node.child('tomb').off('value', h2); });
      }).catch(function () { w.status = 'offline'; refreshSoon(); });
    }
    refreshSoon();
  }
  function stopWatch() {
    var w = W;
    W = null;
    if (!w) return;
    if (w.s) { try { w.s.close(); } catch (e) { /* ignore */ } }
    if (w.peek) w.peek.offs.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
  }
  function openCode(code) {
    return E.decodeShare(code).then(function (V) {
      if (!U) return;
      if (!V) { showMsg('code'); return; }
      stopWatch();
      var T = E.fromView(V);
      W = { party: null, s: null, V: V, T: T, B: E.build(T), status: 'static', roster: [], ended: false, tab: '', follow: null, live: false, code: E.shareFromText(code), sent: {} };
      ssSet(SS_VIEW, W.code);
      ssDel(SS_WATCH);
      setMode('watch');
    });
  }
  function setFollow(pid) {
    var w = W;
    if (!w) return;
    w.follow = pid == null ? null : pid;
    if (w.party) ssSet(SS_FOLLOW + w.party.id, JSON.stringify(w.follow));
    refresh();
  }

  // ---------------------------------------------------------------- the panel
  function open() {
    try { Cade.closeAllMenus(); } catch (e) { /* ignore */ }
    var hashLink = /[#&](party|bk)=/.test(String(location.hash || ''));
    if (document.getElementById(PANEL_ID)) {
      if (U && hashLink) { route(); return; }
      if (U && Cade.isMinimized && Cade.isMinimized(U.el)) { try { Cade.restorePanel(U.el); } catch (e) { /* ignore */ } return; }
      close();
      return;
    }
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="bk" tabindex="-1"><div class="bk-banner" role="status" hidden></div><div class="bk-main"></div>' +
      '<div class="bk-scrim" hidden></div><div class="bk-sheet" role="dialog" aria-modal="true" tabindex="-1" hidden></div></div>');
    var root = el.querySelector('.bk');
    U = { el: el, root: root, banner: root.querySelector('.bk-banner'), main: root.querySelector('.bk-main'), scrim: root.querySelector('.bk-scrim'), sheet: root.querySelector('.bk-sheet'),
      mode: 'loading', key: '', tid: null, tabs: {}, hl: {}, mf: {}, views: {}, bv: null, vl: null, sk: '', sd: null, armed: '', armT: 0, form: null, arch: false, msg: null, msgN: 0,
      bannerT: '', rT: 0, tickT: 0, sheetFocus: null };
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = minText;
    el._onClose = cleanup;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    U.tickT = setInterval(tick, 5000);
    route();
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function cleanup() {
    if (!U) return;
    var u = U;
    U = null;
    persistNow();
    destroyViews(u);
    closeHosts();
    stopWatch();
    clearInterval(u.tickT); clearTimeout(u.armT); clearTimeout(u.rT);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onHide);
    try { if (!document.documentElement.classList.contains('cade-solo')) Cade.editor.focus(); } catch (e) { /* ignore */ }
  }
  function destroyViews(u) {
    u = u || U;
    if (!u) return;
    if (u.bv) { u.bv.destroy(); u.bv = null; }
    if (u.vl) { u.vl.destroy(); u.vl = null; }
  }
  function onHide() { persistNow(); }
  function hiddenNow() { return !U || document.hidden || !!(Cade.isMinimized && Cade.isMinimized(U.el)); }
  function onVis() { if (U && !document.hidden && U.dirty) refresh(); }
  function onRestore() { if (U) { U.key = ''; refresh(); } }
  function minText() {
    if (W && W.T) return ICON + ' ' + W.T.m.t;
    var T = U && U.mode === 'tour' ? getT(U.tid) : null;
    return T ? ICON + ' ' + T.m.t : TITLE;
  }
  function tick() {
    if (!U || hiddenNow()) return;
    renderBanner();
    if (U.mode === 'tour' && U.sk === 'share') fillSheet();
  }

  // Where to go: a party link or share code in the address bar, a reload of a watch,
  // else the list.
  function route() {
    if (!U) return;
    setMode('loading');
    loadEngine().then(function () {
      if (!U) return;
      loadData();
      var hash = String(location.hash || '');
      var code = E.shareFromText(hash);
      if (/[#&]party=/.test(hash)) {
        return loadNet().then(function () {
          var r = PN.takeLink(GAME);
          if (r && !r.ok) { showMsg(r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'); return; }
          if (r && r.ok) watchParty(r.party);
          else setMode('home');
        });
      }
      if (code) {
        // window.history: in txt.html the plain name is the editor's
        try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
        return openCode(code);
      }
      reconnectHosts();
      var wp = ssGet(SS_WATCH);
      if (wp) return loadNet().then(function () { var p = PN.decodeLink(wp, GAME); if (p) watchParty(p); else { ssDel(SS_WATCH); setMode('home'); } });
      var vc = ssGet(SS_VIEW);
      if (vc) return openCode(vc);
      var last = uiPrefs().open;
      if (last && getT(last)) { openTour(last); return; }   // back where it was closed
      setMode('home');
    }).catch(function () { if (U) showMsg('load'); });
  }
  function openTour(tid) {
    if (!U) return;
    stopWatch(); ssDel(SS_WATCH); ssDel(SS_VIEW);
    U.tid = tid;
    setPref('open', tid);
    setMode('tour');
  }
  function goHome() {
    stopWatch(); ssDel(SS_WATCH); ssDel(SS_VIEW);
    setPref('open', null);
    setMode('home');
  }
  function setMode(m) { if (!U) return; U.mode = m; closeSheet(true); disarm(); U.key = ''; refresh(); }
  function showMsg(code) { if (!U) return; U.msg = code; U.msgN++; setMode('msg'); }

  // ---------------------------------------------------------------- rendering
  function refreshSoon() {
    if (!U || U.rT) return;
    U.rT = setTimeout(function () { if (U) { U.rT = 0; refresh(); } }, 30);
  }
  function refresh() {
    if (!U) return;
    if (hiddenNow()) { U.dirty = true; if (U.mode === 'tour' || U.mode === 'watch') return; }
    U.dirty = false;
    var sc = screen(), key = screenKey(sc);
    renderBanner();
    var fe = document.activeElement, had = key !== U.key && fe && U.main.contains(fe), fsel = had ? focusSel(fe) : null;
    if (key !== U.key) {
      destroyViews();
      U.key = key;
      U.main.className = 'bk-main bk-sc-' + sc;
      U.main.innerHTML = (BUILD[sc] || BUILD.loading)();
      if (AFTER[sc]) AFTER[sc]();
    }
    if (PATCH[sc]) PATCH[sc]();
    if (had && !U.sk) { var g = fsel && U.main.querySelector(fsel); try { (g || U.root).focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (U.sk) fillSheet();
  }
  function screen() {
    if (U.mode === 'tour') return getT(U.tid) ? 'tour' : 'home';
    if (U.mode === 'watch') return W ? 'watch' : 'home';
    return U.mode;
  }
  function screenKey(sc) {
    if (sc === 'tour') { var T = getT(U.tid); return 'tour:' + U.tid + ':' + curTab(T) + ':' + T.m.f; }
    if (sc === 'watch') return 'watch:' + (W.party ? W.party.id : W.code) + ':' + wTab() + ':' + (W.T ? W.T.m.f : '-');
    if (sc === 'msg') return 'msg:' + U.msgN;
    return sc;
  }
  function fill(name, html) {
    var el = U.main.querySelector('[data-p="' + name + '"]');
    if (!el || el.__h === html) return el;
    var f = document.activeElement, had = f && el.contains(f), sel = had ? focusSel(f) : null;
    el.__h = html;
    el.innerHTML = html;
    if (had) { var g = sel && el.querySelector(sel); try { (g && !g.disabled ? g : U.root).focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    return el;
  }
  function q(sel) { return U ? U.main.querySelector(sel) : null; }
  function renderBanner() {
    if (!U) return;
    var t = '', cls = '';
    if (U.mode === 'watch' && W && W.live) {
      if (W.ended) { t = 'The organizer stopped sharing. This is the last state they shared.'; cls = 'is-end'; }
      else if (W.status === 'offline') t = 'You’re offline — the bracket updates again when you’re back.';
      else if (W.peek && W.V) { t = 'Watching read-only: this live link is full, so you aren’t counted as a viewer.'; cls = 'is-info'; }
      else if (W.s && W.status === 'online' && Date.now() - W.t0 > 5000) {
        var h = W.roster.filter(function (p) { return p.host; })[0];
        if (!W.V) t = 'Waiting for the organizer’s device — the bracket shows up once it’s online.';
        else if (h && !h.on && W.party.db !== 'local') t = 'The organizer is away — results show up as soon as they’re back.';
      }
    } else if (U.mode === 'tour') {
      var x = HOSTS[U.tid];
      if (x && x.err === 'busy') t = 'This tournament is being shared from another tab, so changes here aren’t sent live.';
      else if (x && x.status === 'offline') t = 'You’re offline — viewers see the bracket as of your last change until you’re back.';
    }
    U.banner.hidden = !t;
    U.banner.className = 'bk-banner ' + cls;
    if (t !== U.bannerT) { U.bannerT = t; U.banner.textContent = t; }
  }

  var BUILD = {}, AFTER = {}, PATCH = {};
  BUILD.loading = function () { return '<div class="bk-center bk-muted"><span class="bk-pulse"></span> Opening…</div>'; };
  var MSG = {
    load: ['Couldn’t load Brackets', 'Part of it didn’t load. Check your connection and try again.'],
    bad: ['That link isn’t complete', 'Live links are long: ask for it again and copy all of it.'],
    game: ['That’s a link for something else', 'Open it from the widget it belongs to.'],
    version: ['This link needs a newer Cade.txt', 'Reload the page to update, then open the link again.'],
    code: ['That share code didn’t work', 'It may be cut off. Ask for the link again, or copy all of the code.']
  };
  BUILD.msg = function () {
    var m = MSG[U.msg] || MSG.load;
    return '<div class="bk-center"><div class="bk-msgic">' + icon('bracket', 28) + '</div><h2 class="bk-h2">' + esc(m[0]) + '</h2><p class="bk-sub">' + esc(m[1]) + '</p>' +
      '<div class="bk-row bk-row-c">' + (U.msg === 'load' ? btn('retry', 'Try again') : '') + btn('home', 'All tournaments', { cls: 'bk-primary' }) + '</div></div>';
  };

  // ---- home
  function tourStatus(T, B) {
    var pr = E.progress(B), live = !!HOSTS[T.id] || !!liveMap()[T.id];
    if (B.done && B.champ != null) return { k: 'done', t: 'Finished', pr: pr };
    if (pr.done) return { k: 'on', t: 'In progress', pr: pr, live: live };
    return { k: 'new', t: 'Not started', pr: pr, live: live };
  }
  function cardHtml(T) {
    var B = getB(T), st = tourStatus(T, B), pct = st.pr.total ? Math.round(100 * st.pr.done / st.pr.total) : 0;
    var sub = [T.m.g, fmtDate(T.m.d), E.FMT_NAMES[T.m.f], plural(B.N, 'player')].filter(Boolean).join(' · ');
    var champ = B.done && B.champ != null ? '<span class="bk-champ">' + icon('trophy', 13) + esc(E.nameOf(B, B.champ)) + '</span>' : '';
    return '<li class="bk-card"><button type="button" class="bk-cardb" data-a="open" data-v="' + esc(T.id) + '">' +
      '<span class="bk-cardt"><span class="bk-cardn">' + esc(T.m.t) + '</span>' +
      (st.live ? '<span class="bk-chip is-live"><span class="bk-dot"></span>Live</span>' : '') +
      '<span class="bk-chip is-' + st.k + '">' + st.t + '</span></span>' +
      '<span class="bk-cardsub">' + esc(sub) + '</span>' +
      '<span class="bk-cardf"><span class="bk-meter" aria-hidden="true"><i style="width:' + pct + '%"></i></span><span class="bk-num">' + st.pr.done + '/' + st.pr.total + '</span>' + champ + '</span>' +
      '</button></li>';
  }
  BUILD.home = function () {
    var list = tours().sort(function (a, b) { return b.u - a.u; });
    var act = list.filter(function (T) { return !T.m.a; }), arch = list.filter(function (T) { return T.m.a; });
    var size = E.blobSize(DATA), pct = Math.min(100, Math.round(100 * size / E.BLOB_CAP));
    var hosting = PN ? PN.hosting() : null;
    var watched = watchedList();
    var empty = !act.length ? '<div class="bk-empty">' +
      '<div class="bk-emptyart" aria-hidden="true">' + icon('bracket', 34) + '</div>' +
      '<h2 class="bk-h2">Run a tournament</h2>' +
      '<p class="bk-sub">Single or double elimination, round robin or Swiss. Paste your players, tap a match to enter the score, and share a live link everyone can follow on their phone.</p>' +
      '<div class="bk-row bk-row-c">' + btn('new', 'New tournament', { cls: 'bk-primary', icon: 'plus' }) + btn('sample', 'Try a sample', { cls: 'bk-quiet' }) + '</div></div>' : '';
    return '<div class="bk-scroll"><div class="bk-stack bk-home">' +
      (act.length ? '<div class="bk-row bk-homehead"><div><div class="bk-lab">Tournaments</div><div class="bk-h2">' + plural(act.length, 'tournament') + '</div></div><span class="bk-sp"></span>' + btn('new', 'New', { cls: 'bk-primary', icon: 'plus' }) + '</div>' : '') +
      empty +
      (act.length ? '<ul class="bk-cards">' + act.map(cardHtml).join('') + '</ul>' : '') +
      (arch.length ? '<section class="bk-sec"><button type="button" class="bk-rowbtn" data-a="arch" aria-expanded="' + !!U.arch + '">' + icon('archive', 16) + '<span>Archive</span><span class="bk-muted">' + plural(arch.length, 'tournament') + '</span><span class="bk-chev' + (U.arch ? ' is-open' : '') + '">' + icon('chev', 14) + '</span></button>' +
        (U.arch ? '<ul class="bk-cards bk-arch">' + arch.map(cardHtml).join('') + '</ul>' : '') + '</section>' : '') +
      (watched.length ? '<section class="bk-sec"><div class="bk-lab">Watching</div><ul class="bk-wlist">' + watched.map(function (w) {
        return '<li><button type="button" class="bk-rowbtn" data-a="rewatch" data-v="' + esc(w.p) + '">' + icon('eye', 16) + '<span class="bk-trunc">' + esc(w.t) + '</span><span class="bk-muted">live link</span></button>' +
          ib('unwatch', 'x', 'Remove from this list', { v: w.p, sz: 14 }) + '</li>';
      }).join('') + '</ul></section>' : '') +
      '<section class="bk-sec"><label class="bk-lab" for="bk-codein">Open a live link or share code</label><div class="bk-row"><input id="bk-codein" class="bk-in" data-in="code" spellcheck="false" autocomplete="off" placeholder="Paste a link or a bk1… code">' + btn('opencode', 'Open') + '</div></section>' +
      '<section class="bk-sec bk-store"><div class="bk-row"><div class="bk-lab">Sync storage</div><span class="bk-sp"></span><span class="bk-num bk-muted">' + kb(size) + ' of ' + kb(E.BLOB_CAP) + '</span></div>' +
        '<div class="bk-meter' + (pct > 85 ? ' is-warn' : '') + '" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Sync storage used"><i style="width:' + Math.max(1, pct) + '%"></i></div>' +
        (pct > 85 ? '<p class="bk-hint">Nearly full — archive and delete old tournaments, or keep a JSON backup, so new changes keep syncing.</p>' : '') +
        '<div class="bk-row">' + btn('backup', 'Backup', { cls: 'bk-small', icon: 'download' }) + btn('import', 'Import', { cls: 'bk-small', icon: 'upload' }) +
        (hosting && !hosting.can ? '<span class="bk-hint">Live links need Sync (Settings → Devices &amp; sync).</span>' : '') + '</div></section>' +
      '</div></div>';
  };

  // ---- new tournament
  function newForm() {
    var last = uiPrefs().last || {};
    return { title: '', game: last.game || '', date: E.today(), fmt: last.fmt || 'se', list: '', seeding: 'listed',
      o: { se: E.defaultsFor('se'), de: E.defaultsFor('de'), rr: E.defaultsFor('rr'), sw: E.defaultsFor('sw') }, roundsTouched: false };
  }
  function formOpts(f) {
    var F = U.form, o = F.o[F.fmt], n = E.parseList(F.list).length;
    if (F.fmt === 'se') return toggle('o.third', o.third, 'Third-place match', 'The semifinal losers play for third');
    if (F.fmt === 'de') return toggle('o.reset', o.reset, 'Grand final reset', 'If the losers-bracket champion wins the grand final, they play once more');
    var pts = '<div class="bk-field"><span class="bk-lab">Points for a win · draw · loss</span><div class="bk-row bk-pts">' +
      ['0', '1', '2'].map(function (i) { return '<input class="bk-in bk-in-s" type="number" inputmode="decimal" step="0.5" data-in="pts" data-v="' + i + '" value="' + esc(o.pts[+i]) + '" aria-label="' + ['Win', 'Draw', 'Loss'][+i] + ' points">'; }).join('') + '</div></div>';
    if (F.fmt === 'rr') {
      var maxG = Math.max(1, Math.floor(n / 2));
      return '<div class="bk-field"><span class="bk-lab">Legs</span>' + seg('o.legs', [[1, 'Single'], [2, 'Double']], o.legs) + '</div>' +
        '<div class="bk-row bk-row-wrap"><div class="bk-field"><span class="bk-lab">Groups</span>' + stepper('o.groups', o.groups, 1, Math.max(1, Math.min(32, maxG)), 'Groups') + '</div>' +
        '<div class="bk-field"><span class="bk-lab">To the playoff, per group</span>' + stepper('o.adv', o.adv, 0, 8, 'Advancing per group') + '</div></div>' +
        (o.adv ? toggle('o.third', o.third, 'Playoff third-place match') : '') + pts;
    }
    var sug = E.suggestRounds(n);
    if (!F.roundsTouched) o.rounds = sug;
    return '<div class="bk-field"><span class="bk-lab">Rounds</span><div class="bk-row">' + stepper('o.rounds', o.rounds, 1, 30, 'Rounds') + '<span class="bk-hint">' + (n >= 2 ? sug + ' suggested for ' + n + ' players' : 'About log₂ of the player count') + '</span></div></div>' + pts;
  }
  BUILD.new = function () {
    var F = U.form || (U.form = newForm());
    return '<div class="bk-scroll"><div class="bk-stack bk-form">' +
      '<div class="bk-row">' + ib('home', 'back', 'Back to all tournaments') + '<div class="bk-h2">New tournament</div></div>' +
      '<label class="bk-field"><span class="bk-lab">Title</span><input class="bk-in" data-in="f.title" maxlength="80" placeholder="Friday night cup" value="' + esc(F.title) + '"></label>' +
      '<div class="bk-row bk-row-wrap"><label class="bk-field bk-grow"><span class="bk-lab">Game or sport</span><input class="bk-in" data-in="f.game" maxlength="60" placeholder="Table tennis" value="' + esc(F.game) + '"></label>' +
      '<label class="bk-field"><span class="bk-lab">Date</span><input class="bk-in" type="date" data-in="f.date" value="' + esc(F.date) + '"></label></div>' +
      '<div class="bk-field"><span class="bk-lab">Format</span>' + seg('f.fmt', [['se', 'Single elim.'], ['de', 'Double elim.'], ['rr', 'Round robin'], ['sw', 'Swiss']], F.fmt) + '</div>' +
      '<div class="bk-opts" data-p="opts">' + formOpts() + '</div>' +
      '<label class="bk-field"><span class="bk-row"><span class="bk-lab">Players</span><span class="bk-sp"></span><span class="bk-lab bk-num" data-p="count"></span></span>' +
        '<textarea class="bk-in bk-ta" data-in="f.list" rows="8" spellcheck="false" placeholder="One per line. Add a rating after a comma (Ada, 1850) and a team in brackets (Ada [Reds]).">' + esc(F.list) + '</textarea></label>' +
      '<div class="bk-field"><span class="bk-lab">Seeding</span>' + seg('f.seeding', [['listed', 'As listed'], ['random', 'Random'], ['rating', 'By rating']], F.seeding) + '</div>' +
      '<div class="bk-row bk-formfoot"><span class="bk-hint" data-p="formhint"></span><span class="bk-sp"></span>' + btn('create', 'Create', { cls: 'bk-primary', icon: 'check' }) + '</div>' +
      '</div></div>';
  };
  AFTER.new = function () { var i = q('[data-in="f.title"]'); if (i && fine() && !U.form.title) i.focus(); };
  PATCH.new = function () {
    var F = U.form, n = E.parseList(F.list).length, max = F.fmt === 'se' || F.fmt === 'de' ? E.MAX_ELIM : F.fmt === 'rr' ? E.MAX_GROUP * Math.max(1, F.o.rr.groups) : E.MAX_P;
    fill('count', n ? plural(n, 'player') : '');
    var hint = n < 2 ? 'Add at least two players.' : n > max ? 'Up to ' + max + ' players for this format' + (F.fmt === 'rr' ? ' (add groups)' : '') + '.' : '';
    fill('formhint', esc(hint));
    var b = q('[data-a="create"]');
    if (b) b.disabled = n < 2 || n > max;
  };
  function createFromForm() {
    var F = U.form, names = E.parseList(F.list);
    if (names.length < 2) { toast('Add at least two players'); return; }
    var T = E.create({ title: F.title.trim() || (F.game ? F.game + ' tournament' : 'Tournament'), game: F.game, date: F.date, fmt: F.fmt, opts: F.o[F.fmt], names: names });
    if (F.seeding !== 'listed') E.apply(T, E.seedPatch(T, F.seeding), T.u);
    addT(T);
    setPref('last', { fmt: F.fmt, game: F.game });
    U.form = null;
    openTour(T.id);
    toast(F.fmt === 'sw' ? 'Created — pair round 1 to start' : 'Created — tap a match to enter its result', 'success');
  }
  function sample() {
    var names = ['Ada [Reds], 2010', 'Bea [Blues], 1950', 'Cyd [Reds], 1890', 'Dev [Greens], 1840', 'Eli [Blues], 1790', 'Fay [Greens], 1720', 'Gus [Reds], 1660', 'Hal [Blues], 1600'];
    var T = E.create({ title: 'Sample cup', game: 'Table tennis', fmt: 'se', opts: { third: true }, names: E.parseList(names.join('\n')) });
    addT(T);
    openTour(T.id);
  }

  // ---- a tournament (organizer)
  var TABN = { bracket: 'Bracket', matches: 'Matches', standings: 'Standings', players: 'Players' };
  var TABI = { bracket: 'bracket', matches: 'list', standings: 'podium', players: 'users' };
  function tabsFor(T, B, spectator) {
    var f = T.m.f, t = [];
    if (f === 'se' || f === 'de') t = ['bracket', 'matches'];
    else if (f === 'rr') t = ['standings', 'matches'].concat(B && B.secs.length ? ['bracket'] : []);
    else t = ['standings', 'matches'];
    if (!spectator) t.push('players');
    return t;
  }
  function curTab(T) {
    var B = getB(T), tabs = tabsFor(T, B), t = U.tabs[T.id];
    return tabs.indexOf(t) >= 0 ? t : tabs[0];
  }
  function tabLabel(T, t) { return t === 'bracket' && T.m.f === 'rr' ? 'Playoff' : TABN[t]; }
  BUILD.tour = function () {
    var T = getT(U.tid), B = getB(T), tab = curTab(T), tabs = tabsFor(T, B);
    return '<div class="bk-head" data-p="head"></div>' +
      '<div class="bk-status" data-p="status"></div>' +
      '<div class="bk-tabs" role="tablist" aria-label="Views">' + tabs.map(function (t) {
        return '<button type="button" role="tab" class="bk-tab" data-a="tab" data-v="' + t + '" aria-selected="' + (t === tab) + '">' + icon(TABI[t], 15) + '<span>' + tabLabel(T, t) + '</span></button>';
      }).join('') + '</div>' +
      paneHtml(tab, false);
  };
  function paneHtml(tab, spectator) {
    if (tab === 'bracket') return '<div class="bk-pane bk-pane-bracket"><div class="bk-hlbar" data-p="hlbar"></div><div class="bk-bv"></div></div>';
    if (tab === 'matches') return '<div class="bk-pane bk-scroller"><div class="bk-filter" data-p="filter"></div><div class="bk-vlh" data-p="list"></div><div data-p="mempty"></div></div>';
    if (tab === 'standings') return '<div class="bk-pane bk-scroller"><div data-p="stop"></div><div data-p="tables"></div><div class="bk-vlh" data-p="list"></div></div>';
    return '<div class="bk-pane bk-scroller"><div class="bk-ptools" data-p="ptools"></div><div class="bk-vlh bk-plist" data-p="list"></div></div>';
  }
  AFTER.tour = function () { mountPane(curTab(getT(U.tid)), false); };
  function mountPane(tab, spectator) {
    var host = q('.bk-bv');
    if (tab === 'bracket' && host) {
      var vkey = spectator ? 'w:' + (W.party ? W.party.id : W.code) : U.tid;
      U.bv = new BView(host, { view: U.views[vkey], onTap: function (mid) { onMatchTap(mid, spectator); }, onBg: function () { bgTap(spectator); }, onView: function (v) { U.views[vkey] = v; } });
    }
    var list = q('[data-p="list"]');
    if (list) U.vl = new VList(q('.bk-scroller'), list);
  }
  PATCH.tour = function () {
    var T = getT(U.tid), B = getB(T), tab = curTab(T);
    fill('head', headHtml(T, B));
    fill('status', statusHtml(T, B));
    patchPane(T, B, tab, false);
  };
  function headHtml(T, B) {
    var h = hist(T.id), x = HOSTS[T.id], reps = reportsOf(T.id).length, w = watchers(x).length;
    var sub = [T.m.g, fmtDate(T.m.d), E.FMT_NAMES[T.m.f], plural(B.N, 'player')].filter(Boolean).join(' · ');
    return ib('home', 'back', 'All tournaments') +
      '<button type="button" class="bk-ht" data-a="details" title="Details and settings"><span class="bk-title">' + esc(T.m.t) + '</span><span class="bk-hsub">' + esc(sub) + '</span></button>' +
      '<div class="bk-tools">' + ib('undo', 'undo', 'Undo' + (h.pos ? ' ' + h.list[h.pos - 1].l : ''), { dis: !h.pos }) + ib('redo', 'redo', 'Redo', { dis: h.pos >= h.list.length }) +
      '<button type="button" class="bk-ib bk-livebtn' + (x ? ' is-on' : '') + '" data-a="share" aria-label="' + (x ? 'Sharing live — ' + plural(w, 'viewer') : 'Share live') + '" title="' + (x ? 'Sharing live' : 'Share live') + '">' + icon('live', 18) +
        (x ? '<span class="bk-lvn bk-num">' + w + '</span>' : '') + (reps ? '<span class="bk-badge">' + reps + '</span>' : '') + '</button>' +
      ib('more', 'more', 'Export and more') + '</div>';
  }
  function statusHtml(T, B, spectator) {
    var pr = E.progress(B), pct = pr.total ? Math.round(100 * pr.done / pr.total) : 0, bits = [];
    if (B.done && B.champ != null) bits.push('<span class="bk-champ">' + icon('trophy', 14) + esc(E.nameOf(B, B.champ)) + ' wins</span>');
    else {
      var up = E.upNow(B), live = up.filter(function (M) { return M.st === 'live'; }).length;
      if (B.f === 'sw') {
        var S = B.swiss;
        bits.push('<span>Round <b class="bk-num">' + Math.max(1, S.rounds.length) + '</b> of ' + S.R + '</span>');
        var lastR = S.rounds[S.rounds.length - 1];
        if (lastR && lastR.bye != null) bits.push('<span class="bk-muted">Bye: ' + esc(E.nameOf(B, lastR.bye)) + '</span>');
        if (S.canPair && !spectator) bits.push(btn('pair', 'Pair round ' + S.next, { cls: 'bk-primary bk-small' }));
        else if (!S.rounds.length) bits.push('<span class="bk-muted">Not paired yet</span>');
      }
      if (live) bits.push('<span class="bk-chip is-live"><span class="bk-dot"></span>' + live + ' live</span>');
      if (up.length) bits.push('<button type="button" class="bk-link" data-a="tab" data-v="matches">' + plural(up.length, 'match', 'matches') + ' up now</button>');
      if (B.stale.length && !spectator) bits.push('<span class="bk-chip is-warn" title="An earlier edit changed who plays these">' + plural(B.stale.length, 'result') + ' no longer fit</span>');
    }
    return '<div class="bk-prog" title="' + pr.done + ' of ' + pr.total + ' played"><span class="bk-meter"><i style="width:' + pct + '%"></i></span><span class="bk-num bk-muted">' + pr.done + '/' + pr.total + '</span></div>' + bits.join('');
  }
  function patchPane(T, B, tab, spectator) {
    if (tab === 'bracket') {
      var hl = spectator ? (W.follow != null ? W.follow : null) : (U.hl[T.id] != null ? U.hl[T.id] : null);
      if (hl != null && !B.pi[hl]) hl = null;
      fill('hlbar', hl != null ? '<span class="bk-chip is-hl">' + icon(spectator ? 'star' : 'eye', 13) + (spectator ? 'Following ' : 'Path of ') + esc(E.nameOf(B, hl)) +
        '<button type="button" data-a="' + (spectator ? 'unfollow' : 'unhl') + '" aria-label="Clear">' + icon('x', 12) + '</button></span>' :
        '<button type="button" class="bk-chip is-ghost" data-a="pickhl">' + icon(spectator ? 'star' : 'eye', 13) + (spectator ? 'Follow a player' : 'Highlight a path') + '</button>');
      if (U.bv) U.bv.setData(B, hl);
    } else if (tab === 'matches') patchMatches(T, B, spectator);
    else if (tab === 'standings') patchStandings(T, B, spectator);
    else if (tab === 'players') patchPlayers(T, B);
  }

  // ---- matches list (virtualized)
  function matchRow(B, M, spectator, hl) {
    var st = M.st, a = E.sideLabel(B, M, 0), b = E.sideLabel(B, M, 1), r = M.res;
    var stl = st === 'live' ? '<span class="bk-chip is-live"><span class="bk-dot"></span>Live</span>' : st === 'ready' ? '<span class="bk-chip is-up">Up now</span>' :
      st === 'done' ? '<span class="bk-chip is-done">' + (r.wo ? 'W/O' : r.ff ? 'Forfeit' : 'Done') + '</span>' : st === 'skip' ? '<span class="bk-chip">Not needed</span>' : '<span class="bk-chip">Later</span>';
    function side(nm, pid, s) {
      var win = st === 'done' && r.w === s, sc = st === 'done' && r.sa != null && !r.wo ? (s ? r.sb : r.sa) : st === 'done' && win ? '✓' : '';
      return '<span class="bk-mside' + (win ? ' is-w' : '') + (pid == null ? ' is-tbd' : '') + (hl != null && pid === hl ? ' is-me' : '') + '"><span class="bk-trunc">' + esc(nm) + '</span><span class="bk-num bk-msc">' + esc(sc) + '</span></span>';
    }
    var meta = [M.time, M.court].filter(Boolean).join(' · ');
    return '<button type="button" class="bk-mrow st-' + st + '" data-a="match" data-v="' + M.id + '">' +
      '<span class="bk-mcode"><span class="bk-lab">' + esc(M.code) + '</span><span class="bk-mrt bk-trunc">' + esc(M.rt) + '</span>' + (meta ? '<span class="bk-mmeta bk-num">' + esc(meta) + '</span>' : '') + '</span>' +
      '<span class="bk-msides">' + side(a, M.a, 0) + side(b, M.b, 1) + '</span>' + stl + '</button>';
  }
  function patchMatches(T, B, spectator) {
    var f = spectator ? W.follow : U.mf[T.id];
    if (f != null && !B.pi[f]) f = null;
    fill('filter', (f != null ? '<span class="bk-chip is-hl">' + icon('users', 13) + esc(E.nameOf(B, f)) + '<button type="button" data-a="' + (spectator ? 'unfollow' : 'unfilter') + '" aria-label="Show everyone">' + icon('x', 12) + '</button></span>' :
      '<button type="button" class="bk-chip is-ghost" data-a="pickfilter">' + icon('search', 13) + (spectator ? 'Follow a player' : 'Filter by player') + '</button>') +
      (B.ms.length ? '<span class="bk-muted bk-num">' + plural(B.ms.filter(function (M) { return !M.sbye && M.st !== 'skip'; }).length, 'match', 'matches') + '</span>' : ''));
    var all = B.ms.filter(function (M) { return !M.sbye && M.st !== 'bye' && M.st !== 'skip' && (f == null || M.a === f || M.b === f); });
    var up = E.upNow(B).filter(function (M) { return all.indexOf(M) >= 0; });
    var later = all.filter(function (M) { return M.st === 'wait'; });
    var done = all.filter(function (M) { return M.st === 'done'; }).reverse();
    var items = [];
    function head(k, t, n) { items.push({ k: 'h:' + k, h: 34, sig: t + n, cls: 'bk-vhead', html: '<span class="bk-lab">' + esc(t) + '</span><span class="bk-lab bk-num">' + n + '</span>' }); }
    function rows(list) { list.forEach(function (M) { var sig = M.st + M.a + '|' + M.b + '|' + E.sideLabel(B, M, 0) + E.sideLabel(B, M, 1) + E.scoreText(M) + M.time + M.court + (f === M.a || f === M.b); items.push({ k: M.id, h: 60, sig: sig, html: function () { return matchRow(B, M, spectator, f); } }); }); }
    if (up.length) { head('up', 'Up now', up.length); rows(up); }
    if (later.length) { head('later', 'Later', later.length); rows(later); }
    if (done.length) { head('done', 'Done', done.length); rows(done); }
    fill('mempty', items.length ? '' : '<div class="bk-empty bk-empty-s"><p class="bk-sub">' + (B.f === 'sw' && !B.swiss.rounds.length ? (spectator ? 'The first round isn’t paired yet.' : 'Tap “Pair round 1” above to make the first matches.') + '</p>' : 'No matches here.</p>') + '</div>');
    if (U.vl) U.vl.set(items);
  }

  // ---- standings
  function standingsRow(r, kind, hl) {
    var cells = kind === 'sw'
      ? [E.fmtNum(r.pts), r.w + '-' + r.d + '-' + r.l, E.fmtNum(r.bh), E.fmtNum(r.sb)]
      : [r.p, r.w, r.d, r.l, (r.sd > 0 ? '+' : r.sd < 0 ? '−' : '') + Math.abs(r.sd), E.fmtNum(r.pts)];
    return '<button type="button" class="bk-srow' + (r.out ? ' is-out' : '') + (hl === r.i ? ' is-me' : '') + (kind === 'sw' ? ' is-sw' : '') + '" data-a="player" data-v="' + r.i + '">' +
      '<span class="bk-num bk-rk">' + r.rank + (r.tie ? '=' : '') + '</span><span class="bk-trunc bk-sn">' + esc(r.n) + (r.out ? ' <small>withdrew</small>' : '') + '</span>' +
      cells.map(function (c, i) { return '<span class="bk-num' + (i === cells.length - 1 && kind !== 'sw' || kind === 'sw' && i === 0 ? ' bk-strong' : '') + '">' + esc(c) + '</span>'; }).join('') + '</button>';
  }
  function standingsHead(kind) {
    var h = kind === 'sw' ? [['Pts', 'Points'], ['W-D-L', 'Wins, draws, losses'], ['Bh', 'Buchholz: sum of opponents’ points'], ['SB', 'Sonneborn–Berger: points of beaten opponents plus half of drawn']]
      : [['P', 'Played'], ['W', 'Won'], ['D', 'Drawn'], ['L', 'Lost'], ['+/−', 'Score difference'], ['Pts', 'Points']];
    return '<div class="bk-srow bk-shead' + (kind === 'sw' ? ' is-sw' : '') + '"><span class="bk-lab">#</span><span class="bk-lab">Player</span>' + h.map(function (x) { return '<span class="bk-lab" title="' + esc(x[1]) + '">' + x[0] + '</span>'; }).join('') + '</div>';
  }
  function patchStandings(T, B, spectator) {
    var hl = spectator ? W.follow : U.hl[T.id];
    if (B.f === 'sw') {
      var S = B.swiss;
      fill('stop', '<div class="bk-row bk-swtop">' +
        '<span class="bk-hint">' + (S.complete ? 'All ' + S.R + ' rounds played.' : S.rounds.length ? 'Round ' + S.rounds.length + ' of ' + S.R + (S.canPair ? ' is complete.' : ' in play.') : spectator ? 'The first round isn’t paired yet.' : 'Pair the first round to begin.') +
        ' Ties: Buchholz, then Sonneborn–Berger, then wins.</span></div>' + standingsHead('sw'));
      fill('tables', '');
      var items = S.rows.map(function (r) { return { k: 'r' + r.i, h: 40, sig: [r.rank, r.tie, r.n, r.pts, r.w, r.d, r.l, r.bh, r.sb, r.out, hl === r.i].join('|'), html: function () { return standingsRow(r, 'sw', hl); } }; });
      if (U.vl) U.vl.set(items);
      return;
    }
    // round robin: one table per group (small: plain DOM) + a cross table
    var pts = B.o.pts;
    fill('stop', '<div class="bk-hint bk-swtop">' + E.fmtNum(pts[0]) + ' for a win, ' + E.fmtNum(pts[1]) + ' for a draw, ' + E.fmtNum(pts[2]) + ' for a loss. Ties: head-to-head, then score difference, then scored, then wins.' +
      (B.secs.length ? ' Top ' + B.o.adv + ' of each group go to the playoff.' : '') + '</div>');
    fill('tables', B.groups.map(function (G) {
      return '<section class="bk-group">' + (B.groups.length > 1 ? '<div class="bk-lab bk-gname">Group ' + G.name + (G.done ? ' · complete' : '') + '</div>' : '') +
        standingsHead('rr') + G.rows.map(function (r) { return standingsRow(r, 'rr', hl); }).join('') +
        (G.ids.length <= 12 ? crossTable(B, G) : '') + '</section>';
    }).join(''));
    if (U.vl) U.vl.set([]);
  }
  function crossTable(B, G) {
    var ids = G.rows.map(function (r) { return r.i; }), cell = {};
    G.mids.forEach(function (id) {
      var M = B.mi[id];
      if (M.st !== 'done') return;
      var r = M.res, sa = r.sa != null && !r.wo ? r.sa + '–' + r.sb : r.w === 2 ? '½' : r.w === 0 ? '1–0' : '0–1', sb = r.sa != null && !r.wo ? r.sb + '–' + r.sa : r.w === 2 ? '½' : r.w === 1 ? '1–0' : '0–1';
      var ka = M.a + ',' + M.b, kb2 = M.b + ',' + M.a;
      cell[ka] = (cell[ka] ? cell[ka] + ' ' : '') + '<span class="' + (r.w === 0 ? 'is-w' : r.w === 1 ? 'is-l' : 'is-d') + '">' + sa + '</span>';
      cell[kb2] = (cell[kb2] ? cell[kb2] + ' ' : '') + '<span class="' + (r.w === 1 ? 'is-w' : r.w === 0 ? 'is-l' : 'is-d') + '">' + sb + '</span>';
    });
    return '<div class="bk-xwrap"><table class="bk-xt"><thead><tr><th></th>' + ids.map(function (i, k) { return '<th title="' + esc(E.nameOf(B, i)) + '">' + (k + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      ids.map(function (i, k) {
        return '<tr><th class="bk-trunc" title="' + esc(E.nameOf(B, i)) + '"><span class="bk-num">' + (k + 1) + '</span> ' + esc(E.nameOf(B, i)) + '</th>' + ids.map(function (j) { return i === j ? '<td class="is-self"></td>' : '<td>' + (cell[i + ',' + j] || '') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---- players
  function patchPlayers(T, B) {
    var startedT = E.started(T), canSeed = !startedT, n = B.N;
    fill('ptools', '<div class="bk-row bk-row-wrap">' + btn('addp', 'Add', { cls: 'bk-small', icon: 'plus', dis: startedT && T.m.f !== 'sw' }) + btn('pastep', 'Paste list', { cls: 'bk-small', icon: 'paste', dis: startedT && T.m.f !== 'sw' }) +
      '<span class="bk-sp"></span>' + btn('seedr', 'Random', { cls: 'bk-small', icon: 'shuffle', dis: !canSeed || n < 2 }) + btn('seedq', 'By rating', { cls: 'bk-small', icon: 'sort', dis: !canSeed || n < 2 }) + '</div>' +
      '<p class="bk-hint">' + (canSeed ? 'Drag to reorder: the order is the seeding (1 plays the lowest seed). Tap a player to edit.' : 'Seeding is locked once results are in (undo them to reseed). Tap a player to rename, or to mark them withdrawn — their remaining matches become walkovers.') + '</p>');
    var items = B.ps.map(function (p) {
      var sig = [p.seed, p.n, p.r, p.t, p.out, canSeed].join('|');
      return { k: 'p' + p.i, h: 48, sig: sig, html: function () {
        return '<div class="bk-prow' + (p.out ? ' is-out' : '') + '" data-pid="' + p.i + '">' +
          (canSeed ? '<span class="bk-grip" data-grip="' + p.i + '" aria-hidden="true">' + icon('grip', 16) + '</span>' : '') +
          '<span class="bk-num bk-pseed">' + p.seed + '</span>' +
          '<button type="button" class="bk-pname" data-a="player" data-v="' + p.i + '"><span class="bk-trunc">' + esc(p.n) + '</span>' + (p.t ? '<span class="bk-team">' + esc(p.t) + '</span>' : '') + '</button>' +
          (p.r != null ? '<span class="bk-num bk-muted bk-prt">' + esc(p.r) + '</span>' : '') +
          (p.out ? '<span class="bk-chip is-warn">Withdrew</span>' : '') + '</div>';
      } };
    });
    if (U.vl) { U.vl.set(items); U.vl.drag = canSeed ? function (from, to) { moveSeed(T, from, to); } : null; }
  }
  function moveSeed(T, from, to) {
    var ids = E.plist(T).map(function (p) { return p.i; });
    if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return;
    var x = ids.splice(from, 1)[0];
    ids.splice(to, 0, x);
    edit(T, { po: ids }, 'seeding');
  }

  // ---- spectator screen
  function wTab() {
    var T = W.T;
    if (!T) return 'bracket';
    var tabs = tabsFor(T, W.B, true);
    return tabs.indexOf(W.tab) >= 0 ? W.tab : tabs[0];
  }
  BUILD.watch = function () {
    var T = W.T;
    if (!T) {
      return '<div class="bk-center"><div class="bk-pulse"></div><div class="bk-muted">' + (W.live ? 'Connecting to the live bracket…' : 'Opening…') + '</div>' + btn('home', 'Back', { cls: 'bk-quiet' }) + '</div>';
    }
    var tab = wTab(), tabs = tabsFor(T, W.B, true);
    return '<div class="bk-head" data-p="whead"></div><div data-p="wfollow"></div>' +
      '<div class="bk-tabs" role="tablist" aria-label="Views">' + tabs.map(function (t) {
        return '<button type="button" role="tab" class="bk-tab" data-a="wtab" data-v="' + t + '" aria-selected="' + (t === tab) + '">' + icon(TABI[t], 15) + '<span>' + tabLabel(T, t) + '</span></button>';
      }).join('') + '</div>' + paneHtml(tab, true);
  };
  AFTER.watch = function () { if (W.T) mountPane(wTab(), true); };
  PATCH.watch = function () {
    var T = W.T, B = W.B;
    if (!T) return;
    var n = W.roster.filter(function (p) { return !p.host && !p.left && p.on; }).length;
    var st = !W.live ? '<span class="bk-chip">Snapshot</span>' : W.ended ? '<span class="bk-chip">Ended</span>' :
      '<span class="bk-chip is-live' + (W.status !== 'online' ? ' is-off' : '') + '"><span class="bk-dot"></span>' + (W.status === 'online' ? 'Live' : W.status === 'offline' ? 'Offline' : 'Connecting') + '</span>' +
      (W.s && n ? '<span class="bk-muted bk-num bk-wn">' + icon('eye', 13) + n + '</span>' : '');
    var sub = [T.m.g, fmtDate(T.m.d), E.FMT_NAMES[T.m.f], plural(B.N, 'player')].filter(Boolean).join(' · ');
    fill('whead', (document.documentElement.classList.contains('cade-solo') ? '' : ib('home', 'back', 'Leave')) +
      '<div class="bk-ht is-static"><span class="bk-title">' + esc(T.m.t) + '</span><span class="bk-hsub">' + esc(sub) + '</span></div><div class="bk-tools">' + st + ib('wmore', 'more', 'More') + '</div>');
    fill('wfollow', followCard(B) + '<div class="bk-status">' + statusHtml(T, B, true) + '</div>');
    patchPane(T, B, wTab(), true);
  };
  function followCard(B) {
    var f = W.follow;
    if (f == null || !B.pi[f]) return '';
    var M = E.nextFor(B, f), place = E.placeOf(B, f), txt;
    if (M) {
      var opp = M.a === f ? E.sideLabel(B, M, 1) : E.sideLabel(B, M, 0);
      txt = (M.st === 'live' ? 'Playing now' : M.st === 'ready' ? 'Up now' : 'Next') + ': <b>' + esc(M.code) + '</b> vs ' + esc(opp) + ([M.time, M.court].filter(Boolean).length ? ' · ' + esc([M.time, M.court].filter(Boolean).join(' · ')) : '');
    } else if (place) txt = place === 1 ? 'Champion' : 'Finished ' + ['', '1st', '2nd', '3rd'][place];
    else txt = B.pi[f].out ? 'Withdrew' : 'No more matches';
    return '<div class="bk-follow"><span class="bk-fic">' + icon('star', 14) + '</span><span class="bk-fmain"><span class="bk-lab">Following ' + esc(B.pi[f].n) + '</span><span class="bk-ftxt">' + txt + '</span></span>' +
      (M ? '<button type="button" class="bk-ib" data-a="match" data-v="' + M.id + '" aria-label="Open that match">' + icon('chev', 16) + '</button>' : '') +
      '<button type="button" class="bk-ib" data-a="unfollow" aria-label="Stop following">' + icon('x', 16) + '</button></div>';
  }

  // ---------------------------------------------------------------- bracket view (SVG)
  var BW = 184, BH = 44, RH = 22, GAPY = 26, UNIT = BH + GAPY, COLW = BW + 52, PADX = 20, PADT = 50, SECGAP = 72;
  var measureCtx = null, measureCache = {};
  function textW(s) {
    if (measureCache[s] != null) return measureCache[s];
    if (!measureCtx) { measureCtx = document.createElement('canvas').getContext('2d'); measureCtx.font = '700 12px ' + bodyFont(); }
    if (Object.keys(measureCache).length > 4000) measureCache = {};
    return (measureCache[s] = measureCtx.measureText(s).width);
  }
  function bodyFont() { try { return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'; } catch (e) { return 'system-ui, sans-serif'; } }
  function fitText(s, max) {
    s = String(s);
    if (textW(s) <= max) return s;
    var lo = 0, hi = s.length;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (textW(s.slice(0, mid) + '…') <= max) lo = mid; else hi = mid - 1; }
    return s.slice(0, lo) + '…';
  }
  function layoutSig(B) {
    var ids = [];
    B.ms.forEach(function (M) { if (!M.sbye && M.sec !== 'G' && M.sec !== 'S') ids.push(M.id); });
    return B.f + ':' + B.N + ':' + ids.join(',');
  }
  function layout(B) {
    var L = { pos: {}, links: [], heads: [], titles: [], w: 0, h: 0, ids: [] };
    var main = B.secs.filter(function (S) { return S.k !== 'F'; }), y0 = PADT, maxCol = 0, many = main.length > 1;
    main.forEach(function (S) {
      var root = S.rounds[S.rounds.length - 1].ids[0], local = {}, cursor = 0, top = y0 + (many ? 24 : 0);
      function place(id) {
        var M = B.mi[id], ys = [];
        [M.sa, M.sb].forEach(function (src, side) {
          if (!src || !src.m || src.t !== 'w') return;
          var K = B.mi[src.m];
          if (!K || K.sec !== M.sec || K.sbye) return;
          place(K.id);
          ys.push(local[K.id]);
          L.links.push({ f: K.id, t: id, side: side });
        });
        local[id] = ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : (cursor++) * UNIT + BH / 2;
        L.ids.push(id);
      }
      place(root);
      var bottom = top + cursor * UNIT;
      Object.keys(local).forEach(function (id) {
        var M = B.mi[id], col = M.r - 1;
        maxCol = Math.max(maxCol, col);
        L.pos[id] = { x: PADX + col * COLW, y: top + local[id] - BH / 2, cy: top + local[id] };
      });
      if (S.third && B.mi[S.third]) {
        var F = L.pos[root], ty = F.y + UNIT * 1.5;
        L.pos[S.third] = { x: F.x, y: ty, cy: ty + BH / 2 };
        L.ids.push(S.third);
        bottom = Math.max(bottom, ty + BH + GAPY);
      }
      if (many) L.titles.push({ x: PADX, y: top - 44, t: S.title });
      S.rounds.forEach(function (R) {
        if (!R.ids.some(function (id) { return L.pos[id]; })) return;
        L.heads.push({ x: PADX + (R.r - 1) * COLW, y: top - 25, t: R.title });
      });
      y0 = bottom + SECGAP;
    });
    var F = B.secs.filter(function (S) { return S.k === 'F'; })[0];
    if (F) {
      var k = Math.round(Math.log(B.S) / Math.LN2), wf = 'W' + k + '-0', lf = k >= 2 ? 'L' + (2 * k - 2) + '-0' : null;
      var gx = PADX + (maxCol + 1) * COLW, cy = lf && L.pos[lf] ? (L.pos[wf].cy + L.pos[lf].cy) / 2 : L.pos[wf].cy;
      L.pos.GF1 = { x: gx, y: cy - BH / 2, cy: cy };
      L.ids.push('GF1');
      L.links.push({ f: wf, t: 'GF1', side: 0 });
      if (lf && L.pos[lf]) L.links.push({ f: lf, t: 'GF1', side: 1 });
      L.heads.push({ x: gx, y: PADT + (many ? 24 : 0) - 25, t: 'Grand final' });
      if (B.mi.GF2) {
        L.pos.GF2 = { x: gx + COLW, y: cy - BH / 2, cy: cy };
        L.ids.push('GF2');
        L.links.push({ f: 'GF1', t: 'GF2', side: 0, dash: 1 });
        L.heads.push({ x: gx + COLW, y: PADT + (many ? 24 : 0) - 25, t: 'If needed' });
      }
    }
    L.ids.forEach(function (id) { var p = L.pos[id]; L.w = Math.max(L.w, p.x + BW + PADX); L.h = Math.max(L.h, p.y + BH + PADX); });
    L.w = Math.max(L.w, 240); L.h = Math.max(L.h, 120);
    return L;
  }
  function linkPath(L, k) {
    var a = L.pos[k.f], b = L.pos[k.t];
    if (!a || !b) return '';
    var x1 = a.x + BW, y1 = a.cy, x2 = b.x, y2 = b.y + (k.side ? RH + RH / 2 : RH / 2), mx = x2 - 24;
    return 'M' + x1 + ' ' + y1 + 'H' + mx + 'V' + y2 + 'H' + x2;
  }
  function boxLabel(M) { return [M.code, M.time, M.court].filter(Boolean).join(' · '); }
  function sideScore(M, s) {
    if (M.st !== 'done') return '';
    var r = M.res;
    if (r.wo) return r.w === s ? 'w/o' : '';
    if (r.sa != null && r.sb != null) return String(s ? r.sb : r.sa);
    return r.w === s ? (r.ff ? 'ff' : '✓') : r.w === 2 ? '½' : '';
  }
  function boxInner(B, M) {
    var out = '<text class="bk-cd" x="1" y="-7">' + esc(boxLabel(M)) + '</text>' +
      '<rect class="bk-bg" width="' + BW + '" height="' + BH + '" rx="7"/><rect class="bk-tint" width="' + BW + '" height="' + BH + '" rx="7"/>' +
      '<rect class="bk-rw" data-s="0" x="1" y="1" width="' + (BW - 2) + '" height="' + (RH - 1) + '" rx="6"/><rect class="bk-rw" data-s="1" x="1" y="' + RH + '" width="' + (BW - 2) + '" height="' + (RH - 1) + '" rx="6"/>' +
      '<line class="bk-dv" x1="0" y1="' + RH + '" x2="' + BW + '" y2="' + RH + '"/>';
    for (var s = 0; s < 2; s++) {
      var pid = s ? M.b : M.a, y = s * RH + 15, nm = E.sideLabel(B, M, s), p = pid != null && pid >= 0 ? B.pi[pid] : null;
      var win = M.st === 'done' && M.res.w === s, lose = M.st === 'done' && M.res.w === 1 - s;
      var sc = sideScore(M, s), scw = sc ? textW(sc) + 10 : 0;
      out += '<text class="bk-sd" x="13" y="' + y + '">' + (p ? p.seed : '') + '</text>' +
        '<text class="bk-nm' + (win ? ' is-w' : '') + (lose ? ' is-l' : '') + (pid == null ? ' is-tbd' : '') + (p && p.out ? ' is-out' : '') + '" x="27" y="' + y + '">' + esc(fitText(nm, BW - 36 - scw)) + '</text>' +
        (sc ? '<text class="bk-sc' + (win ? ' is-w' : '') + '" x="' + (BW - 9) + '" y="' + y + '">' + esc(sc) + '</text>' : '');
    }
    if (M.st === 'live') out += '<g class="bk-lb"><rect x="' + (BW - 36) + '" y="-15" width="36" height="13" rx="6.5"/><text x="' + (BW - 18) + '" y="-5.5">LIVE</text></g>';
    return out;
  }
  function matchSig(B, M) {
    return [M.st, M.a, M.b, E.sideLabel(B, M, 0), E.sideLabel(B, M, 1), M.res ? [M.res.w, M.res.sa, M.res.sb, M.res.ff, M.res.wo].join(',') : '', M.time, M.court,
      M.a != null && M.a >= 0 && B.pi[M.a] ? B.pi[M.a].out : '', M.b != null && M.b >= 0 && B.pi[M.b] ? B.pi[M.b].out : ''].join('|');
  }
  function BView(host, o) {
    var self = this;
    this.o = o || {}; this.host = host; this.L = null; this.lsig = ''; this.sigs = {}; this.nodes = {}; this.hl = null;
    this.s = 1; this.tx = 0; this.ty = 0; this.fitMode = true; this.ptrs = {}; this.start = null; this.pinch = null; this.raf = 0; this.restored = o.view || null;
    this.firstFit = !this.restored; this.tap = null;
    host.innerHTML = '<div class="bk-vp" tabindex="0" role="application" aria-roledescription="bracket" aria-label="Bracket. Drag to pan, pinch or Ctrl+scroll to zoom, tap a match."><div class="bk-world"></div></div>' +
      '<div class="bk-zoom" role="group" aria-label="Zoom">' +
      '<button type="button" data-z="out" aria-label="Zoom out" title="Zoom out">' + icon('minus', 16) + '</button>' +
      '<button type="button" data-z="in" aria-label="Zoom in" title="Zoom in">' + icon('plus', 16) + '</button>' +
      '<button type="button" data-z="fit" aria-label="Fit the whole bracket" title="Fit (F)">' + icon('fit', 16) + '<span>Fit</span></button></div>';
    this.vp = host.querySelector('.bk-vp'); this.world = host.querySelector('.bk-world');
    this.h = {
      down: function (e) { self.down(e); }, move: function (e) { self.move(e); }, up: function (e) { self.up(e); },
      wheel: function (e) { self.wheel(e); }, key: function (e) { self.key(e); },
      // A tap opens on the click that follows it, so the sheet that opens can't take that click.
      click: function () {
        var t = self.tap;
        self.tap = null;
        if (!t || Date.now() - t.at > 1000) return;
        if (t.id && self.o.onTap) self.o.onTap(t.id); else if (!t.id && self.o.onBg) self.o.onBg();
      },
      zoom: function (e) { var b = e.target.closest('[data-z]'); if (!b) return; var z = b.getAttribute('data-z'); if (z === 'fit') self.fit(); else self.zoomAt(z === 'in' ? 1.25 : 0.8); }
    };
    this.vp.addEventListener('pointerdown', this.h.down);
    this.vp.addEventListener('pointermove', this.h.move);
    this.vp.addEventListener('pointerup', this.h.up);
    this.vp.addEventListener('pointercancel', this.h.up);
    this.vp.addEventListener('wheel', this.h.wheel, { passive: false });
    this.vp.addEventListener('keydown', this.h.key);
    this.vp.addEventListener('click', this.h.click);
    host.querySelector('.bk-zoom').addEventListener('click', this.h.zoom);
    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(function () { if (!self.L) return; if (self.fitMode) self.fit(true); else self.clamp(); self.paint(); });
      this.ro.observe(this.vp);
    }
  }
  BView.prototype.setData = function (B, hl) {
    var sig = layoutSig(B);
    if (sig !== this.lsig) {
      this.lsig = sig;
      this.L = layout(B);
      this.sigs = {}; this.nodes = {}; this.hl = undefined;
      var L = this.L, html = '<svg class="bk-svg" width="' + L.w + '" height="' + L.h + '" viewBox="0 0 ' + L.w + ' ' + L.h + '" xmlns="http://www.w3.org/2000/svg">';
      html += '<g class="bk-heads">' + L.titles.map(function (t) { return '<text class="bk-stitle" x="' + t.x + '" y="' + t.y + '">' + esc(t.t.toUpperCase()) + '</text>'; }).join('') +
        L.heads.map(function (h) { return '<text class="bk-head-t" x="' + h.x + '" y="' + h.y + '">' + esc(h.t.toUpperCase()) + '</text>'; }).join('') + '</g>';
      html += '<g class="bk-links">' + L.links.map(function (k, i) { return '<path data-l="' + i + '" class="bk-ln' + (k.dash ? ' is-dash' : '') + '" d="' + linkPath(L, k) + '"/>'; }).join('') + '</g><g class="bk-ms">';
      L.ids.forEach(function (id) { var p = L.pos[id]; html += '<g class="bk-m" data-m="' + id + '" transform="translate(' + p.x + ',' + p.y + ')"></g>'; });
      this.world.innerHTML = html + '</g></svg>';
      this.svg = this.world.firstChild;
      var self = this;
      [].forEach.call(this.world.querySelectorAll('.bk-m'), function (g) { self.nodes[g.getAttribute('data-m')] = g; });
      this.links = [].slice.call(this.world.querySelectorAll('.bk-ln'));
      this.world.style.width = L.w + 'px'; this.world.style.height = L.h + 'px';
      if (this.restored) { this.s = this.restored.s; this.tx = this.restored.tx; this.ty = this.restored.ty; this.fitMode = this.restored.fit; this.restored = null; if (this.fitMode) this.fit(true); else { this.clamp(); this.paint(); } }
      else this.fit(true, true);
    }
    var L2 = this.L, sigs = this.sigs, nodes = this.nodes;
    L2.ids.forEach(function (id) {
      var M = B.mi[id];
      if (!M) return;
      var s = matchSig(B, M);
      if (sigs[id] === s) return;
      sigs[id] = s;
      var g = nodes[id];
      g.innerHTML = boxInner(B, M);
      g.setAttribute('class', 'bk-m st-' + M.st + (M.elim && M.sec === 'L' ? ' is-lb' : ''));
      g.setAttribute('aria-label', M.code + ': ' + E.sideLabel(B, M, 0) + ' versus ' + E.sideLabel(B, M, 1) + (M.st === 'done' ? ', ' + E.scoreText(M) : ''));
      g.__hl = null;
    });
    this.highlight(B, hl);
  };
  BView.prototype.highlight = function (B, pid) {
    var L = this.L, nodes = this.nodes, on = {}, any = pid != null;
    this.svg.classList.toggle('has-hl', any);
    L.ids.forEach(function (id) {
      var M = B.mi[id], g = nodes[id], cls = '';
      if (any && M && (M.a === pid || M.b === pid)) { on[id] = 1; cls = M.a === pid ? 'a' : 'b'; }
      if (g.__hl === cls) return;
      g.__hl = cls;
      g.classList.toggle('is-path', !!cls);
      g.classList.toggle('hl-a', cls === 'a');
      g.classList.toggle('hl-b', cls === 'b');
    });
    this.links.forEach(function (p, i) { var k = L.links[i]; p.classList.toggle('is-path', !!(on[k.f] && on[k.t])); });
    if (any && pid !== this.hl && this.hl !== undefined) {
      var first = null;
      L.ids.forEach(function (id) { if (on[id] && !first && B.mi[id] && (B.mi[id].st === 'ready' || B.mi[id].st === 'live' || B.mi[id].st === 'wait')) first = id; });
      if (!first) L.ids.forEach(function (id) { if (on[id]) first = id; });
      if (first) this.reveal(first);
    }
    this.hl = pid;
  };
  BView.prototype.reveal = function (id) {
    var p = this.L.pos[id], r = this.vp.getBoundingClientRect();
    if (!p || !r.width) return;
    var x = p.x * this.s + this.tx, y = p.y * this.s + this.ty;
    if (x >= 0 && y >= 0 && x + BW * this.s <= r.width && y + BH * this.s <= r.height) return;
    if (this.s < 0.6) this.s = 0.8;
    this.s = Math.min(this.s, Math.max(0.3, (r.width - 24) / BW));
    this.tx = r.width / 2 - (p.x + BW / 2) * this.s;
    this.ty = r.height / 2 - p.cy * this.s;
    this.fitMode = false;
    this.clamp(); this.paint();
  };
  BView.prototype.fit = function (quiet, first) {
    var r = this.vp.getBoundingClientRect(), L = this.L;
    if (!L || !r.width || !r.height) return;
    first = first || this.firstFit;
    this.firstFit = false;
    var s = Math.min((r.width - 16) / L.w, (r.height - 16) / L.h, 1.1);
    if (first && s < 0.6) {   // too small to read whole (a phone, a big bracket): start readable at the top-left
      this.s = Math.max(0.75, Math.min(1, r.width / (COLW * 1.9)));
      this.tx = 8; this.ty = 40; this.fitMode = false;   // below the highlight / follow chip
    } else {
      this.s = Math.max(0.08, s);
      this.tx = (r.width - L.w * this.s) / 2; this.ty = Math.max(8, (r.height - L.h * this.s) / 2);
      this.fitMode = true;
    }
    this.paint();
  };
  BView.prototype.zoomAt = function (f, cx, cy) {
    var r = this.vp.getBoundingClientRect();
    if (cx == null) { cx = r.width / 2; cy = r.height / 2; }
    var ns = Math.max(0.08, Math.min(2.5, this.s * f));
    this.tx = cx - (cx - this.tx) * ns / this.s;
    this.ty = cy - (cy - this.ty) * ns / this.s;
    this.s = ns; this.fitMode = false;
    this.clamp(); this.paint();
  };
  BView.prototype.clamp = function () {
    var r = this.vp.getBoundingClientRect(), L = this.L;
    if (!L || !r.width) return;
    var w = L.w * this.s, h = L.h * this.s, m = 60;
    this.tx = Math.min(r.width - m, Math.max(m - w, this.tx));
    this.ty = Math.min(r.height - m, Math.max(m - h, this.ty));
  };
  BView.prototype.paint = function () {
    var self = this;
    if (this.raf) return;
    this.raf = requestAnimationFrame(function () {
      self.raf = 0;
      self.world.style.transform = 'translate(' + self.tx.toFixed(1) + 'px,' + self.ty.toFixed(1) + 'px) scale(' + self.s.toFixed(4) + ')';
      if (self.o.onView) self.o.onView({ s: self.s, tx: self.tx, ty: self.ty, fit: self.fitMode });
    });
  };
  BView.prototype.pt = function (e) { var r = this.vp.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  BView.prototype.down = function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.vp.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    this.ptrs[e.pointerId] = this.pt(e);
    var ids = Object.keys(this.ptrs);
    if (ids.length === 1) { var p = this.ptrs[e.pointerId]; this.start = { x: p.x, y: p.y, tx: this.tx, ty: this.ty, target: e.target, moved: false }; this.pinch = null; }
    else if (ids.length === 2) {
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s: this.s, tx: this.tx, ty: this.ty };
      if (this.start) this.start.moved = true;
    }
  };
  BView.prototype.move = function (e) {
    if (!this.ptrs[e.pointerId]) return;
    this.ptrs[e.pointerId] = this.pt(e);
    var ids = Object.keys(this.ptrs);
    if (ids.length >= 2 && this.pinch) {
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]], P = this.pinch;
      var d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var ns = Math.max(0.08, Math.min(2.5, P.s * d / P.d));
      this.tx = mx - (P.mx - P.tx) * ns / P.s; this.ty = my - (P.my - P.ty) * ns / P.s; this.s = ns;
      this.fitMode = false; this.clamp(); this.paint();
      e.preventDefault();
    } else if (ids.length === 1 && this.start) {
      var p = this.ptrs[e.pointerId], dx = p.x - this.start.x, dy = p.y - this.start.y;
      if (!this.start.moved && Math.abs(dx) + Math.abs(dy) > 6) { this.start.moved = true; this.vp.classList.add('is-drag'); }
      if (this.start.moved) { this.tx = this.start.tx + dx; this.ty = this.start.ty + dy; this.fitMode = false; this.clamp(); this.paint(); }
    }
  };
  BView.prototype.up = function (e) {
    if (!this.ptrs[e.pointerId]) return;
    delete this.ptrs[e.pointerId];
    var ids = Object.keys(this.ptrs);
    if (!ids.length) {
      var st = this.start;
      this.start = null; this.pinch = null;
      this.vp.classList.remove('is-drag');
      if (st && !st.moved && e.type === 'pointerup') {
        var g = st.target && st.target.closest ? st.target.closest('[data-m]') : null;
        this.tap = { id: g ? g.getAttribute('data-m') : null, at: Date.now() };
      } else this.tap = null;
    } else if (ids.length === 1) {
      var p = this.ptrs[ids[0]];
      this.start = { x: p.x, y: p.y, tx: this.tx, ty: this.ty, moved: true };
      this.pinch = null;
    }
  };
  BView.prototype.wheel = function (e) {
    e.preventDefault();
    var p = this.pt(e);
    if (e.ctrlKey || e.metaKey) this.zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), p.x, p.y);
    else { var k = e.deltaMode ? 30 : 1; this.tx -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; this.ty -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; this.fitMode = false; this.clamp(); this.paint(); }
  };
  BView.prototype.key = function (e) {
    var k = e.key, d = 60;
    if (k === 'ArrowLeft') this.tx += d; else if (k === 'ArrowRight') this.tx -= d; else if (k === 'ArrowUp') this.ty += d; else if (k === 'ArrowDown') this.ty -= d;
    else if (k === '+' || k === '=') { this.zoomAt(1.25); e.preventDefault(); return; } else if (k === '-' || k === '_') { this.zoomAt(0.8); e.preventDefault(); return; }
    else if (k === 'f' || k === 'F' || k === '0') { this.fit(); e.preventDefault(); return; }
    else return;
    e.preventDefault(); this.fitMode = false; this.clamp(); this.paint();
  };
  BView.prototype.destroy = function () {
    if (this.ro) this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    this.vp.removeEventListener('pointerdown', this.h.down);
    this.vp.removeEventListener('pointermove', this.h.move);
    this.vp.removeEventListener('pointerup', this.h.up);
    this.vp.removeEventListener('pointercancel', this.h.up);
    this.vp.removeEventListener('wheel', this.h.wheel);
    this.vp.removeEventListener('keydown', this.h.key);
    this.vp.removeEventListener('click', this.h.click);
    this.host.innerHTML = '';
  };

  // ---------------------------------------------------------------- virtual list
  function VList(scroller, host) {
    var self = this;
    this.sc = scroller; this.host = host; this.items = []; this.offs = []; this.live = {}; this.raf = 0; this.drag = null; this.dragS = null;
    this.onScroll = function () { if (!self.raf) self.raf = requestAnimationFrame(function () { self.raf = 0; self.draw(); }); };
    scroller.addEventListener('scroll', this.onScroll, { passive: true });
    this.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(this.onScroll) : null;
    if (this.ro) this.ro.observe(scroller);
    this.pd = function (e) { self.dragDown(e); };
    host.addEventListener('pointerdown', this.pd);
  }
  VList.prototype.set = function (items) {
    var y = 0;
    this.items = items;
    this.offs = items.map(function (it) { var o = y; y += it.h; return o; });
    this.total = y;
    this.host.style.height = y + 'px';
    this.index = {};
    var self = this;
    items.forEach(function (it, i) { self.index[it.k] = i; });
    this.draw();
  };
  VList.prototype.draw = function () {
    var sc = this.sc, host = this.host, items = this.items, offs = this.offs, n = items.length;
    var top = host.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    var a = sc.scrollTop - top - 400, b = sc.scrollTop - top + sc.clientHeight + 400;
    var lo = 0, hi = n - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (offs[mid] + items[mid].h <= a) lo = mid + 1; else hi = mid; }
    var want = {}, live = this.live;
    for (var i = lo; i < n && offs[i] < b; i++) {
      var it = items[i], el = live[it.k];
      want[it.k] = 1;
      if (!el) { el = document.createElement('div'); host.appendChild(el); live[it.k] = el; el.__sig = null; el.__top = null; }
      if (el.__sig !== it.sig) { el.className = 'bk-vr ' + (it.cls || ''); el.innerHTML = typeof it.html === 'function' ? it.html() : it.html; el.__sig = it.sig; }
      if (el.__top !== offs[i]) { el.style.transform = 'translateY(' + offs[i] + 'px)'; el.style.height = it.h + 'px'; el.__top = offs[i]; }
    }
    for (var k in live) if (!want[k] && !(this.dragS && this.dragS.k === k)) { live[k].remove(); delete live[k]; }
  };
  // Drag to reorder (players): press a grip, move, drop. Auto-scrolls near the edges.
  VList.prototype.dragDown = function (e) {
    var g = e.target.closest && e.target.closest('[data-grip]');
    if (!g || !this.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var row = g.closest('.bk-vr'), k = null;
    for (var key in this.live) if (this.live[key] === row) k = key;
    if (k == null) return;
    e.preventDefault();
    var self = this, from = this.index[k], y0 = e.clientY;
    this.dragS = { k: k, from: from, to: from, y0: y0, el: row, top: this.offs[from] };
    row.classList.add('is-dragging');
    var mark = document.createElement('div');
    mark.className = 'bk-dropmark';
    this.host.appendChild(mark);
    this.dragS.mark = mark;
    var scrollT = 0, lastY = y0;
    function at(y) {
      var D = self.dragS, r = self.sc.getBoundingClientRect();
      var top = self.host.getBoundingClientRect().top;
      var rel = y - top, h = self.items[D.from].h;
      D.to = Math.max(0, Math.min(self.items.length - 1, Math.round((rel - h / 2) / h)));
      D.el.style.transform = 'translateY(' + (D.top + (y - D.y0)) + 'px)';
      mark.style.transform = 'translateY(' + (self.offs[D.to] + (D.to > D.from ? h : 0) - 1) + 'px)';
      clearInterval(scrollT); scrollT = 0;
      var edge = y < r.top + 40 ? -1 : y > r.bottom - 40 ? 1 : 0;
      if (edge) scrollT = setInterval(function () { self.sc.scrollTop += edge * 12; D.top += 0; at(lastY); }, 30);
    }
    function mv(ev) { lastY = ev.clientY; at(ev.clientY); ev.preventDefault(); }
    function upF() {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', upF); document.removeEventListener('pointercancel', upF);
      clearInterval(scrollT);
      var D = self.dragS;
      self.dragS = null;
      mark.remove();
      D.el.classList.remove('is-dragging');
      D.el.__top = null;
      if (D.to !== D.from && self.drag) self.drag(D.from, D.to); else self.draw();
    }
    document.addEventListener('pointermove', mv, { passive: false });
    document.addEventListener('pointerup', upF);
    document.addEventListener('pointercancel', upF);
    at(y0);
  };
  VList.prototype.destroy = function () {
    this.sc.removeEventListener('scroll', this.onScroll);
    this.host.removeEventListener('pointerdown', this.pd);
    if (this.ro) this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    this.host.innerHTML = '';
    this.live = {};
  };

  // ---------------------------------------------------------------- sheets
  function openSheet(kind, data) {
    if (!U) return;
    U.sheetFocus = document.activeElement;
    U.sk = kind; U.sd = data || {};
    U.sheet.innerHTML = '';
    U.sheet.hidden = false; U.scrim.hidden = false;
    U.sheet.className = 'bk-sheet bk-sheet-' + kind;
    fillSheet(true);
    // a field on a desktop; on touch the sheet itself (no keyboard pops up), so Escape still works
    var f = fine() ? U.sheet.querySelector('[data-autofocus]') || U.sheet.querySelector('input:not([type=checkbox]), button') : U.sheet;
    if (f) setTimeout(function () { try { if (U && U.sheet.contains(f) || f === (U && U.sheet)) f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 0);
  }
  function closeSheet(quiet) {
    if (!U || !U.sk) return false;
    U.sk = ''; U.sd = null;
    U.sheet.hidden = true; U.scrim.hidden = true; U.sheet.innerHTML = ''; U.sheet.__h = '';
    var f = U.sheetFocus;
    U.sheetFocus = null;
    if (!quiet && f && f.isConnected) { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    return true;
  }
  function fillSheet(first) {
    if (!U || !U.sk) return;
    var f = SHEET[U.sk];
    if (!f) { closeSheet(); return; }
    var html = f(U.sd);
    if (html == null) { closeSheet(); return; }
    if (!first && U.sheet.__h === html) return;
    var ae = document.activeElement;
    if (!first && U.sheet.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.type !== 'checkbox') {
      // don't rebuild under a field being typed in: patch only the live parts
      var parts = U.sheet.querySelectorAll('[data-sp]'), tmp = document.createElement('div');
      tmp.innerHTML = html;
      [].forEach.call(parts, function (p) { var n = tmp.querySelector('[data-sp="' + p.getAttribute('data-sp') + '"]'); if (n && n.innerHTML !== p.innerHTML) p.innerHTML = n.innerHTML; });
      return;
    }
    var had = U.sheet.contains(ae), sel = had ? focusSel(ae) : null;
    U.sheet.__h = html;
    U.sheet.innerHTML = '<div class="bk-sgrip" aria-hidden="true"></div>' + html;
    if (had) { var g = sel && U.sheet.querySelector(sel); try { (g || U.sheet).focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  // a selector for the same control after a re-render (data-a / data-in, and data-v)
  function focusSel(el) {
    var k = el.getAttribute('data-a') != null ? 'data-a' : el.getAttribute('data-in') != null ? 'data-in' : null;
    if (!k) return null;
    return '[' + k + '="' + el.getAttribute(k) + '"]' + (el.getAttribute('data-v') != null ? '[data-v="' + el.getAttribute('data-v') + '"]' : '');
  }
  function sheetHead(title, sub) {
    return '<div class="bk-shd"><div class="bk-shtxt"><div class="bk-h3">' + title + '</div>' + (sub ? '<div class="bk-hsub">' + sub + '</div>' : '') + '</div>' + ib('close', 'x', 'Close') + '</div>';
  }
  var SHEET = {};
  function sheetB() { return U.mode === 'watch' ? (W && W.B) : getB(getT(U.tid)); }
  function sheetT() { return U.mode === 'watch' ? (W && W.T) : getT(U.tid); }

  // ---- result entry
  function onMatchTap(mid, spectator) {
    var B = spectator ? W.B : getB(getT(U.tid)), M = B && B.mi[mid];
    if (!M || M.sbye) return;
    openSheet(spectator ? 'wmatch' : 'result', { mid: mid, sa: null, sb: null, conf: null });
  }
  function bgTap(spectator) {
    // tap outside a match: let go of the highlight
    if (spectator) { if (W && W.follow != null) return; }
    else if (U.hl[U.tid] != null) { delete U.hl[U.tid]; refresh(); }
  }
  function scoreInputs(M, d, disabled) {
    function val(s) { var v = s ? d.sb : d.sa; if (v != null) return v; if (M.res && M.res.sa != null && !M.res.wo) return s ? M.res.sb : M.res.sa; return ''; }
    return '<div class="bk-rgrid">' + [0, 1].map(function (s) {
      return '<span class="bk-rname bk-trunc">' + esc(E.sideLabel(sheetB(), M, s)) + '</span>' +
        '<input class="bk-in bk-in-sc" type="number" inputmode="numeric" min="0" step="1" data-in="sc" data-v="' + s + '"' + (s === 0 ? ' data-autofocus' : '') + ' value="' + esc(val(s)) + '" aria-label="Score for ' + esc(E.sideLabel(sheetB(), M, s)) + '"' + (disabled ? ' disabled' : '') + '>' +
        '<button type="button" class="bk-btn bk-win' + (M.st === 'done' && M.res.w === s ? ' is-on' : '') + '" data-a="win" data-v="' + (s ? 'b' : 'a') + '"' + (disabled ? ' disabled' : '') + '>' + icon('check', 14) + '<span>Won</span></button>';
    }).join('') + '</div>';
  }
  SHEET.result = function (d) {
    var T = getT(U.tid), B = getB(T), M = B && B.mi[d.mid];
    if (!M) return null;
    var head = sheetHead(esc(M.code) + ' <span class="bk-muted">· ' + esc(M.rt) + '</span>', M.st === 'done' ? 'Result: ' + esc(E.scoreText(M) === 'won' ? E.nameOf(B, M.win) + ' won' : E.scoreText(M)) : M.st === 'wait' ? 'Waiting for ' + esc(E.sideLabel(B, M, 0)) + ' and ' + esc(E.sideLabel(B, M, 1)) : M.st === 'skip' ? 'Not needed — the winners-bracket champion won the grand final' : '');
    var playable = M.st === 'ready' || M.st === 'live' || M.st === 'done';
    var autoWo = M.st === 'done' && M.res.wo;
    var body = '';
    if (playable && !autoWo) {
      body += scoreInputs(M, d, false) +
        '<div class="bk-row bk-row-wrap">' + (!M.elim ? btn('win', 'Draw', { cls: 'bk-small' + (M.st === 'done' && M.res.w === 2 ? ' is-on' : ''), v: 'd' }) : '') +
        '<label class="bk-check"><input type="checkbox" data-in="ff"' + ((d.ff != null ? d.ff : M.res && M.res.ff) ? ' checked' : '') + '><span>Won by forfeit</span></label><span class="bk-sp"></span>' +
        btn('saveres', 'Save', { cls: 'bk-primary', icon: 'check' }) + '</div>' +
        '<p class="bk-hint">Tap “Won” for a winner-only result, or enter both scores and save.' + (M.elim ? '' : ' Equal scores are a draw.') + '</p>';
    } else if (autoWo) body += '<p class="bk-note">A walkover: ' + esc(E.nameOf(B, M.lose)) + ' withdrew. Reinstate them in Players to play it.</p>';
    if (d.conf) {
      body += '<div class="bk-warn" data-sp="warn"><b>This changes later matches.</b> ' + esc(d.conf.ids.map(function (id) { return B.mi[id] ? B.mi[id].code : id; }).join(', ')) +
        (d.conf.ids.length === 1 ? ' already has a result that' : ' already have results that') + ' no longer fit' + (d.conf.ids.length === 1 ? 's' : '') + ' and will be cleared. Undo brings everything back.' +
        '<div class="bk-row">' + btn('cancelconf', 'Keep as is', { cls: 'bk-small' }) + '<span class="bk-sp"></span>' + btn('confirm', 'Save and clear ' + d.conf.ids.length, { cls: 'bk-danger bk-small' }) + '</div></div>';
    }
    // schedule
    if (M.st !== 'skip') {
      body += '<div class="bk-row bk-row-wrap bk-sched"><label class="bk-field"><span class="bk-lab">Time</span><input class="bk-in bk-in-t" type="time" data-in="time" value="' + esc(M.time) + '"></label>' +
        '<label class="bk-field bk-grow"><span class="bk-lab">Court or table</span><input class="bk-in" data-in="court" maxlength="24" placeholder="Court 1" value="' + esc(M.court) + '"></label>' +
        (M.st === 'ready' || M.st === 'live' ? toggle('live', M.st === 'live', 'In progress') : '') + '</div>';
    }
    var foot = '<div class="bk-row bk-row-wrap bk-sfoot">';
    [0, 1].forEach(function (s) { var pid = s ? M.b : M.a; if (pid != null && pid >= 0) foot += btn('hlp', 'Path of ' + esc(fitText(E.nameOf(B, pid), 90)), { cls: 'bk-small bk-quiet', icon: 'eye', v: pid }); });
    if (M.st === 'done' && !autoWo) foot += '<span class="bk-sp"></span>' + btn('clearres', U.armed === 'clear:' + M.id ? 'Tap again to clear' : 'Clear result', { cls: 'bk-small' + (U.armed === 'clear:' + M.id ? ' is-armed' : ''), icon: 'trash' });
    return head + '<div class="bk-sbody">' + body + foot + '</div></div>';
  };
  function readScores() {
    var a = U.sheet.querySelector('[data-in="sc"][data-v="0"]'), b = U.sheet.querySelector('[data-in="sc"][data-v="1"]');
    var sa = a && a.value !== '' ? +a.value : null, sb = b && b.value !== '' ? +b.value : null;
    return { sa: sa != null && isFinite(sa) ? sa : null, sb: sb != null && isFinite(sb) ? sb : null };
  }
  function saveResult(w) {
    var T = getT(U.tid), B = getB(T), d = U.sd, M = B.mi[d.mid];
    if (!M || (M.st !== 'ready' && M.st !== 'live' && M.st !== 'done')) return;
    var sc = readScores(), ffEl = U.sheet.querySelector('[data-in="ff"]'), ff = !!(ffEl && ffEl.checked);
    if (sc.sa == null || sc.sb == null) { sc.sa = sc.sb = null; }
    if (!w) {
      if (sc.sa == null) { toast('Enter both scores, or tap who won'); return; }
      w = sc.sa > sc.sb ? 'a' : sc.sb > sc.sa ? 'b' : 'd';
      if (w === 'd' && M.elim) { toast('A knockout match needs a winner — tap who won'); return; }
    } else if (sc.sa != null) {
      // scores that contradict the tapped winner: keep the tap, drop the scores
      if ((w === 'a' && sc.sa < sc.sb) || (w === 'b' && sc.sb < sc.sa) || (w === 'd' && sc.sa !== sc.sb)) { sc.sa = sc.sb = null; }
    }
    var patch = E.resultPatch(B, M.id, { w: w, sa: sc.sa, sb: sc.sb, ff: ff });
    if (!patch) { toast('That result doesn’t fit this match'); return; }
    var s = schedPatchFromSheet(M, true);
    if (s) patch.s = s;
    commitResult(T, patch, M, 'result ' + M.code);
  }
  function commitResult(T, patch, M, label, confirmed) {
    var inv = E.impact(T, patch);
    if (inv.length && !confirmed) { U.sd.conf = { patch: patch, ids: inv, label: label }; fillSheet(); return; }
    if (inv.length) E.clearPatch(inv, patch);
    edit(T, patch, label);
    closeSheet();
    var B = getB(T), N = B.mi[M.id];
    if (B.done && B.champ != null) toast('🏆 ' + E.nameOf(B, B.champ) + ' wins ' + T.m.t, 'success', 3500);
    else if (N && N.st === 'done' && N.elim && N.win != null) {
      var next = B.ms.filter(function (X) { return (X.a === N.win || X.b === N.win) && (X.st === 'ready' || X.st === 'wait' || X.st === 'live'); })[0];
      toast(E.nameOf(B, N.win) + (next ? ' advances to ' + next.code : ' wins') + (inv.length ? ' · ' + plural(inv.length, 'later result') + ' cleared' : ''), 'success', 2200);
    } else if (inv.length) toast(plural(inv.length, 'later result') + ' cleared — undo brings them back', 'info', 2200);
  }
  function schedPatchFromSheet(M, resultSaved) {
    var t = U.sheet.querySelector('[data-in="time"]'), c = U.sheet.querySelector('[data-in="court"]'), l = U.sheet.querySelector('[data-in="live"]');
    if (!t && !c) return null;
    var time = t ? t.value : M.time, court = c ? c.value.trim().slice(0, 24) : M.court, live = resultSaved ? 0 : (l ? (l.checked ? 1 : 0) : (M.live ? 1 : 0));
    if (time === M.time && court === M.court && !!live === !!M.live) return null;
    var s = {};
    s[M.id] = time || court || live ? [time, court, live] : null;
    return s;
  }
  function saveSched() {
    var T = getT(U.tid), B = getB(T), M = B.mi[U.sd.mid];
    if (!M) return;
    var s = schedPatchFromSheet(M, false);
    if (s) edit(T, { s: s }, 'schedule ' + M.code);
  }

  // ---- spectator match sheet: details, follow, report a score
  SHEET.wmatch = function (d) {
    var B = W && W.B, M = B && B.mi[d.mid];
    if (!M) return null;
    var head = sheetHead(esc(M.code) + ' <span class="bk-muted">· ' + esc(M.rt) + '</span>', esc([M.time, M.court].filter(Boolean).join(' · ')));
    var body = '<div class="bk-wsides">' + [0, 1].map(function (s) {
      var pid = s ? M.b : M.a, win = M.st === 'done' && M.res.w === s;
      return '<div class="bk-wside' + (win ? ' is-w' : '') + '"><span class="bk-trunc">' + esc(E.sideLabel(B, M, s)) + '</span><span class="bk-num">' + esc(sideScore(M, s)) + '</span>' +
        (pid != null && pid >= 0 ? '<button type="button" class="bk-btn bk-small' + (W.follow === pid ? ' is-on' : '') + '" data-a="follow" data-v="' + pid + '">' + icon('star', 14) + '<span>' + (W.follow === pid ? 'Following' : 'Follow') + '</span></button>' : '') + '</div>';
    }).join('') + '</div>';
    body += '<p class="bk-hint">' + (M.st === 'live' ? 'In progress.' : M.st === 'ready' ? 'Up now.' : M.st === 'done' ? (M.res.wo ? 'A walkover.' : 'Final.') : M.st === 'skip' ? 'Not needed.' : 'Waiting for earlier matches.') + '</p>';
    var canRep = W.live && W.s && !W.ended && W.V && W.V.rep && (M.st === 'ready' || M.st === 'live');
    if (canRep) {
      var sent = W.sent[M.id];
      body += '<div class="bk-rep"><div class="bk-lab">Report the score</div>' + (sent ? '<p class="bk-note" data-sp="repst">' + esc(sent) + '</p>' : '') +
        scoreInputs(M, d, false) + '<div class="bk-row bk-row-wrap">' + (!M.elim ? btn('win', 'Draw', { cls: 'bk-small', v: 'd' }) : '') +
        '<input class="bk-in bk-grow" data-in="by" maxlength="24" placeholder="Your name (optional)" value="' + esc(sget('cade-brackets-by', '') || '') + '" aria-label="Your name (optional)">' +
        btn('sendrep', 'Send', { cls: 'bk-primary', icon: 'check' }) + '</div><p class="bk-hint">The organizer sees your report and confirms it.</p></div>';
    } else if (W.live && W.V && !W.V.rep && (M.st === 'ready' || M.st === 'live')) body += '<p class="bk-hint">Score reports are off for this tournament.</p>';
    return head + '<div class="bk-sbody">' + body + '</div>';
  };
  function sendReport(w) {
    var B = W.B, M = B.mi[U.sd.mid];
    if (!M || !W.s) return;
    var sc = readScores();
    if (!w) {
      if (sc.sa == null || sc.sb == null) { toast('Enter both scores, or tap who won'); return; }
      w = sc.sa > sc.sb ? 'a' : sc.sb > sc.sa ? 'b' : 'd';
      if (w === 'd' && M.elim) { toast('A knockout match needs a winner — tap who won'); return; }
    }
    var byEl = U.sheet.querySelector('[data-in="by"]'), by = byEl ? byEl.value.trim().slice(0, 24) : '';
    if (by) sset('cade-brackets-by', by);
    var mid = M.id;
    W.sent[mid] = 'Sending…';
    fillSheet();
    W.s.intent('report', { m: mid, a: M.a, b: M.b, sa: sc.sa, sb: sc.sb, w: w, by: by }).then(function (r) {
      if (!W) return;
      var why = { 'reports off': 'Score reports are off.', 'already done': 'That match already has a result.', 'not ready': 'That match isn’t ready yet.', 'players changed': 'The players in that match changed.', timeout: 'Not confirmed yet — it goes through when the organizer is online.' };
      W.sent[mid] = r.ok ? 'Sent — the organizer will confirm it.' : (why[r.why] || 'Couldn’t send that (' + r.why + ').');
      toast(W.sent[mid], r.ok ? 'success' : 'error', 3000);
      if (U && U.sk === 'wmatch') fillSheet();
    });
  }

  // ---- details & settings
  SHEET.details = function () {
    var T = getT(U.tid), B = getB(T), st = E.started(T), o = T.m.o, f = T.m.f;
    var opts = '';
    if (f === 'se') opts = toggle('d.third', o.third, 'Third-place match');
    else if (f === 'de') opts = toggle('d.reset', o.reset, 'Grand final reset', st ? 'Can be changed until the grand final is played' : '');
    else if (f === 'rr') opts = '<div class="bk-field"><span class="bk-lab">Points for a win · draw · loss</span><div class="bk-row bk-pts">' + [0, 1, 2].map(function (i) { return '<input class="bk-in bk-in-s" type="number" inputmode="decimal" step="0.5" data-in="d.pts" data-v="' + i + '" value="' + esc(o.pts[i]) + '" aria-label="' + ['Win', 'Draw', 'Loss'][i] + ' points">'; }).join('') + '</div></div>' +
      (!st ? '<div class="bk-row bk-row-wrap"><div class="bk-field"><span class="bk-lab">Legs</span>' + seg('d.legs', [[1, 'Single'], [2, 'Double']], o.legs) + '</div><div class="bk-field"><span class="bk-lab">Groups</span>' + stepper('d.groups', o.groups, 1, Math.max(1, Math.floor(B.N / 2)), 'Groups') + '</div></div>' : '') +
      '<div class="bk-field"><span class="bk-lab">To the playoff, per group</span>' + stepper('d.adv', o.adv, 0, 8, 'Advancing per group') + '</div>' + (o.adv ? toggle('d.third', o.third, 'Playoff third-place match') : '');
    else opts = '<div class="bk-field"><span class="bk-lab">Rounds</span>' + stepper('d.rounds', o.rounds, Math.max(1, B.swiss.rounds.length), 30, 'Rounds') + '</div>' +
      '<div class="bk-field"><span class="bk-lab">Points for a win · draw · loss</span><div class="bk-row bk-pts">' + [0, 1, 2].map(function (i) { return '<input class="bk-in bk-in-s" type="number" inputmode="decimal" step="0.5" data-in="d.pts" data-v="' + i + '" value="' + esc(o.pts[i]) + '" aria-label="' + ['Win', 'Draw', 'Loss'][i] + ' points">'; }).join('') + '</div></div>';
    return sheetHead('Details', esc(E.FMT_NAMES[f]) + (st ? ' · in progress' : '')) + '<div class="bk-sbody bk-stack">' +
      '<label class="bk-field"><span class="bk-lab">Title</span><input class="bk-in" data-in="d.t" maxlength="80" value="' + esc(T.m.t) + '"></label>' +
      '<div class="bk-row bk-row-wrap"><label class="bk-field bk-grow"><span class="bk-lab">Game or sport</span><input class="bk-in" data-in="d.g" maxlength="60" value="' + esc(T.m.g) + '"></label>' +
      '<label class="bk-field"><span class="bk-lab">Date</span><input class="bk-in" type="date" data-in="d.d" value="' + esc(T.m.d) + '"></label></div>' +
      opts + toggle('d.rep', !!T.m.rep, 'Viewers can report scores', 'On the live link; you approve each report') +
      '<div class="bk-row bk-row-wrap bk-sfoot">' + btn('archive', T.m.a ? 'Unarchive' : 'Archive', { cls: 'bk-small', icon: 'archive' }) + '<span class="bk-sp"></span>' +
      btn('delete', U.armed === 'delete' ? 'Tap again to delete' : 'Delete', { cls: 'bk-small bk-danger-q' + (U.armed === 'delete' ? ' is-armed' : ''), icon: 'trash' }) + '</div></div>';
  };
  function setMeta(T, changes, label) {
    var m = {};
    for (var k in changes) m[k] = changes[k];
    if (changes.o) { var o = {}; for (var x in T.m.o) o[x] = T.m.o[x]; for (x in changes.o) o[x] = changes.o[x]; m.o = o; }
    edit(T, { m: m }, label || 'details');
  }

  // ---- live sharing
  SHEET.share = function () {
    var T = getT(U.tid), x = HOSTS[T.id], h = PN ? PN.hosting() : { can: false, why: 'no-sync' };
    var head = sheetHead('Share', esc(T.m.t));
    var body = '';
    if (x) {
      var ws = watchers(x), reps = reportsOf(T.id), B = getB(T);
      var link = linkOf(x.party);
      body += '<div class="bk-livebox"><div class="bk-row"><span class="bk-chip is-live' + (x.status === 'online' ? '' : ' is-off') + '"><span class="bk-dot"></span>' + (x.status === 'online' ? 'Live' : x.status === 'offline' ? 'Offline' : 'Connecting') + '</span>' +
        '<span class="bk-num" data-sp="wcount">' + plural(ws.length, 'viewer') + ' watching</span>' + (x.party.db === 'local' ? '<span class="bk-chip">This device</span>' : '') + '</div>' +
        '<div class="bk-row"><input class="bk-in bk-linkin" readonly value="' + esc(link) + '" aria-label="Live link">' + ib('copylink', 'copy', 'Copy the link') + (navigator.share ? ib('sharelink', 'link', 'Share the link') : '') + '</div>' +
        '<p class="bk-hint">' + (x.party.db === 'local' ? 'Open the link in other tabs of this browser to watch.' : 'Anyone with the link sees the bracket and schedule update live — no app or name needed. The link carries its own key; ratings and your other tournaments are never shared.') + '</p>' +
        (ws.length ? '<div class="bk-wl" data-sp="wl">' + ws.map(function (p) { return '<span class="bk-chip">' + icon('eye', 12) + esc(p.name) + '</span>'; }).join('') + '</div>' : '') + '</div>' +
        toggle('d.rep', !!T.m.rep, 'Viewers can report scores', 'You approve each report before it counts');
      body += '<div class="bk-stack" data-sp="reps">';
      if (reps.length) {
        body += '<div class="bk-lab">Score reports</div><ul class="bk-reps">' + reps.map(function (r) {
          var M = B.mi[r.m], ok = M && (M.st === 'ready' || M.st === 'live') && M.a === r.a && M.b === r.b;
          var sc = r.sa != null && r.sb != null ? r.sa + '–' + r.sb : r.w === 'd' ? 'draw' : (r.w === 'a' ? E.nameOf(B, r.a) : E.nameOf(B, r.b)) + ' won';
          return '<li class="bk-repi' + (ok ? '' : ' is-stale') + '"><div class="bk-repm"><span class="bk-lab">' + esc(M ? M.code : r.m) + ' · from ' + esc(r.by) + '</span>' +
            '<span class="bk-trunc">' + esc(E.nameOf(B, r.a)) + ' v ' + esc(E.nameOf(B, r.b)) + ' · <b>' + esc(sc) + '</b></span>' + (ok ? '' : '<span class="bk-hint">No longer fits this match</span>') + '</div>' +
            (ok ? btn('approve', 'Approve', { cls: 'bk-small bk-primary', v: r.k }) : '') + ib('dismiss', 'x', 'Dismiss', { v: r.k, sz: 14 }) + '</li>';
        }).join('') + '</ul>';
      }
      body += '</div>';
      body += '<div class="bk-row bk-sfoot"><span class="bk-hint">Closing Brackets pauses the live view until you open it again.</span><span class="bk-sp"></span>' +
        btn('stoplive', U.armed === 'stop' ? 'Tap again to stop' : 'Stop sharing', { cls: 'bk-small bk-danger-q' + (U.armed === 'stop' ? ' is-armed' : '') }) + '</div>';
    } else if (liveMap()[T.id] && PN && (function (lp) { return lp && PN.inUse(lp, PN.HOST); })(PN.decodeLink(liveMap()[T.id], GAME))) {
      body += '<div class="bk-note">This tournament is being shared live from another tab of this browser. Manage the live link there.</div>';
    } else {
      if (h.can) body += '<p class="bk-sub">A live link shows the bracket, schedule and standings on anyone’s phone and updates as you enter results. Viewers can follow a player and, if you allow it, report scores for you to approve.</p>' +
        btn('golive', 'Share live', { cls: 'bk-primary bk-wide', icon: 'live' }) + toggle('d.rep', !!T.m.rep, 'Viewers can report scores', 'You approve each report');
      else body += '<div class="bk-note"><b>Live sharing uses Sync.</b> The live bracket travels through your own Sync database, sealed with a key that only the link carries — turn Sync on to share it (Settings → Devices &amp; sync). Until then you can try it in other tabs of this browser, or share a snapshot below.</div>' +
        btn('golocal', 'Try it on this device', { cls: 'bk-wide', icon: 'live' });
    }
    body += '<div class="bk-lab bk-mt">Snapshot (works offline)</div><p class="bk-hint">A read-only link of the bracket as it is now — no Sync needed. Paste it in a chat or open it on any device.</p>' +
      '<div class="bk-row bk-row-wrap">' + btn('copycode', 'Copy snapshot link', { cls: 'bk-small', icon: 'link' }) + btn('copymd', 'Copy Markdown', { cls: 'bk-small', icon: 'code' }) + '</div>';
    return head + '<div class="bk-sbody bk-stack">' + body + '</div>';
  };
  function approveReport(k) {
    var T = getT(U.tid), list = reportsOf(T.id), r = list.filter(function (x) { return x.k === k; })[0];
    if (!r) return;
    var B = getB(T), M = B.mi[r.m];
    setReports(T.id, list.filter(function (x) { return x.k !== k; }));
    if (!M || (M.st !== 'ready' && M.st !== 'live') || M.a !== r.a || M.b !== r.b) { toast('That report no longer fits the match'); fillSheet(); return; }
    var p = E.resultPatch(B, M.id, { w: r.w, sa: r.sa, sb: r.sb });
    if (!p) { toast('That report doesn’t fit the match'); fillSheet(); return; }
    if (M.live) { p.s = {}; p.s[M.id] = M.time || M.court ? [M.time, M.court, 0] : null; }
    edit(T, p, 'report ' + M.code);
    toast('Approved — ' + M.code, 'success', 1800);
    fillSheet();
  }

  // ---- export
  SHEET.export = function () {
    var T = getT(U.tid), B = getB(T), bracketish = B.secs.length > 0, pref = uiPrefs().md || 'tree';
    return sheetHead('Export', esc(T.m.t)) + '<div class="bk-sbody bk-stack">' +
      '<div class="bk-lab">Markdown</div>' +
      (bracketish ? '<div class="bk-field"><span class="bk-lab">Bracket as</span>' + seg('md', [['tree', 'ASCII tree'], ['table', 'Results table']], pref) + '</div>' : '') +
      '<div class="bk-row bk-row-wrap">' + (solo() ? '' : btn('insertmd', 'Insert into the note', { cls: 'bk-primary', icon: 'note' })) + btn('copymd', 'Copy', { icon: 'copy', cls: solo() ? 'bk-primary' : '' }) + '</div>' +
      '<div class="bk-lab bk-mt">Files</div><div class="bk-row bk-row-wrap">' + btn('csv', 'Matches CSV', { cls: 'bk-small', icon: 'table' }) +
      btn('png', bracketish ? 'Bracket PNG' : 'Standings PNG', { cls: 'bk-small', icon: 'image' }) + (solo() ? '' : btn('pngnote', 'PNG into the note', { cls: 'bk-small', icon: 'note' })) +
      btn('json1', 'JSON backup', { cls: 'bk-small', icon: 'download' }) + '</div>' +
      '<div class="bk-lab bk-mt">Snapshot</div><div class="bk-row bk-row-wrap">' + btn('copycode', 'Copy snapshot link', { cls: 'bk-small', icon: 'link' }) + btn('copycodeonly', 'Copy share code', { cls: 'bk-small', icon: 'copy' }) + '</div>' +
      '<p class="bk-hint">A snapshot link opens a read-only copy of this tournament as it is now, on any device, without Sync.</p></div>';
  };
  function mdNow(T) { var B = getB(T); return E.markdown(T, B, { bracket: uiPrefs().md || 'tree' }); }
  function insertIntoNote(text) {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('No note is open', 'error'); return false; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error'); return false; }
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var ins = (line.text.trim() ? '\n\n' : '') + text + '\n';
    var at = line.text.trim() ? line.to : line.from;
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input.brackets' });
    return true;
  }
  function shareLink(T) { return E.encodeShare(E.publicView(T)).then(function (code) { return { code: code, link: location.origin + location.pathname + '?widget=' + GAME + '#bk=' + code }; }); }

  // PNG: the bracket from the same layout, drawn on a canvas in the theme's colors.
  function cssVar(name, fb) { try { var v = getComputedStyle(U.el).getPropertyValue(name).trim(); return v || fb; } catch (e) { return fb; } }
  function paintBox(ctx, B, M, p, C) {
    var x = p.x, y = p.y, st = M.st;
    ctx.fillStyle = C.surface; rr(ctx, x, y, BW, BH, 7); ctx.fill();
    var tint = st === 'done' ? C.doneBg : st === 'live' ? C.liveBg : st === 'ready' ? C.upBg : null;
    if (tint) { ctx.fillStyle = tint; rr(ctx, x, y, BW, BH, 7); ctx.fill(); }
    ctx.strokeStyle = st === 'done' ? C.doneBd : st === 'live' ? C.liveBd : st === 'ready' ? C.upBd : C.border; ctx.lineWidth = 1;
    rr(ctx, x + 0.5, y + 0.5, BW - 1, BH - 1, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + RH + 0.5); ctx.lineTo(x + BW, y + RH + 0.5); ctx.strokeStyle = C.border; ctx.stroke();
    ctx.fillStyle = C.muted; ctx.font = '600 9px ' + C.font; ctx.textAlign = 'left';
    ctx.fillText(boxLabel(M), x + 1, y - 7);
    for (var s = 0; s < 2; s++) {
      var pid = s ? M.b : M.a, ty = y + s * RH + 15, pp = pid != null && pid >= 0 ? B.pi[pid] : null;
      var win = st === 'done' && M.res.w === s, sc = sideScore(M, s);
      ctx.fillStyle = C.faint; ctx.font = '600 9px ' + C.font; ctx.textAlign = 'center';
      ctx.fillText(pp ? String(pp.seed) : '', x + 13, ty);
      ctx.textAlign = 'right'; ctx.font = (win ? '700 ' : '500 ') + '12px ' + C.font; ctx.fillStyle = win ? C.text : C.muted;
      if (sc) ctx.fillText(sc, x + BW - 9, ty);
      var scw = sc ? ctx.measureText(sc).width + 10 : 0;
      ctx.textAlign = 'left'; ctx.fillStyle = pid == null ? C.faint : st === 'done' && !win ? C.muted : C.text;
      ctx.fillText(fitText(E.sideLabel(B, M, s), BW - 36 - scw), x + 27, ty);
    }
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function themeColors() {
    return { surface: cssVar('--surface', '#fff'), text: cssVar('--text', '#1c1917'), muted: cssVar('--text-muted', '#78716c'), faint: cssVar('--text-faint', '#a8a29e'), border: cssVar('--border', '#e2e0dc'),
      accent: cssVar('--accent', '#0f9598'), doneBg: cssVar('--ws-green-bg', 'rgba(34,197,94,.1)'), doneBd: cssVar('--ws-green-bd', 'rgba(34,197,94,.35)'),
      liveBg: cssVar('--ws-amber-bg', 'rgba(245,158,11,.12)'), liveBd: cssVar('--ws-amber-bd', 'rgba(245,158,11,.35)'), upBg: cssVar('--ws-blue-bg', 'rgba(14,165,233,.1)'), upBd: cssVar('--ws-blue-bd', 'rgba(14,165,233,.35)'), font: bodyFont() };
  }
  function exportCanvas(T) {
    var B = getB(T), C = themeColors(), head = 64, cv = document.createElement('canvas'), ctx, scale = 2, W2, H2;
    if (B.secs.length) {
      var L = layout(B);
      W2 = Math.max(L.w, 420); H2 = L.h + head;
      while ((W2 * scale > 9000 || H2 * scale > 14000) && scale > 0.5) scale /= 1.5;
      cv.width = Math.ceil(W2 * scale); cv.height = Math.ceil(H2 * scale);
      ctx = cv.getContext('2d'); ctx.scale(scale, scale);
      ctx.fillStyle = C.surface; ctx.fillRect(0, 0, W2, H2);
      pngTitle(ctx, T, B, C);
      ctx.translate(0, head);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.25;
      L.links.forEach(function (k) {
        var a = L.pos[k.f], b = L.pos[k.t];
        if (!a || !b) return;
        var x2 = b.x, y2 = b.y + (k.side ? RH + RH / 2 : RH / 2), mx = x2 - 24;
        ctx.setLineDash(k.dash ? [4, 4] : []);
        ctx.beginPath(); ctx.moveTo(a.x + BW, a.cy); ctx.lineTo(mx, a.cy); ctx.lineTo(mx, y2); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.fillStyle = C.muted; ctx.font = '600 10px ' + C.font; ctx.textAlign = 'left';
      L.titles.forEach(function (t) { ctx.fillStyle = C.text; ctx.fillText(t.t.toUpperCase(), t.x, t.y); });
      ctx.fillStyle = C.muted;
      L.heads.forEach(function (h) { ctx.fillText(h.t.toUpperCase(), h.x, h.y); });
      L.ids.forEach(function (id) { if (B.mi[id]) paintBox(ctx, B, B.mi[id], L.pos[id], C); });
    } else {
      var rows = B.f === 'sw' ? B.swiss.rows : null, groups = B.f === 'rr' ? B.groups : [{ name: '', rows: rows }];
      var cols = B.f === 'sw' ? [['#', 36], ['Player', 220], ['Pts', 50], ['W-D-L', 70], ['Bh', 50], ['SB', 50]] : [['#', 36], ['Player', 220], ['P', 36], ['W', 36], ['D', 36], ['L', 36], ['+/−', 50], ['Pts', 50]];
      var cw = cols.reduce(function (s, c) { return s + c[1]; }, 0), rh = 26, nrows = 0;
      groups.forEach(function (G) { nrows += G.rows.length + 2; });
      W2 = cw + 40; H2 = head + nrows * rh + 20;
      while (H2 * scale > 14000 && scale > 0.5) scale /= 1.5;
      cv.width = Math.ceil(W2 * scale); cv.height = Math.ceil(H2 * scale);
      ctx = cv.getContext('2d'); ctx.scale(scale, scale);
      ctx.fillStyle = C.surface; ctx.fillRect(0, 0, W2, H2);
      pngTitle(ctx, T, B, C);
      var y = head;
      groups.forEach(function (G) {
        var x = 20;
        ctx.font = '600 10px ' + C.font; ctx.fillStyle = C.muted; ctx.textAlign = 'left';
        if (G.name && groups.length > 1) ctx.fillText('GROUP ' + G.name, x, y + 14);
        y += rh;
        cols.forEach(function (c) { ctx.textAlign = c[0] === 'Player' ? 'left' : 'right'; ctx.fillText(c[0].toUpperCase(), c[0] === 'Player' ? x + 6 : x + c[1] - 6, y + 14); x += c[1]; });
        y += rh;
        G.rows.forEach(function (r) {
          x = 20;
          var vals = B.f === 'sw' ? [r.rank + (r.tie ? '=' : ''), r.n, E.fmtNum(r.pts), r.w + '-' + r.d + '-' + r.l, E.fmtNum(r.bh), E.fmtNum(r.sb)] : [r.rank + (r.tie ? '=' : ''), r.n, r.p, r.w, r.d, r.l, (r.sd > 0 ? '+' : r.sd < 0 ? '−' : '') + Math.abs(r.sd), E.fmtNum(r.pts)];
          ctx.strokeStyle = C.border; ctx.beginPath(); ctx.moveTo(20, y - 7.5); ctx.lineTo(20 + cw, y - 7.5); ctx.stroke();
          cols.forEach(function (c, i) {
            ctx.fillStyle = i === 1 || i === cols.length - 1 ? C.text : C.muted; ctx.font = (i === cols.length - 1 && B.f !== 'sw' || B.f === 'sw' && i === 2 ? '700 ' : '500 ') + '12px ' + C.font;
            ctx.textAlign = c[0] === 'Player' ? 'left' : 'right';
            ctx.fillText(c[0] === 'Player' ? fitText(String(vals[i]), c[1] - 12) : String(vals[i]), c[0] === 'Player' ? x + 6 : x + c[1] - 6, y + 10);
            x += c[1];
          });
          y += rh;
        });
      });
    }
    return cv;
  }
  function pngTitle(ctx, T, B, C) {
    ctx.textAlign = 'left'; ctx.fillStyle = C.text; ctx.font = '700 18px ' + C.font;
    ctx.fillText(T.m.t + (B.done && B.champ != null ? '  ·  🏆 ' + E.nameOf(B, B.champ) : ''), 20, 30);
    ctx.fillStyle = C.muted; ctx.font = '500 11px ' + C.font;
    ctx.fillText([T.m.g, fmtDate(T.m.d), E.FMT_NAMES[T.m.f], plural(B.N, 'player')].filter(Boolean).join(' · '), 20, 48);
  }
  function pngBlob(T) { return new Promise(function (res) { exportCanvas(T).toBlob(res, 'image/png'); }); }

  // ---- participant sheet
  SHEET.player = function (d) {
    var T = sheetT(), B = sheetB(), p = B && B.pi[d.pid], spectator = U.mode === 'watch';
    if (!p) return null;
    var path = E.pathOf(B, p.i), place = E.placeOf(B, p.i), next = E.nextFor(B, p.i);
    var info = '<p class="bk-hint">Seed ' + p.seed + (p.t ? ' · ' + esc(p.t) : '') + (place ? ' · finished ' + ['', '1st', '2nd', '3rd'][place] : '') + ' · ' + plural(path.length, 'match', 'matches') +
      (next ? ' · next: ' + esc(next.code) : '') + '</p>';
    if (spectator) {
      return sheetHead(esc(p.n), p.t ? esc(p.t) : '') + '<div class="bk-sbody bk-stack">' + info +
        btn('follow', W.follow === p.i ? 'Following' : 'Follow ' + esc(p.n), { cls: 'bk-primary bk-wide' + (W.follow === p.i ? ' is-on' : ''), icon: 'star', v: p.i }) + '</div>';
    }
    var st = E.started(T);
    return sheetHead('Player', 'Seed ' + p.seed) + '<div class="bk-sbody bk-stack">' +
      '<label class="bk-field"><span class="bk-lab">Name</span><input class="bk-in" data-in="p.n" maxlength="40" value="' + esc(p.n) + '" data-autofocus></label>' +
      '<div class="bk-row bk-row-wrap"><label class="bk-field bk-grow"><span class="bk-lab">Team or club</span><input class="bk-in" data-in="p.t" maxlength="32" value="' + esc(p.t) + '" placeholder="Optional"></label>' +
      '<label class="bk-field"><span class="bk-lab">Rating</span><input class="bk-in bk-in-r" type="number" inputmode="numeric" data-in="p.r" value="' + esc(p.r == null ? '' : p.r) + '" placeholder="–"></label></div>' + info +
      '<div class="bk-row bk-row-wrap bk-sfoot">' + btn('hlp', 'Highlight path', { cls: 'bk-small', icon: 'eye', v: p.i }) +
      btn('withdraw', p.out ? 'Reinstate' : 'Withdraw', { cls: 'bk-small', icon: 'flag', v: p.i }) + '<span class="bk-sp"></span>' +
      (!st ? btn('delp', U.armed === 'delp' ? 'Tap again to remove' : 'Remove', { cls: 'bk-small bk-danger-q' + (U.armed === 'delp' ? ' is-armed' : ''), icon: 'trash', v: p.i }) : '') + '</div>' +
      (p.out ? '<p class="bk-hint">Withdrawn: every unplayed match of theirs is a walkover for the opponent.</p>' : '') + '</div>';
  };
  function savePlayerField(k, v) {
    var T = getT(U.tid), pid = U.sd.pid, e = T.p[pid];
    if (!E.alive(e)) return;
    var cur = [e[0], e[1], e[2]];
    if (k === 'n') { v = String(v).replace(/\s+/g, ' ').trim().slice(0, 40); if (!v || v === cur[0]) return; cur[0] = v; }
    else if (k === 't') { v = String(v).trim().slice(0, 32); if (v === cur[2]) return; cur[2] = v; }
    else { v = v === '' || !isFinite(+v) ? null : +v; if (v === cur[1]) return; cur[1] = v; }
    var p = { p: {} };
    p.p[pid] = cur;
    edit(T, p, 'player');
  }

  // ---- paste a list / add a player
  SHEET.paste = function (d) {
    var n = E.parseList(d.text || '').length;
    return sheetHead(d.add ? 'Add a player' : 'Paste a list', d.add ? '' : 'One per line · rating after a comma · team in [brackets]') + '<div class="bk-sbody bk-stack">' +
      (d.add ? '<input class="bk-in" data-in="paste" data-autofocus placeholder="Name, rating [Team]" value="' + esc(d.text || '') + '">'
        : '<textarea class="bk-in bk-ta" data-in="paste" rows="8" data-autofocus spellcheck="false" placeholder="Ada, 1850&#10;Bea [Reds]&#10;Cyd">' + esc(d.text || '') + '</textarea>') +
      '<div class="bk-row"><span class="bk-hint bk-num" data-sp="pc">' + (n ? plural(n, 'player') : '') + '</span><span class="bk-sp"></span>' +
      (d.add ? btn('pasteadd', 'Add', { cls: 'bk-primary', icon: 'plus' }) : btn('pastereplace', 'Replace list', { cls: 'bk-small' }) + btn('pasteadd', 'Add to list', { cls: 'bk-primary', icon: 'plus' })) + '</div></div>';
  };
  function applyPaste(replace) {
    var T = getT(U.tid), list = E.parseList(U.sd.text || '');
    if (!list.length) { toast('Nothing to add'); return; }
    var p = { p: {}, po: null }, next = E.nextPid(T), ids = replace ? [] : E.plist(T).map(function (x) { return x.i; });
    if (replace) E.plist(T).forEach(function (x) { p.p[x.i] = null; });
    var have = {};
    if (!replace) E.plist(T).forEach(function (x) { have[x.n.toLowerCase()] = 1; });
    list.forEach(function (x) {
      var n = x.n, base = n, c = 2;
      while (have[n.toLowerCase()]) n = base + ' (' + c++ + ')';
      have[n.toLowerCase()] = 1;
      p.p[next] = [n, x.r, x.t || ''];
      ids.push(next++);
    });
    p.po = ids;
    edit(T, p, replace ? 'player list' : 'add players');
    closeSheet();
    toast(plural(list.length, 'player') + (replace ? ' — list replaced' : ' added'), 'success', 1800);
  }

  // ---- picking a player (highlight / filter / follow)
  function pickPlayer(anchor, cb) {
    var B = sheetB() || (W && W.B);
    if (!B) return;
    var CD = popsOk();
    if (CD && CD.combo) {
      CD.combo(anchor, { placeholder: 'Find a player…', width: 280, items: B.ps.map(function (p) { return { value: String(p.i), label: p.n, desc: (p.t ? p.t + ' · ' : '') + 'seed ' + p.seed + (p.out ? ' · withdrew' : ''), keywords: p.t || '' }; }) })
        .then(function (it) { if (it && U) cb(+it.value); });
      return;
    }
    openSheet('pick', { cb: cb, qs: '' });
  }
  SHEET.pick = function (d) {
    var B = sheetB() || (W && W.B);
    if (!B) return null;
    var qs = (d.qs || '').toLowerCase(), list = B.ps.filter(function (p) { return !qs || p.n.toLowerCase().indexOf(qs) >= 0; }).slice(0, 60);
    return sheetHead('Choose a player') + '<div class="bk-sbody bk-stack"><input class="bk-in" data-in="pickq" data-autofocus placeholder="Search" value="' + esc(d.qs || '') + '">' +
      '<div class="bk-picklist" data-sp="pl">' + list.map(function (p) { return '<button type="button" class="bk-rowbtn" data-a="pickp" data-v="' + p.i + '"><span class="bk-num bk-muted">' + p.seed + '</span><span class="bk-trunc">' + esc(p.n) + '</span></button>'; }).join('') + '</div></div>';
  };

  // ---- more menus. CadeDialog popovers live on <body>, which a solo window hides: there,
  // and without CadeDialog, the menu is a sheet in the panel.
  function solo() { return document.documentElement.classList.contains('cade-solo'); }
  function popsOk() { var CD = Cade.dialog; return CD && !solo() ? CD : null; }
  function showMenu(anchor, title, items) {
    var CD = popsOk();
    if (CD && CD.menu) { CD.menu(anchor, items).then(function (v) { if (v && U) act(v, null, anchor); }); return; }
    openSheet('menu', { title: title, items: items });
  }
  SHEET.menu = function (d) {
    return sheetHead(esc(d.title)) + '<div class="bk-sbody"><div class="bk-picklist">' + d.items.map(function (it) {
      return it === '-' ? '<div class="bk-msep"></div>' : '<button type="button" class="bk-rowbtn" data-a="menuact" data-v="' + esc(it.value) + '"><span>' + esc(it.label) + '</span></button>';
    }).join('') + '</div></div>';
  };
  function tourMenu(anchor) {
    var T = getT(U.tid);
    var items = [{ label: 'Export…', value: 'export' }].concat(solo() ? [] : [{ label: 'Insert Markdown into the note', value: 'insertmd' }])
      .concat([{ label: 'Details and settings', value: 'details' }, '-', { label: T.m.a ? 'Unarchive' : 'Archive', value: 'archive' }]);
    showMenu(anchor, 'More', items);
  }

  // ---------------------------------------------------------------- events
  function arm(what) {
    U.armed = what;
    clearTimeout(U.armT);
    U.armT = setTimeout(function () { if (U) { U.armed = ''; fillSheet(); } }, 3200);
  }
  function disarm() { if (U && U.armed) { U.armed = ''; clearTimeout(U.armT); } }
  function onClick(e) {
    if (!U) return;
    if (e.target === U.scrim) { closeSheet(); return; }
    var b = e.target.closest && e.target.closest('[data-a]');
    if (!b || !U.root.contains(b) || b.disabled) return;
    act(b.getAttribute('data-a'), b.getAttribute('data-v'), b);
  }
  function act(a, v, el) {
    var T = U.mode === 'tour' ? getT(U.tid) : null;
    switch (a) {
      case 'close': closeSheet(); break;
      case 'home': goHome(); break;
      case 'retry': route(); break;
      case 'new': U.form = null; setMode('new'); break;
      case 'sample': sample(); break;
      case 'open': openTour(v); break;
      case 'arch': U.arch = !U.arch; U.key = ''; refresh(); break;
      case 'create': createFromForm(); break;
      case 'seg': segSet(el.getAttribute('data-k'), v); break;
      case 'step': stepSet(el.getAttribute('data-k'), +v); break;
      case 'opencode': {
        var inp = q('[data-in="code"]'), s = inp ? inp.value.trim() : '';
        if (!s) { toast('Paste a live link or a share code'); if (inp) inp.focus(); break; }
        if (/[#&]party=|^brackets\./.test(s)) { loadNet().then(function () { var r = PN.parseLink(s, GAME); if (r.ok) watchParty(r.party); else toast(r.why === 'game' ? 'That’s a link for something else' : 'That link isn’t complete', 'error'); }); break; }
        openCode(s); break;
      }
      case 'rewatch': loadNet().then(function () { var p = PN.decodeLink(v, GAME); if (p) watchParty(p); else { dropWatched(v); refresh(); } }); break;
      case 'unwatch': dropWatched(v); U.key = ''; refresh(); break;
      case 'backup': download('brackets-backup-' + E.today() + '.json', JSON.stringify(DATA, null, 1), 'application/json'); break;
      case 'import': importJson(); break;
      case 'tab': if (T) { U.tabs[T.id] = v; closeSheet(true); refresh(); } break;
      case 'wtab': if (W) { W.tab = v; closeSheet(true); refresh(); } break;
      case 'undo': if (T) undo(T); break;
      case 'redo': if (T) redo(T); break;
      case 'details': openSheet('details'); break;
      case 'share': loadNet().then(function () { openSheet('share'); }, function () { openSheet('share'); }); break;
      case 'more': tourMenu(el); break;
      case 'export': openSheet('export'); break;
      case 'match': onMatchTap(v, U.mode === 'watch'); break;
      case 'player': openSheet('player', { pid: +v }); break;
      case 'pair': pairNext(T); break;
      case 'win':
        if (U.sk === 'wmatch') sendReport(v);
        else saveResult(v);
        break;
      case 'saveres': saveResult(null); break;
      case 'sendrep': sendReport(null); break;
      case 'confirm': { var c = U.sd && U.sd.conf; if (c) { var M = getB(T).mi[U.sd.mid]; commitResult(T, c.patch, M, c.label, true); } break; }
      case 'cancelconf': U.sd.conf = null; fillSheet(); break;
      case 'clearres': {
        if (U.armed !== 'clear:' + U.sd.mid) { arm('clear:' + U.sd.mid); fillSheet(); break; }
        disarm();
        var B0 = getB(T), M0 = B0.mi[U.sd.mid], p0 = { r: {} };
        p0.r[M0.id] = null;
        commitResult(T, p0, M0, 'clear ' + M0.code);
        break;
      }
      case 'hlp': {
        if (U.mode === 'watch') { setFollow(+v); closeSheet(); break; }
        U.hl[U.tid] = +v; closeSheet();
        var tabs = tabsFor(T, getB(T));
        if (tabs.indexOf('bracket') >= 0) U.tabs[T.id] = 'bracket';
        refresh();
        break;
      }
      case 'unhl': delete U.hl[U.tid]; refresh(); break;
      case 'pickhl': pickPlayer(el, function (pid) { if (U.mode === 'watch') setFollow(pid); else { U.hl[U.tid] = pid; refresh(); } }); break;
      case 'pickfilter': pickPlayer(el, function (pid) { if (U.mode === 'watch') setFollow(pid); else { U.mf[U.tid] = pid; refresh(); } }); break;
      case 'unfilter': delete U.mf[U.tid]; refresh(); break;
      case 'pickp': { var cb = U.sd && U.sd.cb; closeSheet(); if (cb) cb(+v); break; }
      case 'menuact': closeSheet(true); act(v, null, el); break;
      case 'follow': setFollow(W && W.follow === +v ? null : +v); fillSheet(); break;
      case 'unfollow': setFollow(null); break;
      case 'wmore': watchMenu(el); break;
      case 'addp': openSheet('paste', { add: true, text: '' }); break;
      case 'pastep': openSheet('paste', { text: '' }); break;
      case 'pasteadd': applyPaste(false); break;
      case 'pastereplace': applyPaste(true); break;
      case 'seedr': edit(T, E.seedPatch(T, 'random'), 'random seeding'); toast('Seeding shuffled — undo to go back', 'info', 1800); break;
      case 'seedq': edit(T, E.seedPatch(T, 'rating'), 'seeding by rating'); toast('Seeded by rating', 'info', 1800); break;
      case 'withdraw': { var pw = {}; pw[+v] = getB(T).pi[+v].out ? 0 : 1; edit(T, { w: pw }, pw[+v] ? 'withdraw' : 'reinstate'); toast(pw[+v] ? 'Withdrawn — their open matches are walkovers' : 'Reinstated', 'info', 2200); break; }
      case 'delp': {
        if (U.armed !== 'delp') { arm('delp'); fillSheet(); break; }
        disarm();
        var pd = { p: {}, po: E.plist(T).map(function (x) { return x.i; }).filter(function (i) { return i !== +v; }) };
        pd.p[+v] = null;
        edit(T, pd, 'remove player'); closeSheet();
        break;
      }
      case 'archive': setMeta(T, { a: T.m.a ? 0 : 1 }, T.m.a ? 'unarchive' : 'archive'); toast(T.m.a ? 'Archived' : 'Back from the archive', 'info', 1600); closeSheet(); break;
      case 'delete': {
        if (U.armed !== 'delete') { arm('delete'); fillSheet(); break; }
        disarm(); closeSheet(true);
        var name = T.m.t;
        deleteT(T);
        goHome();
        toast('Deleted ' + name, 'info', 2400);
        break;
      }
      case 'golive': closeSheet(true); startLive(T, false).then(function () { if (U) openSheet('share'); }); break;
      case 'golocal': closeSheet(true); startLive(T, true).then(function () { if (U) openSheet('share'); }); break;
      case 'stoplive': if (U.armed !== 'stop') { arm('stop'); fillSheet(); break; } disarm(); stopLive(T.id); fillSheet(); break;
      case 'copylink': { var x = HOSTS[T.id]; if (x) copyText(linkOf(x.party)).then(function (ok) { toast(ok ? 'Live link copied' : 'Couldn’t copy — select the link and copy it', ok ? 'success' : 'error'); }); break; }
      case 'sharelink': { var x2 = HOSTS[T.id]; if (x2 && navigator.share) navigator.share({ title: T.m.t, text: 'Follow ' + T.m.t + ' live', url: linkOf(x2.party) }).catch(function () { /* dismissed */ }); break; }
      case 'approve': approveReport(v); break;
      case 'dismiss': setReports(T.id, reportsOf(T.id).filter(function (r) { return r.k !== v; })); fillSheet(); refresh(); break;
      case 'copycode': shareLink(U.mode === 'watch' ? W.T : T).then(function (r) { return copyText(r.link); }).then(function (ok) { toast(ok ? 'Snapshot link copied' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break;
      case 'copycodeonly': shareLink(T).then(function (r) { return copyText(r.code); }).then(function (ok) { toast(ok ? 'Share code copied' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break;
      case 'copymd': { var tt = U.mode === 'watch' ? W.T : T, bb = U.mode === 'watch' ? W.B : getB(T); copyText(E.markdown(tt, bb, { bracket: uiPrefs().md || 'tree' })).then(function (ok) { toast(ok ? 'Markdown copied' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break; }
      case 'insertmd': { var tw = U.mode === 'watch' ? W.T : T, bw = U.mode === 'watch' ? W.B : getB(T); if (insertIntoNote(E.markdown(tw, bw, { bracket: uiPrefs().md || 'tree' }))) { toast('In your note — Ctrl+Z there to undo', 'success', 2200); closeSheet(true); } break; }
      case 'csv': download(fileSafe(T.m.t) + '-matches.csv', E.csv(getB(T)), 'text/csv'); break;
      case 'png': pngBlob(T).then(function (b) { if (b) download(fileSafe(T.m.t) + '.png', b); else toast('Couldn’t draw the picture', 'error'); }); break;
      case 'pngnote':
        if (typeof window.insertImageFile !== 'function') { toast('Pictures can’t be added here', 'error'); break; }
        pngBlob(T).then(function (b) { if (!b) throw new Error('png'); closeSheet(true); return window.insertImageFile(new File([b], fileSafe(T.m.t) + '.png', { type: 'image/png' })); }).catch(function () { toast('Couldn’t add the picture', 'error'); });
        break;
      case 'json1': { var one = E.emptyBlob(); one.t[T.id] = T; download(fileSafe(T.m.t) + '.json', JSON.stringify(one, null, 1), 'application/json'); break; }
    }
  }
  function watchMenu(anchor) {
    var items = [{ label: 'Copy Markdown', value: 'copymd' }, { label: 'Copy snapshot link', value: 'copycode' }];
    if (!solo()) items.push({ label: 'Insert Markdown into the note', value: 'insertmd' });
    items.push('-', { label: solo() ? 'All tournaments' : 'Leave', value: 'home' });
    showMenu(anchor, 'More', items);
  }
  function pairNext(T) {
    if (!T) return;
    var r = E.pairSwiss(T);
    if (r.error) { toast(r.error === 'unfinished' ? 'Finish this round first' : r.error === 'complete' ? 'All rounds are played' : 'Can’t pair now'); return; }
    var sw = {};
    sw[r.r] = [[].concat.apply([], r.pairs), r.bye];
    edit(T, { sw: sw }, 'pair round ' + r.r);
    U.tabs[T.id] = 'matches';
    refresh();
    toast('Round ' + r.r + ' paired' + (r.bye >= 0 ? ' · bye: ' + E.nameOf(getB(T), r.bye) : '') + (r.rematches ? ' · ' + plural(r.rematches, 'rematch', 'rematches') + ' couldn’t be avoided' : ''), r.rematches ? 'info' : 'success', 2600);
  }
  function importJson() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        var data = JSON.parse(txt), nb = E.normBlob(data);
        var n = Object.keys(nb.t).length;
        if (!n) { toast('No tournaments in that file', 'error'); return; }
        seeAll(nb);
        DATA = E.mergeBlob(DATA, nb);
        CACHE = {};
        persist();
        toast(plural(n, 'tournament') + ' imported', 'success');
        U.key = ''; refresh();
      }).catch(function () { toast('That file isn’t a Brackets backup', 'error'); });
    };
    inp.click();
  }
  function segSet(k, v) {
    if (k === 'md') { setPref('md', v); fillSheet(); return; }
    if (k.indexOf('f.') === 0) {
      var F = U.form;
      if (k === 'f.fmt') { F.fmt = v; U.key = ''; refresh(); return; }
      if (k === 'f.seeding') F.seeding = v;
      U.key = ''; refresh();
      return;
    }
    if (k.indexOf('o.') === 0) { U.form.o[U.form.fmt][k.slice(2)] = +v; fill('opts', formOpts()); return; }
    if (k.indexOf('d.') === 0) { var T = getT(U.tid), o = {}; o[k.slice(2)] = +v; setMeta(T, { o: o }, 'settings'); }
  }
  function stepSet(k, d) {
    if (k.indexOf('o.') === 0) {
      var o = U.form.o[U.form.fmt], key = k.slice(2);
      if (key === 'rounds') U.form.roundsTouched = true;
      o[key] = Math.max(key === 'groups' || key === 'rounds' ? 1 : 0, (+o[key] || 0) + d);
      fill('opts', formOpts());
      PATCH.new();
      return;
    }
    if (k.indexOf('d.') === 0) {
      var T = getT(U.tid), key2 = k.slice(2), x = {};
      x[key2] = Math.max(key2 === 'groups' || key2 === 'rounds' ? 1 : 0, (+T.m.o[key2] || 0) + d);
      setMeta(T, { o: x }, 'settings');
    }
  }
  function onInput(e) {
    if (!U) return;
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (!k) return;
    if (k.indexOf('f.') === 0 && U.form) {
      U.form[k.slice(2)] = t.value;
      if (k === 'f.list') { PATCH.new(); if (U.form.fmt === 'sw' || U.form.fmt === 'rr') fill('opts', formOpts()); }
      return;
    }
    if (k === 'pts' && U.form) { U.form.o[U.form.fmt].pts[+t.getAttribute('data-v')] = +t.value || 0; return; }
    if (k === 'paste' && U.sd) { U.sd.text = t.value; var pc = U.sheet.querySelector('[data-sp="pc"]'); if (pc) { var n = E.parseList(t.value).length; pc.textContent = n ? plural(n, 'player') : ''; } return; }
    if (k === 'pickq' && U.sd) { U.sd.qs = t.value; var tmp = document.createElement('div'); tmp.innerHTML = SHEET.pick(U.sd); var pl = U.sheet.querySelector('[data-sp="pl"]'), np = tmp.querySelector('[data-sp="pl"]'); if (pl && np) pl.innerHTML = np.innerHTML; return; }
    if (k === 'sc' && U.sd) { U.sd[t.getAttribute('data-v') === '1' ? 'sb' : 'sa'] = t.value === '' ? null : t.value; }
  }
  function onChange(e) {
    if (!U) return;
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (!k) return;
    var T = U.mode === 'tour' ? getT(U.tid) : null;
    if (k.indexOf('o.') === 0 && U.form) { U.form.o[U.form.fmt][k.slice(2)] = !!t.checked; fill('opts', formOpts()); return; }
    if (k === 'ff' && U.sd) { U.sd.ff = !!t.checked; return; }
    if (!T) return;
    if (k === 'd.t') { var tv = t.value.replace(/\s+/g, ' ').trim().slice(0, 80); if (tv && tv !== T.m.t) setMeta(T, { t: tv }, 'title'); return; }
    if (k === 'd.g') { var gv = t.value.trim().slice(0, 60); if (gv !== T.m.g) setMeta(T, { g: gv }, 'game'); return; }
    if (k === 'd.d') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value) && t.value !== T.m.d) setMeta(T, { d: t.value }, 'date'); return; }
    if (k === 'd.rep') { setMeta(T, { rep: t.checked ? 1 : 0 }, t.checked ? 'reports on' : 'reports off'); return; }
    if (k === 'd.pts') { var pts = T.m.o.pts.slice(); pts[+t.getAttribute('data-v')] = +t.value || 0; setMeta(T, { o: { pts: pts } }, 'points'); return; }
    if (k.indexOf('d.') === 0 && t.type === 'checkbox') { var o = {}; o[k.slice(2)] = !!t.checked; setMeta(T, { o: o }, 'settings'); return; }
    if (k === 'p.n' || k === 'p.t' || k === 'p.r') { savePlayerField(k.slice(2), t.value); return; }
    if (k === 'time' || k === 'court' || k === 'live') { saveSched(); return; }
  }
  function onKey(e) {
    if (!U) return;
    var t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'checkbox';
    if (e.key === 'Escape') {
      e.stopPropagation(); e.preventDefault();
      if (closeSheet()) { disarm(); return; }
      if (typing && t.value) { t.blur(); U.root.focus({ preventScroll: true }); return; }
      if (U.mode === 'tour' && U.hl[U.tid] != null) { delete U.hl[U.tid]; refresh(); return; }
      if (U.mode === 'tour' && U.mf[U.tid] != null) { delete U.mf[U.tid]; refresh(); return; }
      close();
      return;
    }
    e.stopPropagation();   // the note's shortcuts stay out of the panel
    if (e.key === 'Enter' && !e.shiftKey) {
      var k = t.getAttribute && t.getAttribute('data-in');
      if (k === 'sc' || k === 'by') { e.preventDefault(); if (U.sk === 'wmatch') sendReport(null); else saveResult(null); return; }
      if (k === 'code') { e.preventDefault(); act('opencode'); return; }
      if (k === 'pickq') { e.preventDefault(); var first = U.sheet.querySelector('[data-a="pickp"]'); if (first) act('pickp', first.getAttribute('data-v'), first); return; }
      if (k === 'paste' && U.sd && U.sd.add) { e.preventDefault(); applyPaste(false); return; }
      if (k === 'f.title' || k === 'f.game') { e.preventDefault(); return; }
    }
    if (!typing && U.mode === 'tour' && (e.ctrlKey || e.metaKey) && !e.altKey) {
      var T = getT(U.tid), key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo(T); return; }
      if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redo(T); return; }
    }
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Run tournaments: single and double elimination, round robin and Swiss, with a live link to follow on phones',
    icon: ICON,
    tags: 'tournament,bracket,round robin,swiss,elimination,double elimination,knockout,league,seeding,standings,schedule,buchholz,competition,ladder,live,share',
    open: open,
    close: close
  });
})();
