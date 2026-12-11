/* Cade.txt — the Settings dialog (categories, search, Hotkeys, Macros, Backup).
 * Built on CadeDialog (assets/cade-dialog.js) and CadeKeymap (txt/core/keymap.js).
 * Loaded on first open by window.openSettings(tab); txt.html calls
 * CadeSettingsUI.refresh() whenever a setting is registered or changed. */
(function () {
  'use strict';
  if (window.CadeSettingsUI) return;
  var D = window.CadeDialog, K = window.CadeKeymap, h = D.h, esc = D.esc, ui = D.ui;

  // ================================================================== categories + metadata
  var CATS = [
    { id: 'appearance', label: 'Appearance', icon: '🎨', intro: '<b>Look and feel.</b> Theme, type, spacing and what sits around the page.' },
    { id: 'editor', label: 'Editor', icon: '✎', intro: '<b>How the document behaves</b> while you type: wrapping, gutters, spelling, tags.' },
    { id: 'typing', label: 'Markdown & typing', icon: 'M↓', intro: '<b>Formatting and inline helpers</b> — markdown rendering, tokens and the B/I/U buttons.' },
    { id: 'behavior', label: 'Behavior', icon: '⟲', intro: '<b>App behavior</b> — notifications, confirmations and widget habits.' },
    { id: 'rooms', label: 'Rooms & sidebar', icon: '▤', intro: '<b>Rooms, the sidebar and the clip inbox.</b>' },
    { id: 'mobile', label: 'Mobile', icon: '📱', intro: '<b>Phone and tablet</b> toolbars and buttons.' },
    { id: 'storage', label: 'Storage & snapshots', icon: '🗄', intro: '<b>What this device keeps.</b> Rooms always stay on the server.' },
    { id: 'devices', label: 'Devices & sync', icon: '⇅', intro: '<b>Links between your devices</b> — remote control, clipboard feed, Beam.' },
    { id: 'plugins', label: 'Editor plugins', icon: '🧩', intro: '<b>Optional editor add-ons.</b> Each loads only while it’s on.' }
  ];
  // key → [category, group, extra search tags]
  var META = {
    'appearance.darkMode': ['appearance', 'Theme', 'night light theme colors black'],
    'appearance.accent': ['appearance', 'Theme', 'color colour brand highlight teal tint'],
    'appearance.reduceMotion': ['appearance', 'Theme', 'animation transitions accessibility'],
    'appearance.editorFont': ['appearance', 'Typography', 'typeface font family mono serif sans'],
    'appearance.editorFontSize': ['appearance', 'Typography', 'text size zoom bigger smaller px'],
    'appearance.editorLineHeight': ['appearance', 'Typography', 'leading spacing line height'],
    'appearance.editorHPad': ['appearance', 'Layout', 'margin padding gutter width'],
    'appearance.readingWidth': ['appearance', 'Layout', 'max width column measure center narrow'],
    'appearance.activeLine': ['appearance', 'Layout', 'current line highlight cursor row'],
    'widgets.clock': ['appearance', 'Footer', 'time clock watch status bar'],
    'widgets.clockTz': ['appearance', 'Footer', 'time zone world clock utc'],
    'editor.wrapMode': ['editor', 'Layout', 'wrap soft hard horizontal scroll'],
    'editor.lineNumbers': ['editor', 'Gutter', 'numbers gutter line count'],
    'editor.spellcheck': ['editor', 'Spelling', 'spell check dictionary typo'],
    'editor.tagSentinel': ['editor', 'Tags', 'tag hashtag yen symbol'],
    'editor.markdownStyling': ['typing', 'Markdown', 'markdown render style headings bold'],
    'editor.styleFlavor': ['typing', 'Formatting', 'bold italic underline unicode fancy'],
    'behavior.injections': ['typing', 'Inline tokens', 'plugins tokens date time autocomplete expansion'],
    'inlineMath.mode': ['typing', 'Inline tokens', 'math calculator ghost result'],
    'behavior.toastDuration': ['behavior', 'Notifications', 'toast message popup duration time'],
    'behavior.scriptToasts': ['behavior', 'Notifications', 'toast ran script confirmation message'],
    'hotkeys.macroToasts': ['behavior', 'Notifications', 'macro toast announce hotkey'],
    'behavior.confirmClear': ['behavior', 'Safety', 'clear editor confirm ask delete wipe'],
    'widgets.timerFlashUntilAck': ['behavior', 'Timer', 'timer alarm flash'],
    'widgets.timerMinimizeOnClose': ['behavior', 'Timer', 'timer minimize footer chip'],
    'behavior.roomSort': ['rooms', 'Rooms', 'order sort tabs alphabetical modified'],
    'behavior.tempRoomTtl': ['rooms', 'Rooms', 'temporary temp room delete expire lifetime'],
    'sidebar.nested': ['rooms', 'Sidebar', 'workspaces nest tree indent'],
    'sidebar.events': ['rooms', 'Sidebar', 'calendar events upcoming agenda'],
    'capture.inbox': ['rooms', 'Clip inbox', 'clip share sheet bookmarklet inbox'],
    'capture.listView': ['rooms', 'Clip inbox', 'links list inbox view'],
    'mobile.mdToolbar': ['mobile', 'Toolbar', 'phone markdown buttons'],
    'mobile.mdButtons': ['mobile', 'Toolbar', 'phone buttons list customize'],
    'mobile.shareBtn': ['mobile', 'Toolbar', 'phone share button floating'],
    'storage.offloadDays': ['storage', 'This device', 'offload idle space localstorage quota'],
    'storage.syncOnlyAll': ['storage', 'This device', 'server only memory no cache privacy'],
    'snapshots.maxAgeDays': ['storage', 'Snapshots', 'history backup versions retention'],
    'clipfeed.chip': ['devices', 'Clipboard feed', 'copy paste devices popup']
  };
  var GROUP_ORDER = ['Theme', 'Typography', 'Layout', 'Gutter', 'Spelling', 'Tags', 'Markdown', 'Formatting', 'Inline tokens', 'Notifications', 'Safety', 'Rooms', 'Sidebar', 'Clip inbox', 'Toolbar', 'This device', 'Snapshots', 'Footer', 'General'];
  var SECTION_TO_CAT = { appearance: 'appearance', editor: 'editor', behavior: 'behavior', storage: 'storage', devices: 'devices', plugins: 'plugins', mobile: 'mobile' };
  function placement(def) {
    var m = META[def.key];
    if (m) return { cat: m[0], group: m[1], tags: m[2] };
    if (/^plugins\./.test(def.key)) {
      var sec = def.section || 'Editor';
      return { cat: sec === 'Devices' ? 'devices' : 'plugins', group: sec === 'Devices' ? 'Device links' : sec === 'Behavior' ? 'Workflow' : 'Add-ons', tags: 'plugin addon extension ' + (def.label || '') };
    }
    var s = String(def.section || 'Other');
    return { cat: SECTION_TO_CAT[s.toLowerCase()] || 'x:' + s, group: def.group || '', tags: def.tags || '' };
  }
  function defs() { try { return window.Settings.list(); } catch (e) { return []; } }
  function placed() {
    return defs().filter(function (d) { return !d.hidden; }).map(function (d) { var p = placement(d); return { def: d, cat: p.cat, group: p.group, tags: (p.tags || '') + ' ' + (d.tags || '') }; });
  }
  function catList() {
    var rows = placed(), have = {}, extra = [];
    rows.forEach(function (r) { have[r.cat] = (have[r.cat] || 0) + 1; });
    var cats = CATS.filter(function (c) { return have[c.id]; }).map(function (c) { return Object.assign({}, c, { count: have[c.id] }); });
    Object.keys(have).forEach(function (id) { if (id.indexOf('x:') === 0) extra.push({ id: id, label: id.slice(2), icon: '•', count: have[id] }); });
    return cats.concat(extra);
  }
  function catLabel(id) { var c = CATS.filter(function (x) { return x.id === id; })[0]; return c ? c.label : String(id).replace(/^x:/, ''); }

  // ================================================================== setting rows
  function isDefault(def) {
    if (typeof def.getState === 'function') return true;
    try { return String(window.Settings.get(def.key)) === String(def.default); } catch (e) { return true; }
  }
  function settingControl(def, rowEl) {
    var S = window.Settings, cur = S.get(def.key);
    var set = function (v) { S.set(def.key, v, true); syncResetBtn(); };
    var ctl;
    switch (def.type) {
      case 'toggle': ctl = ui.toggle(cur, set, { label: def.label }); break;
      case 'select': {
        var opts = def.options || [];
        var totalLen = opts.reduce(function (n, o) { return n + String(o.label).length; }, 0);
        ctl = (opts.length <= 4 && totalLen <= 34) ? ui.segmented(cur, opts, set, { label: def.label }) : ui.select(cur, opts, set, { label: def.label });
        break;
      }
      case 'number': ctl = ui.number(cur, set, { min: def.min, max: def.max, step: def.step, label: def.label }); break;
      case 'range': ctl = ui.range(cur, set, { min: def.min, max: def.max, step: def.step, label: def.label, format: def.format || function (v) { return v + (def.unit || ''); } }); break;
      case 'color': ctl = ui.color(cur || def.placeholder || '#0f9598', function (v) { set(v); }, { clearable: true, label: def.label }); break;
      default: ctl = ui.text(cur, set, { label: def.label, placeholder: def.placeholder || '', width: def.width || 220 });
    }
    var rb = ui.iconButton('↺', 'Reset to default', function () {
      S.set(def.key, def.default, true);
      var fresh = renderSettingRow({ def: def });
      rowEl.replaceWith(fresh);
    }, 'cd-round');
    function syncResetBtn() { rb.style.visibility = isDefault(def) ? 'hidden' : ''; }
    syncResetBtn();
    return [ctl, rb];
  }
  function renderSettingRow(r, hits) {
    var def = r.def;
    var labelHtml = hits && hits[0] ? D.fuzzy.mark(def.label, hits[0]) : esc(def.label);
    var tags = [];
    if (/^plugins\./.test(def.key)) tags.push({ text: 'PLUGIN', fam: 'info' });
    if (def.beta) tags.push({ text: 'BETA', fam: 'caut' });
    if (def.isNew) tags.push({ text: 'NEW', fam: 'vio' });
    var row = D.row({ key: def.key, labelHtml: labelHtml, hint: def.hint || '', tags: tags, control: [] });
    var ctlBox = row.querySelector('.cd-row-ctl');
    settingControl(def, row).forEach(function (c) { ctlBox.appendChild(c); });
    if (def.type === 'text' && (def.width || 0) > 260) row.classList.add('cd-stack');
    return row;
  }
  function renderCategory(body, catId) {
    var c = CATS.filter(function (x) { return x.id === catId; })[0];
    if (c && c.intro) body.appendChild(h('p', { class: 'cd-intro', html: c.intro }));
    var rows = placed().filter(function (r) { return r.cat === catId; });
    var groups = [], by = {};
    rows.forEach(function (r) { var g = r.group || 'General'; if (!by[g]) { by[g] = []; groups.push(g); } by[g].push(r); });
    var rank = function (g) { var i = GROUP_ORDER.indexOf(g); return i < 0 ? 99 : i; };
    groups.sort(function (a, b) { return rank(a) - rank(b); });
    groups.forEach(function (g) {
      var sec = D.section(g);
      by[g].forEach(function (r) { sec.body.appendChild(renderSettingRow(r)); });
      body.appendChild(sec);
    });
    if (catId === 'plugins') body.appendChild(h('p', { class: 'cd-row-hint', text: 'Widget-specific options (games, tools, panels) live in Widget preferences.' }));
  }

  // ================================================================== keys + conflict flow
  function keycapFor(ref, keys, o) {
    o = o || {};
    var cap = ui.keycap(keys, function (combo) { return assignFlow(ref, combo); }, { fromEvent: K.fromEvent, format: K.fmt, label: o.label, emptyText: o.emptyText || 'Not set' });
    var ov = K.overlaps()[K.canonical(keys)];
    if (ov) {
      cap.setAttribute('data-ov', '1');
      cap.style.setProperty('--ov', ov.color);
      cap.setAttribute('data-cd-tip', 'Shared hotkey — pressing ' + K.fmtText(keys) + ' runs all of:\n' + ov.entries.map(function (e) { return '• ' + e.label; }).join('\n'));
    } else cap.setAttribute('data-cd-tip', 'Click, then press a key combo · Esc cancels · Backspace clears');
    return cap;
  }
  function assignFlow(ref, combo) {
    if (!combo) { K.assignKeys(ref, ''); later(); return Promise.resolve(true); }
    var conf = K.conflictsFor(combo, ref);
    if (!conf.length) { K.assignKeys(ref, combo); later(); return Promise.resolve(true); }
    var reservedOnly = conf.every(function (c) { return c.kind === 'reserved'; });
    var list = '<ul style="margin:6px 0 10px;padding-left:18px">' + conf.map(function (c) { return '<li><b>' + esc(c.label) + '</b>' + (c.kind === 'builtin' ? ' <span class="cd-tag">BUILT-IN</span>' : c.kind === 'reserved' ? ' <span class="cd-tag">FIXED</span>' : '') + '</li>'; }).join('') + '</ul>';
    var html = '<p><kbd style="font-weight:700">' + esc(K.fmtText(combo)) + '</kbd> is already used by:</p>' + list +
      (reservedOnly ? '<p>Your hotkey will take precedence over the fixed shortcut.</p>'
        : '<p><b>Keep both</b> — pressing it runs every one, in list order (marked with a shared color). <b>Replace</b> — the other ' + (conf.length > 1 ? 'entries lose this hotkey and stay' : 'entry loses this hotkey and stays') + ' listed, unbound.</p>');
    var buttons = reservedOnly
      ? [{ label: 'Cancel', value: null, kind: 'ghost' }, { label: 'Use anyway', value: 'keep', kind: 'primary' }]
      : [{ label: 'Cancel', value: null, kind: 'ghost', left: true }, { label: 'Keep both', value: 'keep' }, { label: 'Replace', value: 'replace', kind: 'primary' }];
    return D.confirm({ title: 'Hotkey already in use', icon: '⌨', html: html, buttons: buttons, width: 460 }).then(function (choice) {
      if (!choice) return false;
      K.assignKeys(ref, combo, choice);
      later();
      return true;
    });
  }
  var laterT = 0;
  function later() { cancelAnimationFrame(laterT); laterT = requestAnimationFrame(function () { refreshBadges(); if (dlg && dlg.isOpen && !query) dlg.refresh(); else if (dlg && query) renderSearch(); }); }

  // ================================================================== step editor (shared by hotkeys + macros)
  function stepChoices() {
    var items = [];
    K.ACTIONS.forEach(function (a) { items.push({ value: 'action:' + a.id, label: a.label, icon: a.icon, group: 'Commands · ' + a.group, keywords: (a.desc || '') + ' command ' + a.id }); });
    K.commandRows().forEach(function (s) { items.push({ value: 'cmd:' + s.name, label: s.name, icon: s.icon || '▶', desc: s.description || '', group: s.__widget ? 'Widgets' : 'Scripts', keywords: s.tags || '' }); });
    K.macros().forEach(function (m) { items.push({ value: 'macro:' + m.id, label: m.name, icon: esc(m.icon || '⚡'), desc: m.desc || 'Conditional macro', group: 'Macros', accent: 'vio', keywords: 'macro' }); });
    ['wait', 'insert', 'wrap', 'linePrefix', 'replace', 'copy', 'url', 'room', 'toast', 'flag', 'counter', 'stop'].forEach(function (t) {
      var T = K.STEP_TYPES[t];
      items.push({ value: 'step:' + t, label: T.label, icon: T.icon, group: 'Flow & text', keywords: t + (t === 'wait' ? ' delay pause sleep ms' : '') });
    });
    return items;
  }
  function makeStep(value) {
    var i = value.indexOf(':'), kind = value.slice(0, i), arg = value.slice(i + 1);
    if (kind === 'action') return { t: 'action', id: arg };
    if (kind === 'cmd') return { t: 'cmd', name: arg };
    if (kind === 'macro') return { t: 'macro', id: arg };
    var s = { t: arg };
    (K.STEP_TYPES[arg].fields || []).forEach(function (f) { if (f.def !== undefined) s[f.k] = f.def; });
    return s;
  }
  function pickStep(anchor) { return D.combo(anchor, { items: stepChoices(), placeholder: 'Search commands, scripts, widgets, macros, wait…', width: 380 }); }

  function fieldControl(f, obj, onChange, rerender) {
    var v = obj[f.k];
    var set = function (x) { obj[f.k] = x; onChange(); if (rerender && f.rerender !== false && (f.type === 'select' || f.type === 'cmp')) rerender(); };
    var c;
    switch (f.type) {
      case 'action':
        c = ui.comboSelect(v, K.ACTIONS.map(function (a) { return { value: a.id, label: a.label, icon: a.icon, group: a.group, keywords: a.desc || '' }; }), function (x) { obj[f.k] = x; onChange(); rerender && rerender(); }, { width: 340 }); break;
      case 'cmd':
        c = ui.comboSelect(v, function () { return K.commandRows().map(function (s) { return { value: s.name, label: s.name, icon: s.icon || '▶', desc: s.description || '', group: s.__widget ? 'Widgets' : 'Scripts', keywords: s.tags || '' }; }); },
          function (x) { obj[f.k] = x; onChange(); rerender && rerender(); }, { width: 360, placeholder: 'Pick a script…' });
        // comboSelect evaluates the label from a static list: show the current one
        if (v) { var cur = K.findCommand(v); c.querySelector('.cd-sb-l').textContent = v; c.classList.remove('cd-placeholder'); c.querySelector('.cd-opt-ic').innerHTML = cur && cur.icon ? cur.icon : '▶'; }
        break;
      case 'macro':
        c = ui.comboSelect(v, K.macros().map(function (m) { return { value: m.id, label: m.name, icon: esc(m.icon || '⚡'), accent: 'vio', desc: m.desc || '' }; }), function (x) { obj[f.k] = x; onChange(); rerender && rerender(); }, { width: 300, placeholder: 'Pick a macro…' }); break;
      case 'number': {
        var wrap = h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } });
        wrap.appendChild(ui.number(v, set, { min: f.min, max: f.max, step: f.step, width: f.width || 84, live: true }));
        if (f.unit) wrap.appendChild(h('span', { class: 'cd-tag', text: f.unit }));
        c = wrap; break;
      }
      case 'textarea': c = ui.textarea(v, set, { placeholder: f.placeholder || '', rows: 2 }); c.style.minWidth = '220px'; break;
      case 'select': c = ui.select(v, f.options, set); break;
      case 'cmp': c = ui.select(v, K.CMP, set); c.style.width = '86px'; break;
      case 'bool': {
        c = h('button', { type: 'button', class: 'cd-btn cd-sm' + (v ? ' cd-primary' : ' cd-ghost'), text: f.label || 'On', 'data-cd-tip': f.tip || null, 'aria-pressed': String(!!v) });
        c.addEventListener('click', function () { obj[f.k] = !obj[f.k]; c.className = 'cd-btn cd-sm' + (obj[f.k] ? ' cd-primary' : ' cd-ghost'); c.setAttribute('aria-pressed', String(!!obj[f.k])); onChange(); });
        break;
      }
      case 'time': c = h('input', { type: 'time', class: 'cd-input', value: v || '' }); c.addEventListener('change', function () { set(c.value); }); break;
      case 'date': c = h('input', { type: 'date', class: 'cd-input', value: v || '' }); c.addEventListener('change', function () { set(c.value); }); break;
      case 'multi': {
        c = h('span', { class: 'cd-seg', style: { gridAutoColumns: 'auto' } });
        var arr = (v || []).map(Number);
        f.options.forEach(function (o) {
          var b = h('button', { type: 'button', 'aria-pressed': String(arr.indexOf(Number(o.value)) >= 0), text: o.label });
          b.addEventListener('click', function () {
            var cur2 = (obj[f.k] || []).map(Number), n = Number(o.value), i = cur2.indexOf(n);
            if (i >= 0) cur2.splice(i, 1); else cur2.push(n);
            obj[f.k] = cur2; b.setAttribute('aria-pressed', String(i < 0)); onChange();
          });
          c.appendChild(b);
        });
        break;
      }
      case 'workspace': {
        var ws = []; try { ws = workspaces.map(function (w) { return { value: w.id, label: w.name }; }); } catch (e) {}
        if (!ws.length) ws = [{ value: '', label: '(no workspaces)' }];
        c = ui.select(v, ws, set); break;
      }
      case 'room': {
        var rs = []; try { rs = rooms.slice().sort().map(function (r) { return { value: r, label: r, icon: '▤' }; }); } catch (e) {}
        c = ui.comboSelect(v, rs, function (x) { obj[f.k] = x; onChange(); rerender && rerender(); }, { width: 260, placeholder: 'Pick a room…' });
        if (v && !rs.some(function (r) { return r.value === v; })) { c.querySelector('.cd-sb-l').textContent = v + ' (missing)'; }
        break;
      }
      case 'flag': case 'counter':
        c = ui.text(v, set, { placeholder: f.type === 'flag' ? 'flag name' : 'counter name', width: 120 }); break;
      default: c = ui.text(v, set, { placeholder: f.placeholder || f.label || '', width: f.width || 150 });
    }
    if (f.label && f.type !== 'bool') {
      var lab = h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, [h('span', { class: 'cd-tag', text: f.label.toUpperCase() }), c]);
      return lab;
    }
    if (f.hint) c.setAttribute('data-cd-tip', f.hint);
    return c;
  }
  function fieldVisible(f, obj) {
    if (f.showIf) for (var k in f.showIf) if (obj[k] !== f.showIf[k]) return false;
    if (f.hideIf) for (var k2 in f.hideIf) { var hv = f.hideIf[k2]; if (Array.isArray(hv) ? hv.indexOf(obj[k2]) >= 0 : obj[k2] === hv) return false; }
    return true;
  }

  function stepsEditor(steps, onChange, o) {
    o = o || {};
    var wrap = h('div', { class: 'ck-steps' });
    var list = h('div', { class: 'ck-steplist' });
    wrap.appendChild(list);
    function paint() {
      list.innerHTML = '';
      if (!steps.length) list.appendChild(h('div', { class: 'ck-none', text: o.emptyText || 'No steps yet — add one below.' }));
      steps.forEach(function (s, i) {
        var T = K.STEP_TYPES[s.t] || { label: s.t, fields: [] };
        var row = h('div', { class: 'ck-step' + (s.t === 'macro' ? ' ck-vio' : '') + (s.t === 'wait' ? ' ck-wait' : ''), 'data-sort': '1' });
        row.appendChild(D.grip());
        row.appendChild(h('span', { class: 'ck-num', text: String(i + 1) }));
        var cmdRow = s.t === 'cmd' ? K.findCommand(s.name) : null;
        // a script's own icon may be trusted SVG markup from its module
        row.appendChild(cmdRow && cmdRow.icon && cmdRow.icon.charAt(0) === '<' ? h('span', { class: 'ck-sic', 'aria-hidden': 'true', html: cmdRow.icon }) : h('span', { class: 'ck-sic', 'aria-hidden': 'true', text: K.stepIcon(s) }));
        var body = h('div', { class: 'ck-sbody' });
        var showType = s.t !== 'action' && s.t !== 'cmd' && s.t !== 'macro';
        if (showType) body.appendChild(h('span', { class: 'ck-stype', text: T.label }));
        (T.fields || []).forEach(function (f) { if (fieldVisible(f, s)) body.appendChild(fieldControl(f, s, onChange, paint)); });
        if (s.t === 'cmd' && s.name && !K.findCommand(s.name)) body.appendChild(h('span', { class: 'cd-chip', 'data-fam': 'neg', text: 'NOT FOUND' }));
        row.appendChild(body);
        row.appendChild(ui.iconButton(D.icons.x, 'Remove step', function () { steps.splice(i, 1); onChange(); paint(); }, 'cd-danger'));
        list.appendChild(row);
      });
    }
    D.sortable(list, { items: '.ck-step', onReorder: function (from, to) { var x = steps.splice(from, 1)[0]; steps.splice(to, 0, x); onChange(); paint(); var g = list.querySelectorAll('.ck-step .cd-grip')[to]; if (g) g.focus(); } });
    var add = h('div', { class: 'ck-addrow' });
    var addBtn = ui.button('+ Add step', null, o.accent === 'vio' ? 'vio sm' : 'sm');
    addBtn.addEventListener('click', function () { pickStep(addBtn).then(function (it) { if (!it) return; steps.push(makeStep(it.value)); onChange(); paint(); }); });
    var waitBtn = ui.button('+ Wait', function () { steps.push({ t: 'wait', ms: 300 }); onChange(); paint(); }, 'ghost sm', 'Add a delay between steps');
    add.appendChild(addBtn); add.appendChild(waitBtn);
    if (o.extra) o.extra.forEach(function (x) { add.appendChild(x); });
    wrap.appendChild(add);
    paint();
    return wrap;
  }

  // ================================================================== Hotkeys tab
  var openBindings = {};
  function renderHotkeys(body) {
    body.appendChild(h('p', { class: 'cd-intro', html: '<b>Click a key box, then press a combo.</b> Esc cancels · Backspace clears. A hotkey can run several steps in order — commands, scripts, widgets, macros and waits. Shared combos get a matching color; hover one to see everything it runs.' }));
    var bar = h('div', { class: 'ck-bar' });
    var newBtn = ui.button('+ New hotkey', null, 'primary');
    newBtn.addEventListener('click', function () {
      pickStep(newBtn).then(function (it) {
        if (!it) return;
        var b = K.addBinding({ steps: [makeStep(it.value)] });
        openBindings[b.id] = true;
        dlg.refresh();
        setTimeout(function () { var cap = dlg.body.querySelector('[data-bid="' + b.id + '"] .cd-keycap'); if (cap) { cap.scrollIntoView({ block: 'center' }); cap.click(); } }, 30);
      });
    });
    bar.appendChild(newBtn);
    bar.appendChild(h('span', { class: 'ck-flex' }));
    var more = ui.button('Import / export ▾', null, 'ghost');
    more.addEventListener('click', function () {
      D.menu(more, [{ label: 'Export hotkeys & macros…', value: 'export', icon: '⤓' }, { label: 'Import from file…', value: 'import', icon: '⤒' }, '-',
        { label: 'Reset built-in hotkeys', value: 'resetB', icon: '↺' }, { label: 'Delete all my hotkeys…', value: 'resetAll', icon: '⌫', danger: true }], { width: 240 }).then(function (v) {
        if (v === 'export') exportKeymap();
        else if (v === 'import') importKeymap();
        else if (v === 'resetB') { K.resetBuiltins(); toast('Built-in hotkeys reset'); dlg.refresh(); }
        else if (v === 'resetAll') D.confirm({ title: 'Reset all hotkeys?', message: 'Every hotkey you added is deleted and the built-ins return to their defaults. Macros are kept.', okLabel: 'Reset', danger: true }).then(function (ok) { if (ok) { K.resetAll(); dlg.refresh(); } });
      });
    });
    bar.appendChild(more);
    body.appendChild(bar);

    // ---- your hotkeys
    var mine = K.bindings();
    var sec = D.section('Your hotkeys · ' + mine.length);
    var list = h('div', { class: 'ck-blist' });
    if (!mine.length) list.appendChild(h('div', { class: 'cd-empty', html: '<b>No custom hotkeys yet</b>Pick something to run with “+ New hotkey” — a script, a command, a macro, or a chain of them.' }));
    mine.forEach(function (b) { list.appendChild(bindingCard(b)); });
    D.sortable(list, { items: '.ck-bind', onReorder: function (from, to) { K.moveBinding(from, to); dlg.refresh(); } });
    sec.body.appendChild(list);
    body.appendChild(sec);

    // ---- built-ins, by group
    var groups = [], by = {};
    K.BUILTIN_IDS.forEach(function (id) { var a = K.ACTION_BY_ID[id]; if (!by[a.group]) { by[a.group] = []; groups.push(a.group); } by[a.group].push(a); });
    groups.forEach(function (g) {
      var s = D.section('Built-in · ' + g);
      by[g].forEach(function (a) { s.body.appendChild(builtinRow(a)); });
      body.appendChild(s);
    });
    var res = D.section('Fixed shortcuts');
    res.body.appendChild(h('div', { class: 'cd-row-hint', style: { padding: '8px 4px' }, html: '<b>Ctrl+1 … Ctrl+9</b> switch to room tabs 1–9. A hotkey of yours on one of these takes precedence.' }));
    body.appendChild(res);
  }
  function builtinRow(a, hits) {
    var keys = K.builtinKeys(a.id);
    var cap = keycapFor('b:' + a.id, keys, { label: a.label });
    var reset = ui.iconButton('↺', 'Restore default (' + (K.fmtText(K.DEFAULT_KEYS[a.id]) || 'none') + ')', function () { K.assignKeys('b:' + a.id, K.DEFAULT_KEYS[a.id] || ''); later(); }, 'cd-round');
    if (K.isBuiltinDefault(a.id)) reset.style.visibility = 'hidden';
    var clear = ui.iconButton(D.icons.x, 'Remove hotkey (keeps the row)', function () { K.assignKeys('b:' + a.id, ''); later(); }, 'cd-round cd-danger');
    if (!keys) clear.style.visibility = 'hidden';
    var r = D.row({ key: 'hk:' + a.id, labelHtml: '<span class="ck-aic">' + esc(a.icon) + '</span>' + (hits && hits[0] ? D.fuzzy.mark(a.label, hits[0]) : esc(a.label)), hint: a.desc || '', control: [cap, reset, clear] });
    return r;
  }
  function bindingCard(b) {
    var card = h('div', { class: 'ck-bind' + (b.enabled === false ? ' ck-off' : '') + (openBindings[b.id] ? ' ck-open' : ''), 'data-bid': b.id });
    var top = h('div', { class: 'ck-btop' });
    top.appendChild(D.grip());
    top.appendChild(keycapFor('u:' + b.id, b.keys, { label: K.bindingName(b) }));
    var nameBox = h('button', { type: 'button', class: 'ck-bname', 'aria-expanded': String(!!openBindings[b.id]) });
    nameBox.appendChild(h('span', { class: 'ck-bn', text: K.bindingName(b) }));
    var chips = h('span', { class: 'ck-bchips' });
    (b.steps || []).slice(0, 6).forEach(function (s) {
      chips.appendChild(h('span', { class: 'cd-chip', 'data-fam': s.t === 'macro' ? 'vio' : s.t === 'wait' ? 'neutral' : s.t === 'action' ? 'info' : 'pos', text: (K.stepIcon(s) + ' ' + K.stepSummary(s)).slice(0, 34) }));
    });
    if ((b.steps || []).length > 6) chips.appendChild(h('span', { class: 'cd-tag', text: '+' + (b.steps.length - 6) }));
    nameBox.appendChild(chips);
    nameBox.addEventListener('click', function () { openBindings[b.id] = !openBindings[b.id]; card.classList.toggle('ck-open'); nameBox.setAttribute('aria-expanded', String(!!openBindings[b.id])); });
    top.appendChild(nameBox);
    top.appendChild(ui.toggle(b.enabled !== false, function (v) { K.updateBinding(b.id, { enabled: v }); card.classList.toggle('ck-off', !v); later(); }, { label: 'Enabled' }));
    var menuBtn = ui.iconButton('⋯', 'More', null);
    menuBtn.addEventListener('click', function () {
      D.menu(menuBtn, [{ label: 'Rename…', value: 'rename', icon: '✎' }, { label: 'Duplicate', value: 'dup', icon: '⧉' }, { label: 'Run now', value: 'run', icon: '▶' }, '-', { label: 'Delete', value: 'del', icon: '⌫', danger: true }]).then(function (v) {
        if (v === 'rename') D.prompt({ title: 'Name this hotkey', label: 'Name', value: b.name || '', placeholder: K.bindingName(Object.assign({}, b, { name: '' })), okLabel: 'Save' }).then(function (n) { if (n != null) { K.updateBinding(b.id, { name: n.trim() }); dlg.refresh(); } });
        else if (v === 'dup') { var c = K.duplicateBinding(b.id); openBindings[c.id] = true; dlg.refresh(); }
        else if (v === 'run') { dlg.close(); setTimeout(function () { K.runSteps(b.steps || [], { quiet: (b.steps || []).length > 1 }); }, 150); }
        else if (v === 'del') { K.removeBinding(b.id); dlg.refresh(); }
      });
    });
    top.appendChild(menuBtn);
    card.appendChild(top);
    var det = h('div', { class: 'ck-bdet' });
    det.appendChild(stepsEditor(b.steps || (b.steps = []), function () { K.updateBinding(b.id, { steps: b.steps }); repaintChips(); }));
    card.appendChild(det);
    function repaintChips() {
      chips.innerHTML = '';
      nameBox.querySelector('.ck-bn').textContent = K.bindingName(b);
      (b.steps || []).slice(0, 6).forEach(function (s) { chips.appendChild(h('span', { class: 'cd-chip', 'data-fam': s.t === 'macro' ? 'vio' : s.t === 'wait' ? 'neutral' : s.t === 'action' ? 'info' : 'pos', text: (K.stepIcon(s) + ' ' + K.stepSummary(s)).slice(0, 34) })); });
    }
    return card;
  }
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function pickFile() {
    return new Promise(function (res) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = function () { var f = i.files && i.files[0]; if (!f) return res(null); f.text().then(res, function () { res(null); }); };
      i.click();
    });
  }
  function exportKeymap() { download('cade-hotkeys-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(K.exportData(), null, 2)); }
  function importKeymap() {
    pickFile().then(function (t) {
      if (!t) return;
      var obj; try { obj = JSON.parse(t); } catch (e) { toast('That file isn’t JSON', 'error'); return; }
      D.confirm({ title: 'Import hotkeys & macros', message: 'Merge adds what’s new and keeps yours. Replace swaps everything for the file’s contents.', buttons: [{ label: 'Cancel', value: null, kind: 'ghost', left: true }, { label: 'Merge', value: 'merge' }, { label: 'Replace', value: 'replace', kind: 'danger' }] }).then(function (m) {
        if (!m) return;
        try { K.importData(obj.keymap ? obj : obj.hotkeys || obj, m); toast('Imported', 'success'); dlg.refresh(); } catch (e) { toast(e.message, 'error', 4000); }
      });
    });
  }

  // ================================================================== Macros tab
  var editing = null;   // macro id being edited
  var TEMPLATES = [
    { name: 'Smart to-do', icon: '☑', desc: 'Tick the to-do under the cursor, or turn the line into one', build: function () {
      return { rules: [{ when: grp('all', [{ c: 'line.kind', kind: 'todo' }]), steps: [{ t: 'action', id: 'toggleTodo' }] }], otherwise: [{ t: 'action', id: 'mdTodo' }] }; } },
    { name: 'Greeting by time of day', icon: '☀', desc: 'Insert “Good morning/afternoon/evening, ” by local time', build: function () {
      return { rules: [
        { when: grp('all', [{ c: 'time.clock', zone: 'local', cmp: 'before', t1: '12:00' }]), steps: [{ t: 'insert', text: 'Good morning, ' }] },
        { when: grp('all', [{ c: 'time.clock', zone: 'local', cmp: 'before', t1: '17:00' }]), steps: [{ t: 'insert', text: 'Good afternoon, ' }] }],
        otherwise: [{ t: 'insert', text: 'Good evening, ' }] }; } },
    { name: 'Open or search selection', icon: '🔎', desc: 'A selected URL opens; other selected text is searched; nothing selected → a hint', build: function () {
      return { rules: [
        { when: grp('all', [{ c: 'text', subj: 'selection', op: 'url' }]), steps: [{ t: 'url', url: '{selection}' }] },
        { when: grp('all', [{ c: 'sel.has' }]), steps: [{ t: 'url', url: 'https://www.google.com/search?q={selection}' }] }],
        otherwise: [{ t: 'toast', text: 'Select some text first', kind: 'info' }] }; } },
    { name: 'Double-tap to clear', icon: '⌧', desc: 'Press twice quickly to clear the editor; once just warns', build: function () {
      return { rules: [{ when: grp('all', [{ c: 'repeat', ms: 450 }]), steps: [{ t: 'action', id: 'clearEditor' }] }], otherwise: [{ t: 'toast', text: 'Press again to clear', kind: 'info' }] }; } },
    { name: 'Journal stamp', icon: '🗓', desc: 'Jump to the end and add a dated heading', build: function () {
      return { rules: [{ when: grp('all', [{ c: 'doc.empty' }]), steps: [{ t: 'insert', text: '## {date} {time}\n' }] }],
        otherwise: [{ t: 'action', id: 'docEnd' }, { t: 'insert', text: '\n\n## {date} {time}\n' }] }; } },
    { name: 'Work hours room', icon: '🏢', desc: 'Weekdays 09:00–17:00 open “work”, otherwise “personal”', build: function () {
      return { rules: [{ when: grp('all', [{ c: 'time.dow', days: [1, 2, 3, 4, 5], zone: 'local' }, { c: 'time.clock', zone: 'local', cmp: 'between', t1: '09:00', t2: '17:00' }]), steps: [{ t: 'room', room: 'work' }] }],
        otherwise: [{ t: 'room', room: 'personal' }] }; } },
    { name: 'Tally counter', icon: '±', desc: 'Count presses; a flag toggles between counting and resetting', build: function () {
      return { rules: [{ when: grp('all', [{ c: 'flag', name: 'tally-reset' }]), steps: [{ t: 'counter', name: 'tally', op: 'set', n: 0 }, { t: 'flag', name: 'tally-reset', to: 'off' }, { t: 'toast', text: 'Tally reset', kind: 'info' }] }],
        otherwise: [{ t: 'counter', name: 'tally', op: 'add', n: 1 }, { t: 'toast', text: 'Tally: {counter:tally}', kind: 'success' }] }; } },
    { name: 'List-aware Enter helper', icon: '•', desc: 'In a bullet list add a new bullet; in a numbered list duplicate; else a blank line', build: function () {
      return { rules: [
        { when: grp('all', [{ c: 'line.kind', kind: 'bullet' }]), steps: [{ t: 'action', id: 'lineEnd' }, { t: 'insert', text: '\n- ' }] },
        { when: grp('all', [{ c: 'line.kind', kind: 'todo' }]), steps: [{ t: 'action', id: 'lineEnd' }, { t: 'insert', text: '\n- [ ] ' }] }],
        otherwise: [{ t: 'action', id: 'lineEnd' }, { t: 'insert', text: '\n' }] }; } }
  ];
  function grp(op, items) { return { op: op, items: items.map(function (c) { var p = K.CONDITION_PRESETS.filter(function (x) { return x.cond.c === c.c; })[0]; return Object.assign(p ? K.newCondition(p) : {}, c); }) }; }

  function renderMacros(body) {
    if (editing && K.getMacro(editing)) return renderMacroEditor(body, K.getMacro(editing));
    editing = null;
    body.appendChild(h('p', { class: 'cd-intro', html: '<b>Macros are named “if this, then that” programs.</b> Each checks its rules top to bottom and runs the first that holds — otherwise the fallback. Conditions can look at the selection, the current line, the document, the room, the time, the device and your own flags and counters, combined with All / Any / None groups. Macros show in the Ctrl+K picker in <span style="color:var(--cd-vio-ink);font-weight:700">purple</span>, run from hotkeys, and can call each other.' }));
    var bar = h('div', { class: 'ck-bar' });
    var nb = ui.button('+ New macro', function () { var m = K.newMacro(K.uniqueName('New macro')); K.saveMacro(m); editing = m.id; dlg.refresh(); }, 'vio');
    bar.appendChild(nb);
    var tb = ui.button('Start from an example ▾', null, 'ghost');
    tb.addEventListener('click', function () {
      D.combo(tb, { items: TEMPLATES.map(function (t, i) { return { value: i, label: t.name, icon: t.icon, desc: t.desc, accent: 'vio' }; }), placeholder: 'Examples…', width: 380 }).then(function (it) {
        if (!it) return;
        var t = TEMPLATES[it.value], m = K.newMacro(K.uniqueName(t.name));
        Object.assign(m, t.build(), { icon: t.icon, desc: t.desc });
        K.saveMacro(m); editing = m.id; dlg.refresh();
      });
    });
    bar.appendChild(tb);
    bar.appendChild(h('span', { class: 'ck-flex' }));
    var st = K.state(), nState = Object.keys(st.flags).length + Object.keys(st.counters).length;
    if (nState) bar.appendChild(ui.button('Clear flags & counters (' + nState + ')', function () { K.resetState(); toast('Flags and counters cleared'); dlg.refresh(); }, 'ghost sm', Object.keys(st.flags).map(function (k) { return '⚑ ' + k + ' = ' + (st.flags[k] ? 'on' : 'off'); }).concat(Object.keys(st.counters).map(function (k) { return '± ' + k + ' = ' + st.counters[k]; })).join('\n')));
    body.appendChild(bar);
    var ms = K.macros();
    var sec = D.section('Your macros · ' + ms.length);
    var list = h('div', { class: 'ck-mlist' });
    if (!ms.length) list.appendChild(h('div', { class: 'cd-empty', html: '<b>No macros yet</b>Create one, or start from an example.' }));
    ms.forEach(function (m) { list.appendChild(macroCard(m)); });
    D.sortable(list, { items: '.ck-mac', onReorder: function (a, b) { K.moveMacro(a, b); dlg.refresh(); } });
    sec.body.appendChild(list);
    body.appendChild(sec);
  }
  function macroCard(m, hits) {
    var card = h('div', { class: 'ck-mac' });
    card.appendChild(D.grip());
    card.appendChild(h('span', { class: 'ck-mic', text: m.icon || '⚡' }));
    var info = h('button', { type: 'button', class: 'ck-minfo' });
    info.appendChild(h('span', { class: 'ck-mname', html: hits && hits[0] ? D.fuzzy.mark(m.name, hits[0]) : esc(m.name) }));
    var keys = K.macroKeys(m.id);
    var meta = (m.rules || []).length + ' rule' + ((m.rules || []).length === 1 ? '' : 's') + ((m.otherwise || []).length ? ' + fallback' : '') + (m.desc ? ' · ' + m.desc : '');
    info.appendChild(h('span', { class: 'ck-mmeta', text: meta }));
    info.addEventListener('click', function () { editing = m.id; if (dlg.activeTab !== 'macros' || query) { clearSearch(); dlg.selectTab('macros'); } else dlg.refresh(); });
    card.appendChild(info);
    keys.forEach(function (k) { card.appendChild(h('span', { class: 'cd-keycap', style: { minWidth: 0, cursor: 'default' }, text: K.fmtText(k) })); });
    var pk = ui.toggle(m.inPicker !== false, function (v) { m.inPicker = v; K.saveMacro(m); }, { label: 'Show in picker', accent: 'vio' });
    card.appendChild(h('label', { class: 'ck-pk', 'data-cd-tip': 'Show in the Ctrl+K picker' }, [h('span', { class: 'cd-tag', text: 'PICKER' }), pk]));
    var mb = ui.iconButton('⋯', 'More', null);
    mb.addEventListener('click', function () { macroMenu(mb, m); });
    card.appendChild(mb);
    return card;
  }
  function macroMenu(anchor, m) {
    return D.menu(anchor, [{ label: 'Edit', value: 'edit', icon: '✎' }, { label: 'Rename…', value: 'rename', icon: 'Aa' }, { label: 'Duplicate', value: 'dup', icon: '⧉' }, { label: 'Run now', value: 'run', icon: '▶' }, '-', { label: 'Delete…', value: 'del', icon: '⌫', danger: true }]).then(function (v) {
      if (v === 'edit') { editing = m.id; clearSearch(); dlg.selectTab('macros'); }
      else if (v === 'rename') renameMacro(m);
      else if (v === 'dup') { var c = K.duplicateMacro(m.id); toast('Duplicated as “' + c.name + '”'); dlg.refresh(); }
      else if (v === 'run') { dlg.close(); setTimeout(function () { K.runMacro(m.id); }, 150); }
      else if (v === 'del') deleteMacro(m);
    });
  }
  function renameMacro(m) {
    return D.prompt({ title: 'Rename macro', label: 'Name', value: m.name, okLabel: 'Rename', validate: function (v) {
      v = v.trim(); if (!v) return 'A name is needed';
      var other = K.macros().filter(function (x) { return x.id !== m.id && x.name.toLowerCase() === v.toLowerCase(); })[0];
      return other ? 'Another macro is already called that' : '';
    } }).then(function (n) { if (n != null) { m.name = n.trim(); K.saveMacro(m); dlg.refresh(); } });
  }
  function deleteMacro(m) {
    var used = K.bindings().filter(function (b) { return (b.steps || []).some(function (s) { return s.t === 'macro' && s.id === m.id; }); }).length;
    var callers = K.macros().filter(function (x) { return x.id !== m.id && JSON.stringify(x).indexOf('"' + m.id + '"') >= 0; }).length;
    D.confirm({ title: 'Delete “' + m.name + '”?', message: (used || callers ? 'It is used by ' + [used ? used + ' hotkey' + (used > 1 ? 's' : '') : '', callers ? callers + ' other macro' + (callers > 1 ? 's' : '') : ''].filter(Boolean).join(' and ') + ' — those steps will show as missing. ' : '') + 'This can’t be undone.', okLabel: 'Delete', danger: true }).then(function (ok) {
      if (!ok) return;
      K.deleteMacro(m.id); if (editing === m.id) editing = null; dlg.refresh();
    });
  }

  function renderMacroEditor(body, m) {
    var save = function () { K.saveMacro(m); };
    var top = h('div', { class: 'ck-mtop' });
    top.appendChild(ui.button('← All macros', function () { editing = null; dlg.refresh(); }, 'ghost sm'));
    top.appendChild(h('span', { class: 'ck-flex' }));
    var testOut = h('span', { class: 'ck-test' });
    top.appendChild(testOut);
    top.appendChild(ui.button('Check now', function () {
      K.evaluateMacro(m.id).then(function (idx) {
        testOut.textContent = idx == null ? '' : idx >= 0 ? 'Rule ' + (idx + 1) + ' would run' : 'The fallback would run';
        var target = body.querySelector(idx >= 0 ? '.ck-rule[data-i="' + idx + '"]' : '.ck-else');
        if (target) { target.classList.remove('cd-flash'); void target.offsetWidth; target.classList.add('cd-flash'); target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      });
    }, 'sm', 'Evaluate the conditions against the editor as it is now (nothing runs)'));
    top.appendChild(ui.button('▶ Run', function () { dlg.close(); setTimeout(function () { K.runMacro(m.id); }, 150); }, 'vio sm', 'Close settings and run it on the document'));
    var mb = ui.iconButton('⋯', 'More', null);
    mb.addEventListener('click', function () { macroMenu(mb, m); });
    top.appendChild(mb);
    body.appendChild(top);

    // identity
    var id = h('div', { class: 'ck-mid cd-card' });
    var icon = h('input', { class: 'cd-input ck-icon', value: m.icon || '⚡', maxlength: '4', 'aria-label': 'Icon', 'data-cd-tip': 'Icon (an emoji or symbol)' });
    icon.addEventListener('input', function () { m.icon = icon.value.trim() || '⚡'; save(); });
    var name = h('input', { class: 'cd-input ck-name', value: m.name, 'aria-label': 'Name', placeholder: 'Macro name' });
    name.addEventListener('change', function () {
      var v = name.value.trim();
      if (!v) { name.value = m.name; return; }
      var clash = K.macros().filter(function (x) { return x.id !== m.id && x.name.toLowerCase() === v.toLowerCase(); })[0];
      if (clash) { toast('Another macro is already called “' + v + '”', 'error'); name.value = m.name; return; }
      m.name = v; save();
    });
    var desc = h('input', { class: 'cd-input ck-desc', value: m.desc || '', placeholder: 'What it does (shown in the picker)', 'aria-label': 'Description' });
    desc.addEventListener('input', function () { m.desc = desc.value; save(); });
    var row1 = h('div', { class: 'ck-mrow' }, [icon, name]);
    id.appendChild(row1);
    id.appendChild(desc);
    var row2 = h('div', { class: 'ck-mrow ck-mopts' });
    row2.appendChild(h('label', { class: 'ck-pk' }, [ui.toggle(m.inPicker !== false, function (v) { m.inPicker = v; save(); }, { accent: 'vio', label: 'Show in picker' }), h('span', { text: 'Show in Ctrl+K picker' })]));
    row2.appendChild(h('span', { class: 'ck-flex' }));
    // hotkey: reuse the single binding that runs only this macro, else create one on first set
    var bound = K.bindings().filter(function (b) { return b.steps && b.steps.length === 1 && b.steps[0].t === 'macro' && b.steps[0].id === m.id; })[0];
    var cap = ui.keycap(bound ? bound.keys : '', function (combo) {
      var b = bound || K.addBinding({ steps: [{ t: 'macro', id: m.id }] });
      bound = b;
      return assignFlow('u:' + b.id, combo);
    }, { fromEvent: K.fromEvent, format: K.fmt, emptyText: 'Set hotkey' });
    row2.appendChild(h('span', { class: 'cd-tag', text: 'HOTKEY' }));
    row2.appendChild(cap);
    id.appendChild(row2);
    body.appendChild(id);

    // rules
    var rulesBox = h('div', { class: 'ck-rules' });
    body.appendChild(rulesBox);
    function paintRules() {
      rulesBox.innerHTML = '';
      (m.rules || []).forEach(function (r, i) {
        var card = h('div', { class: 'ck-rule cd-card', 'data-i': String(i) });
        var hd = h('div', { class: 'ck-rhead' }, [h('span', { class: 'ck-kw', text: i === 0 ? 'IF' : 'ELSE IF' }), h('span', { class: 'ck-flex' })]);
        var rm = ui.iconButton('⋯', 'Rule options', null);
        rm.addEventListener('click', function () {
          D.menu(rm, [{ label: 'Move up', value: 'up', icon: '↑', disabled: i === 0 }, { label: 'Move down', value: 'down', icon: '↓', disabled: i === m.rules.length - 1 }, { label: 'Duplicate rule', value: 'dup', icon: '⧉' }, '-', { label: 'Delete rule', value: 'del', icon: '⌫', danger: true, disabled: m.rules.length === 1 && !(m.otherwise || []).length }]).then(function (v) {
            if (v === 'up' || v === 'down') { var j = v === 'up' ? i - 1 : i + 1; var x = m.rules.splice(i, 1)[0]; m.rules.splice(j, 0, x); }
            else if (v === 'dup') m.rules.splice(i + 1, 0, JSON.parse(JSON.stringify(r)));
            else if (v === 'del') m.rules.splice(i, 1);
            else return;
            save(); paintRules();
          });
        });
        hd.appendChild(rm);
        card.appendChild(hd);
        card.appendChild(groupEditor(r.when || (r.when = { op: 'all', items: [] }), save, 0));
        card.appendChild(h('div', { class: 'ck-rhead ck-then' }, [h('span', { class: 'ck-kw ck-kw-then', text: 'THEN' })]));
        card.appendChild(stepsEditor(r.steps || (r.steps = []), save, { accent: 'vio', emptyText: 'Nothing runs yet — add a step.' }));
        rulesBox.appendChild(card);
      });
      var addRule = ui.button('+ Add “else if” rule', function () { m.rules.push({ when: { op: 'all', items: [K.newCondition(K.CONDITION_PRESETS[0])] }, steps: [] }); save(); paintRules(); }, 'ghost sm');
      rulesBox.appendChild(h('div', { class: 'ck-addrow' }, [addRule]));
      var el = h('div', { class: 'ck-rule ck-else cd-card' });
      el.appendChild(h('div', { class: 'ck-rhead' }, [h('span', { class: 'ck-kw', text: 'OTHERWISE' }), h('span', { class: 'cd-row-hint', text: 'when no rule above holds' })]));
      el.appendChild(stepsEditor(m.otherwise || (m.otherwise = []), save, { accent: 'vio', emptyText: 'Nothing (do nothing).' }));
      rulesBox.appendChild(el);
    }
    paintRules();
  }

  function groupEditor(g, save, depth) {
    var box = h('div', { class: 'ck-group' + (depth ? ' ck-nested' : '') });
    function paint() {
      box.innerHTML = '';
      var hd = h('div', { class: 'ck-ghead' });
      hd.appendChild(ui.segmented(g.op || 'all', [{ value: 'all', label: 'All of', tip: 'AND — every item must hold' }, { value: 'any', label: 'Any of', tip: 'OR — at least one must hold' }, { value: 'none', label: 'None of', tip: 'NOR — no item may hold' }], function (v) { g.op = v; save(); }));
      if (depth && box.__remove) hd.appendChild(ui.iconButton(D.icons.x, 'Remove group', box.__remove, 'cd-danger'));
      box.appendChild(hd);
      var items = h('div', { class: 'ck-gitems' });
      if (!g.items.length) items.appendChild(h('div', { class: 'ck-none', text: 'No conditions — this always holds.' }));
      g.items.forEach(function (it, i) {
        if (it.items) {
          var sub = groupEditor(it, save, depth + 1);
          sub.__remove = function () { g.items.splice(i, 1); save(); paint(); };
          sub.__repaint && sub.__repaint();
          items.appendChild(sub);
        } else items.appendChild(condRow(it, function () { g.items.splice(i, 1); save(); paint(); }, save));
      });
      box.appendChild(items);
      var add = h('div', { class: 'ck-addrow' });
      var ab = ui.button('+ Condition', null, 'sm');
      ab.addEventListener('click', function () {
        D.combo(ab, { items: K.CONDITION_PRESETS.map(function (p, i) { return { value: i, label: p.label, group: p.group, keywords: p.keywords }; }), placeholder: 'Search conditions…', width: 340 }).then(function (it) {
          if (!it) return; g.items.push(K.newCondition(K.CONDITION_PRESETS[it.value])); save(); paint();
        });
      });
      add.appendChild(ab);
      if (depth < 3) add.appendChild(ui.button('+ Group', function () { g.items.push({ op: 'any', items: [] }); save(); paint(); }, 'ghost sm', 'A nested All/Any/None group'));
      box.appendChild(add);
    }
    box.__repaint = paint;
    paint();
    return box;
  }
  function condRow(c, remove, save) {
    var row = h('div', { class: 'ck-cond' });
    function paint() {
      row.innerHTML = '';
      var T = K.CONDITIONS[c.c] || { label: c.c, fields: [] };
      var neg = h('button', { type: 'button', class: 'ck-not' + (c.not ? ' on' : ''), text: c.not ? 'NOT' : 'IS', 'data-cd-tip': 'Click to negate', 'aria-pressed': String(!!c.not) });
      neg.addEventListener('click', function () { c.not = !c.not; save(); paint(); });
      row.appendChild(neg);
      var lb = h('button', { type: 'button', class: 'cd-select-btn ck-clabel' }, [h('span', { class: 'cd-sb-l', text: T.label }), h('span', { class: 'cd-sb-c', text: '▼' })]);
      lb.addEventListener('click', function () {
        D.combo(lb, { items: K.CONDITION_PRESETS.map(function (p, i) { return { value: i, label: p.label, group: p.group, keywords: p.keywords }; }), placeholder: 'Change condition…', width: 340 }).then(function (it) {
          if (!it) return;
          var keepNot = c.not, n = K.newCondition(K.CONDITION_PRESETS[it.value]);
          Object.keys(c).forEach(function (k) { delete c[k]; });
          Object.assign(c, n); if (keepNot && !n.not) c.not = keepNot;
          save(); paint();
        });
      });
      row.appendChild(lb);
      var fields = h('div', { class: 'ck-cfields' });
      (T.fields || []).forEach(function (f) { if (fieldVisible(f, c)) fields.appendChild(fieldControl(f, c, save, paint)); });
      row.appendChild(fields);
      row.appendChild(ui.iconButton(D.icons.x, 'Remove condition', remove, 'cd-danger'));
    }
    paint();
    return row;
  }

  // ================================================================== Widgets + Backup tabs
  function renderWidgets(body) {
    body.appendChild(h('p', { class: 'cd-intro', html: '<b>Widget preferences</b> hold the options of individual widgets and games — themes, difficulty, units, sounds. They have their own page.' }));
    body.appendChild(ui.button('Open widget preferences', function () { dlg.close(); setTimeout(function () { if (window.openWidgetPrefs) window.openWidgetPrefs(); }, 140); }, 'primary'));
  }
  function ownedSettings() { return defs().filter(function (d) { return typeof d.getState !== 'function'; }); }
  function renderBackup(body) {
    body.appendChild(h('p', { class: 'cd-intro', html: '<b>Everything here is stored on this device.</b> Export a file to move your setup to another browser, or to keep a copy.' }));
    var s1 = D.section('Export & import');
    s1.body.appendChild(D.row({ label: 'Export settings, hotkeys and macros', hint: 'One JSON file with every preference on this page.', control: ui.button('Export…', function () {
      var settings = {}; ownedSettings().forEach(function (d) { settings[d.key] = window.Settings.get(d.key); });
      download('cade-settings-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ kind: 'cade-settings', v: 1, settings: settings, hotkeys: K.exportData() }, null, 2));
    }) }));
    s1.body.appendChild(D.row({ label: 'Import from a file', hint: 'Settings are applied; hotkeys and macros can be merged or replaced.', control: ui.button('Import…', function () {
      pickFile().then(function (t) {
        if (!t) return;
        var obj; try { obj = JSON.parse(t); } catch (e) { toast('That file isn’t JSON', 'error'); return; }
        if (obj.kind === 'cade-keymap') { try { K.importData(obj, 'merge'); toast('Hotkeys merged', 'success'); } catch (e) { toast(e.message, 'error'); } return; }
        if (obj.kind !== 'cade-settings') { toast('Not a Cade.txt settings file', 'error'); return; }
        var n = 0;
        Object.keys(obj.settings || {}).forEach(function (k) { if (defs().some(function (d) { return d.key === k && typeof d.getState !== 'function'; })) { window.Settings.set(k, obj.settings[k], true); n++; } });
        var after = function () { toast('Imported ' + n + ' settings', 'success'); dlg.refresh(); refreshBadges(); };
        if (obj.hotkeys) D.confirm({ title: 'Hotkeys & macros in this file', message: 'Merge them with yours, or replace yours?', buttons: [{ label: 'Skip', value: null, kind: 'ghost', left: true }, { label: 'Merge', value: 'merge' }, { label: 'Replace', value: 'replace', kind: 'danger' }] }).then(function (m) { if (m) try { K.importData(obj.hotkeys, m); } catch (e) { toast(e.message, 'error'); } after(); });
        else after();
      });
    }) }));
    body.appendChild(s1);
    var s2 = D.section('Reset');
    s2.body.appendChild(D.row({ label: 'Reset settings to defaults', hint: 'Every preference on this page (not hotkeys, macros or your rooms).', control: ui.button('Reset settings…', function () {
      D.confirm({ title: 'Reset all settings?', message: 'Preferences return to their defaults on this device.', okLabel: 'Reset', danger: true }).then(function (ok) {
        if (!ok) return;
        ownedSettings().forEach(function (d) { if (d.default !== undefined) window.Settings.set(d.key, d.default, true); });
        toast('Settings reset', 'success'); dlg.refresh();
      });
    }, 'danger') }));
    s2.body.appendChild(D.row({ label: 'Reset hotkeys', hint: 'Deletes your hotkeys and restores the built-ins.', control: ui.button('Reset hotkeys…', function () {
      D.confirm({ title: 'Reset all hotkeys?', message: 'Your hotkeys are deleted and built-ins return to their defaults. Macros are kept.', okLabel: 'Reset', danger: true }).then(function (ok) { if (ok) { K.resetAll(); toast('Hotkeys reset', 'success'); refreshBadges(); } });
    }, 'danger') }));
    body.appendChild(s2);
  }

  // ================================================================== search
  var query = '';
  function clearSearch() { query = ''; if (dlg && dlg.searchInput) dlg.searchInput.value = ''; }
  function renderSearch() {
    var body = dlg.body;
    body.innerHTML = '';
    [].forEach.call(dlg.nav.querySelectorAll('.cd-tab'), function (b) { b.setAttribute('aria-selected', 'false'); });
    var q = query.trim();
    var sRes = D.fuzzy.rank(placed(), q, function (r) { return [[r.def.label, 3], [r.tags, 1.6], [r.def.hint || '', 1], [catLabel(r.cat) + ' ' + (r.group || ''), .8], [r.def.key, .5]]; });
    var hRes = D.fuzzy.rank(K.BUILTIN_IDS.map(function (id) { return K.ACTION_BY_ID[id]; }), q, function (a) { return [[a.label, 3], [K.fmtText(K.builtinKeys(a.id)) + ' ' + K.builtinKeys(a.id), 2], [a.desc || '', 1], ['hotkey shortcut keyboard ' + a.group, .5]]; });
    var uRes = D.fuzzy.rank(K.bindings(), q, function (b) { return [[K.bindingName(b), 3], [b.keys || '', 2], [(b.steps || []).map(K.stepSummary).join(' '), 1], ['hotkey shortcut', .5]]; });
    var mRes = D.fuzzy.rank(K.macros(), q, function (m) { return [[m.name, 3], [m.desc || '', 1], ['macro conditional', .5]]; });
    var total = sRes.length + hRes.length + uRes.length + mRes.length;
    body.appendChild(h('div', { class: 'cd-micro', style: { margin: '0 2px 10px' }, text: total + ' result' + (total === 1 ? '' : 's') + ' for “' + q + '”' }));
    if (!total) { body.appendChild(h('div', { class: 'cd-empty', html: '<b>Nothing matches</b>Try fewer letters, or another word for it.' })); return; }
    var byCat = {}, order = [];
    sRes.forEach(function (r) { var c = r.item.cat; if (!byCat[c]) { byCat[c] = []; order.push(c); } byCat[c].push(r); });
    order.forEach(function (c) {
      var link = ui.button(catLabel(c) + ' ›', function () { clearSearch(); dlg.selectTab(c); }, 'ghost sm');
      var sec = D.section(catLabel(c), { actions: [link] });
      byCat[c].forEach(function (r) { sec.body.appendChild(renderSettingRow(r.item, r.hits)); });
      body.appendChild(sec);
    });
    if (uRes.length || hRes.length) {
      var hs = D.section('Hotkeys', { actions: [ui.button('All hotkeys ›', function () { clearSearch(); dlg.selectTab('hotkeys'); }, 'ghost sm')] });
      uRes.forEach(function (r) { hs.body.appendChild(bindingCard(r.item)); });
      hRes.forEach(function (r) { hs.body.appendChild(builtinRow(r.item, r.hits)); });
      body.appendChild(hs);
    }
    if (mRes.length) {
      var msec = D.section('Macros', { actions: [ui.button('All macros ›', function () { clearSearch(); dlg.selectTab('macros'); }, 'ghost sm')] });
      mRes.forEach(function (r) { msec.body.appendChild(macroCard(r.item, r.hits)); });
      body.appendChild(msec);
    }
  }

  // ================================================================== dialog
  var dlg = null, lastTab = null;
  function toast(m, t, d) { try { window.showToast(m, t || 'info', d || 2200); } catch (e) {} }
  function tabs() {
    var t = catList().map(function (c) { return { id: c.id, label: c.label, icon: c.icon, badge: c.count, group: 'Preferences', render: function (b) { renderCategory(b, c.id); } }; });
    var bound = K.bindings().filter(function (b) { return b.keys && b.enabled !== false; }).length;
    t.push({ id: 'hotkeys', label: 'Hotkeys', icon: '⌨', badge: bound || '', group: 'Keyboard', render: renderHotkeys });
    t.push({ id: 'macros', label: 'Macros', icon: '⚡', badge: K.macros().length || '', accent: 'vio', group: 'Keyboard', render: renderMacros });
    t.push({ id: 'widgets', label: 'Widget preferences', icon: '⊞', group: 'More', render: renderWidgets });
    t.push({ id: 'backup', label: 'Backup & reset', icon: '⤓', group: 'More', render: renderBackup });
    return t;
  }
  function refreshBadges() {
    if (!dlg || !dlg.isOpen) return;
    var a = dlg.activeTab, st = dlg.nav.scrollTop;
    dlg.setTabs(tabs());
    [].forEach.call(dlg.nav.querySelectorAll('.cd-tab'), function (b) { b.setAttribute('aria-selected', String(!query.trim() && b.getAttribute('data-tab') === a)); });
    dlg.nav.scrollTop = st;
  }
  function open(tab) {
    if (dlg && dlg.isOpen) { if (tab) { clearSearch(); dlg.selectTab(tab); } return dlg; }
    query = '';
    if (tab === 'macros' || tab === 'hotkeys') {} else if (tab && !catList().some(function (c) { return c.id === tab; }) && tab !== 'widgets' && tab !== 'backup') tab = null;
    dlg = D.open({
      title: 'Settings', subtitle: 'Cade.txt · this device', icon: '⚙', width: 960, height: 780, className: 'ck-settings',
      tabs: tabs(), initialTab: tab || lastTab || 'appearance',
      search: { placeholder: 'Search settings, hotkeys, macros…', onInput: function (v) {
        var was = !!query.trim(); query = v;
        if (query.trim()) renderSearch();
        else if (was) dlg.selectTab(lastTab || 'appearance');
      }, onEnter: function () { var f = dlg.body.querySelector('.cd-row input, .cd-row select, .cd-row button.cd-keycap, .cd-seg button'); if (f) f.focus(); } },
      onTab: function (id) { lastTab = id; },
      footer: [{ label: 'Keyboard: / search · ↑↓ tabs · Esc close', kind: 'ghost', left: true, node: h('span', { class: 'cd-tag', text: '/ to search · Esc to close' }) }, { label: 'Done', kind: 'primary', onClick: function (d) { d.close(); } }],
      onClose: function () { dlg = null; try { window.editor && window.editor.focus(); } catch (e) {} }
    });
    return dlg;
  }
  var rT = 0;
  function refresh() {
    if (!dlg || !dlg.isOpen) return;
    cancelAnimationFrame(rT);
    rT = requestAnimationFrame(function () {
      if (!dlg || !dlg.isOpen) return;
      // Don't rebuild under a field the user is typing into.
      var a = document.activeElement;
      if (a && dlg.body.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.type !== 'checkbox') return;
      refreshBadges();
      if (query.trim()) renderSearch(); else dlg.refresh();
    });
  }

  // ================================================================== styles specific to this dialog
  var css = document.createElement('style');
  css.textContent = [
    '.ck-settings .cd-body{padding:16px 20px 24px}',
    '.ck-bar{display:flex;align-items:center;gap:6px;margin:0 0 14px;flex-wrap:wrap}',
    '.ck-flex{flex:1 1 auto}',
    '.ck-aic{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:5px;background:var(--cd-bg2);border:1px solid var(--cd-line);font-size:11px;color:var(--cd-ink2);flex:0 0 auto}',
    '.ck-blist,.ck-mlist{display:flex;flex-direction:column;gap:6px;padding:6px 0}',
    '.ck-bind{border:1px solid var(--cd-line);border-radius:10px;background:var(--cd-bg);transition:box-shadow .18s var(--cd-ease),border-color .14s}',
    '.ck-bind:hover{border-color:color-mix(in srgb,var(--cd-line) 60%,var(--cd-ink3))}',
    '.ck-bind.ck-open{box-shadow:var(--cd-lift)}',
    '.ck-bind.ck-off{opacity:.55}',
    '.ck-btop{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 4px}',
    '.ck-bname{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;border:0;background:transparent;text-align:left;cursor:pointer;padding:4px;border-radius:6px;color:var(--cd-ink);font:inherit}',
    '.ck-bname:hover{background:var(--cd-hover)}',
    '.ck-bname:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '.ck-bn{font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%;flex:0 1 auto}',
    '.ck-bchips{display:flex;gap:4px;flex-wrap:nowrap;overflow:hidden;min-width:0;flex:1 1 auto;mask-image:linear-gradient(90deg,#000 85%,transparent)}',
    '.ck-bdet{display:none;padding:2px 10px 10px 30px;border-top:1px dashed var(--cd-line)}',
    '.ck-bind.ck-open .ck-bdet{display:block}',
    '.ck-steps{display:flex;flex-direction:column;gap:6px;padding-top:8px}',
    '.ck-steplist{display:flex;flex-direction:column;gap:4px}',
    '.ck-step{display:flex;align-items:center;gap:6px;padding:4px 4px 4px 2px;border:1px solid var(--cd-line);border-radius:8px;background:var(--cd-bg2)}',
    '.ck-step.ck-vio{background:var(--cd-vio-tint);border-color:var(--cd-vio-line)}',
    '.ck-step.ck-wait{background:transparent;border-style:dashed}',
    '.ck-num{font:600 10px var(--cd-font);color:var(--cd-ink3);width:14px;text-align:right;font-variant-numeric:tabular-nums}',
    '.ck-sic{width:20px;text-align:center;flex:0 0 auto;font-size:13px;display:inline-grid;place-items:center}',
    '.ck-sic svg,.cd-opt-ic svg{width:14px;height:14px}',
    '.ck-sbody{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '.ck-stype{font:600 10px var(--cd-font);text-transform:uppercase;letter-spacing:.08em;color:var(--cd-ink2)}',
    '.ck-sbody .cd-select-btn{max-width:340px}',
    '.ck-sbody .cd-textarea{min-height:34px;flex:1 1 240px}',
    '.ck-none{padding:6px 8px;color:var(--cd-ink3);font-size:11.5px}',
    '.ck-addrow{display:flex;gap:6px;align-items:center;flex-wrap:wrap}',
    '.ck-mac{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 4px;border:1px solid var(--cd-line);border-radius:10px;background:var(--cd-bg);box-shadow:inset 3px 0 0 var(--cd-vio)}',
    '.ck-mac:hover{background:var(--cd-vio-tint)}',
    '.ck-mic{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--cd-vio-tint);border:1px solid var(--cd-vio-line);color:var(--cd-vio-ink);font-size:14px;flex:0 0 auto}',
    '.ck-minfo{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;border:0;background:transparent;text-align:left;cursor:pointer;padding:2px 4px;border-radius:6px;color:var(--cd-ink);font:inherit}',
    '.ck-minfo:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '.ck-mname{font-weight:700;font-size:13px}',
    '.ck-mmeta{font-size:11px;color:var(--cd-ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
    '.ck-pk{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--cd-ink2)}',
    '.ck-mtop{display:flex;align-items:center;gap:6px;margin-bottom:12px;flex-wrap:wrap}',
    '.ck-test{font:600 11px var(--cd-font);color:var(--cd-vio-ink)}',
    '.ck-mid{display:flex;flex-direction:column;gap:8px;padding:12px;margin-bottom:14px;box-shadow:inset 3px 0 0 var(--cd-vio)}',
    '.ck-mrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.ck-icon{width:44px;text-align:center;font-size:16px;height:34px}',
    '.ck-name{flex:1 1 220px;height:34px;font-size:15px;font-weight:700}',
    '.ck-desc{width:100%}',
    '.ck-rules{display:flex;flex-direction:column;gap:10px}',
    '.ck-rule{padding:10px 12px 12px}',
    '.ck-rule.cd-flash{animation:ck-flash 1.6s var(--cd-ease)}',
    '@keyframes ck-flash{0%,40%{box-shadow:0 0 0 3px var(--cd-vio-line);background:var(--cd-vio-tint)}}',
    '.ck-rhead{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
    '.ck-then{margin:10px 0 0}',
    '.ck-kw{font:700 10.5px var(--cd-font);letter-spacing:.1em;color:var(--cd-vio-ink);background:var(--cd-vio-tint);border:1px solid var(--cd-vio-line);border-radius:4px;padding:2px 6px}',
    '.ck-kw-then{color:var(--cd-accent-ink);background:var(--cd-accent-tint);border-color:var(--cd-accent-line)}',
    '.ck-else{background:var(--cd-bg2)}',
    '.ck-group{display:flex;flex-direction:column;gap:6px}',
    '.ck-group.ck-nested{margin-left:6px;padding:8px 8px 8px 10px;border-left:2px solid var(--cd-vio-line);background:color-mix(in srgb,var(--cd-vio-tint) 45%,transparent);border-radius:0 8px 8px 0}',
    '.ck-ghead{display:flex;align-items:center;gap:6px}',
    '.ck-gitems{display:flex;flex-direction:column;gap:4px}',
    '.ck-cond{display:flex;align-items:center;gap:6px;padding:4px;border:1px solid var(--cd-line);border-radius:8px;background:var(--cd-bg);flex-wrap:wrap}',
    '.ck-clabel{max-width:260px}',
    '.ck-cfields{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1 1 auto;min-width:0}',
    '.ck-cfields .cd-select{max-width:200px}',
    '.ck-not{height:22px;min-width:34px;padding:0 6px;border-radius:4px;border:1px solid var(--cd-line);background:var(--cd-bg2);color:var(--cd-ink2);font:700 9.5px var(--cd-font);letter-spacing:.08em;cursor:pointer}',
    '.ck-not.on{background:var(--cd-neg-tint);border-color:var(--cd-neg-line);color:var(--cd-neg-ink)}',
    '.ck-not:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
    '@media (pointer:coarse){.ck-settings .cd-foot .cd-tag{display:none}}',
    '@media (max-width:640px){.ck-bdet{padding-left:8px}.ck-bn{max-width:none}.ck-bchips{display:none}.ck-cond .ck-clabel{max-width:100%}}'
  ].join('\n');
  document.head.appendChild(css);

  window.CadeSettingsUI = { open: open, refresh: refresh, close: function () { if (dlg) dlg.close(); }, isOpen: function () { return !!(dlg && dlg.isOpen); } };
})();
