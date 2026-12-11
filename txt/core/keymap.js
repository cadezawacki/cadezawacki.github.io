/* Cade.txt — keymap, hotkey steps and conditional macros (core).
 *
 * Loaded by txt.html right after its main script, so every top-level binding
 * of that script (editor, scripts, rooms, activeRoom, pickerOpen, searchState,
 * executeScript, pickerSource, loadModule…) is in scope. The main keydown
 * handler hands every key event here first: CadeKeymap.handleKeydown(e).
 *
 * Model
 *   Built-in bindings — one per BUILTIN action ({ id, keys }); keys '' = unbound
 *   (the row stays, nothing triggers it). Stored as { id: keys } overrides.
 *   User bindings     — { id, name, keys, steps: [step], enabled }.
 *                       Several bindings may share keys ("keep both"): all run, in order.
 *   Steps             — { t: 'action'|'cmd'|'macro'|'wait'|'insert'|…, …args } run in sequence.
 *   Macros            — named conditional programs:
 *                       { id, name, icon, desc, inPicker, rules: [{ when: group, steps }], otherwise: [steps] }
 *                       group = { op: 'all'|'any'|'none', items: [condition | group] },
 *                       condition = { c: <CONDITIONS id>, not: bool, …args }.
 *                       The first rule whose `when` holds runs; else `otherwise`.
 *                       Macros run from hotkeys, the Ctrl+K picker (purple rows) and each other.
 *
 * Storage: cade-keymap-v2 { builtins, user }, cade-macros-v1 [macros],
 * cade-macro-state { flags, counters }. The legacy keys cade-hotkeys and
 * cade-script-hotkeys are still written (read-only views) for modules that
 * read them (digest, scratchpad). */
