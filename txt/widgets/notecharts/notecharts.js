/* Note Charts — build live text charts from the data in your notes.
 *
 * Pick the notes to read, write (or pick) a rule that pulls values out of
 * their lines ("<date>: <number:kg>"), choose how to bucket and add them up,
 * pick a chart, and insert it as a ```chart block — the chart-blocks editor
 * plugin keeps it drawn and live from then on. Opened while the caret is in
 * a chart block (or from a chart's "Open in Note Charts" button) it edits
 * that block instead ("Update chart").
 *
 * The block format and the rule language are documented at the top of
 * notecharts-engine.js (shared with plugins/chart-blocks, loaded on demand).
 * The last chart being built is kept on this device (Cade.store
 * "cade-notecharts-last"). Note texts come from Cade.roomsApi (read,
 * onChange while the panel is open); the open note is read from the editor. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('notecharts.css');
  var ENGINE_URL = Cade.asset('notecharts-engine.js');
  var PANEL_ID = 'notecharts-panel', TITLE = 'Note Charts', STORE_KEY = 'cade-notecharts-last';
  var OPEN_RE = /^```chart(?:[ \t]|$)/i;

  var NC = window.__cadeNoteCharts || null;
  function loadEngine() {
    if (NC) return Promise.resolve(NC);
    if (window.__cadeNoteCharts) { NC = window.__cadeNoteCharts; return Promise.resolve(NC); }
    var p = window.__cadeNoteChartsP;
    if (!p) {
      p = window.__cadeNoteChartsP = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = ENGINE_URL; s.async = true;
        s.onload = function () { if (window.__cadeNoteCharts) res(window.__cadeNoteCharts); else rej(new Error('engine missing')); };
        s.onerror = function () { rej(new Error('engine failed to load')); };
        document.head.appendChild(s);
      });
      p.then(null, function () { window.__cadeNoteChartsP = null; });
    }
    return p.then(function (E) { NC = E; return E; });
  }
  function toast(m, t) { try { Cade.showToast(m, t || 'info', 2000); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function rooms() { return Cade.roomsApi || null; }
  function activeName() { try { return rooms() ? rooms().activeRoom() || '' : ''; } catch (e) { return ''; } }
  function roomList() { try { return rooms() ? rooms().list() : []; } catch (e) { return []; } }
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (ok) res(); else rej(new Error('copy failed'));
    });
  }

  // ---- choices ------------------------------------------------------------------------
  var MODES = [
    { id: 'pattern', label: 'Pattern', ph: '<date>: <number:kg>' },
    { id: 'table', label: 'Table', ph: 'Date, Weight   (blank = every column)' },
    { id: 'kv', label: 'key: value', ph: 'sleep, steps   (blank = every key)' },
    { id: 'checklist', label: 'Checklist', ph: 'only items containing…   (optional)' },
    { id: 'regex', label: 'Regex', ph: '(?<day>\\d{4}-\\d\\d-\\d\\d) ran (?<km>[\\d.]+)' }
  ];
  var PERS = [['', 'Auto'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year'], ['none', 'Each entry']];
  var AGGS = [['', 'Auto'], ['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count'], ['min', 'Lowest'], ['max', 'Highest'], ['last', 'Latest'], ['median', 'Median'], ['cum', 'Running total'], ['rate', '% done']];
  var RANGES = [['', 'All time'], ['last 7 days', 'Last 7 days'], ['last 30 days', 'Last 30 days'], ['last 90 days', 'Last 90 days'], ['last 6 months', 'Last 6 months'],
    ['last 12 months', 'Last 12 months'], ['this week', 'This week'], ['this month', 'This month'], ['last month', 'Last month'], ['this year', 'This year'], ['last year', 'Last year']];
  var TYPES = [
    ['line', 'Line', '⠤⠔⠊⠉'], ['bar', 'Bars', '▃▅▂█'], ['hbar', 'Ranking', '▆▆▆▆'], ['stacked', 'Stacked', '█▓▒░'], ['spark', 'Sparkline', '▁▃▆▄'], ['histogram', 'Histogram', '▂▇█▃'],
    ['heatmap', 'Calendar', '░▓·█'], ['scatter', 'Scatter', '⠂⠄⠐⠁'], ['progress', 'Progress', '███░'], ['stats', 'Summary', '≡ Σ'], ['table', 'Table', '│─│─']
  ];
  var STYLES = [['', 'Dots'], ['box', 'Lines'], ['blocks', 'Blocks'], ['area', 'Area']];
  var EXAMPLES = [
    ['<date>: <number>', '2026-12-08: 71.4'],
    ['<date> <word:category> <money:amount>', 'Dec 8 groceries $54.20'],
    ['- <text> (<number> min)', '- intervals (25 min)'],
    ['<date> mood <bad=1|ok=2|good=3:mood>', 'Dec 8 mood good']
  ];

  // ---- state ----------------------------------------------------------------------------
  var P = null;   // the open panel's state
  function blankSpec() { return NC.blankSpec(); }
  function ruleOf(spec) { return spec.rules[0] || { kind: 'pattern', src: '' }; }

  // ---- note texts -------------------------------------------------------------------------
  var thisDoc = null, thisText = '';
  function editorText() {
    var v = Cade.editor;
    if (!v) return '';
    if (v.state.doc !== thisDoc) { thisDoc = v.state.doc; thisText = thisDoc.toString(); }
    return thisText;
  }
  function getText(name, isThis) {
    if (isThis || name === activeName()) return editorText();
    if (P.texts.has(name)) return P.texts.get(name);
    if (!P.reading.has(name) && rooms() && rooms().read) {
      var pr = Promise.resolve().then(function () { return rooms().read(name); });
      P.reading.set(name, pr);
      pr.then(function (t) { if (!P) return; P.reading.delete(name); P.texts.set(name, typeof t === 'string' ? t : null); schedule(); },
        function () { if (!P) return; P.reading.delete(name); P.texts.set(name, null); schedule(); });
    }
    return undefined;
  }

  // ---- chart blocks in the editor (without the plugin: a scan) -------------------------
  function findBlocks() {
    if (window.__cadeChartBlocks && window.__cadeChartBlocks.blocks) { try { return window.__cadeChartBlocks.blocks(); } catch (e) {} }
    var v = Cade.editor, out = [];
    if (!v) return out;
    var doc = v.state.doc, open = -1, isCh = false, pos = 0;
    for (var it = doc.iterLines(); !it.next().done;) {
      var t = it.value, from = pos;
      pos += t.length + 1;
      if (t.charCodeAt(0) !== 96 || t.lastIndexOf('```', 0) !== 0) continue;
      if (open < 0) { open = from; isCh = OPEN_RE.test(t); }
      else { if (isCh) out.push({ from: open, to: from + t.length, text: doc.sliceString(open, from + t.length) }); open = -1; }
    }
    return out;
  }
  function blockAtCaret() {
    var v = Cade.editor;
    if (!v) return null;
    var h = v.state.selection.main.head, bs = findBlocks();
    for (var i = 0; i < bs.length; i++) if (h >= bs[i].from && h <= bs[i].to) return bs[i];
    return null;
  }

  // ---- panel ----------------------------------------------------------------------------
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function cleanup() {
    if (!P) return;
    flushSave();
    clearTimeout(P.tm); clearTimeout(P.saveT); clearTimeout(P.edT);
    if (P.offChange) { try { P.offChange(); } catch (e) {} }
    if (P.onEd) { try { Cade.offEditorUpdate(P.onEd); } catch (e) {} }
    if (P.ro) { try { P.ro.disconnect(); } catch (e) {} }
    window.removeEventListener('pagehide', flushSave);
    document.removeEventListener('keydown', onDocKey, true);
    P = null;
  }
  function open(blockText, from) {
    try { Cade.closeAllMenus(); } catch (e) {}
    var existing = document.getElementById(PANEL_ID);
    if (existing && blockText == null) { close(); return; }
    loadEngine().then(function () {
      if (!document.getElementById(PANEL_ID)) build();
      if (blockText != null) loadBlock(blockText, from);
      else {
        var b = blockAtCaret();
        if (b) loadBlock(b.text, b.from);
        else restore();
      }
    }, function () { toast('Note Charts couldn’t load — check the connection', 'error'); });
  }
  function loadBlock(text, from) {
    P.spec = NC.parseSpec(text);
    P.spec.errors = [];
    P.target = typeof from === 'number' ? from : -1;
    P.sample = null; P.showUnm = false;
    syncForm(); schedule(0);
  }
  function restore() {
    var t = null;
    try { t = Cade.store.get(STORE_KEY); } catch (e) {}
    P.spec = t ? NC.parseSpec(t) : blankSpec();
    P.spec.errors = [];
    P.target = -1;
    syncForm(); schedule(0);
  }
  function saveSoon() { if (!P) return; clearTimeout(P.saveT); P.saveT = setTimeout(flushSave, 400); }
  function flushSave() {
    if (!P || !P.spec) return;
    clearTimeout(P.saveT);
    try { Cade.store.set(STORE_KEY, NC.serializeSpec(P.spec)); } catch (e) {}
  }

  function opts(list, cur) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function build() {
    var html =
      '<div class="nc-main">' +
      '<div class="nc-col nc-col-preview">' +
        '<section class="nc-sec nc-preview-sec" aria-label="Preview">' +
          '<div class="nc-lab"><span>Preview</span><span class="nc-badge" data-r="badge" hidden>Sample data</span></div>' +
          '<div class="nc-preview" data-r="preview"><div class="nc-pv-title" data-r="pvtitle" hidden></div><div class="nc-pv-body" data-r="pvbody"></div></div>' +
          '<div class="nc-meta" data-r="meta"></div>' +
          '<div class="nc-samplebar" data-r="samplebar" hidden><span>None of your lines match yet — this is the starter’s sample.</span><button type="button" class="nc-link" data-act="mknote">Create a sample note</button></div>' +
        '</section>' +
      '</div>' +
      '<div class="nc-col nc-col-form">' +
        '<section class="nc-sec" aria-label="Source">' +
          '<div class="nc-lab"><span>Source</span></div>' +
          '<div class="nc-chips" data-r="srcchips"></div>' +
          '<div class="nc-row">' +
            '<select class="nc-in nc-sel" data-k="addsrc" aria-label="Add a note"></select>' +
            '<input class="nc-in" data-k="section" type="text" placeholder="Only under a heading (optional)" aria-label="Only under a heading" autocomplete="off">' +
          '</div>' +
        '</section>' +
        '<section class="nc-sec" aria-label="Extract">' +
          '<div class="nc-lab"><span>Extract</span><button type="button" class="nc-link nc-help-btn" data-act="help" aria-expanded="false">How rules work</button></div>' +
          '<div class="nc-seg" role="tablist" data-r="modes">' + MODES.map(function (m) { return '<button type="button" role="tab" data-mode="' + m.id + '">' + esc(m.label) + '</button>'; }).join('') + '</div>' +
          '<input class="nc-in nc-rule" data-k="rule" type="text" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Rule">' +
          '<div class="nc-help" data-r="help" hidden></div>' +
          '<div class="nc-starters"><span class="nc-mini">Starters</span><div class="nc-chips nc-chips-scroll" data-r="starters">' +
            NC.TEMPLATES.map(function (t) { return '<button type="button" class="nc-chip nc-chip-btn" data-tpl="' + t.id + '" title="' + esc(t.blurb) + '"><span aria-hidden="true">' + esc(t.icon) + '</span>' + esc(t.name) + '</button>'; }).join('') +
          '</div></div>' +
          '<div class="nc-status" data-r="status"></div>' +
          '<div class="nc-fields" data-r="fields"></div>' +
          '<div class="nc-lines" data-r="lines"></div>' +
        '</section>' +
        '<section class="nc-sec" aria-label="Transform">' +
          '<div class="nc-lab"><span>Transform</span></div>' +
          '<div class="nc-grid">' +
            '<label class="nc-f"><span class="nc-mini">Group by</span><select class="nc-in nc-sel" data-k="per">' + opts(PERS, '') + '</select></label>' +
            '<label class="nc-f"><span class="nc-mini">Combine</span><select class="nc-in nc-sel" data-k="agg">' + opts(AGGS, '') + '</select></label>' +
            '<label class="nc-f"><span class="nc-mini">Range</span><select class="nc-in nc-sel" data-k="range"></select></label>' +
            '<label class="nc-f"><span class="nc-mini">Series</span><select class="nc-in nc-sel" data-k="series"></select></label>' +
            '<label class="nc-f nc-f-wide" data-r="rangebox" hidden><span class="nc-mini">Custom range</span><input class="nc-in" data-k="rangetext" type="text" placeholder="last 45 days · since 2026-01-01 · 2026-03 · Mar 1 - Apr 15" autocomplete="off" autocapitalize="off"></label>' +
          '</div>' +
          '<details class="nc-more" data-r="more"><summary>More: x and y, gaps, smoothing, goal, filter</summary><div class="nc-grid">' +
            '<label class="nc-f"><span class="nc-mini">X (across)</span><select class="nc-in nc-sel" data-k="x"></select></label>' +
            '<label class="nc-f"><span class="nc-mini">Y (value)</span><select class="nc-in nc-sel" data-k="y"></select></label>' +
            '<label class="nc-f"><span class="nc-mini">Empty buckets</span><select class="nc-in nc-sel" data-k="fill">' + opts([['', 'Auto'], ['0', 'Zero'], ['prev', 'Carry forward'], ['none', 'Leave a gap']], '') + '</select></label>' +
            '<label class="nc-f"><span class="nc-mini">Moving average</span><input class="nc-in" data-k="smooth" type="number" min="0" max="365" inputmode="numeric" placeholder="Off"></label>' +
            '<label class="nc-f"><span class="nc-mini">Goal</span><input class="nc-in" data-k="goal" type="text" inputmode="decimal" placeholder="None" autocomplete="off"></label>' +
            '<label class="nc-f"><span class="nc-mini">Weeks start</span><select class="nc-in nc-sel" data-k="weekstart">' + opts([['', 'Monday'], ['sun', 'Sunday']], '') + '</select></label>' +
            '<label class="nc-f nc-f-wide"><span class="nc-mini">Filter</span><input class="nc-in" data-k="filter" type="text" placeholder="e.g. category != rent" autocomplete="off" autocapitalize="off"></label>' +
          '</div></details>' +
        '</section>' +
        '<section class="nc-sec" aria-label="Chart">' +
          '<div class="nc-lab"><span>Chart</span></div>' +
          '<div class="nc-types" role="radiogroup" aria-label="Chart type" data-r="types">' + TYPES.map(function (t) {
            return '<button type="button" role="radio" class="nc-type" data-type="' + t[0] + '"><span class="nc-type-g" aria-hidden="true">' + esc(t[2]) + '</span><span>' + esc(t[1]) + '</span></button>';
          }).join('') + '</div>' +
          '<div class="nc-seg nc-seg-sm" data-r="styles" hidden>' + STYLES.map(function (s) { return '<button type="button" data-style="' + s[0] + '">' + esc(s[1]) + '</button>'; }).join('') + '</div>' +
          '<div class="nc-grid">' +
            '<label class="nc-f nc-f-wide"><span class="nc-mini">Title</span><input class="nc-in" data-k="title" type="text" placeholder="Optional" autocomplete="off"></label>' +
            '<label class="nc-f"><span class="nc-mini">Width</span><input class="nc-in" data-k="width" type="number" min="16" max="240" inputmode="numeric" placeholder="Fit"></label>' +
            '<label class="nc-f"><span class="nc-mini">Height</span><input class="nc-in" data-k="height" type="number" min="2" max="40" inputmode="numeric" placeholder="Auto"></label>' +
          '</div>' +
        '</section>' +
        '<section class="nc-sec" aria-label="Block text">' +
          '<details class="nc-more" data-r="specbox"><summary>Block text</summary>' +
          '<textarea class="nc-in nc-spec" data-k="spec" rows="8" spellcheck="false" autocapitalize="off" aria-label="Chart block text"></textarea>' +
          '<div class="nc-mini nc-spec-hint">The ```chart block as it goes into your note — edit it here or in the note.</div></details>' +
        '</section>' +
      '</div>' +
      '</div>' +
      '<div class="nc-foot"><span class="nc-foot-msg" data-r="footmsg"></span>' +
        '<button type="button" class="nc-btn" data-act="copy">Copy block</button>' +
        '<button type="button" class="nc-btn nc-btn-primary" data-act="insert" data-r="primary">Insert chart</button></div>';
    var el = Cade.mkPanel(PANEL_ID, TITLE, html);
    P = {
      el: el, spec: blankSpec(), target: -1, texts: new Map(), reading: new Map(), sample: null, showUnm: false,
      byMode: {}, tm: 0, saveT: 0, edT: 0, res: null, specFocus: false, lastKey: ''
    };
    P.r = {};
    Array.prototype.forEach.call(el.querySelectorAll('[data-r]'), function (n) { P.r[n.getAttribute('data-r')] = n; });
    P.k = {};
    Array.prototype.forEach.call(el.querySelectorAll('[data-k]'), function (n) { P.k[n.getAttribute('data-k')] = n; });
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    document.addEventListener('keydown', onDocKey, true);
    window.addEventListener('pagehide', flushSave);
    // other notes change: refresh what we read
    if (rooms() && rooms().onChange) {
      try {
        P.offChange = rooms().onChange(function (name, text, info) {
          if (!P) return;
          if (name === activeName()) return;
          if (info && info.kind === 'delete') P.texts.set(name, null); else if (typeof text === 'string') P.texts.set(name, text); else P.texts.delete(name);
          if (usesSource(name)) schedule(200);
        });
      } catch (e) {}
    }
    // the open note changes: refresh a moment later
    P.onEd = function (u) {
      if (!P || !u.docChanged) return;
      // keep following the block being edited as text above it changes
      if (P.target >= 0) { try { P.target = u.changes.mapPos(P.target, 1); } catch (e) {} }
      if (usesSource(activeName())) { clearTimeout(P.edT); P.edT = setTimeout(function () { schedule(0); }, 350); }
    };
    try { Cade.onEditorUpdate(P.onEd); } catch (e) {}
    if (typeof ResizeObserver === 'function') {
      var lastW = 0;
      P.ro = new ResizeObserver(function () {
        if (!P) return;
        var w = P.el.clientWidth;
        if (Math.abs(w - lastW) < 8) return;
        lastW = w;
        P.el.classList.toggle('nc-wide', w >= 720);
        P.metrics = null; P.lastKey = '';
        schedule(60);
      });
      P.ro.observe(el);
    }
    // Side by side where the window has room for it (the style may not be here yet:
    // the panel's own width says little), unless this panel was made narrower by hand.
    el.classList.toggle('nc-wide', el.style.width ? el.clientWidth >= 720 : window.innerWidth >= 744);
  }
  function usesSource(name) {
    if (!P) return false;
    var s = P.spec.sources;
    if (!s.length) return name === activeName();
    return s.some(function (x) { return NC.isThis(x) ? name === activeName() : x.toLowerCase() === String(name).toLowerCase() || (x.indexOf('*') >= 0); });
  }

  // ---- the form <-> the spec -------------------------------------------------------------
  function syncForm() {
    var s = P.spec, r = ruleOf(s), k = P.k;
    P.mode = r.kind || 'pattern';
    P.byMode[P.mode] = r.src;
    setSeg(P.r.modes, 'data-mode', P.mode);
    k.rule.value = r.src || '';
    k.rule.placeholder = modeOf(P.mode).ph;
    k.section.value = s.section || '';
    k.per.value = s.per || '';
    k.agg.value = s.agg || '';
    fillRange();
    k.fill.value = s.fill || '';
    k.smooth.value = s.smooth || '';
    k.goal.value = s.goal != null ? String(s.goal) : '';
    k.weekstart.value = s.weekstart === 'sun' ? 'sun' : '';
    k.filter.value = (s.filters || []).join('; ');
    k.title.value = s.title || '';
    k.width.value = s.width || '';
    k.height.value = s.height || '';
    setSeg(P.r.types, 'data-type', s.type || 'line', 'aria-checked');
    setSeg(P.r.styles, 'data-style', s.style || '');
    P.r.styles.hidden = (s.type || 'line') !== 'line';
    P.r.primary.textContent = P.target >= 0 ? 'Update chart' : 'Insert chart';
    renderSources();
    if (!P.specFocus) k.spec.value = NC.serializeSpec(s, true);
    if (s.x || s.y || s.fill || s.smooth || s.goal != null || (s.filters || []).length || s.weekstart) P.r.more.open = true;
  }
  function modeOf(id) { for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i]; return MODES[0]; }
  function setSeg(box, attr, val, aria) {
    Array.prototype.forEach.call(box.querySelectorAll('[' + attr + ']'), function (b) {
      var on = b.getAttribute(attr) === val;
      b.classList.toggle('on', on);
      b.setAttribute(aria || 'aria-selected', on ? 'true' : 'false');
    });
  }
  function fillRange() {
    var cur = P.spec.range || '', list = RANGES.slice();
    var custom = cur && !list.some(function (o) { return o[0] === cur; });
    if (custom) list.push([cur, cur]);
    if (P.r.rangebox && document.activeElement !== P.k.rangetext) { P.r.rangebox.hidden = !custom; if (custom) P.k.rangetext.value = cur; }
    list.push(['\u0001', 'Custom…']);
    P.k.range.innerHTML = opts(list, cur);
  }
  function renderSources() {
    var s = P.spec.sources, me = activeName(), html = '';
    var list = s.length ? s : ['this'];
    list.forEach(function (n, i) {
      var label = NC.isThis(n) ? 'This note' + (me ? ' · ' + me : '') : n;
      html += '<span class="nc-chip' + (NC.isThis(n) ? ' nc-chip-this' : '') + '"><span class="nc-chip-t">' + esc(label) + '</span>' +
        (list.length > 1 || !NC.isThis(n) ? '<button type="button" class="nc-chip-x" data-act="rmsrc" data-i="' + i + '" aria-label="Remove ' + esc(label) + '">×</button>' : '') + '</span>';
    });
    P.r.srcchips.innerHTML = html;
    var have = {};
    list.forEach(function (n) { have[NC.isThis(n) ? '\u0000this' : n.toLowerCase()] = 1; });
    var o = '<option value="">Add a note…</option>';
    if (!have['\u0000this']) o += '<option value="\u0000this">This note</option>';
    roomList().forEach(function (n) { if (n !== me && !have[n.toLowerCase()]) o += '<option value="' + esc(n) + '">' + esc(n) + '</option>'; });
    P.k.addsrc.innerHTML = o;
  }
  function setRule(src) {
    var s = P.spec, rest = s.rules.slice(1);
    s.rules = [{ kind: P.mode, src: src }].concat(rest);
    if (P.mode === 'pattern' && !String(src).trim()) s.rules = rest;
    P.byMode[P.mode] = src;
  }
  function changed(delay, keepSpecText) {
    if (!keepSpecText && !P.specFocus) P.k.spec.value = NC.serializeSpec(P.spec, true);
    saveSoon();
    schedule(delay == null ? 120 : delay);
  }

  // ---- events -----------------------------------------------------------------------------
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k'), s = P.spec;
    if (!k) return;
    switch (k) {
      case 'rule': setRule(t.value); break;
      case 'section': s.section = t.value.trim(); break;
      case 'rangetext': {
        var rv = t.value.trim();
        var okR = !rv || !!NC.parseRange(rv, NC.todayOf());
        t.classList.toggle('nc-bad', !okR);
        if (!okR) return;
        s.range = rv;
        break;
      }
      case 'smooth': s.smooth = Math.max(0, Math.min(365, parseInt(t.value, 10) || 0)); break;
      case 'goal': { var g = NC.parseNum(t.value.trim()); s.goal = g ? g.v : null; break; }
      case 'filter': s.filters = t.value.split(';').map(function (x) { return x.trim(); }).filter(Boolean); break;
      case 'title': s.title = t.value.trim(); break;
      case 'width': { var w = parseInt(t.value, 10); s.width = w >= 16 && w <= 240 ? w : 0; break; }
      case 'height': { var h = parseInt(t.value, 10); s.height = h >= 2 && h <= 40 ? h : 0; break; }
      case 'spec': {
        var sp = NC.parseSpec(t.value);
        P.spec = sp;
        var keep = P.specFocus;
        P.specFocus = true;
        syncForm();
        P.specFocus = keep;
        changed(150, true);
        return;
      }
      default: return;
    }
    changed();
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k'), s = P.spec;
    if (!k) return;
    switch (k) {
      case 'addsrc': {
        var v = t.value;
        if (!v) return;
        var list = s.sources.length ? s.sources.slice() : ['this'];
        list.push(v === '\u0000this' ? 'this' : v);
        s.sources = list.length === 1 && NC.isThis(list[0]) ? [] : list;
        renderSources();
        break;
      }
      case 'per': s.per = t.value; break;
      case 'agg': s.agg = t.value; break;
      case 'range':
        if (t.value === '\u0001') {
          P.r.rangebox.hidden = false;
          P.k.rangetext.value = s.range || '';
          P.k.rangetext.focus();
          return;
        }
        s.range = t.value;
        P.r.rangebox.hidden = true;
        break;
      case 'series': s.series = t.value; break;
      case 'x': s.x = t.value; break;
      case 'y': s.y = t.value; break;
      case 'fill': s.fill = t.value; break;
      case 'weekstart': s.weekstart = t.value; break;
      default: return;
    }
    changed(0);
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button, [data-tpl], [data-ex]') : null;
    if (!t || !P) return;
    var s = P.spec;
    if (t.hasAttribute('data-mode')) {
      P.byMode[P.mode] = P.k.rule.value;
      P.mode = t.getAttribute('data-mode');
      setSeg(P.r.modes, 'data-mode', P.mode);
      P.k.rule.value = P.byMode[P.mode] != null ? P.byMode[P.mode] : '';
      P.k.rule.placeholder = modeOf(P.mode).ph;
      s.rules = s.rules.slice(1);
      if (P.mode !== 'pattern' || P.k.rule.value.trim()) s.rules.unshift({ kind: P.mode, src: P.k.rule.value });
      if (P.mode === 'checklist' && !s.type) s.type = 'heatmap';
      syncForm(); changed(0);
      return;
    }
    if (t.hasAttribute('data-type')) {
      s.type = t.getAttribute('data-type');
      setSeg(P.r.types, 'data-type', s.type, 'aria-checked');
      P.r.styles.hidden = s.type !== 'line';
      // a ranking reads best by category: use the first text field if x is unset
      // (and undo that when the choice moves to a chart over time)
      var cat = catField();
      if (s.type === 'hbar' && !s.x && cat && cat !== s.series) { s.x = cat; P.autoX = cat; }
      else if (P.autoX && s.x === P.autoX && /^(line|spark|heatmap|scatter|histogram)$/.test(s.type)) { s.x = ''; P.autoX = null; }
      syncForm();
      changed(0);
      return;
    }
    if (t.hasAttribute('data-style')) {
      s.style = t.getAttribute('data-style');
      setSeg(P.r.styles, 'data-style', s.style);
      changed(0);
      return;
    }
    if (t.hasAttribute('data-tpl')) { applyTemplate(t.getAttribute('data-tpl')); return; }
    if (t.hasAttribute('data-ex')) {
      P.mode = 'pattern';
      s.rules = [{ kind: 'pattern', src: t.getAttribute('data-ex') }];
      syncForm(); changed(0);
      P.k.rule.focus();
      return;
    }
    var act = t.getAttribute('data-act');
    if (act === 'rmsrc') {
      var list = (s.sources.length ? s.sources.slice() : ['this']);
      list.splice(+t.getAttribute('data-i'), 1);
      s.sources = !list.length || (list.length === 1 && NC.isThis(list[0])) ? [] : list;
      renderSources(); changed(0);
    } else if (act === 'help') {
      var hb = P.r.help, on = hb.hidden;
      hb.hidden = !on;
      t.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) hb.innerHTML = helpHTML();
    } else if (act === 'unm') {
      P.showUnm = !P.showUnm; P.lastKey = ''; schedule(0);
    } else if (act === 'insert') commit();
    else if (act === 'copy') {
      copyText(NC.serializeSpec(P.spec, true)).then(function () { toast('Chart block copied', 'success'); }, function () { toast('Copy failed', 'error'); });
    } else if (act === 'mknote') makeSampleNote();
    else if (act === 'detach') { P.target = -1; P.r.primary.textContent = 'Insert chart'; schedule(0); }
  }
  function onKey(e) {
    if (e.key === 'Enter' && e.target === P.k.rule) { e.preventDefault(); schedule(0); }
  }
  // Escape: the open help first, then the panel (unless a field wants it)
  function onDocKey(e) {
    if (e.key !== 'Escape' || !P || !P.el.isConnected) return;
    var inPanel = P.el.contains(document.activeElement);
    if (!inPanel && document.activeElement && document.activeElement !== document.body) return;
    if (!P.r.help.hidden) { P.r.help.hidden = true; e.preventDefault(); e.stopPropagation(); return; }
    if (inPanel || !Cade.editor || !Cade.editor.hasFocus) { e.preventDefault(); e.stopPropagation(); close(); }
  }

  function applyTemplate(id) {
    var t = null;
    NC.TEMPLATES.forEach(function (x) { if (x.id === id) t = x; });
    if (!t) return;
    var keep = P.spec.sources, sec = P.spec.section;
    P.spec = NC.templateSpec(id);
    P.spec.sources = keep; P.spec.section = sec;
    P.spec.errors = [];
    P.tpl = t; P.autoX = null;
    syncForm(); changed(0);
    // in the one-column layout the preview sits above: bring it back into view
    var main = P.el.querySelector('.nc-main');
    if (main && !P.el.classList.contains('nc-wide') && main.scrollTop > 0) {
      try { main.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { main.scrollTop = 0; }
    }
  }
  function makeSampleNote() {
    var t = P.tpl, R = rooms();
    if (!t || !R || !R.write) return;
    var name = t.name + ' (sample)', list = roomList(), n = 2;
    while (list.indexOf(name) >= 0) name = t.name + ' (sample ' + n++ + ')';
    R.write(name, t.sample(NC.todayOf()), { create: true, reason: 'notecharts-sample' }).then(function () {
      if (!P) return;
      P.texts.delete(name);
      P.spec.sources = [name];
      renderSources(); changed(0);
      toast('Created “' + name + '” — the chart reads it now', 'success');
    }, function (err) { toast(err && err.code === 'offline' ? 'Offline — can’t create a note now' : 'Couldn’t create the note', 'error'); });
  }

  // ---- insert / update the block in the note ------------------------------------------
  function commit() {
    var v = Cade.editor;
    if (!v) { toast('Open a note first', 'error'); return; }
    if (v.state.readOnly) { toast('Read-only mode — editing is locked', 'error'); return; }
    var text = NC.serializeSpec(P.spec, true), doc = v.state.doc;
    if (P.target >= 0) {
      var b = null;
      findBlocks().forEach(function (x) { if (x.from === P.target) b = x; });
      if (b) {
        v.dispatch({ changes: { from: b.from, to: b.to, insert: text }, userEvent: 'input.chart' });
        toast('Chart updated', 'success');
        return;
      }
      toast('That chart block moved or was removed — inserting a new one', 'info');
      P.target = -1;
    }
    // on the caret's line when it is empty, else on a new line after it; a line after the block to stand on
    var L = doc.lineAt(v.state.selection.main.head), from, ins;
    if (!L.text.trim()) { from = L.from; ins = { from: L.from, to: L.to, insert: text }; }
    else { from = L.to + 1; ins = { from: L.to, to: L.to, insert: '\n' + text }; }
    if (ins.to >= doc.length) ins.insert += '\n';
    var end = from + text.length, newLen = doc.length - (ins.to - ins.from) + ins.insert.length;
    v.dispatch({ changes: ins, selection: { anchor: Math.min(end + 1, newLen) }, scrollIntoView: true, userEvent: 'input.chart' });
    P.target = from;
    P.r.primary.textContent = 'Update chart';
    toast('Chart inserted — it stays live as your notes change', 'success');
  }

  // ---- preview -------------------------------------------------------------------------
  function schedule(delay) {
    if (!P) return;
    clearTimeout(P.tm);
    P.tm = setTimeout(renderPreview, delay == null ? 120 : delay);
  }
  function measure() {
    if (P.metrics) return P.metrics;
    var probe = document.createElement('pre');
    probe.className = 'nc-chart';
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;margin:0;padding:0;white-space:pre';
    P.el.appendChild(probe);
    function w(t) { probe.textContent = t; return probe.getBoundingClientRect().width / t.length; }
    // whole-pixel characters and lines, so block bars join without seams
    var fs0 = parseFloat(getComputedStyle(probe).fontSize) || 12.5, c = w('00000000000000000000') || fs0 * 0.6;
    var ch = Math.max(6, Math.round(c)), k = ch / c, fs = fs0 * k;
    P.metrics = { ch: ch, fs: fs, lh: Math.floor(fs * 1.28), b: ch - w('⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿') * k, k: ch - w('████████████████████') * k, x: ch - w('────────────────────') * k };
    probe.remove();
    return P.metrics;
  }
  function px(v) { return Math.abs(v) > 0.02 ? v.toFixed(3) + 'px' : '0px'; }
  function renderPreview() {
    if (!P || !NC) return;
    var s = P.spec, m = measure(), box = P.r.preview;
    var cols = Math.max(16, Math.min(240, Math.floor((box.clientWidth - 24) / m.ch) || 40));
    var me = activeName(), opt = { cols: cols, thisName: me || 'this note', rooms: roomList() };
    var res = NC.run(s, function (n, isThis) { return getText(n, isThis); }, opt), sampleUsed = false;
    // a starter with no matching lines yet: show its sample (labelled)
    if (P.tpl && (res.status === 'nodata' || (res.status === 'ok' && res.meta.rows === 0)) && sameRule(s, P.tpl)) {
      var smp = P.tpl.sample(NC.todayOf());
      var res2 = NC.run(s, function () { return smp; }, opt);
      if (res2.status === 'ok') { res2.ex2 = res; res = res2; sampleUsed = true; }
    }
    P.res = res;
    P.r.badge.hidden = !sampleUsed;
    P.r.samplebar.hidden = !(sampleUsed && rooms() && rooms().write);
    // the chart
    var key = res.status + '\u0001' + res.text + '\u0001' + (res.message || '') + '\u0001' + m.ch;
    if (key !== P.lastKey) {
      P.lastKey = key;
      P.r.pvtitle.textContent = s.title || '';
      P.r.pvtitle.hidden = !s.title;
      var body = P.r.pvbody;
      if (res.status === 'ok') {
        body.className = 'nc-pv-body';
        body.innerHTML = '<pre class="nc-chart" role="img"></pre>';
        var pre = body.firstChild;
        pre.style.fontSize = m.fs.toFixed(3) + 'px'; pre.style.lineHeight = m.lh + 'px';
        pre.style.setProperty('--nc-adj-b', px(m.b)); pre.style.setProperty('--nc-adj-k', px(m.k)); pre.style.setProperty('--nc-adj-x', px(m.x));
        pre.innerHTML = NC.toHTML(res.lines, res.marks, 'nc-');
        pre.setAttribute('aria-label', (s.title ? s.title + ': ' : '') + (res.type || 'chart') + ' chart, ' + NC.summary(res));
      } else {
        body.className = 'nc-pv-body nc-pv-msg';
        body.innerHTML = previewMessage(res);
      }
    }
    P.r.meta.textContent = sampleUsed ? NC.summary(res) + ' · sample' : NC.summary(res);
    renderExtract(sampleUsed ? res.ex2 : res, sampleUsed);
    renderFieldSelects(res);
    P.r.footmsg.innerHTML = P.target >= 0 ? 'Editing the chart in your note · <button type="button" class="nc-link" data-act="detach">insert as new</button>' : '';
  }
  function sameRule(s, t) { var a = s.rules[0], b = t.spec.rules[0]; return a && b && a.kind === b.kind && a.src === b.src; }
  function previewMessage(res) {
    if (res.status === 'empty' || !P.spec.rules.length) return emptyHTML();
    if (res.status === 'loading') return '<p class="nc-faint">' + esc(res.message || 'Loading…') + '</p>';
    if (res.status === 'error') return '<p class="nc-err">' + esc(res.message) + '</p>';
    var src = res.meta.sources.length ? res.meta.sources.join(', ') : 'this note';
    return '<p>' + (res.meta.rows ? esc(res.message) : 'No lines in <b>' + esc(src) + '</b> match this rule yet.') + '</p>' +
      '<p class="nc-faint">Check the rule against a line of your note below, or pick a starter to see an example.</p>';
  }
  function emptyHTML() {
    return '<div class="nc-teach"><p><b>Charts from the numbers you already write.</b> A rule describes a line of your note; ' +
      'placeholders in angle brackets pick out the values.</p><div class="nc-ex">' +
      EXAMPLES.map(function (x) { return '<button type="button" class="nc-ex-row" data-ex="' + esc(x[0]) + '"><code>' + esc(x[0]) + '</code><span>' + esc(x[1]) + '</span></button>'; }).join('') +
      '</div><p class="nc-faint">Or pick a starter below. More in “How rules work”.</p></div>';
  }
  function helpHTML() {
    var rows = [
      ['&lt;date&gt;', '2026-12-08 · 12/8 · Dec 8 · 8 Dec 2026 · Tue, Dec 8'],
      ['&lt;number&gt;', '42 · -3.5 · 1,234 · 2.5k · 71.4 kg'],
      ['&lt;money&gt;', '$12.50 · €4,50 · 12 USD · (5.00)'],
      ['&lt;percent&gt;', '45% · 12.5 percent'],
      ['&lt;duration&gt;', '1h30 · 90 min · 7h 20m · 1:30'],
      ['&lt;time&gt;', '7:30 · 7:30 am · 19:05'],
      ['&lt;word&gt; &lt;text&gt; &lt;tag&gt;', 'one word · the rest of the line · #tag'],
      ['&lt;a|b|c&gt;', 'one of a list; &lt;bad=1|ok=2|good=3:mood&gt; maps to numbers']
    ];
    return '<p>Name a value with <code>&lt;number:kg&gt;</code> (<code>&lt;word:category&gt;</code>…); add <code>?</code> to make it optional. ' +
      'Spacing, case and dashes match loosely, and a space between two values also takes <code>:</code> <code>–</code> or <code>,</code>.</p>' +
      '<table class="nc-help-t">' + rows.map(function (r) { return '<tr><td><code>' + r[0] + '</code></td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
      '<p>Lines without a date take the nearest date above them — a heading like <code>## Dec 8</code> works. ' +
      '<b>Table</b> reads markdown tables by column; <b>key: value</b> reads lines like <code>sleep: 7h 20m</code>; <b>Checklist</b> counts <code>- [x]</code> items.</p>';
  }
  // matched / unmatched lines with the values highlighted
  function linesOf(name, isThis) {
    var t = getText(name, isThis);
    if (typeof t !== 'string') return null;
    if (P.linesCache && P.linesCache.t === t) return P.linesCache.l;
    var l = t.split('\n');
    P.linesCache = { t: t, l: l };
    return l;
  }
  function renderExtract(res, sampleUsed) {
    var st = P.r.status, s = P.spec, rule = s.rules[0];
    if (!res || !rule || !res.ex) {
      st.innerHTML = rule ? '' : '<span class="nc-faint">No rule yet.</span>';
      P.r.fields.innerHTML = ''; P.r.lines.innerHTML = '';
      if (res && res.status === 'error' && rule) st.innerHTML = '<span class="nc-err">' + esc(res.message) + '</span>';
      return;
    }
    var ex = res.ex, stats = ex.stats || [], err = stats.filter(function (x) { return x.error; })[0];
    var bits = [];
    if (err) bits.push('<span class="nc-err">' + esc(err.error) + '</span>');
    else {
      bits.push('<span class="nc-ok-t">' + ex.matchedLines + ' line' + (ex.matchedLines === 1 ? '' : 's') + ' match</span>');
      if (ex.unmatched) bits.push('<button type="button" class="nc-link" data-act="unm">' + (P.showUnm ? 'show matches' : ex.unmatched + ' unmatched') + '</button>');
    }
    if (s.rules.length > 1) bits.push('<span class="nc-faint">+' + (s.rules.length - 1) + ' more rule' + (s.rules.length > 2 ? 's' : '') + ' in the block text</span>');
    st.innerHTML = bits.join(' <span class="nc-dot">·</span> ');
    // fields
    P.r.fields.innerHTML = ex.fields.filter(function (f) { return !f.implicit; }).map(function (f) {
      return '<span class="nc-field"><b>' + esc(f.name) + '</b> ' + esc(f.type === 'auto' ? 'text' : f.type) + (f.unit ? ' · ' + esc(f.unit) : '') + (f.cur ? ' · ' + esc(f.cur) : '') + (f.ctx ? ' · from headings' : '') + '</span>';
    }).join('');
    // lines (first source only)
    var src = res.meta.sources[0], me = activeName() || 'this note';
    var L = src ? linesOf(src, src === me) : null, html = '';
    if (L) {
      var idx = [];
      if (P.showUnm) idx = (ex.unmatchedLines || []).slice(0, 12);
      else { var seen = {}; ex.rows.forEach(function (r) { if (r._src === src && !seen[r._i] && idx.length < 12) { seen[r._i] = 1; idx.push(r._i); } }); }
      var rowsByLine = {};
      ex.rows.forEach(function (r) { if (r._src === src) (rowsByLine[r._i] || (rowsByLine[r._i] = [])).push(r); });
      var vis = ex.fields.filter(function (f) { return !f.implicit; });
      idx.forEach(function (i) {
        var line = L[i] == null ? '' : L[i];
        var hl = (rule.kind === 'pattern' || rule.kind === 'regex') && !P.showUnm ? highlight(rule, line) : esc(line.length > 160 ? line.slice(0, 160) + '…' : line);
        var vals = !P.showUnm && rowsByLine[i] ? rowsByLine[i].slice(0, 2).map(function (r) {
          return vis.map(function (f) { return fmtCell(r[f.name], f, res); }).filter(Boolean).join(' · ');
        }).join(' | ') : '';
        html += '<div class="nc-line' + (P.showUnm ? ' nc-line-un' : '') + '"><span class="nc-ln">' + (i + 1) + '</span><code class="nc-lt">' + hl + '</code>' + (vals ? '<span class="nc-lv">' + esc(vals) + '</span>' : '') + '</div>';
      });
      if (!idx.length && !P.showUnm && !sampleUsed) html = '<div class="nc-faint nc-pad">No matching lines yet.</div>';
      if (sampleUsed) html = '<div class="nc-faint nc-pad">Showing the starter’s sample — your notes have no matching lines yet.</div>' + html;
    }
    P.r.lines.innerHTML = html;
  }
  function fmtCell(v, f, res) {
    if (v == null || v === '') return '';
    if (f.type === 'date') return typeof v === 'number' ? NC.fmtDay(v) : String(v);
    if (f.type === 'datetime') return typeof v === 'number' ? NC.fmtDay(Math.floor(v)) + ' ' + clock((v % 1) * 1440) : String(v);
    if (typeof v === 'number') return NC.fmtVal(v, { type: f.type === 'enumnum' || f.type === 'bool' ? 'number' : f.type, unit: f.unit, cur: f.cur });
    return String(v).length > 24 ? String(v).slice(0, 24) + '…' : String(v);
  }
  function catField() {
    var ex = P && P.res && P.res.ex, f = ex && ex.fields.filter(function (x) { return !x.implicit && /^(word|text|tag|enum|auto)$/.test(x.type); })[0];
    return f ? f.name : '';
  }
  function clock(m) { m = Math.round(m); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
  function highlight(rule, line) {
    var spans = NC.matchSpans(rule, line);
    if (!spans.length) return esc(line);
    var whole = spans[0], marks = spans.slice(1).sort(function (a, b) { return a.from - b.from; }), out = '', at = 0;
    out += esc(line.slice(0, whole.from));
    out += '<mark class="nc-m">';
    at = whole.from;
    marks.forEach(function (m) {
      if (m.from < at) return;
      out += esc(line.slice(at, m.from)) + '<mark class="nc-mv nc-mv' + (m.field % 6) + '">' + esc(line.slice(m.from, m.to)) + '</mark>';
      at = m.to;
    });
    out += esc(line.slice(at, whole.to)) + '</mark>' + esc(line.slice(whole.to));
    return out;
  }
  // series / x / y choices follow the extracted fields
  function renderFieldSelects(res) {
    var ex = res && res.ex;
    var fields = ex ? ex.fields : [], s = P.spec;
    var cats = [['', 'None']], all = [['', 'Auto']], nums = [['', 'Auto']];
    fields.forEach(function (f) {
      if (f.name === 'section' || f.name === 'text') { cats.push([f.name, f.name]); return; }
      all.push([f.name, f.name]);
      if (/^(?:word|text|tag|enum|auto)$/.test(f.type) || f.name === 'key') cats.push([f.name, f.name]);
      if (/^(?:number|money|percent|duration|enumnum|bool|time)$/.test(f.type)) nums.push([f.name, f.name]);
    });
    function put(sel, list, cur) {
      if (cur && !list.some(function (o) { return o[0].toLowerCase() === cur.toLowerCase(); })) list.push([cur, cur + ' (not found)']);
      var html = opts(list, cur || '');
      if (sel.__h !== html) { sel.__h = html; sel.innerHTML = html; }
      sel.value = cur || '';
      if (sel.value !== (cur || '')) Array.prototype.forEach.call(sel.options, function (o) { if (o.value.toLowerCase() === String(cur).toLowerCase()) sel.value = o.value; });
    }
    put(P.k.series, cats, s.series);
    put(P.k.x, all.slice(), s.x);
    put(P.k.y, nums, s.y);
  }

  Cade.registerWidget({
    name: TITLE,
    description: 'Live text charts from the numbers in your notes — rules like “<date>: <number>”, inserted as ```chart blocks',
    icon: '📈',
    tags: 'chart,charts,graph,plot,ascii,sparkline,heatmap,histogram,bar,line,track,tracker,log,data,stats,extract,weight,spending,habits,mood,note charts',
    open: function () { open(); },
    close: close,
  });
  window.__cadeNoteChartsBuilder = { open: function (blockText, from) { open(blockText, from); }, close: close };
})();
