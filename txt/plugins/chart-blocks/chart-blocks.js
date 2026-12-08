/* Chart blocks — renders each ```chart block as a live text chart drawn from
 * the notes it names (the block format and rule language are documented at
 * the top of widgets/notecharts/notecharts-engine.js):
 *
 *   ```chart
 *   title: Weight
 *   source: Health log
 *   rule: <date>: <number:kg>
 *   per: week
 *   type: line
 *   ```
 *
 * A closed block is a card: the chart, then a bar (what it shows · ✎ edit ·
 * ⧉ copy · bake · open in Note Charts). Tapping the chart or ✎ shows the spec
 * as text with the live chart under it; ✓ Done, Escape or moving the
 * selection out closes it again. "Bake" replaces the block with the chart as
 * plain text (one undo step brings the block back). Cursor motion steps over
 * a card; typing right before or after one goes on its own line.
 *
 * Live: a chart redraws ~300 ms after its note changes (for "this note"), and
 * when a named note changes here or on another device (roomsApi.onChange +
 * watch, held only while a chart that needs them is on screen). A chart
 * fills the editor's width (columns = content width ÷ the mono character
 * width) unless the block fixes "width:". Midnight redraws date ranges.
 *
 * Cheap by design (the postcard-view pattern): a StateField keeps the chart
 * blocks; while a note has no "```chart" line an edit only looks at the
 * lines it touched; with charts, an edit that touches a ``` line rescans,
 * any other edit maps the blocks and re-reads only the one it hit. Widgets
 * are equal by content hash, so CM keeps their DOM. The engine
 * (widgets/notecharts/notecharts-engine.js) loads with the first chart, and
 * caches extraction per note text and rules. The block finder is pure and
 * exported for node tests. */
