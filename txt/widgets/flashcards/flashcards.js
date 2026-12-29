/* Flashcards — decks that come back at the right time (spaced repetition).
 * Cards are typed in, pasted, opened from a file or taken from the note (“front :: back” lines,
 * tables, Q:/A: pairs, tab- or comma-separated lists). Tap turns a card, swipe or a button says
 * how well it was known, and that decides when it is asked again.
 * Schedule, import and merging need no page: node txt/widgets/flashcards/flashcards.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // When a card comes back. s = [due day, interval in days, ease, times known in a row, lapses, day first seen]
  // =========================================================================
  const AGAIN = 0, HARD = 1, GOOD = 2, EASY = 3, LONGEST = 1095;
  // → { s: the new schedule, soon: cards until it is asked again in this sitting (0: done for today) }
  function grade(s, g, today, salt) {
    const first = s ? s[5] : today;
    if (!s || s[1] === 0) {                                 // new, or still being learned today
      const ez = s ? s[2] : 2.5, n = s ? s[3] : 0, l = s ? s[4] : 0;
      if (g === AGAIN) return { s: [today, 0, Math.max(1.3, ez - (s ? 0.1 : 0)), 0, l, first], soon: 3 };
      if (g === HARD) return { s: [today, 0, ez, n, l, first], soon: 6 };
      if (g === GOOD && n < 1) return { s: [today, 0, ez, 1, l, first], soon: 9 };      // once more today, then tomorrow
      const iv = g === EASY ? 4 : 1;
      return { s: [today + iv, iv, g === EASY ? ez + 0.1 : ez, n + 1, l, first], soon: 0 };
    }
    const iv = s[1], late = Math.max(0, today - s[0]), ez = s[2];
    if (g === AGAIN) return { s: [today, 0, Math.max(1.3, ez - 0.2), 0, s[4] + 1, first], soon: 4 };
    let next = g === HARD ? iv * 1.2 : g === GOOD ? (iv + late / 2) * ez : (iv + late) * ez * 1.3;
    if (next > 5) next *= 0.95 + K.rng((salt || '') + ':' + iv + ':' + s[3])() * 0.1;    // so that what was learned together does not come back together
    next = Math.min(LONGEST, Math.max(iv + 1, Math.round(next)));
    return { s: [today + next, next, K.clamp(ez + (g === HARD ? -0.15 : g === EASY ? 0.15 : 0), 1.3, 3.2), s[3] + 1, s[4], first], soon: 0 };
  }
  const span = d => (d < 1 ? 'soon' : d < 31 ? d + ' d' : d < 365 ? (d / 30.4).toFixed(d < 91 ? 1 : 0).replace('.0', '') + ' mo' : (d / 365).toFixed(1).replace('.0', '') + ' y');

  // What a sitting is made of: due cards (longest waiting first), then new ones up to the
  // deck's number a day. An item is { c: card, r: 1 for back → front }.
  function queue(state, deckId, today) {
    const due = [], fresh = [];
    state.decks.filter(d => !deckId || d.id === deckId).forEach(d => {
      const mine = state.cards.filter(c => c.d === d.id);
      let left = d.new, seen = 0;
      mine.forEach(c => { if (c.s && c.s[5] === today) seen++; if (c.r && c.r[5] === today) seen++; });
      left -= seen;
      mine.forEach(c => (d.both ? [0, 1] : [0]).forEach(r => { const s = r ? c.r : c.s; if (s && s[0] <= today) due.push({ c, r, at: s[0] }); }));
      const news = [];
      mine.forEach(c => { if (!c.s) news.push({ c, r: 0 }); else if (d.both && !c.r && c.s[1] > 0) news.push({ c, r: 1 }); });   // the way back once the way there is known
      fresh.push(...news.slice(0, Math.max(0, left)));
    });
    due.sort((a, b) => a.at - b.at || (a.c.id < b.c.id ? -1 : 1));
    return { due, fresh };
  }
  // Cards for each of the next days: [today, tomorrow, …]
  function ahead(state, today, days) {
    const out = Array(days).fill(0), both = {};
    state.decks.forEach(d => { both[d.id] = d.both; });
    state.cards.forEach(c => { [c.s, both[c.d] ? c.r : null].forEach(s => { if (!s) return; const k = Math.max(0, s[0] - today); if (k < days) out[k]++; }); });
    return out;
  }

  // =========================================================================
  // Cards from a text. The form that most lines have is taken for all of them.
  // =========================================================================
  const bare = s => s.replace(/^\s*(?:[-*+•]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)/, '').trim();
  function csv(line, sep) {                                 // one line, with "quoted" fields
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"' && !cur.trim()) { q = true; cur = ''; } else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur);
    return out.map(x => x.trim());
  }
  // lines, but a "quoted field" of CSV or TSV may hold line breaks (as spreadsheets write them)
  function records(text) {
    const out = []; let cur = '', q = false, start = true;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { cur += ch; if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } continue; }
      if (ch === '\n') { out.push(cur); cur = ''; start = true; continue; }
      if (ch === '"' && start) q = true;
      cur += ch; start = ch === ',' || ch === ';' || ch === '\t' || (start && ch === ' ');
    }
    out.push(cur);
    return q ? text.split('\n') : out;                     // a quote that never ends: plain lines
  }
  const two = (a, b) => (a && b ? { f: a.trim(), b: b.trim() } : null);
  const split = re => l => { const m = re.exec(bare(l)); return m && two(m[1], m[2]); };
  const FORMS = [
    ['tab', l => { const x = csv(l, '\t'); return x.length > 1 ? two(x[0], x[1]) : null; }],
    ['::', split(/^(.+?)\s*(?:::|>>|=>)\s*(.+)$/)],
    ['table', l => { if (!/^\s*\|.*\|\s*$/.test(l)) return null; const x = l.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim()); return x.length > 1 ? two(x[0], x[1]) : null; }],
    ['dash', split(/^(.+?)\s+[–—-]\s+(.+)$/)], ['=', split(/^(.+?)\s*=\s*(.+)$/)], ['colon', split(/^([^:]{1,60}):\s+(.+)$/)],
    ['semicolon', l => { const x = csv(l, ';'); return x.length > 1 ? two(x[0], x[1]) : null; }], ['comma', l => { const x = csv(l, ','); return x.length > 1 ? two(x[0], x[1]) : null; }]
  ];
  // strict: only lines that are certainly cards (for a whole note)
  function parse(text, strict) {
    const lines = records(String(text || '').replace(/\r/g, '').replace(/^\ufeff/, '')).filter(l => l.trim() && !/^\s*(#|```|[-=_]{3,}\s*$)/.test(l));
    const qa = [];                                          // Q: … / A: …, each on one or more lines
    lines.forEach(l => { const m = /^\s*(?:[-*]\s+)?(?:\*\*)?(Q|A|Question|Answer)(?:\*\*)?\s*[:.)]\s*(?:\*\*)?\s*(.*)$/i.exec(l), x = qa[qa.length - 1]; if (m && /^q/i.test(m[1])) qa.push({ f: m[2].trim(), b: '' }); else if (m && x) x.b = m[2].trim(); else if (x && x.b) x.b += '\n' + l.trim(); });
    const asked = qa.filter(x => x.f && x.b);
    if (asked.length && asked.length * 2 >= lines.length * 0.4) return asked;
    const rule = l => /^\s*\|[\s:|-]+\|\s*$/.test(l), head = lines.filter((l, i) => !rule(l) && !(lines[i + 1] && rule(lines[i + 1])));   // without the heads of tables
    let best = [];
    for (const [name, fn] of FORMS) {
      if (strict && !/^(::|tab|table)$/.test(name)) break;
      const got = head.map(fn).filter(Boolean);
      if (got.length > best.length && (strict || got.length >= head.length * 0.6)) best = got;
      if (!strict && best.length) break;
    }
    return best;
  }

  // =========================================================================
  // What is kept
  // =========================================================================
  const sched = s => (Array.isArray(s) && s.length >= 6 && s.every(x => typeof x === 'number' && isFinite(x)) ? s.slice(0, 6) : null);
  function clean(raw) {
    const decks = (Array.isArray(raw.decks) ? raw.decks : []).filter(d => d && d.id).map(d => ({ id: String(d.id), u: +d.u || 0, o: +d.o || 0, name: String(d.name || 'Deck').slice(0, 80), new: K.clamp(d.new == null ? 15 : Math.round(+d.new) || 0, 0, 200), both: d.both ? 1 : 0, voice: String(d.voice || '') }));
    const on = new Set(decks.map(d => d.id)), log = {};
    const cards = (Array.isArray(raw.cards) ? raw.cards : []).filter(c => c && c.id && on.has(c.d)).map(c => { const x = { id: String(c.id), u: +c.u || 0, o: +c.o || 0, d: c.d, f: String(c.f || ''), b: String(c.b || '') }; if (sched(c.s)) x.s = sched(c.s); if (sched(c.r)) x.r = sched(c.r); return x; });
    Object.keys(raw.log || {}).forEach(k => { const v = raw.log[k]; if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) log[k] = [v[0] | 0, v[1] | 0]; });
    return { decks, cards, gone: Object.assign({}, raw.gone), log };
  }
  function merge(a, b) {
    const d = K.mergeRows(a.decks, b.decks, a.gone, b.gone), c = K.mergeRows(a.cards, b.cards, a.gone, b.gone), log = Object.assign({}, a.log);
    Object.keys(b.log).forEach(k => { const x = log[k], y = b.log[k]; log[k] = x ? [Math.max(x[0], y[0]), Math.max(x[1], y[1])] : y; });
    const gone = {}; Object.keys(Object.assign({}, a.gone, b.gone)).forEach(id => { if (d.gone[id] || c.gone[id]) gone[id] = d.gone[id] || c.gone[id]; });
    return { decks: d.rows, cards: c.rows, gone, log };
  }

  const Model = { AGAIN, HARD, GOOD, EASY, grade, span, queue, ahead, parse, clean, merge };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('flashcards.css');
  const ID = 'flashcards';
  const VOICES = [['', 'Off'], ['en-US', 'English'], ['es-ES', 'Spanish'], ['fr-FR', 'French'], ['de-DE', 'German'], ['it-IT', 'Italian'], ['pt-BR', 'Portuguese'], ['nl-NL', 'Dutch'], ['pl-PL', 'Polish'], ['ru-RU', 'Russian'], ['ja-JP', 'Japanese'], ['ko-KR', 'Korean'], ['zh-CN', 'Chinese']];
  const SAMPLE = 'Portugal :: Lisbon\nSpain :: Madrid\nFrance :: Paris\nItaly :: Rome\nGermany :: Berlin\nPoland :: Warsaw\nAustria :: Vienna\nHungary :: Budapest\nGreece :: Athens\nNorway :: Oslo\nSweden :: Stockholm\nFinland :: Helsinki\nDenmark :: Copenhagen\nIreland :: Dublin\nSwitzerland :: Bern\nCzechia :: Prague\nRomania :: Bucharest\nBulgaria :: Sofia\nCroatia :: Zagreb\nIceland :: Reykjavik';
  // **bold**, *italic*, `code` and line breaks
  const rich = s => K.esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(\S.*?)\*(?=$|[\s).,;:!?])/g, '$1<i>$2</i>').replace(/\n/g, '<br>');

  function open() {
    const F = K.panel({
      id: ID, title: '🎴 Flashcards', size: [440, 640], cls: 'fc',
      more: () => (view === 'deck' ? deckMenu() : [{ label: 'New deck', icon: 'plus', run: () => editDeck(null) }, { label: 'Import', icon: 'download', run: () => importInto('') }]),
      help: `<p>Tap a card to turn it. Then say how well you knew it: swipe <b>right</b> if you did, <b>left</b> if not, or use the buttons.</p>
        <p>What you know comes back later and later, what you don’t comes back at once.</p>
        <p>In a note, write cards as <b>front :: back</b>, one a line, and import them here.</p>
        <p><kbd>Space</kbd> turn &nbsp; <kbd>1</kbd> – <kbd>4</kbd> answer &nbsp; <kbd>Z</kbd> undo</p>`,
      helpTitle: 'How it works',
      keys, back: () => { if (view === 'home') return false; show(view === 'study' ? from : 'home'); return true; },
      close: () => hush()
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { if (view !== 'study') show(view); });
    let view = 'home', from = 'home', deckId = '', find = '';
    let S = null;                                           // a sitting: { list, i, flipped, past, right, count }
    const now = () => Date.now(), today = () => K.dayNo(K.dayKey());
    const deck = id => D.state.decks.find(d => d.id === id);

    // ---- what is changed
    function touch(row) { row.u = Math.max(now(), (row.u || 0) + 1); D.save(); }
    // the live copy of a card or deck: what another device or tab sent in the meantime replaced the objects held so far
    const live = (rows, x) => x && rows.find(y => y.id === x.id);
    function addCards(list, id) { let o = D.state.cards.reduce((m, c) => Math.max(m, c.o), 0); const t = now(); list.forEach(x => D.state.cards.push({ id: K.uid(), u: t, o: ++o, d: id, f: x.f, b: x.b })); D.save(); }
    function addDeck(name) { const d = { id: K.uid(), u: now(), o: D.state.decks.reduce((m, x) => Math.max(m, x.o), 0) + 1, name: name || 'Deck', new: 15, both: 0, voice: '' }; D.state.decks.push(d); D.save(); return d; }
    function removeCards(cards, said) {
      const ids = new Set(cards.map(c => c.id)), kept = cards.slice();
      D.state.cards = D.state.cards.filter(c => !ids.has(c.id)); ids.forEach(id => { D.state.gone[id] = now(); }); D.save(); show(view);
      F.snack(said, 'Undo', () => { kept.forEach(c => { delete D.state.gone[c.id]; c.u = now(); D.state.cards.push(c); }); D.state.cards.sort((a, b) => a.o - b.o); D.save(); show(view); });
    }

    // ---- pages
    function show(name) {
      if (view === 'study' && name !== 'study') { S = null; hush(); }
      const was = view === name && F.q('.ck-scroll') ? F.q('.ck-scroll').scrollTop : 0;
      view = name; F.qa('.fc-page').forEach(n => n.remove());
      const page = K.el('div', { class: 'fc-page fc-' + name });
      F.root.prepend(page);
      ({ home, deck: deckPage, study: studyPage })[name](page);
      const sc = page.querySelector('.ck-scroll'); if (sc) sc.scrollTop = was;
    }

    function home(page) {
      const s = D.state, t = today(), q = queue(s, '', t), n = q.due.length + q.fresh.length, known = s.cards.filter(c => c.s && c.s[1] >= 21).length;
      if (!s.decks.length) {
        page.innerHTML = `<div class="ck-empty">${K.icon('layers')}<b>No decks yet</b><div class="fc-start"><button class="ck-b go" data-do="new">${K.icon('plus')}New deck</button><button class="ck-b" data-do="import">${K.icon('download')}Import</button><button class="ck-b bare" data-do="sample">Try a sample: capitals of Europe</button></div></div>`;
      } else {
        const bars = ahead(s, t, 7), most = Math.max(1, ...bars), days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], dow = new Date().getDay();
        page.innerHTML = `
          <div class="ck-stats"><div class="ck-stat"><span class="ck-k">Today</span><b class="ck-v">${K.num(n)}</b></div><div class="ck-stat"><span class="ck-k">Streak</span><b class="ck-v">${K.plural(K.streak(s.log).cur, 'day')}</b></div><div class="ck-stat"><span class="ck-k">Known well</span><b class="ck-v">${K.num(known)}</b></div></div>
          <button class="ck-b go full" data-do="study"${n ? '' : ' disabled'}>${n ? 'Study ' + K.plural(n, 'card') : 'Done for today'}</button>
          <div class="ck-scroll"><div class="ck-list">${s.decks.map(d => { const x = queue(s, d.id, t), due = x.due.length + x.fresh.length, all = s.cards.filter(c => c.d === d.id).length; return `<button class="ck-row" data-deck="${K.esc(d.id)}"><span class="main"><span class="ck-cut fc-name">${K.esc(d.name)}</span><span class="sub">${K.plural(all, 'card')}</span></span>${due ? '<b class="fc-due">' + due + '</b>' : ''}${K.icon('next')}</button>`; }).join('')}</div></div>
          <div class="fc-ahead"><span class="ck-k">Next days</span><div>${bars.map((v, i) => `<i${i ? '' : ' class="on"'}><b>${v || ''}</b><s style="height:${v ? Math.max(3, Math.round(v / most * 34)) : 1}px"></s><u>${days[(dow + i) % 7]}</u></i>`).join('')}</div></div>
          <div class="ck-btns"><button class="ck-b" data-do="new">${K.icon('plus')}New deck</button><button class="ck-b" data-do="import">${K.icon('download')}Import</button></div>`;
      }
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.deck) { deckId = b.dataset.deck; find = ''; show('deck'); }
        else if (b.dataset.do === 'study') study('');
        else if (b.dataset.do === 'new') editDeck(null);
        else if (b.dataset.do === 'import') importInto('');
        else if (b.dataset.do === 'sample') { const d = addDeck('Capitals of Europe'); addCards(parse(SAMPLE), d.id); show('home'); }
      });
    }

    function deckPage(page) {
      const d = deck(deckId); if (!d) { show('home'); return; }
      const s = D.state, t = today(), q = queue(s, d.id, t), n = q.due.length + q.fresh.length, all = s.cards.filter(c => c.d === d.id);
      page.innerHTML = `
        <div class="fc-head"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><b class="ck-h ck-cut">${K.esc(d.name)}</b></div>
        <div class="ck-btns"><button class="ck-b go" data-do="study"${n ? '' : ' disabled'}>${n ? 'Study ' + n : all.length ? 'Done for today' : 'Study'}</button><button class="ck-b" data-do="add">${K.icon('plus')}Card</button></div>
        ${all.length > 7 ? `<input class="ck-in" type="search" placeholder="Find in ${all.length} cards" aria-label="Find" value="${K.esc(find)}">` : ''}
        <div class="ck-scroll"></div>`;
      const box = page.querySelector('.ck-scroll'), field = page.querySelector('input');
      const list = () => {
        const w = find.trim().toLowerCase(), hits = all.filter(c => !w || (c.f + '\n' + c.b).toLowerCase().includes(w));
        box.innerHTML = all.length ? '<div class="ck-list">' + hits.slice(0, 400).map(c => `<button class="ck-row" data-card="${K.esc(c.id)}"><span class="main"><span class="ck-cut">${K.esc(c.f)}</span><span class="sub ck-cut">${K.esc(c.b)}</span></span><span class="fc-when">${!c.s ? 'new' : c.s[0] <= t ? 'due' : span(c.s[0] - t)}</span></button>`).join('') + '</div>' + (hits.length ? '' : '<p class="ck-p">Nothing found</p>')
          : `<div class="ck-empty">${K.icon('card')}<b>No cards yet</b><div class="fc-start"><button class="ck-b" data-do="import">${K.icon('download')}Import</button></div></div>`;
      };
      list();
      if (field) field.addEventListener('input', () => { find = field.value; list(); });
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.card) editCard(D.state.cards.find(c => c.id === b.dataset.card), d.id);
        else ({ back: () => show('home'), study: () => study(d.id), add: () => editCard(null, d.id), import: () => importInto(d.id) })[b.dataset.do]();
      });
    }
    function deckMenu() {
      const d = deck(deckId), mine = D.state.cards.filter(c => c.d === deckId);
      return [{ label: 'Deck settings', icon: 'sliders', run: () => editDeck(d) }, { label: 'Import into this deck', icon: 'download', run: () => importInto(d.id) },
        { label: 'Put into the note', icon: 'file', off: !mine.length, run: () => { const e = Cade.editor, at = e.state.selection.main.to, text = '\n' + mine.map(c => c.f.replace(/\n/g, ' ') + ' :: ' + c.b.replace(/\n/g, ' ')).join('\n') + '\n'; e.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } }); K.toast(K.plural(mine.length, 'card') + ' in the note', 'success'); } },
        { label: 'Save as a file', icon: 'upload', off: !mine.length, run: () => K.give(new Blob([mine.map(c => [c.f, c.b].map(x => (/[\t\n"]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x)).join('\t')).join('\n') + '\n'], { type: 'text/tab-separated-values' }), d.name.replace(/[^\w -]+/g, '') + '.tsv') },
        '-', { label: 'Learn from the start again', icon: 'restart', off: !mine.some(c => c.s), run: () => F.confirm({ title: 'Learn ' + d.name + ' from the start?', text: 'All of its cards become new again.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state.cards.forEach(c => { if (c.d === d.id) { delete c.s; delete c.r; c.u = now(); } }); D.save(); show('deck'); }) },
        { label: 'Delete deck', icon: 'trash', danger: true, run: () => F.confirm({ title: 'Delete ' + d.name + '?', text: K.plural(mine.length, 'card') + ' go with it.', ok: 'Delete', no: true }).then(y => { if (!y) return; const t = now(); D.state.decks = D.state.decks.filter(x => x.id !== d.id); D.state.gone[d.id] = t; D.state.cards = D.state.cards.filter(c => c.d !== d.id); D.save(); show('home'); }) }];
    }

    // ---- forms
    function editDeck(d) {
      const nw = K.stepper({ value: d ? d.new : 15, min: 0, max: 200, step: 5, label: 'New cards a day' }), both = K.toggle({ label: 'Ask both ways', value: d && d.both });
      const node = K.el('div', { class: 'fc-form' }, [K.el('label', { class: 'ck-field', html: '<span class="ck-k">Name</span><input class="ck-in" maxlength="80" value="' + K.esc(d ? d.name : '') + '">' }), K.el('div', { class: 'fc-line' }, [K.el('span', {}, 'New cards a day'), nw]), both, K.el('label', { class: 'fc-line', html: '<span>Read the front aloud</span><select class="ck-in">' + VOICES.map(v => '<option value="' + v[0] + '"' + (d && d.voice === v[0] ? ' selected' : '') + '>' + v[1] + '</option>').join('') + '</select>' })]);
      const sh = F.sheet({ title: d ? 'Deck settings' : 'New deck', node, buttons: [{ label: 'Cancel' }, { label: d ? 'Save' : 'Create', go: true, run() {
        const name = sh.q('input').value.trim(); if (!name) { sh.q('input').focus(); return false; }
        const x = d ? live(D.state.decks, d) : addDeck(name); if (!x) return;
        Object.assign(x, { name, new: nw.value, both: both.getAttribute('aria-checked') === 'true' ? 1 : 0, voice: sh.q('select').value }); touch(x);
        if (d) show(view); else { deckId = x.id; find = ''; show('deck'); }
      } }] });
      if (!d) sh.q('input').focus();
    }
    function editCard(c, id) {
      const field = (k, name, v) => '<label class="ck-field"><span class="ck-k">' + name + '</span><textarea class="ck-in" rows="3" data-f="' + k + '">' + K.esc(v) + '</textarea></label>';
      const put = () => { const f = sh.q('[data-f="f"]').value.trim(), b = sh.q('[data-f="b"]').value.trim(); if (!f || !b) { sh.q('[data-f="' + (f ? 'b' : 'f') + '"]').focus(); return false; } if (c) { const n = live(D.state.cards, c); if (!n) return true; n.f = c.f = f; n.b = c.b = b; touch(n); } else addCards([{ f, b }], id); return true; };
      const again = () => { if (view === 'study') drawCard(); else show(view); };
      const sh = F.sheet({ title: c ? 'Card' : 'New card', html: field('f', 'Front', c ? c.f : '') + field('b', 'Back', c ? c.b : ''), buttons: c ? [{ label: 'Delete', no: true, run: () => { if (view === 'study') drop(c); removeCards([c], 'Card deleted'); } }, { label: 'Save', go: true, run: () => { if (!put()) return false; again(); } }]
        : [{ label: 'Done', run: () => { if (sh.q('[data-f="f"]').value.trim() && !put()) return false; show(view); } }, { label: 'Add another', go: true, run: () => { if (put()) { sh.qa('textarea').forEach(x => { x.value = ''; }); sh.q('textarea').focus(); F.flash('Added', 700); show(view); } return false; } }] });
      if (!c) sh.q('textarea').focus();
    }
    function importInto(id) {
      const e = Cade.editor, sel = e.state.selection.main, picked = e.state.sliceDoc(sel.from, sel.to), all = e.state.doc.length < 400000 ? e.state.doc.toString() : '';
      const own = picked.trim() ? parse(picked) : parse(all, true), text = own.map(x => x.f.replace(/\n/g, ' ') + ' :: ' + x.b.replace(/\n/g, ' ')).join('\n');
      const name = (/^\s*#+\s*(.+)$/m.exec(all) || [])[1] || 'Imported';
      const sh = F.sheet({ title: 'Import', full: true, html: `
        <textarea class="ck-in fc-paste" placeholder="Paste cards here, one a line:&#10;front :: back" aria-label="Cards">${K.esc(text)}</textarea>
        <div class="ck-btns"><button class="ck-b" data-x="file">${K.icon('folder')}Open a file</button><button class="ck-b" data-x="paste">${K.icon('copy')}Paste</button></div>
        <label class="ck-field"><span class="ck-k">Into</span><select class="ck-in"><option value="">New deck: ${K.esc(name.slice(0, 40))}</option>${D.state.decks.map(d => `<option value="${K.esc(d.id)}"${d.id === id ? ' selected' : ''}>${K.esc(d.name)}</option>`).join('')}</select></label>
        <div class="fc-count"></div>`, buttons: [{ label: 'Cancel' }, { label: 'Import', go: true, run() {
        const got = parse(field.value); if (!got.length) return false;
        const to = sh.q('select').value || addDeck(name.trim().slice(0, 80)).id, there = new Map(D.state.cards.filter(c => c.d === to).map(c => [c.f.trim().toLowerCase(), c]));
        let fresh = [], changed = 0;
        got.forEach(x => { const c = there.get(x.f.toLowerCase()); if (!c) { fresh.push(x); there.set(x.f.toLowerCase(), x); } else if (c.id && c.b !== x.b) { c.b = x.b; c.u = now(); changed++; } });
        addCards(fresh, to); deckId = to; find = ''; show('deck');
        F.flash(fresh.length ? K.plural(fresh.length, 'new card') + (changed ? ', ' + changed + ' changed' : '') : changed ? K.plural(changed, 'card') + ' changed' : 'Nothing new');
      } }] });
      const field = sh.q('textarea'), count = () => { const got = parse(field.value); sh.q('.fc-count').innerHTML = got.length ? '<b>' + K.plural(got.length, 'card') + '</b><span class="ck-cut">' + K.esc(got[0].f) + ' → ' + K.esc(got[0].b) + '</span>' : ''; sh.go.disabled = !got.length; };
      field.addEventListener('input', count); count();
      sh.q('[data-x="file"]').onclick = () => K.pick({ accept: '.txt,.tsv,.csv,.md,text/*' }).then(f => f[0] && f[0].text()).then(t => { if (t != null) { field.value = t; count(); } });
      sh.q('[data-x="paste"]').onclick = () => navigator.clipboard.readText().then(t => { field.value = t; count(); }, () => field.focus());
    }

    // ---- a sitting
    function study(id) {
      const q = queue(D.state, id, today()), r = K.rng(now()), due = r.shuffle(q.due.slice(0, 200)), list = [];
      const every = Math.max(1, Math.floor(due.length / (q.fresh.length + 1)));          // new ones in between
      due.forEach((x, i) => { list.push(x); if (i % every === every - 1 && q.fresh.length) list.push(q.fresh.shift()); });
      list.push(...q.fresh);
      if (!list.length) return;
      from = view; if (id) deckId = id;
      S = { list, flipped: false, past: [], right: 0, count: 0, t0: now() };
      show('study');
    }
    function studyPage(page) {
      if (!S) { show('home'); return; }
      page.innerHTML = `
        <div class="fc-head"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><div class="fc-bar"><i></i></div><b class="fc-left"></b><button class="ck-b bare sq" data-do="undo" aria-label="Undo">${K.icon('undo')}</button><button class="ck-b bare sq" data-do="edit" aria-label="Edit card">${K.icon('edit')}</button></div>
        <div class="fc-stage ck-hold"><div class="fc-card"><div class="fc-face front"><div></div></div><div class="fc-face back"><div></div></div><span class="fc-stamp l">Again</span><span class="fc-stamp r">Good</span></div></div>
        <div class="fc-foot"></div>`;
      page.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) answer(+b.dataset.g); else ({ back: () => show(from), ok: () => show(from), undo, edit: () => editCard(S.list[0].c, S.list[0].c.d), flip: () => flip(), say: () => speak(true) })[b.dataset.do](); });
      const card = page.querySelector('.fc-card'), stage = page.querySelector('.fc-stage');
      F.off(K.drag(stage, {
        down: (p, e) => !e.target.closest('button'),
        move(p) { if (!S || !S.flipped || !p.moved) return; const k = K.clamp(p.dx / 110, -1, 1); card.style.transition = 'none'; card.style.transform = `translate(${p.dx}px, ${p.dy * 0.25}px) rotate(${p.dx / 26}deg)`; card.style.setProperty('--l', Math.max(0, -k)); card.style.setProperty('--r', Math.max(0, k)); },
        up(p) {
          if (!S) return;
          if (!p.moved) { flip(); return; }
          card.style.transition = '';
          const far = Math.abs(p.dx) > 90 || Math.abs(p.vx) > 700 && Math.abs(p.dx) > 30;
          if (S.flipped && far) { const g = p.dx > 0 ? GOOD : AGAIN; card.style.transform = `translate(${Math.sign(p.dx) * F.w}px, 20px) rotate(${Math.sign(p.dx) * 18}deg)`; F.later(() => answer(g), K.still() ? 0 : 130); } else { card.style.transform = ''; card.style.setProperty('--l', 0); card.style.setProperty('--r', 0); }
        }
      }));
      drawCard();
    }
    function drawCard(turned) {
      if (!S) return;
      const x = S.list[0];
      if (!x) { finish(); return; }
      const card = F.q('.fc-card'), d = deck(x.c.d) || {}, a = x.r ? x.c.b : x.c.f, b = x.r ? x.c.f : x.c.b, size = t => (t.length > 260 ? 's' : t.length > 90 ? 'm' : t.length > 24 ? 'l' : 'xl');
      if (!turned) { card.classList.remove('fresh'); card.classList.add('swap'); }            // another card: it must not turn over with its answer on it
      card.style.cssText = ''; card.classList.toggle('turned', S.flipped);
      const face = (sel, t, extra) => { const n = F.q('.fc-face.' + sel); n.dataset.size = size(t); n.firstElementChild.innerHTML = (extra || '') + rich(t); };
      face('front', a); face('back', b, '<small>' + rich(a) + '</small>');
      const total = S.count + S.list.length;
      F.q('.fc-bar i').style.width = (S.count / total * 100) + '%'; F.q('.fc-left').textContent = S.list.length; F.q('[data-do="undo"]').disabled = !S.past.length;
      const s = x.r ? x.c.r : x.c.s, t = today(), names = ['Again', 'Hard', 'Good', 'Easy'];
      F.q('.fc-foot').innerHTML = S.flipped ? names.map((n, g) => { const r = grade(s, g, t, x.c.id); return `<button class="ck-tool g${g}" data-g="${g}">${n}<small>${r.soon ? 'today' : span(r.s[1])}</small></button>`; }).join('') : `${d.voice && !x.r ? `<button class="ck-b sq" data-do="say" aria-label="Read aloud">${K.icon('sound')}</button>` : ''}<button class="ck-b go full" data-do="flip">Show answer</button>`;
      if (!turned) { void card.offsetWidth; card.classList.remove('swap'); card.classList.add('fresh'); }
      F.say(S.flipped ? 'Answer: ' + b : a);
      if (!S.flipped) speak(false);
    }
    function flip() { if (!S || !S.list[0]) return; S.flipped = !S.flipped; hush(); drawCard(true); }
    function answer(g) {
      if (!S || !S.list[0] || !S.flipped) return;
      const x = S.list.shift(), c = live(D.state.cards, x.c);
      if (!c) { S.flipped = false; drawCard(); return; }
      x.c = c;
      const key = x.r ? 'r' : 's', was = x.c[key], res = grade(was, g, today(), x.c.id), day = K.dayKey(), log = D.state.log[day] = D.state.log[day] || [0, 0];
      S.past.push({ x, key, was, g, soon: res.soon, list: S.list.slice() });
      x.c[key] = res.s; log[0]++; if (g > AGAIN) log[1]++;
      if (res.soon) S.list.splice(Math.min(res.soon, S.list.length), 0, x); else S.count++;
      if (g > AGAIN) S.right++;
      S.flipped = false; F.buzz(8); touch(x.c); drawCard();
    }
    function undo() {
      const p = S && S.past.pop(); if (!p) return;
      const log = D.state.log[K.dayKey()]; if (log) { log[0]--; if (p.g > AGAIN) log[1]--; }
      p.x.c = live(D.state.cards, p.x.c) || p.x.c;
      if (p.was) p.x.c[p.key] = p.was; else delete p.x.c[p.key];
      S.list = [p.x].concat(p.list); if (!p.soon) S.count--; if (p.g > AGAIN) S.right--;
      S.flipped = true; touch(p.x.c);
      if (!F.q('.fc-card')) show('study'); else drawCard();
    }
    function drop(c) { S.list = S.list.filter(x => x.c.id !== c.id); S.past = S.past.filter(p => p.x.c.id !== c.id); S.flipped = false; }
    function finish() {
      const n = S.past.length, right = S.right; hush();
      if (!n) { show(from); return; }
      const page = F.q('.fc-page'); page.innerHTML = `<div class="ck-empty">${K.icon('check')}<b>Done for now</b><div class="ck-stats"><div class="ck-stat"><span class="ck-k">Answers</span><b class="ck-v">${n}</b></div><div class="ck-stat"><span class="ck-k">Known</span><b class="ck-v">${Math.round(right / n * 100)} %</b></div><div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v">${K.clock(now() - S.t0)}</b></div></div><div class="fc-start"><button class="ck-b go" data-do="ok">Back to the decks</button><button class="ck-b bare" data-do="undo">Undo the last answer</button></div></div>`;
      K.daily(ID, K.plural(n, 'answer'));
    }

    // ---- reading aloud
    function speak(asked) {
      const x = S && S.list[0], d = x && deck(x.c.d);
      if (!x || !d || !d.voice || x.r || !window.speechSynthesis) return;
      hush();
      try { const u = new SpeechSynthesisUtterance(x.c.f.replace(/[*`]/g, '')); u.lang = d.voice; u.rate = asked ? 0.85 : 0.95; speechSynthesis.speak(u); } catch (e) {}
    }
    function hush() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

    function keys(k) {
      if (view !== 'study' || !S) { if (k === 'n' && view === 'deck') { editCard(null, deckId); return true; } return false; }
      if (k === ' ' || k === 'Enter' || k === 'ArrowUp' || k === 'ArrowDown') { if (S.flipped && (k === ' ' || k === 'Enter')) answer(GOOD); else flip(); return true; }
      if (/^[1-4]$/.test(k)) { if (S.flipped) answer(+k - 1); else flip(); return true; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { if (S.flipped) answer(k === 'ArrowLeft' ? AGAIN : GOOD); else flip(); return true; }
      if (k === 'z' || k === 'undo') { undo(); return true; }
      if (k === 'e') { if (S.list[0]) editCard(S.list[0].c, S.list[0].c.d); return true; }
      return false;
    }
    F.peek = () => ({ view, S, state: D.state });            // for tests
    show('home');
  }

  Cade.registerWidget({
    name: 'Flashcards',
    description: 'Decks that come back at the right time — typed in, pasted or taken from your notes',
    icon: '🎴',
    tags: 'study,learn,spaced repetition,anki,cards,deck,memory,vocabulary,language,quiz,school,exam',
    open
  });
})();
