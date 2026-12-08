/* Plants & Garden — the panel (lazy-loaded by garden-core.js on first open).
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
      hideTip();
      var had = P.main.contains(doc().activeElement), fk = had ? focusKey(doc().activeElement) : '';
      P.main.innerHTML = html;
      P.html = html;
      P.main.scrollTop = keep;
      // The focused control was replaced: focus its twin (same action), else the panel, so keys stay here.
      if (had) {
        var twin = fk ? P.main.querySelector(fk) : null;
        try { (twin || P.root).focus({ preventScroll: true }); } catch (e) {}
      }
    }
    P.key = key;
    paintThumbs();
  }
  function focusKey(el) {
    if (!el || !el.getAttribute) return '';
    var parts = ['data-act', 'data-id', 'data-t', 'data-f', 'data-k', 'data-v', 'data-g', 'data-i', 'data-se', 'data-c'].filter(function (a) { return el.hasAttribute(a); }).map(function (a) {
      return '[' + a + '="' + String(el.getAttribute(a)).replace(/["\\]/g, '\\$&') + '"]';
    });
    return parts.length ? el.tagName.toLowerCase() + parts.join('') : '';
  }
  function renderTabs() {
    var cur = tabOf(P.view), d = M.dueItems(st(), P.today, 0), n = d.due;
    var html = TABS.map(function (t) {
      var on = t[0] === cur;
      return '<button type="button" role="tab" class="gd-tab' + (on ? ' on' : '') + '" data-tab="' + t[0] + '" aria-selected="' + on + '">' + t[1] +
        (t[0] === 'today' && n ? ' <span class="gd-badge' + (d.over ? ' over' : '') + '">' + n + '</span>' : '') + '</button>';
    }).join('');
    if (P.tabsHtml !== html) {
      var a = doc().activeElement, ft = a && P.tabs.contains(a) ? a.getAttribute('data-tab') : '';
      P.tabs.innerHTML = html; P.tabsHtml = html;
      if (ft) { var tb = P.tabs.querySelector('[data-tab="' + ft + '"]'); if (tb) try { tb.focus({ preventScroll: true }); } catch (e) {} }
    }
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
      out += '<section class="gd-grp">' + ml(g.loc, (g.items.length ? '<span class="gd-cnt">' + g.items.length + '</span>' : '') + '<span class="gd-sp"></span>' + right);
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
    P.doneNow.push({ i: i, pid: pid, t: t, loc: M.groupOf(p), ic: M.TASK[t].ic, text: M.taskText(t, M.plantLabel(p), true), sub: 'just now', undone: false });
    showUndo(M.taskText(t, p.n, true), function () {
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
    var d0 = M.startedOn(S, p, c);
    meta.push((c.s.k === 'plan' ? 'added ' : p.how === 'indoor' || p.how === 'direct' ? 'sown ' : 'since ') + M.fmtDM(d0, d0.slice(0, 4) !== P.today.slice(0, 4)));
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
      out += '<div class="gd-acts">' + (nx ? '<button type="button" class="gd-btn primary" data-act="advance">' + SVG.next + (c.s.k === 'plan' ? sowVerb(p) + ' — ' + esc(nx.n) : 'Move to ' + esc(nx.n)) + '</button>' : '') +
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
        rows.push({ d: x.from, k: x.cur ? 'cur' : 'stage', html: '<b>' + esc(x.n) + '</b><span>' + (x.cur ? 'now' : x.to === x.from ? 'same day' : esc(plural(M.diffDays(x.to, x.from), 'day'))) + '</span>' +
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
    rows.forEach(function (r, i) { r.i = i; });
    var future = rows.filter(function (r) { return r.k === 'proj'; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i; });
    var past = rows.filter(function (r) { return r.k !== 'proj'; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.i - a.i; });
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
    var yr = r.d.slice(0, 4) !== P.today.slice(0, 4) ? '<small>' + r.d.slice(0, 4) + '</small>' : '';
    return '<li class="gd-tli ' + r.k + '"><span class="gd-tld">' + esc(M.fmtDM(r.d)) + yr + '</span><span class="gd-tlb">' + r.html + '</span></li>';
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

  // ---- adding plants --------------------------------------------------------------------------------
  function addSheet() {
    var html = sheetHead('Add a plant') +
      '<label class="gd-search"><span>' + SVG.search + '</span><input type="search" class="gd-q" data-k="add-q" placeholder="Search the library — basil, monstera, tomato…" aria-label="Search the plant library" autocomplete="off" enterkeyhint="search" autofocus></label>' +
      '<div class="gd-addres"></div>';
    openSheet('add', html);
    G.loadLib().then(function () { if (P && P.sheetKind === 'add') fillAddResults(''); }, function () {
      if (P && P.sheetKind === 'add') P.sheet.querySelector('.gd-addres').innerHTML = customRow('') + '<p class="gd-fine">The library couldn’t load — you can still add your own.</p>';
    });
  }
  function customRow(q) {
    return '<button type="button" class="gd-lrow custom" data-act="custom" data-n="' + esc(q) + '"><span class="gd-lic">✏️</span><span class="gd-lt"><b>' + (q ? 'Add “' + esc(q) + '” as your own' : 'Your own plant') + '</b><span>Start blank and set everything yourself</span></span></button>';
  }
  function libSearch(q, cat, pet) {
    var L = G.lib ? G.lib.list : [], f = M.fold(q.trim());
    return L.filter(function (e) {
      if (cat && e.cat !== cat) return false;
      if (pet && e.pet) return false;
      if (!f) return true;
      return M.fold(e.n + ' ' + e.sci + ' ' + (M.CAT[e.cat] ? M.CAT[e.cat].n : '')).indexOf(f) !== -1;
    }).sort(function (a, b) {
      if (f) { var ai = M.fold(a.n).indexOf(f) === 0 ? 0 : 1, bi = M.fold(b.n).indexOf(f) === 0 ? 0 : 1; if (ai !== bi) return ai - bi; }
      return a.n < b.n ? -1 : 1;
    });
  }
  function libRow(e, act) {
    return '<button type="button" class="gd-lrow" data-act="' + act + '" data-lib="' + esc(e.id) + '"><span class="gd-lic ' + tint(CAT_TINT[e.cat]) + '" aria-hidden="true">' + esc(e.ic) + '</span>' +
      '<span class="gd-lt"><b>' + esc(e.n) + '</b><span><i>' + esc(e.sci) + '</i> · ' + esc(M.CAT[e.cat].n) + '</span></span>' +
      (e.pet ? '<span class="gd-petx" title="Harmful to pets if eaten" aria-label="Not pet-safe">' + SVG.pet + '</span>' : '') + '</button>';
  }
  function fillAddResults(q) {
    var box = P.sheet.querySelector('.gd-addres');
    if (!box) return;
    var res = libSearch(q, '', false);
    box.innerHTML = customRow(q.trim()) + (res.length ? res.slice(0, 40).map(function (e) { return libRow(e, 'lib-pick'); }).join('') : '<p class="gd-fine">No match in the library.</p>');
  }
  function newForm(f, editId) {
    var S = st(), t = P.today, care = {};
    M.TASK_KEYS.forEach(function (k) { care[k] = f.care && f.care[k] ? f.care[k] : 0; });
    var cat = f.cat || 'house';
    var form = {
      edit: editId || '', n: f.n || '', v: f.v || '', cat: cat, ty: f.ty || M.defaultType(cat), ic: f.ic || '', loc: f.loc || '', d0: f.d0 || t, src: f.src || '',
      qty: f.qty || 1, how: f.how || (cat === 'house' ? 'plant' : 'plant'), ind: f.ind != null ? !!f.ind : cat === 'house', pet: !!f.pet, light: f.light || '', soil: f.soil || '',
      germ: f.germ || 0, dtm: f.dtm || 0, df: f.df || 'sow', sp: f.sp || 0, fr: f.fr || 'tender', tags: (f.tags || []).join(', '), note: f.note || '',
      care: care, stage: '', since: t, wnow: !editId && cat === 'house', lib: f.lib || '', si: f.si, ds: f.ds, tp: f.tp, fs: f.fs, sk: f.sk, sd: f.sd, goal: f.goal,
    };
    if (!editId) {
      var tmp = M.makePlant(formFields(form), 'tmp', t, 0, S);
      form.stage = defaultStage(tmp);
    }
    return form;
  }
  // The stage a new plant most likely is in.
  function defaultStage(p) {
    var R = M.resolveStages(st(), p), at = function (id) { return M.idxOf(R.list, id) >= 0; };
    if (p.cat === 'house' || (p.ind && !p.si && !p.ds)) {
      // Indoors in the rest season (fall–winter), a plant is most likely resting.
      if (at('rest') && M.restSpan(st().cfg, p, P.today)[0] === P.today) return 'rest';
      return at('growth') ? 'growth' : R.list[0].id;
    }
    if (p.how === 'plant') return at('transplanted') ? 'transplanted' : at('planted') ? 'planted' : R.list[0].id;
    return R.list[0].id;
  }
  function formFields(F) {
    return {
      n: F.n, v: F.v, cat: F.cat, ty: F.ty, ic: F.ic, loc: F.loc, d0: F.d0, src: F.src, qty: F.qty, how: F.how, ind: F.ind ? 1 : 0, pet: F.pet ? 1 : 0,
      light: F.light, soil: F.soil, germ: F.germ, dtm: F.dtm, df: F.df, sp: F.sp, fr: F.fr, note: F.note, lib: F.lib,
      tags: String(F.tags || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      si: F.si, ds: F.ds, tp: F.tp, fs: F.fs, sk: F.sk || [], sd: F.sd || {}, goal: F.goal || '',
    };
  }
  function startAdd(f) {
    closeSheet();
    P.form = newForm(f || {});
    go('form');
  }
  function startEdit() {
    var p = plantById(P.pid);
    if (!p) return;
    var f = {};
    ['n', 'v', 'cat', 'ty', 'ic', 'loc', 'd0', 'src', 'qty', 'how', 'ind', 'pet', 'light', 'soil', 'germ', 'dtm', 'df', 'sp', 'fr', 'note', 'lib', 'si', 'ds', 'tp', 'fs', 'sk', 'sd', 'goal', 'tags'].forEach(function (k) { f[k] = p[k]; });
    f.care = {};
    M.TASK_KEYS.forEach(function (t) { f.care[t] = p.care[t] ? p.care[t].i : 0; });
    closeSheet();
    P.form = newForm(f, p.id);
    go('form');
  }
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function fld(label, inner, cls) { return '<label class="gd-fl' + (cls ? ' ' + cls : '') + '"><span class="gd-ml">' + esc(label) + '</span>' + inner + '</label>'; }
  function locations() {
    var seen = {}, out = [];
    st().plants.forEach(function (p) { if (p.loc && !seen[p.loc]) { seen[p.loc] = 1; out.push(p.loc); } });
    st().beds.forEach(function (b) { if (!seen[b.n]) { seen[b.n] = 1; out.push(b.n); } });
    return out.sort();
  }
  function viewForm() {
    var F = P.form, S = st(), garden = F.cat !== 'house';
    var out = head(F.edit ? 'Edit ' + (F.n || 'plant') : 'New plant', F.lib ? 'From the library' : '');
    out += '<div class="gd-form">';
    out += '<div class="gd-row2">' + fld('Name', '<input type="text" class="gd-in" data-f="n" maxlength="60" required value="' + esc(F.n) + '" placeholder="Monstera, Cherry tomato…"' + (F.n ? '' : ' autofocus') + '>', 'grow') +
      fld('Icon', '<input type="text" class="gd-in gd-ico" data-f="ic" maxlength="8" value="' + esc(F.ic) + '" placeholder="' + esc(M.CAT[F.cat].ic) + '">') + '</div>';
    out += '<div class="gd-row2">' + fld('Variety or nickname', '<input type="text" class="gd-in" data-f="v" maxlength="60" value="' + esc(F.v) + '" placeholder="Sungold, ‘Big Fern’…">', 'grow') +
      fld('Qty', '<input type="number" class="gd-in gd-n3" data-f="qty" min="1" max="9999" inputmode="numeric" value="' + F.qty + '">') + '</div>';
    out += '<div class="gd-row2">' + fld('Kind', '<select class="gd-sel" data-f="cat">' + M.CATS.map(function (c) { return opt(c.k, c.ic + ' ' + c.n, F.cat); }).join('') + '</select>', 'grow') +
      fld('Life cycle', '<select class="gd-sel" data-f="ty">' + M.typeList(S).map(function (t) { return opt(t.id, t.n, F.ty); }).join('') + '</select>', 'grow') + '</div>';
    var locs = locations();
    out += '<div class="gd-row2">' + fld('Where', '<input type="text" class="gd-in" data-f="loc" maxlength="40" list="gd-locs" value="' + esc(F.loc) + '" placeholder="' + (garden ? 'Raised bed, Patio pots…' : 'Living room, Kitchen sill…') + '">' +
      '<datalist id="gd-locs">' + locs.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>', 'grow') +
      fld(garden ? 'Sown / planted' : 'Acquired', '<input type="date" class="gd-in" data-f="d0" max="' + M.addDays(P.today, 400) + '" value="' + esc(F.d0) + '">') + '</div>';
    if (garden) {
      out += fld('How it starts', '<div class="gd-seg wide" role="group">' + [['indoor', 'Seeds indoors'], ['direct', 'Sown outside'], ['plant', 'A start / bulb']].map(function (o) {
        return '<button type="button" class="' + (F.how === o[0] ? 'on' : '') + '" data-act="f-how" data-v="' + o[0] + '" aria-pressed="' + (F.how === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>');
    }
    if (!F.edit) {
      var tmp = M.makePlant(formFields(F), 'tmp', P.today, 0, S), R = M.resolveStages(S, tmp);
      if (M.idxOf(R.list, F.stage) < 0) F.stage = defaultStage(tmp);
      out += '<div class="gd-row2">' + fld('Stage now', '<select class="gd-sel" data-f="stage">' + R.list.filter(function (s) { return s.k !== 'end'; }).map(function (s) { return opt(s.id, s.n, F.stage); }).join('') + '</select>', 'grow') +
        (F.stage !== R.list[0].id || R.list[0].k !== 'plan' ? fld('Since', '<input type="date" class="gd-in" data-f="since" max="' + P.today + '" value="' + esc(F.since) + '">') : '') + '</div>';
    }
    out += '<div class="gd-sub">' + ml('Care — every how many days', '<span class="gd-fine">0 = off</span>') + '<div class="gd-cgrid">' + M.TASK_KEYS.map(function (t) {
      if (t === 's' && !garden) return '';
      return '<label class="gd-cin"><span>' + M.TASK[t].ic + ' ' + M.TASK[t].n + '</span><input type="number" class="gd-in" data-f="care" data-t="' + t + '" min="0" max="3650" inputmode="numeric" value="' + (F.care[t] || 0) + '"></label>';
    }).join('') + '</div>';
    if (!F.edit && F.care.w) out += '<label class="gd-tog"><input type="checkbox" data-f="wnow"' + (F.wnow ? ' checked' : '') + '><span>Watered today</span></label>';
    out += '</div>';
    out += '<details class="gd-more-f"' + (F.edit ? ' open' : '') + '><summary><span class="gd-ml">Growing details</span></summary>';
    out += '<div class="gd-row2">' + fld('Light', '<input type="text" class="gd-in" data-f="light" maxlength="200" list="gd-lights" value="' + esc(F.light) + '"><datalist id="gd-lights">' +
      Object.keys(M.LIGHT).map(function (k) { return '<option value="' + esc(M.LIGHT[k]) + '">'; }).join('') + '</datalist>', 'grow') +
      fld('Frost', '<select class="gd-sel" data-f="fr">' + Object.keys(M.FROST).map(function (k) { return opt(k, M.FROST[k], F.fr); }).join('') + '</select>') + '</div>';
    out += fld('Soil', '<input type="text" class="gd-in" data-f="soil" maxlength="200" value="' + esc(F.soil) + '" placeholder="Chunky aroid mix, rich garden soil…">');
    out += '<div class="gd-row2">' + fld('Days to sprout', '<input type="number" class="gd-in gd-n3" data-f="germ" min="0" max="365" inputmode="numeric" value="' + (F.germ || '') + '" placeholder="–">') +
      fld('Days to maturity', '<input type="number" class="gd-in gd-n3" data-f="dtm" min="0" max="1500" inputmode="numeric" value="' + (F.dtm || '') + '" placeholder="–">') +
      fld('Counted from', '<select class="gd-sel" data-f="df">' + opt('sow', 'sowing', F.df) + opt('tp', 'transplanting', F.df) + '</select>', 'grow') + '</div>';
    out += '<div class="gd-row2">' + fld('Spacing (' + lenUnit() + ')', '<input type="number" class="gd-in gd-n3" data-f="sp" min="0" max="2000" inputmode="numeric" value="' + (F.sp ? lenIn(F.sp) : '') + '" placeholder="–">') +
      fld('Source', '<input type="text" class="gd-in" data-f="src" maxlength="80" value="' + esc(F.src) + '" placeholder="Nursery, seed packet, a friend…">', 'grow') + '</div>';
    out += '<label class="gd-tog"><input type="checkbox" data-f="ind"' + (F.ind ? ' checked' : '') + '><span>Lives indoors</span></label>';
    out += '<label class="gd-tog"><input type="checkbox" data-f="pet"' + (F.pet ? ' checked' : '') + '><span>Harmful to pets if eaten</span></label>';
    out += fld('Tags', '<input type="text" class="gd-in" data-f="tags" maxlength="200" value="' + esc(F.tags) + '" placeholder="heirloom, gift, cutting">');
    out += fld('Notes', '<textarea class="gd-ta" data-f="note" maxlength="2000" rows="3" placeholder="Anything worth remembering">' + esc(F.note) + '</textarea>');
    out += '</details>';
    out += '<div class="gd-acts end"><button type="button" class="gd-btn" data-act="back">Cancel</button><button type="button" class="gd-btn primary" data-act="form-save">' + (F.edit ? 'Save' : 'Add plant') + '</button></div>';
    return out + '</div>';
  }
  function readFormField(el) {
    var F = P.form, k = el.getAttribute('data-f');
    if (!F || !k) return;
    if (k === 'care') { F.care[el.getAttribute('data-t')] = Math.max(0, Math.min(3650, parseInt(el.value, 10) || 0)); return; }
    if (k === 'ind' || k === 'pet' || k === 'wnow') { F[k] = el.checked; return; }
    if (k === 'qty') { F.qty = Math.max(1, parseInt(el.value, 10) || 1); return; }
    if (k === 'germ' || k === 'dtm') { F[k] = Math.max(0, parseInt(el.value, 10) || 0); return; }
    if (k === 'sp') { F.sp = lenOut(el.value); return; }
    F[k] = el.value;
    if (k === 'cat') {
      F.ty = M.defaultType(F.cat);
      if (F.cat === 'house') { F.ind = true; F.how = 'plant'; } else F.ind = false;
      render(true);
    } else if (k === 'ty') render(true);
  }
  function saveForm() {
    var F = P.form, S = st();
    var fields = P.main.querySelectorAll('[data-f]');
    for (var i = 0; i < fields.length; i++) readFormField(fields[i]);
    if (!String(F.n).trim()) {
      toast('Give it a name first', 'error', 1600);
      var n = P.main.querySelector('[data-f="n"]');
      if (n) n.focus();
      return;
    }
    var f = formFields(F), ns = nowS();
    if (F.edit) {
      var p = plantById(F.edit);
      if (!p) { back(); return; }
      M.updatePlant(p, f, P.today, ns);
      M.TASK_KEYS.forEach(function (t) {
        var cur = p.care[t] ? p.care[t].i : 0, want = F.care[t] || 0;
        if (cur !== want) M.setCare(p, t, { i: want }, P.today, ns);
      });
      save();
      toast('Saved', 'success', 1000);
      back();
      return;
    }
    if (S.plants.length >= M.MAX_PLANTS) { toast('That’s ' + M.MAX_PLANTS + ' plants — mark some done or delete them first', 'error', 3000); return; }
    f.care = {};
    M.TASK_KEYS.forEach(function (t) { if (F.care[t]) f.care[t] = F.care[t]; });
    f.stage = F.stage; f.since = F.since && F.since <= P.today ? F.since : P.today;
    if (F.wnow && F.care.w) f.last = { w: P.today };
    var np = M.makePlant(f, uid('p'), P.today, ns, S);
    M.addPlant(S, np);
    save();
    buzz();
    toast(np.n + ' added', 'success', 1400);
    P.form = null;
    P.stack = [];
    P.view = 'plants';
    go('plant', { pid: np.id });
  }
  function duplicate() {
    var p = plantById(P.pid);
    if (!p) return;
    var f = {};
    ['n', 'v', 'cat', 'ty', 'ic', 'loc', 'src', 'qty', 'how', 'ind', 'pet', 'light', 'soil', 'germ', 'dtm', 'df', 'sp', 'fr', 'lib', 'si', 'ds', 'tp', 'fs', 'sk', 'sd', 'goal', 'tags'].forEach(function (k) { f[k] = p[k]; });
    f.care = {};
    M.TASK_KEYS.forEach(function (t) { if (p.care[t] && p.care[t].i) f.care[t] = p.care[t].i; });
    f.d0 = P.today;
    closeSheet();
    P.form = newForm(f);
    P.form.stage = M.resolveStages(st(), M.makePlant(formFields(P.form), 'tmp', P.today, 0, st())).list[0].id;
    go('form');
  }

  // ---- Garden: beds, calendar, harvests ------------------------------------------------------------
  function viewGarden() {
    var out = '<div class="gd-seg wide gd-gsub" role="tablist">' + [['beds', 'Beds'], ['cal', 'Calendar'], ['harv', 'Harvests']].map(function (o) {
      return '<button type="button" role="tab" class="' + (P.gsub === o[0] ? 'on' : '') + '" data-act="gsub" data-g="' + o[0] + '" aria-selected="' + (P.gsub === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
    return out + (P.gsub === 'cal' ? viewCal() : P.gsub === 'harv' ? viewHarv() : viewBeds());
  }
  function miniBed(b) {
    var cells = '', S = st();
    var scale = Math.max(b.w, b.h) > 12 ? 4 : 6;
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var pid = b.cells[x + ',' + y], p = pid ? M.findPlant(S, pid) : null;
      cells += '<i class="' + (p ? tint(CAT_TINT[p.cat]) + ' on' : '') + '"></i>';
    }
    return '<span class="gd-mini" style="grid-template-columns:repeat(' + b.w + ',' + scale + 'px)">' + cells + '</span>';
  }
  function viewBeds() {
    var S = st(), out = '';
    if (!S.beds.length) {
      return out + '<div class="gd-empty sm"><div class="gd-empty-art" aria-hidden="true">🟫🌱🟫</div><b>Plan a bed or a group of pots</b>' +
        '<p>Draw a raised bed, a row or a container as a grid of squares, then paint your plants onto it. Each square shows how many plants fit by their spacing, and crowding is flagged.</p>' +
        '<button type="button" class="gd-btn primary" data-act="bed-new">' + SVG.plus + 'New bed</button></div>';
    }
    out += '<div class="gd-beds">' + S.beds.map(function (b) {
      var rep = M.bedReport(S, b), used = Object.keys(b.cells).length;
      return '<button type="button" class="gd-bedc" data-act="bed" data-id="' + esc(b.id) + '">' + miniBed(b) + '<span class="gd-rbody"><b>' + esc(b.n) + '</b><span class="gd-rmeta">' +
        b.w + ' × ' + b.h + ' squares of ' + esc(M.fmtLen(b.cs, units())) + ' · ' + plural(rep.length, 'plant') + (used ? ' · ' + used + '/' + (b.w * b.h) + ' used' : '') + '</span>' +
        (rep.some(function (r) { return r.crowded; }) ? '<span class="gd-late">crowded</span>' : '') + '</span></button>';
    }).join('') + '</div>';
    return out + '<button type="button" class="gd-btn" data-act="bed-new">' + SVG.plus + 'New bed</button>';
  }
  function newBed() {
    var S = st(), cs = units() === 'metric' ? 30 : 30;      // ~1 ft squares either way
    var b = M.makeBed({ n: 'Bed ' + (S.beds.length + 1), w: 4, h: 8, cs: cs }, uid('b'), S.beds.length ? S.beds[S.beds.length - 1].o + 1 : 0, nowS());
    S.beds.push(b);
    save();
    go('bed', { bedId: b.id });
  }
  function viewBed() {
    var S = st(), b = M.findBed(S, P.bedId), out = head(b.n, b.kind === 'pot' ? 'Containers' : 'Bed', '<button type="button" class="gd-ib" data-act="bed-menu" aria-label="Bed options">' + SVG.more + '</button>');
    var cands = S.plants.filter(function (p) { return !p.ind && !M.current(S, p).end; });
    out += '<div class="gd-row2 gd-bedsz">' + fld('Name', '<input type="text" class="gd-in" data-k="bed-n" maxlength="40" value="' + esc(b.n) + '">', 'grow') +
      fld('Wide', '<input type="number" class="gd-in gd-n2" data-k="bed-w" min="1" max="24" inputmode="numeric" value="' + b.w + '">') +
      fld('Long', '<input type="number" class="gd-in gd-n2" data-k="bed-h" min="1" max="24" inputmode="numeric" value="' + b.h + '">') +
      fld('Square (' + lenUnit() + ')', '<input type="number" class="gd-in gd-n3" data-k="bed-cs" min="2" max="200" inputmode="numeric" value="' + lenIn(b.cs) + '">') + '</div>';
    out += ml('Paint with', '<span class="gd-sp"></span>' + (P.brush ? '<button type="button" class="gd-link" data-act="brush" data-id="">Done painting</button>' : ''));
    out += '<div class="gd-brushes" role="group" aria-label="Brush">' + cands.map(function (p) {
      var on = P.brush === p.id;
      return '<button type="button" class="gd-brush' + (on ? ' on' : '') + '" data-act="brush" data-id="' + esc(p.id) + '" aria-pressed="' + on + '"><span>' + esc(M.icon(p)) + '</span>' + esc(M.plantLabel(p)) + '</button>';
    }).join('') + '<button type="button" class="gd-brush' + (P.brush === '_erase' ? ' on' : '') + '" data-act="brush" data-id="_erase" aria-pressed="' + (P.brush === '_erase') + '">' + SVG.erase + 'Eraser</button></div>';
    if (!cands.length) out += '<p class="gd-fine">Add garden plants (not indoor ones) to paint them here.</p>';
    else if (!P.brush) out += '<p class="gd-fine">Pick a plant, then tap or drag across squares. Pick it again (or press Escape) to stop.</p>';
    // grid
    var cellPx = Math.max(24, Math.min(44, Math.floor(340 / Math.max(b.w, 1))));
    out += '<div class="gd-bedwrap"><div class="gd-bed' + (P.brush ? ' painting' : '') + '" style="grid-template-columns:repeat(' + b.w + ',' + cellPx + 'px);grid-auto-rows:' + cellPx + 'px" data-bed="' + esc(b.id) + '" role="grid" aria-label="' + esc(b.n) + ' grid">';
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var pid = b.cells[x + ',' + y], p = pid ? M.findPlant(S, pid) : null;
      out += '<span class="gd-cell' + (p ? ' on ' + tint(CAT_TINT[p.cat]) : '') + (P.brush && pid === P.brush ? ' mine' : '') + '" data-x="' + x + '" data-y="' + y + '" role="gridcell"' +
        (p ? ' data-tip="' + esc(M.plantLabel(p)) + '" aria-label="' + esc(M.plantLabel(p)) + '"' : ' aria-label="empty"') + '>' + (p ? esc(M.icon(p)) : '') + '</span>';
    }
    out += '</div></div>';
    // spacing report
    var rep = M.bedReport(S, b);
    out += ml('Spacing', '<span class="gd-fine">square = ' + esc(M.fmtLen(b.cs, units())) + '</span>');
    if (!rep.length) out += '<p class="gd-fine">Nothing planted here yet.</p>';
    else out += '<div class="gd-rep">' + rep.map(function (r) {
      var nm = r.p ? M.plantLabel(r.p) : 'A deleted plant', s = r.sp;
      var rule = !r.p || !r.p.sp ? 'no spacing set' : s.perCell ? (s.perCell === 1 ? '1 per square' : s.perCell + ' per square') : 'each needs ' + s.side + ' × ' + s.side + ' squares';
      return '<div class="gd-reprow' + (r.crowded ? ' crowded' : '') + '"><span class="gd-iic">' + esc(r.p ? M.icon(r.p) : '·') + '</span><span class="gd-rbody"><b>' + esc(nm) + '</b><span class="gd-rmeta">' +
        plural(r.cells, 'square') + ' · ' + esc(rule) + (r.p && r.p.sp ? ' · ' + esc(M.fmtLen(r.p.sp, units())) + ' apart' : '') + '</span></span>' +
        '<span class="gd-fit">' + (r.p ? (r.crowded ? '<span class="gd-late">' + r.qty + ' planted · fits ' + r.fit + '</span>' : 'fits ' + r.fit + (r.qty ? ' · ' + r.qty + ' planted' : '')) : '') + '</span></div>';
    }).join('') + '</div>';
    return out;
  }
  function paintCell(cell) {
    var b = M.findBed(st(), P.bedId);
    if (!b || !cell || P.brush == null) return;
    var x = +cell.getAttribute('data-x'), y = +cell.getAttribute('data-y'), pid = P.brush === '_erase' ? '' : P.brush;
    if (P.painting && P.painting.mode === 'erase') pid = '';
    if (M.setCell(b, x, y, pid, nowS())) {
      P.painting && (P.painting.changed = true);
      var p = pid ? plantById(pid) : null;
      cell.className = 'gd-cell' + (p ? ' on ' + tint(CAT_TINT[p.cat]) + (pid === P.brush ? ' mine' : '') : '');
      cell.textContent = p ? M.icon(p) : '';
      if (p) { cell.setAttribute('data-tip', M.plantLabel(p)); cell.setAttribute('aria-label', M.plantLabel(p)); }
      else { cell.removeAttribute('data-tip'); cell.setAttribute('aria-label', 'empty'); }
    }
  }
  function onPointerDown(e) {
    if (!P || P.view !== 'bed' || !P.brush) return;
    var cell = e.target.closest && e.target.closest('.gd-cell');
    if (!cell) return;
    e.preventDefault();
    var b = M.findBed(st(), P.bedId), k = cell.getAttribute('data-x') + ',' + cell.getAttribute('data-y');
    // Starting on a square that already has this plant erases instead (toggle).
    P.painting = { mode: P.brush !== '_erase' && b && b.cells[k] === P.brush ? 'erase' : 'paint', changed: false, id: e.pointerId };
    try { cell.releasePointerCapture && cell.releasePointerCapture(e.pointerId); } catch (x) {}
    paintCell(cell);
    var d = doc();
    d.addEventListener('pointermove', onPaintMove, { passive: false });
    d.addEventListener('pointerup', endPaint);
    d.addEventListener('pointercancel', endPaint);
  }
  function onPaintMove(e) {
    if (!P || !P.painting) return;
    e.preventDefault();
    var el = doc().elementFromPoint(e.clientX, e.clientY), cell = el && el.closest && el.closest('.gd-cell');
    if (cell && P.main.contains(cell)) paintCell(cell);
  }
  function endPaint() {
    var d = P ? doc() : document;
    d.removeEventListener('pointermove', onPaintMove);
    d.removeEventListener('pointerup', endPaint);
    d.removeEventListener('pointercancel', endPaint);
    if (P && P.painting) {
      var ch = P.painting.changed;
      P.painting = null;
      if (ch) { save(); render(); }
    }
  }
  function bedMenu() {
    var b = M.findBed(st(), P.bedId);
    if (!b) return;
    openSheet('bedmenu', sheetHead(b.n) + '<div class="gd-menu">' +
      '<button type="button" class="gd-mi" data-act="bed-kind"><b>' + (b.kind === 'pot' ? 'Call it a bed' : 'Call it containers') + '</b><span>Just a label</span></button>' +
      '<button type="button" class="gd-mi" data-act="bed-clear"><b>Clear all squares</b><span>Keeps the bed, removes the planting plan</span></button>' +
      '<button type="button" class="gd-mi danger" data-act="bed-del"><b>Delete bed</b><span>Plants stay in your list</span></button></div>');
  }

  // Sowing calendar: one row per garden plant with its windows across the season.
  var CAL = [['si', 'Start indoors', 'gd-k1'], ['ds', 'Sow outdoors', 'gd-k2'], ['tp', 'Plant out', 'gd-k3'], ['hv', 'Harvest', 'gd-k4']];
  function viewCal() {
    var S = st(), cfg = S.cfg, fr = M.seasonFrost(cfg, P.today);
    if (!fr) {
      return '<div class="gd-empty sm"><div class="gd-empty-art" aria-hidden="true">📅❄️🌱</div><b>Add your frost dates</b>' +
        '<p>The calendar counts weeks from your average last spring frost and first fall frost: when to start seeds indoors, sow outside, plant out and expect a harvest.</p>' +
        '<button type="button" class="gd-btn primary" data-act="settings">Set frost dates</button></div>';
    }
    var plants = S.plants.filter(function (p) { return !p.ind && !M.current(S, p).end && (p.si || p.ds || p.tp || p.fs); });
    var y0 = cfg.hemi === 'S' ? fr.y + '-07-01' : fr.y + '-01-01', y1 = M.addDays(cfg.hemi === 'S' ? (fr.y + 1) + '-07-01' : (fr.y + 1) + '-01-01', -1);
    var span = M.diffDays(y1, y0) + 1, pct = function (k) { return Math.max(0, Math.min(100, M.diffDays(k, y0) / span * 100)); };
    var out = '<div class="gd-frost"><span><span class="gd-ml">Last spring frost</span><b>' + esc(M.fmtDM(fr.lf)) + '</b></span><span><span class="gd-ml">First fall frost</span><b>' + esc(M.fmtDM(fr.ff)) + '</b></span>' +
      '<span><span class="gd-ml">Season</span><b>' + plural(M.diffDays(fr.ff, fr.lf), 'day') + '</b></span><button type="button" class="gd-link" data-act="settings">Change</button></div>';
    // what to do now
    var now = [];
    plants.forEach(function (p) {
      var w = M.windows(p, fr);
      CAL.forEach(function (c) {
        if (c[0] === 'hv') return;
        [w[c[0]], c[0] === 'ds' ? w.fs : null].forEach(function (win) { if (win && win[0] <= M.addDays(P.today, 14) && win[1] >= P.today) now.push({ p: p, c: c, win: win }); });
      });
    });
    if (now.length) {
      out += ml('Now and next two weeks') + '<div class="gd-nowlist">' + now.map(function (x) {
        return '<button type="button" class="gd-nowi" data-act="plant" data-id="' + esc(x.p.id) + '"><i class="gd-key ' + x.c[2] + '"></i><b>' + esc(x.c[1]) + '</b> ' + esc(M.plantLabel(x.p)) +
          '<span>' + (x.win[0] > P.today ? 'from ' + esc(M.fmtDM(x.win[0])) : 'until ' + esc(M.fmtDM(x.win[1]))) + '</span></button>';
      }).join('') + '</div>';
    }
    if (!plants.length) {
      return out + '<div class="gd-none">No garden plants with sowing windows yet. Add vegetables, herbs or flowers from the library and they’ll appear here.</div>';
    }
    out += '<div class="gd-sh"><span class="gd-ml">' + esc(cfg.hemi === 'S' ? 'Jul ' + fr.y + ' – Jun ' + (fr.y + 1) : String(fr.y)) + '</span><span class="gd-sp"></span><div class="gd-seg sm">' +
      '<button type="button" class="' + (P.calMode === 'chart' ? 'on' : '') + '" data-act="cal-mode" data-v="chart">Chart</button><button type="button" class="' + (P.calMode === 'list' ? 'on' : '') + '" data-act="cal-mode" data-v="list">Dates</button></div></div>';
    if (P.calMode === 'list') return out + calList(plants, fr);
    out += '<div class="gd-legend">' + CAL.map(function (c) { return '<span><i class="gd-key ' + c[2] + '"></i>' + c[1] + '</span>'; }).join('') + '</div>';
    var months = '', m0 = +y0.slice(5, 7) - 1;
    for (var i = 0; i < 12; i++) months += '<span>' + M.MON[(m0 + i) % 12].charAt(0) + '</span>';
    var lines = '<i class="gd-calline frost" style="left:' + pct(fr.lf) + '%"></i><i class="gd-calline frost" style="left:' + pct(fr.ff) + '%"></i>' +
      (P.today >= y0 && P.today <= y1 ? '<i class="gd-calline today" style="left:' + pct(P.today) + '%"></i>' : '');
    out += '<div class="gd-cal"><div class="gd-calrow head"><span class="gd-caln"></span><span class="gd-calt months">' + months + '</span></div>';
    plants.forEach(function (p) {
      var w = M.windows(p, fr), bars = '', desc = [];
      var add = function (win, c, lab) {
        if (!win) return;
        var a = win[0] < y0 ? y0 : win[0], z = win[1] > y1 ? y1 : win[1];
        if (z < y0 || a > y1) return;
        var tip = lab + ': ' + M.fmtDM(win[0]) + ' – ' + M.fmtDM(win[1]);
        desc.push(tip);
        bars += '<i class="gd-cbar ' + c + '" style="left:' + pct(a) + '%;width:' + Math.max(1.2, pct(M.addDays(z, 1)) - pct(a)) + '%" data-tip="' + esc(M.plantLabel(p) + ' · ' + tip) + '"></i>';   // lane by series (class)
      };
      add(w.si, 'gd-k1', 'Start indoors'); add(w.ds, 'gd-k2', 'Sow outdoors'); add(w.fs, 'gd-k2', 'Sow for fall'); add(w.tp, 'gd-k3', 'Plant out');
      w.hv.forEach(function (h) { add(h, 'gd-k4', 'Harvest'); });
      out += '<button type="button" class="gd-calrow" data-act="plant" data-id="' + esc(p.id) + '" aria-label="' + esc(M.plantLabel(p) + '. ' + desc.join('. ')) + '"><span class="gd-caln">' + esc(M.icon(p)) + ' ' + esc(p.n) + '</span><span class="gd-calt">' + lines + bars + '</span></button>';
    });
    out += '</div><p class="gd-fine">Each kind of window has its own lane. Dashed lines: your frost dates' + (P.today >= y0 && P.today <= y1 ? '; solid: today' : '') + '. Windows are general guidance — check the soil and the forecast before planting out.</p>';
    return out;
  }
  // "4–18 Mar", "22 Apr–6 May" (kept on one line)
  function range(r) {
    var a = M.fmtDM(r[0]), b = M.fmtDM(r[1]);
    if (r[0].slice(0, 7) === r[1].slice(0, 7)) a = String(+r[0].slice(8));
    return '<span class="gd-nw">' + esc(a) + '–' + esc(b) + '</span>';
  }
  function calList(plants, fr) {
    // The chart's data as text: one entry per plant, its windows in order (wraps on phones).
    return '<div class="gd-dates">' + plants.map(function (p) {
      var w = M.windows(p, fr), parts = [];
      var put = function (win, k, lab) { if (win) parts.push({ a: win[0], html: '<span class="gd-dw"><i class="gd-key ' + k + '"></i><span class="gd-ml">' + lab + '</span> ' + range(win) + '</span>' }); };
      put(w.si, 'gd-k1', 'Indoors'); put(w.ds, 'gd-k2', 'Sow'); put(w.tp, 'gd-k3', 'Plant out'); put(w.fs, 'gd-k2', 'Fall sow');
      w.hv.forEach(function (h) { put(h, 'gd-k4', 'Harvest'); });
      parts.sort(function (a, b) { return a.a < b.a ? -1 : a.a > b.a ? 1 : 0; });
      return '<button type="button" class="gd-drow" data-act="plant" data-id="' + esc(p.id) + '"><b>' + esc(M.icon(p)) + ' ' + esc(M.plantLabel(p)) + '</b><span class="gd-dws">' +
        parts.map(function (x) { return x.html; }).join('') + '</span></button>';
    }).join('') + '</div>';
  }

  // Harvests: totals, a weekly chart, by plant, and the log.
  function viewHarv() {
    var S = st(), years = M.harvestYears(S), yr = P.hyear || P.today.slice(0, 4);
    if (years.indexOf(yr) < 0 && years.length && !P.hyear) yr = years[years.length - 1];
    var out = '';
    if (!S.harv.length) {
      return '<div class="gd-empty sm"><div class="gd-empty-art" aria-hidden="true">🧺🍅🥒</div><b>Log what you pick</b>' +
        '<p>Weigh it or count it. You’ll see the season build week by week and which plants earned their space.</p>' +
        '<button type="button" class="gd-btn primary" data-act="harv-new">' + SVG.plus + 'Log a harvest</button></div>';
    }
    var s = M.harvestStats(S, yr), u = units();
    var yi = years.indexOf(yr);
    out += '<div class="gd-sh"><button type="button" class="gd-ib sm" data-act="year" data-y="' + (years[yi - 1] || '') + '"' + (yi > 0 ? '' : ' disabled') + ' aria-label="Previous year">' + SVG.back + '</button>' +
      '<b class="gd-yr">' + esc(yr) + '</b><button type="button" class="gd-ib sm" data-act="year" data-y="' + (years[yi + 1] || '') + '"' + (yi >= 0 && yi < years.length - 1 ? '' : ' disabled') + ' aria-label="Next year">' + SVG.next + '</button>' +
      '<span class="gd-sp"></span><button type="button" class="gd-btn primary sm" data-act="harv-new">' + SVG.plus + 'Log harvest</button></div>';
    out += '<div class="gd-stats"><span><span class="gd-ml">Weighed</span><b>' + esc(s.g ? M.fmtWeight(s.g, u) : '–') + '</b></span><span><span class="gd-ml">Counted</span><b>' + (s.count ? s.count : '–') + '</b></span>' +
      '<span><span class="gd-ml">Harvests</span><b>' + s.n + '</b></span></div>';
    if (s.weeks.length) out += ml('By week') + weekChart(s.weeks, u);
    if (s.plants.length) {
      var max = 0;
      s.plants.forEach(function (x) { max = Math.max(max, x.g); });
      out += ml('By plant') + '<div class="gd-hbars">' + s.plants.map(function (x) {
        var val = [x.g ? M.fmtWeight(x.g, u) : '', x.pc ? plural(x.pc, 'piece') : '', x.bunch ? plural(x.bunch, 'bunch', 'bunches') : ''].filter(Boolean).join(' · ');
        return '<div class="gd-hbar"><span class="gd-hbn">' + esc(x.n) + '</span><span class="gd-hbt">' + (x.g ? '<i style="width:' + Math.max(2, x.g / max * 100) + '%" data-tip="' + esc(x.n + ': ' + val) + '"></i>' : '') + '</span><span class="gd-hbv">' + esc(val) + '</span></div>';
      }).join('') + '</div>';
    }
    out += ml('Log', '<span class="gd-cnt">' + s.n + '</span>');
    var ents = s.entries.slice(0, P.open.hl ? 500 : 30);
    out += '<div class="gd-tablewrap"><table class="gd-table"><thead><tr><th>Date</th><th>Plant</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + ents.map(function (h) {
      var p = h.p ? plantById(h.p) : null;
      return '<tr><td class="num">' + esc(M.fmtDM(h.d)) + '</td><td>' + esc(p ? M.plantLabel(p) : h.pn) + (h.n ? '<div class="gd-faint">' + esc(h.n) + '</div>' : '') + '</td><td class="num">' + esc(fmtQty(h)) + '</td>' +
        '<td><button type="button" class="gd-x" data-act="harv-del" data-id="' + esc(h.id) + '" aria-label="Delete this harvest">' + SVG.x + '</button></td></tr>';
    }).join('') + '</tbody></table></div>';
    if (s.entries.length > ents.length) out += '<button type="button" class="gd-more" data-act="hl-all">Show all ' + s.entries.length + '</button>';
    return out;
  }
  function fmtQty(h) {
    var un = M.UNITS[h.un];
    if (un.count) return h.q + ' ' + (h.q === 1 ? (h.un === 'pc' ? 'piece' : 'bunch') : un.n);
    return h.q + ' ' + un.n;
  }
  // Single-series weekly bar chart (SVG): thin bars anchored to the baseline, rounded data ends,
  // three recessive gridlines, month labels, a tooltip per bar.
  function weekChart(weeks, u) {
    var W = 320, H = 120, padL = 34, padB = 18, padT = 6, n = weeks.length, max = 0;
    weeks.forEach(function (w) { max = Math.max(max, w.g); });
    var unitG = u === 'metric' ? (max >= 2000 ? 1000 : 1) : (max >= 453.592 ? 453.592 : 28.3495), unitN = u === 'metric' ? (unitG === 1000 ? 'kg' : 'g') : (unitG > 100 ? 'lb' : 'oz');
    var top = niceMax(max / unitG), plotW = W - padL - 4, plotH = H - padB - padT, bw = plotW / Math.max(n, 1), gap = Math.min(2, bw * 0.25);
    var svg = '<svg class="gd-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Harvest by week">';
    for (var i = 0; i <= 2; i++) {
      var v = top * i / 2, y = padT + plotH - plotH * i / 2;
      svg += '<line x1="' + padL + '" x2="' + (W - 4) + '" y1="' + y + '" y2="' + y + '" class="gd-gl' + (i === 0 ? ' base' : '') + '"/>' +
        '<text x="' + (padL - 5) + '" y="' + (y + 3) + '" text-anchor="end" class="gd-axis">' + fmtNum(v) + (i === 2 ? ' ' + unitN : '') + '</text>';
    }
    var lastM = '';
    weeks.forEach(function (w, k) {
      var x = padL + k * bw + gap / 2, h = top ? (w.g / unitG) / top * plotH : 0, y = padT + plotH - h, bwi = Math.max(1, bw - gap);
      var tip = 'Week of ' + M.fmtDM(w.wk) + ': ' + (w.g ? M.fmtWeight(w.g, u) : 'nothing weighed');
      if (h > 0) {
        var r = Math.min(4, bwi / 2, h);
        svg += '<path class="gd-col" d="M' + x + ' ' + (padT + plotH) + 'V' + (y + r) + 'q0 -' + r + ' ' + r + ' -' + r + 'h' + (bwi - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (padT + plotH) + 'z"/>';
      }
      svg += '<rect class="gd-hit" x="' + (padL + k * bw) + '" y="' + padT + '" width="' + bw + '" height="' + plotH + '" data-tip="' + esc(tip) + '"><title>' + esc(tip) + '</title></rect>';
      var mo = w.wk.slice(5, 7);
      if (mo !== lastM) { lastM = mo; svg += '<text x="' + (padL + k * bw) + '" y="' + (H - 5) + '" class="gd-axis">' + M.MON[+mo - 1] + '</text>'; }
    });
    return svg + '</svg>';
  }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  function fmtNum(v) { return v >= 10 || v === 0 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }
  function harvSheet(pid) {
    var S = st(), loc = G.local(), un = loc.hu && M.UNITS[loc.hu] ? loc.hu : (units() === 'metric' ? 'g' : 'oz');
    var cands = S.plants.filter(function (p) { return !p.ind || /^(veg|herb|fruit)$/.test(p.cat); });
    var html = sheetHead('Log a harvest') +
      fld('Plant', '<select class="gd-sel" data-k="hv-p">' + opt('', 'Something else…', pid || '') + cands.map(function (p) { return opt(p.id, M.icon(p) + ' ' + M.plantLabel(p), pid || ''); }).join('') + '</select>') +
      '<label class="gd-fl gd-hvn"' + (pid ? ' hidden' : '') + '><span class="gd-ml">What</span><input type="text" class="gd-in" data-k="hv-n" maxlength="80" placeholder="Zucchini"></label>' +
      '<div class="gd-row2">' + fld('Amount', '<input type="number" class="gd-in gd-n4" data-k="hv-q" min="0" step="any" inputmode="decimal" placeholder="0" autofocus>') +
      fld('Unit', '<select class="gd-sel" data-k="hv-u">' + M.UNIT_KEYS.map(function (k) { return opt(k, M.UNITS[k].n, un); }).join('') + '</select>') +
      fld('Date', '<input type="date" class="gd-in" data-k="hv-d" max="' + P.today + '" value="' + P.today + '">', 'grow') + '</div>' +
      fld('Note', '<input type="text" class="gd-in" data-k="hv-note" maxlength="200" placeholder="First ripe one!">') +
      '<div class="gd-acts end"><button type="button" class="gd-btn primary" data-act="hv-save">' + SVG.check + 'Save</button></div>';
    openSheet('harv', html);
  }
  function saveHarvest() {
    var q = function (k) { var el = P.sheet.querySelector('[data-k="' + k + '"]'); return el ? el.value : ''; };
    var pid = q('hv-p'), p = pid ? plantById(pid) : null, name = p ? M.plantLabel(p) : q('hv-n').trim();
    var amt = parseFloat(String(q('hv-q')).replace(',', '.')), un = q('hv-u'), d = q('hv-d');
    if (!name) { toast('What did you pick?', 'error', 1500); return; }
    if (!(amt > 0)) { toast('Enter an amount', 'error', 1500); return; }
    if (!M.isKey(d) || d > P.today) d = P.today;
    var h = M.addHarvest(st(), { p: p ? p.id : '', pn: name, d: d, q: amt, un: un, n: q('hv-note') }, uid('h'), nowS());
    if (!h) { toast('Couldn’t save that', 'error', 1500); return; }
    var loc = G.local(); loc.hu = un; G.saveLocal();
    save(); buzz();
    closeSheet();
    P.hyear = d.slice(0, 4);
    showUndo('Logged ' + fmtQty(h) + ' of ' + name, function () { M.removeHarvest(st(), h.id, nowS()); save(); });
    render();
  }

  // ---- Library --------------------------------------------------------------------------------------
  function viewLib() {
    if (!G.lib) {
      G.loadLib().then(function () { if (P && P.view === 'lib') render(); }, function () { if (P && P.view === 'lib') { P.libErr = true; render(); } });
      return P.libErr ? '<div class="gd-none">The plant library couldn’t load. Check the connection and try again.</div>' : '<div class="gd-none">Loading the library…</div>';
    }
    var res = libSearch(P.lq, P.lcat, P.lpet);
    var out = '<p class="gd-banner">General guidance written to be conservative — light, water and timing vary by home and climate. Pet notes are cautious; ask a vet if a pet chews something.</p>';
    out += '<div class="gd-bar"><label class="gd-search">' + SVG.search + '<input type="search" class="gd-q" data-k="lq" value="' + esc(P.lq) + '" placeholder="Search ' + G.lib.list.length + ' plants" aria-label="Search the library" autocomplete="off" enterkeyhint="search"></label></div>';
    out += '<div class="gd-chips" role="group" aria-label="Filter">' + '<button type="button" class="gd-fchip' + (!P.lcat ? ' on' : '') + '" data-act="lcat" data-c="">All</button>' +
      M.CATS.map(function (c) { return '<button type="button" class="gd-fchip' + (P.lcat === c.k ? ' on' : '') + '" data-act="lcat" data-c="' + c.k + '" aria-pressed="' + (P.lcat === c.k) + '">' + c.ic + ' ' + esc(c.n) + '</button>'; }).join('') +
      '<button type="button" class="gd-fchip' + (P.lpet ? ' on' : '') + '" data-act="lpet" aria-pressed="' + P.lpet + '">' + SVG.pet + 'Pet-safe</button></div>';
    if (!res.length) return out + '<div class="gd-none">No plants match. <button type="button" class="gd-link" data-act="custom" data-n="' + esc(P.lq.trim()) + '">Add your own</button></div>';
    return out + '<div class="gd-llist">' + res.map(function (e) { return libRow(e, 'lib'); }).join('') + '</div>';
  }
  function libSheet(id) {
    var e = libEntry(id);
    if (!e) return;
    var u = units(), rows = [['Light', M.LIGHT[e.light]], ['Water', M.WATER[e.water]], ['Humidity', M.HUMID[e.hum]], ['Temperature', M.fmtTemp(e.t[0], u) + ' – ' + M.fmtTemp(e.t[1], u)],
      ['Soil', G.lib.SOIL[e.soil]], ['Life cycle', (M.TYPE[e.ty] || {}).n], ['Start', M.HOWS[e.how]]];
    if (e.cat !== 'house') rows.push(['Frost', M.FROST[e.fr]]);
    if (e.sp) rows.push(['Spacing', M.fmtLen(e.sp, u) + ' apart']);
    if (e.germ) rows.push(['Germination', '~' + e.germ + ' days']);
    if (e.dtm) rows.push(['Maturity', '~' + e.dtm + ' days from ' + (e.df === 'tp' ? 'transplanting' : 'sowing')]);
    var care = M.TASK_KEYS.filter(function (t) { return e.care[t]; }).map(function (t) { return M.TASK[t].ic + ' ' + M.TASK[t].n.toLowerCase() + ' every ' + e.care[t] + ' d'; }).join(', ');
    rows.push(['Care', care]);
    var weeks = function (r, before, ref) { return r ? (r[0] === r[1] ? '' : '') + Math.abs(r[0]) + '–' + Math.abs(r[1]) + ' wk ' + (before ? 'before' : 'after') + ' ' + ref : ''; };
    if (e.si) rows.push(['Start indoors', weeks(e.si, true, 'last frost')]);
    if (e.ds) rows.push(['Sow outdoors', e.ds[0] < 0 && e.ds[1] <= 0 ? weeks(e.ds, true, 'last frost') : e.ds[0] >= 0 ? weeks(e.ds, false, 'last frost') : Math.abs(e.ds[0]) + ' wk before to ' + e.ds[1] + ' wk after last frost']);
    if (e.tp) rows.push(['Plant out', e.tp[0] < 0 && e.tp[1] <= 0 ? weeks(e.tp, true, 'last frost') : e.tp[0] >= 0 ? weeks(e.tp, false, 'last frost') : Math.abs(e.tp[0]) + ' wk before to ' + e.tp[1] + ' wk after last frost']);
    if (e.fs) rows.push(['Fall planting', e.fs[1] >= 0 ? weeks(e.fs, true, 'first frost') : e.fs[0] + ' wk before to ' + Math.abs(e.fs[1]) + ' wk after first frost']);
    var html = sheetHead(e.ic + ' ' + e.n, e.sci) +
      (e.pet ? '<p class="gd-warnline">' + SVG.pet + 'Harmful to cats or dogs if eaten — place it out of reach.</p>' : '<p class="gd-okline">' + SVG.pet + 'Generally considered pet-safe.</p>') +
      factRows(rows) + '<p class="gd-tipline">' + esc(e.tip) + '</p>' +
      '<div class="gd-acts end"><button type="button" class="gd-btn primary" data-act="lib-pick" data-lib="' + esc(e.id) + '">' + SVG.plus + 'Add to my plants</button></div>';
    openSheet('lib', html);
  }
  function pickLib(id) {
    var e = libEntry(id);
    if (!e) return;
    var f = M.libFields(e, G.lib.SOIL[e.soil]);
    f.pet = e.pet;
    startAdd(f);
  }

  // ---- Settings -------------------------------------------------------------------------------------
  function savedGeo() {
    try {
      var g = JSON.parse(Cade.store.get('cade-geo-location') || 'null');
      if (g && isFinite(+g.lat) && isFinite(+g.lon)) return { name: String(g.name || '').slice(0, 80) || 'your saved location', lat: +g.lat, lon: +g.lon };
    } catch (e) {}
    return null;
  }
  function viewSettings() {
    var S = st(), cfg = S.cfg, loc = G.local(), out = head('Settings', 'Synced across your devices');
    // frost
    out += '<section class="gd-cardx">' + ml('Frost dates') +
      '<p class="gd-fine">Your average last frost in spring and first frost in fall drive the sowing calendar, planting windows and when outdoor perennials go dormant.</p>' +
      '<div class="gd-row2">' + fld('Last spring frost', '<input type="date" class="gd-in" data-k="cfg-lf" value="' + esc(mdToday(cfg.lf)) + '">', 'grow') +
      fld('First fall frost', '<input type="date" class="gd-in" data-k="cfg-ff" value="' + esc(mdToday(cfg.ff)) + '">', 'grow') + '</div>' +
      fld('Hemisphere', '<div class="gd-seg" role="group">' + [['N', 'Northern'], ['S', 'Southern']].map(function (o) {
        return '<button type="button" class="' + (cfg.hemi === o[0] ? 'on' : '') + '" data-act="cfg-hemi" data-v="' + o[0] + '" aria-pressed="' + (cfg.hemi === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>');
    out += '<div class="gd-sub">' + ml('Suggest from a place') + (cfg.place ? '<p class="gd-fine">Last looked up: ' + esc(cfg.place) + '</p>' : '');
    var g = savedGeo();
    if (g) out += '<button type="button" class="gd-btn" data-act="geo-saved">Use ' + esc(g.name) + '</button>';
    out += '<div class="gd-addnote"><input type="search" class="gd-in" data-k="geo-q" placeholder="Search a town or city" aria-label="Search a place" autocomplete="off" enterkeyhint="search">' +
      '<button type="button" class="gd-btn" data-act="geo-go">Search</button></div><div class="gd-geores" aria-live="polite">' + (P.geo ? geoHtml() : '') + '</div>' +
      '<p class="gd-fine">Looks up 10 years of daily lows (Open-Meteo, CC BY 4.0) and takes the median frost dates. Only the place you pick is sent. Offline, it falls back to a rough estimate from latitude.</p></div></section>';
    // units & seasons
    out += '<section class="gd-cardx">' + ml('Units') + '<div class="gd-seg" role="group">' + [['us', 'US (in, lb, °F)'], ['metric', 'Metric (cm, kg, °C)']].map(function (o) {
      return '<button type="button" class="' + (cfg.units === o[0] ? 'on' : '') + '" data-act="cfg-units" data-v="' + o[0] + '" aria-pressed="' + (cfg.units === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div></section>';
    out += '<section class="gd-cardx">' + ml('Seasons') + '<p class="gd-fine">Multiplies each plant’s watering and feeding interval by season (plants with “adjust for the season” on). 1.5 = half again as long between waterings; feeding 0 = paused.</p>' +
      '<div class="gd-tablewrap"><table class="gd-table gd-smt"><thead><tr><th></th>' + M.SEASONS.map(function (s) { return '<th>' + s[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      [['w', 'Water ×'], ['f', 'Feed ×']].map(function (r) {
        return '<tr><th>' + r[1] + '</th>' + M.SEASONS.map(function (s) {
          return '<td><input type="number" class="gd-in gd-n2" data-k="cfg-sm" data-t="' + r[0] + '" data-s="' + s[0] + '" min="0" max="5" step="0.1" inputmode="decimal" value="' + cfg.sm[r[0]][s[0]] + '" aria-label="' + r[1] + ' ' + s[1] + '"></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><button type="button" class="gd-link" data-act="sm-reset">Reset to defaults</button></section>';
    // life cycles
    out += '<section class="gd-cardx">' + ml('Life cycles', '<span class="gd-sp"></span><button type="button" class="gd-link" data-act="type-new">' + SVG.plus + 'New</button>') + '<div class="gd-menu">' +
      M.typeList(S).map(function (t) {
        return '<button type="button" class="gd-mi" data-act="type-edit" data-ty="' + esc(t.id) + '"><b>' + esc(t.n) + (t.edited ? ' <span class="gd-faint">· edited</span>' : t.custom ? ' <span class="gd-faint">· yours</span>' : '') + '</b><span>' +
          esc(t.st.map(function (s) { return s.n; }).join(' → ')) + (t.lp ? ' ↺' : '') + '</span></button>';
      }).join('') + '</div><p class="gd-fine">Edit the stages every plant of a kind goes through. A single plant can also get its own list from its page.</p></section>';
    // statuses
    out += '<section class="gd-cardx">' + ml('Statuses') + '<div class="gd-stgrid">' + M.statusList(S).map(function (s) {
      return '<span class="gd-chip ' + tint(s.c) + '"><span class="gd-dot"></span>' + esc(s.n) + (s.builtin ? '' : '<button type="button" class="gd-x" data-act="stat-del" data-s="' + esc(s.id) + '" aria-label="Delete ' + esc(s.n) + '">' + SVG.x + '</button>') + '</span>';
    }).join('') + '</div><div class="gd-addnote"><input type="text" class="gd-in" data-k="stat-n" maxlength="24" placeholder="New status — Blooming, Leggy…" aria-label="New status name">' +
      '<select class="gd-sel" data-k="stat-c" aria-label="Color">' + M.PALETTE.map(function (c) { return opt(c, c.charAt(0).toUpperCase() + c.slice(1), 'pink'); }).join('') + '</select>' +
      '<button type="button" class="gd-btn" data-act="stat-add">Add</button></div></section>';
    // reminders
    var perm = window.Notification ? Notification.permission : 'unsupported';
    out += '<section class="gd-cardx">' + ml('Reminder · this device') +
      '<label class="gd-tog"><input type="checkbox" data-k="rem"' + (loc.rem ? ' checked' : '') + '><span>Once a day, when something is due and the app is open</span></label>' +
      '<div class="gd-row2">' + fld('From', '<select class="gd-sel" data-k="rem-h">' + [6, 7, 8, 9, 10, 12, 14, 17, 19].map(function (h) { return opt(h, (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM'), loc.hour); }).join('') + '</select>') +
      (perm === 'default' ? '<button type="button" class="gd-btn" data-act="notif">Allow notifications</button>' : '<span class="gd-fine">' + (perm === 'granted' ? 'Shows as a notification.' : 'Shows as a message in the app.') + '</span>') + '</div></section>';
    // data
    var nph = 0, idx = phIdx();
    for (var k in idx) if (Object.prototype.hasOwnProperty.call(idx, k)) nph += idx[k].length;
    out += '<section class="gd-cardx">' + ml('Your data') + '<p class="gd-fine">' + plural(S.plants.length, 'plant') + ', ' + plural(S.beds.length, 'bed') + ', ' + plural(S.harv.length, 'harvest') +
      ' — synced with your account. ' + plural(nph, 'photo') + ' on this device only (covers sync as small thumbnails).</p></section>';
    return out;
  }
  function geoHtml() {
    var g = P.geo;
    if (g.busy) return '<p class="gd-fine">' + esc(g.busy) + '</p>';
    if (g.err) return '<p class="gd-fine gd-late">' + esc(g.err) + '</p>';
    if (g.note) return '<p class="gd-fine">' + esc(g.note) + '</p>';
    if (!g.res) return '';
    if (!g.res.length) return '<p class="gd-fine">No places found.</p>';
    return '<div class="gd-menu">' + g.res.map(function (r, i) {
      return '<button type="button" class="gd-mi" data-act="geo-pick" data-i="' + i + '"><b>' + esc(r.name) + '</b><span>' + esc([r.admin, r.country].filter(Boolean).join(', ')) + ' · ' + r.lat.toFixed(1) + '°, ' + r.lon.toFixed(1) + '°</span></button>';
    }).join('') + '</div>';
  }
  function setGeo(o) {
    if (!P) return;
    P.geo = o;
    var box = P.main.querySelector('.gd-geores');
    if (box) box.innerHTML = geoHtml();
  }
  function sweep(base) {
    try {
      if (!window.caches || !caches.keys) return;
      var run = function () {
        caches.keys().then(function (names) {
          names.forEach(function (n) { caches.open(n).then(function (c) { c.delete(base, { ignoreSearch: true, ignoreVary: true }).catch(function () {}); }).catch(function () {}); });
        }).catch(function () {});
      };
      run(); setTimeout(run, 3000);
    } catch (e) {}
  }
  function getJSON(url) {
    if (P.geoCtl) try { P.geoCtl.abort(); } catch (e) {}
    var ctl = window.AbortController ? new AbortController() : null, late = false;
    P.geoCtl = ctl;
    // A slow answer is a failure (shown), unlike an abort because a newer request or closing replaced it (silent).
    var t = setTimeout(function () { late = true; if (ctl) ctl.abort(); }, 20000);
    return fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) { clearTimeout(t); return d; }, function (e) {
      clearTimeout(t);
      throw late ? new Error('timeout') : e;
    });
  }
  function geoSearch(q) {
    q = String(q || '').trim();
    if (q.length < 2) { setGeo({ err: 'Type at least two letters.' }); return; }
    if (navigator.onLine === false) { setGeo({ err: 'You’re offline — enter frost dates above, or try again later.' }); return; }
    setGeo({ busy: 'Searching…' });
    var lang = ((navigator.language || 'en').split('-')[0] || 'en').toLowerCase();
    getJSON(GEOCODE + '?name=' + encodeURIComponent(q) + '&count=6&language=' + encodeURIComponent(lang) + '&format=json').then(function (d) {
      sweep(GEOCODE);
      var res = (d && d.results || []).map(function (r) {
        return { name: String(r.name || ''), admin: String(r.admin1 || ''), country: String(r.country || ''), lat: +r.latitude, lon: +r.longitude };
      }).filter(function (r) { return r.name && isFinite(r.lat) && isFinite(r.lon); });
      setGeo({ res: res });
    }, function (e) {
      if (e && e.name === 'AbortError') return;
      setGeo({ err: 'Couldn’t search right now — enter the dates above, or try again later.' });
    });
  }
  // Median frost dates for a place from 10 years of daily minimum temperatures (latitude estimate offline).
  function lookupFrost(place) {
    var lat = Math.round(place.lat * 100) / 100, lon = Math.round(place.lon * 100) / 100, y = +P.today.slice(0, 4);
    var label = place.name + (place.admin || place.country ? ', ' + (place.admin || place.country) : '');
    var fallback = function (why) {
      var f = M.frostFromLat(lat);
      if (!f) { setGeo({ err: why }); return; }
      applyFrost(f, label + ' (estimate from latitude)', lat, why);
    };
    if (navigator.onLine === false) { fallback('Offline — used a rough estimate from latitude.'); return; }
    setGeo({ busy: 'Looking up 10 years of weather for ' + place.name + '…' });
    var url = ARCHIVE + '?latitude=' + lat + '&longitude=' + lon + '&start_date=' + (y - 10) + '-01-01&end_date=' + (y - 1) + '-12-31&daily=temperature_2m_min&timezone=auto';
    getJSON(url).then(function (d) {
      sweep(ARCHIVE);
      var dd = d && d.daily, f = dd ? M.frostFromDaily(dd.time || [], dd.temperature_2m_min || [], lat < 0 ? 'S' : 'N') : null;
      if (!f) { fallback('The weather archive had no data there — used an estimate from latitude.'); return; }
      applyFrost(f, label, lat, '');
    }, function (e) {
      if (e && e.name === 'AbortError') return;
      fallback('Couldn’t reach the weather archive — used a rough estimate from latitude.');
    });
  }
  function applyFrost(f, label, lat, note) {
    var S = st();
    if (f.free) {
      M.setCfg(S, { hemi: f.hemi, place: label, lat: lat }, nowS());
      save();
      setGeo({ err: 'Frost-free in most years there — no frost dates needed. Sow by season; the calendar stays off.' });
      return;
    }
    var prev = { lf: S.cfg.lf, ff: S.cfg.ff, hemi: S.cfg.hemi, place: S.cfg.place, lat: S.cfg.lat };
    M.setCfg(S, { lf: f.lf, ff: f.ff, hemi: f.hemi, place: label, lat: lat }, nowS());
    save();
    // One message, in the panel: the dates (with undo) below, and why they are an estimate under the search.
    P.geo = note ? { note: note } : null;
    render(true);
    showUndo('Frost dates: ' + M.fmtMD(f.lf) + ' and ' + M.fmtMD(f.ff), function () { M.setCfg(st(), prev, nowS()); P.geo = null; save(); });
  }

  // ---- stage editor ---------------------------------------------------------------------------------
  function editStagesForPlant() {
    var p = plantById(P.pid);
    if (!p) return;
    var R = M.resolveStages(st(), p);
    P.se = { kind: 'plant', id: p.id, name: p.n, list: R.list.map(function (s) { var c = JSON.parse(JSON.stringify(s)); return c; }), loop: R.loop, custom: R.custom };
    go('stages');
  }
  function editType(id) {
    var t = M.typeOf(st(), id);
    if (!t) return;
    P.se = { kind: 'type', id: id, name: t.n, list: t.st.map(function (s) { return JSON.parse(JSON.stringify(s)); }), loop: t.lp, custom: !!(t.edited || t.custom), builtin: !!M.TYPE[id] };
    go('stages');
  }
  function newType() {
    P.se = { kind: 'type', id: uid('ty').slice(0, 20), name: 'My life cycle', list: [{ id: 'start', n: 'Started', d: 14, wm: 1, fm: 0, k: '', io: 0, dk: '' }, { id: 'grow', n: 'Growing', d: 60, wm: 1, fm: 1, k: '', io: 0, dk: '' }, { id: 'done', n: 'Done', d: 0, wm: 0, fm: 0, k: 'end', io: 0, dk: '' }], loop: '', custom: true, builtin: false, isNew: true };
    go('stages');
  }
  var KINDS = [['', 'Growing'], ['rest', 'Resting'], ['plan', 'Not started'], ['end', 'Final']];
  function viewStages() {
    var E = P.se, out = head(E.kind === 'plant' ? 'Stages · ' + E.name : 'Life cycle', E.kind === 'plant' ? (E.custom ? 'This plant’s own list' : 'Copied from its life cycle — saving gives it its own') : (E.builtin ? 'Built-in, used by plants of this kind' : 'Your own'));
    if (E.kind === 'type') out += fld('Name', '<input type="text" class="gd-in" data-k="se-name" maxlength="40" value="' + esc(E.name) + '">');
    out += '<div class="gd-sehd"><span>Stage</span><span>Days</span><span>Kind</span><span>Water ×</span><span>Feed</span><span></span></div><ol class="gd-se">';
    E.list.forEach(function (s, i) {
      out += '<li class="gd-serow"><input type="text" class="gd-in" data-se="n" data-i="' + i + '" maxlength="32" value="' + esc(s.n) + '" aria-label="Stage name">' +
        '<input type="number" class="gd-in gd-n2" data-se="d" data-i="' + i + '" min="0" max="3650" inputmode="numeric" value="' + s.d + '" aria-label="Typical days" title="Typical length in days (0 = open-ended)">' +
        '<select class="gd-sel" data-se="k" data-i="' + i + '" aria-label="Kind">' + KINDS.map(function (k) { return opt(k[0], k[1], s.k); }).join('') + '</select>' +
        '<input type="number" class="gd-in gd-n2" data-se="wm" data-i="' + i + '" min="0" max="10" step="0.1" inputmode="decimal" value="' + s.wm + '" aria-label="Watering interval multiplier">' +
        '<label class="gd-feed"><input type="checkbox" data-se="fm" data-i="' + i + '"' + (s.fm > 0 ? ' checked' : '') + ' aria-label="Feed in this stage"></label>' +
        '<span class="gd-seb"><button type="button" class="gd-ib sm" data-act="se-up" data-i="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Move up">' + SVG.up + '</button>' +
        '<button type="button" class="gd-ib sm" data-act="se-down" data-i="' + i + '"' + (i < E.list.length - 1 ? '' : ' disabled') + ' aria-label="Move down">' + SVG.down + '</button>' +
        '<button type="button" class="gd-ib sm" data-act="se-del" data-i="' + i + '"' + (E.list.length > 1 ? '' : ' disabled') + ' aria-label="Remove stage">' + SVG.x + '</button></span></li>';
    });
    out += '</ol><button type="button" class="gd-btn" data-act="se-add">' + SVG.plus + 'Add stage</button>';
    out += fld('After the last stage', '<select class="gd-sel" data-k="se-loop">' + opt('', 'Stop there', E.loop) + E.list.filter(function (s) { return s.k !== 'end'; }).map(function (s) { return opt(s.id, 'Start again at ' + s.n, E.loop); }).join('') + '</select>');
    out += '<p class="gd-fine">Water × stretches (above 1) or shortens the watering interval during a stage. A resting stage with 0 days lasts until spring. Days scale with each plant’s days to maturity.</p>';
    out += '<div class="gd-acts end">' + (E.custom && !E.isNew ? '<button type="button" class="gd-btn" data-act="se-reset">' + (E.kind === 'type' && !E.builtin ? 'Delete' : 'Reset to default') + '</button>' : '') +
      '<span class="gd-sp"></span><button type="button" class="gd-btn" data-act="back">Cancel</button><button type="button" class="gd-btn primary" data-act="se-save">Save</button></div>';
    return out;
  }
  function seRead() {
    var E = P.se, els = P.main.querySelectorAll('[data-se]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], s = E.list[+el.getAttribute('data-i')], k = el.getAttribute('data-se');
      if (!s) continue;
      if (k === 'n') s.n = el.value.slice(0, 32);
      else if (k === 'd') s.d = Math.max(0, Math.min(3650, parseInt(el.value, 10) || 0));
      else if (k === 'k') s.k = el.value;
      else if (k === 'wm') { var v = parseFloat(el.value); s.wm = isFinite(v) ? Math.max(0, Math.min(10, v)) : 1; }
      else if (k === 'fm') s.fm = el.checked ? (s.fm > 0 ? s.fm : 1) : 0;
    }
    var nm = P.main.querySelector('[data-k="se-name"]');
    if (nm) E.name = nm.value;
    var lp = P.main.querySelector('[data-k="se-loop"]');
    if (lp) E.loop = lp.value;
  }
  function seSlug(n) {
    var b = M.fold(n).replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'stage', id = b, i = 2;
    while (P.se.list.some(function (s) { return s.id === id; })) id = b + (i++);
    return id;
  }
  function seSave() {
    seRead();
    var E = P.se, S = st(), list = E.list.map(function (s) { return { id: s.id, n: String(s.n).trim() || 'Stage', d: s.d, wm: s.wm, fm: s.fm, k: s.k, io: s.io || 0, dk: s.dk || '' }; });
    if (E.kind === 'plant') {
      var p = plantById(E.id);
      if (p) { M.setPlantStages(p, list, E.loop, nowS()); save(); toast('Stages saved for ' + p.n, 'success', 1400); }
    } else {
      if (!M.setType(S, E.id, { n: String(E.name).trim() || 'Life cycle', st: list, lp: E.loop }, nowS())) { toast('Couldn’t save', 'error'); return; }
      save(); toast('Life cycle saved', 'success', 1400);
    }
    P.se = null;
    back();
  }
  function seReset() {
    var E = P.se;
    if (E.kind === 'plant') { var p = plantById(E.id); if (p) { M.resetPlantStages(p, nowS()); save(); } }
    else {
      var used = st().plants.filter(function (q) { return q.ty === E.id; }).length;
      if (!E.builtin && used && !P.seConfirm) { P.seConfirm = true; toast(plural(used, 'plant') + ' use this — press again to delete (they’ll use their default)', 'info', 3000); return; }
      M.resetType(st(), E.id, nowS()); save();
    }
    P.seConfirm = false;
    P.se = null;
    back();
  }

  // ---- insert into the note ------------------------------------------------------------------------
  function insertText(text, what) {
    var ed = Cade.editor;
    if (!ed) { toast('Open a note first', 'info'); return; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    if (!text) { toast('Nothing to insert', 'info'); return; }
    var d = ed.state.doc, line = d.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? d.line(line.number - 1).text : null, next = line.number < d.lines ? d.line(line.number + 1).text : null;
    var plan = M.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.garden' });
    toast(what + ' inserted — Ctrl+Z to undo', 'success', 1800);
  }

  // ---- tooltips (charts, stage segments, bed squares) --------------------------------------------------
  function showTip(target) {
    var txt = target.getAttribute('data-tip');
    if (!txt || !P) return;
    var r = target.getBoundingClientRect(), pr = P.root.getBoundingClientRect();
    P.tip.textContent = txt;
    P.tip.hidden = false;
    var tw = P.tip.offsetWidth, th = P.tip.offsetHeight;
    var x = Math.max(4, Math.min(pr.width - tw - 4, r.left - pr.left + r.width / 2 - tw / 2));
    var y = r.top - pr.top - th - 6;
    if (y < 4) y = r.bottom - pr.top + 6;
    P.tip.style.left = x + 'px';
    P.tip.style.top = y + 'px';
    clearTimeout(P.tipT);
    P.tipT = setTimeout(hideTip, 4000);
  }
  function hideTip() { if (P) { P.tip.hidden = true; clearTimeout(P.tipT); } }
  function onTipOver(e) {
    var t = e.target && e.target.closest && e.target.closest('[data-tip]');
    if (t && (e.type === 'focusin' || e.pointerType === 'mouse')) showTip(t);
  }
  function onTipOut(e) {
    var t = e.target && e.target.closest && e.target.closest('[data-tip]');
    if (t) hideTip();
  }

  // ---- events ---------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    var tipT = e.target.closest && e.target.closest('[data-tip]');
    if (tipT && !(P.view === 'bed' && P.brush)) showTip(tipT);
    var b = e.target.closest && e.target.closest('[data-act], [data-tab]');
    if (!b || b.disabled) return;
    var tab = b.getAttribute('data-tab');
    if (tab) { P.shown = PAGE; go(tab); return; }
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id'), t = b.getAttribute('data-t'), S = st(), p;
    switch (a) {
      case 'back': if (P.view === 'form') P.form = null; if (P.view === 'stages') P.se = null; back(); break;
      case 'tab-lib': go('lib'); break;
      case 'add': addSheet(); break;
      case 'settings': closeSheet(); if (P.view !== 'settings') go('settings'); break;
      case 'sheet-x': closeSheet(); break;
      case 'undo': runUndo(); break;
      case 'undo-row': undoRow(+b.getAttribute('data-i')); break;
      case 'plant': if (!tipT || !e.target.closest('.gd-calt')) { if (plantById(id)) { P.open = {}; go('plant', { pid: id }); } } break;
      case 'done': doneToday(id, t); break;
      case 'adv': advanceFromToday(id); break;
      case 'sow': startPlanted(id); break;
      case 'snz': snoozeSheet(id, t, b.getAttribute('data-k')); break;
      case 'snz-set': applySnooze(+b.getAttribute('data-days')); break;
      case 'done-on': {
        var dd = P.sheet.querySelector('[data-k="done-day"]'), sd = P.sheetData;
        p = sd && plantById(sd.pid);
        if (p && dd && M.isKey(dd.value) && dd.value <= P.today && markDone(p, sd.t, dd.value)) { closeSheet(); toast(M.TASK[sd.t].verb + ' on ' + M.fmtDay(dd.value), 'success', 1500); render(); }
        break;
      }
      case 'batch': batchWater(b.getAttribute('data-loc')); break;
      case 'ins-today': insertText(M.summaryToday(S, P.today), 'Today’s list'); break;
      // plants list
      case 'filt': P.filt = b.getAttribute('data-f'); if (b.getAttribute('data-clear')) P.q = ''; P.shown = PAGE; render(); break;
      case 'pview': G.local().view = b.getAttribute('data-v'); G.saveLocal(); render(); break;
      case 'more': P.shown += PAGE; render(); break;
      // plant page
      case 'pmenu': pmenu(); break;
      case 'status': statusSheet(); break;
      case 'set-status': {
        p = plantById(P.pid);
        var sid = b.getAttribute('data-s'), note = (P.sheet.querySelector('[data-k="stat-note"]') || {}).value || '';
        if (p && (sid !== p.stat || note)) { M.setStatus(p, sid, note, P.today, uid('e'), nowS()); save(); buzz(); }
        closeSheet(); render();
        break;
      }
      case 'advance': {
        p = plantById(P.pid);
        if (!p) break;
        var c0 = M.current(S, p);
        if (c0.s.k === 'plan') { startPlanted(p.id); break; }
        var prev = p.sh.slice(), s1 = M.advance(S, p, P.today, nowS());
        if (s1) { save(); buzz(); showUndo(p.n + ': ' + s1.n, function () { var q = plantById(p.id); if (q) { q.sh = prev; q.shu = nowS(); save(); } }); render(); }
        break;
      }
      case 'pick-stage': stagePicker(); break;
      case 'stage-pick': {
        p = plantById(P.pid);
        var sd2 = (P.sheet.querySelector('[data-k="stage-day"]') || {}).value, day = M.isKey(sd2) && sd2 <= P.today ? sd2 : P.today, sidx = b.getAttribute('data-s');
        if (p) {
          var prev2 = p.sh.slice(), R = M.resolveStages(S, p);
          if (!p.sh.length && R.list[0].id !== sidx) p.sh.push([R.list[0].id, p.d0, R.list[0].n]);
          M.setStage(p, sidx, day, nowS(), M.stageName(S, p, sidx));
          save(); buzz();
          showUndo(p.n + ': ' + M.stageName(S, p, sidx), function () { var q = plantById(p.id); if (q) { q.sh = prev2; q.shu = nowS(); save(); } });
        }
        closeSheet(); render();
        break;
      }
      case 'edit-stages': editStagesForPlant(); break;
      case 'care-row': P.open[t] = !P.open[t]; render(); break;
      case 'care-done': {
        p = plantById(P.pid);
        if (p && markDone(p, t)) { var pid0 = p.id; showUndo(M.taskText(t, p.n, true), function () { var q = plantById(pid0); if (q) { M.unlogTask(q, t, P.today, nowS()); save(); } }); render(); }
        break;
      }
      case 'care-snz': p = plantById(P.pid); if (p) { M.snooze(p, t, M.addDays(P.today, +b.getAttribute('data-days')), nowS()); save(); render(); } break;
      case 'care-unsnz': p = plantById(P.pid); if (p) { M.setCare(p, t, { s: '' }, P.today, nowS()); save(); render(); } break;
      case 'care-unlog': p = plantById(P.pid); if (p && M.unlogTask(p, t, b.getAttribute('data-d'), nowS())) { save(); render(); } break;
      case 'care-logday': {
        p = plantById(P.pid);
        var ci = P.main.querySelector('[data-k="care-day"][data-t="' + t + '"]');
        if (p && ci && M.isKey(ci.value) && ci.value <= P.today && markDone(p, t, ci.value)) render();
        break;
      }
      case 'care-off': p = plantById(P.pid); if (p) { M.setCare(p, t, { i: 0, s: '' }, P.today, nowS()); P.open[t] = false; save(); render(); } break;
      case 'note-add': addNoteFromInput(); break;
      case 'ev-del': p = plantById(P.pid); if (p && M.removeEv(p, b.getAttribute('data-e'), nowS())) { save(); render(); } break;
      case 'sh-del': {
        p = plantById(P.pid);
        var i0 = +b.getAttribute('data-i');
        if (p && p.sh[i0]) { var ent = p.sh[i0]; M.removeStageEntry(p, i0, nowS()); save(); showUndo('Removed ' + (ent[2] || 'stage') + ' (' + M.fmtDM(ent[1]) + ')', function () { var q = plantById(p.id); if (q) { M.setStage(q, ent[0], ent[1], nowS(), ent[2]); save(); } }); render(); }
        break;
      }
      case 'tl-all': P.open.tl = true; render(); break;
      case 'ph-all': P.open.ph = true; render(); break;
      case 'photo-add': P.photoFor = P.pid; P.file.click(); break;
      case 'photo': case 'ph-go': photoViewer(b.getAttribute('data-ph')); break;
      case 'ph-cover': if (P.sheetData) { setCover(P.pid, P.sheetData.id); closeSheet(); } break;
      case 'ph-del': {
        if (!P.sheetData) break;
        if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Delete photo?'; break; }
        deletePhoto(P.pid, P.sheetData.id); closeSheet(); render(true);
        break;
      }
      case 'edit': startEdit(); break;
      case 'ins-plant': p = plantById(P.pid); closeSheet(); if (p) insertText(M.summaryPlant(S, p, P.today), 'Plant summary'); break;
      case 'dup': duplicate(); break;
      case 'end': {
        p = plantById(P.pid);
        if (!p) break;
        var prev3 = p.sh.slice(), es = b.getAttribute('data-s');
        if (!p.sh.length) { var R3 = M.resolveStages(S, p); p.sh.push([R3.list[0].id, p.d0, R3.list[0].n]); }
        M.setStage(p, es, P.today, nowS(), M.END[es].n);
        save(); closeSheet();
        showUndo(p.n + ' marked ' + M.END[es].n.toLowerCase(), function () { var q = plantById(p.id); if (q) { q.sh = prev3; q.shu = nowS(); save(); } });
        render();
        break;
      }
      case 'del': {
        var mb = P.sheet.querySelector('[data-act="del"]');
        if (!mb.classList.contains('armed')) { mb.classList.add('armed'); mb.querySelector('b').textContent = 'Tap again to delete'; break; }
        p = plantById(P.pid);
        if (p) { var nm = p.n; dropPhotos(p.id); M.removePlant(S, p.id, nowS()); save(); closeSheet(); toast(nm + ' deleted', 'info', 1600); P.stack = []; go('plants'); }
        break;
      }
      case 'harv-new': harvSheet(id || (P.view === 'plant' ? P.pid : '')); break;
      case 'hv-save': saveHarvest(); break;
      case 'harv-del': {
        var h = null;
        S.harv.forEach(function (x) { if (x.id === id) h = x; });
        if (h) { M.removeHarvest(S, id, nowS()); save(); showUndo('Harvest deleted', function () { M.addHarvest(st(), h, h.id, nowS()); save(); }); render(); }
        break;
      }
      case 'hl-all': P.open.hl = true; render(); break;
      case 'year': if (b.getAttribute('data-y')) { P.hyear = b.getAttribute('data-y'); render(); } break;
      // add flow
      case 'lib-pick': pickLib(b.getAttribute('data-lib')); break;
      case 'custom': startAdd({ n: b.getAttribute('data-n') || '', cat: P.lcat || 'house' }); break;
      case 'f-how': if (P.form) { var fs = P.main.querySelectorAll('[data-f]'); for (var fi = 0; fi < fs.length; fi++) readFormField(fs[fi]); P.form.how = b.getAttribute('data-v'); render(true); } break;
      case 'form-save': saveForm(); break;
      // garden
      case 'gsub': P.gsub = b.getAttribute('data-g'); render(false, true); break;
      case 'bed-new': newBed(); break;
      case 'bed': go('bed', { bedId: id }); break;
      case 'brush': P.brush = !id || P.brush === id ? null : id; render(); break;
      case 'bed-menu': bedMenu(); break;
      case 'bed-kind': { var bd = M.findBed(S, P.bedId); if (bd) { M.updateBed(bd, { kind: bd.kind === 'pot' ? 'bed' : 'pot' }, nowS()); save(); } closeSheet(); render(); break; }
      case 'bed-clear': {
        var bc = M.findBed(S, P.bedId);
        if (bc) { var old = JSON.parse(JSON.stringify(bc.cells)); bc.cells = {}; bc.u = nowS(); save(); showUndo('Cleared ' + bc.n, function () { var q = M.findBed(st(), bc.id); if (q) { q.cells = old; q.u = nowS(); save(); } }); }
        closeSheet(); render();
        break;
      }
      case 'bed-del': {
        var mb2 = P.sheet.querySelector('[data-act="bed-del"]');
        if (!mb2.classList.contains('armed')) { mb2.classList.add('armed'); mb2.querySelector('b').textContent = 'Tap again to delete'; break; }
        M.removeBed(S, P.bedId, nowS()); save(); closeSheet(); P.stack = []; go('garden');
        break;
      }
      case 'cal-mode': P.calMode = b.getAttribute('data-v'); render(); break;
      // library
      case 'lcat': P.lcat = b.getAttribute('data-c'); render(); break;
      case 'lpet': P.lpet = !P.lpet; render(); break;
      case 'lib': libSheet(b.getAttribute('data-lib')); break;
      // settings
      case 'cfg-hemi': M.setCfg(S, { hemi: b.getAttribute('data-v') }, nowS()); save(); render(); break;
      case 'cfg-units': M.setCfg(S, { units: b.getAttribute('data-v') }, nowS()); save(); render(); break;
      case 'sm-reset': M.setCfg(S, { sm: JSON.parse(JSON.stringify(M.DEFAULT_SM)) }, nowS()); save(); render(true); break;
      case 'geo-saved': { var g = savedGeo(); if (g) lookupFrost(g); break; }
      case 'geo-go': geoSearch((P.main.querySelector('[data-k="geo-q"]') || {}).value); break;
      case 'geo-pick': if (P.geo && P.geo.res && P.geo.res[+b.getAttribute('data-i')]) lookupFrost(P.geo.res[+b.getAttribute('data-i')]); break;
      case 'type-edit': editType(b.getAttribute('data-ty')); break;
      case 'type-new': newType(); break;
      case 'stat-add': {
        var ni = P.main.querySelector('[data-k="stat-n"]'), ccol = P.main.querySelector('[data-k="stat-c"]'), nn = M.cleanText(ni ? ni.value : '', 24);
        if (!nn) { toast('Name the status first', 'info'); break; }
        var sid2 = M.fold(nn).replace(/[^a-z0-9]+/g, '').slice(0, 16) || 's';
        while (S.stats[sid2] || M.STATUS[sid2]) sid2 += 'x';
        S.stats[sid2] = { n: nn, c: ccol ? ccol.value : 'neutral', u: nowS() };
        delete S.gone[sid2];
        save(); render(true);
        break;
      }
      case 'stat-del': { var sd3 = b.getAttribute('data-s'); delete S.stats[sd3]; S.gone[sd3] = nowS(); save(); render(); break; }
      case 'notif': try { Notification.requestPermission().then(function () { render(true); }); } catch (x) {} break;
      // stage editor
      case 'se-up': case 'se-down': case 'se-del': case 'se-add': {
        seRead();
        var L = P.se.list, si = +b.getAttribute('data-i'), at = -1;
        if (a === 'se-up' && si > 0) L.splice(si - 1, 0, L.splice(si, 1)[0]);
        else if (a === 'se-down' && si < L.length - 1) L.splice(si + 1, 0, L.splice(si, 1)[0]);
        else if (a === 'se-del' && L.length > 1) { var gone = L.splice(si, 1)[0]; if (P.se.loop === gone.id) P.se.loop = ''; }
        else if (a === 'se-add') {
          var endAt = L.length && L[L.length - 1].k === 'end' ? L.length - 1 : L.length;
          L.splice(endAt, 0, { id: seSlug('New stage'), n: 'New stage', d: 14, wm: 1, fm: 1, k: '', io: 0, dk: '' });
          at = endAt;
        }
        render(true);
        if (at >= 0) { var ni2 = P.main.querySelector('[data-se="n"][data-i="' + at + '"]'); if (ni2) { ni2.focus(); ni2.select(); } }
        break;
      }
      case 'se-save': seSave(); break;
      case 'se-reset': seReset(); break;
    }
  }
  function addNoteFromInput() {
    var el = P.main.querySelector('[data-k="note"]'), p = plantById(P.pid);
    if (!el || !p) return;
    var txt = el.value.trim();
    if (!txt) { el.focus(); return; }
    if (M.addNote(p, uid('e'), P.today, txt, nowS())) { save(); el.value = ''; render(); }
  }
  function onInput(e) {
    if (!P) return;
    var el = e.target, k = el.getAttribute('data-k');
    if (k === 'q') {
      P.q = el.value; P.shown = PAGE;
      clearTimeout(P.qT);
      P.qT = setTimeout(function () { if (P) { renderKeepFocus(); } }, 120);
    } else if (k === 'lq') {
      P.lq = el.value;
      clearTimeout(P.qT);
      P.qT = setTimeout(function () { if (P) renderKeepFocus(); }, 120);
    } else if (k === 'add-q') fillAddResults(el.value);
  }
  // Re-render a list while its search box keeps focus and caret.
  function renderKeepFocus() {
    var a = doc().activeElement, k = a && a.getAttribute && a.getAttribute('data-k'), pos = a && a.selectionStart;
    render();
    if (k) {
      var n = P.main.querySelector('[data-k="' + k + '"]');
      if (n && n !== a) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} }
    }
  }
  function onChange(e) {
    if (!P) return;
    var el = e.target, k = el.getAttribute('data-k'), S = st(), p, v;
    if (el.hasAttribute('data-f')) { readFormField(el); return; }
    if (el.hasAttribute('data-se')) { if (el.getAttribute('data-se') === 'k' || el.getAttribute('data-se') === 'n') { seRead(); } return; }
    switch (k) {
      case 'care-int':
        p = plantById(P.pid);
        v = Math.max(0, Math.min(3650, parseInt(el.value, 10) || 0));
        if (p) { M.setCare(p, el.getAttribute('data-t'), { i: v }, P.today, nowS()); save(); render(); }
        break;
      case 'care-add':
        p = plantById(P.pid);
        if (p && el.value) { var t = el.value, def = { w: 7, f: 30, m: 3, r: 365, p: 60, o: 14, x: 14, s: 21 }[t] || 14; M.setCare(p, t, { i: def }, P.today, nowS()); P.open[t] = true; save(); render(); }
        break;
      case 'adapt': p = plantById(P.pid); if (p) { M.updatePlant(p, { ad: el.checked ? 1 : 0 }, P.today, nowS()); save(); render(); } break;
      case 'pd': p = plantById(P.pid); if (p) { M.updatePlant(p, { pd: M.isKey(el.value) ? el.value : '' }, P.today, nowS()); save(); render(); } break;
      case 'ph-note': {
        var idx = phIdx(), list = idx[P.pid] || [];
        list.forEach(function (x) { if (P.sheetData && x.id === P.sheetData.id) x.n = el.value.slice(0, 200); });
        savePhIdx(); render(true);
        break;
      }
      case 'hv-p': { var nmf = P.sheet.querySelector('.gd-hvn'); if (nmf) nmf.hidden = !!el.value; break; }
      case 'bed-n': case 'bed-w': case 'bed-h': case 'bed-cs': {
        var b = M.findBed(S, P.bedId);
        if (!b) break;
        var f = {};
        if (k === 'bed-n') f.n = el.value; else if (k === 'bed-w') f.w = +el.value; else if (k === 'bed-h') f.h = +el.value; else f.cs = lenOut(el.value);
        M.updateBed(b, f, nowS()); save(); render(true);
        break;
      }
      case 'cfg-lf': case 'cfg-ff': {
        var md = M.isKey(el.value) ? el.value.slice(5) : '', patch = {};
        patch[k === 'cfg-lf' ? 'lf' : 'ff'] = md;
        M.setCfg(S, patch, nowS()); save(); render();
        break;
      }
      case 'cfg-sm': {
        var sm = JSON.parse(JSON.stringify(S.cfg.sm)), val = parseFloat(el.value);
        sm[el.getAttribute('data-t')][el.getAttribute('data-s')] = isFinite(val) ? Math.max(0, Math.min(5, val)) : 1;
        M.setCfg(S, { sm: sm }, nowS()); save();
        break;
      }
      case 'rem': G.local().rem = el.checked; G.saveLocal(); G.rearm(); if (el.checked) G.checkReminder(); break;
      case 'rem-h': G.local().hour = +el.value; G.local().remDay = ''; G.saveLocal(); G.checkReminder(); break;
    }
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      hideTip();
      if (closeSheet()) return;
      if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && !(t.getAttribute('data-k') === 'q' || t.getAttribute('data-k') === 'lq')) { t.blur(); try { P.root.focus({ preventScroll: true }); } catch (x) {} return; }
      if ((t.getAttribute('data-k') === 'q' && P.q) || (t.getAttribute('data-k') === 'lq' && P.lq)) { if (P.view === 'lib') P.lq = ''; else P.q = ''; render(); return; }
      if (P.view === 'bed' && P.brush) { P.brush = null; render(); return; }
      if (P.view === 'plant' && Object.keys(P.open).some(function (x) { return P.open[x] && x.length === 1; })) { P.open = {}; render(); return; }
      if (P.undo) { hideUndo(); }
      if (!TOP[P.view]) { if (P.view === 'form') P.form = null; if (P.view === 'stages') P.se = null; back(); return; }
      if (P.view === 'plants' && P.filt !== 'all') { P.filt = 'all'; render(); return; }
      if (P.view !== 'today') { go('today'); return; }
      close();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();          // typing here must not reach the editor's shortcuts
      if (k !== 'Enter' || e.isComposing || tag !== 'INPUT') return;
      var dk = t.getAttribute('data-k');
      if (dk === 'note') { e.preventDefault(); addNoteFromInput(); }
      else if (dk === 'add-q') { e.preventDefault(); var first = P.sheet.querySelector('.gd-lrow:not(.custom)') || P.sheet.querySelector('.gd-lrow'); if (first) first.click(); }
      else if (dk === 'geo-q') { e.preventDefault(); geoSearch(t.value); }
      else if (dk === 'stat-n') { e.preventDefault(); var sb = P.main.querySelector('[data-act="stat-add"]'); if (sb) sb.click(); }
      else if (/^hv-/.test(dk || '')) { e.preventDefault(); saveHarvest(); }
      else if (dk === 'stat-note') { e.preventDefault(); var cur = P.sheet.querySelector('.gd-chip.on[data-act="set-status"]'); if (cur) cur.click(); }
      else if (t.hasAttribute('data-f') && t.type !== 'checkbox') { e.preventDefault(); saveForm(); }
      else if (t.hasAttribute('data-se')) { e.preventDefault(); seSave(); }
      else if (dk === 'q' || dk === 'lq') { e.preventDefault(); var fc = P.main.querySelector('.gd-card, .gd-prow, .gd-lrow'); if (fc) fc.click(); }
      return;
    }
    if (k === '/' && !e.ctrlKey && !e.metaKey && (P.view === 'plants' || P.view === 'lib') && !P.sheetKind) {
      var q = P.main.querySelector('.gd-q');
      if (q) { e.preventDefault(); e.stopPropagation(); q.focus(); }
    } else if ((k === 'n' || k === '+') && !e.ctrlKey && !e.metaKey && !e.altKey && TOP[P.view] && !P.sheetKind) {
      e.preventDefault(); e.stopPropagation(); addSheet();
    }
  }

  // ---- day rollover, visibility, minimize ---------------------------------------------------------------
  function scheduleTick() {
    if (!P) return;
    clearTimeout(P.tick); P.tick = 0;
    if (document.hidden || isMin()) return;
    var n = Date.now();
    P.tick = setTimeout(wake, Math.max(1000, Math.min(M.nextMidnight(n) + 5000 - n, 3 * 3600e3)));
  }
  function wake() {
    if (!P || document.hidden || isMin()) return;
    var t = today();
    if (t !== P.today) { P.today = t; P.doneNow = []; P.dirty = true; }
    if (P.dirty && !typing()) render();
    scheduleTick();
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) { clearTimeout(P.tick); P.tick = 0; G.flush(); }
    else wake();
  }
  function onMinimize() { if (!P) return; clearTimeout(P.tick); P.tick = 0; closeSheet(); hideTip(); G.flush(); }

  var VIEWS = { today: viewToday, plants: viewPlants, plant: viewPlant, form: viewForm, garden: viewGarden, bed: viewBed, lib: viewLib, settings: viewSettings, stages: viewStages };

  G.ui = { open: open, close: close };
})();