(function () {
  'use strict';
  if (window.CadeKeymap) return;
  var IS_MAC = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  var st = window.__store || (typeof store !== 'undefined' ? store : null);
  function readJSON(k, d) { try { var v = st.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { st.set(k, JSON.stringify(v)); } catch (e) { console.error('keymap save failed', e); } }
  function uid(p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function toast(m, t, d) { try { window.showToast(m, t || 'info', d || 2200); } catch (e) {} }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ================================================================== key strings
  var CODE_KEYS = { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
    Comma: ',', Period: '.', Slash: '/', Backquote: '`', Space: 'space', NumpadAdd: '+', NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/' };
  function codeKey(code) {
    if (!code) return '';
    var m = /^Key([A-Z])$/.exec(code); if (m) return m[1].toLowerCase();
    m = /^Digit(\d)$/.exec(code); if (m) return m[1];
    m = /^Numpad(\d)$/.exec(code); if (m) return m[1];
    return CODE_KEYS[code] || '';
  }
  function normKey(k) {
    k = String(k == null ? '' : k);
    if (k === ' ' || /^space(bar)?$/i.test(k)) return 'space';
    if (/^esc$/i.test(k)) return 'escape';
    if (/^del$/i.test(k)) return 'delete';
    if (/^(up|down|left|right)$/i.test(k)) return 'arrow' + k.toLowerCase();
    if (k === '↑') return 'arrowup'; if (k === '↓') return 'arrowdown'; if (k === '←') return 'arrowleft'; if (k === '→') return 'arrowright';
    return k.toLowerCase();
  }
  function parse(str) {
    var s = String(str || '').trim();
    if (!s) return null;
    var key;
    if (s === '+') { key = '+'; s = ''; }
    else if (/\+\+$/.test(s)) { key = '+'; s = s.slice(0, -2); }
    else { var i = s.lastIndexOf('+'); key = s.slice(i + 1); s = i >= 0 ? s.slice(0, i) : ''; }
    var mods = s ? s.toLowerCase().split('+') : [];
    return {
      ctrl: mods.indexOf('ctrl') >= 0 || mods.indexOf('mod') >= 0 || mods.indexOf('cmd') >= 0 || mods.indexOf('meta') >= 0 || mods.indexOf('⌘') >= 0,
      shift: mods.indexOf('shift') >= 0 || mods.indexOf('⇧') >= 0,
      alt: mods.indexOf('alt') >= 0 || mods.indexOf('option') >= 0 || mods.indexOf('⌥') >= 0,
      key: normKey(key)
    };
  }
  function canonical(str) {
    var p = parse(str);
    if (!p || !p.key) return '';
    return (p.ctrl ? 'ctrl+' : '') + (p.shift ? 'shift+' : '') + (p.alt ? 'alt+' : '') + p.key;
  }
  function eventCandidates(e) {
    var out = [];
    if (typeof e.key === 'string' && e.key) out.push(normKey(e.key));
    var c = codeKey(e.code);
    if (c && out.indexOf(c) < 0) out.push(c);
    return out;
  }
  function matches(e, str) {
    if (!str || typeof e.key !== 'string') return false;
    var hk = parse(str);
    if (!hk || !hk.key) return false;
    var ctrl = IS_MAC ? e.metaKey : e.ctrlKey;
    if (ctrl !== hk.ctrl || e.shiftKey !== hk.shift || e.altKey !== hk.alt) return false;
    return eventCandidates(e).indexOf(hk.key) >= 0;
  }
  function pretty(k) {
    var map = { space: 'Space', escape: 'Esc', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: 'Enter', tab: 'Tab',
      backspace: 'Backspace', delete: 'Delete', home: 'Home', end: 'End', pageup: 'PgUp', pagedown: 'PgDn', insert: 'Ins' };
    if (map[k]) return map[k];
    if (/^f\d{1,2}$/.test(k)) return k.toUpperCase();
    return k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1);
  }
  // Record: modifiers + a layout-friendly key name. Plain letters/digits come
  // from e.key; when Shift/Alt changed the character (Shift+1 → "!", Alt+K →
  // "˚" on a Mac) the physical key (e.code) is used so the combo reads as typed.
  function fromEvent(e) {
    if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn'].indexOf(e.key) >= 0 || typeof e.key !== 'string') return null;
    var p = [];
    if (e.ctrlKey || e.metaKey) p.push('Ctrl');
    if (e.shiftKey) p.push('Shift');
    if (e.altKey) p.push('Alt');
    var k = normKey(e.key);
    var ck = codeKey(e.code);
    if ((e.shiftKey || e.altKey || k.length !== 1 || !/[\x21-\x7e]/.test(k)) && ck) k = ck;
    if (k === 'dead' || k === 'unidentified' || k === 'process') { if (!ck) return null; k = ck; }
    p.push(pretty(k));
    return p.join('+');
  }
  // Display parts (Mac glyphs on a Mac).
  function fmt(str) {
    var p = parse(str);
    if (!p || !p.key) return [];
    var out = [];
    if (p.ctrl) out.push(IS_MAC ? '⌘' : 'Ctrl');
    if (p.shift) out.push(IS_MAC ? '⇧' : 'Shift');
    if (p.alt) out.push(IS_MAC ? '⌥' : 'Alt');
    out.push(pretty(p.key));
    return out;
  }
  function fmtText(str) { var f = fmt(str); return f.length ? f.join(IS_MAC ? '' : '+') : ''; }

  // ================================================================== actions (built-in commands)
  function W(name) { var a = [].slice.call(arguments, 1); return function () { if (typeof window[name] === 'function') return window[name].apply(window, a); toast('Not available: ' + name, 'error'); }; }
  function ed() { return window.editor; }
  function lineAt() { var e = ed(); return e.state.doc.lineAt(e.state.selection.main.head); }
  function dispatch(spec) { var e = ed(); e.dispatch(spec); try { e.focus(); } catch (x) {} }
  function cycleRoom(dir) {
    if (!rooms || !rooms.length) return;
    var i = rooms.indexOf(activeRoom);
    window.switchRoom(rooms[(i + dir + rooms.length) % rooms.length]);
  }
  var ACTIONS = [
    // Palette & scripts
    { id: 'openPicker', label: 'Open script picker', icon: '⌘', group: 'Palette & scripts', desc: 'Toggle the Ctrl+K command palette', run: function () { if (pickerOpen) closePicker(); else window.openPicker(); } },
    { id: 'rerunScript', label: 'Rerun last script', icon: '↻', group: 'Palette & scripts', run: W('rerunLastScript') },
    { id: 'quickSwitcher', label: 'Quick switcher (rooms)', icon: '⇄', group: 'Palette & scripts', desc: 'Jump to a room by name', run: function () {
      var o = document.getElementById('qs-overlay');
      if (o && o.classList.contains('open')) window.closeQuickSwitcher(); else window.openQuickSwitcher();
    } },
    { id: 'openSettings', label: 'Open settings', icon: '⚙', group: 'Palette & scripts', run: function () { window.openSettings(); } },
    { id: 'openHotkeys', label: 'Open hotkey editor', icon: '⌨', group: 'Palette & scripts', run: function () { window.openSettings('hotkeys'); } },
    { id: 'openMacros', label: 'Open macro editor', icon: '⚡', group: 'Palette & scripts', run: function () { window.openSettings('macros'); } },
    // Editing
    { id: 'toggleTodo', label: 'Toggle to-do checkbox', icon: '☑', group: 'Editing', run: W('toggleTodoAtCursor') },
    { id: 'bold', label: 'Bold', icon: 'B', group: 'Editing', run: W('mdBtn', 'bold') },
    { id: 'italic', label: 'Italic', icon: 'I', group: 'Editing', run: W('mdBtn', 'italic') },
    { id: 'underline', label: 'Underline', icon: 'U', group: 'Editing', run: W('mdBtn', 'under') },
    { id: 'mdHeading', label: 'Markdown: heading', icon: 'H', group: 'Editing', run: W('mdBtn', 'head') },
    { id: 'mdList', label: 'Markdown: bullet list', icon: '•', group: 'Editing', run: W('mdBtn', 'list') },
    { id: 'mdTodo', label: 'Markdown: to-do item', icon: '☐', group: 'Editing', run: W('mdBtn', 'todo') },
    { id: 'mdCode', label: 'Markdown: code', icon: '‹›', group: 'Editing', run: W('mdBtn', 'code') },
    { id: 'mdQuote', label: 'Markdown: quote', icon: '❝', group: 'Editing', run: W('mdBtn', 'quote') },
    { id: 'mdLink', label: 'Markdown: link', icon: '🔗', group: 'Editing', run: W('mdBtn', 'link') },
    { id: 'undo', label: 'Undo', icon: '↶', group: 'Editing', run: W('mobileUndo') },
    { id: 'redo', label: 'Redo', icon: '↷', group: 'Editing', run: W('mobileRedo') },
    { id: 'selectAll', label: 'Select all', icon: '▣', group: 'Editing', run: function () { dispatch({ selection: { anchor: 0, head: ed().state.doc.length } }); } },
    { id: 'selectLine', label: 'Select current line', icon: '▭', group: 'Editing', run: function () { var l = lineAt(); dispatch({ selection: { anchor: l.from, head: l.to } }); } },
    { id: 'duplicateLine', label: 'Duplicate line', icon: '⧉', group: 'Editing', run: function () { var l = lineAt(); dispatch({ changes: { from: l.to, insert: '\n' + l.text } }); } },
    { id: 'deleteLine', label: 'Delete line', icon: '⌫', group: 'Editing', run: function () {
      var e = ed(), l = lineAt(), d = e.state.doc;
      var from = l.number > 1 ? l.from - 1 : l.from, to = l.number > 1 ? l.to : Math.min(l.to + 1, d.length);
      dispatch({ changes: { from: from, to: to } });
    } },
    { id: 'copySelection', label: 'Copy selection (or line)', icon: '⎘', group: 'Editing', run: function () {
      var e = ed(), s = e.state.selection.main, t = s.empty ? lineAt().text : e.state.sliceDoc(s.from, s.to);
      return navigator.clipboard.writeText(t).then(function () { toast('Copied', 'success', 1200); });
    } },
    { id: 'paste', label: 'Paste', icon: '📋', group: 'Editing', run: W('mobilePaste') },
    { id: 'clearEditor', label: 'Clear editor', icon: '⌧', group: 'Editing', run: W('clearEditor') },
    // Find & navigate
    { id: 'findReplace', label: 'Find & replace', icon: '⌕', group: 'Find & navigate', input: true, run: function () {
      // Typing in the find panel's own boxes: the hotkey closes it. Anywhere
      // else (the room's text): open it if needed and put the caret in Find.
      var a = document.activeElement, fp = document.getElementById('find-panel');
      var inPanel = !!(fp && a && fp.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !/^(checkbox|radio|button)$/i.test(a.type || ''));
      if (searchState.open && inPanel) window.closeFindPanel(); else window.openFindPanel();
    } },
    { id: 'gotoLine', label: 'Go to line', icon: '↧', group: 'Find & navigate', run: W('gotoLinePrompt') },
    { id: 'docStart', label: 'Go to start of document', icon: '⤒', group: 'Find & navigate', run: function () { dispatch({ selection: { anchor: 0 }, scrollIntoView: true }); } },
    { id: 'docEnd', label: 'Go to end of document', icon: '⤓', group: 'Find & navigate', run: function () { dispatch({ selection: { anchor: ed().state.doc.length }, scrollIntoView: true }); } },
    { id: 'lineStart', label: 'Go to start of line', icon: '⇤', group: 'Find & navigate', run: function () { dispatch({ selection: { anchor: lineAt().from } }); } },
    { id: 'lineEnd', label: 'Go to end of line', icon: '⇥', group: 'Find & navigate', run: function () { dispatch({ selection: { anchor: lineAt().to } }); } },
    // Rooms
    { id: 'newRoom', label: 'New room', icon: '＋', group: 'Rooms', run: W('addRoomPrompt') },
    { id: 'tempRoom', label: 'New temp room (self-deleting)', icon: '⏳', group: 'Rooms', run: W('createTempRoom') },
    { id: 'nextRoom', label: 'Next room tab', icon: '→', group: 'Rooms', run: function () { cycleRoom(1); } },
    { id: 'prevRoom', label: 'Previous room tab', icon: '←', group: 'Rooms', run: function () { cycleRoom(-1); } },
    { id: 'roomManager', label: 'Room manager', icon: '▤', group: 'Rooms', run: W('openRoomManager') },
    { id: 'workspaceManager', label: 'Workspace manager', icon: '▦', group: 'Rooms', run: W('openWorkspaceManager') },
    { id: 'exploreRooms', label: 'Explore rooms on server', icon: '🔭', group: 'Rooms', run: W('openExploreRooms') },
    { id: 'takeSnapshot', label: 'Take snapshot', icon: '📸', group: 'Rooms', run: W('takeSnapshot', false) },
    { id: 'snapshots', label: 'Open snapshots', icon: '🕘', group: 'Rooms', run: W('openSnapshots') },
    // Sync & files
    { id: 'openSync', label: 'Open sync', icon: '⇅', group: 'Sync & files', run: W('openSyncModal') },
    { id: 'forceSync', label: 'Force sync reload', icon: '⟳', group: 'Sync & files', run: W('forceSyncReload') },
    { id: 'importFiles', label: 'Import text', icon: '⤓', group: 'Sync & files', run: W('importFiles') },
    { id: 'importFolder', label: 'Import folder', icon: '🗀', group: 'Sync & files', run: W('openImportFolder') },
    { id: 'uploadFiles', label: 'Upload file (attach)', icon: '📎', group: 'Sync & files', run: W('uploadFiles') },
    { id: 'fileManager', label: 'File manager', icon: '🗂', group: 'Sync & files', run: W('openFileManager') },
    { id: 'share', label: 'Share document', icon: '↗', group: 'Sync & files', run: W('shareDocument') },
    // View
    { id: 'toggleTheme', label: 'Toggle dark mode', icon: '🌓', group: 'View', run: W('toggleTheme') },
    { id: 'toggleZen', label: 'Toggle zen mode', icon: '🧘', group: 'View', run: W('toggleZen') },
    { id: 'toggleSidebar', label: 'Toggle sidebar', icon: '▌', group: 'View', run: W('toggleSidebar') },
    { id: 'toggleLineNumbers', label: 'Toggle line numbers', icon: '#', group: 'View', run: W('toggleLineNumbers') },
    { id: 'toggleSpellcheck', label: 'Toggle spell check', icon: 'abc', group: 'View', run: W('toggleSpellcheck') },
    { id: 'toggleMdStyle', label: 'Toggle markdown styling', icon: 'M↓', group: 'View', run: W('toggleMdStyle') },
    { id: 'toggleReadOnly', label: 'Toggle read-only', icon: '🔒', group: 'View', run: W('toggleReadOnly') },
    { id: 'toggleSplit', label: 'Toggle split view', icon: '◫', group: 'View', run: W('toggleSplit') },
    { id: 'toggleSplitDiff', label: 'Toggle split diff', icon: '±', group: 'View', run: W('toggleSplitDiff') },
    { id: 'textStats', label: 'Text statistics', icon: '∑', group: 'View', run: W('openTextStats') },
    { id: 'reminders', label: 'Reminders', icon: '⏰', group: 'View', run: W('openReminders') },
    { id: 'calendar', label: 'Calendar events', icon: '📅', group: 'View', run: W('openEventsCalendar') },
    { id: 'widgetPrefs', label: 'Widget preferences', icon: '⚙', group: 'View', run: W('openWidgetPrefs') }
  ];
  var ACTION_BY_ID = {};
  ACTIONS.forEach(function (a) { ACTION_BY_ID[a.id] = a; });

  // Shipped default keys. NEW_DEFAULTS were added after users had their own
  // bindings: they're only claimed when nothing else holds the combo.
  var DEFAULT_KEYS = {
    openPicker: 'Ctrl+K', rerunScript: 'Ctrl+Shift+K', clearEditor: 'Ctrl+L', importFiles: 'Ctrl+Shift+I', importFolder: '',
    uploadFiles: 'Ctrl+Shift+U', openSync: 'Ctrl+S', forceSync: 'Ctrl+Shift+S', toggleTodo: 'Ctrl+D', findReplace: 'Ctrl+F',
    gotoLine: 'Ctrl+G', quickSwitcher: 'Ctrl+P', bold: 'Ctrl+B', italic: 'Ctrl+I', underline: 'Ctrl+U',
    newRoom: 'Ctrl+N', tempRoom: 'Ctrl+Shift+N', nextRoom: 'Ctrl+Tab', prevRoom: 'Ctrl+Shift+Tab', openSettings: 'Ctrl+,'
  };
  var NEW_DEFAULTS = ['uploadFiles', 'openSettings'];
  // Built-in rows shown in the Hotkeys tab (every action can be bound; these
  // have a row of their own even while unbound).
  var BUILTIN_IDS = Object.keys(DEFAULT_KEYS).concat(['openHotkeys', 'openMacros', 'undo', 'redo', 'selectLine', 'duplicateLine', 'deleteLine', 'toggleTheme', 'toggleZen', 'toggleSidebar', 'toggleReadOnly', 'toggleSplit', 'takeSnapshot', 'snapshots', 'roomManager']);
  // Hard-wired in txt.html (not rebindable): shown as conflicts so nothing silently shadows them.
  var RESERVED = [];
  for (var n = 1; n <= 9; n++) RESERVED.push({ ref: 'r:room' + n, keys: 'Ctrl+' + n, label: 'Switch to room tab ' + n + ' (built-in)' });

  // ================================================================== state
  var KM_KEY = 'cade-keymap-v2', MAC_KEY = 'cade-macros-v1', MST_KEY = 'cade-macro-state';
  var km = readJSON(KM_KEY, null);
  if (!km || km.v !== 2) km = migrate();
  km.builtins = km.builtins || {};
  km.user = Array.isArray(km.user) ? km.user : [];
  var macros = readJSON(MAC_KEY, []);
  if (!Array.isArray(macros)) macros = [];
  var mstate = readJSON(MST_KEY, { flags: {}, counters: {} });
  mstate.flags = mstate.flags || {}; mstate.counters = mstate.counters || {};
  var listeners = [];

  function migrate() {
    var oldSys = readJSON('cade-hotkeys', null) || {};
    var oldScripts = readJSON('cade-script-hotkeys', null) || {};
    var out = { v: 2, builtins: {}, user: [] };
    Object.keys(oldSys).forEach(function (id) { if (ACTION_BY_ID[id] && typeof oldSys[id] === 'string' && oldSys[id] !== DEFAULT_KEYS[id]) out.builtins[id] = oldSys[id]; });
    Object.keys(oldScripts).forEach(function (k) {
      var name = oldScripts[k];
      if (!name) return;
      out.user.push({ id: uid('hk'), name: '', keys: k, steps: [{ t: 'cmd', name: name }], enabled: true });
    });
    // A new default never steals a combo an existing script binding holds.
    var taken = {};
    out.user.forEach(function (b) { taken[canonical(b.keys)] = 1; });
    NEW_DEFAULTS.forEach(function (id) { if (out.builtins[id] == null && taken[canonical(DEFAULT_KEYS[id])]) out.builtins[id] = ''; });
    writeJSON(KM_KEY, out);
    return out;
  }
  // Later-added defaults, for installs that already have a v2 keymap.
  (function claimNewDefaults() {
    var seen = km.seenDefaults || [];
    var changed = false;
    NEW_DEFAULTS.forEach(function (id) {
      if (seen.indexOf(id) >= 0) return;
      seen.push(id); changed = true;
      if (km.builtins[id] != null) return;
      var c = canonical(DEFAULT_KEYS[id]);
      if (km.user.some(function (b) { return canonical(b.keys) === c; })) km.builtins[id] = '';
    });
    if (changed) { km.seenDefaults = seen; writeJSON(KM_KEY, km); }
  })();

  function builtinKeys(id) { return km.builtins[id] != null ? km.builtins[id] : (DEFAULT_KEYS[id] || ''); }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function saveKeymap() {
    writeJSON(KM_KEY, km);
    // Legacy read-only views for modules that still read them.
    var legacy = {};
    Object.keys(DEFAULT_KEYS).forEach(function (id) { legacy[id] = builtinKeys(id); });
    writeJSON('cade-hotkeys', legacy);
    var ls = {};
    km.user.forEach(function (b) { if (b.keys && b.enabled !== false) ls[b.keys] = bindingName(b); });
    writeJSON('cade-script-hotkeys', ls);
    updateMenuKbds();
    emit();
  }
  function saveMacros() { writeJSON(MAC_KEY, macros); emit(); try { if (pickerOpen && typeof _pickerFilter === 'function') _pickerFilter(); } catch (e) {} }
  function saveMState() { writeJSON(MST_KEY, mstate); }

  function updateMenuKbds() {
    var set = function (id, a) { var el = document.getElementById(id); if (el) el.textContent = fmtText(builtinKeys(a)); };
    set('kbd-picker', 'openPicker'); set('kbd-rerun', 'rerunScript'); set('kbd-clear', 'clearEditor'); set('kbd-import', 'importFiles');
    set('kbd-import-folder', 'importFolder'); set('kbd-upload', 'uploadFiles'); set('kbd-sync', 'openSync'); set('kbd-force-sync', 'forceSync');
    set('kbd-find', 'findReplace'); set('kbd-goto', 'gotoLine');
  }

  // ================================================================== commands (scripts + widgets)
  function commandRows() {
    try { return pickerSource().filter(function (s) { return !s.__macro; }); } catch (e) { return []; }
  }
  function findCommand(name) {
    var k = String(name || '').toLowerCase();
    return commandRows().filter(function (s) { return (s.name || '').toLowerCase() === k; })[0] || null;
  }
  // Run a palette row by name and wait for it (lazy modules load first).
  function runCommand(name, quiet) {
    var item = findCommand(name);
    if (!item) { toast('Script "' + name + '" not found', 'error', 3000); return Promise.resolve(false); }
    if (item.__widget) { try { item.__widget.open(); } catch (e) { console.error(e); } return Promise.resolve(true); }
    var go = function (real) { return Promise.resolve(executeScript(real, false, { toast: !quiet })).then(function () { return true; }); };
    if (item.__pendingEntry || !item.code) {
      var m = _manifestById.get(item.__moduleId);
      if (!m) { toast('Script "' + name + '" is not available', 'error', 3000); return Promise.resolve(false); }
      return loadModule(m).then(function () {
        var real = scripts.filter(function (s) { return s.name === item.name && s.code && !s.__pendingEntry; })[0];
        if (!real) { toast('Module did not register: ' + item.name, 'error', 3000); return false; }
        return go(real);
      }, function () { toast('Failed to load ' + item.name, 'error', 3000); return false; });
    }
    return go(item);
  }

  // ================================================================== templates for text steps
  function wordAt(state, pos) {
    var l = state.doc.lineAt(pos), t = l.text, i = pos - l.from, a = i, b = i;
    while (a > 0 && /[\w\-]/.test(t[a - 1])) a--;
    while (b < t.length && /[\w\-]/.test(t[b])) b++;
    return t.slice(a, b);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function expand(tpl) {
    tpl = String(tpl == null ? '' : tpl);
    if (tpl.indexOf('{') < 0) return Promise.resolve(tpl);
    var e = ed(), s = e.state, sel = s.selection.main, now = new Date();
    var needClip = /\{clipboard\}/.test(tpl);
    return (needClip && navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText().catch(function () { return ''; }) : Promise.resolve('')).then(function (clip) {
      return tpl.replace(/\{(\w+)(?::([^}]*))?\}/g, function (all, k, arg) {
        switch (k) {
          case 'selection': return s.sliceDoc(sel.from, sel.to);
          case 'line': return s.doc.lineAt(sel.head).text;
          case 'word': return wordAt(s, sel.head);
          case 'room': return activeRoom || '';
          case 'date': return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
          case 'time': return pad(now.getHours()) + ':' + pad(now.getMinutes());
          case 'iso': return now.toISOString();
          case 'utc': return pad(now.getUTCHours()) + ':' + pad(now.getUTCMinutes());
          case 'weekday': return now.toLocaleDateString(undefined, { weekday: 'long' });
          case 'clipboard': return clip;
          case 'counter': return String(mstate.counters[arg || 'count'] || 0);
          case 'n': return '\n';
          default: return all;
        }
      });
    });
  }
  var TOKENS_HINT = 'Tokens: {selection} {line} {word} {room} {date} {time} {utc} {iso} {weekday} {clipboard} {counter:name} {n}';

  // ================================================================== step types
  // Field types the UI understands: action, cmd, macro, number, text, textarea,
  // select (options), room, flag, counter.
  var STEP_TYPES = {
    action: { label: 'Command', icon: '⌘', fields: [{ k: 'id', type: 'action' }], summary: function (s) { var a = ACTION_BY_ID[s.id]; return a ? a.label : 'Unknown command'; },
      run: function (s) { var a = ACTION_BY_ID[s.id]; if (!a) return; return a.run(); } },
    cmd: { label: 'Script / widget', icon: '▶', fields: [{ k: 'name', type: 'cmd' }], summary: function (s) { return s.name || 'Pick a script'; },
      run: function (s, ctx) { return runCommand(s.name, ctx.quiet); } },
    macro: { label: 'Run macro', icon: '⚡', accent: 'vio', fields: [{ k: 'id', type: 'macro' }], summary: function (s) { var m = getMacro(s.id); return m ? m.name : 'Missing macro'; },
      run: function (s, ctx) { return runMacro(s.id, { depth: (ctx.depth || 0) + 1, quiet: true }); } },
    wait: { label: 'Wait', icon: '⏱', fields: [{ k: 'ms', type: 'number', min: 0, max: 600000, step: 50, unit: 'ms', def: 300 }], summary: function (s) { return 'Wait ' + (s.ms || 0) + ' ms'; },
      run: function (s) { return sleep(Math.max(0, Math.min(600000, +s.ms || 0))); } },
    insert: { label: 'Insert text', icon: '✎', fields: [{ k: 'text', type: 'textarea', hint: TOKENS_HINT }], summary: function (s) { return 'Insert “' + short(s.text) + '”'; },
      run: function (s) { return expand(s.text).then(function (t) { var e = ed(), r = e.state.selection.main; dispatch({ changes: { from: r.from, to: r.to, insert: t }, selection: { anchor: r.from + t.length } }); }); } },
    wrap: { label: 'Wrap selection', icon: '⟦⟧', fields: [{ k: 'before', type: 'text', label: 'Before' }, { k: 'after', type: 'text', label: 'After' }],
      summary: function (s) { return 'Wrap in ' + (s.before || '') + '…' + (s.after || ''); },
      run: function (s) {
        var e = ed(), r = e.state.selection.main, b = s.before || '', a = s.after || '';
        var from = r.from, to = r.to;
        if (r.empty) { var l = e.state.doc.lineAt(r.head); from = l.from; to = l.to; }
        var inner = e.state.sliceDoc(from, to);
        dispatch({ changes: { from: from, to: to, insert: b + inner + a }, selection: { anchor: from + b.length, head: from + b.length + inner.length } });
      } },
    linePrefix: { label: 'Toggle line prefix', icon: '⇥', fields: [{ k: 'prefix', type: 'text', label: 'Prefix', def: '- ' }], summary: function (s) { return 'Toggle prefix “' + (s.prefix || '') + '”'; },
      run: function (s) {
        var e = ed(), st2 = e.state, r = st2.selection.main, p = s.prefix || '';
        var a = st2.doc.lineAt(r.from).number, b = st2.doc.lineAt(r.to).number, lines = [], all = true;
        for (var i = a; i <= b; i++) { var l = st2.doc.line(i); lines.push(l); if (l.text.indexOf(p) !== 0) all = false; }
        dispatch({ changes: lines.map(function (l) { return all ? { from: l.from, to: l.from + p.length } : { from: l.from, insert: p }; }) });
      } },
    replace: { label: 'Find & replace in selection/doc', icon: '⇋', fields: [{ k: 'find', type: 'text', label: 'Find (regex)' }, { k: 'repl', type: 'text', label: 'Replace with' }, { k: 'scope', type: 'select', options: [{ value: 'sel', label: 'Selection (or line)' }, { value: 'doc', label: 'Whole document' }], def: 'sel' }],
      summary: function (s) { return 'Replace /' + (s.find || '') + '/ → ' + (s.repl || ''); },
      run: function (s) {
        var re; try { re = new RegExp(s.find || '', 'g'); } catch (x) { toast('Bad regex: ' + x.message, 'error'); return; }
        var e = ed(), r = e.state.selection.main, from, to;
        if (s.scope === 'doc') { from = 0; to = e.state.doc.length; }
        else if (r.empty) { var l = e.state.doc.lineAt(r.head); from = l.from; to = l.to; } else { from = r.from; to = r.to; }
        var t = e.state.sliceDoc(from, to), n = t.replace(re, s.repl || '');
        if (n !== t) dispatch({ changes: { from: from, to: to, insert: n } });
      } },
    copy: { label: 'Copy text to clipboard', icon: '⎘', fields: [{ k: 'text', type: 'text', hint: TOKENS_HINT, def: '{selection}' }], summary: function (s) { return 'Copy “' + short(s.text) + '”'; },
      run: function (s) { return expand(s.text).then(function (t) { return navigator.clipboard.writeText(t); }); } },
    url: { label: 'Open URL', icon: '↗', fields: [{ k: 'url', type: 'text', hint: 'e.g. https://www.google.com/search?q={selection} — tokens are URL-encoded', def: 'https://www.google.com/search?q={selection}' }],
      summary: function (s) { return 'Open ' + short(s.url, 40); },
      run: function (s) {
        // expand tokens one by one so each value is URL-encoded
        var parts = String(s.url || '').split(/(\{\w+(?::[^}]*)?\})/);
        return Promise.all(parts.map(function (p) { return /^\{/.test(p) ? expand(p).then(encodeURIComponent) : p; })).then(function (a) {
          var u = a.join('');
          if (!/^https?:\/\//i.test(u)) { toast('Only http(s) links can be opened', 'error'); return; }
          window.open(u, '_blank', 'noopener');
        });
      } },
    room: { label: 'Switch to room', icon: '⇄', fields: [{ k: 'room', type: 'room' }], summary: function (s) { return 'Go to room “' + (s.room || '') + '”'; },
      run: function (s) { if (s.room && rooms.indexOf(s.room) >= 0) return window.switchRoom(s.room); toast('No room named "' + s.room + '"', 'error'); } },
    toast: { label: 'Show message', icon: '💬', fields: [{ k: 'text', type: 'text', hint: TOKENS_HINT }, { k: 'kind', type: 'select', options: [{ value: 'info', label: 'Info' }, { value: 'success', label: 'Success' }, { value: 'error', label: 'Alert' }], def: 'info' }],
      summary: function (s) { return 'Say “' + short(s.text) + '”'; },
      run: function (s) { return expand(s.text).then(function (t) { toast(t, s.kind || 'info', 3000); }); } },
    flag: { label: 'Set flag', icon: '⚑', fields: [{ k: 'name', type: 'flag' }, { k: 'to', type: 'select', options: [{ value: 'toggle', label: 'Toggle' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }], def: 'toggle' }],
      summary: function (s) { return (s.to === 'on' ? 'Turn on' : s.to === 'off' ? 'Turn off' : 'Toggle') + ' flag “' + (s.name || '') + '”'; },
      run: function (s) { var k = s.name || 'flag'; mstate.flags[k] = s.to === 'on' ? true : s.to === 'off' ? false : !mstate.flags[k]; saveMState(); } },
    counter: { label: 'Change counter', icon: '±', fields: [{ k: 'name', type: 'counter' }, { k: 'op', type: 'select', options: [{ value: 'add', label: 'Add' }, { value: 'set', label: 'Set to' }], def: 'add' }, { k: 'n', type: 'number', def: 1, step: 1 }],
      summary: function (s) { return (s.op === 'set' ? 'Set ' : 'Add ' + (s.n != null ? s.n : 1) + ' to ') + 'counter “' + (s.name || '') + '”' + (s.op === 'set' ? ' to ' + (s.n || 0) : ''); },
      run: function (s) { var k = s.name || 'count', v = +s.n || 0; mstate.counters[k] = s.op === 'set' ? v : (+mstate.counters[k] || 0) + v; saveMState(); } },
    stop: { label: 'Stop', icon: '■', fields: [], summary: function () { return 'Stop (skip remaining steps)'; }, run: function (s, ctx) { ctx.stopped = true; } }
  };
  function short(t, n) { t = String(t == null ? '' : t).replace(/\n/g, '⏎'); n = n || 28; return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function stepSummary(s) { var T = STEP_TYPES[s && s.t]; return T ? T.summary(s) : 'Unknown step'; }
  function stepIcon(s) { var T = STEP_TYPES[s && s.t]; if (s && s.t === 'action' && ACTION_BY_ID[s.id]) return ACTION_BY_ID[s.id].icon; if (s && s.t === 'cmd') { var c = findCommand(s.name); return c && c.icon && c.icon.charAt(0) !== '<' ? c.icon : '▶'; } return T ? T.icon : '?'; }

  function runSteps(steps, ctx) {
    ctx = ctx || {};
    var i = 0;
    var next = function () {
      if (ctx.stopped || i >= (steps || []).length) return Promise.resolve();
      var s = steps[i++], T = STEP_TYPES[s && s.t];
      if (!T) return next();
      var r;
      try { r = T.run(s, ctx); } catch (e) { console.error('Hotkey step failed', s, e); toast('Step failed: ' + (e && e.message), 'error', 4000); return Promise.resolve(); }
      return Promise.resolve(r).catch(function (e) { console.error('Hotkey step failed', s, e); toast('Step failed: ' + (e && e.message), 'error', 4000); }).then(next);
    };
    return next();
  }

  // ================================================================== conditions
  var CMP = [{ value: '<', label: '<' }, { value: '<=', label: '≤' }, { value: '=', label: '=' }, { value: '!=', label: '≠' }, { value: '>=', label: '≥' }, { value: '>', label: '>' }, { value: 'between', label: 'between' }];
  function cmpNum(v, op, a, b) {
    v = +v; a = +a; b = +b;
    switch (op) { case '<': return v < a; case '<=': return v <= a; case '=': return v === a; case '!=': return v !== a; case '>=': return v >= a; case '>': return v > a;
      case 'between': return v >= Math.min(a, b) && v <= Math.max(a, b); }
    return false;
  }
  var TEXT_OPS = [{ value: 'contains', label: 'contains' }, { value: 'is', label: 'is exactly' }, { value: 'starts', label: 'starts with' }, { value: 'ends', label: 'ends with' },
    { value: 'regex', label: 'matches regex' }, { value: 'empty', label: 'is empty' }, { value: 'number', label: 'is a number' }, { value: 'url', label: 'is a URL' },
    { value: 'email', label: 'is an email' }, { value: 'upper', label: 'is ALL CAPS' }, { value: 'lower', label: 'is lowercase' }, { value: 'json', label: 'is valid JSON' }, { value: 'date', label: 'is a date' }];
  var NO_VALUE_OPS = { empty: 1, number: 1, url: 1, email: 1, upper: 1, lower: 1, json: 1, date: 1 };
  function textTest(t, op, val, cs) {
    t = String(t == null ? '' : t);
    var a = cs ? t : t.toLowerCase(), v = cs ? String(val || '') : String(val || '').toLowerCase();
    switch (op) {
      case 'contains': return a.indexOf(v) >= 0;
      case 'is': return a === v;
      case 'starts': return a.indexOf(v) === 0;
      case 'ends': return v === '' || a.slice(-v.length) === v;
      case 'regex': try { return new RegExp(val || '', cs ? '' : 'i').test(t); } catch (e) { return false; }
      case 'empty': return !t.trim();
      case 'number': return /^\s*[-+]?(\d[\d,]*\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(t);
      case 'url': return /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(t);
      case 'email': return /^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/.test(t);
      case 'upper': return /[A-Z]/.test(t) && t === t.toUpperCase();
      case 'lower': return /[a-z]/.test(t) && t === t.toLowerCase();
      case 'json': try { JSON.parse(t); return !!t.trim(); } catch (e) { return false; }
      case 'date': return !!t.trim() && !isNaN(Date.parse(t.trim()));
    }
    return false;
  }
  var SUBJECTS = [
    { value: 'selection', label: 'Selection' }, { value: 'line', label: 'Current line' }, { value: 'word', label: 'Word at cursor' },
    { value: 'before', label: 'Line text before cursor' }, { value: 'after', label: 'Line text after cursor' },
    { value: 'prevLine', label: 'Previous line' }, { value: 'nextLine', label: 'Next line' }, { value: 'doc', label: 'Whole document' },
    { value: 'room', label: 'Room name' }, { value: 'workspace', label: 'Workspace filter name' }, { value: 'clipboard', label: 'Clipboard' },
    { value: 'lastScript', label: 'Last script run' }
  ];
  // A lazily-computed snapshot of the editor for one evaluation.
  function snapshot() {
    var e = ed(), s = e.state, r = s.selection.main, l = s.doc.lineAt(r.head);
    var snap = { state: s, sel: r, line: l, doc: s.doc, now: new Date(), _clip: null };
    snap.text = function (subj) {
      switch (subj) {
        case 'selection': return s.sliceDoc(r.from, r.to);
        case 'line': return l.text;
        case 'word': return wordAt(s, r.head);
        case 'before': return l.text.slice(0, r.head - l.from);
        case 'after': return l.text.slice(r.head - l.from);
        case 'prevLine': return l.number > 1 ? s.doc.line(l.number - 1).text : '';
        case 'nextLine': return l.number < s.doc.lines ? s.doc.line(l.number + 1).text : '';
        case 'doc': return s.doc.toString();
        case 'room': return activeRoom || '';
        case 'workspace': try { var w = workspaces.filter(function (x) { return x.id === activeWorkspace; })[0]; return w ? w.name : activeWorkspace; } catch (x) { return ''; }
        case 'clipboard': return snap._clip || '';
        case 'lastScript': return lastScript ? lastScript.name : '';
      }
      return '';
    };
    return snap;
  }
  function inCodeBlock(snap) {
    var fences = 0;
    for (var i = 1; i < snap.line.number; i++) if (/^\s*(```|~~~)/.test(snap.doc.line(i).text)) fences++;
    return fences % 2 === 1;
  }
  function hhmm(str) { var m = /^(\d{1,2}):(\d{2})/.exec(String(str || '')); return m ? (+m[1]) * 60 + (+m[2]) : NaN; }
  var LINE_KINDS = [
    { value: 'bullet', label: 'a bullet list item', re: /^\s*[-*+•]\s+(?!\[[ xX]\])/ },
    { value: 'numbered', label: 'a numbered list item', re: /^\s*\d+[.)]\s+/ },
    { value: 'anylist', label: 'any list item', re: /^\s*([-*+•]|\d+[.)])\s+/ },
    { value: 'todo', label: 'a to-do (any)', re: /^\s*([-*+]\s+)?\[[ xX]\]/ },
    { value: 'todoOpen', label: 'an unchecked to-do', re: /^\s*([-*+]\s+)?\[ \]/ },
    { value: 'todoDone', label: 'a checked to-do', re: /^\s*([-*+]\s+)?\[[xX]\]/ },
    { value: 'heading', label: 'a heading (any level)', re: /^#{1,6}\s/ },
    { value: 'h1', label: 'a level-1 heading', re: /^#\s/ },
    { value: 'h2', label: 'a level-2 heading', re: /^##\s/ },
    { value: 'h3', label: 'a level-3 heading', re: /^###\s/ },
    { value: 'quote', label: 'a quote', re: /^\s*>/ },
    { value: 'fence', label: 'a code fence line', re: /^\s*(```|~~~)/ },
    { value: 'table', label: 'a table row', re: /^\s*\|.*\|\s*$/ },
    { value: 'hr', label: 'a divider (---)', re: /^\s*([-*_])(\s*\1){2,}\s*$/ },
    { value: 'link', label: 'containing a link', re: /(https?:\/\/\S+|\[[^\]]+\]\([^)]+\))/ },
    { value: 'tag', label: 'containing a ¥tag', fn: function (t) { var s = (typeof _tagSentinel !== 'undefined' ? _tagSentinel : '¥'); return t.indexOf(s) >= 0; } },
    { value: 'indented', label: 'indented', re: /^(\t| {2,})\S/ },
    { value: 'empty', label: 'empty / blank', re: /^\s*$/ }
  ];
  var ENV = [
    { value: 'touch', label: 'Touch device', test: function () { return matchMedia('(pointer:coarse)').matches; } },
    { value: 'phone', label: 'Phone-width screen', test: function () { return innerWidth <= 600; } },
    { value: 'dark', label: 'Dark theme', test: function () { return currentTheme === 'dark'; } },
    { value: 'online', label: 'Online', test: function () { return navigator.onLine; } },
    { value: 'sync', label: 'Sync set up', test: function () { try { return _syncConfigured(); } catch (e) { return false; } } },
    { value: 'mac', label: 'Mac / iOS', test: function () { return IS_MAC || /iPhone|iPad/.test(navigator.platform); } },
    { value: 'windows', label: 'Windows', test: function () { return /Win/.test(navigator.platform); } },
    { value: 'zen', label: 'Zen mode on', test: function () { return document.body.classList.contains('zen'); } },
    { value: 'readonly', label: 'Read-only mode on', test: function () { return !!_readOnly; } },
    { value: 'split', label: 'Split view open', test: function () { var w = document.querySelector('.editor-wrap'); return !!(w && w.classList.contains('split')); } },
    { value: 'find', label: 'Find panel open', test: function () { return !!searchState.open; } },
    { value: 'panel', label: 'A widget panel is open', test: function () { return !!document.querySelector('.cade-panel:not(.cade-minimized)'); } },
    { value: 'sidebar', label: 'Sidebar shown', test: function () { return document.body.classList.contains('sidebar-on'); } },
    { value: 'focused', label: 'Editor has focus', test: function () { return ed().hasFocus; } }
  ];
  var DAYS = [{ value: 1, label: 'Mon' }, { value: 2, label: 'Tue' }, { value: 3, label: 'Wed' }, { value: 4, label: 'Thu' }, { value: 5, label: 'Fri' }, { value: 6, label: 'Sat' }, { value: 0, label: 'Sun' }];
  var MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map(function (m, i) { return { value: i, label: m }; });
  var lastFire = {};   // macro id → time it last ran (double-tap detection)

  // Condition types. fields drive the editor UI; test(args, snap, ctx) → bool|Promise<bool>.
  var CONDITIONS = {
    always: { label: 'Always', fields: [], test: function () { return true; } },
    'sel.has': { label: 'Text is selected', fields: [], test: function (a, s) { return !s.sel.empty; } },
    'sel.multi': { label: 'Several cursors / selections', fields: [], test: function (a, s) { return s.state.selection.ranges.length > 1; } },
    'sel.lines': { label: 'Selection spans several lines', fields: [], test: function (a, s) { return !s.sel.empty && s.doc.lineAt(s.sel.from).number !== s.doc.lineAt(s.sel.to).number; } },
    'sel.len': { label: 'Selection length', fields: [{ k: 'cmp', type: 'cmp', def: '>' }, { k: 'n', type: 'number', def: 0, unit: 'chars' }, { k: 'n2', type: 'number', def: 100, showIf: { cmp: 'between' } }],
      test: function (a, s) { return cmpNum(s.sel.to - s.sel.from, a.cmp, a.n, a.n2); } },
    text: { label: 'Text test', fields: [{ k: 'subj', type: 'select', options: SUBJECTS, def: 'line' }, { k: 'op', type: 'select', options: TEXT_OPS, def: 'contains' },
      { k: 'val', type: 'text', placeholder: 'value', hideIf: { op: Object.keys(NO_VALUE_OPS) } }, { k: 'cs', type: 'bool', label: 'Aa', tip: 'Case-sensitive' }],
      test: function (a, s) {
        if (a.subj === 'clipboard' && s._clip == null) return (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText().catch(function () { return ''; }) : Promise.resolve('')).then(function (c) { s._clip = c; return textTest(c, a.op, a.val, a.cs); });
        return textTest(s.text(a.subj), a.op, a.val, a.cs);
      } },
    'line.kind': { label: 'Current line is', fields: [{ k: 'kind', type: 'select', options: LINE_KINDS, def: 'bullet' }],
      test: function (a, s) { var k = LINE_KINDS.filter(function (x) { return x.value === a.kind; })[0]; if (!k) return false; return k.fn ? k.fn(s.line.text) : k.re.test(s.line.text); } },
    'line.code': { label: 'Cursor is inside a code block', fields: [], test: function (a, s) { return inCodeBlock(s); } },
    'line.num': { label: 'Line number', fields: [{ k: 'cmp', type: 'cmp', def: '=' }, { k: 'n', type: 'number', def: 1 }, { k: 'n2', type: 'number', def: 10, showIf: { cmp: 'between' } }],
      test: function (a, s) { return cmpNum(s.line.number, a.cmp, a.n, a.n2); } },
    'line.first': { label: 'On the first line', fields: [], test: function (a, s) { return s.line.number === 1; } },
    'line.last': { label: 'On the last line', fields: [], test: function (a, s) { return s.line.number === s.doc.lines; } },
    'line.indent': { label: 'Indent depth', fields: [{ k: 'cmp', type: 'cmp', def: '>=' }, { k: 'n', type: 'number', def: 1, unit: 'levels' }],
      test: function (a, s) { var m = /^[\t ]*/.exec(s.line.text)[0]; var lv = (m.match(/\t/g) || []).length + Math.floor(m.replace(/\t/g, '').length / 2); return cmpNum(lv, a.cmp, a.n); } },
    'cur.pos': { label: 'Cursor is at', fields: [{ k: 'where', type: 'select', options: [{ value: 'lineStart', label: 'start of line' }, { value: 'lineEnd', label: 'end of line' }, { value: 'textStart', label: 'start of line text (after indent/marker)' }, { value: 'docStart', label: 'start of document' }, { value: 'docEnd', label: 'end of document' }, { value: 'wordEnd', label: 'end of a word' }], def: 'lineEnd' }],
      test: function (a, s) {
        var h2 = s.sel.head, l = s.line;
        switch (a.where) {
          case 'lineStart': return h2 === l.from;
          case 'lineEnd': return h2 === l.to;
          case 'textStart': { var m = /^\s*([-*+•]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|#{1,6}\s+|>\s*)?/.exec(l.text); return h2 - l.from === (m ? m[0].length : 0); }
          case 'docStart': return h2 === 0;
          case 'docEnd': return h2 === s.doc.length;
          case 'wordEnd': { var c0 = l.text[h2 - l.from - 1], c1 = l.text[h2 - l.from]; return !!c0 && /\w/.test(c0) && !(c1 && /\w/.test(c1)); }
        }
        return false;
      } },
    'cur.char': { label: 'Character before cursor', fields: [{ k: 'op', type: 'select', options: [{ value: 'is', label: 'is' }, { value: 'in', label: 'is one of' }, { value: 'space', label: 'is whitespace' }, { value: 'none', label: 'is nothing (line start)' }], def: 'is' }, { k: 'val', type: 'text', placeholder: 'char(s)', width: 70, hideIf: { op: ['space', 'none'] } }],
      test: function (a, s) {
        var i = s.sel.head - s.line.from, c = i > 0 ? s.line.text[i - 1] : '';
        if (a.op === 'none') return !c;
        if (a.op === 'space') return !!c && /\s/.test(c);
        if (a.op === 'in') return !!c && String(a.val || '').indexOf(c) >= 0;
        return c === String(a.val || '');
      } },
    'doc.empty': { label: 'Document is empty', fields: [], test: function (a, s) { return !s.doc.toString().trim(); } },
    'doc.count': { label: 'Document size', fields: [{ k: 'what', type: 'select', options: [{ value: 'lines', label: 'lines' }, { value: 'words', label: 'words' }, { value: 'chars', label: 'characters' }, { value: 'todos', label: 'open to-dos' }], def: 'lines' }, { k: 'cmp', type: 'cmp', def: '>' }, { k: 'n', type: 'number', def: 100 }, { k: 'n2', type: 'number', def: 1000, showIf: { cmp: 'between' } }],
      test: function (a, s) {
        var v, t;
        if (a.what === 'lines') v = s.doc.lines;
        else if (a.what === 'chars') v = s.doc.length;
        else { t = s.doc.toString(); v = a.what === 'words' ? (t.match(/\S+/g) || []).length : (t.match(/^\s*([-*+]\s+)?\[ \]/gm) || []).length; }
        return cmpNum(v, a.cmp, a.n, a.n2);
      } },
    'room.ws': { label: 'Room is in workspace', fields: [{ k: 'ws', type: 'workspace' }], test: function (a) { try { return getRoomWorkspaceIds(activeRoom).indexOf(a.ws) >= 0; } catch (e) { return false; } } },
    'room.flag': { label: 'Room is', fields: [{ k: 'flag', type: 'select', options: [{ value: 'pinned', label: 'pinned' }, { value: 'archived', label: 'archived' }, { value: 'synconly', label: 'sync-only' }, { value: 'temp', label: 'a temp room' }, { value: 'inbox', label: 'the clip inbox' }], def: 'pinned' }],
      test: function (a) {
        try {
          if (a.flag === 'pinned') return roomIsPinned(activeRoom);
          if (a.flag === 'archived') return roomIsArchived(activeRoom);
          if (a.flag === 'synconly') return roomIsSyncOnly(activeRoom);
          if (a.flag === 'temp') return /^temp_/.test(activeRoom || '');
          if (a.flag === 'inbox') return activeRoom === (window.Settings && Settings.get('capture.inbox'));
        } catch (e) {}
        return false;
      } },
    'room.count': { label: 'Number of rooms', fields: [{ k: 'cmp', type: 'cmp', def: '>' }, { k: 'n', type: 'number', def: 10 }], test: function (a) { return cmpNum(rooms.length, a.cmp, a.n); } },
    'time.clock': { label: 'Time of day', fields: [{ k: 'zone', type: 'select', options: [{ value: 'local', label: 'Local' }, { value: 'utc', label: 'UTC' }], def: 'local' }, { k: 'cmp', type: 'select', options: [{ value: 'before', label: 'is before' }, { value: 'after', label: 'is at/after' }, { value: 'between', label: 'is between' }], def: 'before' }, { k: 't1', type: 'time', def: '10:00' }, { k: 't2', type: 'time', def: '15:00', showIf: { cmp: 'between' } }],
      test: function (a, s) {
        var d = s.now, m = a.zone === 'utc' ? d.getUTCHours() * 60 + d.getUTCMinutes() : d.getHours() * 60 + d.getMinutes();
        var t1 = hhmm(a.t1), t2 = hhmm(a.t2);
        if (a.cmp === 'before') return m < t1;
        if (a.cmp === 'after') return m >= t1;
        return t1 <= t2 ? (m >= t1 && m < t2) : (m >= t1 || m < t2);   // wraps past midnight
      } },
    'time.dow': { label: 'Day of week is', fields: [{ k: 'days', type: 'multi', options: DAYS, def: [1, 2, 3, 4, 5] }, { k: 'zone', type: 'select', options: [{ value: 'local', label: 'Local' }, { value: 'utc', label: 'UTC' }], def: 'local' }],
      test: function (a, s) { var d = a.zone === 'utc' ? s.now.getUTCDay() : s.now.getDay(); return (a.days || []).map(Number).indexOf(d) >= 0; } },
    'time.weekend': { label: 'It is the weekend', fields: [], test: function (a, s) { var d = s.now.getDay(); return d === 0 || d === 6; } },
    'time.date': { label: 'Date', fields: [{ k: 'cmp', type: 'select', options: [{ value: 'on', label: 'is' }, { value: 'before', label: 'is before' }, { value: 'after', label: 'is after' }, { value: 'between', label: 'is between' }], def: 'on' }, { k: 'd1', type: 'date' }, { k: 'd2', type: 'date', showIf: { cmp: 'between' } }],
      test: function (a, s) {
        var t = s.now.getFullYear() + '-' + pad(s.now.getMonth() + 1) + '-' + pad(s.now.getDate());
        if (a.cmp === 'on') return t === a.d1; if (a.cmp === 'before') return t < a.d1; if (a.cmp === 'after') return t > a.d1;
        return t >= (a.d1 || '') && t <= (a.d2 || '9999');
      } },
    'time.month': { label: 'Month is', fields: [{ k: 'months', type: 'multi', options: MONTHS, def: [] }], test: function (a, s) { return (a.months || []).map(Number).indexOf(s.now.getMonth()) >= 0; } },
    'time.dom': { label: 'Day of month', fields: [{ k: 'cmp', type: 'cmp', def: '=' }, { k: 'n', type: 'number', def: 1, min: 1, max: 31 }, { k: 'n2', type: 'number', def: 15, showIf: { cmp: 'between' } }], test: function (a, s) { return cmpNum(s.now.getDate(), a.cmp, a.n, a.n2); } },
    'time.hour': { label: 'Hour of day', fields: [{ k: 'zone', type: 'select', options: [{ value: 'local', label: 'Local' }, { value: 'utc', label: 'UTC' }], def: 'utc' }, { k: 'cmp', type: 'cmp', def: '<' }, { k: 'n', type: 'number', def: 10, min: 0, max: 23 }, { k: 'n2', type: 'number', def: 15, showIf: { cmp: 'between' } }],
      test: function (a, s) { return cmpNum(a.zone === 'utc' ? s.now.getUTCHours() : s.now.getHours(), a.cmp, a.n, a.n2); } },
    env: { label: 'Environment', fields: [{ k: 'what', type: 'select', options: ENV, def: 'touch' }], test: function (a) { var e = ENV.filter(function (x) { return x.value === a.what; })[0]; try { return !!(e && e.test()); } catch (x) { return false; } } },
    flag: { label: 'Flag is on', fields: [{ k: 'name', type: 'flag' }], test: function (a) { return !!mstate.flags[a.name || 'flag']; } },
    counter: { label: 'Counter', fields: [{ k: 'name', type: 'counter' }, { k: 'cmp', type: 'cmp', def: '>=' }, { k: 'n', type: 'number', def: 1 }, { k: 'n2', type: 'number', def: 10, showIf: { cmp: 'between' } }], test: function (a) { return cmpNum(+mstate.counters[a.name || 'count'] || 0, a.cmp, a.n, a.n2); } },
    repeat: { label: 'Pressed again within', fields: [{ k: 'ms', type: 'number', def: 400, unit: 'ms', min: 50 }], test: function (a, s, ctx) { var t = lastFire[ctx.macroId]; return !!t && (Date.now() - t) <= (+a.ms || 400); } },
    chance: { label: 'Random chance', fields: [{ k: 'pct', type: 'number', def: 50, min: 0, max: 100, unit: '%' }], test: function (a) { return Math.random() * 100 < (+a.pct || 0); } },
    macro: { label: 'Another macro’s first rule holds', fields: [{ k: 'id', type: 'macro' }], test: function (a, s, ctx) { var m = getMacro(a.id); if (!m || !m.rules || !m.rules[0] || (ctx.depth || 0) > 6) return false; return evalGroup(m.rules[0].when, s, { macroId: m.id, depth: (ctx.depth || 0) + 1 }); } }
  };
  // The "add condition" catalogue: presets over the condition types.
  var CONDITION_PRESETS = [
    ['Selection', 'Text is selected', { c: 'sel.has' }, 'range highlighted'],
    ['Selection', 'Nothing is selected', { c: 'sel.has', not: true }, 'no range caret only'],
    ['Selection', 'Several cursors', { c: 'sel.multi' }, 'multi cursor'],
    ['Selection', 'Selection spans several lines', { c: 'sel.lines' }, 'multiline block'],
    ['Selection', 'Selection length…', { c: 'sel.len', cmp: '>', n: 0 }, 'chars size'],
    ['Selection', 'Selected text…', { c: 'text', subj: 'selection', op: 'contains' }, 'contains regex'],
    ['Selection', 'Selection is a URL', { c: 'text', subj: 'selection', op: 'url' }, 'link'],
    ['Selection', 'Selection is a number', { c: 'text', subj: 'selection', op: 'number' }, 'numeric'],
    ['Selection', 'Selection is JSON', { c: 'text', subj: 'selection', op: 'json' }, ''],
    ['Current line', 'In a bulleted list', { c: 'line.kind', kind: 'bullet' }, 'bullet list dash'],
    ['Current line', 'In a numbered list', { c: 'line.kind', kind: 'numbered' }, 'ordered list'],
    ['Current line', 'In any list', { c: 'line.kind', kind: 'anylist' }, 'bullet numbered'],
    ['Current line', 'On a to-do item', { c: 'line.kind', kind: 'todo' }, 'checkbox task'],
    ['Current line', 'On an unchecked to-do', { c: 'line.kind', kind: 'todoOpen' }, 'checkbox task open'],
    ['Current line', 'On a checked to-do', { c: 'line.kind', kind: 'todoDone' }, 'checkbox task done'],
    ['Current line', 'On a heading', { c: 'line.kind', kind: 'heading' }, 'title h1 h2'],
    ['Current line', 'On a quote', { c: 'line.kind', kind: 'quote' }, 'blockquote'],
    ['Current line', 'On a table row', { c: 'line.kind', kind: 'table' }, ''],
    ['Current line', 'Line is empty', { c: 'line.kind', kind: 'empty' }, 'blank'],
    ['Current line', 'Line is…', { c: 'line.kind', kind: 'indented' }, 'kind type'],
    ['Current line', 'Line text…', { c: 'text', subj: 'line', op: 'contains' }, 'contains regex starts ends'],
    ['Current line', 'Inside a code block', { c: 'line.code' }, 'fence code'],
    ['Current line', 'Line number…', { c: 'line.num', cmp: '=', n: 1 }, ''],
    ['Current line', 'Indent depth…', { c: 'line.indent', cmp: '>=', n: 1 }, 'nested level'],
    ['Current line', 'On the first line', { c: 'line.first' }, 'top'],
    ['Current line', 'On the last line', { c: 'line.last' }, 'bottom'],
    ['Current line', 'Previous line…', { c: 'text', subj: 'prevLine', op: 'contains' }, 'above'],
    ['Current line', 'Next line…', { c: 'text', subj: 'nextLine', op: 'contains' }, 'below'],
    ['Cursor', 'Cursor at end of line', { c: 'cur.pos', where: 'lineEnd' }, 'caret'],
    ['Cursor', 'Cursor at start of line', { c: 'cur.pos', where: 'lineStart' }, 'caret home'],
    ['Cursor', 'Cursor at start of document', { c: 'cur.pos', where: 'docStart' }, 'caret top'],
    ['Cursor', 'Cursor at end of document', { c: 'cur.pos', where: 'docEnd' }, 'caret bottom'],
    ['Cursor', 'Word at cursor…', { c: 'text', subj: 'word', op: 'is' }, 'token'],
    ['Cursor', 'Text before cursor…', { c: 'text', subj: 'before', op: 'ends' }, 'prefix typed'],
    ['Cursor', 'Text after cursor…', { c: 'text', subj: 'after', op: 'empty' }, 'suffix'],
    ['Cursor', 'Character before cursor…', { c: 'cur.char', op: 'is' }, 'char previous'],
    ['Document', 'Document text…', { c: 'text', subj: 'doc', op: 'contains' }, 'contains XYZ regex'],
    ['Document', 'Document is empty', { c: 'doc.empty' }, 'blank new'],
    ['Document', 'Document size…', { c: 'doc.count', what: 'lines', cmp: '>', n: 100 }, 'lines words characters length'],
    ['Document', 'Open to-dos…', { c: 'doc.count', what: 'todos', cmp: '>', n: 0 }, 'tasks remaining'],
    ['Room & workspace', 'Room name…', { c: 'text', subj: 'room', op: 'is' }, 'room X note'],
    ['Room & workspace', 'Room is in workspace…', { c: 'room.ws' }, 'folder group'],
    ['Room & workspace', 'Room is pinned / archived / sync-only…', { c: 'room.flag', flag: 'pinned' }, 'temp inbox'],
    ['Room & workspace', 'Workspace filter name…', { c: 'text', subj: 'workspace', op: 'is' }, ''],
    ['Room & workspace', 'Number of rooms…', { c: 'room.count', cmp: '>', n: 10 }, ''],
    ['Time & date', 'Time of day (local)…', { c: 'time.clock', zone: 'local', cmp: 'before', t1: '12:00' }, 'morning afternoon evening clock'],
    ['Time & date', 'Time of day (UTC)…', { c: 'time.clock', zone: 'utc', cmp: 'before', t1: '10:00' }, 'utc gmt clock'],
    ['Time & date', 'Hour of day…', { c: 'time.hour', zone: 'utc', cmp: '<', n: 10 }, 'utc local'],
    ['Time & date', 'Day of week…', { c: 'time.dow', days: [1, 2, 3, 4, 5] }, 'weekday monday friday'],
    ['Time & date', 'It is the weekend', { c: 'time.weekend' }, 'saturday sunday'],
    ['Time & date', 'Date…', { c: 'time.date', cmp: 'on' }, 'calendar day'],
    ['Time & date', 'Month…', { c: 'time.month', months: [] }, 'season'],
    ['Time & date', 'Day of month…', { c: 'time.dom', cmp: '=', n: 1 }, ''],
    ['Environment', 'On a touch device', { c: 'env', what: 'touch' }, 'mobile phone tablet'],
    ['Environment', 'On a phone-width screen', { c: 'env', what: 'phone' }, 'mobile narrow'],
    ['Environment', 'Dark theme is on', { c: 'env', what: 'dark' }, 'night'],
    ['Environment', 'Online', { c: 'env', what: 'online' }, 'network offline'],
    ['Environment', 'Environment…', { c: 'env', what: 'zen' }, 'zen split find panel sidebar read-only sync mac windows'],
    ['Clipboard', 'Clipboard text…', { c: 'text', subj: 'clipboard', op: 'contains' }, 'paste copied'],
    ['Clipboard', 'Clipboard holds a URL', { c: 'text', subj: 'clipboard', op: 'url' }, 'link paste'],
    ['State & logic', 'Flag is on…', { c: 'flag', name: 'flag' }, 'toggle state variable'],
    ['State & logic', 'Counter…', { c: 'counter', name: 'count', cmp: '>=', n: 1 }, 'variable number'],
    ['State & logic', 'Pressed again quickly (double-tap)', { c: 'repeat', ms: 400 }, 'double tap twice'],
    ['State & logic', 'Random chance…', { c: 'chance', pct: 50 }, 'random coin'],
    ['State & logic', 'Last script run…', { c: 'text', subj: 'lastScript', op: 'is' }, 'previous'],
    ['State & logic', 'Another macro’s condition', { c: 'macro' }, 'reuse call'],
    ['State & logic', 'Always', { c: 'always' }, 'true']
  ].map(function (p) { return { group: p[0], label: p[1], cond: p[2], keywords: p[3] }; });

  function newCondition(preset) {
    var c = JSON.parse(JSON.stringify(preset.cond));
    var T = CONDITIONS[c.c];
    (T.fields || []).forEach(function (f) { if (c[f.k] === undefined && f.def !== undefined) c[f.k] = JSON.parse(JSON.stringify(f.def)); });
    if ((T.fields || []).some(function (f) { return f.type === 'workspace'; }) && c.ws == null) { try { c.ws = workspaces[0] ? workspaces[0].id : ''; } catch (e) {} }
    return c;
  }
  function evalItem(it, snap, ctx) {
    if (!it) return Promise.resolve(true);
    if (it.items) return evalGroup(it, snap, ctx);
    var T = CONDITIONS[it.c];
    if (!T) return Promise.resolve(false);
    var r;
    try { r = T.test(it, snap, ctx); } catch (e) { console.error('condition failed', it, e); r = false; }
    return Promise.resolve(r).then(function (v) { return it.not ? !v : !!v; }, function () { return !!it.not; });
  }
  function evalGroup(g, snap, ctx) {
    if (!g || !g.items || !g.items.length) return Promise.resolve(true);
    var op = g.op || 'all', i = 0;
    var step = function () {
      if (i >= g.items.length) return Promise.resolve(op === 'all' || op === 'none' ? true : false);
      return evalItem(g.items[i++], snap, ctx).then(function (v) {
        if (op === 'all' && !v) return false;
        if (op === 'any' && v) return true;
        if (op === 'none' && v) return false;
        return step();
      });
    };
    return step().then(function (v) { return g.not ? !v : v; });
  }
  function describeCond(it) {
    if (!it) return '';
    if (it.items) return '(' + it.items.map(describeCond).join(it.op === 'any' ? ' or ' : ' and ') + ')';
    var T = CONDITIONS[it.c];
    return (it.not ? 'not ' : '') + (T ? T.label : it.c);
  }

  // ================================================================== macros
  function getMacro(id) { return macros.filter(function (m) { return m.id === id; })[0] || null; }
  function macroByName(name) { var k = String(name || '').toLowerCase(); return macros.filter(function (m) { return (m.name || '').toLowerCase() === k; })[0] || null; }
  function newMacro(name) {
    return { id: uid('mc'), name: name || 'New macro', icon: '⚡', desc: '', inPicker: true,
      rules: [{ when: { op: 'all', items: [newCondition(CONDITION_PRESETS[0])] }, steps: [] }], otherwise: [], created: Date.now() };
  }
  function uniqueName(base) {
    var n = base, i = 2;
    while (macroByName(n)) n = base + ' ' + (i++);
    return n;
  }
  function saveMacro(m) {
    m.updated = Date.now();
    var i = macros.findIndex(function (x) { return x.id === m.id; });
    if (i >= 0) macros[i] = m; else macros.push(m);
    saveMacros();
    return m;
  }
  function deleteMacro(id) {
    macros = macros.filter(function (m) { return m.id !== id; });
    saveMacros();
  }
  function duplicateMacro(id) {
    var m = getMacro(id); if (!m) return null;
    var c = JSON.parse(JSON.stringify(m));
    c.id = uid('mc'); c.name = uniqueName(m.name + ' copy'); c.created = Date.now();
    var i = macros.indexOf(m);
    macros.splice(i + 1, 0, c);
    saveMacros();
    return c;
  }
  // Which branch would run right now? → index of rule, -1 = otherwise.
  function evaluateMacro(id, ctx) {
    var m = getMacro(id);
    if (!m) return Promise.resolve(null);
    var snap = snapshot(), rules = m.rules || [], i = 0;
    ctx = Object.assign({ macroId: id, depth: 0 }, ctx || {});
    var step = function () {
      if (i >= rules.length) return Promise.resolve(-1);
      var idx = i++;
      return evalGroup(rules[idx].when, snap, ctx).then(function (v) { return v ? idx : step(); });
    };
    return step();
  }
  var running = {};
  function runMacro(id, ctx) {
    ctx = ctx || {};
    var m = getMacro(id);
    if (!m) { toast('Macro not found', 'error'); return Promise.resolve(); }
    if ((ctx.depth || 0) > 8) { toast('Macro “' + m.name + '” called itself too deeply — stopped', 'error', 4000); return Promise.resolve(); }
    return evaluateMacro(id, ctx).then(function (idx) {
      lastFire[id] = Date.now();
      var steps = idx == null ? [] : idx >= 0 ? (m.rules[idx].steps || []) : (m.otherwise || []);
      var announce = !ctx.quiet && window.Settings && Settings.get('hotkeys.macroToasts');
      if (announce) toast('⚡ ' + m.name + (idx >= 0 ? ' · rule ' + (idx + 1) : ' · otherwise'), 'info', 1400);
      if (!steps.length) return;
      return runSteps(steps, { depth: ctx.depth || 0, quiet: steps.length > 1 || ctx.quiet, macroId: id });
    });
  }
  function pickerRows() {
    return macros.filter(function (m) { return m.inPicker !== false; }).map(function (m) {
      return { name: m.name, description: m.desc || 'Macro', icon: m.icon || '⚡', tags: 'macro,conditional,' + (m.name || ''), __macro: m.id };
    });
  }

  // ================================================================== bindings
  function bindingName(b) {
    if (b.name) return b.name;
    var s = b.steps || [];
    if (!s.length) return 'Empty hotkey';
    var first = stepSummary(s[0]);
    var more = s.filter(function (x) { return x.t !== 'wait'; }).length - 1;
    return first + (more > 0 ? ' + ' + more + ' more' : '');
  }
  // Every binding as a uniform entry: { ref, keys, label, kind, builtin?, binding? }
  function allEntries() {
    var out = [];
    BUILTIN_IDS.forEach(function (id) { var a = ACTION_BY_ID[id]; out.push({ ref: 'b:' + id, keys: builtinKeys(id), label: a.label, kind: 'builtin', id: id }); });
    km.user.forEach(function (b) { out.push({ ref: 'u:' + b.id, keys: b.keys, label: bindingName(b), kind: 'user', binding: b, disabled: b.enabled === false }); });
    RESERVED.forEach(function (r) { out.push({ ref: r.ref, keys: r.keys, label: r.label, kind: 'reserved' }); });
    return out;
  }
  function conflictsFor(keys, exceptRef) {
    var c = canonical(keys);
    if (!c) return [];
    return allEntries().filter(function (e) { return e.ref !== exceptRef && !e.disabled && canonical(e.keys) === c; });
  }
  // Overlaps: canonical keys held by more than one active binding → { canon: [entries] } with a colour each.
  var OV_COLORS = ['#8a6ade', '#5a85e3', '#ef9f45', '#d0679d', '#3aa88f', '#c9a227', '#df6b6b'];
  function overlaps() {
    var by = {};
    allEntries().forEach(function (e) { var c = canonical(e.keys); if (!c || e.disabled) return; (by[c] = by[c] || []).push(e); });
    var out = {}, i = 0;
    Object.keys(by).sort().forEach(function (c) { if (by[c].length > 1) out[c] = { entries: by[c], color: OV_COLORS[i++ % OV_COLORS.length] }; });
    return out;
  }
  function setKeysForRef(ref, keys) {
    if (ref.indexOf('b:') === 0) {
      var id = ref.slice(2);
      if ((keys || '') === (DEFAULT_KEYS[id] || '')) delete km.builtins[id]; else km.builtins[id] = keys || '';
    } else if (ref.indexOf('u:') === 0) {
      var b = getBinding(ref.slice(2)); if (b) b.keys = keys || '';
    }
  }
  function assignKeys(ref, keys, mode) {   // mode: 'keep' | 'replace'
    if (mode === 'replace') conflictsFor(keys, ref).forEach(function (e) { if (e.kind !== 'reserved') setKeysForRef(e.ref, ''); });
    setKeysForRef(ref, keys);
    saveKeymap();
  }
  function getBinding(id) { return km.user.filter(function (b) { return b.id === id; })[0] || null; }
  function addBinding(b) {
    b = Object.assign({ id: uid('hk'), name: '', keys: '', steps: [], enabled: true }, b || {});
    km.user.push(b); saveKeymap(); return b;
  }
  function updateBinding(id, patch) { var b = getBinding(id); if (!b) return null; Object.assign(b, patch); saveKeymap(); return b; }
  function removeBinding(id) { km.user = km.user.filter(function (b) { return b.id !== id; }); saveKeymap(); }
  function duplicateBinding(id) {
    var b = getBinding(id); if (!b) return null;
    var c = JSON.parse(JSON.stringify(b)); c.id = uid('hk'); c.keys = ''; c.name = b.name ? b.name + ' copy' : '';
    km.user.splice(km.user.indexOf(b) + 1, 0, c); saveKeymap(); return c;
  }
  function moveBinding(from, to) { var x = km.user.splice(from, 1)[0]; if (x) km.user.splice(to, 0, x); saveKeymap(); }
  function resetAll() { km = { v: 2, builtins: {}, user: [], seenDefaults: NEW_DEFAULTS.slice() }; saveKeymap(); }
  function resetBuiltins() { km.builtins = {}; saveKeymap(); }
  function macroKeys(id) {
    return km.user.filter(function (b) { return b.enabled !== false && b.keys && b.steps && b.steps.length === 1 && b.steps[0].t === 'macro' && b.steps[0].id === id; }).map(function (b) { return b.keys; });
  }

  // ================================================================== dispatch
  var busy = 0;
  function handleKeydown(e) {
    if (e.defaultPrevented || e.isComposing) return false;
    // A key recorder owns the keyboard while it listens.
    if (document.querySelector('.cd-keycap.cd-rec')) return false;
    var t = e.target, tag = t && t.tagName;
    var inField = (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) && !(t.closest && t.closest('.cm-editor'));
    // Hotkeys don't fire behind a settings/dialog layer (it has its own keys).
    var inDialog = !!document.querySelector('.cd-overlay');
    var hits = [];
    BUILTIN_IDS.forEach(function (id) {
      var k = builtinKeys(id);
      if (k && matches(e, k)) hits.push({ kind: 'builtin', action: ACTION_BY_ID[id] });
    });
    km.user.forEach(function (b) { if (b.enabled !== false && b.keys && matches(e, b.keys)) hits.push({ kind: 'user', binding: b }); });
    if (!hits.length) return false;
    hits = hits.filter(function (h) { return !(inField || inDialog) || (h.kind === 'builtin' && h.action.input && !inDialog); });
    if (!hits.length) return false;
    // Room cycling only makes sense with rooms; let Ctrl+Tab fall through otherwise.
    if (hits.length === 1 && hits[0].kind === 'builtin' && (hits[0].action.id === 'nextRoom' || hits[0].action.id === 'prevRoom') && !(rooms && rooms.length)) return false;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat && busy) return true;   // don't pile up runs while one is still going
    busy++;
    var chain = Promise.resolve();
    hits.forEach(function (h) {
      chain = chain.then(function () {
        if (h.kind === 'builtin') return h.action.run();
        var steps = h.binding.steps || [];
        return runSteps(steps, { quiet: steps.length > 1 });
      }).catch(function (err) { console.error('Hotkey failed', err); toast('Hotkey failed: ' + (err && err.message), 'error', 4000); });
    });
    chain.then(function () { busy--; }, function () { busy--; });
    return true;
  }

  // ================================================================== export / import
  function exportData() { return { kind: 'cade-keymap', v: 2, keymap: km, macros: macros, state: mstate }; }
  function importData(obj, mode) {
    if (!obj || obj.kind !== 'cade-keymap') throw new Error('Not a Cade.txt hotkey export');
    if (mode === 'merge') {
      (obj.keymap && obj.keymap.user || []).forEach(function (b) { if (!getBinding(b.id)) km.user.push(b); });
      Object.assign(km.builtins, obj.keymap && obj.keymap.builtins || {});
      (obj.macros || []).forEach(function (m) { if (!getMacro(m.id)) macros.push(m); });
    } else {
      km = obj.keymap || { v: 2, builtins: {}, user: [] }; km.v = 2; km.builtins = km.builtins || {}; km.user = km.user || [];
      macros = obj.macros || [];
      if (obj.state) mstate = obj.state;
    }
    saveKeymap(); saveMacros(); saveMState();
  }

  updateMenuKbds();
  // Keep the legacy views in step from the first boot on a migrated keymap.
  saveKeymap();

  window.CadeKeymap = {
    IS_MAC: IS_MAC,
    // keys
    parse: parse, canonical: canonical, matches: matches, fromEvent: fromEvent, fmt: fmt, fmtText: fmtText,
    // catalogues
    ACTIONS: ACTIONS, ACTION_BY_ID: ACTION_BY_ID, DEFAULT_KEYS: DEFAULT_KEYS, BUILTIN_IDS: BUILTIN_IDS, RESERVED: RESERVED,
    STEP_TYPES: STEP_TYPES, CONDITIONS: CONDITIONS, CONDITION_PRESETS: CONDITION_PRESETS, CMP: CMP, TOKENS_HINT: TOKENS_HINT,
    commandRows: commandRows, findCommand: findCommand, stepSummary: stepSummary, stepIcon: stepIcon, newCondition: newCondition, describeCond: describeCond,
    // bindings
    builtinKeys: builtinKeys, bindings: function () { return km.user; }, getBinding: getBinding, addBinding: addBinding, updateBinding: updateBinding,
    removeBinding: removeBinding, duplicateBinding: duplicateBinding, moveBinding: moveBinding, bindingName: bindingName,
    conflictsFor: conflictsFor, overlaps: overlaps, assignKeys: assignKeys, resetAll: resetAll, resetBuiltins: resetBuiltins, isBuiltinDefault: function (id) { return km.builtins[id] == null; },
    allEntries: allEntries, macroKeys: macroKeys,
    // macros
    macros: function () { return macros; }, getMacro: getMacro, newMacro: newMacro, saveMacro: saveMacro, deleteMacro: deleteMacro,
    duplicateMacro: duplicateMacro, runMacro: runMacro, evaluateMacro: evaluateMacro, uniqueName: uniqueName, moveMacro: function (from, to) { var x = macros.splice(from, 1)[0]; if (x) macros.splice(to, 0, x); saveMacros(); },
    pickerRows: pickerRows, state: function () { return mstate; }, resetState: function () { mstate = { flags: {}, counters: {} }; saveMState(); emit(); },
    // running
    runSteps: runSteps, runCommand: runCommand, handleKeydown: handleKeydown,
    // misc
    onChange: function (f) { listeners.push(f); return function () { listeners = listeners.filter(function (x) { return x !== f; }); }; },
    exportData: exportData, importData: importData, updateMenuKbds: updateMenuKbds
  };
})();
