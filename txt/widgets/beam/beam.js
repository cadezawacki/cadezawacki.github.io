/* Beam — send files straight between your own devices.
 *
 * Send: every open, on-screen copy of the app on your account with "Receive
 * files from my other devices" on (beam-recv.js) shows up. Pick one or more,
 * pick files (Choose files, This note, drag-and-drop, paste an image) and
 * Send: each device gets its own transfer with progress, speed, how it travels
 * ("direct · Wi-Fi" over WebRTC, else "via cloud · slower") and Cancel. No size
 * limit on the direct path, nothing kept in the cloud, nothing added to a note
 * (that's what Upload File is for). See beam-link.js for the protocol.
 *
 * QR stream: hands the file to beam-qr.js (loaded only when the tab opens),
 * which streams it as animated QR codes to a camera — no network or Sync.
 *
 * Inbox: what this browser received (beam-recv.js keeps it 7 days).
 *
 * Folder (beam-drop.js): files your other devices' linked folders offer, each
 * with Accept (beamed here) and × — for 24 h; and, on a desktop Chrome / Edge,
 * linking a folder on this computer so every new file in it — or a new version
 * of one already there — is offered to all your devices (over 100 MB it's
 * gzipped first when that gets it under 100 MB).
 *
 * Drive (beam-drive.js): the folders your computers share as drives — browse
 * one (folders, search), Beam any file of it here (it lands in the Inbox), or
 * Beam files into the folder you're looking at (Upload, or drop them on the
 * panel); and, on a desktop Chrome / Edge, sharing a folder of this computer.
 *
 * File pills: "📡 Beam to another device" / "▦ Send as a QR stream" in a pill's
 * menu run this widget with the file handed over (Cade.files.take).
 *
 * Everything the panel starts — the device watch, listeners, object URLs, the
 * QR stream (camera), outgoing transfers — stops when it closes. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  var BASE = Cade.baseURL();
  Cade.loadCSS('beam.css');
  var PANEL_ID = 'beam-panel', PREFS_KEY = 'cade-beam-prefs';
  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };

  var loads = {};
  function load(url) {
    if (loads[url]) return loads[url];
    return (loads[url] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete loads[url]; rej(new Error('Beam failed to load (offline?)')); };
      document.head.appendChild(s);
    }));
  }
  function loadLink() {
    if (window.__cadeBeamLink) return Promise.resolve(window.__cadeBeamLink);
    return (window.__cadeBeamCore ? Promise.resolve() : load(BASE + 'beam-core.js')).then(function () { return load(BASE + 'beam-link.js'); })
      .then(function () { if (!window.__cadeBeamLink) throw new Error('Beam failed to start'); return window.__cadeBeamLink; });
  }
  // The Beam drive (beam-drive.js, needs the folder's toolkit): null when it can't load.
  function loadDrive() {
    if (window.__cadeBeamDrive) return Promise.resolve(window.__cadeBeamDrive);
    return load(BASE + 'beam-drive.js').then(function () { return window.__cadeBeamDrive || null; }, function () { return null; });
  }
  // The Beam folder (beam-drop.js): null when it can't load — the rest of Beam works without it.
  function loadDrop() {
    if (window.__cadeBeamDrop) return Promise.resolve(window.__cadeBeamDrop);
    return (window.__cadeBeamDropCore ? Promise.resolve() : load(BASE + 'beam-drop-core.js')).then(function () { return load(BASE + 'beam-drop.js'); })
      .then(function () { return window.__cadeBeamDrop || null; }, function () { return null; });
  }

  var prefs = { tab: 'send', qr: 'send', lastDid: '', bg: false, drive: '' };
  function loadPrefs() { try { var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null'); if (p) for (var k in prefs) if (k in p) prefs[k] = p[k]; } catch (e) {} }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var P = null, L = null, K = null, el = {};
  var devices = null, devErr = false, selected = {}, stopDevs = null;
  var picked = [];          // [{ id, blob, name, mime }]
  var jobs = [];            // [{ J, dev, files, el }]
  var qr = { h: null, hFile: null, file: null, loading: false, gen: 0 };
  var inboxRows = [], inboxUrls = [], stopInbox = null, stopJobs = null, liveRows = {}, clearArm = 0;
  var seq = 0, pendingHandoff = null;
  var D = null, stopOffers = null, offHost = null, offerList = [], hostSt = null, unlinkArm = 0;
  var V = null, stopDrives = null, offDrive = null, driveView = null, driveSt = null, driveArm = 0, driveFailed = false;
  var dv = { did: '', dir: '', q: '' };   // the drive being browsed, its folder, the search
  // Set innerHTML only when it changes: the folder's status updates often, and rebuilding the
  // buttons under the pointer would swallow a click.
  function setHtml(node, html) { if (node.__html !== html) { node.__html = html; node.innerHTML = html; } }

  // ---- markup -----------------------------------------------------------------------------------------
  function bodyHtml() {
    return '<div class="beam" tabindex="-1">' +
      '<div class="beam-tabs" role="tablist">' +
        '<button type="button" role="tab" data-tab="send">Send</button>' +
        '<button type="button" role="tab" data-tab="folder">Folder<span class="beam-badge beam-fo-badge" hidden></span></button>' +
        '<button type="button" role="tab" data-tab="drive">Drive</button>' +
        '<button type="button" role="tab" data-tab="qr">QR<span class="beam-tab-more"> stream</span></button>' +
        '<button type="button" role="tab" data-tab="inbox">Inbox<span class="beam-badge" hidden></span></button>' +
      '</div>' +
      '<div class="beam-pane" data-pane="send">' +
        '<div class="beam-nosync" hidden>' +
          '<p class="beam-note"><b>Beam finds your other devices through Sync.</b> Set up Sync (the same database and key) on each device, then open the app there — files then go straight across, nothing stored in the cloud.</p>' +
          '<p class="beam-note">No account? The <b>QR stream</b> sends a file from screen to camera with no network at all.</p>' +
          '<button type="button" class="beam-btn" data-act="to-qr">▦ Open the QR stream</button>' +
        '</div>' +
        '<div class="beam-sync">' +
          '<div class="beam-h">To</div>' +
          '<div class="beam-devs"><p class="beam-note">Looking for your devices…</p></div>' +
          '<div class="beam-me"><label>This device <input type="text" class="beam-name" maxlength="40" aria-label="This device’s name" enterkeyhint="done"></label><small class="beam-me-st"></small></div>' +
          '<div class="beam-h">Files</div>' +
          '<div class="beam-drop" tabindex="0" aria-label="Files to send — drop or paste here">' +
            '<div class="beam-pick">' +
              '<button type="button" class="beam-btn" data-act="choose">📎 Choose files</button>' +
              '<button type="button" class="beam-btn" data-act="note">📝 This note</button>' +
              '<button type="button" class="beam-btn" data-act="paste">📋 Paste</button>' +
            '</div>' +
            '<div class="beam-hint">or drop files here · paste an image</div>' +
            '<ul class="beam-picked"></ul>' +
          '</div>' +
          '<input type="file" class="beam-file" multiple tabindex="-1" aria-hidden="true">' +
          '<button type="button" class="beam-go" data-act="send" disabled>Send</button>' +
          '<label class="beam-bg"><input type="checkbox" class="beam-bg-on"><span><b>Keep sending in the background</b>' +
            '<small>Plays silent audio so the phone keeps the beam going when it locks or you switch apps. Pauses other music while it runs; shows progress on the lock screen.</small></span></label>' +
          '<div class="beam-jobs"></div>' +
        '</div>' +
      '</div>' +
      '<div class="beam-pane" data-pane="qr">' +
        '<div class="beam-seg" role="group" aria-label="QR stream direction"><button type="button" data-qr="send">Send</button><button type="button" data-qr="receive">Receive</button></div>' +
        '<div class="beam-qr-file">' +
          '<span class="beam-qr-fn">No file chosen</span>' +
          '<button type="button" class="beam-btn" data-act="qr-choose">📎 Choose</button>' +
          '<button type="button" class="beam-btn" data-act="qr-note">📝 This note</button>' +
          '<input type="file" class="beam-qr-input" tabindex="-1" aria-hidden="true">' +
        '</div>' +
        '<div class="beam-qr-host"></div>' +
      '</div>' +
      '<div class="beam-pane" data-pane="folder">' +
        '<div class="beam-h">Offered by your other devices</div>' +
        '<ul class="beam-in-list beam-fo-offers"></ul>' +
        '<div class="beam-h">A folder on this computer</div>' +
        '<div class="beam-fo"></div>' +
      '</div>' +
      '<div class="beam-pane" data-pane="drive">' +
        '<div class="beam-dv-top"></div>' +
        '<div class="beam-dv-tools" hidden>' +
          '<nav class="beam-dv-crumbs" aria-label="Folder"></nav>' +
          '<div class="beam-dv-bar">' +
            '<input type="search" class="beam-dv-q" placeholder="Search this drive" aria-label="Search this drive" enterkeyhint="search">' +
            '<button type="button" class="beam-btn beam-sm" data-act="dv-up">⬆ Beam files here</button>' +
          '</div>' +
        '</div>' +
        '<ul class="beam-in-list beam-dv-list"></ul>' +
        '<div class="beam-dv-ups"></div>' +
        '<input type="file" class="beam-dv-file" multiple tabindex="-1" aria-hidden="true">' +
        '<div class="beam-h">Share a folder of this computer</div>' +
        '<div class="beam-dv-host"></div>' +
      '</div>' +
      '<div class="beam-pane" data-pane="inbox">' +
        '<div class="beam-in-live"></div>' +
        '<div class="beam-in-head"><span class="beam-in-sum">…</span><button type="button" class="beam-btn beam-sm" data-act="clear" hidden>Clear all</button></div>' +
        '<ul class="beam-in-list"></ul>' +
      '</div>' +
    '</div>';
  }
  function q(s) { return P.querySelector(s); }

  // ---- tabs --------------------------------------------------------------------------------------------------
  function setTab(t) {
    if (['send', 'folder', 'drive', 'qr', 'inbox'].indexOf(t) < 0) t = 'send';
    var was = P.getAttribute('data-tab');
    prefs.tab = t; savePrefs();
    P.setAttribute('data-tab', t);
    P.querySelectorAll('[data-tab]').forEach(function (b) { var on = b.getAttribute('data-tab') === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    // the QR stream stays mounted (its progress survives a look at the Inbox), just paused
    if (t === 'qr') { if (qr.h) { if (was !== 'qr') resumeQr(); } else mountQr(); }
    else if (was === 'qr') pauseQr();
    if (t === 'inbox') renderInbox();
    if (t === 'folder') { renderOffers(); paintHost(); }
    if (t === 'drive') { renderDrive(); renderUploads(); paintDriveHost(); }
  }

  // ---- Send: devices -------------------------------------------------------------------------------------------
  function paintSync() {
    var on = Cade.cloud.configured();
    el.nosync.hidden = on;
    el.sync.hidden = !on;
    el.name.value = Cade.cloud.device.name;
    var rs = window.__cadeBeamRecv ? window.__cadeBeamRecv.status() : null;
    el.meSt.textContent = !rs ? 'Can’t receive here — turn on “Receive files from my other devices” in Settings.'
      : !rs.enabled ? 'Can’t receive here — turn on “Receive files from my other devices” in Settings.'
      : rs.online ? 'Ready to receive from your other devices' + (Cade.cloud.device.tab ? ' · this is tab ' + Cade.cloud.device.tab : '') + '.' : rs.configured ? 'Going online…' : 'Needs Sync to receive.';
  }
  function onDevices(list) {
    devErr = list === null;              // no cloud ref: Sync set up but unreachable
    devices = list || [];
    if (!P) return;
    var others = K.groupDevices(list);
    // keep the selection to devices that are still here; first time: the one used last, or the only one
    var still = {};
    others.forEach(function (d) { if (selected[d.key]) still[d.key] = 1; });
    selected = still;
    if (!Object.keys(selected).length && !P.__autoSel && others.length) {
      var last = others.filter(function (d) { return d.did === prefs.lastDid && !d.sameDevice; })[0] || (others.length === 1 ? others[0] : null);
      if (last) { selected[last.key] = 1; P.__autoSel = true; }
    }
    renderDevices();
    paintGo();
  }
  function renderDevices() {
    var box = el.devs;
    if (devices === null) { box.innerHTML = '<p class="beam-note">Looking for your devices…</p>'; return; }
    var others = K.groupDevices(devices);
    if (devErr) { box.innerHTML = '<p class="beam-note">Couldn’t reach your Sync database — check Sync in Settings, or use the QR stream.</p>'; return; }
    if (!others.length) {
      box.innerHTML = '<p class="beam-note">No other device is ready. Open the app on the device you want to send to (on screen), with “Receive files from my other devices” on in Settings.</p>';
      return;
    }
    var names = {};
    others.forEach(function (d) { names[d.name] = (names[d.name] || 0) + 1; });
    box.innerHTML = others.map(function (d) {
      var on = !!selected[d.key];
      // several tabs open there: it goes to the one used last — name it, so it can be checked on that screen
      var sub = d.sameDevice ? (d.tabs > 1 ? 'this device · ' + d.tabs + ' other tabs · goes to tab ' + K.tabId(d.inst) : 'this device, another tab')
        : d.tabs > 1 ? d.tabs + ' tabs open · goes to the one used last (tab ' + K.tabId(d.inst) + ')'
        : names[d.name] > 1 ? 'tab ' + K.tabId(d.inst) : '';
      return '<button type="button" class="beam-dev' + (on ? ' on' : '') + '" data-inst="' + esc(d.key) + '" aria-pressed="' + on + '">' +
        '<span class="beam-dev-ic" aria-hidden="true">' + K.kindIcon(d.kind) + '</span>' +
        '<span class="beam-dev-n">' + esc(d.name) + (sub ? ' <small>' + esc(sub) + '</small>' : '') + '</span>' +
        '<span class="beam-check" aria-hidden="true">' + (on ? '✓' : '') + '</span></button>';
    }).join('');
  }
  function watch() {
    if (stopDevs || !L || !Cade.cloud.configured()) return;
    stopDevs = L.watchDevices(onDevices);
  }
  function unwatch() { if (stopDevs) { stopDevs(); stopDevs = null; } }

  // ---- Send: files ---------------------------------------------------------------------------------------------
  function addFiles(list, quiet) {
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f) continue;
      var name = K.safeName(f.name || ('pasted-' + stamp() + '.' + (K.extOf('x.' + ((f.type || '').split('/')[1] || 'bin')) || 'bin')));
      picked.push({ id: ++seq, blob: f, name: name, mime: f.type || '' });
      n++;
    }
    if (n && !quiet) { try { Cade.haptic(8); } catch (e) {} }
    renderPicked();
    return n;
  }
  function stamp() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2) + ('0' + d.getSeconds()).slice(-2); }
  function noteFile() {
    var ed = Cade.editor, text = ed ? ed.state.doc.toString() : '';
    var room = (Cade.roomsApi && Cade.roomsApi.activeRoom && Cade.roomsApi.activeRoom()) || 'note';
    var name = K.safeName(String(room).replace(/\.txt$/i, '') + '.txt');
    return { blob: new Blob([text], { type: 'text/plain' }), name: name, mime: 'text/plain' };
  }
  function renderPicked() {
    if (!P) return;
    el.picked.innerHTML = picked.map(function (f) {
      return '<li class="beam-pf" data-id="' + f.id + '"><span class="beam-ic" aria-hidden="true">' + (K.isImage(f.mime, f.name) ? '🖼' : f.mime === 'text/plain' ? '📝' : '📄') + '</span>' +
        '<span class="beam-pf-n"><b>' + esc(f.name) + '</b><small>' + K.fmtBytes(f.blob.size) + '</small></span>' +
        '<button type="button" class="beam-x" data-act="unpick" aria-label="Remove ' + esc(f.name) + '">×</button></li>';
    }).join('');
    el.drop.classList.toggle('has', picked.length > 0);
    paintGo();
  }
  function paintGo() {
    if (!P) return;
    var devs = targets(), total = picked.reduce(function (a, f) { return a + f.blob.size; }, 0);
    var b = el.go;
    b.disabled = !devs.length || !picked.length;
    b.textContent = !devs.length ? (picked.length ? 'Pick a device above' : 'Pick a device and files')
      : !picked.length ? 'Add files to send'
      : 'Send ' + (picked.length === 1 ? picked[0].name : picked.length + ' files') + ' · ' + K.fmtBytes(total) + ' → ' + (devs.length === 1 ? devs[0].name : devs.length + ' devices');
  }
  // resolved at Send: the tab each selected device was used in last
  function targets() { return K.groupDevices(devices).filter(function (d) { return selected[d.key]; }); }
  function paste(ev) {
    var dt = ev.clipboardData, files = [];
    if (!dt) return;
    if (dt.files && dt.files.length) files = Array.prototype.slice.call(dt.files);
    else if (dt.items) for (var i = 0; i < dt.items.length; i++) if (dt.items[i].kind === 'file') { var f = dt.items[i].getAsFile(); if (f) files.push(f); }
    if (!files.length) return;
    ev.preventDefault();
    take(files);
  }
  // Files dropped / pasted: the QR tab in send mode takes one; else they join the Send list.
  function take(files) {
    if (prefs.tab === 'qr' && prefs.qr === 'send') { setQrFile({ blob: files[0], name: K.safeName(files[0].name || 'pasted-' + stamp()), mime: files[0].type || '' }); return; }
    if (prefs.tab !== 'send') setTab('send');
    addFiles(files);
  }
  function pasteButton() {
    var cb = navigator.clipboard;
    if (!cb || !cb.read) { Cade.showToast('Press ' + (/Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘V' : 'Ctrl+V') + ' here to paste an image', 'info', 2500); return; }
    cb.read().then(function (items) {
      var got = [];
      return Promise.all(items.map(function (it) {
        var t = (it.types || []).filter(function (x) { return /^image\//.test(x); })[0] || ((it.types || []).indexOf('text/plain') >= 0 ? 'text/plain' : '');
        if (!t) return null;
        return it.getType(t).then(function (b) {
          var ext = t === 'text/plain' ? 'txt' : (t.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
          var f;
          try { f = new File([b], 'pasted-' + stamp() + '.' + ext, { type: t }); } catch (e) { f = b; f.name = 'pasted-' + stamp() + '.' + ext; }
          got.push(f);
        });
      })).then(function () {
        if (got.length) take(got);
        else Cade.showToast('Nothing to paste — copy an image first', 'info', 2200);
      });
    }).catch(function () { Cade.showToast('Couldn’t read the clipboard — try ⌘V / Ctrl+V here', 'error', 2600); });
  }

  // ---- Send: transfers -----------------------------------------------------------------------------------------
  function sendNow() {
    var devs = targets();
    if (!devs.length || !picked.length || !L) return;
    var files = picked.map(function (f) { return { blob: f.blob, name: f.name, mime: f.mime }; });
    prefs.lastDid = devs[0].did; savePrefs();
    devs.forEach(function (d) { start(d, files); });
    picked = [];
    renderPicked();
  }
  function start(dev, files) {
    var w = { dev: dev, files: files, el: null, J: null };
    jobs.unshift(w);
    w.J = L.send(dev, files, { bg: prefs.bg, onUpdate: function () { paintJob(w); } });
    paintJob(w);
  }
  function paintJob(w) {
    if (!P) return;
    var J = w.J;
    if (!J) return;
    if (!w.el) {
      w.el = document.createElement('div');
      w.el.className = 'beam-job';
      w.el.innerHTML = '<div class="beam-job-h"><span class="beam-job-to"></span><span class="beam-job-p"></span><button type="button" class="beam-btn beam-sm" data-act="job"></button></div>' +
        '<div class="beam-bar"><i></i></div><div class="beam-job-s"></div><ul class="beam-job-files"></ul>';
      w.el.__w = w;
      el.jobs.insertBefore(w.el, el.jobs.firstChild);
      w.files.forEach(function (f, i) {
        var li = document.createElement('li');
        li.innerHTML = '<span class="beam-jf-n">' + esc(J.man.files[i].n) + '</span><span class="beam-jf-p"></span><span class="beam-mini"><i></i></span>';
        w.el.querySelector('.beam-job-files').appendChild(li);
      });
    }
    var p = J.prog || { pct: 0, bps: 0, eta: null }, live = !J.over;
    w.el.className = 'beam-job ' + J.state;
    w.el.querySelector('.beam-job-to').textContent = (J.state === 'done' ? '✓ ' : J.state === 'error' ? '⚠ ' : '') + K.kindIcon(w.dev.kind) + ' ' + w.dev.name;
    w.el.querySelector('.beam-job-p').textContent = live || J.state === 'done' ? J.label() + (live && J.bgOn ? ' · 🔈 background on' : '') : '';
    var b = w.el.querySelector('[data-act="job"]');
    b.textContent = live ? 'Cancel' : J.state === 'done' ? 'Done' : 'Retry';
    b.setAttribute('data-do', live ? 'cancel' : J.state === 'done' ? 'dismiss' : 'retry');
    w.el.querySelector('.beam-bar i').style.width = (J.state === 'done' ? 100 : p.pct) + '%';
    w.el.querySelector('.beam-bar').hidden = !live;
    w.el.querySelector('.beam-job-s').textContent = live
      ? (J.state === 'connecting' ? 'Connecting to ' + w.dev.name + '…' : J.state === 'verifying' ? 'Checking on ' + w.dev.name + '…' :
        K.fmtPct(p.pct) + ' · ' + K.fmtBytes(J.done) + ' of ' + K.fmtBytes(J.man.total) + (p.bps ? ' · ' + K.fmtRate(p.bps) : '') + (p.eta != null ? ' · ' + K.fmtEta(p.eta) : ''))
      : J.state === 'done' ? 'Sent ' + (J.man.files.length === 1 ? '' : J.man.files.length + ' files · ') + K.fmtBytes(J.man.total) + ' · checked on arrival'
      : J.err || (J.state === 'cancelled' ? 'Cancelled' : 'Failed');
    var lis = w.el.querySelectorAll('.beam-job-files li');
    var off = 0;
    for (var i = 0; i < lis.length; i++) {
      var s = J.man.files[i].s, d = J.state === 'done' ? s : Math.max(0, Math.min(s, J.done - off));
      off += s;
      var pct = s ? d * 100 / s : (J.done >= off ? 100 : 0);
      lis[i].querySelector('.beam-jf-p').textContent = J.state === 'done' ? K.fmtBytes(s) + ' ✓' : K.fmtBytes(s) + (live && pct > 0 ? ' · ' + K.fmtPct(pct) : '');
      lis[i].querySelector('.beam-mini i').style.width = pct + '%';
    }
  }
  function onJobAction(btn) {
    var jobEl = btn.closest('.beam-job'), w = jobEl && jobEl.__w;
    if (!w) return;
    var d = btn.getAttribute('data-do');
    if (d === 'cancel') w.J.cancel();
    else if (d === 'dismiss') { jobEl.remove(); jobs = jobs.filter(function (x) { return x !== w; }); }
    else if (d === 'retry') {
      jobEl.remove(); jobs = jobs.filter(function (x) { return x !== w; });
      var dev = (w.dev.did && K.groupDevices(devices).filter(function (x) { return x.did === w.dev.did; })[0]) || w.dev;
      start(dev, w.files);
    }
  }

  // ---- QR stream ----------------------------------------------------------------------------------------------------
  function paintQrSeg() {
    P.setAttribute('data-qr', prefs.qr);
    P.querySelectorAll('[data-qr]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-qr') === prefs.qr); });
  }
  // Send ↔ Receive is a new stream: the mount is made for one direction.
  function setQrMode(m) {
    m = m === 'receive' ? 'receive' : 'send';
    var changed = m !== prefs.qr;
    prefs.qr = m; savePrefs();
    paintQrSeg();
    if (changed && (qr.h || qr.loading)) unmountQr();
    if (prefs.tab === 'qr') mountQr();
  }
  function setQrFile(f) {
    qr.file = f;
    el.qrFn.textContent = f ? f.name + ' · ' + K.fmtBytes(f.blob.size) : 'No file chosen';
    if (prefs.qr !== 'send') setQrMode('send');
    if (prefs.tab !== 'qr') setTab('qr');            // mounts with qr.file, or resumes a paused stream
    if (qr.h && qr.hFile !== f && qr.h.send) { qr.hFile = f; try { qr.h.send(f); } catch (e) { console.error(e); } }
  }
  // The QR mount pauses itself on the panel's minimize / restore events; a tab
  // of this panel being hidden gets the same signal (not bubbling, marked as ours).
  function qrSignal(type) { if (qr.h && P) P.dispatchEvent(new CustomEvent(type, { detail: { beamQr: true } })); }
  function pauseQr() { qrSignal('cade-panel-minimize'); }
  function resumeQr() { qrSignal('cade-panel-restore'); }
  function mountQr() {
    if (!P || qr.h || qr.loading) return;
    var host = el.qrHost, g = ++qr.gen;
    if (window.__cadeBeamQR) { doMount(); return; }
    host.innerHTML = '<p class="beam-note beam-center">Loading QR stream…</p>';
    qr.loading = true;
    load(BASE + 'beam-qr.js').then(function () {
      qr.loading = false;
      if (!P || g !== qr.gen || prefs.tab !== 'qr') return;
      if (!window.__cadeBeamQR) throw new Error('missing');
      doMount();
    }).catch(function () {
      qr.loading = false;
      if (!P || g !== qr.gen) return;
      host.innerHTML = '<p class="beam-note beam-center">The QR stream isn’t available on this copy of the app yet' + (navigator.onLine === false ? ' (offline?)' : '') + '.</p>' +
        '<p class="beam-note beam-center">' + (Cade.cloud.configured() ? 'Use <b>Send</b> to beam to your other devices instead.' : '') + '</p>';
    });
    function doMount() {
      host.innerHTML = '';
      try {
        // our own Send / Receive switch and file buttons sit above it
        qr.hFile = prefs.qr === 'send' ? qr.file : null;
        qr.h = window.__cadeBeamQR.mount(host, { mode: prefs.qr, file: qr.hFile, onReceived: onQrReceived, controls: false });
      } catch (e) {
        console.error(e);
        qr.h = null;
        host.innerHTML = '<p class="beam-note beam-center">The QR stream couldn’t start: ' + esc(e && e.message || e) + '</p>';
      }
    }
  }
  function unmountQr() {
    qr.gen++;
    qr.loading = false;
    if (qr.h) { try { qr.h.destroy(); } catch (e) { console.error(e); } qr.h = null; }
    qr.hFile = null;
    if (el.qrHost) el.qrHost.innerHTML = '';
  }
  function onQrReceived(file) {
    if (!file || !file.blob) return;
    var name = K.safeName(file.name || 'received');
    var inbox = window.__cadeBeamInbox;
    if (!inbox) { Cade.files.save(file.blob, name); return; }
    inbox.add({ name: name, mime: file.mime || file.blob.type, blob: file.blob, from: 'QR stream', via: 'qr' }).then(function () {
      Cade.showToast('Received ' + name + ' (' + K.fmtBytes(file.blob.size) + ') — it’s in the Inbox', 'success', 3000);
      try { Cade.haptic(20); } catch (e) {}
    });
  }

  // ---- Inbox ----------------------------------------------------------------------------------------------------------
  function freeInboxUrls() { inboxUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); inboxUrls = []; }
  function renderInbox() {
    var inbox = window.__cadeBeamInbox;
    if (!P || !inbox) return;
    var p = P;
    inbox.list().then(function (rows) {
      if (P !== p) return;
      inboxRows = rows;
      paintBadge();
      if (prefs.tab !== 'inbox') return;
      freeInboxUrls();
      var total = rows.reduce(function (a, r) { return a + (r.size || 0); }, 0), t = Date.now();
      el.inSum.textContent = rows.length ? rows.length + (rows.length === 1 ? ' file' : ' files') + ' · ' + K.fmtBytes(total) + ' · kept 7 days' : '';
      el.clear.hidden = !rows.length;
      if (!rows.length) { el.inList.innerHTML = '<li class="beam-note beam-empty">Nothing received yet. Files beamed to this device — or caught from a QR stream — land here for 7 days.</li>'; return; }
      el.inList.innerHTML = rows.map(function (r) {
        var th = '';
        if (r.blob && K.isImage(r.mime, r.name)) { var u = URL.createObjectURL(r.blob); inboxUrls.push(u); th = '<img class="beam-th" alt="" src="' + esc(u) + '">'; }
        var open = K.openKind(r.mime, r.name);
        return '<li class="beam-ir" data-id="' + esc(r.id) + '">' + (th || '<span class="beam-ic" aria-hidden="true">📄</span>') +
          '<span class="beam-cf-n"><b>' + esc(r.name) + '</b><small>' + K.fmtBytes(r.size) + (r.from ? ' · from ' + esc(r.from) : '') + ' · ' + K.ago(t - r.at) + (r.mem ? ' · until reload' : '') + '</small></span>' +
          '<span class="beam-acts"><button type="button" data-act="in-save">Save</button>' +
          (Cade.files.copyAsText ? '<button type="button" data-act="in-copytxt" title="Copy as encoded text — paste it anywhere; restore with the “Decode Encoded Text” script">Copy as text</button>' : '') +
          '<button type="button" data-act="in-attach"' + (r.size > Cade.files.MAX_BYTES ? ' class="dim" title="Over 25 MB — too big to attach to a note"' : '') + '>Attach</button>' +
          (open ? '<button type="button" data-act="in-open">Open</button>' : '') +
          '<button type="button" class="beam-x" data-act="in-del" title="Delete" aria-label="Delete ' + esc(r.name) + '">🗑</button></span></li>';
      }).join('');
      el.inList.querySelectorAll('img').forEach(function (img) { img.onerror = function () { img.replaceWith(Object.assign(document.createElement('span'), { className: 'beam-ic', textContent: '🖼' })); }; });
    });
  }
  // Transfers arriving right now, above the Inbox (the receive card hides behind a full-screen panel).
  function paintIncoming(J) {
    var box = el.inLive, r = liveRows[J.x];
    if (!box || J.dir !== 'in') return;
    if (J.over) { if (r) { r.remove(); delete liveRows[J.x]; } return; }
    if (!r) {
      r = liveRows[J.x] = document.createElement('div');
      r.className = 'beam-job sending';
      r.innerHTML = '<div class="beam-job-h"><span class="beam-job-to"></span><span class="beam-job-p"></span><button type="button" class="beam-btn beam-sm" data-act="in-cancel" data-x="' + esc(J.x) + '">Cancel</button></div>' +
        '<div class="beam-bar"><i></i></div><div class="beam-job-s"></div>';
      box.insertBefore(r, box.firstChild);
    }
    var p = J.prog || { pct: 0, bps: 0, eta: null };
    r.querySelector('.beam-job-to').textContent = '📡 ' + (J.files.length === 1 ? J.files[0].n : J.files.length + ' files');
    r.querySelector('.beam-job-p').textContent = '';
    r.querySelector('.beam-bar i').style.width = p.pct + '%';
    r.querySelector('.beam-job-s').textContent = 'from ' + J.peer + ' · ' + J.label() + ' · ' + K.fmtPct(p.pct) + ' · ' + K.fmtBytes(J.done) + ' / ' + K.fmtBytes(J.man.total) +
      (p.bps ? ' · ' + K.fmtRate(p.bps) : '') + (p.eta != null ? ' · ' + K.fmtEta(p.eta) : '');
  }
  function paintBadge() {
    if (!P) return;
    var b = q('.beam-tabs [data-tab="inbox"] .beam-badge');   // not '[data-tab="inbox"] …': the panel itself carries data-tab
    b.hidden = !inboxRows.length;
    b.textContent = inboxRows.length > 99 ? '99+' : String(inboxRows.length);
  }
  function inboxRec(btn) {
    var li = btn.closest('.beam-ir'), id = li && li.getAttribute('data-id');
    return inboxRows.filter(function (r) { return r.id === id; })[0] || null;
  }
  function attachBlob(blob, name, mime) {
    if (blob.size > Cade.files.MAX_BYTES) { Cade.showToast(name + ' is ' + K.fmtBytes(blob.size) + ' — notes take files up to 25 MB. Use Save instead.', 'error', 4000); return; }
    var f;
    try { f = new File([blob], name, { type: mime || blob.type || '' }); } catch (e) { f = blob; f.name = name; }
    Cade.files.attach(f);
  }
  var openUrls = [];
  function openBlob(blob, name, mime) {
    var kind = K.openKind(mime || blob.type, name);
    if (!kind) { Cade.files.save(blob, name); return; }
    var u = URL.createObjectURL(new Blob([blob], { type: K.openType(kind, mime || blob.type, name) }));
    if (!window.open(u, '_blank')) Cade.showToast('Pop-up blocked — use Save instead', 'error', 2500);
    openUrls.push(u);   // revoked when the panel closes (the new tab has loaded it by then)
  }

  // ---- Folder: offers from other devices, and this computer's linked folder ------------------------------------------
  function renderOffers() {
    if (!P || !el.foOffers) return;
    var b = q('.beam-fo-badge');
    b.hidden = !offerList.length;
    b.textContent = offerList.length > 99 ? '99+' : String(offerList.length);
    if (prefs.tab !== 'folder') return;
    if (!D) { setHtml(el.foOffers, '<li class="beam-note beam-empty">The Beam folder couldn’t load' + (navigator.onLine === false ? ' (offline?)' : '') + '.</li>'); return; }
    if (!Cade.cloud.configured()) { setHtml(el.foOffers, '<li class="beam-note beam-empty">Folder offers reach your devices through Sync — set it up in Settings.</li>'); return; }
    setHtml(el.foOffers, offerList.length ? offerList.map(D.offerRow).join('')
      : '<li class="beam-note beam-empty">Nothing on offer. When a file lands in a folder linked on one of your computers, it shows up here for 24 h — Accept beams it to this device.</li>');
  }
  function hostLine(s) {
    if (s.state === 'running') {
      var w = s.work ? (s.work.what === 'compressing' ? 'Compressing ' + s.work.name + ' · ' + s.work.pct + '% (over 100 MB — trying to get it under)' : 'Reading ' + s.work.name + '…')
        : s.queued ? s.queued + ' new file' + (s.queued === 1 ? '' : 's') + ' waiting' : s.waiting ? 'A new file is still being written — offered once it stops changing' : '';
      return { t: (w ? w + ' · ' : '') + 'Watching: every new file is offered to your other devices for 24 h' + (s.observing ? '.' : ', checked every few seconds while this page is visible.') + (s.err ? ' Last problem: ' + s.err : ''), warn: false };
    }
    if (s.state === 'permission') return { t: 'Chrome needs your OK to keep reading this folder.', warn: true, reconnect: true };
    if (s.state === 'waiting') return { t: s.note || 'Watched in another tab of this browser.', warn: false };
    if (s.state === 'nosync') return { t: 'Needs Sync to offer files to your other devices.', warn: true };
    if (s.state === 'error') return { t: s.note || 'Stopped after a problem.', warn: true, reconnect: true };
    return { t: s.state === 'starting' ? 'Starting…' : 'Not watching right now.', warn: false };
  }
  function paintHost() {
    if (!P || !el.fo || prefs.tab !== 'folder') return;
    var s = hostSt;
    if (!D || !s) { setHtml(el.fo, '<p class="beam-note">' + (D ? 'Loading…' : '') + '</p>'); return; }
    if (!s.supported) { setHtml(el.fo, '<p class="beam-note">Linking a folder works in <b>desktop Chrome or Edge</b>. Files your computers offer still show up above, here.</p>'); return; }
    if (!s.configured) {
      setHtml(el.fo, '<p class="beam-note"><b>Link a folder</b> (Downloads, Screenshots, a scanner’s output…) and every file that lands in it afterwards is offered to all your devices — each can Accept it to have it beamed over. Offers expire after 24 h. Files over 100 MB are gzipped first when that gets them under 100 MB, and unpacked on arrival.</p>' +
        '<div class="beam-fo-row"><button type="button" class="beam-btn" data-act="fo-link">🗂 Link a folder…</button></div>' +
        (s.sync ? '' : '<p class="beam-note">Needs Sync (Settings) to reach your other devices.</p>'));
      return;
    }
    var h = hostLine(s), k = window.__cadeBeamDropCore;
    var list = s.offers.map(function (o) {
      var sub = K.fmtBytes(o.size) + (o.z ? ' · zipped to ' + K.fmtBytes(o.zs) : '') + (o.path.indexOf('/') > 0 ? ' · ' + o.path.slice(0, o.path.lastIndexOf('/')) : '') +
        ' · ' + k.fmtLeft(k.leftMs(o.at, Cade.cloud.serverNow())) + (o.sent ? ' · sent ' + o.sent + '×' : '');
      var job = o.job ? ' · <b>' + esc(o.job.state === 'connecting' ? 'connecting to ' + o.job.to : 'sending to ' + o.job.to + ' · ' + K.fmtPct(o.job.pct)) + '</b>' : '';
      return '<li class="beam-ir" data-id="' + esc(o.id) + '"><span class="beam-ic" aria-hidden="true">' + (o.z ? '🗜' : '📄') + '</span>' +
        '<span class="beam-cf-n"><b>' + esc(o.name) + '</b><small>' + esc(sub) + job + '</small></span>' +
        '<span class="beam-acts"><button type="button" data-act="fo-withdraw" title="Stop offering it">Withdraw</button></span></li>';
    }).join('');
    setHtml(el.fo, '<div class="beam-fo-box">' +
        '<div class="beam-fo-head"><span class="beam-ic" aria-hidden="true">🗂</span><span class="beam-fo-name">' + esc(s.folder) + '</span></div>' +
        '<div class="beam-fo-st' + (h.warn ? ' warn' : '') + '">' + esc(h.t) + '</div>' +
        '<div class="beam-fo-row">' + (h.reconnect ? '<button type="button" class="beam-btn beam-sm" data-act="fo-reconnect">Reconnect</button>' : '') +
          (s.state === 'running' ? '<button type="button" class="beam-btn beam-sm" data-act="fo-scan">Check now</button>' : '') +
          '<button type="button" class="beam-btn beam-sm" data-act="fo-link">Change folder…</button>' +
          '<button type="button" class="beam-btn beam-sm" data-act="fo-unlink">' + (unlinkArm ? 'Tap again to unlink' : 'Unlink') + '</button></div>' +
      '</div>' +
      '<div class="beam-h">Offered from here' + (s.offers.length ? ' · ' + s.offers.length : '') + '</div>' +
      '<ul class="beam-in-list beam-fo-list">' + (list || '<li class="beam-note beam-empty">Nothing yet — drop a file into “' + esc(s.folder) + '”.</li>') + '</ul>');
  }
  function onFolderAct(a, t) {
    if (!D) return false;
    if (a === 'fo-link') {
      // the folder picker needs this click: D.link() calls it before anything else
      D.link().then(function (r) {
        Cade.showToast('Watching “' + r.name + '” — new files will be offered to your other devices' + (r.existing ? ' (the ' + r.existing + ' already there are left alone)' : ''), 'success', 4000);
      }, function (e) {
        if (e && e.name === 'AbortError') return;
        Cade.showToast((e && e.message) || 'Couldn’t link that folder', 'error', 3500);
      });
      return true;
    }
    if (a === 'fo-reconnect') { D.reconnect().then(function (ok) { if (!ok) Cade.showToast('The folder stays unwatched until it’s allowed', 'info', 2500); }); return true; }
    if (a === 'fo-scan') { D.syncNow(); return true; }
    if (a === 'fo-withdraw') { var li = t.closest('[data-id]'); if (li) D.withdraw(li.getAttribute('data-id')); return true; }
    if (a === 'fo-unlink') {
      if (!unlinkArm) { unlinkArm = setTimeout(function () { unlinkArm = 0; paintHost(); }, 3000); paintHost(); return true; }
      clearTimeout(unlinkArm); unlinkArm = 0;
      D.unlink().then(function () { Cade.showToast('Folder unlinked — its offers are withdrawn (the files stay where they are)', 'info', 3000); });
      return true;
    }
    return false;
  }

  // ---- Drive: your computers' shared folders, and sharing one from here ---------------------------------------------
  var ROWS_MAX = 300;
  function fmtWhen(ms) {
    if (!ms) return '';
    try { return new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return new Date(ms).toLocaleString(); }
  }
  function curDrive() {
    var list = driveView ? driveView.drives : [];
    var d = list.filter(function (x) { return x.did === dv.did; })[0] || list.filter(function (x) { return x.did === prefs.drive; })[0] || list[0] || null;
    if (d && d.did !== dv.did) { dv.did = d.did; dv.dir = ''; }
    if (d && prefs.drive !== d.did) { prefs.drive = d.did; savePrefs(); }
    return d;
  }
  function fileIcon(e) { return K.isImage(e.mime, e.name) ? '🖼' : /^video\//.test(e.mime) ? '🎞' : /^audio\//.test(e.mime) ? '🎵' : '📄'; }
  function fileRow(e, showPath) {
    var p = V.pullOf(e.key), busy = D.kit.pullBadge(p), done = p && p.state === 'done';
    var where = showPath && e.path.indexOf('/') > 0 ? e.path.slice(0, e.path.lastIndexOf('/')) + ' · ' : '';
    var sub = where + K.fmtBytes(e.size) + (e.mtime ? ' · ' + fmtWhen(e.mtime) : '');
    var note = p && p.state === 'error' ? '<small class="beam-of-err">' + esc(p.err) + '</small>'
      : done ? '<small class="beam-dv-ok">✓ Beamed here — it’s in the <button type="button" class="beam-link" data-act="dv-inbox">Inbox</button></small>' : '';
    return '<li class="beam-ir beam-dv-f" data-key="' + esc(e.key) + '"><span class="beam-ic" aria-hidden="true">' + fileIcon(e) + '</span>' +
      '<span class="beam-cf-n"><b title="' + esc(e.path) + '">' + esc(e.name) + '</b><small>' + esc(sub) + '</small>' + note + '</span>' +
      '<span class="beam-acts">' + (busy || '<button type="button" class="beam-of-go" data-act="dv-get">' + (done ? 'Again' : 'Beam here') + '</button>') + '</span></li>';
  }
  function renderDrive() {
    if (!P || !el.dvTop || prefs.tab !== 'drive') return;
    var tools = el.dvTools;
    if (!V) {
      tools.hidden = true; setHtml(el.dvList, '');
      setHtml(el.dvTop, '<p class="beam-note">' + (driveFailed ? 'The Beam drive couldn’t load' + (navigator.onLine === false ? ' (offline?)' : '') + '.' : 'Loading…') + '</p>');
      return;
    }
    if (!Cade.cloud.configured()) { tools.hidden = true; setHtml(el.dvList, ''); setHtml(el.dvTop, '<p class="beam-note">Drives reach your devices through Sync — set it up in Settings.</p>'); return; }
    var d = curDrive(), list = driveView ? driveView.drives : [];
    if (!d) {
      tools.hidden = true; setHtml(el.dvList, '');
      var mine = driveSt && driveSt.configured ? ' This computer’s drive (“' + esc(driveSt.folder) + '”) shows up on your other devices.' : '';
      setHtml(el.dvTop, '<p class="beam-note"><b>No drives yet.</b> Share a folder of a desktop computer as a drive (below, in Chrome or Edge there) — then, from any of your devices, browse it, Beam any of its files over, or Beam files into it.' + mine + '</p>');
      return;
    }
    var pick = list.length > 1 ? '<div class="beam-dv-pick" role="group" aria-label="Drive">' + list.map(function (x) {
      return '<button type="button" data-act="dv-drive" data-did="' + esc(x.did) + '" class="' + (x.did === d.did ? 'on' : '') + (x.online ? '' : ' off') + '">💽 ' + esc(x.host) + ' › ' + esc(x.folder) + '</button>';
    }).join('') + '</div>' : '';
    setHtml(el.dvTop, pick + '<div class="beam-dv-head"><span class="beam-ic" aria-hidden="true">💽</span><span class="beam-cf-n"><b>' + esc(d.folder) + '</b>' +
      '<small>on ' + esc(d.host) + ' · ' + d.count + ' file' + (d.count === 1 ? '' : 's') + ' · ' + K.fmtBytes(d.bytes) + '</small></span>' +
      '<span class="beam-dv-on' + (d.online ? ' on' : '') + '">' + (d.online ? 'online' : 'offline') + '</span></div>' +
      (d.online ? '' : '<p class="beam-note">' + esc(d.host) + ' is offline — open txt there to Beam files from or to it. The list below is how it last looked.</p>'));
    tools.hidden = false;
    // where we are
    var segs = dv.dir ? dv.dir.split('/') : [], crumbs = '<button type="button" data-act="dv-cd" data-path="">' + esc(d.folder) + '</button>';
    segs.forEach(function (sg, i) { crumbs += '<span aria-hidden="true">›</span><button type="button" data-act="dv-cd" data-path="' + esc(segs.slice(0, i + 1).join('/')) + '">' + esc(sg) + '</button>'; });
    setHtml(el.dvCrumbs, crumbs);
    el.dvUp.disabled = !d.online;
    el.dvUp.title = d.online ? 'Beam files into ' + (dv.dir ? '“' + dv.dir + '”' : 'the top of the drive') + ' — or drop them on this panel' : d.host + ' is offline';
    var k = window.__cadeBeamDropCore, rows = [], more = 0, q = dv.q.trim().toLowerCase();
    if (q) {
      var hits = d.files.filter(function (e) { return e.path.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' }); });
      more = Math.max(0, hits.length - ROWS_MAX);
      rows = hits.slice(0, ROWS_MAX).map(function (e) { return fileRow(e, true); });
      if (!hits.length) rows.push('<li class="beam-note beam-empty">Nothing in this drive matches “' + esc(dv.q.trim()) + '”.</li>');
    } else {
      var t = k.tree(d.files, dv.dir);
      if (dv.dir && !t.dirs.length && !t.files.length && !d.files.some(function (e) { return e.path.toLowerCase().indexOf(dv.dir.toLowerCase() + '/') === 0; })) {
        rows.push('<li class="beam-note beam-empty">This folder isn’t in the drive any more. <button type="button" class="beam-link" data-act="dv-cd" data-path="">Back to the top</button></li>');
      } else {
        if (dv.dir) {
          var upTo = segs.slice(0, -1).join('/');
          rows.push('<li class="beam-ir beam-dv-d" data-act="dv-cd" data-path="' + esc(upTo) + '" role="button" tabindex="0"><span class="beam-ic" aria-hidden="true">↩</span><span class="beam-cf-n"><b>..</b><small>Up to ' + esc(upTo ? segs[segs.length - 2] : d.folder) + '</small></span></li>');
        }
        t.dirs.forEach(function (x) {
          rows.push('<li class="beam-ir beam-dv-d" data-act="dv-cd" data-path="' + esc(x.path) + '" role="button" tabindex="0"><span class="beam-ic" aria-hidden="true">📁</span>' +
            '<span class="beam-cf-n"><b>' + esc(x.name) + '</b><small>' + x.files + ' file' + (x.files === 1 ? '' : 's') + ' · ' + K.fmtBytes(x.size) + '</small></span><span class="beam-dv-go" aria-hidden="true">›</span></li>');
        });
        more = Math.max(0, t.dirs.length + t.files.length - ROWS_MAX);
        t.files.slice(0, Math.max(0, ROWS_MAX - t.dirs.length)).forEach(function (e) { rows.push(fileRow(e, false)); });
        if (!t.dirs.length && !t.files.length) rows.push('<li class="beam-note beam-empty">' + (dv.dir ? 'This folder is empty.' : 'This drive is empty.') + (d.online ? ' Beam files into it with ⬆ above, or drop them here.' : '') + '</li>');
      }
    }
    if (more) rows.push('<li class="beam-note beam-empty">+' + more + ' more — search to narrow it down.</li>');
    setHtml(el.dvList, rows.join(''));
  }
  function upLine(u) {
    switch (u.state) {
      case 'queued': return 'Waiting';
      case 'packing': return 'Compressing first (over 100 MB) · ' + u.pct + '%';
      case 'sending': return 'Sending · ' + u.pct + '%' + (u.packed ? ' · zipped to ' + K.fmtBytes(u.packed) : '');
      case 'placing': return 'Sent — saving it there…';
      case 'placed': return 'Saved as ' + u.path;
      case 'sent': return 'Sent (the drive didn’t confirm where it went)';
      case 'cancelled': return 'Cancelled';
      default: return u.err || 'Didn’t go through';
    }
  }
  function renderUploads() {
    if (!P || !el.dvUps || prefs.tab !== 'drive') return;
    var ups = driveView ? driveView.uploads : [];
    if (!ups.length) { setHtml(el.dvUps, ''); return; }
    var names = {};
    (driveView.drives || []).forEach(function (x) { names[x.did] = x.host + ' › ' + x.folder; });
    var live = function (u) { return u.state === 'queued' || u.state === 'packing' || u.state === 'sending' || u.state === 'placing'; };
    setHtml(el.dvUps, '<div class="beam-in-head"><span class="beam-h">Beamed to drives</span>' + (ups.some(function (u) { return !live(u); }) ? '<button type="button" class="beam-btn beam-sm" data-act="dv-clear">Clear</button>' : '') + '</div>' +
      '<ul class="beam-in-list">' + ups.map(function (u) {
        var bad = u.state === 'error';
        return '<li class="beam-ir" data-up="' + u.id + '"><span class="beam-ic" aria-hidden="true">' + (u.state === 'placed' ? '✅' : bad ? '⚠️' : '⬆') + '</span>' +
          '<span class="beam-cf-n"><b>' + esc(u.name) + '</b><small>' + esc(K.fmtBytes(u.size) + ' → ' + (names[u.did] || 'drive') + (u.dir ? '/' + u.dir : '')) + '</small>' +
          '<small class="' + (bad ? 'beam-of-err' : 'beam-dv-st') + '">' + esc(upLine(u)) + '</small></span>' +
          (live(u) && u.state !== 'placing' ? '<span class="beam-acts"><button type="button" class="beam-x" data-act="dv-cancel" title="Cancel" aria-label="Cancel ' + esc(u.name) + '">×</button></span>' : '') + '</li>';
      }).join('') + '</ul>');
  }
  function driveHostLine(s) {
    if (s.state === 'running') {
      var bits = [s.files + ' file' + (s.files === 1 ? '' : 's') + ' (' + K.fmtBytes(s.bytes) + ') listed for your other devices'];
      if (s.publishing) bits.push('updating the list…');
      else if (s.waiting) bits.push(s.waiting + ' change' + (s.waiting === 1 ? '' : 's') + ' settling');
      if (s.packing) bits.push('compressing a big file someone asked for');
      return { t: 'Shared: ' + bits.join(' · ') + '. They can Beam any of these over, or Beam files in.' + (s.err ? ' Last problem: ' + s.err : ''), warn: false };
    }
    if (s.state === 'permission') return { t: 'Chrome needs your OK to read and write this folder again.', warn: true, reconnect: true };
    if (s.state === 'waiting') return { t: s.note || 'Shared from another tab of this browser.', warn: false };
    if (s.state === 'nosync') return { t: 'Needs Sync to reach your other devices.', warn: true };
    if (s.state === 'error') return { t: s.note || 'Stopped after a problem.', warn: true, reconnect: true };
    return { t: s.state === 'starting' ? 'Starting…' : 'Not shared right now.', warn: false };
  }
  function paintDriveHost() {
    if (!P || !el.dvHost || prefs.tab !== 'drive') return;
    var s = driveSt;
    if (!V || !s) { setHtml(el.dvHost, '<p class="beam-note">' + (V ? 'Loading…' : '') + '</p>'); return; }
    if (!s.supported) { setHtml(el.dvHost, '<p class="beam-note">Sharing a folder as a drive works in <b>desktop Chrome or Edge</b>. Drives your computers share show up above, here.</p>'); return; }
    if (!s.configured) {
      setHtml(el.dvHost, '<p class="beam-note"><b>Share a folder as a drive</b> and your other devices can see what’s in it — names, sizes, dates (sealed with your Sync key) — Beam any file of it over, and Beam files into it. Nothing is copied to the cloud but that list; files travel only when asked for. Files over 100 MB are gzipped on the way when that gets them under 100 MB.</p>' +
        '<div class="beam-fo-row"><button type="button" class="beam-btn" data-act="dv-link">💽 Share a folder as a drive…</button></div>' +
        (s.sync ? '' : '<p class="beam-note">Needs Sync (Settings) to reach your other devices.</p>'));
      return;
    }
    var h = driveHostLine(s);
    var jobs = s.jobs.map(function (j) {
      return '<li>' + esc(j.from ? 'Receiving ' + j.name + ' from ' + j.from : (j.state === 'connecting' ? 'Connecting to ' + j.to + ' for ' + j.name : 'Sending ' + j.name + ' to ' + j.to)) + (j.pct ? ' · ' + K.fmtPct(j.pct) : '') + '</li>';
    }).join('');
    var log = s.log.slice().reverse().slice(0, 4).map(function (l) { return '<li>' + esc(l.m) + ' <span>' + esc(new Date(l.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) + '</span></li>'; }).join('');
    setHtml(el.dvHost, '<div class="beam-fo-box">' +
      '<div class="beam-fo-head"><span class="beam-ic" aria-hidden="true">💽</span><span class="beam-fo-name">' + esc(s.folder) + '</span></div>' +
      '<div class="beam-fo-st' + (h.warn ? ' warn' : '') + '">' + esc(h.t) + '</div>' +
      (jobs ? '<ul class="beam-dv-log live">' + jobs + '</ul>' : '') + (log ? '<ul class="beam-dv-log">' + log + '</ul>' : '') +
      '<div class="beam-fo-row">' + (h.reconnect ? '<button type="button" class="beam-btn beam-sm" data-act="dv-reconnect">Reconnect</button>' : '') +
        (s.state === 'running' ? '<button type="button" class="beam-btn beam-sm" data-act="dv-scan" title="Look for changes now (and write the whole list again)">Check now</button>' : '') +
        '<button type="button" class="beam-btn beam-sm" data-act="dv-link">Change folder…</button>' +
        '<button type="button" class="beam-btn beam-sm" data-act="dv-unlink">' + (driveArm ? 'Tap again to stop sharing' : 'Stop sharing') + '</button></div>' +
      '</div>');
  }
  // Files to the drive being browsed, into the folder on screen. → true when they were taken.
  function putToDrive(files) {
    var d = V && curDrive();
    if (!d) return false;
    var why = V.put(d.did, dv.dir, files);
    if (why) Cade.showToast(why, 'error', 3500);
    else Cade.showToast('Beaming ' + (files.length === 1 ? files[0].name : files.length + ' files') + ' to ' + d.host + ' › ' + d.folder + (dv.dir ? '/' + dv.dir : ''), 'info', 2500);
    return true;
  }
  function onDriveAct(a, t) {
    if (!a || a.indexOf('dv-') !== 0) return false;
    if (!V) return true;
    if (a === 'dv-drive') { dv.did = t.getAttribute('data-did') || ''; dv.dir = ''; prefs.drive = dv.did; savePrefs(); renderDrive(); return true; }
    if (a === 'dv-cd') {
      dv.dir = t.getAttribute('data-path') || ''; dv.q = ''; el.dvQ.value = '';
      renderDrive();
      try { el.dvTools.scrollIntoView({ block: 'nearest' }); } catch (e) {}   // from far down a long list: back to the top of the new one
      return true;
    }
    if (a === 'dv-get') {
      var li = t.closest('[data-key]'), d = curDrive();
      if (!li || !d) return true;
      var key = li.getAttribute('data-key');
      V.forget(key);
      var why = V.get(d.did, key);
      if (why) Cade.showToast(why, 'error', 4000);
      return true;
    }
    if (a === 'dv-inbox') { setTab('inbox'); return true; }
    if (a === 'dv-up') { el.dvFile.value = ''; el.dvFile.click(); return true; }
    if (a === 'dv-cancel') { var u = t.closest('[data-up]'); if (u) V.cancelUpload(+u.getAttribute('data-up')); return true; }
    if (a === 'dv-clear') { V.clearUploads(); return true; }
    if (a === 'dv-link') {
      // the folder picker needs this click: V.link() calls it before anything else
      V.link().then(function (r) {
        Cade.showToast('Sharing “' + r.name + '” as a drive — your other devices can browse it now', 'success', 4000);
      }, function (e) {
        if (e && e.name === 'AbortError') return;
        Cade.showToast((e && e.message) || 'Couldn’t share that folder', 'error', 3500);
      });
      return true;
    }
    if (a === 'dv-reconnect') { V.reconnect().then(function (ok) { if (!ok) Cade.showToast('The drive stays offline until the folder is allowed', 'info', 2500); }); return true; }
    if (a === 'dv-scan') { V.syncNow(true); return true; }
    if (a === 'dv-unlink') {
      if (!driveArm) { driveArm = setTimeout(function () { driveArm = 0; paintDriveHost(); }, 3000); paintDriveHost(); return true; }
      clearTimeout(driveArm); driveArm = 0;
      V.unlink().then(function () { Cade.showToast('Drive no longer shared — its list is gone from the cloud (the files stay where they are)', 'info', 3000); });
      return true;
    }
    return true;
  }

  // ---- file-pill handoff -------------------------------------------------------------------------------------------
  function takeHandoff() {
    var f = Cade.files && Cade.files.take;
    if (!f) return null;
    var h = Cade.files.take('beam');
    if (h) { h.kind = 'beam'; return h; }
    h = Cade.files.take('beam-qr');
    if (h) { h.kind = 'beam-qr'; return h; }
    return null;
  }
  function useHandoff(h) {
    var p = P;
    Cade.files.get(h.hash).then(function (f) {
      if (P !== p) return;
      if (!f) { Cade.showToast(h.name + ' is still syncing to this device — try again in a moment', 'error', 3500); return; }
      var file = { blob: f.blob, name: K.safeName(f.name || h.name), mime: f.mime || f.blob.type || '' };
      if (h.kind === 'beam-qr') { if (Cade.isMinimized(P)) Cade.restorePanel(P); setQrFile(file); return; }
      if (Cade.isMinimized(P)) Cade.restorePanel(P);
      setTab('send');
      picked.push({ id: ++seq, blob: file.blob, name: file.name, mime: file.mime });
      renderPicked();
      if (!Cade.cloud.configured()) Cade.showToast('Beam needs Sync to reach your other devices — or use the QR stream', 'info', 3500);
    }, function (e) {
      Cade.showToast((e && e.message === 'checksum') ? 'That file’s data is damaged on this device' : 'Couldn’t read ' + h.name, 'error', 3500);
    });
  }

  // ---- panel lifecycle ---------------------------------------------------------------------------------------------------
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-tab],[data-inst],[data-qr]') : null;
    if (!t || !P.contains(t)) return;
    if (t.hasAttribute('data-tab')) { setTab(t.getAttribute('data-tab')); return; }
    if (t.hasAttribute('data-qr')) { setQrMode(t.getAttribute('data-qr')); return; }
    if (t.hasAttribute('data-inst')) {
      var inst = t.getAttribute('data-inst');
      if (selected[inst]) delete selected[inst]; else selected[inst] = 1;
      renderDevices(); paintGo();
      return;
    }
    var a = t.getAttribute('data-act'), r;
    if (D && D.onOfferClick(t)) return;
    if (onFolderAct(a, t)) return;
    if (onDriveAct(a, t)) return;
    if (a === 'choose') { el.file.value = ''; el.file.click(); }
    else if (a === 'note') { var n = noteFile(); picked.push({ id: ++seq, blob: n.blob, name: n.name, mime: n.mime }); renderPicked(); }
    else if (a === 'paste') pasteButton();
    else if (a === 'unpick') { var id = +t.closest('.beam-pf').getAttribute('data-id'); picked = picked.filter(function (f) { return f.id !== id; }); renderPicked(); }
    else if (a === 'send') sendNow();
    else if (a === 'job') onJobAction(t);
    else if (a === 'to-qr') setTab('qr');
    else if (a === 'qr-choose') { el.qrInput.value = ''; el.qrInput.click(); }
    else if (a === 'qr-note') setQrFile(noteFile());
    else if (a === 'in-save') { r = inboxRec(t); if (r && r.blob) Cade.files.save(r.blob, r.name); }
    else if (a === 'in-copytxt') { r = inboxRec(t); if (r && r.blob) Cade.files.copyAsText(r.blob, r.name, r.mime); }
    else if (a === 'in-attach') { r = inboxRec(t); if (r && r.blob) attachBlob(r.blob, r.name, r.mime); }
    else if (a === 'in-open') { r = inboxRec(t); if (r && r.blob) openBlob(r.blob, r.name, r.mime); }
    else if (a === 'in-cancel') { var J = L.active('in').filter(function (j) { return j.x === t.getAttribute('data-x'); })[0]; if (J) J.cancel(); }
    else if (a === 'in-del') { r = inboxRec(t); if (r) window.__cadeBeamInbox.remove(r.id); }
    else if (a === 'clear') {
      if (!clearArm) { clearArm = setTimeout(function () { clearArm = 0; if (el.clear) el.clear.textContent = 'Clear all'; }, 3000); t.textContent = 'Tap again to clear'; return; }
      clearTimeout(clearArm); clearArm = 0; t.textContent = 'Clear all';
      window.__cadeBeamInbox.remove(inboxRows.map(function (x) { return x.id; }));
    }
  }
  function onName(e) {
    if (!e.target.classList.contains('beam-name')) return;
    e.target.value = Cade.cloud.setDeviceName(e.target.value);
    if (window.__cadeBeamRecv) window.__cadeBeamRecv.refresh();
    if (window.__cadeRemoteRecv) window.__cadeRemoteRecv.refresh();
    setTimeout(paintSync, 600);
  }
  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  // Drops on the panel are Beam's: kept away from the window-level import.
  function onDrag(e) {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.type === 'dragover') { try { e.dataTransfer.dropEffect = 'copy'; } catch (x) {} }
    if (e.type === 'dragenter' || e.type === 'dragover') P.classList.add('beam-over');
    else if (e.type === 'dragleave') { if (!e.relatedTarget || !P.contains(e.relatedTarget)) P.classList.remove('beam-over'); }
    else if (e.type === 'drop') {
      P.classList.remove('beam-over');
      var files = Array.prototype.slice.call(e.dataTransfer.files || []);
      if (!files.length) return;
      // on the Drive tab, dropped files go into the folder on screen
      if (prefs.tab === 'drive' && putToDrive(files)) return;
      take(files);
    }
  }
  function onVis() {
    if (!P) return;
    if (document.visibilityState === 'visible') { watch(); paintSync(); if (prefs.tab !== 'qr') setTimeout(pauseQr, 60); }
    else unwatch();
  }
  function cleanup() {
    var p = P;
    if (!p) return;
    var live = jobs.filter(function (w) { return w.J && !w.J.over; });
    live.forEach(function (w) { w.J.cancel(); });
    if (live.length) { try { Cade.showToast('Beam cancelled — closing Beam stops sending', 'info', 2500); } catch (e) {} }
    unmountQr();
    unwatch();
    if (stopInbox) { stopInbox(); stopInbox = null; }
    if (stopJobs) { stopJobs(); stopJobs = null; }
    if (stopOffers) { stopOffers(); stopOffers = null; }
    if (offHost) { offHost(); offHost = null; }
    if (D) D.stop('widget');
    clearTimeout(unlinkArm); unlinkArm = 0;
    offerList = []; hostSt = null;
    if (stopDrives) { stopDrives(); stopDrives = null; }
    if (offDrive) { offDrive(); offDrive = null; }
    if (V) V.stop('widget');
    clearTimeout(driveArm); driveArm = 0;
    driveView = null; driveSt = null; dv = { did: '', dir: '', q: '' };
    liveRows = {};
    clearTimeout(clearArm); clearArm = 0;
    freeInboxUrls();
    openUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); openUrls = [];
    document.removeEventListener('visibilitychange', onVis);
    P = null; el = {}; jobs = []; picked = []; devices = null; selected = {}; inboxRows = []; qr.file = null; pendingHandoff = null;
  }
  function close() { var p = P; cleanup(); if (p) p.remove(); }
  function open() {
    var h = takeHandoff();
    if (P && P.isConnected) {
      // a file pill's "Beam" while open: take the file instead of toggling closed
      if (h) { if (K) useHandoff(h); else pendingHandoff = h; return; }
      close(); return;
    }
    if (P) cleanup();
    Cade.closeAllMenus();
    loadPrefs();
    P = Cade.mkPanel(PANEL_ID, '📡 Beam', bodyHtml());
    P._onClose = cleanup;
    el = {
      nosync: q('.beam-nosync'), sync: q('.beam-sync'), devs: q('.beam-devs'), name: q('.beam-name'), meSt: q('.beam-me-st'), drop: q('.beam-drop'), picked: q('.beam-picked'),
      file: q('.beam-file'), go: q('.beam-go'), bg: q('.beam-bg-on'), jobs: q('.beam-jobs'), qrHost: q('.beam-qr-host'), qrFn: q('.beam-qr-fn'), qrInput: q('.beam-qr-input'),
      inSum: q('.beam-in-sum'), inList: q('.beam-pane[data-pane="inbox"] .beam-in-list'), clear: q('[data-act="clear"]'), inLive: q('.beam-in-live'),
      foOffers: q('.beam-fo-offers'), fo: q('.beam-fo'),
      dvTop: q('.beam-dv-top'), dvTools: q('.beam-dv-tools'), dvCrumbs: q('.beam-dv-crumbs'), dvQ: q('.beam-dv-q'), dvUp: q('[data-act="dv-up"]'),
      dvList: q('.beam-dv-list'), dvUps: q('.beam-dv-ups'), dvFile: q('.beam-dv-file'), dvHost: q('.beam-dv-host')
    };
    var root = q('.beam');
    root.addEventListener('click', onClick);
    root.addEventListener('change', onName);
    root.addEventListener('paste', paste);
    el.bg.checked = !!prefs.bg;
    el.bg.addEventListener('change', function () { prefs.bg = el.bg.checked; savePrefs(); });
    el.file.addEventListener('change', function () { if (el.file.files && el.file.files.length) addFiles(Array.prototype.slice.call(el.file.files)); });
    el.dvFile.addEventListener('change', function () { if (el.dvFile.files && el.dvFile.files.length) putToDrive(Array.prototype.slice.call(el.dvFile.files)); el.dvFile.value = ''; });
    el.dvQ.addEventListener('input', function () { dv.q = el.dvQ.value; renderDrive(); });
    el.dvQ.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.dvQ.value) { e.stopPropagation(); el.dvQ.value = ''; dv.q = ''; renderDrive(); } });
    // folder rows act on Enter / Space like buttons
    el.dvList.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('beam-dv-d')) { e.preventDefault(); onDriveAct('dv-cd', e.target); }
    });
    el.qrInput.addEventListener('change', function () { var f = el.qrInput.files && el.qrInput.files[0]; if (f) setQrFile({ blob: f, name: K.safeName(f.name), mime: f.type || '' }); });
    el.name.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.target.blur(); });
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (t) { P.addEventListener(t, onDrag); });
    // Minimize / restore: the QR stream pauses and resumes itself. Running Beam
    // while its panel is minimized restores it without calling open() — so a
    // file pill's handoff is picked up here too.
    P.addEventListener('cade-panel-restore', function (e) {
      if (e.detail && e.detail.beamQr) return;
      if (prefs.tab !== 'qr') setTimeout(pauseQr, 60);   // it resumed on restore, but its tab is hidden
      var hh = K && takeHandoff();
      if (hh) useHandoff(hh);
    });
    document.addEventListener('visibilitychange', onVis);
    P.setAttribute('data-qr', prefs.qr);
    P.querySelectorAll('[data-qr]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-qr') === prefs.qr); });
    var p = P;
    loadLink().then(function (link) {
      if (P !== p) return;
      L = link; K = window.__cadeBeamCore;
      paintSync();
      renderPicked();
      setTab(prefs.tab);
      if (Cade.cloud.configured()) watch();
      stopInbox = window.__cadeBeamInbox.onchange(function () { renderInbox(); });
      stopJobs = L.onJobs(paintIncoming);
      L.active('in').forEach(paintIncoming);
      renderInbox();
      loadDrop().then(function (d) {
        if (P !== p) return;
        D = d;
        if (!D) { driveFailed = true; renderOffers(); paintHost(); renderDrive(); paintDriveHost(); return; }
        stopOffers = D.watch(function (v) { offerList = v.offers; renderOffers(); });
        offHost = D.subscribe(function (s) { hostSt = s; paintHost(); });
        D.load().then(function (s) { if (P !== p) return; hostSt = hostSt || s; paintHost(); }, function () {});
        D.start('widget');
        return loadDrive().then(function (v) {
          if (P !== p) return;
          V = v; driveFailed = !v;
          if (!V) { renderDrive(); paintDriveHost(); return; }
          stopDrives = V.watch(function (view) { driveView = view; renderDrive(); renderUploads(); });
          offDrive = V.subscribe(function (s) { driveSt = s; paintDriveHost(); });
          V.load().then(function (s) { if (P !== p) return; driveSt = driveSt || s; paintDriveHost(); renderDrive(); }, function () {});
          V.start('widget');
        });
      });
      try { root.focus({ preventScroll: true }); } catch (e) {}
      h = h || pendingHandoff; pendingHandoff = null;
      if (h) useHandoff(h);
    }, function (e) {
      if (P !== p) return;
      q('.beam-pane[data-pane="send"]').innerHTML = '<p class="beam-note">' + esc(e.message) + '</p>';
      P.setAttribute('data-tab', 'send');
    });
  }

  Cade.registerWidget({
    name: 'Beam',
    description: 'Send files straight to your other devices — direct over Wi-Fi, nothing stored in the cloud, no size limit — or as a QR stream with no network at all; watch a folder, or share one as a drive',
    icon: '📡',
    tags: 'beam,send,share,transfer,airdrop,nearby,files,file,photo,devices,phone,laptop,ipad,wifi,p2p,peer,qr,qr stream,inbox,multi-device,folder,watch folder,drop folder,hot folder,auto send,drive,virtual drive,shared folder,network drive,remote files,upload',
    open: open,
    close: close
  });
})();
