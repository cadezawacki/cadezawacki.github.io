/* Beam folder — link a folder on this computer; every file that lands in it is
 * offered to all your other devices (same Sync), and each of them can Accept
 * it to have it beamed over. Needs beam-core.js, beam-link.js and
 * beam-drop-core.js loaded first; one instance per page (window.__cadeBeamDrop),
 * shared by the Beam widget (the Folder tab) and beam-recv.js (which keeps the
 * folder watched while the widget is closed and shows offers in its card).
 *
 * HOST (desktop Chrome / Edge — File System Access API, read-only access):
 *   - link() (inside a click) picks the folder. What is in it already is a
 *     baseline and is never offered; only files added afterwards are.
 *   - The folder is listed (subfolders too, no dot folders, temp files
 *     skipped) when a FileSystemObserver says something changed (Chrome 129+;
 *     then also every 30 s as a safety net), else every 4 s while the page is
 *     visible. A new file is offered once it stops growing (beam-drop-core).
 *   - Over 100 MB and not already compressed: a sample is gzipped first; if it
 *     shrinks, the whole file is, and the compressed copy is kept (in this
 *     browser's IndexedDB) when it comes in under 100 MB — the cloud relay's
 *     limit, so it can travel even without a direct connection. It travels as
 *     "<name>.gz" marked z 'gzip', and the receiver unpacks it on arrival.
 *   - Offers are withdrawn 24 h after they went up (and the compressed copy
 *     deleted); every device also stops showing them by then on its own.
 *   - One tab per browser hosts (a Web Lock); it keeps answering while hidden.
 *
 * ANY DEVICE: watch(fn) lists the live offers from other devices' folders with
 *   whether their host is online; accept(offer) asks the host for it (a 'pull'
 *   to <hostInst>~d), the host answers 'pull-ok' with the transfer id and
 *   beams the file the usual way (beam-link send → this tab's receiver,
 *   beam-recv.js, accepts it and keeps it in the Inbox). Accepted and
 *   dismissed offers leave this device's list (remembered here for a day).
 *
 * Cloud layout (kind "bm", next to Beam's own nodes):
 *   drop/<id>   {s: sealed {n name, s size, t mime, z, zs, p path, fo folder, d hostDeviceId, hn hostName, hk kind}, at}
 *   dh/<did>    {s: sealed {i hostInst, n name, k kind, fo folder}, at}    the folder's device, while its page is open
 * Local (Cade.idbStore): beamdrop:cfg {handle, folderName, at}, beamdrop:seen,
 *   beamdrop:offers {id: record}, beamdrop:z:<id> (a compressed copy). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade || window.__cadeBeamDrop) return;
  var Cade = window.Cade, K = window.__cadeBeamCore, L = window.__cadeBeamLink, D = window.__cadeBeamDropCore;
  if (!K || !L || !D) { console.error('beam-drop: load beam-core.js, beam-link.js and beam-drop-core.js first'); return; }
  var DC = D.C, KIND = 'bm', LOCK_NAME = 'cade-beam-drop', CHOICES_KEY = 'cade-beam-drop-choices';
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

  // ---- signalling box <inst>~d: pulls (host) and their answers (accepting device) ------------
  var sigUsers = 0, stopSig = null;
  function sigOn() { if (sigUsers++ === 0 && !stopSig) stopSig = L.listenSig('d', onSig); }
  function sigOff() { if (--sigUsers <= 0) { sigUsers = 0; if (stopSig) { stopSig(); stopSig = null; } } }
  function onSig(from, m) {
    if (!m || typeof m.o !== 'string') return;
    if (m.t === 'pull') onPull(from, m);
    else if (m.t === 'pull-ok' || m.t === 'pull-no') onPullAnswer(from, m);
  }

  // =====================================================================================================
  // HOST
  // =====================================================================================================
  var H = {
    cfg: null, seen: {}, offers: {}, loaded: null, state: 'off', note: '', owners: {}, running: false,
    timer: 0, expT: 0, touchT: 0, busy: false, again: false, observer: null, observing: false, lock: null, sig: false,
    presRef: null, queue: [], work: null, jobs: {}, subs: [], lastScan: 0, err: ''
  };
  function hostStatus() {
    var list = Object.keys(H.offers).map(function (id) {
      var r = H.offers[id], j = H.jobs[id];
      return { id: id, name: r.name, path: r.path, size: r.size, mime: r.mime, z: r.z, zs: r.zs, at: r.at, sent: r.sent || 0,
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
        H.seen = r[1] && typeof r[1] === 'object' ? r[1] : {};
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

  async function permitted(handle, ask) {
    if (!handle) return false;
    try {
      if (typeof handle.queryPermission !== 'function') return true;
      var p = await handle.queryPermission({ mode: 'read' });
      if (p === 'granted') return true;
      if (ask && typeof handle.requestPermission === 'function') p = await handle.requestPermission({ mode: 'read' });
      return p === 'granted';
    } catch (e) { return false; }
  }
  // Map lowPath → { path, name, handle, size, mtime }
  async function scan(root) {
    var out = new Map(), n = 0;
    async function walk(dir, segs, depth) {
      for await (var entry of dir.values()) {
        if (n >= DC.MAX_ENTRIES) return;
        var name = entry.name;
        if (D.skipName(name)) continue;
        if (entry.kind === 'directory') { if (depth < DC.MAX_DEPTH) await walk(entry, segs.concat([name]), depth + 1); continue; }
        var f;
        try { f = await entry.getFile(); } catch (e) { continue; }
        n++;
        var path = segs.concat([name]).join('/');
        out.set(path.toLowerCase(), { path: path, name: name, handle: entry, size: f.size, mtime: f.lastModified });
      }
    }
    await walk(root, [], 0);
    return out;
  }
  async function fileAt(path) {
    var segs = String(path).split('/'), d = H.cfg.handle;
    for (var i = 0; i < segs.length - 1; i++) d = await d.getDirectoryHandle(segs[i]);
    return (await d.getFileHandle(segs[segs.length - 1])).getFile();
  }

  // ---- lifecycle: owners are the plugin (beam-recv) and the widget ----------------------------
  async function start(owner) {
    H.owners[owner || 'plugin'] = 1;
    await load();
    if (H.running || !H.cfg || !supported()) return hostStatus();
    if (!Cade.cloud.configured()) { setState('nosync'); return hostStatus(); }
    H.running = true;
    setState('starting');
    var got = await takeLock();
    if (!H.running) { dropLock(); return hostStatus(); }
    if (!got) { H.running = false; setState('error', 'Couldn’t take the folder lock'); return hostStatus(); }
    document.addEventListener('visibilitychange', onVis);
    if (!(await permitted(H.cfg.handle, false))) { if (H.running) setState('permission'); return hostStatus(); }
    if (H.running) begin();
    return hostStatus();
  }
  function stop(owner) {
    if (owner) delete H.owners[owner || 'plugin'];
    if (owner && Object.keys(H.owners).length) return;
    halt();
    if (H.loaded) setState(!supported() ? 'unsupported' : H.cfg ? 'off' : 'setup');
  }
  function halt() {
    H.running = false;
    clearTimeout(H.timer); H.timer = 0;
    clearInterval(H.expT); H.expT = 0;
    clearInterval(H.touchT); H.touchT = 0;
    stopObserver();
    document.removeEventListener('visibilitychange', onVis);
    if (H.sig) { H.sig = false; sigOff(); }
    if (H.presRef) { var r = H.presRef; H.presRef = null; try { r.onDisconnect().cancel(); } catch (e) {} r.remove().catch(function () {}); }
    H.queue = [];
    dropLock();
  }
  function begin() {
    setState('running');
    H.err = '';
    if (!H.sig) { H.sig = true; sigOn(); }
    present();
    clearInterval(H.touchT);
    H.touchT = setInterval(function () { if (H.presRef) H.presRef.child('at').set(Cade.cloud.TIMESTAMP).catch(function () {}); }, 60000);
    clearInterval(H.expT);
    H.expT = setInterval(expire, 60000);
    expire();
    republish();
    startObserver();
    kick(0);
  }
  // This device hosts a folder: where to send pulls (this tab), shown as online.
  function present() {
    var d = me();
    ref('dh/' + d.id).then(function (r) {
      if (!r || !H.running) return;
      H.presRef = r;
      return Cade.cloud.seal({ i: d.inst, n: d.name, k: d.kind, fo: H.cfg ? H.cfg.folderName : '' }).then(function (s) {
        try { r.onDisconnect().remove(); } catch (e) {}
        return r.set({ s: s, at: Cade.cloud.TIMESTAMP });
      });
    }).catch(function () {});
  }
  function takeLock() {
    if (!navigator.locks || typeof navigator.locks.request !== 'function') return Promise.resolve(true);
    return new Promise(function (resolve) {
      var ac = typeof AbortController === 'function' ? new AbortController() : null, granted = false;
      var lk = H.lock = { release: null, abort: function () { if (!granted && ac) try { ac.abort(); } catch (e) {} } };
      var t = setTimeout(function () { if (!granted && H.running) setState('waiting', 'The folder is being watched in another tab of this browser.'); }, 300);
      navigator.locks.request(LOCK_NAME, ac ? { signal: ac.signal } : {}, function () {
        granted = true; clearTimeout(t);
        return new Promise(function (rel) { lk.release = rel; resolve(true); });
      }).catch(function () { clearTimeout(t); resolve(false); });
    });
  }
  function dropLock() { var lk = H.lock; H.lock = null; if (lk) { if (lk.release) lk.release(); else lk.abort(); } }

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
    // hidden: only the observer (or a file still settling) brings a scan
    if (document.visibilityState === 'hidden' && !settling) { if (!H.observer) return; kick(DC.POLL_OBSERVED * 2); return; }
    kick(settling ? Math.max(800, DC.SETTLE) : H.observer ? DC.POLL_OBSERVED : DC.POLL);
  }
  function tick() {
    H.timer = 0;
    if (!canScan()) return;
    if (H.busy) { H.again = true; return; }
    H.busy = true;
    pass().catch(function (e) {
      var m = errMsg(e);
      if (/NotAllowed|permission/i.test(m)) setState('permission');
      else if (/NotFound/i.test(m)) setState('error', 'The folder “' + (H.cfg && H.cfg.folderName) + '” is gone — link it again');
      else { H.err = m; emit(); }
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

  // ---- offering a new file (one at a time) -----------------------------------------------------------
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
    var id = K.rid(14);
    var rec = { path: e.path, name: K.safeName(f.name || e.name), size: f.size, mime: K.safeMime(f.type), z: '', zs: 0, at: 0, sent: 0 };
    if (f.size > DC.BIG) {
      var head = new Uint8Array(await f.slice(0, 16).arrayBuffer());
      if (D.wantsPacking(f.size, rec.name, rec.mime, head) && L.gzip) {
        H.work.what = 'compressing'; emit();
        var packedBlob = await tryPack(f);
        if (packedBlob && H.running) {
          await idb().set(K_Z + id, packedBlob);
          rec.z = 'gzip'; rec.zs = packedBlob.size;
        }
      }
    }
    if (!H.running) return;
    rec.at = snow();
    H.offers[id] = rec;
    await saveOffers();
    await publish(id, rec);
  }
  // gzip the file if a sample says it's worth it; null when it isn't, or doesn't get under BIG.
  async function tryPack(f) {
    var sample = f.slice(0, Math.min(f.size, DC.SAMPLE));
    var sz = await L.gzip(sample);
    if (!sz || !D.sampleWorth(sample.size, sz.size)) return null;
    var out = await L.gzip(f, {
      limit: DC.BIG,
      onProgress: function (read) {
        var pct = f.size ? Math.floor(Math.min(100, read * 100 / f.size)) : 100;
        if (H.work && pct !== H.work.pct) { H.work.pct = pct; emit(); }
      },
      cancelled: function () { return !H.running; }
    });
    return out && D.keepPacked(f.size, out.size) ? out : null;
  }
  function publish(id, rec) {
    var d = me();
    return ref('drop/' + id).then(function (r) {
      if (!r) throw new Error('Sync is not set up');
      return Cade.cloud.seal({ n: rec.name, s: rec.size, t: rec.mime, z: rec.z, zs: rec.zs, p: rec.path, fo: H.cfg ? H.cfg.folderName : '', d: d.id, hn: d.name, hk: d.kind })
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
  function reply(to, m) { L.sendSig(to + '~d', m).catch(function () {}); }
  async function onPull(from, m) {
    if (typeof from !== 'string' || !from) return;
    var rec = H.running ? H.offers[m.o] : null;
    if (!rec || D.expired(rec.at, snow())) { reply(from, { t: 'pull-no', o: m.o, why: 'That file is no longer offered' }); return; }
    var blob = null, z = rec.z;
    try {
      if (z) blob = await idb().get(K_Z + m.o);
      if (!blob) { z = ''; blob = await fileAt(rec.path); }
    } catch (e) {
      withdraw(m.o);
      reply(from, { t: 'pull-no', o: m.o, why: rec.name + ' is no longer in the folder' });
      return;
    }
    var J = L.send({ inst: from, name: String(m.n || 'Device').slice(0, 40) },
      [{ blob: blob, name: D.wireName(rec.name, z), mime: z ? 'application/gzip' : rec.mime, z: z, ot: rec.mime }],
      { onUpdate: function (j) { onHostJob(m.o, j); } });
    H.jobs[m.o] = J;
    reply(from, { t: 'pull-ok', o: m.o, x: J.x });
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
    H.cfg = null; H.seen = {}; H.offers = {}; H.jobs = {};
    await idb().remove(K_CFG).catch(function () {});
    await idb().remove(K_SEEN).catch(function () {});
    await idb().remove(K_OFFERS).catch(function () {});
    setState(supported() ? 'setup' : 'unsupported');
  }

  // =====================================================================================================
  // ANY DEVICE: the offers, Accept, Dismiss
  // =====================================================================================================
  var W = { fns: [], dropRef: null, dropFn: null, hostRef: null, hostFn: null, hosts: {}, offers: [], gen: 0, refresh: 0 };
  var pulls = {};   // offer id → { state: 'asking' | 'coming' | 'done' | 'error', x, err, t, timer }
  function loadChoices() { try { var c = JSON.parse(Cade.store.get(CHOICES_KEY) || 'null'); return c && typeof c === 'object' ? c : {}; } catch (e) { return {}; } }
  function saveChoices(c) { try { Cade.store.set(CHOICES_KEY, JSON.stringify(D.pruneChoices(c, now()))); } catch (e) {} }
  function choose(id) { var c = loadChoices(); c[id] = now(); saveChoices(c); }

  function view() {
    var t = snow(), my = me();
    var list = D.visible(W.offers, loadChoices(), my.id, t).map(function (o) {
      var h = W.hosts[o.did];
      return Object.assign({}, o, { online: !!(h && t - h.at < DC.HOST_ONLINE), left: D.leftMs(o.at, t), pull: pulls[o.id] || null, wire: D.wireSize(o) });
    });
    return { offers: list, sync: Cade.cloud.configured() };
  }
  function notify() { var v = view(); W.fns.slice().forEach(function (fn) { try { fn(v); } catch (e) { console.error(e); } }); }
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
  var cache = {};   // id + sealed text → unsealed offer (offers don't change once up)
  function onOffers(v, g) {
    var t = snow(), ids = Object.keys(v);
    Promise.all(ids.map(function (id) {
      var node = v[id];
      if (!node || typeof node.s !== 'string') return null;
      // time's up: any device may clear it (same owner); the host does too
      if (D.expired(+node.at, t)) { if (W.dropRef) W.dropRef.child(id).remove().catch(function () {}); return null; }
      var key = id + ':' + node.s;
      if (cache[key]) return cache[key];
      return Cade.cloud.unseal(node.s).then(function (o) { var of = D.validOffer(id, node, o, K.safeName, K.safeMime); if (of) cache[key] = of; return of; }, function () { return null; });
    })).then(function (list) {
      if (g !== W.gen) return;
      W.offers = list.filter(Boolean);
      var live = {};
      W.offers.forEach(function (o) { live[o.id + ':'] = 1; });
      Object.keys(cache).forEach(function (k) { if (!live[k.split(':')[0] + ':']) delete cache[k]; });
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

  function setPull(id, p) {
    var old = pulls[id];
    if (old && old.timer && old.timer !== p.timer) clearTimeout(old.timer);
    pulls[id] = p;
    notify();
  }
  function endPull(id) { var p = pulls[id]; if (p && p.asking) { p.asking = false; sigOff(); } }
  // Ask the folder's device for this offer. → '' when asked, else why it can't be.
  function accept(id) {
    var of = W.offers.filter(function (o) { return o.id === id; })[0];
    if (!of) return 'That file is no longer offered';
    var rs = window.__cadeBeamRecv ? window.__cadeBeamRecv.status() : null;
    if (!rs || !rs.enabled) return 'Turn on “Receive files from my other devices” in Settings to accept files here';
    if (!rs.online) return 'This device isn’t ready to receive yet — try again in a moment';
    var h = W.hosts[of.did];
    if (!h || snow() - h.at >= DC.HOST_ONLINE) return of.host + ' is offline — open txt there and try again';
    var p = pulls[id];
    if (p && (p.state === 'asking' || p.state === 'coming')) return '';
    endPull(id);
    sigOn();
    var timer = setTimeout(function () {
      var q = pulls[id];
      if (q && q.state === 'asking') { endPull(id); setPull(id, { state: 'error', err: 'No answer from ' + of.host + ' — is txt open there?', t: now() }); }
    }, DC.PULL_WAIT);
    setPull(id, { state: 'asking', asking: true, t: now(), timer: timer, host: of.host });
    var d = me();
    L.sendSig(h.inst + '~d', { t: 'pull', o: id, n: d.name, k: d.kind }).catch(function () {
      endPull(id); setPull(id, { state: 'error', err: 'Couldn’t reach the cloud (offline?)', t: now() });
    });
    return '';
  }
  function onPullAnswer(from, m) {
    var p = pulls[m.o];
    if (!p || p.state !== 'asking') return;
    endPull(m.o);
    if (m.t === 'pull-no') { setPull(m.o, { state: 'error', err: String(m.why || 'Not available').slice(0, 200), t: now() }); return; }
    if (typeof m.x !== 'string') return;
    setPull(m.o, { state: 'coming', x: m.x, t: now(), host: p.host });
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
    Object.keys(pulls).forEach(function (id) {
      var p = pulls[id];
      if (p.state !== 'coming' || p.x !== J.x) return;
      if (!J.over) { if (p.pct !== Math.floor((J.prog && J.prog.pct) || 0)) { p.pct = Math.floor((J.prog && J.prog.pct) || 0); notify(); } return; }
      if (J.state === 'done') { choose(id); setPull(id, { state: 'done', t: now() }); }
      else setPull(id, { state: 'error', err: J.err || 'The transfer stopped', t: now() });
    });
  }
  function dismiss(id) { choose(id); var p = pulls[id]; if (p) { endPull(id); if (p.timer) clearTimeout(p.timer); delete pulls[id]; } notify(); }

  // ---- shared markup: an offer row (beam.css styles it) ------------------------------------------------
  function esc(s) { return Cade.escapeHtml(String(s == null ? '' : s)); }
  function offerRow(o) {
    var p = o.pull, sub = K.fmtBytes(o.size);
    if (o.z) sub += ' · zipped to ' + K.fmtBytes(o.zs);
    sub += ' · from ' + o.host + (o.folder ? ' › ' + o.folder : '') + ' · ' + D.fmtLeft(o.left);
    var act, cls = '';
    if (p && p.state === 'asking') { act = '<span class="beam-of-st">Asking…</span>'; cls = ' busy'; }
    else if (p && p.state === 'coming') { act = '<span class="beam-of-st">Coming' + (p.pct ? ' · ' + p.pct + '%' : '') + '</span>'; cls = ' busy'; }
    else act = '<button type="button" class="beam-of-go" data-act="of-accept"' + (o.online ? '' : ' title="' + esc(o.host) + ' is offline"') + '>Accept</button>';
    var note = p && p.state === 'error' ? '<small class="beam-of-err">' + esc(p.err) + '</small>'
      : !o.online ? '<small class="beam-of-off">' + esc(o.host) + ' is offline</small>'
      : o.wire > K.C.RELAY_MAX ? '<small class="beam-of-off">Big file: needs both devices on the same network</small>' : '';
    return '<li class="beam-of' + cls + (o.online ? '' : ' off') + '" data-of="' + esc(o.id) + '">' +
      '<span class="beam-ic" aria-hidden="true">' + (K.isImage(o.mime, o.name) ? '🖼' : o.z ? '🗜' : '📄') + '</span>' +
      '<span class="beam-cf-n"><b>' + esc(o.name) + '</b><small>' + esc(sub) + '</small>' + note + '</span>' +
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

  window.__cadeBeamDrop = {
    supported: supported, load: load, status: hostStatus, subscribe: function (fn) { H.subs.push(fn); return function () { H.subs = H.subs.filter(function (f) { return f !== fn; }); }; },
    start: start, stop: stop, link: link, reconnect: reconnect, unlink: unlink, withdraw: function (id) { withdraw(id); },
    syncNow: function () { if (canScan()) { if (H.busy) H.again = true; else kick(0); } },
    watch: watch, accept: accept, dismiss: dismiss, offerRow: offerRow, onOfferClick: onOfferClick,
    _H: H
  };
})();
