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
 *   - The driveignore room (.gitignore rules — see ignoreRules() in
 *     beam-drop-core.js) leaves files and folders out of every shared drive;
 *     a change to it is followed within seconds (the room is watched).
 *   - A pull with ks (several files) is answered with one beam of them all.
 *   - Links: any device can ask for a file on the web to be downloaded into
 *     the folder (addLink): a sealed request under vd/<did>/dl/<id>. This
 *     computer downloads it — straight from the site, streamed to disk, a
 *     free name unless asked to replace — and writes how far it got next to
 *     the request; done or failed requests go after a day, and removing one
 *     stops it. A request made while this computer is away waits for it. A
 *     page can only download what the site lets pages read (CORS): for the
 *     rest, a download proxy of your own can be set here (setProxy).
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
 *   vd/<did>/dl/<id>    {s: sealed {u link, a link to try next, d folder, n name, o 'keep'|'replace', by, bd}, at,
 *                        st: {s: sealed {state 'downloading'|'done'|'error', got, total, p path, nm name, r replaced, why}, at}}
 * Local: Cade.store cade-drive-proxy (a download proxy: its URL with {url} where the link goes);
 * Cade.idbStore: beamdrive:cfg {v, handle, folderName, at}, beamdrive:files {id: {p, s, m, t, h} | {p, d, h}},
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
  var LINK_MAX = 2;                    // links downloaded at once
  var LINK_KEEP = 24 * 3600 * 1000;    // a finished (or failed) link request stays this long, for the asker to see
  var LINK_TICK = 2000;                // how often a download says how far it got
  var PROXY_KEY = 'cade-drive-proxy';
  var IGNORE_ROOM = 'driveignore';   // a room of .gitignore rules every shared drive follows
  var IGNORE_HELP = '# driveignore — what Drive leaves out of every shared folder, written like a .gitignore file.\n' +
    '# One pattern per line; # starts a comment; ! brings something back; a trailing / means folders only;\n' +
    '# a leading / means the top of the shared folder; * ? ** and [a-z] work as in .gitignore.\n' +
    '# Changes apply on every computer that shares a drive within a few seconds.\n#\n' +
    '# node_modules/\n# *.tmp\n# /private/\n# **/.cache/\n';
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
    pres: null, subs: [], lastScan: 0, err: '', publishing: false, packs: {}, jobs: {}, puts: {}, log: [], ignored: 0
  };
  // ---- driveignore: read the room, follow its changes, rescan ----------------------------------------
  var IG = { text: null, rules: null, ready: null, offChange: null, offWatch: null, readAt: 0 };
  function ignoreOn() {
    var api = Cade.roomsApi;
    if (!api || IG.offChange) return;
    // a removed room (text null) means no rules
    try { IG.offChange = api.onChange(function (name, text) { if (String(name || '').toLowerCase() === IGNORE_ROOM) setIgnore(typeof text === 'string' ? text : ''); }); } catch (e) {}
    try { IG.offWatch = api.watch([IGNORE_ROOM]); } catch (e) {}
    IG.ready = readIgnore();
  }
  // Read it again (on start, then once a minute — a missed change event costs at most that). A room that isn't
  // in this device's list (yet: the list syncs a little after a room is made elsewhere) reads as null: that
  // keeps the rules in force rather than dropping them.
  function readIgnore() {
    var api = Cade.roomsApi;
    IG.readAt = now();
    if (!api) return Promise.resolve();
    return Promise.resolve().then(function () { return api.read(IGNORE_ROOM); }).then(function (t) {
      if (typeof t === 'string') setIgnore(t);
      else if (IG.text === null) setIgnore('');
    }, function () { if (IG.text === null) setIgnore(''); });
  }
  function ignoreOff() {
    if (IG.offChange) try { IG.offChange(); } catch (e) {}
    if (IG.offWatch) try { IG.offWatch(); } catch (e) {}
    IG.offChange = IG.offWatch = null; IG.ready = null;
  }
  function setIgnore(text) {
    text = typeof text === 'string' ? text : '';
    if (IG.text === text) return;
    var first = IG.text === null;
    IG.text = text;
    IG.rules = D.ignoreRules(text);
    if (!first) note('driveignore changed — checking the folder again');
    if (canScan()) { if (V.busy) V.again = true; else kick(100); }
    emit();
  }
  function counts() {
    var c = 0, b = 0, d = 0;
    Object.keys(V.files).forEach(function (k) { var f = V.files[k]; if (f.d) d++; else { c++; b += f.s || 0; } });
    return { files: c, bytes: b, dirs: d };
  }
  function hostStatus() {
    var n = counts(), jobs = [];
    Object.keys(V.jobs).forEach(function (x) { var J = V.jobs[x]; jobs.push({ name: J.man.files[0].n, to: J.peer, pct: J.prog ? J.prog.pct : 0, state: J.state }); });
    Object.keys(V.puts).forEach(function (x) { var P = V.puts[x]; if (P.J && !P.J.over) jobs.push({ name: P.J.man.files[0].n, from: P.J.peer, pct: P.J.prog ? P.J.prog.pct : 0, state: 'receiving' }); });
    Object.keys(LK.jobs).forEach(function (id) {
      var j = LK.jobs[id];
      jobs.push({ name: j.name || j.site, site: j.site, link: true, got: j.got, total: j.total, pct: j.total ? Math.min(100, j.got * 100 / j.total) : 0, state: 'downloading' });
    });
    return {
      supported: X.supported(), state: V.state, note: V.note, err: V.err, configured: !!V.cfg, folder: V.cfg ? V.cfg.folderName : '',
      files: n.files, bytes: n.bytes, dirs: n.dirs, waiting: Object.keys(V.pend).length, publishing: V.publishing, lastScan: V.lastScan,
      observing: !!V.observer, sync: Cade.cloud.configured(), jobs: jobs, log: V.log.slice(-8), packing: Object.keys(V.packs).length,
      ignored: V.ignored, ignoreRules: IG.rules ? IG.rules.rules.length : 0, ignoreRoom: IGNORE_ROOM,
      links: Object.keys(LK.jobs).length, linksWaiting: LK.queue.length, proxy: proxyTemplate()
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
    ignoreOff();
    linksOff();
  }
  // Present (and answer) even without the folder permission: the other devices then see why nothing comes.
  function begin(permitted) {
    V.err = '';
    if (!V.sig) { V.sig = true; X.sigOn(); }
    ignoreOn();
    linksOn();
    setState(permitted ? 'running' : 'permission');
    present();
    if (!permitted) return;
    runLinks();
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
    // the first look waits (a few seconds at most) for the driveignore rules, so nothing they hide goes up first
    if (IG.ready && IG.text === null) await Promise.race([IG.ready, new Promise(function (r) { setTimeout(r, 3000); })]);
    else if (IG.ready && now() - IG.readAt > 60000) readIgnore();
    var ig = IG.rules && IG.rules.rules.length ? IG.rules : null;
    var busyN = 0;
    var listing = await X.scan(V.cfg.handle, DC.DRIVE_DEPTH, DC.DRIVE_MAX, true, function (p, isDir) {
      if (!isDir && LK.busy[p.toLowerCase()]) { busyN++; return true; }   // a link still downloading: listed once it's whole
      return ig ? ig.own(p, isDir) : false;
    });
    V.ignored = Math.max(0, (listing.ignored || 0) - busyN);
    var d = D.indexDiff(V.files, V.pend, listing, now(), newKey);
    V.pend = d.pend;
    if (d.put.length || d.del.length) await publish(d.put, d.del);
  }
  // Start the cloud index over (entries keyed the old way, or a full rewrite asked for): every path gets a new id.
  async function rekey() {
    var r = await ref('vd/' + me().id + '/f');
    if (r) await r.remove();
    // files already known (and unchanged since) go straight back up on this pass — no settling, no empty drive meanwhile
    var pend = {};
    Object.keys(V.files).forEach(function (k) { var f = V.files[k]; if (!f.d) pend[f.p.toLowerCase()] = { s: f.s, m: f.m, f: 0 }; });
    V.files = {}; V.pend = pend; V.ver++;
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
    if (Array.isArray(m.ks)) { batchPull(from, m); return; }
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
  // Several files in one beam (each under BIG — the asking device sends bigger ones on their own). Files that
  // aren't there any more are left out and named in pull-ok's miss.
  async function batchPull(from, m) {
    var why = notServing();
    if (why) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: why }); return; }
    var keys = m.ks.filter(function (k) { return typeof k === 'string'; }).slice(0, 200), files = [], sent = [], miss = [];
    for (var i = 0; i < keys.length; i++) {
      var ent = V.files[keys[i]];
      if (!ent || ent.d) { miss.push(keys[i]); continue; }
      try {
        var f = await X.fileAt(V.cfg.handle, ent.p);
        files.push({ blob: f, name: ent.p.split('/').pop(), mime: ent.t || '', z: '', ot: ent.t || '' });
        sent.push(keys[i]);
      } catch (e) {
        if (X.denied(e)) { stopObserver(); setState('permission'); X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: notServing() }); return; }
        miss.push(keys[i]);
      }
    }
    if (miss.length) kick(100);
    if (!files.length) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: 'Those files are no longer in the drive' }); return; }
    if (!V.running) { X.reply(from, { t: 'pull-no', w: 'drive', o: m.o, why: 'The drive stopped' }); return; }
    var rx = m.rx === 'd', hooks = { onUpdate: onJob };
    if (rx) hooks.meta = { w: 'get', o: m.o, ks: sent };
    var J = L.send({ inst: rx ? from + '~d' : from, name: String(m.n || 'Device').slice(0, 40) }, files, hooks);
    V.jobs[J.x] = J;
    X.reply(from, { t: 'pull-ok', w: 'drive', o: m.o, x: J.x, miss: miss });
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

  // ---- links: files on the web, downloaded into the folder ----------------------------------------------
  // The requests (vd/<me>/dl) are followed while sharing; up to LINK_MAX download at once, the rest wait their turn.
  var LK = { ref: null, fn: null, live: {}, reqs: {}, jobs: {}, queue: [], busy: {}, cache: {} };
  function secure() { return !(window.location && window.location.protocol === 'http:'); }
  function proxyTemplate() { try { return String(Cade.store.get(PROXY_KEY) || ''); } catch (e) { return ''; } }
  function proxyUrl(u) {
    var t = proxyTemplate().trim();
    if (!t) return '';
    return t.indexOf('{url}') >= 0 ? t.split('{url}').join(encodeURIComponent(u)) : t + encodeURIComponent(u);
  }
  function siteOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'the site'; } }
  function linksOn() {
    if (LK.ref || LK.asking) return;
    LK.asking = true;
    ref('vd/' + me().id + '/dl').then(function (r) {
      LK.asking = false;
      if (!r || !V.running || LK.ref) return;
      LK.ref = r;
      LK.fn = r.on('value', function (snap) { onLinks(snap.val() || {}); });
    }, function () { LK.asking = false; });
  }
  function linksOff() {
    if (LK.ref && LK.fn) try { LK.ref.off('value', LK.fn); } catch (e) {}
    LK.ref = LK.fn = null;
    Object.keys(LK.jobs).forEach(function (id) { LK.jobs[id].quiet = true; LK.jobs[id].ac.abort(); });   // picked up again next time (it still says downloading)
    LK.queue = []; LK.live = {};
  }
  function openLk(key, sealed) {
    var c = LK.cache[key];
    if (c && c.s === sealed) return Promise.resolve(c.v);
    return Cade.cloud.unseal(sealed).then(function (v) { LK.cache[key] = { s: sealed, v: v }; return v; }, function () { return null; });
  }
  function onLinks(v) {
    var t = snow();
    LK.live = {};
    Object.keys(v).forEach(function (id) { if (v[id] && typeof v[id].s === 'string') LK.live[id] = 1; });
    // removed by whoever asked: stop it
    Object.keys(LK.jobs).forEach(function (id) { if (!LK.live[id]) { LK.jobs[id].quiet = true; LK.jobs[id].ac.abort(); } });
    LK.queue = LK.queue.filter(function (id) { return LK.live[id]; });
    Object.keys(LK.cache).forEach(function (k) { if (!LK.live[k.split('/')[0]]) delete LK.cache[k]; });
    Object.keys(LK.live).forEach(function (id) {
      if (!/^[a-z0-9]{6,24}$/.test(id)) return;
      var node = v[id], stS = node.st && typeof node.st.s === 'string' ? node.st.s : null;
      Promise.all([openLk(id, node.s), stS ? openLk(id + '/st', stS) : null]).then(function (r) {
        var req = r[0], st = r[1];
        if (!req || typeof req.u !== 'string' || !LK.live[id]) return;   // not sealed with our key: not ours to act on
        if (st && (st.state === 'done' || st.state === 'error')) {
          if (t - (+node.at || 0) > LINK_KEEP && LK.ref) LK.ref.child(id).remove().catch(function () {});
          return;
        }
        if (LK.jobs[id] || LK.queue.indexOf(id) >= 0) return;
        LK.reqs[id] = req;
        LK.queue.push(id);
        emit();
        runLinks();
      });
    });
  }
  function runLinks() {
    if (!canScan()) return;   // shared and allowed: else they wait
    while (Object.keys(LK.jobs).length < LINK_MAX && LK.queue.length) {
      var id = LK.queue.shift();
      if (LK.reqs[id] && LK.live[id]) fetchLink(id, LK.reqs[id]);
    }
  }
  function linkStatus(id, st) {
    if (!LK.ref || !LK.live[id]) return Promise.resolve();
    var r = LK.ref;
    return Cade.cloud.seal(st).then(function (sealed) { if (LK.live[id]) return r.child(id + '/st').set({ s: sealed, at: Cade.cloud.TIMESTAMP }); }).catch(function () {});
  }
  // The response for a link: straight from the site (https first), else through the proxy if one is set.
  // A page can't tell "the site doesn't let pages read it" from "the site isn't there"; a no-cors try can.
  async function openLink(req, signal) {
    var c = D.checkLink(req.u, secure());
    if (c.why) throw new Error(c.why);
    var site = siteOf(c.url), tries = [c.url].concat(c.alt && !secure() ? [c.alt] : []), res = null;
    for (var i = 0; i < tries.length && !res; i++) {
      try { res = await window.fetch(tries[i], { mode: 'cors', credentials: 'omit', redirect: 'follow', signal: signal }); }
      catch (e) { if (signal.aborted) throw e; }
    }
    if (!res) {
      var px = proxyUrl(c.url);
      if (px) {
        try { res = await window.fetch(px, { mode: 'cors', credentials: 'omit', redirect: 'follow', signal: signal }); }
        catch (e) { if (signal.aborted) throw e; throw new Error('Couldn’t download it from ' + site + ', nor through your download proxy'); }
      } else {
        var there = false;
        try { await window.fetch(c.url, { mode: 'no-cors', credentials: 'omit', signal: signal }); there = true; } catch (e) { if (signal.aborted) throw e; }
        throw new Error(there
          ? site + ' doesn’t let web pages download its files (no CORS permission). Try a direct link from another site, or set a download proxy in Drive on this computer'
          : 'Couldn’t reach ' + site + (c.alt ? ' over https' : '') + ' — is the link right, and is this computer online?');
      }
    }
    if (!res.ok) throw new Error(site + ' answered ' + res.status + (res.statusText ? ' ' + res.statusText : '') + (res.status === 404 ? ' — no file there' : res.status === 403 || res.status === 401 ? ' — it needs signing in' : ''));
    return res;
  }
  // Body → the writable, in ~1 MB writes, saying how far it got.
  async function pump(res, w, job, id, signal) {
    if (!res.body || typeof res.body.getReader !== 'function') { var b = await res.blob(); job.got = b.size; await w.write(b); return; }
    var reader = res.body.getReader(), buf = [], n = 0, lastT = now();
    var stop = function () { try { reader.cancel(); } catch (e) {} };
    signal.addEventListener('abort', stop);
    try {
      for (;;) {
        var r = await reader.read();
        if (signal.aborted) throw new Error('Stopped');
        if (r.done) break;
        buf.push(r.value); n += r.value.byteLength; job.got += r.value.byteLength;
        if (n >= 1024 * 1024) { await w.write(new Blob(buf)); buf = []; n = 0; }
        var t = now();
        if (t - lastT >= LINK_TICK) { lastT = t; linkStatus(id, { state: 'downloading', got: job.got, total: job.total, nm: job.name }); emit(); }
      }
      if (n) await w.write(new Blob(buf));
    } finally { signal.removeEventListener('abort', stop); }
  }
  async function fetchLink(id, req) {
    var ac = new AbortController(), job = LK.jobs[id] = { ac: ac, name: '', site: siteOf(req.u), got: 0, total: 0, quiet: false };
    var dirH = null, name = '', made = false, low = '';
    emit();
    try {
      linkStatus(id, { state: 'downloading', got: 0, total: 0 });
      var res = await openLink(req, ac.signal);
      job.total = +res.headers.get('content-length') || 0;
      name = D.linkName(req.n, res.headers.get('content-disposition'), res.url || req.u, res.headers.get('content-type'), K.safeName);
      var segs = D.safeDir(req.d, K.safeName); segs = segs ? segs.split('/') : [];
      dirH = await X.dirAt(V.cfg.handle, segs, true);
      var taken = {};
      for await (var e of dirH.values()) taken[e.name.toLowerCase()] = e;
      var ex = taken[name.toLowerCase()], replaced = false;
      if (req.o === 'replace' && ex && ex.kind === 'file') { name = ex.name; replaced = true; }
      else name = D.freeName(name, function (l) { return !!taken[l]; });
      job.name = name;
      if (!replaced) { low = segs.concat([name]).join('/').toLowerCase(); LK.busy[low] = 1; made = true; }   // a new file: out of the list until it's whole
      var fh = await dirH.getFileHandle(name, { create: true });
      var w = await fh.createWritable();
      try { await pump(res, w, job, id, ac.signal); await w.close(); }
      catch (err) { try { await w.abort(); } catch (e2) {} throw err; }
      made = false;
      var path = segs.concat([name]).join('/');
      await linkStatus(id, { state: 'done', got: job.got, total: job.got, p: path, nm: name, r: replaced ? 1 : 0 });
      note((replaced ? 'Replaced ' : 'Downloaded ') + path + ' from ' + job.site + (req.by ? ' (asked by ' + String(req.by).slice(0, 40) + ')' : ''));
      try { Cade.showToast('💽 Downloaded ' + name + ' from ' + job.site + ' into “' + V.cfg.folderName + (segs.length ? '/' + segs.join('/') : '') + '”', 'success', 3000); } catch (x) {}
    } catch (err) {
      var stopped = ac.signal.aborted;
      if (X.denied(err)) { stopObserver(); setState('permission'); }
      if (!job.quiet) {
        var why = stopped ? 'Stopped' : X.denied(err) ? notServing() : errMsg(err);
        await linkStatus(id, { state: 'error', why: String(why).slice(0, 300), got: job.got, total: job.total, nm: name });
        note('Couldn’t download ' + (name || job.site) + ': ' + why);
      }
    } finally {
      if (made && dirH && name) { try { await dirH.removeEntry(name); } catch (x) {} }   // nothing half-written left behind
      if (low) delete LK.busy[low];
      delete LK.jobs[id];
      kick(200);
      emit();
      runLinks();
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
    if (mine) { var mc = W.drives.filter(function (d) { return d.did === my.id; })[0]; mine.links = mc ? mc.links : []; drives.unshift(mine); }
    var fs = {};
    Object.keys(fstate).forEach(function (k) { fs[k] = Object.assign({}, fstate[k]); });
    return { drives: drives, uploads: ups.map(upView), held: heldList(), saving: Object.assign({}, saving), fetch: fetchView(), fstate: fs, sync: Cade.cloud.configured() };
  }
  function upView(u) { return { id: u.id, name: u.name, size: u.size, dir: u.dir, did: u.did, on: u.on, state: u.state, pct: u.pct, err: u.err, path: u.path, replaced: !!u.replaced, packed: u.zs || 0 }; }
  function notify() { if (!W.fns.length) return; var v = view(); W.fns.slice().forEach(function (fn) { try { fn(v); } catch (e) { console.error(e); } }); }
  X.onPulls(function () { onPullsChanged(); notify(); });
  // fn({ drives, uploads, held, saving, fetch, fstate, sync }) now and on every change; returns an unsubscribe.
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
      var dl = node.dl || {}, lids = Object.keys(dl).filter(function (id) { return dl[id] && typeof dl[id].s === 'string'; });
      jobs.push(Promise.all(lids.map(function (id) {
        var st = dl[id].st && typeof dl[id].st.s === 'string' ? dl[id].st.s : null;
        used[did + '/dl/' + id] = 1; if (st) used[did + '/dl/' + id + '/st'] = 1;
        return Promise.all([open(did + '/dl/' + id, dl[id].s), st ? open(did + '/dl/' + id + '/st', st) : null]).then(function (r2) { return linkView(id, dl[id], r2[0], r2[1]); });
      })));
      return Promise.all(jobs).then(function (r) {
        var m = r[0], on = r[1];
        if (!m) return null;
        var entries = r[2].filter(Boolean), bytes = 0, count = 0;
        entries.forEach(function (e) { if (!e.dir) { count++; bytes += e.size; } });
        return { did: did, folder: String(m.fo || 'Drive').slice(0, 80), host: String(m.n || 'Device').slice(0, 40), kind: m.k === 'phone' || m.k === 'tablet' ? m.k : 'desktop',
          inst: on && typeof on.i === 'string' ? on.i : '', st: on ? (on.st === 'perm' || on.st === 'off' ? on.st : 'ok') : '',
          onAt: node.on ? +node.on.at || 0 : 0, entries: entries, count: count, bytes: bytes, at: +node.m.at || 0,
          links: r[3].filter(Boolean).sort(function (a, b) { return b.at - a.at; }) };
      });
    })).then(function (list) {
      if (g !== W.gen) return;
      Object.keys(W.cache).forEach(function (k) { if (!used[k]) delete W.cache[k]; });
      W.drives = list.filter(Boolean).sort(function (a, b) { return a.host.localeCompare(b.host); });
      notify();
    });
  }
  function drive(did) { return did === me().id ? ownDrive() : W.drives.filter(function (d) { return d.did === did; })[0] || null; }
  // A link request as the widget shows it.
  function linkView(id, node, req, st) {
    if (!req || typeof req.u !== 'string') return null;
    var state = st && (st.state === 'downloading' || st.state === 'done' || st.state === 'error') ? st.state : 'queued';
    return { id: id, url: String(req.u).slice(0, 2000), site: siteOf(req.u), name: String((st && st.nm) || req.n || '').slice(0, 200), dir: String(req.d || '').slice(0, 400),
      by: String(req.by || '').slice(0, 40), at: +node.at || 0, state: state, got: st ? +st.got || 0 : 0, total: st ? +st.total || 0 : 0,
      path: st && typeof st.p === 'string' ? st.p.slice(0, 400) : '', replaced: !!(st && st.r), why: st && st.why ? String(st.why).slice(0, 300) : '', replace: req.o === 'replace' };
  }
  // Ask a drive's computer to download a file from the web into a folder of the drive — it waits for that computer if
  // it's away. opts: { name, replace }. → Promise of the request's id; rejects with why not.
  function addLink(did, dir, url, opts) {
    opts = opts || {};
    var dv = drive(did);
    if (!dv) return Promise.reject(new Error('That drive is gone'));
    var c = D.checkLink(url, secure());
    if (c.why) return Promise.reject(new Error(c.why));
    var id = K.rid(12), d = me();
    return ref('vd/' + did + '/dl/' + id).then(function (r) {
      if (!r) throw new Error('Sync is not set up');
      return Cade.cloud.seal({ u: c.url, a: c.alt || '', d: D.safeDir(dir, K.safeName), n: opts.name ? K.safeName(String(opts.name).trim()) : '', o: opts.replace ? 'replace' : 'keep', by: d.name, bd: d.id })
        .then(function (sealed) { return r.set({ s: sealed, at: Cade.cloud.TIMESTAMP }); });
    }).then(function () { return id; });
  }
  // Forget a link request: a download under way stops (and leaves nothing half-written).
  function dropLink(did, id) { return ref('vd/' + did + '/dl/' + id).then(function (r) { if (r) return r.remove(); }); }
  function setProxy(t) { try { Cade.store.set(PROXY_KEY, String(t || '').trim()); } catch (e) {} emit(); }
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

  // ---- fetching files into this browser ---------------------------------------------------------------
  // One fetch session at a time, shown as one progress bar: the files asked for go in batches — up to BATCH_FILES
  // files and BATCH_BYTES in one beam (a file bigger than that goes on its own, gzipped there when it helps) —
  // one batch after another. More asked for while it runs join the same session, which also remembers the files that
  // came (their held ids, in order — the widget offers Copy / Download for them on the bar).
  var BATCH_FILES = 40, BATCH_BYTES = DC.BIG;
  var FS = null;       // { active, files, bytes, done, doneBytes, failed, failedBytes, errors, arrived, queue, cur, t0 }
  var fstate = {};     // key → { state: 'queued' | 'coming' | 'saving' | 'error', err }
  function busyKey(k) { var f = fstate[k]; return !!(f && f.state !== 'error'); }
  // → '' when asked (or nothing new to ask for), else why it can't be.
  function getMany(did, keys) {
    var dv = drive(did);
    if (dv && dv.mine) return keys.length === 1 ? 'It’s on this computer already' : 'They’re on this computer already';
    var byKey = {};
    (dv ? dv.entries : []).forEach(function (e) { byKey[e.key] = e; });
    var list = (keys || []).map(function (k) { return byKey[k]; }).filter(function (e) { return e && !e.dir; });
    if (dv && !list.length) return keys.length === 1 ? 'That file is no longer in the drive' : 'Those files are no longer in the drive';
    var why = unreachable(dv);
    if (why) return why;
    list = list.filter(function (e) { return !busyKey(e.key); });
    if (!list.length) return '';
    if (!FS || !FS.active) FS = { active: true, files: 0, bytes: 0, done: 0, doneBytes: 0, failed: 0, failedBytes: 0, errors: [], arrived: [], queue: [], cur: null, t0: now() };
    var b = null;
    list.forEach(function (e) {
      fstate[e.key] = { state: 'queued' };
      FS.files++; FS.bytes += e.size;
      if (e.size > BATCH_BYTES) { FS.queue.push(batchOf(did, [e])); return; }
      if (!b || b.keys.length >= BATCH_FILES || b.bytes + e.size > BATCH_BYTES) { b = batchOf(did, []); FS.queue.push(b); }
      b.keys.push(e.key); b.entries[e.key] = e; b.bytes += e.size;
    });
    notify();
    runFetch();
    return '';
  }
  function batchOf(did, es) {
    var b = { did: did, keys: [], entries: {}, bytes: 0, got: {}, o: '', over: false, miss: null, sess: FS };
    es.forEach(function (e) { b.keys.push(e.key); b.entries[e.key] = e; b.bytes += e.size; });
    return b;
  }
  function get(did, key) { return getMany(did, [key]); }
  function runFetch() {
    if (!FS || FS.cur) return;
    var b = FS.queue.shift();
    if (!b) { if (FS.active) { FS.active = false; notify(); } return; }
    FS.cur = b;
    var dv = drive(b.did), why = unreachable(dv);
    if (why) { failBatch(b, why); return; }
    // one file: asked for by its own id (any drive answers that); several: one beam, by a batch id
    b.o = b.keys.length === 1 ? b.keys[0] : 'b' + K.rid(13);
    asked[b.o] = { did: b.did, entries: b.entries, host: dv.host, folder: dv.folder, batch: b };
    X.forgetPull('drive', b.o);
    why = X.requestPull('drive', b.o, { inst: dv.inst, name: dv.host }, { rx: 'd', ks: b.keys.length > 1 ? b.keys : null });
    if (why) { failBatch(b, why); return; }
    notify();
  }
  function onPullsChanged() {
    var b = FS && FS.cur;
    if (!b || !b.o || b.over) return;
    var p = X.pullOf('drive', b.o);
    if (!p) return;
    if (p.miss && !b.miss) b.miss = p.miss;
    if (p.state === 'error') failBatch(b, p.err || 'It stopped');
    else if (p.state === 'done') checkBatch(b);
  }
  // Done once every file that came is stored here.
  function checkBatch(b) {
    if (!FS || FS.cur !== b || b.over) return;
    var p = X.pullOf('drive', b.o);
    if (!p || p.state !== 'done' || b.keys.some(function (k) { return saving[k]; })) return;
    b.over = true;
    b.keys.forEach(function (k) {
      var e = b.entries[k];
      if (b.got[k]) { FS.done++; FS.doneBytes += e.size; delete fstate[k]; return; }
      var why = b.miss && b.miss.indexOf(k) >= 0 ? 'No longer in the drive' : 'Didn’t arrive';
      FS.failed++; FS.failedBytes += e.size; fstate[k] = { state: 'error', err: why }; FS.errors.push({ name: e.name, why: why });
    });
    endBatch(b);
  }
  function failBatch(b, why) {
    b.over = true;
    // a drive from before batches answers a batch id with "no longer in the drive": ask file by file
    if (b.keys.length > 1 && b.o && /no longer in the drive/i.test(why || '') && !b.split) {
      var singles = b.keys.map(function (k) { var s1 = batchOf(b.did, [b.entries[k]]); s1.split = true; return s1; });
      FS.queue = singles.concat(FS.queue);
      endBatch(b);
      return;
    }
    b.keys.forEach(function (k) {
      if (b.got[k]) { FS.done++; FS.doneBytes += b.entries[k].size; delete fstate[k]; return; }
      FS.failed++; FS.failedBytes += b.entries[k].size; fstate[k] = { state: 'error', err: why }; FS.errors.push({ name: b.entries[k].name, why: why });
    });
    endBatch(b);
  }
  function endBatch(b) {
    if (b.o) { X.forgetPull('drive', b.o); delete asked[b.o]; }
    if (FS && FS.cur === b) FS.cur = null;
    if (FS && FS.errors.length > 50) FS.errors = FS.errors.slice(-50);
    notify();
    runFetch();
  }
  // Stop: what's queued, and the beam under way.
  function cancelFetch() {
    if (!FS) return;
    FS.queue.forEach(function (b) { b.keys.forEach(function (k) { delete fstate[k]; }); });
    FS.files -= FS.queue.reduce(function (n, b) { return n + b.keys.length; }, 0);
    FS.bytes -= FS.queue.reduce(function (n, b) { return n + b.bytes; }, 0);
    FS.queue = [];
    var b = FS.cur;
    if (b && !b.over) {
      var p = b.o ? X.pullOf('drive', b.o) : null;
      if (p && p.x) L.active('in').forEach(function (J) { if (J.x === p.x) J.cancel(); });
      b.over = true;
      b.keys.forEach(function (k) {
        if (b.got[k]) { FS.done++; FS.doneBytes += b.entries[k].size; } else { FS.files--; FS.bytes -= b.entries[k].size; }
        delete fstate[k];
      });
      FS.cancelled = true;
      endBatch(b);
    } else { FS.active = false; FS.cancelled = true; notify(); }
  }
  // Forget a finished session (and the files that failed in it).
  function clearFetch() {
    if (FS && FS.active) return;
    Object.keys(fstate).forEach(function (k) { if (fstate[k].state === 'error') delete fstate[k]; });
    FS = null;
    notify();
  }
  function fetchView() {
    if (!FS) return null;
    var b = FS.cur, part = 0, st = FS.active ? 'queued' : 'over', prep = 0;
    if (b && b.o && !b.over) {
      var p = X.pullOf('drive', b.o);
      st = p ? p.state : 'asking';
      if (p && p.state === 'prep') prep = p.pct || 0;
      if (p && (p.state === 'coming' || p.state === 'done')) part = b.bytes * Math.min(100, p.pct || (p.state === 'done' ? 100 : 0)) / 100;
      if (b.keys.some(function (k) { return saving[k]; })) st = 'saving';
    }
    var got = FS.doneBytes + FS.failedBytes + part;
    return {
      active: FS.active, files: FS.files, bytes: FS.bytes, done: FS.done, failed: FS.failed, cancelled: !!FS.cancelled,
      got: Math.min(got, FS.bytes), pct: FS.bytes ? Math.min(100, got * 100 / FS.bytes) : (FS.active ? 0 : 100),
      state: st, prep: prep, host: b && asked[b.o] ? asked[b.o].host : '', errors: FS.errors.slice(-5), arrived: FS.arrived.slice(), t0: FS.t0
    };
  }
  function onGet(from, m) {
    var o = m.dm && m.dm.o, a = typeof o === 'string' ? asked[o] : null;
    if (!a || !X.expects('drive', o, from)) { refuse(from, m, 'Not asked for here'); return; }
    var ks = Array.isArray(m.dm.ks) ? m.dm.ks : [o];
    var n = m.m && Array.isArray(m.m.files) ? m.m.files.length : -1;
    if (n !== ks.length || !ks.every(function (k) { return typeof k === 'string' && a.entries[k]; })) { refuse(from, m, 'Not what was asked for'); return; }
    var J = L.receive(from, m, { box: me().inst + '~d', onFile: function (j, i) { keep(a, a.entries[ks[i]], j.files[i]); } });
    if (!J) { refuse(from, m, 'That made no sense'); return; }
    X.sawJob('drive', o, J.x);
    ks.forEach(function (k) { if (fstate[k]) fstate[k].state = 'coming'; });
    notify();
  }
  function keep(a, e, F) {
    saving[e.key] = true;
    if (fstate[e.key]) fstate[e.key].state = 'saving';
    notify();
    var blob = F.blob, mime = F.ot || F.t || e.mime || '';
    (F.z === 'gzip' ? L.gunzip(blob, mime) : Promise.resolve(blob)).then(function (b) {
      if (!b) throw new Error('Couldn’t unpack it');
      var id = a.did + ':' + e.key;
      return loadHeld().then(function () {
        return idb().set(K_HB + id, b);
      }).then(function () {
        HL.list[id] = { id: id, did: a.did, key: e.key, path: e.path, name: e.name, size: b.size, mime: mime,
          fp: e.fp, mtime: e.mtime, at: now(), host: a.host, folder: a.folder };
        if (a.batch) a.batch.got[e.key] = true;
        var ss = a.batch && a.batch.sess;
        if (ss && ss.arrived.indexOf(id) < 0) ss.arrived.push(id);
        return saveHeld();
      });
    }).catch(function (err) {
      try { Cade.showToast('Couldn’t keep ' + e.name + ': ' + errMsg(err), 'error', 3500); } catch (x) {}
    }).then(function () {
      F.blob = null; delete saving[e.key]; notify();
      if (a.batch) checkBatch(a.batch);
    });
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
      if (fstate[h.key] && fstate[h.key].state === 'error') delete fstate[h.key];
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
    watch: watch, get: get, getMany: getMany, cancelFetch: cancelFetch, clearFetch: clearFetch, pullOf: pullOf, forget: forget,
    put: put, cancelUpload: cancelUp, clearUploads: clearUps, mkdir: mkdir, localFile: localFile,
    addLink: addLink, dropLink: dropLink, setProxy: setProxy, proxy: proxyTemplate,
    held: function () { return loadHeld().then(heldList); }, heldBlob: heldBlob, unhold: unhold, clearHeld: clearHeld,
    // the driveignore room: open it (made with a short how-to the first time) — call from a click
    editIgnore: function () {
      var api = Cade.roomsApi;
      if (!api) return Promise.reject(new Error('Rooms aren’t available here'));
      return Promise.resolve(api.read(IGNORE_ROOM)).then(function (t) {
        if (t == null || !String(t).trim()) return api.write(IGNORE_ROOM, IGNORE_HELP, { create: true, reason: 'driveignore' });
      }).then(function () { return api.switchRoom(IGNORE_ROOM); });
    },
    IGNORE_ROOM: IGNORE_ROOM, PERM_HELP: PERM_HELP, _V: V
  };
})();
