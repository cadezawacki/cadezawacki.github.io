/* Drive — the folders your computers share as drives, as one file browser.
 *
 * Browse: pick a drive (one per computer that shares a folder), walk its
 * folders (breadcrumbs; empty folders show too), search this folder or the
 * whole drive, filter by kind (images, video, audio, documents, text & code,
 * archives), by when it changed, by "on this device", or list everything
 * below the folder at once; sort by name, size, modified or kind.
 *
 * This computer's own drive (when it shares one) is listed first: its files
 * are already here, so their rows offer Download · Copy (read straight from
 * the folder), and uploads / + Folder go straight into it.
 *
 * Files: Get fetches a file to this device — straight from that computer,
 * direct over Wi-Fi or through the cloud relay (big compressible files are
 * gzipped there and unpacked here). It stays in this browser (IndexedDB) and
 * its row then offers Download · Copy · × — × removes this device's copy
 * only, never the drive's file. Copy puts text files' text, or an image, on
 * the clipboard; anything else as the app's encoded text (restore it with the
 * "Decode Encoded Text" script).
 *
 * Upload: Upload (or drop files on the panel, or on a folder's row) sends them
 * into the folder on screen; a name that's already there asks first —
 * Replace · Keep both · Skip · Cancel (and "the same for the rest").
 * + Folder makes a folder there.
 *
 * Share (desktop Chrome / Edge): a folder of this computer as a drive — see
 * widgets/beam/beam-drive.js, which does the work (and keeps it shared while
 * this panel is closed, with "Receive files from my other devices" on).
 *
 * Built on Beam's transport (widgets/beam/: beam-core, beam-link,
 * beam-drop-core, beam-drop, beam-drive), loaded from there on first open. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();
  Cade.loadCSS('drive.css');
  var PANEL_ID = 'drive-panel', PREFS_KEY = 'cade-drive-prefs';
  var ROWS_MAX = 400, COPY_TEXT_MAX = 5 * 1024 * 1024;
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
  var prefs = { did: '', sort: 'name', desc: false, kind: 'all', when: 'any', here: false, deep: false, scope: 'folder' };
  function loadPrefs() { try { var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null'); if (p) for (var k in prefs) if (k in p) prefs[k] = p[k]; } catch (e) {} }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var P = null, el = {}, V = null, K = null, D = null;
  var view = null, hostSt = null, stopWatch = null, offHost = null, failed = '';
  var dir = '', q = '', unlinkArm = 0, blobs = {}, dialogQ = null;
  // Set innerHTML only when it changes: progress updates often, and rebuilding the
  // buttons under the pointer would swallow a click.
  function setHtml(node, html) { if (node && node.__html !== html) { node.__html = html; node.innerHTML = html; } }

  var KINDS = [['all', 'All'], ['image', 'Images'], ['video', 'Video'], ['audio', 'Audio'], ['doc', 'Documents'], ['text', 'Text & code'], ['archive', 'Archives'], ['other', 'Other']];
  var KIND_LABEL = { image: 'Image', video: 'Video', audio: 'Audio', doc: 'Document', text: 'Text', archive: 'Archive', other: 'File' };
  var KIND_ICON = { image: '🖼', video: '🎞', audio: '🎵', doc: '📄', text: '📝', archive: '🗜', other: '📦' };
  var WHEN = [['any', 'Any time'], ['day', 'Past 24 hours'], ['week', 'Past 7 days'], ['month', 'Past 30 days'], ['year', 'Past year']];
  var WHEN_MS = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5, year: 365 * 864e5 };

  // ---- markup -----------------------------------------------------------------------------------------
  function bodyHtml() {
    return '<div class="dv" tabindex="-1">' +
      '<div class="dv-top"><p class="dv-note">Loading…</p></div>' +
      '<div class="dv-tools" hidden>' +
        '<nav class="dv-crumbs" aria-label="Folder"></nav>' +
        '<div class="dv-bar">' +
          '<input type="search" class="dv-q" placeholder="Search" aria-label="Search" enterkeyhint="search">' +
          '<select class="dv-scope" aria-label="Search in"><option value="folder">This folder</option><option value="all">Whole drive</option></select>' +
          '<button type="button" class="dv-btn" data-act="mkdir" title="Make a folder here">＋ Folder</button>' +
          '<button type="button" class="dv-btn dv-primary" data-act="up" title="Send files from this device into the folder on screen — or drop them on this panel">⬆ Upload</button>' +
        '</div>' +
        '<div class="dv-filters">' +
          '<div class="dv-chips" role="group" aria-label="Kind">' + KINDS.map(function (k) { return '<button type="button" data-kind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
          '<div class="dv-more">' +
            '<select class="dv-when" aria-label="Modified">' + WHEN.map(function (w) { return '<option value="' + w[0] + '">' + w[1] + '</option>'; }).join('') + '</select>' +
            '<label class="dv-tick"><input type="checkbox" class="dv-deep"> Subfolders too</label>' +
            '<label class="dv-tick"><input type="checkbox" class="dv-here"> On this device</label>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dv-table" role="table" aria-label="Files" hidden>' +
        '<div class="dv-head" role="row">' +
          '<button type="button" class="dv-c-name" data-sort="name" role="columnheader">Name</button>' +
          '<button type="button" class="dv-c-size" data-sort="size" role="columnheader">Size</button>' +
          '<button type="button" class="dv-c-time" data-sort="mtime" role="columnheader">Modified</button>' +
          '<button type="button" class="dv-c-kind" data-sort="kind" role="columnheader">Kind</button>' +
          '<span class="dv-c-act" role="columnheader"><span class="dv-sr">Actions</span></span>' +
        '</div>' +
        '<div class="dv-rows" role="rowgroup"></div>' +
      '</div>' +
      '<div class="dv-sum"></div>' +
      '<div class="dv-ups"></div>' +
      '<details class="dv-held"><summary></summary><div class="dv-held-list"></div></details>' +
      '<details class="dv-host"><summary>Share a folder of this computer</summary><div class="dv-host-body"></div></details>' +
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
    return d;
  }
  function heldMaps(did) {
    var byKey = {}, byPath = {};
    (view ? view.held : []).forEach(function (h) { if (h.did === did) { byKey[h.key] = h; byPath[h.path.toLowerCase()] = h; } });
    return { key: byKey, path: byPath };
  }
  function heldOf(e, hm) { return hm.key[e.key] || hm.path[e.path.toLowerCase()] || null; }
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
  function rowsFor(d) {
    var hm = heldMaps(d.did), t = Date.now(), ql = q.trim().toLowerCase(), list;
    var filtering = prefs.kind !== 'all' || prefs.when !== 'any' || prefs.here;
    var showDirs = !ql && !prefs.deep && !prefs.here;
    if (ql) {
      var pool = prefs.scope === 'all' ? d.entries : d.entries.filter(function (e) { return !dir || e.path.toLowerCase().indexOf(dir.toLowerCase() + '/') === 0; });
      list = pool.filter(function (e) { return e.path.toLowerCase().indexOf(ql) >= 0; });
      // folders that match lead there; their sizes from what's under them
      list = list.map(function (e) {
        if (!e.dir) return e;
        var u = D.under(d.entries, e.path), sz = 0, mt = 0;
        u.forEach(function (f) { sz += f.size; if (f.mtime > mt) mt = f.mtime; });
        return { dir: true, name: e.name, path: e.path, files: u.length, size: sz, mtime: mt };
      });
    } else if (prefs.deep || prefs.here) {
      list = D.under(d.entries, dir);
    } else {
      var tr = D.tree(d.entries, dir);
      list = (showDirs ? tr.dirs : []).concat(tr.files);
    }
    var all = list.filter(function (e) { return !e.dir; }).length;
    list = list.filter(function (e) {
      if (e.dir) return !filtering;
      if (prefs.kind !== 'all' && D.kindOf(e.name, e.mime) !== prefs.kind) return false;
      if (prefs.when !== 'any' && !(e.mtime && t - e.mtime <= WHEN_MS[prefs.when])) return false;
      if (prefs.here && !d.mine && !heldOf(e, hm)) return false;   // a drive on this computer: all of it is here
      return true;
    });
    return { rows: D.sortRows(list, prefs.sort, prefs.desc), hm: hm, all: all, flat: !!(ql || prefs.deep || prefs.here) };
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
  function render() {
    if (!P) return;
    paintTop();
    paintList();
    paintUploads();
    paintHeld();
    paintHost();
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
      '<small>' + (d.mine ? 'on this computer, shared with your other devices' : 'on ' + esc(d.host)) + ' · ' + d.count + ' file' + (d.count === 1 ? '' : 's') + ' · ' + K.fmtBytes(d.bytes) + '</small></span>' + st + '</div>' +
      (why ? '<p class="dv-note' + (d.needsOk ? ' dv-warn' : '') + '">' + why + '</p>' : ''));
    tools.hidden = table.hidden = false;
    // where we are
    var segs = dir ? dir.split('/') : [], crumbs = '<button type="button" data-act="cd" data-path="">' + esc(d.folder) + '</button>';
    segs.forEach(function (sg, i) { crumbs += '<span aria-hidden="true">›</span><button type="button" data-act="cd" data-path="' + esc(segs.slice(0, i + 1).join('/')) + '">' + esc(sg) + '</button>'; });
    setHtml(el.crumbs, crumbs);
    el.up.disabled = el.mk.disabled = !d.ready;
    el.up.title = d.ready ? 'Send files from this device into ' + (dir ? '“' + dir + '”' : 'the top of the drive') + ' — or drop them on this panel' : d.host + ' can’t take files right now';
    P.querySelectorAll('[data-kind]').forEach(function (b) { var on = b.getAttribute('data-kind') === prefs.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    P.querySelectorAll('[data-sort]').forEach(function (b) {
      var on = b.getAttribute('data-sort') === prefs.sort;
      b.classList.toggle('on', on); b.classList.toggle('desc', on && prefs.desc);
      b.setAttribute('aria-sort', on ? (prefs.desc ? 'descending' : 'ascending') : 'none');
    });
  }
  function actCell(e, h, d) {
    if (d.mine) {   // already on this computer: read straight from the folder
      return '<button type="button" class="dv-a" data-act="lsave" title="Download a copy">⬇<span> Download</span></button>' +
        '<button type="button" class="dv-a" data-act="lcopy" title="' + esc(copyHow(e)) + '">⧉<span> Copy</span></button>';
    }
    var p = V.pullOf(e.key);
    if (view.saving[e.key]) return '<span class="dv-busy">Saving…</span>';
    if (p && (p.state === 'asking' || p.state === 'prep' || p.state === 'coming')) {
      var t = p.state === 'asking' ? 'Asking…' : p.state === 'prep' ? 'Compressing there' + (p.pct ? ' · ' + p.pct + '%' : '…') : 'Coming' + (p.pct ? ' · ' + p.pct + '%' : '…');
      return '<span class="dv-busy">' + t + '</span>';
    }
    if (h) {
      var stale = h.fp && e.fp && h.fp !== e.fp;
      return (stale ? '<button type="button" class="dv-a" data-act="get" title="The drive has a newer version — get it">↻<span> Update</span></button>' : '') +
        '<button type="button" class="dv-a" data-act="save" title="Download">⬇<span> Download</span></button>' +
        '<button type="button" class="dv-a" data-act="copy" title="' + esc(copyHow(h)) + '">⧉<span> Copy</span></button>' +
        '<button type="button" class="dv-a dv-x" data-act="unhold" title="Remove from this device (the drive keeps it)" aria-label="Remove ' + esc(e.name) + ' from this device">×</button>';
    }
    return '<button type="button" class="dv-a dv-get" data-act="get"' + (d.ready ? '' : ' disabled') + ' title="' + (d.ready ? 'Fetch it to this device' : esc(d.host) + ' can’t send right now') + '">⬇<span> Get</span></button>';
  }
  function paintList() {
    if (!V || !view || el.table.hidden) { setHtml(el.rows, ''); setHtml(el.sum, ''); return; }
    var d = cur();
    if (!d) return;
    var r = rowsFor(d), rows = r.rows, out = [];
    if (dir && !q && !d.entries.some(function (e) { return e.path.toLowerCase() === dir.toLowerCase() || e.path.toLowerCase().indexOf(dir.toLowerCase() + '/') === 0; })) {
      setHtml(el.rows, '<div class="dv-empty">This folder isn’t in the drive any more. <button type="button" class="dv-link" data-act="cd" data-path="">Back to the top</button></div>');
      setHtml(el.sum, '');
      return;
    }
    if (dir && !r.flat) {
      var up = dir.split('/').slice(0, -1).join('/');
      out.push('<div class="dv-row dv-dir dv-upr" role="row" data-act="cd" data-path="' + esc(up) + '" data-drop="' + esc(up) + '" tabindex="0"><span class="dv-c-name"><span class="dv-ic" aria-hidden="true">↩</span><span class="dv-n"><b>..</b><small>Up to ' + esc(up ? up.split('/').pop() : d.folder) + '</small></span></span></div>');
    }
    rows.slice(0, ROWS_MAX).forEach(function (e) {
      if (e.dir) {
        out.push('<div class="dv-row dv-dir" role="row" data-act="cd" data-path="' + esc(e.path) + '" data-drop="' + esc(e.path) + '" tabindex="0">' +
          '<span class="dv-c-name"><span class="dv-ic" aria-hidden="true">📁</span><span class="dv-n"><b>' + esc(e.name) + '</b>' +
            (r.flat && e.path.indexOf('/') > 0 ? '<small class="dv-where">' + esc(e.path.slice(0, e.path.lastIndexOf('/'))) + '</small>' : '') +
            '<small class="dv-meta-d">' + (e.files ? e.files + ' file' + (e.files === 1 ? '' : 's') : 'empty') + '</small></span></span>' +
          '<span class="dv-c-size">' + (e.files ? K.fmtBytes(e.size) : '—') + '</span>' +
          '<span class="dv-c-time" title="' + esc(fullWhen(e.mtime)) + '">' + esc(fmtWhen(e.mtime)) + '</span>' +
          '<span class="dv-c-kind">Folder</span><span class="dv-c-act"><span class="dv-go" aria-hidden="true">›</span></span></div>');
        return;
      }
      var h = heldOf(e, r.hm), p = V.pullOf(e.key), kind = D.kindOf(e.name, e.mime);
      var where = r.flat && e.path.indexOf('/') > 0 ? e.path.slice(0, e.path.lastIndexOf('/')) : '';
      var sub = (where ? '<small class="dv-where">' + esc(where) + '</small>' : '') + '<small class="dv-meta">' + esc(K.fmtBytes(e.size) + (e.mtime ? ' · ' + fmtWhen(e.mtime) : '')) + '</small>';
      var note = p && p.state === 'error' && !h ? '<small class="dv-err">' + esc(p.err) + '</small>' : h ? '<small class="dv-ok">' + (h.fp && e.fp && h.fp !== e.fp ? 'An older copy is on this device' : 'On this device') + '</small>' : '';
      out.push('<div class="dv-row dv-file' + (h ? ' held' : '') + '" role="row" data-key="' + esc(e.key) + '"' + (h ? ' data-id="' + esc(h.id) + '"' : '') + '>' +
        '<span class="dv-c-name"><span class="dv-ic" aria-hidden="true">' + KIND_ICON[kind] + '</span><span class="dv-n"><b title="' + esc(e.path) + '">' + esc(e.name) + '</b>' + sub + note + '</span></span>' +
        '<span class="dv-c-size">' + K.fmtBytes(e.size) + '</span>' +
        '<span class="dv-c-time" title="' + esc(fullWhen(e.mtime)) + '">' + esc(fmtWhen(e.mtime)) + '</span>' +
        '<span class="dv-c-kind">' + KIND_LABEL[kind] + '</span>' +
        '<span class="dv-c-act">' + actCell(e, h, d) + '</span></div>');
    });
    if (!rows.length) {
      var what = q.trim() ? 'Nothing matches “' + esc(q.trim()) + '”' + (prefs.scope === 'folder' && dir ? ' in this folder' : '') + '.'
        : r.all && (prefs.kind !== 'all' || prefs.when !== 'any' || prefs.here) ? 'Nothing here matches the filters.'
        : (dir ? 'This folder is empty.' : 'This drive is empty.') + (d.ready ? ' Upload into it, or drop files here.' : '');
      out.push('<div class="dv-empty">' + what + '</div>');
    }
    if (rows.length > ROWS_MAX) out.push('<div class="dv-empty">+' + (rows.length - ROWS_MAX) + ' more — search or filter to narrow it down.</div>');
    setHtml(el.rows, out.join(''));
    var nd = 0, nf = 0, bytes = 0;
    rows.forEach(function (e) { if (e.dir) nd++; else { nf++; bytes += e.size; } });
    setHtml(el.sum, (nd ? nd + ' folder' + (nd === 1 ? '' : 's') + ' · ' : '') + nf + ' file' + (nf === 1 ? '' : 's') + (nf ? ' · ' + K.fmtBytes(bytes) : '') +
      (nf < r.all ? ' <span>(of ' + r.all + ')</span>' : ''));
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
  function paintUploads() {
    var ups = view ? view.uploads : [];
    if (!ups.length) { setHtml(el.ups, ''); return; }
    var names = {};
    drives().forEach(function (x) { names[x.did] = x.host + ' › ' + x.folder; });
    setHtml(el.ups, '<div class="dv-h"><span>Uploads</span>' + (ups.some(function (u) { return !live(u); }) ? '<button type="button" class="dv-btn dv-sm" data-act="up-clear">Clear finished</button>' : '') + '</div>' +
      '<ul class="dv-list">' + ups.map(function (u) {
        var bad = u.state === 'error';
        return '<li data-up="' + u.id + '"><span class="dv-ic" aria-hidden="true">' + (u.state === 'placed' ? '✅' : bad ? '⚠️' : '⬆') + '</span>' +
          '<span class="dv-n"><b>' + esc(u.name) + '</b><small>' + esc(K.fmtBytes(u.size) + ' → ' + (names[u.did] || 'drive') + (u.dir ? '/' + u.dir : '')) + '</small>' +
          '<small class="' + (bad ? 'dv-err' : 'dv-ok') + '">' + esc(upLine(u)) + '</small></span>' +
          (live(u) && u.state !== 'placing' ? '<button type="button" class="dv-a dv-x" data-act="up-cancel" title="Cancel" aria-label="Cancel ' + esc(u.name) + '">×</button>' : '') + '</li>';
      }).join('') + '</ul>');
  }
  // Everything kept on this device, every drive (also files the drive no longer lists).
  function paintHeld() {
    var held = view ? view.held.slice().sort(function (a, b) { return b.at - a.at; }) : [];
    el.held.hidden = !held.length;
    if (!held.length) return;
    var bytes = 0;
    held.forEach(function (h) { bytes += h.size; });
    setHtml(el.heldSum, 'On this device · ' + held.length + ' file' + (held.length === 1 ? '' : 's') + ' · ' + K.fmtBytes(bytes));
    setHtml(el.heldList, '<ul class="dv-list">' + held.map(function (h) {
      return '<li data-id="' + esc(h.id) + '"><span class="dv-ic" aria-hidden="true">' + KIND_ICON[D.kindOf(h.name, h.mime)] + '</span>' +
        '<span class="dv-n"><b title="' + esc(h.path) + '">' + esc(h.name) + '</b><small>' + esc(K.fmtBytes(h.size) + ' · from ' + h.host + ' › ' + h.folder + (h.path.indexOf('/') > 0 ? '/' + h.path.slice(0, h.path.lastIndexOf('/')) : '') + ' · got ' + fmtWhen(h.at)) + '</small></span>' +
        '<span class="dv-acts"><button type="button" class="dv-a" data-act="save" title="Download">⬇</button><button type="button" class="dv-a" data-act="copy" title="' + esc(copyHow(h)) + '">⧉</button>' +
        '<button type="button" class="dv-a dv-x" data-act="unhold" title="Remove from this device" aria-label="Remove ' + esc(h.name) + ' from this device">×</button></span></li>';
    }).join('') + '</ul><div class="dv-held-foot"><button type="button" class="dv-btn dv-sm" data-act="held-clear">' + (el.held.__arm ? 'Tap again to remove all' : 'Remove all from this device') + '</button></div>');
  }
  function hostLine(s) {
    if (s.state === 'running') {
      var bits = [s.files + ' file' + (s.files === 1 ? '' : 's') + ' (' + K.fmtBytes(s.bytes) + ')' + (s.dirs ? ' in ' + s.dirs + ' folder' + (s.dirs === 1 ? '' : 's') : '') + ' listed for your other devices'];
      if (s.publishing) bits.push('updating the list…');
      else if (s.waiting) bits.push(s.waiting + ' change' + (s.waiting === 1 ? '' : 's') + ' settling');
      if (s.packing) bits.push('compressing a big file someone asked for');
      return { t: 'Shared: ' + bits.join(' · ') + '.' + (s.err ? ' Last problem: ' + s.err : ''), warn: false };
    }
    if (s.state === 'permission') return { t: 'Chrome took the folder back, so the drive is paused. Click Reconnect and choose “Allow on every visit” — then it keeps working while this computer is locked.', warn: true, reconnect: true };
    if (s.state === 'waiting') return { t: s.note || 'Shared from another tab of this browser.', warn: false };
    if (s.state === 'nosync') return { t: 'Needs Sync to reach your other devices.', warn: true };
    if (s.state === 'error') return { t: s.note || 'Stopped after a problem.', warn: true, reconnect: true };
    return { t: s.state === 'starting' ? 'Starting…' : 'Not shared right now.', warn: false };
  }
  function paintHost() {
    var s = hostSt, body = el.hostBody;
    if (!V || !s) { setHtml(body, '<p class="dv-note">' + (V ? 'Loading…' : '') + '</p>'); return; }
    if (!s.supported) { setHtml(body, '<p class="dv-note">Sharing a folder works in <b>desktop Chrome or Edge</b> (they can read and write a folder you pick). Phones and Safari can browse, fetch and upload.</p>'); return; }
    if (!s.configured) {
      setHtml(body, '<p class="dv-note">Pick a folder and your other devices can see what’s in it — names, sizes, dates, sealed with your Sync key — fetch any file, and upload into it. Only that list is kept in the cloud; files travel when someone asks. Big files are gzipped on the way when that gets them under 100 MB.</p>' +
        '<div class="dv-row2"><button type="button" class="dv-btn dv-primary" data-act="link">💽 Share a folder…</button></div>' +
        (s.sync ? '' : '<p class="dv-note dv-warn">Needs Sync (Settings) to reach your other devices.</p>'));
      return;
    }
    var h = hostLine(s), rs = window.__cadeBeamRecv && window.__cadeBeamRecv.status ? window.__cadeBeamRecv.status() : null;
    var jobs = s.jobs.map(function (j) {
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
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-kind],[data-sort]') : null;
    if (!t || !P.contains(t) || el.dialog.contains(t)) return;
    if (t.hasAttribute('data-kind')) { prefs.kind = t.getAttribute('data-kind'); savePrefs(); render(); return; }
    if (t.hasAttribute('data-sort')) {
      var c = t.getAttribute('data-sort');
      if (prefs.sort === c) prefs.desc = !prefs.desc; else { prefs.sort = c; prefs.desc = c === 'size' || c === 'mtime'; }
      savePrefs(); render(); return;
    }
    var a = t.getAttribute('data-act'), d = cur(), row = t.closest('[data-key],[data-id]');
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
    if (a === 'lsave' || a === 'lcopy') {   // this computer's own drive
      var e = row && d && d.mine ? d.entries.filter(function (x) { return x.key === row.getAttribute('data-key'); })[0] : null;
      if (!e) return;
      var fp = V.localFile(e.key);
      if (a === 'lcopy') { copyBlob(e, fp); return; }
      fp.then(function (f) { Cade.files.save(f, e.name); }, function (err) { Cade.showToast((err && err.message) || 'Couldn’t read it', 'error', 3500); });
      return;
    }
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
    if (a === 'mkdir') { newFolder(); return; }
    if (a === 'up-cancel') { var u = t.closest('[data-up]'); if (u) V.cancelUpload(+u.getAttribute('data-up')); return; }
    if (a === 'up-clear') { V.clearUploads(); return; }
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
      else if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('dv-name') && dialogQ) { e.preventDefault(); dialogQ('make', el.dialog); }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('dv-dir')) { e.preventDefault(); onClick({ target: e.target }); }
  }
  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  // Files dropped on the panel go into the folder on screen — or into the folder whose row they're dropped on.
  function onDrag(e) {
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
      top: q$('.dv-top'), tools: q$('.dv-tools'), crumbs: q$('.dv-crumbs'), q: q$('.dv-q'), scope: q$('.dv-scope'), up: q$('[data-act="up"]'), mk: q$('[data-act="mkdir"]'),
      when: q$('.dv-when'), deep: q$('.dv-deep'), here: q$('.dv-here'), table: q$('.dv-table'), rows: q$('.dv-rows'), sum: q$('.dv-sum'), ups: q$('.dv-ups'),
      held: q$('.dv-held'), heldSum: q$('.dv-held summary'), heldList: q$('.dv-held-list'), host: q$('.dv-host'), hostBody: q$('.dv-host-body'),
      file: q$('.dv-picker'), dialog: q$('.dv-dialog')
    };
    var root = q$('.dv');
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    el.dialog.addEventListener('click', onDialogClick);
    el.q.addEventListener('input', function () { q = el.q.value; paintList(); });
    el.q.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.q.value) { e.stopPropagation(); el.q.value = ''; q = ''; paintList(); } });
    el.scope.value = prefs.scope;
    el.scope.addEventListener('change', function () { prefs.scope = el.scope.value; savePrefs(); paintList(); });
    el.when.value = prefs.when;
    el.when.addEventListener('change', function () { prefs.when = el.when.value; savePrefs(); render(); });
    el.deep.checked = prefs.deep;
    el.deep.addEventListener('change', function () { prefs.deep = el.deep.checked; savePrefs(); render(); });
    el.here.checked = prefs.here;
    el.here.addEventListener('change', function () { prefs.here = el.here.checked; savePrefs(); render(); });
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
    description: 'Browse the folders your computers share as drives — fetch any file to this device, upload into them, make folders — and share a folder of this computer (desktop Chrome / Edge)',
    icon: '💽',
    tags: 'drive,virtual drive,shared folder,network drive,remote files,files,folder,folders,upload,download,browse,file browser,explorer,finder,devices,multi-device,beam,sync',
    open: open,
    close: close
  });
})();
