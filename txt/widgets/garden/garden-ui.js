/* Plants & Garden — the panel (lazy-loaded by garden.js on first open).
 *
 * Reads everything from window.__cadeGarden (Model, state(), persist(), local prefs,
 * the library loader) and sets __cadeGarden.ui = { open, close }.
 *
 * Views: Today (due care grouped by location, one-tap done + undo, batch watering,
 * stage checks and sowing windows), Plants (grid / list), a plant's page (stage
 * progress, timeline, care schedule, photos, journal, guidance), Garden (beds on a
 * grid, the sowing calendar, harvests with charts), Library, Settings and a stage
 * editor. Sheets (snooze, status, add, viewers) sit over the panel; Escape closes a
 * sheet, then steps back, then closes the panel.
 *
 * Photos stay on this device (Cade.idbStore 'cade-garden-ph:<id>' full size ≤1280 px,
 * 'cade-garden-pt:<id>' 240 px thumbnails, index in Cade.store 'cade-garden-photos');
 * a plant's cover is also kept as a tiny synced thumbnail when it fits the budget.
 *
 * Network, only on explicit use in Settings (keyless, CORS): Open-Meteo geocoding
 * (place search) and the Open-Meteo historical weather archive (daily minimum
 * temperatures → median last spring / first fall frost). Data by Open-Meteo.com,
 * CC BY 4.0. Offline, a latitude-based estimate is offered instead. */