(function () {
  'use strict';

  var OPEN_RE = /^```chart(?:[ \t]|$)/i;
  var MAX_SPAN = 3000;   // a change spanning more lines than this just rescans
  function isFence(t) { return t.charCodeAt(0) === 96 && t.lastIndexOf('```', 0) === 0; }
  function hash(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h.toString(36) + s.length.toString(36);
  }
  function mkBlock(doc, from, to) {
    var text = doc.sliceString(from, to);
    return { from: from, to: to, text: text, h: hash(text) };
  }
  // Whole doc: n = lines starting with ```chart (paired or not); blocks = the
  // closed chart fences (the core's rule: any line starting with ``` opens or
  // closes a fence).
  function scan(doc) {
    var blocks = [], n = 0, open = -1, ch = false, pos = 0;
    for (var it = doc.iterLines(); !it.next().done;) {
      var t = it.value, from = pos;
      pos += t.length + 1;
      if (t.charCodeAt(0) !== 96 || !isFence(t)) continue;
      var isCh = OPEN_RE.test(t);
      if (isCh) n++;
      if (open < 0) { open = from; ch = isCh; }
      else { if (ch) blocks.push(mkBlock(doc, open, from + t.length)); open = -1; }
    }
    return { n: n, blocks: blocks };
  }
  // Which blocks show their spec ("1"): the one opened with ✎ (it starts at
  // `edit`) while a selection end is inside it, and any block a selection end
  // is strictly inside (search, undo — motion can't get in: cards are atomic).
  function openKey(sel, blocks, edit) {
    var k = '';
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i], on = false;
      for (var j = 0; j < sel.ranges.length && !on; j++) {
        var r = sel.ranges[j];
        if (b.from === edit) on = (r.head >= b.from && r.head <= b.to) || (r.anchor >= b.from && r.anchor <= b.to);
        else on = (r.head > b.from && r.head < b.to) || (r.anchor > b.from && r.anchor < b.to);
      }
      k += on ? '1' : '0';
    }
    return k;
  }
  // The block's body (between the fences) and its title from the info string.
  function bodyOf(text) {
    var ls = String(text).split('\n'), head = ls.shift() || '';
    if (ls.length && isFence(ls[ls.length - 1])) ls.pop();
    return { info: head.replace(/^```\s*chart\b\s*/i, '').trim(), body: ls.join('\n') };
  }
  // The text a chart bakes to: a plain ```text block (title line + chart).
  function bakedBlock(chartText) { return '```text\n' + chartText + '\n```'; }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scan: scan, openKey: openKey, bodyOf: bodyOf, bakedBlock: bakedBlock, hash: hash, OPEN_RE: OPEN_RE };
    return;
  }
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade, CM = Cade.CM;
  if (!CM || !CM.StateField || !CM.StateEffect || !CM.Decoration || !CM.WidgetType || !CM.EditorView || !CM.ViewPlugin) return;
  Cade.loadCSS('chart-blocks.css');
  var StateField = CM.StateField, Decoration = CM.Decoration, WidgetType = CM.WidgetType, EditorView = CM.EditorView;
  var editFx = CM.StateEffect.define();   // value: the from of the block to show as text, or -1
  var BASE = Cade.baseURL();
  var ENGINE_URL = /plugins\/chart-blocks\/$/.test(BASE) ? BASE.replace(/plugins\/chart-blocks\/$/, 'widgets/notecharts/notecharts-engine.js') : './txt/widgets/notecharts/notecharts-engine.js';

  // ---- engine (shared with the Note Charts builder) ---------------------------------
  var NC = window.__cadeNoteCharts || null, engineP = null;
  function loadEngine() {
    if (NC) return Promise.resolve(NC);
    if (window.__cadeNoteCharts) { NC = window.__cadeNoteCharts; return Promise.resolve(NC); }
    if (!engineP) {
      engineP = window.__cadeNoteChartsP || new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = ENGINE_URL; s.async = true;
        s.onload = function () { if (window.__cadeNoteCharts) res(window.__cadeNoteCharts); else rej(new Error('chart engine missing')); };
        s.onerror = function () { rej(new Error('chart engine failed to load')); };
        document.head.appendChild(s);
      });
      window.__cadeNoteChartsP = engineP;
      engineP.then(function (E) { NC = E; redrawAll(true); }, function () { engineP = null; window.__cadeNoteChartsP = null; mounted.forEach(function (w) { showMsg(w, 'error', 'The chart engine couldn’t load — check the connection and reopen the note.'); }); });
    }
    return engineP;
  }
  function toast(m, t) { try { Cade.showToast(m, t || 'info', 1800); } catch (e) {} }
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
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ---- note texts --------------------------------------------------------------------
  var R = function () { return Cade.roomsApi || null; };
  var thisDoc = null, thisText = '';
  var rooms = new Map();          // name → text | null (missing); absent = not read yet
  var reading = new Map();        // name → Promise
  function activeName() { try { var r = R(); return r ? r.activeRoom() : ''; } catch (e) { return ''; } }
  function roomList() { try { var r = R(); return r ? r.list() : []; } catch (e) { return []; } }
  function textOfThis(view) {
    var d = view.state.doc;
    if (d !== thisDoc) { thisDoc = d; thisText = d.toString(); }
    return thisText;
  }
  function readRoom(name) {
    if (reading.has(name)) return;
    var r = R();
    if (!r || !r.read) { rooms.set(name, null); return; }
    var p = Promise.resolve().then(function () { return r.read(name); });
    reading.set(name, p);
    p.then(function (t) { reading.delete(name); rooms.set(name, typeof t === 'string' ? t : null); redrawFor(name); },
      function () { reading.delete(name); rooms.set(name, null); redrawFor(name); });
  }
  function getter(view) {
    var me = activeName();
    return function (name, isThis) {
      if (isThis || name === me) return textOfThis(view);
      if (rooms.has(name)) return rooms.get(name);
      readRoom(name);
      return undefined;
    };
  }

  // ---- live wiring (only while charts are on screen) -------------------------------
  var mounted = new Set(), offChange = null, offWatch = null, watched = '', dayTimer = 0, lastDay = '', offSwitch = null;
  function subscribe() {
    var r = R();
    if (!offChange && r && r.onChange) {
      try {
        offChange = r.onChange(function (name, text, info) {
          if (name === activeName() && (!info || info.source === 'editor')) return;   // the open note: we read the editor
          if (info && info.kind === 'delete') rooms.set(name, null);
          else if (typeof text === 'string') rooms.set(name, text);
          else rooms.delete(name);
          if (info && info.kind === 'rename' && info.from) rooms.set(info.from, null);
          redrawFor(name, 120);
        });
      } catch (e) { offChange = null; }
    }
    if (!dayTimer) {
      lastDay = new Date().toDateString();
      dayTimer = setInterval(function () { var d = new Date().toDateString(); if (d !== lastDay) { lastDay = d; redrawAll(true); } }, 60000);
    }
    if (!offSwitch) {
      var h = function () { thisDoc = null; rooms.clear(); };
      document.addEventListener('cade-room-switched', h);
      offSwitch = function () { document.removeEventListener('cade-room-switched', h); };
    }
  }
  function unsubscribeSoon() {
    setTimeout(function () {
      if (mounted.size) return;
      if (offChange) { try { offChange(); } catch (e) {} offChange = null; }
      if (offWatch) { try { offWatch(); } catch (e) {} offWatch = null; watched = ''; }
      if (dayTimer) { clearInterval(dayTimer); dayTimer = 0; }
      if (offSwitch) { offSwitch(); offSwitch = null; }
      rooms.clear();
    }, 4000);
  }
  // keep other devices' edits of the named notes coming while they are charted
  function updateWatch() {
    var names = {}, me = activeName();
    mounted.forEach(function (w) { (w.deps || []).forEach(function (n) { if (n !== me) names[n] = 1; }); });
    var list = Object.keys(names).sort(), key = list.join('\u0001');
    if (key === watched) return;
    watched = key;
    if (offWatch) { try { offWatch(); } catch (e) {} offWatch = null; }
    var r = R();
    if (list.length && r && r.watch) { try { offWatch = r.watch(list); } catch (e) { offWatch = null; } }
  }
  var redrawTimers = new Map();
  function redrawFor(name, delay) {
    mounted.forEach(function (w) {
      if (!w.deps || w.deps.indexOf(name) < 0) return;
      if (delay) { clearTimeout(redrawTimers.get(w)); redrawTimers.set(w, setTimeout(function () { redrawTimers.delete(w); draw(w); }, delay)); }
      else draw(w);
    });
  }
  function redrawAll(force) { mounted.forEach(function (w) { if (force) w.key = ''; draw(w); }); }

  // ---- measuring: columns and the mono font's glyph widths --------------------------
  var metrics = null;   // { ch, fs, lh, adj: { b, k, x }, font }
  // A hidden probe inside the editor, styled like a chart (so phone-size rules
  // apply), measured once per font and again after a resize. The font size is
  // nudged so a character is a whole number of pixels wide and the line
  // height is whole pixels: block bars then join without seams. Braille, block
  // and box glyphs a fallback font draws wider or narrower get the digit's
  // width back through letter-spacing.
  function measure(view) {
    var probe = document.createElement('pre');
    probe.className = 'cm-nc-chart';
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;margin:0;padding:0;white-space:pre';
    (view && view.dom && view.dom.isConnected ? view.dom : document.body).appendChild(probe);
    var cs = getComputedStyle(probe), font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    if (metrics && metrics.font === font) { probe.remove(); return metrics; }
    function w(t) { probe.textContent = t; return probe.getBoundingClientRect().width / t.length; }
    var N = 20, fs0 = parseFloat(cs.fontSize) || 13, c = w(Array(N + 1).join('0')) || fs0 * 0.6;
    var ch = Math.max(6, Math.round(c)), k = ch / c, fs = fs0 * k;
    var adj = { b: ch - w(Array(N + 1).join('\u28ff')) * k, k: ch - w(Array(N + 1).join('\u2588')) * k, x: ch - w(Array(N + 1).join('\u2500')) * k };
    probe.remove();
    metrics = { ch: ch, fs: fs, lh: Math.floor(fs * 1.28), adj: adj, font: font };
    return metrics;
  }
  var contentW = 0;
  function colsFor(w) {
    var view = w.view, m = measure(view);
    if (!contentW) { try { contentW = view.contentDOM.clientWidth; } catch (e) { contentW = 0; } if (!contentW) contentW = 600; }
    var box = w.el.querySelector('.cm-nc-box');
    var avail = Math.min(contentW - 8, box && box.clientWidth ? box.clientWidth : contentW) - 26;   // the box's padding + border
    return Math.max(16, Math.min(240, Math.floor(avail / m.ch)));
  }
  var ro = null;
  function observe(view) {
    if (ro || typeof ResizeObserver !== 'function') return;
    var lastW = 0;
    ro = new ResizeObserver(function () {
      var w0 = 0; try { w0 = view.contentDOM.clientWidth; } catch (e) {}
      if (Math.abs(w0 - lastW) < 4) return;
      lastW = w0; contentW = 0; metrics = null;
      redrawAll(false);
    });
    try { ro.observe(view.contentDOM); } catch (e) { ro = null; }
  }

  // ---- drawing -------------------------------------------------------------------------
  var heights = new Map();   // block hash → last drawn height (estimatedHeight)
  function setMeta(w, text) { var m = w.el.querySelector('.cm-nc-meta'); if (m) m.textContent = text; }
  function showMsg(w, kind, html) {
    w.body.className = 'cm-nc-body cm-nc-msg cm-nc-' + kind;
    w.body.innerHTML = html;
    w.pre = null;
    remember(w);
  }
  function remember(w) {
    requestAnimationFrame(function () {
      if (!w.el.isConnected) return;
      var h = w.el.offsetHeight;
      if (h) heights.set(w.h, h);
      try { w.view.requestMeasure(); } catch (e) {}
    });
  }
  var HELP = 'A chart needs a rule that finds numbers in your notes, e.g. <code>rule: &lt;date&gt;: &lt;number&gt;</code> for lines like <code>2026-12-08: 71.4</code>.';
  function draw(w) {
    if (!w.el.isConnected && w.drawn) return;
    if (!NC) { loadEngine(); if (!w.drawn) showMsg(w, 'loading', 'Loading chart…'); return; }
    var parts = bodyOf(w.text), spec = NC.specFor(parts.body);
    if (!spec.title && parts.info) { spec = JSON.parse(JSON.stringify(spec)); spec.title = parts.info; }
    w.title.textContent = spec.title || '';
    w.title.hidden = !spec.title;
    var cols = colsFor(w), me = activeName(), thisName = me || 'this note';
    var res = NC.run(spec, getter(w.view), { cols: cols, thisName: thisName, rooms: roomList() });
    var deps = (res.meta.sources || []).concat(res.meta.pending || [], res.meta.missing || []);
    if (!spec.sources.length || spec.sources.some(function (s) { return NC.isThis(s); })) deps.push(me);
    w.deps = deps; w.usesThis = deps.indexOf(me) >= 0;
    updateWatch();
    w.res = res; w.drawn = true;
    var srcs = res.meta.sources.filter(function (n) { return n !== thisName; });
    var meta = [NC.summary(res, { unmatched: w.live }), srcs.length ? 'from ' + srcs.join(', ') : ''].filter(Boolean).join(' · ');
    var key = res.status + '\u0001' + res.text + '\u0001' + (res.message || '') + '\u0001' + meta + '\u0001' + (w.live ? notesOf(res) : '') + '\u0001' + (metrics ? metrics.font : '');
    if (key === w.key) return;
    w.key = key;
    w.el.classList.toggle('cm-nc-fixed', !!spec.width);
    if (res.status === 'ok') {
      var m = metrics || measure(w.view);
      if (!w.pre) { w.body.innerHTML = '<pre class="cm-nc-chart"></pre>'; w.pre = w.body.firstChild; }
      w.body.className = 'cm-nc-body';
      w.pre.style.fontSize = m.fs.toFixed(3) + 'px';
      w.pre.style.lineHeight = m.lh + 'px';
      w.pre.style.setProperty('--nc-adj-b', adjPx(m.adj.b));
      w.pre.style.setProperty('--nc-adj-k', adjPx(m.adj.k));
      w.pre.style.setProperty('--nc-adj-x', adjPx(m.adj.x));
      w.pre.innerHTML = NC.toHTML(res.lines, res.marks, 'cm-nc-');
      w.pre.setAttribute('role', 'img');
      w.pre.setAttribute('aria-label', (spec.title ? spec.title + ': ' : '') + (res.type || 'chart') + ' chart, ' + NC.summary(res));
      var extra = w.live ? notesOf(res) : '';
      var note = w.body.querySelector('.cm-nc-notes');
      if (extra) { if (!note) { note = document.createElement('div'); note.className = 'cm-nc-notes'; w.body.appendChild(note); } note.innerHTML = extra; }
      else if (note) note.remove();
    } else if (res.status === 'loading') {
      showMsg(w, 'loading', esc(res.message || 'Loading…'));
    } else if (res.status === 'empty') {
      showMsg(w, 'empty', HELP + (w.live ? '' : ' Tap to edit.'));
    } else {
      var src = res.meta.sources.length ? res.meta.sources.join(', ') : 'this note';
      var msg = res.status === 'nodata' && res.message === 'No lines match the rule yet'
        ? 'No lines in <b>' + esc(src) + '</b> match ' + spec.rules.map(function (r) { return '<code>' + esc(r.src || r.kind) + '</code>'; }).join(' or ') + ' yet.'
        : esc(res.message || 'Nothing to chart');
      showMsg(w, res.status === 'error' ? 'error' : 'empty', msg + (w.live ? notesOf(res, true) : ''));
    }
    setMeta(w, meta);
    remember(w);
  }
  function adjPx(v) { return Math.abs(v) > 0.02 ? v.toFixed(3) + 'px' : '0px'; }
  function notesOf(res, inline) {
    var ns = (res.meta && res.meta.notes || []).filter(function (n) { return n.t === 'error' || n.t === 'warn'; });
    if (!ns.length) return '';
    var html = ns.slice(0, 4).map(function (n) { return '<div class="cm-nc-note cm-nc-note-' + n.t + '">' + esc(n.m) + '</div>'; }).join('');
    return inline ? '<div class="cm-nc-notes">' + html + '</div>' : html;
  }

  // ---- the widgets ------------------------------------------------------------------------
  var ICON = {
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
    bake: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h8"/></svg>',
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg>',
  };
  function Chart(b, live) { this.b = b; this.h = b.h; this.live = !!live; }
  Chart.prototype = Object.create(WidgetType.prototype);
  Chart.prototype.constructor = Chart;
  Chart.prototype.eq = function (o) { return o.h === this.h && o.live === this.live; };
  Object.defineProperty(Chart.prototype, 'estimatedHeight', {
    get: function () { return heights.get(this.h) || 220; },
  });
  Chart.prototype.toDOM = function (view) {
    var wrap = document.createElement('div');
    wrap.className = 'cm-nc' + (this.live ? ' cm-nc-live' : '');
    wrap.setAttribute('contenteditable', 'false');
    wrap.innerHTML = '<div class="cm-nc-box">' +
      '<div class="cm-nc-title" hidden></div>' +
      '<div class="cm-nc-body"></div>' +
      '<div class="cm-nc-bar"><span class="cm-nc-meta"></span><span class="cm-nc-acts">' +
      (this.live ? '' : '<button type="button" tabindex="-1" data-act="edit" title="Edit the chart’s spec" aria-label="Edit">' + ICON.edit + '</button>') +
      '<button type="button" tabindex="-1" data-act="copy" title="Copy the chart as text" aria-label="Copy">' + ICON.copy + '</button>' +
      '<button type="button" tabindex="-1" data-act="bake" title="Bake: replace the block with the chart as plain text" aria-label="Bake">' + ICON.bake + '<span>Bake</span></button>' +
      '<button type="button" tabindex="-1" data-act="open" title="Open in Note Charts" aria-label="Open in Note Charts">' + ICON.open + '</button>' +
      '</span></div></div>';
    var w = { el: wrap, view: view, text: this.b.text, h: this.h, live: this.live, key: '', drawn: false, pre: null, deps: null,
      body: wrap.querySelector('.cm-nc-body'), title: wrap.querySelector('.cm-nc-title') };
    wrap.__nc = w;
    mounted.add(w);
    if (mounted.size === 1) subscribe();
    observe(view);
    wrap.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep focus; no caret drag
    wrap.addEventListener('click', function (e) { onClick(wrap, e); });
    draw(w);
    return wrap;
  };
  Chart.prototype.updateDOM = function (dom, view) {
    var w = dom.__nc;
    if (!w || w.live !== this.live) return false;
    w.text = this.b.text; w.h = this.h; w.view = view;
    if (this.live) { clearTimeout(w.tm); w.tm = setTimeout(function () { draw(w); }, 120); }
    else draw(w);
    return true;
  };
  Chart.prototype.ignoreEvent = function () { return true; };
  Chart.prototype.destroy = function (dom) {
    var w = dom.__nc;
    if (w) { clearTimeout(w.tm); mounted.delete(w); redrawTimers.delete(w); }
    if (!mounted.size) unsubscribeSoon(); else updateWatch();
  };

  // the block a widget belongs to, now
  function blockAt(view, wrap, live) {
    var v = view.state.field(field, false);
    if (!v) return null;
    var pos;
    try { pos = view.posAtDOM(wrap); } catch (x) { return null; }
    for (var i = 0; i < v.blocks.length; i++) {
      var b = v.blocks[i];
      if (live ? (pos >= b.from && pos <= b.to + 1) : b.from === view.state.doc.lineAt(Math.min(pos, view.state.doc.length)).from) return b;
    }
    return null;
  }
  function onClick(wrap, e) {
    var w = wrap.__nc, view = w.view;
    var btn = e.target.closest ? e.target.closest('[data-act]') : null, act = btn ? btn.getAttribute('data-act') : '';
    if (!act && w.live) return;
    e.preventDefault(); e.stopPropagation();
    var blk = blockAt(view, wrap, w.live);
    if (!blk) return;
    var st = view.state, doc = st.doc;
    if (!act || act === 'edit') {
      var L = doc.lineAt(blk.from), at = Math.min(doc.length, L.to + 1);
      view.dispatch({ selection: { anchor: at }, effects: editFx.of(blk.from), scrollIntoView: true, userEvent: 'select' });
      view.focus();
    } else if (act === 'copy') {
      if (!w.res || w.res.status !== 'ok') { toast('Nothing to copy yet', 'info'); return; }
      copyText(NC.bakeText(w.res)).then(function () { toast('Chart copied as text', 'success'); }, function () { toast('Copy failed', 'error'); });
    } else if (act === 'bake') {
      if (st.readOnly) { toast('Read-only mode — editing is locked', 'error'); return; }
      if (!w.res || w.res.status !== 'ok') { toast('Nothing to bake yet', 'info'); return; }
      view.dispatch({ changes: { from: blk.from, to: blk.to, insert: bakedBlock(NC.bakeText(w.res)) }, effects: editFx.of(-1), userEvent: 'input.bake' });
      toast('Chart baked into text — undo brings the live chart back', 'success');
    } else if (act === 'open') {
      var from = blk.from;
      var go = function () {
        var B = window.__cadeNoteChartsBuilder;
        if (B && B.open) { B.open(blk.text, from); return true; }
        return false;
      };
      if (!go()) {
        try { Cade.runCommand('Note Charts'); } catch (x) {}
        var tries = 0, t = setInterval(function () { if (go() || ++tries > 40) clearInterval(t); }, 100);
      }
    }
  }

  // ✓ Done at the end of the opening fence while a block shows its spec.
  function Done(from) { this.from = from; }
  Done.prototype = Object.create(WidgetType.prototype);
  Done.prototype.constructor = Done;
  Done.prototype.eq = function (o) { return o.from === this.from; };
  Done.prototype.toDOM = function (view) {
    var b = document.createElement('button');
    b.type = 'button'; b.tabIndex = -1; b.className = 'cm-nc-done'; b.textContent = '✓ Done';
    b.title = 'Show the chart (Esc)';
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeEdit(view); });
    return b;
  };
  Done.prototype.ignoreEvent = function () { return true; };
  function closeEdit(view) {
    var v = view.state.field(field, false);
    if (!v || v.key.indexOf('1') < 0) return false;
    var b = null;
    for (var i = 0; i < v.blocks.length; i++) if (v.key.charAt(i) === '1') { b = v.blocks[i]; break; }
    var doc = view.state.doc, at = b ? (b.to < doc.length ? b.to + 1 : b.to) : view.state.selection.main.head;
    view.dispatch({ selection: { anchor: at }, effects: editFx.of(-1), scrollIntoView: true, userEvent: 'select' });
    return true;
  }

  // ---- state field ---------------------------------------------------------------------
  function fenceTouched(tr) {
    var hit = false, od = tr.startState.doc, nd = tr.state.doc;
    tr.changes.iterChanges(function (fa, ta, fb, tb) {
      if (hit) return;
      var i, a = od.lineAt(fa).number, b = od.lineAt(ta).number;
      if (b - a > MAX_SPAN) { hit = true; return; }
      for (i = a; i <= b && !hit; i++) if (isFence(od.line(i).text)) hit = true;
      a = nd.lineAt(fb).number; b = nd.lineAt(tb).number;
      if (b - a > MAX_SPAN) { hit = true; return; }
      for (i = a; i <= b && !hit; i++) if (isFence(nd.line(i).text)) hit = true;
    });
    return hit;
  }
  function chartTyped(tr) {
    var hit = false, nd = tr.state.doc;
    tr.changes.iterChanges(function (fa, ta, fb, tb) {
      if (hit) return;
      var a = nd.lineAt(fb).number, b = nd.lineAt(tb).number;
      if (b - a > MAX_SPAN) { hit = true; return; }
      for (var i = a; i <= b && !hit; i++) { var t = nd.line(i).text; if (t.charCodeAt(0) === 96 && OPEN_RE.test(t)) hit = true; }
    });
    return hit;
  }
  function remap(tr, blocks) {
    var ch = tr.changes, nd = tr.state.doc, out = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i], from = ch.mapPos(b.from, 1), to = ch.mapPos(b.to, -1);
      if (ch.touchesRange(b.from, b.to)) { out.push(mkBlock(nd, from, to)); continue; }
      if (from === b.from && to === b.to) { out.push(b); continue; }
      out.push({ from: from, to: to, text: b.text, h: b.h });
    }
    return out;
  }
  var RAW = Decoration.line({ class: 'cm-nc-rawl' });
  function build(doc, blocks, key) {
    var out = [], atoms = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (key.charAt(i) === '0') {
        var c = Decoration.replace({ widget: new Chart(b, false), block: true }).range(b.from, b.to);
        out.push(c); atoms.push(c);
        continue;
      }
      var a = doc.lineAt(b.from), z = doc.lineAt(b.to);
      out.push(Decoration.widget({ widget: new Done(b.from), side: 1 }).range(a.to));
      for (var l = a.number; l <= z.number; l++) out.push(RAW.range(doc.line(l).from));
      out.push(Decoration.widget({ widget: new Chart(b, true), block: true, side: 1 }).range(b.to));
    }
    return { deco: out.length ? Decoration.set(out, true) : Decoration.none, atom: atoms.length ? Decoration.set(atoms) : Decoration.none };
  }
  function fxEdit(tr, edit) {
    for (var i = 0; i < tr.effects.length; i++) if (tr.effects[i].is(editFx)) edit = tr.effects[i].value;
    return edit;
  }
  function compute(v, st, tr) {
    var sc, edit = v ? v.edit : -1;
    if (tr && tr.docChanged && edit >= 0) edit = tr.changes.mapPos(edit, 1);
    if (tr && tr.effects.length) edit = fxEdit(tr, edit);
    if (!v) sc = scan(st.doc);
    else if (tr.docChanged) {
      if (!v.n) { if (!chartTyped(tr)) return v; sc = scan(st.doc); }   // the common case: no charts
      else if (fenceTouched(tr)) sc = scan(st.doc);
      else sc = { n: v.n, blocks: v.blocks.length ? remap(tr, v.blocks) : v.blocks };
    } else if ((tr.selection || edit !== v.edit) && v.blocks.length) sc = v;
    else return v;
    if (!sc.blocks.length) return v && !v.blocks.length && v.n === sc.n ? v : { n: sc.n, blocks: sc.blocks, key: '', edit: -1, deco: Decoration.none, atom: Decoration.none };
    var key = openKey(st.selection, sc.blocks, edit);
    if (key.indexOf('1') < 0) edit = -1;
    if (v && sc === v && key === v.key && edit === v.edit) return v;
    var d = build(st.doc, sc.blocks, key);
    if (sc.n && !NC) loadEngine();
    return { n: sc.n, blocks: sc.blocks, key: key, edit: edit, deco: d.deco, atom: d.atom };
  }
  var field = StateField.define({
    create: function (st) { return compute(null, st, null); },
    update: function (v, tr) { return compute(v, tr.state, tr); },
    provide: function (f) {
      return [
        EditorView.decorations.from(f, function (v) { return v.deco; }),
        EditorView.atomicRanges.of(function (view) { var v = view.state.field(f, false); return v ? v.atom : Decoration.none; }),
      ];
    },
  });
  // Edges of a closed card are not places to type (see postcard-view): a caret
  // landing on one steps over the card, Backspace/Delete next to it steps
  // instead of merging, typing at an edge goes on its own line.
  function closedBlocks(v) {
    var out = [];
    for (var i = 0; i < v.blocks.length; i++) if (v.key.charAt(i) === '0') out.push(v.blocks[i]);
    return out;
  }
  var edgeGuard = CM.EditorState.transactionFilter.of(function (tr) {
    var v = tr.startState.field(field, false);
    if (!v || !v.blocks.length) return tr;
    var cards = closedBlocks(v);
    if (!cards.length) return tr;
    var doc = tr.startState.doc, ro = tr.startState.readOnly, i, b;
    if (tr.docChanged) {
      var n = 0, join = null, fix = null, typing = tr.isUserEvent('input') && !tr.isUserEvent('input.type.compose');
      tr.changes.iterChanges(function (fa, ta, fb, tb, ins) {
        n++;
        for (var k = 0; k < cards.length; k++) {
          var c = cards[k];
          if (!ins.length && ((fa === c.to && ta === c.to + 1) || (fa === c.from - 1 && ta === c.from))) join = c;
          else if (typing && ins.length && fa === ta) {
            var t = ins.toString();
            if (fa === c.to && t.charAt(0) !== '\n') fix = { at: fa, insert: '\n' + t, caret: fa + 1 + t.length };
            else if (fa === c.from && t.charAt(t.length - 1) !== '\n') fix = { at: fa, insert: t + '\n', caret: fa + t.length };
          }
        }
      });
      if (n !== 1) return tr;
      if (join && tr.isUserEvent('delete')) {
        var back = tr.isUserEvent('delete.backward');
        return { selection: { anchor: back ? Math.max(0, join.from - 1) : Math.min(doc.length, join.to + 1) }, scrollIntoView: true, userEvent: 'select' };
      }
      if (fix) return { changes: { from: fix.at, insert: fix.insert }, selection: { anchor: fix.caret }, scrollIntoView: true, userEvent: 'input.type' };
      return tr;
    }
    if (!tr.selection || tr.selection.ranges.length !== 1 || !tr.selection.main.empty) return tr;
    var h = tr.selection.main.head, prev = tr.startState.selection.main.head;
    for (i = 0; i < cards.length; i++) {
      b = cards[i];
      if (h !== b.from && h !== b.to) continue;
      if (tr.effects.some(function (e) { return e.is(editFx); })) return tr;
      var fwd = h === b.from ? prev < b.from : prev <= b.to;
      var spec = { effects: tr.effects, scrollIntoView: tr.scrollIntoView, userEvent: 'select' };
      if (fwd && b.to < doc.length) spec.selection = { anchor: b.to + 1 };
      else if (!fwd && b.from > 0) spec.selection = { anchor: b.from - 1 };
      else if (ro) return tr;
      else if (fwd) { spec.changes = { from: doc.length, insert: '\n' }; spec.selection = { anchor: doc.length + 1 }; }
      else { spec.changes = { from: 0, insert: '\n' }; spec.selection = { anchor: 0 }; }
      return spec;
    }
    return tr;
  });
  var escKey = CM.Prec.high(CM.keymap.of([{ key: 'Escape', run: closeEdit }]));
  // "this note" charts redraw a moment after the note changes (not on every key)
  var thisTimer = 0;
  var live = CM.ViewPlugin.define(function (view) {
    return {
      update: function (u) {
        if (!u.docChanged || !mounted.size) return;
        var any = false;
        mounted.forEach(function (w) { if (w.usesThis) any = true; });
        if (!any) return;
        clearTimeout(thisTimer);
        thisTimer = setTimeout(function () { mounted.forEach(function (w) { if (w.usesThis && w.el.isConnected) draw(w); }); }, 300);
      },
      destroy: function () { clearTimeout(thisTimer); if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; } },
    };
  });

  // The builder writes a spec into the block that starts at `from` (or at the caret).
  window.__cadeChartBlocks = {
    replace: function (from, text) {
      var view = Cade.editor;
      if (!view) return false;
      var v = view.state.field(field, false);
      if (!v) return false;
      for (var i = 0; i < v.blocks.length; i++) if (v.blocks[i].from === from) {
        view.dispatch({ changes: { from: from, to: v.blocks[i].to, insert: text }, userEvent: 'input.chart' });
        return true;
      }
      return false;
    },
    blocks: function () { var view = Cade.editor, v = view && view.state.field(field, false); return v ? v.blocks.map(function (b) { return { from: b.from, to: b.to, text: b.text }; }) : []; },
    redraw: function () { redrawAll(true); },
  };

  Cade.registerPlugin({ id: 'chart-blocks', ext: [field, edgeGuard, escKey, live] });
})();
