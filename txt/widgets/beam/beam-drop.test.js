/* Checks for the Beam folder: which files count, compression choices, the
 * settle rule for new files, offer expiry and validation, packed manifests —
 * and an end-to-end run between two simulated devices (an in-memory cloud and
 * folder; no WebRTC, so files go over Beam's cloud relay): a file dropped into
 * the host's folder is offered, the other device Accepts it and gets the same
 * bytes; a compressible big file travels gzipped and is unpacked; offers
 * expire. Not loaded by the app. Run: node txt/widgets/beam/beam-drop.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path');
var K = require('./beam-core.js');
var D = require('./beam-drop-core.js');
var passed = 0, queue = [];
function test(name, fn) { queue.push({ name: name, fn: fn }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function until(what, fn, ms) {
  var t0 = Date.now();
  for (;;) { var v = fn(); if (v) return v; if (Date.now() - t0 > (ms || 8000)) throw new Error('timed out waiting for ' + what); await sleep(20); }
}

// ---- the pure part ---------------------------------------------------------------------------------
test('skips dot files and temp files', function () {
  ['.DS_Store', '.hidden', 'a.crdownload', 'movie.mp4.part', '~$report.docx', 'x.tmp', 'desktop.ini', 'Thumbs.db', '.~lock.a.odt#', 'f.download'].forEach(function (n) { assert.ok(D.skipName(n), n); });
  ['photo.jpg', 'notes.txt', 'report.docx', 'a~b.txt', 'partial-results.csv'].forEach(function (n) { assert.ok(!D.skipName(n), n); });
});
test('already compressed: by extension, type or first bytes', function () {
  assert.ok(D.isPacked('a.zip', '', null));
  assert.ok(D.isPacked('clip.MOV', '', null));
  assert.ok(D.isPacked('x', 'video/mp4', null));
  assert.ok(D.isPacked('x', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null));
  assert.ok(D.isPacked('x.bin', '', new Uint8Array([0x1F, 0x8B, 8, 0])), 'gzip magic');
  assert.ok(D.isPacked('x.bin', '', new Uint8Array([0x50, 0x4B, 3, 4])), 'zip magic');
  assert.ok(D.isPacked('x.bin', '', new Uint8Array([0x28, 0xB5, 0x2F, 0xFD])), 'zstd magic');
  assert.ok(!D.isPacked('dump.sql', 'application/sql', new Uint8Array([0x43, 0x52, 0x45, 0x41])));
  assert.ok(!D.isPacked('a.wav', 'audio/wav', null), 'wav is raw audio');
  assert.ok(!D.isPacked('disk.iso', '', null));
});
test('packing: only over 100 MB, kept only when under it', function () {
  var MB = 1024 * 1024;
  assert.strictEqual(D.C.BIG, K.C.RELAY_MAX, 'the threshold is the relay cap');
  assert.ok(!D.wantsPacking(100 * MB, 'a.log', 'text/plain', null), 'exactly 100 MB: not over');
  assert.ok(D.wantsPacking(100 * MB + 1, 'a.log', 'text/plain', null));
  assert.ok(!D.wantsPacking(500 * MB, 'a.mp4', 'video/mp4', null));
  assert.ok(D.sampleWorth(4 * MB, 1 * MB));
  assert.ok(!D.sampleWorth(4 * MB, 3.9 * MB));
  assert.ok(D.keepPacked(300 * MB, 80 * MB));
  assert.ok(!D.keepPacked(300 * MB, 120 * MB), 'still over: send the original');
  assert.ok(!D.keepPacked(300 * MB, 0));
  assert.strictEqual(D.wireName('a.log', 'gzip'), 'a.log.gz');
  assert.strictEqual(D.wireName('a.log', ''), 'a.log');
  assert.strictEqual(D.unwireName('a.log.gz'), 'a.log');
  assert.strictEqual(D.unwireName('a.log'), 'a.log');
  assert.strictEqual(D.unwireName('.gz'), '.gz');
});
test('new files are offered once they stop changing; the baseline never is', function () {
  var S = D.C.SETTLE, t = 1000000;
  var l0 = new Map([['old.txt', { path: 'old.txt', size: 5, mtime: 1 }]]);
  var seen = D.baseline(l0);
  var l1 = new Map(l0); l1.set('new.bin', { path: 'new.bin', size: 10, mtime: 2 });
  var d = D.diffScan(seen, l1, t);
  assert.strictEqual(d.fresh.length, 0, 'first sight: wait');
  assert.strictEqual(D.pending(d.seen), 1);
  var l2 = new Map(l0); l2.set('new.bin', { path: 'new.bin', size: 20, mtime: 3 });   // still being written
  d = D.diffScan(d.seen, l2, t + S + 1);
  assert.strictEqual(d.fresh.length, 0, 'grew: wait again');
  d = D.diffScan(d.seen, l2, t + S + 2);
  assert.strictEqual(d.fresh.length, 0, 'settle counts from the last change');
  d = D.diffScan(d.seen, l2, t + 2 * S + 2);
  assert.deepStrictEqual(d.fresh.map(function (e) { return e.path; }), ['new.bin']);
  d = D.diffScan(d.seen, l2, t + 3 * S);
  assert.strictEqual(d.fresh.length, 0, 'offered once');
  var l3 = new Map(l2); l3.get('old.txt');
  l3.set('old.txt', { path: 'old.txt', size: 99, mtime: 9 });
  d = D.diffScan(d.seen, l3, t + 4 * S);
  assert.strictEqual(d.fresh.length, 0, 'an edited known file is not new');
  var l4 = new Map(l3); l4.delete('new.bin');
  d = D.diffScan(d.seen, l4, t + 5 * S);
  assert.ok(d.changed && !d.seen['new.bin'], 'a removed file is forgotten');
  d = D.diffScan(d.seen, l3, t + 6 * S);
  d = D.diffScan(d.seen, l3, t + 7 * S + 1);
  assert.strictEqual(d.fresh.length, 1, 'put back later: new again');
});
test('offers expire after 24 h; choices and validation', function () {
  var H = 3600000, t = 50 * H;
  assert.strictEqual(D.C.TTL, 24 * H);
  assert.ok(!D.expired(t - 23 * H, t));
  assert.ok(D.expired(t - 24 * H, t));
  assert.ok(D.expired(0, t));
  assert.strictEqual(D.fmtLeft(D.leftMs(t - H, t)), '23 h left');
  assert.strictEqual(D.fmtLeft(D.leftMs(t - 24 * H + 30 * 60000, t)), '30 min left');
  assert.strictEqual(D.fmtLeft(D.leftMs(t - 25 * H, t)), 'expires in a minute');
  assert.deepStrictEqual(D.expiredIds({ a: { at: t - 25 * H }, b: { at: t - H }, c: {} }, t).sort(), ['a', 'c']);
  var ok = D.validOffer('abcdefgh12', { at: t }, { n: '../../evil‮txt.exe', s: 10, t: 'text/plain', d: 'dev1', hn: 'Mac' }, K.safeName, K.safeMime);
  assert.strictEqual(ok.name, 'evil' + 'txt.exe');
  assert.strictEqual(ok.host, 'Mac');
  assert.strictEqual(D.validOffer('BAD ID', { at: t }, { s: 1, d: 'x' }), null);
  assert.strictEqual(D.validOffer('abcdefgh12', { at: t }, { s: -1, d: 'x' }), null);
  assert.strictEqual(D.validOffer('abcdefgh12', { at: t }, { s: 1 }), null, 'no host');
  assert.strictEqual(D.validOffer('abcdefgh12', { at: t }, { s: 1, d: 'x', z: 'gzip' }).z, '', 'packed without a size: not packed');
  var offers = [
    { id: 'a', at: t - H, did: 'other' }, { id: 'b', at: t - 25 * H, did: 'other' }, { id: 'c', at: t - 2 * H, did: 'me' },
    { id: 'd', at: t - 3 * H, did: 'other' }, { id: 'e', at: t - 10, did: 'other' }
  ];
  assert.deepStrictEqual(D.visible(offers, { d: t }, 'me', t).map(function (o) { return o.id; }), ['e', 'a'], 'live, not mine, not chosen, newest first');
  assert.deepStrictEqual(Object.keys(D.pruneChoices({ x: t - 30 * H, y: t - H, z: 'nope' }, t)), ['y']);
});
test('a packed file says so in the manifest, and only gzip passes', function () {
  var m = K.makeManifest('abcdef123456', [{ name: 'a.log.gz', size: 10, type: 'application/gzip', z: 'gzip', ot: 'text/plain' }, { name: 'b', size: 1, z: 'brotli' }]);
  assert.strictEqual(m.files[0].z, 'gzip'); assert.strictEqual(m.files[0].ot, 'text/plain');
  assert.ok(!('z' in m.files[1]));
  var v = K.validManifest(JSON.parse(JSON.stringify(m)));
  assert.strictEqual(v.files[0].z, 'gzip'); assert.strictEqual(v.files[0].ot, 'text/plain');
  v = K.validManifest({ v: 1, x: 'abcdef123456', files: [{ n: 'x', s: 1, z: 'gzip', ot: 'not a type!' }] });
  assert.strictEqual(v.files[0].z, 'gzip'); assert.ok(!('ot' in v.files[0]));
});
test('manifest: Beam and its receiver precache the folder scripts', function () {
  var mods = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules;
  ['beam', 'beam-recv'].forEach(function (id) {
    var m = mods.filter(function (x) { return x.id === id; })[0];
    ['widgets/beam/beam-drop-core.js', 'widgets/beam/beam-drop.js'].forEach(function (f) {
      assert.ok(m.precache.indexOf(f) >= 0, id + ' precaches ' + f);
      assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f)), f + ' exists');
    });
  });
});

// ---- two simulated devices -------------------------------------------------------------------------------
var TS = { '.sv': 'timestamp' };
function stamp(v) {
  if (v && typeof v === 'object') {
    if (v['.sv'] === 'timestamp') return Date.now();
    var o = {}; Object.keys(v).forEach(function (k) { o[k] = stamp(v[k]); }); return o;
  }
  return v;
}
function Cloud() {
  var root = {}, ls = [], key = 0;
  function segs(p) { return p.split('/').filter(Boolean); }
  function get(p) { var o = root; var s = segs(p); for (var i = 0; i < s.length; i++) { if (!o || typeof o !== 'object') return null; o = o[s[i]]; } return o === undefined ? null : o; }
  function put(p, v) {
    var s = segs(p), o = root;
    for (var i = 0; i < s.length - 1; i++) { if (!o[s[i]] || typeof o[s[i]] !== 'object') { if (v == null) return; o[s[i]] = {}; } o = o[s[i]]; }
    if (v == null) delete o[s[s.length - 1]]; else o[s[s.length - 1]] = JSON.parse(JSON.stringify(stamp(v)));
    var chain = [root], cur = root;
    for (var j = 0; j < s.length - 1 && cur; j++) { cur = cur[s[j]]; chain.push(cur); }
    for (var k = s.length - 2; k >= 0; k--) { var par = chain[k], c = par && par[s[k]]; if (c && typeof c === 'object' && !Object.keys(c).length) delete par[s[k]]; else break; }
    setTimeout(fire, 0);
  }
  function fire() {
    ls.slice().forEach(function (l) {
      if (l.dead) return;
      var v = get(l.p);
      if (l.t === 'value') { var j = JSON.stringify(v); if (j !== l.last) { l.last = j; l.fn(snap(l.p, v)); } }
      else Object.keys(v || {}).forEach(function (k) { if (!l.seen[k]) { l.seen[k] = 1; l.fn(snap(l.p + '/' + k, v[k])); } });
    });
  }
  function snap(p, v) { var s = segs(p); return { key: s[s.length - 1], val: function () { return v == null ? null : JSON.parse(JSON.stringify(v)); }, ref: ref(p) }; }
  function ref(p) {
    return {
      path: p,
      child: function (k) { return ref(p + '/' + k); },
      set: function (v) { put(p, v); return Promise.resolve(); },
      remove: function () { put(p, null); return Promise.resolve(); },
      push: function (v) { var k = 'k' + String(++key).padStart(8, '0'); put(p + '/' + k, v); return Promise.resolve(ref(p + '/' + k)); },
      on: function (t, fn) { var l = { p: p, t: t, fn: fn, seen: {}, last: undefined }; ls.push(l); setTimeout(fire, 0); fn.__l = l; return fn; },
      off: function (t, fn) { if (fn && fn.__l) { fn.__l.dead = true; ls = ls.filter(function (x) { return x !== fn.__l; }); } },
      onDisconnect: function () { return { remove: function () {}, cancel: function () {} }; }
    };
  }
  return { ref: ref, get: get, put: put };
}
function Folder() {
  var files = {};
  function fileHandle(name) { return { kind: 'file', name: name, getFile: async function () { var f = files[name]; if (!f) { var e = new Error('gone'); e.name = 'NotFoundError'; throw e; } return f; } }; }
  return {
    add: function (name, bytes, type) { files[name] = new File([bytes], name, { type: type || '', lastModified: Date.now() }); },
    remove: function (name) { delete files[name]; },
    handle: {
      kind: 'directory', name: 'Drop',
      values: async function* () { for (var n of Object.keys(files)) yield fileHandle(n); },
      getFileHandle: async function (n) { if (!files[n]) { var e = new Error('gone'); e.name = 'NotFoundError'; throw e; } return fileHandle(n); },
      getDirectoryHandle: async function () { throw new Error('no subfolders here'); },
      queryPermission: async function () { return 'granted'; }, requestPermission: async function () { return 'granted'; }
    }
  };
}
function device(cloud, id, name, kind, folder) {
  var kv = new Map(), ls = {};
  var doc = { visibilityState: 'visible', addEventListener: function () {}, removeEventListener: function () {} };
  var nav = { userAgent: kind === 'desktop' ? 'Mozilla/5.0 (Macintosh) Chrome/140' : 'Mozilla/5.0 (iPhone) Mobile', platform: '' };
  var win = {
    isSecureContext: true,
    Cade: {
      cloud: {
        configured: function () { return true; },
        ref: function (k, sub) { return Promise.resolve(cloud.ref('rooms/__cade_' + k + '_fp/' + sub)); },
        seal: function (o) { return Promise.resolve('S' + JSON.stringify(o)); },
        unseal: function (s) { return Promise.resolve(JSON.parse(s.slice(1))); },
        TIMESTAMP: TS, serverNow: function () { return Date.now(); },
        device: { id: id, tab: 't1', inst: id + '-t1', name: name, kind: kind }
      },
      idbStore: {
        get: async function (k) { return kv.has(k) ? kv.get(k) : undefined; }, set: async function (k, v) { kv.set(k, v); },
        remove: async function (k) { kv.delete(k); }, keys: async function () { return Array.from(kv.keys()); }
      },
      store: { get: function (k) { return ls[k] == null ? null : ls[k]; }, set: function (k, v) { ls[k] = String(v); } },
      escapeHtml: function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); },
      showToast: function () {}
    },
    __cadeBeamCore: K, __cadeBeamDropCore: D
  };
  if (folder) win.showDirectoryPicker = async function () { return folder.handle; };
  ['beam-link.js', 'beam-drop.js'].forEach(function (f) {
    new Function('window', 'document', 'navigator', fs.readFileSync(path.join(__dirname, f), 'utf8'))(win, doc, nav);
  });
  var L = win.__cadeBeamLink, got = [];
  // what beam-recv.js does with an offer: accept it, unpack a gzipped file, keep it
  win.__cadeBeamRecv = { status: function () { return { enabled: true, online: true }; } };
  L.listenSig('r', function (from, msg) {
    if (msg.t !== 'offer') { L.onSigR(from, msg); return; }
    L.receive(from, msg, { onFile: function (J, i) {
      var F = J.files[i];
      (F.z === 'gzip' ? L.gunzip(F.blob, F.ot).then(function (b) { got.push({ name: D.unwireName(F.n), wire: F.n, blob: b, packed: true }); })
        : Promise.resolve(got.push({ name: F.n, wire: F.n, blob: F.blob, packed: false })));
    } });
  });
  return { win: win, L: L, Drop: win.__cadeBeamDrop, got: got };
}
async function bytesOf(b) { return Buffer.from(await b.arrayBuffer()); }

test('end to end: a new file in the folder is offered, accepted and beamed; a big one travels gzipped', async function () {
  var C0 = Object.assign({}, D.C);
  D.C.SETTLE = 60; D.C.POLL = 50; D.C.BIG = 64 * 1024; D.C.SAMPLE = 16 * 1024;
  var cloud = Cloud(), folder = Folder();
  folder.add('already-here.txt', Buffer.from('baseline'), 'text/plain');
  var A = device(cloud, 'mac', 'MacBook', 'desktop', folder);
  var B = device(cloud, 'phone', 'iPhone', 'phone', null);
  try {
    assert.ok(A.Drop.supported() && !B.Drop.supported(), 'hosting needs desktop + the File System Access API');
    await A.Drop.start('plugin');
    var r = await A.Drop.link();
    assert.strictEqual(r.existing, 1);
    await until('host running', function () { return A.Drop.status().state === 'running'; });

    var seenB = null, seenA = null;
    var offB = B.Drop.watch(function (v) { seenB = v; });
    var offA = A.Drop.watch(function (v) { seenA = v; });
    await sleep(200);
    assert.strictEqual(seenB.offers.length, 0, 'the baseline is not offered');

    // 1. a small file
    var text = Buffer.from('hello from the folder\n'.repeat(50));
    folder.add('hello.txt', text, 'text/plain');
    var of = await until('offer on the phone', function () { return seenB && seenB.offers.filter(function (o) { return o.name === 'hello.txt'; })[0]; });
    assert.ok(of.online, 'host shows online');
    assert.strictEqual(of.size, text.length); assert.strictEqual(of.host, 'MacBook'); assert.strictEqual(of.folder, 'Drop'); assert.strictEqual(of.z, '');
    assert.strictEqual(seenA.offers.length, 0, 'the host doesn’t offer files to itself');
    assert.strictEqual(B.Drop.accept(of.id), '');
    await until('received', function () { return B.got.length === 1; }, 15000);
    assert.ok((await bytesOf(B.got[0].blob)).equals(text), 'same bytes');
    await until('accepted offer leaves the list', function () { return !seenB.offers.some(function (o) { return o.id === of.id; }); });
    await until('host counts the send', function () { var o = A.Drop.status().offers.filter(function (x) { return x.id === of.id; })[0]; return o && o.sent === 1; });

    // 2. a big compressible file: gzipped, under the threshold, unpacked on arrival
    var big = Buffer.from(Array.from({ length: 4000 }, function (_, i) { return 'line ' + i + ' of a long log file\n'; }).join(''));
    assert.ok(big.length > D.C.BIG);
    folder.add('server.log', big, 'text/plain');
    var bo = await until('big offer', function () { return seenB.offers.filter(function (o) { return o.name === 'server.log'; })[0]; });
    assert.strictEqual(bo.z, 'gzip'); assert.ok(bo.zs < D.C.BIG && bo.zs < big.length / 4, 'packed small: ' + bo.zs);
    assert.strictEqual(B.Drop.accept(bo.id), '');
    await until('big received', function () { return B.got.length === 2; }, 15000);
    assert.strictEqual(B.got[1].wire, 'server.log.gz'); assert.strictEqual(B.got[1].name, 'server.log');
    assert.ok((await bytesOf(B.got[1].blob)).equals(big), 'unpacked to the same bytes');
    assert.strictEqual(B.got[1].blob.type, 'text/plain');

    // 3. a big file that doesn't compress goes as it is
    var rnd = require('crypto').randomFillSync(Buffer.alloc(100 * 1024));
    folder.add('noise.bin', rnd, 'application/octet-stream');
    var no = await until('noise offer', function () { return seenB.offers.filter(function (o) { return o.name === 'noise.bin'; })[0]; });
    assert.strictEqual(no.z, '', 'incompressible: sent as is');

    // 4. dismiss hides it here only
    B.Drop.dismiss(no.id);
    assert.ok(!seenB.offers.some(function (o) { return o.id === no.id; }));
    assert.ok(cloud.get('rooms/__cade_bm_fp/drop/' + no.id), 'still offered to others');

    // 5. a file gone from the folder: Accept says so, and the offer is withdrawn
    folder.add('temp.txt', Buffer.from('x'), 'text/plain');
    var tmp = await until('temp offer', function () { return seenB.offers.filter(function (o) { return o.name === 'temp.txt'; })[0]; });
    folder.remove('temp.txt');
    assert.strictEqual(B.Drop.accept(tmp.id), '');
    await until('pull refused', function () { var o = seenB.offers.filter(function (x) { return x.id === tmp.id; })[0]; return !o || (o.pull && o.pull.state === 'error'); });
    await until('withdrawn', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + tmp.id); });

    // 6. 24 h later: gone everywhere
    var node = cloud.get('rooms/__cade_bm_fp/drop/' + bo.id);
    assert.ok(node);
    cloud.put('rooms/__cade_bm_fp/drop/' + bo.id + '/at', Date.now() - D.C.TTL - 1000);
    await until('a device clears an expired offer', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + bo.id); });
    var H = A.Drop._H, left = Object.keys(H.offers);
    assert.ok(left.length >= 1);
    A.Drop.stop('plugin');
    left.forEach(function (id) { H.offers[id].at = Date.now() - D.C.TTL - 1; });
    await A.Drop.start('plugin');
    await until('host withdraws its expired offers', function () { return !Object.keys(H.offers).length && !cloud.get('rooms/__cade_bm_fp/drop'); });
    assert.strictEqual(seenB.offers.length, 0);

    offA(); offB();
  } finally {
    A.Drop.stop(); Object.assign(D.C, C0);
  }
});

(async function () {
  for (var i = 0; i < queue.length; i++) {
    try { await queue[i].fn(); passed++; } catch (e) { console.error('FAIL ' + queue[i].name + '\n' + (e.stack || e)); process.exitCode = 1; }
  }
  console.log((process.exitCode ? 'FAILED, ' : '') + 'beam-drop: ' + passed + ' passed');
  process.exit();
})();