(function () {
  'use strict';
  var G = window.__cadeGarden;
  if (!G || G.ui || !window.Cade) return;
  var Cade = window.Cade, M = G.Model;

  var PANEL_ID = 'garden-panel', TITLE = '🪴 Plants & Garden';
  var PH_IDX_KEY = 'cade-garden-photos', PH_FULL = 'cade-garden-ph:', PH_THUMB = 'cade-garden-pt:';
  var PIC_BUDGET = 48000;          // synced cover thumbnails, all plants together (characters)
  var MAX_PHOTOS = 60;             // per plant
  var PAGE = 60;                   // plant cards before "Show more"
  var GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
  var ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
  var CAT_TINT = { house: 'green', veg: 'orange', herb: 'teal', flower: 'pink', fruit: 'purple', peren: 'amber', tree: 'neutral' };
  var TINTS = ['green', 'teal', 'blue', 'purple', 'pink', 'orange', 'amber', 'neutral', 'red'];

  var P = null;                    // the open panel's state
  var thumbs = {};                 // photo id → data URL (this session)
  var thumbWait = {};

  // ---- small helpers -----------------------------------------------------------------------
  function esc(s) { return Cade.escapeHtml(String(s == null ? '' : s)); }
  function st() { return G.state(); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return M.localKey(new Date()); }
  function uid(pfx) { return pfx + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 7); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function buzz() { try { Cade.haptic && Cade.haptic(8); } catch (e) {} }
  function units() { return st().cfg.units; }
  function save() { G.persist(); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function doc() { return P ? P.el.ownerDocument : document; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function tint(c) { return 'gd-c-' + (TINTS.indexOf(c) >= 0 ? c : 'neutral'); }
  function plantById(id) { return M.findPlant(st(), id); }
  function attr(o) { var s = ''; for (var k in o) if (o[k] != null && o[k] !== false) s += ' ' + k + '="' + esc(o[k] === true ? '' : o[k]) + '"'; return s; }
  function mdToday(md) { return M.isMD(md) ? M.mdKey(+P.today.slice(0, 4), md) : ''; }
  function lenIn(cm) { return units() === 'metric' ? cm : Math.round(cm / 2.54); }
  function lenOut(v) { var n = +v; if (!(n > 0)) return 0; return units() === 'metric' ? Math.round(n) : Math.round(n * 2.54); }
  function lenUnit() { return units() === 'metric' ? 'cm' : 'in'; }

  var SVG = {
    plus: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 18l6-6-6-6"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="15" height="15"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    grid: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
    list: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 9l6 6 6-6"/></svg>',
    note: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M9 12h6M9 16h6"/></svg>',
    erase: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M8 20h12M5.5 14.5l8-8 5 5-6.5 6.5H9z"/></svg>',
    pet: '<svg viewBox="0 0 24 24" width="13" height="13"><circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="7" r="1.8"/><circle cx="18" cy="11" r="1.8"/><path d="M8.5 17.5c0-2.5 2-5 4-5s4 2.5 4 5c0 1.6-1.4 2-2.5 2-.9 0-1-.5-1.5-.5s-.6.5-1.5.5c-1.1 0-2.5-.4-2.5-2z"/></svg>',
  };

  // ---- photos (device-only) ------------------------------------------------------------------
  function phIdx() {
    if (P && P.phIdx) return P.phIdx;
    var v = null;
    try { v = JSON.parse(Cade.store.get(PH_IDX_KEY) || 'null'); } catch (e) {}
    var out = {};
    if (v && typeof v === 'object') {
      for (var k in v) {
        if (!Object.prototype.hasOwnProperty.call(v, k) || !Array.isArray(v[k])) continue;
        out[k] = v[k].filter(function (x) { return x && typeof x.id === 'string' && M.isKey(x.d); }).map(function (x) {
          return { id: x.id, d: x.d, n: typeof x.n === 'string' ? x.n.slice(0, 200) : '' };
        });
      }
    }
    if (P) P.phIdx = out;
    return out;
  }
  function savePhIdx() { try { Cade.store.set(PH_IDX_KEY, JSON.stringify(phIdx())); } catch (e) {} }
  function photosOf(pid) {
    var l = (phIdx()[pid] || []).slice();
    l.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : a.id < b.id ? 1 : -1; });
    return l;
  }
  function loadThumb(id) {
    if (thumbs[id] || thumbWait[id] || !Cade.idbStore) return;
    thumbWait[id] = 1;
    Cade.idbStore.get(PH_THUMB + id).then(function (v) {
      delete thumbWait[id];
      if (typeof v === 'string' && v.indexOf('data:image/') === 0) { thumbs[id] = v; paintThumbs(); }
    }, function () { delete thumbWait[id]; });
  }
  // Fill <img data-ph> placeholders once their thumbnails are in memory.
  function paintThumbs() {
    if (!P) return;
    var els = P.root.querySelectorAll('img[data-ph]');
    for (var i = 0; i < els.length; i++) {
      var id = els[i].getAttribute('data-ph');
      if (thumbs[id]) { if (els[i].getAttribute('src') !== thumbs[id]) els[i].src = thumbs[id]; els[i].removeAttribute('data-ph'); }
      else loadThumb(id);
    }
  }
  function readImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }
  function jpeg(img, maxSide, q, square) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, sx = 0, sy = 0, sw = w, sh = h, cw, ch;
    if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; cw = ch = Math.min(maxSide, s); }
    else { var k = Math.min(1, maxSide / Math.max(w, h)); cw = Math.max(1, Math.round(w * k)); ch = Math.max(1, Math.round(h * k)); }
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    return c.toDataURL('image/jpeg', q);
  }
  function picBudgetLeft(exceptId) {
    var used = 0;
    st().plants.forEach(function (p) { if (p.id !== exceptId) used += p.pic.length; });
    return PIC_BUDGET - used;
  }
  function coverFrom(img, pid) {
    var c = jpeg(img, 64, 0.7, true);
    if (c.length > M.PIC_MAX) c = jpeg(img, 48, 0.6, true);
    return c.length <= M.PIC_MAX && c.length <= picBudgetLeft(pid) ? c : '';
  }
  function addPhoto(pid, file) {
    var p = plantById(pid);
    if (!p || !file) return;
    if (!Cade.idbStore) { toast('Photos need storage this browser doesn’t offer', 'error', 2600); return; }
    if (photosOf(pid).length >= MAX_PHOTOS) { toast('That’s ' + MAX_PHOTOS + ' photos for this plant — delete a few first', 'error', 2600); return; }
    var day = P.today;
    if (file.lastModified) {
      var fd = M.localKey(new Date(file.lastModified));
      if (fd < day && fd >= p.d0) day = fd;          // a photo taken earlier keeps its date
    }
    readImage(file).then(function (img) {
      var id = uid('ph'), full = jpeg(img, 1280, 0.82, false), th = jpeg(img, 240, 0.8, true);
      thumbs[id] = th;
      return Promise.all([Cade.idbStore.set(PH_FULL + id, full), Cade.idbStore.set(PH_THUMB + id, th)]).then(function () {
        var idx = phIdx();
        (idx[pid] || (idx[pid] = [])).push({ id: id, d: day, n: '' });
        savePhIdx();
        var q = plantById(pid);
        if (q && !q.pic) {
          var cov = coverFrom(img, pid);
          if (cov) { M.updatePlant(q, { pic: cov }, P.today, nowS()); save(); }
        }
        buzz();
        toast('Photo added', 'success', 1200);
        render(true);
      });
    }).catch(function () { toast('Couldn’t read that image', 'error', 2200); });
  }
  function setCover(pid, phId) {
    Cade.idbStore.get(PH_FULL + phId).then(function (src) {
      if (typeof src !== 'string') return;
      var img = new Image();
      img.onload = function () {
        var p = plantById(pid);
        if (!p) return;
        var cov = coverFrom(img, pid);
        if (!cov) { toast('No room left for synced covers — this one stays on this device', 'info', 2600); return; }
        M.updatePlant(p, { pic: cov }, P ? P.today : today(), nowS()); save();
        toast('Cover set', 'success', 1200);
        render(true);
      };
      img.src = src;
    });
  }
  function deletePhoto(pid, phId) {
    var idx = phIdx();
    idx[pid] = (idx[pid] || []).filter(function (x) { return x.id !== phId; });
    if (!idx[pid].length) delete idx[pid];
    savePhIdx();
    delete thumbs[phId];
    try { Cade.idbStore.remove(PH_FULL + phId); Cade.idbStore.remove(PH_THUMB + phId); } catch (e) {}
  }
  function dropPhotos(pid) {
    photosOf(pid).forEach(function (x) { deletePhoto(pid, x.id); });
  }
  // The picture for a card: the synced cover, else this device's newest photo, else the plant's emoji.
  function picHtml(p, cls) {
    if (p.pic) return '<img class="' + cls + '" src="' + esc(p.pic) + '" alt="">';
    var ph = photosOf(p.id)[0];
    if (ph) return '<img class="' + cls + '" ' + (thumbs[ph.id] ? 'src="' + esc(thumbs[ph.id]) + '"' : 'data-ph="' + esc(ph.id) + '"') + ' alt="">';
    return '<span class="' + cls + ' gd-emo ' + tint(CAT_TINT[p.cat]) + '" aria-hidden="true">' + esc(M.icon(p)) + '</span>';
  }

  // ---- panel frame ----------------------------------------------------------------------------
  var TABS = [['today', 'Today'], ['plants', 'Plants'], ['garden', 'Garden'], ['lib', 'Library']];
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    if (document.getElementById(PANEL_ID)) {
      var ex = document.getElementById(PANEL_ID);
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="gd" tabindex="-1">' +
        '<nav class="gd-tabs" role="tablist" aria-label="Plants & Garden sections"></nav>' +
        '<div class="gd-main"></div>' +
        '<div class="gd-undo" role="status" aria-live="polite" hidden></div>' +
        '<div class="gd-sheet" hidden></div>' +
        '<div class="gd-tip" hidden></div>' +
        '<input type="file" class="gd-file" accept="image/*" hidden>' +
      '</div>');
    var tools = document.createElement('div');
    tools.className = 'gd-tools';
    tools.innerHTML = '<button type="button" class="gd-hbtn" data-act="add" title="Add a plant" aria-label="Add a plant">' + SVG.plus + '</button>' +
      '<button type="button" class="gd-hbtn" data-act="settings" title="Settings: frost dates, seasons, stages, reminders" aria-label="Settings">' + SVG.gear + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    tools.addEventListener('click', onClick);
    var root = el.querySelector('.gd');
    P = {
      el: el, root: root, tabs: root.querySelector('.gd-tabs'), main: root.querySelector('.gd-main'), sheet: root.querySelector('.gd-sheet'),
      undoEl: root.querySelector('.gd-undo'), tip: root.querySelector('.gd-tip'), file: root.querySelector('.gd-file'),
      view: 'today', stack: [], pid: null, today: today(), html: '', key: '', scroll: {},
      q: '', filt: 'all', shown: PAGE, lq: '', lcat: '', lpet: false, gsub: 'beds', calMode: 'chart', hyear: '',
      bedId: null, brush: null, painting: null, form: null, se: null, open: {}, doneNow: [], undo: null, undoT: 0,
      sheetKind: '', sheetData: null, tick: 0, phIdx: null, photoFor: null, geo: null, geoT: 0, geoCtl: null, dirty: false,
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerover', onTipOver);
    el.addEventListener('pointerout', onTipOut);
    el.addEventListener('focusin', onTipOver);
    el.addEventListener('focusout', onTipOut);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', wake);
    P.sheet.addEventListener('click', function (e) { if (e.target === P.sheet) closeSheet(); });
    P.file.addEventListener('change', function () {
      var f = P.file.files && P.file.files[0];
      if (f && P.photoFor) addPhoto(P.photoFor, f);
      P.file.value = '';
    });
    P.unsub = G.onChange(function () { if (P) { P.dirty = true; if (!typing()) render(); } });
    document.addEventListener('visibilitychange', onVis);
    if (!st().plants.length) P.view = 'today';
    render();
    scheduleTick();
    G.loadLib().catch(function () {});           // warm the library for add / guidance
    setTimeout(function () { if (P) try { P.root.focus({ preventScroll: true }); } catch (e) {} }, 40);
  }
  function cleanup() {
    if (!P) return;
    G.flush();
    clearTimeout(P.tick); clearTimeout(P.undoT); clearTimeout(P.geoT);
    if (P.geoCtl) try { P.geoCtl.abort(); } catch (e) {}
    if (P.unsub) P.unsub();
    endPaint();
    document.removeEventListener('visibilitychange', onVis);
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function typing() {
    if (!P) return false;
    var a = doc().activeElement;
    return !!(a && P.root.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|number|date)$/.test(a.type))) && (P.view === 'form' || P.view === 'stages' || P.view === 'settings'));
  }

  // ---- navigation ---------------------------------------------------------------------------------
  var TOP = { today: 1, plants: 1, garden: 1, lib: 1 };
  function go(view, opts) {
    opts = opts || {};
    if (TOP[view]) { P.stack = []; if (P.view === 'today' && view !== 'today') P.doneNow = []; }
    else if (!opts.replace) P.stack.push({ view: P.view, pid: P.pid, bedId: P.bedId });
    if (opts.pid !== undefined) P.pid = opts.pid;
    if (opts.bedId !== undefined) P.bedId = opts.bedId;
    P.view = view;
    if (view !== 'bed') { P.brush = null; }
    closeSheet();
    render(false, true);
  }
  function back() {
    var prev = P.stack.pop();
    if (P.view === 'plant') P.open = {};
    if (!prev) { P.view = tabOf(P.view); render(false, true); return; }
    P.view = prev.view; P.pid = prev.pid; P.bedId = prev.bedId;
    if (P.view === 'plant' && !plantById(P.pid)) { P.view = 'plants'; P.stack = []; }
    render(false, true);
  }
  function tabOf(v) {
    if (TOP[v]) return v;
    for (var i = P.stack.length - 1; i >= 0; i--) if (TOP[P.stack[i].view]) return P.stack[i].view;
    return v === 'bed' ? 'garden' : 'plants';
  }

  // ---- rendering ----------------------------------------------------------------------------------
  // Each view returns HTML; the main area is replaced only when it changed, and each view keeps its
  // own scroll position.
  function render(force, fresh) {
    if (!P) return;
    P.dirty = false;
    var t = today();
    if (t !== P.today) { P.today = t; P.doneNow = []; }
    if (P.view === 'plant' && !plantById(P.pid)) { P.view = 'plants'; P.stack = []; }
    if (P.view === 'bed' && !M.findBed(st(), P.bedId)) { P.view = 'garden'; P.stack = []; }
    renderTabs();
    var html = VIEWS[P.view]();
    var key = P.view + ':' + (P.pid || '') + ':' + (P.bedId || '') + ':' + (P.view === 'garden' ? P.gsub : '');
    if (P.key && P.key !== key) P.scroll[P.key] = P.main.scrollTop;
    if (force || html !== P.html || key !== P.key) {
      var keep = key === P.key ? P.main.scrollTop : (fresh ? 0 : P.scroll[key] || 0);
      P.main.innerHTML = html;
      P.html = html;
      P.main.scrollTop = keep;
    }
    P.key = key;
    paintThumbs();
    if (P.view === 'harv' || (P.view === 'garden' && P.gsub === 'harv')) hideTip();
  }
  function renderTabs() {
    var cur = tabOf(P.view), d = M.dueItems(st(), P.today, 0), n = d.due;
    var html = TABS.map(function (t) {
      var on = t[0] === cur;
      return '<button type="button" role="tab" class="gd-tab' + (on ? ' on' : '') + '" data-tab="' + t[0] + '" aria-selected="' + on + '">' + t[1] +
        (t[0] === 'today' && n ? ' <span class="gd-badge' + (d.over ? ' over' : '') + '">' + n + '</span>' : '') + '</button>';
    }).join('');
    if (P.tabsHtml !== html) { P.tabs.innerHTML = html; P.tabsHtml = html; }
  }
  function head(title, sub, right) {
    return '<div class="gd-head"><button type="button" class="gd-back" data-act="back" aria-label="Back">' + SVG.back + '</button>' +
      '<div class="gd-head-t"><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>' + (right || '') + '</div>';
  }
  function ml(text, extra) { return '<div class="gd-sh"><span class="gd-ml">' + esc(text) + '</span>' + (extra || '') + '</div>'; }
  function chip(c, text, cls) { return '<span class="gd-chip ' + tint(c) + (cls ? ' ' + cls : '') + '">' + esc(text) + '</span>'; }
  function statusChip(p, act) {
    var s = M.statusOf(st(), p.stat);
    var inner = '<span class="gd-dot"></span>' + esc(s.n);
    return act ? '<button type="button" class="gd-chip gd-stchip ' + tint(s.c) + '" data-act="status" aria-label="Status: ' + esc(s.n) + ' — change">' + inner + '</button>'
      : '<span class="gd-chip ' + tint(s.c) + '">' + inner + '</span>';
  }

  // ---- Today ----------------------------------------------------------------------------------------
  function taskIcon(x) { return x.kind === 'task' ? M.TASK[x.t].ic : x.kind === 'stage' ? '🌿' : '🌱'; }
  function sowVerb(p) { return p.how === 'indoor' ? 'Started' : p.how === 'direct' ? 'Sown' : 'Planted'; }
  function itemSub(x) {
    var bits = [];
    if (x.kind === 'task') {
      var f = x.info;
      bits.push(x.days < 0 ? '<span class="gd-late">' + esc(M.dueWord(x.days)) + '</span>' : x.days === 0 ? 'due today' : esc(M.dueWord(x.days)));
      bits.push('every ' + f.i + ' d');
      if (f.last) bits.push('last ' + esc(M.rel(f.last, P.today)));
      if (f.snz && f.snz >= P.today) bits.push('snoozed');
    } else if (x.kind === 'stage') {
      var c = M.current(st(), x.p);
      bits.push(esc(c.s.n) + ' since ' + esc(M.fmtDM(c.since)));
      bits.push(x.days < 0 ? 'expected ' + esc(M.rel(x.due, P.today)) : x.days === 0 ? 'expected today' : 'expected ' + esc(M.dueWord(x.days)));
    } else {
      bits.push(x.win ? 'window ' + esc(M.fmtDM(x.win[0])) + ' – ' + esc(M.fmtDM(x.win[1])) : 'planned for ' + esc(M.fmtDM(x.due)));
      if (x.days > 0) bits.push('opens ' + esc(M.dueWord(x.days)));
    }
    return bits.join(' · ');
  }
  function itemRow(x, soon) {
    var p = x.p, txt = M.itemText(st(), x), act, lbl;
    if (x.kind === 'task') { act = 'done'; lbl = soon ? 'Done early' : M.TASK[x.t].verb.replace(/ .*/, ''); }
    else if (x.kind === 'stage') { act = 'adv'; lbl = 'Yes'; }
    else { act = 'sow'; lbl = sowVerb(p); }
    if (x.kind === 'task' && !soon) lbl = 'Done';
    return '<div class="gd-item' + (x.days < 0 && x.kind === 'task' ? ' over' : '') + (soon ? ' soon' : '') + '">' +
      '<span class="gd-iic" aria-hidden="true">' + taskIcon(x) + '</span>' +
      '<button type="button" class="gd-imain" data-act="plant" data-id="' + esc(p.id) + '"><b>' + esc(txt) + '</b><span>' + itemSub(x) + '</span></button>' +
      '<button type="button" class="gd-ib" data-act="snz" data-id="' + esc(p.id) + '" data-t="' + x.t + '" data-k="' + x.kind + '" aria-label="Snooze or reschedule" title="Snooze">' + SVG.clock + '</button>' +
      '<button type="button" class="gd-do' + (soon ? ' quiet' : '') + '" data-act="' + act + '" data-id="' + esc(p.id) + '" data-t="' + x.t + '" aria-label="' + esc(lbl + ': ' + txt) + '">' +
        (soon ? '' : SVG.check) + '<span>' + esc(lbl) + '</span></button>' +
    '</div>';
  }
  function doneRow(d) {
    return '<div class="gd-item done">' +
      '<span class="gd-iic" aria-hidden="true">' + d.ic + '</span>' +
      '<button type="button" class="gd-imain" data-act="plant" data-id="' + esc(d.pid) + '"><b>' + esc(d.text) + '</b><span>' + esc(d.sub) + '</span></button>' +
      '<button type="button" class="gd-do quiet" data-act="undo-row" data-i="' + d.i + '">Undo</button></div>';
  }
  function viewToday() {
    var S = st();
    if (!S.plants.length) return emptyStart();
    var d = M.dueItems(S, P.today, 7), now = [], soon = [];
    d.items.forEach(function (x) { (x.due <= P.today ? now : soon).push(x); });
    var out = '<div class="gd-sum">';
    var over = d.over, nNow = now.length, nDone = P.doneNow.filter(function (x) { return !x.undone; }).length;
    out += '<div class="gd-sum-l"><span class="gd-ml">' + esc(M.fmtDay(P.today)) + '</span>';
    if (nNow) out += '<b class="gd-big">' + plural(nNow, 'thing') + ' to do</b>' + (over ? '<span class="gd-late">' + over + ' overdue</span>' : nDone ? '<span>' + nDone + ' done today</span>' : '');
    else out += '<b class="gd-big">All caught up</b><span>' + (nDone ? nDone + ' done today · ' : '') + (soon.length ? 'next: ' + esc(M.itemText(S, soon[0])) + ' ' + esc(M.dueWord(soon[0].days)) : 'nothing due this week') + '</span>';
    out += '</div>';
    if (nNow) out += '<button type="button" class="gd-link" data-act="ins-today" title="Insert today’s list into the note">' + SVG.note + 'Insert</button>';
    out += '</div>';
    // Due now, grouped by location (plus anything ticked off here today).
    var groups = M.groupByLoc(now), seen = {};
    groups.forEach(function (g) { seen[g.loc] = 1; });
    P.doneNow.forEach(function (x) { if (!x.undone && !seen[x.loc]) { seen[x.loc] = 1; groups.push({ loc: x.loc, items: [] }); } });
    groups.forEach(function (g) {
      var water = g.items.filter(function (x) { return x.kind === 'task' && x.t === 'w'; });
      var right = water.length > 1 ? '<button type="button" class="gd-batch" data-act="batch" data-loc="' + esc(g.loc) + '">💧 Water all (' + water.length + ')</button>' : '';
      out += '<section class="gd-grp">' + ml(g.loc, '<span class="gd-cnt">' + g.items.length + '</span><span class="gd-sp"></span>' + right);
      g.items.forEach(function (x) { out += itemRow(x, false); });
      P.doneNow.forEach(function (x) { if (!x.undone && x.loc === g.loc) out += doneRow(x); });
      out += '</section>';
    });
    if (!nNow && !nDone) {
      out += '<div class="gd-calm"><span aria-hidden="true">🌿</span><b>Nothing needs you today</b><span>Your plants are on schedule. Water early in the day when you can; leaves dry before evening.</span></div>';
    }
    if (soon.length) {
      out += '<section class="gd-grp">' + ml('Coming up', '<span class="gd-cnt">' + soon.length + '</span>');
      soon.slice(0, 12).forEach(function (x) { out += itemRow(x, true); });
      if (soon.length > 12) out += '<p class="gd-fine">and ' + (soon.length - 12) + ' more this week</p>';
      out += '</section>';
    }
    return out;
  }
  function emptyStart() {
    return '<div class="gd-empty"><div class="gd-empty-art" aria-hidden="true">🪴🌱🍅</div>' +
      '<b>Start your garden</b>' +
      '<p>Add a houseplant or something you’re growing outside. You’ll get a “water today” list, its life cycle with expected dates, a photo log and, with your frost dates, a sowing calendar.</p>' +
      '<button type="button" class="gd-btn primary" data-act="add">' + SVG.plus + 'Add a plant</button>' +
      '<button type="button" class="gd-link" data-act="tab-lib">Browse the plant library</button>' +
      '<ul class="gd-teach"><li><b>💧 One tap</b> marks a task done; undo is right there.</li><li><b>🌿 Life cycles</b> from seed to harvest, or growth and rest for houseplants.</li><li><b>📅 Frost dates</b> in Settings turn on the sowing calendar.</li></ul></div>';
  }
  // Mark a task done (today) from anywhere; remembers it for the undo bar.
  function markDone(p, t, day, quiet) {
    day = day || P.today;
    if (!M.logTask(p, t, day, nowS())) { if (!quiet) toast('Already logged for ' + M.fmtDM(day), 'info', 1400); return false; }
    var c = p.care[t];
    if (c && c.s) M.setCare(p, t, { s: '' }, P.today, nowS());
    save();
    buzz();
    return true;
  }
  function doneToday(pid, t) {
    var p = plantById(pid);
    if (!p) return;
    var snz = p.care[t] && p.care[t].s;
    if (!markDone(p, t)) return;
    var i = P.doneNow.length;
    P.doneNow.push({ i: i, pid: pid, t: t, loc: M.groupOf(p), ic: M.TASK[t].ic, text: M.TASK[t].verb + ' ' + M.plantLabel(p), sub: 'just now', undone: false });
    showUndo(M.TASK[t].verb + ' ' + p.n, function () {
      var q = plantById(pid);
      if (q) { M.unlogTask(q, t, P.today, nowS()); if (snz) M.setCare(q, t, { s: snz }, P.today, nowS()); save(); }
      P.doneNow[i].undone = true;
    });
    render();
  }
  function undoRow(i) {
    var d = P.doneNow[i];
    if (!d || d.undone) return;
    var p = plantById(d.pid);
    if (p) { M.unlogTask(p, d.t, P.today, nowS()); save(); }
    d.undone = true;
    hideUndo();
    render();
  }
  function batchWater(loc) {
    var S = st(), d = M.dueItems(S, P.today, 0), done = [];
    d.items.forEach(function (x) {
      if (x.kind === 'task' && x.t === 'w' && x.due <= P.today && M.groupOf(x.p) === loc && markDone(x.p, 'w', P.today, true)) {
        done.push(x.p.id);
        P.doneNow.push({ i: P.doneNow.length, pid: x.p.id, t: 'w', loc: loc, ic: '💧', text: 'Watered ' + M.plantLabel(x.p), sub: 'just now', undone: false });
      }
    });
    if (!done.length) return;
    var first = P.doneNow.length - done.length;
    showUndo('Watered ' + plural(done.length, 'plant') + ' in ' + loc, function () {
      done.forEach(function (id, k) { var p = plantById(id); if (p) M.unlogTask(p, 'w', P.today, nowS()); P.doneNow[first + k].undone = true; });
      save();
    });
    render();
  }
  function advanceFromToday(pid) {
    var p = plantById(pid);
    if (!p) return;
    var prev = p.sh.slice(), s = M.advance(st(), p, P.today, nowS());
    if (!s) return;
    save(); buzz();
    showUndo(p.n + ': ' + s.n, function () { var q = plantById(pid); if (q) { q.sh = prev; q.shu = nowS(); save(); } });
    render();
  }
  function startPlanted(pid) {
    var p = plantById(pid);
    if (!p) return;
    var R = M.resolveStages(st(), p), id = M.idxOf(R.list, 'sown') >= 0 ? 'sown' : M.idxOf(R.list, 'transplanted') >= 0 ? 'transplanted' :
      M.idxOf(R.list, 'planted') >= 0 ? 'planted' : (R.list[1] || R.list[0]).id;
    var prev = p.sh.slice(), i = M.idxOf(R.list, id);
    if (!p.sh.length) p.sh.push([R.list[0].id, p.d0, R.list[0].n]);
    M.setStage(p, id, P.today, nowS(), R.list[i].n);
    if (p.pd) M.updatePlant(p, { pd: '' }, P.today, nowS());
    save(); buzz();
    showUndo(p.n + ': ' + R.list[i].n + ' today', function () { var q = plantById(pid); if (q) { q.sh = prev; q.shu = nowS(); save(); } });
    render();
  }

  // ---- the undo bar ---------------------------------------------------------------------------------
  function showUndo(msg, fn) {
    clearTimeout(P.undoT);
    P.undo = { fn: fn };
    P.undoEl.innerHTML = '<span>' + esc(msg) + '</span><button type="button" class="gd-link" data-act="undo">Undo</button>';
    P.undoEl.hidden = false;
    P.undoT = setTimeout(hideUndo, 6000);
  }
  function hideUndo() {
    if (!P) return;
    clearTimeout(P.undoT);
    P.undo = null;
    P.undoEl.hidden = true;
  }
  function runUndo() {
    if (!P.undo) return;
    var fn = P.undo.fn;
    hideUndo();
    fn();
    render();
  }

  // ---- sheets ---------------------------------------------------------------------------------------
  function openSheet(kind, html, data) {
    P.sheetKind = kind; P.sheetData = data || null;
    P.sheet.innerHTML = '<div class="gd-sheet-in" role="dialog" aria-modal="true">' + html + '</div>';
    P.sheet.hidden = false;
    var f = P.sheet.querySelector('[autofocus], input:not([type=hidden]), button');
    if (f && !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && f.tagName === 'INPUT')) try { f.focus({ preventScroll: true }); } catch (e) {}
    paintThumbs();
  }
  function closeSheet() {
    if (!P || P.sheet.hidden) return false;
    P.sheet.hidden = true;
    P.sheet.innerHTML = '';
    P.sheetKind = ''; P.sheetData = null;
    if (P.geoCtl) { try { P.geoCtl.abort(); } catch (e) {} P.geoCtl = null; }
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function sheetHead(title, sub) {
    return '<div class="gd-sh-h"><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') +
      '<span class="gd-sp"></span><button type="button" class="gd-ib sm" data-act="sheet-x" aria-label="Close">' + SVG.x + '</button></div>';
  }
  function snoozeSheet(pid, t, kind) {
    var p = plantById(pid);
    if (!p) return;
    var lab = kind === 'task' ? M.TASK[t].n + ' ' + p.n : kind === 'stage' ? 'Stage check: ' + p.n : (sowVerb(p) === 'Started' ? 'Start ' : sowVerb(p) === 'Sown' ? 'Sow ' : 'Plant ') + p.n;
    var opts = [[1, 'Tomorrow'], [2, 'In 2 days'], [3, 'In 3 days'], [7, 'Next week']];
    var html = sheetHead('Snooze', lab) + '<div class="gd-menu">' + opts.map(function (o) {
      return '<button type="button" class="gd-mi" data-act="snz-set" data-days="' + o[0] + '"><b>' + o[1] + '</b><span>' + esc(M.fmtDay(M.addDays(P.today, o[0]))) + '</span></button>';
    }).join('') + '</div>';
    if (kind === 'task') {
      html += '<div class="gd-row2"><label class="gd-fl"><span class="gd-ml">Done on another day</span><input type="date" class="gd-in" data-k="done-day" max="' + P.today + '" value="' + M.addDays(P.today, -1) + '"></label>' +
        '<button type="button" class="gd-btn" data-act="done-on">' + SVG.check + 'Log it</button></div>';
    }
    if (kind === 'stage') html += '<p class="gd-fine">Snoozing waits before asking again. To move it along now, open the plant.</p>';
    openSheet('snz', html, { pid: pid, t: t, kind: kind });
  }
  function applySnooze(days) {
    var d = P.sheetData, p = d && plantById(d.pid);
    if (!p) return closeSheet();
    var until = M.addDays(P.today, days), prev = p.care[d.t] ? p.care[d.t].s : '';
    M.snooze(p, d.t, until, nowS());
    save();
    closeSheet();
    showUndo('Snoozed until ' + M.fmtDay(until), function () { var q = plantById(d.pid); if (q) { M.setCare(q, d.t, { s: prev || '' }, P.today, nowS()); save(); } });
    render();
  }

  // ---- Plants ---------------------------------------------------------------------------------------
  var FILTERS = [['all', 'All'], ['in', 'Indoors'], ['out', 'Garden'], ['care', 'Needs care'], ['ended', 'Ended']];
  function plantMatches(p, q, f, dueIds) {
    var c = M.current(st(), p);
    if (f === 'ended') { if (!c.end) return false; }
    else if (c.end) return false;
    if (f === 'in' && !p.ind) return false;
    if (f === 'out' && p.ind) return false;
    if (f === 'care' && !dueIds[p.id] && p.stat === 'healthy') return false;
    if (!q) return true;
    var hay = M.fold([p.n, p.v, p.loc, p.src, p.tags.join(' '), M.CAT[p.cat] ? M.CAT[p.cat].n : '', c.s.n, M.statusOf(st(), p.stat).n].join(' '));
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function nextCare(p) {
    var best = null, c = M.current(st(), p);
    M.TASK_KEYS.forEach(function (t) {
      var f = M.taskInfo(st(), p, t, P.today, c);
      if (f.on && (!best || f.due < best.due)) best = { t: t, due: f.due, days: f.days };
    });
    return best;
  }
  function viewPlants() {
    var S = st();
    if (!S.plants.length) return emptyStart();
    var due = M.dueItems(S, P.today, 0), dueIds = {};
    due.items.forEach(function (x) { if (x.due <= P.today) dueIds[x.p.id] = 1; });
    var q = M.fold(P.q.trim()), list = S.plants.filter(function (p) { return plantMatches(p, q, P.filt, dueIds); });
    var counts = {};
    FILTERS.forEach(function (f) { counts[f[0]] = S.plants.filter(function (p) { return plantMatches(p, '', f[0], dueIds); }).length; });
    var view = G.local().view;
    var out = '<div class="gd-bar"><label class="gd-search">' + SVG.search +
      '<input type="search" class="gd-q" data-k="q" value="' + esc(P.q) + '" placeholder="Search plants, places, tags…" aria-label="Search plants" autocomplete="off" enterkeyhint="search"></label>' +
      '<div class="gd-seg sm" role="group" aria-label="Layout"><button type="button" class="' + (view === 'grid' ? 'on' : '') + '" data-act="pview" data-v="grid" aria-label="Grid" aria-pressed="' + (view === 'grid') + '">' + SVG.grid + '</button>' +
      '<button type="button" class="' + (view === 'list' ? 'on' : '') + '" data-act="pview" data-v="list" aria-label="List" aria-pressed="' + (view === 'list') + '">' + SVG.list + '</button></div></div>';
    out += '<div class="gd-chips" role="group" aria-label="Filter">' + FILTERS.map(function (f) {
      if (f[0] !== 'all' && f[0] !== P.filt && !counts[f[0]]) return '';
      return '<button type="button" class="gd-fchip' + (P.filt === f[0] ? ' on' : '') + '" data-act="filt" data-f="' + f[0] + '" aria-pressed="' + (P.filt === f[0]) + '">' + f[1] + ' <span>' + counts[f[0]] + '</span></button>';
    }).join('') + '</div>';
    if (!list.length) {
      out += '<div class="gd-none">' + (q ? 'No plants match “' + esc(P.q.trim()) + '”.' : P.filt === 'care' ? 'Everything is on schedule and healthy.' : 'Nothing here yet.') +
        (P.filt !== 'all' || q ? ' <button type="button" class="gd-link" data-act="filt" data-f="all" data-clear="1">Show all</button>' : '') + '</div>';
      return out;
    }
    var shown = list.slice(0, P.shown);
    out += '<div class="' + (view === 'grid' ? 'gd-grid' : 'gd-list') + '">';
    shown.forEach(function (p) { out += view === 'grid' ? plantCard(p, dueIds) : plantRow(p, dueIds); });
    out += '</div>';
    if (list.length > shown.length) out += '<button type="button" class="gd-more" data-act="more">Show ' + Math.min(PAGE, list.length - shown.length) + ' more of ' + (list.length - shown.length) + '</button>';
    return out;
  }
  function stageBar(p) {
    var g = M.progress(st(), p, P.today);
    if (g.end) return '<span class="gd-pbar end' + (g.died ? ' died' : '') + '"><i style="width:100%"></i></span>';
    return '<span class="gd-pbar' + (g.late ? ' late' : '') + '" role="img" aria-label="Stage ' + (g.idx + 1) + ' of ' + g.n + '"><i style="width:' + Math.round(g.pct * 100) + '%"></i></span>';
  }
  function careHint(p, dueIds) {
    var n = nextCare(p);
    if (!n) return '';
    var cls = n.days < 0 ? ' late' : n.days === 0 ? ' now' : '';
    return '<span class="gd-care' + cls + '">' + M.TASK[n.t].ic + ' ' + esc(n.days < 0 ? M.dueWord(n.days) : n.days === 0 ? 'today' : M.dueWord(n.days)) + '</span>';
  }
  function plantCard(p, dueIds) {
    var c = M.current(st(), p);
    return '<button type="button" class="gd-card" data-act="plant" data-id="' + esc(p.id) + '">' +
      '<span class="gd-cpic">' + picHtml(p, 'gd-cimg') + (p.stat !== 'healthy' ? '<span class="gd-cstat">' + statusChip(p) + '</span>' : '') + '</span>' +
      '<span class="gd-cbody"><b>' + esc(p.n) + '</b><span class="gd-cmeta">' + esc(p.v || M.groupOf(p)) + '</span>' +
      '<span class="gd-cstage">' + esc(c.s.n) + '</span>' + stageBar(p) + careHint(p, dueIds) + '</span></button>';
  }
  function plantRow(p, dueIds) {
    var c = M.current(st(), p);
    return '<button type="button" class="gd-prow" data-act="plant" data-id="' + esc(p.id) + '">' + picHtml(p, 'gd-rimg') +
      '<span class="gd-rbody"><span class="gd-rt"><b>' + esc(M.plantLabel(p)) + '</b>' + (p.stat !== 'healthy' ? statusChip(p) : '') + '</span>' +
      '<span class="gd-rmeta">' + esc(M.groupOf(p)) + ' · ' + esc(c.s.n) + '</span>' + stageBar(p) + '</span>' + careHint(p, dueIds) + '</button>';
  }

  // ---- one plant ------------------------------------------------------------------------------------
  function viewPlant() {
    var S = st(), p = plantById(P.pid);
    var c = M.current(S, p), g = M.progress(S, p, P.today);
    var right = '<button type="button" class="gd-ib" data-act="pmenu" aria-label="More actions" title="More">' + SVG.more + '</button>';
    var out = head(M.plantLabel(p), '', right);
    // hero
    var meta = [];
    if (M.CAT[p.cat]) meta.push(M.CAT[p.cat].n);
    meta.push(M.groupOf(p));
    meta.push((p.how === 'indoor' || p.how === 'direct' ? 'sown ' : 'since ') + M.fmtDM(p.d0, p.d0.slice(0, 4) !== P.today.slice(0, 4)));
    if (p.qty > 1) meta.push('× ' + p.qty);
    out += '<div class="gd-hero"><button type="button" class="gd-hpic" data-act="photo-add" aria-label="Add a photo" title="Add a photo">' + picHtml(p, 'gd-himg') + '<span class="gd-hcam">' + SVG.camera + '</span></button>' +
      '<div class="gd-hbody"><div class="gd-hmeta">' + esc(meta.join(' · ')) + '</div>' +
      (p.src ? '<div class="gd-hmeta">From ' + esc(p.src) + '</div>' : '') +
      '<div class="gd-hchips">' + statusChip(p, true) + (p.pet ? '<span class="gd-chip gd-c-amber" title="Harmful to cats and dogs if eaten">' + SVG.pet + 'Not pet-safe</span>' : '') +
      p.tags.map(function (t) { return '<span class="gd-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' +
      (p.sn && p.stat !== 'healthy' ? '<div class="gd-hnote">' + esc(p.sn) + '</div>' : '') + '</div></div>';
    // stage
    out += '<section class="gd-cardx">' + ml('Stage' + (g.end ? '' : ' · ' + (g.idx + 1) + ' of ' + g.n), '<span class="gd-sp"></span><button type="button" class="gd-link" data-act="edit-stages">Edit stages</button>');
    out += '<div class="gd-stage"><b class="gd-big">' + esc(c.s.n) + '</b><span>' + stageLine(p, c, g) + '</span></div>';
    out += segments(p, c);
    if (!g.end) {
      var j = M.nextIdx(c.R, c.idx), nx = j >= 0 ? c.R.list[j] : null;
      out += '<div class="gd-acts">' + (nx ? '<button type="button" class="gd-btn primary" data-act="advance">' + SVG.next + (c.s.k === 'plan' ? sowVerb(p) + ' — ' + esc(nx.n) : 'Now ' + esc(nx.n)) + '</button>' : '') +
        '<button type="button" class="gd-btn" data-act="pick-stage">Set stage…</button></div>';
      if (c.s.k === 'plan') out += planLine(p);
    } else {
      out += '<div class="gd-acts"><button type="button" class="gd-btn" data-act="pick-stage">Set stage…</button><button type="button" class="gd-btn" data-act="dup">' + SVG.plus + 'Plant again</button></div>';
    }
    out += '</section>';
    out += careCard(p, c);
    out += timelineCard(p);
    out += photosCard(p);
    if (/^(veg|herb|fruit)$/.test(p.cat) || M.idxOf(c.R.list, 'harvest') >= 0) out += harvestMini(p);
    out += aboutCard(p);
    return out;
  }
  function stageLine(p, c, g) {
    if (g.end) return esc('since ' + M.fmtDM(c.since, true));
    var bits = ['since ' + M.fmtDM(c.since)];
    if (c.s.k === 'plan') {
      var pd = M.planDate(st().cfg, p, P.today);
      bits = [pd ? 'start ' + (pd === P.today ? 'now' : M.rel(pd, P.today)) : 'set frost dates or a start date to plan'];
    } else if (g.exp) {
      var j = M.nextIdx(c.R, c.idx), nx = j >= 0 ? c.R.list[j].n : '';
      bits.push(g.late ? '<span class="gd-late">' + g.late + ' d past expected</span>' : (nx ? nx + ' expected ' : 'ends ') + M.rel(g.exp, P.today));
    } else bits.push('no set length');
    return bits.map(function (b) { return /^</.test(b) ? b : esc(b); }).join(' · ');
  }
  function planLine(p) {
    var fr = M.seasonFrost(st().cfg, P.today);
    var html = '<div class="gd-plan"><label class="gd-fl"><span class="gd-ml">Planned start</span><input type="date" class="gd-in" data-k="pd" value="' + esc(p.pd) + '" min="' + M.addDays(P.today, -30) + '"></label>';
    if (fr) {
      var w = M.windows(p, fr), win = M.planWindow(p, w);
      if (win) html += '<span class="gd-fine">Window: ' + esc(M.fmtDM(win[0])) + ' – ' + esc(M.fmtDM(win[1])) + (w.fs && w.fs !== win ? ' · fall ' + esc(M.fmtDM(w.fs[0])) + ' – ' + esc(M.fmtDM(w.fs[1])) : '') + '</span>';
    } else html += '<span class="gd-fine"><button type="button" class="gd-link" data-act="settings">Add frost dates</button> to see sowing windows.</span>';
    return html + '</div>';
  }
  function segments(p, c) {
    var list = c.R.list, cur = c.end ? list.length : c.idx, g = M.progress(st(), p, P.today);
    var html = '<div class="gd-segs" role="list">';
    list.forEach(function (s, i) {
      var cls = i < cur ? 'past' : i === cur ? 'cur' : '';
      if (s.k === 'end') cls += ' endseg';
      html += '<span role="listitem" class="gd-segx ' + cls + '" data-tip="' + esc(s.n + (s.d ? ' · ~' + s.d + ' d' : s.k === 'rest' ? ' · until spring' : '')) + '" aria-label="' + esc(s.n) + (i === cur ? ' (now)' : '') + '">' +
        (i === cur && !c.end ? '<i style="width:' + Math.round(g.frac * 100) + '%"></i>' : '') + '</span>';
    });
    return html + '</div>';
  }
  var WHY = { stage: 'paused in this stage', season: 'paused this season', planned: 'starts once it’s growing', ended: 'ended', off: 'off' };
  function careCard(p, c) {
    var S = st(), rows = '', off = [];
    M.TASK_KEYS.forEach(function (t) {
      var f = M.taskInfo(S, p, t, P.today, c);
      if (!f.base) { off.push(t); return; }
      var open = !!P.open[t], tk = M.TASK[t];
      var when = f.on ? (f.days < 0 ? '<span class="gd-late">' + esc(M.dueWord(f.days)) + '</span>' : f.days === 0 ? '<span class="gd-now">today</span>' : esc(M.dueWord(f.days))) : esc(WHY[f.why] || 'paused');
      var intv = f.on ? 'every ' + f.i + ' d' + (f.i !== f.base ? ' <span class="gd-faint">(' + f.base + ' base)</span>' : '') : 'every ' + f.base + ' d';
      rows += '<div class="gd-crow' + (open ? ' open' : '') + '">' +
        '<button type="button" class="gd-cmain" data-act="care-row" data-t="' + t + '" aria-expanded="' + open + '"><span class="gd-iic" aria-hidden="true">' + tk.ic + '</span>' +
        '<span class="gd-ctext"><b>' + tk.n + '</b><span>' + intv + (f.last ? ' · last ' + esc(M.rel(f.last, P.today)) : '') + '</span></span><span class="gd-cwhen">' + when + '</span></button>' +
        '<button type="button" class="gd-do sm" data-act="care-done" data-t="' + t + '" aria-label="' + esc(tk.verb + ' today') + '" title="' + esc(tk.verb + ' today') + '">' + SVG.check + '</button></div>';
      if (open) rows += careDetail(p, t, f);
    });
    var add = off.length ? '<label class="gd-addtask"><span class="gd-ml">Add</span><select class="gd-sel" data-k="care-add" aria-label="Add a care task"><option value="">Task…</option>' +
      off.map(function (t) { return '<option value="' + t + '">' + M.TASK[t].ic + ' ' + M.TASK[t].n + '</option>'; }).join('') + '</select></label>' : '';
    var adapt = '<label class="gd-tog"><input type="checkbox" data-k="adapt"' + (p.ad ? ' checked' : '') + '><span>Adjust watering and feeding for the season</span></label>';
    return '<section class="gd-cardx">' + ml('Care', '<span class="gd-sp"></span>' + add) + (rows || '<div class="gd-none">No care tasks yet — add one.</div>') + adapt + '</section>';
  }
  function careDetail(p, t, f) {
    var days = M.taskDays(p, t).slice(-8).reverse(), snz = p.care[t] && p.care[t].s;
    var html = '<div class="gd-cdet">';
    html += '<div class="gd-row2"><label class="gd-fl"><span class="gd-ml">Every</span><span class="gd-num"><input type="number" class="gd-in" data-k="care-int" data-t="' + t + '" min="0" max="3650" inputmode="numeric" value="' + f.base + '"><span>days</span></span></label>' +
      '<div class="gd-fl"><span class="gd-ml">Snooze</span><div class="gd-seg">' + [[1, '1 d'], [3, '3 d'], [7, '1 wk']].map(function (o) {
        return '<button type="button" data-act="care-snz" data-t="' + t + '" data-days="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div></div></div>';
    if (snz && snz >= P.today) html += '<p class="gd-fine">Snoozed until ' + esc(M.fmtDay(snz)) + ' · <button type="button" class="gd-link" data-act="care-unsnz" data-t="' + t + '">Clear</button></p>';
    if (f.on && f.i !== f.base) html += '<p class="gd-fine">Now every ' + f.i + ' days: ' + esc(adjustWhy(p, t)) + '.</p>';
    html += '<div class="gd-fl"><span class="gd-ml">History</span>' + (days.length ? '<div class="gd-hist">' + days.map(function (d) {
      return '<span class="gd-hday">' + esc(M.fmtDM(d, d.slice(0, 4) !== P.today.slice(0, 4))) + '<button type="button" class="gd-x" data-act="care-unlog" data-t="' + t + '" data-d="' + d + '" aria-label="Remove ' + esc(M.fmtDM(d)) + '">' + SVG.x + '</button></span>';
    }).join('') + '</div>' : '<span class="gd-fine">Not logged yet.</span>') + '</div>';
    html += '<div class="gd-row2"><label class="gd-fl"><span class="gd-ml">Log another day</span><input type="date" class="gd-in" data-k="care-day" data-t="' + t + '" max="' + P.today + '" value="' + M.addDays(P.today, -1) + '"></label>' +
      '<button type="button" class="gd-btn" data-act="care-logday" data-t="' + t + '">Log</button><span class="gd-sp"></span>' +
      '<button type="button" class="gd-link danger" data-act="care-off" data-t="' + t + '">Turn off</button></div>';
    return html + '</div>';
  }
  function adjustWhy(p, t) {
    var c = M.current(st(), p), bits = [];
    var sm = t === 'w' ? c.s.wm : t === 'f' ? c.s.fm : 1;
    if (sm !== 1) bits.push(c.s.n.toLowerCase() + ' × ' + sm);
    if (p.ad && (t === 'w' || t === 'f') && c.s.k !== 'rest') {
      var last = M.lastDone(p, t) || P.today, se = M.season(last, st().cfg.hemi), v = st().cfg.sm[t][se];
      if (v !== 1) bits.push(M.seasonName(se).toLowerCase() + ' × ' + v);
    }
    return bits.join(', ') || 'adjusted';
  }
  // Timeline: stage history and projections, notes, status changes and photos, newest first.
  function timelineCard(p) {
    var S = st(), proj = M.project(S, p, P.today), rows = [];
    proj.forEach(function (x, i) {
      if (x.proj) rows.push({ d: x.from, k: 'proj', html: '<b>' + esc(x.n) + '</b><span>expected</span>' });
      else {
        var hi = -1;
        for (var j = 0; j < p.sh.length; j++) if (p.sh[j][1] === x.from && p.sh[j][0] === x.id) hi = j;
        rows.push({ d: x.from, k: x.cur ? 'cur' : 'stage', html: '<b>' + esc(x.n) + '</b><span>' + (x.cur ? 'now' : esc(plural(M.diffDays(x.to, x.from), 'day'))) + '</span>' +
          (hi >= 0 && p.sh.length > 1 ? '<button type="button" class="gd-x" data-act="sh-del" data-i="' + hi + '" aria-label="Remove this stage entry">' + SVG.x + '</button>' : '') });
      }
    });
    p.ev.forEach(function (e) {
      var s = e.k === 's' ? M.statusOf(S, e.s) : null;
      rows.push({ d: e.d, k: e.k === 's' ? 'stat' : 'note', html: (s ? chip(s.c, s.n) + ' ' : '') + (e.t ? '<span class="gd-ntext">' + esc(e.t) + '</span>' : '') +
        '<button type="button" class="gd-x" data-act="ev-del" data-e="' + esc(e.id) + '" aria-label="Delete entry">' + SVG.x + '</button>' });
    });
    photosOf(p.id).forEach(function (ph) {
      rows.push({ d: ph.d, k: 'photo', html: '<button type="button" class="gd-tph" data-act="photo" data-ph="' + esc(ph.id) + '" aria-label="Photo from ' + esc(M.fmtDM(ph.d)) + '"><img ' +
        (thumbs[ph.id] ? 'src="' + esc(thumbs[ph.id]) + '"' : 'data-ph="' + esc(ph.id) + '"') + ' alt=""></button>' + (ph.n ? '<span class="gd-ntext">' + esc(ph.n) + '</span>' : '') });
    });
    var future = rows.filter(function (r) { return r.k === 'proj'; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var past = rows.filter(function (r) { return r.k !== 'proj'; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    var all = P.open.tl ? past : past.slice(0, 8);
    var html = '<section class="gd-cardx">' + ml('Timeline');
    html += '<div class="gd-addnote"><input type="text" class="gd-in" data-k="note" maxlength="1000" placeholder="Add a note — new leaf, moved to a brighter spot…" aria-label="Add a note" enterkeyhint="done">' +
      '<button type="button" class="gd-btn" data-act="note-add">Add</button></div>';
    html += '<ol class="gd-tl">';
    future.slice().reverse().forEach(function (r) { html += tlRow(r); });
    all.forEach(function (r) { html += tlRow(r); });
    html += '</ol>';
    if (past.length > all.length) html += '<button type="button" class="gd-more" data-act="tl-all">Show all ' + past.length + '</button>';
    return html + '</section>';
  }
  function tlRow(r) {
    return '<li class="gd-tli ' + r.k + '"><span class="gd-tld">' + esc(M.fmtDM(r.d, r.d.slice(0, 4) !== P.today.slice(0, 4))) + '</span><span class="gd-tlb">' + r.html + '</span></li>';
  }
  function photosCard(p) {
    var list = photosOf(p.id);
    var html = '<section class="gd-cardx">' + ml('Photos', '<span class="gd-cnt">' + list.length + '</span><span class="gd-sp"></span><button type="button" class="gd-link" data-act="photo-add">' + SVG.camera + 'Add photo</button>');
    if (!list.length) return html + '<p class="gd-fine">A photo every few weeks makes a growth log. Photos stay on this device; the cover syncs as a small thumbnail.</p></section>';
    html += '<div class="gd-phgrid">' + list.slice(0, P.open.ph ? MAX_PHOTOS : 8).map(function (ph) {
      return '<button type="button" class="gd-ph" data-act="photo" data-ph="' + esc(ph.id) + '" aria-label="Photo from ' + esc(M.fmtDM(ph.d)) + '"><img ' +
        (thumbs[ph.id] ? 'src="' + esc(thumbs[ph.id]) + '"' : 'data-ph="' + esc(ph.id) + '"') + ' alt=""><span>' + esc(M.fmtDM(ph.d)) + '</span></button>';
    }).join('') + '</div>';
    if (list.length > 8 && !P.open.ph) html += '<button type="button" class="gd-more" data-act="ph-all">Show all ' + list.length + '</button>';
    return html + '</section>';
  }
  function harvestMini(p) {
    var yr = P.today.slice(0, 4), s = M.harvestStats(st(), yr), mine = null;
    s.plants.forEach(function (x) { if (x.key === p.id) mine = x; });
    var tot = mine ? [mine.g ? M.fmtWeight(mine.g, units()) : '', mine.pc ? plural(mine.pc, 'piece') : '', mine.bunch ? plural(mine.bunch, 'bunch', 'bunches') : ''].filter(Boolean).join(' · ') : '';
    return '<section class="gd-cardx">' + ml('Harvest ' + yr, '<span class="gd-sp"></span><button type="button" class="gd-link" data-act="harv-new" data-id="' + esc(p.id) + '">' + SVG.plus + 'Log harvest</button>') +
      (tot ? '<div class="gd-stage"><b class="gd-big">' + esc(tot) + '</b><span>' + plural(mine.k, 'harvest') + ' this year</span></div>' : '<p class="gd-fine">Nothing picked yet this year.</p>') + '</section>';
  }
  function libEntry(id) {
    var L = G.lib;
    if (!L || !id) return null;
    for (var i = 0; i < L.list.length; i++) if (L.list[i].id === id) return L.list[i];
    return null;
  }
  function factRows(list) {
    return '<dl class="gd-facts">' + list.filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function aboutCard(p) {
    var e = libEntry(p.lib), u = units(), rows = [];
    rows.push(['Light', p.light]);
    if (e) { rows.push(['Water', M.WATER[e.water]]); rows.push(['Humidity', M.HUMID[e.hum]]); rows.push(['Temperature', M.fmtTemp(e.t[0], u) + ' – ' + M.fmtTemp(e.t[1], u)]); }
    rows.push(['Soil', p.soil]);
    if (!p.ind) rows.push(['Frost', M.FROST[p.fr]]);
    if (p.sp) rows.push(['Spacing', M.fmtLen(p.sp, u) + ' apart']);
    if (p.germ) rows.push(['Germination', '~' + p.germ + ' days']);
    if (p.dtm) rows.push(['Maturity', '~' + p.dtm + ' days from ' + (p.df === 'tp' ? 'transplanting' : 'sowing')]);
    rows.push(['Start', M.HOWS[p.how]]);
    var fr = !p.ind && M.seasonFrost(st().cfg, P.today), w = fr ? M.windows(p, fr) : null;
    if (w) {
      var wl = function (k) { return w[k] ? M.fmtDM(w[k][0]) + ' – ' + M.fmtDM(w[k][1]) : ''; };
      rows.push(['Start indoors', wl('si')]); rows.push(['Sow outdoors', wl('ds')]); rows.push(['Plant out', wl('tp')]); rows.push(['Fall sowing', wl('fs')]);
      if (w.hv.length) rows.push(['Harvest', w.hv.map(function (h) { return M.fmtDM(h[0]) + ' – ' + M.fmtDM(h[1]); }).join(', ')]);
    }
    var html = '<section class="gd-cardx">' + ml('About') + factRows(rows);
    if (e && e.tip) html += '<p class="gd-tipline">' + esc(e.tip) + '</p>';
    if (p.note) html += '<p class="gd-pnote">' + esc(p.note) + '</p>';
    html += '<p class="gd-fine">General guidance only — homes, climates and plants vary. Watch the plant: drooping, yellowing or crisp edges say more than a schedule.</p>';
    return html + '</section>';
  }
  function pmenu() {
    var p = plantById(P.pid);
    if (!p) return;
    var c = M.current(st(), p);
    var html = sheetHead(M.plantLabel(p)) + '<div class="gd-menu">' +
      '<button type="button" class="gd-mi" data-act="edit"><b>Edit details</b><span>Name, place, care intervals, growing info</span></button>' +
      '<button type="button" class="gd-mi" data-act="ins-plant"><b>Insert summary into the note</b><span>Stage, status, care table and what’s next</span></button>' +
      '<button type="button" class="gd-mi" data-act="dup"><b>Plant again</b><span>A new planting with the same details (succession)</span></button>' +
      (c.end ? '' : '<button type="button" class="gd-mi" data-act="end" data-s="_done"><b>Mark as done</b><span>Season over or passed on — keeps its history</span></button>' +
        '<button type="button" class="gd-mi" data-act="end" data-s="_died"><b>Mark as died</b><span>It happens — keeps its history</span></button>') +
      '<button type="button" class="gd-mi danger" data-act="del"><b>Delete plant</b><span>Removes it, its history and its photos</span></button></div>';
    openSheet('pmenu', html);
  }
  function statusSheet() {
    var p = plantById(P.pid);
    if (!p) return;
    var html = sheetHead('Status', p.n) + '<div class="gd-stgrid">' + M.statusList(st()).map(function (s) {
      return '<button type="button" class="gd-chip big ' + tint(s.c) + (s.id === p.stat ? ' on' : '') + '" data-act="set-status" data-s="' + esc(s.id) + '" aria-pressed="' + (s.id === p.stat) + '"><span class="gd-dot"></span>' + esc(s.n) + '</button>';
    }).join('') + '</div>' +
      '<label class="gd-fl"><span class="gd-ml">Note (optional)</span><input type="text" class="gd-in" data-k="stat-note" maxlength="200" placeholder="What did you notice?" value=""></label>' +
      '<p class="gd-fine">Each change goes on the timeline. Add your own statuses in Settings.</p>';
    openSheet('status', html);
  }
  function stagePicker() {
    var p = plantById(P.pid);
    if (!p) return;
    var c = M.current(st(), p);
    var html = sheetHead('Set stage', 'From ' + M.fmtDay(P.today)) +
      '<label class="gd-fl"><span class="gd-ml">Since</span><input type="date" class="gd-in" data-k="stage-day" max="' + P.today + '" value="' + P.today + '"></label><div class="gd-menu">' +
      c.R.list.map(function (s, i) {
        return '<button type="button" class="gd-mi' + (i === c.idx && !c.end ? ' on' : '') + '" data-act="stage-pick" data-s="' + esc(s.id) + '"><b>' + esc(s.n) + '</b><span>' +
          (s.k === 'plan' ? 'not started yet' : s.k === 'rest' ? 'resting — less water, no feeding' : s.k === 'end' ? 'the end of its life cycle' : s.d ? '~' + plural(s.d, 'day') : '') + '</span></button>';
      }).join('') +
      '<button type="button" class="gd-mi" data-act="stage-pick" data-s="_done"><b>Done</b><span>finished or given away</span></button>' +
      '<button type="button" class="gd-mi" data-act="stage-pick" data-s="_died"><b>Died</b><span>keeps its history</span></button></div>';
    openSheet('stage', html);
  }
  function photoViewer(phId) {
    var p = plantById(P.pid), list = photosOf(P.pid), i = -1;
    for (var k = 0; k < list.length; k++) if (list[k].id === phId) i = k;
    if (!p || i < 0) return;
    var ph = list[i], age = M.diffDays(ph.d, p.d0);
    var html = sheetHead(M.fmtDay(ph.d, true), age >= 0 ? plural(age, 'day') + ' since ' + (p.how === 'plant' ? 'planting' : 'sowing') : '') +
      '<div class="gd-viewer"><img class="gd-vimg" alt="Photo of ' + esc(p.n) + '" ' + (thumbs[ph.id] ? 'src="' + esc(thumbs[ph.id]) + '"' : '') + '>' +
      (i < list.length - 1 ? '<button type="button" class="gd-vnav prev" data-act="ph-go" data-ph="' + esc(list[i + 1].id) + '" aria-label="Older photo">' + SVG.back + '</button>' : '') +
      (i > 0 ? '<button type="button" class="gd-vnav next" data-act="ph-go" data-ph="' + esc(list[i - 1].id) + '" aria-label="Newer photo">' + SVG.next + '</button>' : '') + '</div>' +
      '<input type="text" class="gd-in" data-k="ph-note" maxlength="200" placeholder="Caption" value="' + esc(ph.n) + '" aria-label="Caption">' +
      '<div class="gd-acts"><button type="button" class="gd-btn" data-act="ph-cover">Use as cover</button><span class="gd-sp"></span><button type="button" class="gd-btn danger-q" data-act="ph-del">Delete</button></div>';
    openSheet('photo', html, { id: ph.id });
    Cade.idbStore.get(PH_FULL + ph.id).then(function (src) {
      if (!P || !P.sheetData || P.sheetData.id !== ph.id || typeof src !== 'string') return;
      var im = P.sheet.querySelector('.gd-vimg');
      if (im) im.src = src;
    });
  }
