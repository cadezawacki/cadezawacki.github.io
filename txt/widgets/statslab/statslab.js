/* Stats Lab — a small statistics workbench for Cade.txt.
 *
 * Data in: paste numbers (any separators) or a table (CSV, TSV, Markdown,
 * aligned text), pick a table / number list / csv fence from the open note
 * (nearest the cursor first), or open a CSV file. A virtualized grid shows the
 * parsed columns with their detected type (numeric, categorical, date; tap a
 * chip to change it or leave a column out) and missing / unreadable cells.
 *
 * Summary: per-column descriptive statistics with a choice of quartile
 * method, frequency tables for categories, date ranges. Charts: histogram,
 * box plot, strip plot, scatter with fit and residuals, normal Q–Q, category
 * bars — SVG in the app theme, inserted into the note as images. Tests:
 * correlation (matrix too), simple regression, one-sample / Welch / pooled /
 * paired t-tests, one-way ANOVA, chi-square (from two columns or a table),
 * normality; each with assumption checks and a plain-English sentence, and
 * inserted as Markdown tables or copied as TSV.
 *
 * The maths, parsing and report text live in statslab-engine.js and the SVG
 * drawing in statslab-charts.js (both DOM-free, unit-tested by
 * statslab.test.js), loaded on first open.
 *
 * Storage (this device only): Cade.idbStore 'cade-statslab-session' (the
 * current data and choices, debounced, flushed on pagehide / close) and
 * 'cade-statslab-recent' (up to 12 recent datasets); Cade.store
 * 'cade-statslab-prefs' (quartile method, α).
 *
 * Sample data: the sleep study is the public-domain Cushny & Peebles (1905)
 * data analyzed by “Student” (1908); every other sample is synthetic,
 * generated for this widget.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('statslab.css');
  var ENGINE_URL = Cade.asset('statslab-engine.js'), CHARTS_URL = Cade.asset('statslab-charts.js');

  var PANEL_ID = 'statslab-panel';
  var TITLE = '📉 Stats Lab';
  var PREFS_KEY = 'cade-statslab-prefs', SESSION_KEY = 'cade-statslab-session', RECENT_KEY = 'cade-statslab-recent';
  var MAX_RECENT = 12, MAX_RECENT_TEXT = 2e6, MAX_FILE = 12e6, ROW_H = 28;
  var E = null, CH = null, S = null;

  var SAMPLES = [
    { id: 'sleep', title: 'Sleep study (1905)', blurb: 'Two drugs, ten patients — a paired t-test',
      text: 'Patient,Drug A,Drug B\n1,0.7,1.9\n2,-1.6,0.8\n3,-0.2,1.1\n4,-1.2,0.1\n5,-0.1,-0.1\n6,3.4,4.4\n7,3.7,5.5\n8,0.8,1.6\n9,0.0,4.6\n10,2.0,3.4',
      overrides: { Patient: 'ignore' }, tab: 'tests', test: { kind: 't', ttype: 'paired', a: 'Drug A', b: 'Drug B' } },
    { id: 'commute', title: 'Commute times', blurb: '40 trips in minutes — histogram, skew, normality',
      text: 'Minutes:\n8 11 31 43 34 35 24 18 23 35\n19 21 48 16 15 14 25 20 16 16\n22 21 20 25 14 16 17 12 27 56\n23 32 17 39 23 35 17 22 24 46',
      tab: 'charts', chart: { kind: 'hist', normal: true } },
    { id: 'study', title: 'Study hours and scores', blurb: '24 students — correlation and a regression line',
      text: 'Hours\tScore\n9.6\t91\n3.0\t65\n7.2\t74\n7.5\t75\n10.6\t84\n2.4\t67\n11.3\t86\n11.2\t88\n2.2\t59\n3.2\t60\n5.3\t65\n2.3\t56\n8.4\t76\n4.2\t65\n0.7\t54\n10.4\t89\n2.8\t66\n10.4\t87\n5.4\t71\n4.2\t64\n2.3\t69\n8.3\t75\n9.5\t75\n3.4\t60',
      tab: 'tests', test: { kind: 'reg', rx: 'Hours', ry: 'Score' } },
    { id: 'fert', title: 'Fertilizer trial', blurb: 'Three groups of plots — box plots and one-way ANOVA',
      text: 'Plot,Fertilizer,Yield (kg)\n1,A,19.8\n2,A,17.2\n3,A,20.0\n4,A,20.4\n5,A,22.1\n6,A,18.4\n7,A,18.9\n8,A,19.5\n9,A,19.6\n10,A,18.8\n11,B,21.0\n12,B,22.7\n13,B,20.4\n14,B,22.0\n15,B,22.0\n16,B,23.0\n17,B,22.6\n18,B,22.9\n19,B,20.4\n20,B,19.7\n21,C,17.5\n22,C,18.6\n23,C,21.0\n24,C,18.9\n25,C,20.1\n26,C,18.5\n27,C,20.4\n28,C,19.6\n29,C,20.0\n30,C,20.3',
      overrides: { Plot: 'ignore' }, tab: 'tests', test: { kind: 'anova', amode: 'group', avalue: 'Yield (kg)', agroup: 'Fertilizer' }, chart: { kind: 'box', group: 'Fertilizer', value: 'Yield (kg)' } },
    { id: 'coffee', title: 'Coffee survey', blurb: '60 answers — frequencies, bars and a chi-square test',
      text: 'Age group,Drink,Cups per day\n18–29,Espresso,1\n18–29,Espresso,2\n18–29,Latte,2\n30–49,Tea,2\n18–29,Espresso,1\n18–29,Espresso,1\n18–29,Latte,3\n50+,Tea,1\n30–49,Latte,2\n50+,Espresso,2\n50+,Espresso,3\n18–29,Espresso,2\n30–49,Tea,1\n30–49,Latte,1\n30–49,Latte,2\n30–49,Espresso,2\n30–49,Latte,2\n30–49,Tea,2\n50+,Tea,2\n30–49,Espresso,3\n30–49,Espresso,2\n50+,Tea,2\n50+,Tea,1\n30–49,Latte,3\n18–29,None,1\n18–29,Latte,0\n30–49,Latte,3\n30–49,Latte,2\n18–29,None,2\n50+,None,0\n18–29,Latte,0\n18–29,Latte,1\n50+,Latte,1\n18–29,Latte,2\n30–49,Espresso,2\n30–49,None,1\n18–29,Latte,1\n18–29,Espresso,4\n30–49,Tea,1\n30–49,Latte,2\n18–29,Espresso,1\n30–49,Espresso,1\n50+,Tea,3\n18–29,Espresso,4\n50+,Latte,3\n30–49,Latte,2\n50+,Tea,0\n50+,None,1\n18–29,Espresso,3\n18–29,Latte,2\n18–29,None,1\n50+,Latte,3\n30–49,Latte,3\n50+,Latte,1\n50+,None,0\n18–29,Latte,1\n18–29,Latte,0\n30–49,None,1\n18–29,Espresso,1\n30–49,None,0',
      tab: 'summary', test: { kind: 'chi', cmode: 'cols', ca: 'Age group', cb: 'Drink' }, chart: { kind: 'bars', bcol: 'Drink' } },
    { id: 'outcomes', title: 'Treatment outcomes', blurb: 'A ready-made contingency table — chi-square',
      text: '| Outcome | Drug | Placebo |\n| --- | ---: | ---: |\n| Improved | 34 | 21 |\n| No change | 18 | 24 |\n| Worse | 6 | 13 |',
      tab: 'tests', test: { kind: 'chi', cmode: 'table' } },
    { id: 'visits', title: 'Daily visits', blurb: 'Eight weeks of dates — a trend line over time',
      text: 'Date,Visits\n2026-03-01,426\n2026-03-02,470\n2026-03-03,547\n2026-03-04,466\n2026-03-05,449\n2026-03-06,516\n2026-03-07,416\n2026-03-08,386\n2026-03-09,501\n2026-03-10,529\n2026-03-11,576\n2026-03-12,451\n2026-03-13,533\n2026-03-14,379\n2026-03-15,458\n2026-03-16,470\n2026-03-17,460\n2026-03-18,609\n2026-03-19,462\n2026-03-20,499\n2026-03-21,440\n2026-03-22,483\n2026-03-23,542\n2026-03-24,522\n2026-03-25,534\n2026-03-26,554\n2026-03-27,540\n2026-03-28,415\n2026-03-29,485\n2026-03-30,580\n2026-03-31,599\n2026-04-01,650\n2026-04-02,548\n2026-04-03,533\n2026-04-04,515\n2026-04-05,489\n2026-04-06,604\n2026-04-07,616\n2026-04-08,563\n2026-04-09,592\n2026-04-10,684\n2026-04-11,510\n2026-04-12,485\n2026-04-13,589\n2026-04-14,564\n2026-04-15,656\n2026-04-16,602\n2026-04-17,616\n2026-04-18,579\n2026-04-19,535\n2026-04-20,678\n2026-04-21,637\n2026-04-22,676\n2026-04-23,635\n2026-04-24,650\n2026-04-25,534',
      tab: 'charts', chart: { kind: 'scatter', x: 'Date', y: 'Visits', fit: true }, test: { kind: 'reg', rx: 'Date', ry: 'Visits' } },
  ];
  var TABS = [['data', 'Data'], ['summary', 'Summary'], ['charts', 'Charts'], ['tests', 'Tests']];
  var CHART_KINDS = [['hist', 'Histogram'], ['box', 'Box'], ['strip', 'Strip'], ['scatter', 'Scatter'], ['qq', 'Q–Q'], ['bars', 'Bars']];
  var TEST_KINDS = [['corr', 'Correlation'], ['reg', 'Regression'], ['t', 't-test'], ['anova', 'ANOVA'], ['chi', 'χ²'], ['norm', 'Normality']];
  var TYPE_LABEL = { numeric: 'NUM', categorical: 'CAT', date: 'DATE', ignore: 'OFF' };
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------------------------------------------------------------- utils
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  // Typographic minus for display (never inside dates or exponents).
  function disp(s) { return String(s == null ? '' : s).replace(/(^|[\s(\[,:=;])-(?=[\d.∞])/g, '$1\u2212'); }
  function h(s) { return esc(disp(s)); }
  // A number cell / readout: typographic minus, and 4.9e-11 as 4.9 × 10⁻¹¹.
  var SUP = { '-': '⁻', '+': '', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function hn(s) {
    s = String(s == null ? '' : s);
    var m = /^([<≤]\s*)?(-?\d+(?:\.\d+)?)e([+-]?\d+)$/.exec(s.trim());
    if (m) s = (m[1] || '') + m[2] + '\u00a0×\u00a010' + m[3].replace(/./g, function (c) { return SUP[c]; });
    return h(s);
  }
  // Running text: e-notation inside a sentence (p = 4.9e-11) shown the same way.
  function hs(s) {
    return h(String(s == null ? '' : s).replace(/(\d+(?:\.\d+)?)e([+-]\d+)\b/g, function (_, m, e) {
      return m + '\u00a0×\u00a010' + e.replace(/./g, function (c) { return SUP[c]; });
    }));
  }
  // Micro-label text: uppercase, but symbols (α, μ₀, r², b₁…) keep their case.
  function lab(s) { return esc(s).replace(/([α-ωµ]+[₀-₉²³]*|[a-zA-Z][₀-₉²³]+|\b[a-z]\b(?=[\s)]|$))/g, '<span class="sl-nc">$1</span>'); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.el)); }
  function isTouch() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function hash(s) {
    var x = 5381, n = Math.min(s.length, 2e6);
    for (var i = 0; i < n; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0;
    return x.toString(36) + '.' + s.length.toString(36);
  }
  function firstLine(s) { return String(s || '').replace(/^\s+/, '').split('\n')[0].trim(); }
  function plural(n, w, ws) { return (n >= 10000 ? n.toLocaleString('en-US') : n) + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function ago(t) {
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 30) return Math.round(s / 86400) + ' d ago';
    return new Date(t).toLocaleDateString();
  }
  function copyText(t, what) {
    function ok() { toast((what || 'Copied') + ' — paste into a spreadsheet or note', 'success', 1800); }
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var done = document.execCommand('copy');
        ta.remove();
        if (done) ok(); else toast('Copy failed', 'error');
      } catch (e) { toast('Copy failed', 'error'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, legacy);
    else legacy();
  }
  function loadScript(url, name) {
    if (window[name]) return Promise.resolve(window[name]);
    var key = '__statslabLoading_' + name;
    if (window[key]) return window[key];
    var p = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { if (window[name]) resolve(window[name]); else reject(new Error('missing ' + name)); };
      s.onerror = function () { reject(new Error('could not load ' + url)); };
      document.head.appendChild(s);
    });
    window[key] = p;
    p.then(null, function () { window[key] = null; });
    return p;
  }
  function idbGet(k) { try { return Cade.idbStore ? Cade.idbStore.get(k).catch(function () { return null; }) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
  function idbSet(k, v) { try { if (Cade.idbStore) Cade.idbStore.set(k, v).catch(function () {}); } catch (e) {} }

  // ---------------------------------------------------------------- prefs
  var prefs = { qtype: 7, alpha: 0.05 };
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p && p.qtype != null) prefs.qtype = p.qtype;
      if (p && [0.01, 0.05, 0.1].indexOf(p.alpha) >= 0) prefs.alpha = p.alpha;
    } catch (e) {}
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function conf() { return 1 - prefs.alpha; }

  // ---------------------------------------------------------------- dataset helpers
  function cols(type) { return S && S.ds ? S.ds.cols.filter(function (c) { return !type || c.type === type; }) : []; }
  function names(list) { return list.map(function (c) { return c.name; }); }
  function col(name) {
    if (!S || !S.ds || name == null) return null;
    for (var i = 0; i < S.ds.cols.length; i++) if (S.ds.cols[i].name === name) return S.ds.cols[i];
    return null;
  }
  function isNumCol(c) { return !!c && c.type === 'numeric'; }
  function canGroup(c) { return !!c && c.type !== 'ignore'; }
  // Group keys of any column (categorical text, or numbers / dates as written).
  function keysOf(c) {
    return c.raw.map(function (r, i) {
      if (c.type === 'categorical') return c.cat[i];
      if (c.type === 'numeric') return isNaN(c.num[i]) ? null : E.fmtSig(c.num[i], 12);
      if (c.type === 'date') return isNaN(c.ms[i]) ? null : E.fmtDate(c.ms[i], !c.dateOnly);
      return null;
    });
  }
  function levelsOf(c) {
    var seen = {}, out = [];
    keysOf(c).forEach(function (k) { if (k != null && k !== '' && !seen[k]) { seen[k] = 1; out.push(k); } });
    return out.sort(E.naturalCompare);
  }
  function splitBy(vc, gc) {
    var keys = keysOf(gc), map = {}, order = [];
    for (var i = 0; i < vc.num.length; i++) {
      var k = keys[i], v = vc.num[i];
      if (k == null || k === '' || isNaN(v)) continue;
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(v);
    }
    order.sort(E.naturalCompare);
    return { names: order, groups: order.map(function (k) { return map[k]; }) };
  }
  function pick(cur, allowed, fallback) { return allowed.indexOf(cur) >= 0 ? cur : (fallback !== undefined ? fallback : allowed[0]); }

  // Row numbers / IDs (1, 2, 3… or a column called "id") are numeric but make
  // poor defaults: they go to the end of the default order.
  function isIdLike(c) {
    if (/^\s*(id|#|no\.?|nr\.?|n°|index|idx|row|key|record)\s*$/i.test(c.name)) return true;
    var prev = null, k = 0;
    for (var i = 0; i < c.num.length; i++) {
      var v = c.num[i];
      if (isNaN(v)) continue;
      if (v !== Math.round(v) || (prev != null && v !== prev + 1)) return false;
      prev = v; k++;
    }
    return k >= 5;
  }
  function defaultNums() {
    var all = cols('numeric'), main = all.filter(function (c) { return !isIdLike(c); });
    return names(main.length ? main.concat(all.filter(isIdLike)) : all);
  }
  // Keep every chosen column valid for the current dataset (after a parse).
  function fixOptions() {
    var N = defaultNums(), Cc = names(cols('categorical')), D = names(cols('date'));
    var NM = names(cols('numeric').filter(function (c) { return !isIdLike(c); }));
    if (!NM.length) NM = N;
    var G = names(S.ds ? S.ds.cols.filter(canGroup) : []), XN = N.concat(D);
    var c = S.chart, t = S.test;
    c.col = pick(c.col, N);
    c.qcol = pick(c.qcol, N, c.col);
    c.x = pick(c.x, XN);
    c.y = pick(c.y, N, N.filter(function (n) { return n !== c.x; })[0] || N[0]);
    c.group = c.group ? pick(c.group, G, '') : '';
    c.value = pick(c.value, N);
    c.cols = (c.cols || []).filter(function (n) { return N.indexOf(n) >= 0; });
    if (!c.cols.length) c.cols = NM.slice(0, 8);
    var barable = names(S.ds ? S.ds.cols.filter(function (x) { return x.type === 'categorical' || (x.type === 'numeric' && distinctCount(x) <= 40); }) : []);
    c.bcol = pick(c.bcol, barable, Cc[0] || barable[0]);
    if (!c.kind || (c.kind === 'bars' && !barable.length) || (c.kind !== 'bars' && !N.length)) c.kind = N.length ? (c.kind && c.kind !== 'bars' ? c.kind : 'hist') : 'bars';
    t.cx = pick(t.cx, N); t.cy = pick(t.cy, N, N.filter(function (n) { return n !== t.cx; })[0] || N[0]);
    t.rx = pick(t.rx, XN); t.ry = pick(t.ry, N, N.filter(function (n) { return n !== t.rx; })[0] || N[0]);
    t.col = pick(t.col, N); t.ncol = pick(t.ncol, N);
    t.a = pick(t.a, N); t.b = pick(t.b, N, N.filter(function (n) { return n !== t.a; })[0] || N[0]);
    t.value = pick(t.value, N); t.group = pick(t.group, G, Cc[0] || G.filter(function (n) { return n !== t.value; })[0]);
    var gc = col(t.group), lv = gc ? levelsOf(gc).slice(0, 200) : [];
    t.la = pick(t.la, lv); t.lb = pick(t.lb, lv, lv.filter(function (x) { return x !== t.la; })[0]);
    t.acols = (t.acols || []).filter(function (n) { return N.indexOf(n) >= 0; });
    if (!t.acols.length) t.acols = NM.slice(0, 10);
    t.avalue = pick(t.avalue, N); t.agroup = pick(t.agroup, G, Cc[0] || G.filter(function (n) { return n !== t.avalue; })[0]);
    t.ca = pick(t.ca, G, Cc[0]); t.cb = pick(t.cb, G, Cc.filter(function (n) { return n !== t.ca; })[0] || G.filter(function (n) { return n !== t.ca; })[0]);
    t.clabel = pick(t.clabel, Cc.concat(['']), Cc[0] || '');
    t.ccols = (t.ccols || []).filter(function (n) { return N.indexOf(n) >= 0; });
    if (!t.ccols.length) t.ccols = NM.slice();
    if (!t.cmode) t.cmode = Cc.length >= 2 || !N.length ? 'cols' : 'table';
    if (!t.amode) t.amode = Cc.length && N.length ? 'group' : 'cols';
    if (!t.tmode) t.tmode = 'cols';
  }
  function distinctCount(c) {
    var seen = {}, k = 0;
    for (var i = 0; i < c.num.length && k <= 41; i++) { var v = c.num[i]; if (!isNaN(v) && !seen[v]) { seen[v] = 1; k++; } }
    return k;
  }
  function defaultChart() { return { kind: '', col: null, qcol: null, x: null, y: null, group: '', value: null, cols: [], bcol: null, bins: 'fd', k: 10, normal: false, fit: true, sort: 'count' }; }
  function defaultTest() {
    return { kind: '', method: 'pearson', cx: null, cy: null, rx: null, ry: null, predX: '', ttype: 'one', col: null, mu0: '0', tmode: 'cols', a: null, b: null,
      value: null, group: null, la: null, lb: null, alt: 'two-sided', eqvar: false, amode: '', acols: [], avalue: null, agroup: null,
      cmode: '', ca: null, cb: null, clabel: null, ccols: [], ncol: null };
  }
  function defaultTestKind() {
    var N = cols('numeric').length, C = cols('categorical').length;
    if (!N && C >= 2) return 'chi';
    if (N >= 2) return 'corr';
    if (N === 1 && C >= 1) return 'anova';
    return N ? 'norm' : 'chi';
  }

  // ---------------------------------------------------------------- parse
  // Parse the text again (options that still fit are kept). quiet: the
  // caller switches tab next, which renders the view.
  function reparse(quiet) {
    S.ds = E.parse(S.text, { readAs: S.readAs, overrides: S.overrides });
    fixOptions();
    if (!S.test.kind) S.test.kind = defaultTestKind();
    S.dirty = { data: true, summary: true, charts: true, tests: true };
    renderBar();
    renderDataDynamic();
    if (!quiet && S.tab !== 'data') renderView(S.tab);
    scheduleSave();
  }
  function setData(text, o) {
    o = o || {};
    S.text = String(text || '');
    S.name = o.name || '';
    S.readAs = o.readAs || 'auto';
    S.overrides = o.overrides ? JSON.parse(JSON.stringify(o.overrides)) : {};
    S.src = o.src || 'paste';
    S.chart = defaultChart(); S.test = defaultTest();
    if (o.chart) Object.assign(S.chart, o.chart);
    if (o.test) Object.assign(S.test, o.test);
    S.input.value = S.text;
    S.nameEl.value = S.name;
    reparse(true);
    if (o.recent !== false && S.ds.cols.length) saveRecentSoon(0);
    setTab(o.tab || (S.ds.cols.length ? 'summary' : 'data'));
  }

  // ---------------------------------------------------------------- persistence
  function sessionData() {
    return { v: 1, text: S.text.length <= 8e6 ? S.text : '', name: S.name, readAs: S.readAs, overrides: S.overrides, src: S.src, tab: S.tab, chart: S.chart, test: S.test };
  }
  function scheduleSave() {
    if (!S) return;
    clearTimeout(S.saveT);
    S.saveT = setTimeout(flushSave, 800);
  }
  function flushSave() {
    if (!S || !S.ready) return;
    clearTimeout(S.saveT); S.saveT = 0;
    idbSet(SESSION_KEY, sessionData());
    if (S.recentDue) saveRecent();
  }
  function saveRecentSoon(ms) {
    if (!S) return;
    S.recentDue = true;
    clearTimeout(S.recentT);
    S.recentT = setTimeout(saveRecent, ms == null ? 2500 : ms);
  }
  function datasetLabel() {
    var ds = S.ds;
    if (!ds || !ds.cols.length) return '';
    var used = ds.cols.filter(function (c) { return c.type !== 'ignore'; }).length;
    return plural(used, 'column') + ' · ' + plural(ds.n, 'row');
  }
  function autoName() {
    var ds = S.ds;
    if (!ds || !ds.cols.length) return 'Untitled data';
    var nm = ds.cols.filter(function (c) { return c.type !== 'ignore'; }).slice(0, 3).map(function (c) { return c.name; }).join(', ');
    return nm || 'Untitled data';
  }
  function saveRecent() {
    if (!S) return;
    clearTimeout(S.recentT); S.recentT = 0;
    S.recentDue = false;
    if (!S.ds || !S.ds.cols.length || S.src === 'sample' || S.text.length > MAX_RECENT_TEXT) return;
    var key = hash(S.text), entry = { id: key, name: S.name || autoName(), text: S.text, readAs: S.readAs, overrides: S.overrides, at: Date.now(), dims: datasetLabel(), src: S.src };
    idbGet(RECENT_KEY).then(function (list) {
      list = Array.isArray(list) ? list : [];
      list = list.filter(function (x) { return x && x.id !== key; });
      list.unshift(entry);
      idbSet(RECENT_KEY, list.slice(0, MAX_RECENT));
      if (S && S.sheet === 'recent') renderSheet();
    });
  }

  // ---------------------------------------------------------------- shell
  function renderShell() {
    var tabs = TABS.map(function (t) {
      return '<button type="button" role="tab" class="sl-tab" data-act="tab" data-v="' + t[0] + '" id="sl-tab-' + t[0] + '" aria-controls="sl-view-' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    S.root.innerHTML =
      '<div class="sl-bar"><input class="sl-name" data-opt="name" type="text" spellcheck="false" autocomplete="off" placeholder="Untitled data" aria-label="Dataset name" maxlength="80">' +
      '<span class="sl-dims"></span></div>' +
      '<div class="sl-tabs" role="tablist" aria-label="Stats Lab views">' + tabs + '</div>' +
      '<div class="sl-body">' + TABS.map(function (t) {
        return '<section class="sl-view" id="sl-view-' + t[0] + '" data-view="' + t[0] + '" role="tabpanel" aria-labelledby="sl-tab-' + t[0] + '" hidden></section>';
      }).join('') + '</div>' +
      '<div class="sl-sheet" hidden></div>';
    S.body = S.root.querySelector('.sl-body');
    S.nameEl = S.root.querySelector('.sl-name');
    S.dimsEl = S.root.querySelector('.sl-dims');
    S.sheetEl = S.root.querySelector('.sl-sheet');
    S.views = {};
    TABS.forEach(function (t) { S.views[t[0]] = S.root.querySelector('[data-view="' + t[0] + '"]'); });
    var dv = S.views.data;
    dv.innerHTML =
      '<div class="sl-src">' +
      '<button type="button" class="sl-btn" data-act="note" title="Use a table, CSV block or number list from the open note (nearest the cursor first)">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4.5 4.5v12.5h-11.5zM14 3.5V8h4.5M9.5 12.5h6M9.5 16h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>From note</button>' +
      '<button type="button" class="sl-btn" data-act="file" title="Open a CSV, TSV or text file"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5v11h17v-9h-9l-2-2zM3.5 7.5V5.5h6l2 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>Open file</button>' +
      '<button type="button" class="sl-btn" data-act="samples">Samples</button></div>' +
      '<textarea class="sl-in" data-opt="text" spellcheck="false" autocomplete="off" autocapitalize="off" rows="5" aria-label="Data" placeholder="Paste numbers or a table: 12, 15 9; 22 … or CSV, TSV, Markdown"></textarea>' +
      '<div class="sl-pinfo"></div><div class="sl-dyn"></div>' +
      '<input type="file" class="sl-file" accept=".csv,.tsv,.tab,.txt,.dat,.md,text/csv,text/tab-separated-values,text/plain" hidden>';
    S.input = dv.querySelector('.sl-in');
    S.pinfo = dv.querySelector('.sl-pinfo');
    S.dyn = dv.querySelector('.sl-dyn');
    S.file = dv.querySelector('.sl-file');
    S.file.addEventListener('change', onFile);
  }
  function renderBar() {
    S.dimsEl.textContent = datasetLabel();
    S.nameEl.placeholder = S.ds && S.ds.cols.length ? autoName() : 'Untitled data';
  }
  function setTab(id) {
    if (!S) return;
    S.scroll = S.scroll || {};
    if (S.tab) S.scroll[S.tab] = S.body.scrollTop;
    S.tab = id;
    TABS.forEach(function (t) {
      var on = t[0] === id, b = S.root.querySelector('#sl-tab-' + t[0]);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      S.views[t[0]].hidden = !on;
    });
    if (S.dirty[id] !== false) { S.body.scrollTop = 0; renderView(id); }
    else S.body.scrollTop = S.scroll[id] || 0;     // an unchanged view comes back where it was
    scheduleSave();
  }
  function renderView(id) {
    if (!S || !S.ready) return;
    if (id === 'data') { if (S.dirty.data) renderDataDynamic(); return; }
    var top = S.body.scrollTop, ae = document.activeElement, key = null;
    if (ae && S.views[id].contains(ae)) key = ae.getAttribute('data-opt') ? '[data-opt="' + ae.getAttribute('data-opt') + '"]' :
      ae.getAttribute('data-act') ? '[data-act="' + ae.getAttribute('data-act') + '"]' + (ae.getAttribute('data-v') != null ? '[data-v="' + cssEsc(ae.getAttribute('data-v')) + '"]' : '') : null;
    if (id === 'summary') renderSummary();
    else if (id === 'charts') renderCharts();
    else if (id === 'tests') renderTests();
    S.dirty[id] = false;
    S.body.scrollTop = top;
    if (key) {
      var n = S.views[id].querySelector(key);
      if (n) try { n.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }

  // ---------------------------------------------------------------- data view
  function renderDataDynamic() {
    var ds = S.ds;
    S.dirty.data = false;
    if (!ds || !ds.cols.length) {
      S.pinfo.innerHTML = S.text.trim() ? '<div class="sl-warnline">No numbers or table found — check the separators or try “Read as”.</div><div class="sl-pline"><span class="sl-sp"></span>' + readAsSeg() + clearBtn() + '</div>' : '';
      S.dyn.innerHTML = emptyState();
      S.grid = null;
      return;
    }
    var kind = ds.mode === 'list' ? 'List of values' : ds.delim === 'md' ? 'Markdown table' : ds.delim === '\t' ? 'Tab-separated' : ds.delim === ',' ? 'CSV' :
      ds.delim === ';' ? 'Semicolon-separated' : ds.delim === '|' ? 'Pipe-separated' : ds.delim === 'ws' ? 'Aligned text table' : 'Table';
    var bits = [kind + (ds.mode === 'table' ? (ds.header ? ', header row' : ', no header') : '')];
    if (ds.decComma) bits.push('decimal commas');
    var miss = 0, bad = 0;
    ds.cols.forEach(function (c) { if (c.type !== 'ignore') { miss += c.missing; bad += c.bad; } });
    bits.push(plural(miss, 'missing cell'));
    var notes = (ds.notes || []).slice();
    if (bad) notes.push(plural(bad, 'cell') + ' couldn’t be read and count as missing');
    S.pinfo.innerHTML = '<div class="sl-pline"><span class="sl-meta">' + esc(bits.join(' · ')) + '</span><span class="sl-pact">' + readAsSeg() + clearBtn() + '</span></div>' +
      (notes.length ? '<div class="sl-warnline">' + esc(notes.join(' · ')) + '</div>' : '');
    renderGrid();
  }
  function clearBtn() { return '<button type="button" class="sl-btn sl-quiet" data-act="clear" title="Clear the data">Clear</button>'; }
  function readAsSeg() {
    return '<div class="sl-seg sl-seg-sm" role="radiogroup" aria-label="Read as">' + [['auto', 'Auto'], ['table', 'Table'], ['list', 'List']].map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (S.readAs === o[0]) + '" data-act="readas" data-v="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function emptyState() {
    return '<div class="sl-empty">' +
      '<p class="sl-help"><b>Paste numbers</b> with any separators (<code>12, 15 9; 22</code>) or a <b>table</b> copied from a spreadsheet — CSV, TSV or Markdown. ' +
      'Headers, column types and missing values (blank, NA, –) are detected; tap a column’s type chip to change it.</p>' +
      '<div class="sl-micro">Try a sample</div>' + sampleList() + '</div>';
  }
  function sampleList() {
    return '<div class="sl-samples">' + SAMPLES.map(function (s) {
      return '<button type="button" class="sl-sample" data-act="sample" data-v="' + s.id + '"><b>' + esc(s.title) + '</b><span>' + esc(s.blurb) + '</span></button>';
    }).join('') + '</div>';
  }
  // Virtualized grid: one scroller, a sticky header row and a window of rows.
  function renderGrid() {
    var ds = S.ds, cs = ds.cols, n = ds.n;
    var tmpl = '44px repeat(' + cs.length + ', minmax(92px, 1fr))', minW = 44 + cs.length * 92;
    var head = '<div class="sl-grow sl-ghead" style="grid-template-columns:' + tmpl + ';min-width:' + minW + 'px"><div class="sl-gc sl-gnum">#</div>' +
      cs.map(function (c, i) {
        var info = c.type === 'ignore' ? 'left out' : c.missing ? c.missing + ' missing' : c.type === 'categorical' ? E.frequencies(c.cat).distinct + ' distinct' : 'complete';
        return '<div class="sl-gc sl-gh' + (c.type === 'ignore' ? ' off' : '') + '">' +
          '<span class="sl-gname" title="' + esc(c.name) + '">' + esc(c.name) + '</span><span class="sl-gsub">' +
          '<button type="button" class="sl-type t-' + c.type + '" data-act="coltype" data-v="' + i + '" title="Column type: ' + c.type + (c.type !== c.auto ? ' (detected ' + c.auto + ')' : '') + ' — tap to change" aria-label="' + esc(c.name) + ': ' + c.type + ', change type">' + TYPE_LABEL[c.type] + '</button>' +
          '<span class="sl-ginfo">' + esc(info) + '</span></span></div>';
      }).join('') + '</div>';
    S.dyn.innerHTML = '<div class="sl-grid" role="grid" aria-rowcount="' + (n + 1) + '" aria-colcount="' + (cs.length + 1) + '"><div class="sl-gscroll">' + head +
      '<div class="sl-gspace" style="height:' + (n * ROW_H) + 'px;min-width:' + minW + 'px"><div class="sl-gwin"></div></div></div></div>' +
      '<p class="sl-foot">' + esc(plural(n, 'row')) + ' · tap a type chip to switch a column between numeric, categorical and date, or leave it out.</p>';
    S.grid = { el: S.dyn.querySelector('.sl-gscroll'), win: S.dyn.querySelector('.sl-gwin'), tmpl: tmpl, minW: minW, first: -1, last: -1 };
    S.grid.el.addEventListener('scroll', onGridScroll, { passive: true });
    paintGrid(true);
  }
  function onGridScroll() {
    if (!S || !S.grid || S.grid.raf) return;
    S.grid.raf = requestAnimationFrame(function () { if (S && S.grid) { S.grid.raf = 0; paintGrid(false); } });
  }
  function paintGrid(force) {
    var g = S.grid, ds = S.ds, n = ds.n, cs = ds.cols;
    var vh = g.el.clientHeight || 280, top = Math.max(0, g.el.scrollTop - 40);
    var first = Math.max(0, Math.floor(top / ROW_H) - 4), last = Math.min(n, first + Math.ceil(vh / ROW_H) + 10);
    if (!force && first === g.first && last === g.last) return;
    g.first = first; g.last = last;
    var out = [];
    for (var r = first; r < last; r++) {
      var row = '<div class="sl-grow" role="row" aria-rowindex="' + (r + 2) + '" style="grid-template-columns:' + g.tmpl + '"><div class="sl-gc sl-gnum">' + (r + 1) + '</div>';
      for (var c = 0; c < cs.length; c++) {
        var cc = cs[c], raw = cc.raw[r], cls = 'sl-gc', txt = raw;
        if (cc.type === 'ignore') cls += ' off';
        else if (cc.type === 'categorical' ? cc.cat[r] == null : E.isMissingToken(raw)) { cls += ' miss'; txt = '–'; }
        else if ((cc.type === 'numeric' && isNaN(cc.num[r])) || (cc.type === 'date' && isNaN(cc.ms[r]))) cls += ' bad';
        if (cc.type === 'numeric') cls += ' num';
        row += '<div class="' + cls + '"' + (cls.indexOf('bad') >= 0 ? ' title="Not a ' + (cc.type === 'date' ? 'date' : 'number') + ' — counted as missing"' : '') + '>' + esc(String(txt).slice(0, 80)) + '</div>';
      }
      out.push(row + '</div>');
    }
    g.win.style.transform = 'translateY(' + (first * ROW_H) + 'px)';
    g.win.innerHTML = out.join('');
  }
  function colTypeMenu(btn, i) {
    var c = S.ds.cols[i];
    if (!c) return;
    var items = [['numeric', 'Numeric'], ['categorical', 'Categorical'], ['date', 'Date'], ['ignore', 'Leave out']].map(function (t) {
      return { label: t[1] + (t[0] === c.auto ? ' (detected)' : ''), value: t[0], icon: t[0] === c.type ? '✓' : '' };
    });
    var D = window.CadeDialog;
    if (D && D.menu) {
      D.menu(btn, items, { width: 190 }).then(function (v) { if (v && S) setColType(c.name, v); });
    } else {
      var order = ['numeric', 'categorical', 'date', 'ignore'];
      setColType(c.name, order[(order.indexOf(c.type) + 1) % order.length]);
    }
  }
  function setColType(name, type) {
    var c = col(name);
    if (!c) return;
    if (type === c.auto) delete S.overrides[name]; else S.overrides[name] = type;
    reparse();
    var after = col(name);
    if (after && after.type === 'date' && type === 'date' && after.missing === after.n) toast('No dates recognized in “' + name + '”', 'error');
    if (after && after.type === 'numeric' && type === 'numeric' && after.bad > after.n / 2) toast('Most of “' + name + '” isn’t numeric', 'error');
  }

  // ---------------------------------------------------------------- summary view
  function noData(view, msg) {
    return '<div class="sl-none"><p>' + esc(msg || 'No data yet.') + '</p>' +
      '<button type="button" class="sl-btn" data-act="tab" data-v="data">Add data</button></div>';
  }
  function qtypeSelect() {
    return '<label class="sl-field"><span class="sl-micro">Quartiles</span><select data-opt="qtype">' + E.QUANTILE_METHODS.map(function (m) {
      return '<option value="' + m.id + '"' + (String(m.id) === String(prefs.qtype) ? ' selected' : '') + '>' + esc(m.label) + '</option>';
    }).join('') + '</select></label>';
  }
  function alphaSelect(label) {
    return '<label class="sl-field sl-narrow"><span class="sl-micro">' + lab(label || 'Significance α') + '</span><select data-opt="alpha">' + [[0.1, '0.10 · 90% CI'], [0.05, '0.05 · 95% CI'], [0.01, '0.01 · 99% CI']].map(function (a) {
      return '<option value="' + a[0] + '"' + (a[0] === prefs.alpha ? ' selected' : '') + '>' + a[1] + '</option>';
    }).join('') + '</select></label>';
  }
  function tableHtml(head, rows, align, cls) {
    var blank = /sl-mx/.test(cls || '') ? '' : '<span class="sl-dash">–</span>';
    return '<div class="sl-tw"><table class="sl-tbl ' + (cls || '') + '"><thead><tr>' + head.map(function (x, i) {
      return '<th' + (align && align[i] === 'r' ? ' class="r"' : '') + ' scope="col">' + h(x) + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      return '<tr>' + r.map(function (x, i) {
        return i === 0 ? '<th scope="row">' + h(x) + '</th>' : '<td' + (align && align[i] === 'r' ? ' class="r"' : '') + '>' + (x === '' ? blank : hn(x)) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function summaryData() {
    var nums = cols('numeric'), cats = cols('categorical'), dates = cols('date');
    var tb = nums.length ? E.summaryTable(nums, { qtype: prefs.qtype, conf: conf() }) : null;
    var freqs = cats.map(function (c) { return { name: c.name, f: E.frequencies(c.cat) }; });
    var dsum = dates.map(function (c) {
      var t = c.ms.filter(function (v) { return !isNaN(v); }).sort(function (a, b) { return a - b; });
      return { name: c.name, n: t.length, missing: c.missing, lo: t[0], hi: t[t.length - 1], dateOnly: c.dateOnly };
    });
    return { nums: nums, tb: tb, freqs: freqs, dates: dsum };
  }
  function renderSummary() {
    var v = S.views.summary;
    if (!S.ds || !S.ds.cols.length) { v.innerHTML = noData('summary', 'Add data on the Data tab to see summary statistics.'); return; }
    var d = summaryData(), html = '';
    if (d.tb) {
      var m = E.quantileMethod(prefs.qtype);
      html += '<div class="sl-ctl">' + qtypeSelect() + alphaSelect('CI level') + '</div>';
      html += '<p class="sl-note">' + esc(m.desc) + '</p>';
      var defs = {};
      E.SUMMARY_ROWS.forEach(function (r) { defs[r[1]] = r[2]; });
      html += '<div class="sl-tw"><table class="sl-tbl sl-sum"><thead><tr><th scope="col"></th>' + d.nums.map(function (c) {
        return '<th class="r" scope="col" title="' + esc(c.name) + '">' + esc(c.name) + '</th>';
      }).join('') + '</tr></thead><tbody>' + d.tb.rows.map(function (r, ri) {
        var key = E.SUMMARY_ROWS[ri][0];
        return '<tr class="k-' + key + '"><th scope="row" title="' + esc(E.SUMMARY_ROWS[ri][2] || '') + '">' + esc(r[0]) + '</th>' + r.slice(1).map(function (x) {
          return '<td class="r">' + (x === '' ? '<span class="sl-dash">–</span>' : h(x)) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
    } else html += '<p class="sl-note">No numeric columns — see the frequency tables below.</p>';
    if (d.freqs.length) {
      html += '<div class="sl-micro sl-sec">Categories</div><div class="sl-freqs">';
      d.freqs.forEach(function (fq) {
        var rows = fq.f.rows, shown = rows.slice(0, 12);
        html += '<div class="sl-fcard"><div class="sl-fh"><b>' + esc(fq.name) + '</b><span>' + esc(fq.f.n + ' · ' + plural(fq.f.distinct, 'value') + (fq.f.missing ? ' · ' + fq.f.missing + ' missing' : '')) + '</span></div>' +
          '<table class="sl-tbl sl-ft"><thead><tr><th scope="col">Value</th><th class="r" scope="col">n</th><th class="r" scope="col">%</th><th class="r" scope="col">Cum. %</th></tr></thead><tbody>' +
          shown.map(function (r) {
            return '<tr><th scope="row"><span class="sl-fbar" style="--p:' + (r.pct * 100).toFixed(1) + '%"></span><span class="sl-fv">' + esc(r.value) + '</span></th><td class="r">' + r.count + '</td><td class="r">' +
              E.fmtFixed(r.pct * 100, 1) + '</td><td class="r">' + E.fmtFixed(r.cum * 100, 1) + '</td></tr>';
          }).join('') + '</tbody></table>' + (rows.length > shown.length ? '<p class="sl-foot">… and ' + plural(rows.length - shown.length, 'more value') + ' (all of them are inserted / copied)</p>' : '') + '</div>';
      });
      html += '</div>';
    }
    if (d.dates.length) {
      html += '<div class="sl-micro sl-sec">Dates</div>' + tableHtml(['Column', 'n', 'Missing', 'Earliest', 'Latest', 'Span (days)'], d.dates.map(function (x) {
        return [x.name, String(x.n), String(x.missing), E.fmtDate(x.lo, !x.dateOnly), E.fmtDate(x.hi, !x.dateOnly), x.n ? E.fmtFixed((x.hi - x.lo) / 864e5, x.dateOnly ? 0 : 2) : ''];
      }), ['l', 'r', 'r', 'r', 'r', 'r']);
    }
    var ignored = cols('ignore');
    if (ignored.length) html += '<p class="sl-foot">Left out: ' + esc(names(ignored).join(', ')) + '</p>';
    html += '<div class="sl-actions"><button type="button" class="sl-btn primary" data-act="ins-summary">Insert into note</button>' +
      '<button type="button" class="sl-btn" data-act="copy-summary">Copy TSV</button></div>';
    v.innerHTML = html;
  }
  function summaryOutput(fmt) {
    var d = summaryData(), parts = [], title = S.name || autoName();
    if (d.tb) {
      var head = d.tb.head, rows = d.tb.rows, align = head.map(function (_, i) { return i ? 'r' : 'l'; });
      if (fmt === 'md') parts.push('**Summary statistics** · ' + title + ' · quartiles: ' + E.quantileMethod(prefs.qtype).label + '\n\n' + E.mdTable(head, rows, align));
      else parts.push('Summary statistics\t' + title + '\n' + E.tsv(head, rows));
    }
    d.freqs.forEach(function (fq) {
      var head = [fq.name, 'n', '%', 'Cum. %'], rows = fq.f.rows.map(function (r) { return [r.value, String(r.count), E.fmtFixed(r.pct * 100, 1), E.fmtFixed(r.cum * 100, 1)]; });
      if (fq.f.missing) rows.push(['(missing)', String(fq.f.missing), '', '']);
      parts.push(fmt === 'md' ? '*Frequencies — ' + fq.name + '*\n\n' + E.mdTable(head, rows, ['l', 'r', 'r', 'r']) : E.tsv(head, rows));
    });
    if (d.dates.length) {
      var dh = ['Date column', 'n', 'Missing', 'Earliest', 'Latest'], dr = d.dates.map(function (x) { return [x.name, String(x.n), String(x.missing), E.fmtDate(x.lo, !x.dateOnly), E.fmtDate(x.hi, !x.dateOnly)]; });
      parts.push(fmt === 'md' ? E.mdTable(dh, dr, ['l', 'r', 'r', 'r', 'r']) : E.tsv(dh, dr));
    }
    return parts.join('\n\n');
  }

  // ---------------------------------------------------------------- shared controls
  function sel(opt, list, cur, label, o) {
    o = o || {};
    return '<label class="sl-field' + (o.cls ? ' ' + o.cls : '') + '"><span class="sl-micro">' + lab(label) + '</span><select data-opt="' + opt + '">' +
      (o.none ? '<option value=""' + (!cur ? ' selected' : '') + '>' + esc(o.none) + '</option>' : '') +
      list.map(function (x) {
        var v = typeof x === 'string' ? x : x[0], l = typeof x === 'string' ? x : x[1];
        return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('') + '</select></label>';
  }
  function seg(opt, list, cur, label, cls) {
    return '<div class="sl-seg ' + (cls || '') + '" role="radiogroup" aria-label="' + esc(label) + '">' + list.map(function (x) {
      return '<button type="button" role="radio" aria-checked="' + (x[0] === cur) + '" data-act="opt" data-k="' + opt + '" data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div>';
  }
  function chips(opt, list, chosen, label) {
    return '<div class="sl-field sl-wide"><span class="sl-micro">' + lab(label) + '</span><div class="sl-chips">' + list.map(function (n) {
      var on = chosen.indexOf(n) >= 0;
      return '<button type="button" class="sl-chip" aria-pressed="' + on + '" data-act="chip" data-k="' + opt + '" data-v="' + esc(n) + '">' + esc(n) + '</button>';
    }).join('') + '</div></div>';
  }
  function check(opt, on, label) {
    return '<label class="sl-check"><input type="checkbox" data-opt="' + opt + '"' + (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
  }
  function chartWidth() {
    var w = S.body.clientWidth - 24;
    return Math.max(260, Math.min(900, Math.round(w || 520)));
  }
  var LIVE_THEME = { text: 'var(--text)', muted: 'var(--text-muted)', faint: 'var(--text-faint)', grid: 'var(--sl-grid)', axis: 'var(--sl-axis)',
    surface: 'var(--surface)', c1: 'var(--sl-c1)', c2: 'var(--sl-c2)', font: 'inherit' };
  function exportTheme() {
    var cs = getComputedStyle(S.root);
    function v(n, fb) { var x = (cs.getPropertyValue(n) || '').trim(); return x || fb; }
    return { text: v('--text', '#222'), muted: v('--text-muted', '#555'), faint: v('--text-faint', '#888'), grid: v('--sl-grid', '#e5e5e5'), axis: v('--sl-axis', '#bbb'),
      surface: v('--surface', '#fff'), bg: v('--surface', '#fff'), c1: v('--sl-c1', '#0284c7'), c2: v('--sl-c2', '#c2410c'),
      font: (cs.fontFamily || 'system-ui, sans-serif').replace(/"/g, "'") };
  }

  // ---------------------------------------------------------------- charts view
  function chartModel(theme, width) {
    var c = S.chart, out = { svgs: [], caption: '', table: null, title: '', hint: 'Hover or tap a mark for details', spark: null };
    var W = width || chartWidth(), H = Math.round(Math.max(210, Math.min(300, W * 0.52)));
    if (c.kind === 'hist') {
      var hc = col(c.col);
      if (!isNumCol(hc)) return { error: 'A histogram needs a numeric column.' };
      var hb = E.histogram(hc.num, c.bins === 'custom' ? +c.k : c.bins);
      if (!hb.n) return { error: '“' + hc.name + '” has no numbers.' };
      var d = E.describe(hc.num, { qtype: prefs.qtype });
      out.svgs.push(CH.histogram({ edges: hb.edges, counts: hb.counts, label: hc.name, dec: hb.dec, normal: c.normal && d.sd > 0 ? { mean: d.mean, sd: d.sd } : null }, { w: W, h: H }, theme));
      out.title = 'Histogram of ' + hc.name + ' (n = ' + hb.n + ')';
      out.hint = 'Hover or tap a bar for its range and count';
      out.caption = plural(hb.n, 'value') + (hc.missing ? ' (' + hc.missing + ' missing)' : '') + ' in ' + plural(hb.counts.length, 'bin') + ' of width ' + disp(E.fmtSig(hb.width, 6)) +
        (c.bins === 'custom' ? '' : ' · ' + (hb.method === 'fd' ? 'Freedman–Diaconis rule, 2·IQR/∛n' : hb.method === 'sturges' ? 'Sturges’ rule, ⌈log₂ n⌉ + 1' : 'Scott’s rule')) +
        (c.normal && d.sd > 0 ? ' · curve: normal with the sample mean and SD' : '');
      out.table = { head: ['From', 'To', 'Count', '%'], rows: hb.counts.map(function (n, i) { return [E.fmtSig(hb.edges[i], 8), E.fmtSig(hb.edges[i + 1], 8), String(n), E.fmtFixed(100 * n / hb.n, 1)]; }), align: ['r', 'r', 'r', 'r'] };
      out.spark = '**' + hc.name + '** ' + E.sparkline(hb.counts) + ' ' + E.fmtSig(hb.edges[0], 6) + ' to ' + E.fmtSig(hb.edges[hb.edges.length - 1], 6) + ' (n = ' + hb.n + ', bins of ' + E.fmtSig(hb.width, 6) + ')';
      out.effK = hb.counts.length;
      return out;
    }
    if (c.kind === 'box' || c.kind === 'strip') {
      var groups = [], label = 'Value';
      if (c.group) {
        var vc = col(c.value), gc = col(c.group);
        if (!isNumCol(vc) || !gc) return { error: 'Pick a numeric value column to split by ' + (gc ? gc.name : 'group') + '.' };
        var sp = splitBy(vc, gc);
        if (sp.names.length > 40) return { error: '“' + gc.name + '” has ' + sp.names.length + ' groups — too many to plot (40 at most).' };
        groups = sp.names.map(function (nm, i) { return { name: nm, values: sp.groups[i] }; });
        label = vc.name;
        out.title = (c.kind === 'box' ? 'Box plot' : 'Strip plot') + ' of ' + vc.name + ' by ' + gc.name;
      } else {
        groups = c.cols.map(col).filter(isNumCol).map(function (x) { return { name: x.name, values: E.finite(x.num) }; });
        out.title = (c.kind === 'box' ? 'Box plot' : 'Strip plot') + ' of ' + groups.map(function (g) { return g.name; }).join(', ');
      }
      groups = groups.filter(function (g) { return g.values.length; });
      if (!groups.length) return { error: 'Pick at least one numeric column with values.' };
      if (c.kind === 'box') {
        groups.forEach(function (g) { g.s = E.boxStats(g.values, prefs.qtype); });
        out.svgs.push(CH.boxplot(groups, { w: W }, theme, { label: label }));
        out.caption = 'Box: Q1 to Q3 (' + E.quantileMethod(prefs.qtype).short + ' quartiles) with the median line; ◇ mean; whiskers reach the furthest values within 1.5 × IQR; circles are outliers beyond.';
        out.table = { head: ['Group', 'n', 'Min', 'Q1', 'Median', 'Q3', 'Max', 'Mean', 'Outliers'], align: ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r'],
          rows: groups.map(function (g) { var s = g.s; return [g.name, String(s.n), E.fmtSig(s.min, 6), E.fmtSig(s.q1, 6), E.fmtSig(s.median, 6), E.fmtSig(s.q3, 6), E.fmtSig(s.max, 6), E.fmtSig(s.mean, 6), String(s.outliers.length)]; }) };
        out.hint = 'Hover or tap a box for its five-number summary';
      } else {
        groups.forEach(function (g) { g.mean = E.mean(g.values); });
        out.svgs.push(CH.strip(groups, { w: W }, theme, { label: label }));
        var big = groups.some(function (g) { return g.values.length > 1500; });
        out.caption = 'Each dot is a value, spread vertically so they don’t hide each other; the bar marks the mean.' + (big ? ' Large groups show 1,500 evenly spaced values.' : '');
        out.table = { head: ['Group', 'n', 'Mean'], align: ['l', 'r', 'r'], rows: groups.map(function (g) { return [g.name, String(g.values.length), E.fmtSig(g.mean, 6)]; }) };
        out.hint = 'Hover or tap a dot for its value';
      }
      return out;
    }
    if (c.kind === 'scatter') {
      var xc = col(c.x), yc = col(c.y);
      if (!xc || !isNumCol(yc) || !(isNumCol(xc) || xc.type === 'date')) return { error: 'A scatter plot needs two numeric columns (or a date column for X).' };
      var pr = E.pairs(xc.num, yc.num);
      if (pr[0].length < 2) return { error: 'Not enough complete (x, y) pairs.' };
      var fit = c.fit && pr[0].length >= 3 ? E.linreg(xc.num, yc.num, conf()) : null;
      if (fit && fit.error) fit = null;
      out.svgs.push(CH.scatter({ x: pr[0], y: pr[1], xLabel: xc.name, yLabel: yc.name, xDate: xc.type === 'date', fit: fit, id: 'c' }, { w: W, h: H + 20 }, theme));
      out.title = yc.name + ' against ' + xc.name + ' (n = ' + pr[0].length + ')';
      out.caption = plural(pr[0].length, 'pair') + (fit ? ' · fit: ' + yc.name + ' = ' + disp(E.fmtSig(fit.b0, 5)) + (fit.b1 < 0 ? ' − ' : ' + ') + E.fmtSig(Math.abs(fit.b1), 5) + ' · ' + xc.name +
        (xc.type === 'date' ? ' (days)' : '') + ', r² = ' + E.fmtFixed(fit.r2, 3) + ' · band: ' + Math.round(conf() * 100) + '% CI of the line' : '');
      if (fit) {
        out.svgs.push('<div class="sl-subh sl-micro">Residuals against fitted values</div>' + CH.residuals(fit, { w: W, h: Math.round(H * 0.8) }, theme, { yLabel: yc.name }));
        out.caption += '. Residuals should scatter evenly around 0 with no curve or funnel.';
      }
      out.table = { head: [xc.name, yc.name].concat(fit ? ['Fitted', 'Residual'] : []), align: ['r', 'r', 'r', 'r'],
        rows: pr[0].slice(0, 5000).map(function (x, i) { return [xc.type === 'date' ? E.fmtDate(x * 864e5) : E.fmtSig(x, 8), E.fmtSig(pr[1][i], 8)].concat(fit ? [E.fmtSig(fit.fitted[i], 6), E.fmtSig(fit.resid[i], 6)] : []); }) };
      out.hint = 'Hover or tap a point for its values';
      return out;
    }
    if (c.kind === 'qq') {
      var qc = col(c.qcol);
      if (!isNumCol(qc)) return { error: 'A Q–Q plot needs a numeric column.' };
      var q = E.qq(qc.num);
      if (q.n < 3) return { error: 'Needs at least 3 values.' };
      out.svgs.push(CH.qq(q, { w: W, h: H + 20 }, theme, { label: qc.name, id: 'c' }));
      out.title = 'Normal Q–Q plot of ' + qc.name + ' (n = ' + q.n + ')';
      out.caption = 'Points near the line mean the values look normal. A curve that bends the same way at both ends means skew; an S shape means heavier or lighter tails than normal. Line through the quartiles.';
      out.table = { head: ['Theoretical', qc.name], align: ['r', 'r'], rows: q.points.slice(0, 5000).map(function (p) { return [E.fmtFixed(p[0], 4), E.fmtSig(p[1], 8)]; }) };
      out.hint = 'Hover or tap a point for its quantiles';
      return out;
    }
    if (c.kind === 'bars') {
      var bc = col(c.bcol);
      if (!bc) return { error: 'Bars need a categorical column (or a numeric one with few distinct values).' };
      var f = E.frequencies(keysOf(bc));
      if (!f.n) return { error: '“' + bc.name + '” has no values.' };
      var rows = f.rows.slice();
      if (c.sort === 'label') rows.sort(function (a, b) { return E.naturalCompare(a.value, b.value); });
      out.svgs.push(CH.bars(rows, { w: W }, theme, { label: bc.name }));
      out.title = bc.name + ' (n = ' + f.n + ')';
      out.caption = plural(f.distinct, 'category', 'categories') + ' · ' + plural(f.n, 'value') + (f.missing ? ' · ' + f.missing + ' missing' : '') + (rows.length > 20 ? ' · the smallest are grouped as Other' : '');
      out.table = { head: [bc.name, 'Count', '%'], align: ['l', 'r', 'r'], rows: rows.map(function (r) { return [r.value, String(r.count), E.fmtFixed(100 * r.pct, 1)]; }) };
      out.hint = 'Hover or tap a bar for its count';
      return out;
    }
    return { error: 'Pick a chart.' };
  }
  function renderCharts() {
    var v = S.views.charts, c = S.chart;
    if (!S.ds || !S.ds.cols.length) { v.innerHTML = noData('charts', 'Add data on the Data tab to draw charts.'); return; }
    var N = names(cols('numeric')), XN = N.concat(names(cols('date'))), G = names(S.ds.cols.filter(canGroup));
    var barable = names(S.ds.cols.filter(function (x) { return x.type === 'categorical' || (x.type === 'numeric' && distinctCount(x) <= 40); }));
    var html = seg('c.kind', CHART_KINDS, c.kind, 'Chart type', 'sl-kinds');
    html += '<div class="sl-ctl">';
    if (c.kind === 'hist') {
      html += sel('c.col', N, c.col, 'Column');
      html += '<div class="sl-field sl-segf"><span class="sl-micro">Bins</span>' + seg('c.bins', [['fd', 'Auto (FD)'], ['sturges', 'Sturges'], ['custom', 'Custom']], c.bins, 'Bin rule', 'sl-seg-sm') + '</div>';
      if (c.bins === 'custom') html += '<label class="sl-field sl-range"><span class="sl-micro">Bin count <b class="sl-kval">' + (+c.k) + '</b></span><input type="range" min="2" max="60" step="1" value="' + (+c.k) + '" data-opt="c.k" aria-label="Bin count"></label>';
      html += check('c.normal', c.normal, 'Normal curve');
    } else if (c.kind === 'box' || c.kind === 'strip') {
      html += sel('c.group', G.filter(function (n) { return n !== c.value; }), c.group, 'Group by', { none: 'Columns side by side' });
      if (c.group) html += sel('c.value', N.filter(function (n) { return n !== c.group; }), c.value, 'Values');
      else html += chips('c.cols', N, c.cols, 'Columns');
    } else if (c.kind === 'scatter') {
      html += sel('c.x', XN, c.x, 'X') + sel('c.y', N, c.y, 'Y') + check('c.fit', c.fit, 'Regression line');
    } else if (c.kind === 'qq') {
      html += sel('c.qcol', N, c.qcol, 'Column');
    } else if (c.kind === 'bars') {
      html += sel('c.bcol', barable, c.bcol, 'Column') + '<div class="sl-field sl-segf"><span class="sl-micro">Order</span>' + seg('c.sort', [['count', 'Count'], ['label', 'Label']], c.sort, 'Order', 'sl-seg-sm') + '</div>';
    }
    html += '</div><div class="sl-cres"></div>';
    v.innerHTML = html;
    renderChartResult();
  }
  function renderChartResult() {
    var box = S.views.charts.querySelector('.sl-cres');
    if (!box) return;
    var m = chartModel(LIVE_THEME);
    S.chartModel = m; S.hot = null;
    if (m.error) { box.innerHTML = '<div class="sl-none"><p>' + esc(m.error) + '</p></div>'; return; }
    if (S.chart.bins === 'custom' && m.effK && S.chart.kind === 'hist') {
      var kv = S.views.charts.querySelector('.sl-kval');
      if (kv) kv.textContent = S.chart.k + (m.effK !== +S.chart.k ? ' → ' + m.effK : '');
    }
    box.innerHTML = '<div class="sl-chart" data-tipbox>' + m.svgs.join('') + '</div>' +
      '<div class="sl-readout" aria-live="polite">' + esc(m.hint) + '</div>' +
      '<p class="sl-note">' + esc(m.caption) + '</p>' +
      (m.table ? '<details class="sl-tv"><summary>Data table</summary>' + tableHtml(m.table.head, m.table.rows.slice(0, 500), m.table.align) +
        (m.table.rows.length > 500 ? '<p class="sl-foot">First 500 of ' + m.table.rows.length + ' rows — Copy data has them all.</p>' : '') + '</details>' : '') +
      '<div class="sl-actions"><button type="button" class="sl-btn primary" data-act="ins-chart">Insert image</button>' +
      (m.spark ? '<button type="button" class="sl-btn" data-act="ins-spark" title="Insert a one-line text histogram">Insert sparkline</button>' : '') +
      '<button type="button" class="sl-btn" data-act="copy-chart">Copy data</button></div>';
  }

  // ---------------------------------------------------------------- tests view
  function renderTests() {
    var v = S.views.tests, t = S.test;
    if (!S.ds || !S.ds.cols.length) { v.innerHTML = noData('tests', 'Add data on the Data tab to run tests.'); return; }
    var N = names(cols('numeric')), Cc = names(cols('categorical')), XN = N.concat(names(cols('date'))), G = names(S.ds.cols.filter(canGroup));
    var html = seg('t.kind', TEST_KINDS, t.kind, 'Test', 'sl-kinds');
    html += '<div class="sl-ctl">';
    if (t.kind === 'corr') {
      html += '<div class="sl-field sl-segf"><span class="sl-micro">Method</span>' + seg('t.method', [['pearson', 'Pearson'], ['spearman', 'Spearman']], t.method, 'Method', 'sl-seg-sm') + '</div>';
      html += sel('t.cx', N, t.cx, 'X') + sel('t.cy', N, t.cy, 'Y');
    } else if (t.kind === 'reg') {
      html += sel('t.rx', XN, t.rx, 'X (predictor)') + sel('t.ry', N, t.ry, 'Y (outcome)');
      html += '<label class="sl-field sl-narrow"><span class="sl-micro">Predict at X =</span><input type="text" inputmode="decimal" data-opt="t.predX" value="' + esc(t.predX) + '" placeholder="' + (col(t.rx) && col(t.rx).type === 'date' ? 'YYYY-MM-DD' : 'e.g. 5') + '" autocomplete="off"></label>';
    } else if (t.kind === 't') {
      html += '<div class="sl-field sl-wide"><span class="sl-micro">Design</span>' + seg('t.ttype', [['one', 'One sample'], ['two', 'Two groups'], ['paired', 'Paired']], t.ttype, 'Design', 'sl-seg-sm') + '</div>';
      if (t.ttype === 'one') {
        html += sel('t.col', N, t.col, 'Column') + '<label class="sl-field sl-narrow"><span class="sl-micro">' + lab('Test value μ₀') + '</span><input type="text" inputmode="decimal" data-opt="t.mu0" value="' + esc(t.mu0) + '" autocomplete="off"></label>';
      } else if (t.ttype === 'two') {
        html += '<div class="sl-field sl-segf"><span class="sl-micro">Groups from</span>' + seg('t.tmode', [['cols', 'Two columns'], ['group', 'Group column']], t.tmode, 'Groups from', 'sl-seg-sm') + '</div>';
        if (t.tmode === 'cols') html += sel('t.a', N, t.a, 'Group A') + sel('t.b', N, t.b, 'Group B');
        else {
          var gc = col(t.group), lv = gc ? levelsOf(gc).slice(0, 200) : [];
          html += sel('t.value', N.filter(function (n) { return n !== t.group; }), t.value, 'Values') + sel('t.group', G.filter(function (n) { return n !== t.value; }), t.group, 'Group column');
          html += sel('t.la', lv, t.la, 'Group A') + sel('t.lb', lv, t.lb, 'Group B');
        }
        html += check('t.eqvar', t.eqvar, 'Assume equal variances (pooled)');
      } else {
        html += sel('t.a', N, t.a, 'First (A)') + sel('t.b', N, t.b, 'Second (B)');
      }
      var altL = t.ttype === 'one' ? [['two-sided', 'Mean ≠ μ₀'], ['greater', 'Mean > μ₀'], ['less', 'Mean < μ₀']] : [['two-sided', 'A ≠ B'], ['greater', 'A > B'], ['less', 'A < B']];
      html += sel('t.alt', altL, t.alt, 'Alternative', { cls: 'sl-narrow' });
    } else if (t.kind === 'anova') {
      html += '<div class="sl-field sl-segf"><span class="sl-micro">Groups from</span>' + seg('t.amode', [['group', 'Group column'], ['cols', 'Columns']], t.amode, 'Groups from', 'sl-seg-sm') + '</div>';
      if (t.amode === 'cols') html += chips('t.acols', N, t.acols, 'Columns (one group each)');
      else html += sel('t.avalue', N.filter(function (n) { return n !== t.agroup; }), t.avalue, 'Values') + sel('t.agroup', G.filter(function (n) { return n !== t.avalue; }), t.agroup, 'Group column');
    } else if (t.kind === 'chi') {
      html += '<div class="sl-field sl-segf"><span class="sl-micro">Counts from</span>' + seg('t.cmode', [['cols', 'Two columns'], ['table', 'Count table']], t.cmode, 'Counts from', 'sl-seg-sm') + '</div>';
      if (t.cmode === 'cols') html += sel('t.ca', G, t.ca, 'Rows') + sel('t.cb', G.filter(function (n) { return n !== t.ca; }), t.cb, 'Columns');
      else html += sel('t.clabel', Cc, t.clabel, 'Row labels', { none: 'Row numbers' }) + chips('t.ccols', N, t.ccols, 'Count columns');
    } else if (t.kind === 'norm') {
      html += sel('t.ncol', N, t.ncol, 'Column');
    }
    html += alphaSelect() + '</div><div class="sl-tres"></div>';
    v.innerHTML = html;
    renderTestResult();
  }
  function testModel(theme, W) {
    var t = S.test, a = prefs.alpha, cf = conf(), r, rep, svgs = [], extra = null, H = Math.round(Math.max(200, Math.min(280, W * 0.5)));
    function need(msg) { return { error: msg }; }
    if (t.kind === 'corr') {
      var xc = col(t.cx), yc = col(t.cy);
      if (!isNumCol(xc) || !isNumCol(yc)) return need('Correlation needs two numeric columns.');
      if (xc === yc) return need('Pick two different columns.');
      r = t.method === 'spearman' ? E.spearman(xc.num, yc.num) : E.pearson(xc.num, yc.num, cf);
      if (r.error) return need(r.error);
      var pr = E.pairs(xc.num, yc.num);
      rep = E.reports.correlation(r, { alpha: a, conf: cf, nameX: xc.name, nameY: yc.name, valuesX: pr[0], valuesY: pr[1], dropped: Math.max(E.finite(xc.num).length, E.finite(yc.num).length) - r.n });
      svgs.push(CH.scatter({ x: pr[0], y: pr[1], xLabel: xc.name, yLabel: yc.name, fit: null, id: 't' }, { w: W, h: H }, theme));
      var N = cols('numeric');
      if (N.length >= 3) {
        var m = E.corrMatrix(N.map(function (c) { return c.num; }), t.method);
        extra = E.reports.corrMatrix(m, names(N), { method: t.method });
      }
    } else if (t.kind === 'reg') {
      var rx = col(t.rx), ry = col(t.ry);
      if (!rx || !isNumCol(ry) || !(isNumCol(rx) || rx.type === 'date')) return need('Regression needs a numeric (or date) X and a numeric Y.');
      if (rx === ry) return need('Pick two different columns.');
      var f = E.linreg(rx.num, ry.num, cf);
      if (f.error) return need(f.error);
      rep = E.reports.regression(f, { alpha: a, nameX: rx.name, nameY: ry.name, decY: ry.dec, xDate: rx.type === 'date', dropped: Math.max(E.finite(rx.num).length, E.finite(ry.num).length) - f.n });
      if (String(t.predX).trim()) {
        var x0 = rx.type === 'date' ? E.parseDate(String(t.predX).trim()) / 864e5 : E.parseNumber(String(t.predX).trim());
        if (x0 === undefined || isNaN(x0)) rep.predNote = 'Couldn’t read “' + t.predX + '” as ' + (rx.type === 'date' ? 'a date.' : 'a number.');
        else {
          var p = E.predict(f, x0), lab = rx.type === 'date' ? E.fmtDate(x0 * 864e5) : E.fmtSig(x0, 8);
          rep.tables.push({ title: 'Prediction at ' + rx.name + ' = ' + lab, head: ['Predicted ' + ry.name, Math.round(cf * 100) + '% CI of mean', Math.round(cf * 100) + '% prediction interval'], align: ['r', 'r', 'r'],
            rows: [[E.fmtSig(p.y, 6), E.fmtCi(p.ci, function (v) { return E.fmtSig(v, 5); }), E.fmtCi(p.pi, function (v) { return E.fmtSig(v, 5); })]] });
          var xs = f.x, lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
          if (x0 < lo || x0 > hi) rep.checks.push({ ok: false, text: 'The prediction extrapolates beyond the observed ' + rx.name + ' range' });
        }
      }
      svgs.push(CH.scatter({ x: f.x, y: f.y, xLabel: rx.name, yLabel: ry.name, xDate: rx.type === 'date', fit: f, id: 't' }, { w: W, h: H }, theme));
      svgs.push('<div class="sl-subh sl-micro">Residuals against fitted values</div>' + CH.residuals(f, { w: W, h: Math.round(H * 0.8) }, theme, { yLabel: ry.name }));
    } else if (t.kind === 't') {
      if (t.ttype === 'one') {
        var oc = col(t.col);
        if (!isNumCol(oc)) return need('A one-sample t-test needs a numeric column.');
        var mu = E.parseNumber(String(t.mu0).trim());
        if (mu === undefined || isNaN(mu)) return need('Enter a number for μ₀, the value to test the mean against.');
        r = E.tOneSample(oc.num, mu, t.alt, cf);
        if (r.error) return need(r.error);
        rep = E.reports.oneSample(r, { alpha: a, name: oc.name, values: oc.num, dec: oc.dec });
      } else if (t.ttype === 'two') {
        var A, B, nA, nB;
        if (t.tmode === 'group') {
          var vc = col(t.value), gc = col(t.group);
          if (!isNumCol(vc) || !gc) return need('Pick a numeric value column and a group column.');
          if (!t.la || !t.lb || t.la === t.lb) return need('Pick two different groups.');
          var sp = splitBy(vc, gc), ia = sp.names.indexOf(t.la), ib = sp.names.indexOf(t.lb);
          if (ia < 0 || ib < 0) return need('Those groups have no values.');
          A = sp.groups[ia]; B = sp.groups[ib]; nA = t.la; nB = t.lb;
        } else {
          var ca = col(t.a), cb = col(t.b);
          if (!isNumCol(ca) || !isNumCol(cb)) return need('Pick two numeric columns.');
          if (ca === cb) return need('Pick two different columns.');
          A = ca.num; B = cb.num; nA = ca.name; nB = cb.name;
        }
        r = E.tTwoSample(A, B, t.alt, cf, t.eqvar);
        if (r.error) return need(r.error);
        rep = E.reports.twoSample(r, { alpha: a, nameA: nA, nameB: nB, valuesA: E.finite(A), valuesB: E.finite(B), dec: decOf(t.tmode === 'group' ? t.value : t.a) });
        svgs.push(CH.boxplot([{ name: nA, s: E.boxStats(A, prefs.qtype) }, { name: nB, s: E.boxStats(B, prefs.qtype) }], { w: W }, theme, { label: t.tmode === 'group' ? t.value : 'Value' }));
      } else {
        var pa = col(t.a), pb = col(t.b);
        if (!isNumCol(pa) || !isNumCol(pb)) return need('A paired t-test needs two numeric columns, one row per pair.');
        if (pa === pb) return need('Pick two different columns.');
        r = E.tPaired(pa.num, pb.num, t.alt, cf);
        if (r.error) return need(r.error);
        var both = 0;
        for (var i = 0; i < Math.max(pa.num.length, pb.num.length); i++) if (!isNaN(pa.num[i]) || !isNaN(pb.num[i])) both++;
        rep = E.reports.paired(r, { alpha: a, nameA: pa.name, nameB: pb.name, valuesA: pa.num, valuesB: pb.num, dec: pa.dec, dropped: both - r.n });
        svgs.push(CH.strip([{ name: pa.name + ' − ' + pb.name, values: r.diffs, mean: r.meanDiff }], { w: W }, theme, { label: 'Difference' }));
      }
    } else if (t.kind === 'anova') {
      var groups, gnames, what, sub;
      if (t.amode === 'cols') {
        var cs = t.acols.map(col).filter(isNumCol);
        if (cs.length < 2) return need('Pick at least two numeric columns (one group each).');
        groups = cs.map(function (c) { return E.finite(c.num); }); gnames = names(cs); what = 'value'; sub = gnames.join(', ');
      } else {
        var av = col(t.avalue), ag = col(t.agroup);
        if (!isNumCol(av) || !ag) return need('Pick a numeric value column and a group column.');
        var sp2 = splitBy(av, ag);
        if (sp2.names.length < 2) return need('“' + ag.name + '” needs at least two groups with values.');
        if (sp2.names.length > 60) return need('“' + ag.name + '” has ' + sp2.names.length + ' groups — too many for this test.');
        groups = sp2.groups; gnames = sp2.names; what = av.name; sub = av.name + ' by ' + ag.name;
      }
      r = E.anova(groups, gnames);
      if (r.error) return need(r.error);
      rep = E.reports.anova(r, { alpha: a, groups: groups, what: what, subtitle: sub, dec: decOf(t.amode === 'cols' ? t.acols[0] : t.avalue) });
      if (gnames.length <= 20) svgs.push(CH.boxplot(gnames.map(function (nm, i) { return { name: nm, s: E.boxStats(groups[i], prefs.qtype) }; }), { w: W }, theme, { label: what === 'value' ? 'Value' : what }));
    } else if (t.kind === 'chi') {
      var tab, rv, cv, rn, cn;
      if (t.cmode === 'cols') {
        var c1 = col(t.ca), c2 = col(t.cb);
        if (!c1 || !c2 || c1 === c2) return need('Pick two different columns of categories.');
        var ct = E.crosstab(keysOf(c1), keysOf(c2));
        if (ct.rows.length > 40 || ct.cols.length > 40) return need('Too many categories (' + ct.rows.length + ' × ' + ct.cols.length + ') — the chi-square test needs a handful per variable.');
        tab = ct.table; rn = ct.rows; cn = ct.cols; rv = c1.name; cv = c2.name;
      } else {
        var cc = t.ccols.map(col).filter(isNumCol);
        if (cc.length < 2) return need('Pick at least two count columns.');
        var lc = t.clabel ? col(t.clabel) : null;
        tab = []; rn = [];
        for (var ri = 0; ri < S.ds.n; ri++) {
          var row = cc.map(function (c) { return c.num[ri]; });
          if (row.every(function (x) { return isNaN(x); })) continue;
          if (row.some(function (x) { return isNaN(x) || x < 0; })) return need('Row ' + (ri + 1) + ' has a missing or negative count.');
          tab.push(row);
          rn.push(lc && lc.cat[ri] != null ? lc.cat[ri] : 'Row ' + (ri + 1));
        }
        cn = names(cc); rv = lc ? lc.name : 'Rows'; cv = 'Columns';
        if (tab.length < 2) return need('The count table needs at least two rows.');
      }
      r = E.chiSquare(tab, rn, cn);
      if (r.error) return need(r.error);
      rep = E.reports.chiSquare(r, { alpha: a, rowVar: rv, colVar: cv });
      if (t.cmode === 'cols') rep.checks.push({ ok: null, text: plural(r.N, 'row') + ' with both values counted' });
    } else if (t.kind === 'norm') {
      var nc = col(t.ncol);
      if (!isNumCol(nc)) return need('A normality check needs a numeric column.');
      var xs2 = E.finite(nc.num);
      if (xs2.length < 3) return need('Needs at least 3 values.');
      var sw = xs2.length <= 5000 ? E.shapiroWilk(xs2) : { error: 'n > 5000' };
      var dp = E.dagostinoPearson(xs2);
      if (sw.error && sw.error !== 'n > 5000' && (!dp || dp.error)) return need(sw.error);
      if (sw.error === 'n > 5000') sw = { error: 'Shapiro–Wilk is limited to n ≤ 5000' };
      rep = E.reports.normality(sw, dp, E.describe(xs2), { alpha: a, name: nc.name });
      if (sw.error === 'Shapiro–Wilk is limited to n ≤ 5000') rep.checks.unshift({ ok: null, text: 'Shapiro–Wilk is limited to n ≤ 5000; D’Agostino–Pearson is used instead' });
      svgs.push(CH.qq(E.qq(xs2), { w: W, h: H }, theme, { label: nc.name, id: 't' }));
    }
    if (!rep) return need('Pick a test.');
    return { rep: rep, svgs: svgs, extra: extra };
  }
  function decOf(name) { var c = col(name); return c && c.dec || 0; }
  function repHtml(rep, actions) {
    var html = '<div class="sl-card"><div class="sl-card-h"><div class="sl-card-t">' + esc(rep.title) + '</div>' + (rep.subtitle ? '<div class="sl-card-s">' + esc(rep.subtitle) + '</div>' : '') + '</div>';
    if (rep.readouts && rep.readouts.length) {
      html += '<div class="sl-ros">' + rep.readouts.map(function (ro) {
        return '<div class="sl-ro' + (ro.hot ? ' hot' : '') + '"><div class="sl-rk">' + h(ro.k) + '</div><div class="sl-val">' + hn(ro.v) + '</div>' + (ro.sub ? '<div class="sl-sub">' + hs(ro.sub) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (rep.sentence) html += '<p class="sl-interp">' + hs(rep.sentence) + '</p>';
    html += rep.svgHtml || '';
    (rep.tables || []).forEach(function (tb) {
      html += (tb.title ? '<div class="sl-micro sl-sec">' + lab(tb.title) + '</div>' : '') + tableHtml(tb.head, tb.rows, tb.align, rep.matrix ? 'sl-mx' : '');
    });
    if (rep.predNote) html += '<p class="sl-warnline">' + esc(rep.predNote) + '</p>';
    if (rep.checks && rep.checks.length) {
      html += '<div class="sl-micro sl-sec">Assumptions &amp; notes</div><ul class="sl-checks">' + rep.checks.map(function (c) {
        return '<li class="' + (c.ok === true ? 'ok' : c.ok === false ? 'warn' : 'info') + '"><span class="sl-ck" aria-label="' + (c.ok === true ? 'met' : c.ok === false ? 'warning' : 'note') + '">' +
          (c.ok === true ? '✓' : c.ok === false ? '!' : 'i') + '</span><span>' + hs(c.text) + '</span></li>';
      }).join('') + '</ul>';
    }
    return html + (actions || '') + '</div>';
  }
  function renderTestResult() {
    var box = S.views.tests.querySelector('.sl-tres');
    if (!box) return;
    var m = testModel(LIVE_THEME, chartWidth() - 26);
    S.testModel = m; S.hot = null;
    if (m.error) { box.innerHTML = '<div class="sl-none"><p>' + esc(m.error) + '</p></div>'; return; }
    m.rep.svgHtml = m.svgs.length ? '<div class="sl-chart sl-chart-sm" data-tipbox>' + m.svgs.join('') + '</div><div class="sl-readout" aria-live="polite">Hover or tap a mark for details</div>' : '';
    var act = '<div class="sl-actions"><button type="button" class="sl-btn primary" data-act="ins-test">Insert results</button><button type="button" class="sl-btn" data-act="copy-test">Copy TSV</button></div>';
    var html = repHtml(m.rep, act);
    if (m.extra) {
      var ex = m.extra;
      ex.matrix = true;
      html += repHtml(ex, '<div class="sl-actions"><button type="button" class="sl-btn" data-act="ins-matrix">Insert matrix</button><button type="button" class="sl-btn" data-act="copy-matrix">Copy TSV</button></div>');
    }
    box.innerHTML = html;
    // tint the matrix cells by r
    if (m.extra) {
      var cells = box.querySelectorAll('.sl-mx tbody td');
      [].forEach.call(cells, function (td) {
        var txt = td.textContent.trim(), v = parseFloat(txt.replace('\u2212', '-'));
        if (txt !== '1' && isFinite(v)) td.style.setProperty('--r', Math.abs(v).toFixed(2));
      });
    }
  }

  // ---------------------------------------------------------------- output into the note
  function blockEnd(ed) {
    var st = ed.state, doc = st.doc, line = doc.lineAt(st.selection.main.head), n = line.number;
    if (!line.text.trim()) return null;
    var inFence = Cade.inCodeFence ? Cade.inCodeFence(line.from) : false;
    while (n < doc.lines) {
      var next = doc.line(n + 1);
      if (inFence) { n++; if (/^\s*(```|~~~)/.test(next.text)) break; continue; }
      if (!next.text.trim()) break;
      n++;
    }
    return doc.line(n).to;
  }
  function editorReady() {
    var ed = Cade.editor;
    if (!ed) { toast('No note is open', 'error'); return null; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2200); return null; }
    return ed;
  }
  function insertBlock(md) {
    var ed = editorReady();
    if (!ed) return;
    md = disp(md);   // typographic minus in the note (TSV copies keep ASCII)
    var st = ed.state, doc = st.doc, sel = st.selection.main, end = blockEnd(ed), from, to, insert;
    if (end != null) { from = to = end; insert = '\n\n' + md + '\n'; }
    else {
      var line = doc.lineAt(sel.head);
      from = line.from; to = line.to;
      var prev = line.number > 1 ? doc.line(line.number - 1).text.trim() : '';
      var next = line.number < doc.lines ? doc.line(line.number + 1).text.trim() : '';
      insert = (prev ? '\n' : '') + md + (next ? '\n\n' : '\n');
      if (!next && line.number === doc.lines) insert = (prev ? '\n' : '') + md + '\n';
    }
    ed.dispatch({ changes: { from: from, to: to, insert: insert }, selection: { anchor: from + insert.length }, scrollIntoView: true, userEvent: 'input.statslab' });
    toast('Inserted into the note — Ctrl+Z to undo', 'success', 1800);
  }
  function svgSize(svg) {
    var m = /width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/.exec(svg);
    return m ? { w: +m[1], h: +m[2] } : { w: 600, h: 300 };
  }
  // Compose the export image: a title line, then each chart stacked.
  function composeExport(title, svgs, theme) {
    var W = 0, y = 30, parts = [];
    svgs.forEach(function (s) {
      if (/^<div/.test(s)) {
        var label = /<div[^>]*>([^<]*)<\/div>/.exec(s);
        s = s.replace(/^<div[^>]*>[^<]*<\/div>/, '');
        if (label) { parts.push('<text x="12" y="' + (y + 14) + '" style="fill:' + theme.muted + ';font-size:10px;font-weight:600;letter-spacing:0.08em">' + CH.esc(label[1].toUpperCase()) + '</text>'); y += 22; }
      }
      var sz = svgSize(s);
      W = Math.max(W, sz.w);
      parts.push(s.replace('<svg ', '<svg x="0" y="' + y + '" '));
      y += sz.h + 8;
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + y + '" viewBox="0 0 ' + W + ' ' + y + '" font-family="' + CH.esc(theme.font) + '">' +
      '<rect width="' + W + '" height="' + y + '" style="fill:' + theme.bg + '"/>' +
      '<text x="12" y="20" style="fill:' + theme.text + ';font-size:13px;font-weight:600">' + CH.esc(title) + '</text>' + parts.join('') + '</svg>';
  }
  function svgToPngBlob(svg, scale) {
    return new Promise(function (resolve, reject) {
      var sz = svgSize(svg), img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas');
          cv.width = Math.round(sz.w * scale); cv.height = Math.round(sz.h * scale);
          var ctx = cv.getContext('2d');
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, sz.w, sz.h);
          cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error('PNG encoding failed')); }, 'image/png');
        } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error('Could not render the chart')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function insertChartImage() {
    var ed = editorReady();
    if (!ed) return;
    if (typeof window.insertImageFile !== 'function') { toast('Image insert isn’t available here', 'error'); return; }
    var theme = exportTheme(), W = Math.min(720, Math.max(480, chartWidth()));
    var m = chartModel(theme, W);
    if (m.error) { toast(m.error, 'error'); return; }
    var svg = composeExport(m.title, m.svgs, theme);
    var btn = S.views.charts.querySelector('[data-act="ins-chart"]');
    if (btn) btn.disabled = true;
    svgToPngBlob(svg, 2).then(function (blob) {
      // land the image in its own paragraph after the current one (a line
      // straight after a table would become one of its rows)
      if (!S) throw new Error('closed');
      var end = blockEnd(ed), st = ed.state;
      if (end != null) ed.dispatch({ changes: { from: end, insert: '\n\n' }, selection: { anchor: end + 2 } });
      else {
        var line = st.doc.lineAt(st.selection.main.head), prev = line.number > 1 ? st.doc.line(line.number - 1).text.trim() : '';
        if (prev) ed.dispatch({ changes: { from: line.from, insert: '\n' }, selection: { anchor: line.from + 1 } });
        else ed.dispatch({ selection: { anchor: line.from } });
      }
      var file = new File([blob], 'chart.png', { type: 'image/png' });
      return window.insertImageFile(file);
    }).then(function () { if (btn) btn.disabled = false; }, function (e) {
      if (btn) btn.disabled = false;
      if (e && e.message === 'closed') return;
      toast('Insert failed: ' + ((e && e.message) || e), 'error', 2600);
    });
  }

  // ---------------------------------------------------------------- note / file / samples / recent
  function pickFromNote() {
    var ed = Cade.editor;
    if (!ed) { toast('No note is open', 'error'); return; }
    var st = ed.state, sel = st.selection.main, doc = st.doc;
    var room = '';
    try { room = Cade.roomsApi && Cade.roomsApi.activeRoom ? Cade.roomsApi.activeRoom() : ''; } catch (e) {}
    if (!sel.empty) {
      var text = doc.sliceString(sel.from, sel.to);
      var ds = E.parse(text);
      if (ds.cols.length) {
        setData(text, { name: (room ? room + ' · ' : '') + 'selection', src: 'note' });
        toast('Loaded the selection', 'success', 1400);
        return;
      }
    }
    var cands = E.findData(doc.toString(), doc.lineAt(sel.head).number - 1);
    S.cands = cands; S.candRoom = room;
    if (!cands.length) { toast('No table, CSV block or number list found in this note', 'info', 2600); return; }
    if (cands.length === 1 || cands[0].dist === 0) { loadCandidate(0); return; }
    openSheet('note');
  }
  function candLabel(c) {
    var k = { markdown: 'Table', csv: 'CSV', tsv: 'TSV', list: 'Numbers' }[c.kind] || 'Data';
    return k;
  }
  function loadCandidate(i) {
    var c = S.cands && S.cands[i];
    if (!c) return;
    closeSheet();
    var room = S.candRoom || '';
    var nm = (room ? room + ' · ' : '') + candLabel(c).toLowerCase() + ' at line ' + (c.from + 1);
    setData(c.text, { name: nm, src: 'note' });
    toast('Loaded ' + candLabel(c).toLowerCase() + ' from line ' + (c.from + 1) + (c.dist === 0 ? ' (at the cursor)' : ''), 'success', 1600);
  }
  function onFile() {
    var f = S.file.files && S.file.files[0];
    S.file.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) { toast('That file is too big (' + Math.round(f.size / 1e6) + ' MB; 12 MB at most)', 'error', 2600); return; }
    var rd = new FileReader();
    rd.onload = function () {
      if (!S) return;
      var text = String(rd.result || '');
      setData(text, { name: f.name.replace(/\.(csv|tsv|txt|tab|dat|md)$/i, ''), src: 'file' });
      if (!S.ds.cols.length) toast('No numbers or table found in ' + f.name, 'error', 2400);
      else toast('Opened ' + f.name, 'success', 1400);
    };
    rd.onerror = function () { toast('Couldn’t read ' + f.name, 'error'); };
    rd.readAsText(f);
  }
  function loadSample(id) {
    var s = SAMPLES.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    closeSheet();
    setData(s.text, { name: s.title, src: 'sample', overrides: s.overrides, chart: s.chart, test: s.test, tab: s.tab, recent: false });
  }
  function clearData() {
    if (!S.text) return;
    var keep = { text: S.text, name: S.name, readAs: S.readAs, overrides: S.overrides, src: S.src, chart: S.chart, test: S.test };
    setData('', { recent: false, tab: 'data' });
    showUndo(keep);
  }
  function showUndo(keep) {
    var old = S.views.data.querySelector('.sl-undo');
    if (old) old.remove();
    var b = document.createElement('div');
    b.className = 'sl-undo';
    b.setAttribute('role', 'status');
    b.innerHTML = '<span>Data cleared</span><button type="button" class="sl-btn">Undo</button>';
    S.views.data.insertBefore(b, S.views.data.firstChild);
    clearTimeout(S.undoT);
    S.undoT = setTimeout(function () { b.remove(); }, 8000);
    b.querySelector('button').addEventListener('click', function () {
      if (!S) return;
      clearTimeout(S.undoT); b.remove();
      setData(keep.text, { name: keep.name, readAs: keep.readAs, overrides: keep.overrides, src: keep.src, chart: keep.chart, test: keep.test, recent: false, tab: 'data' });
    });
  }

  // ---------------------------------------------------------------- sheets
  function openSheet(kind) {
    S.sheet = kind;
    S.sheetReturn = document.activeElement;
    renderSheet();
    S.sheetEl.hidden = false;
    var f = S.sheetEl.querySelector('.sl-sheet-b button, .sl-sheet-h button');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 20);
  }
  function closeSheet() {
    if (!S || !S.sheet) return;
    S.sheet = null;
    S.sheetEl.hidden = true;
    S.sheetEl.innerHTML = '';
    var r = S.sheetReturn;
    S.sheetReturn = null;
    if (r && r.isConnected && S.el.contains(r)) try { r.focus({ preventScroll: true }); } catch (e) {}
  }
  function renderSheet() {
    var k = S.sheet, title = '', body = '';
    if (k === 'samples') { title = 'Sample datasets'; body = sampleList(); }
    else if (k === 'note') {
      title = 'Data in this note';
      body = '<div class="sl-list">' + S.cands.map(function (c, i) {
        var ds = c.ds, colsTxt = ds.mode === 'list' ? plural(ds.cols[0].nonMissing, 'number') : names(ds.cols).slice(0, 4).join(', ') + (ds.cols.length > 4 ? '…' : '');
        return '<button type="button" class="sl-li" data-act="pick" data-v="' + i + '"><span class="sl-kchip">' + esc(candLabel(c)) + '</span><span class="sl-lt"><b>' + esc(colsTxt) + '</b>' +
          '<span>Line ' + (c.from + 1) + (c.to > c.from ? '–' + (c.to + 1) : '') + ' · ' + esc(ds.mode === 'list' ? 'list' : plural(ds.cols.length, 'column') + ' × ' + plural(ds.n, 'row')) + (c.dist === 0 ? ' · at the cursor' : '') + '</span></span></button>';
      }).join('') + '</div>';
    } else if (k === 'recent') {
      title = 'Recent datasets';
      body = '<div class="sl-list sl-recent"><p class="sl-foot">Loading…</p></div>';
      idbGet(RECENT_KEY).then(function (list) {
        if (!S || S.sheet !== 'recent') return;
        list = Array.isArray(list) ? list : [];
        S.recent = list;
        var el = S.sheetEl.querySelector('.sl-recent');
        if (!el) return;
        el.innerHTML = list.length ? list.map(function (x, i) {
          return '<div class="sl-li sl-rli"><button type="button" class="sl-lmain" data-act="recent-load" data-v="' + i + '"><span class="sl-lt"><b>' + esc(x.name || 'Untitled data') + '</b><span>' +
            esc((x.dims || '') + ' · ' + ago(x.at)) + '</span></span></button><button type="button" class="sl-ib" data-act="recent-del" data-v="' + i + '" aria-label="Remove ' + esc(x.name || 'dataset') + ' from recent" title="Remove">×</button></div>';
        }).join('') + '<div class="sl-actions"><button type="button" class="sl-btn sl-quiet" data-act="recent-clear">Clear list</button></div>'
          : '<p class="sl-help">Datasets you paste, open or pick from a note are kept here on this device (the last ' + MAX_RECENT + ').</p>';
      });
    }
    S.sheetEl.innerHTML = '<div class="sl-scrim" data-act="sheet-close"></div><div class="sl-sheet-in" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="sl-sheet-h"><span class="sl-micro">' + esc(title) + '</span><button type="button" class="sl-ib" data-act="sheet-close" aria-label="Close">×</button></div>' +
      '<div class="sl-sheet-b">' + body + '</div></div>';
  }
  function loadRecent(i) {
    var x = S.recent && S.recent[i];
    if (!x) return;
    closeSheet();
    setData(x.text, { name: x.name, readAs: x.readAs, overrides: x.overrides, src: x.src || 'paste' });
  }
  function deleteRecent(i) {
    var x = S.recent && S.recent[i];
    if (!x) return;
    S.recent.splice(i, 1);
    idbSet(RECENT_KEY, S.recent);
    renderSheet();
  }

  // ---------------------------------------------------------------- events
  function setOpt(key, val) {
    var parts = key.split('.'), obj = parts[0] === 'c' ? S.chart : parts[0] === 't' ? S.test : null, k = parts[1];
    if (key === 'qtype') { prefs.qtype = /^\d$/.test(val) ? +val : val; savePrefs(); S.dirty = { data: false, summary: true, charts: true, tests: true }; renderView(S.tab); return; }
    if (key === 'alpha') { prefs.alpha = +val; savePrefs(); S.dirty = { data: false, summary: true, charts: true, tests: true }; renderView(S.tab); return; }
    if (!obj) return;
    obj[k] = val;
    if (key === 't.group') { var gc = col(val), lv = gc ? levelsOf(gc) : []; S.test.la = lv[0]; S.test.lb = lv[1]; }
    if (key === 'c.bins' && val === 'custom' && S.chartModel && S.chartModel.effK) S.chart.k = S.chartModel.effK;
    if (key === 'c.group' && val && !isNumCol(col(S.chart.value))) S.chart.value = names(cols('numeric')).filter(function (n) { return n !== val; })[0];
    fixOptions();
    S.dirty[parts[0] === 'c' ? 'charts' : 'tests'] = true;
    renderView(S.tab);
    scheduleSave();
  }
  function onClick(e) {
    if (!S) return;
    if (S.hot && !(e.target.closest && e.target.closest('[data-tip]'))) clearHot();   // tap outside a mark deselects
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !S.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    if (!S.ready && act !== 'sheet-close') return;
    switch (act) {
      case 'tab': setTab(v); break;
      case 'note': pickFromNote(); break;
      case 'file': S.file.click(); break;
      case 'samples': openSheet('samples'); break;
      case 'sample': loadSample(v); break;
      case 'clear': clearData(); break;
      case 'readas': S.readAs = v; reparse(); break;
      case 'coltype': colTypeMenu(b, +v); break;
      case 'recent': if (S.sheet === 'recent') closeSheet(); else openSheet('recent'); break;
      case 'recent-load': loadRecent(+v); break;
      case 'recent-del': deleteRecent(+v); break;
      case 'recent-clear': S.recent = []; idbSet(RECENT_KEY, []); renderSheet(); break;
      case 'pick': loadCandidate(+v); break;
      case 'sheet-close': closeSheet(); break;
      case 'opt': setOpt(b.getAttribute('data-k'), v); break;
      case 'chip': {
        var key = b.getAttribute('data-k'), parts = key.split('.'), obj = parts[0] === 'c' ? S.chart : S.test, list = (obj[parts[1]] || []).slice(), at = list.indexOf(v);
        if (at >= 0) { if (list.length > 1) list.splice(at, 1); } else list.push(v);
        var order = names(cols('numeric'));
        list.sort(function (x, y) { return order.indexOf(x) - order.indexOf(y); });
        obj[parts[1]] = list;
        S.dirty[parts[0] === 'c' ? 'charts' : 'tests'] = true;
        renderView(S.tab); scheduleSave();
        break;
      }
      case 'ins-summary': insertBlock(summaryOutput('md')); break;
      case 'copy-summary': copyText(summaryOutput('tsv'), 'Summary copied'); break;
      case 'ins-chart': insertChartImage(); break;
      case 'ins-spark': if (S.chartModel && S.chartModel.spark) insertBlock(S.chartModel.spark); break;
      case 'copy-chart': if (S.chartModel && S.chartModel.table) copyText(E.tsv(S.chartModel.table.head, S.chartModel.table.rows), 'Chart data copied'); break;
      case 'ins-test': if (S.testModel && S.testModel.rep) insertBlock(E.reportMarkdown(S.testModel.rep)); break;
      case 'copy-test': if (S.testModel && S.testModel.rep) copyText(E.reportTsv(S.testModel.rep), 'Results copied'); break;
      case 'ins-matrix': if (S.testModel && S.testModel.extra) insertBlock(E.reportMarkdown(S.testModel.extra)); break;
      case 'copy-matrix': if (S.testModel && S.testModel.extra) copyText(E.reportTsv(S.testModel.extra), 'Matrix copied'); break;
    }
  }
  function onChange(e) {
    if (!S || !S.ready) return;
    var t = e.target, key = t.getAttribute && t.getAttribute('data-opt');
    if (!key || key === 'text' || key === 'name') return;
    if (key === 't.mu0' || key === 't.predX') { S.test[key.slice(2)] = t.value; renderTestResult(); scheduleSave(); return; }
    if (key === 'c.k') { S.chart.k = +t.value; renderChartResult(); scheduleSave(); return; }
    setOpt(key, t.type === 'checkbox' ? t.checked : t.value);
  }
  function onInput(e) {
    if (!S || !S.ready) return;
    var t = e.target, key = t.getAttribute && t.getAttribute('data-opt');
    if (key === 'text') {
      // replacing a sample / file / note table with something else: drop its name
      if (S.src !== 'paste' && S.name && firstLine(t.value) !== firstLine(S.text)) { S.name = ''; S.nameEl.value = ''; }
      S.text = t.value;
      S.src = 'paste';
      clearTimeout(S.parseT);
      S.parseT = setTimeout(function () { if (S) { reparse(); saveRecentSoon(); } }, S.text.length > 2e5 ? 600 : 220);
    } else if (key === 'name') {
      S.name = t.value.trim();
      scheduleSave();
      if (S.ds && S.ds.cols.length) saveRecentSoon();
    } else if (key === 't.mu0' || key === 't.predX') {
      S.test[key.slice(2)] = t.value;
      clearTimeout(S.inT);
      S.inT = setTimeout(function () { if (S) { renderTestResult(); scheduleSave(); } }, 350);
    } else if (key === 'c.k') {
      S.chart.k = +t.value;
      clearTimeout(S.inT);
      S.inT = setTimeout(function () { if (S) renderChartResult(); }, 60);
      scheduleSave();
    }
  }
  function onKey(e) {
    if (!S || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (k === 'Escape') {
      if (document.querySelector('.cd-pop')) return;   // a CadeDialog menu closes itself
      e.preventDefault(); e.stopPropagation();
      if (S.sheet) { closeSheet(); return; }
      if (S.hot && S.hot.isConnected) { clearHot(); return; }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { t.blur(); S.el.focus && S.el.setAttribute('tabindex', '-1'); try { S.el.focus({ preventScroll: true }); } catch (x) {} return; }
      close();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();   // typing here must not reach the editor's shortcuts
      if (k === 'Enter' && tag === 'INPUT' && t.type === 'text') { e.preventDefault(); t.blur(); onChange({ target: t }); }
      return;
    }
    // arrow keys move between tabs / segmented options
    if ((k === 'ArrowRight' || k === 'ArrowLeft') && t.parentNode && (t.getAttribute('role') === 'tab' || t.getAttribute('role') === 'radio')) {
      var sibs = [].slice.call(t.parentNode.children).filter(function (x) { return x.tagName === 'BUTTON'; }), i = sibs.indexOf(t);
      var n = sibs[(i + (k === 'ArrowRight' ? 1 : -1) + sibs.length) % sibs.length];
      if (n) { e.preventDefault(); n.click(); var again = S.root.querySelector('[data-act="' + n.getAttribute('data-act') + '"][data-v="' + cssEsc(n.getAttribute('data-v')) + '"]' + (n.getAttribute('data-k') ? '[data-k="' + n.getAttribute('data-k') + '"]' : '')); if (again) again.focus(); }
    }
  }
  // Chart readout: hover (mouse) or tap (touch) a mark.
  function onOver(e) {
    var tip = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!tip) return;
    var box = tip.closest('[data-tipbox]'), ro = box && box.nextElementSibling;
    if (ro && ro.classList.contains('sl-readout')) { ro.textContent = disp(tip.getAttribute('data-tip')); ro.classList.add('on'); }
    if (S.hot && S.hot !== tip) S.hot.classList.remove('sl-hot');
    S.hot = tip; tip.classList.add('sl-hot');
  }
  function clearHot() {
    if (!S || !S.hot) return;
    var box = S.hot.closest ? S.hot.closest('[data-tipbox]') : null, ro = box && box.nextElementSibling;
    S.hot.classList.remove('sl-hot'); S.hot = null;
    if (ro && ro.classList.contains('sl-readout')) {
      ro.classList.remove('on');
      ro.textContent = S.tab === 'charts' && S.chartModel ? S.chartModel.hint : 'Hover or tap a mark for details';
    }
  }
  function onOut(e) {
    if (e.pointerType === 'touch') return;
    var box = e.target.closest ? e.target.closest('[data-tipbox]') : null;
    if (!box || (e.relatedTarget && box.contains(e.relatedTarget))) return;
    clearHot();
  }
  function onResize() {
    if (!S || !S.ready || isMin()) return;
    var w = S.body.clientWidth;
    if (Math.abs(w - (S.lastW || 0)) < 8) return;
    S.lastW = w;
    clearTimeout(S.rsT);
    S.rsT = setTimeout(function () {
      if (!S) return;
      if (S.tab === 'charts') renderChartResult();
      else if (S.tab === 'tests') renderTestResult();
      S.dirty.charts = S.tab !== 'charts'; S.dirty.tests = S.tab !== 'tests';
    }, 150);
  }
  function onVis() { if (document.hidden) flushSave(); }
  function onPageHide() { flushSave(); }

  // ---------------------------------------------------------------- open / close
  function cleanup() {
    if (!S) return;
    flushSave();
    clearTimeout(S.parseT); clearTimeout(S.saveT); clearTimeout(S.recentT); clearTimeout(S.inT); clearTimeout(S.rsT); clearTimeout(S.undoT);
    if (S.grid && S.grid.raf) cancelAnimationFrame(S.grid.raf);
    if (S.ro) S.ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    S = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="sl-root"><div class="sl-loading">Loading…</div></div>');
    var tools = document.createElement('div');
    tools.className = 'sl-tools';
    tools.innerHTML = '<button type="button" class="sl-hbtn" data-act="recent" title="Recent datasets" aria-label="Recent datasets">' + ICON_CLOCK + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    S = { el: el, root: el.querySelector('.sl-root'), ready: false, text: '', name: '', readAs: 'auto', overrides: {}, src: 'paste', tab: 'data', ds: null,
      chart: defaultChart(), test: defaultTest(), dirty: {}, sheet: null, cands: [], recent: [] };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerover', onOver);
    el.addEventListener('pointerout', onOut);
    el.addEventListener('cade-panel-minimize', flushSave);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    var sess = idbGet(SESSION_KEY);
    Promise.all([loadScript(ENGINE_URL, '__StatsLabEngine'), loadScript(CHARTS_URL, '__StatsLabCharts'), sess]).then(function (res) {
      if (!S || S.el !== el) return;
      E = res[0]; CH = res[1];
      renderShell();
      S.ready = true;
      var ss = res[2];
      if (ss && typeof ss === 'object' && typeof ss.text === 'string' && ss.text) {
        S.text = ss.text; S.name = ss.name || ''; S.readAs = ss.readAs || 'auto'; S.overrides = ss.overrides || {}; S.src = ss.src || 'paste';
        S.chart = Object.assign(defaultChart(), ss.chart || {}); S.test = Object.assign(defaultTest(), ss.test || {});
        S.input.value = S.text; S.nameEl.value = S.name;
        reparse(true);
        setTab(ss.tab && S.views[ss.tab] ? ss.tab : 'data');
      } else {
        S.ds = E.parse('');
        S.dirty = { data: true, summary: true, charts: true, tests: true };
        renderBar();
        setTab('data');
      }
      if (window.ResizeObserver) { S.ro = new ResizeObserver(onResize); S.ro.observe(S.body); }
      S.lastW = S.body.clientWidth;
    }, function () {
      if (S && S.el === el) S.root.innerHTML = '<div class="sl-none"><p>Stats Lab couldn’t load its files. Check the connection and open it again.</p></div>';
    });
  }

  Cade.registerWidget({
    name: 'Stats Lab',
    description: 'Paste numbers or a table for summary stats, histograms, box plots, regression, t-tests, ANOVA and χ²',
    icon: '📉',
    tags: 'stats,statistics,data,csv,table,mean,median,standard deviation,quartiles,histogram,box plot,scatter,regression,correlation,t-test,anova,chi-square,normality,shapiro,q-q,analysis',
    open: open,
    close: close,
  });
})();
