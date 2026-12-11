/* Cipher Lab — type a message and see it in every keyless cipher at once, or
 * open one cipher as a two-way translator.
 *
 *   All ciphers  one message box over a long list: every cipher's encoding of
 *                the message, live as you type. Filter by category or search,
 *                pin favorites to the top, copy any result (drawn ciphers copy
 *                as a PNG), tap an output to see all of it.
 *   Translate    two panes like a translator: English ⇄ the chosen cipher.
 *                Swap to decode; drawn ciphers decode from a glyph keyboard.
 *
 * The ciphers live in family files (cl-*.js) that add themselves to the
 * registry in cl-core.js; this file is only the UI. The list renders lazily:
 * only rows near the viewport are encoded, a few per frame, so 130-odd
 * ciphers stay smooth while typing. Prefs (message, pins, view) persist in
 * Cade.store under cade-cipherlab. Works offline once cached. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();   // this file's folder — only valid while it evaluates
  Cade.loadCSS('cipherlab.css');

  var NAME = 'Cipher Lab', PANEL_ID = 'cipherlab-panel', PREFS_KEY = 'cade-cipherlab';
  var FAMILIES = ['cl-classic.js', 'cl-words.js', 'cl-bytes.js', 'cl-pack.js', 'cl-hash.js', 'cl-barcode.js',
    'cl-picture.js', 'cl-scripts-a.js', 'cl-scripts-b.js'];
  var QR_CORE = BASE + '../qr/qr-core.js';
  var MAX_LIST_IN = 5000;     // characters the list encodes (Translate takes everything)
  var MAX_LIST_OUT = 1500;    // characters of text output a list row shows
  var MAX_LIST_TOKENS = 260;  // glyphs a list row draws
  var FRAME_BUDGET = 10;      // ms of encoding per animation frame
  var SAMPLE = 'Meet me at the old oak at midnight';

  var CAT_TONE = { classical: 'purple', codes: 'blue', pictorial: 'teal', scripts: 'green', wordplay: 'amber',
    hidden: 'pink', barcode: 'orange', encoding: 'neutral', hash: 'neutral' };

  // ------------------------------------------------------------------ icons
  function ico(d, w) { return '<svg viewBox="0 0 16 16" width="' + (w || 14) + '" height="' + (w || 14) + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    copy: ico('<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/>'),
    star: ico('<path d="M8 2.2l1.75 3.6 3.95.55-2.86 2.77.68 3.93L8 11.2l-3.52 1.85.68-3.93L2.3 6.35l3.95-.55z"/>'),
    open: ico('<path d="M3 5.5h9.5M10 3l2.5 2.5L10 8M13 10.5H3.5M6 8l-2.5 2.5L6 13"/>'),
    swap: ico('<path d="M3 5.5h9.5M10 3l2.5 2.5L10 8M13 10.5H3.5M6 8l-2.5 2.5L6 13"/>', 16),
    search: ico('<circle cx="7" cy="7" r="4.25"/><path d="M10.2 10.2L13.5 13.5"/>'),
    x: ico('<path d="M4 4l8 8M12 4l-8 8"/>'),
    down: ico('<path d="M4 6l4 4 4-4"/>', 12),
    prev: ico('<path d="M10 3.5L5.5 8 10 12.5"/>'),
    next: ico('<path d="M6 3.5L10.5 8 6 12.5"/>'),
    img: ico('<rect x="2.5" y="3" width="11" height="10" rx="1.5"/><circle cx="6" cy="6.5" r="1.1"/><path d="M13.5 11l-3.5-3.5L4 13"/>'),
    back: ico('<path d="M6 4.5h7v7H6L2.5 8z"/><path d="M8 6.5l3 3M11 6.5l-3 3"/>')
  };

  // ------------------------------------------------------------------ state
  var CL = null;          // the registry once loaded
  var loading = null;
  var panel = null;
  var S = null;
  var prefs = { msg: '', view: 'all', cat: 'all', pins: [], tid: '', dir: 'enc', ctext: '', opts: {} };

  function readPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || '{}') || {};
      if (typeof p.msg === 'string') prefs.msg = p.msg;
      if (p.view === 'tr' || p.view === 'all') prefs.view = p.view;
      if (typeof p.cat === 'string') prefs.cat = p.cat;
      if (Array.isArray(p.pins)) prefs.pins = p.pins.filter(function (x) { return typeof x === 'string'; });
      if (typeof p.tid === 'string') prefs.tid = p.tid;
      if (p.dir === 'dec' || p.dir === 'enc') prefs.dir = p.dir;
      if (typeof p.ctext === 'string') prefs.ctext = p.ctext;
      // Chosen options, by cipher: { 'emoji-hide': { carrier: '🦊' } }
      prefs.opts = {};
      if (p.opts && typeof p.opts === 'object') Object.keys(p.opts).forEach(function (id) {
        var o = p.opts[id], keep = {};
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' && o[k].length <= 64) keep[k] = o[k]; });
        prefs.opts[id] = keep;
      });
    } catch (e) {}
  }
  var saveT = 0;
  function savePrefs() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      if (!S) return;
      var pins = Object.keys(S.pins).filter(function (k) { return S.pins[k]; });
      var p = { msg: S.msg.slice(0, 4000), view: S.view, cat: S.cat, pins: pins, tid: S.tid, dir: S.dir,
        ctext: (S.ctext || '').slice(0, 4000), opts: S.opts };
      try { Cade.store.set(PREFS_KEY, JSON.stringify(p)); } catch (e) {}
    }, 300);
  }

  // ------------------------------------------------------------------ loading
  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Could not load ' + url.split('/').pop())); };
      document.head.appendChild(s);
    });
  }
  function loadEngine() {
    if (CL) return Promise.resolve(CL);
    if (loading) return loading;
    var missing = [];
    loading = (window.CipherLab ? Promise.resolve() : loadScript(BASE + 'cl-core.js')).then(function () {
      var jobs = FAMILIES.map(function (f) {
        return loadScript(BASE + f).catch(function () { missing.push(f); });
      });
      if (!window.__cadeQRCore) jobs.push(loadScript(QR_CORE).catch(function () {}));
      return Promise.all(jobs);
    }).then(function () {
      if (!window.CipherLab) throw new Error('Cipher Lab engine missing');
      CL = window.CipherLab;
      CL.__missing = missing;
      return CL;
    });
    loading.catch(function () { loading = null; });
    return loading;
  }

  // ------------------------------------------------------------------ helpers
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(sel, root) { return (root || panel).querySelector(sel); }
  function catName(id) { for (var i = 0; i < CL.CATS.length; i++) if (CL.CATS[i].id === id) return CL.CATS[i].name; return id; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function nfmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function toast(msg, type) { try { Cade.showToast(msg, type || 'success', 1800); } catch (e) {} }
  function chars(s) { return Array.from(s).length; }
  // Output with nothing visible in it (zero-width / tag / whitespace codes).
  var INVIS = /[\s­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]|\udb40[\udc00-\udfff]/g;
  function isInvisible(s) { return s.length > 0 && s.replace(INVIS, '') === ''; }

  // Run a cipher: { kind, val } or { err }, maybe as a Promise.
  function run(def, fn, input) {
    var out;
    try { out = fn === 'encode' ? def.encode(input, CL.opts(def, S && S.opts[def.id])) : def[fn](input); } catch (e) { return { err: e && e.message || 'error' }; }
    if (out && typeof out.then === 'function') {
      return out.then(function (v) { return wrap(v); }, function (e) { return { err: e && e.message || 'error' }; });
    }
    return wrap(out);
  }
  function wrap(v) {
    var k = CL.kind(v);
    if (k === 'unknown') return { err: 'no output' };
    return { kind: k, val: v };
  }
  function textOf(r) {
    if (!r || r.err) return '';
    if (r.kind === 'text') return r.val;
    if (r.kind === 'glyphs') return r.val.tokens.join('');
    return '';
  }

  // ------------------------------------------------------------------ glyphs
  // One sprite per panel: each glyph is a <symbol> drawn once and <use>d.
  var symIds = {}, symN = 0;
  function sym(set, key) {
    var k = set.id + '\u0000' + key;
    if (symIds[k]) return symIds[k];
    var id = 'clg-' + set.id + '-' + (++symN);
    var defs = panel && panel.querySelector('.cl-sprite defs');
    if (!defs) return '';
    defs.insertAdjacentHTML('beforeend', '<symbol id="' + id + '" viewBox="0 0 ' + set.w + ' ' + set.h + '">' + safeSvg(set.svg(key)) + '</symbol>');
    symIds[k] = id;
    return id;
  }
  function safeSvg(m) { return String(m || '').replace(/<\s*\/?\s*(script|foreignObject)[^>]*>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ''); }
  function paintAttrs(set) {
    if (set.paint === 'stroke') return ' fill="none" stroke="currentColor" stroke-width="' + (set.stroke || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"';
    if (set.paint === 'fill') return ' fill="currentColor"';
    return '';
  }
  function glyphHTML(set, key, cls) {
    var id = sym(set, key);
    return '<svg class="' + (cls || 'cl-g') + '" viewBox="0 0 ' + set.w + ' ' + set.h + '" style="aspect-ratio:' + set.w + '/' + set.h + '"' + paintAttrs(set) +
      ' role="img" aria-label="' + esc(set.label(key)) + '"><use href="#' + id + '" width="' + set.w + '" height="' + set.h + '"/></svg>';
  }
  function tokensHTML(set, tokens, max) {
    var h = '', n = Math.min(tokens.length, max || tokens.length);
    for (var i = 0; i < n; i++) {
      var t = tokens[i];
      if (t === ' ') h += '<span class="cl-gap"></span>';
      else if (t === '\n') h += '<span class="cl-br"></span>';
      else if (set.has(t)) h += glyphHTML(set, t);
      else h += '<span class="cl-raw">' + esc(t) + '</span>';
    }
    if (tokens.length > n) h += '<span class="cl-more">+' + nfmt(tokens.length - n) + '</span>';
    return h;
  }
  // A drawn result as one standalone SVG (for copying/saving as an image).
  function glyphPicture(set, tokens) {
    var H = 48, gw = H * set.w / set.h, gap = set.join ? 0 : H * 0.12, word = H * 0.5, maxW = 1000, pad = 16;
    var ink = '#1b2522', x = 0, y = 0, lines = [[]], widest = 0;
    tokens.forEach(function (t) {
      if (t === '\n') { lines.push([]); x = 0; return; }
      var w = t === ' ' ? word : set.has(t) ? gw : H * 0.6 * Array.from(t).length;
      if (x + w > maxW && x > 0 && t !== ' ') { lines.push([]); x = 0; }
      if (t === ' ' && x === 0) return;
      lines[lines.length - 1].push({ t: t, x: x, w: w });
      x += w + gap;
      widest = Math.max(widest, x);
    });
    var body = '', lh = H * 1.3;
    lines.forEach(function (ln, li) {
      y = pad + li * lh;
      ln.forEach(function (g) {
        if (g.t === ' ') return;
        if (set.has(g.t)) {
          body += '<svg x="' + (pad + g.x).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + gw.toFixed(1) + '" height="' + H + '" viewBox="0 0 ' + set.w + ' ' + set.h + '"' +
            paintAttrs(set).replace(/currentColor/g, ink) + '>' + safeSvg(set.svg(g.t)) + '</svg>';
        } else {
          body += '<text x="' + (pad + g.x).toFixed(1) + '" y="' + (y + H * 0.75).toFixed(1) + '" font-family="system-ui,sans-serif" font-size="' + (H * 0.7) + '" fill="' + ink + '">' + esc(g.t) + '</text>';
        }
      });
    });
    var W = Math.ceil(Math.max(widest, 1) + pad * 2), Ht = Math.ceil(pad * 2 + lines.length * lh - (lh - H));
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + Ht + '" width="' + W + '" height="' + Ht + '"><rect width="100%" height="100%" fill="#fff"/>' + body + '</svg>', w: W, h: Ht };
  }
  function wideBars(p) { return /crispEdges/.test(p.svg) && p.w / p.h >= 1.6; }
  function pictureHTML(p, cls) {
    var svg = safeSvg(p.svg).replace(/^<svg\b/, '<svg preserveAspectRatio="xMinYMid meet" width="100%" height="100%"');
    return '<div class="' + (cls || 'cl-pic') + (p.w / p.h < 1.6 ? ' sq' : '') + '" style="aspect-ratio:' + p.w + '/' + p.h + '">' + svg + '</div>';
  }

  // ------------------------------------------------------------------ copy
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(s).then(function () { return true; }, function () { return legacyCopy(s); });
    }
    return Promise.resolve(legacyCopy(s));
  }
  function legacyCopy(s) {
    var ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok;
  }
  function svgToPng(p) {
    return new Promise(function (resolve, reject) {
      var svg = p.svg;
      if (!/xmlns=/.test(svg)) svg = svg.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
      var crisp = /crispEdges/.test(svg), big = Math.max(p.w, p.h);
      var scale = crisp ? Math.max(3, Math.min(12, Math.floor(2400 / big))) : Math.max(1, Math.min(4, 1200 / big));
      var w = Math.round(p.w * scale), h = Math.round(p.h * scale);
      svg = svg.replace(/^<svg\b/, '<svg width="' + w + '" height="' + h + '"').replace(/currentColor/g, '#1b2522');
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.imageSmoothingEnabled = false;
        g.drawImage(img, 0, 0, w, h);
        c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('no image')); }, 'image/png');
      };
      img.onerror = function () { reject(new Error('Could not draw the image')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function resultPicture(def, r) {
    if (r.kind === 'picture') return r.val;
    if (r.kind === 'glyphs') return glyphPicture(CL.glyphs(def.glyphs), r.val.tokens);
    return null;
  }
  function copyResult(def, r) {
    if (!r || r.err) return;
    if (r.kind === 'text') {
      copyText(r.val).then(function (ok) { toast(ok ? 'Copied ' + def.name : 'Copy failed', ok ? 'success' : 'error'); });
      return;
    }
    var p = resultPicture(def, r);
    if (!p) return;
    var blob = svgToPng(p);
    if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () {
        toast('Copied ' + def.name + ' as an image');
      }, function () { saveResult(def, r); });
    } else saveResult(def, r);
  }
  function saveResult(def, r) {
    var p = resultPicture(def, r);
    if (!p) return;
    svgToPng(p).then(function (b) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'cipher-' + def.id + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('Saved ' + a.download);
    }, function (e) { toast(e.message, 'error'); });
  }

  // ------------------------------------------------------------------ panel
  function open() {
    Cade.closeAllMenus();
    if (panel && panel.isConnected) { close(); return; }
    readPrefs();
    S = {
      msg: prefs.msg, view: prefs.view, cat: prefs.cat, q: '', pins: {}, tid: prefs.tid, dir: prefs.dir,
      ctext: prefs.ctext, ctoks: [], gen: 0, res: {}, rows: {}, expanded: {}, queue: [], visible: {}, raf: 0,
      lastInput: 0, slow: {}, trGen: 0, pickIdx: 0, opts: prefs.opts
    };
    prefs.pins.forEach(function (id) { S.pins[id] = true; });
    symIds = {}; symN = 0;
    panel = Cade.mkPanel(PANEL_ID, '🔏 ' + NAME,
      '<div class="cl-wrap"><div class="cl-loading" role="status"><span class="cl-spin"></span>Loading ciphers…</div></div>' +
      '<svg class="cl-sprite" aria-hidden="true" focusable="false"><defs></defs></svg>');
    panel._onClose = cleanup;
    loadEngine().then(function () {
      if (!panel || !panel.isConnected) return;
      build();
    }, function (e) {
      if (!panel) return;
      $('.cl-wrap').innerHTML = '<div class="cl-empty"><b>Cipher Lab couldn’t load</b><span>' + esc(e.message) + '. Check your connection and open it again.</span></div>';
    });
  }
  function close() { if (panel) { var p = panel; p.remove(); cleanup(); } }
  function cleanup() {
    if (S) { if (S.raf) cancelAnimationFrame(S.raf); if (S.io) S.io.disconnect(); clearTimeout(S.slowT); }
    document.removeEventListener('keydown', onDocKey, true);
    savePrefsNow();
    panel = null;
  }
  function savePrefsNow() { if (S) { clearTimeout(saveT); savePrefs(); } }

  function all() { return CL.list(); }
  function build() {
    if (!S.tid || !CL.get(S.tid)) S.tid = (CL.get('atbash') || all()[0] || {}).id || '';
    if (S.cat !== 'all' && S.cat !== 'pinned' && !CL.CATS.some(function (c) { return c.id === S.cat; })) S.cat = 'all';
    var n = all().length;
    $('.cl-wrap').innerHTML =
      '<div class="cl-top">' +
        '<div class="cl-seg" role="tablist" aria-label="Cipher Lab views">' +
          '<button type="button" role="tab" class="cl-seg-b" data-view="all">All ciphers</button>' +
          '<button type="button" role="tab" class="cl-seg-b" data-view="tr">Translate</button>' +
        '</div>' +
        '<span class="cl-count" title="Ciphers that need no key">' + n + ' ciphers</span>' +
      '</div>' +
      '<div class="cl-view cl-all" data-v="all">' +
        '<div class="cl-msg">' +
          '<div class="cl-lrow"><label class="cl-lbl" for="cl-msg-in">Message</label><span class="cl-n cl-msg-n"></span>' +
            '<button type="button" class="cl-ib cl-clear" data-act="clear" aria-label="Clear the message" title="Clear">' + I.x + '</button></div>' +
          '<textarea id="cl-msg-in" class="cl-in" rows="2" placeholder="Type a message…" spellcheck="false" autocomplete="off"></textarea>' +
          '<div class="cl-try"><button type="button" class="cl-try-b" data-act="sample">Try “' + esc(SAMPLE) + '”</button></div>' +
        '</div>' +
        '<div class="cl-filter">' +
          '<label class="cl-search">' + I.search + '<input type="search" class="cl-q" placeholder="Find a cipher" aria-label="Find a cipher" autocomplete="off" spellcheck="false"></label>' +
          '<div class="cl-chips" role="tablist" aria-label="Categories"></div>' +
        '</div>' +
        '<div class="cl-list" tabindex="-1"></div>' +
      '</div>' +
      '<div class="cl-view cl-tr" data-v="tr"></div>';
    panel.addEventListener('click', onClick);
    panel.addEventListener('input', onInput);
    panel.addEventListener('keydown', onKey);
    document.addEventListener('keydown', onDocKey, true);
    $('.cl-in').value = S.msg;
    buildChips();
    buildList();
    setView(S.view, true);
    if (CL.__missing && CL.__missing.length) toast(plural(CL.__missing.length, 'cipher family') + ' didn’t load', 'error');
  }

  function setView(v, first) {
    S.view = v;
    panel.querySelectorAll('.cl-seg-b').forEach(function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panel.querySelectorAll('.cl-view').forEach(function (el) { el.hidden = el.getAttribute('data-v') !== v; });
    if (v === 'tr') buildTranslate();
    else { msgMeta(); invalidate(); if (!first) $('.cl-in').focus(); }
    if (first && v === 'all' && window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) $('.cl-in').focus();
    savePrefs();
  }

  // ------------------------------------------------------------------ list
  function counts() {
    var c = { all: 0, pinned: 0 };
    all().forEach(function (d) { c.all++; c[d.cat] = (c[d.cat] || 0) + 1; if (S.pins[d.id]) c.pinned++; });
    return c;
  }
  function buildChips() {
    var c = counts(), h = chip('all', 'All', c.all);
    if (c.pinned) h += chip('pinned', '★ Pinned', c.pinned);
    CL.CATS.forEach(function (cat) { if (c[cat.id]) h += chip(cat.id, cat.name, c[cat.id]); });
    $('.cl-chips').innerHTML = h;
    if (S.cat === 'pinned' && !c.pinned) S.cat = 'all';
    markChips();
  }
  function chip(id, label, n) {
    return '<button type="button" role="tab" class="cl-chip" data-cat="' + id + '">' + esc(label) + '<span class="cl-chip-n">' + n + '</span></button>';
  }
  function markChips() {
    panel.querySelectorAll('.cl-chip').forEach(function (b) {
      var on = b.getAttribute('data-cat') === S.cat;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function rowHTML(d) {
    var tone = CAT_TONE[d.cat] || 'neutral';
    return '<div class="cl-row" data-id="' + d.id + '">' +
      '<div class="cl-rh">' +
        '<button type="button" class="cl-name" data-act="open" title="Open ' + esc(d.name) + ' in Translate">' + esc(d.name) + '</button>' +
        '<span class="cl-tag t-' + tone + '">' + esc(catName(d.cat)) + '</span>' +
        (d.oneWay ? '<span class="cl-oneway" title="' + esc(d.oneWay) + '">one-way</span>' : '') +
        '<span class="cl-sp"></span>' +
        '<button type="button" class="cl-ib cl-pin' + (S.pins[d.id] ? ' on' : '') + '" data-act="pin" aria-pressed="' + (S.pins[d.id] ? 'true' : 'false') + '" aria-label="Pin ' + esc(d.name) + '" title="Pin to the top">' + I.star + '</button>' +
        '<button type="button" class="cl-ib" data-act="copy" aria-label="Copy ' + esc(d.name) + '" title="Copy">' + I.copy + '</button>' +
        '<button type="button" class="cl-ib" data-act="open" aria-label="Open ' + esc(d.name) + ' in Translate" title="Translate both ways">' + I.open + '</button>' +
      '</div>' +
      '<div class="cl-out" data-act="expand"></div>' +
    '</div>';
  }
  function matches(d, q) {
    if (!q) return true;
    var hay = (d.name + ' ' + (d.tags || '') + ' ' + d.blurb + ' ' + catName(d.cat) + ' ' + d.id).toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function buildList() {
    var list = $('.cl-list'), q = S.q.trim().toLowerCase(), h = '', shown = 0;
    var defs = all().filter(function (d) {
      if (!matches(d, q)) return false;
      if (S.cat === 'pinned') return !!S.pins[d.id];
      return S.cat === 'all' || d.cat === S.cat;
    });
    var groups = [];
    if (S.cat === 'all' && !q) {
      var pinned = defs.filter(function (d) { return S.pins[d.id]; });
      if (pinned.length) groups.push({ name: 'Pinned', defs: pinned });
      CL.CATS.forEach(function (c) {
        var ds = defs.filter(function (d) { return d.cat === c.id && !S.pins[d.id]; });
        if (ds.length) groups.push({ name: c.name, defs: ds });
      });
    } else groups.push({ name: '', defs: defs });
    groups.forEach(function (g) {
      if (g.name) h += '<div class="cl-gh"><span class="cl-lbl">' + esc(g.name) + '</span><span class="cl-gh-n">' + g.defs.length + '</span></div>';
      g.defs.forEach(function (d) { h += rowHTML(d); shown++; });
    });
    if (!shown) h = '<div class="cl-empty"><b>No ciphers match</b><span>' + (q ? 'Nothing matches “' + esc(S.q.trim()) + '”' + (S.cat !== 'all' ? ' in this category' : '') + '.' : 'Pin a cipher with ☆ to keep it here.') + '</span></div>';
    if (S.io) S.io.disconnect();
    list.classList.toggle('grouped', groups.length > 1 || S.cat !== 'all' && S.cat !== 'pinned');
    list.innerHTML = h;
    list.scrollTop = 0;
    S.rows = {}; S.visible = {}; S.queue = [];
    S.io = new IntersectionObserver(onSeen, { root: list, rootMargin: '400px 0px' });
    list.querySelectorAll('.cl-row').forEach(function (row) {
      var id = row.getAttribute('data-id');
      S.rows[id] = { el: row, out: row.querySelector('.cl-out'), gen: -1, def: CL.get(id) };
      S.io.observe(row);
    });
  }
  function onSeen(entries) {
    entries.forEach(function (e) {
      var id = e.target.getAttribute('data-id');
      if (e.isIntersecting) { S.visible[id] = true; enqueue(id); }
      else delete S.visible[id];
    });
    pump();
  }
  function enqueue(id) {
    var r = S.rows[id];
    if (r && r.gen !== S.gen && S.queue.indexOf(id) < 0) S.queue.push(id);
  }
  function invalidate() {
    S.gen++;
    S.res = {};
    S.queue = [];
    // visible rows in screen order first
    Object.keys(S.rows).forEach(function (id) { if (S.visible[id]) S.queue.push(id); });
    pump();
  }
  function pump() {
    if (!S.raf) S.raf = requestAnimationFrame(work);
  }
  function work() {
    S.raf = 0;
    if (!panel || S.view !== 'all') return;
    var t0 = performance.now(), deferred = [];
    while (S.queue.length && performance.now() - t0 < FRAME_BUDGET) {
      var id = S.queue.shift(), row = S.rows[id];
      if (!row || row.gen === S.gen || !S.visible[id]) continue;
      // slow ciphers wait until typing pauses
      if (S.slow[id] && performance.now() - S.lastInput < 350) { deferred.push(id); continue; }
      renderRow(row);
    }
    if (deferred.length) {
      S.queue = S.queue.concat(deferred);
      clearTimeout(S.slowT);
      S.slowT = setTimeout(pump, 380);
    }
    if (S.queue.length && !deferred.length) pump();
    measureFades();
  }
  // Drawn rows clip at two lines; fade the edge only when there is more to see.
  // All reads happen after the frame's writes, so this costs one layout.
  function measureFades() {
    var l = S.fade;
    if (!l || !l.length) return;
    S.fade = [];
    l.forEach(function (el) { if (el.isConnected) el.classList.toggle('more', el.scrollHeight > el.clientHeight + 1); });
  }
  function listInput(def) {
    var s = S.msg.length > MAX_LIST_IN ? S.msg.slice(0, MAX_LIST_IN) : S.msg;
    if (def.maxIn && s.length > def.maxIn) s = s.slice(0, def.maxIn);
    return s;
  }
  function renderRow(row) {
    var def = row.def, gen = S.gen;
    row.gen = gen;
    if (!S.msg) { row.el.classList.add('idle'); row.out.innerHTML = '<span class="cl-blurb">' + esc(def.blurb) + '</span>'; return; }
    row.el.classList.remove('idle');
    var input = listInput(def), t0 = performance.now();
    var r = run(def, 'encode', input);
    if (r && typeof r.then === 'function') {
      row.out.innerHTML = '<span class="cl-wait">…</span>';
      r.then(function (res) { if (gen !== S.gen || !panel) return; S.res[def.id] = res; paint(row, res, input); measureFades(); });
      return;
    }
    if (performance.now() - t0 > 40) S.slow[def.id] = true;
    S.res[def.id] = r;
    paint(row, r, input);
  }
  function paint(row, r, input) {
    var def = row.def, h = '', note = '';
    if (input.length < S.msg.length) note = '<span class="cl-note">First ' + nfmt(input.length) + ' characters</span>';
    if (r.err) h = '<span class="cl-err">Can’t encode this text</span>';
    else if (r.kind === 'text') {
      if (r.val === '') h = '<span class="cl-dash">–</span><span class="cl-note">Nothing this cipher can write</span>';
      else if (isInvisible(r.val)) h = '<span class="cl-invis">' + nfmt(chars(r.val)) + ' invisible characters</span><span class="cl-note">Copy to use them</span>';
      else {
        var s = r.val.length > MAX_LIST_OUT ? r.val.slice(0, MAX_LIST_OUT) : r.val;
        h = '<div class="cl-txt' + (def.mono ? ' mono' : '') + (def.pre ? ' pre' : '') + '">' + esc(s) + (s.length < r.val.length ? '<span class="cl-more">… +' + nfmt(r.val.length - s.length) + '</span>' : '') + '</div>';
      }
    } else if (r.kind === 'glyphs') {
      var set = CL.glyphs(def.glyphs);
      h = set ? '<div class="cl-gl' + (set.join ? ' join' : '') + '">' + tokensHTML(set, r.val.tokens, MAX_LIST_TOKENS) + '</div>' : '<span class="cl-err">Glyphs missing</span>';
    } else if (r.kind === 'picture') {
      h = pictureHTML(r.val);
    }
    row.out.innerHTML = h + note;
    row.el.classList.toggle('x', !!S.expanded[def.id]);
    if (r.kind === 'glyphs' && row.out.firstChild) (S.fade || (S.fade = [])).push(row.out.firstChild);
  }

  function msgMeta() {
    var n = chars(S.msg);
    $('.cl-msg-n').textContent = n ? nfmt(n) + ' character' + (n === 1 ? '' : 's') : '';
    $('.cl-clear').hidden = !n;
    $('.cl-try').hidden = !!n;
  }
  function setMsg(v) {
    S.msg = v;
    S.lastInput = performance.now();
    msgMeta();
    invalidate();
    savePrefs();
  }

  // ------------------------------------------------------------------ translate
  function trDef() { return CL.get(S.tid) || all()[0]; }
  function canDecode(d) { return !!d.decode; }
  function buildTranslate() {
    var d = trDef();
    if (!d) return;
    if (S.dir === 'dec' && !canDecode(d)) S.dir = 'enc';
    var tone = CAT_TONE[d.cat] || 'neutral', enc = S.dir === 'enc', glyph = !!d.glyphs, set = glyph ? CL.glyphs(d.glyphs) : null;
    var srcLabel = enc ? 'English' : d.name, dstLabel = enc ? d.name : 'English';
    var h =
      '<div class="cl-trbar">' +
        '<button type="button" class="cl-pick" data-act="pick" aria-haspopup="listbox" aria-expanded="false">' +
          '<span class="cl-pick-k cl-lbl">Cipher</span><span class="cl-pick-v">' + esc(d.name) + '</span>' + I.down + '</button>' +
        '<span class="cl-tag t-' + tone + '">' + esc(catName(d.cat)) + '</span>' +
        '<span class="cl-sp"></span>' +
        '<button type="button" class="cl-ib" data-act="prev" aria-label="Previous cipher" title="Previous cipher">' + I.prev + '</button>' +
        '<button type="button" class="cl-ib" data-act="next" aria-label="Next cipher" title="Next cipher">' + I.next + '</button>' +
      '</div>' +
      (enc && d.options ? optsHTML(d) : '') +
      '<div class="cl-panes">' +
        '<section class="cl-pane cl-src">' +
          '<div class="cl-lrow"><span class="cl-lbl">' + esc(srcLabel) + '</span><span class="cl-n cl-src-n"></span></div>' +
          (enc || !glyph
            ? '<textarea class="cl-in cl-src-in" spellcheck="false" autocomplete="off" aria-label="' + esc(srcLabel) + '" placeholder="' + (enc ? 'Type a message…' : 'Paste ' + esc(d.name) + ' here…') + '"></textarea>'
            : '<div class="cl-src-gl cl-gl big" tabindex="0" aria-label="' + esc(d.name) + ' input; use the keyboard below"></div>') +
        '</section>' +
        '<button type="button" class="cl-swap" data-act="swap" aria-label="Swap: ' + (enc ? 'decode ' + esc(d.name) + ' to English' : 'encode English to ' + esc(d.name)) + '" title="' + (canDecode(d) ? 'Swap direction' : esc(d.oneWay || 'One-way')) + '"' + (canDecode(d) ? '' : ' disabled') + '>' + I.swap + '</button>' +
        '<section class="cl-pane cl-dst">' +
          '<div class="cl-lrow"><span class="cl-lbl">' + esc(dstLabel) + '</span><span class="cl-n cl-dst-n"></span><span class="cl-sp"></span>' +
            '<button type="button" class="cl-ib" data-act="save" aria-label="Save as an image" title="Save as an image" hidden>' + I.img + '</button>' +
            '<button type="button" class="cl-ib" data-act="trcopy" aria-label="Copy" title="Copy">' + I.copy + '</button></div>' +
          '<div class="cl-dst-out" aria-live="polite"></div>' +
        '</section>' +
      '</div>' +
      (!enc && glyph && set ? kbdHTML(set) : '') +
      '<div class="cl-about">' +
        '<p class="cl-about-b">' + esc(d.blurb) + '</p>' +
        (d.how ? '<p class="cl-about-h">' + esc(d.how) + '</p>' : '') +
        notesHTML(d) +
      '</div>' +
      '<div class="cl-pop" hidden></div>';
    var tr = $('.cl-tr');
    tr.innerHTML = h;
    var ta = $('.cl-src-in');
    if (ta) ta.value = enc ? S.msg : S.ctext;
    if (!enc && glyph) paintSrcGlyphs();
    runTranslate();
    savePrefs();
  }
  // A cipher's settings: a row of suggested values plus a field for your own.
  function optsHTML(d) {
    var cur = CL.opts(d, S.opts[d.id]);
    return '<div class="cl-opts">' + d.options.map(function (o) {
      var v = cur[o.id], own = o.choices.indexOf(v) < 0;
      return '<div class="cl-orow" role="group" aria-label="' + esc(o.label) + '">' +
        '<span class="cl-lbl">' + esc(o.label) + '</span>' +
        '<div class="cl-ochips">' + o.choices.map(function (c) {
          return '<button type="button" class="cl-oc' + (c === v ? ' on' : '') + '" data-act="opt" data-o="' + esc(o.id) + '" data-v="' + esc(c) + '" aria-pressed="' + (c === v) + '" title="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' +
        '<input type="text" class="cl-oin' + (own ? ' on' : '') + '" data-o="' + esc(o.id) + '" value="' + (own ? esc(v) : '') + '" placeholder="Your own" aria-label="Your own ' + esc(o.label.toLowerCase()) + '" maxlength="' + ((o.max || 16) * 2) + '" spellcheck="false" autocomplete="off">' +
      '</div>';
    }).join('') + '</div>';
  }
  // Store one option (blank: back to the default), then redo the result.
  function setOpt(oid, v) {
    var d = trDef();
    if (!d || !d.options) return;
    var o = S.opts[d.id] || (S.opts[d.id] = {});
    if (v && v.trim()) o[oid] = v; else delete o[oid];
    var cur = CL.opts(d, o)[oid];
    panel.querySelectorAll('.cl-oc[data-o="' + oid + '"]').forEach(function (b) {
      var on = b.getAttribute('data-v') === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var inp = panel.querySelector('.cl-oin[data-o="' + oid + '"]');
    if (inp) inp.classList.toggle('on', !!(v && v.trim()) && !panel.querySelector('.cl-oc.on[data-o="' + oid + '"]'));
    S.res = {};
    runTranslate();
    savePrefs();
  }
  function notesHTML(d) {
    var n = [];
    if (d.oneWay) n.push(['One-way', d.oneWay]);
    if (d.lossy) n.push(['Loses', d.lossy]);
    if (d.fuzzy) n.push(['Decoding guesses', d.fuzzy]);
    if (!n.length) return '';
    return '<dl class="cl-notes">' + n.map(function (x) { return '<div><dt class="cl-lbl">' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function kbdHTML(set) {
    var h = '<div class="cl-kbd" role="group" aria-label="' + esc(set.name) + ' keyboard">';
    set.keys.forEach(function (k, i) {
      h += '<button type="button" class="cl-key" data-act="key" data-k="' + i + '" title="' + esc(set.label(k)) + '">' + glyphHTML(set, k, 'cl-g') + '<span class="cl-key-l">' + esc(set.label(k)) + '</span></button>';
    });
    h += '<button type="button" class="cl-key wide" data-act="kspace">Space</button>' +
      '<button type="button" class="cl-key wide" data-act="kback" aria-label="Delete the last glyph">' + I.back + '</button>' +
      '<button type="button" class="cl-key wide" data-act="kclear">Clear</button></div>';
    return h;
  }
  function paintSrcGlyphs() {
    var d = trDef(), set = CL.glyphs(d.glyphs), el = $('.cl-src-gl');
    if (!el || !set) return;
    el.innerHTML = S.ctoks.length ? tokensHTML(set, S.ctoks) : '<span class="cl-ph">Tap the glyphs below to write ' + esc(d.name) + '</span>';
  }
  function runTranslate() {
    var d = trDef(), enc = S.dir === 'enc', gen = ++S.trGen;
    var input = enc ? S.msg : d.glyphs ? S.ctoks.slice() : S.ctext;
    var srcN = $('.cl-src-n');
    if (srcN) srcN.textContent = enc ? (S.msg ? nfmt(chars(S.msg)) + ' chars' : '') : d.glyphs ? (S.ctoks.length ? plural(S.ctoks.filter(function (t) { return t !== ' ' && t !== '\n'; }).length, 'glyph') : '') : (S.ctext ? nfmt(chars(S.ctext)) + ' chars' : '');
    var out = $('.cl-dst-out');
    if (!out) return;
    var empty = enc ? !S.msg : d.glyphs ? !S.ctoks.length : !S.ctext;
    if (empty) { out.innerHTML = '<span class="cl-ph">' + (enc ? 'The ' + esc(d.name) + ' version appears here' : 'The English appears here') + '</span>'; S.trRes = null; $('.cl-dst-n').textContent = ''; return; }
    if (enc && d.maxIn && input.length > d.maxIn) input = input.slice(0, d.maxIn);
    var r = run(d, enc ? 'encode' : 'decode', input);
    function show(res) {
      if (gen !== S.trGen || !panel) return;
      S.trRes = res;
      var h = '', n = '';
      if (res.err) h = '<span class="cl-err">' + (enc ? 'Can’t encode this text' : 'Can’t read this as ' + esc(d.name)) + '</span>';
      else if (res.kind === 'text') {
        if (res.val === '') h = '<span class="cl-dash">–</span>';
        else if (isInvisible(res.val)) h = '<span class="cl-invis">' + nfmt(chars(res.val)) + ' invisible characters</span><span class="cl-note">Use Copy to take them with you</span>';
        else h = '<div class="cl-txt big' + (enc && d.mono ? ' mono' : '') + (enc && d.pre ? ' pre' : '') + '">' + esc(res.val) + '</div>';
        n = res.val ? nfmt(chars(res.val)) + ' chars' : '';
      } else if (res.kind === 'glyphs') {
        var set = CL.glyphs(d.glyphs);
        h = '<div class="cl-gl big' + (set.join ? ' join' : '') + '">' + tokensHTML(set, res.val.tokens) + '</div>';
        n = plural(res.val.tokens.filter(function (t) { return t !== ' ' && t !== '\n'; }).length, 'glyph');
      } else if (res.kind === 'picture') {
        h = pictureHTML(res.val, 'cl-pic big');
        // A long 1D barcode keeps about 2 screen pixels per bar so a scanner can read it.
        if (wideBars(res.val)) h = '<div class="cl-scan">' + h.replace('style="', 'style="min-width:' + Math.round(res.val.w * Math.max(1, 2 / (window.devicePixelRatio || 1))) + 'px;') + '</div>';
      }
      if (enc && d.maxIn && S.msg.length > d.maxIn) h += '<span class="cl-note">Only the first ' + nfmt(d.maxIn) + ' characters fit</span>';
      out.innerHTML = h;
      // Banner text and long barcodes need the full width: stack the panes.
      var panes = out.closest('.cl-panes');
      // Anything drawn (glyphs, barcodes, circles) can be saved as a picture.
      var sv = $('.cl-dst [data-act="save"]');
      if (sv) sv.hidden = !!res.err || (res.kind !== 'glyphs' && res.kind !== 'picture');
      if (panes) panes.classList.toggle('wide', !res.err && ((res.kind === 'text' && enc && !!d.pre) || (res.kind === 'picture' && wideBars(res.val))));
      $('.cl-dst-n').textContent = n;
    }
    if (r && typeof r.then === 'function') { out.innerHTML = '<span class="cl-wait">…</span>'; r.then(show); }
    else show(r);
  }
  function swap() {
    var d = trDef();
    if (!canDecode(d)) return;
    var res = S.trRes;
    if (S.dir === 'enc') {
      S.dir = 'dec';
      if (res && !res.err) {
        if (res.kind === 'glyphs') S.ctoks = res.val.tokens.slice();
        else if (res.kind === 'text') S.ctext = res.val;
      }
    } else {
      S.dir = 'enc';
      if (res && !res.err && res.kind === 'text') { S.msg = res.val; $('.cl-in').value = S.msg; S.gen++; }
    }
    buildTranslate();
    var ta = $('.cl-src-in'); if (ta) ta.focus(); else { var g = $('.cl-src-gl'); if (g) g.focus(); }
  }
  function pickCipher(id, keepDir) {
    if (!CL.get(id)) return;
    S.tid = id;
    if (!keepDir) S.dir = 'enc';
    S.ctoks = []; S.ctext = '';
    closePop();
    buildTranslate();
  }
  function step(delta) {
    var ids = all().map(function (d) { return d.id; }), i = ids.indexOf(S.tid);
    var nid = ids[(i + delta + ids.length) % ids.length];
    var keep = S.dir === 'dec' && canDecode(CL.get(nid)) && !CL.get(nid).glyphs === !trDef().glyphs;
    S.tid = nid;
    if (!keep) S.dir = 'enc';
    if (S.dir === 'dec' && trDef().glyphs) S.ctoks = [];
    buildTranslate();
  }

  // cipher picker popover
  function openPop() {
    var pop = $('.cl-pop'), btn = $('.cl-pick');
    if (!pop) return;
    if (!pop.hidden) { closePop(); return; }
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    pop.innerHTML = '<label class="cl-search">' + I.search + '<input type="search" class="cl-pop-q" placeholder="Find a cipher" aria-label="Find a cipher" autocomplete="off" spellcheck="false"></label>' +
      '<div class="cl-pop-list" role="listbox" aria-label="Ciphers"></div>';
    fillPop('');
    var q = $('.cl-pop-q');
    q.focus();
  }
  function fillPop(q) {
    q = q.trim().toLowerCase();
    var h = '', items = [];
    CL.CATS.forEach(function (c) {
      var ds = all().filter(function (d) { return d.cat === c.id && matches(d, q); });
      if (!ds.length) return;
      h += '<div class="cl-pop-gh cl-lbl">' + esc(c.name) + '</div>';
      ds.forEach(function (d) {
        items.push(d.id);
        h += '<button type="button" role="option" class="cl-opt' + (d.id === S.tid ? ' cur' : '') + '" data-act="choose" data-id="' + d.id + '">' +
          '<span class="cl-opt-n">' + esc(d.name) + '</span>' + (d.oneWay ? '<span class="cl-oneway">one-way</span>' : '') + '</button>';
      });
    });
    var list = $('.cl-pop-list');
    list.innerHTML = h || '<div class="cl-empty sm"><span>No ciphers match</span></div>';
    S.popItems = items;
    S.pickIdx = Math.max(0, items.indexOf(S.tid));
    if (q) S.pickIdx = 0;
    markPop(true);
  }
  function markPop(scroll) {
    var opts = panel.querySelectorAll('.cl-opt');
    opts.forEach(function (o, i) { o.classList.toggle('act', i === S.pickIdx); o.setAttribute('aria-selected', i === S.pickIdx ? 'true' : 'false'); });
    if (scroll && opts[S.pickIdx]) opts[S.pickIdx].scrollIntoView({ block: 'nearest' });
  }
  function closePop() {
    var pop = panel && $('.cl-pop');
    if (pop && !pop.hidden) { pop.hidden = true; pop.innerHTML = ''; var b = $('.cl-pick'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } }
  }

  // ------------------------------------------------------------------ events
  function onClick(e) {
    var t = e.target.closest('[data-act],[data-view],[data-cat]');
    if (!t || !panel.contains(t)) {
      if (!e.target.closest('.cl-pop')) closePop();
      return;
    }
    if (t.hasAttribute('data-view')) { setView(t.getAttribute('data-view')); return; }
    if (t.classList.contains('cl-chip')) { S.cat = t.getAttribute('data-cat'); markChips(); buildList(); invalidate(); savePrefs(); return; }
    var act = t.getAttribute('data-act'), row = t.closest('.cl-row'), id = row && row.getAttribute('data-id');
    if (act !== 'pick' && act !== 'choose' && !t.closest('.cl-pop')) closePop();
    switch (act) {
      case 'clear': $('.cl-in').value = ''; setMsg(''); $('.cl-in').focus(); break;
      case 'sample': $('.cl-in').value = SAMPLE; setMsg(SAMPLE); break;
      case 'pin':
        S.pins[id] = !S.pins[id];
        if (!S.pins[id]) delete S.pins[id];
        t.classList.toggle('on', !!S.pins[id]);
        t.setAttribute('aria-pressed', S.pins[id] ? 'true' : 'false');
        buildChips();
        if (S.cat === 'all' && !S.q.trim() || S.cat === 'pinned') { var st = $('.cl-list').scrollTop; buildList(); $('.cl-list').scrollTop = st; invalidate(); }
        savePrefs();
        break;
      case 'copy': {
        var def = CL.get(id), r = S.res[id];
        if (!S.msg) { toast('Type a message first', 'info'); break; }
        if (!r) r = run(def, 'encode', listInput(def));
        if (r && typeof r.then === 'function') r.then(function (x) { copyResult(def, x); });
        else copyResult(def, r);
        break;
      }
      case 'open': S.tid = id; S.dir = 'enc'; S.ctoks = []; setView('tr'); break;
      case 'expand':
        if (window.getSelection && String(window.getSelection())) break;   // selecting text, not toggling
        S.expanded[id] = !S.expanded[id];
        row.classList.toggle('x', !!S.expanded[id]);
        break;
      case 'pick': openPop(); break;
      case 'choose': pickCipher(t.getAttribute('data-id')); break;
      case 'prev': step(-1); break;
      case 'next': step(1); break;
      case 'swap': swap(); break;
      case 'trcopy': {
        var d = trDef();
        if (S.trRes) copyResult(d, S.trRes);
        break;
      }
      case 'save': if (S.trRes) saveResult(trDef(), S.trRes); break;
      case 'opt': {
        var inp = panel.querySelector('.cl-oin[data-o="' + t.getAttribute('data-o') + '"]');
        if (inp) inp.value = '';
        setOpt(t.getAttribute('data-o'), t.getAttribute('data-v'));
        break;
      }
      case 'key': {
        var set = CL.glyphs(trDef().glyphs);
        S.ctoks.push(set.keys[+t.getAttribute('data-k')]);
        paintSrcGlyphs(); runTranslate();
        break;
      }
      case 'kspace': if (S.ctoks.length && S.ctoks[S.ctoks.length - 1] !== ' ') S.ctoks.push(' '); paintSrcGlyphs(); runTranslate(); break;
      case 'kback': S.ctoks.pop(); paintSrcGlyphs(); runTranslate(); break;
      case 'kclear': S.ctoks = []; paintSrcGlyphs(); runTranslate(); break;
    }
  }
  function onInput(e) {
    var t = e.target;
    if (t.classList.contains('cl-q')) { S.q = t.value; buildList(); invalidate(); return; }
    if (t.classList.contains('cl-pop-q')) { fillPop(t.value); return; }
    if (t.id === 'cl-msg-in') { setMsg(t.value); return; }
    if (t.classList.contains('cl-oin')) { setOpt(t.getAttribute('data-o'), t.value); return; }
    if (t.classList.contains('cl-src-in')) {
      if (S.dir === 'enc') { S.msg = t.value; S.gen++; $('.cl-in').value = S.msg; } else S.ctext = t.value;
      runTranslate();
      savePrefs();
    }
  }
  function onKey(e) {
    var t = e.target;
    if (t.classList && t.classList.contains('cl-pop-q')) {
      var n = (S.popItems || []).length;
      if (e.key === 'ArrowDown') { e.preventDefault(); S.pickIdx = Math.min(n - 1, S.pickIdx + 1); markPop(true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); S.pickIdx = Math.max(0, S.pickIdx - 1); markPop(true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (n) pickCipher(S.popItems[S.pickIdx]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); }
      return;
    }
    if (t.classList && t.classList.contains('cl-src-gl')) {
      if (e.key === 'Backspace') { e.preventDefault(); S.ctoks.pop(); paintSrcGlyphs(); runTranslate(); }
      else if (e.key === ' ') { e.preventDefault(); if (S.ctoks.length && S.ctoks[S.ctoks.length - 1] !== ' ') S.ctoks.push(' '); paintSrcGlyphs(); runTranslate(); }
    }
    if (e.key === 'Escape' && t.classList && t.classList.contains('cl-q') && t.value) { e.preventDefault(); e.stopPropagation(); t.value = ''; S.q = ''; buildList(); invalidate(); }
  }
  function onDocKey(e) {
    if (!panel || e.key !== 'Escape') return;
    var pop = panel.querySelector('.cl-pop');
    if (pop && !pop.hidden) { e.preventDefault(); e.stopPropagation(); closePop(); }
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Type a message and see it in 131 ciphers at once — classical, codes, pictorial (pigpen, semaphore, flags), scripts, encodings, hashes, barcodes — or translate both ways',
    icon: '🔏',
    tags: 'cipher,ciphers,encode,decode,encoder,decoder,code,secret message,cryptography,translate,translator,atbash,rot13,caesar,morse,nato,braille,pigpen,semaphore,dancing men,base64,hex,binary,hash,sha256,md5,qr,barcode,runes,hieroglyphs,aurebesh,klingon,tengwar,wingdings,zero width,steganography,puzzle',
    open: open
  });
})();
