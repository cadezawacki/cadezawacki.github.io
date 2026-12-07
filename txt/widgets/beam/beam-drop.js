/* Beam folder — link a folder on this computer; every file that lands in it is
 * offered to all your other devices (same Sync), and each of them can Accept
 * it to have it beamed over. Needs beam-core.js, beam-link.js and
 * beam-drop-core.js loaded first; one instance per page (window.__cadeBeamDrop),
 * shared by the Beam widget (the Folder tab) and beam-recv.js (which keeps the
 * folder watched while the widget is closed and shows offers in its card).
 * Also the toolkit the Beam drive (beam-drive.js) is built on: folder access,
 * the signalling box, pulls, compression (window.__cadeBeamDrop.kit).
 *
 * HOST (desktop Chrome / Edge — File System Access API, read-only access):
 *   - link() (inside a click) picks the folder. What is in it already is a
 *     baseline: not offered unless it changes.
 *   - The folder is listed (subfolders too, no dot folders, temp files
 *     skipped) when a FileSystemObserver says something changed (Chrome 129+;
 *     then also every 30 s as a safety net), else every 4 s while the page is
 *     visible. Each file is known by its fingerprint — path, size and modified
 *     time hashed together — so a new file, and an existing one saved with new
 *     contents, are offered once they stop changing (beam-drop-core). A new
 *     version of a file that is still on offer replaces that offer.
 *   - Over 100 MB and not already compressed: a sample is gzipped first; if it
 *     shrinks, the whole file is, and the compressed copy is kept (in this
 *     browser's IndexedDB) when it comes in under 100 MB — the cloud relay's
 *     limit, so it can travel even without a direct connection. It travels as
 *     "<name>.gz" marked z 'gzip', and the receiver unpacks it on arrival.
 *   - Offers are withdrawn 24 h after they went up (and the compressed copy
 *     deleted); every device also stops showing them by then on its own.
 *   - One tab per browser hosts (a Web Lock); it keeps answering while hidden
 *     — a locked screen counts as hidden: the folder is still checked (once a
 *     minute), and the presence entry that says "this device is here" is
 *     written again whenever the connection comes back (the server deletes it
 *     when the connection drops). A refresh the server doesn't confirm means a
 *     dead socket, which nothing else heals while the page is hidden, so the
 *     connection is cycled (Cade.cloud.reconnect).
 *
 * ANY DEVICE: watch(fn) lists the live offers from other devices' folders with
 *   whether their host is online; accept(offer) asks the host for it (a 'pull'
 *   to <hostInst>~d), the host answers 'pull-ok' with the transfer id and
 *   beams the file the usual way (beam-link send → this tab's receiver,
 *   beam-recv.js, accepts it and keeps it in the Inbox). Accepted and
 *   dismissed offers leave this device's list (remembered here for a day).
 *
 * THE BOX <inst>~d carries, sealed: pull {w 'drop'|'drive', o id, n, k, rx?} →
 *   the host; pull-prep {w, o, pct} (a drive compressing first), pull-ok {w, o,
 *   x}, pull-no {w, o, why} → the asking device. A pull with rx 'd' (the Drive
 *   widget) is answered with a beam to the asker's own <inst>~d (offer with dm
 *   {w:'get', o}) that the widget keeps — not the Inbox. Drive uploads are
 *   beams to the drive's box (offer with dm {w:'drive', dir, on}) answered by
 *   put-done / put-err; mkdir {id, dir, n} by mkdir-ok / mkdir-no. Relay,
 *   cancel, hold and back for any of these beams come through here too.
 *
 * Cloud layout (kind "bm", next to Beam's own nodes):
 *   drop/<id>   {s: sealed {n name, s size, t mime, z, zs, p path, fo folder, d hostDeviceId, hn hostName, hk kind,
 *                           h fingerprint, m mtime, u amended}, at}
 *   dh/<did>    {s: sealed {i hostInst, n name, k kind, fo folder}, at}    the folder's device, while its page is open
 * Local (Cade.idbStore): beamdrop:cfg {handle, folderName, at}, beamdrop:seen {known, pend},
 *   beamdrop:offers {id: record}, beamdrop:z:<id> (a compressed copy). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade || window.__cadeBeamDrop) return;
  var Cade = window.Cade, K = window.__cadeBeamCore, L = window.__cadeBeamLink, D = window.__cadeBeamDropCore;
  if (!K || !L || !D) { console.error('beam-drop: load beam-core.js, beam-link.js and beam-drop-core.js first'); return; }
  var DC = D.C, KIND = 'bm', LOCK_NAME = 'cade-beam-drop', CHOICES_KEY = 'cade-beam-drop-choices';
  var POLL_HIDDEN = 60000;   // folder checks while the page is hidden and nothing tells us about changes
  var ACK_WAIT = 20000;      // a presence refresh the server hasn't confirmed by then: the socket is dead
  var COMING_WAIT = 90000;  // told a file is coming to our box, yet no beam started by then (a host hidden for long runs slow timers)
  var K_CFG = 'beamdrop:cfg', K_SEEN = 'beamdrop:seen', K_OFFERS = 'beamdrop:offers', K_Z = 'beamdrop:z:';

  function idb() { return Cade.idbStore; }
  function now() { return Date.now(); }
  function snow() { return Cade.cloud.serverNow(); }
  function me() { return Cade.cloud.device; }
  function ref(sub) { return Cade.cloud.ref(KIND, sub); }
  function errMsg(e) { return (e && (e.message || e.name)) || String(e); }

  function supported() {
    if (typeof window.showDirectoryPicker !== 'function' || window.isSecureContext === false) return false;
    var ua = (navigator.userAgent || '') + ' ' + (navigator.platform || '');
    if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return false;
    try { var d = me(); if (d && d.kind && d.kind !== 'desktop') return false; } catch (e) {}
    return true;
  }

  // =====================================================================================================
  // TOOLKIT (shared with beam-drive.js)
  // =====================================================================================================
  async function permitted(handle, ask, mode) {
    if (!handle) return false;
    var m = { mode: mode || 'read' };
    try {
      if (typeof handle.queryPermission !== 'function') return true;
      var p = await handle.queryPermission(m);
      if (p === 'granted') return true;
      if (ask && typeof handle.requestPermission === 'function') p = await handle.requestPermission(m);
      return p === 'granted';
    } catch (e) { return false; }
  }
  // Map lowPath → { path, name, handle, size, mtime, mime }; depth / max: how deep, how many files.
  // withDirs: folders too, as { path, name, dir: true } (they don't count towards max).
  // skip(path, isDir) → true leaves a file out, or a folder and everything in it (counted in map.ignored).
  async function scan(root, depth, max, withDirs, skip) {
    var out = new Map(), n = 0;
    out.ignored = 0;
    depth = depth == null ? DC.MAX_DEPTH : depth; max = max || DC.MAX_ENTRIES;
    async function walk(dir, segs, d) {
      for await (var entry of dir.values()) {
        if (n >= max) return;
        var name = entry.name;
        if (D.skipName(name)) continue;
        if (entry.kind === 'directory') {
          if (d >= depth) continue;
          var sub = segs.concat([name]);
          if (skip && skip(sub.join('/'), true)) { out.ignored++; continue; }
          if (withDirs) out.set(sub.join('/').toLowerCase(), { path: sub.join('/'), name: name, dir: true });
          await walk(entry, sub, d + 1);
          continue;
        }
        var path = segs.concat([name]).join('/');
        if (skip && skip(path, false)) { out.ignored++; continue; }
        var f;
        try { f = await entry.getFile(); } catch (e) { continue; }
        n++;
        out.set(path.toLowerCase(), { path: path, name: name, handle: entry, size: f.size, mtime: f.lastModified, mime: K.safeMime(f.type) });
      }
    }
    await walk(root, [], 0);
    return out;
  }
  // What went wrong, by the error's name — Chrome's messages don't say ("The request is not allowed by the user agent…").
  // (A plain Error is ours — its words never count: "no CORS permission" from a site isn't the folder being taken back.)
  function denied(e) { return !!e && (e.name === 'NotAllowedError' || (e.name !== 'Error' && /NotAllowed|permission/i.test(e.message || ''))); }
  function missing(e) { return !!e && (e.name === 'NotFoundError' || /NotFound/i.test(e.message || '')); }
  // Is the linked folder itself gone (vs. a file in it vanishing mid-scan)?
  async function rootGone(root) {
    try { var it = root.values(); await it.next(); if (it.return) await it.return(); return false; } catch (e) { return missing(e); }
  }
  async function dirAt(root, segs, create) {
    var d = root;
    for (var i = 0; i < segs.length; i++) d = await d.getDirectoryHandle(segs[i], create ? { create: true } : undefined);
    return d;
  }
  async function fileAt(root, path) {
    var segs = String(path).split('/');
    var d = await dirAt(root, segs.slice(0, -1), false);
    return (await d.getFileHandle(segs[segs.length - 1])).getFile();
  }
  // One tab per browser does a job: → { ready: Promise<bool>, drop() }. onWait() if another tab has it.
  function takeLock(name, onWait) {
    var lk = { release: null, ac: null, granted: false };
    lk.drop = function () { if (lk.release) lk.release(); else if (!lk.granted && lk.ac) try { lk.ac.abort(); } catch (e) {} lk.release = null; };
    if (!navigator.locks || typeof navigator.locks.request !== 'function') { lk.ready = Promise.resolve(true); return lk; }
    lk.ac = typeof AbortController === 'function' ? new AbortController() : null;
    lk.ready = new Promise(function (resolve) {
      var t = setTimeout(function () { if (!lk.granted && onWait) onWait(); }, 300);
      navigator.locks.request(name, lk.ac ? { signal: lk.ac.signal } : {}, function () {
        lk.granted = true; clearTimeout(t);
        return new Promise(function (rel) { lk.release = rel; resolve(true); });
      }).catch(function () { clearTimeout(t); resolve(false); });
    });
    return lk;
  }
  // A big file gzipped if a sample says it's worth it and it gets under BIG; else null.
  // onProgress(pct) while compressing; cancelled() → true stops it.
  async function pack(f, name, mime, onProgress, cancelled) {
    if (!L.gzip || f.size <= DC.BIG) return null;
    var head = new Uint8Array(await f.slice(0, 16).arrayBuffer());
    if (!D.wantsPacking(f.size, name, mime, head)) return null;
    var sample = f.slice(0, Math.min(f.size, DC.SAMPLE));
    var sz = await L.gzip(sample);
    if (!sz || !D.sampleWorth(sample.size, sz.size)) return null;
    var last = -1;
    var out = await L.gzip(f, {
      limit: DC.BIG,
      onProgress: function (read) {
        var pct = f.size ? Math.floor(Math.min(100, read * 100 / f.size)) : 100;
        if (pct !== last) { last = pct; if (onProgress) onProgress(pct); }
      },
      cancelled: cancelled
    });
    return out && D.keepPacked(f.size, out.size) ? out : null;
  }

  // ---- presence that survives a dropped connection -----------------------------------------------------
  // The node at `sub` (kind "bm") says this tab is here: { s: sealed body(), at }. The server deletes it when the
  // connection drops (onDisconnect), so it is written again each time the connection comes back, and refreshed
  // every minute. A refresh the server doesn't confirm in ACK_WAIT, or a connection that stays down a minute,
  // means a dead or backed-off socket — which nothing else repairs while the page is hidden (Firebase waits up to
  // 5 minutes to reconnect a hidden page; txt only cycles the connection when it comes back on screen) — so the
  // connection is cycled. → { write(), stop() }
  var healAt = 0;
  function heal() {
    var t = now();
    if (t - healAt < 60000 || !Cade.cloud.reconnect) return;
    healAt = t;
    try { Cade.cloud.reconnect(); } catch (e) {}
  }
  function presence(sub, body) {
    var P = { ref: null, conn: null, connFn: null, timer: 0, stopped: false, busy: false, again: false, up: true, downAt: 0 };
    function write() {
      if (P.stopped || !P.ref) return;
      if (P.busy) { P.again = true; return; }
      P.busy = true;
      var r = P.ref, acked = false;
      var t = setTimeout(function () { if (!acked && !P.stopped && P.up) heal(); }, ACK_WAIT);
      Promise.resolve().then(body).then(function (b) { return Cade.cloud.seal(b); }).then(function (sealed) {
        if (P.stopped) return;
        try { r.onDisconnect().remove(); } catch (e) {}
        return r.set({ s: sealed, at: Cade.cloud.TIMESTAMP });
      }).then(function () { acked = true; }, function () { acked = true; }).then(function () {
        clearTimeout(t);
        P.busy = false;
        if (P.again) { P.again = false; write(); }
      });
    }
    ref(sub).then(function (r) {
      if (!r || P.stopped) return;
      P.ref = r;
      write();
      try {
        P.conn = r.root.child('.info/connected');
        P.connFn = P.conn.on('value', function (snap) {
          var up = snap.val() === true;
          if (up && !P.up) write();          // back: the server removed us while we were gone
          if (!up && P.up) P.downAt = now();
          P.up = up;
        });
      } catch (e) { P.conn = null; }
      P.timer = setInterval(function () {
        if (!P.up && P.downAt && now() - P.downAt > 60000) heal();
        write();
      }, 60000);
    }).catch(function () {});
    return {
      write: write,
      stop: function () {
        if (P.stopped) return;
        P.stopped = true;
        clearInterval(P.timer);
        if (P.conn && P.connFn) try { P.conn.off('value', P.connFn); } catch (e) {}
        if (P.ref) { var r = P.ref; try { r.onDisconnect().cancel(); } catch (e) {} r.remove().catch(function () {}); }
      }
    };
  }

  // ---- the box <inst>~d -----------------------------------------------------------------------------
  var sigUsers = 0, stopSig = null, routes = {};
  function sigOn() { if (sigUsers++ === 0 && !stopSig) stopSig = L.listenSig('d', onSig); }
  function sigOff() { if (--sigUsers <= 0) { sigUsers = 0; if (stopSig) { stopSig(); stopSig = null; } } }
  // beam-drive.js plugs in here: 'drivePull', 'put' (an upload's offer), 'get' (a file we asked for), 'put-done', 'put-err',
  // 'mkdir', 'mkdir-ok', 'mkdir-no'.
  function route(name, fn) { routes[name] = fn; }
  function reply(to, m) { return L.sendSig(to + '~d', m).catch(function () {}); }
  function onSig(from, m) {
    if (!m || typeof m.t !== 'string' || typeof from !== 'string' || !from) return;
    var t = m.t;
    if (t === 'pull') {
      if (typeof m.o !== 'string') return;
      var h = m.w === 'drive' ? routes.drivePull : dropPull;
      if (h) h(from, m); else reply(from, { t: 'pull-no', w: m.w, o: m.o, why: 'Not shared from that device any more' });
    } else if (t === 'pull-ok' || t === 'pull-no' || t === 'pull-prep') onPullAnswer(from, m);
    else if (t === 'offer') {
      var h2 = m.dm && m.dm.w === 'get' ? routes.get : routes.put;   // a file we asked a drive for, or an upload to our drive
      if (h2) h2(from, m);
      else if (typeof m.x === 'string') L.sendSig(from + '~s', { t: 'cancel', x: m.x, why: m.dm && m.dm.w === 'get' ? 'Not asked for here' : 'That drive isn’t running' }).catch(function () {});
    } else if (t === 'relay' || t === 'cancel' || t === 'hold' || t === 'back') L.onSigR(from, m);   // an upload under way
    else if (routes[t]) routes[t](from, m);
  }

  // ---- pulls: asking a folder's or a drive's device for a file ------------------------------------------
  // 'w:o' → { state: 'asking' | 'prep' | 'coming' | 'done' | 'error', pct, x, err, t, timer, host, hinst, rx, asking }
  // (asking: this pull holds the box open — until the answer, or with rx 'd' until the file is here)
  var pulls = {}, pullFns = [];
  function pkey(w, o) { return (w === 'drive' ? 'drive' : 'drop') + ':' + o; }
  function pullOf(w, o) { return pulls[pkey(w, o)] || null; }
  function onPulls(fn) { pullFns.push(fn); return function () { pullFns = pullFns.filter(function (f) { return f !== fn; }); }; }
  function pullsChanged() { pullFns.slice().forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function setPull(k, p) {
    var old = pulls[k];
    if (old && old.timer && old.timer !== p.timer) clearTimeout(old.timer);
    pulls[k] = p;
    pullsChanged();
  }
  function endPull(k) { var p = pulls[k]; if (p && p.asking) { p.asking = false; sigOff(); } }
  function armPull(k) {
    var p = pulls[k];
    if (!p) return;
    clearTimeout(p.timer);
    var wait = p.state === 'coming' ? COMING_WAIT : DC.PULL_WAIT;
    p.timer = setTimeout(function () {
      var q = pulls[k];
      if (q && (q.state === 'asking' || q.state === 'prep')) { endPull(k); setPull(k, { state: 'error', err: 'No answer from ' + q.host + ' — is txt open there?', t: now() }); }
      // told it's coming, yet nothing came (the beam to our box never started)
      else if (q && q.state === 'coming' && q.rx && !q.seen) { endPull(k); setPull(k, { state: 'error', err: 'The file never started from ' + q.host, t: now() }); }
    }, wait);
  }
  // Can this tab take a beam right now? '' or why not.
  function recvReady() {
    var rs = window.__cadeBeamRecv ? window.__cadeBeamRecv.status() : null;
    if (!rs || !rs.enabled) return 'Turn on “Receive files from my other devices” in Settings to get files here';
    if (!rs.online) return 'This device isn’t ready to receive yet — try again in a moment';
    return '';
  }
  // Ask host { inst, name } for file o of w ('drop' | 'drive'). opts.rx 'd': the file comes to this tab's <inst>~d
  // (taken by routes.get) instead of the Inbox, so the receiver plugin needn't be on. opts.ks: a drive's files in one
  // beam (o is then the batch's id). → '' when asked, else why not.
  function requestPull(w, o, host, opts) {
    var k = pkey(w, o), p = pulls[k], rx = opts && opts.rx === 'd' ? 'd' : '';
    if (p && (p.state === 'asking' || p.state === 'prep' || p.state === 'coming')) return '';
    var why = rx ? '' : recvReady();
    if (why) return why;
    endPull(k);
    sigOn();
    setPull(k, { state: 'asking', asking: true, t: now(), host: host.name, hinst: host.inst, w: w, o: o, rx: rx });
    armPull(k);
    var d = me(), msg = { t: 'pull', w: w, o: o, n: d.name, k: d.kind };
    if (rx) msg.rx = rx;
    if (opts && Array.isArray(opts.ks)) msg.ks = opts.ks.slice(0, 200);
    L.sendSig(host.inst + '~d', msg).catch(function () {
      endPull(k); setPull(k, { state: 'error', err: 'Couldn’t reach the cloud (offline?)', t: now() });
    });
    return '';
  }
  // A beam that says it answers pull (w, o): is it one we asked that device for and still wait for?
  function expects(w, o, from) {
    var p = pulls[pkey(w, o)];
    return !!(p && p.rx && p.hinst === from && (p.state === 'asking' || p.state === 'prep' || p.state === 'coming'));
  }
  function sawJob(w, o, x) { var p = pulls[pkey(w, o)]; if (p) { p.seen = true; if (!p.x) p.x = x; } }
  function onPullAnswer(from, m) {
    if (typeof m.o !== 'string') return;
    var k = pkey(m.w, m.o), p = pulls[k];
    if (!p || (p.state !== 'asking' && p.state !== 'prep')) return;
    if (m.t === 'pull-prep') { p.state = 'prep'; p.pct = Math.max(0, Math.min(100, +m.pct || 0)); armPull(k); pullsChanged(); return; }
    if (m.t === 'pull-no') { endPull(k); setPull(k, { state: 'error', err: String(m.why || 'Not available').slice(0, 200), t: now() }); return; }
    if (typeof m.x !== 'string') return;
    // rx 'd': keep the box open — the beam itself (offer, relay…) comes through it
    if (!p.rx) endPull(k);
    setPull(k, { state: 'coming', x: m.x, t: now(), host: p.host, hinst: p.hinst, w: p.w, o: p.o, rx: p.rx, asking: !!(p.rx && p.asking), seen: !!p.seen,
      miss: Array.isArray(m.miss) ? m.miss.filter(function (x) { return typeof x === 'string'; }).slice(0, 200) : null });
    if (p.rx) armPull(k);
    // it may be under way, or even finished, already
    L.active('in').forEach(function (J) { if (J.x === m.x) onJob(J); });
    if (ended[m.x]) onJob(ended[m.x].J);
  }
  var ended = {};   // x → { J, t }: incoming transfers that finished lately (a small file can beat the 'pull-ok')
  function onJob(J) {
    if (J.dir !== 'in') return;
    if (J.over && !ended[J.x]) {
      var t = now();
      ended[J.x] = { J: J, t: t };
      Object.keys(ended).forEach(function (x) { if (t - ended[x].t > 300000) delete ended[x]; });
    }
    Object.keys(pulls).forEach(function (k) {
      var p = pulls[k];
      if (p.state !== 'coming' || p.x !== J.x) return;
      p.seen = true;
      if (!J.over) { var pct = Math.floor((J.prog && J.prog.pct) || 0); if (p.pct !== pct) { p.pct = pct; pullsChanged(); } return; }
      endPull(k);
      if (J.state === 'done') { if (p.w === 'drop') choose(p.o); setPull(k, { state: 'done', t: now(), w: p.w, o: p.o }); }
      else setPull(k, { state: 'error', err: J.err || 'The transfer stopped', t: now() });
    });
  }
  function forgetPull(w, o) { var k = pkey(w, o), p = pulls[k]; if (p) { endPull(k); if (p.timer) clearTimeout(p.timer); delete pulls[k]; pullsChanged(); } }

  // =====================================================================================================
  // HOST (the Beam folder)
  // =====================================================================================================
  var H = {
    cfg: null, seen: { known: {}, pend: {} }, offers: {}, loaded: null, state: 'off', note: '', owners: {}, running: false,
    timer: 0, expT: 0, busy: false, again: false, observer: null, observing: false, lock: null, sig: false,
    pres: null, queue: [], work: null, jobs: {}, subs: [], lastScan: 0, err: ''
  };
  function hostStatus() {
    var list = Object.keys(H.offers).map(function (id) {
      var r = H.offers[id], j = H.jobs[id];
      return { id: id, name: r.name, path: r.path, size: r.size, mime: r.mime, z: r.z, zs: r.zs, at: r.at, sent: r.sent || 0, amended: !!r.u,
        job: j ? { to: j.peer, pct: j.prog ? j.prog.pct : 0, state: j.state, label: j.label() } : null };
    }).sort(function (a, b) { return b.at - a.at; });
    return {
      supported: supported(), state: H.state, note: H.note, err: H.err, configured: !!H.cfg, folder: H.cfg ? H.cfg.folderName : '',
      offers: list, work: H.work ? { name: H.work.name, pct: H.work.pct, what: H.work.what } : null, queued: H.queue.length,
      waiting: D.pending(H.seen), lastScan: H.lastScan, observing: !!H.observer, sync: Cade.cloud.configured()
    };
  }
  var emitT = 0;
  function emit() {
    if (emitT) return;
    emitT = setTimeout(function () {
      emitT = 0;
      var s = hostStatus();
      H.subs.slice().forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } });
    }, 0);
  }
  function setState(s, note) { if (H.state !== s || H.note !== (note || '')) { H.state = s; H.note = note || ''; emit(); } }

  function load() {
    if (!H.loaded) {
      H.loaded = Promise.all([idb().get(K_CFG), idb().get(K_SEEN), idb().get(K_OFFERS)]).then(function (r) {
        var c = r[0];
        H.cfg = c && c.handle && typeof c.handle.values === 'function' ? c : null;
        H.seen = D.normSeen(r[1]);
        H.offers = r[2] && typeof r[2] === 'object' ? r[2] : {};
        Object.keys(H.offers).forEach(function (id) { if (!D.okId(id) || !H.offers[id] || typeof H.offers[id].path !== 'string') delete H.offers[id]; });
        if (!supported()) setState('unsupported'); else if (!H.cfg) setState('setup'); else setState('off');
        return hostStatus();
      }, function (e) { H.loaded = null; throw e; });
    }
    return H.loaded;
  }
  function saveSeen() { return idb().set(K_SEEN, H.seen).catch(function () {}); }
  function saveOffers() { return idb().set(K_OFFERS, H.offers).catch(function () {}); }

  // ---- lifecycle: owners are the plugin (beam-recv) and the widget ----------------------------
  async function start(owner) {
    H.owners[owner || 'plugin'] = 1;
    await load();
    if (H.running || !H.cfg || !supported()) return hostStatus();
    if (!Cade.cloud.configured()) { setState('nosync'); return hostStatus(); }
    H.running = true;
    setState('starting');
    H.lock = takeLock(LOCK_NAME, function () { if (H.running) setState('waiting', 'The folder is being watched in another tab of this browser.'); });
    var got = await H.lock.ready;
    if (!H.running) return hostStatus();
    if (!got) { H.running = false; setState('error', 'Couldn’t take the folder lock'); return hostStatus(); }
    document.addEventListener('visibilitychange', onVis);
    if (!(await permitted(H.cfg.handle, false))) { if (H.running) setState('permission'); return hostStatus(); }
    if (H.running) begin();
    return hostStatus();
  }
  function stop(owner) {
    if (owner) delete H.owners[owner];
    if (owner && Object.keys(H.owners).length) return;
    halt();
    if (H.loaded) setState(!supported() ? 'unsupported' : H.cfg ? 'off' : 'setup');
  }
  function halt() {
    H.running = false;
    clearTimeout(H.timer); H.timer = 0;
    clearInterval(H.expT); H.expT = 0;
    stopObserver();
    document.removeEventListener('visibilitychange', onVis);
    if (H.sig) { H.sig = false; sigOff(); }
    if (H.pres) { H.pres.stop(); H.pres = null; }
    H.queue = [];
    if (H.lock) { H.lock.drop(); H.lock = null; }
  }
  function begin() {
    setState('running');
    H.err = '';
    if (!H.sig) { H.sig = true; sigOn(); }
    present();
    clearInterval(H.expT);
    H.expT = setInterval(expire, 60000);
    expire();
    republish();
    startObserver();
    kick(0);
  }
  // This device hosts a folder: where to send pulls (this tab), shown as online.
  function present() {
    if (H.pres) { H.pres.write(); return; }
    var d = me();
    H.pres = presence('dh/' + d.id, function () { return { i: d.inst, n: d.name, k: d.kind, fo: H.cfg ? H.cfg.folderName : '' }; });
  }

  // ---- the loop ---------------------------------------------------------------------------------
  function canScan() { return H.running && H.state === 'running' && !!H.cfg; }
  function kick(ms) {
    if (!canScan()) return;
    clearTimeout(H.timer);
    H.timer = setTimeout(tick, Math.max(0, ms || 0));
  }
  function schedule() {
    clearTimeout(H.timer); H.timer = 0;
    if (!canScan()) return;
    var settling = D.pending(H.seen) > 0;
    // hidden (a locked screen too): a slow check — the observer, if there is one, brings changes sooner
    if (document.visibilityState === 'hidden' && !settling) { kick(H.observer ? DC.POLL_OBSERVED * 2 : KIT.POLL_HIDDEN); return; }
    kick(settling ? Math.max(800, DC.SETTLE) : H.observer ? DC.POLL_OBSERVED : DC.POLL);
  }
  function tick() {
    H.timer = 0;
    if (!canScan()) return;
    if (H.busy) { H.again = true; return; }
    H.busy = true;
    pass().catch(function (e) {
      if (denied(e)) { stopObserver(); setState('permission'); return; }
      if (missing(e) && H.cfg) return rootGone(H.cfg.handle).then(function (gone) {
        if (gone) setState('error', 'The folder “' + (H.cfg && H.cfg.folderName) + '” is gone — link it again'); else { H.err = errMsg(e); emit(); }
      });
      H.err = errMsg(e); emit();
    }).then(function () {
      H.busy = false;
      H.lastScan = now();
      emit();
      if (H.again) { H.again = false; kick(50); } else schedule();
    });
  }
  async function pass() {
    var listing = await scan(H.cfg.handle);
    var d = D.diffScan(H.seen, listing, now());
    H.seen = d.seen;
    if (d.changed) saveSeen();
    d.fresh.forEach(function (e) { H.queue.push(e); });
    if (d.fresh.length) { emit(); work(); }
  }
  function onVis() { if (document.visibilityState !== 'hidden' && canScan()) kick(150); }
  function startObserver() {
    if (H.observer || H.observing || typeof window.FileSystemObserver !== 'function' || !H.cfg) return;
    H.observing = true;
    try {
      var ob = new window.FileSystemObserver(function () { if (H.busy) H.again = true; else kick(300); });
      ob.observe(H.cfg.handle, { recursive: true }).then(function () {
        if (!H.running) { try { ob.disconnect(); } catch (e) {} H.observing = false; return; }
        H.observer = ob; emit(); schedule();
      }, function () { try { ob.disconnect(); } catch (e) {} H.observing = false; });
    } catch (e) { H.observing = false; }
  }
  function stopObserver() { if (H.observer) try { H.observer.disconnect(); } catch (e) {} H.observer = null; H.observing = false; }

  // ---- offering a new (or amended) file, one at a time ------------------------------------------------
  function work() {
    if (H.work || !H.queue.length || !canScan()) return;
    var e = H.queue.shift();
    H.work = { name: e.name, pct: 0, what: 'reading' };
    emit();
    offerFile(e).catch(function (err) { H.err = 'Couldn’t offer ' + e.path + ': ' + errMsg(err); }).then(function () {
      H.work = null;
      emit();
      work();
    });
  }
  async function offerFile(e) {
    var f = await e.handle.getFile();
    var id = K.rid(14), fp = D.fingerprint(e.path, f.size, f.lastModified);
    var rec = { path: e.path, name: K.safeName(f.name || e.name), size: f.size, mime: K.safeMime(f.type), z: '', zs: 0, at: 0, sent: 0,
      fp: fp, mtime: f.lastModified, u: e.amended ? 1 : 0 };
    var packed = await pack(f, rec.name, rec.mime, function (pct) {
      if (H.work) { H.work.what = 'compressing'; H.work.pct = pct; emit(); }
    }, function () { return !H.running; });
    if (packed && H.running) {
      await idb().set(K_Z + id, packed);
      rec.z = 'gzip'; rec.zs = packed.size;
    }
    if (!H.running) return;
    // an earlier version of this file still on offer: this one replaces it
    var low = e.path.toLowerCase();
    Object.keys(H.offers).forEach(function (old) { if (H.offers[old].path.toLowerCase() === low) { withdraw(old, true); rec.u = 1; } });
    rec.at = snow();
    H.offers[id] = rec;
    await saveOffers();
    await publish(id, rec);
  }
  function publish(id, rec) {
    var d = me();
    return ref('drop/' + id).then(function (r) {
      if (!r) throw new Error('Sync is not set up');
      return Cade.cloud.seal({ n: rec.name, s: rec.size, t: rec.mime, z: rec.z, zs: rec.zs, p: rec.path, fo: H.cfg ? H.cfg.folderName : '',
        d: d.id, hn: d.name, hk: d.kind, h: rec.fp || '', m: rec.mtime || 0, u: rec.u ? 1 : 0 })
        .then(function (s) { return r.set({ s: s, at: rec.at }); });
    });
  }
  // After a restart: make sure what we still offer is in the cloud (it may have been cleaned up).
  function republish() { Object.keys(H.offers).forEach(function (id) { if (!D.expired(H.offers[id].at, snow())) publish(id, H.offers[id]).catch(function () {}); }); }
  function expire() {
    var ids = D.expiredIds(H.offers, snow());
    ids.forEach(function (id) { withdraw(id, true); });
    if (ids.length) { saveOffers(); emit(); }
  }
  // Take an offer down: the cloud node, the compressed copy, our record.
  function withdraw(id, quiet) {
    var rec = H.offers[id];
    delete H.offers[id];
    ref('drop/' + id).then(function (r) { if (r) return r.remove(); }).catch(function () {});
    if (rec && rec.z) idb().remove(K_Z + id).catch(function () {});
    if (!quiet) { saveOffers(); emit(); }
  }

  // ---- answering a pull --------------------------------------------------------------------------------
  async function dropPull(from, m) {
    var rec = H.running ? H.offers[m.o] : null;
    if (!rec || D.expired(rec.at, snow())) { reply(from, { t: 'pull-no', w: 'drop', o: m.o, why: 'That file is no longer offered' }); return; }
    var blob = null, z = rec.z;
    try {
      if (z) blob = await idb().get(K_Z + m.o);
      if (!blob) {
        z = '';
        blob = await fileAt(H.cfg.handle, rec.path);
        // saved again since it was offered: that version is gone (the new one gets its own offer)
        if (rec.fp && D.fingerprint(rec.path, blob.size, blob.lastModified) !== rec.fp) {
          reply(from, { t: 'pull-no', w: 'drop', o: m.o, why: rec.name + ' changed since it was offered — the new version will be offered once it’s saved' });
          kick(100);
          return;
        }
      }
    } catch (e) {
      withdraw(m.o);
      reply(from, { t: 'pull-no', w: 'drop', o: m.o, why: rec.name + ' is no longer in the folder' });
      return;
    }
    var J = L.send({ inst: from, name: String(m.n || 'Device').slice(0, 40) },
      [{ blob: blob, name: D.wireName(rec.name, z), mime: z ? 'application/gzip' : rec.mime, z: z, ot: rec.mime }],
      { onUpdate: function (j) { onHostJob(m.o, j); } });
    H.jobs[m.o] = J;
    reply(from, { t: 'pull-ok', w: 'drop', o: m.o, x: J.x });
    emit();
  }
  function onHostJob(id, J) {
    if (J.over) {
      if (H.jobs[id] === J) delete H.jobs[id];
      if (J.state === 'done' && H.offers[id]) { H.offers[id].sent = (H.offers[id].sent || 0) + 1; saveOffers(); }
      emit();
      return;
    }
    // transfers tick 4× a second: tell the panel at most once a second, or when the state moves
    var t = now();
    if (J.state === J._dropSt && t - (J._dropT || 0) < 1000) return;
    J._dropSt = J.state; J._dropT = t;
    emit();
  }

  // ---- panel actions --------------------------------------------------------------------------------------
  // Must be called straight from a click (the picker needs the gesture).
  async function link() {
    if (!supported()) throw new Error('Linking a folder works in desktop Chrome or Edge');
    var handle = await window.showDirectoryPicker({ id: 'cade-beam-drop', mode: 'read', startIn: 'downloads' });
    if (!(await permitted(handle, true))) throw new Error('Beam needs permission to read that folder');
    await load();
    var was = !!H.cfg;
    halt();
    if (was) unofferAll();
    var listing = await scan(handle);
    H.cfg = { v: 1, handle: handle, folderName: handle.name, at: now() };
    H.seen = D.baseline(listing);
    H.offers = {};
    await idb().set(K_CFG, H.cfg);
    await saveSeen();
    await saveOffers();
    setState('off');
    if (Object.keys(H.owners).length) await start(Object.keys(H.owners)[0]);
    return { name: handle.name, existing: listing.size };
  }
  async function reconnect() {
    await load();
    if (!H.cfg) return false;
    var ok = await permitted(H.cfg.handle, true);
    if (ok && H.running && (H.state === 'permission' || H.state === 'error')) begin();
    return ok;
  }
  function unofferAll() { Object.keys(H.offers).forEach(function (id) { withdraw(id, true); }); }
  async function unlink() {
    await load();
    halt();
    unofferAll();
    H.cfg = null; H.seen = { known: {}, pend: {} }; H.offers = {}; H.jobs = {};
    await idb().remove(K_CFG).catch(function () {});
    await idb().remove(K_SEEN).catch(function () {});
    await idb().remove(K_OFFERS).catch(function () {});
    setState(supported() ? 'setup' : 'unsupported');
  }

  // =====================================================================================================
  // ANY DEVICE: the offers, Accept, Dismiss
  // =====================================================================================================
  var W = { fns: [], dropRef: null, dropFn: null, hostRef: null, hostFn: null, hosts: {}, offers: [], gen: 0, refresh: 0 };
  function loadChoices() { try { var c = JSON.parse(Cade.store.get(CHOICES_KEY) || 'null'); return c && typeof c === 'object' ? c : {}; } catch (e) { return {}; } }
  function saveChoices(c) { try { Cade.store.set(CHOICES_KEY, JSON.stringify(D.pruneChoices(c, now()))); } catch (e) {} }
  function choose(id) { var c = loadChoices(); c[id] = now(); saveChoices(c); }

  function view() {
    var t = snow(), my = me();
    var list = D.visible(W.offers, loadChoices(), my.id, t).map(function (o) {
      var h = W.hosts[o.did];
      return Object.assign({}, o, { online: !!(h && t - h.at < DC.HOST_ONLINE), left: D.leftMs(o.at, t), pull: pullOf('drop', o.id), wire: D.wireSize(o) });
    });
    return { offers: list, sync: Cade.cloud.configured() };
  }
  function notify() { if (!W.fns.length) return; var v = view(); W.fns.slice().forEach(function (fn) { try { fn(v); } catch (e) { console.error(e); } }); }
  onPulls(notify);
  // fn({ offers, sync }) now and on every change; returns an unsubscribe.
  function watch(fn) {
    W.fns.push(fn);
    if (W.fns.length === 1) watchOn();
    else setTimeout(function () { if (W.fns.indexOf(fn) >= 0) fn(view()); }, 0);
    return function () { W.fns = W.fns.filter(function (f) { return f !== fn; }); if (!W.fns.length) watchOff(); };
  }
  function watchOn() {
    var g = ++W.gen;
    notify();
    if (!Cade.cloud.configured()) return;
    ref('drop').then(function (r) {
      if (!r || g !== W.gen) return;
      W.dropRef = r;
      W.dropFn = r.on('value', function (snap) { onOffers(snap.val() || {}, g); });
    }).catch(function () {});
    ref('dh').then(function (r) {
      if (!r || g !== W.gen) return;
      W.hostRef = r;
      W.hostFn = r.on('value', function (snap) { onHosts(snap.val() || {}, g); });
    }).catch(function () {});
    // offers expire and hosts go quiet without the cloud saying so
    W.refresh = setInterval(notify, 60000);
  }
  function watchOff() {
    W.gen++;
    if (W.dropRef && W.dropFn) try { W.dropRef.off('value', W.dropFn); } catch (e) {}
    if (W.hostRef && W.hostFn) try { W.hostRef.off('value', W.hostFn); } catch (e) {}
    W.dropRef = W.dropFn = W.hostRef = W.hostFn = null;
    clearInterval(W.refresh); W.refresh = 0;
  }
  var cache = {};   // id → { s: sealed text, of: unsealed offer } (offers don't change once up)
  function onOffers(v, g) {
    var t = snow(), ids = Object.keys(v);
    Promise.all(ids.map(function (id) {
      var node = v[id];
      if (!node || typeof node.s !== 'string') return null;
      // time's up: any device may clear it (same owner); the host does too
      if (D.expired(+node.at, t)) { if (W.dropRef) W.dropRef.child(id).remove().catch(function () {}); return null; }
      if (cache[id] && cache[id].s === node.s) return cache[id].of;
      return Cade.cloud.unseal(node.s).then(function (o) { var of = D.validOffer(id, node, o, K.safeName, K.safeMime); if (of) cache[id] = { s: node.s, of: of }; return of; }, function () { return null; });
    })).then(function (list) {
      if (g !== W.gen) return;
      W.offers = list.filter(Boolean);
      Object.keys(cache).forEach(function (id) { if (!v[id]) delete cache[id]; });
      notify();
    });
  }
  function onHosts(v, g) {
    var hosts = {};
    Promise.all(Object.keys(v).map(function (did) {
      var e = v[did];
      if (!e || typeof e.s !== 'string') return null;
      return Cade.cloud.unseal(e.s).then(function (o) {
        if (o && typeof o.i === 'string') hosts[did] = { inst: o.i, name: String(o.n || 'Device').slice(0, 40), at: +e.at || 0 };
      }, function () {});
    })).then(function () { if (g !== W.gen) return; W.hosts = hosts; notify(); });
  }
  // Ask the folder's device for this offer. → '' when asked, else why it can't be.
  function accept(id) {
    var of = W.offers.filter(function (o) { return o.id === id; })[0];
    if (!of) return 'That file is no longer offered';
    var h = W.hosts[of.did];
    if (!h || snow() - h.at >= DC.HOST_ONLINE) return of.host + ' is offline — open txt there and try again';
    return requestPull('drop', id, { inst: h.inst, name: of.host });
  }
  function dismiss(id) { choose(id); forgetPull('drop', id); notify(); }

  // ---- shared markup: an offer row (beam.css styles it) ------------------------------------------------
  function esc(s) { return Cade.escapeHtml(String(s == null ? '' : s)); }
  // The state of a pull, as the action column shows it ('' = nothing going on).
  function pullBadge(p) {
    if (!p) return '';
    if (p.state === 'asking') return '<span class="beam-of-st">Asking…</span>';
    if (p.state === 'prep') return '<span class="beam-of-st">Compressing there' + (p.pct ? ' · ' + p.pct + '%' : '…') + '</span>';
    if (p.state === 'coming') return '<span class="beam-of-st">Coming' + (p.pct ? ' · ' + p.pct + '%' : '') + '</span>';
    return '';
  }
  function offerRow(o) {
    var p = o.pull, sub = K.fmtBytes(o.size);
    if (o.z) sub += ' · zipped to ' + K.fmtBytes(o.zs);
    sub += ' · from ' + o.host + (o.folder ? ' › ' + o.folder : '') + ' · ' + D.fmtLeft(o.left);
    var busy = pullBadge(p);
    var act = busy || '<button type="button" class="beam-of-go" data-act="of-accept"' + (o.online ? '' : ' title="' + esc(o.host) + ' is offline"') + '>Accept</button>';
    var note = p && p.state === 'error' ? '<small class="beam-of-err">' + esc(p.err) + '</small>'
      : !o.online ? '<small class="beam-of-off">' + esc(o.host) + ' is offline</small>'
      : o.wire > K.C.RELAY_MAX ? '<small class="beam-of-off">Big file: needs both devices on the same network</small>' : '';
    return '<li class="beam-of' + (busy ? ' busy' : '') + (o.online ? '' : ' off') + '" data-of="' + esc(o.id) + '">' +
      '<span class="beam-ic" aria-hidden="true">' + (K.isImage(o.mime, o.name) ? '🖼' : o.z ? '🗜' : '📄') + '</span>' +
      '<span class="beam-cf-n"><b>' + esc(o.name) + (o.amended ? ' <i class="beam-of-new">updated</i>' : '') + '</b><small>' + esc(sub) + '</small>' + note + '</span>' +
      '<span class="beam-acts">' + act +
      '<button type="button" class="beam-x" data-act="of-dismiss" title="Dismiss" aria-label="Dismiss ' + esc(o.name) + '">×</button></span></li>';
  }
  // A click inside a list of offerRow()s: true when it was one of ours.
  function onOfferClick(btn) {
    var a = btn && btn.getAttribute('data-act');
    if (a !== 'of-accept' && a !== 'of-dismiss') return false;
    var li = btn.closest('[data-of]'), id = li && li.getAttribute('data-of');
    if (!id) return true;
    if (a === 'of-dismiss') { dismiss(id); return true; }
    var why = accept(id);
    if (why) Cade.showToast(why, 'error', 4000);
    return true;
  }

  L.onJobs(onJob);

  var KIT = {
    supported: supported, permitted: permitted, scan: scan, dirAt: dirAt, fileAt: fileAt, takeLock: takeLock, pack: pack,
    denied: denied, missing: missing, rootGone: rootGone, sigOn: sigOn, sigOff: sigOff, route: route, reply: reply, requestPull: requestPull, pullOf: pullOf, forgetPull: forgetPull,
    expects: expects, sawJob: sawJob, onPulls: onPulls, recvReady: recvReady, pullBadge: pullBadge, esc: esc,
    presence: presence, POLL_HIDDEN: POLL_HIDDEN
  };
  window.__cadeBeamDrop = {
    supported: supported, load: load, status: hostStatus, subscribe: function (fn) { H.subs.push(fn); return function () { H.subs = H.subs.filter(function (f) { return f !== fn; }); }; },
    start: start, stop: stop, link: link, reconnect: reconnect, unlink: unlink, withdraw: function (id) { withdraw(id); },
    syncNow: function () { if (canScan()) { if (H.busy) H.again = true; else kick(0); } },
    watch: watch, accept: accept, dismiss: dismiss, offerRow: offerRow, onOfferClick: onOfferClick,
    kit: KIT,   // POLL_HIDDEN is read from here each time (tests shorten it)
    _H: H
  };
})();
