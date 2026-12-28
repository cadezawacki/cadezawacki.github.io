/* Inbox — the links you saved, on screen over any room: search, add, sort into categories, move, delete.
 *
 * What it shows is the text of the inbox room (setting capture.inbox): "[ CATEGORY ]" headings over
 * "- [title](url) (date)" lines. The room itself shows the same list (INBOX LIST VIEW in txt.html).
 * What both share is window.__cadeInbox: reading the text, the rows, each edit as text in, text out,
 * and the links on their way in. This file adds a place for it beside another room: it reads and
 * writes the inbox through Cade.roomsApi and, while it is open, files links as they arrive (when it
 * is closed they wait until somebody opens the inbox).
 *
 * Also here:
 *  - ?widget=inbox&clip=<url>&title=…&text=… — the small window that the bookmark opens: the link is
 *    saved, a tap on a category puts it there, and the window closes by itself.
 *  - "Save from anywhere" (inbox-setup.js): the bookmark, the iPhone's share menu, an address.
 *
 * There is one view: it is built once and moves into each new panel. */
(function () {
  'use strict';
  if (typeof window.Cade === 'undefined' || !window.__cadeInbox || window.__cadeInboxWidget) return;
  const Cade = window.Cade, X = window.__cadeInbox, rooms = Cade.roomsApi, BASE = Cade.baseURL();
  Cade.loadCSS('inbox.css');

  const PANEL = 'inbox-panel';
  const SOLO = document.documentElement.classList.contains('cade-solo');
  const esc = (s) => Cade.escapeHtml(String(s == null ? '' : s));
  const toast = (m, kind, ms) => Cade.showToast(m, kind || 'info', ms || 2200);
  const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const I = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>'),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    share: svg('<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4M12 2v13"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
    del: svg('<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
    phone: svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'),
    mark: svg('<path d="M18 21l-6-4-6 4V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2Z"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
  };

  // ---------------------------------------------------------------- state
  const V = {
    panel: null, room: '', text: null, why: '',            // no text: 'load', 'locked' or 'away'
    query: '', filter: '', searchFolds: new Set(), seen: null, items: [], names: [],
    tray: null,          // the row whose actions are open: { raw, sec }
    writes: 0,           // edits on their way into the room
    undo: null, off: [], timer: 0,
  };
  let root = null, el = {}, drag = null, trayCats = null, addCats = null;

  // ---------------------------------------------------------------- the view
  const HTML =
    '<div class="ibx-top">' +
      '<div class="ibx-searchrow">' +
        '<label class="ibx-search">' + I.search +
          '<input class="ibx-q" type="search" placeholder="Search or paste a link" aria-label="Search links, or paste one to add it" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
          '<button class="ibx-clear" type="button" aria-label="Clear search" hidden>' + I.x + '</button></label>' +
        '<button class="ibx-add-btn" type="button" aria-label="Add a link" title="Add a link" aria-expanded="false">' + I.plus + '</button>' +
      '</div>' +
      '<form class="ibxw-add" novalidate autocomplete="off" aria-label="Add a link" hidden>' +
        '<div class="ibxw-f"><input class="ibxw-url" type="url" inputmode="url" placeholder="Link" aria-label="Link" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">' +
          '<button class="ibxw-paste" type="button">Paste</button></div>' +
        '<div class="ibxw-f"><input class="ibxw-name" type="text" placeholder="Title (optional)" aria-label="Title (optional)" autocomplete="off" enterkeyhint="done"></div>' +
        '<div class="ibxw-err" role="alert" hidden></div>' +
        '<div class="ibxw-from"><span class="ibxw-l">Save from</span>' +
          '<button type="button" data-setup="phone" title="The share menu of an iPhone or iPad">' + I.phone + 'iPhone</button>' +
          '<button type="button" data-setup="mark" title="A bookmark on your computer">' + I.mark + 'Browser</button></div>' +
      '</form>' +
      '<div class="ibx-chips" role="toolbar" aria-label="Categories"></div>' +
      '<div class="ibxw-note" role="status" hidden><span></span><button type="button">Open the inbox</button></div>' +
    '</div>' +
    '<div class="ibx-list"></div>' +
    '<div class="ibx-undo" role="status" hidden><span></span><button type="button">Undo</button></div>' +
    '<div class="ibxw-page" hidden><div class="ibxw-pagehead"><button class="ibxw-back" type="button" aria-label="Back to the links" title="Back">' + I.back + '</button><h2>Save from anywhere</h2></div><div class="ibxw-pagebody"></div></div>' +
    '<div class="ibxw-saved" hidden></div>';

  function build() {
    root = document.createElement('div');
    root.className = 'ibx ibxw';
    root.innerHTML = HTML;
    const $ = (s) => root.querySelector(s);
    el = {
      q: $('.ibx-q'), clear: $('.ibx-clear'), plus: $('.ibx-add-btn'), add: $('.ibxw-add'), url: $('.ibxw-url'), name: $('.ibxw-name'),
      paste: $('.ibxw-paste'), err: $('.ibxw-err'), chips: $('.ibx-chips'), list: $('.ibx-list'), undo: $('.ibx-undo'), note: $('.ibxw-note'),
      page: $('.ibxw-page'), pageBody: $('.ibxw-pagebody'), saved: $('.ibxw-saved'), tray: document.createElement('div'),
    };
    el.tray.className = 'ibxw-tray';
    trayCats = picker('Move to');
    addCats = picker('Save to');
    el.err.after(addCats.el);
    wire();
  }

  // A row of categories; a tap on one is the answer, "+ new" asks for a name.
  function picker(label) {
    const box = document.createElement('div');
    box.className = 'ibxw-cats';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', label);
    let html = '';
    const P = {
      el: box, pick: null,
      set(names, current, key) {                             // current: marked; key: Enter picks it
        const next = '<span class="ibxw-l">' + label + '</span>'
          + names.map(n => '<button class="ibx-chip" type="button" data-cat="' + esc(n) + '"' + (n === current ? (key ? ' data-enter' : ' aria-pressed="true"') : '') + '>' + esc(n) + '</button>').join('')
          + '<button class="ibx-chip ibxw-plus" type="button" data-new>+ new</button>'
          + '<span class="ibxw-new" hidden><input type="text" placeholder="New category" aria-label="New category" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done">'
          + '<button class="ibx-chip" type="button" data-new-ok aria-label="Use the new category">' + I.check + '</button></span>';
        if (next !== html) box.innerHTML = html = next;
      },
      reset() { html = ''; },
    };
    const asking = (on) => {
      box.querySelector('.ibxw-plus').hidden = on;
      box.querySelector('.ibxw-new').hidden = !on;
      if (on) box.querySelector('.ibxw-new input').focus();
    };
    const named = () => {
      const i = box.querySelector('.ibxw-new input'), v = i.value.replace(/[\[\]]/g, ' ').trim();
      if (!v) { i.focus(); return; }
      i.value = '';
      asking(false);
      P.pick(X.cat(v));
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-cat')) P.pick(b.getAttribute('data-cat'));
      else if (b.hasAttribute('data-new')) asking(true);
      else named();
    });
    box.addEventListener('keydown', (e) => {
      if (e.target.tagName !== 'INPUT' || e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); named(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.target.value = ''; asking(false); box.querySelector('.ibxw-plus').focus(); }
    });
    return P;
  }
  // Every category there is, and the one for everything else.
  function cats() { return V.names.includes(X.UNSORTED) ? V.names : V.names.concat(X.UNSORTED); }

  // ---------------------------------------------------------------- drawing
  const folded = (name) => (V.query ? V.searchFolds.has(name) : X.folded(name));
  function soon() { clearTimeout(V.timer); V.timer = setTimeout(render, 80); }
  function render() {
    clearTimeout(V.timer);
    V.timer = 0;
    if (!V.panel) return;
    if (drag && drag.active()) { soon(); return; }         // mid-drag the rows stay put
    if (X.locked()) { V.text = null; V.why = 'locked'; }
    root.classList.toggle('shut', V.text == null);
    if (V.text == null) {
      V.items = []; V.names = [];
      el.chips.innerHTML = '';
      el.list.innerHTML = '<div class="ibx-empty">' + (V.why === 'locked' ? 'The inbox is locked.<br><button class="btn" type="button" data-room>Open it</button>'
        : V.why === 'away' ? 'The inbox isn’t on this device, and the server can’t be reached.<br><button class="btn" type="button" data-again>Try again</button>'
        : '<span class="ibxw-wait">Loading…</span>') + '</div>';
      return;
    }
    const r = X.build(X.parse(V.text), { query: V.query, filter: V.filter, folded, seen: V.seen });
    V.filter = r.filter; V.items = r.items; V.names = r.names; V.seen = r.seen;
    if (el.chips.innerHTML !== r.chips) el.chips.innerHTML = r.chips;
    el.q.placeholder = r.links ? 'Search or paste a link' : 'Paste a link';
    keepFocus(() => {
      el.list.innerHTML = r.html;
      if (!r.matched && X.link(V.query)) el.list.firstChild.insertAdjacentHTML('beforeend', ' <button class="btn btn-primary" type="button" data-addit>Add this link</button>');
      placeTray();
    });
    if (!el.add.hidden) addCats.set(cats(), addTo(), true);
  }
  // The rows are written anew: whoever is on one, or types in the tray, stays there.
  function keepFocus(draw) {
    const a = root.ownerDocument.activeElement, inList = a && el.list.contains(a);
    const row = inList && a.closest('.ibx-item'), it = row && V.focusAt && V.focusAt[+row.dataset.i];
    const cls = row && (a.classList.contains('ibx-more') ? '.ibx-more' : '.ibx-row');
    const sel = inList && a.tagName === 'INPUT' ? [a.selectionStart, a.selectionEnd] : null;
    draw();
    V.focusAt = V.items;
    if (!inList) return;
    if (el.tray.contains(a)) { if (a.isConnected) { a.focus({ preventScroll: true }); if (sel) a.setSelectionRange(sel[0], sel[1]); } return; }
    const i = it ? V.items.findIndex(x => x.raw === it.raw && x.sec === it.sec) : -1;
    const to = i >= 0 && el.list.querySelector('.ibx-item[data-i="' + i + '"] ' + cls);
    if (to) to.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- what a row can do
  function placeTray() {
    const t = V.tray, i = t ? V.items.findIndex(x => x.raw === t.raw && x.sec === t.sec) : -1;
    const row = i >= 0 && el.list.querySelector('.ibx-item[data-i="' + i + '"]');
    if (!row) { V.tray = null; el.tray.remove(); return; }
    row.classList.add('open');
    row.querySelector('.ibx-more').setAttribute('aria-expanded', 'true');
    trayCats.set(cats().filter(n => n !== t.sec));
    row.after(el.tray);
  }
  function openTray(i) {
    const it = V.items[i];
    if (!it || (V.tray && V.tray.raw === it.raw && V.tray.sec === it.sec)) { closeTray(true); return; }
    V.tray = it;
    trayCats.reset();
    const b = (act, icon, label, danger) => '<button class="ibxw-act' + (danger ? ' danger' : '') + '" type="button" data-act="' + act + '">' + icon + '<span>' + label + '</span></button>';
    el.tray.innerHTML = '<div class="ibxw-acts">'
      + (it.url ? b('copy', I.copy, 'Copy') : '')
      + (it.url && typeof navigator.share === 'function' ? b('share', I.share, 'Share') : '')
      + (SOLO ? '' : b('edit', I.edit, 'Edit'))
      + b('delete', I.del, 'Delete', true) + '</div>';
    el.tray.appendChild(trayCats.el);
    render();
    el.tray.scrollIntoView({ block: 'nearest' });
    const first = el.tray.querySelector('button');
    if (first && !coarse()) first.focus({ preventScroll: true });
  }
  function closeTray(back) {
    const t = V.tray;
    if (!t) return;
    V.tray = null;
    render();
    const i = back ? V.items.findIndex(x => x.raw === t.raw && x.sec === t.sec) : -1;
    const b = i >= 0 && el.list.querySelector('.ibx-more[data-more="' + i + '"]');
    if (b) b.focus({ preventScroll: true });
  }
  function act(what) {
    const it = V.tray;
    if (!it) return;
    if (what === 'copy') { copy(it.url); closeTray(true); }
    else if (what === 'share') { closeTray(); try { navigator.share({ url: it.url, title: it.title }).catch(() => {}); } catch {} }
    else if (what === 'edit') toRoom(it);
    else if (what === 'delete') { V.tray = null; edit(t => X.remove(t, it), 'Deleted ' + it.title); }
  }
  function move(it, cat) {
    if (!it || cat === it.sec) return;
    V.tray = null;
    if (X.folded(cat)) X.fold(cat, false);
    edit(t => X.move(t, it, cat), 'Moved to ' + cat.toLowerCase());
  }
  // Into the room itself, which a page with only this widget on it doesn't show.
  function toRoom(it) {
    if (SOLO) { window.open(location.origin + location.pathname + '?room=' + encodeURIComponent(X.room()), '_blank'); return; }
    close();
    if (it) X.showText(it); else X.open();
  }
  function copy(text, said) {
    const ok = () => toast(said || 'Copied', 'success', 1400);
    const doc = root.ownerDocument, nav = (doc.defaultView || window).navigator;
    const old = () => {
      const ta = doc.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:0;opacity:0';
      doc.body.appendChild(ta);
      ta.select();
      let done = false;
      try { done = doc.execCommand('copy'); } catch {}
      ta.remove();
      if (done) ok(); else toast('Couldn’t copy', 'error');
    };
    if (nav.clipboard && nav.clipboard.writeText) nav.clipboard.writeText(text).then(ok, old); else old();
  }

  // ---------------------------------------------------------------- the inbox's text
  const inRoom = () => rooms.activeRoom() === X.room();
  const known = (room) => rooms.activeRoom() === room || rooms.list().includes(room);
  let asks = 0, chain = Promise.resolve();
  function load() {
    if (V.room !== X.room()) follow();
    const ask = ++asks, room = V.room;
    if (X.locked()) { render(); return Promise.resolve(); }
    return (known(room) ? rooms.read(room).catch(() => null) : Promise.resolve('')).then(t => {
      if (ask !== asks || !V.panel || V.writes) return;
      V.why = t == null ? 'away' : '';
      V.text = t;
      render();
    });
  }
  // The room under it: heard when it changes, here or on another device.
  function follow() {
    V.off.forEach(f => { try { f(); } catch {} });
    V.room = X.room();
    V.off = [
      rooms.watch([V.room]),
      rooms.onChange((name, text, info) => {
        if (name !== V.room || V.writes) return;
        if ((info && info.kind !== 'text') || typeof text !== 'string') { load(); return; }
        if (text !== V.text) { V.text = text; render(); }
      }),
    ];
  }
  // An edit shows at once; it is written in its turn and merged with what came from elsewhere meanwhile.
  function edit(how, said) {
    const before = V.text || '', next = how(before);
    if (next == null) { toast('That link changed, try again'); load(); return false; }
    if (next === before) return false;
    put(next, before);
    if (said) showUndo(said, before, next);
    return true;
  }
  function put(next, before) {
    const room = V.room;
    V.text = next;
    V.writes++;
    render();
    chain = chain.then(() => rooms.write(room, next, { base: before, create: true, reason: 'inbox' })).then(r => {
      V.writes--;
      wrote(r);
    }, e => {
      V.writes--;
      hideUndo();
      toast('Couldn’t save it: ' + ((e && e.message) || 'try again'), 'error', 4000);
      load();
    });
  }
  function wrote(r) {
    if (!r) return;
    if (!V.writes && typeof r.text === 'string' && r.text !== V.text) { V.text = r.text; render(); }
    // Two devices changed the same lines: the inbox itself asks which to keep.
    el.note.hidden = r.pending !== 'conflict';
    if (!el.note.hidden) el.note.firstChild.textContent = 'Another device changed the same lines.';
    X.share(V.text || '').catch(() => {});                 // the share menu's categories
  }

  // ---------------------------------------------------------------- links on their way in
  let filing = null, more = false;
  function fileWaiting() {
    if (filing) { more = true; return filing; }
    return (filing = (async () => {
      await chain;
      const room = X.room();
      if (!X.waiting() || inRoom() || X.locked()) return;   // (in the room the core files them)
      const base = known(room) ? await rooms.read(room, { fresh: true }) : '';
      if (base == null) return;                             // out of reach: they wait
      const r = X.file(base);
      let out = null;
      if (r.n) out = await rooms.write(room, r.text, { base, create: true, reason: 'inbox' });
      X.settle(r.ids);
      if (!V.writes) { V.text = out && typeof out.text === 'string' ? out.text : r.text; render(); }
      wrote(out);
    })().catch(e => console.warn('Inbox: ' + ((e && e.message) || e))).then(() => {
      filing = null;
      if (more) { more = false; return fileWaiting(); }
    }));
  }

  // ---------------------------------------------------------------- undo
  function showUndo(said, before, after) {
    hideUndo();
    V.undo = { before, after, timer: setTimeout(hideUndo, 6000) };
    el.undo.firstChild.textContent = said;
    el.undo.hidden = false;
  }
  function hideUndo() {
    if (V.undo) clearTimeout(V.undo.timer);
    V.undo = null;
    el.undo.hidden = true;
  }
  function undoNow() {
    const u = V.undo;
    hideUndo();
    if (u) put(u.before, u.after);                         // what came in since then stays (see put)
  }

  // ---------------------------------------------------------------- adding
  const addTo = () => V.filter || X.UNSORTED;
  function openAdd(url, title) {
    if (V.text == null) return;
    el.url.value = url || '';
    el.name.value = title || '';
    el.err.hidden = true;
    el.add.hidden = false;
    root.classList.add('adding');
    el.plus.setAttribute('aria-expanded', 'true');
    el.paste.hidden = !!url || !(navigator.clipboard && navigator.clipboard.readText);
    addCats.set(cats(), addTo(), true);
    (url ? el.name : el.url).focus({ preventScroll: true });
  }
  function closeAdd(back) {
    el.add.hidden = true;
    root.classList.remove('adding');
    el.plus.setAttribute('aria-expanded', 'false');
    if (back) el.plus.focus({ preventScroll: true });
  }
  function wrong(msg, at) { el.err.textContent = msg; el.err.hidden = false; at.focus(); }
  function addNow(cat) {
    const url = X.link(el.url.value);
    if (!url) { wrong(el.url.value.trim() ? 'That doesn’t look like a link' : 'Paste or type a link', el.url); return; }
    if (save({ url, title: el.name.value.trim(), cat })) { closeAdd(); if (V.query) search(''); }
    else wrong('That link is already here from today', el.url);
  }
  // Into the inbox by hand. False: it is there already.
  function save(o) {
    o.at = Date.now();
    if (X.add(V.text, o) == null) return false;
    const cat = X.cat(o.cat);
    if (X.folded(cat)) X.fold(cat, false);
    if (V.filter && V.filter !== cat) V.filter = '';
    edit(t => X.add(t, o), 'Added to ' + cat.toLowerCase());
    const row = el.list.querySelector('.ibx-item.fresh');
    if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return true;
  }
  function search(v) {
    if (el.q.value !== v) el.q.value = v;
    V.query = v;
    V.searchFolds = new Set();
    el.clear.hidden = !v;
    el.list.scrollTop = 0;
    render();
  }

  // ---------------------------------------------------------------- hands on
  function wire() {
    let typing = 0;
    el.q.addEventListener('input', () => { el.clear.hidden = !el.q.value; clearTimeout(typing); typing = setTimeout(() => search(el.q.value), 80); });
    el.q.addEventListener('paste', (e) => {
      const t = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim(), url = !el.q.value.trim() && /[:/]/.test(t) && X.link(t);
      if (url) { e.preventDefault(); openAdd(url); }
    });
    el.q.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') { const r = el.list.querySelector('.ibx-row'); if (r) { e.preventDefault(); toRow(r); } }
      else if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(typing);
        if (V.query !== el.q.value) search(el.q.value);
        const first = el.list.querySelector('a.ibx-row');
        if (!first && X.link(V.query)) openAdd(X.link(V.query));
        else if (first && V.query && !coarse()) first.click();
        else el.q.blur();
      }
    });
    el.clear.addEventListener('click', (e) => { e.preventDefault(); search(''); el.q.focus(); });
    el.plus.addEventListener('click', () => { if (el.add.hidden) openAdd(X.link(V.query)); else closeAdd(true); });
    el.chips.addEventListener('click', (e) => {
      const c = e.target.closest('[data-chip]');
      if (!c) return;
      const name = c.getAttribute('data-chip');
      V.filter = name && V.filter !== name ? name : '';
      el.list.scrollTop = 0;
      render();
    });

    addCats.pick = addNow;
    el.add.addEventListener('submit', (e) => { e.preventDefault(); addNow(addTo()); });
    el.add.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) { e.preventDefault(); addNow(addTo()); } });
    el.add.addEventListener('click', (e) => { const b = e.target.closest('[data-setup]'); if (b) openSetup(b.getAttribute('data-setup')); });
    el.url.addEventListener('input', () => { el.err.hidden = true; el.paste.hidden = !!el.url.value || !(navigator.clipboard && navigator.clipboard.readText); });
    el.paste.addEventListener('click', () => {
      navigator.clipboard.readText().then(t => {
        t = String(t || '').trim();
        el.url.value = (t.split(/\s+/).find(w => /^https?:/i.test(w)) || t).slice(0, 4000);
        el.paste.hidden = !!el.url.value;
        if (el.url.value && !X.link(el.url.value)) wrong('That doesn’t look like a link', el.url); else el.name.focus();
      }, () => el.url.focus());
    });

    el.list.addEventListener('click', (e) => {
      const t = e.target.closest('[data-fold], [data-more], [data-empty], [data-act], [data-room], [data-again], [data-addit]');
      if (!t || el.tray.contains(t) !== t.hasAttribute('data-act')) return;
      if (t.hasAttribute('data-act')) act(t.getAttribute('data-act'));
      else if (t.hasAttribute('data-more')) { e.preventDefault(); openTray(+t.getAttribute('data-more')); }
      else if (t.hasAttribute('data-fold')) {
        const n = t.getAttribute('data-fold');
        if (V.query) { if (!V.searchFolds.delete(n)) V.searchFolds.add(n); } else X.fold(n, !X.folded(n));
        render();
      }
      else if (t.hasAttribute('data-room')) toRoom();
      else if (t.hasAttribute('data-again')) { V.why = 'load'; render(); load(); }
      else if (t.hasAttribute('data-addit')) openAdd(X.link(V.query));
      else if (t.getAttribute('data-empty') === 'setup') openSetup();
      else { search(''); el.q.focus(); }
    });
    // Scrolling puts the keyboard away, the way native lists do.
    el.list.addEventListener('touchmove', () => { if (root.ownerDocument.activeElement === el.q) el.q.blur(); }, { passive: true });
    trayCats.pick = (cat) => move(V.tray, cat);
    el.undo.querySelector('button').addEventListener('click', undoNow);
    el.note.querySelector('button').addEventListener('click', () => toRoom());
    root.querySelector('.ibxw-back').addEventListener('click', closeSetup);

    root.addEventListener('keydown', (e) => {
      const field = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === 'Escape') {
        if (!el.page.hidden) closeSetup();
        else if (V.tray) closeTray(true);
        else if (!el.add.hidden) closeAdd(true);
        else if (el.q.value) search('');
        else return;
        e.preventDefault();
        e.stopPropagation();
      } else if (e.key === '/' && !field && !e.ctrlKey && !e.metaKey && !e.altKey && el.page.hidden) { e.preventDefault(); el.q.focus(); el.q.select(); }
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.classList.contains('ibx-row')) {
        const all = [...el.list.querySelectorAll('.ibx-row')].filter(r => r.offsetParent), i = all.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
        e.preventDefault();
        if (i < 0) el.q.focus(); else if (all[i]) toRow(all[i]);
      }
    });

    // A link onto another category, or onto its chip.
    drag = Cade.rowDrag({
      box: root, scroller: el.list,
      row: '.ibx-item', ignore: '.ibx-more',
      target: '.ibx-sec[data-sec], .ibx-chip[data-chip]',
      keyOf: (t) => t.getAttribute('data-sec') || t.getAttribute('data-chip') || '',
      from: (row) => { const it = V.items[+row.dataset.i]; return it ? it.sec || '' : null; },
      payload: (row) => V.items[+row.dataset.i],
      enabled: () => !!V.panel && !Cade.isPoppedOut(V.panel),
      onDrop: move,
    });
    dropIn();
  }
  function toRow(r) { if (!r.hasAttribute('href')) r.tabIndex = -1; r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); }

  // A link dragged in from a page, a tab or the address bar: onto a category, or anywhere to add it.
  function dropIn() {
    let over = null;
    const on = (t) => { if (over === t) return; if (over) over.classList.remove('row-drop-on', 'ibxw-drop'); over = t; if (t) t.classList.add(t === root ? 'ibxw-drop' : 'row-drop-on'); };
    const takes = (e) => V.text != null && el.page.hidden && el.saved.hidden && e.dataTransfer && [...e.dataTransfer.types].some(t => t === 'text/uri-list' || t === 'text/x-moz-url');
    const at = (e) => { const t = e.target.closest && e.target.closest('.ibx-sec[data-sec], .ibx-chip[data-chip]'); return t && (t.getAttribute('data-sec') || t.getAttribute('data-chip')) ? t : root; };
    root.addEventListener('dragover', (e) => { if (!takes(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; on(at(e)); });
    root.addEventListener('dragleave', (e) => { if (!root.contains(e.relatedTarget)) on(null); });
    root.addEventListener('drop', (e) => {
      if (!takes(e)) return;
      e.preventDefault();
      const t = at(e), moz = (e.dataTransfer.getData('text/x-moz-url') || '').split('\n');
      const url = X.link((e.dataTransfer.getData('text/uri-list') || '').split('\n').find(l => l && l[0] !== '#') || moz[0]);
      on(null);
      if (!/^https?:/i.test(url)) return;
      const a = new DOMParser().parseFromString(e.dataTransfer.getData('text/html') || '', 'text/html').querySelector('a');
      const title = ((moz[1] || (a && a.textContent) || '').replace(/\s+/g, ' ').trim()).slice(0, 200);
      if (t === root) openAdd(url, title);
      else if (!save({ url, title, cat: t.getAttribute('data-sec') || t.getAttribute('data-chip') })) toast('That link is already here from today');
    });
  }

  // ---------------------------------------------------------------- save from anywhere
  const parts = {};
  function part(file, global) {
    if (window[global]) return Promise.resolve(window[global]);
    return parts[file] || (parts[file] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = BASE + file;
      s.onload = () => (window[global] ? res(window[global]) : rej(new Error(file)));
      s.onerror = () => { delete parts[file]; s.remove(); rej(new Error(file)); };
      document.head.appendChild(s);
    }));
  }
  function openSetup(which) {
    part('inbox-setup.js', '__cadeInboxSetup').then(S => {
      closeAdd();
      el.page.hidden = false;
      S.show(el.pageBody, { X, Cade, BASE, SOLO, I, part, copy, esc, which, text: () => V.text || '' });
      root.querySelector('.ibxw-back').focus({ preventScroll: true });
    }, () => toast('Couldn’t load it (offline?)', 'error', 3000));
  }
  function closeSetup() {
    if (el.page.hidden) return;
    el.page.hidden = true;
    el.pageBody.innerHTML = '';
    render();
    el.q.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- the bookmark's small window
  function showSaved(rec) {
    const STAY = 5000, url = String(rec.u || ''), said = (m, ok) => { const s = el.saved.querySelector('.ibxw-ok'); s.classList.toggle('done', !!ok); s.lastChild.textContent = m; };
    const it = X.parse(X.file('').text)[0], first = it && it.items.length ? it.items[it.items.length - 1] : null;
    const pick = picker('Put it in');
    let timer = 0, closing = false, at = first ? first.sec : X.cat(rec.c);
    V.panel.classList.add('ibxw-mini');
    root.classList.add('ibxw-small');
    el.saved.hidden = false;
    el.saved.innerHTML = '<div class="ibxw-ok" role="status">' + I.check + '<span>Saving…</span></div>'
      + '<div class="ibxw-what"><b>' + esc((first && first.title) || rec.t || url) + '</b><span>' + esc((first && first.host) || '') + '</span></div>'
      + '<div class="ibxw-foot"><button type="button" data-all>Show the inbox</button><div class="ibxw-time"><i></i></div></div>';
    el.saved.querySelector('.ibxw-what').after(pick.el);
    const find = () => { const all = X.parse(V.text || '').flatMap(s => s.items).filter(i => (url ? i.url === url : first && i.title === first.title)); return all[all.length - 1]; };
    const paint = () => pick.set(cats(), at);
    const stay = () => { clearTimeout(timer); el.saved.classList.remove('counting'); };
    const go = async () => {
      stay();
      const t = Date.now();
      while ((V.writes || filing) && Date.now() - t < 4000) await new Promise(r => setTimeout(r, 60));
      window.close();
      setTimeout(() => { if (!window.closed) el.saved.classList.add('stays'); }, 300);
    };
    render();
    paint();
    // Filed already? Either by us (another room is open underneath) or by the core.
    const ready = (async () => {
      const t = Date.now();
      if (X.locked()) return;
      while (X.holds(rec.id) && Date.now() - t < 25000) { if (filing) await filing; await new Promise(r => setTimeout(r, 80)); }
      if (V.text == null || inRoom()) await load();
      const now = find();
      if (now && !closing) at = now.sec || at;
    })();
    ready.then(() => {
      if (closing || el.saved.hidden) return;
      said(X.locked() ? 'Saved until the inbox is unlocked' : 'Saved to ' + at.toLowerCase(), true);
      paint();
      el.saved.classList.add('counting');
      timer = setTimeout(go, STAY);
    });
    pick.pick = async (cat) => {
      stay();
      closing = true;
      at = cat;
      paint();
      said('Saved to ' + cat.toLowerCase(), true);
      if (!X.recat(rec.id, cat) || filing) {
        await ready;
        const now = find();
        if (now && now.sec !== cat) edit(t => X.move(t, now, cat));
      }
      setTimeout(go, 650);
    };
    // Whoever does something here gets the time they need.
    let from = null;
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => el.saved.addEventListener(t, stay, { passive: true }));
    el.saved.addEventListener('pointermove', (e) => { from = from || [e.clientX, e.clientY]; if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) stay(); });
    el.saved.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); go(); } });
    el.saved.querySelector('[data-all]').addEventListener('click', () => {
      stay();
      el.saved.hidden = true;
      root.classList.remove('ibxw-small');
      V.panel.classList.remove('ibxw-mini');
      render();
    });
  }

  // ---------------------------------------------------------------- open, close
  function open(o) {
    Cade.closeAllMenus();
    if (!root) build();
    const shown = V.panel && V.panel.isConnected;
    if (shown && Cade.isMinimized(V.panel)) { if (o) Cade.restorePanel(V.panel); else return; }   // running it again restores it (core)
    else if (shown && !o) { close(); return; }
    if (!shown) {
      const p = V.panel = Cade.mkPanel(PANEL, 'Inbox', '');
      p.classList.add('ibxw-panel');
      const w = Math.min(460, innerWidth - 24);
      if (!p.style.left && innerWidth >= 600) p.style.left = Math.max(12, innerWidth - w - 24) + 'px';
      if (!p.style.top) p.style.top = '64px';
      if (innerWidth >= 600 && !p.classList.contains('cade-sized')) p.style.width = w + 'px';
      p.querySelector('.cade-panel-body').appendChild(root);
      p._onClose = closed;
      V.text = null; V.why = 'load'; V.seen = null; V.tray = null; V.filter = ''; V.query = ''; V.focusAt = null;
      el.q.value = ''; el.clear.hidden = true; el.note.hidden = true; el.saved.hidden = true; el.page.hidden = true;
      root.classList.remove('ibxw-small');
      hideUndo(); closeAdd();
      follow();
      document.addEventListener('cade-room-switched', load);
      document.addEventListener('cade-clips-waiting', fileWaiting);
      const rec = window.__cadeClipSaved;
      window.__cadeClipSaved = null;
      render();
      const loaded = load();
      X.flush();                                            // what already waits
      loaded.then(() => {
        if (V.panel !== p) return;
        if (rec) showSaved(rec); else if (!o && !coarse()) el.q.focus({ preventScroll: true });
      });
    }
    if (o && o.setup) openSetup(o.setup === true ? '' : o.setup);
  }
  function closed() {
    V.off.forEach(f => { try { f(); } catch {} });
    V.off = []; V.room = ''; V.panel = null;
    clearTimeout(V.timer);
    hideUndo();
    el.pageBody.innerHTML = '';
    document.removeEventListener('cade-room-switched', load);
    document.removeEventListener('cade-clips-waiting', fileWaiting);
  }
  function close() {
    const p = V.panel;
    if (!p) return;
    if (Cade.isPoppedOut(p)) { try { Cade.popIn(p); } catch {} }
    p.remove();
    closed();
  }
  try { Cade.Settings.onChange('capture.inbox', () => { if (V.panel) { V.text = null; load(); } }); } catch {}

  window.__cadeInboxWidget = { open, setup: (which) => open({ setup: which || true }) };

  Cade.registerWidget({
    name: 'Inbox',
    description: 'The links you saved: search, add and sort them from any room, and save from the iPhone share menu or a bookmark',
    icon: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M22 12h-6l-2 3h-4l-2-3H2'/><path d='M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z'/></svg>",
    tags: 'inbox,links,link,clip,clips,clipped,clipper,save,saved,bookmark,bookmarks,bookmarklet,read later,reading list,url,collect,categories,share,share sheet,shortcut,iphone',
    open: () => open(),
  });
})();
