/* Beam drive — share a folder on this computer as a drive your other devices
 * (same Sync) can browse: every file's and folder's name, size and times go
 * into the cloud (sealed with the Sync key, like everything else), so any
 * device can list the drive at any time, fetch any file of it, or upload its
 * own files into it — the drive's computer writes them into the folder
 * (unpacked first when they came gzipped). Needs beam-core.js, beam-link.js,
 * beam-drop-core.js and beam-drop.js (its toolkit) loaded first; one instance
 * per page (window.__cadeBeamDrive), used by the Drive widget
 * (widgets/drive/drive.js) and beam-recv.js (which keeps a drive shared while
 * the widget is closed).
 *
 * HOST (desktop Chrome / Edge — File System Access API, read and write):
 *   - link() (inside a click) picks the folder. Its files and folders (8 deep;
 *     no dot folders or temp files; at most 5,000 files) are listed like the
 *     Beam folder's — on a FileSystemObserver's word, else every few seconds
 *     while visible and once a minute while hidden — and the index in the
 *     cloud follows: an entry per file (written once its size and modified
 *     time hold still) and per folder, each under a random id this computer
 *     picks and keeps for that path; deleted when it goes.
 *   - It keeps working while the page is hidden (a locked screen counts): its
 *     presence is rewritten whenever the connection comes back, and a dead
 *     connection is cycled (see presence() in beam-drop.js). What can still
 *     stop it: the computer sleeping, and Chrome taking the folder back from a
 *     tab that has been in the background a while — unless "Allow on every
 *     visit" was chosen. Then the presence says so (st 'perm'), and the other
 *     devices tell you to click Reconnect here.
 *   - A pull for a file over 100 MB that isn't already compressed is gzipped
 *     first when that gets it under 100 MB (the asking device sees
 *     "compressing there"), and the compressed copy is kept a day for the next.
 *   - An upload is a beam to <hostInst>~d whose offer says where (dm {w:
 *     'drive', dir, on}): written there — over the file of that name when on
 *     is 'replace', else under a free name ("a (2).txt") — and the sender is
 *     told where it went (put-done) or why not (put-err). mkdir makes a folder.
 *   - One tab per browser shares the drive (a Web Lock).
 *
 * ANY DEVICE: watch(fn) → the drives on this account — this computer's own
 *   first (mine: true, from what it publishes; its files read with
 *   localFile(key), uploads and folders written straight in) — with their
 *   entries and whether their computer is online / needs your OK;
 *   get(did, key) fetches a file into this browser (kept here — IndexedDB —
 *   until you remove it: held(), heldBlob(), unhold()); put(did, dir, files,
 *   choices) uploads; mkdir(did, dir, name) makes a folder.
 *
 * Cloud layout (kind "bm"):
 *   vd/<did>/m          {s: sealed {fo folder, n hostName, k kind, c files, b bytes}, at}       the drive (stays while it's shared)
 *   vd/<did>/on         {s: sealed {i hostInst, st 'ok' | 'perm' | 'off'}, at}                  while its page is open
 *   vd/<did>/f/<id>     {s: sealed {p path, s size, m mtime, t mime, h fingerprint} | {p, d: 1}, at}   one per file / folder
 * Local (Cade.idbStore): beamdrive:cfg {v, handle, folderName, at}, beamdrive:files {id: {p, s, m, t, h} | {p, d, h}},
 *   beamdrive:zl {fingerprint: at} + beamdrive:z:<fingerprint> (compressed copies);
 *   drivehold:list {id: record} + drivehold:b:<id> (files fetched from other devices' drives). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade || window.__cadeBeamDrive) return;
  var Cade = window.Cade, K = window.__cadeBeamCore, L = window.__cadeBeamLink, D = window.__cadeBeamDropCore, DROP = window.__cadeBeamDrop;
  if (!K || !L || !D || !DROP || !DROP.kit) { console.error('beam-drive: load beam-core.js, beam-link.js, beam-drop-core.js and beam-drop.js first'); return; }
  var X = DROP.kit, DC = D.C, KIND = 'bm', LOCK_NAME = 'cade-beam-drive';
  var K_CFG = 'beamdrive:cfg', K_FILES = 'beamdrive:files', K_ZL = 'beamdrive:zl', K_Z = 'beamdrive:z:';
  var K_HOLD = 'drivehold:list', K_HB = 'drivehold:b:';
  var CFG_V = 2;            // v1 keyed entries by a hash of their path: those are re-published under random ids
  var BATCH = 400;          // index entries per cloud write
  var PUT_WAIT = 60000;     // a sent upload not confirmed by then is shown as sent (not as placed)
  var MKDIR_WAIT = 20000;
  var PERM_HELP = 'When Chrome asks, choose “Allow on every visit” — otherwise Chrome takes the folder back once this tab has been in the background a while (a locked screen counts), and the drive stops until you’re back here.';

  function idb() { return Cade.idbStore; }
  function now() { return Date.now(); }
  function snow() { return Cade.cloud.serverNow(); }
  function me() { return Cade.cloud.device; }
  function ref(sub) { return Cade.cloud.ref(KIND, sub); }
  function errMsg(e) { return (e && (e.message || e.name)) || String(e); }
  function newKey() { return K.rid(14); }

  // =====================================================================================================
  // HOST
  // =====================================================================================================
  var V = {
    cfg: null, files: {}, pend: {}, loaded: null, state: 'off', note: '', owners: {}, running: false, rekey: false, ver: 0,
    timer: 0, pruneT: 0, busy: false, again: false, observer: null, observing: false, lock: null, sig: false,
    pres: null, subs: [], lastScan: 0, err: '', publishing: false, packs: {}, jobs: {}, puts: {}, log: []
  };
  function counts() {
    var c = 0, b = 0, d = 0;
    Object.keys(V.files).forEach(function (k) { var f = V.files[k]; if (f.d) d++; else { c++; b += f.s || 0; } });
    return { files: c, bytes: b, dirs: d };
  }
  function hostStatus() {
    var n = counts(), jobs = [];
    Object.keys(V.jobs).forEach(function (x) { var J = V.jobs[x]; jobs.push({ name: J.man.files[0].n, to: J.peer, pct: J.prog ? J.prog.pct : 0, state: J.state }); });
    Object.keys(V.puts).forEach(function (x) { var P = V.puts[x]; if (P.J && !P.J.over) jobs.push({ name: P.J.man.files[0].n, from: P.J.peer, pct: P.J.prog ? P.J.prog.pct : 0, state: 'receiving' }); });
    return {
      supported: X.supported(), state: V.state, note: V.note, err: V.err, configured: !!V.cfg, folder: V.cfg ? V.cfg.folderName : '',
      files: n.files, bytes: n.bytes, dirs: n.dirs, waiting: Object.keys(V.pend).length, publishing: V.publishing, lastScan: V.lastScan,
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
      notify();   // this computer's own drive is in the list the widget shows
    }, 0);
  }
  function setState(s, note) {
    if (V.state === s && V.note === (note || '')) return;
    var was = V.state;
    V.state = s; V.note = note || '';
    if (V.pres && was !== s) V.pres.write();   // the other devices see "needs your OK" / "paused"
    emit();
  }
  function note(msg) { V.log.push({ t: now(), m: msg }); if (V.log.length > 20) V.log.shift(); emit(); }

  function load() {
    if (!V.loaded) {
      V.loaded = Promise.all([idb().get(K_CFG), idb().get(K_FILES)]).then(function (r) {
        var c = r[0];
        V.cfg = c && c.handle && typeof c.handle.values === 'function' ? c : null;
        V.files = r[1] && typeof r[1] === 'object' ? r[1] : {};
        V.rekey = !!V.cfg && V.cfg.v !== CFG_V;
        V.ver++;
        if (!X.supported()) setState('unsupported'); else if (!V.cfg) setState('setup'); else setState('off');
        return hostStatus();
      }, function (e) { V.loaded = null; throw e; });
    }
    return V.loaded;
  }
  function saveFiles() { return idb().set(K_FILES, V.files).catch(function () {}); }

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
    var ok = await X.permitted(V.cfg.handle, false, 'readwrite');
    if (V.running) begin(ok);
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
    clearInterval(V.pruneT); V.pruneT = 0;
    stopObserver();
    document.removeEventListener('visibilitychange', onVis);
    if (V.sig) { V.sig = false; X.sigOff(); }
    if (V.pres) { V.pres.stop(); V.pres = null; }
    if (V.lock) { V.lock.drop(); V.lock = null; }
  }
  // Present (and answer) even without the folder permission: the other devices then see why nothing comes.
  function begin(permitted) {
    V.err = '';
    if (!V.sig) { V.sig = true; X.sigOn(); }
    setState(permitted ? 'running' : 'permission');
    present();
    if (!permitted) return;
    clearInterval(V.pruneT);
    V.pruneT = setInterval(prunePacks, 3600000);
    prunePacks();
    writeMeta();
    startObserver();
    kick(0);
  }
  function present() {
    if (V.pres) { V.pres.write(); return; }
    var d = me();
    V.pres = X.presence('vd/' + d.id + '/on', function () {
      return { i: d.inst, st: V.state === 'running' ? 'ok' : V.state === 'permission' ? 'perm' : 'off' };
    });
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
    // hidden (a locked screen too): keep checking, slowly — the observer, if any, brings changes sooner
    if (document.visibilityState === 'hidden' && !settling) { kick(V.observer ? DC.POLL_OBSERVED * 2 : X.POLL_HIDDEN); return; }
    kick(settling ? Math.max(800, DC.SETTLE) : V.observer ? DC.POLL_OBSERVED : DC.POLL);
  }
  function tick() {
    V.timer = 0;
    if (!canScan()) return;
    if (V.busy) { V.again = true; return; }
    V.busy = true;
    pass().catch(function (e) {
      if (X.denied(e)) { stopObserver(); setState('permission'); return; }
      if (X.missing(e) && V.cfg) return X.rootGone(V.cfg.handle).then(function (gone) {
        if (gone) setState('error', 'The folder “' + (V.cfg && V.cfg.folderName) + '” is gone — share it again'); else { V.err = errMsg(e); emit(); }
      });
      V.err = errMsg(e); emit();
    }).then(function () {
      V.busy = false;
      V.lastScan = now();
      emit();
      if (V.again) { V.again = false; kick(50); } else schedule();
    });
  }
  async function pass() {
    if (V.rekey) await rekey();
    var listing = await X.scan(V.cfg.handle, DC.DRIVE_DEPTH, DC.DRIVE_MAX, true);
    var d = D.indexDiff(V.files, V.pend, listing, now(), newKey);
    V.pend = d.pend;
    if (d.put.length || d.del.length) await publish(d.put, d.del);
  }
  // Start the cloud index over (entries keyed the old way, or a full rewrite asked for): every path gets a new id.
  async function rekey() {
    var r = await ref('vd/' + me().id + '/f');
    if (r) await r.remove();
    V.files = {}; V.pend = {}; V.ver++;
    await saveFiles();
    if (V.cfg && V.cfg.v !== CFG_V) { V.cfg.v = CFG_V; await idb().set(K_CFG, V.cfg); }
    V.rekey = false;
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
          if (!x.e) return Promise.resolve(null);
          return Cade.cloud.seal(x.e.dir ? { p: x.e.path, d: 1 } : { p: x.e.path, s: x.e.size, m: x.e.mtime, t: x.e.mime, h: x.e.fp });
        }));
        part.forEach(function (x, j) { upd['f/' + x.k] = x.e ? { s: sealed[j], at: Cade.cloud.TIMESTAMP } : null; });
        if (!V.running) return;
        if (typeof root.update === 'function') await root.update(upd);
        else await Promise.all(Object.keys(upd).map(function (p) { return upd[p] ? root.child(p).set(upd[p]) : root.child(p).remove(); }));
        part.forEach(function (x) {
          if (x.e) V.files[x.k] = x.e.dir ? { p: x.e.path, d: 1, h: x.e.fp } : { p: x.e.path, s: x.e.size, m: x.e.mtime, t: x.e.mime, h: x.e.fp };
          else delete V.files[x.k];
        });
        V.ver++;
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
  function notServing() {
    if (!V.running) return 'The drive isn’t shared right now';
    if (V.state === 'permission') return me().name + ' needs the folder allowed again — click Reconnect in Drive there (and choose “Allow on every visit”)';
    if (V.state !== 'running') return 'The drive isn’t shared right now';
    return '';
  }
  async function drivePull(from, m) {
    var why = notServing(), ent = why ? null : V.files[m.o];
    if (!why && !ent) why = 'That file is no longer in the drive';
    if (!why && ent.d) why = 'That’s a folder';
    if (why) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: why }); return; }
    var f, name = ent.p.split('/').pop();
    try { f = await X.fileAt(V.cfg.handle, ent.p); }
    catch (e) {
      if (X.denied(e)) { stopObserver(); setState('permission'); X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: notServing() }); return; }
      X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: name + ' is no longer in the drive' }); kick(100); return;
    }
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
    // rx 'd': the Drive widget keeps the file itself (comes to its <inst>~d); else the old way, into the Inbox
    var rx = m.rx === 'd', hooks = { onUpdate: onJob };
    if (rx) hooks.meta = { w: 'get', o: m.o };
    var J = L.send({ inst: rx ? from + '~d' : from, name: String(m.n || 'Device').slice(0, 40) },
      [{ blob: blob, name: D.wireName(name, z), mime: z ? 'application/gzip' : ent.t, z: z, ot: ent.t }], hooks);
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
    var why = notServing();
    if (why) { refuse(from, m, why); return; }
    var dir = D.safeDir(dm.dir, K.safeName), on = dm.on === 'replace' ? 'replace' : 'keep';
    var J = L.receive(from, m, {
      box: me().inst + '~d',
      onUpdate: function (j) { onJob2(j); },
      onFile: function (j, i) { place(j, i, dir, from, on); },
      onEnd: function (j) { var P = V.puts[j.x]; if (P) P.over = true; setTimeout(function () { delete V.puts[j.x]; emit(); }, 120000); emit(); }
    });
    if (!J) { refuse(from, m, 'That upload didn’t make sense'); return; }
    V.puts[J.x] = { J: J, dir: dir, from: from };
    emit();
  }
  function onJob2(J) { var t = now(); if (!J.over && t - (J._dvT || 0) < 1000) return; J._dvT = t; emit(); }
  // Write a file into a folder of the drive (made if need be): over the file of that name when on is 'replace'
  // (as it's spelled there; a folder of that name is never replaced), else under a free name. → { path, name, replaced }
  async function writeInto(dir, name, blob, on) {
    name = K.safeName(name);
    var segs = dir ? dir.split('/') : [];
    var d = await X.dirAt(V.cfg.handle, segs, true);
    var taken = {};
    for await (var entry of d.values()) taken[entry.name.toLowerCase()] = entry;
    var ex = taken[name.toLowerCase()], replaced = false;
    if (on === 'replace' && ex && ex.kind === 'file') { name = ex.name; replaced = true; }
    else name = D.freeName(name, function (low) { return !!taken[low]; });
    var fh = await d.getFileHandle(name, { create: true });
    var w = await fh.createWritable();
    try { await w.write(blob); await w.close(); }
    catch (e) { try { await w.abort(); } catch (e2) {} throw e; }
    kick(200);
    return { path: segs.concat([name]).join('/'), name: name, replaced: replaced };
  }
  // A folder in the drive (or the one already there). → { path, had }; rejects with a message to show.
  async function makeDir(dir, rawName) {
    dir = D.safeDir(dir, K.safeName);
    var name = K.safeName(String(rawName || '').trim());   // (a leading dot becomes "_": dot folders aren't listed)
    if (!name) throw new Error('That name won’t do');
    var segs = (dir ? dir.split('/') : []).concat([name]);
    if (segs.length > DC.DRIVE_DEPTH) throw new Error('That’s deeper than the drive lists (' + DC.DRIVE_DEPTH + ' folders)');
    var parent = await X.dirAt(V.cfg.handle, segs.slice(0, -1), true), found = null;
    for await (var e of parent.values()) if (e.name.toLowerCase() === name.toLowerCase()) { found = e; break; }
    if (found && found.kind !== 'directory') throw new Error('A file called ' + found.name + ' is already there');
    var made = found || await parent.getDirectoryHandle(name, { create: true });
    kick(100);
    return { path: segs.slice(0, -1).concat([made.name]).join('/'), had: !!found };
  }
  async function place(J, i, dir, from, on) {
    var F = J.files[i], blob = F.blob, name = F.n;
    try {
      if (F.z === 'gzip') {
        var b = await L.gunzip(blob, F.ot || '');
        if (b) { blob = b; name = D.unwireName(name); }
      }
      var r = await writeInto(dir, name, blob, on);
      name = r.name;
      F.blob = null;
      X.reply(from, { t: 'put-done', x: J.x, i: i, p: r.path, r: r.replaced ? 1 : 0 });
      note((r.replaced ? 'Replaced ' : 'Saved ') + r.path + ' from ' + J.peer);
      try { Cade.showToast('💽 ' + J.peer + (r.replaced ? ' replaced ' : ' put ') + name + ' in “' + V.cfg.folderName + (dir ? '/' + dir : '') + '”', 'success', 3000); } catch (e) {}
    } catch (e) {
      X.reply(from, { t: 'put-err', x: J.x, i: i, why: 'Couldn’t write ' + name + ': ' + errMsg(e) });
      note('Couldn’t save ' + name + ': ' + errMsg(e));
      if (X.denied(e)) { stopObserver(); setState('permission'); }
    }
  }
  // A new folder, asked for by another device.
  async function onMkdir(from, m) {
    var id = typeof m.id === 'string' ? m.id.slice(0, 20) : '';
    if (!id) return;
    var no = function (why) { X.reply(from, { t: 'mkdir-no', id: id, why: why }); };
    var why = notServing();
    if (why) { no(why); return; }
    try {
      var r = await makeDir(m.dir, m.n);
      X.reply(from, { t: 'mkdir-ok', id: id, p: r.path, had: r.had ? 1 : 0 });
      if (!r.had) note('New folder ' + r.path + ' from ' + String(m.n2 || 'another device').slice(0, 40));
    } catch (err) {
      if (X.denied(err)) { stopObserver(); setState('permission'); no(notServing()); return; }
      no(/^(That|A file called)/.test(errMsg(err)) ? errMsg(err) : 'Couldn’t make it: ' + errMsg(err));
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
    V.cfg = { v: CFG_V, handle: handle, folderName: handle.name, at: now() };
    V.files = {}; V.pend = {}; V.rekey = false; V.ver++;
    await idb().set(K_CFG, V.cfg);
    await saveFiles();
    setState('off');
    if (Object.keys(V.owners).length) await start(Object.keys(V.owners)[0]);
    return { name: handle.name };
  }
  async function clearCloud() { try { var r = await ref('vd/' + me().id); if (r) await r.remove(); } catch (e) {} }
  // Call it straight from a click: Chrome may ask — that's where "Allow on every visit" is offered.
  async function reconnect() {
    await load();
    if (!V.cfg) return false;
    var ok = await X.permitted(V.cfg.handle, true, 'readwrite');
    if (ok && V.running && (V.state === 'permission' || V.state === 'error')) begin(true);
    return ok;
  }
  async function unlink() {
    await load();
    halt();
    await clearCloud();
    var l = await packList();
    for (var fp in l) await idb().remove(K_Z + fp).catch(function () {});
    await idb().remove(K_ZL).catch(function () {});
    V.cfg = null; V.files = {}; V.pend = {}; V.jobs = {}; V.puts = {}; V.rekey = false; V.ver++;
    await idb().remove(K_CFG).catch(function () {});
    await idb().remove(K_FILES).catch(function () {});
    setState(X.supported() ? 'setup' : 'unsupported');
  }
  // Check the folder now; full: write the whole index again (repairs a cloud copy that lost entries).
  function syncNow(full) {
    if (!canScan()) return;
    if (full) V.rekey = true;
    if (V.busy) V.again = true; else kick(0);
  }

  // =====================================================================================================
  // ANY DEVICE: browse, get, put, mkdir
  // =====================================================================================================
  var W = { fns: [], ref: null, fn: null, gen: 0, drives: [], refresh: 0, cache: {} };
  var ups = [], upSeq = 0, upBusy = false, upSig = false;   // uploads, in order
  var asked = {};      // key → { did, entry, host, folder } for files being fetched
  var saving = {};     // key → true while a fetched file is unpacked / stored
  var HL = { list: {}, loaded: null };   // files fetched into this browser

  // This computer's own drive, straight from what it publishes (no round trip through the cloud): first in the list.
  var own = { ver: -1, entries: [], count: 0, bytes: 0 };
  function ownDrive() {
    if (!V.cfg) return null;
    if (own.ver !== V.ver) {
      var entries = [], count = 0, bytes = 0;
      Object.keys(V.files).forEach(function (k) {
        var f = V.files[k], name = f.p.split('/').pop();
        if (f.d) entries.push({ key: k, path: f.p, name: name, dir: true, size: 0, mtime: 0, mime: '', fp: '' });
        else { entries.push({ key: k, path: f.p, name: name, size: f.s || 0, mtime: f.m || 0, mime: f.t || '', fp: f.h || '' }); count++; bytes += f.s || 0; }
      });
      own = { ver: V.ver, entries: entries, count: count, bytes: bytes };
    }
    var d = me();
    return { did: d.id, mine: true, folder: V.cfg.folderName, host: d.name, kind: d.kind, inst: d.inst, st: V.state === 'running' ? 'ok' : V.state === 'permission' ? 'perm' : 'off',
      onAt: snow(), entries: own.entries, count: own.count, bytes: own.bytes, at: 0,
      online: V.running, ready: V.running && V.state === 'running', needsOk: V.running && V.state === 'permission' };
  }
  function view() {
    var t = snow(), my = me(), mine = ownDrive();
    var drives = W.drives.filter(function (d) { return d.did !== my.id; }).map(function (d) {
      var online = !!(d.inst && t - d.onAt < DC.HOST_ONLINE);
      return Object.assign({}, d, { online: online, ready: online && d.st === 'ok', needsOk: online && d.st === 'perm' });
    });
    if (mine) drives.unshift(mine);
    return { drives: drives, uploads: ups.map(upView), held: heldList(), saving: Object.assign({}, saving), sync: Cade.cloud.configured() };
  }
  function upView(u) { return { id: u.id, name: u.name, size: u.size, dir: u.dir, did: u.did, on: u.on, state: u.state, pct: u.pct, err: u.err, path: u.path, replaced: !!u.replaced, packed: u.zs || 0 }; }
  function notify() { if (!W.fns.length) return; var v = view(); W.fns.slice().forEach(function (fn) { try { fn(v); } catch (e) { console.error(e); } }); }
  X.onPulls(notify);
  // fn({ drives, uploads, held, saving, sync }) now and on every change; returns an unsubscribe.
  function watch(fn) {
    W.fns.push(fn);
    loadHeld().then(notify);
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
        var m = r[0], on = r[1];
        if (!m) return null;
        var entries = r[2].filter(Boolean), bytes = 0, count = 0;
        entries.forEach(function (e) { if (!e.dir) { count++; bytes += e.size; } });
        return { did: did, folder: String(m.fo || 'Drive').slice(0, 80), host: String(m.n || 'Device').slice(0, 40), kind: m.k === 'phone' || m.k === 'tablet' ? m.k : 'desktop',
          inst: on && typeof on.i === 'string' ? on.i : '', st: on ? (on.st === 'perm' || on.st === 'off' ? on.st : 'ok') : '',
          onAt: node.on ? +node.on.at || 0 : 0, entries: entries, count: count, bytes: bytes, at: +node.m.at || 0 };
      });
    })).then(function (list) {
      if (g !== W.gen) return;
      Object.keys(W.cache).forEach(function (k) { if (!used[k]) delete W.cache[k]; });
      W.drives = list.filter(Boolean).sort(function (a, b) { return a.host.localeCompare(b.host); });
      notify();
    });
  }
  function drive(did) { return did === me().id ? ownDrive() : W.drives.filter(function (d) { return d.did === did; })[0] || null; }
  // Can that drive's computer answer now? '' or why not.
  function unreachable(dv) {
    if (!dv) return 'That drive is gone';
    if (dv.mine) {
      if (V.running && V.state === 'running') return '';
      if (V.running && V.state === 'permission') return 'Chrome took the folder back — click Reconnect (below) and choose “Allow on every visit”';
      return 'The drive isn’t shared right now';
    }
    if (!dv.inst || snow() - dv.onAt >= DC.HOST_ONLINE) return dv.host + ' is offline — it has to be awake with txt open (it can be locked)';
    if (dv.st === 'perm') return dv.host + ' needs the folder allowed again — click Reconnect in Drive there, and choose “Allow on every visit” so it keeps working while locked';
    if (dv.st === 'off') return dv.host + ' isn’t sharing right now — open Drive there';
    return '';
  }
  function hostOf(dv) { return unreachable(dv) ? null : { inst: dv.inst, name: dv.host }; }

  // ---- fetching a file into this browser ---------------------------------------------------------------
  // → '' when asked, else why it can't be.
  function get(did, key) {
    var dv = drive(did);
    if (dv && dv.mine) return 'It’s on this computer already';
    var e = dv && dv.entries.filter(function (x) { return x.key === key; })[0];
    if (dv && (!e || e.dir)) return 'That file is no longer in the drive';
    var why = unreachable(dv);
    if (why) return why;
    asked[key] = { did: did, entry: e, host: dv.host, folder: dv.folder };
    return X.requestPull('drive', key, { inst: dv.inst, name: dv.host }, { rx: 'd' });
  }
  function onGet(from, m) {
    var o = m.dm && m.dm.o, a = typeof o === 'string' ? asked[o] : null;
    if (!a || !X.expects('drive', o, from)) { refuse(from, m, 'Not asked for here'); return; }
    var J = L.receive(from, m, { box: me().inst + '~d', onFile: function (j, i) { keep(o, a, j.files[i]); } });
    if (!J) { refuse(from, m, 'That made no sense'); return; }
    X.sawJob('drive', o, J.x);
    notify();
  }
  function keep(o, a, F) {
    saving[o] = true; notify();
    var blob = F.blob, mime = F.ot || F.t || a.entry.mime || '';
    (F.z === 'gzip' ? L.gunzip(blob, mime) : Promise.resolve(blob)).then(function (b) {
      if (!b) throw new Error('Couldn’t unpack it');
      var id = a.did + ':' + a.entry.key;
      return loadHeld().then(function () {
        return idb().set(K_HB + id, b);
      }).then(function () {
        HL.list[id] = { id: id, did: a.did, key: a.entry.key, path: a.entry.path, name: a.entry.name, size: b.size, mime: mime,
          fp: a.entry.fp, mtime: a.entry.mtime, at: now(), host: a.host, folder: a.folder };
        return saveHeld();
      });
    }).catch(function (e) {
      try { Cade.showToast('Couldn’t keep ' + a.entry.name + ': ' + errMsg(e), 'error', 3500); } catch (x) {}
    }).then(function () { F.blob = null; delete saving[o]; delete asked[o]; notify(); });
  }
  // A file of this computer's own drive, read from the folder. → Promise<File>
  function localFile(key) {
    var ent = V.cfg ? V.files[key] : null;
    if (!ent || ent.d) return Promise.reject(new Error('That file is no longer in the drive'));
    return X.fileAt(V.cfg.handle, ent.p).catch(function (e) {
      if (X.denied(e)) { stopObserver(); setState('permission'); throw new Error('Chrome took the folder back — click Reconnect and choose “Allow on every visit”'); }
      kick(100);
      throw new Error(ent.p.split('/').pop() + ' is no longer in the drive');
    });
  }
  function pullOf(key) { return X.pullOf('drive', key); }
  function forget(key) { X.forgetPull('drive', key); }

  // ---- files kept in this browser -----------------------------------------------------------------------
  function loadHeld() {
    if (!HL.loaded) HL.loaded = idb().get(K_HOLD).then(function (l) { if (l && typeof l === 'object') HL.list = Object.assign(l, HL.list); }, function () {});
    return HL.loaded;
  }
  function saveHeld() { return idb().set(K_HOLD, HL.list).catch(function () {}); }
  function heldList() { return Object.keys(HL.list).map(function (id) { return Object.assign({}, HL.list[id]); }); }
  function heldBlob(id) { return idb().get(K_HB + id).then(function (b) { return b || null; }, function () { return null; }); }
  // Remove it from this device only (the drive keeps its file).
  function unhold(id) {
    return loadHeld().then(function () {
      if (!HL.list[id]) return;
      var h = HL.list[id];
      delete HL.list[id];
      forget(h.key);
      return idb().remove(K_HB + id).catch(function () {}).then(saveHeld);
    }).then(notify);
  }
  function clearHeld(did) {
    return loadHeld().then(function () {
      var ids = Object.keys(HL.list).filter(function (id) { return !did || HL.list[id].did === did; });
      ids.forEach(function (id) { forget(HL.list[id].key); delete HL.list[id]; });
      return Promise.all(ids.map(function (id) { return idb().remove(K_HB + id).catch(function () {}); })).then(saveHeld);
    }).then(notify);
  }

  // ---- uploads: one at a time (compress if it's worth it, then beam) ----------------------------------
  // files: File[]; choices: { lowName: 'replace' | 'keep' | 'skip' } for names already in that folder (default keep).
  // → '' when queued, else why not.
  function put(did, dir, files, choices) {
    var dv = drive(did), why = unreachable(dv);
    if (why) return why;
    choices = choices || {};
    files = Array.prototype.slice.call(files || []).filter(Boolean);
    dir = D.safeDir(dir, K.safeName);
    files.forEach(function (f) {
      var name = K.safeName(f.name || 'file'), on = choices[name.toLowerCase()] || choices[String(f.name || '').toLowerCase()] || 'keep';
      if (on === 'skip') return;
      ups.unshift({ id: ++upSeq, file: f, name: name, size: f.size, mime: K.safeMime(f.type), dir: dir, did: did, on: on === 'replace' ? 'replace' : 'keep',
        state: 'queued', pct: 0, err: '', path: '', J: null, t: now() });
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
    var dv = drive(u.did), why = unreachable(dv);
    if (why) { u.state = 'error'; u.err = why; return; }
    if (dv.mine) {   // this computer's own drive: straight into the folder
      u.state = 'placing'; u.pct = 100; notify();
      var r = await writeInto(u.dir, u.name, u.file, u.on).catch(function (e) {
        if (X.denied(e)) { stopObserver(); setState('permission'); }
        throw new Error('Couldn’t write ' + u.name + ': ' + errMsg(e));
      });
      u.state = 'placed'; u.path = r.path; u.replaced = r.replaced; u.file = null;
      note((r.replaced ? 'Replaced ' : 'Saved ') + r.path);
      return;
    }
    var blob = u.file, z = '';
    if (u.size > DC.BIG) {
      u.state = 'packing'; notify();
      var packed = await X.pack(u.file, u.name, u.mime, function (pct) { u.pct = pct; notify(); }, function () { return u.state === 'cancelled'; });
      if (u.state === 'cancelled') return;
      if (packed) { blob = packed; z = 'gzip'; u.zs = packed.size; }
    }
    u.state = 'sending'; u.pct = 0; notify();
    await new Promise(function (resolve) {
      u.J = L.send({ inst: dv.inst + '~d', name: dv.host }, [{ blob: blob, name: D.wireName(u.name, z), mime: z ? 'application/gzip' : u.mime, z: z, ot: u.mime }], {
        meta: { w: 'drive', dir: u.dir, on: u.on },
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
    if (m.t === 'put-done') { u.state = 'placed'; u.path = String(m.p || '').slice(0, 400); u.replaced = m.r === 1; }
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

  // ---- a new folder in a drive --------------------------------------------------------------------------
  var mk = {};
  // → Promise of the new folder's path (or the one already there); rejects with why not.
  function mkdir(did, dir, name) {
    var dv = drive(did), why = unreachable(dv);
    if (why) return Promise.reject(new Error(why));
    name = String(name || '').trim();
    if (!name) return Promise.reject(new Error('Give the folder a name'));
    if (dv.mine) return makeDir(dir, name).then(function (r) { if (!r.had) note('New folder ' + r.path); return r.path; }, function (e) {
      if (X.denied(e)) { stopObserver(); setState('permission'); }
      throw e;
    });
    var id = K.rid(10);
    X.sigOn();
    return new Promise(function (resolve, reject) {
      mk[id] = { resolve: resolve, reject: reject, timer: setTimeout(function () { done(id, new Error('No answer from ' + dv.host + ' — is txt open there?')); }, MKDIR_WAIT) };
      L.sendSig(dv.inst + '~d', { t: 'mkdir', id: id, dir: D.safeDir(dir, K.safeName), n: name, n2: me().name }).catch(function () { done(id, new Error('Couldn’t reach the cloud (offline?)')); });
    });
  }
  function done(id, err, path) {
    var q = mk[id];
    if (!q) return;
    delete mk[id];
    clearTimeout(q.timer);
    X.sigOff();
    if (err) q.reject(err); else q.resolve(path);
  }
  function onMkdirAnswer(from, m) {
    var id = typeof m.id === 'string' ? m.id : '';
    if (!mk[id]) return;
    if (m.t === 'mkdir-ok') done(id, null, String(m.p || '').slice(0, 400));
    else done(id, new Error(String(m.why || 'Couldn’t make it').slice(0, 200)));
  }

  X.route('drivePull', drivePull);
  X.route('put', onPut);
  X.route('get', onGet);
  X.route('put-done', onPutAnswer);
  X.route('put-err', onPutAnswer);
  X.route('mkdir', onMkdir);
  X.route('mkdir-ok', onMkdirAnswer);
  X.route('mkdir-no', onMkdirAnswer);

  window.__cadeBeamDrive = {
    supported: X.supported, load: load, status: hostStatus, subscribe: function (fn) { V.subs.push(fn); return function () { V.subs = V.subs.filter(function (f) { return f !== fn; }); }; },
    start: start, stop: stop, link: link, reconnect: reconnect, unlink: unlink, syncNow: syncNow,
    watch: watch, get: get, pullOf: pullOf, forget: forget, put: put, cancelUpload: cancelUp, clearUploads: clearUps, mkdir: mkdir, localFile: localFile,
    held: function () { return loadHeld().then(heldList); }, heldBlob: heldBlob, unhold: unhold, clearHeld: clearHeld,
    PERM_HELP: PERM_HELP, _V: V
  };
})();
