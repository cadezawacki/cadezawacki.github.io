/* Hex Viewer — open any file as hex and text side by side.
 *
 * Files come from the file picker, drag and drop, paste, or the note's own
 * attachments and images. Nothing is ever changed: the viewer only reads.
 * Big files (hundreds of MB, GB) are read in 64 KB pages on demand through an
 * LRU cache, so only what's on screen is in memory. The grid is one canvas
 * (devicePixelRatio-aware) drawn by one requestAnimationFrame loop that stops
 * when there's nothing to do, while the panel is minimized or the tab hidden.
 *
 * The engine (paging, search, inspector, hashes, file-type detection, structure
 * readers) is hexview-core.js — DOM-free, tested in node (hexview.test.js), and
 * the same file runs as this widget's Web Worker for whole-file passes (search,
 * hashes, entropy, compare), so the page stays responsive.
 *
 * Small device-only preferences live in Cade.store `cade-hexview-prefs`.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;

  var NAME = 'Hex Viewer', PANEL_ID = 'hexview-panel', ICON = '🔬', KIND = 'hexview', PREFS_KEY = 'cade-hexview-prefs';
  var CORE_URL = 'txt/widgets/hexview/hexview-core.js';
  // The module's folder is only known while it loads: resolve assets now.
  try { Cade.loadCSS('hexview.css'); } catch (e) { /* older core: the panel still works, unstyled */ }
  try { CORE_URL = Cade.asset('hexview-core.js'); } catch (e) { /* keep the default path */ }

  var coreP = null;
  function loadCore() {
    if (window.__HexViewCore) return Promise.resolve(window.__HexViewCore);
    if (coreP) return coreP;
    coreP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = CORE_URL; s.async = true;
      s.onload = function () {
        if (window.__HexViewCore) res(window.__HexViewCore);
        else { coreP = null; rej(new Error('The hex engine didn’t start')); }
      };
      s.onerror = function () { coreP = null; s.remove(); rej(new Error('Couldn’t load the hex engine. Check the connection and try again.')); };
      document.head.appendChild(s);
    });
    return coreP;
  }

  // ---------------------------------------------------------------- helpers
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function now() { return performance.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2200); } catch (e) { /* no toasts */ } }
  function win() { return (P && P.ownerDocument && P.ownerDocument.defaultView) || window; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P)); }
  function stop(e) { e.preventDefault(); e.stopPropagation(); }

  var IC = {
    goto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4v8a4 4 0 0 0 4 4h9"/><path d="M15 12l4 4-4 4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  };
  var ENC_NAMES = { ascii: 'ASCII', latin1: 'Latin-1', utf8: 'UTF-8' };
  var IMG_RE = /!\[img:(?:([jwa])([:#]))?([A-Za-z0-9+/=]+)(?:\|w(\d{2,4}))?\]/g;
  var IMG_MIME = { j: 'image/jpeg', w: 'image/webp', a: 'image/avif' }, IMG_EXT = { j: 'jpg', w: 'webp', a: 'avif' };
  var READERS = 'PNG, JPEG with EXIF, GIF, BMP, TIFF, ZIP (and DOCX, XLSX, JAR, APK…), ELF, PE (EXE, DLL), WAV, AVI, WebP, MP4, MOV, HEIC, PDF, SQLite, gzip, WebAssembly, FLAC, MP3 (ID3), Java class';

  // ---------------------------------------------------------------- preferences
  var DEF = { bpr: 'auto', group: 1, base: 16, enc: 'ascii', colors: true, le: true, tab: 'inspect', sKind: 'hex', sEnc: 'utf8', sCase: false, sType: 'i32', sLe: true, hashOn: 'file', sideMin: false };
  function loadPrefs() {
    var p = {}, o = {};
    try { p = JSON.parse(Cade.store.get(PREFS_KEY) || '{}') || {}; } catch (e) { p = {}; }
    for (var k in DEF) o[k] = p[k] !== undefined && typeof p[k] === typeof DEF[k] ? p[k] : DEF[k];
    o.bpr = p.bpr === 8 || p.bpr === 16 || p.bpr === 32 ? p.bpr : 'auto';
    if ([1, 2, 4, 8].indexOf(o.group) < 0) o.group = 1;
    if (o.base !== 10) o.base = 16;
    if (!ENC_NAMES[o.enc]) o.enc = 'ascii';
    if (['inspect', 'structure', 'search', 'tools'].indexOf(o.tab) < 0) o.tab = 'inspect';
    if (['hex', 'text', 'num'].indexOf(o.sKind) < 0) o.sKind = 'hex';
    if (['utf8', 'utf16le', 'utf16be', 'latin1'].indexOf(o.sEnc) < 0) o.sEnc = 'utf8';
    if (['file', 'sel'].indexOf(o.hashOn) < 0) o.hashOn = 'file';
    return o;
  }
  function savePrefs() {
    if (!S) return;
    var out = {};
    for (var k in DEF) if (S.prefs[k] !== DEF[k]) out[k] = S.prefs[k];
    try { Cade.store.set(PREFS_KEY, JSON.stringify(out)); } catch (e) { /* storage full or blocked */ }
  }

  // ---------------------------------------------------------------- jobs (worker, main-thread fallback)
  function Jobs(core) { this.C = core; this.w = null; this.broken = typeof Worker === 'undefined'; this.seq = 0; this.live = {}; }
  Jobs.prototype.run = function (job, onProg, onRestart) {
    var self = this, id = ++this.seq, rec = { id: id, job: job, onProg: onProg, onRestart: onRestart, cancelled: false, via: '' };
    var pr = new Promise(function (res, rej) { rec.res = res; rec.rej = rej; });
    this.live[id] = rec;
    this._start(rec);
    return { id: id, promise: pr, cancel: function () { self.cancel(id); } };
  };
  Jobs.prototype._worker = function () {
    if (this.broken) return null;
    if (this.w) return this.w;
    var self = this, w;
    try { w = new Worker(CORE_URL); } catch (e) { this.broken = true; return null; }
    w.onmessage = function (ev) { self._msg(ev.data || {}); };
    w.onerror = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); self._fail(); };
    this.w = w;
    return w;
  };
  Jobs.prototype._start = function (rec) {
    var w = this._worker();
    if (w) {
      try { rec.via = 'worker'; w.postMessage({ type: 'run', id: rec.id, job: rec.job }); return; }
      catch (e) { /* data that won't clone: run it here */ }
    }
    this._local(rec);
  };
  Jobs.prototype._local = function (rec) {
    var self = this;
    rec.via = 'main';
    this.C.runJob(rec.job, {
      cancelled: function () { return rec.cancelled; },
      progress: function (f, part) { if (!rec.cancelled && rec.onProg) rec.onProg(f, part); },
    }).then(function (r) {
      if (self.live[rec.id] !== rec) return;
      delete self.live[rec.id]; rec.res(r);
    }, function (e) {
      if (self.live[rec.id] !== rec) return;
      delete self.live[rec.id]; rec.rej(e && e.cancelled ? e : { message: String(e && e.message || e) });
    });
  };
  Jobs.prototype._msg = function (m) {
    var rec = this.live[m.id];
    if (!rec) return;
    if (m.type === 'progress') { if (!rec.cancelled && rec.onProg) rec.onProg(m.f, m.part); }
    else if (m.type === 'done') { delete this.live[m.id]; rec.res(m.result); }
    else if (m.type === 'error') { delete this.live[m.id]; rec.rej({ cancelled: m.cancelled, message: m.message }); }
  };
  // The worker couldn't start (offline without the file cached, CSP…) or died: finish here.
  Jobs.prototype._fail = function () {
    this.broken = true;
    try { if (this.w) this.w.terminate(); } catch (e) { /* already gone */ }
    this.w = null;
    for (var id in this.live) {
      var rec = this.live[id];
      if (rec.via !== 'worker') continue;
      if (rec.onRestart) rec.onRestart();
      this._local(rec);
    }
  };
  Jobs.prototype.cancel = function (id) {
    var rec = this.live[id];
    if (!rec) return;
    rec.cancelled = true;
    delete this.live[id];
    if (rec.via === 'worker' && this.w) { try { this.w.postMessage({ type: 'cancel', id: id }); } catch (e) { /* gone */ } }
    rec.rej({ cancelled: true, message: 'Cancelled' });
  };
  Jobs.prototype.dispose = function () {
    for (var id in this.live) this.cancel(+id);
    try { if (this.w) this.w.terminate(); } catch (e) { /* gone */ }
    this.w = null;
  };

  // ---------------------------------------------------------------- panel
  var P = null, S = null;

  function open() {
    var h = takeHandoff(), el = document.getElementById(PANEL_ID);
    if (el && S && P === el) {
      if (isMin()) { try { Cade.restorePanel(el); } catch (e) { /* older core */ } if (h) useHandoff(h); return; }
      if (h) { useHandoff(h); return; }
      close();
      return;
    }
    if (el) { el.remove(); cleanup(); }
    try { Cade.closeAllMenus(); } catch (e) { /* older core */ }
    P = Cade.mkPanel(PANEL_ID, NAME, '<div class="hx-root"><div class="hx-loading">Loading…</div></div>');
    P._onClose = cleanup;
    var mine = P;
    loadCore().then(function (core) {
      if (P !== mine) return;
      build(core);
      if (h) useHandoff(h);
    }, function (err) {
      if (P !== mine) return;
      var body = P.querySelector('.cade-panel-body');
      if (body) body.innerHTML = '<div class="hx-root"><div class="hx-empty"><h3>Hex Viewer didn’t load</h3><p>' + esc(err && err.message || err) + '</p></div></div>';
    });
  }
  function close() {
    var el = P || document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function cleanup() {
    if (!S) { P = null; return; }
    var s = S;
    S = null;
    try {
      if (s.raf) (s.rafWin || window).cancelAnimationFrame(s.raf);
      if (s.drag) clearTimeout(s.drag.lp);
      clearTimeout(s.loadT);
      s.jobs.dispose();
      if (s.doc) s.doc.cache.close();
      if (s.docB) s.docB.cache.close();
      if (s.ro) s.ro.disconnect();
      if (s.keyWin) s.keyWin.removeEventListener('keydown', onWinKey, true);
      if (s.mo) s.mo.disconnect();
      s.offs.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); });
    } catch (e) { /* closing anyway */ }
    P = null;
  }
  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts || false);
    S.offs.push([target, type, fn, opts || false]);
  }

  // ---------------------------------------------------------------- build
  function shell() {
    // tabindex -1: a click on plain text in the side pane keeps focus (and so
    // Escape, Ctrl+F and friends) inside the panel.
    return '<div class="hx-root" tabindex="-1">' +
      '<div class="hx-bar">' +
        '<button type="button" class="hx-file" data-act="file" aria-haspopup="menu" aria-expanded="false" data-r="fileA"></button>' +
        '<span class="hx-vs" data-r="vs" hidden>vs</span>' +
        '<button type="button" class="hx-file" data-act="file" aria-haspopup="menu" data-r="fileB" hidden></button>' +
        '<span class="hx-sp"></span>' +
        '<button type="button" class="hx-ib" data-act="goto" data-need="doc" title="Go to an offset (Ctrl+G)" aria-label="Go to an offset">' + IC.goto + '</button>' +
        '<button type="button" class="hx-ib" data-act="find" data-need="doc" title="Search (Ctrl+F)" aria-label="Search">' + IC.search + '</button>' +
        '<button type="button" class="hx-ib" data-act="view" title="View options" aria-label="View options" aria-haspopup="dialog" aria-expanded="false">' + IC.view + '</button>' +
      '</div>' +
      '<div class="hx-main">' +
        '<div class="hx-gridwrap" data-r="gridwrap">' +
          '<canvas class="hx-canvas" data-r="cv" tabindex="0" role="application" aria-roledescription="hex grid" aria-label="File bytes in hex and text. Arrow keys move, Shift extends the selection, Ctrl+G goes to an offset."></canvas>' +
          '<div class="hx-sb" data-r="sb" aria-hidden="true"><canvas class="hx-marks" data-r="marks"></canvas><div class="hx-thumb" data-r="thumb" hidden></div></div>' +
          '<form class="hx-goto" data-r="goto" hidden autocomplete="off">' +
            '<div class="hx-row"><input class="hx-input" data-r="gq" name="q" type="text" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Offset to go to">' +
            '<button type="submit" class="hx-btn primary">Go</button><button type="button" class="hx-ib" data-act="goto-x" aria-label="Close">✕</button></div>' +
            '<div class="hx-note" data-r="ghelp"></div><div class="hx-err" data-r="gerr" hidden></div>' +
          '</form>' +
          '<div class="hx-empty" data-r="empty"></div>' +
          '<div class="hx-drop" data-r="drop" hidden></div>' +
          '<div class="hx-loading" data-r="loading" hidden></div>' +
        '</div>' +
        '<div class="hx-side" data-r="side" hidden>' +
          '<div class="hx-tabs" role="tablist" data-r="tabs"></div>' +
          '<div class="hx-pane" data-r="pane" role="tabpanel"></div>' +
        '</div>' +
      '</div>' +
      '<div class="hx-status" data-r="status">' +
        '<span class="hx-st" data-r="stOffW"><span class="hx-micro">Offset</span><span class="hx-v" data-r="stOff"></span></span>' +
        '<span class="hx-st" data-r="stSelW"><span class="hx-micro">Selected</span><span class="hx-v" data-r="stSel"></span></span>' +
        '<span class="hx-st hx-hide-s" data-r="stX"></span>' +
        '<span class="hx-ro" title="Hex Viewer only reads files. Nothing is changed, uploaded or saved back.">Read-only</span>' +
      '</div>' +
      '<input type="file" data-r="fin" multiple hidden>' +
    '</div>';
  }

  function build(core) {
    var body = P.querySelector('.cade-panel-body');
    body.innerHTML = shell();
    var R = body.querySelector('.hx-root');
    S = {
      C: core, prefs: loadPrefs(), root: R, el: {}, offs: [], jobs: new Jobs(core),
      doc: null, docB: null, docSeq: 0, size: 0,
      cur: 0, anc: -1, area: 'hex', topPx: 0, L: null, ctx: null, K: null, cw: {}, fam: 'monospace',
      raf: 0, rafWin: null, dirty: false, sideDirty: false, marksDirty: false, marksAt: 0, focused: false,
      drag: null, sbDrag: null, inertia: null, auto: 0, lastTs: 0, hl: null, pop: null, pick: 'open', dragN: 0, narrow: false,
      search: null, hash: null, an: null, diff: null, tree: null, ins: null, inspKey: '', toolsKey: '',
      bufs: [], tbufs: [], used: new Uint8Array(8), tused: new Uint8Array(8),
      rowB: new Int16Array(64), rowO: new Int16Array(64), rowBg: new Uint8Array(64), tc: { ch: [], kd: [] },
      stats: { frames: 0, drawMs: 0, maxMs: 0, lastMs: 0, opened: 0, firstPaint: 0 },
      sq: { hex: '', text: '', num: '' },
    };
    R.querySelectorAll('[data-r]').forEach(function (e) { S.el[e.getAttribute('data-r')] = e; });
    S.ctx = S.el.cv.getContext('2d', { alpha: false });
    resetSearch(); resetHash(); resetAnalysis(); resetDiff();
    readColors();
    bind();
    updateBar(); updateEmpty(); renderTabs();
    observe();
    layout();
    invalidate();
    P.__hx = { state: function () { return S; }, open: function (b, n) { openBlob(b, n); }, compare: function (b, n) { compareBlob(b, n); } };
    try { S.el.cv.focus({ preventScroll: true }); } catch (e) { /* not focusable yet */ }
  }

  function observe() {
    var w = win();
    // The app's hotkeys listen on its document in the capture phase (Ctrl+G is
    // "go to line", Ctrl+F "find"). While focus is in this panel, ours win: a
    // capture listener on the window runs first.
    if (S.keyWin !== w) {
      if (S.keyWin) S.keyWin.removeEventListener('keydown', onWinKey, true);
      w.addEventListener('keydown', onWinKey, true);
      S.keyWin = w;
    }
    if (S.ro) S.ro.disconnect();
    if (w.ResizeObserver) {
      S.ro = new w.ResizeObserver(function () { if (S) onResize(); });
      S.ro.observe(S.root); S.ro.observe(S.el.cv);
    }
    if (!S.mo && window.MutationObserver) {
      S.mo = new MutationObserver(function () {
        // The pop-out window mirrors the theme a moment later: read colors on the next frame.
        win().requestAnimationFrame(function () { if (!S) return; readColors(); S.marksDirty = true; S.toolsKey = ''; S.sideDirty = true; invalidate(); });
      });
      S.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    try {
      var fonts = (P.ownerDocument || document).fonts;
      if (fonts && fonts.ready) fonts.ready.then(function () { if (!S) return; S.cw = {}; layout(); invalidate(); });
    } catch (e) { /* no font loading API */ }
  }
  function onResize() {
    var narrow = S.root.clientWidth < 700;
    if (narrow !== S.narrow) { S.narrow = narrow; S.root.classList.toggle('narrow', narrow); syncSideMin(); renderTabs(); }
    layout();
    S.toolsKey = '';
    S.sideDirty = true;
    S.marksDirty = true;
    invalidate();
  }
  function syncSideMin() { S.el.side.classList.toggle('min', S.narrow && S.prefs.sideMin); }

  // ---------------------------------------------------------------- colors
  var probe = null;
  function parseColor(c) {
    if (!probe) probe = document.createElement('canvas').getContext('2d');
    probe.fillStyle = '#000'; probe.fillStyle = c;
    var v = probe.fillStyle, m;
    if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
    m = /rgba?\(([^)]+)\)/.exec(v);
    if (m) { var p = m[1].split(',').map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    return [0, 0, 0, 1];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(a, b, t) { var x = parseColor(a), y = parseColor(b); return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')'; }
  function readColors() {
    var cs = win().getComputedStyle(S.root);
    function v(n, fb) { var x = cs.getPropertyValue(n).trim(); return x || fb; }
    var dark = (P.ownerDocument || document).documentElement.getAttribute('data-theme') === 'dark';
    var text = v('--text', '#1c1917'), accent = v('--accent', '#0f9598'), ac = parseColor(accent);
    var K = {
      dark: dark, surface: v('--surface', '#fff'), surface2: v('--surface-2', '#f5f5f4'), border: v('--border', '#e2e0dc'),
      text: text, muted: v('--text-muted', '#78716c'), faint: v('--text-faint', '#a8a29e'), accent: accent,
      teal: v('--ws-teal-fg', '#0d9488'), amber: v('--ws-amber-fg', '#b45309'), purple: v('--ws-purple-fg', '#7c3aed'), error: v('--error', '#dc2626'),
      hit: v('--hl-yellow', 'rgba(250,204,21,.4)'), hitCur: v('--hl-orange', 'rgba(249,115,22,.32)'), diff: v('--hl-red', 'rgba(239,68,68,.3)'),
      field: v('--hl-blue', 'rgba(59,130,246,.3)'), sel: rgba(ac, dark ? 0.34 : 0.22), curFill: rgba(ac, dark ? 0.2 : 0.13),
    };
    K.rowTint = K.surface2;
    // byte classes: zero, printable, whitespace, control, high (+ not loaded)
    K.cls = [K.faint, text, mix(K.teal, text, dark ? 0.15 : 0.2), mix(K.amber, text, dark ? 0.1 : 0.15), mix(K.purple, text, dark ? 0.3 : 0.38), K.faint];
    K.bg = [null, K.sel, K.hit, K.hitCur, K.diff, K.field];
    K.markHit = mix(K.amber, K.surface, 0.1);
    K.markDiff = K.error;
    S.K = K;
    S.fam = v('--font-mono', 'monospace');
    S.cw = {};
  }

  // ---------------------------------------------------------------- documents
  function makeDoc(blob, name, mime) {
    var d = { blob: blob, name: name || 'file', mime: mime || blob.type || '', size: blob.size, type: null, parse: null, parsing: false, id: ++S.docSeq };
    d.cache = new S.C.PageCache(blob, { pageSize: 65536, maxPages: 96, parallel: 4, onLoad: function () { if (S && (S.doc === d || S.docB === d)) invalidate(); } });
    d.get = function (i) { return d.cache.byteSync(i); };
    return d;
  }
  function detectDoc(d) {
    S.C.detectFile({ size: d.size, read: function (s, e) { return d.cache.read(s, e - s); } }).then(function (t) {
      if (!S || (S.doc !== d && S.docB !== d)) return;
      d.type = t;
      updateBar();
      if (S.doc === d) { startParse(d); if (S.prefs.tab === 'structure') renderSide(); }
    }, function (err) {
      if (!S || (S.doc !== d && S.docB !== d)) return;
      d.type = { id: 'bin', name: 'Unreadable file', ext: 'bin', mime: '', cat: 'data', parser: '' };
      d.parse = { nodes: [], none: true };
      updateBar(); renderSide();
      toast('Couldn’t read ' + d.name + ': ' + (err && err.message || err), 'error', 4000);
    });
  }
  function startParse(d) {
    if (!d.type || !d.type.parser || !d.size) { d.parse = { nodes: [], none: true }; S.sideDirty = true; return; }
    d.parsing = true;
    S.C.runParser(d.type.parser, d.blob, { maxNodes: 20000, timeLimit: 15000 }).then(function (r) {
      if (!S || S.doc !== d) return;
      d.parsing = false; d.parse = r;
      S.tree = { open: new Set(), limit: 300, sel: null, rows: [] };
      r.nodes.forEach(function (n) { if (n.kids && r.nodes.length <= 12) S.tree.open.add(n); });
      updateBar();
      S.inspKey = '';
      if (S.prefs.tab === 'structure') renderSide(); else S.sideDirty = true;
      invalidate();
    });
  }
  function openBlob(blob, name, mime) {
    if (!S || !blob) return;
    closePops(); hideGoto();
    cancelJobs();
    if (S.doc) S.doc.cache.close();
    if (S.docB) S.docB.cache.close();
    S.doc = makeDoc(blob, name, mime); S.docB = null;
    S.cur = 0; S.anc = -1; S.topPx = 0; S.hl = null; S.tree = null; S.inspKey = ''; S.toolsKey = '';
    resetSearch(); resetHash(); resetAnalysis(); resetDiff();
    S.stats.opened = now(); S.stats.firstPaint = 0;
    if (S.prefs.tab === 'diff') S.prefs.tab = 'inspect';
    layout(); updateBar(); updateEmpty(); renderTabs(); renderSide();
    detectDoc(S.doc);
    invalidate();
    try { S.el.cv.focus({ preventScroll: true }); } catch (e) { /* fine */ }
  }
  function compareBlob(blob, name, mime) {
    if (!S || !blob) return;
    if (!S.doc) { openBlob(blob, name, mime); return; }
    closePops();
    if (S.docB) S.docB.cache.close();
    resetDiff();
    S.docB = makeDoc(blob, name, mime);
    detectDoc(S.docB);
    layout(); updateBar(); renderTabs();
    setTab('diff');
    startDiff();
    invalidate();
  }
  function stopCompare() {
    if (!S.docB) return;
    resetDiff();
    S.docB.cache.close(); S.docB = null;
    if (S.prefs.tab === 'diff') S.prefs.tab = 'inspect';
    layout(); updateBar(); renderTabs(); renderSide(); invalidate();
  }
  function swapCompare() {
    if (!S.docB) return;
    var a = S.doc;
    S.doc = S.docB; S.docB = a;
    resetSearch(); resetHash(); resetAnalysis();
    S.tree = null; S.inspKey = ''; S.toolsKey = '';
    if (!S.doc.parse && S.doc.type) startParse(S.doc);
    else if (S.doc.parse) S.tree = { open: new Set(S.doc.parse.nodes.length <= 12 ? S.doc.parse.nodes.filter(function (n) { return n.kids; }) : []), limit: 300, sel: null, rows: [] };
    resetDiff(); startDiff();
    layout(); updateBar(); renderSide(); invalidate();
  }
  function closeFile() {
    cancelJobs();
    if (S.doc) S.doc.cache.close();
    if (S.docB) S.docB.cache.close();
    S.doc = S.docB = null; S.size = 0; S.anc = -1; S.cur = 0;
    resetSearch(); resetHash(); resetAnalysis(); resetDiff();
    layout(); updateBar(); updateEmpty(); renderTabs(); invalidate();
  }
  function cancelJobs() {
    if (S.search && S.search.job) S.search.job.cancel();
    if (S.hash && S.hash.job) S.hash.job.cancel();
    if (S.an && S.an.job) S.an.job.cancel();
    if (S.diff && S.diff.job) S.diff.job.cancel();
  }
  function takeFiles(list) {
    var files = Array.prototype.slice.call(list || []).filter(function (f) { return f && typeof f.size === 'number'; });
    if (!files.length) return;
    var mode = S.pick; S.pick = 'open';
    if (files.length >= 2) { openBlob(files[0], files[0].name, files[0].type); compareBlob(files[1], files[1].name, files[1].type); return; }
    if (mode === 'compare' && S.doc) compareBlob(files[0], files[0].name, files[0].type);
    else openBlob(files[0], files[0].name, files[0].type);
  }
  function pickFile(mode) {
    S.pick = mode || 'open';
    S.el.fin.value = '';
    S.el.fin.click();
  }
  function openSample(id) {
    var C = S.C, row = null;
    for (var i = 0; i < C.SAMPLES.length; i++) if (C.SAMPLES[i][0] === id) row = C.SAMPLES[i];
    if (!row) return;
    var t = C.detect(C.sample(id), 0);
    openBlob(new Blob([C.sample(id)], { type: t.mime || 'application/octet-stream' }), row[2], t.mime);
  }

  // ---------------------------------------------------------------- the note's files and images
  function takeHandoff() { try { return Cade.files && Cade.files.take ? Cade.files.take(KIND) : null; } catch (e) { return null; } }
  function useHandoff(h) {
    if (!S || !h) return;
    showLoading('Opening ' + h.name + '…');
    Cade.files.get(h.hash).then(function (f) {
      hideLoading();
      if (!S) return;
      if (!f || !f.blob) { toast(h.name + ' is still syncing to this device. Try again in a moment.', 'error', 3500); return; }
      if (isMin()) { try { Cade.restorePanel(P); } catch (e) { /* older core */ } }
      openBlob(f.blob, f.name || h.name, f.mime);
    }, function (e) {
      hideLoading();
      toast('Couldn’t open ' + h.name + ' (' + (e && e.message || e) + ')', 'error', 3500);
    });
  }
  function noteText() { try { return Cade.editor.state.doc.toString(); } catch (e) { return ''; } }
  function noteItems() {
    var text = noteText(), out = [], seen = {};
    try {
      if (Cade.files && Cade.files.tokens) Cade.files.tokens(text).forEach(function (t) {
        if (seen['f' + t.hash]) return;
        seen['f' + t.hash] = 1;
        out.push({ kind: 'file', name: t.name, hash: t.hash, size: t.size });
      });
    } catch (e) { /* no attachments API */ }
    var re = new RegExp(IMG_RE.source, 'g'), m, n = 0;
    while ((m = re.exec(text)) !== null && out.length < 300) {
      var code = m[1] || 'j', ref = m[2] === '#', data = m[3];
      if (!ref && data.length < 24) continue;
      var key = 'i' + code + (ref ? '#' + data : ':' + data.length + data.slice(0, 48));
      if (seen[key]) continue;
      seen[key] = 1; n++;
      out.push({ kind: 'img', code: code, ref: ref, data: data, name: 'image-' + (n < 10 ? '0' : '') + n + '.' + IMG_EXT[code], size: ref ? null : Math.floor(data.length * 3 / 4) });
    }
    return out;
  }
  function b64ToBytes(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function openNoteItem(it) {
    if (it.kind === 'file') {
      showLoading('Opening ' + it.name + '…');
      Cade.files.get(it.hash).then(function (f) {
        hideLoading();
        if (!S) return;
        if (!f || !f.blob) { toast(it.name + ' is still syncing to this device. Try again in a moment.', 'error', 3500); return; }
        (S.pick === 'compare' && S.doc ? compareBlob : openBlob)(f.blob, f.name || it.name, f.mime);
        S.pick = 'open';
      }, function (e) { hideLoading(); toast('Couldn’t open ' + it.name + ' (' + (e && e.message || e) + ')', 'error', 3500); });
      return;
    }
    var mode = S.pick;
    var done = function (b64) {
      if (!S) return;
      if (!b64) { toast('That image isn’t on this device yet', 'error', 3000); return; }
      var blob;
      try { blob = new Blob([b64ToBytes(b64)], { type: IMG_MIME[it.code] }); } catch (e) { toast('That image’s data is damaged', 'error'); return; }
      (mode === 'compare' && S.doc ? compareBlob : openBlob)(blob, it.name, IMG_MIME[it.code]);
      S.pick = 'open';
    };
    if (!it.ref) { done(it.data); return; }
    if (typeof window.resolveImageRef !== 'function') { toast('This version of the app can’t hand images over', 'error'); return; }
    showLoading('Opening ' + it.name + '…');
    window.resolveImageRef(it.code, it.data).then(function (r) { hideLoading(); done(r && r.b64); }, function () { hideLoading(); done(null); });
  }

  // ---------------------------------------------------------------- layout
  function cwAt(px) {
    var k = String(px);
    if (S.cw[k]) return S.cw[k];
    var ctx = S.ctx;
    ctx.font = px + 'px ' + S.fam;
    return (S.cw[k] = ctx.measureText('0000000000').width / 10);
  }
  function hexLen(bpr, g) { var e8 = bpr > 8 && g < 8, l = bpr - 1; return 2 * l + Math.floor(l / g) + (e8 ? Math.floor(l / 8) : 0) + 2; }
  function offDigits(size, base) {
    var n = Math.max(0, size - 1);
    if (base === 10) return Math.max(6, String(n).length);
    var d = n.toString(16).length;
    return Math.max(6, d + (d % 2));
  }
  function coarse() { try { return win().matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function layout() {
    var L0 = S.L, firstOff = L0 && L0.rows ? Math.floor(S.topPx / L0.rowH) * L0.bpr : 0;
    var cv = S.el.cv, W = cv.clientWidth, H = cv.clientHeight;
    var A = S.doc, B = S.docB;
    S.size = Math.max(A ? A.size : 0, B ? B.size : 0);
    if (!W || !H) return false;
    var dpr = Math.min(3, win().devicePixelRatio || 1), bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (cv.width !== bw) cv.width = bw;
    if (cv.height !== bh) cv.height = bh;
    var touch = coarse(), base = 12, g = S.prefs.group, od = offDigits(S.size, S.prefs.base);
    function chars(bpr, mode) {
      var pane = hexLen(bpr, Math.min(g, bpr)) + 2 + bpr;
      return 1 + od + 2 + (mode === 'stack' ? 2 : 0) + pane + (mode === 'side' ? 3 + pane : 0) + 1;
    }
    var list = S.prefs.bpr === 'auto' ? [32, 16, 8] : [S.prefs.bpr], modes = B ? ['side', 'stack'] : ['one'], pick = null, px;
    for (var mi = 0; mi < modes.length && !pick; mi++) {
      for (var bi = 0; bi < list.length; bi++) {
        var bp = list[bi], md = modes[mi];
        if (md === 'side' && (bp > 16 || bp < 8)) continue;
        if (chars(bp, md) * cwAt(base) <= W) { pick = { bpr: bp, mode: md, px: base }; break; }
      }
    }
    if (!pick) {
      var mode = B ? 'stack' : 'one', bpr0 = S.prefs.bpr === 'auto' ? 8 : S.prefs.bpr;
      for (px = base - 0.5; px >= 9 && !pick; px -= 0.5) if (chars(bpr0, mode) * cwAt(px) <= W) pick = { bpr: bpr0, mode: mode, px: px };
      if (!pick && S.prefs.bpr === 'auto') for (px = base; px >= 9 && !pick; px -= 0.5) if (chars(4, mode) * cwAt(px) <= W) pick = { bpr: 4, mode: mode, px: px };
      if (!pick) pick = { bpr: S.prefs.bpr === 'auto' ? 4 : bpr0, mode: mode, px: 9 };
    }
    var L = { W: W, H: H, dpr: dpr, padL: 8, bpr: pick.bpr, mode: pick.mode, px: pick.px, cw: cwAt(pick.px), offDig: od };
    L.font = pick.px + 'px ' + S.fam;
    L.lineH = pick.px < 11 ? 16 : touch ? 20 : 18;
    L.lines = pick.mode === 'stack' ? 2 : 1;
    L.lineGap = L.lines > 1 ? 1 : 0;
    L.rowH = L.lineH * L.lines + (L.lines > 1 ? L.lineGap + 7 : 0);
    L.headH = L.lineH + 6;
    L.g = Math.min(g, L.bpr);
    L.hc = [];
    for (var i = 0; i < L.bpr; i++) L.hc[i] = 2 * i + Math.floor(i / L.g) + (L.bpr > 8 && L.g < 8 ? Math.floor(i / 8) : 0);
    L.hexLen = L.hc[L.bpr - 1] + 2;
    L.hexW = L.hexLen * L.cw;
    var x = L.padL + (od + 2) * L.cw;
    if (L.mode === 'stack') { L.tagX = x; x += 2 * L.cw; }
    L.panes = [{ doc: A, hx: x, tx: x + (L.hexLen + 2) * L.cw, line: 0, tag: 'A' }];
    if (B) {
      if (L.mode === 'side') {
        var x2 = L.panes[0].tx + (L.bpr + 3) * L.cw;
        L.sepX = L.panes[0].tx + (L.bpr + 1.5) * L.cw;
        L.panes.push({ doc: B, hx: x2, tx: x2 + (L.hexLen + 2) * L.cw, line: 0, tag: 'B' });
      } else L.panes.push({ doc: B, hx: x, tx: L.panes[0].tx, line: 1, tag: 'B' });
    }
    L.rows = Math.ceil(S.size / L.bpr);
    L.viewH = H - L.headH;
    L.maxTop = Math.max(0, L.rows * L.rowH - L.viewH + 6);
    S.bufs = []; S.tbufs = [];
    for (var k = 0; k < 6; k++) { S.bufs.push(new Array(L.hexLen)); S.tbufs.push(new Array(L.bpr)); }
    S.L = L;
    S.topPx = clamp(Math.floor(firstOff / L.bpr) * L.rowH, 0, L.maxTop);
    S.marksDirty = true;
    return true;
  }

  // ---------------------------------------------------------------- frame loop
  function invalidate() {
    if (!S || S.raf) return;
    var w = win();
    S.rafWin = w;
    S.raf = w.requestAnimationFrame(frame);
  }
  function frame(ts) {
    if (!S) return;
    S.raf = 0;
    if (isMin() || (P.ownerDocument || document).hidden) { S.dirty = true; return; }
    S.dirty = false;
    var t0 = now(), again = false;
    var dt = S.lastTs ? Math.min(64, ts - S.lastTs) : 16;
    S.lastTs = ts;
    if (S.inertia) {
      var it = S.inertia, before = S.topPx;
      scrollTo(S.topPx + it.v * dt, true);
      it.v *= Math.exp(-dt / 325);
      if (Math.abs(it.v) < 0.02 || S.topPx === before) S.inertia = null; else again = true;
    }
    if (S.auto && S.drag) {
      scrollTo(S.topPx + S.auto * dt, true);
      extendTo(S.drag.x, S.drag.y);
      again = true;
    }
    if (!S.L || S.L.W !== S.el.cv.clientWidth || S.L.H !== S.el.cv.clientHeight) layout();
    draw();
    updateThumb();
    updateStatus();
    if (S.marksDirty && (t0 - S.marksAt > 180 || !isBusy())) { drawMarks(); S.marksAt = t0; S.marksDirty = false; }
    else if (S.marksDirty) again = true;
    if (S.sideDirty) { S.sideDirty = false; updateSide(); }
    var ms = now() - t0;
    S.stats.frames++; S.stats.drawMs += ms; S.stats.lastMs = ms; if (ms > S.stats.maxMs) S.stats.maxMs = ms;
    if (S.doc && !S.stats.firstPaint && S.doc.cache.has(0)) S.stats.firstPaint = now() - S.stats.opened;
    if (again) invalidate(); else S.lastTs = 0;
  }
  function isBusy() { return !!((S.search && S.search.running) || (S.diff && S.diff.running)); }
  function scrollTo(px, quiet) {
    var L = S.L;
    if (!L) return;
    var t = clamp(px, 0, L.maxTop);
    if (t === S.topPx) return;
    S.topPx = t;
    if (!quiet) invalidate();
  }
  function stopInertia() { S.inertia = null; }
  function ensureVisible(off, center) {
    var L = S.L;
    if (!L || !L.rows) return;
    var y = Math.floor(off / L.bpr) * L.rowH;
    if (center) { if (y < S.topPx || y + L.rowH > S.topPx + L.viewH) scrollTo(y - L.viewH / 2 + L.rowH / 2); return; }
    if (y < S.topPx) scrollTo(y);
    else if (y + L.rowH > S.topPx + L.viewH) scrollTo(y + L.rowH - L.viewH);
  }

  // ---------------------------------------------------------------- drawing
  function fmtOff(o) {
    var L = S.L;
    if (S.prefs.base === 10) { var s = String(o); return s.length >= L.offDig ? s : '          '.slice(0, L.offDig - s.length) + s; }
    return S.C.hexN(o, L.offDig);
  }
  function selRange() { return S.anc < 0 ? null : S.anc < S.cur ? [S.anc, S.cur] : [S.cur, S.anc]; }
  function draw() {
    var L = S.L, ctx = S.ctx, K = S.K;
    if (!L || !ctx) return;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.fillStyle = K.surface;
    ctx.fillRect(0, 0, L.W, L.H);
    if (!S.doc) return;
    ctx.font = L.font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    if (!L.rows) {
      drawHeader();
      ctx.fillStyle = K.faint;
      ctx.fillText('This file is empty — 0 bytes.', L.padL, L.headH + L.lineH);
      return;
    }
    var first = Math.floor(S.topPx / L.rowH), y = L.headH - (S.topPx - first * L.rowH), sel = selRange(), last = first;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, L.headH, L.W, L.H - L.headH); ctx.clip();
    if (L.sepX) { ctx.fillStyle = K.border; ctx.fillRect(Math.round(L.sepX), L.headH, 1, L.H - L.headH); }
    for (var r = first; r < L.rows && y < L.H; r++, y += L.rowH) { drawRow(r, y, sel); last = r; }
    ctx.restore();
    drawHeader();
    prefetch(first, last);
  }
  function prefetch(first, last) {
    var L = S.L, span = last - first + 1;
    [S.doc, S.docB].forEach(function (d) {
      if (!d || !d.size) return;
      var c = d.cache, a = c.pageOf(Math.min(d.size - 1, first * L.bpr)), b = c.pageOf(Math.min(d.size - 1, (last + 1) * L.bpr - 1)), list = [];
      for (var p = a; p <= b; p++) list.push(p);
      // a screen ahead and behind, so scrolling rarely shows unloaded rows
      var pa = c.pageOf(Math.max(0, (first - span) * L.bpr)), pb = c.pageOf(Math.min(d.size - 1, (last + span + 1) * L.bpr - 1));
      if (pb > b) list.push(pb);
      if (pa < a) list.push(pa);
      c.want(list);
    });
  }
  function drawHeader() {
    var L = S.L, ctx = S.ctx, K = S.K, cw = L.cw, y = L.headH / 2;
    ctx.fillStyle = K.surface; ctx.fillRect(0, 0, L.W, L.headH);
    ctx.fillStyle = K.border; ctx.fillRect(0, L.headH - 1, L.W, 1);
    ctx.font = L.font; ctx.textBaseline = 'middle';
    ctx.fillStyle = K.faint;
    ctx.fillText(S.prefs.base === 10 ? 'Offset·10' : 'Offset', L.padL, y);
    var col = S.cur % L.bpr, arr = S.bufs[5];
    for (var z = 0; z < L.hexLen; z++) arr[z] = ' ';
    for (var i = 0; i < L.bpr; i++) { var hx = S.C.HEX2[i]; arr[L.hc[i]] = hx[0]; arr[L.hc[i] + 1] = hx[1]; }
    var line = arr.join('');
    for (var p = 0; p < L.panes.length; p++) {
      var pn = L.panes[p];
      if (pn.line) continue;
      ctx.fillStyle = K.faint;
      ctx.fillText(line, pn.hx, y);
      ctx.fillText((L.panes.length > 1 && L.mode === 'side' ? pn.tag + ' · ' : '') + ENC_NAMES[S.prefs.enc], pn.tx, y);
      if (S.doc && S.size) { ctx.fillStyle = K.accent; ctx.fillText(S.C.HEX2[col], pn.hx + L.hc[col] * cw, y); }
    }
  }
  function drawRow(row, y, sel) {
    var L = S.L, ctx = S.ctx, K = S.K, off0 = row * L.bpr, curRow = S.size && Math.floor(S.cur / L.bpr) === row;
    if (curRow) { ctx.fillStyle = K.rowTint; ctx.fillRect(0, y, L.W, L.rowH - (L.lines > 1 ? 7 : 0)); }
    ctx.fillStyle = curRow ? K.muted : K.faint;
    ctx.fillText(fmtOff(off0), L.padL, y + L.lineH / 2 + 0.5);
    for (var pi = 0; pi < L.panes.length; pi++) {
      var p = L.panes[pi];
      drawPane(p, pi, off0, y + p.line * (L.lineH + L.lineGap), sel, curRow);
    }
  }
  function drawPane(p, pi, off0, ly, sel, curRow) {
    var L = S.L, ctx = S.ctx, K = S.K, C = S.C, cw = L.cw, lh = L.lineH, bpr = L.bpr, d = p.doc, ty = ly + lh / 2 + 0.5;
    if (L.mode === 'stack') { ctx.fillStyle = pi ? K.muted : K.faint; ctx.fillText(p.tag, L.tagX, ty); }
    var n = Math.min(bpr, d.size - off0);
    if (n <= 0) {
      if (off0 === d.size || (off0 < d.size + bpr && off0 > d.size - bpr)) { ctx.fillStyle = K.faint; ctx.fillText('— end of file', p.hx, ty); }
      return;
    }
    var other = L.panes.length > 1 ? L.panes[1 - pi].doc : null;
    var Bt = S.rowB, Ot = S.rowO, bg = S.rowBg, i, o, c;
    for (i = 0; i < n; i++) Bt[i] = d.cache.byteSync(off0 + i);
    if (other) for (i = 0; i < n; i++) Ot[i] = off0 + i < other.size ? other.cache.byteSync(off0 + i) : -2;
    var hl = S.hl;
    for (i = 0; i < n; i++) {
      o = off0 + i; c = 0;
      if (sel && o >= sel[0] && o <= sel[1]) c = 1;
      else if (hl && o >= hl[0] && o < hl[1]) c = 5;
      else if (other && (Ot[i] === -2 || (Ot[i] >= 0 && Bt[i] >= 0 && Ot[i] !== Bt[i]))) c = 4;
      bg[i] = c;
    }
    if (pi === 0 && S.search.count) markHits(off0, n, bg);
    // backgrounds, merged into runs
    for (i = 0; i < n;) {
      c = bg[i];
      if (!c) { i++; continue; }
      var j = i;
      while (j + 1 < n && bg[j + 1] === c) j++;
      ctx.fillStyle = K.bg[c];
      var x1 = p.hx + L.hc[i] * cw - cw * 0.3, x2 = p.hx + (L.hc[j] + 2) * cw + cw * 0.3;
      ctx.fillRect(x1, ly + 1, x2 - x1, lh - 2);
      ctx.fillRect(p.tx + i * cw, ly + 1, (j - i + 1) * cw, lh - 2);
      i = j + 1;
    }
    // hex digits, one string per byte class
    var bufs = S.bufs, used = S.used, HL = L.hexLen, colors = S.prefs.colors, CLS = C.CLS, HEX2 = C.HEX2, k, s, arr, z, pos;
    used.fill(0);
    for (i = 0; i < n; i++) {
      var b = Bt[i];
      if (b < 0) { k = 5; s = '··'; } else { k = colors ? CLS[b] : 1; s = HEX2[b]; }
      arr = bufs[k];
      if (!used[k]) { used[k] = 1; for (z = 0; z < HL; z++) arr[z] = ' '; }
      pos = L.hc[i]; arr[pos] = s[0]; arr[pos + 1] = s[1];
    }
    for (k = 0; k < 6; k++) if (used[k]) { ctx.fillStyle = K.cls[k]; ctx.fillText(bufs[k].join(''), p.hx, ty); }
    // text column
    var tc = S.tc, tb = S.tbufs, tu = S.tused, singles = null;
    C.textCells(d.get, off0, n, S.prefs.enc, tc);
    tu.fill(0);
    for (i = 0; i < n; i++) {
      var kd = tc.kd[i];
      if (kd === 0) {
        var ch = tc.ch[i];
        if (ch.length === 1 && ch.charCodeAt(0) < 0x7f) k = 1;
        else { (singles || (singles = [])).push(i, ch); continue; }
      } else if (kd === 1) { ch = '.'; k = colors && Bt[i] >= 0 ? CLS[Bt[i]] : 0; if (k === 1) k = 4; }
      else continue;
      arr = tb[k];
      if (!tu[k]) { tu[k] = 1; for (z = 0; z < bpr; z++) arr[z] = ' '; }
      arr[i] = ch;
    }
    // joined with a zero-width non-joiner: the app's mono font has coding
    // ligatures (“<=>” would draw as one arrow), and bytes are not code
    for (k = 0; k < 6; k++) if (tu[k]) { ctx.fillStyle = K.cls[k]; ctx.fillText(tb[k].join('\u200C'), p.tx, ty); }
    if (singles) {
      ctx.fillStyle = K.text;
      for (z = 0; z < singles.length; z += 2) {
        i = singles[z];
        ctx.fillText(singles[z + 1], p.tx + i * cw, ty, cw * (i + 1 < n && tc.kd[i + 1] === 2 ? 2 : 1.2));
      }
    }
    // cursor
    var ci = S.cur - off0;
    if (curRow && ci >= 0 && ci < n) {
      var hx = p.hx + L.hc[ci] * cw, tx = p.tx + ci * cw;
      ctx.fillStyle = K.curFill;
      if (S.area === 'hex') ctx.fillRect(tx, ly + 1, cw, lh - 2); else ctx.fillRect(hx - cw * 0.3, ly + 1, cw * 2.6, lh - 2);
      ctx.strokeStyle = S.focused ? K.accent : K.muted;
      ctx.lineWidth = 1.5;
      if (S.area === 'hex') ctx.strokeRect(hx - cw * 0.3 + 0.75, ly + 1.75, cw * 2.6 - 1.5, lh - 3.5);
      else ctx.strokeRect(tx - 0.25, ly + 1.75, cw + 0.5, lh - 3.5);
    }
  }
  function markHits(off0, n, bg) {
    var s = S.search, len = s.len, offs = s.offs, cnt = s.count, end = off0 + n;
    for (var k = S.C.lowerBound(offs, cnt, off0 - len + 1); k < cnt; k++) {
      var o = offs[k];
      if (o >= end) break;
      var a = Math.max(o, off0) - off0, b = Math.min(o + len, end) - off0, code = k === s.cur ? 3 : 2;
      for (var i = a; i < b; i++) if (bg[i] === 0 || bg[i] === 4 || (code === 3 && bg[i] === 2)) bg[i] = code;
    }
  }
  function updateThumb() {
    var L = S.L, th = S.el.thumb, trackH = S.el.sb.clientHeight;
    if (!L || !S.doc || L.rows * L.rowH <= L.viewH || !trackH) { if (!th.hidden) th.hidden = true; return; }
    if (th.hidden) th.hidden = false;
    var tH = Math.max(coarse() ? 40 : 24, Math.round(trackH * L.viewH / (L.rows * L.rowH)));
    var top = Math.round((trackH - tH) * (L.maxTop ? S.topPx / L.maxTop : 0));
    if (S.thH !== tH) { S.thH = tH; th.style.height = tH + 'px'; }
    if (S.thT !== top) { S.thT = top; th.style.transform = 'translateY(' + top + 'px)'; }
  }
  function drawMarks() {
    var cv = S.el.marks, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(3, win().devicePixelRatio || 1);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr)) cv.width = Math.round(w * dpr);
    if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var size = S.size;
    if (!size) return;
    var hits = new Uint8Array(Math.ceil(h)), i;
    var s = S.search;
    if (s && s.count) {
      for (i = 0; i < s.count; i++) hits[Math.min(hits.length - 1, Math.floor(s.offs[i] / size * h))] = 1;
      ctx.fillStyle = S.K.markHit;
      for (i = 0; i < hits.length; i++) if (hits[i]) ctx.fillRect(1, i, w - 2, 2);
    }
    var D = S.diff;
    if (D && D.res && D.res.ranges.length) {
      hits.fill(0);
      var rg = D.res.ranges;
      for (i = 0; i < rg.length; i += 2) {
        var a = Math.floor(rg[i] / size * h), b = Math.floor((rg[i + 1] - 1) / size * h);
        for (var y = a; y <= b && y < hits.length; y++) hits[y] = 1;
      }
      if (D.res.tail) for (y = Math.floor(D.res.tail.start / size * h); y < hits.length; y++) hits[y] = 1;
      ctx.fillStyle = S.K.markDiff;
      ctx.globalAlpha = 0.7;
      for (i = 0; i < hits.length; i++) if (hits[i]) ctx.fillRect(w / 2, i, w / 2 - 1, 2);
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- hit testing and selection
  function hit(x, y, snap) {
    var L = S.L;
    if (!L || !L.rows || !S.doc) return null;
    var total = L.rows * L.rowH, yy = y - L.headH + S.topPx;
    if (snap) yy = clamp(yy, 0, total - 1);
    else if (y < L.headH || yy < 0 || yy >= total) return null;
    var row = Math.floor(yy / L.rowH), within = yy - row * L.rowH;
    var line = L.lines > 1 && within >= L.lineH + L.lineGap / 2 ? 1 : 0, cw = L.cw, best = null;
    for (var pi = 0; pi < L.panes.length && !best; pi++) {
      var p = L.panes[pi];
      if (L.lines > 1 && p.line !== line) continue;
      if (x >= p.hx - cw && x < p.hx + L.hexW + cw) {
        var rel = (x - p.hx) / cw, bi = 0, bd = 1e9;
        for (var k = 0; k < L.bpr; k++) { var dd = Math.abs(rel - (L.hc[k] + 1)); if (dd < bd) { bd = dd; bi = k; } }
        best = { i: bi, area: 'hex' };
      } else if (x >= p.tx - cw * 0.5 && x < p.tx + (L.bpr + 1) * cw) best = { i: clamp(Math.floor((x - p.tx) / cw), 0, L.bpr - 1), area: 'text' };
    }
    if (!best) {
      if (!snap) return null;
      best = { i: x < L.panes[0].hx ? 0 : L.bpr - 1, area: S.area };
    }
    var off = row * L.bpr + best.i, max = S.size - 1;
    if (off > max) { if (!snap && row * L.bpr > max) return null; off = max; }
    return { off: off, area: best.area };
  }
  function cursorChanged() {
    S.sideDirty = true;
    if (S.tree) S.tree.sel = null;
    invalidate();
  }
  function moveTo(off, extend) {
    if (!S.size) return;
    off = clamp(off, 0, S.size - 1);
    if (extend) { if (S.anc < 0) S.anc = S.cur; } else S.anc = -1;
    S.cur = off;
    ensureVisible(off, false);
    cursorChanged();
  }
  function selectRange(a, b, center) {
    if (!S.size) return;
    a = clamp(a, 0, S.size - 1); b = clamp(b, 0, S.size - 1);
    S.anc = b; S.cur = a;
    ensureVisible(a, center !== false);
    cursorChanged();
  }
  function clearSel() { if (S.anc >= 0) { S.anc = -1; cursorChanged(); } }
  function extendTo(x, y) {
    var h = hit(x, y, true);
    if (!h) return;
    if (h.off !== S.cur) { S.cur = h.off; cursorChanged(); }
    var L = S.L;
    S.auto = y < L.headH + 4 ? -Math.min(3, (L.headH + 4 - y) / 30 + 0.2) : y > L.H - 4 ? Math.min(3, (y - L.H + 4) / 30 + 0.2) : 0;
    if (S.auto) invalidate();
  }
  function selectRun(off) {
    // double-click: the run of printable text around the byte, else its group
    var d = S.doc, c = d.cache, b = c.byteSync(off), L = S.L;
    if (b >= 0x20 && b < 0x7f) {
      var a = off, e = off, lim = 4096, x;
      while (a > 0 && lim-- > 0 && (x = c.byteSync(a - 1)) >= 0x20 && x < 0x7f) a--;
      lim = 4096;
      while (e < d.size - 1 && lim-- > 0 && (x = c.byteSync(e + 1)) >= 0x20 && x < 0x7f) e++;
      selectRange(a, e, false);
      return;
    }
    var g = Math.max(L.g, 1), s0 = off - off % g;
    selectRange(s0, Math.min(S.size - 1, s0 + g - 1), false);
  }

  // ---------------------------------------------------------------- status bar
  function setText(el, t) { if (el.__t !== t) { el.__t = t; el.textContent = t; } }
  function setHtml(el, t) { if (el.__h !== t) { el.__h = t; el.innerHTML = t; } }
  function offStr(o) { return '0x' + S.C.hexN(o, S.L ? Math.min(S.L.offDig, 16) : 8); }
  function updateStatus() {
    var d = S.doc, E = S.el;
    E.stOffW.hidden = !d; E.stSelW.hidden = !d;
    if (!d) { setText(E.stX, ''); return; }
    var C = S.C;
    setHtml(E.stOff, S.size ? esc(offStr(S.cur)) + ' <i class="hx-sub">' + C.fmtInt(S.cur) + '</i>' : '—');
    var sel = selRange();
    setHtml(E.stSel, sel ? esc(C.fmtInt(sel[1] - sel[0] + 1)) + ' B <i class="hx-sub">' + esc('0x' + C.hexN(sel[0]) + '–0x' + C.hexN(sel[1])) + '</i>' : '<i>none</i>');
    var x = '';
    if (S.docB && S.diff) {
      var D = S.diff;
      x = D.running ? 'Comparing… ' + Math.round(D.f * 100) + '%' : D.res ? (D.res.same ? 'Files are identical' : C.plural(D.res.count, 'difference') + (D.res.tail ? ' + size' : '')) : '';
    } else if (S.search && S.search.running) x = 'Searching… ' + Math.round(S.search.f * 100) + '%';
    else if (d.type) x = d.type.name;
    setText(E.stX, x);
  }

  // ---------------------------------------------------------------- top bar, empty state, popovers
  function chipHtml(d, label) {
    if (!d) return '<span class="hx-fname">Open a file</span><span class="hx-caret">▾</span>';
    var t = d.type, cat = t ? t.cat : 'data', badge = t ? (t.id === 'bin' ? 'BIN' : t.id === 'empty' ? '∅' : (t.ext || t.id)) : '…';
    return (label ? '<span class="hx-micro">' + label + '</span>' : '') +
      '<span class="hx-badge hx-cat-' + esc(cat) + '" title="' + esc(t ? t.name : 'Detecting…') + '">' + esc(badge) + '</span>' +
      '<span class="hx-fname">' + esc(d.name) + '</span><span class="hx-fsize">' + esc(S.C.fmtSize(d.size)) + '</span><span class="hx-caret">▾</span>';
  }
  function updateBar() {
    var E = S.el, d = S.doc;
    E.fileA.innerHTML = chipHtml(d, S.docB ? 'A' : '');
    E.fileA.title = d ? d.name + ' · ' + S.C.fmtInt(d.size) + ' bytes' + (d.type ? ' · ' + d.type.name : '') : 'Open a file';
    E.vs.hidden = !S.docB; E.fileB.hidden = !S.docB;
    if (S.docB) { E.fileB.innerHTML = chipHtml(S.docB, 'B'); E.fileB.title = S.docB.name + ' · ' + S.C.fmtInt(S.docB.size) + ' bytes'; }
    S.root.querySelectorAll('[data-need="doc"]').forEach(function (b) { b.disabled = !d; });
    E.side.hidden = !d;
    if (!d) E.thumb.hidden = true;
  }
  function samplesHtml() {
    return S.C.SAMPLES.map(function (s) { return '<button type="button" class="hx-chip" data-act="sample" data-id="' + s[0] + '">' + esc(s[1]) + '</button>'; }).join('');
  }
  function updateEmpty() {
    var E = S.el;
    E.empty.hidden = !!S.doc;
    if (S.doc) return;
    var hasNote = !!(Cade.files || noteText().indexOf('![img:') >= 0);
    E.empty.innerHTML =
      '<h3>Open a file to see its bytes</h3>' +
      '<p>Hex and text side by side, with the file type, its headers and a data inspector. Files are only read here: nothing is changed or uploaded.</p>' +
      '<div class="hx-row"><button type="button" class="hx-btn primary" data-act="open">Choose a file</button>' +
      (hasNote ? '<button type="button" class="hx-btn" data-act="note">From this note</button>' : '') + '</div>' +
      '<div class="hx-ghost" aria-hidden="true">00000000  <b>48 65 78</b> 20 <i>E2 9C 93</i> 0A 00 00  <b>Hex</b> ...</div>' +
      '<p>Drop a file here or paste one. Big files are fine: only the part on screen is read. Drop two files to compare them.</p>' +
      '<div class="hx-micro">Or try a sample</div><div class="hx-row">' + samplesHtml() + '</div>';
  }
  function showLoading(msg) { S.el.loading.textContent = msg; clearTimeout(S.loadT); S.loadT = setTimeout(function () { if (S) S.el.loading.hidden = false; }, 150); }
  function hideLoading() { if (!S) return; clearTimeout(S.loadT); S.el.loading.hidden = true; }

  function closePops() {
    if (!S || !S.pop) return;
    var p = S.pop;
    S.pop = null;
    p.el.remove();
    if (p.anchor) { p.anchor.setAttribute('aria-expanded', 'false'); if (p.restore) { try { p.anchor.focus({ preventScroll: true }); } catch (e) { /* gone */ } } }
  }
  function openPop(kind, anchor) {
    var was = S.pop && S.pop.kind === kind && S.pop.anchor === anchor;
    closePops();
    if (was) return;
    var pop = document.createElement('div');
    pop.className = 'hx-pop';
    pop.setAttribute('role', kind === 'view' ? 'dialog' : 'menu');
    pop.innerHTML = kind === 'file' ? fileMenuHtml(anchor) : kind === 'view' ? viewHtml() : noteHtml();
    S.root.appendChild(pop);
    var rr = S.root.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    var left = ar.left - rr.left, top = ar.bottom - rr.top + 4;
    if (left + pop.offsetWidth > rr.width - 8) left = rr.width - 8 - pop.offsetWidth;
    pop.style.left = Math.max(8, left) + 'px';
    pop.style.top = top + 'px';
    S.pop = { el: pop, kind: kind, anchor: anchor, restore: true };
    anchor.setAttribute('aria-expanded', 'true');
    var f = pop.querySelector('button:not(:disabled)');
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  }
  function fileMenuHtml(anchor) {
    var d = S.doc, isB = anchor === S.el.fileB, notes = !!(Cade.files || noteText().indexOf('![img:') >= 0);
    var h = '<button type="button" class="hx-mi" role="menuitem" data-act="open">Open a file…<span class="hx-k">Ctrl+O</span></button>';
    if (notes) h += '<button type="button" class="hx-mi" role="menuitem" data-act="note">From this note…</button>';
    if (d) h += '<button type="button" class="hx-mi" role="menuitem" data-act="compare">' + (S.docB ? 'Compare with a different file…' : 'Compare with another file…') + '</button>';
    if (S.docB) h += '<button type="button" class="hx-mi" role="menuitem" data-act="d-swap">Swap A and B</button><button type="button" class="hx-mi" role="menuitem" data-act="d-stop">Stop comparing</button>';
    if (d && !isB) h += '<button type="button" class="hx-mi" role="menuitem" data-act="close-file">Close file</button>';
    h += '<div class="hx-msep"></div><div class="hx-mlab hx-micro">Try a sample</div><div class="hx-chips">' + samplesHtml() + '</div>';
    return h;
  }
  function seg(act, opts, cur, label, key) {
    return '<div class="hx-seg" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      var onp = String(o[0]) === String(cur);
      return '<button type="button" class="' + (onp ? 'on' : '') + '" aria-pressed="' + onp + '" data-act="' + act + '"' + (key ? ' data-k="' + key + '"' : '') + ' data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function viewHtml() {
    var p = S.prefs, K = S.K;
    var sw = function (c) { return '<i style="background:' + c + '"></i>'; };
    return '<div class="hx-opt"><span class="hx-micro">Bytes per row</span>' + seg('pref', [['auto', 'Auto'], [8, '8'], [16, '16'], [32, '32']], p.bpr, 'Bytes per row', 'bpr') + '</div>' +
      '<div class="hx-opt"><span class="hx-micro">Group</span>' + seg('pref', [[1, '1'], [2, '2'], [4, '4'], [8, '8']], p.group, 'Group bytes', 'group') + '</div>' +
      '<div class="hx-opt"><span class="hx-micro">Offsets</span>' + seg('pref', [[16, 'Hex'], [10, 'Decimal']], p.base, 'Offsets', 'base') + '</div>' +
      '<div class="hx-opt"><span class="hx-micro">Text</span>' + seg('pref', [['ascii', 'ASCII'], ['latin1', 'Latin-1'], ['utf8', 'UTF-8']], p.enc, 'Text column', 'enc') + '</div>' +
      '<div class="hx-opt"><span class="hx-micro">Byte colors</span>' + seg('pref', [['1', 'On'], ['0', 'Off']], p.colors ? '1' : '0', 'Byte colors', 'colors') + '</div>' +
      '<div class="hx-legend">' + ['Zero', 'Text', 'Whitespace', 'Control', 'High (80–FF)'].map(function (n, i) { return '<span>' + sw(K.cls[i]) + esc(n) + '</span>'; }).join('') + '</div>';
  }
  function noteHtml() {
    var items = S.noteItems = noteItems();
    var title = S.pick === 'compare' ? 'Compare with a file from this note' : 'Files and images in this note';
    if (!items.length) return '<div class="hx-mlab hx-micro">' + title + '</div><div class="hx-note" style="padding:4px 10px 8px;max-width:280px">This note has no attached files or images yet. Attach one with Upload File, or paste an image, then open it here.</div>';
    return '<div class="hx-mlab hx-micro">' + title + '</div>' + items.map(function (it, i) {
      return '<button type="button" class="hx-mi hx-nitem" role="menuitem" data-act="note-item" data-i="' + i + '"><span>' + (it.kind === 'img' ? '🖼' : '📎') + '</span><span class="hx-fname">' + esc(it.name) + '</span>' +
        (it.size != null ? '<span class="hx-fsize">' + esc(S.C.fmtSize(it.size)) + '</span>' : '') + '</button>';
    }).join('');
  }
  function setPref(k, v) {
    if (k === 'bpr') v = v === 'auto' ? 'auto' : +v;
    else if (k === 'group' || k === 'base') v = +v;
    else if (k === 'colors') v = v === '1';
    S.prefs[k] = v;
    savePrefs();
    if (k === 'bpr' || k === 'group' || k === 'base') layout();
    if (S.pop && S.pop.kind === 'view') {
      var focusK = k, el = S.pop.el;
      el.innerHTML = viewHtml();
      var b = el.querySelector('[data-k="' + focusK + '"].on');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
    }
    invalidate();
  }

  // ---------------------------------------------------------------- go to
  function showGoto() {
    if (!S.doc) return;
    closePops();
    var g = S.el.goto;
    g.hidden = false;
    S.el.gerr.hidden = true;
    S.el.gq.classList.remove('bad');
    S.el.gq.placeholder = S.prefs.base === 16 ? 'Offset, like 1F40 or #8000' : 'Offset, like 8000 or 0x1F40';
    S.el.ghelp.innerHTML = (S.prefs.base === 16 ? 'Hex by default, <b>#</b> for decimal' : 'Decimal by default, <b>0x</b> for hex') + ' · <b>+</b>/<b>−</b> moves · <b>50%</b> · <b>end</b> · <b>10..20</b> selects';
    S.el.gq.select();
    try { S.el.gq.focus({ preventScroll: true }); } catch (e) { /* fine */ }
  }
  function hideGoto(refocus) {
    if (!S || S.el.goto.hidden) return;
    S.el.goto.hidden = true;
    if (refocus) { try { S.el.cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  }
  function doGoto() {
    var q = S.el.gq.value, r;
    try { r = S.C.parseGoto(q, { cur: S.cur, size: S.size, base: S.prefs.base }); }
    catch (e) { S.el.gerr.textContent = e.message; S.el.gerr.hidden = false; S.el.gq.classList.add('bad'); return; }
    hideGoto(true);
    if (r.start != null) { selectRange(r.start, r.end, true); S.cur = r.start; S.anc = r.end; }
    else { S.anc = -1; S.cur = r.off; ensureVisible(r.off, true); cursorChanged(); }
  }

  // ---------------------------------------------------------------- side panel
  function renderTabs() {
    var tabs = [['inspect', 'Inspect'], ['structure', 'Structure'], ['search', 'Search'], ['tools', 'Tools']];
    if (S.docB) tabs.push(['diff', 'Diff']);
    if (S.prefs.tab === 'diff' && !S.docB) S.prefs.tab = 'inspect';
    var h = tabs.map(function (t) {
      var onp = S.prefs.tab === t[0] && !(S.narrow && S.prefs.sideMin);
      return '<button type="button" class="hx-tab' + (onp ? ' on' : '') + '" role="tab" aria-selected="' + onp + '" data-act="tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    if (S.narrow) h += '<button type="button" class="hx-tab collapse" data-act="side-min" aria-label="' + (S.prefs.sideMin ? 'Show the side panel' : 'Hide the side panel') + '">' + (S.prefs.sideMin ? '▴' : '▾') + '</button>';
    S.el.tabs.innerHTML = h;
    var on = S.el.tabs.querySelector('.hx-tab.on');
    if (on && on.scrollIntoView && S.el.tabs.scrollWidth > S.el.tabs.clientWidth) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* fine */ } }
    syncSideMin();
  }
  function setTab(t) {
    var same = S.prefs.tab === t;
    S.prefs.tab = t;
    if (S.narrow && S.prefs.sideMin) S.prefs.sideMin = false;
    else if (S.narrow && same) S.prefs.sideMin = true;
    savePrefs();
    renderTabs();
    if (!same || !S.prefs.sideMin) renderSide();
  }
  function renderSide() {
    if (!S.doc) { S.el.pane.innerHTML = ''; return; }
    S.ins = null;
    var t = S.prefs.tab;
    if (t === 'inspect') renderInspect();
    else if (t === 'structure') renderStructure();
    else if (t === 'search') renderSearch();
    else if (t === 'tools') renderTools();
    else if (t === 'diff') renderDiff();
    S.el.pane.scrollTop = 0;
    S.sideDirty = true;
    invalidate();
  }
  function updateSide() {
    if (!S.doc) return;
    var t = S.prefs.tab;
    if (t === 'inspect') updateInspect();
    else if (t === 'structure') updateStructure();
    else if (t === 'search') updateSearch();
    else if (t === 'tools') updateTools();
    else if (t === 'diff') updateDiff();
  }

  // ---- inspect
  var INSP = [['i8', 'Int8'], ['i16', 'Int16'], ['i32', 'Int32'], ['i64', 'Int64'], ['f16', 'Float16'], ['f32', 'Float32'], ['f64', 'Float64'], ['bin', 'Binary'],
    ['utf8', 'UTF-8'], ['utf16', 'UTF-16'], ['unix', 'Unix time'], ['unixms', 'Unix ms'], ['filetime', 'FILETIME'], ['dos', 'DOS time'], ['uleb', 'ULEB128'], ['sleb', 'SLEB128'], ['guid', 'GUID']];
  function renderInspect() {
    var le = S.prefs.le;
    S.el.pane.innerHTML =
      '<div class="hx-sech"><span class="hx-micro">At the cursor</span>' + seg('le', [['1', 'LE'], ['0', 'BE']], le ? '1' : '0', 'Byte order') + '</div>' +
      '<div class="hx-here" data-ri="here"></div>' +
      '<div class="hx-kv" data-ri="kv">' + INSP.map(function (r) {
        return '<div class="hx-ir" data-act="irow" data-id="' + r[0] + '"><span class="hx-il">' + r[1] + '</span><span class="hx-iv">—</span></div>';
      }).join('') + '</div>' +
      '<p class="hx-note" style="margin:10px 0 0">' + (le ? 'Little-endian: the first byte is the lowest.' : 'Big-endian: the first byte is the highest.') + ' Tap a value to copy it.</p>';
    var pane = S.el.pane, ins = { here: pane.querySelector('[data-ri="here"]'), v: {}, row: {}, n: {}, val: {} };
    pane.querySelectorAll('.hx-ir').forEach(function (r) { var id = r.getAttribute('data-id'); ins.row[id] = r; ins.v[id] = r.querySelector('.hx-iv'); });
    S.ins = ins;
    S.inspKey = '';
  }
  function fieldPath(off) {
    var p = S.doc.parse;
    if (!p || !p.nodes) return null;
    var path = [], ns = p.nodes, depth = 0, best = null;
    while (ns && depth++ < 12) {
      var hitN = null;
      for (var i = 0; i < ns.length; i++) { var n = ns[i]; if (n.len > 0 && off >= n.off && off < n.off + n.len) { hitN = n; break; } }
      if (!hitN) break;
      path.push(hitN.name); best = hitN; ns = hitN.kids;
    }
    return best ? { path: path, node: best } : null;
  }
  function updateInspect() {
    var ins = S.ins, d = S.doc;
    if (!ins || !d) return;
    var cur = S.cur, n = Math.max(0, Math.min(16, d.size - cur)), b = n ? d.cache.sliceSync(cur, n) : new Uint8Array(0);
    var key = cur + ':' + S.prefs.le + ':' + (b ? b.length : -1) + ':' + (d.parse ? 1 : 0);
    if (key === S.inspKey) return;
    S.inspKey = key;
    if (!b) {
      d.cache.read(cur, n).then(function () { if (S) { S.inspKey = ''; S.sideDirty = true; invalidate(); } });
      setHtml(ins.here, 'Reading…');
      return;
    }
    var C = S.C, rows = C.inspect(b, S.prefs.le);
    rows.forEach(function (r) {
      var el = ins.v[r.id];
      if (!el) return;
      var a = r.a, bb = r.b;
      if (/^i(8|16|32|64)$/.test(r.id)) bb = bb && bb !== a ? 'unsigned ' + bb : '';
      else if (r.id === 'unix' || r.id === 'unixms' || r.id === 'filetime' || r.id === 'dos') bb = '';
      setHtml(el, esc(a) + (bb ? '<i>' + esc(bb) + '</i>' : ''));
      ins.row[r.id].classList.toggle('na', a === '—');
      ins.n[r.id] = a === '—' ? 0 : r.n; ins.val[r.id] = a;
    });
    var h;
    if (!b.length) h = cur >= d.size && S.docB ? 'Past the end of file A' : 'No byte here';
    else {
      var x = b[0];
      h = '<b>0x' + C.HEX2[x] + '</b> · ' + x + ' · ' + C.CLASS_NAMES[C.CLS[x]].toLowerCase() + (x >= 0x20 && x < 0x7f ? ' “' + esc(String.fromCharCode(x)) + '”' : '');
      var f = fieldPath(cur);
      if (f) h += '<br>In <b>' + esc(f.path.join(' › ')) + '</b>' + (f.node.val ? ': ' + esc(C.clean(f.node.val, 80)) : '');
    }
    setHtml(ins.here, h);
  }

  // ---- structure
  function typeHeader(d) {
    var t = d.type, C = S.C;
    if (!t) return '<div class="hx-note">Detecting the file type…</div>';
    var p = d.parse, sum = p && p.summary ? p.summary : '';
    return '<div class="hx-type"><span class="hx-badge hx-cat-' + esc(t.cat) + '">' + esc(t.id === 'bin' ? 'BIN' : t.ext || t.id) + '</span><div style="min-width:0">' +
      '<div class="hx-tn">' + esc(t.name) + '</div><div class="hx-tm">' + esc([t.mime, C.fmtSize(d.size) + (d.size >= 1024 ? ' (' + C.fmtInt(d.size) + ' B)' : '')].filter(Boolean).join(' · ')) + '</div>' +
      (sum ? '<div class="hx-tm" style="color:var(--text)">' + esc(sum) + '</div>' : '') + '</div></div>';
  }
  function renderStructure() {
    var d = S.doc, p = d.parse, h = typeHeader(d);
    if (d.type && d.parsing) h += '<div class="hx-note">Reading the structure…</div>';
    else if (p && p.none) h += '<div class="hx-note">No structure reader for this type. The inspector, search and tools work on any file.<br><br>Readers: ' + READERS + '.</div>';
    else if (p) {
      var warns = 0;
      (function cnt(ns) { ns.forEach(function (n) { if (n.kind === 'warn') warns++; if (n.kids) cnt(n.kids); }); })(p.nodes);
      if (p.error) h += '<div class="hx-err" style="margin-bottom:8px">' + esc(p.error) + '</div>';
      h += '<div class="hx-sech"><span class="hx-micro">' + esc(S.C.plural(p.count, 'field')) + (warns ? ' · ' + esc(S.C.plural(warns, 'warning')) : '') + '</span>' +
        '<button type="button" class="hx-btn quiet" data-act="tree-all">' + (S.tree && S.tree.open.size > 1 ? 'Collapse all' : 'Expand all') + '</button></div>' +
        '<div class="hx-tree" data-ri="tree" role="tree" aria-label="File structure"></div>' +
        '<p class="hx-note" style="margin:8px 0 0">Tap a field to select its bytes.</p>';
    }
    S.el.pane.innerHTML = h;
    if (p && !p.none) renderTree();
  }
  function renderTree() {
    var el = S.el.pane.querySelector('[data-ri="tree"]'), d = S.doc;
    if (!el || !d.parse) return;
    if (!S.tree) S.tree = { open: new Set(), limit: 300, sel: null, rows: [] };
    var T = S.tree, rows = [], lim = T.limit, more = false;
    (function walk(ns, depth) {
      for (var i = 0; i < ns.length; i++) {
        if (rows.length >= lim) { more = true; return; }
        var n = ns[i];
        rows.push([n, depth]);
        if (n.kids && T.open.has(n)) walk(n.kids, depth + 1);
      }
    })(d.parse.nodes, 0);
    T.rows = rows;
    var C = S.C;
    el.innerHTML = rows.map(function (r, i) {
      var n = r[0], kids = !!(n.kids && n.kids.length), op = kids && T.open.has(n);
      return '<div class="hx-tr' + (kids ? ' grp' : '') + (n.kind === 'warn' ? ' warn' : '') + (T.sel === n ? ' sel' : '') + '" style="--d:' + r[1] + '" data-act="tree" data-i="' + i + '" role="treeitem"' + (kids ? ' aria-expanded="' + op + '"' : '') + '>' +
        '<span class="hx-tw" data-act="twist" data-i="' + i + '">' + (kids ? (op ? '▾' : '▸') : '') + '</span>' +
        '<span class="hx-tk">' + esc(n.name) + '</span><span class="hx-tv">' + esc(n.val) + '</span><span class="hx-to">' + esc(C.h0x(n.off)) + '</span></div>';
    }).join('') + (more ? '<button type="button" class="hx-btn quiet hx-more" data-act="tree-more">Show more</button>' : '');
  }
  function updateStructure() { /* static until the parse or the tree changes */ }
  function selectNode(n) {
    if (n.len > 0) {
      S.anc = Math.min(S.size - 1, n.off + n.len - 1);
      S.cur = Math.min(S.size - 1, n.off);
    } else { S.anc = -1; S.cur = clamp(n.off, 0, Math.max(0, S.size - 1)); }
    ensureVisible(S.cur, true);
    S.sideDirty = true;
    invalidate();
  }
  function setAllOpen(open) {
    var T = S.tree, n = 0;
    T.open = new Set();
    if (open) (function walk(ns, depth) { ns.forEach(function (x) { if (x.kids && n < 3000 && depth < 6) { T.open.add(x); n++; walk(x.kids, depth + 1); } }); })(S.doc.parse.nodes, 0);
    renderStructure();
  }

  // ---- search
  var S_HELP = {
    hex: 'Bytes in hex. <b>??</b> matches any byte, <b>4?</b> any byte from 40 to 4F.',
    text: 'Finds the text as bytes in the chosen encoding.',
    num: 'Finds a number as it’s stored in a 1–8 byte field.',
  };
  var S_PH = { hex: '4D 5A ?? 00', text: 'Text to find', num: 'A number, like 1024 or -1' };
  function renderSearch() {
    var p = S.prefs, kind = p.sKind, h = '<div class="hx-sform">' + seg('s-kind', [['hex', 'Hex'], ['text', 'Text'], ['num', 'Number']], kind, 'Search for') +
      '<input class="hx-input" data-ri="sq" type="text" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Search for" placeholder="' + esc(S_PH[kind]) + '">';
    if (kind === 'text') {
      h += '<div class="hx-row"><select class="hx-select" data-ch="s-enc" aria-label="Encoding">' +
        [['utf8', 'UTF-8'], ['utf16le', 'UTF-16 LE'], ['utf16be', 'UTF-16 BE'], ['latin1', 'Latin-1']].map(function (o) { return '<option value="' + o[0] + '"' + (p.sEnc === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select>' + seg('s-case', [['0', 'Any case'], ['1', 'Match case']], p.sCase ? '1' : '0', 'Letter case') + '</div>';
    } else if (kind === 'num') {
      h += '<div class="hx-row"><select class="hx-select" data-ch="s-type" aria-label="Number type">' +
        [['i8', 'int8'], ['u8', 'uint8'], ['i16', 'int16'], ['u16', 'uint16'], ['i32', 'int32'], ['u32', 'uint32'], ['i64', 'int64'], ['u64', 'uint64'], ['f32', 'float32'], ['f64', 'float64']].map(function (o) { return '<option value="' + o[0] + '"' + (p.sType === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select>' + seg('s-le', [['1', 'LE'], ['0', 'BE']], p.sLe ? '1' : '0', 'Byte order') + '</div>';
    }
    h += '<div class="hx-row"><button type="button" class="hx-btn primary" data-act="s-go">Find all</button>' +
      '<button type="button" class="hx-ib" data-act="s-prev" title="Previous match (Shift+F3)" aria-label="Previous match">‹</button>' +
      '<button type="button" class="hx-ib" data-act="s-next" title="Next match (F3)" aria-label="Next match">›</button>' +
      '<span class="hx-count" data-ri="scount" aria-live="polite"></span></div>' +
      '<div class="hx-prog" data-ri="sprog" hidden><i></i></div><div class="hx-err" data-ri="serr" hidden></div></div>' +
      '<div class="hx-res" data-ri="sres"></div>' +
      '<p class="hx-note" style="margin:10px 0 0">' + S_HELP[kind] + ' Enter finds; F3 steps through matches.</p>';
    S.el.pane.innerHTML = h;
    var q = S.el.pane.querySelector('[data-ri="sq"]');
    q.value = S.sq[kind] || '';
    if (kind === 'text') q.setAttribute('inputmode', 'text'); else if (kind === 'num') q.setAttribute('inputmode', 'text');
    S.search.shown = -2;
  }
  function searchInput() { return S.el.pane.querySelector('[data-ri="sq"]'); }
  function focusSearch() {
    if (S.prefs.tab !== 'search' || (S.narrow && S.prefs.sideMin)) setTab('search');
    var q = searchInput();
    if (q) { try { q.focus({ preventScroll: true }); q.select(); } catch (e) { /* fine */ } }
  }
  function resetSearch() {
    if (S.search && S.search.job) S.search.job.cancel();
    S.search = { offs: new Float64Array(256), count: 0, len: 0, cur: -1, running: false, done: false, capped: false, f: 0, err: '', key: '', atCur: -1, jump: false, shown: -2 };
    S.marksDirty = true;
  }
  function pushOffs(s, arr) {
    if (s.count + arr.length > s.offs.length) {
      var n = s.offs.length;
      while (n < s.count + arr.length) n *= 2;
      var g = new Float64Array(n);
      g.set(s.offs.subarray(0, s.count));
      s.offs = g;
    }
    for (var i = 0; i < arr.length; i++) s.offs[s.count++] = arr[i];
  }
  function runSearch() {
    var d = S.doc, q = searchInput();
    if (!d || !q) return;
    var kind = S.prefs.sKind, text = q.value, pat, p = S.prefs;
    S.sq[kind] = text;
    var errEl = S.el.pane.querySelector('[data-ri="serr"]');
    try { pat = S.C.buildPattern(kind, text, { enc: p.sEnc, matchCase: p.sCase, type: p.sType, le: p.sLe }); }
    catch (e) { errEl.textContent = e.message; errEl.hidden = false; q.classList.add('bad'); return; }
    errEl.hidden = true; q.classList.remove('bad');
    resetSearch();
    var s = S.search;
    s.key = kind + '|' + text + '|' + p.sEnc + p.sCase + p.sType + p.sLe; s.len = pat.len; s.running = true; s.jump = true; s.t0 = now(); s.desc = pat.desc;
    s.job = S.jobs.run({ kind: 'search', blob: d.blob, pattern: pat, limit: 1000000 }, function (f, part) {
      if (S.search !== s) return;
      s.f = f;
      if (part && part.length) { pushOffs(s, part); maybeJump(s); }
      S.marksDirty = true; S.sideDirty = true; invalidate();
    }, function () { s.count = 0; });
    s.job.promise.then(function (r) {
      if (!S || S.search !== s) return;
      s.running = false; s.done = true; s.capped = r.capped; s.ms = now() - s.t0;
      s.offs = r.offsets; s.count = r.count;
      maybeJump(s);
      S.marksDirty = true; S.sideDirty = true; invalidate();
    }, function (e) {
      if (!S || S.search !== s) return;
      s.running = false;
      if (!e || !e.cancelled) s.err = (e && e.message) || 'The search stopped';
      S.sideDirty = true; invalidate();
    });
    S.sideDirty = true; invalidate();
  }
  function maybeJump(s) {
    if (!s.jump || !s.count) return;
    var i = S.C.lowerBound(s.offs, s.count, S.cur);
    if (i >= s.count) { if (!s.done) return; i = 0; }
    s.jump = false;
    goMatch(i);
  }
  function goMatch(i) {
    var s = S.search, o = s.offs[i];
    s.cur = i;
    S.cur = o; S.anc = Math.min(S.size - 1, o + s.len - 1);
    s.atCur = o;
    ensureVisible(o, true);
    cursorChanged();
  }
  function stepMatch(dir) {
    var s = S.search;
    if (!s.count) {
      var q = searchInput();
      if (!s.running && q && q.value && s.key === '') runSearch();
      else if (!s.running && !s.done) focusSearch();
      return;
    }
    var i;
    if (s.cur >= 0 && S.cur === s.atCur) i = s.cur + dir;
    else i = dir > 0 ? S.C.upperBound(s.offs, s.count, S.cur) : S.C.lowerBound(s.offs, s.count, S.cur) - 1;
    if (i >= s.count) { if (s.running) { toast('Still searching…'); return; } i = 0; toast('Back to the first match', 'info', 1400); }
    if (i < 0) { i = s.count - 1; toast('Wrapped to the last match', 'info', 1400); }
    goMatch(i);
  }
  function updateSearch() {
    var pane = S.el.pane, s = S.search, C = S.C;
    var cnt = pane.querySelector('[data-ri="scount"]');
    if (!cnt) return;
    var prog = pane.querySelector('[data-ri="sprog"]'), err = pane.querySelector('[data-ri="serr"]');
    prog.hidden = !s.running;
    if (s.running) prog.firstChild.style.width = Math.round(s.f * 100) + '%';
    if (s.err) { err.textContent = s.err; err.hidden = false; }
    var t = '';
    if (s.running) t = C.plural(s.count, 'match', 'matches') + ' so far';
    else if (s.done) t = !s.count ? 'No matches' : (s.cur >= 0 ? C.fmtInt(s.cur + 1) + ' of ' : '') + C.plural(s.count, 'match', 'matches') + (s.capped ? ' (stopped at the limit)' : '');
    setText(cnt, t);
    if (s.running) { if (!prog.nextCancel) { /* the Find button doubles as Cancel */ } }
    var go = pane.querySelector('[data-act="s-go"], [data-act="s-cancel"]');
    if (go) { go.textContent = s.running ? 'Cancel' : 'Find all'; go.setAttribute('data-act', s.running ? 's-cancel' : 's-go'); go.classList.toggle('primary', !s.running); }
    // results list (rebuilt only when it changes)
    var key = s.count + ':' + s.cur + ':' + s.done;
    if (s.shown === key) return;
    s.shown = key;
    var res = pane.querySelector('[data-ri="sres"]');
    if (!s.count) { res.innerHTML = s.done && s.desc ? '<div class="hx-note">Searched ' + esc(C.fmtSize(S.doc.size)) + ' for ' + esc(s.desc) + (s.ms ? ' in ' + esc(C.fmtDur(s.ms / 1000)) : '') + '.</div>' : ''; return; }
    var from = s.cur >= 0 ? Math.max(0, s.cur - 20) : 0, to = Math.min(s.count, from + 200), h = '<div class="hx-micro" style="margin-bottom:4px">Matches' + (s.done && s.ms ? ' · ' + esc(C.fmtDur(s.ms / 1000)) : '') + '</div>';
    for (var i = from; i < to; i++) {
      var o = s.offs[i], pv = S.doc.cache.sliceSync(o, Math.min(16, S.doc.size - o)), ptxt = '';
      if (pv) for (var k = 0; k < pv.length; k++) ptxt += pv[k] >= 0x20 && pv[k] < 0x7f ? String.fromCharCode(pv[k]) : '·';
      h += '<div class="hx-rr' + (i === s.cur ? ' cur' : '') + '" data-act="s-res" data-i="' + i + '"><span class="hx-ro2">' + esc(C.h0x(o)) + '</span><span class="hx-rd">' + esc(C.fmtInt(o)) + '</span><span class="hx-rp">' + esc(ptxt) + '</span></div>';
    }
    if (to < s.count) h += '<div class="hx-note" style="padding:4px 6px">+' + esc(C.fmtInt(s.count - to)) + ' more: step with › or F3</div>';
    res.innerHTML = h;
  }

  // ---- tools
  function resetHash() { if (S.hash && S.hash.job) S.hash.job.cancel(); S.hash = { running: false, res: null, f: 0 }; }
  function resetAnalysis() { if (S.an && S.an.job) S.an.job.cancel(); S.an = { running: false, ent: null, hist: null, got: 0, f: 0 }; }
  function renderTools() {
    var p = S.prefs, d = S.doc, C = S.C;
    var autoScan = d.size <= 64 * 1048576;
    var h =
      '<div class="hx-sec"><div class="hx-sech"><span class="hx-micro">Selection</span><button type="button" class="hx-btn quiet" data-act="sel-all">Select all</button></div>' +
        '<div class="hx-selbox" data-ri="tsel"></div>' +
        '<div class="hx-row" data-ri="tcopy"><span class="hx-micro" style="margin-right:2px">Copy as</span>' +
          [['hex', 'Hex'], ['c', 'C array'], ['base64', 'Base64'], ['python', 'Python']].map(function (f) { return '<button type="button" class="hx-chip" data-act="copy" data-fmt="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
        '<div class="hx-row"><button type="button" class="hx-btn" data-act="save-sel" data-ri="tsave">Save selection as a file</button></div></div>' +
      '<div class="hx-sec"><div class="hx-sech"><span class="hx-micro">Hashes</span>' + seg('hash-on', [['file', 'File'], ['sel', 'Selection']], p.hashOn, 'Hash what') + '</div>' +
        '<div data-ri="thash"></div></div>' +
      '<div class="hx-sec"><div class="hx-sech"><span class="hx-micro">Entropy</span><span class="hx-note" data-ri="tanst"></span></div>' +
        '<div data-ri="tan">' + (autoScan ? '' : '<div class="hx-row"><button type="button" class="hx-btn" data-act="an-go">Scan the file</button>' + (d.size > 512 * 1048576 ? '<button type="button" class="hx-btn quiet" data-act="an-go" data-mode="quick">Quick scan (samples)</button>' : '') + '</div>') + '</div>' +
        '<canvas class="hx-chart" data-ri="ent" role="img" aria-label="Entropy across the file" ' + (autoScan ? '' : 'hidden') + '></canvas>' +
        '<div class="hx-axis" data-ri="entax"' + (autoScan ? '' : ' hidden') + '><span>0x0</span><span>' + esc(C.h0x(d.size)) + '</span></div>' +
        '<p class="hx-note" style="margin:6px 0 0">Bits per byte, per block: low for repeated or empty data, near 8 for compressed or encrypted data. Tap the chart to jump there.</p></div>' +
      '<div class="hx-sec" data-ri="thist"></div>' +
      (d && !S.docB ? '<div class="hx-sec"><div class="hx-sech"><span class="hx-micro">Compare</span></div><button type="button" class="hx-btn" data-act="compare">Compare with another file…</button></div>' : '');
    S.el.pane.innerHTML = h;
    S.toolsKey = '';
    if (autoScan && !S.an.running && !S.an.ent) runAnalysis(false);
  }
  function runAnalysis(quick) {
    var d = S.doc, C = S.C;
    if (!d || !d.size) return;
    resetAnalysis();
    var B = C.pickBlock(d.size, 1024), nb = Math.ceil(d.size / B);
    var a = S.an = { running: true, f: 0, block: B, blocks: nb, ent: new Float32Array(nb), got: 0, hist: null, sampled: !!quick, t0: now() };
    a.job = S.jobs.run({ kind: 'analyze', blob: d.blob, block: B, sample: quick ? 65536 : 0 }, function (f, part) {
      if (S.an !== a) return;
      a.f = f;
      if (part && part.ent) { a.ent.set(part.ent, part.from); a.got = part.from + part.ent.length; }
      S.sideDirty = true; invalidate();
    }, function () { a.got = 0; });
    a.job.promise.then(function (r) {
      if (!S || S.an !== a) return;
      a.running = false; a.ent = r.ent; a.got = r.blocks; a.hist = r.hist; a.stats = C.histStats(r.hist); a.ms = now() - a.t0;
      S.sideDirty = true; S.toolsKey = ''; invalidate();
    }, function (e) {
      if (!S || S.an !== a) return;
      a.running = false;
      if (!e || !e.cancelled) a.err = (e && e.message) || 'The scan stopped';
      S.sideDirty = true; S.toolsKey = ''; invalidate();
    });
    var pane = S.el.pane, c = pane.querySelector('[data-ri="ent"]'), ax = pane.querySelector('[data-ri="entax"]'), tan = pane.querySelector('[data-ri="tan"]');
    if (c) { c.hidden = false; ax.hidden = false; tan.innerHTML = ''; }
  }
  function runHash() {
    var d = S.doc, on = S.prefs.hashOn, sel = selRange();
    if (on === 'sel' && !sel) { toast('Select some bytes first'); return; }
    resetHash();
    var start = on === 'sel' ? sel[0] : 0, end = on === 'sel' ? sel[1] + 1 : d.size;
    var h = S.hash = { running: true, f: 0, on: on, start: start, end: end, res: null, t0: now() };
    h.job = S.jobs.run({ kind: 'hash', blob: d.blob, start: start, end: end }, function (f) { if (S.hash !== h) return; h.f = f; S.sideDirty = true; invalidate(); });
    h.job.promise.then(function (r) {
      if (!S || S.hash !== h) return;
      h.running = false; h.res = r; h.ms = now() - h.t0; S.sideDirty = true; invalidate();
    }, function (e) {
      if (!S || S.hash !== h) return;
      h.running = false; if (!e || !e.cancelled) h.err = (e && e.message) || 'Hashing stopped'; S.sideDirty = true; invalidate();
    });
    S.sideDirty = true; invalidate();
  }
  function updateTools() {
    var pane = S.el.pane, C = S.C, d = S.doc, sel = selRange();
    var tsel = pane.querySelector('[data-ri="tsel"]');
    if (!tsel) return;
    setHtml(tsel, sel ? '<span class="hx-v">' + esc(C.fmtInt(sel[1] - sel[0] + 1)) + ' B</span><span>' + esc(C.h0x(sel[0]) + '–' + C.h0x(sel[1])) + '</span>' :
      '<span>Nothing selected. Drag across bytes' + (coarse() ? ' (touch and hold first)' : ', or Shift+click') + '. With no selection, copies take the byte at the cursor.</span>');
    var saveB = pane.querySelector('[data-ri="tsave"]');
    if (saveB) saveB.disabled = !sel;
    // hashes
    var hs = S.hash, th = pane.querySelector('[data-ri="thash"]'), hh;
    var target = S.prefs.hashOn === 'sel' ? (sel ? C.fmtSize(sel[1] - sel[0] + 1) + ' selected' : 'no selection') : 'the whole file, ' + C.fmtSize(d.size);
    if (hs.running) hh = '<div class="hx-row"><span class="hx-note">Hashing… ' + Math.round(hs.f * 100) + '%</span><button type="button" class="hx-btn quiet" data-act="hash-cancel">Cancel</button></div><div class="hx-prog"><i style="width:' + Math.round(hs.f * 100) + '%"></i></div>';
    else if (hs.res && hs.on === S.prefs.hashOn) {
      var r = hs.res;
      hh = '<div class="hx-out">' + [['CRC-32', r.crc32], ['MD5', r.md5], ['SHA-1', r.sha1], ['SHA-256', r.sha256]].map(function (x) {
        return '<span class="hx-il">' + x[0] + '</span><span class="hx-iv" data-act="hv" data-v="' + esc(x[1]) + '" title="Copy">' + esc(x[1]) + '</span>';
      }).join('') + '</div><div class="hx-note" style="margin-top:6px">' + esc(C.fmtSize(r.bytes)) + (hs.on === 'sel' ? ' at ' + esc(C.h0x(hs.start)) : '') + ' · ' + esc(C.fmtDur(hs.ms / 1000)) + ' · tap a hash to copy it · <button type="button" class="hx-btn quiet" data-act="hash-go" style="min-height:0;padding:0">Again</button></div>';
    } else hh = (hs.err ? '<div class="hx-err">' + esc(hs.err) + '</div>' : '') + '<div class="hx-row"><button type="button" class="hx-btn" data-act="hash-go"' + (S.prefs.hashOn === 'sel' && !sel ? ' disabled' : '') + '>Compute hashes</button><span class="hx-note">' + esc(target) + '</span></div>';
    setHtml(th, hh);
    // entropy + histogram
    var a = S.an, st = pane.querySelector('[data-ri="tanst"]');
    setText(st, a.running ? Math.round(a.f * 100) + '%' : a.ent && a.hist ? C.fmtSize(a.block) + ' blocks' + (a.sampled ? ', sampled' : '') : '');
    var key = a.got + ':' + S.cur + ':' + (a.hist ? 1 : 0) + ':' + (S.K.dark ? 1 : 0) + ':' + pane.clientWidth;
    if (key !== S.toolsKey) { S.toolsKey = key; drawEntropy(); drawHist(); }
  }
  function sizeCanvas(c) {
    var w = c.clientWidth, h = c.clientHeight, dpr = Math.min(3, win().devicePixelRatio || 1);
    if (!w || !h) return null;
    if (c.width !== Math.round(w * dpr)) c.width = Math.round(w * dpr);
    if (c.height !== Math.round(h * dpr)) c.height = Math.round(h * dpr);
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function drawEntropy() {
    var c = S.el.pane.querySelector('[data-ri="ent"]'), a = S.an, K = S.K;
    if (!c || c.hidden || !a.ent) return;
    var g = sizeCanvas(c);
    if (!g) return;
    var ctx = g.ctx, w = g.w, h = g.h, nb = a.blocks, got = a.got;
    ctx.fillStyle = K.border;
    for (var q = 1; q < 4; q++) ctx.fillRect(0, Math.round(h * q / 4), w, 1);
    var ac = parseColor(K.accent);
    ctx.beginPath();
    var px = Math.max(1, Math.floor(w));
    ctx.moveTo(0, h);
    for (var x = 0; x < px; x++) {
      var b0 = Math.floor(x / px * nb), b1 = Math.max(b0 + 1, Math.floor((x + 1) / px * nb)), m = 0;
      if (b0 >= got) { ctx.lineTo(x, h); break; }
      for (var b = b0; b < b1 && b < got; b++) if (a.ent[b] > m) m = a.ent[b];
      ctx.lineTo(x + 0.5, h - (m / 8) * (h - 2) - 1);
    }
    ctx.lineTo(Math.min(px, x + 1), h);
    ctx.closePath();
    ctx.fillStyle = rgba(ac, K.dark ? 0.35 : 0.25);
    ctx.fill();
    ctx.strokeStyle = K.accent; ctx.lineWidth = 1;
    ctx.stroke();
    // cursor marker
    if (S.size) { ctx.fillStyle = K.text; ctx.fillRect(Math.round(S.cur / S.size * (w - 1)), 0, 1, h); }
  }
  function drawHist() {
    var wrap = S.el.pane.querySelector('[data-ri="thist"]'), a = S.an, C = S.C, K = S.K;
    if (!wrap) return;
    if (!a.hist || !a.stats) { setHtml(wrap, a.err ? '<div class="hx-err">' + esc(a.err) + '</div>' : ''); return; }
    var st = a.stats, tot = st.total || 1, names = ['zero', 'text', 'whitespace', 'control', 'high'];
    var key = 'h' + a.blocks + ':' + st.total + ':' + (K.dark ? 1 : 0);
    if (wrap.__k !== key) {
      wrap.__k = key;
      wrap.innerHTML = '<div class="hx-sech"><span class="hx-micro">Byte histogram' + (a.sampled ? ' (sampled)' : '') + '</span></div>' +
        '<canvas class="hx-chart hist" data-ri="hist" role="img" aria-label="How often each byte value appears"></canvas>' +
        '<div class="hx-axis"><span>00</span><span>40</span><span>80</span><span>C0</span><span>FF</span></div>' +
        '<div class="hx-bars">' + st.classes.map(function (n, i) { return n ? '<i style="width:' + (n / tot * 100) + '%;background:' + K.cls[i] + '" title="' + names[i] + ' ' + (n / tot * 100).toFixed(1) + '%"></i>' : ''; }).join('') + '</div>' +
        '<div class="hx-legend" style="padding:0">' + st.classes.map(function (n, i) { return '<span><i style="background:' + K.cls[i] + '"></i>' + names[i] + ' ' + (n / tot * 100).toFixed(n / tot < 0.001 && n ? 2 : 1) + '%</span>'; }).join('') + '</div>' +
        '<div class="hx-stats"><div class="hx-stat"><span class="hx-micro">Distinct</span><b>' + st.unique + ' / 256</b></div>' +
        '<div class="hx-stat"><span class="hx-micro">Most common</span><b>0x' + C.HEX2[st.top] + ' · ' + (st.topCount / tot * 100).toFixed(1) + '%</b></div>' +
        '<div class="hx-stat"><span class="hx-micro">Entropy</span><b>' + st.entropy.toFixed(2) + ' bits</b></div></div>';
    }
    var c = wrap.querySelector('[data-ri="hist"]'), g = c && sizeCanvas(c);
    if (!g) return;
    var max = 0, i;
    for (i = 0; i < 256; i++) if (a.hist[i] > max) max = a.hist[i];
    var lm = Math.log(1 + max), bw = g.w / 256;
    for (i = 0; i < 256; i++) {
      var v = a.hist[i];
      if (!v) continue;
      var bh = Math.max(1, Math.log(1 + v) / lm * (g.h - 2));
      g.ctx.fillStyle = K.cls[C.CLS[i]];
      g.ctx.fillRect(i * bw, g.h - bh, Math.max(1, bw - (bw > 2 ? 0.5 : 0)), bh);
    }
  }

  // ---- compare
  function resetDiff() { if (S.diff && S.diff.job) S.diff.job.cancel(); S.diff = { running: false, res: null, f: 0, count: 0, bytes: 0, shown: '' }; S.marksDirty = true; }
  function startDiff() {
    var a = S.doc, b = S.docB;
    if (!a || !b) return;
    var D = S.diff = { running: true, f: 0, res: null, count: 0, bytes: 0, t0: now(), shown: '' };
    D.job = S.jobs.run({ kind: 'diff', a: a.blob, b: b.blob, limit: 100000 }, function (f, part) {
      if (S.diff !== D) return;
      D.f = f;
      if (part) { D.count = part.count; D.bytes = part.bytes; }
      S.sideDirty = true; invalidate();
    });
    D.job.promise.then(function (r) {
      if (!S || S.diff !== D) return;
      D.running = false; D.res = r; D.ms = now() - D.t0;
      D.starts = new Float64Array(r.ranges.length / 2);
      for (var i = 0; i < D.starts.length; i++) D.starts[i] = r.ranges[2 * i];
      S.marksDirty = true; S.sideDirty = true; invalidate();
    }, function (e) {
      if (!S || S.diff !== D) return;
      D.running = false; if (!e || !e.cancelled) D.err = (e && e.message) || 'The comparison stopped';
      S.sideDirty = true; invalidate();
    });
  }
  function renderDiff() {
    var A = S.doc, B = S.docB, C = S.C;
    if (!B) { S.el.pane.innerHTML = ''; return; }
    S.el.pane.innerHTML =
      '<div class="hx-pair"><span class="hx-tag">A</span><span class="hx-pn">' + esc(A.name) + '</span><span class="hx-ps">' + esc(C.fmtSize(A.size)) + '</span>' +
      '<span class="hx-tag">B</span><span class="hx-pn">' + esc(B.name) + '</span><span class="hx-ps">' + esc(C.fmtSize(B.size)) + '</span></div>' +
      '<div data-ri="dsum"></div>' +
      '<div class="hx-row" style="margin:8px 0 10px"><button type="button" class="hx-btn" data-act="d-prev">‹ Previous</button><button type="button" class="hx-btn" data-act="d-next">Next ›</button>' +
      '<span class="hx-sp"></span><button type="button" class="hx-btn quiet" data-act="d-swap">Swap</button><button type="button" class="hx-btn quiet" data-act="d-stop">Stop</button></div>' +
      '<div data-ri="dlist"></div>' +
      '<p class="hx-note" style="margin:10px 0 0">Both files scroll together. Differing bytes are tinted red in both.</p>';
    S.diff.shown = '';
  }
  function updateDiff() {
    var pane = S.el.pane, D = S.diff, C = S.C, sum = pane.querySelector('[data-ri="dsum"]');
    if (!sum) return;
    var h;
    if (D.running) h = '<div class="hx-big">Comparing… ' + Math.round(D.f * 100) + '%</div><div class="hx-note">' + esc(C.plural(D.count, 'range')) + ' and ' + esc(C.plural(D.bytes, 'byte')) + ' differ so far</div><div class="hx-prog" style="margin-top:6px"><i style="width:' + Math.round(D.f * 100) + '%"></i></div>';
    else if (D.err) h = '<div class="hx-err">' + esc(D.err) + '</div>';
    else if (D.res) {
      var r = D.res;
      h = r.same ? '<div class="hx-big same">The files are identical</div><div class="hx-note">' + esc(C.plural(r.sizeA, 'byte')) + ' each.</div>' :
        '<div class="hx-big">' + (r.count ? esc(C.plural(r.count, 'differing range')) : 'The shared bytes match') + '</div><div class="hx-note">' +
        (r.count ? esc(C.plural(r.bytes, 'byte')) + ' differ' + (r.capped ? ' (listing the first ' + C.fmtInt(r.ranges.length / 2) + ')' : '') + '. ' : '') +
        (r.tail ? (r.tail.longer === 'a' ? 'A' : 'B') + ' is ' + esc(C.fmtSize(r.tail.end - r.tail.start)) + ' longer.' : '') + (D.ms ? ' ' + esc(C.fmtDur(D.ms / 1000)) + '.' : '') + '</div>';
    } else h = '';
    setHtml(sum, h);
    var key = (D.res ? D.res.count : -1) + ':' + S.cur;
    if (D.shown === key) return;
    D.shown = key;
    var list = pane.querySelector('[data-ri="dlist"]');
    if (!D.res || !D.res.ranges.length) { list.innerHTML = ''; return; }
    var rg = D.res.ranges, n = rg.length / 2, curI = D.starts ? S.C.upperBound(D.starts, n, S.cur) - 1 : -1, from = Math.max(0, curI - 20), to = Math.min(n, from + 200);
    var out = '<div class="hx-micro" style="margin-bottom:4px">Differing ranges</div>';
    for (var i = from; i < to; i++) {
      var s = rg[2 * i], e = rg[2 * i + 1];
      out += '<div class="hx-rr' + (i === curI && S.cur < e ? ' cur' : '') + '" data-act="d-range" data-i="' + i + '"><span class="hx-ro2">' + esc(C.h0x(s)) + '</span><span class="hx-rd">' + esc(C.plural(e - s, 'byte')) + '</span></div>';
    }
    if (to < n) out += '<div class="hx-note" style="padding:4px 6px">+' + esc(C.fmtInt(n - to)) + ' more: step with Next</div>';
    list.innerHTML = out;
  }
  function stepDiff(dir) {
    var D = S.diff;
    if (!D.res) { if (D.running) toast('Still comparing…'); return; }
    var rg = D.res.ranges, n = rg.length / 2;
    if (!n) { if (D.res.tail) { selectRange(D.res.tail.start, D.res.tail.end - 1, true); return; } toast(D.res.same ? 'The files are identical' : 'No differing ranges'); return; }
    var i = dir > 0 ? S.C.upperBound(D.starts, n, S.cur) : S.C.lowerBound(D.starts, n, S.cur) - 1;
    if (i >= n) { if (D.res.tail && S.cur < D.res.tail.start) { selectRange(D.res.tail.start, D.res.tail.end - 1, true); return; } i = 0; toast('Back to the first difference', 'info', 1400); }
    if (i < 0) { i = n - 1; toast('Wrapped to the last difference', 'info', 1400); }
    selectRange(rg[2 * i], rg[2 * i + 1] - 1, true);
  }

  // ---------------------------------------------------------------- copy and save
  function copyText(str, what) {
    var ok = function () { toast('Copied ' + what, 'success', 1500); };
    var fallback = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = str; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var r = document.execCommand('copy');
        ta.remove();
        if (r) ok(); else toast('Couldn’t copy', 'error');
      } catch (e) { toast('Couldn’t copy', 'error'); }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(str).then(ok, fallback); return; }
    } catch (e) { /* fall through */ }
    fallback();
  }
  function varName(name) { var v = String(name || 'data').replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_]/g, '_'); return /^[A-Za-z_]/.test(v) ? v : 'data_' + v; }
  var FMT_NAMES = { hex: 'as hex', hexraw: 'as hex', c: 'as a C array', base64: 'as Base64', python: 'as Python bytes', text: 'as text' };
  function copySel(fmt) {
    var d = S.doc;
    if (!d || !S.size) return;
    var sel = selRange() || [S.cur, Math.min(S.cur, d.size - 1)];
    if (sel[0] >= d.size) { toast('Nothing to copy here'); return; }
    var start = sel[0], len = Math.min(d.size, sel[1] + 1) - start, lim = fmt === 'base64' || fmt === 'text' ? 16 << 20 : 4 << 20;
    if (len > lim) { toast('That’s too much to copy as text (' + S.C.fmtSize(len) + '). Use “Save selection as a file” instead.', 'error', 3500); return; }
    var C = S.C, what = C.fmtSize(len) + ' ' + FMT_NAMES[fmt];
    var go = function (b) { copyText(fmt === 'text' ? asText(b) : C.formatBytes(b, fmt, varName(d.name)), what); };
    var sync = d.cache.sliceSync(start, len);
    if (sync) go(sync); else d.cache.read(start, len).then(go);
  }
  function asText(b) {
    var enc = S.prefs.enc;
    if (enc === 'utf8') { try { return new TextDecoder('utf-8').decode(b); } catch (e) { /* fall through */ } }
    var s = '';
    for (var i = 0; i < b.length; i++) {
      var c = b[i];
      s += (c >= 0x20 && c < 0x7f) || c === 10 || c === 9 || (enc === 'latin1' && c >= 0xa0) ? String.fromCharCode(c) : '.';
    }
    return s;
  }
  function saveBlob(blob, name) {
    try { if (Cade.files && Cade.files.save) { Cade.files.save(blob, name); return; } } catch (e) { /* fall back to a link */ }
    var a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function saveSel() {
    var sel = selRange(), d = S.doc;
    if (!sel || !d) { toast('Select some bytes first'); return; }
    var end = Math.min(d.size, sel[1] + 1);
    var base = String(d.name).replace(/\.[^.]*$/, '') || 'file';
    saveBlob(d.blob.slice(sel[0], end, 'application/octet-stream'), base + '-' + S.C.hexN(sel[0]) + '-' + S.C.hexN(end - 1) + '.bin');
  }

  // ---------------------------------------------------------------- events
  function bind() {
    var R = S.root, E = S.el, cv = E.cv;
    on(R, 'click', onClick);
    on(R, 'change', onChange);
    on(R, 'keydown', onKey);
    on(R, 'pointerdown', function (e) { if (S.pop && !S.pop.el.contains(e.target) && !S.pop.anchor.contains(e.target)) { S.pop.restore = false; closePops(); } }, true);
    on(R, 'paste', onPaste);
    on(R, 'dragenter', function (e) { if (!hasFiles(e)) return; e.preventDefault(); S.dragN++; E.drop.innerHTML = S.doc ? 'Drop to open<span>Two files compare them</span>' : 'Drop to open<span>Two files compare them</span>'; E.drop.hidden = false; });
    on(R, 'dragover', function (e) { if (!hasFiles(e)) return; stop(e); e.dataTransfer.dropEffect = 'copy'; });
    on(R, 'dragleave', function (e) { if (!hasFiles(e)) return; S.dragN = Math.max(0, S.dragN - 1); if (!S.dragN) E.drop.hidden = true; });
    on(R, 'drop', function (e) { if (!hasFiles(e)) return; stop(e); S.dragN = 0; E.drop.hidden = true; S.pick = 'open'; takeFiles(e.dataTransfer.files); });
    on(E.fin, 'change', function () { takeFiles(E.fin.files); });
    on(E.goto, 'submit', function (e) { e.preventDefault(); doGoto(); });
    on(cv, 'pointerdown', onDown);
    on(cv, 'pointermove', onMove);
    on(cv, 'pointerup', onUp);
    on(cv, 'pointercancel', onUp);
    on(cv, 'lostpointercapture', function (e) { if (S.drag && S.drag.id === e.pointerId) onUp(e); });
    on(cv, 'dblclick', function (e) { var r = cv.getBoundingClientRect(), h = hit(e.clientX - r.left, e.clientY - r.top, false); if (h) { S.area = h.area; selectRun(h.off); } });
    on(cv, 'focus', function () { S.focused = true; invalidate(); });
    on(cv, 'blur', function () { S.focused = false; invalidate(); });
    on(E.gridwrap, 'wheel', onWheel, { passive: false });
    on(E.sb, 'pointerdown', onSbDown);
    on(E.sb, 'pointermove', onSbMove);
    on(E.sb, 'pointerup', onSbUp);
    on(E.sb, 'pointercancel', onSbUp);
    on(E.pane, 'pointerover', onPaneOver);
    on(E.pane, 'pointerleave', function () { if (S.hl) { S.hl = null; invalidate(); } });
    on(E.pane, 'click', chartJump);
    on(E.pane, 'keydown', function (e) {
      if (e.key !== 'Enter' || e.target.getAttribute('data-ri') !== 'sq' || e.isComposing) return;
      stop(e);
      var s = S.search, q = e.target, kind = S.prefs.sKind, p = S.prefs;
      var key = kind + '|' + q.value + '|' + p.sEnc + p.sCase + p.sType + p.sLe;
      if (e.shiftKey && s.count) stepMatch(-1);
      else if (s.key === key && (s.count || s.running)) stepMatch(1);
      else runSearch();
    });
    on(E.pane, 'input', function (e) { if (e.target.getAttribute('data-ri') === 'sq') { S.sq[S.prefs.sKind] = e.target.value; e.target.classList.remove('bad'); } });
    on(document, 'visibilitychange', function () { if (S && !document.hidden && S.dirty) invalidate(); });
    on(P, 'cade-panel-minimize', function () { if (!S) return; stopInertia(); S.drag = null; S.auto = 0; });
    on(P, 'cade-panel-restore', function () { if (!S) return; layout(); S.marksDirty = true; S.sideDirty = true; invalidate(); });
    on(P, 'cade-panel-popout', function () { if (!S) return; observe(); readColors(); layout(); S.marksDirty = true; S.toolsKey = ''; S.sideDirty = true; invalidate(); });
    on(P, 'cade-panel-popin', function () { if (!S) return; observe(); readColors(); layout(); S.marksDirty = true; S.toolsKey = ''; S.sideDirty = true; invalidate(); });
  }
  function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.prototype.indexOf.call(t, 'Files') >= 0; }
  function onPaste(e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var cd = e.clipboardData;
    if (!cd) return;
    if (cd.files && cd.files.length) { stop(e); S.pick = 'open'; takeFiles(cd.files); return; }
    var txt = cd.getData('text/plain');
    if (txt) {
      stop(e);
      var blob = new Blob([txt], { type: 'text/plain' });
      openBlob(blob, 'pasted text.txt', 'text/plain');
      toast('Opened the pasted text as UTF-8 (' + S.C.fmtSize(blob.size) + ')', 'info', 2000);
    }
  }
  function onPaneOver(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var t = e.target.closest ? e.target.closest('[data-act]') : null, hl = null;
    if (t) {
      var act = t.getAttribute('data-act');
      if (act === 'irow' && S.ins) { var n = S.ins.n[t.getAttribute('data-id')]; if (n) hl = [S.cur, S.cur + n]; }
      else if ((act === 'tree' || act === 'twist') && S.tree) { var r = S.tree.rows[+t.getAttribute('data-i')]; if (r && r[0].len > 0) hl = [r[0].off, r[0].off + r[0].len]; }
    }
    var same = (!hl && !S.hl) || (hl && S.hl && hl[0] === S.hl[0] && hl[1] === S.hl[1]);
    if (!same) { S.hl = hl; invalidate(); }
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || !S.root.contains(t)) return;
    var act = t.getAttribute('data-act'), v = t.getAttribute('data-v');
    if (t.disabled) return;
    switch (act) {
      case 'file': openPop('file', t); break;
      case 'open': closePops(); pickFile('open'); break;
      case 'compare': closePops(); pickFile('compare'); break;
      case 'note': S.pick = 'open'; openPop('note', t.closest('.hx-pop') ? S.el.fileA : t); break;
      case 'note-item': { var it = S.noteItems && S.noteItems[+t.getAttribute('data-i')]; closePops(); if (it) openNoteItem(it); break; }
      case 'sample': closePops(); openSample(t.getAttribute('data-id')); break;
      case 'close-file': closePops(); closeFile(); break;
      case 'goto': if (S.el.goto.hidden) showGoto(); else hideGoto(true); break;
      case 'goto-x': hideGoto(true); break;
      case 'find': focusSearch(); break;
      case 'view': openPop('view', t); break;
      case 'pref': setPref(t.getAttribute('data-k'), v); break;
      case 'tab': setTab(t.getAttribute('data-tab')); break;
      case 'side-min': S.prefs.sideMin = !S.prefs.sideMin; savePrefs(); renderTabs(); if (!S.prefs.sideMin) renderSide(); break;
      case 'le': S.prefs.le = v === '1'; savePrefs(); renderInspect(); S.sideDirty = true; invalidate(); break;
      case 'irow': { var id = t.getAttribute('data-id'), val = S.ins && S.ins.val[id]; if (val && val !== '—') copyText(val, id.toUpperCase() === 'GUID' ? 'the GUID' : 'the value'); break; }
      case 'twist': { var tr = S.tree && S.tree.rows[+t.getAttribute('data-i')]; if (tr && tr[0].kids) { if (S.tree.open.has(tr[0])) S.tree.open.delete(tr[0]); else S.tree.open.add(tr[0]); renderTree(); } break; }
      case 'tree': {
        var row = S.tree && S.tree.rows[+t.getAttribute('data-i')];
        if (!row) break;
        var n = row[0];
        if (n.kids && !S.tree.open.has(n)) S.tree.open.add(n);
        S.tree.sel = n;
        selectNode(n);
        renderTree();
        break;
      }
      case 'tree-more': S.tree.limit += 500; renderTree(); break;
      case 'tree-all': setAllOpen(!(S.tree && S.tree.open.size > 1)); break;
      case 's-kind': S.prefs.sKind = v; savePrefs(); renderSearch(); S.sideDirty = true; invalidate(); focusSearch(); break;
      case 's-case': S.prefs.sCase = v === '1'; savePrefs(); renderSearch(); S.sideDirty = true; invalidate(); break;
      case 's-le': S.prefs.sLe = v === '1'; savePrefs(); renderSearch(); S.sideDirty = true; invalidate(); break;
      case 's-go': runSearch(); break;
      case 's-cancel': if (S.search.job) S.search.job.cancel(); S.search.running = false; S.search.done = true; S.search.capped = false; S.sideDirty = true; invalidate(); break;
      case 's-next': stepMatch(1); break;
      case 's-prev': stepMatch(-1); break;
      case 's-res': goMatch(+t.getAttribute('data-i')); break;
      case 'copy': copySel(t.getAttribute('data-fmt')); break;
      case 'save-sel': saveSel(); break;
      case 'sel-all': if (S.size) { S.cur = 0; S.anc = S.size - 1; ensureVisible(0, true); cursorChanged(); } break;
      case 'hash-on': S.prefs.hashOn = v; savePrefs(); renderTools(); S.sideDirty = true; invalidate(); break;
      case 'hash-go': runHash(); break;
      case 'hash-cancel': resetHash(); S.sideDirty = true; invalidate(); break;
      case 'hv': copyText(v, 'the hash'); break;
      case 'an-go': runAnalysis(t.getAttribute('data-mode') === 'quick'); break;
      case 'd-next': stepDiff(1); break;
      case 'd-prev': stepDiff(-1); break;
      case 'd-range': { var D = S.diff, ri = +t.getAttribute('data-i'); if (D.res) selectRange(D.res.ranges[2 * ri], D.res.ranges[2 * ri + 1] - 1, true); break; }
      case 'd-swap': closePops(); swapCompare(); break;
      case 'd-stop': closePops(); stopCompare(); break;
    }
  }
  function onChange(e) {
    var ch = e.target.getAttribute && e.target.getAttribute('data-ch');
    if (!ch) return;
    if (ch === 's-enc') S.prefs.sEnc = e.target.value;
    else if (ch === 's-type') S.prefs.sType = e.target.value;
    savePrefs();
  }
  // the entropy chart: tap to jump
  function chartJump(e) {
    var c = e.target;
    if (!c || c.getAttribute('data-ri') !== 'ent' || !S.size) return;
    var r = c.getBoundingClientRect(), f = clamp((e.clientX - r.left) / r.width, 0, 1), off = Math.floor(f * (S.size - 1));
    off -= off % S.L.bpr;
    S.anc = -1; S.cur = off; ensureVisible(off, true); cursorChanged();
  }

  function onWinKey(e) {
    if (!S || isMin() || e.defaultPrevented) return;
    var t = e.target;
    if (!t || !t.closest || !S.root.contains(t)) return;
    var k = String(e.key || '').toLowerCase(), mod = (e.ctrlKey || e.metaKey) && !e.altKey;
    if ((mod && (k === 'g' || k === 'f' || k === 'o')) || (mod && t === S.el.cv && (k === 'a' || k === 'c')) || k === 'f3') onKey(e);
  }
  function onKey(e) {
    if (!S || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key, mod = e.ctrlKey || e.metaKey;
    if (k === 'Escape') { stop(e); onEscape(t); return; }
    if (S.pop && (k === 'ArrowDown' || k === 'ArrowUp') && S.pop.el.contains(t)) {
      var items = Array.prototype.slice.call(S.pop.el.querySelectorAll('button:not(:disabled)')), i = items.indexOf(t);
      stop(e);
      var nx = items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
      if (nx) nx.focus();
      return;
    }
    if (mod && !e.altKey && (k === 'g' || k === 'G')) { stop(e); if (S.doc) showGoto(); return; }
    if (mod && !e.altKey && (k === 'f' || k === 'F')) { stop(e); if (S.doc) focusSearch(); return; }
    if (mod && !e.altKey && (k === 'o' || k === 'O')) { stop(e); pickFile(e.shiftKey && S.doc ? 'compare' : 'open'); return; }
    if (k === 'F3') { stop(e); if (S.doc) stepMatch(e.shiftKey ? -1 : 1); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { e.stopPropagation(); return; }
    if (t !== S.el.cv || !S.doc) return;
    if (mod && (k === 'c' || k === 'C')) { stop(e); copySel(S.area === 'text' ? 'text' : 'hex'); return; }
    if (mod && (k === 'a' || k === 'A')) { stop(e); if (S.size) { S.cur = 0; S.anc = S.size - 1; cursorChanged(); } return; }
    if (navKey(e)) stop(e);
  }
  function navKey(e) {
    var L = S.L;
    if (!L || !S.size) return false;
    var bpr = L.bpr, rows = Math.max(1, Math.floor(L.viewH / L.rowH) - 1), mod = e.ctrlKey || e.metaKey, cur = S.cur, to;
    switch (e.key) {
      case 'ArrowLeft': to = cur - 1; break;
      case 'ArrowRight': to = cur + 1; break;
      case 'ArrowUp': to = cur - bpr; break;
      case 'ArrowDown': to = cur + bpr; break;
      case 'PageUp': to = cur - rows * bpr; scrollTo(S.topPx - rows * L.rowH); break;
      case 'PageDown': to = cur + rows * bpr; scrollTo(S.topPx + rows * L.rowH); break;
      case 'Home': to = mod ? 0 : cur - cur % bpr; break;
      case 'End': to = mod ? S.size - 1 : Math.min(S.size - 1, cur - cur % bpr + bpr - 1); break;
      case 'Tab': return false;
      default: return false;
    }
    if (to < 0) to = e.key === 'ArrowUp' || e.key === 'PageUp' ? cur % bpr : 0;
    if (to > S.size - 1) to = e.key === 'ArrowDown' || e.key === 'PageDown' ? (S.size - 1 - cur < bpr ? S.size - 1 : cur + Math.floor((S.size - 1 - cur) / bpr) * bpr) : S.size - 1;
    moveTo(to, e.shiftKey);
    return true;
  }
  function onEscape(t) {
    if (S.pop) { closePops(); return; }
    if (!S.el.goto.hidden) { hideGoto(true); return; }
    if (S.search && S.search.running) { S.search.job.cancel(); S.search.running = false; S.search.done = true; S.sideDirty = true; invalidate(); return; }
    if (t && t !== S.el.cv && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'BUTTON') && S.doc) { try { S.el.cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } return; }
    if (S.anc >= 0) { clearSel(); return; }
    if (S.hl) { S.hl = null; invalidate(); return; }
    close();
  }

  // ---- pointer on the grid
  function onDown(e) {
    if (!S.doc || !S.L) return;
    var cv = S.el.cv, r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    try { cv.focus({ preventScroll: true }); } catch (er) { /* fine */ }
    var flinging = !!(S.inertia && Math.abs(S.inertia.v) > 0.1);
    stopInertia();
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      var h = hit(x, y, false);
      if (!h) { if (y >= S.L.headH) clearSel(); return; }
      e.preventDefault();
      S.area = h.area;
      if (e.shiftKey) { if (S.anc < 0) S.anc = S.cur; } else S.anc = h.off;
      S.cur = h.off;
      S.drag = { id: e.pointerId, type: 'mouse', x: x, y: y, moved: false, shift: e.shiftKey };
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      cursorChanged();
      return;
    }
    // A tap that stops a fling only stops it; it doesn't move the cursor.
    var dd = S.drag = { id: e.pointerId, type: 'touch', x0: x, y0: y, x: x, y: y, moved: false, select: false, stopOnly: flinging, samples: [[now(), y]] };
    dd.lp = setTimeout(function () {
      if (!S || S.drag !== dd || dd.moved) return;
      var h2 = hit(dd.x, dd.y, false);
      if (!h2) return;
      dd.select = true;
      S.area = h2.area; S.anc = h2.off; S.cur = h2.off;
      try { Cade.haptic(10); } catch (er) { /* no vibration */ }
      cursorChanged();
    }, 450);
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
  }
  function onMove(e) {
    var dd = S && S.drag;
    if (!dd || dd.id !== e.pointerId) return;
    var r = S.el.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    dd.x = x; dd.y = y;
    if (dd.type === 'mouse' || dd.select) {
      if (!dd.moved && Math.abs(x - (dd.x0 == null ? x : dd.x0)) + Math.abs(y - (dd.y0 == null ? y : dd.y0)) < 2 && dd.type !== 'mouse') return;
      dd.moved = true;
      extendTo(x, y);
      return;
    }
    if (!dd.moved && Math.abs(y - dd.y0) + Math.abs(x - dd.x0) > 8) { dd.moved = true; clearTimeout(dd.lp); }
    if (!dd.moved) return;
    var last = dd.samples[dd.samples.length - 1];
    scrollTo(S.topPx - (y - last[1]));
    dd.samples.push([now(), y]);
    if (dd.samples.length > 10) dd.samples.shift();
  }
  function onUp(e) {
    var dd = S && S.drag;
    if (!dd || dd.id !== e.pointerId) return;
    S.drag = null; S.auto = 0;
    clearTimeout(dd.lp);
    if (dd.type === 'mouse') {
      if (!dd.moved && !dd.shift && S.anc === S.cur) S.anc = -1;
      cursorChanged();
      return;
    }
    if (dd.select) { cursorChanged(); return; }
    if (e.type === 'pointercancel') return;
    if (!dd.moved) {
      if (dd.stopOnly) return;
      var h = hit(dd.x, dd.y, false);
      if (h) { S.area = h.area; S.anc = -1; S.cur = h.off; cursorChanged(); } else clearSel();
      return;
    }
    var t = now(), s = dd.samples, j = s.length - 1, i = j;
    while (i > 0 && t - s[i - 1][0] < 100) i--;
    var dt = s[j][0] - s[i][0], v = dt > 0 ? -(s[j][1] - s[i][1]) / dt : 0;
    if (t - s[j][0] > 80) v = 0;
    if (Math.abs(v) > 0.25) { S.inertia = { v: clamp(v, -8, 8) }; S.lastTs = 0; invalidate(); }
  }
  function onWheel(e) {
    if (!S.doc || !S.L) return;
    if (S.el.goto.contains(e.target) || S.el.empty.contains(e.target)) return;
    e.preventDefault();
    stopInertia();
    var L = S.L, dy = e.deltaY * (e.deltaMode === 1 ? L.rowH : e.deltaMode === 2 ? L.viewH : 1);
    if (!dy && e.shiftKey) dy = e.deltaX;
    scrollTo(S.topPx + dy);
  }
  function onSbDown(e) {
    if (!S.doc || !S.L || S.el.thumb.hidden) return;
    e.preventDefault();
    stopInertia();
    var r = S.el.sb.getBoundingClientRect(), y = e.clientY - r.top, tH = S.thH || 24, tT = S.thT || 0;
    var grab = y >= tT && y <= tT + tH ? y - tT : tH / 2;
    S.sbDrag = { id: e.pointerId, grab: grab };
    S.el.sb.classList.add('drag');
    try { S.el.sb.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    sbApply(y);
  }
  function sbApply(y) {
    var L = S.L, trackH = S.el.sb.clientHeight, tH = S.thH || 24;
    var f = clamp((y - S.sbDrag.grab) / Math.max(1, trackH - tH), 0, 1);
    scrollTo(f * L.maxTop);
  }
  function onSbMove(e) {
    if (!S.sbDrag || S.sbDrag.id !== e.pointerId) return;
    var r = S.el.sb.getBoundingClientRect();
    sbApply(e.clientY - r.top);
  }
  function onSbUp(e) {
    if (!S.sbDrag || S.sbDrag.id !== e.pointerId) return;
    S.sbDrag = null;
    S.el.sb.classList.remove('drag');
  }

  // ---------------------------------------------------------------- register
  Cade.registerWidget({
    name: NAME,
    description: 'Open any file as hex and text: find bytes, see its type and headers, inspect values, compare two files',
    icon: ICON,
    tags: 'hex,hex viewer,hex editor,hexdump,binary,bytes,file,inspect,inspector,magic,file type,header,structure,png,jpeg,zip,pdf,elf,exe,pe,sqlite,mp4,wav,search bytes,hash,sha256,md5,crc32,entropy,compare,diff,read-only',
    open: open,
    close: close,
  });
  try { if (Cade.files && Cade.files.addMenuItem) Cade.files.addMenuItem({ label: '🔬 Open in Hex Viewer', command: NAME, kind: KIND }); } catch (e) { /* older core */ }
})();
