/* Drive — the folders your computers share as drives, as one file browser.
 *
 * Browse: pick a drive (one per computer that shares a folder), walk its
 * folders (breadcrumbs), search this folder or the whole drive, filter by
 * kind (images, video, audio, documents, text & code, archives), by when it
 * changed (the past 5 / 15 / 30 minutes, hour — the default —, 3 / 6 / 24
 * hours, week, month, or all time; the choice is kept), or list everything
 * below the folder at once; sort by name, size, modified or kind. A folder is
 * listed while something in it gets through the filters (its count, size and
 * date are of those); an empty one only while neither kind nor time is set.
 * "On this device" has three settings: Off (the default) lists only the
 * files that aren't here (or are here in an older version) — so a file you
 * get leaves the list once it's here; On lists only the files kept here;
 * All lists both. A search understands
 * modified-time conditions: > >= < <= = and a date, with or without a space
 * (report >=2026-11-01 <12/1/2026, =today, >2026-12-01 9:30).
 *
 * Hide: tick rows and Hide takes them out of the list in this browser only
 * (Cade.store cade-drive-hidden, by path, per drive — the drive keeps them).
 * "Show hidden (n)" lists them again, marked, to Unhide.
 *
 * This computer's own drive (when it shares one) is listed first: its files
 * are already here, so their rows offer Download · Copy (read straight from
 * the folder), and uploads / + Folder go straight into it.
 *
 * Files: Get fetches a file to this device — straight from that computer,
 * direct over Wi-Fi or through the cloud relay (big compressible files are
 * gzipped there and unpacked here). It stays in this browser (IndexedDB);
 * the fetch's progress bar then lists what came, each with Copy · Download
 * (and Insert for text), and its row offers Download · Copy · × — × removes
 * this device's copy only, never the drive's file. Copy puts text files' text, or an image, on
 * the clipboard; anything else as the app's encoded text (restore it with the
 * "Decode Encoded Text" script). Text and code files also offer Insert: into
 * the open room as a fenced code block under the file's path, the way Import
 * Text does (fetched first when they aren't here yet).
 *
 * Several at once: tick rows (shift-click for a range; a folder's box takes
 * everything in it), or the header's box for everything shown — it follows
 * the search and filters in place. The bar that appears gets them all (in a
 * few beams, one progress bar for the lot), zips them (one .zip — download it
 * or copy it as encoded text), inserts the text ones into the room, or
 * removes this device's copies.
 *
 * From link: give a link to a file on the web and the drive's computer
 * downloads it into the folder on screen by itself — nothing passes through
 * this device (drop a link on the panel too). It waits for that computer if
 * it's away; one progress bar for every link under way; removing a request
 * stops it. Sites that don't let web pages read their files (no CORS) need
 * a download proxy of your own, set on the drive's computer.
 *
 * Upload: Upload (or drop files on the panel, or on a folder's row) sends them
 * into the folder on screen; a name that's already there asks first —
 * Replace · Keep both · Skip · Cancel (and "the same for the rest"). One
 * progress bar for everything uploading. + Folder makes a folder there.
 *
 * Share (desktop Chrome / Edge): a folder of this computer as a drive — see
 * widgets/beam/beam-drive.js, which does the work (and keeps it shared while
 * this panel is closed, with "Receive files from my other devices" on). The
 * driveignore room (.gitignore rules) keeps files and folders out of it.
 *
 * Built on Beam's transport (widgets/beam/: beam-core, beam-link,
 * beam-drop-core, beam-drop, beam-drive), loaded from there on first open;
 * zips with JSZip, which the app loads when it's asked to (Cade.zipLib). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();
  Cade.loadCSS('drive.css');
  var PANEL_ID = 'drive-panel', PREFS_KEY = 'cade-drive-prefs', HIDE_KEY = 'cade-drive-hidden';
  var ROWS_MAX = 400, COPY_TEXT_MAX = 5 * 1024 * 1024, INSERT_MAX = 5 * 1024 * 1024, GOT_MAX = 8;
  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };

  // ---- loading Beam's parts --------------------------------------------------------------------------
  var loads = {};
  function load(url) {
    if (loads[url]) return loads[url];
    return (loads[url] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete loads[url]; rej(new Error('Drive failed to load (offline?)')); };
      document.head.appendChild(s);
    }));
  }
  function loadDrive() {
    if (window.__cadeBeamDrive) return Promise.resolve(window.__cadeBeamDrive);
    var beam = new URL('../beam/', new URL(BASE, location.href)).href;
    var parts = [['__cadeBeamCore', 'beam-core.js'], ['__cadeBeamLink', 'beam-link.js'], ['__cadeBeamDropCore', 'beam-drop-core.js'],
      ['__cadeBeamDrop', 'beam-drop.js'], ['__cadeBeamDrive', 'beam-drive.js']];
    return parts.reduce(function (p, x) { return p.then(function () { return window[x[0]] ? null : load(beam + x[1]); }); }, Promise.resolve())
      .then(function () { if (!window.__cadeBeamDrive) throw new Error('Drive failed to start'); return window.__cadeBeamDrive; });
  }

  // ---- state --------------------------------------------------------------------------------------------
  var prefs = { did: '', sort: 'name', desc: false, kind: 'all', age: '1h', place: 'away', deep: false, scope: 'folder' };
  // "On this device": away (only what isn't here) | here (only what is) | all. Was a tick, `here` (true: here, false: away).
  var PLACES = [['away', 'Off', 'Only the files that aren’t on this device yet'], ['here', 'On', 'Only the files on this device'], ['all', 'All', 'Every file, on this device or not']];
  // `age` was `when` (any | day | week | month | year): a choice made then carries over — but not "any", the old
  // default, which can't be told from a choice; the new default (the past hour) takes its place.
  var OLD_WHEN = { day: '24h', week: 'week', month: 'month', year: 'any' };
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p) for (var k in prefs) if (k in p) prefs[k] = p[k];
      if (p && !('age' in p) && OLD_WHEN[p.when]) prefs.age = OLD_WHEN[p.when];
      if (p && !('place' in p) && typeof p.here === 'boolean') prefs.place = p.here ? 'here' : 'away';
    } catch (e) {}
    if (!PLACES.some(function (x) { return x[0] === prefs.place; })) prefs.place = 'away';
    if (!Object.prototype.hasOwnProperty.call(AGE_MS, prefs.age)) prefs.age = '1h';
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  // Files hidden from the list in this browser (the drive keeps them): { did: { lower-case path: 1 } }.
  var hidden = null, showHidden = false;
  function low(path) { var t = String(path || ''); return (t.normalize ? t.normalize('NFC') : t).toLowerCase(); }
  function hiddenOf(did) {
    if (!hidden) {
      try { hidden = JSON.parse(Cade.store.get(HIDE_KEY) || 'null'); } catch (e) { hidden = null; }
      if (!hidden || typeof hidden !== 'object') hidden = {};
    }
    return Object.prototype.hasOwnProperty.call(hidden, did) ? hidden[did] : {};
  }
  function setHidden(did, paths, on) {
    hiddenOf(did);
    var m = Object.prototype.hasOwnProperty.call(hidden, did) ? hidden[did] : (hidden[did] = {});
    paths.forEach(function (p) { if (on) m[low(p)] = 1; else delete m[low(p)]; });
    if (!Object.keys(m).length) delete hidden[did];
    try { Cade.store.set(HIDE_KEY, JSON.stringify(hidden)); } catch (e) {}
  }
  function isHidden(did, e) { return hiddenOf(did)[low(e.path)] === 1; }
  function hiddenCount(d) { var m = hiddenOf(d.did), n = 0; d.entries.forEach(function (e) { if (!e.dir && m[low(e.path)] === 1) n++; }); return n; }

  var P = null, el = {}, V = null, K = null, D = null;
  var view = null, hostSt = null, stopWatch = null, offHost = null, failed = '';
  var dir = '', q = '', unlinkArm = 0, blobs = {}, dialogQ = null;
  var sel = {}, selDid = '', lastSel = -1, shown = [];   // ticked files (key → 1) on drive selDid; the rows on screen, in order
  var pending = null;    // { act: 'zip' | 'insert', did, keys } — waiting for those files to get here first
  var zip = null;        // { state: 'zipping' | 'ready', pct, name, n, blob, size }
  // Set innerHTML only when it changes: progress updates often, and rebuilding the
  // buttons under the pointer would swallow a click.
  function setHtml(node, html) { if (node && node.__html !== html) { node.__html = html; node.innerHTML = html; } }

  var KINDS = [['all', 'All'], ['image', 'Images'], ['video', 'Video'], ['audio', 'Audio'], ['doc', 'Documents'], ['text', 'Text & code'], ['archive', 'Archives'], ['other', 'Other']];
  var KIND_LABEL = { image: 'Image', video: 'Video', audio: 'Audio', doc: 'Document', text: 'Text', archive: 'Archive', other: 'File' };
  var KIND_ICON = { image: '🖼', video: '🎞', audio: '🎵', doc: '📄', text: '📝', archive: '🗜', other: '📦' };
  // How recently a file changed: [pref, label, span in ms (0: any time)].
  var AGES = [['5m', 'Past 5 minutes', 3e5], ['15m', 'Past 15 minutes', 9e5], ['30m', 'Past 30 minutes', 18e5], ['1h', 'Past hour', 36e5],
    ['3h', 'Past 3 hours', 108e5], ['6h', 'Past 6 hours', 216e5], ['24h', 'Past 24 hours', 864e5], ['week', 'Past week', 7 * 864e5],
    ['month', 'Past month', 30 * 864e5], ['any', 'All time', 0]];
  var AGE_MS = {}, AGE_LABEL = {};
  AGES.forEach(function (a) { AGE_MS[a[0]] = a[2]; AGE_LABEL[a[0]] = a[1]; });

  // ---- markup -----------------------------------------------------------------------------------------
  function bodyHtml() {
    return '<div class="dv" tabindex="-1">' +
      '<div class="dv-top"><p class="dv-note">Loading…</p></div>' +
      '<div class="dv-tools" hidden>' +
        '<nav class="dv-crumbs" aria-label="Folder"></nav>' +
        '<div class="dv-bar">' +
          '<input type="search" class="dv-q" placeholder="Search — e.g. report >=2026-11-01" aria-label="Search (> >= < <= = and a date filter on modified time)" enterkeyhint="search">' +
          '<select class="dv-scope" aria-label="Search in"><option value="folder">This folder</option><option value="all">Whole drive</option></select>' +
          '<button type="button" class="dv-btn" data-act="mkdir" title="Make a folder here">＋ Folder</button>' +
          '<button type="button" class="dv-btn" data-act="link-add" title="Have the drive’s computer download a file from the web into this folder — or drop a link on this panel">🔗 From link</button>' +
          '<button type="button" class="dv-btn dv-primary" data-act="up" title="Send files from this device into the folder on screen — or drop them on this panel">⬆ Upload</button>' +
        '</div>' +
        '<div class="dv-qhint" hidden></div>' +
        '<div class="dv-filters">' +
          '<div class="dv-chips" role="group" aria-label="Kind">' + KINDS.map(function (k) { return '<button type="button" data-kind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
          '<div class="dv-more">' +
            '<select class="dv-when" aria-label="Modified">' + AGES.map(function (w) { return '<option value="' + w[0] + '">' + w[1] + '</option>'; }).join('') + '</select>' +
            '<label class="dv-tick"><input type="checkbox" class="dv-deep"> Subfolders too</label>' +
            '<span class="dv-place"><span class="dv-place-l">On this device</span><span class="dv-seg" role="group" aria-label="On this device">' +
              PLACES.map(function (x) { return '<button type="button" data-place="' + x[0] + '" title="' + x[2] + '">' + x[1] + '</button>'; }).join('') + '</span></span>' +
            '<label class="dv-tick dv-hidt" hidden title="Files you hid in this browser — tick to list them again (and unhide them)"><input type="checkbox" class="dv-showhid"> <span>Show hidden (<span class="dv-hidn">0</span>)</span></label>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dv-activity">' +
        '<div class="dv-fetch dv-prog" hidden><div class="dv-fetch-bar"></div><ul class="dv-list dv-got" hidden></ul></div>' +   /* the bar, and what came (Copy · Download) */
        '<div class="dv-zip" hidden></div>' +
        '<div class="dv-links" hidden></div>' +
        '<div class="dv-ups" hidden></div>' +
      '</div>' +
      '<div class="dv-table" role="table" aria-label="Files" hidden>' +
        '<div class="dv-head" role="row">' +
          '<span class="dv-c-sel" role="columnheader"><input type="checkbox" class="dv-allsel" data-act="selall" aria-label="Select everything shown" title="Select everything shown (follows the search and filters)"></span>' +
          '<button type="button" class="dv-c-name" data-sort="name" role="columnheader">Name</button>' +
          '<button type="button" class="dv-c-size" data-sort="size" role="columnheader">Size</button>' +
          '<button type="button" class="dv-c-time" data-sort="mtime" role="columnheader">Modified</button>' +
          '<button type="button" class="dv-c-kind" data-sort="kind" role="columnheader">Kind</button>' +
          '<span class="dv-c-act" role="columnheader"><span class="dv-sr">Actions</span></span>' +
        '</div>' +
        '<div class="dv-rows" role="rowgroup"></div>' +
      '</div>' +
      '<div class="dv-selbar" hidden></div>' +   /* after the table: it stays in view at the bottom while the list scrolls */
      '<div class="dv-sum"></div>' +
      '<details class="dv-held"><summary></summary><div class="dv-held-list"></div></details>' +
      '<details class="dv-host"><summary>Share a folder of this computer</summary><div class="dv-host-body"></div><div class="dv-host-adv"></div></details>' +
      '<input type="file" class="dv-picker" multiple tabindex="-1" aria-hidden="true">' +
      '<div class="dv-dialog" hidden></div>' +
    '</div>';
  }
  function q$(s) { return P.querySelector(s); }

  // ---- what to show ---------------------------------------------------------------------------------------
  function drives() { return view ? view.drives : []; }
  function cur() {
    var list = drives();
    var d = list.filter(function (x) { return x.did === prefs.did; })[0] || list[0] || null;
    if (d && d.did !== prefs.did) { prefs.did = d.did; dir = ''; savePrefs(); }
    if (d && selDid !== d.did) { sel = {}; selDid = d.did; lastSel = -1; }
    return d;
  }
  function heldMaps(did) {
    var byKey = {}, byPath = {};
    (view ? view.held : []).forEach(function (h) { if (h.did === did) { byKey[h.key] = h; byPath[h.path.toLowerCase()] = h; } });
    return { key: byKey, path: byPath };
  }
  function heldOf(e, hm) { return hm.key[e.key] || hm.path[e.path.toLowerCase()] || null; }
  function isText(e) { return D.kindOf(e.name, e.mime) === 'text' || /^text\//.test(e.mime || ''); }
  // Keep a Blob handle for each kept file ready, so Download / Copy run inside the click (Safari needs that).
  function warmBlobs() {
    var ids = {};
    (view ? view.held : []).forEach(function (h) {
      ids[h.id] = 1;
      if (blobs[h.id] && blobs[h.id].at === h.at) return;
      var slot = blobs[h.id] = { at: h.at, blob: null };
      V.heldBlob(h.id).then(function (b) { if (blobs[h.id] === slot) slot.blob = b; });
    });
    Object.keys(blobs).forEach(function (id) { if (!ids[id]) delete blobs[id]; });
  }
  function query() { return D.parseQuery(q, Date.now()); }
  function stale(h, e) { return !!(h && h.fp && e.fp && h.fp !== e.fp); }
  // The files the filters let through: kind, changed lately, on this device or not, hidden here.
  function passer(d, hm, t) {
    var ms = AGE_MS[prefs.age] || 0, hid = hiddenOf(d.did);
    return function (e) {
      if (prefs.kind !== 'all' && D.kindOf(e.name, e.mime) !== prefs.kind) return false;
      if (ms && !(e.mtime && t - e.mtime <= ms)) return false;
      if (!showHidden && hid[low(e.path)] === 1) return false;
      if (d.mine) return true;   // a drive on this computer: all of it is here
      var h = heldOf(e, hm);
      if (prefs.place === 'all') return true;
      return prefs.place === 'here' ? !!h : !h || stale(h, e);   // on: only what's here; off: what isn't (or is, in an older version)
    };
  }
  // Per folder (lower-case path): how many files are below it, and of those, how many get through — their size, latest date.
  function dirStats(entries, ok) {
    var m = {};
    entries.forEach(function (f) {
      if (f.dir) return;
      var lp = low(f.path), i = lp.lastIndexOf('/'), good = ok(f);
      while (i > 0) {
        var k = lp.slice(0, i), st = m[k] || (m[k] = { all: 0, files: 0, size: 0, mtime: 0 });
        st.all++;
        if (good) { st.files++; st.size += f.size; if (f.mtime > st.mtime) st.mtime = f.mtime; }
        i = lp.lastIndexOf('/', i - 1);
      }
    });
    return m;
  }
  var pass = function () { return true; };   // the filters as the list on screen applied them (a folder's tick follows them)
  function rowsFor(d) {
    var hm = heldMaps(d.did), t = Date.now(), pq = query(), ql = pq.text.toLowerCase(), list;
    var searching = !!(ql || pq.conds.length || pq.bad.length);
    var picky = prefs.kind !== 'all' || !!AGE_MS[prefs.age];   // filters that pick files by what they are
    var ok = passer(d, hm, t);
    if (searching) {
      var pool = prefs.scope === 'all' ? d.entries : d.entries.filter(function (e) { return !dir || e.path.toLowerCase().indexOf(dir.toLowerCase() + '/') === 0; });
      list = pq.bad.length ? [] : pool.filter(function (e) {
        if (ql && e.path.toLowerCase().indexOf(ql) < 0) return false;
        return e.dir ? !pq.conds.length : pq.test(e.mtime);   // a date condition is about files
      });
    } else if (prefs.deep || prefs.place === 'here') {
      list = D.under(d.entries, dir);
    } else {
      var tr = D.tree(d.entries, dir);
      list = tr.dirs.concat(tr.files);
    }
    var all = list.filter(function (e) { return !e.dir; }).length, any = list.length, ds = null;
    // a folder stays while something in it gets through (and leads there); an empty one while nothing picky is set
    list = list.map(function (e) {
      if (!e.dir) return ok(e) ? e : null;
      var st = (ds || (ds = dirStats(d.entries, ok)))[low(e.path)] || { all: 0, files: 0, size: 0, mtime: 0 };
      if (!st.files && (st.all || picky)) return null;
      return { dir: true, name: e.name, path: e.path, files: st.files, size: st.size, mtime: st.mtime };
    }).filter(Boolean);
    pass = ok;
    return { rows: D.sortRows(list, prefs.sort, prefs.desc), hm: hm, all: all, any: any, flat: !!(searching || prefs.deep || prefs.place === 'here'), pq: pq };
  }
  // The files a row stands for: itself, or what's under a folder that gets through the filters.
  function filesOf(d, row) { return row.dir ? D.under(d.entries, row.path).filter(pass) : [row]; }
  function selKeys(d) {
    if (!d) return [];
    var have = {};
    d.entries.forEach(function (e) { if (!e.dir) have[e.key] = e; });
    return Object.keys(sel).filter(function (k) { if (have[k]) return true; delete sel[k]; return false; });
  }
  function selEntries(d) { var by = {}; d.entries.forEach(function (e) { by[e.key] = e; }); return selKeys(d).map(function (k) { return by[k]; }); }
  function tickState(files) {
    if (!files.length) return '';
    var n = files.filter(function (f) { return sel[f.key]; }).length;
    return n === files.length ? 'on' : n ? 'some' : '';
  }

  // ---- painting -----------------------------------------------------------------------------------------
  function fmtWhen(ms) {
    if (!ms) return '';
    var d = new Date(ms), now = new Date();
    try {
      if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      return d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) { return d.toLocaleString(); }
  }
  function fullWhen(ms) { try { return ms ? new Date(ms).toLocaleString() : ''; } catch (e) { return ''; } }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function render() {
    if (!P) return;
    paintTop();
    paintList();
    paintSel();
    paintFetch();
    paintZip();
    paintLinks();
    paintUploads();
    paintHeld();
    paintHost();
    runPending();
  }
  function paintTop() {
    var tools = el.tools, table = el.table;
    if (failed) { tools.hidden = table.hidden = true; setHtml(el.top, '<p class="dv-note dv-bad">' + esc(failed) + '</p>'); return; }
    if (!V || !view) { tools.hidden = table.hidden = true; setHtml(el.top, '<p class="dv-note">Loading…</p>'); return; }
    if (!view.sync) { tools.hidden = table.hidden = true; setHtml(el.top, '<p class="dv-note"><b>Drives reach your devices through Sync.</b> Set it up in Settings (the same database and key on each device).</p>'); return; }
    var d = cur(), list = drives();
    if (!d) {
      tools.hidden = table.hidden = true;
      var mine = hostSt && hostSt.configured ? ' This computer’s drive (“' + esc(hostSt.folder) + '”) shows up on your other devices.' : '';
      setHtml(el.top, '<p class="dv-note"><b>No drives yet.</b> On a desktop computer, open Drive in Chrome or Edge and share a folder (below) — then, from any of your devices, browse it, fetch any of its files, or upload into it.' + mine + '</p>');
      return;
    }
    var pick = list.length > 1 ? '<div class="dv-pick" role="group" aria-label="Drive">' + list.map(function (x) {
      return '<button type="button" data-act="drive" data-did="' + esc(x.did) + '" class="' + (x.did === d.did ? 'on' : '') + (x.online ? '' : ' off') + '">' +
        (x.mine ? '💻 This computer' : '💽 ' + esc(x.host)) + ' › ' + esc(x.folder) + '</button>';
    }).join('') + '</div>' : '';
    var st = d.ready ? '<span class="dv-st ok">' + (d.mine ? 'shared' : 'online') + '</span>' : d.needsOk ? '<span class="dv-st warn">needs your OK' + (d.mine ? '' : ' there') + '</span>'
      : d.online ? '<span class="dv-st">paused</span>' : '<span class="dv-st">' + (d.mine ? 'not shared' : 'offline') + '</span>';
    var why = d.ready ? '' : d.mine ? (d.needsOk
        ? 'Chrome took the folder back, so other devices can’t reach it. Click <b>Reconnect</b> (below) and choose <b>Allow on every visit</b> — then it keeps working while this computer is locked.'
        : 'Not shared right now — see “Share a folder of this computer” below.')
      : d.needsOk
      ? 'Chrome took the folder back on ' + esc(d.host) + '. Click <b>Reconnect</b> in Drive there and choose <b>Allow on every visit</b> — then it keeps working while that computer is locked.'
      : d.online ? esc(d.host) + ' isn’t sharing right now — open Drive there.'
      : esc(d.host) + ' is offline — it needs to be awake with txt open (locked is fine). The list below is how it last looked.';
    setHtml(el.top, pick + '<div class="dv-drive"><span class="dv-ic" aria-hidden="true">' + (d.mine ? '💻' : '💽') + '</span><span class="dv-dn"><b>' + esc(d.folder) + '</b>' +
      '<small>' + (d.mine ? 'on this computer, shared with your other devices' : 'on ' + esc(d.host)) + ' · ' + plural(d.count, 'file') + ' · ' + K.fmtBytes(d.bytes) + '</small></span>' + st + '</div>' +
      (why ? '<p class="dv-note' + (d.needsOk ? ' dv-warn' : '') + '">' + why + '</p>' : ''));
    tools.hidden = table.hidden = false;
    // where we are
    var segs = dir ? dir.split('/') : [], crumbs = '<button type="button" data-act="cd" data-path="">' + esc(d.folder) + '</button>';
    segs.forEach(function (sg, i) { crumbs += '<span aria-hidden="true">›</span><button type="button" data-act="cd" data-path="' + esc(segs.slice(0, i + 1).join('/')) + '">' + esc(sg) + '</button>'; });
    setHtml(el.crumbs, crumbs);
    el.up.disabled = el.mk.disabled = !d.ready;
    el.lk.disabled = false;   // a link waits for the drive's computer if it's away
    el.lk.title = 'Have ' + (d.mine ? 'this computer' : d.host) + ' download a file from the web into ' + (dir ? '“' + dir + '”' : 'the top of the drive') +
      (d.ready ? '' : ' — once it’s back') + ' (or drop a link on this panel)';
    el.up.title = d.ready ? 'Send files from this device into ' + (dir ? '“' + dir + '”' : 'the top of the drive') + ' — or drop them on this panel' : d.host + ' can’t take files right now';
    el.place.title = d.mine ? 'Everything in this computer’s own drive is on this device' : '';
    P.querySelectorAll('[data-place]').forEach(function (b) { var on = b.getAttribute('data-place') === prefs.place; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var nh = hiddenCount(d);
    if (!nh) showHidden = false;
    el.hidt.hidden = !nh;
    el.showHid.checked = showHidden;
    setHtml(el.hidn, String(nh));
    P.querySelectorAll('[data-kind]').forEach(function (b) { var on = b.getAttribute('data-kind') === prefs.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    P.querySelectorAll('[data-sort]').forEach(function (b) {
      var on = b.getAttribute('data-sort') === prefs.sort;
      b.classList.toggle('on', on); b.classList.toggle('desc', on && prefs.desc);
      b.setAttribute('aria-sort', on ? (prefs.desc ? 'descending' : 'ascending') : 'none');
    });
  }
  function actCell(e, h, d) {
    var ins = isText(e) ? '<button type="button" class="dv-a" data-act="insert" title="Insert into the open room as a code block (like Import Text)' + (h || d.mine ? '' : ' — gets it first') + '">📝<span> Insert</span></button>' : '';
    if (d.mine) {   // already on this computer: read straight from the folder
      return ins + '<button type="button" class="dv-a" data-act="lsave" title="Download a copy">⬇<span> Download</span></button>' +
        '<button type="button" class="dv-a" data-act="lcopy" title="' + esc(copyHow(e)) + '">⧉<span> Copy</span></button>';
    }
    var f = view.fstate[e.key], p = V.pullOf(e.key);
    if (view.saving[e.key] || (f && f.state === 'saving')) return '<span class="dv-busy">Saving…</span>';
    if (f && f.state === 'queued') return '<span class="dv-busy">Queued</span>';
    if (f && f.state === 'coming') {
      var t = p && p.state === 'prep' ? 'Compressing there' + (p.pct ? ' · ' + p.pct + '%' : '…') : 'Coming';
      return '<span class="dv-busy">' + t + '</span>';
    }
    if (h) {
      return ins + (stale(h, e) ? '<button type="button" class="dv-a" data-act="get" title="The drive has a newer version — get it">↻<span> Update</span></button>' : '') +
        '<button type="button" class="dv-a" data-act="save" title="Download">⬇<span> Download</span></button>' +
        '<button type="button" class="dv-a" data-act="copy" title="' + esc(copyHow(h)) + '">⧉<span> Copy</span></button>' +
        '<button type="button" class="dv-a dv-x" data-act="unhold" title="Remove from this device (the drive keeps it)" aria-label="Remove ' + esc(e.name) + ' from this device">×</button>';
    }
    return (d.ready ? ins : '') + '<button type="button" class="dv-a dv-get" data-act="get"' + (d.ready ? '' : ' disabled') + ' title="' + (d.ready ? 'Fetch it to this device' : esc(d.host) + ' can’t send right now') + '">⬇<span> Get</span></button>';
  }
  function box(state, label, extra) {
    return '<span class="dv-c-sel"><input type="checkbox" data-act="sel"' + (state === 'on' ? ' checked' : '') + (state === 'some' ? ' data-ind="1"' : '') + ' aria-label="Select ' + esc(label) + '"' + (extra || '') + '></span>';
  }
  function paintList() {
    if (!V || !view || el.table.hidden) { setHtml(el.rows, ''); setHtml(el.sum, ''); shown = []; return; }
    var d = cur();
    if (!d) return;
    var r = rowsFor(d), rows = r.rows, out = [];
    shown = rows;
    paintHint(r.pq);
    if (dir && !q.trim() && !d.entries.some(function (e) { return e.path.toLowerCase() === dir.toLowerCase() || e.path.toLowerCase().indexOf(dir.toLowerCase() + '/') === 0; })) {
      setHtml(el.rows, '<div class="dv-empty">This folder isn’t in the drive any more. <button type="button" class="dv-link" data-act="cd" data-path="">Back to the top</button></div>');
      setHtml(el.sum, '');
      shown = [];
      return;
    }
    if (dir && !r.flat) {
      var up = dir.split('/').slice(0, -1).join('/');
      out.push('<div class="dv-row dv-dir dv-upr" role="row" data-act="cd" data-path="' + esc(up) + '" data-drop="' + esc(up) + '" tabindex="0"><span class="dv-c-sel"></span><span class="dv-c-name"><span class="dv-ic" aria-hidden="true">↩</span><span class="dv-n"><b>..</b><small>Up to ' + esc(up ? up.split('/').pop() : d.folder) + '</small></span></span></div>');
    }
    rows.slice(0, ROWS_MAX).forEach(function (e, i) {
      if (e.dir) {
        var inside = filesOf(d, e);
        out.push('<div class="dv-row dv-dir" role="row" data-act="cd" data-path="' + esc(e.path) + '" data-drop="' + esc(e.path) + '" data-i="' + i + '" tabindex="0">' +
          box(tickState(inside), e.name, inside.length ? '' : ' disabled') +
          '<span class="dv-c-name"><span class="dv-ic" aria-hidden="true">📁</span><span class="dv-n"><b>' + esc(e.name) + '</b>' +
            (r.flat && e.path.indexOf('/') > 0 ? '<small class="dv-where">' + esc(e.path.slice(0, e.path.lastIndexOf('/'))) + '</small>' : '') +
            '<small class="dv-meta-d">' + (e.files ? plural(e.files, 'file') : 'empty') + '</small></span></span>' +
          '<span class="dv-c-size">' + (e.files ? K.fmtBytes(e.size) : '—') + '</span>' +
          '<span class="dv-c-time" title="' + esc(fullWhen(e.mtime)) + '">' + esc(fmtWhen(e.mtime)) + '</span>' +
          '<span class="dv-c-kind">Folder</span><span class="dv-c-act"><span class="dv-go" aria-hidden="true">›</span></span></div>');
        return;
      }
      var h = heldOf(e, r.hm), f = view.fstate[e.key], kind = D.kindOf(e.name, e.mime);
      var where = r.flat && e.path.indexOf('/') > 0 ? e.path.slice(0, e.path.lastIndexOf('/')) : '';
      var sub = (where ? '<small class="dv-where">' + esc(where) + '</small>' : '') + '<small class="dv-meta">' + esc(K.fmtBytes(e.size) + (e.mtime ? ' · ' + fmtWhen(e.mtime) : '')) + '</small>';
      var note = f && f.state === 'error' && !h ? '<small class="dv-err">' + esc(f.err) + '</small>' : h ? '<small class="dv-ok">' + (stale(h, e) ? 'An older copy is on this device' : 'On this device') + '</small>' : '';
      var hid = showHidden && isHidden(d.did, e);
      if (hid) note += '<small class="dv-hidden-n">🙈 Hidden here</small>';
      out.push('<div class="dv-row dv-file' + (h ? ' held' : '') + (hid ? ' dv-hid' : '') + (sel[e.key] ? ' picked' : '') + '" role="row" data-key="' + esc(e.key) + '" data-i="' + i + '"' + (h ? ' data-id="' + esc(h.id) + '"' : '') + '>' +
        box(sel[e.key] ? 'on' : '', e.name) +
        '<span class="dv-c-name"><span class="dv-ic" aria-hidden="true">' + KIND_ICON[kind] + '</span><span class="dv-n"><b title="' + esc(e.path) + '">' + esc(e.name) + '</b>' + sub + note + '</span></span>' +
        '<span class="dv-c-size">' + K.fmtBytes(e.size) + '</span>' +
        '<span class="dv-c-time" title="' + esc(fullWhen(e.mtime)) + '">' + esc(fmtWhen(e.mtime)) + '</span>' +
        '<span class="dv-c-kind">' + KIND_LABEL[kind] + '</span>' +
        '<span class="dv-c-act">' + actCell(e, h, d) + '</span></div>');
    });
    if (!rows.length) {
      var what = r.pq.bad.length ? 'Not a date: ' + esc(r.pq.bad.join(', ')) + ' — try 2026-11-01, 2026-11-01 14:30, 11/1/2026, today or yesterday.'
        : q.trim() ? 'Nothing matches “' + esc(q.trim()) + '”' + (prefs.scope === 'folder' && dir ? ' in this folder' : '') + '.'
        : r.any ? 'Nothing here matches the filters (' + esc(filterWords(d)) + ').' + (AGE_MS[prefs.age] ? ' <button type="button" class="dv-link" data-act="age-any">Show all time</button>' : '')
        : (dir ? 'This folder is empty.' : 'This drive is empty.') + (d.ready ? ' Upload into it, or drop files here.' : '');
      out.push('<div class="dv-empty">' + what + '</div>');
    }
    if (rows.length > ROWS_MAX) out.push('<div class="dv-empty">+' + (rows.length - ROWS_MAX) + ' more — search or filter to narrow it down.</div>');
    setHtml(el.rows, out.join(''));
    P.querySelectorAll('input[data-ind]').forEach(function (x) { x.indeterminate = true; });
    // the header's box: everything shown (folders count for what's in them)
    var vis = visibleFiles(d), st = tickState(vis);
    el.allsel.checked = st === 'on'; el.allsel.indeterminate = st === 'some'; el.allsel.disabled = !vis.length;
    var nd = 0, nf = 0, bytes = 0;
    rows.forEach(function (e) { if (e.dir) nd++; else { nf++; bytes += e.size; } });
    setHtml(el.sum, (nd ? plural(nd, 'folder') + ' · ' : '') + plural(nf, 'file') + (nf ? ' · ' + K.fmtBytes(bytes) : '') +
      (nf < r.all ? ' <span>(of ' + r.all + ')</span>' : ''));
  }
  // The filters in force, in words: "past hour · images · not on this device yet".
  function filterWords(d) {
    var w = [];
    if (AGE_MS[prefs.age]) w.push(AGE_LABEL[prefs.age].toLowerCase());
    if (prefs.kind !== 'all') KINDS.forEach(function (k) { if (k[0] === prefs.kind) w.push(k[1].toLowerCase()); });
    if (!d.mine && prefs.place !== 'all') w.push(prefs.place === 'here' ? 'on this device' : 'not on this device yet');
    return w.join(' · ') || 'all of it hidden here';
  }
  function visibleFiles(d) {
    var seen = {}, out = [];
    shown.forEach(function (row) { filesOf(d, row).forEach(function (f) { if (!seen[f.key]) { seen[f.key] = 1; out.push(f); } }); });
    return out;
  }
  function paintHint(pq) {
    var hint = el.qhint;
    if (!pq.conds.length && !pq.bad.length) { hint.hidden = true; setHtml(hint, ''); return; }
    var words = { '>': 'after', '>=': 'from', '<': 'before', '<=': 'through', '=': 'on' };
    var parts = pq.conds.map(function (c) {
      var day = c.to - c.from >= 864e5 - 3600e3 * 2, at = new Date(c.from), shownAt;   // (a day can be 23 or 25 hours)
      try { shownAt = day ? at.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : at.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
      catch (e) { shownAt = at.toLocaleString(); }
      return 'modified ' + words[c.op] + ' ' + shownAt;
    });
    hint.hidden = false;
    setHtml(hint, (parts.length ? '🕑 ' + esc(parts.join(' and ')) : '') + (pq.bad.length ? (parts.length ? ' · ' : '') + '<span class="dv-err">Not a date: ' + esc(pq.bad.join(', ')) + '</span>' : ''));
  }
  // The bar for what's ticked: what can be done with all of it at once.
  function paintSel() {
    var d = view && cur(), bar = el.selbar;
    var es = d ? selEntries(d) : [];
    if (!es.length) { bar.hidden = true; setHtml(bar, ''); return; }
    var hm = heldMaps(d.did), bytes = 0, here = 0, texts = 0, away = 0, kept = 0, hid = 0;
    es.forEach(function (e) {
      bytes += e.size;
      if (isHidden(d.did, e)) hid++;
      var h = d.mine || heldOf(e, hm);
      if (h) here++; else away++;
      if (!d.mine && heldOf(e, hm)) kept++;
      if (isText(e)) texts++;
    });
    var busy = zip && zip.state === 'zipping' || !!pending;
    bar.hidden = false;
    setHtml(bar, '<span class="dv-seln"><b>' + plural(es.length, 'file') + ' selected</b> · ' + K.fmtBytes(bytes) + (away && !d.mine ? ' · ' + away + ' not on this device' : '') + '</span>' +
      '<span class="dv-selacts">' +
        (away && !d.mine ? '<button type="button" class="dv-btn dv-sm dv-primary" data-act="sel-get"' + (d.ready ? '' : ' disabled title="' + esc(d.host) + ' can’t send right now"') + '>⬇ Get ' + away + '</button>' : '') +
        '<button type="button" class="dv-btn dv-sm" data-act="sel-zip"' + (busy || (away && !d.ready) ? ' disabled' : '') + ' title="One .zip of them' + (away ? ' (gets the rest first)' : '') + ' — then download it or copy it as encoded text">🗜 Zip</button>' +
        (texts ? '<button type="button" class="dv-btn dv-sm" data-act="sel-insert"' + (busy ? ' disabled' : '') + ' title="Insert ' + plural(texts, 'text file') + ' into the open room as code blocks' + (texts < es.length ? ' (the others aren’t text)' : '') + '">📝 Insert ' + texts + '</button>' : '') +
        (kept ? '<button type="button" class="dv-btn dv-sm" data-act="sel-unhold" title="Remove this device’s copies (the drive keeps them)">× Remove ' + kept + ' here</button>' : '') +
        (hid < es.length ? '<button type="button" class="dv-btn dv-sm" data-act="sel-hide" title="Take them out of this list, in this browser only — the drive keeps them; “Show hidden” lists them again">🙈 Hide ' + (es.length - hid) + '</button>' : '') +
        (hid ? '<button type="button" class="dv-btn dv-sm" data-act="sel-unhide" title="List them again">👁 Unhide ' + hid + '</button>' : '') +
        '<button type="button" class="dv-btn dv-sm" data-act="sel-clear">Clear</button>' +
      '</span>');
  }
  // One progress bar for everything being fetched, however many beams it takes.
  function paintFetch() {
    var f = view && view.fetch, box2 = el.fetch;
    if (!f) { box2.hidden = el.got.hidden = true; setHtml(el.fetchBar, ''); setHtml(el.got, ''); return; }
    box2.hidden = false;
    box2.classList.toggle('live', !!f.active);
    paintGot(f);
    var pct = Math.floor(f.pct), line;
    if (f.active) {
      var what = f.state === 'prep' ? 'compressing there' + (f.prep ? ' · ' + f.prep + '%' : '…') : f.state === 'asking' ? 'asking' + (f.host ? ' ' + f.host : '') + '…' : f.state === 'saving' ? 'saving…' : '';
      line = '<b>Getting ' + (f.files === 1 ? '1 file' : (f.done + f.failed) + ' of ' + f.files + ' files') + '</b> · ' + pct + '% · ' + K.fmtBytes(f.got) + ' of ' + K.fmtBytes(f.bytes) + (what ? ' · ' + what : '') +
        (f.failed ? ' · <span class="dv-err">' + f.failed + ' failed</span>' : '');
    } else {
      line = (f.cancelled ? '<b>Stopped</b> — ' + plural(f.done, 'file') + ' got here' : '<b>✓ Got ' + plural(f.done, 'file') + '</b>' + (f.failed ? '' : ' · ' + K.fmtBytes(f.bytes))) +
        (f.failed ? ' · <span class="dv-err">' + f.failed + ' failed: ' + esc(f.errors.map(function (x) { return x.name + ' (' + x.why + ')'; }).join(', ')) + '</span>' : '');
    }
    setHtml(el.fetchBar, '<div class="dv-prog-t"><span>' + line + '</span>' +
      (f.active ? '<button type="button" class="dv-btn dv-sm" data-act="fetch-cancel">Stop</button>' : '<button type="button" class="dv-a dv-x" data-act="fetch-clear" aria-label="Dismiss">×</button>') + '</div>' +
      '<div class="dv-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + (f.active ? pct : 100) + '%"></i></div>');
  }
  // Under the bar: the files this fetch brought, newest first — Copy · Download (· Insert) right there, though their
  // rows leave the list once they're here. Its own element, so the bar's progress doesn't rebuild these buttons.
  function paintGot(f) {
    var got = (f.arrived || []).map(heldById).filter(Boolean).reverse();
    el.got.hidden = !got.length;
    setHtml(el.got, got.slice(0, GOT_MAX).map(function (h) {
      var where = h.path.indexOf('/') > 0 ? ' · ' + h.path.slice(0, h.path.lastIndexOf('/')) : '';
      return '<li data-id="' + esc(h.id) + '"><span class="dv-ic" aria-hidden="true">' + KIND_ICON[D.kindOf(h.name, h.mime)] + '</span>' +
        '<span class="dv-n"><b title="' + esc(h.path) + '">' + esc(h.name) + '</b><small>' + esc(K.fmtBytes(h.size) + where) + '</small></span>' +
        '<span class="dv-acts">' + (isText(h) ? '<button type="button" class="dv-a" data-act="insert" title="Insert into the open room as a code block">📝<span> Insert</span></button>' : '') +
        '<button type="button" class="dv-a" data-act="copy" title="' + esc(copyHow(h)) + '">⧉<span> Copy</span></button>' +
        '<button type="button" class="dv-a" data-act="save" title="Download">⬇<span> Download</span></button></span></li>';
    }).join('') + (got.length > GOT_MAX ? '<li class="dv-got-more">+' + (got.length - GOT_MAX) + ' more — under “On this device” below</li>' : ''));
  }
  function paintZip() {
    var b = el.zip;
    if (!zip && !pending) { b.hidden = true; setHtml(b, ''); return; }
    b.hidden = false;
    if (pending && !zip) { setHtml(b, '<div class="dv-prog live"><div class="dv-prog-t"><span>Getting ' + plural(pending.keys.length, 'file') + ' here first, then ' + (pending.act === 'zip' ? 'zipping them' : 'inserting them') + '…</span><button type="button" class="dv-btn dv-sm" data-act="pending-cancel">Cancel</button></div></div>'); return; }
    if (zip.state === 'zipping') {
      var pct = Math.floor(zip.pct || 0);
      setHtml(b, '<div class="dv-prog live"><div class="dv-prog-t"><span><b>Zipping ' + plural(zip.n, 'file') + '</b> · ' + pct + '%</span></div><div class="dv-meter"><i style="width:' + pct + '%"></i></div></div>');
      return;
    }
    setHtml(b, '<div class="dv-zipready"><span class="dv-ic" aria-hidden="true">📦</span><span class="dv-n"><b>' + esc(zip.name) + '</b><small>' + plural(zip.n, 'file') + ' · ' + K.fmtBytes(zip.size) + '</small></span>' +
      '<span class="dv-acts"><button type="button" class="dv-a" data-act="zip-save">⬇<span> Download</span></button>' +
      '<button type="button" class="dv-a" data-act="zip-copy" title="Copy the .zip as encoded text — paste it anywhere; the “Decode Encoded Text” script turns it back into the .zip">⧉<span> Copy as text</span></button>' +
      '<button type="button" class="dv-a dv-x" data-act="zip-clear" aria-label="Discard the zip">×</button></span></div>');
  }
  // Links being downloaded by the drive's computer: one bar for those under way, each one folded underneath.
  function linkLine(l, d) {
    switch (l.state) {
      case 'queued': return d.ready ? 'Waiting its turn' : 'Waiting for ' + d.host + (d.online ? '' : ' (offline)');
      case 'downloading': return 'Downloading' + (l.total ? ' · ' + Math.floor(l.got * 100 / l.total) + '% · ' + K.fmtBytes(l.got) + ' of ' + K.fmtBytes(l.total) : l.got ? ' · ' + K.fmtBytes(l.got) : '…');
      case 'done': return (l.replaced ? 'Replaced ' : 'Saved as ') + l.path + ' · ' + K.fmtBytes(l.got);
      default: return l.why || 'Didn’t work';
    }
  }
  function paintLinks() {
    var d = view && cur(), b = el.links, ls = d && d.links ? d.links : [];
    if (!ls.length) { b.hidden = true; setHtml(b, ''); return; }
    b.hidden = false;
    var going = ls.filter(function (l) { return l.state === 'queued' || l.state === 'downloading'; });
    var got = 0, total = 0, sized = true, ok = 0, bad = 0;
    ls.forEach(function (l) { if (l.state === 'done') ok++; else if (l.state === 'error') bad++; });
    going.forEach(function (l) { got += l.got; if (l.total) total += l.total; else sized = false; });
    var down = going.filter(function (l) { return l.state === 'downloading'; }).length, pct = sized && total ? Math.floor(got * 100 / total) : 0;
    var who = d.mine ? 'this computer' : d.host, line;
    if (going.length && !down) line = '<b>' + plural(going.length, 'link') + ' waiting for ' + esc(who) + '</b>' + (d.online ? '' : ' (offline — they’ll go when it’s back)');
    else if (going.length) line = '<b>' + esc(who) + ' is downloading ' + plural(going.length, 'link') + '</b> · ' + (sized && total ? pct + '% · ' + K.fmtBytes(got) + ' of ' + K.fmtBytes(total) : K.fmtBytes(got));
    else line = '<b>✓ ' + plural(ok, 'link') + ' downloaded</b>' + (bad ? ' · <span class="dv-err">' + bad + ' failed</span>' : '');
    setHtml(b, '<div class="dv-prog' + (going.length ? ' live' : '') + '"><div class="dv-prog-t"><span>🔗 ' + line + '</span>' +
      (ok + bad ? '<button type="button" class="dv-btn dv-sm" data-act="links-clear">Clear finished</button>' : '') + '</div>' +
      (going.length ? '<div class="dv-meter' + (down && !(sized && total) ? ' busy' : '') + '"><i style="width:' + (down ? (sized && total ? pct : 100) : 0) + '%"></i></div>' : '') +
      '<details class="dv-upd"' + (bad ? ' open' : '') + '><summary>' + plural(ls.length, 'link') + '</summary><ul class="dv-list">' + ls.map(function (l) {
        var isBad = l.state === 'error', live = l.state === 'queued' || l.state === 'downloading';
        var nm = l.name || (function () { try { var u = new URL(l.url); return decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname); } catch (e) { return l.url; } })();
        return '<li data-link="' + esc(l.id) + '"><span class="dv-ic" aria-hidden="true">' + (l.state === 'done' ? '✅' : isBad ? '⚠️' : '🔗') + '</span>' +
          '<span class="dv-n"><b title="' + esc(l.url) + '">' + esc(nm) + '</b><small>' + esc(l.site + ' → ' + (l.dir || 'top of the drive') + (l.by ? ' · asked by ' + l.by : '')) + '</small>' +
          '<small class="' + (isBad ? 'dv-err' : 'dv-ok') + '">' + esc(linkLine(l, d)) + '</small></span>' +
          '<button type="button" class="dv-a dv-x" data-act="link-drop" title="' + (live ? 'Stop it' : 'Clear it') + '" aria-label="' + (live ? 'Stop ' : 'Clear ') + esc(nm) + '">×</button></li>';
      }).join('') + '</ul></details></div>');
  }
  function upLine(u) {
    switch (u.state) {
      case 'queued': return 'Waiting';
      case 'packing': return 'Compressing first (over 100 MB) · ' + u.pct + '%';
      case 'sending': return 'Sending · ' + u.pct + '%' + (u.packed ? ' · zipped to ' + K.fmtBytes(u.packed) : '');
      case 'placing': return 'Sent — saving it there…';
      case 'placed': return (u.replaced ? 'Replaced ' : 'Saved as ') + u.path;
      case 'sent': return 'Sent (the drive didn’t confirm where it went)';
      case 'cancelled': return 'Cancelled';
      default: return u.err || 'Didn’t go through';
    }
  }
  function live(u) { return u.state === 'queued' || u.state === 'packing' || u.state === 'sending' || u.state === 'placing'; }
  // One progress bar for every upload; the files themselves folded underneath.
  function paintUploads() {
    var ups = view ? view.uploads : [], b = el.ups;
    if (!ups.length) { b.hidden = true; setHtml(b, ''); return; }
    b.hidden = false;
    var names = {};
    drives().forEach(function (x) { names[x.did] = x.host + ' › ' + x.folder; });
    var total = 0, done = 0, n = 0, ok = 0, bad = 0, going = 0;
    ups.forEach(function (u) {
      if (u.state === 'cancelled') return;
      n++; total += u.size;
      if (u.state === 'placed' || u.state === 'sent' || u.state === 'placing') { done += u.size; if (u.state !== 'placing') ok++; }
      else if (u.state === 'sending') done += u.size * (u.pct || 0) / 100;
      else if (u.state === 'error') { done += u.size; bad++; }
      if (live(u)) going++;
    });
    var pct = total ? Math.floor(done * 100 / total) : 100;
    var line = going ? '<b>Uploading ' + (n === 1 ? '1 file' : (ok + bad) + ' of ' + n + ' files') + '</b> · ' + pct + '% · ' + K.fmtBytes(done) + ' of ' + K.fmtBytes(total)
      : '<b>✓ Uploaded ' + plural(ok, 'file') + '</b>' + (bad ? ' · <span class="dv-err">' + bad + ' failed</span>' : '');
    setHtml(b, '<div class="dv-prog' + (going ? ' live' : '') + '"><div class="dv-prog-t"><span>' + line + '</span>' +
      (going ? '<button type="button" class="dv-btn dv-sm" data-act="up-stop">Stop</button>' : '<button type="button" class="dv-a dv-x" data-act="up-clear" aria-label="Dismiss">×</button>') + '</div>' +
      '<div class="dv-meter"><i style="width:' + (going ? pct : 100) + '%"></i></div>' +
      '<details class="dv-upd"' + (bad ? ' open' : '') + '><summary>' + plural(ups.length, 'file') + '</summary><ul class="dv-list">' + ups.map(function (u) {
        var isBad = u.state === 'error';
        return '<li data-up="' + u.id + '"><span class="dv-ic" aria-hidden="true">' + (u.state === 'placed' ? '✅' : isBad ? '⚠️' : '⬆') + '</span>' +
          '<span class="dv-n"><b>' + esc(u.name) + '</b><small>' + esc(K.fmtBytes(u.size) + ' → ' + (names[u.did] || 'drive') + (u.dir ? '/' + u.dir : '')) + '</small>' +
          '<small class="' + (isBad ? 'dv-err' : 'dv-ok') + '">' + esc(upLine(u)) + '</small></span>' +
          (live(u) && u.state !== 'placing' ? '<button type="button" class="dv-a dv-x" data-act="up-cancel" title="Cancel" aria-label="Cancel ' + esc(u.name) + '">×</button>' : '') + '</li>';
      }).join('') + '</ul></details></div>');
  }
  // Everything kept on this device, every drive (also files the drive no longer lists).
  function paintHeld() {
    var held = view ? view.held.slice().sort(function (a, b) { return b.at - a.at; }) : [];
    el.held.hidden = !held.length;
    if (!held.length) return;
    var bytes = 0;
    held.forEach(function (h) { bytes += h.size; });
    setHtml(el.heldSum, 'On this device · ' + plural(held.length, 'file') + ' · ' + K.fmtBytes(bytes));
    setHtml(el.heldList, '<ul class="dv-list">' + held.map(function (h) {
      return '<li data-id="' + esc(h.id) + '"><span class="dv-ic" aria-hidden="true">' + KIND_ICON[D.kindOf(h.name, h.mime)] + '</span>' +
        '<span class="dv-n"><b title="' + esc(h.path) + '">' + esc(h.name) + '</b><small>' + esc(K.fmtBytes(h.size) + ' · from ' + h.host + ' › ' + h.folder + (h.path.indexOf('/') > 0 ? '/' + h.path.slice(0, h.path.lastIndexOf('/')) : '') + ' · got ' + fmtWhen(h.at)) + '</small></span>' +
        '<span class="dv-acts">' + (isText(h) ? '<button type="button" class="dv-a" data-act="insert" title="Insert into the open room">📝</button>' : '') +
        '<button type="button" class="dv-a" data-act="save" title="Download">⬇</button><button type="button" class="dv-a" data-act="copy" title="' + esc(copyHow(h)) + '">⧉</button>' +
        '<button type="button" class="dv-a dv-x" data-act="unhold" title="Remove from this device" aria-label="Remove ' + esc(h.name) + ' from this device">×</button></span></li>';
    }).join('') + '</ul><div class="dv-held-foot"><button type="button" class="dv-btn dv-sm" data-act="held-clear">' + (el.held.__arm ? 'Tap again to remove all' : 'Remove all from this device') + '</button></div>');
  }
  function hostLine(s) {
    if (s.state === 'running') {
      var bits = [s.files + ' file' + (s.files === 1 ? '' : 's') + ' (' + K.fmtBytes(s.bytes) + ')' + (s.dirs ? ' in ' + plural(s.dirs, 'folder') : '') + ' listed for your other devices'];
      if (s.publishing) bits.push('updating the list…');
      else if (s.waiting) bits.push(plural(s.waiting, 'change') + ' settling');
      if (s.packing) bits.push('compressing a big file someone asked for');
      return { t: 'Shared: ' + bits.join(' · ') + '.' + (s.err ? ' Last problem: ' + s.err : ''), warn: false };
    }
    if (s.state === 'permission') return { t: 'Chrome took the folder back, so the drive is paused. Click Reconnect and choose “Allow on every visit” — then it keeps working while this computer is locked.', warn: true, reconnect: true };
    if (s.state === 'waiting') return { t: s.note || 'Shared from another tab of this browser.', warn: false };
    if (s.state === 'nosync') return { t: 'Needs Sync to reach your other devices.', warn: true };
    if (s.state === 'error') return { t: s.note || 'Stopped after a problem.', warn: true, reconnect: true };
    return { t: s.state === 'starting' ? 'Starting…' : 'Not shared right now.', warn: false };
  }
  function ignoreLine(s) {
    var n = s && s.ignoreRules || 0, hid = s && s.ignored || 0;
    return '<p class="dv-note dv-fine dv-ign">🙈 <b>driveignore</b> — ' + (n ? plural(n, 'rule') + (s && s.configured ? ' · ' + (hid ? hid + ' file' + (hid === 1 ? '' : 's') + ' / folder' + (hid === 1 ? '' : 's') + ' left out here' : 'nothing left out here') : '') : 'a room of .gitignore rules every shared drive follows') +
      ' <button type="button" class="dv-link" data-act="ignore">Edit driveignore</button></p>';
  }
  // Where links are downloaded through when a site won't let pages read them — this computer's own setting.
  function paintHostAdv() {
    var s = hostSt, box2 = el.hostAdv;
    if (!V || !s || !s.supported || !s.configured) { setHtml(box2, ''); return; }
    var t = V.proxy ? V.proxy() : '';
    setHtml(box2, '<details class="dv-adv"><summary>Download proxy for links' + (t ? ' · on' : ' (optional)') + '</summary>' +
      '<p class="dv-note dv-fine">Some sites don’t let web pages download their files (no CORS), so a link to them fails here. A proxy of your own — a Cloudflare Worker, say — can fetch them instead: ' +
      'put its address below, with <code>{url}</code> where the link goes. Only this computer uses it, and only when the site itself says no.</p>' +
      '<div class="dv-row2"><input type="url" class="dv-proxy" placeholder="https://my-proxy.example.workers.dev/?url={url}" aria-label="Download proxy address" value="' + esc(t) + '">' +
      '<button type="button" class="dv-btn dv-sm" data-act="proxy-save">Save</button>' + (t ? '<button type="button" class="dv-btn dv-sm" data-act="proxy-off">Turn off</button>' : '') + '</div></details>');
  }
  function paintHost() {
    paintHostAdv();
    var s = hostSt, body = el.hostBody;
    if (!V || !s) { setHtml(body, '<p class="dv-note">' + (V ? 'Loading…' : '') + '</p>'); return; }
    if (!s.supported) { setHtml(body, '<p class="dv-note">Sharing a folder works in <b>desktop Chrome or Edge</b> (they can read and write a folder you pick). Phones and Safari can browse, fetch and upload.</p>' + ignoreLine(s)); return; }
    if (!s.configured) {
      setHtml(body, '<p class="dv-note">Pick a folder and your other devices can see what’s in it — names, sizes, dates, sealed with your Sync key — fetch any file, and upload into it. Only that list is kept in the cloud; files travel when someone asks. Big files are gzipped on the way when that gets them under 100 MB.</p>' +
        '<div class="dv-row2"><button type="button" class="dv-btn dv-primary" data-act="link">💽 Share a folder…</button></div>' +
        (s.sync ? '' : '<p class="dv-note dv-warn">Needs Sync (Settings) to reach your other devices.</p>') + ignoreLine(s));
      return;
    }
    var h = hostLine(s), rs = window.__cadeBeamRecv && window.__cadeBeamRecv.status ? window.__cadeBeamRecv.status() : null;
    var jobs = s.jobs.map(function (j) {
      if (j.link) return '<li>' + esc('Downloading ' + j.name + ' from ' + j.site) + (j.total ? ' · ' + K.fmtPct(j.pct) : j.got ? ' · ' + K.fmtBytes(j.got) : '') + '</li>';
      return '<li>' + esc(j.from ? 'Receiving ' + j.name + ' from ' + j.from : (j.state === 'connecting' ? 'Connecting to ' + j.to + ' for ' + j.name : 'Sending ' + j.name + ' to ' + j.to)) + (j.pct ? ' · ' + K.fmtPct(j.pct) : '') + '</li>';
    }).join('');
    var log = s.log.slice().reverse().slice(0, 4).map(function (l) { return '<li>' + esc(l.m) + ' <span>' + esc(new Date(l.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) + '</span></li>'; }).join('');
    setHtml(body, '<div class="dv-hostbox">' +
      '<div class="dv-drive"><span class="dv-ic" aria-hidden="true">💽</span><span class="dv-dn"><b>' + esc(s.folder) + '</b><small>on this computer</small></span></div>' +
      '<p class="dv-note' + (h.warn ? ' dv-warn' : '') + '">' + esc(h.t) + '</p>' +
      (jobs ? '<ul class="dv-log live">' + jobs + '</ul>' : '') + (log ? '<ul class="dv-log">' + log + '</ul>' : '') +
      '<div class="dv-row2">' + (h.reconnect ? '<button type="button" class="dv-btn dv-primary" data-act="reconnect">Reconnect</button>' : '') +
        (s.state === 'running' ? '<button type="button" class="dv-btn dv-sm" data-act="scan" title="Look for changes now, and write the whole list again">Check now</button>' : '') +
        '<button type="button" class="dv-btn dv-sm" data-act="link">Change folder…</button>' +
        '<button type="button" class="dv-btn dv-sm" data-act="unlink">' + (unlinkArm ? 'Tap again to stop sharing' : 'Stop sharing') + '</button></div>' +
      ignoreLine(s) +
      '<p class="dv-note dv-fine">Keeps working while this computer is locked, as long as it’s awake (not asleep) and this page stays open — in Chrome’s ' +
        'Settings › Performance you can add this site to “Always keep these sites active”.' +
        (rs && !rs.enabled ? ' With “Receive files from my other devices” off (Settings), sharing stops when you close Drive.' : '') + '</p>' +
      '</div>');
  }

  // ---- copy / download ---------------------------------------------------------------------------------------
  function copyHow(h) {
    var k = D.kindOf(h.name, h.mime);
    if (k === 'text' && h.size <= COPY_TEXT_MAX) return 'Copy its text';
    if (k === 'image' && /^image\/(png|jpeg|webp|gif|bmp)$/.test(h.mime || '')) return 'Copy the image';
    return 'Copy as encoded text (restore it with the “Decode Encoded Text” script)';
  }
  function writeClip(type, blobP) {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      try { var item = {}; item[type] = blobP; return navigator.clipboard.write([new window.ClipboardItem(item)]); } catch (e) {}
    }
    if (type === 'text/plain' && navigator.clipboard && navigator.clipboard.writeText) return blobP.then(function (b) { return b.text(); }).then(function (t) { return navigator.clipboard.writeText(t); });
    return Promise.reject(new Error('This browser can’t copy that'));
  }
  function toPng(blob) {
    if (blob.type === 'image/png') return Promise.resolve(blob);
    return createImageBitmap(blob).then(function (bm) {
      var c = document.createElement('canvas');
      c.width = bm.width; c.height = bm.height;
      c.getContext('2d').drawImage(bm, 0, 0);
      return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(new Error('Couldn’t convert the image')); }, 'image/png'); });
    });
  }
  function heldById(id) { return (view ? view.held : []).filter(function (h) { return h.id === id; })[0] || null; }
  function blobNow(id) { return blobs[id] && blobs[id].blob ? Promise.resolve(blobs[id].blob) : V.heldBlob(id); }
  function doCopy(h) {
    copyBlob(h, blobNow(h.id).then(function (b) { if (!b) throw new Error('It’s no longer on this device'); return b; }), blobs[h.id] && blobs[h.id].blob);
  }
  // f: { name, mime, size }; bp: Promise of its Blob; ready: the Blob if it's at hand already.
  function copyBlob(f, bp, ready) {
    var how = copyHow(f);
    var done = function () { Cade.showToast('Copied ' + f.name + (how === 'Copy the image' ? ' (image)' : ''), 'success', 2000); };
    var fail = function (e) { Cade.showToast('Couldn’t copy ' + f.name + ': ' + ((e && e.message) || e), 'error', 3500); };
    if (how === 'Copy its text') { writeClip('text/plain', bp.then(function (b) { return b.text(); }).then(function (t) { return new Blob([t], { type: 'text/plain' }); })).then(done, fail); return; }
    if (how === 'Copy the image') { writeClip('image/png', bp.then(toPng)).then(done, fail); return; }
    if (ready && Cade.files && Cade.files.copyAsText) { Cade.files.copyAsText(ready, f.name, f.mime); return; }
    bp.then(function (blob) { return Cade.files.copyAsText(blob, f.name, f.mime); }).catch(fail);
  }
  function doSave(h) {
    var b = blobs[h.id] && blobs[h.id].blob;
    if (b) { Cade.files.save(b, h.name); return; }
    V.heldBlob(h.id).then(function (blob) { if (blob) Cade.files.save(blob, h.name); else Cade.showToast(h.name + ' is no longer on this device', 'error', 3000); });
  }

  // ---- several files: get, zip, insert -------------------------------------------------------------------------
  // The bytes of a file that's here (kept in this browser, or in this computer's own drive). → Promise<Blob>
  function blobOf(d, e) {
    if (d.mine) return V.localFile(e.key);
    var h = heldOf(e, heldMaps(d.did));
    if (!h) return Promise.reject(new Error(e.name + ' isn’t on this device'));
    return blobNow(h.id).then(function (b) { if (!b) throw new Error(e.name + ' isn’t on this device any more'); return b; });
  }
  function notHere(d, es) { if (d.mine) return []; var hm = heldMaps(d.did); return es.filter(function (e) { return !heldOf(e, hm); }); }
  // Do act ('zip' | 'insert') with these files — getting the ones that aren't here first.
  function withFiles(d, es, act) {
    var away = notHere(d, es);
    if (!away.length) { (act === 'zip' ? makeZip : insertFiles)(d, es); return; }
    var why = V.getMany(d.did, away.map(function (e) { return e.key; }));
    if (why) { Cade.showToast(why, 'error', 4000); return; }
    pending = { act: act, did: d.did, keys: es.map(function (e) { return e.key; }), away: away.map(function (e) { return e.key; }), t: Date.now() };
    render();
  }
  // A pending zip / insert goes once its files are here (those that failed to come are left out, and said so).
  function runPending() {
    if (!pending || !view) return;
    var d = cur();
    if (!d || d.did !== pending.did) return;
    var by = {};
    d.entries.forEach(function (e) { by[e.key] = e; });
    var es = pending.keys.map(function (k) { return by[k]; }).filter(Boolean), hm = heldMaps(d.did);
    // until the fetch shows up at all (or a while has passed), keep waiting
    var seen = pending.away.some(function (k) { return view.fstate[k] || (by[k] && heldOf(by[k], hm)); });
    if (!seen && Date.now() - pending.t < 15000) return;
    var waiting = es.filter(function (e) { var f = view.fstate[e.key]; return !heldOf(e, hm) && f && f.state !== 'error'; });
    if (waiting.length || (view.fetch && view.fetch.active)) return;
    var act = pending.act, here = es.filter(function (e) { return heldOf(e, hm); });
    pending = null;
    if (here.length < es.length) Cade.showToast(plural(es.length - here.length, 'file') + ' didn’t come — left out', 'error', 3500);
    if (here.length) setTimeout(function () { (act === 'zip' ? makeZip : insertFiles)(d, here); }, 0);
    else render();
  }
  // The folder the files have in common (to keep paths in the zip short).
  function commonDir(es) {
    var segs = null;
    es.forEach(function (e) {
      var s = e.path.split('/').slice(0, -1);
      if (!segs) { segs = s; return; }
      var i = 0; while (i < segs.length && i < s.length && segs[i].toLowerCase() === s[i].toLowerCase()) i++;
      segs = segs.slice(0, i);
    });
    return (segs || []).join('/');
  }
  function makeZip(d, es, again) {
    var Z = window.JSZip;
    if (!Z && Cade.zipLib && !again) { Cade.zipLib().then(function () { makeZip(d, es, true); }); return; }
    if (!Z) { Cade.showToast('Zip library not loaded (offline?)', 'error', 3500); return; }
    var base = commonDir(es), name = K.safeName((base ? base.split('/').pop() : d.folder) || 'files') + '.zip';
    zip = { state: 'zipping', pct: 0, n: es.length, name: name };
    render();
    var z = new Z(), me = zip;
    Promise.all(es.map(function (e) {
      return blobOf(d, e).then(function (b) {
        var rel = base ? e.path.slice(base.length + 1) : e.path;
        z.file(rel, b, { date: e.mtime ? new Date(e.mtime) : new Date(), compression: D.isPacked(e.name, e.mime, null) ? 'STORE' : 'DEFLATE' });
      });
    })).then(function () {
      return z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }, mimeType: 'application/zip' },
        function (m) { if (zip === me) { me.pct = m.percent; paintZip(); } });
    }).then(function (blob) {
      if (zip !== me) return;
      zip = { state: 'ready', name: name, n: es.length, blob: blob, size: blob.size };
      render();
    }, function (err) {
      if (zip === me) zip = null;
      Cade.showToast('Couldn’t zip them: ' + ((err && err.message) || err), 'error', 4000);
      render();
    });
  }
  // Into the open room, each as "<path>" + a fenced code block — what Import Text does.
  function insertFiles(d, es) {
    var texts = es.filter(isText), big = texts.filter(function (e) { return e.size > INSERT_MAX; });
    texts = texts.filter(function (e) { return e.size <= INSERT_MAX; });
    if (big.length) Cade.showToast(plural(big.length, 'file') + ' over 5 MB left out — download those instead', 'info', 3500);
    if (!texts.length) { if (!big.length) Cade.showToast('Only text and code files can be inserted', 'info', 3000); return; }
    var importer = Cade.importText ? function (f) { return Cade.importText(f); } : window.routeIncomingFiles;
    if (!importer) { Cade.showToast('Inserting isn’t available here', 'error', 3000); return; }
    Promise.all(texts.map(function (e) {
      return blobOf(d, e).then(function (b) {
        var f = new File([b], e.name, { type: e.mime || 'text/plain', lastModified: e.mtime || Date.now() });
        try { f.relativePath = e.path; } catch (x) {}
        return f;
      });
    })).then(function (files) { return importer(files); }).catch(function (err) {
      Cade.showToast('Couldn’t insert: ' + ((err && err.message) || err), 'error', 3500);
    });
  }
  function entryOfRow(d, row) {
    var key = row && row.getAttribute('data-key');
    if (key) return d.entries.filter(function (x) { return x.key === key; })[0] || null;
    var id = row && row.getAttribute('data-id'), h = id ? heldById(id) : null;
    return h ? { key: h.key, path: h.path, name: h.name, size: h.size, mime: h.mime, mtime: h.mtime, fp: h.fp, held: h } : null;
  }

  // ---- uploads: ask about names already there -------------------------------------------------------------------
  function upload(files, into) {
    var d = cur();
    if (!d || !files || !files.length) return;
    if (!d.ready) { Cade.showToast(V.put(d.did, into, []) || (d.host + ' can’t take files right now'), 'error', 4000); return; }
    var names = files.map(function (f) { return K.safeName(f.name || 'file'); });
    var cl = D.clashes(d.entries, into, names);
    var clashing = files.filter(function (f, i) { return cl[names[i].toLowerCase()]; });
    var go = function (choices) {
      if (!choices) return;
      var why = V.put(d.did, into, files, choices);
      if (why) { Cade.showToast(why, 'error', 4000); return; }
      var sent = names.filter(function (n) { return choices[n.toLowerCase()] !== 'skip'; });
      if (sent.length) Cade.showToast('Uploading ' + (sent.length === 1 ? sent[0] : sent.length + ' files') + ' to ' + d.host + ' › ' + d.folder + (into ? '/' + into : ''), 'info', 2500);
    };
    if (!clashing.length) { go({}); return; }
    askClashes(clashing.map(function (f) { var n = K.safeName(f.name || 'file'); return { file: f, name: n, had: cl[n.toLowerCase()] }; }), into, d).then(go);
  }
  // One question per clash (or one for all) → { lowName: 'replace' | 'keep' | 'skip' }, or null for Cancel.
  function askClashes(list, into, d) {
    return new Promise(function (resolve) {
      var choices = {}, i = 0;
      function next() {
        if (i >= list.length) { closeDialog(); resolve(choices); return; }
        var c = list[i], left = list.length - i - 1, isDir = !!(c.had && c.had.dir);
        var where = into ? '“' + into + '”' : 'the top of ' + d.folder;
        var had = isDir ? 'A folder there has this name — it can’t be replaced.'
          : 'There: ' + K.fmtBytes(c.had.size || 0) + (c.had.mtime ? ', modified ' + fullWhen(c.had.mtime) : '') + '. Yours: ' + K.fmtBytes(c.file.size) + (c.file.lastModified ? ', modified ' + fullWhen(c.file.lastModified) : '') + '.';
        openDialog('<h3>“' + esc(c.name) + '” is already in ' + esc(where) + '</h3><p>' + esc(had) + '</p>' +
          (left ? '<label class="dv-tick"><input type="checkbox" class="dv-all"> Do the same for the other ' + left + ' name' + (left === 1 ? '' : 's') + ' already there</label>' : '') +
          '<div class="dv-row2 dv-dlg-btns">' +
            '<button type="button" class="dv-btn dv-primary" data-pick="replace"' + (isDir ? ' disabled' : '') + '>Replace</button>' +
            '<button type="button" class="dv-btn" data-pick="keep" title="Upload it as “' + esc(D.freeName(c.name, function (low) { return !!D.clashes(d.entries, into, [low])[low]; })) + '”">Keep both</button>' +
            '<button type="button" class="dv-btn" data-pick="skip">Skip</button>' +
            '<button type="button" class="dv-btn" data-pick="cancel">Cancel</button>' +
          '</div>', function (pick, dlg) {
          if (pick === 'cancel') { closeDialog(); resolve(null); return; }
          var all = dlg.querySelector('.dv-all');
          var take = all && all.checked ? list.slice(i) : [c];
          take.forEach(function (x) { choices[x.name.toLowerCase()] = pick === 'replace' && x.had && x.had.dir ? 'keep' : pick; });
          i += take.length;
          next();
        });
      }
      next();
    });
  }
  function openDialog(html, onPick) {
    var dlg = el.dialog;
    dialogQ = onPick;
    dlg.innerHTML = '<div class="dv-dlg" role="dialog" aria-modal="true">' + html + '</div>';
    dlg.hidden = false;
    var first = dlg.querySelector('input[type="text"], [data-pick]:not([disabled])');
    if (first) try { first.focus(); } catch (e) {}
  }
  function closeDialog() { dialogQ = null; if (el.dialog) { el.dialog.hidden = true; el.dialog.innerHTML = ''; } }
  function onDialogClick(e) {
    var b = e.target.closest ? e.target.closest('[data-pick]') : null;
    if (!b || b.disabled || !dialogQ) return;
    dialogQ(b.getAttribute('data-pick'), el.dialog);
  }
  // A link for the drive's computer to download into the folder on screen (or the one given).
  function linkDialog(url, into) {
    var d = cur();
    if (!d) return;
    var at = into == null ? dir : into;
    var where = (at ? '“' + at + '”' : 'the top of ' + d.folder) + (d.mine ? ' on this computer' : ' on ' + d.host);
    openDialog('<h3>Download a link into ' + esc(where) + '</h3>' +
      '<p>' + (d.mine ? 'This computer' : esc(d.host)) + ' downloads it straight from the web — it doesn’t pass through this device' +
        (d.ready ? '.' : ', once it’s back online.') + ' It needs a direct link to the file.</p>' +
      '<input type="url" class="dv-url" aria-label="Link to a file" placeholder="https://example.com/file.zip" value="' + esc(url || '') + '" enterkeyhint="go">' +
      '<input type="text" class="dv-lname" maxlength="120" aria-label="Save as (optional)" placeholder="Save as… (optional — else the site’s name for it)">' +
      '<label class="dv-tick"><input type="checkbox" class="dv-lrep"> Replace a file with that name (else keep both)</label>' +
      '<p class="dv-dlg-err dv-err" hidden></p>' +
      '<div class="dv-row2 dv-dlg-btns"><button type="button" class="dv-btn dv-primary" data-pick="go">Download it</button><button type="button" class="dv-btn" data-pick="cancel">Cancel</button></div>',
      function (pick, dlg) {
        if (pick !== 'go') { closeDialog(); return; }
        var u = dlg.querySelector('.dv-url'), nm = dlg.querySelector('.dv-lname'), rp = dlg.querySelector('.dv-lrep'), err = dlg.querySelector('.dv-dlg-err');
        var c = D.checkLink(u ? u.value : '', !(window.location && window.location.protocol === 'http:'));
        if (c.why) { if (err) { err.textContent = c.why; err.hidden = false; } else Cade.showToast(c.why, 'error', 3000); return; }
        closeDialog();
        V.addLink(d.did, at, u.value, { name: nm ? nm.value.trim() : '', replace: !!(rp && rp.checked) }).then(function () {
          Cade.showToast((d.mine ? 'This computer is' : d.host + (d.ready ? ' is' : ' will be')) + ' downloading it into ' + (at || d.folder) + (d.ready ? '' : ' when it’s back'), 'info', 3000);
        }, function (e) { Cade.showToast((e && e.message) || 'Couldn’t ask for it', 'error', 3500); });
      });
  }
  function newFolder() {
    var d = cur();
    if (!d || !d.ready) return;
    openDialog('<h3>New folder in ' + esc(dir ? '“' + dir + '”' : d.folder) + '</h3>' +
      '<input type="text" class="dv-name" maxlength="120" aria-label="Folder name" placeholder="Folder name" enterkeyhint="done">' +
      '<div class="dv-row2 dv-dlg-btns"><button type="button" class="dv-btn dv-primary" data-pick="make">Make it</button><button type="button" class="dv-btn" data-pick="cancel">Cancel</button></div>',
      function (pick, dlg) {
        if (pick !== 'make') { closeDialog(); return; }
        var name = dlg.querySelector('.dv-name').value.trim();
        if (!name) return;
        closeDialog();
        var at = dir;
        V.mkdir(d.did, at, name).then(function (path) {
          Cade.showToast('Folder ' + path.split('/').pop() + ' is ready on ' + d.host, 'success', 2500);
        }, function (e) { Cade.showToast((e && e.message) || 'Couldn’t make it', 'error', 3500); });
      });
  }

  // ---- events --------------------------------------------------------------------------------------------
  // Tick a row (shift: everything between it and the last one ticked); a folder's box takes all that's in it.
  function onTick(t, shift) {
    var d = cur();
    if (!d) return;
    var rowEl = t.closest('[data-i]'), i = rowEl ? +rowEl.getAttribute('data-i') : -1, row = shown[i];
    if (!row) return;
    var on = !!t.checked;
    var rows = shift && lastSel >= 0 && lastSel !== i ? shown.slice(Math.min(lastSel, i), Math.max(lastSel, i) + 1) : [row];
    rows.forEach(function (r) { filesOf(d, r).forEach(function (f) { if (on) sel[f.key] = 1; else delete sel[f.key]; }); });
    lastSel = i;
    render();
  }
  function onSelAll() {
    var d = cur();
    if (!d) return;
    var vis = visibleFiles(d), all = tickState(vis) === 'on';
    vis.forEach(function (f) { if (all) delete sel[f.key]; else sel[f.key] = 1; });
    lastSel = -1;
    render();
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-kind],[data-sort],[data-place]') : null;
    if (!t || !P.contains(t) || el.dialog.contains(t)) return;
    if (t.hasAttribute('data-kind')) { prefs.kind = t.getAttribute('data-kind'); savePrefs(); render(); return; }
    if (t.hasAttribute('data-place')) { prefs.place = t.getAttribute('data-place'); savePrefs(); render(); return; }
    if (t.hasAttribute('data-sort')) {
      var c = t.getAttribute('data-sort');
      if (prefs.sort === c) prefs.desc = !prefs.desc; else { prefs.sort = c; prefs.desc = c === 'size' || c === 'mtime'; }
      savePrefs(); render(); return;
    }
    var a = t.getAttribute('data-act'), d = cur(), row = t.closest('[data-key],[data-id]');
    if (a === 'sel') { onTick(t, !!e.shiftKey); return; }
    if (a === 'selall') { onSelAll(); return; }
    if (a === 'drive') { prefs.did = t.getAttribute('data-did') || ''; dir = ''; savePrefs(); render(); return; }
    if (a === 'cd') {
      dir = t.getAttribute('data-path') || ''; q = ''; el.q.value = '';
      render();
      try { el.tools.scrollIntoView({ block: 'nearest' }); } catch (x) {}
      return;
    }
    if (a === 'get') {
      var key = row && row.getAttribute('data-key');
      if (!key || !d) return;
      V.forget(key);
      var why = V.get(d.did, key);
      if (why) Cade.showToast(why, 'error', 4500);
      return;
    }
    if (a === 'insert') {
      var hid = row && !row.getAttribute('data-key') && row.getAttribute('data-id'), hk = hid ? heldById(hid) : null;
      if (hk) {   // from the list of what's on this device (its drive may be another, or gone)
        insertFiles({ mine: false, did: hk.did, entries: [] }, [{ key: hk.key, path: hk.path, name: hk.name, size: hk.size, mime: hk.mime, mtime: hk.mtime, fp: hk.fp }]);
        return;
      }
      var ie = d && entryOfRow(d, row);
      if (ie) withFiles(d, [ie], 'insert');
      return;
    }
    if (a === 'lsave' || a === 'lcopy') {   // this computer's own drive
      var le = row && d && d.mine ? d.entries.filter(function (x) { return x.key === row.getAttribute('data-key'); })[0] : null;
      if (!le) return;
      var fp = V.localFile(le.key);
      if (a === 'lcopy') { copyBlob(le, fp); return; }
      fp.then(function (f) { Cade.files.save(f, le.name); }, function (err) { Cade.showToast((err && err.message) || 'Couldn’t read it', 'error', 3500); });
      return;
    }
    // several at once
    if (a === 'sel-get') { var es = selEntries(d), w = V.getMany(d.did, notHere(d, es).map(function (x) { return x.key; })); if (w) Cade.showToast(w, 'error', 4000); return; }
    if (a === 'sel-zip') { withFiles(d, selEntries(d), 'zip'); return; }
    if (a === 'sel-insert') { withFiles(d, selEntries(d).filter(isText), 'insert'); return; }
    if (a === 'sel-unhold') { var hm = heldMaps(d.did); selEntries(d).forEach(function (x) { var hh = heldOf(x, hm); if (hh) V.unhold(hh.id); }); return; }
    if (a === 'sel-clear') { sel = {}; lastSel = -1; render(); return; }
    if (a === 'sel-hide' || a === 'sel-unhide') {
      var on = a === 'sel-hide', hes = selEntries(d).filter(function (x) { return isHidden(d.did, x) !== on; });
      setHidden(d.did, hes.map(function (x) { return x.path; }), on);
      sel = {}; lastSel = -1;
      Cade.showToast(on ? 'Hid ' + plural(hes.length, 'file') + ' in this browser — “Show hidden” lists them again' : 'Unhid ' + plural(hes.length, 'file'), 'info', 3000);
      render(); return;
    }
    if (a === 'age-any') { prefs.age = 'any'; el.when.value = 'any'; savePrefs(); render(); return; }
    if (a === 'fetch-cancel') { V.cancelFetch(); return; }
    if (a === 'fetch-clear') { V.clearFetch(); return; }
    if (a === 'pending-cancel') { pending = null; render(); return; }
    if (a === 'zip-save') { if (zip && zip.blob) Cade.files.save(zip.blob, zip.name); return; }
    if (a === 'zip-copy') { if (zip && zip.blob) Cade.files.copyAsText(zip.blob, zip.name, 'application/zip'); return; }
    if (a === 'zip-clear') { zip = null; render(); return; }
    var h = row && row.getAttribute('data-id') ? heldById(row.getAttribute('data-id')) : null;
    if (a === 'save') { if (h) doSave(h); return; }
    if (a === 'copy') { if (h) doCopy(h); return; }
    if (a === 'unhold') { if (h) V.unhold(h.id); return; }
    if (a === 'held-clear') {
      if (!el.held.__arm) { el.held.__arm = setTimeout(function () { el.held.__arm = 0; paintHeld(); }, 3000); paintHeld(); return; }
      clearTimeout(el.held.__arm); el.held.__arm = 0;
      V.clearHeld(); return;
    }
    if (a === 'up') { el.file.value = ''; el.file.click(); return; }
    if (a === 'link-add') { linkDialog('', dir); return; }
    if (a === 'link-drop') { var li = t.closest('[data-link]'); if (li && d) V.dropLink(d.did, li.getAttribute('data-link')); return; }
    if (a === 'links-clear') { if (d) (d.links || []).forEach(function (l) { if (l.state === 'done' || l.state === 'error') V.dropLink(d.did, l.id); }); return; }
    if (a === 'proxy-save') { var pi = P.querySelector('.dv-proxy'); V.setProxy(pi ? pi.value : ''); Cade.showToast(pi && pi.value.trim() ? 'Download proxy saved — used when a site won’t let pages download' : 'Download proxy off', 'info', 2500); return; }
    if (a === 'proxy-off') { V.setProxy(''); return; }
    if (a === 'mkdir') { newFolder(); return; }
    if (a === 'up-cancel') { var u = t.closest('[data-up]'); if (u) V.cancelUpload(+u.getAttribute('data-up')); return; }
    if (a === 'up-stop') { (view ? view.uploads : []).forEach(function (x) { if (live(x)) V.cancelUpload(x.id); }); return; }
    if (a === 'up-clear') { V.clearUploads(); return; }
    if (a === 'ignore') {
      V.editIgnore().then(function () { Cade.showToast('driveignore is open — one rule per line, like .gitignore', 'info', 3000); },
        function (err) { Cade.showToast((err && err.message) || 'Couldn’t open driveignore', 'error', 3500); });
      return;
    }
    if (a === 'link') {
      // the folder picker needs this click: V.link() calls it before anything else
      V.link().then(function (r) {
        Cade.showToast('Sharing “' + r.name + '” — your other devices can browse it now', 'success', 4000);
      }, function (err) {
        if (err && err.name === 'AbortError') return;
        Cade.showToast((err && err.message) || 'Couldn’t share that folder', 'error', 3500);
      });
      return;
    }
    // Chrome asks here — that's where "Allow on every visit" is offered
    if (a === 'reconnect') { V.reconnect().then(function (ok) { if (!ok) Cade.showToast('The drive stays paused until the folder is allowed', 'info', 2500); }); return; }
    if (a === 'scan') { V.syncNow(true); return; }
    if (a === 'unlink') {
      if (!unlinkArm) { unlinkArm = setTimeout(function () { unlinkArm = 0; paintHost(); }, 3000); paintHost(); return; }
      clearTimeout(unlinkArm); unlinkArm = 0;
      V.unlink().then(function () { Cade.showToast('Stopped sharing — the list is gone from the cloud (the files stay where they are)', 'info', 3000); });
    }
  }
  function onKey(e) {
    if (!el.dialog.hidden) {
      if (e.key === 'Escape') { e.stopPropagation(); if (dialogQ) dialogQ('cancel', el.dialog); }
      else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && dialogQ) {
        e.preventDefault();
        var main = el.dialog.querySelector('[data-pick]');
        dialogQ(main ? main.getAttribute('data-pick') : 'make', el.dialog);
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('dv-dir')) { e.preventDefault(); onClick({ target: e.target }); }
  }
  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  function hasLink(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'text/uri-list') >= 0; }
  // Files dropped on the panel go into the folder on screen — or into the folder whose row they're dropped on.
  // A link dropped there: the drive's computer downloads it (asked first).
  function onDrag(e) {
    if (!hasFiles(e) && hasLink(e) && cur()) {
      e.preventDefault(); e.stopPropagation();
      var lrow = e.target.closest ? e.target.closest('[data-drop]') : null;
      if (e.type === 'dragover' || e.type === 'dragenter') { try { e.dataTransfer.dropEffect = 'link'; } catch (x) {} P.classList.add('dv-dragging'); }
      else if (e.type === 'dragleave') { if (!e.relatedTarget || !P.contains(e.relatedTarget)) P.classList.remove('dv-dragging'); }
      else if (e.type === 'drop') {
        P.classList.remove('dv-dragging');
        var u = String(e.dataTransfer.getData('text/uri-list') || '').split(/\r?\n/).filter(function (x) { return x && x.charAt(0) !== '#'; })[0];
        if (u) linkDialog(u.trim(), lrow ? lrow.getAttribute('data-drop') : dir);
      }
      return;
    }
    if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation();
    var row = e.target.closest ? e.target.closest('[data-drop]') : null;
    P.querySelectorAll('.dv-over').forEach(function (x) { if (x !== row) x.classList.remove('dv-over'); });
    if (e.type === 'dragover' || e.type === 'dragenter') {
      try { e.dataTransfer.dropEffect = 'copy'; } catch (x) {}
      P.classList.add('dv-dragging');
      if (row) row.classList.add('dv-over');
    } else if (e.type === 'dragleave') { if (!e.relatedTarget || !P.contains(e.relatedTarget)) P.classList.remove('dv-dragging'); }
    else if (e.type === 'drop') {
      P.classList.remove('dv-dragging');
      if (row) row.classList.remove('dv-over');
      var files = Array.prototype.slice.call(e.dataTransfer.files || []);
      if (files.length) upload(files, row ? row.getAttribute('data-drop') : dir);
    }
  }

  // ---- panel lifecycle ----------------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    if (stopWatch) { stopWatch(); stopWatch = null; }
    if (offHost) { offHost(); offHost = null; }
    if (V) V.stop('widget');
    clearTimeout(unlinkArm); unlinkArm = 0;
    if (el.held) clearTimeout(el.held.__arm);
    closeDialog();
    P = null; el = {}; view = null; hostSt = null; blobs = {}; failed = '';
    sel = {}; selDid = ''; lastSel = -1; shown = []; pending = null; zip = null; hidden = null; showHidden = false; pass = function () { return true; };
  }
  function close() { var p = P; cleanup(); if (p) p.remove(); }
  function open() {
    if (P && P.isConnected) { close(); return; }
    if (P) cleanup();
    Cade.closeAllMenus();
    loadPrefs();
    P = Cade.mkPanel(PANEL_ID, '💽 Drive', bodyHtml());
    P._onClose = cleanup;
    el = {
      top: q$('.dv-top'), tools: q$('.dv-tools'), crumbs: q$('.dv-crumbs'), q: q$('.dv-q'), qhint: q$('.dv-qhint'), scope: q$('.dv-scope'), up: q$('[data-act="up"]'), mk: q$('[data-act="mkdir"]'),
      lk: q$('[data-act="link-add"]'), links: q$('.dv-links'), hostAdv: q$('.dv-host-adv'),
      when: q$('.dv-when'), deep: q$('.dv-deep'), place: q$('.dv-place'), table: q$('.dv-table'), rows: q$('.dv-rows'), sum: q$('.dv-sum'), allsel: q$('.dv-allsel'),
      selbar: q$('.dv-selbar'), fetch: q$('.dv-fetch'), fetchBar: q$('.dv-fetch-bar'), got: q$('.dv-got'), zip: q$('.dv-zip'), ups: q$('.dv-ups'),
      hidt: q$('.dv-hidt'), showHid: q$('.dv-showhid'), hidn: q$('.dv-hidn'),
      held: q$('.dv-held'), heldSum: q$('.dv-held summary'), heldList: q$('.dv-held-list'), host: q$('.dv-host'), hostBody: q$('.dv-host-body'),
      file: q$('.dv-picker'), dialog: q$('.dv-dialog')
    };
    var root = q$('.dv');
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    el.dialog.addEventListener('click', onDialogClick);
    el.q.addEventListener('input', function () { q = el.q.value; paintList(); paintSel(); });
    el.q.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.q.value) { e.stopPropagation(); el.q.value = ''; q = ''; paintList(); paintSel(); } });
    el.scope.value = prefs.scope;
    el.scope.addEventListener('change', function () { prefs.scope = el.scope.value; savePrefs(); paintList(); });
    el.when.value = prefs.age;
    el.when.addEventListener('change', function () { prefs.age = el.when.value; savePrefs(); render(); });
    el.deep.checked = prefs.deep;
    el.deep.addEventListener('change', function () { prefs.deep = el.deep.checked; savePrefs(); render(); });
    el.showHid.addEventListener('change', function () {
      showHidden = el.showHid.checked;
      var d = view && cur();
      // hidden again: what's ticked among them goes out of the selection with them
      if (!showHidden && d) d.entries.forEach(function (e) { if (sel[e.key] && isHidden(d.did, e)) delete sel[e.key]; });
      render();
    });
    el.file.addEventListener('change', function () { var f = Array.prototype.slice.call(el.file.files || []); el.file.value = ''; if (f.length) upload(f, dir); });
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (t) { P.addEventListener(t, onDrag); });
    var p = P;
    loadDrive().then(function (v) {
      if (P !== p) return;
      V = v; K = window.__cadeBeamCore; D = window.__cadeBeamDropCore;
      stopWatch = V.watch(function (vw) { view = vw; warmBlobs(); render(); });
      offHost = V.subscribe(function (s) { hostSt = s; paintHost(); });
      V.load().then(function (s) {
        if (P !== p) return;
        hostSt = hostSt || s;
        // open the sharing section where it matters: a desktop that shares, or could
        if (s.supported && (s.configured || !drives().length)) el.host.open = true;
        render();
      }, function () {});
      V.start('widget');
      try { root.focus({ preventScroll: true }); } catch (e) {}
    }, function (e) {
      if (P !== p) return;
      failed = (e && e.message) || 'Drive failed to load';
      render();
    });
  }

  Cade.registerWidget({
    name: 'Drive',
    description: 'Browse the folders your computers share as drives — fetch files to this device (several at once, or as one .zip), have a drive download links from the web by itself, insert text files into the note, upload, make folders — and share a folder of this computer (desktop Chrome / Edge)',
    icon: '💽',
    tags: 'drive,virtual drive,shared folder,network drive,remote files,files,folder,folders,upload,download,browse,file browser,explorer,finder,devices,multi-device,beam,sync,zip,multi-select,select all,driveignore,gitignore,insert,import,download link,url,hotlink,remote download,recent,recently changed,hide,hidden,copy',
    open: open,
    close: close
  });
})();
