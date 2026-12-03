/* Beam drive — share a folder on this computer as a drive your other devices
 * (same Sync) can browse: every file's name, size and times go into the cloud
 * (sealed with the Sync key, like everything else), so any device can list the
 * drive at any time, Beam any file in it over, or Beam its own files to it —
 * the drive's computer writes them into the folder (unpacked first when they
 * came gzipped). Needs beam-core.js, beam-link.js, beam-drop-core.js and
 * beam-drop.js (its toolkit) loaded first; one instance per page
 * (window.__cadeBeamDrive), used by the Beam widget (the Drive tab) and
 * beam-recv.js (which keeps a drive shared while the widget is closed).
 *
 * HOST (desktop Chrome / Edge — File System Access API, read and write):
 *   - link() (inside a click) picks the folder. Its files (subfolders too, 8
 *     deep; no dot folders or temp files; at most 5,000) are listed like the
 *     Beam folder's — on a FileSystemObserver's word, else every few seconds
 *     while visible — and the index in the cloud follows: an entry per file,
 *     keyed by a hash of its path, written once its size and modified time
 *     hold still (its fingerprint changes when it does), deleted when it goes.
 *   - A pull for a file over 100 MB that isn't already compressed is gzipped
 *     first when that gets it under 100 MB (the asking device sees "compressing
 *     there"), and the compressed copy is kept a day for the next one.
 *   - An upload is a beam to <hostInst>~d whose offer says which folder
 *     (dm {w: 'drive', dir}); the file is written there under a free name, and
 *     the sender is told where it went (put-done) or why not (put-err).
 *   - One tab per browser shares the drive (a Web Lock); it keeps going while
 *     hidden.
 *
 * ANY DEVICE: watch(fn) → the drives on this account (not this device's own)
 *   with their files and whether their computer is online; get(did, key)
 *   asks for a file (it arrives in this device's Inbox through beam-recv.js);
 *   put(did, dir, files) beams files into a folder of the drive.
 *
 * Cloud layout (kind "bm"):
 *   vd/<did>/m          {s: sealed {fo folder, n hostName, k kind, c files, b bytes}, at}   the drive (stays while it's shared)
 *   vd/<did>/on         {s: sealed {i hostInst}, at}                                      while its page is open
 *   vd/<did>/f/<key>    {s: sealed {p path, s size, m mtime, t mime, h fingerprint}, at}  one per file
 * Local (Cade.idbStore): beamdrive:cfg {handle, folderName, at}, beamdrive:files {key: {p, s, m, t, h}},
 *   beamdrive:zl {fingerprint: at} + beamdrive:z:<fingerprint> (compressed copies). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade || window.__cadeBeamDrive) return;
  var Cade = window.Cade, K = window.__cadeBeamCore, L = window.__cadeBeamLink, D = window.__cadeBeamDropCore, DROP = window.__cadeBeamDrop;
  if (!K || !L || !D || !DROP || !DROP.kit) { console.error('beam-drive: load beam-core.js, beam-link.js, beam-drop-core.js and beam-drop.js first'); return; }
  var X = DROP.kit, DC = D.C, KIND = 'bm', LOCK_NAME = 'cade-beam-drive';
  var K_CFG = 'beamdrive:cfg', K_FILES = 'beamdrive:files', K_ZL = 'beamdrive:zl', K_Z = 'beamdrive:z:';
  var BATCH = 400;          // index entries per cloud write
  var PUT_WAIT = 60000;     // a sent upload not confirmed by then is shown as sent (not as placed)

  function idb() { return Cade.idbStore; }
  function now() { return Date.now(); }
  function snow() { return Cade.cloud.serverNow(); }
  function me() { return Cade.cloud.device; }
  function ref(sub) { return Cade.cloud.ref(KIND, sub); }
  function errMsg(e) { return (e && (e.message || e.name)) || String(e); }

  // =====================================================================================================
  // HOST
  // =====================================================================================================
  var V = {
    cfg: null, files: {}, pend: {}, loaded: null, state: 'off', note: '', owners: {}, running: false,
    timer: 0, touchT: 0, pruneT: 0, busy: false, again: false, observer: null, observing: false, lock: null, sig: false,
    onRef: null, subs: [], lastScan: 0, err: '', publishing: false, packs: {}, jobs: {}, puts: {}, log: []
  };
  function counts() {
    var c = 0, b = 0;
    Object.keys(V.files).forEach(function (k) { c++; b += V.files[k].s || 0; });
    return { files: c, bytes: b };
  }
  function hostStatus() {
    var n = counts(), jobs = [];
    Object.keys(V.jobs).forEach(function (x) { var J = V.jobs[x]; jobs.push({ name: J.man.files[0].n, to: J.peer, pct: J.prog ? J.prog.pct : 0, state: J.state }); });
    Object.keys(V.puts).forEach(function (x) { var P = V.puts[x]; if (P.J && !P.J.over) jobs.push({ name: P.J.man.files[0].n, from: P.J.peer, pct: P.J.prog ? P.J.prog.pct : 0, state: 'receiving' }); });
    return {
      supported: X.supported(), state: V.state, note: V.note, err: V.err, configured: !!V.cfg, folder: V.cfg ? V.cfg.folderName : '',
      files: n.files, bytes: n.bytes, waiting: Object.keys(V.pend).length, publishing: V.publishing, lastScan: V.lastScan,
      observing: !!V.observer, sync: Cade.cloud.configured(), jobs: jobs, log: V.log.slice(-8), packing: Object.keys(V.packs).length
    };
  }
  var emitT = 0;
  function emit() {
    if (emitT) return;
    emitT = setTimeout(function () {
      emitT = 0;
      var s = hostStatus();
      V.subs.slice().forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } });
    }, 0);
  }
  function setState(s, note) { if (V.state !== s || V.note !== (note || '')) { V.state = s; V.note = note || ''; emit(); } }
  function note(msg) { V.log.push({ t: now(), m: msg }); if (V.log.length > 20) V.log.shift(); emit(); }

  function load() {
    if (!V.loaded) {
      V.loaded = Promise.all([idb().get(K_CFG), idb().get(K_FILES)]).then(function (r) {
        var c = r[0];
        V.cfg = c && c.handle && typeof c.handle.values === 'function' ? c : null;
        V.files = r[1] && typeof r[1] === 'object' ? r[1] : {};
        if (!X.supported()) setState('unsupported'); else if (!V.cfg) setState('setup'); else setState('off');
        return hostStatus();
      }, function (e) { V.loaded = null; throw e; });
    }
    return V.loaded;
  }
  function saveFiles() { return idb().set(K_FILES, V.files).catch(function () {}); }
  function pub() { var p = {}; Object.keys(V.files).forEach(function (k) { p[k] = V.files[k].h; }); return p; }

  // ---- lifecycle: owners are the plugin (beam-recv) and the widget ----------------------------
  async function start(owner) {
    V.owners[owner || 'plugin'] = 1;
    await load();
    if (V.running || !V.cfg || !X.supported()) return hostStatus();
    if (!Cade.cloud.configured()) { setState('nosync'); return hostStatus(); }
    V.running = true;
    setState('starting');
    V.lock = X.takeLock(LOCK_NAME, function () { if (V.running) setState('waiting', 'The drive is shared from another tab of this browser.'); });
    var got = await V.lock.ready;
    if (!V.running) return hostStatus();
    if (!got) { V.running = false; setState('error', 'Couldn’t take the drive lock'); return hostStatus(); }
    document.addEventListener('visibilitychange', onVis);
    if (!(await X.permitted(V.cfg.handle, false, 'readwrite'))) { if (V.running) setState('permission'); return hostStatus(); }
    if (V.running) begin();
    return hostStatus();
  }
  function stop(owner) {
    if (owner) delete V.owners[owner];
    if (owner && Object.keys(V.owners).length) return;
    halt();
    if (V.loaded) setState(!X.supported() ? 'unsupported' : V.cfg ? 'off' : 'setup');
  }
  function halt() {
    V.running = false;
    clearTimeout(V.timer); V.timer = 0;
    clearInterval(V.touchT); V.touchT = 0;
    clearInterval(V.pruneT); V.pruneT = 0;
    stopObserver();
    document.removeEventListener('visibilitychange', onVis);
    if (V.sig) { V.sig = false; X.sigOff(); }
    if (V.onRef) { var r = V.onRef; V.onRef = null; try { r.onDisconnect().cancel(); } catch (e) {} r.remove().catch(function () {}); }
    if (V.lock) { V.lock.drop(); V.lock = null; }
  }
  function begin() {
    setState('running');
    V.err = '';
    if (!V.sig) { V.sig = true; X.sigOn(); }
    present();
    clearInterval(V.touchT);
    V.touchT = setInterval(function () { if (V.onRef) V.onRef.child('at').set(Cade.cloud.TIMESTAMP).catch(function () {}); }, 60000);
    clearInterval(V.pruneT);
    V.pruneT = setInterval(prunePacks, 3600000);
    prunePacks();
    writeMeta();
    startObserver();
    kick(0);
  }
  function present() {
    var d = me();
    ref('vd/' + d.id + '/on').then(function (r) {
      if (!r || !V.running) return;
      V.onRef = r;
      return Cade.cloud.seal({ i: d.inst }).then(function (s) {
        try { r.onDisconnect().remove(); } catch (e) {}
        return r.set({ s: s, at: Cade.cloud.TIMESTAMP });
      });
    }).catch(function () {});
  }
  function writeMeta() {
    var d = me(), n = counts();
    return ref('vd/' + d.id + '/m').then(function (r) {
      if (!r || !V.cfg) return;
      return Cade.cloud.seal({ fo: V.cfg.folderName, n: d.name, k: d.kind, c: n.files, b: n.bytes }).then(function (s) { return r.set({ s: s, at: Cade.cloud.TIMESTAMP }); });
    }).catch(function () {});
  }

  // ---- the loop ---------------------------------------------------------------------------------
  function canScan() { return V.running && V.state === 'running' && !!V.cfg; }
  function kick(ms) { if (!canScan()) return; clearTimeout(V.timer); V.timer = setTimeout(tick, Math.max(0, ms || 0)); }
  function schedule() {
    clearTimeout(V.timer); V.timer = 0;
    if (!canScan()) return;
    var settling = Object.keys(V.pend).length > 0;
    if (document.visibilityState === 'hidden' && !settling) { if (!V.observer) return; kick(DC.POLL_OBSERVED * 2); return; }
    kick(settling ? Math.max(800, DC.SETTLE) : V.observer ? DC.POLL_OBSERVED : DC.POLL);
  }
  function tick() {
    V.timer = 0;
    if (!canScan()) return;
    if (V.busy) { V.again = true; return; }
    V.busy = true;
    pass().catch(function (e) {
      var m = errMsg(e);
      if (/NotAllowed|permission/i.test(m)) setState('permission');
      else if (/NotFound/i.test(m)) setState('error', 'The folder “' + (V.cfg && V.cfg.folderName) + '” is gone — share it again');
      else { V.err = m; emit(); }
    }).then(function () {
      V.busy = false;
      V.lastScan = now();
      emit();
      if (V.again) { V.again = false; kick(50); } else schedule();
    });
  }
  async function pass() {
    var listing = await X.scan(V.cfg.handle, DC.DRIVE_DEPTH, DC.DRIVE_MAX);
    var d = D.indexDiff(pub(), V.pend, listing, now());
    V.pend = d.pend;
    if (d.put.length || d.del.length) await publish(d.put, d.del);
  }
  // Write index changes to the cloud in batches, then remember them.
  async function publish(put, del) {
    var root = await ref('vd/' + me().id);
    if (!root) throw new Error('Sync is not set up');
    V.publishing = true; emit();
    try {
      var all = put.map(function (e) { return { k: e.key, e: e }; }).concat(del.map(function (k) { return { k: k, e: null }; }));
      for (var i = 0; i < all.length; i += BATCH) {
        var part = all.slice(i, i + BATCH), upd = {};
        var sealed = await Promise.all(part.map(function (x) {
          return x.e ? Cade.cloud.seal({ p: x.e.path, s: x.e.size, m: x.e.mtime, t: x.e.mime, h: x.e.fp }) : Promise.resolve(null);
        }));
        part.forEach(function (x, j) { upd['f/' + x.k] = x.e ? { s: sealed[j], at: Cade.cloud.TIMESTAMP } : null; });
        if (!V.running) return;
        if (typeof root.update === 'function') await root.update(upd);
        else await Promise.all(Object.keys(upd).map(function (p) { return upd[p] ? root.child(p).set(upd[p]) : root.child(p).remove(); }));
        part.forEach(function (x) {
          if (x.e) V.files[x.k] = { p: x.e.path, s: x.e.size, m: x.e.mtime, t: x.e.mime, h: x.e.fp };
          else delete V.files[x.k];
        });
      }
      await saveFiles();
      await writeMeta();
    } finally { V.publishing = false; emit(); }
  }
  function onVis() { if (document.visibilityState !== 'hidden' && canScan()) kick(150); }
  function startObserver() {
    if (V.observer || V.observing || typeof window.FileSystemObserver !== 'function' || !V.cfg) return;
    V.observing = true;
    try {
      var ob = new window.FileSystemObserver(function () { if (V.busy) V.again = true; else kick(300); });
      ob.observe(V.cfg.handle, { recursive: true }).then(function () {
        if (!V.running) { try { ob.disconnect(); } catch (e) {} V.observing = false; return; }
        V.observer = ob; emit(); schedule();
      }, function () { try { ob.disconnect(); } catch (e) {} V.observing = false; });
    } catch (e) { V.observing = false; }
  }
  function stopObserver() { if (V.observer) try { V.observer.disconnect(); } catch (e) {} V.observer = null; V.observing = false; }

  // ---- compressed copies of big files (kept a day) ------------------------------------------------------
  async function packList() { var l = await idb().get(K_ZL).catch(function () { return null; }); return l && typeof l === 'object' ? l : {}; }
  async function prunePacks() {
    var l = await packList(), live = {}, t = now(), changed = false;
    Object.keys(V.files).forEach(function (k) { live[V.files[k].h] = 1; });
    for (var fp in l) {
      if (!live[fp] || t - l[fp] > DC.PACK_KEEP) { delete l[fp]; changed = true; await idb().remove(K_Z + fp).catch(function () {}); }
    }
    if (changed) await idb().set(K_ZL, l).catch(function () {});
  }
  // The compressed copy for this version of the file, made once (pulls waiting meanwhile hear how far it got).
  // → Blob or null (not worth it / not under BIG).
  function packFor(fp, f, entry, tell) {
    var P = V.packs[fp];
    if (P) { P.tell.push(tell); return P.p; }
    P = V.packs[fp] = { tell: [tell], p: null };
    emit();
    P.p = (async function () {
      var l = await packList();
      if (l[fp]) { var have = await idb().get(K_Z + fp).catch(function () { return null; }); if (have) return have; }
      var out = await X.pack(f, entry.name, entry.mime, function (pct) { P.tell.forEach(function (fn) { fn(pct); }); }, function () { return !V.running; });
      if (out) { l = await packList(); l[fp] = now(); await idb().set(K_Z + fp, out); await idb().set(K_ZL, l); }
      return out;
    })().finally(function () { delete V.packs[fp]; emit(); });
    return P.p;
  }

  // ---- a pull: send one file of the drive ----------------------------------------------------------------
  async function drivePull(from, m) {
    var ent = V.running && V.state === 'running' ? V.files[m.o] : null;
    if (!ent) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: ent === undefined && V.running ? 'That file is no longer in the drive' : 'The drive isn’t shared right now' }); return; }
    var f, name = ent.p.split('/').pop();
    try { f = await X.fileAt(V.cfg.handle, ent.p); }
    catch (e) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: name + ' is no longer in the drive' }); kick(100); return; }
    var fp = D.fingerprint(ent.p, f.size, f.lastModified), blob = f, z = '';
    if (f.size > DC.BIG) {
      var lastT = 0;
      var packed = await packFor(fp, f, { name: name, mime: ent.t }, function (pct) {
        var t = now();
        if (lastT && t - lastT < 1000 && pct < 100) return;   // the first one goes straight away
        lastT = t;
        X.reply(from, { t: 'pull-prep', w: 'drive', o: m.o, pct: pct });
      });
      if (packed) { blob = packed; z = 'gzip'; }
    }
    if (!V.running) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: 'The drive stopped' }); return; }
    var J = L.send({ inst: from, name: String(m.n || 'Device').slice(0, 40) },
      [{ blob: blob, name: D.wireName(name, z), mime: z ? 'application/gzip' : ent.t, z: z, ot: ent.t }],
      { onUpdate: onJob });
    V.jobs[J.x] = J;
    X.reply(from, { t: 'pull-ok', w: 'drive', o: m.o, x: J.x });
    emit();
  }
  function onJob(J) {
    if (J.over) { delete V.jobs[J.x]; emit(); return; }
    var t = now();
    if (J.state === J._dvSt && t - (J._dvT || 0) < 1000) return;
    J._dvSt = J.state; J._dvT = t;
    emit();
  }

  // ---- an upload: a beam into a folder of the drive ---------------------------------------------------------
  function refuse(from, m, why) { if (typeof m.x === 'string') L.sendSig(from + '~s', { t: 'cancel', x: m.x, why: why }).catch(function () {}); }
  function onPut(from, m) {
    var dm = m.dm;
    if (!dm || dm.w !== 'drive') { refuse(from, m, 'Not a drive upload'); return; }
    if (!canScan()) { refuse(from, m, 'The drive isn’t shared right now' + (V.state === 'permission' ? ' (it needs the folder allowed again)' : '')); return; }
    var dir = D.safeDir(dm.dir, K.safeName);
    var J = L.receive(from, m, {
      box: me().inst + '~d',
      onUpdate: function (j) { onJob2(j); },
      onFile: function (j, i) { place(j, i, dir, from); },
      onEnd: function (j) { var P = V.puts[j.x]; if (P) P.over = true; setTimeout(function () { delete V.puts[j.x]; emit(); }, 120000); emit(); }
    });
    if (!J) { refuse(from, m, 'That upload didn’t make sense'); return; }
    V.puts[J.x] = { J: J, dir: dir, from: from };
    emit();
  }
  function onJob2(J) { var t = now(); if (!J.over && t - (J._dvT || 0) < 1000) return; J._dvT = t; emit(); }
  async function place(J, i, dir, from) {
    var F = J.files[i], blob = F.blob, name = F.n;
    try {
      if (F.z === 'gzip') {
        var b = await L.gunzip(blob, F.ot || '');
        if (b) { blob = b; name = D.unwireName(name); }
      }
      name = K.safeName(name);
      var segs = dir ? dir.split('/') : [];
      var d = await X.dirAt(V.cfg.handle, segs, true);
      var taken = {};
      for await (var entry of d.values()) taken[entry.name.toLowerCase()] = 1;
      name = D.freeName(name, function (low) { return !!taken[low]; });
      var fh = await d.getFileHandle(name, { create: true });
      var w = await fh.createWritable();
      try { await w.write(blob); await w.close(); }
      catch (e) { try { await w.abort(); } catch (e2) {} throw e; }
      var path = segs.concat([name]).join('/');
      F.blob = null;
      X.reply(from, { t: 'put-done', x: J.x, i: i, p: path });
      note('Saved ' + path + ' from ' + J.peer);
      try { Cade.showToast('💽 ' + J.peer + ' put ' + name + ' in “' + V.cfg.folderName + (dir ? '/' + dir : '') + '”', 'success', 3000); } catch (e) {}
      kick(200);
    } catch (e) {
      X.reply(from, { t: 'put-err', x: J.x, i: i, why: 'Couldn’t write ' + name + ': ' + errMsg(e) });
      note('Couldn’t save ' + name + ': ' + errMsg(e));
      if (/NotAllowed|permission/i.test(errMsg(e))) setState('permission');
    }
  }

  // ---- panel actions --------------------------------------------------------------------------------------
  // Must be called straight from a click (the picker needs the gesture).
  async function link() {
    if (!X.supported()) throw new Error('Sharing a folder as a drive works in desktop Chrome or Edge');
    var handle = await window.showDirectoryPicker({ id: 'cade-beam-drive', mode: 'readwrite', startIn: 'documents' });
    if (!(await X.permitted(handle, true, 'readwrite'))) throw new Error('A drive needs permission to read and write that folder');
    await load();
    halt();
    await clearCloud();
    V.cfg = { v: 1, handle: handle, folderName: handle.name, at: now() };
    V.files = {}; V.pend = {};
    await idb().set(K_CFG, V.cfg);
    await saveFiles();
    setState('off');
    if (Object.keys(V.owners).length) await start(Object.keys(V.owners)[0]);
    return { name: handle.name };
  }
  async function clearCloud() { try { var r = await ref('vd/' + me().id); if (r) await r.remove(); } catch (e) {} }
  async function reconnect() {
    await load();
    if (!V.cfg) return false;
    var ok = await X.permitted(V.cfg.handle, true, 'readwrite');
    if (ok && V.running && (V.state === 'permission' || V.state === 'error')) begin();
    return ok;
  }
  async function unlink() {
    await load();
    halt();
    await clearCloud();
    var l = await packList();
    for (var fp in l) await idb().remove(K_Z + fp).catch(function () {});
    await idb().remove(K_ZL).catch(function () {});
    V.cfg = null; V.files = {}; V.pend = {}; V.jobs = {}; V.puts = {};
    await idb().remove(K_CFG).catch(function () {});
    await idb().remove(K_FILES).catch(function () {});
    setState(X.supported() ? 'setup' : 'unsupported');
  }
  // Check the folder now (and write the whole index again: repairs a cloud copy that lost entries).
  function syncNow(full) {
    if (!canScan()) return;
    if (full) { V.files = {}; V.pend = {}; }
    if (V.busy) V.again = true; else kick(0);
  }

  // =====================================================================================================
  // ANY DEVICE: browse, get, put
  // =====================================================================================================
  var W = { fns: [], ref: null, fn: null, gen: 0, drives: [], refresh: 0, cache: {} };
  var ups = [], upSeq = 0, upBusy = false, upSig = false;   // uploads, in order

  function view() {
    var t = snow(), my = me();
    var drives = W.drives.filter(function (d) { return d.did !== my.id; }).map(function (d) {
      return Object.assign({}, d, { online: !!(d.inst && t - d.onAt < DC.HOST_ONLINE) });
    });
    return { drives: drives, uploads: ups.map(upView), sync: Cade.cloud.configured() };
  }
  function upView(u) { return { id: u.id, name: u.name, size: u.size, dir: u.dir, did: u.did, state: u.state, pct: u.pct, err: u.err, path: u.path, packed: u.zs || 0 }; }
  function notify() { if (!W.fns.length) return; var v = view(); W.fns.slice().forEach(function (fn) { try { fn(v); } catch (e) { console.error(e); } }); }
  X.onPulls(notify);
  // fn({ drives, uploads, sync }) now and on every change; returns an unsubscribe.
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
    ref('vd').then(function (r) {
      if (!r || g !== W.gen) return;
      W.ref = r;
      W.fn = r.on('value', function (snap) { onDrives(snap.val() || {}, g); });
    }).catch(function () {});
    W.refresh = setInterval(notify, 60000);   // a computer going quiet doesn't say so
  }
  function watchOff() {
    W.gen++;
    if (W.ref && W.fn) try { W.ref.off('value', W.fn); } catch (e) {}
    W.ref = W.fn = null;
    clearInterval(W.refresh); W.refresh = 0;
  }
  // Unsealing is the cost: each sealed text is opened once.
  function open(key, sealed) {
    var c = W.cache[key];
    if (c && c.s === sealed) return Promise.resolve(c.v);
    return Cade.cloud.unseal(sealed).then(function (v) { W.cache[key] = { s: sealed, v: v }; return v; }, function () { return null; });
  }
  function onDrives(v, g) {
    var used = {};
    Promise.all(Object.keys(v).map(function (did) {
      var node = v[did] || {};
      if (!node.m || typeof node.m.s !== 'string') return null;
      used[did + '/m'] = 1;
      var jobs = [open(did + '/m', node.m.s)];
      if (node.on && typeof node.on.s === 'string') { used[did + '/on'] = 1; jobs.push(open(did + '/on', node.on.s)); } else jobs.push(Promise.resolve(null));
      var keys = Object.keys(node.f || {}).filter(function (k) { return node.f[k] && typeof node.f[k].s === 'string'; });
      keys.forEach(function (k) { used[did + '/f/' + k] = 1; });
      jobs.push(Promise.all(keys.map(function (k) { return open(did + '/f/' + k, node.f[k].s).then(function (b) { return D.validEntry(k, b, K.safeName, K.safeMime); }); })));
      return Promise.all(jobs).then(function (r) {
        var m = r[0];
        if (!m) return null;
        var files = r[2].filter(Boolean), bytes = 0;
        files.forEach(function (e) { bytes += e.size; });
        return { did: did, folder: String(m.fo || 'Drive').slice(0, 80), host: String(m.n || 'Device').slice(0, 40), kind: m.k === 'phone' || m.k === 'tablet' ? m.k : 'desktop',
          inst: r[1] && typeof r[1].i === 'string' ? r[1].i : '', onAt: node.on ? +node.on.at || 0 : 0, files: files, count: files.length, bytes: bytes, at: +node.m.at || 0 };
      });
    })).then(function (list) {
      if (g !== W.gen) return;
      Object.keys(W.cache).forEach(function (k) { if (!used[k]) delete W.cache[k]; });
      W.drives = list.filter(Boolean).sort(function (a, b) { return a.host.localeCompare(b.host); });
      notify();
    });
  }
  function drive(did) { return W.drives.filter(function (d) { return d.did === did; })[0] || null; }
  function hostOf(dv) { return dv && dv.inst && snow() - dv.onAt < DC.HOST_ONLINE ? { inst: dv.inst, name: dv.host } : null; }
  // Beam a file of a drive to this device. → '' when asked, else why it can't be.
  function get(did, key) {
    var dv = drive(did);
    if (!dv) return 'That drive is gone';
    if (!dv.files.some(function (e) { return e.key === key; })) return 'That file is no longer in the drive';
    var h = hostOf(dv);
    if (!h) return dv.host + ' is offline — open txt there and try again';
    return X.requestPull('drive', key, h);
  }
  function pullOf(key) { return X.pullOf('drive', key); }
  function forget(key) { X.forgetPull('drive', key); }

  // ---- uploads: one at a time (compress if it's worth it, then beam) ----------------------------------
  // files: File[] → '' when queued, else why not.
  function put(did, dir, files) {
    var dv = drive(did);
    if (!dv) return 'That drive is gone';
    if (!hostOf(dv)) return dv.host + ' is offline — open txt there and try again';
    files = Array.prototype.slice.call(files || []).filter(Boolean);
    if (!files.length) return '';
    dir = D.safeDir(dir, K.safeName);
    files.forEach(function (f) {
      ups.unshift({ id: ++upSeq, file: f, name: K.safeName(f.name || 'file'), size: f.size, mime: K.safeMime(f.type), dir: dir, did: did, state: 'queued', pct: 0, err: '', path: '', J: null, t: now() });
    });
    if (ups.length > 60) ups = ups.filter(function (u, i) { return i < 60 || !(u.state === 'placed' || u.state === 'sent' || u.state === 'error'); });
    notify();
    nextUp();
    return '';
  }
  function upSigOn() { if (!upSig) { upSig = true; X.sigOn(); } }
  function upSigOff() {
    if (upSig && !ups.some(function (u) { return u.state === 'queued' || u.state === 'packing' || u.state === 'sending' || u.state === 'placing'; })) { upSig = false; X.sigOff(); }
  }
  function nextUp() {
    if (upBusy) return;
    var u = ups.slice().reverse().filter(function (x) { return x.state === 'queued'; })[0];
    if (!u) { upSigOff(); return; }
    upBusy = true;
    upSigOn();
    sendUp(u).catch(function (e) { u.state = 'error'; u.err = errMsg(e); }).then(function () { upBusy = false; notify(); nextUp(); });
  }
  async function sendUp(u) {
    var dv = drive(u.did), h = hostOf(dv);
    if (!h) { u.state = 'error'; u.err = (dv ? dv.host : 'The drive') + ' went offline'; return; }
    var blob = u.file, z = '';
    if (u.size > DC.BIG) {
      u.state = 'packing'; notify();
      var packed = await X.pack(u.file, u.name, u.mime, function (pct) { u.pct = pct; notify(); }, function () { return u.state === 'cancelled'; });
      if (u.state === 'cancelled') return;
      if (packed) { blob = packed; z = 'gzip'; u.zs = packed.size; }
    }
    u.state = 'sending'; u.pct = 0; notify();
    await new Promise(function (resolve) {
      u.J = L.send({ inst: h.inst + '~d', name: h.name }, [{ blob: blob, name: D.wireName(u.name, z), mime: z ? 'application/gzip' : u.mime, z: z, ot: u.mime }], {
        meta: { w: 'drive', dir: u.dir },
        onUpdate: function (J) {
          if (!J.over) { var pct = Math.floor((J.prog && J.prog.pct) || 0); if (u.state === 'sending' && pct !== u.pct) { u.pct = pct; notify(); } return; }
          // a small file can be placed (put-done) before the beam itself reports done: keep 'placed'
          if (u.state === 'sending') {
            if (J.state === 'done') {
              u.state = 'placing'; u.pct = 100;
              u.timer = setTimeout(function () { if (u.state === 'placing') { u.state = 'sent'; notify(); upSigOff(); } }, PUT_WAIT);
            } else { u.state = J.state === 'cancelled' && !J.err ? 'cancelled' : 'error'; u.err = J.err || ''; }
          }
          u.file = null;
          notify();
          resolve();
        }
      });
    });
  }
  function onPutAnswer(from, m) {
    var u = ups.filter(function (x) { return x.J && x.J.x === m.x; })[0];
    if (!u || (u.state !== 'placing' && u.state !== 'sending')) return;
    clearTimeout(u.timer);
    if (m.t === 'put-done') { u.state = 'placed'; u.path = String(m.p || '').slice(0, 400); }
    else { u.state = 'error'; u.err = String(m.why || 'The drive couldn’t save it').slice(0, 200); }
    notify();
    upSigOff();
  }
  function cancelUp(id) {
    var u = ups.filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    if (u.state === 'sending' && u.J) u.J.cancel();
    else if (u.state === 'queued' || u.state === 'packing') { u.state = 'cancelled'; u.file = null; }
    notify();
  }
  function clearUps() { ups = ups.filter(function (u) { return u.state === 'queued' || u.state === 'packing' || u.state === 'sending' || u.state === 'placing'; }); notify(); }

  X.route('drivePull', drivePull);
  X.route('put', onPut);
  X.route('put-done', onPutAnswer);
  X.route('put-err', onPutAnswer);

  window.__cadeBeamDrive = {
    supported: X.supported, load: load, status: hostStatus, subscribe: function (fn) { V.subs.push(fn); return function () { V.subs = V.subs.filter(function (f) { return f !== fn; }); }; },
    start: start, stop: stop, link: link, reconnect: reconnect, unlink: unlink, syncNow: syncNow,
    watch: watch, get: get, pullOf: pullOf, forget: forget, put: put, cancelUpload: cancelUp, clearUploads: clearUps,
    _V: V
  };
})();
