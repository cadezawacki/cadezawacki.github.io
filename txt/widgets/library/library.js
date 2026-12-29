/* Widget Library — every widget of the app in one place.
 * Shelves to browse (favorites, recent, new, then the categories), a search that takes plain
 * words, a sheet about each widget. What there is comes from Cade.commands(), the groups from
 * the manifest's "category" and "since" (txt/docs/README.md): a new widget is here by itself.
 * Grouping, searching, favorites and merging need no page: node txt/widgets/library/library.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const ID = 'library', NEW_DAYS = 45, RECENT = 8;

  // "category" in the manifest, the name of its shelf, games?
  const CATS = [
    ['write', 'Writing'], ['plan', 'Planning'], ['home', 'Everyday'], ['money', 'Numbers & money'], ['health', 'Health'], ['out', 'Outdoors & travel'],
    ['learn', 'Learning'], ['music', 'Music & sound'], ['design', 'Drawing & photos'], ['files', 'Files & devices'], ['code', 'Code & AI'], ['app', 'Cade.txt'],
    ['puzzle', 'Puzzles', true], ['board', 'Board & cards', true], ['action', 'Action', true], ['word', 'Word games', true], ['sports', 'Sports', true],
    ['sims', 'Sims', true], ['story', 'Stories', true], ['party', 'Party', true], ['toys', 'Toys', true]
  ];
  const TITLE = {}; CATS.forEach(c => { TITLE[c[0]] = c[1]; });

  // =========================================================================
  // What there is
  // =========================================================================
  const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  const sorted = name => String(name).replace(/^(the|a) /i, '');
  // From the rows of Cade.commands(). key: the manifest's id, or ~name for what is built into the app.
  function rowsOf(commands) {
    return commands.filter(c => c && c.name && c.kind === 'widget' && c.id !== ID && c.category !== 'command').map(c => ({
      key: c.id || '~' + c.name.toLowerCase(), id: c.id || '', name: c.name, description: c.description || '', icon: c.icon || '', tags: c.tags || '',
      cat: TITLE[c.category] ? c.category : /(^|,)\s*(game|toy)\s*(,|$)/i.test(c.tags || '') ? 'action' : 'home', since: c.since || '', prefs: !!c.prefs
    })).sort((a, b) => order.compare(sorted(a.name), sorted(b.name)));
  }
  const isNew = (r, day) => !!r.since && day - K.dayNo(r.since.slice(0, 10)) < NEW_DAYS;   // since: '2026-12-29', or with a time for a second lot of the day

  // Top to bottom: [{ id, title, rows }]. Only the favorites are there without any. New: the latest first.
  // used: { key: when it was last opened here }, day: today's number (K.dayNo)
  function shelves(rows, st, used, day) {
    const by = new Map(rows.map(r => [r.key, r])), fav = favorites(st).map(k => by.get(k)).filter(Boolean);
    const recent = rows.filter(r => used[r.key] && !fav.includes(r)).sort((a, b) => used[b.key] - used[a.key]).slice(0, RECENT);
    return [{ id: 'fav', title: 'Favorites', rows: fav }, { id: 'recent', title: 'Recent', rows: recent }, { id: 'new', title: 'New', rows: rows.filter(r => isNew(r, day)).sort((a, b) => (b.since > a.since) - (a.since > b.since)) }]
      .concat(CATS.map(c => ({ id: c[0], title: c[1], game: !!c[2], rows: rows.filter(r => r.cat === c[0]) }))).filter(s => s.id === 'fav' || s.rows.length);
  }

  // One to try: rather one that was never opened, else one from long ago. rnd() 0 … 1
  function surprise(rows, used, rnd, not) {
    const some = rows.filter(r => r.id && r !== not), never = some.filter(r => !used[r.key]);
    const from = never.length ? never : some.sort((a, b) => used[a.key] - used[b.key]).slice(0, Math.ceil(some.length / 3));
    return from[Math.floor(rnd() * from.length)] || null;
  }

  // =========================================================================
  // Searching. The scale is the palette's (Ctrl+K): from 800 on it is the name, 700 a tag.
  // =========================================================================
  const flat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function score(q, r) {
    const f = r.flat || (r.flat = { name: flat(r.name), tags: r.tags.split(',').map(flat), words: ' ' + flat(r.tags), cat: ' ' + flat(TITLE[r.cat]), text: ' ' + flat(r.description) });
    const w = flat(q);
    if (!w) return 0;
    if (f.name === w) return 1000;
    if (f.name.startsWith(w)) return 900;
    if ((' ' + f.name).includes(' ' + w)) return 850;
    if (w.length > 1 && f.name.replace(/ /g, '').includes(w.replace(/ /g, ''))) return 800;
    if (f.tags.includes(w)) return 700;
    let sum = 0;
    const each = w.split(' ');
    for (const x of each) {
      const s = (' ' + f.name).includes(' ' + x) ? 650 : f.words.includes(' ' + x) ? 600 : f.cat.includes(' ' + x) ? 450 : f.text.includes(' ' + x) ? 400 : x.length > 2 && f.name.includes(x) ? 350 : 0;
      if (!s) return 0;
      sum += s;
    }
    return sum / each.length;
  }
  // Best first. smart: { core: window.__cadeIntentCore, index }: also what is meant (“split the check”)
  function find(rows, q, smart) {
    if (!flat(q)) return [];
    if (smart && smart.index) try { return smart.core.blend(q, rows, score, { index: smart.index, memory: smart.memory }).map(x => x.row); } catch (e) { console.warn(e); }
    return rows.map((r, i) => [r, score(q, r), i]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
  }

  // =========================================================================
  // Favorites: { fav: [{ id: key, u: time of the last change, o: place }], gone: { key: when } }
  // =========================================================================
  function clean(raw) {
    const fav = [], gone = {}, seen = new Set();
    (Array.isArray(raw.fav) ? raw.fav : []).forEach(f => { if (!f || typeof f.id !== 'string' || !f.id || f.id.length > 90 || seen.has(f.id) || fav.length > 299) return; seen.add(f.id); fav.push({ id: f.id, u: +f.u || 0, o: Number.isFinite(f.o) ? f.o : fav.length }); });
    Object.keys(raw.gone || {}).forEach(k => { if (+raw.gone[k] && !seen.has(k)) gone[k] = +raw.gone[k]; });
    return { fav, gone };
  }
  function merge(a, b) { const m = K.mergeRows(a.fav, b.fav, a.gone, b.gone); return { fav: m.rows, gone: m.gone }; }
  const byPlace = (a, b) => a.o - b.o || (a.id < b.id ? -1 : 1);
  const favorites = st => st.fav.slice().sort(byPlace).map(f => f.id);
  function star(st, key, on, now) {
    const was = st.fav.find(f => f.id === key);
    if (on && !was) { st.fav.push({ id: key, u: Math.max(now, (st.gone[key] || 0) + 1), o: st.fav.reduce((m, f) => Math.max(m, f.o), 0) + 1 }); delete st.gone[key]; }
    else if (!on && was) { st.fav.splice(st.fav.indexOf(was), 1); st.gone[key] = Math.max(now, was.u + 1); }
  }
  // To another place among the favorites that are shown (keys: all of them, as they stand now)
  function move(st, keys, now) {
    const rows = new Map(st.fav.map(f => [f.id, f])), list = keys.map(k => rows.get(k)).filter(Boolean), places = list.map(f => f.o).sort((a, b) => a - b);
    for (let i = 1; i < places.length; i++) if (places[i] <= places[i - 1]) places[i] = places[i - 1] + 1;
    list.forEach((f, i) => { if (f.o !== places[i]) { f.o = places[i]; f.u = Math.max(now, f.u + 1); } });
  }

  const Library = { CATS, rowsOf, shelves, surprise, score, find, clean, merge, favorites, star, move, NEW_DAYS, RECENT };
  if (NODE) { module.exports = Library; return; }

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('library.css');
  const pic = r => (/^\s*<svg[\s>]/i.test(r.icon) ? r.icon : K.esc(r.icon || '⊞'));
  const mind = { core: null, index: null, memory: null };           // what the palette knows about words, for as long as the page lives

  function open() {
    const F = K.panel({
      id: ID, title: '📚 Widget Library', size: [900, 640],
      head: [{ id: 'view', icon: 'list', title: 'Show as a list', run() { P.set('list', P.list ? 0 : 1); look(); draw(); } }],
      more: () => [
        { label: 'Choose favorites', icon: 'star', on: picking, run: () => pick(!picking) },
        { label: 'Surprise me', icon: 'dice', run: () => lucky() },
        '-', { label: 'Close after opening', icon: 'x', on: !!P.close, run: () => P.set('close', P.close ? 0 : 1) }
      ],
      keys, layout,
      back() { if (field.value) { field.value = ''; typed(); return true; } if (picking) { pick(false); return true; } return false; },
      resume() { if (!F.busy) refresh(); },
      close() { clearTimeout(press.t); }
    });
    if (!F) return;
    const P = K.prefs(ID, { list: 0, close: 0 }), solo = F.panel.classList.contains('cade-solo-panel');
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (!drag) refresh(); });
    let rows = [], by = new Map(), used = {}, picking = false, wide = false, off = false, drag = null, going = 0;

    F.root.insertAdjacentHTML('afterbegin', `
      <nav class="lb-nav" aria-label="Categories"></nav>
      <div class="lb-view ck-scroll"></div>
      <div class="lb-find"><label>${K.icon('search')}<input class="ck-in" type="search" data-esc="back" aria-label="Search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label>
        <button type="button" class="lb-x" data-act="clear" aria-label="Clear" hidden>${K.icon('x')}</button><button type="button" class="ck-b go" data-act="done">Done</button></div>`);
    const nav = F.q('.lb-nav'), view = F.q('.lb-view'), field = F.q('.lb-find input');

    // ---- what is shown
    function read() {
      rows = rowsOf(Cade.commands()).filter(r => !solo || r.id);     // its own page: what is built into the app needs the app
      by = new Map(rows.map(r => [r.key, r])); used = Cade.offline.used();
      field.placeholder = 'Search ' + rows.length + ' widgets';
    }
    const day = () => K.dayNo(K.dayKey()), on = key => D.state.fav.some(f => f.id === key);
    function cell(r) {
      const lost = off && r.id && !used[r.key] && Cade.offline.status(r.id) === 'missing', name = K.esc(r.name);
      return `<div class="lb-c${isNew(r, day()) && !used[r.key] ? ' fresh' : ''}${lost ? ' lost' : ''}" data-k="${K.esc(r.key)}"><button type="button" class="lb-t" title="${K.esc(r.description)}"${lost ? ' aria-disabled="true"' : ''}><span class="lb-i">${pic(r)}</span><span class="lb-n">${name}</span><span class="lb-d">${K.esc(r.description)}</span></button><button type="button" class="lb-s" aria-pressed="${on(r.key)}" aria-label="Favorite: ${name}"></button></div>`;
    }
    function shelf(s) {
      const fav = s.id === 'fav', none = fav && !s.rows.length && !picking;
      return `<section class="lb-shelf" data-shelf="${s.id}" aria-label="${K.esc(s.title)}">` + (none ? `<button type="button" class="ck-b full lb-add" data-act="pick">${K.icon('plus')}Add favorites</button></section>`
        : `<h3 class="lb-h"><span class="ck-k">${K.esc(s.title)}</span>${fav ? '<button type="button" data-act="pick">Edit</button>' : ''}</h3><div class="lb-g">${s.rows.map(cell).join('')}</div></section>`);
    }
    function draw() {
      const q = field.value.trim(), hits = q ? find(rows, q, mind) : null, list = hits ? [] : shelves(rows, D.state, used, day());
      F.root.classList.toggle('lb-asked', !!q); view.classList.toggle('lb-rows', !!q || !!P.list); F.q('.lb-x').hidden = !field.value;
      if (hits) { view.innerHTML = hits.length ? `<div class="lb-g lb-hits">${hits.slice(0, 60).map(cell).join('')}</div>` : `<div class="ck-empty">${K.icon('search')}<b>Nothing found</b></div>`; view.scrollTop = 0; F.say(K.plural(hits.length, 'widget')); }
      else {
        view.innerHTML = list.map(shelf).join('');
        const go = s => `<button type="button" class="lb-go" data-go="${s.id}"><span>${K.esc(s.title)}</span><em>${s.rows.length || ''}</em></button>`, tools = list.filter(s => TITLE[s.id] && !s.game), games = list.filter(s => s.game);
        nav.innerHTML = list.filter(s => !TITLE[s.id] && s.rows.length).map(go).join('') + '<span class="ck-k">Tools</span>' + tools.map(go).join('') + '<span class="ck-k">Games</span>' + games.map(go).join('');
        measure();
      }
    }
    function look() {                                                // grid or list; the button shows the other one
      const b = F.head.view, t = P.list ? 'Show as icons' : 'Show as a list';
      b.innerHTML = K.icon(P.list ? 'grid' : 'list'); b.title = t; b.setAttribute('aria-label', t);
    }
    // The same again with what is new, without the place on the page moving
    function refresh() { const top = view.scrollTop, h = F.q('.lb-shelf[data-shelf="write"]'), was = h ? h.offsetTop : 0; read(); draw(); const now = F.q('.lb-shelf[data-shelf="write"]'); view.scrollTop = top && top >= was && now ? top + now.offsetTop - was : top; mark(); }

    // ---- the categories: a line of chips above the search, or a list on the left
    let tops = [], here = '';
    function measure() { tops = [...view.children].filter(s => s.dataset.shelf && s.querySelector('.lb-c')).map(s => [s.dataset.shelf, s.offsetTop]); mark(); }
    function mark(id) {
      if (!tops.length) return;
      if (!id) { const y = view.scrollTop + 24; id = view.scrollTop > 0 && view.scrollTop + view.clientHeight > view.scrollHeight - 2 ? tops[tops.length - 1][0] : (tops.filter(t => t[1] <= y).pop() || tops[0])[0]; }
      const now = nav.querySelector('[data-go="' + id + '"]');
      nav.querySelectorAll('[aria-current]').forEach(b => { if (b !== now) b.removeAttribute('aria-current'); });
      if (!now) return;
      now.setAttribute('aria-current', 'true');
      if (id === here) return;
      here = id;
      if (wide) { if (now.offsetTop < nav.scrollTop + 8 || now.offsetTop + now.offsetHeight > nav.scrollTop + nav.clientHeight - 8) nav.scrollTop = now.offsetTop - nav.clientHeight / 2; }
      else nav.scrollTo({ left: now.offsetLeft - (nav.clientWidth - now.offsetWidth) / 2, behavior: K.still() ? 'auto' : 'smooth' });
    }
    let aimed = '';                                                  // the last shelves are too short to reach the top: what was tapped stays marked until a finger moves the page
    F.on(view, 'scroll', () => { press.off(); if (!aimed) mark(); }, { passive: true });
    F.on(view, 'pointerdown wheel keydown', () => { aimed = ''; }, { passive: true });
    F.on(nav, 'click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      if (field.value) { field.value = ''; draw(); }
      const t = tops.find(x => x[0] === b.dataset.go); if (!t) return;
      aimed = t[0]; view.scrollTop = t[1]; mark(aimed); F.buzz(6);
    });

    // ---- searching
    let asked = 0;
    function typed() { draw(); if (field.value.trim().length > 2) think(); }
    function think() {                                               // the palette's understanding of words: loaded once, its index made in small pieces
      if (mind.index || asked) return;
      asked = 1;
      K.load('./txt/widgets/intent/intent-core.js').then(() => {
        mind.core = window.__cadeIntentCore;
        const work = mind.core.indexer(rows);
        const step = () => { if (!F.open) { asked = 0; return; } const ix = work(6); if (!ix) { F.later(step, 0); return; } mind.index = ix; if (field.value.trim()) draw(); };
        step();
      }).catch(() => { asked = 0; });
    }
    F.on(field, 'input', typed);
    F.on(field, 'focus', think);
    F.on(field, 'keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') { const c = view.querySelector('.lb-t'); if (c) { e.preventDefault(); c.focus(); } }
      else if (e.key === 'Enter') { e.preventDefault(); const c = field.value.trim() && !picking && view.querySelector('.lb-hits .lb-c'); if (F.touch) field.blur(); else if (c) launch(by.get(c.dataset.k), c); }
    });
    function keys(k, e) {
      if (k === '/' || (k === 'Backspace' && field.value)) { field.focus(); return k === '/'; }
      if (e.key.length === 1 && k !== ' ') { field.focus(); field.value += e.key; typed(); return true; }
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (!way) return false;
      const all = [...view.querySelectorAll('.lb-t')], at = all.indexOf(document.activeElement);
      if (at < 0) { if (all.length) all[0].focus(); return true; }
      if (picking && e.shiftKey && all[at].closest('[data-shelf="fav"]')) { shift(all[at].parentNode, way[0] || way[1]); return true; }
      const a = all[at].getBoundingClientRect(); let best = null, least = 1e9;
      all.forEach((n, i) => {
        if (i === at) return;
        const b = n.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
        if (way[0] ? Math.abs(dy) > 8 || dx * way[0] < 4 : dy * way[1] < 8) return;
        const d = way[0] ? Math.abs(dx) : Math.abs(dy) * 20 + Math.abs(dx);
        if (d < least) { least = d; best = n; }
      });
      if (!best && way[0]) best = all[at + way[0]];                  // on to the next line
      if (best) best.focus(); else if (way[1] < 0) field.focus();
      return true;
    }

    // ---- opening one
    function front(p) { if (p.nextElementSibling && !p.querySelector('iframe')) document.body.append(p); }      // the last one in the page is on top (a frame would load again)
    function panelOf(name) { return [...document.querySelectorAll('.cade-panel')].find(p => p.__cadeWidget === name && p !== F.panel) || null; }
    const sign = () => document.body.className + '|' + document.documentElement.className + '|' + document.body.childElementCount + '|' + document.querySelectorAll('.open').length;
    function launch(r, c) {
      if (!r || going) return;
      if (c && c.classList.contains('lost')) { F.flash('Not saved for offline use'); return; }
      F.unsheet(); F.buzz(8);
      if (solo) { const u = new URL(location.href); u.searchParams.set('widget', r.id); location.assign(u.href); return; }
      const was = panelOf(r.name), before = sign(), t0 = performance.now();
      if (was) { if (Cade.isMinimized(was)) Cade.restorePanel(was); else front(was); }
      else if (Cade.runCommand(r.name) === false) { K.toast('Could not open ' + r.name, 'error'); return; }
      const stays = F.panel.classList.contains('cade-popped') || !!F.panel.__snap;       // in its own window or at the edge: it stays there
      if (c) c.classList.add('wait');
      // Its files may still be on their way: the library leaves when there is something to see
      const look2 = () => {
        if (!was && !panelOf(r.name) && sign() === before && performance.now() - t0 < 2500) { going = F.later(look2, 30); return; }
        going = 0; if (c) c.classList.remove('wait');
        if (stays) refresh(); else if (P.close) F.close(); else Cade.minimizePanel(F.panel);
      };
      going = F.later(look2, 30);
    }

    // ---- about one: a long press, or the right button of a mouse
    function about(r, again) {
      F.unsheet(); F.coach.done();
      const kept = !!r.id && Cade.offline.always(r.id), node = K.el('div', { class: 'lb-about', html: `<div class="lb-top"><span class="lb-i">${pic(r)}</span><div><span class="ck-k">${K.esc(TITLE[r.cat])}</span><p>${K.esc(r.description)}</p></div></div>` });
      node.append(K.toggle({ label: 'Favorite', value: on(r.key), onChange: v => { star(D.state, r.key, v, Date.now()); D.save(); } }));
      if (r.id && window.caches) node.append(K.toggle({ label: 'Keep offline', value: kept, onChange: v => { Cade.offline.keep(r.id, v).then(() => { if (v && F.open) F.flash('Saved for offline use'); }, () => {}); } }));
      const more = K.el('div', { class: 'ck-btns' });
      if (r.prefs) more.append(K.el('button', { type: 'button', class: 'ck-b', html: K.icon('sliders') + '<span>Settings</span>', onclick: () => { F.unsheet(); Cade.prefs.open(r.id); } }));
      if (r.id) more.append(K.el('button', { type: 'button', class: 'ck-b', html: K.icon('link') + '<span>Share link</span>', onclick: () => { K.share({ title: r.name, url: location.origin + location.pathname + '?widget=' + encodeURIComponent(r.id) }).then(y => { if (y && !F.touch) F.flash('Link copied'); }); } }));
      if (more.childElementCount) node.append(more);
      F.sheet({ title: r.name, node, buttons: (again ? [{ label: 'Another', icon: 'dice', run: () => { lucky(r); return false; } }] : []).concat({ label: 'Open', go: true, run: () => launch(r) }) });
    }
    function lucky(not) { const r = surprise(rows, used, Math.random, not); if (r) about(r, true); }

    // ---- favorites: every widget has a star now, and the shelf can be sorted
    function pick(to) {
      picking = to; F.root.classList.toggle('lb-pick', to);
      refresh(); sorting();
      if (to) F.coach('Tap to add or remove. Drag to sort.', 'pick'); else F.coach.done();
    }
    function toggle(r) {
      const v = !on(r.key), box = view.querySelector('[data-shelf="fav"]'), was = box ? box.offsetHeight : 0;
      star(D.state, r.key, v, Date.now()); D.save(); F.buzz(8); F.say(r.name + (v ? ' is a favorite' : ' is no favorite any more'));
      view.querySelectorAll('.lb-c').forEach(c => { if (c.dataset.k === r.key) c.querySelector('.lb-s').setAttribute('aria-pressed', v); });
      if (box) { shelfAgain(); if (view.scrollTop > box.offsetTop + was) view.scrollTop += box.offsetHeight - was; measure(); }
    }
    function shelfAgain() { const box = view.querySelector('[data-shelf="fav"]'); if (box) { box.outerHTML = shelf(shelves(rows, D.state, used, day())[0]); sorting(); } }
    let unsort = null;
    function sorting() {
      if (unsort) { unsort(); unsort = null; }
      const g = view.querySelector('[data-shelf="fav"] .lb-g');
      if (!picking || !g) return;
      // A finger that swipes up or down scrolls; one that rests a moment, or goes sideways, takes the widget along.
      const stay = e => { if (drag && drag.up && e.cancelable) e.preventDefault(); }, off = K.drag(g, { down: lift, move: carry, up: put, cancel: put });
      g.addEventListener('touchmove', stay, { passive: false });
      unsort = () => { off(); g.removeEventListener('touchmove', stay); };
    }
    function lift(p, e) {
      const c = e.target.closest('.lb-c'); if (!c) return false;
      const all = [...c.parentNode.children], R = c.parentNode.getBoundingClientRect(), mine = drag = { p, c, all, up: false, y: e.clientY, from: all.indexOf(c), to: all.indexOf(c), at: all.map(n => { const b = n.getBoundingClientRect(); return [b.left - R.left, b.top - R.top, b.width, b.height]; }) };
      if (p.type !== 'mouse') F.later(() => { if (drag === mine && !p.moved) take(); }, 170);
    }
    function take() { drag.up = true; drag.c.classList.add('up'); F.buzz(8); edge(); }
    function edge() {                                                // at the upper and lower edge the page comes along
      if (!drag || !F.open) return;
      const R = view.getBoundingClientRect(), way = drag.y < R.top + 48 ? -1 : drag.y > R.bottom - 48 ? 1 : 0, was = view.scrollTop;
      if (way && drag.p.moved) { view.scrollTop = was + way * 6; if (view.scrollTop !== was) { drag.p.dy += view.scrollTop - was; carry(drag.p); } }
      F.later(edge, 16);
    }
    function carry(p, e) {
      if (!drag || !p.moved) return;
      if (e) drag.y = e.clientY;
      if (!drag.up) { if (p.type !== 'mouse' && Math.abs(p.dy) > Math.abs(p.dx)) return; take(); }
      const { c, all, from, at } = drag, x = at[from][0] + p.dx + at[from][2] / 2, y = at[from][1] + p.dy + at[from][3] / 2;
      c.style.transform = `translate(${p.dx}px, ${p.dy}px)`;
      let to = from, least = 1e9;
      at.forEach((b, i) => { const d = Math.hypot(b[0] + b[2] / 2 - x, b[1] + b[3] / 2 - y); if (d < least) { least = d; to = i; } });
      if (to === drag.to) return;
      drag.to = to; F.buzz(4);
      all.forEach((n, i) => { if (i === from) return; const j = i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i; n.style.transform = j === i ? '' : `translate(${at[j][0] - at[i][0]}px, ${at[j][1] - at[i][1]}px)`; });
    }
    function put(p) {
      if (!drag) return;
      const d = drag, keys2 = d.all.map(n => n.dataset.k); drag = null; press.done = true;       // the click that follows would hit what comes to stand here
      if (!p.moved) { d.c.classList.remove('up'); if (p.t < 450) toggle(by.get(d.c.dataset.k)); return; }
      F.coach.done();
      if (!p.lost && d.to !== d.from) { keys2.splice(d.to, 0, keys2.splice(d.from, 1)[0]); move(D.state, keys2, Date.now()); D.save(); }
      shelfAgain();
    }
    function shift(c, by1) {                                         // Shift and an arrow key do the same
      const all = [...c.parentNode.children], from = all.indexOf(c), to = K.clamp(from + by1, 0, all.length - 1), keys2 = all.map(n => n.dataset.k);
      keys2.splice(to, 0, keys2.splice(from, 1)[0]); move(D.state, keys2, Date.now()); D.save(); shelfAgain();
      view.querySelectorAll('[data-shelf="fav"] .lb-t')[to].focus();
    }

    // ---- fingers on a widget
    const press = { t: 0, x: 0, y: 0, done: false, off() { clearTimeout(press.t); press.t = 0; } };
    F.on(view, 'pointerdown', e => {
      press.off(); press.done = false;
      const c = e.pointerType !== 'mouse' && !picking && e.target.closest('.lb-c'); if (!c) return;
      press.x = e.clientX; press.y = e.clientY;
      press.t = setTimeout(() => { press.t = 0; press.done = true; F.buzz(14); about(by.get(c.dataset.k)); }, 460);
    }, { passive: true });
    F.on(view, 'pointermove', e => { if (press.t && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) press.off(); }, { passive: true });
    F.on(view, 'pointerup pointercancel', press.off, { passive: true });
    F.on(view, 'contextmenu', e => { const c = e.target.closest('.lb-c'); if (!c) return; e.preventDefault(); if (!picking && !press.done && !F.busy) { press.off(); press.done = !!F.touch; about(by.get(c.dataset.k)); } });
    F.on(view, 'click', e => {
      if (press.done) { press.done = false; return; }                // the long press was it
      const b = e.target.closest('button'), c = b && b.closest('.lb-c'), r = c && by.get(c.dataset.k);
      if (!r) return;
      if (picking) { if (!c.closest('[data-shelf="fav"]')) toggle(r); }          // on the shelf itself put() does it
      else if (b.classList.contains('lb-s')) toggle(r);
      else launch(r, c);
    });
    F.acts({ pick: () => pick(true), done: () => pick(false), clear: () => { field.value = ''; typed(); field.focus(); } });

    // ---- the size, the connection, the start
    function layout(w) { wide = w >= 620; F.root.classList.toggle('lb-wide', wide); here = ''; measure(); }
    function net() {
      const now = !!Cade.net && Cade.net.online === false;
      if (now === off) return;
      off = now;
      if (off) Cade.offline.refresh().then(() => { if (F.open && off) refresh(); }); else refresh();
    }
    if (Cade.net && Cade.net.on) F.off(Cade.net.on(net));
    F.on(F.panel, 'cade-panel-restore', () => { front(F.panel); if (!F.touch) field.focus({ preventScroll: true }); });
    look(); read(); draw(); net();
    if (!F.touch) field.focus({ preventScroll: true }); else if (rows.length) F.later(() => { if (!F.busy && !field.value && !picking) F.coach('Hold a widget for more', 'hold'); }, 1400);
    F.peek = () => ({ shelves: shelves(rows, D.state, used, day()).map(s => [s.id, s.rows.map(r => r.key)]), here, wide, picking, off, smart: !!mind.index, rows: rows.length, top: view.scrollTop });
  }

  Cade.registerWidget({
    name: 'Widget Library',
    description: 'Every widget in one place — favorites, recent, new and by category, with a search that takes plain words',
    icon: '📚',
    tags: 'widgets,library,all widgets,apps,app library,launcher,browse,catalog,list,home,favorites,recent,new',
    category: 'app',
    open
  });
})();
